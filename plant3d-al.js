// m4metallurgy: the aluminium plant in 3D, the other half of plant mode.
//   Left of Jerry:  making the metal. Primary route (bauxite, ball mill, digesters, settlers, precipitators, calciner,
//                   anode plant, rectifiers, Hall-Héroult cells, tapping) or recycled route (scrap yard, shredder and
//                   sorters, decoater, rotary furnace, twin-chamber furnace).
//   Right of Jerry: casthouse. Holding furnace, degasser and filter, then direct-chill casting with homogenising,
//                   or a twin-roll caster with its coiler.
// Drawn from simple shapes with the helpers of plant3d.js, which calls M4AluminiumPlant(kit) the first time
// "Aluminium making" is chosen. Nothing is loaded from the internet.
(function () {
  'use strict';
  window.M4AluminiumPlant = function (K) {
    var THREE = K.THREE, V = K.V, rr = K.rr, rnd = K.rnd, ss = K.ss, seg = K.seg, frac = K.frac, lerp = K.lerp, clamp01 = K.clamp01;
    var track = K.track, track1 = K.track1, flick = K.flick, hot = K.hot, mesh = K.mesh, put = K.put;
    var boxM = K.boxM, cylM = K.cylM, beam = K.beam, pipe = K.pipe, railing = K.railing, sprite = K.sprite, setGlow = K.setGlow;
    var lathe = K.lathe, makeStream = K.makeStream, setStream = K.setStream, smoke = K.smoke, sparks = K.sparks;
    var conveyor = K.conveyor, pile = K.pile, gasPipe = K.gasPipe, stackBands = K.stackBands, between = K.between;
    var makeCanvas = K.makeCanvas, tex = K.tex, noisy = K.noisy, PUFF = K.PUFF, UNIT_BOX = K.UNIT_BOX, UNIT_CYL = K.UNIT_CYL;
    var CYCLE = K.CYCLE, PI = Math.PI;
    var tV = V(0, 0, 0), tV2 = V(0, 0, 0), aV = V(0, 0, 0), bV = V(0, 0, 0), tQ = new THREE.Quaternion(), tM = new THREE.Matrix4();

    var G = { both: new THREE.Group(), prim: new THREE.Group(), rec: new THREE.Group(), dc: new THREE.Group(), trc: new THREE.Group() };
    var opt = { route: 'primary', cast: 'dc' };

    /* ---------- materials of the aluminium plant ---------- */
    // deeper colours than the bare numbers would give (three.js r147 takes them as linear light)
    function std(color, rough, metal, extra) { var m = K.std(color, rough, metal, extra), c = m.color; if (!m.map) c.setRGB(Math.pow(c.r, 1.7), Math.pow(c.g, 1.7), Math.pow(c.b, 1.7)); return m; }
    var M = {};
    Object.keys(K.M).forEach(function (k) { var o = K.M[k]; M[k] = std(o.color.getHex(), o.roughness, o.metalness, { map: o.map, side: o.side }); });
    var A = {
      alu: std(0xdde2e6, 0.24, 0.92),
      aluDull: std(0xc3c8cc, 0.46, 0.75),
      bauxite: std(0x8a3f27, 0.95, 0.02),
      mud: std(0x74301e, 0.7, 0.05),
      liquor: std(0x6b2c1a, 0.3, 0.05),
      hydrate: std(0xefede7, 0.9, 0),
      alumina: std(0xf6f5f1, 0.92, 0),
      carbon: std(0x27282b, 0.82, 0.08),
      cathode: std(0x3a3c40, 0.75, 0.15),
      refractory: std(0xb98a63, 0.9, 0),
      insulation: std(0xd9b27c, 0.92, 0),
      ledge: std(0xb3ada0, 0.85, 0),
      crust: std(0xd2ccbf, 0.95, 0),
      tank: std(0xc9cfd3, 0.5, 0.4),
      tankRed: std(0x98503e, 0.6, 0.2),
      navy: std(0x27476e, 0.45, 0.35),
      green: std(0x3e7d5a, 0.5, 0.3),
      red: std(0xb23a2c, 0.55, 0.2),
      water: std(0x5e93ab, 0.12, 0.1),
      salt: std(0x55504b, 0.95, 0)
    };
    A.tank.side = THREE.DoubleSide; A.tankRed.side = THREE.DoubleSide;
    A.waterClear = new THREE.MeshStandardMaterial({ color: 0x79b6d0, roughness: 0.1, metalness: 0, transparent: true, opacity: 0.42, depthWrite: false });
    // liquid aluminium is a silver mirror: at 700 to 750 °C it glows only faintly, at cell temperature a dull orange
    var MELT = new THREE.MeshStandardMaterial({ color: 0xe8ecef, roughness: 0.14, metalness: 0.92, emissive: 0xff5a1c, emissiveIntensity: 0.22 });
    var MELTTEX = tex(makeCanvas(256, 64, function (g, w, h) {            // metal under the bath: dull silver, a little red from the heat
      var gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#c9a08c'); gr.addColorStop(0.25, '#a9a19c'); gr.addColorStop(1, '#858a90'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 26; i++) { g.fillStyle = 'rgba(' + (rnd() < 0.5 ? '255,255,255' : '40,46,54') + ',' + rr(0.04, 0.14) + ')'; g.beginPath(); g.ellipse(rr(0, w), rr(4, h), rr(20, 70), rr(1, 4), 0, 0, 7); g.fill(); }
    }));
    var MELT_HOT = new THREE.MeshStandardMaterial({ color: 0xffffff, map: MELTTEX, roughness: 0.4, metalness: 0.35, emissive: 0xff4a10, emissiveIntensity: 0.07 });
    var AL_STREAM = new THREE.MeshStandardMaterial({ color: 0xf1f3f5, roughness: 0.12, metalness: 0.85, emissive: 0xff6a2a, emissiveIntensity: 0.35 });
    var POWDER = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, emissive: 0xffffff, emissiveIntensity: 0.04 });
    var GHOST = new THREE.MeshStandardMaterial({ color: 0x55606b, roughness: 0.6, metalness: 0.3, transparent: true, opacity: 0.14, depthWrite: false });
    var GLASS = new THREE.MeshStandardMaterial({ color: 0xb9c6cf, roughness: 0.3, metalness: 0.2, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
    var BATHTEX = tex(makeCanvas(128, 64, function (g, w, h) {
      g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 40; i++) { g.fillStyle = 'rgba(150,60,10,' + rr(0.06, 0.2) + ')'; g.beginPath(); g.ellipse(rr(0, w), rr(0, h), rr(4, 18), rr(2, 6), 0, 0, 7); g.fill(); }
    }));
    var BATHGLOW = hot(1.15, 0xff4e0c, BATHTEX);
    function ghostBeam(parent, a, b, size) { var m = beam(parent, a, b, size, GHOST); m.castShadow = false; m.receiveShadow = false; return m; }
    function domed(parent, x, z, r, y0, y1, mat, segs) {      // a vessel with round ends
      put(parent, cylM(r, r, y1 - y0, mat, segs || 26), x, (y0 + y1) / 2, z);
      var top = mesh(new THREE.SphereGeometry(r, segs || 26, 10, 0, PI * 2, 0, PI / 2), mat); top.scale.y = 0.55; put(parent, top, x, y1, z);
      var bot = mesh(new THREE.SphereGeometry(r, segs || 26, 10, 0, PI * 2, PI / 2, PI / 2), mat); bot.scale.y = 0.55; put(parent, bot, x, y0, z);
    }
    function legs(parent, x, z, r, h, mat) { for (var i = 0; i < 4; i++) { var a = PI / 4 + i * PI / 2; beam(parent, V(x + Math.cos(a) * r, 0, z + Math.sin(a) * r), V(x + Math.cos(a) * r, h, z + Math.sin(a) * r), 0.2, mat || M.dark); } }
    function hoop(parent, x, y, z, r, th, mat) { var t = mesh(new THREE.TorusGeometry(r, th, 6, 40), mat); t.rotation.x = PI / 2; return put(parent, t, x, y, z); }
    function funnel(parent, x, y, z, rt, rb, h, mat) { var f = mesh(new THREE.CylinderGeometry(rt, rb, h, 4, 1, true), mat); f.rotation.y = PI / 4; return put(parent, f, x, y, z); }
    var GRAIN = new THREE.SphereGeometry(0.1, 6, 5);

    /* ---------- the hall: crane runway along the plant (front row see-through) ---------- */
    var RY = 14.2, RZB = -8.6, RZF = 9.4;
    (function () {
      var cols = [-17.0, -1.2, 15.4, 31.6, 47.6];
      cols.forEach(function (x) {
        beam(G.both, V(x, 0, RZB), V(x, RY, RZB), 0.4, M.frame);
        put(G.both, boxM(0.85, 0.12, 0.85, M.dark), x, 0.06, RZB);
        ghostBeam(G.both, V(x, 0, RZF), V(x, RY, RZF), 0.4);
      });
      beam(G.both, V(-17.2, RY, RZB), V(47.8, RY, RZB), 0.46, M.frame);
      ghostBeam(G.both, V(-17.2, RY, RZF), V(47.8, RY, RZF), 0.46);
      for (var x = -17; x < 47; x += 2.3) beam(G.both, V(x, RY - 0.85, RZB), V(x + 2.3, RY - 0.25, RZB), 0.1, M.frame);
    })();
    function makeCrane(parent, color) {
      var bridge = boxM(0.7, 0.62, RZF - RZB + 0.6, color || M.yellow); put(parent, bridge, 0, RY + 0.55, (RZB + RZF) / 2);
      var trolley = boxM(1.5, 0.55, 1.4, color || M.yellow); parent.add(trolley);
      var ropes = [mesh(UNIT_CYL, M.dark), mesh(UNIT_CYL, M.dark)]; ropes.forEach(function (r) { parent.add(r); });
      var hook = new THREE.Group(); parent.add(hook);
      return { bridge: bridge, trolley: trolley, ropes: ropes, hook: hook };
    }
    function setCrane(c, x, y, z) {
      c.bridge.position.x = x; c.trolley.position.set(x, RY + 1.05, z); c.hook.position.set(x, y, z);
      [-0.3, 0.3].forEach(function (d, i) { between(c.ropes[i], V(x + d, RY + 0.8, z), V(x + d, y + 0.1, z)); c.ropes[i].scale.x = c.ropes[i].scale.z = 0.05; });
    }

    /* ======================================================================
       PRIMARY ROUTE, part 1: from bauxite to alumina (Bayer process)
       ====================================================================== */
    // ---- bauxite yard ----
    pile(G.prim, -44.8, -11.2, 3.5, 3.1, A.bauxite, 1.35);
    pile(G.prim, -45.6, -5.0, 2.3, 1.9, A.bauxite, 1.4);
    var truck = new THREE.Group(); put(G.prim, truck, -45.4, 0, -0.6);
    put(truck, boxM(3.4, 0.3, 1.5, M.dark), 0, 0.85, 0);
    put(truck, boxM(0.95, 1.25, 1.5, M.yellow), 1.35, 1.6, 0);
    put(truck, boxM(0.1, 0.5, 1.2, M.dark), 1.84, 1.85, 0);
    [-1.1, 1.15].forEach(function (x) { [-0.75, 0.75].forEach(function (z) { var w = cylM(0.52, 0.52, 0.34, M.graphite, 18); w.rotation.x = PI / 2; put(truck, w, x, 0.52, z); var c = cylM(0.2, 0.2, 0.36, M.yellow, 12); c.rotation.x = PI / 2; put(truck, c, x, 0.52, z); }); });
    var tray = new THREE.Group(); put(truck, tray, -1.7, 1.1, 0);
    put(tray, boxM(2.4, 0.12, 1.6, M.yellow), 1.2, 0, 0); put(tray, boxM(2.4, 0.7, 0.1, M.yellow), 1.2, 0.4, 0.76); put(tray, boxM(2.4, 0.7, 0.1, M.yellow), 1.2, 0.4, -0.76); put(tray, boxM(0.1, 0.8, 1.6, M.yellow), 2.4, 0.4, 0);
    var load = mesh(new THREE.SphereGeometry(0.75, 16, 8, 0, PI * 2, 0, PI / 2), A.bauxite); load.scale.set(1.45, 0.75, 0.95); put(tray, load, 1.2, 0.1, 0);
    conveyor(G.prim, V(-42.6, 0.6, -7.4), V(-39.9, 4.2, -2.7), 0.8, A.bauxite, { speed: 1.1 });

    // ---- ball mill: a turning drum full of steel balls, fed with bauxite and caustic liquor ----
    put(G.prim, boxM(6.4, 0.5, 2.8, M.concrete), -36.8, 0.25, -2.6);
    [-39.0, -34.6].forEach(function (x) { put(G.prim, boxM(0.8, 1.7, 1.8, M.teal), x, 1.35, -2.6); });
    funnel(G.prim, -39.6, 3.7, -2.6, 0.95, 0.35, 1.0, M.teal);
    var mill = new THREE.Group(); put(G.prim, mill, -36.8, 2.45, -2.6);
    (function () {
      var shell = cylM(1.5, 1.5, 3.5, A.tankRed, 36); shell.rotation.z = PI / 2; mill.add(shell);
      [-1, 1].forEach(function (s) { var c = cylM(0.55, 1.5, 0.5, A.tankRed, 36); c.rotation.z = -s * PI / 2; put(mill, c, s * 2.0, 0, 0); var tr = cylM(0.42, 0.42, 0.7, M.steel, 20); tr.rotation.z = PI / 2; put(mill, tr, s * 2.5, 0, 0); });
      var gear = cylM(1.78, 1.78, 0.34, M.dark, 44); gear.rotation.z = PI / 2; put(mill, gear, 1.35, 0, 0);
      for (var r = 0; r < 4; r++) for (var i = 0; i < 12; i++) { var a = i / 12 * PI * 2, b = boxM(0.16, 0.12, 0.12, M.steel); put(mill, b, -1.4 + r * 0.72, Math.cos(a) * 1.52, Math.sin(a) * 1.52); b.rotation.x = a; }
    })();
    put(G.prim, boxM(1.3, 1.0, 0.9, M.blue), -34.6, 0.95, -0.7);                                 // motor and pinion
    pipe(G.prim, V(-34.0, 1.9, -2.6), V(-33.0, 1.2, -4.0), 0.2, A.tankRed);
    pipe(G.prim, V(-33.0, 1.2, -4.0), V(-33.0, 1.2, -9.4), 0.2, A.tankRed);
    pipe(G.prim, V(-33.0, 1.2, -9.4), V(-40.2, 1.6, -9.4), 0.2, A.tankRed);

    // ---- digesters: pressure vessels in series, then flash tanks that give the heat back as steam ----
    var DIG = [-40.4, -38.0, -35.6];
    DIG.forEach(function (x, i) {
      legs(G.prim, x, -10.6, 0.75, 2.6);
      domed(G.prim, x, -10.6, 0.98, 2.7, 12.4, A.tank);
      [4.6, 7.4, 10.2].forEach(function (y) { hoop(G.prim, x, y, -10.6, 1.0, 0.05, M.dark); });
      put(G.prim, cylM(0.26, 0.3, 0.9, M.blue, 16), x, 13.35, -10.6);
      if (i) pipe(G.prim, V(DIG[i - 1] + 0.6, 12.2, -10.0), V(x - 0.6, 3.2, -10.0), 0.16, A.tankRed);
    });
    beam(G.prim, V(-41.6, 9.0, -9.3), V(-34.4, 9.0, -9.3), 0.14, M.frame); railing(G.prim, V(-41.6, 9.0, -9.2), V(-34.4, 9.0, -9.2));
    legs(G.prim, -33.0, -10.8, 0.6, 3.4);
    domed(G.prim, -33.0, -10.8, 0.85, 3.8, 6.6, A.tank);
    pipe(G.prim, V(-34.8, 12.2, -10.4), V(-33.2, 6.9, -10.6), 0.18, A.tankRed);
    pipe(G.prim, V(-33.0, 7.0, -10.8), V(-33.0, 8.6, -10.8), 0.26, M.light);
    var flashSteam = smoke(G.prim, V(-33.0, 8.8, -10.8), { n: 12, life: 5, rise: 6, spread: 1.3, size: 3.0, opacity: 0.7, windX: 0.7, color: '#dfe5e9', map: PUFF });

    // ---- settler and washers: the red mud sinks, clear liquor runs over the rim ----
    var rakes = [];
    function settler(x, z, r, h) {
      put(G.prim, cylM(r, r, h, A.tank, 48, true), x, h / 2 + 0.25, z);
      put(G.prim, cylM(r + 0.12, r + 0.12, 0.22, M.grey, 48, true), x, h + 0.2, z);
      put(G.prim, cylM(r + 0.02, r * 0.85, 0.4, M.concrete, 48), x, 0.12, z);
      var liq = mesh(new THREE.CircleGeometry(r - 0.04, 48), A.liquor, true); liq.rotation.x = -PI / 2; liq.receiveShadow = true; put(G.prim, liq, x, h + 0.02, z);
      put(G.prim, cylM(0.42, 0.42, 0.7, A.mud, 24), x, h + 0.15, z);                              // feed well
      beam(G.prim, V(x - r - 0.1, h + 0.75, z), V(x + r + 0.1, h + 0.75, z), 0.26, M.frame);      // bridge
      railing(G.prim, V(x - r, h + 0.85, z + 0.12), V(x + r, h + 0.85, z + 0.12), 0.7);
      put(G.prim, boxM(0.7, 0.6, 0.7, M.blue), x, h + 1.15, z);
      var rk = new THREE.Group(); put(G.prim, rk, x, h + 0.1, z);
      beam(rk, V(0, 0, 0), V(r * 0.92, 0, 0), 0.12, M.yellow); beam(rk, V(0, 0, 0), V(-r * 0.92, 0, 0), 0.12, M.yellow);
      for (var i = 1; i < 5; i++) [-1, 1].forEach(function (s) { put(rk, boxM(0.08, 0.3, 0.4, M.yellow), s * r * 0.2 * i, -0.12, 0); });
      rakes.push(rk);
    }
    settler(-37.6, 4.4, 3.0, 2.3);
    settler(-31.2, 5.0, 2.1, 1.9);
    pipe(G.prim, V(-33.0, 3.6, -10.8), V(-33.0, 3.4, -4.6), 0.2, A.tankRed); pipe(G.prim, V(-33.0, 3.4, -4.6), V(-37.4, 3.5, 3.6), 0.2, A.tankRed);
    pipe(G.prim, V(-34.8, 0.45, 5.2), V(-33.2, 0.45, 5.2), 0.16, A.mud);

    // ---- bauxite residue: pressed to a cake and stacked dry ----
    (function press() {
      var x = -42.6, z = 5.6;
      put(G.prim, boxM(0.5, 1.6, 1.5, M.blue), x - 1.2, 0.8, z); put(G.prim, boxM(0.5, 1.6, 1.5, M.blue), x + 1.1, 0.8, z);
      for (var i = 0; i < 11; i++) put(G.prim, boxM(0.1, 1.2, 1.3, i % 2 ? A.mud : M.white), x - 0.85 + i * 0.17, 0.95, z);
      [-0.7, 0.7].forEach(function (d) { beam(G.prim, V(x - 1.2, 1.0, z + d), V(x + 1.1, 1.0, z + d), 0.12, M.dark); });
      conveyor(G.prim, V(x - 0.1, 0.55, z - 1.2), V(x - 1.4, 1.9, z - 2.4), 0.55, A.mud, { speed: 0.6 });
    })();
    pile(G.prim, -44.4, 2.6, 1.9, 1.7, A.mud, 1.2);

    // ---- precipitators: tall stirred tanks where white hydrate crystals grow on seed ----
    var PREC = [-30.9, -28.8, -26.7, -24.6];
    PREC.forEach(function (x, i) {
      put(G.prim, cylM(1.0, 1.0, 8.4, A.tank, 28), x, 4.9, -11.6);
      put(G.prim, mesh(new THREE.ConeGeometry(1.0, 0.8, 28), A.tank), x, 0.5, -11.6).rotation.x = PI;
      [2.6, 5.0, 7.4].forEach(function (y) { hoop(G.prim, x, y, -11.6, 1.02, 0.045, M.dark); });
      put(G.prim, cylM(0.98, 0.98, 0.06, A.hydrate, 28), x, 9.08, -11.6);
      put(G.prim, boxM(0.55, 0.7, 0.55, M.blue), x, 9.75, -11.6);
      if (i) pipe(G.prim, V(PREC[i - 1] + 0.8, 8.5 - i * 0.2, -10.8), V(x - 0.8, 8.3 - i * 0.2, -10.8), 0.18, M.light);
    });
    beam(G.prim, V(-31.9, 9.2, -10.5), V(-23.5, 9.2, -10.5), 0.14, M.frame); railing(G.prim, V(-31.9, 9.2, -10.4), V(-23.5, 9.2, -10.4));
    conveyor(G.prim, V(-24.0, 0.7, -9.2), V(-22.2, 5.2, -4.8), 0.7, A.hydrate, { speed: 0.9, geo: GRAIN, gap: 0.16 });

    // ---- calciner: a tower of cyclones round a fluidised-bed furnace, then the alumina silo ----
    var CX = -22.2, CZ = -3.2;
    (function () {
      [[-1.9, -1.6], [1.9, -1.6], [-1.9, 1.6], [1.9, 1.6]].forEach(function (c) { beam(G.prim, V(CX + c[0], 0, CZ + c[1]), V(CX + c[0], 16.4, CZ + c[1]), 0.24, M.light); });
      [4.2, 8.2, 12.2, 16.2].forEach(function (y) {
        [[-1.9, -1.6, 1.9, -1.6], [-1.9, 1.6, 1.9, 1.6], [-1.9, -1.6, -1.9, 1.6], [1.9, -1.6, 1.9, 1.6]].forEach(function (e) { beam(G.prim, V(CX + e[0], y, CZ + e[1]), V(CX + e[2], y, CZ + e[3]), 0.18, M.light); });
        railing(G.prim, V(CX - 1.9, y, CZ + 1.7), V(CX + 1.9, y, CZ + 1.7), 0.7);
      });
      domed(G.prim, CX - 0.75, CZ, 0.88, 2.4, 9.6, A.navy);                                       // furnace
      function cyclone(x, y, r) {
        put(G.prim, cylM(r, r, r * 1.7, A.navy, 24), x, y, CZ + 0.2); put(G.prim, cylM(r, 0.16, r * 1.9, A.navy, 24), x, y - r * 1.8, CZ + 0.2);
        put(G.prim, cylM(r * 0.4, r * 0.4, 0.8, A.navy, 16), x, y + r * 1.2, CZ + 0.2);
      }
      cyclone(CX + 1.0, 14.4, 0.78); cyclone(CX - 0.7, 12.6, 0.72); cyclone(CX + 1.0, 8.0, 0.72);
      pipe(G.prim, V(CX - 0.75, 10.2, CZ), V(CX + 0.7, 8.9, CZ), 0.3, A.navy); pipe(G.prim, V(CX + 1.0, 9.4, CZ), V(CX - 0.6, 13.0, CZ), 0.28, A.navy); pipe(G.prim, V(CX - 0.6, 14.0, CZ), V(CX + 0.7, 14.8, CZ), 0.28, A.navy);
      pipe(G.prim, V(CX + 1.0, 15.6, CZ), V(CX + 1.0, 18.6, CZ), 0.34, M.light);
      put(G.prim, boxM(0.9, 0.7, 0.9, M.red || A.red), CX - 0.75, 1.8, CZ + 0.7);                  // burner
    })();
    var calGlow = sprite('#ff9a40', 2.2, 0.8); put(G.prim, calGlow, CX - 0.75, 2.4, CZ + 1.4);
    var calSmoke = smoke(G.prim, V(CX + 1.0, 18.8, CZ), { n: 9, life: 7, rise: 6, spread: 1.4, size: 3.2, opacity: 0.4, windX: 1.0 });
    var SILO_X = -18.4, SILO_Z = -9.6;
    legs(G.prim, SILO_X, SILO_Z, 1.0, 3.6, M.frame);
    put(G.prim, cylM(1.35, 1.35, 6.4, M.white, 32), SILO_X, 7.4, SILO_Z); put(G.prim, mesh(new THREE.ConeGeometry(1.35, 0.7, 32), M.white), SILO_X, 10.95, SILO_Z); put(G.prim, mesh(new THREE.ConeGeometry(1.35, 1.6, 32), M.white), SILO_X, 3.4, SILO_Z).rotation.x = PI;
    pipe(G.prim, V(CX + 1.0, 5.6, CZ + 0.2), V(SILO_X - 0.4, 11.0, SILO_Z), 0.16, M.light);

    /* ======================================================================
       PRIMARY ROUTE, part 2: the smelter (Hall-Héroult)
       ====================================================================== */
    // ---- anode plant: baking furnace with glowing flues, and baked anodes with their rods ----
    function anodeBlock(parent, x, y, z, s, rod) {
      var g = new THREE.Group(); put(parent, g, x, y, z);
      put(g, boxM(1.5 * s, 0.95 * s, 1.0 * s, A.carbon), 0, 0.475 * s, 0);
      put(g, boxM(0.05 * s, 0.4 * s, 1.02 * s, M.dark), 0, 0.2 * s, 0);                            // slot underneath, for the gas
      [-0.42, 0, 0.42].forEach(function (d) { put(g, cylM(0.09 * s, 0.09 * s, 0.4 * s, M.steel, 10), d * s, 1.1 * s, 0); });
      put(g, boxM(1.1 * s, 0.16 * s, 0.18 * s, M.steel), 0, 1.35 * s, 0);
      put(g, boxM(0.15 * s, (rod || 1.7) * s, 0.15 * s, A.alu), 0, (1.4 + (rod || 1.7) / 2) * s, 0);
      return g;
    }
    var FLUE = new THREE.MeshBasicMaterial(); FLUE.color.setRGB(2.2, 0.8, 0.2);
    put(G.prim, boxM(6.4, 1.3, 2.8, M.brick), -24.2, 0.65, 5.4);
    for (var fl = 0; fl < 6; fl++) { put(G.prim, boxM(0.72, 0.06, 2.1, fl === 2 || fl === 3 ? FLUE : A.carbon), -26.85 + fl * 1.06, 1.32, 5.4); }
    put(G.prim, boxM(0.5, 0.7, 3.0, M.yellow), -24.2, 1.75, 5.4);                                 // burner bridge
    var bakeGlow = sprite('#ff8a30', 4.2, 0.75); put(G.prim, bakeGlow, -24.2, 1.6, 6.3);
    [[-19.6, 5.0], [-17.6, 5.0], [-18.6, 7.0]].forEach(function (p) { anodeBlock(G.prim, p[0], 0.12, p[1], 1.0, 1.7); put(G.prim, boxM(1.7, 0.12, 1.2, M.rust), p[0], 0.06, p[1]); });

    // ---- power supply: transformers, rectifier hall and the aluminium busbars to the cells ----
    function transformer(x, z) {
      put(G.prim, boxM(1.5, 1.9, 1.5, M.grey), x, 1.15, z); put(G.prim, boxM(1.9, 0.25, 1.9, M.concrete), x, 0.12, z);
      for (var i = 0; i < 6; i++) put(G.prim, boxM(0.07, 1.5, 0.45, M.dark), x - 0.6 + i * 0.24, 1.15, z + 0.95);
      [-0.45, 0, 0.45].forEach(function (d) { for (var k = 0; k < 4; k++) put(G.prim, cylM(0.12 - 0.012 * k, 0.15 - 0.012 * k, 0.16, M.brick, 12), x + d, 2.2 + k * 0.17, z); });
      var ct = cylM(0.3, 0.3, 1.3, M.grey, 16); ct.rotation.z = PI / 2; put(G.prim, ct, x, 2.75, z - 0.75);
    }
    transformer(-18.9, -2.0);
    put(G.prim, boxM(2.3, 3.3, 3.2, M.clad), -16.2, 1.65, -2.6); put(G.prim, boxM(2.5, 0.2, 3.4, M.grey), -16.2, 3.4, -2.6);
    put(G.prim, boxM(0.9, 1.5, 0.06, M.yellow), -16.5, 0.95, -0.97); put(G.prim, boxM(0.5, 0.5, 0.06, M.dark), -15.6, 2.4, -0.97);
    (function pylon() {
      var x = -21.4, z = -14.6;
      [[-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]].forEach(function (c) { beam(G.prim, V(x + c[0], 0, z + c[1]), V(x + c[0] * 0.15, 15, z + c[1] * 0.15), 0.14, M.grey); });
      [2.5, 5, 7.5, 10, 12].forEach(function (y) { var k = 1 - y / 15 * 0.85; beam(G.prim, V(x - 0.7 * k, y, z), V(x + 0.7 * k, y + 1.2, z), 0.07, M.grey); beam(G.prim, V(x + 0.7 * k, y, z), V(x - 0.7 * k, y + 1.2, z), 0.07, M.grey); });
      [11.4, 13.6].forEach(function (y) { beam(G.prim, V(x - 1.8, y, z), V(x + 1.8, y, z), 0.12, M.grey); });
      [-1.6, 0, 1.6].forEach(function (d, i) { beam(G.prim, V(x + d, 11.2, z), V(-19.35 + i * 0.45, 2.95, -2.0), 0.03, M.dark); });
    })();
    // busbars: rectifier → cell line
    [0, 1, 2].forEach(function (i) { beam(G.prim, V(-15.1, 1.45 + i * 0.32, -1.6), V(-14.2, 1.45 + i * 0.32, -1.6), 0.22, A.alu); });

    // ---- the cells: pots stand side by side; the front one is cut open ----
    var PX = -5.4, PW = 7.0, ZF = 2.2, ZB = -5.6, ZM = (ZF + ZB) / 2, ZL = ZF - ZB;      // cut pot: centre, width, front and back
    var pot = new THREE.Group(); put(G.prim, pot, PX, 0, 0);
    var Y_CAT = 2.0, Y_MET = 2.75, Y_BATH = 3.2, Y_TOP = 3.72;                              // top of cathode, metal, bath, shell
    var ANX = 1.62, ANW = 2.3, ANB = 3.02;                                                  // anode centre, width, underside
    (function () {
      function layer(x0, x1, y0, y1, mat, inset) { return put(pot, boxM(x1 - x0, y1 - y0, ZL - (inset || 0), mat), (x0 + x1) / 2, (y0 + y1) / 2, ZM - (inset || 0) / 2); }
      var h = PW / 2;
      [-2.4, 0, 2.4].forEach(function (x) { put(pot, boxM(0.5, 0.75, ZL - 0.6, M.concrete), x, 0.37, ZM); });
      layer(-h, h, 0.75, 0.9, M.shell); layer(-h, -h + 0.16, 0.9, Y_TOP, M.shell); layer(h - 0.16, h, 0.9, Y_TOP, M.shell);
      for (var r = 0; r < 5; r++) [-1, 1].forEach(function (s) { put(pot, boxM(0.22, 2.9, 0.22, M.shell), s * (h + 0.1), 2.2, ZF - 0.2 - r * 1.85); });   // cradle ribs
      layer(-h + 0.16, h - 0.16, 0.9, 1.22, A.insulation); layer(-h + 0.16, h - 0.16, 1.22, 1.5, A.refractory);
      layer(-h + 0.5, h - 0.5, 1.5, Y_CAT, A.cathode);
      layer(-h + 0.16, -h + 0.5, 1.5, Y_TOP - 0.1, A.carbon); layer(h - 0.5, h - 0.16, 1.5, Y_TOP - 0.1, A.carbon);   // side lining
      for (var c = 0; c < 6; c++) { var bar = boxM(PW + 1.3, 0.17, 0.2, M.steel); put(pot, bar, 0, 1.68, ZF - 0.04 - c * 1.42); }                       // collector bars
      [-1, 1].forEach(function (s) { put(pot, boxM(0.28, 0.4, ZL - 0.4, A.alu), s * (h + 0.72), 1.68, ZM); });                                          // cathode busbars
    })();
    var potMetal = mesh(new THREE.BoxGeometry(PW - 1.0, Y_MET - Y_CAT, ZL - 0.02), MELT_HOT, true); put(pot, potMetal, 0, (Y_CAT + Y_MET) / 2, ZM);
    var potBath = mesh(new THREE.BoxGeometry(PW - 1.0, Y_BATH - Y_MET, ZL - 0.02), BATHGLOW, true); put(pot, potBath, 0, (Y_MET + Y_BATH) / 2, ZM);
    (function () {            // frozen ledge on both side walls, and crust with alumina cover on top
      function prism(pts, mat, z0, z1) {
        var s = new THREE.Shape(); pts.forEach(function (p, i) { if (i) s.lineTo(p[0], p[1]); else s.moveTo(p[0], p[1]); });
        var g = new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false }); var m = mesh(g, mat); m.position.z = z0; pot.add(m); return m;
      }
      var h = PW / 2 - 0.5;
      [-1, 1].forEach(function (s) {
        prism([[s * h, Y_CAT], [s * (h - 0.62), Y_CAT], [s * (h - 0.3), Y_CAT + 0.35], [s * (h - 0.16), Y_MET], [s * (h - 0.34), Y_BATH], [s * h, Y_BATH]], A.ledge, ZB + 0.01, ZF + 0.012);
        prism([[s * (h + 0.02), Y_BATH - 0.02], [s * (ANX + ANW / 2 - 0.02), Y_BATH - 0.02], [s * (ANX + ANW / 2 - 0.02), Y_BATH + 0.95], [s * (h - 0.1), Y_BATH + 0.75], [s * (h + 0.3), Y_BATH + 0.45], [s * (h + 0.3), Y_BATH + 0.2]], A.crust, ZB, ZF + 0.006);
      });
      // cover between the two anode rows, with the hole of the feeder in the middle
      prism([[-(ANX - ANW / 2 + 0.02), Y_BATH + 0.02], [-0.2, Y_BATH + 0.02], [-0.26, Y_BATH + 0.5], [-(ANX - ANW / 2 + 0.02), Y_BATH + 0.7]], A.crust, ZB, ZF + 0.004);
      prism([[ANX - ANW / 2 + 0.02, Y_BATH + 0.02], [0.2, Y_BATH + 0.02], [0.26, Y_BATH + 0.5], [ANX - ANW / 2 + 0.02, Y_BATH + 0.7]], A.crust, ZB, ZF + 0.004);
    })();
    var potAnodes = [];
    for (var ar = 0; ar < 4; ar++) [-1, 1].forEach(function (s) {
      var g = new THREE.Group(); put(pot, g, s * ANX, 0, ZF - 0.86 - ar * 1.92);
      var ht = 1.5 - 0.16 * ((ar * 2 + (s > 0 ? 1 : 0)) % 4);                              // anodes of different age: the old ones are thin
      put(g, boxM(ANW, ht, 1.74, A.carbon), 0, ANB + ht / 2, 0);
      if (ar === 0) put(g, boxM(0.09, 0.42, 1.76, BATHGLOW), 0, ANB + 0.2, 0.006);
      [-0.6, 0, 0.6].forEach(function (d) { put(g, cylM(0.13, 0.13, 0.5, M.steel, 12), d, ANB + ht + 0.18, 0); });
      put(g, boxM(1.6, 0.2, 0.26, M.steel), 0, ANB + ht + 0.5, 0);
      put(g, boxM(0.22, 8.0 - (ANB + ht + 0.55), 0.22, A.alu), 0, (8.0 + ANB + ht + 0.55) / 2, 0);
      put(g, boxM(0.5, 0.42, 0.42, M.dark), s * -0.02, 7.45, 0);                            // clamp on the anode beam
      potAnodes.push(g);
    });
    [-1, 1].forEach(function (s) { put(pot, boxM(0.24, 0.62, ZL + 0.5, A.alu), s * (ANX - 0.3), 7.45, ZM); });      // anode beams (busbars)
    // superstructure with alumina hopper, crust breaker and feeder
    put(pot, boxM(1.7, 1.25, ZL - 0.6, M.blue), 0, 8.35, ZM);
    put(pot, boxM(1.74, 0.16, ZL - 0.5, M.yellow), 0, 7.68, ZM);
    funnel(pot, 0, 7.15, ZF - 1.0, 0.62, 0.2, 0.9, M.grey);
    var chisel = new THREE.Group(); put(pot, chisel, 0, 5.6, ZF - 0.55);
    put(chisel, cylM(0.09, 0.09, 2.3, M.steel, 12), 0, 0.6, 0); put(chisel, cylM(0.15, 0.06, 0.4, M.dark, 12), 0, -0.7, 0);
    put(pot, cylM(0.22, 0.22, 1.0, M.yellow, 16), 0, 7.2, ZF - 0.55);
    var feed = makeStream(G.prim, 0.075, POWDER, '#ffffff'); feed.noGlow = true;
    // hoods: glass on the cut pot, so the anodes stay visible
    [-1, 1].forEach(function (s) { var hd = new THREE.Mesh(new THREE.PlaneGeometry(ZL, 4.2), GLASS); hd.rotation.y = PI / 2; var piv = new THREE.Group(); put(pot, piv, s * (PW / 2 - 0.1), Y_TOP, ZM); hd.position.y = 2.05; piv.add(hd); piv.rotation.z = s * 0.42; });
    var potGlow = sprite('#ff6a18', 4.6, 0.26); put(pot, potGlow, 0, 3.3, ZF + 0.4);
    // bubbles of CO2 under and beside the anodes, on the cut face
    var BUB = new THREE.MeshBasicMaterial(); BUB.color.setRGB(1.6, 1.15, 0.7);
    var bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), BUB, 46); pot.add(bubbles);
    var bubInfo = []; for (var bu = 0; bu < 46; bu++) bubInfo.push({ s: bu % 2 ? 1 : -1, k: rnd(), sp: rr(0.16, 0.3), r: rr(0.028, 0.06), side: rnd() < 0.5 ? -1 : 1 });
    // two closed pots beside it, linked by busbars: this is how a potline looks
    function closedPot(x, w) {
      var h = w / 2, g = new THREE.Group(); put(G.prim, g, x, 0, 0);
      [-1, 1].forEach(function (s) { put(g, boxM(0.45, 0.75, ZL - 1.4, M.concrete), s * h * 0.6, 0.37, ZM - 0.5); });
      put(g, boxM(w, 2.7, ZL - 0.8, M.shell), 0, 2.1, ZM - 0.4);
      for (var r = 0; r < 4; r++) put(g, boxM(0.2, 2.7, 0.2, M.dark), -h * 0.75 + r * h * 0.5, 2.1, ZF - 0.72);
      var shape = new THREE.Shape(); shape.moveTo(-h, 3.45); shape.lineTo(h, 3.45); shape.lineTo(0.8, 7.2); shape.lineTo(-0.8, 7.2); shape.lineTo(-h, 3.45);
      var hood = mesh(new THREE.ExtrudeGeometry(shape, { depth: ZL - 1.0, bevelEnabled: false }), A.aluDull); hood.position.z = ZB + 0.1; g.add(hood);
      for (var k = -2; k <= 2; k++) put(g, boxM(0.05, 3.2, 0.05, M.dark), k * h * 0.27, 4.9, ZF - 0.86);
      put(g, boxM(1.5, 1.1, ZL - 1.2, M.blue), 0, 7.8, ZM - 0.4);
      return g;
    }
    closedPot(-12.2, 4.6);
    var TAPH = V(-12.2, 3.2, 1.3);
    put(G.prim, boxM(1.0, 0.9, 0.08, M.dark), TAPH.x, 3.95, 1.42);                          // the open tapping door
    var tapGlow = sprite('#ff9040', 2.0, 0.75); put(G.prim, tapGlow, TAPH.x, 3.9, 1.7);
    [-0.7, 0.1, 0.9].forEach(function (z) { beam(G.prim, V(-10.2, 1.7, z - 1.6), V(-9.5, 1.7, z - 1.6), 0.3, A.alu); beam(G.prim, V(-9.6, 1.7, z - 1.6), V(-9.6, 6.9, z - 1.6), 0.22, A.alu); beam(G.prim, V(-9.6, 6.9, z - 1.6), V(-7.0, 7.4, z - 1.6), 0.22, A.alu); });
    // alumina line from the silo along the pots
    pipe(G.prim, V(SILO_X, 2.6, SILO_Z), V(-15.4, 9.5, -6.6), 0.16, M.light);
    pipe(G.prim, V(-15.4, 9.5, -6.6), V(-4.0, 9.5, -6.6), 0.16, M.light); pipe(G.prim, V(PX, 9.5, -6.6), V(PX, 9.0, -4.6), 0.16, M.light); pipe(G.prim, V(-12.2, 9.5, -6.6), V(-12.2, 8.4, -4.6), 0.16, M.light);

    // ---- gas treatment centre: pot gas meets fresh alumina, bag filters, clean stack ----
    var GX = 2.6, GZ = -12.8;
    gasPipe(G.prim, V(-12.2, 8.6, -6.2), V(-9.4, 9.6, -9.6), 0.42, '#d9dcde', '#e0862f');
    gasPipe(G.prim, V(PX, 8.6, -5.4), V(-4.4, 9.6, -9.6), 0.42, '#d9dcde', '#e0862f');
    gasPipe(G.prim, V(-9.4, 9.6, -9.6), V(-1.9, 9.6, -10.8), 0.5, '#d9dcde', '#e0862f');
    gasPipe(G.prim, V(-1.9, 9.6, -10.8), V(-1.9, 6.2, -12.2), 0.5, '#d9dcde', '#e0862f');
    function filterHouse(parent, x) {
      put(parent, boxM(5.6, 4.2, 2.6, M.clad), x, 8.6, GZ); put(parent, boxM(5.8, 0.25, 2.8, M.frame), x, 10.8, GZ); put(parent, boxM(5.8, 0.25, 2.8, M.frame), x, 6.5, GZ);
      for (var i = 0; i < 4; i++) funnel(parent, x - 2.1 + i * 1.4, 5.75, GZ, 0.94, 0.2, 1.4, M.grey);
      [[-2.7, 1.2], [2.7, 1.2], [-2.7, -1.2], [2.7, -1.2]].forEach(function (c) { beam(parent, V(x + c[0], 0, GZ + c[1]), V(x + c[0], 6.6, GZ + c[1]), 0.24, M.frame); });
      put(parent, cylM(0.6, 0.78, 19, M.light, 22), x + 4.4, 9.5, GZ - 1.4); stackBands(parent, x + 4.4, GZ - 1.4, 19, 0.64);
      pipe(parent, V(x + 2.8, 9.4, GZ), V(x + 4.4, 9.4, GZ - 1.3), 0.42, M.light);
      return smoke(parent, V(x + 4.4, 19.3, GZ - 1.4), { n: 6, life: 8, rise: 6, spread: 1.2, size: 2.6, opacity: 0.18, windX: 0.9 });
    }
    put(G.prim, cylM(0.72, 0.72, 5.4, M.light, 22), -1.9, 5.4, -12.4); pipe(G.prim, V(-1.6, 7.6, -12.4), V(0.0, 8.2, -12.6), 0.45, M.light);       // reactor: gas meets fresh alumina
    var gtcSmoke = filterHouse(G.prim, GX);

    /* ======================================================================
       RECYCLED ROUTE: scrap to liquid metal
       ====================================================================== */
    // ---- scrap yard: baled cans, profiles, shredder feed ----
    (function () {
      var n = 220, heap = new THREE.InstancedMesh(UNIT_BOX, std(0xffffff, 0.42, 0.7), n), c = new THREE.Color();
      for (var i = 0; i < n; i++) {
        var a = rr(0, PI * 2), d = Math.sqrt(rnd()), x = -45.2 + Math.cos(a) * d * 3.8, z = -11.0 + Math.sin(a) * d * 2.8, y = 2.7 * Math.pow(1 - d, 1.1) * rnd() + 0.1;
        tQ.setFromEuler(new THREE.Euler(rr(0, 3), rr(0, 3), rr(0, 3)));
        tM.compose(tV.set(x, y, z), tQ, tV2.set(rr(0.25, 1.2), rr(0.05, 0.22), rr(0.15, 0.55)));
        heap.setMatrixAt(i, tM); heap.setColorAt(i, rnd() < 0.72 ? c.setHSL(rr(0.55, 0.62), rr(0.02, 0.1), rr(0.62, 0.86)) : c.setHSL(rnd(), rr(0.4, 0.75), rr(0.4, 0.6)));
      }
      heap.castShadow = heap.receiveShadow = true; G.rec.add(heap);
      var cans = tex(makeCanvas(128, 128, function (g, w, h) {      // the side of a bale: hundreds of crushed cans
        g.fillStyle = '#b9bec3'; g.fillRect(0, 0, w, h);
        var cols = ['#d8dde1', '#c9423a', '#3a6fb8', '#e6e9ec', '#4b9a63', '#d9a43a', '#9aa1a7', '#eef0f2', '#7c848b'];
        for (var i = 0; i < 520; i++) { g.fillStyle = cols[Math.floor(rnd() * cols.length)]; g.save(); g.translate(rr(0, w), rr(0, h)); g.rotate(rr(0, 3)); g.fillRect(-5, -2, rr(5, 11), rr(2, 5)); g.restore(); }
      }));
      var bale = std(0xffffff, 0.55, 0.45, { map: cans });
      [[-47.0, 0, -5.0], [-45.2, 0, -5.0], [-43.4, 0, -5.0], [-46.1, 1.35, -5.0], [-44.3, 1.35, -5.0], [-45.2, 2.7, -5.0]].forEach(function (p) { var b = boxM(1.7, 1.3, 1.6, bale); put(G.rec, b, p[0], p[1] + 0.67, p[2]); b.rotation.y = rr(-0.06, 0.06); });
      for (var k = 0; k < 14; k++) { var pr = boxM(4.6, 0.12, 0.22, A.alu); put(G.rec, pr, -45.2 + rr(-0.15, 0.15), 0.35 + Math.floor(k / 5) * 0.24, -1.6 + (k % 5) * 0.34); }   // old window profiles
      [-46.6, -43.8].forEach(function (x) { put(G.rec, boxM(0.2, 0.28, 2.0, M.rust), x, 0.14, -0.9); });
    })();

    // ---- shredder, magnet, eddy-current drum and X-ray sorter ----
    conveyor(G.rec, V(-42.0, 0.7, -8.4), V(-39.9, 4.6, -5.0), 0.9, A.aluDull, { speed: 1.0, geo: UNIT_BOX && new THREE.BoxGeometry(0.34, 0.1, 0.24) });
    put(G.rec, boxM(2.9, 2.5, 2.6, A.green), -39.2, 1.6, -4.0); funnel(G.rec, -39.2, 3.7, -4.0, 1.5, 0.95, 1.5, A.green);
    var rotorS = new THREE.Group(); put(G.rec, rotorS, -39.2, 1.9, -2.62);
    (function () { var w = cylM(0.8, 0.8, 0.16, M.dark, 28); w.rotation.x = PI / 2; rotorS.add(w); for (var i = 0; i < 4; i++) { var b = boxM(1.4, 0.16, 0.2, M.yellow); b.rotation.z = i * PI / 4; b.position.z = 0.02; rotorS.add(b); } })();
    var SHRED = new THREE.BoxGeometry(0.22, 0.05, 0.16);
    conveyor(G.rec, V(-37.6, 0.8, -4.0), V(-35.0, 2.5, -4.0), 1.0, A.aluDull, { speed: 1.2, geo: SHRED, gap: 0.2 });
    conveyor(G.rec, V(-35.0, 2.5, -4.0), V(-25.6, 2.5, -4.0), 1.1, A.aluDull, { speed: 1.2, geo: SHRED, gap: 0.2 });
    (function () {
      put(G.rec, boxM(1.4, 0.6, 1.9, A.red), -33.6, 3.75, -4.0); [-0.6, 0.6].forEach(function (d) { beam(G.rec, V(-33.6 + d, 0, -5.0), V(-33.6 + d, 4.1, -5.0), 0.14, M.frame); });     // overband magnet
      put(G.rec, boxM(2.0, 1.9, 1.9, A.navy), -30.4, 3.2, -4.0); put(G.rec, boxM(1.2, 0.5, 0.05, std(0x9fe0ff, 0.2, 0.1, { emissive: new THREE.Color(0x3fb8ff), emissiveIntensity: 0.9 })), -30.4, 3.5, -3.03);      // X-ray sorter
      put(G.rec, boxM(0.5, 0.5, 0.5, M.yellow), -30.4, 4.4, -4.0);
      var bins = [[-33.6, A.red, M.rust], [-30.6, M.blue, M.copper], [-28.2, M.teal, A.aluDull]];
      bins.forEach(function (b) { put(G.rec, boxM(1.7, 0.9, 1.3, b[1]), b[0], 0.45, -2.2); var hp = mesh(new THREE.SphereGeometry(0.62, 14, 6, 0, PI * 2, 0, PI / 2), b[2]); hp.scale.set(1.15, 0.55, 0.85); put(G.rec, hp, b[0], 0.88, -2.2); });
      put(G.rec, boxM(0.4, 0.06, 1.1, M.steel), -33.6, 1.9, -2.9).rotation.x = 0.7; put(G.rec, boxM(0.4, 0.06, 1.1, M.steel), -30.6, 1.9, -2.9).rotation.x = 0.7;
    })();
    var eddy = cylM(0.55, 0.55, 1.2, M.copper, 24); eddy.rotation.x = PI / 2; put(G.rec, eddy, -28.2, 2.05, -4.0);

    // ---- decoater: a slowly turning kiln that burns off lacquer below the melting point ----
    conveyor(G.rec, V(-25.4, 1.2, -4.4), V(-25.8, 5.6, -9.2), 0.8, A.aluDull, { speed: 1.0, geo: SHRED, gap: 0.2 });
    var kiln = new THREE.Group(); put(G.rec, kiln, -21.6, 4.1, -9.8); kiln.rotation.z = -0.07;
    var kilnTube = new THREE.Group(); kiln.add(kilnTube);
    (function () {
      var t = cylM(1.1, 1.1, 7.2, A.tankRed, 32); t.rotation.z = PI / 2; kilnTube.add(t);
      [-2.3, 2.3].forEach(function (x) { var r = cylM(1.28, 1.28, 0.34, M.steel, 40); r.rotation.z = PI / 2; put(kilnTube, r, x, 0, 0); });
      for (var i = 0; i < 6; i++) { var b = boxM(6.4, 0.06, 0.1, M.dark), a = i / 6 * PI * 2; put(kilnTube, b, 0, Math.cos(a) * 1.11, Math.sin(a) * 1.11); b.rotation.x = a; }
      put(G.rec, boxM(1.5, 2.9, 2.6, M.grey), -25.7, 4.3, -9.8); put(G.rec, boxM(1.3, 2.7, 2.5, M.grey), -17.7, 3.7, -9.8);
      [-23.9, -19.3].forEach(function (x) { put(G.rec, boxM(1.0, 2.7, 2.2, M.concrete), x, 1.35, -9.8); });
      put(G.rec, boxM(1.0, 2.8, 1.6, M.concrete), -25.7, 1.4, -9.8); put(G.rec, boxM(1.0, 2.4, 1.6, M.concrete), -17.7, 1.2, -9.8);
      put(G.rec, cylM(0.95, 0.95, 5.0, M.brick, 24), -25.7, 8.2, -11.6); put(G.rec, cylM(0.5, 0.95, 0.9, M.brick, 24), -25.7, 11.1, -11.6);   // afterburner
      pipe(G.rec, V(-25.7, 5.6, -10.2), V(-25.7, 6.6, -11.2), 0.42, M.grey);
    })();
    var abGlow = sprite('#ff9a40', 2.6, 0.8); put(G.rec, abGlow, -25.7, 6.9, -10.5);
    gasPipe(G.rec, V(-25.7, 11.5, -11.6), V(-19.0, 12.0, -13.6), 0.34, '#d9dcde', '#e0862f');
    gasPipe(G.rec, V(-19.0, 12.0, -13.6), V(-0.2, 9.8, -13.2), 0.34, '#d9dcde', '#e0862f');
    conveyor(G.rec, V(-16.8, 2.2, -8.8), V(-9.2, 3.4, -4.4), 0.8, A.aluDull, { speed: 1.2, geo: SHRED, gap: 0.22 });

    // ---- tilting rotary furnace, melting under a bath of salt ----
    var RFX = -14.6, RFZ = 1.0;
    put(G.rec, boxM(5.0, 0.5, 3.6, M.concrete), RFX, 0.25, RFZ);
    [-1.5, 1.5].forEach(function (z) { [-1.5, 1.2].forEach(function (x) { beam(G.rec, V(RFX + x, 0.5, RFZ + z), V(RFX + x, 1.6, RFZ + z), 0.3, M.frame); }); });
    var rfTilt = new THREE.Group(); put(G.rec, rfTilt, RFX - 0.2, 2.9, RFZ);
    var rfDrum = new THREE.Group(); rfTilt.add(rfDrum);
    var RF_IN = new THREE.MeshStandardMaterial({ color: 0x3a1a0c, emissive: 0xff6a1c, emissiveIntensity: 1.25, roughness: 0.9, side: THREE.BackSide });
    (function () {
      var pts = [[0, -2.3], [1.2, -2.3], [1.75, -1.8], [1.75, 0.9], [1.05, 2.1], [0.95, 2.1]];
      var sh = lathe(pts, M.grey, 40); sh.rotation.z = -PI / 2; rfDrum.add(sh); sh.material = std(0xaeb4b9, 0.45, 0.6, { side: THREE.DoubleSide });
      var inn = new THREE.Mesh(new THREE.LatheGeometry([[0, -1.9], [1.4, -1.5], [1.45, 0.8], [0.94, 2.09]].map(function (p) { return new THREE.Vector2(p[0], p[1]); }), 36), RF_IN); inn.rotation.z = -PI / 2; rfDrum.add(inn);
      [-1.2, 0.5].forEach(function (x) { var r = cylM(1.92, 1.92, 0.3, M.dark, 44); r.rotation.z = PI / 2; put(rfDrum, r, x, 0, 0); });
      for (var i = 0; i < 20; i++) { var a = i / 20 * PI * 2, b = boxM(0.3, 0.16, 0.16, M.steel); put(rfDrum, b, -0.35, Math.cos(a) * 1.78, Math.sin(a) * 1.78); b.rotation.x = a; }
    })();
    var rfGlow = sprite('#ff8a30', 3.8, 0.85); put(rfTilt, rfGlow, 2.3, 0, 0.6);
    var rfDoor = new THREE.Group(); put(G.rec, rfDoor, RFX + 2.6, 2.9, RFZ);
    (function () { var d = cylM(1.1, 1.1, 0.35, M.dark, 32); d.rotation.z = PI / 2; rfDoor.add(d); var bn = cylM(0.2, 0.26, 1.1, M.blue, 16); bn.rotation.z = PI / 2; put(rfDoor, bn, 0.6, 0.15, 0); put(rfDoor, boxM(0.25, 0.25, 2.8, M.frame), 0.25, 1.2, -1.4); pipe(rfDoor, V(1.1, 0.15, 0), V(1.1, 0.15, -2.6), 0.09, M.yellow); })();
    beam(G.rec, V(RFX + 2.85, 0, RFZ - 2.8), V(RFX + 2.85, 4.4, RFZ - 2.8), 0.32, M.frame);
    var rfStream = makeStream(G.rec, 0.13, AL_STREAM, '#ffb080');
    // extraction hood over the furnace mouth
    funnel(G.rec, RFX + 2.6, 6.4, RFZ - 0.4, 1.7, 0.6, 1.3, M.grey);
    gasPipe(G.rec, V(RFX + 2.6, 7.0, RFZ - 0.4), V(RFX + 2.6, 11.2, RFZ - 0.4), 0.38, '#d9dcde', '#e0862f');
    gasPipe(G.rec, V(RFX + 2.6, 11.2, RFZ - 0.4), V(-9.8, 10.9, -13.4), 0.38, '#d9dcde', '#e0862f');
    var rfSmoke = smoke(G.rec, V(RFX + 2.5, 4.4, RFZ), { n: 9, life: 2.6, rise: 2.2, spread: 0.6, size: 1.5, opacity: 0.5, windX: 0.1, color: '#e4e2de', map: PUFF });
    // salt bags and hopper
    [[-18.4, 0], [-18.4, 1.05]].forEach(function (p) { put(G.rec, boxM(1.1, 1.0, 1.1, M.white), p[0], p[1] + 0.5, 3.4); }); put(G.rec, boxM(1.1, 1.0, 1.1, M.white), -17.1, 0.5, 3.9);

    // ---- twin-chamber furnace: coated scrap goes under in the side well, no salt needed ----
    var TCX = -5.6, TCZ = -2.6;
    (function () {
      put(G.rec, boxM(6.4, 0.6, 5.0, M.concrete), TCX, 0.3, TCZ);
      put(G.rec, boxM(6.0, 3.6, 4.4, M.light), TCX, 2.4, TCZ); put(G.rec, boxM(6.2, 0.35, 4.6, M.frame), TCX, 4.35, TCZ);
      [-2.9, 0.05, 2.9].forEach(function (x) { put(G.rec, boxM(0.2, 3.6, 0.2, M.frame), TCX + x, 2.4, TCZ + 2.28); });
      put(G.rec, cylM(0.5, 0.5, 6.4, M.light, 20), TCX + 2.3, 7.4, TCZ - 1.6);
      gasPipe(G.rec, V(TCX + 2.3, 10.4, TCZ - 1.6), V(TCX + 2.6, 10.1, -13.2), 0.34, '#d9dcde', '#e0862f');
    })();
    var TC_IN = hot(1.2, 0xff6a1c);
    put(G.rec, boxM(2.1, 1.3, 0.1, TC_IN), TCX - 1.35, 2.1, TCZ + 2.2); put(G.rec, boxM(2.0, 0.34, 0.12, MELT_HOT), TCX - 1.35, 1.6, TCZ + 2.22);
    put(G.rec, boxM(2.1, 1.3, 0.1, M.dark), TCX + 1.45, 2.1, TCZ + 2.22);
    var tcDoor = boxM(2.2, 1.45, 0.16, A.aluDull); put(G.rec, tcDoor, TCX - 1.35, 3.3, TCZ + 2.36);
    var tcGlow = sprite('#ff8a30', 3.2, 0.7); put(G.rec, tcGlow, TCX - 1.35, 2.1, TCZ + 2.7);

    // ---- salt slag cooling in pans, and the bag filter for the fume ----
    var SLAGHOT = new THREE.MeshStandardMaterial({ color: 0x3a332c, emissive: 0xff5a18, emissiveIntensity: 0.8, roughness: 0.95 });
    [-8.3, -5.7, -3.1].forEach(function (x, i) {
      var p = mesh(new THREE.CylinderGeometry(1.15, 0.8, 0.95, 4, 1, true), M.iron); p.rotation.y = PI / 4; put(G.rec, p, x, 0.6, 5.6);
      put(G.rec, boxM(1.1, 0.1, 1.1, M.iron), x, 0.15, 5.6);
      var top = mesh(new THREE.SphereGeometry(0.72, 16, 6, 0, PI * 2, 0, PI / 2), i ? A.salt : SLAGHOT); top.scale.set(1.0, 0.45, 1.0); put(G.rec, top, x, 0.85, 5.6);
    });
    var slagGlow = sprite('#ff7a2a', 2.0, 0.7); put(G.rec, slagGlow, -8.3, 1.4, 6.0);
    var slagSmoke = smoke(G.rec, V(-8.3, 1.3, 5.6), { n: 6, life: 3.4, rise: 2.4, spread: 0.6, size: 1.3, opacity: 0.4, windX: 0.2, color: '#e6e4df' });
    var fumeSmoke = filterHouse(G.rec, GX); put(G.rec, boxM(1.0, 0.9, 1.0, M.white), GX - 1.2, 0.45, -11.6);

    /* ======================================================================
       the transfer crucible: vacuum ladle with a siphon in the primary route, open ladle in the recycled route
       ====================================================================== */
    var tapCrane = makeCrane(G.both);
    var cru = new THREE.Group(); G.both.add(cru);
    (function () {
      var pts = [[0, 0], [0.95, 0], [1.08, 0.12], [1.12, 1.9], [1.2, 1.98], [1.2, 2.1], [1.02, 2.1], [0.98, 0.3], [0, 0.3]];
      cru.add(lathe(pts, std(0x8d8478, 0.7, 0.35), 32)); cru.children[0].material.side = THREE.DoubleSide;
      [0.5, 1.4].forEach(function (y) { hoop(cru, 0, y, 0, 1.12, 0.06, M.dark); });
      [-1, 1].forEach(function (k) { var tr = cylM(0.15, 0.15, 0.4, M.steel, 12); tr.rotation.x = PI / 2; put(cru, tr, 0, 1.5, k * 1.24); beam(cru, V(0, 1.5, k * 1.4), V(0, 3.7, k * 1.4), 0.12, M.dark); });
      beam(cru, V(0, 3.7, -1.45), V(0, 3.7, 1.45), 0.24, M.dark);
    })();
    var cruLid = new THREE.Group(); cru.add(cruLid);
    (function () {
      put(cruLid, cylM(1.18, 1.18, 0.16, M.frame, 32), 0, 2.18, 0); var d = mesh(new THREE.SphereGeometry(1.0, 24, 8, 0, PI * 2, 0, PI / 2), M.frame); d.scale.y = 0.3; put(cruLid, d, 0, 2.24, 0);
      put(cruLid, cylM(0.13, 0.13, 0.5, M.yellow, 12), 0.4, 2.65, 0.3);                       // vacuum ejector
      pipe(cruLid, V(0, 2.4, -0.4), V(0, 3.05, -0.9), 0.16, M.rust); pipe(cruLid, V(0, 3.05, -0.9), V(0, 3.0, -1.7), 0.16, M.rust); pipe(cruLid, V(0, 3.0, -1.7), V(0, 1.5, -2.35), 0.16, M.rust);
    })();
    var cruMetal = mesh(new THREE.CircleGeometry(1.0, 32), MELT, true); cruMetal.rotation.x = -PI / 2; cru.add(cruMetal);
    var cruPour = makeStream(G.both, 0.13, AL_STREAM, '#ffb080');

    /* ======================================================================
       CASTHOUSE: holding furnace, degasser, filter
       ====================================================================== */
    var HX = 11.4, HZ = -1.4, LY = 6.35;                                                   // LY: height of the launder
    put(G.both, boxM(6.0, 0.5, 5.0, M.concrete), HX, 0.25, HZ);
    [-2.3, 2.3].forEach(function (x) { [-1.8, 1.8].forEach(function (z) { put(G.both, boxM(0.6, 2.2, 0.6, M.concrete), HX + x, 1.55, HZ + z); }); });
    var hold = new THREE.Group(); put(G.both, hold, HX + 2.6, 2.9, HZ);                      // turns round its spout side
    (function () {
      function h(o, x, y, z) { return put(hold, o, x - 2.6, y - 2.9, z); }
      h(boxM(5.6, 0.35, 4.4, M.frame), 0, 2.9, 0); h(boxM(5.4, 3.7, 4.2, M.light), 0, 4.95, 0); h(boxM(5.6, 0.3, 4.4, M.frame), 0, 6.9, 0);
      [-2.6, -2.12, 0.84, 1.7, 2.6].forEach(function (x) { h(boxM(0.18, 3.7, 0.18, M.frame), x, 4.95, 2.16); });
      h(boxM(2.7, 1.5, 0.1, hot(0.95, 0xff6a1c)), -0.65, 5.2, 2.12); h(boxM(2.6, 0.32, 0.12, MELT), -0.65, 4.62, 2.14);
      h(boxM(0.9, 0.7, 0.9, M.blue), 1.4, 7.4, 0.2); h(cylM(0.42, 0.42, 3.6, M.light, 18), -1.6, 8.8, -1.0);
      h(boxM(1.5, 0.2, 1.0, M.brick), -3.0, 7.0, 0); h(boxM(1.5, 0.32, 0.12, M.brick), -3.0, 7.2, 0.5); h(boxM(1.5, 0.32, 0.12, M.brick), -3.0, 7.2, -0.5);     // charging trough
      h(boxM(0.9, 0.3, 0.8, M.brick), 2.95, LY - 0.15, 0);                                  // spout
    })();
    var holdDoor = boxM(2.9, 1.7, 0.18, A.aluDull); put(G.both, holdDoor, HX - 0.65, 6.4, HZ + 2.36);
    var holdGlow = sprite('#ff8a30', 3.0, 0.55); put(G.both, holdGlow, HX - 0.65, 5.1, HZ + 2.7);
    var holdJack = cylM(0.16, 0.16, 1.6, M.steel, 12); put(G.both, holdJack, HX - 2.2, 2.2, HZ + 1.2); var holdJack2 = cylM(0.16, 0.16, 1.6, M.steel, 12); put(G.both, holdJack2, HX - 2.2, 2.2, HZ - 1.2);
    // alloying metals on a pallet, dross pan
    put(G.both, boxM(2.2, 0.14, 1.5, M.rust), 9.3, 0.07, 5.0);
    for (var al = 0; al < 9; al++) put(G.both, boxM(0.62, 0.26, 1.2, al % 3 === 0 ? A.alu : al % 3 === 1 ? M.grey : A.aluDull), 8.6 + (al % 3) * 0.7, 0.28 + Math.floor(al / 3) * 0.28, 5.0);
    (function () { var p = mesh(new THREE.CylinderGeometry(1.15, 0.85, 0.8, 4, 1, true), M.iron); p.rotation.y = PI / 4; put(G.both, p, 13.2, 0.55, 5.0); put(G.both, boxM(1.2, 0.1, 1.2, M.iron), 13.2, 0.18, 5.0); var t = mesh(new THREE.SphereGeometry(0.71, 20, 8, 0, PI * 2, 0, PI / 2), std(0x6a6d72, 0.9, 0.3)); t.scale.y = 0.55; put(G.both, t, 13.2, 0.72, 5.0); })();

    // launder: an open refractory channel, the metal in it is a silver mirror
    function launder(parent, a, b, w) {
      var g = new THREE.Group(), d = new THREE.Vector3().subVectors(b, a), len = d.length(); parent.add(g);
      g.position.copy(a).addScaledVector(d, 0.5); g.quaternion.setFromUnitVectors(V(1, 0, 0), d.normalize());
      put(g, boxM(len, 0.2, w, M.dark), 0, -0.26, 0); put(g, boxM(len, 0.4, 0.13, M.ceramic), 0, -0.02, w / 2); put(g, boxM(len, 0.4, 0.13, M.ceramic), 0, -0.02, -w / 2);
      var s = mesh(new THREE.BoxGeometry(len, 0.12, w - 0.16), MELT, true); put(g, s, 0, -0.06, 0); return s;
    }
    launder(G.both, V(14.5, LY, HZ), V(16.0, LY - 0.03, HZ), 0.6);
    // the degasser box with its spinning rotor (front wall cut open), then the ceramic filter box
    (function () {
      [16.0, 18.2].forEach(function (x) { [-0.95, 0.95].forEach(function (z) { beam(G.both, V(x, 0, HZ + z), V(x, 4.7, HZ + z), 0.22, M.frame); }); });
      put(G.both, boxM(2.6, 0.2, 2.4, M.frame), 17.1, 4.7, HZ); put(G.both, boxM(2.5, 1.9, 0.2, M.grey), 17.1, 5.75, HZ - 1.05); [-1.18, 1.18].forEach(function (d) { put(G.both, boxM(0.2, 1.9, 2.2, M.grey), 17.1 + d, 5.75, HZ); });
      put(G.both, boxM(2.5, 0.45, 0.2, M.grey), 17.1, 5.0, HZ + 1.05); put(G.both, boxM(2.5, 0.2, 2.2, M.ceramic), 17.1, 4.9, HZ);
      var m = mesh(new THREE.BoxGeometry(2.2, 1.35, 1.96), new THREE.MeshStandardMaterial({ color: 0xe4e9ec, roughness: 0.12, metalness: 0.6, emissive: 0xff5a1c, emissiveIntensity: 0.18, transparent: true, opacity: 0.55, depthWrite: false }), true); put(G.both, m, 17.1, 5.65, HZ);
      put(G.both, boxM(2.7, 0.3, 2.4, A.navy), 17.1, 7.0, HZ - 0.02); put(G.both, boxM(0.8, 1.2, 0.8, A.navy), 17.1, 8.2, HZ);
      put(G.both, cylM(0.34, 0.34, 0.6, M.yellow, 18), 17.1, 7.45, HZ);
      put(G.both, cylM(0.28, 0.28, 2.3, A.green, 16), 15.5, 1.15, 1.6); put(G.both, cylM(0.28, 0.28, 2.3, A.green, 16), 16.2, 1.15, 1.6); [[16.2, 2.4, 1.6, 15.82, 4.6, HZ + 1.15], [15.82, 4.6, HZ + 1.15, 15.82, 7.5, HZ + 1.0], [15.82, 7.5, HZ + 1.0, 17.0, 7.5, HZ + 0.2]].forEach(function (p) { pipe(G.both, V(p[0], p[1], p[2]), V(p[3], p[4], p[5]), 0.035, M.dark); });   // argon bottles and hose
    })();
    var rotor = new THREE.Group(); put(G.both, rotor, 17.1, 5.2, HZ);
    put(rotor, cylM(0.1, 0.1, 2.0, M.graphite, 14), 0, 1.0, 0); put(rotor, cylM(0.42, 0.42, 0.2, M.graphite, 20), 0, 0, 0); for (var rt = 0; rt < 6; rt++) { var rb = boxM(0.24, 0.2, 0.1, M.graphite), ra = rt / 6 * PI * 2; put(rotor, rb, Math.cos(ra) * 0.45, 0, Math.sin(ra) * 0.45); rb.rotation.y = -ra; }
    var arg = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 }), 40); G.both.add(arg);
    var argInfo = []; for (var ag = 0; ag < 40; ag++) argInfo.push({ a: rr(0, 6.28), k: rnd(), sp: rr(0.35, 0.65), d: rr(0.2, 0.9), r: rr(0.03, 0.065) });
    launder(G.both, V(18.35, LY - 0.05, HZ), V(19.4, LY - 0.07, HZ), 0.6);
    (function () {
      [19.6, 21.2].forEach(function (x) { [-0.8, 0.8].forEach(function (z) { beam(G.both, V(x, 0, HZ + z), V(x, 4.9, HZ + z), 0.2, M.frame); }); });
      put(G.both, boxM(2.0, 1.4, 1.9, M.grey), 20.4, 5.55, HZ);
      var foam = tex(makeCanvas(64, 64, function (g, w, h) { g.fillStyle = '#efe9dc'; g.fillRect(0, 0, w, h); for (var i = 0; i < 190; i++) { g.fillStyle = 'rgba(90,80,66,' + rr(0.45, 0.85) + ')'; g.beginPath(); g.arc(rr(0, w), rr(0, h), rr(1.2, 3.2), 0, 7); g.fill(); } }), 2, 1);
      put(G.both, boxM(1.7, 0.5, 0.08, std(0xffffff, 0.95, 0, { map: foam })), 20.4, 5.35, HZ + 0.96);                    // the foam filter seen through the cut wall
      put(G.both, boxM(1.6, 0.1, 1.5, MELT), 20.4, 6.26, HZ);
    })();
    // spool of grain-refiner rod (Al-Ti-B) feeding into the launder
    (function () { var s = new THREE.Group(); put(G.both, s, 14.9, 8.5, HZ - 0.9); [-0.28, 0.28].forEach(function (z) { var c = cylM(0.75, 0.75, 0.05, M.yellow, 26); c.rotation.x = PI / 2; put(s, c, 0, 0, z); }); var w = cylM(0.55, 0.55, 0.5, A.alu, 26); w.rotation.x = PI / 2; s.add(w); beam(G.both, V(14.9, 0, HZ - 1.5), V(14.9, 8.5, HZ - 1.5), 0.16, M.frame); pipe(G.both, V(15.4, 8.2, HZ - 0.9), V(15.5, LY - 0.1, HZ), 0.04, A.alu); })();

    /* ======================================================================
       DIRECT-CHILL CASTING, sawing and homogenising
       ====================================================================== */
    // In a real plant the billets sink into a deep pit under the floor; here the pit is drawn above the floor so you can see it.
    var DX = 26.2, DZ = 0.0, TY = 5.75, BR = 0.52, BL = 4.7, BX = [-2.4, -0.8, 0.8, 2.4];
    (function () {
      [[-3.7, -1.7], [3.7, -1.7]].forEach(function (c) { beam(G.dc, V(DX + c[0], 0, c[1]), V(DX + c[0], TY - 0.2, c[1]), 0.34, M.frame); });
      [[-3.7, 1.6], [3.7, 1.6]].forEach(function (c) { beam(G.dc, V(DX + c[0], 0, c[1]), V(DX + c[0], TY - 0.2, c[1]), 0.26, M.frame); });
      [[-1.7], [1.6]].forEach(function (z) { beam(G.dc, V(DX - 3.8, TY - 0.3, z[0]), V(DX + 3.8, TY - 0.3, z[0]), 0.26, M.frame); });
      put(G.dc, boxM(1.5, 0.14, 4.0, M.chequer), DX - 4.6, TY - 0.2, DZ); railing(G.dc, V(DX - 5.3, TY - 0.1, 1.9), V(DX - 3.9, TY - 0.1, 1.9));
    })();
    launder(G.dc, V(21.45, LY - 0.09, HZ), V(23.0, LY - 0.11, HZ), 0.6);
    var table = new THREE.Group(); put(G.dc, table, DX, TY, -1.75);                                               // the mould table, hinged at the back
    (function () {
      function t(o, x, y, z) { return put(table, o, x, y, z + 1.75); }
      t(boxM(7.3, 0.5, 0.22, M.blue), 0, 0, 1.45); t(boxM(7.3, 0.5, 0.22, M.blue), 0, 0, -1.6); [-3.55, 3.55].forEach(function (x) { t(boxM(0.22, 0.5, 3.0, M.blue), x, 0, 0); });
      [-0.8, 0.75].forEach(function (z) { BX.forEach(function (x) { var r = cylM(0.74, 0.74, 0.5, A.aluDull, 30, true); r.material.side = THREE.DoubleSide; t(r, x, 0, z); var f = mesh(new THREE.RingGeometry(0.5, 0.8, 30), M.ceramic); f.rotation.x = -PI / 2; t(f, x, 0.27, z); var s = mesh(new THREE.CircleGeometry(0.52, 30), MELT, true); s.rotation.x = -PI / 2; t(s, x, 0.2, z); }); });
      t(boxM(6.9, 0.16, 0.5, M.ceramic), 0, 0.42, 0); var ch = mesh(new THREE.BoxGeometry(6.7, 0.06, 0.34), MELT, true); t(ch, 0, 0.5, 0);
      BX.forEach(function (x) { t(boxM(0.3, 0.1, 1.5, MELT), x, 0.36, 0); });
    })();
    // the billets on their starting blocks; the front left one is cut in half to show the liquid sump
    var SUMP = tex(makeCanvas(128, 512, function (g, w, h) {
      var gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#b9bfc4'); gr.addColorStop(0.5, '#d5dade'); gr.addColorStop(1, '#b9bfc4'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 900; i++) { g.strokeStyle = 'rgba(70,78,86,' + rr(0.08, 0.26) + ')'; var x = rr(0, w), y = rr(0, h); g.beginPath(); g.moveTo(x, y); g.lineTo(x + rr(-6, 6), y + rr(-6, 6)); g.stroke(); }
      function bowl(d, fill) { g.fillStyle = fill; g.beginPath(); g.moveTo(5, 0); g.bezierCurveTo(16, d * 0.55, w / 2 - 18, d, w / 2, d); g.bezierCurveTo(w / 2 + 18, d, w - 16, d * 0.55, w - 5, 0); g.closePath(); g.fill(); }
      bowl(170, '#d98b57'); bowl(150, '#e8a56a'); bowl(118, '#ffd9a0');
    }));
    var billets = new THREE.Group(); G.dc.add(billets);                                                            // moves with the ram, later with the crane
    var bilMesh = [], bilGeo = new THREE.CylinderGeometry(BR, BR, 1, 30), halfGeo = new THREE.CylinderGeometry(BR, BR, 1, 30, 1, false, PI / 2, PI);
    [-0.8, 0.75].forEach(function (z, zi) { BX.forEach(function (x, xi) {
      var cut = zi === 1 && xi === 0, m = mesh(cut ? halfGeo : bilGeo, A.alu); m.position.set(x, 0, z); billets.add(m); bilMesh.push(m);
      if (cut) { var fm = std(0xffffff, 0.55, 0.25, { map: SUMP }); fm.emissive = new THREE.Color(0xffffff); fm.emissiveMap = SUMP; fm.emissiveIntensity = 0.16; var fg = new THREE.PlaneGeometry(BR * 2, 1), face = mesh(fg, fm); face.position.set(x, 0, z + 0.004); billets.add(face); m.userData.face = face; }
    }); });
    var platen = new THREE.Group(); G.dc.add(platen);
    var ram = cylM(0.4, 0.4, 1, M.steel, 20); G.dc.add(ram);                                                       // hydraulic ram under the platen
    put(platen, boxM(7.0, 0.3, 2.9, M.dark), 0, 0.15, 0); [-0.8, 0.75].forEach(function (z) { BX.forEach(function (x) { put(platen, cylM(0.46, 0.5, 0.3, M.steel, 24), x, 0.45, z); }); });
    var waterBox = mesh(new THREE.BoxGeometry(7.2, 1.0, 3.1), A.waterClear, true); waterBox.receiveShadow = false; put(G.dc, waterBox, DX, 0.55, DZ);
    // water jets under the moulds
    var jets = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.018, 0.03, 1, 5), new THREE.MeshBasicMaterial({ color: 0xd8f1ff, transparent: true, opacity: 0.7, depthWrite: false }), 72); G.dc.add(jets);
    var dcSteam = [-2.4, 0, 2.4].map(function (x) { return smoke(G.dc, V(DX + x, TY - 1.3, 1.5), { n: 7, life: 2.6, rise: 2.4, spread: 0.8, size: 1.6, opacity: 0.4, windX: 0.2, color: '#dfe6ea', map: PUFF }); });

    // casthouse crane, tilter, homogenising furnace, cooled billets
    var logCrane = makeCrane(G.dc, A.navy);
    put(logCrane.hook, boxM(6.0, 0.35, 0.5, M.dark), 0, 0, 0); BX.forEach(function (x) { [-0.8, 0.75].forEach(function (z) { put(logCrane.hook, boxM(0.16, 0.6, 0.16, M.dark), x, -0.4, z); }); put(logCrane.hook, boxM(0.12, 0.12, 1.7, M.dark), x, -0.18, 0); });
    var HF = V(42.6, 0, -6.2);
    (function () {
      put(G.dc, boxM(8.2, 0.5, 4.2, M.concrete), HF.x, 0.25, HF.z); put(G.dc, boxM(7.8, 3.9, 0.3, M.light), HF.x, 2.45, HF.z - 1.85); [-3.75, 3.75].forEach(function (x) { put(G.dc, boxM(0.3, 3.9, 3.7, M.light), HF.x + x, 2.45, HF.z); }); put(G.dc, boxM(7.9, 0.35, 4.0, M.frame), HF.x, 4.55, HF.z);
      [-2.2, 0, 2.2].forEach(function (x) { put(G.dc, boxM(1.1, 0.7, 1.1, M.blue), HF.x + x, 5.05, HF.z - 0.4); });                       // circulation fans
      put(G.dc, boxM(0.35, 4.9, 0.35, M.frame), HF.x - 3.75, 2.9, HF.z + 1.95); put(G.dc, boxM(0.35, 4.9, 0.35, M.frame), HF.x + 3.75, 2.9, HF.z + 1.95);
    })();
    var hfBack = mesh(new THREE.PlaneGeometry(7.2, 3.5), hot(0.35, 0xff5a1c), true); put(G.dc, hfBack, HF.x, 2.45, HF.z - 1.68);
    var hfDoor = boxM(7.3, 3.7, 0.24, A.aluDull); put(G.dc, hfDoor, HF.x, 2.45, HF.z + 1.98); for (var hd = 0; hd < 5; hd++) put(hfDoor, boxM(0.12, 3.7, 0.1, M.frame), -2.8 + hd * 1.4, 0, 0.16);
    var hfGlow = sprite('#ff7a30', 5.0, 0.4); put(G.dc, hfGlow, HF.x, 2.2, HF.z + 2.3);
    function log(parent, x, y, z, len, mat) { var m = mesh(bilGeo, mat || A.alu); m.rotation.z = PI / 2; m.scale.set(1, len, 1); return put(parent, m, x, y, z); }
    // a layer inside the furnace, and the finished stack in front
    [-0.9, 0.3].forEach(function (z) { log(G.dc, HF.x, 2.0, HF.z + z, 6.0); });
    (function () {
      [[0, 0], [1.12, 0], [2.24, 0], [0.56, 1], [1.68, 1], [1.12, 2]].forEach(function (p) { log(G.dc, 41.6, 0.82 + p[1] * 0.93, 2.2 + p[0], 5.6); });
      [39.6, 41.6, 43.6].forEach(function (x) { put(G.dc, boxM(0.3, 0.3, 3.7, M.rust), x, 0.15, 3.3); });
      // saw with a blade
      put(G.dc, boxM(1.4, 1.3, 2.2, A.green), 36.4, 0.65, 3.4);
    })();
    var saw = new THREE.Group(); put(G.dc, saw, 36.9, 2.0, 3.4); (function () { var b = cylM(0.95, 0.95, 0.06, M.steel, 36); b.rotation.z = PI / 2; saw.add(b); for (var i = 0; i < 3; i++) { var c = boxM(0.09, 1.3, 0.12, M.dark); c.rotation.x = i * PI / 3; saw.add(c); } })();
    var rollers = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.14, 2.6, 12), M.steel, 12); rollers.castShadow = true; G.dc.add(rollers);
    for (var ro = 0; ro < 12; ro++) { tQ.setFromAxisAngle(V(1, 0, 0), PI / 2); tM.compose(tV.set(32.6 + ro * 0.95, 0.42, -0.9), tQ, tV2.set(1, 1, 1)); rollers.setMatrixAt(ro, tM); }
    [-2.1, 0.3].forEach(function (z) { put(G.dc, boxM(11.4, 0.3, 0.14, M.dark), 37.8, 0.34, z); });

    /* ======================================================================
       TWIN-ROLL CASTING: liquid metal in, coiled sheet out
       ====================================================================== */
    var RX = 26.0, RYc = 3.3, RR = 1.2, GAP = 0.07, STW = 2.5;
    launder(G.trc, V(21.45, LY - 0.09, HZ), V(22.6, LY - 0.11, HZ), 0.6);
    var trcDrop = makeStream(G.trc, 0.12, AL_STREAM, '#ffb080');
    (function () {
      put(G.trc, boxM(1.5, 0.2, 1.6, M.dark), 22.9, 3.2, HZ + 0.6); [-0.72, 0.72].forEach(function (x) { put(G.trc, boxM(0.14, 1.0, 1.6, M.ceramic), 22.9 + x, 3.7, HZ + 0.6); }); [-0.75, 0.75].forEach(function (z) { put(G.trc, boxM(1.5, 1.0, 0.14, M.ceramic), 22.9, 3.7, HZ + 0.6 + z); });
      put(G.trc, boxM(1.3, 0.1, 1.4, MELT), 22.9, 3.95, HZ + 0.6);                                                      // headbox
      beam(G.trc, V(22.9, 0, HZ + 0.1), V(22.9, 3.1, HZ + 0.1), 0.26, M.frame); beam(G.trc, V(22.9, 0, HZ + 1.1), V(22.9, 3.1, HZ + 1.1), 0.26, M.frame);
      put(G.trc, boxM(0.7, 0.32, 2.3, M.ceramic), 23.9, 3.35, 0);
      var tip = mesh(new THREE.CylinderGeometry(0.06, 0.42, 1.5, 4, 1), M.ceramic); tip.rotation.z = -PI / 2; tip.rotation.y = 0; tip.scale.set(0.6, 1, 4.0); put(G.trc, tip, 24.75, RYc, 0);      // nozzle tip reaching into the roll gap
      // housing: solid at the back, see-through in front
      [[-1.35, 0], [1.35, 0]].forEach(function (c) { put(G.trc, boxM(0.8, 7.2, 1.0, M.teal), RX + c[0], 3.6, -2.1); }); put(G.trc, boxM(3.5, 0.9, 1.0, M.teal), RX, 7.3, -2.1); put(G.trc, boxM(4.2, 0.5, 5.6, M.concrete), RX, 0.25, 0);
      [[-1.35], [1.35]].forEach(function (c) { var m = boxM(0.8, 7.2, 0.5, GHOST); m.castShadow = false; put(G.trc, m, RX + c[0], 3.6, 1.95); }); var tp = boxM(3.5, 0.9, 0.5, GHOST); tp.castShadow = false; put(G.trc, tp, RX, 7.3, 1.95);
      [-0.7, 0.7].forEach(function (x) { put(G.trc, cylM(0.34, 0.34, 1.6, M.yellow, 18), RX + x, 8.4, -2.1); });
      put(G.trc, boxM(1.5, 1.5, 2.2, M.blue), RX + 0.2, 1.25, -4.6); pipe(G.trc, V(RX, 2.1, -3.6), V(RX, 2.1, -2.4), 0.2, M.steel); pipe(G.trc, V(RX, 4.5, -4.2), V(RX, 4.5, -2.4), 0.2, M.steel); put(G.trc, boxM(1.1, 3.4, 1.0, M.blue), RX, 3.4, -4.7);
    })();
    var rolls = [1, -1].map(function (s) {
      var g = new THREE.Group(); put(G.trc, g, RX, RYc + s * (RR + GAP), 0);
      var r = cylM(RR, RR, 2.9, std(0x8f9aa3, 0.3, 0.85), 48); r.rotation.x = PI / 2; g.add(r);
      var n = cylM(0.45, 0.45, 4.0, M.steel, 24); n.rotation.x = PI / 2; g.add(n);
      for (var i = 0; i < 6; i++) { var h = cylM(0.09, 0.09, 0.04, A.water, 12); h.rotation.x = PI / 2; var a = i / 6 * PI * 2; put(g, h, Math.cos(a) * 0.86, Math.sin(a) * 0.86, 1.46); }       // cooling-water channels
      var mk = boxM(0.5, 0.08, 0.05, M.yellow); put(g, mk, 0.55, 0, 1.47);
      return { g: g, s: s };
    });
    var rollGlow = sprite('#ff8a40', 1.3, 0.6); put(G.trc, rollGlow, RX - 0.35, RYc, 1.5);
    // strip, guide rolls, shear, coiler
    var COX = 41.6, COY = 3.0, STRIPTEX = tex(makeCanvas(256, 32, function (g, w, h) { g.fillStyle = '#dfe4e8'; g.fillRect(0, 0, w, h); for (var i = 0; i < 160; i++) { g.fillStyle = 'rgba(' + (rnd() < 0.5 ? '255,255,255' : '120,130,140') + ',' + rr(0.05, 0.2) + ')'; g.fillRect(rr(0, w), 0, rr(1, 5), h); } }), 6, 1);
    var STRIPM = std(0xffffff, 0.24, 0.85, { map: STRIPTEX });
    var strip1 = mesh(new THREE.BoxGeometry(1, 0.05, STW), STRIPM); G.trc.add(strip1);
    var strip2 = mesh(new THREE.BoxGeometry(1, 0.05, STW), STRIPM); G.trc.add(strip2);
    var gRolls = [];
    [[29.6, 3.3 - 0.2, 0.18], [31.4, 3.3 - 0.2, 0.18], [35.2, 3.3 - 0.36, 0.34], [35.2, 3.3 + 0.36, 0.32], [37.6, 3.3 - 0.3, 0.28]].forEach(function (p) {
      var r = cylM(p[2], p[2], 2.9, M.steel, 20); r.rotation.x = PI / 2; put(G.trc, r, p[0], p[1], 0); gRolls.push(r);
      [-1.5, 1.5].forEach(function (z) { beam(G.trc, V(p[0], 0, z), V(p[0], p[1], z), 0.2, z > 0 ? M.frame : M.teal); });
    });
    put(G.trc, boxM(0.9, 0.5, 3.6, A.navy), 33.2, 4.7, 0); [-1.6, 1.6].forEach(function (z) { put(G.trc, boxM(0.6, 4.6, 0.3, A.navy), 33.2, 2.3, z); });
    var blade = boxM(0.16, 0.8, 2.8, M.steel); put(G.trc, blade, 33.2, 4.1, 0);
    // coiler
    put(G.trc, boxM(1.6, 4.0, 1.5, M.teal), COX, 2.0, -2.6); put(G.trc, boxM(2.4, 0.5, 2.0, M.concrete), COX, 0.25, -2.6);
    var mandrel = cylM(0.5, 0.5, 3.2, M.dark, 24); mandrel.rotation.x = PI / 2; put(G.trc, mandrel, COX, COY, -0.2);
    var COILTEX = tex(makeCanvas(256, 256, function (g, w, h) { g.fillStyle = '#cfd5da'; g.fillRect(0, 0, w, h); for (var r = 4; r < 128; r += 2.2) { g.strokeStyle = 'rgba(70,78,86,' + rr(0.1, 0.42) + ')'; g.lineWidth = 0.9; g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke(); } g.fillStyle = '#7d858c'; g.fillRect(126, 0, 3, 40); }));
    function coilMesh(r) { var c = mesh(new THREE.CylinderGeometry(1, 1, STW, 56), [A.alu, std(0xffffff, 0.35, 0.8, { map: COILTEX }), std(0xffffff, 0.35, 0.8, { map: COILTEX })]); c.rotation.x = PI / 2; c.scale.set(r, 1, r); return c; }
    var coil = coilMesh(0.7); put(G.trc, coil, COX, COY, 0);
    var coilGo = coilMesh(1.9); put(G.trc, coilGo, COX, 2.35, 0);
    var coilCar = new THREE.Group(); G.trc.add(coilCar); put(coilCar, boxM(2.2, 0.35, 2.4, M.yellow), 0, 0.18, 0); [-0.75, 0.75].forEach(function (x) { put(coilCar, boxM(0.4, 0.5, 2.2, M.dark), x, 0.55, 0); });
    [[44.6, -7.0], [40.4, -7.0], [36.2, -7.0]].forEach(function (p) { var c = coilMesh(1.85); put(G.trc, c, p[0], 1.98, p[1]); [-0.9, 0.9].forEach(function (d) { put(G.trc, boxM(0.4, 0.4, 2.6, M.rust), p[0] + d, 0.2, p[1]); }); });

    // a warm light on the cell or the furnace, one on the casthouse
    var lightL = new THREE.PointLight(0xff7a28, 0, 16, 2); G.both.add(lightL);
    var lightR = new THREE.PointLight(0xffa060, 0, 14, 2); G.both.add(lightR);

    /* ======================================================================
       one cycle of 40 s, worked out from the time alone
       ====================================================================== */
    var LIFT = 9.4;
    var T_PRIM = V(TAPH.x, 1.35, TAPH.z + 2.5), T_REC = V(RFX + 4.3, 0.1, RFZ + 0.4), POUR = V(6.9, 7.9, HZ);
    function crucibleAt(t, home, out) {
      return track([[9, home.x, home.y, home.z], [11.5, home.x, LIFT, home.z], [17, POUR.x, LIFT, POUR.z], [18, POUR.x, POUR.y, POUR.z], [25, POUR.x, POUR.y, POUR.z], [26, POUR.x, LIFT, POUR.z], [31.5, home.x, LIFT, home.z], [34, home.x, home.y, home.z]], t, out);
    }
    var CAST1 = 23.5;                       // end of the drop
    function billetLen(t) { return 0.35 + (BL - 0.35) * clamp01(t / CAST1); }

    function update(time) {
      var n = Math.floor(time / CYCLE), t = time - n * CYCLE, prim = opt.route === 'primary', dc = opt.cast === 'dc';

      // ---- primary route ----
      if (prim) {
        var tip = Math.min(seg(t, 6, 9), 1 - seg(t, 16, 19)); tray.rotation.z = tip * 0.72; load.visible = t < 9 || t > 24; load.scale.y = 0.75 * (1 - 0.7 * seg(t, 7, 9));
        mill.rotation.x = time * 1.5;
        rakes.forEach(function (r, i) { r.rotation.y = time * (0.12 + 0.03 * i); });
        flashSteam.level = 0.85 + 0.15 * flick(time * 0.2, 3);
        setGlow(calGlow, 0.75 + 0.25 * flick(time, 4)); calSmoke.level = 1; gtcSmoke.level = 1;
        setGlow(bakeGlow, 0.8 + 0.15 * flick(time * 0.4, 9));
        // the cell: the crust breaker punches a hole every five seconds, then a dose of alumina drops in
        var f = frac(time / 5) * 5, down = f < 0.35 ? ss(f / 0.35) : f < 0.7 ? 1 : f < 1.2 ? 1 - ss((f - 0.7) / 0.5) : 0;
        chisel.position.y = 5.6 - down * 1.25;
        setStream(feed, aV.set(PX, 6.6, ZF - 1.0), bV.set(PX, Y_BATH + 0.05, ZF - 0.55), f > 1.3 && f < 2.1); feed.glow.visible = false;
        BATHTEX.offset.x = Math.sin(time * 0.3) * 0.05; BATHTEX.offset.y = time * 0.03;
        setGlow(potGlow, 0.7 + 0.12 * flick(time * 0.6, 2));
        for (var i = 0; i < 46; i++) {
          var b = bubInfo[i], q = frac(time * b.sp + b.k), x, y, cx = b.s * ANX;
          if (q < 0.72) { x = cx + b.side * (q / 0.72) * (ANW / 2 + 0.03); y = ANB - 0.03 - b.r * 0.6; }                 // along the underside of the anode …
          else { x = cx + b.side * (ANW / 2 + 0.05); y = ANB + (q - 0.72) / 0.28 * (Y_BATH - ANB); }                   // … then up its side
          var s = b.r * (0.5 + 0.8 * Math.min(1, q * 1.5)) * (q > 0.96 ? 0.01 : 1);
          tM.compose(tV.set(x, y, ZF + 0.02), tQ.set(0, 0, 0, 1), tV2.set(s * 1.5, s * 0.8, s)); bubbles.setMatrixAt(i, tM);
        }
        bubbles.instanceMatrix.needsUpdate = true;
        setGlow(tapGlow, 0.6 + 0.3 * flick(time, 7));
        lightL.position.set(PX, 4.6, 4.6); lightL.intensity = 0.55;
      } else {
        // ---- recycled route ----
        rotorS.rotation.z = -time * 4; eddy.rotation.y = 0; eddy.rotation.z = time * 6; kilnTube.rotation.x = time * 0.5;
        setGlow(abGlow, 0.75 + 0.25 * flick(time, 3));
        var tilt = Math.min(seg(t, 0.5, 2.5), 1 - seg(t, 9, 11)), open = Math.min(seg(t, 0, 1.2), 1 - seg(t, 12, 14));
        rfDrum.rotation.x = time * 0.9; rfTilt.rotation.z = 0.2 - tilt * 0.42;
        rfDoor.rotation.y = open * 1.5; rfDoor.position.set(RFX + 2.6 + open * 0.2, 3.35, RFZ - open * 2.6);
        setGlow(rfGlow, 0.55 + 0.45 * open + 0.12 * flick(time, 5)); RF_IN.emissiveIntensity = 1.0 + 0.4 * flick(time * 0.5, 2);
        setStream(rfStream, aV.set(RFX + 2.02, 2.0, RFZ + 0.05), bV.set(T_REC.x - 0.5, T_REC.y + 0.4 + 1.4 * seg(t, 2, 9), T_REC.z), t > 2.4 && t < 9);
        rfSmoke.level = 0.5 + 0.5 * open;
        var dOpen = Math.min(seg(t, 14, 16), 1 - seg(t, 24, 26)); tcDoor.position.y = 2.15 + dOpen * 1.5; setGlow(tcGlow, 0.2 + 0.75 * dOpen);
        setGlow(slagGlow, 0.7 + 0.2 * flick(time * 0.4, 8)); SLAGHOT.emissiveIntensity = 0.75 + 0.2 * flick(time * 0.3, 1); slagSmoke.level = 1; fumeSmoke.level = 1;
        lightL.position.set(RFX + 3.4, 3.4, 4.2); lightL.intensity = 0.7 + 0.9 * open;
      }

      // ---- crucible and tapping crane ----
      var home = prim ? T_PRIM : T_REC, fill = t < 9 ? clamp01((t - (prim ? 0.6 : 2.4)) / (prim ? 8 : 6.6)) : t < 18.6 ? 1 : 1 - clamp01((t - 18.6) / 5.6);
      crucibleAt(t, home, cru.position);
      var pour = Math.min(seg(t, 17.8, 19), 1 - seg(t, 24.4, 25.4));
      cruLid.visible = prim && true; cru.rotation.set(0, 0, 0); cru.rotation.z = -pour * (prim ? 0.95 : 1.05);
      if (pour > 0) { cru.position.x += pour * 0.1; }
      cruMetal.visible = !prim && fill > 0.02; cruMetal.position.y = 0.32 + fill * 1.5; cruMetal.rotation.set(-PI / 2, 0, 0); if (pour > 0.4) cruMetal.visible = false;
      setCrane(tapCrane, cru.position.x, cru.position.y + 3.75, cru.position.z);
      setStream(cruPour, aV.set(POUR.x + 1.72, POUR.y + 1.12, HZ), bV.set(HX - 3.1, 7.12, HZ), t > 18.8 && t < 24.3);

      // ---- holding furnace: it tilts a little as it empties ----
      var hTilt = dc ? 0.10 * clamp01(t / CAST1) * (1 - seg(t, 26, 29)) : 0.05 + 0.05 * Math.sin(time / CYCLE * PI * 2);
      hold.rotation.z = -hTilt; holdJack.position.y = holdJack2.position.y = 2.2 + hTilt * 2.2;
      var hd = Math.min(seg(t, 27, 28.5), 1 - seg(t, 35, 36.5)); holdDoor.position.y = 5.2 + 1.9 * hd; setGlow(holdGlow, 0.12 + 0.75 * hd);
      rotor.rotation.y = time * 9;
      for (var g = 0; g < 40; g++) {
        var o = argInfo[g], w = frac(time * o.sp + o.k), rad = 0.42 + o.d * w * 0.55, a = o.a + time * 1.2 * (1 - w);
        tM.compose(tV.set(17.1 + Math.cos(a) * rad, 5.2 + w * 1.05, HZ + Math.sin(a) * rad), tQ.set(0, 0, 0, 1), tV2.set(o.r, o.r, o.r).multiplyScalar(w > 0.97 ? 0.01 : 1)); arg.setMatrixAt(g, tM);
      }
      arg.instanceMatrix.needsUpdate = true;
      lightR.position.set(12.6, 6.5, 4.0); lightR.intensity = 0.5 + 0.4 * hd;

      if (dc) {
        var casting = t < CAST1, L = billetLen(t), top = TY - 0.05, base = top - L;               // the billets hang from the mould line and grow downwards
        var tableUp = Math.min(seg(t, 24.2, 26.2), 1 - seg(t, 36, 38.4)); table.rotation.x = -tableUp * 1.32;
        dcSteam.forEach(function (e) { e.level = casting ? 1 : 1 - seg(t, CAST1, CAST1 + 1); });
        // after the cast: lift out, carry to the tilter, lay down, roll into the furnace
        var bx = DX, by = base, bz = DZ, lay = 0;
        if (t >= 26.6) { track([[26.6, DX, base, DZ], [28.2, DX, 7.0, DZ], [30.4, 35.2, 7.0, -0.9], [31.4, 35.2, 0.72, -0.9]], t, tV); bx = tV.x; by = tV.y; bz = tV.z; }
        var onRoll = seg(t, 33.6, 36.0), inF = seg(t, 36.2, 38.4); lay = seg(t, 31.6, 33.4);
        billets.visible = t < 39.2;
        // standing row of eight while hanging; laid down they become one layer of logs
        billets.position.set(bx, by, bz); billets.rotation.set(0, 0, 0);
        bilMesh.forEach(function (m, k) {
          var xi = k % 4, zi = k < 4 ? 0 : 1, px = BX[xi], pz = zi ? 0.75 : -0.8;
          if (lay > 0) {
            var ang = lay * PI / 2, layer = Math.floor(k / 2), cx = 0, lx = Math.sin(ang) * L / 2, ly = Math.cos(ang) * L / 2;
            var gx = lerp(px, -0.2 + onRoll * 4.6 + lx * 0, lay), gz = lerp(pz, (k % 2 ? 0.58 : -0.58), lay), gy = lerp(0, 0.1 + layer * 1.0 * 0.96, lay);
            m.position.set(gx + lx, gy + ly, gz); m.rotation.set(0, 0, -ang);
            m.position.x += inF * (HF.x - 35.2 - (-0.2 + 4.6 + L / 2)); m.position.z += inF * (HF.z + 0.9);
            m.visible = layer < 3 ? true : lay < 0.5;
          } else { m.position.set(px, L / 2, pz); m.rotation.set(0, 0, 0); m.visible = true; }
          m.scale.set(1, L, 1);
          if (m.userData.face) { var fc = m.userData.face; fc.visible = casting; fc.scale.set(1, L, 1); fc.position.set(px, L / 2, pz + 0.004); SUMP.repeat.set(1, clamp01(L / 4.2)); SUMP.offset.y = 1 - clamp01(L / 4.2); }
        });
        // the cut billet is closed again once the cast is over
        bilMesh[4].geometry = casting ? halfGeo : bilGeo;
        platen.position.set(DX, t < 26.6 ? base - 0.6 : lerp(base - 0.6, TY - 1.0, seg(t, 36, 39)), DZ);
        var ramH = Math.max(0.05, platen.position.y); ram.scale.y = ramH; ram.position.set(DX, ramH / 2, DZ);
        // water jets hit the billets just below the moulds
        for (var j = 0; j < 72; j++) {
          var bi = Math.floor(j / 9), xi2 = bi % 4, zi2 = bi < 4 ? -0.8 : 0.75, an = (j % 9) / 9 * PI * 2 + 0.2;
          tV.set(DX + BX[xi2] + Math.cos(an) * 0.63, TY - 0.46 - 0.05 * flick(time * 0.7, j), zi2 + Math.sin(an) * 0.63);
          tQ.setFromUnitVectors(V(0, 1, 0), tV2.set(Math.cos(an) * 0.42, 1, Math.sin(an) * 0.42).normalize());
          tM.compose(tV, tQ, tV2.set(1, casting ? 0.5 : 0.001, 1)); jets.setMatrixAt(j, tM);
        }
        jets.instanceMatrix.needsUpdate = true;
        // crane
        track([[0, 35.2, 11.4, -0.9], [24.6, 35.2, 11.4, -0.9], [26.0, DX, 11.4, DZ], [26.6, DX, base + L + 0.62, DZ], [28.2, DX, 7.0 + L + 0.62, DZ], [30.4, 35.2, 7.0 + L + 0.62, -0.9], [31.4, 35.2, 0.72 + L + 0.62, -0.9], [32.2, 35.2, 11.4, -0.9]], t, tV);
        var hookY = t >= 26.6 && t < 31.5 ? by + L + 0.62 : tV.y; setCrane(logCrane, tV.x, hookY, tV.z);
        var fd = Math.min(seg(t, 34.4, 36), 1 - seg(t, 38.6, 40)); hfDoor.position.y = 2.45 + fd * 3.9; setGlow(hfGlow, fd * 0.8); hfBack.material.emissiveIntensity = 0.35;
        saw.rotation.x = time * 7;
      } else {
        // ---- twin-roll casting: strip runs all the time; the full coil leaves, a new one starts ----
        setStream(trcDrop, aV.set(22.75, LY - 0.2, HZ), bV.set(22.85, 4.05, HZ + 0.4), true);
        rolls.forEach(function (r) { r.g.rotation.z = r.s * time * 0.75; }); setGlow(rollGlow, 0.7 + 0.2 * flick(time, 6));
        STRIPTEX.offset.x = -frac(time * 0.9 / 2.4);
        gRolls.forEach(function (r) { r.rotation.y = -time * 3; });
        var W1 = 33, cr = Math.sqrt(lerp(0.36, 3.6, clamp01(t / W1))), cutNow = t >= W1;
        blade.position.y = 4.1 - 0.72 * Math.min(seg(t, W1 - 0.35, W1), 1 - seg(t, W1 + 0.15, W1 + 0.8));
        strip1.scale.x = 33.2 - RX; strip1.position.set((33.2 + RX) / 2, RYc, 0);
        // strip from the shear to the top of the coil
        var topY = COY + (cutNow ? 0.62 : cr);
        var way = cutNow ? clamp01((t - W1) * 2.6 / (COX - 33.2)) : 1, sdx = (COX - 33.2) * way, sdy = (topY - RYc) * way;     // after the cut the new end travels to the empty mandrel
        strip2.position.set(33.2 + sdx / 2, RYc + sdy / 2, 0); strip2.rotation.set(0, 0, Math.atan2(sdy, Math.max(sdx, 0.01))); strip2.scale.x = Math.max(0.01, Math.sqrt(sdx * sdx + sdy * sdy));
        coil.visible = !cutNow || t > W1 + 3.3; var cr2 = cutNow ? 0.6 : cr; coil.scale.set(cr2, 1, cr2); coil.rotation.y = -time * 1.4 / Math.max(0.6, cr2) * 1.6;
        coilGo.visible = cutNow && t < 39.6; coilGo.scale.set(1.9, 1, 1.9);
        var go = seg(t, W1 + 1.1, 39.4), dropY = seg(t, W1 + 0.4, W1 + 1.1);
        coilGo.position.set(COX + go * 1.2, lerp(COY, 2.72, dropY), go * 9.4); coilCar.position.set(COX + (cutNow ? go * 1.2 : 0), 0, cutNow ? go * 9.4 : lerp(9.4, 0, seg(t, 24, 30)) * 1);
        coilCar.visible = !cutNow ? t > 24 : t < 39.6;
        if (cutNow) coilCar.position.x = COX + go * 1.2; else coilCar.position.x = COX + 1.2 * (1 - seg(t, 24, 30));
      }
    }

    /* ---------- names, labels and pop-ups ---------- */
    var TAGS = {
      a_yard:    { box: [[-49.2, 0, -14], [-41.6, 3.4, 0.4]], name: 'Bauxite', label: 'Red ore full of aluminium hydroxide', pop: 'al-bauxite', only: 'primary' },
      a_mill:    { box: [[-40.6, 0, -4.2], [-33.8, 4.2, -0.4]], name: 'Grinding mill', label: 'Ground wet with caustic soda', pop: 'al-grinding', only: 'primary' },
      a_dig:     { box: [[-41.6, 2.0, -11.6], [-32.0, 13.8, -9.4]], name: 'Digesters', label: 'Hot caustic soda dissolves the alumina', pop: 'al-digestion', only: 'primary' },
      a_settle:  { box: [[-40.7, 0, 1.6], [-29.0, 3.8, 7.2]], name: 'Settlers & washers', label: 'The red mud sinks, clear liquor runs over', pop: 'al-clarification', only: 'primary' },
      a_mud:     { box: [[-46.4, 0, 1.0], [-41.2, 2.0, 6.6]], name: 'Bauxite residue', label: 'Red mud, pressed and stacked dry', pop: 'al-redmud', only: 'primary', by: 1 },
      a_precip:  { box: [[-31.9, 0, -12.6], [-23.5, 10.3, -10.4]], name: 'Precipitators', label: 'White hydrate grows on seed crystals', pop: 'al-precipitation', only: 'primary' },
      a_calc:    { box: [[-24.3, 0, -4.9], [-20.1, 17.4, -1.4]], name: 'Calciner', label: 'About 1,000 °C drives out the water', pop: 'al-calcination', only: 'primary' },
      a_anode:   { box: [[-27.5, 0, 3.9], [-16.7, 3.3, 7.6]], name: 'Anode plant', label: 'Coke and pitch baked into carbon blocks', pop: 'al-anodes', only: 'primary' },
      a_power:   { box: [[-19.9, 0, -4.2], [-14.9, 3.7, -0.9]], name: 'Power supply', label: 'Rectifiers turn AC into a huge direct current', pop: 'al-power', only: 'primary' },
      a_cell:    { box: [[-9.3, 0.6, -2], [-1.5, 9.0, 2.3]], name: 'Electrolysis cell', label: 'Current pulls aluminium out of alumina', pop: 'al-cell', only: 'primary' },
      a_tap:     { box: [[-14.4, 0.4, 2.2], [-10.0, 5.6, 5.2]], name: 'Metal tapping', label: 'Vacuum sucks the metal into a crucible', pop: 'al-tapping', only: 'primary' },
      a_gtc:     { box: [[-2.8, 4.8, -14.0], [5.6, 11.0, -11.4]], name: 'Pot gas treatment', label: 'Fresh alumina catches the fluoride', pop: 'al-potgas', only: 'primary', by: 1 },
      a_scrap:   { box: [[-49.2, 0, -13.8], [-41.4, 4.2, 0.2]], name: 'Scrap yard', label: 'Cans, profiles and shredder scrap', pop: 'al-scrap', only: 'recycled' },
      a_sort:    { box: [[-41.0, 0, -5.4], [-26.4, 5.2, -1.4]], name: 'Shredding & sorting', label: 'Magnet, eddy currents and X-rays', pop: 'al-sorting', only: 'recycled' },
      a_decoat:  { box: [[-26.8, 1.0, -11.2], [-16.8, 6.6, -8.4]], name: 'Decoater', label: 'Burns off lacquer before melting', pop: 'al-decoating', only: 'recycled' },
      a_rotary:  { box: [[-17.4, 0.3, -1.4], [-10.8, 5.6, 3.2]], name: 'Rotary furnace', label: 'Melts dirty scrap under salt', pop: 'al-rotary', only: 'recycled' },
      a_twin:    { box: [[-8.7, 0, -5.0], [-2.5, 4.6, -0.2]], name: 'Twin-chamber furnace', label: 'Melts coated scrap without salt', pop: 'al-twin', only: 'recycled' },
      a_slag:    { box: [[-9.4, 0, 4.6], [-2.0, 1.5, 6.8]], name: 'Salt slag', label: 'Salt, oxide and trapped metal', pop: 'al-saltslag', only: 'recycled', by: 1 },
      a_fume:    { box: [[-0.4, 4.8, -14.0], [5.6, 11.0, -11.4]], name: 'Fume filter', label: 'Catches dust and acid gas', pop: 'al-fume', only: 'recycled', by: 1 },
      a_hold:    { box: [[8.2, 0.4, -3.6], [14.6, 9.4, 1.4]], name: 'Holding furnace', label: 'Alloying, skimming and settling', pop: 'al-holding' },
      a_dross:   { box: [[12.2, 0, 3.9], [14.3, 1.4, 6.1]], name: 'Dross', label: 'Skimmed oxide with metal inside', pop: 'al-dross', by: 1 },
      a_degas:   { box: [[15.6, 4.4, -2.7], [21.6, 8.9, -0.2]], name: 'Degasser & filter', label: 'Argon takes the hydrogen, ceramic foam the oxides', pop: 'al-degassing' },
      a_dc:      { box: [[22.3, 0, -1.8], [30.1, 6.4, 1.8]], name: 'Direct-chill casting', label: 'Water sprays freeze the billets', pop: 'al-dc', cast: 'dc' },
      a_homog:   { box: [[38.4, 0, -8.2], [46.8, 5.4, -4.0]], name: 'Homogenising furnace', label: 'Evens out the metal before pressing', pop: 'al-homog', cast: 'dc' },
      a_billet:  { box: [[35.6, 0, 1.6], [44.6, 3.2, 5.2]], name: 'Billet yard', label: 'Sawn to length, ready to extrude', pop: 'al-billets', cast: 'dc' },
      a_trc:     { box: [[22.0, 0, -2.4], [28.2, 7.8, 1.6]], name: 'Twin-roll caster', label: 'Liquid to sheet in one step', pop: 'al-trc', cast: 'trc' },
      a_coil:    { box: [[38.8, 0, -1.6], [44.0, 5.2, 1.4]], name: 'Coiler', label: 'Winds the cast strip into a coil', pop: 'al-coil', cast: 'trc' }
    };
    var BELOW = { a_settle: 1, a_mud: 1, a_anode: 1, a_tap: 1, a_slag: 1, a_dross: 1, a_billet: 1, a_rotary: 1 };

    return {
      groups: G, TAGS: TAGS, BELOW: BELOW, BESIDE: {},
      set: function (route, cast) {
        opt.route = route; opt.cast = cast;
        G.prim.visible = route === 'primary'; G.rec.visible = route === 'recycled'; G.dc.visible = cast === 'dc'; G.trc.visible = cast === 'trc';
      },
      update: update
    };
  };
})();
