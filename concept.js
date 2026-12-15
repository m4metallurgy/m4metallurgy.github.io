// Concept pages: just the light / dark toggle. No network calls.
(function () {
  'use strict';
  var root = document.documentElement;
  var t = document.querySelector('.theme-toggle');
  if (t) t.addEventListener('click', function () {
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('m4-theme', next); } catch (e) { /* ignore */ }
  });
})();
