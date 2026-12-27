// m4metallurgy: the gold plant in 3D, the seventh plant of plant mode.
//   Left of Jerry:  rock:      open pit, ball mill, cyclones and spinning bowl, leach tanks, carbon tanks, stripping column and plating cell, tailings dam.
//                   heap:      heap with drip pipes, pond, filter, vacuum tower, zinc feeder and filter press, mud oven.
//                   tough:     pit and mill, then autoclave, roaster and bacteria tanks, carbon tanks, stripping column and plating cell.
//                   recycling: old phones and boards, shredder, copper furnace, old jewellery, assay furnace.
//   Right of Jerry: furnace for the raw bar, chlorine furnace and electrolysis cells (from ore), or acid reactors (from old gold), then
//                   bars:      casting wheel, stamp, vault, coins.
//                   jewel:     small continuous caster, rolling mill, leaf beating, rings, chip with gold wires, mirror of a space telescope.
// Drawn from simple shapes with the helpers of plant3d.js, which calls M4GoldPlant(kit) the first time
// "Gold" is chosen. Nothing is loaded from the internet.
(function () {
  'use strict';
  window.M4GoldPlant = function (K) {
    var THREE = K.THREE, V = K.V, rr = K.rr, rnd = K.rnd, ss = K.ss, seg = K.seg, frac = K.frac, lerp = K.lerp, clamp01 = K.clamp01;
    var track = K.track, track1 = K.track1, flick = K.flick, hot = K.hot, mesh = K.mesh, put = K.put;
    var boxM = K.boxM, cylM = K.cylM, beam = K.beam, pipe = K.pipe, railing = K.railing, sprite = K.sprite, setGlow = K.setGlow;
    var makeStream = K.makeStream, setStream = K.setStream, smoke = K.smoke, sparks = K.sparks;
    var conveyor = K.conveyor, pile = K.pile, gasPipe = K.gasPipe, stackBands = K.stackBands, between = K.between;
    var makeCanvas = K.makeCanvas, tex = K.tex, noisy = K.noisy, PUFF = K.PUFF, UNIT_BOX = K.UNIT_BOX, UNIT_CYL = K.UNIT_CYL;
    var CYCLE = K.CYCLE, PI = Math.PI;
    var tV = V(0, 0, 0), tV2 = V(0, 0, 0), aV = V(0, 0, 0), bV = V(0, 0, 0), tQ = new THREE.Quaternion(), tM = new THREE.Matrix4(), Q0 = new THREE.Quaternion(), UP = V(0, 1, 0);

    var G = {};
    ['both', 'mine', 'rock', 'tough', 'heap', 'recycle', 'cip', 'ore', 'refine', 'acid', 'bars', 'jewel'].forEach(function (k) { G[k] = new THREE.Group(); });
    var opt = { route: 'rock', cast: 'bars' };

    /* ---------- materials ---------- */
    // deeper colours than the bare numbers would give (three.js r147 takes them as linear light)
    function std(color, rough, metal, extra) { var m = K.std(color, rough, metal, extra), c = m.color; if (!m.map) c.setRGB(Math.pow(c.r, 1.7), Math.pow(c.g, 1.7), Math.pow(c.b, 1.7)); return m; }
    var M = {};
    Object.keys(K.M).forEach(function (k) { var o = K.M[k]; M[k] = std(o.color.getHex(), o.roughness, o.metalness, { map: o.map, side: o.side }); });
    var DS = THREE.DoubleSide;
    var A = {
      rock: std(0x8f877b, 0.95, 0), rockD: std(0x6f675d, 0.95, 0), stone: std(0x9d8465, 0.95, 0), stoneD: std(0x755f45, 0.95, 0), quartz: std(0xf6f1e6, 0.6, 0), sand: std(0xcdb27e, 0.96, 0), brown: std(0x9c8467, 0.95, 0), liner: std(0x26282b, 0.6, 0.1, { side: DS }), tail1: std(0xc9b594, 0.95, 0), tail2: std(0xb6a07e, 0.95, 0), grass: std(0x5fae48, 0.9, 0), wood: std(0x9a6a3c, 0.9, 0),
      gold: std(0xffb014, 0.28, 0.45, { side: DS }), goldD: std(0xd48a0a, 0.4, 0.4, { side: DS }), pyr: std(0xd9b84a, 0.35, 0.5), rust: std(0xb1452a, 0.9, 0), bug: std(0x7fd24a, 0.5, 0), carb: std(0x24211f, 0.85, 0.05), zinc: std(0xc3cfdd, 0.4, 0.5), mudD: std(0x4c3d2a, 0.9, 0), powder: std(0x9a6420, 0.9, 0),
      shell: std(0x5d6b7a, 0.5, 0.45, { side: DS }), brick: std(0xa4603f, 0.92, 0, { side: DS }), brickL: std(0xd9ad84, 0.92, 0, { side: DS }), steel: std(0xaab4be, 0.35, 0.7, { side: DS }), inox: std(0xd9dee2, 0.22, 0.8, { side: DS }), cu: std(0xd98255, 0.35, 0.65, { side: DS }), graph: std(0x3a3a40, 0.75, 0.1, { side: DS }),
      navy: std(0x2c4c74, 0.45, 0.35), navyD: std(0x2c4c74, 0.45, 0.35, { side: DS }), green: std(0x3e7d5a, 0.5, 0.3), greenD: std(0x3e7d5a, 0.5, 0.3, { side: DS }), orange: std(0xe0862e, 0.5, 0.2), redP: std(0xc23a2c, 0.5, 0.2), violet: std(0x5b4aa8, 0.5, 0.2), white: std(0xffffff, 0.9, 0), bag: std(0xe9ecee, 0.85, 0), ceramic: std(0xefe7d5, 0.9, 0),
      board: std(0x2e8a58, 0.6, 0.1), phone: std(0x23262d, 0.4, 0.2), screen: std(0x7fb4dc, 0.2, 0.1), dore: std(0xf0d582, 0.35, 0.4), silver: std(0xe6ecf2, 0.25, 0.6), red18: std(0xe58a58, 0.3, 0.45, { side: DS }), purple: std(0x9b52a8, 0.4, 0.3, { side: DS })
    };
    var WATER = std(0x2f86bd, 0.15, 0.1, { side: DS }), RIVER = std(0x8a6030, 0.3, 0.05), PULP = std(0xc2a67c, 0.6, 0, { side: DS }), PULPG = std(0xa9b988, 0.5, 0, { side: DS }), PREG = std(0x86c8a0, 0.2, 0.05, { side: DS }), BARREN = std(0xa8cfe6, 0.2, 0.05, { side: DS }), REDP = std(0xb0603c, 0.6, 0, { side: DS }), AUCL = std(0xf6c63c, 0.2, 0.05, { side: DS }), AUCLP = std(0xfbe9a8, 0.2, 0.05, { side: DS }), SALTB = std(0x94705c, 0.6, 0, { side: DS });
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
    var MELT = both(hot(1.1, 0xff9c1c)), SLAGM = both(hot(0.45, 0x6fae78)), COPM = both(hot(1.0, 0xff7a34));
    var CLG = std(0xd6d23a, 0.45, 0.15);
    var HEATER = hot(1.5, 0xff8a2c), GLOWWALL = both(hot(0.75, 0xf08a3a)), MELTTOP = hot(1.15, 0xffae34, meltTex('170,90,10', 22));
    var GOLD_STREAM = basic(3.0, 1.9, 0.55), FLAME = basic(1.9, 0.62, 0.1, 0.55);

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

    function board(w, h, txt, col, size) { return std(0xffffff, 0.9, 0, { map: tex(makeCanvas(192, 128, function (c, W, H) { c.fillStyle = '#eff2f4'; c.fillRect(0, 0, W, H); c.fillStyle = col; c.fillRect(0, H * 0.7, W, H * 0.12); c.fillStyle = '#37414c'; c.font = 'bold ' + size + 'px sans-serif'; c.textAlign = 'center'; c.fillText(txt, W / 2, H * 0.48); })) }); }
    function bag(parent, x, y, z, txt, col, size) { var m = mesh(new THREE.BoxGeometry(1.4, 1.3, 1.3), [A.bag, A.bag, A.bag, A.bag, board(1.4, 1.3, txt, col, size), A.bag]); return put(parent, m, x, y + 0.65, z); }

    function sign2(parent, x, y, z, s) { var m = std(0xffffff, 0.8, 0, { map: tex(makeCanvas(128, 128, function (c) { c.fillStyle = '#8b939c'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#f7c51e'; c.beginPath(); c.moveTo(64, 10); c.lineTo(120, 112); c.lineTo(8, 112); c.fill(); c.strokeStyle = '#1c1c20'; c.lineWidth = 5; c.stroke(); c.fillStyle = '#1c1c20'; c.beginPath(); c.moveTo(72, 34); c.lineTo(46, 74); c.lineTo(62, 74); c.lineTo(54, 102); c.lineTo(82, 62); c.lineTo(66, 62); c.closePath(); c.fill(); })) }); return put(parent, mesh(new THREE.PlaneGeometry(s, s), m), x, y, z); }

    // rock face with white quartz veins and gold specks in them
    function veinFace(base) {
      return crystalFace(512, 130, base, function (c, w, h) {
        var k, j, x, y, x1; for (k = 0; k < 70; k++) { c.fillStyle = k % 2 ? 'rgba(60,54,48,0.5)' : 'rgba(180,170,155,0.5)'; c.beginPath(); x = rr(0, w); y = rr(0, h); c.ellipse(x, y, rr(3, 14), rr(2, 6), rr(0, 3), 0, 7); c.fill(); }
        for (k = 0; k < 7; k++) {
          x = w * (k + 0.5) / 7 + rr(-20, 20); x1 = x + rr(-50, 50); c.strokeStyle = 'rgba(250,246,236,0.97)'; c.lineWidth = rr(9, 20); c.lineCap = 'round'; c.beginPath(); c.moveTo(x, -8); c.quadraticCurveTo((x + x1) / 2 + rr(-24, 24), h / 2, x1, h + 8); c.stroke();
          for (j = 0; j < 12; j++) { var q = rnd(), px = lerp(x, x1, q) + rr(-6, 6), py = q * h, r = rr(2.5, 6.5), n; c.fillStyle = '#ffc21f'; c.strokeStyle = 'rgba(120,80,0,0.8)'; c.lineWidth = 1.4; c.beginPath(); for (n = 0; n < 6; n++) c.lineTo(px + r * rr(0.7, 1) * Math.cos(n * 1.05), py + r * rr(0.7, 1) * Math.sin(n * 1.05)); c.closePath(); c.fill(); c.stroke(); }
        }
      });
    }
    /* ======================================================================
       MINE AND MILL (rock and tough ore)
       ====================================================================== */
    (function () {
      var g = G.mine, X0 = -49.6, X1 = -42.4, S = [[-11.6, -8.4, 5.6], [-8.4, -5.6, 3.8], [-5.6, -2.6, 1.9]], i;
      S.forEach(function (s, i) { var F = veinFace(['#7f776b', '#877f73', '#787065'][i]); put(g, mesh(new THREE.BoxGeometry(X1 - X0, s[2], s[1] - s[0]), [F, A.rock, A.rock, A.rock, F, A.rock]), (X0 + X1) / 2, s[2] / 2, (s[0] + s[1]) / 2); });
      for (i = 0; i < 18; i++) { var s = S[i % 3], q = mesh(ICO, i % 3 ? A.quartz : A.rockD), r = rr(0.14, 0.34); q.scale.set(r, r * 0.7, r); put(g, q, rr(X0 + 0.5, X1 - 0.5), s[2] + r * 0.4, rr(s[0] + 0.5, s[1] - 0.3)); q.rotation.y = rr(0, 3); }
      var d = new THREE.Group(); put(d, boxM(1.4, 0.6, 1.0, A.orange), 0, 0.5, 0); put(d, boxM(0.6, 0.7, 0.8, M.dark), 0.3, 1.1, 0); [-0.45, 0.45].forEach(function (z) { put(d, boxM(1.7, 0.34, 0.26, M.dark), 0, 0.2, z); }); beam(d, V(-0.75, 0.3, 0.2), V(-0.75, 3.4, 0.2), 0.22, M.yellow); put(g, d, -45.4, 3.8, -7.0);
      truck(g, -46.4, -0.4, M.yellow, A.rock, 0.05); conveyor(g, V(-43.0, 0.8, -1.9), V(-41.0, 7.3, -5.8), 0.7, A.rock, { speed: 1.1 });
    })();
    var drillRod = put(G.mine, cylM(0.06, 0.06, 2.6, M.steel, 10), -46.15, 5.0, -6.8);
    // ---- ball mill ----
    var BMX0 = -40.8, BMX1 = -36.4, BMY = 5.0, BMZ = -5.6, mill;
    (function () {
      var g = G.mine; mill = drum(g, BMX0, BMX1, BMY, BMZ, 1.75, 0.2, A.navyD, A.steel, 0); [-1.75, 1.75].forEach(function (x) { tyre(mill, x, 1.92, 0.34, M.yellow); put(g, boxM(0.8, BMY - 1.9, 2.6, M.concrete), -38.6 + x, (BMY - 1.9) / 2, BMZ); });
      funnel(g, BMX0 - 0.4, BMY + 2.0, BMZ, 0.85, 0.3, 1.0, A.navyD); pipe(g, V(BMX0 - 0.4, BMY + 1.5, BMZ), V(BMX0 + 0.2, BMY + 0.3, BMZ), 0.22, M.steel); put(g, boxM(0.3, 3.8, 3.8, M.grey), BMX0 - 0.1, BMY, BMZ - 0.1); put(g, boxM(0.3, 3.8, 3.8, M.grey), BMX1 + 0.15, BMY, BMZ - 0.1);
      // cyclones on a frame behind: fine pulp goes on, coarse pulp comes back and passes the bowl
      layer(g, -36.6, -34.0, 7.5, 7.65, -10.6, -8.2, M.grey); [[-36.5, -10.5], [-34.1, -10.5], [-36.5, -8.3], [-34.1, -8.3]].forEach(function (p) { beam(g, V(p[0], 0, p[1]), V(p[0], 7.5, p[1]), 0.18, M.frame); });
      [-36.1, -35.3, -34.5].forEach(function (x) { put(g, cylM(0.38, 0.38, 0.7, A.green, 20), x, 9.3, -8.7); put(g, mesh(new THREE.CylinderGeometry(0.38, 0.1, 1.5, 20), A.green), x, 8.2, -8.7); pipe(g, V(x, 9.6, -8.7), V(x, 10.1, -8.7), 0.12, M.steel); }); pipe(g, V(-36.3, 10.1, -8.7), V(-34.2, 10.1, -8.7), 0.17, PULP);
      tube(g, [V(BMX1 + 0.3, BMY - 0.4, BMZ + 0.2), V(BMX1 + 0.9, BMY - 0.6, BMZ), V(BMX1 + 0.7, 6.6, -7.4), V(-36.5, 9.3, -8.5)], 0.15, PULP, 40);
      tube(g, [V(-35.3, 7.2, -8.6), V(-35.2, 5.4, -7.4), V(-35.2, 2.2, -3.4), V(-36.6, 4.6, 0.4), V(-38.3, 5.2, 2.2), V(-38.5, 4.2, 2.5)], 0.13, PULP, 60);
    })();
    bed(mill, 4.0, 1.54, -0.4, PULP); var mlB = swarm(mill, 60, M.steel, new THREE.SphereGeometry(1, 14, 10)), mlG = swarm(mill, 40, A.rock, ICO), mlA = swarm(mill, 24, A.gold, ICO), mlInfo = info(60, function (i) { return { x: rr(-1.9, 1.9), k: rnd(), sp: rr(0.35, 0.5), s: rr(0.11, 0.21), o: rr(-0.12, 0.12) }; });
    // ---- spinning bowl: heavy gold stays in the rings ----
    var BOX = -38.5, BOZ = 2.6, bowl = new THREE.Group();
    (function () {
      var g = G.mine, i; put(g, cylM(1.75, 1.75, 0.4, M.concrete, 34), BOX, 0.2, BOZ); cut(g, BOX, BOZ, [[0.9, 0.4], [1.62, 0.4], [1.62, 3.5], [1.5, 3.5], [1.5, 0.52], [0.9, 0.52]], A.navyD, A.navy); cut(g, BOX, BOZ, [[0, 0.9], [0.6, 0.9], [1.28, 3.0], [1.16, 3.05], [0.5, 1.05], [0, 1.05]], A.inox); pipe(g, V(BOX, 0.4, BOZ), V(BOX, 0.95, BOZ), 0.22, M.dark); put(g, bowl, BOX, 0, BOZ);
      for (i = 0; i < 6; i++) { var y = 1.22 + i * 0.3, r = 0.55 + (y - 1.05) * 0.33; hoopBack(g, BOX, y, BOZ, r, 0.035, A.steel); }
      pipe(g, V(BOX, 1.5, BOZ), V(BOX, 4.4, BOZ), 0.1, M.steel); [-1, 1].forEach(function (s) { pipe(g, V(BOX + s * 1.62, 1.6, BOZ - 0.1), V(BOX + s * 2.1, 1.6, BOZ - 0.4), 0.09, M.blue); }); layer(g, BOX + 1.75, BOX + 2.65, 0, 0.5, BOZ + 0.6, BOZ + 1.6, M.grey); pile(g, BOX + 2.2, BOZ + 1.1, 0.38, 0.4, A.gold, 1.0).position.y = 0.5;
    })();
    var boG = swarm(G.mine, 72, A.gold, ICO), boS = swarm(G.mine, 44, A.rock, ICO), boInfo = info(72, function (i) { return { r: i % 6, a: rr(0, 6.28), k: rnd(), sp: rr(0.5, 0.9), s: rr(0.045, 0.085) }; });
    // ---- a brown river with a sluice: gold by hand ----
    var SLX0 = -48.8, SLX1 = -44.4, SLZ = 5.0; G.river = new THREE.Group(); G.river.position.x = 1.6;
    (function () {
      var g = G.river, i, x; layer(g, -49.8, -42.6, 0, 0.12, 2.6, 7.2, A.sand); layer(g, -49.8, -42.6, 0.1, 0.2, 2.9, 4.1, RIVER); for (i = 0; i < 26; i++) { var q = mesh(ICO, i % 2 ? A.rockD : A.stone), r = rr(0.1, 0.28); q.scale.set(r, r * 0.6, r); put(g, q, rr(-49.6, -42.8), 0.16, i % 2 ? rr(2.6, 2.9) : rr(4.1, 4.35)); }
      var a = new THREE.Group(), L = SLX1 - SLX0; put(g, a, (SLX0 + SLX1) / 2, 1.25, SLZ); a.rotation.z = -0.2; put(a, boxM(L, 0.1, 1.1, A.wood), 0, 0, 0); put(a, boxM(L, 0.42, 0.08, A.wood), 0, 0.2, -0.55); put(a, boxM(L, 0.16, 0.08, A.wood), 0, 0.08, 0.55); put(a, boxM(L - 0.1, 0.04, 1.0, BARREN), 0, 0.13, 0); for (i = 0; i < 9; i++) put(a, boxM(0.08, 0.2, 1.02, A.rockD), -L / 2 + 0.5 + i * 0.46, 0.14, 0);
      [[-48.2, 1.6], [-45.0, 0.95]].forEach(function (p) { [-0.45, 0.45].forEach(function (z) { beam(g, V(p[0], 0, SLZ + z), V(p[0], p[1], SLZ + z), 0.1, A.wood); }); }); funnel(g, SLX0 + 0.1, 2.35, SLZ, 0.7, 0.4, 0.6, A.wood);
      var pan = mesh(new THREE.CylinderGeometry(0.62, 0.3, 0.22, 26, 1, true), M.dark); pan.material.side = DS; put(g, pan, -43.5, 0.35, 5.6); put(g, cylM(0.31, 0.31, 0.03, A.sand, 24), -43.5, 0.28, 5.6); for (i = 0; i < 7; i++) { q = mesh(ICO, A.gold); q.scale.setScalar(0.05); put(g, q, -43.5 + rr(-0.2, 0.2), 0.32, 5.6 + rr(-0.2, 0.2)); }
    })();
    var slS = swarm(G.river, 60, A.rock, ICO), slG = swarm(G.river, 27, A.gold, ICO), slInfo = info(60, function () { return { k: rnd(), z: rr(-0.42, 0.42), s: rr(0.04, 0.08), sp: rr(0.35, 0.55) }; });

    /* ======================================================================
       LEACH TANKS (rock)
       ====================================================================== */
    var LTX = [-32.4, -28.5, -24.7], LTZ = -4.9, LTR = 1.75, ltStir = [];
    LTX.forEach(function (x, i) { var y = 5.6 - i * 0.35; tank(G.rock, x, LTZ, LTR, 0.6, y, y - 0.6, [PULP, std(0xb4ae7c, 0.6, 0, { side: DS }), PULPG][i], A.steel); ltStir.push(stirrer(G.rock, x, 1.3, y + 0.7, LTZ + 0.05, 1.05, A.orange)); if (i < 2) pipe(G.rock, V(x + 1.6, y - 0.7, LTZ - 0.6), V(LTX[i + 1] - 1.6, y - 0.85, LTZ - 0.6), 0.14, PULP); hoopBack(G.rock, x, 2.4, LTZ, LTR + 0.04, 0.06); hoopBack(G.rock, x, 4.2, LTZ, LTR + 0.04, 0.06); });
    (function () { var g = G.rock; layer(g, -34.4, -22.8, 6.5, 6.62, -7.6, -6.7, M.grey); for (var x = -34.2; x < -22.6; x += 3.7) beam(g, V(x, 0, -7.4), V(x, 6.5, -7.4), 0.18, M.frame); railing(g, V(-34.4, 6.62, -6.7), V(-22.8, 6.62, -6.7), 0.8); domed(g, -33.0, -11.2, 1.0, 0.8, 5.6, A.white); domed(g, -30.2, -11.2, 1.0, 0.8, 5.0, A.green); tube(g, [V(-34.2, 10.1, -8.7), V(-33.4, 9.4, -7.8), V(-33.0, 7.4, -6.0), V(-33.0, 5.7, -5.2)], 0.14, PULP, 30); tube(g, [V(-23.2, 4.2, LTZ - 0.5), V(-22.7, 4.6, LTZ - 0.5), V(-22.3, 4.4, LTZ - 0.5)], 0.14, PULPG, 14); })();
    var ltG = swarm(G.rock, 66, A.gold, ICO), ltO = swarm(G.rock, 72, basic(1, 1, 1, 0.65)), ltR = swarm(G.rock, 60, A.stoneD, ICO), ltInfo = info(72, function (i) { return { t: i % 3, x: rr(-1.5, 1.5), y: rr(1.1, 4.2), k: rnd(), sp: rr(0.2, 0.4), s: rr(0.07, 0.13), a: rr(0, 6) }; });

    /* ======================================================================
       TOUGH ORE: autoclave, roaster, bacteria tanks
       ====================================================================== */
    var AVX0 = -34.6, AVX1 = -28.2, AVY = 4.0, AVZ = -5.2, avS, avStir = [];
    (function () {
      var g = G.tough, i; avS = drum(g, AVX0, AVX1, AVY, AVZ, 1.9, 0.18, A.shell, A.brick, 0); [AVX0, AVX1].forEach(function (x, k) { var c = mesh(new THREE.SphereGeometry(1.9, 28, 14, 0, PI * 2, 0, PI / 2), A.navy); c.rotation.z = k ? -PI / 2 : PI / 2; c.scale.y = 0.55; put(g, c, x, AVY, AVZ); }); [-2.1, 0, 2.1].forEach(function (x) { tyre(avS, x, 1.98, 0.2, M.dark); }); [-2.2, 2.2].forEach(function (x) { put(g, boxM(0.8, 2.2, 2.8, M.concrete), -31.4 + x, 1.1, AVZ); });
      bed(avS, 6.3, 1.71, 0.35, REDP); [-1.05, 1.05].forEach(function (x) { put(avS, boxM(0.12, 2.0, 2.6, A.steel), x, -0.6, -0.1); });
      [-2.1, 0, 2.1].forEach(function (x) { avStir.push(stirrer(g, -31.4 + x, 2.9, 6.5, AVZ + 0.75, 0.6, A.orange)); }); domed(g, -34.0, -11.2, 1.1, 0.8, 6.6, M.blue); tube(g, [V(-34.0, 7.2, -11.2), V(-33.4, 8.4, -9.0), V(-32.4, 7.4, -6.6), V(-32.4, 5.9, -5.6)], 0.12, M.blue, 34);
      tube(g, [V(-34.2, 10.1, -8.7), V(-35.6, 9.0, -8.0), V(-36.0, 5.6, -6.0), V(-35.6, 4.2, AVZ)], 0.14, PULP, 34);
    })();
    var avP = swarm(avS, 60, A.pyr, OCT), avR = swarm(avS, 60, A.rust, ICO), avG = swarm(avS, 40, A.gold, ICO), avO = swarm(avS, 60, basic(1.3, 0.8, 0.7, 0.7)), avInfo = info(60, function () { return { k: rnd(), y: rr(-0.55, 0.2), sp: rr(0.03, 0.05), q: rr(0.4, 0.8), a: rr(0, 6), s: rr(0.1, 0.17) }; });
    var ROX = -24.8, ROZ = -5.2;
    (function () {
      var g = G.tough, i; put(g, cylM(1.8, 1.8, 0.6, M.concrete, 34), ROX, 0.3, ROZ); cut(g, ROX, ROZ, [[0, 0.6], [1.5, 0.6], [1.5, 7.0], [1.0, 7.9], [0.4, 8.1], [0.4, 7.95], [0.9, 7.75], [1.22, 6.95], [1.22, 1.6], [0, 1.6]], A.brick, A.brickL); fill(g, ROX, ROZ, 1.21, 1.6, 3.9, both(hot(0.85, 0xf0642a))); for (i = 0; i < 5; i++) hoopBack(g, ROX, 1.6 + i * 1.2, ROZ, 1.54, 0.06);
      pipe(g, V(ROX - 1.5, 1.1, ROZ - 0.6), V(ROX - 2.2, 1.1, ROZ - 1.4), 0.24, M.blue); pipe(g, V(ROX, 8.0, ROZ), V(ROX, 9.6, ROZ), 0.32, M.light); pipe(g, V(ROX, 9.6, ROZ), V(ROX, 9.6, -10.6), 0.32, M.light); domed(g, ROX, -11.2, 1.2, 0.8, 8.8, A.green); put(g, cylM(0.34, 0.5, 14.2, M.light, 20), -21.8, 7.1, -11.8); stackBands(g, -21.8, -11.8, 14.2, 0.38); pipe(g, V(ROX + 1.1, 8.2, -11.2), V(-22.1, 8.2, -11.7), 0.26, M.light);
    })();
    var roG = swarm(G.tough, 90, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }), ICO), roA = swarm(G.tough, 26, A.gold, ICO), roGlow = put(G.tough, sprite('#ff8a3a', 4.6, 0.5), ROX, 2.8, ROZ + 0.6), roInfo = info(90, function () { return { x: rr(-1.05, 1.05), k: rnd(), sp: rr(0.25, 0.5), a: rr(0, 6), s: rr(0.07, 0.13) }; }), roSmoke = smoke(G.tough, V(-21.8, 14.4, -11.8), { n: 6, life: 7, rise: 5, spread: 0.8, size: 2.0, opacity: 0.12, windX: 0.9 });
    var BGX = [-34.1, -30.7, -27.3], BGZ = 2.5, BGR = 1.4, bgStir = [];
    BGX.forEach(function (x, i) { tank(G.tough, x, BGZ, BGR, 0.4, 3.5, 3.0, [std(0xc9b05a, 0.6, 0, { side: DS }), std(0xc08a4c, 0.6, 0, { side: DS }), REDP][i], A.inox); bgStir.push(stirrer(G.tough, x, 0.9, 4.0, BGZ + 0.03, 0.8, A.green)); if (i < 2) pipe(G.tough, V(x + 1.3, 2.8, BGZ - 0.5), V(BGX[i + 1] - 1.3, 2.6, BGZ - 0.5), 0.11, PULP); });
    var bgB = swarm(G.tough, 90, A.bug), bgP = swarm(G.tough, 54, A.pyr, OCT), bgG = swarm(G.tough, 45, A.gold, ICO), bgInfo = info(90, function (i) { return { t: i % 3, x: rr(-1.15, 1.15), y: rr(0.7, 2.7), a: rr(0, 6), k: rnd(), s: rr(0.12, 0.2) }; });

    /* ======================================================================
       CARBON TANKS, STRIPPING COLUMN, PLATING CELL, TAILINGS DAM (rock and tough ore)
       ====================================================================== */
    var CTX = [-20.7, -17.4, -14.1], CTZ = -4.9, CTR = 1.5, ctStir = [];
    CTX.forEach(function (x, i) { tank(G.cip, x, CTZ, CTR, 0.6, 4.9, 4.3, [PULPG, std(0xb8b080, 0.6, 0, { side: DS }), PULP][i], A.steel); ctStir.push(stirrer(G.cip, x, 1.2, 5.5, CTZ + 0.05, 0.85, A.violet)); if (i < 2) { pipe(G.cip, V(x + 1.4, 4.0, CTZ - 0.7), V(CTX[i + 1] - 1.4, 3.9, CTZ - 0.7), 0.13, PULP); tube(G.cip, [V(CTX[i + 1] - 0.4, 4.2, CTZ - 0.9), V(CTX[i + 1] - 0.9, 5.9, CTZ - 1.0), V(x + 0.9, 5.9, CTZ - 1.0), V(x + 0.4, 4.4, CTZ - 0.9)], 0.1, A.carb, 26); } });
    (function () { var g = G.cip; tube(g, [V(-20.7, 4.4, CTZ - 0.8), V(-20.4, 6.6, -6.6), V(-19.4, 9.6, -8.0), V(-13.4, 9.6, -8.0), V(-11.6, 9.4, -6.6), V(-11.3, 8.6, -5.0)], 0.12, A.carb, 50); domed(g, -16.6, -11.0, 1.1, 0.8, 5.6, A.white); tube(g, [V(-12.8, 3.9, CTZ), V(-12.6, 3.6, -3.0), V(-12.6, 4.4, 0.6), V(-12.7, 3.6, 2.4)], 0.13, PULP, 30); })();
    var ctC = swarm(G.cip, 84, A.carb, ICO), ctG = swarm(G.cip, 168, A.gold), ctA = swarm(G.cip, 40, basic(1.6, 1.15, 0.2)), ctInfo = info(84, function (i) { return { t: i % 3, x: rr(-1.25, 1.25), y: rr(1.0, 4.0), a: rr(0, 6), k: rnd(), s: rr(0.12, 0.17) }; });
    // ---- stripping column ----
    var STX = -11.3, STZ = -4.9;
    (function () {
      var g = G.cip, i; put(g, cylM(1.2, 1.2, 0.5, M.concrete, 30), STX, 0.25, STZ); cut(g, STX, STZ, [[0, 0.9], [0.5, 0.9], [0.92, 1.5], [0.92, 7.6], [0.5, 8.2], [0, 8.3], [0, 8.16], [0.45, 8.07], [0.8, 7.55], [0.8, 1.55], [0.45, 1.02], [0, 1.02]], A.inox); fill(g, STX, STZ, 0.79, 1.55, 7.5, PREG); legs(g, STX, STZ, 0.95, 1.6, M.frame, 0.16); [2.6, 4.6, 6.6].forEach(function (y) { hoopBack(g, STX, y, STZ, 0.96, 0.05); });
      var m = swarm(g, 170, A.carb, ICO); for (i = 0; i < 170; i++) dot(m, i, STX + rr(-0.7, 0.7), 1.75 + i / 170 * 5.5, STZ + rr(0.0, 0.1), rr(0.09, 0.14)); m.instanceMatrix.needsUpdate = true;
      put(g, boxM(1.8, 2.4, 1.5, A.redP), -11.3, 1.2, -9.4); put(g, boxM(0.9, 0.9, 0.05, HEATER), -11.3, 1.1, -8.62); tube(g, [V(-11.3, 1.4, -8.7), V(-11.9, 0.8, -7.4), V(-11.6, 0.6, -5.6), V(STX, 0.9, STZ)], 0.11, PREG, 24); tube(g, [V(STX, 8.25, STZ), V(STX + 0.4, 9.0, STZ), V(-9.4, 8.4, -5.4), V(-9.0, 4.6, -5.4), V(-9.0, 3.4, -5.2)], 0.11, PREG, 36);
    })();
    var stG = swarm(G.cip, 60, A.gold), stInfo = info(60, function () { return { x: rr(-0.65, 0.65), k: rnd(), sp: rr(0.1, 0.2), s: rr(0.05, 0.075) }; });
    // ---- plating cell with steel wool ----
    var EWX0 = -9.6, EWX1 = -5.1, EWZ = -4.9, ewW = [];
    (function () {
      var g = G.cip, i, x; for (i = 0; i < 2; i++) [-5.8, -4.0].forEach(function (z) { beam(g, V(EWX0 + 0.3 + i * 3.9, 0, z), V(EWX0 + 0.3 + i * 3.9, 1.0, z), 0.2, M.frame); }); tray(g, EWX0, EWX1, 1.0, 3.3, -6.0, -3.9, 0.12, A.bag); layer(g, EWX0 + 0.12, EWX1 - 0.12, 1.12, 2.95, -5.88, -4.3, PREG);
      for (i = 0; i < 5; i++) { x = EWX0 + 0.4 + i * 0.93; put(g, boxM(0.09, 2.3, 1.5, M.dark), x, 2.4, -4.95); if (i < 4) { var w = new THREE.Group(); put(g, w, x + 0.46, 2.1, -4.9); put(w, boxM(0.28, 1.55, 1.3, A.steel), 0, 0, 0); put(w, boxM(0.06, 1.0, 0.06, M.dark), 0, 1.2, 0); ewW.push(w); } }
      layer(g, EWX0 + 0.2, EWX1 - 0.2, 3.62, 3.72, -5.5, -5.36, A.cu); layer(g, EWX0 + 0.2, EWX1 - 0.2, 3.62, 3.72, -4.6, -4.46, A.cu); put(g, boxM(2.6, 3.2, 1.5, M.grey), -7.4, 1.6, -9.6); sign2(g, -7.4, 2.2, -8.83, 0.9); [-8.2, -6.6].forEach(function (x) { tube(g, [V(x, 3.2, -9.0), V(x, 4.6, -8.0), V(x, 4.4, -6.2), V(x, 3.7, -5.5)], 0.08, A.cu, 20); });
    })();
    var ewG = swarm(G.cip, 160, A.gold, ICO), ewI = swarm(G.cip, 32, basic(1.7, 1.2, 0.2)), ewInfo = info(160, function (i) { return { c: i % 4, s: i % 8 < 4 ? -1 : 1, y: rr(1.4, 2.8), z: rr(-0.2, 0.68), k: rnd(), r: rr(0.05, 0.1) }; });
    // ---- cyanide is destroyed, then the dam ----
    var DTX = -12.7, DTZ = 3.2, DMX0 = -25.4, DMX1 = -15.0;
    (function () {
      var g = G.cip, i, z0 = 1.8, z1 = 5.0; tank(g, DTX, DTZ, 1.15, 0.4, 3.1, 2.7, std(0xb9c6b0, 0.5, 0, { side: DS }), A.green); tube(g, [V(DTX - 1.0, 2.4, DTZ - 0.3), V(-14.4, 2.9, DTZ - 0.3), V(-15.4, 2.4, DTZ - 0.2), V(-15.9, 1.95, DTZ - 0.2)], 0.12, PULP, 20);
      function prism(pts, mat) { var s = new THREE.Shape(); pts.forEach(function (p, i) { if (i) s.lineTo(p[0], p[1]); else s.moveTo(p[0], p[1]); }); return put(g, mesh(new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false }), mat), 0, 0, z0); }
      layer(g, DMX0 - 0.1, DMX1 + 0.1, 0, 0.1, z0, z1 + 0.02, A.liner); prism([[DMX0, 0.1], [DMX0 + 2.2, 1.9], [DMX0 + 2.7, 1.9], [DMX0 + 3.9, 0.1]], A.brown); prism([[DMX1, 0.1], [DMX1 - 1.0, 1.9], [DMX1 - 1.4, 1.9], [DMX1 - 1.9, 0.1]], A.brown);
      prism([[DMX0 + 3.9, 0.1], [DMX0 + 3.45, 0.75], [DMX1 - 1.65, 0.75], [DMX1 - 1.9, 0.1]], A.tail2); prism([[DMX0 + 3.45, 0.75], [DMX0 + 3.15, 1.25], [DMX1 - 1.55, 1.45], [DMX1 - 1.65, 0.75]], A.tail1); prism([[DMX0 + 3.15, 1.25], [DMX0 + 2.9, 1.62], [DMX1 - 1.5, 1.62], [DMX1 - 1.55, 1.45]], WATER); for (i = 0; i < 5; i++) { var f = mesh(new THREE.IcosahedronGeometry(rr(0.16, 0.26), 0), A.grass); f.scale.y = 0.6; put(g, f, DMX0 + 0.5 + i * 0.36, 0.45 + i * 0.3, rr(2.2, 4.6)); }
    })();
    var dtB = swarm(G.cip, 40, basic(1, 1, 1, 0.7)), dtInfo = info(40, function () { return { x: rr(-0.95, 0.95), k: rnd(), sp: rr(0.35, 0.6), s: rr(0.05, 0.09) }; }), dtRot = stirrer(G.cip, DTX, 0.9, 3.6, DTZ + 0.03, 0.65, A.navy);

    /* ======================================================================
       HEAP: drip pipes, pond, filter, vacuum tower, zinc, filter press, mud oven
       ====================================================================== */
    var HPZ0 = -11.4, HPZ1 = -2.6, HP = [[-49.6, 0.3], [-35.9, 0.3], [-37.3, 2.5], [-38.7, 2.5], [-40.0, 4.7], [-41.4, 4.7], [-42.7, 6.9], [-49.6, 6.9]];
    function hpTop(x) { if (x < -42.7) return 6.9; if (x < -41.4) return lerp(6.9, 4.7, (x + 42.7) / 1.3); if (x < -40.0) return 4.7; if (x < -38.7) return lerp(4.7, 2.5, (x + 40.0) / 1.3); if (x < -37.3) return 2.5; return lerp(2.5, 0.3, clamp01((x + 37.3) / 1.4)); }
    (function () {
      var g = G.heap, i, x, y, s = new THREE.Shape(); HP.forEach(function (p, i) { if (i) s.lineTo(p[0], p[1]); else s.moveTo(p[0], p[1]); }); put(g, mesh(new THREE.ExtrudeGeometry(s, { depth: HPZ1 - HPZ0, bevelEnabled: false }), A.stone), 0, 0, HPZ0); layer(g, -49.8, -35.2, 0.05, 0.3, HPZ0 - 0.2, HPZ1 + 0.5, A.liner);
      var a = swarm(g, 330, A.stoneD, ICO), b = swarm(g, 170, A.quartz, ICO); for (i = 0; i < 330; i++) { x = rr(-49.5, -36.2); y = rr(0.36, Math.max(0.42, hpTop(x) - 0.1)); dot(a, i, x, y, HPZ1 - 0.02, rr(0.1, 0.26), rr(0.08, 0.2), 0.07); if (i < 170) { x = rr(-49.5, -36.2); y = rr(0.36, Math.max(0.42, hpTop(x) - 0.1)); dot(b, i, x, y, HPZ1, rr(0.06, 0.17), rr(0.05, 0.13), 0.06); } } a.instanceMatrix.needsUpdate = b.instanceMatrix.needsUpdate = true;
      [2.5, 4.7].forEach(function (y) { put(g, boxM(y > 3 ? 8.6 : 11, 0.05, 0.05, A.rockD), y > 3 ? -45.3 : -44.1, y, HPZ1 + 0.02); });
      for (i = 0; i < 6; i++) { var z = HPZ1 - 0.35 - i * 1.55; pipe(g, V(-49.4, 7.08, z), V(-42.9, 7.08, z), 0.07, M.dark); pipe(g, V(-41.3, 4.86, z), V(-40.1, 4.86, z), 0.07, M.dark); pipe(g, V(-38.6, 2.66, z), V(-37.4, 2.66, z), 0.07, M.dark); } tube(g, [V(-43.0, 7.08, HPZ1 - 0.35), V(-41.4, 5.0, HPZ1 - 0.35), V(-40.0, 4.86, HPZ1 - 0.35), V(-38.7, 2.8, HPZ1 - 0.35), V(-37.4, 2.66, HPZ1 - 0.35), V(-35.4, 1.2, HPZ1 - 0.1)], 0.08, BARREN, 40);
      truck(g, -46.6, 1.0, M.yellow, A.stone, 0.05); conveyor(g, V(-41.6, 0.9, 1.6), V(-44.0, 8.2, -3.4), 0.8, A.stone, { speed: 1.1 }); beam(g, V(-43.4, 0, -1.6), V(-43.4, 6.6, -2.4), 0.2, M.frame);
      // pond
      layer(g, -34.7, -30.6, 0, 0.25, -8.4, -1.6, A.sand); [[-34.7, -34.35, -8.4, -1.6], [-30.95, -30.6, -8.4, -1.6], [-34.7, -30.6, -8.4, -8.05], [-34.7, -30.6, -1.95, -1.6]].forEach(function (b, k) { layer(g, b[0], b[1], 0.25, k === 3 ? 0.7 : 0.95, b[2], b[3], A.liner); }); layer(g, -34.35, -30.95, 0.25, 0.66, -8.05, -1.95, PREG); tube(g, [V(-35.4, 0.4, -3.6), V(-34.9, 1.1, -3.7), V(-34.2, 1.0, -3.8)], 0.14, PREG, 14); pipe(g, V(-31.6, 0.6, -6.8), V(-31.6, 1.8, -6.8), 0.12, M.steel); put(g, boxM(0.7, 0.6, 0.7, A.orange), -31.6, 2.0, -6.8); tube(g, [V(-31.4, 1.8, -6.8), V(-30.6, 4.4, -6.4), V(-29.4, 5.2, -5.4), V(-28.9, 4.7, -5.0)], 0.12, PREG, 28);
    })();
    var hpD = swarm(G.heap, 150, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 })), hpG = swarm(G.heap, 120, A.gold, ICO), hpW = swarm(G.heap, 18, basic(1, 1, 1, 0.35)), hpInfo = info(150, function () { var x = rr(-49.3, -36.9); return { x: x, d: rr(0, 1.6), k: rnd(), sp: rr(0.06, 0.1), a: rr(0, 6), s: rr(0.065, 0.105), y: rr(0.5, Math.max(0.6, hpTop(x) - 0.3)), z: rr(-7.6, -2.3) }; }), CB = new THREE.Color(0.55, 0.8, 0.95), CG = new THREE.Color(0.25, 0.75, 0.38), cT = new THREE.Color();
    var CFX = -28.3, CFZ = -4.9, VTX = -24.6, VTZ = -4.9, FPX0 = -20.2, FPX1 = -15.4, FPZ = -4.9;
    (function () {
      var g = G.heap, i; tank(g, CFX, CFZ, 1.45, 0.6, 4.8, 4.4, PREG, A.inox); for (i = 0; i < 6; i++) put(g, boxM(0.1, 2.7, 1.5, A.white), CFX - 1.0 + i * 0.4, 2.6, CFZ - 0.35);
      put(g, cylM(1.2, 1.2, 0.5, M.concrete, 30), VTX, 0.25, VTZ); cut(g, VTX, VTZ, [[0, 0.5], [1.0, 0.5], [1.0, 8.6], [0.6, 9.2], [0, 9.35], [0, 9.22], [0.55, 9.08], [0.88, 8.55], [0.88, 0.62], [0, 0.62]], A.navyD, A.steel); fill(g, VTX, VTZ, 0.87, 0.62, 2.0, PREG); for (i = 0; i < 6; i++) { cut(g, VTX, VTZ, [[0, 3.0 + i * 0.8], [0.85, 3.0 + i * 0.8], [0.85, 3.07 + i * 0.8], [0, 3.07 + i * 0.8]], M.light); } [2.6, 5.4, 8.2].forEach(function (y) { hoopBack(g, VTX, y, VTZ, 1.04, 0.06); });
      tube(g, [V(CFX + 0.9, 1.3, CFZ - 0.3), V(-26.6, 1.6, CFZ - 0.5), V(-26.3, 6.8, CFZ - 0.4), V(-25.8, 8.6, CFZ - 0.2), V(-25.2, 8.4, CFZ)], 0.11, PREG, 34); pipe(g, V(VTX, 9.3, VTZ), V(VTX, 10.2, VTZ), 0.18, M.light); pipe(g, V(VTX, 10.2, VTZ), V(VTX, 10.2, -9.6), 0.18, M.light); pipe(g, V(VTX, 10.2, -9.6), V(VTX, 2.2, -9.6), 0.18, M.light); put(g, cylM(0.7, 0.7, 1.7, A.orange, 24), VTX, 1.3, -9.6);
      // zinc feeder over a small cone
      funnel(g, -22.2, 5.4, -4.9, 0.95, 0.18, 1.5, A.zinc); pile(g, -22.2, -4.9, 0.65, 0.5, A.zinc, 1.0).position.y = 6.0; beam(g, V(-22.2, 0, -6.4), V(-22.2, 5.8, -6.4), 0.18, M.frame); cut(g, -22.2, -4.9, [[0, 1.4], [0.15, 1.4], [0.7, 2.4], [0.7, 3.0], [0.62, 3.0], [0.62, 2.44], [0.1, 1.5], [0, 1.5]], A.inox); fill(g, -22.2, -4.9, 0.6, 2.3, 2.7, PREG); pipe(g, V(-23.7, 1.2, -5.0), V(-22.8, 2.6, -5.0), 0.1, PREG); tube(g, [V(-22.2, 1.4, -4.9), V(-21.9, 0.8, -4.9), V(-20.9, 1.2, -4.9), V(FPX0 - 0.1, 2.4, -4.9)], 0.11, BARREN, 20);
      // filter press
      [[FPX0, -5.7], [FPX1, -5.7], [FPX0, -4.1], [FPX1, -4.1]].forEach(function (p) { beam(g, V(p[0], 0, p[1]), V(p[0], 2.2, p[1]), 0.2, M.frame); }); put(g, boxM(0.4, 2.0, 1.9, A.navy), FPX0, 3.0, FPZ); put(g, boxM(0.4, 2.0, 1.9, A.navy), FPX1, 3.0, FPZ); [-1.0, 1.0].forEach(function (z) { pipe(g, V(FPX0, 3.1, FPZ + z), V(FPX1, 3.1, FPZ + z), 0.09, M.steel); }); for (i = 0; i < 15; i++) put(g, boxM(0.16, 1.7, 1.7, i % 2 ? A.white : A.green), FPX0 + 0.55 + i * 0.25, 3.0, FPZ);
      tray(g, FPX0 + 0.4, FPX1 - 0.4, 0.2, 1.1, FPZ - 0.8, FPZ + 0.9, 0.08, A.steel); pile(g, -17.8, FPZ + 0.05, 0.75, 0.7, A.mudD, 2.0).position.y = 0.3;
      // barren solution goes back, mud oven
      tank(g, -12.0, -4.9, 1.6, 0.6, 5.0, 4.3, BARREN, A.steel); tube(g, [V(FPX1 + 0.2, 3.4, -5.4), V(-14.6, 3.8, -5.6), V(-13.6, 4.6, -5.6), V(-13.1, 4.4, -5.3)], 0.11, BARREN, 20); tube(g, [V(-11.0, 1.4, -5.6), V(-10.4, 2.6, -8.0), V(-11.6, 11.6, -8.2), V(-20, 11.8, -8.2), V(-36, 11.8, -8.2), V(-41.4, 10.6, -8.0), V(-43.2, 7.6, -7.6), V(-43.6, 7.1, -7.4)], 0.13, BARREN, 90);
      layer(g, -9.6, -5.2, 0.8, 1.3, -6.2, -3.8, A.brickL); layer(g, -9.6, -5.2, 1.3, 3.0, -6.2, -5.85, A.brickL); layer(g, -9.6, -5.2, 3.0, 3.45, -6.2, -3.8, A.brickL); layer(g, -9.6, -9.2, 1.3, 3.0, -5.85, -3.8, A.brickL); layer(g, -5.6, -5.2, 1.3, 3.0, -5.85, -3.8, A.brickL); layer(g, -9.2, -5.6, 1.31, 2.99, -5.85, -5.82, both(hot(0.5, 0xe8803a))); [-9.3, -5.5].forEach(function (x) { layer(g, x - 0.2, x + 0.2, 0, 0.8, -6.0, -4.0, M.frame); }); for (i = 0; i < 3; i++) { layer(g, -9.0 + i * 1.12, -8.0 + i * 1.12, 1.4, 1.5, -5.4, -4.1, M.dark); pile(g, -8.5 + i * 1.12, -4.75, 0.42, 0.4, A.mudD, 1.0).position.y = 1.5; } pipe(g, V(-7.4, 3.45, -5.4), V(-7.4, 6.4, -5.6), 0.22, M.light); pipe(g, V(-7.4, 6.4, -5.6), V(-7.4, 6.4, -10.4), 0.22, M.light); put(g, boxM(1.8, 5.8, 1.6, M.grey), -7.4, 2.9, -10.6);
      put(g, boxM(4.6, 0.14, 1.5, A.wood), -26.4, 0.07, 3.2); for (i = 0; i < 4; i++) { put(g, cylM(0.48, 0.48, 1.2, i < 3 ? A.zinc : A.white, 22), -28.0 + i * 1.08, 0.74, 3.2); } put(g, mesh(new THREE.PlaneGeometry(0.62, 0.42), board(1, 1, 'ZINC', '#4c6480', 60)), -26.92, 0.8, 3.7);
    })();
    var vtD = swarm(G.heap, 70, basic(0.45, 0.95, 0.6)), vtO = swarm(G.heap, 40, basic(1.2, 0.5, 0.4, 0.8)), znD = swarm(G.heap, 40, A.zinc), znG = swarm(G.heap, 40, A.goldD), fpD = swarm(G.heap, 24, BARREN), fpM = swarm(G.heap, 30, A.mudD, UNIT_BOX), vtInfo = info(70, function () { return { x: rr(-0.75, 0.75), k: rnd(), sp: rr(0.4, 0.8), a: rr(0, 6) }; });

    /* ======================================================================
       OLD GOLD: phones and boards, shredder, copper furnace, old jewellery, assay
       ====================================================================== */
    (function () {
      var g = G.recycle, i, x, y, z, r; function phone(x, y, z, s, a, b, c) { var p = new THREE.Group(); put(p, boxM(0.72, 1.4, 0.12, A.phone), 0, 0, 0); put(p, boxM(0.62, 1.12, 0.02, A.screen), 0, 0.04, 0.065); put(p, cylM(0.05, 0.05, 0.02, A.gold, 10), 0, -0.62, 0.07); p.rotation.set(a, b, c); p.scale.setScalar(s); return put(g, p, x, y, z); }
      for (i = 0; i < 74; i++) { r = Math.sqrt(rnd()) * 2.9; var a = rr(0, 6.28); x = -46.2 + r * Math.cos(a) * 1.1; z = -6.6 + r * Math.sin(a) * 0.9; y = (1 - r / 3.0) * 2.7 + 0.25; phone(x, y, z, rr(0.8, 1.05), rr(-1.2, -0.2), rr(-0.6, 0.6), rr(-1.2, 1.2)); }
      for (i = 0; i < 12; i++) { var q = new THREE.Group(), k; put(q, boxM(1.9, 0.07, 1.3, A.board), 0, 0, 0); put(q, boxM(1.7, 0.08, 0.1, A.gold), 0, 0.005, 0.6); for (k = 0; k < 6; k++) put(q, boxM(rr(0.2, 0.45), 0.14, rr(0.2, 0.4), k % 2 ? A.phone : A.steel), rr(-0.7, 0.7), 0.1, rr(-0.45, 0.35)); q.rotation.set(rr(-0.12, 0.25), rr(-0.4, 0.4), rr(-0.12, 0.12)); put(g, q, -46.4 + (i % 3) * 1.6 - 1.4, 0.12 + Math.floor(i / 3) * 0.26, 0.2 + rr(-0.2, 0.2)); }
      conveyor(g, V(-43.6, 0.9, -3.6), V(-41.6, 7.4, -5.0), 1.0, A.phone, { speed: 0.9 });
      // copper furnace
      put(g, cylM(2.4, 2.4, 0.5, M.concrete, 36), -29.0, 0.25, -5.0); cut(g, -29.0, -5.0, [[0, 0.5], [2.1, 0.5], [2.1, 4.6], [1.3, 6.2], [0.6, 6.6], [0.6, 6.4], [1.2, 6.0], [1.75, 4.5], [1.75, 1.0], [0, 1.0]], A.brick, A.brickL); fill(g, -29.0, -5.0, 1.74, 1.0, 2.5, COPM); fill(g, -29.0, -5.0, 1.74, 2.5, 2.95, SLAGM); [1.6, 3.2, 4.5].forEach(function (y) { hoopBack(g, -29.0, y, -5.0, 2.15, 0.08); }); pipe(g, V(-29.0, 6.5, -5.4), V(-29.0, 9.0, -5.4), 0.45, M.light); pipe(g, V(-29.0, 9.0, -5.4), V(-29.0, 9.0, -11.0), 0.45, M.light); put(g, cylM(0.4, 0.55, 14.0, M.light, 20), -29.0, 7.0, -11.6); stackBands(g, -29.0, -11.6, 14.0, 0.44);
      conveyor(g, V(-37.6, 1.6, -5.0), V(-31.6, 5.6, -5.0), 0.8, A.board, { speed: 1.0 }); [[-31.6, 3.4], [-34.8, 2.4]].forEach(function (p) { beam(g, V(p[0], 0, -5.6), V(p[0], p[1] + 1.4, -5.6), 0.18, M.frame); });
      // sorted by the magnet and the air stream; copper plates
      [[-38.0, M.steel], [-34.9, A.navy]].forEach(function (p) { layer(g, p[0] - 1.3, p[0] + 1.3, 0, 0.12, 1.9, 4.3, M.frame); [[-1.3, -1.2], [1.2, 1.3]].forEach(function (b) { layer(g, p[0] + b[0], p[0] + b[1], 0.12, 0.8, 1.9, 4.3, M.frame); }); layer(g, p[0] - 1.3, p[0] + 1.3, 0.12, 0.8, 1.9, 2.0, M.frame); pile(g, p[0], 3.2, 1.0, 1.05, p[1], 1.05); });
      for (i = 0; i < 6; i++) put(g, boxM(0.14, 1.5, 1.5, A.cu), -30.4 + i * 0.42, 0.75, 3.0);
      // table with old jewellery
      layer(g, -24.6, -19.0, 1.5, 1.68, -6.2, -3.6, A.wood); [[-24.4, -6], [-19.2, -6], [-24.4, -3.8], [-19.2, -3.8]].forEach(function (p) { beam(g, V(p[0], 0, p[1]), V(p[0], 1.5, p[1]), 0.2, A.wood); });
      for (i = 0; i < 90; i++) { r = Math.sqrt(rnd()) * 1.35; a = rr(0, 6.28); y = (1 - r / 1.5) * 1.15 + 1.76; var t = mesh(new THREE.TorusGeometry(rr(0.16, 0.3), rr(0.035, 0.07), 8, 22), i % 5 === 0 ? A.silver : i % 4 === 0 ? A.red18 : A.gold); put(g, t, -22.4 + r * Math.cos(a) * 1.25, y, -4.9 + r * Math.sin(a) * 0.75); t.rotation.set(rr(0, 3), rr(0, 3), 0); }
      [-20.4, -19.7].forEach(function (x, k) { put(g, cylM(0.28, 0.28, 0.9, A.white, 18), x, 2.13, -5.2 + k * 0.7); });
      // small assay furnace with cups, and a balance
      layer(g, -9.9, -5.3, 1.2, 1.6, -6.0, -3.8, A.brickL); layer(g, -9.9, -5.3, 1.6, 3.2, -6.0, -5.7, A.brickL); layer(g, -9.9, -5.3, 3.2, 3.7, -6.0, -3.8, A.brickL); layer(g, -9.9, -9.4, 1.6, 3.2, -5.7, -3.8, A.brickL); layer(g, -5.8, -5.3, 1.6, 3.2, -5.7, -3.8, A.brickL); layer(g, -9.4, -5.8, 1.62, 3.18, -5.7, -5.66, GLOWWALL); [-9.6, -5.6].forEach(function (x) { layer(g, x - 0.2, x + 0.2, 0, 1.2, -5.8, -4.0, M.frame); }); for (i = 0; i < 8; i++) { var c = mesh(new THREE.CylinderGeometry(0.3, 0.24, 0.34, 20), A.ceramic); put(g, c, -9.0 + (i % 4) * 0.94, 1.78, -4.9 + Math.floor(i / 4) * 0.72); var bd = mesh(new THREE.SphereGeometry(0.11, 14, 10), hot(1.0, 0xffd27a)); put(g, bd, c.position.x, 1.98, c.position.z); }
      put(g, boxM(2.2, 0.9, 1.4, A.wood), -7.6, 0.45, 3.2); put(g, boxM(1.6, 0.12, 0.7, M.dark), -7.6, 0.96, 3.2); pipe(g, V(-7.6, 1.0, 3.2), V(-7.6, 2.5, 3.2), 0.05, A.goldD);
    })();
    var balA = new THREE.Group(); put(G.recycle, balA, -7.6, 2.5, 3.2); (function () { put(balA, boxM(1.9, 0.07, 0.07, A.goldD), 0, 0, 0); [-0.9, 0.9].forEach(function (x) { [-0.2, 0.2].forEach(function (d) { beam(balA, V(x, 0, 0), V(x + d, -0.85, 0), 0.02, M.dark); }); put(balA, cylM(0.34, 0.26, 0.07, A.goldD, 22), x, -0.88, 0); }); put(balA, mesh(new THREE.SphereGeometry(0.12, 14, 10), A.gold), -0.9, -0.76, 0); put(balA, cylM(0.12, 0.12, 0.2, M.steel, 14), 0.9, -0.76, 0); })();
    // ---- shredder ----
    var SHX = -39.6, SHY = 4.7, SHZ = -5.0, shR = [];
    (function () {
      var g = G.recycle, i, k; layer(g, SHX - 1.9, SHX + 1.9, SHY - 1.1, SHY + 1.1, SHZ - 1.4, SHZ - 1.25, A.green); layer(g, SHX - 2.0, SHX - 1.8, SHY - 1.1, SHY + 1.1, SHZ - 1.3, SHZ + 1.0, A.green); layer(g, SHX + 1.8, SHX + 2.0, SHY - 1.1, SHY + 1.1, SHZ - 1.3, SHZ + 1.0, A.green); funnel(g, SHX, SHY + 2.1, SHZ - 0.1, 2.1, 1.5, 1.6, A.greenD); [[-1.8, -1.1], [1.8, -1.1], [-1.8, 0.8], [1.8, 0.8]].forEach(function (p) { beam(g, V(SHX + p[0], 0, SHZ + p[1]), V(SHX + p[0], SHY - 1.1, SHZ + p[1]), 0.24, M.frame); });
      [-0.82, 0.82].forEach(function (x) { var r = new THREE.Group(), c = cylM(0.55, 0.55, 2.0, M.dark, 24); c.rotation.x = PI / 2; r.add(c); for (k = 0; k < 5; k++) for (i = 0; i < 6; i++) { var a = i * PI / 3 + k * 0.4, b = boxM(0.36, 0.24, 0.22, A.steel); put(r, b, Math.cos(a) * 0.66, Math.sin(a) * 0.66, -0.8 + k * 0.4); b.rotation.z = a + 0.35; } shR.push(put(g, r, SHX + x, SHY, SHZ)); });
      tray(g, SHX - 1.5, SHX + 1.7, 0.4, 1.3, SHZ - 1.0, SHZ + 0.9, 0.08, A.steel);
    })();
    var shP = swarm(G.recycle, 16, A.phone, UNIT_BOX), shB = swarm(G.recycle, 90, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }), UNIT_BOX), shF = swarm(G.recycle, 20, A.board, UNIT_BOX), shG = swarm(G.recycle, 50, basic(2.0, 1.3, 0.25)), shInfo = info(90, function (i) { return { x: rr(-0.7, 0.7), z: rr(-0.8, 0.8), k: rnd(), sp: rr(0.5, 0.9), a: rr(0, 6), c: i % 5 }; }), SHC = [new THREE.Color(0x2e8a58), new THREE.Color(0x30343c), new THREE.Color(0xffc21f), new THREE.Color(0xd98255), new THREE.Color(0xc3c9d0)];
    // ---- old jewellery melts in a coil ----
    var JCX = -15.2, JCZ = -4.9;
    (function () {
      var g = G.recycle, i; put(g, boxM(3.6, 1.4, 2.6, M.grey), JCX, 0.7, JCZ - 0.3); cut(g, JCX, JCZ, [[0, 1.5], [1.05, 1.5], [1.15, 4.2], [0.95, 4.2], [0.85, 1.75], [0, 1.75]], A.graph); fill(g, JCX, JCZ, 0.88, 1.75, 3.2, MELT, MELTTOP); for (i = 0; i < 7; i++) { hoopBack(g, JCX, 1.7 + i * 0.34, JCZ, 1.38, 0.1, A.cu); [-1, 1].forEach(function (s) { put(g, mesh(new THREE.SphereGeometry(0.1, 12, 8), A.cu), JCX + s * 1.38, 1.7 + i * 0.34, JCZ + 0.03); }); } put(g, boxM(2.4, 3.4, 1.4, A.navy), JCX, 1.7, -9.4); sign2(g, JCX, 2.2, -8.68, 0.8);
    })();
    var jcR = [], jcGlow = put(G.recycle, sprite('#ffb050', 4.2, 0.45), JCX, 3.4, JCZ + 0.6); for (var jcI = 0; jcI < 7; jcI++) { var jcT = mesh(new THREE.TorusGeometry(0.2, 0.05, 8, 22), jcI % 3 ? A.gold : A.red18); G.recycle.add(jcT); jcR.push(jcT); }

    /* ======================================================================
       ALL ROUTES: the raw bar. A tilting furnace pours into a stair of moulds
       ====================================================================== */
    var DFX = 8.7, DFY = 5.5, DFZ = -4.7, DMP = [[10.35, 3.75], [11.45, 3.0], [12.55, 2.25], [13.65, 1.5]];
    (function () {
      var g = G.both, i, T = -0.42, cr = new THREE.Group(); put(g, boxM(3.2, 0.4, 3.2, M.concrete), DFX, 0.2, DFZ); [-1.35, 1.35].forEach(function (x) { beam(g, V(DFX + x, 0.4, DFZ - 1.3), V(DFX + x * 0.9, DFY, DFZ - 1.3), 0.3, M.frame); }); pipe(g, V(DFX - 1.3, DFY, DFZ - 1.3), V(DFX + 1.3, DFY, DFZ - 1.3), 0.18, M.dark);
      put(g, cr, DFX, DFY, DFZ); cr.rotation.z = T; cut(cr, 0, 0, [[0, -1.25], [1.35, -1.25], [1.38, 1.05], [0.84, 1.05], [0.78, -0.7], [0, -0.7]], A.navyD, A.brickL); [-0.9, 0.7].forEach(function (y) { hoopBack(cr, 0, y, 0, 1.4, 0.07); });
      var c = Math.cos(T), s = Math.sin(T), P = function (x, y) { return [DFX + x * c - y * s, DFY + x * s + y * c]; }, a = P(-0.79, -0.7), b = P(0.79, -0.7), lip = P(0.84, 1.02), lv = lip[1] - 0.02, tl = P(-0.84, 1.05), sh = new THREE.Shape(), k = (lv - a[1]) / (tl[1] - a[1]), sl = lv - 0.24, k1 = (sl - a[1]) / (tl[1] - a[1]), k2 = (sl - b[1]) / (lip[1] - b[1]);
      sh.moveTo(a[0], a[1]); sh.lineTo(b[0], b[1]); sh.lineTo(lerp(b[0], lip[0], k2), sl); sh.lineTo(lerp(a[0], tl[0], k1), sl); sh.closePath(); put(g, mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.72, bevelEnabled: false }), MELT), 0, 0, DFZ - 0.66);
      sh = new THREE.Shape(); sh.moveTo(lerp(a[0], tl[0], k1), sl); sh.lineTo(lerp(b[0], lip[0], k2), sl); sh.lineTo(lip[0], lv); sh.lineTo(lerp(a[0], tl[0], k), lv); sh.closePath(); put(g, mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.72, bevelEnabled: false }), SLAGM), 0, 0, DFZ - 0.66);
      DMP.forEach(function (p, i) { tray(g, p[0] - 0.55, p[0] + 0.55, p[1] - 0.55, p[1], DFZ - 0.7, DFZ + 0.75, 0.09, M.dark); layer(g, p[0] - 0.46, p[0] + 0.46, p[1] - 0.46, p[1] - (i < 3 ? 0.22 : 0.3), DFZ - 0.6, DFZ + 0.66, i < 2 ? MELT : i === 2 ? both(hot(0.95, 0xe89a34)) : SLAGM); if (i < 3) layer(g, p[0] - 0.46, p[0] + 0.46, p[1] - 0.22, p[1] - 0.12, DFZ - 0.6, DFZ + 0.66, SLAGM); beam(g, V(p[0], 0, DFZ - 0.5), V(p[0], p[1] - 0.55, DFZ - 0.5), 0.2, M.frame); });
      funnel(g, DFX - 0.1, 8.6, DFZ, 1.7, 0.6, 1.3, M.light); pipe(g, V(DFX - 0.1, 9.2, DFZ), V(DFX - 0.1, 9.9, DFZ - 0.4), 0.4, M.light); pipe(g, V(DFX - 0.1, 9.9, DFZ - 0.4), V(DFX - 0.1, 9.9, -10.2), 0.4, M.light); put(g, boxM(2.2, 7.4, 2.0, M.grey), DFX - 0.1, 3.7, -11.0); put(g, cylM(0.34, 0.46, 13.0, M.light, 20), DFX + 2.6, 6.5, -11.4); stackBands(g, DFX + 2.6, -11.4, 13.0, 0.38); pipe(g, V(DFX + 1.0, 6.4, -11.0), V(DFX + 2.4, 6.4, -11.3), 0.28, M.light);
      // raw bars, and the green slag knocked off them
      put(g, boxM(3.6, 0.14, 1.7, A.wood), 9.0, 0.07, 3.0); for (i = 0; i < 6; i++) dbar(g, 8.1 + (i % 3) * 0.95, 0.14 + Math.floor(i / 3) * 0.42, 3.0, A.dore); pile(g, 12.2, 3.0, 0.85, 0.8, std(0x5e8a68, 0.4, 0.1), 1.2);
    })();
    // a cast bar: wider at the top
    function barGeo(w, h, d) { var s = new THREE.Shape(); s.moveTo(-w * 0.42, 0); s.lineTo(w * 0.42, 0); s.lineTo(w * 0.5, h); s.lineTo(-w * 0.5, h); s.closePath(); var q = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }); q.translate(0, 0, -d / 2); return q; }
    function dbar(parent, x, y, z, mat) { return put(parent, mesh(barGeo(0.8, 0.4, 1.3), mat), x, y, z); }
    var dfS = makeStream(G.both, 0.11, GOLD_STREAM, '#ffc060'), dfL = [0, 1, 2].map(function () { return makeStream(G.both, 0.07, GOLD_STREAM, '#ffc060'); }), dfGlow = put(G.both, sprite('#ffb040', 4.0, 0.5), 9.9, 5.6, DFZ + 0.8), dfFlame = swarm(G.both, 20, FLAME), dfSpark = sparks(G.both, 40, { origin: V(10.3, 3.8, DFZ + 0.1), dir: V(0.2, 1, 0.3), spread: 0.9, speed: 3.4, life: 0.8 });

    /* ======================================================================
       FROM ORE: chlorine furnace and electrolysis cells
       ====================================================================== */
    var CLX = 17.2, CLZ = -4.8;
    (function () {
      var g = G.refine, i; put(g, boxM(3.7, 1.2, 2.8, M.grey), CLX, 0.6, CLZ - 0.3); cut(g, CLX, CLZ, [[0, 1.25], [1.12, 1.25], [1.22, 4.7], [1.0, 4.7], [0.92, 1.5], [0, 1.5]], A.brickL); fill(g, CLX, CLZ, 0.94, 1.5, 3.5, MELT); fill(g, CLX, CLZ, 0.96, 3.5, 3.95, both(hot(0.55, 0xc98a5a))); fill(g, CLX, CLZ, 0.97, 3.95, 4.12, both(hot(0.5, 0x8fbf9a)));
      for (i = 0; i < 8; i++) { hoopBack(g, CLX, 1.5 + i * 0.37, CLZ, 1.45, 0.1, A.cu); [-1, 1].forEach(function (s) { put(g, mesh(new THREE.SphereGeometry(0.1, 12, 8), A.cu), CLX + s * 1.45, 1.5 + i * 0.37, CLZ + 0.03); }); }
      pipe(g, V(CLX, 1.75, CLZ + 0.12), V(CLX, 7.0, CLZ + 0.12), 0.09, A.ceramic); pipe(g, V(CLX, 7.0, CLZ + 0.12), V(CLX - 2.1, 7.0, CLZ + 0.12), 0.07, CLG); tube(g, [V(CLX - 2.1, 7.0, CLZ + 0.12), V(CLX - 2.6, 6.4, CLZ - 0.6), V(CLX - 2.6, 3.4, -8.2), V(CLX - 2.6, 2.7, -9.4)], 0.07, CLG, 30); [-3.1, -2.4, -1.7].forEach(function (x) { put(g, cylM(0.3, 0.3, 2.1, CLG, 18), CLX + x, 1.05, -9.6); put(g, cylM(0.1, 0.16, 0.3, M.dark, 12), CLX + x, 2.25, -9.6); });
      cut(g, CLX, CLZ - 0.05, [[1.5, 5.5], [1.6, 5.5], [0.65, 7.3], [0.65, 8.0], [0.55, 8.0], [0.55, 7.26]], M.light); pipe(g, V(CLX, 7.9, CLZ - 0.3), V(CLX, 9.0, CLZ - 0.3), 0.55, M.light); pipe(g, V(CLX, 9.0, CLZ - 0.3), V(CLX + 1.4, 9.0, -9.6), 0.4, M.light); domed(g, CLX + 1.5, -10.4, 1.1, 0.8, 8.0, A.green); put(g, cylM(0.3, 0.3, 2.6, M.light, 16), CLX + 1.5, 9.6, -10.4);
    })();
    var clB = swarm(G.refine, 60, basic(1.3, 1.6, 0.5, 0.75)), clA = swarm(G.refine, 48, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 })), clV = swarm(G.refine, 26, basic(0.9, 0.95, 0.6, 0.35)), clGlow = put(G.refine, sprite('#ffb040', 3.8, 0.45), CLX, 3.4, CLZ + 0.7), clInfo = info(60, function (i) { return { x: rr(-0.7, 0.7), k: rnd(), sp: rr(0.35, 0.6), s: rr(0.05, 0.1), a: rr(0, 6) }; });
    // ---- electrolysis: gold leaves the thick plates, sits down on the thin ones ----
    var WCX0 = 20.0, WCX1 = 26.0, WCZ = -4.8, wcA = [], wcC = [];
    (function () {
      var g = G.refine, i, x; for (i = 0; i < 2; i++) [-5.7, -4.0].forEach(function (z) { beam(g, V(WCX0 + 0.4 + i * 5.2, 0, z), V(WCX0 + 0.4 + i * 5.2, 1.0, z), 0.24, M.frame); }); tray(g, WCX0, WCX1, 1.0, 4.0, -6.0, -3.7, 0.2, A.ceramic); layer(g, WCX0 + 0.2, WCX1 - 0.2, 1.2, 3.55, -5.8, -4.35, AUCL); layer(g, WCX0 + 0.1, WCX1 - 0.1, 4.25, 4.36, -5.6, -5.45, A.cu); layer(g, WCX0 + 0.1, WCX1 - 0.1, 4.25, 4.36, -4.62, -4.48, A.cu);
      for (i = 0; i < 7; i++) { x = WCX0 + 0.65 + i * 0.785; var w = new THREE.Group(); put(g, w, x, 0, WCZ - 0.1); put(w, boxM(0.08, 0.7, 0.12, M.dark), 0, 3.95, 0); var p = put(w, boxM(1, 1.9, 1.5, i % 2 ? A.goldD : A.gold), 0, 2.6, 0.1); (i % 2 ? wcA : wcC).push({ x: x, p: p }); }
      put(g, boxM(2.8, 3.4, 1.5, M.grey), 23.0, 1.7, -9.8); sign2(g, 23.0, 2.3, -9.03, 0.9); [21.9, 24.1].forEach(function (x, k) { tube(g, [V(x, 3.4, -9.3), V(x, 5.2, -8.4), V(x, 5.0, -6.6), V(x, 4.36, k ? -4.6 : -5.5)], 0.09, A.cu, 24); }); layer(g, WCX0 + 0.2, WCX1 - 0.2, 6.6, 6.8, -5.9, -3.9, M.light); pipe(g, V(23.0, 6.8, -5.0), V(23.0, 8.6, -5.0), 0.3, M.light); pipe(g, V(23.0, 8.6, -5.0), V(19.4, 8.6, -10.2), 0.3, M.light);
      // front row: more small cells
      layer(g, 15.4, 26.0, 0.5, 0.66, 2.2, 4.4, A.wood); [15.6, 19.0, 22.4, 25.8].forEach(function (x) { [2.4, 4.2].forEach(function (z) { beam(g, V(x, 0, z), V(x, 0.5, z), 0.2, A.wood); }); });
      for (i = 0; i < 4; i++) { x = 16.0 + i * 2.6; tray(g, x, x + 2.0, 0.66, 1.9, 2.5, 4.0, 0.12, A.ceramic); layer(g, x + 0.12, x + 1.88, 0.78, 1.66, 2.62, 3.86, AUCL); layer(g, x + 0.1, x + 1.9, 2.02, 2.1, 2.86, 2.94, A.cu); for (var k = 0; k < 5; k++) { put(g, boxM(k % 2 ? 0.16 : 0.05, 0.85, 0.95, k % 2 ? A.goldD : A.gold), x + 0.3 + k * 0.35, 1.32, 3.25); put(g, boxM(0.04, 0.36, 0.06, M.dark), x + 0.3 + k * 0.35, 1.88, 2.9); } }
    })();
    var wcI = swarm(G.refine, 84, basic(1.9, 1.15, 0.08)), wcS = swarm(G.refine, 36, A.white, UNIT_BOX), wcT = swarm(G.refine, 60, A.gold, OCT), wcInfo = info(84, function (i) { return { s: i % 6, y: rr(1.8, 3.4), k: rnd(), sp: rr(0.1, 0.18), a: rr(0, 6) }; }), wcTi = info(60, function (i) { return { c: i % 4, s: i % 8 < 4 ? -1 : 1, y: rr(1.7, 3.5), z: rr(0.2, 0.8), r: rr(0.05, 0.11), k: rnd() }; });

    /* ======================================================================
       FROM OLD GOLD: three glass reactors
       ====================================================================== */
    var ACX = [16.4, 20.0, 23.6], ACZ = -4.7, ACR = 1.35, acStir = [];
    (function () {
      var g = G.acid, i, GL = clear(0xd6ecf4, 0.28), LQ = [both(std(0xe88a1c, 0.2, 0.05)), AUCL, std(0xe9e2c4, 0.3, 0.05, { side: DS })];
      ACX.forEach(function (x, k) {
        put(g, cylM(1.5, 1.5, 0.4, M.concrete, 34), x, 0.2, ACZ); cut(g, x, ACZ, [[0.0, 1.1], [0.7, 1.2], [ACR, 1.9], [ACR, 4.4], [0.9, 5.2], [0.4, 5.4], [0.4, 5.3], [0.84, 5.12], [ACR - 0.08, 4.36], [ACR - 0.08, 1.94], [0.67, 1.29], [0, 1.18]], GL, std(0xc4dfe9, 0.2, 0.1)); cut(g, x, ACZ, [[0, 1.19], [0.66, 1.3], [ACR - 0.09, 1.95], [ACR - 0.09, 3.9], [0, 3.9]], LQ[k]); legs(g, x, ACZ, 1.42, 2.3, M.frame, 0.14); hoopBack(g, x, 2.3, ACZ, 1.42, 0.07); hoopBack(g, x, 4.4, ACZ, 1.4, 0.07);
        if (k !== 1) { acStir.push(stirrer(g, x, 1.7, 6.0, ACZ + 0.03, 0.7, A.violet)); }
        tube(g, [V(x + 0.5, 5.2, ACZ - 0.4), V(x + 0.6, 6.8, ACZ - 0.8), V(x + 0.6, 8.0, -7.0), V(x + 0.6, 8.0, -8.0)], 0.18, M.light, 24);
      });
      pipe(g, V(16.4, 8.0, -8.0), V(25.4, 8.0, -8.0), 0.34, M.light); domed(g, 25.2, -10.6, 1.1, 0.8, 8.0, A.green); pipe(g, V(25.2, 8.0, -8.0), V(25.2, 8.0, -10.0), 0.34, M.light); put(g, cylM(0.3, 0.3, 2.4, M.light, 16), 25.2, 9.4, -10.6);
      [[16.6, A.orange], [18.6, A.white], [20.6, M.blue]].forEach(function (p) { domed(g, p[0], -10.6, 0.8, 0.6, 3.6, p[1]); }); tube(g, [V(16.6, 4.0, -10.6), V(16.4, 5.6, -9.0), V(16.0, 6.4, -6.4), V(16.0, 5.3, ACZ - 0.2)], 0.09, A.orange, 24);
      [[0, 1], [1, 2]].forEach(function (p) { tube(g, [V(ACX[p[0]] + 0.3, 1.2, ACZ - 0.3), V(ACX[p[0]] + 1.3, 0.8, ACZ - 0.5), V(ACX[p[0]] + 1.8, 2.6, ACZ - 0.6), V(ACX[p[1]] - 1.2, 5.6, ACZ - 0.6), V(ACX[p[1]] - 0.5, 5.3, ACZ - 0.4)], 0.09, AUCL, 36); });
      cut(g, ACX[1], ACZ, [[0, 2.0], [ACR - 0.1, 2.0], [ACR - 0.1, 2.1], [0, 2.1]], M.dark); cut(g, ACX[1], ACZ + 0.02, [[0, 2.1], [ACR - 0.1, 2.1], [ACR - 0.1, 2.35], [0, 2.55]], A.white); cut(g, ACX[2], ACZ + 0.02, [[0, 1.2], [0.66, 1.31], [1.0, 1.65], [0, 1.95]], A.powder);
      // front row: silver chloride, gold powder, gold sponge drying
      [[16.4, A.white], [19.6, A.powder]].forEach(function (p) { layer(g, p[0] - 1.2, p[0] + 1.2, 0, 0.5, 2.3, 4.3, M.frame); tray(g, p[0] - 1.1, p[0] + 1.1, 0.5, 0.9, 2.4, 4.2, 0.07, A.inox); pile(g, p[0], 3.3, 0.8, 0.8, p[1], 1.15).position.y = 0.58; });
      layer(g, 21.8, 25.8, 0, 0.5, 2.3, 4.3, M.frame); for (i = 0; i < 3; i++) dbar(g, 22.7 + i * 1.1, 0.5, 3.3, A.gold);
    })();
    var acD = swarm(G.acid, 26, A.gold, new THREE.TorusGeometry(1, 0.26, 7, 16)), acI = swarm(G.acid, 60, basic(2.0, 1.2, 0.08)), acF = swarm(G.acid, 30, basic(1.5, 0.55, 0.12, 0.35)), acW = swarm(G.acid, 60, A.white, ICO), acP = swarm(G.acid, 90, A.powder, ICO), acInfo = info(90, function (i) { return { x: rr(-1.0, 1.0), k: rnd(), sp: rr(0.1, 0.2), a: rr(0, 6), s: rr(0.045, 0.085) }; });

    /* ======================================================================
       END PRODUCT 1: bars, coins and a vault
       ====================================================================== */
    var CWX = 30.0, CWZ = -4.6, CWR = 1.95, cwW = new THREE.Group(), cwB = [], cwN = 10;
    (function () {
      var g = G.bars, i, a, T = -0.5, cr = new THREE.Group(); put(g, cylM(0.6, 0.9, 1.3, M.dark, 26), CWX, 0.65, CWZ); put(g, cwW, CWX, 1.5, CWZ); put(cwW, cylM(CWR + 0.55, CWR + 0.55, 0.16, M.grey, 44), 0, -0.08, 0);
      for (i = 0; i < cwN; i++) { a = i / cwN * PI * 2; var h = new THREE.Group(); put(cwW, h, Math.cos(a) * CWR, 0, Math.sin(a) * CWR); h.rotation.y = -a + PI / 2; tray(h, -0.4, 0.4, 0, 0.34, -0.52, 0.52, 0.07, A.graph); layer(h, -0.4, 0.4, 0.06, 0.34, 0.45, 0.52, A.graph); var m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.4 }), q = put(h, boxM(0.64, 1, 0.88, m), 0, 0.2, 0); cwB.push({ o: q, m: m }); }
      put(g, cr, CWX - 2.45, 4.7, CWZ + 0.35); cr.rotation.z = T; cut(cr, 0, 0, [[0, -0.7], [0.72, -0.7], [0.75, 0.8], [0.55, 0.8], [0.5, -0.5], [0, -0.5]], A.graph, A.brickL); for (i = 0; i < 5; i++) { hoopBack(cr, 0, -0.55 + i * 0.28, 0, 0.88, 0.07, A.cu); } fill(cr, 0, 0, 0.5, -0.5, 0.35, MELT); beam(g, V(CWX - 3.0, 0, CWZ - 0.9), V(CWX - 2.6, 4.6, CWZ - 0.9), 0.24, M.frame); put(g, boxM(1.6, 0.18, 1.4, M.frame), CWX - 2.7, 3.55, CWZ - 0.2);
      layer(g, CWX - 2.6, CWX + 2.6, 6.8, 7.0, CWZ - 1.6, CWZ + 1.2, M.light); pipe(g, V(CWX, 7.0, CWZ), V(CWX, 9.0, CWZ - 0.4), 0.3, M.light); pipe(g, V(CWX, 9.0, CWZ - 0.4), V(CWX, 9.0, -10.4), 0.3, M.light); put(g, boxM(1.8, 8.6, 1.6, M.grey), CWX, 4.3, -11.2);
      // roller table, press for the stamp
      layer(g, 33.0, 38.2, 1.0, 1.16, -5.2, -4.0, M.grey); for (i = 0; i < 11; i++) { var r = cylM(0.1, 0.1, 1.1, M.steel, 12); r.rotation.x = PI / 2; put(g, r, 33.2 + i * 0.48, 1.2, -4.6); } [33.2, 38.0].forEach(function (x) { [-5.1, -4.1].forEach(function (z) { beam(g, V(x, 0, z), V(x, 1.0, z), 0.16, M.frame); }); });
      [34.75, 36.45].forEach(function (x) { layer(g, x - 0.16, x + 0.16, 0, 5.2, -5.6, -5.1, A.navy); }); layer(g, 34.55, 36.65, 5.0, 5.9, -5.7, -3.9, A.navy); put(g, cylM(0.32, 0.32, 1.1, M.dark, 22), 35.6, 6.4, -4.7);
    })();
    var cwS = makeStream(G.bars, 0.06, GOLD_STREAM, '#ffc060'), cwGlow = put(G.bars, sprite('#ffb040', 2.6, 0.5), CWX - 1.9, 3.6, CWZ + 1.1), CWH = new THREE.Color(3.0, 1.7, 0.4), CWG = new THREE.Color(1.0, 0.56, 0.02), STP = new THREE.Group(); put(G.bars, STP, 35.6, 0, -4.6); put(STP, cylM(0.14, 0.14, 2.4, M.steel, 16), 0, 3.6, 0); put(STP, boxM(0.95, 0.36, 1.1, M.dark), 0, 2.3, 0);
    var MARK = std(0xffffff, 0.35, 0.35, { map: tex(makeCanvas(256, 128, function (c, W, H) { c.fillStyle = '#ffc93a'; c.fillRect(0, 0, W, H); c.strokeStyle = '#8a5a00'; c.lineWidth = 5; c.strokeRect(14, 14, W - 28, H - 28); c.fillStyle = '#7a4e00'; c.font = 'bold 50px sans-serif'; c.textAlign = 'center'; c.fillText('999.9', W / 2, 62); c.font = 'bold 30px sans-serif'; c.fillText('Au  No. 079', W / 2, 102); })) });
    var stB = [0, 1, 2, 3, 4].map(function () { var o = new THREE.Group(), b = mesh(barGeo(0.8, 0.36, 1.2), A.gold); b.rotation.y = 0; o.add(b); var m = put(o, boxM(0.6, 0.02, 1.0, A.gold), 0, 0.366, 0); m.visible = false; var f = mesh(new THREE.PlaneGeometry(1.06, 0.6), MARK); f.rotation.x = -PI / 2; f.rotation.z = PI / 2; put(o, f, 0, 0.375, 0); G.bars.add(o); return { o: o, f: f }; });
    // ---- vault ----
    var VAX0 = 39.4, VAX1 = 47.6;
    (function () {
      var g = G.bars, i, j, k, W = std(0x7e8894, 0.7, 0.2), n = 0; layer(g, VAX0, VAX1, 0, 0.3, -8.2, -2.8, M.concrete); layer(g, VAX0, VAX1, 0.3, 6.6, -8.2, -7.9, W); layer(g, VAX0, VAX0 + 0.4, 0.3, 6.6, -7.9, -2.8, W); layer(g, VAX1 - 0.4, VAX1, 0.3, 6.6, -7.9, -2.8, W); layer(g, VAX0, VAX1, 6.6, 7.0, -8.2, -2.8, W);
      for (i = 0; i < 3; i++) put(g, boxM(1.5, 0.08, 0.5, hot(1.4, 0xfff2cf)), VAX0 + 1.8 + i * 2.3, 6.55, -5.2);
      var m = swarm(g, 420, A.gold, barGeo(0.62, 0.28, 1.05)); for (i = 0; i < 5; i++) for (j = 0; j < 14; j++) for (k = 0; k < 6; k++) { if (i % 2 && j > 11 || j > 11) continue; var x = VAX0 + 1.15 + i * 1.36, y = 0.42 + j * 0.31, z = -7.2 + (k % 3) * 1.12; if (k > 2 && j > 7 - i % 2 * 2) continue; dot(m, n++, x + (k > 2 ? 0.64 : 0), y, z, 1); } for (; n < 420; n++) dot(m, n, 0, -50, 0, 0.0001); m.instanceMatrix.needsUpdate = true;
      for (i = 0; i < 5; i++) layer(g, VAX0 + 0.78 + i * 1.36, VAX0 + 2.02 + i * 1.36, 0.3, 0.42, -7.8, -4.4, A.wood);
      // front wall with a round opening, and the thick round door swung open to the right
      var DX = 43.5, DY = 3.35, DR = 2.85, sh = new THREE.Shape(), ho = new THREE.Path(); sh.moveTo(VAX0, 0.3); sh.lineTo(VAX1, 0.3); sh.lineTo(VAX1, 7.0); sh.lineTo(VAX0, 7.0); sh.closePath(); ho.absarc(DX, DY, DR, 0, PI * 2, true); sh.holes.push(ho); put(g, mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.4, bevelEnabled: false, curveSegments: 48 }), W), 0, 0, -2.8); put(g, mesh(new THREE.TorusGeometry(DR + 0.1, 0.16, 12, 60), M.light), DX, DY, -2.38);
      var d = new THREE.Group(); put(g, d, DX + DR + 0.35, DY, -2.2); d.rotation.y = 1.42; [[DR, 0.45, A.steel, 0], [DR - 0.35, 0.3, M.light, 0.3]].forEach(function (q) { var o = cylM(q[0], q[0], q[1], q[2], 48); o.rotation.x = PI / 2; put(d, o, -DR - 0.1, 0, q[3]); }); for (i = 0; i < 12; i++) { var a = i * PI / 6, o = cylM(0.13, 0.13, 0.4, M.dark, 12); put(d, o, -DR - 0.1 + Math.cos(a) * (DR + 0.05), Math.sin(a) * (DR + 0.05), 0); o.rotation.z = a - PI / 2; }
    })();
    // ---- coins ----
    function coinFace() { return tex(makeCanvas(256, 256, function (c) { c.fillStyle = '#ffc93a'; c.fillRect(0, 0, 256, 256); c.strokeStyle = '#a06c00'; c.lineWidth = 7; c.beginPath(); c.arc(128, 128, 110, 0, 7); c.stroke(); c.lineWidth = 3; c.beginPath(); c.arc(128, 128, 98, 0, 7); c.stroke(); c.fillStyle = '#8a5a00'; c.textAlign = 'center'; c.font = 'bold 88px serif'; c.fillText('Au', 128, 142); c.font = 'bold 26px sans-serif'; c.fillText('79 PROTONS', 128, 186); })); }
    var COINF = std(0xffffff, 0.3, 0.4, { map: coinFace() }), COINB = std(0xffffff, 0.3, 0.4, { map: coinFace() }), coin = new THREE.Group();
    (function () {
      var g = G.bars, i, j; layer(g, 28.2, 37.6, 0, 0.7, 2.0, 4.6, A.navy); layer(g, 28.1, 37.7, 0.7, 0.8, 1.9, 4.7, std(0x7a2432, 0.95, 0)); var st = swarm(g, 90, A.gold, new THREE.CylinderGeometry(0.42, 0.42, 0.09, 28)), n = 0; [[29.0, 2.9, 14], [30.0, 3.4, 9], [30.9, 2.8, 18], [34.9, 2.9, 16], [35.9, 3.4, 11], [36.8, 2.9, 20]].forEach(function (p) { for (j = 0; j < p[2]; j++) dot(st, n++, p[0] + rr(-0.03, 0.03), 0.85 + j * 0.1, p[1] + rr(-0.03, 0.03), 1); }); for (; n < 90; n++) dot(st, n, 0, -50, 0, 0.001); st.instanceMatrix.needsUpdate = true;
      put(g, coin, 32.9, 2.15, 3.3); var o = mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.16, 48), [A.gold, COINF, COINB]); COINF.map.center.set(0.5, 0.5); COINF.map.rotation = PI / 2; COINB.map.center.set(0.5, 0.5); COINB.map.rotation = PI / 2; o.rotation.set(PI / 2, 0, 0); var h = new THREE.Group(); h.add(o); coin.add(h); o.rotation.y = 0; put(g, cylM(0.5, 0.6, 0.16, M.dark, 26), 32.9, 0.88, 3.3);
      // bank bars in front of the vault
      put(g, boxM(3.8, 0.14, 1.8, A.wood), 42.6, 0.07, 3.0); for (i = 0; i < 9; i++) { j = i < 4 ? i : i < 7 ? i - 4 + 0.5 : i - 7 + 1; dbar(g, 41.2 + j * 0.92, 0.14 + (i < 4 ? 0 : i < 7 ? 0.41 : 0.82), 3.0, A.gold); }
    })();
    var twk = [0, 1, 2, 3, 4].map(function () { return put(G.bars, sprite('#fff6d0', 1.3, 0.9), 0, 0, 0); });

    /* ======================================================================
       END PRODUCT 2: alloys, strip, leaf, rings, a chip, a mirror for space
       ====================================================================== */
    var CCX = 29.0, CCZ = -4.7, ccR = [];
    (function () {
      var g = G.jewel, i; layer(g, CCX - 1.9, CCX + 1.9, 4.6, 4.8, -6.2, -3.4, M.grey); [[-1.7, -6], [1.7, -6], [-1.7, -3.6], [1.7, -3.6]].forEach(function (p) { beam(g, V(CCX + p[0], 0, p[1]), V(CCX + p[0], 4.6, p[1]), 0.2, M.frame); });
      cut(g, CCX, CCZ, [[0.24, 4.8], [1.05, 4.8], [1.1, 7.3], [0.92, 7.3], [0.86, 5.15], [0.24, 5.05]], A.graph); cut(g, CCX, CCZ, [[0, 5.06], [0.24, 5.06], [0.85, 5.16], [0.89, 6.7], [0, 6.7]], MELT); for (i = 0; i < 7; i++) { hoopBack(g, CCX, 5.05 + i * 0.33, CCZ, 1.32, 0.09, A.cu); [-1, 1].forEach(function (s) { put(g, mesh(new THREE.SphereGeometry(0.09, 12, 8), A.cu), CCX + s * 1.32, 5.05 + i * 0.33, CCZ + 0.03); }); }
      cut(g, CCX, CCZ, [[0.24, 3.2], [0.42, 3.2], [0.42, 4.8], [0.24, 4.8]], A.graph); cut(g, CCX, CCZ, [[0.42, 3.3], [0.85, 3.3], [0.85, 4.55], [0.42, 4.55]], M.blue); [3.6, 4.2].forEach(function (y) { pipe(g, V(CCX + 0.84, y, CCZ - 0.05), V(CCX + 1.7, y, CCZ - 0.3), 0.08, M.blue); });
      [-0.44, 0.44].forEach(function (x) { var r = new THREE.Group(), c = cylM(0.2, 0.2, 0.9, M.steel, 20); c.rotation.x = PI / 2; r.add(c); put(r, boxM(0.3, 0.06, 0.94, M.dark), 0, 0, 0); ccR.push(put(g, r, CCX + x, 2.5, CCZ)); }); put(g, boxM(0.5, 0.5, 0.7, A.orange), CCX + 1.1, 2.5, CCZ - 0.4);
      // three small hoppers: gold, silver, copper
      [[-1.0, A.gold], [0, A.silver], [1.0, A.cu]].forEach(function (p) { funnel(g, CCX + p[0], 9.4, CCZ - 0.2, 0.5, 0.12, 0.9, M.light); pile(g, CCX + p[0], CCZ - 0.2, 0.36, 0.36, p[1], 1.0).position.y = 9.8; }); beam(g, V(CCX - 1.6, 9.3, CCZ - 0.7), V(CCX + 1.6, 9.3, CCZ - 0.7), 0.14, M.frame); [-1.6, 1.6].forEach(function (x) { beam(g, V(CCX + x, 4.8, CCZ - 0.7), V(CCX + x, 9.3, CCZ - 0.7), 0.14, M.frame); });
      put(g, boxM(1.9, 3.4, 1.4, A.navy), CCX, 1.7, -9.6); sign2(g, CCX, 2.3, -8.88, 0.8); tray(g, CCX - 0.9, CCX + 0.9, 0.1, 0.7, CCZ - 0.6, CCZ + 0.8, 0.07, A.steel);
    })();
    var ccG = swarm(G.jewel, 24, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.3 })), ccS = swarm(G.jewel, 14, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.3 }), new THREE.CylinderGeometry(1, 1, 1, 22)), ccGlow = put(G.jewel, sprite('#ffb040', 3.4, 0.45), CCX, 6.0, CCZ + 0.7), ccStrand = put(G.jewel, cylM(0.225, 0.225, 1.4, hot(0.8, 0xffa030), 22), CCX, 4.4, CCZ);
    // ---- rolling mill ----
    var RMX = 34.9, RMY = 2.7, RMZ = -4.7, rmR = [], rmC, rmC0;
    (function () {
      var g = G.jewel, k; layer(g, 31.9, 38.0, 0, 0.3, -6.2, -3.2, M.concrete); [-0.95, 0.95].forEach(function (z) { layer(g, RMX - 0.75, RMX - 0.45, 0.3, 5.4, RMZ + z * 1.15 - 0.15, RMZ + z * 1.15 + 0.15, z > 0 ? GHOST : A.green); layer(g, RMX + 0.45, RMX + 0.75, 0.3, 5.4, RMZ + z * 1.15 - 0.15, RMZ + z * 1.15 + 0.15, z > 0 ? GHOST : A.green); }); layer(g, RMX - 0.75, RMX + 0.75, 5.1, 5.5, RMZ - 1.25, RMZ + 1.25, A.green);
      [0.66, -0.58, 1.75, -1.67].forEach(function (y, i) { var r = new THREE.Group(), R = i < 2 ? 0.5 : 0.58, c = cylM(R, R, 1.7, i < 2 ? M.light : M.steel, 34); c.rotation.x = PI / 2; r.add(c); c = boxM(R * 1.5, 0.08, 1.74, M.dark); r.add(c); rmR.push(put(g, r, RMX, RMY + y, RMZ)); });
      layer(g, 32.9, RMX, RMY - 0.09, RMY + 0.17, RMZ - 0.55, RMZ + 0.55, A.gold); layer(g, RMX, 37.1, RMY - 0.07, RMY, RMZ - 0.55, RMZ + 0.55, A.gold);
      [[32.7, RMY - 0.62, 0.78], [37.1, RMY - 0.7, 0.7]].forEach(function (p, i) { var c = new THREE.Group(); put(g, c, p[0], p[1], RMZ); var o = mesh(new THREE.CylinderGeometry(p[2], p[2], 1.1, 40), A.gold); o.rotation.x = PI / 2; c.add(o); for (k = 1; k < 5; k++) { o = mesh(new THREE.TorusGeometry(p[2] * (0.35 + k * 0.15), 0.014, 6, 40), A.goldD); put(c, o, 0, 0, 0.56); } o = cylM(0.18, 0.18, 1.3, M.dark, 18); o.rotation.x = PI / 2; c.add(o); o = boxM(0.5, 0.06, 1.16, M.dark); c.add(o); beam(g, V(p[0], 0.3, RMZ - 0.8), V(p[0], p[1], RMZ - 0.8), 0.24, M.frame); if (i) rmC = c; else rmC0 = c; });
    })();
    // ---- hammers beat a packet of leaf ----
    var LFX = 40.7, LFZ = -4.8, lfH = [];
    (function () {
      var g = G.jewel, i; layer(g, LFX - 1.6, LFX + 1.6, 0, 1.1, LFZ - 1.0, LFZ + 1.2, M.concrete); layer(g, LFX - 1.45, LFX + 1.45, 1.1, 1.5, LFZ - 0.8, LFZ + 1.0, M.steel); layer(g, LFX - 1.5, LFX + 1.5, 0, 5.6, LFZ - 1.7, LFZ - 1.2, A.redP); layer(g, LFX - 1.5, LFX + 1.5, 4.8, 5.6, LFZ - 1.2, LFZ + 0.8, A.redP);
      [-0.72, 0.72].forEach(function (x) { for (i = 0; i < 9; i++) put(g, boxM(1.1, 0.025, 1.1, i % 2 ? A.white : A.gold), LFX + x, 1.53 + i * 0.03, LFZ + 0.15); var h = new THREE.Group(); put(h, cylM(0.12, 0.12, 2.4, M.steel, 14), 0, 1.3, 0); put(h, cylM(0.36, 0.42, 0.5, M.dark, 26), 0, 0.25, 0); lfH.push(put(g, h, LFX + x, 1.8, LFZ + 0.15)); });
    })();
    var lfL = [0, 1, 2, 3].map(function (k) { var p = mesh(new THREE.PlaneGeometry(1.2, 1.2, 10, 10), A.gold, true); G.jewel.add(p); return p; });
    // ---- the shop table: rings in four colours ----
    var jwR = [];
    (function () {
      var g = G.jewel, i; layer(g, 43.2, 47.9, 0, 1.2, -6.2, -3.4, A.navy); layer(g, 43.1, 48.0, 1.2, 1.3, -6.3, -3.3, std(0x6a2136, 0.95, 0));
      [[44.0, A.gold], [45.1, A.silver], [46.2, A.red18], [47.3, A.purple]].forEach(function (p, k) { put(g, mesh(new THREE.CylinderGeometry(0.12, 0.4, 0.6, 22), A.white), p[0], 1.6, -4.2); var r = new THREE.Group(), t = mesh(new THREE.TorusGeometry(0.4, 0.1, 14, 40), p[1]); r.add(t); var ge = mesh(OCT, std([0xd9f3ff, 0x4f9ff0, 0xf2506a, 0xfff0a0][k], 0.05, 0.1)); ge.scale.set(0.17, 0.2, 0.17); put(r, ge, 0, 0.55, 0); jwR.push(put(g, r, p[0], 2.35, -4.2)); });
      put(g, mesh(new THREE.CylinderGeometry(0.5, 0.85, 1.7, 30), A.white), 45.6, 2.15, -5.5); put(g, mesh(new THREE.SphereGeometry(0.5, 26, 14), A.white), 45.6, 3.0, -5.5); for (i = 0; i < 44; i++) { var a = i / 44 * PI * 2, t = mesh(new THREE.TorusGeometry(0.075, 0.026, 8, 16), A.gold), rc = 0.68 + 0.14 * Math.max(0, Math.sin(a)); put(g, t, 45.6 + Math.cos(a) * rc, 2.65 - 0.4 * Math.max(0, Math.sin(a)), -5.5 + Math.sin(a) * rc); t.rotation.set(i % 2 ? PI / 2 : 0, -a, 0); }
    })();
    // ---- chip with gold wires, phone, mirror of the space telescope ----
    var wbH = new THREE.Group(), WBX = 30.4, WBZ = 3.2, wbW = [];
    (function () {
      var g = G.jewel, i, r, q; layer(g, 27.8, 35.4, 0, 0.6, 2.0, 4.6, M.frame); layer(g, 27.9, 32.9, 0.6, 0.72, 2.1, 4.5, A.board); put(g, boxM(1.7, 0.3, 1.5, M.dark), WBX, 0.87, WBZ); put(g, boxM(1.35, 0.04, 1.15, std(0x8792b8, 0.2, 0.5)), WBX, 1.04, WBZ);
      for (i = 0; i < 12; i++) { var s = i < 6 ? -1 : 1, z = WBZ - 0.5 + (i % 6) * 0.2, c = new THREE.CatmullRomCurve3([V(WBX + s * 0.55, 1.07, z), V(WBX + s * 0.68, 1.62, z), V(WBX + s * 1.05, 1.42, z), V(WBX + s * 1.45, 0.76, z)]), m = mesh(new THREE.TubeGeometry(c, 24, 0.028, 8), A.gold); g.add(m); put(g, boxM(0.3, 0.03, 0.12, A.gold), WBX + s * 1.5, 0.74, z); wbW.push(c); c.m = m; c.b = put(g, mesh(new THREE.SphereGeometry(0.06, 10, 8), A.gold), WBX + s * 0.55, 1.08, z); }
      put(g, wbH, WBX, 1.4, WBZ); put(wbH, mesh(new THREE.CylinderGeometry(0.14, 0.03, 0.7, 16), A.ceramic), 0, 0.36, 0); put(wbH, boxM(0.4, 0.5, 0.4, A.navy), 0, 0.95, 0); put(wbH, boxM(0.2, 0.2, 1.6, A.navy), 0, 1.1, -0.8);
      var p = new THREE.Group(); put(p, boxM(1.3, 2.4, 0.18, A.phone), 0, 0, 0); put(p, boxM(1.16, 2.1, 0.03, A.screen), 0, 0.05, 0.09); for (i = 0; i < 6; i++) put(p, boxM(0.09, 0.16, 0.03, A.gold), -0.3 + i * 0.12, -1.13, 0.09); put(g, p, 34.1, 1.35, 3.4); p.rotation.x = -0.75;
    })();
    var webb = new THREE.Group();
    (function () {
      var g = G.jewel, q, r, n = 0, H = new THREE.CylinderGeometry(0.44, 0.44, 0.07, 6); put(g, webb, 40.2, 2.2, 3.4); webb.scale.setScalar(0.78);
      for (q = -2; q <= 2; q++) for (r = -2; r <= 2; r++) { if (Math.abs(q + r) > 2 || !q && !r) continue; var h = mesh(H, A.gold); h.rotation.x = PI / 2; h.rotation.y = 0; put(webb, h, 0.785 * (r + q / 2) * 1.0, 0.68 * q, 0.05 * (q * q + r * r + q * r) * 0.5); }
      put(webb, cylM(0.2, 0.2, 0.3, M.dark, 6), 0, 0, 0.05).rotation.x = PI / 2; [[-1.4, -0.9], [1.4, -0.9], [0, 1.5]].forEach(function (p) { beam(webb, V(p[0], p[1], 0.1), V(0, 0, 2.1), 0.05, M.dark); }); var s = cylM(0.24, 0.24, 0.06, A.gold, 20); s.rotation.x = PI / 2; put(webb, s, 0, 0, 2.1); webb.rotation.set(-0.12, -0.3, 0);
      [0, 1, 2, 3].forEach(function (k) { var a = mesh(new THREE.PlaneGeometry(5.6 - k * 0.5, 2.0 - k * 0.12), std(k % 2 ? 0xd9c3e6 : 0xc9b6de, 0.4, 0.3, { side: DS })); a.rotation.x = -PI / 2; put(g, a, 40.2, 0.62 - k * 0.12, 3.3); a.scale.set(0.8, 0.9, 1); }); pipe(g, V(40.2, 0.6, 3.1), V(40.2, 1.2, 3.1), 0.09, M.dark); layer(g, 39.0, 41.4, 0, 0.14, 2.6, 4.0, M.frame);
    })();
    var crane = makeCrane(G.both, M.yellow), crHook = put(G.both, boxM(0.5, 0.4, 0.4, M.dark), 30, 10, 0);

    /* ======================================================================
       one cycle of 40 s, worked out from the time alone
       ====================================================================== */
    function done() { for (var i = 0; i < arguments.length; i++) arguments[i].instanceMatrix.needsUpdate = true; }
    function flame(m, n, x, y, z, dx, dy, len, t) { for (var i = 0; i < n; i++) { var f = frac(t * 1.2 + i / n), r = 0.3 * Math.sin(Math.min(1, f * 1.6) * PI * 0.62); dot(m, i, x + dx * f * len + r * 0.5 * Math.sin(i * 2.4 + t * 3), y + dy * f * len + r * 0.4 * Math.cos(i * 1.7), z + r * Math.cos(i * 2.4) * 0.6, 0.24 * (1 - f * 0.85)); } }

    function updateMine(time) {
      var i, p, f, a, q, x, y, r;
      drillRod.position.y = 5.0 - 0.25 * Math.abs(Math.sin(time * 1.4)); drillRod.rotation.y = time * 6;
      // ball mill: balls ride up the wall and fall back; the rock gets finer and sets the gold free
      for (i = 0; i < 60; i++) { p = mlInfo[i]; f = frac(time * p.sp + p.k); if (f < 0.6) { a = lerp(-PI * 0.95, PI * 0.1, f / 0.6); r = 1.3 + p.o; y = Math.sin(a) * r; x = -Math.cos(a) * r; } else { q = (f - 0.6) / 0.4; x = lerp(-1.2, 1.1, q); y = 0.4 + 1.2 * q * (1 - q) - 1.2 * q * q; } dot(mlB, i, p.x, Math.max(-1.3, y), Math.min(1.1, -x * 0.85), p.s); if (i < 40) { f = frac(time * 0.05 + p.k); dot(mlG, i, -2.0 + f * 4.0, -0.46 + 0.07 * Math.sin(i * 3 + time * 5), 1.15 - 0.25 * (i % 3), lerp(0.2, 0.05, f)); } if (i < 24) { f = frac(time * 0.05 + p.k + 0.31); dot(mlA, i, -2.0 + f * 4.0, -0.4 + 0.07 * Math.sin(i * 2 + time * 5), 1.2 - 0.2 * (i % 3), f < 0.3 ? 0.0001 : lerp(0.04, 0.085, (f - 0.3) / 0.7)); } } done(mlB, mlG, mlA);
      // spinning bowl: gold sticks in the rings, light sand climbs over the rim
      bowl.rotation.y = time * 9; for (i = 0; i < 72; i++) { p = boInfo[i]; a = PI + 0.15 + frac(p.a / 6.28 + time * 1.3) * (PI - 0.3); y = 1.24 + p.r * 0.3; r = 0.52 + (y - 1.05) * 0.33; f = frac(time * 0.05 + p.k); dot(boG, i, BOX + Math.cos(a) * r, y, BOZ + Math.sin(a) * r * 0.95 + 0.05, f < 0.9 ? 0.045 + 0.05 * f : 0.0001); if (i < 44) { f = frac(time * p.sp * 0.6 + p.k); q = f < 0.25 ? 0 : (f - 0.25) / 0.75; y = f < 0.25 ? lerp(4.2, 1.15, f * 4) : lerp(1.15, 3.3, q); r = f < 0.25 ? 0.05 : 0.3 + (y - 1.15) * 0.4 + 0.3 * ss((q - 0.85) / 0.15); a = PI + 0.2 + frac(p.a + time * 1.1) * (PI - 0.4); dot(boS, i, BOX + Math.cos(a) * r, y, BOZ + Math.sin(a) * r * 0.9 + 0.06, p.s); } } done(boG, boS);
    }
    function updateRiver(time) {
      for (var i = 0; i < 60; i++) { var p = slInfo[i], f = frac(time * p.sp + p.k), L = SLX1 - SLX0, x = SLX0 + 0.2 + f * (L - 0.1), y = 1.25 - (x - (SLX0 + SLX1) / 2) * 0.2 + 0.22; if (f > 0.97) y -= 0.3; dot(slS, i, x, y, SLZ + p.z, p.s); if (i < 27) { var k = i % 9; dot(slG, i, SLX0 + 0.34 + k * 0.45 + 0.05 * Math.sin(i * 3), 1.25 - (SLX0 + 0.34 + k * 0.45 - (SLX0 + SLX1) / 2) * 0.2 + 0.18, SLZ - 0.3 + 0.3 * Math.floor(i / 9), 0.035 + 0.03 * frac(time * 0.03 + p.k)); } } done(slS, slG);
    }
    function updateRock(time) {
      var i, p, f, x, y; ltStir.forEach(function (s, k) { s.rotation.y = time * (2.0 + k * 0.3); });
      // cyanide and oxygen: gold grains in the rock get smaller tank by tank
      for (i = 0; i < 72; i++) { p = ltInfo[i]; f = frac(time * p.sp + p.k); x = LTX[p.t] + p.x; if (i < 66) { y = p.y * (0.9 - 0.06 * p.t) + 0.2 * Math.sin(time * 0.7 + p.a); dot(ltR, i < 60 ? i : 0, x, y, LTZ + 0.05, i < 60 ? p.s * 1.7 : 0.0001); dot(ltG, i, x + 0.02, y + 0.05, LTZ + 0.16, p.s * [0.95, 0.62, 0.3][p.t] * (0.9 + 0.1 * Math.sin(time * 2 + i))); } y = 0.9 + f * 3.6; dot(ltO, i, LTX[p.t] + p.x * 0.7 + 0.15 * Math.sin(f * 8 + p.a), y, LTZ + 0.12, 0.05 + 0.05 * f); } dot(ltR, 0, LTX[0] + 0.9, 2.2, LTZ + 0.05, 0.17); done(ltG, ltO, ltR);
      lightL.intensity = 0;
    }
    function updateTough(time) {
      var i, p, f, x, y, a, q, n = 2.9;
      // autoclave: pyrite on the left, rust and free gold on the right, oxygen rises
      avStir.forEach(function (s, k) { s.rotation.y = time * (4 + k * 0.4); }); for (i = 0; i < 60; i++) { p = avInfo[i]; f = frac(time * p.sp + p.k); x = -n + f * 2 * n; y = p.y + 0.12 * Math.sin(time * 1.4 + p.a); q = clamp01((f - p.q * 0.7) / 0.18); var zf = Math.sqrt(2.96 - y * y) + 0.04; dotR(avP, i, x, y, zf, p.a + time, p.a, 0, p.s * (1 - q) + 0.0001, p.s * (1 - q) + 0.0001, p.s * (1 - q) + 0.0001); dot(avR, i, x + 0.05, y - 0.04, zf, p.s * 0.75 * q + 0.0001); if (i < 40) dot(avG, i, x + 0.12, y + 0.08, zf + 0.12, 0.07 * ss((q - 0.3) / 0.6) + 0.0001); f = frac(time * 0.5 + p.k * 3); y = -0.65 + f * 0.95; dot(avO, i, ((i % 3) - 1) * 2.1 + 0.7 * Math.sin(i * 2.1), y, Math.sqrt(2.96 - y * y) + 0.06, 0.035 + 0.04 * f); } done(avP, avR, avG, avO);
      // roaster: grains dance in the air and turn from brass to red
      for (i = 0; i < 90; i++) { p = roInfo[i]; f = frac(time * p.sp + p.k); y = 1.8 + 4.2 * Math.sin(f * PI) * (0.35 + 0.65 * p.k); dot(roG, i, ROX + p.x * (0.9 + 0.1 * Math.sin(time + p.a)), y, ROZ + 0.1 + 0.25 * Math.sin(p.a), p.s); q = clamp01((frac(time * 0.04 + p.k) - 0.3) / 0.4); roG.setColorAt(i, cT.setRGB(lerp(0.75, 0.55, q), lerp(0.5, 0.06, q), lerp(0.08, 0.03, q))); if (i < 26) dot(roA, i, ROX + p.x * 0.9, 1.75 + 3.0 * Math.sin(frac(time * 0.3 + p.k) * PI) * p.k, ROZ + 0.3, 0.05); } roG.instanceColor.needsUpdate = true; done(roG, roA); setGlow(roGlow, 0.55 + 0.25 * flick(time, 3)); roSmoke.level = 1; lightL.position.set(ROX, 3.0, ROZ + 2.4); lightL.intensity = 0.9 + 0.4 * flick(time, 2);
      // bacteria tanks: green rods sit on the brass coloured crystals, which shrink from tank to tank
      bgStir.forEach(function (s, k) { s.rotation.y = time * (1.6 + k * 0.3); }); for (i = 0; i < 90; i++) { p = bgInfo[i]; x = BGX[p.t] + p.x; y = p.y + 0.1 * Math.sin(time * 0.8 + p.a); q = [1, 0.66, 0.34][p.t]; if (i < 54) { dotR(bgP, i, x, y, BGZ + 0.05, p.a, time * 0.3 + p.a, 0, p.s * q, p.s * q, p.s * q); } if (i < 45) dot(bgG, i, x + 0.08, y - 0.06, BGZ + 0.2, 0.065 * (1.05 - q) + 0.012); f = i % 54; var P = bgInfo[f], r = P.s * [1, 0.66, 0.34][P.t] + 0.05; a = p.a + time * (0.5 + p.k); if (P.t === p.t) dotR(bgB, i, BGX[P.t] + P.x + Math.cos(a) * r, P.y + 0.1 * Math.sin(time * 0.8 + P.a) + Math.sin(a) * r, BGZ + 0.22, 0, 0, a, 0.03, 0.085, 0.03); else dotR(bgB, i, x, y, BGZ + 0.22, 0, 0, a, 0.03, 0.085, 0.03); } done(bgP, bgG, bgB);
    }
    function updateCip(time, t) {
      var i, k, p, f, x, y, a, c;
      ctStir.forEach(function (s, k) { s.rotation.y = time * (1.8 + k * 0.3); });
      // carbon: the grains in the first tank carry most gold, because carbon moves against the pulp
      for (i = 0; i < 84; i++) { p = ctInfo[i]; x = CTX[p.t] + p.x + 0.1 * Math.sin(time * 0.6 + p.a); y = p.y + 0.18 * Math.sin(time * 0.8 + p.a * 2); dot(ctC, i, x, y, CTZ + 0.04, p.s); for (k = 0; k < 2; k++) { a = p.a + k * 2.6 + time * 0.3; dot(ctG, i * 2 + k, x + Math.cos(a) * p.s * 0.6, y + Math.sin(a) * p.s * 0.6, CTZ + 0.04 + p.s * 0.72, p.t === 0 || p.t === 1 && k === 0 || p.t === 2 && i % 6 === 2 && k === 0 ? 0.045 : 0.0001); } if (i < 40) { f = frac(time * 0.22 + p.k); a = p.a + 3; dot(ctA, i, x + Math.cos(a) * lerp(0.65, p.s, f), y + Math.sin(a) * lerp(0.65, p.s, f), CTZ + 0.2, i % 3 < 3 - p.t ? 0.035 * Math.min(1, (1 - f) * 5) + 0.004 : 0.0001); } } done(ctC, ctG, ctA);
      // stripping column: hot liquid carries the gold upwards
      for (i = 0; i < 60; i++) { p = stInfo[i]; f = frac(time * p.sp + p.k); dot(stG, i, STX + p.x * (f > 0.9 ? 1 - (f - 0.9) * 6 : 1), 1.7 + f * 6.3, STZ + 0.2, p.s); } done(stG);
      // plating cell: the steel wool turns golden during the cycle, then it is changed
      a = clamp01(t / 34); c = t > 36 ? seg(t, 36, 38) * (1 - seg(t, 38, 40)) : 0; ewW.forEach(function (w) { w.position.y = 2.1 + 1.9 * c; }); for (i = 0; i < 160; i++) { p = ewInfo[i]; f = clamp01((a - p.k * 0.8) / 0.2); x = EWX0 + 0.86 + p.c * 0.93; dot(ewG, i, x + p.s * 0.15, p.y + 1.9 * c, EWZ + p.z, (t < 38 ? f : 0) * p.r + 0.0001); if (i < 32) { f = frac(time * 0.3 + p.k); dot(ewI, i, x + (i % 2 ? 0.42 : -0.42) * (1 - f), p.y, -4.26, c > 0 ? 0.0001 : 0.05 * Math.sin(f * PI) + 0.004); } } done(ewG, ewI);
      // sulphur dioxide and air destroy the cyanide before the dam
      dtRot.rotation.y = time * 2.6; for (i = 0; i < 40; i++) { p = dtInfo[i]; f = frac(time * p.sp + p.k); dot(dtB, i, DTX + p.x, 0.6 + f * 2.0, DTZ + 0.1, p.s); } done(dtB);
    }
    function hpFloor(x) { return 0.42; }
    function updateHeap(time) {
      var i, p, f, x, y, a, q, top;
      // drops seep down between the stones and turn from clear to gold bearing, then run out at the foot
      for (i = 0; i < 150; i++) { p = hpInfo[i]; f = frac(time * p.sp + p.k); top = hpTop(p.x) - 0.05; if (f < 0.62) { q = f / 0.62; x = p.x + p.d * q * 0.4 + 0.1 * Math.sin(q * 14 + p.a); y = lerp(top, 0.45, q); } else { q = (f - 0.62) / 0.38; x = lerp(p.x + p.d * 0.4, -35.5, q); y = 0.45; } y = Math.min(y, Math.max(0.45, hpTop(x) - 0.05)); dot(hpD, i, x, y, HPZ1 + 0.07, p.s); hpD.setColorAt(i, cT.copy(CB).lerp(CG, ss((f - 0.15) / 0.4))); if (i < 120) dot(hpG, i, p.x, p.y, HPZ1 + 0.06, 0.06 * (1 - 0.6 * frac(time * 0.05 + p.k)) + 0.012); } hpD.instanceColor.needsUpdate = true; done(hpD, hpG);
      for (i = 0; i < 18; i++) { p = hpInfo[i]; f = frac(time * 0.25 + p.k); dot(hpW, i, -34.0 + 2.6 * p.k + f * 0.4, 0.675, p.z * 0.9 - 0.6, 0.22 * Math.sin(f * PI) + 0.001, 0.008, 0.035); } done(hpW);
      // vacuum tower: drops trickle over the trays, oxygen leaves at the top
      for (i = 0; i < 70; i++) { p = vtInfo[i]; f = frac(time * p.sp * 0.6 + p.k); dot(vtD, i, VTX + p.x + 0.08 * Math.sin(f * 20 + p.a), 8.2 - f * 6.2, VTZ + 0.05, 0.06); if (i < 40) { f = frac(time * 0.4 + p.k); dot(vtO, i, VTX + p.x * (1 - f * 0.5), 2.2 + f * 6.6, VTZ + 0.2, 0.05); f = frac(time * 0.45 + p.k); dot(znD, i, -22.2 + 0.1 * Math.sin(p.a), 4.6 - f * 2.0, -4.78, 0.045); a = p.a + time; dot(znG, i, -22.2 + 0.34 * Math.cos(a), 2.0 + 0.6 * p.k, -4.8 + 0.12, 0.05); } if (i < 24) { f = frac(time * 0.8 + p.k); dot(fpD, i, FPX0 + 0.6 + (i % 14) * 0.25, 2.1 - f * f * 1.4, FPZ + 0.72, 0.055); } if (i < 30) { f = frac(time * 0.12 + p.k); q = Math.min(1, f * 2.2); dotR(fpM, i, FPX0 + 0.9 + (i % 12) * 0.28, 2.15 - q * q * 1.35, FPZ + 0.4 * p.x, p.a, f * 4, 0, 0.16, 0.12, 0.16); } } done(vtD, vtO, znD, znG, fpD, fpM);
      lightL.intensity = 0;
    }
    function updateRecycle(time) {
      var i, p, f, x, y, q, a;
      shR.forEach(function (r, k) { r.rotation.z = (k ? 1 : -1) * time * 1.3; });
      for (i = 0; i < 16; i++) { p = shInfo[i]; f = frac(time * 0.14 + i / 16); y = 7.6 - f * f * 3.0; dotR(shP, i, SHX + p.x * 1.2 * (1 - f * 0.6), y, SHZ + p.z * 0.7, p.a + time * 0.7, p.a, time * 0.5, f > 0.96 ? 0.0001 : 0.6, f > 0.96 ? 0.0001 : 1.1, 0.1); }
      for (i = 0; i < 90; i++) { p = shInfo[i]; f = frac(time * p.sp * 0.6 + p.k); dotR(shB, i, SHX + p.x * (0.6 + 0.9 * f), 4.0 - f * f * 3.1, SHZ + 0.1 + p.z, p.a + f * 8, p.a, f * 6, 0.17, 0.1, 0.14); shB.setColorAt(i, SHC[p.c]); } shB.instanceColor.needsUpdate = true;
      // the pieces ride up to the copper furnace; the gold dissolves in the copper
      for (i = 0; i < 20; i++) { f = frac(time * 0.4 + i / 20); dotR(shF, i, -31.2 + f * 1.6, 5.9 - f * f * 2.6, -4.9 + 0.1 * Math.sin(i), i, i * 2, f * 6, 0.14, 0.08, 0.12); } for (i = 0; i < 50; i++) { p = shInfo[i]; f = frac(time * 0.1 + p.k); dot(shG, i, -29.0 + p.x * 2.0 + 0.15 * Math.sin(time + p.a), 2.7 - f * 1.5, -4.75, 0.055 * Math.sin(f * PI) + 0.01); } done(shP, shB, shF, shG);
      // old rings fall into the coil furnace
      for (i = 0; i < 7; i++) { f = frac(time * 0.12 + i / 7); jcR[i].visible = f < 0.55; q = f / 0.55; jcR[i].position.set(JCX - 1.6 + 1.5 * Math.min(1, q * 1.4) + 0.2 * Math.sin(i * 4), 6.6 + 1.2 * q * (1 - q) - 3.4 * q * q, JCZ + 0.1); jcR[i].rotation.set(time * 2 + i, i, time); } setGlow(jcGlow, 0.55 + 0.25 * flick(time, 5));
      balA.rotation.z = 0.05 * Math.sin(time * 1.1) * Math.exp(-frac(time / 12) * 3);
      lightL.position.set(-29, 3.4, -2.6); lightL.intensity = 0.9 + 0.35 * flick(time, 3);
    }
    function updateBoth(time, t) {
      setStream(dfS, aV.set(10.05, 6.02, DFZ + 0.1), bV.set(10.35, DMP[0][1] - 0.15, DFZ + 0.1), true); for (var i = 0; i < 3; i++) setStream(dfL[i], aV.set(DMP[i][0] + 0.56, DMP[i][1] - 0.06, DFZ + 0.2), bV.set(DMP[i + 1][0] - 0.2, DMP[i + 1][1] - 0.2, DFZ + 0.2), true); setGlow(dfGlow, 0.6 + 0.3 * flick(time, 4)); flame(dfFlame, 20, DFX - 0.6, DFY + 1.4, DFZ + 0.1, 0.5, 0.75, 1.2, time); done(dfFlame); dfSpark.level = 0.7;
      lightR.position.set(10.2, 5.4, DFZ + 2.6); lightR.intensity = 1.2 + 0.5 * flick(time, 1);
      var x = track1([[0, 26], [12, 26], [20, 33], [30, 33], [40, 26]], t); setCrane(crane, x, 12.0, 1.0); crHook.position.set(x, 11.8, 1.0);
    }
    var CLR = [new THREE.Color(0.95, 0.95, 0.9), new THREE.Color(1.0, 0.45, 0.2), new THREE.Color(0.5, 0.52, 0.6)];
    function updateRefine(time, t) {
      var i, p, f, y, x, a, q;
      // chlorine bubbles catch silver and copper and carry them up out of the gold
      for (i = 0; i < 60; i++) { p = clInfo[i]; f = frac(time * p.sp + p.k); x = CLX + p.x * ss(f * 2.5) + 0.08 * Math.sin(f * 11 + p.a); y = 1.7 + f * 2.35; dot(clB, i, x, y, CLZ + 0.16, p.s * (0.7 + 0.6 * f)); if (i < 48) { q = clamp01((f - 0.25) / 0.1); dot(clA, i, q > 0 ? x + p.s : CLX + p.x + 0.1, q > 0 ? y + p.s * 0.4 : 1.7 + 0.25 * 2.35, CLZ + 0.24, 0.05); clA.setColorAt(i, CLR[i % 3]); } if (i < 26) { f = frac(time * 0.35 + p.k); dot(clV, i, CLX + p.x * (1 - f * 0.4), 4.5 + f * 2.6, CLZ + 0.1, 0.14 * Math.sin(f * PI) + 0.01); } } clA.instanceColor.needsUpdate = true; done(clB, clA, clV); setGlow(clGlow, 0.5 + 0.25 * flick(time, 6));
      // cell: thick plates get thinner, thin plates get thicker
      a = clamp01(t / 36); q = t > 37 ? 1 - seg(t, 37, 40) : 1; var th = t > 38.5 ? 0 : a; wcA.forEach(function (o) { o.p.scale.x = lerp(0.42, 0.16, th); }); wcC.forEach(function (o) { o.p.scale.x = lerp(0.06, 0.3, th); });
      for (i = 0; i < 84; i++) { p = wcInfo[i]; f = frac(time * p.sp + p.k); var an = p.s % 3 * 2 + 1, dir = p.s < 3 ? 1 : -1, xa = WCX0 + 0.65 + an * 0.785 + dir * lerp(0.2, 0.08, th), xc = WCX0 + 0.65 + (an + dir) * 0.785 - dir * lerp(0.03, 0.15, th); dot(wcI, i, lerp(xa, xc, f), p.y + 0.06 * Math.sin(f * 12 + p.a), WCZ + 0.9, 0.05 * Math.sin(Math.min(1, f * 1.15) * PI) + 0.008); if (i < 36) { an = i % 3 * 2 + 1; f = frac(time * p.sp + p.k); dotR(wcS, i, WCX0 + 0.65 + an * 0.785 + (i % 2 ? 0.24 : -0.24) + 0.05 * Math.sin(f * 9), 3.2 - f * 1.95, WCZ + 0.85, p.a + f * 6, 0, p.a, 0.09, 0.02, 0.09); } }
      for (i = 0; i < 60; i++) { p = wcTi[i]; dot(wcT, i, WCX0 + 0.65 + p.c * 2 * 0.785 + p.s * lerp(0.03, 0.16, th), p.y, WCZ - 0.1 + p.z + 0.1, p.r * th + 0.001); } done(wcI, wcS, wcT);
    }
    function updateAcid(time) {
      var i, p, f, x, a; acStir.forEach(function (s, k) { s.rotation.y = time * (2.2 + k * 0.5); });
      // rings dissolve, red-brown gas leaves; white silver salt stays on the filter; brown gold powder falls
      for (i = 0; i < 90; i++) { p = acInfo[i]; if (i < 26) { f = frac(time * 0.05 + i / 26); x = f < 0.12 ? lerp(5.6, 1.9 + 1.5 * p.k, f / 0.12) : 1.9 + 1.5 * p.k + 0.2 * Math.sin(time + p.a); a = f < 0.12 ? 0.2 : 0.2 * (1 - (f - 0.12) / 0.88); dotR(acD, i, ACX[0] + p.x * 0.9, x, ACZ + 0.1, p.a + time * 0.5, p.a, 0, a + 0.001, a + 0.001, a + 0.001); }
        if (i < 60) { f = frac(time * p.sp + p.k); x = i < 30 ? 0 : 1; dot(acI, i, ACX[x] + p.x + 0.1 * Math.sin(time + p.a), (x ? 2.6 : 1.9) + 1.3 * f, ACZ + 0.2, 0.04); f = frac(time * p.sp * 1.6 + p.k); dot(acW, i, ACX[1] + p.x * 0.95, 3.8 - f * 1.35, ACZ + 0.16, p.s * 0.9); }
        if (i < 30) { f = frac(time * 0.4 + p.k); dot(acF, i, ACX[0] + p.x * (1 - f * 0.6), 4.0 + f * 1.4, ACZ + 0.1, 0.16 * Math.sin(f * PI) + 0.01); }
        f = frac(time * p.sp + p.k); dot(acP, i, ACX[2] + p.x * (1 - 0.35 * f * f) + 0.1 * Math.sin(time * 1.3 + p.a), 3.8 - f * 2.2, ACZ + 0.16, p.s * (0.3 + 0.8 * f)); } done(acD, acI, acW, acF, acP);
    }
    var SPOT = [[31.0, 2.65, 3.4], [41.6, 1.4, 3.7], [42.3, 3.4, -2.2], [44.6, 4.2, -2.2], [46.2, 2.6, -4.3]];
    function updateBars(time, t) {
      // a turntable with ten moulds: one is filled at every stop
      var step = 4, n = Math.floor(time / step), f = time / step - n, mv = ss((f - 0.7) / 0.3), i, age, lv, q; cwW.rotation.y = -(n + mv) * PI * 2 / cwN + PI * 0.93;
      for (i = 0; i < cwN; i++) { age = ((n - i) % cwN + cwN) % cwN; lv = age === 0 ? clamp01(f / 0.62) : age > 7 ? 0 : 1; q = age + f; cwB[i].o.visible = lv > 0.02 && age < 8; cwB[i].o.scale.y = 0.24 * lv + 0.001; cwB[i].o.position.y = 0.07 + 0.12 * lv; cwB[i].m.color.copy(CWH).lerp(CWG, clamp01(q / 3.4)); cwB[i].m.emissive.setRGB(1.0, 0.45, 0.05); cwB[i].m.emissiveIntensity = 1.3 * Math.max(0, 1 - q / 3.2); }
      setStream(cwS, aV.set(CWX - 1.83, 5.1, CWZ + 0.4), bV.set(CWX - 1.8, 1.85, CWZ + 0.5), f < 0.62); setGlow(cwGlow, 0.5 + 0.3 * flick(time, 7));
      // the stamp marks every bar
      stB.forEach(function (o, k) { var u = (time / step + k) % 5, m = Math.floor(u), w = u - m, x = 33.1 + (m + ss((w - 0.6) / 0.4)) * 1.25; o.o.position.set(x, 1.3, -4.6); o.f.visible = m > 2 || m === 2 && w > 0.32; o.o.visible = x < 38.0; }); q = f < 0.6 ? Math.sin(clamp01(f / 0.6) * PI) : 0; STP.position.y = -0.62 * Math.pow(q, 3);
      coin.rotation.y = time * 1.1;
      twk.forEach(function (s, k) { var p = SPOT[k]; s.position.set(p[0], p[1], p[2]); setGlow(s, Math.pow(Math.max(0, Math.sin(time * 0.9 + k * 1.9)), 14)); });
    }
    var GC = [new THREE.Color(1.0, 0.62, 0.02), new THREE.Color(0.85, 0.9, 0.95), new THREE.Color(0.95, 0.32, 0.12)], SH = new THREE.Color(2.4, 1.0, 0.2);
    function updateJewel(time, t) {
      var i, f, x, y, k, q, a, p;
      // alloy: grains of gold, silver and copper fall into the crucible, a strand comes out below
      for (i = 0; i < 24; i++) { k = i % 4 < 2 ? 0 : i % 4 - 1; f = frac(time * 0.5 + i / 24); dot(ccG, i, CCX + [-1, 0, 1][k] * (1 - f * 0.7), 8.8 - f * f * 2.05, CCZ + 0.1, 0.085); ccG.setColorAt(i, GC[k]); } ccG.instanceColor.needsUpdate = true;
      for (i = 0; i < 14; i++) { y = 3.75 - (frac(time * 0.05 + i / 14)) * 3.3; dot(ccS, i, CCX, y, CCZ, i % 2 ? 0.215 : 0.225, 0.236, i % 2 ? 0.215 : 0.225); ccS.setColorAt(i, cT.copy(SH).lerp(GC[0], clamp01((3.75 - y) / 0.9))); } ccS.instanceColor.needsUpdate = true; done(ccG, ccS); ccR[0].rotation.z = -time * 0.9; ccR[1].rotation.z = time * 0.9; setGlow(ccGlow, 0.5 + 0.25 * flick(time, 8));
      // rolling
      rmR[0].rotation.z = time * 1.6; rmR[1].rotation.z = -time * 1.6; rmR[2].rotation.z = -time * 1.3; rmR[3].rotation.z = time * 1.3; rmC.rotation.z = -time * 1.1; rmC0.rotation.z = -time * 0.5;
      // hammers, and leaves that float down
      lfH.forEach(function (h, k) { h.position.y = 1.8 + 1.1 * Math.pow(Math.abs(Math.sin(time * 3.4 + k * PI / 2)), 0.7); });
      lfL.forEach(function (o, k) { f = frac(time * 0.1 + k / 4); o.position.set(LFX - 1.2 + 0.8 * k + 0.3 * Math.sin(f * 9 + k), 4.6 - f * 3.6, LFZ + 1.9 + 0.2 * k); o.rotation.set(-1.0 + 0.5 * Math.sin(f * 11 + k), 0.4 * Math.sin(f * 7), 0.5 * Math.sin(f * 8 + k)); var P = o.geometry.attributes.position; for (i = 0; i < P.count; i++) P.setZ(i, 0.07 * Math.sin(P.getX(i) * 5 + time * 3 + k) + 0.05 * Math.cos(P.getY(i) * 6 + time * 2)); P.needsUpdate = true; o.geometry.computeVertexNormals(); });
      jwR.forEach(function (r, k) { r.rotation.y = time * 0.7 + k * 0.8; });
      // wire bonding: ball on the chip, loop, stitch beside it
      f = time * 0.6; k = Math.floor(f) % 14; q = f - Math.floor(f); wbW.forEach(function (c, i) { c.m.visible = c.b.visible = i <= k; c.m.geometry.setDrawRange(0, i === k ? Math.floor(24 * q) * 48 : Infinity); }); if (k < 12) { wbW[k].getPoint(q, tV2); wbH.position.set(tV2.x, tV2.y + 0.02, tV2.z); } else { wbW[11].getPoint(1, tV); wbW[0].getPoint(0, bV); a = ss((k - 12 + q) / 2); wbH.position.set(lerp(tV.x, bV.x, a), lerp(tV.y, bV.y, a) + 1.2 * Math.sin(a * PI), lerp(tV.z, bV.z, a)); }
      webb.rotation.y = -0.3 + 0.25 * Math.sin(time * 0.35);
    }
    function update(time) {
      var t = time % CYCLE, r = opt.route;
      if (r === 'rock' || r === 'tough') { updateMine(time); updateCip(time, t); }
      if (r === 'rock') { updateRock(time); updateRiver(time); } else if (r === 'tough') updateTough(time); else if (r === 'heap') updateHeap(time); else updateRecycle(time);
      updateBoth(time, t); if (r === 'recycle') updateAcid(time); else updateRefine(time, t);
      if (opt.cast === 'bars') updateBars(time, t); else updateJewel(time, t);
    }

    /* ---------- names, labels and pop-ups ---------- */
    var TAGS = {
      g_pit:    { box: [[-49.6, 0, -11.6], [-42.4, 7.2, -2.6]], name: 'Gold mine', label: 'A few grams in a tonne of rock', pop: 'au-ore', only: ['rock', 'tough'] },
      g_mill:   { box: [[-41.4, 3.0, -7.6], [-36.0, 8.0, -3.8]], name: 'Ball mill', label: 'Steel balls set the gold free', pop: 'au-mill', only: ['rock', 'tough'] },
      g_bowl:   { box: [[-40.3, 0.2, 0.8], [-35.8, 4.6, 4.2]], name: 'Spinning bowl', label: 'Heavy gold stays in the rings', pop: 'au-bowl', only: ['rock', 'tough'], by: 1 },
      g_leach:  { box: [[-34.4, 0.5, -6.8], [-22.8, 6.8, -3.0]], name: 'Leach tanks', label: 'Weak cyanide dissolves the gold', pop: 'au-leach', only: 'rock' },
      g_sluice: { box: [[-47.9, 0, 2.6], [-41.2, 2.8, 7.0]], name: 'Gold by hand', label: 'Water carries the sand away', pop: 'au-pan', only: 'rock', by: 1 },
      g_pox:    { box: [[-35.8, 1.9, -7.2], [-27.0, 7.2, -3.2]], name: 'Autoclave', label: 'Oxygen and pressure rust the pyrite', pop: 'au-pox', only: 'tough' },
      g_roast:  { box: [[-26.5, 0.5, -7.0], [-23.0, 8.2, -3.4]], name: 'Roaster', label: 'Hot air burns the sulphur away', pop: 'au-roast', only: 'tough' },
      g_bug:    { box: [[-35.7, 0, 1.0], [-25.7, 4.6, 4.0]], name: 'Bacteria tanks', label: 'Tiny helpers eat the pyrite', pop: 'au-bug', only: 'tough', by: 1 },
      g_cip:    { box: [[-22.4, 0.5, -6.6], [-12.5, 6.0, -3.2]], name: 'Carbon tanks', label: 'Black carbon picks up the gold', pop: 'au-cip', only: ['rock', 'tough'] },
      g_strip:  { box: [[-12.5, 0.5, -6.2], [-10.1, 8.6, -3.7]], name: 'Stripping column', label: 'Hot liquid washes the carbon', pop: 'au-strip', only: ['rock', 'tough'] },
      g_ew:     { box: [[-9.8, 0.8, -6.2], [-5.0, 4.0, -3.7]], name: 'Plating cell', label: 'Gold grows on steel wool', pop: 'au-ew', only: ['rock', 'tough'] },
      g_dam:    { box: [[-25.5, 0, 1.6], [-14.8, 2.1, 5.2]], name: 'Tailings dam', label: 'Where the fine sand stays', pop: 'au-dam', only: ['rock', 'tough'], by: 1 },
      g_detox:  { box: [[-14.0, 0, 1.9], [-11.4, 4.3, 4.5]], name: 'Cleaning tank', label: 'Destroys the last cyanide', pop: 'au-dam', only: ['rock', 'tough'], by: 1 },
      g_heap:   { box: [[-49.6, 0, -11.4], [-35.6, 8.0, -2.4]], name: 'Heap', label: 'Drops wash gold from piled stones', pop: 'au-heap', only: 'heap' },
      g_pond:   { box: [[-34.7, 0, -8.4], [-30.4, 1.6, -1.6]], name: 'Gold pond', label: 'The liquid with the gold', pop: 'au-heap', only: 'heap' },
      g_vac:    { box: [[-29.9, 0.5, -6.5], [-23.4, 9.6, -3.5]], name: 'Filter and vacuum tower', label: 'Takes out mud and air', pop: 'au-zinc', only: 'heap' },
      g_zinc:   { box: [[-23.2, 1.2, -6.0], [-14.9, 6.6, -3.6]], name: 'Zinc and filter press', label: 'Zinc dust pushes the gold out', pop: 'au-zinc', only: 'heap' },
      g_oven:   { box: [[-9.7, 0.6, -6.3], [-5.1, 3.6, -3.7]], name: 'Mud oven', label: 'Dries the black gold mud', pop: 'au-zinc', only: 'heap' },
      g_drums:  { box: [[-28.6, 0, 2.4], [-24.0, 1.5, 4.0]], name: 'Zinc dust', label: 'A fine grey powder', pop: 'au-zinc', only: 'heap', by: 1 },
      g_phones: { box: [[-49.6, 0, -9.4], [-43.0, 3.4, -3.6]], name: 'Old phones', label: 'More gold than in most ores', pop: 'au-shred', only: 'recycle' },
      g_boards: { box: [[-49.4, 0, -0.8], [-43.0, 1.6, 1.4]], name: 'Circuit boards', label: 'Gold on the contacts', pop: 'au-shred', only: 'recycle', by: 1 },
      g_shred:  { box: [[-41.8, 0.3, -6.5], [-37.4, 7.8, -3.8]], name: 'Shredder', label: 'Tears the boards into pieces', pop: 'au-shred', only: 'recycle' },
      g_sorted: { box: [[-39.4, 0, 1.8], [-33.5, 1.8, 4.4]], name: 'Steel and aluminium', label: 'Sorted out first', pop: 'au-shred', only: 'recycle', by: 1 },
      g_cufce:  { box: [[-31.4, 0.4, -7.2], [-26.8, 6.8, -2.8]], name: 'Copper furnace', label: 'Copper soaks up the gold', pop: 'au-shred', only: 'recycle' },
      g_plates: { box: [[-30.6, 0, 2.2], [-28.0, 1.6, 3.8]], name: 'Copper plates', label: 'With the gold still inside', pop: 'au-shred', only: 'recycle', by: 1 },
      g_oldj:   { box: [[-24.6, 1.4, -6.2], [-19.0, 3.2, -3.6]], name: 'Old jewellery', label: 'Most recycled gold comes from here', pop: 'au-regia', only: 'recycle' },
      g_melt:   { box: [[-17.0, 0.2, -6.4], [-13.4, 6.8, -3.4]], name: 'Melting coil', label: 'Old rings become one melt', pop: 'au-regia', only: 'recycle' },
      g_assay:  { box: [[-9.9, 1.1, -6.0], [-5.3, 3.8, -3.8]], name: 'Assay furnace', label: 'Small cups show the gold content', pop: 'au-regia', only: 'recycle' },
      g_balance: { box: [[-8.9, 0, 2.4], [-6.3, 2.8, 4.0]], name: 'Balance', label: 'Weighs a tiny bead of gold', pop: 'au-regia', only: 'recycle', by: 1 },
      g_dore:   { box: [[6.9, 0.3, -6.2], [14.3, 7.6, -3.2]], name: 'Doré furnace', label: 'Pours the first raw bars', pop: 'au-dore' },
      g_raw:    { box: [[7.1, 0, 2.0], [13.4, 1.4, 4.0]], name: 'Raw bars and slag', label: 'Gold with silver and copper', pop: 'au-dore', by: 1 },
      g_cl:     { box: [[15.4, 0.2, -6.4], [19.0, 7.6, -3.4]], name: 'Chlorine furnace', label: 'Gas bubbles carry the silver away', pop: 'au-miller', only: ['rock', 'heap', 'tough'] },
      g_cell:   { box: [[19.8, 0.8, -6.2], [26.2, 4.6, -3.5]], name: 'Electrolysis cell', label: 'Current makes 99.99% gold', pop: 'au-cell', only: ['rock', 'heap', 'tough'] },
      g_cells:  { box: [[15.3, 0, 2.1], [26.1, 2.2, 4.5]], name: 'Row of cells', label: 'Small pots, a lot of value', pop: 'au-cell', only: ['rock', 'heap', 'tough'], by: 1 },
      g_acid:   { box: [[14.9, 0.2, -6.2], [25.1, 6.4, -3.3]], name: 'Acid reactors', label: 'Gold dissolves, then falls as powder', pop: 'au-regia', only: 'recycle' },
      g_powder: { box: [[15.1, 0, 2.2], [20.9, 1.6, 4.4]], name: 'White and brown powder', label: 'Silver salt and pure gold', pop: 'au-regia', only: 'recycle', by: 1 },
      g_cast:   { box: [[26.9, 0.4, -7.2], [32.6, 6.0, -2.2]], name: 'Casting wheel', label: 'Fills one mould after the other', pop: 'au-vault', cast: 'bars' },
      g_stamp:  { box: [[33.0, 0.6, -5.8], [38.3, 6.0, -3.8]], name: 'Stamp', label: 'Purity and number on every bar', pop: 'au-vault', cast: 'bars' },
      g_vault:  { box: [[39.4, 0.2, -8.2], [47.7, 7.0, -2.6]], name: 'Vault', label: 'Central banks hold 39,300 tonnes', pop: 'au-vault', cast: 'bars' },
      g_coins:  { box: [[28.1, 0, 1.9], [37.7, 3.4, 4.7]], name: 'Coins', label: 'Often 22 carat, so they wear less', pop: 'au-uses', cast: 'bars', by: 1 },
      g_bank:   { box: [[40.6, 0, 2.0], [44.6, 1.6, 4.0]], name: 'Pure bars', label: 'Heavier than they look', pop: 'au-vault', cast: 'bars', by: 1 },
      g_alloy:  { box: [[27.0, 0.2, -6.2], [31.0, 10.2, -3.4]], name: 'Small caster', label: 'Gold, silver and copper become one', pop: 'au-alloy', cast: 'jewel' },
      g_roll:   { box: [[31.8, 0.2, -6.2], [38.1, 5.6, -3.2]], name: 'Rolling mill', label: 'Rolls thin without cracking', pop: 'au-leaf', cast: 'jewel' },
      g_leaf:   { box: [[38.9, 0, -6.5], [42.5, 5.7, -2.6]], name: 'Leaf hammers', label: 'Beaten to a few hundred atoms', pop: 'au-leaf', cast: 'jewel' },
      g_rings:  { box: [[43.0, 0, -6.4], [48.0, 3.6, -3.2]], name: 'Jewellery', label: 'Yellow, white, red and purple gold', pop: 'au-alloy', cast: 'jewel' },
      g_chip:   { box: [[27.8, 0, 2.0], [35.4, 2.6, 4.6]], name: 'Chip and phone', label: 'Gold wires thinner than a hair', pop: 'au-uses', cast: 'jewel', by: 1 },
      g_webb:   { box: [[38.0, 0, 2.2], [42.4, 4.0, 5.4]], name: 'Space telescope', label: 'A golden mirror for infrared light', pop: 'au-uses', cast: 'jewel', by: 1 }
    };
    var BELOW = { g_bowl: 1, g_sluice: 1, g_bug: 1, g_dam: 1, g_detox: 1, g_drums: 1, g_boards: 1, g_sorted: 1, g_plates: 1, g_balance: 1, g_raw: 1, g_cells: 1, g_powder: 1, g_coins: 1, g_bank: 1, g_chip: 1, g_webb: 1 };

    return {
      groups: G, TAGS: TAGS, BELOW: BELOW, BESIDE: {},
      set: function (route, cast) {
        opt.route = route; opt.cast = cast; var ore = route === 'rock' || route === 'tough';
        G.mine.visible = G.cip.visible = ore; G.river.visible = route === 'rock'; ['rock', 'tough', 'heap', 'recycle'].forEach(function (k) { G[k].visible = route === k; });
        G.refine.visible = route !== 'recycle'; G.acid.visible = route === 'recycle'; G.bars.visible = cast === 'bars'; G.jewel.visible = cast === 'jewel';
      },
      update: update
    };
  };
})();
