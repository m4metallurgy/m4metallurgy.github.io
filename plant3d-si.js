// m4metallurgy: the silicon plant in 3D, the eighth plant of plant mode.
//   Left of Jerry:  all routes: arc furnace with hood, boiler and filter, ladle, casting bed. Quartz and carbon come from the yard,
//                              or old panels and pressed sawing dust (recycling).
//                   siemens, granules: fluid bed for trichlorosilane, distillation columns, converter.
//                   short, recycle:    slag ladle and vacuum furnace.
//   Right of Jerry: siemens:  bells with glowing rods, crystal puller, float zone.
//                   granules: fluid bed with beads, two crystal pullers.
//                   short, recycle: block casting furnaces and band saw.
//                   then the wire saw for all, and
//                   solar:    squaring, cell line, panels in the sun.
//                   chip:     grinding, etching, polishing, clean room. Only with rods: the switch in plant3d.js takes care of that.
// Drawn from simple shapes with the helpers of plant3d.js, which calls M4SiliconPlant(kit) the first time
// "Silicon" is chosen. Nothing is loaded from the internet.
(function () {
  'use strict';
  window.M4SiliconPlant = function (K) {
    var THREE = K.THREE, V = K.V, rr = K.rr, rnd = K.rnd, ss = K.ss, seg = K.seg, frac = K.frac, lerp = K.lerp, clamp01 = K.clamp01;
    var track = K.track, track1 = K.track1, flick = K.flick, hot = K.hot, mesh = K.mesh, put = K.put;
    var boxM = K.boxM, cylM = K.cylM, beam = K.beam, pipe = K.pipe, railing = K.railing, sprite = K.sprite, setGlow = K.setGlow;
    var makeStream = K.makeStream, setStream = K.setStream, smoke = K.smoke, sparks = K.sparks;
    var conveyor = K.conveyor, pile = K.pile, gasPipe = K.gasPipe, stackBands = K.stackBands, between = K.between;
    var makeCanvas = K.makeCanvas, tex = K.tex, noisy = K.noisy, PUFF = K.PUFF, UNIT_BOX = K.UNIT_BOX, UNIT_CYL = K.UNIT_CYL;
    var CYCLE = K.CYCLE, PI = Math.PI;
    var tV = V(0, 0, 0), tV2 = V(0, 0, 0), aV = V(0, 0, 0), bV = V(0, 0, 0), tQ = new THREE.Quaternion(), tM = new THREE.Matrix4(), Q0 = new THREE.Quaternion(), UP = V(0, 1, 0);

    var G = {};
    ['both', 'yard', 'recycle', 'chem', 'short', 'siemens', 'granules', 'block', 'pull', 'fz', 'cz2', 'solar', 'square', 'chip'].forEach(function (k) { G[k] = new THREE.Group(); });
    var opt = { route: 'siemens', cast: 'solar' };
    // every machine brings its own movement: live(group, function (time, t) {...}); only what can be seen is worked out
    var LIVE = []; function live(g, f) { LIVE.push([g, f]); }

    /* ---------- materials ---------- */
    // deeper colours than the bare numbers would give (three.js r147 takes them as linear light)
    function std(color, rough, metal, extra) { var m = K.std(color, rough, metal, extra), c = m.color; if (!m.map) c.setRGB(Math.pow(c.r, 1.7), Math.pow(c.g, 1.7), Math.pow(c.b, 1.7)); return m; }
    var M = {};
    Object.keys(K.M).forEach(function (k) { var o = K.M[k]; M[k] = std(o.color.getHex(), o.roughness, o.metalness, { map: o.map, side: o.side }); });
    var DS = THREE.DoubleSide;
    var A = {
      quartz: std(0xf6f1e6, 0.55, 0), coal: std(0x26262a, 0.7, 0.05), wood: std(0xc08a50, 0.95, 0), woodD: std(0x8a5f38, 0.95, 0), rock: std(0x8f877b, 0.95, 0), sand: std(0xd8c9a4, 0.96, 0),
      si: std(0x8291ab, 0.28, 0.65), siD: std(0x5d6b86, 0.35, 0.6), cryst: std(0xaab8d2, 0.1, 0.92, { side: DS }), poly: std(0x6f7d97, 0.55, 0.45), wafer: std(0x7f8ea8, 0.12, 0.85, { side: DS }), cell: std(0x1f3f94, 0.25, 0.45, { side: DS }), fesi: std(0x8d8f93, 0.45, 0.5), fume: std(0xc9ccd2, 0.95, 0),
      shell: std(0x5d6b7a, 0.5, 0.45, { side: DS }), brick: std(0xa4603f, 0.92, 0, { side: DS }), brickL: std(0xd9ad84, 0.92, 0, { side: DS }), steel: std(0xaab4be, 0.35, 0.7, { side: DS }), inox: std(0xd9dee2, 0.22, 0.8, { side: DS }), cu: std(0xd98255, 0.35, 0.65, { side: DS }), graph: std(0x3a3a40, 0.75, 0.1, { side: DS }), silica: std(0xf2f4f5, 0.35, 0, { side: DS }), dark: std(0x23272f, 0.85, 0.1, { side: DS }),
      navy: std(0x2c4c74, 0.45, 0.35), navyD: std(0x2c4c74, 0.45, 0.35, { side: DS }), green: std(0x3e7d5a, 0.5, 0.3), greenD: std(0x3e7d5a, 0.5, 0.3, { side: DS }), orange: std(0xe0862e, 0.5, 0.2), redP: std(0xc23a2c, 0.5, 0.2), violet: std(0x5b4aa8, 0.5, 0.2), white: std(0xffffff, 0.9, 0), whiteD: std(0xf4f6f8, 0.6, 0, { side: DS }), bag: std(0xe9ecee, 0.85, 0),
      glass: std(0xcfe6ee, 0.1, 0.1), alu: std(0xd3d9de, 0.3, 0.75), silver: std(0xf0f4f8, 0.25, 0.6), slagG: std(0x6aa06c, 0.4, 0.05, { side: DS }), grass: std(0x5fae48, 0.9, 0), resist: std(0xe58aa8, 0.4, 0.1), boron: std(0x35a86c, 0.5, 0.05), phos: std(0xf0922e, 0.5, 0.05), iron: std(0xb1532a, 0.6, 0.1)
    };
    var TCSL = std(0x9fd08c, 0.15, 0.05, { side: DS }), WATER = std(0x2f86bd, 0.15, 0.1, { side: DS }), MILKY = std(0xdfe8f0, 0.4, 0, { side: DS });
    var GHOST = new THREE.MeshStandardMaterial({ color: 0x55606b, roughness: 0.6, metalness: 0.3, transparent: true, opacity: 0.14, depthWrite: false });
    function clear(color, op) { var m = std(color, 0.12, 0, { side: DS }); m.transparent = true; m.opacity = op; m.depthWrite = false; return m; }
    function basic(r, g, b, op) { var m = new THREE.MeshBasicMaterial({ transparent: op != null, opacity: op == null ? 1 : op, depthWrite: op == null }); m.color.setRGB(r, g, b); return m; }
    function both(m) { m.side = DS; return m; }
    function meltTex(dark, n) {
      return tex(makeCanvas(128, 64, function (g, w, h) {
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
        for (var i = 0; i < n; i++) { g.fillStyle = 'rgba(' + dark + ',' + rr(0.12, 0.45) + ')'; g.beginPath(); g.ellipse(rr(0, w), rr(0, h), rr(4, 20), rr(1.5, 6), 0, 0, 7); g.fill(); }
      }));
    }
    var MELT = both(hot(1.05, 0xffa648)), SOFT = both(hot(0.55, 0xf08c3e)), SLAGM = both(hot(0.45, 0x7fb872)), HEATER = hot(1.5, 0xff8a2c), GLOWWALL = both(hot(0.7, 0xf08a3a)), MELTTOP = hot(1.15, 0xffb85a, meltTex('170,90,10', 22));
    var STREAMM = basic(3.0, 1.75, 0.7), FLAME = basic(1.9, 0.72, 0.16, 0.5), YELLOW = basic(1.5, 1.25, 0.55), GAS = basic(1.0, 1.15, 0.8, 0.75), HGAS = basic(1.25, 1.45, 1.6, 0.7);
    /* ---------- small helpers ---------- */
    function layer(parent, x0, x1, y0, y1, z0, z1, mat) { return put(parent, boxM(x1 - x0, y1 - y0, z1 - z0, mat), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); }
    function legs(parent, x, z, r, h, mat, s) { for (var i = 0; i < 4; i++) { var a = PI / 4 + i * PI / 2; beam(parent, V(x + Math.cos(a) * r, 0, z + Math.sin(a) * r), V(x + Math.cos(a) * r, h, z + Math.sin(a) * r), s || 0.2, mat || M.dark); } }
    function hoop(parent, x, y, z, r, th, mat) { var t = mesh(new THREE.TorusGeometry(r, th, 6, 40), mat); t.rotation.x = PI / 2; return put(parent, t, x, y, z); }
    function funnel(parent, x, y, z, rt, rb, h, mat) { var f = mesh(new THREE.CylinderGeometry(rt, rb, h, 4, 1, true), mat); f.rotation.y = PI / 4; return put(parent, f, x, y, z); }
    function domed(parent, x, z, r, y0, y1, mat, segs) {
      put(parent, cylM(r, r, y1 - y0, mat, segs || 26), x, (y0 + y1) / 2, z);
      var top = mesh(new THREE.SphereGeometry(r, segs || 26, 10, 0, PI * 2, 0, PI / 2), mat); top.scale.y = 0.5; put(parent, top, x, y1, z);
      var bot = mesh(new THREE.SphereGeometry(r, segs || 26, 10, 0, PI * 2, PI / 2, PI / 2), mat); bot.scale.y = 0.5; put(parent, bot, x, y0, z);
    }
    function tube(parent, pts, r, mat, segs) { var m = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segs || 40, r, 10), mat); parent.add(m); return m; }
    function swarm(parent, n, mat, geo) { var m = new THREE.InstancedMesh(geo || new THREE.SphereGeometry(1, 8, 6), mat, n); m.frustumCulled = false; parent.add(m); return m; }
    var tE = new THREE.Euler();
    function dotR(m, i, x, y, z, ax, ay, az, sx, sy, sz) { tQ.setFromEuler(tE.set(ax, ay, az)); tM.compose(tV.set(x, y, z), tQ, tV2.set(sx, sy, sz)); m.setMatrixAt(i, tM); }   // the same, turned
    function dot(m, i, x, y, z, sx, sy, sz) { tM.compose(tV.set(x, y, z), Q0, tV2.set(sx, sy == null ? sx : sy, sz == null ? sx : sz)); m.setMatrixAt(i, tM); }
    // A round vessel cut open towards the viewer. prof: closed outline of the wall [[radius, height], ...].
    // The back half is turned on a lathe; the two cut faces are flat, in the colour given as `face`.
    function cut(parent, x, z, prof, mat, face) {
      var g = new THREE.Group(), p = prof.map(function (q) { return new THREE.Vector2(q[0], q[1]); });
      g.add(mesh(new THREE.LatheGeometry(p.concat([p[0].clone()]), 36, PI / 2, PI), mat));
      if (face !== null) {
        var sh = new THREE.ShapeGeometry(new THREE.Shape(p)), f = face || mat;
        [1, -1].forEach(function (s) { var m = mesh(sh, f); m.scale.x = s; m.position.z = 0.01; g.add(m); });
      }
      return put(parent, g, x, 0, z);
    }
    function ringP(r0, r1, y0, y1) { return [[r0, y0], [r1, y0], [r1, y1], [r0, y1]]; }                       // outline of a plain wall
    function fill(parent, x, z, r, y0, y1, mat, top) {                                                   // liquid in a cut vessel
      var g = cut(parent, x, z, [[0, y0], [r, y0], [r, y1], [0, y1]], mat);
      if (top) { var t = mesh(new THREE.CircleGeometry(r, 36, 0, PI), top, true); t.rotation.x = -PI / 2; put(g, t, 0, y1 + 0.012, 0); g.userData.top = t; }
      return g;
    }
    function hoopBack(g, x, y, z, r, th, mat) { var h = mesh(new THREE.TorusGeometry(r, th, 6, 30, PI), mat || M.dark); h.rotation.x = -PI / 2; return put(g, h, x, y, z); }   // ring behind a cut vessel
    function info(n, f) { var L = []; for (var i = 0; i < n; i++) L.push(f(i)); return L; }

    /* ---------- the hall: crane runway along the plant ---------- */
    var RY = 14.2, RZB = -8.6, RZF = 9.4;
    (function () {
      [-24.9, -14.5, -4.4, 4.9, 14.8, 25.5, 39.9, 47.9].forEach(function (x) {
        beam(G.both, V(x, 0, RZB), V(x, RY, RZB), 0.36, M.frame); put(G.both, boxM(0.85, 0.12, 0.85, M.dark), x, 0.06, RZB);
        var m = beam(G.both, V(x, 0, RZF), V(x, RY, RZF), 0.36, GHOST); m.castShadow = m.receiveShadow = false;
      });
      beam(G.both, V(-25.1, RY, RZB), V(48.1, RY, RZB), 0.46, M.frame);
      var f = beam(G.both, V(-25.1, RY, RZF), V(48.1, RY, RZF), 0.46, GHOST); f.castShadow = f.receiveShadow = false;
      for (var x = -24.9; x < 46.6; x += 2.3) beam(G.both, V(x, RY - 0.85, RZB), V(x + 2.3, RY - 0.25, RZB), 0.1, M.frame);
    })();
    function makeCrane(parent, color) {
      var bridge = boxM(0.7, 0.62, RZF - RZB + 0.6, color || M.yellow); put(parent, bridge, 0, RY + 0.55, (RZB + RZF) / 2);
      var trolley = boxM(1.5, 0.55, 1.4, color || M.yellow); parent.add(trolley);
      var ropes = [mesh(UNIT_CYL, M.dark), mesh(UNIT_CYL, M.dark)]; ropes.forEach(function (r) { parent.add(r); });
      return { bridge: bridge, trolley: trolley, ropes: ropes };
    }
    function setCrane(c, x, y, z) {
      c.bridge.position.x = x; c.trolley.position.set(x, RY + 1.05, z);
      [-0.25, 0.25].forEach(function (d, i) { between(c.ropes[i], V(x + d, RY + 0.8, z), V(x + d, y, z)); c.ropes[i].scale.x = c.ropes[i].scale.z = 0.05; });
    }

    var lightL = new THREE.PointLight(0xff8a3a, 0, 16, 2), lightR = new THREE.PointLight(0xffb070, 0, 15, 2); G.both.add(lightL); G.both.add(lightR);

    // a lying drum, cut open at the front: back, floor and roof stay. Runs along x from x0 to x1, may be tilted.
    var T0 = 0.42, TL = PI * 1.5 - T0;
    function drum(parent, x0, x1, y, z, R, th, mat, inner, tilt) {
      var g = new THREE.Group(), L = x1 - x0, o, r;
      o = mesh(new THREE.CylinderGeometry(R, R, L, 40, 1, true, T0, TL), mat); o.rotation.z = -PI / 2; g.add(o);
      o = mesh(new THREE.CylinderGeometry(R - th, R - th, L, 40, 1, true, T0, TL), inner); o.rotation.z = -PI / 2; g.add(o);
      [T0, T0 + TL].forEach(function (a) { var e = boxM(L, 0.03, th, inner); put(g, e, 0, -Math.sin(a) * (R - th / 2), Math.cos(a) * (R - th / 2)); e.rotation.x = Math.atan2(Math.sin(a), Math.cos(a)); });
      [-1, 1].forEach(function (s) { r = mesh(new THREE.RingGeometry(R - th, R, 40, 1, T0 + PI, TL), mat); r.material.side = DS; r.rotation.y = PI / 2; put(g, r, s * L / 2, 0, 0); });
      g.rotation.z = tilt || 0; return put(parent, g, (x0 + x1) / 2, y, z);
    }
    function tyre(g, x, R, w, mat) { var t = mesh(new THREE.CylinderGeometry(R, R, w, 40, 1, true, T0, TL), mat || M.dark); t.material.side = DS; t.rotation.z = -PI / 2; return put(g, t, x, 0, 0); }
    // liquid or bed lying in the lower part of a drum: a solid with the outline of a circle segment
    function bed(g, L, R, lvl, mat) {
      var a = Math.acos(Math.max(-1, Math.min(1, -lvl / R))), s = new THREE.Shape(), n = 48; for (var i = 0; i <= n; i++) { var t = -PI / 2 - a + 2 * a * i / n, x = Math.cos(t) * R, y = Math.sin(t) * R; if (i) s.lineTo(x, y); else s.moveTo(x, y); }
      var m = mesh(new THREE.ExtrudeGeometry(s, { depth: L, bevelEnabled: false, curveSegments: 6 }), mat); m.rotation.y = PI / 2; return put(g, m, -L / 2, 0, 0);
    }
    // a box open to the front
    function tray(parent, x0, x1, y0, y1, z0, z1, th, mat) {
      layer(parent, x0, x1, y0, y0 + th, z0, z1, mat); layer(parent, x0, x1, y0 + th, y1, z0, z0 + th, mat);
      layer(parent, x0, x0 + th, y0 + th, y1, z0 + th, z1, mat); layer(parent, x1 - th, x1, y0 + th, y1, z0 + th, z1, mat);
    }
    function lamina(parent, w, h, mat, x, y, z) { var p = mesh(new THREE.PlaneGeometry(w, h), mat, true); return put(parent, p, x, y, z); }
    function stirrer(parent, x, y0, y1, z, r, motor) {
      var g = new THREE.Group(); put(parent, g, x, 0, z); put(parent, boxM(0.7, 0.5, 0.7, motor || A.orange), x, y1 + 0.25, z); put(g, cylM(0.09, 0.09, y1 - y0, M.dark, 12), 0, (y0 + y1) / 2, 0);
      [0, 1].forEach(function (k) { var b = boxM(r * 2, 0.24, 0.1, M.dark); put(g, b, 0, y0 + 0.15, 0); b.rotation.set(0.5, k * PI / 2, 0); }); return g;
    }
    // a cut standing tank with liquid; returns the liquid
    function tank(parent, x, z, R, y0, y1, lvl, liq, mat) { put(parent, cylM(R + 0.2, R + 0.2, y0, M.concrete, 34), x, y0 / 2, z); cut(parent, x, z, [[0, y0], [R, y0], [R, y1], [R - 0.12, y1], [R - 0.12, y0 + 0.12], [0, y0 + 0.12]], mat || A.steel); return fill(parent, x, z, R - 0.13, y0 + 0.13, lvl, liq); }
    var ICO = new THREE.IcosahedronGeometry(1, 0), OCT = new THREE.OctahedronGeometry(1, 0);
    function truck(parent, x, z, col, load, turn) {
      var g = new THREE.Group(); put(g, boxM(3.4, 0.3, 1.5, M.dark), 0, 0.75, 0); put(g, boxM(0.95, 1.2, 1.5, col), 1.35, 1.4, 0); put(g, boxM(0.1, 0.5, 1.2, M.dark), 1.84, 1.65, 0);
      var b = boxM(2.3, 0.75, 1.7, col); put(g, b, -0.45, 1.3, 0); pile(g, -0.45, 0, 0.85, 0.75, load, 1.2).position.y = 1.95;
      [-1.1, -0.2, 1.2].forEach(function (d) { [-0.75, 0.75].forEach(function (e) { var w = cylM(0.42, 0.42, 0.3, M.dark, 20); w.rotation.x = PI / 2; put(g, w, d, 0.42, e); }); }); g.rotation.y = turn || 0; return put(parent, g, x, 0, z);
    }

    function board(w, h, txt, col, size) { return std(0xffffff, 0.9, 0, { map: tex(makeCanvas(192, 128, function (c, W, H) { c.fillStyle = '#eff2f4'; c.fillRect(0, 0, W, H); c.fillStyle = col; c.fillRect(0, H * 0.7, W, H * 0.12); c.fillStyle = '#37414c'; c.font = 'bold ' + size + 'px sans-serif'; c.textAlign = 'center'; c.fillText(txt, W / 2, H * 0.48); })) }); }
    function bag(parent, x, y, z, txt, col, size) { var m = mesh(new THREE.BoxGeometry(1.4, 1.3, 1.3), [A.bag, A.bag, A.bag, A.bag, board(1.4, 1.3, txt, col, size), A.bag]); return put(parent, m, x, y + 0.65, z); }

    function sign2(parent, x, y, z, s) { var m = std(0xffffff, 0.8, 0, { map: tex(makeCanvas(128, 128, function (c) { c.fillStyle = '#8b939c'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#f7c51e'; c.beginPath(); c.moveTo(64, 10); c.lineTo(120, 112); c.lineTo(8, 112); c.fill(); c.strokeStyle = '#1c1c20'; c.lineWidth = 5; c.stroke(); c.fillStyle = '#1c1c20'; c.beginPath(); c.moveTo(72, 34); c.lineTo(46, 74); c.lineTo(62, 74); c.lineTo(54, 102); c.lineTo(82, 62); c.lineTo(66, 62); c.closePath(); c.fill(); })) }); return put(parent, mesh(new THREE.PlaneGeometry(s, s), m), x, y, z); }
    function done() { for (var i = 0; i < arguments.length; i++) arguments[i].instanceMatrix.needsUpdate = true; }
    function bucketBox(parent, x0, x1, z0, z1, h, mat) { layer(parent, x0, x1, 0, h, z0, z0 + 0.25, mat); layer(parent, x0, x0 + 0.25, 0, h, z0, z1, mat); layer(parent, x1 - 0.25, x1, 0, h, z0, z1, mat); }

    /* ======================================================================
       YARD: quartz, coal and wood chips (not for recycling)
       ====================================================================== */
    var AFX = -36.6, AFZ = -5.0;
    (function () {
      var g = G.yard, i, q;
      [[-47.9, -10.4, 2.1, 2.9, A.quartz], [-43.6, -11.4, 1.6, 2.1, A.coal], [-47.6, -4.6, 1.7, 2.0, A.wood]].forEach(function (p) { pile(g, p[0], p[1], p[2], p[3], p[4], 1.15); });
      bucketBox(g, -50.2, -45.4, -12.8, -7.4, 1.5, M.concrete); bucketBox(g, -45.4, -41.4, -13.2, -9.0, 1.5, M.concrete); bucketBox(g, -49.8, -45.2, -6.6, -2.2, 1.2, M.concrete);
      for (i = 0; i < 46; i++) { q = mesh(ICO, A.quartz); var r = rr(0.16, 0.36), a = rr(0, 6.28), d = rr(1.7, 2.7); q.scale.set(r, r * 0.8, r); q.rotation.set(rr(0, 3), rr(0, 3), 0); put(g, q, -47.9 + Math.cos(a) * d * 1.1, i % 3 ? r * 0.5 : rr(0.3, 1.1), -10.4 + Math.abs(Math.sin(a)) * d); }
      for (i = 0; i < 40; i++) { q = mesh(UNIT_BOX, i % 3 ? A.wood : A.woodD); q.scale.set(rr(0.25, 0.5), 0.07, rr(0.15, 0.3)); q.rotation.set(rr(-0.6, 0.6), rr(0, 3), rr(-0.4, 0.4)); a = rr(0, 6.28); d = Math.sqrt(rnd()) * 1.7; put(g, q, -47.6 + Math.cos(a) * d * 1.15, 2.02 * (1 - d / 1.8) + 0.12, -4.6 + Math.sin(a) * d); }
      truck(g, -46.4, 1.6, M.yellow, A.quartz, 0.05);
      conveyor(g, V(-44.0, 0.9, -7.8), V(-39.0, 9.6, -8.0), 0.9, A.quartz, { speed: 1.1 }); beam(g, V(-40.4, 0, -8.0), V(-40.4, 7.0, -8.0), 0.24, M.frame); beam(g, V(-42.4, 0, -7.9), V(-42.4, 3.5, -7.9), 0.24, M.frame);
    })();

    /* ======================================================================
       RECYCLING: old panels, frames off, glass off; sawing dust pressed into lumps
       ====================================================================== */
    function panel(parent, x, y, z, w, h, s) {   // one solar panel, lying in its own group: glass side towards +z
      var p = new THREE.Group(), i, nx = 6, ny = Math.round(nx * h / w); put(p, boxM(w, h, 0.09, A.alu), 0, 0, 0); put(p, boxM(w - 0.12, h - 0.12, 0.02, A.whiteD), 0, 0, 0.045);
      var m = new THREE.InstancedMesh(UNIT_BOX, A.cell, nx * ny), k = 0, cw = (w - 0.2) / nx, ch = (h - 0.2) / ny; for (i = 0; i < nx * ny; i++) dot(m, k++, -w / 2 + 0.1 + cw * (i % nx + 0.5), -h / 2 + 0.1 + ch * (Math.floor(i / nx) + 0.5), 0.06, cw * 0.93, ch * 0.93, 0.012); m.instanceMatrix.needsUpdate = true; p.add(m); p.scale.setScalar(s || 1); return put(parent, p, x, y, z);
    }
    var KPX = -42.6, KPZ = -4.2, kpR, kpB, kpD;
    (function () {
      var g = G.recycle, i, p; for (i = 0; i < 13; i++) { p = panel(g, -47.6 + rr(-0.25, 0.25), 0.16 + i * 0.13, -8.6 + rr(-0.2, 0.2), 3.4, 2.1); p.rotation.set(-PI / 2 + rr(-0.02, 0.02), 0, rr(-0.09, 0.09)); }
      p = panel(g, -48.6, 1.55, -5.4, 2.0, 3.0); p.rotation.set(-0.28, 0.25, 0); p = panel(g, -46.2, 1.5, -5.7, 2.0, 3.0); p.rotation.set(-0.3, 0.1, 0.06);
      // frames and glass, taken off
      for (i = 0; i < 9; i++) { p = boxM(3.2, 0.08, 0.08, A.alu); put(g, p, -47.6 + rr(-0.2, 0.2), 0.1 + (i % 3) * 0.1, 1.6 + (i % 4) * 0.16); p.rotation.y = rr(-0.1, 0.1); } layer(g, -49.3, -45.9, 0, 0.1, 2.9, 4.9, A.woodD); for (i = 0; i < 7; i++) layer(g, -49.1 + 0.02 * i, -46.1 + 0.02 * i, 0.12 + i * 0.1, 0.19 + i * 0.1, 3.0, 4.8, A.glass);
      // press: grey sawing dust in, lumps out
      layer(g, KPX - 1.3, KPX + 1.3, 0, 0.7, KPZ - 1.2, KPZ + 1.2, A.navy); layer(g, KPX - 1.25, KPX - 0.85, 0.7, 4.6, KPZ - 0.9, KPZ + 0.1, A.navy); layer(g, KPX + 0.85, KPX + 1.25, 0.7, 4.6, KPZ - 0.9, KPZ + 0.1, A.navy); layer(g, KPX - 1.3, KPX + 1.3, 4.6, 5.4, KPZ - 1.0, KPZ + 0.4, A.navy); put(g, cylM(0.3, 0.3, 1.2, M.steel, 20), KPX, 5.6, KPZ - 0.3);
      kpR = new THREE.Group(); put(g, kpR, KPX, 0, KPZ - 0.2); put(kpR, cylM(0.2, 0.2, 1.8, M.steel, 18), 0, 3.7, 0); put(kpR, boxM(1.3, 0.5, 1.0, M.dark), 0, 2.7, 0); layer(g, KPX - 0.85, KPX + 0.85, 0.7, 1.1, KPZ - 0.8, KPZ + 0.5, M.steel); kpB = put(g, boxM(1.1, 0.6, 0.8, A.siD), KPX, 1.4, KPZ - 0.15);
      pile(g, -42.4, -9.8, 1.6, 1.7, A.siD, 1.2); bucketBox(g, -44.6, -40.2, -11.6, -7.8, 1.2, M.concrete); funnel(g, KPX - 0.0, 7.2, KPZ - 1.6, 0.9, 0.3, 1.2, A.greenD); beam(g, V(KPX, 0, KPZ - 2.0), V(KPX, 6.7, KPZ - 2.0), 0.2, M.frame);
      for (i = 0; i < 15; i++) { p = boxM(0.52, 0.34, 0.42, A.siD); put(g, p, -43.6 + (i % 5) * 0.62, 0.18 + Math.floor(i / 5) * 0.36, 1.7 + rr(-0.06, 0.06)); }
      conveyor(g, V(-41.4, 0.9, -6.6), V(-38.9, 9.4, -7.6), 0.8, A.siD, { speed: 1.0 }); beam(g, V(-40.2, 0, -7.2), V(-40.2, 5.2, -7.2), 0.22, M.frame);
      kpD = swarm(g, 40, A.si, ICO);
      live(G.recycle, function (time) {
        var c = frac(time / 4), y = c < 0.35 ? lerp(0, -0.95, ss(c / 0.35)) : c < 0.5 ? -0.95 : lerp(-0.95, 0, ss((c - 0.5) / 0.2)); if (c > 0.7) y = 0; kpR.position.y = y; kpB.position.set(KPX + (c > 0.75 ? 1.9 * ss((c - 0.75) / 0.2) : 0), 1.42, KPZ - 0.15); kpB.scale.y = c < 0.35 ? lerp(1.5, 0.75, ss(c / 0.35)) : 0.75; kpB.visible = c < 0.96;
        for (var i = 0; i < 40; i++) { var f = frac(time * 0.8 + i * 0.137), on = c > 0.72 || c < 0.1; dot(kpD, i, KPX + 0.25 * Math.sin(i * 7) * (1 - f), 6.6 - f * 4.9, KPZ - 0.9 + f * 0.6, on ? 0.05 : 0.0001); } done(kpD);
      });
    })();

    /* ======================================================================
       ARC FURNACE, all routes
       ====================================================================== */
    var elec = [], afGlow, afSpark, afF, afT, afFi;
    (function () {
      var g = G.both, i, R = 3.35; put(g, cylM(3.7, 3.9, 1.5, M.concrete, 44), AFX, 0.75, AFZ);
      cut(g, AFX, AFZ, [[0, 1.5], [R, 1.5], [R, 6.3], [R - 0.2, 6.3], [R - 0.2, 1.7], [0, 1.7]], A.shell, A.navy); cut(g, AFX, AFZ, [[0, 1.7], [R - 0.2, 1.7], [R - 0.2, 6.2], [R - 0.65, 6.2], [R - 0.75, 2.35], [0, 2.35]], A.brick, A.brickL); [2.6, 4.2, 5.8].forEach(function (y) { hoopBack(g, AFX, y, AFZ, R + 0.05, 0.09); });
      fill(g, AFX, AFZ, 2.6, 2.36, 3.05, MELT);                                                                      // liquid silicon
      cut(g, AFX, AFZ - 0.02, [[0, 3.05], [2.6, 3.05], [2.62, 3.7], [1.5, 4.35], [0, 4.5]], GLOWWALL);                // the hot cavity below the charge
      cut(g, AFX, AFZ + 0.0, [[0, 4.5], [1.5, 4.35], [2.62, 3.7], [2.66, 6.0], [1.4, 6.35], [0, 6.2]], std(0x6b5c52, 0.95, 0)); // charge of quartz and carbon
      var a = swarm(g, 120, A.quartz, ICO), b = swarm(g, 110, A.coal, ICO), c = swarm(g, 60, A.wood, UNIT_BOX), n = 0; for (i = 0; i < 120; i++) { var x = rr(-2.55, 2.55), lo = lerp(4.6, 3.95, Math.abs(x) / 2.6), y = rr(lo, 6.1); dot(a, i, AFX + x, y, AFZ + 0.04, rr(0.1, 0.22), rr(0.09, 0.18), 0.1); if (i < 110) { x = rr(-2.55, 2.55); lo = lerp(4.6, 3.95, Math.abs(x) / 2.6); dot(b, i, AFX + x, rr(lo, 6.1), AFZ + 0.05, rr(0.07, 0.15), rr(0.07, 0.13), 0.1); } if (i < 60) { x = rr(-2.4, 2.4); var z = -rr(0.1, 1.9); dotR(c, i, AFX + x, 6.32 + rr(0, 0.12), AFZ + z, rr(-0.4, 0.4), rr(0, 3), rr(-0.4, 0.4), 0.3, 0.06, 0.18); } } done(a, b, c);
      // three carbon electrodes, the middle one in the cut
      [[0, 0.12], [-1.35, -1.55], [1.35, -1.55]].forEach(function (p, k) { var e = new THREE.Group(); put(g, e, AFX + p[0], 0, AFZ + p[1]); put(e, cylM(0.48, 0.48, 7.6, A.graph, 26), 0, 8.0, 0); put(e, mesh(new THREE.SphereGeometry(0.48, 24, 12), hot(1.2, 0xffb060)), 0, 4.2, 0).scale.y = 0.4; put(e, cylM(0.72, 0.72, 0.7, A.cu, 26), 0, 8.3, 0); put(e, cylM(0.62, 0.62, 1.7, M.light, 26), 0, 10.4, 0); elec.push(e); });
      // hood, electrode floor, power
      [[-3.3, -2.9], [3.3, -2.9], [-3.3, 0.3], [3.3, 0.3]].forEach(function (p) { var m = beam(g, V(AFX + p[0], 0, AFZ + p[1]), V(AFX + p[0], 9.6, AFZ + p[1]), 0.26, p[1] > 0 ? GHOST : M.frame); if (p[1] > 0) m.castShadow = false; });
      cut(g, AFX, AFZ, [[3.3, 7.2], [3.42, 7.2], [2.2, 9.0], [1.0, 9.3], [1.0, 9.2], [2.12, 8.9]], M.light); layer(g, AFX - 3.6, AFX + 3.6, 9.6, 9.78, AFZ - 3.2, AFZ - 0.9, M.grey); railing(g, V(AFX - 3.6, 9.78, AFZ - 0.9), V(AFX + 3.6, 9.78, AFZ - 0.9), 0.8);
      put(g, boxM(2.4, 3.0, 1.6, M.grey), AFX - 0.6, 1.5, -12.2); sign2(g, AFX - 0.6, 2.0, -11.38, 1.0); [-1.35, 0, 1.35].forEach(function (d) { tube(g, [V(AFX - 0.6 + d * 0.4, 3.0, -12.2), V(AFX - 0.6 + d * 0.5, 6.6, -11.2), V(AFX + d, 8.4, -8.8), V(AFX + d, 8.3, -7.0)], 0.09, A.cu, 24); });
      // spout
      beam(g, V(AFX + 3.1, 2.75, AFZ + 0.05), V(AFX + 4.0, 2.55, AFZ + 0.05), 0.42, A.brickL); layer(g, AFX + 2.7, AFX + 4.0, 2.72, 2.8, AFZ - 0.1, AFZ + 0.2, MELT);
      afGlow = put(g, sprite('#ff9a40', 6.4, 0.55), AFX, 3.7, AFZ + 0.9); afSpark = sparks(g, 50, { origin: V(AFX, 4.0, AFZ + 0.2), dir: V(0, 1, 0.2), spread: 1.4, speed: 3.0, life: 0.6 }); afF = swarm(g, 34, FLAME); afT = swarm(g, 60, HGAS); afFi = info(60, function (i) { return { x: rr(-2.2, 2.2), k: rnd(), sp: rr(0.2, 0.4), a: rr(0, 6), s: rr(0.05, 0.11) }; });
    })();
    var afArc = [0, 1, 2, 3].map(function () { return put(G.both, boxM(0.07, 1, 0.07, basic(3.2, 3.0, 2.6)), 0, 0, 0); });
    live(G.both, function (time) {
      var i, p, f; elec.forEach(function (e, k) { e.position.y = 0.12 * Math.sin(time * 0.35 + k * 2.1); }); setGlow(afGlow, 0.6 + 0.5 * flick(time, 2)); afSpark.level = 0.8;
      for (i = 0; i < 4; i++) { var q = Math.floor(time * 14 + i * 3), a = Math.sin(q * 12.9 + i) * 0.55, b = Math.sin(q * 7.3 + i * 2) * 0.35; between(afArc[i], V(AFX + a * 0.5, 4.02, AFZ + 0.3), V(AFX + a + b, 3.08, AFZ + 0.35)); afArc[i].scale.x = afArc[i].scale.z = 0.05 + 0.05 * flick(time, i); afArc[i].visible = (q + i) % 3 > 0; }
      // small flames where carbon monoxide burns on top, gas that rises through the charge
      for (i = 0; i < 34; i++) { p = afFi[i]; f = frac(time * (0.7 + p.sp) + p.k); dot(afF, i, AFX + p.x * 1.05 + 0.12 * Math.sin(f * 7 + p.a), 6.35 + f * 1.1, AFZ - 0.3 - 1.8 * frac(p.k * 7), 0.2 * (1 - f) + 0.01, 0.34 * (1 - f) + 0.01, 0.2 * (1 - f) + 0.01); }
      for (i = 0; i < 60; i++) { p = afFi[i]; f = frac(time * p.sp + p.k); dot(afT, i, AFX + p.x * (0.9 + 0.1 * f) + 0.1 * Math.sin(f * 9 + p.a), 3.2 + f * 2.9, AFZ + 0.12, p.s * Math.sin(f * PI) + 0.004); } done(afF, afT);
      lightL.position.set(AFX + 1, 4.2, AFZ + 3.2); lightL.intensity = 1.5 + 0.8 * flick(time, 3);
    });

    /* ---------- hot gas: boiler, then filter with bags; silica fume in big bags ---------- */
    var FHX = -28.4, FHZ = -11.6, fhD, fhS;
    (function () {
      var g = G.both, i, x; pipe(g, V(AFX, 9.3, AFZ - 1.4), V(AFX, 11.0, AFZ - 3.0), 0.75, M.light); pipe(g, V(AFX, 11.0, AFZ - 3.0), V(-33.4, 11.0, -11.6), 0.75, M.light); domed(g, -33.0, -11.8, 1.35, 0.6, 9.6, A.orange); [2.4, 5.0, 7.6].forEach(function (y) { hoop(g, -33.0, y, -11.8, 1.4, 0.07, M.dark); }); pipe(g, V(-34.0, 7.6, -10.6), V(-34.0, 12.4, -10.6), 0.14, M.light);
      put(g, boxM(1.9, 1.3, 1.5, A.green), -31.9, 0.65, -8.9); var tu = cylM(0.55, 0.38, 1.3, M.light, 24); tu.rotation.z = PI / 2; put(g, tu, -31.9, 1.7, -8.9); tube(g, [V(-32.6, 8.0, -10.6), V(-32.2, 7.2, -9.6), V(-32.2, 3.0, -9.0), V(-32.3, 1.9, -8.9)], 0.1, M.light, 24);
      pipe(g, V(-32.0, 9.4, -11.9), V(-30.4, 9.4, -11.9), 0.6, M.light); // filter house, front open
      layer(g, FHX - 2.4, FHX + 2.4, 3.6, 10.4, FHZ - 1.4, FHZ - 1.2, M.light); layer(g, FHX - 2.4, FHX - 2.2, 3.6, 10.4, FHZ - 1.4, FHZ + 1.2, M.light); layer(g, FHX + 2.2, FHX + 2.4, 3.6, 10.4, FHZ - 1.4, FHZ + 1.2, M.light); layer(g, FHX - 2.5, FHX + 2.5, 10.4, 10.7, FHZ - 1.5, FHZ + 1.3, M.light); layer(g, FHX - 2.2, FHX + 2.2, 9.0, 9.1, FHZ - 1.2, FHZ + 1.1, M.grey);
      for (i = 0; i < 14; i++) put(g, cylM(0.24, 0.24, 5.0, A.white, 14), FHX - 1.85 + (i % 7) * 0.62, 6.5, FHZ - 0.7 + Math.floor(i / 7) * 1.1); [-1.2, 1.2].forEach(function (d) { funnel(g, FHX + d, 2.8, FHZ, 1.7, 0.28, 1.7, M.light); }); [[-2.3, -1.2], [2.3, -1.2], [-2.3, 1.1], [2.3, 1.1]].forEach(function (p) { beam(g, V(FHX + p[0], 0, FHZ + p[1]), V(FHX + p[0], 3.6, FHZ + p[1]), 0.22, M.frame); });
      put(g, cylM(0.5, 0.65, 14.6, M.light, 22), FHX + 3.6, 7.3, FHZ - 0.6); stackBands(g, FHX + 3.6, FHZ - 0.6, 14.6, 0.55); pipe(g, V(FHX + 2.3, 9.8, FHZ), V(FHX + 3.5, 9.8, FHZ - 0.5), 0.45, M.light);
      [-1.2, 1.2].forEach(function (d) { bag(g, FHX + d, 0.05, FHZ + 0.1, 'SiO₂', '#8d97a5', 58); });
      fhD = swarm(g, 60, A.fume, ICO); fhS = smoke(g, V(FHX + 3.6, 14.9, FHZ - 0.6), { n: 6, life: 7, rise: 4.6, spread: 0.8, size: 2.0, opacity: 0.1, windX: 0.9 });
      live(G.both, function (time) { for (var i = 0; i < 60; i++) { var p = afFi[i], f = frac(time * p.sp * 0.7 + p.k); if (i < 36) dot(fhD, i, FHX - 1.85 + (i % 7) * 0.62 + 0.3 * Math.sin(i * 5), 8.8 - f * 5.2, FHZ + 0.72, 0.06); else dot(fhD, i, FHX + (i % 2 ? -1.2 : 1.2) + 0.08 * Math.sin(i * 9), 2.2 - f * 1.0, FHZ + 0.3, 0.05); } done(fhD); });
    })();

    /* ---------- ladle with oxygen, casting bed, products for steel and aluminium ---------- */
    var LDX = -31.0, LDZ = -4.95, ldS = makeStream(G.both, 0.13, STREAMM, '#ffb060'), ldB, ldO, ldGlow, ldSm, ldInfo, CBX0 = -28.6, CBX1 = -23.6, cbM, cbL, cbG;
    (function () {
      var g = G.both, i; put(g, boxM(3.4, 0.35, 2.6, M.dark), LDX, 0.35, LDZ); [-1.2, 1.2].forEach(function (d) { [-1.0, 1.0].forEach(function (e) { var w = cylM(0.32, 0.32, 0.2, M.steel, 20); w.rotation.x = PI / 2; put(g, w, LDX + d, 0.32, LDZ + e * 1.25); }); });
      cut(g, LDX, LDZ, [[0, 0.55], [1.25, 0.55], [1.45, 2.45], [1.33, 2.45], [1.15, 0.67], [0, 0.67]], A.shell, A.navy); cut(g, LDX, LDZ, [[0, 0.67], [1.15, 0.67], [1.33, 2.43], [1.12, 2.43], [0.96, 0.92], [0, 0.92]], A.brick, A.brickL); fill(g, LDX, LDZ, 1.02, 0.93, 2.0, MELT); fill(g, LDX, LDZ, 1.08, 2.0, 2.16, SLAGM); hoopBack(g, LDX, 1.6, LDZ, 1.42, 0.09); [-1, 1].forEach(function (s) { var t = cylM(0.16, 0.16, 0.5, M.steel, 14); t.rotation.z = PI / 2; put(g, t, LDX + s * 1.6, 1.8, LDZ - 0.2); });
      pipe(g, V(LDX - 0.05, 0.45, LDZ + 0.1), V(LDX - 0.05, 0.95, LDZ + 0.1), 0.1, M.blue); tube(g, [V(LDX, 0.45, LDZ + 0.1), V(LDX + 1.2, 0.3, LDZ + 0.9), V(LDX + 1.4, 0.4, -7.2), V(LDX + 0.6, 1.2, -8.0)], 0.07, M.blue, 30);
      cut(g, LDX, LDZ, [[1.7, 4.2], [1.8, 4.2], [0.6, 5.6], [0.6, 6.4], [0.5, 6.4], [0.5, 5.55]], M.light); tube(g, [V(LDX, 6.3, LDZ), V(LDX, 7.6, LDZ - 1.0), V(LDX, 8.6, -8.4), V(-29.6, 9.3, -10.8)], 0.45, M.light, 26);
      ldB = swarm(g, 46, basic(1.6, 1.5, 1.3, 0.75)); ldO = swarm(g, 26, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), OCT); ldGlow = put(g, sprite('#ffb060', 3.6, 0.5), LDX, 2.0, LDZ + 0.7); ldInfo = info(46, function () { return { x: rr(-0.8, 0.8), k: rnd(), sp: rr(0.4, 0.7), a: rr(0, 6), s: rr(0.05, 0.1) }; });
      ldSm = smoke(g, V(LDX, 2.4, LDZ + 0.2), { n: 6, life: 3.4, rise: 2.6, spread: 0.5, size: 1.3, opacity: 0.3, windX: 0.05 });
      // casting bed: a glowing sheet that cools, then lumps
      layer(g, CBX0, CBX1, 0.5, 0.75, -6.4, -3.4, M.grey); [[CBX0, CBX0 + 0.15, -6.4, -3.4], [CBX1 - 0.15, CBX1, -6.4, -3.4], [CBX0, CBX1, -6.4, -6.25]].forEach(function (b) { layer(g, b[0], b[1], 0.75, 1.1, b[2], b[3], M.dark); }); [[CBX0 + 0.4, -6], [CBX1 - 0.4, -6], [CBX0 + 0.4, -3.8], [CBX1 - 0.4, -3.8]].forEach(function (p) { beam(g, V(p[0], 0, p[1]), V(p[0], 0.5, p[1]), 0.3, M.frame); });
      cbM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.4 }); put(g, boxM(4.6, 0.16, 2.8, cbM), (CBX0 + CBX1) / 2, 0.84, -4.85); cbG = put(g, sprite('#ffb060', 4.6, 0.45), (CBX0 + CBX1) / 2, 1.3, -4.4);
      cbL = swarm(g, 70, A.si, ICO); for (i = 0; i < 70; i++) { var a = rr(0, 6.28), d = Math.sqrt(rnd()) * 1.15, s = rr(0.12, 0.26); dotR(cbL, i, -26.1 + Math.cos(a) * d * 1.4, 0.92 * (1 - d / 1.25) + 0.1, 3.0 + Math.sin(a) * d * 0.8, a, i, 0, s, s * 0.75, s); } done(cbL);
      // for the steel plant: ferrosilicon and a coil of electrical steel
      pile(g, -35.4, 3.0, 1.35, 1.35, A.fesi, 1.2); var fe = swarm(g, 60, A.fesi, OCT); for (i = 0; i < 60; i++) { a = rr(0, 6.28); d = Math.sqrt(rnd()) * 1.5; s = rr(0.1, 0.22); dotR(fe, i, -35.4 + Math.cos(a) * d * 1.2, 1.4 * Math.max(0, 1 - d / 1.4) + 0.1, 3.0 + Math.sin(a) * d * 0.8, a, i, 0, s, s, s); } done(fe); bag(g, -32.8, 0, 3.0, 'FeSi 75', '#8a5a34', 44);
      [0, 1].forEach(function (k) { var c = mesh(new THREE.TorusGeometry(0.62, 0.34, 20, 44), k ? M.light : A.steel); c.scale.z = 1.5; put(g, c, -30.6 + k * 1.75, 0.98, 3.0); c.rotation.y = 0.35; });
    })();
    var CBH = new THREE.Color(2.6, 1.15, 0.35), CBC = new THREE.Color(0.25, 0.3, 0.42), LDC = [new THREE.Color(0.75, 0.8, 0.88), new THREE.Color(0.95, 0.85, 0.35)];
    live(G.both, function (time, t) {
      var i, p, f, x, y; setStream(ldS, aV.set(AFX + 4.0, 2.72, AFZ + 0.05), bV.set(LDX - 0.75, 2.05, LDZ + 0.1), t < 17); setGlow(ldGlow, 0.55 + 0.25 * flick(time, 5)); ldSm.level = t < 34 ? 1 : 0.3;
      for (i = 0; i < 46; i++) { p = ldInfo[i]; f = frac(time * p.sp + p.k); x = p.x * ss(f * 1.6); y = 0.98 + f * 1.05; dot(ldB, i, LDX + x + 0.05 * Math.sin(f * 12 + p.a), y, LDZ + 0.14, p.s * (0.6 + 0.7 * f)); if (i < 26) { f = frac(time * 0.14 + p.k); dotR(ldO, i, LDX + p.x + 0.1 * Math.sin(time + p.a), 1.0 + f * 1.1, LDZ + 0.2, p.a + time, p.a, 0, 0.065, 0.065, 0.065); ldO.setColorAt(i, LDC[i % 2]); } } ldO.instanceColor.needsUpdate = true; done(ldB, ldO);
      f = clamp01(t / 26); cbM.color.copy(CBH).lerp(CBC, ss(f)); cbM.emissive.setRGB(1.0, 0.42, 0.08); cbM.emissiveIntensity = 1.5 * Math.max(0, 1 - f * 1.5); setGlow(cbG, 0.7 * Math.max(0, 1 - f * 1.6));
    });

    /* ======================================================================
       THE DETOUR THROUGH A LIQUID: fluid bed, columns, converter (siemens, granules)
       ====================================================================== */
    var TCX = -20.6, TCZ = -5.0, DCX = -13.9, DCZ = -4.9, LPX = -7.4, LPZ = -5.0;
    (function () {
      var g = G.chem, i, y; legs(g, TCX, TCZ, 1.15, 1.6, M.frame, 0.2);
      cut(g, TCX, TCZ, [[0, 1.2], [0.5, 1.3], [1.15, 2.2], [1.15, 6.2], [1.6, 7.0], [1.6, 8.6], [0.9, 9.3], [0, 9.4], [0, 9.25], [0.85, 9.15], [1.46, 8.5], [1.46, 7.05], [1.01, 6.25], [1.01, 2.25], [0.42, 1.43], [0, 1.35]], A.shell, A.steel); cut(g, TCX, TCZ - 0.02, [[0, 1.4], [0.42, 1.48], [1.0, 2.28], [1.0, 5.4], [0, 5.5]], std(0xe9b98a, 0.9, 0)); [2.6, 4.4, 6.0].forEach(function (y) { hoopBack(g, TCX, y, TCZ, 1.2, 0.07); }); [-0.6, 0, 0.6].forEach(function (x) { pipe(g, V(TCX + x, 2.5, TCZ + 0.05), V(TCX + x, 5.0, TCZ + 0.05), 0.05, M.blue); });
      // cyclone and cooler
      put(g, cylM(0.55, 0.55, 1.1, A.steel, 24), TCX + 2.4, 8.4, TCZ - 1.4); put(g, mesh(new THREE.CylinderGeometry(0.55, 0.12, 1.6, 24), A.steel), TCX + 2.4, 7.05, TCZ - 1.4); tube(g, [V(TCX, 9.3, TCZ), V(TCX + 0.4, 10.2, TCZ - 0.4), V(TCX + 1.6, 10.0, TCZ - 1.2), V(TCX + 1.95, 8.7, TCZ - 1.4)], 0.2, M.light, 26); tube(g, [V(TCX + 2.4, 6.3, TCZ - 1.4), V(TCX + 2.2, 5.2, TCZ - 1.2), V(TCX + 1.1, 4.8, TCZ - 0.5)], 0.1, A.steel, 16); beam(g, V(TCX + 2.4, 0, TCZ - 2.1), V(TCX + 2.4, 8.4, TCZ - 2.1), 0.2, M.frame);
      tube(g, [V(TCX + 2.4, 8.9, TCZ - 1.4), V(TCX + 2.8, 9.8, TCZ - 1.8), V(TCX + 3.4, 8.8, -8.6), V(TCX + 3.4, 7.0, -9.4)], 0.18, M.light, 26); domed(g, TCX + 3.4, -10.2, 0.85, 1.0, 6.4, M.blue); funnel(g, TCX - 1.9, 7.2, TCZ - 1.8, 0.9, 0.22, 1.4, A.greenD); pile(g, TCX - 1.9, TCZ - 1.8, 0.6, 0.5, A.si, 1).position.y = 7.9; pipe(g, V(TCX - 1.8, 6.5, TCZ - 1.8), V(TCX - 0.9, 4.6, TCZ - 0.7), 0.14, A.green); beam(g, V(TCX - 1.9, 0, TCZ - 2.5), V(TCX - 1.9, 7.6, TCZ - 2.5), 0.2, M.frame); pipe(g, V(TCX - 2.6, 0.6, TCZ), V(TCX, 0.6, TCZ), 0.14, M.yellow); pipe(g, V(TCX, 0.6, TCZ), V(TCX, 1.3, TCZ), 0.14, M.yellow);
      // columns: five closed ones behind, one cut open in front
      [[-17.4, 11.2, 0.55], [-15.4, 13.4, 0.7], [-13.2, 12.4, 0.6], [-11.0, 13.8, 0.75], [-8.9, 10.8, 0.55]].forEach(function (p, k) { put(g, cylM(p[2] + 0.35, p[2] + 0.35, 0.5, M.concrete, 26), p[0], 0.25, -11.2); domed(g, p[0], -11.2, p[2], 0.9, p[1], A.inox, 22); for (y = 2.8; y < p[1]; y += 2.6) { hoop(g, p[0], y, -11.2, p[2] + 0.3, 0.05, M.yellow); hoop(g, p[0], y + 0.5, -11.2, p[2] + 0.3, 0.03, M.yellow); } pipe(g, V(p[0], p[1] + 0.3, -11.2), V(p[0], p[1] + 1.0, -11.2), 0.12, M.light); if (k < 4) pipe(g, V(p[0], 1.6 + k * 0.3, -10.3), V([-15.4, -13.2, -11.0, -8.9][k], 1.6 + k * 0.3, -10.3), 0.09, A.green); });
      put(g, cylM(1.5, 1.5, 0.5, M.concrete, 30), DCX, 0.25, DCZ); cut(g, DCX, DCZ, [[0, 0.6], [0.7, 0.7], [1.05, 1.3], [1.05, 9.9], [0.7, 10.6], [0, 10.75], [0, 10.6], [0.64, 10.48], [0.93, 9.85], [0.93, 1.34], [0.63, 0.84], [0, 0.75]], A.inox); fill(g, DCX, DCZ, 0.92, 0.9, 2.0, TCSL); for (i = 0; i < 9; i++) { y = 2.7 + i * 0.8; layer(g, DCX - 0.92 + (i % 2 ? 0.32 : 0), DCX + 0.92 - (i % 2 ? 0 : 0.32), y, y + 0.05, DCZ - 0.8, DCZ + 0.02, M.steel); layer(g, DCX - 0.88 + (i % 2 ? 0.34 : 0), DCX + 0.88 - (i % 2 ? 0 : 0.34), y + 0.05, y + 0.16, DCZ - 0.8, DCZ, TCSL); } [3.6, 6.8, 9.6].forEach(function (h) { hoopBack(g, DCX, h, DCZ, 1.12, 0.06); });
      // condenser on top, reboiler below
      var c = cylM(0.45, 0.45, 2.2, M.blue, 22); c.rotation.z = PI / 2; put(g, c, DCX + 2.6, 9.6, DCZ - 0.6); tube(g, [V(DCX, 10.7, DCZ), V(DCX + 0.6, 11.4, DCZ - 0.2), V(DCX + 1.9, 11.0, DCZ - 0.5), V(DCX + 2.2, 10.0, DCZ - 0.6)], 0.14, M.light, 26); tube(g, [V(DCX + 2.4, 9.1, DCZ - 0.6), V(DCX + 2.2, 8.4, DCZ - 0.4), V(DCX + 1.0, 8.8, DCZ - 0.2)], 0.09, A.green, 20); beam(g, V(DCX + 3.0, 0, DCZ - 1.2), V(DCX + 3.0, 9.4, DCZ - 1.2), 0.2, M.frame); c = cylM(0.42, 0.42, 1.8, A.orange, 22); c.rotation.z = PI / 2; put(g, c, DCX - 2.1, 1.5, DCZ - 0.4); tube(g, [V(DCX - 1.3, 1.2, DCZ - 0.4), V(DCX - 1.0, 0.9, DCZ - 0.2), V(DCX - 0.6, 0.95, DCZ)], 0.1, A.green, 14); tube(g, [V(DCX - 1.8, 1.9, DCZ - 0.4), V(DCX - 1.6, 2.6, DCZ - 0.3), V(DCX - 1.0, 2.4, DCZ - 0.1)], 0.12, M.light, 14);
      // converter: the ring closes
      put(g, cylM(1.7, 1.7, 0.5, M.concrete, 34), LPX, 0.25, LPZ); domed(g, LPX, LPZ, 1.25, 1.2, 6.6, A.violet, 30); [2.2, 4.0, 5.8].forEach(function (y) { hoop(g, LPX, y, LPZ, 1.3, 0.08, M.dark); }); tube(g, [V(LPX + 1.1, 6.6, LPZ - 0.4), V(LPX + 1.4, 8.6, -7.4), V(-12, 12.0, -8.6), V(-18, 11.4, -8.4), V(TCX + 1.0, 10.6, -7.4), V(TCX - 0.9, 8.4, TCZ - 0.8)], 0.13, A.green, 70);
      // tanks in the front row
      [[-19.6, A.greenD], [-16.2, A.greenD], [-12.8, A.orange]].forEach(function (p) { var o = cylM(0.85, 0.85, 2.6, p[1], 28); o.rotation.z = PI / 2; put(g, o, p[0], 1.35, 3.4); [-1.3, 1.3].forEach(function (d) { var s = mesh(new THREE.SphereGeometry(0.85, 26, 14), p[1]); s.scale.x = 0.4; put(g, s, p[0] + d, 1.35, 3.4); }); [-0.8, 0.8].forEach(function (d) { layer(g, p[0] + d - 0.15, p[0] + d + 0.15, 0, 0.7, 2.8, 4.0, M.frame); }); });
      [[-19.6, 'SiHCl3'], [-16.2, 'SiHCl3'], [-12.8, 'SiCl4']].forEach(function (p) { put(g, mesh(new THREE.PlaneGeometry(1.3, 0.6), board(1, 1, p[1], '#4f8a44', 44)), p[0], 1.4, 4.27); });
    })();
    var tcB = swarm(G.chem, 100, A.si, ICO), tcG = swarm(G.chem, 34, basic(1.35, 1.5, 0.8, 0.6)), dcV = swarm(G.chem, 60, GAS), dcL = swarm(G.chem, 30, A.green), dcD = swarm(G.chem, 24, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 })), tcI = info(100, function (i) { return { x: rr(-0.85, 0.85), y: rr(2.2, 5.2), k: rnd(), sp: rr(0.3, 0.6), a: rr(0, 6), s: rr(0.05, 0.12) }; }), CBO = new THREE.Color(0.1, 0.65, 0.3), CPH = new THREE.Color(0.95, 0.45, 0.05);
    live(G.chem, function (time) {
      var i, p, f, y, x; for (i = 0; i < 100; i++) { p = tcI[i]; dot(tcB, i, TCX + p.x + 0.12 * Math.sin(time * 2.1 * p.sp * 2 + p.a), p.y + 0.22 * Math.sin(time * 3.1 * p.sp * 2 + p.a * 2), TCZ + 0.08, p.s); if (i < 34) { f = frac(time * p.sp + p.k); dot(tcG, i, TCX + p.x * (0.4 + 0.6 * f), 1.6 + f * 4.0, TCZ + 0.14, 0.06 + 0.12 * f); } }
      for (i = 0; i < 60; i++) { p = tcI[i]; f = frac(time * p.sp * 0.6 + p.k); dot(dcV, i, DCX + p.x * 0.9 + 0.05 * Math.sin(f * 20 + p.a), 2.1 + f * 7.6, DCZ + 0.12, 0.05); }
      for (i = 0; i < 30; i++) { f = frac(time * 0.07 + i / 30) * 9; var k = Math.floor(f), q = f - k, s = k % 2 ? -1 : 1; y = 9.3 - k * 0.8; x = q < 0.7 ? lerp(-s * 0.7, s * 0.78, q / 0.7) : s * 0.8; if (q > 0.7) y -= 0.8 * (q - 0.7) / 0.3; dot(dcL, i, DCX + x, y, DCZ + 0.14, 0.05); }
      // boron (green) ends at the top, phosphorus (orange) at the bottom
      for (i = 0; i < 24; i++) { f = frac(time * 0.09 + i / 24); y = i % 2 ? lerp(5.6, 10.0, f) : lerp(5.6, 1.3, f); dot(dcD, i, DCX + 0.6 * Math.sin(i * 5 + f * 7), y, DCZ + 0.2, 0.075 * Math.sin(Math.min(1, f * 1.2) * PI) + 0.003); dcD.setColorAt(i, i % 2 ? CBO : CPH); } dcD.instanceColor.needsUpdate = true; done(tcB, tcG, dcV, dcL, dcD);
    });

    /* ======================================================================
       THE SHORT CUT: slag ladle and vacuum furnace (short, recycle)
       ====================================================================== */
    var SGX = -18.6, SGZ = -4.9, VFX = -10.4, VFZ = -4.9, sgS, vfW;
    (function () {
      var g = G.short, i; put(g, cylM(2.6, 2.6, 0.6, M.concrete, 40), SGX, 0.3, SGZ); cut(g, SGX, SGZ, [[0, 0.6], [2.05, 0.6], [2.35, 4.4], [2.2, 4.4], [1.92, 0.75], [0, 0.75]], A.shell, A.navy); cut(g, SGX, SGZ, [[0, 0.75], [1.92, 0.75], [2.2, 4.35], [1.9, 4.35], [1.68, 1.1], [0, 1.1]], A.brick, A.brickL); fill(g, SGX, SGZ, 1.72, 1.1, 3.1, MELT); fill(g, SGX, SGZ, 1.86, 3.1, 3.75, SLAGM); [1.6, 3.2].forEach(function (y) { hoopBack(g, SGX, y, SGZ, 2.3, 0.1); });
      sgS = stirrer(g, SGX, 1.6, 7.2, SGZ + 0.06, 1.0, A.orange); beam(g, V(SGX - 3.0, 0, SGZ - 2.4), V(SGX - 3.0, 7.4, SGZ - 2.4), 0.26, M.frame); beam(g, V(SGX + 3.0, 0, SGZ - 2.4), V(SGX + 3.0, 7.4, SGZ - 2.4), 0.26, M.frame); beam(g, V(SGX - 3.0, 7.4, SGZ - 2.4), V(SGX + 3.0, 7.4, SGZ - 2.4), 0.26, M.frame); beam(g, V(SGX, 7.4, SGZ - 2.4), V(SGX, 7.4, SGZ), 0.26, M.frame);
      funnel(g, SGX - 1.9, 7.6, SGZ - 1.6, 0.9, 0.25, 1.3, A.greenD); pile(g, SGX - 1.9, SGZ - 1.6, 0.6, 0.5, A.white, 1).position.y = 8.2; pipe(g, V(SGX - 1.9, 7.0, SGZ - 1.6), V(SGX - 1.2, 4.6, SGZ - 0.6), 0.14, A.green);
      // induction vacuum furnace: vessel with domed lid, crucible inside, big pump
      put(g, cylM(2.6, 2.6, 0.5, M.concrete, 40), VFX, 0.25, VFZ); cut(g, VFX, VFZ, [[0, 0.5], [2.3, 0.6], [2.4, 1.0], [2.4, 6.6], [1.7, 7.9], [0, 8.3], [0, 8.12], [1.6, 7.75], [2.22, 6.55], [2.22, 0.78], [0, 0.68]], A.inox); put(g, cylM(1.2, 1.35, 0.8, M.grey, 28), VFX, 1.05, VFZ - 0.4); cut(g, VFX, VFZ, [[0, 1.5], [1.45, 1.5], [1.5, 4.3], [1.25, 4.3], [1.2, 1.8], [0, 1.8]], A.graph); fill(g, VFX, VFZ, 1.2, 1.8, 3.6, MELT); for (i = 0; i < 8; i++) { hoopBack(g, VFX, 1.7 + i * 0.36, VFZ, 1.72, 0.11, A.cu); [-1, 1].forEach(function (s) { put(g, mesh(new THREE.SphereGeometry(0.11, 12, 8), A.cu), VFX + s * 1.72, 1.7 + i * 0.36, VFZ + 0.03); }); }
      pipe(g, V(VFX + 1.9, 6.2, VFZ - 0.8), V(VFX + 3.6, 6.2, -7.6), 0.6, M.light); pipe(g, V(VFX + 3.6, 6.2, -7.6), V(VFX + 3.6, 2.0, -8.6), 0.6, M.light); put(g, boxM(2.6, 1.6, 2.0, A.navy), VFX + 3.4, 0.8, -9.2); vfW = new THREE.Group(); put(g, vfW, VFX + 3.4, 1.0, -8.15); put(vfW, cylM(0.6, 0.6, 0.12, A.orange, 26), 0, 0, 0).rotation.x = PI / 2; put(vfW, boxM(1.0, 0.12, 0.16, M.dark), 0, 0, 0.05); hoopBack(g, VFX, 6.5, VFZ, 2.46, 0.1); put(g, boxM(2.4, 3.0, 1.4, M.grey), VFX - 2.6, 1.5, -10.4); sign2(g, VFX - 2.6, 2.0, -9.68, 1.0);
      // used slag, limestone
      pile(g, -19.8, 3.2, 1.3, 1.1, A.slagG, 1.2); pile(g, -15.6, 3.2, 1.1, 1.0, A.white, 1.2); [[-21.8, -17.8], [-17.3, -13.9]].forEach(function (b) { layer(g, b[0], b[1], 0, 0.7, 1.6, 1.85, M.concrete); });
      bag(g, -8.8, 0, 3.0, 'P', '#e08a2c', 70);
    })();
    var sgD = swarm(G.short, 46, SLAGM), sgB = swarm(G.short, 40, A.boron), vfP = swarm(G.short, 60, A.phos), vfB = swarm(G.short, 34, basic(1.8, 1.3, 0.7, 0.7)), sgGlow = put(G.short, sprite('#ffb060', 4.4, 0.45), SGX, 2.8, SGZ + 0.8), vfGlow = put(G.short, sprite('#ffb060', 4.0, 0.45), VFX, 3.4, VFZ + 0.8), sgI = info(60, function () { return { x: rr(-1.5, 1.5), y: rr(1.3, 2.9), k: rnd(), sp: rr(0.14, 0.3), a: rr(0, 6), s: rr(0.08, 0.17) }; });
    live(G.short, function (time) {
      var i, p, f, x; sgS.rotation.y = time * 2.4; vfW.rotation.z = -time * 5; setGlow(sgGlow, 0.5 + 0.25 * flick(time, 6)); setGlow(vfGlow, 0.5 + 0.25 * flick(time, 7));
      for (i = 0; i < 46; i++) { p = sgI[i]; f = frac(time * p.sp + p.k); dot(sgD, i, SGX + p.x + 0.2 * Math.sin(f * 6 + p.a), 1.3 + 2.0 * Math.sin(f * PI), SGZ + 0.12, p.s); if (i < 40) { f = frac(time * p.sp * 0.6 + p.k); dot(sgB, i, SGX + p.x * 0.95 + 0.15 * Math.sin(f * 8 + p.a), lerp(p.y, 3.45, ss(f)), SGZ + 0.22, 0.065); } }
      for (i = 0; i < 60; i++) { p = sgI[i]; f = frac(time * p.sp * 0.8 + p.k); x = p.x * 0.72; if (f < 0.4) dot(vfP, i, VFX + x, lerp(1.9, 3.6, f / 0.4), VFZ + 0.16, 0.06); else { var q = (f - 0.4) / 0.6; dot(vfP, i, VFX + lerp(x, 2.0, q * q), lerp(3.6, 6.6, ss(q)), VFZ + 0.16 - q * 0.8, 0.06 * (1 - q * 0.6)); } if (i < 34) { f = frac(time * p.sp * 2 + p.k); dot(vfB, i, VFX + x * 1.0, 1.9 + f * 1.7, VFZ + 0.1, 0.05 + 0.07 * f); } } done(sgD, sgB, vfP, vfB);
    });
    /* ======================================================================
       RODS: Siemens reactors (siemens)
       ====================================================================== */
    var SRX = 9.0, SRZ = -4.7, srR = [], srH, srG, srI, srGlow;
    function bell(parent, x, z, r, h, mat) { put(parent, cylM(r + 0.35, r + 0.35, 0.7, M.concrete, 34), x, 0.35, z); put(parent, cylM(r + 0.2, r + 0.2, 0.3, M.dark, 34), x, 0.85, z); domed(parent, x, z, r, 1.0, h, mat, 34); hoop(parent, x, h, z, r + 0.05, 0.08, M.dark); hoop(parent, x, 2.2, z, r + 0.05, 0.08, M.dark); [-0.5, 0.5].forEach(function (d) { pipe(parent, V(x + r + 0.12, 1.4, z + d), V(x + r + 0.12, h, z + d), 0.09, M.blue); }); }
    (function () {
      var g = G.siemens, i, k; put(g, cylM(2.9, 2.9, 0.7, M.concrete, 44), SRX, 0.35, SRZ); put(g, cylM(2.7, 2.7, 0.35, A.steel, 44), SRX, 0.87, SRZ);
      cut(g, SRX, SRZ, [[2.25, 1.05], [2.5, 1.05], [2.5, 6.6], [2.1, 7.9], [1.1, 8.6], [0, 8.8], [0, 8.6], [1.02, 8.41], [1.92, 7.76], [2.25, 6.55]], A.inox, M.blue); cut(g, SRX, SRZ - 0.02, [[2.12, 1.05], [2.25, 1.05], [2.25, 6.55], [1.92, 7.76], [1.02, 8.41], [0, 8.6], [0, 8.46], [0.98, 8.28], [1.82, 7.68], [2.12, 6.5]], A.dark); hoopBack(g, SRX, 1.3, SRZ, 2.58, 0.12); hoopBack(g, SRX, 4.2, SRZ, 2.55, 0.08); hoopBack(g, SRX, 6.4, SRZ, 2.55, 0.08);
      srH = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }); srH.emissive.setRGB(1.0, 0.42, 0.1);
      [[-1.35, -0.35], [0, -0.1], [1.35, -0.35], [-0.7, -1.4], [0.7, -1.4]].forEach(function (p) {     // U rods on graphite feet
        var o = { v: [], b: null, x: SRX + p[0], z: SRZ + p[1] }; [-0.42, 0.42].forEach(function (d) { put(g, mesh(new THREE.CylinderGeometry(0.1, 0.17, 0.4, 16), A.graph), o.x + d, 1.22, o.z); var v = mesh(UNIT_CYL, srH); put(g, v, o.x + d, 3.95, o.z); v.scale.y = 5.1; o.v.push(v); }); var b = mesh(UNIT_CYL, srH); b.rotation.z = PI / 2; put(g, b, o.x, 6.5, o.z); o.b = b; srR.push(o);
      });
      srGlow = put(g, sprite('#ffa050', 6.2, 0.5), SRX, 4.2, SRZ + 0.9); bell(g, 14.4, -5.6, 1.55, 6.6, A.inox); bell(g, 7.2, -11.6, 1.55, 6.6, A.inox); bell(g, 11.2, -11.6, 1.55, 6.6, A.inox); bell(g, 15.2, -11.6, 1.55, 6.6, A.inox);
      pipe(g, V(5.4, 9.6, -9.3), V(17.0, 9.6, -9.3), 0.2, A.green); pipe(g, V(5.4, 10.2, -9.3), V(17.0, 10.2, -9.3), 0.2, M.light); [7.2, 11.2, 15.2].forEach(function (x) { tube(g, [V(x, 7.4, -11.6), V(x, 8.4, -11.2), V(x, 9.4, -10.0), V(x, 9.6, -9.3)], 0.11, A.green, 18); }); tube(g, [V(SRX, 8.8, SRZ), V(SRX, 9.6, SRZ - 1.4), V(SRX, 9.6, -9.3)], 0.13, A.green, 18); [6.0, 16.6].forEach(function (x) { beam(g, V(x, 0, -9.3), V(x, 10.2, -9.3), 0.2, M.frame); });
      // rods and chunks in front
      layer(g, 6.6, 11.2, 0, 0.16, 2.1, 4.1, M.frame); [[7.2, 2.6], [7.2, 3.1], [7.2, 3.6]].forEach(function (p, k) { var o = cylM(0.27, 0.27, 3.5, A.poly, 22); o.rotation.z = PI / 2; put(g, o, 8.6 + 0.1 * k, 0.45, p[1]); }); var o = cylM(0.27, 0.27, 3.5, A.poly, 22); o.rotation.z = PI / 2; put(g, o, 8.7, 0.92, 2.85); tray(g, 12.0, 15.2, 0, 1.0, 2.1, 4.1, 0.1, A.whiteD);
      var c = swarm(g, 90, A.si, ICO); for (i = 0; i < 90; i++) { var s = rr(0.12, 0.26), a = rr(0, 6.28); dotR(c, i, rr(12.3, 14.9), rr(0.3, 0.95) + 0.15 * (1 - Math.abs((i % 10) / 5 - 1)), rr(2.4, 3.9), a, i, 0, s, s * 0.8, s); } done(c);
      srG = swarm(g, 60, GAS); srI = info(60, function () { return { x: rr(-1.9, 1.9), k: rnd(), sp: rr(0.16, 0.3), a: rr(0, 6) }; });
    })();
    var srT = new THREE.Color();
    live(G.siemens, function (time, t) {
      // one batch in 40 s: thin rods grow thick, then cool and are taken out
      var g = clamp01(t / 31), r = t < 37 ? lerp(0.05, 0.29, g) : 0.05, h = t < 31 ? 1 : t < 37 ? 1 - seg(t, 31, 35) * 0.95 : lerp(0.05, 1, seg(t, 37, 40)), i, p, f; srR.forEach(function (o) { o.v.forEach(function (v) { v.scale.x = v.scale.z = r; }); o.b.scale.x = o.b.scale.z = r * 0.95; o.b.scale.y = 0.84 + r * 1.6; });
      srH.color.setRGB(lerp(0.14, 1.0, h), lerp(0.18, 0.55, h), lerp(0.26, 0.25, h)); srH.emissiveIntensity = 1.35 * h * (0.92 + 0.12 * flick(time, 1)); setGlow(srGlow, 0.75 * h);
      for (i = 0; i < 60; i++) { p = srI[i]; f = frac(time * p.sp + p.k); dot(srG, i, SRX + p.x * (1 - 0.25 * f) + 0.15 * Math.sin(f * 9 + p.a), 1.3 + 6.4 * Math.sin(f * PI * 0.5), SRZ + 0.35, t < 33 ? 0.055 * Math.sin(f * PI) + 0.004 : 0.0001); } done(srG);
      lightR.position.set(SRX, 4.4, SRZ + 3.4); lightR.intensity = 1.5 * h;
    });

    /* ======================================================================
       GRANULES: fluid bed with beads (granules)
       ====================================================================== */
    var FBX = 9.0, FBZ = -4.8, fbA, fbB, fbG, fbI, fbS, fbO;
    (function () {
      var g = G.granules, i; legs(g, FBX, FBZ, 1.5, 2.2, M.frame, 0.24); cut(g, FBX, FBZ, [[0, 1.6], [0.35, 1.7], [1.3, 3.0], [1.3, 8.2], [1.85, 9.2], [1.85, 10.8], [1.0, 11.6], [0, 11.75], [0, 11.58], [0.95, 11.44], [1.68, 10.7], [1.68, 9.26], [1.13, 8.26], [1.13, 3.06], [0.27, 1.84], [0, 1.76]], A.shell, A.steel);
      [3.4, 4.4, 5.4, 6.4, 7.4].forEach(function (y) { hoopBack(g, FBX, y, FBZ, 1.5, 0.13, HEATER); }); cut(g, FBX, FBZ, [[1.68, 3.1], [1.8, 3.1], [1.8, 7.8], [1.68, 7.8]], A.bag); [2.4, 9.0].forEach(function (y) { hoopBack(g, FBX, y, FBZ, 1.9, 0.08); });
      funnel(g, FBX - 2.6, 12.0, FBZ - 1.0, 0.8, 0.22, 1.2, A.navyD); tube(g, [V(FBX - 2.6, 11.4, FBZ - 1.0), V(FBX - 2.4, 10.9, FBZ - 0.8), V(FBX - 1.4, 10.6, FBZ - 0.3)], 0.11, A.navy, 16); beam(g, V(FBX - 2.6, 0, FBZ - 1.7), V(FBX - 2.6, 11.6, FBZ - 1.7), 0.22, M.frame); tube(g, [V(FBX, 11.7, FBZ), V(FBX + 0.3, 12.6, FBZ - 0.6), V(FBX + 2.6, 12.2, -8.0), V(FBX + 3.0, 9.6, -10.4)], 0.24, M.light, 30); domed(g, FBX + 3.0, -11.2, 1.2, 0.8, 8.8, A.green); domed(g, FBX - 0.6, -11.2, 1.3, 0.8, 6.8, A.whiteD); put(g, mesh(new THREE.PlaneGeometry(1.5, 0.8), board(1, 1, 'SiH4', '#2f6fa8', 60)), FBX - 0.6, 4.4, -9.88);
      tube(g, [V(FBX - 0.6, 0.9, -9.8), V(FBX - 1.8, 0.7, -8.0), V(FBX - 1.6, 0.9, -5.6), V(FBX - 0.3, 1.75, FBZ)], 0.12, M.blue, 26);
      // the second reactor, closed
      legs(g, 14.4, -5.6, 1.4, 2.4, M.frame, 0.22); put(g, mesh(new THREE.CylinderGeometry(1.3, 0.35, 1.5, 28), A.shell), 14.4, 2.3, -5.6); put(g, cylM(1.3, 1.3, 5.2, A.bag, 30), 14.4, 5.6, -5.6); put(g, mesh(new THREE.CylinderGeometry(1.8, 1.3, 1.0, 30), A.shell), 14.4, 8.7, -5.6); domed(g, 14.4, -5.6, 1.8, 9.2, 10.6, A.shell, 30); [3.4, 5.4, 7.6].forEach(function (y) { hoop(g, 14.4, y, -5.6, 1.35, 0.07, M.dark); });
      // conveyor pipe and box with beads
      tube(g, [V(FBX, 1.6, FBZ), V(FBX, 1.0, FBZ + 0.4), V(FBX + 0.4, 1.0, 0.2), V(FBX + 0.6, 1.5, 2.2), V(FBX + 0.7, 1.5, 2.7)], 0.13, A.steel, 30); tray(g, 7.6, 11.8, 0, 1.0, 2.1, 4.3, 0.1, A.whiteD); pile(g, 9.7, 3.2, 0.95, 0.75, A.siD, 1.7).position.y = 0.95; layer(g, 7.75, 11.65, 0.1, 0.8, 2.2, 4.2, A.siD);
      var b = swarm(g, 220, A.si, new THREE.SphereGeometry(1, 12, 8)); for (i = 0; i < 220; i++) { var x = rr(-1.8, 1.8), z = rr(-0.9, 0.95), d = Math.sqrt(x * x / 3 + z * z); dot(b, i, 9.7 + x, 0.84 + Math.max(0, 0.62 * (1 - d / 0.95)), 3.2 + z, rr(0.07, 0.11)); } done(b); bag(g, 13.4, 0, 3.1, 'Si', '#4b6fae', 80);
      fbA = swarm(g, 170, A.si, new THREE.SphereGeometry(1, 12, 8)); fbB = swarm(g, 26, basic(1.5, 1.5, 1.6, 0.4)); fbG = swarm(g, 46, HGAS); fbS = swarm(g, 16, A.si); fbO = swarm(g, 26, A.si, new THREE.SphereGeometry(1, 12, 8)); fbI = info(170, function () { var y = rr(2.6, 7.6); return { x: rr(-1.0, 1.0) * Math.min(1, 0.35 + (y - 2.4) * 0.8), y: y, k: rnd(), sp: rr(0.7, 1.4), a: rr(0, 6), s: lerp(0.15, 0.055, (y - 2.6) / 5) * rr(0.8, 1.15) }; });
      put(g, sprite('#ffb878', 4.6, 0.32), FBX, 5.4, FBZ + 0.7);
    })();
    live(G.granules, function (time) {
      var i, p, f; for (i = 0; i < 170; i++) { p = fbI[i]; dot(fbA, i, FBX + p.x + 0.1 * Math.sin(time * 2.6 * p.sp + p.a), p.y + 0.26 * Math.sin(time * 3.4 * p.sp + p.a * 2), FBZ + 0.1, p.s); }
      for (i = 0; i < 46; i++) { p = fbI[i]; f = frac(time * p.sp * 0.35 + p.k); dot(fbG, i, FBX + 0.9 * Math.sin(i * 5) * ss(f * 2), 1.9 + f * 8.6, FBZ + 0.2, 0.05); if (i < 26) { f = frac(time * p.sp * 0.3 + p.k); dot(fbB, i, FBX + 0.8 * Math.sin(i * 3.3), 2.6 + f * 5.2, FBZ + 0.2, 0.08 + 0.2 * f); f = frac(time * 0.16 + i / 26); dot(fbO, i, FBX + 0.7 + 0.3 * Math.sin(i * 4), 1.45 - 0.4 * f * f - (f > 0.9 ? 9 : 0), 2.8 + 0.5 * f, 0.09); } if (i < 16) { f = frac(time * 0.3 + i / 16); dot(fbS, i, FBX - 1.3 * (1 - f) + 0.2 * Math.sin(i), 10.6 - f * f * 3.0, FBZ + 0.1, 0.045); } } done(fbA, fbB, fbG, fbS, fbO);
      lightR.position.set(FBX, 5.4, FBZ + 3.4); lightR.intensity = 0.8;
    });

    /* ======================================================================
       BLOCK: freezing from the floor to the roof, band saw (short, recycle)
       ====================================================================== */
    var BKX = 10.2, BKZ = -4.8, bkC, bkF, bkI, bkL, bkM, BSX = 21.0, bsB = [], bsW;
    function colFace() { return tex(makeCanvas(256, 256, function (c) { for (var i = 0, x = 0; x < 256; i++) { var w = rr(9, 26); c.fillStyle = ['#8ea3c6', '#b4c3dd', '#6f86ad', '#a3b5d3', '#c9d5e8', '#7f95ba'][i % 6]; c.beginPath(); c.moveTo(x, 256); c.lineTo(x + rr(-5, 5), 0); c.lineTo(x + w + rr(-5, 5), 0); c.lineTo(x + w, 256); c.fill(); c.strokeStyle = 'rgba(40,52,78,0.5)'; c.lineWidth = 1.2; c.stroke(); x += w; } })); }
    (function () {
      var g = G.block, i, m = std(0xffffff, 0.3, 0.4, { map: colFace() }); layer(g, BKX - 3.2, BKX + 3.2, 0, 0.8, -7.6, -2.2, M.concrete); layer(g, BKX - 3.1, BKX + 3.1, 0.8, 7.9, -7.5, -7.1, A.shell); layer(g, BKX - 3.1, BKX - 2.7, 0.8, 7.9, -7.1, -2.6, A.shell); layer(g, BKX + 2.7, BKX + 3.1, 0.8, 7.9, -7.1, -2.6, A.shell); layer(g, BKX - 3.2, BKX + 3.2, 7.9, 8.4, -7.6, -2.5, A.navy); layer(g, BKX - 2.7, BKX + 2.7, 0.8, 7.9, -7.1, -7.0, A.dark);
      for (i = 0; i < 5; i++) { layer(g, BKX - 2.5, BKX - 2.35, 3.2 + i * 0.8, 3.7 + i * 0.8, -6.4, -3.2, HEATER); layer(g, BKX + 2.35, BKX + 2.5, 3.2 + i * 0.8, 3.7 + i * 0.8, -6.4, -3.2, HEATER); } layer(g, BKX - 1.9, BKX + 1.9, 6.9, 7.05, -6.4, -3.4, HEATER); [-1.4, 1.4].forEach(function (x) { pipe(g, V(BKX + x, 7.0, -4.9), V(BKX + x, 9.0, -4.9), 0.12, A.cu); });
      layer(g, BKX - 2.1, BKX + 2.1, 1.7, 2.1, -6.6, -3.0, M.blue); [-1.5, 1.5].forEach(function (x) { beam(g, V(BKX + x, 0.8, -4.8), V(BKX + x, 1.7, -4.8), 0.4, M.steel); }); tray(g, BKX - 2.05, BKX + 2.05, 2.1, 6.2, -6.6, -3.0, 0.14, A.graph); tray(g, BKX - 1.9, BKX + 1.9, 2.24, 6.0, -6.4, -3.0, 0.14, A.silica);
      bkC = put(g, boxM(3.5, 1, 3.0, m), BKX, 3, -4.8); bkM = put(g, boxM(3.5, 1, 3.0, MELT), BKX, 5, -4.8); bkF = swarm(g, 60, A.iron); bkI = info(60, function () { return { x: rr(-1.65, 1.65), y: rnd(), k: rnd(), a: rr(0, 6) }; }); put(g, sprite('#ffb060', 5.4, 0.4), BKX, 5.2, -2.8);
      // band saw cuts a finished block into bricks
      layer(g, BSX - 2.7, BSX + 2.7, 0, 1.0, -6.6, -3.0, A.navy); for (i = 0; i < 9; i++) { var q = put(g, boxM(1.1, 2.3, 1.05, m), 0, 2.15, 0); q.position.set(BSX - 1.2 + (i % 3) * 1.2, 2.15, -5.9 + Math.floor(i / 3) * 1.15); bsB.push(q); } [-2.45, 2.45].forEach(function (x) { layer(g, BSX + x - 0.25, BSX + x + 0.25, 1.0, 5.4, -6.4, -5.4, A.orange); }); layer(g, BSX - 2.7, BSX + 2.7, 5.0, 5.6, -6.4, -5.4, A.orange); bsW = new THREE.Group(); put(g, bsW, BSX, 0, 0); [-0.6, 0.6].forEach(function (x) { put(bsW, boxM(0.05, 3.8, 0.12, M.steel), x, 3.1, 0); });
      // blocks waiting, a cut top layer full of metals
      [[8.0, 3.2], [11.2, 3.2]].forEach(function (p) { layer(g, p[0] - 1.2, p[0] + 1.2, 0, 0.16, p[1] - 1.0, p[1] + 1.0, A.woodD); put(g, boxM(2.0, 1.5, 1.7, m), p[0], 0.92, p[1]); }); layer(g, 13.4, 15.6, 0, 0.16, 2.3, 4.2, A.woodD); [0, 1, 2].forEach(function (k) { put(g, boxM(1.9, 0.14, 1.6, std(0x7a5f58, 0.5, 0.3)), 14.5, 0.24 + k * 0.17, 3.25).rotation.y = 0.05 * k; });
      // second furnace, closed
      layer(g, 14.4, 17.6, 0, 0.6, -13.2, -9.6, M.concrete); layer(g, 14.5, 17.5, 0.6, 7.2, -13.0, -9.8, A.shell); layer(g, 14.3, 17.7, 7.2, 7.7, -13.2, -9.6, A.navy); put(g, cylM(0.4, 0.4, 0.1, hot(1.0, 0xffa040), 24), 16.0, 4.6, -9.76).rotation.x = PI / 2;
    })();
    live(G.block, function (time, t) {
      var h = t < 37 ? lerp(0.1, 3.3, clamp01(t / 34)) : lerp(3.3, 0.1, seg(t, 37, 40)), H = 3.5, i, p, y; bkC.scale.y = h; bkC.position.y = 2.38 + h / 2; bkM.scale.y = H - h; bkM.position.y = 2.38 + h + (H - h) / 2;
      for (i = 0; i < 60; i++) { p = bkI[i]; y = Math.max(h + 0.08 + 0.18 * p.k, p.y * H * 0.97); dot(bkF, i, BKX + p.x + 0.1 * Math.sin(time * 1.2 + p.a), 2.38 + Math.min(H - 0.02, y) + 0.05 * Math.sin(time * 1.7 + p.a), -3.27, 0.065); } done(bkF);
      bsW.position.z = -3.4 - 2.4 * (0.5 - 0.5 * Math.cos(time * 0.4)); lightR.position.set(BKX, 5.2, -0.6); lightR.intensity = 1.1;
    });

    /* ======================================================================
       ONE CRYSTAL: puller, float zone or a second puller (siemens, granules)
       ====================================================================== */
    var CZX = 20.1, CZZ = -4.8, czC, czB, czO, czR, czGlow, czI, czK, FZX = 25.0, FZZ = -4.9;
    function pullerShell(parent, x, z, closed) {
      put(parent, cylM(2.4, 2.4, 0.9, M.concrete, 40), x, 0.45, z); if (closed) { put(parent, cylM(1.9, 1.9, 4.2, A.inox, 36), x, 3.0, z); var d = mesh(new THREE.CylinderGeometry(0.62, 1.9, 1.4, 36), A.inox); put(parent, d, x, 5.8, z); put(parent, cylM(0.62, 0.62, 5.6, A.inox, 26), x, 9.3, z); [1.3, 5.0].forEach(function (y) { hoop(parent, x, y, z, 1.95, 0.1, M.dark); }); hoop(parent, x, 6.6, z, 0.72, 0.09, M.dark); var w = put(parent, cylM(0.36, 0.36, 0.12, hot(1.3, 0xffb050), 24), x + 0.2, 4.0, z + 1.88); w.rotation.x = PI / 2; }
      put(parent, boxM(1.3, 0.8, 1.2, A.navy), x, 12.5, z - 0.2); beam(parent, V(x - 1.9, 0.9, z - 1.8), V(x - 1.9, 12.4, z - 1.8), 0.3, A.navy); beam(parent, V(x - 1.9, 12.3, z - 1.8), V(x, 12.3, z - 0.6), 0.3, A.navy);
    }
    function czCrystal(r, L) { return mesh(new THREE.LatheGeometry([[0, 0], [r, 0], [r, L], [r * 0.75, L + 0.32], [0.09, L + 0.75], [0.045, L + 0.8], [0.045, L + 1.2], [0.1, L + 1.25], [0.1, L + 1.55], [0, L + 1.55]].map(function (q) { return new THREE.Vector2(q[0], q[1]); }), 40), A.cryst); }
    (function () {
      var g = G.pull, i; pullerShell(g, CZX, CZZ); cut(g, CZX, CZZ, [[0, 0.9], [2.0, 0.9], [2.0, 5.1], [0.7, 6.4], [0.7, 12.1], [0, 12.2], [0, 12.05], [0.58, 11.98], [0.58, 6.34], [1.86, 5.05], [1.86, 1.04], [0, 1.04]], A.inox); cut(g, CZX, CZZ - 0.03, [[0, 1.06], [1.84, 1.06], [1.84, 5.0], [0.56, 6.3], [0.56, 11.9], [0.5, 11.9], [0.5, 6.26], [1.76, 4.96], [1.76, 1.12], [0, 1.12]], A.dark);
      cut(g, CZX, CZZ, [[1.42, 1.9], [1.54, 1.9], [1.54, 4.3], [1.42, 4.3]], both(hot(1.3, 0xff8a2c))); czK = new THREE.Group(); put(g, cylM(0.18, 0.18, 1.0, M.steel, 14), CZX, 1.5, CZZ - 0.2); cut(g, CZX, CZZ, [[0, 1.85], [0.8, 1.95], [1.22, 2.5], [1.24, 4.0], [1.12, 4.0], [1.1, 2.55], [0.75, 2.07], [0, 1.98]], A.graph); cut(g, CZX, CZZ + 0.01, [[0, 1.99], [0.74, 2.08], [1.09, 2.56], [1.11, 4.15], [1.03, 4.15], [1.01, 2.6], [0.7, 2.17], [0, 2.08]], A.silica); cut(g, CZX, CZZ, [[0, 2.09], [0.69, 2.18], [1.0, 2.6], [1.01, 3.45], [0, 3.45]], MELT);
      czC = czCrystal(0.44, 4.2); put(g, czC, CZX, 3.4, CZZ + 0.02); czR = put(g, cylM(0.025, 0.025, 1, M.steel, 8), CZX, 11, CZZ); var gl = mesh(new THREE.TorusGeometry(0.46, 0.05, 8, 36), hot(1.7, 0xffc070)); gl.rotation.x = PI / 2; put(g, gl, CZX, 3.47, CZZ + 0.02);
      czGlow = put(g, sprite('#ffa050', 4.2, 0.5), CZX, 3.4, CZZ + 0.8); czO = swarm(g, 34, std(0xd64a3a, 0.5, 0)); czB = swarm(g, 26, basic(0.7, 1.1, 1.35, 0.7)); czI = info(34, function () { return { k: rnd(), sp: rr(0.16, 0.3), s: rnd() < 0.5 ? -1 : 1, a: rr(0, 6) }; }); [-1, 1].forEach(function (s) { pipe(g, V(CZX + s * 0.7, 10.6, CZZ - 0.3), V(CZX + s * 1.9, 10.6, CZZ - 1.0), 0.1, M.blue); }); put(g, boxM(2.0, 3.0, 1.4, M.grey), CZX - 0.6, 1.5, -10.4); sign2(g, CZX - 0.6, 2.0, -9.68, 0.9);
      // finished crystals on a rack
      layer(g, 17.4, 22.6, 0, 0.35, 2.0, 4.2, A.woodD); [2.55, 3.65].forEach(function (z, k) { var c = czCrystal(0.44, 3.4); c.rotation.z = -PI / 2; put(g, c, 17.6, 0.82, z); }); 
    })();
    live(G.pull, function (time, t) {
      // the crystal rises out of the melt for 34 s, is lifted away, and the next one starts
      var L = t < 34 ? lerp(0.1, 4.2, clamp01(t / 34)) : 4.2, y = t < 34 ? 3.45 - 4.2 + L : lerp(3.45, 7.0, seg(t, 34, 38)), i, p, f, x; czC.position.y = y; czC.rotation.y = time * 0.9; czC.visible = t < 39; between(czR, V(CZX, Math.min(11.9, y + 5.75), CZZ), V(CZX, 12.0, CZZ)); czR.scale.x = czR.scale.z = 0.025; setGlow(czGlow, 0.55 + 0.2 * flick(time, 4));
      for (i = 0; i < 34; i++) { p = czI[i]; f = frac(time * p.sp + p.k); x = p.s * (f < 0.6 ? 0.92 - 0.3 * Math.sin(f / 0.6 * PI) : lerp(0.92, 0.7, (f - 0.6) / 0.4)); y = f < 0.6 ? lerp(2.5, 3.5, f / 0.6) : lerp(3.5, 5.2, (f - 0.6) / 0.4); dot(czO, i, CZX + x, y, CZZ + 0.12, 0.05 * (f < 0.6 ? 1 : 1 - (f - 0.6) / 0.42)); if (i < 26) { f = frac(time * p.sp * 1.4 + p.k); dot(czB, i, CZX + p.s * lerp(0.52, 1.2, f * f), lerp(9.4, 4.4, f), CZZ + 0.1, 0.04); } } done(czO, czB);
    });
    // the melt below the surface is drawn in front of the crystal's lower end
    put(G.pull, boxM(1.0, 1.25, 0.02, MELT), CZX, 2.82, CZZ + 0.5);
    pullerShell(G.cz2, 25.2, -5.0, true); pullerShell(G.cz2, 15.8, -11.6, true);
    (function () { var g = G.cz2, i; put(g, boxM(2.0, 3.0, 1.4, M.grey), 25.2, 1.5, -10.4); sign2(g, 25.2, 2.0, -9.68, 0.9); })();
    var fzF, fzZ, fzI, fzS, fzR;
    (function () {
      var g = G.fz, i; put(g, cylM(1.9, 1.9, 0.9, M.concrete, 36), FZX, 0.45, FZZ); cut(g, FZX, FZZ, [[0, 0.9], [1.5, 0.9], [1.5, 11.2], [0, 11.4], [0, 11.25], [1.36, 11.08], [1.36, 1.04], [0, 1.04]], A.inox); cut(g, FZX, FZZ - 0.03, [[0, 1.06], [1.34, 1.06], [1.34, 11.0], [0, 11.2], [0, 11.1], [1.26, 10.94], [1.26, 1.14], [0, 1.14]], A.dark); [2.2, 6.0, 9.8].forEach(function (y) { hoopBack(g, FZX, y, FZZ, 1.55, 0.08); });
      fzR = put(g, cylM(0.5, 0.5, 1, A.poly, 34), FZX, 9, FZZ); fzS = put(g, cylM(0.5, 0.5, 1, A.cryst, 34), FZX, 3, FZZ); fzZ = mesh(new THREE.LatheGeometry([[0.5, 0.34], [0.36, 0.18], [0.17, 0.06], [0.16, -0.06], [0.36, -0.16], [0.5, -0.3]].map(function (q) { return new THREE.Vector2(q[0], q[1]); }), 34), MELT); put(g, fzZ, FZX, 5.6, FZZ);
      var c = mesh(new THREE.TorusGeometry(0.62, 0.13, 10, 40), A.cu); c.rotation.x = PI / 2; c.scale.z = 0.7; put(g, c, FZX, 5.6, FZZ); pipe(g, V(FZX + 0.7, 5.6, FZZ), V(FZX + 2.2, 5.6, FZZ - 0.4), 0.11, A.cu); put(g, boxM(1.2, 1.6, 1.2, A.orange), FZX + 2.4, 5.6, FZZ - 0.8); beam(g, V(FZX + 2.4, 0, FZZ - 0.9), V(FZX + 2.4, 4.8, FZZ - 0.9), 0.24, M.frame); put(g, sprite('#ffb060', 3.2, 0.5), FZX, 5.6, FZZ + 0.7); fzF = swarm(g, 26, A.iron); fzI = info(26, function () { return { x: rr(-0.4, 0.4), k: rnd(), a: rr(0, 6) }; }); put(g, boxM(1.0, 0.6, 1.0, A.navy), FZX, 11.7, FZZ);
    })();
    live(G.fz, function (time, t) {
      var f = t < 36 ? clamp01(t / 36) : 1 - seg(t, 36, 40), a = lerp(4.6, 1.2, f), b = lerp(1.0, 4.0, f), i, p; fzR.scale.y = a; fzR.position.y = 5.92 + a / 2; fzS.scale.y = b; fzS.position.y = 5.32 - b / 2; fzR.rotation.y = time * 0.5; fzS.rotation.y = -time * 0.9;
      for (i = 0; i < 26; i++) { p = fzI[i]; dot(fzF, i, FZX + p.x * (0.6 + 0.4 * Math.sin(time + p.a)) * 0.8, 5.52 + 0.24 * Math.sin(time * 1.3 + p.a * 2), FZZ + 0.42 - 0.15 * Math.abs(p.x), 0.04); } done(fzF);
    });

    /* ======================================================================
       WIRE SAW, all routes
       ====================================================================== */
    var WSX = 30.9, WSZ = -4.8, wsR = [], wsB, wsBr, wsW, wsD;
    (function () {
      var g = G.both, i, k; layer(g, WSX - 2.8, WSX + 2.8, 0, 0.6, -6.8, -2.8, M.concrete); layer(g, WSX - 2.8, WSX + 2.8, 0.6, 7.6, -6.8, -6.5, A.whiteD); layer(g, WSX - 2.8, WSX - 2.5, 0.6, 7.6, -6.5, -3.0, A.whiteD); layer(g, WSX + 2.5, WSX + 2.8, 0.6, 7.6, -6.5, -3.0, A.whiteD); layer(g, WSX - 2.9, WSX + 2.9, 7.6, 8.1, -6.9, -2.9, A.green);
      [-1.55, 1.55].forEach(function (x) { var r = new THREE.Group(), c = cylM(0.62, 0.62, 2.9, A.bag, 34); c.rotation.x = PI / 2; r.add(c); [0.5, -0.5].forEach(function (q) { put(r, boxM(0.12, 0.3, 2.94, M.dark), 0, q, 0); put(r, boxM(0.3, 0.12, 2.94, M.dark), q, 0, 0); }); wsR.push(put(g, r, WSX + x, 2.6, -4.9)); });
      wsW = tex(makeCanvas(64, 64, function (c) { c.clearRect(0, 0, 64, 64); c.fillStyle = 'rgba(255,214,120,0.95)'; for (var i = 0; i < 64; i += 8) c.fillRect(0, i, 64, 3); c.fillStyle = 'rgba(80,90,104,0.9)'; for (i = 0; i < 64; i += 8) c.fillRect((i * 5) % 40, i, 22, 3); })); wsW.wrapS = wsW.wrapT = THREE.RepeatWrapping; wsW.repeat.set(4, 5);
      var wm = new THREE.MeshBasicMaterial({ map: wsW, transparent: true, side: DS, depthWrite: false }); [3.23, 1.97].forEach(function (y) { var p = mesh(new THREE.PlaneGeometry(3.1, 2.8), wm, true); p.rotation.x = -PI / 2; put(g, p, WSX, y, -4.9); });
      wsBr = new THREE.Group(); put(g, wsBr, WSX, 0, -4.9); put(wsBr, boxM(1.5, 1.5, 2.6, A.siD), 0, 0.75, 0); put(wsBr, boxM(1.7, 0.3, 2.7, A.glass), 0, 1.65, 0); put(wsBr, boxM(1.9, 0.5, 2.0, A.orange), 0, 2.05, 0); wsB = swarm(wsBr, 26, M.dark, UNIT_BOX); for (i = 0; i < 26; i++) dot(wsB, i, 0, 0.7, -1.27 + i * 0.1, 1.52, 1.42, 0.022); done(wsB); beam(g, V(WSX, 6.0, -5.6), V(WSX, 7.6, -5.6), 0.7, M.steel);
      wsD = swarm(g, 70, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })); [-1.0, 1.0].forEach(function (x) { pipe(g, V(WSX + x, 7.4, -4.9), V(WSX + x, 4.7, -4.9), 0.08, M.blue); }); layer(g, WSX - 2.3, WSX + 2.3, 0.6, 0.95, -6.4, -3.1, A.siD);
      // wafers in carriers, barrel of kerf
      layer(g, 28.6, 33.4, 0, 0.8, 2.2, 4.2, A.navy); for (k = 0; k < 3; k++) { tray(g, 28.8 + k * 1.05, 29.7 + k * 1.05, 0.8, 1.35, 2.5, 3.9, 0.06, A.whiteD); for (i = 0; i < 9; i++) put(g, boxM(0.02, 0.95, 0.95, A.wafer), 28.92 + k * 1.05 + i * 0.083, 1.35, 3.2); } put(g, cylM(0.52, 0.52, 1.15, M.blue, 26), 32.65, 1.38, 3.2); pile(g, 32.65, 3.2, 0.46, 0.3, A.siD, 1).position.y = 2.05;
    })();
    var WDC = [new THREE.Color(0.35, 0.65, 0.95), new THREE.Color(0.35, 0.4, 0.5)];
    live(G.both, function (time, t) {
      var y = t < 34 ? lerp(3.55, 2.0, clamp01(t / 34)) : lerp(2.0, 3.55, seg(t, 35, 39)), i, f; wsBr.position.y = y; wsR[0].rotation.z = wsR[1].rotation.z = -time * 9; wsW.offset.x = -time * 3.1 % 1; 
      for (i = 0; i < 70; i++) { f = frac(time * (0.7 + 0.3 * Math.sin(i)) + i * 0.37); var w = i % 2; dot(wsD, i, WSX + (w ? 0.75 * Math.sin(i * 3) : (i % 4 ? 1.0 : -1.0) + 0.06 * Math.sin(i)), w ? 1.95 - f * 1.0 : 4.7 - f * 1.4, -4.9 + 1.2 * Math.sin(i * 1.7), w ? 0.04 : 0.055); wsD.setColorAt(i, WDC[w]); } wsD.instanceColor.needsUpdate = true; done(wsD);
      var x = track1([[0, 27], [12, 27], [20, 19], [30, 19], [40, 27]], t); setCrane(crane, x, 13.4, 1.0); crHook.position.set(x, 13.2, 1.0);
    });
    var crane = makeCrane(G.both, M.yellow), crHook = put(G.both, boxM(0.5, 0.4, 0.4, M.dark), 30, 13, 0);

    /* ======================================================================
       END PRODUCT 1: solar cells and panels
       ====================================================================== */
    var CLX0 = 34.6, CLX1 = 41.6, clW = [], clN = 9, clA, pvS, pvR = [], sqB, sqW;
    (function () {
      var g = G.solar, i, k; layer(g, CLX0 - 0.3, CLX1 + 0.3, 0, 1.2, -6.2, -3.6, M.light); layer(g, CLX0 - 0.3, CLX1 + 0.3, 1.2, 1.35, -5.6, -3.8, M.dark); layer(g, CLX0 - 0.3, CLX1 + 0.3, 1.2, 4.6, -6.6, -6.2, A.whiteD);
      [['Texture', '#5a6fb0', M.blue], ['Boron', '#35a86c', A.green], ['Phosphorus', '#e08a2c', A.orange], ['Blue coat', '#1f3f94', A.navy], ['Silver', '#8e98a5', M.grey]].forEach(function (s, k) { var x = CLX0 + 0.55 + k * 1.47; layer(g, x - 0.55, x + 0.55, 2.3, 4.3, -6.2, -4.1, s[2]); put(g, mesh(new THREE.PlaneGeometry(1.06, 0.62), board(1, 1, s[0], s[1], 32)), x, 3.6, -4.08); put(g, cylM(0.14, 0.14, 1.6, M.light, 14), x, 5.1, -5.4); }); pipe(g, V(CLX0, 5.8, -5.4), V(CLX1, 5.8, -5.4), 0.24, M.light); pipe(g, V(CLX1, 5.8, -5.4), V(CLX1 - 0.4, 5.8, -9.8), 0.24, M.light); domed(g, CLX1 - 0.4, -10.8, 1.0, 0.8, 7.0, A.green); [[CLX0 + 0.6, A.whiteD], [CLX0 + 2.6, M.blue], [CLX0 + 4.6, A.redP]].forEach(function (p) { domed(g, p[0], -10.8, 0.7, 0.6, 5.0, p[1]); });
      for (i = 0; i < clN; i++) { var m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.4 }), o = put(g, boxM(0.62, 0.03, 1.0, m), 0, 1.4, -4.6), f = new THREE.Group(); o.add(f); for (k = 0; k < 5; k++) put(f, boxM(0.012, 0.01, 0.94, A.silver), -0.24 + k * 0.12, 0.02, 0); clW.push({ o: o, m: m, f: f }); }
      // panels on frames, sun
      [[44.6, -9.6, 1.0], [45.4, -4.6, 1.0]].forEach(function (p, k) { [-1.55, 1.55].forEach(function (d) { var q = panel(g, p[0] + d, 3.0, p[1], 2.9, 4.6); q.rotation.set(-0.75, 0, 0); pvR.push(q); }); [-2.4, 0, 2.4].forEach(function (d) { beam(g, V(p[0] + d, 0, p[1] - 1.2), V(p[0] + d, 4.2, p[1] - 1.2), 0.18, M.frame); beam(g, V(p[0] + d, 0, p[1] + 1.4), V(p[0] + d, 1.5, p[1] + 1.4), 0.18, M.frame); }); }); pvS = put(g, sprite('#ffd860', 7.5, 0.7), 41.5, 12.6, -13.0); put(g, mesh(new THREE.SphereGeometry(0.95, 26, 18), basic(2.6, 2.0, 0.7)), 41.5, 12.6, -13.0); clA = swarm(g, 50, basic(2.4, 1.9, 0.6, 0.8)); layer(g, 41.4, 49.0, 0, 0.06, -12.4, -1.8, A.grass);
      // squaring in front: a round crystal gets flat sides
      g = G.square; layer(g, 23.6, 27.6, 0, 0.9, 2.0, 4.4, A.green); sqB = new THREE.Group(); put(g, sqB, 25.6, 1.5, 3.2); var c = cylM(0.55, 0.55, 2.7, A.cryst, 40); c.rotation.z = PI / 2; sqB.add(c); put(sqB, boxM(2.72, 0.84, 0.84, A.wafer), 0, 0, 0); [-0.52, 0.52].forEach(function (z) { sqW = sqW || []; sqW.push(put(g, boxM(0.06, 1.9, 0.05, M.steel), 25.6, 1.9, 3.2 + z)); }); layer(g, 24.0, 24.3, 0.9, 3.4, 2.1, 2.5, A.orange); layer(g, 26.9, 27.2, 0.9, 3.4, 2.1, 2.5, A.orange); layer(g, 24.0, 27.2, 3.1, 3.5, 2.1, 4.0, A.orange);
      // finished panels on a pallet
      g = G.solar; layer(g, 35.0, 39.0, 0, 0.16, 2.0, 4.4, A.woodD); for (i = 0; i < 6; i++) { var q = panel(g, 37.0, 0.24 + i * 0.12, 3.2, 3.6, 2.2); q.rotation.set(-PI / 2, 0, 0.01 * (i % 2)); } var l = panel(g, 41.4, 1.7, 3.4, 2.1, 3.1); l.rotation.set(-0.3, -0.2, 0); beam(g, V(41.4, 0, 2.2), V(41.4, 2.6, 2.9), 0.12, M.frame);
    })();
    var CW0 = new THREE.Color(0.28, 0.33, 0.42), CW1 = new THREE.Color(0.2, 0.28, 0.42), CW2 = new THREE.Color(0.18, 0.4, 0.36), CW3 = new THREE.Color(0.02, 0.07, 0.42), cT = new THREE.Color();
    live(G.solar, function (time) {
      var i, f, k; for (i = 0; i < clN; i++) { f = frac(time * 0.045 + i / clN); var o = clW[i]; o.o.position.x = lerp(CLX0 - 0.2, CLX1 + 0.2, f); k = f * 5; cT.copy(CW0); if (k > 0.7) cT.copy(CW1); if (k > 1.6) cT.copy(CW2); if (k > 3.6) cT.copy(CW3); o.m.color.copy(cT); o.f.visible = k > 4.5; }
      for (i = 0; i < 50; i++) { f = frac(time * 0.5 + i * 0.31); var q = pvR[i % 4].position; dot(clA, i, lerp(41.5, q.x + 1.2 * Math.sin(i * 2.3), f), lerp(12.6, q.y + 0.3, f), lerp(-13.0, q.z + 1.0 * Math.cos(i * 1.9), f), 0.055); } done(clA); setGlow(pvS, 0.8 + 0.2 * Math.sin(time * 1.3));
      f = 0.5 - 0.5 * Math.cos(time * 0.35); sqW.forEach(function (w) { w.position.x = 24.5 + 2.2 * f; });
    });

    /* ======================================================================
       END PRODUCT 2: wafers for chips: grinder, etch bath, polisher, clean room
       ====================================================================== */
    var PLX = 36.6, PLZ = -4.8, plT, plH = [], gwW, FAX0 = 39.8, FAX1 = 48.4, fbW, fbP = [], fbBeam, fbArm, bigW, flS, ebW;
    function dieTex() { return tex(makeCanvas(512, 512, function (c) { c.fillStyle = '#7484a8'; c.fillRect(0, 0, 512, 512); var g = c.createLinearGradient(0, 0, 512, 512); [['#5d79c4', 0], ['#8a6fc0', 0.3], ['#4fa3b8', 0.55], ['#c08aa8', 0.8], ['#6f86c8', 1]].forEach(function (s) { g.addColorStop(s[1], s[0]); }); c.fillStyle = g; for (var i = 0; i < 16; i++) for (var j = 0; j < 16; j++) c.fillRect(i * 32 + 2, j * 32 + 2, 28, 28); c.fillStyle = 'rgba(255,255,255,0.25)'; for (i = 0; i < 16; i++) for (j = 0; j < 16; j++) { c.fillRect(i * 32 + 5, j * 32 + 5, 10, 8); c.fillRect(i * 32 + 18, j * 32 + 16, 9, 11); } })); }
    function waferM(parent, r, x, y, z, printed) { var side = A.wafer, top = printed ? std(0xffffff, 0.18, 0.55, { map: dieTex() }) : A.wafer, w = mesh(new THREE.CylinderGeometry(r, r, 0.035, 60), [side, top, side]); return put(parent, w, x, y, z); }
    (function () {
      var g = G.chip, i; // polisher: turning table, two heads
      layer(g, PLX - 2.5, PLX + 2.5, 0, 1.5, -6.9, -2.9, M.light); put(g, cylM(0.7, 0.7, 0.5, M.dark, 26), PLX, 1.7, PLZ); plT = new THREE.Group(); put(g, plT, PLX, 2.05, PLZ); put(plT, cylM(2.0, 2.0, 0.24, M.steel, 48), 0, 0, 0); put(plT, cylM(1.95, 1.95, 0.06, std(0xe8b9a0, 0.9, 0), 48), 0, 0.15, 0); for (i = 0; i < 8; i++) put(plT, boxM(1.6, 0.012, 0.03, M.dark), Math.cos(i * PI / 4) * 1.05, 0.185, -Math.sin(i * PI / 4) * 1.05).rotation.y = i * PI / 4;
      [-1.0, 1.0].forEach(function (x) { var h = new THREE.Group(); put(g, h, PLX + x, 2.25, PLZ); put(h, cylM(0.74, 0.74, 0.06, A.wafer, 40), 0, 0.03, 0); put(h, cylM(0.78, 0.78, 0.42, A.navy, 40), 0, 0.28, 0); put(h, cylM(0.16, 0.16, 1.6, M.steel, 16), 0, 1.2, 0); for (var k = 0; k < 4; k++) put(h, boxM(0.2, 0.44, 0.1, M.yellow), Math.cos(k * PI / 2) * 0.76, 0.28, Math.sin(k * PI / 2) * 0.76); plH.push(h); }); layer(g, PLX - 2.4, PLX + 2.4, 4.3, 5.0, -6.4, -4.2, A.whiteD); [-2.2, 2.2].forEach(function (x) { layer(g, PLX + x - 0.18, PLX + x + 0.18, 1.5, 4.3, -6.6, -6.2, A.whiteD); }); pipe(g, V(PLX, 4.4, PLZ - 0.1), V(PLX, 2.7, PLZ - 0.1), 0.08, M.blue); flS = swarm(g, 40, A.white);
      put(g, boxM(1.2, 1.6, 1.2, A.bag), PLX - 1.4, 0.8, -9.6); put(g, cylM(0.6, 0.6, 1.8, M.blue, 24), PLX + 0.6, 0.9, -9.6);
      // grinder and etch bath, front row
      layer(g, 34.6, 36.8, 0, 1.0, 2.1, 4.2, A.green); gwW = new THREE.Group(); waferM(g, 0.72, 35.7, 1.05, 3.2); put(g, gwW, 36.15, 1.12, 3.2); var r = mesh(new THREE.TorusGeometry(0.5, 0.11, 10, 34), A.orange); r.rotation.x = PI / 2; put(gwW, r, 0, 0.1, 0); put(gwW, cylM(0.5, 0.5, 0.2, M.steel, 30), 0, 0.28, 0); put(gwW, cylM(0.14, 0.14, 1.3, M.steel, 14), 0, 1.0, 0); put(gwW, boxM(0.5, 0.05, 0.05, M.yellow), 0.2, 0.4, 0); layer(g, 34.7, 36.7, 2.6, 3.1, 2.2, 3.4, A.green); layer(g, 34.7, 35.0, 1.0, 2.6, 2.2, 2.6, A.green);
      tray(g, 37.6, 40.4, 0.4, 1.7, 2.2, 4.2, 0.1, A.whiteD); layer(g, 37.7, 40.3, 0.5, 1.4, 2.3, 4.05, A.greenD); layer(g, 37.6, 40.4, 0, 0.4, 2.2, 4.2, M.light); ebW = new THREE.Group(); put(g, ebW, 39.0, 1.5, 3.3); for (i = 0; i < 12; i++) { var w = waferM(ebW, 0.6, -1.0 + i * 0.18, 0, 0); w.rotation.z = PI / 2; } put(ebW, boxM(2.3, 0.06, 0.06, M.dark), 0, 0.75, 0); 
      // clean room: white, yellow light, a printing machine, an arm, boxes on a rail
      layer(g, FAX0, FAX1, 0, 0.5, -11.0, -2.4, A.whiteD); layer(g, FAX0, FAX1, 0.5, 8.6, -11.0, -10.7, A.whiteD); layer(g, FAX0, FAX0 + 0.25, 0.5, 8.6, -10.7, -2.6, A.whiteD); layer(g, FAX1 - 0.25, FAX1, 0.5, 8.6, -10.7, -2.6, A.whiteD); layer(g, FAX0 - 0.1, FAX1 + 0.1, 8.6, 9.2, -11.1, -2.5, A.whiteD); for (i = 0; i < 5; i++) layer(g, FAX0 + 0.7 + i * 1.65, FAX0 + 1.7 + i * 1.65, 8.5, 8.58, -9.8, -3.2, YELLOW); layer(g, FAX0 + 0.3, FAX1 - 0.3, 0.5, 0.54, -10.6, -2.6, std(0xe6dfb8, 0.5, 0)); put(g, sprite('#ffe08a', 9.0, 0.28), 44.2, 6.8, -5.0);
      layer(g, 44.6, 47.8, 0.54, 4.6, -9.4, -5.4, std(0xf6f7f4, 0.5, 0.05)); layer(g, 44.6, 47.8, 3.4, 3.7, -5.4, -5.34, A.navy); layer(g, 45.0, 47.4, 1.0, 3.1, -5.42, -5.36, A.dark); waferM(g, 0.62, 46.2, 1.35, -5.0, true); layer(g, 45.3, 47.1, 1.15, 1.3, -5.6, -4.3, M.steel); fbBeam = mesh(new THREE.CylinderGeometry(0.18, 0.5, 1.7, 24, 1, true), basic(1.4, 0.8, 2.2, 0.5)); put(g, fbBeam, 46.2, 2.25, -5.0); put(g, cylM(0.32, 0.4, 0.5, M.dark, 24), 46.2, 3.3, -5.0);
      layer(g, 40.6, 42.8, 0.54, 3.6, -9.4, -6.6, std(0xdfe5ea, 0.5, 0.1)); layer(g, 40.9, 42.5, 1.4, 2.6, -6.6, -6.54, A.navy); fbArm = new THREE.Group(); put(g, fbArm, 43.4, 0, -4.6); put(fbArm, cylM(0.32, 0.38, 1.0, A.orange, 24), 0, 1.0, 0); put(fbArm, boxM(1.6, 0.16, 0.26, A.whiteD), 0.75, 1.58, 0); fbW = waferM(fbArm, 0.62, 1.95, 1.62, 0, true); pipe(g, V(FAX0 + 0.4, 7.6, -4.6), V(FAX1 - 0.4, 7.6, -4.6), 0.08, M.steel); for (i = 0; i < 3; i++) { var b = new THREE.Group(); put(b, boxM(0.8, 0.75, 0.8, A.orange), 0, 0, 0); put(b, boxM(0.6, 0.3, 0.6, A.whiteD), 0, 0.5, 0); fbP.push(put(g, b, 41, 6.7, -4.6)); }
      // a printed wafer and one chip in front
      bigW = new THREE.Group(); put(g, bigW, 43.6, 1.95, 3.3); var bw = waferM(bigW, 1.5, 0, 0, 0, true); bw.rotation.x = PI / 2; put(g, boxM(1.4, 0.3, 0.9, M.dark), 43.6, 0.15, 3.3); [-0.45, 0.45].forEach(function (x) { beam(g, V(43.6 + x, 0.3, 3.3), V(43.6 + x, 0.62, 3.3), 0.12, M.dark); }); put(g, boxM(1.7, 0.22, 1.3, M.dark), 46.6, 0.75, 3.3).rotation.y = 0.2; layer(g, 45.6, 47.6, 0, 0.6, 2.3, 4.3, A.whiteD); var e = put(g, boxM(0.95, 0.03, 0.8, std(0xffffff, 0.2, 0.5, { map: dieTex() })), 46.6, 0.88, 3.3); e.rotation.y = 0.2; for (i = 0; i < 7; i++) [-1, 1].forEach(function (s) { put(g, boxM(0.12, 0.1, 0.24, A.silver), 46.6 - 0.66 + i * 0.22, 0.66, 3.3 + s * 0.74 - (i - 3) * 0.045); });
    })();
    live(G.chip, function (time) {
      var i, f; plT.rotation.y = -time * 1.4; plH.forEach(function (h, k) { h.rotation.y = -time * 1.9; h.position.x = PLX + (k ? 1 : -1) * (1.0 + 0.12 * Math.sin(time * 0.8)); }); for (i = 0; i < 40; i++) { f = frac(time * 0.9 + i / 40); if (i < 12) dot(flS, i, PLX + 0.02 * Math.sin(i), 2.7 - 0.45 * f, PLZ - 0.05, 0.045); else { var a = -time * 1.4 + i * 1.9, r = 0.2 + 1.7 * f; dot(flS, i, PLX + Math.cos(a) * r, 2.24, PLZ + Math.sin(a) * r, 0.04 * (1 - f) + 0.004); } } done(flS);
      gwW.rotation.y = time * 8; ebW.position.y = 1.35 + 0.5 * Math.max(0, Math.sin(time * 0.35)); f = frac(time / 8); fbArm.rotation.y = f < 0.4 ? 0.15 : f < 0.5 ? lerp(0.15, 2.4, ss((f - 0.4) / 0.1)) : f < 0.9 ? 2.4 : lerp(2.4, 0.15, ss((f - 0.9) / 0.1)); fbW.visible = f < 0.5 || f > 0.9; fbBeam.visible = Math.sin(time * 6) > -0.3; fbP.forEach(function (b, k) { b.position.x = FAX0 + 0.9 + (FAX1 - FAX0 - 1.8) * frac(time * 0.05 + k / 3); }); bigW.rotation.y = 0.5 * Math.sin(time * 0.4);
    });

    function update(time) { var t = time % CYCLE; LIVE.forEach(function (l) { if (l[0].visible) l[1](time, t); }); }

    /* ---------- names, labels and pop-ups ---------- */
    var RD = ['siemens', 'granules'], SC = ['short', 'recycle'];
    var TAGS = {
      s_yard:   { box: [[-50.2, 0, -13.0], [-42.4, 3.6, -2.2]], name: 'Quartz and carbon', label: 'White stone, coal and wood', pop: 'si-yard', only: ['siemens', 'granules', 'short'] },
      s_panels: { box: [[-49.6, 0, -9.8], [-44.6, 3.2, -4.4]], name: 'Old panels', label: 'Frames and glass come off first', pop: 'si-panel', only: 'recycle' },
      s_press:  { box: [[-44.0, 0, -5.6], [-41.2, 6.4, -2.8]], name: 'Dust press', label: 'Sawing dust becomes lumps', pop: 'si-kerf', only: 'recycle' },
      s_frames: { box: [[-49.4, 0, 1.2], [-45.8, 1.0, 5.0]], name: 'Frames and glass', label: 'Most of the weight of a panel', pop: 'si-panel', only: 'recycle', by: 1 },
      s_saf:    { box: [[-40.2, 0.6, -8.4], [-33.0, 9.0, -1.6]], name: 'Arc furnace', label: 'Stone becomes metal', pop: 'si-furnace' },
      s_boiler: { box: [[-34.5, 0.3, -13.2], [-31.4, 10.4, -8.2]], name: 'Boiler', label: 'Hot gas becomes power again', pop: 'si-boiler' },
      s_filter: { box: [[-30.9, 0.2, -13.2], [-25.9, 10.8, -10.2]], name: 'Filter', label: 'Catches the silica fume', pop: 'si-filter' },
      s_ladle:  { box: [[-32.8, 0.2, -6.4], [-29.2, 3.2, -3.3]], name: 'Ladle', label: 'Oxygen burns aluminium and calcium', pop: 'si-ladle' },
      s_cast:   { box: [[-28.7, 0.3, -6.5], [-23.5, 1.5, -3.3]], name: 'Casting bed', label: 'A flat sheet, then lumps', pop: 'si-cast' },
      s_fesi:   { box: [[-37.2, 0, 1.6], [-28.0, 1.9, 4.4]], name: 'Ferrosilicon and steel coils', label: 'The silicon for steel', pop: 'si-ferro', by: 1 },
      s_lumps:  { box: [[-27.9, 0, 2.0], [-24.3, 1.2, 4.0]], name: 'Silicon lumps', label: '99% pure, for aluminium and silicones', pop: 'si-cast', by: 1 },
      s_tcs:    { box: [[-22.9, 1.0, -6.8], [-19.0, 9.6, -3.6]], name: 'Gas reactor', label: 'Powder becomes trichlorosilane', pop: 'si-tcs', only: RD },
      s_col:    { box: [[-18.2, 0.4, -12.2], [-8.2, 14.2, -3.6]], name: 'Distillation columns', label: 'Here silicon gets its nines', pop: 'si-columns', only: RD },
      s_loop:   { box: [[-8.9, 0.3, -6.4], [-5.9, 7.4, -3.6]], name: 'Converter', label: 'Chlorine goes round and round', pop: 'si-loop', only: RD },
      s_tanks:  { box: [[-21.2, 0, 2.4], [-11.2, 2.3, 4.4]], name: 'Liquid tanks', label: 'It boils at 32 °C', pop: 'si-tcs', only: RD, by: 1 },
      s_slag:   { box: [[-21.2, 0.5, -7.2], [-16.0, 5.2, -2.6]], name: 'Slag ladle', label: 'Green slag takes the boron', pop: 'si-slag', only: SC },
      s_vac:    { box: [[-12.9, 0.4, -7.2], [-7.9, 8.3, -2.4]], name: 'Vacuum furnace', label: 'Phosphorus boils off', pop: 'si-vacuum', only: SC },
      s_used:   { box: [[-21.8, 0, 1.6], [-13.9, 1.4, 4.4]], name: 'Slag and lime', label: 'Changed several times', pop: 'si-slag', only: SC, by: 1 },
      s_bell:   { box: [[6.3, 0.6, -7.2], [11.7, 8.9, -2.2]], name: 'Siemens reactor', label: 'Glowing rods grow for days', pop: 'si-siemens', only: 'siemens' },
      s_rods:   { box: [[6.6, 0, 2.0], [15.2, 1.4, 4.2]], name: 'Rods and chunks', label: 'Polysilicon', pop: 'si-siemens', only: 'siemens', by: 1 },
      s_fbr:    { box: [[7.0, 1.4, -6.7], [11.0, 11.8, -3.0]], name: 'Fluid bed', label: 'Beads grow in a storm of gas', pop: 'si-fbr', only: 'granules' },
      s_beads:  { box: [[7.6, 0, 2.0], [14.2, 1.8, 4.3]], name: 'Granules', label: 'They pour like sand', pop: 'si-fbr', only: 'granules', by: 1 },
      s_block:  { box: [[7.0, 0.6, -7.6], [13.4, 8.4, -2.4]], name: 'Block furnace', label: 'Freezes slowly from below', pop: 'si-block', only: SC },
      s_tops:   { box: [[6.7, 0, 2.2], [15.7, 1.8, 4.3]], name: 'Blocks and dirty tops', label: 'The metals are in the top layer', pop: 'si-block', only: SC, by: 1 },
      s_brick:  { box: [[18.3, 0.4, -6.7], [23.7, 5.7, -2.9]], name: 'Block saw', label: 'Cuts bricks for the wire saw', pop: 'si-square', only: SC },
      s_cz:     { box: [[18.0, 0.8, -6.8], [22.2, 12.6, -2.8]], name: 'Crystal puller', label: 'One seed rules all atoms', pop: 'si-cz', only: RD },
      s_ingots: { box: [[17.3, 0, 2.0], [22.7, 1.5, 4.3]], name: 'Single crystals', label: 'As tall as a person', pop: 'si-cz', only: RD, by: 1 },
      s_fz:     { box: [[23.4, 0.8, -6.5], [26.6, 11.8, -3.2]], name: 'Float zone', label: 'The melt touches nothing', pop: 'si-fz', cast: 'chip' },
      s_cz2:    { box: [[23.2, 0.8, -7.0], [27.2, 12.6, -3.0]], name: 'More pullers', label: 'One pot gives several crystals', pop: 'si-cz', cast: 'solar', only: RD },
      s_saw:    { box: [[28.0, 0.5, -6.9], [33.8, 8.1, -2.8]], name: 'Wire saw', label: 'Thousands of cuts at once', pop: 'si-saw' },
      s_wafers: { box: [[28.5, 0, 2.1], [33.5, 2.2, 4.3]], name: 'Wafers and sawing dust', label: 'A quarter becomes dust', pop: 'si-saw', by: 1 },
      s_square: { box: [[23.5, 0, 1.9], [27.7, 3.5, 4.4]], name: 'Squaring', label: 'Round crystals get flat sides', pop: 'si-square', cast: 'solar', only: RD, by: 1 },
      s_cell:   { box: [[34.2, 0.4, -6.6], [42.0, 5.9, -3.5]], name: 'Cell line', label: 'Grey wafers become blue cells', pop: 'si-cell', cast: 'solar' },
      s_field:  { box: [[42.0, 0, -12.0], [48.8, 5.4, -2.4]], name: 'Solar panels', label: 'Light becomes power', pop: 'si-module', cast: 'solar' },
      s_stack:  { box: [[34.9, 0, 2.0], [42.6, 3.2, 4.5]], name: 'New panels', label: '2 grams of silicon per watt', pop: 'si-module', cast: 'solar', by: 1 },
      s_polish: { box: [[34.0, 0.5, -7.0], [39.2, 5.1, -2.8]], name: 'Polisher', label: 'Flat to the last atom', pop: 'si-polish', cast: 'chip' },
      s_grind:  { box: [[34.5, 0, 2.0], [40.5, 3.2, 4.3]], name: 'Grinding and etching', label: 'Removes the scars of the saw', pop: 'si-grind', cast: 'chip', by: 1 },
      s_fab:    { box: [[39.8, 0.4, -11.0], [48.4, 9.2, -2.5]], name: 'Chip factory', label: 'Light prints tiny switches', pop: 'si-fab', cast: 'chip' },
      s_chip:   { box: [[42.0, 0, 2.2], [47.7, 3.5, 4.4]], name: 'Printed wafer and chip', label: 'Hundreds of chips on one disc', pop: 'si-fab', cast: 'chip', by: 1 }
    };
    var BELOW = {}; Object.keys(TAGS).forEach(function (k) { if (TAGS[k].by) BELOW[k] = 1; });

    return {
      groups: G, TAGS: TAGS, BELOW: BELOW, BESIDE: {},
      set: function (route, cast) {
        opt.route = route; opt.cast = cast; var liquid = route === 'siemens' || route === 'granules';
        G.yard.visible = route !== 'recycle'; G.recycle.visible = route === 'recycle'; G.chem.visible = G.pull.visible = liquid; G.short.visible = G.block.visible = !liquid;
        // float zone crystals go to power chips
        G.siemens.visible = route === 'siemens'; G.granules.visible = route === 'granules'; G.fz.visible = cast === 'chip'; G.cz2.visible = liquid && cast === 'solar'; G.solar.visible = cast === 'solar'; G.chip.visible = cast === 'chip'; G.square.visible = liquid && cast === 'solar';
      },
      update: update
    };
  };
})();
