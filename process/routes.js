/* The pages of the two electric routes (process/route-*.html and others). Loaded at the end of the page, no network calls.
   The drawings move by themselves (SVG animation). This adds a pause button to each one, stops those
   that are out of sight, and starts them paused for people who asked their device for less motion. */
(function () {
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var seen = 'IntersectionObserver' in window ? new IntersectionObserver(function (list) {
    list.forEach(function (e) { e.target.rmSeen = e.isIntersecting; apply(e.target); });
  }, { rootMargin: '80px' }) : null;

  function apply(fig) {
    var svg = fig.querySelector('svg'), run = !fig.rmOff && fig.rmSeen;
    fig.classList.toggle('rm-stop', !run);
    if (svg.pauseAnimations) { if (run) svg.unpauseAnimations(); else svg.pauseAnimations(); }
  }
  Array.prototype.forEach.call(document.querySelectorAll('.rm-anim'), function (fig) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'rm-play';
    function label() {
      b.textContent = fig.rmOff ? '▶ Play' : '⏸ Pause';
      b.setAttribute('aria-label', fig.rmOff ? 'Play the drawing' : 'Pause the drawing');
    }
    fig.rmOff = calm;
    fig.rmSeen = !seen;
    b.addEventListener('click', function () { fig.rmOff = !fig.rmOff; label(); apply(fig); });
    label();
    fig.insertBefore(b, fig.firstChild);
    apply(fig);
    if (seen) seen.observe(fig);
  });
}());
