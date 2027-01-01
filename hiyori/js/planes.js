// planes.js : 機体。PLANES に1つ足すと新しい機体になる（性能の数字＋形を作る build）
// 形の座標：-z が機首、+x が右、+y が上。原点は重心
'use strict';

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
const phong = (p = {}) => patch(new THREE.MeshPhongMaterial({ shininess: 70, specular: 0x3a3a3a, side: THREE.DoubleSide, ...p }), 'ph' + (p.map ? 'm' : '') + (p.transparent ? 't' : ''));

const PLANES = {
  hiyori: {
    name: 'ヒヨリ', kind: '小型プロペラ機',
    mass: 1000, S: 16, cl0: .3, cla: 5, clf: .45, aStall: 14.5, cd0: .032, cdf: .035, k: .058,      // 揚力と抵抗
    thrust: 4400, vT: 45, spool: 1.6,                                                                   // 推力と、出力が変わる速さ
    span: 11, gear: 1.38, brake: 3.6, vr: 28, vf: 46, bank: 62, up: 17, down: 14, roll: 92, pitch: 18, nt: 1.5, lagp: 9, tb: 1.25, yr: 4.5, gmax: 4.2, cdb: .22, vne: 105,  // 地上、操縦
    sinkOk: 5.5, eye: [-.24, .5, -.25], cam: [13.5, 3.5], snd: 'prop', pit: 'prop', asi: 160, need: [200, 110],
    note: '軽くてゆっくり。短い滑走路でも余裕がある。フリーにすれば宙返りもできる。', fact: [128, '11 m'],
    build(col = { top: '#fbfbf8', belly: '#0f6f88', line: '#f0492a' }) {
      const G = new THREE.Group(), P = {}, m = (g, mat, x = 0, y = 0, z = 0, par = G) => { const q = new THREE.Mesh(g, mat); q.position.set(x, y, z); q.castShadow = true; par.add(q); return q; };
      const white = phong({ color: C(col.top) }), red = phong({ color: C(col.line) }), teal = phong({ color: C(col.belly) }), dark = phong({ color: C('#20272b'), shininess: 20 }), metal = phong({ color: C('#b9c0c4') });
      const Z0 = -2.48, Z1 = 5.0, cv = document.createElement('canvas'); cv.width = 2048; cv.height = 1024; const x = cv.getContext('2d'), X = z => (z - Z0) / (Z1 - Z0) * 2048, Y = t => (1 - t) * 1024;
      x.fillStyle = col.top; x.fillRect(0, 0, 2048, 1024);
      // 下半分の塗り分けと帯。t=.25 が右側面、.75 が左側面
      for (const f of [t => t, t => 1 - t]) {
        const curve = (o) => { x.beginPath(); x.moveTo(0, Y(f(0))); for (let i = 0; i <= 60; i++) { const u = i / 60; x.lineTo(u * 2048, Y(f(.205 + o + .035 * Math.sin(u * 2.6 + .2) + .1 * u * u))); } x.lineTo(2048, Y(f(0))); x.closePath(); };
        curve(.034); x.fillStyle = col.line; x.fill(); curve(.01); x.fillStyle = '#ffffff'; x.fill(); curve(0); x.fillStyle = col.belly; x.fill();
        const gl = x.createLinearGradient(0, Y(f(.46)), 0, Y(f(.3))); gl.addColorStop(0, '#16303b'); gl.addColorStop(.6, '#3d6a7b'); gl.addColorStop(1, '#8fb6c2');
        const win = pts => { x.beginPath(); pts.forEach(([z, t], i) => i ? x.lineTo(X(z), Y(f(t))) : x.moveTo(X(z), Y(f(t)))); x.closePath(); x.lineJoin = 'round'; x.lineWidth = 16; x.strokeStyle = gl; x.stroke(); x.fillStyle = gl; x.fill(); };
        win([[-.98, .36], [-.42, .315], [-.3, .315], [-.3, .5], [-.72, .5]]); win([[-.12, .315], [.62, .315], [.58, .405], [-.12, .405]]); win([[.8, .32], [1.42, .33], [1.2, .395], [.77, .4]]);
        x.strokeStyle = 'rgba(40,60,70,.35)'; x.lineWidth = 3; x.strokeRect(X(-.2), Math.min(Y(f(.22)), Y(f(.42))), X(.7) - X(-.2), 1024 * .2);
        x.fillStyle = '#20272b'; for (let i = 0; i < 4; i++) x.fillRect(X(-2.05) + i * 20, Math.min(Y(f(.27)), Y(f(.3))), 9, 1024 * .03);
      }
      x.fillStyle = '#123c49'; x.font = '900 74px "Helvetica Neue",Arial,sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.save(); x.translate(X(2.55), Y(.325)); x.scale(-1, .62); x.fillText('HIYORI', 0, 0); x.restore(); x.save(); x.translate(X(2.55), Y(.675)); x.scale(1, -.62); x.fillText('HIYORI', 0, 0); x.restore();
      const tx = new THREE.CanvasTexture(cv); tx.encoding = THREE.sRGBEncoding; tx.anisotropy = 8;
      m(fuselage([[-2.48, .5, .46, .0, 2.1], [-2.3, .86, .76, -.02, 2.3], [-1.6, 1.04, .98, -.06, 2.6], [-.95, 1.12, 1.14, -.03, 2.8], [-.3, 1.16, 1.56, .17, 3], [.5, 1.16, 1.62, .2, 3], [1.3, 1.08, 1.46, .2, 2.8], [2.3, .74, .96, .2, 2.5], [3.6, .4, .56, .27, 2.2], [5.0, .12, .28, .36, 2]]), phong({ map: tx }));
      // 主翼（高翼）、翼端は朱色
      const wy = .97, w = sgn => wing([[0, wy, -.62, 1.6, .15], [sgn * 2.7, wy + .05, -.62, 1.6, .15], [sgn * 5.0, wy + .11, -.48, 1.24, .13]]), tip = sgn => wing([[sgn * 5.0, wy + .11, -.48, 1.24, .13], [sgn * 5.4, wy + .13, -.42, 1.08, .12], [sgn * 5.56, wy + .17, -.22, .62, .08]]);
      for (const s of [1, -1]) { m(w(s), white); m(tip(s), red); const st = m(new THREE.CylinderGeometry(.045, .045, 2.72, 8), white, s * 1.62, .3, -.1); st.rotation.z = -s * 1.07; st.scale.z = 2.1;
        const fp = new THREE.Group(); fp.position.set(s * 1.72, wy - .02, .92); m(new THREE.BoxGeometry(2.05, .055, .42), white, 0, 0, .2, fp); G.add(fp); P[s > 0 ? 'flapR' : 'flapL'] = fp;
        const al = new THREE.Group(); al.position.set(s * 3.86, wy + .06, .84); m(new THREE.BoxGeometry(2.05, .045, .3), red, 0, 0, .13, al); al.rotation.y = s * .06; G.add(al); P[s > 0 ? 'ailR' : 'ailL'] = al; }
      // 尾翼
      m(wing([[-1.72, .42, 4.1, .62, .1], [0, .42, 3.86, .95, .11], [1.72, .42, 4.1, .62, .1]]), white); const el = P.elev = new THREE.Group(); el.position.set(0, .42, 4.72); m(new THREE.BoxGeometry(3.3, .05, .36), red, 0, 0, .17, el); G.add(el);
      m(wing([[.42, 0, 3.35, 1.5, .1], [.72, 0, 3.75, 1.06, .1], [1.72, 0, 4.25, .68, .09]], true), teal); const rd = P.rud = new THREE.Group(); rd.position.set(0, 0, 4.86); m(new THREE.BoxGeometry(.06, 1.22, .38), red, 0, 1.08, .2, rd); rd.rotation.x = 0; G.add(rd);
      // 脚
      P.wheels = []; const wheel = (X0, Y0, Z00, r) => { const g = new THREE.Group(); g.position.set(X0, Y0, Z00); const t = m(new THREE.CylinderGeometry(r, r, .15, 18), dark, 0, 0, 0, g); t.rotation.z = Math.PI / 2; const h = m(new THREE.CylinderGeometry(r * .45, r * .45, .17, 10), metal, 0, 0, 0, g); h.rotation.z = Math.PI / 2; const f = m(new THREE.SphereGeometry(1, 16, 10), white, 0, r * .42, .08, g); f.scale.set(.145, r * .78, r * 1.75); G.add(g); P.wheels.push(g); return g; };
      wheel(1.22, -1.17, .32, .21); wheel(-1.22, -1.17, .32, .21); P.nose = wheel(0, -1.18, -1.72, .2);
      for (const s of [1, -1]) { const l = m(new THREE.CylinderGeometry(.045, .06, 1.02, 8), white, s * .83, -.84, .3); l.rotation.z = s * .98; l.scale.z = 1.9; } m(new THREE.CylinderGeometry(.045, .045, .75, 8), metal, 0, -.78, -1.72);
      // プロペラ
      const pr = P.prop = new THREE.Group(); pr.position.set(0, 0, -2.56); const sp = m(new THREE.ConeGeometry(.24, .5, 18), red, 0, 0, -.16, pr); sp.rotation.x = -Math.PI / 2; for (const s of [1, -1]) { const b = m(new THREE.BoxGeometry(.13, .9, .035), dark, 0, s * .5, 0, pr); b.rotation.y = s * .5; const e = m(new THREE.BoxGeometry(.13, .1, .037), red, 0, s * .93, 0, pr); e.rotation.y = s * .5; } G.add(pr);
      P.disc = propDisc(.98); P.disc.position.set(0, 0, -2.57); G.add(P.disc);
      P.lights = [{ x: 5.5, y: wy + .16, z: -.2, c: '#30ff70', s: .5, day: .5 }, { x: -5.5, y: wy + .16, z: -.2, c: '#ff3020', s: .5, day: .5 }, { x: 0, y: 1.78, z: 4.9, c: '#ffffff', s: .9, day: .6, fl: 2.3 }, { x: 0, y: .36, z: 5.05, c: '#ffffff', s: .35, day: .4 }];
      P.surf = [[P.elev, 'x', 0, .42], [P.ailR, 'x', -.36, 0], [P.ailL, 'x', .36, 0], [P.rud, 'y', -.25, 0], [P.flapL, 'x', 0, 0, .6, 0, 0, .55], [P.flapR, 'x', 0, 0, .6, 0, 0, .55]]; P.steer = P.nose;
      G.userData = P; return G;
    }
  }
};
function propDisc(r) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { o: { value: 0 }, a: { value: 0 }, l: { value: new THREE.Color(1, 1, 1) } },
    vertexShader: 'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'varying vec2 v;uniform float o,a;uniform vec3 l;void main(){float r=length(v),t=atan(v.y,v.x);float s=pow(abs(cos(t-a)),10.)*.3+.13;float tip=smoothstep(.86,.9,r)*smoothstep(1.,.97,r);vec3 c=mix(vec3(.16,.18,.2),vec3(.94,.3,.18),tip)*l;gl_FragColor=vec4(c,o*(s+tip*.07)*smoothstep(.12,.3,r)*step(r,.995));\n#include <encodings_fragment>\n}' }));
  m.renderOrder = 7; return m;
}

// ---- ここから下はジェット機の部品 ----
const SIDES = [t => t, t => 1 - t]; // 右側面と左側面（t=0が腹、.5が背）
function skin(Z0, Z1, H, fn) { const cv = document.createElement('canvas'); cv.width = 2048; cv.height = H; const x = cv.getContext('2d'); fn(x, z => (z - Z0) / (Z1 - Z0) * 2048, t => (1 - t) * H); const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t; }
const poly = (x, p) => { x.beginPath(); p.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); x.closePath(); x.fill(); };
const label = (x, s, X, Y, Yb, px, sy) => { x.font = `900 ${px}px "Helvetica Neue",Arial,sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.save(); x.translate(X, Y); x.scale(-1, sy); x.fillText(s, 0, 0); x.restore(); x.save(); x.translate(X, Yb); x.scale(1, -sy); x.fillText(s, 0, 0); x.restore(); };
// とがった断面の胴体（ステルス機）：[z, 半幅, 上, 下, ふちの高さ]
function chine(S) { const Z0 = S[0][0], Z1 = S[S.length - 1][0], q = (w, t, b, c) => [[0, b], [.5 * w, b], [.88 * w, b + (c - b) * .62], [w, c], [.66 * w, c + (t - c) * .58], [.3 * w, c + (t - c) * .94], [0, t]];
  return loft(S.map(([z, w, t, b, c]) => { const r = q(w, t, b, c); return [...r, ...r.slice(0, 6).reverse().map(([x, y]) => [-x, y])].map(([x, y]) => [x, y, z]); }), v => (v[2] - Z0) / (Z1 - Z0)); }
function kit() {
  const G = new THREE.Group(), P = { surf: [], legs: [], wheels: [], fans: [], flames: [], lights: [] };
  const m = (g, mat, x = 0, y = 0, z = 0, par = G) => { const q = new THREE.Mesh(g, mat); q.position.set(x, y, z); q.castShadow = true; par.add(q); return q; };
  const mat = { dark: phong({ color: C('#1b2226'), shininess: 20 }), metal: phong({ color: C('#aeb7bc') }), tyre: phong({ color: C('#14181a'), shininess: 8 }), glass: phong({ color: C('#1d3640'), shininess: 160, specular: 0x9fb4bd }) };
  // 動く翼。k=[左右, 前後, フラップ, スポイラー, ホバー]
  const surf = (w, d, th, mt, x, y, z, k, ry = 0) => { const h = new THREE.Group(); h.rotation.order = 'YXZ'; h.position.set(x, y, z); h.rotation.y = ry; m(new THREE.BoxGeometry(w, th, d), mt, 0, 0, d / 2, h); G.add(h); P.surf.push([h, 'x', ...k]); return h; };
  // 脚：付け根(x,y,z)、長さ、車輪半径、左右の車輪の間隔、前後の軸数、しまう向き
  const leg = (x, y, z, len, r, gap, ax, rx, rz, w = .6) => { const g = new THREE.Group(); g.position.set(x, y, z); m(new THREE.CylinderGeometry(r * .24, r * .2, len, 10), mat.metal, 0, -len / 2, 0, g); if (ax > 1) m(new THREE.BoxGeometry(r * .3, r * .3, r * 2.4 * (ax - 1)), mat.metal, 0, -len, 0, g);
    for (let i = 0; i < ax; i++) for (const s of gap ? [1, -1] : [0]) { const h = new THREE.Group(); h.position.set(s * gap, -len, (i - (ax - 1) / 2) * r * 2.3); const t = m(new THREE.CylinderGeometry(r, r, r * w, 18), mat.tyre, 0, 0, 0, h); t.rotation.z = Math.PI / 2; const c = m(new THREE.CylinderGeometry(r * .45, r * .45, r * (w + .06), 10), mat.metal, 0, 0, 0, h); c.rotation.z = Math.PI / 2; g.add(h); P.wheels.push(h); } G.add(g); P.legs.push([g, rx, rz]); return g; };
  // エンジンの筒
  const pod = (x, y, z, r, L, body, lip) => { const g = new THREE.Group(); g.position.set(x, y, z); const V2 = (a, b) => new THREE.Vector2(a * r, b * L), la = (p, mt) => { const q = m(new THREE.LatheGeometry(p, 28), mt, 0, 0, 0, g); q.rotation.x = Math.PI / 2; };
    la([V2(.8, .16), V2(.82, .04), V2(.88, 0), V2(.95, .03)], lip); la([V2(.95, .03), V2(1, .16), V2(1, .42), V2(.9, .74), V2(.8, .82)], body); la([V2(.62, .74), V2(.5, 1), V2(.3, 1.02)], mat.metal); la([V2(.34, .96), V2(.02, 1.22)], mat.dark);
    const d = m(new THREE.CircleGeometry(r * .82, 28), mat.dark, 0, 0, .15 * L, g); d.rotation.y = Math.PI; const f = new THREE.Group(); f.position.z = .12 * L; for (let i = 0; i < 14; i++) { const b = m(new THREE.BoxGeometry(r * .13, r * .56, .02), mat.metal, 0, 0, 0, f); b.rotation.order = 'ZYX'; b.rotation.z = i / 14 * TAU; b.position.set(-Math.sin(b.rotation.z) * r * .52, Math.cos(b.rotation.z) * r * .52, 0); b.rotation.y = .7; } const sp = m(new THREE.ConeGeometry(r * .24, r * .5, 16), lip, 0, 0, -.1, f); sp.rotation.x = -Math.PI / 2; g.add(f); P.fans.push(f); G.add(g); return g; };
  const flame = (x, y, z, r, L, par = G) => { const g = new THREE.Mesh(new THREE.ConeGeometry(r, L, 18, 1, true).translate(0, L / 2, 0).rotateX(Math.PI / 2), FLAME()); g.position.set(x, y, z); g.renderOrder = 7; par.add(g); P.flames.push(g); return g; };
  return { G, P, m, mat, surf, leg, pod, flame };
}
const FLAME = () => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { o: { value: 0 }, t: { value: 0 } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec2 v;uniform float o,t;void main(){float d=.72+.28*sin(v.y*46.-t*30.);vec3 c=mix(vec3(.5,.62,1.),vec3(1.,.5,.16),smoothstep(.0,.55,v.y));gl_FragColor=vec4(c*pow(1.-v.y,1.5)*d*o,1.);\n#include <encodings_fragment>\n}' });

Object.assign(PLANES, {
  // ---- 旅客機。ウミネコ：白い体、灰色の翼、尾の黒い帯、黄色に赤のくちばし ----
  umineko: {
    name: 'ウミネコ', kind: '旅客機',
    mass: 50000, S: 122, cl0: .1, cla: 5, clf: .75, aStall: 15, cd0: .021, cdf: .085, k: .045, vne: 250,
    thrust: 245000, vT: 500, spool: .8, spoil: 1, retract: 1, ceil: 9000,
    span: 34, gear: 3.95, brake: 4.8, vr: 64, vf: 100, bank: 50, up: 14, down: 9, roll: 44, pitch: 7.5, nt: 1.8, lagq: 3.8, lagp: 5.2, tb: 1.9, yr: 2.6, gmax: 2.8, cdb: .17, ca: [8, 90, 150], fl: [17, .7, .19, 2.6],
    sinkOk: 5.5, eye: [-.5, 1.15, -14.2], cam: [51, 11.5], snd: 'jet', pit: 'liner', asi: 480, need: [830, 620],
    note: 'どっしり安定。操作してから少し遅れて動くので、早めに構えて降ろす。', fact: [480, '34 m'],
    build() {
      const { G, P, m, mat, surf, leg, pod } = kit(), white = phong({ color: C('#fbfbf8') }), grey = phong({ color: C('#7f8f9d') }), black = phong({ color: C('#1e262b') }), red = phong({ color: C('#e5382a') }), yel = phong({ color: C('#f6bd2b') });
      const tx = skin(-17.4, 18.4, 1024, (x, X, Y) => { x.fillStyle = '#fbfbf8'; x.fillRect(0, 0, 2048, 1024);
        for (const f of SIDES) { x.fillStyle = '#c9d2d8'; poly(x, [[0, Y(f(0))], [0, Y(f(.09))], [X(12), Y(f(.1))], [2048, Y(f(.2))], [2048, Y(f(0))]]); x.fillStyle = '#7f8f9d'; poly(x, [[X(2), Y(f(.235))], [X(9), Y(f(.27))], [X(14), Y(f(.4))], [X(15), Y(f(.5))], [2048, Y(f(.5))], [2048, Y(f(.16))], [X(11), Y(f(.15))]]);
          for (let z = -11.6; z < 10.4; z += .56) if (Math.abs(z + 10.5) > .5 && Math.abs(z + .2) > .3) { x.fillStyle = '#25404c'; x.beginPath(); x.ellipse(X(z), Y(f(.283)), 7, 14, 0, 0, TAU); x.fill(); }
          x.strokeStyle = 'rgba(40,60,70,.45)'; x.lineWidth = 3; for (const z of [-12.6, 11.2]) { const a = Y(f(.245)), b = Y(f(.37)); x.strokeRect(X(z), Math.min(a, b), 46, Math.abs(a - b)); }
          x.fillStyle = '#15262e'; poly(x, [[X(-15.35), Y(f(.5))], [X(-15.2), Y(f(.385))], [X(-13.5), Y(f(.35))], [X(-13.3), Y(f(.4))], [X(-14.3), Y(f(.43))], [X(-14.5), Y(f(.5))]]); x.fillStyle = '#fbfbf8'; for (const t of [.455, .4]) poly(x, [[X(-15.4), Y(f(t))], [X(-15.4), Y(f(t + .012))], [X(-14.2), Y(f(t + .008))], [X(-14.2), Y(f(t - .004))]]); }
        x.fillStyle = '#f6bd2b'; x.fillRect(0, 0, X(-16), 1024); x.fillStyle = '#1e262b'; x.fillRect(X(-16.72), 0, X(-16.45) - X(-16.72), 1024); x.fillStyle = '#e5382a'; x.fillRect(0, 0, X(-16.72), 1024);
        x.fillStyle = '#1f3a46'; label(x, 'UMINEKO', X(-5.6), Y(.342), Y(.658), 74, 1.15); });
      m(fuselage([[-17.4, .3, .3, -.55, 2], [-16.9, 1.3, 1.2, -.5, 2], [-15.8, 2.4, 2.3, -.32, 2], [-14.2, 3.3, 3.3, -.1, 2], [-12, 3.8, 3.9, 0, 2], [-9, 3.9, 4, 0, 2], [0, 3.9, 4, 0, 2], [6, 3.9, 4, 0, 2], [10.5, 3.3, 3.5, .25, 2], [14.5, 1.9, 2.3, .8, 2], [17, .9, 1.3, 1.2, 2], [18.4, .2, .4, 1.45, 2]], 40, 5), phong({ map: tx }));
      m(new THREE.SphereGeometry(1, 20, 12), phong({ color: C('#c9d2d8') }), 0, -1.75, .6).scale.set(1.9, .75, 5.2);
      for (const s of [1, -1]) {
        m(wing([[s * 1.2, -1.25, -5, 8, .13], [s * 5.7, -.85, -1.9, 4.3, .12], [s * 16.5, .45, 4.4, 1.6, .1]]), grey); const wl = m(wing([[0, 0, 0, 1.6, .09], [2.2, 0, 1.5, .6, .08]], true), black, s * 16.5, .42, 4.4); wl.rotation.z = -s * .28;
        surf(3.5, .95, .13, grey, s * 3.9, -1.06, 2.35, [0, 0, .62], s * .06); surf(5.4, .8, .1, grey, s * 8.7, -.52, 3.35, [0, 0, .62], -s * .32); surf(3.6, .6, .08, white, s * 13.4, .06, 4.9, [-s * .32, 0, .1], -s * .33);
        surf(2.9, .75, .05, white, s * 4, -.78, 1.05, [0, 0, 0, -.85], -s * .02); surf(3.8, .6, .05, white, s * 8.4, -.3, 2.1, [0, 0, 0, -.85], -s * .36);
        pod(s * 5.5, -2.1, -4.9, 1.06, 4, white, yel); m(new THREE.BoxGeometry(.22, .8, 3), white, s * 5.5, -1.1, -2.4);
        m(wing([[0, 1.25, 12.7, 3.5, .1], [s * 6.2, 1.55, 15.8, 1.4, .09]]), grey); surf(4.9, .6, .07, white, s * 3.2, 1.4, 16.55, [0, .36], -s * .17);
        leg(s * 2.85, -1.6, .75, 1.8, .55, .42, 1, 0, s * 1.45);
      }
      // 垂直尾翼：白・黒い帯・白
      m(wing([[1.5, 0, 10.2, 6.3, .09], [4.7, 0, 13, 4.3, .09]], true), white); m(wing([[4.7, 0, 13, 4.3, .09], [6.4, 0, 14.5, 3.2, .09]], true), black); m(wing([[6.4, 0, 14.5, 3.2, .09], [7.9, 0, 15.8, 2.3, .08]], true), white);
      const rd = new THREE.Group(); rd.position.set(0, 4.6, 17.1); rd.rotation.order = 'XYZ'; rd.rotation.x = .1; m(new THREE.BoxGeometry(.13, 5.2, .8), white, 0, 0, .3, rd); G.add(rd); P.surf.push([rd, 'y', -.22, 0]);
      P.steer = leg(0, -1.7, -12.4, 1.85, .4, .28, 1, -1.5, 0);
      P.lights = [{ x: 16.6, y: .5, z: 4.6, c: '#30ff70', s: 1, day: .5 }, { x: -16.6, y: .5, z: 4.6, c: '#ff3020', s: 1, day: .5 }, { x: 0, y: 2.2, z: 1, c: '#ff3020', s: 1.5, day: .5, fl: 2.1 }, { x: 0, y: 1.5, z: 18.5, c: '#ffffff', s: .7, day: .4 }];
      G.userData = P; return G;
    }
  },

  // ---- ジャンボ。シロナガス：青い背、白い腹のうね、4発、2階建て ----
  shironagasu: {
    name: 'シロナガス', kind: 'ジャンボジェット',
    mass: 250000, S: 520, cl0: .1, cla: 4.9, clf: .78, aStall: 15, cd0: .02, cdf: .085, k: .046, vne: 250,
    thrust: 940000, vT: 500, spool: .6, spoil: 1, retract: 1, ceil: 9000,
    span: 66, gear: 6.5, brake: 4.3, vr: 69, vf: 106, bank: 45, up: 13, down: 8, roll: 30, pitch: 5.5, nt: 1.8, lagq: 2.8, lagp: 4, tb: 2, yr: 2.2, gmax: 2.5, cdb: .17, ca: [7.5, 95, 155], fl: [27, .7, .135, 2.4],
    sinkOk: 5.5, eye: [-.7, 2.7, -29.2], cam: [96, 22], snd: 'jet', pit: 'liner', asi: 480, need: [1330, 800],
    note: '250トンの巨体。全部がゆっくり動く。接地の30m手前から静かに起こす。', fact: [480, '66 m'],
    build() {
      const { G, P, m, mat, surf, leg, pod } = kit(), blue = phong({ color: C('#3a6d94') }), pale = phong({ color: C('#dfe9ee') }), white = phong({ color: C('#f7faf9') }), deep = phong({ color: C('#234c6c') });
      const tx = skin(-34, 35.8, 1024, (x, X, Y) => { x.fillStyle = '#3a6d94'; x.fillRect(0, 0, 2048, 1024); let sd = 7; const rn = () => (sd = (sd * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 520; i++) { x.fillStyle = `rgba(${rn() < .7 ? '150,190,212' : '28,66,98'},${.1 + rn() * .2})`; x.beginPath(); x.ellipse(rn() * 2048, rn() * 1024, 4 + rn() * 15, 4 + rn() * 11, rn() * 3, 0, TAU); x.fill(); }
        for (const f of SIDES) { x.fillStyle = '#f7faf9'; x.beginPath(); x.moveTo(0, Y(f(0))); x.lineTo(0, Y(f(.2))); x.bezierCurveTo(X(-28), Y(f(.16)), X(-22), Y(f(.2)), X(-12), Y(f(.2))); x.bezierCurveTo(X(4), Y(f(.2)), X(14), Y(f(.16)), X(35), Y(f(.05))); x.lineTo(2048, Y(f(0))); x.closePath(); x.fill();
          x.strokeStyle = '#9fb6c3'; x.lineWidth = 3; for (let i = 0; i < 8; i++) { const t = .012 + i * .021; x.beginPath(); x.moveTo(X(-32 + i * .5), Y(f(t))); x.lineTo(X(-7 - i * 1.3), Y(f(t))); x.stroke(); }
          x.strokeStyle = '#1d4160'; x.lineWidth = 6; x.beginPath(); x.moveTo(0, Y(f(.215))); x.bezierCurveTo(X(-29), Y(f(.185)), X(-26), Y(f(.225)), X(-23.4), Y(f(.2))); x.stroke();
          x.fillStyle = '#10222e'; x.beginPath(); x.ellipse(X(-22.3), Y(f(.226)), 11, 15, 0, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.beginPath(); x.ellipse(X(-22.45), Y(f(.232)), 3.5, 5, 0, 0, TAU); x.fill();
          for (const [t, a, b] of [[.275, -20, 19], [.358, -24, 15]]) for (let z = a; z < b; z += .95) { x.fillStyle = '#dbe8ef'; x.fillRect(X(z) - 7, Y(f(t)) - 13, 14, 26); x.fillStyle = '#12303f'; x.fillRect(X(z) - 5, Y(f(t)) - 10, 10, 20); }
          x.fillStyle = '#0f2530'; poly(x, [[X(-30.6), Y(f(.5))], [X(-30.3), Y(f(.37))], [X(-27.6), Y(f(.345))], [X(-27.3), Y(f(.375))], [X(-28.9), Y(f(.41))], [X(-29.1), Y(f(.5))]]); x.fillStyle = '#3a6d94'; for (const t of [.455, .405]) x.fillRect(X(-30.7), Y(f(t)) - 5, 62, 10); }
        x.fillStyle = '#ffffff'; label(x, 'SHIRONAGASU', X(3), Y(.317), Y(.683), 44, 1.05); });
      m(fuselage([[-34, .4, .4, -1.5, 2], [-33.2, 2.6, 2.5, -1.35, 2], [-31, 4.5, 5, -.7, 2.1], [-28, 5.8, 7, -.1, 2.15], [-24, 6.4, 8, .1, 2.2], [-18, 6.6, 8.2, .1, 2.2], [-5, 6.6, 8.2, .1, 2.2], [8, 6.6, 8.2, .1, 2.2], [16, 6, 7.2, .6, 2.15], [24, 4.2, 5, 1.6, 2.1], [31, 2, 2.7, 2.6, 2], [35.8, .4, .7, 3.1, 2]], 44, 5), phong({ map: tx }));
      m(new THREE.SphereGeometry(1, 20, 12), white, 0, -3.5, 1).scale.set(3.5, 1.3, 11);
      for (const s of [1, -1]) {
        m(wing([[s * 2, -2.6, -11.5, 16.5, .12], [s * 11, -1.9, -4.9, 9.8, .11], [s * 31.5, 1.5, 11.2, 3.5, .1], [s * 33, 2, 13.3, 1.6, .08]]), blue);
        surf(7.4, 2, .24, pale, s * 7.2, -2.2, 4.7, [0, 0, .62], s * .01); surf(9.5, 1.7, .2, pale, s * 16.6, -1, 7.1, [0, 0, .62], -s * .42); surf(7, 1.2, .14, white, s * 26, .6, 11.6, [-s * .3, 0, .1], -s * .44);
        surf(6, 1.6, .1, white, s * 7.2, -1.55, 2, [0, 0, 0, -.85]); surf(8, 1.3, .1, white, s * 16.4, -.45, 4.9, [0, 0, 0, -.85], -s * .44);
        for (const [x, y, z, r] of [[11.8, -3.7, -10.3, 1.62], [20.6, -2.1, -3, 1.5]]) { pod(s * x, y, z, r, 6, white, deep); m(new THREE.BoxGeometry(.35, 1.5, 4.6), blue, s * x, y + 1.75, z + 3.9); }
        m(wing([[0, 2.9, 24.5, 7, .1], [s * 11.4, 3.7, 30.5, 2.6, .09]]), blue); surf(9, 1.1, .12, white, s * 5.9, 3.3, 31.6, [0, .34], -s * .14);
        leg(s * 2, -3.4, 2.6, 2.4, .68, .5, 2, 1.5, 0); leg(s * 5.4, -2.5, .1, 3.3, .68, .5, 2, 0, s * 1.5);
      }
      m(wing([[3.6, 0, 20, 12.5, .09], [8, 0, 24.6, 8.8, .09], [11.6, 0, 28.3, 5.8, .09]], true), blue); m(wing([[11.6, 0, 28.3, 5.8, .09], [14, 0, 30.8, 3.8, .08]], true), white);
      const rd = new THREE.Group(); rd.position.set(0, 8.6, 33); rd.rotation.x = .12; m(new THREE.BoxGeometry(.24, 8.8, 1.4), deep, 0, 0, .5, rd); G.add(rd); P.surf.push([rd, 'y', -.2, 0]);
      P.steer = leg(0, -3.3, -26, 2.62, .58, .4, 1, -1.5, 0);
      P.lights = [{ x: 33, y: 2.1, z: 13.8, c: '#30ff70', s: 1.8, day: .5 }, { x: -33, y: 2.1, z: 13.8, c: '#ff3020', s: 1.8, day: .5 }, { x: 0, y: 4.5, z: 0, c: '#ff3020', s: 2.4, day: .5, fl: 1.9 }, { x: 0, y: 3.2, z: 36, c: '#ffffff', s: 1.2, day: .4 }];
      G.userData = P; return G;
    }
  },

  // ---- 垂直着陸できるステルス機。カワセミ：青緑の背、オレンジの腹、長いくちばし ----
  kawasemi: {
    name: 'カワセミ', kind: '垂直着陸できるステルス機',
    mass: 17000, S: 58, cl0: .05, cla: 3.7, clf: .45, aStall: 26, cd0: .02, cdf: .07, k: .12, vne: 290,
    thrust: 190000, vT: 900, spool: 1.5, retract: 1, ceil: 9000, acro: [92, 120], vtol: 1,
    span: 10.6, gear: 1.95, brake: 5, vr: 58, vf: 88, bank: 68, up: 19, down: 13, roll: 130, pitch: 24, tb: 1.8, yr: 4, cdb: .17, nt: 5.5, lagq: 6, lagp: 8, ca: [5, 70, 100], fl: [11, .6, .24, 2.8], gmax: 7.5, rr: 210,
    sinkOk: 6.5, eye: [0, .98, -4.1], cam: [21.5, 5], snd: 'fighter', pit: 'fighter', asi: 600, need: [370, 450],
    note: '「ホバー」で空中に止まり、真下へ降りられる。ブレーキ＋手前いっぱいでコブラも。', fact: [560, '11 m'],
    build() {
      const { G, P, m, mat, surf, leg, flame } = kit(), teal = phong({ color: C('#0d7fa6'), flatShading: true }), or = phong({ color: C('#f07a26'), flatShading: true }), cy = phong({ color: C('#3fb6d3'), flatShading: true }), wh = phong({ color: C('#fdfaf2'), flatShading: true });
      const body = [[-8.9, .03, .02, -.03, 0], [-7.4, .26, .17, -.2, -.02], [-5.9, .6, .42, -.42, -.03], [-4.3, .95, .62, -.6, -.02], [-2.6, 1.45, .8, -.78, .02], [0, 1.7, .88, -.86, .05], [2.8, 1.6, .82, -.8, .08], [5, 1.15, .68, -.66, .06], [6.3, .8, .56, -.56, .02]];
      const tx = skin(-8.9, 6.3, 512, (x, X, Y) => { x.fillStyle = '#0d7fa6'; x.fillRect(0, 0, 2048, 512); for (const f of SIDES) { x.fillStyle = '#f07a26'; const a = Y(f(0)), b = Y(f(.25)); x.fillRect(0, Math.min(a, b), 2048, Math.abs(a - b)); x.fillStyle = '#fdfaf2'; poly(x, [[X(-4.9), Y(f(.25))], [X(-3.6), Y(f(.335))], [X(-2.4), Y(f(.3))], [X(-2.9), Y(f(.25))]]); x.fillStyle = '#63cbe2'; for (let i = 0; i < 60; i++) { const z = -4.4 + (i * 37 % 60) / 60 * 9, t = .33 + (i * 23 % 17) / 17 * .15; x.beginPath(); x.ellipse(X(z), Y(f(t)), 6, 4, 0, 0, TAU); x.fill(); } } x.fillStyle = '#1b2226'; x.fillRect(0, 0, X(-6.3), 512); x.fillStyle = '#e2502a'; x.fillRect(0, 0, X(-6.3), 40); x.fillRect(0, 472, X(-6.3), 40); });
      m(chine(body), phong({ map: tx, flatShading: true })); m(fuselage([[-5.7, .1, .06, .36, 2], [-5.1, .66, .6, .52, 2], [-4.2, .9, .95, .68, 2], [-3.3, .84, .86, .76, 2], [-2.3, .4, .34, .84, 2], [-1.8, .06, .04, .82, 2]], 24, 5), mat.glass);
      for (const s of [1, -1]) {
        m(loft([[-3.5, .92, 1.62, -.62, .2], [-2.3, .9, 1.78, -.74, .3], [.6, .8, 1.62, -.7, .32]].map(([z, a, b, y0, y1]) => [[s * a, y0, z], [s * b * .94, y0, z], [s * b, y1, z], [s * a, y1 + .1, z], [s * a, y0, z]])), teal); m(new THREE.PlaneGeometry(.58, .68), mat.dark, s * 1.24, -.2, -3.52).rotation.y = Math.PI;
        m(wing([[s * 1.1, .08, -1.5, 7, .045], [s * 5.25, .0, 3.55, 1.5, .04]]), teal); m(wing([[s * 4.55, .012, 2.7, 2.42, .046], [s * 5.3, 0, 3.6, 1.42, .042]]), or);
        surf(2.6, .8, .06, cy, s * 2.9, .05, 5.25, [-s * .3, .3, .35], s * .09);
        const ca = new THREE.Group(); ca.position.set(s * .95, .2, -3.2); m(wing([[0, 0, -.95, 1.9, .05], [s * 1.75, 0, .3, .75, .04]]), cy, 0, 0, 0, ca); G.add(ca); P.surf.push([ca, 'x', 0, -.3, 0]);
        const fn = m(wing([[0, 0, 0, 2.7, .05], [1.9, 0, 1.55, 1.1, .045]], true), teal, s * 1.15, .55, 2.9); fn.rotation.z = -s * .42; const ft = m(wing([[1.9, 0, 1.55, 1.1, .046], [2.25, 0, 1.84, .8, .044]], true), or, s * 1.15, .55, 2.9); ft.rotation.z = -s * .42;
        leg(s * 1.3, -.55, 1.1, 1.1, .3, 0, 1, 0, s * 1.5, .7);
      }
      // 背中のファンの扉と、下を向くノズル
      const fan = m(new THREE.CylinderGeometry(.62, .62, .06, 24), mat.dark, 0, .84, -.6); fan.scale.z = 1.05; const f2 = new THREE.Group(); f2.position.set(0, .88, -.6); for (let i = 0; i < 10; i++) { const b = m(new THREE.BoxGeometry(.07, .02, .5), mat.metal, 0, 0, 0, f2); b.rotation.y = i / 10 * TAU; b.position.set(Math.sin(b.rotation.y) * .33, 0, Math.cos(b.rotation.y) * .33); } G.add(f2); P.lift = f2; const dr = surf(1.3, 1.5, .05, teal, 0, .93, .2, [0, 0, 0, 0, 0]); dr.children[0].position.z = -.76; P.surf[P.surf.length - 1] = [dr, 'x', 0, 0, 0, 0, 1.15];
      const nz = new THREE.Group(); nz.position.set(0, 0, 6.1); m(new THREE.CylinderGeometry(.5, .6, 1.3, 12, 1, true).rotateX(Math.PI / 2), mat.metal, 0, 0, .55, nz); m(new THREE.CircleGeometry(.5, 16), mat.dark, 0, 0, .5, nz); flame(0, 0, .9, .42, 5, nz); G.add(nz); P.surf.push([nz, 'x', 0, 0, 0, 0, 1.5]);
      { const b = surf(.7, 1.3, .06, cy, 0, .87, 1.2, [0]); P.surf[P.surf.length - 1] = [b, 'x', 0, 0, 0, 0, 0, -.95]; }
      P.steer = leg(0, -.5, -4.1, 1.18, .27, 0, 1, -1.5, 0, .7);
      P.lights = [{ x: 5.25, y: .05, z: 4.2, c: '#30ff70', s: .5, day: .5 }, { x: -5.25, y: .05, z: 4.2, c: '#ff3020', s: .5, day: .5 }, { x: 0, y: -.9, z: 0, c: '#ffffff', s: .8, day: .5, fl: 2.3 }];
      G.userData = P; return G;
    }
  },

  // ---- 双発ステルス機。ハヤブサ：青灰色の背、クリーム色の腹、黄色の差し色 ----
  hayabusa: {
    name: 'ハヤブサ', kind: '双発ステルス機',
    mass: 21000, S: 78, cl0: .05, cla: 3.8, clf: .45, aStall: 28, cd0: .018, cdf: .07, k: .1, vne: 320,
    thrust: 285000, vT: 1000, spool: 1.6, retract: 1, ceil: 9000, acro: [88, 118],
    span: 13.4, gear: 2.15, brake: 5.2, vr: 56, vf: 86, bank: 72, up: 21, down: 14, roll: 150, pitch: 28, tb: 1.8, yr: 4, cdb: .17, nt: 6, lagq: 7, lagp: 9, ca: [8, 70, 100], fl: [11, .6, .24, 2.8], gmax: 9, rr: 270,
    sinkOk: 6.5, eye: [0, 1.12, -4.9], cam: [25, 5.6], snd: 'fighter', pit: 'fighter', asi: 640, need: [280, 330],
    note: '一番速くて身軽。宙返りも横転も自在。ブレーキを押しながら手前いっぱいでコブラ。', fact: [620, '13 m'],
    build() {
      const { G, P, m, mat, surf, leg, flame } = kit(), sl = phong({ color: C('#46535f'), flatShading: true }), lt = phong({ color: C('#6c7b88'), flatShading: true }), ye = phong({ color: C('#f2b51f'), flatShading: true }), cr = phong({ color: C('#efe6d2'), flatShading: true });
      const body = [[-9.8, .03, .02, -.03, 0], [-8.3, .42, .26, -.28, -.02], [-6.6, .85, .5, -.5, -.03], [-4.7, 1.2, .7, -.68, -.02], [-2.6, 1.85, .84, -.84, .02], [0, 2.2, .9, -.94, .06], [3, 2.25, .84, -.88, .08], [5.6, 2, .62, -.66, .06], [7.1, 1.7, .46, -.5, .02]];
      const tx = skin(-9.8, 7.1, 512, (x, X, Y) => { x.fillStyle = '#46535f'; x.fillRect(0, 0, 2048, 512); for (const f of SIDES) { x.fillStyle = '#efe6d2'; const a = Y(f(0)), b = Y(f(.25)); x.fillRect(0, Math.min(a, b), 2048, Math.abs(a - b)); x.fillStyle = '#6c7b88'; poly(x, [[X(-2), Y(f(.5))], [X(-.5), Y(f(.3))], [X(3.5), Y(f(.34))], [X(5), Y(f(.5))]]); x.fillStyle = '#2f3942'; poly(x, [[X(-7.2), Y(f(.25))], [X(-5.2), Y(f(.33))], [X(-4.4), Y(f(.25))]]); x.strokeStyle = 'rgba(20,28,34,.5)'; x.lineWidth = 2; for (const z of [-3.2, 1.4, 4.6]) { x.beginPath(); x.moveTo(X(z), Y(f(.25))); x.lineTo(X(z + .5), Y(f(.38))); x.lineTo(X(z), Y(f(.5))); x.stroke(); } } x.fillStyle = '#f2b51f'; x.fillRect(X(-8.55), 0, X(-8.2) - X(-8.55), 512); x.fillStyle = '#20282e'; x.fillRect(0, 0, X(-8.55), 512); });
      m(chine(body), phong({ map: tx, flatShading: true })); m(fuselage([[-6.7, .1, .06, .42, 2], [-6, .74, .62, .6, 2], [-5, 1, 1, .78, 2], [-3.9, .94, .92, .86, 2], [-2.6, .46, .4, .92, 2], [-1.9, .06, .04, .88, 2]], 24, 5), mat.glass);
      for (const s of [1, -1]) {
        m(loft([[-3.9, 1.1, 2.05, -.68, .22], [-2.4, 1.1, 2.3, -.8, .34], [1, 1, 2.1, -.76, .36]].map(([z, a, b, y0, y1]) => [[s * a, y0, z], [s * b * .93, y0, z], [s * b, y1, z], [s * a, y1 + .1, z], [s * a, y0, z]])), sl); m(new THREE.PlaneGeometry(.82, .76), mat.dark, s * 1.54, -.22, -3.93).rotation.y = Math.PI;
        m(wing([[s * 1.5, .1, -2.9, 9, .042], [s * 3.9, .06, .4, 4.5, .042], [s * 6.5, .0, 3.9, 1.9, .038]]), sl); m(wing([[s * 5.95, .018, 3.16, 2.45, .044], [s * 6.7, 0, 4.2, 1.6, .04]]), ye);
        surf(2, .8, .07, lt, s * 2.95, .07, 5.3, [-s * .2, .3, .35], s * .32); surf(2.1, .7, .06, lt, s * 5, .04, 5.05, [-s * .34, .2, .25], -s * .22);
        const fn = m(wing([[0, 0, 0, 3.5, .05], [2.5, 0, 2.3, 1.5, .045]], true), sl, s * 1.75, .5, 2.9); fn.rotation.z = -s * .5; const ft = m(wing([[2.5, 0, 2.3, 1.5, .046], [2.9, 0, 2.67, 1.15, .044]], true), ye, s * 1.75, .5, 2.9); ft.rotation.z = -s * .5;
        m(new THREE.CylinderGeometry(.5, .66, 1.3, 8, 1, true).rotateX(Math.PI / 2), mat.metal, s * .82, -.02, 7.4); m(new THREE.CircleGeometry(.52, 12), mat.dark, s * .82, -.02, 7.45); flame(s * .82, -.02, 7.8, .44, 6);
        leg(s * 1.55, -.55, 1.2, 1.28, .32, 0, 1, 0, s * 1.5, .7);
      }
      { const b = surf(.9, 1.5, .06, lt, 0, .9, .3, [0]); b.children[0].position.z = .75; P.surf[P.surf.length - 1] = [b, 'x', 0, 0, 0, 0, 0, -.95]; }
      P.steer = leg(0, -.55, -4.9, 1.32, .28, .17, 1, -1.5, 0, .5);
      P.lights = [{ x: 6.6, y: .05, z: 4.6, c: '#30ff70', s: .6, day: .5 }, { x: -6.6, y: .05, z: 4.6, c: '#ff3020', s: .6, day: .5 }, { x: 0, y: -1, z: 0, c: '#ffffff', s: .9, day: .5, fl: 2.5 }];
      G.userData = P; return G;
    }
  }
});
