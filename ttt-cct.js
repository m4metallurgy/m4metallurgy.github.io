// TTT and CCT diagrams of three plain-carbon steels (0.45, 0.8 and 0.95 % C). The key values come from the
// sources listed on the page; the curve shapes between them are schematic. Draws both diagrams, follows an
// isothermal hold, a steady cooling or a quenched round bar, estimates hardness and tempering, plays the
// cooling, quizzes, and checks itself against the source numbers. No network calls.
(function () {
  'use strict';

  const root = document.documentElement;
  document.querySelector('.theme-toggle').addEventListener('click', function () {
    const next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    root.setAttribute('data-theme', next);
    try { localStorage.setItem('m4-theme', next); } catch (e) { /* ignore */ }
  });
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- key values (see "Where the numbers come from" on the page) ---------- */
  const A1 = 727, RT = 20, KM = 0.011; // KM: Koistinen–Marburger constant
  const T_STOP = 470; // continuous cooling: pearlite stops here, the rest waits for Ms (schematic)

  // eutectoid curves as [°C, log10 seconds]. TTT: 1 % start and 99 % finish, nose at 550 °C and 1 s.
  // CCT: moved down and right, drawn so that 35 °C/s just finishes pearlite and ~140 °C/s just misses it.
  const TTT_S = [[725, 4.6], [722, 3.4], [710, 2.1], [690, 1.3], [670, 0.9], [640, 0.5], [600, 0.18], [550, 0], [500, 0.15], [450, 0.45], [400, 0.85], [350, 1.25], [300, 1.7], [250, 2.15], [200, 2.6]];
  const TTT_F = [[725, 6], [722, 5], [710, 3.5], [690, 2.6], [670, 2.1], [640, 1.55], [600, 1.0], [550, 0.6], [500, 0.75], [470, 0.88], [450, 1.0], [400, 1.45], [350, 1.95], [300, 2.5], [250, 3.05], [200, 3.6]];
  const CCT_S = [[725, 5], [722, 3.8], [710, 2.6], [690, 1.75], [670, 1.3], [640, 0.85], [600, 0.5], [570, 0.33], [535, 0.26], [500, 0.36], [470, 0.48]];
  const CCT_F = [[725, 6.5], [722, 5.2], [710, 3.9], [690, 3.0], [670, 2.5], [640, 1.95], [600, 1.45], [570, 1.2], [535, 1.02], [500, 0.97], [470, 0.94]];

  // monotone cubic (Fritsch–Carlson) through the points: smooth, and no overshoot at the nose
  function mono(pts) {
    const p = pts.slice().sort(function (a, b) { return a[0] - b[0]; }), n = p.length;
    const xs = p.map(function (q) { return q[0]; }), ys = p.map(function (q) { return q[1]; }), d = [], m = [];
    for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
    m[0] = d[0];
    m[n - 1] = d[n - 2];
    for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
    for (let i = 0; i < n - 1; i++) {
      if (d[i] === 0) { m[i] = m[i + 1] = 0; continue; }
      const a = m[i] / d[i], b = m[i + 1] / d[i], s = a * a + b * b;
      if (s > 9) { const k = 3 / Math.sqrt(s); m[i] = k * a * d[i]; m[i + 1] = k * b * d[i]; }
    }
    return function (x) {
      if (x <= xs[0]) return ys[0];
      if (x >= xs[n - 1]) return ys[n - 1];
      let i = 0;
      while (x > xs[i + 1]) i++;
      const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
    };
  }
  // straight-line interpolation through [x, y] points, flat beyond the ends
  function lerp(pts, x) {
    if (x <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const a = pts[i - 1], b = pts[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); }
    return pts[pts.length - 1][1];
  }
  const clamp01 = function (v) { return Math.max(0, Math.min(1, v)); };
  const base = { sT: mono(TTT_S), fT: mono(TTT_F), sC: mono(CCT_S), fC: mono(CCT_F) };

  // the three steels. dl moves the eutectoid curves in log time (C-curves sit furthest right at the eutectoid);
  // pro = pro-eutectoid phase (a ferrite, c cementite) with its own start curve; ra = measured retained austenite.
  const STEELS = {
    c45: { id: 'c45', C: 0.45, like: '1045', T0: 840, Ms: 350, Ae: 804, aeName: 'A₃', pro: 'a', dl: -0.25, hM: 60, ra: 0.02, raText: 'little or no', merge: 560,
      proPts: [[803, 4.5], [800, 3.0], [790, 2.0], [775, 1.35], [760, 0.95], [745, 0.7], [727, 0.45], [700, 0.15], [660, -0.08], [620, -0.18], [580, -0.24], [560, -0.26]] },
    c80: { id: 'c80', C: 0.8, like: '1080', T0: 780, Ms: 220, Ae: A1, aeName: 'A₁', pro: null, dl: 0, hM: 65, ra: 0.08, raText: 'about 6–10 %' },
    c95: { id: 'c95', C: 0.95, like: '1095', T0: 820, Ms: 200, Ae: 784, aeName: 'A_cm', pro: 'c', dl: -0.1, hM: 65, ra: 0.13, raText: 'about 13 %', merge: 600,
      proPts: [[783, 4.5], [780, 3.0], [770, 1.9], [755, 1.3], [740, 0.95], [727, 0.75], [700, 0.45], [660, 0.22], [620, 0.1], [600, 0.06]] }
  };
  const sh = function (f, d) { return function (T) { return f(T) + d; }; };
  Object.keys(STEELS).forEach(function (key) {
    const s = STEELS[key];
    s.ps = sh(base.sT, s.dl); s.pf = sh(base.fT, s.dl); s.psc = sh(base.sC, s.dl); s.pfc = sh(base.fC, s.dl);
    if (s.pro) { s.proT = mono(s.proPts); s.proC = sh(s.proT, 0.4); }
    // TTT: first 1 % of any transformation, and 99 %
    s.S = function (T) {
      if (T >= A1) return s.pro ? s.proT(T) : Infinity;
      return s.pro && T > s.merge ? Math.min(s.proT(T), s.ps(T)) : s.ps(T);
    };
    s.F = function (T) { return T >= A1 ? (s.pro ? s.proT(T) + 1.3 : Infinity) : s.pf(T); };
    // CCT (below A1)
    s.Sc = function (T) { return s.pro && T > s.merge ? Math.min(s.proC(T), s.psc(T)) : s.psc(T); };
    s.Fc = s.pfc;
    // equilibrium amount of the pro-eutectoid phase at T (lever rule on the Fe–C diagram's GS and ES lines)
    s.eq = function (T) {
      if (s.pro === 'a') { const xg = 0.77 * (912 - T) / 185; return Math.max(0, (xg - s.C) / (xg - 0.022)); }
      if (s.pro === 'c') { const xg = 0.77 + (T - 727) * 1.34 / 421; return Math.max(0, (s.C - xg) / (6.67 - xg)); }
      return 0;
    };
    s.eqA1 = s.eq(A1);
    s.M50 = s.Ms - Math.log(2) / KM;
    s.fm = function (T) { return T >= s.Ms ? 0 : 1 - Math.exp(-KM * (s.Ms - T)); }; // Koistinen–Marburger
    // nose: where the first transformation starts soonest
    let best = 1e9;
    for (let T = 450; T <= 680; T += 1) if (s.S(T) < best) { best = s.S(T); s.noseT = T; s.noseLt = best; }
  });

  // fraction transformed after t seconds: an Avrami curve through the 1 % (lts) and 99 % (ltf) times
  function avrami(lts, ltf) {
    const ts = Math.pow(10, lts), tf = Math.pow(10, ltf);
    const n = Math.log(Math.log(0.01) / Math.log(0.99)) / Math.log(tf / ts);
    return { n: n, k: -Math.log(0.99) / Math.pow(ts, n) };
  }
  const fracAt = function (a, t) { return 1 - Math.exp(-a.k * Math.pow(t, a.n)); };
  const timeTo = function (a, y) { return Math.pow(-Math.log(1 - y) / a.k, 1 / a.n); };
  // the pro-eutectoid phase gets less of a head start the colder it forms; none at the nose (all pearlite)
  const proShare = function (s, T) { return T == null || !s.pro ? 0 : s.eqA1 * clamp01((T - 550) / (A1 - 550)); };

  /* ---------- hardness (rough estimates, see the page) ---------- */
  // HRC from HV: the ASTM E140 fit used by COMSOL; HV from HRC by bisection
  const hrcOf = function (hv) { return 31.49 + 7.96683e-2 * hv - 3.55432e-5 * hv * hv - 6.72816e3 / hv; };
  function hvOf(hrc) { let lo = 240, hi = 1100; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (hrcOf(m) < hrc) lo = m; else hi = m; } return (lo + hi) / 2; }
  const HB_P = [[550, 400], [650, 293], [700, 174]];  // pearlite: top of pearlitic steel, normalised 1080, annealed 1080
  const HRC_B = [[220, 55], [300, 50], [400, 45], [450, 42], [550, 38]]; // bainite: rough, by formation temperature
  const HV_FERRITE = 95, HV_CEM = 800, HV_GAMMA = 250, HV_SOFT = 200;
  function hvOfParts(s, o) {
    return o.a * HV_FERRITE + o.c * HV_CEM + o.p * 1.05 * lerp(HB_P, o.Tp) + o.b * hvOf(lerp(HRC_B, o.Tb)) + o.m * (o.mHV != null ? o.mHV : hvOf(s.hM)) + o.g * HV_GAMMA;
  }
  const fmtH = function (hv) { return hv >= 240 ? '≈ ' + Math.round(hrcOf(hv)) + ' HRC' : '≈ ' + Math.round(hv / 1.05 / 5) * 5 + ' HB'; };
  // tempering: Hollomon–Jaffe parameter P = T(20 + log t) / 1000, T in kelvin and t in hours
  const tparam = function (T, h) { return (T + 273) * (20 + Math.log10(h)) / 1000; };
  const P_LO = tparam(100, 1), P_HI = tparam(700, 1);
  // rough guide: martensite hardness falls in a straight line with P, from as quenched (100 °C, 1 h) to soft (700 °C, 1 h)
  const temperedHV = function (s, P) { const h0 = hvOf(s.hM); return h0 - (h0 - HV_SOFT) * clamp01((P - P_LO) / (P_HI - P_LO)); };

  /* ---------- what forms ---------- */
  const blank = function () { return { a: 0, c: 0, p: 0, b: 0, m: 0, g: 1, Tp: null, Tb: null }; };
  function pearlName(T) {
    if (T >= 680) return 'coarse pearlite';
    if (T >= 620) return 'medium pearlite';
    if (T >= 560) return 'fine pearlite';
    return 'very fine pearlite + upper bainite';
  }
  const bainName = function (T) { return T >= 400 ? 'upper bainite' : 'lower bainite'; };
  const productAt = function (T) { return T >= 540 ? pearlName(T) : bainName(T); };

  // isothermal hold at T for t seconds (after an instant quench from T0), before the final quench
  function hold(s, T, t) {
    const o = blank();
    if (T >= s.Ae) return o;
    if (T >= A1) { // only the pro-eutectoid phase can form here, up to its equilibrium amount
      const y = s.eq(T) * fracAt(avrami(s.proT(T), s.proT(T) + 1.3), t);
      o[s.pro] = y; o.g = 1 - y;
      return o;
    }
    if (T < s.Ms) { o.m = s.fm(T); o.g = 1 - o.m; return o; }
    const y = fracAt(avrami(s.S(T), s.F(T)), t), pro = Math.min(y, proShare(s, T));
    if (s.pro) o[s.pro] = pro;
    if (T >= 540) { o.p = y - pro; o.Tp = T; } else { o.b = y - pro; o.Tb = T; }
    o.g = 1 - y;
    return o;
  }
  // a continuous cooling path [[t, T], ...] read on the CCT diagram: transformation starts where the path
  // crosses the start curve and has gone the fraction phi of the way from start to finish line (log time)
  function cont(s, pts) {
    let Ts = null, Tp0 = null, Tp50 = null, X = 0, Tlast = s.T0;
    for (let i = 0; i < pts.length; i++) {
      const lt = Math.log10(pts[i][0]), T = pts[i][1];
      Tlast = T;
      if (T >= s.Ae) continue;
      if (T >= A1) { if (Ts == null && lt >= s.proC(T)) Ts = T; continue; }
      if (T < T_STOP) continue;
      const a = s.Sc(T), b = s.Fc(T), phi = (lt - a) / (b - a);
      if (phi >= 0 && Ts == null) Ts = T;
      if (phi > X) X = Math.min(1, phi);
      // the pearlite itself is graded by where it forms, read on the pearlite curves alone
      const pp = (lt - s.psc(T)) / (s.pfc(T) - s.psc(T));
      if (pp >= 0 && Tp0 == null) Tp0 = T;
      if (pp >= 0.5 && Tp50 == null) Tp50 = T;
    }
    const Tp = Tp50 != null ? Tp50 : Tp0 != null ? Tp0 : Ts;
    const o = blank(), pro = Math.min(X, proShare(s, Tp));
    if (s.pro) o[s.pro] = pro;
    o.p = X - pro;
    o.Tp = Tp != null ? Tp : 600;
    const rest = 1 - X;
    o.m = rest * s.fm(Tlast);
    o.g = rest - o.m;
    return { o: o, Ts: Ts, X: X };
  }
  // after the final quench to room temperature: whatever austenite is left becomes martensite
  // (its hardness s.hM is for quenched steel, which already includes the retained austenite)
  function quenched(o) { const q = Object.assign({}, o); q.m += q.g; q.g = 0; return q; }

  const pc = function (f) { f *= 100; return (f > 0 && f < 9.5 ? f.toFixed(1).replace(/\.0$/, '') : Math.round(f)) + ' %'; };
  function partsText(s, o, withG) {
    const out = [];
    if (o.a > 0.005) out.push([o.a, 'ferrite']);
    if (o.c > 0.005) out.push([o.c, 'cementite']);
    if (o.p > 0.005) out.push([o.p, pearlName(o.Tp)]);
    if (o.b > 0.005) out.push([o.b, bainName(o.Tb)]);
    if (o.m > 0.005) out.push([o.m, 'martensite']);
    if (withG && o.g > 0.005) out.push([o.g, 'austenite']);
    return out;
  }
  const joinParts = function (list) { return list.map(function (e) { return pc(e[0]) + ' ' + e[1]; }).join(' + '); };

  /* ---------- steady cooling and critical rates ---------- */
  function linPts(s, r) {
    const o = [];
    for (let lt = -2.5; lt <= 5.5; lt += 0.01) {
      const t = Math.pow(10, lt), T = s.T0 - r * t;
      o.push([t, T]);
      if (T <= RT) break;
    }
    return o;
  }
  function bisect(test) { // the rate where test flips from true (slower) to false (faster)
    let lo = 0.1, hi = 3000;
    for (let i = 0; i < 40; i++) { const m = Math.sqrt(lo * hi); if (test(m)) lo = m; else hi = m; }
    return Math.sqrt(lo * hi);
  }
  Object.keys(STEELS).forEach(function (key) {
    const s = STEELS[key];
    s.rFull = bisect(function (r) { return cont(s, linPts(s, r)).X >= 0.999; }); // fastest with no martensite
    s.rCrit = bisect(function (r) { return cont(s, linPts(s, r)).Ts != null; });  // above this, all martensite
  });

  /* ---------- a quenched round bar: 1-D radial heat flow ---------- */
  const ALPHA = 5e-6; // m²/s, thermal diffusivity of hot austenite (measured 4.3–5.4 mm²/s, 480–860 °C)
  const NODES = 24;
  // Grossmann H (per inch) = h / 2k, so the Biot number is H × diameter and only the diffusivity sets the time scale.
  // Finite volumes across the radius, implicit (backward Euler) steps of 2 % of the elapsed time.
  // shortcut: constant H and diffusivity, no latent heat, a long bar (no end cooling); fine for comparing sizes and quenchants
  function coolBar(s, dMM, Hin, Tq) {
    const R = dMM / 2000, dr = R / NODES, H = Hin * 39.37, N = NODES;
    const C = [], G = [];
    for (let i = 0; i < N; i++) { C.push((i + 0.5) * dr * dr); G.push(i < N - 1 ? ALPHA * (i + 1) : 0); }
    const Gs = 2 * ALPHA * R * H / (1 + H * dr);
    let T = new Array(N).fill(s.T0), t = 0;
    const hist = [[0, T.slice()]];
    const a = new Array(N), b = new Array(N), c = new Array(N), d = new Array(N);
    while (t < 2e5 && T[0] > Tq + 15) {
      const dt = Math.max(2e-3, 0.02 * t);
      for (let i = 0; i < N; i++) {
        const gl = i > 0 ? G[i - 1] : 0, gr = G[i], cap = C[i] / dt;
        a[i] = -gl; c[i] = -gr; b[i] = cap + gl + gr; d[i] = cap * T[i];
        if (i === N - 1) { b[i] += Gs; d[i] += Gs * Tq; }
      }
      for (let i = 1; i < N; i++) { const w = a[i] / b[i - 1]; b[i] -= w * c[i - 1]; d[i] -= w * d[i - 1]; } // Thomas algorithm
      const nT = new Array(N);
      nT[N - 1] = d[N - 1] / b[N - 1];
      for (let i = N - 2; i >= 0; i--) nT[i] = (d[i] - c[i] * nT[i + 1]) / b[i];
      T = nT; t += dt;
      hist.push([t, T.slice()]);
    }
    const nodes = [];
    for (let i = 0; i < N; i++) {
      const pts = hist.slice(1).map(function (h) { return [h[0], h[1][i]]; });
      let rate = null;
      for (let j = 1; j < pts.length; j++) if (pts[j][1] <= 700 && pts[j - 1][1] > 700) { rate = (pts[j - 1][1] - pts[j][1]) / (pts[j][0] - pts[j - 1][0]); break; }
      const r = cont(s, pts), q = quenched(r.o);
      nodes.push({ r: (i + 0.5) / N, pts: pts, rate: rate, o: q, hv: hvOfParts(s, q) });
    }
    return nodes;
  }

  /* ---------- formatting ---------- */
  function fmtT(sec) {
    if (sec < 1) return sec.toFixed(2) + ' s';
    if (sec < 60) return (sec < 10 ? sec.toFixed(1) : Math.round(sec)) + ' s';
    if (sec < 3600) return (sec / 60).toFixed(sec < 600 ? 1 : 0) + ' min';
    if (sec < 86400) return (sec / 3600).toFixed(1) + ' h';
    return (sec / 86400).toFixed(1) + ' days';
  }
  const fmtR = function (r) { return r < 1 ? r.toFixed(2) : r < 10 ? r.toFixed(1) : String(Math.round(r)); };
  const round2 = function (v) { const p = Math.pow(10, Math.floor(Math.log10(v)) - 1); return Math.round(v / p) * p; };

  /* ---------- microstructure sketches ---------- */
  const NS = 'http://www.w3.org/2000/svg';
  function el(tag, attrs, parent, text) {
    const n = document.createElementNS(NS, tag);
    for (const k in attrs) if (attrs[k] != null) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    if (parent) parent.appendChild(n);
    return n;
  }
  // grains: a fixed Voronoi map of a 96 × 96 field
  const SK = 96, SEEDS = [[18, 20], [52, 12], [84, 26], [30, 50], [66, 42], [92, 66], [12, 82], [44, 80], [76, 88], [56, 62]];
  function clipPoly(poly, ka, kb, kc) { // keep ka·x + kb·y <= kc
    const out = [];
    for (let i = 0; i < poly.length; i++) {
      const p = poly[i], q = poly[(i + 1) % poly.length], fp = ka * p[0] + kb * p[1] - kc, fq = ka * q[0] + kb * q[1] - kc;
      if (fp <= 0) out.push(p);
      if ((fp < 0) !== (fq < 0) && fp !== fq) { const u = fp / (fp - fq); out.push([p[0] + u * (q[0] - p[0]), p[1] + u * (q[1] - p[1])]); }
    }
    return out;
  }
  const GRAINS = SEEDS.map(function (sd, i) {
    let poly = [[0, 0], [SK, 0], [SK, SK], [0, SK]];
    SEEDS.forEach(function (o, j) { if (j !== i) poly = clipPoly(poly, o[0] - sd[0], o[1] - sd[1], (o[0] * o[0] + o[1] * o[1] - sd[0] * sd[0] - sd[1] * sd[1]) / 2); });
    let area = 0;
    for (let k = 0; k < poly.length; k++) { const p = poly[k], q = poly[(k + 1) % poly.length]; area += p[0] * q[1] - q[0] * p[1]; }
    return { pts: poly.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '), area: Math.abs(area) / 2, ang: (i * 37) % 180 };
  });
  const GRAIN_ORDER = [9, 0, 5, 7, 2, 4, 1, 8, 3, 6];
  const TOTAL_AREA = SK * SK;
  // patterns live in one hidden <svg>, made on first use
  const patDefs = el('defs', {}, el('svg', { width: 0, height: 0, 'aria-hidden': 'true', class: 'tt-defs' }, document.body));
  const BG = '#dceaf7', INK = '#7a8494', MART = '#f2d6de', GAMMA = '#f6d66b', FERRITE = '#dceaf7'; // as on the Fe–C page
  function pat(kind, ang) {
    const id = 'tt-' + kind + '-' + ang;
    if (document.getElementById(id)) return 'url(#' + id + ')';
    const sp = { pc: 8, pm: 5, pf: 3.4, pv: 2.4 }[kind];
    if (sp) {
      const p = el('pattern', { id: id, width: sp, height: sp, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(' + ang + ')' }, patDefs);
      el('rect', { width: sp, height: sp, fill: BG }, p);
      el('rect', { width: Math.max(0.9, sp * 0.28), height: sp, fill: INK }, p);
    } else if (kind === 'ub') { // feathery sheaves: laths with carbide films between them
      const p = el('pattern', { id: id, width: 6, height: 10, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(' + ang + ')' }, patDefs);
      el('rect', { width: 6, height: 10, fill: BG }, p);
      el('rect', { x: 0, y: 1, width: 1, height: 3, fill: INK }, p);
      el('rect', { x: 0, y: 6, width: 1, height: 2.5, fill: INK }, p);
    } else if (kind === 'lb') { // plates with fine carbides inside, at an angle
      const p = el('pattern', { id: id, width: 12, height: 12, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(' + ang + ')' }, patDefs);
      el('rect', { width: 12, height: 12, fill: BG }, p);
      el('path', { d: 'M0,0V12M6,0V12', stroke: '#9aa6b4', 'stroke-width': 0.8 }, p);
      el('path', { d: 'M1.5,2l2,1.2M1.5,7l2,1.2M7.5,4.5l2,1.2M7.5,9.5l2,1.2', stroke: INK, 'stroke-width': 1 }, p);
    } else if (kind === 'ml' || kind === 'mp') { // martensite: lath packets, or crossing lens-shaped plates
      const p = el('pattern', { id: id, width: 24, height: 24, patternUnits: 'userSpaceOnUse', patternTransform: 'rotate(' + ang + ')' }, patDefs);
      el('rect', { width: 24, height: 24, fill: MART }, p);
      const d = kind === 'ml' ? 'M0,3H24M0,7H24M0,11H24M0,15H24M0,19H24M0,23H24'
        : 'M1,4Q8,1 15,7M3,20Q10,12 22,13M12,2Q15,10 13,22M17,16Q21,19 23,24M2,12Q5,15 9,22';
      el('path', { d: d, stroke: '#5c4a52', 'stroke-width': kind === 'ml' ? 0.7 : 1.1, fill: 'none' }, p);
    }
    return 'url(#' + id + ')';
  }
  function fillFor(kind, o, s, ang) {
    if (kind === 'a') return FERRITE;
    if (kind === 'g') return GAMMA;
    if (kind === 'p') return pat(o.Tp >= 680 ? 'pc' : o.Tp >= 620 ? 'pm' : o.Tp >= 560 ? 'pf' : 'pv', ang);
    if (kind === 'b') return pat(o.Tb >= 400 ? 'ub' : 'lb', ang);
    return pat(s.C < 0.6 ? 'ml' : 'mp', ang);
  }
  function sketch(s, o, caption) {
    const fig = document.createElement('figure');
    fig.className = 'fc-micfig';
    const g = el('svg', { viewBox: '0 0 96 96', class: 'fc-mic', 'aria-hidden': 'true' }, fig);
    // hand out grains in a fixed order until each constituent has roughly its share of the area
    const want = [['a', o.a], ['p', o.p], ['b', o.b], ['m', o.m], ['g', o.g]].filter(function (e) { return e[1] > 0.02; });
    const tot = want.reduce(function (sum, e) { return sum + e[1]; }, 0) || 1;
    let k = 0, acc = 0, lim = want.length ? want[0][1] / tot : 1;
    GRAIN_ORDER.forEach(function (gi) {
      const gr = GRAINS[gi];
      while (k < want.length - 1 && acc + gr.area / 2 > lim * TOTAL_AREA) { k++; lim += want[k][1] / tot; }
      acc += gr.area;
      el('polygon', { points: gr.pts, fill: want.length ? fillFor(want[k][0], o, s, gr.ang) : GAMMA, stroke: o.c > 0.005 ? INK : '#2b2622', 'stroke-width': o.c > 0.005 ? 2.6 : 0.8 }, g);
    });
    el('path', { d: 'M0,0H96V96H0ZM48,4a44,44 0 1,0 0.01,0Z', 'fill-rule': 'evenodd', class: 'mic-mask' }, g);
    el('circle', { cx: 48, cy: 48, r: 44, class: 'mic-ring' }, g);
    const cap = document.createElement('figcaption');
    cap.textContent = caption;
    fig.appendChild(cap);
    return fig;
  }

  /* ---------- the diagram ---------- */
  const svg = document.getElementById('tt-main');
  const box = { l: 70, r: 872, t: 34, b: 566 };
  const L0 = -1, L1 = 5, TMAX = 900;
  const X = function (lt) { return box.l + (lt - L0) * (box.r - box.l) / (L1 - L0); };
  const Y = function (T) { return box.b - T * (box.b - box.t) / TMAX; };
  const invL = function (px) { return L0 + (px - box.l) * (L1 - L0) / (box.r - box.l); };
  const invT = function (py) { return (box.b - py) * TMAX / (box.b - box.t); };
  const P = function (pts) { return pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '); };
  function along(f, hi, lo) { const o = []; for (let T = hi; T >= lo - 1e-9; T -= 1) o.push([X(Math.max(L0 - 0.2, Math.min(L1 + 0.2, f(T)))), Y(T)]); return o; }
  const tPts = function (pts) { return pts.map(function (q) { return [X(Math.max(L0 - 0.3, Math.log10(q[0]))), Y(Math.max(-40, q[1]))]; }); };

  const st = { steel: 'c80', mode: 'ttt', T: 600, lt: 1, lr: 1, bar: null, barOn: true };
  const steel = function () { return STEELS[st.steel]; };
  const play = { on: false, lt: null, T: null };
  const quiz = { on: false, mark: null };

  function text(x, y, s, cls, anchor, parent) { return el('text', { x: x, y: y, 'text-anchor': anchor || 'middle', class: (cls || '') + ' halo' }, parent, s); }

  function render() {
    const s = steel(), cct = st.mode === 'cct';
    svg.replaceChildren();
    el('rect', { x: box.l, y: box.t, width: box.r - box.l, height: box.b - box.t }, el('clipPath', { id: 'tt-clip' }, el('defs', {}, svg)));
    const clip = { 'clip-path': 'url(#tt-clip)' };
    const g = el('g', clip, svg);
    const S = cct ? s.Sc : s.S, F = cct ? s.Fc : s.F, low = cct ? T_STOP : s.Ms;
    const right = X(L1) + 10, top = A1 - 1;

    for (let d = L0; d < L1; d++) for (let k = 2; k < 10; k++) el('line', { x1: X(d + Math.log10(k)), x2: X(d + Math.log10(k)), y1: box.t, y2: box.b, class: 'minor' }, g);
    for (let d = L0 + 1; d < L1; d++) el('line', { x1: X(d), x2: X(d), y1: box.t, y2: box.b, class: 'grid' }, g);
    for (let T = 100; T < TMAX; T += 100) el('line', { x1: box.l, x2: box.r, y1: Y(T), y2: Y(T), class: 'grid' }, g);

    // fields
    el('rect', { x: box.l, y: Y(TMAX), width: box.r - box.l, height: Y(s.Ae) - Y(TMAX), class: 'z z-gs' }, g);
    if (s.pro) el('rect', { x: box.l, y: Y(s.Ae), width: box.r - box.l, height: Y(A1) - Y(s.Ae), class: 'z z-gu' }, g);
    const sp = along(S, top, low), fp = along(F, top, low);
    el('polygon', { points: P([[box.l, Y(A1)], [sp[0][0], Y(A1)]].concat(sp, [[box.l, Y(low)]])), class: 'z z-gu' }, g);
    el('polygon', { points: P(sp.concat(fp.slice().reverse())), class: 'z z-tr' }, g);
    if (cct) {
      el('polygon', { points: P(fp.concat([[right, Y(T_STOP)], [right, Y(A1)]])), class: 'z z-p' }, g);
      el('rect', { x: box.l, y: Y(T_STOP), width: box.r - box.l, height: Y(s.Ms) - Y(T_STOP), class: 'z z-gu' }, g);
    } else {
      const f1 = along(F, top, 540), f2 = along(F, 540, s.Ms);
      el('polygon', { points: P(f1.concat([[right, Y(540)], [right, Y(A1)]])), class: 'z z-p' }, g);
      el('polygon', { points: P(f2.concat([[right, Y(s.Ms)], [right, Y(540)]])), class: 'z z-b' }, g);
    }
    el('rect', { x: box.l, y: Y(s.Ms), width: box.r - box.l, height: box.b - Y(s.Ms), class: 'z z-m' }, g);

    // lines
    if (cct) {
      el('polyline', { points: P(along(s.S, top, s.Ms)), class: 'tt-ghost' }, g);
      el('polyline', { points: P(along(s.F, top, s.Ms)), class: 'tt-ghost' }, g);
      el('line', { x1: X(s.Sc(T_STOP)), x2: X(s.Fc(T_STOP)), y1: Y(T_STOP), y2: Y(T_STOP), class: 'tt-stop' }, g);
      [s.rFull, s.rCrit].forEach(function (r) { el('polyline', { points: P(tPts(linPts(s, r))), class: 'tt-ref' }, g); });
    } else {
      const a50 = []; for (let T = top; T >= s.Ms; T -= 1) a50.push([X(Math.log10(timeTo(avrami(S(T), F(T)), 0.5))), Y(T)]);
      el('polyline', { points: P(a50), class: 'tt-50' }, g);
    }
    if (s.pro) {
      const pf = cct ? s.proC : s.proT;
      el('polyline', { points: P(along(pf, s.Ae - 1, A1)), class: 'tt-s' }, g);
      el('line', { x1: box.l, x2: box.r, y1: Y(s.Ae), y2: Y(s.Ae), class: 'tt-a1' }, g);
    }
    el('polyline', { points: P(sp), class: 'tt-s' }, g);
    el('polyline', { points: P(fp), class: 'tt-f' }, g);
    el('line', { x1: box.l, x2: box.r, y1: Y(A1), y2: Y(A1), class: 'tt-a1' }, g);
    el('line', { x1: box.l, x2: box.r, y1: Y(s.Ms), y2: Y(s.Ms), class: 'tt-ms' }, g);
    el('line', { x1: box.l, x2: box.r, y1: Y(s.M50), y2: Y(s.M50), class: 'tt-m50' }, g);

    // labels (hidden while a quiz question is open)
    const lab = el('g', Object.assign({ class: 'labels' }, clip), svg);
    text(X(2), Y(Math.max(s.Ae, A1) + 40), 'Austenite (stable above ' + (s.pro ? s.aeName.replace('_cm', 'cm') : 'A₁') + ')', 'big', 'middle', lab);
    text(box.r - 6, Y(A1) - 6, 'A₁ 727 °C', 'sm t-eoid', 'end', lab);
    if (s.pro) {
      text(box.r - 6, Y(s.Ae) - 6, (s.pro === 'a' ? 'A₃ ' : 'Acm ') + s.Ae + ' °C', 'sm t-eoid', 'end', lab);
      text(X(3.4), Y((s.Ae + A1) / 2) + 4, s.pro === 'a' ? 'austenite + ferrite' : 'austenite + cementite', 'xs mute', 'middle', lab);
      const yT = s.pro === 'a' ? 765 : 750;
      text(X((cct ? s.proC : s.proT)(yT)) - 6, Y(yT) + 4, s.pro === 'a' ? 'ferrite starts' : 'cementite starts', 'xs', 'end', lab);
    }
    text(box.l + 6, Y(s.Ms) - 6, 'Ms ≈ ' + s.Ms + ' °C: martensite starts', 'sm t-ms', 'start', lab);
    text(box.l + 6, Y(s.M50) - 5, 'M₅₀ ≈ ' + Math.round(s.M50) + ' °C: half martensite', 'xs t-ms', 'start', lab);
    text(X(2.4), Y(Math.min(70, s.M50 - 40)), 'Martensite + ' + (s.ra < 0.05 ? 'a little ' : '') + 'retained austenite' + (s.ra >= 0.05 ? ' (Mf is below room temperature)' : ''), 'sm', 'middle', lab);
    text(X(-0.62), Y(660), 'austenite', 'sm mute', 'middle', lab);
    text(X(-0.62), Y(660) + 14, '(not yet changed)', 'xs mute', 'middle', lab);
    text(X(S(700)) - 6, Y(700) + 4, 'start', 'xs', 'end', lab);
    text(X(F(700)) + 6, Y(700) + 4, 'finish', 'xs', 'start', lab);
    if (cct) {
      text(X(4.1), Y(640), s.pro === 'a' ? 'ferrite + pearlite' : 'pearlite', 'big', 'middle', lab);
      text(X(2.6), Y(Math.max(s.Ms + 60, 340)), 'austenite waits: no bainite on continuous cooling', 'sm mute', 'middle', lab);
      text(X(s.Fc(T_STOP)) + 6, Y(T_STOP) + 4, 'pearlite stops', 'xs', 'start', lab);
      text(X(3.3), Y(Math.max(s.Ms + 30, 300)), 'grey dashed: the TTT curves, for comparison', 'xs mute', 'middle', lab);
      [[s.rFull, 'no martensite'], [s.rCrit, 'all martensite']].forEach(function (rr) {
        const T = Math.max(s.Ms + 90, 300), x = X(Math.log10((s.T0 - T) / rr[0]));
        text(x + 5, Y(T), Math.round(rr[0]) + ' °C/s', 'xs mute', 'start', lab);
        text(x + 5, Y(T) + 13, rr[1], 'xs mute', 'start', lab);
      });
    } else {
      text(X(4.25), Y(700), 'coarse pearlite', 'sm', 'middle', lab);
      text(X(4.25), Y(600), 'fine pearlite', 'sm', 'middle', lab);
      text(X(4.25), Y(470), 'upper bainite', 'sm', 'middle', lab);
      if (s.Ms < 380) text(X(4.25), Y((Math.min(400, s.Ms + 120) + s.Ms) / 2 + 4), 'lower bainite', 'sm', 'middle', lab);
      text(X(s.noseLt) - 8, Y(s.noseT) + 4, 'nose ≈ ' + s.noseT + ' °C, ' + fmtT(Math.pow(10, s.noseLt)), 'xs', 'end', lab);
      text(X(Math.log10(timeTo(avrami(S(640), F(640)), 0.5))) + 5, Y(640) + 4, '50 %', 'xs mute', 'start', lab);
    }

    // axes
    const ax = el('g', {}, svg);
    el('rect', { x: box.l, y: box.t, width: box.r - box.l, height: box.b - box.t, class: 'plotframe' }, ax);
    ['0.1 s', '1 s', '10 s', '100 s', '1000 s', '10⁴ s', '10⁵ s'].forEach(function (sx, i) {
      el('line', { x1: X(L0 + i), x2: X(L0 + i), y1: box.b, y2: box.b + 5, class: 'axis' }, ax);
      el('text', { x: X(L0 + i), y: box.b + 18, 'text-anchor': 'middle', class: 'tick' }, ax, sx);
    });
    [[60, '1 min'], [3600, '1 h'], [86400, '1 day']].forEach(function (m) {
      const x = X(Math.log10(m[0]));
      el('line', { x1: x, x2: x, y1: box.t - 5, y2: box.t, class: 'axis' }, ax);
      el('text', { x: x, y: box.t - 9, 'text-anchor': 'middle', class: 'tick' }, ax, m[1]);
    });
    for (let T = 0; T <= TMAX; T += 100) {
      if (Math.abs(T - A1) < 25 || Math.abs(T - s.Ms) < 25 || (s.pro && Math.abs(T - s.Ae) < 25)) continue;
      el('line', { x1: box.l - 5, x2: box.l, y1: Y(T), y2: Y(T), class: 'axis' }, ax);
      el('text', { x: box.l - 8, y: Y(T) + 4, 'text-anchor': 'end', class: 'tick' }, ax, T);
    }
    const keys = el('g', { class: 'labels' }, ax);
    [A1, s.Ms].concat(s.pro ? [s.Ae] : []).forEach(function (T) {
      el('line', { x1: box.l - 5, x2: box.l, y1: Y(T), y2: Y(T), class: 'axis' }, keys);
      el('text', { x: box.l - 8, y: Y(T) + 4, 'text-anchor': 'end', class: 'tick key' }, keys, T);
    });
    el('text', { x: (box.l + box.r) / 2, y: box.b + 40, 'text-anchor': 'middle', class: 'axt' }, ax, cct ? 'Time from ' + s.T0 + ' °C (log scale)' : 'Holding time (log scale)');
    el('text', { x: 18, y: (box.t + box.b) / 2, 'text-anchor': 'middle', transform: 'rotate(-90 18 ' + (box.t + box.b) / 2 + ')', class: 'axt' }, ax, 'Temperature (°C)');

    // the chosen treatment
    const path = el('g', clip, svg);
    if (cct) {
      if (st.barOn && st.bar) {
        const nb = st.bar.nodes;
        // surface labelled on the left of its curve, centre on the right, so they never collide
        [[nb[0], 'centre', 'tt-bar-c', 6, 'start'], [nb[nb.length - 1], 'surface', 'tt-bar-s', -6, 'end']].forEach(function (e) {
          const pts = tPts(e[0].pts);
          el('polyline', { points: P(pts), class: e[2] }, path);
          const lp = pts.filter(function (q) { return q[1] >= Y(380); })[0];
          if (lp) text(lp[0] + e[3], lp[1], e[1], 'xs t-bar', e[4], path);
        });
      }
      const r = Math.pow(10, st.lr), lp = linPts(s, r);
      el('polyline', { points: P(tPts(lp)), class: 'tt-path' }, path);
      const res = cont(s, lp);
      if (res.Ts != null) { const q = lp.filter(function (p) { return p[1] <= res.Ts; })[0]; if (q) el('circle', { cx: X(Math.log10(q[0])), cy: Y(q[1]), r: 5, class: 'tt-dot' }, path); }
    } else {
      const y = Y(st.T), x = X(st.lt);
      el('polyline', { points: P([[X(L0) + 1.5, Y(s.T0)], [X(L0) + 1.5, y], [x, y], [x, box.b]]), class: 'tt-path' }, path);
      el('circle', { cx: x, cy: y, r: 6, class: 'tt-dot' }, path);
    }
    if (play.on && play.T != null) el('circle', { cx: X(play.lt), cy: Y(play.T), r: 8, class: 'tt-play' }, path);
    if (quiz.mark) {
      const mx = X(quiz.mark.lt), my = Y(quiz.mark.T);
      el('circle', { cx: mx, cy: my, r: 11, class: 'qm' }, path);
      el('path', { d: 'M' + (mx - 16) + ',' + my + 'h32M' + mx + ',' + (my - 16) + 'v32', class: 'qm' }, path);
    }
  }

  /* ---------- results ---------- */
  const resEl = document.querySelector('.tt-res'), noteEl = document.querySelector('.tt-note'), capEl = document.querySelector('.tt-cap');
  const picEl = document.querySelector('.tt-pic');
  let lastFinal = null; // the structure after the final quench, for tempering
  function update() {
    const s = steel();
    document.getElementById('tt-Tv').textContent = st.T + ' °C';
    document.getElementById('tt-tv').textContent = fmtT(Math.pow(10, st.lt));
    document.getElementById('tt-rv').textContent = fmtR(Math.pow(10, st.lr)) + ' °C/s';
    document.querySelectorAll('.tt-t0').forEach(function (n) { n.textContent = s.T0; });
    let res, note, fin;
    const raBit = s.ra < 0.05 ? '' : ' (with ' + s.raText + ' retained austenite)';
    if (st.mode === 'cct') {
      const r = Math.pow(10, st.lr), c = cont(s, linPts(s, r));
      fin = quenched(c.o);
      const list = partsText(s, fin);
      if (c.Ts == null) res = '<b>Martensite</b>' + raBit + '. It cools past the nose too fast for anything to start, so the austenite reaches Ms untouched. Like a water quench on a thin part.';
      else if (c.X >= 0.999) {
        const tp = fin.Tp;
        res = '<b>' + joinParts(list) + '</b>. Transformation starts at about ' + Math.round(c.Ts) + ' °C. ' +
          (tp >= 680 ? 'Like furnace cooling in a full anneal: soft.' : tp >= 620 ? 'Like air cooling when normalising.' : 'About the fastest cooling that still gives no martensite.');
      } else res = '<b>Roughly ' + joinParts(list) + '</b>' + raBit + '. Transformation starts at about ' + Math.round(c.Ts) + ' °C but stops at ' + T_STOP + ' °C; the rest of the austenite waits until Ms and becomes martensite. Like an oil quench.';
      note = 'On this drawing, cooling slower than ' + Math.round(s.rFull) + ' °C/s gives no martensite and faster than ' + Math.round(s.rCrit) + ' °C/s all martensite' +
        (s.id === 'c80' ? ' (sources: 35 and 140 °C/s)' : s.id === 'c45' ? ' (sources: above 100–200 °C/s for 1040–1045)' : ' (no measured value found; see the sanity check)') + '. In between, the split is a rough estimate.';
      capEl.textContent = 'CCT diagram for plain-carbon ' + s.C + ' % C steel (like ' + s.like + ') cooled from ' + s.T0 + ' °C. The curves sit lower and later than the TTT ones (grey dashed), and bainite is hidden. Key values from the sources; curve shapes schematic.';
    } else {
      const T = st.T, t = Math.pow(10, st.lt), h = hold(s, T, t);
      fin = quenched(h);
      const list = partsText(s, fin), formed = 1 - h.g - h.m;
      if (T < s.Ms) {
        res = T <= 25 ? '<b>Martensite</b>' + raBit + '. A straight quench: very hard and brittle, so it is tempered next.'
          : '<b>' + pc(s.fm(T)) + ' martensite</b> forms as soon as it reaches ' + T + ' °C. Below Ms the amount depends on temperature, not time, so holding changes nothing. On the final quench the rest becomes martensite too' + raBit + '.';
        note = 'Martensite fraction from Koistinen–Marburger: 1 − exp(−0.011 × (Ms − T)).';
      } else if (T >= s.Ae) {
        res = '<b>Martensite</b>' + raBit + ': above ' + s.aeName.replace('_cm', 'cm') + ' austenite is stable, so the hold changes nothing and the final quench makes martensite.';
        note = '';
      } else {
        if (formed < 0.01) res = '<b>Nothing has formed yet</b>: the hold ends inside the incubation time, left of the start line. The final quench turns it all into martensite' + raBit + '.' + (T < s.Ms + 60 ? ' Held just above Ms like this, it is martempering.' : '');
        else if (h.g < 0.01) res = '<b>' + joinParts(list) + '</b>: past the finish line, so the final quench changes nothing.';
        else res = '<b>' + joinParts(list) + '</b>. The hold stopped part-way; the austenite left over becomes martensite on the final quench.';
        if (T >= A1) note = 'Between A₁ and ' + s.aeName.replace('_cm', 'cm') + ' only ' + (s.pro === 'a' ? 'ferrite' : 'cementite') + ' can form, at most ' + pc(s.eq(T)) + ' at ' + T + ' °C (lever rule).';
        else { const a = avrami(s.S(T), s.F(T)); note = 'At ' + T + ' °C transformation starts after ' + fmtT(Math.pow(10, s.S(T))) + ', is half done after ' + fmtT(timeTo(a, 0.5)) + ' and finishes after ' + fmtT(Math.pow(10, s.F(T))) + '.'; }
      }
      capEl.textContent = 'TTT diagram for plain-carbon ' + s.C + ' % C steel (like ' + s.like + ') austenitised at ' + s.T0 + ' °C. Start = 1 %, dashed = 50 %, finish = 99 % transformed. Key values from the sources; curve shapes schematic.';
    }
    lastFinal = fin;
    resEl.innerHTML = res + ' <span class="tt-hard">Hardness ' + fmtH(hvOfParts(s, fin)) + '.</span>';
    noteEl.textContent = note;
    picEl.replaceChildren(sketch(s, fin, partsText(s, fin).map(function (e) { return e[1]; }).join(' + ') || 'martensite'));
    updateTemper();
    render();
  }

  /* ---------- tempering ---------- */
  const tq = document.getElementById('tt-tq'), th = document.getElementById('tt-th'), tbox = document.querySelector('.tt-temper'), tres = document.querySelector('.tt-tres');
  function updateTemper() {
    const s = steel(), o = lastFinal;
    tbox.hidden = !o || o.m < 0.05;
    if (tbox.hidden) return;
    const T = +tq.value, hrs = +th.value, Pm = tparam(T, hrs);
    document.getElementById('tt-tqv').textContent = T + ' °C';
    const t = Object.assign({}, o, { mHV: temperedHV(s, Pm) }), before = hvOfParts(s, o), after = hvOfParts(s, t);
    let stage;
    if (T < 100) stage = 'Below about 100 °C very little happens.';
    else if (T < 200) stage = 'Stage I (about 100–250 °C): a fine transition carbide precipitates and the martensite loses carbon down to about 0.25 %. Strain relaxes a little; hardness barely drops. Used for tools and cutting edges.';
    else if (T < 350) stage = 'Stages II and III (about 200–350 °C): retained austenite turns into ferrite and cementite, and cementite replaces the transition carbide. <b>Tempered-martensite embrittlement</b> is linked to this range in low- and medium-carbon steels, so tough parts usually skip it.';
    else if (T < 550) stage = 'Above about 350 °C the cementite coarsens and the ferrite recovers: hardness falls steadily and toughness rises. Most quenched-and-tempered parts are tempered somewhere between about 345 and 650 °C.';
    else stage = 'Near the top of the range the carbides spheroidise in a matrix of equiaxed ferrite: much softer and tougher, like a toughened shaft or bolt.';
    const T10 = Math.round(Pm * 1000 / 21 - 273);
    tres.innerHTML = 'After ' + (hrs < 1 ? hrs * 60 + ' min' : hrs + ' h') + ' at ' + T + ' °C: hardness <b>' + fmtH(after) + '</b> (was ' + fmtH(before) + ').' +
      ' Toughness goes the other way: ' + (after > 0.9 * before ? 'still low.' : after > 0.7 * before ? 'clearly better.' : 'much better.') +
      ' Same tempering parameter as about 10 h at ' + T10 + ' °C. ' + stage;
  }
  tq.addEventListener('input', updateTemper);
  th.addEventListener('change', updateTemper);

  /* ---------- the bar ---------- */
  const bd = document.getElementById('tt-d'), bq = document.getElementById('tt-qm'), bshow = document.getElementById('tt-bshow');
  const btab = document.querySelector('.tt-btab tbody'), prof = document.querySelector('.tt-prof'), bnote = document.querySelector('.tt-bnote');
  function updateBar() {
    const s = steel(), dMM = +bd.value, H = +bq.value;
    document.getElementById('tt-dv').textContent = dMM + ' mm';
    const nodes = coolBar(s, dMM, H, RT);
    st.bar = { nodes: nodes, d: dMM, H: H };
    btab.replaceChildren();
    const half = nodes[Math.round(NODES / 2) - 1];
    [['Surface', nodes[NODES - 1]], ['Half radius', half], ['Centre', nodes[0]]].forEach(function (e) {
      const tr = document.createElement('tr'), n = e[1];
      [e[0], n.rate != null ? fmtR(n.rate) + ' °C/s' : '–', joinParts(partsText(s, n.o)), fmtH(n.hv)].forEach(function (v, i) {
        const td = document.createElement(i ? 'td' : 'th');
        td.textContent = v;
        tr.appendChild(td);
      });
      btab.appendChild(tr);
    });
    const hard = nodes.filter(function (n) { return n.o.m >= 0.5; });
    bnote.textContent = hard.length === NODES ? 'At least half martensite right through to the centre: this bar hardens through.'
      : hard.length ? 'Hardened about ' + Math.round((1 - hard[0].r + 0.5 / NODES) * dMM / 2 * 10) / 10 + ' mm deep (to where half the structure is martensite); the core stays softer.'
      : 'Not even the surface reaches half martensite: this quench is too gentle for this size.';
    drawProfile(nodes, dMM);
    if (st.mode === 'cct') render();
  }
  // hardness across the bar (the classic U-curve), with a hover readout
  const PA = { l: 44, r: 410, t: 12, b: 128 }, HV0 = 100, HV1 = 900;
  let profHover = null;
  function drawProfile(nodes, dMM) {
    prof.replaceChildren();
    const s = steel(), R = dMM / 2, px = function (x) { return PA.l + (x + R) / (2 * R) * (PA.r - PA.l); }, py = function (hv) { return PA.b - (hv - HV0) / (HV1 - HV0) * (PA.b - PA.t); };
    [20, 40, 60].forEach(function (h) {
      const y = py(hvOf(h));
      el('line', { x1: PA.l, x2: PA.r, y1: y, y2: y, class: 'grid' }, prof);
      el('text', { x: PA.l - 6, y: y + 4, 'text-anchor': 'end', class: 'tick' }, prof, h + ' HRC');
    });
    const pts = [];
    nodes.slice().reverse().forEach(function (n) { pts.push([px(-n.r * R), py(n.hv)]); });
    nodes.forEach(function (n) { pts.push([px(n.r * R), py(n.hv)]); });
    el('polyline', { points: P(pts), class: 'tt-hline' }, prof);
    el('line', { x1: PA.l, x2: PA.r, y1: PA.b, y2: PA.b, class: 'axis' }, prof);
    [-R, 0, R].forEach(function (x, i) {
      el('text', { x: px(x), y: PA.b + 16, 'text-anchor': ['start', 'middle', 'end'][i], class: 'tick' }, prof, ['surface', 'centre', 'surface'][i]);
    });
    el('text', { x: (PA.l + PA.r) / 2, y: PA.b + 32, 'text-anchor': 'middle', class: 'axt' }, prof, 'Across the ' + dMM + ' mm bar');
    if (profHover != null) {
      const n = nodes[Math.min(NODES - 1, Math.round(Math.abs(profHover) * NODES - 0.5))], x = px(profHover * R);
      el('line', { x1: x, x2: x, y1: PA.t, y2: PA.b, class: 'amt-now' }, prof);
      el('circle', { cx: x, cy: py(n.hv), r: 4.5, class: 'tt-dot' }, prof);
      const w = 168, left = x > PA.r - w - 10, gx = left ? x - w - 8 : x + 8;
      const gtip = el('g', { transform: 'translate(' + gx.toFixed(1) + ',' + PA.t + ')' }, prof);
      const lines = [(Math.abs(profHover) * R).toFixed(1) + ' mm from the centre', fmtH(n.hv) + (n.rate != null ? ' · ' + fmtR(n.rate) + ' °C/s at 700 °C' : '')]
        .concat(partsText(s, n.o).map(function (e) { return pc(e[0]) + ' ' + e[1]; }));
      el('rect', { width: w, height: 10 + lines.length * 14, rx: 6, class: 'amt-tip' }, gtip);
      lines.forEach(function (l, i) { el('text', { x: 8, y: 18 + i * 14, class: i ? 'amt-tv' : 'amt-tt' }, gtip, l); });
    }
  }
  function profAt(e) {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(prof.getScreenCTM().inverse());
    profHover = p.x < PA.l - 4 || p.x > PA.r + 4 ? null : Math.max(-1, Math.min(1, ((p.x - PA.l) / (PA.r - PA.l)) * 2 - 1));
    if (st.bar) drawProfile(st.bar.nodes, st.bar.d);
  }
  prof.addEventListener('pointermove', profAt);
  prof.addEventListener('pointerdown', profAt);
  prof.addEventListener('pointerleave', function (e) { if (e.pointerType === 'touch') return; profHover = null; if (st.bar) drawProfile(st.bar.nodes, st.bar.d); });
  bd.addEventListener('input', function () { updateBar(); });
  bq.addEventListener('change', function () { updateBar(); });
  bshow.addEventListener('change', function () { st.barOn = bshow.checked; if (st.barOn) setMode('cct'); else render(); });

  /* ---------- play ---------- */
  const playBtn = document.querySelector('.tt-play-btn'), live = document.querySelector('.tt-live');
  let playRaf = 0, playTimer = 0, liveKey = '';
  function stopPlay() {
    cancelAnimationFrame(playRaf);
    clearTimeout(playTimer);
    play.on = false;
    play.T = null;
    playBtn.textContent = '▶ Play';
    playBtn.setAttribute('aria-pressed', 'false');
    live.hidden = true;
    live.style.minHeight = '';
    render();
  }
  // the treatment as a timeline: [log t, °C, state] at animation time u (seconds); returns null past the end
  function timeline() {
    const s = steel();
    if (st.mode === 'cct') {
      const pts = linPts(s, Math.pow(10, st.lr)).filter(function (q) { return q[0] >= 0.1; });
      const end = Math.log10(pts[pts.length - 1][0]), dur = (end - L0) * 0.9;
      return { dur: dur, at: function (u) {
        const lt = L0 + u / 0.9, upto = pts.filter(function (q) { return Math.log10(q[0]) <= lt; });
        const T = upto.length ? upto[upto.length - 1][1] : s.T0;
        return { lt: lt, T: T, o: cont(s, upto.length ? upto : [[0.1, s.T0]]).o };
      } };
    }
    const T = st.T, lt = st.lt, d1 = 0.7, d2 = Math.max(0.4, (lt - L0) * 0.7), d3 = 0.9;
    return { dur: d1 + d2 + d3, at: function (u) {
      if (u < d1) { // quench to the bath
        const Tn = s.T0 - (s.T0 - T) * (u / d1), o = blank();
        if (Tn < s.Ms) { o.m = s.fm(Tn); o.g = 1 - o.m; }
        return { lt: L0, T: Tn, o: o };
      }
      if (u < d1 + d2) { const l = L0 + (lt - L0) * (u - d1) / d2; return { lt: l, T: T, o: hold(s, T, Math.pow(10, l)) }; }
      const h = hold(s, T, Math.pow(10, lt)), Tn = T - (T - RT) * Math.min(1, (u - d1 - d2) / d3), o = Object.assign({}, h);
      if (Tn < s.Ms) { const add = (h.g) * (s.fm(Tn) - s.fm(Math.max(Tn, Math.min(T, s.Ms)))) / (1 - s.fm(Math.min(T, s.Ms)) || 1); o.m = h.m + add; o.g = h.g - add; }
      return { lt: lt, T: Tn, o: o };
    } };
  }
  function showPlay(f) {
    const s = steel();
    play.lt = f.lt; play.T = f.T;
    render();
    const list = partsText(s, f.o, true), key = list.map(function (e) { return e[1] + Math.round(e[0] * 10); }).join();
    live.querySelector('.tt-livehead').innerHTML = '<b>' + fmtT(Math.pow(10, f.lt)) + ' · ' + Math.round(f.T) + ' °C</b> · ' + list.map(function (e) { return e[1] + ' ' + pc(e[0]); }).join(' · ');
    if (key !== liveKey) { // a new sketch only when the mix changes by about 10 %
      liveKey = key;
      const fig = live.querySelector('.tt-livepic');
      fig.replaceChildren(sketch(s, f.o, list.map(function (e) { return e[1]; }).join(' + ')));
    }
    if (live.offsetHeight > (parseFloat(live.style.minHeight) || 0)) live.style.minHeight = live.offsetHeight + 'px';
  }
  playBtn.addEventListener('click', function () {
    if (play.on) { stopPlay(); return; }
    const tl = timeline();
    play.on = true;
    playBtn.textContent = '■ Stop';
    playBtn.setAttribute('aria-pressed', 'true');
    live.hidden = false;
    liveKey = '';
    // size the panel for its tallest moment before anything is painted, so it keeps one height while playing
    for (let u = 0; u <= tl.dur; u += tl.dur / 12) showPlay(tl.at(u));
    const finish = function () { showPlay(tl.at(tl.dur)); playTimer = setTimeout(stopPlay, 2500); };
    if (reduceMotion) { let i = 0; (function step() { if (i <= 4) { showPlay(tl.at(tl.dur * i++ / 4)); playTimer = setTimeout(step, 1200); } else finish(); })(); return; }
    const start = performance.now();
    playRaf = requestAnimationFrame(function frame(now) {
      const u = (now - start) / 1000;
      if (u >= tl.dur) { finish(); return; }
      showPlay(tl.at(u));
      playRaf = requestAnimationFrame(frame);
    });
  });

  /* ---------- controls ---------- */
  const inT = document.getElementById('tt-T'), int = document.getElementById('tt-t'), inR = document.getElementById('tt-r');
  function sync() { inT.value = st.T; int.value = st.lt; inR.value = st.lr; update(); }
  inT.addEventListener('input', function () { stopPlay(); st.T = +inT.value; update(); });
  int.addEventListener('input', function () { stopPlay(); st.lt = +int.value; update(); });
  inR.addEventListener('input', function () { stopPlay(); st.lr = +inR.value; update(); });
  // presets follow the chosen steel
  const PRESET = {
    anneal: function (s) { return [680, s.F(680) + 0.3]; },
    patent: function (s) { return [s.noseT, s.F(s.noseT) + 0.6]; },
    austemper: function (s) { const T = Math.max(s.Ms + 30, 300); return [T, s.F(T) + 0.3]; }, // lower bainite, above Ms
    martemper: function (s) { const T = s.Ms + 20; return [T, s.S(T) - 0.8]; },
    quench: function () { return [20, -1]; }
  };
  document.querySelectorAll('.tt-ttt .fc-presets button').forEach(function (b) {
    b.addEventListener('click', function () { stopPlay(); const v = PRESET[b.dataset.p](steel()); st.T = Math.round(v[0] / 5) * 5; st.lt = Math.min(5, Math.max(-1, Math.round(v[1] * 20) / 20)); sync(); });
  });
  const RATES = [function () { return 0.1; }, function () { return 3; }, function (s) { return round2(s.rFull * 0.9); }, function (s) { return round2(Math.sqrt(s.rFull * s.rCrit)); }, function (s) { return round2(s.rCrit * 1.1); }, function () { return 400; }];
  const rateBtns = document.querySelectorAll('.tt-cct .fc-presets button');
  function labelRates() { rateBtns.forEach(function (b, i) { b.textContent = fmtR(RATES[i](steel())) + ' °C/s'; }); }
  rateBtns.forEach(function (b, i) { b.addEventListener('click', function () { stopPlay(); st.lr = Math.log10(RATES[i](steel())); sync(); }); });
  function setMode(m) {
    stopPlay();
    st.mode = m;
    document.querySelectorAll('button[data-tt]').forEach(function (o) { o.setAttribute('aria-pressed', String(o.dataset.tt === m)); });
    document.querySelector('.tt-ttt').hidden = m !== 'ttt';
    document.querySelector('.tt-cct').hidden = m !== 'cct';
    update();
  }
  document.querySelectorAll('button[data-tt]').forEach(function (b) { b.addEventListener('click', function () { setMode(b.dataset.tt); }); });
  document.querySelectorAll('button[data-steel]').forEach(function (b) {
    b.addEventListener('click', function () {
      stopPlay();
      st.steel = b.dataset.steel;
      document.querySelectorAll('button[data-steel]').forEach(function (o) { o.setAttribute('aria-pressed', String(o === b)); });
      const s = steel();
      inT.max = Math.min(s.Ae - 4, 800);
      if (st.T > +inT.max) st.T = +inT.max;
      labelRates();
      sync();
      updateBar();
      if (quiz.on) quizEnd();
    });
  });

  // hover reads the diagram; click or drag sets the hold (TTT) or the cooling rate through that point (CCT)
  const read = document.querySelector('.fc-read'), readDefault = window.matchMedia('(hover: none)').matches ? 'Tap to set the treatment and read time and temperature' : read.textContent;
  // keep the readout one height, or the diagram below it would move under the pointer
  const LONGEST = '10.0 days · 888 °C · 100 % transformed to ferrite + very fine pearlite + upper bainite';
  function say(sx) {
    read.textContent = sx;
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
    return { lt: invL(p.x), T: invT(p.y) };
  }
  function readAt(w) {
    if (!w) { say(readDefault); return; }
    const s = steel(), t = Math.pow(10, w.lt), T = Math.round(w.T);
    let sx = fmtT(t) + ' · ' + T + ' °C';
    if (quiz.on && Q.cur && !Q.cur.done) { say(sx); return; } // no giveaways while a question is open
    sx += ' · ';
    if (st.mode === 'cct') sx += 'a steady ' + fmtR(Math.max(0, s.T0 - w.T) / t) + ' °C/s from ' + s.T0 + ' °C passes here';
    else if (T >= s.Ae) sx += 'austenite is stable';
    else if (T < s.Ms) sx += pc(s.fm(T)) + ' martensite, whatever the time';
    else {
      const h = hold(s, T, t), list = partsText(s, h);
      sx += list.length ? pc(1 - h.g) + ' transformed to ' + list.map(function (e) { return e[1]; }).join(' + ') : 'nothing has formed yet';
    }
    say(sx);
  }
  function choose(w) {
    if (!w) return;
    stopPlay();
    const s = steel();
    if (st.mode === 'cct') st.lr = Math.min(3, Math.max(-1, Math.round(Math.log10(Math.max(0.01, (s.T0 - w.T) / Math.pow(10, w.lt))) * 50) / 50));
    else { st.T = Math.min(+inT.max, Math.max(20, Math.round(w.T / 5) * 5)); st.lt = Math.min(5, Math.max(-1, Math.round(w.lt * 20) / 20)); }
    sync();
  }
  svg.addEventListener('pointermove', function (e) {
    const w = where(e);
    if (e.pointerType !== 'touch') readAt(w);
    if ((e.buttons & 1) && !quiz.on) choose(w);
  });
  svg.addEventListener('pointerleave', function () { say(readDefault); });
  svg.addEventListener('click', function (e) {
    const w = where(e);
    readAt(w);
    if (quiz.on) { if (w) quizClick(w); return; }
    choose(w);
  });

  /* ---------- test yourself ---------- */
  const qq = document.querySelector('.fc-qq'), qopts = document.querySelector('.fc-qopts'), qfb = document.querySelector('.fc-qfb');
  const qgo = document.querySelector('.fc-qgo'), qend = document.querySelector('.fc-qend'), qscore = document.querySelector('.fc-qscore');
  const qIntro = qq.textContent;
  const Q = { n: 0, right: 0, cur: null };
  const rand = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  const shuffle = function (a) { return a.map(function (v) { return [Math.random(), v]; }).sort(function (p, q) { return p[0] - q[0]; }).map(function (p) { return p[1]; }); };
  const mainOf = function (s, o) { const l = partsText(s, o).sort(function (a, b) { return b[0] - a[0]; }); return l.length ? l[0][1] : 'martensite'; };
  function quizEnd() {
    quiz.on = false;
    quiz.mark = null;
    Q.cur = null;
    svg.classList.remove('quiz');
    qq.textContent = qIntro;
    qopts.replaceChildren();
    qfb.textContent = '';
    qgo.textContent = 'Start';
    qgo.hidden = false;
    qend.hidden = true;
    render();
  }
  function ask(text, ok, opts, extra) {
    qq.textContent = text;
    Q.cur = Object.assign({ ok: ok }, extra);
    shuffle(opts).forEach(function (o) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = o;
      b.addEventListener('click', function () { quizAnswer(o, b); });
      qopts.appendChild(b);
    });
  }
  function quizNext() {
    const s = steel();
    quiz.on = true;
    quiz.mark = null;
    qend.hidden = false;
    qgo.hidden = true;
    qfb.textContent = '';
    qopts.replaceChildren();
    const kind = rand(['hold', 'hold', 'nose', 'rate', 'start', 'ms']);
    if (st.mode !== (kind === 'rate' ? 'cct' : 'ttt')) setMode(kind === 'rate' ? 'cct' : 'ttt');
    svg.classList.add('quiz');
    if (kind === 'hold') {
      const temps = [700, 600, 450].concat(s.Ms + 40 < 400 ? [s.Ms + 40] : []), T = rand(temps), long = Math.random() < 0.7;
      const lt = long ? s.F(T) + 0.5 : s.S(T) - 0.7, ok = mainOf(s, quenched(hold(s, T, Math.pow(10, lt))));
      const pool = ['coarse pearlite', 'fine pearlite', 'upper bainite', 'lower bainite', 'martensite', 'medium pearlite'].filter(function (n) { return n !== ok; });
      quiz.mark = { lt: lt, T: T };
      ask('Quench to ' + T + ' °C, hold for ' + fmtT(Math.pow(10, lt)) + ' (the cross), then quench to room temperature. What is most of the steel made of?', ok, [ok].concat(shuffle(pool).slice(0, 3)),
        { kind: kind, msg: long ? 'The hold ends right of the finish line at ' + T + ' °C, so the austenite has fully transformed there.' : 'The hold ends left of the start line: nothing formed during it, so the final quench makes martensite.' });
    } else if (kind === 'nose') {
      Q.cur = { kind: kind };
      qq.textContent = (window.matchMedia('(hover: none)').matches ? 'Tap' : 'Click') + ' the nose of the C-curve: the temperature where transformation starts soonest.';
    } else if (kind === 'rate') {
      const allM = Math.random() < 0.5, f = function (r) { return fmtR(round2(r)) + ' °C/s'; };
      const ok = allM ? f(s.rCrit * 1.6) : f(s.rFull * 0.5);
      const wrong = allM ? [f(s.rCrit * 0.6), f(s.rFull * 1.4), f(s.rFull * 0.3)] : [f(s.rFull * 2), f(s.rCrit * 0.8), f(s.rCrit * 2)];
      ask('Cooling steadily from ' + s.T0 + ' °C, which rate gives ' + (allM ? 'all martensite' : 'no martensite at all') + '?', ok, [ok].concat(wrong),
        { kind: kind, msg: 'On this diagram anything faster than about ' + Math.round(s.rCrit) + ' °C/s misses the nose and gives all martensite; anything slower than about ' + Math.round(s.rFull) + ' °C/s finishes transforming before ' + T_STOP + ' °C.' });
    } else if (kind === 'start') {
      const T = rand([700, 650, 600, 500, 450].concat(s.Ms + 40 < 400 ? [s.Ms + 40] : [])), ts = Math.pow(10, s.S(T));
      const ok = fmtT(ts);
      quiz.mark = null;
      ask('Held at ' + T + ' °C, about how long before the austenite starts to transform?', ok, [ok, fmtT(ts * 10), fmtT(ts / 10), fmtT(ts * 100)],
        { kind: kind, msg: 'Read along ' + T + ' °C to the start line: it meets it at about ' + ok + '.' });
    } else {
      const ok = '≈ ' + s.Ms + ' °C';
      ask('Below which temperature does martensite start to form in this steel?', ok, [ok, '≈ ' + (s.Ms + 130) + ' °C', '≈ 727 °C', '≈ ' + Math.max(40, s.Ms - 120) + ' °C'],
        { kind: kind, msg: 'Ms is about ' + s.Ms + ' °C for ' + s.C + ' % C. More carbon lowers it.' });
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
    svg.classList.remove('quiz');
    render();
  }
  function quizAnswer(o, b) {
    const c = Q.cur;
    if (!c || c.done) return;
    const right = o === c.ok;
    b.classList.add(right ? 'ok' : 'no');
    qopts.querySelectorAll('button').forEach(function (x) { if (x.textContent === c.ok) x.classList.add('ok'); });
    quizDone(right, c.msg);
  }
  function quizClick(w) {
    const c = Q.cur, s = steel();
    if (!c || c.done || c.kind !== 'nose') return;
    const d = Math.hypot(X(w.lt) - X(s.noseLt), Y(w.T) - Y(s.noseT));
    quiz.mark = { lt: s.noseLt, T: s.noseT };
    quizDone(d < 30, 'The nose is at about ' + s.noseT + ' °C and ' + fmtT(Math.pow(10, s.noseLt)) + ', marked with the cross: enough driving force, and carbon still diffuses quickly.');
  }
  qgo.addEventListener('click', function () { stopPlay(); if (!quiz.on) { Q.n = 0; Q.right = 0; qscore.textContent = ''; } quizNext(); });
  qend.addEventListener('click', quizEnd);

  labelRates();
  updateBar();
  update();

  // self-check against the source values (silent unless something is off)
  (function () {
    const close = function (a, b, tol) { return Math.abs(a - b) <= tol; }, e = STEELS.c80;
    [300, 450, 550, 650, 700].forEach(function (T) {
      const a = avrami(e.S(T), e.F(T));
      console.assert(close(fracAt(a, Math.pow(10, e.S(T))), 0.01, 1e-6) && close(fracAt(a, Math.pow(10, e.F(T))), 0.99, 1e-6), 'Avrami runs through start and finish', T);
    });
    console.assert(close(e.M50, 157, 1), 'eutectoid M50', e.M50);
    console.assert(e.noseT === 550 && close(e.noseLt, 0, 1e-9), 'eutectoid nose at 550 °C, 1 s', e.noseT, e.noseLt);
    console.assert(Math.abs(e.rFull / 35 - 1) < 0.1 && Math.abs(e.rCrit / 140 - 1) < 0.1, 'critical cooling rates match 35 and 140 °C/s', e.rFull, e.rCrit);
    console.assert(STEELS.c45.rCrit > 200, '0.45 % C needs over 200 °C/s (1045)', STEELS.c45.rCrit);
    console.assert(STEELS.c95.rCrit > e.rCrit && STEELS.c45.rCrit > e.rCrit, 'critical rate lowest at the eutectoid');
    Object.keys(STEELS).forEach(function (k) {
      const s = STEELS[k];
      console.assert(close(1 - s.fm(RT), s.ra, 0.035), 'Koistinen–Marburger close to the measured retained austenite', k, 1 - s.fm(RT));
      for (let T = T_STOP + 1; T <= 724; T++) console.assert(s.Sc(T) > s.S(T) - 1e-9 && s.Fc(T) > s.F(T), 'CCT curves lie right of TTT', k, T);
    });
    console.assert(close(STEELS.c45.eqA1, 0.428, 0.002) && close(STEELS.c95.eqA1, 0.0305, 0.001), 'pro-eutectoid amounts at A1 (lever rule)');
    console.assert(close(hrcOf(hvOf(60)), 60, 0.05) && close(hrcOf(400), 40.8, 0.3) && close(hrcOf(830), 65, 0.3), 'HV/HRC conversion');
    console.assert(close(tparam(200, 1), 9.46, 1e-9), 'tempering parameter');
    // the bar: thin and gently cooled it behaves like one lump, T = Tq + (T0 − Tq)·exp(−4αHt/D·2)
    const nb = coolBar(e, 10, 0.02, RT), tau = (0.005) / (4 * ALPHA * 0.02 * 39.37), c0 = nb[0].pts, s0 = nb[NODES - 1].pts;
    const at = function (pts, t) { return pts.filter(function (q) { return q[0] >= t; })[0][1]; };
    const lump = RT + (e.T0 - RT) * Math.exp(-1);
    console.assert(Math.abs(at(c0, tau) - lump) / (e.T0 - RT) < 0.02 && Math.abs(at(s0, tau) - at(c0, tau)) < 3, 'bar model matches the lumped limit', at(c0, tau), lump);
    const big = coolBar(e, 50, 1.0, RT);
    console.assert(big[NODES - 1].rate > big[0].rate, 'surface cools faster than the centre');
  })();
})();
