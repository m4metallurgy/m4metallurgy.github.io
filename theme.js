// Runs before the page paints so the right theme shows straight away.
// The choice is kept in this browser only (localStorage), never sent anywhere.
(function () {
  var root = document.documentElement;
  function saved() {
    try { return localStorage.getItem('m4-theme'); } catch (e) { return null; } // storage blocked
  }
  var t = saved() || (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  root.setAttribute('data-theme', t);
  // Keep every open page in step with the last choice: when another tab switches,
  // and when the browser's Back button brings back a page kept from earlier.
  function follow() {
    var s = saved();
    if ((s === 'light' || s === 'dark') && s !== root.getAttribute('data-theme')) root.setAttribute('data-theme', s);
  }
  window.addEventListener('storage', function (e) { if (e.key === 'm4-theme') follow(); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) follow(); });
})();
