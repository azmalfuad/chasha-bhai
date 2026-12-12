// চাষা ভাই — theme runtime tests. Runs assets/theme.js in a sandbox with a fake DOM.
//   node eval/test_theme.mjs
// Contract: two themes only (light, dark); light is the default; the OS preference is ignored;
// anything stored other than "dark" means light; storage failures never break the page.
import { readFileSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SRC = readFileSync(join(ROOT, 'assets/theme.js'), 'utf8');
let pass = 0, fail = 0;
function check(name, ok, info = '') { if (ok) { pass++; console.log('  PASS  ' + name); } else { fail++; console.log('  FAIL  ' + name + (info ? ' — ' + info : '')); } }

function load({ stored = null, getThrows = false, setThrows = false, metaContent = '#f6f6f3', osDark = false, buttons = true } = {}) {
  const store = new Map(); if (stored !== null) store.set('chasha-theme', stored);
  const attrs = {};
  const meta = { _a: { content: metaContent }, getAttribute(k) { return this._a[k] ?? null; }, setAttribute(k, v) { this._a[k] = String(v); } };
  const mkBtn = v => ({ _a: { 'data-theme-set': v, 'aria-pressed': 'false' }, _h: {}, getAttribute(k) { return this._a[k] ?? null; }, setAttribute(k, v2) { this._a[k] = String(v2); }, addEventListener(t, f) { this._h[t] = f; }, click() { this._h.click && this._h.click({ currentTarget: this }); } });
  const btns = buttons ? [mkBtn('light'), mkBtn('dark')] : [];
  const docHandlers = {}, events = [], winHandlers = {};
  const document = {
    documentElement: { setAttribute: (k, v) => { attrs[k] = String(v); }, getAttribute: k => attrs[k] ?? null },
    querySelector: s => (s === 'meta[name="theme-color"]' ? meta : null),
    querySelectorAll: s => (s === '.theme-switch [data-theme-set]' ? btns : []),
    addEventListener: (t, f) => { docHandlers[t] = f; },
    dispatchEvent: e => { events.push(e); return true; },
  };
  const localStorage = {
    getItem: k => { if (getThrows) throw new Error('denied'); return store.has(k) ? store.get(k) : null; },
    setItem: (k, v) => { if (setThrows) throw new Error('quota'); store.set(k, String(v)); },
    removeItem: k => store.delete(k),
  };
  let mmCalls = 0;
  const window = { addEventListener: (t, f) => { winHandlers[t] = f; }, matchMedia: () => { mmCalls++; return { matches: osDark, addEventListener() {}, addListener() {} }; } };
  const ctx = vm.createContext({ document, localStorage, window, CustomEvent: class { constructor(type, init) { this.type = type; this.detail = init && init.detail; } }, console });
  ctx.window = Object.assign(window, { ChashaTheme: undefined });
  vm.runInContext(SRC, ctx);
  return { attrs, meta, btns, store, events, win: ctx.window, ctx, ready: () => docHandlers.DOMContentLoaded && docHandlers.DOMContentLoaded(), storage: e => winHandlers.storage && winHandlers.storage(e), mmCalls: () => mmCalls };
}
const theme = e => e.attrs['data-theme'];
const pressed = e => e.btns.map(b => b.getAttribute('aria-pressed')).join(',');

console.log('\nDefault');
{ const e = load(); check('first visit (nothing stored) is light', theme(e) === 'light');
  check('meta theme-color untouched in light', e.meta.getAttribute('content') === '#f6f6f3'); }
{ const e = load({ osDark: true }); check('OS dark preference is ignored (still light)', theme(e) === 'light');
  check('matchMedia is never consulted', e.mmCalls() === 0); }

console.log('\nStored values');
{ const e = load({ stored: 'dark' }); check('stored "dark" -> dark', theme(e) === 'dark');
  check('meta theme-color becomes the dark colour', e.meta.getAttribute('content') === '#0f1011'); }
{ const e = load({ stored: 'light' }); check('stored "light" -> light', theme(e) === 'light'); }
for (const bad of ['system', 'auto', 'DARK', '', ' dark', 'undefined', '1']) {
  const e = load({ stored: bad }); check(`legacy/invalid stored ${JSON.stringify(bad)} -> light`, theme(e) === 'light');
}
{ const e = load({ getThrows: true }); check('localStorage read throws -> light, no crash', theme(e) === 'light'); }
{ const e = load({ getThrows: true, stored: 'dark' }); check('localStorage blocked: dark preference unreadable -> light', theme(e) === 'light'); }

console.log('\nSwitching');
{ const e = load(); const T = e.win.ChashaTheme;
  T.set('dark'); check('set("dark") applies dark', theme(e) === 'dark');
  check('set("dark") persists', e.store.get('chasha-theme') === 'dark');
  check('meta theme-color follows', e.meta.getAttribute('content') === '#0f1011');
  check('themechange event carries the theme', e.events.at(-1).type === 'themechange' && e.events.at(-1).detail.theme === 'dark');
  T.set('light'); check('set("light") returns to light and restores the original meta colour', theme(e) === 'light' && e.meta.getAttribute('content') === '#f6f6f3');
  check('set("light") persists', e.store.get('chasha-theme') === 'light'); }
for (const bad of ['system', 'bogus', undefined, null, 5]) {
  const e = load({ stored: 'dark' }); e.win.ChashaTheme.set(bad);
  check(`set(${JSON.stringify(bad)}) falls back to light and stores light`, theme(e) === 'light' && e.store.get('chasha-theme') === 'light');
}
{ const e = load({ setThrows: true }); e.win.ChashaTheme.set('dark');
  check('storage write failure: theme still applies for this page view', theme(e) === 'dark'); }
{ const e = load(); const T = e.win.ChashaTheme;
  check('get() reports light by default', T.get() === 'light'); T.set('dark'); check('get() reports dark after set', T.get() === 'dark'); }

console.log('\nSwitch buttons');
{ const e = load({ stored: 'dark' }); e.ready();
  check('aria-pressed reflects dark on load', pressed(e) === 'false,true', pressed(e));
  e.btns[0].click(); check('clicking the light button switches to light', theme(e) === 'light' && pressed(e) === 'true,false', pressed(e));
  e.btns[1].click(); check('clicking the dark button switches to dark', theme(e) === 'dark' && pressed(e) === 'false,true'); }
{ const e = load(); e.ready(); check('fresh page: light button is pressed', pressed(e) === 'true,false', pressed(e)); }
{ const e = load({ buttons: false }); let ok = true; try { e.ready(); e.win.ChashaTheme.set('dark'); } catch (x) { ok = false; }
  check('pages without a switch do not error', ok && theme(e) === 'dark'); }
{ const e = load(); e.ready(); e.btns[1].click(); e.btns[1].click(); check('clicking the active button is idempotent', theme(e) === 'dark' && e.store.get('chasha-theme') === 'dark'); }

console.log('\nCross-tab sync');
{ const e = load(); e.store.set('chasha-theme', 'dark'); e.storage({ key: 'chasha-theme' }); check('storage event from another tab updates the theme', theme(e) === 'dark');
  e.store.set('chasha-theme', 'light'); e.storage({ key: 'something-else' }); check('unrelated storage keys are ignored', theme(e) === 'dark');
  e.storage({ key: 'chasha-theme' }); check('then the real key flips it back', theme(e) === 'light'); }

console.log('\nMarkup contract');
for (const f of ['index.html', 'docs/index.html']) {
  const html = readFileSync(join(ROOT, f), 'utf8');
  const sw = [...html.matchAll(/data-theme-set="([^"]+)"/g)].map(m => m[1]);
  check(`${f}: switch offers exactly light and dark`, JSON.stringify(sw) === '["light","dark"]', sw.join(','));
  check(`${f}: no system option left`, !/system/i.test((html.match(/<div class="theme-switch"[\s\S]*?<\/div>/) || [''])[0]));
  check(`${f}: switch is a labelled group of toggle buttons`, /class="theme-switch"[^>]*role="group"[^>]*aria-label=/.test(html) && (html.match(/data-theme-set="[^"]+" aria-pressed="false"/g) || []).length === 2);
}
check('theme.js has no leftover system-mode code', !/data-theme-mode|prefers-color-scheme|system/.test(SRC.replace(/\/\*[\s\S]*?\*\//g, '')));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
