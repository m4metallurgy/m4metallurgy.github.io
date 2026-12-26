// m4metallurgy: the rare earth and magnet plant in 3D, the sixth plant of plant mode.
//   Left of Jerry:  rock:      open pit, ball mill, magnetic ring and flotation, acid kiln, tailings pond and covered store.
//                   clay:      clay hill with injection pipes, collecting pond, precipitation tank.
//                   recycling: old motors and hard disks, hydrogen drum, sieve, powder line straight to the magnet plant.
//                   all three: cleaning or leach tanks, mixer-settlers, oxalate tank and oxide kiln, electrolysis cell.
//   Right of Jerry: sintered: vacuum furnace for dysprosium, strip caster, hydrogen vessel and jet mill, press in a magnetic field,
//                             sintering furnace, diffusion, cutting and coating, magnetiser, motor, car and wind turbine.
//                   bonded:   vacuum furnace for samarium, melt spinner, compounder, moulding press, samarium-cobalt furnace, satellite.
// Drawn from simple shapes with the helpers of plant3d.js, which calls M4RareEarthPlant(kit) the first time
// "Rare earths" is chosen. Nothing is loaded from the internet.
(function () {
  'use strict';
  window.M4RareEarthPlant = function (K) {
    var THREE = K.THREE, V = K.V, rr = K.rr, rnd = K.rnd, ss = K.ss, seg = K.seg, frac = K.frac, lerp = K.lerp, clamp01 = K.clamp01;
    var track = K.track, track1 = K.track1, flick = K.flick, hot = K.hot, mesh = K.mesh, put = K.put;
    var boxM = K.boxM, cylM = K.cylM, beam = K.beam, pipe = K.pipe, railing = K.railing, sprite = K.sprite, setGlow = K.setGlow;
    var makeStream = K.makeStream, setStream = K.setStream, smoke = K.smoke, sparks = K.sparks;
    var conveyor = K.conveyor, pile = K.pile, gasPipe = K.gasPipe, stackBands = K.stackBands, between = K.between;
    var makeCanvas = K.makeCanvas, tex = K.tex, noisy = K.noisy, PUFF = K.PUFF, UNIT_BOX = K.UNIT_BOX, UNIT_CYL = K.UNIT_CYL;
    var CYCLE = K.CYCLE, PI = Math.PI;
    var tV = V(0, 0, 0), tV2 = V(0, 0, 0), aV = V(0, 0, 0), bV = V(0, 0, 0), tQ = new THREE.Quaternion(), tM = new THREE.Matrix4(), Q0 = new THREE.Quaternion(), UP = V(0, 1, 0);

    var G = {};
    ['both', 'rock', 'clay', 'recycle', 'chem', 'short', 'sinter', 'bonded'].forEach(function (k) { G[k] = new THREE.Group(); });
    var opt = { route: 'rock', cast: 'sinter' };

    /* ---------- materials ---------- */
    // deeper colours than the bare numbers would give (three.js r147 takes them as linear light)
    function std(color, rough, metal, extra) { var m = K.std(color, rough, metal, extra), c = m.color; if (!m.map) c.setRGB(Math.pow(c.r, 1.7), Math.pow(c.g, 1.7), Math.pow(c.b, 1.7)); return m; }
    var M = {};
    Object.keys(K.M).forEach(function (k) { var o = K.M[k]; M[k] = std(o.color.getHex(), o.roughness, o.metalness, { map: o.map, side: o.side }); });
    var DS = THREE.DoubleSide;
    var A = {
      honey: std(0xe08a24, 0.5, 0.05), carb: std(0xa9805c, 0.95, 0), dolo: std(0xe9dcc6, 0.9, 0), iron: std(0x37323a, 0.6, 0.3), flour: std(0xc79a63, 0.95, 0), sand: std(0xdcc79c, 0.96, 0), brown: std(0x9c8467, 0.95, 0), liner: std(0x26282b, 0.6, 0.1, { side: DS }), mud: std(0x7a4220, 0.95, 0),
      granite: std(0x8f8c94, 0.95, 0), clay: std(0xf0cfa8, 0.95, 0), soil: std(0xc0602e, 0.95, 0), grass: std(0x5fae48, 0.9, 0), leaf: std(0x3f8f4c, 0.8, 0), trunk: std(0x8a6239, 0.9, 0),
      nd: std(0x9a62ea, 0.4, 0), ndP: std(0xcbb4f4, 0.9, 0), pink: std(0xf49ac6, 0.7, 0), pr: std(0x8ccb34, 0.5, 0), dy: std(0xf6c21c, 0.5, 0), hy: std(0xbfe6ff, 0.4, 0), sm: std(0xf6b48a, 0.5, 0),
      shell: std(0x5d6b7a, 0.5, 0.45, { side: DS }), brick: std(0xa4603f, 0.92, 0, { side: DS }), brickL: std(0xd9ad84, 0.92, 0, { side: DS }), steel: std(0xaab4be, 0.35, 0.7, { side: DS }), inox: std(0xd9dee2, 0.22, 0.8, { side: DS }), cu: std(0xd98255, 0.35, 0.65, { side: DS }), felt: std(0xe6e2da, 0.95, 0, { side: DS }), graph: std(0x3a3a40, 0.75, 0.1, { side: DS }),
      navy: std(0x2c4c74, 0.45, 0.35), navyD: std(0x2c4c74, 0.45, 0.35, { side: DS }), green: std(0x3e7d5a, 0.5, 0.3), orange: std(0xe0862e, 0.5, 0.2), redP: std(0xc23a2c, 0.5, 0.2), violet: std(0x5b4aa8, 0.5, 0.2), white: std(0xffffff, 0.9, 0), bag: std(0xe9ecee, 0.85, 0), ceramic: std(0xefe7d5, 0.9, 0), acid: std(0xe8c94a, 0.4, 0.1),
      black: std(0x2a2a30, 0.8, 0.05), cop: std(0xcf7748, 0.4, 0.6, { side: DS }), alu: std(0xe3e8ec, 0.35, 0.6, { side: DS }), nickel: std(0xd3d6d0, 0.25, 0.75), mag: std(0x737984, 0.4, 0.55), magP: std(0x4a4d56, 0.85, 0.15), north: std(0xe0402e, 0.45, 0.15), south: std(0x2f6fd0, 0.45, 0.15), nylon: std(0xf6f3ea, 0.6, 0), solar: std(0x2450b8, 0.2, 0.3), gold: std(0xf0b436, 0.3, 0.55, { side: DS })
    };
    var WATER = std(0x2f86bd, 0.15, 0.1, { side: DS }), LYE = std(0x55b4e8, 0.2, 0.05), RESOL = std(0x8a5cd2, 0.2, 0.05, { side: DS }), REPALE = std(0xb99cec, 0.2, 0.05, { side: DS }), PINKL = std(0xe9b0dc, 0.2, 0.05, { side: DS }), RAW = std(0xb08a4a, 0.45, 0, { side: DS });
    var OIL = std(0xf0c22a, 0.2, 0.05, { side: DS }), OILR = std(0xf09a1e, 0.2, 0.05, { side: DS }), SLUR = std(0xc99a5c, 0.6, 0, { side: DS }), GREY = std(0x8f8378, 0.6, 0, { side: DS }), FROTH = std(0xf4ead2, 0.7, 0), NIB = std(0x25a07c, 0.2, 0.05, { side: DS });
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
    var IRON = both(hot(1.35, 0xff8a24));
    var MSALT = both(hot(0.7, 0xf0924a)), MSALTTOP = hot(0.9, 0xf7a55c, meltTex('150,60,10', 26)), WARM = both(hot(0.42, 0xd8702c)), HEATER = hot(1.5, 0xff8a2c), GLOWWALL = both(hot(0.75, 0xf08a3a));
    var IRON_STREAM = basic(3.0, 1.5, 0.5), FLAME = basic(1.9, 0.62, 0.1, 0.55);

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
    function crystalFace(w, h, base, draw) { return std(0xffffff, 0.95, 0, { map: tex(makeCanvas(w, h, function (g, W, H) { noisy(g, W, H, base, 18); draw(g, W, H); })) }); }
    var ICO = new THREE.IcosahedronGeometry(1, 0), OCT = new THREE.OctahedronGeometry(1, 0);
    function truck(parent, x, z, col, load, turn) {
      var g = new THREE.Group(); put(g, boxM(3.4, 0.3, 1.5, M.dark), 0, 0.75, 0); put(g, boxM(0.95, 1.2, 1.5, col), 1.35, 1.4, 0); put(g, boxM(0.1, 0.5, 1.2, M.dark), 1.84, 1.65, 0);
      var b = boxM(2.3, 0.75, 1.7, col); put(g, b, -0.45, 1.3, 0); pile(g, -0.45, 0, 0.85, 0.75, load, 1.2).position.y = 1.95;
      [-1.1, -0.2, 1.2].forEach(function (d) { [-0.75, 0.75].forEach(function (e) { var w = cylM(0.42, 0.42, 0.3, M.dark, 20); w.rotation.x = PI / 2; put(g, w, d, 0.42, e); }); }); g.rotation.y = turn || 0; return put(parent, g, x, 0, z);
    }

    function sign(parent, x, y, z, s, kind) {                                                           // round warning sign: radioactive
      var m = std(0xffffff, 0.8, 0, { map: tex(makeCanvas(128, 128, function (c, w, h) { c.fillStyle = '#f7c51e'; c.fillRect(0, 0, w, h); c.strokeStyle = '#1c1c20'; c.lineWidth = 7; c.strokeRect(4, 4, w - 8, h - 8); c.fillStyle = '#1c1c20'; for (var k = 0; k < 3; k++) { c.beginPath(); c.moveTo(64, 66); c.arc(64, 66, 46, -PI / 3 + k * PI * 2 / 3 - PI / 3, k * PI * 2 / 3 - PI / 3); c.fill(); } c.fillStyle = '#f7c51e'; c.beginPath(); c.arc(64, 66, 15, 0, 7); c.fill(); c.fillStyle = '#1c1c20'; c.beginPath(); c.arc(64, 66, 9, 0, 7); c.fill(); })) });
      return put(parent, mesh(new THREE.PlaneGeometry(s, s), m), x, y, z);
    }
    function board(w, h, txt, col, size) { return std(0xffffff, 0.9, 0, { map: tex(makeCanvas(192, 128, function (c, W, H) { c.fillStyle = '#eff2f4'; c.fillRect(0, 0, W, H); c.fillStyle = col; c.fillRect(0, H * 0.7, W, H * 0.12); c.fillStyle = '#37414c'; c.font = 'bold ' + size + 'px sans-serif'; c.textAlign = 'center'; c.fillText(txt, W / 2, H * 0.48); })) }); }
    function bag(parent, x, y, z, txt, col, size) { var m = mesh(new THREE.BoxGeometry(1.4, 1.3, 1.3), [A.bag, A.bag, A.bag, A.bag, board(1.4, 1.3, txt, col, size), A.bag]); return put(parent, m, x, y + 0.65, z); }

    /* ======================================================================
       HARD ROCK: pit, ball mill, magnetic ring, flotation, acid kiln, waste
       ====================================================================== */
    (function () {
      var g = G.rock, X0 = -49.6, X1 = -42.4, S = [[-11.6, -8.4, 5.6], [-8.4, -5.6, 3.8], [-5.6, -2.6, 1.9]];
      S.forEach(function (s, i) {
        var F = crystalFace(512, 130, ['#8a5f3e', '#936743', '#835939'][i], function (c, w, h) {
          var k, j, x, y, r; for (k = 0; k < 6; k++) { c.strokeStyle = 'rgba(240,228,205,0.75)'; c.lineWidth = rr(5, 13); c.beginPath(); y = rr(0, h); c.moveTo(0, y); c.bezierCurveTo(w * 0.3, y + rr(-40, 40), w * 0.6, y + rr(-40, 40), w, y + rr(-30, 30)); c.stroke(); }
          for (k = 0; k < 60; k++) { c.fillStyle = k % 2 ? 'rgba(60,48,52,0.7)' : 'rgba(236,222,196,0.7)'; c.beginPath(); x = rr(0, w); y = rr(0, h); r = rr(3, 11); for (j = 0; j < 6; j++) c.lineTo(x + r * rr(0.6, 1) * Math.cos(j * 1.05), y + r * rr(0.6, 1) * Math.sin(j * 1.05)); c.fill(); }
          for (k = 0; k < 40; k++) { c.save(); c.translate(rr(0, w), rr(0, h)); c.rotate(rr(0, 3)); r = rr(7, 17); c.fillStyle = 'rgba(232,142,34,0.98)'; c.beginPath(); for (j = 0; j < 6; j++) c.lineTo(r * Math.cos(j * PI / 3), r * 0.75 * Math.sin(j * PI / 3)); c.fill(); c.strokeStyle = 'rgba(120,62,10,0.7)'; c.lineWidth = 2; c.stroke(); c.restore(); }
        });
        put(g, mesh(new THREE.BoxGeometry(X1 - X0, s[2], s[1] - s[0]), [F, A.carb, A.carb, A.carb, F, A.carb]), (X0 + X1) / 2, s[2] / 2, (s[0] + s[1]) / 2);
      });
      for (var i = 0; i < 16; i++) { var h = mesh(new THREE.CylinderGeometry(rr(0.2, 0.36), rr(0.2, 0.36), rr(0.16, 0.3), 6), A.honey), s = S[i % 3]; put(g, h, rr(X0 + 0.5, X1 - 0.5), s[2] + 0.04, rr(s[0] + 0.5, s[1] - 0.3)); h.rotation.set(rr(-0.6, 0.6), rr(0, 3), rr(-0.6, 0.6)); }
      var d = new THREE.Group(); put(d, boxM(1.4, 0.6, 1.0, A.orange), 0, 0.5, 0); put(d, boxM(0.6, 0.7, 0.8, M.dark), 0.3, 1.1, 0); [-0.45, 0.45].forEach(function (z) { put(d, boxM(1.7, 0.34, 0.26, M.dark), 0, 0.2, z); }); beam(d, V(-0.75, 0.3, 0.2), V(-0.75, 3.4, 0.2), 0.22, M.yellow); put(g, d, -45.4, 3.8, -7.0);
      truck(g, -46.6, 0.0, M.yellow, A.carb, 0.05);
      conveyor(g, V(-43.0, 0.8, -1.9), V(-41.0, 7.3, -5.8), 0.7, A.carb, { speed: 1.1 });
    })();
    var drillRod = put(G.rock, cylM(0.06, 0.06, 2.6, M.steel, 10), -46.15, 5.0, -6.8);
    // ---- ball mill ----
    var BMX0 = -40.8, BMX1 = -36.4, BMY = 5.2, BMZ = -5.8, mill;
    (function () {
      var g = G.rock; mill = drum(g, BMX0, BMX1, BMY, BMZ, 1.55, 0.2, A.navyD, A.steel, 0); [-1.75, 1.75].forEach(function (x) { tyre(mill, x, 1.72, 0.34, M.yellow); put(g, boxM(0.8, BMY - 1.7, 2.4, M.concrete), -38.6 + x, (BMY - 1.7) / 2, BMZ); });
      funnel(g, BMX0 - 0.4, BMY + 1.7, BMZ, 0.85, 0.3, 1.0, A.navyD); pipe(g, V(BMX0 - 0.4, BMY + 1.2, BMZ), V(BMX0 + 0.2, BMY + 0.3, BMZ), 0.22, M.steel); put(g, boxM(0.3, 3.4, 3.4, M.grey), BMX0 - 0.1, BMY, BMZ - 0.1); put(g, boxM(0.3, 3.4, 3.4, M.grey), BMX1 + 0.15, BMY, BMZ - 0.1);
      tube(g, [V(BMX1 + 0.3, BMY - 0.4, BMZ + 0.4), V(BMX1 + 0.9, BMY - 0.8, BMZ + 0.8), V(BMX1 + 0.8, 3.6, -3.6), V(-39.6, 4.9, -0.6), V(-40.4, 5.2, 1.2), V(-40.5, 4.6, 1.8)], 0.16, SLUR, 50);
    })();
    bed(mill, 4.0, 1.34, -0.35, SLUR); var mlB = swarm(mill, 54, M.steel, new THREE.SphereGeometry(1, 14, 10)), mlG = swarm(mill, 40, A.carb, ICO), mlInfo = info(54, function (i) { return { x: rr(-1.9, 1.9), k: rnd(), sp: rr(0.35, 0.5), s: rr(0.1, 0.19), o: rr(-0.12, 0.12) }; });
    // ---- magnetic ring: picks out the iron minerals ----
    var MGX = -40.5, MGY = 2.9, MGZ = 2.5, ring = new THREE.Group();
    (function () {
      var g = G.rock, i; tray(g, MGX - 1.9, MGX + 1.9, 0.3, 1.9, MGZ - 1.1, MGZ + 0.9, 0.1, A.steel); layer(g, MGX - 1.8, MGX + 1.8, 0.4, 1.6, MGZ - 1.0, MGZ + 0.86, GREY); put(g, ring, MGX, MGY, MGZ);
      var o = mesh(new THREE.TorusGeometry(1.55, 0.2, 10, 48), A.redP); o.scale.z = 2.0; ring.add(o); o = mesh(new THREE.TorusGeometry(1.02, 0.09, 8, 40), M.dark); o.scale.z = 3; ring.add(o);
      for (i = 0; i < 24; i++) { var b = boxM(0.5, 0.05, 0.62, M.dark), a = i * PI / 12; put(ring, b, Math.cos(a) * 1.27, Math.sin(a) * 1.27, 0); b.rotation.z = a; } for (i = 0; i < 4; i++) { b = boxM(2.0, 0.1, 0.12, M.steel); ring.add(b); b.rotation.z = i * PI / 4; } var h = cylM(0.22, 0.22, 1.3, M.steel, 18); h.rotation.x = PI / 2; ring.add(h);
      [-1, 1].forEach(function (s) { put(g, boxM(0.8, 1.7, 1.5, A.cu), MGX + s * 1.15, 1.25, MGZ - 1.0); beam(g, V(MGX + s * 0.3, MGY, MGZ - 0.75), V(MGX + s * 1.2, 0.3, MGZ - 0.75), 0.2, M.frame); });
      layer(g, MGX - 0.55, MGX + 0.55, MGY + 0.55, MGY + 0.62, MGZ - 0.5, MGZ + 0.6, A.steel); tube(g, [V(MGX + 0.5, MGY + 0.6, MGZ), V(MGX + 1.4, MGY + 0.3, MGZ + 0.5), V(MGX + 2.2, 1.6, MGZ + 1.2), V(MGX + 2.0, 0.5, MGZ + 1.9)], 0.1, A.steel, 24); pipe(g, V(MGX, MGY + 2.6, MGZ), V(MGX, MGY + 1.95, MGZ), 0.12, M.blue); pipe(g, V(MGX, MGY + 2.6, MGZ), V(MGX, MGY + 2.6, MGZ - 2.4), 0.12, M.blue);
      pile(g, MGX + 1.4, MGZ + 2.5, 0.85, 0.75, A.iron, 1.2);
    })();
    var mgF = swarm(ring, 44, A.iron, ICO), mgS = swarm(G.rock, 44, A.iron, ICO), mgR = swarm(G.rock, 34, A.honey, ICO), mgW = swarm(G.rock, 20, M.blue), mgInfo = info(44, function (i) { return { a: i / 44 * PI * 2, r: rr(1.12, 1.44), z: rr(0.1, 0.34), x: rr(-1.5, 1.5), y: rr(0.55, 1.45), k: rnd(), sp: rr(0.2, 0.4), s: rr(0.07, 0.11) }; });
    // ---- flotation: soap makes the rare earth grains cling to bubbles ----
    var FX0 = -37.6, FX1 = -33.2, FZ0 = -0.2, FZ1 = 2.8;
    (function () {
      var g = G.rock, i; tray(g, FX0, FX1, 0.3, 3.5, FZ0, FZ1, 0.12, A.green); layer(g, FX0 + 0.12, FX1 - 0.12, 0.42, 2.9, FZ0 + 0.12, FZ1 - 0.3, WATER); layer(g, FX0 - 0.3, FX1 + 0.3, 0, 0.3, FZ0 - 0.2, FZ1 + 0.1, M.concrete);
      for (i = 0; i < 46; i++) { var b = mesh(new THREE.SphereGeometry(rr(0.16, 0.34), 10, 7), FROTH); b.scale.y = 0.75; put(g, b, rr(FX0 + 0.3, FX1 - 0.3), 3.05 + rr(-0.05, 0.3), rr(FZ0 + 0.3, FZ1 - 0.35)); }
      layer(g, FX1, FX1 + 0.7, 2.5, 2.62, FZ0, FZ1, A.steel); layer(g, FX1 + 0.62, FX1 + 0.7, 2.6, 3.0, FZ0, FZ1, A.steel); pipe(g, V(FX1 + 0.4, 2.5, 1.0), V(FX1 + 0.4, 0.5, 1.0), 0.13, FROTH); pile(g, FX1 + 0.7, 3.4, 1.0, 1.0, A.honey, 1.2);
    })();
    var flRot = stirrer(G.rock, (FX0 + FX1) / 2, 0.7, 4.0, FZ1 - 0.7, 0.75), flB = swarm(G.rock, 60, basic(1, 1, 1, 0.75)), flG = swarm(G.rock, 60, A.honey, OCT), flQ = swarm(G.rock, 26, A.dolo, OCT), flInfo = info(60, function () { return { x: rr(FX0 + 0.4, FX1 - 0.4), k: rnd(), sp: rr(0.22, 0.4), s: rr(0.07, 0.13), a: rr(0, 6) }; });
    // ---- acid kiln with scrubber ----
    var AKX0 = -34.6, AKX1 = -27.2, AKY = 6.4, AKZ = -5.6, akiln;
    (function () {
      var g = G.rock; akiln = drum(g, AKX0, AKX1, AKY, AKZ, 1.45, 0.26, A.shell, A.brick, -0.045); [-2.5, 2.4].forEach(function (x) { tyre(akiln, x, 1.6, 0.4, M.dark); put(g, boxM(0.9, AKY - 1.7, 2.2, M.concrete), -30.9 + x, (AKY - 1.7) / 2, AKZ); });
      put(g, boxM(0.45, 3.5, 3.3, M.grey), AKX0 - 0.22, AKY + 0.3, AKZ); put(g, boxM(0.5, 3.5, 3.3, M.grey), AKX1 + 0.25, AKY - 0.3, AKZ); pipe(g, V(AKX1 + 0.5, AKY, AKZ), V(AKX1 + 1.5, AKY, AKZ), 0.2, M.blue);
      conveyor(g, V(-32.0, 0.9, 1.4), V(AKX0 - 0.4, 9.3, AKZ + 1.2), 0.6, A.honey, { speed: 1.1 }); funnel(g, AKX0 - 0.5, 8.9, AKZ + 0.6, 0.75, 0.25, 0.9, A.steel);
      domed(g, -38.4, -11.2, 1.15, 0.9, 5.4, A.acid); tube(g, [V(-38.4, 5.9, -11.2), V(-38.2, 8.6, -10.2), V(-36.0, 9.4, -7.6), V(-35.1, 8.6, -5.8), V(-34.7, 7.2, AKZ)], 0.12, A.acid, 40);
      // gas goes through a washing tower before the stack
      pipe(g, V(AKX0 - 0.2, AKY + 2.0, AKZ - 0.6), V(AKX0 - 0.2, AKY + 3.2, AKZ - 0.6), 0.3, M.light); pipe(g, V(AKX0 - 0.2, AKY + 3.2, AKZ - 0.6), V(-32.6, AKY + 3.2, -10.8), 0.3, M.light); domed(g, -32.4, -11.2, 1.2, 0.8, 8.8, A.green); [2.6, 4.6, 6.6].forEach(function (y) { hoop(g, -32.4, y, -11.2, 1.24, 0.07, M.light); }); pipe(g, V(-31.2, 8.4, -11.2), V(-29.6, 8.4, -11.6), 0.28, M.light); put(g, cylM(0.34, 0.5, 14.2, M.light, 20), -29.2, 7.1, -11.8); stackBands(g, -29.2, -11.8, 14.2, 0.38);
      tube(g, [V(AKX1 + 0.3, AKY - 1.4, AKZ + 0.2), V(-26.6, 4.9, AKZ + 0.4), V(-26.0, 5.6, -5.0), V(-25.4, 5.0, -4.8)], 0.22, M.grey, 24);
    })();
    bed(akiln, 7.2, 1.16, -0.52, A.flour); var akG = swarm(akiln, 60, A.honey, ICO), akInfo = info(60, function (i) { return { k: i / 60 + rr(0, 0.02), a: rr(-0.5, 0.9), s: rr(0.09, 0.15) }; }), akV = swarm(akiln, 30, basic(0.95, 0.95, 0.9, 0.45)), akFlame = swarm(akiln, 22, FLAME), akGlow = put(akiln, sprite('#ff9a40', 3.4, 0.55), 2.6, 0.1, 0.4), akSmoke = smoke(G.rock, V(-29.2, 14.4, -11.8), { n: 6, life: 7, rise: 5, spread: 0.8, size: 2.2, opacity: 0.16, windX: 0.9 });
    // ---- tailings pond and the covered store for the residue with thorium ----
    (function () {
      var g = G.rock, x0 = -47.9, x1 = -43.0, z0 = 3.0, z1 = 7.0, i; [[x0, x1, z0, z0 + 0.7], [x0, x1, z1 - 0.5, z1], [x0, x0 + 0.7, z0, z1], [x1 - 0.7, x1, z0, z1]].forEach(function (b, k) { layer(g, b[0], b[1], 0, k === 1 ? 0.55 : 0.95, b[2], b[3], A.brown); });
      layer(g, x0 + 0.7, x1 - 0.7, 0, 0.32, z0 + 0.7, z1 - 0.5, A.sand); var w = mesh(new THREE.PlaneGeometry(x1 - x0 - 1.4, z1 - z0 - 1.2), std(0x7f9c8c, 0.15, 0.1), true); w.rotation.x = -PI / 2; put(g, w, (x0 + x1) / 2, 0.42, (z0 + z1) / 2 + 0.1); var c = mesh(new THREE.ConeGeometry(1.5, 0.5, 26), A.sand); c.scale.z = 0.7; put(g, c, x1 - 1.6, 0.42, z0 + 1.5);
      tube(g, [V(FX0, 1.0, 1.6), V(-38.4, 0.5, 4.4), V(-42.0, 0.7, 4.8), V(x1 - 0.3, 1.25, z0 + 1.6), V(x1 - 1.1, 1.2, z0 + 1.6)], 0.13, A.sand, 40);
      var AX = -29.0, AZ = 3.4, r = mesh(new THREE.CylinderGeometry(2.0, 2.0, 3.2, 30, 1, true, -PI / 2, PI), M.concrete); r.material.side = DS; r.rotation.x = -PI / 2; put(g, r, AX, 0, AZ); r = mesh(new THREE.RingGeometry(1.8, 2.12, 30, 1, 0, PI), M.dark); put(g, r, AX, 0, AZ + 1.61); r = mesh(new THREE.CircleGeometry(2.0, 30, 0, PI), std(0x2c3036, 0.95, 0)); put(g, r, AX, 0, AZ - 1.55);
      for (i = 0; i < 7; i++) { var bx = AX - 1.2 + (i < 4 ? i * 0.8 : (i - 4) * 0.8 + 0.4), by = i < 4 ? 0.48 : 1.38, q = put(g, cylM(0.36, 0.36, 0.86, M.yellow, 20), bx, by, AZ + (i < 4 ? 0.9 : 0.7)); [-0.2, 0.2].forEach(function (y) { hoop(g, bx, by + y, q.position.z, 0.37, 0.025, M.dark); }); } sign(g, AX, 2.45, AZ + 1.66, 0.8);
    })();

    /* ======================================================================
       CLAY HILL: salt water goes in at the top, rare earths come out at the foot
       ====================================================================== */
    var HX0 = -49.6, HX1 = -38.4, HZ0 = -10.8, HZ1 = -2.8;
    function hu(x) { return clamp01((x - HX0) / (HX1 - HX0)); }
    function hTop(x) { return 1.6 + 6.2 * (1 - ss(hu(x) * 0.96)) + 0.22 * Math.sin(hu(x) * 9); }
    function hBed(x) { return 0.75 + 2.5 * (1 - ss(hu(x) * 0.96)); }
    (function () {
      var g = G.clay, i, x, z, k;
      function band(lo, hi, mat, dz) { var s = new THREE.Shape(), n = 36, i, x; for (i = 0; i <= n; i++) { x = lerp(HX0, HX1, i / n); if (i) s.lineTo(x, lo(x)); else s.moveTo(x, lo(x)); } for (i = n; i >= 0; i--) { x = lerp(HX0, HX1, i / n); s.lineTo(x, hi(x)); } var m = mesh(new THREE.ExtrudeGeometry(s, { depth: HZ1 - HZ0 - (dz || 0), bevelEnabled: false }), mat); return put(g, m, 0, 0, HZ0); }
      band(function () { return 0; }, hBed, A.granite); band(hBed, function (x) { return hTop(x) - 1.0; }, A.clay); band(function (x) { return hTop(x) - 1.0; }, function (x) { return hTop(x) - 0.22; }, A.soil); band(function (x) { return hTop(x) - 0.22; }, hTop, A.grass, 0.02);
      var sp = swarm(g, 90, std(0x6e6a74, 0.95, 0), ICO), sq = swarm(g, 90, std(0xd9a878, 0.95, 0), ICO); for (i = 0; i < 90; i++) { x = rr(HX0 + 0.1, HX1 - 0.1); dot(sp, i, x, rr(0.1, hBed(x) - 0.1), HZ1, rr(0.05, 0.16), rr(0.04, 0.1), 0.02); x = rr(HX0 + 0.1, HX1 - 0.1); dot(sq, i, x, rr(hBed(x) + 0.1, hTop(x) - 1.1), HZ1, rr(0.05, 0.14), rr(0.03, 0.07), 0.02); }
      for (i = 0; i < 20; i++) { x = rr(HX0 + 0.5, HX1 - 0.6); z = rr(HZ0 + 0.4, HZ1 - 2.2); var y = hTop(x), h = rr(0.6, 1.2); put(g, cylM(0.07, 0.11, h, A.trunk, 8), x, y + h / 2, z); for (k = 0; k < 3; k++) { var f = mesh(new THREE.IcosahedronGeometry(rr(0.36, 0.6), 1), A.leaf); f.scale.y = 0.85; put(g, f, x + rr(-0.3, 0.3), y + h + rr(0, 0.45), z + rr(-0.3, 0.3)); } }
      // injection pipes: the front row is cut, two rows of heads behind
      for (i = 0; i < 6; i++) { x = -48.9 + i * 1.6; var yt = hTop(x), yb = lerp(hBed(x), yt - 1.0, 0.6); put(g, cylM(0.1, 0.1, yt + 0.75 - yb, A.white, 14), x, (yt + 0.75 + yb) / 2, HZ1 + 0.02); [0.12, 0.3, 0.48].forEach(function (d) { hoop(g, x, yb + d, HZ1 + 0.02, 0.105, 0.02, M.blue); }); [-1.5].forEach(function (d) { put(g, cylM(0.1, 0.1, 1.0, A.white, 12), x, yt + 0.4, HZ1 + d); }); }
      tube(g, info(7, function (i) { var x = -49.4 + i * 1.65; return V(x, hTop(x) + 0.78, HZ1 + 0.02); }), 0.09, LYE, 60);
      domed(g, -36.9, -11.0, 1.1, 0.9, 4.6, M.blue); tube(g, [V(-36.9, 5.1, -11.0), V(-38.2, 6.0, -8.8), V(-39.8, 3.9, -5.0), V(-39.7, hTop(-39.7) + 0.78, HZ1 + 0.02)], 0.1, LYE, 40);
      // trench at the foot, a pipe into the pond
      layer(g, HX1, HX1 + 0.12, 0, 1.4, HZ1 - 1.0, HZ1 + 0.1, M.concrete); tube(g, [V(HX1 - 0.2, 0.95, HZ1 - 0.1), V(HX1 + 0.4, 1.35, HZ1 - 0.3), V(HX1 + 0.9, 1.35, HZ1 - 0.4), V(HX1 + 1.1, 1.0, HZ1 - 0.5)], 0.13, RESOL, 24);
    })();
    var hlI = swarm(G.clay, 96, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })), hlInfo = info(96, function (i) { return { x: -48.9 + (i % 6) * 1.6, k: rnd(), sp: rr(0.05, 0.075), o: rr(-0.25, 0.25), s: rr(0.055, 0.085), d: rr(0.1, 0.5) }; }), hlR = swarm(G.clay, 120, A.nd), hrInfo = info(120, function () { var x = rr(HX0 + 0.2, HX1 - 0.3); return { x: x, y: rr(hBed(x) + 0.15, hTop(x) - 1.1), k: rnd(), sp: rr(0.03, 0.06), s: rr(0.05, 0.085) }; }), CA = new THREE.Color(0.1, 0.45, 0.9), CB = new THREE.Color(0.42, 0.12, 0.75), cT = new THREE.Color();
    // ---- collecting pond ----
    var POX0 = -37.2, POX1 = -31.8, POZ0 = -8.0, POZ1 = -1.4;
    (function () { var g = G.clay; layer(g, POX0 - 0.3, POX1 + 0.3, 0, 0.3, POZ0 - 0.3, POZ1 + 0.3, A.sand); [[POX0 - 0.3, POX0, POZ0, POZ1], [POX1, POX1 + 0.3, POZ0, POZ1], [POX0 - 0.3, POX1 + 0.3, POZ0 - 0.4, POZ0], [POX0 - 0.3, POX1 + 0.3, POZ1, POZ1 + 0.3]].forEach(function (b, k) { layer(g, b[0], b[1], 0.3, k === 3 ? 0.75 : 1.05, b[2], b[3], A.liner); }); layer(g, POX0, POX1, 0.3, 0.72, POZ0, POZ1, RESOL); pipe(g, V(POX1 - 0.6, 0.6, POZ0 + 1.2), V(POX1 - 0.6, 2.0, POZ0 + 1.2), 0.12, M.steel); put(g, boxM(0.7, 0.6, 0.7, A.orange), POX1 - 0.6, 2.2, POZ0 + 1.2); tube(g, [V(POX1 - 0.4, 2.0, POZ0 + 1.2), V(-30.9, 3.6, -6.2), V(-30.2, 5.6, -5.4), V(-29.7, 5.2, -5.2)], 0.12, RESOL, 30); })();
    var poW = swarm(G.clay, 26, basic(1, 1, 1, 0.35)), poInfo = info(26, function () { return { x: rr(POX0 + 0.4, POX1 - 0.4), z: rr(POZ0 + 0.4, POZ1 - 0.4), k: rnd() }; });
    // ---- precipitation of the mixed carbonate ----
    var CPX = -29.2, CPZ = -4.7, CPR = 1.6; tank(G.clay, CPX, CPZ, CPR, 0.6, 5.0, 4.4, REPALE, A.inox); fill(G.clay, CPX, CPZ, CPR - 0.14, 0.74, 1.3, A.white);
    var cpRot = stirrer(G.clay, CPX, 1.6, 5.7, CPZ + 0.05, 0.95, A.violet), cpW = swarm(G.clay, 80, A.white, UNIT_BOX), cpInfo = info(80, function () { return { x: rr(-1.35, 1.35), k: rnd(), sp: rr(0.08, 0.17), s: rr(0.05, 0.11), a: rr(0, 6) }; });
    (function () { var g = G.clay; funnel(g, CPX - 1.0, 7.4, CPZ - 1.2, 0.9, 0.3, 1.3, A.white); pipe(g, V(CPX - 1.0, 6.8, CPZ - 1.2), V(CPX - 0.7, 5.1, CPZ - 0.5), 0.15, M.light); put(g, boxM(5.0, 0.14, 1.6, A.trunk), -30.6, 0.07, 3.2); bag(g, -32.2, 0.14, 3.2, 'RE carbonate', '#8a5cd2', 25); bag(g, -30.6, 0.14, 3.2, 'RE carbonate', '#8a5cd2', 25); bag(g, -29.0, 0.14, 3.2, 'RE carbonate', '#8a5cd2', 25); tube(g, [V(CPX + 1.5, 1.4, CPZ + 0.3), V(-27.3, 1.8, CPZ + 0.2), V(-27.0, 4.6, CPZ), V(-26.0, 5.4, CPZ - 0.1), V(-25.4, 5.0, CPZ - 0.1)], 0.13, REPALE, 36); })();
    // ---- a test plot: electric current pulls the ions through the clay, with less salt ----
    var EKX0 = -47.4, EKX1 = -41.6, EKZ0 = 2.6, EKZ1 = 4.8;
    (function () { var g = G.clay, i; layer(g, EKX0 - 0.2, EKX1 + 0.2, 0, 0.35, EKZ0, EKZ1, A.granite); layer(g, EKX0, EKX1, 0.35, 1.6, EKZ0, EKZ1, A.clay); layer(g, EKX0, EKX1, 1.6, 1.8, EKZ0, EKZ1, A.grass); [EKX0 + 0.5, EKX1 - 0.5].forEach(function (x, k) { [0, 1, 2].forEach(function (j) { put(g, cylM(0.09, 0.09, 2.0, k ? A.south : A.north, 14), x, 1.35, EKZ1 - 0.02 - j * 0.9); }); tube(g, [V(x, 2.3, EKZ1), V(x, 2.7, EKZ1 - 0.8), V(x + (k ? -1.4 : 1.4), 2.7, EKZ0 + 0.2), V((EKX0 + EKX1) / 2 + (k ? 0.4 : -0.4), 2.6, EKZ0)], 0.05, k ? A.south : A.north, 24); }); put(g, boxM(1.5, 1.1, 0.7, A.navy), (EKX0 + EKX1) / 2, 2.4, EKZ0); })();
    var ekD = swarm(G.clay, 40, A.nd), ekInfo = info(40, function () { return { y: rr(0.55, 1.5), k: rnd(), sp: rr(0.05, 0.09), s: rr(0.06, 0.095) }; });

    /* ======================================================================
       OLD MAGNETS: motors and hard disks, hydrogen drum, sieve
       ====================================================================== */
    function motor(parent, x, y, z, r, L, mat, ry, rz) {                                                // an old motor with cooling fins
      var g = new THREE.Group(), i, c = cylM(r, r, L, mat, 22); c.rotation.z = PI / 2; g.add(c); for (i = 0; i < 9; i++) { var a = i * PI / 8 - 0.0, b = boxM(L * 0.9, r * 0.24, 0.035, mat); put(g, b, 0, Math.sin(a) * r * 1.08, Math.cos(a) * r * 1.08); b.rotation.x = -a + PI / 2; } c = cylM(r * 0.92, r * 0.92, L * 0.12, M.dark, 22); c.rotation.z = PI / 2; put(g, c, L * 0.52, 0, 0); c = cylM(r * 0.16, r * 0.16, L * 0.4, M.steel, 12); c.rotation.z = PI / 2; put(g, c, L * 0.7, 0, 0); put(g, boxM(L * 0.34, r * 0.4, r * 0.7, M.dark), 0, r * 1.2, 0); g.rotation.set(0, ry || 0, rz || 0); return put(parent, g, x, y, z);
    }
    function disk(parent, x, y, z, s, ry, open) {                                                       // a hard disk; open: the platter and the arm with its magnet show
      var g = new THREE.Group(); put(g, boxM(1.5, 0.22, 1.05, open ? M.light : M.dark), 0, 0.11, 0); if (open) { put(g, cylM(0.44, 0.44, 0.05, A.inox, 30), -0.24, 0.25, 0); put(g, cylM(0.12, 0.12, 0.08, M.dark, 16), -0.24, 0.28, 0); var b = boxM(0.62, 0.04, 0.09, A.gold); put(g, b, 0.2, 0.31, 0.12); b.rotation.y = 0.35; put(g, boxM(0.34, 0.12, 0.36, A.nickel), 0.54, 0.28, 0.24); } else put(g, boxM(1.1, 0.02, 0.7, A.bag), 0, 0.23, 0); g.rotation.y = ry; g.scale.setScalar(s); return put(parent, g, x, y, z);
    }
    (function () {
      var g = G.recycle, i, mt = [A.navy, A.green, M.grey, A.orange]; [[-48.6, 0.75, -9.0, 0.72, 1.7, 0, 0.2], [-46.5, 0.75, -9.2, 0.72, 1.7, 1, -0.15], [-47.5, 2.0, -9.1, 0.66, 1.6, 2, 0.1], [-44.4, 0.7, -8.8, 0.66, 1.5, 3, 0.3], [-48.7, 0.6, -6.6, 0.55, 1.3, 2, 0.1], [-47.0, 0.6, -6.8, 0.56, 1.3, 3, -0.2], [-45.4, 0.55, -6.4, 0.5, 1.2, 0, 0.2], [-48.0, 1.6, -6.7, 0.5, 1.2, 0, 0.0], [-46.3, 1.6, -6.6, 0.5, 1.2, 1, 0.1]].forEach(function (m) { motor(g, m[0], m[1], m[2], m[3], m[4], mt[m[5]], m[6]); });
      // a piece of the ring of a wind generator, with its row of magnets
      var ringS = mesh(new THREE.TorusGeometry(2.5, 0.24, 8, 40, PI * 0.55), A.steel); ringS.rotation.z = PI * 0.225; ringS.scale.z = 2.4; put(g, ringS, -46.4, 1.7, -11.6); for (i = 0; i < 9; i++) { var a = PI * (0.25 + i * 0.0625), b = boxM(0.4, 0.12, 0.95, i % 2 ? A.north : A.south); put(g, b, -46.4 + Math.cos(a) * 2.2, 1.7 + Math.sin(a) * 2.2, -11.5); b.rotation.z = a + PI / 2; }
      for (i = 0; i < 14; i++) disk(g, -48.4 + (i % 4) * 1.55 + rr(-0.1, 0.1), Math.floor(i / 4) * 0.24, -4.0 + rr(-0.12, 0.12), 0.9, rr(-0.2, 0.2), i > 9); disk(g, -47.6, 0, -1.4, 1.5, 0.15, true); disk(g, -45.0, 0, -1.2, 1.5, -0.25, true);
      conveyor(g, V(-43.4, 0.9, -3.0), V(-41.4, 8.4, -5.2), 0.9, M.grey, { speed: 0.9 }); funnel(g, -40.6, 8.2, -5.4, 1.2, 0.6, 1.1, A.green); pipe(g, V(-40.6, 7.8, -5.4), V(-40.2, 6.4, -5.2), 0.45, A.green);
    })();
    // ---- hydrogen drum: only the magnets fall apart ----
    var HDX0 = -40.4, HDX1 = -33.2, HDY = 5.2, HDZ = -4.8, hdS, hdT = new THREE.Group();
    (function () {
      var g = G.recycle, i; hdS = drum(g, HDX0, HDX1, HDY, HDZ, 1.95, 0.12, A.navyD, A.steel, 0); [HDX0, HDX1].forEach(function (x, k) { var c = mesh(new THREE.SphereGeometry(1.95, 28, 14, 0, PI * 2, 0, PI / 2), A.navy); c.rotation.z = k ? -PI / 2 : PI / 2; c.scale.y = 0.42; put(g, c, x, HDY, HDZ); }); [-2.6, 0, 2.6].forEach(function (x) { tyre(hdS, x, 2.02, 0.22, M.dark); }); [-2.4, 2.4].forEach(function (x) { put(g, boxM(0.7, HDY - 1.8, 2.8, M.concrete), -36.8 + x, (HDY - 1.8) / 2, HDZ - 0.1); });
      // the turning basket inside
      put(hdS, hdT, 0, 0.12, 0); for (i = 0; i < 10; i++) { var a = i * PI / 5, b = boxM(6.4, 0.07, 0.07, M.steel); put(hdT, b, 0, Math.sin(a) * 1.45, Math.cos(a) * 1.45); } [-3.1, -1.55, 0, 1.55, 3.1].forEach(function (x) { var r = mesh(new THREE.TorusGeometry(1.45, 0.035, 6, 40), M.steel); r.rotation.y = PI / 2; put(hdT, r, x, 0, 0); });
      // hydrogen bottles and pipe
      for (i = 0; i < 5; i++) { domed(g, -40.0 + i * 0.95, -10.6, 0.38, 0.3, 3.8, A.redP, 16); pipe(g, V(-40.0 + i * 0.95, 3.9, -10.6), V(-40.0 + i * 0.95, 4.4, -10.6), 0.05, M.steel); } gasPipe(g, V(-40.0, 4.4, -10.6), V(-34.6, 4.4, -10.6), 0.12, '#e9f6ff', '#5aa6d8'); tube(g, [V(-34.6, 4.4, -10.6), V(-34.2, 6.6, -9.2), V(-34.4, 8.0, -6.6), V(-34.4, 7.1, -5.2)], 0.11, M.light, 30);
      funnel(g, -36.8, 2.75, HDZ + 0.1, 0.7, 0.3, 0.9, A.navyD); pipe(g, V(-33.4, HDY - 1.5, HDZ), V(-32.2, 4.6, HDZ + 0.3), 0.28, A.navyD);
    })();
    var hdM = swarm(hdT, 20, M.grey, new THREE.CylinderGeometry(1, 1, 1, 16)), hdD = swarm(hdT, 16, M.dark, UNIT_BOX), hdP = swarm(hdS, 110, A.magP, ICO), hdH = swarm(hdS, 40, A.hy), hdInfo = info(110, function (i) { return { x: rr(-3.0, 3.0), a: i * 0.7, k: rnd(), sp: rr(0.25, 0.5), s: rr(0.045, 0.085), z: rr(-0.4, 0.9), r: rr(0.75, 1.25) }; }); bed(hdS, 6.9, 1.8, -1.45, A.magP);
    // ---- sieve: magnet powder falls through, steel and nickel skins stay on top ----
    var SVX0 = -32.6, SVX1 = -28.2, SVZ = -4.4, SVY0 = 4.3, SVY1 = 3.2, sieve = new THREE.Group();
    (function () {
      var g = G.recycle, L = Math.hypot(SVX1 - SVX0, SVY1 - SVY0), a = Math.atan2(SVY1 - SVY0, SVX1 - SVX0), i; put(g, sieve, (SVX0 + SVX1) / 2, (SVY0 + SVY1) / 2, SVZ); sieve.rotation.z = a; [-1.15, 1.15].forEach(function (z) { put(sieve, boxM(L, z > 0 ? 0.26 : 0.6, 0.1, M.blue), 0, z > 0 ? -0.08 : 0.12, z); });
      for (i = 0; i < 22; i++) put(sieve, boxM(0.05, 0.06, 2.3, M.steel), -L / 2 + 0.1 + i * (L - 0.2) / 21, 0, 0); for (i = 0; i < 6; i++) put(sieve, boxM(L, 0.04, 0.04, M.steel), 0, -0.02, -1.0 + i * 0.4); put(sieve, cylM(0.34, 0.34, 0.8, A.orange, 18), 0, -0.55, -1.0);
      [SVX0 + 0.5, SVX1 - 0.5].forEach(function (x, k) { [-1.2, 1.2].forEach(function (z) { var y = (k ? SVY1 : SVY0) - 0.45; beam(g, V(x, 0, SVZ + z), V(x, y - 0.4, SVZ + z), 0.18, M.frame); put(g, cylM(0.13, 0.13, 0.5, M.steel, 10), x, y - 0.15, SVZ + z); }); });
      pile(g, -30.6, SVZ + 0.2, 1.7, 1.55, A.magP, 1.25); pile(g, -27.5, SVZ + 1.3, 0.9, 0.95, A.nickel, 1.0);
      // sorted: copper, aluminium, steel; barrels with cutting sludge
      [[-46.4, A.cop], [-43.4, A.alu], [-40.4, M.steel]].forEach(function (p) { layer(g, p[0] - 1.35, p[0] + 1.35, 0, 0.12, 2.5, 5.1, M.frame); [[-1.35, -1.25], [1.25, 1.35]].forEach(function (b) { layer(g, p[0] + b[0], p[0] + b[1], 0.12, 0.8, 2.5, 5.1, M.frame); }); layer(g, p[0] - 1.35, p[0] + 1.35, 0.12, 0.8, 2.5, 2.6, M.frame); pile(g, p[0], 3.9, 1.05, 1.15, p[1], 1.05); });
      for (i = 0; i < 5; i++) { put(g, cylM(0.5, 0.5, 1.25, A.navy, 22), -33.4 + i * 1.15, 0.63, 3.4 + (i % 2) * 0.5); put(g, cylM(0.43, 0.43, 0.04, A.magP, 22), -33.4 + i * 1.15, 1.27, 3.4 + (i % 2) * 0.5); }
      tube(g, [V(-31.0, 1.3, 3.2), V(-30.6, 2.6, 2.0), V(-28.0, 5.4, -1.0), V(-26.0, 5.8, -4.0), V(-25.5, 5.0, -4.7)], 0.12, A.magP, 40);
    })();
    var svB = swarm(G.recycle, 90, A.magP), svF = swarm(G.recycle, 36, A.nickel, UNIT_BOX), svA = swarm(G.recycle, 24, M.steel, UNIT_BOX), svInfo = info(90, function () { return { k: rnd(), z: rr(-1.0, 1.0), sp: rr(0.3, 0.5), q: rnd(), s: rr(0.045, 0.08), w: rr(0, 3) }; });
    // ---- the short way: a powder line along the crane runway, straight to the jet mill ----
    var SHY = 12.6, SHZ = -7.9, SHP = [V(-29.6, 0.7, -5.6), V(-29.0, 1.0, -7.6), V(-28.6, 4.0, SHZ), V(-28.4, 11.4, SHZ), V(-27.2, SHY, SHZ), V(-10, SHY, SHZ), V(10, SHY, SHZ), V(22.4, SHY, SHZ), V(23.4, 11.6, SHZ), V(23.4, 7.4, -7.0), V(22.8, 6.0, -5.4)], shC = new THREE.CatmullRomCurve3(SHP, false, 'catmullrom', 0.2);
    (function () { var m = mesh(new THREE.TubeGeometry(shC, 160, 0.42, 16), clear(0x4fb4e6, 0.42)); m.castShadow = false; G.short.add(m); for (var i = 0; i < 12; i++) { var p = shC.getPoint(0.17 + i * 0.058); var h = mesh(new THREE.TorusGeometry(0.44, 0.08, 6, 22), A.navy); h.rotation.y = PI / 2; put(G.short, h, p.x, p.y, p.z); } })();
    var shD = swarm(G.short, 150, A.magP, ICO), shInfo = info(150, function (i) { return { k: i / 150 + rr(0, 0.006), y: rr(-0.2, 0.2), z: rr(-0.05, 0.25), s: rr(0.09, 0.16) }; });

    /* ======================================================================
       ALL ROUTES: cleaning, separation, oxide, electrolysis
       ====================================================================== */
    var PUX = [-24.7, -21.3], PUZ = -4.7, PUR = 1.45, puStir = [];
    PUX.forEach(function (x, i) { tank(G.chem, x, PUZ, PUR, 0.6, 4.7, 4.1, i ? REPALE : RAW, A.inox); puStir.push(stirrer(G.chem, x, 1.4, 5.3, PUZ + 0.04, 0.9, A.navy)); });
    var puSedM = std(0x7a4220, 0.95, 0, { side: DS }), puSed = [fill(G.chem, PUX[0], PUZ, PUR - 0.14, 0.74, 1.35, puSedM), fill(G.chem, PUX[1], PUZ, PUR - 0.14, 0.74, 1.05, A.white)];
    (function () {
      var g = G.chem, i; pipe(g, V(PUX[0] + 1.35, 4.3, PUZ - 0.5), V(PUX[1] - 1.35, 4.1, PUZ - 0.5), 0.12, REPALE); domed(g, -21.4, -11.0, 1.0, 0.8, 6.6, A.white); tube(g, [V(-21.4, 7.0, -11.0), V(-21.8, 7.6, -9.4), V(-22.4, 6.6, -6.4), V(-22.0, 4.8, PUZ - 0.4)], 0.09, A.white, 30);
      // filter press on its platform, brown cake falls into a skip behind the tanks
      layer(g, -26.2, -22.6, 5.2, 5.35, -9.6, -7.4, M.grey); [[-26, -9.4], [-22.8, -9.4], [-26, -7.6], [-22.8, -7.6]].forEach(function (p) { beam(g, V(p[0], 0, p[1]), V(p[0], 5.2, p[1]), 0.18, M.frame); }); for (i = 0; i < 12; i++) put(g, boxM(0.12, 1.5, 1.5, i % 2 ? A.white : A.green), -25.6 + i * 0.22, 6.2, -8.5); [-26.0, -22.8].forEach(function (x) { put(g, boxM(0.3, 1.8, 1.7, A.navy), x, 6.25, -8.5); });
      tube(g, [V(PUX[1] + 1.2, 1.4, PUZ + 0.8), V(-19.6, 1.3, -2.6), V(-20.4, 1.2, 0.2), V(-24.4, 1.4, 1.2), V(-25.6, 1.6, 1.8)], 0.13, RESOL, 40);
    })();
    var puF = swarm(G.chem, 60, A.mud, ICO), puW = swarm(G.chem, 50, A.white, ICO), puM = swarm(G.chem, 40, A.magP, ICO), puInfo = info(60, function () { return { x: rr(-1.25, 1.25), k: rnd(), sp: rr(0.06, 0.13), s: rr(0.06, 0.13), a: rr(0, 6) }; });
    // ---- mixer-settlers: oil on top, water below ----
    var SX0 = [-26.4, -22.15, -17.9, -13.65], SXW = 4.0, SXZ0 = 1.7, SXZ1 = 4.2, sxStir = [], SXC = [RESOL, std(0x9d70de, 0.2, 0.05, { side: DS }), std(0xb48ce8, 0.2, 0.05, { side: DS }), std(0xe3a0d6, 0.2, 0.05, { side: DS })], SXO = [OILR, OILR, OIL, OIL];
    SX0.forEach(function (x, i) {
      var g = G.chem; layer(g, x - 0.1, x + SXW + 0.1, 0, 0.35, SXZ0 - 0.1, SXZ1 + 0.1, M.concrete); tray(g, x, x + SXW, 0.35, 2.0, SXZ0, SXZ1, 0.1, A.steel); layer(g, x + 1.1, x + 1.2, 0.45, 1.75, SXZ0 + 0.1, SXZ1, A.steel);
      layer(g, x + 1.2, x + SXW - 0.1, 0.45, 1.05, SXZ0 + 0.1, SXZ1 - 0.01, SXC[i]); layer(g, x + 1.2, x + SXW - 0.1, 1.05, 1.65, SXZ0 + 0.1, SXZ1 - 0.01, SXO[i]); layer(g, x + 0.1, x + 1.1, 0.45, 1.6, SXZ0 + 0.1, SXZ1 - 0.45, SXC[i]);
      sxStir.push(stirrer(g, x + 0.6, 0.7, 2.3, SXZ1 - 0.35, 0.36, [A.orange, A.navy][i % 2])); if (i < 3) tube(g, [V(x + SXW - 0.3, 1.5, SXZ0), V(x + SXW, 2.5, SXZ0 - 0.4), V(x + SXW + 0.5, 2.4, SXZ0 - 0.2), V(x + SXW + 0.75, 1.7, SXZ0 + 0.4)], 0.09, OILR, 20);
      // a second row behind, smaller and closed: the row goes on and on
    });
    (function () { var g = G.chem, i, x; for (i = 0; i < 12; i++) { x = -26.2 + i * 1.42; put(g, boxM(1.3, 1.25, 1.5, i % 2 ? M.light : A.steel), x + 0.6, 0.7, 0.1); put(g, boxM(0.4, 0.36, 0.4, i % 2 ? A.navy : A.orange), x + 0.35, 1.55, 0.1); } })();
    var sxE = swarm(G.chem, 72, OILR), sxD = swarm(G.chem, 48, A.dy), sxN = swarm(G.chem, 72, A.nd), sxInfo = info(72, function (i) { return { c: i % 4, x: rr(0.18, 1.02), y: rr(0.55, 1.5), k: rnd(), sp: rr(0.5, 1.1), s: rr(0.05, 0.095), u: rr(1.35, 3.75), v: rr(0.52, 0.98) }; });
    // ---- oxalate tank, belt filter and oxide kiln ----
    var OTX = -17.4, OTZ = -4.7, OTR = 1.25; tank(G.chem, OTX, OTZ, OTR, 0.6, 4.6, 4.0, PINKL, A.inox); fill(G.chem, OTX, OTZ, OTR - 0.14, 0.74, 1.2, A.pink);
    var otRot = stirrer(G.chem, OTX, 1.5, 5.2, OTZ + 0.04, 0.75, A.violet), otP = swarm(G.chem, 80, A.pink, UNIT_BOX), otInfo = info(80, function () { return { x: rr(-1.05, 1.05), k: rnd(), sp: rr(0.09, 0.18), s: rr(0.05, 0.11), a: rr(0, 6) }; });
    var OKX0 = -15.6, OKX1 = -10.8, OKZ0 = -6.2, OKZ1 = -3.6, okS = [], CPK = new THREE.Color(0.86, 0.3, 0.55), CVI = new THREE.Color(0.55, 0.42, 0.86);
    (function () {
      var g = G.chem, i, x; domed(g, -17.4, -11.0, 1.1, 0.8, 5.4, A.felt); tube(g, [V(-17.4, 5.9, -11.0), V(-17.2, 7.2, -9.0), V(-17.6, 6.6, -6.4), V(-17.8, 4.7, OTZ - 0.3)], 0.1, A.white, 30);
      layer(g, OKX0, OKX1, 1.6, 2.1, OKZ0, OKZ1, A.brickL); layer(g, OKX0, OKX1, 2.1, 4.1, OKZ0, OKZ0 + 0.35, A.brickL); layer(g, OKX0, OKX1, 4.1, 4.55, OKZ0, OKZ1, A.brickL); layer(g, OKX0 + 0.05, OKX1 - 0.05, 2.12, 4.08, OKZ0 + 0.35, OKZ0 + 0.38, both(hot(0.42, 0xe07a34))); layer(g, OKX0, OKX1, 4.55, 4.75, OKZ0, OKZ1 - 0.02, A.navy); layer(g, OKX0, OKX1, 1.4, 1.6, OKZ0, OKZ1 - 0.02, A.navy);
      for (x = OKX0 + 0.4; x < OKX1; x += 2.0) [OKZ0 + 0.3, OKZ1 - 0.3].forEach(function (z) { beam(g, V(x, 0, z), V(x, 1.4, z), 0.2, M.frame); }); for (i = 0; i < 6; i++) { var h = cylM(0.06, 0.06, 2.0, HEATER, 10); h.rotation.x = PI / 2; put(g, h, OKX0 + 0.6 + i * 0.72, 3.85, -4.9); }
      layer(g, OKX0 - 1.0, OKX0, 1.95, 2.1, -5.6, -3.9, M.frame); layer(g, OKX1, OKX1 + 0.55, 1.95, 2.1, -5.6, -3.9, M.frame); pipe(g, V(-13.2, 4.75, -5.2), V(-13.2, 7.0, -5.2), 0.24, M.light); pipe(g, V(-13.2, 7.0, -5.2), V(-13.2, 7.0, -11.2), 0.24, M.light); put(g, cylM(0.28, 0.4, 11.8, M.light, 18), -13.2, 5.9, -11.6); stackBands(g, -13.2, -11.6, 11.8, 0.32);
      for (i = 0; i < 7; i++) { var s = new THREE.Group(), m; put(s, boxM(0.72, 0.1, 1.0, A.ceramic), 0, 0.05, 0); [-0.33, 0.33].forEach(function (d) { put(s, boxM(0.08, 0.34, 1.0, A.ceramic), d, 0.2, 0); }); put(s, boxM(0.7, 0.2, 0.08, A.ceramic), 0, 0.15, 0.46); m = boxM(0.6, 0.26, 0.86, std(0xffffff, 0.9, 0)); put(s, m, 0, 0.24, 0); s.userData.m = m.material; okS.push(put(g, s, OKX0, 2.12, -4.35)); }
      // heaps of oxide and bars of metal in front
      layer(g, -9.2, -5.0, 0, 0.14, 2.0, 4.4, A.trunk); pile(g, -8.1, 3.3, 0.95, 1.0, A.ndP, 1.0).position.y = 0.14; for (i = 0; i < 9; i++) { var b = boxM(1.25, 0.24, 0.36, A.nickel); put(g, b, -5.9, 0.27 + Math.floor(i / 3) * 0.25, 2.7 + (i % 3) * 0.44); b.rotation.y = 0.04 * (i % 2 ? 1 : -1); }
    })();
    var okG = swarm(G.chem, 24, basic(0.9, 0.9, 0.95, 0.4)), okInfo = info(24, function () { return { x: rr(OKX0 + 0.6, OKX1 - 1.2), k: rnd(), sp: rr(0.4, 0.7) }; });
    // ---- electrolysis cell: oxide dissolves in molten fluoride, metal drips from the tungsten rod ----
    var ECX = -7.6, ECZ = -4.8, ECR = 2.25, ecRod, METND = both(hot(1.25, 0xffa070));
    (function () {
      var g = G.chem, i; put(g, cylM(ECR + 0.4, ECR + 0.4, 0.5, M.concrete, 40), ECX, 0.25, ECZ);
      cut(g, ECX, ECZ, [[0, 0.5], [ECR, 0.5], [ECR, 4.4], [ECR - 0.12, 4.4], [ECR - 0.12, 0.65], [0, 0.65]], A.shell); cut(g, ECX, ECZ, [[0, 0.65], [ECR - 0.12, 0.65], [ECR - 0.12, 4.3], [1.72, 4.3], [1.72, 1.15], [0, 1.15]], A.brickL); cut(g, ECX, ECZ, [[0, 1.15], [1.72, 1.15], [1.72, 4.3], [1.56, 4.3], [1.56, 1.32], [0, 1.32]], A.graph);
      fill(g, ECX, ECZ, 1.55, 1.32, 3.75, MSALT, MSALTTOP); cut(g, ECX, ECZ + 0.05, [[0, 1.34], [0.66, 1.34], [0.76, 2.0], [0.66, 2.0], [0.58, 1.44], [0, 1.44]], M.dark); fill(g, ECX, ECZ + 0.06, 0.6, 1.44, 1.76, METND);
      [-1, 1].forEach(function (s) { var b = boxM(0.34, 3.5, 1.15, A.graph); put(g, b, ECX + s * 1.12, 3.75, ECZ - 0.35); put(g, boxM(0.5, 0.24, 1.3, A.cop), ECX + s * 1.12, 5.5, ECZ - 0.35); }); ecRod = put(g, cylM(0.15, 0.15, 4.0, M.steel, 18), ECX, 4.3, ECZ + 0.02); put(g, boxM(0.5, 0.26, 0.5, A.cop), ECX, 6.2, ECZ);
      layer(g, ECX - 2.4, ECX - 0.7, 5.6, 5.8, -5.8, -5.4, A.cop); layer(g, ECX + 0.7, ECX + 2.4, 5.6, 5.8, -5.8, -5.4, A.cop); layer(g, ECX - 0.15, ECX + 0.15, 6.3, 6.5, -8.4, ECZ, A.cop); tube(g, [V(ECX - 2.3, 5.7, -5.6), V(ECX - 2.6, 5.8, -7.0), V(ECX - 2.0, 5.0, -8.8)], 0.12, A.cop, 20); tube(g, [V(ECX + 2.3, 5.7, -5.6), V(ECX + 2.6, 5.8, -7.0), V(ECX + 1.6, 5.0, -8.8)], 0.12, A.cop, 20); layer(g, ECX - 2.2, ECX + 2.0, 0, 5.0, -11.0, -8.8, M.grey); sign2(g, ECX - 0.1, 2.9, -8.78, 1.0);
      // oxide feeder and the hood for the gas
      funnel(g, ECX + 1.9, 7.6, ECZ - 0.3, 0.6, 0.16, 1.0, A.ndP); beam(g, V(ECX + 1.9, 0, ECZ - 2.2), V(ECX + 1.9, 7.9, ECZ - 2.2), 0.14, M.frame); pipe(g, V(ECX + 1.9, 7.1, ECZ - 0.3), V(ECX + 0.62, 4.5, ECZ + 0.2), 0.08, M.light); var h = mesh(new THREE.CylinderGeometry(0.5, 2.2, 1.2, 4, 1, true, 0), M.light); h.material.side = DS; h.rotation.y = PI / 4; h.scale.z = 0.7; put(g, h, ECX, 8.6, ECZ - 0.8); pipe(g, V(ECX, 9.2, ECZ - 0.8), V(ECX, 10.2, ECZ - 0.8), 0.4, M.light); pipe(g, V(ECX, 10.2, ECZ - 0.8), V(ECX - 1.0, 10.2, -11.6), 0.4, M.light);
    })();
    function sign2(parent, x, y, z, s) { var m = std(0xffffff, 0.8, 0, { map: tex(makeCanvas(128, 128, function (c) { c.fillStyle = '#8b939c'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#f7c51e'; c.beginPath(); c.moveTo(64, 10); c.lineTo(120, 112); c.lineTo(8, 112); c.fill(); c.strokeStyle = '#1c1c20'; c.lineWidth = 5; c.stroke(); c.fillStyle = '#1c1c20'; c.beginPath(); c.moveTo(72, 34); c.lineTo(46, 74); c.lineTo(62, 74); c.lineTo(54, 102); c.lineTo(82, 62); c.lineTo(66, 62); c.closePath(); c.fill(); })) }); return put(parent, mesh(new THREE.PlaneGeometry(s, s), m), x, y, z); }
    var ecN = swarm(G.chem, 44, basic(1.25, 0.6, 2.1)), ecB = swarm(G.chem, 50, basic(1.5, 1.35, 1.1, 0.7)), ecD = swarm(G.chem, 10, basic(2.6, 1.7, 1.2)), ecO = swarm(G.chem, 20, A.ndP), ecGlow = put(G.chem, sprite('#ff9a50', 4.4, 0.34), ECX, 3.2, ECZ + 0.5), ecInfo = info(50, function (i) { return { s: i % 2 ? 1 : -1, y: rr(1.9, 3.5), k: rnd(), sp: rr(0.18, 0.34), r: rr(0.05, 0.09), o: rr(-0.1, 0.1) }; });

    /* ======================================================================
       BOTH MAGNET ROUTES: vacuum furnace for the metals the cell can't make
       ====================================================================== */
    var RTX = 8.7, RTZ = -4.8, RTG = { sinter: new THREE.Group(), bonded: new THREE.Group() }; G.sinter.add(RTG.sinter); G.bonded.add(RTG.bonded);
    (function () {
      var g = G.both, i; put(g, cylM(1.9, 1.9, 0.5, M.concrete, 36), RTX, 0.25, RTZ); cut(g, RTX, RTZ, [[0, 0.5], [1.6, 0.5], [1.6, 6.0], [1.2, 6.7], [0, 6.9], [0, 6.77], [1.12, 6.58], [1.47, 5.95], [1.47, 0.63], [0, 0.63]], A.shell); cut(g, RTX, RTZ, [[0, 0.63], [1.46, 0.63], [1.46, 4.3], [1.12, 4.3], [1.12, 1.0], [0, 1.0]], A.felt); [2.0, 4.0, 5.6].forEach(function (y) { hoopBack(g, RTX, y, RTZ, 1.65, 0.07); });
      cut(g, RTX, RTZ, [[0, 1.25], [0.86, 1.25], [0.94, 3.7], [0.82, 3.7], [0.74, 1.4], [0, 1.4]], A.steel); [-1, 1].forEach(function (s) { for (i = 0; i < 5; i++) put(g, cylM(0.05, 0.05, 0.3, HEATER, 8), RTX + s * 1.03, 1.5 + i * 0.55, RTZ + 0.02); });
      pipe(g, V(RTX + 1.5, 5.4, RTZ - 0.5), V(RTX + 1.5, 5.4, -8.6), 0.26, M.light); put(g, cylM(0.75, 0.75, 1.6, A.navy, 26), RTX + 1.5, 4.6, -9.4); put(g, boxM(2.0, 1.4, 1.4, M.grey), RTX + 1.3, 0.7, -9.6); pipe(g, V(RTX + 1.5, 3.9, -9.4), V(RTX + 1.5, 1.3, -9.4), 0.2, M.light);
      g = RTG.sinter; fill(g, RTX, RTZ, 0.76, 1.4, 1.95, METND); fill(g, RTX, RTZ, 0.79, 1.95, 3.1, both(hot(0.6, 0xf3c9a0)));
      g = RTG.bonded; fill(g, RTX, RTZ, 0.77, 1.4, 2.7, both(hot(0.5, 0xe07a4a))); cut(g, RTX, RTZ, [[0, 6.1], [0.95, 6.0], [0.95, 6.12], [0, 6.22]], A.cop);
    })();
    var rtD = swarm(RTG.sinter, 30, basic(2.6, 1.8, 0.7)), rtV = swarm(RTG.bonded, 46, basic(1.5, 0.8, 0.55, 0.65)), rtC = swarm(RTG.bonded, 46, A.inox, OCT), rtGlow = put(G.both, sprite('#ffb070', 3.0, 0.5), RTX, 2.6, RTZ + 0.5), rtInfo = info(46, function () { return { x: rr(-0.65, 0.65), k: rnd(), sp: rr(0.14, 0.26), s: rr(0.05, 0.09), a: rr(-0.9, 0.9), z: rr(-0.3, 0.1) }; });

    // a vacuum chamber, open to the front, with an induction crucible that pours
    function chamber(g, x0, x1, y1, col) { layer(g, x0 - 0.2, x1 + 0.2, 0, 0.35, -6.9, -2.9, M.concrete); layer(g, x0, x1, 0.35, y1, -6.8, -6.65, col); layer(g, x0, x0 + 0.15, 0.35, y1, -6.65, -3.0, col); layer(g, x1 - 0.15, x1, 0.35, y1, -6.65, -3.0, col); layer(g, x0, x1, y1, y1 + 0.15, -6.8, -3.0, col); layer(g, x0, x1, 0.35, 0.5, -6.8, -3.0, A.steel); [0.25, 0.75].forEach(function (f) { var r = mesh(new THREE.TorusGeometry(0.42, 0.08, 8, 26), M.light); put(g, r, lerp(x0, x1, f), y1 - 1.1, -6.6); r = mesh(new THREE.CircleGeometry(0.4, 26), std(0x9fc9e2, 0.1, 0.2)); put(g, r, lerp(x0, x1, f), y1 - 1.1, -6.62); }); }
    /* ======================================================================
       SINTERED MAGNETS
       ====================================================================== */
    var SCX0 = 11.2, SCX1 = 17.7, SDX = 14.9, SDY = 3.35, SDZ = -4.7, SDR = 1.15, scDrum = new THREE.Group();
    (function () {
      var g = G.sinter, i, T = -0.42, cr = new THREE.Group(); chamber(g, SCX0, SCX1, 8.3, A.navyD);
      put(g, cr, 12.75, 5.55, SDZ); cr.rotation.z = T; cut(cr, 0, 0, [[0, -0.95], [0.98, -0.95], [1.02, 1.05], [0.8, 1.05], [0.74, -0.72], [0, -0.72]], A.brickL); for (i = 0; i < 6; i++) { var h = mesh(new THREE.TorusGeometry(1.12, 0.075, 8, 30, PI), A.cu); h.rotation.x = -PI / 2; put(cr, h, 0, -0.75 + i * 0.3, 0); [-1, 1].forEach(function (s) { put(cr, mesh(new THREE.SphereGeometry(0.085, 10, 8), A.cu), s * 1.12, -0.75 + i * 0.3, 0.03); }); }
      // melt with a level top inside the tilted crucible
      var c = Math.cos(T), sn = Math.sin(T), P = function (x, y) { return [12.75 + x * c - y * sn, 5.55 + x * sn + y * c]; }, a = P(-0.75, -0.72), b = P(0.75, -0.72), lip = P(0.8, 1.02), lv = lip[1] - 0.02, sh = new THREE.Shape(), k = (lv - a[1]) / (P(-0.8, 1.05)[1] - a[1]); sh.moveTo(a[0], a[1]); sh.lineTo(b[0], b[1]); sh.lineTo(lip[0], lv); sh.lineTo(lerp(a[0], P(-0.8, 1.05)[0], k), lv); sh.closePath(); var m = mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.7, bevelEnabled: false }), IRON); put(g, m, 0, 0, SDZ - 0.62);
      beam(g, V(12.1, 0.5, -6.0), V(12.5, 5.0, -6.0), 0.24, M.frame); pipe(g, V(12.75, 5.55, -6.6), V(12.75, 5.55, -5.7), 0.16, M.dark);
      // tundish and drum
      tray(g, 13.55, 14.75, 4.45, 5.05, SDZ - 0.7, SDZ + 0.6, 0.1, A.brickL); layer(g, 13.65, 14.65, 4.55, 4.86, SDZ - 0.6, SDZ + 0.56, IRON); layer(g, 14.7, 14.86, 4.42, 4.56, SDZ - 0.6, SDZ + 0.5, IRON);
      put(g, scDrum, SDX + 0.15, SDY, SDZ); var d = cylM(SDR, SDR, 1.5, A.cop, 44); d.rotation.x = PI / 2; scDrum.add(d); d = cylM(0.9, 0.9, 1.54, std(0xa8532c, 0.5, 0.5), 36); d.rotation.x = PI / 2; scDrum.add(d); for (i = 0; i < 6; i++) { var q = boxM(1.7, 0.12, 1.56, A.cop); scDrum.add(q); q.rotation.z = i * PI / 6; } d = cylM(0.2, 0.2, 1.9, M.steel, 16); d.rotation.x = PI / 2; scDrum.add(d); [-1, 1].forEach(function (s) { beam(g, V(SDX + 0.15 + s * 0.8, 0.5, SDZ - 1.0), V(SDX + 0.15, SDY, SDZ - 1.0), 0.2, M.frame); });
      tray(g, 15.6, 17.45, 0.5, 1.7, SDZ - 1.0, SDZ + 0.9, 0.09, A.steel); pile(g, 16.5, SDZ - 0.05, 0.8, 0.8, A.mag, 1.0).position.y = 0.6;
    })();
    var scS = makeStream(G.sinter, 0.1, IRON_STREAM, '#ffb060'), scF = swarm(G.sinter, 60, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, metalness: 0.35 }), UNIT_BOX), scInfo = info(60, function (i) { return { k: i / 60 + rr(0, 0.01), z: rr(-0.5, 0.45), a: rr(0, 6), w: rr(2, 5), l: rr(0.12, 0.26), o: rr(-0.3, 0.3) }; }), scGlow = put(G.sinter, sprite('#ff9a40', 3.4, 0.4), 13.7, 5.4, SDZ + 0.7), CH = new THREE.Color(1.5, 0.3, 0.04), CM = new THREE.Color(0.22, 0.24, 0.28);
    // ---- hydrogen vessel: flakes swell and crumble ----
    var HVX = 19.7, HVZ = -4.7, HVR = 1.15;
    (function () {
      var g = G.sinter, i; cut(g, HVX, HVZ, [[0, 1.5], [0.35, 1.5], [HVR, 2.5], [HVR, 5.7], [0.7, 6.3], [0, 6.45], [0, 6.33], [0.65, 6.2], [HVR - 0.1, 5.65], [HVR - 0.1, 2.54], [0.3, 1.62], [0, 1.62]], A.navyD, A.steel); legs(g, HVX, HVZ, 1.2, 2.8, M.frame, 0.18); [3.0, 5.2].forEach(function (y) { hoopBack(g, HVX, y, HVZ, HVR + 0.04, 0.06); }); pipe(g, V(HVX, 1.5, HVZ), V(HVX, 0.7, HVZ), 0.2, M.steel); pile(g, HVX, HVZ, 0.65, 0.6, A.magP, 1.0);
      for (i = 0; i < 3; i++) domed(g, HVX - 0.9 + i * 0.9, -10.4, 0.36, 0.3, 3.8, A.redP, 16); tube(g, [V(HVX, 4.2, -10.4), V(HVX + 0.2, 7.0, -9.0), V(HVX + 0.1, 7.5, -6.6), V(HVX, 6.4, HVZ - 0.2)], 0.1, M.light, 30); tube(g, [V(HVX + 0.2, 0.9, HVZ + 0.2), V(20.9, 0.8, HVZ + 0.4), V(21.3, 2.2, HVZ + 0.3), V(21.7, 3.4, HVZ + 0.1)], 0.12, A.magP, 24);
    })();
    var hvF = swarm(G.sinter, 80, A.mag, UNIT_BOX), hvH = swarm(G.sinter, 34, A.hy), hvInfo = info(80, function (i) { return { x: rr(-0.95, 0.95), y: rr(2.5, 5.0), z: rr(-0.25, 0.12), a: rr(0, 6), b: rr(0, 6), k: rnd(), s: rr(0.12, 0.24) }; });
    // ---- jet mill with its classifier wheel, and the cyclone ----
    var JMX = 22.7, JMZ = -4.7, JMR = 1.05, jmW = new THREE.Group(), CYX = 24.9, CYZ = -5.0;
    (function () {
      var g = G.sinter, i; cut(g, JMX, JMZ, [[0, 1.5], [0.5, 1.5], [JMR, 2.4], [JMR, 5.4], [0, 5.55], [0, 5.42], [JMR - 0.1, 5.3], [JMR - 0.1, 2.44], [0.45, 1.62], [0, 1.62]], A.shell, A.steel); legs(g, JMX, JMZ, 1.1, 2.6, M.frame, 0.18); [-1, 1].forEach(function (s) { var c = mesh(new THREE.CylinderGeometry(0.05, 0.16, 0.5, 14), M.blue); c.rotation.z = s * PI / 2; put(g, c, JMX + s * 0.78, 2.55, JMZ + 0.05); pipe(g, V(JMX + s * 1.0, 2.55, JMZ + 0.05), V(JMX + s * 1.35, 2.55, JMZ - 0.3), 0.09, M.blue); }); pipe(g, V(JMX - 1.35, 2.55, JMZ - 0.3), V(JMX - 1.35, 2.55, -8.4), 0.09, M.blue); pipe(g, V(JMX + 1.35, 2.55, JMZ - 0.3), V(JMX + 1.35, 2.55, -8.4), 0.09, M.blue); domed(g, JMX + 0.1, -10.2, 1.1, 0.8, 5.6, M.blue);
      put(g, jmW, JMX, 4.75, JMZ + 0.05); for (i = 0; i < 14; i++) { var b = boxM(0.04, 0.5, 0.2, A.gold), a = i * PI / 7; put(jmW, b, Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4); b.rotation.y = -a; } [-0.27, 0.27].forEach(function (y) { put(jmW, cylM(0.48, 0.48, 0.05, M.steel, 26), 0, y, 0); }); put(g, boxM(0.6, 0.7, 0.6, A.orange), JMX, 6.0, JMZ);
      tube(g, [V(JMX + 0.4, 5.4, JMZ - 0.3), V(JMX + 0.7, 6.8, JMZ - 0.4), V(JMX + 1.6, 6.9, JMZ - 0.4), V(CYX - 0.4, 5.9, CYZ), V(CYX - 0.35, 5.3, CYZ)], 0.18, A.steel, 30); cut(g, CYX, CYZ, [[0.12, 2.2], [0.2, 2.2], [0.72, 4.2], [0.72, 5.6], [0.2, 5.6], [0.2, 5.5], [0.62, 5.5], [0.62, 4.22], [0.12, 2.3]], A.steel); cut(g, CYX, CYZ, [[0.2, 4.7], [0.26, 4.7], [0.26, 6.6], [0.2, 6.6]], M.dark); tube(g, [V(CYX, 6.6, CYZ), V(CYX, 7.4, CYZ), V(CYX - 0.6, 7.6, -7.4), V(JMX + 0.1, 6.6, -9.8)], 0.16, M.light, 24); domed(g, CYX, CYZ, 0.5, 0.7, 1.9, A.inox, 22); legs(g, CYX, CYZ, 0.85, 4.4, M.frame, 0.12);
    })();
    var jmP = swarm(G.sinter, 110, A.magP, ICO), jmQ = swarm(G.sinter, 44, A.magP), jmN = swarm(G.sinter, 24, basic(0.9, 1.3, 1.8, 0.8)), jmInfo = info(110, function () { return { k: rnd(), sp: rr(0.4, 0.8), a: rr(0, 6), s: rr(0.035, 0.08), d: rnd() < 0.5 ? -1 : 1 }; });
    // ---- press: the field turns the grains, then the punch squeezes ----
    var PRX = 29.0, PRZ = -4.6, prU = new THREE.Group(), prL = new THREE.Group(), prBlk, prCoil = [];
    (function () {
      var g = G.sinter, i; layer(g, PRX - 2.7, PRX + 2.7, 0, 0.5, -6.4, -2.8, M.concrete); [[-2.3, -6.0], [2.3, -6.0]].forEach(function (p) { beam(g, V(PRX + p[0], 0.5, p[1]), V(PRX + p[0], 8.3, p[1]), 0.5, A.green); }); layer(g, PRX - 2.7, PRX + 2.7, 8.1, 8.9, -6.4, -3.9, A.green); layer(g, PRX - 2.6, PRX + 2.6, 0.5, 1.2, -6.2, -3.4, A.green);
      put(g, cylM(0.62, 0.62, 1.3, M.steel, 26), PRX, 7.6, PRZ - 0.4); put(g, prU, PRX, 0, PRZ); put(prU, cylM(0.3, 0.3, 3.4, A.inox, 22), 0, 6.4, -0.4); put(prU, boxM(1.7, 0.5, 1.4, A.navy), 0, 4.85, -0.2); put(prU, boxM(1.04, 1.1, 0.9, M.steel), 0, 4.1, -0.1);
      put(g, prL, PRX, 0, PRZ); put(prL, boxM(1.04, 1.3, 0.9, M.steel), 0, 1.75, -0.1); layer(g, PRX - 1.0, PRX - 0.54, 1.9, 3.5, PRZ - 0.7, PRZ + 0.36, M.dark); layer(g, PRX + 0.54, PRX + 1.0, 1.9, 3.5, PRZ - 0.7, PRZ + 0.36, M.dark); layer(g, PRX - 0.6, PRX + 0.6, 1.9, 3.5, PRZ - 0.72, PRZ - 0.56, M.dark);
      [-1, 1].forEach(function (s) { var c = new THREE.Group(), k; for (k = 0; k < 4; k++) { var t = mesh(new THREE.TorusGeometry(0.72 + (k % 2) * 0.24, 0.13, 10, 34), std(0xd98255, 0.35, 0.6)); t.rotation.y = PI / 2; put(c, t, (k < 2 ? 0 : 0.27) * s, 0, 0); prCoil.push(t.material); } put(c, (function () { var y = cylM(0.55, 0.55, 0.9, M.grey, 26); y.rotation.z = PI / 2; return y; })(), 0.1 * s, 0, 0); put(g, c, PRX + s * 1.42, 2.7, PRZ - 0.1); layer(g, Math.min(PRX + s * 1.9, PRX + s * 2.25), Math.max(PRX + s * 1.9, PRX + s * 2.25), 1.2, 3.6, PRZ - 0.7, PRZ + 0.4, M.grey); });
      // glass box with nitrogen
      var gl = boxM(5.2, 4.2, 2.6, clear(0xbfe3f2, 0.13)); gl.castShadow = false; put(g, gl, PRX, 3.35, PRZ + 0.3); [[-2.6, 1.6], [2.6, 1.6]].forEach(function (p) { beam(g, V(PRX + p[0], 1.2, PRZ + p[1]), V(PRX + p[0], 5.45, PRZ + p[1]), 0.1, M.light); }); beam(g, V(PRX - 2.6, 5.45, PRZ + 1.6), V(PRX + 2.6, 5.45, PRZ + 1.6), 0.1, M.light); beam(g, V(PRX - 2.6, 1.25, PRZ + 1.6), V(PRX + 2.6, 1.25, PRZ + 1.6), 0.1, M.light);
      // hopper with powder, and pressed blocks on a table
      funnel(g, PRX - 1.7, 6.6, PRZ + 0.6, 0.62, 0.2, 0.9, A.steel); pipe(g, V(PRX - 1.7, 6.2, PRZ + 0.6), V(PRX - 0.95, 3.7, PRZ + 0.1), 0.09, A.steel); prBlk = put(g, boxM(1.0, 0.62, 0.8, A.magP), PRX, 3.0, PRZ - 0.05); layer(g, PRX + 1.4, PRX + 2.4, 1.2, 1.3, PRZ + 0.6, PRZ + 1.4, M.steel);
    })();
    var prN = swarm(G.sinter, 84, A.nickel, UNIT_BOX), prInfo = info(84, function (i) { return { x: -0.44 + (i % 12) * 0.08 + rr(-0.02, 0.02), y: Math.floor(i / 12) / 6, a: rr(-1.5, 1.5), z: rr(-0.04, 0.02) }; }), prGlow = put(G.sinter, sprite('#ffd08a', 5.0, 0.7), PRX, 2.7, PRZ + 0.6), prL1 = [];
    (function () { [-0.55, -0.2, 0.15, 0.5].forEach(function (y) { prL1.push(tube(G.sinter, [V(PRX - 1.35, 2.7 + y, PRZ + 0.42), V(PRX, 2.7 + y * 1.25, PRZ + 0.46), V(PRX + 1.35, 2.7 + y, PRZ + 0.42)], 0.018, basic(1.0, 1.7, 3.0, 0.9), 16)); }); })();
    // ---- sintering furnace ----
    var SFX0 = 32.6, SFX1 = 38.0, SFY = 3.7, SFZ = -5.0, SFR = 2.1, sfV, sfB = [];
    (function () {
      var g = G.sinter, i, j; sfV = drum(g, SFX0, SFX1, SFY, SFZ, SFR, 0.14, A.shell, A.steel, 0); var f = drum(sfV, -2.45, 2.45, 0, 0, 1.75, 0.28, A.felt, A.graph, 0); [-1.8, 0, 1.8].forEach(function (x) { tyre(sfV, x, 2.18, 0.2, M.dark); }); [-1.7, 1.7].forEach(function (x) { put(g, boxM(0.7, 1.9, 3.0, M.concrete), (SFX0 + SFX1) / 2 + x, 0.95, SFZ); });
      var c = mesh(new THREE.SphereGeometry(SFR, 28, 14, 0, PI * 2, 0, PI / 2), A.navy); c.rotation.z = PI / 2; c.scale.y = 0.4; put(g, c, SFX0, SFY, SFZ); c = mesh(new THREE.SphereGeometry(SFR, 28, 14, 0, PI * 2, 0, PI / 2), A.navy); c.rotation.z = -PI / 2; c.scale.y = 0.4; put(g, c, SFX1, SFY, SFZ);
      for (i = 0; i < 5; i++) { var a = PI * (0.02 + i * 0.12), h = cylM(0.07, 0.07, 4.6, HEATER, 10); h.rotation.z = PI / 2; put(sfV, h, 0, Math.sin(a) * 1.33, -Math.cos(a) * 1.33); }
      [-0.75, 0.12].forEach(function (y, r) { put(sfV, boxM(4.5, 0.08, 1.7, A.graph), 0, y, 0.0); for (i = 0; i < 6; i++) for (j = 0; j < 2; j++) { var m = std(0x3a3c42, 0.7, 0.2), b = boxM(0.56, 0.48, 0.5, m); m.emissive.set(0xff4a08); m.emissiveIntensity = 0; put(sfV, b, -1.85 + i * 0.74, y + 0.29, -0.45 + j * 0.78); sfB.push(b); } });
      pipe(g, V(36.9, SFY + 1.9, SFZ - 0.4), V(36.9, 7.3, SFZ - 0.4), 0.26, M.light); pipe(g, V(36.9, 7.3, SFZ - 0.4), V(36.9, 7.3, -10.2), 0.26, M.light); put(g, cylM(0.8, 0.8, 2.0, A.navy, 26), 36.9, 6.3, -10.2); put(g, boxM(2.2, 5.0, 1.8, M.grey), 36.9, 2.5, -10.2);
    })();
    var sfGlow = put(G.sinter, sprite('#ff8a3a', 6.0, 0.42), 35.3, 3.9, SFZ + 1.2);
    // ---- diffusion: a thin yellow coat with dysprosium or terbium, then heat ----
    var DFX0 = 22.6, DFX1 = 29.6, DFZ = 3.4, dfB = [];
    (function () {
      var g = G.sinter, i; layer(g, DFX0, DFX1, 0.9, 1.05, DFZ - 0.7, DFZ + 0.7, M.dark); for (i = 0; i < 4; i++) [-0.55, 0.55].forEach(function (z) { beam(g, V(DFX0 + 0.3 + i * 2.13, 0, DFZ + z), V(DFX0 + 0.3 + i * 2.13, 0.95, DFZ + z), 0.12, M.frame); });
      layer(g, 24.0, 25.4, 2.5, 3.1, DFZ - 0.8, DFZ + 0.6, A.white); put(g, cylM(0.3, 0.3, 0.7, A.dy, 20), 24.7, 3.4, DFZ - 0.1); [-0.35, 0, 0.35].forEach(function (d) { var c = mesh(new THREE.CylinderGeometry(0.1, 0.03, 0.26, 12), M.steel); put(g, c, 24.7 + d, 2.38, DFZ); }); [24.1, 25.3].forEach(function (x) { beam(g, V(x, 0, DFZ - 0.75), V(x, 2.6, DFZ - 0.75), 0.12, M.frame); });
      layer(g, 26.2, 29.2, 2.3, 2.7, DFZ - 0.9, DFZ + 0.8, A.brickL); layer(g, 26.2, 29.2, 1.05, 2.3, DFZ - 0.9, DFZ - 0.72, both(hot(0.5, 0xe8803a))); layer(g, 26.2, 29.2, 2.7, 2.85, DFZ - 0.9, DFZ + 0.78, A.navy); [26.3, 29.1].forEach(function (x) { layer(g, x - 0.1, x + 0.1, 0, 2.3, DFZ - 0.9, DFZ - 0.7, M.frame); });
      for (i = 0; i < 7; i++) { var q = new THREE.Group(), m = std(0x737984, 0.45, 0.5), b = boxM(0.62, 0.42, 0.72, m), y = boxM(0.64, 0.07, 0.74, std(0xf6c21c, 0.6, 0)), s1 = boxM(0.05, 0.42, 0.74, y.material), s2 = boxM(0.05, 0.42, 0.74, y.material); m.emissive.set(0xff4a08); m.emissiveIntensity = 0; put(q, b, 0, 0.21, 0); put(q, y, 0, 0.45, 0); put(q, s1, -0.32, 0.22, 0); put(q, s2, 0.32, 0.22, 0); q.userData = { m: m, y: y, s1: s1, s2: s2 }; dfB.push(put(g, q, DFX0, 1.05, DFZ)); }
    })();
    var dfS = swarm(G.sinter, 30, A.dy), dfInfo = info(30, function (i) { return { n: i % 3, k: rnd(), z: rr(-0.25, 0.25), o: rr(-0.1, 0.1) }; });
    // ---- cutting with wire, then a nickel bath ----
    var FIX = 32.6, FIZ = 3.4, fiR = [], fiB, fiW, fiRack = new THREE.Group();
    (function () {
      var g = G.sinter, i; layer(g, FIX - 1.6, FIX + 1.6, 0, 0.7, FIZ - 1.0, FIZ + 1.0, M.light); layer(g, FIX - 1.6, FIX + 1.6, 0.7, 3.3, FIZ - 1.0, FIZ - 0.85, A.navy); [-1.05, 1.05].forEach(function (x) { var r = new THREE.Group(), c = cylM(0.36, 0.36, 1.4, A.gold, 26); c.rotation.x = PI / 2; r.add(c); put(r, boxM(0.6, 0.06, 1.42, M.dark), 0, 0, 0); fiR.push(put(g, r, FIX + x, 1.6, FIZ)); }); for (i = 0; i < 9; i++) put(g, boxM(2.1, 0.02, 0.02, A.inox), FIX, 1.96, FIZ - 0.56 + i * 0.14); fiB = new THREE.Group(); put(g, fiB, FIX, 2.0, FIZ); for (i = 0; i < 9; i++) put(fiB, boxM(0.95, 0.75, 0.11, A.mag), 0, 0, -0.56 + i * 0.14 + 0.0); fiW = put(fiB, boxM(0.95, 0.75, 1.24, A.mag), 0, 0.75, 0); put(fiB, boxM(1.1, 0.18, 1.3, M.dark), 0, 1.2, 0); put(g, cylM(0.12, 0.12, 0.9, M.steel, 14), FIX, 3.75, FIZ); layer(g, FIX - 1.6, FIX + 1.6, 3.3, 3.5, FIZ - 1.0, FIZ + 0.3, A.navy);
      tray(g, 34.8, 38.2, 0.2, 1.75, FIZ - 1.0, FIZ + 1.0, 0.1, A.bag); layer(g, 34.9, 38.1, 0.3, 1.5, FIZ - 0.9, FIZ + 0.96, NIB); [35.05, 37.95].forEach(function (x) { layer(g, x - 0.05, x + 0.05, 0.5, 2.0, FIZ - 0.7, FIZ + 0.7, A.nickel); }); put(g, fiRack, 36.5, 0, FIZ + 0.97); put(fiRack, boxM(2.2, 0.08, 0.08, A.cop), 0, 2.15, 0); for (i = 0; i < 5; i++) { put(fiRack, boxM(0.04, 1.0, 0.04, A.cop), -0.9 + i * 0.45, 1.65, 0); put(fiRack, boxM(0.32, 0.42, 0.14, A.nickel), -0.9 + i * 0.45, 1.0, 0); }
    })();
    var fiD = swarm(G.sinter, 36, M.blue), fiN = swarm(G.sinter, 30, std(0x9ff0cf, 0.4, 0)), fiInfo = info(36, function (i) { return { x: rr(-0.6, 0.6), z: rr(-0.6, 0.66), k: rnd(), sp: rr(0.8, 1.4), y: rr(0.55, 1.35), s: i % 2 ? 1 : -1 }; });
    // ---- magnetiser: capacitors empty into a coil ----
    var MZX = 41.0, MZZ = -4.9, mzRot = new THREE.Group(), mzL = [], mzBar, mzCoil = [];
    (function () {
      var g = G.sinter, i, k; layer(g, MZX - 1.5, MZX + 1.5, 0, 0.7, MZZ - 1.4, MZZ + 1.3, M.concrete); for (i = 0; i < 6; i++) for (k = 0; k < 2; k++) { var m = std(0xd98255, 0.35, 0.6, { side: DS }); prCoil2(m); cut(g, MZX, MZZ, ringP(0.92 + k * 0.26, 1.15 + k * 0.26, 1.2 + i * 0.38, 1.54 + i * 0.38), m); } function prCoil2(m) { mzCoil.push(m); } cut(g, MZX, MZZ, ringP(1.46, 1.6, 1.0, 3.7), A.shell); layer(g, MZX - 1.6, MZX + 1.6, 0.7, 1.0, MZZ - 1.4, MZZ + 0.1, M.dark);
      put(g, mzRot, MZX, 2.35, MZZ + 0.05); put(mzRot, cylM(0.72, 0.72, 1.9, M.steel, 34), 0, 0, 0); put(mzRot, cylM(0.17, 0.17, 3.4, A.inox, 18), 0, 0.2, 0); for (i = 0; i < 8; i++) { var a = i * PI / 4, b = boxM(0.34, 1.6, 0.1, i % 2 ? A.north : A.south); put(mzRot, b, Math.sin(a) * 0.72, 0, Math.cos(a) * 0.72); b.rotation.y = a; }
      layer(g, 38.8, 40.0, 0, 4.4, -9.8, -8.4, M.grey); put(g, boxM(3.2, 5.4, 1.3, A.navy), MZX, 2.7, -9.4); for (i = 0; i < 8; i++) put(g, cylM(0.28, 0.28, 1.0, A.redP, 18), MZX - 1.2 + (i % 4) * 0.8, 6.0, -9.7 + Math.floor(i / 4) * 0.65); layer(g, MZX - 1.2, MZX + 1.2, 4.3, 4.8, -8.74, -8.7, M.dark); mzBar = put(g, boxM(1, 0.34, 0.05, basic(0.5, 2.2, 0.7)), MZX - 1.1, 4.55, -8.68); [-0.5, 0.5].forEach(function (d) { tube(g, [V(MZX + d, 5.2, -8.7), V(MZX + d * 1.6, 5.6, -7.4), V(MZX + d * 2.6, 4.6, -6.4), V(MZX + d * 2.6, 3.6, -5.8)], 0.1, A.cop, 26); });
      [-1, 1].forEach(function (s) { [0.5, 1.0, 1.6].forEach(function (d) { var y = 2.2; mzL.push(tube(g, [V(MZX + s * 0.3, y - 1.0, MZZ + 0.3), V(MZX + s * 0.3, y + 1.0, MZZ + 0.3), V(MZX + s * (0.3 + d * 0.5), y + 1.6 + d * 0.5, MZZ + 0.35), V(MZX + s * (1.4 + d), y + 0.9 + d * 0.3, MZZ + 0.4), V(MZX + s * (1.6 + d), y, MZZ + 0.4), V(MZX + s * (1.4 + d), y - 0.9 - d * 0.1, MZZ + 0.4), V(MZX + s * (0.3 + d * 0.5), y - 1.3 - d * 0.1, MZZ + 0.35), V(MZX + s * 0.3, y - 1.0, MZZ + 0.3)], 0.035, basic(0.25, 0.8, 2.2, 0.95), 50)); }); });
    })();
    var mzGlow = put(G.sinter, sprite('#8cc8ff', 8.0, 0.55), MZX, 2.6, MZZ + 0.9);
    // ---- a motor, cut open: ring with copper, rotor with magnets ----
    var MOX = 45.3, MOY = 3.3, MOZ = -4.6, moR = new THREE.Group(), moC = [];
    (function () {
      var g = G.sinter, i, s = new THREE.Shape(), h; s.absarc(0, 0, 2.35, 0, PI * 2); for (h = new THREE.Path(), i = 0; i <= 96; i++) { var a = i / 96 * PI * 2, r = (i % 4 < 2) ? 1.52 : 1.92; if (i) h.lineTo(Math.cos(a) * r, Math.sin(a) * r); else h.moveTo(Math.cos(a) * r, Math.sin(a) * r); } s.holes.push(h); put(g, mesh(new THREE.ExtrudeGeometry(s, { depth: 1.5, bevelEnabled: false, curveSegments: 48 }), M.steel), MOX, MOY, MOZ - 0.75);
      for (i = 0; i < 24; i++) { a = (i * 4 + 2.6) / 96 * PI * 2; var m = std(0xd98255, 0.35, 0.55), b = boxM(0.34, 0.2, 1.9, m); m.emissive.set(0xff7a20); m.emissiveIntensity = 0; put(g, b, MOX + Math.cos(a) * 1.72, MOY + Math.sin(a) * 1.72, MOZ); b.rotation.z = a; moC.push(m); }
      var o = mesh(new THREE.TorusGeometry(2.42, 0.13, 10, 60), A.navy); put(g, o, MOX, MOY, MOZ + 0.72); o = mesh(new THREE.TorusGeometry(2.42, 0.13, 10, 60), A.navy); put(g, o, MOX, MOY, MOZ - 0.72); layer(g, MOX - 1.9, MOX + 1.9, 0, 0.35, MOZ - 1.2, MOZ + 1.2, M.concrete); [-1.3, 1.3].forEach(function (x) { layer(g, MOX + x - 0.3, MOX + x + 0.3, 0.35, 1.7, MOZ - 0.6, MOZ + 0.6, A.navy); });
      put(g, moR, MOX, MOY, MOZ); o = cylM(1.44, 1.44, 1.45, M.light, 48); o.rotation.x = PI / 2; moR.add(o); o = cylM(0.36, 0.36, 2.6, A.inox, 24); o.rotation.x = PI / 2; moR.add(o); for (i = 0; i < 8; i++) { var c = i * PI / 4, col = i % 2 ? A.north : A.south; [-1, 1].forEach(function (k) { var q = new THREE.Group(), bb = boxM(0.5, 0.15, 1.52, col); put(q, bb, 0, 0, 0); put(moR, q, Math.cos(c + k * 0.17) * 1.12, Math.sin(c + k * 0.17) * 1.12, 0); q.rotation.z = c + PI / 2 - k * 0.55; }); } for (i = 0; i < 4; i++) { var hq = cylM(0.17, 0.17, 1.47, M.dark, 14); hq.rotation.x = PI / 2; put(moR, hq, Math.cos(i * PI / 2) * 0.66, Math.sin(i * PI / 2) * 0.66, 0); }
    })();
    // ---- wind turbine behind the hall, and a car whose motor shows ----
    var WTX = 43.9, WTY = 10.9, wtB = new THREE.Group(), wheels = [], CARX = 44.6, CARZ = 4.0;
    (function () {
      var g = G.sinter, i; put(g, cylM(0.2, 0.42, WTY, A.bag, 24), WTX, WTY / 2, -8.7); put(g, boxM(0.7, 0.72, 1.7, A.bag), WTX, WTY + 0.1, -8.5); var gen = mesh(new THREE.TorusGeometry(0.42, 0.13, 8, 26), A.cop); put(g, gen, WTX, WTY + 0.1, -7.65); put(g, wtB, WTX, WTY + 0.1, -7.5); put(wtB, mesh(new THREE.SphereGeometry(0.34, 18, 12), A.bag), 0, 0, 0); for (i = 0; i < 3; i++) { var s = new THREE.Shape(); s.moveTo(-0.12, 0.2); s.quadraticCurveTo(-0.42, 0.9, -0.13, 3.7); s.lineTo(0.04, 3.75); s.quadraticCurveTo(0.24, 1.2, 0.12, 0.2); s.closePath(); var b = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false }), M.white || A.white), tip = boxM(0.24, 0.5, 0.1, A.redP); put(b, tip, -0.07, 3.0, 0.04); b.rotation.z = i * PI * 2 / 3; wtB.add(b); }
      var c = new THREE.Group(), sh = new THREE.Shape(), body = std(0x2f9e8f, 0.3, 0.25), win = std(0x22303c, 0.12, 0.4); sh.moveTo(-2.35, 0.62); sh.lineTo(-2.4, 1.05); sh.quadraticCurveTo(-2.3, 1.25, -1.5, 1.32); sh.quadraticCurveTo(-0.9, 1.9, 0.0, 1.95); sh.quadraticCurveTo(1.0, 1.95, 1.7, 1.4); sh.quadraticCurveTo(2.35, 1.35, 2.4, 1.05); sh.lineTo(2.35, 0.62); sh.lineTo(-2.35, 0.62);
      put(c, mesh(new THREE.ExtrudeGeometry(sh, { depth: 1.7, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2, curveSegments: 10 }), body), 0, 0, -0.85); var w = new THREE.Shape(); w.moveTo(-1.2, 1.36); w.quadraticCurveTo(-0.8, 1.8, -0.05, 1.83); w.quadraticCurveTo(0.85, 1.83, 1.4, 1.4); w.lineTo(-1.2, 1.36); put(c, mesh(new THREE.ExtrudeGeometry(w, { depth: 1.86, bevelEnabled: false, curveSegments: 10 }), win), 0, 0, -0.93); put(c, boxM(0.07, 0.5, 1.9, body), 0.05, 1.6, 0); put(c, boxM(2.2, 0.26, 1.9, M.dark), 0, 0.5, 0);
      // motor in front of the rear axle, seen through the side
      var mo = cylM(0.42, 0.42, 0.24, M.steel, 26); mo.rotation.x = PI / 2; put(c, mo, -0.72, 0.78, 0.92); for (i = 0; i < 6; i++) { var a = i * PI / 3, q = boxM(0.2, 0.09, 0.27, i % 2 ? A.north : A.south); put(c, q, -0.72 + Math.cos(a) * 0.25, 0.78 + Math.sin(a) * 0.25, 0.94); q.rotation.z = a + PI / 2; }
      [-1.55, 1.55].forEach(function (x) { [-0.86, 0.86].forEach(function (z) { var q = new THREE.Group(), k = cylM(0.42, 0.42, 0.26, M.dark, 24); k.rotation.x = PI / 2; q.add(k); k = cylM(0.24, 0.24, 0.28, M.light, 18); k.rotation.x = PI / 2; q.add(k); put(q, boxM(0.44, 0.07, 0.29, M.dark), 0, 0, 0); wheels.push(put(c, q, x, 0.42, z)); }); }); put(g, c, CARX, 0, CARZ);
    })();

    /* ======================================================================
       BONDED AND SAMARIUM-COBALT MAGNETS
       ====================================================================== */
    var MSX0 = 11.2, MSX1 = 18.3, MWX = 13.7, MWY = 3.1, MWZ = -4.7, MWR = 1.35, msW = new THREE.Group();
    (function () {
      var g = G.bonded, i; chamber(g, MSX0, MSX1, 8.3, A.navyD); cut(g, MWX, MWZ, [[0.05, 4.95], [0.12, 4.95], [0.62, 5.5], [0.62, 7.3], [0.5, 7.3], [0.5, 5.56], [0.05, 5.07]], A.bag); fill(g, MWX, MWZ, 0.49, 5.55, 6.8, IRON); for (i = 0; i < 6; i++) { hoopBack(g, MWX, 5.6 + i * 0.25, MWZ, 0.78, 0.07, A.cu); [-1, 1].forEach(function (s) { put(g, mesh(new THREE.SphereGeometry(0.08, 10, 8), A.cu), MWX + s * 0.78, 5.6 + i * 0.25, MWZ + 0.03); }); }
      put(g, msW, MWX, MWY, MWZ); var c = cylM(MWR, MWR, 0.8, A.cop, 50); c.rotation.x = PI / 2; msW.add(c); c = cylM(1.02, 1.02, 0.84, std(0xa8532c, 0.5, 0.5), 40); c.rotation.x = PI / 2; msW.add(c); for (i = 0; i < 4; i++) { var q = boxM(2.0, 0.16, 0.88, A.cop); msW.add(q); q.rotation.z = i * PI / 4; } c = cylM(0.24, 0.24, 1.5, M.steel, 16); c.rotation.x = PI / 2; msW.add(c); [-1, 1].forEach(function (s) { beam(g, V(MWX + s * 0.9, 0.5, MWZ - 0.8), V(MWX, MWY, MWZ - 0.8), 0.22, M.frame); });
      var p = mesh(new THREE.CylinderGeometry(0.5, 0.85, 1.6, 26, 1, true), A.steel); p.rotation.z = PI / 2 - 0.0; put(g, p, 17.3, 3.6, MWZ); tray(g, 15.5, 18.1, 0.5, 1.5, MWZ - 1.0, MWZ + 0.9, 0.09, A.steel); pile(g, 16.9, MWZ, 0.85, 0.75, A.mag, 1.1).position.y = 0.6;
    })();
    var msS = makeStream(G.bonded, 0.055, IRON_STREAM, '#ffb060'), msF = swarm(G.bonded, 90, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.4 }), UNIT_BOX), msInfo = info(90, function (i) { return { k: i / 90 + rr(0, 0.008), o: rr(-1, 1), z: rr(-0.18, 0.18), a: rr(0, 6), l: rr(0.12, 0.3) }; }), msGlow = put(G.bonded, sprite('#ff9a40', 3.0, 0.45), MWX, 4.9, MWZ + 0.6);
    // ---- compounder: powder and nylon pass a hot screw ----
    var CSX0 = 20.0, CSX1 = 25.6, CSY = 3.0, CSZ = -4.6, csS = new THREE.Group(), csV;
    (function () {
      var g = G.bonded, i; csV = drum(g, CSX0, CSX1, CSY, CSZ, 0.72, 0.12, A.navyD, A.steel, 0); layer(g, CSX0 - 0.1, CSX1 + 0.1, 0, 0.3, -5.8, -3.4, M.concrete); [21, 24.6].forEach(function (x) { put(g, boxM(0.6, 2.1, 1.2, M.frame), x, 1.3, CSZ - 0.1); }); put(g, boxM(1.1, 1.5, 1.5, A.orange), CSX0 - 0.6, CSY, CSZ); put(g, csS, 0, CSY, CSZ); var c = cylM(0.18, 0.18, 5.4, M.steel, 14); c.rotation.z = PI / 2; put(csS, c, 22.8, 0, 0); for (i = 0; i < 24; i++) { var b = boxM(0.09, 0.56, 0.2, A.inox), a = i * 0.7; put(csS, b, CSX0 + 0.35 + i * 0.22, Math.cos(a) * 0.28, Math.sin(a) * 0.28); b.rotation.x = a; }
      [[20.7, A.magP, A.navyD], [22.3, A.nylon, A.white]].forEach(function (f) { funnel(g, f[0], 5.6, CSZ - 0.1, 0.95, 0.25, 1.4, f[2]); pipe(g, V(f[0], 5.0, CSZ - 0.1), V(f[0], 3.6, CSZ - 0.1), 0.2, M.steel); pile(g, f[0], CSZ - 0.1, 0.6, 0.4, f[1], 1.0).position.y = 6.2; }); layer(g, 21.6, 25.2, 3.72, 3.8, CSZ - 0.4, CSZ + 0.2, HEATER);
      put(g, boxM(0.5, 0.9, 0.9, M.dark), CSX1 + 0.2, CSY, CSZ); tray(g, 25.7, 27.3, 0.3, 1.4, CSZ - 0.8, CSZ + 0.8, 0.08, A.steel); pile(g, 26.5, CSZ, 0.7, 0.75, A.magP, 1.0).position.y = 0.4;
    })();
    var csG = swarm(G.bonded, 40, A.magP, UNIT_BOX), csN = swarm(G.bonded, 26, A.nylon), csM = swarm(G.bonded, 26, A.magP), csInfo = info(40, function () { return { k: rnd(), sp: rr(0.5, 0.9), z: rr(-0.3, 0.3), x: rr(-0.15, 0.15), s: rr(0.05, 0.08) }; });
    // ---- moulding press: rings come out in their final shape ----
    var IJX = 32.4, IJZ = -4.6, ijM = new THREE.Group(), ijR = [];
    function ringMag(parent, x, y, z, R, h, n) { var g = new THREE.Group(), i; for (i = 0; i < n; i++) { var s = new THREE.Shape(), a0 = i * PI * 2 / n, a1 = (i + 1) * PI * 2 / n; s.absarc(0, 0, R, a0, a1, false); s.absarc(0, 0, R * 0.68, a1, a0, true); s.closePath(); g.add(mesh(new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 6 }), i % 2 ? A.north : A.south)); } return put(parent, g, x, y, z); }
    (function () {
      var g = G.bonded, i; layer(g, 28.2, 35.6, 0, 1.5, -5.8, -3.4, A.bag); layer(g, 28.2, 35.6, 1.5, 1.65, -5.8, -3.4, M.dark); var c = cylM(0.42, 0.42, 3.0, M.steel, 24); c.rotation.z = PI / 2; put(g, c, 29.9, 2.9, IJZ); for (i = 0; i < 5; i++) { c = cylM(0.47, 0.47, 0.3, HEATER, 24); c.rotation.z = PI / 2; put(g, c, 29.0 + i * 0.5, 2.9, IJZ); } funnel(g, 28.8, 4.5, IJZ, 0.75, 0.2, 1.2, A.navyD); pipe(g, V(28.8, 4.0, IJZ), V(28.8, 3.2, IJZ), 0.16, M.steel); put(g, boxM(0.8, 1.3, 1.4, A.green), 28.3, 2.5, IJZ);
      put(g, boxM(0.4, 2.6, 2.0, A.green), 31.5, 2.95, IJZ - 0.1); put(g, boxM(0.36, 1.7, 1.5, A.inox), 31.88, 2.9, IJZ - 0.1); put(g, ijM, 0, 0, 0); put(ijM, boxM(0.36, 1.7, 1.5, A.inox), 32.24, 2.9, IJZ - 0.1); put(ijM, boxM(0.4, 2.6, 2.0, A.green), 32.62, 2.95, IJZ - 0.1); c = cylM(0.26, 0.26, 1.8, A.inox, 20); c.rotation.z = PI / 2; put(ijM, c, 33.7, 2.9, IJZ - 0.1); put(g, boxM(0.9, 2.6, 2.0, A.green), 35.1, 2.95, IJZ - 0.1); [[-0.9, 1.1], [0.9, 1.1], [-0.9, -1.1], [0.9, -1.1]].forEach(function (p) { c = cylM(0.09, 0.09, 3.7, M.steel, 12); c.rotation.z = PI / 2; put(g, c, 33.3, 2.95 + p[1], IJZ - 0.1 + p[0]); });
      layer(g, 31.9, 33.4, 0.2, 1.7, -3.5, -2.6, M.dark);
    })();
    for (var ijI = 0; ijI < 5; ijI++) { var ijG = ringMag(G.bonded, IJX, 2.9, IJZ, 0.42, 0.2, 8); ijG.rotation.y = PI / 2; ijR.push(ijG); }
    // ---- samarium-cobalt furnace: sinter, hold for hours, cool in steps ----
    var CFX = 38.4, CFZ = -4.9, cfB = [], cfP;
    (function () {
      var g = G.bonded, i, r; put(g, cylM(2.0, 2.0, 0.5, M.concrete, 36), CFX, 0.25, CFZ); cut(g, CFX, CFZ, [[0, 0.5], [1.7, 0.5], [1.7, 5.7], [1.2, 6.4], [0, 6.6], [0, 6.46], [1.12, 6.28], [1.56, 5.64], [1.56, 0.64], [0, 0.64]], A.navyD, A.steel); cut(g, CFX, CFZ, ringP(1.2, 1.54, 0.9, 5.4), A.felt); cut(g, CFX, CFZ, ringP(1.12, 1.2, 0.9, 5.4), A.graph); for (i = 0; i < 7; i++) [-1, 1].forEach(function (s) { put(g, mesh(new THREE.SphereGeometry(0.07, 10, 8), HEATER), CFX + s * 1.06, 1.2 + i * 0.6, CFZ + 0.03); });
      for (r = 0; r < 4; r++) { put(g, boxM(1.9, 0.07, 0.9, A.graph), CFX, 1.2 + r * 1.0, CFZ - 0.1); for (i = 0; i < 4; i++) { var m = std(0x44474e, 0.5, 0.4), b = put(g, boxM(0.36, 0.5, 0.42, m), CFX - 0.68 + i * 0.45, 1.5 + r * 1.0, CFZ + 0.05); m.emissive.set(0xff4408); m.emissiveIntensity = 0; cfB.push(m); } }
      // the temperature programme on a board behind
      var B = std(0xffffff, 0.85, 0, { map: tex(makeCanvas(256, 160, function (c, w, h) { c.fillStyle = '#16283c'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,0.25)'; c.lineWidth = 2; for (var i = 1; i < 5; i++) { c.beginPath(); c.moveTo(14, i * h / 5); c.lineTo(w - 14, i * h / 5); c.stroke(); } c.strokeStyle = '#ffb347'; c.lineWidth = 7; c.lineJoin = 'round'; c.beginPath(); [[14, 146], [50, 24], [84, 24], [96, 120], [116, 62], [170, 62], [196, 88], [242, 118]].forEach(function (p, k) { if (k) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.stroke(); })) }); put(g, mesh(new THREE.PlaneGeometry(3.4, 2.1), B), CFX - 0.2, 8.4, -7.6); beam(g, V(CFX - 1.7, 0, -7.7), V(CFX - 1.7, 9.5, -7.7), 0.14, M.frame); beam(g, V(CFX + 1.4, 0, -7.7), V(CFX + 1.4, 9.5, -7.7), 0.14, M.frame); cfP = put(g, mesh(new THREE.SphereGeometry(0.13, 14, 10), basic(3, 2.2, 0.8)), CFX, 8.4, -7.5);
    })();
    var cfGlow = put(G.bonded, sprite('#ff8a3a', 4.6, 0.4), CFX, 3.2, CFZ + 0.7);
    // ---- satellite with an ion engine ----
    var SAX = 44.0, SAY = 6.0, sat = new THREE.Group();
    (function () {
      var g = G.bonded, i; put(g, cylM(1.5, 1.7, 0.4, M.dark, 36), SAX, 0.2, -5.4); beam(g, V(SAX, 0.4, -6.1), V(SAX, SAY, -6.1), 0.2, M.steel); beam(g, V(SAX, SAY, -6.2), V(SAX, SAY, -5.4), 0.2, M.steel); put(g, sat, SAX, SAY, -5.0); put(sat, boxM(1.5, 1.7, 1.4, A.gold), 0, 0, 0); put(sat, boxM(1.54, 0.1, 1.44, M.dark), 0, 0.4, 0); [-1, 1].forEach(function (s) { put(sat, boxM(0.5, 0.08, 0.08, M.steel), s * 0.98, 0, 0); for (i = 0; i < 2; i++) { put(sat, boxM(0.92, 1.9, 0.06, A.solar), s * (1.66 + i * 0.98), 0, 0); [-0.6, 0, 0.6].forEach(function (y) { put(sat, boxM(0.9, 0.03, 0.08, M.light), s * (1.66 + i * 0.98), y, 0); }); put(sat, boxM(0.03, 1.86, 0.08, M.light), s * (1.66 + i * 0.98), 0, 0); } });
      var d = mesh(new THREE.SphereGeometry(0.7, 26, 10, 0, PI * 2, 0, PI / 3.2), A.inox); d.material.side = DS; d.rotation.x = -PI / 2 - 0.5; put(sat, d, 0, 1.35, 0.9); beam(sat, V(0, 0.8, 0.3), V(0, 1.3, 0.4), 0.07, M.steel); var n = mesh(new THREE.CylinderGeometry(0.42, 0.52, 0.4, 26, 1, true), M.steel); n.material.side = DS; put(sat, n, 0, -1.05, 0); for (i = 0; i < 8; i++) put(sat, boxM(0.12, 0.28, 0.12, i % 2 ? A.north : A.south), Math.cos(i * PI / 4) * 0.5, -1.0, Math.sin(i * PI / 4) * 0.5);
      // what bonded magnets do: a fan, a disk drive with its spindle, printer roller, big ring magnets
      layer(g, 36.6, 47.4, 0, 0.5, 2.4, 4.8, A.bag); ringMag(g, 39.0, 1.6, 3.0, 1.05, 0.4, 12);
      for (i = 0; i < 3; i++) { var r = ringMag(g, 41.1 + i * 0.95, 0.5, 3.8, 0.42, 0.3, 8); r.rotation.x = -PI / 2; }
    })();
    var saJ = swarm(sat, 40, basic(0.6, 1.4, 3.0, 0.8)), saInfo = info(40, function () { return { a: rr(0, 6.28), r: rr(0, 0.32), k: rnd(), sp: rr(1.0, 1.8) }; });
    var hd2 = new THREE.Group(), fan = new THREE.Group(); (function () { var g = G.bonded, i; put(g, boxM(2.0, 0.24, 1.4, M.light), 45.6, 0.62, 3.6); put(g, hd2, 45.35, 0.8, 3.6); put(hd2, cylM(0.6, 0.6, 0.05, A.inox, 36), 0, 0, 0); put(hd2, boxM(0.9, 0.055, 0.05, M.grey), 0, 0.01, 0); put(hd2, cylM(0.16, 0.16, 0.1, M.dark, 18), 0, 0.03, 0); var b = boxM(0.8, 0.05, 0.1, A.gold); put(g, b, 46.0, 0.92, 3.78); b.rotation.y = 0.5; put(g, boxM(0.4, 0.16, 0.42, A.nickel), 46.35, 0.82, 4.0); })();
    (function () { var g = G.bonded; put(g, boxM(5.4, 0.14, 1.6, A.trunk), 27.0, 0.07, 3.3); for (var i = 0; i < 12; i++) { var r = ringMag(g, 25.0 + (i % 4) * 1.15, 0.16 + Math.floor(i / 4) * 0.34, 3.3, 0.48, 0.3, 8); r.rotation.x = -PI / 2; } for (i = 0; i < 10; i++) put(g, boxM(0.7, 0.34, 0.5, A.mag), 32.4 + (i % 4) * 0.82 + (i > 7 ? 0.5 : i > 3 ? 0.2 : 0), 0.3 + (i > 7 ? 2 : i > 3 ? 1 : 0) * 0.36, 3.3); put(g, boxM(4.0, 0.14, 1.4, A.trunk), 33.7, 0.07, 3.3); })();
    var crane = makeCrane(G.both, M.yellow), crHook = put(G.both, boxM(0.5, 0.4, 0.4, M.dark), 30, 10, 0);

    /* ======================================================================
       one cycle of 40 s, worked out from the time alone
       ====================================================================== */
    function done() { for (var i = 0; i < arguments.length; i++) arguments[i].instanceMatrix.needsUpdate = true; }
    function kilnGrains(m, L, inf, t, R, sp) { for (var i = 0; i < inf.length; i++) { var p = inf[i], f = frac(t * sp + p.k), q = frac(t * 0.5 + p.a), z = lerp(-0.86, 0.5, q); dot(m, i, -L / 2 + f * L, -0.5 * R / 0.98 + 0.05 + 0.32 * (1 - q) * (1 - q), z * R, p.s); } }
    function flame(m, n, x, dir, len, t) { for (var i = 0; i < n; i++) { var f = frac(t * 1.1 + i / n), r = 0.42 * Math.sin(Math.min(1, f * 1.6) * PI * 0.62); dot(m, i, x + dir * f * len, r * Math.sin(i * 2.4 + t * 3) * 0.7, 0.1 + r * Math.cos(i * 2.4) * 0.6, 0.34 * (1 - f * 0.8)); } }

    function updateRock(time) {
      var i, p, f, a, x, y, r;
      drillRod.position.y = 5.0 - 0.25 * Math.abs(Math.sin(time * 1.4)); drillRod.rotation.y = time * 6;
      // ball mill: balls ride up the wall and fall back
      for (i = 0; i < 54; i++) { p = mlInfo[i]; f = frac(time * p.sp + p.k); if (f < 0.6) { a = lerp(-PI * 0.95, PI * 0.1, f / 0.6); r = 1.12 + p.o; y = Math.sin(a) * r; x = -Math.cos(a) * r; } else { var q = (f - 0.6) / 0.4; x = lerp(-1.05, 0.95, q); y = 0.35 + 1.1 * q * (1 - q) - 1.05 * q * q; } dot(mlB, i, p.x, Math.max(-1.12, y), Math.min(0.95, -x * 0.85), p.s); if (i < 40) { f = frac(time * 0.05 + p.k); dot(mlG, i, -2.0 + f * 4.0, -0.42 + 0.06 * Math.sin(i * 3 + time * 5), 1.0 - 0.25 * (i % 3), lerp(0.17, 0.05, f)); } } done(mlB, mlG);
      // magnetic ring: dark grains ride up, water washes them off at the top
      ring.rotation.z = -time * 0.5; for (i = 0; i < 44; i++) { p = mgInfo[i]; a = p.a - time * 0.5; f = frac(-a / (PI * 2) - 0.25); dot(mgF, i, Math.cos(p.a) * p.r, Math.sin(p.a) * p.r, p.z, f < 0.48 && f > 0.02 ? p.s : 0.0001); f = frac(time * p.sp + p.k); x = MGX + 1.6 - f * 3.2; dot(mgS, i, x, MGY - 1.55 + 0.1 * Math.sin(i + time) + (i % 4) * 0.08, MGZ + 0.9, i % 2 ? 0.0001 : p.s * (1 - f * 0.6)); if (i < 34) dot(mgR, i, MGX - 1.6 + frac(time * p.sp * 0.7 + p.k) * 3.2, p.y, MGZ + 0.9, p.s); if (i < 20) { f = frac(time * 1.3 + i / 20); dot(mgW, i, MGX + 0.35 * Math.sin(i * 5), MGY + 1.95 - f * 1.3, MGZ + 0.3, 0.06); } } done(mgF, mgS, mgR, mgW);
      // flotation: bubbles carry the grains with rare earths up, the pale rock sinks
      flRot.rotation.y = time * 3.4; for (i = 0; i < 60; i++) { p = flInfo[i]; f = frac(time * p.sp + p.k); x = p.x + 0.1 * Math.sin(f * 9 + p.a); y = 0.7 + f * 2.3; dot(flB, i, x, y, FZ1 - 0.22, p.s); dot(flG, i, x + p.s * 0.8, y - p.s * 0.8, FZ1 - 0.17, i % 3 ? 0.075 : 0.0001); if (i < 26) { f = frac(time * p.sp * 0.5 + p.k); dot(flQ, i, flInfo[i + 20].x, 2.6 - f * 1.9, FZ1 - 0.2, 0.08); } } done(flB, flG, flQ);
      // acid kiln: grains turn pale while gas leaves
      kilnGrains(akG, 7.0, akInfo, time, 0.98, 0.04); for (i = 0; i < 60; i++) { f = clamp01((frac(time * 0.04 + akInfo[i].k) - 0.25) / 0.45); akG.setColorAt(i, cT.setRGB(lerp(1.0, 1.0, f), lerp(1.0, 1.55, f), lerp(1.0, 7.0, f))); } akG.instanceColor.needsUpdate = true;
      for (i = 0; i < 30; i++) { f = frac(time * 0.22 + i / 30); dot(akV, i, 2.6 - f * 6.0, -0.2 + 0.9 * Math.min(1, f * 1.6) + 0.12 * Math.sin(i * 3 + time), 0.4 + 0.3 * Math.sin(i * 1.7), 0.14 * Math.sin(f * PI) + 0.01); } flame(akFlame, 22, 3.5, -1, 2.6, time); setGlow(akGlow, 0.55 + 0.3 * flick(time, 2)); akSmoke.level = 1; done(akG, akV, akFlame);
      lightL.position.set(AKX1 - 1.2, AKY, AKZ + 2.4); lightL.intensity = 1.0 + 0.4 * flick(time, 3);
    }
    function updateClay(time) {
      var i, p, f, x, y, x1;
      // salt water leaves the pipes, takes the rare earths along and runs over the bedrock to the foot
      for (i = 0; i < 96; i++) { p = hlInfo[i]; f = frac(time * p.sp + p.k); y = lerp(hBed(p.x), hTop(p.x) - 1.0, 0.6); x1 = p.x + 1.1 + p.d; if (f < 0.3) { var q = f / 0.3; x = p.x + p.o * q + (1.1 + p.d) * q * q; y = lerp(y, hBed(x1) + 0.18, q); } else { x = lerp(x1, HX1 - 0.05, (f - 0.3) / 0.7); y = hBed(x) + 0.12 + 0.06 * Math.sin(i * 3); } dot(hlI, i, Math.min(x, HX1 - 0.05), y, HZ1 + 0.05, p.s); hlI.setColorAt(i, cT.copy(CA).lerp(CB, clamp01((f - 0.08) / 0.4))); } hlI.instanceColor.needsUpdate = true; done(hlI);
      for (i = 0; i < 120; i++) { p = hrInfo[i]; f = frac(time * p.sp + p.k); dot(hlR, i, p.x, p.y, HZ1 + 0.03, p.s * (f < 0.85 ? Math.min(1, f * 6) : 1 - (f - 0.85) / 0.15) + 0.001); } done(hlR);
      for (i = 0; i < 26; i++) { p = poInfo[i]; f = frac(time * 0.25 + p.k); dot(poW, i, p.x + f * 0.5, 0.735, p.z, 0.24 * Math.sin(f * PI) + 0.001, 0.008, 0.035); } done(poW);
      cpRot.rotation.y = time * 2.2; for (i = 0; i < 80; i++) { p = cpInfo[i]; f = frac(time * p.sp + p.k); dot(cpW, i, CPX + p.x + 0.14 * Math.sin(time * 1.2 + p.a), 4.2 - f * 3.0, CPZ + 0.12, p.s * (0.25 + 0.75 * f)); } done(cpW);
      for (i = 0; i < 40; i++) { p = ekInfo[i]; f = frac(time * p.sp + p.k); dot(ekD, i, lerp(EKX0 + 0.7, EKX1 - 0.55, f), p.y + 0.05 * Math.sin(f * 14 + i), EKZ1 + 0.02, p.s); } done(ekD);
      lightL.intensity = 0;
    }
    function updateRecycle(time) {
      var i, p, f, a, q, r, x, y;
      // hydrogen drum: motors and disks tumble, the magnets inside fall to powder
      hdT.rotation.x = time * 0.55; for (i = 0; i < 20; i++) { p = hdInfo[i]; a = p.a - time * 0.55; q = -PI / 2 + 0.75 * Math.sin(time * 0.9 + p.k * 6) - time * 0.55 * 0; r = 0.95 - 0.12 * (i % 3); var ang = PI + 0.0 + (p.k - 0.5) * 2.2 + 0.35 * Math.sin(time * 1.1 + i); y = Math.cos(ang) * r; x = Math.sin(ang) * r; var c = Math.cos(-hdT.rotation.x), s = Math.sin(-hdT.rotation.x); if (i < 11) dotR(hdM, i, p.x, y * c - x * s, y * s + x * c, i + time * 0.8, i * 2, PI / 2, 0.24 + 0.06 * (i % 3), 0.62, 0.24 + 0.06 * (i % 3)); else dot(hdM, i, 0, 0, 0, 0.0001); if (i < 16) { p = hdInfo[i + 40]; ang = PI + (p.k - 0.5) * 2.4 + 0.3 * Math.sin(time * 1.3 + i * 2); r = 1.0 - 0.2 * (i % 3); y = Math.cos(ang) * r; x = Math.sin(ang) * r; dotR(hdD, i, p.x, y * c - x * s, y * s + x * c, i * 1.7 + time * 0.7, i, i * 0.6, 0.72, 0.11, 0.5); } }
      for (i = 0; i < 110; i++) { p = hdInfo[i]; f = frac(time * p.sp + p.k); dot(hdP, i, p.x, -0.75 - f * f * 0.95, 0.55 + p.z * 0.5, p.s); if (i < 40) { f = frac(time * 0.16 + p.k); dot(hdH, i, p.x + 0.4 * Math.sin(f * 6 + i), 1.55 - f * 2.2, 0.75 + 0.35 * Math.sin(i), 0.075 * Math.sin(f * PI) + 0.01); } } done(hdM, hdD, hdP, hdH);
      // sieve
      sieve.position.y = (SVY0 + SVY1) / 2 + 0.03 * Math.sin(time * 22); for (i = 0; i < 90; i++) { p = svInfo[i]; f = frac(time * p.sp + p.k); q = 0.25 + p.q * 0.6; if (f < q) { x = f; y = lerp(SVY0, SVY1, f) + 0.12; } else { x = q + (f - q) * 0.12; a = (f - q) / (1 - q); y = lerp(lerp(SVY0, SVY1, q), 1.0, a * a); } dot(svB, i, SVX0 + x * (SVX1 - SVX0), y, SVZ + p.z, p.s); if (i < 60) { f = frac(time * p.sp * 0.55 + p.k * 1.3); if (f < 0.85) { a = f / 0.85; x = SVX0 + a * (SVX1 - SVX0); y = lerp(SVY0, SVY1, a) + 0.14 + 0.05 * Math.abs(Math.sin(time * 14 + i)); } else { a = (f - 0.85) / 0.15; x = SVX1 + a * 0.7; y = SVY1 + 0.1 - a * a * 2.2; } if (i < 36) dot(svF, i, x, y, SVZ + p.z, 0.2, 0.025, 0.14); else dot(svA, i - 36, x, y, SVZ + p.z, 0.12, 0.12, 0.2); } } done(svB, svF, svA);
      lightL.intensity = 0;
    }
    function updateShort(time) { for (var i = 0; i < 150; i++) { var p = shInfo[i], f = frac(time * 0.055 + p.k); shC.getPoint(f, tV); var x = tV.x, y = tV.y, z = tV.z; dot(shD, i, x, y + p.y, z + p.z, p.s); } done(shD); }
    function updateChem(time) {
      var i, p, f, a, x0, x, y, rec = opt.route === 'recycle';
      puStir.forEach(function (s, k) { s.rotation.y = time * (2.4 + k * 0.4); }); for (i = 0; i < 60; i++) { p = puInfo[i]; f = frac(time * p.sp + p.k); dot(puF, i, PUX[0] + p.x + 0.12 * Math.sin(time + p.a), 3.9 - f * 2.7, PUZ + 0.12, rec ? 0.0001 : p.s * (0.3 + 0.7 * f)); if (i < 50) dot(puW, i, PUX[1] + p.x + 0.12 * Math.sin(time * 1.1 + p.a), 3.9 - f * 2.9, PUZ + 0.12, p.s * (0.25 + 0.6 * f)); if (i < 40) { a = time * 1.6 + p.a; dot(puM, i, PUX[0] + Math.cos(a) * (0.3 + 0.9 * p.k), 3.9 - f * 2.7, PUZ + 0.12, rec ? p.s * (1 - f * 0.8) : 0.0001); } } done(puF, puW, puM);
      // mixer-settlers: yellow grains (heavier rare earths) go into the oil, violet ones stay in the water
      sxStir.forEach(function (s, k) { s.rotation.y = time * (4 + k * 0.4); }); for (i = 0; i < 72; i++) { p = sxInfo[i]; x0 = SX0[p.c]; a = time * p.sp * 5 + i; dot(sxE, i, x0 + p.x + 0.05 * Math.sin(a), p.y + 0.06 * Math.cos(a * 1.3), SXZ1 - 0.36, p.s); f = frac(time * 0.05 * p.sp + p.k); dot(sxN, i, x0 + 1.32 + f * 2.45, p.v, SXZ1 + 0.01, 0.058); if (i < 48) dot(sxD, i, x0 + 1.32 + frac(f * 1.3 + 0.3) * 2.45, p.v + 0.6, SXZ1 + 0.01, p.c < 3 || i % 2 ? 0.055 : 0.0001); } done(sxE, sxN, sxD);
      otRot.rotation.y = time * 2.2; for (i = 0; i < 80; i++) { p = otInfo[i]; f = frac(time * p.sp + p.k); dot(otP, i, OTX + p.x + 0.12 * Math.sin(time * 1.2 + p.a), 3.8 - f * 2.6, OTZ + 0.12, p.s * (0.25 + 0.75 * f)); } done(otP);
      okS.forEach(function (s, k) { f = frac(time / 50 + k / 7); s.position.x = OKX0 - 0.6 + f * (OKX1 - OKX0 + 0.9); a = ss((f - 0.3) / 0.35); s.userData.m.color.copy(CPK).lerp(CVI, a); s.userData.m.emissive.setRGB(1.0, 0.32, 0.12); s.userData.m.emissiveIntensity = 0.5 * ss((f - 0.12) / 0.2) * (1 - ss((f - 0.74) / 0.18)); }); for (i = 0; i < 24; i++) { p = okInfo[i]; f = frac(time * p.sp + p.k); dot(okG, i, p.x + 0.1 * Math.sin(f * 7 + i), 2.7 + f * 1.2, -4.1, 0.11 * Math.sin(f * PI) + 0.005); } done(okG);
      // electrolysis: violet ions to the tungsten rod, gas at the graphite, drops into the pot
      for (i = 0; i < 50; i++) { p = ecInfo[i]; f = frac(time * p.sp * 1.4 + p.k); dot(ecB, i, ECX + p.s * (0.9 - 0.06 * Math.sin(i + time * 3)), 2.1 + f * 1.62, ECZ + 0.06, p.r * (0.7 + 0.7 * f)); if (i < 44) { f = frac(time * p.sp * 0.7 + p.k * 1.7); dot(ecN, i, ECX + p.s * lerp(0.82, 0.18, f), p.y + 0.06 * Math.sin(f * 9 + i), ECZ + 0.1, 0.055 * Math.sin(Math.min(1, f * 1.1) * PI) + 0.012); } }
      for (i = 0; i < 10; i++) { f = frac(time * 0.32 + i / 10); a = f < 0.55 ? 0 : (f - 0.55) / 0.45; dot(ecD, i, ECX + 0.02 * Math.sin(i * 5), f < 0.55 ? lerp(3.4, 2.3, f / 0.55) : 2.3 - a * a * 0.55, ECZ + 0.17, 0.045 + 0.05 * Math.min(1, f * 1.8)); } for (i = 0; i < 20; i++) { f = frac(time * 0.5 + i / 20); dot(ecO, i, lerp(ECX + 1.9, ECX + 0.6, f), lerp(7.1, 3.8, f), lerp(ECZ - 0.2, ECZ + 0.24, f), 0.06); } done(ecN, ecB, ecD, ecO); setGlow(ecGlow, 0.55 + 0.25 * flick(time, 4));
    }
    function updateSinter(time, t) {
      var i, p, f, a, q, x, y, z, c, s;
      for (i = 0; i < 30; i++) { p = rtInfo[i]; f = frac(time * p.sp + p.k); dot(rtD, i, RTX + p.x, 3.0 - f * 1.0, RTZ + 0.08, p.s * Math.min(1, f * 3)); } done(rtD);
      // strip caster
      setStream(scS, aV.set(13.93, 6.12, SDZ + 0.0), bV.set(14.1, 4.85, SDZ + 0.0), true); scDrum.rotation.z = -time * 2.4; setGlow(scGlow, 0.65 + 0.25 * flick(time, 4));
      for (i = 0; i < 60; i++) { p = scInfo[i]; f = frac(time * 0.55 + p.k); if (f < 0.55) { a = lerp(PI * 0.66, -0.12, f / 0.55); x = SDX + 0.15 + Math.cos(a) * (SDR + 0.03); y = SDY + Math.sin(a) * (SDR + 0.03); dotR(scF, i, x, y, SDZ + 0.02, 0, 0, a + PI / 2, 0.24, 0.035, 1.24); } else { q = (f - 0.55) / 0.45; x = lerp(16.18, 16.6 + p.o, q); y = lerp(SDY - 0.14, 1.35, q * q); dotR(scF, i, x, y, SDZ + p.z, p.a + q * p.w, p.a, q * p.w, p.l, 0.03, p.l * 1.3); } scF.setColorAt(i, cT.copy(CH).lerp(CM, clamp01((f - 0.05) / 0.45))); } scF.instanceColor.needsUpdate = true; done(scF);
      // hydrogen vessel: a wave of cracking, flakes get smaller
      for (i = 0; i < 80; i++) { p = hvInfo[i]; f = frac(time * 0.06 + p.k); q = f < 0.4 ? 1 : 1 + 0.25 * seg(f, 0.4, 0.55) - 0.95 * seg(f, 0.58, 0.8); y = lerp(5.2, 2.0, f); c = y > 2.6 ? 1 : lerp(0.35, 1, clamp01((y - 1.8) / 0.8)); dotR(hvF, i, HVX + p.x * c + (f > 0.4 && f < 0.6 ? 0.02 * Math.sin(time * 40 + i) : 0), y, HVZ + p.z + 0.1, p.a, p.b, p.a * 0.5, p.s * q + 0.02, 0.05 * q + 0.02, p.s * q + 0.02); if (i < 34) { f = frac(time * 0.3 + p.k * 3); dot(hvH, i, HVX + p.x * 0.9 + 0.1 * Math.sin(f * 8 + i), 5.6 - f * 3.0, HVZ + 0.28, 0.07 * Math.sin(f * PI) + 0.008); } } done(hvF, hvH);
      // jet mill: grains hit each other between the jets, only the fine ones pass the wheel
      jmW.rotation.y = time * 9; for (i = 0; i < 110; i++) { p = jmInfo[i]; f = frac(time * p.sp + p.k); if (f < 0.25) { q = f / 0.25; x = JMX + p.d * lerp(0.72, 0.05, q); y = 2.55 + 0.1 * Math.sin(i * 3); } else { q = (f - 0.25) / 0.75; a = p.a + q * 7; x = JMX + Math.cos(a) * lerp(0.08, 0.82, Math.sin(q * PI)); y = 2.55 + 1.9 * Math.sin(Math.min(1, q * 1.25) * PI * 0.5) * (q < 0.8 ? 1 : 1 - (q - 0.8) * 4.6); } dot(jmP, i, x, y, JMZ + 0.12 + 0.05 * Math.sin(i), p.s); if (i < 24) { f = frac(time * 2.2 + i / 24); s = i % 2 ? 1 : -1; dot(jmN, i, JMX + s * lerp(0.58, 0.02, f), 2.55 + 0.05 * Math.sin(i * 7) * f * 3, JMZ + 0.2, 0.03 + 0.035 * f); } if (i < 44) { f = frac(time * 0.5 * p.sp + p.k); a = p.a + f * 22; y = 5.3 - f * 3.0; q = y > 4.2 ? 0.55 : lerp(0.12, 0.55, (y - 2.2) / 2); dot(jmQ, i, CYX + Math.cos(a) * q, y, CYZ + 0.05 + Math.max(0, Math.sin(a)) * 0.1, 0.04); } } done(jmP, jmN, jmQ);
      // press, 10 s: powder falls in, the field turns the grains, the punch comes down, the block goes out
      t = time - Math.floor(time / 10) * 10; var al = t < 2.2 ? 0 : t < 3.6 ? seg(t, 2.2, 3.6) : 1, dn = seg(t, 3.8, 5.0) - seg(t, 6.6, 7.6), on = seg(t, 2.0, 2.4) - seg(t, 5.8, 6.2), sq = seg(t, 4.2, 5.0), up = seg(t, 7.2, 8.2) - seg(t, 9.6, 10); prU.position.y = -0.98 * dn; prL.position.y = 0;
      for (i = 0; i < 84; i++) { p = prInfo[i]; y = lerp(2.46, lerp(3.4, 3.0, sq), p.y + 0.06); if (t < 1.6) { f = clamp01(t / 1.6 * 1.5 - p.y * 0.5); y = lerp(3.9, y, f); } var th = p.a * (1 - al); dotR(prN, i, PRX + p.x, y, PRZ + 0.36 + p.z, 0, 0, th, t < 7.2 && !(t < 1.6 && clamp01(t / 1.6 * 1.5 - p.y * 0.5) === 0) ? 0.14 : 0.0001, 0.04, 0.034); } done(prN);
      prBlk.visible = t >= 5.0; prBlk.position.set(PRX + 1.9 * seg(t, 8.2, 9.4), 2.72 + 1.0 * up * (t < 9.4 ? 1 : 0), PRZ - 0.05 + 1.05 * seg(t, 8.2, 9.4)); if (t >= 9.4) prBlk.position.y = 1.62; if (t < 7.2) prBlk.position.z = PRZ - 0.1; prCoil.forEach(function (m) { m.emissive.setRGB(1, 0.42, 0.08); m.emissiveIntensity = 0.75 * on; }); prL1.forEach(function (m) { m.visible = on > 0.05; m.material.opacity = 0.9 * on; }); setGlow(prGlow, 0.35 * on);
      // sintering: the blocks glow and shrink, then cool down
      t = time - Math.floor(time / CYCLE) * CYCLE; q = seg(t, 1, 12) - 0.62 * seg(t, 20, 25) - 0.38 * seg(t, 32, 38); f = lerp(1.14, 0.93, seg(t, 9, 20)); if (t > 39.2) f = lerp(0.93, 1.14, (t - 39.2) / 0.8); sfB.forEach(function (b, k) { b.scale.setScalar(f); b.material.emissiveIntensity = 1.25 * q * (0.92 + 0.08 * Math.sin(time * 2 + k)); }); setGlow(sfGlow, 0.15 + 0.6 * q);
      // diffusion line
      dfB.forEach(function (b, k) { f = frac(time / 28 + k / 7); x = DFX0 + 0.4 + f * (DFX1 - DFX0 - 0.8); b.position.x = x; var ct = clamp01((x - 24.3) / 0.7), h = ss((x - 26.1) / 0.8) * (1 - ss((x - 28.6) / 0.8)), u = b.userData; u.y.visible = u.s1.visible = u.s2.visible = ct > 0.02; u.y.scale.x = Math.max(0.02, ct); u.y.position.x = -0.32 * (1 - ct) * -1; u.y.scale.y = u.s1.scale.x = u.s2.scale.x = 1 - 0.6 * ss((x - 26.6) / 2.2); u.m.emissiveIntensity = 1.1 * h; });
      for (i = 0; i < 30; i++) { p = dfInfo[i]; f = frac(time * 1.6 + p.k); dot(dfS, i, 24.35 + p.n * 0.35 + p.o * f, 2.25 - f * 0.7, DFZ + p.z * f, 0.028); } done(dfS);
      // wire saw: the block sinks through the wires; nickel bath
      f = frac(time / 14); q = seg(f, 0.08, 0.82) - seg(f, 0.9, 1); fiB.position.y = 2.38 - 0.76 * q; fiW.scale.y = Math.max(0.02, 1 - q); fiW.position.y = 0.375 + 0.375 * q + 0.0; fiR.forEach(function (r) { r.rotation.z = -time * 7; }); fiRack.position.x = 36.5 + 0.18 * Math.sin(time * 0.9);
      for (i = 0; i < 36; i++) { p = fiInfo[i]; f = frac(time * p.sp + p.k); dot(fiD, i, FIX + p.x, 1.95 - f * f * 1.1, FIZ + p.z, 0.035); if (i < 30) { f = frac(time * p.sp * 0.4 + p.k); q = Math.round((p.x + 0.6) / 1.2 * 4); dot(fiN, i, lerp(p.s > 0 ? 37.8 : 35.15, 36.5 - 0.9 + q * 0.45, f), p.y, FIZ + 0.98, 0.05); } } done(fiD, fiN);
      // magnetiser, 8 s: the bar fills, then the flash
      t = time - Math.floor(time / 8) * 8; f = t < 6 ? t / 6 : t < 6.25 ? 1 - (t - 6) / 0.25 : 0; mzBar.scale.x = Math.max(0.01, f * 2.2); mzBar.position.x = MZX - 1.1 + f * 1.1; f = t < 6 ? 0 : Math.exp(-(t - 6) * 2.2); mzL.forEach(function (m) { m.visible = f > 0.05; m.material.opacity = Math.min(1, f * 1.4); }); mzCoil.forEach(function (m) { m.emissive.setRGB(1, 0.5, 0.15); m.emissiveIntensity = f * 0.8; }); setGlow(mzGlow, f * 0.9); mzRot.rotation.y = 0.35 * ss(t / 1.2) * 0 + Math.floor(time / 8) * PI / 4 + PI / 4 * ss(t / 1.4);
      // motor, wind turbine and car
      moR.rotation.z = -time * 0.9; moC.forEach(function (m, k) { m.emissiveIntensity = 0.75 * Math.max(0, Math.sin(k / 24 * PI * 8 + time * 0.9 * 4)); }); wtB.rotation.z = -time * 0.8; wheels.forEach(function (w) { w.rotation.z = -time * 3; });
      lightR.position.set(35.3, 4.2, 0.2); lightR.intensity = 0.4 + 0.5 * (seg(time % CYCLE, 1, 12) - seg(time % CYCLE, 30, 38));
    }
    function updateBonded(time, t) {
      var i, p, f, a, q, x, y;
      for (i = 0; i < 46; i++) { p = rtInfo[i]; f = frac(time * p.sp * 1.2 + p.k); dot(rtV, i, RTX + p.x * (1 + 0.3 * f) + 0.08 * Math.sin(f * 8 + i), 2.9 + f * 3.0, RTZ + 0.1, p.s * (0.6 + 1.1 * f)); f = frac(time * 0.025 + p.k); dot(rtC, i, RTX + p.a, 5.98 - 0.1 * (i % 3), RTZ + p.z, 0.05 + 0.13 * f); } done(rtV, rtC);
      // melt spinner: the jet freezes on the fast wheel and flies off as ribbon
      setStream(msS, aV.set(MWX, 4.95, MWZ + 0.02), bV.set(MWX, MWY + MWR + 0.02, MWZ + 0.02), true); msW.rotation.z = -time * 14; setGlow(msGlow, 0.6 + 0.3 * flick(time, 4));
      for (i = 0; i < 90; i++) { p = msInfo[i]; f = frac(time * 0.9 + p.k); if (f < 0.12) { a = PI / 2 - f / 0.12 * 0.42; x = MWX + Math.cos(a) * (MWR + 0.02); y = MWY + Math.sin(a) * (MWR + 0.02); q = a - PI / 2; } else { q = (f - 0.12) / 0.88; x = lerp(MWX + 0.56, 17.1, q); y = lerp(MWY + 1.25, 3.55 + p.o * 0.35 * q, q) - 0.25 * q * q + 0.4 * q * (1 - q); if (q > 0.86) y -= (q - 0.86) * 9; q = -0.35 + p.a * q; } dotR(msF, i, x, y, MWZ + 0.02 + p.z, 0, 0, q, p.l * 1.5, 0.02, 0.09); msF.setColorAt(i, cT.copy(CH).lerp(CM, clamp01((f - 0.02) / 0.16))); } msF.instanceColor.needsUpdate = true; done(msF);
      // compounder
      csS.rotation.x = time * 3; for (i = 0; i < 40; i++) { p = csInfo[i]; f = frac(time * 0.12 + p.k); dot(csG, i, 25.6 + 0.2 + f * 0.0 + 0.3 * p.k + 0.5 * Math.min(1, f * 3), 2.7 - clamp01(f * 2.2) * 1.6, CSZ + p.z, f < 0.5 ? 0.07 : 0.0001); if (i < 26) { f = frac(time * 0.07 + p.k); dot(csM, i, CSX0 + 0.7 + f * 4.7, CSY - 0.42 + 0.12 * Math.sin(i * 3 + time * 3), CSZ + 0.4 + 0.1 * Math.sin(i), p.s); dot(csN, i, 22.3 + f * 3.0, CSY - 0.36 + 0.14 * Math.cos(i * 2 + time * 3), CSZ + 0.42 + 0.1 * Math.cos(i), p.s * (1 - f * 0.9)); } } done(csG, csM, csN);
      // moulding press, 5 s: closed 0 to 2.6, opens, a ring falls
      t = time - Math.floor(time / 5) * 5; q = seg(t, 2.6, 3.2) - seg(t, 4.3, 5); ijM.position.x = 0.8 * q; ijR.forEach(function (r, k) { if (k) { r.visible = false; return; } f = t - 3.0; r.visible = f > 0 && f < 1.3; r.position.set(32.35, Math.max(1.75, 2.9 - f * f * 3), IJZ + 0.0 + Math.min(1.2, f * 1.1) * 1.0); r.rotation.y = PI / 2 * (1 - clamp01(f * 1.2)); r.rotation.x = -PI / 2 * clamp01(f * 1.2); });
      // samarium-cobalt: hot, quenched, warm again for hours, then slowly down
      t = time - Math.floor(time / CYCLE) * CYCLE; f = track1([[0, 0], [7, 1], [13, 1], [15.5, 0.12], [18, 0.62], [28, 0.62], [32, 0.42], [40, 0.05]], t); cfB.forEach(function (m) { m.emissiveIntensity = 1.25 * f; }); setGlow(cfGlow, 0.65 * f); var bx = track1([[0, 14], [7, 50], [13, 84], [15.5, 96], [18, 116], [28, 170], [32, 196], [40, 242]], t), by = track1([[0, 146], [7, 24], [13, 24], [15.5, 120], [18, 62], [28, 62], [32, 88], [40, 118]], t); cfP.position.set(CFX - 0.2 + (bx / 256 - 0.5) * 3.4, 8.4 + (0.5 - by / 160) * 2.1, -7.5);
      sat.rotation.y = 0.35 * Math.sin(time * 0.25); sat.position.y = SAY + 0.12 * Math.sin(time * 0.7); for (i = 0; i < 40; i++) { p = saInfo[i]; f = frac(time * p.sp + p.k); dot(saJ, i, Math.cos(p.a) * p.r * (1 + f), -1.3 - f * 2.2, Math.sin(p.a) * p.r * (1 + f), 0.09 * (1 - f) + 0.01); } done(saJ);
      hd2.rotation.y = time * 5; lightR.position.set(CFX, 3.6, -1.0); lightR.intensity = 0.8 * f;
    }
    function update(time) {
      var t = time - Math.floor(time / CYCLE) * CYCLE, x;
      MSALTTOP.emissiveMap.offset.x = Math.sin(time * 0.25) * 0.08 + time * 0.012;
      if (opt.route === 'rock') updateRock(time); else if (opt.route === 'clay') updateClay(time); else updateRecycle(time);
      if (G.short.visible) updateShort(time);
      updateChem(time); setGlow(rtGlow, 0.45 + 0.2 * flick(time, 1));
      if (opt.cast === 'sinter') updateSinter(time, t); else updateBonded(time, t);
      x = track1([[0, 24], [12, 24], [20, 30], [30, 30], [40, 24]], t); setCrane(crane, x, 11.4, 1.0); crHook.position.set(x, 11.2, 1.0);
    }

    /* ---------- names, labels and pop-ups ---------- */
    var TAGS = {
      r_pit:    { box: [[-49.6, 0, -11.6], [-42.4, 7.2, -2.6]], name: 'Rock mine', label: 'Brown crystals with rare earths', pop: 'rm-ore', only: 'rock' },
      r_mill:   { box: [[-41.4, 3.2, -7.4], [-36.0, 8.0, -4.2]], name: 'Ball mill', label: 'Steel balls grind the rock to flour', pop: 'rm-flot', only: 'rock' },
      r_magsep: { box: [[-42.4, 0.2, 1.4], [-38.4, 4.9, 3.6]], name: 'Magnetic ring', label: 'Pulls out the iron grains', pop: 'rm-flot', only: 'rock' },
      r_float:  { box: [[-37.8, 0.2, -0.2], [-32.4, 4.6, 3.0]], name: 'Flotation', label: 'Bubbles lift the rare earth grains', pop: 'rm-flot', only: 'rock' },
      r_kiln:   { box: [[-34.8, 4.6, -7.2], [-26.8, 8.4, -4.0]], name: 'Acid kiln', label: 'Hot acid breaks the mineral', pop: 'rm-kiln', only: 'rock' },
      r_pond:   { box: [[-47.9, 0, 3.0], [-43.0, 1.3, 7.0]], name: 'Tailings pond', label: 'Where the fine sand settles', pop: 'rm-pond', only: 'rock', by: 1 },
      r_store:  { box: [[-31.0, 0, 1.8], [-27.0, 2.9, 5.0]], name: 'Covered store', label: 'For the residue with thorium', pop: 'rm-pond', only: 'rock', by: 1 },
      r_hill:   { box: [[-49.6, 0, -10.8], [-38.4, 9.4, -2.8]], name: 'Clay hill', label: 'Salt water washes the metals out', pop: 'rm-clay', only: 'clay' },
      r_basin:  { box: [[-37.5, 0, -8.4], [-31.5, 2.4, -1.1]], name: 'Collecting pond', label: 'A little metal in a lot of water', pop: 'rm-clay', only: 'clay' },
      r_carb:   { box: [[-31.0, 0.5, -6.4], [-27.4, 8.0, -3.0]], name: 'Carbonate tank', label: 'The metals fall out as white powder', pop: 'rm-clay', only: 'clay' },
      r_ek:     { box: [[-47.6, 0, 2.6], [-41.4, 2.8, 4.9]], name: 'Test plot', label: 'New: current pulls the metals out', pop: 'rm-clay', only: 'clay', by: 1 },
      r_old:    { box: [[-49.6, 0, -12.0], [-43.4, 4.6, -0.6]], name: 'Old motors and disks', label: 'Magnets that can be used again', pop: 'rm-drum', only: 'recycle' },
      r_drum:   { box: [[-41.2, 2.8, -6.8], [-32.4, 7.6, -2.6]], name: 'Hydrogen drum', label: 'Only the magnets fall to powder', pop: 'rm-drum', only: 'recycle' },
      r_sieve:  { box: [[-32.8, 0, -5.8], [-27.0, 5.0, -2.8]], name: 'Sieve', label: 'Powder below, coating flakes above', pop: 'rm-drum', only: 'recycle' },
      r_sorted: { box: [[-47.8, 0, 2.4], [-39.0, 1.9, 5.2]], name: 'Copper, aluminium, steel', label: 'Go to their own furnaces', pop: 'rm-drum', only: 'recycle', by: 1 },
      r_sludge: { box: [[-34.0, 0, 2.8], [-28.2, 1.4, 4.6]], name: 'Cutting sludge', label: 'Too dirty for the short way', pop: 'rm-drum', only: 'recycle', by: 1 },
      r_clean:  { box: [[-26.3, 0.5, -6.2], [-19.7, 5.8, -3.2]], name: 'Cleaning tanks', label: 'Iron and thorium fall out as mud', pop: 'rm-purify', only: ['rock', 'clay'] },
      r_leach:  { box: [[-26.3, 0.5, -6.2], [-19.7, 5.8, -3.2]], name: 'Leach tanks', label: 'Acid dissolves the sludge', pop: 'rm-drum', only: 'recycle' },
      r_sx:     { box: [[-26.5, 0, 1.6], [-9.6, 2.9, 4.3]], name: 'Separation hall', label: 'Oil and water sort the 15 twins', pop: 'rm-sx' },
      r_oxide:  { box: [[-18.8, 0.5, -6.3], [-10.6, 5.6, -3.4]], name: 'Oxide kiln', label: 'Pink crystals turn to violet powder', pop: 'rm-oxide' },
      r_cell:   { box: [[-10.0, 0.4, -7.0], [-5.2, 6.5, -2.4]], name: 'Electrolysis cell', label: 'Current makes neodymium metal', pop: 'rm-cell' },
      r_bars:   { box: [[-9.2, 0, 2.0], [-5.0, 1.4, 4.4]], name: 'Oxide and metal', label: 'Violet powder, silver bars', pop: 'rm-oxide', by: 1 },
      r_retort: { box: [[7.1, 0.4, -6.4], [10.3, 7.0, -3.1]], name: 'Vacuum furnace', label: 'Calcium makes dysprosium metal', pop: 'rm-retort', cast: 'sinter' },
      r_strip:  { box: [[11.0, 0.4, -6.8], [17.8, 8.6, -3.0]], name: 'Strip caster', label: 'Melt freezes on a copper drum', pop: 'rm-strip', cast: 'sinter' },
      r_hydro:  { box: [[18.4, 0.5, -6.0], [21.0, 6.6, -3.4]], name: 'Hydrogen vessel', label: 'The flakes crumble by themselves', pop: 'rm-hydro', cast: 'sinter' },
      r_jet:    { box: [[21.4, 0.5, -6.0], [25.8, 7.4, -3.6]], name: 'Jet mill', label: 'Grains break grains', pop: 'rm-hydro', cast: 'sinter' },
      r_press:  { box: [[26.2, 0.4, -6.2], [31.8, 8.9, -2.8]], name: 'Press', label: 'A field lines up every grain', pop: 'rm-press', cast: 'sinter' },
      r_sinter: { box: [[31.8, 1.4, -7.1], [38.8, 6.0, -2.9]], name: 'Sintering furnace', label: 'The blocks shrink and get dense', pop: 'rm-sinter', cast: 'sinter' },
      r_magnet: { box: [[39.2, 0.6, -6.4], [42.8, 6.4, -3.4]], name: 'Magnetiser', label: 'One flash and it is a magnet', pop: 'rm-magnet', cast: 'sinter' },
      r_diff:   { box: [[22.6, 0.8, 2.4], [29.6, 3.8, 4.4]], name: 'Diffusion', label: 'Dysprosium creeps along the borders', pop: 'rm-gbd', cast: 'sinter', by: 1 },
      r_cut:    { box: [[31.0, 0, 2.3], [38.3, 4.0, 4.6]], name: 'Cutting and coating', label: 'Wire saw, then a nickel bath', pop: 'rm-finish', cast: 'sinter', by: 1 },
      r_motor:  { box: [[42.9, 0.3, -5.6], [47.8, 5.8, -3.6]], name: 'Motor', label: 'Magnets turn in a ring of copper', pop: 'rm-car', cast: 'sinter' },
      r_car:    { box: [[41.9, 0, 3.0], [47.3, 2.2, 5.2]], name: 'Electric car', label: '1 to 2 kg of magnets', pop: 'rm-car', cast: 'sinter', by: 1 },
      r_wind:   { box: [[42.2, 7.6, -8.8], [45.6, 14.6, -7.2]], name: 'Wind turbine', label: 'Magnets in its generator', pop: 'rm-car', cast: 'sinter', by: 1 },
      r_smret:  { box: [[7.1, 0.4, -6.4], [10.3, 7.0, -3.1]], name: 'Vacuum furnace', label: 'Samarium rises as vapour', pop: 'rm-smco', cast: 'bonded' },
      r_spin:   { box: [[11.0, 0.4, -6.8], [18.4, 8.6, -3.0]], name: 'Melt spinner', label: 'Ribbon in a thousandth of a second', pop: 'rm-spin', cast: 'bonded' },
      r_mix:    { box: [[19.0, 0.3, -5.6], [27.4, 6.6, -3.6]], name: 'Mixing screw', label: 'Magnet powder meets nylon', pop: 'rm-spin', cast: 'bonded' },
      r_mould:  { box: [[28.0, 0, -5.9], [35.7, 5.2, -3.3]], name: 'Moulding press', label: 'Rings in their final shape', pop: 'rm-spin', cast: 'bonded' },
      r_smco:   { box: [[36.6, 0.4, -6.6], [40.3, 9.4, -3.1]], name: 'Samarium-cobalt furnace', label: 'Hot, cold, warm for many hours', pop: 'rm-smco', cast: 'bonded' },
      r_sat:    { box: [[41.2, 3.2, -6.0], [47.0, 8.4, -3.8]], name: 'Satellite', label: 'Heat and cold do not matter', pop: 'rm-smco', cast: 'bonded' },
      r_rings:  { box: [[24.3, 0, 2.4], [29.7, 1.3, 4.2]], name: 'Bonded rings', label: 'Many poles in one ring', pop: 'rm-magnet', cast: 'bonded', by: 1 },
      r_smblk:  { box: [[31.7, 0, 2.5], [35.8, 1.5, 4.1]], name: 'Samarium-cobalt blocks', label: 'Half of the weight is cobalt', pop: 'rm-smco', cast: 'bonded', by: 1 },
      r_small:  { box: [[36.6, 0, 2.4], [47.4, 2.8, 4.8]], name: 'What they become', label: 'Small motors and disk drives', pop: 'rm-spin', cast: 'bonded', by: 1 }
    };
    var BELOW = { r_magsep: 1, r_float: 1, r_pond: 1, r_store: 1, r_ek: 1, r_sorted: 1, r_sludge: 1, r_sx: 1, r_bars: 1, r_diff: 1, r_cut: 1, r_car: 1, r_rings: 1, r_smblk: 1, r_small: 1 };

    return {
      groups: G, TAGS: TAGS, BELOW: BELOW, BESIDE: {},
      set: function (route, cast) {
        opt.route = route; opt.cast = cast;
        ['rock', 'clay', 'recycle'].forEach(function (k) { G[k].visible = route === k; });
        G.sinter.visible = cast === 'sinter'; G.bonded.visible = cast === 'bonded'; G.short.visible = route === 'recycle' && cast === 'sinter';
        puSedM.color.setHex(route === 'recycle' ? 0x3a3c44 : 0x6b3414);
      },
      update: update
    };
  };
})();
