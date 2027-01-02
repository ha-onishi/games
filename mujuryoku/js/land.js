// land.js : 地球に降りたときの島・海・空・滑走路（「離着陸びより」の世界）
'use strict';
const LAND = (() => {
const TAU = Math.PI * 2, RAD = Math.PI / 180;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const sst = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const C = h => new THREE.Color(h).convertSRGBToLinear();
let seed = 20270102;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

// ---- 滑走路。1行足せば増やせる。hdg=着陸するときの方位、toRev=離陸は逆向き ----
const RWYS = [
  { id: 'shio', name: 'しおかぜ空港', lv: 1, x: -600, z: 5350, hdg: 270, len: 2500, wid: 45, elev: 5, glide: 3, dist: 2700, lat: 340, ext: 170, bl: 260,
    note: '海沿いの長い滑走路。幅も長さも余裕があり、真っすぐ降りるだけ。' },
  { id: 'misaki', name: 'みさき飛行場', lv: 2, x: -7350, z: 1100, hdg: 90, len: 1000, wid: 30, elev: 72, glide: 3.5, dist: 2300, lat: 130, ext: 90, bl: 150,
    note: '岬の台地の上。海から近づくと、崖のふちから滑走路が始まる。' },
  { id: 'tani', name: 'やまあい飛行場', lv: 3, x: 3300, z: 250, hdg: 290, len: 750, wid: 23, elev: 165, glide: 4, dist: 2300, lat: 100, ext: 80, bl: 170, toRev: true,
    note: '谷をさかのぼって降りる。奥は山なので、離陸は来た方へ戻る。' },
  { id: 'hanare', name: 'はなれ島飛行場', lv: 4, x: 9000, z: 2600, hdg: 135, len: 480, wid: 20, elev: 30, glide: 3.5, dist: 2000, lat: 85, ext: 75, bl: 80,
    note: '島の端から端までが滑走路。手前も奥も海。' },
  { id: 'kumo', name: 'くものうえ飛行場', lv: 5, x: -2600, z: -4300, hdg: 150, len: 380, wid: 16, elev: 640, glide: 4, dist: 1900, lat: 80, ext: 70, bl: 110, toRev: true,
    note: '標高640m、山のてっぺんの380m。離陸は崖から海へ飛び出す。' }
];
for (const r of RWYS) {
  const a = r.hdg * RAD;
  r.f = [Math.sin(a), -Math.cos(a)]; r.r = [Math.cos(a), Math.sin(a)];
  const n = h => String(((Math.round(h / 10) + 35) % 36) + 1).padStart(2, '0');
  r.no = n(r.hdg); r.noB = n(r.hdg + 180); r.aim = Math.min(300, r.len * .2);
}
const toUV = (r, x, z) => { const dx = x - r.x, dz = z - r.z; return [dx * r.f[0] + dz * r.f[1], dx * r.r[0] + dz * r.r[1]]; };
const fromUV = (r, u, v) => [r.x + r.f[0] * u + r.r[0] * v, r.z + r.f[1] * u + r.r[1] * v];

// ---- ノイズ ----
const PERM = new Uint8Array(512), GX = new Float32Array(256), GZ = new Float32Array(256);
{ const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = rnd() * (i + 1) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255];
  for (let i = 0; i < 256; i++) { const a = rnd() * TAU; GX[i] = Math.cos(a) * 1.5; GZ[i] = Math.sin(a) * 1.5; } }
function noise(x, z) {
  const X = Math.floor(x), Z = Math.floor(z), fx = x - X, fz = z - Z, i = X & 255, j = Z & 255;
  const a = PERM[PERM[i] + j], b = PERM[PERM[i + 1] + j], c = PERM[PERM[i] + j + 1], d = PERM[PERM[i + 1] + j + 1];
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  return lerp(lerp(GX[a] * fx + GZ[a] * fz, GX[b] * (fx - 1) + GZ[b] * fz, u), lerp(GX[c] * fx + GZ[c] * (fz - 1), GX[d] * (fx - 1) + GZ[d] * (fz - 1), u), v);
}
const fbm = (x, z, o) => { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise(x, z); x = x * 2.03 + 17; z = z * 2.03 + 5; a *= .5; } return s; };
const ridged = (x, z, o) => { let s = 0, a = .55, w = 1; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(noise(x, z)) * 1.25; n *= n * w; w = clamp(n * 1.6, 0, 1); s += a * n; x = x * 2.05 + 11; z = z * 2.05 + 31; a *= .5; } return s; };
const gau = (x, z, cx, cz, sx, sz) => { const a = (x - cx) / sx, b = (z - cz) / sz; return Math.exp(-a * a - b * b); };

// ---- 高さ ----
const WS = 24000, ISLETS = [[-9800, -2200, 260, 70], [-5200, 6900, 210, 46], [6900, 5200, 330, 85], [8100, 300, 190, 55], [10300, 4300, 170, 40], [-8900, 4200, 240, 62], [5900, -6400, 380, 120], [7700, -4700, 210, 70], [1800, 7600, 180, 38]];
function rawH(x, z) {
  const q = Math.hypot(x / 9300, (z + 300) / 8000);
  let h = -60;
  if (q < 1) {
    const wx = x + fbm(x / 2600 + 7, z / 2600, 3) * 1700, wz = z + fbm(x / 2600, z / 2600 + 9, 3) * 1500;
    const m = 1 - Math.hypot(wx / 6700, (wz + 250) / 5500);
    if (m < 0) h = m * 250;
    else {
      const rid = ridged(x / 2500, z / 2500, 6);
      h = 9 * sst(0, .035, m) + m * 60 + (fbm(x / 1500, z / 1500, 5) * .9 + .42) * 200 * sst(.07, .42, m);
      h += gau(x, z, 700, -1700, 2200, 1700) * (300 + rid * 1020);
      h += (gau(x, z, 4000, -1250, 1500, 620) + gau(x, z, 3500, 2000, 1700, 620)) * (150 + rid * 430);
      const d = Math.hypot(x + 2600, z + 4300);
      if (d < 2600) h = Math.max(h, 655 * Math.pow(1 - sst(150, 2300, d), 1.35) + rid * 150 * sst(2400, 900, d) - 60);
    }
  }
  if (x < -4800) { const c = 1 - Math.hypot((x + 7100 + fbm(z / 500, x / 700, 3) * 500) / 2350, (z - 1100 + fbm(x / 600, z / 600, 3) * 420) / 760); h = Math.max(h, c < 0 ? c * 330 : 66 * sst(0, .11, c) + 8 * sst(.1, .5, c)); }
  if (x > 8000) { const w = fbm(x / 260, z / 260, 3) * .5, [u, v] = toUV(RWYS[3], x, z); const c = 1 - Math.hypot(u / 470, v / 250) + w * .5; h = Math.max(h, c < 0 ? c * 150 : 29 * sst(0, .22, c) + 3 * c); }
  for (const s of ISLETS) { const d = Math.hypot(x - s[0], z - s[1]) / s[2]; if (d < 2) { const c = 1 - d + fbm(x / 140, z / 140, 3) * .8; h = Math.max(h, c < 0 ? c * 90 : s[3] * sst(0, .35, c) + ridged(x / 200, z / 200, 3) * 26 * c); } }
  return h;
}
function height(x, z) {
  let h = rawH(x, z);
  for (const r of RWYS) {
    const [u, v] = toUV(r, x, z), L = r.len / 2, av = Math.abs(v);
    if (Math.abs(u) > L + 5200 || av > 1800) continue;
    const D = -u - L, E = u - L;
    if (r.id === 'tani' && D > -r.len - 250 && D < 4700) h = Math.min(h, Math.max(r.elev - Math.tan(2.5 * RAD) * Math.max(D, 0), -14) + Math.pow(Math.max(av - 150, 0) / 400, 1.6) * 330);
    if (D > 0) h = Math.min(h, r.elev - 5 + Math.tan((r.glide - 1.5) * RAD) * D + Math.pow(Math.max(av - 110 - D * .04, 0) / 300, 1.5) * 260);
    if (E > 0 && !r.toRev) h = Math.min(h, r.elev - 4 + Math.tan(3 * RAD) * E + Math.pow(Math.max(av - 130 - E * .06, 0) / 300, 1.5) * 260);
    const d = Math.hypot(Math.max(Math.abs(u) - L - r.ext, 0), Math.max(av - r.lat, 0));
    if (d < r.bl) h = lerp(r.elev, h, sst(0, r.bl, d));
  }
  return Math.max(h, -60);
}

// ---- 共通のシェーダー：空の色と空気遠近。全部の素材がこれを通る ----
const V3 = THREE.Vector3;
// uCam は自前で渡す（three.js は Lambert 素材にカメラ位置を渡さないため）
const U = { uCam: { value: new V3() }, uSun: { value: new V3(0, 1, 0) }, uSunC: { value: new V3() }, uAmb: { value: new V3() }, uZen: { value: new V3() }, uHor: { value: new V3() }, uGlow: { value: new V3() },
  uFog: { value: 1e-4 }, uT: { value: 0 }, uNight: { value: 0 }, uHi: { value: 0 }, uN: { value: null }, uM: { value: null }, uH: { value: null }, uPx: { value: 800 },
  uLP: { value: new V3() }, uLD: { value: new V3(0, 0, -1) }, uLI: { value: 0 } };
const SKY = `uniform vec3 uCam,uSun,uSunC,uAmb,uZen,uHor,uGlow,uLP,uLD;uniform float uFog,uT,uNight,uLI,uHi;uniform sampler2D uN;
vec3 skyc(vec3 d){float y=max(d.y,0.);vec3 c=mix(uHor,uZen,pow(smoothstep(0.,mix(.8,.34,uHi),y),.62));c*=mix(1.,mix(.72,.3,smoothstep(0.,.5,y)),uHi);
float a=max(dot(normalize(vec3(d.x,1e-4,d.z)),normalize(vec3(uSun.x,1e-4,uSun.z))),0.);float s=max(dot(d,uSun),0.);
c=mix(c,uGlow,clamp(pow(a,3.)*exp(-y*5.)*.85,0.,1.));return c+uSunC*(pow(s,7.)*.04+pow(s,80.)*.14+pow(s,900.)*.55);}
vec3 atmo(vec3 c,vec3 p){vec3 v=p-uCam;float d=length(v);v/=max(d,1e-3);d*=4200./max(uCam.y,4200.);float k=exp(-max(min(p.y,uCam.y),0.)/1500.);
float f=1.-exp(-pow(d*uFog*mix(.45,1.,k),1.35));return mix(c,skyc(normalize(vec3(v.x,max(v.y,0.)*.6,v.z))),f);}
float cshade(vec2 w){return 1.-.42*(1.-uNight)*(1.-uHi)*smoothstep(.5,.66,texture2D(uN,(w+uT*vec2(9.,4.))/9000.).r);}
vec3 lamp(vec3 p){vec3 v=p-uLP;float d=length(v);return vec3(1.,.93,.78)*uLI*smoothstep(.9,.985,dot(v/max(d,.1),uLD))*2600./(d*d+900.);}`;
const SWAP = { v: [['#include <fog_pars_vertex>', 'varying vec3 vWP;'], ['#include <fog_vertex>', 'vec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvWP=(modelMatrix*wq).xyz;']],
  f: [['#include <fog_pars_fragment>', 'varying vec3 vWP;' + SKY], ['#include <fog_fragment>', ''], ['#include <output_fragment>', THREE.ShaderChunk.output_fragment + '\ngl_FragColor.rgb=atmo(gl_FragColor.rgb,vWP);']] };
function patch(mat, key = '', o = {}) {
  mat.customProgramCacheKey = () => 'land' + key;
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.u || {});
    for (const [a, b] of [...(o.v || []), ...SWAP.v]) s.vertexShader = s.vertexShader.replace(a, b);
    for (const [a, b] of [...(o.f || []), ...SWAP.f]) s.fragmentShader = s.fragmentShader.replace(a, b);
  };
  return mat;
}
const lam = (p = {}) => patch(new THREE.MeshLambertMaterial({ vertexColors: true, ...p }), 'lam');

// ---- 形をまとめて1つにする ----
class GB {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(g, col, m) {
    g = g.index ? g.toNonIndexed() : g.clone(); if (m) g.applyMatrix4(m);
    const p = g.attributes.position, n = g.attributes.normal, fn = typeof col === 'function', c0 = fn ? null : C(col);
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), c = fn ? col(x, y, z) : c0; this.p.push(x, y, z); this.n.push(n.getX(i), n.getY(i), n.getZ(i)); this.c.push(c.r, c.g, c.b); }
    return this;
  }
  box(w, h, d, x, y, z, col, ry = 0, rx = 0, rz = 0) { return this.add(new THREE.BoxGeometry(w, h, d), col, mat4(x, y, z, rx, ry, rz)); }
  cyl(a, b, h, s, x, y, z, col, rx = 0, rz = 0, ry = 0) { return this.add(new THREE.CylinderGeometry(a, b, h, s), col, mat4(x, y, z, rx, ry, rz)); }
  geo() { const g = new THREE.BufferGeometry(), f = a => new THREE.Float32BufferAttribute(a, 3); g.setAttribute('position', f(this.p)); g.setAttribute('normal', f(this.n)); g.setAttribute('color', f(this.c)); return g; }
}
const mat4 = (x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1, sy = s, sz = s) => new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new V3(s, sy, sz));
function gable(w, h, l) { // 切妻屋根
  const a = w / 2, b = l / 2, t = [[-a, 0, b], [a, 0, b], [0, h, b], [a, 0, -b], [-a, 0, -b], [0, h, -b]], f = [0, 1, 2, 3, 4, 5, 1, 3, 5, 1, 5, 2, 4, 0, 2, 4, 2, 5];
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(f.flatMap(i => t[i]), 3)); g.computeVertexNormals(); return g;
}

// ---- 光の点（滑走路灯、町の灯り） ----
function lightPoints(list, dyn) {
  const g = new THREE.BufferGeometry(), n = list.length, p = new Float32Array(n * 3), c = new Float32Array(n * 3), s = new Float32Array(n * 3);
  list.forEach((l, i) => { p.set([l.x, l.y, l.z], i * 3); const k = C(l.c); c.set([k.r, k.g, k.b], i * 3); s.set([l.s || 1, l.day ?? .12, l.fl || 0], i * 3); });
  g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const ca = new THREE.BufferAttribute(c, 3); if (dyn) ca.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aC', ca); g.setAttribute('aS', new THREE.BufferAttribute(s, 3));
  const m = new THREE.Points(g, LPM); m.frustumCulled = false; m.renderOrder = 6; return m;
}
const LPM = new THREE.ShaderMaterial({
  uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: `attribute vec3 aC,aS;varying vec3 vC;uniform float uPx,uNight,uT,uFog;
  void main(){vec4 w=modelMatrix*vec4(position,1.);vec4 m=viewMatrix*w;float d=-m.z;gl_Position=projectionMatrix*m;gl_Position.z-=.0004*gl_Position.w;
  float i=mix(aS.y,1.,uNight);if(aS.z>0.)i*=pow(max(sin(uT*aS.z+aS.z*7.),0.),24.);
  float px=aS.x*uPx*3.2/max(d,1.);gl_PointSize=clamp(px,2.2,mix(7.+uPx*.005,10.+uPx*.018,uNight)*min(aS.x,2.));i*=clamp(px/2.2*3.,.12,1.);vC=aC*i*exp(-pow(d*uFog*.7,1.3));}`,
  fragmentShader: `varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.;float a=exp(-r*r*5.)*.55+smoothstep(.42,.2,r);gl_FragColor=vec4(vC*a*smoothstep(1.,.8,r)*1.6,1.);
  #include <encodings_fragment>
  }`
});

// ---- 時間帯 ----
const sunDir = (el, az) => new V3(Math.sin(az * RAD) * Math.cos(el * RAD), Math.sin(el * RAD), -Math.cos(az * RAD) * Math.cos(el * RAD));
const TIMES = {
  morning: { n: '朝', sun: [21, 58], sc: '#ffdfb4', si: 2.9, amb: '#8fbaf0', ai: .6, gnd: '#6f7a50', zen: '#1c66bf', hor: '#b9d6ea', glow: '#ffe3b8', fog: 1 / 19000, night: 0, ex: .95 },
  day: { n: '昼', sun: [50, 148], sc: '#fff1d8', si: 2.7, amb: '#8fbdf0', ai: .58, gnd: '#6f7350', zen: '#0b4cae', hor: '#8cc6ee', glow: '#c4e3f6', fog: 1 / 21000, night: 0, ex: .86 },
  evening: { n: '夕', sun: [7.5, 283], sc: '#ffc597', si: 2.5, amb: '#8fabe0', ai: .72, gnd: '#5f6460', zen: '#34569f', hor: '#dca796', glow: '#ff9148', fog: 1 / 17500, night: .25, ex: 1.0 },
  night: { n: '夜', sun: [36, 205], sc: '#9fc0ff', si: .5, amb: '#6f8fd0', ai: .2, gnd: '#26304a', zen: '#040a1c', hor: '#15294c', glow: '#2a4676', fog: 1 / 15500, night: 1, ex: 1.15 }
};
const lin = h => { const c = C(h); return new V3(c.r, c.g, c.b); };

async function buildWorld(scene, renderer, onProg) {
  const W = { rw: RWYS }, breathe = () => new Promise(r => setTimeout(r)); let t0 = performance.now();
  const tick = async p => { if (performance.now() - t0 > 40) { onProg(p); await breathe(); t0 = performance.now(); } };

  // 繰り返せるノイズ画像（R,G=むら、B,A=傾き）
  { const S = 256, a = new Float32Array(S * S), b = new Float32Array(S * S);
    const per = (arr, ox, base) => { const lat = {}; const g = (i, j, n, o) => lat[o + '_' + ((i % n + n) % n) + '_' + ((j % n + n) % n)] ??= rnd();
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let s = 0, am = .5, n = base; for (let o = 0; o < 5; o++) { const u = x / S * n, v = y / S * n, i = Math.floor(u), j = Math.floor(v), fu = sst(0, 1, u - i), fv = sst(0, 1, v - j); s += am * lerp(lerp(g(i, j, n, o), g(i + 1, j, n, o), fu), lerp(g(i, j + 1, n, o), g(i + 1, j + 1, n, o), fu), fv); am *= .5; n *= 2; } arr[y * S + x] = s; } };
    per(a, 0, 5); per(b, 9, 7); const d = new Uint8Array(S * S * 4), nz = v => clamp((v - .485) * 1.7 + .5, 0, 1) * 255;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, gx = a[y * S + (x + 1) % S] - a[y * S + (x + S - 1) % S], gz = a[((y + 1) % S) * S + x] - a[((y + S - 1) % S) * S + x]; d.set([nz(a[i]), nz(b[i]), clamp(.5 - gx * 4.5, 0, 1) * 255, clamp(.5 - gz * 4.5, 0, 1) * 255], i * 4); }
    const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.needsUpdate = true; U.uN.value = t; }
  await tick(.05);

  // 高さを焼く
  const T = 960, N = 480, T1 = T + 1, H = new Float32Array(T1 * T1), cs = WS / T, hw = WS / 2;
  for (let j = 0; j <= T; j++) { for (let i = 0; i <= T; i++) H[j * T1 + i] = height(i * cs - hw, j * cs - hw); await tick(.05 + .6 * j / T); }
  const gs = WS / N, hN = (i, j) => H[clamp(j, 0, N) * 2 * T1 + clamp(i, 0, N) * 2];
  W.terrain = (x, z) => { const u = (x + hw) / gs, v = (z + hw) / gs; if (u < 0 || v < 0 || u >= N || v >= N) return -60; const i = u | 0, j = v | 0, fx = u - i, fz = v - j, b = hN(i + 1, j), c = hN(i, j + 1); return fx + fz < 1 ? hN(i, j) * (1 - fx - fz) + b * fx + c * fz : hN(i + 1, j + 1) * (fx + fz - 1) + c * (1 - fx) + b * (1 - fz); };
  W.runwayAt = (x, z, m = 0) => RWYS.find(r => { const [u, v] = toUV(r, x, z); return Math.abs(u) <= r.len / 2 + m && Math.abs(v) <= r.wid / 2 + m; });
  const apron = { u0: -150, u1: 420, v0: 95, v1: 215 };
  W.ground = (x, z) => { const r = W.runwayAt(x, z, 1); if (r) return { h: r.elev + .05, t: 'rw', r }; const [u, v] = toUV(RWYS[0], x, z); if (v > 20 && v < apron.v1 && u > apron.u0 && u < apron.u1) return { h: RWYS[0].elev + .04, t: 'rw', r: null }; const h = W.terrain(x, z); return h > .2 ? { h, t: 'land' } : { h: 0, t: 'sea' }; };
  const offAir = (x, z, e, a) => RWYS.some(r => { const [u, v] = toUV(r, x, z); return Math.abs(v) < r.wid / 2 + (r.lv > 3 ? Math.min(e, 38) : e) && Math.abs(u) < r.len / 2 + a; });
  const forestAt = (x, z, h, s) => h < 7 || h > 720 || s > .42 ? 0 : sst(-.1, .12, fbm(x / 1100 + 40, z / 1100, 4) + sst(60, 220, h) * .32 - .06) * sst(7, 16, h) * sst(.42, .3, s) * sst(720, 600, h);
  const fieldAt = (x, z, h, s) => h < 6 || h > 130 || s > .07 ? 0 : sst(-.02, .08, fbm(x / 1700 - 20, z / 1700 + 8, 3) + .1) * sst(.07, .035, s);
  { const d = new Uint8Array(T * T * 4), e = new Uint8Array(T * T * 4);
    for (let j = 0; j < T; j++) { for (let i = 0; i < T; i++) {
      const k = j * T1 + i, h = H[k], gx = (H[j * T1 + Math.min(i + 1, T)] - H[j * T1 + Math.max(i - 1, 0)]) / (2 * cs), gz = (H[Math.min(j + 1, T) * T1 + i] - H[Math.max(j - 1, 0) * T1 + i]) / (2 * cs), q = 1 / Math.hypot(gx, 1, gz), x = i * cs - hw, z = j * cs - hw, o = (j * T + i) * 4; let fo = 0, fi = 0;
      if (h > 3) { const s = 1 - q; if (!offAir(x, z, 130, 480)) { fi = fieldAt(x, z, h, s); fo = forestAt(x, z, h, s) * (1 - fi); } }
      d[o] = (-gx * q * .5 + .5) * 255; d[o + 1] = (-gz * q * .5 + .5) * 255; d[o + 2] = fo * 255; d[o + 3] = fi * 255; e[o] = clamp((h + 40) / 60, 0, 1) * 255; e[o + 3] = 255; }
      await tick(.65 + .15 * j / T); }
    const mk = a => { const t = new THREE.DataTexture(a, T, T); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }; U.uM.value = mk(d); U.uH.value = mk(e); }

  // 地形
  const UVW = `(w/${WS}.+.5+${(.5 / T).toFixed(6)})`;
  const terrMat = patch(new THREE.MeshLambertMaterial(), 'terr', { f: [
    ['#include <fog_pars_fragment>', '#include <fog_pars_fragment>\nuniform sampler2D uM;float h1(vec2 p){p=fract(p*vec2(.1031,.1131));p+=dot(p,p.yx+33.3);return fract((p.x+p.y)*p.x*37.7);}'],
    ['#include <color_fragment>', `vec2 w=vWP.xz;float h=vWP.y,dist=length(vWP-uCam);vec4 mk=texture2D(uM,${UVW});
    vec4 n1=texture2D(uN,w/2300.),n2=texture2D(uN,mat2(.8,.6,-.6,.8)*w/390.+.3),n3=mix(texture2D(uN,mat2(.94,.34,-.34,.94)*w/61.+.7),texture2D(uN,mat2(.5,-.866,.866,.5)*w/97.),.5),n4=texture2D(uN,mat2(.6,.8,-.8,.6)*w/21.);
    n3.rg=mix(vec2(.5),.5+(n3.rg-.5)*1.5,1.-.6*smoothstep(500.,2200.,dist));float nr=1.-smoothstep(300.,2600.,dist),vn=1.-smoothstep(40.,700.,dist)*.9;vec2 nxz=mk.xy*2.-1.;float ny=sqrt(max(1.-dot(nxz,nxz),.05)),slope=1.-ny;
    float rk=smoothstep(.17,.3,slope+(n2.r-.5)*.16+(n3.g-.5)*.1*nr);float fo=smoothstep(.3,.62,mk.b+(n2.g-.5)*.5)*(1.-rk*.8),fi=smoothstep(.45,.6,mk.a)*(1.-rk);
    vec3 gr=mix(vec3(.075,.165,.028),vec3(.185,.235,.055),n1.r*.7+n2.r*.3)*(.72+.56*n3.r)*1.;
    gr=mix(gr,vec3(.19,.21,.075)*(.62+.76*n3.r),smoothstep(480.,760.,h));gr*=mix(1.,clamp(1.+(n4.g-.5)*.62+(n4.r-.5)*.42,.5,1.5),vn);
    vec3 fr=mix(vec3(.018,.055,.022),vec3(.07,.135,.03),n3.r*.65+n2.r*.35)*(.75+.5*n1.g);
    vec2 fp=mat2(.866,.5,-.5,.866)*w;float row=floor(fp.y/120.);fp.x+=h1(vec2(row,3.))*190.;vec2 id=vec2(floor(fp.x/190.),row),fq=vec2(fract(fp.x/190.)*190.,fract(fp.y/120.)*120.);float hs=h1(id+7.);
    vec3 fc=hs<.2?vec3(.5,.41,.05):hs<.42?vec3(.13,.27,.045):hs<.62?vec3(.42,.33,.13):hs<.8?vec3(.2,.34,.07):hs<.95?vec3(.19,.12,.07):vec3(.27,.17,.33);
    fc*=.88+.24*n3.g;fc*=1.-.2*vn*step(.5,fract(fp.y/2.6));float ed=min(min(fq.x,190.-fq.x),min(fq.y,120.-fq.y));fc=mix(vec3(.05,.1,.03),fc,smoothstep(2.5,6.5,ed));
    vec3 rc=mix(vec3(.19,.165,.14),vec3(.37,.33,.28),n2.g*.55+n3.r*.45)*(.72+.5*texture2D(uN,vec2(h/42.,(w.x+w.y)/160.)).r);
    vec3 c=mix(mix(gr,fc,fi),fr,fo);c=mix(c,rc,rk);
    float sn=smoothstep(800.,930.,h+(n2.r-.5)*300.+(n3.r-.5)*90.)*(1.-smoothstep(.34,.52,slope));c=mix(c,vec3(.83,.88,.95),sn);
    float sd=1.-smoothstep(2.6,4.6,h+(n2.r-.5)*2.5);c=mix(c,vec3(.62,.52,.35)*(.85+.3*n3.r)*mix(.62,1.,smoothstep(.2,1.3,h)),sd*(1.-rk*.6));
    vec2 bp=(n2.ba-.5)*(.5+rk*.9)*(1.-sn*.6)+(n3.ba-.5)*(.45+fo*1.3+rk*.9)*nr+(n4.ba-.5)*.35*vn;bp*=1.-fi*.8;
    vec3 wn=normalize(vec3(nxz.x+bp.x*.55,ny,nxz.y+bp.y*.55));diffuseColor.rgb=c*cshade(w);totalEmissiveRadiance+=c*lamp(vWP);`],
    ['#include <normal_fragment_maps>', 'normal=normalize((viewMatrix*vec4(wn,0.)).xyz);'] ] });
  const Q = 32, M = N / Q, idx = []; for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { const a = j * (Q + 1) + i, b = a + 1, c = a + Q + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  const index = new THREE.BufferAttribute(new Uint16Array(idx), 1);
  for (let cj = 0; cj < M; cj++) for (let ci = 0; ci < M; ci++) {
    const p = new Float32Array((Q + 1) ** 2 * 3), nn = new Float32Array(p.length); let k = 0, mx = -99;
    for (let j = 0; j <= Q; j++) for (let i = 0; i <= Q; i++) { const a = ci * Q + i, b = cj * Q + j, h = hN(a, b); mx = Math.max(mx, h); p[k] = a * gs - hw; p[k + 1] = h; p[k + 2] = b * gs - hw; nn[k + 1] = 1; k += 3; }
    if (mx < -.5) continue;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setIndex(index);
    const m = new THREE.Mesh(g, terrMat); m.receiveShadow = true; m.matrixAutoUpdate = false; scene.add(m);
  }
  onProg(.84); await breathe();

  // 海
  const LA = { value: 1 }; W.alpha = LA; const sea = new THREE.Mesh(new THREE.PlaneGeometry(130000, 130000, 8, 8).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: { ...U, uA: LA }, transparent: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 30,
    vertexShader: 'varying vec3 vWP;void main(){vec4 w=modelMatrix*vec4(position,1.);vWP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
    fragmentShader: `varying vec3 vWP;uniform sampler2D uH;uniform float uA;${SKY}
    void main(){vec2 w=vWP.xz;vec3 V=uCam-vWP;float d=length(V);V/=d;float hh=texture2D(uH,${UVW}).r*60.-40.;float dep=max(-hh,0.);
    vec2 a=(texture2D(uN,w/29.+uT*vec2(.016,.024)).ba-.5)+(texture2D(uN,w/73.-uT*vec2(.014,.007)).ba-.5);vec2 b=(texture2D(uN,w/390.+uT*vec2(.0035,.0022)).ba-.5)+(texture2D(uN,w/1900.-uT*.0006).ba-.5)*.6;
    vec3 n=normalize(vec3(a.x*.34/(1.+d/900.)+b.x*.3,1.,a.y*.34/(1.+d/900.)+b.y*.3));vec3 R=reflect(-V,n);R.y=abs(R.y)+.02;R=normalize(R);
    float F=.02+.75*pow(1.-max(dot(normalize(mix(vec3(0.,1.,0.),n,.6)),V),0.),5.);float big=texture2D(uN,w/5200.+uT*.0004).r;
    float k=1.-exp(-dep*.13);vec3 c=mix(vec3(.13,.5,.46),vec3(.006,.085,.17)*(.75+.5*big),k);c=mix(vec3(.55,.5,.36),c,smoothstep(.0,2.4,dep));
    float sh=cshade(w);c*=(uAmb*.75+uSunC*(.12+.5*max(uSun.y,0.))*sh);
    vec3 Hh=normalize(V+uSun);float ro=mix(520.,90.,smoothstep(0.,7000.,d));float sp=pow(max(dot(normalize(vec3(n.x*1.5,1.,n.z*1.5)),Hh),0.),ro);
    c=mix(c,skyc(R),F);c+=uSunC*sp*1.5*sh;
    float wv=texture2D(uN,w/46.+vec2(uT*.012,-uT*.009)).r*.6+texture2D(uN,w/17.-uT*.02).g*.4;float fm=smoothstep(.5,.72,wv*.75+(1.-clamp(dep/3.2,0.,1.))*.5)*(1.-smoothstep(2.6,4.5,dep))*(1.-smoothstep(1500.,6000.,d)*.6);
    c=mix(c,(uAmb+uSunC*.35)*.8,fm*.8);c+=vec3(.2,.3,.34)*lamp(vWP)*.25;float nr=1.-smoothstep(13000.,30000.,length(w)),fr=1.-smoothstep(44000.,62000.,length(w-uCam.xz));gl_FragColor=vec4(atmo(c,vWP),max(nr,uA)*fr);
    #include <tonemapping_fragment>
    #include <encodings_fragment>
    }` })); sea.frustumCulled = false; sea.renderOrder = -2; scene.add(sea);

  // 空
  W.skyS = new THREE.Scene(); const sky = new THREE.Mesh(new THREE.SphereGeometry(40000, 48, 32), new THREE.ShaderMaterial({ uniforms: { ...U, uA: LA }, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vD;uniform float uA;${SKY}
    void main(){vec3 d=normalize(vD);vec3 c=skyc(d);float s=dot(d,uSun);float nt=smoothstep(.3,1.,uNight);
    if(nt>0.&&d.y>0.){vec3 q=d*190.,i=floor(q);float r=fract(sin(dot(i,vec3(12.99,78.23,37.72)))*43758.5);vec3 o=fract(q)-.5;c+=nt*step(.9955,r)*smoothstep(.42,.0,length(o))*vec3(.9,.95,1.)*(.35+.65*fract(r*977.))*smoothstep(.02,.25,d.y);}
    c+=mix(uSunC*3.2,vec3(1.5,1.6,1.75),nt)*smoothstep(mix(.99990,.99984,nt),mix(.99995,.99989,nt),s);
    if(d.y>.015){vec2 p=d.xz/(d.y+.09);float a=texture2D(uN,p*.055+uT*.00035).r,b=texture2D(uN,p*vec2(.16,.24)-uT*.0005).g;float e=smoothstep(.6,.95,a*.68+b*.36)*smoothstep(.015,.2,d.y)*(1.-nt*.75);
    c=mix(c,uAmb*.7+uSunC*(.2+.45*pow(max(s,0.),3.)),e*.62*(1.-uHi)*(1.-uHi));}
    gl_FragColor=vec4(c,uA);
    #include <tonemapping_fragment>
    #include <encodings_fragment>
    }` })); sky.frustumCulled = false; sky.material.transparent = true; sky.material.depthTest = false; W.skyS.add(sky);

  // 雲
  const cloudTex = (() => { const S = 256, d = new Uint8Array(S * S * 4), hS = S / 2; for (let v = 0; v < 4; v++) for (let y = 0; y < hS; y++) for (let x = 0; x < hS; x++) { const u = x / hS * 2 - 1, w = y / hS * 2 - 1, r = Math.hypot(u, w), f = fbm(u * 1.7 + v * 9, w * 1.7 + v * 5, 5); const a = sst(.02, .5, (1 - r) * 1.05 + f * .55 * (1 - sst(.75, 1, r)) - .08) * sst(1, .78, r), o = (((v >> 1) * hS + y) * S + (v & 1) * hS + x) * 4; d[o] = d[o + 1] = d[o + 2] = clamp(.5 + f * .9, 0, 1) * 255; d[o + 3] = a * 255; } const t = new THREE.DataTexture(d, S, S); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })();
  const clouds = [], CR = 11000; let np = 0;
  for (let i = 0; i < 46; i++) { const s = 170 + rnd() * rnd() * 480, k = 5 + (rnd() * 5 | 0), ps = []; for (let j = 0; j < k; j++) { const a = (j / (k - 1) - .5) * 2, sz = s * (1.05 - Math.abs(a) * .5) * (.75 + rnd() * .5); ps.push([a * s * 1.15, sz * .36 + rnd() * s * .12, (rnd() - .5) * s * .9, sz, rnd() * 4 | 0, rnd() < .5 ? 1 : -1]); } clouds.push({ x: (rnd() - .5) * 2 * CR, z: (rnd() - .5) * 2 * CR, y: 1050 + rnd() * 330, ps, a: rnd() * TAU, s }); np += k; }
  const cg = new THREE.InstancedBufferGeometry(); cg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); cg.setIndex([0, 1, 2, 0, 2, 3]);
  const iP = new THREE.InstancedBufferAttribute(new Float32Array(np * 4), 4), iR = new THREE.InstancedBufferAttribute(new Float32Array(np * 3), 3); iP.setUsage(THREE.DynamicDrawUsage); iR.setUsage(THREE.DynamicDrawUsage); cg.setAttribute('iP', iP); cg.setAttribute('iR', iR); cg.instanceCount = np;
  const cm = new THREE.Mesh(cg, new THREE.ShaderMaterial({ uniforms: { ...U, uC: { value: cloudTex } }, transparent: true, depthWrite: false,
    vertexShader: 'attribute vec4 iP;attribute vec3 iR;varying vec2 vU,vQ;varying vec3 vWP,vR,vUp,vB;varying float vY;void main(){vQ=position.xy;vU=(vec2(mod(iR.x,2.),floor(iR.x/2.))+(vec2(position.x*iR.y,position.y)*.5+.5))*.5;vR=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);vB=vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]);vec3 f=vB;vUp=normalize(cross(normalize(vec3(f.x,f.y*.5,f.z)),normalize(vec3(f.z,0.,-f.x))));vR=normalize(vec3(f.z,0.,-f.x));vWP=iP.xyz+(vR*position.x+vUp*position.y*.72)*iP.w;vY=clamp((vWP.y-iR.z)/(iP.w*1.1),0.,1.);gl_Position=projectionMatrix*viewMatrix*vec4(vWP,1.);}',
    fragmentShader: `uniform sampler2D uC;varying vec2 vU,vQ;varying vec3 vWP,vR,vUp,vB;varying float vY;${SKY}
    void main(){vec4 t=texture2D(uC,vU);float d=length(vWP-uCam);float a=t.a*smoothstep(-.02,.2,vY)*smoothstep(60.,420.,d)*(1.-smoothstep(8500.,10600.,d));if(a<.01)discard;
    vec3 n=normalize(vR*vQ.x+vUp*vQ.y+vB*sqrt(max(1.05-dot(vQ,vQ),.1)));float l=clamp(dot(n,uSun)*.5+.5,0.,1.);float rim=pow(max(dot(normalize(vWP-uCam),uSun),0.),6.)*(1.-t.a*.7);
    vec3 c=uAmb*mix(.62,1.05,vY)*(.82+.36*t.r)+uSunC*(mix(.1,.44,vY)*pow(l,1.3)*(.75+.5*t.r)+rim*.5);gl_FragColor=vec4(atmo(c,vWP),a*.94);
    #include <tonemapping_fragment>
    #include <encodings_fragment>
    }` })); cm.frustumCulled = false; cm.renderOrder = 4; scene.add(cm);
  const placeClouds = cam => { const o = clouds.map(c => { const x = ((c.x + U.uT.value * 5 - cam.x + CR) % (2 * CR) + 2 * CR) % (2 * CR) - CR + cam.x, z = ((c.z + U.uT.value * 2 - cam.z + CR) % (2 * CR) + 2 * CR) % (2 * CR) - CR + cam.z; return { c, x, z, d: (x - cam.x) ** 2 + (z - cam.z) ** 2 }; }).sort((a, b) => b.d - a.d); let i = 0; for (const { c, x, z } of o) { const ca = Math.cos(c.a), sa = Math.sin(c.a), q = c.ps.map(p => [x + p[0] * ca - p[2] * sa, c.y + p[1], z + p[0] * sa + p[2] * ca, p]).sort((a, b) => (b[0] - cam.x) ** 2 + (b[2] - cam.z) ** 2 - (a[0] - cam.x) ** 2 - (a[2] - cam.z) ** 2); for (const e of q) { iP.setXYZW(i, e[0], e[1], e[2], e[3][3]); iR.setXYZ(i, e[3][4], e[3][5], c.y - e[3][3] * .12); i++; } } iP.needsUpdate = iR.needsUpdate = true; };
  onProg(.88); await breathe();

  // 木（遠いほど小さくして消す）
  const grow = R => [['#include <common>', '#include <common>\nuniform vec3 uCam;'], ['#include <begin_vertex>', `vec3 transformed=position*(1.-smoothstep(${(R * .7).toFixed(1)},${R.toFixed(1)},distance(uCam.xz,(modelMatrix*instanceMatrix[3]).xz)));`]];
  const con = new GB(), bro = new GB(), shade = (a, b, h) => { const A = C(a), B = C(b); return (x, y) => A.clone().lerp(B, clamp(y / h, 0, 1)); };
  const cone = (r, h) => new THREE.ConeGeometry(r, h, 5, 1, true);
  for (const [x, z, s] of [[0, 0, 1], [9, 4, .8], [-5, 9, .92], [-9, -5, .72], [4, -9, .86]]) { con.add(cone(4.6 * s, 12 * s), shade('#2a5230', '#4a7a3c', 21), mat4(x, 7 * s, z, 0, x)); con.add(cone(3.1 * s, 10 * s), shade('#2f5c33', '#628f45', 22), mat4(x, 14 * s, z, 0, z)); }
  for (const [x, z, s] of [[0, 0, 1], [8.5, 5, .82], [-5, 8, .74]]) bro.add(new THREE.IcosahedronGeometry(6.2 * s, 0), shade('#45702b', '#87a647', 14), mat4(x, 7 * s, z, x, z, 0, 1, 1.05, 1));
  const TR = 2500, tm = patch(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), 'tree', { v: grow(TR) }), CS = 800, cells = [];
  for (let z0 = -hw; z0 < hw; z0 += CS) { for (let x0 = -hw; x0 < hw; x0 += CS) { const near = RWYS.some(r => Math.hypot(r.x - x0 - CS / 2, r.z - z0 - CS / 2) < 3000), A = [], B = [];
    if ([0, .25, .5, .75, 1].every(a => [0, .25, .5, .75, 1].every(b => W.terrain(x0 + a * CS, z0 + b * CS) < 5))) continue;
    for (let i = 0; i < (near ? 1150 : 560); i++) { const x = x0 + rnd() * CS, z = z0 + rnd() * CS, h = W.terrain(x, z); if (h < 6) continue; const s = Math.hypot(W.terrain(x + 20, z) - h, W.terrain(x, z + 20) - h) / 20; let f = forestAt(x, z, h, 1 - 1 / Math.hypot(1, s)); if (fieldAt(x, z, h, 1 - 1 / Math.hypot(1, s)) > .4) f = .02; if (rnd() > f || offAir(x, z, 75, 420)) continue; (rnd() < sst(40, 330, h) * .8 + .12 ? A : B).push(mat4(x, h - 1.2, z, 0, rnd() * TAU, 0, .75 + rnd() * .65, .7 + rnd() * .7)); }
    for (const [l, g] of [[A, con], [B, bro]]) if (l.length) { const m = new THREE.InstancedMesh(g.g ??= g.geo(), tm, l.length), c = new THREE.Color(); l.forEach((q, i) => { m.setMatrixAt(i, q); const k = .8 + rnd() * .45; m.setColorAt(i, c.setRGB(k * (.9 + rnd() * .25), k, k * .9)); }); m.frustumCulled = false; scene.add(m); cells.push({ m, n: l.length, x: x0 + CS / 2, z: z0 + CS / 2 }); } }
    await tick(.88 + .07 * (z0 + hw) / WS); }

  { // 滑走路わきの低い茂み（近くを流れるものがあると速さと高さが分かる）
    const l = []; for (const r of RWYS) for (let i = 0; i < 90 + r.len * .16; i++) { const [x, z] = fromUV(r, (rnd() - .5) * (r.len + 900), (rnd() < .5 ? -1 : 1) * (r.wid / 2 + 34 + rnd() * rnd() * 130)), h = W.terrain(x, z); if (h < 4 || (r.lv === 1 && toUV(r, x, z)[1] > 20)) continue; l.push(mat4(x, h - .25, z, 0, rnd() * TAU, 0, .2 + rnd() * .26, .17 + rnd() * .2)); }
    const m = new THREE.InstancedMesh(bro.g, patch(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), 'bush', { v: grow(1500) }), l.length); l.forEach((q, i) => m.setMatrixAt(i, q)); m.frustumCulled = false; scene.add(m); }
  // 町
  const lights = [], body = [], roof = [], TOWNS = [[2050, 4450, 620, 210, 1], [-5900, 900, 420, 60], [4500, 900, 420, 46], [-3900, 3600, 500, 90], [3900, -4700, 420, 60], [-4900, -1500, 380, 50], [8900, 2380, 130, 9]];
  const RC = ['#8f4a38', '#a65b40', '#4d5f74', '#5f6b72', '#7c4237', '#3f5568'], BC = ['#f2ece0', '#e9dfcc', '#ffffff', '#dfe3e2', '#efe2d0'];
  const bb = new GB();
  for (const [tx, tz, tr, n, big] of TOWNS) for (let i = 0, t = 0; i < n && t < n * 9; t++) {
    const a = rnd() * TAU, R = tr * Math.sqrt(rnd()) * (.4 + .6 * rnd()), x = tx + Math.cos(a) * R, z = tz + Math.sin(a) * R * .8, h = W.terrain(x, z); if (h < 2.6 || h > 400 || offAir(x, z, 60, 300)) continue;
    if (Math.abs(W.terrain(x + 12, z) - h) + Math.abs(W.terrain(x, z + 12) - h) > 5) continue; i++;
    const ry = Math.round(noise(x / 700, z / 700) * 3) * .35 + (rnd() < .5 ? 0 : Math.PI / 2), w = 8 + rnd() * 5, l = 10 + rnd() * 6, e = big && rnd() < .12 ? 14 + rnd() * 18 : 4.5 + rnd() * 3.5;
    lights.push({ x: x + (rnd() - .5) * 8, y: h + e * .6, z: z + (rnd() - .5) * 8, c: rnd() < .8 ? '#ffc476' : '#fff0cf', s: .9 + rnd() * .5, day: 0 });
    if (e > 10) { bb.box(w * 1.3, e + 4, l * 1.1, x, h + e / 2 - 2, z, BC[i % 5], ry); for (let f = 0; f < e / 3.4 - 1; f++) bb.box(w * 1.3 + .3, 1.3, l * 1.1 + .3, x, h + 2.4 + f * 3.3, z, '#6b8594', ry); lights.push({ x, y: h + e * .9, z, c: '#ffe2ae', s: 1.4, day: 0 }); continue; }
    body.push([mat4(x, h + e / 2 - 1.5, z, 0, ry, 0, w, e + 3, l), BC[rnd() * 5 | 0]]); roof.push([mat4(x, h + e, z, 0, ry, 0, w + 1.4, 2.6 + rnd() * 1.6, l + 1.2), RC[rnd() * 6 | 0]]);
  }
  const white = new GB().box(1, 1, 1, 0, 0, 0, '#ffffff').geo(), wg = new GB().add(gable(1, 1, 1), '#ffffff').geo();
  const TMH = patch(new THREE.MeshLambertMaterial(), 'house', { v: grow(9000) });
  for (const [l, g] of [[body, white], [roof, wg]]) { const m = new THREE.InstancedMesh(g, TMH, l.length); l.forEach(([q, c], i) => { m.setMatrixAt(i, q); m.setColorAt(i, C(c)); }); m.frustumCulled = false; scene.add(m); }

  // 滑走路
  const quad = (r, u0, u1, v0, v1, y) => { const g = new THREE.BufferGeometry(), c = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]; g.setAttribute('position', new THREE.Float32BufferAttribute(c.flatMap(([u, v]) => { const [x, z] = fromUV(r, u, v); return [x, r.elev + y, z]; }), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(c.flat(), 2)); g.setIndex([0, 2, 1, 0, 3, 2]); return g; };
  const rwMat = r => { const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const x = cv.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 256, 128); x.fillStyle = '#fff'; x.font = '900 118px "Helvetica Neue",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; if (r) { x.fillText(r.no, 64, 70, 120); x.fillText(r.noB, 192, 70, 120); } const t = new THREE.CanvasTexture(cv); t.anisotropy = 8;
    return patch(new THREE.MeshLambertMaterial({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -60, side: THREE.DoubleSide }), r ? 'rw' : 'ap', { u: { uNo: { value: t }, uL: { value: r ? r.len : 1 }, uW: { value: r ? r.wid : 1 } },
      v: [['#include <common>', '#include <common>\nattribute vec2 aQ;varying vec2 vQ;'], ['#include <begin_vertex>', '#include <begin_vertex>\nvQ=aQ;']],
      f: [['#include <fog_pars_fragment>', `#include <fog_pars_fragment>\nvarying vec2 vQ;uniform sampler2D uNo;uniform float uL,uW;float bar(float x,float hw,float f){return clamp((hw-abs(x))/f+.5,0.,1.)*min(1.,2.*hw/f);}`],
      ['#include <color_fragment>', `vec2 p=vQ;vec4 n1=texture2D(uN,p/61.),n2=texture2D(uN,p/5.3),n3=texture2D(uN,vec2(p.x/260.,p.y/9.));float m=0.;vec3 c=vec3(.115,.118,.125)*(.75+.35*n1.r+.25*n2.g);` + (r ? `
      float fx=max(fwidth(p.x),.004),fy=max(fwidth(p.y),.004),e=uL*.5-abs(p.x),k=uW/45.,ay=abs(p.y),sg=p.x<0.?1.:-1.;
      float tz=exp(-pow((e-uL*.2-60.*k)/(uL*.11),2.));c*=1.-.5*tz*exp(-pow((ay-3.2*k)/(2.6*k),2.))*(.5+.8*n3.r);
      m=max(m,bar(ay-(uW*.5-1.1*k-.3),.25+.3*k,fy));float t0=8.+34.*k,nb=t0+10.*k,ne=nb+19.*k;
      m=max(m,bar(p.y,.2+.28*k,fy)*bar(fract(p.x/48.)*48.-24.,14.,fx)*step(ne+10.,e));
      float pr=3.6*k+.4;m=max(m,bar(e-(t0+6.)*.5-1.,(t0-6.)*.5,fx)*bar(mod(ay,pr)-pr*.5,pr*.27,fy)*step(ay,uW*.5-2.4*k-.4)*step(pr*.15,ay));
      m=max(m,bar(e-(uL*.2+22.*k),22.*k,fx)*bar(ay-9.*k,2.6*k,fy));
      if(uL>1500.)for(int i=1;i<4;i++)m=max(m,bar(e-(uL*.2+float(i)*150.),11.,fx)*bar(ay-8.,1.5,fy));
      vec2 q=vec2(p.y*sg/(15.*k)+.5,(e-nb)/(19.*k));if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)m=max(m,texture2D(uNo,vec2(q.x*.5+(sg<0.?.5:0.),q.y)).r);` : '') + `
      c=mix(c,vec3(.78,.78,.75)*(.82+.2*n2.r),m*(.8+.2*n1.g));diffuseColor.rgb=c*cshade(vWP.xz);totalEmissiveRadiance+=c*lamp(vWP)*1.6;`]] }); };
  const apM = rwMat(null), papi = [], air = new GB();
  const addQ = (g, m, o) => { const q = new THREE.Mesh(g, m); q.receiveShadow = true; q.renderOrder = o; scene.add(q); return q; };
  W.socks = [];
  for (const r of RWYS) {
    addQ(quad(r, -r.len / 2, r.len / 2, -r.wid / 2, r.wid / 2, .05), rwMat(r), 2);
    const L = r.len / 2, hw2 = r.wid / 2 + 1.6, put = (u, v, c, s = 1, day = .1, y = .7, fl) => { const [x, z] = fromUV(r, u, v); lights.push({ x, y: r.elev + y, z, c, s, day, fl }); };
    const st = r.len > 900 ? 60 : 30; for (let u = -L; u <= L + 1; u += st) { put(u, hw2, '#fff0cc'); put(u, -hw2, '#fff0cc'); }
    for (let v = -r.wid / 2; v <= r.wid / 2; v += r.wid / 9) { put(-L - 2, v, '#39ff8a', 1.05); put(L + 2, v, '#ff3a2a', 1.05); }
    if (r.lv === 1) for (let d = 45; d <= 640; d += 45) { put(-L - d, 0, '#ffffff', 1.3, .3); put(-L - d, 3, '#ffffff', 1.1, .25); put(-L - d, -3, '#ffffff', 1.1, .25); if (d === 315) for (let v = -24; v <= 24; v += 6) put(-L - d, v, '#ffffff', 1.1, .25); }
    for (let i = 0; i < 4; i++) { const [x, z] = fromUV(r, -L + r.aim, -hw2 - 14 - (3 - i) * (r.lv < 3 ? 9 : 5)); papi.push({ x, y: r.elev + .9, z, c: '#ffffff', s: r.lv < 3 ? 2.1 : 1.7, day: .95, r, a: r.glide + (i - 1.5) * .36 * (r.glide / 3) }); air.box(1.2, .5, .8, x, r.elev + .35, z, '#d9dde0', -r.hdg * RAD); }
    { const [x, z] = fromUV(r, -L + r.aim + 40, hw2 + 24), g = new THREE.Group(), s = new GB(); [0, 1, 2, 3, 4].forEach(i => s.cyl(.42 - i * .05, .47 - i * .05, .7, 10, 0, 0, -.35 - i * .7, i % 2 ? '#ffffff' : '#ff5a1f', Math.PI / 2)); const c = new THREE.Mesh(s.geo(), lam({ side: THREE.DoubleSide })); c.scale.setScalar(1.7); g.add(c); g.position.set(x, r.elev + 7, z); scene.add(g); W.socks.push(g); air.cyl(.08, .12, 7, 6, x, r.elev + 3.5, z, '#e8ecee'); }
  }
  // 空港の建物
  const at = (r, u, v, fn) => { const [x, z] = fromUV(r, u, v), g = new GB(); fn(g); const m = mat4(x, r.elev, z, 0, -r.hdg * RAD, 0); const q = g.geo(); q.applyMatrix4(m); for (const k of ['position', 'normal', 'color']) { const t = { position: air.p, normal: air.n, color: air.c }[k], a = q.attributes[k].array; for (let i = 0; i < a.length; i++) t.push(a[i]); } };
  // 局所座標：-z が滑走路の向き、+x が右
  const hangar = (w, l, c) => g => { const s = new THREE.CylinderGeometry(w / 2, w / 2, l, 18, 1, false, -Math.PI / 2, Math.PI); g.add(s, c, mat4(0, 0, 0, Math.PI / 2, 0, 0, 1, 1, 1).premultiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)).premultiply(new THREE.Matrix4().makeScale(1, .8, 1))); g.box(.5, w * .3, w * .72, -l / 2 - .1, w * .15, 0, '#52616b'); };
  const R0 = RWYS[0];
  addQ(quad(R0, apron.u0, apron.u1, apron.v0, apron.v1, .035), apM, 1); addQ(quad(R0, apron.u0 + 20, apron.u0 + 44, 20, 96, .035), apM, 1); addQ(quad(R0, apron.u1 - 44, apron.u1 - 20, 20, 96, .035), apM, 1);
  at(R0, 130, 246, g => { g.box(38, 11, 230, 0, 5.5, 0, '#eef1f1'); g.box(.6, 6.5, 216, -19.2, 5.6, 0, '#2d5c70'); g.box(52, 1.6, 246, -5, 12, 0, '#ffffff'); g.box(30, 3, 90, 2, 14, 0, '#dfe5e6'); for (let i = -5; i < 6; i++) g.box(.5, 11, .8, -28, 5.6, i * 21, '#ffffff'); });
  at(R0, 330, 262, g => { g.cyl(4, 5, 34, 12, 0, 17, 0, '#f4f4f1'); g.cyl(7.6, 5.4, 3, 12, 0, 35, 0, '#e5e9ea'); g.cyl(8.4, 7.4, 4.6, 12, 0, 38.6, 0, '#2f5f73'); g.cyl(7.2, 8.8, 1.2, 12, 0, 41.5, 0, '#ffffff'); g.cyl(.2, .2, 9, 5, 0, 46, 0, '#e8402a'); });
  at(R0, -90, 244, hangar(46, 44, '#c9d4d8')); at(R0, -205, 190, hangar(40, 40, '#d8cdb9'));
  { const [x, z] = fromUV(R0, 330, 262); lights.push({ x, y: R0.elev + 51, z, c: '#ff3020', s: 1.6, day: .3, fl: 1.7 }); for (let i = -5; i < 6; i++) { const [a, b] = fromUV(R0, 130 - i * 21, 212); lights.push({ x: a, y: R0.elev + 9, z: b, c: '#ffdca0', s: 2, day: 0 }); } }
  for (const [i, u, v] of [[1, 120, 78], [2, -120, 64], [4, 20, 60]]) at(RWYS[i], u, v, hangar(20, 18, i === 2 ? '#b65a3d' : '#cbd5d9'));
  for (const [i, u, v] of [[1, 190, 74], [2, -170, 62], [3, -60, 48], [4, 70, 50]]) at(RWYS[i], u, v, g => { g.box(9, 4, 14, 0, 2, 0, '#f3eee2'); g.add(gable(11, 3, 16), '#a5483a', mat4(0, 4, 0)); g.box(.2, 1.6, 9, -4.6, 2.2, 0, '#35596a'); });

  // 灯台・風車・気球・ヨット
  const LH = [-9330, 1150], lhy = Math.max(W.terrain(...LH), 2); W.lh = new V3(LH[0], lhy + 31, LH[1]);
  for (let i = 0; i < 5; i++) air.cyl(3.3 - i * .35, 3.6 - i * .35, 6, 16, LH[0], lhy + 3 + i * 6, LH[1], i % 2 ? '#e0452f' : '#ffffff'); air.cyl(2.6, 2.6, 2.6, 12, LH[0], lhy + 31, LH[1], '#ffe9a8'); air.cyl(.3, 2.9, 2, 12, LH[0], lhy + 33.3, LH[1], '#e0452f'); lights.push({ x: LH[0], y: lhy + 31, z: LH[1], c: '#fff3c0', s: 5, day: .1, fl: .9 });
  W.rotors = []; const bl = new GB(); for (let k = 0; k < 3; k++) { const m = new THREE.Matrix4().makeRotationZ(k * TAU / 3); bl.add(new THREE.BoxGeometry(2.2, 30, .5), '#ffffff', m.clone().multiply(mat4(.4, 16, 0))); } bl.cyl(1.6, 1.6, 3, 10, 0, 0, 0, '#ffffff', Math.PI / 2); const bg = bl.geo(), bm = lam();
  for (let i = 0; i < 6; i++) { const x = -4900 + i * 210, z = 2050 + Math.sin(i * 1.3) * 130 + i * 90, h = W.terrain(x, z); if (h < 5) continue; air.cyl(1.1, 2, 62, 10, x, h + 30, z, '#f4f6f6'); air.box(3, 3, 8, x, h + 61, z, '#f4f6f6'); const m = new THREE.Mesh(bg, bm); m.position.set(x, h + 61, z + 5.4); m.rotation.z = i; scene.add(m); W.rotors.push(m); lights.push({ x, y: h + 64, z, c: '#ff2a1a', s: 1.5, day: .15, fl: 1.2 }); }
  const sh = new THREE.Mesh(air.geo(), lam()), sh2 = new THREE.Mesh(bb.geo(), lam()); scene.add(sh, sh2);
  W.balloons = [['#e8402a', '#fff4e0'], ['#1f7fa6', '#f6c945'], ['#f08a24', '#7b2f4d'], ['#2c8c6b', '#ffffff'], ['#c23b6b', '#ffd6a5']].map(([a, b], i) => { const A = C(a), B = C(b), pts = []; for (let k = 0; k <= 16; k++) { const t = k / 16; pts.push(new THREE.Vector2(Math.max(8.6 * Math.pow(Math.sin(Math.PI * Math.pow(t, .72)), .8), t < .5 ? 1.5 : .01), t * 19)); } const g = new GB(); g.add(new THREE.LatheGeometry(pts, 24), (x, y, z) => Math.floor((Math.atan2(z, x) / TAU + 1) * 12 + .01) % 2 ? A : B, mat4(0, 4, 0)); g.box(2, 1.5, 2, 0, .5, 0, '#7a5430'); const m = new THREE.Mesh(g.geo(), lam({ side: THREE.DoubleSide })); m.userData = { x: -3100 + i * 420 + (i % 2) * 260, z: 3300 + (i * 733) % 900 - 300, y: 190 + (i * 97) % 210, p: i * 2 }; scene.add(m); return m; });
  { const g = new GB(); g.add(new THREE.ConeGeometry(1.5, 9, 6), '#ffffff', mat4(0, .4, 0, Math.PI / 2, 0, 0, 1, 1, .6)); const tri = (a) => { const t = new THREE.BufferGeometry(); t.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...a.slice(0, 3), ...a.slice(6), ...a.slice(3, 6)], 3)); t.computeVertexNormals(); return t; }; g.add(tri([0, 1.5, .6, 0, 13, .4, 0, 1.5, -4.5]), '#ffffff'); g.add(tri([0, 1.5, 1, 0, 11, .6, 0, 1.2, 4.8]), '#ffe9c9'); g.cyl(.07, .07, 13, 4, 0, 7, .5, '#cfd6d8');
    W.boats = new THREE.InstancedMesh(g.geo(), lam(), 26); W.boats.frustumCulled = false; W.boatD = []; for (let i = 0, t = 0; i < 26 && t < 900; t++) { const n = i < 16, x = n ? -2600 + rnd() * 6500 : (rnd() - .5) * 20000, z = n ? 6000 + rnd() * 1900 : (rnd() - .5) * 18000; if (W.terrain(x, z) > -5) continue; W.boatD.push([x, z, rnd() * TAU, .8 + rnd() * .9]); i++; } scene.add(W.boats); }
  const papiP = lightPoints(papi, true); scene.add(lightPoints(lights), papiP);
  const red = C('#ff1d10'), wht = C('#fffbe8');
  W.papi = eye => { const a = papiP.geometry.attributes.aC; papi.forEach((p, i) => { const e = Math.atan2(eye.y - p.y, Math.hypot(eye.x - p.x, eye.z - p.z)) / RAD, c = new THREE.Color().copy(red).lerp(wht, sst(-.06, .06, e - p.a)); a.setXYZ(i, c.r, c.g, c.b); }); a.needsUpdate = true; };

  // 光
  const sun = new THREE.DirectionalLight(0xffffff, 1), hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); scene.add(sun, sun.target, hemi); W.sun = sun; W.hemi = hemi;
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, near: 10, far: 6000 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
  let cur = null, tgt = null, k = 1, from = null, shD = 60;
  W.shadow = span => { const q = span * .66 + 4; Object.assign(sun.shadow.camera, { left: -q, right: q, top: q, bottom: -q }); sun.shadow.camera.updateProjectionMatrix(); sun.shadow.normalBias = span > 20 ? .12 : .03; shD = Math.max(60, span * 2.2); };
  const snap = t => ({ el: t.sun[0], az: t.sun[1], sc: lin(t.sc).multiplyScalar(t.si), am: lin(t.amb).multiplyScalar(t.ai), gn: lin(t.gnd).multiplyScalar(t.ai), zen: lin(t.zen), hor: lin(t.hor), glow: lin(t.glow), fog: t.fog, night: t.night, ex: t.ex });
  const mix = (a, b, t) => Object.fromEntries(Object.keys(a).map(q => [q, a[q].isVector3 ? a[q].clone().lerp(b[q], t) : lerp(a[q], b[q], t)]));
  const apply = s => { U.uSun.value.copy(W.sunv || sunDir(s.el, s.az)); U.uSunC.value.copy(s.sc); U.uAmb.value.copy(s.am); U.uZen.value.copy(s.zen); U.uHor.value.copy(s.hor); U.uGlow.value.copy(s.glow); U.uFog.value = s.fog; U.uNight.value = s.night; W.ex = s.ex; sun.color.setRGB(s.sc.x, s.sc.y, s.sc.z); sun.intensity = 1; hemi.color.setRGB(s.am.x, s.am.y, s.am.z); hemi.groundColor.setRGB(s.gn.x, s.gn.y, s.gn.z); };
  W.setTime = (id, now) => { from = now || !cur ? snap(TIMES[id]) : cur; tgt = snap(TIMES[id]); k = now || !cur ? 1 : 0; if (k) { cur = tgt; apply(cur); } };
  let fr = 0; const q4 = new THREE.Matrix4();
  W.update = (dt, cam, focus, wind) => {
    U.uT.value += dt; const t = U.uT.value; if (k < 1) { k = Math.min(1, k + dt / 2.2); cur = mix(from, tgt, sst(0, 1, k)); apply(cur); }
    sky.position.copy(cam.position); sea.position.set(Math.round(cam.position.x / 100) * 100, 0, Math.round(cam.position.z / 100) * 100);
    sun.target.position.copy(focus); sun.position.copy(focus).addScaledVector(U.uSun.value, shD); sun.target.updateMatrixWorld();
    if (fr++ % 12 === 0) { placeClouds(cam.position); const d = new V3(); cam.getWorldDirection(d); for (const c of cells) { const x = c.x - cam.position.x, z = c.z - cam.position.z, e = Math.hypot(x, z); c.m.visible = e < TR + 570 && (e < 1100 || (x * d.x + z * d.z) / e > .3); c.m.count = Math.ceil(c.n * lerp(1, .26, sst(500, 2000, e))); } }
    for (const r of W.rotors) r.rotation.z += dt * .9; for (const b of W.balloons) { const u = b.userData; b.position.set(u.x + Math.sin(t * .02 + u.p) * 90, u.y + Math.sin(t * .11 + u.p) * 14, u.z + Math.cos(t * .017 + u.p) * 70); b.visible = U.uNight.value < .7; }
    W.boatD.forEach((b, i) => { const s = t * 2.6 * b[3] % 4000, a = b[2] + s / 900, x = b[0] + Math.cos(b[2]) * Math.sin(s / 2000 * Math.PI) * 300, z = b[1] + Math.sin(b[2]) * Math.sin(s / 2000 * Math.PI) * 300; W.boats.setMatrixAt(i, q4.copy(mat4(x, Math.sin(t + i) * .15, z, Math.sin(t * .8 + i) * .03, a, .14 + Math.sin(t * .7 + i) * .04, b[3]))); }); W.boats.instanceMatrix.needsUpdate = true;
    const ws = Math.hypot(wind.x, wind.z), wa = ws > .2 ? Math.atan2(-wind.x, -wind.z) : .6; W.socks.forEach((g, i) => { g.rotation.set(0, wa + Math.sin(t * 1.3 + i) * .1, 0); g.children[0].rotation.x = -lerp(1.25, .08, clamp(ws / 8, 0, 1)) + Math.sin(t * 3 + i) * .05; });
  };
  W.scene = scene; W.sky = sky; W.sea = sea; W.U = U; onProg(1); return W;
}

return { buildWorld, RWYS, TIMES, toUV, fromUV, sunDir, U };
})();
