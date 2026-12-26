/* Copper pages (copper/*.html). Loaded at the end of the page, no network calls.
   The drawings move by themselves (SVG animation). This adds a pause button to each one, stops those
   that are out of sight, and starts them paused for people who asked their device for less motion. */
(function () {
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var seen = 'IntersectionObserver' in window ? new IntersectionObserver(function (list) {
    list.forEach(function (e) { e.target.cuSeen = e.isIntersecting; apply(e.target); });
  }, { rootMargin: '80px' }) : null;

  function apply(fig) {
    var svg = fig.querySelector('svg'), run = !fig.cuOff && fig.cuSeen;
    fig.classList.toggle('cu-stop', !run);
    if (svg.pauseAnimations) { if (run) svg.unpauseAnimations(); else svg.pauseAnimations(); }
  }
  Array.prototype.forEach.call(document.querySelectorAll('.cu-anim'), function (fig) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'cu-play';
    function label() {
      b.textContent = fig.cuOff ? '▶ Play' : '⏸ Pause';
      b.setAttribute('aria-label', fig.cuOff ? 'Play the drawing' : 'Pause the drawing');
    }
    fig.cuOff = calm;
    fig.cuSeen = !seen;
    b.addEventListener('click', function () { fig.cuOff = !fig.cuOff; label(); apply(fig); });
    label();
    fig.insertBefore(b, fig.firstChild);
    apply(fig);
    if (seen) seen.observe(fig);
  });
}());
