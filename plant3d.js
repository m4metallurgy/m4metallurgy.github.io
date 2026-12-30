// m4metallurgy: the plant in 3D, shown when Jerry suits up. This file draws the steel plant; plant3d-al.js and
// plant3d-cu.js, plant3d-ti.js, plant3d-li.js, plant3d-re.js, plant3d-au.js and plant3d-si.js draw the aluminium, copper, titanium, battery metals, rare earth, gold and silicon plants with the helpers from here. The switch at the top picks one of them.
//   Left of Jerry:  primary metallurgy, one of three routes.
//     BF–BOF:    raw materials, crushing and screening, coke ovens, sinter strand and pellet disc, blast furnace with stoves,
//                torpedo car, desulphurisation, oxygen converter.
//     Scrap–EAF: scrap wagons and radiation gate, shredder and scrap yard, preheating belt and bucket, transformer yard,
//                electric arc furnace, boiler and bag filter.
//     DRI–EAF:   ore and pellets, gas loop with reformer, hydrogen plant, shaft furnace (cut open), briquetting press,
//                hot conveyor to the arc furnace, transformer yard, boiler and bag filter.
//                   All have a lime kiln and an oxygen plant, and end in the ladle furnace and the vacuum degasser.
//   Right of Jerry: casting. Continuous casting (ladle turret, tundish, mould, curved strand, sprays, torch cutting,
//                   slab yard, reheating furnace, hot strip mill) or ingot casting (soaking pits, forging press).
// Drawn with three.js (vendor/three.min.js, MIT licence) from simple shapes. Nothing is loaded from the internet.
// plant3d-loader.js loads this file the first time the plant opens.
(function () {
  'use strict';
  var THREE = window.THREE;
  var sceneEl = document.querySelector('.scene');
  var box = sceneEl && sceneEl.querySelector('.plant3d');
  if (!THREE || !box) return;
  var stage = box.querySelector('.p3-stage');
  var root = document.documentElement;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function fail() { window.dispatchEvent(new Event('m4-plant3d-failed')); }

  /* ======================================================================
     renderer, camera, light
     ====================================================================== */
  // How much work the graphics chip gets: 0 = computers, 1 = phones and tablets, 2 and 3 = after the graphics
  // have failed on this device (see "the graphics stopped" near the end of this file).
  var effort = window.matchMedia('(hover: none)').matches || Math.min(screen.width, screen.height) < 700 ? 1 : 0;
  var renderer, world = new THREE.Scene();
  function makeRenderer() {
    var r = new THREE.WebGLRenderer({ antialias: effort < 2, powerPreference: effort ? 'default' : 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio || 1, effort < 2 ? 2 : effort < 3 ? 1.5 : 1));
    r.outputEncoding = THREE.sRGBEncoding;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.shadowMap.enabled = effort < 3;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.shadowMap.autoUpdate = !effort;    // phones draw the shadows only now and then (see renderOnce)
    var pmrem = new THREE.PMREMGenerator(r);
    world.environment = pmrem.fromScene(new THREE.RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    r.domElement.setAttribute('aria-hidden', 'true');
    r.domElement.addEventListener('webglcontextlost', graphicsStopped);
    renderer = r;
    stage.appendChild(r.domElement);
  }
  try { makeRenderer(); } catch (e) { fail(); return; }

  var camera = new THREE.PerspectiveCamera(18, 3, 2, 700);
  var CAM = new THREE.Vector3(0, 30, 120), LOOK = new THREE.Vector3(0, 8.6, 0);
  var HALF_W = 49;                      // world units visible left and right of the middle (at z = 0)

  var hemi = new THREE.HemisphereLight(0xe2ebf3, 0x5c544c, 0.9);
  world.add(hemi);
  var sun = new THREE.DirectionalLight(0xfff0dc, 2.2);
  sun.position.set(-34, 70, 46);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(effort ? 1024 : 2048);
  var sc = sun.shadow.camera;
  sc.left = -64; sc.right = 64; sc.top = 44; sc.bottom = -44; sc.near = 10; sc.far = 220;
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  world.add(sun); world.add(sun.target);

  /* ======================================================================
     helpers
     ====================================================================== */
  var seed = 20261214;
  function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
  function rr(a, b) { return a + (b - a) * rnd(); }
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function ss(x) { x = clamp01(x); return x * x * (3 - 2 * x); }
  function seg(t, a, b) { return ss((t - a) / (b - a)); }
  function frac(x) { return x - Math.floor(x); }
  function lerp(a, b, f) { return a + (b - a) * f; }
  function V(x, y, z) { return new THREE.Vector3(x, y, z); }
  var UP = V(0, 1, 0), XAX = V(1, 0, 0), ZAX = V(0, 0, 1);
  var tmpV = V(0, 0, 0), tmpV2 = V(0, 0, 0), tmpQ = new THREE.Quaternion(), tmpM = new THREE.Matrix4(), ONE = V(1, 1, 1);
  // flicker: a smooth pseudo-random wobble between 0 and 1
  function flick(t, k) { return 0.5 + 0.22 * Math.sin(t * 13.1 + k) + 0.17 * Math.sin(t * 29.3 + 2 * k) + 0.11 * Math.sin(t * 57.7 + 3 * k); }
  // keyframes [[t, x, y, z], ...]: eased between keys, held before the first and after the last
  function track(keys, t, out) {
    if (t <= keys[0][0]) return out.set(keys[0][1], keys[0][2], keys[0][3]);
    for (var i = 0; i < keys.length - 1; i++) {
      if (t < keys[i + 1][0]) {
        var a = keys[i], b = keys[i + 1], f = ss((t - a[0]) / (b[0] - a[0]));
        return out.set(lerp(a[1], b[1], f), lerp(a[2], b[2], f), lerp(a[3], b[3], f));
      }
    }
    var k = keys[keys.length - 1];
    return out.set(k[1], k[2], k[3]);
  }
  function track1(keys, t) {
    if (t <= keys[0][0]) return keys[0][1];
    for (var i = 0; i < keys.length - 1; i++) {
      if (t < keys[i + 1][0]) return lerp(keys[i][1], keys[i + 1][1], ss((t - keys[i][0]) / (keys[i + 1][0] - keys[i][0])));
    }
    return keys[keys.length - 1][1];
  }

  function makeCanvas(w, h, draw) {
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    return c;
  }
  function tex(canvas, rx, ry, linear) {
    var t = new THREE.CanvasTexture(canvas);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx || 1, ry || 1);
    if (!linear) t.encoding = THREE.sRGBEncoding;
    t.anisotropy = 4;
    return t;
  }
  function noisy(g, w, h, base, amount) {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    var img = g.getImageData(0, 0, w, h), d = img.data;
    for (var i = 0; i < d.length; i += 4) { var n = rr(-amount, amount); d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    g.putImageData(img, 0, 0);
  }

  // textures, all drawn here
  var GLOW = tex(makeCanvas(128, 128, function (g) {
    var r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.18, 'rgba(255,255,255,.75)');
    r.addColorStop(0.5, 'rgba(255,255,255,.18)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  }));
  var SMOKE = tex(makeCanvas(128, 128, function (g) {
    for (var i = 0; i < 28; i++) {
      var x = 64 + rr(-24, 24), y = 64 + rr(-24, 24), r = rr(14, 36);
      var gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    }
  }));
  var PUFF = tex(makeCanvas(128, 128, function (g) {        // denser clouds: steam and dust
    for (var i = 0; i < 22; i++) {
      var x = 64 + rr(-22, 22), y = 64 + rr(-22, 22), r = rr(16, 34);
      var gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, 'rgba(255,255,255,.42)'); gr.addColorStop(0.6, 'rgba(255,255,255,.2)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    }
  }));
  var CONCRETE = tex(makeCanvas(256, 256, function (g, w, h) {
    noisy(g, w, h, '#9a978f', 12);
    for (var k = 0; k < 46; k++) { g.fillStyle = 'rgba(60,55,48,' + rr(0.03, 0.08) + ')'; g.beginPath(); g.arc(rr(0, w), rr(0, h), rr(6, 34), 0, 7); g.fill(); }
    g.strokeStyle = 'rgba(70,68,62,.35)'; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
  }), 22, 9);
  var BELT_C = makeCanvas(64, 16, function (g, w, h) {
    g.fillStyle = '#2a2c2f'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#45484c'; for (var x = 0; x < w; x += 16) g.fillRect(x, 0, 4, h);
  });
  var CLAD = tex(makeCanvas(64, 64, function (g, w, h) {
    g.fillStyle = '#c3c8cc'; g.fillRect(0, 0, w, h);
    for (var x = 0; x < w; x += 8) { g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x, 0, 2, h); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x + 3, 0, 1, h); }
  }), 4, 2);
  var PANELS = tex(makeCanvas(128, 64, function (g, w, h) {   // water-cooled panels of the arc furnace
    g.fillStyle = '#2f6f86'; g.fillRect(0, 0, w, h);
    for (var x = 0; x < w; x += 6) { g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x, 0, 2, h); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 4, 0, 1, h); }
  }), 6, 1);
  var CRUST = tex(makeCanvas(128, 128, function (g, w, h) {   // liquid metal with floating slag
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    for (var i = 0; i < 70; i++) {
      g.fillStyle = 'rgba(30,14,6,' + rr(0.25, 0.7) + ')';
      g.beginPath(); g.ellipse(rr(0, w), rr(0, h), rr(3, 15), rr(2, 9), rr(0, 3), 0, 7); g.fill();
    }
  }));
  var RAWMIX = tex(makeCanvas(128, 32, function (g, w, h) { noisy(g, w, h, '#4a4340', 26); }), 8, 1);
  var STRAND = tex(makeCanvas(256, 4, function (g, w, h) {   // the strand cools from the mould to the runout
    var gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, '#fff3c4'); gr.addColorStop(0.18, '#ffc35a'); gr.addColorStop(0.55, '#ff7a22'); gr.addColorStop(1, '#d9440f');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }));
  STRAND.wrapS = THREE.ClampToEdgeWrapping;
  var FLAMEFRONT = tex(makeCanvas(256, 32, function (g, w, h) {  // side of the sinter strand: the burning zone moves down
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    for (var x = 0; x < w; x++) {
      var f = x / w, y = Math.min(h, f * h * 1.15), b = Math.max(0, 1 - Math.abs(f - 0.9) * 1.6);
      var gr = g.createLinearGradient(0, y - 7, 0, y + 7);
      gr.addColorStop(0, 'rgba(255,120,30,0)'); gr.addColorStop(0.5, 'rgba(255,150,50,' + (0.75 + 0.25 * b) + ')'); gr.addColorStop(1, 'rgba(255,90,20,0)');
      g.fillStyle = gr; g.fillRect(x, y - 7, 1, 14);
      if (f < 0.07) { g.fillStyle = 'rgba(255,170,60,.9)'; g.fillRect(x, 0, 1, 4); }
    }
  }));
  var IGNITE = tex(makeCanvas(256, 16, function (g, w, h) {    // the hot top of the sinter bed near the hood
    var gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, 'rgba(255,160,60,0)'); gr.addColorStop(0.08, 'rgba(255,170,70,1)'); gr.addColorStop(0.2, 'rgba(255,110,30,.65)');
    gr.addColorStop(0.5, 'rgba(160,50,10,.18)'); gr.addColorStop(1, 'rgba(120,30,5,0)');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }));

  // materials
  var allMats = [];
  function std(color, rough, metal, extra) {
    var m = new THREE.MeshStandardMaterial({ color: color, roughness: rough, metalness: metal });
    if (extra) Object.keys(extra).forEach(function (k) { m[k] = extra[k]; });
    allMats.push(m);
    return m;
  }
  function hot(intensity, color, map) {
    var m = new THREE.MeshStandardMaterial({ color: 0x1a0700, emissive: color || 0xff7a1a, emissiveIntensity: intensity, roughness: 0.6, metalness: 0 });
    if (map) m.emissiveMap = map;
    return m;
  }
  function glowMat(r, g, b, opacity) {
    var m = new THREE.MeshBasicMaterial({ transparent: true, opacity: opacity == null ? 1 : opacity, depthWrite: false, blending: THREE.AdditiveBlending });
    m.color.setRGB(r, g, b);
    return m;
  }
  var M = {
    steel: std(0x9aa1a8, 0.36, 0.8),
    dark: std(0x40464d, 0.5, 0.6),
    shell: std(0x50565d, 0.55, 0.6),
    teal: std(0x2b7d90, 0.48, 0.35),
    blue: std(0x2f5d8a, 0.5, 0.35),
    yellow: std(0xf0b400, 0.5, 0.15),
    grey: std(0xb3b8bd, 0.55, 0.45),
    light: std(0xd9dcde, 0.5, 0.35),
    white: std(0xeae8e3, 0.6, 0.05),
    brick: std(0x8b4a36, 0.85, 0.05),
    concrete: std(0xa5a29b, 0.92, 0),
    copper: std(0xc8784a, 0.32, 0.9),
    graphite: std(0x2b2c2f, 0.55, 0.35),
    rust: std(0x6e4634, 0.8, 0.3),
    ladle: std(0x4a5057, 0.5, 0.6),
    ceramic: std(0xd2cbbd, 0.85, 0),
    clad: std(0xffffff, 0.7, 0.25, { map: CLAD }),
    iron: std(0x3b3a38, 0.8, 0.4),
    pellet: std(0x5a3426, 0.85, 0.05),
    hbi: std(0x55595d, 0.7, 0.5),
    ore: std(0x6e3a26, 0.95, 0.02),
    coke: std(0x262626, 0.9, 0.05),
    lime: std(0xd8d3c8, 0.95, 0),
    sinter: std(0x4b4642, 0.9, 0.1),
    floor: std(0xc4c1ba, 0.95, 0, { map: CONCRETE }),
    panels: std(0xffffff, 0.45, 0.35, { map: PANELS }),
    chequer: std(0x6d737a, 0.6, 0.6),
    frame: std(0x4f5a66, 0.55, 0.55)
  };
  M.ladle.side = THREE.DoubleSide; M.shell.side = THREE.DoubleSide; M.iron.side = THREE.DoubleSide; M.teal.side = THREE.DoubleSide;
  var MOLTEN = hot(2.3, 0xff8a2a, CRUST);            // a liquid steel surface with slag on it
  var BATH = hot(3.0, 0xff9a3a);                     // bright liquid, no slag
  var STREAM = new THREE.MeshBasicMaterial(); STREAM.color.setRGB(3.2, 1.55, 0.45);
  var TUYERE = new THREE.MeshBasicMaterial(); TUYERE.color.setRGB(3.4, 1.9, 0.7);

  function mesh(geo, mat, noShadow) {
    var m = new THREE.Mesh(geo, mat);
    if (!noShadow) { m.castShadow = true; m.receiveShadow = true; }
    return m;
  }
  function put(parent, obj, x, y, z) { obj.position.set(x, y, z); parent.add(obj); return obj; }
  function boxM(w, h, d, mat) { return mesh(new THREE.BoxGeometry(w, h, d), mat); }
  function cylM(rt, rb, h, mat, segs, open) { return mesh(new THREE.CylinderGeometry(rt, rb, h, segs || 24, 1, !!open), mat); }
  // stretch an object of height 1 (along y) from a to b
  function between(obj, a, b) {
    var d = tmpV.subVectors(b, a), len = d.length() || 0.0001;
    obj.position.copy(a).addScaledVector(d, 0.5);
    obj.quaternion.setFromUnitVectors(UP, d.multiplyScalar(1 / len));
    obj.scale.set(1, len, 1);
    return obj;
  }
  var UNIT_BOX = new THREE.BoxGeometry(1, 1, 1), UNIT_CYL = new THREE.CylinderGeometry(1, 1, 1, 16);
  function beam(parent, a, b, size, mat) { var m = mesh(UNIT_BOX, mat); between(m, a, b); m.scale.x = m.scale.z = size; parent.add(m); return m; }
  function pipe(parent, a, b, r, mat) { var m = mesh(UNIT_CYL, mat); between(m, a, b); m.scale.x = m.scale.z = r; parent.add(m); return m; }
  function railing(parent, a, b, h) {
    var n = Math.max(1, Math.round(a.distanceTo(b) / 1.2));
    for (var i = 0; i <= n; i++) { var p = a.clone().lerp(b, i / n); beam(parent, p, V(p.x, p.y + (h || 0.9), p.z), 0.06, M.yellow); }
    beam(parent, V(a.x, a.y + (h || 0.9), a.z), V(b.x, b.y + (h || 0.9), b.z), 0.07, M.yellow);
    beam(parent, V(a.x, a.y + (h || 0.9) / 2, a.z), V(b.x, b.y + (h || 0.9) / 2, b.z), 0.05, M.yellow);
  }
  function sprite(color, size, opacity, additive) {
    var m = new THREE.SpriteMaterial({ map: GLOW, transparent: true, opacity: opacity, depthWrite: false, blending: additive === false ? THREE.NormalBlending : THREE.AdditiveBlending });
    m.color.set(color);
    var s = new THREE.Sprite(m); s.scale.set(size, size, 1); s.userData.size = size; s.userData.opacity = opacity;
    return s;
  }
  function setGlow(s, level) { s.material.opacity = s.userData.opacity * level * glowBoost; s.visible = level > 0.001; }
  function lathe(points, mat, segs) { return mesh(new THREE.LatheGeometry(points.map(function (p) { return new THREE.Vector2(p[0], p[1]); }), segs || 36), mat); }

  // a molten stream between two points (a thin glowing cylinder + a glow where it lands)
  var streams = [];
  function makeStream(parent, r, mat, glowColor) {
    var m = new THREE.Mesh(UNIT_CYL, mat || STREAM); m.visible = false; parent.add(m);
    var g = sprite(glowColor || '#ffb066', glowColor ? 2.8 : 1.6, 0.9); g.visible = false; parent.add(g);
    var s = { mesh: m, glow: g, r: r || 0.12 };
    streams.push(s);
    return s;
  }
  function setStream(s, a, b, on) {
    s.mesh.visible = on; s.glow.visible = on;
    if (!on) return;
    between(s.mesh, a, b);
    var w = s.r * (0.85 + 0.3 * flick(simTime * 1.7, s.r * 10));
    s.mesh.scale.x = s.mesh.scale.z = w;
    s.glow.position.copy(b);
    s.glow.material.opacity = 0.85 * glowBoost;
  }

  // smoke and steam: sprites rising from a point, worked out from the time alone
  var smokes = [];
  function smoke(parent, origin, o) {
    var list = [];
    for (var i = 0; i < o.n; i++) {
      var mat = new THREE.SpriteMaterial({ map: o.map || SMOKE, transparent: true, opacity: 0, depthWrite: false });
      mat.color.set(o.color || '#d9dde0');
      var s = new THREE.Sprite(mat); parent.add(s);
      list.push({ s: s, seed: i / o.n + rr(0, 0.6 / o.n), dx: rr(-1, 1), dz: rr(-1, 1), rot: rr(0, 6) });
    }
    var e = { list: list, origin: origin, o: o, level: 1 };
    smokes.push(e);
    return e;
  }
  function updateSmoke(e, t) {
    var o = e.o, lv = e.level;
    for (var i = 0; i < e.list.length; i++) {
      var p = e.list[i], f = frac(t / o.life + p.seed);
      p.s.visible = lv > 0.01;
      if (!p.s.visible) continue;
      p.s.position.set(e.origin.x + p.dx * o.spread * f + (o.windX || 0.6) * f * o.rise * 0.35,
                       e.origin.y + o.rise * f,
                       e.origin.z + p.dz * o.spread * f);
      var sc = o.size * (0.45 + 1.4 * f);
      p.s.scale.set(sc, sc, 1);
      p.s.material.rotation = p.rot + f * 1.4;
      p.s.material.opacity = o.opacity * Math.sin(Math.PI * f) * lv * smokeBoost;
    }
  }

  // sparks: glowing points thrown from a point, also worked out from the time alone
  var sparkSets = [];
  function sparks(parent, n, o) {
    var geo = new THREE.BufferGeometry();
    var pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    var mat = new THREE.PointsMaterial({ size: o.size || 0.35, map: GLOW, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    var pts = new THREE.Points(geo, mat); pts.frustumCulled = false; parent.add(pts);
    var list = [];
    for (var i = 0; i < n; i++) {
      var a = rr(0, Math.PI * 2), sp = rr(0, o.spread);
      var d = V(o.dir.x, o.dir.y, o.dir.z).normalize();
      // a random direction in a cone around d
      var side = V(Math.cos(a), 0, Math.sin(a)); side.addScaledVector(d, -side.dot(d)).normalize();
      d.addScaledVector(side, Math.tan(sp)).normalize();
      list.push({ d: d, v: rr(o.speed * 0.5, o.speed), life: rr(o.life * 0.5, o.life), seed: rnd() });
    }
    var e = { pts: pts, pos: pos, col: col, list: list, origin: o.origin.clone(), g: o.gravity == null ? 9 : o.gravity, level: 0, color: o.color || [1, 0.62, 0.22] };
    sparkSets.push(e);
    return e;
  }
  function updateSparks(e, t) {
    var lv = e.level;
    e.pts.visible = lv > 0.01;
    if (!e.pts.visible) return;
    for (var i = 0; i < e.list.length; i++) {
      var p = e.list[i], f = frac(t / p.life + p.seed), age = f * p.life, k = i * 3;
      e.pos[k] = e.origin.x + p.d.x * p.v * age;
      e.pos[k + 1] = e.origin.y + p.d.y * p.v * age - 0.5 * e.g * age * age;
      e.pos[k + 2] = e.origin.z + p.d.z * p.v * age;
      var c = (1 - f) * lv * (0.6 + 0.4 * flick(t, i));
      e.col[k] = e.color[0] * c; e.col[k + 1] = e.color[1] * c; e.col[k + 2] = e.color[2] * c;
    }
    e.pts.geometry.attributes.position.needsUpdate = true;
    e.pts.geometry.attributes.color.needsUpdate = true;
  }

  // conveyors: a moving belt with lumps on it
  var conveyors = [];
  var LUMP = new THREE.DodecahedronGeometry(0.17, 0);
  function conveyor(parent, a, b, width, lumpMat, o) {
    o = o || {};
    var d = new THREE.Vector3().subVectors(b, a), len = d.length(), dir = d.clone().normalize();
    var side = new THREE.Vector3().crossVectors(dir, UP).normalize();
    var t = tex(BELT_C, len / 1.2, 1);
    var belt = mesh(new THREE.BoxGeometry(len, 0.12, width), std(0xffffff, 0.85, 0, { map: t }));
    belt.quaternion.setFromUnitVectors(XAX, dir);
    belt.position.copy(a).addScaledVector(d, 0.5);
    parent.add(belt);
    // side stringers and legs
    var sOff = side.clone().multiplyScalar(width / 2 + 0.06);
    beam(parent, a.clone().add(sOff).addScaledVector(UP, -0.05), b.clone().add(sOff).addScaledVector(UP, -0.05), 0.1, M.dark);
    beam(parent, a.clone().sub(sOff).addScaledVector(UP, -0.05), b.clone().sub(sOff).addScaledVector(UP, -0.05), 0.1, M.dark);
    var n = Math.max(1, Math.round(len / 3));
    for (var i = 0; i <= n; i++) {
      var p = a.clone().addScaledVector(d, i / n);
      if (p.y < 0.5 || o.noLegs) continue;
      beam(parent, V(p.x, 0, p.z).add(sOff), V(p.x, p.y - 0.1, p.z).add(sOff), 0.09, M.dark);
      beam(parent, V(p.x, 0, p.z).sub(sOff), V(p.x, p.y - 0.1, p.z).sub(sOff), 0.09, M.dark);
    }
    var count = Math.max(4, Math.round(len / (o.gap || 0.5)));
    var lumps = new THREE.InstancedMesh(o.geo || LUMP, lumpMat, count);
    lumps.castShadow = true;
    parent.add(lumps);
    var info = [];
    for (var j = 0; j < count; j++) info.push({ s: rr(-0.25, 0.25) * width, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(0, 6), rr(0, 6), rr(0, 6))), k: rr(0.7, 1.3) });
    var c = { tex: t, len: len, a: a.clone(), dir: dir, side: side, lumps: lumps, info: info, count: count, speed: o.speed || 1.3, active: o.active };
    conveyors.push(c);
    return c;
  }
  function updateConveyor(c, t) {
    c.tex.offset.x = -frac(t * c.speed / 1.2);
    var on = !c.active || c.active();
    c.lumps.visible = on;
    if (!on) return;
    for (var j = 0; j < c.count; j++) {
      var s = frac(j / c.count + t * c.speed / c.len), inf = c.info[j];
      tmpV.copy(c.a).addScaledVector(c.dir, s * c.len).addScaledVector(UP, 0.2).addScaledVector(c.side, inf.s);
      tmpV2.set(inf.k, inf.k, inf.k);
      tmpM.compose(tmpV, inf.q, tmpV2);
      c.lumps.setMatrixAt(j, tmpM);
    }
    c.lumps.instanceMatrix.needsUpdate = true;
  }

  /* ======================================================================
     the plant
     ====================================================================== */
  var G = { both: new THREE.Group(), bf: new THREE.Group(), ore: new THREE.Group(), eaf: new THREE.Group(), scrap: new THREE.Group(), dri: new THREE.Group(), cc: new THREE.Group(), ingot: new THREE.Group(), far: new THREE.Group() };
  // bf: BF–BOF only; scrap: Scrap–EAF only; dri: DRI–EAF only; ore: both routes that start from ore; eaf: both routes with an arc furnace
  Object.keys(G).forEach(function (k) { world.add(G[k]); });
  var CYCLE = 40;                         // one heat, in seconds
  var simTime = 21;
  var route = 'bof', cast = 'cc';
  try { route = { eaf: 'scrap', scrap: 'scrap', dri: 'dri' }[localStorage.getItem('m4-plant-route')] || 'bof'; cast = localStorage.getItem('m4-plant-cast') === 'ingot' ? 'ingot' : 'cc'; } catch (e) { /* ignore */ }
  // which metal: the process pages come back with #plant (steel) or #aluminium, else the last choice counts
  var metal = 'steel', alRoute = 'primary', alCast = 'dc', cuRoute = 'pyro', cuCast = 'rod', tiRoute = 'ore', tiCast = 'forge', liRoute = 'brine', liCast = 'battery', reRoute = 'rock', reCast = 'sinter', auRoute = 'rock', auCast = 'bars', siRoute = 'siemens', siCast = 'solar';
  try {
    metal = { al: 'al', cu: 'cu', ti: 'ti', li: 'li', re: 're', au: 'au', si: 'si' }[localStorage.getItem('m4-plant-metal')] || 'steel';
    alRoute = localStorage.getItem('m4-plant-al-route') === 'recycled' ? 'recycled' : 'primary';
    alCast = localStorage.getItem('m4-plant-al-cast') === 'trc' ? 'trc' : 'dc';
    cuRoute = { hydro: 'hydro', scrap: 'scrap' }[localStorage.getItem('m4-plant-cu-route')] || 'pyro';
    cuCast = localStorage.getItem('m4-plant-cu-cast') === 'upcast' ? 'upcast' : 'rod';
    tiRoute = localStorage.getItem('m4-plant-ti-route') === 'scrap' ? 'scrap' : 'ore';
    tiCast = { cast: 'cast', print: 'print' }[localStorage.getItem('m4-plant-ti-cast')] || 'forge';
    liRoute = { rock: 'rock', nickel: 'nickel', recycle: 'recycle' }[localStorage.getItem('m4-plant-li-route')] || 'brine';
    liCast = localStorage.getItem('m4-plant-li-cast') === 'metal' ? 'metal' : 'battery';
    reRoute = { clay: 'clay', recycle: 'recycle' }[localStorage.getItem('m4-plant-re-route')] || 'rock';
    reCast = localStorage.getItem('m4-plant-re-cast') === 'bonded' ? 'bonded' : 'sinter';
    auRoute = { heap: 'heap', tough: 'tough', recycle: 'recycle' }[localStorage.getItem('m4-plant-au-route')] || 'rock';
    auCast = localStorage.getItem('m4-plant-au-cast') === 'jewel' ? 'jewel' : 'bars';
    siRoute = { granules: 'granules', short: 'short', recycle: 'recycle' }[localStorage.getItem('m4-plant-si-route')] || 'siemens';
    siCast = siRoute === 'siemens' && localStorage.getItem('m4-plant-si-cast') === 'chip' ? 'chip' : 'solar';
  } catch (e) { /* ignore */ }
  if (location.hash === '#plant') metal = 'steel'; else if (/^#(bf-bof|scrap-eaf|dri-eaf)$/.test(location.hash)) { metal = 'steel'; route = { '#bf-bof': 'bof', '#scrap-eaf': 'scrap', '#dri-eaf': 'dri' }[location.hash]; } else if (location.hash === '#aluminium') metal = 'al'; else if (location.hash === '#copper') metal = 'cu'; else if (location.hash === '#titanium') metal = 'ti'; else if (location.hash === '#battery-metals') metal = 'li'; else if (location.hash === '#rare-earths') metal = 're'; else if (location.hash === '#gold') metal = 'au'; else if (location.hash === '#silicon') metal = 'si';

  // ---------- ground, rails, distant plant ----------
  // the front part (FLOOR_FRONT) only shows in narrow windows and on phones, where the view reaches further down
  var FLOOR_FRONT = 60, floorGeo = new THREE.PlaneGeometry(240, 110 + FLOOR_FRONT), floorUV = floorGeo.attributes.uv;
  for (var fu = 0; fu < floorUV.count; fu++) floorUV.setY(fu, 1 - (1 - floorUV.getY(fu)) * (110 + FLOOR_FRONT) / 110);   // same slab size as before
  var floor = mesh(floorGeo, M.floor);
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, -18 + FLOOR_FRONT / 2); floor.castShadow = false;
  world.add(floor);
  [9.9, 11.3].forEach(function (z) { var l = mesh(new THREE.PlaneGeometry(130, 0.18), std(0xe7b416, 0.7, 0), true); l.rotation.x = -Math.PI / 2; l.position.set(0, 0.015, z); l.receiveShadow = true; world.add(l); });
  function rails(parent, a, b) {
    var d = new THREE.Vector3().subVectors(b, a), len = d.length(), dir = d.clone().normalize(), side = new THREE.Vector3().crossVectors(dir, UP).normalize();
    [-0.55, 0.55].forEach(function (o) { beam(parent, a.clone().addScaledVector(side, o).setY(0.07), b.clone().addScaledVector(side, o).setY(0.07), 0.12, M.steel); });
    var n = Math.round(len / 0.7), sl = new THREE.InstancedMesh(UNIT_BOX, M.rust, n + 1);
    for (var i = 0; i <= n; i++) {
      tmpV.copy(a).addScaledVector(d, i / n).setY(0.03);
      tmpQ.setFromUnitVectors(XAX, side);
      tmpM.compose(tmpV, tmpQ, tmpV2.set(1.6, 0.06, 0.22));
      sl.setMatrixAt(i, tmpM);
    }
    sl.receiveShadow = true; parent.add(sl);
  }
  // far away: halls and chimneys in the haze
  (function () {
    var hallMat = std(0xb4b9be, 0.8, 0.2, { map: CLAD });
    [[-36, -32, 30, 11, 10], [-6, -40, 26, 15, 12], [30, -30, 34, 12, 10], [52, -44, 20, 9, 10]].forEach(function (h) {
      var m = boxM(h[2], h[3], h[4], hallMat); put(G.far, m, h[0], h[3] / 2, h[1]);
      var roof = mesh(new THREE.CylinderGeometry(0.01, h[4] * 0.62, 2.2, 4, 1), M.grey); roof.rotation.y = Math.PI / 4; roof.scale.set(h[2] / h[4] * 1.0, 1, 1);
      put(G.far, roof, h[0], h[3] + 1.1, h[1]);
    });
    [[-44, -36, 28], [8, -48, 30], [44, -40, 24]].forEach(function (c) {
      put(G.far, cylM(0.75, 1.0, c[2], M.light, 20), c[0], c[2] / 2, c[1]);
      put(G.far, cylM(0.77, 0.8, 1.6, std(0xc8392b, 0.6, 0.1), 20), c[0], c[2] - 1.5, c[1]);
      put(G.far, cylM(0.81, 0.84, 1.6, std(0xc8392b, 0.6, 0.1), 20), c[0], c[2] - 5.5, c[1]);
      smoke(G.far, V(c[0], c[2] + 0.4, c[1]), { n: 8, life: 9, rise: 9, spread: 2.2, size: 4.5, opacity: 0.35, windX: 1.2, color: '#d5d9dc' });
    });
  })();

  var farSmokes = smokes.slice();

  /* ---------------- primary metallurgy ---------------- */

  // raw materials yard
  function pile(parent, x, z, r, h, mat, sx) {
    var geo = new THREE.ConeGeometry(r, h, 48, 8, true), pos = geo.attributes.position, v = new THREE.Vector3();
    for (var i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      var up = (v.y + h / 2) / h;
      if (up > 0.001 && up < 0.999) {
        var k = 1 + 0.08 * Math.sin(v.x * 3.1 + v.z * 1.7 + x) + 0.06 * Math.sin(v.x * 7.3 - v.z * 5.1);
        v.x *= k; v.z *= k; v.y += 0.1 * Math.sin(v.x * 5 + v.z * 3) * up;
      }
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    geo.computeVertexNormals();
    var m = mesh(geo, mat); m.position.set(x, h / 2 - 0.02, z); m.scale.x = sx || 1.4; m.rotation.y = rr(-0.3, 0.3);
    parent.add(m); return m;
  }
  pile(G.bf, -45.6, -10.4, 3.2, 2.7, M.ore, 1.5);
  pile(G.bf, -40.6, -12.6, 2.7, 2.3, M.coke, 1.4);
  pile(G.bf, -42.4, -5.6, 2.2, 1.7, M.lime, 1.5);
  var DRORE = std(0x6b2a18, 0.95, 0.02), DRPEL = std(0x4d2015, 0.9, 0.05);
  pile(G.dri, -40.6, -12.6, 2.7, 2.3, DRORE, 1.4);
  pile(G.dri, -45.8, -10.2, 3.0, 2.5, DRPEL, 1.4);
  pile(G.dri, -42.4, -5.6, 2.2, 1.7, M.lime, 1.5);
  pile(G.scrap, -45.6, -3.0, 2.0, 1.6, M.lime, 1.5);
  (function scrapHeap() {
    var n = 260, heap = new THREE.InstancedMesh(UNIT_BOX, std(0xffffff, 0.75, 0.5), n), c = new THREE.Color();
    for (var i = 0; i < n; i++) {
      var a = rr(0, Math.PI * 2), d = Math.sqrt(rnd()), x = -45.8 + Math.cos(a) * d * 4.6, z = -9.6 + Math.sin(a) * d * 3.0;
      var y = 2.6 * Math.pow(1 - d, 1.2) * rnd() + 0.1;
      tmpQ.setFromEuler(new THREE.Euler(rr(0, 3), rr(0, 3), rr(0, 3)));
      tmpM.compose(tmpV.set(x, y, z), tmpQ, tmpV2.set(rr(0.25, 1.1), rr(0.06, 0.25), rr(0.15, 0.6)));
      heap.setMatrixAt(i, tmpM);
      heap.setColorAt(i, c.setHSL(rr(0.03, 0.08), rr(0.25, 0.55), rr(0.18, 0.42)));
    }
    heap.castShadow = heap.receiveShadow = true;
    G.scrap.add(heap);
  })();
  conveyor(G.ore, V(-41.8, 0.6, -3.6), V(-39.2, 3.5, -1.4), 0.8, M.ore, { speed: 1.1 });

  // ore conditioning: jaw crusher and vibrating screen
  var crusher = new THREE.Group(); put(G.ore, crusher, -38.6, 0, -1.2);
  put(crusher, boxM(2.6, 1.4, 2.4, M.concrete), 0, 0.7, 0);
  put(crusher, boxM(1.8, 1.7, 1.7, M.teal), 0, 2.25, 0);
  var hopper = mesh(new THREE.CylinderGeometry(1.35, 0.55, 1.1, 4, 1, true), M.teal); hopper.rotation.y = Math.PI / 4; put(crusher, hopper, 0, 3.65, 0);
  var flywheels = [];
  [-1, 1].forEach(function (s) {
    var w = new THREE.Group(); put(crusher, w, 0.1, 2.3, s * 1.02);
    var disc = cylM(0.82, 0.82, 0.16, M.dark, 28); disc.rotation.x = Math.PI / 2; w.add(disc);
    var spoke = boxM(1.5, 0.2, 0.2, M.yellow); spoke.position.z = s * 0.06; w.add(spoke);
    flywheels.push(w);
  });
  var screenDeck = new THREE.Group(); put(G.ore, screenDeck, -36.2, 1.55, -1.0);
  var deck = boxM(2.8, 0.16, 1.5, M.steel); deck.rotation.z = -0.22; screenDeck.add(deck);
  var deckSide = boxM(2.8, 0.4, 0.08, M.teal); deckSide.rotation.z = -0.22; deckSide.position.z = 0.78; screenDeck.add(deckSide);
  var deckSide2 = deckSide.clone(); deckSide2.position.z = -0.78; screenDeck.add(deckSide2);
  put(G.ore, boxM(2.6, 1.0, 1.4, M.dark), -36.2, 0.5, -1.0);
  conveyor(G.bf, V(-34.6, 0.9, -0.8), V(-36.6, 3.0, 4.2), 0.8, M.ore, { speed: 1.1 });
  conveyor(G.dri, V(-34.9, 0.9, -1.9), V(-34.4, 3.3, -6.2), 0.7, M.ore, { speed: 1.1 });

  // sinter strand (BF route)
  var sinter = new THREE.Group(); G.bf.add(sinter);
  var SX0 = -37.4, SX1 = -29.4, SZ = 5.4, SY = 1.95, SL = SX1 - SX0, SXc = (SX0 + SX1) / 2;
  put(sinter, boxM(SL + 0.4, 1.0, 2.2, M.dark), SXc, 0.5, SZ);
  for (var wb = 0; wb < 8; wb++) { var w = mesh(new THREE.CylinderGeometry(0.62, 0.14, 0.7, 4), M.shell); w.rotation.y = Math.PI / 4; put(sinter, w, SX0 + 0.6 + wb * 0.98, 1.25, SZ); }
  var bedTop = mesh(new THREE.BoxGeometry(SL, 0.36, 1.9), std(0xffffff, 0.95, 0.05, { map: RAWMIX })); put(sinter, bedTop, SXc, SY, SZ);
  var ignite = new THREE.Mesh(new THREE.PlaneGeometry(SL, 1.9), new THREE.MeshBasicMaterial({ map: IGNITE, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  ignite.material.color.setRGB(1.8, 1.4, 1.1); ignite.rotation.x = -Math.PI / 2; put(sinter, ignite, SXc, SY + 0.19, SZ);
  var flameSide = new THREE.Mesh(new THREE.PlaneGeometry(SL, 0.36), new THREE.MeshStandardMaterial({ color: 0x2a2420, emissive: 0xff7a26, emissiveMap: FLAMEFRONT, emissiveIntensity: 1.6, roughness: 0.9 }));
  put(sinter, flameSide, SXc, SY, SZ + 0.955);
  var seams = new THREE.InstancedMesh(UNIT_BOX, M.dark, 16); sinter.add(seams);
  put(sinter, boxM(1.5, 0.9, 2.3, M.brick), SX0 + 1.3, SY + 0.75, SZ);   // ignition hood
  var hoodGlow = sprite('#ff9a40', 3.2, 0.8); put(sinter, hoodGlow, SX0 + 1.3, SY + 0.3, SZ + 1.2);
  var feedHop = mesh(new THREE.CylinderGeometry(0.9, 0.35, 0.9, 4, 1, true), M.teal); feedHop.rotation.y = Math.PI / 4; put(sinter, feedHop, SX0 + 0.3, SY + 0.9, SZ);
  var chunks = new THREE.InstancedMesh(LUMP, hot(1.6, 0xff6a20), 6); chunks.castShadow = true; sinter.add(chunks);
  put(sinter, boxM(1.2, 1.2, 1.6, M.dark), SX1 + 0.8, 0.6, SZ);
  conveyor(sinter, V(SX1 + 1.2, 0.9, SZ - 0.8), V(-30.4, 3.6, -0.6), 0.8, M.sinter, { speed: 1.2 });
  put(sinter, cylM(0.7, 0.95, 20, M.light, 20), -40.4, 10, -16.5);   // sinter plant stack
  var sinterSmoke = smoke(sinter, V(-40.4, 20.5, -16.5), { n: 10, life: 8, rise: 8, spread: 1.8, size: 4, opacity: 0.45, windX: 1.0 });

  // pelletizing disc (BF–BOF and DRI–EAF)
  var discRig = new THREE.Group(); put(G.ore, discRig, -33.4, 0, -7.4);
  put(discRig, boxM(2.8, 0.6, 2.2, M.concrete), 0, 0.3, 0);
  beam(discRig, V(-1.0, 0.6, -0.6), V(-0.3, 2.3, -0.2), 0.22, M.teal);
  beam(discRig, V(1.0, 0.6, -0.6), V(0.3, 2.3, -0.2), 0.22, M.teal);
  var disc = new THREE.Group(); put(discRig, disc, 0, 2.5, 0.2); disc.rotation.x = Math.PI / 4;
  var pan = new THREE.Group(); disc.add(pan);
  var panWall = mesh(new THREE.CylinderGeometry(1.65, 1.65, 0.55, 40, 1, true), M.teal); pan.add(panWall);
  var panBottom = mesh(new THREE.CircleGeometry(1.65, 40), M.shell); panBottom.rotation.x = -Math.PI / 2; panBottom.position.y = -0.27; pan.add(panBottom);
  put(pan, boxM(0.12, 0.1, 1.5, M.yellow), 0.6, -0.2, 0);
  var PELLET = new THREE.SphereGeometry(0.13, 8, 6);
  var pellets = new THREE.InstancedMesh(PELLET, M.pellet, 44); pellets.castShadow = true; disc.add(pellets);
  var pelletInfo = []; for (var pi = 0; pi < 44; pi++) pelletInfo.push({ s: rnd(), r: rr(0.35, 1.45), y: rr(-0.2, -0.05) });
  conveyor(G.ore, V(-32.2, 0.8, -5.6), V(-30.6, 3.5, -3.6), 0.7, M.pellet, { speed: 1.0, geo: PELLET, gap: 0.35 });

  // stockhouse and skip hoist (feeds the top of the blast furnace or of the DRI shaft)
  put(G.ore, boxM(3.4, 4.4, 4.4, M.clad), -29.8, 2.2, -2.6);
  put(G.ore, boxM(3.6, 0.3, 4.6, M.grey), -29.8, 4.5, -2.6);
  var SKIP_A = V(-28.2, 0.8, -1.9), SKIP_B = V(-23.4, 19.4, -1.3);
  beam(G.ore, SKIP_A.clone().setZ(-2.45), SKIP_B.clone().setZ(-1.85), 0.18, M.teal);
  beam(G.ore, SKIP_A.clone().setZ(-1.35), SKIP_B.clone().setZ(-0.75), 0.18, M.teal);
  for (var k = 1; k < 9; k++) {
    var p = SKIP_A.clone().lerp(SKIP_B, k / 9);
    beam(G.ore, V(p.x, p.y, p.z - 0.55), V(p.x, p.y, p.z + 0.55), 0.1, M.teal);
    if (k % 3 === 0) beam(G.ore, V(p.x, 0, p.z), V(p.x, p.y - 0.1, p.z), 0.16, M.dark);
  }
  var skips = [0, 1].map(function (i) { var s = boxM(0.9, 0.62, 0.5, M.dark); s.userData.z = i ? 0.28 : -0.28; G.ore.add(s); return s; });

  // blast furnace (BF route)
  var bf = new THREE.Group(); put(G.bf, bf, -22, 0, -1);
  put(bf, cylM(3.4, 3.6, 2.6, M.concrete, 32), 0, 1.3, 0);
  var bfProfile = [[0, 2.6], [2.35, 2.6], [2.35, 5.6], [3.0, 7.6], [3.0, 8.6], [2.25, 15.6], [2.25, 16.3], [1.0, 17.3], [0, 17.3]];
  bf.add(lathe(bfProfile, M.shell, 40));
  [9.8, 11.6, 13.4, 15.0].forEach(function (y) {
    var r = 3.0 - (y - 8.6) * (0.75 / 7.0) + 0.05;
    var band = mesh(new THREE.TorusGeometry(r, 0.07, 6, 48), M.dark); band.rotation.x = Math.PI / 2; put(bf, band, 0, y, 0);
  });
  var bustle = mesh(new THREE.TorusGeometry(3.6, 0.34, 10, 48), M.brick); bustle.rotation.x = Math.PI / 2; put(bf, bustle, 0, 6.4, 0);
  var tuyereGlows = [];
  for (var tu = 0; tu < 12; tu++) {
    var ang = tu / 12 * Math.PI * 2, cx = Math.cos(ang), cz = Math.sin(ang);
    pipe(bf, V(cx * 3.55, 6.15, cz * 3.55), V(cx * 2.45, 5.1, cz * 2.45), 0.11, M.dark);
    var eye = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), TUYERE); put(bf, eye, cx * 2.4, 5.05, cz * 2.4);
    if (cz > -0.2) { var tg = sprite('#ff9a40', 1.1, 0.7); put(bf, tg, cx * 2.6, 5.05, cz * 2.6); tuyereGlows.push(tg); }
  }
  for (var col = 0; col < 4; col++) {
    var ca = Math.PI / 4 + col * Math.PI / 2;
    beam(bf, V(Math.cos(ca) * 4.4, 2.6, Math.sin(ca) * 4.4), V(Math.cos(ca) * 4.4, 19.6, Math.sin(ca) * 4.4), 0.36, M.frame);
  }
  [8.6, 16.3].forEach(function (y) {
    var deckR = mesh(new THREE.RingGeometry(y < 10 ? 3.1 : 2.35, 4.7, 40), M.chequer); deckR.rotation.x = -Math.PI / 2; put(bf, deckR, 0, y, 0);
    deckR.material = M.chequer; deckR.material.side = THREE.DoubleSide;
    var hr = mesh(new THREE.TorusGeometry(4.65, 0.05, 6, 56), M.yellow); hr.rotation.x = Math.PI / 2; put(bf, hr, 0, y + 0.9, 0);
  });
  put(bf, cylM(0.95, 0.95, 1.7, M.teal, 20), 0, 18.15, 0);
  put(bf, mesh(new THREE.ConeGeometry(1.0, 0.8, 20), M.teal), 0, 19.4, 0);
  pipe(bf, V(-1.3, 16.8, 0.6), V(-1.0, 21.8, 0.4), 0.42, M.light);
  pipe(bf, V(1.3, 16.8, 0.6), V(1.0, 21.8, 0.4), 0.42, M.light);
  pipe(bf, V(-1.4, 21.8, 0.4), V(1.4, 21.8, 0.4), 0.48, M.light);
  pipe(bf, V(0, 21.8, 0.4), V(-4.8, 12.6, -7.6), 0.55, M.light);
  put(bf, cylM(1.45, 1.45, 4.4, M.light, 24), -5.2, 9.6, -8.4);
  put(bf, mesh(new THREE.ConeGeometry(1.45, 2.0, 24), M.light), -5.2, 6.4, -8.4).rotation.x = Math.PI;
  for (var dl = 0; dl < 4; dl++) { var da = dl * Math.PI / 2 + 0.6; beam(bf, V(-5.2 + Math.cos(da) * 1.6, 0, -8.4 + Math.sin(da) * 1.6), V(-5.2 + Math.cos(da) * 1.2, 8.0, -8.4 + Math.sin(da) * 1.2), 0.2, M.dark); }
  var bfSteam = smoke(bf, V(0, 22.4, 0.4), { n: 9, life: 7, rise: 6, spread: 1.4, size: 3.2, opacity: 0.4, windX: 1.1 });
  // cast house: floor, runner and spout over the torpedo track
  put(bf, boxM(7.2, 0.5, 5.6, M.concrete), -0.2, 2.95, 3.0);
  [-3.4, -0.2, 3.0].forEach(function (x) { put(bf, boxM(0.45, 2.7, 0.45, M.concrete), x, 1.35, 5.4); });
  railing(bf, V(-3.7, 3.2, 5.75), V(-0.9, 3.2, 5.75)); railing(bf, V(0.9, 3.2, 5.75), V(3.3, 3.2, 5.75));
  put(bf, boxM(0.7, 0.35, 5.4, M.brick), 0, 3.35, 3.2);
  var runner = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 5.3), MOLTEN); runner.rotation.x = -Math.PI / 2; put(bf, runner, 0, 3.53, 3.2);
  var runnerGlow = sprite('#ff9a40', 3.4, 0.7); put(bf, runnerGlow, 0, 3.9, 4.6);
  var tapStream = makeStream(G.bf, 0.16);

  // hot blast stoves (BF route), behind the converter
  var stoves = new THREE.Group(); G.bf.add(stoves);
  [-18.6, -16.2, -13.8].forEach(function (x) {
    put(stoves, cylM(1.1, 1.15, 11, M.grey, 28), x, 5.5, -11.2);
    put(stoves, mesh(new THREE.SphereGeometry(1.1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.grey), x, 11, -11.2);
    put(stoves, cylM(1.18, 1.18, 0.2, M.dark, 28), x, 9.2, -11.2);
    pipe(stoves, V(x, 8.2, -10.1), V(x, 8.2, -9.6), 0.3, M.grey);
  });
  pipe(stoves, V(-13.2, 8.2, -9.6), V(-22.4, 8.2, -9.6), 0.4, M.grey);
  pipe(stoves, V(-22, 8.2, -9.6), V(-22, 8.2, -4.9), 0.4, M.grey);
  pipe(stoves, V(-22, 8.3, -4.9), V(-22, 6.5, -4.7), 0.4, M.grey);

  // torpedo car (BF route)
  rails(G.bf, V(-27, 0, 6.9), V(-14.6, 0, 6.9));
  var torpedo = new THREE.Group(); G.bf.add(torpedo);
  var torBody = new THREE.Group(); put(torpedo, torBody, 0, 1.55, 0);
  var cap = mesh(new THREE.CapsuleGeometry(0.88, 5.0, 8, 24), std(0x4d4642, 0.6, 0.55)); cap.rotation.z = Math.PI / 2; torBody.add(cap);
  put(torBody, cylM(0.36, 0.42, 0.42, M.dark, 18), 0, 0.98, 0);
  var torMouth = new THREE.Mesh(new THREE.CircleGeometry(0.3, 18), MOLTEN); torMouth.rotation.x = -Math.PI / 2; put(torBody, torMouth, 0, 1.2, 0);
  [-2.2, 2.2].forEach(function (x) {
    put(torpedo, boxM(1.6, 0.42, 1.3, M.dark), x, 0.62, 0);
    [-0.5, 0.5].forEach(function (dx) { [-0.62, 0.62].forEach(function (z) { var wh = cylM(0.3, 0.3, 0.14, M.steel, 14); wh.rotation.x = Math.PI / 2; put(torpedo, wh, x + dx, 0.32, z); }); });
  });
  var torStream = makeStream(G.bf, 0.13);

  // crane runways: one steel frame for the charging crane and the ladle crane. The back row is solid steel;
  // the front row is drawn see-through (a cutaway), so it never hides the machines.
  var GHOST = new THREE.MeshStandardMaterial({ color: 0x55606b, roughness: 0.6, metalness: 0.3, transparent: true, opacity: 0.16, depthWrite: false });
  var RUN_ZB = -6.6, RUN_ZF = 9.6, RUN_COLS = [-18.2, -8.6, 3.2, 15.2];
  function ghostBeam(parent, a, b, size) { var m = beam(parent, a, b, size, GHOST); m.castShadow = false; m.receiveShadow = false; return m; }
  (function () {
    RUN_COLS.forEach(function (x) {
      beam(G.both, V(x, 0, RUN_ZB), V(x, 16.15, RUN_ZB), 0.42, M.frame);
      put(G.both, boxM(0.9, 0.12, 0.9, M.dark), x, 0.06, RUN_ZB);
      ghostBeam(G.both, V(x, 0, RUN_ZF), V(x, 16.15, RUN_ZF), 0.42);
    });
    // charging crane runway (lower), ladle crane runway (upper, the whole bay)
    beam(G.both, V(-18.4, 14.6, RUN_ZB), V(-8.4, 14.6, RUN_ZB), 0.5, M.frame);
    ghostBeam(G.both, V(-18.4, 14.6, RUN_ZF), V(-8.4, 14.6, RUN_ZF), 0.5);
    beam(G.both, V(-18.4, 16.4, RUN_ZB), V(15.4, 16.4, RUN_ZB), 0.5, M.frame);
    ghostBeam(G.both, V(-18.4, 16.4, RUN_ZF), V(15.4, 16.4, RUN_ZF), 0.5);
    for (var x = -18.2; x < 15.2; x += 2.4) beam(G.both, V(x, 15.55, RUN_ZB), V(x + 2.4, 16.15, RUN_ZB), 0.12, M.frame);   // a light truss under the long girder
  })();
  // a crane: bridge across the bay (along z), trolley, ropes and a hook beam with two hooks
  function makeCrane(parent, y) {
    var bridge = boxM(0.7, 0.7, RUN_ZF - RUN_ZB + 0.8, M.yellow); bridge.position.set(0, y + 0.55, (RUN_ZB + RUN_ZF) / 2); parent.add(bridge);
    var trolley = boxM(1.5, 0.6, 1.5, M.yellow); parent.add(trolley);
    var ropes = [mesh(UNIT_CYL, M.dark), mesh(UNIT_CYL, M.dark)]; ropes.forEach(function (r) { parent.add(r); });
    var lifter = new THREE.Group(); parent.add(lifter);
    put(lifter, boxM(0.35, 0.4, 3.3, M.dark), 0, 0, 0);
    var hookL = boxM(0.2, 1.3, 0.2, M.dark), hookR = boxM(0.2, 1.3, 0.2, M.dark); lifter.add(hookL); lifter.add(hookR);
    return { bridge: bridge, trolley: trolley, ropes: ropes, lifter: lifter, hooks: [hookL, hookR], y: y };
  }
  // hookY: height of the trunnions (or bucket bail); span: half distance between the hooks
  function setCrane(c, x, z, hookY, span) {
    c.bridge.position.x = x;
    c.trolley.position.set(x, c.y + 1.1, z);
    var ly = hookY + 1.35;
    c.lifter.position.set(x, ly, z);
    c.hooks[0].position.set(0, -0.65, -span); c.hooks[1].position.set(0, -0.65, span);
    c.lifter.children[0].scale.z = (span * 2 + 0.4) / 3.3;
    between(c.ropes[0], V(x - 0.3, c.y + 0.85, z), V(x - 0.3, ly + 0.15, z)); c.ropes[0].scale.x = c.ropes[0].scale.z = 0.05;
    between(c.ropes[1], V(x + 0.3, c.y + 0.85, z), V(x + 0.3, ly + 0.15, z)); c.ropes[1].scale.x = c.ropes[1].scale.z = 0.05;
  }
  var chargeCrane = makeCrane(G.both, 14.6);

  // ladles: steel ladles (two), the hot metal ladle in the BF route
  function makeLadle(scale, lip) {
    var g = new THREE.Group(), s = scale || 1;
    var pts = [[0, 0], [0.98, 0], [1.06, 0.1], [1.2, 2.08], [1.3, 2.18], [1.3, 2.32], [1.14, 2.32], [1.08, 2.2], [0.94, 0.26], [0, 0.26]];
    var body = lathe(pts.map(function (p) { return [p[0] * s, p[1] * s]; }), M.ladle, 32); g.add(body);
    [0.6, 1.55].forEach(function (y) { var b = mesh(new THREE.TorusGeometry((1.035 + y * 0.072) * s + 0.03, 0.06 * s, 6, 36), M.dark); b.rotation.x = Math.PI / 2; put(g, b, 0, y * s, 0); });
    [-1, 1].forEach(function (k) { var tr = cylM(0.17 * s, 0.17 * s, 0.4 * s, M.steel, 12); tr.rotation.x = Math.PI / 2; put(g, tr, 0, 1.75 * s, k * 1.32 * s); });
    if (lip) put(g, boxM(0.5 * s, 0.14 * s, 0.6 * s, M.ladle), 1.32 * s, 2.24 * s, 0);
    put(g, cylM(0.2 * s, 0.2 * s, 0.25 * s, M.dark, 12), 0.35 * s, -0.12 * s, 0);
    var surf = new THREE.Mesh(new THREE.CircleGeometry(1.1 * s, 32), MOLTEN); surf.rotation.x = -Math.PI / 2; g.add(surf);
    var glow = sprite('#ffa050', 2.6 * s, 0.55); g.add(glow);
    var L = { g: g, s: s, surf: surf, glow: glow, fill: 0 };
    return L;
  }
  function setFill(L, f) {
    L.fill = f;
    var on = f > 0.02, y = (0.3 + f * 1.82) * L.s;
    L.surf.visible = on; L.surf.position.y = y;
    var r = (0.96 + f * 0.22) * L.s; L.surf.scale.set(r / (1.1 * L.s), r / (1.1 * L.s), 1);
    L.glow.position.y = y + 0.4 * L.s; setGlow(L.glow, on ? 0.4 + 0.6 * f : 0);
  }
  var hml = makeLadle(0.9, true); G.bf.add(hml.g);
  put(G.bf, boxM(3.0, 0.04, 3.0, std(0x2a2a2a, 0.95, 0)), -17.0, 0.02, 4.4);
  var hmlPour = makeStream(G.bf, 0.12);

  // basic oxygen furnace (BF route)
  var BOF_X = -12.9, TRUN_Y = 5.6;
  var bof = new THREE.Group(); G.bf.add(bof);
  [-2.95, 2.95].forEach(function (z) { put(bof, boxM(1.0, TRUN_Y, 1.1, M.frame), BOF_X, TRUN_Y / 2, z); put(bof, cylM(0.5, 0.5, 0.5, M.dark, 16), BOF_X, TRUN_Y, z).rotation.x = Math.PI / 2; });
  put(bof, boxM(1.3, 1.2, 0.9, M.blue), BOF_X - 0.4, TRUN_Y - 0.8, -3.8);
  var vessel = new THREE.Group(); put(bof, vessel, BOF_X, TRUN_Y, 0);
  vessel.add(lathe([[0, -2.55], [1.0, -2.5], [1.65, -2.2], [1.95, -1.6], [1.98, 0.9], [1.45, 2.05], [0.94, 2.62], [0.94, 2.92], [0.76, 2.92], [0.76, 2.62], [1.2, 2.0], [1.7, 0.9], [1.7, -1.4], [0, -1.6]], M.shell, 40));
  var lipRing = mesh(new THREE.TorusGeometry(0.86, 0.12, 8, 30), std(0x8f8a82, 0.9, 0.2)); lipRing.rotation.x = Math.PI / 2; put(vessel, lipRing, 0, 2.94, 0);
  var tring = mesh(new THREE.TorusGeometry(2.15, 0.2, 10, 48), M.blue); tring.rotation.x = Math.PI / 2; put(vessel, tring, 0, 0.2, 0);
  [-1, 1].forEach(function (k) { var pin = cylM(0.3, 0.3, 0.8, M.steel, 14); pin.rotation.x = Math.PI / 2; put(vessel, pin, 0, 0, k * 2.5); });
  var taphole = cylM(0.13, 0.13, 0.6, M.dark, 10); taphole.rotation.z = -0.8; put(vessel, taphole, 1.5, 1.95, 0);
  var bofBath = new THREE.Mesh(new THREE.CircleGeometry(1.5, 30), MOLTEN); bofBath.rotation.x = -Math.PI / 2; put(vessel, bofBath, 0, -0.6, 0);
  var bofMouthGlow = sprite('#ffb060', 3.4, 0.8); put(vessel, bofMouthGlow, 0, 3.2, 0);
  var lance = mesh(UNIT_CYL, M.steel); bof.add(lance);
  var lanceTop = boxM(0.7, 0.6, 0.7, M.yellow); bof.add(lanceTop);
  var bofHood = mesh(new THREE.CylinderGeometry(0.95, 1.75, 1.3, 28, 1, true), M.teal); put(bof, bofHood, BOF_X, 11.25, 0);
  pipe(bof, V(BOF_X, 11.85, 0), V(BOF_X, 13.6, -3.6), 0.85, M.teal);
  pipe(bof, V(BOF_X, 13.6, -3.6), V(BOF_X, 13.6, -8.0), 0.85, M.teal);
  var flame = new THREE.Mesh(new THREE.ConeGeometry(0.8, 2.8, 20, 1, true), glowMat(2.6, 1.3, 0.45, 0.6)); flame.rotation.x = Math.PI; bof.add(flame);
  var flameGlow = sprite('#ffc070', 6.0, 0.9); bof.add(flameGlow);
  var bofSparks = sparks(bof, 140, { origin: V(BOF_X, 8.6, 0), dir: V(0, 1, 0.15), spread: 0.9, speed: 9, life: 1.4, size: 0.32 });
  var bofTapStream = makeStream(G.both, 0.14);
  var bofFume = smoke(bof, V(BOF_X, 23.4, -8.0), { n: 8, life: 6, rise: 6, spread: 1.4, size: 3.4, opacity: 0.3, color: '#b9a99a' });

  // DRI-EAF route: the shaft furnace, cut open. Pellets sink through it, hot gas rises between them and takes the oxygen out,
  // so rust-red ore leaves at the bottom as solid grey iron. It stays solid all the way.
  var SH_CUT = 0.66, SH_Y0 = 4.3, SH_Y1 = 16.4;
  var dri = new THREE.Group(); put(G.dri, dri, -22, 0, -2);
  for (var dc = 0; dc < 4; dc++) { var dca = Math.PI / 4 + dc * Math.PI / 2; beam(dri, V(Math.cos(dca) * 2.3, 0, Math.sin(dca) * 2.3), V(Math.cos(dca) * 2.3, 3.6, Math.sin(dca) * 2.3), 0.35, M.blue); }
  [[1.8, M.light, THREE.FrontSide], [1.62, M.brick, THREE.BackSide]].forEach(function (w) {
    var mt = w[1].clone(); mt.side = w[2]; allMats.push(mt);
    put(dri, mesh(new THREE.CylinderGeometry(w[0], w[0], SH_Y1 - SH_Y0, 40, 1, true, SH_CUT, Math.PI * 2 - SH_CUT * 2), mt), 0, (SH_Y0 + SH_Y1) / 2, 0);
  });
  [-1, 1].forEach(function (k) { var e = boxM(0.12, SH_Y1 - SH_Y0, 0.24, M.brick); e.rotation.y = k * SH_CUT; put(dri, e, Math.sin(k * SH_CUT) * 1.7, (SH_Y0 + SH_Y1) / 2, Math.cos(SH_CUT) * 1.7); });
  put(dri, cylM(1.8, 1.8, 0.8, M.light, 40), 0, 16.8, 0); put(dri, cylM(1.8, 1.8, 0.9, M.light, 40), 0, 3.85, 0);
  put(dri, mesh(new THREE.CylinderGeometry(0.7, 1.8, 0.8, 32), M.light), 0, 17.6, 0);
  put(dri, cylM(0.72, 0.72, 1.0, M.teal, 20), 0, 18.5, 0); put(dri, mesh(new THREE.CylinderGeometry(1.0, 0.6, 0.7, 20, 1, true), M.teal), 0, 19.3, 0);
  put(dri, mesh(new THREE.CylinderGeometry(1.8, 0.42, 1.6, 32), M.light), 0, 2.6, 0); put(dri, cylM(0.36, 0.36, 0.7, M.dark, 18), 0, 1.5, 0);
  [6.4, 9.6, 12.4, 15.0].forEach(function (y) { var b = mesh(new THREE.TorusGeometry(1.84, 0.07, 6, 40, Math.PI * 2 - SH_CUT * 2), M.dark); b.rotation.set(Math.PI / 2, 0, Math.PI / 2 + SH_CUT); put(dri, b, 0, y, 0); });
  // the column of pellets: colour and glow follow the height
  var SHC = [[16.4, 0x8a3a20, 0], [13.2, 0x7a3a26, 0.1], [10.6, 0x5a3a30, 0.55], [8.6, 0x4a403c, 0.95], [7.2, 0x55565a, 0.7], [5.6, 0x64696f, 0.2], [4.2, 0x6d7379, 0.05]];
  function shaftAt(y, c) { var i = 0; while (i < SHC.length - 2 && y < SHC[i + 1][0]) i++; var f = clamp01((SHC[i][0] - y) / (SHC[i][0] - SHC[i + 1][0])); c.setHex(SHC[i][1]); c.lerp(shTmp.setHex(SHC[i + 1][1]), f); return lerp(SHC[i][2], SHC[i + 1][2], f); }
  var shTmp = new THREE.Color(), shC = new THREE.Color();
  (function () {
    function strip(draw) { return tex(makeCanvas(64, 512, function (g, w, h) { for (var j = 0; j < h; j++) { var y = SH_Y1 - (j / h) * (SH_Y1 - SH_Y0), e = shaftAt(y, shC); draw(g, w, j, e); } })); }
    var base = strip(function (g, w, j) { g.fillStyle = '#' + shC.getHexString(); g.fillRect(0, j, w, 1); }), glow = strip(function (g, w, j, e) { var v = Math.round(255 * e); g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(0, j, w, 1); });
    [base, glow].forEach(function (t) { t.wrapT = THREE.ClampToEdgeWrapping; });
    var m = new THREE.MeshStandardMaterial({ map: base, emissive: 0xff4a10, emissiveMap: glow, emissiveIntensity: 0.55, roughness: 0.95 });
    put(dri, mesh(new THREE.CylinderGeometry(1.42, 1.42, SH_Y1 - SH_Y0, 32, 1, true), m), 0, (SH_Y0 + SH_Y1) / 2, 0);
  })();
  var SHP = 420, shPel = new THREE.InstancedMesh(new THREE.SphereGeometry(0.15, 8, 6), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), SHP), shInfo = [];
  shPel.castShadow = false; dri.add(shPel);
  for (var shi = 0; shi < SHP; shi++) shInfo.push([rr(-SH_CUT - 0.05, SH_CUT + 0.05), rnd(), rr(1.4, 1.5), rr(0.85, 1.25)]);
  var shGas = []; for (shi = 0; shi < 22; shi++) { var gs = sprite('#7fdcff', 0.7, 1.0); dri.add(gs); shGas.push([gs, rr(-SH_CUT * 0.85, SH_CUT * 0.85), rnd(), rr(1.62, 1.9)]); }
  var gasRing = mesh(new THREE.TorusGeometry(2.1, 0.3, 10, 40), hot(0.9, 0xff7030)); gasRing.rotation.x = Math.PI / 2; put(dri, gasRing, 0, 7.4, 0);
  for (shi = 0; shi < 9; shi++) { var ga = shi * Math.PI * 2 / 9; pipe(dri, V(Math.cos(ga) * 2.05, 7.3, Math.sin(ga) * 2.05), V(Math.cos(ga) * 1.6, 6.9, Math.sin(ga) * 1.6), 0.12, M.dark); }
  var coolRing = mesh(new THREE.TorusGeometry(2.0, 0.16, 8, 40), M.blue); coolRing.rotation.x = Math.PI / 2; put(dri, coolRing, 0, 4.0, 0);
  var deckD = mesh(new THREE.RingGeometry(1.85, 3.2, 36), M.chequer); deckD.rotation.x = -Math.PI / 2; put(dri, deckD, 0, 16.9, 0);
  var hrD = mesh(new THREE.TorusGeometry(3.15, 0.05, 6, 48), M.yellow); hrD.rotation.x = Math.PI / 2; put(dri, hrD, 0, 17.8, 0);
  pipe(dri, V(0.9, 17.2, 0.3), V(0.9, 20.4, 0.3), 0.32, M.grey); put(dri, mesh(new THREE.SphereGeometry(0.36, 14, 10), M.grey), 0.9, 20.4, 0.3);
  var driSteam = smoke(dri, V(0, 19.8, 0), { n: 5, life: 6, rise: 4, spread: 1.0, size: 2.0, opacity: 0.25, windX: 1.0, color: '#eef2f5' });
  function updateShaft(time) {
    for (var i = 0; i < SHP; i++) {
      var p = shInfo[i], y = SH_Y1 - frac(p[1] + time * 0.022) * (SH_Y1 - SH_Y0), e = shaftAt(y, shC);
      shC.convertSRGBToLinear(); shC.r += e * 0.3; shC.g += e * 0.035; shPel.setColorAt(i, shC);
      shPel.setMatrixAt(i, tmpM.compose(tmpV.set(Math.sin(p[0]) * p[2], y, Math.cos(p[0]) * p[2]), tmpQ.identity(), tmpV2.set(p[3], p[3], p[3])));
    }
    shPel.instanceMatrix.needsUpdate = true; shPel.instanceColor.needsUpdate = true;
    shGas.forEach(function (g) { var f = frac(g[2] + time * 0.13), y = lerp(7.0, SH_Y1 - 0.2, f); g[0].position.set(Math.sin(g[1]) * g[3], y, Math.cos(g[1]) * g[3]); setGlow(g[0], Math.sin(Math.PI * f)); });
  }
  // the hot conveyor: closed steel buckets carry the iron, still about 600 °C hot, straight to the roof of the arc furnace
  var HBI = new THREE.SphereGeometry(0.2, 8, 6); HBI.scale(1.4, 0.7, 1.0);
  var HOTDRI = new THREE.MeshStandardMaterial({ color: 0x14100e, emissive: 0xff3a0c, emissiveIntensity: 0.62, roughness: 0.95 });
  var HL_A = V(-22.0, 0.95, -0.9), HL_M = V(-20.6, 1.15, 1.35), HL_B = V(-14.7, 10.3, 1.35);
  conveyor(G.dri, HL_A, HL_M, 0.7, HOTDRI, { speed: 1.1, geo: PELLET, gap: 0.16 });
  conveyor(G.dri, HL_M, HL_B, 0.8, HOTDRI, { speed: 1.1, geo: PELLET, gap: 0.12, noLegs: true });
  (function () {
    var d = HL_B.clone().sub(HL_M), len = d.length(), dir = d.clone().normalize(), up = V(-dir.y, dir.x, 0), HOOD = std(0xd7dbde, 0.5, 0.4), i;
    HOOD.side = THREE.DoubleSide;
    // the hood: closed at the top and the back, with inspection windows left open at the front
    var q = new THREE.Quaternion().setFromUnitVectors(XAX, dir), mid = HL_M.clone().add(HL_B).multiplyScalar(0.5);
    function along(w, h, dep, mat, u, off, z) { var m = boxM(w, h, dep, mat); m.quaternion.copy(q); m.position.copy(mid).addScaledVector(dir, u).addScaledVector(up, off); m.position.z += z; G.dri.add(m); return m; }
    along(len, 0.1, 1.2, HOOD, 0, 0.78, 0); along(len, 0.9, 0.1, HOOD, 0, 0.33, -0.58);
    for (i = 0; i <= 6; i++) along(0.2, 0.92, 0.1, M.teal, -len / 2 + i * len / 6, 0.33, 0.58);
    along(len, 0.18, 0.1, HOOD, 0, 0.72, 0.58); along(len, 0.24, 0.1, HOOD, 0, 0, 0.58);
    [0.3, 0.62, 0.9].forEach(function (f) { var p = HL_M.clone().lerp(HL_B, f); if (p.x < -16.4) [-0.6, 0.6].forEach(function (z) { beam(G.dri, V(p.x, 0, p.z + z), V(p.x, p.y - 0.15, p.z + z), 0.16, M.frame); }); });
    // the bin above the furnace and the chute into the fifth hole of the roof
    put(G.dri, boxM(1.2, 1.2, 1.2, M.teal), -14.35, 10.6, 1.35); put(G.dri, mesh(new THREE.CylinderGeometry(0.7, 0.25, 0.7, 4), M.teal), -14.3, 9.65, 1.35).rotation.y = Math.PI / 4;
    pipe(G.dri, V(-14.27, 9.4, 1.35), V(-14.25, 8.45, 1.35), 0.24, M.grey);
    beam(G.dri, V(-16.0, 0, -3.1), V(-16.0, 11.5, -3.1), 0.26, M.frame); beam(G.dri, V(-16.0, 11.5, -3.1), V(-14.4, 11.5, 1.35), 0.22, M.frame);
  })();
  var hlGlow = [0.2, 0.45, 0.7].map(function (f) { var p = HL_M.clone().lerp(HL_B, f); return put(G.dri, sprite('#ff7a3a', 1.7, 0.4), p.x, p.y + 0.35, p.z + 0.5); });
  // briquetting press: two rolls squeeze hot DRI into HBI, dense enough to be shipped; here it goes into a rail wagon
  var press = new THREE.Group(); put(G.dri, press, -20.2, 0, 4.1);
  put(press, boxM(2.0, 0.9, 1.8, M.concrete), 0, 0.45, 0);
  put(press, boxM(1.9, 2.0, 1.5, M.teal), 0, 1.9, -0.2);
  var rolls = [];
  [-1, 1].forEach(function (k) {
    var r = new THREE.Group(); put(press, r, k * 0.5, 2.25, 0.65);
    var c = cylM(0.5, 0.5, 0.5, M.steel, 24); c.rotation.x = Math.PI / 2; r.add(c);
    put(r, boxM(0.85, 0.12, 0.52, M.dark), 0, 0, 0);
    rolls.push(r);
  });
  var nipGlow = sprite('#ff9a50', 1.8, 0.8); put(press, nipGlow, 0, 2.5, 0.95);
  pipe(press, V(0, 3.0, -0.2), V(0, 3.5, -0.4), 0.3, M.grey); pipe(press, V(0, 3.5, -0.4), V(-1.6, 2.6, -5.2), 0.24, M.grey);
  rails(G.dri, V(-33, 0, 7.8), V(-17.4, 0, 7.8));
  conveyor(G.dri, V(-21.2, 0.9, 5.0), V(-23.6, 2.8, 7.6), 0.7, M.hbi, { speed: 0.9, geo: HBI, gap: 0.45 });
  (function () {
    var g = new THREE.Group(); put(G.dri, g, -24.4, 0, 7.8);
    put(g, boxM(4.4, 0.3, 1.6, M.dark), 0, 0.72, 0); [-0.86, 0.86].forEach(function (z) { put(g, boxM(4.3, 0.95, 0.1, M.blue), 0, 1.3, z); for (var i = 0; i < 5; i++) put(g, boxM(0.1, 1.0, 0.08, M.dark), -2.0 + i, 1.3, z * 1.08); }); [-2.1, 2.1].forEach(function (x) { put(g, boxM(0.1, 0.95, 1.7, M.blue), x, 1.3, 0); });
    [-1.6, -1.0, 1.0, 1.6].forEach(function (x) { [-0.6, 0.6].forEach(function (z) { var wh = cylM(0.28, 0.28, 0.14, M.steel, 14); wh.rotation.x = Math.PI / 2; put(g, wh, x, 0.3, z); }); });
    var h = new THREE.InstancedMesh(HBI, M.hbi, 130); h.castShadow = true; g.add(h);
    for (var i = 0; i < 130; i++) { var x = rr(-1.95, 1.95), z = rr(-0.7, 0.7); h.setMatrixAt(i, tmpM.compose(tmpV.set(x, 1.55 + 0.45 * Math.exp(-(x - 0.8) * (x - 0.8)) * rnd() + rr(0, 0.15), z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(0, 6), rr(0, 6), rr(0, 6))), ONE)); }
  })();
  var dropLumps = new THREE.InstancedMesh(PELLET, HOTDRI, 16); G.dri.add(dropLumps);
  // the electric arc furnace (scrap and DRI routes). The upper shell is cut open towards the viewer, so the arcs, the scrap,
  // the bath and the foaming slag can be seen. In the scrap route the roof swings open for the bucket; in the DRI route it stays shut.
  var EAF_X = -13.3, EAF_Y = 4.2, EAF_CUT = 0.86;
  var eafBase = new THREE.Group(); G.eaf.add(eafBase);
  put(eafBase, boxM(5.0, 0.45, 6.2, M.chequer), EAF_X - 1.3, EAF_Y - 0.45, 0);
  [[-3.6, -2.8], [-3.6, 2.8], [0.9, -2.8], [0.9, 2.8]].forEach(function (c) { put(eafBase, boxM(0.45, EAF_Y - 0.65, 0.45, M.concrete), EAF_X + c[0], (EAF_Y - 0.65) / 2, c[1]); });
  railing(eafBase, V(EAF_X - 3.7, EAF_Y - 0.2, 3.0), V(EAF_X - 1.7, EAF_Y - 0.2, 3.0));
  var eafTilt = new THREE.Group(); put(G.eaf, eafTilt, EAF_X, EAF_Y, 0);
  put(eafTilt, cylM(2.34, 2.12, 1.3, M.brick, 44, true), 0, 0.65, 0); put(eafTilt, cylM(2.12, 2.0, 0.1, M.brick, 44), 0, 0.02, 0);
  put(eafTilt, cylM(2.37, 2.35, 0.14, M.dark, 44, true), 0, 1.24, 0); put(eafTilt, cylM(2.2, 2.16, 0.12, M.dark, 44, true), 0, 0.28, 0);
  // the cradle: two rockers under the shell, on which the furnace rolls when it is tapped
  [-1.35, 1.35].forEach(function (z) { var ro = mesh(new THREE.TorusGeometry(3.4, 0.17, 6, 26, 1.0), M.blue); ro.rotation.z = Math.PI * 1.5 - 0.5; put(eafTilt, ro, 0, 3.2, z); });
  // water-cooled wall panels, open at the front
  var eafHeat = std(0x1d120d, 0.95, 0.05); eafHeat.side = THREE.BackSide;
  eafHeat.emissive = new THREE.Color(0xff2c06); eafHeat.emissiveIntensity = 0;
  put(eafTilt, mesh(new THREE.CylinderGeometry(2.17, 2.0, 1.24, 44, 1, true), eafHeat), 0, 0.68, 0);
  var lipR = mesh(new THREE.RingGeometry(2.16, 2.35, 44), M.brick); lipR.rotation.x = -Math.PI / 2; put(eafTilt, lipR, 0, 1.305, 0);
  put(eafTilt, mesh(new THREE.CylinderGeometry(2.35, 2.35, 1.5, 44, 1, true, EAF_CUT, Math.PI * 2 - EAF_CUT * 2), M.panels), 0, 2.05, 0);
  put(eafTilt, mesh(new THREE.CylinderGeometry(2.19, 2.19, 1.5, 44, 1, true, EAF_CUT, Math.PI * 2 - EAF_CUT * 2), eafHeat), 0, 2.05, 0);
  [-1, 1].forEach(function (k) { var e = boxM(0.1, 1.5, 0.2, M.dark); e.rotation.y = k * EAF_CUT; put(eafTilt, e, Math.sin(k * EAF_CUT) * 2.27, 2.05, Math.cos(EAF_CUT) * 2.27); });
  put(eafTilt, boxM(1.0, 1.1, 1.4, M.brick), 2.3, 0.55, 0);                         // the bay with the tap hole
  put(eafTilt, cylM(0.2, 0.2, 0.3, M.dark, 14), 2.42, -0.1, 0);
  var slagDoor = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.65), hot(2.6, 0xffb060)); put(eafTilt, slagDoor, 0, 0.75, 2.33);
  put(eafTilt, boxM(0.14, 0.8, 0.2, M.steel), -0.57, 0.78, 2.32); put(eafTilt, boxM(0.14, 0.8, 0.2, M.steel), 0.57, 0.78, 2.32); put(eafTilt, boxM(1.28, 0.12, 0.2, M.steel), 0, 1.16, 2.34);
  // wall burners and oxygen lances: copper boxes with hoses, and the flame each one blows into the furnace
  var eafJets = [];
  [[-1.32, 1], [1.32, 1], [2.45, 0], [-2.45, 0]].forEach(function (b) {
    var g = new THREE.Group(); g.rotation.y = b[0]; eafTilt.add(g);
    put(g, boxM(0.55, 0.5, 0.42, M.copper), 0, 1.55, 2.38); put(g, boxM(0.3, 0.26, 0.3, M.steel), 0, 1.66, 2.68);
    pipe(g, V(-0.1, 1.72, 2.76), V(-0.16, 2.9, 2.62), 0.05, M.yellow); pipe(g, V(0.1, 1.72, 2.76), V(0.16, 2.9, 2.62), 0.05, M.blue);
    var j = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.3, 12, 1, true), glowMat(1.6, 1.1, 0.7, 0.75)); j.rotation.x = Math.PI / 2 - 0.35; put(g, j, 0, 1.32, 1.62); eafJets.push(j);
  });
  // inside: a heel of liquid steel, foaming slag, melting scrap, three arcs
  var eafBath = new THREE.Mesh(new THREE.CircleGeometry(2.1, 36), hot(1.15, 0xff7418)); eafBath.rotation.x = -Math.PI / 2; eafTilt.add(eafBath);
  var foamMat = new THREE.MeshStandardMaterial({ color: 0x2a1206, emissive: 0xff7a24, emissiveMap: CRUST, emissiveIntensity: 1.5, roughness: 0.9 });
  var eafFoam = new THREE.Mesh(new THREE.CylinderGeometry(2.14, 2.14, 1, 40, 1, false), foamMat); eafTilt.add(eafFoam);
  var foamBub = new THREE.InstancedMesh(new THREE.SphereGeometry(0.16, 10, 6), foamMat, 40), foamInfo = []; eafTilt.add(foamBub);
  for (var fb = 0; fb < 40; fb++) { var fa = rr(0, 6.3), fr = Math.sqrt(rnd()) * 1.95; foamInfo.push([Math.cos(fa) * fr, Math.sin(fa) * fr, rnd(), rr(0.6, 1.5)]); }
  var meltN = 90, meltIn = new THREE.InstancedMesh(UNIT_BOX, std(0xffffff, 0.8, 0.35, { emissive: new THREE.Color(0xff4a10), emissiveIntensity: 0 }), meltN), meltInfo = []; eafTilt.add(meltIn);
  (function () {
    var c = new THREE.Color();
    for (var i = 0; i < meltN; i++) {
      var a = rr(0, 6.3), d = Math.sqrt(rnd());
      meltInfo.push({ x: Math.cos(a) * d * 1.9, z: Math.sin(a) * d * 1.9, h: rnd() * (0.3 + 0.7 * d) * (Math.sin(a) * d > 0.25 ? 0.5 : 1), d: d, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(0, 3), rr(0, 3), rr(0, 3))), s: V(rr(0.35, 0.95), rr(0.07, 0.24), rr(0.14, 0.5)) });
      meltIn.setColorAt(i, c.setHSL(rr(0.03, 0.08), rr(0.2, 0.5), rr(0.05, 0.2)));
    }
  })();
  var gantry = new THREE.Group(); put(eafTilt, gantry, -3.0, 0, -2.3);           // swings about the mast
  put(gantry, boxM(0.6, 9.6, 0.6, M.blue), 0, 4.8, 0);
  var roof = new THREE.Group(); put(gantry, roof, 3.0, 2.8, 2.3);
  var dome = mesh(new THREE.SphereGeometry(2.4, 36, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.teal); dome.scale.y = 0.38; roof.add(dome);
  var roofRing = mesh(new THREE.TorusGeometry(2.36, 0.13, 8, 48), M.blue); roofRing.rotation.x = Math.PI / 2; roof.add(roofRing);
  [0.35, 1.05, 1.75, 2.45, -0.35, -1.05, -1.75, -2.45].forEach(function (a) { pipe(roof, V(Math.sin(a) * 2.3, 0.24, Math.cos(a) * 2.3), V(Math.sin(a) * 1.0, 0.87, Math.cos(a) * 1.0), 0.06, M.dark); });
  put(roof, cylM(0.85, 0.95, 0.35, M.ceramic, 24), 0, 0.85, 0);
  pipe(roof, V(-0.9, 0.7, -1.1), V(-1.0, 2.6, -1.6), 0.45, M.teal);
  beam(gantry, V(0.2, 4.6, 0.1), V(2.6, 4.6, 2.0), 0.34, M.blue); [[1.7, 1.2], [2.7, 3.3], [4.1, 1.9]].forEach(function (p) { pipe(gantry, V(p[0], 4.6 - (p[1] > 3 ? 0.4 : 0), p[1] > 3 ? 2.0 : p[1]), V(p[0], 3.35, p[1]), 0.05, M.steel); });   // the arm that carries the roof
  var driInlet = new THREE.Group(); roof.add(driInlet);                              // the fifth hole, only in the DRI route
  put(driInlet, cylM(0.34, 0.34, 0.8, M.grey, 18), -0.95, 0.95, 1.35); put(driInlet, cylM(0.44, 0.44, 0.12, M.dark, 18), -0.95, 1.36, 1.35);
  var eafFume = smoke(G.eaf, V(EAF_X - 1.0, EAF_Y + 5.9, -1.7), { n: 6, life: 4, rise: 3, spread: 0.8, size: 2.0, opacity: 0.22, color: '#c5b6a6' });
  var electrodes = new THREE.Group(); gantry.add(electrodes);
  var holeGlows = [], arcs = [], armEnds = [];
  [0, 1, 2].forEach(function (i) {
    var a = Math.PI / 2 + i * Math.PI * 2 / 3, ex = 3.0 + Math.cos(a) * 0.75, ez = 2.3 + Math.sin(a) * 0.75;
    put(electrodes, cylM(0.24, 0.24, 6.0, M.graphite, 16), ex, 5.85, ez);
    put(electrodes, cylM(0.245, 0.2, 0.55, hot(0.9, 0xff5a1c), 16), ex, 2.66, ez);                            // the glowing tip
    put(electrodes, cylM(0.34, 0.34, 0.42, M.copper, 16), ex, 8.42 + i * 0.35, ez);                         // the clamp
    [3.6, 5.6, 7.4].forEach(function (y) { put(electrodes, cylM(0.255, 0.255, 0.05, M.dark, 16), ex, y, ez); });   // joints between the pieces
    beam(electrodes, V(0.0, 8.4 + i * 0.35, 0), V(ex, 8.4 + i * 0.35, ez), 0.32, M.teal);
    pipe(electrodes, V(-0.4, 8.65 + i * 0.35, -0.2), V(ex, 8.65 + i * 0.35, ez), 0.07, M.copper);
    armEnds.push(V(-0.4, 8.65 + i * 0.35, -0.2));
    var ring = mesh(new THREE.TorusGeometry(0.36, 0.05, 6, 20), M.steel); ring.rotation.x = Math.PI / 2; put(roof, ring, ex - 3.0, 1.3, ez - 2.3);   // spray ring that cools the electrode
    var hg = sprite('#e4eeff', 1.5, 0.75); put(roof, hg, ex - 3.0, 1.15, ez - 2.3); holeGlows.push(hg);
    var arc = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.2, 1, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false })); arc.material.color.setRGB(3.2, 3.4, 4.4);
    eafTilt.add(arc); var ag = sprite('#a9c8ff', 1.6, 0.6); eafTilt.add(ag); arcs.push({ m: arc, g: ag, x: ex - 3.0, z: ez - 2.3 });
  });
  var arcFlash = sprite('#ffe2c0', 3.6, 0.22); put(eafTilt, arcFlash, 0, 1.6, 1.0);
  var eafSparks = sparks(G.eaf, 90, { origin: V(EAF_X, EAF_Y + 0.8, 2.5), dir: V(0, 0.5, 1), spread: 0.7, speed: 5.5, life: 1.0, size: 0.28 });
  function eafInside(time, lv, scrapLeft, foam, bath) {
    var tip = 2.38 + electrodes.position.y;                      // the lower end of the electrodes
    eafBath.position.y = bath; eafBath.visible = bath > 0.2;
    var top = bath + 0.1 + foam * 0.75;
    eafFoam.visible = foam > 0.02; eafFoam.scale.y = Math.max(0.02, top - bath); eafFoam.position.y = (top + bath) / 2;
    foamMat.emissiveIntensity = 0.42 + 0.4 * lv + 0.15 * flick(time, 51);
    foamBub.visible = foam > 0.05;
    if (foamBub.visible) {
      foamInfo.forEach(function (p, i) { var f = frac(time * 0.55 + p[2]), s = Math.sin(Math.PI * f) * p[3]; foamBub.setMatrixAt(i, tmpM.compose(tmpV.set(p[0], top - 0.05 + 0.1 * f, p[1]), tmpQ.identity(), tmpV2.set(s, s * 0.8, s))); });
      foamBub.instanceMatrix.needsUpdate = true;
    }
    meltIn.visible = scrapLeft > 0.02;
    if (meltIn.visible) {
      meltIn.material.emissiveIntensity = lv > 0.02 ? 0.04 + 0.6 * (1 - scrapLeft) + 0.05 * flick(time * 1.6, 53) : 0;
      meltInfo.forEach(function (p, i) {
        var on = i / meltN < scrapLeft * 1.15, core = 1 - 0.55 * (1 - p.d) * Math.min(1, (1 - scrapLeft) * 3);      // the arcs bore down in the middle first
        meltIn.setMatrixAt(i, tmpM.compose(tmpV.set(p.x, bath + 0.05 + p.h * 1.75 * scrapLeft * core, p.z), p.q, on ? p.s : tmpV2.set(0.0001, 0.0001, 0.0001)));
      });
      meltIn.instanceMatrix.needsUpdate = true;
    }
    arcs.forEach(function (a, i) {
      var on = lv > 0.02, end = scrapLeft > 0.25 ? Math.max(bath, tip - 0.95) : bath + 0.05, len = Math.max(0.12, tip - end);
      a.m.visible = on; if (on) { var w = 0.8 + 0.5 * flick(time * 3.1, i); a.m.scale.set(w, len, w); a.m.position.set(a.x + 0.05 * Math.sin(time * 31 + i), end + len / 2, a.z + 0.05 * Math.cos(time * 27 + i)); }
      a.g.position.set(a.x, end + len * 0.4, a.z + 0.2); setGlow(a.g, lv * (0.6 + 0.4 * flick(time * 2.4, i + 3)));
    });
    setGlow(arcFlash, lv * (0.55 + 0.45 * flick(time * 2.0, 9)));
    eafHeat.emissiveIntensity = 0.03 + 0.12 * lv * (0.7 + 0.3 * flick(time * 1.8, 5)) + 0.1 * foam;
  }
  // scrap bucket on the charging crane
  var bucket = new THREE.Group(); G.scrap.add(bucket);
  put(bucket, cylM(1.2, 1.1, 1.6, M.ladle, 28, true), 0, 0.8, 0);
  var bRim = mesh(new THREE.TorusGeometry(1.2, 0.08, 6, 30), M.dark); bRim.rotation.x = Math.PI / 2; put(bucket, bRim, 0, 1.6, 0);
  [-1, 1].forEach(function (k) { var tr = cylM(0.15, 0.15, 0.4, M.steel, 10); tr.rotation.x = Math.PI / 2; put(bucket, tr, 0, 1.3, k * 1.3); });
  var shells = [-1, 1].map(function (k) {
    var h = new THREE.Group(); put(bucket, h, 0, 0, k * 1.05);
    var half = mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.12, 20, 1, false, k > 0 ? Math.PI : 0, Math.PI), M.dark); half.position.z = -k * 1.05; h.add(half);
    h.userData.k = k; return h;
  });
  var scrapN = 46, scrapIn = new THREE.InstancedMesh(UNIT_BOX, std(0xffffff, 0.75, 0.5), scrapN), scrapInfo = [];
  (function () { var c = new THREE.Color(); for (var i = 0; i < scrapN; i++) { var a = rr(0, 6.3), d = Math.sqrt(rnd()) * 0.9; scrapInfo.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, y: rr(0.25, 1.75), q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(0, 3), rr(0, 3), rr(0, 3))), s: V(rr(0.3, 0.8), rr(0.06, 0.2), rr(0.15, 0.4)), delay: rr(0, 0.6) }); scrapIn.setColorAt(i, c.setHSL(rr(0.03, 0.08), rr(0.25, 0.5), rr(0.2, 0.42))); } })();
  bucket.add(scrapIn);

  // ladle car between the converter and the ladle furnace (both routes)
  // it runs on a slant, so that the ladle furnace doesn't stand right in front of the tapping ladle
  var TAP_X = -10.6, LF_X = -7.8, LF_Z = 5.2, LF_MX = -9.9, LF_MZ = 6.3, PICK_X = -6.4, PICK_Z = 7.8;
  rails(G.both, V(-11.2, 0, -1.15), V(-5.78, 0, 8.95));
  var car = new THREE.Group(); G.both.add(car);
  car.rotation.y = Math.atan2(LF_X - TAP_X, LF_Z);
  put(car, boxM(2.6, 0.42, 2.6, M.yellow), 0, 0.42, 0);
  [-0.9, 0.9].forEach(function (z) { [-0.62, 0.62].forEach(function (x) { var wh = cylM(0.24, 0.24, 0.14, M.steel, 12); wh.rotation.z = Math.PI / 2; put(car, wh, x, 0.24, z); }); });

  // ladle furnace (both routes): roof and three electrodes over the ladle
  var lf = new THREE.Group(); G.both.add(lf);
  put(lf, boxM(0.55, 8.6, 0.55, M.blue), LF_MX, 4.3, LF_MZ);
  var lfSwing = new THREE.Group(); put(lf, lfSwing, LF_MX, 0, LF_MZ);
  var lfHead = new THREE.Group(); lfSwing.add(lfHead);
  var LRX = LF_X - LF_MX, LRZ = LF_Z - LF_MZ;
  put(lfHead, cylM(1.45, 1.55, 0.32, M.teal, 30), LRX, 0, LRZ);
  var lfEl = [];
  [0, 1, 2].forEach(function (i) {
    var a = Math.PI / 2 + i * Math.PI * 2 / 3, ex = LRX + Math.cos(a) * 0.45, ez = LRZ + Math.sin(a) * 0.45;
    var e = cylM(0.16, 0.16, 4.0, M.graphite, 12); put(lfHead, e, ex, 1.5, ez); lfEl.push(e);
    beam(lfHead, V(0, 3.3 + i * 0.25, 0), V(ex, 3.3 + i * 0.25, ez), 0.22, M.teal);
  });
  var lfGlow = sprite('#d8e6ff', 2.6, 0.9); put(lfHead, lfGlow, LRX, -0.25, LRZ);
  put(lf, boxM(1.0, 0.9, 0.9, M.grey), LF_MX - 0.9, 0.45, LF_MZ + 0.4);

  // the big ladle crane, spanning the ladle furnace and the caster (both routes)
  var ladleCrane = makeCrane(G.both, 16.4);
  var ladles = [makeLadle(1.0), makeLadle(1.0)];
  ladles.forEach(function (L) { G.both.add(L.g); });
  var ladleStream = makeStream(G.both, 0.12);

  /* ---------------- casting ---------------- */
  var TUR = V(12.2, 0, -0.5), ARM = 4.1, ARM_Y = 9.45;
  var LOAD = V(TUR.x - ARM, ARM_Y, TUR.z), CASTP = V(TUR.x + ARM, ARM_Y, TUR.z);
  // continuous caster
  put(G.cc, cylM(1.0, 1.25, 9.0, M.teal, 24), TUR.x, 4.5, TUR.z);
  put(G.cc, cylM(1.7, 1.9, 0.5, M.dark, 24), TUR.x, 0.25, TUR.z);
  var turHead = new THREE.Group(); put(G.cc, turHead, TUR.x, 9.0, TUR.z);
  put(turHead, cylM(1.3, 1.3, 0.8, M.blue, 24), 0, 0, 0);
  put(turHead, boxM(ARM * 2 + 1.2, 0.45, 1.3, M.blue), 0, 0.22, 0);
  [-1, 1].forEach(function (k) { put(turHead, boxM(0.5, 0.5, 2.9, M.blue), k * ARM, 0.22, 0); });
  // casting floor
  put(G.cc, boxM(13.6, 0.5, 7.0, M.chequer), 16.4, 6.75, -0.6);
  [[10.0, -3.8], [10.0, 2.6], [22.8, -3.8], [22.8, 2.6]].forEach(function (c) { put(G.cc, boxM(0.45, 6.5, 0.45, M.blue), c[0], 3.25, c[1]); });
  railing(G.cc, V(9.8, 7.0, 2.85), V(23.0, 7.0, 2.85));
  // tundish on its car
  var MOULD_X = 18.2, MEN_Y = 6.15, R = 4.4;
  var tundish = new THREE.Group(); put(G.cc, tundish, 16.9, 7.0, -0.5);
  var tShell = mesh(new THREE.CylinderGeometry(1.0, 0.78, 1.25, 4, 1, true), M.teal); tShell.rotation.y = Math.PI / 4; tShell.scale.set(3.6, 1, 1.05); put(tundish, tShell, 0, 0.95, 0);
  var tLevel = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 1.2), MOLTEN); tLevel.rotation.x = -Math.PI / 2; put(tundish, tLevel, 0, 1.42, 0);
  [-1, 1].forEach(function (k) { put(tundish, boxM(5.6, 0.3, 0.25, M.dark), 0, 0.3, k * 0.95); });
  var tGlow = sprite('#ffa050', 4.5, 0.5); put(tundish, tGlow, 0, 2.0, 0);
  var shroud = cylM(0.14, 0.14, 1.6, M.ceramic, 12); put(G.cc, shroud, CASTP.x, 8.6, TUR.z);
  put(G.cc, cylM(0.15, 0.15, 1.0, M.ceramic, 12), MOULD_X, 6.45, 0);
  // mould (oscillates)
  var mould = new THREE.Group(); put(G.cc, mould, MOULD_X, 0, 0);
  put(mould, boxM(1.7, 1.3, 3.2, M.teal), 0, 5.65, 0);
  put(mould, boxM(0.9, 0.1, 2.6, M.copper), 0, 6.27, 0);
  var men = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 2.2), hot(1.2, 0xff8a30, CRUST)); men.rotation.x = -Math.PI / 2; put(mould, men, 0, 6.33, 0);
  var mouldGlow = sprite('#ffb060', 2.4, 0.6); put(mould, mouldGlow, 0, 6.6, 0);
  // the curved strand: a slab swept along a quarter circle
  var ARC_C = V(MOULD_X + R, 5.0, 0), SLAB_T = 0.21, SLAB_W = 1.1, ARC_N = 40;
  (function () {
    var pos = [], uv = [], idx = [];
    for (var i = 0; i <= ARC_N; i++) {
      var f = i / ARC_N, a = Math.PI + f * Math.PI / 2, c = Math.cos(a), s = Math.sin(a);
      [[R - SLAB_T, SLAB_W], [R + SLAB_T, SLAB_W], [R + SLAB_T, -SLAB_W], [R - SLAB_T, -SLAB_W]].forEach(function (q) {
        pos.push(ARC_C.x + q[0] * c, ARC_C.y + q[0] * s, q[1]); uv.push(f, 0.5);
      });
      if (i < ARC_N) for (var k = 0; k < 4; k++) { var a0 = i * 4 + k, a1 = i * 4 + (k + 1) % 4, b0 = a0 + 4, b1 = a1 + 4; idx.push(a0, b0, a1, a1, b0, b1); }
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx); geo.computeVertexNormals();
    var m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x140500, emissive: 0xffffff, emissiveMap: STRAND, emissiveIntensity: 1.5, roughness: 0.7, side: THREE.DoubleSide }));
    m.castShadow = true; G.cc.add(m);
  })();
  var RUN_Y = ARC_C.y - R;              // centre line height of the horizontal strand
  var ARC_END = ARC_C.x;
  // rolls: along the arc (inside and outside) and under the runout
  var ROLL_R = 0.17, rollGeo = new THREE.CylinderGeometry(ROLL_R, ROLL_R, 2.5, 14); rollGeo.rotateX(Math.PI / 2);
  var rollPos = [];
  for (var ri = 0; ri < 16; ri++) {
    var ra = Math.PI + (ri + 0.5) / 16 * Math.PI / 2;
    [R - SLAB_T - ROLL_R, R + SLAB_T + ROLL_R].forEach(function (rad) { rollPos.push(V(ARC_C.x + rad * Math.cos(ra), ARC_C.y + rad * Math.sin(ra), 0)); });
  }
  for (var rx = ARC_END + 0.5; rx < 58; rx += 0.95) rollPos.push(V(rx, RUN_Y - SLAB_T - ROLL_R, 0));
  var rollsI = new THREE.InstancedMesh(rollGeo, M.steel, rollPos.length); rollsI.castShadow = rollsI.receiveShadow = true; G.cc.add(rollsI);
  // segment frames: plates behind, thin bars in front
  for (var sg = 0; sg < 4; sg++) {
    var sa = Math.PI + (sg + 0.5) / 4 * Math.PI / 2;
    var plate = boxM(1.8, 1.25, 0.2, M.teal); plate.position.set(ARC_C.x + R * Math.cos(sa), ARC_C.y + R * Math.sin(sa), -1.45); plate.rotation.z = sa + Math.PI / 2; G.cc.add(plate);
    [R - 0.55, R + 0.55].forEach(function (rad) { var bar = boxM(1.7, 0.12, 0.12, M.teal); bar.position.set(ARC_C.x + rad * Math.cos(sa), ARC_C.y + rad * Math.sin(sa), 1.42); bar.rotation.z = sa + Math.PI / 2; G.cc.add(bar); });
  }
  [-1.42, 1.42].forEach(function (z) { beam(G.cc, V(ARC_END, 0.12, z), V(58, 0.12, z), 0.22, M.teal); });
  var sprayGlow = [], spraySteam = [];
  for (var sp = 0; sp < 5; sp++) {
    var spa = Math.PI + (sp + 0.6) / 5 * Math.PI / 2;
    spraySteam.push(smoke(G.cc, V(ARC_C.x + (R + 0.8) * Math.cos(spa), ARC_C.y + (R + 0.8) * Math.sin(spa), 0.6), { n: 6, life: 3.2, rise: 2.6, spread: 0.7, size: 1.5, opacity: 0.5, windX: 0.4, color: '#f2f4f6' }));
  }
  var strandGlow = sprite('#ff8a40', 7, 0.35); put(G.cc, strandGlow, ARC_C.x - 2.4, ARC_C.y - 2.2, 1.2);
  // runout: the strand and the cut slabs
  var SPEED = 0.9, SLAB_L = 5.4, CUT_T = SLAB_L / SPEED, CUT_X0 = 28.6, CUT_DUR = 3.4;
  var slabGeo = new THREE.BoxGeometry(1, SLAB_T * 2, SLAB_W * 2);
  var slabs = [];
  for (var si = 0; si < 9; si++) {
    var sm = new THREE.Mesh(slabGeo, new THREE.MeshStandardMaterial({ color: 0x1c0800, emissive: 0xd9440f, emissiveIntensity: 1.4, roughness: 0.75 }));
    sm.castShadow = sm.receiveShadow = true; G.cc.add(sm); slabs.push(sm);
  }
  // torch cutting machine
  var cutter = new THREE.Group(); G.cc.add(cutter);
  [-1.75, 1.75].forEach(function (z) { put(cutter, boxM(0.35, 2.4, 0.35, M.yellow), 0, 1.2, z); });
  put(cutter, boxM(0.5, 0.4, 3.9, M.yellow), 0, 2.45, 0);
  var torch = new THREE.Group(); cutter.add(torch);
  put(torch, boxM(0.32, 0.5, 0.32, M.dark), 0, 2.0, 0);
  put(torch, cylM(0.06, 0.06, 0.9, M.copper, 8), 0, 1.35, 0);
  var cutGlow = sprite('#ffd080', 1.6, 1.0); cutter.add(cutGlow);
  var cutSparks = sparks(G.cc, 90, { origin: V(CUT_X0, RUN_Y - 0.3, 0), dir: V(0.25, -1, 0), spread: 0.6, speed: 3.6, life: 0.8, size: 0.22, gravity: 6 });
  [-1.75, 1.75].forEach(function (z) { beam(G.cc, V(25.5, 0.08, z), V(36, 0.08, z), 0.16, M.steel); });
  // after the torch the slab runs off on a faster roller table, so a gap opens behind it
  var V_FAST = 1.9, FAST_X = CUT_X0 + SPEED * CUT_DUR;
  function extra(tau) { var A = 1.2; return (V_FAST - SPEED) * (tau < A ? tau * tau / (2 * A) : tau - A / 2); }
  // the caster's control pulpit on the casting floor
  (function () {
    var p = new THREE.Group(); put(G.cc, p, 21.4, 7.0, -3.0);
    put(p, boxM(2.6, 1.9, 1.5, M.white), 0, 0.95, 0);
    var win = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.7), new THREE.MeshStandardMaterial({ color: 0x223344, emissive: 0x6fb6ff, emissiveIntensity: 0.35, roughness: 0.15, metalness: 0.4 }));
    put(p, win, 0, 1.25, 0.76);
    put(p, boxM(2.8, 0.14, 1.7, M.dark), 0, 1.97, 0);
  })();
  // slab yard: cut slabs are stacked to cool; a gantry crane with a lifting magnet moves one between two stacks
  var YARD = { A: V(39.0, 0, -5.4), B: V(45.4, 0, -8.6), C: V(39.0, 0, -8.6), D: V(45.4, 0, -5.4) };
  var COLD = std(0x4a4440, 0.82, 0.4), WARM = new THREE.MeshStandardMaterial({ color: 0x2a1a12, emissive: 0x7a1c06, emissiveIntensity: 0.9, roughness: 0.8 });
  var SL_T = SLAB_T * 2, SL_LEN = SLAB_L - 0.3;
  var yardGeo = new THREE.BoxGeometry(SL_LEN, SL_T, SLAB_W * 2);
  var piles = {};
  [['A', 6], ['B', 4], ['C', 4], ['D', 5]].forEach(function (pd) {
    var at = YARD[pd[0]], list = [];
    [-1.6, 0, 1.6].forEach(function (dx) { put(G.cc, boxM(0.3, 0.16, SLAB_W * 2 + 0.3, M.rust), at.x + dx, 0.08, at.z); });
    for (var i = 0; i < pd[1]; i++) {
      var sm = mesh(yardGeo, pd[0] === 'A' && i >= pd[1] - 2 ? WARM : COLD);
      sm.position.set(at.x + rr(-0.12, 0.12), 0.16 + SL_T / 2 + i * SL_T, at.z + rr(-0.06, 0.06)); sm.rotation.y = rr(-0.02, 0.02);
      G.cc.add(sm); list.push(sm);
    }
    piles[pd[0]] = list;
  });
  function pileTop(n) { return 0.16 + n * SL_T; }
  var YARD_Z0 = -10.8, YARD_Z1 = -2.6, YARD_H = 6.4;
  [YARD_Z0, YARD_Z1].forEach(function (z) { rails(G.cc, V(34.4, 0, z), V(50.5, 0, z)); });
  var yGantry = new THREE.Group(); G.cc.add(yGantry);
  [YARD_Z0, YARD_Z1].forEach(function (z) {
    beam(yGantry, V(-1.1, 0.5, z), V(-0.25, YARD_H, z), 0.3, M.yellow);
    beam(yGantry, V(1.1, 0.5, z), V(0.25, YARD_H, z), 0.3, M.yellow);
    put(yGantry, boxM(2.8, 0.5, 0.6, M.yellow), 0, 0.42, z);
    [-0.9, 0.9].forEach(function (dx) { var wh = cylM(0.22, 0.22, 0.4, M.dark, 12); wh.rotation.x = Math.PI / 2; put(yGantry, wh, dx, 0.22, z); });
  });
  [-0.45, 0.45].forEach(function (dx) { put(yGantry, boxM(0.32, 0.6, YARD_Z1 - YARD_Z0 + 1.4, M.yellow), dx, YARD_H + 0.3, (YARD_Z0 + YARD_Z1) / 2); });
  var yTrolley = boxM(1.5, 0.5, 1.3, M.dark); yGantry.add(yTrolley);
  var yRope = mesh(UNIT_CYL, M.dark); yGantry.add(yRope);
  var magnet = new THREE.Group(); yGantry.add(magnet);
  put(magnet, boxM(4.4, 0.22, 0.4, M.yellow), 0, 0.62, 0);
  [-1.5, 1.5].forEach(function (dx) { put(magnet, cylM(0.55, 0.55, 0.36, M.dark, 20), dx, 0.18, 0); });
  var carried = mesh(yardGeo, COLD); G.cc.add(carried);
  var MAG_H = 0.36;

  // ingot casting (the other choice)
  var TEEM_X = 14.0, INGOT_Z = 1.2, TEEM_T0 = 17.8, TEEM_T1 = 25.8, TEEM_STEP = (TEEM_T1 - TEEM_T0) / 4;   // four ingots, one after the other
  rails(G.ingot, V(-2, 0, INGOT_Z), V(60, 0, INGOT_Z));
  var icar = new THREE.Group(); G.ingot.add(icar);
  put(icar, boxM(6.6, 0.45, 2.0, M.dark), 0, 0.6, 0);
  [-2.6, -0.9, 0.9, 2.6].forEach(function (x) { [-0.72, 0.72].forEach(function (z) { var wh = cylM(0.3, 0.3, 0.14, M.steel, 12); wh.rotation.x = Math.PI / 2; put(icar, wh, x, 0.32, z); }); });
  var ingots = [2.25, 0.75, -0.75, -2.25].map(function (x) {
    var g = new THREE.Group(); put(icar, g, x, 0.82, 0);
    var body = mesh(new THREE.CylinderGeometry(0.55, 0.66, 2.6, 4, 1, true), M.iron); body.rotation.y = Math.PI / 4; put(g, body, 0, 1.3, 0);
    var topM = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.72), hot(2.2, 0xff8a30, CRUST)); topM.rotation.x = -Math.PI / 2; g.add(topM);
    var gl = sprite('#ffa050', 1.6, 0.7); g.add(gl);
    return { g: g, top: topM, glow: gl, ox: x };
  });
  var teemStream = makeStream(G.ingot, 0.1);
  // teeming platform beside the mould car
  put(G.ingot, boxM(10.5, 0.2, 1.3, M.chequer), 14.0, 3.3, -0.55);
  [9.2, 14.0, 18.8].forEach(function (x) { put(G.ingot, boxM(0.3, 3.2, 0.3, M.frame), x, 1.6, -1.05); });
  railing(G.ingot, V(8.9, 3.4, -1.15), V(19.1, 3.4, -1.15));
  // soaking pits: hot ingots soak to an even rolling heat; a tong crane lifts one out onto a buggy for the mill
  var HOT_INGOT = new THREE.MeshStandardMaterial({ color: 0x2a0f05, emissive: 0xff5a14, emissiveIntensity: 1.25, roughness: 0.8 });
  var ingotGeo = new THREE.CylinderGeometry(0.5, 0.6, 2.4, 4); ingotGeo.rotateY(Math.PI / 4);
  var PIT_Z = -7.4, PITS = [37.6, 41.4, 45.2], PIT_H = 1.3, pitLids = [], pitIngots = [];
  PITS.forEach(function (x, pi) {
    [[0, -1.5, 3.2, 0.2], [0, 1.5, 3.2, 0.2], [-1.5, 0, 0.2, 3.2], [1.5, 0, 0.2, 3.2]].forEach(function (w) { put(G.ingot, boxM(w[2], PIT_H, w[3], M.brick), x + w[0], PIT_H / 2, PIT_Z + w[1]); });
    var hole = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8), hot(0.9, 0xff5a14)); hole.rotation.x = -Math.PI / 2; put(G.ingot, hole, x, 0.05, PIT_Z);
    var lid = new THREE.Group(); put(G.ingot, lid, x, PIT_H, PIT_Z);
    put(lid, boxM(3.3, 0.35, 3.3, M.rust), 0, 0.18, 0);
    put(lid, boxM(3.0, 0.12, 0.3, M.dark), 0, 0.4, -0.9); put(lid, boxM(3.0, 0.12, 0.3, M.dark), 0, 0.4, 0.9);
    pitLids.push(lid);
    if (pi === 0) [[-0.7, -0.6], [0.7, -0.6], [0, 0.7]].forEach(function (o) { var ig = mesh(ingotGeo, HOT_INGOT); put(G.ingot, ig, x + o[0], -0.1, PIT_Z + o[1]); pitIngots.push(ig); });
  });
  var pitGlow = sprite('#ff8a3a', 4.2, 0.7); put(G.ingot, pitGlow, PITS[0], 2.2, PIT_Z);
  // the tong crane (yellow gantry) and the ingot buggy
  var PG_Z0 = -10.4, PG_Z1 = -1.0, PG_H = 6.8, BUG_Z = -3.4;
  [PG_Z0, PG_Z1].forEach(function (z) { rails(G.ingot, V(34.0, 0, z), V(50.5, 0, z)); });
  rails(G.ingot, V(34.0, 0, BUG_Z), V(62, 0, BUG_Z));
  var pg = new THREE.Group(); G.ingot.add(pg);
  [PG_Z0, PG_Z1].forEach(function (z) {
    beam(pg, V(-1.1, 0.5, z), V(-0.25, PG_H, z), 0.3, M.yellow);
    beam(pg, V(1.1, 0.5, z), V(0.25, PG_H, z), 0.3, M.yellow);
    put(pg, boxM(2.8, 0.5, 0.6, M.yellow), 0, 0.42, z);
  });
  [-0.45, 0.45].forEach(function (dx) { put(pg, boxM(0.32, 0.6, PG_Z1 - PG_Z0 + 1.4, M.yellow), dx, PG_H + 0.3, (PG_Z0 + PG_Z1) / 2); });
  var pgTrolley = boxM(1.5, 0.5, 1.3, M.dark); pg.add(pgTrolley);
  var pgRope = mesh(UNIT_CYL, M.dark); pg.add(pgRope);
  var tongs = new THREE.Group(); pg.add(tongs);
  put(tongs, boxM(0.5, 0.35, 0.5, M.dark), 0, 0.2, 0);
  var tongL = boxM(0.12, 1.1, 0.12, M.dark), tongR = boxM(0.12, 1.1, 0.12, M.dark); tongs.add(tongL); tongs.add(tongR);
  var heldIngot = mesh(ingotGeo, HOT_INGOT); G.ingot.add(heldIngot);
  var buggy = new THREE.Group(); G.ingot.add(buggy);
  put(buggy, boxM(2.4, 0.4, 1.5, M.dark), 0, 0.55, 0);
  [-0.8, 0.8].forEach(function (x) { [-0.62, 0.62].forEach(function (z) { var wh = cylM(0.26, 0.26, 0.12, M.steel, 12); wh.rotation.x = Math.PI / 2; put(buggy, wh, x, 0.28, z); }); });
  var buggyIngot = mesh(ingotGeo, HOT_INGOT); put(buggy, buggyIngot, 0, 0.75 + 1.2, 0);

  /* ======================================================================
     by-products: slag, gas and dust (every route makes them)
     ====================================================================== */
  var SLAGTEX = tex(makeCanvas(128, 128, function (g, w, h) {   // molten slag: a dark crust with glowing cracks
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    for (var i = 0; i < 120; i++) {
      g.fillStyle = 'rgba(46,18,6,' + rr(0.45, 0.85) + ')';
      g.beginPath(); g.ellipse(rr(0, w), rr(0, h), rr(4, 17), rr(3, 10), rr(0, 3), 0, 7); g.fill();
    }
  }));
  function slagMat(i) { return new THREE.MeshStandardMaterial({ color: 0x1c0c05, emissive: 0xff6418, emissiveMap: SLAGTEX, emissiveIntensity: i, roughness: 0.85, metalness: 0 }); }
  var SLAG_STREAM = new THREE.MeshBasicMaterial(); SLAG_STREAM.color.setRGB(2.4, 0.5, 0.08);
  var SAND = std(0xcbc2ab, 0.95, 0), WATER = std(0x2b3b42, 0.18, 0.2), DUST = std(0x5b4a40, 0.95, 0);
  // gas pipes: coloured bands slide along the pipe the way the gas goes (gas itself can't be seen)
  var gasFlows = [];
  function gasPipe(parent, a, b, r, base, band, group) {
    var c = makeCanvas(16, 64, function (g, w, h) {
      g.fillStyle = base; g.fillRect(0, 0, w, h);
      var gr = g.createLinearGradient(0, 18, 0, 46); gr.addColorStop(0, base); gr.addColorStop(0.85, band); gr.addColorStop(1, band);
      g.fillStyle = gr; g.fillRect(0, 18, w, 28);
    });
    var tx = tex(c, 1, Math.max(1, a.distanceTo(b) / 1.5));
    var m = pipe(parent, a, b, r, new THREE.MeshStandardMaterial({ map: tx, roughness: 0.55, metalness: 0.15 }));
    gasFlows.push({ t: tx, g: group || 'on' });
    return m;
  }

  // a slag pot on its carrier (runs along z)
  function makeSlagPot(parent) {
    var g = new THREE.Group(); parent.add(g);
    put(g, boxM(1.8, 0.34, 2.5, M.yellow), 0, 0.5, 0);
    [-0.66, 0.66].forEach(function (x) { [-0.85, 0.85].forEach(function (z) { var wh = cylM(0.26, 0.26, 0.14, M.steel, 12); wh.rotation.z = Math.PI / 2; put(g, wh, x, 0.28, z); }); });
    put(g, lathe([[0, 0], [0.62, 0], [0.7, 0.08], [1.0, 1.26], [1.08, 1.34], [1.08, 1.42], [0.96, 1.42], [0.9, 1.26], [0.6, 0.12], [0, 0.12]], M.iron, 30), 0, 0.67, 0);
    var ring = mesh(new THREE.TorusGeometry(0.99, 0.06, 6, 30), M.dark); ring.rotation.x = Math.PI / 2; put(g, ring, 0, 1.67, 0);
    var mat = slagMat(1.6);
    var surf = new THREE.Mesh(new THREE.CircleGeometry(1.0, 28), mat); surf.rotation.x = -Math.PI / 2; g.add(surf);
    var glow = sprite('#ff8a3a', 2.6, 0.6); g.add(glow);
    return { g: g, surf: surf, mat: mat, glow: glow };
  }
  function setPot(p, fill, heat) {
    var on = fill > 0.02, y = 0.79 + fill * 1.14, r = 0.6 + 0.3 * fill;
    p.surf.visible = on; p.surf.position.y = y; p.surf.scale.set(r, r, 1);
    p.mat.emissiveIntensity = 0.12 + 1.8 * heat;
    p.glow.position.y = y + 0.5; setGlow(p.glow, on ? heat * 0.85 : 0);
  }
  // a little flare: flame cone and glow on top of a stack
  function makeFlare(parent, x, y, z, size) {
    var fm = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }); fm.color.setRGB(1.0, 0.45, 0.08);
    var f = new THREE.Mesh(new THREE.ConeGeometry(0.34 * size, 1.6 * size, 14, 1, true), fm); put(parent, f, x, y + 0.8 * size, z);
    var im = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }); im.color.setRGB(1.0, 0.86, 0.35);
    var inner = new THREE.Mesh(new THREE.ConeGeometry(0.17 * size, 0.9 * size, 10, 1, true), im); put(parent, inner, x, y + 0.45 * size, z);
    var g = sprite('#ffb060', 3.2 * size, 0.85); put(parent, g, x, y + 0.6 * size, z);
    return { f: f, inner: inner, g: g, size: size };
  }
  function setFlare(fl, lv, k) {
    fl.f.visible = fl.inner.visible = lv > 0.02; fl.f.material.opacity = 0.9 * Math.min(1, lv * 1.4); fl.inner.material.opacity = 0.95 * Math.min(1, lv * 1.4);
    var s = 0.6 + 0.4 * lv;
    fl.f.scale.set(s * (0.85 + 0.3 * flick(simTime * 1.3, k)), s * (0.8 + 0.4 * flick(simTime * 1.7, k + 1)), s * (0.85 + 0.3 * flick(simTime * 1.1, k + 2)));
    fl.inner.scale.copy(fl.f.scale);
    setGlow(fl.g, lv * (0.75 + 0.25 * flick(simTime * 1.5, k)));
  }
  function stackBands(parent, x, z, top, r) {
    [1.5, 5.5].forEach(function (d) { put(parent, cylM(r + 0.02, r + 0.02, 1.4, std(0xc8392b, 0.6, 0.1), 20), x, top - d, z); });
  }

  // ---- blast furnace slag: skimmed off the iron in the cast house, quenched with water jets to glassy sand ----
  put(G.bf, boxM(3.7, 0.3, 0.6, M.brick), -24.2, 3.3, 1.4);                        // slag runner
  var bfSlagRun = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 0.34), slagMat(1.9)); bfSlagRun.rotation.x = -Math.PI / 2; put(G.bf, bfSlagRun, -24.2, 3.47, 1.4);
  var bfSlagStream = makeStream(G.bf, 0.26, SLAG_STREAM, '#ff7a2a');
  put(G.bf, boxM(1.8, 1.7, 2.0, M.concrete), -27.2, 0.85, 1.4);                     // granulation tank
  var gWater = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.7), WATER); gWater.rotation.x = -Math.PI / 2; put(G.bf, gWater, -27.2, 1.72, 1.4);
  pipe(G.bf, V(-26.2, 2.1, 0.5), V(-26.2, 2.1, 2.3), 0.12, M.steel);                // the water jets' header
  pipe(G.bf, V(-26.2, 2.1, 0.5), V(-26.2, 0, 0.5), 0.12, M.steel);
  var granGlow = sprite('#ff9a50', 1.8, 0.7); put(G.bf, granGlow, -26.8, 2.0, 1.4);
  var granSteam = smoke(G.bf, V(-27.2, 2.0, 1.4), { n: 16, life: 4.6, rise: 12, spread: 1.4, size: 4.4, opacity: 0.95, windX: 0.5, color: '#c9d1d8', map: PUFF });
  conveyor(G.bf, V(-27.6, 0.9, 2.5), V(-27.6, 2.0, 3.1), 0.5, SAND, { speed: 0.6 });
  pile(G.bf, -27.4, 3.6, 0.95, 1.2, SAND, 1.1);

  // ---- blast furnace gas: dust catcher → wet scrubber → clean gas main (stoves, power plant, gas holder); a bleeder flare ----
  gasPipe(G.bf, V(-27.2, 11.7, -9.4), V(-27.2, 12.7, -9.4), 0.45, '#d9dcde', '#3f7fe0');
  gasPipe(G.bf, V(-27.2, 12.7, -9.4), V(-31.6, 10.2, -11.8), 0.45, '#d9dcde', '#3f7fe0');
  put(G.bf, cylM(1.05, 1.05, 7.0, M.light, 24), -31.6, 5.6, -11.8);              // venturi scrubber and separator
  put(G.bf, mesh(new THREE.ConeGeometry(1.05, 1.1, 24), M.light), -31.6, 9.65, -11.8);
  put(G.bf, mesh(new THREE.ConeGeometry(1.05, 1.2, 24), M.light), -31.6, 1.5, -11.8).rotation.x = Math.PI;
  for (var sl2 = 0; sl2 < 4; sl2++) { var sa2 = sl2 * Math.PI / 2 + 0.78; beam(G.bf, V(-31.6 + Math.cos(sa2) * 1.25, 0, -11.8 + Math.sin(sa2) * 1.25), V(-31.6 + Math.cos(sa2) * 1.0, 2.6, -11.8 + Math.sin(sa2) * 1.0), 0.16, M.dark); }
  gasPipe(G.bf, V(-31.6, 3.2, -11.8), V(-31.6, 3.2, -13.4), 0.34, '#d9dcde', '#3f7fe0');
  pipe(G.bf, V(-34.2, 3.2, -13.4), V(-31.6, 3.2, -13.4), 0.34, M.light);
  gasPipe(G.bf, V(-31.6, 3.2, -13.4), V(-3.0, 3.2, -13.4), 0.34, '#d9dcde', '#3f7fe0');          // clean gas main
  [-18.6, -16.2, -13.8].forEach(function (x) { gasPipe(G.bf, V(x, 3.2, -13.4), V(x, 3.2, -12.0), 0.2, '#d9dcde', '#3f7fe0'); });
  [-28, -22, -16, -10, -5].forEach(function (x) { beam(G.bf, V(x, 0, -13.4), V(x, 2.9, -13.4), 0.14, M.dark); });
  gasPipe(G.bf, V(-3.0, 3.2, -13.4), V(-3.0, 3.2, -14.6), 0.34, '#d9dcde', '#3f7fe0');
  put(G.bf, cylM(3.6, 3.6, 12.0, M.grey, 40), -3.0, 6.0, -18.2);                 // gas holder
  put(G.bf, mesh(new THREE.SphereGeometry(3.6, 40, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.grey), -3.0, 12.0, -18.2).scale.y = 0.25;
  [3.0, 6.0, 9.0].forEach(function (y) { var b = mesh(new THREE.TorusGeometry(3.63, 0.06, 6, 48), M.dark); b.rotation.x = Math.PI / 2; put(G.bf, b, -3.0, y, -18.2); });
  put(G.bf, cylM(0.32, 0.4, 18, M.light, 14), -34.2, 9.0, -13.4);               // bleeder flare stack
  stackBands(G.bf, -34.2, -13.4, 18, 0.33);
  var bfFlare = makeFlare(G.bf, -34.2, 18.0, -13.4, 1.5);
  var bfFlareSmoke = smoke(G.bf, V(-34.2, 19.8, -13.4), { n: 6, life: 6, rise: 6, spread: 1.2, size: 2.8, opacity: 0.4, windX: 1.0, color: '#8f8780' });
  // dust from the dust catcher goes back to the sinter plant
  pipe(G.bf, V(-27.2, 5.4, -9.4), V(-27.2, 1.9, -9.4), 0.18, M.dark);
  var bfDustBin = new THREE.Group(); put(G.bf, bfDustBin, -27.2, 0, -9.4);
  put(bfDustBin, boxM(1.5, 0.95, 1.15, M.yellow), 0, 0.62, 0);
  put(bfDustBin, boxM(1.3, 0.2, 0.95, DUST), 0, 1.15, 0);
  var bfDust = smoke(G.bf, V(-27.2, 1.4, -9.4), { n: 8, life: 2.2, rise: 2.8, spread: 1.4, size: 2.6, opacity: 0.9, windX: 0.4, color: '#6b5444', map: PUFF });
  // the hot blast stoves burn cleaned blast furnace gas; their flue gas leaves by this chimney
  pipe(G.bf, V(-12.7, 1.0, -11.2), V(-11.0, 1.0, -11.5), 0.38, M.grey);
  put(G.bf, cylM(0.5, 0.66, 16, M.light, 20), -11.0, 8.0, -11.5);
  stackBands(G.bf, -11.0, -11.5, 16, 0.51);
  var stoveSmoke = smoke(G.bf, V(-11.0, 16.4, -11.5), { n: 6, life: 7, rise: 7, spread: 1.3, size: 3.0, opacity: 0.38, windX: 1.1, color: '#bfc5ca' });

  // ---- converter gas: up the hood into its own stack; flared at the start and end of the blow, recovered in between ----
  put(bof, cylM(0.6, 0.72, 9.0, M.light, 20), BOF_X, 17.5, -8.0);                // stack, y 13 to 22
  stackBands(bof, BOF_X, -8.0, 22.0, 0.61);
  pipe(bof, V(BOF_X, 13.6, -8.0), V(BOF_X, 13.6, -8.9), 0.7, M.teal);
  gasPipe(bof, V(BOF_X, 13.2, -8.6), V(BOF_X, 13.2, -13.0), 0.42, '#d9dcde', '#3f7fe0', 'bofrec');   // recovery line to the gas main and holder
  gasPipe(bof, V(BOF_X, 13.2, -13.0), V(BOF_X, 3.4, -13.0), 0.42, '#d9dcde', '#3f7fe0', 'bofrec');
  var bofFlare = makeFlare(bof, BOF_X, 22.0, -8.0, 1.8);
  // converter slag: the vessel turns further and tips its slag into a slag pot, which then goes to the slag yard
  rails(G.bf, V(-10.6, 0, -6.9), V(-10.6, 0, 0.9));
  var bofPot = makeSlagPot(G.bf);
  var bofSlagStream = makeStream(G.bf, 0.32, SLAG_STREAM, '#ff7a2a');

  // ---- EAF slag: foamy slag overflows the slag door, runs down a chute into the slag pit, then is cooled with water ----
  var chuteA = V(EAF_X, EAF_Y + 0.32, 2.4), chuteB = V(EAF_X, 3.4, 3.9);
  beam(G.eaf, chuteA, chuteB, 0.72, M.brick);
  var chuteSlag = mesh(UNIT_BOX, slagMat(2.0), true); between(chuteSlag, V(EAF_X, EAF_Y + 0.6, 2.4), V(EAF_X, 3.68, 3.9)); chuteSlag.scale.x = 0.46; chuteSlag.scale.z = 0.05; G.eaf.add(chuteSlag);
  var eafSlagStream = makeStream(G.eaf, 0.28, SLAG_STREAM, '#ff7a2a');
  [[-1.9, 0, 0.3, 2.6], [1.9, 0, 0.3, 2.6], [0, 1.25, 4.1, 0.3]].forEach(function (w) { put(G.eaf, boxM(w[2], 0.7, w[3], M.concrete), EAF_X + w[0], 0.35, 4.45 + w[1]); });
  var mound = mesh(new THREE.SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2), slagMat(1.5)); put(G.eaf, mound, EAF_X, 0, 4.4);
  var cold = mesh(new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), std(0x4c4640, 0.9, 0.2)); cold.scale.set(0.9, 0.45, 0.7); put(G.eaf, cold, EAF_X - 1.1, 0, 4.7);
  var moundGlow = sprite('#ff8a3a', 3.0, 0.7); G.eaf.add(moundGlow);
  var pitSteam = smoke(G.eaf, V(EAF_X, 0.9, 4.4), { n: 10, life: 3.4, rise: 4.5, spread: 1.2, size: 2.4, opacity: 0.6, windX: 0.9, color: '#c9d1d8', map: PUFF });

  /* ======================================================================
     what the arc furnace needs: electricity, and a line that cleans its off-gas (scrap and DRI routes)
     ====================================================================== */
  var seedK2 = seed;                                   // the rest of the plant keeps its own random numbers
  // ---- the furnace transformer in its room, with the front wall left out, and the copper tubes and cables to the electrode arms ----
  var TR_X = -19.1, TR_Z = -4.6;
  (function () {
    var s = new THREE.Group(); G.eaf.add(s);
    put(s, boxM(2.7, 0.3, 2.4, M.concrete), TR_X, 0.15, TR_Z);
    put(s, boxM(2.7, 4.6, 0.14, M.concrete), TR_X, 2.5, TR_Z - 1.15);
    [-1.28, 1.28].forEach(function (dx) { put(s, boxM(0.14, 4.6, 2.4, M.concrete), TR_X + dx, 2.5, TR_Z); });
    put(s, boxM(2.8, 0.18, 2.5, M.grey), TR_X, 4.9, TR_Z);
    put(s, boxM(1.5, 1.7, 1.2, M.blue), TR_X, 1.3, TR_Z + 0.1);                                               // tank
    [-1, 1].forEach(function (k) { for (var i = 0; i < 5; i++) put(s, boxM(0.06, 1.3, 0.8, M.grey), TR_X + k * (0.82 + i * 0.075), 1.25, TR_Z + 0.15); });   // radiators
    var oil = cylM(0.24, 0.24, 1.3, M.light, 16); oil.rotation.z = Math.PI / 2; put(s, oil, TR_X, 2.75, TR_Z - 0.2);
    [-0.45, 0, 0.45].forEach(function (dx, i) {
      put(s, cylM(0.07, 0.12, 0.5, M.ceramic, 12), TR_X + dx, 2.4, TR_Z + 0.45);
      pipe(s, V(TR_X + dx, 2.6, TR_Z + 0.45), V(TR_X + dx, 10.9 + i * 0.35, TR_Z + 0.45), 0.09, M.copper);       // the high-current tubes, up to the arms
    });
    [-0.95, 0.95].forEach(function (dx) { beam(s, V(TR_X + dx, 5, TR_Z + 0.3), V(TR_X + dx, 12.0, TR_Z + 0.3), 0.16, M.frame); });
    [7.2, 9.6, 11.9].forEach(function (y) { beam(s, V(TR_X - 0.95, y, TR_Z + 0.3), V(TR_X + 0.95, y, TR_Z + 0.3), 0.14, M.frame); });
  })();
  var CABN = 9, cabMat = std(0x2b2f35, 0.7, 0.1), cableSegs = [];
  [0, 1, 2].forEach(function () { for (var i = 0; i < CABN; i++) { var m = mesh(UNIT_CYL, cabMat); G.eaf.add(m); cableSegs.push(m); } });
  function updateCables() {                              // water-cooled cables hang in a loop, so the arms can move up and down
    gantry.updateMatrixWorld(true);
    [0, 1, 2].forEach(function (k) {
      var a = V(TR_X + (k - 1) * 0.45, 10.85 + k * 0.35, TR_Z + 0.45), b = electrodes.localToWorld(armEnds[k].clone()), prev = a, i;
      for (i = 1; i <= CABN; i++) {
        var f = i / CABN, p = a.clone().lerp(b, f); p.y -= 2.3 * 4 * f * (1 - f) * 0.7;
        var m = cableSegs[k * CABN + i - 1]; between(m, prev, p); m.scale.x = m.scale.z = 0.085; prev = p;
      }
    });
  }

  // ---- the transformer yard: the power line comes in, a big transformer steps the voltage down, a compensator (coils and
  // capacitors) steadies the grid against the flickering arcs. It stands further back in the DRI route. ----
  var yardP = new THREE.Group(); G.eaf.add(yardP);
  (function () {
    var s = new THREE.Group(), i, k; yardP.add(s);
    var gravel = std(0xa9a59b, 0.98, 0), POR = std(0x7a4a35, 0.4, 0.1), COILM = std(0xb9bec4, 0.55, 0.3), LINE = std(0x31363c, 0.6, 0.4);
    var pad = mesh(new THREE.PlaneGeometry(15.4, 5.6), gravel, true); pad.rotation.x = -Math.PI / 2; pad.receiveShadow = true; put(s, pad, 7.2, 0.02, 0);
    function pylon(x, z, h) {
      var w = 0.95, tw = 0.2;
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { beam(s, V(x + c[0] * w, 0, z + c[1] * w), V(x + c[0] * tw, h, z + c[1] * tw), 0.1, M.steel); });
      for (var q = 0; q < 6; q++) {
        var f0 = q / 6, f1 = (q + 1) / 6, a0 = lerp(w, tw, f0), a1 = lerp(w, tw, f1);
        beam(s, V(x - a0, h * f0, z + a0), V(x + a1, h * f1, z + a1), 0.05, M.steel); beam(s, V(x + a0, h * f0, z + a0), V(x - a1, h * f1, z + a1), 0.05, M.steel);
        beam(s, V(x - a0, h * f0, z - a0), V(x + a1, h * f1, z - a1), 0.05, M.steel);
      }
      [0.72, 0.86, 1.0].forEach(function (f, j) { var L = [1.9, 2.5, 1.7][j]; beam(s, V(x, h * f, z - L), V(x, h * f, z + L), 0.12, M.steel); [-1, 1].forEach(function (d) { put(s, cylM(0.07, 0.07, 0.6, POR, 8), x, h * f - 0.34, z + d * L); }); });
      return [0.72, 0.86, 1.0].map(function (f, j) { return [h * f - 0.64, [1.9, 2.5, 1.7][j]]; });
    }
    var p1 = pylon(0.2, 0, 13.5);
    function wire(a, b, sag) { var pr = a; for (var q = 1; q <= 7; q++) { var f = q / 7, p = a.clone().lerp(b, f); p.y -= sag * 4 * f * (1 - f); pipe(s, pr, p, 0.035, LINE); pr = p; } }
    p1.forEach(function (a, j) { [-1, 1].forEach(function (d) { wire(V(0.2, a[0], d * a[1]), V(-19, a[0] + 0.6, d * a[1] - 5), 1.6); }); });
    // the landing frame
    [-1.9, 1.9].forEach(function (z) { beam(s, V(3.4, 0, z), V(3.4, 6.4, z), 0.2, M.steel); }); beam(s, V(3.4, 6.4, -2.1), V(3.4, 6.4, 2.1), 0.22, M.steel);
    [-1.3, 0, 1.3].forEach(function (z, j) { put(s, cylM(0.07, 0.07, 0.6, POR, 8), 3.4, 6.05, z); wire(V(0.2, p1[0][0], j < 2 ? -p1[0][1] : p1[0][1]), V(3.4, 5.75, z), 0.4); wire(V(3.4, 5.75, z), V(5.7 + j * 0.55, 3.7, 0.1), 0.35); });
    // the step-down transformer between two fire walls
    put(s, boxM(3.0, 0.3, 2.6, M.concrete), 6.2, 0.15, 0);
    [-1.75, 1.75].forEach(function (dx) { put(s, boxM(0.2, 3.4, 3.0, M.concrete), 6.2 + dx, 1.7, -0.1); });
    put(s, boxM(2.1, 1.9, 1.5, M.teal), 6.2, 1.25, 0);
    for (i = 0; i < 9; i++) put(s, boxM(0.08, 1.5, 0.5, M.grey), 5.3 + i * 0.225, 1.25, 1.0);
    var cons = cylM(0.28, 0.28, 1.7, M.light, 18); cons.rotation.z = Math.PI / 2; put(s, cons, 6.2, 2.75, -0.55);
    [0, 1, 2].forEach(function (j) { put(s, cylM(0.06, 0.14, 1.3, POR, 12), 5.7 + j * 0.55, 2.95, 0.1); for (k = 0; k < 4; k++) put(s, cylM(0.17, 0.17, 0.05, POR, 12), 5.7 + j * 0.55, 2.55 + k * 0.25, 0.1); });
    sign(s, ['kV', ''], 6.2, 1.35, 1.32, 0.72, '#a03a1c');
    // the compensator: three pairs of air-cored coils, the valve house, racks of capacitors
    [0, 1, 2].forEach(function (j) {
      var x = 9.0 + j * 1.35;
      [0.35, -0.35].forEach(function (dx) { [-0.3, 0.3].forEach(function (dz) { put(s, cylM(0.05, 0.05, 0.9, POR, 8), x + dx, 0.45, 1.0 + dz); }); });
      [1.45, 2.65].forEach(function (y) { put(s, cylM(0.52, 0.52, 1.0, COILM, 24, true), x, y, 1.0); put(s, cylM(0.4, 0.4, 1.0, M.dark, 24, true), x, y, 1.0); for (k = 0; k < 4; k++) put(s, cylM(0.54, 0.54, 0.04, M.grey, 24, true), x, y - 0.4 + k * 0.27, 1.0); });
    });
    put(s, boxM(3.6, 2.2, 1.7, M.clad), 10.3, 1.1, -1.4); put(s, boxM(3.8, 0.14, 1.9, M.grey), 10.3, 2.26, -1.4);
    [0, 1].forEach(function (j) {
      var z = 1.2 - j * 1.9;
      [-0.85, 0.85].forEach(function (dx) { put(s, boxM(0.08, 3.0, 0.7, M.steel), 13.6 + dx, 1.6, z); });
      for (i = 0; i < 4; i++) { put(s, boxM(1.7, 0.06, 0.7, M.steel), 13.6, 0.55 + i * 0.7, z); for (k = 0; k < 6; k++) put(s, boxM(0.17, 0.44, 0.5, M.white), 12.95 + k * 0.26, 0.82 + i * 0.7, z); }
    });
    for (i = 0; i <= 11; i++) put(s, boxM(0.06, 1.1, 0.06, M.steel), 1.6 + i * 1.2, 0.55, 2.75);
    [0.45, 1.05].forEach(function (y) { put(s, boxM(13.2, 0.04, 0.04, M.steel), 8.2, y, 2.75); });
    bake(s);
  })();
  // cables from the yard to the furnace transformer, on a bridge: one for each route
  [['scrap', V(-25.4, 0, -9.6)], ['dri', V(-25.4, 0, -17.4)]].forEach(function (r) {
    var g = G[r[0]], a = r[1].clone().setY(3.3), m = V(-21.6, 3.3, r[1].z), b = V(-20.4, 3.3, TR_Z - 0.6);
    [[a, m], [m, b]].forEach(function (q) { beam(g, q[0], q[1], 0.42, M.steel); [0.16, -0.16].forEach(function (o) { pipe(g, V(q[0].x, q[0].y + 0.28, q[0].z + o), V(q[1].x + (q[1] === b ? o : 0), q[1].y + 0.28, q[1].z + o), 0.09, M.dark); }); });
    [a, m, m.clone().lerp(b, 0.5)].forEach(function (p) { beam(g, V(p.x, 0, p.z), V(p.x, 3.2, p.z), 0.18, M.frame); });
  });

  // ---- off-gas line: a water-cooled duct takes the fume from the furnace roof (a gap lets air in to burn the CO) to a boiler that
  // cools it, then to the bag filter. Clean gas goes up the stack, the dust drops into a bin. ----
  gasPipe(G.eaf, V(EAF_X - 1.0, 10.2, -1.7), V(EAF_X - 1.0, 12.6, -4.2), 0.5, '#2b7d90', '#9a5426', 'eaf');
  gasPipe(G.eaf, V(EAF_X - 1.0, 12.6, -4.2), V(EAF_X - 1.0, 12.6, -10.6), 0.5, '#2b7d90', '#9a5426', 'eaf');
  gasPipe(G.eaf, V(EAF_X - 1.0, 12.6, -10.6), V(-19.7, 13.6, -11.2), 0.5, '#2b7d90', '#9a5426', 'eaf');
  put(G.eaf, mesh(new THREE.SphereGeometry(0.52, 16, 12), M.teal), EAF_X - 1.0, 12.6, -10.6); put(G.eaf, mesh(new THREE.SphereGeometry(0.52, 16, 12), M.teal), EAF_X - 1.0, 12.6, -4.2);
  var BL = V(-19.7, 0, -11.2);
  (function () {                                        // the waste heat boiler: a tall box of tubes, with a steam drum on top
    var s = still(G.eaf), i;
    put(s, boxM(2.1, 9.6, 2.1, M.panels), BL.x, 8.2, BL.z);
    [3.4, 5.8, 8.2, 10.6, 13.0].forEach(function (y) { put(s, boxM(2.24, 0.14, 2.24, M.dark), BL.x, y, BL.z); });
    var hp = mesh(new THREE.ConeGeometry(1.45, 1.5, 4), M.grey); hp.rotation.set(Math.PI, Math.PI / 4, 0); put(s, hp, BL.x, 2.65, BL.z);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { beam(s, V(BL.x + c[0], 0, BL.z + c[1]), V(BL.x + c[0], 3.4, BL.z + c[1]), 0.2, M.frame); });
    var drum = cylM(0.45, 0.45, 2.6, M.light, 20); drum.rotation.z = Math.PI / 2; put(s, drum, BL.x + 0.2, 14.2, BL.z + 0.9);
    [-0.6, 0, 0.6].forEach(function (dx) { pipe(s, V(BL.x + dx, 13.9, BL.z + 1.0), V(BL.x + dx, 12.9, BL.z + 1.12), 0.07, M.copper); });
    pipe(s, V(BL.x + 1.2, 14.3, BL.z + 0.9), V(BL.x + 2.0, 15.4, BL.z + 0.9), 0.12, M.light);
    bake(s);
  })();
  var boilSteam = smoke(G.eaf, V(BL.x + 2.1, 15.6, BL.z + 0.9), { n: 6, life: 4, rise: 4, spread: 0.7, size: 1.7, opacity: 0.5, windX: 0.8, color: '#f4f7f9' });
  var BH = V(EAF_X - 0.4, 0, -12.4);
  gasPipe(G.eaf, V(BL.x + 1.0, 4.6, BL.z), V(BH.x - 2.3, 4.6, BH.z + 0.4), 0.42, '#8a9299', '#7a5a48', 'eaf');
  put(G.eaf, boxM(4.6, 4.6, 3.2, M.clad), BH.x, 5.3, BH.z);                       // baghouse
  put(G.eaf, boxM(4.8, 0.25, 3.4, M.grey), BH.x, 7.7, BH.z);
  [-1.5, 0, 1.5].forEach(function (dx) { var hp = mesh(new THREE.ConeGeometry(1.05, 1.4, 4), M.grey); hp.rotation.set(Math.PI, Math.PI / 4, 0); put(G.eaf, hp, BH.x + dx, 2.3, BH.z); });
  [[-2.1, -1.4], [2.1, -1.4], [-2.1, 1.4], [2.1, 1.4]].forEach(function (c) { beam(G.eaf, V(BH.x + c[0], 0, BH.z + c[1]), V(BH.x + c[0], 3.0, BH.z + c[1]), 0.22, M.dark); });
  var eafDustBin = new THREE.Group(); put(G.eaf, eafDustBin, BH.x, 0, BH.z);
  put(eafDustBin, boxM(1.4, 0.9, 1.1, M.yellow), 0, 0.6, 0);
  put(eafDustBin, boxM(1.2, 0.2, 0.9, DUST), 0, 1.1, 0);
  var eafDust = smoke(G.eaf, V(BH.x, 1.3, BH.z), { n: 8, life: 2.2, rise: 2.6, spread: 1.3, size: 2.5, opacity: 0.9, windX: 0.4, color: '#5e4c40', map: PUFF });
  pipe(G.eaf, V(BH.x + 2.3, 5.0, BH.z), V(BH.x + 3.6, 5.0, BH.z), 0.45, M.grey);
  put(G.eaf, boxM(1.1, 1.3, 1.3, M.blue), BH.x + 3.0, 0.65, BH.z);               // fan
  put(G.eaf, cylM(0.55, 0.7, 15, M.light, 20), BH.x + 3.6, 7.5, BH.z);            // stack: clean gas only
  stackBands(G.eaf, BH.x + 3.6, BH.z, 15, 0.56);
  var eafStackSmoke = smoke(G.eaf, V(BH.x + 3.6, 15.4, BH.z), { n: 6, life: 6, rise: 6, spread: 1.2, size: 2.6, opacity: 0.3, windX: 1.0, color: '#bfc5ca' });

  seed = seedK2;

  // ladle furnace: a little fume while the arcs are on
  var lfFume = smoke(G.both, V(LF_X, 4.9, LF_Z), { n: 5, life: 3.2, rise: 3.2, spread: 0.7, size: 1.6, opacity: 0.3, windX: 0.5, color: '#d6cec6' });

  var byV = V(0, 0, 0), byW = V(0, 0, 0);
  function ramp(t, a, b, up, down) { return t < a || t > b ? 0 : Math.min(1, (t - a) / up, (b - t) / down); }
  function updateByproducts(time, t, bfRoute, lfOn, rhOn) {
    lfFume.level = lfOn ? 1 : 0;
    var recOn = t >= 24.0 && t < 26.6;
    for (var gi = 0; gi < gasFlows.length; gi++) {
      var gf = gasFlows[gi];
      if (gf.g === 'bofrec' && !recOn) continue;
      if (gf.g === 'rh' && !rhOn) continue;
      gf.t.offset.y = -frac(time * 0.9);
    }
    if (bfRoute) {
      // blast furnace slag runs while the furnace is tapped
      var tb = frac((t + 5) / CYCLE) * CYCLE, slagOn = tb >= 0.8 && tb < 7.6;
      bfSlagRun.visible = tb >= 0.6 && tb < 8.2;
      bfSlagRun.material.emissiveIntensity = slagOn ? 1.6 + 0.4 * flick(time, 31) : 0.6;
      setStream(bfSlagStream, byV.set(-26.05, 3.42, 1.4), byW.set(-26.75, 1.8, 1.4), slagOn);
      setGlow(granGlow, slagOn ? 0.7 + 0.3 * flick(time, 32) : 0);
      granSteam.level = 0.12 + 0.88 * ramp(tb, 0.8, 9.4, 0.6, 2.0);
      // dust catcher emptied now and then
      bfDust.level = ramp(t, 20, 23.5, 0.3, 1.0);
      setFlare(bfFlare, 0.7, 33);
      bfFlareSmoke.level = 1; stoveSmoke.level = 1;
      // converter gas: flared at the start and the end of the blow, recovered in the middle
      var fl = Math.max(ramp(t, 22.6, 24.0, 0.3, 0.5), ramp(t, 26.6, 28.4, 0.4, 0.4));
      setFlare(bofFlare, fl, 34);
      bofFume.level = 0.15 + 0.6 * fl;
      // converter slag pot: arrives after the ladle car has gone, is filled, then taken away
      var pz = track1([[0, 0], [1.2, 0], [3.8, -5.6], [34.5, -5.6], [36.6, 0]], t);
      bofPot.g.position.set(-10.6, 0, pz);
      var pouring = t >= 37.4 && t < 38.9;
      var fill = t >= 37.4 ? Math.min(0.85, (t - 37.4) / 1.5 * 0.85) : t < 22 ? 0.85 : 0;
      var heat = t >= 37.4 ? 1 : t < 22 ? Math.max(0.12, 1 - t / 18) : 0;
      setPot(bofPot, fill, heat);
      vessel.updateMatrixWorld(true);
      byV.set(0, 2.95, 0); vessel.localToWorld(byV);
      setStream(bofSlagStream, byV, byW.set(-10.6, 0.79 + fill * 1.14, pz), pouring);
      if (t >= 36.8 && t < 39.4) setGlow(bofMouthGlow, 0.55);
    } else {
      // arc furnace slag: runs over the door while the arcs are on, cools in the pit, is dug out before the next heat
      var s0 = route === 'dri' ? 7 : 16, sOn = t >= s0 && t < 26.6;
      chuteSlag.visible = t >= s0 - 0.4 && t < 27.4;
      chuteSlag.material.emissiveIntensity = sOn ? 1.7 + 0.4 * flick(time, 35) : 0.5;
      var amt = sOn ? 0.3 + 0.7 * (t - s0) / (26.6 - s0) : t >= 26.6 ? 1 : lerp(1, 0.3, ss(t / (s0 - 2)));
      var hh = sOn ? 1 : t >= 26.6 ? Math.max(0.2, 1 - (t - 26.6) / 11) : Math.max(0.05, 0.2 - t / 60);
      mound.scale.set(1.3 * amt, 0.75 * amt, 1.0 * amt);
      mound.material.emissiveIntensity = 0.1 + 1.7 * hh;
      moundGlow.position.set(EAF_X, 0.6 + 0.5 * amt, 4.4); setGlow(moundGlow, hh > 0.3 ? hh * 0.8 : 0);
      setStream(eafSlagStream, byV.set(EAF_X, 3.35, 3.98), byW.set(EAF_X, 0.75 * amt, 4.3), sOn);
      pitSteam.level = ramp(t, 27.0, 38.5, 1.0, 2.0);
      eafDust.level = ramp(t, 30, 33.5, 0.3, 1.0);
      eafStackSmoke.level = 1; boilSteam.level = 1;
    }
  }

  // ---- vacuum degasser (both routes): an RH plant. The crane sets the ladle on a car, the car rolls under the vessel and
  // lifts it until the two legs (snorkels) dip into the steel; the vacuum draws steel up into the vessel, argon in one leg
  // keeps it going round. The vessel is cut open towards the viewer, so the steel inside can be seen. ----
  var RH_X = -3.1, RH_ZB = 4.2, RH_ZF = 7.7, RH_LIFT = 0.9, RH_BOT = 4.15;
  rails(G.both, V(RH_X, 0, 2.7), V(RH_X, 0, 9.0));
  var rhCar = new THREE.Group(); G.both.add(rhCar);
  put(rhCar, boxM(2.5, 0.36, 2.5, M.yellow), 0, 0.45, 0);
  [-0.85, 0.85].forEach(function (z) { [-0.6, 0.6].forEach(function (x) { var wh = cylM(0.24, 0.24, 0.14, M.steel, 12); wh.rotation.z = Math.PI / 2; put(rhCar, wh, x, 0.24, z); }); });
  var rhRam = cylM(0.55, 0.55, 1, M.steel, 16); rhCar.add(rhRam);
  var rh = new THREE.Group(); put(G.both, rh, RH_X, 0, RH_ZB);
  [[-1.65, -1.3], [1.65, -1.3], [-1.65, 1.3], [1.65, 1.3]].forEach(function (c) { put(rh, boxM(0.28, 7.7, 0.28, M.blue), c[0], 3.85, c[1]); });
  beam(rh, V(-1.65, 5.9, -1.3), V(1.65, 5.9, -1.3), 0.2, M.blue);
  [-1.65, 1.65].forEach(function (x) { beam(rh, V(x, 5.9, -1.3), V(x, 5.9, 1.3), 0.2, M.blue); });
  put(rh, boxM(4.0, 0.16, 3.2, M.chequer), 0, 7.75, 0);
  railing(rh, V(-1.95, 7.83, 1.55), V(1.95, 7.83, 1.55), 0.75);
  var RH_CUT = 0.72;                                                             // half the opening angle, seen from the front
  var rhWall = new THREE.LatheGeometry([[1.16, RH_BOT + 0.25], [1.16, 7.4], [0.88, 7.4], [0.88, RH_BOT + 0.25], [1.16, RH_BOT + 0.25]].map(function (p) { return new THREE.Vector2(p[0], p[1]); }), 40, RH_CUT, Math.PI * 2 - RH_CUT * 2);
  var RH_LINING = std(0x7a4433, 0.9, 0.02); RH_LINING.side = THREE.DoubleSide;
  rh.add(mesh(rhWall, RH_LINING));                                               // brick lining, visible in the cut
  var rhSkin = new THREE.CylinderGeometry(1.2, 1.2, 7.4 - RH_BOT - 0.25, 40, 1, true, RH_CUT, Math.PI * 2 - RH_CUT * 2);
  put(rh, mesh(rhSkin, M.teal), 0, (7.4 + RH_BOT + 0.25) / 2, 0);                // steel shell around it
  put(rh, cylM(1.2, 1.05, 0.3, M.teal, 36), 0, RH_BOT + 0.12, 0);                // vessel bottom
  put(rh, lathe([[0, 7.35], [1.2, 7.35], [1.2, 9.2], [1.0, 9.65], [0.5, 9.95], [0, 10.0]], M.teal, 36), 0, 0, 0);
  [4.5, 7.4, 9.1].forEach(function (y) { var b = mesh(new THREE.TorusGeometry(1.22, 0.05, 6, 40), M.dark); b.rotation.x = Math.PI / 2; put(rh, b, 0, y, 0); });
  var rhLegs = [-0.52, 0.52].map(function (x) {                                  // the two legs, refractory outside
    put(rh, cylM(0.3, 0.27, 1.0, M.ceramic, 18), x, RH_BOT - 0.5, 0);
    put(rh, cylM(0.34, 0.34, 0.1, M.dark, 18), x, RH_BOT - 0.06, 0);
    return x;
  });
  pipe(rh, V(-1.65, 3.75, 0.5), V(rhLegs[0], 3.75, 0.2), 0.05, M.copper);        // argon into the up-leg
  pipe(rh, V(-1.65, 0.3, 0.5), V(-1.65, 3.75, 0.5), 0.05, M.copper);
  var rhSteel = new THREE.Mesh(new THREE.CylinderGeometry(0.87, 0.87, 1, 36), hot(1.5, 0xff8a2a)); rh.add(rhSteel);
  var rhGlow = sprite('#ff9a40', 2.8, 0.55); put(rh, rhGlow, 0, 5.2, 0.7);
  var rhSplash = sparks(G.both, 46, { origin: V(RH_X - 0.4, RH_BOT + 0.7, RH_ZB + 0.15), dir: V(0.12, 1, 0.05), spread: 0.22, speed: 6.2, life: 0.95, size: 0.24, gravity: 9 });
  // the off-gas (hydrogen, nitrogen, carbon monoxide) goes to the vacuum pumps
  pipe(rh, V(0, 9.8, 0), V(0, 10.55, 0), 0.4, M.teal);
  gasPipe(G.both, V(RH_X, 10.55, RH_ZB), V(-5.3, 10.55, -2.9), 0.34, '#d9dcde', '#8a6fd0', 'rh');
  gasPipe(G.both, V(-5.3, 10.55, -2.9), V(-5.3, 7.6, -2.9), 0.34, '#d9dcde', '#8a6fd0', 'rh');
  put(G.both, cylM(0.34, 0.85, 0.9, M.light, 24), -5.3, 7.4, -2.9);
  put(G.both, cylM(0.85, 0.85, 5.6, M.light, 24), -5.3, 4.15, -2.9);
  put(G.both, cylM(0.85, 0.4, 0.9, M.light, 24), -5.3, 0.95, -2.9);
  [0, 1, 2, 3].forEach(function (i) { var a = i * Math.PI / 2 + 0.78; beam(G.both, V(-5.3 + Math.cos(a) * 0.95, 0, -2.9 + Math.sin(a) * 0.95), V(-5.3 + Math.cos(a) * 0.8, 2.2, -2.9 + Math.sin(a) * 0.8), 0.13, M.dark); });
  pipe(G.both, V(-4.45, 5.8, -2.9), V(-3.5, 5.8, -2.9), 0.16, M.grey);             // steam ejector to a second, smaller condenser
  put(G.both, cylM(0.5, 0.5, 5.0, M.light, 20), -3.2, 3.6, -2.9);
  put(G.both, boxM(1.1, 1.1, 1.1, M.dark), -3.2, 0.55, -2.9);
  var rhSteam = smoke(G.both, V(-3.2, 6.3, -2.9), { n: 6, life: 4, rise: 4, spread: 0.8, size: 1.8, opacity: 0.4, windX: 0.7, color: '#eef2f5' });
  function updateDegasser(time, t) {
    var out = track1([[7.8, 1], [8.8, 0], [13.5, 0], [14.5, 1]], t), up = track1([[8.8, 0], [9.4, 1], [13.0, 1], [13.5, 0]], t) * RH_LIFT;
    rhCar.position.set(RH_X, 0, lerp(RH_ZB, RH_ZF, out));
    rhRam.visible = up > 0.02; rhRam.scale.y = Math.max(0.01, up); rhRam.position.y = 0.63 + up / 2;
    var lv = Math.min(seg(t, 9.4, 10.2), 1 - seg(t, 12.6, 13.0)), on = lv > 0.02;
    rhSteel.visible = on; rhSteel.scale.y = Math.max(0.01, 0.62 * lv + 0.03 * Math.sin(time * 9) * lv); rhSteel.position.y = RH_BOT + 0.25 + rhSteel.scale.y / 2;
    setGlow(rhGlow, lv * (0.75 + 0.25 * flick(time, 41)));
    rhSplash.level = lv > 0.6 ? 1 : 0;
    rhSteam.level = 0.25 + 0.75 * lv;
    return on;
  }

  /* ======================================================================
     the steps around the furnaces and after the caster
     BF–BOF: coke ovens, desulphurisation. Scrap–EAF: scrap yard, belt with preheating. DRI–EAF: gas loop, hydrogen plant. All: lime kiln, oxygen plant.
     After continuous casting: reheating furnace and hot strip mill. After ingot casting: forging press.
     ====================================================================== */
  var seedKept = seed;                                   // the rest of the plant keeps its own random numbers
  // parts that never move are joined into one mesh per material: many small parts, few draw calls
  function bake(group) {
    group.updateMatrixWorld(true);
    var inv = group.matrixWorld.clone().invert(), sets = {}, gone = [];
    group.traverse(function (o) {
      if (!o.isMesh || o.isInstancedMesh) return;
      var key = o.material.uuid + o.castShadow, s = sets[key] || (sets[key] = { mat: o.material, shadow: o.castShadow, list: [], n: 0 });
      var g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
      s.list.push(g); s.n += g.attributes.position.count; gone.push(o);
    });
    gone.forEach(function (o) { o.parent.remove(o); });
    Object.keys(sets).forEach(function (key) {
      var s = sets[key], geo = new THREE.BufferGeometry();
      [['position', 3], ['normal', 3], ['uv', 2]].forEach(function (at) {
        var all = new Float32Array(s.n * at[1]), p = 0;
        s.list.forEach(function (g) { all.set(g.attributes[at[0]].array, p); p += g.attributes.position.count * at[1]; });
        geo.setAttribute(at[0], new THREE.BufferAttribute(all, at[1]));
      });
      s.list.forEach(function (g) { g.dispose(); });
      group.add(mesh(geo, s.mat, !s.shadow));
    });
  }
  function still(parent) { var g = new THREE.Group(); parent.add(g); return g; }      // a group for parts that will be baked
  function wheelPair(g, x, z, r) { [-1, 1].forEach(function (k) { var w = cylM(r, r, 0.14, M.steel, 14); w.rotation.x = Math.PI / 2; put(g, w, x, r, k * z); }); }
  function sign(parent, text, x, y, z, size, ink) {
    var c = makeCanvas(128, 128, function (g, w, h) {
      g.fillStyle = '#f4f6f7'; g.fillRect(0, 0, w, h); g.strokeStyle = ink; g.lineWidth = 8; g.strokeRect(6, 6, w - 12, h - 12);
      g.fillStyle = ink; g.font = 'bold 66px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(text[0], text[1] ? 50 : 64, 62); if (text[1]) { g.font = 'bold 40px Arial, sans-serif'; g.fillText(text[1], 94, 84); }
    });
    var m = mesh(new THREE.PlaneGeometry(size, size), std(0xffffff, 0.6, 0.05, { map: tex(c) }), true);
    return put(parent, m, x, y, z);
  }
  var CELLS = std(0xffffff, 0.45, 0.4, { map: tex(makeCanvas(128, 16, function (g, w, h) { g.fillStyle = '#cfd6da'; g.fillRect(0, 0, w, h); for (var x = 0; x < w; x += 6) { g.fillStyle = '#4d6474'; g.fillRect(x, 0, 3, h); } })) });   // many thin cells
  var TUBE = hot(0.55, 0xff5a22);
  function lumps(parent, n, geo, mat, shadow) { var m = new THREE.InstancedMesh(geo, mat, n); m.castShadow = shadow !== false; m.frustumCulled = false; parent.add(m); return m; }
  function rndQ() { return new THREE.Quaternion().setFromEuler(new THREE.Euler(rr(0, 6), rr(0, 6), rr(0, 6))); }
  var HIDE = new THREE.Matrix4().makeScale(0, 0, 0);

  /* ---- coke ovens (BF-BOF route): a battery of narrow ovens. A ram pushes the finished coke out of one oven after another
     into a car, the car takes it to the quenching tower ---- */
  var CK_X0 = -37.9, CK_P = 0.95, CK_N = 10, CK_ZB = 13.3, CK_ZF = 15.6, CK_MID = CK_X0 + CK_P * 4.5, CAR_Z = 17.15, TOW_X = -40.6;
  function ovenX(i) { return CK_X0 + i * CK_P; }
  var CK_ORDER = [1, 5, 3, 7, 2, 6, 4];
  (function () {
    var s = still(G.bf), w = CK_P * CK_N + 0.5, i, x;
    put(s, boxM(w, 0.8, 2.4, M.concrete), CK_MID, 0.4, (CK_ZB + CK_ZF) / 2);
    put(s, boxM(w, 0.4, CK_ZF - CK_ZB, M.brick), CK_MID, 2.62, (CK_ZB + CK_ZF) / 2);
    put(s, boxM(w, 1.65, 0.2, M.brick), CK_MID, 1.62, CK_ZB + 0.1);
    for (i = 0; i <= CK_N; i++) {
      x = CK_X0 + (i - 0.5) * CK_P;                                              // heating walls between the ovens, and the steel stays that hold them
      put(s, boxM(CK_P - 0.56, 1.65, CK_ZF - CK_ZB, M.brick), x, 1.62, (CK_ZB + CK_ZF) / 2);
      put(s, boxM(0.13, 2.75, 0.16, M.frame), x, 1.42, CK_ZF + 0.08);
      put(s, boxM(0.13, 2.75, 0.16, M.frame), x, 1.42, CK_ZB - 0.08);
    }
    put(s, boxM(w + 0.2, 0.16, 2.8, M.dark), CK_MID, 2.9, (CK_ZB + CK_ZF) / 2);
    for (i = 0; i < CK_N; i++) {                                                 // charging holes on the roof, a gas pipe for every oven
      [-0.5, 0.25].forEach(function (dz) { put(s, cylM(0.16, 0.16, 0.06, M.steel, 12), ovenX(i), 3.0, 14.6 + dz); });
      pipe(s, V(ovenX(i), 2.95, 13.6), V(ovenX(i), 3.65, 13.6), 0.085, M.rust);
    }
    put(s, boxM(w, 0.1, 0.62, M.chequer), CK_MID, 0.85, CK_ZF + 0.42);           // the bench along the doors
    [CK_ZF + 0.25, CK_ZF + 0.62].forEach(function (z) { beam(s, V(CK_MID - w / 2, 0.93, z), V(CK_MID + w / 2, 0.93, z), 0.06, M.steel); });
    // the quenching tower: open below for the car, a shaft above that draws the steam up
    [[-1.0, -0.95], [1.0, -0.95], [-1.0, 0.95], [1.0, 0.95]].forEach(function (c) { put(s, boxM(0.3, 2.3, 0.3, M.concrete), TOW_X + c[0], 1.15, CAR_Z + c[1]); });
    put(s, boxM(2.3, 0.35, 2.2, M.concrete), TOW_X, 2.45, CAR_Z);
    var shaft = mesh(new THREE.CylinderGeometry(1.2, 1.55, 2.9, 4, 1, true), M.ceramic); shaft.rotation.y = Math.PI / 4; put(s, shaft, TOW_X, 4.05, CAR_Z);
    pipe(s, V(TOW_X - 1.0, 2.2, CAR_Z), V(TOW_X + 1.0, 2.2, CAR_Z), 0.09, M.blue);
    // the gas is cooled and cleaned: cooler and washing column
    put(s, cylM(0.5, 0.5, 2.7, M.light, 22), -27.3, 1.35, 13.6);
    put(s, cylM(0.05, 0.5, 0.35, M.light, 22), -27.3, 2.87, 13.6);
    put(s, cylM(0.36, 0.36, 2.0, M.grey, 20), -26.2, 1.0, 13.7);
    pipe(s, V(-27.3, 0.7, 13.6), V(-26.2, 0.7, 13.7), 0.13, M.rust);
    bake(s);
  })();
  gasPipe(G.bf, V(ovenX(0) - 0.4, 3.75, 13.6), V(-27.3, 3.75, 13.6), 0.2, '#8d5a3a', '#e8b04a');           // raw coke oven gas
  gasPipe(G.bf, V(-27.3, 3.75, 13.6), V(-27.3, 2.95, 13.6), 0.2, '#8d5a3a', '#e8b04a');
  rails(G.bf, V(-42.4, 0, CAR_Z), V(-27.6, 0, CAR_Z));
  var ckDoors = lumps(G.bf, CK_N, new THREE.BoxGeometry(0.56, 1.72, 0.14), M.rust), ckBars = lumps(G.bf, CK_N * 2, new THREE.BoxGeometry(0.62, 0.1, 0.1), M.dark);
  var ckGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 1.62), hot(2.2, 0xff7a26)); ckGlow.position.set(0, 1.6, CK_ZB + 0.24); G.bf.add(ckGlow);
  var COKE_HOT = hot(1.7, 0xff6a20), COKE_CAR = hot(1.7, 0xff6a20);
  COKE_CAR.color.set(0x2a2a2a);
  var ckCake = mesh(new THREE.BoxGeometry(0.4, 1.5, 2.1), COKE_HOT); G.bf.add(ckCake);
  var ckHalo = sprite('#ff8a3a', 3.4, 0.75); G.bf.add(ckHalo);
  var ckPusher = new THREE.Group(); G.bf.add(ckPusher);                              // the ram machine behind the ovens
  put(ckPusher, boxM(1.7, 2.1, 1.3, M.blue), 0, 1.35, 12.1);
  put(ckPusher, boxM(1.9, 0.3, 1.5, M.dark), 0, 0.25, 12.1);
  put(ckPusher, boxM(0.7, 0.7, 0.8, M.white), 0.4, 2.75, 12.2);
  var ckRam = boxM(0.3, 0.34, 2.6, M.steel); G.bf.add(ckRam);
  var ckRamHead = boxM(0.4, 1.4, 0.12, M.dark); G.bf.add(ckRamHead);
  var ckGuide = new THREE.Group(); G.bf.add(ckGuide);                                // takes the door off and guides the coke into the car
  [-0.46, 0.46].forEach(function (x) { [CK_ZF + 0.25, CK_ZF + 0.95].forEach(function (z) { put(ckGuide, boxM(0.1, 2.5, 0.1, M.yellow), x, 2.15, z); }); });
  [CK_ZF + 0.25, CK_ZF + 0.95].forEach(function (z) { put(ckGuide, boxM(1.02, 0.14, 0.12, M.yellow), 0, 3.42, z); });
  [-0.46, 0.46].forEach(function (x) { put(ckGuide, boxM(0.1, 0.12, 0.8, M.yellow), x, 3.42, CK_ZF + 0.6); put(ckGuide, boxM(0.05, 0.5, 0.7, M.yellow), x * 0.6, 1.2, CK_ZF + 0.62); });
  put(ckGuide, boxM(0.8, 0.8, 0.8, M.yellow), 1.05, 1.4, CK_ZF + 0.55);
  var ckLarry = new THREE.Group(); G.bf.add(ckLarry);                                // the charging car on the roof
  put(ckLarry, boxM(1.5, 0.16, 1.9, M.dark), 0, 3.12, 14.55);
  [-0.45, 0.35].forEach(function (dz) { var hp = mesh(new THREE.CylinderGeometry(0.48, 0.18, 0.7, 4, 1, true), M.teal); hp.rotation.y = Math.PI / 4; put(ckLarry, hp, 0, 3.55, 14.55 + dz); put(ckLarry, boxM(0.6, 0.05, 0.6, M.coke), 0, 3.82, 14.55 + dz); });
  var ckCar = new THREE.Group(); G.bf.add(ckCar);
  (function () {
    var s = still(ckCar);
    put(s, boxM(3.3, 0.24, 1.15, M.dark), 0, 0.6, 0);
    [-1.15, 1.15].forEach(function (x) { wheelPair(s, x, 0.55, 0.26); });
    put(s, boxM(3.3, 0.62, 0.07, M.rust), 0, 1.0, 0.6);
    put(s, boxM(3.3, 0.95, 0.07, M.rust), 0, 1.16, -0.6);
    [-1.62, 1.62].forEach(function (x) { put(s, boxM(0.07, 0.75, 1.2, M.rust), x, 1.05, 0); });
    put(s, boxM(1.2, 0.3, 1.1, M.dark), 2.4, 0.6, 0); wheelPair(s, 2.4, 0.55, 0.26);   // the locomotive
    put(s, boxM(1.1, 1.2, 1.0, M.yellow), 2.4, 1.35, 0); put(s, boxM(0.9, 0.35, 1.04, M.dark), 2.4, 1.6, 0);
    bake(s);
  })();
  var ckLoad = lumps(ckCar, 110, LUMP, COKE_CAR), ckLoadInfo = [];
  for (var ci = 0; ci < 110; ci++) ckLoadInfo.push({ x: rr(-1.45, 1.45), y: Math.pow(ci / 110, 0.9), z: rr(-0.46, 0.46), q: rndQ(), k: rr(0.8, 1.35) });
  var ckLoadHalo = sprite('#ff8a3a', 4.2, 0.6); put(ckCar, ckLoadHalo, 0, 1.5, 0.3);
  var ckFall = lumps(G.bf, 12, LUMP, COKE_HOT);
  var ckSteam = smoke(G.bf, V(TOW_X, 5.4, CAR_Z), { n: 16, life: 4.2, rise: 9, spread: 1.6, size: 4.2, opacity: 0.95, windX: 0.5, color: '#e6ebee', map: PUFF });
  var ckFume = smoke(G.bf, V(CK_MID, 2.0, 16.4), { n: 7, life: 3.2, rise: 4, spread: 0.8, size: 2.0, opacity: 0.45, windX: 0.5, color: '#8c8278' });
  function updateCoke(time) {
    var P = 20, k = Math.floor(time / P), t = time - k * P, i = CK_ORDER[((k % 7) + 7) % 7], next = CK_ORDER[(((k + 1) % 7) + 7) % 7], x = ovenX(i), j;
    var open = t > 1.4 && t < 9.4, push = seg(t, 2.0, 7.0), back = seg(t, 7.2, 8.8), gx = t < 10 ? x : lerp(x, ovenX(next), seg(t, 10.5, 13));
    for (j = 0; j < CK_N; j++) {
      var off = open && j === i, dx = off ? 1.05 : 0, dz = off ? 0.62 : 0;             // the door hangs on the machine while the oven is open
      ckDoors.setMatrixAt(j, tmpM.makeTranslation(ovenX(j) + dx, 1.62 + (off ? 0.1 : 0), CK_ZF + 0.02 + dz));
      [0.5, -0.5].forEach(function (dy, m) { ckBars.setMatrixAt(j * 2 + m, tmpM.makeTranslation(ovenX(j) + dx, 1.62 + (off ? 0.1 : 0) + dy, CK_ZF + 0.13 + dz)); });
    }
    ckDoors.instanceMatrix.needsUpdate = ckBars.instanceMatrix.needsUpdate = true;
    ckGlow.visible = open; ckGlow.position.x = x;
    // the cake: what is still in the oven, shortened by what has fallen
    var out = push * 3.35, zf = 15.45 + Math.min(out, 1.15), zb = CK_ZB + 0.25 + push * 3.3;
    ckCake.visible = open && zf - zb > 0.05;
    if (ckCake.visible) { ckCake.scale.z = (zf - zb) / 2.1; ckCake.position.set(x, 1.58, (zf + zb) / 2); }
    var ram = CK_ZB + 0.1 + (push - back) * 3.3 - 0.7 * (1 - Math.min(seg(t, 1.0, 2.0), 1 - seg(t, 8.8, 9.6)));
    ckRamHead.position.set(gx, 1.58, ram); ckRam.position.set(gx, 1.5, ram - 1.35);
    ckPusher.position.x = gx; ckGuide.position.x = gx;
    ckLarry.position.x = t < 9.6 ? ovenX(CK_ORDER[(((k - 1) % 7) + 7) % 7]) : lerp(ovenX(CK_ORDER[(((k - 1) % 7) + 7) % 7]), x, seg(t, 9.6, 11.5));
    var falling = push > 0.3 && t < 7.0;
    for (j = 0; j < 12; j++) {
      if (!falling) { ckFall.setMatrixAt(j, HIDE); continue; }
      var f = frac(time * 1.7 + j / 12);
      tmpM.compose(tmpV.set(x + ((j * 0.37) % 0.36) - 0.18, 2.0 - (j % 4) * 0.3 - f * f * 1.1, 16.6 + f * 0.5), tmpQ.setFromAxisAngle(XAX, f * 5 + j), tmpV2.set(1.2, 1.2, 1.2));
      ckFall.setMatrixAt(j, tmpM);
    }
    ckFall.instanceMatrix.needsUpdate = true;
    setGlow(ckHalo, open ? (0.55 + 0.25 * flick(time, 51)) * (push > 0.05 && t < 7.4 ? 1 : 0.5) : 0); ckHalo.position.set(x, 1.7, 16.2);
    ckFume.level = falling ? 1 : 0; ckFume.origin.x = x;
    // the car: slides along while the coke falls, goes under the tower, comes back empty
    ckCar.position.set(track1([[0, x - 0.95], [2.8, x - 0.95], [7.0, x + 0.95], [7.6, x + 0.95], [10.2, TOW_X + 0.1], [14.2, TOW_X + 0.1], [17.0, -34], [18.3, -34], [20, ovenX(next) - 0.95]], t), 0, CAR_Z);
    var fill = Math.min(seg(t, 3.2, 7.0), 1 - seg(t, 17.1, 18.2)), heat = t < 10.4 ? 1 : 1 - seg(t, 10.4, 13.6);
    for (j = 0; j < 110; j++) {
      var c = ckLoadInfo[j];
      if (c.y > fill || fill < 0.02) { ckLoad.setMatrixAt(j, HIDE); continue; }
      ckLoad.setMatrixAt(j, tmpM.compose(tmpV.set(c.x, 0.78 + c.y * 0.62, c.z), c.q, tmpV2.set(c.k, c.k, c.k)));
    }
    ckLoad.instanceMatrix.needsUpdate = true;
    COKE_CAR.emissiveIntensity = 1.7 * heat; setGlow(ckLoadHalo, fill * heat * (0.7 + 0.3 * flick(time, 52)));
    ckSteam.level = ramp(t, 10.4, 15.4, 0.6, 2.2);
  }

  /* ---- hot metal desulphurisation (BF-BOF route): the crane sets the ladle on a stand, a turning paddle stirs lime in ---- */
  var KR_X = -17.0, KR_Z = -1.6, KR_STAND = 0.35, KR_LIFT = 2.25;
  (function () {
    var s = still(G.bf);
    put(s, boxM(2.5, KR_STAND, 2.4, M.concrete), KR_X, KR_STAND / 2, KR_Z);
    [-1.45, 1.45].forEach(function (dx) {
      [-5.3, 0.9].forEach(function (z) { put(s, boxM(0.24, 6.2, 0.24, M.frame), KR_X + dx, 3.1, z); });
      put(s, boxM(0.26, 0.34, 6.6, M.frame), KR_X + dx, 6.3, -2.2);
      beam(s, V(KR_X + dx, 4.6, -5.3), V(KR_X + dx, 6.2, -3.9), 0.12, M.frame);
    });
    put(s, boxM(3.1, 0.3, 0.26, M.frame), KR_X, 6.3, -5.3);
    railing(s, V(KR_X - 1.55, 6.5, -5.3), V(KR_X - 1.55, 6.5, 0.9), 0.7);
    bake(s);
  })();
  var krTrolley = new THREE.Group(); G.bf.add(krTrolley);
  (function () {
    var s = still(krTrolley);
    put(s, boxM(3.0, 0.26, 1.5, M.blue), 0, 6.62, 0);
    [-0.5, 0.5].forEach(function (x) { put(s, boxM(0.14, 3.0, 0.14, M.blue), x, 8.2, -0.45); });
    put(s, boxM(1.14, 0.14, 0.14, M.blue), 0, 9.7, -0.45);
    var hop = mesh(new THREE.CylinderGeometry(0.5, 0.14, 0.9, 18), M.white); put(s, hop, 1.0, 7.4, 0.1);      // lime powder
    put(s, cylM(0.5, 0.5, 0.5, M.white, 18), 1.0, 8.1, 0.1);
    pipe(s, V(1.0, 7.0, 0.1), V(0.72, 3.1, 0.1), 0.06, M.steel);
    bake(s);
  })();
  var krHead = new THREE.Group(); krTrolley.add(krHead);                                // moves up and down
  put(krHead, boxM(0.95, 0.75, 0.75, M.yellow), 0, 7.05, 0);
  put(krHead, cylM(0.3, 0.3, 0.5, M.dark, 16), 0, 7.65, 0);
  var krHood = new THREE.Group(); krTrolley.add(krHood);
  put(krHood, cylM(0.5, 1.12, 0.45, M.teal, 28), 0, 0, 0);
  var krPaddle = new THREE.Group(); krHead.add(krPaddle);
  put(krPaddle, cylM(0.1, 0.1, 4.6, M.steel, 14), 0, 4.5, 0);
  put(krPaddle, cylM(0.17, 0.17, 1.5, M.graphite, 14), 0, 2.35, 0);
  [0, 1].forEach(function (k) { var b = boxM(1.02, 0.52, 0.2, M.graphite); b.rotation.y = k * Math.PI / 2; put(krPaddle, b, 0, 1.5, 0); });
  put(krPaddle, boxM(0.34, 0.12, 0.34, M.dark), 0, 6.6, 0);
  var krPowder = mesh(UNIT_CYL, new THREE.MeshBasicMaterial({ color: 0xf6f3ea }), true); G.bf.add(krPowder);
  var krFume = smoke(G.bf, V(KR_X, 2.8, KR_Z + 0.4), { n: 7, life: 2.8, rise: 3.6, spread: 0.7, size: 1.9, opacity: 0.6, windX: 0.4, color: '#cfc8bd' });
  var krSparks = sparks(G.bf, 40, { origin: V(KR_X, 2.5, KR_Z + 0.6), dir: V(0, 1, 0.6), spread: 0.8, speed: 3.6, life: 0.7, size: 0.2 });
  function updateKR(time, t) {
    var there = Math.min(seg(t, 11.2, 11.9), 1 - seg(t, 15.8, 16.4)), down = Math.min(seg(t, 11.9, 12.6), 1 - seg(t, 15.2, 15.8));
    krTrolley.position.set(KR_X, 0, lerp(-4.2, KR_Z, there));
    krHead.position.y = KR_LIFT * (1 - down);
    krHood.position.set(0, 2.75 + 1.5 * (1 - down), 0);
    var on = down > 0.95;
    krPaddle.rotation.y = time * 9 * Math.min(1, down * 1.2) * (down > 0.5 ? 1 : 0);
    krPowder.visible = on && t < 14.8;
    if (krPowder.visible) { between(krPowder, V(KR_X + 0.72, 3.1, KR_Z + 0.1), V(KR_X + 0.62, 2.0, KR_Z + 0.1)); krPowder.scale.x = krPowder.scale.z = 0.07 + 0.02 * flick(time, 61); }
    krFume.level = on ? 1 : 0; krSparks.level = on ? 0.7 : 0;
  }

  /* ---- lime kiln (both routes): two shafts joined in the middle, they burn in turns ---- */
  var LK = still(G.both), LKX = -46.6, LKZ = -20.2;
  (function () {
    var s = still(LK), k;
    [-1.3, 1.3].forEach(function (dx) {
      var x = LKX + dx;
      put(s, cylM(1.02, 1.02, 7.6, M.light, 30), x, 6.0, LKZ);
      put(s, cylM(1.02, 0.35, 1.1, M.light, 30), x, 1.65, LKZ);
      [3.0, 5.0, 7.0, 9.0].forEach(function (y) { put(s, cylM(1.07, 1.07, 0.12, M.dark, 30), x, y, LKZ); });
      put(s, cylM(0.5, 0.95, 0.6, M.teal, 24), x, 10.1, LKZ);
      for (k = 0; k < 4; k++) { var a = Math.PI / 4 + k * Math.PI / 2; put(s, boxM(0.18, 2.4, 0.18, M.frame), x + Math.cos(a) * 1.05, 1.2, LKZ + Math.sin(a) * 1.05); }
      for (k = 0; k < 7; k++) { var b = 0.15 + k * 0.47; pipe(s, V(x + Math.cos(b) * 1.12, 7.9, LKZ + Math.sin(b) * 1.12), V(x + Math.cos(b) * 1.12, 9.3, LKZ + Math.sin(b) * 1.12), 0.045, M.yellow); }   // fuel lances
    });
    put(s, boxM(1.4, 1.1, 1.5, M.brick), LKX, 4.6, LKZ);                                 // the channel between the shafts
    put(s, boxM(5.4, 0.16, 3.2, M.chequer), LKX, 7.6, LKZ); railing(s, V(LKX - 2.6, 7.7, LKZ + 1.55), V(LKX + 2.6, 7.7, LKZ + 1.55), 0.8);
    put(s, boxM(3.6, 0.14, 1.4, M.chequer), LKX, 10.5, LKZ);
    put(s, boxM(2.6, 1.0, 1.0, M.teal), LKX, 11.1, LKZ);
    [-1, 1].forEach(function (d) { beam(s, V(LKX + 3.9, 0.3, LKZ + 0.5 + d * 0.4), V(LKX + 1.0, 11.6, LKZ + 0.5 + d * 0.4), 0.13, M.frame); });      // skip track
    beam(s, V(LKX + 2.6, 0, LKZ + 0.5), V(LKX + 2.6, 5.2, LKZ + 0.5), 0.14, M.frame);
    put(s, boxM(1.5, 1.1, 1.2, M.blue), LKX - 3.0, 0.55, LKZ + 0.6);                      // blowers for combustion and cooling air
    pipe(s, V(LKX - 2.6, 1.1, LKZ + 0.6), V(LKX - 2.0, 2.2, LKZ + 0.6), 0.2, M.blue);
    put(s, boxM(1.9, 2.4, 1.8, M.clad), LKX - 3.2, 2.6, LKZ - 1.8);                       // dust filter and chimney
    put(s, cylM(0.32, 0.4, 12.5, M.light, 16), LKX - 3.4, 6.25, LKZ - 3.3);
    pile(s, LKX + 0.5, LKZ + 3.6, 1.25, 1.35, M.white, 1.25);                             // burnt lime
    bake(s);
  })();
  var lkSkip = boxM(0.7, 0.6, 0.66, M.dark); LK.add(lkSkip);
  var lkSkipLoad = boxM(0.56, 0.16, 0.52, M.lime); LK.add(lkSkipLoad);
  conveyor(LK, V(LKX - 1.3, 0.75, LKZ + 0.4), V(LKX + 0.5, 1.75, LKZ + 3.2), 0.6, M.white, { speed: 0.7, gap: 0.42 });
  var lkFire = [-1.3, 1.3].map(function (dx) {
    [5.9, 6.7].forEach(function (y) { var w = new THREE.Mesh(new THREE.CircleGeometry(0.13, 14), TUYERE); put(LK, w, LKX + dx, y, LKZ + 1.05); });
    return put(LK, sprite('#ff9a40', 2.4, 0.9), LKX + dx, 6.3, LKZ + 1.3);
  });
  var lkGas = smoke(LK, V(LKX - 3.4, 12.8, LKZ - 3.3), { n: 6, life: 6, rise: 6, spread: 1.1, size: 2.6, opacity: 0.35, windX: 1.0, color: '#d5dade' });
  function updateLime(time) {
    var ph = frac(time / 24), f = ph < 0.5 ? 1 : 0;                                       // the shafts swap jobs
    var a = Math.min(1, Math.abs(frac(ph * 2) - (frac(ph * 2) < 0.5 ? 0 : 1)) * 12);
    setGlow(lkFire[0], (f ? a : 0) * (0.75 + 0.25 * flick(time, 71)) + 0.12); setGlow(lkFire[1], (f ? 0 : a) * (0.75 + 0.25 * flick(time, 72)) + 0.12);
    var sp = frac(time / 12), up = sp < 0.45 ? ss(sp / 0.45) : sp < 0.55 ? 1 : 1 - ss((sp - 0.55) / 0.45);
    lkSkip.position.set(lerp(LKX + 3.75, LKX + 1.2, up), lerp(0.75, 11.3, up), LKZ + 0.5); lkSkip.rotation.z = -Math.atan2(11.3, 2.9) + Math.PI / 2;
    lkSkipLoad.visible = sp < 0.5; lkSkipLoad.position.copy(lkSkip.position); lkSkipLoad.position.y += 0.3;
    lkGas.level = 1;
  }

  /* ---- oxygen plant (both routes): air is cooled until it is liquid, a tall column takes the oxygen out ---- */
  var OP = still(G.both), OPZ = -17.6;
  (function () {
    var s = still(OP), i;
    put(s, boxM(2.6, 11.4, 2.6, M.white), 25.4, 5.7, OPZ);                               // cold box with the columns inside
    [-1.31, 1.31].forEach(function (dx) { [-1.31, 1.31].forEach(function (dz) { put(s, boxM(0.14, 11.4, 0.14, M.grey), 25.4 + dx, 5.7, OPZ + dz); }); });
    for (i = 1; i < 6; i++) put(s, boxM(2.72, 0.1, 2.72, M.grey), 25.4, i * 1.95, OPZ);
    for (i = 0; i < 26; i++) put(s, boxM(0.42, 0.045, 0.05, M.yellow), 26.2, 0.6 + i * 0.42, OPZ + 1.42);
    [-0.21, 0.21].forEach(function (dx) { put(s, boxM(0.05, 11.0, 0.05, M.yellow), 26.2 + dx, 5.5, OPZ + 1.42); });
    railing(s, V(24.1, 11.4, OPZ + 1.3), V(26.7, 11.4, OPZ + 1.3), 0.7);
    put(s, boxM(1.8, 6.8, 2.0, M.white), 28.0, 3.4, OPZ - 0.3);                          // main heat exchanger
    [1.7, 3.4, 5.1].forEach(function (y) { put(s, boxM(1.88, 0.09, 2.08, M.grey), 28.0, y, OPZ - 0.3); });
    pipe(s, V(26.7, 7.6, OPZ), V(28.0, 7.6, OPZ), 0.28, M.grey); pipe(s, V(28.0, 7.6, OPZ), V(28.0, 6.8, OPZ), 0.28, M.grey);
    put(s, boxM(4.6, 2.9, 3.0, M.clad), 32.2, 1.45, OPZ - 1.6); put(s, boxM(4.8, 0.16, 3.2, M.grey), 32.2, 2.98, OPZ - 1.6);   // compressor hall
    put(s, boxM(1.7, 2.2, 1.7, M.grey), 36.0, 3.0, OPZ - 1.6); [-0.6, 0.6].forEach(function (dx) { put(s, boxM(0.18, 1.9, 1.5, M.frame), 36.0 + dx, 0.95, OPZ - 1.6); });   // air filter
    for (i = 0; i < 5; i++) put(s, boxM(1.5, 0.08, 0.08, M.dark), 36.0, 2.2 + i * 0.4, OPZ - 0.72);
    pipe(s, V(35.2, 3.2, OPZ - 1.6), V(34.4, 2.4, OPZ - 1.6), 0.4, M.grey);
    [0, 1].forEach(function (k) {                                                        // two adsorbers: they catch water and CO2 before the cold part
      var tk = mesh(new THREE.CapsuleGeometry(0.48, 1.7, 6, 18), M.light); tk.rotation.z = Math.PI / 2; put(s, tk, 29.2, 0.85, OPZ + 1.9 + k * 1.15);
      [-0.7, 0.7].forEach(function (dx) { put(s, boxM(0.2, 0.42, 0.8, M.dark), 29.2 + dx, 0.21, OPZ + 1.9 + k * 1.15); });
    });
    put(s, cylM(1.55, 1.55, 4.0, M.light, 36), 21.8, 2.1, OPZ - 0.2);                    // liquid oxygen tank
    var dome = mesh(new THREE.SphereGeometry(1.55, 36, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.light); dome.scale.y = 0.35; put(s, dome, 21.8, 4.1, OPZ - 0.2);
    [1.2, 3.0].forEach(function (y) { put(s, cylM(1.58, 1.58, 0.08, M.grey, 36), 21.8, y, OPZ - 0.2); });
    pipe(s, V(23.3, 0.6, OPZ), V(24.2, 0.6, OPZ), 0.12, M.grey);
    [0, 1].forEach(function (k) {                                                        // two spheres store oxygen under pressure
      var x = 32.4 + k * 3.3, z = OPZ + 2.6;
      put(s, mesh(new THREE.SphereGeometry(1.35, 32, 20), M.light), x, 2.35, z);
      put(s, cylM(1.38, 1.38, 0.1, M.grey, 36), x, 2.35, z);
      for (var q = 0; q < 6; q++) { var a = q * Math.PI / 3 + 0.3; put(s, boxM(0.12, 2.2, 0.12, M.frame), x + Math.cos(a) * 1.32, 1.1, z + Math.sin(a) * 1.32); }
      sign(OP, 'O2', x, 2.75, z + 1.36, 0.85, '#1f6f8f').rotation.x = -0.28;
    });
    sign(OP, 'O2', 21.8, 2.1, OPZ + 1.38, 1.1, '#1f6f8f');
    pipe(s, V(32.4, 0.9, OPZ + 2.6), V(35.7, 0.9, OPZ + 2.6), 0.13, M.grey);
    // the valve stand near the furnace
    put(s, boxM(1.1, 1.5, 0.9, M.blue), -8.7, 0.75, -6.9); put(s, boxM(0.7, 0.4, 0.06, M.light), -8.7, 1.05, -6.42);
    [18, 12, 6, 0, -6].forEach(function (x) { put(s, boxM(0.16, 0.95, 0.3, M.dark), x, 0.47, -12.7); });
    bake(s);
  })();
  gasPipe(OP, V(31.1, 0.95, OPZ + 2.6), V(23.4, 0.95, -12.7), 0.17, '#e3ecef', '#35a9c9');
  gasPipe(OP, V(23.4, 0.95, -12.7), V(-8.7, 0.95, -12.7), 0.17, '#e3ecef', '#35a9c9');
  gasPipe(OP, V(-8.7, 0.95, -12.7), V(-8.7, 0.95, -7.3), 0.17, '#e3ecef', '#35a9c9');
  var opFog = smoke(OP, V(23.6, 0.7, OPZ + 1.2), { n: 7, life: 4, rise: 1.4, spread: 1.6, size: 1.9, opacity: 0.6, windX: 1.6, color: '#f3f7f9', map: PUFF });

  /* ---- scrap yard (Scrap–EAF route): a shredder, sorted heaps, a crane with a magnet that fills the basket ---- */
  var SY_HEAPS = [[-36.9, 15.2, 1.75], [-33.9, 15.2, 1.6], [-30.9, 15.2, 1.55]], SY_CR = V(-31.5, 0, 11.6), SY_BASKET = V(-27.3, 0, 16.2);
  (function () {
    var s = still(G.scrap), c = new THREE.Color(), i;
    put(s, boxM(9.4, 1.7, 0.25, M.concrete), -33.9, 0.85, 13.1);
    [-38.5, -35.4, -32.4, -29.4].forEach(function (x) { put(s, boxM(0.22, 1.2, 3.6, M.concrete), x, 0.6, 14.9); });
    // the shredder: hammers on a heavy rotor tear cars and white goods into fist-sized pieces
    put(s, boxM(2.1, 0.5, 2.0, M.concrete), -40.4, 0.25, 15.0);
    put(s, boxM(1.7, 1.5, 1.6, M.teal), -40.4, 1.25, 15.0);
    var drum = cylM(0.85, 0.85, 1.6, M.teal, 28); drum.rotation.x = Math.PI / 2; put(s, drum, -40.4, 2.0, 15.0);
    put(s, boxM(0.9, 1.0, 0.9, M.blue), -40.3, 0.8, 13.4);
    put(s, boxM(0.5, 1.4, 0.5, M.teal), -40.4, 3.1, 14.8);
    [[-37.6, 2.95, 14.6]].forEach(function (p) { var md = cylM(0.32, 0.32, 0.9, M.yellow, 18); md.rotation.x = Math.PI / 2; put(s, md, p[0], p[1], p[2]); [-0.5, 0.5].forEach(function (d) { put(s, boxM(0.1, 2.95, 0.1, M.frame), p[0], 1.48, p[2] + d); }); });   // magnet drum
    // the basket stands on a car
    put(s, boxM(2.5, 0.3, 2.0, M.yellow), SY_BASKET.x, 0.5, SY_BASKET.z); [-0.8, 0.8].forEach(function (dx) { var g = new THREE.Group(); put(s, g, SY_BASKET.x + dx, 0, SY_BASKET.z); wheelPair(g, 0, 0.8, 0.25); });
    put(s, cylM(1.02, 0.95, 1.45, M.ladle, 28, true), SY_BASKET.x, 1.4, SY_BASKET.z); put(s, cylM(0.95, 0.95, 0.1, M.dark, 28), SY_BASKET.x, 0.72, SY_BASKET.z);
    var rim = mesh(new THREE.TorusGeometry(1.03, 0.07, 6, 30), M.dark); rim.rotation.x = Math.PI / 2; put(s, rim, SY_BASKET.x, 2.12, SY_BASKET.z);
    bake(s);
    // three heaps: shredded pieces, heavy plates and beams, pressed bales of clean new sheet
    var chips = lumps(G.scrap, 300, UNIT_BOX, std(0xffffff, 0.6, 0.55)), heavy = lumps(G.scrap, 90, UNIT_BOX, std(0xffffff, 0.8, 0.4)), bales = lumps(G.scrap, 30, UNIT_BOX, std(0xffffff, 0.4, 0.75));
    for (i = 0; i < 300; i++) {
      var a = rr(0, 6.3), d = Math.sqrt(rnd()), h = 1.75 * Math.pow(1 - d, 0.9);
      chips.setMatrixAt(i, tmpM.compose(tmpV.set(SY_HEAPS[0][0] + Math.cos(a) * d * 1.3, h * rr(0.7, 1) + 0.08, SY_HEAPS[0][1] + Math.sin(a) * d * 1.6), rndQ(), tmpV2.set(rr(0.12, 0.34), rr(0.05, 0.14), rr(0.1, 0.26))));
      chips.setColorAt(i, c.setHSL(rr(0.03, 0.1), rr(0.05, 0.3), rr(0.3, 0.5)));
    }
    for (i = 0; i < 90; i++) {
      a = rr(0, 6.3); d = Math.sqrt(rnd()); h = 1.5 * Math.pow(1 - d, 0.9);
      heavy.setMatrixAt(i, tmpM.compose(tmpV.set(SY_HEAPS[1][0] + Math.cos(a) * d * 1.0, h * rr(0.7, 1) + 0.12, SY_HEAPS[1][1] + Math.sin(a) * d * 1.4), tmpQ.setFromEuler(new THREE.Euler(rr(-0.4, 0.4), rr(0, 6), rr(-0.35, 0.35))), tmpV2.set(rr(0.5, 1.5), rr(0.05, 0.2), rr(0.14, 0.5))));
      heavy.setColorAt(i, c.setHSL(rr(0.03, 0.06), rr(0.4, 0.6), rr(0.18, 0.32)));
    }
    for (i = 0; i < 30; i++) {
      var lay = i < 16 ? 0 : i < 25 ? 1 : 2, m = i - [0, 16, 25][lay], w = [4, 3, 2][lay];
      bales.setMatrixAt(i, tmpM.compose(tmpV.set(SY_HEAPS[2][0] + (m % w - (w - 1) / 2) * 0.62 + rr(-0.04, 0.04), 0.27 + lay * 0.52, SY_HEAPS[2][1] - 0.2 + (Math.floor(m / w) - (lay === 0 ? 1.5 : 1)) * 0.62), tmpQ.setFromEuler(new THREE.Euler(0, rr(-0.12, 0.12), 0)), tmpV2.set(0.56, 0.5, 0.56)));
      bales.setColorAt(i, c.setHSL(0.58, rr(0.02, 0.08), rr(0.52, 0.72)));
    }
    var inB = lumps(G.scrap, 46, UNIT_BOX, std(0xffffff, 0.7, 0.5));
    for (i = 0; i < 46; i++) {
      a = rr(0, 6.3); d = Math.sqrt(rnd()) * 0.85;
      inB.setMatrixAt(i, tmpM.compose(tmpV.set(SY_BASKET.x + Math.cos(a) * d, rr(1.5, 2.05) + 0.25 * (1 - d), SY_BASKET.z + Math.sin(a) * d), rndQ(), tmpV2.set(rr(0.2, 0.6), rr(0.05, 0.16), rr(0.12, 0.4))));
      inB.setColorAt(i, c.setHSL(rr(0.03, 0.09), rr(0.1, 0.5), rr(0.22, 0.5)));
    }
  })();
  var CARBODY = new THREE.BoxGeometry(0.62, 0.3, 0.44);
  conveyor(G.scrap, V(-42.4, 0.7, 17.6), V(-41.0, 2.6, 15.6), 0.8, std(0x8a4a3a, 0.6, 0.4), { speed: 0.5, geo: CARBODY, gap: 0.9 });
  conveyor(G.scrap, V(-39.7, 1.0, 14.4), V(-37.5, 2.6, 14.6), 0.6, M.iron, { speed: 0.9, gap: 0.3 });
  var syCrane = new THREE.Group(); put(G.scrap, syCrane, SY_CR.x, 0, SY_CR.z);
  put(syCrane, boxM(2.0, 0.4, 2.0, M.concrete), 0, 0.2, 0); put(syCrane, cylM(0.48, 0.6, 1.6, M.dark, 20), 0, 1.2, 0);
  var syTop = new THREE.Group(); put(syCrane, syTop, 0, 1.45, 0);
  put(syTop, cylM(0.5, 0.5, 0.25, M.dark, 20), 0, 0.55, 0);
  put(syTop, boxM(1.7, 0.85, 1.15, M.yellow), -0.35, 1.1, 0); put(syTop, boxM(0.62, 0.75, 0.55, M.white), 0.35, 1.75, 0.35); put(syTop, boxM(0.03, 0.5, 0.45, M.dark), 0.68, 1.8, 0.35);
  var syBoom = beam(syTop, V(0.4, 1.4, -0.2), V(4, 5, -0.2), 0.2, M.yellow), syRope = pipe(G.scrap, V(0, 0, 0), V(0, 1, 0), 0.035, M.dark);
  var syMag = new THREE.Group(); G.scrap.add(syMag); put(syMag, cylM(0.5, 0.55, 0.24, M.dark, 24), 0, 0.12, 0); put(syMag, cylM(0.16, 0.16, 0.2, M.yellow, 12), 0, 0.32, 0);
  var syHeld = lumps(syMag, 14, UNIT_BOX, std(0x6a5a50, 0.7, 0.5)), syDrop = lumps(G.scrap, 14, UNIT_BOX, std(0x6a5a50, 0.7, 0.5)), syInfo = [];
  for (var hi = 0; hi < 14; hi++) syInfo.push({ x: rr(-0.4, 0.4), y: -rr(0.03, 0.34), z: rr(-0.4, 0.4), q: rndQ(), s: V(rr(0.15, 0.6), rr(0.05, 0.14), rr(0.1, 0.35)) });
  syInfo.forEach(function (p, i) { syHeld.setMatrixAt(i, tmpM.compose(tmpV.set(p.x, p.y, p.z), p.q, p.s)); });
  function updateScrap(time) {
    var P = 12, k = Math.floor(time / P), t = time - k * P, hp = SY_HEAPS[((k % 3) + 3) % 3], hn = SY_HEAPS[(((k + 1) % 3) + 3) % 3];
    function polar(x, z) { return [Math.atan2(-(z - SY_CR.z), x - SY_CR.x), Math.hypot(x - SY_CR.x, z - SY_CR.z)]; }
    var A = polar(hp[0], hp[1]), B = polar(SY_BASKET.x, SY_BASKET.z), C = polar(hn[0], hn[1]);
    var f1 = seg(t, 1.8, 5.2), f2 = seg(t, 7.0, 10.6), ang = t < 7 ? lerp(A[0], B[0], f1) : lerp(B[0], C[0], f2), r = t < 7 ? lerp(A[1], B[1], f1) : lerp(B[1], C[1], f2);
    var y = track1([[0, hp[2]], [0.5, hp[2]], [1.8, 4.0], [5.2, 4.0], [5.9, 3.0], [6.6, 3.0], [7.1, 4.0], [10.6, 4.0], [12, hn[2]]], t);
    syTop.rotation.y = ang;
    var L = 6.9, rb = Math.min(r - 0.4, L - 0.2), tipY = 1.4 + Math.sqrt(L * L - rb * rb);
    between(syBoom, V(0.4, 1.4, 0), V(r, tipY, 0)); syBoom.scale.x = 0.2; syBoom.scale.z = 0.34;
    var px = SY_CR.x + Math.cos(ang) * r, pz = SY_CR.z - Math.sin(ang) * r;
    syMag.position.set(px, y, pz);
    between(syRope, V(px, y + 0.4, pz), V(px, tipY + 1.45, pz)); syRope.scale.x = syRope.scale.z = 0.035;
    syHeld.visible = t > 0.4 && t < 6.1;
    syDrop.visible = t >= 6.1 && t < 6.6;
    if (syDrop.visible) { var d = (t - 6.1) * (t - 6.1) * 5; syInfo.forEach(function (p, i) { syDrop.setMatrixAt(i, tmpM.compose(tmpV.set(px + p.x, y + p.y - d, pz + p.z), p.q, p.s)); }); syDrop.instanceMatrix.needsUpdate = true; }
  }

  /* ======================================================================
     Scrap–EAF route: scrap arrives by rail through a radiation gate, a crane feeds a belt, a tunnel warms the scrap with the
     furnace's own off-gas. Heavy pieces go in by bucket. (Real plants usually have one of the two ways of charging.)
     ====================================================================== */
  var SB_Y = 5.75, SB_Z = 0.7, SB_X0 = -41.4, SB_X1 = -16.0, TN_X0 = -30.6, TN_X1 = -18.9, RW_Z = 6.5, SGC_X = -37.2;
  (function () {
    var s = still(G.scrap), i, x;
    // the belt: a steel trough that shakes the scrap forward, on portal legs
    put(s, boxM(TN_X1 - SB_X0, 0.14, 2.0, M.steel), (SB_X0 + TN_X1) / 2, SB_Y - 0.12, SB_Z);
    [-1.02, 1.02].forEach(function (dz) { put(s, boxM(TN_X0 - SB_X0, 0.62, 0.1, M.blue), (SB_X0 + TN_X0) / 2, SB_Y + 0.12, SB_Z + dz); });
    put(s, boxM(0.1, 0.62, 2.1, M.blue), SB_X0, SB_Y + 0.12, SB_Z);
    for (i = 0; i < 8; i++) {
      x = SB_X0 + 0.8 + i * 3.05;
      [-0.85, 0.85].forEach(function (dz) { beam(s, V(x, 0, SB_Z + dz * 1.15), V(x, SB_Y - 0.3, SB_Z + dz), 0.2, M.frame); });
      beam(s, V(x, SB_Y - 0.34, SB_Z - 1.0), V(x, SB_Y - 0.34, SB_Z + 1.0), 0.2, M.frame); beam(s, V(x, 0.3, SB_Z - 0.95), V(x, SB_Y - 0.5, SB_Z + 0.85), 0.08, M.frame);
    }
    put(s, boxM(1.2, 0.7, 0.8, M.yellow), SB_X0 + 2.3, SB_Y - 0.7, SB_Z); put(s, cylM(0.26, 0.26, 0.9, M.dark, 14), SB_X0 + 1.4, SB_Y - 0.7, SB_Z).rotation.z = Math.PI / 2;     // the shaker drive
    railing(s, V(SB_X0, SB_Y - 0.1, SB_Z + 1.5), V(TN_X0 - 0.6, SB_Y - 0.1, SB_Z + 1.5), 0.8); put(s, boxM(TN_X0 - SB_X0 - 0.6, 0.08, 0.5, M.chequer), (SB_X0 + TN_X0) / 2 - 0.3, SB_Y - 0.14, SB_Z + 1.3);
    // the preheating tunnel: brick-lined roof and back wall; the front is left out so the scrap can be seen
    var L = TN_X1 - TN_X0, xm = (TN_X0 + TN_X1) / 2;
    put(s, boxM(L, 2.0, 0.22, M.brick), xm, SB_Y + 0.9, SB_Z - 1.12); put(s, boxM(L, 2.1, 0.12, M.teal), xm, SB_Y + 0.92, SB_Z - 1.3);
    put(s, boxM(L, 0.16, 2.5, M.brick), xm, SB_Y + 1.92, SB_Z); put(s, boxM(L, 0.14, 2.7, M.teal), xm, SB_Y + 2.08, SB_Z);
    put(s, boxM(L, 0.42, 0.14, M.teal), xm, SB_Y + 0.02, SB_Z + 1.1);
    for (i = 0; i <= 5; i++) { x = TN_X0 + 0.08 + i * (L - 0.16) / 5; put(s, boxM(0.16, 2.1, 0.16, M.dark), x, SB_Y + 0.95, SB_Z + 1.14); put(s, boxM(0.18, 0.2, 2.8, M.dark), x, SB_Y + 2.2, SB_Z); }
    for (i = 0; i < 6; i++) { x = TN_X0 + 1.5 + i * 1.95; put(s, cylM(0.13, 0.17, 0.5, M.blue, 12), x, SB_Y + 2.45, SB_Z + 0.3); pipe(s, V(x, SB_Y + 2.7, SB_Z + 0.3), V(x, SB_Y + 2.95, SB_Z - 0.4), 0.06, M.blue); }      // air nozzles: they burn the CO
    pipe(s, V(TN_X0 + 1.0, SB_Y + 2.95, SB_Z - 0.4), V(TN_X1 - 0.4, SB_Y + 2.95, SB_Z - 0.4), 0.14, M.blue);
    // the gate at the cold end keeps outside air out
    put(s, boxM(1.0, 2.6, 2.9, M.teal), TN_X0 - 0.45, SB_Y + 1.5, SB_Z).scale.y = 0.62; put(s, boxM(0.8, 0.7, 0.9, M.blue), TN_X0 - 0.45, SB_Y + 2.75, SB_Z + 0.6);
    // hot gas leaves at the cold end, burns out in a chamber and joins the boiler
    put(s, boxM(2.3, 5.4, 2.3, M.brick), TN_X0 + 0.4, 5.0, -4.6); [2.4, 5.0, 7.6].forEach(function (y) { put(s, boxM(2.42, 0.14, 2.42, M.dark), TN_X0 + 0.4, y, -4.6); });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { beam(s, V(TN_X0 + 0.4 + c[0], 0, -4.6 + c[1]), V(TN_X0 + 0.4 + c[0], 2.4, -4.6 + c[1]), 0.22, M.frame); });
    // rails for the feeding crane, the radiation gate over the track
    [2.6, -1.5].forEach(function (z) { beam(s, V(SGC_X - 5.2, 0.05, z), V(SGC_X + 5.2, 0.05, z), 0.12, M.steel); });
    [-1.7, 1.7].forEach(function (dz) {
      put(s, boxM(0.9, 3.7, 0.5, M.yellow), -44.6, 1.85, RW_Z + dz); put(s, boxM(0.96, 1.6, 0.36, M.white), -44.6, 1.8, RW_Z + dz * 0.94);
      [0.7, 1.7, 2.7].forEach(function (y) { put(s, boxM(0.98, 0.14, 0.52, M.dark), -44.6, y, RW_Z + dz); });
    });
    put(s, boxM(0.7, 0.3, 4.0, M.yellow), -44.6, 3.8, RW_Z);
    put(s, boxM(1.5, 1.7, 1.2, M.light), -46.8, 0.85, RW_Z + 2.4); put(s, boxM(1.6, 0.1, 1.3, M.dark), -46.8, 1.75, RW_Z + 2.4); put(s, boxM(0.9, 0.6, 0.05, M.dark), -46.8, 1.1, RW_Z + 3.02);
    bake(s);
  })();
  sign(G.scrap, ['γ', ''], -44.6, 4.55, RW_Z + 1.9, 0.9, '#8a5a00');
  rails(G.scrap, V(-52, 0, RW_Z), V(-33.4, 0, RW_Z));
  var gateLamp = sprite('#ffc040', 1.5, 0.9); put(G.scrap, gateLamp, -44.1, 3.5, RW_Z + 2.1);
  gasPipe(G.scrap, V(TN_X0 + 0.4, SB_Y + 2.1, SB_Z - 0.6), V(TN_X0 + 0.4, 9.0, -2.6), 0.55, '#2b7d90', '#9a5426', 'eaf');
  gasPipe(G.scrap, V(TN_X0 + 0.4, 9.0, -2.6), V(TN_X0 + 0.4, 7.7, -4.0), 0.55, '#2b7d90', '#9a5426', 'eaf');
  gasPipe(G.scrap, V(TN_X0 + 1.5, 6.6, -5.0), V(-24.6, 9.6, -9.6), 0.5, '#2b7d90', '#9a5426', 'eaf'); gasPipe(G.scrap, V(-24.6, 9.6, -9.6), V(-20.7, 11.6, -11.2), 0.5, '#2b7d90', '#9a5426', 'eaf');
  put(G.scrap, mesh(new THREE.SphereGeometry(0.52, 16, 12), M.teal), -24.6, 9.6, -9.6); put(G.scrap, mesh(new THREE.SphereGeometry(0.57, 16, 12), M.teal), TN_X0 + 0.4, 9.0, -2.6); beam(G.scrap, V(-24.6, 0, -9.6), V(-24.6, 9.2, -9.6), 0.24, M.frame);
  var tnGlow = [0, 1, 2, 3, 4].map(function (i) { return put(G.scrap, sprite(i < 2 ? '#ff6a2a' : '#ff9a4a', 3.0 + i * 0.45, 0.16 + i * 0.11), TN_X0 + 1.4 + i * 2.2, SB_Y + 1.15, SB_Z + 0.3); });
  var tnGas = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function () { var g = sprite('#ffb070', 1.0, 0.5); G.scrap.add(g); return g; });
  // the connecting car: the last piece of the belt, drawn back while the furnace tilts
  var ccar = new THREE.Group(); G.scrap.add(ccar);
  put(ccar, boxM(3.0, 0.16, 1.7, M.steel), 0, SB_Y - 0.06, SB_Z); [-0.88, 0.88].forEach(function (dz) { put(ccar, boxM(3.0, 0.5, 0.1, M.copper), 0, SB_Y + 0.16, SB_Z + dz); });
  put(ccar, boxM(1.5, 0.35, 1.5, M.yellow), -0.5, SB_Y - 0.45, SB_Z);
  var eafPort = new THREE.Group(); eafTilt.add(eafPort);                                // the opening in the furnace wall
  put(eafPort, boxM(0.3, 1.25, 1.9, M.copper), -2.32, 2.05, SB_Z); put(eafPort, boxM(0.34, 0.85, 1.5, std(0x2a130a, 0.9, 0, { emissive: 0xff6a20, emissiveIntensity: 0.8 })), -2.36, 2.05, SB_Z);
  // scrap on the belt
  var SBN = 230, sbL = SB_X1 - SB_X0, sbScrap = lumps(G.scrap, SBN, UNIT_BOX, std(0xffffff, 0.7, 0.5)), sbInfo = [];
  (function () { var c = new THREE.Color(); for (var i = 0; i < SBN; i++) { sbInfo.push({ u: rnd(), z: rr(-0.78, 0.78), y: rr(0.02, 0.42), q: rndQ(), s: V(rr(0.25, 0.85), rr(0.05, 0.2), rr(0.12, 0.42)) }); sbScrap.setColorAt(i, c.setHSL(rr(0.03, 0.09), rr(0.1, 0.45), rr(0.22, 0.5))); } })();
  var sbDrop = lumps(G.scrap, 8, UNIT_BOX, std(0x5c4a40, 0.7, 0.5));
  // the feeding crane: a gantry with a magnet between the wagon and the belt
  var sgc = new THREE.Group(); put(G.scrap, sgc, SGC_X, 0, 0);
  [[-1.5, 8.6], [1.5, 8.6], [-1.5, -1.5], [1.5, -1.5]].forEach(function (c) { beam(sgc, V(c[0], 0.3, c[1]), V(c[0] * 0.5, 9.8, c[1]), 0.24, M.yellow); });
  [8.6, -1.5].forEach(function (z) { put(sgc, boxM(3.8, 0.45, 0.6, M.yellow), 0, 0.4, z); beam(sgc, V(-0.9, 5.6, z), V(0.9, 5.6, z), 0.18, M.yellow); });
  [-0.55, 0.55].forEach(function (dx) { put(sgc, boxM(0.3, 0.6, 11.8, M.yellow), dx, 10.1, 3.55); });
  var sgTr = boxM(1.6, 0.5, 1.4, M.dark); sgc.add(sgTr); var sgRope = mesh(UNIT_CYL, M.dark); sgc.add(sgRope);
  var sgMag = new THREE.Group(); sgc.add(sgMag); put(sgMag, cylM(0.72, 0.78, 0.3, M.dark, 26), 0, 0.15, 0); put(sgMag, cylM(0.2, 0.2, 0.3, M.yellow, 12), 0, 0.42, 0);
  var sgHeld = lumps(sgMag, 22, UNIT_BOX, std(0x6a5648, 0.7, 0.5)), sgDrop = lumps(sgc, 22, UNIT_BOX, std(0x6a5648, 0.7, 0.5)), sgInfo = [];
  for (var sgi = 0; sgi < 22; sgi++) { sgInfo.push({ x: rr(-0.6, 0.6), y: -rr(0.03, 0.5), z: rr(-0.6, 0.6), q: rndQ(), s: V(rr(0.2, 0.8), rr(0.05, 0.16), rr(0.1, 0.4)) }); sgHeld.setMatrixAt(sgi, tmpM.compose(tmpV.set(sgInfo[sgi].x, sgInfo[sgi].y, sgInfo[sgi].z), sgInfo[sgi].q, sgInfo[sgi].s)); }
  // two scrap wagons
  var wagons = [0, 1].map(function (k) {
    var g = new THREE.Group(); G.scrap.add(g);
    put(g, boxM(5.4, 0.3, 1.7, M.dark), 0, 0.72, 0);
    [-0.92, 0.92].forEach(function (z) { put(g, boxM(5.3, 1.15, 0.1, M.rust), 0, 1.4, z); for (var i = 0; i < 6; i++) put(g, boxM(0.12, 1.2, 0.08, M.dark), -2.4 + i * 0.96, 1.4, z * 1.08); });
    [-2.6, 2.6].forEach(function (x) { put(g, boxM(0.1, 1.15, 1.84, M.rust), x, 1.4, 0); });
    [-1.9, -1.2, 1.2, 1.9].forEach(function (x) { [-0.62, 0.62].forEach(function (z) { var wh = cylM(0.3, 0.3, 0.14, M.steel, 14); wh.rotation.x = Math.PI / 2; put(g, wh, x, 0.32, z); }); });
    var load = new THREE.Group(); put(g, load, 0, 0.9, 0);
    var sl = lumps(load, 80, UNIT_BOX, std(0xffffff, 0.72, 0.5)), c = new THREE.Color();
    for (var i = 0; i < 80; i++) { sl.setMatrixAt(i, tmpM.compose(tmpV.set(rr(-2.35, 2.35), rr(0.5, 1.3), rr(-0.7, 0.7)), rndQ(), tmpV2.set(rr(0.3, 0.95), rr(0.06, 0.2), rr(0.14, 0.5)))); sl.setColorAt(i, c.setHSL(rr(0.03, 0.08), rr(0.15, 0.5), rr(0.2, 0.46))); }
    return { g: g, load: load, k: k };
  });
  var SF0 = 10.4, SF1 = 24.6;                                                          // the belt feeds while the arcs burn
  function updateScrapFeed(time, t, n, arcLv) {
    var run = clamp01((t - SF0) / (SF1 - SF0)), s = (n + run) * 9.0 / sbL, on = t >= SF0 && t < SF1, shake = on ? Math.sin(time * 34) * 0.03 : 0;
    var back = 1.15 * track1([[27.0, 0], [28.2, 1], [34.4, 1], [35.6, 0]], t);
    ccar.position.x = TN_X1 + 1.45 - back + shake;
    for (var i = 0; i < SBN; i++) {
      var p = sbInfo[i], x = SB_X0 + frac(p.u + s) * sbL, load = Math.min(1, (x - SB_X0 - 1.0) / 4.5), end = SB_X1 - 0.1 - back;
      var vis = load > p.y * 1.2 && x < end;
      sbScrap.setMatrixAt(i, tmpM.compose(tmpV.set(x + shake, SB_Y + p.y * Math.max(0.2, load), SB_Z + p.z), p.q, vis ? p.s : tmpV2.set(0.0001, 0.0001, 0.0001)));
    }
    sbScrap.instanceMatrix.needsUpdate = true;
    sbDrop.visible = on;
    if (on) { for (i = 0; i < 8; i++) { var f = frac(time / 0.8 + i / 8); sbDrop.setMatrixAt(i, tmpM.compose(tmpV.set(SB_X1 + 0.2 + f * 1.1, SB_Y + 0.1 - f * f * 0.9, SB_Z - 0.6 + (i % 4) * 0.4), tmpQ.setFromAxisAngle(XAX, f * 4 + i), tmpV2.set(0.5, 0.12, 0.3))); } sbDrop.instanceMatrix.needsUpdate = true; }
    tnGlow.forEach(function (g, i) { setGlow(g, 0.25 + 0.75 * arcLv * (0.75 + 0.25 * flick(time, 60 + i))); });
    tnGas.forEach(function (g, i) { var f = frac(time * 0.16 + i / 10); g.position.set(lerp(TN_X1 + 0.4, TN_X0 + 0.4, f), SB_Y + 1.2 + 0.2 * Math.sin(time * 2 + i * 2.1), SB_Z + 0.5 * Math.sin(i * 1.9)); setGlow(g, arcLv * Math.sin(Math.PI * f) * (1.05 - 0.6 * f)); });
    // the train: two wagons pass the gate, the crane empties the first one, the train leaves again
    var tx = track1([[0, 0], [33.2, 0], [36.0, -20]], t); if (t >= 36) tx = track1([[36, -20], [39.6, 0]], t);
    wagons.forEach(function (w) { w.g.position.set(-37.2 - w.k * 5.9 + tx, 0, RW_Z); w.load.position.y = 0.9 - (w.k === 0 && t < 36 ? 0.62 * clamp01(t / 32) : 0); });
    var passing = t >= 36.4 && t < 39.6; gateLamp.material.color.set(passing ? '#ffb020' : '#48d068'); setGlow(gateLamp, passing ? 0.5 + 0.5 * Math.sin(time * 12) : 0.7);
    // the magnet
    var P = 8, c = t % P, idle = t >= 32, full = SB_Y + 0.75, wy = 2.3 - 0.5 * clamp01(t / 32);
    var z = idle ? RW_Z : track1([[1.6, RW_Z], [3.6, SB_Z], [5.2, SB_Z], [7.0, RW_Z]], c), y = idle ? 8.2 : track1([[0, wy + 0.4], [0.5, wy], [0.8, wy], [2.0, 8.2], [3.4, 8.2], [4.2, full + 0.6], [4.7, full + 0.6], [5.4, 8.2], [7.0, 8.2], [8, wy + 0.4]], c);
    sgTr.position.set(0, 10.6, z); sgMag.position.set(0, y, z); between(sgRope, V(0, y + 0.5, z), V(0, 10.4, z)); sgRope.scale.x = sgRope.scale.z = 0.06;
    sgHeld.visible = !idle && c > 0.7 && c < 4.4; var dt = c - 4.4; sgDrop.visible = !idle && dt >= 0 && dt < 0.45;
    if (sgDrop.visible) { sgInfo.forEach(function (p, i) { sgDrop.setMatrixAt(i, tmpM.compose(tmpV.set(p.x, y + p.y - dt * dt * 5, z + p.z), p.q, p.s)); }); sgDrop.instanceMatrix.needsUpdate = true; }
  }

  /* ---- the gas loop of the DRI route: used gas from the top of the shaft is washed and pressed, freed of CO2 or reformed with natural
     gas, heated and blown back in. Hydrogen from the electrolysers can take the place of natural gas. ---- */
  var RG_X = -35.5, RG_Z = 4.7, HT_X = -30.9, CP_X = -28.6, SR = V(-26.3, 0, 4.5);
  (function () {
    var s = still(G.dri), i;
    // the reformer, cut open: rows of tubes with catalyst, heated from outside by burners
    put(s, boxM(4.2, 0.35, 3.0, M.concrete), RG_X, 0.18, RG_Z);
    put(s, boxM(4.0, 2.9, 0.16, M.brick), RG_X, 1.8, RG_Z - 1.35);
    [-2.0, 2.0].forEach(function (dx) { put(s, boxM(0.18, 2.9, 2.8, M.teal), RG_X + dx, 1.8, RG_Z); });
    put(s, boxM(4.2, 0.18, 2.9, M.teal), RG_X, 3.32, RG_Z);
    put(s, boxM(4.0, 0.4, 0.12, M.teal), RG_X, 0.5, RG_Z + 1.4);
    [-0.75, 0.55].forEach(function (dz) {
      for (i = 0; i < 9; i++) { var tb = cylM(0.115, 0.115, 2.75, TUBE, 12); put(s, tb, RG_X - 1.55 + i * 0.39, 1.85, RG_Z + dz); }
      pipe(s, V(RG_X - 1.8, 3.62, RG_Z + dz), V(RG_X + 1.8, 3.62, RG_Z + dz), 0.13, M.light);
      for (i = 0; i < 9; i++) pipe(s, V(RG_X - 1.55 + i * 0.39, 3.2, RG_Z + dz), V(RG_X - 1.55 + i * 0.39, 3.6, RG_Z + dz), 0.04, M.light);
    });
    put(s, cylM(0.34, 0.42, 9.5, M.light, 18), RG_X - 2.6, 4.75, RG_Z - 1.6); pipe(s, V(RG_X - 2.6, 2.6, RG_Z - 1.6), V(RG_X - 1.9, 2.6, RG_Z - 0.9), 0.3, M.light);
    stackBands(s, RG_X - 2.6, RG_Z - 1.6, 9.5, 0.35);
    // the CO2 absorber: a slim column in which a liquid takes the CO2 out of the gas
    put(s, cylM(0.46, 0.46, 7.6, M.white, 22), -32.75, 4.3, 3.3); put(s, mesh(new THREE.SphereGeometry(0.46, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.white), -32.75, 8.1, 3.3); put(s, cylM(0.5, 0.56, 0.6, M.dark, 18), -32.75, 0.3, 3.3);
    [2.2, 4.2, 6.2].forEach(function (y) { put(s, cylM(0.5, 0.5, 0.1, M.grey, 22), -32.75, y, 3.3); });
    // the gas heater, cut open: a coil over burners
    put(s, boxM(2.3, 0.3, 2.6, M.concrete), HT_X, 0.15, RG_Z); put(s, boxM(2.2, 3.3, 0.16, M.brick), HT_X, 1.95, RG_Z - 1.15); [-1.08, 1.08].forEach(function (dx) { put(s, boxM(0.14, 3.3, 2.4, M.blue), HT_X + dx, 1.95, RG_Z); });
    put(s, boxM(2.3, 0.16, 2.5, M.blue), HT_X, 3.66, RG_Z); put(s, boxM(2.2, 0.4, 0.12, M.blue), HT_X, 0.5, RG_Z + 1.2);
    for (i = 0; i < 7; i++) { pipe(s, V(HT_X - 0.85, 1.35 + i * 0.32, RG_Z + 0.1), V(HT_X + 0.85, 1.35 + i * 0.32, RG_Z + 0.1), 0.1, TUBE); if (i < 6) pipe(s, V(HT_X + (i % 2 ? -0.85 : 0.85), 1.35 + i * 0.32, RG_Z + 0.1), V(HT_X + (i % 2 ? -0.85 : 0.85), 1.67 + i * 0.32, RG_Z + 0.1), 0.1, TUBE); }
    put(s, cylM(0.26, 0.32, 4.0, M.light, 16), HT_X + 0.6, 5.7, RG_Z - 0.7);
    // two compressors under a light roof
    [-0.9, 0.9].forEach(function (dz) {
      var z = RG_Z + 0.1 + dz; put(s, boxM(1.9, 0.3, 1.0, M.concrete), CP_X, 0.15, z);
      var c1 = cylM(0.5, 0.5, 0.75, M.teal, 24); c1.rotation.z = Math.PI / 2; put(s, c1, CP_X - 0.45, 0.95, z); var c2 = cylM(0.36, 0.36, 0.85, M.blue, 20); c2.rotation.z = Math.PI / 2; put(s, c2, CP_X + 0.45, 0.85, z);
      put(s, cylM(0.16, 0.16, 0.8, M.grey, 12), CP_X - 0.45, 1.7, z);
    });
    [-1.0, 1.0].forEach(function (dx) { put(s, boxM(0.12, 2.6, 0.12, M.frame), CP_X + dx, 1.3, RG_Z - 1.2); put(s, boxM(0.12, 2.6, 0.12, M.frame), CP_X + dx, 1.3, RG_Z + 1.5); }); put(s, boxM(2.3, 0.1, 1.5, M.grey), CP_X, 2.65, RG_Z - 0.6);
    // the scrubber: water washes dust and steam out of the used gas and cools it
    put(s, cylM(0.78, 0.78, 6.2, M.light, 26), SR.x, 5.6, SR.z); put(s, cylM(0.78, 0.3, 1.0, M.light, 26), SR.x, 2.0, SR.z); put(s, cylM(0.3, 0.78, 0.8, M.light, 26), SR.x, 9.1, SR.z);
    [3.4, 5.6, 7.8].forEach(function (y) { put(s, cylM(0.83, 0.83, 0.1, M.dark, 26), SR.x, y, SR.z); });
    for (i = 0; i < 4; i++) { var a = Math.PI / 4 + i * Math.PI / 2; beam(s, V(SR.x + Math.cos(a) * 0.95, 0, SR.z + Math.sin(a) * 0.95), V(SR.x + Math.cos(a) * 0.75, 3.0, SR.z + Math.sin(a) * 0.75), 0.13, M.frame); }
    pipe(s, V(SR.x + 0.7, 7.0, SR.z + 0.5), V(SR.x + 1.1, 7.0, SR.z + 0.6), 0.08, M.blue); pipe(s, V(SR.x + 1.1, 7.0, SR.z + 0.6), V(SR.x + 1.1, 0.5, SR.z + 0.6), 0.08, M.blue);
    put(s, boxM(1.7, 0.5, 1.5, M.concrete), SR.x, 0.25, SR.z); put(s, boxM(1.5, 0.05, 1.3, WATER), SR.x, 0.52, SR.z);
    bake(s);
  })();
  // pipes: used gas (grey-blue) down, washed gas along the ground, hot reducing gas (orange) up to the shaft
  gasPipe(G.dri, V(-21.1, 20.4, -1.7), V(-25.4, 17.4, 2.4), 0.34, '#cfd4d8', '#5b7f9c'); put(G.dri, mesh(new THREE.SphereGeometry(0.36, 14, 10), M.grey), -25.4, 17.4, 2.4);
  gasPipe(G.dri, V(-25.4, 17.4, 2.4), V(SR.x, 9.4, SR.z), 0.34, '#cfd4d8', '#5b7f9c');
  gasPipe(G.dri, V(SR.x - 0.7, 3.3, SR.z), V(CP_X + 0.6, 2.2, RG_Z - 0.8), 0.24, '#d9dcde', '#4f9ab8');
  gasPipe(G.dri, V(CP_X - 0.45, 2.1, RG_Z - 0.8), V(HT_X + 1.0, 1.5, RG_Z + 0.1), 0.2, '#d9dcde', '#4f9ab8');
  gasPipe(G.dri, V(CP_X - 0.45, 2.1, RG_Z - 0.8), V(-32.75, 2.4, 3.3), 0.18, '#d9dcde', '#4f9ab8');
  gasPipe(G.dri, V(-32.75, 8.2, 3.3), V(-34.2, 4.0, RG_Z - 0.75), 0.16, '#d9dcde', '#4f9ab8');
  gasPipe(G.dri, V(RG_X + 1.8, 3.62, RG_Z - 0.75), V(HT_X - 0.4, 4.4, 2.3), 0.22, '#d9dcde', '#e0703a');
  gasPipe(G.dri, V(HT_X, 3.7, RG_Z - 0.4), V(HT_X - 0.4, 4.4, 2.3), 0.22, '#d9dcde', '#e0703a');
  gasPipe(G.dri, V(HT_X - 0.4, 4.4, 2.3), V(-25.6, 5.0, 2.2), 0.28, '#d9dcde', '#e0703a');
  gasPipe(G.dri, V(-25.6, 5.0, 2.2), V(-23.9, 7.4, -1.2), 0.28, '#d9dcde', '#e0703a'); put(G.dri, mesh(new THREE.SphereGeometry(0.3, 14, 10), M.light), -25.6, 5.0, 2.2);
  var rgFlames = [];
  for (var fi = 0; fi < 12; fi++) {
    var fl0 = new THREE.Mesh(new THREE.ConeGeometry(0.13, 1.1, 10, 1, true), glowMat(0.6, 1.0, 2.6, 0.6)); put(G.dri, fl0, fi < 8 ? RG_X - 1.36 + fi * 0.39 : HT_X - 0.75 + (fi - 8) * 0.5, 1.15, RG_Z + (fi < 8 ? -0.1 : 0.4)); rgFlames.push(fl0);
  }
  var rgGlow = sprite('#ff7a3a', 4.0, 0.45); put(G.dri, rgGlow, RG_X, 1.7, RG_Z + 0.9); var htGlow = sprite('#ff7a3a', 2.6, 0.4); put(G.dri, htGlow, HT_X, 1.7, RG_Z + 0.9);
  var rgSmoke = smoke(G.dri, V(RG_X - 2.6, 9.8, RG_Z - 1.6), { n: 5, life: 6, rise: 5, spread: 1.0, size: 2.2, opacity: 0.28, windX: 1.0, color: '#d5dade' });
  var srSteam = smoke(G.dri, V(SR.x + 0.9, 0.8, SR.z + 0.6), { n: 5, life: 3, rise: 2, spread: 0.6, size: 1.2, opacity: 0.4, windX: 0.5, color: '#f3f7f9' });

  /* ---- the hydrogen plant: electricity splits water in stacks of thin cells. Hydrogen is dried, pressed and stored; oxygen goes to the arc furnace. ---- */
  var HP_X = -33.4, HP_Z = 14.4;
  (function () {
    var s = still(G.dri), i, k;
    put(s, boxM(9.6, 0.25, 4.6, M.concrete), HP_X, 0.13, HP_Z);
    put(s, boxM(9.6, 2.7, 0.12, M.clad), HP_X, 1.6, HP_Z - 2.2); [-4.75, 4.75].forEach(function (dx) { put(s, boxM(0.12, 2.7, 4.4, M.clad), HP_X + dx, 1.6, HP_Z); });
    put(s, boxM(9.8, 0.14, 1.9, M.grey), HP_X, 3.0, HP_Z - 1.4);
    for (i = 0; i < 6; i++) [-0.95, 0.95].forEach(function (dz) {
      var x = HP_X - 3.8 + i * 1.52;
      put(s, boxM(1.0, 0.86, 0.8, CELLS), x, 1.05, HP_Z + dz); [-0.56, 0.56].forEach(function (e) { put(s, boxM(0.12, 1.04, 0.96, M.blue), x + e, 1.05, HP_Z + dz); });
      [[-0.42, -0.4], [0.42, -0.4], [-0.42, 0.4], [0.42, 0.4]].forEach(function (b) { pipe(s, V(x - 0.62, 1.05 + b[0], HP_Z + dz + b[1]), V(x + 0.62, 1.05 + b[0], HP_Z + dz + b[1]), 0.03, M.steel); });
      put(s, boxM(1.15, 0.36, 0.6, M.dark), x, 0.42, HP_Z + dz);
      pipe(s, V(x + 0.3, 1.5, HP_Z + dz), V(x + 0.3, 2.35, HP_Z + dz), 0.05, M.white); pipe(s, V(x - 0.3, 1.5, HP_Z + dz), V(x - 0.3, 2.1, HP_Z + dz), 0.05, M.copper);
    });
    [-0.95, 0.95].forEach(function (dz) { pipe(s, V(HP_X - 4.2, 2.35, HP_Z + dz), V(HP_X + 5.4, 2.35, HP_Z + dz), 0.09, M.white); pipe(s, V(HP_X - 4.6, 2.1, HP_Z + dz), V(HP_X + 4.4, 2.1, HP_Z + dz), 0.07, M.copper); });
    // rectifiers: alternating current becomes direct current. A tank of clean water.
    [0, 1].forEach(function (q) { var x = HP_X - 6.0, z = HP_Z - 1.2 + q * 2.1; put(s, boxM(1.4, 1.5, 1.2, M.teal), x, 0.95, z); for (i = 0; i < 5; i++) put(s, boxM(0.07, 1.1, 0.4, M.grey), x - 0.5 + i * 0.25, 0.95, z + 0.75); [-0.35, 0.35].forEach(function (dx) { put(s, cylM(0.05, 0.1, 0.6, M.ceramic, 10), x + dx, 1.95, z); }); });
    put(s, cylM(0.9, 0.9, 2.3, M.light, 28), HP_X - 8.0, 1.15, HP_Z + 0.4); put(s, cylM(0.94, 0.94, 0.1, M.blue, 28), HP_X - 8.0, 2.3, HP_Z + 0.4);
    // separators and dryer, then the compressor
    [0, 1, 2].forEach(function (q) { var z = HP_Z - 1.5 + q * 1.35; put(s, cylM(0.36, 0.36, 2.3, M.white, 18), HP_X + 5.75, 1.55, z); put(s, mesh(new THREE.SphereGeometry(0.36, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.white), HP_X + 5.75, 2.7, z); put(s, cylM(0.24, 0.3, 0.4, M.dark, 12), HP_X + 5.75, 0.2, z); });
    // hydrogen under pressure
    for (k = 0; k < 3; k++) for (i = 0; i < (k < 2 ? 2 : 1); i++) {
      var tk = mesh(new THREE.CapsuleGeometry(0.62, 3.2, 8, 22), M.white); tk.rotation.z = Math.PI / 2; put(s, tk, HP_X + 9.2, 0.95 + (k === 2 ? 1.1 : 0) + 0, HP_Z - 1.6 + (k < 2 ? k * 1.4 + (i ? 0 : 0) : 0.7) + (k < 2 ? i * 0 : 0));
    }
    [-1.3, 1.3].forEach(function (dx) { put(s, boxM(0.3, 0.5, 3.0, M.dark), HP_X + 9.2 + dx, 0.25, HP_Z - 0.9); });
    bake(s);
  })();
  sign(G.dri, 'H2', HP_X + 9.2, 2.1, HP_Z - 0.2, 0.8, '#1d7a4f'); sign(G.dri, 'H2', HP_X + 5.75, 1.9, HP_Z + 1.6, 0.52, '#1d7a4f');
  gasPipe(G.dri, V(HP_X + 6.2, 1.2, HP_Z - 1.0), V(HP_X + 7.3, 1.2, HP_Z - 1.0), 0.13, '#eef5f1', '#2f9e6b');
  gasPipe(G.dri, V(HP_X + 9.2, 0.9, HP_Z - 2.2), V(HP_X + 9.2, 0.9, 9.4), 0.16, '#eef5f1', '#2f9e6b'); gasPipe(G.dri, V(HP_X + 9.2, 0.9, 9.4), V(HT_X, 0.9, 9.4), 0.16, '#eef5f1', '#2f9e6b'); gasPipe(G.dri, V(HT_X, 0.9, 9.4), V(HT_X, 0.9, RG_Z + 1.25), 0.16, '#eef5f1', '#2f9e6b');
  var rgVent = smoke(G.dri, V(HP_X - 4.6, 2.6, HP_Z + 0.95), { n: 5, life: 3.4, rise: 2.6, spread: 0.6, size: 1.3, opacity: 0.4, windX: 0.5, color: '#f3f7f9' });
  var cellGlow = [0, 1, 2, 3, 4, 5].map(function (i) { return put(G.dri, sprite('#7fe0c0', 1.7, 0.35), HP_X - 3.8 + i * 1.52, 1.1, HP_Z + 1.45); });
  // wind turbines on the horizon: the hydrogen is only as clean as its electricity
  var mills = [[-64, -52, 13.5, 0], [-47.5, -50, 15, 1.1], [-34, -54, 14, 2.3]].map(function (w) {
    var g = new THREE.Group(); put(G.dri, g, w[0], 0, w[1]); put(g, cylM(0.16, 0.36, w[2], M.white, 14), 0, w[2] / 2, 0); put(g, boxM(0.5, 0.5, 1.3, M.white), 0, w[2], 0.2);
    var hub = new THREE.Group(); put(g, hub, 0, w[2], 1.2); put(hub, mesh(new THREE.SphereGeometry(0.32, 14, 10), M.white), 0, 0, 0);
    [0, 1, 2].forEach(function (i) { var b = mesh(new THREE.ConeGeometry(0.32, 5.4, 6), M.white); b.scale.z = 0.25; var h = new THREE.Group(); h.rotation.z = i * Math.PI * 2 / 3; put(h, b, 0, 2.8, 0); hub.add(h); });
    return { hub: hub, p: w[3] };
  });
  function updateGas(time) {
    rgFlames.forEach(function (f, i) { f.scale.y = 0.75 + 0.5 * flick(time * 1.4, i); f.position.y = 0.62 + 0.55 * f.scale.y; });
    setGlow(rgGlow, 0.8 + 0.2 * flick(time, 81)); setGlow(htGlow, 0.8 + 0.2 * flick(time, 82)); rgSmoke.level = 1; rgVent.level = 1; srSteam.level = 1;
    cellGlow.forEach(function (g, i) { setGlow(g, 0.6 + 0.4 * Math.sin(time * 1.6 + i)); });
    mills.forEach(function (m) { m.hub.rotation.z = -time * 0.9 + m.p; });
  }

  /* ---- reheating furnace and hot strip mill (after continuous casting). The line runs from right to left. ---- */
  var ML_Z = 19.6, ML_Y = 1.3, ML_W = 1.5, RH_FX = 38.7, RF_ZF = 16.8, R1X = 32.4, FX = [26.6, 24.9, 23.2, 21.5, 19.8], COIL_X = 11.3, COILS = [[8.7, 16.6], [10.35, 16.6], [12.0, 16.6]];
  (function () {
    var s = still(G.cc), i;
    // the furnace: slabs walk through it on beams, burners in the roof
    var w = 5.8, zb = RF_ZF - 5.7, d = RF_ZF - zb;
    put(s, boxM(w, 0.8, d, M.concrete), RH_FX, 0.4, (RF_ZF + zb) / 2);
    [-1, 1].forEach(function (k) { put(s, boxM(0.35, 1.9, d, M.shell), RH_FX + k * (w / 2 - 0.17), 1.75, (RF_ZF + zb) / 2); });
    put(s, boxM(w, 0.55, d, M.shell), RH_FX, 2.3, (RF_ZF + zb) / 2);
    put(s, boxM(w - 0.5, 0.18, 0.18, M.brick), RH_FX, 1.95, RF_ZF + 0.02);
    for (i = 0; i < 5; i++) put(s, boxM(0.16, 2.7, 0.14, M.frame), RH_FX - w / 2 - 0.05, 1.35, zb + 0.4 + i * 1.22);
    for (i = 0; i < 5; i++) put(s, boxM(0.16, 2.7, 0.14, M.frame), RH_FX + w / 2 + 0.05, 1.35, zb + 0.4 + i * 1.22);
    [zb + 1.4, zb + 2.9, zb + 4.4].forEach(function (z) {
      pipe(s, V(RH_FX - 2.5, 3.0, z), V(RH_FX + 2.5, 3.0, z), 0.08, M.yellow);
      [-1.8, -0.6, 0.6, 1.8].forEach(function (dx) { put(s, cylM(0.17, 0.2, 0.42, M.dark, 12), RH_FX + dx, 2.78, z); });
    });
    pipe(s, V(RH_FX + 1.6, 2.5, zb + 0.3), V(RH_FX + 1.6, 4.0, zb - 0.6), 0.36, M.grey); put(s, boxM(1.7, 1.3, 1.0, M.grey), RH_FX + 1.6, 4.4, zb - 0.6);     // air preheater
    put(s, cylM(0.34, 0.42, 5.2, M.light, 18), RH_FX + 1.6, 5.85, zb - 0.9);
    put(s, boxM(4.9, 0.14, 2.6, M.frame), RH_FX, 0.9, zb - 1.2); put(s, boxM(4.4, 0.42, 1.7, COLD), RH_FX, 1.2, zb - 1.3);                      // a cold slab waits to go in
    // one roll stand: housings with a window, two thin work rolls between two thick backup rolls
    function standAt(x, big, gap) {
      [-1.0, 1.0].forEach(function (dz) {
        [-0.5, 0.5].forEach(function (dx) { put(s, boxM(0.24 * big, 3.0, 0.34, M.teal), x + dx * big, 1.5, ML_Z + dz); });
        put(s, boxM(1.26 * big, 0.34, 0.36, M.teal), x, 3.0, ML_Z + dz); put(s, boxM(1.5 * big, 0.24, 0.5, M.dark), x, 0.12, ML_Z + dz);
      });
      put(s, boxM(0.9 * big, 0.26, 1.8, M.dark), x, 3.24, ML_Z); put(s, cylM(0.22, 0.22, 0.3, M.yellow, 14), x, 3.5, ML_Z + 0.9); put(s, cylM(0.22, 0.22, 0.3, M.yellow, 14), x, 3.5, ML_Z - 0.9);
      [-1, 1].forEach(function (k) {
        [[0.2, 0.2, M.steel], [0.74, 0.35, M.grey]].forEach(function (r) {
          var ro = cylM(r[1], r[1], 1.6, r[2], 26); ro.rotation.x = Math.PI / 2; put(s, ro, x, ML_Y + k * (r[0] + gap), ML_Z);
          var nk = cylM(r[1] * 0.55, r[1] * 0.55, 2.5, M.steel, 16); nk.rotation.x = Math.PI / 2; put(s, nk, x, ML_Y + k * (r[0] + gap), ML_Z);
          put(s, boxM(0.62 * big, r[1] * 1.7, 0.2, M.dark), x, ML_Y + k * (r[0] + gap), ML_Z + 1.02);
        });
      });
    }
    standAt(R1X, 1.15, 0.1); FX.forEach(function (x) { standAt(x, 0.95, 0.03); });
    // water after the mill
    for (i = 0; i < 6; i++) {
      var hx = 18.1 - i * 0.92;
      [-0.95, 0.95].forEach(function (dz) { put(s, boxM(0.1, 2.75, 0.1, M.blue), hx, 1.38, ML_Z + dz); });
      pipe(s, V(hx, 2.72, ML_Z - 1.0), V(hx, 2.72, ML_Z + 1.0), 0.13, M.blue);
    }
    pipe(s, V(18.4, 2.95, ML_Z - 0.95), V(13.2, 2.95, ML_Z - 0.95), 0.16, M.blue);
    // the coiler
    put(s, boxM(0.9, 1.5, 0.2, M.frame), 12.35, 0.95, ML_Z + 0.95); put(s, boxM(0.9, 1.5, 0.2, M.frame), 12.35, 0.95, ML_Z - 0.95);
    [ML_Y + 0.24, ML_Y - 0.24].forEach(function (y) { var ro = cylM(0.2, 0.2, 1.8, M.steel, 20); ro.rotation.x = Math.PI / 2; put(s, ro, 12.35, y, ML_Z); });
    put(s, boxM(2.0, 0.18, 1.6, M.dark), COIL_X - 0.2, 0.1, ML_Z); put(s, boxM(0.7, 1.5, 0.6, M.teal), COIL_X, 0.75, ML_Z - 1.25);
    // side beams of the roller table, and its rolls
    [-0.95, 0.95].forEach(function (dz) { beam(s, V(RH_FX + 2.9, 0.72, ML_Z + dz), V(33.4, 0.72, ML_Z + dz), 0.2, M.frame); beam(s, V(31.4, 0.72, ML_Z + dz), V(27.4, 0.72, ML_Z + dz), 0.2, M.frame); beam(s, V(19.1, 0.72, ML_Z + dz), V(13.0, 0.72, ML_Z + dz), 0.2, M.frame); });
    for (var x = RH_FX + 2.7; x > 13; x -= 0.62) {
      if (Math.abs(x - R1X) < 1.0 || (x < 27.5 && x > 19)) continue;
      var tr = cylM(0.13, 0.13, 1.75, M.steel, 14); tr.rotation.x = Math.PI / 2; put(s, tr, x, ML_Y - 0.32, ML_Z);
    }
    for (x = 1; x < 9; x++) { if (x % 2) put(s, boxM(0.16, 0.66, 0.16, M.dark), 13 + (x - 1) * 0.85, 0.33, ML_Z + 0.95); }
    [28.2, 30.4, 34.6, 36.8, 39, 41.2].forEach(function (lx) { put(s, boxM(0.16, 0.66, 0.16, M.dark), lx, 0.33, ML_Z + 0.95); });
    bake(s);
  })();
  var rfDoor = new THREE.Mesh(new THREE.PlaneGeometry(5.0, 1.05), hot(2.0, 0xff8a34)); put(G.cc, rfDoor, RH_FX, 1.36, RF_ZF - 0.35);
  [0, 1, 2, 3].forEach(function (i) { var w = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.3), TUYERE); w.rotation.y = -Math.PI / 2; put(G.cc, w, RH_FX - 2.92, 1.55, RF_ZF - 4.7 + i * 1.22); });
  var rfGlow = sprite('#ff9a4a', 7.0, 0.4); put(G.cc, rfGlow, RH_FX, 1.5, RF_ZF + 0.5);
  var STRIP_GEO = new THREE.BoxGeometry(1, 1, ML_W);
  function stripMat(r, g, b, i) { var m = new THREE.MeshStandardMaterial({ color: 0x1c0800, roughness: 0.7, emissiveIntensity: i }); m.emissive.setRGB(r, g, b); return m; }
  // where the steel is: right end, left end, thickness, colour. Thinner after every stand, darker after every spray.
  var ZONES = [[RH_FX + 3, R1X, 0.4, 1.0, 0.36, 0.08, 1.9], [R1X, FX[0], 0.22, 1.0, 0.33, 0.07, 1.75], [FX[0], FX[1], 0.16, 1.0, 0.3, 0.06, 1.65], [FX[1], FX[2], 0.12, 1.0, 0.28, 0.055, 1.55], [FX[2], FX[3], 0.095, 1.0, 0.26, 0.05, 1.5],
    [FX[3], FX[4], 0.075, 0.95, 0.23, 0.04, 1.45], [FX[4], 17.6, 0.06, 0.9, 0.2, 0.035, 1.35], [17.6, 15.8, 0.06, 0.75, 0.14, 0.025, 1.1], [15.8, 14.0, 0.06, 0.6, 0.09, 0.015, 0.85], [14.0, 12.2, 0.06, 0.48, 0.06, 0.01, 0.65]].map(function (z) {
    var m = mesh(STRIP_GEO, stripMat(z[3], z[4], z[5], z[6])); m.scale.y = z[2]; m.position.set(0, ML_Y, ML_Z); G.cc.add(m); return { r: z[0], l: z[1], m: m };
  });
  var COILTEX = tex(makeCanvas(128, 128, function (g, w, h) { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(0,0,0,.32)'; g.lineWidth = 1.4; for (var r = 14; r < 64; r += 3.4) { g.beginPath(); g.arc(64, 64, r, 0, 7); g.stroke(); } g.fillStyle = '#1c1c1c'; g.beginPath(); g.arc(64, 64, 15, 0, 7); g.fill(); }));
  COILTEX.wrapS = COILTEX.wrapT = THREE.ClampToEdgeWrapping;
  function makeCoil(col, em) {
    var g = new THREE.Group(), side = std(col, 0.55, 0.5), face = std(col, 0.55, 0.4, { map: COILTEX });
    [side, face].forEach(function (m) { m.emissive = new THREE.Color(em || 0); m.emissiveIntensity = 0; }); if (em) face.emissiveMap = COILTEX;
    var c = cylM(1, 1, 1.4, side, 40, true); c.rotation.x = Math.PI / 2; g.add(c);
    [-1, 1].forEach(function (k) { var f = mesh(new THREE.CircleGeometry(1, 40), face); f.position.z = k * 0.7; if (k < 0) f.rotation.y = Math.PI; g.add(f); });
    g.userData.mats = [side, face]; return g;
  }
  COILS.forEach(function (p) { var c = makeCoil(0x5c6066); c.scale.set(0.72, 0.72, 1); put(G.cc, c, p[0], 0.72, p[1]); });
  var coil = makeCoil(0x5c6066, 0xb81c04); G.cc.add(coil);
  var WATER_SHEET = new THREE.MeshBasicMaterial({ color: 0xbfe4f2, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide });
  var sheets = []; for (var wi = 0; wi < 6; wi++) { var ws = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.3), WATER_SHEET); ws.rotation.y = Math.PI / 2; put(G.cc, ws, 18.1 - wi * 0.92, 2.0, ML_Z); sheets.push(ws); }
  var millSteam = [17.3, 15.5, 13.9].map(function (x) { return smoke(G.cc, V(x, 1.6, ML_Z + 0.2), { n: 6, life: 2.6, rise: 2.8, spread: 0.7, size: 1.5, opacity: 0.55, windX: 0.3, color: '#f2f5f7' }); });
  var scaleSteam = smoke(G.cc, V(R1X + 1.5, 1.6, ML_Z), { n: 6, life: 2.0, rise: 2.4, spread: 0.8, size: 1.5, opacity: 0.6, windX: 0.3, color: '#f2f5f7' });
  var millSparks = sparks(G.cc, 60, { origin: V(R1X, ML_Y, ML_Z + 0.6), dir: V(-0.8, 0.7, 0.6), spread: 0.8, speed: 4.2, life: 0.6, size: 0.2 });
  var millGlow = sprite('#ff8a40', 5.0, 0.4); G.cc.add(millGlow);
  function updateMill(time) {
    var P = 20, t = time - Math.floor(time / P) * P, out = seg(t, 0, 1.7);
    setGlow(rfGlow, 0.45 + 0.4 * (t < 2.4 ? 1 : 0) + 0.12 * flick(time, 91));
    var head = track1([[1.7, RH_FX - 2.2], [3.2, R1X], [6.6, FX[0]], [8.2, FX[4]], [9.8, 12.2]], t), tail = track1([[1.7, RH_FX + 2.2], [3.2, 37.0], [6.8, R1X], [14.6, FX[0]], [15.8, FX[4]], [17.0, 12.2]], t);
    ZONES.forEach(function (z, i) {
      var a = Math.max(z.l, head), b = Math.min(z.r, tail), on = b - a > 0.03;
      z.m.visible = on; if (!on) return;
      z.m.scale.x = b - a; z.m.position.x = (a + b) / 2;
      z.m.position.z = i === 0 ? lerp(RF_ZF - 2.0, ML_Z, out) : ML_Z;
    });
    var cooling = head < 18.2 && tail > 13;
    sheets.forEach(function (s, i) { var x = 18.1 - i * 0.92; s.visible = head < x + 0.6 && tail > x - 0.6; s.scale.x = 0.94 + 0.06 * flick(time, i); });
    millSteam.forEach(function (e) { e.level = cooling ? 1 : 0; });
    var inR = head < R1X + 0.1 && tail > R1X; millSparks.level = inR ? 0.8 : 0; scaleSteam.level = head < 35 && tail > R1X + 0.4 ? 1 : 0;
    millGlow.position.set((head + tail) / 2, 1.8, ML_Z + 0.6); setGlow(millGlow, t < 17 ? 0.8 : 0);
    // the coil grows, cools and goes to the store beside the line
    var wind = seg(t, 9.8, 17.0), hot0 = t >= 9.8 ? 1 - 0.55 * seg(t, 17, 20) : 0.45 * (1 - seg(t, 0, 7)), to = t < 9.8;
    coil.visible = t >= 9.8 || t < 8.4;
    var r = to ? 0.72 : 0.26 + 0.46 * Math.sqrt(wind);
    coil.scale.set(r, r, 1);
    var cx = to ? lerp(9.2, COILS[0][0], seg(t, 2.5, 5)) : lerp(COIL_X, 9.2, seg(t, 17.3, 20)), cz = to ? lerp(ML_Z, COILS[0][1], seg(t, 2.5, 6)) : ML_Z;
    coil.position.set(cx, to || t > 17.3 ? Math.max(r, lerp(ML_Y - 0.45, r, seg(t, 17.3, 18.2))) : ML_Y - 0.45, cz);
    if (to) coil.position.y = r;
    coil.rotation.z = to ? 0 : (Math.min(t, 17.2) - 17.2) * 5;
    coil.userData.mats.forEach(function (m) { m.emissiveIntensity = 1.5 * hot0; m.color.setHex(0x5c6066).multiplyScalar(1 - 0.8 * Math.min(1, hot0 * 1.4)); });
  }

  /* ---- forging press (after ingot casting): two flat dies squeeze a hot block, a manipulator holds and turns it ---- */
  var FP_X = 24.4, FP_Z = 15.6, FP_DIE = 1.45;
  (function () {
    var s = still(G.ingot);
    put(s, boxM(3.8, 0.55, 3.0, M.dark), FP_X, 0.28, FP_Z);
    put(s, boxM(1.2, FP_DIE - 0.55, 1.9, M.steel), FP_X, 0.55 + (FP_DIE - 0.55) / 2, FP_Z);
    [[-1.45, -1.15], [1.45, -1.15], [-1.45, 1.15], [1.45, 1.15]].forEach(function (c) { put(s, cylM(0.19, 0.19, 5.6, M.steel, 18), FP_X + c[0], 3.2, FP_Z + c[1]); [0.75, 5.0, 6.35].forEach(function (y) { put(s, cylM(0.29, 0.29, 0.26, M.dark, 6), FP_X + c[0], y, FP_Z + c[1]); }); });
    put(s, boxM(3.7, 1.0, 3.1, M.blue), FP_X, 5.7, FP_Z);
    put(s, cylM(0.62, 0.62, 0.95, M.blue, 28), FP_X, 6.65, FP_Z); put(s, cylM(0.7, 0.7, 0.14, M.dark, 28), FP_X, 7.15, FP_Z);
    pipe(s, V(FP_X, 7.2, FP_Z), V(FP_X, 7.6, FP_Z), 0.13, M.grey); pipe(s, V(FP_X, 7.6, FP_Z), V(FP_X - 2.6, 7.6, FP_Z - 1.2), 0.13, M.grey); pipe(s, V(FP_X - 2.6, 7.6, FP_Z - 1.2), V(FP_X - 2.6, 2.6, FP_Z - 1.2), 0.13, M.grey);
    [0, 1].forEach(function (k) { put(s, cylM(0.36, 0.36, 2.4, M.grey, 18), FP_X - 2.6 - k * 0.85, 1.3, FP_Z - 1.2); });                    // oil pressure store
    [-0.75, 0.75].forEach(function (dz) { beam(s, V(FP_X + 1.9, 0.09, FP_Z + dz), V(52, 0.09, FP_Z + dz), 0.16, M.steel); });
    // a finished shaft cools on stands
    var pr = [[0, 0], [0.26, 0], [0.26, 0.9], [0.4, 0.95], [0.4, 2.0], [0.62, 2.05], [0.62, 3.5], [0.4, 3.55], [0.4, 4.6], [0.26, 4.65], [0.26, 5.4], [0, 5.4]];
    var sh = lathe(pr, COLD, 30); sh.rotation.z = -Math.PI / 2; put(s, sh, 13.6, 1.0, 17.2);
    [14.9, 17.9].forEach(function (x) { put(s, boxM(0.35, 0.6, 1.1, M.rust), x, 0.3, 17.2); });
    bake(s);
  })();
  var fpHead = new THREE.Group(); G.ingot.add(fpHead);
  put(fpHead, boxM(3.5, 0.62, 2.9, M.blue), FP_X, 1.0, FP_Z); put(fpHead, boxM(1.2, 0.7, 1.9, M.steel), FP_X, 0.35, FP_Z); put(fpHead, cylM(0.42, 0.42, 1.7, M.steel, 22), FP_X, 2.1, FP_Z);
  var FORGE_HOT = new THREE.MeshStandardMaterial({ color: 0x2a0f05, emissive: 0xff6a1c, emissiveIntensity: 1.5, roughness: 0.8, flatShading: true });
  var fpMan = new THREE.Group(); G.ingot.add(fpMan);
  put(fpMan, boxM(3.4, 0.9, 1.7, M.yellow), 3.4, 1.05, 0); put(fpMan, boxM(1.7, 1.7, 1.3, M.yellow), 4.4, 2.3, 0); put(fpMan, boxM(0.9, 0.8, 0.55, M.white), 2.5, 1.9, 0.62); put(fpMan, boxM(0.03, 0.5, 0.45, M.dark), 2.04, 1.95, 0.62); put(fpMan, boxM(0.5, 0.45, 0.03, M.dark), 2.45, 1.98, 0.9);
  [2.3, 4.5].forEach(function (x) { wheelPair(fpMan, x, 0.75, 0.34); });
  var fpBar = new THREE.Group(); fpMan.add(fpBar);                                       // turns with the tongs
  put(fpBar, cylM(0.3, 0.3, 3.1, M.steel, 18), 2.0, 0, 0).rotation.z = Math.PI / 2;
  [-1, 1].forEach(function (k) { put(fpBar, boxM(1.0, 0.2, 0.5, M.dark), 0.15, k * 0.42, 0); });
  put(fpBar, cylM(0.32, 0.32, 0.9, FORGE_HOT, 10), -0.15, 0, 0).rotation.z = Math.PI / 2;
  var fpBlock = mesh(new THREE.CylinderGeometry(1, 1, 1, 8), FORGE_HOT); fpBlock.rotation.set(0, 0, Math.PI / 2); fpBar.add(fpBlock);
  var fpGlow = sprite('#ff8a3a', 6.0, 0.32); G.ingot.add(fpGlow);
  var fpSparks = sparks(G.ingot, 70, { origin: V(FP_X, FP_DIE + 0.6, FP_Z + 0.7), dir: V(0, 0.4, 1), spread: 1.0, speed: 4.5, life: 0.7, size: 0.22 });
  function updateForge(time, t) {
    var work = clamp01((t - 5) / 27), n = Math.min(19, Math.floor((t - 5) / 1.35)), ph = frac((t - 5) / 1.35), on = t >= 5 && t < 32;
    var rad = lerp(0.95, 0.66, work), len = 3.1 * 0.95 * 0.95 / (rad * rad);                 // the volume stays the same: thinner means longer
    // turned by an eighth between two blows, moved one bite further after every four
    var bite = t >= 5 ? Math.floor(n / 4) % 6 : 0, turnN = Math.max(0, Math.min(n, 19)), turn = (turnN + (on ? seg(ph, 0.55, 0.9) : 0)) * Math.PI / 4;
    var reach = lerp(0.5, len - 0.4, (bite < 4 ? bite : 6 - bite) / 3);
    var bitePrev = on && n >= 4 ? Math.floor((n - 4) / 4) % 6 : 0, rp = lerp(0.5, len - 0.4, (bitePrev < 4 ? bitePrev : 6 - bitePrev) / 3);
    if (on && n % 4 === 0 && n >= 4) reach = lerp(rp, reach, seg(ph, 0, 0.25));
    var manX = FP_X + reach + 0.6;                                                         // front of the tongs
    if (t < 5) manX = lerp(56, FP_X + 1.1, seg(t, 0.5, 4.8)); else if (t >= 32) manX = lerp(FP_X + reach + 0.6, 56, seg(t, 32.6, 37));
    fpMan.position.set(manX, 0, FP_Z);
    fpBar.position.y = FP_DIE + rad; fpBar.rotation.x = turn;
    fpBlock.scale.set(rad * 1.04, len, rad * 1.04); fpBlock.position.x = -0.55 - len / 2 + 0.15;
    // the press: down on the block, up again to let it turn
    var hit = on ? Math.sin(clamp01(ph / 0.55) * Math.PI) : 0;
    fpHead.position.y = FP_DIE + rad * 2 + 0.5 - hit * 0.53;
    FORGE_HOT.emissiveIntensity = lerp(1.7, 0.95, clamp01((t - 3) / 30));
    setGlow(fpGlow, t < 37 ? 0.8 - 0.35 * work : 0); fpGlow.position.set(fpMan.position.x - 0.6 - len / 2, FP_DIE + rad, FP_Z + 0.8);
    fpSparks.level = on && ph > 0.22 && ph < 0.62 ? 0.8 : 0; fpSparks.origin.y = FP_DIE + rad;
  }
  seed = seedKept;
  bake(G.far); bake(stoves);                             // also the halls in the haze and the stoves: nothing moves there

  // lights from the hot things
  var lightFurnace = new THREE.PointLight(0xff8a3a, 0, 24, 2); world.add(lightFurnace);
  var lightLF = new THREE.PointLight(0xbfd6ff, 0, 12, 2); world.add(lightLF);
  var lightCast = new THREE.PointLight(0xff8040, 1.6, 20, 2); world.add(lightCast);
  var lightCut = new THREE.PointLight(0xffb060, 0, 9, 2); world.add(lightCut);

  /* ======================================================================
     what happens when (one heat every CYCLE seconds)
     ====================================================================== */
  var LIFT_Y = 11.6;                      // ladles travel at this height
  // the ladle car: under the converter's taphole (0), at the ladle furnace (1), where the crane picks the ladle up (1.5)
  function carAt(t, out) { var p = track1([[0, 1], [3.6, 1], [4.7, 1.5], [6.4, 1.5], [11.2, 0], [33.5, 0], [36.5, 1]], t); return out.set(lerp(TAP_X, LF_X, p), 0.63, lerp(0, LF_Z, p)); }
  function turretAngle(n, t) { return Math.PI * (n + seg(t, 18.2, 22.2)); }
  function armPos(k, ang, out) { var a = ang + k * Math.PI; return out.set(TUR.x + Math.cos(a) * ARM, ARM_Y, TUR.z - Math.sin(a) * ARM); }
  // from the ladle furnace to the vacuum degasser and out again (4.8 s to 14.6 s): crane, degasser car, lift, car, crane
  var DEGAS = [[4.8, PICK_X, 0.63, PICK_Z], [5.7, PICK_X, LIFT_Y, PICK_Z], [6.9, RH_X, LIFT_Y, RH_ZF], [7.7, RH_X, 0.63, RH_ZF], [7.8, RH_X, 0.63, RH_ZF],
               [8.8, RH_X, 0.63, RH_ZB], [9.4, RH_X, 0.63 + RH_LIFT, RH_ZB], [13.0, RH_X, 0.63 + RH_LIFT, RH_ZB], [13.5, RH_X, 0.63, RH_ZB],
               [14.5, RH_X, 0.63, RH_ZF], [14.6, RH_X, 0.63, RH_ZF]];
  // where steel ladle j is at time t of cycle n; returns {hooked, casting, fill}
  var LS = { hooked: false, casting: false, teeming: false, fill: 0 };
  function ladleState(j, n, t, out) {
    LS.hooked = false; LS.casting = false; LS.teeming = false;
    if (cast === 'ingot') {
      if (j === 1) { LS.hide = true; return out.set(0, -50, 0); }
      LS.hide = false;
      if (t < 4.8) { carAt(t, out); LS.fill = 0.95; }
      else if (t < 14.6) { track(DEGAS, t, out); LS.hooked = t < 7.8; LS.fill = 0.95; }
      else if (t < 29.5) {
        track([[14.6, RH_X, 0.63, RH_ZF], [15.4, RH_X, LIFT_Y, RH_ZF], [17.0, TEEM_X, LIFT_Y, INGOT_Z], [TEEM_T0, TEEM_X, 5.0, INGOT_Z],
               [TEEM_T1, TEEM_X, 5.0, INGOT_Z], [26.5, TEEM_X, LIFT_Y, INGOT_Z], [28.7, TAP_X, LIFT_Y, 0], [29.5, TAP_X, 0.63, 0]], t, out);
        LS.hooked = true; LS.teeming = t >= TEEM_T0 && t < TEEM_T1;
        LS.fill = t < TEEM_T0 ? 0.95 : t < TEEM_T1 ? lerp(0.95, 0.06, (t - TEEM_T0) / (TEEM_T1 - TEEM_T0)) : 0.06;
      } else { carAt(t, out); LS.fill = t < 30 ? 0.06 : t < 33 ? lerp(0.06, 0.95, (t - 30) / 3) : 0.95; }
      return out;
    }
    LS.hide = false;
    var phaseA = (n % 2) === j;
    if (phaseA) {
      if (t < 22.8) { armPos(j, turretAngle(n, t), out); LS.casting = t < 18.2; LS.fill = t < 18.2 ? lerp(0.5, 0.04, t / 18.2) : 0.04; }
      else if (t < 29.2) {
        track([[22.8, LOAD.x, ARM_Y, LOAD.z], [23.6, LOAD.x, LIFT_Y, LOAD.z], [28.2, TAP_X, LIFT_Y, 0], [29.2, TAP_X, 0.63, 0]], t, out);
        LS.hooked = true; LS.fill = 0.04;
      } else { carAt(t, out); LS.fill = t < 30 ? 0.04 : t < 33 ? lerp(0.04, 0.96, (t - 30) / 3) : 0.96; }
    } else {
      if (t < 4.8) { carAt(t, out); LS.fill = 0.96; }
      else if (t < 14.6) { track(DEGAS, t, out); LS.hooked = t < 7.8; LS.fill = 0.96; }
      else if (t < 18) {
        track([[14.6, RH_X, 0.63, RH_ZF], [15.4, RH_X, LIFT_Y, RH_ZF], [17.3, LOAD.x, LIFT_Y, LOAD.z], [17.9, LOAD.x, ARM_Y, LOAD.z]], t, out);
        LS.hooked = true; LS.fill = 0.96;
      } else { armPos(j, turretAngle(n, t), out); LS.casting = t >= 22.2; LS.fill = t < 22.2 ? 0.96 : lerp(0.96, 0.5, (t - 22.2) / 17.8); }
    }
    return out;
  }
  // the ladle crane: where it is when it isn't carrying a ladle
  function craneIdle(t, out) {
    var HOOK = 0.63 + 1.75, HI = 6.5;
    if (t < 4.8) return out.set(PICK_X, HOOK, PICK_Z);
    // while the ladle is under vacuum the hook waits to the left, out of the way
    if (t < 14.6) return track([[7.8, RH_X, HOOK, RH_ZF], [8.5, RH_X, 9.5, RH_ZF], [9.3, PICK_X, 12.4, PICK_Z], [13.2, PICK_X, 12.4, PICK_Z], [13.9, RH_X, 9.5, RH_ZF], [14.6, RH_X, HOOK, RH_ZF]], t, out);
    if (cast === 'ingot') return track([[29.5, TAP_X, HOOK, 0], [30.2, TAP_X, HI, 0], [31.7, PICK_X, HI, PICK_Z], [39, PICK_X, HI, PICK_Z], [40, PICK_X, HOOK, PICK_Z]], t, out);
    if (t >= 18 && t < 22.8) return track([[18, LOAD.x, ARM_Y + 1.75, LOAD.z], [18.5, LOAD.x, 13.0, LOAD.z], [22.3, LOAD.x, 13.0, LOAD.z], [22.8, LOAD.x, ARM_Y + 1.75, LOAD.z]], t, out);
    return track([[29.2, TAP_X, HOOK, 0], [30, TAP_X, HI, 0], [31.4, PICK_X, HI, PICK_Z], [39, PICK_X, HI, PICK_Z], [40, PICK_X, HOOK, PICK_Z]], t, out);
  }

  var ladlePos = [V(0, 0, 0), V(0, 0, 0)], hmPos = V(0, 0, 0), aV = V(0, 0, 0), bV = V(0, 0, 0);
  function placeSlab(i, x0, x1) {
    x1 = Math.min(x1, 62);
    if (i >= slabs.length || x1 <= x0 + 0.05) return i;
    var piece = slabs[i];
    piece.visible = true;
    piece.position.set((x0 + x1) / 2, RUN_Y, 0); piece.scale.x = x1 - x0;
    var cool = clamp01(((x0 + x1) / 2 - ARC_END) / 34);
    piece.material.emissive.setRGB(lerp(0.85, 0.3, cool), lerp(0.27, 0.04, cool), lerp(0.06, 0.01, cool));
    piece.material.emissiveIntensity = lerp(1.6, 0.9, cool);
    return i + 1;
  }
  function shown(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
  function update(time) {
    var n = Math.floor(time / CYCLE), t = time - n * CYCLE;
    var bfRoute = route === 'bof', cc = cast === 'cc';

    conveyors.forEach(function (c) { if (shown(c.lumps)) updateConveyor(c, time); });
    skips.forEach(function (s, i) {
      var ph = frac(time / 10 + i * 0.5), up = ph < 0.4 ? ss(ph / 0.4) : ph < 0.5 ? 1 : ph < 0.9 ? 1 - ss((ph - 0.5) / 0.4) : 0;
      s.position.copy(SKIP_A).lerp(SKIP_B, 0.04 + up * 0.92); s.position.z += s.userData.z; s.position.y += 0.4;
      s.rotation.set(0, 0, Math.atan2(SKIP_B.y - SKIP_A.y, SKIP_B.x - SKIP_A.x) + (ph >= 0.4 && ph < 0.5 ? Math.sin((ph - 0.4) / 0.1 * Math.PI) * 0.9 : 0));
    });
    flywheels.forEach(function (w) { w.rotation.z = -time * 3.2; });
    screenDeck.position.y = 1.55 + Math.sin(time * 38) * 0.025;
    pan.rotation.y = -time * 1.1;
    for (var i = 0; i < 44; i++) {
      var p = pelletInfo[i], a = 0.35 + frac(p.s + time * 0.22) * 2.4;
      tmpV.set(Math.cos(a) * p.r, p.y, Math.sin(a) * p.r);
      tmpQ.setFromAxisAngle(ZAX, time * 4 + i);
      tmpM.compose(tmpV, tmpQ, ONE); pellets.setMatrixAt(i, tmpM);
    }
    pellets.instanceMatrix.needsUpdate = true;

    if (bfRoute) {
      // sinter strand
      RAWMIX.offset.x = -frac(time * 0.05);
      for (var s = 0; s < 16; s++) {
        var sx = SX0 + frac(s / 16 + time * 0.4 / SL) * SL;
        tmpM.compose(tmpV.set(sx, SY, SZ + 0.97), tmpQ.identity(), tmpV2.set(0.05, 0.37, 0.02)); seams.setMatrixAt(s, tmpM);
      }
      seams.instanceMatrix.needsUpdate = true;
      for (var c = 0; c < 6; c++) {
        var f = frac(time / 1.6 + c / 6);
        tmpM.compose(tmpV.set(SX1 + 0.3 + f * 0.5, SY - f * f * 1.6, SZ + (c % 3 - 1) * 0.4), tmpQ.setFromAxisAngle(XAX, f * 4 + c), tmpV2.set(1.6, 1.6, 1.6));
        chunks.setMatrixAt(c, tmpM);
      }
      chunks.instanceMatrix.needsUpdate = true;
      setGlow(hoodGlow, 0.75 + 0.25 * flick(time, 1));
      tuyereGlows.forEach(function (g, k) { setGlow(g, 0.6 + 0.4 * flick(time, k)); });
      // tapping the blast furnace into the torpedo car
      var tb = frac((t + 5) / CYCLE) * CYCLE, tapping = tb < 7.4;                          // starts 5 s before the heat begins
      runner.visible = tb < 8; setGlow(runnerGlow, tapping ? 0.8 + 0.2 * flick(time, 3) : 0);
      setStream(tapStream, aV.set(-22, 3.35, 5.9), bV.set(-22, 2.75, 6.9), tapping);
      // torpedo: to the pit, pours into the hot metal ladle, comes back
      var tx = track1([[2.6, -22], [5.2, -17.0], [9.0, -17.0], [12.6, -22]], t);
      torpedo.position.set(tx, 0, 6.9);
      var tilt = track1([[5.2, 0], [5.9, 1.95], [8.2, 1.95], [8.9, 0]], t);
      torBody.rotation.x = -tilt;
      torMouth.visible = t < 8.2 || t > 35.3;
      var torPouring = t >= 5.9 && t < 8.2;
      torBody.updateMatrixWorld(true);
      aV.set(0, 1.25, 0); torBody.localToWorld(aV);
      // hot metal ladle: filled in the pit, set on the stand for desulphurisation, then poured into the tilted converter
      track([[8.3, KR_X, -1.55, 4.4], [9.1, KR_X, 1.5, 4.4], [10.0, KR_X, 1.5, KR_Z], [10.3, KR_X, KR_STAND, KR_Z], [17.2, KR_X, KR_STAND, KR_Z], [18.4, KR_X, 8.8, KR_Z], [18.8, KR_X, 8.8, 0],
             [21.3, KR_X, 8.8, 0], [22.2, KR_X, 8.8, 4.4], [23.6, KR_X, -1.55, 4.4]], t, hmPos);
      hml.g.position.copy(hmPos);
      var hmTilt = track1([[18.7, 0], [19.2, 1.25], [20.8, 1.25], [21.3, 0]], t);
      hml.g.rotation.z = -hmTilt;
      setFill(hml, t < 5.9 ? 0.05 : t < 8.2 ? lerp(0.05, 0.85, (t - 5.9) / 2.3) : t < 19.1 ? 0.85 : t < 20.8 ? lerp(0.85, 0.05, (t - 19.1) / 1.7) : 0.05);
      setStream(torStream, aV, bV.set(aV.x, hmPos.y + (0.3 + 1.82 * hml.fill) * 0.9, 5.0), torPouring);
      // the crane lets go of the ladle while the paddle works, and waits above
      var hook = hmPos.y + 1.75 * 0.9 + track1([[10.4, 0], [11.6, 9.0], [15.9, 9.0], [17.1, 0]], t);
      setCrane(chargeCrane, hmPos.x, hmPos.z, hook, 1.32 * 0.9 + 0.12);
      updateKR(time, t);
      // the converter: charge, blow, tap
      var vt = track1([[15.6, 0], [17.0, 0.95], [21.0, 0.95], [22.0, 0], [28.8, 0], [30.0, -1.62], [36.6, -1.62], [37.3, -2.3], [38.9, -2.3], [40, 0]], t);
      vessel.rotation.z = vt;
      var hmPouring = t >= 19.1 && t < 20.8;
      hml.g.updateMatrixWorld(true);
      aV.set(1.45 * 0.9, 2.3 * 0.9, 0); hml.g.localToWorld(aV);
      vessel.updateMatrixWorld(true);
      bV.set(0, 2.7, 0); vessel.localToWorld(bV);
      setStream(hmlPour, aV, bV, hmPouring);
      var lanceTip = track1([[21.6, 12.2], [22.6, 7.8], [28.0, 7.8], [28.8, 12.2]], t);
      between(lance, V(BOF_X, lanceTip, 0), V(BOF_X, lanceTip + 7, 0)); lance.scale.x = lance.scale.z = 0.12;
      lanceTop.position.set(BOF_X, lanceTip + 7.3, 0);
      var blowing = t >= 22.6 && t < 28;
      var blowLv = blowing ? Math.min(1, (t - 22.6) / 0.6, (28 - t) / 0.4) : 0;
      flame.visible = blowLv > 0.01;
      flame.position.set(BOF_X, 8.5 + 1.4, 0); flame.scale.set(0.8 + 0.4 * flick(time, 5), 0.85 + 0.35 * flick(time, 7), 0.8 + 0.4 * flick(time, 9));
      flame.material.opacity = 0.55 * blowLv;
      flameGlow.position.set(BOF_X, 9.2, 0.4); setGlow(flameGlow, blowLv * (0.7 + 0.3 * flick(time, 2)));
      bofSparks.level = blowLv;
      bofBath.visible = t >= 19.1 && t < 33;
      setGlow(bofMouthGlow, t >= 19.1 && t < 33 ? 0.35 + 0.65 * blowLv : 0);
      bofFume.level = 0.3 + blowLv;
      sinterSmoke.level = 1; bfSteam.level = 1;
      // tapping the converter into the steel ladle
      taphole.updateMatrixWorld(true);
      aV.set(0, 0.35, 0); taphole.localToWorld(aV);
      setStream(bofTapStream, aV, bV.set(TAP_X, 0.63 + (0.3 + 1.82 * Math.min(0.96, (t - 30) / 3 * 0.96)), 0), t >= 30.2 && t < 33);
      lightFurnace.position.set(blowing ? BOF_X : -22, blowing ? 9.5 : 4.5, blowing ? 2 : 6);
      lightFurnace.intensity = blowing ? 3.2 * blowLv * (0.7 + 0.3 * flick(time, 4)) : tapping ? 1.6 : (t >= 30 && t < 33 ? 1.2 : 0);
      if (t >= 30 && t < 33) lightFurnace.position.set(TAP_X, 3.5, 1.5);
    } else {
      // the two routes with an arc furnace: Scrap–EAF opens the roof for a bucket and is fed by a belt, DRI–EAF keeps the roof shut
      var viaDri = route === 'dri', swing = 0, lift = 0, elY, arcing, arcLv, foam, left, bath;
      if (viaDri) {
        rolls.forEach(function (r, k) { r.rotation.z = (k ? 1 : -1) * time * 1.4; });
        setGlow(nipGlow, 0.7 + 0.3 * flick(time, 6));
        gasRing.material.emissiveIntensity = 0.7 + 0.3 * flick(time * 0.3, 1);
        updateShaft(time);
        hlGlow.forEach(function (g, k) { setGlow(g, 0.8 + 0.2 * flick(time, 45 + k)); });
        setCrane(chargeCrane, -9.6, -3.6, 12.6, 1.2);
        elY = track1([[0, -1.15], [26.6, -1.15], [28.0, 0.8], [34.6, 0.8], [35.8, -1.15]], t);
        arcing = t < 26.6 || t >= 35.8;
        arcLv = t < 26.6 ? Math.min(1, (26.6 - t) / 0.4) : t >= 35.8 ? Math.min(1, (t - 35.8) / 0.5) : 0;
        foam = t < 27 ? 1 : t < 30 ? 1 - 0.75 * (t - 27) / 3 : t < 36 ? 0.25 : 0.25 + 0.75 * Math.min(1, (t - 36) / 3);
        left = 0; bath = track1([[0, 0.55], [26, 0.85], [30.2, 0.85], [33, 0.5], [40, 0.55]], t);
        // hot DRI falls through the fifth hole of the roof, right between the arcs
        var feeding = t < 25.4 || t >= 36.6;
        for (var d = 0; d < 16; d++) {
          var fd = frac(time / 0.8 + d / 16);
          tmpM.compose(tmpV.set(-14.25 + 0.12 * Math.sin(d * 2.1), 6.95 - fd * fd * 1.75, 1.35 + 0.12 * Math.cos(d * 1.7)), tmpQ.identity(), feeding ? ONE : tmpV2.set(0.0001, 0.0001, 0.0001));
          dropLumps.setMatrixAt(d, tmpM);
        }
        dropLumps.instanceMatrix.needsUpdate = true;
        driSteam.level = 1;
      } else {
        // scrap bucket: up, over the open furnace, drop, back; refilled later
        var bp = track(hmKeysEAF, t, hmPos);
        bucket.position.copy(bp);
        setCrane(chargeCrane, bp.x, bp.z, bp.y + 1.3, 1.42);
        var open = track1([[3.4, 0], [3.9, 1.1], [6.0, 1.1], [6.6, 0]], t);
        shells.forEach(function (h) { h.rotation.x = h.userData.k * open; });
        var refill = t < 3.6 ? 1 : t < 12 ? 0 : t < 20 ? ss((t - 12) / 8) : 1;
        for (var q = 0; q < scrapN; q++) {
          var si2 = scrapInfo[q], drop = t >= 3.6 + si2.delay && t < 12 ? t - 3.6 - si2.delay : 0;
          var y = si2.y - 0.5 * 14 * drop * drop;
          var vis = (t < 3.6 || t >= 12) ? refill : (y > -3.2 ? 1 : 0);
          tmpM.compose(tmpV.set(si2.x, y, si2.z), si2.q, tmpV2.copy(si2.s).multiplyScalar(vis || 0.0001));
          scrapIn.setMatrixAt(q, tmpM);
        }
        scrapIn.instanceMatrix.needsUpdate = true;
        // the roof swings open for charging, the electrodes go down to melt, the furnace tilts to tap
        swing = track1([[0, 0], [1.4, 1.25], [7.0, 1.25], [8.4, 0]], t);
        lift = track1([[0, 0], [0.6, 0.45], [7.8, 0.45], [8.4, 0]], t);
        elY = track1([[0, 0.8], [8.4, 0.8], [9.6, -0.2], [15, -0.8], [18, -1.15], [26.6, -1.15], [28.0, 0.8]], t);
        arcing = t >= 9.6 && t < 26.6;
        arcLv = arcing ? Math.min(1, (t - 9.6) / 0.5, (26.6 - t) / 0.4) : 0;
        foam = t < 15 ? 0 : t < 18 ? (t - 15) / 3 : t < 27 ? 1 : t < 30 ? 1 - 0.8 * (t - 27) / 3 : t < 38 ? 0.2 : 0.1 * (40 - t);
        left = t < 4.1 ? 0 : t < 4.6 ? (t - 4.1) * 2 : t < 10 ? 1 : t < 18.5 ? 1 - ss((t - 10) / 8.5) : 0;
        bath = track1([[0, 0.45], [10, 0.45], [18, 0.75], [26, 0.85], [30.2, 0.85], [33, 0.45]], t);
        updateScrapFeed(time, t, n, arcLv);
      }
      gantry.rotation.y = swing; roof.position.y = 2.8 + lift;
      electrodes.position.y = elY + lift;
      var early = !viaDri && t >= 9.6 && t < 18.5;                                   // burners help most while there is cold scrap
      eafJets.forEach(function (j, k) { j.visible = arcing && (early || k % 2 === 0); j.scale.y = (early ? 1 : 0.7) * (0.85 + 0.3 * flick(time * 1.7, 70 + k)); });
      eafInside(time, arcLv, left, foam, bath);
      holeGlows.forEach(function (g, k) { setGlow(g, arcLv * (0.5 + 0.5 * flick(time * 2.2, k))); });
      slagDoor.material.emissiveIntensity = 0.25 + 2.6 * arcLv * (0.6 + 0.4 * flick(time * 1.6, 8));
      eafSparks.level = arcLv * 0.9;
      eafFume.level = 0.15 + arcLv;
      var et = track1([[28.4, 0], [29.8, -0.2], [33.0, -0.2], [34.4, 0]], t);
      eafTilt.rotation.z = et;
      eafTilt.updateMatrixWorld(true);
      updateCables();
      aV.set(2.42, -0.25, 0); eafTilt.localToWorld(aV);
      setStream(bofTapStream, aV, bV.set(TAP_X, 0.63 + (0.3 + 1.82 * Math.min(0.96, (t - 30) / 3 * 0.96)), 0), t >= 30.2 && t < 33);
      lightFurnace.position.set(EAF_X, EAF_Y + 3.6, 2.4);
      lightFurnace.color.set(arcing ? 0xcfe0ff : 0xff8a3a);
      lightFurnace.intensity = arcing ? 2.4 * arcLv * (0.55 + 0.45 * flick(time * 2.4, 4)) : (t >= 30 && t < 33 ? 1.2 : 0);
      if (t >= 30 && t < 33) lightFurnace.position.set(TAP_X, 3.2, 1.5);
    }
    if (bfRoute) lightFurnace.color.set(0xff8a3a);

    // ladle car, ladle furnace
    carAt(t, car.position).setY(0);
    var lfOn = (t >= 37.2 || t < 3.2);
    var lfDown = track1([[0, 0], [3.0, 0], [3.6, 1], [36.6, 1], [37.2, 0]], t);
    lfHead.position.y = 3.25 + lfDown * 1.3;
    var lfLv = lfOn ? 1 : 0;
    setGlow(lfGlow, lfLv * (0.6 + 0.4 * flick(time * 2.0, 3)));
    lightLF.position.set(LF_X, 3.6, LF_Z + 1.2); lightLF.intensity = lfLv * 1.6 * (0.6 + 0.4 * flick(time * 2.0, 11));

    // steel ladles and the ladle crane
    var hookedIdx = -1;
    for (var j = 0; j < 2; j++) {
      ladleState(j, n, t, ladlePos[j]);
      var L = ladles[j];
      L.g.visible = !LS.hide;
      L.g.position.copy(ladlePos[j]);
      setFill(L, LS.fill);
      if (LS.hooked) hookedIdx = j;
      if (LS.casting) { aV.copy(ladlePos[j]); }
      L.casting = LS.casting; L.teeming = LS.teeming;
    }
    if (hookedIdx >= 0) setCrane(ladleCrane, ladlePos[hookedIdx].x, ladlePos[hookedIdx].z, ladlePos[hookedIdx].y + 1.75, 1.32 + 0.2);
    else { craneIdle(t, tmpV); setCrane(ladleCrane, tmpV.x, tmpV.z, tmpV.y, 1.52); }

    // continuous casting
    if (cc) {
      var ang = turretAngle(n, t);
      turHead.rotation.y = ang;
      var castL = ladles[0].casting ? ladles[0] : ladles[1].casting ? ladles[1] : null;
      shroud.visible = !!castL;
      setGlow(tGlow, 0.7 + 0.3 * flick(time, 12));
      mould.position.y = Math.sin(time * Math.PI * 2 * 1.4) * 0.05;
      setGlow(mouldGlow, 0.7 + 0.3 * flick(time, 13));
      setGlow(strandGlow, 1);
      for (var r = 0; r < rollPos.length; r++) {
        tmpQ.setFromAxisAngle(ZAX, -time * (rollPos[r].x > FAST_X + 0.5 ? V_FAST : SPEED) / ROLL_R);
        tmpM.compose(rollPos[r], tmpQ, ONE); rollsI.setMatrixAt(r, tmpM);
      }
      rollsI.instanceMatrix.needsUpdate = true;
      // runout: the strand up to the torch, then the cut slabs
      var k = Math.floor(time / CUT_T), cs = k * CUT_T, inCut = time - cs < CUT_DUR;
      var torchX = inCut ? CUT_X0 + SPEED * (time - cs) : lerp(CUT_X0 + SPEED * CUT_DUR, CUT_X0, ss((time - cs - CUT_DUR) / 1.2));
      cutter.position.x = torchX;
      torch.position.z = inCut ? lerp(-1.2, 1.2, (time - cs) / CUT_DUR) : lerp(1.2, -1.2, ss((time - cs - CUT_DUR) / 1.2));
      cutGlow.position.set(0, RUN_Y + SLAB_T + 0.1, torch.position.z); setGlow(cutGlow, inCut ? 0.8 + 0.2 * flick(time * 3, 1) : 0);
      cutSparks.origin.set(torchX, RUN_Y - 0.2, torch.position.z); cutSparks.level = inCut ? 1 : 0;
      lightCut.position.set(torchX, RUN_Y + 1.2, 1.6); lightCut.intensity = inCut ? 1.4 * (0.7 + 0.3 * flick(time * 3, 2)) : 0;
      // the strand runs on past the torch; once a cut is through, the slab in front of it speeds away
      var kc = Math.floor((time - CUT_DUR) / CUT_T), used = 0;
      used = placeSlab(used, ARC_END - 0.02, CUT_X0 + SPEED * (time - kc * CUT_T) - 0.14);
      for (var m = 0; m < 8 && used < slabs.length; m++) {
        var tau = time - ((kc - m) * CUT_T + CUT_DUR), back = FAST_X + SPEED * tau + extra(tau);
        if (back > 62) break;
        used = placeSlab(used, back, back + SLAB_L - 0.14);
      }
      for (; used < slabs.length; used++) slabs[used].visible = false;
      // slab yard: the magnet crane moves the top slab from stack A to stack B and back again
      var pA = piles.A.length, pB = piles.B.length;
      var nA = t < 4 || t >= 31.5 ? pA : pA - 1, nB = t >= 11.5 && t < 24 ? pB + 1 : pB;
      piles.A.forEach(function (sl, i) { sl.visible = i < nA; });
      var hiB = pileTop(pB + 1) + MAG_H, hiA = pileTop(pA) + MAG_H, CLR = 4.9;
      track([[2, YARD.A.x, CLR, YARD.A.z], [3.5, YARD.A.x, hiA, YARD.A.z], [4, YARD.A.x, hiA, YARD.A.z], [5.5, YARD.A.x, CLR, YARD.A.z],
             [10, YARD.B.x, CLR, YARD.B.z], [11.5, YARD.B.x, hiB, YARD.B.z], [12, YARD.B.x, hiB, YARD.B.z], [13.5, YARD.B.x, CLR, YARD.B.z],
             [22, YARD.B.x, CLR, YARD.B.z], [23.5, YARD.B.x, hiB, YARD.B.z], [24, YARD.B.x, hiB, YARD.B.z], [25.5, YARD.B.x, CLR, YARD.B.z],
             [30, YARD.A.x, CLR, YARD.A.z], [31.5, YARD.A.x, hiA, YARD.A.z], [32, YARD.A.x, hiA, YARD.A.z], [33.5, YARD.A.x, CLR, YARD.A.z]], t, tmpV2);
      yGantry.position.x = tmpV2.x;
      yTrolley.position.set(0, YARD_H + 0.85, tmpV2.z);
      magnet.position.set(0, tmpV2.y - MAG_H, tmpV2.z);
      between(yRope, V(0, YARD_H + 0.6, tmpV2.z), V(0, tmpV2.y + 0.3, tmpV2.z)); yRope.scale.x = yRope.scale.z = 0.05;
      var carrying = (t >= 4 && t < 11.5) || (t >= 24 && t < 31.5);
      carried.visible = carrying;
      if (carrying) carried.position.set(tmpV2.x, tmpV2.y - MAG_H - SL_T / 2, tmpV2.z);
      if (!piles.B.top) { piles.B.top = mesh(yardGeo, COLD); G.cc.add(piles.B.top); piles.B.top.position.set(YARD.B.x, pileTop(pB) + SL_T / 2, YARD.B.z); }
      piles.B.top.visible = nB > pB;
      lightCast.position.set(MOULD_X + 1.5, 6.5, 2.5); lightCast.intensity = 1.5;
      spraySteam.forEach(function (e) { e.level = 1; });
    } else {
      lightCast.intensity = 0; lightCut.intensity = 0; cutSparks.level = 0;
      spraySteam.forEach(function (e) { e.level = 0; });
      // ingot casting: the car brings empty moulds, they are teemed one by one, the car leaves
      var cx2 = track1([[0, -1.0], [14, 11.75], [TEEM_T0, 11.75]], t);
      if (t >= TEEM_T0 && t < TEEM_T1) { var step = Math.min(3, Math.floor((t - TEEM_T0) / TEEM_STEP)), within = (t - TEEM_T0) - step * TEEM_STEP; cx2 = 11.75 + step * 1.5 + (within > TEEM_STEP - 0.4 ? ss((within - TEEM_STEP + 0.4) / 0.4) * 1.5 : 0); if (step === 3) cx2 = 16.25; }
      else if (t >= TEEM_T1) cx2 = track1([[TEEM_T1, 16.25], [37.8, 60]], t);
      icar.position.set(cx2, 0, INGOT_Z);
      // soaking pit 1 opens, the tong crane lifts a hot ingot onto the buggy, the buggy takes it to the mill
      var lidOpen = Math.min(seg(t, 0, 2), 1 - seg(t, 6.5, 8));
      pitLids[0].position.set(PITS[0], PIT_H + 0.5 * Math.min(1, lidOpen * 3), PIT_Z + 3.1 * seg(lidOpen, 0.33, 1));
      setGlow(pitGlow, lidOpen * (0.75 + 0.25 * flick(time, 21)));
      var IG = -0.1, CLR2 = 5.6, grabY = IG + 1.2, bugY = 0.75 + 2.4;
      track([[2, PITS[0] - 0.7, CLR2, PIT_Z - 0.6], [4, PITS[0] - 0.7, grabY, PIT_Z - 0.6], [4.5, PITS[0] - 0.7, grabY, PIT_Z - 0.6], [6.5, PITS[0] - 0.7, CLR2, PIT_Z - 0.6],
             [11, 46, CLR2, BUG_Z], [12.5, 46, bugY, BUG_Z], [13, 46, bugY, BUG_Z], [14.5, 46, CLR2, BUG_Z], [15, 46, CLR2, BUG_Z], [21, PITS[0] - 0.7, CLR2, PIT_Z - 0.6]], t, tmpV2);
      pg.position.x = tmpV2.x;
      pgTrolley.position.set(0, PG_H + 0.85, tmpV2.z);
      tongs.position.set(0, tmpV2.y, tmpV2.z);
      var grip = t >= 4 && t < 12.8 ? 0.34 : 0.55;
      tongL.position.set(-grip, -0.45, 0); tongR.position.set(grip, -0.45, 0);
      between(pgRope, V(0, PG_H + 0.6, tmpV2.z), V(0, tmpV2.y + 0.35, tmpV2.z)); pgRope.scale.x = pgRope.scale.z = 0.05;
      var held = t >= 4.5 && t < 12.8;
      heldIngot.visible = held;
      if (held) heldIngot.position.set(tmpV2.x, tmpV2.y - 1.2, tmpV2.z);
      pitIngots[0].visible = t < 4.5 || t >= 8;
      var bx = track1([[15, 46], [23, 64], [30, 64], [38, 46]], t);
      buggy.position.set(bx, 0, BUG_Z);
      buggyIngot.visible = t >= 12.8 && t < 23;
      var teemL = ladles[0];
      ingots.forEach(function (ig, m) {
        var st = TEEM_T0 + m * TEEM_STEP, fill = clamp01((t - st) / (TEEM_STEP - 0.4));
        ig.top.visible = fill > 0.02; ig.top.position.y = 0.2 + fill * 2.25;
        var heat = t >= TEEM_T1 ? Math.max(0.25, 1 - (t - TEEM_T1) / 14) : 1;
        ig.top.material.emissiveIntensity = 2.2 * heat;
        ig.glow.position.y = ig.top.position.y + 0.5; setGlow(ig.glow, ig.top.visible ? 0.8 * heat : 0);
      });
      var teeming = teemL.teeming;
      if (teeming) {
        var mIdx = Math.min(3, Math.floor((t - TEEM_T0) / TEEM_STEP)), within2 = (t - TEEM_T0) - mIdx * TEEM_STEP;
        aV.copy(ladlePos[0]).add(tmpV.set(0.35, -0.2, 0));
        bV.set(TEEM_X + 0.35, 0.82 + 0.2 + clamp01(within2 / (TEEM_STEP - 0.4)) * 2.25 + 0.4, INGOT_Z);
        setStream(teemStream, aV, bV, within2 < TEEM_STEP - 0.4);
      } else setStream(teemStream, aV, bV, false);
      lightCast.position.set(TEEM_X, 4, 3); lightCast.intensity = teeming ? 1.4 : 0.4;
    }
    var castNow = cc && (ladles[0].casting || ladles[1].casting);
    if (castNow) {
      var cl = ladles[0].casting ? ladlePos[0] : ladlePos[1];
      setStream(ladleStream, aV.set(cl.x, cl.y - 0.1, cl.z), bV.set(cl.x, 8.42, cl.z), true);
      ladleStream.mesh.visible = false;           // shrouded: the stream is inside the ceramic tube
    } else setStream(ladleStream, aV, bV, false);
    shroud.position.set(CASTP.x, 8.6, TUR.z);
    updateByproducts(time, t, bfRoute, lfOn, updateDegasser(time, t));
    updateLime(time);
    if (bfRoute) updateCoke(time); else if (route === 'scrap') updateScrap(time); else updateGas(time);
    if (cc) updateMill(time); else updateForge(time, t);

    smokes.forEach(function (e) { if (shown(e.list[0].s.parent)) updateSmoke(e, time); });   // last, after every level is set
    sparkSets.forEach(function (e) { if (shown(e.pts.parent)) updateSparks(e, time); });
  }
  var hmKeysEAF = [[0, -17.0, 0.05, 4.4], [1.4, -17.0, 8.6, 4.4], [3.3, EAF_X, 8.6, 0], [6.6, EAF_X, 8.6, 0], [8.4, -17.0, 8.6, 4.4], [9.8, -17.0, 0.05, 4.4]];

  /* ======================================================================
     route and casting switches, labels and pop-ups for each machine
     ====================================================================== */
  var TAGS = {
    gasred:  { box: [[-38.2, 0, 3.2], [-25.0, 9.6, 6.4]], name: 'Gas loop', label: 'Used gas is cleaned, reheated and sent back', pop: 'p3-gasred', only: 'dri' },
    h2:      { box: [[-42.4, 0, 11.9], [-21.9, 3.2, 17.0]], name: 'Hydrogen plant', label: 'Electricity splits water into hydrogen', pop: 'p3-h2', only: 'dri' },
    yard:    { box: { bof: [[-50, 0, -14], [-38.5, 3.2, -3]], scrap: [[-46.6, 0, 4.4], [-33.6, 4.0, 8.4]], dri: [[-50, 0, -14], [-38.5, 3.2, -3]] }, name: { bof: 'Raw materials', scrap: 'Scrap arrival', dri: 'Ore & pellets' }, label: { bof: 'Iron ore, coke and limestone', scrap: 'Checked for radiation, then unloaded', dri: 'High-grade pellets and lump ore' }, pop: { bof: 'p3-yard-bf', scrap: 'p3-arrival', dri: 'p3-yard-dri' } },
    crush:   { box: [[-40.2, 0, -2.5], [-34.8, 4.3, 0.6]], name: 'Ore conditioning', label: 'Crushing and screening', pop: 'p3-crush', only: ['bof', 'dri'] },
    agglo:   { box: { bof: [[-38, 0, -8.8], [-28.4, 3.6, 6.8]], dri: [[-35.4, 0, -8.8], [-31.4, 4.3, -5.6]] }, name: { bof: 'Agglomeration', dri: 'Pelletizing' }, label: { bof: 'Sinter strand and pellet disc', dri: 'Fine ore rolled into pellets' }, pop: { bof: 'p3-agglo', dri: 'p3-pellet' }, only: ['bof', 'dri'] },
    furnace: { box: { bof: [[-25.4, 2.6, -4.4], [-18.6, 20, 2.4]], dri: [[-24.2, 0.5, -4.2], [-19.8, 19.4, 0.2]] }, name: { bof: 'Blast furnace', dri: 'DRI shaft furnace' }, label: { bof: 'Ore + coke + hot air → hot metal', dri: 'Pellets + hot gas → solid iron' }, pop: { bof: 'p3-bf', dri: 'p3-dri' }, only: ['bof', 'dri'] },
    coke:    { box: [[-41.8, 0, 12.6], [-28.6, 3.6, 17.9]], name: 'Coke ovens', label: 'Coal baked without air into strong coke', pop: 'p3-coke', only: 'bof' },
    lime:    { box: [[-50.2, 0, -23.0], [-43.0, 11.8, -17.8]], name: 'Lime kiln', label: 'Limestone burnt to lime for the slag', pop: 'p3-lime' },
    scrap:   { box: [[-42.6, 0, 11.0], [-26.0, 3.6, 17.6]], name: 'Scrap yard', label: 'Shredded, sorted, loaded with a magnet', pop: 'p3-scrap', only: 'scrap' },
    charge:  { box: [[-30.9, 5.2, -0.8], [-16.0, 8.5, 2.2]], name: 'Scrap preheating', label: 'Furnace gas warms the scrap on the belt', pop: 'p3-charge', only: 'scrap' },
    power:   { box: { scrap: [[-39.6, 0, -13.9], [-24.6, 5.4, -8.9]], dri: [[-39.6, 0, -20.9], [-24.6, 5.4, -15.9]] }, name: 'Power supply', label: 'Grid power, transformed for the arcs', pop: 'p3-power', only: ['scrap', 'dri'] },
    stoves:  { box: [[-19.9, 0, -12.4], [-12.6, 12.2, -10]], name: 'Hot blast stoves', label: 'Hot air for the blast furnace', pop: 'p3-stoves', only: 'bof' },
    torpedo: { box: [[-25.4, 0, 5.9], [-14.8, 3.0, 7.9]], name: 'Torpedo car', label: 'Hot metal to the converter', pop: 'p3-torpedo', only: 'bof' },
    hbi:     { box: [[-26.6, 0, 3.2], [-19.0, 3.4, 8.7]], name: 'Briquetting (HBI)', label: 'Hot DRI pressed for shipping', pop: 'p3-hbi', only: 'dri' },
    hotdri:  { box: [[-20.8, 1.6, 0.6], [-14.0, 11.2, 2.0]], name: 'Hot conveyor', label: 'Hot DRI straight to the arc furnace', pop: 'p3-hotdri', only: 'dri' },
    desulph: { box: [[-18.7, 0, -3.0], [-15.3, 6.6, 0.4]], name: 'Desulphurisation', label: 'A paddle stirs lime into the hot metal', pop: 'p3-desulph', only: 'bof' },
    conv:    { box: { bof: [[-15.2, 1.6, -2.4], [-10.6, 9.6, 2.4]], scrap: [[-15.9, 3.6, -2.6], [-10.2, 8.8, 2.6]], dri: [[-15.9, 3.6, -2.6], [-10.2, 8.8, 2.6]] }, name: { bof: 'Oxygen converter (BOF)', scrap: 'Electric arc furnace', dri: 'Electric arc furnace' }, label: { bof: 'Oxygen burns out the carbon', scrap: 'Arcs melt cold steel scrap', dri: 'Arcs melt hot sponge iron' }, pop: { bof: 'p3-bof', scrap: 'p3-eaf', dri: 'p3-eaf-dri' } },
    oxygen:  { box: [[20.2, 0, -20.4], [37.0, 12.0, -13.6]], name: 'Oxygen plant', label: 'Air made liquid, oxygen for the furnace', pop: 'p3-oxygen' },
    lf:      { box: [[-9.4, 0, 3.6], [-6.2, 4.8, 6.8]], name: 'Ladle furnace', label: 'Temperature and chemistry, fine-tuned', pop: 'p3-lf' },
    rh:      { box: [[-6.1, 0, 2.4], [-1.3, 11.0, 5.7]], name: 'Vacuum degasser', label: 'Draws hydrogen and nitrogen out of the steel', pop: 'p3-rh' },
    turret:  { box: [[7.0, 0, -2.0], [11.4, 12.2, 1.0]], name: 'Ladle turret', label: 'Swaps full and empty ladles', pop: 'p3-turret', cast: 'cc' },
    tundish: { box: [[14.2, 7.0, -1.6], [19.6, 8.6, 0.6]], name: 'Tundish', label: 'Keeps the flow steady', pop: 'tundish', cast: 'cc' },
    mould:   { box: [[17.2, 4.9, -1.6], [19.2, 6.4, 1.6]], name: 'Mould', label: 'The first solid shell forms here', pop: 'mould', cast: 'cc' },
    strand:  { box: [[18.4, 0, -1.4], [26.6, 4.8, 1.4]], name: 'Strand & spray cooling', label: 'Rolls bend it, sprays freeze it', pop: 'caster', cast: 'cc' },
    cutter:  { box: [[28.0, 0, -2.0], [33.0, 2.8, 2.0]], name: 'Torch cutting', label: 'Cut into slabs on the move', pop: 'cutter', cast: 'cc' },
    pulpit:  { box: [[20.0, 7.0, -3.8], [22.8, 9.0, -2.2]], name: 'Control pulpit', label: 'Sensors report, operators steer the cast', pop: 'p3-pulpit', cast: 'cc' },
    slabyard:{ box: [[35.4, 0, -11.2], [48.6, 7.4, -2.2]], name: 'Slab yard', label: 'Slabs cool here before the rolling mill', pop: 'p3-slabyard', cast: 'cc' },
    reheat:  { box: [[35.6, 0, 11.1], [41.8, 3.6, 17.3]], name: 'Reheating furnace', label: 'Slabs back up to rolling heat', pop: 'p3-reheat', cast: 'cc' },
    mill:    { box: [[8.0, 0, 18.3], [33.4, 3.2, 20.9]], name: 'Hot rolling mill', label: 'A thick slab becomes a long, thin strip', pop: 'p3-mill', cast: 'cc' },
    soak:    { box: [[35.6, 0, -10.6], [47.2, 7.6, -2.4]], name: 'Soaking pits', label: 'Ingots soak to an even rolling heat', pop: 'p3-soak', cast: 'ingot' },
    forge:   { box: [[21.0, 0, 13.6], [33.5, 7.6, 17.6]], name: 'Forging press', label: 'Kneads a hot ingot into shape', pop: 'p3-forge', cast: 'ingot' },
    ingot:   { box: [[9.6, 0, 0], [19.6, 8.0, 2.4]], name: 'Ingot casting', label: 'Steel teemed into ingot moulds', pop: 'p3-ingot', cast: 'ingot' },
    // by-products: slag, gas and dust
    slagbf:  { box: [[-28.3, 0, 0.3], [-25.9, 3.4, 4.6]], name: 'BF slag', label: 'Quenched to glassy sand for cement', pop: 'p3-slag-bf', only: 'bof' },
    gasbf:   { box: [[-34.7, 0, -14.0], [-30.4, 14.5, -10.6]], name: 'BF gas cleaning', label: 'Dust out, clean gas to stoves and power', pop: 'p3-gas-bf', only: 'bof' },
    slagbof: { box: [[-11.8, 0, -6.9], [-9.4, 2.3, -4.3]], name: 'Converter slag', label: 'Lime slag tipped into a slag pot', pop: 'p3-slag-bof', only: 'bof' },
    gasbof:  { box: [[-13.6, 13.0, -8.7], [-12.2, 22.0, -7.3]], name: 'Converter gas', label: 'CO-rich gas, recovered or flared', pop: 'p3-gas-bof', only: 'bof' },
    slageaf: { box: [[-15.0, 0, 3.3], [-11.6, 4.3, 5.9]], name: 'EAF slag', label: 'Foamy slag runs out of the slag door', pop: 'p3-slag-eaf', only: ['scrap', 'dri'] },
    dusteaf: { box: [[-21.0, 0, -14.2], [-9.4, 15.4, -10.0]], name: 'Off-gas & dust', label: 'Gas burnt out, cooled and filtered', pop: 'p3-dust-eaf', only: ['scrap', 'dri'] }
  };
  function linkTags() {
    Array.prototype.forEach.call(box.querySelectorAll('.p3-tag'), function (el) {
      var tg = TAGS[el.getAttribute('data-p3')];
      if (tg) { tg.el = el; tg.nameEl = el.querySelector('.p3-name'); }
      else el.hidden = true;                 // a machine of the plant that isn't built yet
    });
  }

  /* ---------- the other plants (plant3d-al.js, plant3d-cu.js, plant3d-ti.js, plant3d-li.js, plant3d-re.js, plant3d-au.js, plant3d-si.js), each built the first time it is chosen ---------- */
  var others = { al: { make: 'M4AluminiumPlant' }, cu: { make: 'M4CopperPlant' }, ti: { make: 'M4TitaniumPlant' }, li: { make: 'M4BatteryPlant' }, re: { make: 'M4RareEarthPlant' }, au: { make: 'M4GoldPlant' }, si: { make: 'M4SiliconPlant' } };
  function buildOther(key) {
    var o = others[key];
    if (o.plant || !window[o.make]) return;
    // the helpers write moving things into these lists: give each plant lists of its own
    var keep = [streams, smokes, sparkSets, conveyors, gasFlows];
    streams = []; smokes = []; sparkSets = []; conveyors = []; gasFlows = [];
    var pl = o.plant = window[o.make]({
      THREE: THREE, V: V, rnd: rnd, rr: rr, clamp01: clamp01, ss: ss, seg: seg, frac: frac, lerp: lerp, track: track, track1: track1, flick: flick,
      std: std, hot: hot, M: M, mesh: mesh, put: put, boxM: boxM, cylM: cylM, beam: beam, pipe: pipe, railing: railing, between: between, lathe: lathe,
      sprite: sprite, setGlow: setGlow, makeStream: makeStream, setStream: setStream, smoke: smoke, sparks: sparks, conveyor: conveyor, pile: pile,
      gasPipe: gasPipe, stackBands: stackBands, makeCanvas: makeCanvas, tex: tex, noisy: noisy, PUFF: PUFF, UNIT_BOX: UNIT_BOX, UNIT_CYL: UNIT_CYL, CYCLE: CYCLE
    });
    o.lists = { smokes: smokes, sparkSets: sparkSets, conveyors: conveyors, gasFlows: gasFlows };
    streams = keep[0]; smokes = keep[1]; sparkSets = keep[2]; conveyors = keep[3]; gasFlows = keep[4];
    Object.keys(pl.groups).forEach(function (k) { world.add(pl.groups[k]); });
    Object.keys(pl.TAGS).forEach(function (k) { TAGS[k] = pl.TAGS[k]; TAGS[k].metal = key; });
    Object.keys(pl.BELOW).forEach(function (k) { BELOW[k] = 1; });
    Object.keys(pl.BESIDE).forEach(function (k) { BESIDE[k] = 1; });
    linkTags();
  }
  function updateOther(time) {
    var o = others[metal], seen = function (e) { for (var p = e; p; p = p.parent) if (!p.visible) return false; return true; };
    o.lists.conveyors.forEach(function (c) { if (seen(c.lumps.parent)) updateConveyor(c, time); });
    o.lists.gasFlows.forEach(function (f) { f.t.offset.y = -frac(time * 0.9); });
    o.plant.update(time);
    o.lists.smokes.forEach(function (e) { updateSmoke(e, time); });
    o.lists.sparkSets.forEach(function (e) { updateSparks(e, time); });
    farSmokes.forEach(function (e) { updateSmoke(e, time); });         // the chimneys in the haze belong to every plant
  }
  function routeNow() { return metal === 'al' ? alRoute : metal === 'cu' ? cuRoute : metal === 'ti' ? tiRoute : metal === 'li' ? liRoute : metal === 're' ? reRoute : metal === 'au' ? auRoute : metal === 'si' ? siRoute : route; }
  function castNowOf() { return metal === 'al' ? alCast : metal === 'cu' ? cuCast : metal === 'ti' ? tiCast : metal === 'li' ? liCast : metal === 're' ? reCast : metal === 'au' ? auCast : metal === 'si' ? siCast : cast; }
  function fits(want, now) { return !want || (Array.isArray(want) ? want.indexOf(now) >= 0 : want === now); }
  function pick(v) { return v && typeof v === 'object' && !Array.isArray(v) && (v.bof || v.scrap || v.dri) ? v[route] : v; }
  var corners = [];
  for (var cI = 0; cI < 8; cI++) corners.push(V(0, 0, 0));
  function applyTags() {
    Object.keys(TAGS).forEach(function (key) {
      var tg = TAGS[key]; if (!tg.el) return;
      var show = (tg.metal || 'steel') === metal && fits(tg.only, routeNow()) && fits(tg.cast, castNowOf());
      tg.el.hidden = !show;
      tg.cur = pick(tg.box);
      var name = pick(tg.name), label = pick(tg.label), pop = pick(tg.pop);
      tg.el.setAttribute('data-label', label);
      tg.el.setAttribute('data-pop', pop);
      tg.el.setAttribute('aria-label', name + ': ' + label);
      if (tg.nameEl) tg.nameEl.textContent = name;
    });
    measureChips();
  }
  // name chips: above their box (below for a few low machines), pushed apart so that no two overlap
  var BELOW = { strand: 1, torpedo: 1, hbi: 1, h2: 1, lf: 1, slagbf: 1, slagbof: 1, slageaf: 1, coke: 1, scrap: 1, reheat: 1, mill: 1, forge: 1 }, BESIDE = { gasbof: 1 }, chipSize = {}, placed = [];
  function measureChips() {
    Object.keys(TAGS).forEach(function (key) {
      var tg = TAGS[key]; if (!tg.nameEl || tg.el.hidden) return;
      chipSize[key] = [tg.nameEl.offsetWidth, tg.nameEl.offsetHeight];
    });
  }
  function hits(x, y, cw, ch) {
    for (var i = 0; i < placed.length; i++) {
      var p = placed[i];
      if (x < p[0] + p[2] + 3 && x + cw + 3 > p[0] && y < p[1] + p[3] + 2 && y + ch + 2 > p[1]) return p;
    }
    return null;
  }
  function placeTags() {
    var w = box.clientWidth, h = box.clientHeight;
    placed.length = 0;
    Object.keys(TAGS).forEach(function (key) {
      var tg = TAGS[key]; if (!tg.el || tg.el.hidden) return;
      var a = tg.cur[0], b = tg.cur[1], minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
      for (var i = 0; i < 8; i++) {
        var c = corners[i].set(i & 1 ? b[0] : a[0], i & 2 ? b[1] : a[1], i & 4 ? b[2] : a[2]).project(camera);
        var x = (c.x + 1) / 2 * w, y = (1 - c.y) / 2 * h;
        if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
      tg.el.style.setProperty('left', minX.toFixed(1) + 'px');
      tg.el.style.setProperty('top', minY.toFixed(1) + 'px');
      tg.el.style.setProperty('width', Math.max(16, maxX - minX).toFixed(1) + 'px');
      tg.el.style.setProperty('height', Math.max(16, maxY - minY).toFixed(1) + 'px');
      // where two boxes overlap, the smaller machine wins the click (else the crusher hides behind the sinter strand)
      tg.el.style.setProperty('z-index', String(Math.max(1, 60 - Math.round(Math.sqrt((maxX - minX) * (maxY - minY)) / w * 120))));
      var sz = chipSize[key]; if (!sz || !tg.nameEl) return;
      var cw = sz[0], ch = sz[1], down = !!BELOW[key];
      var cx = Math.max(6, Math.min(w - cw - 6, (minX + maxX) / 2 - cw / 2));
      var cy = down ? Math.min(h - ch - 4, maxY + 3) : Math.max(44, minY - ch - 3);
      if (BESIDE[key]) { cx = Math.min(w - cw - 6, maxX + 6); cy = Math.max(44, (minY + maxY) / 2 - ch / 2); }
      for (var k = 0, o; k < 6 && (o = hits(cx, cy, cw, ch)); k++) cy = down ? o[1] + o[3] + 2 : o[1] - ch - 2;
      placed.push([cx, cy, cw, ch]); tg.chip = placed[placed.length - 1];
      tg.nameEl.style.setProperty('left', (cx - minX).toFixed(1) + 'px');
      tg.nameEl.style.setProperty('top', (cy - minY).toFixed(1) + 'px');
    });
  }

  // a click on a name opens its own machine, also where the box of a smaller machine lies over the name
  box.addEventListener('click', function (ev) {
    var on = ev.target.closest && ev.target.closest('.p3-tag'); if (!on) return;
    var r = box.getBoundingClientRect(), x = ev.clientX - r.left, y = ev.clientY - r.top;
    var own = Object.keys(TAGS).filter(function (k) {
      var c = TAGS[k].chip; return c && TAGS[k].el && !TAGS[k].el.hidden && x > c[0] && x < c[0] + c[2] && y > c[1] && y < c[1] + c[3];
    })[0];
    if (own && TAGS[own].el !== on) { ev.stopPropagation(); TAGS[own].el.click(); }
  }, true);

  function applyRoute() {
    if (metal !== 'steel') { buildOther(metal); if (!others[metal].plant) metal = 'steel'; }
    var steel = metal === 'steel';
    G.both.visible = steel;
    G.bf.visible = steel && route === 'bof'; G.scrap.visible = steel && route === 'scrap'; G.dri.visible = steel && route === 'dri';
    G.ore.visible = steel && route !== 'scrap'; G.eaf.visible = steel && route !== 'bof';
    yardP.position.set(-39.6, 0, route === 'dri' ? -18.4 : -11.4);                     // the transformer yard stands further back in the DRI route
    eafPort.visible = route === 'scrap'; driInlet.visible = route === 'dri';
    G.cc.visible = steel && cast === 'cc'; G.ingot.visible = steel && cast === 'ingot';
    Object.keys(others).forEach(function (k) {
      var pl = others[k].plant; if (!pl) return;
      Object.keys(pl.groups).forEach(function (g) { pl.groups[g].visible = k === metal; });
      if (k === metal) pl.set(routeNow(), castNowOf());
    });
    SWITCHES.forEach(function (sw) {
      Array.prototype.forEach.call(box.querySelectorAll('.p3-bar button[' + sw[0] + ']'), function (b) { b.setAttribute('aria-checked', String(b.getAttribute(sw[0]) === sw[1]())); });
    });
    box.setAttribute('data-metal', metal); box.setAttribute('data-steel-route', route);
    applyTags();
  }
  // the switches at the top: attribute of the button, what is chosen now, how to choose, where the browser remembers it
  var SWITCHES = [
    ['data-metal', function () { return metal; }, function (v) { metal = v; }, 'm4-plant-metal'],
    ['data-route', function () { return route; }, function (v) { route = v; }, 'm4-plant-route'],
    ['data-cast', function () { return cast; }, function (v) { cast = v; }, 'm4-plant-cast'],
    ['data-al-route', function () { return alRoute; }, function (v) { alRoute = v; }, 'm4-plant-al-route'],
    ['data-al-cast', function () { return alCast; }, function (v) { alCast = v; }, 'm4-plant-al-cast'],
    ['data-cu-route', function () { return cuRoute; }, function (v) { cuRoute = v; }, 'm4-plant-cu-route'],
    ['data-cu-cast', function () { return cuCast; }, function (v) { cuCast = v; }, 'm4-plant-cu-cast'],
    ['data-ti-route', function () { return tiRoute; }, function (v) { tiRoute = v; }, 'm4-plant-ti-route'],
    ['data-ti-cast', function () { return tiCast; }, function (v) { tiCast = v; }, 'm4-plant-ti-cast'],
    ['data-li-route', function () { return liRoute; }, function (v) { liRoute = v; }, 'm4-plant-li-route'],
    ['data-li-cast', function () { return liCast; }, function (v) { liCast = v; }, 'm4-plant-li-cast'],
    ['data-re-route', function () { return reRoute; }, function (v) { reRoute = v; }, 'm4-plant-re-route'],
    ['data-re-cast', function () { return reCast; }, function (v) { reCast = v; }, 'm4-plant-re-cast'],
    ['data-au-route', function () { return auRoute; }, function (v) { auRoute = v; }, 'm4-plant-au-route'],
    ['data-au-cast', function () { return auCast; }, function (v) { auCast = v; }, 'm4-plant-au-cast'],
    // chips are made from rods only: the other three routes go to solar cells, and the choice of a chip brings the rods back
    ['data-si-route', function () { return siRoute; }, function (v) { siRoute = v; if (v !== 'siemens') siCast = keepSi('cast', 'solar'); }, 'm4-plant-si-route'],
    ['data-si-cast', function () { return siCast; }, function (v) { siCast = v; if (v === 'chip') siRoute = keepSi('route', 'siemens'); }, 'm4-plant-si-cast']
  ];
  function keepSi(what, v) { try { localStorage.setItem('m4-plant-si-' + what, v); } catch (e) { /* ignore */ } return v; }
  function choose(sw, value) {
    if (sw[1]() === value) return;
    box.classList.add('p3-switching');
    setTimeout(function () {
      sw[2](value);
      try { localStorage.setItem(sw[3], value); } catch (e) { /* ignore */ }
      var first = metal !== 'steel' && !others[metal].plant;
      applyRoute();
      if (first) applyTheme(); else renderOnce();    // new materials take the light or dark setting too
      box.classList.remove('p3-switching');
    }, reduceMotion ? 0 : 180);
  }
  SWITCHES.forEach(function (sw) {
    var btns = Array.prototype.slice.call(box.querySelectorAll('.p3-bar button[' + sw[0] + ']'));   // only the switches: the casting machines carry a data-cast mark too
    btns.forEach(function (b, i) {
      b.addEventListener('click', function (ev) { ev.stopPropagation(); choose(sw, b.getAttribute(sw[0])); });
      b.addEventListener('keydown', function (ev) {                                        // arrow keys move between the choices
        var d = ev.key === 'ArrowRight' || ev.key === 'ArrowDown' ? 1 : ev.key === 'ArrowLeft' || ev.key === 'ArrowUp' ? -1 : 0;
        if (!d) return;
        ev.preventDefault();
        var o = btns[(i + d + btns.length) % btns.length]; o.focus(); choose(sw, o.getAttribute(sw[0]));
      });
    });
  });

  /* ======================================================================
     light / dark
     ====================================================================== */
  var glowBoost = 1, smokeBoost = 1;
  var bgCanvas = makeCanvas(4, 256, function () {});
  var bgTex = new THREE.CanvasTexture(bgCanvas); bgTex.encoding = THREE.sRGBEncoding;
  world.background = bgTex;
  world.fog = new THREE.Fog(0xdfe5ea, 112, 300);
  function applyTheme() {
    var dark = root.getAttribute('data-theme') === 'dark';
    var g = bgCanvas.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
    if (dark) { gr.addColorStop(0, '#0a1019'); gr.addColorStop(0.55, '#16202c'); gr.addColorStop(0.8, '#2a2522'); gr.addColorStop(1, '#1b1a1a'); }
    else { gr.addColorStop(0, '#a9bfd2'); gr.addColorStop(0.55, '#d8e2ea'); gr.addColorStop(0.8, '#ebe7df'); gr.addColorStop(1, '#d9d5cc'); }
    g.fillStyle = gr; g.fillRect(0, 0, 4, 256); bgTex.needsUpdate = true;
    world.fog.color.set(dark ? 0x1d2530 : 0xdce3e9);
    hemi.intensity = dark ? 0.22 : 0.42;
    hemi.color.set(dark ? 0x9fb4d8 : 0xe2ebf3);
    sun.intensity = dark ? 0.5 : 1.55;
    sun.color.set(dark ? 0xa9bce0 : 0xfff0dc);
    renderer.toneMappingExposure = dark ? 1.05 : 0.92;
    allMats.forEach(function (m) { m.envMapIntensity = dark ? 0.22 : 0.5; });
    glowBoost = dark ? 1.25 : 0.85; smokeBoost = dark ? 0.55 : 1;
    renderOnce();
  }
  new MutationObserver(applyTheme).observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  /* ======================================================================
     size, camera sway, render loop
     ====================================================================== */
  var W = 0, H = 0;
  function resize() {
    W = Math.max(1, box.clientWidth); H = Math.max(1, box.clientHeight);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    var dist = CAM.distanceTo(LOOK);
    var hHalf = Math.atan(HALF_W / dist);
    camera.fov = 2 * Math.atan(Math.tan(hHalf) / camera.aspect) * 180 / Math.PI;
    camera.updateProjectionMatrix();
    measureChips();
    renderOnce();
  }
  var sway = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener('pointermove', function (ev) {
    if (reduceMotion || ev.pointerType === 'touch') return;      // a finger scrolls the page: keep the machines still under it
    var r = box.getBoundingClientRect();
    sway.tx = Math.max(-1, Math.min(1, (ev.clientX - (r.left + r.width / 2)) / (r.width / 2)));
    sway.ty = Math.max(-1, Math.min(1, (ev.clientY - (r.top + r.height / 2)) / (r.height / 2)));
  }, { passive: true });
  function placeCamera() {
    sway.x += (sway.tx - sway.x) * 0.05; sway.y += (sway.ty - sway.y) * 0.05;
    if (closeUp) { camera.position.copy(closeUp[0]); camera.lookAt(closeUp[1]); return; }
    camera.position.set(CAM.x + sway.x * 5, CAM.y - sway.y * 2.5, CAM.z);
    camera.lookAt(LOOK);
  }
  var closeUp = null;

  var running = false, raf = 0, last = 0, drawn = 0;
  function renderOnce() {
    if (!W || broken) return;
    if (effort) renderer.shadowMap.needsUpdate = !running || drawn++ % 5 === 0;
    placeCamera(); if (metal === 'steel') update(simTime); else updateOther(simTime);
    renderer.render(world, camera); placeTags();
  }
  function frame(now) {
    raf = 0;
    if (!running) return;
    if (effort && now - last < 30) { raf = requestAnimationFrame(frame); return; }      // 30 pictures a second are enough on a phone
    var dt = Math.min(0.1, (now - last) / 1000); last = now;
    simTime += dt;
    renderOnce();
    raf = requestAnimationFrame(frame);
  }
  var wanted = false, onScreen = true;
  function sync() {
    var go = wanted && onScreen && !document.hidden && !reduceMotion;
    if (go && !running) { running = true; last = performance.now(); if (!raf) raf = requestAnimationFrame(frame); }
    if (!go) running = false;
  }
  document.addEventListener('visibilitychange', function () {
    sync();
    if (document.hidden || !wanted) return;
    if (broken) repair(); else if (!running) renderOnce();
  });
  if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { onScreen = es[0].isIntersecting; sync(); }).observe(box);
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(box);
  else window.addEventListener('resize', resize);
  /* ---------- the graphics stopped ----------
     Phones take the graphics memory away when it runs short, or while another app is open. The picture is then gone for
     good, so start it again on a fresh canvas, with less work each time. Only if that keeps failing, the drawn plant
     takes over. Everything else (machines, route, clock of the heat) is still in memory and carries on. */
  var broken = false, tries = 0, repairTimer = 0;
  function graphicsStopped(ev) {
    if (ev.target !== renderer.domElement || broken) return;
    broken = true;
    box.classList.remove('is-ready');                 // shows "Loading the plant…"
    clearTimeout(repairTimer);
    repairTimer = setTimeout(repair, 300);
  }
  function repair() {
    clearTimeout(repairTimer);
    if (!broken || document.hidden) return;           // in the background: wait until the page is looked at again
    if (++tries > 4) { fail(); return; }
    effort = Math.min(3, Math.max(effort, 1) + 1);
    var old = renderer;
    old.domElement.removeEventListener('webglcontextlost', graphicsStopped);
    old.domElement.remove();
    try {
      if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
      sun.shadow.mapSize.setScalar(1024);
      old.dispose();
      makeRenderer();
    } catch (e) { repairTimer = setTimeout(repair, 1500 * tries); return; }
    broken = false;
    applyTheme();
    resize();
    if (wanted) box.classList.add('is-ready');
    setTimeout(function () { if (!broken) tries = 0; }, 60000);
  }

  linkTags();
  applyRoute();
  applyTheme();
  resize();

  window.M4Plant3D = {
    start: function () { wanted = true; resize(); if (broken) repair(); else box.classList.add('is-ready'); sync(); },
    stop: function () { wanted = false; sync(); },
    // for testing: jump to a moment of the heat
    at: function (t) { simTime = t; renderOnce(); },
    // for testing: look from a point at a point (no arguments = back to normal)
    look: function (p, l) { closeUp = p ? [new THREE.Vector3(p[0], p[1], p[2]), new THREE.Vector3(l[0], l[1], l[2])] : null; renderOnce(); }
  };
})();
