/* Theme: light | dark. Light is the default. Loaded synchronously in <head> (after the theme-color meta)
   so the right theme is set before first paint. The choice is stored in localStorage as "chasha-theme". */
(function () {
  'use strict';
  var KEY = 'chasha-theme', root = document.documentElement;
  var DARK_META = '#0f1011';

  function stored() { try { return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light'; } catch (e) { return 'light'; } }

  function apply(theme) {
    root.setAttribute('data-theme', theme);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      if (!meta.getAttribute('data-light')) meta.setAttribute('data-light', meta.getAttribute('content') || '#ffffff');
      meta.setAttribute('content', theme === 'dark' ? DARK_META : meta.getAttribute('data-light'));
    }
    var btns = document.querySelectorAll('.theme-switch [data-theme-set]');
    for (var i = 0; i < btns.length; i++) btns[i].setAttribute('aria-pressed', btns[i].getAttribute('data-theme-set') === theme ? 'true' : 'false');
    try { document.dispatchEvent(new CustomEvent('themechange', { detail: { theme: theme } })); } catch (e) {}
  }

  function set(theme) {
    theme = theme === 'dark' ? 'dark' : 'light';
    try { localStorage.setItem(KEY, theme); } catch (e) {}
    apply(theme);
  }

  apply(stored());

  document.addEventListener('DOMContentLoaded', function () {
    var btns = document.querySelectorAll('.theme-switch [data-theme-set]');
    for (var i = 0; i < btns.length; i++) btns[i].addEventListener('click', function (e) { set(e.currentTarget.getAttribute('data-theme-set')); });
    apply(stored());
  });

  window.addEventListener('storage', function (e) { if (e.key === KEY) apply(stored()); });
  window.ChashaTheme = { set: set, get: stored };
})();
