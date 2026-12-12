/* App shell behaviour only: header state, section scroll-spy, menu a11y. No data or API logic. */
(function () {
  'use strict';
  var nav = document.querySelector('nav');
  var menuBtn = document.getElementById('menuBtn');
  var menu = document.getElementById('mobileMenu');
  var links = Array.prototype.slice.call(document.querySelectorAll('.nav-links a[href^="#"], #mobileMenu a[href^="#"]'));

  function onScroll() { if (nav) nav.classList.toggle('scrolled', window.scrollY > 4); }
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  // keep aria-expanded in step with the existing toggle in index.html
  if (menuBtn && menu) {
    var sync = function () { menuBtn.setAttribute('aria-expanded', menu.classList.contains('open') ? 'true' : 'false'); };
    new MutationObserver(sync).observe(menu, { attributes: true, attributeFilter: ['class'] });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && menu.classList.contains('open')) { menuBtn.click(); menuBtn.focus(); }
    });
    window.addEventListener('resize', function () {
      if (window.innerWidth > 960 && menu.classList.contains('open')) menuBtn.click();
    });
  }

  // scroll-spy: mark the nav link of the section nearest the top
  var targets = [];
  links.forEach(function (a) {
    var id = a.getAttribute('href').slice(1);
    var el = id && document.getElementById(id);
    if (el && targets.indexOf(el) < 0) targets.push(el);
  });
  function spy() {
    var line = (nav ? nav.offsetHeight : 60) + window.innerHeight * 0.25, cur = null;
    targets.forEach(function (el) { if (el.getBoundingClientRect().top <= line) cur = el.id; });
    links.forEach(function (a) {
      if (a.getAttribute('href') === '#' + cur) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current');
    });
  }
  spy();
  window.addEventListener('scroll', spy, { passive: true });
})();
