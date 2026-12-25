// Fe–Fe3C phase diagram: draws the diagram, zooms into each reaction, reads it on hover,
// and walks an alloy through cooling with a sketch of the microstructure at every step.
// Everything is computed here from the point data below. No network calls.
(function () {
  'use strict';

  const root = document.documentElement;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.querySelector('.theme-toggle').addEventListener('click', function () {
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('m4-theme', next); } catch (e) { /* ignore */ }
  });

  /* ---------- data: [wt % C, °C], ASM Handbook values ---------- */
  const PT = {
    A: [0, 1538], B: [0.53, 1495], C: [4.3, 1148], D: [6.67, 1250], E: [2.11, 1148],
    F: [6.67, 1148], G: [0, 912], H: [0.09, 1495], J: [0.17, 1495], K: [6.67, 727],
    N: [0, 1394], P: [0.022, 727], Q: [0.008, 0], S: [0.77, 727], M: [0, 770], O: [0.591, 770]
  };
  // point: [% C shown, °C shown, meaning, reaction key]
  const INFO = {
    A: ['0', '1538', 'Melting point of pure iron'],
    B: ['0.53', '1495', 'Liquid taking part in the peritectic', 'peri'],
    C: ['4.30', '1148', 'Eutectic point: L → ledeburite', 'eut'],
    D: ['6.67', '≈1250', 'Cementite end of the liquidus (estimate)'],
    E: ['2.11', '1148', 'Most carbon austenite can hold', 'eut'],
    F: ['6.67', '1148', 'Cementite at the eutectic temperature', 'eut'],
    G: ['0', '912', 'γ ⇄ α in pure iron (A₃)'],
    H: ['0.09', '1495', 'Most carbon δ-ferrite can hold', 'peri'],
    J: ['0.17', '1495', 'Peritectic point: L + δ → γ', 'peri'],
    K: ['6.67', '727', 'Cementite at the eutectoid temperature', 'eoid'],
    N: ['0', '1394', 'δ ⇄ γ in pure iron (A₄)'],
    P: ['0.022', '727', 'Most carbon α-ferrite can hold', 'eoid'],
    Q: ['≈0.008', 'room temp.', 'Carbon left in ferrite at room temperature'],
    S: ['0.77', '727', 'Eutectoid point: γ → pearlite', 'eoid']
  };
  const REGIONS = [
    { id: 'L', name: 'Liquid', text: 'molten iron with dissolved carbon', p: [[0, 1600], [6.67, 1600], 'D', 'C', 'B', 'A'] },
    { id: 'Ld', name: 'L + δ', text: 'δ-ferrite crystals in liquid', p: 'ABH' },
    { id: 'd', name: 'δ-ferrite', text: 'BCC, holds up to 0.09 % C', p: 'AHN' },
    { id: 'dg', name: 'δ + γ', text: 'δ-ferrite changing to austenite', p: 'HJN' },
    { id: 'Lg', name: 'L + γ', text: 'austenite crystals in liquid', p: 'JBCE' },
    { id: 'Lc', name: 'L + Fe₃C', text: 'primary cementite in liquid', p: 'CDF' },
    { id: 'g', name: 'Austenite γ', text: 'FCC, holds up to 2.11 % C', p: 'NJESG' },
    { id: 'gc', name: 'γ + Fe₃C', text: 'austenite + cementite', p: 'EFKS' },
    { id: 'ag', name: 'α + γ', text: 'ferrite + austenite (intercritical)', p: 'GSP' },
    { id: 'a', name: 'Ferrite α', text: 'BCC, holds up to 0.022 % C', p: ['G', 'P', 'Q', [0, 0]] },
    { id: 'ac', name: 'α + Fe₃C', text: 'ferrite + cementite', p: ['P', 'K', [6.67, 0], 'Q'] }
  ];
  const REG = {};
  REGIONS.forEach(function (r) { REG[r.id] = r; });
  // keys the table rows highlight: ph-* = phase present in the field, the rest = microconstituents
  const REGION_K = {
    L: 'ph-L', Ld: 'ph-L ph-d', d: 'ph-d', dg: 'ph-d ph-g', Lg: 'ph-L ph-g', Lc: 'ph-L ph-c fe3c1',
    g: 'ph-g', gc: 'ph-g ph-c', ag: 'ph-a ph-g proferrite', a: 'ph-a', ac: 'ph-a ph-c'
  };
  // microconstituent zones, split by the dashed verticals of the Microstructures view
  const ZONES = [
    { p: ['P', 'S', [0.77, 0], 'Q'], k: 'pearlite proferrite' },
    { p: ['S', [2.11, 727], [2.11, 0], [0.77, 0]], k: 'pearlite fe3c2' },
    { p: [[2.11, 727], [4.3, 727], [4.3, 0], [2.11, 0]], k: 'pearlite fe3c2 tled' },
    { p: [[4.3, 727], 'K', [6.67, 0], [4.3, 0]], k: 'tled fe3c1' },
    { p: ['S', 'E', [2.11, 727]], k: 'fe3c2' },
    { p: ['E', 'C', [4.3, 727], [2.11, 727]], k: 'fe3c2 led' },
    { p: ['C', 'F', 'K', [4.3, 727]], k: 'fe3c1 led' }
  ];
  // k: keys the tables and reaction cards highlight; c: extra classes; g: label mode (ph / mi)
  const LINES = [
    { p: 'ABC', k: 'liquidus' }, { p: 'CD', k: 'liquidus fe3c1' },
    { p: 'AH', k: 'solidus' }, { p: 'JE', k: 'solidus' },
    { p: 'NH', k: 'a4' }, { p: 'NJ', k: 'a4' },
    { p: 'GS', k: 'a3 proferrite' }, { p: 'GP', k: 'a3' }, { p: 'ES', k: 'acm fe3c2' }, { p: 'PQ', k: 'pq fe3c3' },
    { p: ['D', 'F', 'K', [6.67, 0]], k: 'fe3c ph-c' },
    { p: 'MO', k: 'a2', c: 'mag' },
    { p: [[0.012, 210], [6.67, 210]], k: 'a0', c: 'mag' },
    { p: [[0.77, 727], [0.77, 0]], c: 'vdash', g: 'mi' },
    { p: [[2.11, 1148], [2.11, 0]], c: 'vdash', g: 'mi' },
    { p: [[4.3, 1148], [4.3, 0]], c: 'vdash', g: 'mi' },
    { p: 'HJ', k: 'peri solidus', c: 'inv peri' }, { p: 'JB', k: 'peri', c: 'inv peri' },
    { p: 'ECF', k: 'eut solidus led', c: 'inv eut' },
    { p: 'PSK', k: 'eoid pearlite', c: 'inv eoid' }
  ];

  /* ---------- the four views: whole diagram and one zoom per reaction ---------- */
  // ticks: [value, label (none = grid line only), 1 = key value in bold]
  const VIEWS = {
    full: { dom: { x0: 0, x1: 6.67, t0: 0, t1: 1600 },
      xt: [[0, '0'], [1, '1'], [3, '3'], [4, '4'], [5, '5'], [6, '6'], [0.77, '0.77', 1], [2.11, '2.11', 1], [4.3, '4.3', 1], [6.67, '6.67', 1]],
      tt: [[0, '0'], [400, '400'], [600, '600'], [1000, '1000'], [1200, '1200'], [1600, '1600'], [200], [800], [1400],
        [210, '210', 1], [727, '727', 1], [770, '770', 1], [912, '912', 1], [1148, '1148', 1], [1394, '1394', 1], [1495, '1495', 1], [1538, '1538', 1]] },
    peri: { dom: { x0: 0, x1: 0.6, t0: 1360, t1: 1560 },
      xt: [[0, '0'], [0.2, '0.2'], [0.3, '0.3'], [0.4, '0.4'], [0.5, '0.5'], [0.6, '0.6'], [0.09, '0.09', 1], [0.17, '0.17', 1], [0.53, '0.53', 1]],
      tt: [[1400, '1400'], [1450, '1450'], [1550, '1550'], [1500], [1394, '1394', 1], [1495, '1495', 1], [1538, '1538', 1]] },
    eut: { dom: { x0: 1.5, x1: 6.67, t0: 950, t1: 1350 },
      xt: [[1.5, '1.5'], [3, '3'], [4, '4'], [5, '5'], [6, '6'], [2.11, '2.11', 1], [4.3, '4.3', 1], [6.67, '6.67', 1]],
      tt: [[1000, '1000'], [1100, '1100'], [1200, '1200'], [1300, '1300'], [1050], [1250], [1148, '1148', 1]] },
    eoid: { dom: { x0: 0, x1: 1.5, t0: 600, t1: 950 },
      xt: [[0, '0'], [0.2, '0.2'], [0.4, '0.4'], [0.6, '0.6'], [1, '1.0'], [1.2, '1.2'], [1.4, '1.4'], [0.77, '0.77', 1]],
      tt: [[600, '600'], [700, '700'], [800, '800'], [900, '900'], [950, '950'], [650], [850], [727, '727', 1], [770, '770', 1], [912, '912', 1]] }
  };
  // point label offsets [dx, dy, anchor]; SMALL ones are too crowded to letter in the full view
  const PTS = {
    A: [7, -6, 'start'], B: [0, -8, 'middle'], H: [-6, 4, 'end'], J: [6, 18, 'start'], N: [7, 4, 'start'],
    C: [0, -9, 'middle'], D: [-8, -6, 'end'], E: [5, 14, 'start'], F: [-6, 14, 'end'], G: [6, -5, 'start'],
    K: [-6, -6, 'end'], P: [5, 13, 'start'], S: [0, 16, 'middle'], Q: [6, -5, 'start']
  };
  const SMALL = 'ABHJN';
  // labels: x/t position or `on` a line at fraction f; c: classes; g: ph/mi label mode; vw: views (default full)
  const LABELS = [
    // full diagram
    { x: 3.6, t: 1430, s: 'Liquid (L)', c: 'big' },
    { x: 1.75, t: 1310, s: 'L + γ' },
    { x: 5.95, t: 1165, s: 'L + Fe₃C', c: 'sm' },
    { x: 0.75, t: 1060, s: ['γ', 'austenite'], c: 'big' },
    { x: 0.22, t: 815, s: 'α + γ', c: 'sm', vw: 'full eoid' },
    { x: 0.65, t: 1545, s: '↙ δ corner: press "Peritectic" to zoom in', c: 'xs mute', a: 'start' },
    { on: 'BC', f: 0.36, s: 'liquidus', c: 'ital', dy: -4 },
    { on: 'JE', f: 0.55, s: 'solidus', c: 'ital', dy: -4 },
    { on: 'GS', f: 0.6, s: 'A₃', c: 'ital', dy: -4, vw: 'full eoid' },
    { on: 'ES', f: 0.5, s: 'A_cm', c: 'ital', dy: -4 },
    { x: 0.62, t: 770, s: 'A₂ 770 °C (Curie)', c: 'xs mute', a: 'start', dy: 4, vw: 'full eoid' },
    { x: 6.6, t: 727, s: 'A₁ · 727 °C · eutectoid', c: 'sm t-eoid', a: 'end', dy: 15 },
    { x: 5.9, t: 1148, s: '1148 °C · eutectic', c: 'sm t-eut', a: 'end', dy: 15, vw: 'full eut' },
    { x: 6.6, t: 210, s: 'A₀ 210 °C (Fe₃C Curie)', c: 'xs mute', a: 'end', dy: -5 },
    { x: 3.6, t: 930, s: 'γ + Fe₃C', g: 'ph' },
    { x: 3.4, t: 450, s: 'α + Fe₃C', c: 'big', g: 'ph' },
    { x: 0.05, t: 600, s: '← α ferrite', c: 'sm', a: 'start', g: 'ph' },
    { x: 0.4, t: 560, s: ['Ferrite', '+ pearlite'], c: 'sm', g: 'mi' },
    { x: 1.44, t: 560, s: ['Pearlite', '+ Fe₃C(II)'], c: 'sm', g: 'mi' },
    { x: 3.2, t: 560, s: ['Pearlite + Fe₃C(II)', '+ transformed', 'ledeburite'], c: 'sm', g: 'mi' },
    { x: 5.5, t: 560, s: ['Fe₃C(I)', '+ transformed', 'ledeburite'], c: 'sm', g: 'mi' },
    { x: 1.6, t: 830, s: 'γ + Fe₃C(II)', c: 'sm', g: 'mi' },
    { x: 3.2, t: 960, s: ['γ + Fe₃C(II)', '+ ledeburite'], c: 'sm', g: 'mi' },
    { x: 5.5, t: 960, s: ['Fe₃C(I)', '+ ledeburite'], c: 'sm', g: 'mi' },
    { on: [[0.77, 60], [0.77, 380]], f: 0.5, s: 'pearlite', c: 'sm', g: 'mi', dy: 4 },
    { on: [[4.3, 760], [4.3, 1120]], f: 0.5, s: 'ledeburite', c: 'sm', g: 'mi', dy: 4 },
    { on: [[4.3, 60], [4.3, 700]], f: 0.55, s: 'transformed ledeburite', c: 'sm', g: 'mi', dy: 4 },
    // peritectic zoom
    { x: 0.4, t: 1535, s: 'Liquid (L)', c: 'big', vw: 'peri' },
    { x: 0.22, t: 1505, s: 'L + δ', vw: 'peri' },
    { x: 0.03, t: 1455, s: 'δ', c: 'big', vw: 'peri' },
    { x: 0.085, t: 1462, s: 'δ + γ', c: 'sm', vw: 'peri' },
    { x: 0.3, t: 1410, s: ['γ', 'austenite'], c: 'big', vw: 'peri' },
    { x: 0.45, t: 1468, s: 'L + γ', vw: 'peri' },
    { x: 0.36, t: 1495, s: '1495 °C · peritectic', c: 'sm t-peri', dy: 16, vw: 'peri' },
    { on: 'AB', f: 0.7, s: 'liquidus', c: 'ital', dy: -4, vw: 'peri' },
    { on: 'JE', f: 0.12, s: 'solidus', c: 'ital', dy: -4, vw: 'peri' },
    { on: 'NJ', f: 0.3, s: 'A₄', c: 'ital', dy: -4, vw: 'peri' },
    // eutectic zoom
    { x: 4.4, t: 1290, s: 'Liquid (L)', c: 'big', vw: 'eut' },
    { x: 2.75, t: 1215, s: 'L + γ', vw: 'eut' },
    { x: 5.7, t: 1180, s: 'L + Fe₃C(I)', c: 'sm', vw: 'eut' },
    { x: 1.72, t: 1110, s: ['γ', 'austenite'], c: 'big', vw: 'eut' },
    { x: 4.0, t: 1040, s: 'γ + Fe₃C', g: 'ph', vw: 'eut' },
    { x: 3.2, t: 1060, s: ['γ + Fe₃C(II)', '+ ledeburite'], c: 'sm', g: 'mi', vw: 'eut' },
    { x: 5.5, t: 1060, s: ['Fe₃C(I)', '+ ledeburite'], c: 'sm', g: 'mi', vw: 'eut' },
    { x: 1.88, t: 1000, s: ['γ +', 'Fe₃C(II)'], c: 'xs', g: 'mi', vw: 'eut' },
    { on: [[4.3, 970], [4.3, 1130]], f: 0.5, s: 'ledeburite', c: 'sm', g: 'mi', dy: 4, vw: 'eut' },
    { on: 'BC', f: 0.8, s: 'liquidus', c: 'ital', dy: -4, vw: 'eut' },
    { on: 'JE', f: 0.85, s: 'solidus', c: 'ital', dy: -4, vw: 'eut' },
    { on: 'ES', f: 0.2, s: 'A_cm', c: 'ital', dy: -4, vw: 'eut' },
    // eutectoid zoom
    { x: 0.75, t: 880, s: ['γ', 'austenite'], c: 'big', vw: 'eoid' },
    { x: 1.2, t: 800, s: 'γ + Fe₃C', g: 'ph', vw: 'eoid' },
    { x: 0.75, t: 660, s: 'α + Fe₃C', c: 'big', g: 'ph', vw: 'eoid' },
    { x: 0.02, t: 680, s: '← α ferrite', c: 'sm', a: 'start', g: 'ph', vw: 'eoid' },
    { x: 1.45, t: 727, s: 'A₁ · 727 °C · eutectoid', c: 'sm t-eoid', a: 'end', dy: 15, vw: 'eoid' },
    { on: 'ES', f: 0.75, s: 'A_cm', c: 'ital', dy: -4, vw: 'eoid' },
    { x: 0.4, t: 665, s: ['Ferrite', '+ pearlite'], c: 'sm', g: 'mi', vw: 'eoid' },
    { x: 1.15, t: 665, s: ['Pearlite', '+ Fe₃C(II)'], c: 'sm', g: 'mi', vw: 'eoid' },
    { x: 1.2, t: 800, s: 'γ + Fe₃C(II)', c: 'sm', g: 'mi', vw: 'eoid' },
    { on: [[0.77, 610], [0.77, 715]], f: 0.5, s: 'pearlite', c: 'sm', g: 'mi', dy: 4, vw: 'eoid' }
  ];
  const BAND = [
    [676, [[0, 2.11, 'Steels (up to 2.11 % C)', 'steel'], [2.11, 6.67, 'Cast irons (2.11–6.67 % C)', 'cast']]],
    [696, [[0, 0.77, 'hypo-eutectoid', 'steel'], [0.77, 2.11, 'hyper-eutectoid', 'steel'], [2.11, 4.3, 'hypo-eutectic', 'cast'], [4.3, 6.67, 'hyper-eutectic', 'cast']]]
  ];

  /* ---------- geometry helpers ---------- */
  const pt = function (p) { return typeof p === 'string' ? PT[p] : p; };
  const list = function (p) { return typeof p === 'string' ? p.split('') : p; };
  // temperature on the straight line a–b at carbon x
  const on = function (x, a, b) {
    const p = PT[a], q = PT[b];
    return p[1] + (q[1] - p[1]) * (x - p[0]) / (q[0] - p[0]);
  };
  const liquidus = function (x) { return x <= 0.53 ? on(x, 'A', 'B') : x <= 4.3 ? on(x, 'B', 'C') : on(x, 'C', 'D'); };
  // carbon on the straight line a–b at temperature t (the inverse of on)
  const xAt = function (a, b, t) {
    const p = PT[a], q = PT[b];
    return p[0] + (q[0] - p[0]) * (t - p[1]) / (q[1] - p[1]);
  };
  // what is stable at (x % C, t °C): one phase { ph }, or a tie line { lo: [phase, % C], hi: [phase, % C], f: fraction of hi }
  // phases: L liquid, d δ-ferrite, g austenite, a α-ferrite, c cementite
  function tie(x, t) {
    const two = function (a, xa, b, xb) { return { lo: [a, xa], hi: [b, xb], f: Math.min(1, Math.max(0, (x - xa) / (xb - xa))) }; };
    if (t >= liquidus(x)) return { ph: 'L' };
    if (t > 1495) return x <= xAt('A', 'H', t) ? { ph: 'd' } : two('d', xAt('A', 'H', t), 'L', xAt('A', 'B', t));
    if (t > 1148) {
      if (x > 4.3) return two('L', xAt('C', 'D', t), 'c', 6.67);
      if (x > xAt('J', 'E', t)) return two('g', xAt('J', 'E', t), 'L', xAt('B', 'C', t));
      if (t > 1394 && x <= xAt('N', 'H', t)) return { ph: 'd' };
      if (t > 1394 && x < xAt('N', 'J', t)) return two('d', xAt('N', 'H', t), 'g', xAt('N', 'J', t));
      return { ph: 'g' };
    }
    if (t > 727) {
      if (x > xAt('E', 'S', t)) return two('g', xAt('E', 'S', t), 'c', 6.67);
      if (t < 912 && x < xAt('G', 'S', t)) return x <= xAt('G', 'P', t) ? { ph: 'a' } : two('a', xAt('G', 'P', t), 'g', xAt('G', 'S', t));
      return { ph: 'g' };
    }
    return x <= xAt('P', 'Q', t) ? { ph: 'a' } : two('a', xAt('P', 'Q', t), 'c', 6.67);
  }
  // weight fraction of every phase at (x, t)
  function amounts(x, t) {
    const r = tie(x, t), o = { L: 0, d: 0, g: 0, a: 0, c: 0 };
    if (r.ph) o[r.ph] = 1; else { o[r.lo[0]] = 1 - r.f; o[r.hi[0]] = r.f; }
    return o;
  }
  const PH = { L: 'liquid', d: 'δ', g: 'γ', a: 'α', c: 'Fe₃C' };
  const PH_LONG = { L: 'liquid', d: 'δ-ferrite', g: 'austenite γ', a: 'ferrite α', c: 'cementite Fe₃C' };
  const fmtC = function (c) { return c.toFixed(c < 0.1 ? 3 : 2); };

  /* ---------- drawing the main diagram ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  function el(tag, attrs, parent, text) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) if (attrs[k] != null) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  }

  const svg = document.getElementById('fc-main');
  const box = { l: 64, r: 870, t: 24, b: 624 };
  const view = { key: 'full', dom: Object.assign({}, VIEWS.full.dom) };
  const X = function (x) { const d = view.dom; return box.l + (x - d.x0) * (box.r - box.l) / (d.x1 - d.x0); };
  const Y = function (t) { const d = view.dom; return box.b - (t - d.t0) * (box.b - box.t) / (d.t1 - d.t0); };
  const invX = function (px) { const d = view.dom; return d.x0 + (px - box.l) * (d.x1 - d.x0) / (box.r - box.l); };
  const invT = function (py) { const d = view.dom; return d.t0 + (box.b - py) * (d.t1 - d.t0) / (box.b - box.t); };
  const inside = function (x, t) { const d = view.dom, e = 1e-6; return x >= d.x0 - e && x <= d.x1 + e && t >= d.t0 - e && t <= d.t1 + e; };
  const xy = function (p) { p = pt(p); return X(p[0]).toFixed(1) + ',' + Y(p[1]).toFixed(1); };

  let cool = { x: 0.4, steps: [] };
  let litKey = null;
  let tieG = null, markG = null, hoverPt = null;
  const play = { t: null };
  const quiz = { on: false, mark: null };

  // redraws everything for the current view.dom (also every frame of a zoom)
  function render() {
    const V = VIEWS[view.key], d = view.dom;
    svg.replaceChildren();
    el('rect', { x: box.l, y: box.t, width: box.r - box.l, height: box.b - box.t }, el('clipPath', { id: 'fc-clip' }, el('defs', {}, svg)));
    const clip = { 'clip-path': 'url(#fc-clip)' };

    const grid = el('g', clip, svg);
    V.tt.forEach(function (tk) { if (!tk[2]) el('line', { x1: box.l, x2: box.r, y1: Y(tk[0]), y2: Y(tk[0]), class: 'grid' }, grid); });

    const plot = el('g', clip, svg);
    REGIONS.forEach(function (r) { el('polygon', { points: list(r.p).map(xy).join(' '), class: 'rg r-' + r.id, 'data-r': r.id, 'data-k': REGION_K[r.id] }, plot); });
    ZONES.forEach(function (zn) { el('polygon', { points: zn.p.map(xy).join(' '), class: 'zone', 'data-k': zn.k }, plot); });
    LINES.forEach(function (ln) {
      el('polyline', { points: list(ln.p).map(xy).join(' '), class: ['ln', ln.c, ln.g && 'g-' + ln.g].filter(Boolean).join(' '), 'data-k': ln.k }, plot);
    });
    const z = VIEWS.peri.dom;
    el('rect', { x: X(z.x0), y: Y(z.t1), width: X(z.x1) - X(z.x0), height: Y(z.t0) - Y(z.t1), class: 'zoombox' }, plot);

    const labels = el('g', Object.assign({ class: 'labels' }, clip), svg);
    LABELS.forEach(function (L) { if ((L.vw || 'full').split(' ').indexOf(view.key) > -1) label(labels, L); });

    // points, each with a native tooltip; crowded ones stay hidden in the full view until highlighted
    Object.keys(PTS).forEach(function (k) {
      const p = PT[k], o = PTS[k], inf = INFO[k];
      if (!inside(p[0], p[1])) return;
      const cx = X(p[0]), cy = Y(p[1]), small = view.key === 'full' && SMALL.indexOf(k) > -1 ? ' pt-small' : '';
      const c = el('circle', { cx: cx, cy: cy, r: 'JCS'.indexOf(k) > -1 ? 5 : 3.5, class: 'pt' + (inf[3] ? ' pt-' + inf[3] : '') + small, 'data-k': 'pt-' + k + (inf[3] ? ' ' + inf[3] : '') }, svg);
      el('title', {}, c, k + ': ' + inf[2] + ' (' + inf[0] + ' % C, ' + inf[1] + (inf[1] === 'room temp.' ? ')' : ' °C)'));
      el('text', { x: cx + o[0], y: cy + o[1], 'text-anchor': o[2], class: 'ptl halo' + small, 'data-k': 'pt-' + k }, svg, k);
    });

    // axes
    const ax = el('g', {}, svg);
    el('rect', { x: box.l, y: box.t, width: box.r - box.l, height: box.b - box.t, class: 'plotframe' }, ax);
    V.xt.forEach(function (tk) {
      if (!inside(tk[0], d.t0)) return;
      const px = X(tk[0]);
      el('line', { x1: px, x2: px, y1: box.b, y2: box.b + 5, class: 'axis' }, ax);
      el('text', { x: px, y: box.b + 17, 'text-anchor': 'middle', class: 'tick' + (tk[2] ? ' key' : '') }, ax, tk[1]);
    });
    V.tt.forEach(function (tk) {
      if (tk[1] == null || !inside(d.x0, tk[0])) return;
      const py = Y(tk[0]);
      el('line', { x1: box.l - 5, x2: box.l, y1: py, y2: py, class: 'axis' }, ax);
      el('text', { x: box.l - 8, y: py + 4, 'text-anchor': 'end', class: 'tick' + (tk[2] ? ' key' : '') }, ax, tk[1]);
    });
    el('text', { x: (box.l + box.r) / 2, y: box.b + 36, 'text-anchor': 'middle', class: 'axt' }, ax, 'Carbon content (wt % C)');
    el('text', { x: 16, y: (box.t + box.b) / 2, 'text-anchor': 'middle', transform: 'rotate(-90 16 ' + (box.t + box.b) / 2 + ')', class: 'axt' }, ax, 'Temperature (°C)');
    BAND.forEach(function (row) {
      row[1].forEach(function (c) {
        const a = Math.max(c[0], d.x0), b = Math.min(c[1], d.x1);
        if (b <= a) return;
        const x1 = X(a), x2 = X(b);
        el('rect', { x: x1 + 1, y: row[0], width: Math.max(0, x2 - x1 - 2), height: 17, rx: 3, class: 'band b-' + c[3] }, ax);
        if (x2 - x1 > c[2].length * 5.8) el('text', { x: (x1 + x2) / 2, y: row[0] + 12.5, 'text-anchor': 'middle', class: 'band-t' }, ax, c[2]);
      });
    });

    drawPath(el('g', { class: 'cool' }, svg));
    markG = el('g', { class: 'qmark' }, svg);
    drawMark();
    tieG = el('g', Object.assign({ class: 'tie' }, clip), svg);
    drawTie();
    if (litKey) light(litKey, true);
  }

  // the lever rule: a tie line across a two-phase field at the hovered point (or the playing cooling dot);
  // each arm is coloured like the phase at the far end, because its length measures that phase
  function drawTie() {
    if (!tieG) return;
    tieG.replaceChildren();
    const p = hoverPt || (play.t != null ? { x: cool.x, t: play.t } : null);
    if (!p || !inside(p.x, p.t)) return;
    const r = tie(p.x, p.t), y = Y(p.t), xm = X(p.x);
    if (r.lo) {
      const x0 = X(r.lo[1]), x1 = X(r.hi[1]);
      el('line', { x1: x0, x2: x1, y1: y, y2: y, class: 'tie-ln' }, tieG);
      el('line', { x1: x0, x2: xm, y1: y, y2: y, class: 'tie-arm ph-' + r.hi[0] }, tieG);
      el('line', { x1: xm, x2: x1, y1: y, y2: y, class: 'tie-arm ph-' + r.lo[0] }, tieG);
      el('circle', { cx: x0, cy: y, r: 4.5, class: 'tie-end ph-' + r.lo[0] }, tieG);
      el('circle', { cx: x1, cy: y, r: 4.5, class: 'tie-end ph-' + r.hi[0] }, tieG);
      if (Math.min(x1, box.r) - Math.max(x0, box.l) > 170) {
        el('text', { x: Math.max(x0, box.l) + 3, y: y - 10, class: 'tie-t halo' }, tieG, PH[r.lo[0]] + ' ' + fmtC(r.lo[1]) + ' % C: ' + pc(1 - r.f));
        el('text', { x: Math.min(x1, box.r) - 3, y: y - 10, 'text-anchor': 'end', class: 'tie-t halo' }, tieG, PH[r.hi[0]] + ' ' + fmtC(r.hi[1]) + ' % C: ' + pc(r.f));
      }
    }
    el('circle', { cx: xm, cy: y, r: play.t != null && !hoverPt ? 6.5 : 3.5, class: 'tie-dot' }, tieG);
  }

  function label(g, L) {
    let x, y, rot = 0;
    if (L.on) {
      const ab = typeof L.on === 'string' ? [PT[L.on[0]], PT[L.on[1]]] : L.on;
      const x1 = X(ab[0][0]), y1 = Y(ab[0][1]), x2 = X(ab[1][0]), y2 = Y(ab[1][1]);
      x = x1 + (x2 - x1) * L.f; y = y1 + (y2 - y1) * L.f;
      rot = Math.atan2(y2 - y1, x2 - x1) * 180 / Math.PI;
      if (rot > 90) rot -= 180;
      if (rot < -90) rot += 180;
    } else { x = X(L.x); y = Y(L.t); }
    const t = el('text', {
      x: x.toFixed(1), y: y.toFixed(1), dy: L.dy, 'text-anchor': L.a || 'middle',
      class: [L.c, L.g && 'g-' + L.g, 'halo'].filter(Boolean).join(' '),
      transform: rot ? 'rotate(' + rot.toFixed(1) + ' ' + x.toFixed(1) + ' ' + y.toFixed(1) + ')' : null
    }, g);
    [].concat(L.s).forEach(function (s, i) {
      const span = el('tspan', i ? { x: x.toFixed(1), dy: '1.25em', class: /big/.test(L.c) ? 'rest' : null } : {}, t);
      const parts = s.split('_'); // "A_cm" → A with subscript cm
      span.appendChild(document.createTextNode(parts[0]));
      if (parts[1]) el('tspan', { dy: 3, class: 'sub' }, span, parts[1]);
    });
  }

  // the cooling path: dashed line plus one numbered dot per reaction temperature
  function drawPath(g) {
    const x = cool.x, d = view.dom;
    if (x < d.x0 || x > d.x1) return;
    const px = X(x), left = x > d.x0 + (d.x1 - d.x0) * 0.93;
    el('line', { x1: px, x2: px, y1: box.t, y2: box.b, class: 'cool-ln' }, g);
    const tq = +qt.value;
    if (quench.show && tq >= d.t0 && tq <= d.t1) {
      const y = Y(tq);
      el('path', { d: 'M' + (px - 8) + ',' + (y - 16) + 'h16l-8,12z', class: 'q-mark' }, g);
      el('text', { x: left ? px - 12 : px + 12, y: y - 8, 'text-anchor': left ? 'end' : 'start', class: 'q-t halo' }, g, 'quench from ' + tq + ' °C');
    }
    let last = null, lastT;
    cool.steps.forEach(function (st, i) {
      if (st.t1 == null || st.t1 < d.t0 || st.t1 > d.t1) return;
      if (st.t1 === lastT) { last.textContent += '·' + (i + 1); return; } // same temperature: one dot, "2·3"
      const y = Y(st.t1);
      el('circle', { cx: px, cy: y, r: 4.5, class: 'cool-pt' }, g);
      last = el('text', { x: px + (left ? -8 : 8), y: y + 4, 'text-anchor': left ? 'end' : 'start', class: 'cool-n halo' }, g, i + 1);
      lastT = st.t1;
    });
  }

  function light(key, on) {
    litKey = on ? key : null;
    svg.classList.toggle('hl', on); // dims everything that isn't lit
    svg.querySelectorAll('[data-k~="' + key + '"]').forEach(function (n) { n.classList.toggle('on', on); });
  }

  /* ---------- zooming ---------- */
  // log-scale span keeps the zoom speed even; position follows the span so the target lands exactly
  function interp(a0, a1, b0, b1) {
    const s0 = a1 - a0, s1 = b1 - b0;
    return function (k) {
      const s = s0 * Math.pow(s1 / s0, k), w = Math.abs(s0 - s1) < 1e-9 ? k : (s0 - s) / (s0 - s1);
      const lo = a0 + (b0 - a0) * w;
      return [lo, lo + s];
    };
  }
  let anim = 0;
  function zoomTo(key) {
    const from = view.dom, to = VIEWS[key].dom;
    view.key = key;
    document.querySelectorAll('button[data-zoom]').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.zoom === key)); });
    document.querySelectorAll('.fc-rx').forEach(function (card) {
      const b = card.querySelector('.fc-zbtn');
      b.textContent = card.dataset.hl === key ? 'Show the whole diagram' : 'Zoom the diagram here';
    });
    cancelAnimationFrame(anim);
    if (reduceMotion) { view.dom = Object.assign({}, to); render(); return; }
    const fx = interp(from.x0, from.x1, to.x0, to.x1), ft = interp(from.t0, from.t1, to.t0, to.t1), start = performance.now();
    (function frame(now) {
      const p = Math.min(1, (now - start) / 600), k = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(2 - 2 * p, 3) / 2;
      const xs = fx(k), ts = ft(k);
      view.dom = { x0: xs[0], x1: xs[1], t0: ts[0], t1: ts[1] };
      render();
      if (p < 1) anim = requestAnimationFrame(frame);
    })(start);
  }
  document.querySelectorAll('button[data-zoom]').forEach(function (b) {
    b.addEventListener('click', function () { zoomTo(b.dataset.zoom); });
  });
  const plotCard = document.querySelector('.fc-plot');
  document.querySelectorAll('.fc-rx').forEach(function (card) {
    card.addEventListener('click', function (e) {
      if (e.target.closest('a')) return;
      zoomTo(view.key === card.dataset.hl ? 'full' : card.dataset.hl);
      const r = plotCard.getBoundingClientRect(); // narrow screens: bring the diagram into view
      if (r.bottom < 80 || r.top > window.innerHeight - 80) plotCard.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
    });
  });

  /* ---------- microstructure sketches ---------- */
  const FILL = { L: '#ffc58f', d: '#f3a0b5', g: '#f6d66b', a: '#dceaf7', c: '#7a8494', ink: '#2b2622', led: 'url(#mp-led)', tled: 'url(#mp-tled)' };
  const fill = function (k, i) { return k === 'P' ? 'url(#mp-p' + (i % 5) + ')' : FILL[k]; };
  // shared patterns: pearlite (5 colony angles + a fine one), ledeburite, transformed ledeburite
  (function () {
    const defs = el('defs', {}, el('svg', { class: 'fc-defs', width: 0, height: 0, 'aria-hidden': 'true' }, document.body));
    const pat = function (id, w, extra) { return el('pattern', Object.assign({ id: id, width: w, height: w, patternUnits: 'userSpaceOnUse' }, extra), defs); };
    [0, 35, 70, 110, 145].forEach(function (r, i) {
      const p = pat('mp-p' + i, 5, { patternTransform: 'rotate(' + r + ')' });
      el('rect', { width: 5, height: 5, fill: FILL.a }, p);
      el('rect', { width: 1.5, height: 5, fill: FILL.c }, p);
    });
    const pf = pat('mp-pf', 2.2, { patternTransform: 'rotate(40)' });
    el('rect', { width: 2.2, height: 2.2, fill: FILL.a }, pf);
    el('rect', { width: 0.8, height: 2.2, fill: FILL.c }, pf);
    const led = pat('mp-led', 7);
    el('rect', { width: 7, height: 7, fill: FILL.c }, led);
    el('circle', { cx: 1.75, cy: 1.75, r: 1.7, fill: FILL.g }, led);
    el('circle', { cx: 5.25, cy: 5.25, r: 1.7, fill: FILL.g }, led);
    const tled = pat('mp-tled', 8);
    el('rect', { width: 8, height: 8, fill: FILL.c }, tled);
    el('circle', { cx: 2, cy: 2, r: 2.2, fill: 'url(#mp-pf)' }, tled);
    el('circle', { cx: 6, cy: 6, r: 2.2, fill: 'url(#mp-pf)' }, tled);
  })();

  // grain map: a hex grid with jittered, shared corners, so grains tile like a real section
  const GRAIN = 12;
  const CELLS = (function () {
    const a = GRAIN, h = a * Math.sqrt(3), out = [];
    const rnd = function (x, y) { const s = Math.sin(x * 12.9898 + y * 78.233) * 43758.5453; return s - Math.floor(s); };
    const jit = function (x, y) {
      const kx = Math.round(x * 10) / 10, ky = Math.round(y * 10) / 10;
      return (x + (rnd(kx, ky) - 0.5) * a * 0.5).toFixed(1) + ',' + (y + (rnd(ky + 3.1, kx + 7.7) - 0.5) * a * 0.5).toFixed(1);
    };
    for (let r = -1; r < 8; r++) {
      for (let c = -1; c < 7; c++) {
        const cx = c * h + (r & 1 ? h / 2 : 0), cy = r * 1.5 * a;
        out.push('M' + [0, 1, 2, 3, 4, 5].map(function (k) {
          const t = (60 * k + 30) * Math.PI / 180;
          return jit(cx + a * Math.cos(t), cy + a * Math.sin(t));
        }).join('L') + 'Z');
      }
    }
    return out;
  })();
  // width of a boundary band that takes fraction f of each grain's area
  const bandW = function (f) { return GRAIN * Math.sqrt(3) * (1 - Math.sqrt(1 - Math.min(f, 0.97))); };
  const DEN = [[36, 38, 15], [84, 34, 60], [60, 64, 35], [32, 86, 80], [86, 84, 5]];
  const PLATES = [[18, 38, 98, 58], [26, 88, 100, 66], [48, 18, 70, 102], [14, 64, 58, 96], [66, 22, 108, 58], [40, 30, 20, 60], [76, 96, 104, 88], [30, 52, 64, 46]];

  // returns [trunk path, side-arm path]: four main arms with thinner, shorter side arms
  function dendrite(cx, cy, ang, L) {
    let trunk = '', arms = '';
    for (let k = 0; k < 4; k++) {
      const t = (ang + 90 * k) * Math.PI / 180, ux = Math.cos(t), uy = Math.sin(t);
      trunk += 'M' + cx + ',' + cy + 'L' + (cx + ux * L).toFixed(1) + ',' + (cy + uy * L).toFixed(1);
      [0.4, 0.72].forEach(function (s) {
        const bx = cx + ux * L * s, by = cy + uy * L * s, l = L * 0.26 * (1.2 - s * 0.6);
        arms += 'M' + (bx - uy * l).toFixed(1) + ',' + (by + ux * l).toFixed(1) + 'L' + (bx + uy * l).toFixed(1) + ',' + (by - ux * l).toFixed(1);
      });
    }
    return [trunk, arms];
  }

  // spec: bg = matrix; cells = grain fill (gb/w = boundary phase and width, dots = particles on boundaries);
  // den = dendrite phase grown to f, with optional rim; plates = Fe3C(I) amount; mag = magnet badge
  function mic(s) {
    const g = el('svg', { viewBox: '0 0 120 120', class: 'fc-mic', 'aria-hidden': 'true' });
    el('rect', { width: 120, height: 120, fill: fill(s.bg || 'L', 0) }, g);
    if (s.cells) {
      CELLS.forEach(function (d, i) { el('path', { d: d, fill: fill(s.cells, i) }, g); });
      const all = CELLS.join('');
      if (s.gb && !s.dots) el('path', { d: all, fill: 'none', stroke: FILL.ink, 'stroke-width': s.w + 1.2, 'stroke-linejoin': 'round' }, g);
      el('path', {
        d: all, fill: 'none', stroke: s.gb ? FILL[s.gb] : FILL.ink, 'stroke-linejoin': 'round',
        'stroke-width': s.dots ? 2.6 : s.gb ? s.w : 1.1, 'stroke-dasharray': s.dots ? '0.1 4.5' : null, 'stroke-linecap': s.dots ? 'round' : null
      }, g);
    }
    if (s.den) {
      const L = 6 + 16 * s.f, w = 2.6 + 2.4 * s.f;
      const ds = DEN.map(function (p) { return dendrite(p[0], p[1], p[2], L); });
      const parts = [[ds.map(function (q) { return q[0]; }).join(''), w], [ds.map(function (q) { return q[1]; }).join(''), w * 0.6]];
      // layers: [colour, extra width]: dark outline, optional rim, then the dendrite itself
      const layers = s.rim ? [[FILL.ink, 4], [FILL[s.rim], 3], [fill(s.den, 1), 0]] : [[FILL.ink, 1.2], [fill(s.den, 1), 0]];
      layers.forEach(function (ly) {
        parts.forEach(function (pw) { el('path', { d: pw[0], fill: 'none', stroke: ly[0], 'stroke-width': pw[1] + ly[1], 'stroke-linecap': 'round' }, g); });
      });
    }
    if (s.plates != null) {
      const d = PLATES.slice(0, 2 + Math.round(s.plates * 6)).map(function (p) { return 'M' + p[0] + ',' + p[1] + 'L' + p[2] + ',' + p[3]; }).join('');
      el('path', { d: d, stroke: FILL.ink, 'stroke-width': 7 }, g);
      el('path', { d: d, stroke: FILL.c, 'stroke-width': 5.6 }, g);
    }
    el('path', { d: 'M0,0H120V120H0Z M4,60a56,56 0 1,0 112,0a56,56 0 1,0 -112,0Z', 'fill-rule': 'evenodd', class: 'mic-mask' }, g);
    el('circle', { cx: 60, cy: 60, r: 56, class: 'mic-ring' }, g);
    if (s.mag) el('text', { x: 118, y: 116, 'text-anchor': 'end', class: 'mic-mag' }, g, '🧲');
    return g;
  }
  const grains = function (cells, cap, gb, f) { return { cells: cells, cap: cap, gb: gb, w: gb ? Math.max(1.8, bandW(f || 0)) : 0 }; };
  const den = function (ph, f, bg, cap, rim) { return { den: ph, f: f, bg: bg, cap: cap, rim: rim }; };
  const plates = function (f, bg, cap) { return { plates: f, bg: bg, cap: cap }; };
  const same = function (cap) { return { same: true, cap: cap }; }; // previous sketch plus a magnet

  /* ---------- the cooling walk-through ---------- */
  const EPS = 0.004;
  const near = function (x, c) { return Math.abs(x - c) < EPS; };
  const pc = function (f) { f *= 100; return (f > 0 && f < 10 ? f.toFixed(1) : Math.round(f)) + ' %'; };
  const MAG = '<b>Curie point (A₂)</b>. The ferrite becomes magnetic. The crystal structure does not change, so this is not a phase change.';
  const EOID = '<b>Eutectoid: γ (0.77 %) → α (0.022 %) + Fe₃C</b>. ';

  function walk(x) {
    const s = [];
    const add = function (t1, t2, text, pic) { s.push({ t1: t1, t2: t2, text: text, pic: pic }); };
    let fin;

    if (x < EPS) {
      add(1538, null, '<b>Freezing, L → δ</b>. Pure iron freezes at one temperature into δ-ferrite (BCC).', grains('d', 'δ-ferrite grains'));
      add(1394, null, '<b>δ → γ (A₄)</b>. The BCC δ-ferrite rebuilds itself as FCC austenite.', grains('g', 'austenite grains'));
      add(912, null, '<b>γ → α (A₃)</b>. FCC austenite turns back into BCC α-ferrite.', grains('a', 'ferrite grains'));
      add(770, null, MAG, same('same grains, now magnetic'));
      return { s: s, fin: '100 % α-ferrite.' };
    }
    if (x > 6.67 - EPS) {
      add(1250, null, '<b>L → Fe₃C</b>. The melt freezes as cementite (about 1250 °C, an estimate: Fe₃C is metastable).', grains('c', 'cementite'));
      add(210, null, '<b>A₀</b>. Cementite becomes magnetic below its Curie point. No phase change.', same('now magnetic'));
      return { s: s, fin: '100 % cementite (Fe₃C).' };
    }

    // freezing
    const tl = liquidus(x);
    let fg, f1;
    if (x < 0.09 + EPS) {
      add(tl, on(x, 'A', 'H'), '<b>L → δ</b>. δ-ferrite crystals grow from the melt until it is fully solid.', den('d', 0.6, 'L', 'δ dendrites in liquid'));
      add(on(x, 'N', 'H'), on(x, 'N', 'J'), '<b>δ → γ</b>. Austenite grows out of the δ-ferrite (δ + γ field, between NH and NJ).', grains('d', 'γ forming on δ boundaries', 'g', 0.5));
    } else if (x < 0.53 - EPS) {
      const fd = (0.53 - x) / 0.44;
      add(tl, 1495, '<b>L → δ</b>. δ-ferrite crystallises; the liquid gets richer in carbon along AB.', den('d', fd, 'L', 'δ dendrites in liquid'));
      let txt = '<b>Peritectic: L (0.53 %) + δ (0.09 %) → γ (0.17 %)</b>. Just above 1495 °C the alloy is ' + pc(fd) + ' δ and ' + pc(1 - fd) + ' liquid. ';
      if (near(x, 0.17)) txt += 'Both are used up exactly: 100 % austenite.';
      else if (x < 0.17) { const f = (x - 0.09) / 0.08; txt += 'The liquid runs out first: ' + pc(f) + ' austenite with ' + pc(1 - f) + ' δ left over.'; }
      else { const f = (0.53 - x) / 0.36; txt += 'The δ runs out first: ' + pc(f) + ' austenite with ' + pc(1 - f) + ' liquid left over.'; }
      add(1495, null, txt, den('d', fd, 'L', 'γ shell grows round δ', 'g'));
      if (x < 0.17 - EPS) add(1495, on(x, 'N', 'J'), '<b>δ → γ</b>. The leftover δ-ferrite turns into austenite.', grains('d', 'last δ turns into γ', 'g', 0.7));
      else if (x > 0.17 + EPS) add(1495, on(x, 'J', 'E'), '<b>L → γ</b>. The leftover liquid freezes as austenite.', den('g', 0.85, 'L', 'last liquid freezes as γ'));
    } else if (x <= 2.11) {
      add(tl, on(x, 'J', 'E'), '<b>L → γ</b>. Austenite crystallises straight from the melt, between the liquidus BC and the solidus JE.', den('g', 0.6, 'L', 'γ dendrites in liquid'));
    } else if (x < 4.3 - EPS) {
      fg = (4.3 - x) / 2.19;
      add(tl, 1148, '<b>L → γ</b>. Primary austenite dendrites grow; the liquid gets richer in carbon along BC, towards 4.3 %.', den('g', fg, 'L', 'primary γ dendrites'));
      add(1148, null, '<b>Eutectic: L (4.3 %) → γ (2.11 %) + Fe₃C</b>. The remaining liquid freezes all at once as ledeburite. Just below 1148 °C: ' + pc(fg) + ' primary austenite + ' + pc(1 - fg) + ' ledeburite.', den('g', fg, 'led', 'γ dendrites + ledeburite'));
    } else if (x < 4.3 + EPS) {
      add(1148, null, '<b>Eutectic: L → γ (2.11 %) + Fe₃C</b>. The whole melt freezes at 1148 °C into 100 % ledeburite (about 52 % γ + 48 % Fe₃C).', { bg: 'led', cap: 'ledeburite' });
    } else {
      f1 = (x - 4.3) / 2.37;
      add(tl, 1148, '<b>L → Fe₃C(I)</b>. Primary cementite plates grow from the melt; the liquid loses carbon along CD, towards 4.3 %.', plates(f1, 'L', 'Fe₃C(I) plates in liquid'));
      add(1148, null, '<b>Eutectic: L (4.3 %) → γ + Fe₃C</b>. The remaining liquid freezes as ledeburite. Just below 1148 °C: ' + pc(f1) + ' primary cementite + ' + pc(1 - f1) + ' ledeburite.', plates(f1, 'led', 'Fe₃C(I) + ledeburite'));
    }

    // solid state
    if (x <= 0.022) {
      add(on(x, 'G', 'S'), on(x, 'G', 'P'), '<b>γ → α</b>. Ferrite grows from austenite until none is left (α + γ field, between GS and GP).', grains('g', 'ferrite growing on γ boundaries', 'a', 0.6));
      add(770, null, MAG, same('ferrite now magnetic'));
      if (x > 0.008) add(null, null, 'Below the solvus PQ, ferrite holds less and less carbon as it cools, so a trace of <b>tertiary cementite Fe₃C(III)</b> precipitates at its grain boundaries.', { cells: 'a', gb: 'c', dots: true, cap: 'Fe₃C(III) specks on boundaries' });
      fin = x > 0.008 ? 'α-ferrite with a trace of tertiary cementite.' : '100 % α-ferrite.';
    } else if (x < 0.77 - EPS) {
      const fa = (0.77 - x) / 0.748, t3 = on(x, 'G', 'S');
      add(t3, 727, '<b>γ → α, pro-eutectoid ferrite</b>. Crossing A₃, ferrite forms at the austenite grain boundaries. It takes almost no carbon, so the remaining austenite gets richer, sliding down GS towards 0.77 %.', grains('g', 'ferrite on γ boundaries', 'a', fa));
      if (t3 > 770) add(770, null, MAG, same('ferrite now magnetic'));
      add(727, null, EOID + 'The remaining austenite turns into pearlite. Just below 727 °C: ' + pc(fa) + ' pro-eutectoid ferrite + ' + pc(1 - fa) + ' pearlite.', grains('P', 'ferrite + pearlite', 'a', fa));
      fin = pc(fa) + ' ferrite + ' + pc(1 - fa) + ' pearlite.';
    } else if (x < 0.77 + EPS) {
      add(727, null, EOID + 'All the austenite turns into pearlite at once: alternating plates of ferrite and cementite.', grains('P', 'pearlite colonies'));
      fin = '100 % pearlite.';
    } else if (x <= 2.11) {
      const fc = (x - 0.77) / 5.9;
      add(on(x, 'E', 'S'), 727, '<b>γ → Fe₃C(II), pro-eutectoid cementite</b>. Crossing A<sub>cm</sub>, austenite can no longer hold its carbon, so cementite precipitates as a network along its grain boundaries. The austenite loses carbon down ES towards 0.77 %.', grains('g', 'Fe₃C(II) on γ boundaries', 'c', fc));
      add(727, null, EOID + 'The remaining austenite turns into pearlite. Just below 727 °C: ' + pc(1 - fc) + ' pearlite + ' + pc(fc) + ' secondary cementite.', grains('P', 'pearlite + Fe₃C network', 'c', fc));
      fin = pc(1 - fc) + ' pearlite + ' + pc(fc) + ' cementite network.';
    } else {
      const hypo = x < 4.3 - EPS, eut = !hypo && x < 4.3 + EPS;
      add(1148, 727, '<b>γ → Fe₃C(II)</b>. All austenite, primary and inside the ledeburite, rejects carbon as secondary cementite; its carbon falls along ES from 2.11 % to 0.77 %.',
        hypo ? den('g', fg, 'led', 'Fe₃C(II) rims on γ', 'c') : eut ? { bg: 'led', cap: 'ledeburite' } : plates(f1, 'led', 'Fe₃C(I) + ledeburite'));
      add(727, null, EOID + 'All remaining austenite turns into pearlite, and ledeburite becomes <b>transformed ledeburite</b> (pearlite in a cementite matrix).',
        hypo ? den('P', fg, 'tled', 'pearlite + transformed ledeburite', 'c') : eut ? { bg: 'tled', cap: 'transformed ledeburite' } : plates(f1, 'tled', 'Fe₃C(I) + transformed ledeburite'));
      if (hypo) {
        const f2 = fg * 1.34 / 5.9; // Fe3C(II) rejected by the primary austenite
        fin = pc(fg - f2) + ' pearlite + ' + pc(f2) + ' secondary cementite + ' + pc(1 - fg) + ' transformed ledeburite (white cast iron).';
      } else if (eut) {
        fin = '100 % transformed ledeburite (white cast iron).';
      } else {
        fin = pc(f1) + ' primary cementite + ' + pc(1 - f1) + ' transformed ledeburite (white cast iron).';
      }
    }
    if (x > 0.022) {
      add(210, null, '<b>A₀</b>. Below about 210 °C the cementite becomes magnetic. No phase change.', same('cementite now magnetic'));
      fin += ' As phases: ' + pc((6.67 - x) / 6.648) + ' α-ferrite + ' + pc((x - 0.022) / 6.648) + ' Fe₃C.';
    }
    s.sort(function (a, b) { return (b.t1 == null ? -1 : b.t1) - (a.t1 == null ? -1 : a.t1); });
    return { s: s, fin: fin };
  }

  function kind(x) {
    if (x < EPS) return 'Pure iron';
    if (x <= 0.008) return 'Commercially pure iron';
    if (x < 0.77 - EPS) return 'Hypo-eutectoid steel';
    if (x < 0.77 + EPS) return 'Eutectoid steel';
    if (x <= 2.11) return 'Hyper-eutectoid steel';
    if (x < 4.3 - EPS) return 'Hypo-eutectic cast iron';
    if (x < 4.3 + EPS) return 'Eutectic cast iron';
    if (x < 6.67 - EPS) return 'Hyper-eutectic cast iron';
    return 'Cementite (Fe₃C)';
  }

  const range = document.getElementById('fc-x'), num = document.getElementById('fc-xn');
  const kindEl = document.querySelector('.fc-kind'), stepsEl = document.querySelector('.fc-steps'), finEl = document.querySelector('.fc-final');
  const deg = function (t) { return Math.round(t) + ' °C'; };

  function set(x, from) {
    if (!isFinite(x)) return;
    stopPlay();
    x = Math.round(Math.min(6.67, Math.max(0, x)) * 1000) / 1000;
    if (from !== range) range.value = x;
    if (from !== num) num.value = x;
    const w = walk(x);
    cool = { x: x, steps: w.s, pics: [] };
    kindEl.textContent = x.toFixed(x < 0.1 && x > 0 ? 3 : 2) + ' % C: ' + kind(x);
    stepsEl.replaceChildren();
    let prev = null;
    w.s.forEach(function (st) {
      const li = document.createElement('li'), txt = document.createElement('div');
      const when = st.t1 == null ? 'On further cooling' : st.t2 == null ? 'At ' + deg(st.t1) : deg(st.t1) + ' → ' + deg(st.t2);
      txt.innerHTML = '<span class="fc-t">' + when + '</span>' + st.text;
      li.appendChild(txt);
      const p = st.pic && st.pic.same ? Object.assign({}, prev, { mag: true, cap: st.pic.cap }) : st.pic;
      cool.pics.push(p || null);
      if (p) {
        const fig = document.createElement('figure'), cap = document.createElement('figcaption');
        fig.className = 'fc-micfig';
        cap.textContent = p.cap;
        fig.append(mic(p), cap);
        li.appendChild(fig);
        prev = p;
      }
      stepsEl.appendChild(li);
    });
    finEl.innerHTML = '<b>At room temperature:</b> ' + w.fin;
    drawAmounts();
    setQuench();
    render();
  }

  /* ---------- phase amounts against temperature (stacked area) ---------- */
  const amtSvg = document.querySelector('.fc-amt');
  const AB = { l: 38, r: 410, t: 10, b: 134 };
  const AX = function (t) { return AB.l + (1600 - t) * (AB.r - AB.l) / 1600; };
  const AY = function (f) { return AB.b - f * (AB.b - AB.t); };
  const ORDER = ['c', 'a', 'g', 'd', 'L']; // bottom to top
  let amtLayer = null, amtHover = null;
  function drawAmounts() {
    const data = [];
    for (let t = 1600; t >= 0; t -= 2) data.push([t, amounts(cool.x, t)]);
    amtSvg.replaceChildren();
    [0, 0.5, 1].forEach(function (f) {
      el('line', { x1: AB.l, x2: AB.r, y1: AY(f), y2: AY(f), class: 'grid' }, amtSvg);
      el('text', { x: AB.l - 5, y: AY(f) + 4, 'text-anchor': 'end', class: 'tick' }, amtSvg, f * 100 + ' %');
    });
    [1600, 1200, 800, 400, 0].forEach(function (t) { el('text', { x: AX(t), y: AB.b + 15, 'text-anchor': 'middle', class: 'tick' }, amtSvg, t); });
    el('text', { x: (AB.l + AB.r) / 2, y: AB.b + 32, 'text-anchor': 'middle', class: 'axt' }, amtSvg, 'Temperature (°C) · cooling →');
    const base = data.map(function () { return 0; }), labels = [];
    ORDER.forEach(function (k) {
      if (!data.some(function (d) { return d[1][k] > 1e-4; })) return;
      const top = data.map(function (d, i) { return base[i] + d[1][k]; });
      const up = data.map(function (d, i) { return AX(d[0]).toFixed(1) + ',' + AY(top[i]).toFixed(1); });
      const dn = data.map(function (d, i) { return AX(d[0]).toFixed(1) + ',' + AY(base[i]).toFixed(1); }).reverse();
      el('polygon', { points: up.concat(dn).join(' '), class: 'amt ph-' + k }, amtSvg);
      // direct label in the middle of the band's thickest stretch
      let best = 0;
      data.forEach(function (d) { best = Math.max(best, d[1][k]); });
      const idx = data.map(function (d, i) { return d[1][k] >= best - 0.002 ? i : -1; }).filter(function (i) { return i > -1; });
      const i = idx[Math.floor(idx.length / 2)];
      if (best * (AB.b - AB.t) > 15) labels.push([Math.min(AB.r - 24, Math.max(AB.l + 24, AX(data[i][0]))), AY(base[i] + data[i][1][k] / 2) + 4, PH[k]]);
      top.forEach(function (v, j) { base[j] = v; });
    });
    labels.forEach(function (l) { el('text', { x: l[0], y: l[1], 'text-anchor': 'middle', class: 'amt-l halo' }, amtSvg, l[2]); });
    // the numbered steps, as on the diagram
    let lastT = null, lastN = null;
    cool.steps.forEach(function (st, i) {
      if (st.t1 == null) return;
      if (st.t1 === lastT) { lastN.textContent += '·' + (i + 1); return; }
      el('line', { x1: AX(st.t1), x2: AX(st.t1), y1: AB.t, y2: AB.b, class: 'amt-step' }, amtSvg);
      lastN = el('text', { x: AX(st.t1), y: AB.t - 1, 'text-anchor': 'middle', class: 'amt-n halo' }, amtSvg, i + 1);
      lastT = st.t1;
    });
    amtLayer = el('g', { class: 'amt-hov' }, amtSvg);
    drawAmtHover();
  }
  // crosshair + tooltip on hover; a plain marker while the cooling plays
  function drawAmtHover() {
    if (!amtLayer) return;
    amtLayer.replaceChildren();
    const t = amtHover != null ? amtHover : play.t;
    if (t == null) return;
    const px = AX(t);
    el('line', { x1: px, x2: px, y1: AB.t, y2: AB.b, class: 'amt-now' }, amtLayer);
    if (amtHover == null) return;
    const a = amounts(cool.x, t), rows = ORDER.slice().reverse().filter(function (k) { return a[k] > 0.0005; });
    const w = 104, h = 22 + rows.length * 15, left = px > AB.r - w - 12;
    const g = el('g', { transform: 'translate(' + (left ? px - w - 8 : px + 8).toFixed(1) + ',' + AB.t + ')' }, amtLayer);
    el('rect', { width: w, height: h, rx: 6, class: 'amt-tip' }, g);
    el('text', { x: 8, y: 15, class: 'amt-tt' }, g, Math.round(t) + ' °C');
    rows.forEach(function (k, i) {
      el('rect', { x: 8, y: 22 + i * 15, width: 9, height: 9, rx: 2, class: 'amt ph-' + k }, g);
      el('text', { x: 22, y: 30.5 + i * 15, class: 'amt-tv' }, g, PH[k] + ' ' + pc(a[k]));
    });
  }
  function amtAt(e) {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(amtSvg.getScreenCTM().inverse());
    amtHover = p.x < AB.l - 4 || p.x > AB.r + 4 ? null : Math.max(0, Math.min(1600, 1600 - (p.x - AB.l) * 1600 / (AB.r - AB.l)));
    hoverPt = amtHover == null ? null : { x: cool.x, t: amtHover };
    drawAmtHover();
    readAt(hoverPt);
    drawTie();
  }
  amtSvg.addEventListener('pointermove', amtAt);
  amtSvg.addEventListener('pointerdown', amtAt);
  amtSvg.addEventListener('pointerleave', function (e) { if (e.pointerType === 'touch') return; amtHover = null; hoverPt = null; drawAmtHover(); readAt(null); drawTie(); });

  /* ---------- play the cooling ---------- */
  const playBtn = document.querySelector('.fc-play'), live = document.querySelector('.fc-live');
  let playRaf = 0, playTimer = 0, liveStep = null;
  function stopPlay() {
    cancelAnimationFrame(playRaf);
    clearTimeout(playTimer);
    play.t = null;
    liveStep = null;
    playBtn.textContent = '▶ Play the cooling';
    playBtn.setAttribute('aria-pressed', 'false');
    live.hidden = true;
    stepsEl.querySelectorAll('li.now').forEach(function (li) { li.classList.remove('now'); });
    drawTie();
    drawAmtHover();
  }
  function showPlay(t) {
    play.t = t;
    drawTie();
    drawAmtHover();
    // the current step is the last one whose temperature has been reached ("on further cooling" at the end)
    let cur = -1;
    cool.steps.forEach(function (s, i) { if (s.t1 != null ? s.t1 >= t - 0.01 : t <= 20) cur = i; });
    const a = amounts(cool.x, t);
    const head = '<b>' + Math.round(t) + ' °C</b> · ' + ORDER.slice().reverse().filter(function (k) { return a[k] > 0.0005; })
      .map(function (k) { return PH[k] + ' ' + pc(a[k]); }).join(' · ');
    if (cur !== liveStep) {
      liveStep = cur;
      stepsEl.querySelectorAll('li').forEach(function (li, i) { li.classList.toggle('now', i === cur); });
      live.replaceChildren();
      if (cur > -1 && cool.pics[cur]) live.appendChild(mic(cool.pics[cur]));
      const txt = document.createElement('div'), title = cur > -1 ? (cool.steps[cur].text.match(/<b>(.*?)<\/b>/) || [, ''])[1] : 'Still liquid';
      txt.innerHTML = '<p class="fc-livehead"></p><span class="fc-t">' + (cur > -1 ? 'Step ' + (cur + 1) + ' of ' + cool.steps.length : 'Before step 1') + '</span>' + title;
      live.appendChild(txt);
    }
    live.querySelector('.fc-livehead').innerHTML = head;
    // never shrink while playing, or the chart below would jump up and down
    if (live.offsetHeight > (parseFloat(live.style.minHeight) || 0)) live.style.minHeight = live.offsetHeight + 'px';
  }
  playBtn.addEventListener('click', function () {
    if (play.t != null) { stopPlay(); return; }
    const t0 = Math.min(1600, Math.ceil((liquidus(cool.x) + 40) / 10) * 10);
    const stops = cool.steps.map(function (s) { return s.t1; }).filter(function (t, i, all) { return t != null && all.indexOf(t) === i; });
    playBtn.textContent = '■ Stop';
    playBtn.setAttribute('aria-pressed', 'true');
    live.hidden = false;
    // size the panel for its tallest step now, before anything is painted, so it keeps one height while it plays
    live.style.minHeight = '';
    [t0].concat(stops, [20]).forEach(showPlay);
    const finish = function () { showPlay(20); playTimer = setTimeout(stopPlay, 2500); };
    if (reduceMotion) { // no sliding: jump from step to step
      const temps = [t0].concat(stops);
      let i = 0;
      (function next() { if (i < temps.length) { showPlay(temps[i++]); playTimer = setTimeout(next, 1500); } else finish(); })();
      return;
    }
    let t = t0, last = performance.now(), hold = 0;
    playRaf = requestAnimationFrame(function frame(now) {
      const dt = Math.min(0.25, (now - last) / 1000); // keeps pace at low frame rates, no leap after a hidden tab
      last = now;
      if (hold > 0) hold -= dt;
      else {
        const nt = t - 160 * dt; // °C per second of animation
        const hit = stops.filter(function (s) { return s < t && s >= nt; })[0]; // pause at each reaction
        t = hit != null ? hit : nt;
        if (hit != null) hold = 1;
      }
      if (t <= 20) { finish(); return; }
      showPlay(t);
      playRaf = requestAnimationFrame(frame);
    });
  });

  range.addEventListener('input', function () { set(parseFloat(range.value), range); });
  num.addEventListener('input', function () { set(parseFloat(num.value), num); });
  document.querySelectorAll('.fc-presets button').forEach(function (b) {
    b.addEventListener('click', function () { set(parseFloat(b.dataset.x)); });
  });

  /* ---------- hover readout and click-to-cool on the diagram ---------- */
  const read = document.querySelector('.fc-read');
  const readDefault = window.matchMedia('(hover: none)').matches ? 'Tap to read the diagram · tap the same spot again to cool that alloy' : read.textContent;
  // The readout sits above the diagram, so if it grew a line the diagram would slide down under the pointer,
  // the reading would change and the text shrink back: the diagram shook near A. Its height is reserved for the
  // longest reading and only ever grows.
  const LONGEST = '0.000 % C · 1600 °C · liquid + Fe₃C · lever rule: Fe₃C = (0.000 − 0.000) ÷ (0.000 − 0.000) = 100 %, liquid = 100 %';
  function say(s) {
    read.textContent = s;
    const h = read.offsetHeight;
    if (h > parseFloat(read.style.minHeight || 0)) read.style.minHeight = h + 'px';
  }
  function sizeRead() { read.style.minHeight = ''; say(LONGEST); say(readDefault); }
  sizeRead();
  window.addEventListener('resize', sizeRead);
  if (document.fonts) document.fonts.ready.then(sizeRead);
  function where(e) {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    if (p.x < box.l || p.x > box.r || p.y < box.t || p.y > box.b) return null;
    return { x: Math.max(0, invX(p.x)), t: invT(p.y), fine: view.dom.x1 - view.dom.x0 < 1 };
  }
  // readout with the lever rule worked out for two-phase fields
  function readAt(p) {
    if (!p) { say(readDefault); return; }
    const r = tie(p.x, p.t);
    let s = p.x.toFixed(p.fine ? 3 : 2) + ' % C · ' + Math.round(p.t) + ' °C · ';
    if (r.ph) s += '100 % ' + PH_LONG[r.ph];
    else {
      const a = PH[r.lo[0]], b = PH[r.hi[0]];
      s += a + ' + ' + b + ' · lever rule: ' + b + ' = (' + fmtC(p.x) + ' − ' + fmtC(r.lo[1]) + ') ÷ (' + fmtC(r.hi[1]) + ' − ' + fmtC(r.lo[1]) + ') = ' + pc(r.f) + ', ' + a + ' = ' + pc(1 - r.f);
    }
    say(s);
  }
  let lastType = 'mouse', armed = null;
  svg.addEventListener('pointerdown', function (e) { lastType = e.pointerType; });
  svg.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch') return;
    hoverPt = where(e);
    if (quiz.on && !(Q.cur && Q.cur.done)) { // no giveaways while a question is open: coordinates only
      say(hoverPt ? hoverPt.x.toFixed(2) + ' % C · ' + Math.round(hoverPt.t) + ' °C' : readDefault);
      hoverPt = null;
      drawTie();
      return;
    }
    readAt(hoverPt);
    drawTie();
  });
  svg.addEventListener('pointerleave', function (e) {
    if (e.pointerType === 'touch') return;
    hoverPt = null;
    readAt(null);
    drawTie();
  });
  svg.addEventListener('click', function (e) {
    const w = where(e);
    if (!w) return;
    if (quiz.on) { quizClick(w); return; }
    if (lastType === 'touch') {
      // no hover on touch: the first tap reads the point, a second tap on the same spot cools that alloy
      const again = armed && Math.abs(X(armed.x) - X(w.x)) < 24 && Math.abs(Y(armed.t) - Y(w.t)) < 24;
      hoverPt = w;
      readAt(w);
      drawTie();
      if (!again) { armed = w; return; }
      armed = null;
    }
    set(w.fine ? Math.round(w.x * 1000) / 1000 : Math.round(w.x * 100) / 100);
  });

  /* ---------- quench it instead ---------- */
  // martensite facts used below (see ttt-cct.html for sources): lath below 0.6 % C, mixed to 1.0 %, plate above;
  // Ms from Andrews' linear formula (binary Fe–C, only trusted up to about 0.8 % C); retained austenite as reported
  const qt = document.getElementById('fc-qt'), qv = document.querySelector('.fc-qv'), qres = document.querySelector('.fc-qres');
  const qbox = document.querySelector('.fc-quench');
  const quench = { show: false };
  function retained(c) {
    if (c < 0.4) return 'practically no austenite is left over';
    if (c < 0.6) return 'little or no austenite is left over';
    if (c < 0.85) return 'some austenite is retained (about 6–10 % at 0.76 % C)';
    if (c < 1.0) return 'roughly 10–15 % austenite is retained (13 % at 0.95 % C)';
    if (c <= 1.2) return 'a lot of austenite is retained, rising steeply above 1 % C';
    return 'over 30 % austenite is retained';
  }
  function setQuench(keep) {
    const x = cool.x;
    if (!keep) qt.value = Math.round(x < 0.77 - EPS ? on(x, 'G', 'S') + 30 : 757); // 20–40 °C above A3, or above A1
    const t = +qt.value, r = tie(x, t);
    qv.textContent = t + ' °C';
    const parts = r.ph ? [[r.ph, 1, x]] : [[r.lo[0], 1 - r.f, r.lo[1]], [r.hi[0], r.f, r.hi[1]]];
    const g = parts.filter(function (p) { return p[0] === 'g'; })[0];
    let h = '<b>At ' + t + ' °C:</b> ' + parts.map(function (p) { return pc(p[1]) + ' ' + PH_LONG[p[0]] + (p[0] === 'g' && p[1] < 1 ? ' with ' + fmtC(p[2]) + ' % C' : ''); }).join(' + ') + '. ';
    if (!g) h += 'There is no austenite here, so quenching changes nothing.';
    else {
      const c = g[2];
      h += '<b>Quenched:</b> the austenite becomes martensite with ' + fmtC(c) + ' % C';
      if (c < 0.1) h += '. With so little carbon it is soft lath martensite, not much harder than ferrite.';
      else {
        h += ' (' + (c < 0.6 ? 'lath' : c <= 1 ? 'mixed lath and plate' : 'plate') + ' martensite). ';
        h += c <= 0.8 ? 'It starts forming at about ' + Math.round(539 - 423 * c) + ' °C (Ms) and ' : 'Its Ms is below about 200 °C and ';
        h += retained(c) + '.';
      }
      parts.forEach(function (p) {
        if (p[0] === 'a') h += ' The ' + pc(p[1]) + ' ferrite stays soft, so the steel only partly hardens. That is why hypo-eutectoid steels are heated 20–40 °C above A₃.';
        if (p[0] === 'c') h += ' The ' + pc(p[1]) + ' cementite stays as hard particles. ' + (x <= 2.11 ? 'That is how high-carbon tool steels are hardened: just above A₁, so the austenite holds only about 0.8–0.9 % C and less of it is retained.' : 'Plain white cast iron is rarely quenched: it is already hard and very brittle.');
      });
      if (r.ph === 'g' && c > 0.85) h += ' Above A<sub>cm</sub> all the carbon dissolves, so Ms falls, more austenite is retained and the grains grow. Hyper-eutectoid steels are hardened from just above A₁ instead.';
    }
    qres.innerHTML = h;
  }
  function showQuench(on) {
    quench.show = on;
    hoverPt = on ? { x: cool.x, t: +qt.value } : null;
    readAt(hoverPt);
    render();
  }
  qt.addEventListener('input', function () { setQuench(true); if (quench.show) showQuench(true); });
  qbox.addEventListener('mouseenter', function () { showQuench(true); });
  qbox.addEventListener('mouseleave', function () { if (!qbox.contains(document.activeElement)) showQuench(false); });
  qbox.addEventListener('focusin', function () { showQuench(true); });
  qbox.addEventListener('focusout', function () { showQuench(false); });

  /* ---------- test yourself ---------- */
  const qq = document.querySelector('.fc-qq'), qopts = document.querySelector('.fc-qopts'), qfb = document.querySelector('.fc-qfb');
  const qgo = document.querySelector('.fc-qgo'), qend = document.querySelector('.fc-qend'), qscore = document.querySelector('.fc-qscore');
  const qIntro = qq.textContent;
  const FIND = {
    C: 'the eutectic (liquid → ledeburite)', E: 'the most carbon austenite can dissolve',
    S: 'the eutectoid (austenite → pearlite)', P: 'the most carbon α-ferrite can dissolve',
    G: 'the γ → α change in pure iron', K: 'the cementite end of the eutectoid line'
  };
  const FIELD = { L: 'Liquid', Lg: 'L + γ', Lc: 'L + Fe₃C', g: 'Austenite γ', gc: 'γ + Fe₃C', ag: 'α + γ', ac: 'α + Fe₃C' };
  // the field a tie() result lies in, keyed like REGIONS
  function fieldOf(r) {
    return r.ph || { dL: 'Ld', dg: 'dg', gL: 'Lg', Lc: 'Lc', gc: 'gc', ag: 'ag', ac: 'ac' }[r.lo[0] + r.hi[0]];
  }
  const rand = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  const shuffle = function (a) { return a.map(function (v) { return [Math.random(), v]; }).sort(function (p, q) { return p[0] - q[0]; }).map(function (p) { return p[1]; }); };
  // a random point inside a field, at least 14 px clear of its boundaries (whole-diagram view)
  function pick(field) {
    for (let n = 0; n < 2000; n++) {
      const x = 0.05 + Math.random() * 6.5, t = 40 + Math.random() * 1540;
      if (fieldOf(tie(x, t)) !== field) continue;
      const clear = [[14, 0], [-14, 0], [0, 14], [0, -14]].every(function (d) {
        return fieldOf(tie(Math.max(0, invX(X(x) + d[0])), invT(Y(t) + d[1]))) === field;
      });
      if (clear) return { x: Math.round(x * 100) / 100, t: Math.round(t) };
    }
    return null;
  }
  const Q = { n: 0, right: 0, cur: null };
  function drawMark() {
    if (!markG || !quiz.mark || !inside(quiz.mark.x, quiz.mark.t)) return;
    const x = X(quiz.mark.x), y = Y(quiz.mark.t);
    el('circle', { cx: x, cy: y, r: 10, class: 'qm' }, markG);
    el('path', { d: 'M' + (x - 15) + ',' + y + 'h30M' + x + ',' + (y - 15) + 'v30', class: 'qm' }, markG);
  }
  function quizEnd() {
    quiz.on = false;
    quiz.mark = null;
    hoverPt = null;
    Q.cur = null;
    svg.classList.remove('quiz');
    qq.textContent = qIntro;
    qopts.replaceChildren();
    qfb.textContent = '';
    qgo.textContent = 'Start';
    qend.hidden = true;
    render();
  }
  function quizNext() {
    stopPlay();
    if (view.key !== 'full') { cancelAnimationFrame(anim); view.dom = Object.assign({}, VIEWS.full.dom); zoomTo('full'); }
    quiz.on = true;
    svg.classList.add('quiz');
    qend.hidden = false;
    qgo.hidden = true;
    qfb.textContent = '';
    qopts.replaceChildren();
    quiz.mark = null;
    hoverPt = null;
    const kind = rand(['find', 'field', 'field', 'lever', 'lever']);
    if (kind === 'find') {
      const k = rand(Object.keys(FIND));
      Q.cur = { kind: kind, k: k };
      qq.textContent = (window.matchMedia('(hover: none)').matches ? 'Tap' : 'Click') + ' the point that marks ' + FIND[k] + '.';
    } else {
      const f = kind === 'field' ? rand(Object.keys(FIELD)) : rand(['Lg', 'gc', 'ag', 'ac']);
      const p = pick(f);
      if (!p) { quizNext(); return; }
      quiz.mark = p;
      const r = tie(p.x, p.t), where = ' at the marked point (' + fmtC(p.x) + ' % C, ' + p.t + ' °C)';
      let opts, ok;
      if (kind === 'field') {
        qq.textContent = 'Which phases are stable' + where + '?';
        ok = FIELD[f];
        opts = shuffle([ok].concat(shuffle(Object.keys(FIELD).filter(function (k) { return k !== f; })).slice(0, 3).map(function (k) { return FIELD[k]; })));
      } else {
        qq.textContent = 'How much ' + PH_LONG[r.hi[0]] + ' is there' + where + '?';
        ok = pc(r.f);
        const pool = [pc(1 - r.f)]; // the classic slip: reading the wrong arm of the lever
        while (pool.length < 3) {
          const v = 0.05 + Math.random() * 0.9;
          if ([r.f, 1 - r.f].concat(pool.map(parseFloat).map(function (n) { return n / 100; })).every(function (u) { return Math.abs(u - v) > 0.08; })) pool.push(pc(v));
        }
        opts = shuffle([ok].concat(pool.filter(function (s) { return s !== ok; })).slice(0, 4));
      }
      Q.cur = { kind: kind, ok: ok, r: r, p: p };
      opts.forEach(function (o) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = o;
        b.addEventListener('click', function () { quizAnswer(o, b); });
        qopts.appendChild(b);
      });
    }
    render();
  }
  function quizDone(right, msg) {
    Q.n++;
    if (right) Q.right++;
    qfb.innerHTML = (right ? '<b class="ok">Right.</b> ' : '<b class="no">Not quite.</b> ') + msg;
    qscore.textContent = Q.right + ' of ' + Q.n + ' right';
    qgo.textContent = 'Next question';
    qgo.hidden = false;
    qopts.querySelectorAll('button').forEach(function (b) { b.disabled = true; });
    Q.cur.done = true;
    svg.classList.remove('quiz'); // labels back, to check the answer
  }
  function quizAnswer(o, b) {
    const c = Q.cur;
    if (!c || c.done) return;
    const right = o === c.ok;
    b.classList.add(right ? 'ok' : 'no');
    qopts.querySelectorAll('button').forEach(function (x) { if (x.textContent === c.ok) x.classList.add('ok'); });
    let msg;
    if (c.kind === 'field') msg = 'At ' + fmtC(c.p.x) + ' % C and ' + c.p.t + ' °C you are in the ' + c.ok + ' field.';
    else {
      const a = PH[c.r.lo[0]], z = PH[c.r.hi[0]];
      msg = 'Draw the tie line: it ends at ' + a + ' (' + fmtC(c.r.lo[1]) + ' % C) and ' + z + ' (' + fmtC(c.r.hi[1]) + ' % C). ' + z + ' = (' + fmtC(c.p.x) + ' − ' + fmtC(c.r.lo[1]) + ') ÷ (' + fmtC(c.r.hi[1]) + ' − ' + fmtC(c.r.lo[1]) + ') = ' + c.ok + '. The amount of a phase is the arm on the far side from it.';
      hoverPt = c.p; // show the tie line
      svg.classList.remove('quiz');
      drawTie();
    }
    quizDone(right, msg);
  }
  function quizClick(w) {
    const c = Q.cur;
    if (!c || c.done || c.kind !== 'find') return;
    const p = PT[c.k], d = Math.hypot(X(p[0]) - X(w.x), Y(p[1]) - Y(w.t));
    svg.classList.remove('quiz');
    light('pt-' + c.k, true);
    setTimeout(function () { light('pt-' + c.k, false); }, 2500);
    quizDone(d < 22, 'That is point ' + c.k + ' at ' + INFO[c.k][0] + ' % C and ' + INFO[c.k][1] + ' °C, now lit up on the diagram.');
  }
  qgo.addEventListener('click', function () { if (!quiz.on) { Q.n = 0; Q.right = 0; qscore.textContent = ''; } quizNext(); });
  qend.addEventListener('click', quizEnd);

  /* ---------- label mode ---------- */
  document.querySelectorAll('button[data-mode]').forEach(function (b) {
    b.addEventListener('click', function () {
      svg.setAttribute('data-mode', b.dataset.mode);
      document.querySelectorAll('button[data-mode]').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
    });
  });

  /* ---------- key points table (built first so its rows get the highlight below) ---------- */
  const tb = document.querySelector('.fc-pts tbody');
  Object.keys(INFO).forEach(function (k) {
    const tr = document.createElement('tr');
    tr.tabIndex = 0;
    tr.dataset.hl = 'pt-' + k;
    [k, INFO[k][0], INFO[k][1], INFO[k][2]].forEach(function (c, i) {
      const td = document.createElement(i ? 'td' : 'th');
      td.textContent = c;
      tr.appendChild(td);
    });
    tb.appendChild(tr);
  });

  /* ---------- highlight the diagram from the reaction cards and table rows ---------- */
  document.querySelectorAll('[data-hl]').forEach(function (src) {
    const key = src.dataset.hl;
    src.addEventListener('mouseenter', function () { light(key, true); });
    src.addEventListener('mouseleave', function () { light(key, false); });
    src.addEventListener('focusin', function () { light(key, true); });
    src.addEventListener('focusout', function () { light(key, false); });
  });

  set(parseFloat(range.value));

  // self-check of the lever-rule maths against the walk-through numbers (silent unless something is off)
  (function () {
    const close = function (a, b, tol) { return Math.abs(a - b) < tol; };
    const r1 = tie(0.4, 728); // just above A1: 50.5 % austenite, which becomes the pearlite
    console.assert(r1.lo[0] === 'a' && r1.hi[0] === 'g' && close(r1.f, (0.4 - 0.022) / (0.77 - 0.022), 0.003), 'α + γ lever at 728 °C', r1);
    const r2 = tie(3, 1149); // just above the eutectic: austenite near 2.11 %, liquid near 4.3 %
    console.assert(r2.lo[0] === 'g' && close(r2.lo[1], 2.11, 0.02) && close(r2.hi[1], 4.3, 0.02), 'L + γ ends at the eutectic', r2);
    console.assert(close(amounts(0.4, 20).a, (6.67 - 0.4) / (6.67 - 0.0084), 0.002), 'α + Fe₃C at room temperature');
    [0.1, 0.4, 0.77, 1.2, 3, 4.3, 5].forEach(function (x) {
      for (let t = 0; t <= 1600; t += 7) {
        const a = amounts(x, t);
        console.assert(close(a.L + a.d + a.g + a.a + a.c, 1, 1e-9), 'amounts add up', x, t);
      }
    });
    console.assert(fieldOf(tie(0.12, 1490)) === 'dg' && fieldOf(tie(5, 1160)) === 'Lc' && fieldOf(tie(5, 1200)) === 'L' && fieldOf(tie(1.2, 800)) === 'gc' && fieldOf(tie(0.3, 1485)) === 'Lg' && fieldOf(tie(0.3, 1450)) === 'g', 'fields');
  })();
})();
