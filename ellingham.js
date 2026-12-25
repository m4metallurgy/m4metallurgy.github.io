// Ellingham diagram page: draws every oxide line from ellingham-data.js, reads the chart on hover,
// and works out whether one element can reduce another's oxide, and at what temperature.
// Everything is computed here from the data file. No network calls.
(function () {
  'use strict';

  /* ================= the thermodynamics (also used by tests/ellingham.test.js) ================= */
  const D = typeof ELL_DATA !== 'undefined' ? ELL_DATA : require('./ellingham-data.js');
  const R = 8.314462618e-3; // kJ/(mol K)
  const K0 = 273.15;
  const BY = {};
  D.lines.forEach(function (l) { BY[l.id] = l; });

  // ΔG° (kJ per mol O2) of a line at T kelvin, straight between the tabulated points; null outside the data.
  // k = 'alt' reads the same line from the second source (NASA data) instead.
  function g(id, T, k) {
    const p = BY[id][k || 'pts'];
    if (!p || T < p[0][0] - 1e-9 || T > p[p.length - 1][0] + 1e-9) return null;
    for (let i = 1; i < p.length; i++) {
      if (T <= p[i][0] + 1e-9) return p[i - 1][1] + (p[i][1] - p[i - 1][1]) * (T - p[i - 1][0]) / (p[i][0] - p[i - 1][0]);
    }
    return p[p.length - 1][1];
  }
  const span = function (id, k) { const p = BY[id][k || 'pts']; return [p[0][0], p[p.length - 1][0]]; };
  const common = function (a, b, k) { const x = span(a, k), y = span(b, k); return [Math.max(x[0], y[0]), Math.min(x[1], y[1])]; };

  // temperatures where two lines cross: both are straight between their points, so the crossings are exact
  function crossings(a, b, k) {
    const r = common(a, b, k);
    const Ts = BY[a][k || 'pts'].concat(BY[b][k || 'pts']).map(function (p) { return p[0]; })
      .filter(function (T) { return T >= r[0] && T <= r[1]; }).concat(r).sort(function (x, y) { return x - y; });
    const out = [];
    for (let i = 1; i < Ts.length; i++) {
      const T0 = Ts[i - 1], T1 = Ts[i];
      if (T1 - T0 < 1e-9) continue;
      const d0 = g(a, T0, k) - g(b, T0, k), d1 = g(a, T1, k) - g(b, T1, k);
      if (d0 !== 0 && d0 * d1 < 0) out.push(T0 + (T1 - T0) * d0 / (d0 - d1));
      else if (d1 === 0 && i < Ts.length - 1) out.push(T1);
    }
    return out;
  }
  // temperature where a line reaches ΔG° = 0 (the oxide breaks down in 1 bar O2), or null
  function zero(id, k) {
    const p = BY[id][k || 'pts'];
    for (let i = 1; i < p.length; i++) {
      if (p[i - 1][1] < 0 && p[i][1] >= 0) return p[i - 1][0] + (p[i][0] - p[i - 1][0]) * -p[i - 1][1] / (p[i][1] - p[i - 1][1]);
    }
    return null;
  }

  // the reaction a line stands for at T: [[coef, reduced form], [coef, oxidised form]] per mol O2
  function eqAt(id, T) {
    const l = BY[id];
    return l.below && T < l.below[0] ? [l.below[1], l.below[2]] : [l.red, l.ox];
  }
  const frac = function (s) { const p = String(s).split('/'); return [+p[0], p[1] ? +p[1] : 1]; };
  const gcd = function (a, b) { return b ? gcd(b, a % b) : Math.abs(a); };
  const coef = function (n) { return n === 1 ? '' : String(n); };
  const fmtLine = function (id, T) {
    const e = eqAt(id, T), c = function (s) { return s === '1' ? '' : s + ' '; };
    return c(e[0][0]) + e[0][1] + ' + O₂ → ' + c(e[1][0]) + e[1][1];
  };

  // balanced equation for reducer a taking the oxygen of line b at T, smallest whole numbers.
  // f: how many mol O2 the equation moves, so ΔG(equation) = f × ΔG°(per mol O2)
  function balance(a, b, T) {
    const A = eqAt(a, T), B = eqAt(b, T);
    const terms = [B[1], A[0], B[0], A[1]].map(function (t) { return [frac(t[0]), t[1]]; });
    let L = 1;
    terms.forEach(function (t) { L = L * t[0][1] / gcd(L, t[0][1]); });
    const n = terms.map(function (t) { return t[0][0] * L / t[0][1]; });
    const G = n.reduce(gcd);
    const m = n.map(function (x) { return x / G; });
    const s = function (i) { return coef(m[i]) + terms[i][1]; };
    return { text: s(0) + ' + ' + s(1) + ' → ' + s(2) + ' + ' + s(3), f: L / G };
  }

  const GAS = { H2: ['H₂', 'H₂O'], CO: ['CO', 'CO₂'] };  // reducers whose own oxide is also a gas
  // gas made per mol O2 when carbon is the reducer: 2 CO, or 1 CO2 below the Boudouard temperature
  const carbonGas = function (T) { return T < BY.C.below[0] ? [1, 'CO₂'] : [2, 'CO']; };

  // can line a (the reducer) take the oxygen from line b? Answer over the whole common range, and in detail at T
  function reduce(a, b, T) {
    const r = common(a, b);
    const out = { a: a, b: b, range: r, cross: crossings(a, b), spans: [] };
    if (r[0] > r[1]) { out.none = true; return out; }
    const cuts = [r[0]].concat(out.cross, [r[1]]);
    for (let i = 1; i < cuts.length; i++) {
      const mid = (cuts[i - 1] + cuts[i]) / 2;
      out.spans.push([cuts[i - 1], cuts[i], g(a, mid) < g(b, mid)]);
    }
    if (T != null) {
      T = Math.min(Math.max(T, r[0]), r[1]);
      const dG = g(a, T) - g(b, T), bal = balance(a, b, T);
      const at = { T: T, dG: dG, eq: bal.text, dGeq: dG * bal.f, logK: -dG * bal.f / (R * T * Math.LN10) };
      if (GAS[a]) at.ratio = Math.exp(dG / (2 * R * T));             // needed pRed/pOx in the gas
      if (a === 'C') { const c = carbonGas(T); at.gas = c[1]; at.pGas = Math.exp(-dG / (c[0] * R * T)); }
      out.at = at;
    }
    return out;
  }
  // lowest temperature at which carbon reduces line b with the CO pressure held at p bar (vacuum), or null
  function carbonStart(b, p) {
    const r = common('C-CO', b);
    for (let T = r[0]; T <= r[1]; T += 1) if (g('C-CO', T) + 2 * R * T * Math.log(p) - g(b, T) < 0) return T;
    return null;
  }
  // oxygen pressure (bar, as log10) in equilibrium with a line at T, and the H2/H2O and CO/CO2 ratios that match it
  function potential(G, T) {
    return {
      logp: G / (R * T * Math.LN10),
      h2: Math.exp((g('H2', T) - G) / (2 * R * T)),
      co: Math.exp((g('CO', T) - G) / (2 * R * T))
    };
  }

  // what a typed name means: symbol (case matters first: Co is cobalt, CO carbon monoxide), name or oxide formula
  const SUB = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5' };
  const plain = function (s) { return s.replace(/[₀-₅]/g, function (c) { return SUB[c]; }); };
  const ALIAS = { aluminum: 'Al', hydrogen: 'H2', coke: 'C', charcoal: 'C', graphite: 'C', 'carbon monoxide': 'CO',
    wustite: 'Fe', 'wüstite': 'Fe', magnetite: 'Fe3O4', hematite: 'Fe2O3', haematite: 'Fe2O3', silica: 'Si',
    alumina: 'Al', lime: 'Ca', magnesia: 'Mg', rutile: 'Ti', cuprite: 'Cu', zincite: 'Zn', h: 'H2' };
  function parse(text, ids) {
    const t = plain(String(text).split(/[·—(]/)[0].trim());
    if (!t) return { error: 'empty' };
    const ok = function (id) { return ids.indexOf(id) > -1; };
    const lo = t.toLowerCase();
    let hit = ids.filter(function (id) { return BY[id].sym === t || id === t; });
    if (!hit.length && ALIAS[lo] && ok(ALIAS[lo])) hit = [ALIAS[lo]];
    if (!hit.length) hit = ids.filter(function (id) { return BY[id].name.toLowerCase() === lo; });
    if (!hit.length) hit = ids.filter(function (id) { const o = plain(BY[id].ox[1]); return o === t && BY[id].grp !== 'gas'; });
    if (!hit.length) hit = ids.filter(function (id) { return id === 'Fe' && (t === 'FeO' || t === 'Fe0.947O'); });
    if (!hit.length) hit = ids.filter(function (id) { return BY[id].sym.toLowerCase() === lo || id.toLowerCase() === lo; });
    if (hit.length === 1) return { id: hit[0] };
    if (hit.length > 1) return { error: 'ambiguous', ids: hit };
    return { error: 'unknown' };
  }

  // who may play which part: reducers are the metals plus C, CO and H2; any metal or higher oxide can be reduced
  const METALS = D.lines.filter(function (l) { return l.grp === 'main' || l.grp === 'more'; }).map(function (l) { return l.id; });
  const REDUCERS = METALS.concat(['C', 'CO', 'H2']);
  const OXIDES = METALS.concat(['CuO', 'Fe3O4', 'Fe2O3']);

  const api = { D: D, R: R, K0: K0, BY: BY, g: g, span: span, crossings: crossings, zero: zero, eqAt: eqAt, fmtLine: fmtLine,
    balance: balance, reduce: reduce, carbonStart: carbonStart, potential: potential, parse: parse,
    REDUCERS: REDUCERS, OXIDES: OXIDES };
  if (typeof document === 'undefined') { if (typeof module === 'object') module.exports = api; return; }

  /* ================= the page ================= */
  const root = document.documentElement;
  document.querySelector('.theme-toggle').addEventListener('click', function () {
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('m4-theme', next); } catch (e) { /* ignore */ }
  });

  const C = function (T) { return T - K0; };
  const round5 = function (T) { return Math.round(C(T) / 5) * 5; };
  const LABEL = { Fe: 'FeO', 'C-CO': 'C → CO', 'C-CO2': 'C → CO₂', CO: 'CO → CO₂', H2: 'H₂ → H₂O', CuO: 'Cu₂O → CuO', Fe3O4: 'FeO → Fe₃O₄', Fe2O3: 'Fe₃O₄ → Fe₂O₃' };
  const label = function (id) { return LABEL[id] || BY[id].ox[1]; };
  const nameOf = function (id) {
    const l = BY[id];
    if (l.grp === 'higher') return l.name;
    return l.grp === 'gas' || id === 'C' ? l.sym + ' (' + l.name + ')' : l.sym + ' (' + l.name + ', ' + l.ox[1] + ')';
  };
  // numbers: plain below 1000, otherwise a × 10ⁿ
  const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
  const sup = function (n) { return String(n).split('').map(function (c) { return SUP[c]; }).join(''); };
  function num(x) {
    if (!isFinite(x)) return x > 0 ? 'more than 10³⁰⁰' : '0';
    if (x >= 0.01 && x < 1000) return x >= 10 ? x.toFixed(0) : x >= 1 ? x.toFixed(1) : x.toFixed(2);
    let e = Math.floor(Math.log10(x)), m = x / Math.pow(10, e);
    if (+m.toFixed(1) >= 10) { m /= 10; e += 1; }
    return (m.toFixed(1) === '1.0' ? '' : m.toFixed(1) + ' × ') + '10' + sup(e);
  }
  const pow10 = function (lg) { return '10' + sup(Math.round(lg)); };
  const kj = function (x) { return (x < 0 ? '−' : '+') + Math.abs(x).toFixed(0) + ' kJ'; };

  /* ---------- the chart ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  function el(tag, attrs, parent, text) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) if (attrs[k] != null) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  }
  const svg = document.getElementById('el-main');
  const box = { l: 70, r: 800, t: 18, b: 640 };
  const dom = { x0: 0, x1: 2200, y0: -1300, y1: 100 };            // °C, kJ per mol O2
  const X = function (Tc) { return box.l + (Tc - dom.x0) * (box.r - box.l) / (dom.x1 - dom.x0); };
  const Y = function (G) { return box.b - (G - dom.y0) * (box.b - box.t) / (dom.y1 - dom.y0); };
  const invX = function (px) { return dom.x0 + (px - box.l) * (dom.x1 - dom.x0) / (box.r - box.l); };
  const invY = function (py) { return dom.y0 + (box.b - py) * (dom.y1 - dom.y0) / (box.b - box.t); };
  const path = function (id) { return BY[id].pts.map(function (p) { return X(C(p[0])).toFixed(1) + ',' + Y(p[1]).toFixed(1); }).join(' '); };

  const show = { more: false, higher: false, po2: false };
  let calc = null;   // last calculator result, drawn on the chart
  let lit = null;    // line lit from a table row
  const visible = function (id) {
    const grp = BY[id].grp;
    return grp === 'main' || grp === 'gas' || (grp === 'more' && show.more) || (grp === 'higher' && show.higher) ||
      (calc && (id === calc.a || id === calc.b));
  };

  function render() {
    svg.replaceChildren();
    el('rect', { x: box.l, y: box.t, width: box.r - box.l, height: box.b - box.t }, el('clipPath', { id: 'el-clip' }, el('defs', {}, svg)));
    const clip = { 'clip-path': 'url(#el-clip)' };
    const grid = el('g', clip, svg);
    for (let G = dom.y0; G <= dom.y1; G += 100) el('line', { x1: box.l, x2: box.r, y1: Y(G), y2: Y(G), class: G === 0 ? 'zero' : 'grid' }, grid);
    for (let T = 200; T < dom.x1; T += 200) el('line', { x1: X(T), x2: X(T), y1: box.t, y2: box.b, class: 'grid' }, grid);

    // lines of equal oxygen pressure: ΔG = RT ln pO2, all fanning out from 0 K
    if (show.po2) {
      const g2 = el('g', { class: 'po2' }, svg);
      const gc = el('g', clip, g2);
      [0, -2, -4, -6, -8, -10, -12, -14, -16, -18, -20, -22, -24, -26, -28, -30, -34, -38, -42, -50, -60, -80].forEach(function (lg) {
        const G = function (Tc) { return R * (Tc + K0) * lg * Math.LN10; };
        el('line', { x1: X(dom.x0), y1: Y(G(dom.x0)), x2: X(dom.x1), y2: Y(G(dom.x1)), class: 'po2-ln' }, gc);
        const Gend = G(dom.x1);
        if (Gend >= dom.y0) el('text', { x: box.r - 3, y: Y(Gend) - 3, 'text-anchor': 'end', class: 'po2-t halo' }, g2, pow10(lg));
        else { const Tc = dom.y0 / (R * lg * Math.LN10) - K0; if (Tc > 150) el('text', { x: X(Tc), y: box.b - 4, 'text-anchor': 'middle', class: 'po2-t halo' }, g2, pow10(lg)); }
      });
    }

    // where the calculator says the reaction runs: shade between the two lines
    const plot = el('g', clip, svg);
    if (calc && !calc.none) {
      calc.spans.forEach(function (s) {
        const up = [], dn = [], Ts = [];
        for (let T = s[0]; T < s[1]; T += 10) Ts.push(T);
        Ts.concat([s[1]]).forEach(function (T) {
          up.push(X(C(T)).toFixed(1) + ',' + Y(g(calc.a, T)).toFixed(1));
          dn.unshift(X(C(T)).toFixed(1) + ',' + Y(g(calc.b, T)).toFixed(1));
        });
        el('polygon', { points: up.concat(dn).join(' '), class: s[2] ? 'gap-yes' : 'gap-no' }, plot);
      });
    }

    D.lines.forEach(function (l) {
      if (!visible(l.id)) return;
      const cls = ['ln', 'ln-' + l.grp, calc && l.id === calc.a ? 'is-red' : '', calc && l.id === calc.b ? 'is-ox' : '', lit === l.id ? 'on' : ''];
      el('polyline', { points: path(l.id), class: cls.join(' '), 'data-id': l.id }, plot);
    });

    // phase-change marks on the visible lines
    const mk = el('g', clip, svg);
    D.lines.forEach(function (l) {
      if (!visible(l.id)) return;
      l.marks.forEach(function (m) {
        const x = X(C(m[0])), y = Y(g(l.id, m[0]));
        const t = m[1] === 'm' ? el('rect', { x: x - 6, y: y - 6, width: 12, height: 12, class: 'mk' }, mk) : el('circle', { cx: x, cy: y, r: 6.5, class: 'mk' }, mk);
        el('title', {}, t, (m[1] === 'm' ? BY[l.id].ox[1] + ' melts' : l.sym + (m[1] === 'B' ? ' boils' : ' melts')) + ' at ' + Math.round(C(m[0])) + ' °C');
        el('text', { x: x, y: y + 3.5, 'text-anchor': 'middle', class: 'mk-t' }, mk, m[1] === 'B' ? 'B' : 'M');
      });
    });

    // labels at the end of each line, nudged apart so they don't overlap
    const labs = [];
    D.lines.forEach(function (l) {
      if (!visible(l.id) || l.grp === 'calc') return;
      const e = l.pts[l.pts.length - 1], Tc = Math.min(C(e[0]), dom.x1);
      const out = C(e[0]) >= dom.x1 - 1;
      labs.push({ id: l.id, x: out ? box.r + 6 : X(Tc) + 5, y: Math.min(Math.max(Y(g(l.id, Tc + K0)) + 4, box.t + 10), box.b - 2), out: out });
    });
    [true, false].forEach(function (out) {
      const set = labs.filter(function (a) { return a.out === out; }).sort(function (a, b) { return a.y - b.y; });
      for (let i = 1; i < set.length; i++) {
        for (let j = i - 1; j >= 0; j--) {
          if (Math.abs(set[j].x - set[i].x) < 70 && set[i].y - set[j].y < 13) { set[i].y = set[j].y + 13; }
        }
      }
    });
    const lg = el('g', {}, svg);
    labs.forEach(function (a) {
      const cls = ['ll', 'll-' + BY[a.id].grp, calc && a.id === calc.a ? 'is-red' : '', calc && a.id === calc.b ? 'is-ox' : '', lit === a.id ? 'on' : ''];
      el('text', { x: a.x, y: a.y, class: cls.join(' ') + ' halo', 'data-id': a.id }, lg, label(a.id));
    });

    // the calculator's crossing points and chosen temperature
    if (calc && !calc.none) {
      calc.cross.forEach(function (T) {
        const x = X(C(T)), y = Y(g(calc.a, T));
        el('circle', { cx: x, cy: y, r: 6, class: 'x-pt' }, svg);
        el('text', { x: x, y: y - 11, 'text-anchor': 'middle', class: 'x-t halo' }, svg, '≈ ' + round5(T) + ' °C');
      });
      if (calc.at) el('line', { x1: X(C(calc.at.T)), x2: X(C(calc.at.T)), y1: box.t, y2: box.b, class: 't-ln' }, svg);
    }

    // axes
    const ax = el('g', {}, svg);
    el('rect', { x: box.l, y: box.t, width: box.r - box.l, height: box.b - box.t, class: 'plotframe' }, ax);
    for (let T = 0; T <= dom.x1; T += 200) {
      el('line', { x1: X(T), x2: X(T), y1: box.b, y2: box.b + 5, class: 'axis' }, ax);
      el('text', { x: X(T), y: box.b + 18, 'text-anchor': 'middle', class: 'tick' }, ax, String(T));
    }
    for (let G = dom.y0; G <= dom.y1; G += 100) {
      el('line', { x1: box.l - 5, x2: box.l, y1: Y(G), y2: Y(G), class: 'axis' }, ax);
      el('text', { x: box.l - 8, y: Y(G) + 4, 'text-anchor': 'end', class: 'tick' + (G === 0 ? ' key' : '') }, ax, G < 0 ? '−' + -G : String(G));
    }
    el('text', { x: (box.l + box.r) / 2, y: box.b + 38, 'text-anchor': 'middle', class: 'axt' }, ax, 'Temperature (°C)');
    el('text', { x: 18, y: (box.t + box.b) / 2, 'text-anchor': 'middle', transform: 'rotate(-90 18 ' + (box.t + box.b) / 2 + ')', class: 'axt' }, ax, 'ΔG° (kJ per mol O₂)');
    el('text', { x: X(1100), y: Y(0) - 6, 'text-anchor': 'middle', class: 'xs mute halo' }, ax, 'ΔG° = 0: above this line the oxide breaks down in 1 bar O₂');
    el('text', { x: X(40), y: Y(-1270), class: 'xs mute halo' }, ax, 'lower line = more stable oxide');
    if (hover) drawHover();
  }

  /* ---------- hover readout ---------- */
  const read = document.querySelector('.el-read'), readDefault = read.innerHTML;
  let hover = null;
  const hoverG = el('g', { class: 'hov' });
  function drawHover() {
    hoverG.replaceChildren();
    svg.appendChild(hoverG);
    el('line', { x1: X(hover.Tc), x2: X(hover.Tc), y1: box.t, y2: box.b, class: 'hov-ln' }, hoverG);
    if (hover.id) el('circle', { cx: X(hover.Tc), cy: Y(hover.G), r: 4.5, class: 'hov-pt' }, hoverG);
  }
  function nearest(Tc, Gc) {
    let best = null, bd = 16;
    D.lines.forEach(function (l) {
      if (!visible(l.id) || l.grp === 'calc') return;
      const G = g(l.id, Tc + K0);
      if (G == null) return;
      const d = Math.abs(Y(G) - Y(Gc));
      if (d < bd) { bd = d; best = { id: l.id, G: G }; }
    });
    return best;
  }
  function onMove(e) {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    const Tc = invX(p.x), Gc = invY(p.y);
    if (Tc < dom.x0 || Tc > dom.x1 || Gc < dom.y0 || Gc > dom.y1) { onLeave(); return; }
    const n = nearest(Tc, Gc), T = Tc + K0;
    hover = { Tc: Tc, G: n ? n.G : Gc, id: n && n.id };
    const pot = potential(hover.G, T);
    const head = '<b>' + Math.round(Tc) + ' °C</b> (' + Math.round(T) + ' K) · ';
    const what = n ? '<b>' + fmtLine(n.id, T) + '</b>: ΔG° = ' + kj(n.G) + ' per mol O₂. In equilibrium with it: '
      : 'ΔG = ' + kj(Gc) + ' per mol O₂ here, which means ';
    read.innerHTML = head + what + 'p<sub>O₂</sub> = ' + pow10(pot.logp) + ' bar, H₂/H₂O = ' + num(pot.h2) + ', CO/CO₂ = ' + num(pot.co) +
      (n ? '' : (lastType === 'touch' ? '. Tap a line to read it.' : '. Move onto a line to read it.'));
    svg.style.cursor = n ? 'pointer' : 'crosshair';
    drawHover();
  }
  function onLeave() { hover = null; hoverG.remove(); read.innerHTML = readDefault; }
  let lastType = 'mouse', armed = null;
  svg.addEventListener('pointerdown', function (e) { lastType = e.pointerType; });
  svg.addEventListener('pointermove', function (e) { if (e.pointerType !== 'touch') onMove(e); });
  svg.addEventListener('pointerleave', function (e) { if (e.pointerType !== 'touch') onLeave(); });
  // clicking a line puts it in the calculator as the oxide to reduce (a gas line goes in as the reducer)
  svg.addEventListener('click', function (e) {
    if (lastType === 'touch') {
      // no hover on touch: the first tap reads the chart, a second tap on the same line tests it
      onMove(e);
      const id = hover && hover.id, again = id && id === armed;
      armed = id;
      if (!again) return;
      armed = null;
    }
    if (!hover || !hover.id) return;
    const id = hover.id === 'C-CO' || hover.id === 'C-CO2' ? 'C' : hover.id;
    if (REDUCERS.indexOf(id) > -1 && OXIDES.indexOf(id) < 0) inRed.value = nameOf(id);
    else inOx.value = nameOf(id);
    runCalc(true);
    document.getElementById('h-calc').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  });

  /* ---------- chart controls ---------- */
  document.querySelectorAll('[data-show]').forEach(function (b) {
    b.addEventListener('click', function () {
      const k = b.getAttribute('data-show');
      show[k] = !show[k];
      b.setAttribute('aria-pressed', String(show[k]));
      render();
    });
  });

  /* ---------- the calculator ---------- */
  const inRed = document.getElementById('el-red'), inOx = document.getElementById('el-ox');
  const tR = document.getElementById('el-t'), tN = document.getElementById('el-tn');
  const verdict = document.querySelector('.el-verdict'), outList = document.querySelector('.el-out');
  function fillList(id, ids) {
    const dl = document.getElementById(id);
    ids.forEach(function (x) { const o = document.createElement('option'); o.value = nameOf(x); dl.appendChild(o); });
  }
  fillList('el-reds', REDUCERS);
  fillList('el-oxs', OXIDES);

  function explainParse(p, what) {
    if (p.error === 'ambiguous') return 'Which one for the ' + what + ': ' + p.ids.map(nameOf).join(' or ') + '?';
    if (p.error === 'empty') return 'Type a ' + what + '.';
    return 'No data for that ' + what + '. Pick one from the list (for example Al, C, H₂, Fe, Cr₂O₃).';
  }
  function li(html) { const x = document.createElement('li'); x.innerHTML = html; outList.appendChild(x); }

  function runCalc(resetT) {
    const pa = parse(inRed.value, REDUCERS), pb = parse(inOx.value, OXIDES);
    outList.replaceChildren();
    verdict.className = 'el-verdict';
    if (pa.error || pb.error) {
      calc = null;
      verdict.textContent = pa.error ? explainParse(pa, 'reducing agent') : explainParse(pb, 'oxide to reduce');
      render(); return;
    }
    const a = pa.id, b = pb.id;
    const sameEl = BY[a].sym === BY[b].sym || (a === 'Fe' && /^Fe/.test(b)) || (a === 'Cu' && b === 'CuO');
    if (a === b || sameEl) {
      calc = null; verdict.textContent = 'Pick two different elements: an element cannot reduce its own oxide.'; render(); return;
    }
    const whole = reduce(a, b);
    if (whole.none) { calc = null; verdict.textContent = 'The data for these two lines do not overlap in temperature.'; render(); return; }
    const lo = Math.round(C(whole.range[0])), hi = Math.round(C(whole.range[1]));
    tR.min = tN.min = lo; tR.max = tN.max = hi;
    if (resetT) {
      const x = whole.cross.length ? C(whole.cross[0]) + (whole.spans[whole.spans.length - 1][2] ? 100 : -100) : 1000;
      tR.value = tN.value = Math.round(Math.min(Math.max(x, lo), hi) / 5) * 5;
    }
    const Tc = Math.min(Math.max(+tN.value || lo, lo), hi);
    calc = reduce(a, b, Tc + K0);
    const at = calc.at, ra = BY[a], rb = BY[b];
    const who = (a === 'C' ? 'Carbon' : a === 'H2' ? 'Hydrogen' : a === 'CO' ? 'Carbon monoxide' : ra.name.charAt(0).toUpperCase() + ra.name.slice(1));
    const what = rb.grp === 'higher' ? rb.name.split(' → ')[0] + ' (to ' + rb.name.split(' → ')[1] + ')' : b === 'Fe' ? 'iron oxide' : rb.ox[1];
    const rng = ' (data for both run from ' + lo + ' to ' + hi + ' °C)';
    const yes = calc.spans.filter(function (s) { return s[2]; });
    let v;
    if (!yes.length && GAS[a]) v = 'Not with equal amounts of ' + GAS[a][0] + ' and ' + GAS[a][1] + ' (standard conditions), anywhere from ' + lo + ' to ' + hi + ' °C. ' + who + ' can still reduce ' + what + ' if the gas holds enough more ' + GAS[a][0] + ': see "Gas needed" below.';
    else if (!yes.length) v = 'No: ' + who.toLowerCase() + ' cannot reduce ' + what + ' anywhere from ' + lo + ' to ' + hi + ' °C under standard conditions.';
    else if (yes.length === calc.spans.length) v = 'Yes: ' + who.toLowerCase() + ' can reduce ' + what + ' at every temperature from ' + lo + ' to ' + hi + ' °C.';
    else v = 'Yes, ' + yes.map(function (s) {
      return s[0] <= whole.range[0] + 1e-6 ? 'below about ' + round5(s[1]) + ' °C' : s[1] >= whole.range[1] - 1e-6 ? 'above about ' + round5(s[0]) + ' °C' : 'from about ' + round5(s[0]) + ' to ' + round5(s[1]) + ' °C';
    }).join(' and ') + ': ' + who.toLowerCase() + ' can reduce ' + what + ' there' + (yes.length < calc.spans.length ? rng : '') + '.';
    verdict.textContent = v;
    verdict.classList.add(yes.length ? 'is-yes' : 'is-no');

    li('<span>At ' + Math.round(Tc) + ' °C</span><b>' + at.eq + '</b>');
    li('<span>ΔG° of this reaction</span><b>' + kj(at.dGeq) + '</b> (' + kj(at.dG) + ' per mol O₂: the gap between the two lines). ' +
      (at.dG < 0 ? 'Negative, so it can run.' : 'Positive, so it runs backwards: ' + rb.sym + ' would take the oxygen.'));
    li('<span>Equilibrium constant</span><b>K = ' + (Math.abs(at.logK) > 300 ? '10' + sup(Math.round(at.logK)) : num(Math.pow(10, at.logK))) + '</b>');
    if (at.ratio != null) {
      const gas = GAS[a];
      const share = at.ratio < 0.01 ? '' : at.ratio < 99 ? ' (at least ' + (100 * at.ratio / (1 + at.ratio)).toFixed(0) + ' % ' + gas[0] + ' in the ' + gas[0] + '–' + gas[1] + ' mix)'
        : ' (at most ' + num(1e6 / (1 + at.ratio)) + ' ppm ' + gas[1] + ' in the gas)';
      li('<span>Gas needed</span>' + gas[0] + '/' + gas[1] + ' above <b>' + num(at.ratio) + '</b>' + share +
        '. With less ' + gas[0] + ' than that, the gas oxidises ' + eqAt(b, at.T)[0][1] + ' instead of reducing ' + eqAt(b, at.T)[1][1] + '.');
    }
    if (at.pGas != null) {
      li('<span>' + at.gas + ' pressure</span>The reaction makes ' + at.gas + '. It runs while ' + at.gas + ' stays below <b>' + num(at.pGas) + ' bar</b>' +
        (at.pGas > 1 ? ', so it runs at normal pressure.' : ', so at 1 bar it does not: lower the gas pressure (vacuum) or go hotter.'));
      if (at.gas === 'CO') {
        const v = carbonStart(b, 0.01);
        if (v != null && (!whole.cross.length || v < whole.cross[whole.cross.length - 1] - 5)) li('<span>Under vacuum</span>With CO held at 0.01 bar, the start temperature drops to about <b>' + round5(v) + ' °C</b>.');
      }
    }
    const boil = ra.marks.filter(function (m) { return m[1] === 'B' && m[0] < at.T; })[0];
    if (boil) li('<span>Note</span>' + ra.sym + ' boils at ' + Math.round(C(boil[0])) + ' °C, so here it is a vapour at 1 bar.');
    const boilB = rb.grp !== 'higher' && rb.marks.filter(function (m) { return m[1] === 'B' && m[0] < at.T; })[0];
    if (boilB) li('<span>Note</span>' + rb.sym + ' boils at ' + Math.round(C(boilB[0])) + ' °C, so it comes off as vapour. The figures above take that vapour at 1 bar; carrying it away (lower pressure) helps the reduction further.');
    if (whole.cross.length) {
      const alt = BY[a].alt && BY[b].alt ? crossings(a, b, 'alt') : [];
      li('<span>Second source</span>' + (alt.length ? 'NASA\'s data (mostly Gurvich\'s evaluation) put this crossing at about <b>' + alt.map(round5).join(' and ') + ' °C</b>.'
        : 'NASA\'s data do not cover ' + (BY[a].alt ? rb : ra).ox[1] + '. This line is checked against laboratory measurements instead: see "How sure are these numbers?".'));
    }
    if ([a, b].indexOf('Fe') > -1) li('<span>Note</span>Iron\'s oxide in equilibrium with the metal is Fe₃O₄ below about ' + round5(BY.Fe.below[0]) + ' °C and wüstite above it. "FeO" stands for wüstite, really Fe₀.₉₅O.');
    if (b === 'Fe3O4') li('<span>Note</span>Wüstite is only stable above about ' + round5(BY.Fe.below[0]) + ' °C, so this step only exists there.');
    li('<span>Assumes</span>Pure metals and oxides, gases at 1 bar. Dissolved metals, oxides in a slag, and compounds such as carbides or silicates shift the real temperature.');
    render();
  }
  inRed.addEventListener('input', function () { runCalc(true); });
  inOx.addEventListener('input', function () { runCalc(true); });
  tR.addEventListener('input', function () { tN.value = tR.value; runCalc(false); });
  tN.addEventListener('change', function () { tR.value = tN.value; runCalc(false); });
  document.getElementById('el-swap').addEventListener('click', function () {
    const pa = parse(inRed.value, REDUCERS), pb = parse(inOx.value, OXIDES);
    if (pa.id && OXIDES.indexOf(pa.id) > -1 && pb.id && REDUCERS.indexOf(pb.id) > -1) {
      inRed.value = nameOf(pb.id); inOx.value = nameOf(pa.id); runCalc(true);
    } else verdict.textContent = 'These two cannot swap: C, CO and H₂ only work as reducers, and the higher oxides only as oxides.';
  });
  document.querySelectorAll('.el-presets button').forEach(function (btn) {
    btn.addEventListener('click', function () {
      inRed.value = nameOf(btn.getAttribute('data-red')); inOx.value = nameOf(btn.getAttribute('data-ox'));
      runCalc(true);
    });
  });

  /* ---------- numbers in the text come from the data, so text and chart always agree ---------- */
  document.querySelectorAll('[data-cross]').forEach(function (n) {
    const ab = n.getAttribute('data-cross').split(' ');
    n.textContent = round5(crossings(ab[0], ab[1])[0]);
  });
  document.querySelectorAll('[data-fe-w]').forEach(function (n) { n.textContent = n.getAttribute('data-fe-w') ? Math.round(C(BY.Fe.below[0])) : round5(BY.Fe.below[0]); });
  document.querySelectorAll('[data-zero]').forEach(function (n) { const z = n.getAttribute('data-zero').split(' '); n.textContent = round5(zero(z[0], z[1])); });
  document.querySelectorAll('[data-po2]').forEach(function (n) {
    const p = n.getAttribute('data-po2').split(' ');
    n.textContent = pow10(potential(g(p[0], +p[1] + K0), +p[1] + K0).logp);
  });
  document.querySelectorAll('[data-ratio]').forEach(function (n) {
    const p = n.getAttribute('data-ratio').split(' '), r = reduce(p[0], p[1], +p[2] + K0).at.ratio;
    n.textContent = p[3] === '%' ? (100 * r / (1 + r)).toFixed(0) : num(r);
  });

  /* ---------- tables built from the data ---------- */
  const rows = document.querySelector('.el-data tbody');
  D.lines.forEach(function (l) {
    if (l.grp === 'calc') return;
    const tr = document.createElement('tr');
    tr.tabIndex = 0; tr.setAttribute('data-hl', l.id);
    const T0 = l.pts[0][0];
    const name = l.below ? fmtLine(l.id, T0) + ' below ' + round5(l.below[0]) + ' °C, then ' + fmtLine(l.id, l.below[0] + 1) : fmtLine(l.id, T0);
    const cells = [name].concat([25, 500, 1000, 1500, 2000].map(function (Tc) {
      const G = g(l.id, Tc + K0); return G == null ? '–' : Math.round(G).toString().replace('-', '−');
    }), [l.src === 'J' ? 'JANAF' : 'USGS']);
    cells.forEach(function (c) { const td = document.createElement('td'); td.textContent = c; tr.appendChild(td); });
    rows.appendChild(tr);
  });
  const crows = document.querySelector('.el-chk tbody');
  const SRC = { N: 'NASA data', U: 'USGS Bulletin 2131', HS70: 'Huebner & Sato 1970, measured', MG79: 'Myers & Gunter 1979, measured',
    J08: 'Jacob et al. 2008, measured', IA89: 'Itoh & Azakami 1989, measured' };
  D.lines.forEach(function (l) {
    if (l.grp === 'calc') return;
    const tr = document.createElement('tr');
    tr.tabIndex = 0; tr.setAttribute('data-hl', l.id);
    const best = Math.min.apply(null, l.chk.map(function (c) { return c[1]; }));
    if (best > 5) tr.className = 'el-warn';
    const T0 = l.pts[0][0];
    [l.below ? fmtLine(l.id, T0) + ' / ' + fmtLine(l.id, l.below[0] + 1) : fmtLine(l.id, T0),
      l.chk.map(function (c) { return SRC[c[0]] + ': ' + (c[1] < 1 ? 'under 1' : Math.round(c[1])) + ' kJ (' + Math.round(C(c[2])) + '–' + Math.round(C(c[3])) + ' °C)'; }).join('; ')]
      .forEach(function (c) { const td = document.createElement('td'); td.textContent = c; tr.appendChild(td); });
    crows.appendChild(tr);
  });
  const mrows = document.querySelector('.el-marks tbody');
  const marks = [];
  D.lines.forEach(function (l) { l.marks.forEach(function (m) { marks.push([m[0], l, m[1]]); }); });
  marks.sort(function (x, y) { return x[0] - y[0]; }).forEach(function (m) {
    const tr = document.createElement('tr');
    tr.tabIndex = 0; tr.setAttribute('data-hl', m[1].id);
    const what = m[2] === 'm' ? m[1].ox[1] + ' (oxide) melts' : m[1].sym + ' (metal) ' + (m[2] === 'B' ? 'boils' : 'melts');
    const bend = m[2] === 'm' ? 'bends down a little' : m[2] === 'B' ? 'bends up sharply' : 'bends up a little';
    [Math.round(C(m[0])) + ' °C', what, bend].forEach(function (c) { const td = document.createElement('td'); td.textContent = c; tr.appendChild(td); });
    mrows.appendChild(tr);
  });

  // hovering a table row lights up its line (and shows a hidden one for a moment)
  document.querySelectorAll('[data-hl]').forEach(function (src) {
    const id = src.getAttribute('data-hl');
    const on = function () { lit = id; if (!visible(id)) { const k = BY[id].grp; show[k] = true; src._tmp = k; } render(); };
    const off = function () { lit = null; if (src._tmp) { show[src._tmp] = false; src._tmp = null; } render(); };
    src.addEventListener('mouseenter', on); src.addEventListener('focusin', on);
    src.addEventListener('mouseleave', off); src.addEventListener('focusout', off);
  });

  runCalc(true);
})();
