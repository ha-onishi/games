// ship.js : 空母とびうお。甲板、制動ワイヤー4本、カタパルト。単位はメートル
// 船の座標：u=艦首の向き、v=右舷。3D の形では x=v, z=-u, y=海面からの高さ
'use strict';
const SHIP = (() => {
  const E = 20, hdg = 325, slant = 9, a = hdg * RAD, b = (hdg - slant) * RAD, cx = 3900, cz = 9300, len = 222, c9 = Math.cos(slant * RAD), s9 = Math.sin(slant * RAD);
  const f = [Math.sin(a), -Math.cos(a)], r = [Math.cos(a), Math.sin(a)], world = (u, v) => [cx + f[0] * u + r[0] * v, cz + f[1] * u + r[1] * v];
  const lane = (s, w = 0) => [-150 + s * c9 + w * s9, 4 - s * s9 + w * c9], [mx, mz] = world(...lane(len / 2));   // 斜めの着艦帯。s=艦尾からの距離
  return { id: 'tobiuo', name: '空母とびうお', lv: 5, x: mx, z: mz, hdg: hdg - slant, len, wid: 26, elev: E, glide: 3.5, dist: 2200, lat: 0, ext: 0, bl: 0, aim: 78, ship: true, no: '艦', noB: '艦',
    note: '着艦は、ワイヤーをひっかけて急停止。離陸は、カタパルトで一気に加速。', f: [Math.sin(b), -Math.cos(b)], r: [Math.cos(b), Math.sin(b)],
    cx, cz, sh: hdg, sf: f, sr: r, world, lane, wires: [58, 70, 82, 94], cats: [{ u: 44, v: 10 }, { u: 44, v: -4.5 }], track: 92 };
})();

function buildShip(W, scene, renderer) {
  const R = SHIP, E = R.elev, G = new THREE.Group(), L = (u, v, y) => new V3(v, y, -u); G.position.set(R.cx, 0, R.cz); G.rotation.y = -R.sh * RAD; scene.add(G);
  const PORT = [[-150, -22], [-118, -27], [-92, -41], [-60, -43], [62, -47], [70, -46.5], [76, -27], [92, -22], [120, -19], [150, -15]], STAR = [[-150, 28], [-130, 31], [-70, 34], [-55, 38], [70, 38], [88, 34], [110, 26], [150, 17]];
  const pl = (T, u) => { for (let i = 1; i < T.length; i++) if (u <= T[i][0]) { const [a, b] = T[i - 1], [c, d] = T[i]; return lerp(b, d, (u - a) / (c - a)); } return T[T.length - 1][1]; };
  const local = (x, z) => { const dx = x - R.cx, dz = z - R.cz; return [dx * R.sf[0] + dz * R.sf[1], dx * R.sr[0] + dz * R.sr[1]]; };
  const onDeck = (x, z, m = 0) => { const [u, v] = local(x, z); return u > -150 - m && u < 150 + m && v > pl(PORT, clamp(u, -150, 150)) - m && v < pl(STAR, clamp(u, -150, 150)) + m; };

  // ---- 世界への組み込み ----
  RWYS.push(R); const ra = W.runwayAt, gr = W.ground;
  W.runwayAt = (x, z, m = 0) => { const q = ra(x, z, m); return q === R && !onDeck(x, z, m) ? undefined : q; };
  W.ground = (x, z) => onDeck(x, z, 1) ? { h: E + .05, t: 'rw', r: R, ship: true } : gr(x, z);
  for (const b of W.boatD) if (Math.hypot(b[0] - R.cx, b[1] - R.cz) < 1500) b[0] -= 4200;

  // ---- 船体 ----
  const US = [...new Set([...PORT, ...STAR].map(p => p[0]).concat([-140, -30, 0, 30, 104, 130, 140]))].sort((a, b) => a - b);
  const prof = (u, sg) => { const vd = Math.abs(sg < 0 ? pl(PORT, u) : pl(STAR, u)), t = sst(55, 150, u), w0 = lerp(20, .5, t * t * .35 + t * .65) * lerp(.84, 1, sst(-150, -110, u)), w1 = lerp(21, 7, t * t), rk = 15 * sst(95, 150, u); return [[vd, E, 0], [vd, E - 1.7, 0], [w1 + (vd - w1) * .6, 14.6, rk * .2], [w1, 9.6, rk * .5], [w0, 1.1, rk], [w0 * .97, -3, rk * 1.1]].map(([v, y, k]) => [sg * v, y, -(u - k)]); };
  const hull = new GB(), tri = (A, B, C3, D, col) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([...A, ...B, ...C3, ...A, ...C3, ...D], 3)); g.computeVertexNormals(); hull.add(g, col); };
  const cols = ['#e3e9eb', '#6f818b', '#8699a3', '#93a6b0', '#b04632'];
  for (const sg of [1, -1]) for (let i = 1; i < US.length; i++) { const A = prof(US[i - 1], sg), B = prof(US[i], sg); for (let k = 0; k < 5; k++) sg > 0 ? tri(A[k], A[k + 1], B[k + 1], B[k], cols[k]) : tri(A[k], B[k], B[k + 1], A[k + 1], cols[k]); }
  for (const u of [-150, 150]) { const A = prof(u, -1), B = prof(u, 1); for (let k = 0; k < 5; k++) u < 0 ? tri(A[k], A[k + 1], B[k + 1], B[k], cols[k]) : tri(A[k], B[k], B[k + 1], A[k + 1], cols[k]); }
  // 格納庫の開口、昇降機、舷側の張り出し
  for (const [u, sg, w] of [[-92, 1, 26], [20, 1, 26], [-20, -1, 24]]) { const v = sg * (Math.abs(sg < 0 ? pl(PORT, u) : pl(STAR, u)) - 8.5); hull.box(6, 7.4, w - 4, v, 12.4, -u, '#1d272d'); hull.box(.5, .5, w, sg * (Math.abs(v) + 8.8), E - 1.2, -u, '#f2b632'); }
  for (let i = 0; i < 9; i++) hull.box(2.4, 1.2, 9, pl(STAR, -130 + i * 30) + .6, E - 2.6, 130 - i * 30, '#5d6e78');
  for (let i = 0; i < 5; i++) hull.box(2.4, 1.2, 9, pl(PORT, -60 + i * 28) - .6, E - 2.6, 60 - i * 28, '#5d6e78');
  // 艦橋（右舷）。窓の帯と「とびうお」の文字
  const ix = 30.5, iz = 40, box = (w, h, d, x, y, z, c, ry) => hull.box(w, h, d, ix + x, E + y, iz + z, c, ry);
  box(11, 9, 42, 0, 4.5, 0, '#a9b8c0'); box(12.6, .5, 43.6, 0, 9.1, 0, '#dfe6e9'); box(12, 5.6, 25, 0, 12, -3, '#b8c5cb'); box(12.5, 1.7, 23, 0, 12.9, -3.9, '#16303b'); box(13.4, .5, 26.4, 0, 15, -3, '#eef2f3'); box(10, 4.4, 13, -.6, 17.3, -2, '#b8c5cb'); box(10.6, 1.6, 12, -.9, 17.7, -2.3, '#16303b'); box(11.4, .5, 14.2, -.6, 19.7, -2, '#eef2f3');
  box(7, 9, 10, 1, 13.5, 14.5, '#8fa1ab'); box(7.3, 1.6, 10.3, 1, 16.6, 14.5, '#0f6f88'); box(5.4, 1, 8, 1, 18.3, 14.5, '#20292e');
  box(2.4, 17, 2.4, 0, 28, 0, '#9fb0b9'); box(1.5, 10, 1.5, 0, 41, 0, '#e8402a'); box(11, .5, .8, 0, 31, 0, '#9fb0b9'); box(.5, 4, .5, -5, 33, 0, '#dfe6e9'); box(.5, 4, .5, 5, 33, 0, '#dfe6e9'); box(4.4, 4.4, .6, 0, 24, -6, '#7f919b', 0); hull.add(new THREE.IcosahedronGeometry(2.1, 2), '#f5f7f7', mat4(ix, E + 21.9, iz + 8)); hull.add(new THREE.IcosahedronGeometry(1.5, 2), '#f5f7f7', mat4(ix + 3, E + 21.2, iz - 7));
  const hm = new THREE.Mesh(hull.geo(), lam()); G.add(hm);
  const radar = new THREE.Group(); { const g = new GB(); g.box(9, 2.4, .5, 0, 0, 0, '#4d5c65'); g.box(1, 1.4, 1, 0, -1.4, .3, '#9fb0b9'); radar.add(new THREE.Mesh(g.geo(), lam())); radar.position.set(ix, E + 37.6, iz + .0); G.add(radar); }
  { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.font = '900 104px "Zen Kaku Gothic New","Hiragino Sans","Noto Sans JP",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('とびうお', 256, 68, 500); const t = new THREE.CanvasTexture(c); t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(20, 5), patch(new THREE.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false, emissive: C('#9fb0b8'), emissiveMap: t }), 'shipname')); m.rotation.y = -Math.PI / 2; m.position.set(ix - 5.6, E + 5, iz); G.add(m); }

  // ---- 甲板の模様 ----
  const TW = 2048, V0 = -50, VW = 94, k = TW / 300, TH = Math.round(VW * k), cv = document.createElement('canvas'); cv.width = TW; cv.height = TH; const x = cv.getContext('2d');
  x.scale(k, k); x.translate(150, -V0);   // 以後は (u, v) のメートルで描く
  x.fillStyle = '#737d82'; x.fillRect(-150, V0, 300, VW); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${rnd() < .5 ? '20,26,30' : '150,160,165'},${.02 + rnd() * .05})`; x.fillRect(-150 + rnd() * 300, V0 + rnd() * VW, 3 + rnd() * 26, .5 + rnd() * 2.4); }
  const seg = (A, B, w, c, dash = []) => { x.strokeStyle = c; x.lineWidth = w; x.setLineDash(dash); x.beginPath(); x.moveTo(...A); x.lineTo(...B); x.stroke(); x.setLineDash([]); }, ln = (s0, s1, w, lw, c, dash) => seg(R.lane(s0, w), R.lane(s1, w), lw, c, dash);
  ln(0, R.len + 6, 0, 26, 'rgba(40,46,50,.5)'); for (let i = 0; i < 90; i++) { const s = 52 + rnd() * 62, w = (rnd() < .5 ? -1 : 1) * (1.2 + rnd() * 2) + (rnd() - .5) * 3; ln(s, s + 12 + rnd() * 40, w, .35 + rnd() * .4, `rgba(10,12,13,${.12 + rnd() * .2})`); }
  for (const w of [-13, 13]) ln(0, R.len + 4, w, .9, '#f4f6f4'); ln(2, R.len, 0, .8, '#f4f6f4', [9, 6]); ln(0, R.len + 2, 17, .7, '#e8402a', [4, 3]); ln(1.2, 1.2001, 0, 0, '#fff'); for (let w = -12; w < 12.5; w += 3) ln(1, 9, w + .6, 1.3, w % 2 ? '#f4f6f4' : '#e8402a');
  for (const s of R.wires) for (const w of [-15.5, 15.5]) { const [u, v] = R.lane(s, w); x.fillStyle = '#f2b632'; x.fillRect(u - 1, v - 1, 2, 2); }
  for (const c of R.cats) { seg([c.u - 3, c.v], [c.u + R.track + 2, c.v], 1.5, '#8f9aa0'); seg([c.u - 3, c.v], [c.u + R.track + 2, c.v], .55, '#14181a'); for (const d of [-7.5, 7.5]) seg([c.u - 6, c.v + d], [c.u + R.track, c.v + d], .35, '#f4f6f4', [5, 4]); x.strokeStyle = '#f2b632'; x.lineWidth = .5; x.strokeRect(c.u - 21, c.v - 5.6, 6, 11.2); }
  for (const [u, v0, v1, w] of [[-92, 20, 34, 26], [20, 24, 38, 26], [-20, -45, -31, 24]]) { x.strokeStyle = '#f2b632'; x.lineWidth = .5; x.setLineDash([2, 1.4]); x.strokeRect(u - w / 2, v0, w, v1 - v0); x.setLineDash([]); }
  x.fillStyle = '#f4f6f4'; x.font = '900 12px "Zen Kaku Gothic New","Hiragino Sans","Noto Sans JP",sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (const [t, u] of [['飛', 122], ['魚', 107]]) { x.save(); x.translate(u, 2); x.rotate(Math.PI / 2); x.fillText(t, 0, .8); x.restore(); }
  const tex = new THREE.CanvasTexture(cv); tex.encoding = THREE.sRGBEncoding; tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  { const p = [], uv = [], n = [], ixs = []; US.forEach((u, i) => { for (const v of [pl(PORT, u), pl(STAR, u)]) { p.push(v, E + .05, -u); uv.push((u + 150) / 300, 1 - (v - V0) / VW); n.push(0, 1, 0); } if (i) { const a = i * 2; ixs.push(a - 2, a - 1, a, a - 1, a + 1, a); } }); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ixs);
    const m = new THREE.Mesh(g, patch(new THREE.MeshLambertMaterial({ map: tex }), 'deck', { f: [['#include <color_fragment>', '#include <color_fragment>\nvec4 dn=texture2D(uN,vWP.xz/5.3),dm=texture2D(uN,vWP.xz/47.);diffuseColor.rgb*=(.74+.3*dn.g+.24*dm.r)*cshade(vWP.xz);totalEmissiveRadiance+=diffuseColor.rgb*(lamp(vWP)*1.6+vec3(1.,.86,.62)*uNight*.05);']] })); m.receiveShadow = true; G.add(m); }

  // ---- 甲板の人と機体（1つの形にまとめる） ----
  const crew = (g, c, x, z, ry = 0, kneel = 0) => { const q = mat4(x, E - kneel * .45, z, 0, ry), B = (w, h, d, a, y, e, col) => g.add(new THREE.BoxGeometry(w, h, d), col, q.clone().multiply(mat4(a, y, e))); B(.17, .85, .2, -.12, .47, 0, '#2b3a44'); B(.17, .85, .2, .12, .47, 0, '#2b3a44'); B(.5, .66, .3, 0, 1.2, 0, c); g.add(new THREE.IcosahedronGeometry(.19, 1), c, q.clone().multiply(mat4(0, 1.72, 0))); return B; };
  const men = new GB(), C0 = R.cats[0]; for (const [c, u, v, ry] of [['#3f9e57', 30, -1, 1], ['#3f9e57', 27, 21, 2], ['#7a4a8c', -4, 24, 0], ['#e8402a', -72, 27, 1.4], ['#2f73b5', -6, 21, 2.6], ['#f2f4f2', 62, -12.5, .4], ['#f2b632', 84, 21.5, 2], ['#2f73b5', -112, 18.5, .6]]) { const B = crew(men, c, v, -u, ry); B(.14, .6, .14, .33, 1.2, 0, c); B(.14, .6, .14, -.33, 1.2, 0, c); }
  for (const [u, v, ry] of [[-76, 20, .4], [4, 20, 1.2]]) { const q = mat4(v, E, -u, 0, ry), B = (w, h, d, a, y, e, col) => men.add(new THREE.BoxGeometry(w, h, d), col, q.clone().multiply(mat4(a, y, e))); B(1.9, .8, 3.4, 0, .75, 0, '#f2b632'); B(1.7, .5, 1.1, 0, 1.3, .6, '#f2b632'); B(1.9, .35, 3, 0, .35, 0, '#20292e'); }
  const cm = new THREE.Mesh(men.geo(), lam()); G.add(cm);
  // 合図を出す人。腕を振り下ろすと射出
  const sh = new THREE.Group(), arm = new THREE.Group(); { const g = new GB(), B = crew(g, '#f2b632', 0, 0); B(.14, .6, .14, .33, 1.2, 0, '#f2b632'); const q = new THREE.Mesh(g.geo(), lam()); q.position.y = -E; sh.add(q); const h = new GB(); h.box(.14, .72, .14, 0, .34, 0, '#f2b632'); h.box(.15, .15, .15, 0, .74, 0, '#ffffff'); arm.add(new THREE.Mesh(h.geo(), lam())); arm.position.set(-.33, 1.44, 0); sh.add(arm); sh.position.set(C0.v - 9.4, E + .05, -(C0.u + 11)); sh.rotation.y = -.35; G.add(sh); }
  const bake = (id, u, v, ry) => { const q = PLANES[id].build(), g = new GB(); q.position.set(v, E + PLANES[id].gear + .05, -u); q.rotation.y = ry; q.updateMatrixWorld(true); q.traverse(o => { if (!o.isMesh || !o.material.isMeshPhongMaterial || o.material.transparent) return; const c = o.material.color; g.add(o.geometry, () => c, o.matrixWorld); o.geometry.dispose(); }); const m = new THREE.Mesh(g.geo(), patch(new THREE.MeshPhongMaterial({ vertexColors: true, shininess: 60, specular: 0x3a3a3a, side: THREE.DoubleSide }), 'parked')); m.castShadow = true; G.add(m); return m; };
  const parked = [bake('kawasemi', -100, 27, -2.2), bake('hayabusa', -124, 24, -2.2), bake('kawasemi', 34, 30.5, -2.5)];

  // ---- 制動ワイヤー ----
  const wm = lam({ vertexColors: false, color: C('#c3cbce') }), wg = new THREE.BoxGeometry(.17, .1, 1).translate(0, 0, .5), P3 = (s, w, y = .16) => { const [u, v] = R.lane(s, w); return L(u, v, E + y); };
  const wires = R.wires.map(s => { const A = P3(s, -15.5), B = P3(s, 15.5), m = [new THREE.Mesh(wg, wm), new THREE.Mesh(wg, wm)]; G.add(...m); const o = { A, B, mid: A.clone().lerp(B, .5), tip: new V3(), k: 0, held: false, m }; o.tip.copy(o.mid); return o; }), ltp = new V3(), lookL = (m, from, to) => { m.position.copy(from); ltp.copy(to); G.localToWorld(ltp); m.lookAt(ltp); m.scale.z = Math.max(from.distanceTo(to), .01); };
  // ---- カタパルト：台車と、後ろに立つ板 ----
  const shut = new THREE.Mesh(new GB().box(.7, .35, 1.8, 0, .1, 0, '#d9dfe1').box(.3, .5, .5, 0, .35, -.5, '#e8402a').geo(), lam()); G.add(shut);
  const jbd = new THREE.Group(); { const g = new GB(); for (const q of [-1, 0, 1]) { g.box(3.9, .3, 5, q * 4, 0, -2.5, '#7c8a92'); g.box(3.3, .34, .5, q * 4, 0, -4.4, '#e8402a'); } jbd.add(new THREE.Mesh(g.geo(), lam())); jbd.position.set(C0.v, E + .05, -(C0.u - 20)); jbd.scale.y = .2; G.add(jbd); }

  // カタパルトまでの道しるべ（甲板にいる間だけ光る矢印）
  const mk = new THREE.Group(), mm = new THREE.MeshBasicMaterial({ color: C('#ffd23f'), transparent: true, depthWrite: false, side: THREE.DoubleSide }); { const q = new THREE.Shape([[-2.6, 0], [0, 2.2], [2.6, 0], [2.6, -1.3], [0, .9], [-2.6, -1.3]].map(p => new THREE.Vector2(...p))), sg = new THREE.ShapeGeometry(q); for (let i = 0; i < 4; i++) { const m = new THREE.Mesh(sg, mm.clone()); m.rotation.x = -Math.PI / 2; m.position.set(C0.v, E + .22, -(C0.u - 30 + i * 7)); m.renderOrder = 2; mk.add(m); } G.add(mk); }
  // ---- 灯り ----
  const li = [], put = (u, v, y, c, s = 1, day = .1, fl) => li.push({ x: v, y: E + y, z: -u, c, s, day, fl }), puL = (s, w, ...a) => { const [u, v] = R.lane(s, w); put(u, v, ...a); };
  for (let s = 0; s <= R.len; s += 18.5) { puL(s, -13.6, .3, '#fff0cc', .8); puL(s, 13.6, .3, '#fff0cc', .8); puL(s, 0, .2, '#ffffff', .7, .05); } for (let w = -12; w <= 12; w += 4) puL(0, w, .2, '#39ff8a', .8); for (let i = 0; i < 6; i++) { const [u, v] = R.lane(0); put(u - .4, v, -1.5 - i * 2.4, '#ff3a2a', .9, .25); }
  for (let u = 40; u <= 140; u += 20) for (const c of R.cats) put(u, c.v - 7.5, .2, '#7fb4ff', .6, 0); for (let u = -130; u <= 130; u += 26) { put(u, pl(STAR, u) - .5, .3, '#5f9dff', .7, 0); }
  li.push({ x: ix, y: E + 46.5, z: iz, c: '#ff3020', s: 1.8, day: .3, fl: 1.5 }); for (let i = -4; i <= 4; i++) { li.push({ x: ix - 6.4, y: E + 12.9, z: iz - 3.9 + i * 2.6, c: '#ffdca0', s: .7, day: 0 }); if (Math.abs(i) < 3) li.push({ x: ix - 6.3, y: E + 17.7, z: iz - 2.3 + i * 2.3, c: '#cfe6ff', s: .6, day: 0 }); }
  const lp = lightPoints(li); G.add(lp);
  // 着艦の高さを示す灯り：横一列の緑が基準、黄色い玉が上なら高すぎ、下なら低すぎ
  const [bu, bv] = R.lane(R.aim + 22, -19.5), ball = []; for (const q of [-5, -4, -3, 3, 4, 5]) ball.push({ x: bv + q * .75, y: E + 4, z: -bu, c: '#39ff8a', s: 1.1, day: .9 }); ball.push({ x: bv, y: E + 4, z: -bu, c: '#ffb020', s: 1.9, day: 1 }); const bp = lightPoints(ball, true); G.add(bp); { const g = new GB(); g.box(1.2, 5.6, .4, bv, E + 4, -bu - .5, '#20292e'); g.box(8.6, .5, .3, bv, E + 4, -bu - .5, '#20292e'); g.box(.3, 4, .3, bv - 2, E + 1.5, -bu - .6, '#5d6e78'); g.box(.3, 4, .3, bv + 2, E + 1.5, -bu - .6, '#5d6e78'); G.add(new THREE.Mesh(g.geo(), lam())); }

  // ---- 水ぎわの泡 ----
  { const p = [], q = [], n = US.length, ixs = []; for (const sg of [1, -1]) { const o = p.length / 3; US.forEach((u, i) => { const A = prof(u, sg)[4]; for (const t of [0, 1]) { p.push(A[0] + sg * t * 7, .35, A[2] - (i === n - 1 ? t * 7 : i === 0 ? -t * 7 : 0)); q.push(t); } if (i) { const a = o + i * 2; ixs.push(a - 2, a - 1, a, a - 1, a + 1, a); } }); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(q, 1)); g.setIndex(ixs);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute float aT;varying float t;varying vec3 vWP;void main(){t=aT;vec4 w=modelMatrix*vec4(position,1.);vWP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', fragmentShader: `varying float t;varying vec3 vWP;${SKY}\nvoid main(){vec2 w=vWP.xz;float n=texture2D(uN,w/23.+uT*vec2(.012,-.009)).r*.6+texture2D(uN,w/9.-uT*.018).g*.4;float a=smoothstep(.42,.66,n+(1.-t)*.28)*(1.-t)*.85;if(a<.01)discard;gl_FragColor=vec4(atmo((uAmb+uSunC*.35)*.8,vWP),a);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}` })); m.renderOrder = 1; G.add(m); }

  // ---- 蒸気 ----
  const N = 160, sp = new Float32Array(N * 3), sv = new Float32Array(N * 3), sb = new Float32Array(N * 3).fill(-99); let si = 0, fresh = false; const sg = new THREE.BufferGeometry(); for (const [n, a] of [['position', sp], ['aV', sv], ['aB', sb]]) { const q = new THREE.BufferAttribute(a, 3); q.setUsage(THREE.DynamicDrawUsage); sg.setAttribute(n, q); }
  const steam = new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: 'attribute vec3 aV,aB;uniform float uT,uPx;varying float a,s;varying vec3 vWP;void main(){float t=(uT-aB.x)/aB.y;s=aB.x;vec3 p=position+aV*(uT-aB.x)*(1.-.35*clamp(t,0.,1.));vec4 w=modelMatrix*vec4(p,1.);vWP=w.xyz;vec4 m=viewMatrix*w;gl_Position=projectionMatrix*m;a=t<0.||t>1.?0.:smoothstep(0.,.08,t)*pow(1.-t,1.4)*smoothstep(5.,26.,-m.z);gl_PointSize=a>0.?min(uPx*aB.z*(.5+2.2*sqrt(max(t,0.)))/max(-m.z,1.),uPx*.5):0.;}',
    fragmentShader: `varying float a,s;varying vec3 vWP;${SKY}\nvoid main(){vec2 q=gl_PointCoord-.5;float r=length(q)*2.;float n=texture2D(uN,q*.16+vec2(s*.37,s*.71)).r;float k=a*smoothstep(1.,.15,r+(n-.5)*1.1)*.4;if(k<.01)discard;gl_FragColor=vec4(uAmb*.95+uSunC*.34,k);\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}` })); steam.frustumCulled = false; steam.renderOrder = 7; G.add(steam);
  const puff = (u, v, y, vu, vv, vy, life, size) => { const i = si++ % N; sp.set([v, E + y, -u], i * 3); sv.set([vv, vy, -vu], i * 3); sb.set([U.uT.value, life, size], i * 3); fresh = true; };

  const wl = new V3(), iq = new THREE.Quaternion(); let sa = 0, js = 0, sb2 = 0, su = C0.u, hs = 0;
  const K = W.ship = {
    G, local, onDeck, puff, mark: false,
    // 艦橋や船体に当たったか
    hit(p, span) { const [u, v] = local(p.x, p.z), m = Math.min(span * .3, 6); return u > -61 - m && u < -19 + m && v > 25 - m && v < 36 + m && p.y < E + 20 + m * .5 && p.y > E - 2; },
    catStart: [C0.u, C0.v],
    free() { for (const o of wires) o.held = false; }, grab(i) { wires[i].held = true; }, drop(i) { wires[i].held = false; },
    // hook=ワイヤーをひっかけた点（世界座標）、cat=カタパルトの状態
    update(dt, cam, hook, cat, big, wind) {
      const far = Math.hypot(cam.x - R.cx, cam.z - R.cz); cm.visible = sh.visible = far < 1600; for (const m of parked) m.visible = far < 5000 && !(big && cat); sh.visible &&= !big; radar.rotation.y += dt * 1.1; const t = U.uT.value;
      iq.copy(G.quaternion).invert(); wires.forEach((o, i) => { if (o.held && hook) { o.tip.copy(hook).sub(G.position).applyQuaternion(iq); o.k = 1; } else if (o.k > 0) { o.k = Math.max(0, o.k - dt * .8); o.tip.lerp(o.mid, 1 - Math.exp(-dt * 4)); if (o.k === 0) o.tip.copy(o.mid); } lookL(o.m[0], o.A, o.tip); lookL(o.m[1], o.B, o.tip); for (const m of o.m) m.visible = far < 1500; });
      const k2 = cat ? cat.k : 0, run = cat && cat.ph === 1; js += ((cat && !big && (k2 > .02 || cat.up > .25 || run) ? 1 : 0) - js) * (1 - Math.exp(-dt * 3)); jbd.rotation.x = js * .9; jbd.scale.y = .2 + js * .8; jbd.visible = !big;
      if (cat) su = C0.u + (run ? cat.s : 0) + .2; else su += (C0.u - su) * (1 - Math.exp(-dt * .9)); shut.position.set(C0.v, E + .1, -su);
      const aim = run || (hs > 0) ? 1.45 : k2 > .1 ? 2.6 : .5 + Math.sin(t * 5) * .22; if (run) hs = 2.5; else hs -= dt; sa += (aim - sa) * (1 - Math.exp(-dt * 9)); arm.rotation.set(-Math.min(sa, 1.62) * (run || hs > 0 ? 1.05 : .0), 0, run || hs > 0 ? 0 : (sa - .5) * .5); sh.position.y = E + .05 - (run || hs > 0 ? .42 : 0);
      mk.visible = K.mark; if (K.mark) mk.children.forEach((m, i) => m.material.opacity = .25 + .7 * Math.max(0, Math.sin(t * 4 - i * .9))); sb2 += dt; if (cat && far < 900 && sb2 > (run ? .012 : .16)) { sb2 = 0; const w = [wind.x * R.sf[0] + wind.z * R.sf[1], wind.x * R.sr[0] + wind.z * R.sr[1]]; if (run) for (let i = 0; i < 2; i++) puff(C0.u + Math.random() * cat.s, C0.v + (Math.random() - .5) * .8, .3, -3 + w[0] * .4, (Math.random() - .5) * 3 + w[1] * .4, 1.2 + Math.random() * 1.6, 1.6 + Math.random() * 1.8, 2.4 + Math.random() * 2); else puff(C0.u + Math.random() * 60, C0.v, .15, -1.5 + w[0] * .3, (Math.random() - .5) + w[1] * .3, .5 + Math.random() * .5, 1.5 + Math.random(), 1 + k2 * 1.4); }
      if (fresh) { fresh = false; for (const n of ['position', 'aV', 'aB']) sg.attributes[n].needsUpdate = true; }
    },
    // 進入する機体から見た高さのずれ
    ball(eye) { const [s, w] = toUV(R, eye.x, eye.z), d = -R.len / 2 + R.aim - s, a = bp.geometry.attributes; const e = d > 30 ? Math.atan2(eye.y - E - .9, d) / RAD - R.glide : 0, q = clamp(e / .9, -1, 1); a.position.setY(6, E + 4 + q * 2.5); a.position.needsUpdate = true; const c = C(q < -.55 ? '#ff2a18' : '#ffb020'); a.aC.setXYZ(6, c.r, c.g, c.b); a.aC.needsUpdate = true; }
  };
  return K;
}
