// m4metallurgy: the copper plant in 3D, the third metal of plant mode.
//   Left of Jerry:  making the metal, three ways.
//                   From sulphide ore: open pit, mills, flotation, flash furnace, Peirce-Smith converter, anode furnace.
//                   From oxide ore: open pit, heap leaching, solution pond, solvent extraction.
//                   From scrap: scrap yard, cable granulator, lance furnace, top-blown rotary converter, anode furnace.
//   Right of Jerry: anode casting wheel and tankhouse (electrorefining, or electrowinning for oxide ore), then wire rod
//                   by wheel-and-belt casting, or oxygen-free rod by upward casting.
// Drawn from simple shapes with the helpers of plant3d.js, which calls M4CopperPlant(kit) the first time
// "Copper making" is chosen. Nothing is loaded from the internet.
(function () {
  'use strict';
  window.M4CopperPlant = function (K) {
    var THREE = K.THREE, V = K.V, rr = K.rr, rnd = K.rnd, ss = K.ss, seg = K.seg, frac = K.frac, lerp = K.lerp, clamp01 = K.clamp01;
    var track = K.track, track1 = K.track1, flick = K.flick, hot = K.hot, mesh = K.mesh, put = K.put;
    var boxM = K.boxM, cylM = K.cylM, beam = K.beam, pipe = K.pipe, railing = K.railing, sprite = K.sprite, setGlow = K.setGlow;
    var lathe = K.lathe, makeStream = K.makeStream, setStream = K.setStream, smoke = K.smoke, sparks = K.sparks;
    var conveyor = K.conveyor, pile = K.pile, gasPipe = K.gasPipe, stackBands = K.stackBands, between = K.between;
    var makeCanvas = K.makeCanvas, tex = K.tex, noisy = K.noisy, PUFF = K.PUFF, UNIT_BOX = K.UNIT_BOX, UNIT_CYL = K.UNIT_CYL;
    var CYCLE = K.CYCLE, PI = Math.PI, DEG = PI / 180;
    var tV = V(0, 0, 0), tV2 = V(0, 0, 0), aV = V(0, 0, 0), bV = V(0, 0, 0), tQ = new THREE.Quaternion(), tM = new THREE.Matrix4(), Q0 = new THREE.Quaternion();

    // both: every route · mine: the two ore routes · fire: sulphide ore and scrap (they share the anode furnace and the refinery)
    var G = {};
    ['both', 'mine', 'pyro', 'hydro', 'scrap', 'fire', 'rod', 'upcast'].forEach(function (k) { G[k] = new THREE.Group(); });
    var opt = { route: 'pyro', cast: 'rod' };

    /* ---------- materials of the copper plant ---------- */
    // deeper colours than the bare numbers would give (three.js r147 takes them as linear light)
    function std(color, rough, metal, extra) { var m = K.std(color, rough, metal, extra), c = m.color; if (!m.map) c.setRGB(Math.pow(c.r, 1.7), Math.pow(c.g, 1.7), Math.pow(c.b, 1.7)); return m; }
    var M = {};
    Object.keys(K.M).forEach(function (k) { var o = K.M[k]; M[k] = std(o.color.getHex(), o.roughness, o.metalness, { map: o.map, side: o.side }); });
    var A = {
      cu: std(0xf2a273, 0.3, 0.7),                 // bright cathode and rod
      cuDull: std(0xc47455, 0.5, 0.5),               // cast anodes, a skin of oxide
      cuDark: std(0x7d4234, 0.6, 0.45),
      conc: std(0x5d5434, 0.9, 0.15),                // concentrate: dark, with a brassy shimmer
      sulph: std(0xa28a3c, 0.55, 0.5),
      rockOx: std(0x8a7a5e, 0.95, 0),
      heap: std(0x96805c, 0.96, 0),
      tail: std(0x9d988c, 0.95, 0),
      liner: std(0x26282b, 0.6, 0.1),
      navy: std(0x27476e, 0.45, 0.35),
      green: std(0x3e7d5a, 0.5, 0.3),
      red: std(0xb23a2c, 0.55, 0.2),
      orange: std(0xd97a2b, 0.5, 0.2),
      tank: std(0xc9cfd3, 0.5, 0.4),
      acid: std(0xe2ddcf, 0.55, 0.2),
      brickIn: std(0x9c5b3e, 0.9, 0),
      lead: std(0x6d7278, 0.55, 0.5),
      inox: std(0xd9dee2, 0.2, 0.85),
      charcoal: std(0x1d1c1c, 0.95, 0),
      plastic: std(0x2c2f36, 0.75, 0),
      gold: std(0xf2c14a, 0.22, 0.9),
      silver: std(0xe6e9ec, 0.2, 0.9),
      slime: std(0x4a4744, 0.95, 0.05),
      pvc: std(0x4b7f94, 0.6, 0.1)
    };
    A.tank.side = THREE.DoubleSide; A.brickIn.side = THREE.DoubleSide; A.liner.side = THREE.DoubleSide;
    function clear(color, op) { var m = std(color, 0.12, 0); m.transparent = true; m.opacity = op; m.depthWrite = false; return m; }
    var ELYTE = clear(0x1a6fe0, 0.3), ELYTE_TOP = std(0x2a78d0, 0.15, 0.05);
    var PLS = std(0x149a90, 0.18, 0.05), RAFF = std(0x7fae9b, 0.2, 0.05);
    var ORGANIC = std(0xd88a22, 0.25, 0.05), WATER = std(0x5e93ab, 0.15, 0.1);
    var GHOST = new THREE.MeshStandardMaterial({ color: 0x55606b, roughness: 0.6, metalness: 0.3, transparent: true, opacity: 0.14, depthWrite: false });
    var GLASS = new THREE.MeshStandardMaterial({ color: 0xb9c6cf, roughness: 0.3, metalness: 0.2, transparent: true, opacity: 0.09, depthWrite: false, side: THREE.DoubleSide });
    function meltTex(dark, n) {
      return tex(makeCanvas(128, 64, function (g, w, h) {
        g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
        for (var i = 0; i < n; i++) { g.fillStyle = 'rgba(' + dark + ',' + rr(0.12, 0.45) + ')'; g.beginPath(); g.ellipse(rr(0, w), rr(0, h), rr(4, 20), rr(1.5, 6), 0, 0, 7); g.fill(); }
      }));
    }
    var MATTETEX = meltTex('120,30,0', 34), SLAGTEX = meltTex('50,12,0', 60), CUTEX = meltTex('170,70,10', 26);
    var MATTE = hot(1.9, 0xff7a1e, MATTETEX), SLAGL = hot(0.8, 0xc83a08, SLAGTEX), CUL = hot(1.7, 0xff8230, CUTEX);
    var CUB = hot(1.35, 0xff7a24), SLAGB = hot(0.6, 0xc03808);                    // the same liquids without streaks, for cut faces
    var INNER = hot(0.5, 0xe0400c); INNER.side = THREE.DoubleSide;
    var CU_STREAM = new THREE.MeshBasicMaterial(); CU_STREAM.color.setRGB(3.0, 1.35, 0.42);
    var MATTE_STREAM = new THREE.MeshBasicMaterial(); MATTE_STREAM.color.setRGB(2.9, 0.95, 0.2);
    var SLAG_STREAM = new THREE.MeshBasicMaterial(); SLAG_STREAM.color.setRGB(2.3, 0.72, 0.16);
    var BUBBLE = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8 });

    function layer(parent, x0, x1, y0, y1, z0, z1, mat) { return put(parent, boxM(x1 - x0, y1 - y0, z1 - z0, mat), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); }
    function ghostBeam(parent, a, b, size) { var m = beam(parent, a, b, size, GHOST); m.castShadow = false; m.receiveShadow = false; return m; }
    function legs(parent, x, z, r, h, mat) { for (var i = 0; i < 4; i++) { var a = PI / 4 + i * PI / 2; beam(parent, V(x + Math.cos(a) * r, 0, z + Math.sin(a) * r), V(x + Math.cos(a) * r, h, z + Math.sin(a) * r), 0.2, mat || M.dark); } }
    function hoop(parent, x, y, z, r, th, mat) { var t = mesh(new THREE.TorusGeometry(r, th, 6, 40), mat); t.rotation.x = PI / 2; return put(parent, t, x, y, z); }
    function funnel(parent, x, y, z, rt, rb, h, mat) { var f = mesh(new THREE.CylinderGeometry(rt, rb, h, 4, 1, true), mat); f.rotation.y = PI / 4; return put(parent, f, x, y, z); }
    function domed(parent, x, z, r, y0, y1, mat, segs) {      // a vessel with round ends
      put(parent, cylM(r, r, y1 - y0, mat, segs || 26), x, (y0 + y1) / 2, z);
      var top = mesh(new THREE.SphereGeometry(r, segs || 26, 10, 0, PI * 2, 0, PI / 2), mat); top.scale.y = 0.5; put(parent, top, x, y1, z);
      var bot = mesh(new THREE.SphereGeometry(r, segs || 26, 10, 0, PI * 2, PI / 2, PI / 2), mat); bot.scale.y = 0.5; put(parent, bot, x, y0, z);
    }
    function tube(parent, pts, r, mat, segs) { return parent.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segs || 40, r, 10), mat)), parent.children[parent.children.length - 1]; }
    function swarm(parent, n, mat, geo) { var m = new THREE.InstancedMesh(geo || new THREE.SphereGeometry(1, 8, 6), mat, n); m.frustumCulled = false; parent.add(m); return m; }
    function dot(m, i, x, y, z, sx, sy, sz) { tM.compose(tV.set(x, y, z), Q0, tV2.set(sx, sy == null ? sx : sy, sz == null ? sx : sz)); m.setMatrixAt(i, tM); }
    var GRAIN = new THREE.SphereGeometry(0.1, 6, 5);

    /* ---------- the hall: crane runway along the plant (front row see-through) ---------- */
    var RY = 14.2, RZB = -8.6, RZF = 9.4;
    (function () {
      [-24.6, -14.7, -6.7, 6.9, 17.4, 30.9, 47.6].forEach(function (x) {
        beam(G.both, V(x, 0, RZB), V(x, RY, RZB), 0.36, M.frame);
        put(G.both, boxM(0.85, 0.12, 0.85, M.dark), x, 0.06, RZB);
        ghostBeam(G.both, V(x, 0, RZF), V(x, RY, RZF), 0.36);
      });
      beam(G.both, V(-24.8, RY, RZB), V(47.8, RY, RZB), 0.46, M.frame);
      ghostBeam(G.both, V(-24.8, RY, RZF), V(47.8, RY, RZF), 0.46);
      for (var x = -24.6; x < 46.6; x += 2.3) beam(G.both, V(x, RY - 0.85, RZB), V(x + 2.3, RY - 0.25, RZB), 0.1, M.frame);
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
       THE MINE (both ore routes): an open pit cut in benches, a shovel, a haul truck, the first crusher
       ====================================================================== */
    var PITX = -44.2, PITZ = -7.4;
    var ROCK = tex(makeCanvas(256, 128, function (g, w, h) {                       // bench face: green and blue oxide stains on top, brassy sulphide below
      noisy(g, w, h, '#9b8568', 24);
      for (var i = 0; i < 30; i++) { g.strokeStyle = 'rgba(60,48,36,' + rr(0.12, 0.35) + ')'; g.lineWidth = rr(1, 3); g.beginPath(); var y = rr(0, h); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + rr(-12, 12), w * 0.6, y + rr(-12, 12), w, y + rr(-8, 8)); g.stroke(); }
      for (var k = 0; k < 64; k++) { var c = rnd(); g.fillStyle = (c < 0.4 ? 'rgba(46,128,98,' : c < 0.48 ? 'rgba(48,96,150,' : 'rgba(104,84,60,') + rr(0.25, 0.6) + ')'; g.beginPath(); g.ellipse(rr(0, w), rr(0, h), rr(5, 20), rr(3, 10), rr(-0.4, 0.4), 0, 7); g.fill(); }
    }), 1, 1);
    var ROCKM = std(0xffffff, 0.96, 0, { map: ROCK, side: THREE.DoubleSide }), BENCH = std(0xa39378, 0.97, 0, { side: THREE.DoubleSide });
    (function () {
      for (var i = 0; i < 4; i++) {
        var r0 = 1.9 + i * 0.95, y1 = (i + 1) * 1.0;
        var wall = mesh(new THREE.CylinderGeometry(r0 + 0.12, r0 - 0.05, 1.0, 40, 1, true, PI / 2, PI), ROCKM); put(G.mine, wall, PITX, y1 - 0.5, PITZ);
        var top = mesh(new THREE.RingGeometry(r0, r0 + 0.98, 40, 1, 0, PI), BENCH); top.rotation.x = -PI / 2; put(G.mine, top, PITX, y1, PITZ);
        [-1, 1].forEach(function (s) { put(G.mine, mesh(new THREE.PlaneGeometry(0.97, y1), ROCKM), PITX + s * (r0 + 0.48), y1 / 2, PITZ); });
      }
      var fl = mesh(new THREE.CircleGeometry(2.6, 30), BENCH); fl.rotation.x = -PI / 2; put(G.mine, fl, PITX, 0.03, PITZ);
      // drill rig on the top bench
      beam(G.mine, V(PITX + 3.1, 3.0, PITZ - 2.6), V(PITX + 3.1, 5.6, PITZ - 2.6), 0.12, A.red); put(G.mine, boxM(0.9, 0.5, 0.6, A.red), PITX + 3.6, 3.3, PITZ - 2.6);
    })();
    var shovel = new THREE.Group(); put(G.mine, shovel, PITX + 0.2, 0.05, PITZ - 0.1);
    var shovelArm = new THREE.Group();
    (function () {
      [-0.42, 0.42].forEach(function (z) { put(shovel, boxM(1.5, 0.32, 0.32, M.dark), 0, 0.16, z); });
      put(shovel, boxM(1.3, 0.75, 1.1, A.orange), -0.15, 0.78, 0); put(shovel, boxM(0.45, 0.5, 0.4, M.dark), 0.45, 1.05, 0.38);
      put(shovel, shovelArm, 0.4, 0.8, 0); beam(shovelArm, V(0, 0, 0), V(1.15, 0.95, 0), 0.17, A.orange); beam(shovelArm, V(0.8, 0.75, 0), V(1.5, -0.1, 0), 0.13, A.orange); put(shovelArm, boxM(0.5, 0.42, 0.62, M.dark), 1.62, -0.2, 0);
    })();
    var truck = new THREE.Group(); G.mine.add(truck); truck.rotation.y = PI;
    put(truck, boxM(3.4, 0.3, 1.5, M.dark), 0, 0.85, 0);
    put(truck, boxM(0.95, 1.25, 1.5, M.yellow), 1.35, 1.6, 0); put(truck, boxM(0.1, 0.5, 1.2, M.dark), 1.84, 1.85, 0);
    [-1.1, 1.15].forEach(function (x) { [-0.75, 0.75].forEach(function (z) { var w = cylM(0.52, 0.52, 0.34, M.graphite, 18); w.rotation.x = PI / 2; put(truck, w, x, 0.52, z); var c = cylM(0.2, 0.2, 0.36, M.yellow, 12); c.rotation.x = PI / 2; put(truck, c, x, 0.52, z); }); });
    var tray = new THREE.Group(); put(truck, tray, -1.7, 1.1, 0);
    put(tray, boxM(2.4, 0.12, 1.6, M.yellow), 1.2, 0, 0); put(tray, boxM(2.4, 0.7, 0.1, M.yellow), 1.2, 0.4, 0.76); put(tray, boxM(2.4, 0.7, 0.1, M.yellow), 1.2, 0.4, -0.76); put(tray, boxM(0.1, 0.8, 1.6, M.yellow), 2.4, 0.4, 0);
    var load = mesh(new THREE.SphereGeometry(0.75, 16, 8, 0, PI * 2, 0, PI / 2), std(0x8d7f63, 0.95, 0.02)); load.scale.set(1.45, 0.75, 0.95); put(tray, load, 1.2, 0.1, 0);
    put(G.mine, boxM(2.3, 1.1, 2.5, M.concrete), -39.7, 0.55, -4.2); funnel(G.mine, -39.7, 1.45, -4.2, 1.55, 0.9, 0.7, M.teal);
    put(G.mine, boxM(0.7, 0.9, 0.7, M.blue), -39.7, 0.5, -2.6);
    var crushDust = smoke(G.mine, V(-39.9, 1.9, -4.0), { n: 7, life: 2.6, rise: 2.0, spread: 1.0, size: 1.6, opacity: 0.55, windX: 0.2, color: '#c9bda6', map: PUFF });

    /* ======================================================================
       FROM SULPHIDE ORE, part 1: grinding, flotation, concentrate
       ====================================================================== */
    function millShell(parent, R, L, mat, bolts) {
      var g = new THREE.Group(); parent.add(g);
      var shell = cylM(R, R, L, mat, 40); shell.rotation.z = PI / 2; g.add(shell);
      [-1, 1].forEach(function (s) {
        var c = cylM(R * 0.34, R, R * 0.36, mat, 40); c.rotation.z = -s * PI / 2; put(g, c, s * (L / 2 + R * 0.18), 0, 0);
        var tr = cylM(R * 0.28, R * 0.28, 0.6, M.steel, 20); tr.rotation.z = PI / 2; put(g, tr, s * (L / 2 + R * 0.36 + 0.2), 0, 0);
        var fl = cylM(R + 0.08, R + 0.08, 0.12, M.dark, 44); fl.rotation.z = PI / 2; put(g, fl, s * L / 2, 0, 0);
      });
      var n = Math.round(R * 8), rows = Math.max(2, Math.round(L / 0.7)), b = new THREE.InstancedMesh(UNIT_BOX, M.steel, n * rows), k = 0; b.castShadow = true;
      for (var r = 0; r < rows; r++) for (var i = 0; i < n; i++) { var a = i / n * PI * 2; tQ.setFromAxisAngle(V(1, 0, 0), a); tM.compose(tV.set(-L / 2 + (r + 0.5) * L / rows, Math.cos(a) * (R + 0.02), Math.sin(a) * (R + 0.02)), tQ, tV2.set(0.14, 0.12, 0.12)); b.setMatrixAt(k++, tM); }
      g.add(b);
      return g;
    }
    conveyor(G.pyro, V(-39.0, 0.7, -2.4), V(-37.0, 4.0, -4.4), 0.8, A.rockOx, { speed: 1.1 });
    // SAG mill: wide and short, big lumps break each other. Ball mill: long, steel balls grind to sand.
    put(G.pyro, boxM(4.6, 0.5, 2.8, M.concrete), -34.7, 0.25, -4.4); [-36.7, -32.9].forEach(function (x) { put(G.pyro, boxM(0.6, 2.2, 1.6, M.teal), x, 1.55, -4.4); });
    funnel(G.pyro, -37.0, 3.6, -4.4, 0.8, 0.3, 0.9, M.teal);
    var sag = millShell(G.pyro, 2.15, 1.9, A.navy); sag.position.set(-34.7, 2.95, -4.4);
    put(G.pyro, boxM(4.6, 0.5, 2.4, M.concrete), -30.6, 0.25, -4.4); [-32.5, -29.0].forEach(function (x) { put(G.pyro, boxM(0.5, 1.4, 1.4, M.teal), x, 1.2, -4.4); });
    var ball = millShell(G.pyro, 1.3, 2.3, A.navy); ball.position.set(-30.7, 2.1, -4.4);
    // hydrocyclones: fine goes to flotation, coarse goes back to the ball mill
    (function () {
      var x = -31.6, z = -7.2, y = 7.2;
      legs(G.pyro, x, z, 1.1, y - 0.7, M.frame); hoop(G.pyro, x, y + 0.7, z, 1.05, 0.12, M.blue); put(G.pyro, cylM(0.34, 0.34, 0.8, M.blue, 18), x, y + 0.5, z); put(G.pyro, cylM(1.25, 1.25, 0.12, M.frame, 30), x, y - 0.7, z);
      for (var i = 0; i < 7; i++) { var a = i / 7 * PI * 2, px = x + Math.cos(a) * 1.05, pz = z + Math.sin(a) * 1.05; put(G.pyro, cylM(0.24, 0.24, 0.5, A.orange, 14), px, y + 0.45, pz); put(G.pyro, cylM(0.24, 0.06, 0.95, A.orange, 14), px, y - 0.27, pz); }
      pipe(G.pyro, V(-33.3, 1.2, -5.6), V(-33.3, 6.4, -7.2), 0.15, M.blue); pipe(G.pyro, V(-33.3, 6.4, -7.2), V(-31.6, 7.6, -7.2), 0.15, M.blue); pipe(G.pyro, V(-31.6, 6.2, -7.2), V(-32.2, 2.6, -5.2), 0.14, M.blue);
    })();

    // ---- flotation: a row of stirred tanks; the front of one is cut open to show the bubbles ----
    var FLX = [-40.2, -37.1, -34.0, -30.9], FLZ = 4.4, FLR = 1.36, FLH = 2.7, froths = [], rotors = [];
    var FROTH = tex(makeCanvas(128, 128, function (g, w, h) {
      g.fillStyle = '#57503a'; g.fillRect(0, 0, w, h);
      for (var i = 0; i < 330; i++) { var x = rr(0, w), y = rr(0, h), r = rr(2, 7); g.fillStyle = 'rgba(' + (rnd() < 0.5 ? '148,130,72' : '96,90,66') + ',.75)'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.fillStyle = 'rgba(255,246,214,.6)'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.3, r * 0.26, 0, 7); g.fill(); g.strokeStyle = 'rgba(30,26,14,.4)'; g.lineWidth = 0.8; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); }
    }), 1, 1);
    var SLURRY = std(0x77705f, 0.6, 0);
    FLX.forEach(function (x, i) {
      var cut = i === 1, y0 = 0.35;
      put(G.pyro, cylM(FLR + 0.1, FLR + 0.1, 0.3, M.concrete, 36), x, 0.2, FLZ);
      var sh = mesh(cut ? new THREE.CylinderGeometry(FLR, FLR, FLH, 40, 1, true, PI * 0.36, PI * 1.28) : new THREE.CylinderGeometry(FLR, FLR, FLH, 40, 1, true), A.tank); put(G.pyro, sh, x, y0 + FLH / 2, FLZ);
      hoop(G.pyro, x, y0 + FLH, FLZ, FLR + 0.06, 0.07, M.teal); hoop(G.pyro, x, y0 + FLH - 0.42, FLZ, FLR + 0.14, 0.05, M.teal);
      if (cut) {
        var sl = mesh(new THREE.CylinderGeometry(FLR - 0.05, FLR - 0.05, FLH - 0.42, 36, 1, false, PI / 2, PI), SLURRY); put(G.pyro, sl, x, y0 + (FLH - 0.42) / 2, FLZ);
        var face = mesh(new THREE.PlaneGeometry(FLR * 2 - 0.1, FLH - 0.42), SLURRY); put(G.pyro, face, x, y0 + (FLH - 0.42) / 2, FLZ + 0.01);
        var fr = mesh(new THREE.CylinderGeometry(FLR - 0.05, FLR - 0.05, 0.46, 36, 1, false, PI / 2, PI), std(0xffffff, 0.45, 0.25, { map: FROTH })); put(G.pyro, fr, x, y0 + FLH - 0.16, FLZ);
        var ff = mesh(new THREE.PlaneGeometry(FLR * 2 - 0.1, 0.46), std(0xffffff, 0.45, 0.25, { map: FROTH })); put(G.pyro, ff, x, y0 + FLH - 0.16, FLZ + 0.02);
      } else { var ft = mesh(new THREE.CircleGeometry(FLR - 0.03, 36), std(0xffffff, 0.45, 0.25, { map: FROTH })); ft.rotation.x = -PI / 2; put(G.pyro, ft, x, y0 + FLH + 0.02, FLZ); froths.push(ft); }
      var ro = new THREE.Group(); put(G.pyro, ro, x, y0, FLZ + (cut ? 0.06 : 0)); put(ro, cylM(0.07, 0.07, FLH + 0.5, M.steel, 12), 0, FLH / 2 + 0.45, 0);
      if (cut) { put(ro, cylM(0.42, 0.42, 0.3, M.dark, 20), 0, 0.42, 0); for (var b = 0; b < 6; b++) { var bl = boxM(0.3, 0.34, 0.08, M.yellow), an = b / 6 * PI * 2; put(ro, bl, Math.cos(an) * 0.4, 0.42, Math.sin(an) * 0.4); bl.rotation.y = -an; } }
      rotors.push(ro);
      put(G.pyro, boxM(0.5, 0.75, 0.5, M.blue), x, y0 + FLH + 0.95, FLZ); beam(G.pyro, V(x - FLR, y0 + FLH + 0.5, FLZ), V(x + FLR, y0 + FLH + 0.5, FLZ), 0.18, M.frame);
      if (i) pipe(G.pyro, V(FLX[i - 1] + FLR, 0.8, FLZ), V(x - FLR, 0.8, FLZ), 0.18, M.grey);
    });
    layer(G.pyro, -41.4, -29.5, 2.1, 2.45, FLZ - 1.95, FLZ - 1.55, M.teal);                 // froth launder behind the tanks
    var flBub = swarm(G.pyro, 54, new THREE.MeshStandardMaterial({ color: 0xf2f4f2, roughness: 0.2, metalness: 0, transparent: true, opacity: 0.85 })), flGrain = swarm(G.pyro, 54, A.sulph), flInfo = [];
    for (var fb = 0; fb < 54; fb++) flInfo.push({ x: rr(-1.05, 1.05), k: rnd(), sp: rr(0.14, 0.3), r: rr(0.05, 0.095), w: rr(0, 6) });
    // ---- tailings: the worthless rock, as fine sand in water, behind a dam ----
    (function () {
      var x = -45.7, z = 4.2;
      var dam = mesh(new THREE.CylinderGeometry(2.5, 3.2, 0.9, 40, 1, true), std(0x8b7f69, 0.97, 0, { side: THREE.DoubleSide })); dam.scale.x = 1.05; put(G.pyro, dam, x, 0.45, z);
      var beach = mesh(new THREE.CircleGeometry(2.5, 40), A.tail); beach.rotation.x = -PI / 2; beach.scale.x = 1.05; put(G.pyro, beach, x, 0.74, z);
      var pond = mesh(new THREE.CircleGeometry(1.5, 40), WATER, true); pond.rotation.x = -PI / 2; pond.scale.set(1.15, 0.8, 1); put(G.pyro, pond, x - 0.5, 0.77, z - 0.1);
      pipe(G.pyro, V(-41.6, 0.7, FLZ + 0.2), V(-43.0, 1.3, z + 0.3), 0.14, M.dark);
    })();
    var tailStream = makeStream(G.pyro, 0.1, std(0x8d8878, 0.5, 0), '#ffffff');

    // ---- concentrate: filtered, dried, blown up to the furnace ----
    pile(G.pyro, -36.2, -11.8, 2.2, 1.9, A.conc, 1.3);
    [[-38.9, -13.4, -33.4, -13.4]].forEach(function (w) { put(G.pyro, boxM(w[2] - w[0], 2.6, 0.3, M.concrete), (w[0] + w[2]) / 2, 1.3, w[1]); });
    conveyor(G.pyro, V(-34.4, 0.7, -11.4), V(-32.4, 2.6, -11.4), 0.7, A.conc, { speed: 0.9, geo: GRAIN, gap: 0.18 });
    var dryer = new THREE.Group(); put(G.pyro, dryer, -29.9, 2.6, -11.4);
    (function () { var t = cylM(0.95, 0.95, 4.0, A.tank, 30); t.rotation.z = PI / 2; dryer.add(t); [-1.3, 1.3].forEach(function (x) { var r = cylM(1.1, 1.1, 0.26, M.steel, 36); r.rotation.z = PI / 2; put(dryer, r, x, 0, 0); }); for (var i = 0; i < 6; i++) { var b = boxM(3.4, 0.06, 0.1, M.dark), a = i / 6 * PI * 2; put(dryer, b, 0, Math.cos(a) * 0.96, Math.sin(a) * 0.96); b.rotation.x = a; } })();
    [-31.2, -28.6].forEach(function (x) { put(G.pyro, boxM(0.8, 1.6, 1.8, M.concrete), x, 0.8, -11.4); });

    /* ======================================================================
       FROM SULPHIDE ORE, part 2: flash smelting. The front of furnace and shaft is cut away.
       ====================================================================== */
    var FX0 = -28.6, FX1 = -16.0, FZF = -0.2, FZB = -5.2, RSX = -26.2, RSZ = -2.7, RSR = 1.6, UTX = -17.7, UTZ = -3.1;
    var Y0 = 1.9, YH = 2.5, YM = 3.15, YS = 3.65, YR = 5.0;                            // bottom, hearth, top of matte, top of slag, roof
    (function () {
      var g = G.pyro;
      for (var x = FX0 + 0.8; x < FX1; x += 2.75) { put(g, boxM(0.55, Y0, 0.55, M.concrete), x, Y0 / 2, FZF - 0.6); put(g, boxM(0.55, Y0, 0.55, M.concrete), x, Y0 / 2, FZB + 0.6); }
      layer(g, FX0, FX1, Y0 - 0.12, Y0, FZB, FZF, M.shell);
      layer(g, FX0, FX1, Y0, YH, FZB, FZF, A.brickIn);
      layer(g, FX0, FX0 + 0.5, YH, YR, FZB, FZF, A.brickIn); layer(g, FX1 - 0.5, FX1, YH, YR, FZB, FZF, A.brickIn);
      layer(g, FX0 + 0.5, FX1 - 0.5, YH, YR, FZB, FZB + 0.4, INNER);
      layer(g, FX0 - 0.1, FX0, Y0 - 0.1, YR + 0.1, FZB, FZF + 0.02, M.shell); layer(g, FX1, FX1 + 0.1, Y0 - 0.1, YR + 0.1, FZB, FZF + 0.02, M.shell);
      layer(g, FX0 - 0.1, RSX - RSR, YR, YR + 0.45, FZB, FZF, M.shell); layer(g, RSX + RSR, FX1 + 0.1, YR, YR + 0.45, FZB, FZF, M.shell); layer(g, RSX - RSR, RSX + RSR, YR, YR + 0.45, FZB, RSZ - 1.2, M.shell);
      for (var i = 0; i < 5; i++) put(g, boxM(0.18, 0.7, FZF - FZB, M.dark), RSX + RSR + 0.9 + i * 1.25, YR + 0.55, (FZF + FZB) / 2);
      railing(g, V(RSX + RSR + 0.3, YR + 0.45, FZF - 0.15), V(FX1, YR + 0.45, FZF - 0.15), 0.8);
    })();
    var ffMatte = layer(G.pyro, FX0 + 0.5, FX1 - 0.5, YH, YM, FZB + 0.4, FZF - 0.02, MATTE), ffSlag = layer(G.pyro, FX0 + 0.5, FX1 - 0.5, YM, YS, FZB + 0.4, FZF - 0.03, SLAGL);
    [ffMatte, ffSlag].forEach(function (m) { m.castShadow = false; });
    var SHAFTTEX = tex(makeCanvas(8, 256, function (g, w, h) { var gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#4a1a08'); gr.addColorStop(0.14, '#c2591c'); gr.addColorStop(0.35, '#ffb050'); gr.addColorStop(0.7, '#ff8a30'); gr.addColorStop(1, '#e2601c'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }));
    var SHAFTIN = hot(1.25, 0xffffff, SHAFTTEX); SHAFTIN.side = THREE.DoubleSide;
    (function () {
      var g = G.pyro, y0 = YR, y1 = 12.4, h = y1 - y0;
      put(g, mesh(new THREE.CylinderGeometry(RSR - 0.25, RSR - 0.25, h, 32, 1, true, PI / 2, PI), SHAFTIN), RSX, (y0 + y1) / 2, RSZ);
      put(g, mesh(new THREE.CylinderGeometry(RSR, RSR, h, 32, 1, true, PI / 2, PI), M.shell), RSX, (y0 + y1) / 2, RSZ);
      [-1, 1].forEach(function (s) { put(g, boxM(0.3, h, 0.1, A.brickIn), RSX + s * (RSR - 0.13), (y0 + y1) / 2, RSZ + 0.03); for (var i = 0; i < 6; i++) put(g, boxM(0.36, 0.22, 0.16, M.copper), RSX + s * (RSR - 0.1), y0 + 0.7 + i * 1.22, RSZ + 0.06); });      // copper coolers in the wall
      put(g, cylM(RSR + 0.12, RSR + 0.12, 0.35, M.shell, 34), RSX, y1 + 0.17, RSZ);
      put(g, cylM(0.75, 0.42, 1.0, M.blue, 24), RSX, y1 + 0.8, RSZ);                       // concentrate burner
      funnel(g, RSX, y1 + 2.2, RSZ, 1.35, 0.55, 1.5, M.light); put(g, boxM(1.95, 1.2, 1.95, M.light), RSX, y1 + 3.5, RSZ);
      pipe(g, V(RSX - 3.0, y1 + 0.9, RSZ - 1.6), V(RSX - 0.4, y1 + 0.9, RSZ), 0.3, A.green);  // oxygen-rich air
      pipe(g, V(RSX - 3.0, 0.4, RSZ - 1.6), V(RSX - 3.0, y1 + 0.9, RSZ - 1.6), 0.3, A.green);
      tube(g, [V(-27.8, 2.9, -11.4), V(-27.2, 5.5, -10.4), V(-26.9, 12.5, -7.5), V(-26.4, 16.8, -4.4), V(RSX, y1 + 4.0, RSZ)], 0.2, M.grey);
      beam(g, V(RSX - 1.8, 0, FZB - 0.4), V(RSX - 1.8, y1 + 0.2, FZB - 0.4), 0.26, M.frame); beam(g, V(RSX + 1.9, YR, FZB - 0.2), V(RSX + 1.9, y1 + 0.2, FZB - 0.2), 0.26, M.frame);
      put(g, boxM(4.2, 0.12, 0.9, M.chequer), RSX, y1 + 0.2, RSZ + 1.9); railing(g, V(RSX - 2.0, y1 + 0.26, RSZ + 2.3), V(RSX + 2.0, y1 + 0.26, RSZ + 2.3), 0.8);
      // uptake: hot gas leaves for the boiler
      put(g, cylM(1.2, 1.3, 7.0, M.shell, 30), UTX, YR + 3.5, UTZ); [1.2, 3.0, 4.8].forEach(function (d) { hoop(g, UTX, YR + d, UTZ, 1.27, 0.06, M.dark); });
      var cap = mesh(new THREE.SphereGeometry(1.2, 26, 10, 0, PI * 2, 0, PI / 2), M.shell); cap.scale.y = 0.5; put(g, cap, UTX, YR + 7.0, UTZ);
      put(g, boxM(1.7, 1.7, 6.6, M.shell), UTX, YR + 5.6, UTZ - 4.0);
    })();
    var shaftFall = sparks(G.pyro, 190, { origin: V(RSX, 12.3, RSZ + 0.2), dir: V(0, -1, 0), spread: 0.17, speed: 7.2, life: 1.5, gravity: 2.5, size: 0.42, color: [1.0, 0.58, 0.2] });
    var shaftDark = swarm(G.pyro, 40, A.conc, GRAIN), shaftInfo = []; for (var sd = 0; sd < 40; sd++) shaftInfo.push({ a: rr(0, 6.28), r: rr(0.05, 0.5), k: rnd() });
    var shaftGlow = [0, 1, 2].map(function (i) { return put(G.pyro, sprite('#ff9a3c', 4.6, 0.42), RSX, 6.8 + i * 1.9, RSZ + 0.7); });
    var bathGlow = put(G.pyro, sprite('#ff6a18', 6.0, 0.26), -21.6, 3.6, FZF + 0.5);
    // matte tapping launder towards the ladle, slag launder towards the pot
    var MX = -22.4, MZ = 2.9;
    function runner(parent, a, b, w, melt) {
      var g = new THREE.Group(), d = new THREE.Vector3().subVectors(b, a), len = d.length(); parent.add(g);
      g.position.copy(a).addScaledVector(d, 0.5); g.quaternion.setFromUnitVectors(V(1, 0, 0), d.normalize());
      put(g, boxM(len, 0.16, w, M.dark), 0, -0.2, 0); put(g, boxM(len, 0.3, 0.12, M.brick), 0, -0.02, w / 2); put(g, boxM(len, 0.3, 0.12, M.brick), 0, -0.02, -w / 2);
      return put(g, mesh(new THREE.BoxGeometry(len, 0.1, w - 0.14), melt, true), 0, -0.06, 0);
    }
    var ffRun = runner(G.pyro, V(MX, 2.75, FZF - 0.1), V(MX, 2.55, MZ - 0.55), 0.42, MATTE), tapStream = makeStream(G.pyro, 0.13, MATTE_STREAM, '#ff8a3a');
    var tapGlow = put(G.pyro, sprite('#ff9040', 2.4, 0.8), MX, 2.9, FZF + 0.3);

    // ---- slag pots on carriers: the slag cools slowly, then it is milled to win back its copper ----
    function slagPot(parent, x, z) {
      var g = new THREE.Group(); put(parent, g, x, 0, z);
      put(g, boxM(1.7, 0.3, 2.3, M.yellow), 0, 0.48, 0);
      [-0.62, 0.62].forEach(function (dx) { [-0.8, 0.8].forEach(function (dz) { var wh = cylM(0.26, 0.26, 0.14, M.steel, 12); wh.rotation.z = PI / 2; put(g, wh, dx, 0.27, dz); }); });
      put(g, lathe([[0, 0], [0.6, 0], [0.68, 0.08], [0.98, 1.2], [1.06, 1.28], [1.06, 1.36], [0.94, 1.36], [0.88, 1.2], [0.58, 0.12], [0, 0.12]], M.iron, 30), 0, 0.64, 0);
      var mat = hot(1.2, 0xff5a14, SLAGTEX), surf = mesh(new THREE.CircleGeometry(0.93, 28), mat, true); surf.rotation.x = -PI / 2; put(g, surf, 0, 1.85, 0);
      var gl = put(g, sprite('#ff7a2a', 2.6, 0.55), 0, 2.3, 0.2);
      return { g: g, surf: surf, mat: mat, glow: gl };
    }
    function setSlag(p, fill, heat) { p.surf.visible = fill > 0.02; p.surf.position.y = 0.8 + fill * 1.05; var r = 0.66 + 0.34 * fill; p.surf.scale.set(r, r, 1); p.mat.emissiveIntensity = 0.1 + 1.3 * heat; setGlow(p.glow, p.surf.visible ? heat * 0.8 : 0); }
    var SPX = -17.3, SPZ = 4.3, potA = slagPot(G.pyro, SPX, SPZ), potB = slagPot(G.pyro, -14.7, SPZ);
    runner(G.pyro, V(SPX, 3.35, FZF - 0.1), V(SPX, 2.75, SPZ - 0.9), 0.4, SLAGL); var slagStream = makeStream(G.pyro, 0.14, SLAG_STREAM, '#ff7a2a');
    var potSteam = smoke(G.pyro, V(-14.7, 2.3, SPZ), { n: 6, life: 3.4, rise: 2.2, spread: 0.6, size: 1.3, opacity: 0.35, windX: 0.2, color: '#e6e4df' });

    /* ======================================================================
       FROM SULPHIDE ORE, part 3: the converter, and the gas on its way to sulphuric acid
       ====================================================================== */
    // a lying drum that rolls round its long axis; a window in the front shows the bath, which stays level
    function drum(parent, x, y, z, R, L, WL, mat) {
      var o = new THREE.Group(); put(parent, o, x, y, z);
      var roll = new THREE.Group(); o.add(roll);
      var th = 0.3, e0 = -30 * DEG, e1 = 38 * DEG, side = (L - WL) / 2;
      function sh(r, len, px, m, open) { var c = mesh(open ? new THREE.CylinderGeometry(r, r, len, 44, 1, true, e1, PI * 2 - (e1 - e0)) : new THREE.CylinderGeometry(r, r, len, 44, 1, true), m); c.rotation.z = PI / 2; return put(roll, c, px, 0, 0); }
      var SH = mat || M.shell;
      sh(R, side, -(WL + side) / 2, SH); sh(R, side, (WL + side) / 2, SH); sh(R, WL, 0, SH, true); sh(R - th, WL, 0, INNER, true);
      [-1, 1].forEach(function (s) {
        var c = cylM(R, R, 0.12, SH, 44); c.rotation.z = PI / 2; put(roll, c, s * L / 2, 0, 0);
        var inn = mesh(new THREE.CircleGeometry(R - 0.05, 40), INNER, true); inn.rotation.y = -s * PI / 2; put(roll, inn, s * (WL / 2), 0, 0);
        var ring = mesh(new THREE.RingGeometry(R - th, R + 0.01, 20, 1, 0, e1 - e0), A.brickIn);        // cut edge at the window's ends
        ring.rotation.order = 'YXZ'; ring.rotation.y = -s * PI / 2; ring.rotation.z = s > 0 ? e0 : PI - e1; put(roll, ring, s * (WL / 2 - 0.01), 0, 0);
        var tyre = cylM(R + 0.16, R + 0.16, 0.34, M.steel, 48); tyre.rotation.z = PI / 2; put(roll, tyre, s * (L / 2 - side * 0.45), 0, 0);
        put(parent, boxM(0.9, y - R * 0.86, R * 2.0, M.concrete), x + s * (L / 2 - side * 0.45), (y - R * 0.86) / 2, z);
        [-1, 1].forEach(function (k) { var ro = cylM(0.26, 0.26, 0.5, M.dark, 18); ro.rotation.z = PI / 2; put(parent, ro, x + s * (L / 2 - side * 0.45), y - (R + 0.38) * Math.cos(0.6), z + k * (R + 0.38) * Math.sin(0.6)); });
      });
      [e0, e1].forEach(function (e) { var b = boxM(WL, 0.06, th, A.brickIn), rm = R - th / 2; b.rotation.x = -e; put(roll, b, 0, Math.sin(e) * rm, Math.cos(e) * rm); });
      // the bath: a level segment of the drum, seen through the window
      function bath(level0, level1, m, dz) {
        var r = R - th - 0.01, s = new THREE.Shape(), n = 26, i, y0 = Math.max(-r, level0), y1 = level1;
        for (i = 0; i <= n; i++) { var yy = y1 + (y0 - y1) * i / n, xx = Math.sqrt(Math.max(0, r * r - yy * yy)); if (i) s.lineTo(xx, yy); else s.moveTo(xx, yy); }
        for (i = n; i >= 0; i--) { var yy2 = y1 + (y0 - y1) * i / n; s.lineTo(-Math.sqrt(Math.max(0, r * r - yy2 * yy2)), yy2); }
        var gm = new THREE.ExtrudeGeometry(s, { depth: WL - 0.03, bevelEnabled: false, curveSegments: 8 }), b = mesh(gm, m, true);
        b.rotation.y = PI / 2; b.position.set(-(WL - 0.03) / 2, 0, dz || 0); o.add(b); return b;
      }
      return { o: o, roll: roll, bath: bath, R: R, x: x, y: y, z: z };
    }
    function mouth(d, w, h, l, mat) {
      var c = new THREE.Group(); put(d.roll, c, 0, d.R, 0);
      [-1, 1].forEach(function (s) { put(c, boxM(0.16, h, l, mat || M.dark), s * w / 2, h / 2 - 0.12, 0); put(c, boxM(w, h, 0.16, mat || M.dark), 0, h / 2 - 0.12, s * l / 2); });
      var gl = mesh(new THREE.PlaneGeometry(w - 0.1, l - 0.1), hot(1.9, 0xff8a34), true); gl.rotation.x = -PI / 2; put(c, gl, 0, 0.05, 0); d.mouthGlow = gl; return c;
    }
    var CVX = -10.7, CVY = 3.75, CVZ = -1.9, conv = drum(G.pyro, CVX, CVY, CVZ, 1.95, 6.0, 3.7);
    mouth(conv, 1.7, 0.6, 1.2);
    var cvBath = conv.bath(-2, -0.5, CUB), cvSlag = conv.bath(-0.5, -0.12, SLAGB);
    (function () {        // tuyeres along the back, wind box, gear at one end
      for (var i = 0; i < 12; i++) { var t = cylM(0.05, 0.05, 0.8, M.steel, 8); t.rotation.x = PI / 2; put(conv.roll, t, -1.7 + i * 0.31, -0.45, -2.2); }
      var wb = cylM(0.2, 0.2, 4.2, M.blue, 16); wb.rotation.z = PI / 2; put(conv.roll, wb, 0, -0.45, -2.6);
      var gear = cylM(2.2, 2.2, 0.2, M.dark, 48); gear.rotation.z = PI / 2; put(conv.roll, gear, 2.75, 0, 0);
      put(G.pyro, boxM(1.1, 1.4, 1.4, M.blue), CVX + 3.2, 0.7, CVZ + 1.4);
      funnel(G.pyro, CVX, 7.2, CVZ - 0.5, 1.75, 0.95, 1.6, M.light); pipe(G.pyro, V(CVX, 7.9, CVZ - 0.5), V(CVX, 9.8, CVZ - 1.4), 0.75, M.light);      // hood
      beam(G.pyro, V(CVX - 1.9, 7.4, CVZ - 1.8), V(CVX - 1.9, 7.4, RZB), 0.18, M.frame); beam(G.pyro, V(CVX + 1.9, 7.4, CVZ - 1.8), V(CVX + 1.9, 7.4, RZB), 0.18, M.frame);
    })();
    var cvBub = swarm(G.pyro, 60, new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.75 })), cvInfo = [];
    for (var cb = 0; cb < 60; cb++) cvInfo.push({ x: -1.7 + (cb % 12) * 0.31 + rr(-0.06, 0.06), k: rnd(), sp: rr(0.7, 1.3), r: rr(0.05, 0.12), z: rr(0.2, 1.2) });
    var FLAME = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }); FLAME.color.setRGB(1.0, 0.62, 0.3);
    var cvFlame = mesh(new THREE.ConeGeometry(0.75, 2.2, 20, 1, true), FLAME, true); put(G.pyro, cvFlame, CVX, 6.9, CVZ);
    var cvGlow = put(G.pyro, sprite('#ffb060', 4.6, 0.8), CVX, 6.4, CVZ + 0.5);
    var cvSparks = sparks(G.pyro, 46, { origin: V(CVX, 6.1, CVZ + 0.2), dir: V(0, 1, 0.25), spread: 0.5, speed: 4.6, life: 1.1, size: 0.26 });
    var cvFume = smoke(G.pyro, V(CVX, 6.2, CVZ), { n: 8, life: 1.6, rise: 2.4, spread: 0.5, size: 1.8, opacity: 0.5, windX: 0, color: '#d8d4ca', map: PUFF });
    var cvPour = makeStream(G.pyro, 0.15, CU_STREAM, '#ffb060');

    // ---- the gas line: boiler, dust filter, converter for SO2, absorption tower, acid tanks ----
    var SO2A = '#d8d6cb', SO2B = '#e0b51f';
    (function () {
      var g = G.pyro, z = -12.0;
      layer(g, -19.8, -13.6, 7.2, 11.6, z - 1.3, z + 1.3, M.clad); layer(g, -20.0, -13.4, 11.6, 11.85, z - 1.4, z + 1.4, M.frame); layer(g, -20.0, -13.4, 6.95, 7.2, z - 1.4, z + 1.4, M.frame);
      var dr = cylM(0.5, 0.5, 4.6, M.light, 20); dr.rotation.z = PI / 2; put(g, dr, -16.8, 12.7, z);                                             // waste-heat boiler with its steam drum
      [-19.4, -14.0].forEach(function (x) { [z - 1.1, z + 1.1].forEach(function (q) { beam(g, V(x, 0, q), V(x, 7.0, q), 0.26, M.frame); }); });
      [-18.2, -16.7, -15.2].forEach(function (x) { funnel(g, x, 6.3, z, 0.9, 0.18, 1.2, M.grey); });
      gasPipe(g, V(-13.5, 9.6, z), V(-12.0, 9.6, z), 0.5, SO2A, SO2B); gasPipe(g, V(CVX, 9.8, CVZ - 1.4), V(CVX - 0.2, 10.6, -10.9), 0.55, SO2A, SO2B);
      // electrostatic precipitator
      layer(g, -12.0, -7.6, 7.4, 11.0, z - 1.2, z + 1.2, A.tank); layer(g, -12.2, -7.4, 11.0, 11.22, z - 1.3, z + 1.3, M.frame); [-10.9, -8.7].forEach(function (x) { funnel(g, x, 6.75, z, 1.1, 0.2, 1.3, M.grey); put(g, boxM(0.6, 0.6, 0.6, M.yellow), x, 11.5, z); });
      [-11.7, -7.9].forEach(function (x) { [z - 1.0, z + 1.0].forEach(function (q) { beam(g, V(x, 0, q), V(x, 7.4, q), 0.24, M.frame); }); });
      gasPipe(g, V(-7.6, 9.4, z), V(-5.4, 9.4, z), 0.45, SO2A, SO2B);
      // contact vessel: SO2 becomes SO3 over a catalyst in four beds
      legs(g, -4.1, z, 0.95, 2.2, M.frame); domed(g, -4.1, z, 1.35, 2.6, 10.6, A.tank); [4.2, 6.0, 7.8, 9.6].forEach(function (y) { hoop(g, -4.1, y, z, 1.38, 0.09, A.orange); });
      gasPipe(g, V(-2.8, 4.2, z), V(-1.6, 4.2, z), 0.4, '#dfe2e4', '#c9ccd0');
      domed(g, -0.6, z, 1.0, 1.0, 9.6, A.acid); [3, 5.4, 7.8].forEach(function (y) { hoop(g, -0.6, y, z, 1.02, 0.05, M.dark); });                 // absorption tower
      put(g, cylM(0.5, 0.66, 18, M.light, 22), 2.0, 9, z - 1.2); stackBands(g, 2.0, z - 1.2, 18, 0.54); pipe(g, V(-0.6, 10.1, z), V(2.0, 10.4, z - 1.2), 0.3, M.light);
      [7.6, 11.2].forEach(function (x) { put(g, cylM(1.55, 1.55, 3.6, A.acid, 34), x, 1.8, z); put(g, mesh(new THREE.ConeGeometry(1.6, 0.5, 34), A.acid), x, 3.85, z); hoop(g, x, 2.9, z, 1.57, 0.06, A.orange); });
      pipe(g, V(0.3, 1.2, z + 0.4), V(6.1, 0.8, z + 0.6), 0.12, A.orange);
    })();
    var acidStack = smoke(G.pyro, V(2.0, 18.4, -13.2), { n: 5, life: 8, rise: 5, spread: 1.0, size: 2.2, opacity: 0.12, windX: 0.9 });
    var boilerSteam = smoke(G.pyro, V(-14.8, 13.3, -12.0), { n: 6, life: 3.6, rise: 3.6, spread: 0.7, size: 1.7, opacity: 0.4, windX: 0.5, color: '#e6eaec', map: PUFF });

    /* ======================================================================
       FROM OXIDE ORE: heap leaching, ponds, solvent extraction
       ====================================================================== */
    // ---- agglomeration drum: fine ore sticks to coarse with acid and water, so the heap stays open ----
    conveyor(G.hydro, V(-39.0, 0.7, -2.6), V(-38.0, 3.5, -1.4), 0.75, A.rockOx, { speed: 1.0 });
    var agg = new THREE.Group(); put(G.hydro, agg, -35.6, 2.4, -1.4); agg.rotation.z = -0.1; var aggTube = new THREE.Group(); agg.add(aggTube);
    (function () {
      var t = cylM(1.0, 1.0, 4.0, A.navy, 32); t.rotation.z = PI / 2; aggTube.add(t); [-1.2, 1.2].forEach(function (x) { var r = cylM(1.15, 1.15, 0.26, M.steel, 38); r.rotation.z = PI / 2; put(aggTube, r, x, 0, 0); });
      for (var i = 0; i < 6; i++) { var b = boxM(3.6, 0.07, 0.12, M.yellow), a = i / 6 * PI * 2; put(aggTube, b, 0, Math.cos(a) * 1.01, Math.sin(a) * 1.01); b.rotation.x = a; }
      [-36.8, -34.4].forEach(function (x) { put(G.hydro, boxM(0.8, 1.3, 1.9, M.concrete), x, 0.65, -1.4); });
    })();
    conveyor(G.hydro, V(-33.4, 1.2, -1.6), V(-30.6, 5.4, -5.8), 0.75, A.heap, { speed: 1.1 });
    // ---- the heap: lifts of ore on a liner, drip lines on top, acid trickles through ----
    var HEAPX = -30.6, HEAPZ = -9.0;
    (function () {
      function lift(y0, h, w, d, inset) {
        var geo = new THREE.CylinderGeometry(1, 1, h, 4, 5, false); geo.rotateY(PI / 4); var p = geo.attributes.position, q = Math.SQRT1_2;
        for (var i = 0; i < p.count; i++) { var up = (p.getY(i) + h / 2) / h, sx = (w / 2 - inset * up) / q, sz = (d / 2 - inset * up) / q; p.setX(i, p.getX(i) * sx); p.setZ(i, p.getZ(i) * sz); }
        geo.computeVertexNormals(); var m = mesh(geo, HEAPM); put(G.hydro, m, HEAPX, y0 + h / 2, HEAPZ); return m;
      }
      var HEAPTEX = tex(makeCanvas(256, 128, function (g, w, h) { noisy(g, w, h, '#a08a66', 26); for (var i = 0; i < 420; i++) { g.fillStyle = rnd() < 0.3 ? 'rgba(52,140,112,' + rr(0.25, 0.6) + ')' : 'rgba(' + (rnd() < 0.5 ? '70,56,38,' : '206,188,150,') + rr(0.2, 0.5) + ')'; g.beginPath(); g.arc(rr(0, w), rr(0, h), rr(1, 4), 0, 7); g.fill(); } }), 3, 1), HEAPM = std(0xffffff, 0.97, 0, { map: HEAPTEX });
      layer(G.hydro, HEAPX - 7.6, HEAPX + 7.6, 0.0, 0.14, HEAPZ - 4.4, HEAPZ + 4.6, A.liner);
      lift(0.14, 1.9, 14.4, 8.4, 1.1); lift(2.04, 1.9, 11.4, 5.8, 1.1);
      for (var i = 0; i < 9; i++) beam(G.hydro, V(HEAPX - 4.3 + i * 1.07, 4.0, HEAPZ - 1.7), V(HEAPX - 4.3 + i * 1.07, 4.0, HEAPZ + 1.8), 0.07, A.liner);
      beam(G.hydro, V(HEAPX - 4.5, 4.02, HEAPZ + 1.8), V(HEAPX + 4.5, 4.02, HEAPZ + 1.8), 0.13, M.blue);
      layer(G.hydro, HEAPX - 7.4, HEAPX + 7.4, 0.12, 0.2, HEAPZ + 4.25, HEAPZ + 4.6, PLS);           // gutter that collects the blue-green solution
    })();
    var drips = swarm(G.hydro, 90, std(0x1fa79c, 0.15, 0)), dripInfo = [];
    for (var dp = 0; dp < 90; dp++) dripInfo.push({ x: rr(-5.2, 5.2), k: rnd(), sp: rr(0.1, 0.2), r: rr(0.05, 0.09) });
    // ---- ponds: pregnant solution (rich) and raffinate (spent, goes back to the heap) ----
    function pondAt(x, z, w, d, mat) {
      layer(G.hydro, x - w / 2 - 0.35, x + w / 2 + 0.35, 0, 0.5, z - d / 2 - 0.35, z - d / 2, A.liner); layer(G.hydro, x - w / 2 - 0.35, x + w / 2 + 0.35, 0, 0.5, z + d / 2, z + d / 2 + 0.35, A.liner);
      layer(G.hydro, x - w / 2 - 0.35, x - w / 2, 0, 0.5, z - d / 2, z + d / 2, A.liner); layer(G.hydro, x + w / 2, x + w / 2 + 0.35, 0, 0.5, z - d / 2, z + d / 2, A.liner);
      var m = mesh(new THREE.PlaneGeometry(w, d), mat, true); m.rotation.x = -PI / 2; m.receiveShadow = true; put(G.hydro, m, x, 0.34, z);
    }
    pondAt(-41.4, 4.4, 8.2, 3.6, RAFF); pondAt(-31.0, 4.4, 9.2, 3.6, PLS);
    pipe(G.hydro, V(HEAPX + 5.8, 0.3, HEAPZ + 4.7), V(-26.0, 0.6, 2.4), 0.16, PLS); put(G.hydro, boxM(1.2, 0.7, 0.8, M.blue), -25.0, 0.75, 4.2); pipe(G.hydro, V(-26.4, 0.7, 4.2), V(-23.2, 0.7, 4.2), 0.14, PLS); pipe(G.hydro, V(-23.2, 0.7, 4.2), V(-22.4, 3.2, 0.6), 0.14, PLS);
    tube(G.hydro, [V(-45.4, 0.5, 3.0), V(-46.4, 0.8, 0.4), V(-42.0, 0.6, -5.8), V(-38.2, 2.6, -7.0), V(HEAPX - 4.5, 4.05, HEAPZ + 1.8)], 0.12, M.blue);
    // ---- solvent extraction: a mixer, then a long shallow settler where the oil floats up; the front wall is glass ----
    var mixers = [];
    function mixerSettler(x, name, aq) {
      var z0 = -4.6, z1 = 0.6, g = G.hydro, y0 = 1.5, yA = 2.55, yO = 3.35, W = 8.2, m0 = x, m1 = x + 1.9, s1 = x + W;
      for (var lx = x + 0.4; lx < s1; lx += 2.4) { put(g, boxM(0.45, y0, 0.45, M.concrete), lx, y0 / 2, z1 - 0.6); put(g, boxM(0.45, y0, 0.45, M.concrete), lx, y0 / 2, z0 + 0.6); }
      layer(g, x, s1, y0 - 0.15, y0, z0, z1, M.frame); layer(g, x, s1, y0, 3.75, z0 - 0.12, z0, A.tank);
      [x, m1, s1 - 0.12].forEach(function (q, i) { layer(g, q, q + 0.12, y0, i === 1 ? 3.45 : 3.75, z0, z1, A.tank); });
      layer(g, m1 + 0.12, s1 - 0.12, y0, yA, z0, z1 - 0.1, aq); layer(g, m1 + 0.12, s1 - 0.12, yA, yO, z0, z1 - 0.1, ORGANIC);
      var MIX = std(0xa09a4a, 0.4, 0); layer(g, x + 0.12, m1, y0, yO, z0, z1 - 0.12, MIX);
      var gl = mesh(new THREE.PlaneGeometry(W, 3.75 - y0), GLASS, true); put(g, gl, x + W / 2, (y0 + 3.75) / 2, z1);
      [x, m1, m1 + 2.1, m1 + 4.2, s1].forEach(function (q) { put(g, boxM(0.1, 3.75 - y0, 0.1, M.frame), q, (y0 + 3.75) / 2, z1 + 0.03); }); layer(g, x, s1, 3.7, 3.82, z1 - 0.06, z1 + 0.06, M.frame);
      [m1 + 0.9].forEach(function (q) { for (var i = 0; i < 9; i++) put(g, boxM(0.07, 2.0, 0.14, M.grey), q, 2.6, z0 + 0.4 + i * 0.6); });       // picket fence calms the flow
      var ro = new THREE.Group(); put(g, ro, x + 0.98, y0 + 0.4, z1 - 0.9); put(ro, cylM(0.06, 0.06, 3.4, M.steel, 10), 0, 1.7, 0); [0, 1].forEach(function (k) { put(ro, boxM(1.2, 0.16, 0.16, M.steel), 0, 0.3, 0).rotation.y = k * PI / 2; }); mixers.push(ro);
      put(g, boxM(0.6, 0.8, 0.6, M.blue), x + 0.98, 5.0, z1 - 0.9); layer(g, x, m1 + 0.12, 4.4, 4.55, z1 - 1.5, z1 - 0.3, M.frame); [x + 0.1, m1].forEach(function (q) { beam(g, V(q, 3.7, z1 - 1.4), V(q, 4.4, z1 - 1.4), 0.12, M.frame); beam(g, V(q, 3.7, z1 - 0.4), V(q, 4.4, z1 - 0.4), 0.12, M.frame); });
      return { x: x, m1: m1, s1: s1, yA: yA, z1: z1 };
    }
    var EXT = mixerSettler(-22.0, 'E', RAFF), STR = mixerSettler(-11.6, 'S', ELYTE_TOP);
    pipe(G.hydro, V(-13.8, 3.1, -4.0), V(-11.6, 3.1, -4.0), 0.2, ORGANIC); pipe(G.hydro, V(-13.8, 3.0, -2.2), V(-11.6, 3.0, -2.2), 0.2, ORGANIC);
    tube(G.hydro, [V(-3.5, 3.1, -3.6), V(-2.8, 4.4, -4.6), V(-6, 5.0, -6.0), V(-16, 5.0, -6.0), V(-21.4, 4.6, -5.4), V(-21.4, 3.4, -4.0)], 0.17, ORGANIC, 60);                // stripped oil goes back
    tube(G.hydro, [V(-3.4, 1.9, 0.0), V(-1.6, 1.7, 0.6), V(2, 0.7, 1.4), V(6.4, 0.7, 1.4), V(8.6, 0.8, -1.4)], 0.17, ELYTE_TOP);                                                // rich electrolyte to the tankhouse
    var sxDrops = swarm(G.hydro, 84, std(0xe08a1c, 0.3, 0)), sxCu = swarm(G.hydro, 60, std(0x1c86e8, 0.3, 0)), sxInfo = [], sxCi = [];
    for (var sx = 0; sx < 84; sx++) sxInfo.push({ x: rr(0, 1), k: rnd(), sp: rr(0.12, 0.26), r: rr(0.05, 0.1), w: rr(0, 6) }); for (var sc = 0; sc < 60; sc++) sxCi.push({ k: rnd(), y: rnd(), sp: rr(0.05, 0.08), w: rr(0, 6) });
    // organic and acid tanks behind, electrolyte filters on the way to the tankhouse
    [[-19.6, A.acid, A.orange], [-15.8, A.acid, A.orange], [-7.8, A.tank, ORGANIC]].forEach(function (p) { put(G.hydro, cylM(1.6, 1.6, 4.4, p[1], 34), p[0], 2.2, -11.6); put(G.hydro, mesh(new THREE.ConeGeometry(1.65, 0.5, 34), p[1]), p[0], 4.65, -11.6); hoop(G.hydro, p[0], 3.5, -11.6, 1.62, 0.08, p[2]); });
    [8.8, 11.4, 14.0].forEach(function (x, i) { legs(G.hydro, x, -2.2, 0.8, 1.3); domed(G.hydro, x, -2.2, 1.05, 1.7, 5.0, A.pvc); if (i) pipe(G.hydro, V(x - 2.6, 5.9, -2.2), V(x, 5.9, -2.2), 0.13, ELYTE_TOP); pipe(G.hydro, V(x, 5.4, -2.2), V(x, 5.9, -2.2), 0.13, ELYTE_TOP); });
    pipe(G.hydro, V(8.6, 0.8, -1.4), V(8.6, 5.9, -1.6), 0.13, ELYTE_TOP); tube(G.hydro, [V(14.0, 5.9, -2.2), V(16.2, 5.9, -2.2), V(16.8, 4.6, -1.6), V(17.8, 3.6, -1.0)], 0.13, ELYTE_TOP);
    put(G.hydro, boxM(3.2, 1.9, 1.6, M.grey), 10.6, 0.95, 4.0); for (var hx = 0; hx < 12; hx++) put(G.hydro, boxM(0.1, 1.7, 1.7, hx % 2 ? M.blue : M.light), 9.4 + hx * 0.22, 0.98, 4.0);        // plate heat exchanger

    /* ======================================================================
       FROM SCRAP: yard, cable granulator, lance furnace, top-blown rotary converter
       ====================================================================== */
    (function () {
      var n = 130, c = new THREE.Color(), heap = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 8, 1, true), std(0xffffff, 0.4, 0.7, { side: THREE.DoubleSide }), n);   // tubes and offcuts
      for (var i = 0; i < n; i++) {
        var a = rr(0, PI * 2), d = Math.sqrt(rnd()), x = -45.6 + Math.cos(a) * d * 3.3, z = -10.6 + Math.sin(a) * d * 2.6, y = 2.5 * Math.pow(1 - d, 1.1) * rnd() + 0.15;
        tQ.setFromEuler(new THREE.Euler(rr(0, 3), rr(0, 3), rr(0, 3))); tM.compose(tV.set(x, y, z), tQ, tV2.set(rr(0.1, 0.4), rr(0.7, 2.0), rr(0.1, 0.4))); heap.setMatrixAt(i, tM);
        heap.setColorAt(i, rnd() < 0.75 ? c.setHSL(rr(0.03, 0.07), rr(0.5, 0.7), rr(0.36, 0.55)) : rnd() < 0.5 ? c.setHSL(0.12, 0.6, 0.5) : c.setHSL(0.42, 0.25, 0.42));
      }
      heap.castShadow = heap.receiveShadow = true; G.scrap.add(heap);
      var coilM = [A.cu, A.cuDull, A.cu]; for (i = 0; i < 26; i++) { var t = mesh(new THREE.TorusGeometry(rr(0.35, 0.7), rr(0.05, 0.1), 7, 26), coilM[i % 3]); var a2 = rr(0, 6.28), d2 = rr(0.2, 1); put(G.scrap, t, -45.6 + Math.cos(a2) * d2 * 3.2, rr(0.3, 1.0) + 1.5 * (1 - d2), -10.2 + Math.sin(a2) * d2 * 2.4); t.rotation.set(rr(0, 3), rr(0, 3), 0); }
      var BALE = tex(makeCanvas(128, 128, function (g, w, h) { g.fillStyle = '#a65f3c'; g.fillRect(0, 0, w, h); for (var i = 0; i < 700; i++) { g.strokeStyle = ['#d98a5a', '#8a4a30', '#e8a878', '#b86a44', '#6d3a28'][Math.floor(rnd() * 5)]; g.lineWidth = rr(1, 3); g.beginPath(); var x = rr(0, w), y = rr(0, h); g.moveTo(x, y); g.quadraticCurveTo(x + rr(-14, 14), y + rr(-14, 14), x + rr(-22, 22), y + rr(-22, 22)); g.stroke(); } }));
      var bale = std(0xffffff, 0.45, 0.55, { map: BALE });
      [[-40.6, 0, -11.4], [-38.9, 0, -11.4], [-37.2, 0, -11.4], [-39.7, 1.3, -11.4], [-38.0, 1.3, -11.4]].forEach(function (p) { var b = boxM(1.6, 1.25, 1.5, bale); put(G.scrap, b, p[0], p[1] + 0.63, p[2]); b.rotation.y = rr(-0.06, 0.06); });
      // big bags of circuit boards
      var PCB = tex(makeCanvas(128, 128, function (g, w, h) { g.fillStyle = '#1f5a34'; g.fillRect(0, 0, w, h); for (var i = 0; i < 260; i++) { g.fillStyle = ['#2f7a48', '#174428', '#c9a23a', '#1a1c1f', '#d5dadd', '#8a8f93'][Math.floor(rnd() * 6)]; g.save(); g.translate(rr(0, w), rr(0, h)); g.rotate(rr(0, 3)); g.fillRect(-4, -3, rr(3, 12), rr(2, 8)); g.restore(); } })), pcb = std(0xffffff, 0.6, 0.2, { map: PCB });
      [[-47.6, -4.6], [-45.7, -4.6], [-43.8, -4.6]].forEach(function (p) { put(G.scrap, boxM(1.5, 1.2, 1.5, M.white), p[0], 0.6, p[1]); var t = mesh(new THREE.SphereGeometry(0.74, 16, 6, 0, PI * 2, 0, PI / 2), pcb); t.scale.y = 0.5; put(G.scrap, t, p[0], 1.18, p[1]); });
    })();
    // ---- cable granulator: chop, then separate copper from plastic by weight ----
    conveyor(G.scrap, V(-47.6, 0.6, 3.8), V(-44.6, 3.2, 3.8), 0.8, A.plastic, { speed: 0.9, geo: new THREE.CylinderGeometry(0.07, 0.07, 0.7, 7), gap: 0.3 });
    put(G.scrap, boxM(2.3, 2.1, 2.1, A.green), -43.4, 1.35, 3.8); funnel(G.scrap, -43.7, 3.1, 3.8, 1.2, 0.8, 1.2, A.green);
    var chop = new THREE.Group(); put(G.scrap, chop, -43.4, 1.5, 4.92); (function () { var w = cylM(0.7, 0.7, 0.16, M.dark, 28); w.rotation.x = PI / 2; chop.add(w); for (var i = 0; i < 3; i++) { var b = boxM(1.25, 0.14, 0.2, M.yellow); b.rotation.z = i * PI / 3; b.position.z = 0.02; chop.add(b); } })();
    conveyor(G.scrap, V(-42.0, 0.9, 3.8), V(-40.2, 2.6, 3.8), 0.8, A.cu, { speed: 1.0, geo: new THREE.BoxGeometry(0.12, 0.06, 0.12), gap: 0.12 });
    var table = new THREE.Group(); put(G.scrap, table, -38.7, 2.1, 3.8); put(table, boxM(2.6, 0.16, 1.7, M.steel), 0, 0, 0).rotation.z = -0.16; put(table, boxM(2.6, 0.3, 0.08, M.teal), 0, 0.1, 0.86).rotation.z = -0.16; put(G.scrap, boxM(2.2, 1.2, 1.4, M.dark), -38.7, 0.8, 3.8);
    var granM = std(0xe39a66, 0.4, 0.75); pile(G.scrap, -35.7, 4.6, 1.25, 1.3, granM, 1.1); pile(G.scrap, -32.8, 4.6, 1.1, 1.1, A.plastic, 1.1);
    var grains = swarm(G.scrap, 60, granM, new THREE.BoxGeometry(1, 0.6, 1)), chaff = swarm(G.scrap, 40, A.plastic, new THREE.BoxGeometry(1, 0.6, 1)), grInfo = []; for (var gi = 0; gi < 60; gi++) grInfo.push({ k: rnd(), z: rr(-0.6, 0.6), s: rr(0.07, 0.13) });
    conveyor(G.scrap, V(-35.6, 0.8, -8.6), V(-29.0, 9.6, -5.0), 0.9, A.cuDull, { speed: 1.2, geo: new THREE.BoxGeometry(0.34, 0.14, 0.26) });

    // ---- top-submerged-lance furnace: a tall pot, the lance blows into the bath from above; cut open in front ----
    var TSX = -26.2, TSZ = -3.4, TSR = 1.95, TY0 = 2.0, TBTH = 4.6;
    var tsBath, tsCu, lanceT;
    (function () {
      var g = G.scrap, y1 = 11.4, h = y1 - TY0;
      put(g, cylM(TSR + 0.4, TSR + 0.4, 0.5, M.concrete, 36), TSX, 0.25, TSZ); legs(g, TSX, TSZ, TSR * 0.9, TY0, M.frame); put(g, cylM(TSR + 0.05, TSR + 0.05, 0.6, A.brickIn, 40), TSX, TY0 + 0.1, TSZ);
      put(g, mesh(new THREE.CylinderGeometry(TSR - 0.32, TSR - 0.32, h, 36, 1, true, PI / 2, PI), SHAFTIN), TSX, (TY0 + y1) / 2, TSZ);
      put(g, mesh(new THREE.CylinderGeometry(TSR, TSR, h, 36, 1, true, PI / 2, PI), M.shell), TSX, (TY0 + y1) / 2, TSZ);
      [-1, 1].forEach(function (s) { put(g, boxM(0.34, h, 0.1, A.brickIn), TSX + s * (TSR - 0.16), (TY0 + y1) / 2, TSZ + 0.03); put(g, boxM(0.1, h, 0.14, M.shell), TSX + s * (TSR + 0.02), (TY0 + y1) / 2, TSZ + 0.04); });
      put(g, cylM(TSR + 0.1, TSR + 0.1, 0.3, M.shell, 36), TSX, y1 + 0.15, TSZ);
      tsCu = put(g, mesh(new THREE.CylinderGeometry(TSR - 0.33, TSR - 0.33, 0.7, 36, 1, false, PI / 2, PI), CUL, true), TSX, TY0 + 0.75, TSZ); put(g, mesh(new THREE.PlaneGeometry((TSR - 0.33) * 2, 0.7), CUL, true), TSX, TY0 + 0.75, TSZ + 0.01);
      tsBath = put(g, mesh(new THREE.CylinderGeometry(TSR - 0.33, TSR - 0.33, TBTH - TY0 - 1.1, 36, 1, false, PI / 2, PI), SLAGL, true), TSX, (TY0 + 1.1 + TBTH) / 2, TSZ); put(g, mesh(new THREE.PlaneGeometry((TSR - 0.33) * 2, TBTH - TY0 - 1.1), SLAGL, true), TSX, (TY0 + 1.1 + TBTH) / 2, TSZ + 0.012);
      // tower for the lance
      [[-2.3, -2.0], [2.3, -2.0]].forEach(function (c) { beam(g, V(TSX + c[0], 0, TSZ + c[1]), V(TSX + c[0], 18.4, TSZ + c[1]), 0.26, M.light); }); [6, 11.6, 15, 18.3].forEach(function (y) { beam(g, V(TSX - 2.3, y, TSZ - 2.0), V(TSX + 2.3, y, TSZ - 2.0), 0.2, M.light); });
      beam(g, V(TSX - 2.3, 11.6, TSZ - 2), V(TSX + 2.3, 15, TSZ - 2), 0.1, M.light); beam(g, V(TSX + 2.3, 15, TSZ - 2), V(TSX - 2.3, 18.3, TSZ - 2), 0.1, M.light);
      gasPipe(g, V(TSX + 1.2, 11.7, TSZ - 0.9), V(TSX + 3.0, 14.2, TSZ - 3.4), 0.62, '#d9dcde', '#b9896a'); gasPipe(g, V(TSX + 3.0, 14.2, TSZ - 3.4), V(-16.6, 11.0, -12.0), 0.62, '#d9dcde', '#b9896a');
    })();
    lanceT = new THREE.Group(); G.scrap.add(lanceT); put(lanceT, cylM(0.14, 0.14, 12.6, M.steel, 14), 0, 6.3, 0); put(lanceT, boxM(0.9, 0.7, 0.9, M.yellow), 0, 12.4, 0); pipe(lanceT, V(0.3, 12.6, 0), V(2.0, 13.4, -1.6), 0.13, A.green);
    var tsBub = swarm(G.scrap, 46, new THREE.MeshBasicMaterial({ color: 0xffc27a, transparent: true, opacity: 0.8 })), tsInfo = []; for (var tb = 0; tb < 46; tb++) tsInfo.push({ a: rr(-1, 1), k: rnd(), sp: rr(0.7, 1.4), r: rr(0.06, 0.15) });
    var tsSparks = sparks(G.scrap, 60, { origin: V(TSX, TBTH, TSZ + 0.3), dir: V(0, 1, 0), spread: 0.7, speed: 6, life: 1.0, size: 0.3 }), tsGlow = put(G.scrap, sprite('#ff8a34', 5.4, 0.5), TSX, 5.4, TSZ + 0.8);
    runner(G.scrap, V(TSX + 1.5, 2.85, TSZ + 0.8), V(MX - 0.2, 2.55, MZ - 0.5), 0.42, CUL); runner(G.scrap, V(TSX - 1.0, 3.6, TSZ + 0.6), V(TSX - 1.9, 2.75, 3.3), 0.4, SLAGL);
    var potS = slagPot(G.scrap, TSX - 2.1, 4.3), tsTap = makeStream(G.scrap, 0.13, CU_STREAM, '#ffa050'), tsSlag = makeStream(G.scrap, 0.13, SLAG_STREAM, '#ff7a2a');
    // bag filter: the dust holds zinc, lead and tin
    var dustFume = (function () {
      var g = G.scrap, z = -12.4; layer(g, -16.8, -9.6, 5.6, 10.4, z - 1.4, z + 1.4, M.clad); layer(g, -17.0, -9.4, 10.4, 10.65, z - 1.5, z + 1.5, M.frame); layer(g, -17.0, -9.4, 5.35, 5.6, z - 1.5, z + 1.5, M.frame);
      for (var i = 0; i < 5; i++) funnel(g, -16.0 + i * 1.42, 4.7, z, 0.95, 0.2, 1.3, M.grey); [[-16.6, 1.2], [-9.8, 1.2], [-16.6, -1.2], [-9.8, -1.2]].forEach(function (c) { beam(g, V(c[0], 0, z + c[1]), V(c[0], 5.4, z + c[1]), 0.24, M.frame); });
      put(g, cylM(0.6, 0.78, 19, M.light, 22), -6.6, 9.5, z - 0.6); stackBands(g, -6.6, z - 0.6, 19, 0.64); pipe(g, V(-9.6, 9.0, z), V(-6.6, 9.0, z - 0.6), 0.42, M.light);
      [-15.2, -13.6, -12.0].forEach(function (x) { put(g, boxM(1.2, 1.1, 1.2, M.white), x, 0.55, -10.2); var t = mesh(new THREE.SphereGeometry(0.58, 14, 6, 0, PI * 2, 0, PI / 2), std(0xcfc8b8, 0.95, 0)); t.scale.y = 0.4; put(g, t, x, 1.08, -10.2); });
      return smoke(g, V(-6.6, 19.3, z - 0.6), { n: 6, life: 8, rise: 6, spread: 1.2, size: 2.6, opacity: 0.18, windX: 0.9 });
    })();
    // ---- top-blown rotary converter: spins round its own axis while a lance blows on the metal ----
    var TRX = -10.0, TRY = 4.0, TRZ = -1.5, trTilt = new THREE.Group(), trSpin = new THREE.Group(); put(G.scrap, trTilt, TRX, TRY, TRZ); trTilt.add(trSpin);
    (function () {
      var sh = lathe([[0, -2.1], [1.15, -2.1], [1.7, -1.6], [1.7, 0.9], [1.0, 2.1], [0.9, 2.1]], M.shell, 40); sh.rotation.z = PI / 2; trSpin.add(sh);
      var inn = new THREE.Mesh(new THREE.LatheGeometry([[0, -1.8], [1.4, -1.4], [1.42, 0.8], [0.88, 2.09]].map(function (p) { return new THREE.Vector2(p[0], p[1]); }), 36), INNER); inn.rotation.z = PI / 2; trSpin.add(inn);
      [-1.2, 0.4].forEach(function (x) { var r = cylM(1.88, 1.88, 0.28, M.dark, 44); r.rotation.z = PI / 2; put(trSpin, r, -x, 0, 0); });
      for (var i = 0; i < 18; i++) { var a = i / 18 * PI * 2, b = boxM(0.3, 0.16, 0.16, M.steel); put(trSpin, b, 0.35, Math.cos(a) * 1.74, Math.sin(a) * 1.74); b.rotation.x = a; }
      put(trTilt, boxM(3.4, 0.3, 0.4, A.navy), 0.5, -1.2, 1.7); put(trTilt, boxM(3.4, 0.3, 0.4, A.navy), 0.5, -1.2, -1.7); put(trTilt, boxM(0.4, 2.8, 3.8, A.navy), 2.45, 0, 0); put(trTilt, boxM(0.8, 1.0, 1.0, M.blue), 3.0, 0, 0);
      [-2.25, 2.25].forEach(function (z) { put(G.scrap, boxM(1.5, 3.6, 0.5, M.concrete), TRX + 0.5, 1.8, TRZ + z); }); put(G.scrap, boxM(5.0, 0.4, 5.0, M.concrete), TRX + 0.6, 0.2, TRZ);
      put(G.scrap, cylM(0.7, 0.7, 0.36, M.steel, 24), TRX + 0.5, 3.8, TRZ + 2.55).rotation.x = PI / 2;
    })();
    var trLance = new THREE.Group(); G.scrap.add(trLance); (function () { var l = cylM(0.1, 0.1, 5.0, M.steel, 12); l.rotation.z = PI / 2; put(trLance, l, -2.5, 0, 0); put(trLance, boxM(0.8, 0.7, 0.7, M.yellow), -5.0, 0, 0); })();
    beam(G.scrap, V(-18.8, 0, TRZ - 1.8), V(-18.8, 9.4, TRZ - 1.8), 0.3, M.frame); beam(G.scrap, V(-18.8, 9.2, TRZ - 1.8), V(-17.0, 7.6, TRZ), 0.18, M.frame);
    var trGlow = put(G.scrap, sprite('#ff9a40', 4.0, 0.8), -12.2, 5.1, TRZ + 0.5), trPour = makeStream(G.scrap, 0.15, CU_STREAM, '#ffb060'), trFume = smoke(G.scrap, V(-12.2, 5.4, TRZ), { n: 9, life: 2.2, rise: 3.0, spread: 0.6, size: 1.7, opacity: 0.5, windX: -0.1, color: '#dcd8d0', map: PUFF });
    funnel(G.scrap, -12.6, 8.6, TRZ - 1.6, 1.6, 0.6, 1.3, M.grey); pipe(G.scrap, V(-12.6, 9.0, TRZ - 1.6), V(-12.8, 9.6, -11.0), 0.45, M.grey);

    /* ======================================================================
       SULPHIDE ORE AND SCRAP: ladle and crane, anode furnace, casting wheel
       ====================================================================== */
    var tapCrane = makeCrane(G.fire), cru = new THREE.Group(), cruBody = new THREE.Group(); G.fire.add(cru); put(cru, cruBody, 0, 1.5, 0);
    (function () {
      cruBody.add(lathe([[0, -1.5], [0.95, -1.5], [1.08, -1.38], [1.14, 0.4], [1.22, 0.48], [1.22, 0.6], [1.02, 0.6], [0.98, -1.2], [0, -1.2]], M.ladle, 32));
      [-1.0, -0.1].forEach(function (y) { hoop(cruBody, 0, y, 0, 1.13, 0.06, M.dark); });
      [-1, 1].forEach(function (k) { var tr = cylM(0.15, 0.15, 0.4, M.steel, 12); tr.rotation.z = PI / 2; put(cruBody, tr, k * 1.24, 0, 0); beam(cru, V(k * 1.42, 1.5, 0), V(k * 1.42, 3.7, 0), 0.12, M.dark); });
      beam(cru, V(-1.5, 3.7, 0), V(1.5, 3.7, 0), 0.24, M.dark);
    })();
    var LADLEM = hot(2.0, 0xff6a1c, CUTEX), cruMetal = mesh(new THREE.CircleGeometry(1.0, 32), LADLEM, true); cruMetal.rotation.x = -PI / 2; cru.add(cruMetal);
    var cruGlow = sprite('#ff9040', 3.0, 0.6); cru.add(cruGlow); var cruPour = makeStream(G.fire, 0.15, MATTE_STREAM, '#ffa050');
    // ---- anode furnace: takes the last sulphur out with air, then the oxygen with gas ----
    var AFX = -3.3, AFY = 3.5, AFZ = -1.9, af = drum(G.fire, AFX, AFY, AFZ, 1.6, 5.2, 3.0, std(0x6b5148, 0.55, 0.4));
    mouth(af, 1.4, 0.5, 1.0); var afBath = af.bath(-1.6, -0.15, CUB);
    (function () {
      var b = cylM(0.24, 0.34, 1.0, A.red, 18); b.rotation.z = PI / 2; put(af.roll, b, -3.0, 0.2, 0); pipe(G.fire, V(AFX - 3.5, 3.7, AFZ), V(AFX - 3.5, 0.6, AFZ - 1.6), 0.12, M.yellow);
      var gear = cylM(1.82, 1.82, 0.18, M.dark, 44); gear.rotation.z = PI / 2; put(af.roll, gear, 2.3, 0, 0);
      for (var i = 0; i < 2; i++) { var t = cylM(0.07, 0.07, 0.7, M.steel, 10); t.rotation.x = PI / 2; put(af.roll, t, -0.6 + i * 1.2, -0.5, -1.7); }
    })();
    var afFlame = mesh(new THREE.ConeGeometry(0.5, 1.7, 18, 1, true), FLAME.clone(), true); afFlame.material.color.setRGB(1.0, 0.72, 0.36); put(G.fire, afFlame, AFX, 6.2, AFZ); var afGlow = put(G.fire, sprite('#ffb468', 3.2, 0.7), AFX, 5.6, AFZ + 0.5);
    var afBub = swarm(G.fire, 36, new THREE.MeshBasicMaterial({ color: 0xffe2b0, transparent: true, opacity: 0.8 })), afInfo = []; for (var ab = 0; ab < 36; ab++) afInfo.push({ x: (ab % 2 ? 0.6 : -0.6) + rr(-0.12, 0.12), k: rnd(), sp: rr(0.5, 1.0), r: rr(0.05, 0.1), z: rr(0.3, 1.0) });
    // launder from the furnace behind Jerry to the casting wheel
    var WX = 12.0, WZ = 0.9, WR = 3.35, WY = 1.9, NM = 16;
    runner(G.fire, V(AFX + 2.7, 3.35, AFZ + 0.9), V(5.2, 3.05, WZ - 0.2), 0.5, CUL); runner(G.fire, V(5.2, 3.05, WZ - 0.2), V(WX - WR - 0.35, 2.95, WZ), 0.5, CUL);
    [1.6, 5.4, 7.4].forEach(function (x) { beam(G.fire, V(x, 0, WZ - 0.4), V(x, 2.85, WZ - 0.4), 0.2, M.frame); });
    var spoon = new THREE.Group(); put(G.fire, spoon, WX - WR - 0.1, 2.85, WZ); put(spoon, boxM(0.95, 0.4, 0.9, M.brick), 0, 0, 0); put(spoon, boxM(0.75, 0.06, 0.7, CUL), 0, 0.2, 0);
    var spoonPour = makeStream(G.fire, 0.08, CU_STREAM, '#ffb060');
    // the wheel: sixteen copper moulds, one is filled, the others cool on the way round
    var wheel = new THREE.Group(); put(G.fire, wheel, WX, WY, WZ);
    var ANODE = (function () {            // an anode: a plate with two ears to hang it by
      var s = new THREE.Shape(); s.moveTo(-0.46, -0.5); s.lineTo(0.46, -0.5); s.lineTo(0.46, 0.34); s.lineTo(0.66, 0.34); s.lineTo(0.66, 0.5); s.lineTo(-0.66, 0.5); s.lineTo(-0.66, 0.34); s.lineTo(-0.46, 0.34); s.lineTo(-0.46, -0.5);
      var g = new THREE.ExtrudeGeometry(s, { depth: 0.09, bevelEnabled: false }); g.rotateX(-PI / 2); return g;
    })();
    var wAnodes = [];
    (function () {
      put(G.fire, cylM(0.9, 1.1, 1.5, M.concrete, 30), WX, 0.75, WZ); var ring = mesh(new THREE.TorusGeometry(WR - 0.55, 0.13, 8, 60), M.frame); ring.rotation.x = PI / 2; put(wheel, ring, 0, -0.22, 0);
      put(wheel, cylM(0.75, 0.75, 0.5, M.teal, 30), 0, -0.1, 0);
      for (var i = 0; i < NM; i++) {
        var a = i / NM * PI * 2, arm = new THREE.Group(); wheel.add(arm); arm.rotation.y = a;
        beam(arm, V(0.6, -0.2, 0), V(WR - 0.9, -0.2, 0), 0.12, M.teal);
        put(arm, boxM(1.35, 0.24, 1.16, A.cuDark), WR - 0.6, -0.02, 0);
        var mt = std(0xb8674a, 0.5, 0.5); mt.emissive = new THREE.Color(0xff5a14); mt.emissiveIntensity = 0;
        var an = mesh(ANODE, mt); an.rotation.y = -PI / 2; an.scale.set(0.8, 1, 1.05); put(arm, an, WR - 0.6, 0.11, 0); wAnodes.push({ m: an, mat: mt, arm: arm });
      }
      // cooling hood over the back of the wheel
      var hood = mesh(new THREE.CylinderGeometry(WR + 0.45, WR + 0.45, 1.3, 40, 1, true, PI * 0.72, PI * 0.56), M.light); hood.material.side = THREE.DoubleSide; put(G.fire, hood, WX, WY + 1.0, WZ);
      var lid = mesh(new THREE.RingGeometry(WR - 1.5, WR + 0.45, 40, 1, PI * 0.22, PI * 0.56), M.light); lid.rotation.x = -PI / 2; put(G.fire, lid, WX, WY + 1.65, WZ);
      // take-off arm and water tank
      put(G.fire, boxM(1.9, 1.5, 2.2, M.teal), 16.1, 0.75, 4.7); var w = mesh(new THREE.PlaneGeometry(1.7, 2.0), WATER, true); w.rotation.x = -PI / 2; put(G.fire, w, 16.1, 1.42, 4.7);
      put(G.fire, cylM(0.35, 0.45, 3.4, M.yellow, 20), 16.4, 1.7, 2.4);
      for (var k = 0; k < 4; k++) { var h = mesh(ANODE, A.cuDull); h.rotation.x = PI / 2; h.rotation.y = 0; h.scale.set(0.95, 1, 1); put(G.fire, h, 16.1, 1.5, 4.1 + k * 0.32); }
    })();
    var wheelSteam = [0, 1, 2].map(function (i) { return smoke(G.fire, V(WX - 1.8 + i * 1.8, WY + 1.6, WZ - 2.7), { n: 7, life: 2.8, rise: 3.2, spread: 0.8, size: 1.8, opacity: 0.5, windX: 0.3, color: '#e4eaed', map: PUFF }); });
    var takeArm = new THREE.Group(); put(G.fire, takeArm, 16.4, 3.5, 2.4); beam(takeArm, V(0, 0, 0), V(-2.5, 0, 0), 0.24, M.yellow); var takeRod = new THREE.Group(); put(takeArm, takeRod, -2.4, 0, 0); put(takeRod, cylM(0.07, 0.07, 1.2, M.steel, 10), 0, -0.5, 0); put(takeRod, boxM(0.9, 0.1, 0.14, M.dark), 0, -1.1, 0);
    var takeAnode = mesh(ANODE, wAnodes[0].mat.clone()); takeAnode.position.y = -1.25; takeRod.add(takeAnode);

    /* ======================================================================
       THE TANKHOUSE: electrorefining (cast anodes) or electrowinning (lead anodes)
       ====================================================================== */
    var TX0 = 18.6, TX1 = 28.6, TZ = 2.9, TZW = 2.0, TYB = 0.7, TYT = 3.55, NP = 7, PITCH = 1.24, PX0 = TX0 + 0.72;     // the front cell, with a glass wall
    // the back rows: cells full of plates, only the hanger bars show
    (function () {
      var bars = new THREE.InstancedMesh(UNIT_BOX, A.cu, 3 * 34), k = 0; bars.castShadow = true;
      [-0.6, -3.5, -6.4].forEach(function (z) {
        layer(G.both, TX0 - 0.2, TX1 + 0.2, 0, 3.0, z - 1.15, z + 1.15, M.concrete); layer(G.both, TX0, TX1, 3.0, 3.06, z - 0.95, z + 0.95, ELYTE_TOP);
        [-1.05, 1.05].forEach(function (d) { layer(G.both, TX0 - 0.1, TX1 + 0.1, 3.0, 3.16, z + d - 0.12, z + d + 0.12, A.cu); });
        for (var i = 0; i < 34; i++) { tM.compose(tV.set(TX0 + 0.25 + i * 0.288, 3.24, z), Q0, tV2.set(0.09, 0.14, 2.2)); bars.setMatrixAt(k++, tM); }
      });
      G.both.add(bars);
      layer(G.both, TX0 - 0.3, TX1 + 0.3, 0, TYB - 0.12, TZ - TZW / 2 - 0.2, TZ + TZW / 2 + 0.2, M.concrete); layer(G.both, TX0 - 0.1, TX1 + 0.1, TYB - 0.12, TYB, TZ - TZW / 2, TZ + TZW / 2, A.pvc);
      layer(G.both, TX0 - 0.2, TX0, TYB - 0.12, TYT, TZ - TZW / 2 - 0.1, TZ + TZW / 2 + 0.05, A.pvc); layer(G.both, TX1, TX1 + 0.2, TYB - 0.12, TYT, TZ - TZW / 2 - 0.1, TZ + TZW / 2 + 0.05, A.pvc); layer(G.both, TX0, TX1, TYB, TYT, TZ - TZW / 2 - 0.12, TZ - TZW / 2, A.navy);
      layer(G.both, TX0 - 0.1, TX1 + 0.1, TYT, TYT + 0.16, TZ - TZW / 2 - 0.12, TZ - TZW / 2 + 0.1, A.cu);
      // rectifier and copper busbars
      layer(G.both, 19.2, 22.6, 0, 3.4, -11.8, -9.6, M.clad); layer(G.both, 19.1, 22.7, 3.4, 3.6, -11.9, -9.5, M.grey); [-0.25, 0.25].forEach(function (d) { beam(G.both, V(21.0 + d * 2, 3.6, -9.8), V(21.0 + d * 2, 4.4, -9.8), 0.18, A.cu); beam(G.both, V(21.0 + d * 2, 4.4, -9.8), V(21.0 + d * 2, 3.3, -7.5), 0.18, A.cu); });
    })();
    var elGlass = mesh(new THREE.PlaneGeometry(TX1 - TX0, TYT - TYB - 0.1), GLASS, true), elyte = mesh(new THREE.BoxGeometry(TX1 - TX0 - 0.02, TYT - TYB - 0.35, TZW - 0.06), ELYTE, true); elyte.renderOrder = 2;
    put(G.both, elyte, (TX0 + TX1) / 2, TYB + (TYT - TYB - 0.35) / 2, TZ); put(G.both, elGlass, (TX0 + TX1) / 2, (TYB + TYT) / 2, TZ + TZW / 2 + 0.02); elGlass.renderOrder = 3;
    var erAn = [], erCa = [], ewCa = [];
    for (var pl = 0; pl <= NP; pl++) {
      var px = PX0 + pl * PITCH;
      [[G.fire, erCa, A.cu], [G.hydro, ewCa, A.cu]].forEach(function (p) {
        if (p[0] === G.hydro) put(p[0], boxM(0.05, 2.35, 1.6, A.inox), px, 2.25, TZ);                               // steel blank, copper grows on both faces
        var c = boxM(1, 2.0, 1.55, p[2]); put(p[0], c, px, 2.05, TZ); p[1].push(c); put(p[0], boxM(0.12, 0.14, 2.2, p[0] === G.hydro ? A.inox : A.cu), px, TYT + 0.22, TZ); put(p[0], boxM(0.05, 0.6, 0.9, p[0] === G.hydro ? A.inox : A.cu), px, 3.3, TZ);
      });
      if (pl < NP) {
        var ax = px + PITCH / 2, an1 = boxM(1, 1.95, 1.5, A.cuDull); put(G.fire, an1, ax, 2.08, TZ); erAn.push(an1); put(G.fire, boxM(0.2, 0.2, 2.2, A.cuDull), ax, TYT + 0.18, TZ); put(G.fire, boxM(0.18, 0.55, 1.3, A.cuDull), ax, 3.25, TZ);
        put(G.hydro, boxM(0.12, 2.2, 1.5, A.lead), ax, 2.2, TZ); put(G.hydro, boxM(0.14, 0.16, 2.2, A.cu), ax, TYT + 0.2, TZ);
      }
    }
    var slimeBed = layer(G.fire, TX0, TX1, TYB, TYB + 0.16, TZ - TZW / 2, TZ + TZW / 2 - 0.05, A.slime);
    var IONM = std(0x5cb8ff, 0.3, 0), ions = swarm(G.both, 126, IONM), ionInfo = [], slimes = swarm(G.fire, 60, A.slime), slInfo = [], o2 = swarm(G.hydro, 110, BUBBLE), o2Info = [];
    for (var io = 0; io < 126; io++) ionInfo.push({ c: io % (NP * 2), k: rnd(), y: rr(1.25, 2.9), sp: rr(0.18, 0.34), z: rr(-0.1, 0.12) + 0.82 }); for (var sl2 = 0; sl2 < 60; sl2++) slInfo.push({ c: sl2 % NP, k: rnd(), y: rr(1.2, 2.9), s: rnd() < 0.5 ? -1 : 1, sp: rr(0.1, 0.2), r: rr(0.025, 0.05) });
    for (var o2i = 0; o2i < 110; o2i++) o2Info.push({ c: o2i % NP, k: rnd(), s: rnd() < 0.5 ? -1 : 1, sp: rr(0.35, 0.8), r: rr(0.02, 0.05), w: rr(0, 6) });
    var mist = smoke(G.hydro, V(23.6, 3.8, TZ), { n: 8, life: 3.4, rise: 1.6, spread: 4.2, size: 2.0, opacity: 0.2, windX: 0.1, color: '#dfe9ee', map: PUFF });
    // finished cathodes: washed, stacked and strapped
    (function () { [[31.9, 5.4, 16], [34.0, 5.4, 11]].forEach(function (p) { put(G.both, boxM(1.5, 0.14, 1.5, M.rust), p[0], 0.07, p[1]); for (var i = 0; i < p[2]; i++) { var c = boxM(1.5, 0.075, 1.5, A.cu); put(G.both, c, p[0] + rr(-0.03, 0.03), 0.2 + i * 0.09, p[1] + rr(-0.03, 0.03)); } }); })();
    // slimes: gold, silver, selenium and tellurium end up here
    (function () {
      var g = G.fire; put(g, boxM(2.4, 0.14, 1.4, M.rust), 21.0, 0.07, 6.4); put(g, cylM(0.5, 0.5, 1.05, M.blue, 26), 20.4, 0.68, 6.4); put(g, cylM(0.46, 0.46, 0.08, A.slime, 26), 20.4, 1.22, 6.4);
      function bar(x, y, z, m) { var b = mesh(new THREE.CylinderGeometry(0.2, 0.27, 0.22, 4, 1), m); b.rotation.y = PI / 4; b.scale.set(1.9, 1, 0.85); return put(g, b, x, y, z); }
      bar(21.35, 0.26, 6.7, A.gold); bar(21.35, 0.26, 6.15, A.silver); bar(21.9, 0.26, 6.4, A.silver).rotation.y = PI / 4; bar(21.5, 0.49, 6.42, A.gold);
    })();
    // crane with a rack of cathodes
    var cathCrane = makeCrane(G.both, A.navy), rack = new THREE.Group(); G.both.add(rack); put(rack, boxM(2.9, 0.26, 0.4, M.dark), 0, 0, 0); [-1.2, 1.2].forEach(function (x) { put(rack, boxM(0.14, 0.14, 1.9, M.dark), x, -0.14, 0); });
    var rackPlates = new THREE.Group(); rack.add(rackPlates); for (var rp = 0; rp < 8; rp++) { put(rackPlates, boxM(0.08, 2.0, 1.55, A.cu), -1.12 + rp * 0.32, -1.5, 0); put(rackPlates, boxM(0.1, 0.12, 2.0, A.cu), -1.12 + rp * 0.32, -0.36, 0); }

    /* ======================================================================
       WIRE ROD: shaft furnace, casting wheel with its steel belt, rolling mill, coiler
       ====================================================================== */
    var SFX = 33.0, SFZ = -5.0;
    (function () {
      var g = G.rod; legs(g, SFX, SFZ, 1.35, 5.4, M.frame); put(g, cylM(1.35, 1.35, 6.2, A.tank, 34), SFX, 8.6, SFZ); put(g, cylM(1.35, 0.7, 0.9, A.tank, 34), SFX, 5.05, SFZ); [6.2, 7.6, 9.0, 10.4].forEach(function (y) { hoop(g, SFX, y, SFZ, 1.38, 0.08, M.dark); });
      for (var i = 0; i < 10; i++) { var a = i / 10 * PI * 2; [6.0, 7.0].forEach(function (y) { var b = cylM(0.09, 0.12, 0.5, A.red, 10); b.rotation.z = -PI / 2; var h = new THREE.Group(); put(h, b, 1.5, 0, 0); h.rotation.y = -a; put(g, h, SFX, y, SFZ); }); }     // rows of gas burners
      put(g, cylM(1.45, 1.45, 0.2, M.frame, 34), SFX, 11.7, SFZ); put(g, cylM(0.5, 0.5, 1.9, M.light, 20), SFX + 0.6, 12.7, SFZ - 0.4);
      beam(g, V(31.2, 0, SFZ + 1.7), V(31.9, 12.4, SFZ + 1.2), 0.18, M.yellow); beam(g, V(32.0, 0, SFZ + 1.7), V(32.7, 12.4, SFZ + 1.2), 0.18, M.yellow);
      // holding furnace on its stand
      [35.2, 37.0].forEach(function (x) { [-1.0, 1.0].forEach(function (z) { beam(g, V(x, 0, -2.6 + z), V(x, 4.1, -2.6 + z), 0.22, M.frame); }); }); layer(g, 34.7, 37.5, 4.0, 4.15, -3.9, -1.3, M.frame);
      var h = cylM(1.0, 1.0, 2.6, M.shell, 32); h.rotation.z = PI / 2; put(g, h, 36.1, 5.15, -2.6); [-0.8, 0.8].forEach(function (d) { var r = cylM(1.1, 1.1, 0.2, M.steel, 34); r.rotation.z = PI / 2; put(g, r, 36.1 + d, 5.15, -2.6); });
    })();
    runner(G.rod, V(SFX + 0.6, 5.05, SFZ + 0.6), V(35.2, 6.35, -3.0), 0.01, CUL).visible = false;
    runner(G.rod, V(SFX + 0.5, 4.75, SFZ + 0.7), V(35.0, 4.6, -1.5), 0.42, CUL); var sfGlow = put(G.rod, sprite('#ff9a40', 2.4, 0.7), SFX + 0.5, 4.9, SFZ + 1.2), skip = new THREE.Group(); G.rod.add(skip); put(skip, boxM(1.2, 0.12, 1.2, M.dark), 0, 0, 0); for (var sk = 0; sk < 5; sk++) put(skip, boxM(1.1, 0.07, 1.1, A.cu), 0, 0.12 + sk * 0.09, 0);
    var CWX = 40.0, CWY = 2.75, CWZ = -1.5, CWR = 1.65;
    runner(G.rod, V(35.0, 4.6, -1.5), V(37.9, 4.55, CWZ), 0.42, CUL); put(G.rod, boxM(0.9, 0.5, 0.8, M.brick), 38.2, 4.5, CWZ); put(G.rod, boxM(0.7, 0.06, 0.6, CUL), 38.2, 4.76, CWZ); beam(G.rod, V(38.0, 0, CWZ - 0.7), V(38.0, 4.3, CWZ - 0.7), 0.2, M.frame);
    var rodPour = makeStream(G.rod, 0.07, CU_STREAM, '#ffb060');
    var castW = new THREE.Group(); put(G.rod, castW, CWX, CWY, CWZ);
    (function () {
      var r = cylM(CWR, CWR, 0.55, A.cuDark, 56); r.rotation.x = PI / 2; castW.add(r); [-0.32, 0.32].forEach(function (z) { var f = cylM(CWR + 0.08, CWR + 0.08, 0.1, M.steel, 56); f.rotation.x = PI / 2; put(castW, f, 0, 0, z); });
      for (var i = 0; i < 6; i++) { var b = boxM(CWR * 1.7, 0.18, 0.06, M.yellow); b.rotation.z = i * PI / 3 / 1; put(castW, b, 0, 0, 0.39); } var hb = cylM(0.4, 0.4, 0.95, M.dark, 26); hb.rotation.x = PI / 2; castW.add(hb);
      put(G.rod, boxM(1.4, 2.9, 0.7, M.teal), CWX, 1.45, CWZ - 0.95); put(G.rod, boxM(3.4, 0.3, 2.4, M.concrete), CWX, 0.15, CWZ);
    })();
    // the bar: glowing on the wheel, then up and over to the mill
    var BARTEX = tex(makeCanvas(256, 4, function (g, w, h) { var gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#ffd08a'); gr.addColorStop(0.3, '#ff9a48'); gr.addColorStop(0.62, '#e8602a'); gr.addColorStop(1, '#a83c1e'); g.fillStyle = gr; g.fillRect(0, 0, w, h); })); BARTEX.wrapS = THREE.ClampToEdgeWrapping;
    var BARM = hot(1.3, 0xffffff, BARTEX);
    (function () {
      var p = [], i; for (i = 0; i <= 14; i++) { var a = (150 + i * (232 / 14)) * DEG; p.push(V(CWX + Math.cos(a) * (CWR + 0.1), CWY + Math.sin(a) * (CWR + 0.1), CWZ)); }
      p.push(V(CWX + 1.75, CWY + 2.35, CWZ), V(CWX + 2.3, CWY + 2.75, CWZ), V(CWX + 3.0, CWY + 2.45, CWZ), V(CWX + 3.7, CWY + 1.1, CWZ), V(CWX + 4.2, 2.62, CWZ), V(CWX + 4.9, 2.3, CWZ), V(47.2, 2.3, CWZ));
      var t = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 160, 0.17, 8), BARM, true); G.rod.add(t);
      [[CWX + 2.3, CWY + 2.35], [CWX + 3.5, CWY + 1.3]].forEach(function (q) { var r = cylM(0.22, 0.22, 0.7, M.steel, 18); r.rotation.x = PI / 2; put(G.rod, r, q[0], q[1], CWZ); beam(G.rod, V(q[0], 0, CWZ - 0.5), V(q[0], q[1], CWZ - 0.5), 0.14, M.frame); });
      // the steel belt closes the groove; two idlers keep it tight
      var b = [], r2 = CWR + 0.3; for (i = 0; i <= 12; i++) { var a2 = (158 + i * (210 / 12)) * DEG; b.push(V(CWX + Math.cos(a2) * r2, CWY + Math.sin(a2) * r2, CWZ)); }
      for (i = 0; i < b.length - 1; i++) { var m = mesh(UNIT_BOX, M.steel); between(m, b[i], b[i + 1]); m.scale.x = 0.05; m.scale.z = 0.62; G.rod.add(m); }
    })();
    var idlers = [[CWX - 1.95, CWY + 1.05], [CWX + 2.05, CWY + 0.25]].map(function (q) { var r = cylM(0.4, 0.4, 0.7, M.grey, 26); r.rotation.x = PI / 2; put(G.rod, r, q[0], q[1], CWZ); beam(G.rod, V(q[0], 0, CWZ - 0.6), V(q[0], q[1], CWZ - 0.6), 0.16, M.frame); return r; });
    var barGlow = put(G.rod, sprite('#ff8a3a', 2.6, 0.55), CWX - 0.9, CWY - 1.4, CWZ + 0.6), cwSteam = smoke(G.rod, V(CWX, 0.9, CWZ + 0.4), { n: 9, life: 2.4, rise: 2.4, spread: 1.4, size: 1.5, opacity: 0.4, windX: 0.2, color: '#e2e8eb', map: PUFF });
    // rolling mill: pairs of rolls, turned by a quarter from stand to stand
    var stands = [];
    [44.4, 45.4, 46.4, 47.4].forEach(function (x, i) {
      put(G.rod, boxM(0.62, 2.7, 1.5, i % 2 ? M.teal : M.blue), x, 1.55, CWZ - 0.85); put(G.rod, boxM(0.62, 0.5, 2.2, i % 2 ? M.teal : M.blue), x, 3.2, CWZ - 0.4); put(G.rod, boxM(0.62, 1.2, 1.0, M.dark), x, 0.6, CWZ + 0.1);
      [-1, 1].forEach(function (s) { var r = cylM(0.3, 0.3, 0.8, M.steel, 20); if (i % 2) put(G.rod, r, x, 2.3, CWZ + s * 0.42); else { r.rotation.x = PI / 2; put(G.rod, r, x, 2.3 + s * 0.42, CWZ + 0.1); } stands.push({ r: r, v: i % 2, s: s }); });
    });
    // rod loops round to the coiler in front
    (function () { var p = [V(47.6, 2.3, CWZ), V(48.5, 2.35, CWZ + 0.7), V(48.7, 2.8, 1.2), V(47.7, 4.2, 3.4), V(46.2, 5.2, 4.4), V(44.9, 5.1, 4.8), V(44.4, 4.4, 4.8)]; tube(G.rod, p, 0.16, M.light, 60); tube(G.rod, p.slice(4), 0.09, A.cu, 30); })();
    put(G.rod, cylM(0.5, 0.85, 1.1, M.yellow, 26), 44.4, 4.0, 4.8); beam(G.rod, V(42.9, 0, 3.4), V(42.9, 4.6, 3.4), 0.22, M.frame); beam(G.rod, V(42.9, 4.5, 3.4), V(44.4, 4.5, 4.8), 0.18, M.frame);
    function rodCoil(parent, x, y, z, n, R) { var g = new THREE.Group(); put(parent, g, x, y, z); for (var i = 0; i < n; i++) { var t = mesh(new THREE.TorusGeometry(R + (i % 3 - 1) * 0.11, 0.055, 6, 44), A.cu); t.rotation.x = PI / 2; t.position.set(rr(-0.05, 0.05), 0.1 + i * 0.085, rr(-0.05, 0.05)); g.add(t); } return g; }
    var layHead = new THREE.Group(); put(G.rod, layHead, 44.4, 3.3, 4.8); tube(layHead, [V(0, 0.4, 0), V(0.35, 0.1, 0.1), V(0.9, -0.1, 0.35), V(0.95, -0.3, -0.3)], 0.06, A.cu, 20);
    put(G.rod, boxM(2.8, 0.16, 2.8, M.rust), 44.4, 0.08, 4.8); var growCoil = rodCoil(G.rod, 44.4, 0.15, 4.8, 26, 1.0); [[40.6, 5.2, 24], [37.4, 5.2, 24]].forEach(function (p) { put(G.rod, boxM(2.7, 0.16, 2.7, M.rust), p[0], 0.08, p[1]); rodCoil(G.rod, p[0], 0.15, p[1], p[2], 1.0); });

    /* ======================================================================
       UPWARD CASTING: rods grow up out of the melt, no air touches the metal
       ====================================================================== */
    var UX0 = 33.0, UX1 = 40.4, UZF = -0.6, UZB = -4.6, UYB = 1.3, UYL = 3.0;
    (function () {
      var g = G.upcast; layer(g, UX0 - 0.3, UX1 + 0.3, 0, 0.4, UZB - 0.2, UZF + 0.2, M.concrete);
      layer(g, UX0, UX1, 0.4, UYB, UZB, UZF, M.shell); layer(g, UX0, UX1, UYB, UYB + 0.3, UZB, UZF - 0.01, A.brickIn); [[UX0, UX0 + 0.45], [36.4, 36.8], [UX1 - 0.45, UX1]].forEach(function (p, i) { layer(g, p[0], p[1], UYB + (i === 1 ? 0.75 : 0), 3.9, UZB, UZF, A.brickIn); }); layer(g, UX0, UX1, UYB, 3.9, UZB, UZB + 0.4, A.brickIn);
      layer(g, UX0 - 0.08, UX0, 0.4, 3.95, UZB, UZF, M.shell); layer(g, UX1, UX1 + 0.08, 0.4, 3.95, UZB, UZF, M.shell);
      layer(g, UX0 + 0.45, UX1 - 0.45, UYB + 0.3, UYL, UZB + 0.4, UZF - 0.02, CUL).castShadow = false;
      layer(g, UX0 + 0.45, 36.4, UYL, UYL + 0.24, UZB + 0.4, UZF - 0.03, A.charcoal); layer(g, 36.8, UX1 - 0.45, UYL, UYL + 0.24, UZB + 0.4, UZF - 0.03, A.graphite || A.charcoal);
      [34.6, 38.6].forEach(function (x) { put(g, boxM(1.7, 0.8, 0.5, M.dark), x, 0.9, UZF + 0.2); for (var i = 0; i < 6; i++) { var t = mesh(new THREE.TorusGeometry(0.3, 0.05, 6, 22), M.copper); t.rotation.y = PI / 2; put(g, t, x - 0.55 + i * 0.22, 0.9, UZF + 0.5); } });      // the coil of the channel inductor
    })();
    var UPX = [37.3, 37.95, 38.6, 39.25, 39.9], upGlow = put(G.upcast, sprite('#ff9040', 4.4, 0.4), 36.6, 2.4, UZF + 0.6), upWheels = [];
    var sinkPlate = new THREE.Group(); G.upcast.add(sinkPlate); put(sinkPlate, boxM(1.6, 2.4, 0.12, A.cu), 0, 1.2, 0); put(sinkPlate, boxM(2.0, 0.14, 0.14, M.dark), 0, 2.45, 0); beam(sinkPlate, V(-0.6, 2.5, 0), V(-0.6, 6.0, 0), 0.05, M.dark); beam(sinkPlate, V(0.6, 2.5, 0), V(0.6, 6.0, 0), 0.05, M.dark);
    layer(G.upcast, 33.4, 36.0, 8.6, 8.85, -3.0, -2.2, M.yellow); [33.5, 35.9].forEach(function (x) { beam(G.upcast, V(x, 0, -4.9), V(x, 8.8, -4.9), 0.2, M.frame); beam(G.upcast, V(x, 8.7, -4.9), V(x, 8.7, -2.4), 0.2, M.frame); });
    (function () {
      var g = G.upcast, z = -2.6;
      UPX.forEach(function (x) { put(g, cylM(0.17, 0.17, 1.9, M.steel, 16), x, 4.35, z); put(g, cylM(0.1, 0.1, 0.7, M.graphite, 12), x, 3.2, z); put(g, cylM(0.24, 0.24, 0.24, M.blue, 16), x, 5.2, z); });
      layer(g, 36.9, 40.3, 5.35, 5.5, z - 0.6, z + 0.6, M.frame);
      [[36.7, -3.5], [40.5, -3.5], [36.7, -1.7], [40.5, -1.7]].forEach(function (c) { beam(g, V(c[0], 3.9, c[1]), V(c[0], 9.0, c[1]), 0.2, M.frame); }); layer(g, 36.5, 40.7, 8.9, 9.1, -3.8, -1.4, M.frame); railing(g, V(36.6, 9.1, -1.5), V(40.6, 9.1, -1.5), 0.8);
      put(g, boxM(3.6, 0.9, 0.8, M.blue), 38.6, 7.2, z - 0.55);
      UPX.forEach(function (x) { [-0.2, 0.2].forEach(function (d) { var w = cylM(0.2, 0.2, 0.2, M.yellow, 18); w.rotation.x = PI / 2; put(g, w, x + d * 1.05, 7.2, z); upWheels.push({ w: w, s: d > 0 ? 1 : -1 }); }); });
      UPX.forEach(function (x, i) { var cx = [46.4, 44.0, 41.6, 45.8, 43.2][i], cz = i < 3 ? 3.8 : -3.4, top = 11.3 + i * 0.28; tube(g, [V(x, 3.1, z), V(x, 6, z), V(x, 9.2, z), V(x + 0.7, top, z), V((x + cx) / 2 + 0.4, top + 0.4, (z + cz) / 2), V(cx + 0.9, top - 2.6, cz), V(cx + 1.0, 4.0, cz), V(cx + 0.95, 2.0, cz)], 0.075, A.cu, 80); });
    })();
    var upCoils = [];
    [[46.4, 3.8], [44.0, 3.8], [41.6, 3.8], [45.8, -3.4], [43.2, -3.4]].forEach(function (p) { put(G.upcast, cylM(1.1, 1.1, 0.2, M.dark, 32), p[0], 0.35, p[1]); put(G.upcast, boxM(1.4, 0.26, 1.4, M.teal), p[0], 0.13, p[1]); var c = rodCoil(G.upcast, p[0], 0.42, p[1], 15, 0.85); put(c, boxM(0.12, 1.5, 0.12, M.yellow), 0.55, 0.7, 0); put(c, boxM(0.12, 1.5, 0.12, M.yellow), -0.55, 0.7, 0); upCoils.push(c); });

    // a warm light on the furnaces, one on the casting
    var lightL = new THREE.PointLight(0xff7a28, 0, 16, 2); G.both.add(lightL);
    var lightR = new THREE.PointLight(0xffa060, 0, 14, 2); G.both.add(lightR);

    /* ======================================================================
       one cycle of 40 s, worked out from the time alone
       ====================================================================== */
    // the ladle: back to the smelting furnace, fill, pour into the converter, wait, take the copper, pour into the anode furnace
    var LIFT = 9.2, PATHS = {
      pyro:  { M: V(MX, 0.1, MZ), C: V(CVX, 5.95, 0.75), P: V(CVX, 0.1, 1.3), yaw: 0 },
      scrap: { M: V(MX, 0.1, MZ), C: V(-13.35, 6.2, TRZ), P: V(-12.95, 0.1, TRZ), yaw: PI / 2 }
    }, APOS = V(AFX, 5.6, 0.0);
    Object.keys(PATHS).forEach(function (k) {
      var p = PATHS[k], m = p.M, c = p.C, q = p.P, a = APOS;
      p.keys = [[0, a.x, a.y, a.z], [0.8, a.x, LIFT, a.z], [3.4, m.x, LIFT, m.z], [4.7, m.x, m.y, m.z], [9.2, m.x, m.y, m.z], [10.6, m.x, LIFT, m.z], [13.0, c.x, LIFT, c.z], [13.6, c.x, c.y, c.z], [17.0, c.x, c.y, c.z], [17.8, c.x, LIFT - 1.5, c.z + (k === 'pyro' ? 0.6 : 0)], [19.0, q.x, q.y, q.z], [34.6, q.x, q.y, q.z], [35.6, q.x, LIFT - 1, q.z], [36.7, a.x, a.y, a.z], [40, a.x, a.y, a.z]];
    });

    function update(time) {
      var n = Math.floor(time / CYCLE), t = time - n * CYCLE, r = opt.route, pyro = r === 'pyro', hydro = r === 'hydro', fire = !hydro, i, f, s, p;

      if (r !== 'scrap') {               // ---- the mine ----
        var tip = Math.min(seg(t, 13, 16), 1 - seg(t, 20, 23)); tray.rotation.z = tip * 0.72; load.visible = t < 16.2 || t > 33; load.scale.y = 0.75 * (t > 33 ? seg(t, 33, 39) : 1 - 0.7 * seg(t, 14, 16));
        truck.position.set(track1([[7, -46.6], [12.5, -42.4], [23.5, -42.4], [30, -46.6]], t), 0, -4.2);
        var sw = Math.sin(time * 0.8); shovel.rotation.y = 1.2 + sw * 1.1; shovelArm.rotation.z = 0.1 + 0.25 * Math.sin(time * 1.6);
        crushDust.level = seg(t, 14.5, 15.5) * (1 - seg(t, 19, 22));
      }
      [MATTETEX, SLAGTEX, CUTEX].forEach(function (x, k) { x.offset.x = Math.sin(time * 0.25 + k) * 0.08 + time * 0.01; });

      if (pyro) {
        sag.rotation.x = time * 1.0; ball.rotation.x = time * 1.5; dryer.rotation.x = time * 0.8;
        rotors.forEach(function (o, k) { o.rotation.y = time * 5 + k; }); FROTH.offset.x = time * 0.02; FROTH.offset.y = Math.sin(time * 0.5) * 0.03; froths.forEach(function (o, k) { o.rotation.z = time * 0.05 * (k % 2 ? 1 : -1); });
        for (i = 0; i < 54; i++) {      // bubbles start at the rotor, carry brassy grains up into the froth
          p = flInfo[i]; f = frac(time * p.sp + p.k); s = p.r * (0.7 + 0.5 * f); var bx = FLX[1] + lerp(p.x * 0.35, p.x, Math.min(1, f * 1.8)) + 0.05 * Math.sin(time * 3 + p.w), by = 0.8 + f * 1.95;
          dot(flBub, i, bx, by, FLZ + 0.1, s); dot(flGrain, i, bx + s * 0.75, by - s * 0.45, FLZ + 0.16, i % 3 ? s * 0.42 : 0.0001);
        }
        flBub.instanceMatrix.needsUpdate = flGrain.instanceMatrix.needsUpdate = true;
        setStream(tailStream, aV.set(-43.0, 1.3, 4.5), bV.set(-43.4, 0.78, 4.5), true); tailStream.glow.visible = false;
        shaftFall.level = 1; shaftGlow.forEach(function (g, k) { setGlow(g, 0.75 + 0.35 * flick(time * 0.8, k * 2 + 1)); }); SHAFTIN.emissiveIntensity = 1.15 + 0.25 * flick(time * 0.7, 3); setGlow(bathGlow, 0.7 + 0.2 * flick(time * 0.5, 2));
        for (i = 0; i < 40; i++) { p = shaftInfo[i]; f = frac(time * 0.9 + p.k); dot(shaftDark, i, RSX + Math.cos(p.a) * p.r * (0.4 + f), 12.6 - f * 2.4, RSZ + 0.3 + Math.sin(p.a) * p.r * 0.5, 0.55 * (1 - f * 0.7)); } shaftDark.instanceMatrix.needsUpdate = true;
        var tapping = t > 4.8 && t < 8.9; ffRun.visible = tapping; setGlow(tapGlow, tapping ? 0.8 + 0.2 * flick(time, 7) : 0.15); setStream(tapStream, aV.set(MX, 2.45, MZ - 0.55), bV.set(MX, 0.6 + 1.5 * clamp01((t - 4.8) / 4), MZ - 0.25), tapping);
        var sTap = t > 20 && t < 33; setStream(slagStream, aV.set(SPX, 2.65, SPZ - 0.85), bV.set(SPX, 0.9 + 1.0 * clamp01((t - 20) / 12.6), SPZ - 0.4), sTap);
        setSlag(potA, t < 14 ? 1 : t < 18 ? 0 : clamp01((t - 20) / 12.6), t < 14 ? 1 - 0.5 * t / 14 : 1); setSlag(potB, 1, 0.25 + 0.05 * flick(time * 0.3, 1)); potSteam.level = 0.8;
        // converter: mouth to the ladle, up to blow, down to pour
        var roll = track1([[11, 0.05], [13.2, 0.72], [16.8, 0.72], [18.4, 0.0], [28.6, 0.0], [30.4, 1.86], [33.6, 1.98], [35.4, 0.05]], t), blow = clamp01(Math.min((t - 18.2) / 0.8, (29 - t) / 0.8));
        conv.roll.rotation.x = roll; cvFlame.visible = blow > 0.02; cvFlame.scale.set(0.85 + 0.35 * flick(time, 5), 0.8 + 0.45 * flick(time, 7), 0.85 + 0.35 * flick(time, 9)); cvFlame.material.opacity = 0.55 * blow; setGlow(cvGlow, 0.12 + blow * (0.6 + 0.35 * flick(time, 2))); cvSparks.level = blow; cvFume.level = blow;
        cvSlag.visible = t > 15 && t < 30; cvBath.position.y = 0;
        for (i = 0; i < 60; i++) { p = cvInfo[i]; f = frac(time * p.sp + p.k); s = blow * p.r * (0.5 + f); dot(cvBub, i, CVX + p.x, CVY - 1.2 + f * 1.1, CVZ + 0.75 + 0.75 * f, Math.max(0.0001, s)); } cvBub.instanceMatrix.needsUpdate = true;
        setStream(cvPour, aV.set(CVX, CVY + 2.3 * Math.cos(roll) + 0.1, CVZ + 2.3 * Math.sin(roll)), bV.set(CVX, 0.7 + 1.4 * clamp01((t - 30.6) / 3), CVZ + 2.3 * Math.sin(roll) + 0.55), t > 30.5 && t < 33.8);
        acidStack.level = 1; boilerSteam.level = 0.7;
        lightL.position.set(blow > 0 ? CVX : MX, blow > 0 ? 7.6 : 4.2, blow > 0 ? 1.4 : 3.4); lightL.intensity = blow > 0 ? 2.2 * blow * (0.7 + 0.3 * flick(time, 4)) : tapping ? 1.5 : 0.7;
      } else if (hydro) {
        aggTube.rotation.x = time * 0.9;
        for (i = 0; i < 90; i++) { p = dripInfo[i]; f = frac(time * p.sp + p.k); var yy = 3.95 - f * 3.75, zz = HEAPZ + (yy > 2.04 ? 1.82 + (3.94 - yy) / 1.9 * 1.1 : 3.12 + (2.04 - yy) / 1.9 * 1.1) + 0.03; dot(drips, i, HEAPX + p.x, yy, zz, p.r, p.r * 1.7, p.r); } drips.instanceMatrix.needsUpdate = true;
        mixers.forEach(function (o) { o.rotation.y = time * 6; });
        for (i = 0; i < 84; i++) {      // drops of oil rise out of the water in the settler, and swirl in the mixer
          p = sxInfo[i]; var u = i % 2 ? STR : EXT; f = frac(time * p.sp + p.k);
          if (i % 4 < 2) dot(sxDrops, i, u.x + 0.3 + p.x * 1.4, 1.7 + 1.5 * frac(f * 2 + 0.5 * Math.sin(p.w)), u.z1 - 0.08, p.r); else dot(sxDrops, i, u.m1 + 0.3 + p.x * 2.6 + f * 2.2, 1.62 + f * (u.yA - 1.62), u.z1 - 0.06, p.r * (1 - 0.5 * f));
        }
        for (i = 0; i < 60; i++) { p = sxCi[i]; f = frac(time * p.sp + p.k); var e = i % 2; dot(sxCu, i, (e ? STR : EXT).m1 + 0.3 + f * 5.7, e ? 1.65 + p.y * 0.8 : 2.65 + p.y * 0.6, 0.55, 0.055); }     // copper rides in the oil, then in the strong acid
        sxDrops.instanceMatrix.needsUpdate = sxCu.instanceMatrix.needsUpdate = true;
        lightL.intensity = 0;
      } else {
        chop.rotation.z = -time * 5; table.position.x = -38.7 + 0.05 * Math.sin(time * 22);
        for (i = 0; i < 60; i++) { p = grInfo[i]; f = frac(time * 0.35 + p.k); if (f < 0.6) dot(grains, i, -39.9 + f / 0.6 * 2.6, 2.42 - f / 0.6 * 0.4, 3.9 + p.z, p.s); else { var q = (f - 0.6) / 0.4; dot(grains, i, -37.3 + q * 1.3, 2.0 - q * q * 0.9, 4.3 + p.z * 0.4, p.s); } }
        for (i = 0; i < 40; i++) { p = grInfo[i]; f = frac(time * 0.3 + p.k * 1.7); var q2 = f; dot(chaff, i, -39.4 + q2 * 6.4, 2.7 + 1.6 * Math.sin(q2 * PI) - q2 * 1.6, 3.6 + p.z * 0.7 + q2 * 0.8, p.s * 0.9); }
        grains.instanceMatrix.needsUpdate = chaff.instanceMatrix.needsUpdate = true;
        lanceT.position.set(TSX, 3.5 + 0.06 * Math.sin(time * 5), TSZ + 0.25); tsSparks.level = 1; setGlow(tsGlow, 0.7 + 0.3 * flick(time, 3)); SHAFTIN.emissiveIntensity = 1.05 + 0.3 * flick(time * 0.7, 3); tsBath.scale.y = 1 + 0.03 * Math.sin(time * 6);
        for (i = 0; i < 46; i++) { p = tsInfo[i]; f = frac(time * p.sp + p.k); dot(tsBub, i, TSX + p.a * (0.25 + 1.2 * f), 3.45 + f * 1.15, TSZ + 0.12, p.r * (0.6 + f)); } tsBub.instanceMatrix.needsUpdate = true;
        var tap2 = t > 4.8 && t < 8.9; setStream(tsTap, aV.set(MX - 0.2, 2.45, MZ - 0.5), bV.set(MX - 0.05, 0.6 + 1.5 * clamp01((t - 4.8) / 4), MZ - 0.2), tap2);
        var st2 = t > 20 && t < 33; setStream(tsSlag, aV.set(TSX - 1.9, 2.65, 3.35), bV.set(TSX - 2.0, 0.9 + clamp01((t - 20) / 12.6), 3.9), st2); setSlag(potS, t < 14 ? 1 : t < 18 ? 0 : clamp01((t - 20) / 12.6), t < 14 ? 1 - 0.5 * t / 14 : 1);
        // rotary converter: lean back, blow with the lance, tip forward to pour
        var tl = track1([[11, -0.5], [13, -0.62], [17, -0.62], [18.6, -0.42], [28.8, -0.42], [30.6, 0.34], [33.6, 0.5], [35.4, -0.5]], t), lan = Math.min(seg(t, 18.6, 20), 1 - seg(t, 27.6, 28.8)); trTilt.rotation.z = tl; trSpin.rotation.x = time * 1.6;
        trLance.position.set(-10.6 - 0.9 - (1 - lan) * 3.4, TRY + 0.5 + (1 - lan) * 1.9, TRZ); trLance.rotation.z = -0.44;
        var mx = TRX - 2.1 * Math.cos(tl), my = TRY - 2.1 * Math.sin(tl); trGlow.position.set(mx - 0.2, my, TRZ + 0.6); setGlow(trGlow, 0.35 + lan * (0.45 + 0.3 * flick(time, 2))); trFume.level = 0.15 + 0.85 * lan; dustFume.level = 1;
        setStream(trPour, aV.set(mx - 0.1, my - 0.75, TRZ), bV.set(-12.9, 0.7 + 1.4 * clamp01((t - 30.6) / 3), TRZ), t > 30.8 && t < 33.8);
        lightL.position.set(lan > 0 ? -13 : -23, 5.4, 2.6); lightL.intensity = 0.9 + lan * (0.7 + 0.3 * flick(time, 4));
      }

      if (fire) {
        // ---- ladle and its crane ----
        var path = PATHS[pyro ? 'pyro' : 'scrap']; track(path.keys, t, cru.position);
        cru.rotation.y = path.yaw * Math.min(seg(t, 10.6, 13), 1 - seg(t, 17.8, 19)) ;
        var pour1 = Math.min(seg(t, 13.6, 14.8), 1 - seg(t, 16.4, 17.2)), pour2 = Math.min(seg(t, 36.7, 37.6), t < 20 ? 1 - seg(t, 0, 0.6) : 1), pr = Math.max(pour1, t > 36 || t < 1 ? pour2 : 0); if (t < 1) pr = 1 - seg(t, 0, 0.6);
        cruBody.rotation.x = -pr * 1.36;
        var isCu = t > 25 || t < 2, fill = t < 1 ? 0 : t < 9.2 ? clamp01((t - 4.8) / 4) : t < 14 ? 1 : t < 17 ? 1 - clamp01((t - 14) / 2.4) : t < 30.6 ? 0 : t < 37 ? clamp01((t - 30.6) / 3) : 1 - clamp01((t - 37) / 2.6);
        cruMetal.visible = fill > 0.02 && pr < 0.25; cruMetal.position.y = 0.32 + fill * 1.55; LADLEM.emissive.setHex(isCu ? 0xff8a34 : 0xff5a14); LADLEM.emissiveIntensity = isCu ? 2.3 : 1.8; cruGlow.position.y = 0.6 + fill * 1.7; setGlow(cruGlow, fill > 0.02 ? 0.75 : 0);
        setCrane(tapCrane, cru.position.x, cru.position.y + 3.75, cru.position.z);
        // stream over the lip
        cruPour.mesh.material = isCu ? CU_STREAM : MATTE_STREAM; var on1 = t > 14.3 && t < 16.6, on2 = t > 37.3 && t < 39.7, yw = cru.rotation.y, lipZ = 0.62 * Math.sin(-cruBody.rotation.x) + 1.15 * Math.cos(cruBody.rotation.x), lipY = 0.6 * Math.cos(cruBody.rotation.x) - 1.15 * Math.sin(-cruBody.rotation.x);
        aV.set(cru.position.x + Math.sin(yw) * -1 * -lipZ * 1.0, cru.position.y + 1.5 + lipY, cru.position.z - Math.cos(yw) * lipZ);
        if (on1 && pyro) bV.set(CVX, CVY + 1.35, CVZ + 1.3); else if (on1) bV.set(TRX - 1.75, TRY + 0.9, TRZ); else bV.set(AFX, AFY + 1.35, AFZ + 0.75);
        if (on1 && !pyro) aV.x = cru.position.x + lipZ;
        setStream(cruPour, aV, bV, on1 || on2);
        // ---- anode furnace: air first, then reducing gas with a flame at the mouth ----
        var gasOn = t > 6 && t < 32, afr = track1([[2, 0.38], [4, 0.0], [33, 0.0], [35.5, 0.42], [40, 0.42]], t); if (t < 2) afr = 0.42 - 0.04 * t / 2; af.roll.rotation.x = afr; afFlame.visible = gasOn; afFlame.scale.set(0.8 + 0.4 * flick(time, 4), 0.75 + 0.5 * flick(time, 8), 0.8 + 0.4 * flick(time, 6)); setGlow(afGlow, gasOn ? 0.6 + 0.3 * flick(time, 3) : 0.3);
        for (i = 0; i < 36; i++) { p = afInfo[i]; f = frac(time * p.sp + p.k); dot(afBub, i, AFX + p.x + 0.25 * f * Math.sin(i), AFY - 1.0 + f * 0.85, AFZ + 0.8 + 0.5 * f, gasOn ? p.r * (0.5 + f) : 0.0001); } afBub.instanceMatrix.needsUpdate = true;
        // ---- casting wheel: every 2.5 s one step; pour on the left, spray at the back, take off in front ----
        var STEP = CYCLE / NM, k = Math.floor(t / STEP), w = t - k * STEP, turn = seg(w, STEP - 0.8, STEP); wheel.rotation.y = -(k + turn) / NM * PI * 2 + n * 0;
        for (i = 0; i < NM; i++) {
          // place of mould i, counted in steps since the filling point (left side = half a turn)
          var steps = ((k - (NM / 2 - i)) % NM + NM) % NM, age = steps + turn, o = wAnodes[i], fillA = steps === 0 ? clamp01((w - 0.15) / 1.35) : 1;
          var gone = steps > 12 || (steps === 12 && w > 0.5); o.m.visible = !gone && fillA > 0.04; o.m.scale.y = 0.2 + 0.8 * fillA; o.mat.emissiveIntensity = steps === 0 ? 2.3 : 2.1 * Math.pow(Math.max(0, 1 - age / 9), 2.2);
        }
        spoon.rotation.z = -0.2 * Math.min(seg(w, 0, 0.2), 1 - seg(w, 1.4, 1.65)); setStream(spoonPour, aV.set(WX - WR + 0.42, 2.8, WZ), bV.set(WX - WR + 0.55, WY + 0.16, WZ), w > 0.12 && w < 1.5); wheelSteam.forEach(function (e) { e.level = 1; });
        // take-off arm lifts one anode per step into the water tank
        var tk = w < 0.5 ? 0 : seg(w, 0.7, 1.4) * (1 - seg(w, 1.75, 2.4)), low = w < 0.6 ? 1 - seg(w, 0.35, 0.6) * 0.9 : 0.1 + 0.5 * Math.min(seg(w, 1.35, 1.55), 1 - seg(w, 1.6, 1.8)); takeArm.rotation.y = lerp(-0.12, 1.42, tk); takeRod.position.y = -0.35 * low; takeAnode.visible = w > 0.5 && w < 1.6; takeAnode.material.emissiveIntensity = 0; 
        lightR.position.set(WX - 3, 4.4, 3.2); lightR.intensity = 0.6 + 0.4 * flick(time * 0.6, 3);
        // ---- electrorefining: anodes get thin, cathodes get thick, slime falls ----
        var gr = clamp01(frac(time / 80)); erAn.forEach(function (o) { o.scale.x = 0.34 - 0.2 * gr; }); erCa.forEach(function (o) { o.scale.x = 0.06 + 0.2 * gr; });
        for (i = 0; i < 60; i++) { p = slInfo[i]; f = frac(time * p.sp + p.k); dot(slimes, i, PX0 + (p.c + 0.5) * PITCH + p.s * (0.2 - 0.1 * gr), lerp(p.y, TYB + 0.16, f * f), TZ + 0.86, p.r); } slimes.instanceMatrix.needsUpdate = true;
      } else {
        lightR.intensity = 0; var gw = frac(time / 80); ewCa.forEach(function (o) { o.scale.x = 0.07 + 0.22 * gw; });
        for (i = 0; i < 110; i++) { p = o2Info[i]; f = frac(time * p.sp + p.k); dot(o2, i, PX0 + (p.c + 0.5) * PITCH + p.s * (0.09 + 0.05 * f) + 0.02 * Math.sin(time * 4 + p.w), 1.15 + f * 2.05, TZ + 0.84, p.r); } o2.instanceMatrix.needsUpdate = true; mist.level = 1;
      }
      // copper ions cross from anode to cathode (refining), or come out of the solution (winning)
      for (i = 0; i < 126; i++) { p = ionInfo[i]; f = frac(time * p.sp + p.k); var cell = Math.floor(p.c / 2), dir = p.c % 2 ? 1 : -1, xa = PX0 + (cell + 0.5) * PITCH; dot(ions, i, xa + dir * lerp(fire ? 0.16 : 0.24, PITCH / 2 - 0.12, f), p.y + 0.06 * Math.sin(f * 6 + i), TZ + p.z, 0.05 * Math.sin(Math.min(1, f * 1.02) * PI) + 0.004); } ions.instanceMatrix.needsUpdate = true;

      // ---- cathode crane: out of the cell, over to the stack, back ----
      var cp = track([[2, 23.6, 5.4, -0.6], [5, 23.6, 8.4, -0.6], [9.5, 31.9, 8.4, 5.4], [12, 31.9, 4.9, 5.4], [14, 31.9, 4.9, 5.4], [16, 31.9, 8.4, 5.4], [21, 23.6, 8.4, -3.5], [24, 23.6, 5.4, -3.5], [26, 23.6, 5.4, -3.5], [29, 23.6, 8.4, -3.5], [34, 23.6, 8.4, -0.6], [38, 23.6, 5.4, -0.6]], t, tV2);
      rack.position.copy(cp); setCrane(cathCrane, cp.x, cp.y + 0.1, cp.z); rackPlates.visible = t > 2 && t < 13; 

      if (opt.cast === 'rod') {
        var up = frac(time / 10), sy = up < 0.6 ? up / 0.6 : up < 0.75 ? 1 : 1 - (up - 0.75) / 0.25; skip.position.set(lerp(31.6, 32.35, sy), lerp(0.4, 12.2, ss(sy)), lerp(SFZ + 2.0, SFZ + 1.3, sy)); skip.rotation.x = up > 0.6 && up < 0.75 ? -0.5 * Math.sin((up - 0.6) / 0.15 * PI) : 0; for (i = 1; i < 6; i++) skip.children[i].visible = up < 0.68;
        castW.rotation.z = time * 0.9; idlers.forEach(function (o) { o.rotation.y = -time * 3; }); setStream(rodPour, aV.set(38.55, 4.5, CWZ), bV.set(CWX - 1.32, CWY + 1.05, CWZ), true); setGlow(barGlow, 0.7 + 0.25 * flick(time, 5)); setGlow(sfGlow, 0.7 + 0.25 * flick(time, 8)); cwSteam.level = 1;
        stands.forEach(function (o) { if (o.v) o.r.rotation.y = o.s * time * 5; else o.r.rotation.y = -o.s * time * 5; }); layHead.rotation.y = -time * 6; var shown = Math.floor(clamp01(t / 36) * 26); growCoil.children.forEach(function (c, k2) { c.visible = k2 < shown; });
      } else {
        upWheels.forEach(function (o) { o.w.rotation.y = o.s * (Math.floor(time * 2) + ss(frac(time * 2))) * 0.6; }); setGlow(upGlow, 0.6 + 0.2 * flick(time * 0.6, 4)); upCoils.forEach(function (c) { c.rotation.y = time * 0.5; }); sinkPlate.position.set(34.7, lerp(3.4, 1.2, clamp01(t / 34)) + 5 * seg(t, 34.5, 37) * (t < 37 ? 1 : 0) + (t >= 37 ? lerp(5, 2.2, seg(t, 37, 40)) : 0), -2.6);
      }
    }

    /* ---------- names, labels and pop-ups ---------- */
    var ORE = ['pyro', 'hydro'], FIRE = ['pyro', 'scrap'];
    var TAGS = {
      c_pit:    { box: [[-49.6, 0, -11.5], [-41.0, 4.4, -3.4]], name: 'Open pit', label: 'Rock with under one percent copper', pop: 'cu-mining', only: ORE },
      c_mill:   { box: [[-37.6, 0.4, -6.4], [-28.8, 5.2, -2.4]], name: 'Grinding mills', label: 'Rock ground as fine as flour', pop: 'cu-grinding', only: 'pyro' },
      c_float:  { box: [[-41.8, 0.2, 3.0], [-29.4, 4.4, 5.8]], name: 'Flotation', label: 'Bubbles carry the copper minerals up', pop: 'cu-flotation', only: 'pyro' },
      c_tail:   { box: [[-48.8, 0, 1.8], [-42.6, 1.4, 6.8]], name: 'Tailings', label: 'What is left of the rock', pop: 'cu-waste', only: 'pyro', by: 1 },
      c_conc:   { box: [[-38.9, 0, -13.2], [-27.8, 3.8, -10.0]], name: 'Concentrate', label: 'Dark powder, filtered and dried', pop: 'cu-conc', only: 'pyro' },
      c_flash:  { box: [[-28.7, 1.8, -4.6], [-19.0, 13.6, -0.1]], name: 'Flash furnace', label: 'Powder burns as it falls', pop: 'cu-smelting', only: 'pyro' },
      c_slag:   { box: [[-18.5, 0, 3.0], [-13.4, 2.6, 5.6]], name: 'Slag', label: 'Iron and silica, with some copper to win back', pop: 'cu-slag', only: 'pyro', by: 1 },
      c_conv:   { box: [[-13.8, 1.4, -3.4], [-7.6, 7.4, 0.4]], name: 'Converter', label: 'Air burns off iron, then sulphur', pop: 'cu-converting', only: 'pyro' },
      c_gas:    { box: [[-20.0, 6.2, -13.3], [0.6, 12.6, -10.7]], name: 'Gas to acid', label: 'Sulphur dioxide becomes sulphuric acid', pop: 'cu-gas', only: 'pyro', by: 1 },
      c_agg:    { box: [[-38.4, 0.4, -2.6], [-33.0, 4.0, -0.2]], name: 'Agglomeration', label: 'Acid sticks the fines to the coarse ore', pop: 'cu-agglomeration', only: 'hydro' },
      c_heap:   { box: [[-38.0, 0, -13.0], [-23.2, 4.6, -4.4]], name: 'Heap leaching', label: 'Weak acid trickles through the ore', pop: 'cu-leaching', only: 'hydro' },
      c_pond:   { box: [[-35.9, 0, 2.4], [-26.1, 0.8, 6.4]], name: 'Rich solution', label: 'Blue-green water with dissolved copper', pop: 'cu-pls', only: 'hydro' },
      c_raff:   { box: [[-45.8, 0, 2.4], [-37.0, 0.8, 6.4]], name: 'Spent solution', label: 'Goes back to the top of the heap', pop: 'cu-raffinate', only: 'hydro', by: 1 },
      c_sx:     { box: [[-22.1, 1.2, -4.6], [-3.2, 5.6, 0.7]], name: 'Solvent extraction', label: 'An oil picks out only the copper', pop: 'cu-extraction', only: 'hydro' },
      c_filt:   { box: [[7.6, 0, -3.4], [15.2, 6.2, 4.8]], name: 'Electrolyte filters', label: 'Not a drop of oil may reach the cells', pop: 'cu-filters', only: 'hydro' },
      c_ew:     { box: [[18.2, 0, -1.0], [29.0, 4.2, 4.0]], name: 'Electrowinning', label: 'Current plates the copper out of the solution', pop: 'cu-electrowinning', only: 'hydro' },
      c_scrap:  { box: [[-49.4, 0, -13.2], [-36.4, 3.4, -3.8]], name: 'Copper scrap', label: 'Cable, tube, motors and circuit boards', pop: 'cu-scrap', only: 'scrap' },
      c_gran:   { box: [[-47.8, 0, 2.6], [-31.6, 3.8, 5.8]], name: 'Cable granulator', label: 'Chops cable, parts copper from plastic', pop: 'cu-granulator', only: 'scrap' },
      c_tsl:    { box: [[-28.4, 1.8, -5.2], [-24.0, 17.6, -1.2]], name: 'Lance furnace', label: 'Melts poor and mixed scrap', pop: 'cu-lance', only: 'scrap' },
      c_sslag:  { box: [[-29.5, 0, 3.0], [-27.1, 2.6, 5.6]], name: 'Slag', label: 'Takes up iron, zinc and other oxides', pop: 'cu-slag', only: 'scrap', by: 1 },
      c_tbrc:   { box: [[-13.2, 1.0, -3.6], [-6.6, 7.0, 1.0]], name: 'Rotary converter', label: 'Turns while oxygen cleans the black copper', pop: 'cu-tbrc', only: 'scrap' },
      c_dust:   { box: [[-17.0, 3.6, -13.8], [-9.4, 10.8, -11.0]], name: 'Dust filter', label: 'Zinc, lead and tin come out as dust', pop: 'cu-dust', only: 'scrap', by: 1 },
      c_anode:  { box: [[-6.6, 1.2, -3.4], [-0.6, 6.6, -0.2]], name: 'Anode furnace', label: 'Last sulphur out, then the oxygen', pop: 'cu-anode', only: FIRE },
      c_wheel:  { box: [[8.2, 0.4, -2.6], [15.6, 3.8, 4.4]], name: 'Anode casting wheel', label: 'Copper plates with two ears', pop: 'cu-wheel', only: FIRE },
      c_er:     { box: [[18.2, 0, -1.0], [29.0, 4.2, 4.0]], name: 'Electrorefining', label: 'Current moves the copper, dirt stays behind', pop: 'cu-refining', only: FIRE },
      c_slime:  { box: [[19.6, 0, 5.6], [22.4, 1.4, 7.2]], name: 'Anode slimes', label: 'Gold, silver, selenium and tellurium', pop: 'cu-slime', only: FIRE, by: 1 },
      c_cath:   { box: [[31.0, 0, 4.6], [34.8, 1.9, 6.2]], name: 'Cathodes', label: 'Pure copper, ready to melt', pop: 'cu-cathode' },
      c_shaft:  { box: [[31.4, 4.4, -6.4], [34.6, 13.4, -3.4]], name: 'Shaft furnace', label: 'Melts cathodes with a clean gas flame', pop: 'cu-shaft', cast: 'rod' },
      c_cast:   { box: [[37.6, 0.6, -2.4], [42.4, 5.4, -0.6]], name: 'Wheel-and-belt caster', label: 'Copper freezes in a turning groove', pop: 'cu-casting', cast: 'rod' },
      c_roll:   { box: [[44.0, 0, -2.6], [48.0, 3.6, -0.6]], name: 'Rolling mill', label: 'A thick bar becomes 8 mm rod', pop: 'cu-rolling', cast: 'rod' },
      c_coil:   { box: [[42.8, 0, 3.4], [46.0, 4.8, 6.4]], name: 'Rod coiler', label: 'Coils of rod, on to the wire works', pop: 'cu-wire', cast: 'rod' },
      c_uf:     { box: [[32.8, 0.3, -4.6], [36.6, 4.0, -0.2]], name: 'Induction furnace', label: 'Melts under charcoal, away from air', pop: 'cu-induction', cast: 'upcast' },
      c_up:     { box: [[36.7, 3.0, -3.8], [40.7, 9.9, -1.4]], name: 'Upward caster', label: 'Rods freeze as they are pulled up', pop: 'cu-upcast', cast: 'upcast' },
      c_ucoil:  { box: [[40.4, 0, 2.6], [47.6, 2.2, 5.0]], name: 'Rod coils', label: 'Oxygen-free rod, on to the wire works', pop: 'cu-wire', cast: 'upcast' }
    };
    var BELOW = { c_float: 1, c_tail: 1, c_slag: 1, c_sslag: 1, c_pond: 1, c_raff: 1, c_gran: 1, c_slime: 1, c_cath: 1, c_coil: 1, c_ucoil: 1, c_wheel: 1, c_filt: 1 };

    return {
      groups: G, TAGS: TAGS, BELOW: BELOW, BESIDE: {},
      set: function (route, cast) {
        opt.route = route; opt.cast = cast;
        G.mine.visible = route !== 'scrap'; G.pyro.visible = route === 'pyro'; G.hydro.visible = route === 'hydro'; G.scrap.visible = route === 'scrap'; G.fire.visible = route !== 'hydro';
        G.rod.visible = cast === 'rod'; G.upcast.visible = cast === 'upcast';
      },
      update: update
    };
  };
})();
