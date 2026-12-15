// Search box and one checkbox filter, for software.html ("free only") and furnaces.html ("lab only").
// The .cx-find box may set data-flag (row attribute the checkbox keeps, default data-free) and
// data-noun (default tool). Runs in the page only, no network calls.
(function () {
  'use strict';
  var box = document.querySelector('.cx-find');
  if (!box) return;
  box.hidden = false; // the controls only make sense when this script runs
  var q = box.querySelector('input[type="search"]');
  var free = box.querySelector('input[type="checkbox"]');
  var count = box.querySelector('.cx-count');
  var flag = box.getAttribute('data-flag') || 'data-free';
  var noun = box.getAttribute('data-noun') || 'tool';
  var ROWS = 'table:not(.cx-quick) tbody tr'; // small helper tables (cx-quick) inside a section are not entries
  var sections = [].slice.call(document.querySelectorAll('section[data-tools]'));
  var rows = [];
  sections.forEach(function (s) {
    var title = s.querySelector('h2').textContent;
    [].forEach.call(s.querySelectorAll(ROWS), function (tr) {
      // match on the section title too, so "casting" finds every casting tool
      rows.push({ tr: tr, text: (title + ' ' + tr.textContent).toLowerCase() });
    });
  });

  function update() {
    var words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
    var shown = 0;
    rows.forEach(function (r) {
      var ok = (!free.checked || r.tr.hasAttribute(flag)) &&
        words.every(function (w) { return r.text.indexOf(w) !== -1; });
      r.tr.hidden = !ok;
      if (ok) shown++;
    });
    sections.forEach(function (s) { s.hidden = !s.querySelector(ROWS + ':not([hidden])'); });
    count.textContent = shown ? 'Showing ' + shown + ' of ' + rows.length + ' ' + noun + 's'
                              : 'No ' + noun + ' matches. Try fewer or different words.';
  }

  q.addEventListener('input', update);
  free.addEventListener('change', update);
  update();
})();
