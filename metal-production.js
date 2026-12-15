// Global metal production page: draws the bar charts from the tables on the page.
// Edit a table row (its data-v value) and the chart follows. No network calls.
(function () {
  'use strict';

  var tip = document.querySelector('.mp-tip');
  function rowsOf(id) {
    var t = document.getElementById(id);
    return t ? Array.prototype.slice.call(t.querySelectorAll('tbody tr')) : [];
  }
  function cells(tr) { return Array.prototype.map.call(tr.cells, function (c) { return c.textContent.trim(); }); }
  function fmt(v) { return v.toLocaleString('en-US', { maximumFractionDigits: 1 }); }

  /* ---------- tooltip: on hover and on keyboard focus ---------- */
  function showTip(el) {
    var text = el.getAttribute('data-tip-title'), more = el.getAttribute('data-tip');
    tip.textContent = '';
    var b = document.createElement('b'); b.textContent = text; tip.appendChild(b);
    if (more) tip.appendChild(document.createTextNode(more));
    tip.hidden = false;
    var r = el.getBoundingClientRect();
    var w = tip.offsetWidth, h = tip.offsetHeight;
    var bar = el.querySelector('.mp-bar') || el;
    var br = bar.getBoundingClientRect();
    var x = Math.min(window.innerWidth - w - 8, Math.max(8, br.right - w / 2));
    var y = r.top - h - 6;
    if (y < 8) y = r.bottom + 6;
    tip.style.setProperty('left', x + 'px');
    tip.style.setProperty('top', y + 'px');
  }
  function hideTip() { tip.hidden = true; }
  function hoverable(el) {
    el.setAttribute('tabindex', '0');
    el.addEventListener('pointerenter', function () { showTip(el); });
    el.addEventListener('pointerleave', hideTip);
    el.addEventListener('focus', function () { showTip(el); });
    el.addEventListener('blur', hideTip);
  }
  window.addEventListener('scroll', hideTip, { passive: true });

  /* ---------- horizontal bars ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('.mp-bars'), function (box) {
    var rows = rowsOf(box.getAttribute('data-table'));
    var unit = box.getAttribute('data-unit') || '';
    var world = parseFloat(box.getAttribute('data-world')) || 0;
    var pct = unit === '%';
    var max = pct ? 100 : Math.max.apply(null, rows.map(function (tr) { return parseFloat(tr.getAttribute('data-v')) || 0; }));
    var bars = [];
    rows.forEach(function (tr) {
      var c = cells(tr), v = parseFloat(tr.getAttribute('data-v')) || 0;
      var row = document.createElement('div'); row.className = 'mp-row';
      var name = document.createElement('span'); name.className = 'mp-name';
      name.textContent = c[0];
      if (pct && c[1]) { var sm = document.createElement('small'); sm.textContent = ' · ' + c[1]; name.appendChild(sm); }
      var track = document.createElement('span'); track.className = 'mp-track';
      var bar = document.createElement('span'); bar.className = 'mp-bar';
      var val = document.createElement('span'); val.className = 'mp-val';
      val.textContent = pct ? Math.round(v) + '%' : (c[1] || fmt(v));
      track.appendChild(bar); track.appendChild(val);
      row.appendChild(name); row.appendChild(track);
      // what the tooltip says
      var title = c[0] + (pct ? '' : ': ' + (c[1] || fmt(v)) + ' ' + unit);
      var more = [];
      if (pct) { more.push(tr.getAttribute('data-tip') || ''); }
      else {
        if (c[2]) more.push(c[2] + ' vs 2024');
        if (world) more.push(Math.round(v / world * 1000) / 10 + '% of the world');
      }
      row.setAttribute('data-tip-title', title);
      row.setAttribute('data-tip', more.filter(Boolean).join(' · '));
      row.setAttribute('aria-label', title + (more.length ? '. ' + more.join('. ') : ''));
      hoverable(row);
      box.appendChild(row);
      bars.push([bar, v]);
    });
    // grow the bars in (leave room after the longest bar for its number)
    requestAnimationFrame(function () {
      bars.forEach(function (b) {
        b[0].style.setProperty('width', 'calc((100% - 64px) * ' + (max ? b[1] / max : 0).toFixed(4) + ')');
      });
    });
  });

  /* ---------- the tall segmented bar ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('.mp-seg'), function (box) {
    var rows = rowsOf(box.getAttribute('data-table'));
    var legend = document.createElement('ul'); legend.className = 'mp-legend';
    rows.forEach(function (tr, i) {
      var c = cells(tr), v = parseFloat(tr.getAttribute('data-v')) || 0;
      if (v <= 0) return;
      var part = document.createElement('span');
      part.className = 'mp-part mp-p' + (i + 1);
      part.style.setProperty('flex', v + ' 1 0');
      part.style.setProperty('min-width', '3px');
      part.setAttribute('data-tip-title', c[0]);
      part.setAttribute('data-tip', c[1] + ' of crude steel');
      part.setAttribute('aria-label', c[0] + ': ' + c[1]);
      var printed = v >= 8;                      // a block too narrow for its label prints none
      if (printed) part.textContent = c[1];
      hoverable(part);
      box.appendChild(part);
      var li = document.createElement('li');
      var sw = document.createElement('i'); sw.className = 'mp-p' + (i + 1);
      li.appendChild(sw);
      li.appendChild(document.createTextNode(c[0] + (printed ? '' : ' ' + c[1])));
      legend.appendChild(li);
    });
    box.parentNode.insertBefore(legend, box.nextSibling);
  });
})();
