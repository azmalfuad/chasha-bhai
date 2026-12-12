// চাষা ভাই — static frontend checks (no browser, no dependencies).
//   node eval/test_frontend.mjs
// Covers: page structure + a11y basics, asset/anchor integrity, id contract between HTML and JS,
// PWA files (manifest, icons, service-worker shell), CSS integrity (balanced, tokens defined),
// light/dark token parity and WCAG contrast. Theme runtime behaviour lives in test_theme.mjs.
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = p => readFileSync(join(ROOT, p), 'utf8');
let pass = 0, fail = 0;
const section = t => console.log('\n' + t);
function check(name, ok, info = '') {
  if (ok) { pass++; console.log('  PASS  ' + name); } else { fail++; console.log('  FAIL  ' + name + (info ? ' — ' + info : '')); }
}

const pages = { 'index.html': read('index.html'), 'docs/index.html': read('docs/index.html') };
const attr = (html, re) => [...html.matchAll(re)].map(m => m[1]);

// ---------------------------------------------------------------- structure
for (const [name, html] of Object.entries(pages)) {
  section(`Structure · ${name}`);
  check('doctype + lang', /^<!DOCTYPE html>/i.test(html) && /<html[^>]*\slang="[a-z-]+"/.test(html));
  check('viewport meta', /<meta[^>]+name="viewport"/.test(html));
  check('theme-color meta', /<meta[^>]+name="theme-color"/.test(html));
  const h1s = (html.match(/<h1[\s>]/g) || []).length;
  // the docs page shows one tab (section) at a time and each tab has its own heading
  check(name === 'index.html' ? 'exactly one <h1>' : 'at most one <h1> per tab and at least one overall',
    name === 'index.html' ? h1s === 1 : (h1s >= 1 && html.split('<section class="tab').slice(1).every(t => (t.split('</section>')[0].match(/<h1[\s>]/g) || []).length <= 1)), String(h1s));
  check('has <main>', /<main[\s>]/.test(html) && /<\/main>/.test(html));
  check('skip link present', /class="skip-link"/.test(html));
  const ids = attr(html, /\sid="([^"]+)"/g);
  const dup = ids.filter((v, i) => ids.indexOf(v) !== i);
  check('ids are unique', dup.length === 0, [...new Set(dup)].join(', '));
  const imgs = [...html.matchAll(/<img\b[^>]*>/g)].map(m => m[0]);
  check('every <img> has an alt attribute', imgs.every(t => /\salt=/.test(t)), imgs.filter(t => !/\salt=/.test(t)).join(' | '));
  const btns = [...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)];
  const unnamed = btns.filter(([, a, inner]) => !/aria-label=|title=/.test(a) && inner.replace(/<[^>]*>/g, '').trim() === '');
  check('icon-only buttons have an accessible name', unnamed.length === 0, unnamed.map(m => m[1].trim().slice(0, 50)).join(' | '));
  check('no inline event handler attributes except docs nav', name.startsWith('docs') || !/\son(click|load|error)=/.test(html));
  const anchors = attr(html, /href="#([^"]+)"/g);
  const missing = anchors.filter(a => !ids.includes(a));
  check('every #anchor target exists', missing.length === 0, [...new Set(missing)].join(', '));
  check('theme.js loads before the stylesheet (no flash of wrong theme)',
    html.indexOf('theme.js') > -1 && html.indexOf('theme.js') < html.indexOf('rel="stylesheet" href="' + (name === 'index.html' ? 'assets/chasha-ui.css' : 'docs.css')));
}

section('Assets referenced by the pages exist');
for (const [name, html] of Object.entries(pages)) {
  const base = name.includes('/') ? dirname(name) : '.';
  const refs = [...attr(html, /\s(?:src|href)="([^"#?]+)(?:[?#][^"]*)?"/g)]
    .filter(u => !/^(https?:|tel:|mailto:|data:|\/\/)/.test(u));
  const gone = refs.filter(u => !existsSync(join(ROOT, base, u)) && !existsSync(join(ROOT, base, u, 'index.html')));
  check(`${name}: all ${refs.length} local refs resolve`, gone.length === 0, gone.join(', '));
}

section('Farmer-facing wording rules (AGENTS.md)');
{
  const visible = pages['index.html'].replace(/<script[\s\S]*?<\/script>/g, '').replace(/<!--[\s\S]*?-->/g, '');
  check('no model vendor / model ids on the public page', !/grok|xai\b|x\.ai|claude|gpt-|gemini/i.test(visible));
  check('uses "কৃষি পরামর্শ", not "copilot", in visible text', !/copilot/i.test(visible.replace(/id="copilot"|href="#copilot"/g, '')));
  check('says সবুজতা, not NDVI, in visible text', !/NDVI/.test(visible.replace(/<[^>]+class="[^"]*ndvi[^"]*"[^>]*>/gi, '')));
  check('16123 hotline present', /16123|১৬১২৩/.test(pages['index.html']));
  check('decision-support disclaimer present', /চূড়ান্ত রোগ নির্ণয় নয়|ভুল হতে পারে/.test(pages['index.html']));
}

// ---------------------------------------------------------------- JS <-> HTML id contract
section('Element-id contract between scripts and index.html');
{
  const html = pages['index.html'];
  const htmlIds = new Set(attr(html, /\sid="([^"]+)"/g));
  const inline = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]).join('\n');
  const files = readdirSync(join(ROOT, 'assets')).filter(f => f.endsWith('.js') && !f.includes('theme'));
  // ids a script creates itself at runtime are legitimate
  const created = /(?:\.id\s*=\s*['"]|\bid=\\?['"])([A-Za-z][\w-]*)/g;
  for (const src of [['index.html (inline)', inline], ...files.map(f => ['assets/' + f, read('assets/' + f)])]) {
    const used = [...src[1].matchAll(/getElementById\(\s*['"]([^'"]+)['"]\s*\)/g)].map(m => m[1]);
    const made = new Set([...src[1].matchAll(created)].map(m => m[1]));
    const absent = [...new Set(used)].filter(id => !htmlIds.has(id) && !made.has(id));
    check(`${src[0]}: ${new Set(used).size} getElementById targets exist`, absent.length === 0, absent.join(', '));
  }
  const required = ['menuBtn', 'mobileMenu', 'fileInput', 'dropzone', 'scanBtn', 'chatForm', 'chatInput', 'satMap', 'obMap', 'weatherCard', 'toastContainer', 'camModal'];
  check('critical ids still present', required.every(i => htmlIds.has(i)), required.filter(i => !htmlIds.has(i)).join(', '));
}

// ---------------------------------------------------------------- behaviour guards (source-level)
section('Upload validation');
{
  const h = pages['index.html'];
  const fn = h.slice(h.indexOf('function handleFile()'), h.indexOf('// ============ DISEASE API CALL'));
  check('handleFile rejects non-image files (drag-and-drop bypasses accept="image/*")', /isImage/.test(fn) && /image\\\//.test(fn) && /showToast\('error'/.test(fn));
  check('handleFile still enforces the 10 MB limit', /10 \* 1024 \* 1024/.test(fn));
  check('non-image rejection happens before the file is read', fn.indexOf('isImage') > -1 && fn.indexOf('isImage') < fn.indexOf('new FileReader'));
}

// ---------------------------------------------------------------- PWA
section('PWA files');
{
  const mf = JSON.parse(read('manifest.webmanifest'));
  check('manifest has name, start_url, display, theme_color', !!(mf.name && mf.start_url && mf.display && mf.theme_color));
  check('manifest icons exist', mf.icons.every(i => existsSync(join(ROOT, i.src))));
  const png = p => { const b = readFileSync(join(ROOT, p)); return b.slice(0, 8).toString('hex') === '89504e470d0a1a0a' ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null; };
  check('icon-192.png is a 192x192 PNG', JSON.stringify(png('icons/icon-192.png')) === '[192,192]', String(png('icons/icon-192.png')));
  check('icon-512.png is a 512x512 PNG', JSON.stringify(png('icons/icon-512.png')) === '[512,512]', String(png('icons/icon-512.png')));
  const sw = read('sw.js');
  const shell = [...sw.match(/const SHELL = \[([^\]]*)\]/)[1].matchAll(/'\.\/([^']*)'/g)].map(m => m[1]).filter(Boolean);
  const absent = shell.filter(f => !existsSync(join(ROOT, f)));
  check(`service-worker shell lists ${shell.length} files, all exist`, absent.length === 0, absent.join(', '));
  check('service worker caches the stylesheet, theme.js and logo', ['assets/chasha-ui.css', 'assets/theme.js', 'assets/logo.webp'].every(f => shell.includes(f)));
  check('service worker cache version is versioned', /const VER = 'chasha-v\d+-\d+'/.test(sw));
  check('removed stylesheet is not referenced anywhere', !/chasha-v2\.css/.test(sw) && !/chasha-v2\.css/.test(pages['index.html']));
}

// ---------------------------------------------------------------- CSS integrity
const css = { ui: read('assets/chasha-ui.css'), docs: read('docs/docs.css') };
section('CSS integrity');
for (const [k, src] of Object.entries(css)) {
  const noComments = src.replace(/\/\*[\s\S]*?\*\//g, '');
  const noStrings = noComments.replace(/"[^"]*"|'[^']*'/g, '""');
  check(`${k}: braces balance`, (noStrings.match(/{/g) || []).length === (noStrings.match(/}/g) || []).length);
  const defined = new Set([...noComments.matchAll(/(--[\w-]+)\s*:/g)].map(m => m[1]));
  const used = new Set([...noComments.matchAll(/var\((--[\w-]+)/g)].map(m => m[1]));
  const undef = [...used].filter(v => !defined.has(v));
  check(`${k}: every var(--x) is defined`, undef.length === 0, undef.join(', '));
  check(`${k}: no leftover hex colours from the old sage/cream palette`, !/#(7a9471|4f6b48|c5d4bc|faf7f0|f3ecd9|2a3528|5b6b57|c8924a|b66b4a|fffdf8)/i.test(noComments.replace(/--[\w-]+:[^;]+;/g, '')));
  check(`${k}: honours prefers-reduced-motion`, /prefers-reduced-motion:\s*reduce/.test(src));
}
{
  const html = pages['index.html'];
  const classes = new Set(attr(html, /\bclass="([^"]+)"/g).flatMap(c => c.split(/\s+/)));
  const cssText = css.ui;
  const hooks = ['card', 'glass', 'btn-v2', 'pill', 'toast', 'msg', 'chip', 'div-cap', 'dropzone', 'scanner-frame', 'weather-card', 'disaster-card', 'eye', 'bar', 'theme-switch', 'hero-art', 'mobile-menu'];
  const unstyled = hooks.filter(h => !cssText.includes('.' + h));
  check('all core component classes are styled', unstyled.length === 0, unstyled.join(', '));
  const used = [...classes].filter(c => /^(bg-slider|bg-overlay|glass|card|upload-card|nav-links|logo-mark|hero-art|theme-switch)$/.test(c));
  check('slideshow markup is gone', !classes.has('bg-slider') && !classes.has('bg-slide'));
  check('hooks the JS relies on exist in markup', ['reveal', 'reveal-v2', 'dropzone', 'scanner-view', 'scan-corner', 'div-cap'].every(c => classes.has(c)), used.join(','));
}

section('Touch targets');
{
  const size = re => { const m = re.exec(css.ui); return m ? [+m[1], +m[2]] : null; };
  const d = size(/\.theme-switch button\{width:(\d+)px;height:(\d+)px/);
  const m = size(/@media \(max-width:640px\)\{\.theme-switch button\{width:(\d+)px;height:(\d+)px/);
  check('theme switch buttons are at least 32x32 on desktop', !!d && d[0] >= 32 && d[1] >= 32, String(d));
  check('theme switch buttons are at least 34x34 on phones', !!m && m[0] >= 34 && m[1] >= 34, String(m));
  check('primary controls are at least 40px tall (44px on phones)', /min-height:40px/.test(css.ui) && /min-height:44px/.test(css.ui));
}

section('Robustness');
{
  const h = pages['index.html'];
  const t = h.slice(h.indexOf('function showToast'), h.indexOf('function showToast') + 900);
  check('toast title and message are HTML-escaped (server/browser error text is untrusted)', /escToast\(title\)/.test(t) && /escToast\(msg\)/.test(t) && !/\$\{(title|msg)\}/.test(t));
  check('every form control is labelled (file input included)', /id="fileInput"[^>]*aria-label=/.test(h));
}

section('Device adaptation');
{
  for (const f of ['index.html', 'docs/index.html'])
    check(`${f}: viewport meta has viewport-fit=cover (notched phones)`, /name="viewport"[^>]*viewport-fit=cover/.test(pages[f]));
  check('index.html: pinch-zoom is not disabled', !/user-scalable=(no|0)/.test(pages['index.html']) && !/maximum-scale=1(\.0)?["\s,]/.test(pages['index.html']));
  for (const [name, c] of [['ui', css.ui], ['docs', readFileSync(join(ROOT, 'docs/docs.css'), 'utf8')]]) {
    check(`${name}: respects safe-area insets`, /env\(safe-area-inset-left/.test(c) && /env\(safe-area-inset-right/.test(c));
    check(`${name}: has a landscape / short-viewport rule`, /max-height:520px\) and \(orientation:landscape\)/.test(c));
    check(`${name}: has a coarse-pointer rule`, /pointer:coarse/.test(c));
    check(`${name}: scales up for 1600px+ and 2000px+ screens`, /min-width:1600px/.test(c) && /min-width:2000px/.test(c));
    check(`${name}: has a very-small-screen rule (<=340px)`, /max-width:3[24]0px/.test(c));
  }
  check('ui: tablet band (641-960px) is handled', /min-width:641px\) and \(max-width:960px/.test(css.ui));
  check('ui: dynamic viewport units used with a vh fallback', /100dvh/.test(css.ui) && /100vh/.test(css.ui));
  check('ui: mobile menu can scroll on short screens', /\.mobile-menu\{max-height:calc\(100vh/.test(css.ui) && /overflow-y:auto/.test(css.ui));
  check('ui: touch-action manipulation on controls (no 300ms delay)', /touch-action:manipulation/.test(css.ui));
}

// ---------------------------------------------------------------- tokens + contrast
section('Design tokens: light/dark parity and contrast');
function tokens(src, selectorRe) {
  const out = {};
  for (const m of src.matchAll(selectorRe)) for (const d of m[1].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[d[1]] = d[2].trim();
  return out;
}
const lightUI = tokens(css.ui, /(?:^|\n):root\{([\s\S]*?)\n\}/g);
const darkUI = tokens(css.ui, /:root\[data-theme="dark"\]\{([\s\S]*?)\n\}/g);
const lightDocs = tokens(css.docs, /(?:^|\n):root\{([\s\S]*?)\n\}/g);
const darkDocs = tokens(css.docs, /:root\[data-theme="dark"\]\{([\s\S]*?)\n\}/g);
const required = ['--bg', '--surface', '--surface-2', '--sunken', '--line', '--line-strong', '--ink', '--ink-2', '--ink-soft', '--accent', '--accent-soft', '--accent-line', '--warn', '--danger'];
check('UI light defines every core token', required.every(t => t in lightUI), required.filter(t => !(t in lightUI)).join(','));
check('UI dark overrides every core token', required.every(t => t in darkUI), required.filter(t => !(t in darkUI)).join(','));
check('docs light defines every core token', required.every(t => t in lightDocs), required.filter(t => !(t in lightDocs)).join(','));
check('docs dark overrides every core token', required.every(t => t in darkDocs), required.filter(t => !(t in darkDocs)).join(','));
check('UI dark defines button label colour for the lime fill', '--accent-ink' in darkUI && '--accent-solid' in darkUI);

const parse = v => {
  let m = /^#([0-9a-f]{6})$/i.exec(v); if (m) return [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16)).concat(1);
  m = /^#([0-9a-f]{3})$/i.exec(v); if (m) return [0, 1, 2].map(i => parseInt(m[1][i] + m[1][i], 16)).concat(1);
  m = /^rgba?\(([^)]+)\)$/i.exec(v); if (m) { const p = m[1].split(',').map(Number); return [p[0], p[1], p[2], p[3] ?? 1]; }
  return null;
};
const over = (fg, bg) => fg.slice(0, 3).map((c, i) => c * fg[3] + bg[i] * (1 - fg[3]));
const lum = ([r, g, b]) => { const f = c => { c /= 255; return c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; }; return .2126 * f(r) + .7152 * f(g) + .0722 * f(b); };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + .05) / (y + .05); };
function contrast(theme, fgTok, bgTok, min, label) {
  const t = theme.t, base = parse(t['--surface']).slice(0, 3);
  const bg = over(parse(t[bgTok]) || [255, 255, 255, 1], [...base, 1]);
  const fgRaw = parse(t[fgTok] || fgTok);
  const fg = over(fgRaw, [...bg, 1]);
  const r = ratio(fg, bg);
  check(`${theme.name}: ${label} ≥ ${min}:1`, r >= min, r.toFixed(2));
}
const LIGHT = { name: 'light', t: lightUI };
const DARK = { name: 'dark', t: { ...lightUI, ...darkUI } };
for (const th of [LIGHT, DARK]) {
  contrast(th, '--ink', '--bg', 7, 'body text on page');
  contrast(th, '--ink', '--surface', 7, 'body text on card');
  contrast(th, '--ink-2', '--surface', 4.5, 'secondary text on card');
  contrast(th, '--ink-soft', '--bg', 4.5, 'muted text on page');
  contrast(th, '--ink-soft', '--surface', 4.5, 'muted text on card');
  contrast(th, '--ink-soft', '--sunken', 4.5, 'muted text on sunken');
  contrast(th, '--accent', '--surface', 4.5, 'accent text on card');
  contrast(th, '--accent', '--accent-soft', 4.5, 'accent text on its soft pill');
  contrast(th, '--warn', '--warn-soft', 4.5, 'warning text on its soft pill');
  contrast(th, '--danger', '--danger-soft', 4.5, 'danger text on its soft pill');
  contrast(th, '--info', '--info-soft', 4.5, 'info text on its soft pill');
}
{
  const l = parse(lightUI['--accent-ink'] || '#ffffff'), ls = parse(lightUI['--accent-solid']);
  check('light: white label on green button ≥ 4.5:1', ratio(l, ls) >= 4.5, ratio(l, ls).toFixed(2));
  const dk = parse(darkUI['--accent-ink']), ds = parse(darkUI['--accent-solid']);
  check('dark: dark label on lime button ≥ 7:1', ratio(dk, ds) >= 7, ratio(dk, ds).toFixed(2));
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
