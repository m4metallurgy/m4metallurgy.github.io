// Runs before the page paints so the right theme shows straight away.
// The choice is kept in this browser only (localStorage), never sent anywhere.
(function () {
  var t = 'light';
  try {
    t = localStorage.getItem('m4-theme') ||
        (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  } catch (e) { /* storage blocked: fall back to light */ }
  document.documentElement.setAttribute('data-theme', t);
})();
