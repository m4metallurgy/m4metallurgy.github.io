/* Aluminium pages: on a phone the route strip scrolls sideways, so bring the step you are on into view. */
(function () {
  Array.prototype.forEach.call(document.querySelectorAll('.pr-route a[aria-current="page"]'), function (a) {
    var strip = a.closest('ol'), gap = a.getBoundingClientRect().left - strip.getBoundingClientRect().left;
    strip.scrollLeft += gap - (strip.clientWidth - a.offsetWidth) / 2;
  });
}());
