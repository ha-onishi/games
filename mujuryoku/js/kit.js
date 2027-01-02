// kit.js : 計算と形づくりの道具
'use strict';
const TAU = Math.PI * 2, RAD = Math.PI / 180, V3 = THREE.Vector3, Qn = THREE.Quaternion;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x, lerp = (a, b, t) => a + (b - a) * t;
const sst = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const C = h => new THREE.Color(h).convertSRGBToLinear();
const v3 = (x = 0, y = 0, z = 0) => new V3(x, y, z);
let seed = 20270103; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const mat4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, sy = s, sz = s) => new THREE.Matrix4().compose(v3(x, y, z), new Qn().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), v3(s, sy, sz));

// 3次元のなめらかな乱数（岩と大陸に使う）
const PM = new Uint8Array(512); { const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = rnd() * (i + 1) | 0;[p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) PM[i] = p[i & 255]; }
const gr = (h, x, y, z) => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return (h & 1 ? -u : u) + (h & 2 ? -v : v); }, fd = t => t * t * t * (t * (t * 6 - 15) + 10);
function noise3(x, y, z) { const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z; const i = X & 255, j = Y & 255, k = Z & 255, u = fd(x), v = fd(y), w = fd(z), A = PM[i] + j, B = PM[i + 1] + j, a = PM[A] + k, b = PM[A + 1] + k, c = PM[B] + k, d = PM[B + 1] + k;
  return lerp(lerp(lerp(gr(PM[a], x, y, z), gr(PM[c], x - 1, y, z), u), lerp(gr(PM[b], x, y - 1, z), gr(PM[d], x - 1, y - 1, z), u), v), lerp(lerp(gr(PM[a + 1], x, y, z - 1), gr(PM[c + 1], x - 1, y, z - 1), u), lerp(gr(PM[b + 1], x, y - 1, z - 1), gr(PM[d + 1], x - 1, y - 1, z - 1), u), v), w); }
const fbm3 = (x, y, z, o) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise3(x, y, z); x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 1.3; a *= .5; } return s; };

// 形をまとめて1つにする（頂点に色を塗る）
class GB {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(g, col, m) { g = g.index ? g.toNonIndexed() : g.clone(); if (m) g.applyMatrix4(m); const p = g.attributes.position, n = g.attributes.normal, fn = typeof col === 'function', c0 = fn ? null : C(col);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), c = fn ? col(x, y, z) : c0; this.p.push(x, y, z); this.n.push(n.getX(i), n.getY(i), n.getZ(i)); this.c.push(c.r, c.g, c.b); } return this; }
  box(w, h, d, x, y, z, col, rx = 0, ry = 0, rz = 0) { return this.add(new THREE.BoxGeometry(w, h, d), col, mat4(x, y, z, rx, ry, rz)); }
  // a から b への円柱
  rod(a, b, r0, r1, col, seg = 20, open = false) { const A = v3(...a), B = v3(...b), d = B.clone().sub(A), L = d.length(), q = new Qn().setFromUnitVectors(v3(0, 1, 0), d.normalize()); return this.add(new THREE.CylinderGeometry(r1, r0, L, seg, 1, open), col, new THREE.Matrix4().compose(A.add(B).multiplyScalar(.5), q, v3(1, 1, 1))); }
  geo() { const g = new THREE.BufferGeometry(), f = a => new THREE.Float32BufferAttribute(a, 3); g.setAttribute('position', f(this.p)); g.setAttribute('normal', f(this.n)); g.setAttribute('color', f(this.c)); return g; }
}

// 断面の輪をつないで胴体や翼の面を作る
function loft(rings, uv) {
  const n = rings[0].length, p = [], t = [], ix = [];
  rings.forEach((r, i) => r.forEach((v, j) => { p.push(v[0], v[1], v[2]); t.push(uv ? uv(v, j / (n - 1)) : i / (rings.length - 1), j / (n - 1)); }));
  for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + 1, c = a + n, d = c + 1; ix.push(a, c, b, b, c, d); }
  const cap = (i, flip) => { const c = rings[i].reduce((s, v) => [s[0] + v[0] / n, s[1] + v[1] / n, s[2] + v[2] / n], [0, 0, 0]), k = p.length / 3; p.push(...c); t.push(uv ? uv(c, 0) : 0, .02); for (let j = 0; j < n - 1; j++) flip ? ix.push(k, i * n + j + 1, i * n + j) : ix.push(k, i * n + j, i * n + j + 1); };
  cap(0, false); cap(rings.length - 1, true);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t, 2)); g.setIndex(ix); g.computeVertexNormals();
  const N = g.attributes.normal; for (let i = 0; i < rings.length; i++) { const a = i * n, b = a + n - 1, v = new THREE.Vector3(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); }
  return g;
}
// 胴体：[z, 幅, 高さ, 中心の高さ, 角ばり] を滑らかに補間
function fuselage(S, seg = 36, sub = 6) {
  const cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), R = [];
  for (let i = 0; i < S.length - 1; i++) for (let k = 0; k < sub + (i === S.length - 2 ? 1 : 0); k++) {
    const q = [0, 1, 2, 3, 4].map(m => m ? cr(S[Math.max(i - 1, 0)][m], S[i][m], S[i + 1][m], S[Math.min(i + 2, S.length - 1)][m], k / sub) : lerp(S[i][0], S[i + 1][0], k / sub)), ring = [];
    for (let j = 0; j <= seg; j++) { const a = -Math.PI / 2 + j / seg * TAU, c = Math.cos(a), s = Math.sin(a), e = 2 / q[4]; ring.push([Math.sign(c) * Math.pow(Math.abs(c), e) * q[1] / 2, q[3] + Math.sign(s) * Math.pow(Math.abs(s), e) * q[2] / 2, q[0]]); }
    R.push(ring);
  }
  const z0 = S[0][0], z1 = S[S.length - 1][0]; return loft(R, v => (v[2] - z0) / (z1 - z0));
}
// 翼：[スパン位置, 高さ, 前縁z, 翼弦, 厚み]。vertical=true で垂直尾翼
function wing(S, vertical) {
  const A = [[1, 0], [.8, .035], [.55, .078], [.3, .1], [.12, .078], [.03, .04], [0, 0], [.03, -.026], [.12, -.04], [.3, -.045], [.55, -.035], [.8, -.016], [1, 0]];
  return loft(S.map(([x, y, z, c, t]) => A.map(([u, w]) => { const k = w * c * t * 8; return vertical ? [w * c * t * (w < 0 ? 16 : 7.2), x, z + u * c] : [x, y + k, z + u * c]; })));
}
