/* 작은 게임 상자 3D — props the games share, sculpted in code: trees, stones, flames, small helpers. Bundled into each game after load.js.
 * Models stand on y = 0 and look towards +z. Call G3P.use() once G3D is there. */
(function (root) {
  'use strict';
  var K = null, G = null, TAU = Math.PI * 2, P = {};
  P.use = function () { G = root.G3D; K = P.K = G.M; return P; };
  P.range = function (n, f) { for (var i = 0; i < n; i++) f(i, i / n * TAU); };
  P.shade = function (c, k) { return new G.T.Color(c).multiplyScalar(k); };
  P.mix = function (a, b, k) { return new G.T.Color(a).lerp(new G.T.Color(b), k); };
  P.still = function () { return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); };
  var LEAF = [.85, 0, 0, .35];
  P.pine = function (b, x, y, z, s, leaf, seed, snow) {
    b.at(x, y, z, function () {
      b.cyl(.06, .11, .6, { at: [0, .2, 0], c: '#5a4230', seg: 6 });
      [0, 1, 2, 3].forEach(function (i) { b.cone(.6 - i * .13, .62, { at: [0, .6 + i * .33, 0], rot: [.04 * Math.sin(seed + i), i * .9 + seed, 0], c: leaf[0], c2: snow && i ? snow : leaf[1], m: [.88, 0, 0, .08 + i * .12], seg: 9, flat: true }); });
      if (snow) b.cone(.2, .26, { at: [0, 1.82, 0], c: snow, m: [.7, 0, 0, .5], seg: 9 });
    }, 0, seed, 0, s);
  };
  P.tree = function (b, x, y, z, s, leaf, seed) {
    b.at(x, y, z, function () {
      b.tube([[0, -.1, 0], [.04, .3, .02], [-.02, .62, 0]], .075, { c: '#6a4c34', seg: 5 }); b.tube([[.02, .4, 0], [.2, .6, .05]], .035, { c: '#6a4c34', seg: 3, sides: 5 });
      [[0, .98, 0, .42], [.3, .78, .1, .28], [-.28, .82, -.05, .27], [.05, .84, .28, .24], [.1, 1.22, -.08, .25]].forEach(function (q) { b.ball(q[3], { at: [q[0], q[1], q[2]], c: leaf[0], c2: leaf[1], m: LEAF, jit: .2, seg: 9, flat: true }); });
    }, 0, seed, 0, s);
  };
  P.dead = function (b, x, y, z, s, seed, c) {
    b.at(x, y, z, function () { c = c || '#4a3a38'; b.tube([[0, -.1, 0], [.06, .5, .02], [-.05, 1.05, 0], [.1, 1.6, .05]], .08, { c: c, seg: 7, sides: 6 }); b.tube([[0, .6, 0], [.35, .95, .1], [.4, 1.3, .1]], .04, { c: c, seg: 5, sides: 5 }); b.tube([[-.02, .85, 0], [-.35, 1.1, -.05], [-.5, 1.45, 0]], .035, { c: c, seg: 5, sides: 5 }); }, 0, seed, 0, s);
  };
  P.tuft = function (b, x, y, z, s, c, seed, c2) { P.range(4, function (i, a) { a += seed; b.cone(.024 * s, .22 * s, { at: [x + Math.cos(a) * .045 * s, y + .1 * s, z + Math.sin(a) * .045 * s], rot: [Math.sin(a) * .4, 0, -Math.cos(a) * .4], c: c, c2: c2, m: [.8, 0, 0, .5], seg: 4 }); }); };
  P.flower = function (b, x, y, z, s, c) { b.cyl(.01 * s, .012 * s, .2 * s, { at: [x, y + .1 * s, z], c: '#5fae5a', m: [.8, 0, 0, .3], seg: 4 }); P.range(5, function (i, a) { b.ball(.04 * s, { at: [x + Math.cos(a) * .045 * s, y + .21 * s, z + Math.sin(a) * .045 * s], s: [1, .45, 1], c: c, m: K.soft, seg: 5 }); }); b.ball(.028 * s, { at: [x, y + .225 * s, z], c: '#fff0a0', m: K.glow, seg: 5 }); };
  P.shroom = function (b, x, y, z, s, c) { b.cyl(.05 * s, .07 * s, .24 * s, { at: [x, y + .12 * s, z], c: '#e8dcc8', m: K.satin, seg: 8 }); b.ball(.19 * s, { at: [x, y + .22 * s, z], t1: Math.PI / 2, s: [1, .85, 1], c: c, m: [.4, 0, .4, 0], seg: 12 }); P.range(4, function (i, a) { b.ball(.03 * s, { at: [x + Math.cos(a) * .1 * s, y + .33 * s, z + Math.sin(a) * .1 * s], c: '#ffffff', m: K.soft, seg: 5 }); }); };
  P.log = function (b, x, y, z, len, r, ry, c, rz) { b.at(x, y, z, function () { b.cyl(r, r * 1.08, len, { rot: [0, 0, Math.PI / 2], c: c || '#5a3a26', seg: 9, m: K.clay, jit: .05 }); [-1, 1].forEach(function (k) { b.cyl(r * .86, r * .86, .02, { at: [k * len / 2, 0, 0], rot: [0, 0, Math.PI / 2], c: '#c89a66', seg: 9, m: K.clay }); b.cyl(r * .45, r * .45, .03, { at: [k * len / 2, 0, 0], rot: [0, 0, Math.PI / 2], c: '#9a6a40', seg: 8, m: K.clay }); }); }, 0, ry || 0, rz || 0); };
  P.fence = function (b, x, y, z, w, ry, c) { b.at(x, y, z, function () { [-.5, 0, .5].forEach(function (k) { b.box(.1, .62, .1, { at: [k * w, .28, 0], c: c || '#7a563a', r: .02 }); }); [.2, .44].forEach(function (h) { b.box(w * 1.12, .07, .05, { at: [0, h, .05], c: c || '#8c6644', r: .015 }); }); }, 0, ry || 0); };
  // one tongue of a cartoon flame, white so every copy can be tinted; it shines by itself and takes no light (metal 1); the tip sways by itself
  P.flame = function (b) { b.lathe([[0, 0], [.3, .02], [.47, .16], [.5, .32], [.42, .52], [.27, .72], [.14, .88], [.05, 1], [0, 1.08]], { seg: 14, c: '#ffffff', m: [1, 1, .33, 1] }); };
  // the ring of stones and crossed logs under a fire
  P.hearth = function (b, r) {
    r = r || 1; P.range(11, function (i, a) { b.rock(r * (.17 + (i % 3) * .025), { at: [Math.cos(a) * r, r * .08, Math.sin(a) * r], s: [1.1, .85, 1], c: i % 2 ? '#6c6470' : '#857a80', c2: '#b6a89c', seed: i + 3 }); });
    b.cyl(r * .86, r * .9, .05, { at: [0, .01, 0], c: '#1c1414', seg: 18 }); P.range(3, function (i, a) { P.log(b, 0, r * (.16 + i * .06), 0, r * 1.45, r * .11, a * .5 + .3, '#4a2c1e', .07 * (i - 1)); });
    P.range(8, function (i, a) { b.rock(r * .09, { at: [Math.cos(a * 1.7) * r * .5, r * .07, Math.sin(a * 1.7) * r * .5], c: '#ff6a2a', m: K.glow, seed: i }); });
  };
  // shared growing things: rich leaves, grass and stones. L: { leaf: [deep, light], bark, rock: [dark, light] }
  // smooth value noise 0..1, two or three octaves of it make soil, moss and rock look worn instead of painted
  function h2(x, y) { var v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); }
  function vn(x, y) { var i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (h2(i, j) * (1 - u) + h2(i + 1, j) * u) * (1 - v) + (h2(i, j + 1) * (1 - u) + h2(i + 1, j + 1) * u) * v; }
  function fbm(x, y) { return vn(x, y) * .55 + vn(x * 2.1 + 7, y * 2.1) * .3 + vn(x * 4.7, y * 4.7 + 3) * .15; }
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function C(c) { return new G.T.Color(c); }
  // raw points for a builder: leaves and grass, each with a colour of its own and a soft normal that is not the leaf's own
  function pusher(b) {
    var M = b.stack[b.stack.length - 1], v = G.V(0, 0, 0);
    return { at: function (x, y, z, nx, ny, nz, c, k, sway, glow) { v.set(x, y, z).applyMatrix4(M); b.p.push(v.x, v.y, v.z); v.set(nx, ny, nz).transformDirection(M); b.n.push(v.x, v.y, v.z); b.c.push(c.r * k, c.g * k, c.b * k); b.m.push(.78, 0, glow || 0, sway || 0); return b.p.length / 3 - 1; }, tri: function (i, j, k) { b.i.push(i, j, k); } };
  }
  // a cloud of leaves round a dark heart. n leaves of size q; light tips on top, deep shade below
  function leaves(b, x, y, z, r, n, q, c0, c1, seed, o) {
    o = o || {}; var sy = o.sy || .86, A0 = C(c0), A1 = C(c1), cc = C(c0), push, i;
    b.ball(r * .86, { at: [x, y, z], s: [1, sy, 1], c: P.shade(c0, .5), c2: P.mix(c0, c1, .3), m: [.95, 0, 0, .1], seg: 9 }); push = pusher(b);
    for (i = 0; i < n; i++) {
      var dy = 1 - (i + .5) / n * 1.82, rr = Math.sqrt(Math.max(0, 1 - dy * dy)), a = i * 2.39996 + seed, h = h2(i + seed, seed * 3.1), g = h2(seed, i * 1.7), dx = Math.cos(a) * rr, dz = Math.sin(a) * rr, R = r * (.84 + h * .3), px = x + dx * R, py = y + dy * R * sy, pz = z + dz * R;
      // two directions across the surface, turned at random
      var tx = -dz, ty = 0, tz = dx, tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl; var bx = dy * tz, by = dz * tx - dx * tz, bz = -dy * tx, w = g * 6.283, cs = Math.cos(w), sn = Math.sin(w), ux = tx * cs + bx * sn, uy = by * sn, uz = tz * cs + bz * sn, wx = -tx * sn + bx * cs, wy = by * cs, wz = -tz * sn + bz * cs, s = q * (.7 + h * .6);
      cc.copy(A0).lerp(A1, clamp(.12 + (dy * .5 + .5) * .62 + (g - .5) * .5)); var nx = dx, ny = dy + .35, nz = dz + .1, sw = o.sway == null ? .22 : o.sway;
      var p0 = push.at(px - ux * s, py - uy * s, pz - uz * s, nx, ny, nz, cc, .72, sw), p1 = push.at(px + wx * s * .52 + dx * s * .14, py + wy * s * .52 + dy * s * .14, pz + wz * s * .52 + dz * s * .14, nx, ny, nz, cc, .95, sw), p2 = push.at(px + ux * s + dx * s * .5, py + uy * s + dy * s * .5, pz + uz * s + dz * s * .5, nx, ny, nz, cc, 1.16, sw), p3 = push.at(px - wx * s * .52 + dx * s * .14, py - wy * s * .52 + dy * s * .14, pz - wz * s * .52 + dz * s * .14, nx, ny, nz, cc, .95, sw);
      push.tri(p0, p2, p1); push.tri(p0, p3, p2);
    }
  }
  // a round-headed tree; fine: 0 far away, 1 in the middle, 2 beside the road
  function oak(b, x, y, z, s, L, seed, fine) {
    b.at(x, y, z, function () {
      var c0 = L.leaf[0], c1 = L.leaf[1], bark = L.bark || '#5a4030', H = [[0, 2.5, 0, .82], [.72, 2.15, .12, .58], [-.74, 2.22, .05, .6], [.12, 3.02, -.1, .56], [-.22, 1.98, .5, .5], [.42, 2.6, .42, .46]], n = [46, 90, 190][fine], q = [.3, .22, .16][fine];
      b.tube([[.04, -.15, 0], [0, .5, .02], [.07, 1.1, 0], [-.02, 1.9, 0]], .15, { c: P.shade(bark, .6), c2: P.mix(bark, '#ffffff', .12), seg: 7, sides: fine ? 8 : 5, m: [.95, 0, 0, 0] });
      if (fine) { b.tube([[.03, 1.1, 0], [.3, 1.5, .08], [.6, 1.95, .1]], .065, { c: bark, seg: 5, sides: 6 }); b.tube([[.02, 1.25, 0], [-.32, 1.65, .04], [-.62, 2.0, .05]], .06, { c: bark, seg: 5, sides: 6 }); P.range(5, function (i, a) { b.tube([[Math.cos(a) * .06, .3, Math.sin(a) * .06], [Math.cos(a) * .2, .07, Math.sin(a) * .2], [Math.cos(a) * .42, -.04, Math.sin(a) * .42]], .06, { c: P.shade(bark, .75), seg: 4, sides: 5 }); }); }
      H.slice(0, fine ? 6 : 4).forEach(function (h, i) { leaves(b, h[0], h[1], h[2], h[3], n, q, i % 2 ? P.mix(c0, c1, .16) : c0, i % 3 ? c1 : P.mix(c1, '#fff0a0', .22), seed + i * 7.7); });
    }, 0, seed, 0, s);
  }
  // a conifer: tiers of drooping sprays over a dark heart
  function fir(b, x, y, z, s, L, seed, fine, snow) {
    b.at(x, y, z, function () {
      var c0 = C(L.leaf[0]), c1 = C(L.leaf[1]), sn = snow ? C(snow) : null, cc = C(c0), T = fine ? 7 : 5, N = [9, 12, 16][fine], push, i, j; b.cyl(.07, .13, .8, { at: [0, .25, 0], c: '#4a3426', seg: 6 });
      for (i = 0; i < T; i++) b.cone(.72 * (1 - i / (T + .6)), .95, { at: [0, .85 + i * 2.15 / T, 0], c: P.shade(L.leaf[0], .42), c2: P.shade(L.leaf[0], .85), m: [.95, 0, 0, .05 + i * .05], seg: 8 }); push = pusher(b);
      for (i = 0; i < T; i++) for (j = 0; j < N * 2; j++) {
        var row = j >= N ? 1 : 0, h = h2(i * 9 + j, seed), a = (j + row * .5 + h * .6) / N * 6.283 + i * .7, R = (1 - i / (T + .6)) * (.98 + h * .22) * (row ? .74 : 1), yy = .52 + i * 2.15 / T + row * .16, ca = Math.cos(a), sa = Math.sin(a), wd = 2.5 / N * R * (.9 + h * .4), sw = .05 + i * .06, k = .75 + h * .5;
        cc.copy(c0).lerp(c1, clamp(.18 + i / T * .4 + h * .35 + (row ? .1 : 0))); if (sn && (h > .32 || row)) cc.lerp(sn, .55 + h * .4);
        var p0 = push.at(ca * R * .3, yy + .36 * (1.1 - i / T * .5), sa * R * .3, ca * .5, 1, sa * .5, cc, k * .7, sw), p1 = push.at(ca * R * .68 - sa * wd, yy + .06, sa * R * .68 + ca * wd, ca, .7, sa, cc, k * .9, sw), p2 = push.at(ca * R * 1.05, yy - .16, sa * R * 1.05, ca, .45, sa, cc, k * 1.15, sw), p3 = push.at(ca * R * .68 + sa * wd, yy + .06, sa * R * .68 - ca * wd, ca, .7, sa, cc, k * .9, sw);
        push.tri(p0, p1, p2); push.tri(p0, p2, p3);
      }
      b.cone(.1, .42, { at: [0, .95 + 2.15, 0], c: L.leaf[0], c2: snow || L.leaf[1], seg: 6, m: [.8, 0, 0, .4] });
    }, 0, seed, 0, s);
  }
  function bush(b, x, y, z, s, L, seed, berry) { b.at(x, y, z, function () { [[0, .32, 0, .42], [.4, .22, .06, .3], [-.42, .24, 0, .32]].forEach(function (q, i) { leaves(b, q[0], q[1], q[2], q[3], 46, .13, L.leaf[0], L.leaf[1], seed + i * 3, { sway: .1 }); }); if (berry) for (var i = 0; i < 7; i++) b.ball(.05, { at: [Math.cos(i * 2.4) * .5, .34 + h2(i, seed) * .28, .26 + h2(seed, i) * .16], c: berry, m: K.satin, seg: 6 }); }, 0, seed, 0, s); }
  // blades of grass, one triangle each, lit from above so a meadow reads as one soft carpet
  function meadow(b, list, c0, c1) { var push = pusher(b), A0 = C(c0), A1 = C(c1), cc = C(c0); list.forEach(function (q, n) { for (var i = 0; i < 5; i++) { var h = h2(n, i), a = h2(i, n) * 6.283, l = q[3] * (.6 + h * .8), w = .018 + q[3] * .035, x = q[0] + Math.cos(a) * q[3] * .3, z = q[2] + Math.sin(a) * q[3] * .3, lean = (h - .4) * l * .7; cc.copy(A0).lerp(A1, clamp(h2(n * 3, 5) * .7 + h * .4)); push.tri(push.at(x - w, q[1], z, 0, 1, .2, cc, .55, 0), push.at(x + w, q[1], z, 0, 1, .2, cc, .55, 0), push.at(x + Math.cos(a) * lean, q[1] + l, z + Math.sin(a) * lean, 0, 1, .2, cc, 1.25, .5)); } }); }
  function stone(b, x, y, z, r, L, seed, sy, moss) { var from = b.c.length / 3; b.add(new G.T.CylinderGeometry(.001, .001, 0, 3), { c: L.rock[0] }); b.ball(r, { at: [x, y, z], s: [1.15, sy || .8, 1], rot: [0, seed, 0], c: P.shade(L.rock[0], .8), c2: L.rock[1], m: [.92, 0, 0, 0], seg: 11, warp: function (v) { var k = .78 + vn(v.x / r * 1.6 + seed * 3.7, v.z / r * 1.6 + v.y / r * 1.3) * .5; v.multiplyScalar(k); } }); if (moss) { var mc = C(moss); for (var i = from; i < b.c.length / 3; i++) if (b.n[i * 3 + 1] > .5 + h2(i, seed) * .35) { b.c[i * 3] = mc.r; b.c[i * 3 + 1] = mc.g; b.c[i * 3 + 2] = mc.b; } } }
  P.h2 = h2; P.vn = vn; P.fbm = fbm; P.clamp = clamp; P.leaves = leaves; P.oak = oak; P.fir = fir; P.bush = bush; P.meadow = meadow; P.stone = stone; P.pusher = pusher;
  // a CPU model { v: [[x, y, z, part]], f: [{ v: [index...], c: '#hex' or [r, g, b], m: material }] } -> one smooth-shaded geometry per part,
  // each moved so that its joint (pivot of the part) sits at 0,0,0
  P.fromFaces = function (model, mat, pivots) {
    var parts = {}, out = {}, q = new G.T.Color(), crease = .55;
    model.f.forEach(function (f) { var v = f.v.map(function (i) { return model.v[i]; }), k = v[0][3] || 'body', p = parts[k] || (parts[k] = { faces: [], at: {} }), n = [0, 0, 0], i;
      for (i = 0; i < v.length; i++) { var a = v[i], b = v[(i + 1) % v.length]; n[0] += (a[1] - b[1]) * (a[2] + b[2]); n[1] += (a[2] - b[2]) * (a[0] + b[0]); n[2] += (a[0] - b[0]) * (a[1] + b[1]); }
      var l = Math.hypot(n[0], n[1], n[2]); if (l < 1e-6) return; var F = { v: v, n: [n[0] / l, n[1] / l, n[2] / l], w: l, f: f }; p.faces.push(F); v.forEach(function (a) { var h = Math.round(a[0] * 50) + ',' + Math.round(a[1] * 50) + ',' + Math.round(a[2] * 50); (p.at[h] || (p.at[h] = [])).push(F); });
    });
    Object.keys(parts).forEach(function (k) {
      var p = parts[k], P0 = pivots && pivots[k] || [0, 0, 0], pos = [], nor = [], col = [], mt = [], idx = [];
      p.faces.forEach(function (F) {
        var base = pos.length / 3, c = mat(F.f), m = c.m; if (Array.isArray(c.c)) q.setRGB(c.c[0] / 255, c.c[1] / 255, c.c[2] / 255, 'srgb'); else q.set(c.c);
        F.v.forEach(function (a) { var h = Math.round(a[0] * 50) + ',' + Math.round(a[1] * 50) + ',' + Math.round(a[2] * 50), x = 0, y = 0, z = 0; p.at[h].forEach(function (o) { if (o.n[0] * F.n[0] + o.n[1] * F.n[1] + o.n[2] * F.n[2] > crease) { x += o.n[0] * o.w; y += o.n[1] * o.w; z += o.n[2] * o.w; } }); var l = Math.hypot(x, y, z) || 1;
          pos.push(a[0] - P0[0], a[1] - P0[1], a[2] - P0[2]); nor.push(x / l, y / l, z / l); col.push(q.r, q.g, q.b); mt.push(m[0] * 255, m[1] * 255, m[2] * 255, 0); });
        for (var i = 1; i < F.v.length - 1; i++) idx.push(base, base + i, base + i + 1);
      });
      var g = new G.T.BufferGeometry(); g.setAttribute('position', new G.T.BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('normal', new G.T.BufferAttribute(new Float32Array(nor), 3)); g.setAttribute('color', new G.T.BufferAttribute(new Float32Array(col), 3)); g.setAttribute('aMat', new G.T.BufferAttribute(new Uint8Array(mt), 4, true)); g.setIndex(idx); g.computeBoundingSphere(); out[k] = g;
    });
    return out;
  };
  // colours of a ground: fn(x, z, colour) changes the colour of each point
  P.paint = function (geo, fn) { var p = geo.attributes.position, c = geo.attributes.color, q = new G.T.Color(); for (var i = 0; i < p.count; i++) { q.setRGB(c.getX(i), c.getY(i), c.getZ(i)); fn(p.getX(i), p.getZ(i), q, p.getY(i)); c.setXYZ(i, q.r, q.g, q.b); } return geo; };
  // smooth value noise, about -1..1
  P.wave = function (x, z) { return (Math.sin(x * .9 + Math.sin(z * .7) * 1.3) + Math.sin(z * 1.1 - x * .35 + 1.7) + Math.sin((x + z) * .53 + 4)) / 3; };
  // runs draw(now) while the element has class "on" and the page is visible; about `fps` pictures a second
  P.watch = function (el, draw, fps) {
    var going = false, last = 0, gap = 1000 / (fps || 40) - 4, doc = root.document;
    function live() { return el.classList.contains('on') && !doc.hidden; }
    function tick(now) { if (!live()) { going = false; return; } root.requestAnimationFrame(tick); if (now - last < gap) return; last = now; draw(now); }
    function go() { if (!going && live()) { going = true; root.requestAnimationFrame(tick); } }
    new root.MutationObserver(go).observe(el, { attributes: true, attributeFilter: ['class'] }); doc.addEventListener('visibilitychange', go); go(); return go;
  };
  // lays the 3D canvas exactly under an element's box, as its first child; returns [w, h] and calls size only on change
  P.under = function (S, host, css) { var w = Math.max(2, host.clientWidth), h = Math.max(2, host.clientHeight), k = w + 'x' + h; if (S.canvas.parentNode !== host) { host.insertBefore(S.canvas, host.firstChild); S.at = ''; } if (S.at !== k) { S.at = k; S.canvas.style.cssText = 'position:absolute;left:0;top:0;pointer-events:none;' + (css || ''); S.size(w, h); return 2; } return 1; };
  root.G3P = P;
})(typeof window !== 'undefined' ? window : globalThis);
