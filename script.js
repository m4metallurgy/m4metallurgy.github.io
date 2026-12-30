// m4metallurgy: all the little animations. No network calls, no tracking.
(function () {
  'use strict';

  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- light / dark: the hanging lamp in the picture ---------- */
  function toggleTheme() {
    var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('m4-theme', next); } catch (e) { /* ignore */ }
  }
  var corner = document.querySelector('.theme-toggle');
  if (corner) corner.addEventListener('click', toggleTheme);

  /* ---------- the scene: Jerry, the desk and the plant ---------- */
  var scene = document.querySelector('.scene');
  var wrap = scene.querySelector('.portal-wrap');
  var btn = wrap.querySelector('.avatar-btn');
  var me = wrap.querySelector('.me');
  var outfits = {
    casual: wrap.querySelector('.outfit-casual'),
    safety: wrap.querySelector('.outfit-safety')
  };
  var bubble = wrap.querySelector('.bubble');
  var bubbleText = bubble.querySelector('.bubble-text');
  var touchOnly = window.matchMedia('(hover: none)').matches;
  function readLines(sel) {
    return Array.prototype.map.call(document.querySelectorAll(sel + ' li'), function (li) {
      return (touchOnly && li.getAttribute('data-touch')) || li.textContent.trim();
    }).filter(Boolean);
  }
  var lines = { casual: readLines('.lines-casual'), safety: readLines('.lines-safety') };
  if (!lines.casual.length) lines.casual = ['Hi!'];
  if (!lines.safety.length) lines.safety = ['Safety first!'];
  var lineIndex = { casual: 0, safety: -1 };

  // embers floating up in the furnace behind him
  var embers = wrap.querySelector('.embers');
  var emberCount = reduceMotion ? 0 : 18;
  for (var i = 0; i < emberCount; i++) {
    var e = document.createElement('i');
    e.style.setProperty('--x', (Math.random() * 100).toFixed(1) + '%');
    e.style.setProperty('--d', (2.6 + Math.random() * 3).toFixed(2) + 's');
    e.style.setProperty('--delay', (-Math.random() * 6).toFixed(2) + 's');
    e.style.setProperty('--s', (2 + Math.random() * 3).toFixed(1) + 'px');
    e.style.setProperty('--drift', ((Math.random() - 0.5) * 50).toFixed(0) + 'px');
    embers.appendChild(e);
  }

  // Jerry leans and turns toward the mouse (or your finger)
  var target = { x: 0, y: 0 }, current = { x: 0, y: 0 }, frame = 0;
  function clamp(v) { return Math.max(-1, Math.min(1, v)); }
  function tick() {
    current.x += (target.x - current.x) * 0.08;
    current.y += (target.y - current.y) * 0.08;
    wrap.style.setProperty('--mx', current.x.toFixed(4));
    wrap.style.setProperty('--my', current.y.toFixed(4));
    if (Math.abs(target.x - current.x) > 0.001 || Math.abs(target.y - current.y) > 0.001) {
      frame = requestAnimationFrame(tick);
    } else {
      frame = 0;
    }
  }
  function lookAt(x, y) {
    var r = btn.getBoundingClientRect();
    target.x = clamp((x - (r.left + r.width / 2)) / (window.innerWidth / 2));
    target.y = clamp((y - (r.top + r.height * 0.25)) / (window.innerHeight / 2));
    if (!frame) frame = requestAnimationFrame(tick);
  }
  if (!reduceMotion) {
    window.addEventListener('pointermove', function (ev) { lookAt(ev.clientX, ev.clientY); }, { passive: true });
    document.addEventListener('pointerleave', function () {
      target.x = 0; target.y = 0;
      if (!frame) frame = requestAnimationFrame(tick);
    });
  }

  // blinking
  function blink() {
    me.classList.add('blinking');
    setTimeout(function () { me.classList.remove('blinking'); }, 140);
  }
  function scheduleBlink() {
    setTimeout(function () {
      blink();
      if (Math.random() < 0.25) setTimeout(blink, 280); // the odd double blink
      scheduleBlink();
    }, 2200 + Math.random() * 4200);
  }
  if (!reduceMotion) scheduleBlink();

  // speech bubble
  var hideTimer = 0;
  function say(text, ms) {
    bubbleText.textContent = text;
    bubble.classList.add('show');
    clearBubble();
    clearTimeout(hideTimer);
    hideTimer = setTimeout(function () { bubble.classList.remove('show'); }, ms || 3400);
  }
  function nextLine(kind) {
    var list = lines[kind];
    var start = kind === 'casual' && list.length > 1 ? 1 : 0; // the first desk line is the hello
    var n = lineIndex[kind] + 1;
    if (n >= list.length || n < start) n = start;
    lineIndex[kind] = n;
    return list[n];
  }

  /* ---------- desk mode / plant mode ---------- */
  function mode() { return scene.getAttribute('data-mode'); }
  function setMode(next, instant) {
    if (next === mode()) return;
    closePop();
    hideLabel();
    scene.setAttribute('data-mode', next);
    if (corner) corner.hidden = next !== 'plant'; // the lamp is hidden in the plant: show the corner switch there
    var outfit = next === 'plant' ? 'safety' : 'casual';
    function swap() {
      outfits.casual.classList.toggle('is-on', outfit === 'casual');
      outfits.safety.classList.toggle('is-on', outfit === 'safety');
    }
    if (instant) { // opening the page straight into the plant: no hop, no fade from the desk
      scene.classList.add('no-fade');
      swap();
      requestAnimationFrame(function () { requestAnimationFrame(function () { scene.classList.remove('no-fade'); }); });
    } else {
      btn.classList.remove('hop');
      void btn.offsetWidth; // restart the hop animation
      btn.classList.add('hop');
      setTimeout(swap, reduceMotion ? 0 : 140);
    }
    say(nextLine(outfit));
    if (next === 'plant') startReadouts(); else stopReadouts();
  }
  // the explanation pages link back with index.html#plant (steel), #bf-bof, #scrap-eaf or #dri-eaf (steel, that route), #aluminium, #copper, #titanium, #battery-metals, #rare-earths, #gold or #silicon: open straight into plant mode
  if (/^#(plant|bf-bof|scrap-eaf|dri-eaf|aluminium|copper|titanium|battery-metals|rare-earths|gold|silicon)$/.test(location.hash)) setTimeout(function () { setMode('plant', true); }, 0);
  var askedAt = 0;
  btn.addEventListener('click', function () {
    // in the plant Jerry stands right between the machines: one stray tap on him must not make the plant disappear
    if (finger && mode() === 'plant' && Date.now() - askedAt > 5000) {
      askedAt = Date.now();
      say('Tap me once more to go back to my desk.', 5000);
      return;
    }
    askedAt = 0;
    setMode(mode() === 'plant' ? 'office' : 'plant');
    // re-label once the new outfit is showing
    setTimeout(function () { if (!finger && btn.matches(':hover')) showLabel(btn); }, reduceMotion ? 0 : 170);
  });

  /* ---------- hand-written hover labels ----------
     Only for a mouse or the keyboard. A finger can't hover: there a tap goes straight to the pop-up. */
  var finger = false;
  document.addEventListener('pointerdown', function (ev) { finger = ev.pointerType === 'touch'; }, true);
  function onHover(el, enter, leave) {
    el.addEventListener('pointerenter', function (ev) { if (ev.pointerType !== 'touch') enter(); });
    el.addEventListener('pointerleave', function (ev) { if (ev.pointerType !== 'touch') leave(); });
    el.addEventListener('focus', function () { if (!finger) enter(); });
    el.addEventListener('blur', leave);
  }
  var label = scene.querySelector('.hover-label');
  var labelText = label.querySelector('.hl-text');
  function labelFor(el) {
    if (el === btn) return mode() === 'plant' ? btn.getAttribute('data-label-plant') : btn.getAttribute('data-label');
    return el.getAttribute('data-label');
  }
  function showLabel(el) {
    var text = labelFor(el);
    if (!text) return;
    labelText.textContent = text;
    var s = scene.getBoundingClientRect();
    var note = mode() === 'office' && el.getAttribute('data-note');
    label.classList.toggle('note', !!note);
    noteArrow.classList.remove('show');
    if (note) { placeNote(el, note, s); return; }
    label.style.removeProperty('max-width');
    var r = (el === btn ? (wrap.querySelector('.outfit.is-on .hit-a') || wrap.querySelector('.outfit.is-on .outfit-img')) : (el.querySelector('.label-anchor') || el)).getBoundingClientRect();
    label.classList.remove('below');
    label.classList.add('show');
    var lw = label.offsetWidth, lh = label.offsetHeight;
    var cx = r.left + r.width / 2 - s.left;
    var top = r.top - s.top - lh - 2;
    if (top < (el === btn ? -46 : -30)) { // no room above: put it underneath
      label.classList.add('below');
      top = r.bottom - s.top + 2;
    }
    var B = stageBounds(s);
    var left = Math.max(B.l - 10, Math.min(B.r - lw + 10, cx - lw / 2));
    label.style.setProperty('left', left + 'px');
    label.style.setProperty('top', top + 'px');
  }
  function hideLabel() { label.classList.remove('show'); noteArrow.classList.remove('show'); }

  // At the desk the name is written in a free spot on the wall, beside the desk or just under it,
  // so it never covers the picture. The spots are the data-note values in index.html.
  var noteArrow = scene.querySelector('.note-arrow');
  var noteLine = noteArrow.querySelector('.na-line');
  var noteHead = noteArrow.querySelector('.na-head');
  var DESK_RIGHT = 700, DESK_BOTTOM = 462, SHOE_BOTTOM = 475; // edges of the picture in the 720 x 480 drawing
  function drawArrow(d) {
    noteLine.setAttribute('d', d);
    var len = noteLine.getTotalLength();
    var tip = noteLine.getPointAtLength(len), back = noteLine.getPointAtLength(Math.max(0, len - 8));
    var a = Math.atan2(tip.y - back.y, tip.x - back.x);
    function side(turn) { return (tip.x - 9 * Math.cos(a + turn)).toFixed(1) + ' ' + (tip.y - 9 * Math.sin(a + turn)).toFixed(1); }
    noteHead.setAttribute('d', 'M' + side(0.6) + ' L' + tip.x.toFixed(1) + ' ' + tip.y.toFixed(1) + ' L' + side(-0.6));
    noteArrow.classList.add('show');
  }
  function placeNote(el, note, s) {
    var k = s.width / 720;                       // how big the scene is drawn
    var r = el.getBoundingClientRect();
    var mid = { x: (r.left + r.width / 2 - s.left) / k, y: (r.top + r.height / 2 - s.top) / k };
    var full = k > 0.95;                         // on small screens the wall is too small for words
    var beside = note === 'right';
    var left, top, w;
    label.classList.remove('below', 'beside');
    if (full && beside) {
      label.style.setProperty('max-width', '165px');
      w = label.offsetWidth;
      if (root.clientWidth - s.right >= w + 16) {
        label.classList.add('beside');
        left = (DESK_RIGHT + 32) * k;
        top = mid.y * k - label.offsetHeight / 2;
        drawArrow('M' + (DESK_RIGHT + 27) + ' ' + mid.y + ' q -11 -7 -23 0');
      }
    } else if (full) {
      var spot = note.split(' ').map(Number);
      label.style.setProperty('max-width', spot[2] + 'px');
      left = spot[0] * k - label.offsetWidth / 2;
      top = spot[1] * k - label.offsetHeight / 2;
      drawArrow(el.getAttribute('data-arrow'));
    }
    if (left === undefined) {                    // no free wall: one line in the strip under the desk
      label.style.setProperty('max-width', 'none');
      w = label.offsetWidth;
      left = Math.max(0, Math.min(s.width - w, mid.x * k - w / 2));
      top = full ? DESK_BOTTOM * k + 18 : SHOE_BOTTOM * k + 2;
      if (full) drawArrow('M' + mid.x + ' ' + (DESK_BOTTOM + 17) + ' q 5 -7 0 -14');
    }
    label.style.setProperty('left', left + 'px');
    label.style.setProperty('top', top + 'px');
    label.classList.add('show');
    clearBubble();
  }
  // a name and Jerry's speech bubble never sit on top of each other
  function clearBubble() {
    if (!label.classList.contains('note') || !label.classList.contains('show')) return;
    var a = label.getBoundingClientRect(), b = bubble.getBoundingClientRect();
    if (a.left < b.right + 8 && b.left < a.right + 8 && a.top < b.bottom + 8 && b.top < a.bottom + 8) bubble.classList.remove('show');
  }
  // the 3D plant (plant3d.js) is wider than the scene: labels and pop-ups may use all of it
  function stageBounds(s) {
    var wide = mode() === 'plant' && scene.querySelector('.plant3d.is-ready');
    if (!wide) return { l: 0, r: s.width };
    var b = wide.getBoundingClientRect();
    return { l: b.left - s.left, r: b.right - s.left };
  }

  /* ---------- pop-ups ---------- */
  var pop = scene.querySelector('.pop');
  var popBody = pop.querySelector('.pop-body');
  var openHot = null, openName = '', openedAt = 0;
  function closePop() {
    if (pop.hidden) return;
    pop.hidden = true;
    if (openHot) openHot.classList.remove('is-open');
    openHot = null;
  }
  function openPop(el) {
    var href = el.getAttribute('data-href');      // opens a page: another site gets its own tab
    if (href) {
      hideLabel();
      if (/^https:/.test(href)) window.open(href, '_blank', 'noopener,noreferrer');
      else location.href = href;
      return;
    }
    var jump = el.getAttribute('data-scroll');    // a shelf icon: jump down this page
    if (jump) {
      var w = document.getElementById(jump);
      closePop(); hideLabel();
      if (w) w.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' });
      return;
    }
    var name = el.getAttribute('data-pop');
    if (name === 'plant') { setMode('plant'); return; }
    if (name === 'theme') { swingLamp(el); toggleTheme(); return; }
    if (name === 'timeline') { closePop(); hideLabel(); openTimeline(el); return; }
    if (name === 'world') { closePop(); hideLabel(); window.openWorld(el); return; }
    var tpl = document.getElementById('pop-' + name);
    if (!tpl) return;
    if (openHot === el && !pop.hidden) {          // a second click closes it again; a second tap doesn't: people often tap twice
      if (!finger) closePop();
      return;
    }
    closePop();
    popBody.textContent = '';
    popBody.appendChild(tpl.content.cloneNode(true));
    pop.hidden = false;
    openHot = el;
    openedAt = Date.now();
    openName = name;
    pop.scrollTop = 0;
    el.classList.add('is-open');
    hideLabel();
    // place it next to the item: below it, above it, or beside it, whichever fits the scene
    pop.classList.toggle('wide', tpl.hasAttribute('data-wide'));
    var s = scene.getBoundingClientRect();
    var r = el.getBoundingClientRect();
    var pw = pop.offsetWidth, ph = pop.offsetHeight;
    var cx = r.left + r.width / 2 - s.left;
    var B = stageBounds(s);
    var left = Math.max(B.l + 8, Math.min(B.r - pw - 8, cx - pw / 2));
    var below = r.bottom - s.top + 10;
    var above = r.top - s.top - ph - 10;
    pop.classList.toggle('at-left', cx > s.width / 2);   // phone held sideways: open on the side away from the item
    var top;
    if ((r.top + r.height / 2 - s.top) < s.height * 0.45 && below + ph <= s.height + 80) top = below;
    else if (above >= -10) top = above;
    else if (below + ph <= s.height + 80) top = below;
    else {
      // no room above or below: open beside the item
      top = Math.max(-10, Math.min(s.height - ph + 40, r.top + r.height / 2 - s.top - ph / 2));
      left = cx < s.width / 2 ? r.right - s.left + 12 : r.left - s.left - pw - 12;
      left = Math.max(B.l + 8, Math.min(B.r - pw - 8, left));
    }
    pop.style.setProperty('left', left + 'px');
    pop.style.setProperty('top', top + 'px');
    pop.querySelector('.pop-close').focus({ preventScroll: true });
  }
  pop.querySelector('.pop-close').addEventListener('click', function () {
    var back = openHot;
    closePop();
    if (back && back.focus) back.focus({ preventScroll: true });
  });
  document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') closePop(); });
  document.addEventListener('click', function (ev) {
    if (finger && Date.now() - openedAt < 500) return;   // the second half of a double tap
    if (!pop.hidden && !pop.contains(ev.target) && !(openHot && openHot.contains(ev.target))) closePop();
  });

  // Fingers are wider than the things in the picture on a phone: a tap that just misses one still opens it.
  function nearHot(x, y, reach) {
    var best = null;
    Array.prototype.forEach.call(scene.querySelectorAll(mode() === 'plant' ? '.p3-tag:not([hidden]), .pl.hot, .plant-front .hot' : '.office-wall .hot, .desk-hots .hot'), function (h) {
      var r = h.getBoundingClientRect();
      if (!r.width || getComputedStyle(h).visibility === 'hidden') return;
      var dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom);
      var d = Math.sqrt(dx * dx + dy * dy);
      if (d <= reach) { reach = d; best = h; }
    });
    return best;
  }
  scene.addEventListener('click', function (ev) {
    if (!finger || !ev.isTrusted || ev.target.closest('.hot, .p3-bar, .pop')) return;
    var plant = mode() === 'plant', onJerry = btn.contains(ev.target);
    var near = nearHot(ev.clientX, ev.clientY, plant ? (onJerry ? 10 : 24) : (onJerry ? 5 : 12));
    if (!near) return;
    ev.stopPropagation();                               // not a tap on Jerry, and not a tap beside the pop-up
    openPop(near);
  }, true);

  var hots = scene.querySelectorAll('.hot');
  Array.prototype.forEach.call(hots, function (h) {
    onHover(h, function () { if (pop.hidden || openHot !== h) showLabel(h); }, hideLabel);
    h.addEventListener('click', function (ev) { ev.stopPropagation(); openPop(h); });
    h.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter' || ev.key === ' ') { ev.preventDefault(); openPop(h); }
    });
  });
  onHover(btn, function () { showLabel(btn); }, hideLabel);

  /* ---------- phones: the names as a list to tap, under the picture ---------- */
  Array.prototype.forEach.call(document.querySelectorAll('[data-tap]'), function (b) {
    b.addEventListener('click', function (ev) {
      ev.stopPropagation();                       // else this same click would close the pop-up again
      var hot = scene.querySelector('.hot[data-pop="' + b.getAttribute('data-tap') + '"]');
      if (hot) openPop(hot);
      if (mode() === 'plant') scene.scrollIntoView({ block: 'start' });
    });
  });
  document.querySelector('.taps-back').addEventListener('click', function () {
    setMode('office');
    scene.scrollIntoView({ block: 'start' });
  });
  // the plant's list follows its switches (metal, route, casting): plant3d.js sets data-pop and hidden on the machines
  var tapList = document.querySelector('.taps-list'), tapTimer = 0;
  function fillTaps() {
    var plantBox = document.querySelector('.plant3d');
    var groups = [['Making the metal', []], [{ li: 'Batteries and metal', re: 'Making magnets', au: 'Bars, coins and jewellery', si: 'Crystals, solar cells and chips' }[plantBox && plantBox.getAttribute('data-metal')] || 'Casting and shaping', []], ['What else comes out', []]];
    Array.prototype.forEach.call(scene.querySelectorAll('.p3-tag:not([hidden])'), function (m) {
      var tpl = document.getElementById('pop-' + m.getAttribute('data-pop'));
      var link = tpl && tpl.content.querySelector('.pop-btn');
      if (link) groups[m.classList.contains('p3-by') ? 2 : m.hasAttribute('data-cast') ? 1 : 0][1].push([m.querySelector('.p3-name').textContent, link.getAttribute('href')]);
    });
    tapList.textContent = '';
    groups.forEach(function (g, i) {
      if (!g[1].length) return;
      var h = document.createElement('h2'), ul = document.createElement('ul');
      h.textContent = g[0];
      if (i === 2) ul.className = 'taps-by';
      g[1].forEach(function (x) {
        var li = document.createElement('li'), a = document.createElement('a');
        a.href = x[1]; a.textContent = x[0];
        li.appendChild(a); ul.appendChild(li);
      });
      tapList.appendChild(h); tapList.appendChild(ul);
    });
  }
  var machines = scene.querySelector('.p3-tags');
  if (machines) new MutationObserver(function () {
    clearTimeout(tapTimer);
    tapTimer = setTimeout(fillTaps, 30);
    // another metal or route was chosen: the pop-up of a machine that is no longer there goes away with it
    if (openHot && openHot.classList.contains('p3-tag') && (openHot.hidden || openHot.getAttribute('data-pop') !== openName)) closePop();
  }).observe(machines, { attributes: true, attributeFilter: ['data-pop', 'hidden'], subtree: true });

  /* ---------- the hanging lamp swings when you click it ---------- */
  function swingLamp(el) {
    if (reduceMotion) return;
    el.classList.remove('swing');
    void el.offsetWidth;
    el.classList.add('swing');
  }

  /* ---------- the clock: the real time where this page is opened ----------
     It reads your computer's own clock and time zone. Nothing is looked up online. */
  var clock = scene.querySelector('.clock');
  if (clock) {
    var hHour = clock.querySelector('.clock-hour');
    var hMin = clock.querySelector('.clock-min');
    var hSec = clock.querySelector('.clock-sec');
    var digital = clock.querySelector('.clock-digital');
    var place = clock.querySelector('.clock-place');
    var zone = '';
    try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* ignore */ }
    var city = zone && zone.indexOf('/') > -1 ? zone.split('/').pop().replace(/_/g, ' ') : 'local time';
    var oldNames = { Calcutta: 'Kolkata', Saigon: 'Ho Chi Minh', Rangoon: 'Yangon', Katmandu: 'Kathmandu', Kiev: 'Kyiv', Godthab: 'Nuuk' };
    if (oldNames[city]) city = oldNames[city];
    place.textContent = city;
    var lastMinute = -1;
    var tickClock = function () {
      var d = new Date();
      var h = d.getHours(), m = d.getMinutes(), sec = d.getSeconds();
      hSec.setAttribute('transform', 'rotate(' + (sec * 6) + ' 60 60)');
      hMin.setAttribute('transform', 'rotate(' + (m * 6 + sec * 0.1).toFixed(1) + ' 60 60)');
      hHour.setAttribute('transform', 'rotate(' + ((h % 12) * 30 + m * 0.5).toFixed(1) + ' 60 60)');
      if (m !== lastMinute) {
        lastMinute = m;
        var t = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        digital.textContent = t;
        clock.setAttribute('aria-label', 'Clock: ' + t + ' in ' + city + '. Click for the timeline of steel.');
      }
      setTimeout(tickClock, 1005 - d.getMilliseconds());
    };
    tickClock();
  }

  /* ---------- the steel timeline (opens from the clock), side by side ---------- */
  var tl = document.querySelector('.tl');
  var tlTrack = tl.querySelector('.tl-track');
  var tlPrev = tl.querySelector('.tl-prev');
  var tlNext = tl.querySelector('.tl-next');
  var tlClose = tl.querySelector('.tl-close');
  var tlBack = null;
  function tlArrows() {
    tlPrev.disabled = tlTrack.scrollLeft <= 8;
    tlNext.disabled = tlTrack.scrollLeft + tlTrack.clientWidth >= tlTrack.scrollWidth - 8;
  }
  function openTimeline(from) {
    tlBack = from || null;
    tl.hidden = false;
    document.body.classList.add('tl-open');
    tlTrack.scrollLeft = 0;
    tlArrows();
    tlClose.focus({ preventScroll: true });
  }
  function closeTimeline() {
    if (tl.hidden) return;
    tl.hidden = true;
    document.body.classList.remove('tl-open');
    if (tlBack && tlBack.focus) tlBack.focus({ preventScroll: true });
  }
  function tlStep(dir) {
    tlTrack.scrollBy({ left: dir * tlTrack.clientWidth * 0.8, behavior: reduceMotion ? 'auto' : 'smooth' });
  }
  tlPrev.addEventListener('click', function () { tlStep(-1); });
  tlNext.addEventListener('click', function () { tlStep(1); });
  tlClose.addEventListener('click', closeTimeline);
  tl.addEventListener('click', function (ev) { if (ev.target === tl) closeTimeline(); });
  tlTrack.addEventListener('scroll', tlArrows, { passive: true });
  // a normal mouse wheel scrolls the timeline sideways
  tlTrack.addEventListener('wheel', function (ev) {
    if (Math.abs(ev.deltaY) > Math.abs(ev.deltaX)) {
      tlTrack.scrollLeft += ev.deltaY;
      ev.preventDefault();
    }
  }, { passive: false });
  document.addEventListener('keydown', function (ev) {
    if (tl.hidden) return;
    if (ev.key === 'Escape') closeTimeline();
    else if (ev.key === 'ArrowRight') { tlStep(1); ev.preventDefault(); }
    else if (ev.key === 'ArrowLeft') { tlStep(-1); ev.preventDefault(); }
  });
  window.addEventListener('resize', function () { if (!tl.hidden) tlArrows(); });

  /* ---------- live readouts in the plant (a playful simulation, nothing is measured) ---------- */
  var readTimer = 0;
  var trend = [];
  var elT = document.getElementById('pl-t-tundish');
  var elLevel = document.getElementById('pl-level');
  var elStrand = document.getElementById('pl-t-strand');
  var elSpeed = document.getElementById('pl-speed');
  var elTrend = document.getElementById('pl-trend');
  function jitter(base, spread) { return base + (Math.random() * 2 - 1) * spread; }
  function updateReadouts() {
    var lvl = Math.round(jitter(0, 2));
    if (elT) elT.textContent = Math.round(jitter(1545, 3)) + ' °C';
    if (elLevel) elLevel.textContent = 'Level ' + (lvl > 0 ? '+' : '') + lvl + ' mm';
    if (elStrand) elStrand.textContent = Math.round(jitter(1050, 8)) + ' °C';
    if (elSpeed) elSpeed.textContent = jitter(1.2, 0.02).toFixed(2) + ' m/min';
    trend.push(jitter(0, 1));
    if (trend.length > 18) trend.shift();
    if (elTrend) {
      var pts = trend.map(function (v, k) {
        return (292 + k * 8).toFixed(0) + ',' + (366 - v * 5).toFixed(1);
      });
      elTrend.setAttribute('points', pts.join(' '));
    }
  }
  function startReadouts() {
    updateReadouts();
    if (!reduceMotion && !readTimer) readTimer = setInterval(updateReadouts, 1000);
  }
  function stopReadouts() { clearInterval(readTimer); readTimer = 0; }

  // say hi when the page opens (at the desk; in the plant he has already said his plant line)
  setTimeout(function () { if (mode() !== 'plant') say(lines.casual[0]); }, 700);

  /* ---------- metals shelf ---------- */
  var tiles = document.querySelectorAll('.el');
  var card = document.querySelector('.el-card');
  function show(tile) {
    Array.prototype.forEach.call(tiles, function (t) {
      t.setAttribute('aria-pressed', t === tile ? 'true' : 'false');
    });
    card.querySelector('.el-card-sym').textContent = tile.dataset.sym;
    card.querySelector('.el-card-name').textContent = tile.dataset.name;
    card.querySelector('.el-card-num').textContent = tile.dataset.num;
    card.querySelector('.el-card-melt').textContent = tile.dataset.melt;
    card.querySelector('.el-card-fact').textContent = tile.dataset.fact;
    card.classList.remove('pop');
    void card.offsetWidth;
    card.classList.add('pop');
  }
  Array.prototype.forEach.call(tiles, function (t) {
    t.setAttribute('aria-pressed', 'false');
    t.addEventListener('click', function () { show(t); });
  });
  if (tiles[0]) tiles[0].setAttribute('aria-pressed', 'true');

  /* ---------- cards fade in as you scroll ---------- */
  if (!reduceMotion && 'IntersectionObserver' in window) {
    root.classList.add('ready');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('seen'); io.unobserve(en.target); }
      });
    }, { threshold: 0.15 });
    document.querySelectorAll('.card').forEach(function (c) { io.observe(c); });
  }
})();
