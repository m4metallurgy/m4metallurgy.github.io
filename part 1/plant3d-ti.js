// m4metallurgy: the titanium plant in 3D, the fourth metal of plant mode.
//   Left of Jerry:  from sand:  dune and dredge, spirals and magnet, slag furnace, chlorinator, distillation columns,
//                               Kroll reactor, vacuum distillation, magnesium cell; pigment burner and waste basin in front.
//                   from scrap: chips, washing drum, X-ray sorting, electron beam cold hearth furnace.
//   Right of Jerry: press and electrode, vacuum arc furnaces, then forging and milling, or casting and hot pressing,
//                   or powder tower and laser printer. Finished parts stand at the end.
// Drawn from simple shapes with the helpers of plant3d.js, which calls M4TitaniumPlant(kit) the first time
// "Titanium making" is chosen. Nothing is loaded from the internet.
(function () {
  'use strict';
  window.M4TitaniumPlant = function (K) {
    var THREE = K.THREE, V = K.V, rr = K.rr, rnd = K.rnd, ss = K.ss, seg = K.seg, frac = K.frac, lerp = K.lerp, clamp01 = K.clamp01;
    var track = K.track, track1 = K.track1, flick = K.flick, hot = K.hot, mesh = K.mesh, put = K.put;
    var boxM = K.boxM, cylM = K.cylM, beam = K.beam, pipe = K.pipe, railing = K.railing, sprite = K.sprite, setGlow = K.setGlow;
    var makeStream = K.makeStream, setStream = K.setStream, smoke = K.smoke, sparks = K.sparks;
    var conveyor = K.conveyor, pile = K.pile, gasPipe = K.gasPipe, stackBands = K.stackBands, between = K.between;
    var makeCanvas = K.makeCanvas, tex = K.tex, noisy = K.noisy, PUFF = K.PUFF, UNIT_BOX = K.UNIT_BOX, UNIT_CYL = K.UNIT_CYL;
    var CYCLE = K.CYCLE, PI = Math.PI;
    var tV = V(0, 0, 0), tV2 = V(0, 0, 0), aV = V(0, 0, 0), bV = V(0, 0, 0), tQ = new THREE.Quaternion(), tM = new THREE.Matrix4(), Q0 = new THREE.Quaternion(), UP = V(0, 1, 0);

    var G = {};
    ['both', 'ore', 'scrap', 'forge', 'cast', 'print'].forEach(function (k) { G[k] = new THREE.Group(); });
    var opt = { route: 'ore', cast: 'forge' };

    /* ---------- materials ---------- */
    // deeper colours than the bare numbers would give (three.js r147 takes them as linear light)
    function std(color, rough, metal, extra) { var m = K.std(color, rough, metal, extra), c = m.color; if (!m.map) c.setRGB(Math.pow(c.r, 1.7), Math.pow(c.g, 1.7), Math.pow(c.b, 1.7)); return m; }
    var M = {};
    Object.keys(K.M).forEach(function (k) { var o = K.M[k]; M[k] = std(o.color.getHex(), o.roughness, o.metalness, { map: o.map, side: o.side }); });
    var DS = THREE.DoubleSide;
    var A = {
      ti: std(0xc3c9d0, 0.32, 0.75), tiDark: std(0x8d959e, 0.45, 0.6), sponge: std(0x9aa1a9, 0.8, 0.35),
      ilm: std(0x2c2a2c, 0.6, 0.25), rut: std(0xa3381f, 0.6, 0.1), zir: std(0xe0b3ad, 0.6, 0), quartz: std(0xeadcb6, 0.8, 0),
      sand: std(0xe0c68f, 0.96, 0), shell: std(0x5d6b7a, 0.5, 0.45, { side: DS }), brick: std(0xa4603f, 0.92, 0, { side: DS }), brickL: std(0xd9ad84, 0.92, 0, { side: DS }),
      skin: std(0x5b3a28, 0.9, 0, { side: DS }), steel: std(0xaab4be, 0.35, 0.7, { side: DS }), inox: std(0xd9dee2, 0.22, 0.8, { side: DS }), cu: std(0xd98255, 0.35, 0.65, { side: DS }),
      navy: std(0x2c4c74, 0.45, 0.35), green: std(0x3e7d5a, 0.5, 0.3), orange: std(0xe0862e, 0.5, 0.2), red: std(0xb23a2c, 0.55, 0.2), violet: std(0x5b4aa8, 0.5, 0.2),
      white: std(0xffffff, 0.9, 0), bag: std(0xe9ecee, 0.85, 0), liner: std(0x26282b, 0.6, 0.1, { side: DS }), mud: std(0x9c4524, 0.9, 0), ceramic: std(0xe9e2d0, 0.9, 0), gold: std(0xe5b93c, 0.35, 0.6)
    };
    var WATER = std(0x4f94bd, 0.15, 0.1), JACKET = std(0x3b93cf, 0.25, 0.1, { side: DS }), TICL = std(0xe6d25c, 0.2, 0, { side: DS }), TICLP = std(0xf4f0d4, 0.12, 0, { side: DS });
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
    var MG = both(hot(0.8, 0xf07a22)), SALT = both(hot(0.55, 0xe8894a)), WARM = both(hot(0.42, 0xd8702c)), TIL = both(hot(2.0, 0xffb04a)), TITOP = hot(2.4, 0xffc468, meltTex('200,90,10', 22)), INGOT = both(hot(0.55, 0xc8562a)), HEATER = hot(1.5, 0xff8a2c);
    var SLAG_STREAM = basic(2.6, 0.9, 0.2), IRON_STREAM = basic(3.0, 1.5, 0.5), TI_STREAM = basic(3.0, 1.8, 0.8);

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
    // loose round grains of sponge, packed in the back half of a cylinder
    function spongeCake(parent, x, z, r, y0, y1, n) {
      var m = swarm(parent, n, A.sponge, new THREE.IcosahedronGeometry(1, 0)), L = []; m.castShadow = m.receiveShadow = true;
      for (var i = 0; i < n; i++) {
        var front = i % 2, a = rr(PI, PI * 2), d = Math.sqrt(rnd()) * r, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(0, 6), rr(0, 6), 0));
        L.push({ x: x + (front ? rr(-r, r) : Math.cos(a) * d), y: rr(y0, y1), z: z + (front ? rr(-0.12, 0.1) : Math.sin(a) * d), s: rr(0.1, 0.2), q: q });
      }
      return { m: m, L: L, set: function (h, wall) {                                                     // h: how far it has grown (0..1)
        L.forEach(function (p, i) {
          var f = (p.y - y0) / (y1 - y0), on = f < h || (wall && Math.abs(p.x - x) > r - 0.22 && f < 1.0 && h > 0.05), s = on ? p.s * Math.min(1, wall && f > h ? 0.8 : (h - f) * 8 + 0.3) : 0.0001;
          tM.compose(tV.set(p.x, p.y, p.z), p.q, tV2.set(s, s, s)); m.setMatrixAt(i, tM);
        }); m.instanceMatrix.needsUpdate = true;
      } };
    }
    function info(n, f) { var L = []; for (var i = 0; i < n; i++) L.push(f(i)); return L; }

    /* ---------- the hall: crane runway from the Kroll reactors to the vacuum arc furnaces ---------- */
    var RY = 14.2, RZB = -8.6, RZF = 9.4;
    (function () {
      [-24.6, -14.9, -4.4, 6.9, 15.0, 25.2, 36.6, 47.6].forEach(function (x) {
        beam(G.both, V(x, 0, RZB), V(x, RY, RZB), 0.36, M.frame); put(G.both, boxM(0.85, 0.12, 0.85, M.dark), x, 0.06, RZB);
        var m = beam(G.both, V(x, 0, RZF), V(x, RY, RZF), 0.36, GHOST); m.castShadow = m.receiveShadow = false;
      });
      beam(G.both, V(-24.8, RY, RZB), V(47.8, RY, RZB), 0.46, M.frame);
      var f = beam(G.both, V(-24.8, RY, RZF), V(47.8, RY, RZF), 0.46, GHOST); f.castShadow = f.receiveShadow = false;
      for (var x = -24.6; x < 46.6; x += 2.3) beam(G.both, V(x, RY - 0.85, RZB), V(x + 2.3, RY - 0.25, RZB), 0.1, M.frame);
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

    /* ======================================================================
       FROM SAND, part 1: dune, dredge, spirals and magnet
       ====================================================================== */
    var DX0 = -49.6, DX1 = -39.4, DZ = -5.4;
    (function () {
      // the dune, cut open at the front: a dark layer rich in ilmenite in pale sand
      var W = 10.4, H = 5.2;
      var LAY = tex(makeCanvas(512, 256, function (g, w, h) {
        noisy(g, w, h, '#d9bd84', 20);
        for (var i = 0; i < 46; i++) { g.strokeStyle = 'rgba(150,112,60,' + rr(0.1, 0.3) + ')'; g.lineWidth = rr(1, 3); var y = rr(0, h); g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + 14, w * 0.6, y - 12, w, y + 8); g.stroke(); }
        [[0.62, 26], [0.8, 14], [0.47, 9]].forEach(function (b) {
          for (var k = 0; k < 900; k++) { var x = rr(0, w), y2 = h * b[0] + Math.sin(x / 70 + b[0] * 9) * 9 + rr(-b[1], b[1]) * (0.5 + 0.5 * rnd()); g.fillStyle = ['rgba(34,31,33,0.85)', 'rgba(34,31,33,0.85)', 'rgba(44,38,40,0.8)', 'rgba(150,52,28,0.8)'][Math.floor(rnd() * 4)]; g.beginPath(); g.arc(x, y2, rr(1, 3.4), 0, 7); g.fill(); }
        });
      }), 1 / W, 1 / H), FACE = std(0xffffff, 0.96, 0, { map: LAY });
      var s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(W, 0); s.lineTo(W, 0.8); s.bezierCurveTo(W - 1.6, 1.4, W - 2.6, 3.9, W - 4.4, 4.5); s.bezierCurveTo(W - 6.4, 5.2, 1.6, 3.4, 0, 3.0); s.lineTo(0, 0);
      var geo = new THREE.ExtrudeGeometry(s, { depth: 7.4, bevelEnabled: false, curveSegments: 18 }); var d = mesh(geo, [FACE, A.sand]); put(G.ore, d, DX0, 0, DZ - 7.4);
      for (var i = 0; i < 26; i++) { var x = rr(0.4, 6.4), t = mesh(new THREE.ConeGeometry(0.05, rr(0.4, 0.8), 4), A.green); put(G.ore, t, DX0 + x, 3.35 + 1.2 * Math.sin(Math.min(1, x / 5.8) * PI / 2) + 0.15, DZ - rr(0.4, 5)); t.rotation.set(rr(-0.4, 0.4), 0, rr(-0.4, 0.4)); }
      // sand that has slumped into the pond
      var sl = mesh(new THREE.SphereGeometry(1, 22, 10, 0, PI * 2, 0, PI / 2), A.sand); sl.scale.set(4.4, 0.75, 1.6); put(G.ore, sl, -45.2, 0.05, DZ + 0.2);
      // pond
      layer(G.ore, DX0, DX1 + 0.4, 0, 0.14, DZ, 6.6, A.sand); var w = mesh(new THREE.PlaneGeometry(9.4, 9.6), WATER, true); w.rotation.x = -PI / 2; w.receiveShadow = true; put(G.ore, w, -44.5, 0.17, 1.2);
      [[DX0 + 0.25, 0.7], [DX1 + 0.1, 0.7]].forEach(function (b) { var r = cylM(0.45, 0.45, 11.4, A.sand, 12); r.rotation.x = PI / 2; r.scale.y = 1; put(G.ore, r, b[0], 0.1, b[1]); });
      var fr = cylM(0.45, 0.45, 10.2, A.sand, 12); fr.rotation.z = PI / 2; put(G.ore, fr, -44.5, 0.1, 6.3);
    })();
    var dredge = new THREE.Group(); put(G.ore, dredge, -43.6, 0.2, 2.4);
    var dredgeArm = new THREE.Group(), cutter = new THREE.Group();
    (function () {
      [-0.85, 0.85].forEach(function (x) { put(dredge, boxM(1.0, 0.7, 4.4, A.navy), x * 1.2, 0.3, 0); });
      put(dredge, boxM(3.2, 0.14, 4.4, M.grey), 0, 0.72, 0); put(dredge, boxM(1.6, 1.3, 1.7, A.white), 0, 1.45, 0.9); put(dredge, boxM(1.7, 0.14, 1.8, A.red), 0, 2.16, 0.9); put(dredge, boxM(1.64, 0.5, 1.2, M.dark), 0, 1.7, 0.75);
      beam(dredge, V(-0.8, 0.8, -1.7), V(0, 3.2, -1.3), 0.14, M.yellow); beam(dredge, V(0.8, 0.8, -1.7), V(0, 3.2, -1.3), 0.14, M.yellow); put(dredge, dredgeArm, 0, 0.9, -1.8);
      beam(dredgeArm, V(0, 0, 0), V(0, 0.2, -5.0), 0.34, M.yellow); pipe(dredgeArm, V(0.35, 0.05, 0), V(0.35, 0.2, -5.0), 0.13, M.dark); put(dredgeArm, cutter, 0, 0.2, -5.3);
      for (var i = 0; i < 6; i++) { var b = boxM(0.16, 0.62, 0.5, M.steel), a = i * PI / 3; put(cutter, b, Math.sin(a) * 0.42, Math.cos(a) * 0.42, 0); b.rotation.z = -a; } var hb = cylM(0.26, 0.26, 0.6, M.dark, 14); hb.rotation.x = PI / 2; cutter.add(hb);
      // floating pipe to the plant
      tube(G.ore, [V(-39.5, 0.45, 4.6), V(-39.0, 0.55, 4.1), V(-38.6, 0.6, 2.4), V(-38.4, 0.7, -3.0), V(-38.2, 3.5, -6.0), V(-37.4, 7.4, -7.0)], 0.17, M.dark, 60);
    })();
    var HOSE = 12, hose = [], floats = [];
    (function () { for (var i = 0; i < HOSE; i++) hose.push(put(G.ore, cylM(0.17, 0.17, 1, M.dark, 12), 0, 0, 0)); for (i = 0; i < 2; i++) floats.push(put(G.ore, mesh(new THREE.SphereGeometry(0.34, 14, 10), A.orange), 0, 0, 0)); })();
    function hoseAt(u, x, out) { var a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u; return out.set(a * (x + 1.1) + b * (x / 2 - 19.3) + c * -39.45, a * 0.95 + b * 0.1 + c * 0.45, a * 4.4 + b * 6.6 + c * 4.6); }      // from the dredge to the shore
    var slide = swarm(G.ore, 60, A.ilm, new THREE.IcosahedronGeometry(1, 0)), slide2 = swarm(G.ore, 40, A.quartz, new THREE.IcosahedronGeometry(1, 0)), slInfo = info(60, function () { return { x: rr(-1.3, 1.3), k: rnd(), sp: rr(0.25, 0.5), s: rr(0.05, 0.11) }; });

    // ---- spirals: water and sand run down; heavy dark grains stay near the pole, light ones swing out ----
    var SPX = [-36.8, -34.8, -32.8], SPZ = -6.8, SPH = 6.4, TURNS = 5;
    (function () {
      function helix(r0, r1, y0r, y1r) {
        var N = 150, pos = [], idx = [], g = new THREE.BufferGeometry();
        for (var i = 0; i <= N; i++) { var a = i / N * TURNS * PI * 2, y = -i / N * (SPH - 1.0); [[r0, y0r], [(r0 + r1) / 2, (y0r + y1r) / 2 - 0.12], [r1, y1r]].forEach(function (q) { pos.push(Math.cos(a) * q[0], y + q[1], Math.sin(a) * q[0]); }); }
        for (i = 0; i < N; i++) for (var k = 0; k < 2; k++) { var b = i * 3 + k; idx.push(b, b + 3, b + 1, b + 1, b + 3, b + 4); }
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
      }
      var H = helix(0.14, 0.86, 0, 0.22), SP = std(0xe58a34, 0.45, 0.05, { side: DS });
      SPX.forEach(function (x) { put(G.ore, cylM(0.12, 0.12, SPH, M.light, 14), x, SPH / 2 + 0.6, SPZ); put(G.ore, mesh(H, SP), x, SPH + 0.3, SPZ); put(G.ore, cylM(0.5, 0.3, 0.7, A.green, 20), x, SPH + 0.95, SPZ); });
      layer(G.ore, -37.9, -31.7, SPH + 1.5, SPH + 1.85, SPZ - 0.4, SPZ + 0.4, A.green); SPX.forEach(function (x) { pipe(G.ore, V(x, SPH + 1.6, SPZ), V(x, SPH + 1.1, SPZ), 0.1, A.green); });
      [-38.0, -31.6].forEach(function (x) { [SPZ - 1.2, SPZ + 1.2].forEach(function (z) { beam(G.ore, V(x, 0, z), V(x, SPH + 1.5, z), 0.18, M.frame); }); beam(G.ore, V(x, SPH + 1.5, SPZ - 1.3), V(x, SPH + 1.5, SPZ + 1.3), 0.18, M.frame); });
      layer(G.ore, -37.9, -31.7, 0.35, 0.8, SPZ - 0.7, SPZ + 0.95, M.grey);
    })();
    var spG = swarm(G.ore, 72, A.quartz), spI = swarm(G.ore, 72, A.ilm), spInfo = info(72, function (i) { return { c: i % 3, k: rnd(), sp: rr(0.055, 0.075), o: rr(-0.07, 0.07) }; });
    // ---- the dry mill in front: a magnetic roll holds the ilmenite, the rest falls free ----
    var MGX = -34.8, MGY = 3.0, MGZ = 0.6, magRoll = new THREE.Group(); put(G.ore, magRoll, MGX, MGY, MGZ);
    (function () {
      var d = cylM(0.8, 0.8, 1.5, A.steel, 40); d.rotation.x = PI / 2; magRoll.add(d); for (var i = 0; i < 8; i++) { var b = boxM(0.7, 0.1, 0.06, M.dark); put(magRoll, b, Math.cos(i * PI / 4) * 0.4, Math.sin(i * PI / 4) * 0.4, 0.77); b.rotation.z = i * PI / 4; }
      var n = mesh(new THREE.RingGeometry(0.25, 0.7, 24, 1, PI / 2, PI), A.red); put(G.ore, n, MGX, MGY, MGZ + 0.83);
      funnel(G.ore, MGX, MGY + 1.7, MGZ, 0.95, 0.35, 0.9, A.green); [-1.5, 1.5].forEach(function (x) { [-0.7, 0.7].forEach(function (z) { beam(G.ore, V(MGX + x, 0, MGZ + z), V(MGX + x, MGY + 1.4, MGZ + z), 0.14, M.frame); }); beam(G.ore, V(MGX + x, MGY + 1.35, MGZ - 0.7), V(MGX + x, MGY + 1.35, MGZ + 0.7), 0.14, M.frame); });
      beam(G.ore, V(MGX - 1.5, MGY + 1.35, MGZ - 0.7), V(MGX + 1.5, MGY + 1.35, MGZ - 0.7), 0.14, M.frame); layer(G.ore, MGX - 0.05, MGX + 0.05, 0.4, 1.9, MGZ - 0.7, MGZ + 0.7, M.dark);
      pile(G.ore, MGX - 1.5, 3.9, 1.35, 1.25, A.ilm, 1.1); pile(G.ore, MGX + 1.35, 4.2, 0.85, 0.8, A.rut, 1.1); pile(G.ore, MGX + 3.0, 4.4, 0.7, 0.62, A.zir, 1.1);
    })();
    var magI = swarm(G.ore, 40, A.ilm), magR = swarm(G.ore, 34, A.rut), magInfo = info(40, function () { return { k: rnd(), z: rr(-0.6, 0.75), s: rr(0.05, 0.085) }; });

    /* ======================================================================
       FROM SAND, part 2: slag furnace, chlorinator, distillation columns
       ====================================================================== */
    // ---- slag furnace: an arc melts ilmenite and anthracite; slag above, iron below, frozen slag guards the wall ----
    var SFX = -27.2, SFZ = -3.6;
    (function () {
      var g = G.ore, R = 3.1;
      put(g, cylM(R + 0.25, R + 0.25, 0.5, M.concrete, 40), SFX, 0.25, SFZ);
      cut(g, SFX, SFZ, [[0, 0.5], [R, 0.5], [R, 5.6], [R - 0.16, 5.6], [R - 0.16, 0.66], [0, 0.66]], A.shell);
      cut(g, SFX, SFZ, [[0, 0.66], [R - 0.16, 0.66], [R - 0.16, 5.6], [R - 0.62, 5.6], [R - 0.62, 1.2], [0, 1.2]], A.brick);
      cut(g, SFX, SFZ, [[R - 1.05, 1.2], [R - 0.62, 1.2], [R - 0.62, 3.9], [R - 0.8, 3.7], [R - 0.98, 2.4]], A.skin);
      cut(g, SFX, SFZ, [[0.5, 5.6], [R + 0.05, 5.6], [R + 0.05, 5.95], [1.2, 6.5], [0.5, 6.5]], A.steel, A.brickL);
      fill(g, SFX, SFZ, R - 1.04, 1.2, 1.9, IRON); fill(g, SFX, SFZ, R - 0.95, 1.9, 3.3, SLAG, SLAGTOP);
      hoop(g, SFX, 4.6, SFZ, R + 0.03, 0.09, M.dark); hoop(g, SFX, 2.3, SFZ, R + 0.03, 0.09, M.dark);
      [-1, 1].forEach(function (s) { put(g, boxM(0.34, 5.4, 0.34, M.frame), SFX + s * (R + 0.22), 3.0, SFZ + 0.1); });
      // electrode with clamp and mast, two feed bins
      [[-1.6, -1.1], [1.6, -1.1]].forEach(function (p) { pipe(g, V(SFX + p[0], 6.2, SFZ + p[1]), V(SFX + p[0], 8.4, SFZ + p[1]), 0.17, M.grey); put(g, cylM(0.75, 0.2, 1.0, A.green, 20), SFX + p[0], 8.9, SFZ + p[1]); put(g, cylM(0.75, 0.75, 0.9, A.green, 20), SFX + p[0], 9.8, SFZ + p[1]); });
      beam(g, V(SFX + 2.9, 5.9, SFZ - 1.2), V(SFX + 2.9, 11.6, SFZ - 1.2), 0.3, M.yellow); beam(g, V(SFX + 2.9, 9.6, SFZ - 1.2), V(SFX + 0.3, 9.6, SFZ), 0.26, M.yellow);
      pipe(g, V(SFX - 2.4, 6.0, SFZ - 0.9), V(SFX - 2.8, 8.2, SFZ - 2.2), 0.32, M.light); pipe(g, V(SFX - 2.8, 8.2, SFZ - 2.2), V(SFX - 2.8, 8.2, -11.0), 0.32, M.light); put(g, cylM(0.34, 0.5, 14, M.light, 20), SFX - 2.8, 7, -11.6); stackBands(g, SFX - 2.8, -11.6, 14, 0.38);
      // tap spouts and pots
      put(g, boxM(0.9, 0.5, 1.0, M.dark), SFX + R + 0.3, 2.9, SFZ + 0.5); put(g, boxM(0.9, 0.5, 1.0, M.dark), SFX - R - 0.3, 1.5, SFZ + 0.5);
      put(g, cylM(0.8, 0.55, 1.2, M.dark, 24, true), SFX + R + 0.7, 0.62, SFZ + 1.6); put(g, cylM(0.8, 0.55, 0.9, M.dark, 24, true), SFX - R - 0.6, 0.47, SFZ + 1.6);
    })();
    var elec = put(G.ore, cylM(0.42, 0.42, 7.6, M.graphite, 26), SFX, 7.6, SFZ), arcGlow = put(G.ore, sprite('#ffd9a0', 4.2, 0.95), SFX, 3.6, SFZ + 0.4), sfSlagPot = put(G.ore, cylM(0.7, 0.7, 0.06, hot(1.3, 0xff7a1c), 22), SFX + 3.8, 1.1, SFZ + 1.6), sfIronPot = put(G.ore, cylM(0.7, 0.7, 0.06, hot(1.9, 0xffa13a), 22), SFX - 3.7, 0.85, SFZ + 1.6);
    var sfSlag = makeStream(G.ore, 0.13, SLAG_STREAM, '#ff8a3a'), sfIron = makeStream(G.ore, 0.1, IRON_STREAM, '#ffc070'), sfSmoke = smoke(G.ore, V(SFX - 2.8, 14.2, -11.6), { n: 6, life: 7, rise: 5, spread: 0.9, size: 2.2, opacity: 0.16, windX: 0.9 });
    var sfFeed = swarm(G.ore, 44, A.ilm, new THREE.IcosahedronGeometry(1, 0)), sfBub = swarm(G.ore, 40, basic(1.3, 0.8, 0.45, 0.8)), sfInfo = info(44, function (i) { return { s: i % 2 ? 1 : -1, k: rnd(), sp: rr(0.5, 0.8), r: rr(0.06, 0.12), x: rr(-1.8, 1.8), d: rr(-0.2, 0.2) }; });
    conveyor(G.ore, V(-33.4, 0.9, 1.6), V(SFX - 1.8, 10.6, SFZ - 1.0), 0.7, A.ilm, { speed: 1.2 });

    // ---- chlorinator: chlorine blows through a glowing bed of slag and coke ----
    var CLX = -20.6, CLZ = -3.0;
    (function () {
      var g = G.ore, o = [[0, 1.3], [0.9, 1.3], [1.35, 2.2], [1.35, 7.0], [1.8, 7.9], [1.8, 10.0], [0.5, 10.7], [0, 10.7]];
      cut(g, CLX, CLZ, o.concat([[0, 10.4], [0.48, 10.4], [1.66, 9.86], [1.66, 7.98], [1.22, 7.1], [1.22, 2.28], [0.82, 1.46], [0, 1.46]]), A.shell);
      cut(g, CLX, CLZ, [[0, 1.46], [0.82, 1.46], [1.22, 2.28], [1.22, 7.1], [1.66, 7.98], [1.66, 9.86], [0.48, 10.4], [0.45, 10.38], [1.35, 9.7], [1.35, 8.1], [0.92, 7.2], [0.92, 2.4], [0.62, 1.7], [0, 1.7]], A.brickL, A.brick);
      cut(g, CLX, CLZ, [[0, 2.35], [0.9, 2.35], [0.9, 2.5], [0, 2.5]], M.dark);
      fill(g, CLX, CLZ, 0.92, 2.5, 5.7, BED, BEDTOP); fill(g, CLX, CLZ, 0.92, 5.72, 7.2, WARM);
      legs(g, CLX, CLZ, 1.5, 2.6, M.frame, 0.24); [3.4, 5.4].forEach(function (y) { hoop(g, CLX, y, CLZ, 1.38, 0.06, M.dark); });
      // feed bin, gas pipe, cyclone, condenser
      put(g, cylM(0.7, 0.25, 1.1, A.green, 20), CLX - 2.6, 9.4, CLZ - 0.8); put(g, cylM(0.7, 0.7, 0.8, A.green, 20), CLX - 2.6, 10.3, CLZ - 0.8); pipe(g, V(CLX - 2.6, 8.9, CLZ - 0.8), V(CLX - 1.2, 6.6, CLZ - 0.3), 0.15, M.grey); beam(g, V(CLX - 2.6, 0, CLZ - 0.9), V(CLX - 2.6, 9.0, CLZ - 0.9), 0.18, M.frame);
      gasPipe(g, V(CLX + 1.7, 9.2, CLZ), V(CLX + 3.1, 9.2, CLZ - 0.3), 0.26, '#d9cf8a', '#b89a1c');
      put(g, cylM(0.72, 0.72, 1.6, A.steel, 24), CLX + 3.6, 8.8, CLZ - 0.4); put(g, cylM(0.72, 0.16, 2.2, A.steel, 24), CLX + 3.6, 6.9, CLZ - 0.4); put(g, cylM(0.5, 0.42, 0.9, M.dark, 20), CLX + 3.6, 0.45, CLZ - 0.4); [-0.7, 0.7].forEach(function (d) { beam(g, V(CLX + 3.6 + d, 0, CLZ - 0.9), V(CLX + 3.6 + d, 8.2, CLZ - 0.9), 0.14, M.frame); });
      gasPipe(g, V(CLX + 3.6, 9.7, CLZ - 0.4), V(CLX + 3.6, 10.8, CLZ - 0.4), 0.24, '#d9cf8a', '#b89a1c'); gasPipe(g, V(CLX + 3.6, 10.8, CLZ - 0.4), V(CLX + 5.7, 10.8, -8.0), 0.24, '#d9cf8a', '#b89a1c');
      gasPipe(g, V(CLX + 5.7, 10.9, -8.0), V(CLX + 5.7, 8.6, -8.0), 0.24, '#d9cf8a', '#b89a1c'); domed(g, CLX + 5.7, -8.0, 0.8, 4.0, 8.2, A.inox); for (var i = 0; i < 5; i++) hoop(g, CLX + 5.7, 4.6 + i * 0.75, -8.0, 0.83, 0.07, JACKET); legs(g, CLX + 5.7, -8.0, 0.6, 3.8, M.frame, 0.14);
      put(g, cylM(1.0, 1.0, 1.7, A.steel, 26), CLX + 5.7, 0.9, -8.0); put(g, cylM(0.9, 0.9, 0.05, TICL, 26), CLX + 5.7, 1.77, -8.0); pipe(g, V(CLX + 5.7, 3.6, -8.0), V(CLX + 5.7, 1.8, -8.0), 0.09, TICL);
    })();
    var clG = swarm(G.ore, 90, std(0x5a2417, 0.8, 0)), clB = swarm(G.ore, 46, basic(0.62, 0.86, 0.16, 0.85)), clV = swarm(G.ore, 40, basic(0.95, 0.8, 0.2, 0.8)), clF = swarm(G.ore, 12, std(0x7a4a22, 0.8, 0), UNIT_BOX), clGlow = put(G.ore, sprite('#ff8a3a', 4.6, 0.4), CLX, 4.2, CLZ + 0.6), clInfo = info(90, function () { return { x: rr(-0.82, 0.82), y: rnd(), k: rnd(), sp: rr(0.6, 1.3), a: rr(0.12, 0.4), s: rr(0.05, 0.1), w: rr(0, 6) }; });

    // ---- two tall columns distil the liquid ----
    (function () {
      var g = G.ore, z = -10.8;
      [-12.4, -9.2].forEach(function (x, i) {
         put(g, cylM(0.72, 0.72, 10.2, A.inox, 28), x, 7.2, z); put(g, mesh(new THREE.SphereGeometry(0.72, 24, 10, 0, PI * 2, 0, PI / 2), A.inox), x, 12.3, z); put(g, cylM(0.95, 0.95, 2.0, A.steel, 28), x, 1.1, z);
        for (var k = 0; k < 7; k++) hoop(g, x, 3.2 + k * 1.35, z, 0.75, 0.05, i ? A.violet : TICL);
        [4.6, 8.6].forEach(function (y) { hoop(g, x, y, z, 1.2, 0.05, M.yellow); hoop(g, x, y + 0.8, z, 1.2, 0.04, M.yellow); var p = mesh(new THREE.RingGeometry(0.72, 1.25, 30), M.grey); p.rotation.x = -PI / 2; p.material.side = DS; put(g, p, x, y - 0.05, z); });
        beam(g, V(x + 1.0, 0.2, z + 0.5), V(x + 1.0, 11.8, z + 0.5), 0.07, M.yellow); beam(g, V(x + 1.25, 0.2, z + 0.5), V(x + 1.25, 11.8, z + 0.5), 0.07, M.yellow);
      });
      tube(g, [V(-12.4, 13.0, z), V(-12.3, 13.7, z), V(-11.2, 13.7, z), V(-10.9, 13.0, z), V(-10.85, 11.4, z)], 0.13, M.light, 24); put(g, cylM(0.4, 0.4, 1.6, M.blue, 18), -10.85, 10.6, z);
      tube(g, [V(-9.2, 13.0, z), V(-9.1, 13.8, z), V(-7.4, 13.8, z), V(-7.1, 12.8, z), V(-7.1, 10.6, z)], 0.15, TICLP, 24); put(g, cylM(0.5, 0.5, 2.0, M.blue, 20), -7.1, 9.6, z); pipe(g, V(-7.1, 8.6, z), V(-7.1, 4.8, z), 0.12, TICLP); beam(g, V(-7.7, 0, z - 0.5), V(-7.7, 10.6, z - 0.5), 0.16, M.frame);
      // tank of clear liquid, high enough to feed the reactor
      [-8.0, -6.2].forEach(function (x) { [-0.8, 0.8].forEach(function (d) { beam(g, V(x, 0, z + d), V(x, 3.0, z + d), 0.18, M.frame); }); }); domed(g, -7.1, z, 1.15, 3.4, 4.8, A.white);
    })();

    /* ======================================================================
       FROM SAND, part 3: Kroll reactor, vacuum distillation, magnesium cell
       ====================================================================== */
    function furnaceShell(parent, x, z, R, h) {        // a pit furnace with heaters, cut open
      cut(parent, x, z, [[0, 0.1], [R, 0.1], [R, h], [R - 0.12, h], [R - 0.12, 0.22], [0, 0.22]], A.shell); cut(parent, x, z, [[0, 0.22], [R - 0.12, 0.22], [R - 0.12, h], [R - 0.5, h], [R - 0.5, 0.6], [0, 0.6]], A.brickL, A.brick);
      for (var y = 1.0; y < h - 0.3; y += 0.62) [1, -1].forEach(function (s) { put(parent, boxM(0.16, 0.26, 0.16, HEATER), x + s * (R - 0.42), y, z + 0.02); });
      var gl = cut(parent, x, z, ringP(R - 0.52, R - 0.5, 0.6, h), WARM, null); return gl;
    }
    var KX = -11.2, KZ = -1.9, KR = 1.5, K0 = 0.95, K1 = 6.4;
    furnaceShell(G.ore, KX, KZ, 2.35, 5.9);
    (function () {
      var g = G.ore;
      cut(g, KX, KZ, [[0, K0 - 0.15], [1.2, K0 - 0.1], [KR + 0.13, K0 + 0.25], [KR + 0.13, K1], [KR + 0.4, K1], [KR + 0.4, K1 + 0.14], [KR, K1 + 0.14], [KR, K0 + 0.32], [1.15, K0], [0, K0]], A.steel, M.dark);
      cut(g, KX, KZ, [[0, K1 + 0.16], [KR + 0.4, K1 + 0.16], [KR + 0.4, K1 + 0.5], [0, K1 + 0.5]], A.steel, M.dark);
      cut(g, KX, KZ, [[0, 1.75], [KR, 1.75], [KR, 1.86], [0, 1.86]], M.dark);                              // grate under the sponge
      put(g, cylM(0.12, 0.12, 1.5, A.inox, 14), KX, K1 + 1.1, KZ); tube(g, [V(KX, K1 + 1.8, KZ), V(KX, K1 + 2.5, KZ), V(KX + 0.6, K1 + 2.9, KZ - 1.0), V(KX + 2.4, K1 + 2.4, -6.0), V(-7.4, 5.6, -9.8)], 0.11, TICLP, 50);
      pipe(g, V(KX + 1.0, K1 + 0.4, KZ - 0.3), V(KX + 1.0, K1 + 1.2, KZ - 0.3), 0.09, M.blue); pipe(g, V(KX - 1.0, K1 + 0.4, KZ - 0.3), V(KX - 1.0, K1 + 1.6, KZ - 0.3), 0.09, SALT_PIPE()); tube(g, [V(KX - 1.0, K1 + 1.5, KZ - 0.3), V(KX - 1.3, K1 + 1.9, KZ), V(KX - 2.6, K1 + 1.6, KZ + 0.4), V(KX - 2.9, K1 - 0.6, KZ + 0.6), V(KX - 2.7, 4.4, KZ + 3.0), V(-12.7, 4.2, 4.0), V(-12.6, 2.6, 4.2)], 0.11, SALT_PIPE(), 50);
      var pf = mesh(new THREE.RingGeometry(2.35, 3.0, 36, 1, 0, PI), M.grey); pf.rotation.x = -PI / 2; pf.material.side = DS; put(g, pf, KX, 5.9, KZ);
    })();
    function SALT_PIPE() { return SALT_PIPE.m || (SALT_PIPE.m = std(0xb9713f, 0.5, 0.2)); }
    var kMg = fill(G.ore, KX, KZ, KR - 0.01, 0, 1, MG, hot(1.1, 0xff8f36, meltTex('150,60,10', 24))), kSalt = fill(G.ore, KX, KZ, KR - 0.02, 0, 1, SALT);
    var kSponge = spongeCake(G.ore, KX, KZ, KR - 0.12, 1.95, 4.5, 520), kDrops = swarm(G.ore, 14, basic(1.0, 0.85, 0.2)), kSaltD = swarm(G.ore, 40, basic(1.5, 1.15, 0.8, 0.9)), kInfo = info(40, function () { return { x: rr(-1.3, 1.3), k: rnd(), sp: rr(0.2, 0.4), s: rr(0.04, 0.08) }; });
    var kGlow = put(G.ore, sprite('#ffc070', 3.4, 0.8), KX, 4.8, KZ + 0.3), kTapGlow = put(G.ore, sprite('#ffb070', 1.6, 0.8), -12.6, 2.9, 4.6);
    // ---- vacuum distillation: hot pot with sponge, cold pot that catches salt and magnesium ----
    var HX = -6.6, CX = -3.5, HZ = -2.7, HR = 1.02;
    furnaceShell(G.ore, HX, HZ, 1.75, 4.9);
    var dSponge = spongeCake(G.ore, HX, HZ, HR - 0.1, 1.0, 4.0, 330); dSponge.set(1.2);
    (function () {
      var g = G.ore;
      function pot(x, face) { cut(g, x, HZ, [[0, 0.72], [HR - 0.2, 0.75], [HR + 0.1, 1.0], [HR + 0.1, 5.3], [HR + 0.3, 5.3], [HR + 0.3, 5.42], [HR, 5.42], [HR, 1.05], [HR - 0.24, 0.85], [0, 0.82]], A.steel, face); }
      pot(HX, M.dark); pot(CX, M.dark); fill(g, HX, HZ, HR - 0.01, 0.86, 5.3, WARM);
      [HX, CX].forEach(function (x) { put(g, cylM(HR + 0.3, HR + 0.3, 0.2, A.steel, 32), x, 5.55, HZ - 0.02); });
      tube(g, [V(HX, 5.6, HZ), V(HX, 6.7, HZ), V(HX + 0.7, 7.3, HZ), V(CX - 0.7, 7.3, HZ), V(CX, 6.7, HZ), V(CX, 5.6, HZ)], 0.42, A.steel, 50);
      for (var y = 1.2; y < 5.0; y += 0.55) { var t = mesh(new THREE.TorusGeometry(HR + 0.2, 0.11, 8, 30, PI), JACKET); t.rotation.x = -PI / 2; put(g, t, CX, y, HZ); }
      cut(g, CX, HZ, [[0, 0.85], [HR - 0.05, 1.0], [HR - 0.04, 4.3], [HR - 0.22, 3.0], [HR - 0.42, 1.9], [0, 1.55]], std(0xd9c4ab, 0.9, 0));
      put(g, boxM(1.5, 0.9, 1.0, M.blue), CX + 0.1, 0.45, HZ + 2.0); var mt = cylM(0.32, 0.32, 0.9, M.grey, 18); mt.rotation.z = PI / 2; put(g, mt, CX + 0.1, 1.1, HZ + 2.0); pipe(g, V(CX, 0.9, HZ + 0.1), V(CX, 0.7, HZ + 1.6), 0.13, M.light);
    })();
    var dVap = swarm(G.ore, 34, basic(1.5, 1.1, 0.7, 0.9)), dInfo = info(34, function () { return { k: rnd(), a: rr(-0.25, 0.25), s: rr(0.05, 0.09) }; }), dPath = new THREE.CatmullRomCurve3([V(HX, 3.2, HZ + 0.44), V(HX, 6.6, HZ + 0.44), V(HX + 0.7, 7.3, HZ + 0.44), V(CX - 0.7, 7.3, HZ + 0.44), V(CX, 6.6, HZ + 0.44), V(CX, 2.6, HZ + 0.2)]);
    // ---- magnesium cell: current splits the salt; chlorine goes back to the chlorinator, magnesium to the reactor ----
    var EX0 = -13.4, EX1 = -6.6, EZ0 = 3.2, EZ1 = 5.6;
    (function () {
      var g = G.ore; layer(g, EX0, EX1, 0, 0.3, EZ0, EZ1, A.shell); layer(g, EX0, EX1, 0.3, 0.6, EZ0, EZ1 - 0.01, A.brick); layer(g, EX0, EX1, 0.3, 2.5, EZ0, EZ0 + 0.35, A.brick); [[EX0, EX0 + 0.4], [EX1 - 0.4, EX1]].forEach(function (p) { layer(g, p[0], p[1], 0.6, 2.5, EZ0 + 0.35, EZ1, A.brick); });
      layer(g, EX0 - 0.08, EX1 + 0.08, 2.5, 2.7, EZ0 - 0.05, EZ1 - 0.5, A.shell); layer(g, EX0 + 0.4, EX1 - 0.4, 0.6, 2.05, EZ0 + 0.35, EZ1 - 0.05, SALT).castShadow = false; layer(g, -8.1, EX1 - 0.4, 2.05, 2.2, EZ0 + 0.35, EZ1 - 0.06, A.tiDark); layer(g, -8.3, -8.1, 0.95, 2.45, EZ0 + 0.35, EZ1 - 0.02, A.brick);
      for (var i = 0; i < 6; i++) { var x = EX0 + 0.75 + i * 0.78; layer(g, x, x + 0.22, i === 0 || i === 5 ? 0.8 : 0.85, i === 0 || i === 5 ? 3.4 : 1.85, EZ0 + 0.4, EZ1 - 0.02, i === 5 ? A.steel : M.graphite); if (i && i < 5) layer(g, x - 0.05, x, 0.85, 1.85, EZ0 + 0.4, EZ1 - 0.02, A.steel); }
      beam(g, V(EX0 + 0.86, 3.4, EZ0 + 1.4), V(EX0 - 0.6, 3.4, EZ0 + 1.4), 0.16, M.copper); beam(g, V(EX0 + 4.76, 3.4, EZ0 + 1.4), V(EX1 + 0.6, 3.4, EZ0 + 1.4), 0.16, M.copper);
      gasPipe(g, V(EX0 + 1.4, 2.6, EZ0 + 0.3), V(EX0 + 1.4, 3.6, EZ0 + 0.3), 0.17, '#a9c96a', '#6f9e1c'); gasPipe(g, V(EX0 + 1.4, 3.6, EZ0 + 0.3), V(EX0 - 1.0, 3.6, 2.4), 0.17, '#a9c96a', '#6f9e1c'); gasPipe(g, V(EX0 - 1.0, 3.6, 2.4), V(EX0 - 1.0, 0.55, 2.4), 0.17, '#a9c96a', '#6f9e1c'); gasPipe(g, V(EX0 - 1.0, 0.5, 2.4), V(CLX, 0.5, 2.0), 0.17, '#a9c96a', '#6f9e1c'); gasPipe(g, V(CLX, 0.5, 2.0), V(CLX, 0.8, CLZ), 0.17, '#a9c96a', '#6f9e1c'); pipe(g, V(CLX, 0.6, CLZ), V(CLX, 1.4, CLZ), 0.2, A.green);
      put(g, boxM(1.4, 0.7, 1.1, M.dark), -5.2, 0.45, 4.6); put(g, boxM(1.1, 0.3, 0.8, A.tiDark), -5.2, 0.9, 4.6);
    })();
    var eCl = swarm(G.ore, 50, basic(0.66, 0.92, 0.2, 0.9)), eMg = swarm(G.ore, 40, basic(1.7, 0.75, 0.2)), eInfo = info(50, function (i) { return { c: i % 5, k: rnd(), sp: rr(0.35, 0.7), s: rr(0.045, 0.08), z: rr(-0.4, 0) }; });

    // ---- pigment: most of the titanium becomes white powder ----
    (function () {
      var g = G.ore, z = 4.8; var t = cylM(0.55, 0.55, 2.6, A.brickL, 26); t.rotation.z = PI / 2; put(g, t, -20.6, 1.35, z); var e = cylM(0.42, 0.42, 0.06, hot(2.2, 0xffe9b0), 26); e.rotation.z = PI / 2; put(g, e, -21.93, 1.35, z); [-21.4, -19.8].forEach(function (x) { put(g, boxM(0.4, 0.9, 1.0, M.concrete), x, 0.45, z); });
      var c = cylM(0.34, 0.34, 1.0, A.steel, 20); c.rotation.z = PI / 2; put(g, c, -18.8, 1.35, z); put(g, boxM(1.2, 1.5, 1.2, A.steel), -17.8, 2.35, z); funnel(g, -17.8, 1.35, z, 0.84, 0.2, 0.6, A.steel); pipe(g, V(-17.8, 3.1, z), V(-17.8, 3.7, z), 0.14, A.green);
      pile(g, -17.8, z + 0.1, 0.85, 0.75, A.white, 1.1); [[-16.1, 4.3], [-16.1, 5.6], [-14.9, 5.6]].forEach(function (p) { put(g, boxM(1.0, 1.0, 1.0, A.bag), p[0], 0.5, p[1]); var d = mesh(new THREE.SphereGeometry(0.5, 14, 8, 0, PI * 2, 0, PI / 2), A.white); d.scale.y = 0.4; put(g, d, p[0], 1.0, p[1]); });
    })();
    var piFall = swarm(G.ore, 20, basic(1.2, 1.2, 1.2)), piGlow = put(G.ore, sprite('#ffe2a0', 2.2, 0.8), -22.1, 1.35, 5.0);
    // ---- waste: acid iron mud, made harmless with lime, in a lined basin ----
    (function () {
      var g = G.ore, x0 = -31.2, x1 = -25.0, z0 = 2.6, z1 = 6.2;
      layer(g, x0 - 0.4, x1 + 0.4, 0, 0.62, z0 - 0.4, z0, A.liner); layer(g, x0 - 0.4, x1 + 0.4, 0, 0.62, z1, z1 + 0.4, A.liner); layer(g, x0 - 0.4, x0, 0, 0.62, z0, z1, A.liner); layer(g, x1, x1 + 0.4, 0, 0.62, z0, z1, A.liner);
      layer(g, x0, x1, 0.02, 0.36, z0, z1, A.mud); var w = mesh(new THREE.PlaneGeometry(3.4, z1 - z0), std(0xb06a44, 0.2, 0), true); w.rotation.x = -PI / 2; put(g, w, x1 - 1.7, 0.38, (z0 + z1) / 2); tube(g, [V(x1 + 0.8, 0, z0 - 0.9), V(x1 + 0.8, 0.8, z0 - 0.9), V(x1 + 0.5, 1.25, z0 - 0.5), V(x1 - 0.5, 1.25, z0 + 0.5), V(x1 - 0.8, 0.8, z0 + 0.8)], 0.13, M.grey, 30);
    })();

    /* ======================================================================
       FROM SCRAP: chips, washing, X-ray sorting, cold hearth furnace
       ====================================================================== */
    (function () {
      var g = G.scrap, n = 420, c = new THREE.Color(), curl = new THREE.TorusGeometry(0.34, 0.07, 5, 14, 4.4), heap = new THREE.InstancedMesh(curl, std(0xffffff, 0.35, 0.75), n);
      for (var i = 0; i < n; i++) {
        var a = rr(0, PI * 2), d = Math.sqrt(rnd()), x = -45.4 + Math.cos(a) * d * 3.6, z = -8.6 + Math.sin(a) * d * 3.0, y = 3.2 * Math.pow(1 - d, 1.0) * Math.sqrt(rnd()) + 0.15, s = rr(0.6, 1.3);
        tQ.setFromEuler(new THREE.Euler(rr(0, 3), rr(0, 3), rr(0, 3))); tM.compose(tV.set(x, y, z), tQ, tV2.set(s, s, s * rr(1, 2.4))); heap.setMatrixAt(i, tM); heap.setColorAt(i, rnd() < 0.8 ? c.setHSL(0.59, rr(0.04, 0.14), rr(0.36, 0.6)) : c.setHSL(rnd() < 0.5 ? 0.11 : 0.62, 0.45, 0.42));
      }
      heap.castShadow = heap.receiveShadow = true; g.add(heap);
      var core = mesh(new THREE.ConeGeometry(3.1, 2.6, 20), A.tiDark); put(g, core, -45.4, 1.1, -8.6);
      // offcuts: rims and plates
      for (i = 0; i < 12; i++) { var b = boxM(rr(0.8, 2.2), rr(0.1, 0.4), rr(0.4, 1.2), i % 3 ? A.ti : A.tiDark); put(g, b, -45.6 + rr(-2.6, 2.6), 0.2 + (i % 4) * 0.34, -2.8 + rr(-1, 1)); b.rotation.y = rr(-0.5, 0.5); }
      [[-47.8, 2.4], [-45.4, 2.4], [-43.0, 2.4]].forEach(function (p, k) { put(g, boxM(1.8, 1.3, 1.8, [A.navy, A.green, A.navy][k]), p[0], 0.65, p[1]); var t = mesh(new THREE.SphereGeometry(0.85, 16, 6, 0, PI * 2, 0, PI / 2), A.sponge); t.scale.y = 0.45; put(g, t, p[0], 1.28, p[1]); });
      // washing drum
      [-38.6, -34.9].forEach(function (x) { put(g, boxM(0.8, 1.5, 2.6, M.concrete), x, 0.75, -4.0); }); funnel(g, -40.7, 4.0, -4.0, 1.1, 0.5, 1.1, A.green); put(g, boxM(3.2, 0.5, 2.4, M.dark), -36.8, 0.3, -1.6); put(g, boxM(3.0, 0.1, 2.2, WATER), -36.8, 0.56, -1.6);
    })();
    conveyor(G.scrap, V(-43.6, 0.9, -5.0), V(-40.9, 4.6, -4.0), 0.8, A.ti, { speed: 1.0, geo: new THREE.TorusGeometry(0.16, 0.045, 5, 10, 4.4), gap: 0.4 });
    var washT = new THREE.Group(); put(G.scrap, washT, -36.8, 2.6, -4.0); washT.rotation.z = -0.06; var washD = new THREE.Group(); washT.add(washD);
    (function () {
      var t = cylM(1.15, 1.15, 5.0, A.navy, 36); t.rotation.z = PI / 2; washD.add(t); [-1.6, 1.6].forEach(function (x) { var r = cylM(1.32, 1.32, 0.28, M.steel, 40); r.rotation.z = PI / 2; put(washD, r, x, 0, 0); });
      for (var i = 0; i < 6; i++) { var b = boxM(4.4, 0.07, 0.13, M.yellow), a = i / 6 * PI * 2; put(washD, b, 0, Math.cos(a) * 1.16, Math.sin(a) * 1.16); b.rotation.x = a; } pipe(washT, V(-3.0, 0.4, 0), V(-2.3, 0.1, 0), 0.12, WATER);
    })();
    var washSteam = smoke(G.scrap, V(-34.0, 3.4, -4.0), { n: 6, life: 3, rise: 2.4, spread: 0.7, size: 1.5, opacity: 0.35, windX: 0.3, color: '#e6eaec', map: PUFF });
    // X-ray sorting: a tunnel over the belt, a paddle throws foreign pieces out
    conveyor(G.scrap, V(-33.9, 2.0, -3.4), V(-27.0, 2.0, -3.4), 0.9, A.ti, { speed: 1.0, geo: new THREE.TorusGeometry(0.16, 0.045, 5, 10, 4.4), gap: 0.4 });
    (function () {
      var g = G.scrap; put(g, boxM(2.0, 1.5, 1.9, A.white), -31.0, 3.0, -3.4); put(g, boxM(2.02, 0.3, 1.92, A.navy), -31.0, 3.9, -3.4); put(g, boxM(0.5, 0.5, 0.06, std(0x223044, 0.3, 0.1)), -31.3, 3.1, -2.42); put(g, boxM(0.12, 0.12, 0.05, hot(1.6, 0x40e070)), -30.5, 3.3, -2.42); [-31.8, -30.2].forEach(function (x) { beam(g, V(x, 0, -2.7), V(x, 2.2, -2.7), 0.14, M.frame); });
      put(g, boxM(1.4, 1.0, 1.4, A.red), -28.9, 0.5, -1.2); for (var i = 0; i < 9; i++) { var b = boxM(0.3, 0.2, 0.3, i % 2 ? M.copper : M.dark); put(g, b, -28.9 + rr(-0.45, 0.45), 1.0, -1.2 + rr(-0.45, 0.45)); b.rotation.set(rr(0, 2), rr(0, 2), 0); }
    })();
    var paddle = new THREE.Group(); put(G.scrap, paddle, -28.9, 2.35, -4.0); put(paddle, boxM(0.9, 0.4, 0.1, M.yellow), 0, 0, 0.1);
    conveyor(G.scrap, V(-27.0, 2.0, -3.2), V(-24.6, 5.0, -3.2), 0.8, A.ti, { speed: 1.0, geo: new THREE.TorusGeometry(0.16, 0.045, 5, 10, 4.4), gap: 0.4 });
    // the cold hearth furnace: a flat copper trough under electron beams, cut open at the front
    var HB0 = -23.6, HB1 = -9.4, HBZ = -3.4, HY = 4.1, hearthTop;
    (function () {
      var g = G.scrap, z0 = HBZ - 2.4, z1 = HBZ + 1.9;
      layer(g, HB0, HB1, 2.6, 10.2, z0 - 0.2, z0, A.shell); layer(g, HB0, HB1, 10.2, 10.5, z0 - 0.2, z1 - 0.6, A.shell); layer(g, HB0, HB1, 2.4, 2.6, z0 - 0.2, z1, A.shell); layer(g, HB0 - 0.2, HB0, 5.9, 10.5, z0 - 0.2, z1, A.shell); layer(g, HB0 - 0.2, HB0, 2.4, 4.2, z0 - 0.2, z1, A.shell); layer(g, HB1, HB1 + 0.2, 2.4, 10.5, z0 - 0.2, z1, A.shell);
      layer(g, HB0 + 0.02, HB1 - 0.02, 2.62, 10.18, z0 + 0.01, z0 + 0.05, std(0x2b323c, 0.8, 0.1));                                                        // dark inside
      [[HB0 + 0.4, z0], [HB1 - 0.4, z0], [HB0 + 0.4, z1 - 0.3], [HB1 - 0.4, z1 - 0.3], [-17, z0], [-17, z1 - 0.3]].forEach(function (p) { beam(g, V(p[0], 0, p[1]), V(p[0], 2.5, p[1]), 0.3, M.frame); });
      // trough with water channels, skin and melt
      layer(g, -22.0, -13.6, HY - 1.0, HY - 0.5, HBZ - 1.5, HBZ + 1.2, A.cu); layer(g, -22.0, -13.6, HY - 0.5, HY + 0.1, HBZ - 1.5, HBZ - 1.2, A.cu); layer(g, -22.0, -21.6, HY - 0.5, HY + 0.1, HBZ - 1.2, HBZ + 1.2, A.cu); layer(g, -14.0, -13.6, HY - 0.5, HY - 0.12, HBZ - 1.2, HBZ + 1.2, A.cu);
      for (var i = 0; i < 12; i++) { var w = cylM(0.09, 0.09, 0.05, JACKET, 14); w.rotation.x = PI / 2; put(g, w, -21.6 + i * 0.7, HY - 0.76, HBZ + 1.22); }
      layer(g, -21.6, -14.0, HY - 0.5, HY - 0.36, HBZ - 1.2, HBZ + 1.19, A.gold); layer(g, -21.6, -14.0, HY - 0.36, HY + 0.0, HBZ - 1.2, HBZ + 1.17, TIL).castShadow = false; hearthTop = layer(g, -21.6, -13.5, HY, HY + 0.02, HBZ - 1.2, HBZ + 1.17, TITOP); hearthTop.castShadow = false;
      // chute, mould, ingot pulled down
      var ch = boxM(2.0, 0.12, 1.4, M.steel); put(g, ch, -23.2, 4.9, HBZ + 0.2); ch.rotation.z = -0.35; [[-13.1, -12.7], [-10.7, -10.3]].forEach(function (p) { layer(g, p[0], p[1], HY - 1.6, HY - 0.1, HBZ - 1.1, HBZ + 1.0, A.cu); }); layer(g, -13.1, -10.3, HY - 1.6, HY - 0.1, HBZ - 1.3, HBZ - 1.0, A.cu);
      layer(g, -12.7, -10.7, HY - 0.5, HY - 0.2, HBZ - 1.0, HBZ + 0.98, TIL).castShadow = false; put(g, boxM(2.6, 0.3, 2.4, M.dark), -11.7, 0.15, HBZ);
      [[-20.4], [-17.6], [-15.2], [-11.9]].forEach(function (p) { put(g, cylM(0.5, 0.5, 1.4, A.violet, 22), p[0], 11.1, HBZ); put(g, cylM(0.5, 0.26, 0.6, M.grey, 22), p[0], 10.0, HBZ); put(g, cylM(0.14, 0.14, 0.8, M.copper, 12), p[0], 12.2, HBZ); });
      put(g, cylM(0.7, 0.7, 2.6, M.blue, 24), HB0 + 1.4, 1.4, HBZ + 4.4); pipe(g, V(HB0 + 1.4, 2.7, HBZ + 4.4), V(HB0 + 1.4, 3.4, HBZ + 1.9), 0.3, M.light); railing(g, V(HB0 + 0.2, 10.5, z1 - 0.7), V(HB1 - 0.2, 10.5, z1 - 0.7), 0.8);
    })();
    var BEAMM = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.42, depthWrite: false, blending: THREE.AdditiveBlending, side: DS }); BEAMM.color.setRGB(0.75, 0.5, 1.6);
    var beams = [-20.4, -17.6, -15.2, -11.9].map(function (x) { var m = mesh(new THREE.CylinderGeometry(0.05, 0.26, 1, 14, 1, true), BEAMM, true); G.scrap.add(m); var s = put(G.scrap, sprite('#fff0d0', 1.7, 0.95), x, HY, HBZ); return { m: m, g: s, x: x }; });
    var chChips = swarm(G.scrap, 16, A.ti, new THREE.TorusGeometry(0.18, 0.05, 5, 10, 4.4)), chHeavy = swarm(G.scrap, 9, std(0x15171a, 0.5, 0.4), new THREE.IcosahedronGeometry(1, 0)), chNit = swarm(G.scrap, 6, basic(1.1, 0.8, 0.12)), chInfo = info(16, function () { return { k: rnd(), z: rr(-0.6, 0.6), x: rnd() }; });
    var chFall = makeStream(G.scrap, 0.16, TI_STREAM, '#ffd59a'), chIngot = put(G.scrap, boxM(2.0, 1, 1.96, A.ti), -11.7, 2.0, HBZ), chHot = put(G.scrap, boxM(2.02, 1.1, 1.98, INGOT), -11.7, 3.1, HBZ), chGlow = put(G.scrap, sprite('#ffc070', 6.5, 0.4), -17.6, HY + 0.4, HBZ + 0.8);
    (function () { for (var i = 0; i < 4; i++) { var b = boxM(3.4, 0.62, 1.5, i % 2 ? A.ti : A.tiDark); put(G.scrap, b, -5.6 + (i % 2) * 0.12, 0.5 + i * 0.72, -4.4); } [-6.8, -4.4].forEach(function (x) { put(G.scrap, boxM(0.3, 0.2, 1.7, M.rust), x, 0.1, -4.4); }); })();

    /* ======================================================================
       RIGHT OF JERRY: press and electrode, vacuum arc remelting
       ====================================================================== */
    var PX = 9.0, PZ = -3.2, ram = new THREE.Group();
    (function () {
      var g = G.ore; put(g, boxM(3.6, 0.9, 2.8, M.concrete), PX, 0.45, PZ); [[-1.35, -0.95], [1.35, -0.95], [-1.35, 0.95], [1.35, 0.95]].forEach(function (p) { put(g, cylM(0.2, 0.2, 6.6, M.steel, 18), PX + p[0], 4.0, PZ + p[1]); });
      put(g, boxM(3.6, 1.1, 2.8, A.green), PX, 7.6, PZ); put(g, cylM(0.75, 0.75, 1.1, M.grey, 26), PX, 8.6, PZ); put(g, ram, PX, 0, PZ); put(ram, cylM(0.5, 0.5, 2.8, M.steel, 24), 0, 1.6, 0); put(ram, boxM(2.6, 0.5, 2.2, A.green), 0, 0.1, 0); put(ram, cylM(0.62, 0.62, 0.8, M.steel, 26), 0, -0.5, 0);
      cut(g, PX, PZ + 0.3, ringP(0.7, 1.15, 0.9, 2.7), M.dark, A.steel); var hop = funnel(g, PX - 2.7, 4.6, PZ, 0.95, 0.3, 1.2, A.orange); hop.castShadow = true; beam(g, V(PX - 3.2, 0, PZ), V(PX - 3.2, 4.2, PZ), 0.18, M.frame); pipe(g, V(PX - 2.6, 4.0, PZ), V(PX - 1.0, 2.9, PZ + 0.2), 0.15, M.grey);
      var top = spongeCake(g, PX - 2.7, PZ, 0.7, 5.0, 5.35, 40); top.set(1.3);
      for (var i = 0; i < 3; i++) put(g, cylM(0.62, 0.62, 0.95, A.sponge, 30), PX - 0.6 + i * 1.45, 0.5, 1.6); layer(g, PX - 1.5, PX + 3.2, 0, 0.06, 0.8, 2.4, M.rust);
    })();
    var pressLoose = spongeCake(G.ore, PX, PZ + 0.3, 0.62, 0.95, 2.6, 110), pressBlock = put(G.ore, cylM(0.68, 0.68, 0.95, A.sponge, 30), PX, 1.4, PZ + 0.3);
    // from scrap: round ingots from the cold hearth, melted once more in the arc furnace
    (function () { var g = G.scrap; layer(g, 6.8, 11.4, 0, 0.3, -4.6, -1.6, M.rust); [[-3.9, 1.0], [-2.4, 1.0], [-3.15, 2.25]].forEach(function (p) { var c = cylM(0.72, 0.72, 4.2, A.ti, 32); c.rotation.z = PI / 2; put(g, c, 9.1, p[1], p[0]); var e = cylM(0.73, 0.73, 0.3, A.tiDark, 32); e.rotation.z = PI / 2; put(g, e, 11.2, p[1], p[0]); }); })();
    // electrode: blocks welded to a rod under argon; the crane takes it to the second furnace
    var ELX = 13.0, ELZ = -2.6;
    function electrode(parent) { var g = new THREE.Group(); parent.add(g); for (var i = 0; i < 5; i++) { put(g, cylM(0.62, 0.62, 0.96, A.sponge, 30), 0, 0.5 + i, 0); if (i) put(g, cylM(0.635, 0.635, 0.07, A.ti, 30), 0, i, 0); } put(g, cylM(0.22, 0.22, 0.9, M.steel, 16), 0, 5.4, 0); return g; }
    var elCarry = electrode(G.both); put(G.both, cylM(1.1, 1.2, 0.35, M.dark, 30), ELX, 0.18, ELZ); beam(G.both, V(ELX + 1.0, 0, ELZ - 0.7), V(ELX + 1.0, 5.4, ELZ - 0.7), 0.2, M.yellow);
    var torch = new THREE.Group(); G.both.add(torch); put(torch, boxM(0.5, 0.24, 0.3, M.dark), 0, 0, 0); var tn = cylM(0.05, 0.12, 0.5, M.copper, 12); tn.rotation.z = PI / 2; put(torch, tn, -0.4, 0, 0); var torchGlow = put(torch, sprite('#cfe4ff', 1.7, 0.95), -0.72, 0, 0.1);
    // vacuum arc furnace, cut open
    var VX = 18.0, VZ = -2.6, vPool, vIngot, vBody, vTip, vSeams = [], vElec = new THREE.Group();
    (function () {
      var g = G.both; put(g, cylM(2.2, 2.2, 0.3, M.concrete, 40), VX, 0.15, VZ);
      cut(g, VX, VZ, [[0, 0.3], [1.5, 0.3], [1.5, 5.3], [1.36, 5.3], [1.36, 0.45], [0, 0.45]], A.steel); cut(g, VX, VZ, ringP(1.12, 1.355, 0.45, 5.2), JACKET); cut(g, VX, VZ, [[0, 0.46], [1.12, 0.46], [1.12, 5.4], [1.5, 5.4], [1.5, 5.55], [0.98, 5.55], [0.98, 0.7], [0, 0.7]], A.cu);
      cut(g, VX, VZ, [[0.98, 5.56], [1.5, 5.56], [1.5, 10.2], [1.0, 10.9], [0.3, 10.9], [0.3, 10.7], [0.94, 10.7], [1.36, 10.1], [1.36, 5.7], [0.98, 5.7]], A.steel, M.dark);
      for (var i = 0; i < 7; i++) hoop(g, VX, 0.9 + i * 0.68, VZ, 1.66, 0.1, A.cu);
      put(g, vElec, VX, 6, VZ); put(vElec, cylM(0.16, 0.16, 5.2, M.steel, 16), 0, 2.6, 0); put(vElec, cylM(0.3, 0.3, 0.4, M.steel, 20), 0, 0.1, 0);       // the ram goes down as the rod melts
      vBody = mesh(new THREE.CylinderGeometry(0.7, 0.7, 1, 34), A.sponge); vElec.add(vBody); for (i = 1; i < 5; i++) vSeams.push(put(vElec, cylM(0.71, 0.71, 0.06, A.ti, 34), 0, -i * 0.95, 0)); vTip = cylM(0.7, 0.6, 0.24, hot(2.1, 0xffb45a), 34); vElec.add(vTip);
      [-1.9, 1.9].forEach(function (d) { beam(g, V(VX + d, 0, VZ - 0.9), V(VX + d, 12.6, VZ - 0.9), 0.26, M.frame); }); beam(g, V(VX - 1.9, 12.6, VZ - 0.9), V(VX + 1.9, 12.6, VZ - 0.9), 0.3, M.frame); put(g, boxM(1.3, 0.7, 1.0, M.blue), VX, 12.4, VZ - 0.2);
      pipe(g, V(VX - 1.4, 8.4, VZ - 0.5), V(VX - 3.0, 8.4, VZ - 1.6), 0.3, M.light); pipe(g, V(VX - 3.0, 8.4, VZ - 1.6), V(VX - 3.0, 1.4, VZ - 1.6), 0.3, M.light); put(g, boxM(1.4, 1.4, 1.4, M.blue), VX - 3.0, 0.7, VZ - 1.6);
      vIngot = fill(g, VX, VZ, 0.95, 0, 1, INGOT); vPool = cut(g, VX, VZ, [[0, -1.0], [0.4, -0.86], [0.72, -0.5], [0.93, 0], [0, 0]], TIL); var t = mesh(new THREE.CircleGeometry(0.93, 30, 0, PI), TITOP, true); t.rotation.x = -PI / 2; put(vPool, t, 0, 0.01, 0);
    })();
    var vArc = put(G.both, sprite('#dfe8ff', 3.0, 0.95), VX, 2, VZ + 0.2), vArcs = info(3, function () { var m = mesh(UNIT_CYL, basic(1.6, 1.8, 2.6), true); G.both.add(m); return m; }), vDrops = swarm(G.both, 8, basic(3.0, 2.0, 1.0)), vCool = swarm(G.both, 26, basic(1.0, 1.2, 1.4, 0.8)), vInfo = info(26, function (i) { return { k: rnd(), sp: rr(0.3, 0.6), s: i % 2 ? 1 : -1, r: rr(0.03, 0.055) }; });
    // the second furnace is closed; its lid is open to take the next electrode
    var V2X = 22.8, V2Z = -4.6;
    (function () {
      var g = G.both; put(g, cylM(1.5, 1.5, 5.2, A.steel, 34), V2X, 2.7, V2Z); for (var i = 0; i < 7; i++) hoop(g, V2X, 0.9 + i * 0.68, V2Z, 1.6, 0.1, A.cu); put(g, cylM(1.75, 1.75, 0.3, M.dark, 34), V2X, 5.45, V2Z); put(g, cylM(1.0, 1.0, 0.04, std(0x14181d, 0.9, 0), 30), V2X, 5.62, V2Z);
      beam(g, V(V2X + 2.1, 0, V2Z - 0.4), V(V2X + 2.1, 9.4, V2Z - 0.4), 0.3, M.frame); put(g, cylM(1.45, 1.45, 3.0, A.steel, 34), V2X + 1.9, 8.2, V2Z - 2.4); put(g, mesh(new THREE.SphereGeometry(1.45, 30, 10, 0, PI * 2, 0, PI / 2), A.steel), V2X + 1.9, 9.7, V2Z - 2.4);
      // finished ingots
      [[21.4, 3.4], [23.4, 3.4]].forEach(function (p, k) { put(g, cylM(0.92, 0.95, 2.9 - k * 0.5, A.ti, 36), p[0], 1.55 - k * 0.25, p[1]); put(g, boxM(2.0, 0.12, 2.0, M.rust), p[0], 0.06, p[1]); });
    })();
    var crane = makeCrane(G.both);

    /* ======================================================================
       FORGE: reheating furnace, forging press with manipulator, milling machine
       ====================================================================== */
    var FPX = 33.4, FPZ = -3.4, BILLET = hot(1.7, 0xff8a36), forgeRam = new THREE.Group(), manip = new THREE.Group(), billet = new THREE.Group();
    (function () {
      var g = G.forge; layer(g, 26.2, 29.8, 0.4, 4.6, -8.0, -5.4, M.shell); layer(g, 26.0, 30.0, 4.6, 4.9, -8.2, -5.2, M.dark); layer(g, 26.2, 29.8, 0, 0.4, -8.0, -5.2, M.concrete); layer(g, 27.0, 29.0, 1.2, 3.2, -5.42, -5.36, hot(1.6, 0xff8a36)); layer(g, 26.9, 29.1, 3.0, 4.5, -5.36, -5.2, M.brick); beam(g, V(28, 4.5, -5.3), V(28, 5.8, -5.3), 0.12, M.yellow); put(g, cylM(0.3, 0.3, 3.4, M.light, 18), 26.9, 6.4, -7.2);
      // four-column press
      put(g, boxM(5.0, 1.0, 3.6, M.concrete), FPX, 0.5, FPZ); put(g, boxM(2.8, 0.7, 2.2, M.dark), FPX, 1.35, FPZ);
      [[-1.9, -1.2], [1.9, -1.2], [-1.9, 1.2], [1.9, 1.2]].forEach(function (p) { put(g, cylM(0.25, 0.25, 7.8, M.steel, 20), FPX + p[0], 4.6, FPZ + p[1]); put(g, cylM(0.38, 0.38, 0.3, M.dark, 20), FPX + p[0], 9.9, FPZ + p[1]); });
      put(g, boxM(5.2, 1.5, 3.6, M.teal), FPX, 8.95, FPZ); put(g, cylM(0.85, 0.85, 1.4, M.grey, 28), FPX, 10.3, FPZ); put(g, forgeRam, FPX, 0, FPZ); put(forgeRam, cylM(0.6, 0.6, 3.4, M.steel, 26), 0, 2.6, 0); put(forgeRam, boxM(4.4, 0.7, 3.0, M.teal), 0, 0.75, 0); put(forgeRam, boxM(1.8, 0.8, 2.0, M.dark), 0, 0.1, 0);
      // manipulator on rails
      [-0.7, 0.7].forEach(function (z) { layer(g, 25.6, 30.8, 0, 0.12, FPZ + z - 0.08, FPZ + z + 0.08, M.steel); }); put(g, manip, 0, 0, FPZ);
      put(manip, boxM(2.4, 1.5, 1.7, M.yellow), 27.6, 1.15, 0); put(manip, boxM(1.0, 0.9, 1.2, M.dark), 27.2, 2.3, 0); [26.8, 28.4].forEach(function (x) { [-0.7, 0.7].forEach(function (z) { var w = cylM(0.3, 0.3, 0.2, M.dark, 16); w.rotation.x = PI / 2; put(manip, w, x, 0.3, z); }); });
      put(manip, billet, 0, 2.3, 0); var arm = cylM(0.26, 0.26, 3.0, M.steel, 18); arm.rotation.z = PI / 2; put(billet, arm, 30.0, 0, 0); put(billet, boxM(0.8, 0.8, 0.5, M.dark), 31.4, 0, 0);
    })();
    var bBox = put(billet, boxM(2.6, 1.1, 1.1, BILLET), 33.2, 0, 0), forgeGlow = put(G.forge, sprite('#ff9a4a', 4.2, 0.7), FPX, 2.3, FPZ + 0.8), scale = sparks(G.forge, 26, { origin: V(FPX, 2.2, FPZ + 0.9), dir: V(0, 0.4, 1), spread: 0.9, speed: 3.4, life: 0.8, size: 0.22 });
    // milling: most of the block becomes chips
    var MLX = 42.2, MLZ = -3.6, gantry = new THREE.Group(), spindle = new THREE.Group(), millBlock;
    (function () {
      var g = G.forge; put(g, boxM(8.6, 0.9, 3.4, M.light), MLX, 0.45, MLZ); put(g, boxM(7.4, 0.3, 2.6, M.dark), MLX, 1.05, MLZ);
      layer(g, MLX - 3.2, MLX + 3.2, 1.2, 1.34, MLZ - 1.05, MLZ + 1.05, A.ti);                              // finished: a thin floor with ribs
      [[-1.05, -0.95], [0.95, 1.05], [-0.05, 0.05]].forEach(function (p) { layer(g, MLX - 3.2, MLX + 3.2, 1.34, 2.0, MLZ + p[0], MLZ + p[1], A.ti); }); for (var i = 0; i < 8; i++) layer(g, MLX - 3.2 + i * 0.9, MLX - 3.1 + i * 0.9, 1.34, 2.0, MLZ - 1.05, MLZ + 1.05, A.ti);
      millBlock = boxM(1, 0.7, 2.12, A.tiDark); put(g, millBlock, MLX, 1.68, MLZ);
      g.add(gantry); put(gantry, boxM(1.3, 4.6, 1.0, M.light), 0, 2.7, MLZ - 1.9); put(gantry, boxM(1.1, 1.0, 3.6, A.navy), 0, 4.75, MLZ - 0.6); put(gantry, spindle, 0, 0, MLZ); put(spindle, boxM(0.8, 1.7, 0.9, A.white), 0.1, 3.7, 0); put(spindle, cylM(0.24, 0.2, 0.7, M.grey, 18), 0.1, 2.6, 0); var tool = put(spindle, cylM(0.13, 0.13, 0.75, A.gold, 10), 0.1, 2.05, 0); spindle.userData.tool = tool;
      // the bin with chips
      layer(g, 38.2, 41.0, 0.1, 1.3, 1.4, 1.5, A.green); layer(g, 38.2, 41.0, 0.1, 1.3, 3.2, 3.3, A.green); layer(g, 38.2, 38.3, 0.1, 1.3, 1.5, 3.2, A.green); layer(g, 40.9, 41.0, 0.1, 1.3, 1.5, 3.2, A.green);
      var curl = new THREE.TorusGeometry(0.24, 0.05, 5, 12, 4.4), h = new THREE.InstancedMesh(curl, A.ti, 150); for (i = 0; i < 150; i++) { tQ.setFromEuler(new THREE.Euler(rr(0, 3), rr(0, 3), rr(0, 3))); var x = rr(-1.2, 1.2), z2 = rr(-0.75, 0.75), s = rr(0.6, 1.2); tM.compose(tV.set(39.6 + x, 1.1 + 0.75 * (1 - Math.abs(x) / 1.4) * (1 - Math.abs(z2)) * rnd() + 0.1, 2.35 + z2), tQ, tV2.set(s, s, s)); h.setMatrixAt(i, tM); } h.castShadow = true; g.add(h);
    })();
    var millChips = swarm(G.forge, 26, A.ti, new THREE.TorusGeometry(0.1, 0.03, 4, 9, 4.4)), millCool = swarm(G.forge, 30, basic(0.75, 0.9, 1.0, 0.7)), mcInfo = info(30, function () { return { k: rnd(), sp: rr(0.9, 1.6), a: rr(-1.2, 1.2), v: rr(1.2, 2.4) }; });

    /* ======================================================================
       CAST: skull melting and pouring in a vacuum chamber, then hot pressing with argon
       ====================================================================== */
    var CCX = 30.4, CCY = 6.0, CCZ = -3.6, tiltC = new THREE.Group(), table = new THREE.Group(), MOX = 32.9;
    (function () {
      var g = G.cast, x0 = 27.0, x1 = 35.4, z0 = CCZ - 2.0, z1 = CCZ + 1.8;
      layer(g, x0, x1, 0.4, 9.2, z0 - 0.2, z0, A.shell); layer(g, x0 + 0.02, x1 - 0.02, 0.62, 9.0, z0 + 0.01, z0 + 0.05, std(0x2b323c, 0.8, 0.1)); layer(g, x0 - 0.2, x0, 0.4, 9.2, z0 - 0.2, z1, A.shell); layer(g, x1, x1 + 0.2, 0.4, 9.2, z0 - 0.2, z1, A.shell); layer(g, x0 - 0.2, x1 + 0.2, 9.2, 9.5, z0 - 0.2, z1 - 0.7, A.shell); layer(g, x0 - 0.2, x1 + 0.2, 0.3, 0.6, z0 - 0.2, z1, A.shell);
      [x0 - 0.1, x1 + 0.1].forEach(function (x) { put(g, boxM(0.36, 9.2, 0.2, M.dark), x, 4.8, z1); }); put(g, cylM(0.6, 0.6, 2.2, M.blue, 22), x0 + 1.4, 10.6, CCZ - 1.0); pipe(g, V(x0 + 1.4, 10.6, CCZ - 1.0), V(x0 - 1.0, 10.6, CCZ - 1.0), 0.28, M.light); pipe(g, V(x0 - 1.0, 10.6, CCZ - 1.0), V(x0 - 1.0, 0.8, CCZ - 1.0), 0.28, M.light);
      // copper crucible built from fingers, with its coil
      put(g, tiltC, CCX, CCY, CCZ); for (var i = 0; i < 16; i++) { var a = i / 16 * PI * 2, f = boxM(0.3, 1.5, 0.16, A.cu); put(tiltC, f, Math.sin(a) * 0.88, 0, Math.cos(a) * 0.88); f.rotation.y = a; } put(tiltC, cylM(0.9, 0.9, 0.24, A.cu, 26), 0, -0.76, 0);
      for (i = 0; i < 5; i++) hoop(tiltC, 0, -0.56 + i * 0.28, 0, 1.16, 0.07, M.copper); beam(g, V(CCX - 1.4, 0.6, CCZ - 1.4), V(CCX - 1.4, CCY, CCZ - 1.4), 0.26, M.frame); beam(g, V(CCX - 1.4, CCY, CCZ - 1.4), V(CCX - 0.2, CCY, CCZ - 1.0), 0.2, M.frame);
      // ceramic mould on a turntable
      put(g, table, MOX, 1.1, CCZ); put(g, cylM(0.5, 0.7, 0.5, M.dark, 24), MOX, 0.8, CCZ); put(table, cylM(1.5, 1.5, 0.16, M.steel, 36), 0, 0, 0); put(table, cylM(0.26, 0.3, 1.5, A.ceramic, 18), 0, 0.85, 0); put(table, cylM(0.62, 0.28, 0.6, A.ceramic, 22, true), 0, 1.85, 0); A.ceramic.side = DS;
      for (i = 0; i < 6; i++) { var b = i * PI / 3, s = put(table, boxM(0.36, 0.95, 0.6, A.ceramic), Math.sin(b) * 0.95, 0.72, Math.cos(b) * 0.95); s.rotation.y = b; beam(table, V(Math.sin(b) * 0.25, 0.8, Math.cos(b) * 0.25), V(Math.sin(b) * 0.8, 0.75, Math.cos(b) * 0.8), 0.2, A.ceramic); }
      // ready shells on a rack
      layer(g, 36.8, 40.8, 0.9, 1.0, 2.6, 4.2, M.rust); [36.9, 40.7].forEach(function (x) { [2.7, 4.1].forEach(function (z) { beam(g, V(x, 0, z), V(x, 0.95, z), 0.1, M.dark); }); }); for (i = 0; i < 4; i++) { var cl = put(g, new THREE.Group(), 37.45 + i * 0.9, 1.0, 3.4); put(cl, cylM(0.3, 0.15, 0.32, A.ceramic, 18, true), 0, 1.16, 0); put(cl, cylM(0.13, 0.16, 1.0, A.ceramic, 14), 0, 0.5, 0);
        for (var j = 0; j < 5; j++) { var aj = j / 5 * PI * 2 + 0.3, pc = put(cl, boxM(0.17, 0.52, 0.28, A.ceramic), Math.sin(aj) * 0.3, 0.42, Math.cos(aj) * 0.3); pc.rotation.y = aj; } }
    })();
    var skullTop = put(tiltC, mesh(new THREE.SphereGeometry(0.76, 26, 12, 0, PI * 2, 0, PI / 2), TITOP), 0, 0.2, 0), skullGlow = put(G.cast, sprite('#ffd08a', 4.6, 0.8), CCX, CCY + 1.0, CCZ + 0.8), castPour = makeStream(G.cast, 0.1, TI_STREAM, '#ffd59a'), MOLDHOT = hot(0, 0xff8a36), moldTop = put(table, cylM(0.52, 0.4, 0.1, MOLDHOT, 20), 0, 1.95, 0), moldGlow = put(G.cast, sprite('#ff9a4a', 4.4, 0.7), MOX, 2.0, CCZ + 0.9);
    var HPX = 43.4, HPZ = -3.6, hipHot = hot(1.2, 0xff7a2a), hipDots, hipInfo;
    (function () {
      var g = G.cast; put(g, cylM(2.4, 2.4, 0.4, M.concrete, 40), HPX, 0.2, HPZ); cut(g, HPX, HPZ, [[0, 0.4], [1.9, 0.4], [1.9, 6.2], [1.2, 6.2], [1.2, 1.1], [0, 1.1]], A.steel, M.steel); cut(g, HPX, HPZ, [[0, 5.5], [1.19, 5.5], [1.19, 6.4], [1.7, 6.4], [1.7, 6.8], [0, 6.8]], A.steel, M.dark); cut(g, HPX, HPZ, ringP(0.98, 1.18, 1.2, 5.3), A.brickL, A.brick); [1.7, 3.2, 4.7].forEach(function (y) { hoop(g, HPX, y, HPZ, 1.93, 0.09, A.navy); });
      cut(g, HPX, HPZ, ringP(0.92, 0.97, 1.3, 5.2), both(hot(0.7, 0xf07a2c)));
      [[-2.3], [2.3]].forEach(function (p) { put(g, boxM(0.5, 8.0, 1.4, A.navy), HPX + p[0], 4.0, HPZ - 0.5); }); put(g, boxM(5.1, 0.9, 1.4, A.navy), HPX, 7.7, HPZ - 0.5);
      for (var i = 0; i < 3; i++) { put(g, boxM(0.9, 0.7, 0.4, hipHot), HPX, 1.75 + i * 1.25, HPZ - 0.1).rotation.z = 0.2 - i * 0.2; put(g, cylM(0.34, 0.34, 0.42, hipHot, 20), HPX + (i % 2 ? 0.4 : -0.4), 1.75 + i * 1.25, HPZ - 0.1).rotation.x = PI / 2; layer(g, HPX - 0.9, HPX + 0.9, 1.3 + i * 1.25, 1.36 + i * 1.25, HPZ - 0.8, HPZ + 0.05, M.dark); }
      [[46.6, -5.4], [47.6, -4.2]].forEach(function (p) { put(g, cylM(0.4, 0.4, 2.8, A.green, 20), p[0], 1.4, p[1]); put(g, mesh(new THREE.SphereGeometry(0.4, 18, 8, 0, PI * 2, 0, PI / 2), A.green), p[0], 2.8, p[1]); }); tube(g, [V(46.6, 3.2, -5.4), V(46.0, 4.4, -5.2), V(HPX + 2.0, 5.2, HPZ - 1.0)], 0.07, M.copper, 20);
    })();
    hipDots = swarm(G.cast, 60, basic(0.4, 0.75, 1.5, 0.9)); hipInfo = info(60, function () { return { a: rr(0, PI * 2), k: rnd(), sp: rr(0.4, 0.8), l: Math.floor(rr(0, 3)) }; });

    /* ======================================================================
       PRINT: powder tower and laser printer
       ====================================================================== */
    var TWX = 30.4, TWZ = -4.0, bar = new THREE.Group();
    (function () {
      var g = G.print; cut(g, TWX, TWZ, [[1.75, 3.6], [1.9, 3.6], [1.9, 10.2], [1.75, 10.2]], A.inox, M.dark); cut(g, TWX, TWZ, [[0.3, 1.6], [0.42, 1.5], [1.9, 3.6], [1.75, 3.6]], A.inox, M.dark); cut(g, TWX, TWZ, [[0.75, 10.2], [2.1, 10.2], [2.1, 10.45], [0.75, 10.45]], A.inox, M.dark); cut(g, TWX, TWZ, [[0.75, 10.45], [0.88, 10.45], [0.88, 12.8], [0.75, 12.8]], A.inox, M.dark);
      put(g, bar, TWX, 0, TWZ); put(bar, cylM(0.42, 0.42, 3.4, A.ti, 26), 0, 12.0, 0); put(bar, cylM(0.42, 0.06, 0.8, hot(1.9, 0xffae50), 26), 0, 9.9, 0); [0, 1, 2].forEach(function (i) { hoop(g, TWX, 10.15 - i * 0.24, TWZ, 0.62 - i * 0.15, 0.06, M.copper); });
      cut(g, TWX, TWZ, [[0.24, 8.9], [0.9, 8.9], [0.9, 9.2], [0.42, 9.2]], M.dark); pipe(g, V(TWX + 0.9, 9.05, TWZ - 0.2), V(TWX + 2.9, 9.05, TWZ - 0.8), 0.13, M.blue); [[33.6, -6.0], [34.7, -6.0]].forEach(function (p) { put(g, cylM(0.44, 0.44, 4.4, A.navy, 22), p[0], 2.2, p[1]); put(g, mesh(new THREE.SphereGeometry(0.44, 20, 8, 0, PI * 2, 0, PI / 2), A.navy), p[0], 4.4, p[1]); }); pipe(g, V(TWX + 2.9, 9.05, TWZ - 0.8), V(33.6, 4.8, -6.0), 0.13, M.blue);
      legs(g, TWX, TWZ, 2.1, 10.2, M.frame, 0.22); hoop(g, TWX, 6.6, TWZ, 2.2, 0.06, M.yellow); hoop(g, TWX, 7.4, TWZ, 2.2, 0.05, M.yellow);
      put(g, cylM(0.5, 0.5, 1.1, A.inox, 26), TWX, 0.65, TWZ); put(g, cylM(0.42, 0.42, 0.05, A.sponge, 24), TWX, 1.22, TWZ);
      // cans of powder and a little heap to look at
      [[27.4, 3.0], [28.6, 3.0], [28.0, 4.2]].forEach(function (p) { put(g, cylM(0.46, 0.46, 1.1, A.inox, 24), p[0], 0.55, p[1]); put(g, cylM(0.48, 0.48, 0.14, A.navy, 24), p[0], 1.14, p[1]); }); layer(g, 30.0, 32.4, 0, 0.12, 2.6, 4.4, M.dark); pile(g, 31.2, 3.5, 0.85, 0.7, A.sponge, 1.1);
    })();
    var twD = swarm(G.print, 90, A.ti), twH = swarm(G.print, 40, basic(3.0, 1.7, 0.6)), twJ = swarm(G.print, 30, basic(0.6, 0.85, 1.5, 0.7)), twInfo = info(90, function () { return { a: rr(PI * 0.5, PI * 1.5), k: rnd(), sp: rr(0.35, 0.6), r: rr(0.2, 1.5), s: rr(0.035, 0.07) }; }), twGlow = put(G.print, sprite('#ffc070', 2.8, 0.9), TWX, 9.5, TWZ + 0.4);
    var PRX = 41.6, PRZ = -3.6, PB = 3.7, PD = 1.9, partG = new THREE.Group(), recoat = new THREE.Group(), partL = [], LASM = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending }); LASM.color.setRGB(2.4, 0.4, 0.25);
    (function () {
      var g = G.print, z0 = PRZ - 1.9, z1 = PRZ + 1.7, W = 4.6;
      layer(g, PRX - W, PRX + W, 0.2, PB - PD, z0, z1, A.white); layer(g, PRX - W, PRX + W, PB - PD, 8.0, z0 - 0.15, z0, A.white); layer(g, PRX - W, PRX - W + 0.3, PB - PD, 8.0, z0, z1, A.white); layer(g, PRX + W - 1.5, PRX + W, PB - PD, 8.0, z0, z1, A.white); layer(g, PRX - W, PRX + W, 7.0, 8.2, z0 - 0.15, z1, A.white); layer(g, PRX - W + 0.3, PRX + W - 1.5, PB - PD, 7.0, z0 + 0.01, z0 + 0.05, std(0x2b323c, 0.8, 0.1)); layer(g, PRX - W - 0.02, PRX + W + 0.02, 7.7, 7.9, z1 - 0.02, z1 + 0.02, A.violet);
      put(g, boxM(0.9, 1.3, 0.08, std(0x18212c, 0.25, 0.2)), PRX + W - 0.75, 5.0, z1 + 0.02); put(g, boxM(0.7, 0.5, 0.02, hot(0.9, 0x58a8e8)), PRX + W - 0.75, 5.25, z1 + 0.07); put(g, boxM(0.18, 0.18, 0.05, hot(1.4, 0x40e070)), PRX + W - 0.75, 4.1, z1 + 0.05); put(g, boxM(1.0, 0.5, 1.0, M.dark), PRX - 0.8, 6.85, PRZ);
      // section of the table: supply, build chamber with powder, overflow
      layer(g, PRX - W + 0.3, PRX - 2.4, PB - PD, PB - 0.1, PRZ - 1.5, z1 - 0.1, A.sponge); layer(g, PRX - 2.4, PRX - 2.25, PB - PD, PB, PRZ - 1.5, z1, M.dark); layer(g, PRX + 0.65, PRX + 0.8, PB - PD, PB, PRZ - 1.5, z1, M.dark); layer(g, PRX - 2.25, PRX + 0.65, PB - PD, PB - 0.04, PRZ - 1.5, PRZ - 0.2, A.sponge); layer(g, PRX + 0.8, PRX + W - 1.5, PB - PD, PB - 0.5, PRZ - 1.5, z1 - 0.1, A.sponge);
      put(g, recoat, 0, PB + 0.14, PRZ - 0.2); put(recoat, boxM(0.24, 0.5, 2.8, A.gold), 0, 0.1, 0);
      // the part: four legs that grow together to a ring, printed layer by layer
      put(g, partG, PRX - 0.8, PB, PRZ + 0.75); put(partG, boxM(2.7, 0.14, 1.7, M.steel), 0, -0.08, 0); put(partG, cylM(0.16, 0.16, 1.6, M.steel, 14), 0, -0.9, 0);
      for (var i = 0; i < 26; i++) { var f = i / 25, L = new THREE.Group(); put(partG, L, 0, i * 0.062 + 0.03, 0); if (f < 0.72) [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { var q = 1 - Math.pow(f / 0.72, 1.5) * 0.68; put(L, boxM(0.26, 0.064, 0.22, A.ti), c[0] * 1.0 * q, 0, c[1] * 0.55 * q); }); else { var r = mesh(new THREE.TorusGeometry(0.42, 0.13, 6, 26), A.ti); r.rotation.x = PI / 2; r.scale.z = 0.3; L.add(r); } partL.push(L); }
    })();
    var laser = mesh(UNIT_CYL, LASM, true); G.print.add(laser); var lasGlow = put(G.print, sprite('#ffd0a0', 1.8, 1.0), PRX, PB, PRZ), lasSp = sparks(G.print, 24, { origin: V(PRX, PB, PRZ), dir: V(0, 1, 0.2), spread: 0.7, speed: 2.6, life: 0.5, size: 0.16 });

    /* ---------- finished parts, whatever the way ---------- */
    var fan = new THREE.Group();
    (function () {
      var g = G.both; put(g, boxM(3.6, 0.5, 2.0, M.dark), 45.9, 0.25, 4.6); put(g, boxM(3.7, 0.1, 2.1, A.navy), 45.9, 0.54, 4.6); put(g, fan, 45.0, 1.95, 4.5); beam(g, V(45.0, 0.55, 4.2), V(45.0, 1.9, 4.2), 0.24, M.dark);
      var hub = mesh(new THREE.ConeGeometry(0.36, 0.7, 26), A.inox); hub.rotation.x = PI / 2; put(fan, hub, 0, 0, 0.35); var d = cylM(0.42, 0.42, 0.4, A.ti, 30); d.rotation.x = PI / 2; fan.add(d); for (var i = 0; i < 18; i++) { var b = new THREE.Group(); b.rotation.z = i / 18 * PI * 2; var q = boxM(0.3, 0.95, 0.04, A.ti); put(b, q, 0, 0.85, 0); q.rotation.y = 0.7; fan.add(b); } var rim = mesh(new THREE.TorusGeometry(1.36, 0.05, 8, 50), A.navy); fan.add(rim);
      // hip joint
      var h = new THREE.Group(); put(g, h, 47.0, 0.6, 4.6); put(h, cylM(0.13, 0.05, 1.2, A.ti, 16), 0, 0.65, 0).scale.x = 1.5; var n = cylM(0.09, 0.11, 0.55, A.ti, 14); put(h, n, -0.2, 1.38, 0); n.rotation.z = 0.8; put(h, mesh(new THREE.SphereGeometry(0.22, 22, 16), A.zir), -0.42, 1.6, 0); put(h, cylM(0.3, 0.34, 0.1, M.dark, 22), 0, 0.03, 0);
    })();
    var lightL = new THREE.PointLight(0xff8a3a, 0, 16, 2), lightR = new THREE.PointLight(0xffb070, 0, 15, 2); G.both.add(lightL); G.both.add(lightR);

    /* ======================================================================
       one cycle of 40 s, worked out from the time alone
       ====================================================================== */
    function done() { for (var i = 0; i < arguments.length; i++) arguments[i].instanceMatrix.needsUpdate = true; }
    function updateSand(time, t) {
      var i, p, f, s, q;
      // dredge: swings along the foot of the dune, cutter turns, sand slides down
      var sw = Math.sin(time * 0.35); dredge.position.x = -43.8 + sw * 1.6; dredge.position.y = 0.2 + 0.03 * Math.sin(time * 1.3); 
      hoseAt(0, dredge.position.x, tV2);
      for (i = 1; i <= HOSE; i++) { hoseAt(i / HOSE, dredge.position.x, tV); f = hose[i - 1]; f.position.addVectors(tV, tV2).multiplyScalar(0.5); f.scale.y = tV.distanceTo(tV2) * 1.12; f.quaternion.setFromUnitVectors(UP, aV.subVectors(tV, tV2).normalize()); tV2.copy(tV); }
      for (i = 0; i < 2; i++) { hoseAt(0.42 + 0.3 * i, dredge.position.x, tV); floats[i].position.set(tV.x, 0.3, tV.z); }
      dredgeArm.rotation.x = -0.1 + 0.05 * Math.sin(time * 0.8); cutter.rotation.z = -time * 3;
      for (i = 0; i < 60; i++) { p = slInfo[i]; f = frac(time * p.sp + p.k); q = f * f; var x = dredge.position.x + p.x, y = lerp(2.6 - 0.35 * Math.abs(p.x), 0.5, q), z = DZ + 0.12 + 1.3 * q; dot(slide, i, x, y, z, i % 3 ? p.s : 0.0001); if (i < 40) dot(slide2, i, x + 0.13, y + 0.05, z, p.s); }
      done(slide, slide2);
      // spirals: grains ride down the turns, dark ones inside, light ones outside
      for (i = 0; i < 72; i++) { p = spInfo[i]; f = frac(time * p.sp + p.k); var a = f * TURNS * PI * 2, y0 = SPH + 0.42 - f * (SPH - 1.0); q = Math.min(1, f * 3); s = lerp(0.5, 0.72, q) + p.o; dot(spG, i, SPX[p.c] + Math.cos(a) * s, y0 + 0.12, SPZ + Math.sin(a) * s, 0.055); a += 1.7; s = lerp(0.5, 0.3, q) + p.o; dot(spI, i, SPX[p.c] + Math.cos(a) * s, y0 + 0.03, SPZ + Math.sin(a) * s, 0.06); }
      done(spG, spI);
      // magnetic roll: ilmenite clings on for longer than half a turn, rutile and zircon fly off
      magRoll.rotation.z = -time * 1.6;
      for (i = 0; i < 40; i++) {
        p = magInfo[i]; f = frac(time * 0.42 + p.k); var R = 0.88, an, px, py;
        if (f < 0.12) { px = MGX; py = MGY + 1.3 - f / 0.12 * 0.42; } else if (f < 0.72) { an = PI / 2 - (f - 0.12) / 0.6 * 3.7; px = MGX + Math.cos(an) * R; py = MGY + Math.sin(an) * R; } else { q = (f - 0.72) / 0.28; an = PI / 2 - 3.7; px = MGX + Math.cos(an) * R - 0.6 * q; py = MGY + Math.sin(an) * R - q * q * 1.5; }
        dot(magI, i, px, py, MGZ + p.z, p.s);
        if (i < 34) { f = frac(time * 0.5 + p.k * 1.7); if (f < 0.15) { px = MGX + 0.1; py = MGY + 1.3 - f / 0.15 * 0.42; } else if (f < 0.4) { an = PI / 2 - (f - 0.15) / 0.25 * 1.2; px = MGX + Math.cos(an) * R; py = MGY + Math.sin(an) * R; } else { q = (f - 0.4) / 0.6; px = MGX + Math.cos(PI / 2 - 1.2) * R + q * 0.9; py = MGY + Math.sin(PI / 2 - 1.2) * R - q * q * 2.6; } dot(magR, i, px, py, MGZ + p.z * 0.9, p.s); }
      }
      done(magI, magR);
      // slag furnace: grains fall on the bath, gas bubbles rise, two taps in turn
      for (i = 0; i < 44; i++) { p = sfInfo[i]; f = frac(time * p.sp + p.k); dot(sfFeed, i, SFX + p.s * 1.6 + p.d, 6.0 - f * 2.75, SFZ - 0.25 + p.d, p.r); if (i < 40) dot(sfBub, i, SFX + p.x, 2.0 + f * 1.3, SFZ + 0.06, p.r * 0.75 * (0.5 + f)); }
      done(sfFeed, sfBub);
      setGlow(arcGlow, 0.65 + 0.4 * flick(time, 2)); elec.position.y = 7.55 + 0.05 * Math.sin(time * 0.9); sfSmoke.level = 1;
      var st = t > 5 && t < 15, it = t > 21 && t < 28; setStream(sfSlag, aV.set(SFX + 3.75, 3.0, SFZ + 0.95), bV.set(SFX + 3.8, 0.5 + 0.7 * clamp01((t - 5) / 10), SFZ + 1.6), st); setStream(sfIron, aV.set(SFX - 3.65, 1.6, SFZ + 0.95), bV.set(SFX - 3.7, 0.4 + 0.5 * clamp01((t - 21) / 7), SFZ + 1.6), it);
      f = clamp01((t - 5) / 10); sfSlagPot.position.y = 0.3 + 0.86 * f; sfSlagPot.scale.x = sfSlagPot.scale.z = 0.82 + 0.2 * f; sfSlagPot.visible = f > 0.03; f = clamp01((t - 21) / 7); sfIronPot.position.y = 0.2 + 0.68 * f; sfIronPot.scale.x = sfIronPot.scale.z = 0.82 + 0.2 * f; sfIronPot.visible = f > 0.03;
      // chlorinator
      for (i = 0; i < 90; i++) {
        p = clInfo[i]; dot(clG, i, CLX + p.x + 0.06 * Math.sin(time * 3 + p.w), 2.65 + p.y * 2.9 + p.a * Math.abs(Math.sin(time * p.sp * 3 + p.w)), CLZ + 0.05 + (i % 5) * 0.02, p.s);
        if (i < 46) { f = frac(time * 0.5 * p.sp + p.k); dot(clB, i, CLX + p.x * 0.9, 2.55 + f * 3.1, CLZ + 0.12, (0.06 + 0.12 * f) * (1 - 0.4 * f)); }
        if (i < 40) { f = frac(time * 0.45 * p.sp + p.k); q = f < 0.75 ? 0.9 : 1.2; dot(clV, i, CLX + p.x * q, 5.8 + f * 3.9, CLZ + 0.1, 0.07 * Math.sin(f * PI) + 0.01); }
        if (i < 12) { f = frac(time * 0.35 + p.k); dot(clF, i, CLX + 3.6 + 0.12 * Math.sin(i * 3), 5.6 - f * f * 4.6, CLZ - 0.4, f > 0.02 ? 0.12 : 0.0001); }
      }
      done(clG, clB, clV, clF); setGlow(clGlow, 0.8 + 0.2 * flick(time * 0.5, 3));
      // Kroll reactor: sponge grows, salt collects below and is drawn off three times
      var grow = clamp01(t / 35), w = frac(t / 13.333), salt = 1.25 + 1.5 * (w < 0.78 ? w / 0.78 : 1 - (w - 0.78) / 0.22), surf = 4.75 - 0.35 * grow, feed = t < 36;
      kSalt.position.y = K0 + 0.04; kSalt.scale.y = salt - K0 - 0.04; kMg.position.y = salt; kMg.scale.y = surf - salt; kSponge.set(0.06 + 0.9 * grow, true);
      for (i = 0; i < 40; i++) { p = kInfo[i]; f = frac(time * p.sp + p.k); if (i < 14) dot(kDrops, i, KX + p.x * 0.08, 6.4 - f * f * (6.4 - surf), KZ + 0.1, feed ? 0.075 : 0.0001); dot(kSaltD, i, KX + p.x, lerp(surf - 0.1, salt, f), KZ + 0.16, p.s * Math.sin(f * PI) + 0.004); }
      done(kDrops, kSaltD); kGlow.position.y = surf; setGlow(kGlow, feed ? 0.75 + 0.3 * flick(time, 4) : 0.2); setGlow(kTapGlow, w > 0.78 ? 0.9 : 0);
      // distillation: vapour leaves the hot pot and freezes in the cold one
      for (i = 0; i < 34; i++) { p = dInfo[i]; f = frac(time * 0.13 + p.k); dPath.getPoint(f, tV); aV.copy(tV); dot(dVap, i, aV.x + p.a * (f < 0.2 || f > 0.8 ? 2.2 : 0.5), aV.y, aV.z, p.s); } done(dVap);
      // magnesium cell: chlorine on graphite, magnesium on steel
      for (i = 0; i < 50; i++) { p = eInfo[i]; f = frac(time * p.sp + p.k); var x0 = EX0 + 0.75 + p.c * 0.78; dot(eCl, i, x0 + 0.28 + 0.04 * Math.sin(time * 5 + i), 0.85 + f * 1.2, EZ1 - 0.02 + 0.03, p.s * (0.6 + 0.6 * f)); if (i < 40) { f = frac(time * p.sp * 0.7 + p.k * 1.3); dot(eMg, i, x0 + 0.68, 0.85 + f * 1.2, EZ1 + 0.01, p.s); } } done(eCl, eMg);
      // pigment
      for (i = 0; i < 20; i++) { p = clInfo[i]; f = frac(time * 0.8 + p.k); dot(piFall, i, -17.8 + p.x * 0.12, 1.1 - f * 0.45, 4.9 + 0.1, 0.05); } done(piFall); setGlow(piGlow, 0.7 + 0.3 * flick(time, 6));
      // press: fill, squeeze, push out
      w = frac(t / 5) * 5; pressLoose.set(w < 2.7 ? 0.05 + 1.0 * clamp01(w / 1.5) : 0); pressBlock.visible = w >= 2.7 && w < 4.7; q = Math.min(seg(w, 1.8, 2.9), 1 - seg(w, 3.4, 4.4)); ram.position.y = lerp(5.4, 2.82, q);
      lightL.position.set(SFX, 4.6, 0.6); lightL.intensity = 0.8 + 0.5 * flick(time, 3);
    }
    function updateScrap(time, t) {
      var i, p, f, q; washD.rotation.x = time * 0.9; washSteam.level = 1; f = frac(time * 0.4); paddle.position.z = -4.1 + 0.9 * Math.min(seg(f, 0, 0.12), 1 - seg(f, 0.18, 0.4));
      beams.forEach(function (b, k) { var r = k === 3 ? 0.65 : 1.2, tx = b.x + Math.sin(time * 2.3 + k) * r, tz = HBZ + Math.sin(time * 3.9 + k * 2) * 0.8, y = k === 3 ? HY - 0.18 : HY + 0.03; between(b.m, aV.set(tx, y, tz), bV.set(b.x, 9.7, HBZ)); b.g.position.set(tx, y + 0.1, tz + 0.1); setGlow(b.g, 0.75 + 0.3 * flick(time, k * 3 + 1)); });
      for (i = 0; i < 16; i++) { p = chInfo[i]; f = frac(time * 0.28 + p.k); if (f < 0.6) { q = f / 0.6; dot(chChips, i, -24.2 + q * 2.0, 5.3 - q * 0.68, HBZ + 0.2 + p.z, 1); } else { q = (f - 0.6) / 0.4; dot(chChips, i, -22.2 + q * 1.2, 4.6 - q * q * 0.55, HBZ + 0.2 + p.z, 1 - q * q); } } done(chChips);
      for (i = 0; i < 9; i++) { p = chInfo[i]; if (i < 6) dot(chHeavy, i, -20.6 + i * 0.62 + 0.3 * p.x, HY - 0.34, HBZ + 1.2, 0.085); else { f = frac(time * 0.12 + p.k); dot(chHeavy, i, -21.0 + f * 2.4, HY - 0.06 - 0.28 * Math.min(1, f * 1.6), HBZ + 1.2, f > 0.02 && f < 0.98 ? 0.085 : 0.0001); } if (i < 6) { f = frac(time * 0.07 + p.k); dot(chNit, i, -21.2 + f * 6.6, HY - 0.14 + 0.05 * Math.sin(f * 20 + i), HBZ + 1.2, Math.max(0.0001, 0.11 * (1 - f * 1.15))); } } done(chHeavy, chNit);
      setStream(chFall, aV.set(-13.7, HY - 0.02, HBZ + 0.3), bV.set(-12.5, HY - 0.2, HBZ + 0.3), true); f = clamp01(t / 38); q = lerp(2.3, 0.32, f); chIngot.scale.y = 2.75 - q; chIngot.position.y = (2.75 + q) / 2; setGlow(chGlow, 0.7 + 0.2 * flick(time * 0.6, 2));
      lightL.position.set(-17, 6.5, 0.5); lightL.intensity = 1.2 + 0.4 * flick(time, 3);
    }
    var ELPATH = [[3, ELX, 0.36, ELZ], [5.5, ELX, 7.3, ELZ], [8, ELX + 0.6, 7.3, 3.6], [12, V2X, 7.3, 3.6], [14, V2X, 7.3, V2Z], [18, V2X, 0.7, V2Z], [19, V2X, 0.7, V2Z], [22, V2X, 7.3, V2Z], [26, ELX, 7.3, 2.0], [38.5, ELX, 7.3, ELZ], [39.6, ELX, 0.36, ELZ]];
    function updateMelt(time, t) {
      var i, p, f, q, n;
      // the next electrode is welded block by block, then the crane takes it to the second furnace
      var cp = track(ELPATH, t, bV), carry = t < 19 && t > 2.9; n = t < 19 ? 5 : Math.min(5, 1 + Math.floor((t - 20) / 3.6));
      elCarry.visible = carry || t <= 2.9 || t > 20; if (carry) elCarry.position.copy(cp); else elCarry.position.set(ELX, 0.36, ELZ);
      for (i = 0; i < elCarry.children.length; i++) { q = i === 0 ? 0 : i === 9 ? 4 : Math.ceil(i / 2); elCarry.children[i].visible = q < n && (i !== 9 || n === 5 && (t > 37 || t < 20)); }
      setCrane(crane, cp.x, cp.y + 5.8, cp.z);
      q = (t - 20) / 3.6; var seam = Math.floor(q), on = t > 23.8 && seam >= 1 && seam < 5; torch.visible = true; torch.position.set(ELX + 1.36, on ? 0.36 + seam : 4.4, ELZ + 0.3); torch.rotation.y = -0.2; setGlow(torchGlow, on ? 0.6 + 0.5 * flick(time * 1.4, 3) : 0);
      // vacuum arc furnace
      f = clamp01(t / 36.5); var y = lerp(1.85, 4.4, f), pow = t < 37.5 ? 1 : 1 - seg(t, 37.5, 38.5), top = lerp(8.4, 6.0, f), tip = y + 0.55, k;
      vIngot.position.y = 0.7; vIngot.scale.y = y - 0.7; vPool.position.y = y + 0.004; vElec.position.y = top; k = top - tip; vBody.scale.y = k; vBody.position.y = -k / 2; vTip.position.y = -k - 0.05; vSeams.forEach(function (s, j) { s.visible = (j + 1) * 0.95 < k - 0.1; });
      vArc.position.y = y + 0.25; setGlow(vArc, pow * (0.65 + 0.45 * flick(time * 1.3, 2)));
      vArcs.forEach(function (m, j) { var a = Math.sin(time * (7 + j * 2.3) + j * 2) * 0.5, b = a + 0.14 * Math.sin(time * 17 + j); m.visible = pow > 0.5; between(m, aV.set(VX + a, tip - 0.1, VZ + 0.14), tV2.set(VX + b, y, VZ + 0.16)); m.scale.x = m.scale.z = 0.022; });
      for (i = 0; i < 8; i++) { q = frac(time * 1.1 + i / 8); dot(vDrops, i, VX - 0.5 + (i * 0.37) % 1.0, tip - 0.12 - q * q * 0.45, VZ + 0.18, pow > 0.5 ? 0.05 : 0.0001); }
      for (i = 0; i < 26; i++) { p = vInfo[i]; q = frac(time * p.sp + p.k); dot(vCool, i, VX + p.s * 1.24, 0.6 + q * 4.5, VZ + 0.06, p.r); } done(vDrops, vCool);
      lightR.position.set(VX, y + 1.2, 1.4); lightR.intensity = pow * (1.0 + 0.6 * flick(time * 1.3, 2));
    }
    function updateForge(time) {
      var h = frac(time / 2.6), n = Math.floor(time / 2.6), c = frac(time / 26) * 26, inn = c > 2.6 && c < 20.8, dn = inn ? Math.min(seg(h, 0.2, 0.5), 1 - seg(h, 0.62, 0.86)) : 0, i, p, f;
      forgeRam.position.y = lerp(5.4, 3.02 - 0.04, dn); bBox.scale.set(1 + 0.05 * dn, 1 - 0.12 * dn, 1 + 0.05 * dn); billet.rotation.x = (n + seg(h, 0.88, 1.0)) * PI / 2;
      manip.position.x = track1([[0, -3.0], [2.2, 0], [21, 0], [23.4, -3.0]], c); f = c < 2 ? 1 : c < 21 ? 1 - (c - 2) / 19 : c > 24 ? 1 : 0; BILLET.emissiveIntensity = 0.55 + 1.25 * f; setGlow(forgeGlow, 0.3 + 0.6 * f); forgeGlow.position.x = FPX + manip.position.x; scale.level = dn > 0.7 ? 1 : 0;
      // milling
      var q = frac(time / 40), xh = MLX - 3.5 + 6.9 * q, w = MLX + 3.2 - xh, zz = MLZ + Math.sin(time * 1.5) * 0.85; gantry.position.x = xh; spindle.position.z = zz; spindle.userData.tool.rotation.y = time * 14; millBlock.visible = w > 0.06; millBlock.scale.x = Math.max(0.01, Math.min(6.4, w)); millBlock.position.x = MLX + 3.2 - millBlock.scale.x / 2;
      for (i = 0; i < 30; i++) { p = mcInfo[i]; f = frac(time * p.sp + p.k); if (i < 26) dot(millChips, i, xh + 0.1 + Math.sin(p.a) * p.v * f * 0.7, 1.75 + p.v * f * 1.1 - 3.4 * f * f, zz + Math.cos(p.a) * p.v * f, 1); dot(millCool, i, xh + 0.1 + Math.sin(p.a * 2) * 0.3 * f, 2.5 - f * 0.9, zz + 0.12 + Math.cos(p.a) * 0.4 * f, 0.035); } done(millChips, millCool);
    }
    function updateCast(time, t) {
      var i, p, f, melt = t < 18.6 ? seg(t, 0, 5) : t > 34 ? seg(t, 34, 40) * 0.2 : 0, tl = track1([[14.4, 0], [16.2, -1.25], [18.8, -1.32], [21, 0]], t), pour = t > 16 && t < 18.7;
      tiltC.rotation.z = tl; skullTop.visible = melt > 0.03; skullTop.scale.set(1, (t < 15 ? 0.95 + 0.06 * Math.sin(time * 7) : 0.5) * Math.max(0.2, melt), 1); setGlow(skullGlow, melt * (0.75 + 0.2 * flick(time, 3)));
      setStream(castPour, aV.set(CCX + 0.9 * Math.cos(tl) - 0.75 * Math.sin(tl), CCY + 0.9 * Math.sin(tl) + 0.75 * Math.cos(tl), CCZ + 0.1), bV.set(MOX - 0.1, 3.05, CCZ + 0.1), pour); f = t < 16.2 ? 0 : t < 18.8 ? (t - 16.2) / 2.6 : Math.max(0, 1 - (t - 18.8) / 16); MOLDHOT.emissiveIntensity = 2.2 * f; moldTop.visible = f > 0.02; setGlow(moldGlow, 0.7 * f); table.rotation.y = 16 * seg(t, 13, 29);
      for (i = 0; i < 60; i++) { p = hipInfo[i]; f = frac(time * p.sp + p.k); var r = lerp(0.88, 0.5, f); dot(hipDots, i, HPX + Math.cos(p.a) * r, 1.8 + p.l * 1.25 + Math.sin(p.a) * r * 0.45, HPZ + 0.16, 0.045 * Math.sin(f * PI) + 0.003); } done(hipDots); hipHot.emissiveIntensity = 0.95 + 0.12 * Math.sin(time * 0.8);
    }
    function updatePrint(time, t) {
      var i, p, f, y, r; bar.rotation.y = time * 0.7;
      for (i = 0; i < 90; i++) { p = twInfo[i]; f = frac(time * p.sp + p.k); y = 9.3 - f * 7.9; r = Math.min(p.r, 0.12 + (9.3 - y) * 0.42); if (y < 3.7) r = Math.min(r, 0.28 + (y - 1.5) * 0.62); dot(twD, i, TWX + Math.sin(p.a) * r, y, TWZ + Math.cos(p.a) * r, f > 0.16 ? p.s : 0.0001); if (i < 40) { f = frac(time * p.sp * 3 + p.k); y = 9.45 - f * 1.5; dot(twH, i, TWX + Math.sin(p.a) * f * 0.6 * p.r, y, TWZ + 0.05 + Math.cos(p.a) * 0.1, 0.06 * (1 - 0.5 * f)); } if (i < 30) { f = frac(time * 2.2 + p.k); dot(twJ, i, TWX + (i % 2 ? 1 : -1) * (0.6 - 0.55 * f), 8.95 - f * 0.6, TWZ + 0.08, 0.04); } } done(twD, twH, twJ); setGlow(twGlow, 0.7 + 0.3 * flick(time, 5));
      var n = Math.min(26, 1 + Math.floor(t / 38 * 26)), w = frac(time / 2.6), on = w > 0.34; partL.forEach(function (L, k) { L.visible = k < n; }); partG.position.y = PB - n * 0.062; recoat.position.x = lerp(PRX - 4.0, PRX + 2.7, w < 0.3 ? ss(w / 0.3) : 1 - seg(w, 0.86, 1.0));
      f = (n - 1) / 25; var q = f < 0.72 ? 1 - Math.pow(f / 0.72, 1.5) * 0.68 : 0.42, c = Math.floor(time * 3) % 4, lx = PRX - 0.8 + (c % 2 ? 1 : -1) * q + 0.1 * Math.sin(time * 31), lz = PRZ + 0.75 + (c > 1 ? 1 : -1) * 0.55 * q + 0.08 * Math.sin(time * 23); between(laser, aV.set(PRX - 0.8, 6.6, PRZ), bV.set(lx, PB, lz)); laser.scale.x = laser.scale.z = 0.03; laser.visible = on; lasGlow.position.set(lx, PB + 0.05, lz + 0.1); setGlow(lasGlow, on ? 0.8 + 0.3 * flick(time, 7) : 0); lasSp.origin.set(lx, PB, lz); lasSp.level = on ? 1 : 0;
    }
    function update(time) {
      var t = time - Math.floor(time / CYCLE) * CYCLE;
      [SLAGTOP, BEDTOP, TITOP, kMg.userData.top.material].forEach(function (m, k) { m.emissiveMap.offset.x = Math.sin(time * 0.25 + k) * 0.08 + time * 0.012; });
      if (opt.route === 'ore') updateSand(time, t); else updateScrap(time, t);
      updateMelt(time, t);
      if (opt.cast === 'forge') updateForge(time); else if (opt.cast === 'cast') updateCast(time, t); else updatePrint(time, t);
      fan.rotation.z = -time * 0.6;
    }

    /* ---------- names, labels and pop-ups ---------- */
    var TAGS = {
      t_dune:   { box: [[-49.6, 0, -10.0], [-41.6, 5.0, -5.2]], name: 'Black sand', label: 'Waves and wind have sorted this ore', pop: 'ti-ore', only: 'ore' },
      t_dredge: { box: [[-46.6, 0, -2.0], [-40.6, 3.4, 5.4]], name: 'Dredge', label: 'Digs the sand from under water', pop: 'ti-mining', only: 'ore' },
      t_spiral: { box: [[-38.2, 0.4, -8.0], [-31.4, 8.4, -5.6]], name: 'Spirals', label: 'Heavy grains stay inside, light ones swing out', pop: 'ti-spirals', only: 'ore' },
      t_magnet: { box: [[-37.6, 0, -0.4], [-31.2, 4.4, 5.2]], name: 'Magnet', label: 'Holds the ilmenite, lets rutile and zircon fall', pop: 'ti-spirals', only: 'ore' },
      t_slag:   { box: [[-30.6, 0.4, -6.4], [-23.6, 11.4, -2.6]], name: 'Slag furnace', label: 'Carbon takes the iron out of ilmenite', pop: 'ti-slag', only: 'ore' },
      t_waste:  { box: [[-31.6, 0, 2.2], [-24.6, 1.2, 6.6]], name: 'Waste basin', label: 'Iron mud, made harmless with lime', pop: 'ti-waste', only: 'ore', by: 1 },
      t_chlor:  { box: [[-22.6, 0.6, -4.6], [-18.6, 11.0, -1.8]], name: 'Chlorinator', label: 'Rock turns into a vapour', pop: 'ti-chlor', only: 'ore' },
      t_column: { box: [[-13.4, 0, -12.0], [-6.0, 14.0, -9.6]], name: 'Distillation', label: 'Boils the liquid until it is clear as water', pop: 'ti-purify', only: 'ore' },
      t_kroll:  { box: [[-13.8, 0.2, -4.2], [-8.8, 7.4, -1.4]], name: 'Kroll reactor', label: 'Magnesium sets the titanium free', pop: 'ti-kroll', only: 'ore' },
      t_dist:   { box: [[-8.4, 0.2, -4.4], [-2.2, 7.8, -1.6]], name: 'Vacuum distillation', label: 'Drives salt and magnesium out of the sponge', pop: 'ti-dist', only: 'ore' },
      t_mg:     { box: [[-13.9, 0, 3.0], [-4.4, 3.6, 5.8]], name: 'Magnesium cell', label: 'Splits the salt and starts the loop again', pop: 'ti-mg', only: 'ore' },
      t_pigment:{ box: [[-22.2, 0, 3.8], [-14.3, 3.8, 6.2]], name: 'White pigment', label: 'Where most of the titanium goes', pop: 'ti-pigment', only: 'ore', by: 1 },
      t_scrap:  { box: [[-49.4, 0, -11.6], [-41.4, 3.4, -1.6]], name: 'Titanium scrap', label: 'Chips from the workshops, sorted by alloy', pop: 'ti-scrap', only: 'scrap' },
      t_wash:   { box: [[-39.6, 0.4, -5.4], [-33.8, 4.2, -0.4]], name: 'Washing drum', label: 'Oil has to go before melting', pop: 'ti-scrap', only: 'scrap' },
      t_xray:   { box: [[-32.2, 1.2, -4.4], [-28.0, 4.2, -0.4]], name: 'X-ray sorting', label: 'Finds splinters of cutting tools', pop: 'ti-scrap', only: 'scrap' },
      t_hearth: { box: [[-23.8, 0.3, -5.8], [-9.2, 12.4, -1.5]], name: 'Cold hearth furnace', label: 'A shallow river of titanium', pop: 'ti-hearth', only: 'scrap' },
      t_press:  { box: [[5.4, 0, -4.6], [11.0, 9.2, 2.4]], name: 'Press', label: 'Squeezes sponge into blocks', pop: 'ti-electrode', only: 'ore' },
      t_round:  { box: [[6.8, 0, -4.8], [11.6, 3.2, -1.4]], name: 'Ingots', label: 'From the cold hearth, melted once more', pop: 'ti-hearth', only: 'scrap' },
      t_elec:   { box: [[11.9, 0, -3.6], [14.6, 6.2, -1.6]], name: 'Electrode', label: 'Blocks welded to a long rod', pop: 'ti-electrode' },
      t_var:    { box: [[16.2, 0.2, -4.4], [19.9, 13.0, -1.0]], name: 'Vacuum arc furnace', label: 'The rod melts itself', pop: 'ti-var' },
      t_press2: { box: [[30.6, 0, -5.4], [36.2, 10.8, -1.4]], name: 'Forging press', label: 'Kneads the coarse grains fine', pop: 'ti-forge', cast: 'forge' },
      t_mill:   { box: [[37.8, 0, -5.8], [46.6, 5.4, -1.6]], name: 'Milling', label: 'Most of the block becomes chips', pop: 'ti-forge', cast: 'forge' },
      t_chips:  { box: [[38.1, 0, 1.3], [41.1, 2.2, 3.4]], name: 'Chips', label: 'Back to the furnace, if they are clean', pop: 'ti-scrap', cast: 'forge', by: 1 },
      t_cast:   { box: [[26.8, 0.3, -5.8], [35.6, 10.0, -1.7]], name: 'Vacuum casting', label: 'Melted in a cold copper cup, poured at once', pop: 'ti-cast', cast: 'cast' },
      t_shell:  { box: [[36.6, 0, 2.4], [41.0, 2.7, 4.4]], name: 'Ceramic moulds', label: 'Made around a pattern of wax', pop: 'ti-cast', cast: 'cast' },
      t_hip:    { box: [[41.0, 0.2, -5.6], [46.0, 8.4, -1.7]], name: 'Hot press', label: 'Argon squeezes hidden pores shut', pop: 'ti-cast', cast: 'cast' },
      t_powder: { box: [[28.2, 0, -5.9], [32.6, 13.4, -2.0]], name: 'Powder tower', label: 'Drops freeze to balls as they fall', pop: 'ti-powder', cast: 'print' },
      t_print:  { box: [[36.9, 0.2, -5.6], [46.3, 8.3, -1.8]], name: 'Laser printer', label: 'Builds a part from thin layers', pop: 'ti-print', cast: 'print' },
      t_parts:  { box: [[43.4, 0, 3.4], [48.2, 3.6, 5.8]], name: 'Finished parts', label: 'From implants to jet engines', pop: 'ti-alloys' }
    };
    var BELOW = { t_dredge: 1, t_magnet: 1, t_waste: 1, t_mg: 1, t_pigment: 1, t_round: 1, t_chips: 1, t_shell: 1, t_parts: 1 };

    return {
      groups: G, TAGS: TAGS, BELOW: BELOW, BESIDE: {},
      set: function (route, cast) {
        opt.route = route; opt.cast = cast;
        G.ore.visible = route === 'ore'; G.scrap.visible = route === 'scrap';
        G.forge.visible = cast === 'forge'; G.cast.visible = cast === 'cast'; G.print.visible = cast === 'print';
      },
      update: update
    };
  };
})();
