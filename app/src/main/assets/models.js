/* Пайка — 3D модели устройств (three.js). Начало координат модуля — центр его нижней грани. */
(function (root) {
  'use strict';
  var T = root.THREE;
  var V = function (x, y, z) { return new T.Vector3(x, y, z); };

  /* ---------- помощники ---------- */
  function mm(color, o) {
    o = o || {};
    var p = { color: color, roughness: o.r == null ? 0.6 : o.r, metalness: o.m || 0 };
    if (o.e != null) p.emissive = o.e;
    if (o.a != null) { p.transparent = true; p.opacity = o.a; }
    if (o.map) { p.map = o.map; p.color = 0xffffff; }
    return new T.MeshStandardMaterial(p);
  }
  function mesh(geo, color, o, x, y, z) {
    var m = new T.Mesh(geo, mm(color, o));
    m.position.set(x || 0, y || 0, z || 0);
    return m;
  }
  function bx(w, h, d, color, o, x, y, z) { return mesh(new T.BoxGeometry(w, h, d), color, o, x, y, z); }
  function cy(r, h, color, o, x, y, z, seg, rb) { return mesh(new T.CylinderGeometry(r, rb == null ? r : rb, h, seg || 18), color, o, x, y, z); }
  function G(x, y, z) { var g = new T.Group(); g.position.set(x || 0, y || 0, z || 0); return g; }
  function tex(w, h, fn) {
    if (typeof document === 'undefined') return null;
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    fn(c.getContext('2d'), w, h);
    return new T.CanvasTexture(c);
  }
  function plateXZ(w, d, map, x, y, z, ry) {
    var m = new T.Mesh(new T.PlaneGeometry(w, d), mm(0xffffff, { map: map, r: 0.7 }));
    m.rotation.x = -Math.PI / 2; m.position.set(x || 0, y || 0, z || 0); if (ry) m.rotation.z = ry;
    return m;
  }
  function plateXY(w, h, map, x, y, z, flip) {
    var m = new T.Mesh(new T.PlaneGeometry(w, h), mm(0xffffff, { map: map, r: 0.7 }));
    m.position.set(x || 0, y || 0, z || 0); if (flip) m.rotation.y = Math.PI;
    return m;
  }
  function rnd(seed) {
    var a = seed >>> 0;
    return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }


  /* призма по выпуклому многоугольнику в плоскости XZ, от y0 до y1 */
  function prism(poly, y0, y1, color, o) {
    var area = 0, n = poly.length, i;
    for (i = 0; i < n; i++) { var a = poly[i], b = poly[(i + 1) % n]; area += a[0] * b[1] - b[0] * a[1]; }
    var P = area > 0 ? poly.slice().reverse() : poly.slice(); /* порядок для нормали +y */
    var pos = [];
    function tri(a, b, c) { pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); }
    for (i = 1; i < n - 1; i++) {
      tri([P[0][0], y1, P[0][1]], [P[i][0], y1, P[i][1]], [P[i + 1][0], y1, P[i + 1][1]]);
      tri([P[0][0], y0, P[0][1]], [P[i + 1][0], y0, P[i + 1][1]], [P[i][0], y0, P[i][1]]);
    }
    for (i = 0; i < n; i++) {
      var p = P[i], q = P[(i + 1) % n];
      tri([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]]);
      tri([p[0], y0, p[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]);
    }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    var mesh = new T.Mesh(g, mm(color, o));
    mesh.material.side = T.DoubleSide;
    return mesh;
  }


  /* скошенный параллелепипед: верх сдвинут по z на dz (профиль — параллелограмм) */
  function slant(w, h, d, dz, color, o, x, y, z) {
    var hw = w / 2, hd = d / 2, V8 = [[-hw, 0, -hd], [hw, 0, -hd], [hw, 0, hd], [-hw, 0, hd], [-hw, h, -hd + dz], [hw, h, -hd + dz], [hw, h, hd + dz], [-hw, h, hd + dz]];
    var F = [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [3, 7, 6], [3, 6, 2], [0, 4, 7], [0, 7, 3], [1, 2, 6], [1, 6, 5]];
    var pos = [];
    F.forEach(function (f) { f.forEach(function (i) { pos.push(V8[i][0], V8[i][1], V8[i][2]); }); });
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.computeVertexNormals();
    var me = new T.Mesh(g, mm(color, o));
    me.material.side = T.DoubleSide;
    me.position.set(x || 0, y || 0, z || 0);
    return me;
  }

  /* этикетка */
  function labelTex(lines, bg, fg, w, h) {
    return tex(w || 256, h || 128, function (c, W, H) {
      c.fillStyle = bg; c.fillRect(0, 0, W, H);
      c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle';
      lines.forEach(function (ln, i) {
        c.font = 'bold ' + Math.round(H * (ln.s || 0.3)) + 'px sans-serif';
        c.fillStyle = ln.c || fg;
        c.fillText(ln.t, W / 2, H * (ln.y || (0.3 + i * 0.4)));
      });
    });
  }

  /* крепёж: винт или защёлка */
  function fastener(type, x, y, z) {
    var g = G(x, y, z);
    if (type === 'clip') {
      g.add(bx(0.035, 0.07, 0.075, 0xf2f2f2, { r: 0.5 }, 0, 0.035, 0));
      g.add(bx(0.045, 0.012, 0.09, 0xd8d8d8, { r: 0.5 }, 0, 0.075, 0));
    } else if (type === 'thumb') {
      g.add(cy(0.075, 0.05, 0xc9ced6, { m: 0.9, r: 0.25 }, 0, 0.025, 0, 14));
      g.add(cy(0.05, 0.04, 0x2b2e34, { r: 0.4 }, 0, 0.065, 0, 10));
    } else {
      g.add(cy(0.05, 0.025, 0xc2c7cf, { m: 0.9, r: 0.3 }, 0, 0.0125, 0, 10));
      g.add(bx(0.07, 0.008, 0.012, 0x23262b, { r: 0.5 }, 0, 0.028, 0));
      g.add(bx(0.012, 0.008, 0.07, 0x23262b, { r: 0.5 }, 0, 0.028, 0));
    }
    return g;
  }

  /* ---------- внешний вид деталей по статусу ---------- */
  var LOOK = { burnt: [0x120f0d, 0.85, 0x3a1200], dust: [0x8c8a84, 0.55, 0], corrode: [0x4f9a86, 0.5, 0], mold: [0x6a8a3a, 0.6, 0], bloat: [0x6a4a2a, 0.5, 0] };
  function applyLook(root, vis, kind) {
    root.traverse(function (o) {
      if (!o.isMesh || !o.material || !o.material.color) return;
      if (o.userData.c0 === undefined) o.userData.c0 = o.material.color.getHex();
      if (o.userData.noTint) return;
      var base = new T.Color(o.userData.c0), L = LOOK[vis];
      if (L) base.lerp(new T.Color(L[0]), L[1]);
      o.material.color.copy(base);
      if (o.material.emissive && !o.userData.glow) o.material.emissive.setHex(L ? L[2] : 0);
    });
    root.scale.y = (vis === 'bloat' && kind === 'cap') ? 1.5 : 1;
  }

  /* ---------- мелкие детали на платах ---------- */
  function mkComp(part, face) {
    var g = G(), main, ex = [], k = part.kind;
    if (face === 'bottom') {
      if (k === 'board') {
        main = bx(0.5, 0.012, 0.3, 0x8a5a20, { r: 0.4 }, 0, 0.006, 0);
        for (var i = 0; i < 5; i++) ex.push(bx(0.46, 0.008, 0.018, 0xd0a050, { m: 0.8, r: 0.3 }, 0, 0.016, -0.11 + i * 0.055));
      } else {
        main = bx(0.34, 0.01, 0.12, 0x20252b, { r: 0.6 }, 0, 0.005, 0);
        for (var j = 0; j < 6; j++) ex.push(cy(0.024, 0.03, 0xb8bcc4, { m: 0.9, r: 0.3 }, -0.14 + j * 0.056, 0.02, 0, 8));
      }
    } else {
      switch (k) {
        case 'cap': main = cy(0.09, 0.22, 0x2a4aa0, {}, 0, 0.11, 0, 16); ex.push(cy(0.085, 0.012, 0xc9ced6, { m: 0.8, r: 0.3 }, 0, 0.226, 0, 16)); break;
        case 'res': main = bx(0.26, 0.07, 0.09, 0xc9a46a, {}, 0, 0.05, 0); break;
        case 'trans': main = bx(0.14, 0.12, 0.1, 0x202225, {}, 0, 0.06, 0); break;
        case 'chip': main = bx(0.36, 0.06, 0.36, 0x16181c, {}, 0, 0.04, 0); ex.push(bx(0.04, 0.012, 0.04, 0x888888, {}, -0.12, 0.075, -0.12)); break;
        case 'conn': main = bx(0.34, 0.14, 0.16, 0xcfcfcf, { m: 0.7, r: 0.35 }, 0, 0.07, 0); break;
        case 'fuse': main = cy(0.045, 0.24, 0xcfe8ff, { r: 0.15 }, 0, 0.05, 0, 12); main.rotation.z = Math.PI / 2; break;
        case 'cell': main = cy(0.14, 0.05, 0xc0c0c0, { m: 0.9, r: 0.3 }, 0, 0.03, 0, 20); break;
        default: main = bx(0.46, 0.02, 0.28, 0x14501f, {}, 0, 0.015, 0);
      }
    }
    g.add(main); ex.forEach(function (e) { g.add(e); });
    g.scale.set(0.8, 0.8, 0.8);
    return g;
  }

  /* ---------- плата ---------- */
  function mkBoard(w, d, pcb, decorSeed, o) {
    o = o || {};
    var g = G(), r = rnd(decorSeed);
    g.add(bx(w, 0.035, d, pcb, { r: 0.55 }, 0, 0, 0));
    /* случайный SMD-декор сверху */
    var n = o.decor || 22;
    for (var i = 0; i < n; i++) {
      var x = (r() - 0.5) * (w - 0.1), z = (r() - 0.5) * (d - 0.1), t = r();
      if (o.keep && o.keep(x, z)) continue;
      if (t < 0.45) g.add(bx(0.05 + r() * 0.05, 0.03, 0.035, 0x1a1a1c, {}, x, 0.03, z));
      else if (t < 0.75) g.add(cy(0.03, 0.05 + r() * 0.03, r() < 0.5 ? 0xb8bcc4 : 0x2a2c30, { m: 0.5 }, x, 0.04, z, 8));
      else g.add(bx(0.1, 0.035, 0.1, 0x101114, {}, x, 0.033, z));
    }
    /* нижняя сторона: дорожки */
    for (var k = 0; k < 6; k++) g.add(bx(w * 0.5, 0.004, 0.012, 0xd0a050, { m: 0.7, r: 0.3 }, (r() - 0.5) * w * 0.4, -0.02, (r() - 0.5) * (d - 0.2)));
    return g;
  }

  /* ---------- модули ---------- */
  function mkHDD35() {
    var g = G();
    g.add(bx(0.74, 0.13, 0.5, 0xb9bec6, { m: 0.7, r: 0.35 }, 0, 0.065, 0));
    g.add(plateXZ(0.5, 0.34, labelTex([{ t: 'WD Blue', y: 0.3, s: 0.25, c: '#1a56b0' }, { t: '1 TB  3.5"', y: 0.6, s: 0.16 }, { t: 'SATA 6Gb/s', y: 0.82, s: 0.12 }], '#e9edf2', '#222', 256, 170), 0.04, 0.131, 0));
    g.add(bx(0.18, 0.02, 0.5, 0x1d2a20, {}, -0.36, 0.01, 0));
    return { g: g, f: [[-0.3, 0.131, -0.2], [0.3, 0.131, -0.2], [-0.3, 0.131, 0.2], [0.3, 0.131, 0.2]] };
  }
  function mkHDD25() {
    var g = G();
    g.add(bx(0.7, 0.07, 0.46, 0xaeb4bd, { m: 0.7, r: 0.35 }, 0, 0.035, 0));
    g.add(plateXZ(0.46, 0.3, labelTex([{ t: 'HDD 500GB', y: 0.35, s: 0.22 }, { t: '2.5" SATA', y: 0.7, s: 0.16 }], '#dfe3e8', '#222', 256, 170), 0.03, 0.071, 0));
    return { g: g, f: [[-0.3, 0.071, -0.17], [0.3, 0.071, 0.17]] };
  }
  function mkM2() {
    var g = G();
    g.add(bx(0.62, 0.014, 0.17, 0x1f6b3a, {}, 0, 0.007, 0));
    g.add(bx(0.1, 0.012, 0.09, 0x111113, {}, -0.1, 0.02, 0));
    g.add(bx(0.1, 0.012, 0.09, 0x111113, {}, 0.05, 0.02, 0));
    g.add(bx(0.12, 0.012, 0.1, 0x111113, {}, 0.2, 0.02, 0));
    g.add(bx(0.05, 0.01, 0.15, 0xd4a84a, { m: 0.8 }, -0.29, 0.005, 0));
    return { g: g, f: [[0.3, 0.02, 0]] };
  }
  function mkDIMM() {
    var g = G();
    [-0.035, 0.035].forEach(function (z) {
      g.add(bx(0.62, 0.16, 0.012, 0x1f6b3a, { r: 0.5 }, 0, 0.08, z));
      for (var i = 0; i < 4; i++) g.add(bx(0.09, 0.06, 0.008, 0x0c0c0e, {}, -0.2 + i * 0.13, 0.09, z + (z < 0 ? -0.008 : 0.008)));
      g.add(bx(0.6, 0.014, 0.016, 0xd4a84a, { m: 0.8, r: 0.3 }, 0, 0.007, z));
    });
    return { g: g, f: [[-0.33, 0, 0, 'clip'], [0.33, 0, 0, 'clip']] };
  }
  function mkSODIMM() {
    var g = G();
    g.add(bx(0.5, 0.014, 0.2, 0x1f6b3a, {}, 0, 0.007, 0));
    for (var i = 0; i < 4; i++) g.add(bx(0.07, 0.012, 0.07, 0x0c0c0e, {}, -0.17 + i * 0.11, 0.02, 0));
    g.add(bx(0.4, 0.008, 0.012, 0xd4a84a, { m: 0.8 }, 0, 0.004, 0.1));
    return { g: g, f: [[-0.28, 0.0, 0, 'clip'], [0.28, 0.0, 0, 'clip']] };
  }
  function mkGPU() {
    var g = G();
    g.add(bx(0.42, 0.5, 1.25, 0x1a1c20, { r: 0.5 }, 0, 0.3, 0));
    g.add(bx(0.43, 0.04, 1.22, 0x24272d, { r: 0.4 }, 0, 0.56, 0));
    g.add(plateXZ(0.34, 0.2, labelTex([{ t: 'GIGABYTE', y: 0.5, s: 0.4, c: '#e8eef5' }], '#2c3036', '#e8eef5', 256, 128), 0, 0.582, 0.12));
    g.add(bx(0.12, 0.02, 0.5, 0x3a3f47, {}, 0.11, 0.585, -0.35));
    g.add(bx(0.4, 0.52, 0.03, 0xb8bec7, { m: 0.8, r: 0.3 }, 0, 0.3, -0.64));
    [0.14, 0.3, 0.46].forEach(function (y) { g.add(bx(0.14, 0.06, 0.04, 0x050505, {}, -0.02, y, -0.655)); });
    g.add(bx(0.06, 0.06, 0.45, 0xd4a84a, { m: 0.8, r: 0.3 }, 0, 0.03, -0.35));
    g.add(bx(0.05, 0.05, 0.3, 0x08080a, {}, 0.12, 0.6, 0.45));
    return { g: g, f: [[0.1, 0.585, -0.64], [-0.1, 0.585, -0.64]] };
  }
  function mkPSU(label) {
    var g = G();
    g.add(bx(0.43, 0.75, 0.7, 0x17191d, { r: 0.5 }, 0, 0.375, 0));
    g.add(plateXZ(0.4, 0.5, labelTex([{ t: label || 'APX 550', y: 0.3, s: 0.28, c: '#cfd6df' }, { t: '80+ BRONZE', y: 0.62, s: 0.14, c: '#9aa4b2' }], '#17191d', '#cfd6df', 256, 256), 0, 0.752, 0));
    for (var i = 0; i < 4; i++) g.add(cy(0.022, 0.55, 0x0c0c0e, {}, 0.5 + 0.02, 0.18 + i * 0.1, -0.12 + i * 0.05, 8)).rotation.z = Math.PI / 2;
    return { g: g, f: [[-0.15, 0.752, -0.28], [0.15, 0.752, -0.28], [-0.15, 0.752, 0.28], [0.15, 0.752, 0.28]] };
  }
  function mkFanBlades(r, n, color) {
    var g = G();
    g.add(cy(r * 0.28, 0.05, 0x1c1e22, {}, 0, 0, 0, 14));
    for (var i = 0; i < n; i++) {
      var b = bx(r * 0.7, 0.012, r * 0.32, color, { r: 0.5 }, r * 0.55, 0, 0);
      var holder = G(); holder.rotation.y = i * (Math.PI * 2 / n); holder.add(b); b.rotation.x = 0.35;
      g.add(holder);
    }
    return g;
  }
  function mkTowerCooler() {
    var g = G();
    g.add(bx(0.7, 0.03, 0.4, 0x8a8f99, { m: 0.8, r: 0.3 }, 0, 0.015, 0));
    [-0.2, -0.07, 0.07, 0.2].forEach(function (x) { g.add(cy(0.025, 0.6, 0xb87333, { m: 0.8, r: 0.3 }, x, 0.33, 0, 8)); });
    for (var i = 0; i < 16; i++) g.add(bx(0.55, 0.012, 0.3, 0xa4aab3, { m: 0.7, r: 0.35 }, 0, 0.07 + i * 0.038, 0));
    g.add(bx(0.5, 0.02, 0.28, 0x1a1b1f, { r: 0.4 }, 0, 0.68, 0));
    [0.2, -0.2].forEach(function (z) {
      var f = G(0, 0.36, z);
      f.add(bx(0.62, 0.62, 0.1, 0x141518, { r: 0.5 }, 0, 0, 0));
      var bl = mkFanBlades(0.27, 7, 0x2b3037); bl.rotation.x = Math.PI / 2; f.add(bl);
      f.add(cy(0.28, 0.02, 0x3a6bff, { e: 0x3a6bff, r: 0.4 }, 0, 0, z > 0 ? 0.045 : -0.045, 24)).rotation.x = Math.PI / 2;
      f.children[f.children.length - 1].userData.glow = true;
      f.userData.spin = bl;
      g.add(f);
    });
    return { g: g, f: [[-0.33, 0.03, -0.1, 'screw'], [0.33, 0.03, -0.1, 'screw'], [-0.33, 0.03, 0.1, 'screw'], [0.33, 0.03, 0.1, 'screw']] };
  }
  function mkCPU() {
    var g = G();
    g.add(bx(0.34, 0.02, 0.34, 0x9aa0a8, { m: 0.7 }, 0, 0.01, 0));
    g.add(bx(0.26, 0.03, 0.26, 0xc7ccd4, { m: 0.9, r: 0.25 }, 0, 0.035, 0));
    g.add(plateXZ(0.2, 0.12, labelTex([{ t: 'CPU', y: 0.5, s: 0.5, c: '#444' }], '#c7ccd4', '#444', 128, 64), 0, 0.0505, 0));
    return { g: g, f: [] };
  }
  function mkCMOS() {
    var g = G();
    g.add(bx(0.2, 0.05, 0.2, 0x111214, {}, 0, 0.025, 0));
    g.add(cy(0.13, 0.03, 0xc0c4cc, { m: 0.9, r: 0.3 }, 0, 0.065, 0, 20));
    return { g: g, f: [] };
  }
  function mkJack() {
    var g = G();
    g.add(bx(0.22, 0.17, 0.14, 0x151515, { r: 0.5 }, 0, 0.085, 0));
    g.add(bx(0.14, 0.09, 0.02, 0x050505, {}, 0, 0.09, 0.075));
    g.add(bx(0.03, 0.03, 0.02, 0xc2c7cf, { m: 0.9 }, 0, 0.1, 0.085));
    return { g: g, f: [[-0.1, 0.17, 0], [0.1, 0.17, 0]] };
  }
  function mkDCJack() {
    var g = G();
    g.add(bx(0.2, 0.12, 0.2, 0x1a1a1a, { r: 0.5 }, 0, 0.06, 0));
    g.add(cy(0.06, 0.03, 0x050505, {}, 0, 0.125, 0, 14));
    g.add(cy(0.015, 0.05, 0xc2c7cf, { m: 0.9 }, 0, 0.14, 0, 8));
    return { g: g, f: [[-0.08, 0.12, 0.08], [0.08, 0.12, -0.08]] };
  }
  function mkRibbon(len, color) {
    var g = G();
    g.add(bx(len, 0.008, 0.11, color || 0xd8c8a0, { r: 0.6 }, 0, 0.004, 0));
    g.add(bx(0.08, 0.03, 0.13, 0x1a1a1a, {}, -len / 2 + 0.04, 0.02, 0));
    g.add(bx(0.08, 0.03, 0.13, 0x1a1a1a, {}, len / 2 - 0.04, 0.02, 0));
    return { g: g, f: [[0, 0.012, 0]] };
  }
  function mkSpeaker(r, fastN) {
    var g = G();
    g.add(cy(r, 0.1, 0x1c1d21, { r: 0.5 }, 0, 0.05, 0, 22));
    g.add(cy(r * 0.72, 0.02, 0x444850, { r: 0.7 }, 0, 0.105, 0, 22));
    g.add(cy(r * 0.3, 0.04, 0x15161a, {}, 0, 0.12, 0, 14));
    g.add(bx(0.05, 0.04, 0.08, 0xc03030, {}, r + 0.03, 0.04, 0));
    var f = [], n = fastN || 1;
    for (var i = 0; i < n; i++) { var a = (i / n) * Math.PI * 2 + Math.PI / 4; f.push([Math.cos(a) * r * 0.88, 0.101, Math.sin(a) * r * 0.88]); }
    return { g: g, f: f };
  }
  function mkBattery(w, d) {
    var g = G();
    g.add(bx(w, 0.07, d, 0x23262b, { r: 0.5 }, 0, 0.035, 0));
    g.add(plateXZ(w * 0.7, d * 0.6, labelTex([{ t: 'Li-ion 4-cell', y: 0.35, s: 0.2, c: '#cfd6df' }, { t: '11.4V 53Wh', y: 0.7, s: 0.16, c: '#9aa4b2' }], '#23262b', '#cfd6df', 256, 128), 0, 0.0715, 0));
    return { g: g, f: [[-w / 2 + 0.1, 0.075, 0], [w / 2 - 0.1, 0.075, 0], [0, 0.075, d / 2 - 0.07]] };
  }
  function mkLaptopCooler() {
    var g = G();
    [-0.68, 0.68].forEach(function (x) {
      g.add(cy(0.3, 0.07, 0x1a1c20, { r: 0.5 }, x, 0.035, 0, 24));
      var b = mkFanBlades(0.27, 9, 0x30343b); b.position.set(x, 0.07, 0); g.add(b);
      g.add(bx(0.55, 0.1, 0.12, 0xa4aab3, { m: 0.7, r: 0.35 }, x * 1.08, 0.05, -0.38));
    });
    g.add(bx(0.8, 0.02, 0.5, 0xb0b5bd, { m: 0.8, r: 0.3 }, 0, 0.01, 0));
    [-0.1, 0.0, 0.1].forEach(function (z) { g.add(cy(0.022, 1.3, 0xb87333, { m: 0.8, r: 0.3 }, 0, 0.035, z, 8)).rotation.z = Math.PI / 2; });
    return { g: g, f: [[-0.38, 0.021, 0.2], [0.38, 0.021, 0.2], [-0.38, 0.021, -0.2], [0.38, 0.021, -0.2], [-0.68, 0.075, 0.3], [0.68, 0.075, 0.3]] };
  }
  function mkBlower() {
    var g = G();
    g.add(bx(0.9, 0.07, 0.7, 0xa4aab3, { m: 0.7, r: 0.35 }, 0, 0.035, 0));
    for (var i = 0; i < 6; i++) g.add(bx(0.8, 0.02, 0.025, 0x6b7078, { m: 0.6 }, 0, 0.075, -0.25 + i * 0.1));
    g.add(cy(0.4, 0.1, 0x1c1e22, { r: 0.5 }, 0.65, 0.05, 0, 26));
    var b = mkFanBlades(0.34, 11, 0x2d3036); b.position.set(0.65, 0.1, 0); g.add(b);
    return { g: g, f: [[-0.4, 0.075, -0.3], [0.4, 0.075, -0.3], [-0.4, 0.075, 0.3], [0.4, 0.075, 0.3]] };
  }
  function mkDrive() {
    var g = G();
    g.add(bx(1.15, 0.14, 1.1, 0xa9afb8, { m: 0.7, r: 0.35 }, 0, 0.07, 0));
    g.add(bx(1.0, 0.02, 0.9, 0x8c929b, { m: 0.6 }, 0, 0.145, 0));
    g.add(cy(0.3, 0.015, 0x222326, { m: 0.5 }, 0.05, 0.155, -0.05, 24));
    g.add(bx(1.15, 0.12, 0.04, 0x0d0e10, {}, 0, 0.07, 0.56));
    return { g: g, f: [[-0.5, 0.155, -0.45], [0.5, 0.155, -0.45], [0, 0.155, 0.45]] };
  }
  function mkPSUsmall(w, d, label) {
    var g = G();
    g.add(bx(w, 0.2, d, 0xdfe3e8, { r: 0.5 }, 0, 0.1, 0));
    g.add(plateXZ(w * 0.7, d * 0.5, labelTex([{ t: label || 'APS-330', y: 0.4, s: 0.22, c: '#333' }, { t: '12V 21A', y: 0.75, s: 0.16, c: '#555' }], '#dfe3e8', '#333', 256, 128), 0, 0.201, 0));
    return { g: g, f: [[-w / 2 + 0.1, 0.201, -d / 2 + 0.1], [w / 2 - 0.1, 0.201, -d / 2 + 0.1], [0, 0.201, d / 2 - 0.1]] };
  }
  function mkGDDR() {
    var g = G(), r = rnd(5);
    [[-0.38, -0.32], [-0.38, 0.32], [0.38, -0.32], [0.38, 0.32], [0, -0.45], [0, 0.45], [-0.5, 0], [0.5, 0]].forEach(function (p) {
      g.add(bx(0.17, 0.035, 0.17, 0x101012, {}, p[0], 0.0175, p[1]));
    });
    return { g: g, f: [] };
  }
  function mkAPU() {
    var g = G();
    g.add(bx(0.5, 0.03, 0.5, 0x2b2f36, { r: 0.5 }, 0, 0.015, 0));
    g.add(bx(0.4, 0.03, 0.4, 0xc7ccd4, { m: 0.9, r: 0.25 }, 0, 0.045, 0));
    return { g: g, f: [] };
  }
  function mkLensInner() {
    var g = G();
    g.add(cy(0.38, 0.45, 0x14151a, { r: 0.4, m: 0.3 }, 0, 0.225, 0, 28));
    g.add(cy(0.3, 0.02, 0x274a85, { r: 0.1, m: 0.6 }, 0, 0.46, 0, 24));
    g.add(cy(0.2, 0.02, 0x0e1a33, { r: 0.1, m: 0.6 }, 0, 0.475, 0, 24));
    return { g: g, f: [[0.3, 0.455, 0.0], [-0.15, 0.455, 0.26], [-0.15, 0.455, -0.26]] };
  }
  function mkSensor() {
    var g = G();
    g.add(bx(0.62, 0.04, 0.46, 0x1f6b3a, { r: 0.5 }, 0, 0.02, 0));
    g.add(bx(0.42, 0.015, 0.3, 0x1a2a55, { r: 0.1, m: 0.5 }, 0, 0.0475, 0));
    g.add(bx(0.44, 0.01, 0.32, 0x9aa0a8, { m: 0.8 }, 0, 0.03, 0));
    return { g: g, f: [[-0.27, 0.042, -0.19], [0.27, 0.042, -0.19], [-0.27, 0.042, 0.19], [0.27, 0.042, 0.19]] };
  }
  function mkButton() {
    var g = G();
    g.add(cy(0.09, 0.08, 0x3a3d44, { r: 0.4 }, 0, 0.04, 0, 16));
    g.add(cy(0.06, 0.09, 0xc93030, { r: 0.4 }, 0, 0.1, 0, 14));
    g.add(cy(0.04, 0.012, 0xcfd3da, { m: 0.8 }, 0, 0.152, 0, 12));
    return { g: g, f: [[0.08, 0.082, 0]] };
  }
  function mkBattBay(w, d, h) {
    var g = G();
    g.add(bx(w, h, d, 0x2b2b2b, { r: 0.6 }, 0, h / 2, 0));
    g.add(bx(w * 0.8, 0.02, d * 0.7, 0x151515, {}, 0, h + 0.005, 0));
    g.add(bx(0.05, 0.03, d * 0.5, 0xd4a84a, { m: 0.8 }, -w / 2 + 0.06, h + 0.02, 0));
    g.add(bx(0.05, 0.03, d * 0.5, 0xd4a84a, { m: 0.8 }, w / 2 - 0.06, h + 0.02, 0));
    return { g: g, f: [[-w / 2 + 0.07, h + 0.005, d / 2 - 0.07], [w / 2 - 0.07, h + 0.005, d / 2 - 0.07]] };
  }
  function mkLiIon() {
    var g = G();
    g.add(bx(0.95, 0.3, 0.3, 0x2b2b2b, { r: 0.6 }, 0, 0.15, 0));
    g.add(cy(0.12, 0.8, 0x2b6bb5, { r: 0.4 }, 0, 0.19, 0, 18)).rotation.z = Math.PI / 2;
    g.add(bx(0.04, 0.02, 0.2, 0xd4a84a, { m: 0.8 }, -0.46, 0.31, 0));
    g.add(bx(0.04, 0.02, 0.2, 0xd4a84a, { m: 0.8 }, 0.46, 0.31, 0));
    return { g: g, f: [[-0.35, 0.305, 0.13], [0.35, 0.305, 0.13]] };
  }
  function mkFilmMech() {
    var g = G();
    [-0.72, 0.72].forEach(function (x, i) {
      g.add(cy(0.2, 0.55, i ? 0x3a3f46 : 0xb8bec7, { m: 0.8, r: 0.35 }, x, 0.275, 0, 20));
      g.add(cy(0.06, 0.62, 0xe8e8e8, { r: 0.4 }, x, 0.31, 0, 10));
    });
    g.add(bx(0.9, 0.12, 0.34, 0x9aa0a8, { m: 0.8, r: 0.3 }, 0, 0.06, 0));
    for (var i = 0; i < 4; i++) g.add(cy(0.09, 0.05, 0xd0a050, { m: 0.8, r: 0.35 }, -0.3 + i * 0.2, 0.145, 0, 14));
    return { g: g, f: [[-0.72, 0.64, 0], [0.72, 0.64, 0], [0, 0.15, 0.17]] };
  }
  function mkLensBarrel() {
    var g = G();
    var b = cy(0.4, 0.5, 0x2a2c31, { m: 0.5, r: 0.4 }, 0, 0, 0, 28);
    b.rotation.x = Math.PI / 2; g.add(b); b.position.set(0, 0.4, 0.45);
    var ring = cy(0.43, 0.08, 0xc2c7cf, { m: 0.9, r: 0.25 }, 0, 0.4, 0.78, 28); ring.rotation.x = Math.PI / 2; g.add(ring);
    var glass = cy(0.28, 0.03, 0x14233f, { m: 0.6, r: 0.1 }, 0, 0.4, 0.72, 24); glass.rotation.x = Math.PI / 2; g.add(glass);
    var inner = cy(0.25, 0.3, 0x15161a, { m: 0.3 }, 0, 0.4, 0.05, 24); inner.rotation.x = Math.PI / 2; g.add(inner);
    return { g: g, f: [[0.38, 0.4, 0.2, 'screw'], [-0.38, 0.4, 0.2, 'screw']] };
  }
  function mkWires() {
    var g = G();
    [0x2a62c9, 0xc93030, 0x222222].forEach(function (c, i) { g.add(bx(0.5, 0.025, 0.025, c, {}, 0, 0.0125, -0.04 + i * 0.04)); });
    g.add(bx(0.08, 0.06, 0.14, 0xd8d8d8, {}, -0.28, 0.03, 0));
    return { g: g, f: [[0.2, 0.03, 0.06]] };
  }
  function mkSmallBoardPSU() {
    var g = G();
    g.add(bx(0.5, 0.03, 0.34, 0x1f6b3a, {}, 0, 0.015, 0));
    g.add(cy(0.07, 0.14, 0x2a4aa0, {}, -0.12, 0.1, 0, 14));
    g.add(bx(0.14, 0.07, 0.1, 0x151515, {}, 0.1, 0.065, 0.05));
    g.add(bx(0.1, 0.09, 0.08, 0x8a8f99, { m: 0.6 }, 0.12, 0.075, -0.09));
    return { g: g, f: [[-0.22, 0.032, 0.14], [0.22, 0.032, -0.14]] };
  }

  var MAKERS = {
    hdd35: mkHDD35, hdd25: mkHDD25, m2: mkM2, dimm: mkDIMM, sodimm: mkSODIMM, gpu: mkGPU, psu: mkPSU, tower: mkTowerCooler,
    cpu: mkCPU, cmos: mkCMOS, jack: mkJack, dcjack: mkDCJack, lapcool: mkLaptopCooler, blower: mkBlower, drive: mkDrive, gddr: mkGDDR,
    apu: mkAPU, lensin: mkLensInner, sensor: mkSensor, button: mkButton, filmmech: mkFilmMech, lensbarrel: mkLensBarrel, wires: mkWires,
    smallpsu: mkSmallBoardPSU, liion: mkLiIon
  };

  /* ---------- текстуры устройств ---------- */
  function swirlTex(w, h) {
    return tex(w, h, function (c, W, H) {
      var g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#120a2a'); g.addColorStop(0.5, '#4a1f9a'); g.addColorStop(1, '#0a1230');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      for (var i = 0; i < 26; i++) {
        c.strokeStyle = 'hsla(' + (260 + i * 4) + ',90%,' + (45 + (i % 4) * 8) + '%,0.7)'; c.lineWidth = 2 + (i % 3);
        c.beginPath(); c.ellipse(W / 2, H / 2, W * (0.12 + i * 0.018), H * (0.08 + i * 0.016), i * 0.13, 0, 6.3); c.stroke();
      }
      c.strokeStyle = '#9fe8ff'; c.lineWidth = 4; c.beginPath(); c.moveTo(W / 2, H * 0.3); c.lineTo(W * 0.43, H * 0.42); c.lineTo(W * 0.45, H * 0.62); c.lineTo(W / 2, H * 0.7); c.lineTo(W * 0.55, H * 0.62); c.lineTo(W * 0.57, H * 0.42); c.closePath(); c.stroke();
    });
  }
  function keyboardTex() {
    return tex(512, 220, function (c, W, H) {
      c.fillStyle = '#0d0e11'; c.fillRect(0, 0, W, H);
      var cols = ['#ff3a4a', '#ffb020', '#3ad0ff', '#6a5aff', '#ff4ad0', '#4aff9a', '#e8e8f0'];
      for (var r = 0; r < 6; r++) for (var k = 0; k < 18; k++) {
        var hot = (r === 2 && k > 1 && k < 5) || (r === 3 && k < 4) || (r === 5 && k > 12 && k < 16);
        c.fillStyle = hot ? cols[(r + k) % cols.length] : '#17191f'; c.fillRect(12 + k * 27, 14 + r * 22, 23, 18);
        c.fillStyle = hot ? '#111' : cols[(k + r * 3) % cols.length]; c.fillRect(18 + k * 27, 21 + r * 22, 11, 3);
      }
      c.fillStyle = '#16181d'; c.fillRect(150, 150, 210, 64);
    });
  }
  function msiLogoTex() {
    return tex(128, 128, function (c, W, H) {
      c.fillStyle = '#17181b'; c.fillRect(0, 0, W, H);
      c.strokeStyle = '#e0302a'; c.lineWidth = 6; c.fillStyle = 'rgba(224,48,42,0.25)';
      c.beginPath(); c.moveTo(64, 14); c.lineTo(104, 28); c.lineTo(100, 78); c.lineTo(64, 112); c.lineTo(28, 78); c.lineTo(24, 28); c.closePath(); c.fill(); c.stroke();
      c.beginPath(); c.arc(64, 58, 16, 0, 6.3); c.stroke();
    });
  }
  function lcdTex() {
    return tex(256, 160, function (c, W, H) {
      c.fillStyle = '#05080c'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#0d2a4a'; c.fillRect(8, 8, W - 16, H - 16);
      c.fillStyle = '#9fe8ff'; c.font = 'bold 16px monospace'; c.fillText('1/250  F2.0  ISO 200', 18, 30);
      c.strokeStyle = '#ffffff55'; c.strokeRect(60, 50, 130, 80);
      c.fillStyle = '#ffffff'; c.font = '12px monospace'; c.fillText('JPG  3:2  [123]', 16, H - 18);
    });
  }
  function woodTex() {
    return tex(256, 128, function (c, W, H) {
      var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#b4561c'); g.addColorStop(1, '#7a3a14');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      for (var i = 0; i < 60; i++) { c.strokeStyle = 'rgba(' + (60 + (i % 5) * 12) + ',25,5,0.28)'; c.lineWidth = 1 + (i % 3); c.beginPath(); c.moveTo(0, i * 2.2); c.bezierCurveTo(W * 0.3, i * 2.2 + 5, W * 0.6, i * 2.2 - 5, W, i * 2.2 + 3); c.stroke(); }
    });
  }
  function meshTex() {
    return tex(128, 128, function (c, W, H) {
      c.fillStyle = '#0c0d10'; c.fillRect(0, 0, W, H);
      c.fillStyle = '#2a2d33';
      for (var y = 0; y < H; y += 4) for (var x = (y / 4) % 2 ? 2 : 0; x < W; x += 4) c.fillRect(x, y, 2, 2);
    });
  }
  function dirtTex() {
    return tex(256, 256, function (c, W, H) {
      c.fillStyle = '#5a4630'; c.fillRect(0, 0, W, H);
      var r = rnd(99);
      for (var i = 0; i < 420; i++) { c.fillStyle = 'rgba(' + (30 + r() * 60) + ',' + (25 + r() * 40) + ',' + (15 + r() * 25) + ',' + (0.25 + r() * 0.45) + ')'; c.beginPath(); c.arc(r() * W, r() * H, 2 + r() * 14, 0, 6.3); c.fill(); }
      for (var j = 0; j < 14; j++) { c.fillStyle = 'rgba(15,10,5,0.35)'; c.fillRect(r() * W, r() * H, 20 + r() * 50, 3 + r() * 6); }
    });
  }

  /* ---------- вентилятор корпуса ---------- */
  function caseFan(r, led) {
    var f = G();
    f.add(bx(2 * r + 0.04, 2 * r + 0.04, 0.1, 0x101114, { r: 0.5 }));
    var bl = mkFanBlades(r * 0.95, 9, 0x20232a); bl.rotation.x = Math.PI / 2; f.add(bl);
    var ring = cy(r * 0.97, 0.03, led, { e: led, r: 0.4 }, 0, 0, 0.04, 28); ring.rotation.x = Math.PI / 2; ring.userData.glow = true; f.add(ring);
    f.userData.spin = bl;
    return f;
  }

  /* ---------- общая сборка устройства ---------- */
  function boxWalls(g, W, D, H, color, o, t) {
    t = t || 0.04;
    g.add(bx(W, 0.04, D, color, o, 0, 0.02, 0));
    g.add(bx(W, H, t, color, o, 0, H / 2, D / 2 - t / 2));
    g.add(bx(W, H, t, color, o, 0, H / 2, -D / 2 + t / 2));
    g.add(bx(t, H, D, color, o, -W / 2 + t / 2, H / 2, 0));
    g.add(bx(t, H, D, color, o, W / 2 - t / 2, H / 2, 0));
  }

  var SPEC = {};

  /* ======== ПК ======== */
  SPEC.pc = {
    W: 2.2, D: 2.0, H: 1.15, lift: 0,
    cam: { theta: 0.15, phi: 0.62, r: 6.6, ty: 0.3, tx: 0, tz: 0.3, cr: 6.2, cphi: 1.0 },
    chassis: function (g, dev) {
      var W = 2.2, D = 2.0, H = 1.15, dark = 0x15171b;
      g.add(bx(W, 0.04, D, 0x101215, { m: 0.4, r: 0.5 }, 0, 0.02, 0));
      g.add(bx(W, H, 0.05, dark, { m: 0.3, r: 0.5 }, 0, H / 2, D / 2 - 0.025));
      g.add(bx(W, H, 0.04, dark, { m: 0.3, r: 0.5 }, 0, H / 2, -D / 2 + 0.02));
      g.add(bx(0.04, H, D, dark, { m: 0.3, r: 0.5 }, -W / 2 + 0.02, H / 2, 0));
      g.add(bx(0.04, H, D, dark, { m: 0.3, r: 0.5 }, W / 2 - 0.02, H / 2, 0));
      /* передняя сетка и вентиляторы */
      var mt = meshTex();
      var mp = new T.Mesh(new T.PlaneGeometry(2.1, H - 0.05), mm(0xffffff, { map: mt, a: 0.78, r: 0.8 })); mp.position.set(0, H / 2, D / 2 + 0.002); g.add(mp);
      [-0.45, 0.5].forEach(function (x, i) {
        var f = caseFan(0.38, i ? 0x2aff6a : 0x2aff6a); f.position.set(x, H / 2, D / 2 - 0.1); g.add(f); dev.fans.push(f);
      });
      var rf = caseFan(0.3, 0x2a6aff); rf.position.set(0.5, 0.62, -D / 2 + 0.08); g.add(rf); dev.fans.push(rf);
      /* порты на задней стенке */
      g.add(bx(0.6, 0.35, 0.03, 0x2a2e34, { m: 0.6 }, 0.1, 0.35, -D / 2 + 0.05));
      /* клетка жёсткого диска */
      g.add(bx(0.85, 0.03, 0.55, 0x1a1c20, { m: 0.4 }, 0.5, 0.115, 0.68));
      /* подставки под плату */
      [[-0.3, -0.85], [0.85, -0.85], [-0.3, 0.2], [0.85, 0.2]].forEach(function (p) { g.add(cy(0.03, 0.05, 0xc9a24a, { m: 0.8 }, p[0], 0.065, p[1], 8)); });
      /* жгуты проводов от БП */
      [0, 1, 2].forEach(function (i) { g.add(bx(0.6, 0.05, 0.05, 0x08090b, {}, -0.3, 0.11 + i * 0.03, -0.5 + i * 0.07)); });
    },
    cover: function (dev) {
      var g = G();
      g.add(bx(2.2, 0.03, 2.0, 0x0b0d10, { a: 0.3, r: 0.05, m: 0.2 }, 0, 0, 0));
      [[-1.07, 0], [1.07, 0]].forEach(function (p) { g.add(bx(0.06, 0.05, 2.0, 0x0a0a0c, {}, p[0], 0.01, 0)); });
      [[0, -0.97], [0, 0.97]].forEach(function (p) { g.add(bx(2.2, 0.05, 0.06, 0x0a0a0c, {}, p[0], 0.01, p[1])); });
      return { g: g, f: [[-0.96, 0.02, -0.86, 'thumb'], [0.96, 0.02, -0.86, 'thumb'], [-0.96, 0.02, 0.86, 'thumb'], [0.96, 0.02, 0.86, 'thumb']], home: V(0, 1.17, 0), tray: V(0, 0.02, 2.85) };
    },
    board: { w: 1.35, d: 1.3, pcb: 0x1d2229, seed: 11, home: V(0.28, 0.075, -0.28), tray: V(3.2, 0.3, 0.2), fast: [[-0.6, 0.02, -0.55], [0.6, 0.02, -0.55], [-0.6, 0.02, 0.6], [0.6, 0.02, 0.6], [0.6, 0.02, 0.05], [-0.6, 0.02, 0.05]],
      top: [[-0.55, -0.55], [-0.2, -0.58], [0.62, -0.5], [-0.6, 0.58], [0.0, 0.6], [0.55, 0.6]], bottom: [[-0.3, 0.0], [0.2, -0.3], [0.3, 0.3]],
      decor: function (b) {
        b.add(bx(0.9, 0.14, 0.08, 0x23272d, { m: 0.5 }, 0.2, 0.09, -0.58));
        b.add(bx(0.1, 0.04, 0.55, 0x101113, {}, -0.35, 0.03, -0.25));
        b.add(bx(0.1, 0.04, 0.55, 0x101113, {}, -0.6, 0.03, -0.25));
        b.add(bx(0.64, 0.03, 0.04, 0x0c0c0e, {}, 0.3, 0.028, 0.28));
        b.add(bx(0.64, 0.03, 0.04, 0x0c0c0e, {}, 0.3, 0.028, 0.35));
        b.add(bx(0.06, 0.1, 0.35, 0xe8e8e8, { r: 0.5 }, 0.62, 0.06, 0.4));
        b.add(bx(0.34, 0.03, 0.34, 0x9aa0a8, { m: 0.7 }, 0.3, 0.03, -0.1));
        b.add(bx(0.12, 0.05, 0.16, 0x111112, {}, -0.62, 0.04, 0.0));
        b.add(bx(0.6, 0.18, 0.06, 0x30343a, { m: 0.5 }, 0.0, 0.1, -0.64));
        b.add(bx(0.3, 0.07, 0.3, 0x2c3036, { m: 0.5 }, -0.3, 0.05, 0.5));
      } },
    mods: {
      gpu: { mk: 'gpu', home: V(-0.07, 0.11, -0.075), tray: V(-3.0, 0, 0.4), trayRot: [0, Math.PI / 2, 0] },
      ram: { mk: 'dimm', home: V(0.58, 0.11, 0.035), tray: V(-3.0, 0, -1.2), trayRot: [0, 0, 0] },
      cooler: { mk: 'tower', home: V(0.58, 0.14, -0.38), tray: V(-1.8, 0, 2.4) },
      cpu: { mk: 'cpu', home: V(0.58, 0.108, -0.38) },
      hdd: { mk: 'hdd35', home: V(0.5, 0.14, 0.68), tray: V(2.8, 0, 1.6) },
      psu: { mk: 'psu', home: V(-0.82, 0.04, -0.55), tray: V(2.9, 0, -1.4), trayRot: [0, Math.PI / 2, 0] },
      jack: { mk: 'jack', home: V(-0.82, 0.2, -0.93), tray: V(1.4, 0, 2.5) },
      cmos: { mk: 'cmos', home: V(0.18, 0.093, -0.13) }
    }
  };

  /* ======== Ноутбук MSI ======== */
  SPEC.laptop = {
    W: 2.5, D: 1.7, H: 0.5, lift: 0.0, hasPose: true,
    cam: { theta: 0.0, phi: 0.6, r: 6.2, ty: 0.2, tx: 0, tz: 0.2, cr: 5.4, cphi: 0.95 },
    chassis: function (g, dev) {
      var W = 2.5, D = 1.7, H = 0.5, c = 0x131417;
      boxWalls(g, W, D, H, c, { m: 0.2, r: 0.5 });
      /* порты и красные вентиляционные решётки */
      g.add(bx(0.03, 0.06, 0.1, 0x050505, {}, -W / 2, 0.15, 0.3)); g.add(bx(0.03, 0.05, 0.16, 0x050505, {}, -W / 2, 0.15, 0.1));
      g.add(bx(0.03, 0.04, 0.14, 0x050505, {}, W / 2, 0.15, 0.3)); g.add(bx(0.03, 0.04, 0.14, 0x050505, {}, W / 2, 0.15, 0.1));
      for (var i = 0; i < 12; i++) {
        var s = bx(0.07, 0.2, 0.02, 0xd02a2a, { e: 0x300404 }, -1.12 + i * 0.2, 0.15, -D / 2 - 0.005); s.rotation.z = 0.5; g.add(s);
      }
      g.add(bx(0.26, 0.12, 0.03, 0x050505, {}, -0.9, 0.15, -D / 2));
      /* внутренний декор: батарея кармана и заглушки */
      g.add(bx(0.36, 0.1, 0.22, 0x1a1c20, { m: 0.3 }, 1.0, 0.07, 0.7));
      g.add(bx(0.36, 0.1, 0.22, 0x1a1c20, { m: 0.3 }, -1.0, 0.07, 0.7));
      g.add(bx(0.3, 0.012, 0.2, 0x1f6b3a, {}, 0.95, 0.05, -0.05));
      /* деки с клавиатурой: строим в "верхней" системе координат и переворачиваем */
      var deck = G(); deck.rotation.z = Math.PI; g.add(deck); dev.deck = deck;
      deck.add(bx(W, 0.04, D, 0x17181c, { m: 0.2, r: 0.5 }, 0, 0.02, 0));
      deck.add(plateXZ(2.0, 0.84, keyboardTex(), 0, 0.045, -0.2));
      deck.add(bx(0.9, 0.008, 0.55, 0x101114, { m: 0.3, r: 0.4 }, 0, 0.044, 0.5));
      deck.add(bx(W - 0.04, 0.012, 0.02, 0xd02a6a, { e: 0x701030 }, 0, 0.03, D / 2 + 0.002));
      var lid = G(0, 0.04, -D / 2); deck.add(lid); dev.lid = lid;
      lid.add(bx(W, 0.05, D, 0x15161a, { m: 0.2, r: 0.5 }, 0, 0.025, D / 2));
      var scr = plateXZ(2.3, 1.45, swirlTex(256, 160), 0, 0.052, D / 2); lid.add(scr);
      var logo = plateXZ(0.3, 0.3, msiLogoTex(), 0, 0.0, D / 2); logo.rotation.x = Math.PI / 2; logo.position.y = -0.002; lid.add(logo);
    },
    cover: function (dev) {
      var g = G();
      g.add(bx(2.5, 0.04, 1.7, 0x14151a, { m: 0.2, r: 0.45 }, 0, 0, 0));
      var r = rnd(3);
      for (var i = 0; i < 18; i++) { var s = bx(0.05, 0.01, 0.9, 0x08090b, {}, -1.0 + i * 0.12, 0.022, 0.1); s.rotation.y = 0.55; g.add(s); }
      [[-1, 1], [1, 1]].forEach(function (p) { g.add(bx(0.7, 0.012, 0.5, 0x090a0c, {}, p[0] * 0.78, 0.022, -0.4)); });
      for (var j = 0; j < 3; j++) { var rs = bx(0.18, 0.012, 0.03, 0xd02a2a, { e: 0x300404 }, -0.2 + j * 0.2, 0.024, 0.5); rs.rotation.y = 0.6; g.add(rs); }
      return { g: g, f: [[-1.15, 0.02, -0.75, 'screw'], [1.15, 0.02, -0.75, 'screw'], [-1.15, 0.02, 0.75, 'screw'], [1.15, 0.02, 0.75, 'screw'], [0, 0.02, -0.75, 'screw'], [0, 0.02, 0.75, 'screw'], [-1.15, 0.02, 0, 'screw'], [1.15, 0.02, 0, 'screw']], home: V(0, 0.52, 0), tray: V(0.0, 0.03, 2.9) };
    },
    board: { w: 2.2, d: 0.95, pcb: 0x1b5e3a, seed: 21, home: V(0, 0.11, -0.3), tray: V(0.2, 0.3, -2.7), fast: [[-1.0, 0.02, -0.4], [1.0, 0.02, -0.4], [-1.0, 0.02, 0.4], [1.0, 0.02, 0.4], [0, 0.02, -0.4], [0, 0.02, 0.4], [-0.5, 0.02, 0.4], [0.5, 0.02, 0.4]],
      top: [[-0.85, -0.15], [-0.5, 0.3], [0.5, 0.3], [0.85, -0.2], [-0.9, 0.35], [0.0, 0.38]], bottom: [[-0.5, 0], [0.1, -0.2], [0.6, 0.15]],
      decor: function (b) {
        b.add(bx(0.5, 0.05, 0.3, 0x2a2e34, { m: 0.5 }, 0.0, 0.04, -0.05));
        for (var i = 0; i < 6; i++) b.add(bx(0.07, 0.04, 0.07, 0x111214, {}, 0.1 + i * 0.1 - 0.3, 0.04, 0.2));
        b.add(bx(0.2, 0.03, 0.14, 0x151617, {}, -0.95, 0.03, -0.35));
      } },
    mods: {
      bat: { mk: 'bat', home: V(0, 0.05, 0.5), tray: V(2.6, 0, 1.0) },
      hdd: { mk: 'm2', home: V(-0.8, 0.13, 0.1), tray: V(2.6, 0, -0.3) },
      ram: { mk: 'sodimm', home: V(0.8, 0.13, 0.0), tray: V(-2.6, 0, 1.4), trayRot: [0, 0, 0] },
      cooler: { mk: 'lapcool', home: V(0, 0.13, -0.3), tray: V(-2.6, 0, -0.8) },
      cpu: { mk: 'cpu', home: V(-0.25, 0.13, -0.3) },
      gpu: { mk: 'apu', home: V(0.25, 0.13, -0.3) },
      spk: { mk: 'spk', home: V(1.0, 0.1, 0.7), tray: V(-2.6, 0, 0.2) },
      flex: { mk: 'flex', home: V(-0.95, 0.12, -0.74), tray: V(2.6, 0, -1.6) },
      ribbon: { mk: 'rib', home: V(0.4, 0.12, 0.2), tray: V(1.6, 0, 2.6) },
      jack: { mk: 'dcjack', home: V(1.1, 0.12, -0.7), tray: V(-1.4, 0, 2.6) },
      cmos: { mk: 'cmos', home: V(-0.6, 0.13, -0.5) }
    }
  };

  /* ======== PS4 ======== */
  /* вид сверху — параллелограмм; два слоя (нижний чуть меньше) с пазом; верх: глянцевая (слева, ~38%) и матовая части */
  var PS_F = [-1.5, 0.9], PS_B = [-0.85, 1.55], PS_Z = 1.4, PS_H0 = 0.3, PS_CT = 0.26;
  function psPt(t, zz) { var u = (PS_Z - zz) / (2 * PS_Z); return [PS_F[0] + (PS_B[0] - PS_F[0]) * u + (PS_F[1] - PS_F[0]) * t, zz]; }
  function psPoly(t0, t1) { return [psPt(t0, PS_Z), psPt(t1, PS_Z), psPt(t1, -PS_Z), psPt(t0, -PS_Z)]; }
  function psScale(poly, k) {
    var cx = 0, cz = 0; poly.forEach(function (p) { cx += p[0] / 4; cz += p[1] / 4; });
    return poly.map(function (p) { return [cx + (p[0] - cx) * k, cz + (p[1] - cz) * k]; });
  }
  SPEC.console = {
    W: 3.05, D: 2.8, H: 0.56, lift: 0, ledPos: [0.4, 0.12, PS_Z * 0.97 + 0.02],
    dirtPoly: psScale(psPoly(0, 1), 1.04),
    cam: { theta: 0.0, phi: 0.7, r: 7.0, ty: 0.2, tx: 0, tz: 0.3, cr: 6.6, cphi: 1.0 },
    chassis: function (g, dev) {
      var c = 0x14161a, low = psScale(psPoly(0, 1), 0.965), n = 4, i;
      g.add(prism(low, 0, 0.04, c, { m: 0.2, r: 0.6 }));
      /* стенки нижнего слоя вдоль рёбер многоугольника */
      for (i = 0; i < n; i++) {
        var p = low[i], q = low[(i + 1) % n], dx = q[0] - p[0], dz = q[1] - p[1], L = Math.sqrt(dx * dx + dz * dz);
        var w = bx(L, PS_H0, 0.05, c, { m: 0.2, r: 0.55 }, (p[0] + q[0]) / 2, PS_H0 / 2, (p[1] + q[1]) / 2);
        w.rotation.y = -Math.atan2(dz, dx); g.add(w);
      }
      /* перёд (z+ = low[0]-low[1]): щель привода, USB, кнопки, светополоса */
      var fz = low[0][1], fx = (low[0][0] + low[1][0]) / 2;
      g.add(bx(1.0, 0.03, 0.03, 0x050505, {}, fx - 0.5, PS_H0 - 0.03, fz + 0.02));
      g.add(bx(0.12, 0.03, 0.04, 0x050505, {}, fx + 0.35, PS_H0 - 0.03, fz + 0.02));
      g.add(bx(0.12, 0.03, 0.04, 0x050505, {}, fx + 0.55, PS_H0 - 0.03, fz + 0.02));
      g.add(bx(0.07, 0.07, 0.03, 0x2a2d33, { r: 0.4 }, fx - 0.95, 0.14, fz + 0.02));
      g.add(bx(0.07, 0.07, 0.03, 0x2a2d33, { r: 0.4 }, fx - 0.8, 0.14, fz + 0.02));
      g.add(bx(0.85, 0.012, 0.02, 0x2a4cff, { e: 0x2a4cff }, fx + 0.7, PS_H0 - 0.012, fz + 0.015)).userData.glow = true;
      /* зад нижнего слоя: розетка питания слева, вентиляция */
      var bz = low[3][1], bxm = (low[2][0] + low[3][0]) / 2;
      g.add(bx(0.3, 0.09, 0.03, 0x050505, {}, bxm - 0.55, 0.15, bz - 0.01));
      for (i = 0; i < 9; i++) g.add(bx(0.08, 0.1, 0.03, 0x070709, {}, bxm - 0.1 + i * 0.13, 0.15, bz - 0.01));
    },
    cover: function (dev) {
      var g = G(), full = psPoly(0, 1);
      /* верхний слой: глянцевая левая (≈38%) и матовая правая части */
      g.add(prism(psPoly(0, 0.38), 0, PS_CT, 0x0a0b0e, { r: 0.1, m: 0.4 }));
      g.add(prism(psPoly(0.38, 1), 0, PS_CT - 0.005, 0x1d1f24, { r: 0.9 }));
      g.add(prism(psPoly(0.375, 0.385), 0, PS_CT + 0.004, 0x05060a, {}));
      var mid = psPt(0.69, 0.5);
      g.add(plateXZ(0.55, 0.2, labelTex([{ t: 'PS4', y: 0.55, s: 0.7, c: '#9096a0' }], '#1d1f24', '#9096a0', 128, 64), mid[0], PS_CT + 0.0, mid[1] + 0.9));
      /* зад верхнего слоя: порты и вентиляция */
      var b0 = psPt(0, -PS_Z), bw = (PS_F[1] - PS_F[0]);
      [0.05, 0.14, 0.23, 0.32, 0.41].forEach(function (t) { g.add(bx(0.17, 0.11, 0.03, 0x050505, {}, b0[0] + bw * t + 0.12, 0.12, -PS_Z - 0.0)); });
      for (var i = 0; i < 7; i++) g.add(bx(0.09, 0.12, 0.03, 0x070709, {}, b0[0] + bw * 0.62 + i * 0.14, 0.12, -PS_Z));
      var f0 = psPt(0, PS_Z);
      var sp = psPt(0.06, PS_Z - 0.05);
      return { g: g, f: [[b0[0] + 0.35, PS_CT + 0.005, -1.2, 'screw'], [b0[0] + 1.55, PS_CT + 0.005, -1.2, 'screw'], [f0[0] + 0.7, PS_CT + 0.005, 1.2, 'screw']], home: V(0, PS_H0 + 0.04, 0), tray: V(0, 0.03, 3.6) };
    },
    board: { w: 1.4, d: 1.3, pcb: 0x1d3a2a, seed: 31, home: V(0.3, 0.07, -0.4), tray: V(-4.0, 0.3, 0.3), fast: [[-0.6, 0.02, -0.55], [0.6, 0.02, -0.55], [-0.6, 0.02, 0.55], [0.6, 0.02, 0.55], [0, 0.02, -0.55], [0, 0.02, 0.55], [-0.6, 0.02, 0]],
      top: [[-0.55, -0.4], [-0.55, 0.3], [0.5, 0.4], [0.55, -0.5], [0.0, 0.5], [-0.55, 0.0]], bottom: [[-0.3, 0], [0.3, -0.3], [0.4, 0.3]],
      decor: function (b) {
        b.add(bx(0.5, 0.03, 0.5, 0x2b2f36, { r: 0.5 }, -0.1, 0.03, -0.1));
        b.add(bx(0.2, 0.08, 0.14, 0xc7ccd4, { m: 0.8 }, 0.5, 0.06, 0.0));
        b.add(bx(0.14, 0.08, 0.14, 0x15171a, {}, 0.55, 0.06, -0.4));
      } },
    mods: {
      hdd: { mk: 'hdd25', home: V(-0.8, 0.05, 0.85), tray: V(-3.8, 0, 1.8) },
      drive: { mk: 'drive', home: V(0.15, 0.05, 0.75), tray: V(4.0, 0, 0.8) },
      psu: { mk: 'psus', home: V(-0.45, 0.05, -0.9), tray: V(4.0, 0, -1.6) },
      cooler: { mk: 'blower', home: V(0.1, 0.115, -0.45), tray: V(-3.8, 0, -1.6) },
      cpu: { mk: 'apu', home: V(0.1, 0.1, -0.45) },
      ram: { mk: 'gddr', home: V(0.1, 0.1, -0.45) },
      jack: { mk: 'jack', home: V(0.4, 0.0, -1.27), tray: V(1.4, 0, 3.1) },
      cmos: { mk: 'cmos', home: V(1.0, 0.1, -0.15) },
      spk: { mk: 'spk', home: V(0.1, 0.0, 0.1), tray: V(-1.4, 0, 3.1) },
      ribbon: { mk: 'rib', home: V(0.0, 0.1, 0.1), tray: V(2.0, 0, 3.1) }
    }
  };

  /* ======== Fujifilm X100 ======== */
  SPEC.cam = {
    W: 2.0, D: 1.2, H: 0.8, lift: 0.5,
    cam: { theta: 0.0, phi: 0.6, r: 5.6, ty: 0.7, tx: 0, tz: 0.2, cr: 5.0, cphi: 0.9 },
    chassis: function (g, dev) {
      var W = 2.0, D = 1.2, H = 0.8;
      g.add(bx(W, 0.04, D, 0x1a1a1c, { r: 0.7 }, 0, 0.02, 0));
      g.add(bx(0.04, H, D, 0x1a1a1c, { r: 0.8 }, -W / 2 + 0.02, H / 2, 0));
      g.add(bx(0.04, H, D, 0x1a1a1c, { r: 0.8 }, W / 2 - 0.02, H / 2, 0));
      g.add(bx(W, H, 0.12, 0xc3c7ce, { m: 0.9, r: 0.3 }, 0, H / 2, -D / 2 + 0.06));
      g.add(bx(W, H, 0.12, 0xc3c7ce, { m: 0.9, r: 0.3 }, 0, H / 2, D / 2 - 0.06));
      /* диски на верхней панели */
      [[-0.7, 0.2], [-0.2, 0.15], [0.5, 0.2]].forEach(function (p, i) {
        var d = cy(p[1], 0.18, i === 2 ? 0x2a2a2d : 0xc3c7ce, { m: 0.9, r: 0.3 }, p[0], 0.4, -D / 2 - 0.09, 20); d.rotation.x = Math.PI / 2; g.add(d);
      });
      g.add(bx(0.18, 0.1, 0.14, 0xd8d8dc, { m: 0.9 }, 0.15, 0.4, -D / 2 - 0.1));
      /* внешний тубус объектива под корпусом */
      var barrel = cy(0.5, 0.42, 0x1a1b1f, { m: 0.5, r: 0.4 }, -0.1, -0.2, 0.05, 32); g.add(barrel);
      var ring = cy(0.53, 0.08, 0xc3c7ce, { m: 0.9, r: 0.25 }, -0.1, -0.42, 0.05, 32); g.add(ring);
      var gl = cy(0.34, 0.03, 0x14233f, { m: 0.6, r: 0.1 }, -0.1, -0.44, 0.05, 28); g.add(gl);
      /* кожаные вставки спереди (внизу) и поролоновая подставка */
      g.add(bx(0.45, 0.5, 1.0, 0x777b82, { r: 1 }, -0.9, -0.28, 0.05));
      g.add(bx(0.45, 0.5, 1.0, 0x777b82, { r: 1 }, 0.9, -0.28, 0.05));
    },
    cover: function (dev) {
      var g = G();
      g.add(bx(2.0, 0.05, 1.2, 0x17171a, { r: 0.8 }, 0, 0, 0));
      g.add(plateXZ(0.95, 0.62, lcdTex(), -0.25, 0.027, 0.0));
      for (var i = 0; i < 5; i++) g.add(cy(0.045, 0.02, 0x2a2a2e, { r: 0.4 }, 0.55, 0.028, -0.3 + i * 0.15, 10));
      g.add(bx(0.32, 0.12, 0.26, 0x0e0e10, { r: 0.4 }, 0.72, 0.06, -0.3));
      g.add(cy(0.07, 0.02, 0x2a4a85, { m: 0.5, r: 0.1 }, 0.72, 0.125, -0.3, 14));
      return { g: g, f: [[-0.9, 0.025, -0.5, 'screw'], [0.9, 0.025, -0.5, 'screw'], [-0.9, 0.025, 0.5, 'screw'], [0.9, 0.025, 0.5, 'screw']], home: V(0, 0.825, 0), tray: V(0, 0.03, 2.5) };
    },
    board: { w: 0.7, d: 0.95, pcb: 0x1f6b3a, seed: 41, home: V(0.62, 0.3, -0.02), tray: V(3.0, 0.3, 0.8), fast: [[-0.28, 0.02, -0.4], [0.28, 0.02, -0.4], [-0.28, 0.02, 0.4], [0.28, 0.02, 0.4], [0, 0.02, 0]],
      top: [[-0.15, -0.3], [0.15, -0.3], [-0.2, 0.2], [0.2, 0.2], [0.0, 0.0]], bottom: [[-0.1, 0], [0.15, -0.25]], decor: function (b) { b.add(bx(0.2, 0.05, 0.2, 0x111214, {}, 0.0, 0.04, 0.38)); }, decorCount: 10 },
    mods: {
      batt: { mk: 'bay', args: [0.4, 0.7, 0.3], home: V(-0.8, 0.05, 0.0), tray: V(-2.8, 0, 0.9) },
      sensor: { mk: 'sensor', home: V(-0.1, 0.5, 0.05), tray: V(2.9, 0, -1.0) },
      lens: { mk: 'lensin', home: V(-0.1, 0.05, 0.05), tray: V(-2.8, 0, -0.9) },
      shutter: { mk: 'button', home: V(0.2, 0.5, -0.5), tray: V(1.2, 0, 2.5) },
      spk: { mk: 'spk', args: [0.12], home: V(-0.75, 0.05, -0.5), tray: V(-1.4, 0, 2.5) },
      flex: { mk: 'flex', home: V(0.1, 0.55, 0.4), tray: V(2.0, 0, 2.5) },
      ribbon: { mk: 'rib', home: V(0.1, 0.55, -0.25), tray: V(-0.4, 0, 2.5) }
    }
  };

  /* ======== Praktica ======== */
  SPEC.film = {
    W: 2.0, D: 0.9, H: 0.75, lift: 0.5,
    cam: { theta: 0.0, phi: 0.62, r: 5.6, ty: 0.7, tx: 0, tz: 0.4, cr: 5.0, cphi: 0.9 },
    chassis: function (g, dev) {
      var W = 2.0, D = 0.9, H = 0.75;
      g.add(bx(W, 0.04, D, 0xb7bbc2, { m: 0.9, r: 0.3 }, 0, 0.02, 0));
      g.add(bx(0.06, H, D, 0x15151a, { r: 0.9 }, -W / 2 + 0.03, H / 2, 0));
      g.add(bx(0.06, H, D, 0x15151a, { r: 0.9 }, W / 2 - 0.03, H / 2, 0));
      g.add(bx(W, H, 0.05, 0xb7bbc2, { m: 0.9, r: 0.3 }, 0, H / 2, D / 2 - 0.025));
      g.add(bx(W, H, 0.05, 0xb7bbc2, { m: 0.9, r: 0.3 }, 0, H / 2, -D / 2 + 0.025));
      /* боковые накладки из кожзама */
      g.add(bx(0.01, H * 0.9, D * 0.9, 0x0e0e10, { r: 1 }, -W / 2 - 0.005, H / 2, 0));
      g.add(bx(0.01, H * 0.9, D * 0.9, 0x0e0e10, { r: 1 }, W / 2 + 0.005, H / 2, 0));
      /* пентапризма и диски снизу (камера лежит вверх ногами) */
      g.add(bx(0.6, 0.36, 0.62, 0xb7bbc2, { m: 0.9, r: 0.3 }, -0.1, -0.18, 0.05));
      g.add(plateXY(0.5, 0.14, labelTex([{ t: 'Praktica', y: 0.5, s: 0.6, c: '#222', }], '#b7bbc2', '#222', 256, 64), -0.1, -0.2, 0.365));
      [[-0.75, 0.22], [0.6, 0.18]].forEach(function (p) { g.add(cy(p[1], 0.2, 0xc7cbd2, { m: 0.9, r: 0.3 }, p[0], -0.1, -0.15, 22)); });
      /* зеркальная коробка */
      g.add(bx(0.8, 0.42, 0.5, 0x0d0d10, { r: 0.6 }, 0, 0.21, 0.05));
      /* стойки */
      g.add(bx(0.45, 0.5, 0.8, 0x777b82, { r: 1 }, -0.9, -0.28, 0));
      g.add(bx(0.45, 0.5, 0.8, 0x777b82, { r: 1 }, 0.9, -0.28, 0));
    },
    cover: function (dev) {
      var g = G();
      g.add(bx(2.0, 0.04, 0.9, 0xb7bbc2, { m: 0.9, r: 0.3 }, 0, 0, 0));
      g.add(plateXZ(0.8, 0.25, labelTex([{ t: 'Made in GDR', y: 0.5, s: 0.35, c: '#444' }], '#b7bbc2', '#444', 256, 64), 0.4, 0.022, 0.15));
      g.add(cy(0.06, 0.05, 0x2a2a2d, { r: 0.4 }, -0.7, 0.03, -0.2, 14));
      return { g: g, f: [[-0.85, 0.02, 0.3, 'screw'], [0.85, 0.02, -0.3, 'screw'], [0.0, 0.02, 0.3, 'screw']], home: V(0, 0.77, 0), tray: V(0, 0.03, 2.3) };
    },
    board: { w: 0.6, d: 0.4, pcb: 0x1f6b3a, seed: 51, home: V(-0.55, 0.28, 0.25), tray: V(3.0, 0.3, 0.3), fast: [[-0.22, 0.02, -0.12], [0.22, 0.02, -0.12], [0, 0.02, 0.13]],
      top: [[-0.15, -0.1], [0.15, -0.1], [0, 0.1]], bottom: [[-0.1, 0], [0.15, 0.05]], decor: function () {}, decorCount: 6 },
    mods: {
      lens: { mk: 'lensbarrel', home: V(0, 0.0, 0.0), tray: V(0.5, 0, 2.7), trayRot: [0, 0, 0] },
      shutter: { mk: 'button', home: V(0.75, 0.04, 0.0), tray: V(-3.0, 0, 0.5) },
      filmjam: { mk: 'filmmech', home: V(0, 0.04, -0.28), tray: V(0.0, 0, -2.6) },
      ribbon: { mk: 'wires', home: V(-0.3, 0.3, -0.05), tray: V(-3.0, 0, -1.2) }
    }
  };

  /* ======== Perfeo ======== */
  SPEC.radio = {
    W: 2.2, D: 1.3, H: 0.7, lift: 0.05,
    cam: { theta: 0.0, phi: 0.6, r: 5.6, ty: 0.35, tx: 0, tz: 0.2, cr: 5.0, cphi: 0.9 },
    chassis: function (g, dev) {
      var W = 2.2, D = 1.3, H = 0.7, wd = woodTex(), wm = { map: wd, r: 0.6 };
      g.add(bx(W, 0.05, D, 0x101114, { r: 0.7 }, 0, 0.025, 0));
      [[0, D / 2 - 0.04, W, 0.08], [0, -D / 2 + 0.04, W, 0.08]].forEach(function (p) { g.add(bx(p[2], H, p[3], 0xffffff, wm, p[0], H / 2, p[1])); });
      [[-W / 2 + 0.04], [W / 2 - 0.04]].forEach(function (p) { g.add(bx(0.08, H, D, 0xffffff, wm, p[0], H / 2, 0)); });
      /* дисплей и кнопки (снизу — это перёд) */
      g.add(bx(0.6, 0.02, 0.3, 0x0a1218, { r: 0.2 }, 0.65, 0.06, -0.3));
      for (var i = 0; i < 8; i++) g.add(cy(0.07, 0.04, 0xeeeeee, { r: 0.4 }, 0.35 + (i % 4) * 0.18, 0.05, 0.05 + Math.floor(i / 4) * 0.17, 12));
      /* антенна */
      var ant = G(-0.85, 0.5, -D / 2); ant.rotation.x = -0.45; g.add(ant);
      for (var s = 0; s < 6; s++) { var seg = cy(0.03 - s * 0.003, 0.3, 0xcfd3da, { m: 0.9, r: 0.25 }, 0, 0, -0.15 - s * 0.28, 10); seg.rotation.x = Math.PI / 2; ant.add(seg); }
      /* заглушка динамика спереди — решётка */
      g.add(cy(0.5, 0.02, 0x15171b, { r: 0.8 }, -0.55, 0.04, 0.0, 28));
    },
    cover: function (dev) {
      var g = G();
      g.add(bx(2.2, 0.04, 1.3, 0x121316, { r: 0.7 }, 0, 0, 0));
      g.add(bx(1.2, 0.01, 0.5, 0x1b1c20, { r: 0.6 }, 0.35, 0.025, 0.3));
      g.add(plateXZ(1.0, 0.28, labelTex([{ t: 'perfeo', y: 0.5, s: 0.55, c: '#e8e8ea' }, ], '#121316', '#e8e8ea', 256, 64), -0.4, 0.024, -0.35));
      return { g: g, f: [[-0.98, 0.02, -0.55, 'screw'], [0.98, 0.02, -0.55, 'screw'], [-0.98, 0.02, 0.55, 'screw'], [0.98, 0.02, 0.55, 'screw']], home: V(0, 0.72, 0), tray: V(0, 0.03, 2.6) };
    },
    board: { w: 0.95, d: 0.9, pcb: 0x1f6b3a, seed: 61, home: V(0.55, 0.25, -0.1), tray: V(3.0, 0.3, 0.4), fast: [[-0.4, 0.02, -0.35], [0.4, 0.02, -0.35], [-0.4, 0.02, 0.35], [0.4, 0.02, 0.35]],
      top: [[-0.3, -0.25], [0.3, -0.25], [-0.3, 0.15], [0.3, 0.15], [0.0, 0.35]], bottom: [[-0.25, 0], [0.25, -0.2], [0.0, 0.25]], decor: function (b) { b.add(bx(0.3, 0.04, 0.12, 0x111214, {}, 0.0, 0.04, -0.3)); } },
    mods: {
      batt: { mk: 'liion', home: V(0.55, 0.05, 0.5), tray: V(-3.0, 0, 1.6) },
      spk: { mk: 'spk', args: [0.45, 4], home: V(-0.55, 0.05, 0.0), tray: V(-3.0, 0, -0.3) },
      jack: { mk: 'jack', home: V(1.0, 0.05, -0.3), tray: V(1.3, 0, 2.6) },
      psu: { mk: 'smallpsu', home: V(-0.1, 0.05, -0.5), tray: V(3.0, 0, -1.2) },
      ribbon: { mk: 'rib', args: [0.6], home: V(0.2, 0.2, 0.4), tray: V(-1.3, 0, 2.6) }
    }
  };

  /* ---------- сборка устройства ---------- */
  function makeModule(spec, part) {
    var mk = spec.mk, r;
    if (mk === 'bat') r = mkBattery(1.3, 0.5);
    else if (mk === 'flex') r = mkRibbon(0.5);
    else if (mk === 'rib') r = mkRibbon((spec.args && spec.args[0]) || 0.5, 0xcdb98a);
    else if (mk === 'spk') r = mkSpeaker((spec.args && spec.args[0]) || 0.18, (spec.args && spec.args[1]) || 1);
    else if (mk === 'bay') r = mkBattBay(spec.args[0], spec.args[1], spec.args[2]);
    else if (mk === 'psus') r = mkPSUsmall(0.85, 0.75, 'APS-330');
    else r = MAKERS[mk]();
    return r;
  }

  function build(job) {
    var S = SPEC[job.dev];
    var dev = { key: job.dev, spec: S, W: S.W, D: S.D, H: S.H, lift: S.lift || 0, cam: S.cam, fans: [], items: {}, pickRoots: [], pose: 0, poseGoal: 0, powered: false, ledMat: null };
    var root = G();
    dev.group = root;
    var chassis = G(); root.add(chassis); dev.chassis = chassis;
    S.chassis(chassis, dev);

    /* светодиод */
    var led = new T.Mesh(new T.SphereGeometry(0.05, 8, 6), mm(0xff3a2a, { e: 0xff3a2a }));
    led.userData.glow = true; led.userData.noTint = true;
    if (S.ledPos) led.position.set(S.ledPos[0], S.ledPos[1], S.ledPos[2]); else led.position.set(S.W / 2 - 0.22, S.H * 0.45, S.D / 2 + 0.04);
    chassis.add(led); dev.led = led;

    /* крышка */
    var cv = S.cover(dev);
    cv.g.position.copy(cv.home); chassis.add(cv.g);
    var coverItem = { id: 'cover', obj: cv.g, home: cv.home.clone(), tray: cv.tray.clone(), homeRot: [0, 0, 0], trayRot: [0, 0, 0], fast: [] };
    cv.f.forEach(function (f, i) {
      var m = fastener(f[3] || 'screw', f[0], f[1], f[2]); m.userData.fast = { id: 'cover', idx: i }; cv.g.add(m); coverItem.fast.push(m);
    });
    cv.g.userData.cover = true;
    dev.cover = coverItem; dev.items.cover = coverItem; dev.pickRoots.push(cv.g);

    /* модули */
    job.parts.forEach(function (p) {
      if (!p.mod || p.id === 'board') return;
      var ms = S.mods[p.id]; if (!ms) return;
      var r = makeModule(ms, p);
      var obj = r.g; obj.position.copy(ms.home);
      if (ms.homeRot) { obj.rotation.set(ms.homeRot[0], ms.homeRot[1], ms.homeRot[2]); }
      chassis.add(obj);
      obj.userData.part = p;
      var item = { id: p.id, obj: obj, home: ms.home.clone(), tray: ms.tray ? ms.tray.clone() : ms.home.clone(), homeRot: ms.homeRot || [0, 0, 0], trayRot: ms.trayRot || [0, 0, 0], fast: [], part: p, fixedSpot: !ms.tray };
      var n = p.fast;
      for (var i = 0; i < n; i++) {
        var f = r.f[i % Math.max(1, r.f.length)] || [0, 0.1, 0];
        var fm = fastener(f[3] || 'screw', f[0], f[1], f[2]); fm.userData.fast = { id: p.id, idx: i }; obj.add(fm); item.fast.push(fm);
      }
      dev.items[p.id] = item; dev.pickRoots.push(obj);
      obj.traverse(function (o) { if (o.userData && o.userData.spin) dev.fans.push(o); });
    });

    /* плата */
    var bp = job.parts.filter(function (p) { return p.id === 'board' && p.mod; })[0];
    var B = S.board;
    var bobj = mkBoard(B.w, B.d, B.pcb, B.seed, { decor: B.decorCount || 24 });
    if (B.decor) B.decor(bobj);
    bobj.position.copy(B.home); chassis.add(bobj); bobj.userData.part = bp;
    var bitem = { id: 'board', obj: bobj, home: B.home.clone(), tray: B.tray.clone(), homeRot: [0, 0, 0], trayRot: [0, 0, 0], fast: [], part: bp, comps: {}, isBoard: true };
    for (var bi = 0; bi < bp.fast; bi++) {
      var bf = B.fast[bi % B.fast.length];
      var bm = fastener('screw', bf[0], bf[1], bf[2]); bm.userData.fast = { id: 'board', idx: bi }; bobj.add(bm); bitem.fast.push(bm);
    }
    var ti = 0, bi2 = 0;
    job.parts.forEach(function (p) {
      if (p.mod) return;
      var c = mkComp(p, p.face);
      var pos = p.face === 'top' ? B.top[ti++ % B.top.length] : B.bottom[bi2++ % B.bottom.length];
      if (p.face === 'top') { c.position.set(pos[0], 0.0175, pos[1]); }
      else { c.position.set(pos[0], -0.0175, pos[1]); c.rotation.x = Math.PI; }
      c.userData.part = p; c.userData.comp = true;
      bobj.add(c); bitem.comps[p.id] = c; dev.pickRoots.push(c);
    });
    dev.items.board = bitem; dev.pickRoots.push(bobj);

    /* слой грязи */
    var dm = mm(0xffffff, { map: dirtTex(), a: 0.7, r: 1 });
    var dirt;
    if (S.dirtPoly) {
      dirt = prism(S.dirtPoly, -0.01, S.H + 0.14, 0x5a4630, { a: 0.7, r: 1 });
    } else {
      dirt = new T.Mesh(new T.BoxGeometry(S.W + 0.08, S.H + 0.14, S.D + 0.08), dm);
      dirt.position.set(0, (S.H + 0.14) / 2 - 0.01, 0);
    } dirt.userData.noTint = true; dirt.userData.isDirt = true;
    chassis.add(dirt); dev.dirt = dirt;

    /* поведение анимации */
    dev.setPose = function (p) { dev.poseGoal = p; };
    dev.applyPose = function (p) {
      if (!S.hasPose) return;
      dev.pose = p;
      /* p=0: рабочее положение, нижняя крышка сверху; p=1: перевёрнут, клавиатура сверху, экран открыт */
      root.rotation.z = Math.PI * p;
      root.position.y = S.lift + p * (S.H + 0.06);
      if (dev.lid) dev.lid.rotation.x = -1.83 * p;
    };
    dev.items_list = [coverItem].concat(Object.keys(dev.items).filter(function (k) { return k !== 'cover'; }).map(function (k) { return dev.items[k]; }));
    root.position.y = S.lift;
    if (S.hasPose) { dev.applyPose(0); dev.pose = 0; dev.poseGoal = 0; }
    dev.items_list.forEach(function (it) { it.goalPos = it.obj.position.clone(); it.goalRot = { x: it.obj.rotation.x, y: it.obj.rotation.y, z: it.obj.rotation.z }; });

    /* общее обновление */
    dev.update = function (dt, t) {
      var k = Math.min(1, dt * 6);
      dev.items_list.forEach(function (it) {
        it.obj.position.lerp(it.goalPos, k);
        ['x', 'y', 'z'].forEach(function (a) { it.obj.rotation[a] += (it.goalRot[a] - it.obj.rotation[a]) * k; });
      });
      if (S.hasPose && Math.abs(dev.pose - dev.poseGoal) > 0.001) { dev.pose += (dev.poseGoal - dev.pose) * Math.min(1, dt * 3.2); dev.applyPose(dev.pose); }
      else if (S.hasPose && dev.pose !== dev.poseGoal) { dev.pose = dev.poseGoal; dev.applyPose(dev.pose); }
      if (dev.powered) dev.fans.forEach(function (f) { var s = f.userData.spin || f; if (s && s.rotation) s.rotation.y += dt * 14; });
    };
    return dev;
  }

  root.Models = { build: build, applyLook: applyLook, SPEC: SPEC };
})(typeof window !== 'undefined' ? window : globalThis);
