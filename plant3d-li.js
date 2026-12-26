// m4metallurgy: the battery metals plant in 3D, the fifth plant of plant mode.
//   Left of Jerry:  brine:     salt lake with a well, evaporation ponds, columns that catch lithium, carbonate tank.
//                   rock:      open pit, cyclone and flotation, calcining kiln, acid kiln, leach tank, carbonate tank.
//                   nickel:    laterite, kiln and electric furnace, flash furnace, autoclave, cobalt leaching, mixer-settlers.
//                   recycling: old packs, shredder, hot drum and sieve, smelting furnace, leach tanks, mixer-settlers.
//   Right of Jerry: battery: precursor tank, roller kiln, coating line, cell and car.
//                   metal:   lithium cell, carbonyl tower, crystalliser, cobalt electrolysis, products.
// Drawn from simple shapes with the helpers of plant3d.js, which calls M4BatteryPlant(kit) the first time
// "Battery metals" is chosen. Nothing is loaded from the internet.
(function () {
  'use strict';
  window.M4BatteryPlant = function (K) {
    var THREE = K.THREE, V = K.V, rr = K.rr, rnd = K.rnd, ss = K.ss, seg = K.seg, frac = K.frac, lerp = K.lerp, clamp01 = K.clamp01;
    var track = K.track, track1 = K.track1, flick = K.flick, hot = K.hot, mesh = K.mesh, put = K.put;
    var boxM = K.boxM, cylM = K.cylM, beam = K.beam, pipe = K.pipe, railing = K.railing, sprite = K.sprite, setGlow = K.setGlow;
    var makeStream = K.makeStream, setStream = K.setStream, smoke = K.smoke, sparks = K.sparks;
    var conveyor = K.conveyor, pile = K.pile, gasPipe = K.gasPipe, stackBands = K.stackBands, between = K.between;
    var makeCanvas = K.makeCanvas, tex = K.tex, noisy = K.noisy, PUFF = K.PUFF, UNIT_BOX = K.UNIT_BOX, UNIT_CYL = K.UNIT_CYL;
    var CYCLE = K.CYCLE, PI = Math.PI;
    var tV = V(0, 0, 0), tV2 = V(0, 0, 0), aV = V(0, 0, 0), bV = V(0, 0, 0), tQ = new THREE.Quaternion(), tM = new THREE.Matrix4(), Q0 = new THREE.Quaternion(), UP = V(0, 1, 0);

    var G = {};
    ['both', 'brine', 'rock', 'lith', 'nickel', 'recycle', 'sx', 'battery', 'metal'].forEach(function (k) { G[k] = new THREE.Group(); });
    var opt = { route: 'brine', cast: 'battery' };

    /* ---------- materials ---------- */
    // deeper colours than the bare numbers would give (three.js r147 takes them as linear light)
    function std(color, rough, metal, extra) { var m = K.std(color, rough, metal, extra), c = m.color; if (!m.map) c.setRGB(Math.pow(c.r, 1.7), Math.pow(c.g, 1.7), Math.pow(c.b, 1.7)); return m; }
    var M = {};
    Object.keys(K.M).forEach(function (k) { var o = K.M[k]; M[k] = std(o.color.getHex(), o.roughness, o.metalness, { map: o.map, side: o.side }); });
    var DS = THREE.DoubleSide;
    var A = {
      salt: std(0xffffff, 0.85, 0), saltD: std(0xe9e4da, 0.95, 0), sand: std(0xdcc79c, 0.96, 0), brown: std(0x9c8467, 0.95, 0), volcano: std(0x8c6f58, 0.95, 0), liner: std(0x26282b, 0.6, 0.1, { side: DS }),
      bead: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), li: std(0xec5fa8, 0.4, 0), na: std(0xffffff, 0.5, 0), spod: std(0x7fbf8a, 0.55, 0.05), spodB: std(0xf1e4cd, 0.8, 0), peg: std(0x93846e, 0.95, 0), quartz: std(0xf0dfc9, 0.8, 0), feld: std(0xeec3ae, 0.8, 0),
      crust: std(0x5c2015, 0.95, 0), red: std(0x8c2c18, 0.95, 0), yellow: std(0xb87410, 0.95, 0), sap: std(0x7d8f42, 0.95, 0), peri: std(0x5a6b5c, 0.95, 0), leaf: std(0x3f8f4c, 0.8, 0), trunk: std(0x8a6239, 0.9, 0), mud: std(0x5a1d0e, 0.9, 0),
      shell: std(0x5d6b7a, 0.5, 0.45, { side: DS }), brick: std(0xa4603f, 0.92, 0, { side: DS }), brickL: std(0xd9ad84, 0.92, 0, { side: DS }), steel: std(0xaab4be, 0.35, 0.7, { side: DS }), inox: std(0xd9dee2, 0.22, 0.8, { side: DS }), ti: std(0xc9cfd6, 0.3, 0.75, { side: DS }), cu: std(0xd98255, 0.35, 0.65, { side: DS }),
      navy: std(0x2c4c74, 0.45, 0.35), green: std(0x3e7d5a, 0.5, 0.3), orange: std(0xe0862e, 0.5, 0.2), redP: std(0xb23a2c, 0.55, 0.2), violet: std(0x5b4aa8, 0.5, 0.2), white: std(0xffffff, 0.9, 0), bag: std(0xe9ecee, 0.85, 0), ceramic: std(0xefe7d5, 0.9, 0), acid: std(0xe8c94a, 0.4, 0.1),
      black: std(0x2a2a30, 0.8, 0.05), ore: std(0x35333a, 0.7, 0.1), cop: std(0xcf7748, 0.4, 0.6, { side: DS }), alu: std(0xe3e8ec, 0.35, 0.6, { side: DS }), nickel: std(0xc8cdc9, 0.28, 0.75), cobalt: std(0x9aa6b8, 0.35, 0.7), lead: std(0x6c727c, 0.6, 0.4), pack: std(0x46607e, 0.5, 0.35), cell: std(0x4f86b8, 0.45, 0.3), olive: std(0x5c5a30, 0.85, 0), glass: std(0x1f4fd0, 0.08, 0.1)
    };
    var WATER = std(0x2f86bd, 0.15, 0.1, { side: DS }), BRINE = std(0x1f97a8, 0.18, 0.05, { side: DS }), POND = [std(0x3fa9dc, 0.12, 0.05), std(0x1fb0a6, 0.12, 0.05), std(0x62b83e, 0.12, 0.05), std(0xe6d21e, 0.12, 0.05)];
    var NIS = std(0x1fa062, 0.2, 0.05, { side: DS }), COS = std(0xdc3f6e, 0.2, 0.05, { side: DS }), OIL = std(0xe0a21c, 0.2, 0.05, { side: DS }), OILCO = std(0x2f55d8, 0.2, 0.05, { side: DS }), LIQ = std(0xd9d465, 0.2, 0.05, { side: DS }), SLUR = std(0xc99a3c, 0.6, 0, { side: DS }), OLIVE = std(0x99995c, 0.55, 0, { side: DS }), GREY = std(0x6f6a70, 0.6, 0, { side: DS }), FROTH = std(0xf2f0e4, 0.7, 0);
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
    var SLAG = both(hot(1.15, 0xf0640f)), SLAGTOP = hot(1.5, 0xff7a1c, meltTex('70,18,0', 40)), IRON = both(hot(1.9, 0xffa13a)), BED = both(hot(0.95, 0xe85a12)), BEDTOP = hot(1.3, 0xff7a24, meltTex('80,20,0', 60));
    var SLAGD = both(hot(0.7, 0xb5400a)), MSALT = both(hot(0.7, 0xf0924a)), MSALTTOP = hot(0.9, 0xf7a55c, meltTex('150,60,10', 26)), WARM = both(hot(0.42, 0xd8702c)), MATTE = both(hot(0.8, 0xe08416)), HEATER = hot(1.5, 0xff8a2c), GLOWWALL = both(hot(0.75, 0xf08a3a));
    var SLAG_STREAM = basic(2.6, 0.9, 0.2), IRON_STREAM = basic(3.0, 1.5, 0.5), FLAME = basic(1.9, 0.62, 0.1, 0.55);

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

    /* ======================================================================
       LITHIUM FROM BRINE: salt lake, ponds, columns
       ====================================================================== */
    var LX0 = -49.6, LX1 = -41.4, LZ = -3.6, LH = 3.3;
    (function () {
      var g = G.brine, W = LX1 - LX0, D = 6.6;
      var FACE = crystalFace(512, 206, '#e9e4d8', function (c, w, h) {
        c.fillStyle = '#7ec4c6'; c.fillRect(0, h * 0.2, w, h * 0.54); for (var i = 0; i < 420; i++) { c.fillStyle = ['rgba(255,255,255,0.75)', 'rgba(236,244,240,0.7)', 'rgba(190,225,222,0.8)'][i % 3]; c.save(); c.translate(rr(0, w), rr(h * 0.16, h * 0.76)); c.rotate(rr(0, 3)); var s = rr(3, 13); c.fillRect(-s / 2, -s / 2, s, s * rr(0.6, 1)); c.restore(); }
        c.fillStyle = '#93755a'; c.beginPath(); c.moveTo(0, h); c.lineTo(0, h * 0.72); c.bezierCurveTo(w * 0.3, h * 0.82, w * 0.6, h * 0.7, w, h * 0.8); c.lineTo(w, h); c.fill(); for (i = 0; i < 200; i++) { c.fillStyle = i % 2 ? 'rgba(70,52,38,0.35)' : 'rgba(190,160,130,0.3)'; c.fillRect(rr(0, w), rr(h * 0.82, h), rr(3, 12), rr(2, 5)); }
      });
      var TOP = crystalFace(512, 412, '#f6f4ee', function (c, w, h) { c.strokeStyle = 'rgba(170,160,145,0.75)'; c.lineWidth = 3; var s = 44; for (var r = 0; r < 12; r++) for (var q = 0; q < 9; q++) { var x = q * s * 1.5 + rr(-4, 4), y = r * s * 0.87 * 1 + (q % 2) * s * 0.43 + rr(-4, 4); c.beginPath(); for (var k = 0; k <= 6; k++) c.lineTo(x + s * 0.52 * Math.cos(k * PI / 3), y + s * 0.5 * Math.sin(k * PI / 3)); c.stroke(); } });
      var b = mesh(new THREE.BoxGeometry(W, LH, D), [A.saltD, A.saltD, TOP, A.brown, FACE, A.brown]); put(g, b, (LX0 + LX1) / 2, LH / 2, LZ - D / 2);
      // a volcano behind the lake
      var v = mesh(new THREE.CylinderGeometry(0.55, 3.7, 4.6, 26, 5, true), A.volcano), p = v.geometry.attributes.position; for (var i = 0; i < p.count; i++) { var k = 1 + 0.09 * Math.sin(i * 2.4); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } v.geometry.computeVertexNormals(); put(g, v, -46.6, LH + 1.6, -12.4);
      put(g, mesh(new THREE.CylinderGeometry(0.56, 1.25, 1.15, 26, 1, true), A.salt), -46.6, LH + 3.42, -12.4);
      // a lagoon with flamingos
      var la = mesh(new THREE.CircleGeometry(1.5, 30), WATER, true); la.rotation.x = -PI / 2; la.scale.set(1.15, 0.62, 1); put(g, la, -47.3, LH + 0.02, LZ - 2.0);
      [[-47.9, -1.8, 0.3], [-46.9, -2.2, -0.6], [-47.3, -1.4, 2.6]].forEach(function (f) { var q = new THREE.Group(), pk = std(0xf58ba4, 0.7, 0), bd = mesh(new THREE.SphereGeometry(0.17, 14, 10), pk); bd.scale.set(1.5, 1, 1); put(q, bd, 0, 0.62, 0); beam(q, V(-0.05, 0, 0.03), V(-0.03, 0.5, 0.03), 0.03, pk); beam(q, V(0.08, 0, -0.03), V(0.03, 0.5, -0.03), 0.03, pk); tube(q, [V(0.2, 0.66, 0), V(0.34, 0.8, 0), V(0.28, 1.0, 0), V(0.4, 1.1, 0), V(0.5, 1.02, 0)], 0.035, pk, 14); put(q, mesh(new THREE.SphereGeometry(0.04, 8, 6), M.dark), 0.5, 1.0, 0); q.rotation.y = f[2]; put(g, q, f[0], LH, LZ + f[1]); });
      // the well: a cut pipe down into the brine, a pump on top
      var w = mesh(new THREE.CylinderGeometry(0.26, 0.26, LH + 0.6, 24, 1, true, PI / 2, PI), A.steel); put(g, w, -43.2, 0.9 + (LH + 0.6) / 2, LZ + 0.05); put(g, boxM(1.1, 0.22, 1.1, M.concrete), -43.2, LH + 0.11, LZ - 0.4);
      put(g, cylM(0.34, 0.34, 0.7, M.dark, 20), -43.2, LH + 0.55, LZ - 0.3); put(g, boxM(0.8, 1.0, 0.8, A.orange), -43.2, LH + 1.4, LZ - 0.3); put(g, cylM(0.3, 0.3, 0.3, M.yellow, 18), -43.2, LH + 2.05, LZ - 0.3);
      tube(g, [V(-42.8, LH + 0.7, LZ - 0.3), V(-41.6, LH + 0.75, LZ - 0.9), V(-41.0, LH + 0.7, -7), V(-40.5, LH + 0.75, -9.6), V(-39.0, LH + 0.7, -9.8)], 0.14, BRINE, 50);
    })();
    var wellD = swarm(G.brine, 26, BRINE), wellLi = swarm(G.brine, 12, A.li), wInfo = info(26, function () { return { k: rnd(), x: rr(-0.14, 0.14), s: rr(0.05, 0.09) }; });
    var lakeLi = swarm(G.brine, 26, A.li), lakeNa = swarm(G.brine, 60, A.na), lkInfo = info(60, function () { return { x: rr(LX0 + 0.4, LX1 - 0.4), y: rr(1.0, 2.5), a: rr(0, 6), s: rr(0.2, 0.6) }; });

    // ---- four ponds, drawn as steps so that each one can be seen. The brine gets stronger from the back to the front ----
    var PX0 = -39.7, PX1 = -27.0, PSTEP = [[-11.9, -8.9, 3.5], [-8.9, -5.7, 2.55], [-5.7, -2.3, 1.6], [-2.3, 1.7, 0.72]], pondTop = [];
    (function () {
      var g = G.brine; PSTEP.forEach(function (s, i) {
        var y = s[2]; layer(g, PX0, PX1, 0, y - 0.62, s[0], s[1], A.sand); layer(g, PX0 - 0.12, PX1 + 0.12, y - 0.62, y - 0.55, s[0], s[1] + 0.05, A.liner);
        layer(g, PX0, PX1, y - 0.55, y - 0.34 + 0.03 * i, s[0], s[1], [A.salt, std(0xf6cdbb, 0.9, 0), std(0xf3e7c0, 0.9, 0), A.salt][i]); layer(g, PX0, PX1, y - 0.34 + 0.03 * i, y, s[0], s[1], POND[i]);
        [PX0 - 0.1, PX1 + 0.1].forEach(function (x) { layer(g, x - 0.22, x + 0.22, 0, y + 0.16, s[0], s[1], A.sand); }); if (!i) layer(g, PX0 - 0.3, PX1 + 0.3, 0, y + 0.3, s[0] - 0.4, s[0], A.sand);
        var c = mesh(new THREE.PlaneGeometry(PX1 - PX0 - 0.3, s[1] - s[0] - 0.05), new THREE.MeshStandardMaterial({ color: POND[i].color.clone().multiplyScalar(0.5), roughness: 0.12, metalness: 0.1 }), true); c.rotation.x = -PI / 2; pondTop.push(put(g, c, (PX0 + PX1) / 2, y + 0.012, (s[0] + s[1]) / 2));
      });
      // salt that has been scraped out, and a loader
      pile(g, -36.9, 4.9, 1.7, 1.7, A.salt, 1.5); pile(g, -33.4, 5.1, 1.0, 0.9, A.salt, 1.4);
    })();
    var pondX = swarm(G.brine, 88, A.salt, UNIT_BOX), pxInfo = info(88, function (i) { return { p: i % 4, x: rr(PX0 + 0.3, PX1 - 0.3), k: rnd(), sp: rr(0.1, 0.2), s: rr(0.07, 0.13) }; });
    var pondV = swarm(G.brine, 60, basic(1, 1, 1, 0.5)), pvInfo = info(60, function (i) { var p = i % 4; return { p: p, x: rr(PX0 + 0.5, PX1 - 0.5), z: rr(PSTEP[p][0] + 0.4, PSTEP[p][1] - 0.3), k: rnd(), sp: rr(0.16, 0.3), s: rr(0.05, 0.1) }; });
    var spill = swarm(G.brine, 30, POND[1]), loader = new THREE.Group(); put(G.brine, loader, -30.2, 0, 4.6);
    var loaderArm = new THREE.Group();
    (function () {
      put(loader, boxM(1.5, 0.7, 1.1, M.yellow), 0.2, 0.85, 0); put(loader, boxM(0.7, 0.8, 0.95, M.dark), 0.3, 1.5, 0); put(loader, boxM(0.8, 0.1, 1.05, M.yellow), 0.3, 1.95, 0); [-0.4, 0.75].forEach(function (x) { [-0.55, 0.55].forEach(function (z) { var w = cylM(0.42, 0.42, 0.28, M.dark, 20); w.rotation.x = PI / 2; put(loader, w, x, 0.42, z); }); });
      put(loader, loaderArm, -0.4, 0.95, 0); beam(loaderArm, V(0, 0, 0.35), V(-1.0, -0.45, 0.35), 0.12, M.yellow); beam(loaderArm, V(0, 0, -0.35), V(-1.0, -0.45, -0.35), 0.12, M.yellow); put(loaderArm, boxM(0.5, 0.5, 1.3, M.steel), -1.25, -0.5, 0); put(loaderArm, boxM(0.42, 0.3, 1.1, A.salt), -1.28, -0.22, 0);
    })();

    // ---- three columns: one loads, one is rinsed, one gives the lithium back ----
    var DX = [-23.6, -20.4, -17.2], DZ = -3.6, DR = 1.25, D0 = 2.0, D1 = 7.4;
    (function () {
      var g = G.brine, y0 = D0 - 0.6, y1 = D1 + 0.7;
      DX.forEach(function (x) {
        cut(g, x, DZ, [[0, y0], [0.7, y0 + 0.12], [DR, D0], [DR, D1], [0.7, y1 - 0.12], [0, y1], [0, y1 - 0.12], [0.65, y1 - 0.24], [DR - 0.12, D1 - 0.05], [DR - 0.12, D0 + 0.05], [0.65, y0 + 0.24], [0, y0 + 0.12]], A.shell);
        fill(g, x, DZ, DR - 0.13, D0 + 0.02, D1 - 0.05, BRINE); legs(g, x, DZ, 1.25, D0 + 0.4, M.frame, 0.2); [D0 + 0.5, D1 - 0.5].forEach(function (y) { hoop(g, x, y, DZ, DR + 0.03, 0.06, M.dark); });
        pipe(g, V(x - 0.25, y1 - 0.1, DZ), V(x - 0.25, 9.3, DZ), 0.12, BRINE); pipe(g, V(x + 0.25, y1 - 0.1, DZ), V(x + 0.25, 9.9, DZ), 0.12, M.blue); pipe(g, V(x - 0.25, y0 + 0.1, DZ), V(x - 0.25, 0.75, DZ), 0.12, BRINE); pipe(g, V(x + 0.25, y0 + 0.1, DZ), V(x + 0.25, 0.35, DZ), 0.12, A.li);
      });
      gasPipe(g, V(-26.4, 9.3, DZ), V(DX[2] - 0.2, 9.3, DZ), 0.17, '#4fa9b5', '#2b7f8c'); gasPipe(g, V(-26.4, 9.9, DZ), V(DX[2] + 0.3, 9.9, DZ), 0.17, '#5aa6d8', '#2c6fa8'); gasPipe(g, V(DX[2] - 0.2, 0.75, DZ), V(-26.4, 0.75, DZ), 0.17, '#4fa9b5', '#2b7f8c'); gasPipe(g, V(DX[0] + 0.2, 0.35, DZ), V(-14.4, 0.35, DZ), 0.17, '#f09ac4', '#c2468a'); gasPipe(g, V(-14.4, 0.35, DZ), V(-14.4, 6.3, DZ), 0.15, '#f09ac4', '#c2468a'); gasPipe(g, V(-14.4, 6.3, DZ), V(-13.2, 6.3, DZ), 0.15, '#f09ac4', '#c2468a');
      [-26.4].forEach(function (x) { gasPipe(g, V(x, 0.8, DZ), V(x, 9.3, DZ), 0.15, '#4fa9b5', '#2b7f8c'); }); beam(g, V(-26.7, 0, DZ - 1.2), V(-26.7, 10.2, DZ - 1.2), 0.2, M.frame); beam(g, V(-15.4, 0, DZ - 1.6), V(-15.4, 10.2, DZ - 1.6), 0.2, M.frame); beam(g, V(-26.7, 10.2, DZ - 1.4), V(-15.4, 10.2, DZ - 1.4), 0.2, M.frame);
      domed(g, -26.4, -7.6, 1.2, 1.2, 4.4, M.blue);
    })();
    var BEADN = 0, beads, beadL = []; (function () { DX.forEach(function (x, c) { for (var r = 0; r < 15; r++) for (var k = 0; k < 6; k++) beadL.push({ c: c, x: x - 0.93 + k * 0.36 + (r % 2 ? 0.08 : -0.02), y: D1 - 0.35 - r * 0.345, f: r / 14 }); }); BEADN = beadL.length; beads = swarm(G.brine, BEADN, A.bead, new THREE.SphereGeometry(1, 14, 10)); beads.castShadow = true; beadL.forEach(function (b, i) { dot(beads, i, b.x, b.y, DZ + 0.06, 0.175); beads.setColorAt(i, new THREE.Color(0xf4e6c8)); }); })();
    var CB0 = new THREE.Color(0.86, 0.72, 0.46), CB1 = new THREE.Color(0.86, 0.22, 0.5), cT = new THREE.Color(), dleD = swarm(G.brine, 66, A.na), dleL = swarm(G.brine, 24, A.li), dlInfo = info(66, function (i) { return { c: i % 3, x: rr(-0.95, 0.95), k: rnd(), sp: rr(0.2, 0.36), s: rr(0.05, 0.08) }; });

    /* ======================================================================
       LITHIUM FROM ROCK: pit, cyclone, flotation, two kilns, leaching
       ====================================================================== */
    (function () {
      var g = G.rock, X0 = -49.6, X1 = -42.0, S = [[-11.6, -8.2, 5.4], [-8.2, -5.2, 3.6], [-5.2, -2.0, 1.8]];
      S.forEach(function (s, i) {
        var F = crystalFace(512, 130, ['#a89b88', '#b1a48f', '#a19480'][i], function (c, w, h) { for (var k = 0; k < 90; k++) { c.fillStyle = ['rgba(238,200,180,0.75)', 'rgba(245,238,225,0.8)', 'rgba(120,112,104,0.5)'][k % 3]; c.beginPath(); var x = rr(0, w), y = rr(0, h), r = rr(4, 15); for (var j = 0; j < 6; j++) c.lineTo(x + r * rr(0.6, 1) * Math.cos(j * 1.05), y + r * rr(0.6, 1) * Math.sin(j * 1.05)); c.fill(); } for (k = 0; k < 34; k++) { c.save(); c.translate(rr(0, w), rr(0, h)); c.rotate(rr(-1.2, 1.2)); var L = rr(28, 80), t = rr(9, 17); c.fillStyle = 'rgba(98,168,112,0.97)'; c.fillRect(-L / 2, -t / 2, L, t); c.strokeStyle = 'rgba(70,110,80,0.6)'; c.lineWidth = 1.5; for (j = 1; j < 3; j++) { c.beginPath(); c.moveTo(-L / 2, -t / 2 + j * t / 3); c.lineTo(L / 2, -t / 2 + j * t / 3); c.stroke(); } c.restore(); } });
        var b = mesh(new THREE.BoxGeometry(X1 - X0, s[2], s[1] - s[0]), [F, A.peg, A.peg, A.peg, F, A.peg]); put(g, b, (X0 + X1) / 2, s[2] / 2, (s[0] + s[1]) / 2);
      });
      for (var i = 0; i < 15; i++) { var c = boxM(0.24, rr(0.7, 1.5), 0.34, A.spod), s = S[i % 3]; put(g, c, rr(X0 + 0.5, X1 - 0.5), s[2] - 0.05, rr(s[0] + 0.5, s[1] - 0.3)); c.rotation.set(rr(-0.7, 0.7), rr(0, 3), rr(-0.9, 0.9)); }
      // drill rig on the middle bench
      var d = new THREE.Group(); put(d, boxM(1.4, 0.6, 1.0, A.orange), 0, 0.5, 0); put(d, boxM(0.6, 0.7, 0.8, M.dark), 0.3, 1.1, 0); [-0.45, 0.45].forEach(function (z) { put(d, boxM(1.7, 0.34, 0.26, M.dark), 0, 0.2, z); }); beam(d, V(-0.75, 0.3, 0.2), V(-0.75, 3.4, 0.2), 0.22, M.yellow); put(g, d, -45.2, 3.6, -6.7);
      truck(g, -46.6, 1.2, M.yellow, A.spod, 0.05); pile(g, -42.6, 0.2, 1.3, 1.2, A.peg, 1.3);
      conveyor(g, V(-42.8, 0.8, -1.6), V(-40.2, 8.2, -6.4), 0.7, A.peg, { speed: 1.1 });
    })();
    var drillRod = put(G.rock, cylM(0.06, 0.06, 2.6, M.steel, 10), -45.95, 4.8, -6.5);
    // ---- cyclone with heavy liquid: heavy spodumene leaves below, light quartz and feldspar above ----
    var CYX = -39.6, CYZ = -6.6;
    (function () {
      var g = G.rock; cut(g, CYX, CYZ, [[0.3, 2.6], [0.42, 2.6], [1.22, 6.2], [1.22, 7.6], [0.45, 7.6], [0.45, 7.5], [1.1, 7.5], [1.1, 6.22], [0.3, 2.7]], A.shell); cut(g, CYX, CYZ, [[0.38, 6.6], [0.46, 6.6], [0.46, 8.4], [0.38, 8.4]], M.dark);
      fill(g, CYX, CYZ, 1.08, 6.2, 7.1, GREY); legs(g, CYX, CYZ, 1.6, 6.4, M.frame, 0.2); funnel(g, CYX - 1.4, 8.2, CYZ, 0.8, 0.3, 0.8, A.green); pipe(g, V(CYX - 1.4, 7.8, CYZ), V(CYX - 0.9, 7.2, CYZ + 0.2), 0.16, A.green);
      tube(g, [V(CYX, 8.4, CYZ), V(CYX + 0.1, 9.0, CYZ), V(CYX + 1.2, 9.0, CYZ), V(CYX + 2.0, 8.2, CYZ), V(CYX + 2.2, 5.4, CYZ)], 0.17, A.green, 30); pile(g, CYX + 2.3, CYZ + 0.4, 0.9, 1.1, A.feld, 1.0); pile(g, CYX, CYZ + 0.3, 0.8, 1.1, A.spod, 1.1);
    })();
    var cyH = swarm(G.rock, 44, A.spod, ICO), cyL = swarm(G.rock, 36, A.feld, ICO), cyInfo = info(44, function () { return { k: rnd(), sp: rr(0.2, 0.32), a: rr(0, 6), s: rr(0.06, 0.1) }; });
    // ---- flotation: soap makes spodumene cling to bubbles ----
    var FX0 = -40.4, FX1 = -36.0, FZ0 = -0.4, FZ1 = 2.6;
    (function () {
      var g = G.rock; tray(g, FX0, FX1, 0.3, 3.5, FZ0, FZ1, 0.12, A.navy); layer(g, FX0 + 0.12, FX1 - 0.12, 0.42, 2.9, FZ0 + 0.12, FZ1 - 0.3, WATER); layer(g, FX0 - 0.35, FX1 + 0.35, 0, 0.3, FZ0 - 0.2, FZ1 + 0.1, M.concrete);
      for (var i = 0; i < 46; i++) { var b = mesh(new THREE.SphereGeometry(rr(0.16, 0.34), 10, 7), FROTH); b.scale.y = 0.75; put(g, b, rr(FX0 + 0.3, FX1 - 0.3), 3.05 + rr(-0.05, 0.3), rr(FZ0 + 0.3, FZ1 - 0.35)); }
      layer(g, FX1, FX1 + 0.7, 2.5, 2.62, FZ0, FZ1, A.steel); layer(g, FX1 + 0.62, FX1 + 0.7, 2.6, 3.0, FZ0, FZ1, A.steel); pipe(g, V(FX1 + 0.4, 2.5, 1.0), V(FX1 + 0.4, 0.5, 1.0), 0.13, FROTH); pile(g, FX1 + 0.6, 4.2, 1.0, 0.9, A.spod, 1.2);
    })();
    var flRot = stirrer(G.rock, (FX0 + FX1) / 2, 0.7, 4.0, FZ1 - 0.7, 0.75), flB = swarm(G.rock, 60, basic(1, 1, 1, 0.75)), flG = swarm(G.rock, 60, A.spod, OCT), flQ = swarm(G.rock, 26, A.quartz, OCT), flInfo = info(60, function () { return { x: rr(FX0 + 0.4, FX1 - 0.4), k: rnd(), sp: rr(0.22, 0.4), s: rr(0.07, 0.13), a: rr(0, 6) }; });
    // ---- calcining kiln: about 1,000 degrees open the crystal ----
    var KLX0 = -34.6, KLX1 = -24.6, KLY = 6.9, KLZ = -6.5, kiln, kilnT = [];
    (function () {
      var g = G.rock; kiln = drum(g, KLX0, KLX1, KLY, KLZ, 1.45, 0.3, A.shell, A.brickL, -0.05); [-3.4, 3.0].forEach(function (x) { kilnT.push(tyre(kiln, x, 1.6, 0.42, M.dark)); put(g, boxM(1.1, KLY - 1.6, 2.2, M.concrete), -29.6 + x, (KLY - 1.6) / 2 - 0.05, KLZ); });
      put(g, boxM(0.5, 3.7, 3.4, M.grey), KLX0 - 0.25, KLY + 0.4, KLZ); put(g, boxM(0.5, 3.7, 3.4, M.grey), KLX1 + 0.3, KLY - 0.4, KLZ); beam(g, V(KLX0 - 0.3, 0, KLZ - 1.2), V(KLX0 - 0.3, KLY - 1.4, KLZ - 1.2), 0.3, M.frame); beam(g, V(KLX1 + 0.4, 0, KLZ - 1.2), V(KLX1 + 0.4, KLY - 2.0, KLZ - 1.2), 0.3, M.frame);
      pipe(g, V(KLX1 + 0.5, KLY - 0.2, KLZ), V(KLX1 + 1.9, KLY - 0.2, KLZ), 0.22, M.blue); pipe(g, V(KLX0 - 0.3, KLY + 2.1, KLZ), V(KLX0 - 0.3, KLY + 3.4, KLZ), 0.34, M.light); pipe(g, V(KLX0 - 0.3, KLY + 3.4, KLZ), V(KLX0 - 0.3, KLY + 3.4, -11.6), 0.34, M.light); put(g, cylM(0.36, 0.55, 14.2, M.light, 20), KLX0 - 0.3, 7.1, -11.9); stackBands(g, KLX0 - 0.3, -11.9, 14.2, 0.4);
      conveyor(g, V(-37.0, 0.9, -3.4), V(KLX0 + 0.1, 9.4, KLZ + 0.6), 0.6, A.spod, { speed: 1.1 });
    })();
    bed(kiln, 5.2, 1.13, -0.52, A.spod).position.x = -4.8; bed(kiln, 4.4, 1.13, -0.52, A.spodB).position.x = 0.4; var klG = swarm(kiln, 60, A.bead, ICO), klInfo = info(60, function (i) { return { k: i / 60 + rr(0, 0.02), a: rr(-0.5, 0.9), s: rr(0.1, 0.17) }; }), klSmoke = smoke(G.rock, V(KLX0 - 0.3, 14.4, -11.9), { n: 7, life: 7, rise: 5, spread: 0.9, size: 2.4, opacity: 0.2, windX: 0.9 });
    var klFlame = swarm(kiln, 26, FLAME), klGlow = put(kiln, sprite('#ff9a40', 3.8, 0.6), 3.7, 0.1, 0.4); klG.castShadow = false;
    // ---- acid kiln at 250 degrees, and leaching with water ----
    var AKX0 = -23.4, AKX1 = -16.6, AKY = 3.9, AKZ = -4.0, akiln, akG, akInfo;
    (function () {
      var g = G.rock; akiln = drum(g, AKX0, AKX1, AKY, AKZ, 1.15, 0.12, A.navy, A.steel, -0.04); [-2.2, 2.2].forEach(function (x) { tyre(akiln, x, 1.26, 0.32, M.yellow); put(g, boxM(0.8, 2.6, 1.8, M.concrete), -20 + x, 1.3, AKZ); }); bed(akiln, 6.5, 1.0, -0.4, SLUR);
      domed(g, -21.6, -9.6, 1.25, 1.2, 4.6, A.acid); tube(g, [V(-21.6, 5.4, -9.6), V(-21.6, 6.8, -9.4), V(-23.0, 6.9, -6.0), V(-23.6, 5.6, -4.2), V(-23.3, 4.4, -4.0)], 0.12, A.acid, 40);
      put(g, boxM(0.4, 2.8, 2.8, M.grey), AKX0 - 0.2, AKY, AKZ); put(g, boxM(0.4, 2.8, 2.8, M.grey), AKX1 + 0.2, AKY - 0.1, AKZ); pipe(g, V(-24.2, 4.6, -6.0), V(-23.6, 4.6, -4.6), 0.3, M.grey); pipe(g, V(AKX1 + 0.1, 2.8, AKZ + 0.6), V(-17.4, 3.1, 1.6), 0.26, M.grey);
      tank(g, -18.0, 2.6, 1.5, 0.4, 3.2, 2.8, WATER); pile(g, -23.6, 3.9, 1.6, 1.3, A.saltD, 1.3); put(g, boxM(0.7, 1.6, 1.8, A.green), -21.2, 0.8, 3.0); for (var i = 0; i < 6; i++) put(g, boxM(0.08, 1.8, 2.0, A.white), -21.46 + i * 0.12, 0.95, 3.0);
      gasPipe(g, V(-16.6, 0.5, 2.4), V(-14.6, 0.5, 0.4), 0.15, '#f09ac4', '#c2468a'); gasPipe(g, V(-14.6, 0.5, 0.4), V(-14.6, 6.3, -2.6), 0.15, '#f09ac4', '#c2468a'); gasPipe(g, V(-14.6, 6.3, -2.6), V(-13.2, 6.3, -3.4), 0.15, '#f09ac4', '#c2468a');
    })();
    akG = swarm(akiln, 40, A.spodB, ICO); akInfo = info(40, function (i) { return { k: i / 40, z: rr(-0.3, 0.75), s: rr(0.07, 0.12) }; }); var lchRot = stirrer(G.rock, -18.0, 0.8, 3.7, 2.55, 0.7), lchLi = swarm(G.rock, 34, A.li), lchS = swarm(G.rock, 26, A.spodB, ICO);

    /* ======================================================================
       BOTH LITHIUM ROUTES: soda ash makes the carbonate fall out
       ====================================================================== */
    var CTX = -11.4, CTZ = -3.4, CTR = 1.95;
    tank(G.lith, CTX, CTZ, CTR, 0.7, 6.0, 5.3, LIQ, A.inox);
    var ctRot = stirrer(G.lith, CTX, 1.6, 6.9, CTZ + 0.05, 1.1), ctW = swarm(G.lith, 90, A.salt, UNIT_BOX), ctInfo = info(90, function () { return { x: rr(-1.7, 1.7), k: rnd(), sp: rr(0.08, 0.18), s: rr(0.06, 0.13), a: rr(0, 6) }; }), ctSed = fill(G.lith, CTX, CTZ, CTR - 0.14, 0.84, 1.35, A.salt), ctSteam = smoke(G.lith, V(CTX - 0.9, 6.2, CTZ), { n: 8, life: 3.4, rise: 3.4, spread: 0.8, size: 1.7, opacity: 0.4, color: '#e8edf0', map: PUFF });
    (function () {
      var g = G.lith; layer(g, CTX - 2.1, CTX + 2.1, 6.0, 6.12, CTZ - 1.9, CTZ - 0.1, M.grey); railing(g, V(CTX - 2.1, 6.12, CTZ - 1.9), V(CTX + 2.1, 6.12, CTZ - 1.9));
      // soda ash silo with a screw
      put(g, cylM(1.05, 1.05, 3.0, A.white, 26), -8.0, 8.2, -7.0); put(g, cylM(1.05, 0.25, 1.5, A.white, 26), -8.0, 5.95, -7.0); put(g, mesh(new THREE.ConeGeometry(1.1, 0.6, 26), M.blue), -8.0, 10.0, -7.0); legs(g, -8.0, -7.0, 1.1, 7.0, M.frame, 0.2); pipe(g, V(-8.0, 5.3, -7.0), V(-10.4, 6.9, -3.9), 0.2, M.light); pipe(g, V(-10.4, 6.9, -3.9), V(-10.4, 6.0, -3.9), 0.2, M.light);
      // belt filter, dryer, bags
      layer(g, -8.7, -4.9, 1.7, 1.95, -3.6, -2.2, M.blue); [-8.4, -5.2].forEach(function (x) { [-3.4, -2.4].forEach(function (z) { beam(g, V(x, 0, z), V(x, 1.8, z), 0.14, M.frame); }); }); pipe(g, V(CTX + 1.2, 1.0, CTZ + 0.8), V(-8.4, 2.6, -2.9), 0.15, M.light); layer(g, -8.2, -5.2, 1.95, 2.13, -3.4, -2.4, A.salt);
      var LAB = std(0xffffff, 0.9, 0, { map: tex(makeCanvas(128, 128, function (c, w, h) { c.fillStyle = '#f4f6f7'; c.fillRect(0, 0, w, h); c.fillStyle = '#c2468a'; c.fillRect(0, h * 0.62, w, h * 0.1); c.fillStyle = '#37414c'; c.font = 'bold 34px sans-serif'; c.textAlign = 'center'; c.fillText('Li₂CO₃', w / 2, h * 0.45); })) });
      [[-10.6, 3.6, 0], [-8.9, 3.8, 0], [-7.2, 3.6, 0], [-9.7, 3.5, 1.3]].forEach(function (b) { var m = mesh(new THREE.BoxGeometry(1.35, 1.3, 1.3), [A.bag, A.bag, A.bag, A.bag, LAB, A.bag]); put(g, m, b[0], 0.75 + b[2], b[1]); }); put(g, boxM(5.4, 0.14, 1.5, A.trunk), -8.9, 0.07, 3.7);
    })();
    var cake = swarm(G.lith, 24, A.salt, ICO);

    /* ======================================================================
       NICKEL AND COBALT FROM ORE: laterite, kiln and furnace, flash furnace, converter, autoclave
       ====================================================================== */
    (function () {
      var g = G.nickel, X0 = -49.6, X1 = -42.4, Z0 = -10.8, Z1 = -3.0, L = [[0, 1.0, A.peri, '#5a6b5c'], [1.0, 2.5, A.sap, '#74863c'], [2.5, 3.3, A.yellow, '#b87814'], [3.3, 4.7, A.red, '#8f2f19'], [4.7, 5.1, A.crust, '#64251a']];
      L.forEach(function (s, i) {
        var F = crystalFace(512, 110, s[3], function (c, w, h) {
          var k, x, y, r, j; for (k = 0; k < 150; k++) { c.fillStyle = k % 2 ? 'rgba(255,240,210,0.14)' : 'rgba(30,15,5,0.16)'; c.fillRect(rr(0, w), rr(0, h), rr(3, 16), rr(2, 6)); }
          if (i === 1) for (k = 0; k < 16; k++) { x = rr(0, w); y = rr(h * 0.1, h); r = rr(9, 26); c.fillStyle = 'rgba(82,100,84,0.95)'; c.beginPath(); c.ellipse(x, y, r, r * 0.7, rr(0, 3), 0, 7); c.fill(); c.strokeStyle = 'rgba(120,190,90,0.9)'; c.lineWidth = 3; c.stroke(); }
          if (i === 0) for (k = 0; k < 12; k++) { c.strokeStyle = 'rgba(150,180,120,0.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(rr(0, w), 0); c.lineTo(rr(0, w), h); c.stroke(); }
        });
        var step = i > 1 ? 1.5 : 0, b = mesh(new THREE.BoxGeometry(X1 - X0, s[1] - s[0], Z1 - Z0 - step), [s[2], s[2], s[2], s[2], F, s[2]]); put(g, b, (X0 + X1) / 2, (s[0] + s[1]) / 2, (Z0 + Z1 - step) / 2);
      });
      for (var i = 0; i < 13; i++) { var x = rr(X0 + 0.6, X1 - 0.6), z = rr(Z0 + 0.4, Z1 - 2.7), h = rr(0.7, 1.3), k; put(g, cylM(0.07, 0.11, h, A.trunk, 8), x, 5.1 + h / 2, z); for (k = 0; k < 3; k++) { var f = mesh(new THREE.IcosahedronGeometry(rr(0.42, 0.66), 1), A.leaf); f.scale.y = 0.75; put(g, f, x + rr(-0.35, 0.35), 5.1 + h + rr(0, 0.45), z + rr(-0.3, 0.3)); } }
      truck(g, -47.4, 0.0, M.yellow, A.red, 0.03); conveyor(g, V(-43.6, 0.8, -1.4), V(-40.4, 9.3, -5.7), 0.7, A.sap, { speed: 1.1 });
      // stack of filtered red mud in front
      [[-46.6, 5.0, 2.1, 1.4], [-43.9, 4.8, 1.5, 1.05]].forEach(function (p) { pile(g, p[0], p[1], p[2], p[3], A.mud, 1.35); });
    })();
    var dig = new THREE.Group(), digBoom = new THREE.Group(), digArm = new THREE.Group(); put(G.nickel, dig, -44.6, 2.5, -3.75);
    (function () {
      [-0.42, 0.42].forEach(function (z) { put(dig, boxM(1.5, 0.3, 0.26, M.dark), 0, 0.15, z); }); put(dig, boxM(1.2, 0.6, 1.0, M.yellow), 0.15, 0.66, 0); put(dig, boxM(0.5, 0.6, 0.5, M.dark), -0.15, 1.2, 0.2);
      put(dig, digBoom, -0.4, 0.8, 0); beam(digBoom, V(0, 0, 0), V(-1.1, 1.0, 0), 0.2, M.yellow); put(digBoom, digArm, -1.1, 1.0, 0); beam(digArm, V(0, 0, 0), V(-0.75, -1.0, 0), 0.16, M.yellow); put(digArm, boxM(0.45, 0.42, 0.62, M.steel), -0.75, -1.15, 0); put(digArm, boxM(0.36, 0.2, 0.5, A.red), -0.75, -0.93, 0);
    })();

    // ---- rotary kiln: dries the ore and starts the reduction ----
    var NKX0 = -40.4, NKX1 = -31.6, NKY = 7.9, NKZ = -5.7, nkiln, nkT = [];
    (function () {
      var g = G.nickel; nkiln = drum(g, NKX0, NKX1, NKY, NKZ, 1.4, 0.26, A.redP, A.brick, -0.045); [-2.9, 2.7].forEach(function (x) { tyre(nkiln, x, 1.54, 0.4, M.dark); put(g, boxM(0.9, NKY - 1.5, 2.0, M.concrete), -36 + x, (NKY - 1.5) / 2, NKZ - 0.6); });
      put(g, boxM(0.45, 3.4, 3.2, M.grey), NKX0 - 0.22, NKY + 0.3, NKZ); put(g, boxM(0.5, 3.4, 3.2, M.grey), NKX1 + 0.25, NKY - 0.3, NKZ); pipe(g, V(NKX0 - 0.2, NKY + 1.9, NKZ - 0.6), V(NKX0 - 0.2, NKY + 3.0, NKZ - 0.6), 0.32, M.light); pipe(g, V(NKX0 - 0.2, NKY + 3.0, NKZ - 0.6), V(NKX0 - 0.2, NKY + 3.0, -11.6), 0.32, M.light); put(g, cylM(0.36, 0.55, 14.4, M.light, 20), NKX0 - 0.2, 7.2, -11.9); stackBands(g, NKX0 - 0.2, -11.9, 14.4, 0.4);
      pipe(g, V(NKX1 + 0.4, NKY - 1.0, NKZ), V(NKX1 + 1.7, NKY - 1.9, NKZ + 0.9), 0.3, M.grey);
    })();
    bed(nkiln, 8.6, 1.12, -0.52, A.red); var nkG = swarm(nkiln, 60, A.sap, ICO), nkInfo = info(60, function (i) { return { k: i / 60 + rr(0, 0.02), a: rr(-0.5, 0.9), s: rr(0.1, 0.17) }; }), nkFlame = swarm(nkiln, 26, FLAME), nkGlow = put(nkiln, sprite('#ff9a40', 3.6, 0.6), 3.3, 0.1, 0.4), nkSmoke = smoke(G.nickel, V(NKX0 - 0.2, 14.6, -11.9), { n: 7, life: 7, rise: 5, spread: 0.9, size: 2.4, opacity: 0.2, windX: 0.9 });
    // ---- electric furnace: three electrodes melt the hot ore ----
    var EFX = -27.6, EFZ = -4.4, EFR = 3.0;
    cut(G.nickel, EFX, EFZ, [[0, 0.6], [EFR + 0.3, 0.6], [EFR + 0.3, 5.7], [EFR - 0.25, 5.7], [EFR - 0.25, 1.3], [0, 1.3]], A.shell, A.brick); cut(G.nickel, EFX, EFZ, [[0, 5.85], [EFR + 0.3, 5.7], [EFR + 0.3, 5.95], [0, 6.2]], A.shell, A.brick);
    put(G.nickel, cylM(EFR + 0.7, EFR + 0.7, 0.6, M.concrete, 40), EFX, 0.3, EFZ);
    fill(G.nickel, EFX, EFZ, EFR - 0.27, 1.3, 2.0, IRON); fill(G.nickel, EFX, EFZ, EFR - 0.27, 2.0, 3.6, SLAG, SLAGTOP);
    [-1, 1].forEach(function (s) { var p = mesh(new THREE.ConeGeometry(0.85, 1.1, 18, 1, true, PI / 2, PI), A.red); p.material.side = DS; put(G.nickel, p, EFX + s * 2.05, 4.1, EFZ + 0.02); });
    var efE = [-1.45, 0, 1.45].map(function (x) { var g = new THREE.Group(); put(g, cylM(0.34, 0.34, 6.2, M.dark, 22), 0, 3.1, 0); put(g, cylM(0.5, 0.5, 0.5, A.cu, 22), 0, 4.7, 0); return put(G.nickel, g, EFX + x, 3.0, EFZ - 0.25); }), efGlow = put(G.nickel, sprite('#ffab5a', 5.6, 0.8), EFX, 3.4, EFZ + 0.5);
    (function () {
      var g = G.nickel; [-1.45, 0, 1.45].forEach(function (x) { tube(g, [V(EFX + x, 7.7, EFZ - 0.6), V(EFX + x, 7.4, -6.6), V(EFX + x, 8.2, -8.2)], 0.09, A.cop, 14); }); layer(g, EFX - 2.4, EFX + 2.4, 0, 3.0, -9.9, -8.9, M.grey); layer(g, EFX - 2.3, EFX + 2.3, 8.1, 8.4, -8.5, -8.1, A.cop);
      [-1.4, 1.4].forEach(function (x) { funnel(g, EFX + x * 1.6, 8.3, EFZ - 1.4, 0.95, 0.3, 1.3, M.grey); pipe(g, V(EFX + x * 1.6, 7.7, EFZ - 1.4), V(EFX + x * 1.45, 5.9, EFZ - 0.6), 0.17, M.grey); });
      pipe(g, V(NKX1 + 1.7, 6.0, NKZ + 0.9), V(EFX - 2.25, 8.9, EFZ - 1.4), 0.16, M.grey);
      [[-1, 1.5], [1, 2.6]].forEach(function (s) { var a = beam(g, V(EFX + s[0] * (EFR + 0.15), s[1], EFZ - 0.1), V(EFX + s[0] * (EFR + 0.95), s[1] - 0.25, EFZ + 1.5), 0.3, M.dark); }); [[-1, A.navy], [1, A.shell]].forEach(function (s) { cut(g, EFX + s[0] * (EFR + 1.0), EFZ + 1.65, [[0, 0.1], [0.62, 0.1], [0.74, 1.15], [0.64, 1.15], [0.52, 0.2], [0, 0.2]], A.shell); });
    })();
    var efFe = makeStream(G.nickel, 0.09, IRON_STREAM, '#ffb060'), efSl = makeStream(G.nickel, 0.1, SLAG_STREAM, '#ff8a3a'), efFeP = put(G.nickel, cylM(0.56, 0.5, 0.05, IRON, 26), EFX - EFR - 1.0, 0.3, EFZ + 1.65), efSlP = put(G.nickel, cylM(0.56, 0.5, 0.05, SLAG, 26), EFX + EFR + 1.0, 0.3, EFZ + 1.65), efDrops = swarm(G.nickel, 40, basic(2.6, 1.7, 0.8)), efInfo = info(40, function () { return { x: rr(-2.5, 2.5), k: rnd(), sp: rr(0.12, 0.22), s: rr(0.05, 0.1) }; });

    // ---- flash furnace: the powder burns while it falls ----
    var FFX0 = -22.4, FFX1 = -14.2, FFZ0 = -7.0, FFZ1 = -3.2, FSX = -20.9, FSZ = -5.0;
    (function () {
      var g = G.nickel; layer(g, FFX0 - 0.2, FFX1 + 0.2, 0, 0.5, FFZ0, FFZ1 + 0.2, M.concrete); tray(g, FFX0, FFX1, 0.5, 3.3, FFZ0, FFZ1, 0.34, A.brick); layer(g, FFX0 + 0.34, FFX1 - 0.34, 0.84, 1.5, FFZ0 + 0.34, FFZ1 - 0.02, MATTE); layer(g, FFX0 + 0.34, FFX1 - 0.34, 1.5, 2.0, FFZ0 + 0.34, FFZ1 - 0.02, SLAGD);
      layer(g, FSX + 1.45, -17.0, 3.3, 3.65, FFZ0, FFZ1, A.shell); layer(g, -14.9, FFX1, 3.3, 3.65, FFZ0, FFZ1, A.shell);
      cut(g, FSX, FSZ, ringP(1.18, 1.46, 3.3, 9.0), A.shell, A.brick); cut(g, FSX, FSZ, ringP(1.1, 1.19, 3.3, 9.0), GLOWWALL); cut(g, FSX, FSZ, [[0, 9.0], [1.46, 9.0], [1.46, 9.3], [0, 9.3]], A.shell); [4.6, 6.2, 7.8].forEach(function (y) { var h = mesh(new THREE.TorusGeometry(1.5, 0.07, 6, 30, PI), M.dark); h.rotation.x = -PI / 2; put(g, h, FSX, y, FSZ); });
      put(g, cylM(0.3, 0.3, 1.0, M.steel, 18), FSX, 9.8, FSZ); funnel(g, FSX, 11.0, FSZ, 0.95, 0.35, 1.3, A.olive); pipe(g, V(FSX - 1.9, 10.0, FSZ), V(FSX - 0.2, 10.0, FSZ), 0.16, M.blue); pipe(g, V(FSX - 1.9, 10.0, FSZ), V(FSX - 1.9, 10.0, -11.0), 0.16, M.blue);
      layer(g, -17.0, -14.9, 3.3, 9.2, FFZ0 + 0.3, -4.6, A.shell); layer(g, -17.0, -14.9, 9.2, 9.9, -9.4, -4.6, M.light); pipe(g, V(-16, 9.2, -9.3), V(-12.8, 9.2, -11.6), 0.5, M.light); domed(g, -12.0, -12.2, 1.3, 0.6, 9.6, A.acid); domed(g, -9.0, -12.2, 1.3, 0.6, 8.2, M.light); pipe(g, V(-12.0, 9.9, -12.2), V(-9.0, 8.6, -12.2), 0.25, M.light);
    })();
    var ffP = swarm(G.nickel, 80, basic(3.0, 1.7, 0.6)), ffQ = swarm(G.nickel, 50, A.ore), ffInfo = info(80, function () { return { a: rr(-1, 1), k: rnd(), sp: rr(0.5, 0.85), s: rr(0.04, 0.09) }; }), ffGas = swarm(G.nickel, 36, basic(1.0, 0.86, 0.45, 0.6)), ffGlow = put(G.nickel, sprite('#ffb35a', 5.4, 0.9), FSX, 5.2, FSZ + 0.6), ffTap = makeStream(G.nickel, 0.09, basic(3.0, 2.0, 0.5), '#ffcf70');
    // ---- converter: air blows the iron and the sulfur out of the matte ----
    var COX0 = -12.9, COX1 = -7.7, COY = 3.5, COZ = -4.4, conv, coHood;
    (function () {
      var g = G.nickel; conv = drum(g, COX0, COX1, COY, COZ, 1.65, 0.34, A.shell, A.brick, 0); [-1.75, 1.75].forEach(function (x) { tyre(conv, x, 1.8, 0.36, M.yellow); put(g, boxM(0.8, 1.7, 2.6, M.concrete), -10.3 + x, 0.85, COZ); }); bed(conv, 4.6, 1.3, -0.3, MATTE);
      for (var i = 0; i < 8; i++) beam(conv, V(-1.9 + i * 0.54, -0.55, -1.2), V(-1.9 + i * 0.54, -0.9, -2.3), 0.1, M.steel); gasPipe(g, V(COX0 + 0.2, COY - 0.95, COZ - 2.35), V(COX1 - 0.2, COY - 0.95, COZ - 2.35), 0.2, '#5aa6d8', '#2c6fa8');
      var h = mesh(new THREE.CylinderGeometry(0.65, 1.7, 2.6, 4, 1, true), M.light); h.rotation.y = PI / 4; h.material.side = DS; put(g, h, -10.3, 7.3, COZ - 0.7); pipe(g, V(-10.3, 8.5, COZ - 0.7), V(-10.3, 9.6, COZ - 0.7), 0.45, M.light); pipe(g, V(-10.3, 9.6, COZ - 0.7), V(-12.0, 9.4, -11.4), 0.4, M.light);
    })();
    var coB = swarm(conv, 40, basic(3.0, 2.0, 0.9, 0.85)), coInfo = info(40, function () { return { x: rr(-2.0, 2.0), k: rnd(), sp: rr(0.6, 1.1), s: rr(0.05, 0.12) }; }), coGlow = put(G.nickel, sprite('#ffa850', 3.4, 0.6), -10.3, 5.1, COZ), coSmoke = smoke(G.nickel, V(-10.3, 5.1, COZ - 0.4), { n: 6, life: 1.6, rise: 2.0, spread: 0.5, size: 1.5, opacity: 0.4, color: '#f4d9a0', map: PUFF });

    // ---- autoclave: a pressure cooker with seven stirred rooms ----
    var ACX0 = -41.0, ACX1 = -31.0, ACY = 2.15, ACZ = 3.0, ACR = 1.3, ac;
    (function () {
      var g = G.nickel, i, x; ac = drum(g, ACX0, ACX1, ACY, ACZ, ACR, 0.12, A.navy, A.ti, 0); bed(ac, 9.8, ACR - 0.13, 0.42, std(0x7d3012, 0.45, 0, { side: DS }));
      [ACX0, ACX1].forEach(function (x, k) { var c = mesh(new THREE.SphereGeometry(ACR, 26, 14, 0, PI * 2, 0, PI / 2), A.navy); c.rotation.z = k ? -PI / 2 : PI / 2; c.scale.y = 0.5; put(g, c, x, ACY, ACZ); });
      for (i = 0; i < 6; i++) { x = -5 + (i + 1) * 10 / 7; var w = mesh(new THREE.CircleGeometry(ACR - 0.14, 30, PI, PI), A.ti); w.rotation.y = PI / 2; w.scale.y = 1; put(ac, w, x, 0.1 + 0.05, 0); var w2 = boxM(0.05, 0.45, (ACR - 0.2) * 2, A.ti); put(ac, w2, x, 0.36, 0); }
      [-3.6, 0, 3.6].forEach(function (x) { put(g, boxM(0.7, 0.95, 2.2, M.concrete), -36 + x, 0.47, ACZ - 0.1); }); pipe(g, V(ACX0 + 0.3, 0, ACZ - 1.6), V(ACX0 + 0.3, 4.75, ACZ - 1.6), 0.13, A.acid); gasPipe(g, V(ACX0 + 0.3, 4.75, ACZ - 1.6), V(ACX0 + 4.2, 4.75, ACZ - 1.6), 0.15, '#e8c94a', '#b98a12'); [0, 1, 2].forEach(function (k) { pipe(g, V(ACX0 + 1.2 + k * 1.43, 4.75, ACZ - 1.6), V(ACX0 + 1.2 + k * 1.43, ACY + 1.2, ACZ - 0.4), 0.09, A.acid); });
      pipe(g, V(ACX1 + 0.6, ACY, ACZ), V(ACX1 + 1.2, 2.7, ACZ - 0.2), 0.17, M.steel);
    })();
    var acStir = info(7, function (i) { var x = ACX0 + (i + 0.5) * 10 / 7, s = stirrer(G.nickel, x, ACY - 0.75, ACY + ACR + 0.35, ACZ, 0.42, M.blue); return s; }), acB = swarm(G.nickel, 60, basic(1, 0.93, 0.85, 0.6)), acG = swarm(G.nickel, 60, A.red, ICO), acInfo = info(60, function (i) { return { c: i % 7, a: rr(0, 6.28), r: rr(0.15, 0.6), y: rr(-0.95, 0.3), k: rnd(), sp: rr(0.7, 1.3), s: rr(0.04, 0.08) }; });
    // ---- cobalt: leach tanks with pink liquid ----
    var CLT = [[-28.6, 2.6], [-26.0, 2.9], [-23.4, 2.6]], clStir = [];
    CLT.forEach(function (c, i) { tank(G.nickel, c[0], c[1], 1.12, 0.35, 2.75, 2.3, [std(0xb0616a, 0.4, 0, { side: DS }), COS, COS][i], A.steel); clStir.push(stirrer(G.nickel, c[0], 0.7, 3.0, c[1], 0.6, A.violet)); });
    (function () { var g = G.nickel; pile(g, -30.1, 5.0, 0.9, 0.8, std(0x4f7a58, 0.9, 0), 1.2); [0, 1].forEach(function (i) { pipe(g, V(CLT[i][0] + 1.05, 2.45 - i * 0.1, CLT[i][1] - 0.5), V(CLT[i + 1][0] - 1.05, 2.3 - i * 0.1, CLT[i + 1][1] - 0.5), 0.1, COS); }); gasPipe(g, V(-22.4, 1.9, 2.2), V(-21.3, 1.9, 2.0), 0.14, '#e76a8b', '#b03a60'); })();
    var clP = swarm(G.nickel, 54, COS), clInfo = info(54, function (i) { return { c: i % 3, a: rr(0, 6.28), r: rr(0.2, 0.9), y: rr(0.7, 2.1), sp: rr(0.4, 0.9), s: rr(0.04, 0.08) }; }); clP.material = std(0xffc2d2, 0.4, 0);

    /* ======================================================================
       OLD BATTERIES: packs, shredder, hot drum, sieve, furnace, leaching
       ====================================================================== */
    function packBox(parent, x, y, z, ry, s) {                                                         // a flat car battery with its modules
      var g = new THREE.Group(), i, j; put(g, boxM(3.0, 0.34, 1.9, A.pack), 0, 0.17, 0); put(g, boxM(3.2, 0.08, 2.1, M.dark), 0, 0.06, 0); for (i = 0; i < 4; i++) for (j = 0; j < 2; j++) put(g, boxM(0.62, 0.14, 0.8, j + i & 1 ? A.cell : M.light), -1.07 + i * 0.71, 0.4, -0.45 + j * 0.9); put(g, boxM(0.2, 0.2, 0.5, A.orange), 1.6, 0.25, 0); g.rotation.y = ry; g.scale.setScalar(s || 1); return put(parent, g, x, y, z);
    }
    (function () {
      var g = G.recycle, i; [[-47.6, -7.4], [-44.6, -7.8], [-47.8, -4.4]].forEach(function (p, k) { for (i = 0; i < [6, 4, 3][k]; i++) packBox(g, p[0] + rr(-0.15, 0.15), i * 0.52, p[1] + rr(-0.15, 0.15), rr(-0.18, 0.18)); });
      packBox(g, -44.2, 0, 1.6, 0.35); packBox(g, -47.9, 0, 0.9, -0.3); pile(g, -44.6, -4.2, 1.5, 1.2, M.grey, 1.2);
      for (i = 0; i < 46; i++) { var a = rr(0, 6.28), r = Math.sqrt(rnd()) * 1.6, c = cylM(0.12, 0.12, 0.62, [A.cell, A.green, A.orange, M.light][i % 4], 12); put(g, c, -44.6 + Math.cos(a) * r * 1.15, 0.15 + 1.2 * (1 - r / 1.7) + 0.05, -4.2 + Math.sin(a) * r); c.rotation.set(rr(0, 3), rr(0, 3), rr(0, 3)); }
      conveyor(g, V(-44.2, 0.9, -2.4), V(-40.4, 8.2, -4.4), 0.9, A.cell, { speed: 0.9 });
    })();
    var SHX0 = -42.0, SHX1 = -37.6, SHZ = -4.6, rolls = [];
    (function () {
      var g = G.recycle; tray(g, SHX0, SHX1, 2.0, 5.6, SHZ - 1.5, SHZ + 1.2, 0.14, A.green); legs(g, (SHX0 + SHX1) / 2, SHZ - 0.1, 2.3, 2.1, M.frame, 0.24); funnel(g, (SHX0 + SHX1) / 2, 6.5, SHZ - 0.15, 2.6, 1.9, 1.8, A.green);
      [-0.78, 0.78].forEach(function (s, k) { var r = new THREE.Group(), i, j; put(r, (function () { var c = cylM(0.5, 0.5, 2.3, M.dark, 24); c.rotation.x = PI / 2; return c; })(), 0, 0, 0); for (i = 0; i < 6; i++) { var d = cylM(0.7, 0.7, 0.16, M.steel, 26); d.rotation.x = PI / 2; put(r, d, 0, 0, -1.0 + i * 0.4 + k * 0.2); for (j = 0; j < 5; j++) { var b = boxM(0.24, 0.24, 0.16, M.steel), a = j * PI * 0.4 + i * 0.4; put(r, b, Math.cos(a) * 0.74, Math.sin(a) * 0.74, -1.0 + i * 0.4 + k * 0.2); b.rotation.z = a; } } rolls.push(put(g, r, (SHX0 + SHX1) / 2 + s, 4.2, SHZ)); });
      gasPipe(g, V(SHX0 - 0.6, 5.3, SHZ - 1.7), V(SHX1 + 0.2, 5.3, SHZ - 1.7), 0.15, '#5aa6d8', '#2c6fa8'); domed(g, -40.2, -10.6, 1.0, 0.8, 5.0, M.blue); tube(g, [V(-40.2, 5.4, -10.6), V(-40.4, 6.2, -9.6), V(-41.4, 5.5, -7.2), V(-41.6, 5.3, SHZ - 1.7)], 0.11, M.blue, 30);
      conveyor(g, V(-39.2, 0.9, SHZ - 2.9), V(-35.9, 7.3, SHZ - 0.5), 0.7, M.grey, { speed: 1.1 });
    })();
    var shP = swarm(G.recycle, 26, A.cell, UNIT_BOX), shQ = swarm(G.recycle, 60, A.cop, UNIT_BOX), shR = swarm(G.recycle, 60, A.black, UNIT_BOX), shInfo = info(60, function () { return { x: rr(-1, 1), z: rr(-0.7, 1.0), k: rnd(), sp: rr(0.4, 0.7), s: rr(0.07, 0.15) }; });
    // ---- hot drum without air: glue and electrolyte go off as gas ----
    var HDX0 = -36.0, HDX1 = -28.9, HDY = 5.7, HDZ = -4.8, hd;
    (function () {
      var g = G.recycle; hd = drum(g, HDX0, HDX1, HDY, HDZ, 1.25, 0.1, A.steel, GLOWWALL, -0.05); tyre(hd, -1.7, 1.85, 3.0, A.brick); tyre(hd, 1.7, 1.85, 3.0, A.brick); [-3.1, 3.1].forEach(function (x) { tyre(hd, x, 1.4, 0.3, M.dark); beam(g, V(-32.45 + x, 0, HDZ - 0.9), V(-32.45 + x, HDY - 1.2, HDZ - 0.9), 0.34, M.frame); beam(g, V(-32.45 + x, 0, HDZ + 0.9), V(-32.45 + x, HDY - 1.2, HDZ + 0.9), 0.34, M.frame); put(g, boxM(0.6, 0.4, 2.4, M.frame), -32.45 + x, HDY - 1.5, HDZ); });
      put(g, boxM(0.4, 2.8, 2.8, M.grey), HDX0 - 0.15, HDY + 0.15, HDZ); put(g, boxM(0.4, 2.8, 2.8, M.grey), HDX1 + 0.2, HDY - 0.2, HDZ); pipe(g, V(HDX1 + 0.2, HDY + 1.2, HDZ - 0.5), V(HDX1 + 0.2, 8.6, HDZ - 0.5), 0.3, M.light); pipe(g, V(HDX1 + 0.2, 8.6, HDZ - 0.5), V(-30.6, 8.6, -10.6), 0.3, M.light); domed(g, -30.6, -10.8, 1.25, 0.8, 8.0, M.light); domed(g, -33.8, -10.8, 1.1, 0.8, 6.4, M.blue); pipe(g, V(HDX1 + 0.3, HDY - 1.5, HDZ), V(HDX1 + 0.9, 5.1, HDZ + 0.1), 0.26, M.grey);
    })();
    bed(hd, 6.8, 1.1, -0.56, A.black); var hdG = swarm(hd, 56, A.cop, UNIT_BOX), hdH = swarm(hd, 56, A.black, UNIT_BOX), hdV = swarm(hd, 36, basic(0.75, 0.75, 0.72, 0.4)), hdInfo = info(56, function (i) { return { k: i / 56 + rr(0, 0.02), a: rr(-0.6, 0.9), s: rr(0.1, 0.18), w: rr(0, 3) }; }), hdGlow = put(hd, sprite('#ff9a4a', 6.0, 0.5), 0, 0, 0.5);
    // ---- sieve: black powder falls through, foils stay on top ----
    var SVX0 = -28.0, SVX1 = -23.6, SVZ = -4.3, SVY0 = 4.3, SVY1 = 3.2, sieve = new THREE.Group();
    (function () {
      var g = G.recycle, L = Math.hypot(SVX1 - SVX0, SVY1 - SVY0), a = Math.atan2(SVY1 - SVY0, SVX1 - SVX0), i; put(g, sieve, (SVX0 + SVX1) / 2, (SVY0 + SVY1) / 2, SVZ); sieve.rotation.z = a; [-1.15, 1.15].forEach(function (z) { put(sieve, boxM(L, z > 0 ? 0.26 : 0.6, 0.1, M.blue), 0, z > 0 ? -0.08 : 0.12, z); });
      for (i = 0; i < 22; i++) put(sieve, boxM(0.05, 0.06, 2.3, M.steel), -L / 2 + 0.1 + i * (L - 0.2) / 21, 0, 0); for (i = 0; i < 6; i++) put(sieve, boxM(L, 0.04, 0.04, M.steel), 0, -0.02, -1.0 + i * 0.4); put(sieve, cylM(0.34, 0.34, 0.8, A.orange, 18), 0, -0.55, -1.0);
      [SVX0 + 0.5, SVX1 - 0.5].forEach(function (x, k) { [-1.2, 1.2].forEach(function (z) { var y = (k ? SVY1 : SVY0) - 0.45; beam(g, V(x, 0, SVZ + z), V(x, y - 0.4, SVZ + z), 0.18, M.frame); put(g, cylM(0.13, 0.13, 0.5, M.steel, 10), x, y - 0.15, SVZ + z); }); });
      pile(g, -26.0, SVZ + 0.2, 1.7, 1.55, A.black, 1.25); pile(g, -22.8, SVZ + 1.2, 1.0, 1.0, A.cop, 1.0); pile(g, -25.8, 2.7, 1.5, 1.4, A.black, 1.35); pile(g, -29.4, 2.9, 1.1, 0.95, A.cop, 1.25); pile(g, -32.3, 3.1, 1.1, 0.9, A.alu, 1.25);
    })();
    var svB = swarm(G.recycle, 90, A.black), svF = swarm(G.recycle, 36, A.cop, UNIT_BOX), svA = swarm(G.recycle, 24, A.alu, UNIT_BOX), svInfo = info(90, function () { return { k: rnd(), z: rr(-1.0, 1.0), sp: rr(0.3, 0.5), q: rnd(), s: rr(0.04, 0.08), w: rr(0, 3) }; });
    // ---- shaft furnace: alloy below, slag above, dust to the filter ----
    var SFX = -19.6, SFZ = -5.0;
    (function () {
      var g = G.recycle; put(g, cylM(2.4, 2.4, 0.5, M.concrete, 36), SFX, 0.25, SFZ); cut(g, SFX, SFZ, [[0, 0.5], [1.75, 0.5], [1.75, 2.9], [1.6, 3.6], [1.85, 9.6], [1.55, 9.6], [1.3, 3.6], [1.35, 2.9], [1.35, 0.95], [0, 0.95]], A.shell, A.brick); cut(g, SFX, SFZ, [[0, 10.4], [1.85, 9.6], [1.85, 9.8], [0, 10.7]], A.shell);
      fill(g, SFX, SFZ, 1.34, 0.95, 1.5, IRON); fill(g, SFX, SFZ, 1.34, 1.5, 2.3, SLAGD); cut(g, SFX, SFZ, [[0, 2.3], [1.34, 2.3], [1.3, 3.6], [0, 3.6]], BED); [4.0, 6.0, 8.0].forEach(function (y) { hoopBack(g, SFX, y, SFZ, 1.9, 0.07); });
      [-1, 1].forEach(function (s) { beam(g, V(SFX + s * 2.5, 3.3, SFZ - 0.1), V(SFX + s * 1.3, 2.9, SFZ - 0.05), 0.2, A.cu); }); tube(g, [V(SFX - 2.5, 3.4, SFZ), V(SFX - 1.9, 3.5, SFZ - 1.7), V(SFX, 3.5, SFZ - 2.5), V(SFX + 1.9, 3.5, SFZ - 1.7), V(SFX + 2.5, 3.4, SFZ)], 0.2, M.blue, 30);
      pipe(g, V(SFX, 10.5, SFZ - 0.2), V(SFX, 11.7, SFZ - 0.2), 0.4, M.light); pipe(g, V(SFX, 11.7, SFZ - 0.2), V(SFX + 2.4, 11.7, -11.4), 0.4, M.light); layer(g, SFX + 1.0, SFX + 4.2, 2.6, 7.0, -12.9, -10.4, M.grey); [0, 1, 2].forEach(function (i) { funnel(g, SFX + 1.6 + i * 1.0, 2.0, -11.6, 0.7, 0.15, 1.3, M.grey); }); put(g, cylM(0.3, 0.42, 13.6, M.light, 18), SFX + 5.1, 6.8, -12.0); stackBands(g, SFX + 5.1, -12.0, 13.6, 0.34);
      conveyor(g, V(SFX - 3.5, 0.9, -8.0), V(SFX - 0.7, 10.6, SFZ - 0.9), 0.6, A.cell, { speed: 1.1 });
      [[-1, 1.15], [1, 1.9]].forEach(function (s) { beam(g, V(SFX + s[0] * 1.6, s[1], SFZ - 0.1), V(SFX + s[0] * 2.4, s[1] - 0.25, SFZ + 1.4), 0.26, M.dark); cut(g, SFX + s[0] * 2.5, SFZ + 1.55, [[0, 0.05], [0.52, 0.05], [0.62, 0.9], [0.53, 0.9], [0.43, 0.14], [0, 0.14]], A.shell); });
    })();
    function hoopBack(g, x, y, z, r, th) { var h = mesh(new THREE.TorusGeometry(r, th, 6, 30, PI), M.dark); h.rotation.x = -PI / 2; put(g, h, x, y, z); }
    var shaftL = [], shaftN = 13, shaftMat = [std(0x47586c, 0.8, 0.1), std(0x26262a, 0.9, 0), std(0xc8b48a, 0.95, 0)]; (function () { for (var i = 0; i < shaftN * 11; i++) { var row = Math.floor(i / 11), c = i % 11; shaftL.push({ row: row, x: (c - 5) / 5, m: row % 3, s: rr(0.16, 0.24), o: rr(-0.1, 0.1), w: rr(0, 3) }); } })();
    var shaftS = shaftMat.map(function (m) { return swarm(G.recycle, 60, m, ICO); }), shaftGlow = put(G.recycle, sprite('#ff9640', 4.8, 0.85), SFX, 2.7, SFZ + 0.5), rfFe = makeStream(G.recycle, 0.08, IRON_STREAM, '#ffb060'), rfSl = makeStream(G.recycle, 0.08, SLAG_STREAM, '#ff8a3a'), rfFeP = put(G.recycle, cylM(0.47, 0.42, 0.05, IRON, 26), SFX - 2.5, 0.2, SFZ + 1.55), rfSlP = put(G.recycle, cylM(0.47, 0.42, 0.05, SLAG, 26), SFX + 2.5, 0.2, SFZ + 1.55);
    // ---- leach tanks: black powder in, coloured solutions out ----
    var RLT = [-14.4, -11.0, -7.6], RLZ = -4.4, rlStir = [], RLC = [std(0x4b5a44, 0.4, 0, { side: DS }), std(0x7d8f5a, 0.25, 0.05, { side: DS }), NIS];
    RLT.forEach(function (x, i) { tank(G.recycle, x, RLZ, 1.42, 0.6, 5.0, 4.4, RLC[i], A.inox); rlStir.push(stirrer(G.recycle, x, 1.3, 5.6, RLZ + 0.02, 0.85, A.violet)); });
    (function () { var g = G.recycle; layer(g, -16.0, -6.0, 5.0, 5.12, RLZ - 1.6, RLZ - 0.35, M.grey); railing(g, V(-16.0, 5.12, RLZ - 1.6), V(-6.0, 5.12, RLZ - 1.6)); funnel(g, -15.2, 7.4, RLZ - 1.3, 0.95, 0.3, 1.3, A.black); pipe(g, V(-15.2, 6.8, RLZ - 1.3), V(-14.9, 5.1, RLZ - 0.35), 0.17, M.dark); domed(g, -9.4, -10.8, 1.2, 0.9, 5.4, A.acid); domed(g, -12.4, -10.8, 1.2, 0.9, 4.6, A.white); tube(g, [V(-9.4, 5.9, -10.8), V(-10.4, 7.0, -8.2), V(-13.4, 6.8, -5.8), V(-13.8, 5.1, RLZ - 0.4)], 0.1, A.acid, 36); [0, 1].forEach(function (i) { pipe(g, V(RLT[i] + 1.3, 4.6 - i * 0.2, RLZ - 0.6), V(RLT[i + 1] - 1.3, 4.4 - i * 0.2, RLZ - 0.6), 0.12, RLC[i + 1]); }); gasPipe(g, V(RLT[2] + 1.2, 1.2, RLZ + 0.5), V(-5.9, 1.2, RLZ + 0.9), 0.13, '#43b87f', '#1f7a50'); gasPipe(g, V(-5.9, 1.2, RLZ + 0.9), V(-5.9, 1.2, 2.0), 0.13, '#43b87f', '#1f7a50'); })();
    var rlP = swarm(G.recycle, 60, A.black), rlQ = swarm(G.recycle, 40, std(0xbfe8cf, 0.4, 0)), rlInfo = info(60, function (i) { return { c: i % 3, a: rr(0, 6.28), r: rr(0.2, 1.2), y: rr(1.0, 4.1), k: rnd(), sp: rr(0.4, 0.9), s: rr(0.05, 0.1) }; });

    /* ======================================================================
       NICKEL ROUTE AND RECYCLING: mixer-settlers part nickel from cobalt
       ====================================================================== */
    var SX0 = [-21.0, -16.2, -11.4], SXW = 4.3, SXZ0 = 1.7, SXZ1 = 4.2, sxStir = [], NISL = std(0x6cc48c, 0.2, 0.05, { side: DS }), SXC = [[NIS, OILCO], [NISL, OILCO], [COS, OIL]];
    SX0.forEach(function (x, i) {
      var g = G.sx; layer(g, x - 0.1, x + SXW + 0.1, 0, 0.35, SXZ0 - 0.1, SXZ1 + 0.1, M.concrete); tray(g, x, x + SXW, 0.35, 2.0, SXZ0, SXZ1, 0.1, A.steel); layer(g, x + 1.1, x + 1.2, 0.45, 1.75, SXZ0 + 0.1, SXZ1, A.steel);
      layer(g, x + 1.2, x + SXW - 0.1, 0.45, 1.05, SXZ0 + 0.1, SXZ1 - 0.01, SXC[i][0]); layer(g, x + 1.2, x + SXW - 0.1, 1.05, 1.65, SXZ0 + 0.1, SXZ1 - 0.01, SXC[i][1]); layer(g, x + 0.1, x + 1.1, 0.45, 1.6, SXZ0 + 0.1, SXZ1 - 0.45, SXC[i][0]);
      sxStir.push(stirrer(g, x + 0.6, 0.7, 2.3, SXZ1 - 0.35, 0.36, A.orange));
      if (i < 2) { tube(g, [V(x + SXW - 0.3, 1.5, SXZ0), V(x + SXW + 0.1, 2.5, SXZ0 - 0.5), V(x + SXW + 0.6, 2.4, SXZ0 - 0.3), V(x + SXW + 0.9, 1.7, SXZ0 + 0.4)], 0.09, OILCO, 20); }
    });
    gasPipe(G.sx, V(-6.9, 0.8, 2.6), V(-5.6, 0.8, 2.6), 0.13, '#e76a8b', '#b03a60');
    var sxD = swarm(G.sx, 60, NIS), sxE = swarm(G.sx, 60, OILCO), sxF = swarm(G.sx, 48, std(0xff9ab4, 0.4, 0)), sxInfo = info(60, function (i) { return { c: i % 3, x: rr(0.18, 1.02), y: rr(0.55, 1.5), k: rnd(), sp: rr(0.5, 1.1), s: rr(0.05, 0.1), u: rr(1.3, 4.0) }; });

    /* ======================================================================
       MAKING A BATTERY: precursor, roller kiln, coating, cell, pack
       ====================================================================== */
    var PCX = [8.7, 12.1], PCZ = -4.2, pcStir = [], PCR = 1.5;
    PCX.forEach(function (x, i) { tank(G.battery, x, PCZ, PCR, 0.6, 5.4, 4.7, std(i ? 0x6f7d48 : 0x8b9a5e, 0.45, 0, { side: DS }), A.inox); pcStir.push(stirrer(G.battery, x, 1.3, 6.0, PCZ + 0.02, 1.0, A.navy)); });
    (function () {
      var g = G.battery, i; [[7.0, NIS], [9.1, COS], [11.2, std(0xeec3cb, 0.3, 0)], [13.3, M.blue]].forEach(function (f, i) { domed(g, f[0], -10.6, 0.95, 5.0, 8.4, f[1]); legs(g, f[0], -10.6, 0.95, 4.8, M.frame, 0.18); var m = f[1], y = 9.0 - i * 0.35; tube(g, [V(f[0], 4.6, -10.6), V(f[0], 4.0, -9.6), V(f[0] + 0.1, 6.4, -7.8), V(PCX[0] - 0.6 + i * 0.4, 6.9, -6.0), V(PCX[0] - 0.6 + i * 0.4, 5.3, PCZ - 0.35)], 0.1, m, 44); tube(g, [V(f[0], 4.6, -10.6), V(f[0] + 0.3, 3.9, -9.4), V(f[0] + 0.5, 6.7, -7.6), V(PCX[1] - 0.6 + i * 0.4, 7.2, -6.0), V(PCX[1] - 0.6 + i * 0.4, 5.3, PCZ - 0.35)], 0.1, m, 44); });
      // the dried precursor in big bags, lithium salt beside it
      var LAB = function (t, c, d) { return std(0xffffff, 0.9, 0, { map: tex(makeCanvas(160, 128, function (q, w, h) { q.fillStyle = '#eef1f2'; q.fillRect(0, 0, w, h); q.fillStyle = c; q.fillRect(0, h * 0.66, w, h * 0.12); q.fillStyle = '#37414c'; q.font = 'bold ' + d + 'px sans-serif'; q.textAlign = 'center'; q.fillText(t, w / 2, h * 0.48); })) }); };
      put(g, boxM(6.2, 0.14, 1.6, A.trunk), 11.2, 0.07, 3.4); [[9.2, 'NMC(OH)₂', '#7d7b4a', 28], [11.1, 'NMC(OH)₂', '#7d7b4a', 28], [13.2, 'LiOH·H₂O', '#c2468a', 28]].forEach(function (b) { var m = mesh(new THREE.BoxGeometry(1.5, 1.35, 1.4), [A.bag, A.bag, A.bag, A.bag, LAB(b[1], b[2], b[3]), A.bag]); put(g, m, b[0], 0.82, 3.4); });
    })();
    var pcB = swarm(G.battery, 90, A.olive, new THREE.SphereGeometry(1, 14, 10)), pcInfo = info(90, function (i) { return { c: i % 2, a: rr(0, 6.28), r: rr(0.25, 1.2), y: rr(1.0, 4.3), k: rnd(), sp: rr(0.35, 0.8), s: rr(0.06, 0.15) }; }), pcF = swarm(G.battery, 32, NIS), pcG = swarm(G.battery, 32, COS);
    // ---- roller kiln ----
    var RKX0 = 14.6, RKX1 = 26.6, RKZ0 = -6.0, RKZ1 = -3.0;
    (function () {
      var g = G.battery, i, x; layer(g, RKX0, RKX1, 1.6, 2.1, RKZ0, RKZ1, A.brickL); layer(g, RKX0, RKX1, 2.1, 4.5, RKZ0, RKZ0 + 0.4, A.brickL); layer(g, RKX0, RKX1, 4.5, 5.0, RKZ0, RKZ1, A.brickL); layer(g, RKX0 + 0.05, RKX1 - 0.05, 2.12, 4.48, RKZ0 + 0.4, RKZ0 + 0.43, both(hot(0.42, 0xe07a34))); layer(g, RKX0, RKX1, 5.0, 5.25, RKZ0, RKZ1 - 0.02, A.navy); layer(g, RKX0, RKX1, 1.35, 1.6, RKZ0, RKZ1 - 0.02, A.navy);
      for (x = RKX0 + 0.8; x < RKX1; x += 2.6) { [RKZ0 + 0.3, RKZ1 - 0.3].forEach(function (z) { beam(g, V(x, 0, z), V(x, 1.4, z), 0.24, M.frame); }); } for (i = 0; i < 9; i++) { var h = cylM(0.06, 0.06, 2.4, HEATER, 10); h.rotation.x = PI / 2; put(g, h, RKX0 + 1.4 + i * 1.15, 4.2, (RKZ0 + RKZ1) / 2 + 0.1); }
      gasPipe(g, V(RKX0 + 0.4, 5.9, -5.2), V(RKX1 - 0.4, 5.9, -5.2), 0.18, '#5aa6d8', '#2c6fa8'); for (i = 0; i < 5; i++) pipe(g, V(RKX0 + 1.5 + i * 2.3, 5.9, -5.2), V(RKX0 + 1.5 + i * 2.3, 5.2, -5.0), 0.09, M.blue); domed(g, 16.0, -11.0, 1.15, 0.9, 6.0, M.blue); tube(g, [V(16.0, 6.5, -11.0), V(16.2, 7.4, -9.6), V(15.6, 6.4, -6.6), V(15.2, 5.9, -5.2)], 0.12, M.blue, 26);
      pipe(g, V(24.4, 5.2, -4.8), V(24.4, 7.2, -4.8), 0.24, M.light); pipe(g, V(24.4, 7.2, -4.8), V(24.4, 7.2, -10.8), 0.24, M.light); put(g, cylM(0.3, 0.42, 12.4, M.light, 18), 24.4, 6.2, -11.2); stackBands(g, 24.4, -11.2, 12.4, 0.34);
      layer(g, RKX0 - 1.3, RKX0, 1.75, 1.95, -5.6, -3.2, M.frame); layer(g, RKX1, RKX1 + 0.9, 1.75, 1.95, -5.6, -3.2, M.frame);
    })();
    var rkR = [], sagG = [], SAGHOT = std(0x2a2a30, 0.8, 0.05); (function () { var g = G.battery; for (var i = 0; i < 20; i++) { var c = new THREE.Group(), r = cylM(0.13, 0.13, 2.5, A.ceramic, 12); r.rotation.x = PI / 2; c.add(r); put(c, boxM(0.05, 0.2, 2.52, A.brick), 0, 0, 0); rkR.push(put(g, c, RKX0 - 1.0 + i * 0.7, 2.18, (RKZ0 + RKZ1) / 2 + 0.1)); } for (i = 0; i < 9; i++) { var s = new THREE.Group(), m; put(s, boxM(1.1, 0.12, 1.1, A.ceramic), 0, 0.06, 0); [-0.5, 0.5].forEach(function (d) { put(s, boxM(0.1, 0.5, 1.1, A.ceramic), d, 0.3, 0); }); put(s, boxM(1.0, 0.5, 0.1, A.ceramic), 0, 0.3, -0.5); put(s, boxM(1.0, 0.26, 0.1, A.ceramic), 0, 0.2, 0.5); m = boxM(0.9, 0.3, 0.95, std(0x2a2a30, 0.8, 0.05)); m.material.emissive.set(0xff4a08); m.material.emissiveIntensity = 0; put(s, m, 0, 0.27, 0); s.userData.m = m.material; sagG.push(put(g, s, 0, 2.31, -4.0)); } })();
    // ---- coating line ----
    var COY1 = 3.4, CWZ = -4.4, OVX0 = 31.0, OVX1 = 36.4, rollIn, rollOut, calR = [];
    (function () {
      var g = G.battery, i; function roll(x, r, mat, y) { var q = new THREE.Group(), c = cylM(r, r, 1.9, mat, 34); c.rotation.x = PI / 2; q.add(c); c = cylM(0.16, 0.16, 2.6, M.steel, 14); c.rotation.x = PI / 2; q.add(c); put(q, boxM(r * 1.7, 0.05, 1.94, M.dark), 0, 0, 0); return put(g, q, x, y, CWZ); }
      rollIn = roll(28.7, 0.95, A.cop, 1.7); rollOut = roll(38.7, 1.05, A.black, 1.7); [28.7, 38.7].forEach(function (x) { [-1.2, 1.2].forEach(function (z) { beam(g, V(x, 0, CWZ + z), V(x, 1.7, CWZ + z), 0.2, M.frame); }); });
      // the web: bare foil, then black
      function web(x0, y0, x1, y1, mat) { var L = Math.hypot(x1 - x0, y1 - y0), m = boxM(L, 0.045, 1.8, mat); put(g, m, (x0 + x1) / 2, (y0 + y1) / 2, CWZ); m.rotation.z = Math.atan2(y1 - y0, x1 - x0); } web(28.75, 2.65, 29.6, COY1, A.cop); web(29.6, COY1, 30.35, COY1, A.cop); web(30.35, COY1 + 0.02, 37.3, COY1 + 0.02, A.black); web(37.3, COY1, 38.6, 2.72, A.black);
      [[29.6, COY1 - 0.2], [30.35, COY1 - 0.36], [37.3, COY1 - 0.2]].forEach(function (p, k) { var r = k === 1 ? 0.34 : 0.17, c = cylM(r, r, 2.0, M.steel, 20); c.rotation.x = PI / 2; put(g, c, p[0], p[1], CWZ); });
      // slot die with its paste tank
      put(g, boxM(0.55, 0.5, 1.9, M.steel), 30.3, COY1 + 0.5, CWZ); var w = mesh(new THREE.CylinderGeometry(0.28, 0.05, 0.3, 4), M.steel); w.rotation.y = PI / 4; w.scale.z = 3.2; put(g, w, 30.3, COY1 + 0.18, CWZ); put(g, cylM(0.8, 0.8, 1.7, A.inox, 26), 29.9, 6.0, -6.6); legs(g, 29.9, -6.6, 0.8, 5.2, M.frame, 0.15); put(g, boxM(0.5, 0.5, 0.5, A.navy), 29.9, 7.1, -6.6); tube(g, [V(29.9, 5.1, -6.6), V(30.0, 4.8, -5.8), V(30.3, 4.6, -5.0), V(30.3, 4.1, CWZ)], 0.1, A.black, 20);
      // dryer, open to the viewer
      layer(g, OVX0, OVX1, 2.3, 2.5, CWZ - 1.3, CWZ + 1.2, A.white); layer(g, OVX0, OVX1, 4.9, 5.3, CWZ - 1.3, CWZ + 1.2, A.white); layer(g, OVX0, OVX1, 2.5, 4.9, CWZ - 1.3, CWZ - 1.1, both(hot(0.16, 0xe8904a))); for (i = 0; i < 7; i++) { put(g, boxM(0.3, 0.7, 1.7, M.steel), OVX0 + 0.5 + i * 0.74, 4.55, CWZ); var c = cylM(0.1, 0.1, 2.0, M.steel, 12); c.rotation.x = PI / 2; put(g, c, OVX0 + 0.5 + i * 0.74, COY1 - 0.12, CWZ); } [OVX0 + 0.3, 33.7, OVX1 - 0.3].forEach(function (x) { [-1.1, 1.0].forEach(function (z) { beam(g, V(x, 0, CWZ + z), V(x, 2.3, CWZ + z), 0.2, M.frame); }); });
      pipe(g, V(33.7, 5.3, CWZ - 0.4), V(33.7, 6.9, CWZ - 0.4), 0.3, M.light); pipe(g, V(33.7, 6.9, CWZ - 0.4), V(33.7, 6.9, -10.4), 0.3, M.light); domed(g, 33.7, -10.8, 1.3, 0.8, 7.0, M.light); layer(g, 35.4, 37.4, 0, 4.4, -11.8, -9.8, M.grey);
      // calender rolls
      [-1, 1].forEach(function (s) { var c = cylM(0.42, 0.42, 2.1, A.inox, 26); c.rotation.x = PI / 2; var q = new THREE.Group(); q.add(c); put(q, boxM(0.7, 0.06, 2.12, M.dark), 0, 0, 0); calR.push(put(g, q, 36.95, COY1 + 0.02 + s * 0.45, CWZ)); }); [-1.2].forEach(function (z) { put(g, boxM(0.7, 4.9, 0.3, M.frame), 36.95, 2.45, CWZ + z); });
    })();
    var webM = swarm(G.battery, 16, M.light, UNIT_BOX), ovJ = swarm(G.battery, 56, basic(1.0, 0.72, 0.4, 0.5)), ovInfo = info(56, function (i) { return { n: i % 7, k: rnd(), sp: rr(0.8, 1.4), o: rr(-0.18, 0.18) }; });
    // ---- a big cell, cut open: lithium moves from one side to the other ----
    var CEX = 42.6, CEZ = -4.6, CEY = 1.3, CEH = 4.6, ceLamp;
    (function () {
      var g = G.battery, i; put(g, boxM(6.0, 0.35, 2.6, M.concrete), CEX, 0.17, CEZ); put(g, boxM(5.4, 0.5, 2.2, M.dark), CEX, 0.6, CEZ);
      layer(g, CEX - 2.6, CEX - 2.42, 0.85, CEY + CEH, CEZ - 0.9, CEZ + 0.9, A.cop); layer(g, CEX + 2.42, CEX + 2.6, 0.85, CEY + CEH, CEZ - 0.9, CEZ + 0.9, A.alu); layer(g, CEX - 0.09, CEX + 0.09, 0.85, CEY + CEH - 0.3, CEZ - 0.9, CEZ + 0.9, A.white);
      layer(g, CEX - 2.42, CEX + 2.42, 0.85, 1.0, CEZ - 0.9, CEZ + 0.9, A.white); layer(g, CEX - 2.42, CEX + 2.42, 1.0, CEY + CEH - 0.5, CEZ - 0.9, CEZ - 0.75, std(0x9fc4d6, 0.5, 0));
      for (i = 0; i < 8; i++) layer(g, CEX - 2.42, CEX - 0.62, 1.35 + i * 0.52, 1.45 + i * 0.52, CEZ - 0.74, CEZ + 0.6, A.black); for (i = 0; i < 8; i++) { layer(g, CEX + 0.62, CEX + 2.42, 1.35 + i * 0.52, 1.5 + i * 0.52, CEZ - 0.74, CEZ + 0.6, A.navy); }
      tube(g, [V(CEX - 2.5, CEY + CEH, CEZ), V(CEX - 2.5, 7.4, CEZ), V(CEX - 1.6, 8.0, CEZ), V(CEX, 8.05, CEZ), V(CEX + 1.6, 8.0, CEZ), V(CEX + 2.5, 7.4, CEZ), V(CEX + 2.5, CEY + CEH, CEZ)], 0.08, A.cop, 50); ceLamp = put(g, mesh(new THREE.SphereGeometry(0.42, 20, 14), hot(1.2, 0xffd36a)), CEX, 8.35, CEZ + 0.1); put(g, cylM(0.24, 0.24, 0.35, M.steel, 14), CEX, 7.95, CEZ + 0.1);
    })();
    var ceLi = swarm(G.battery, 28, A.li, new THREE.SphereGeometry(1, 12, 9)), ceE = swarm(G.battery, 14, basic(1.9, 1.6, 0.4)), ceGlow = put(G.battery, sprite('#ffd98a', 3.4, 0.8), CEX, 8.4, CEZ + 0.4), cePath = new THREE.CatmullRomCurve3([V(CEX - 2.5, CEY + CEH, CEZ), V(CEX - 2.5, 7.4, CEZ), V(CEX - 1.6, 8.0, CEZ), V(CEX, 8.05, CEZ), V(CEX + 1.6, 8.0, CEZ), V(CEX + 2.5, 7.4, CEZ), V(CEX + 2.5, CEY + CEH, CEZ)]);
    // ---- car with its battery in the floor, and packs ----
    var CARX = 44.6, CARZ = 4.0, wheels = [];
    (function () {
      var g = new THREE.Group(), s = new THREE.Shape(), body = std(0xd9483b, 0.3, 0.25), win = std(0x22303c, 0.12, 0.4); s.moveTo(-2.35, 0.62); s.lineTo(-2.4, 1.05); s.quadraticCurveTo(-2.3, 1.25, -1.5, 1.32); s.quadraticCurveTo(-0.9, 1.9, 0.0, 1.95); s.quadraticCurveTo(1.0, 1.95, 1.7, 1.4); s.quadraticCurveTo(2.35, 1.35, 2.4, 1.05); s.lineTo(2.35, 0.62); s.lineTo(-2.35, 0.62);
      var b = mesh(new THREE.ExtrudeGeometry(s, { depth: 1.7, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2, curveSegments: 10 }), body); put(g, b, 0, 0, -0.85); var w = new THREE.Shape(); w.moveTo(-1.2, 1.36); w.quadraticCurveTo(-0.8, 1.8, -0.05, 1.83); w.quadraticCurveTo(0.85, 1.83, 1.4, 1.4); w.lineTo(-1.2, 1.36); var wm = mesh(new THREE.ExtrudeGeometry(w, { depth: 1.86, bevelEnabled: false, curveSegments: 10 }), win); put(g, wm, 0, 0, -0.93); put(g, boxM(0.07, 0.5, 1.9, body), 0.05, 1.6, 0);
      put(g, boxM(2.5, 0.2, 1.9, M.dark), 0, 0.5, 0); for (var i = 0; i < 6; i++) put(g, boxM(0.36, 0.24, 1.96, i % 2 ? A.cell : A.green), -1.02 + i * 0.41, 0.52, 0);
      [-1.55, 1.55].forEach(function (x) { [-0.86, 0.86].forEach(function (z) { var q = new THREE.Group(), c = cylM(0.42, 0.42, 0.26, M.dark, 24); c.rotation.x = PI / 2; q.add(c); c = cylM(0.24, 0.24, 0.28, M.light, 18); c.rotation.x = PI / 2; q.add(c); put(q, boxM(0.44, 0.07, 0.29, M.dark), 0, 0, 0); wheels.push(put(g, q, x, 0.42, z)); }); }); put(G.battery, g, CARX, 0, CARZ);
      for (i = 0; i < 4; i++) packBox(G.battery, 38.7 + (i % 2) * 0.1, i * 0.52, 3.7, 0.04 * (i % 2 ? 1 : -1), 0.95);
    })();

    /* ======================================================================
       MAKING METAL: lithium cell, pellet tower, crystalliser, electrowinning, products
       ====================================================================== */
    var LCX0 = 7.0, LCX1 = 13.4, LCZ0 = -6.4, LCZ1 = -3.2, LCB = 0.95, LCT = 3.3, LSALT = std(0xd99a3e, 0.25, 0, { side: DS });
    (function () {
      var g = G.metal, i; layer(g, LCX0 - 0.2, LCX1 + 0.2, 0, 0.4, LCZ0 - 0.1, LCZ1 + 0.1, M.concrete); tray(g, LCX0, LCX1, 0.4, 3.9, LCZ0, LCZ1, 0.42, A.brick); layer(g, LCX0 + 0.42, LCX1 - 0.42, 0.82, LCT, LCZ0 + 0.42, LCZ1 - 0.05, LSALT);
      layer(g, LCX0, LCX1, 3.9, 4.1, LCZ0, LCZ1, A.shell); [0, 1, 2].forEach(function (k) { var x = LCX0 + 1.5 + k * 1.8; layer(g, x - 0.28, x + 0.28, 1.3, 5.6, -5.5, -3.8, A.black); layer(g, x - 0.45, x + 0.45, 5.4, 5.7, -5.6, -3.7, A.cop); }); [0, 1, 2, 3].forEach(function (k) { var x = LCX0 + 0.62 + k * 1.8 - (k === 3 ? 0.1 : 0); layer(g, x - 0.07, x + 0.07, 1.1, 3.55, -5.6, -3.6, A.steel); });
      layer(g, LCX0 + 0.8, LCX1 - 0.8, 5.7, 5.9, -5.4, -5.0, A.cop); tube(g, [V(LCX0 + 0.9, 5.8, -5.2), V(LCX0 + 0.4, 6.0, -6.4), V(LCX0 + 0.6, 5.0, -8.6)], 0.11, A.cop, 18); layer(g, LCX0 + 0.1, LCX0 + 3.0, 0, 4.6, -11.0, -8.8, M.grey);
      gasPipe(g, V(LCX0 + 0.3, 7.0, -5.9), V(LCX1 + 0.4, 7.0, -5.9), 0.24, '#d7e04a', '#93a01c'); [0, 1, 2].forEach(function (k) { var x = LCX0 + 1.5 + k * 1.8; pipe(g, V(x + 0.42, 4.1, -5.9), V(x + 0.42, 7.0, -5.9), 0.13, std(0xd7e04a, 0.4, 0.1)); }); domed(g, LCX1 - 0.8, -11.0, 1.2, 0.8, 6.6, std(0xd7e04a, 0.4, 0.1)); tube(g, [V(LCX1 + 0.4, 7.0, -5.9), V(LCX1 + 0.7, 7.0, -7.4), V(LCX1 - 0.4, 7.7, -9.8), V(LCX1 - 0.8, 7.2, -11.0)], 0.2, std(0xd7e04a, 0.4, 0.1), 24);
      // ingots under oil
      layer(g, 7.6, 13.4, 0, 0.9, 2.9, 4.5, M.dark); for (i = 0; i < 9; i++) { var m = boxM(0.95, 0.3, 0.5, A.inox); put(g, m, 8.3 + (i % 5) * 1.12, 1.05 + (i > 4 ? 0.31 : 0), 3.7 + (i > 4 ? 0.05 : 0)); m.rotation.y = 0.05 * (i % 3 - 1); if (i > 4) m.position.x += 0.55; }
    })();
    var lcLi = swarm(G.metal, 54, A.inox, new THREE.SphereGeometry(1, 12, 9)), lcCl = swarm(G.metal, 60, std(0xd9e64a, 0.4, 0)), lcInfo = info(60, function (i) { return { c: i % 3, s2: i % 2 ? 1 : -1, k: rnd(), sp: rr(0.22, 0.42), s: rr(0.06, 0.11), z: rr(-0.2, 0.05) }; }), lcTop = [], lcPool = swarm(G.metal, 6, A.inox, UNIT_BOX);
    // ---- pellet tower: nickel gas gives its metal to falling balls ----
    var PTX = 17.4, PTZ = -4.8, PTR = 1.45;
    (function () {
      var g = G.metal; cut(g, PTX, PTZ, [[0.35, 1.9], [0.45, 1.9], [PTR, 3.4], [PTR, 9.6], [0.5, 10.4], [0.5, 10.2], [PTR - 0.13, 9.5], [PTR - 0.13, 3.45], [0.35, 2.0]], A.shell); legs(g, PTX, PTZ, 1.6, 3.6, M.frame, 0.2); [4.6, 6.4, 8.2].forEach(function (y) { hoopBack(g, PTX, y, PTZ, PTR + 0.04, 0.06); });
      cut(g, PTX, PTZ, [[0, 2.0], [0.36, 2.0], [PTR - 0.14, 3.45], [PTR - 0.14, 9.3], [0, 9.3]], std(0x5b636b, 0.8, 0.2));
      // bucket lift that brings small balls back to the top
      beam(g, V(PTX + 2.4, 0, PTZ - 0.3), V(PTX + 2.4, 11.6, PTZ - 0.3), 0.6, M.navy || A.navy); put(g, boxM(1.0, 0.9, 1.0, A.navy), PTX + 2.4, 11.8, PTZ - 0.3); pipe(g, V(PTX + 2.1, 11.6, PTZ - 0.3), V(PTX + 0.1, 10.4, PTZ - 0.1), 0.2, M.steel); pipe(g, V(PTX, 1.9, PTZ), V(PTX, 1.1, PTZ), 0.3, M.steel); pipe(g, V(PTX + 0.1, 1.1, PTZ), V(PTX + 2.2, 0.8, PTZ - 0.2), 0.2, M.steel);
      gasPipe(g, V(PTX - 2.6, 4.1, PTZ - 0.2), V(PTX - PTR, 4.1, PTZ - 0.2), 0.18, '#8fbf6a', '#4c7a30'); gasPipe(g, V(PTX - 2.6, 9.0, PTZ - 0.2), V(PTX - PTR, 9.0, PTZ - 0.2), 0.18, '#c9ced3', '#8a929a'); domed(g, PTX - 2.4, -10.6, 1.25, 0.8, 7.6, A.green); pipe(g, V(PTX - 2.6, 4.1, PTZ - 0.2), V(PTX - 2.6, 4.1, -10.0), 0.18, std(0x8fbf6a, 0.4, 0.1)); pipe(g, V(PTX - 2.6, 9.0, PTZ - 0.2), V(PTX - 2.6, 9.0, -10.4), 0.18, M.light); domed(g, PTX + 1.0, -10.8, 1.1, 0.8, 5.6, M.light);
      put(g, cylM(0.95, 0.85, 1.3, A.navy, 26), 15.6, 0.65, 3.6);
    })();
    var ptP = swarm(G.metal, 150, A.nickel, new THREE.SphereGeometry(1, 12, 9)), ptG = swarm(G.metal, 40, basic(0.75, 1.1, 0.55, 0.6)), ptInfo = info(150, function () { return { x: rr(-1, 1), k: rnd(), z: rr(0.02, 0.12), sp: rr(0.03, 0.036) }; }), ptD = swarm(G.metal, 60, A.nickel, new THREE.SphereGeometry(1, 12, 9)); (function () { for (var i = 0; i < 60; i++) { var a = rr(0, 6.28), r = Math.sqrt(rnd()) * 0.86; dot(ptD, i, 15.6 + Math.cos(a) * r, 1.28 + 0.4 * (1 - r) + rr(0, 0.05), 3.6 + Math.sin(a) * r, rr(0.11, 0.15)); } ptD.castShadow = true; })();
    // ---- crystalliser: green nickel sulfate ----
    var CRX = 23.4, CRZ = -4.8, CRR = 1.75;
    (function () {
      var g = G.metal; cut(g, CRX, CRZ, [[0.25, 1.7], [0.36, 1.7], [CRR, 3.6], [CRR, 7.8], [0.6, 8.6], [0.6, 8.4], [CRR - 0.12, 7.7], [CRR - 0.12, 3.65], [0.25, 1.8]], A.inox); cut(g, CRX, CRZ, [[0, 1.82], [0.26, 1.82], [CRR - 0.13, 3.66], [CRR - 0.13, 6.7], [0, 6.7]], NIS); legs(g, CRX, CRZ, 1.85, 3.9, M.frame, 0.2); cut(g, CRX, CRZ, ringP(0.72, 0.8, 3.7, 6.2), A.inox);
      pipe(g, V(CRX, 8.5, CRZ), V(CRX, 9.8, CRZ), 0.4, M.light); pipe(g, V(CRX, 9.8, CRZ), V(CRX + 0.4, 9.8, -10.6), 0.4, M.light); domed(g, CRX + 0.4, -10.8, 1.2, 0.8, 8.8, M.blue); pipe(g, V(CRX, 1.75, CRZ), V(CRX, 1.1, CRZ + 0.1), 0.24, A.inox); pile(g, 21.4, 3.7, 1.7, 1.5, NIS, 1.3); var i; for (i = 0; i < 40; i++) { var a = rr(0, 6.28), r = Math.sqrt(rnd()) * 1.6, c = mesh(OCT, NIS); c.scale.setScalar(rr(0.12, 0.22)); c.scale.y *= 1.5; put(g, c, 21.4 + Math.cos(a) * r * 1.3, 0.1 + 1.45 * (1 - r / 1.7), 3.7 + Math.sin(a) * r); c.rotation.set(rr(0, 3), rr(0, 3), 0); }
    })();
    var crC = swarm(G.metal, 60, std(0x2fd07c, 0.15, 0.05), OCT), crV = swarm(G.metal, 30, basic(1, 1, 1, 0.45)), crRot = stirrer(G.metal, CRX, 3.2, 9.9, CRZ + 0.05, 0.55, A.navy), crInfo = info(60, function (i) { return { k: i / 60, sp: rr(0.06, 0.1), s: rr(0.06, 0.17), x: rr(-0.25, 0.25), d: i % 2 ? 1 : -1 }; });
    // ---- electrowinning: nickel on the left, cobalt on the right ----
    var EWX0 = 27.4, EWX1 = 39.2, EWZ0 = -6.4, EWZ1 = -3.0, EWM = 33.3, ewC = [], ewCar = new THREE.Group(), EWN = 11;
    (function () {
      var g = G.metal, i; layer(g, EWX0 - 0.2, EWX1 + 0.2, 0, 0.45, EWZ0 - 0.1, EWZ1 + 0.1, M.concrete); [[EWX0, EWM - 0.1, NIS], [EWM + 0.1, EWX1, COS]].forEach(function (h) { tray(g, h[0], h[1], 0.45, 3.5, EWZ0, EWZ1, 0.18, A.white); layer(g, h[0] + 0.18, h[1] - 0.18, 0.63, 3.1, EWZ0 + 0.18, EWZ1 - 0.05, h[2]); });
      [EWZ0 + 0.1, EWZ1 - 0.05].forEach(function (z, k) { layer(g, EWX0, EWX1, 3.5, 3.62, z - 0.08, z + 0.08, A.cop); });
      for (i = 0; i < EWN * 2 + 1; i++) { var side = i < EWN ? 0 : 1, x = (side ? EWM + 0.5 : EWX0 + 0.5) + (i % EWN) * 0.5; if (i === EWN * 2) break; if (i % 2 === (side ? 1 : 0)) { layer(g, x - 0.05, x + 0.05, 0.95, 3.75, EWZ0 + 0.4, EWZ1 - 0.02, A.lead); } else { var c = new THREE.Group(), p = boxM(1, 2.3, EWZ1 - EWZ0 - 0.55, side ? A.cobalt : A.nickel); put(c, p, 0, 0, 0); put(c, boxM(0.1, 0.12, EWZ1 - EWZ0 + 0.2, A.cop), 0, 1.45, 0); [-0.8, 0.8].forEach(function (z) { put(c, boxM(0.05, 0.4, 0.2, A.cop), 0, 1.25, z); }); c.userData.p = p; put(g, c, x, 2.22, (EWZ0 + EWZ1) / 2 + 0.1); ewC.push(c); } }
      put(g, ewCar, 0, 0, 0); for (i = 0; i < 4; i++) { put(ewCar, boxM(0.16, 2.3, 2.7, A.nickel), -0.75 + i * 0.5, 0, 0); put(ewCar, boxM(0.1, 0.12, 3.4, A.cop), -0.75 + i * 0.5, 1.45, 0); } put(ewCar, boxM(2.2, 0.22, 0.3, M.yellow), 0, 1.75, 0); put(ewCar, boxM(0.2, 0.22, 3.0, M.yellow), 0, 1.7, 0);
      layer(g, 28.6, 33.0, 0, 0.3, 2.6, 5.4, M.concrete);
    })();
    var ewB = swarm(G.metal, 60, basic(1, 1, 1, 0.7)), ewInfo = info(60, function (i) { return { i: i % 11, k: rnd(), sp: rr(0.3, 0.6), s: rr(0.03, 0.06), o: rr(-0.1, 0.1) }; }), crane = makeCrane(G.metal, M.yellow);
    var ewStack = new THREE.Group(); put(G.metal, ewStack, 30.7, 0.3, 4.0); (function () { for (var i = 0; i < 9; i++) { var m = boxM(2.6, 0.14, 2.2, A.nickel); put(ewStack, m, rr(-0.05, 0.05), 0.08 + i * 0.15, rr(-0.05, 0.05)); m.rotation.y = rr(-0.03, 0.03); } })();
    // ---- what the metals become ----
    var disc = new THREE.Group();
    (function () {
      var g = G.metal, i; put(g, cylM(1.75, 1.75, 0.35, M.concrete, 36), 44.4, 0.17, -4.6); beam(g, V(44.4, 0.3, -5.3), V(44.4, 3.0, -5.3), 0.36, M.frame); put(g, disc, 44.4, 3.0, -4.5); var d = cylM(1.25, 1.25, 0.42, A.nickel, 44); d.rotation.x = PI / 2; disc.add(d); d = cylM(0.45, 0.45, 0.66, A.cobalt, 26); d.rotation.x = PI / 2; disc.add(d); d = mesh(new THREE.TorusGeometry(0.86, 0.09, 8, 40), A.cobalt); put(disc, d, 0, 0, 0.21); for (i = 0; i < 26; i++) { var a = i * PI / 13, b = boxM(0.62, 0.05, 0.42, A.ti); put(disc, b, Math.cos(a) * 1.52, Math.sin(a) * 1.52, 0); b.rotation.set(0, 0, a); b.rotateX(0.5); }
      // stainless steel coil, most nickel ends up here
      d = mesh(new THREE.CylinderGeometry(1.15, 1.15, 1.7, 44, 1, true), A.inox); d.rotation.z = PI / 2; put(g, d, 37.4, 1.25, 3.8); d = mesh(new THREE.CylinderGeometry(0.5, 0.5, 1.7, 30, 1, true), A.steel); d.rotation.z = PI / 2; put(g, d, 37.4, 1.25, 3.8); [-0.85, 0.85].forEach(function (x) { var r = mesh(new THREE.RingGeometry(0.5, 1.15, 44, 6), A.steel); r.material.side = DS; r.rotation.y = PI / 2; put(g, r, 37.4 + x, 1.25, 3.8); }); [-0.9, 0.9].forEach(function (z) { layer(g, 36.4, 38.4, 0, 0.35, 3.8 + z - 0.14, 3.8 + z + 0.14, A.trunk); });
      // cobalt: broken cathode, magnets and hard metal bits
      put(g, boxM(3.0, 0.9, 1.6, M.dark), 42.4, 0.45, 3.9); for (i = 0; i < 12; i++) { var p = boxM(rr(0.4, 0.7), 0.12, rr(0.35, 0.6), A.cobalt); put(g, p, 41.5 + rnd() * 1.1, 0.98 + (i % 3) * 0.1, 3.9 + rr(-0.45, 0.45)); p.rotation.set(rr(-0.2, 0.2), rr(0, 3), rr(-0.2, 0.2)); } [[43.1, 0.3], [43.5, 0.42]].forEach(function (q, k) { put(g, cylM(0.1, 0.1, 0.7 + k * 0.25, A.cobalt, 14), q[0], 1.25 + k * 0.12, 3.7 + q[1]); put(g, mesh(new THREE.ConeGeometry(0.1, 0.26, 14), A.orange), q[0], 1.73 + k * 0.25, 3.7 + q[1]); });
      // foil of lithium for new cells
      put(g, boxM(1.9, 0.9, 1.6, M.dark), 46.2, 0.45, 3.9); d = cylM(0.55, 0.55, 1.1, A.inox, 34); d.rotation.x = PI / 2; put(g, d, 46.0, 1.45, 3.8); d = cylM(0.14, 0.14, 1.5, A.white, 14); d.rotation.x = PI / 2; put(g, d, 46.0, 1.45, 3.8); put(g, boxM(0.95, 0.03, 1.1, A.inox), 46.65, 0.92, 3.8);
    })();

    /* ======================================================================
       one cycle of 40 s, worked out from the time alone
       ====================================================================== */
    function done() { for (var i = 0; i < arguments.length; i++) arguments[i].instanceMatrix.needsUpdate = true; }
    function kilnGrains(m, L, inf, t, R, sp) { for (var i = 0; i < inf.length; i++) { var p = inf[i], f = frac(t * sp + p.k), q = frac(t * 0.5 + p.a), z = lerp(-0.86, 0.5, q); dot(m, i, -L / 2 + f * L, -0.5 * R / 0.98 + 0.05 + 0.32 * (1 - q) * (1 - q), z * R, p.s); } }
    function flame(m, n, x, dir, len, t) { for (var i = 0; i < n; i++) { var f = frac(t * 1.1 + i / n), r = 0.42 * Math.sin(Math.min(1, f * 1.6) * PI * 0.62); dot(m, i, x + dir * f * len, r * Math.sin(i * 2.4 + t * 3) * 0.7, 0.1 + r * Math.cos(i * 2.4) * 0.6, 0.34 * (1 - f * 0.8)); } }

    function updateBrine(time) {
      var i, p, f, s, y, x;
      // salt lake: brine rises in the well, ions drift in the brine below the crust
      for (i = 0; i < 26; i++) { p = wInfo[i]; f = frac(time * 0.22 + p.k); y = 1.0 + f * 3.0; dot(wellD, i, -43.2 + p.x, y, LZ + 0.1, p.s); if (i < 12) dot(wellLi, i, -43.2 - p.x, 1.0 + frac(time * 0.22 + p.k + 0.4) * 3.0, LZ + 0.18, 0.075); } done(wellD, wellLi);
      for (i = 0; i < 60; i++) { p = lkInfo[i]; x = p.x + 0.18 * Math.sin(time * p.s + p.a); y = p.y + 0.14 * Math.sin(time * p.s * 1.3 + p.a * 2); dot(lakeNa, i, x, y, LZ + 0.05, 0.055); if (i < 26) dot(lakeLi, i, lkInfo[i + 20].x + 0.2 * Math.sin(time * 0.4 + i), lkInfo[i + 20].y + 0.1 * Math.cos(time * 0.5 + i), LZ + 0.07, 0.085); } done(lakeNa, lakeLi);
      // ponds: salt crystals sink, water leaves as vapour, brine runs from pond to pond
      for (i = 0; i < 88; i++) { p = pxInfo[i]; f = frac(time * p.sp + p.k); y = PSTEP[p.p][2]; dot(pondX, i, p.x, y - 0.06 - f * 0.36, PSTEP[p.p][1] + 0.02, p.s * Math.min(1, f * 5)); }
      for (i = 0; i < 60; i++) { p = pvInfo[i]; f = frac(time * p.sp + p.k); dot(pondV, i, p.x + 0.3 * Math.sin(f * 5 + i), PSTEP[p.p][2] + f * 1.6, p.z, p.s * Math.sin(f * PI) + 0.001); }
      for (i = 0; i < 30; i++) { p = i % 3; f = frac(time * 0.9 + i / 10 + p * 0.3); dot(spill, i, PX1 - 0.9 + 0.1 * Math.sin(i * 7), lerp(PSTEP[p][2] - 0.02, PSTEP[p + 1][2], f * f), PSTEP[p][1] + 0.1 + 0.16 * f, 0.085); } done(pondX, pondV, spill);
      f = frac(time / 10); loader.position.x = track1([[0, -30.6], [3, -31.9], [4, -31.9], [7, -30.6], [10, -30.6]], f * 10); loaderArm.rotation.z = -track1([[0, 0.1], [3, -0.12], [4.2, 0.55], [7, 0.5], [8, 0.1], [10, 0.1]], f * 10);
      // columns: load with brine, rinse, give the lithium back with fresh water
      for (i = 0; i < BEADN; i++) { var b = beadL[i]; s = frac((time / CYCLE) + b.c / 3); var q = s < 0.62 ? clamp01(s / 0.62 * 1.7 - b.f * 0.7) : s < 0.7 ? 1 : 1 - clamp01((s - 0.7) / 0.3 * 1.7 - b.f * 0.7); cT.copy(CB0).lerp(CB1, q); beads.setColorAt(i, cT); } beads.instanceColor.needsUpdate = true;
      for (i = 0; i < 66; i++) { p = dlInfo[i]; s = frac((time / CYCLE) + p.c / 3); f = frac(time * p.sp + p.k); y = D1 + 0.2 - f * (D1 - D0 + 0.5); var load = s < 0.62, strip = s > 0.7; dot(dleD, i, DX[p.c] + p.x, y, DZ + 0.24, load ? p.s : 0.0001); if (i < 24) dot(dleL, i, DX[p.c] + p.x * 0.9, y, DZ + 0.26, load && f < 0.35 ? 0.075 : strip && f > 0.4 ? 0.085 : 0.0001); } done(dleD, dleL);
      lightL.intensity = 0;
    }
    function updateRock(time) {
      var i, p, f, a, y, r, x;
      drillRod.position.y = 4.8 - 0.25 * Math.abs(Math.sin(time * 1.4)); drillRod.rotation.y = time * 6;
      // cyclone: heavy grains spiral down along the wall, light ones leave through the middle
      for (i = 0; i < 44; i++) { p = cyInfo[i]; f = frac(time * p.sp + p.k); a = p.a + f * 20; y = 7.2 - f * 4.7; r = y > 6.2 ? 1.0 : lerp(0.3, 1.0, (y - 2.5) / 3.7); dot(cyH, i, CYX + Math.cos(a) * r, y, CYZ + Math.sin(a) * r * (Math.sin(a) > 0 ? 0.2 : 0.9), p.s); if (i < 36) { f = frac(time * p.sp * 1.1 + p.k * 1.7); if (f < 0.5) { a = -p.a - f * 16; r = 0.28; y = lerp(5.4, 8.3, f * 2); dot(cyL, i, CYX + Math.cos(a) * r, y, CYZ + 0.06 + Math.sin(a) * 0.1, p.s); } else { f = (f - 0.5) * 2; dot(cyL, i, CYX + 2.2 + 0.1 * Math.sin(i * 5), 5.3 - f * f * 4.2, CYZ + 0.1, p.s); } } } done(cyH, cyL);
      // flotation: bubbles carry the green grains up, quartz sinks
      flRot.rotation.y = time * 3.4; for (i = 0; i < 60; i++) { p = flInfo[i]; f = frac(time * p.sp + p.k); x = p.x + 0.1 * Math.sin(f * 9 + p.a); y = 0.7 + f * 2.3; dot(flB, i, x, y, FZ1 - 0.22, p.s); dot(flG, i, x + p.s * 0.8, y - p.s * 0.8, FZ1 - 0.17, i % 3 ? 0.075 : 0.0001); if (i < 26) { f = frac(time * p.sp * 0.5 + p.k); dot(flQ, i, flInfo[i + 20].x, 2.6 - f * 1.9, FZ1 - 0.2, 0.08); } } done(flB, flG, flQ);
      // calcining kiln: green grains turn pale on the way to the flame
      kilnGrains(klG, 9.6, klInfo, time, 0.98, 0.035); for (i = 0; i < 60; i++) { f = clamp01((frac(time * 0.035 + klInfo[i].k) - 0.35) / 0.35); klG.setColorAt(i, cT.setRGB(lerp(0.34, 0.86, f), lerp(0.62, 0.66, f), lerp(0.36, 0.4, f))); } klG.instanceColor.needsUpdate = true; flame(klFlame, 26, 4.7, -1, 3.6, time); setGlow(klGlow, 0.6 + 0.3 * flick(time, 2)); kilnT.forEach(function (m) { m.rotation.x = 0; }); klSmoke.level = 1; done(klG, klFlame);
      kilnGrains(akG, 6.4, akInfo, time, 0.72, 0.05); done(akG);
      lchRot.rotation.y = time * 2.6; for (i = 0; i < 34; i++) { p = flInfo[i]; f = frac(time * p.sp + p.k); a = p.a + f * 5; r = 0.15 + f * 1.1; dot(lchLi, i, -18 + Math.cos(a) * r, 0.9 + (i % 9) * 0.2 + 0.1 * Math.sin(time + i), 2.72, 0.07 * Math.sin(f * PI) + 0.01); if (i < 26) dot(lchS, i, -18 + Math.cos(a + 2) * (1.3 - 0.2 * f), 0.75 + frac(p.k * 3 - time * 0.1) * 1.8, 2.7, 0.08); } done(lchLi, lchS);
      lightL.position.set(KLX1 - 1.5, KLY, KLZ + 2.4); lightL.intensity = 1.2 + 0.4 * flick(time, 3);
    }
    function updateLith(time, t) {
      var i, p, f; ctRot.rotation.y = time * 2.2; ctSteam.level = 1; ctSed.scale.y = 1;
      for (i = 0; i < 90; i++) { p = ctInfo[i]; f = frac(time * p.sp + p.k); dot(ctW, i, CTX + p.x + 0.16 * Math.sin(time * 1.2 + p.a), 5.0 - f * 3.7, CTZ + 0.12, p.s * (0.25 + 0.75 * f)); } done(ctW);
      for (i = 0; i < 24; i++) { f = frac(time * 0.12 + i / 24); dot(cake, i, -8.4 + f * 3.4, 2.2, -2.9 + 0.35 * Math.sin(i * 4), 0.12); } done(cake);
    }
    function updateNickel(time, t) {
      var i, p, f, a, r, y, x;
      f = frac(time / 6) * 6; digBoom.rotation.z = track1([[0, 0], [1.6, 0.45], [2.6, 0.4], [3.6, -0.25], [5, -0.1], [6, 0]], f); digArm.rotation.z = track1([[0, 0], [1.4, -0.35], [2.6, 0.5], [4, 0.3], [6, 0]], f); dig.rotation.y = track1([[0, 0], [2.6, 0], [3.8, 0.9], [4.6, 0.9], [6, 0]], f);
      kilnGrains(nkG, 8.4, nkInfo, time, 0.98, 0.035); flame(nkFlame, 26, 4.1, -1, 3.2, time); setGlow(nkGlow, 0.6 + 0.3 * flick(time, 2)); nkSmoke.level = 1; done(nkG, nkFlame);
      // electric furnace
      efE.forEach(function (g, k) { g.position.y = 3.0 + 0.06 * Math.sin(time * 0.8 + k * 2); }); setGlow(efGlow, 0.6 + 0.35 * flick(time, 4)); for (i = 0; i < 40; i++) { p = efInfo[i]; f = frac(time * p.sp + p.k); dot(efDrops, i, EFX + p.x, 3.4 - f * 1.4, EFZ + 0.06, p.s * Math.min(1, f * 4)); } done(efDrops);
      var fe = t > 4 && t < 13, sl = t > 18 && t < 29; setStream(efFe, aV.set(EFX - EFR - 0.95, 1.35, EFZ + 1.5), bV.set(EFX - EFR - 1.0, 0.25 + 0.7 * clamp01((t - 4) / 9), EFZ + 1.65), fe); setStream(efSl, aV.set(EFX + EFR + 0.95, 2.45, EFZ + 1.5), bV.set(EFX + EFR + 1.0, 0.25 + 0.75 * clamp01((t - 18) / 11), EFZ + 1.65), sl);
      f = clamp01((t - 4) / 9); efFeP.position.y = 0.25 + 0.75 * f; efFeP.visible = f > 0.02; efFeP.scale.x = efFeP.scale.z = 0.9 + 0.22 * f; f = clamp01((t - 18) / 11); efSlP.position.y = 0.25 + 0.78 * f; efSlP.visible = f > 0.02; efSlP.scale.x = efSlP.scale.z = 0.9 + 0.22 * f;
      // flash furnace: dark powder catches fire on the way down
      for (i = 0; i < 80; i++) { p = ffInfo[i]; f = frac(time * p.sp + p.k); r = lerp(0.18, 0.98, Math.min(1, f * 1.6)); x = FSX + p.a * r; y = 9.0 - f * 7.0; dot(ffP, i, x, y, FSZ + 0.12, f > 0.22 ? p.s : 0.0001); if (i < 50) { f = frac(time * p.sp + p.k * 1.7); dot(ffQ, i, FSX + p.a * lerp(0.15, 0.9, Math.min(1, f * 1.8)), 9.3 - f * 7, FSZ + 0.1, f < 0.34 ? 0.07 : 0.0001); } if (i < 36) { f = frac(time * 0.3 * p.sp + p.k); if (f < 0.6) { x = lerp(FSX + 1.0, -16.0, f / 0.6); y = 2.55 + 0.2 * Math.sin(i * 3); } else { x = -16.0 + 0.6 * p.a; y = lerp(2.7, 3.2, (f - 0.6) / 0.4); } dot(ffGas, i, x, y, FFZ1 - 0.35, 0.09); } } done(ffP, ffQ, ffGas); setGlow(ffGlow, 0.65 + 0.3 * flick(time, 5)); setStream(ffTap, aV.set(FFX1, 1.15, -4.0), bV.set(FFX1 + 0.8, 0.5, -3.7), t > 30 && t < 38);
      // converter: air bubbles through the matte
      for (i = 0; i < 40; i++) { p = coInfo[i]; f = frac(time * p.sp + p.k); dot(coB, i, p.x, -0.95 + f * 0.95, 0.35 + 0.7 * f, p.s * (0.5 + f)); } done(coB); setGlow(coGlow, 0.45 + 0.4 * flick(time * 1.2, 3)); coSmoke.level = 1;
      // autoclave and cobalt tanks
      acStir.forEach(function (s) { s.rotation.y = time * 5; }); for (i = 0; i < 60; i++) { p = acInfo[i]; f = frac(time * p.sp + p.k); x = ACX0 + (p.c + 0.5) * 10 / 7; dot(acB, i, x + Math.cos(p.a) * p.r, ACY - 0.9 + f * 1.25, ACZ + 0.75, p.s * 0.8); a = p.a + time * 2.4; dot(acG, i, x + Math.cos(a) * p.r * 0.95, ACY + p.y, ACZ + 0.7 + 0.1 * Math.sin(a), p.s); } done(acB, acG);
      clStir.forEach(function (s, k) { s.rotation.y = time * (3 + k * 0.3); }); for (i = 0; i < 54; i++) { p = clInfo[i]; a = p.a + time * p.sp * 2; dot(clP, i, CLT[p.c][0] + Math.cos(a) * p.r, p.y + 0.12 * Math.sin(a * 0.7), CLT[p.c][1] + 0.08, p.s); } done(clP);
      lightL.position.set(EFX, 4.4, 0.6); lightL.intensity = 0.9 + 0.4 * flick(time, 3);
    }
    function updateRecycle(time, t) {
      var i, p, f, a, r, y, x, q;
      rolls[0].rotation.z = -time * 1.3; rolls[1].rotation.z = time * 1.3; x = (SHX0 + SHX1) / 2;
      for (i = 0; i < 60; i++) { p = shInfo[i]; f = frac(time * p.sp + p.k); if (i < 26) { dot(shP, i, x + p.x * lerp(1.3, 0.25, f), 7.2 - f * 2.6, SHZ + p.z, 0.36 * (1 - f * 0.3), 0.2, 0.3); } f = frac(time * p.sp * 1.3 + p.k * 1.7); y = 3.6 - f * f * 1.5; dot(shQ, i, x + p.x * lerp(0.2, 1.5, f), y, SHZ + p.z, p.s, 0.03, p.s); dot(shR, i, x + p.x * lerp(0.1, 1.2, f) + 0.2, y - 0.1, SHZ + p.z * 0.8, p.s * 0.45); } done(shP, shQ, shR);
      for (i = 0; i < 56; i++) { p = hdInfo[i]; f = frac(time * 0.045 + p.k); q = frac(time * 0.5 + p.a); r = -0.52 + 0.34 * (1 - q) * (1 - q); a = lerp(-0.85, 0.5, q); dot(hdG, i, -3.4 + f * 6.8, r, a, p.s, 0.05, p.s); dot(hdH, i, -3.4 + frac(f + 0.31) * 6.8, r + 0.02, a * 0.9, p.s * 0.6); if (i < 36) { f = frac(time * 0.25 + p.k); dot(hdV, i, -3.0 + f * 6.2, -0.4 + f * 1.1 + 0.1 * Math.sin(i + time), 0.3 + 0.2 * Math.sin(i), 0.13 * Math.sin(f * PI) + 0.01); } } done(hdG, hdH, hdV); setGlow(hdGlow, 0.3 + 0.08 * flick(time, 2));
      // sieve: black powder falls through, foil travels to the end
      sieve.position.y = (SVY0 + SVY1) / 2 + 0.03 * Math.sin(time * 22); for (i = 0; i < 90; i++) { p = svInfo[i]; f = frac(time * p.sp + p.k); q = 0.25 + p.q * 0.6; if (f < q) { x = f; y = lerp(SVY0, SVY1, f) + 0.12; } else { x = q + (f - q) * 0.12; a = (f - q) / (1 - q); y = lerp(lerp(SVY0, SVY1, q), 1.0, a * a); } dot(svB, i, SVX0 + x * (SVX1 - SVX0), y, SVZ + p.z, p.s); if (i < 60) { f = frac(time * p.sp * 0.55 + p.k * 1.3); if (f < 0.85) { a = f / 0.85; x = SVX0 + a * (SVX1 - SVX0); y = lerp(SVY0, SVY1, a) + 0.14 + 0.05 * Math.abs(Math.sin(time * 14 + i)); } else { a = (f - 0.85) / 0.15; x = SVX1 + a * 0.7; y = SVY1 + 0.1 - a * a * 2.2; } if (i < 36) dot(svF, i, x, y, SVZ + p.z, 0.2, 0.025, 0.16); else dot(svA, i - 36, x, y, SVZ + p.z, 0.2, 0.025, 0.16); } } done(svB, svF, svA);
      // shaft furnace: the charge sinks and glows more and more
      var n = [0, 0, 0], sh = frac(time / 6); shaftL.forEach(function (s) { y = 9.5 - (s.row + sh) * 0.455 + s.o; r = lerp(1.22, 1.45, clamp01((y - 3.6) / 6)); var m = s.m, k = n[m]++; if (k < 60) dot(shaftS[m], k, SFX + s.x * r * 0.9, y, SFZ + 0.05, s.s * (y > 9.3 ? 0.5 : 1)); }); shaftS.forEach(function (m, k) { m.count = Math.min(60, n[k]); done(m); }); setGlow(shaftGlow, 0.65 + 0.3 * flick(time, 3));
      var fe = t > 4 && t < 13, sl = t > 18 && t < 29; setStream(rfFe, aV.set(SFX - 2.4, 0.98, SFZ + 1.42), bV.set(SFX - 2.5, 0.2 + 0.6 * clamp01((t - 4) / 9), SFZ + 1.55), fe); setStream(rfSl, aV.set(SFX + 2.4, 1.72, SFZ + 1.42), bV.set(SFX + 2.5, 0.2 + 0.6 * clamp01((t - 18) / 11), SFZ + 1.55), sl); f = clamp01((t - 4) / 9); rfFeP.position.y = 0.2 + 0.6 * f; rfFeP.visible = f > 0.02; f = clamp01((t - 18) / 11); rfSlP.position.y = 0.2 + 0.6 * f; rfSlP.visible = f > 0.02;
      rlStir.forEach(function (s, k) { s.rotation.y = time * (2.6 + k * 0.3); }); for (i = 0; i < 60; i++) { p = rlInfo[i]; a = p.a + time * p.sp * 2; f = frac(time * 0.4 * p.sp + p.k); if (p.c === 0) dot(rlP, i, RLT[0] + (f < 0.3 ? -0.4 + p.r * 0.15 : Math.cos(a) * p.r), f < 0.3 ? 5.0 - f * 2 : p.y, RLZ + 0.14, p.s); else dot(rlP, i, RLT[p.c] + Math.cos(a) * p.r, p.y, RLZ + 0.12, p.c === 1 ? p.s * 0.6 : 0.0001); if (i < 40) dot(rlQ, i, RLT[1 + i % 2] + Math.cos(a) * p.r, p.y + 0.1 * Math.sin(a), RLZ + 0.13, p.s * 0.8); } done(rlP, rlQ);
      lightL.position.set(SFX, 3.8, -0.4); lightL.intensity = 1.0 + 0.4 * flick(time, 3);
    }
    function updateSx(time) {
      var i, p, f, a, x0; sxStir.forEach(function (s, k) { s.rotation.y = time * (4 + k * 0.4); });
      for (i = 0; i < 60; i++) {
        p = sxInfo[i]; x0 = SX0[p.c]; a = time * p.sp * 5 + i; dot(sxE, i, x0 + p.x + 0.05 * Math.sin(a), p.y + 0.06 * Math.cos(a * 1.3), SXZ1 - 0.36, p.c < 2 ? p.s : 0.0001);
        f = frac(time * p.sp * 0.25 + p.k); dot(sxD, i, x0 + 1.3 + f * 2.7, 1.6 - 0.55 * Math.min(1, f * 1.7), SXZ1 + 0.01, p.c < 2 ? p.s * (1 - f) + 0.005 : 0.0001);          // water drops sink out of the oil
        if (i < 48) dot(sxF, i, x0 + p.u, 0.55 + p.k * 0.42, SXZ1 + 0.01, p.c === 2 ? 0.06 : 0.0001);                                                                           // cobalt in the strip water
      } done(sxE, sxD, sxF);
    }
    function updateBattery(time, t) {
      var i, p, f, a, x, y, h;
      pcStir.forEach(function (s, k) { s.rotation.y = time * (2.6 + k * 0.4); }); for (i = 0; i < 90; i++) { p = pcInfo[i]; a = p.a + time * p.sp * 1.6; f = frac(time * 0.05 + p.k); dot(pcB, i, PCX[p.c] + Math.cos(a) * p.r, p.y + 0.25 * Math.sin(a * 0.8), PCZ + 0.16, p.s * (0.35 + 0.75 * f)); } done(pcB); for (i = 0; i < 32; i++) { f = frac(time * 1.1 + i / 32 * 3.7); dot(pcF, i, PCX[i % 2] - 0.6, 5.3 - f * f * 0.62, PCZ - 0.3, 0.07); dot(pcG, i, PCX[i % 2] - 0.18, 5.3 - f * f * 0.62, PCZ - 0.3, 0.07); } done(pcF, pcG);
      // roller kiln: rollers turn, boxes creep through, powder glows in the hot zone
      rkR.forEach(function (r) { r.rotation.z = -time * 2.0; }); sagG.forEach(function (s, k) { f = frac(time / 60 + k / 9); x = RKX0 - 0.7 + f * 13.0; s.position.x = x; h = ss(clamp01((f - 0.1) / 0.22)) * (1 - ss(clamp01((f - 0.72) / 0.2))); s.userData.m.emissiveIntensity = 1.5 * h; });
      // coating line
      rollIn.rotation.z = -time * 1.05; rollOut.rotation.z = -time * 0.95; calR[0].rotation.z = -time * 2.4; calR[1].rotation.z = time * 2.4;
      for (i = 0; i < 16; i++) { f = frac(time * 0.1 + i / 16); x = 29.6 + f * 7.7; dot(webM, i, x, COY1 + (x < 30.4 ? 0.026 : 0.047), CWZ, x > 30.0 && x < 30.7 ? 0.0001 : 0.03, 0.012, 1.7); } for (i = 0; i < 56; i++) { p = ovInfo[i]; f = frac(time * p.sp + p.k); dot(ovJ, i, OVX0 + 0.5 + p.n * 0.74 + p.o * (1 + f), 4.2 - f * 0.72, CWZ + 0.86, 0.05 * (1 - 0.5 * f)); } done(webM, ovJ);
      // cell: 0-18 s charge (to the graphite), 20-38 s discharge (lamp on)
      a = t < 18 ? seg(t, 0, 18) : t < 20 ? 1 : t < 38 ? 1 - seg(t, 20, 38) : 0; var dis = t >= 20 && t < 38; for (i = 0; i < 28; i++) { f = clamp01(a * 1.6 - (i / 28) * 0.6); var row = i % 7, col = (i % 4) * 0.42, xr = CEX + 0.8 + col, xl = CEX - 0.8 - col, yy = 1.62 + row * 0.52; dot(ceLi, i, lerp(xr, xl, f), yy + 0.03 + 0.12 * Math.sin(f * PI), CEZ + 0.66, 0.12); } done(ceLi);
      for (i = 0; i < 14; i++) { f = frac(time * 0.16 + i / 14); cePath.getPoint(dis ? f : 1 - f, tV); x = tV.x; y = tV.y; dot(ceE, i, x, y, CEZ + 0.02, (t < 18 || dis) ? 0.13 : 0.0001); } done(ceE); setGlow(ceGlow, dis ? 0.9 : 0.05); ceLamp.material.emissiveIntensity = dis ? 2.2 : 0.1;
      wheels.forEach(function (w) { w.rotation.z = -time * 3; }); lightR.intensity = 0;
    }
    var EWPATH = [[0, 30.0, 6.4, 1.0], [3, 28.9, 6.4, -4.6], [5, 28.9, 2.25, -4.6], [6.5, 28.9, 2.25, -4.6], [10, 28.9, 6.6, -4.6], [15, 30.7, 6.6, 1.2], [18, 30.7, 6.6, 4.0], [21, 30.7, 2.95, 4.0], [22, 30.7, 2.95, 4.0], [25, 30.7, 6.4, 4.0], [32, 30.0, 6.4, 1.0], [40, 30.0, 6.4, 1.0]];
    function updateMetal(time, t) {
      var i, p, f, a, x, y, g;
      // lithium cell: silver drops rise at the steel, chlorine at the carbon
      for (i = 0; i < 60; i++) { p = lcInfo[i]; f = frac(time * p.sp + p.k); y = 1.15 + f * (LCT - 1.3); x = LCX0 + 1.5 + p.c * 1.8; dot(lcCl, i, x + p.s2 * (0.36 + 0.05 * Math.sin(time * 4 + i)), y, LCZ1 + 0.02, p.s * (0.6 + 0.6 * f)); if (i < 54) { f = frac(time * p.sp * 0.8 + p.k * 1.4); y = 1.15 + f * (LCT - 1.25); dot(lcLi, i, LCX0 + 0.62 + (i % 4) * 1.8 - (i % 4 === 3 ? 0.1 : 0) + (i % 4 === 0 ? 1 : i % 4 === 3 ? -1 : p.s2) * 0.17, y, LCZ1 + 0.01, p.s * 0.95); } } for (i = 0; i < 4; i++) dot(lcPool, i, LCX0 + 0.62 + i * 1.8 + (i === 0 ? 0.12 : i === 3 ? -0.22 : 0), LCT - 0.02, -4.4, 0.52, 0.16, 2.4); dot(lcPool, 4, 0, -5, 0, 0.0001); dot(lcPool, 5, 0, -5, 0, 0.0001); done(lcLi, lcCl, lcPool);
      // pellet tower: balls creep down and grow, the nickel gas rises between them
      for (i = 0; i < 150; i++) { p = ptInfo[i]; f = frac(time * p.sp + p.k); y = 9.2 - f * 7.0; g = y > 3.4 ? PTR - 0.25 : lerp(0.26, PTR - 0.25, (y - 2.1) / 1.3); dot(ptP, i, PTX + p.x * g, y, PTZ + p.z, 0.065 + 0.09 * f); if (i < 40) { f = frac(time * 0.22 * (0.7 + p.k * 0.6) + p.k); dot(ptG, i, PTX + p.x * 1.1, 3.7 + f * 5.4, PTZ + 0.22, 0.09 * (1 - f) + 0.01); } } done(ptP, ptG);
      // crystalliser: crystals circle round the middle pipe and grow
      crRot.rotation.y = time * 4; for (i = 0; i < 60; i++) { p = crInfo[i]; f = frac(time * p.sp + p.k); if (f < 0.42) { x = p.x; y = lerp(3.3, 6.2, f / 0.42); } else { a = (f - 0.42) / 0.58; x = p.d * (1.05 + 0.18 * Math.sin(a * PI) + p.x * 0.6); y = lerp(6.2, 3.3, a); } dot(crC, i, CRX + x, y, CRZ + 0.14, p.s, p.s * 1.5, p.s); if (i < 30) { f = frac(time * 0.35 + p.k); dot(crV, i, CRX + p.d * p.k * 1.1, 6.7 + f * 1.5, CRZ + 0.1, 0.1 * (1 - f) + 0.01); } } done(crC, crV);
      // electrowinning: plates grow; the crane lifts a pack of finished nickel plates
      f = t < 6.5 ? 1 : clamp01((t - 8) / 32); ewC.forEach(function (c, k) { var lifted = k < 4 && t > 6.5; c.visible = !(k < 4 && t > 6.5 && t < 34); c.userData.p.scale.x = k < 4 ? (lifted ? 0.05 : 0.17) : 0.06 + 0.1 * frac(time / 40 + k * 0.13); });
      var cp = track(EWPATH, t, bV); ewCar.position.copy(cp); ewCar.visible = t > 6.4 && t < 22; if (t > 15 && t < 22) ewCar.position.y = Math.max(cp.y, 3.0); setCrane(crane, cp.x, cp.y + 1.9, cp.z); ewStack.children.forEach(function (m, k) { m.visible = t > 22 || k < 6; });
      for (i = 0; i < 60; i++) { p = ewInfo[i]; f = frac(time * p.sp + p.k); var s = i % 2, base = s ? EWM + 0.5 : EWX0 + 0.5, idx = s ? (p.i | 1) : p.i - p.i % 2; dot(ewB, i, base + Math.min(10, idx) * 0.5 + p.o, 1.1 + f * 1.9, EWZ1 + 0.0, p.s); } done(ewB);
      disc.rotation.z = -time * 1.2; lightR.intensity = 0;
    }
    function update(time) {
      var t = time - Math.floor(time / CYCLE) * CYCLE;
      [SLAGTOP, BEDTOP].forEach(function (m, k) { m.emissiveMap.offset.x = Math.sin(time * 0.25 + k) * 0.08 + time * 0.012; });
      if (opt.route === 'brine') updateBrine(time); else if (opt.route === 'rock') updateRock(time); else if (opt.route === 'nickel') updateNickel(time, t); else updateRecycle(time, t);
      if (G.lith.visible) updateLith(time, t); else updateSx(time);
      if (opt.cast === 'battery') updateBattery(time, t); else updateMetal(time, t);
    }

    /* ---------- names, labels and pop-ups ---------- */
    var TAGS = {
      b_lake:   { box: [[-49.6, 0, -10.2], [-41.4, 5.6, -3.4]], name: 'Salt lake', label: 'Lithium hides in salty water', pop: 'bm-lake', only: 'brine' },
      b_ponds:  { box: [[-40.0, 0, -12.0], [-26.8, 4.2, 1.7]], name: 'Ponds', label: 'The sun takes the water away', pop: 'bm-ponds', only: 'brine' },
      b_dle:    { box: [[-25.0, 0.8, -4.9], [-15.9, 9.4, -2.3]], name: 'Lithium catchers', label: 'Beads that hold only lithium', pop: 'bm-dle', only: 'brine' },
      b_pit:    { box: [[-49.6, 0, -11.6], [-42.0, 7.2, -2.0]], name: 'Rock mine', label: 'Green crystals in pale rock', pop: 'bm-pit', only: 'rock' },
      b_dms:    { box: [[-41.4, 0.3, -7.8], [-36.8, 9.0, -5.2]], name: 'Heavy liquid', label: 'Light rock swims, lithium ore sinks', pop: 'bm-dms', only: 'rock' },
      b_float:  { box: [[-40.6, 0.2, -0.4], [-35.2, 4.6, 2.8]], name: 'Flotation', label: 'Bubbles lift the green grains', pop: 'bm-dms', only: 'rock' },
      b_kiln:   { box: [[-34.8, 5.0, -8.0], [-24.4, 8.8, -4.8]], name: 'Hot kiln', label: 'About 1,000 °C opens the crystal', pop: 'bm-kiln', only: 'rock' },
      b_acid:   { box: [[-23.6, 2.4, -5.4], [-16.4, 5.4, -2.6]], name: 'Acid roast', label: 'Acid pulls the lithium out', pop: 'bm-kiln', only: 'rock' },
      b_leach:  { box: [[-19.7, 0.2, 1.0], [-16.4, 4.0, 4.2]], name: 'Water tank', label: 'Lithium goes into the water', pop: 'bm-kiln', only: 'rock', by: 1 },
      b_carb:   { box: [[-13.5, 0.4, -5.6], [-9.3, 7.4, -1.6]], name: 'Carbonate tank', label: 'Soda turns lithium into white powder', pop: 'bm-carb', only: ['brine', 'rock'] },
      b_salt:   { box: [[-39.0, 0, 3.4], [-32.0, 1.8, 6.4]], name: 'Salt hills', label: 'What the ponds leave behind', pop: 'bm-waste', only: 'brine', by: 1 },
      b_later:  { box: [[-49.6, 0, -10.8], [-42.4, 6.8, -3.0]], name: 'Nickel mine', label: 'Rain made this ore', pop: 'bm-laterite', only: 'nickel' },
      b_nkiln:  { box: [[-40.6, 6.2, -7.2], [-31.4, 9.6, -4.2]], name: 'Kiln', label: 'Dries and heats the ore', pop: 'bm-rkef', only: 'nickel' },
      b_ef:     { box: [[-31.0, 0.4, -5.2], [-24.2, 8.8, -1.6]], name: 'Electric furnace', label: 'Melts the ore to iron and nickel', pop: 'bm-rkef', only: 'nickel' },
      b_flash:  { box: [[-22.6, 0.4, -7.0], [-14.0, 9.6, -3.2]], name: 'Flash furnace', label: 'The powder burns while it falls', pop: 'bm-flash', only: 'nickel' },
      b_conv:   { box: [[-13.0, 1.0, -6.2], [-7.6, 5.6, -2.6]], name: 'Converter', label: 'Air burns out iron and sulfur', pop: 'bm-flash', only: 'nickel' },
      b_hpal:   { box: [[-41.6, 0.6, 1.6], [-30.4, 4.4, 4.4]], name: 'Autoclave', label: 'A giant pressure cooker with acid', pop: 'bm-hpal', only: 'nickel' },
      b_cob:    { box: [[-29.8, 0.2, 1.5], [-22.2, 3.4, 4.2]], name: 'Cobalt tanks', label: 'Cobalt colours the water pink', pop: 'bm-cobalt', only: 'nickel' },
      b_mud:    { box: [[-49.4, 0, 3.0], [-42.0, 1.6, 7.0]], name: 'Red mud', label: 'Most of the ore ends here', pop: 'bm-waste', only: 'nickel', by: 1 },
      b_packs:  { box: [[-49.6, 0, -8.8], [-43.0, 3.4, -2.4]], name: 'Old batteries', label: 'A rich ore, made by people', pop: 'bm-shred', only: 'recycle' },
      b_shred:  { box: [[-42.2, 1.8, -6.2], [-37.4, 7.4, -3.2]], name: 'Shredder', label: 'Tears them up without air', pop: 'bm-shred', only: 'recycle' },
      b_drum:   { box: [[-36.2, 3.8, -6.8], [-28.6, 7.6, -2.8]], name: 'Hot drum', label: 'Glue and electrolyte leave as gas', pop: 'bm-shred', only: 'recycle' },
      b_sieve:  { box: [[-28.2, 0, -5.6], [-22.4, 5.0, -2.6]], name: 'Sieve', label: 'Black mass falls through', pop: 'bm-shred', only: 'recycle' },
      b_shaft:  { box: [[-21.8, 0.4, -5.6], [-17.4, 10.6, -3.0]], name: 'Battery furnace', label: 'Melts nickel, cobalt and copper out', pop: 'bm-bsmelt', only: 'recycle' },
      b_rleach: { box: [[-15.9, 0.4, -5.8], [-6.1, 6.0, -2.8]], name: 'Leach tanks', label: 'Acid takes the metals from the powder', pop: 'bm-bleach', only: 'recycle' },
      b_sx:     { box: [[-21.1, 0, 1.6], [-7.0, 2.9, 4.3]], name: 'Mixer-settlers', label: 'Oil picks cobalt, water keeps nickel', pop: 'bm-sx', only: ['nickel', 'recycle'] },
      b_pcam:   { box: [[7.1, 0.4, -5.8], [13.7, 6.6, -2.4]], name: 'Precursor tanks', label: 'Tiny balls grow for hours', pop: 'bm-pcam', cast: 'battery' },
      b_roller: { box: [[14.4, 1.2, -6.0], [26.8, 5.9, -3.0]], name: 'Roller kiln', label: 'Lithium moves into the balls', pop: 'bm-cathode', cast: 'battery' },
      b_coat:   { box: [[27.6, 0.4, -5.8], [39.8, 5.4, -3.2]], name: 'Coating line', label: 'Black paste on thin foil', pop: 'bm-cells', cast: 'battery' },
      b_cell:   { box: [[39.8, 0.3, -5.7], [45.4, 8.8, -3.3]], name: 'Inside a cell', label: 'Lithium swings to and fro', pop: 'bm-cells', cast: 'battery' },
      b_car:    { box: [[41.9, 0, 3.0], [47.3, 2.2, 5.2]], name: 'Electric car', label: 'The battery lies in the floor', pop: 'bm-cells', cast: 'battery', by: 1 },
      b_bag:    { box: [[8.2, 0, 2.6], [14.2, 1.6, 4.2]], name: 'Precursor and lithium', label: 'Mixed, then baked together', pop: 'bm-cathode', cast: 'battery', by: 1 },
      b_licell: { box: [[6.8, 0.2, -6.5], [13.6, 7.4, -3.1]], name: 'Lithium cell', label: 'Current splits molten salt', pop: 'bm-licell', cast: 'metal' },
      b_pellet: { box: [[15.8, 1.0, -5.8], [19.0, 10.6, -3.4]], name: 'Pellet tower', label: 'Nickel grows out of a gas', pop: 'bm-refine', cast: 'metal' },
      b_cryst:  { box: [[21.5, 1.2, -6.2], [25.3, 9.2, -3.0]], name: 'Crystalliser', label: 'Green crystals for batteries', pop: 'bm-refine', cast: 'metal' },
      b_ew:     { box: [[27.2, 0.2, -6.5], [39.4, 4.2, -2.9]], name: 'Electrolysis', label: 'Nickel and cobalt grow on plates', pop: 'bm-refine', cast: 'metal' },
      b_ingot:  { box: [[7.5, 0, 2.7], [13.5, 1.6, 4.7]], name: 'Lithium bars', label: 'So soft that a knife cuts them', pop: 'bm-licell', cast: 'metal', by: 1 },
      b_goods:  { box: [[36.2, 0, 2.8], [47.4, 2.6, 5.0]], name: 'What they become', label: 'Steel, tools, magnets, batteries', pop: 'bm-refine', cast: 'metal', by: 1 }
    };
    var BELOW = { b_float: 1, b_leach: 1, b_salt: 1, b_hpal: 1, b_cob: 1, b_mud: 1, b_sx: 1, b_car: 1, b_bag: 1, b_ingot: 1, b_goods: 1 };

    return {
      groups: G, TAGS: TAGS, BELOW: BELOW, BESIDE: {},
      set: function (route, cast) {
        opt.route = route; opt.cast = cast;
        ['brine', 'rock', 'nickel', 'recycle'].forEach(function (k) { G[k].visible = route === k; });
        G.lith.visible = route === 'brine' || route === 'rock'; G.sx.visible = !G.lith.visible;
        G.battery.visible = cast === 'battery'; G.metal.visible = cast === 'metal';
      },
      update: update
    };
  };
})();
