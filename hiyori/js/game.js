// game.js : 飛行の計算、操作、視点、音、画面
'use strict';
{
const $ = i => document.getElementById(i), stage = $('stage'), G9 = 9.81, RHO = 1.225;
const cfg = { rw: 'shio', time: 'day', wind: 0, view: 'chase', inv: false, unit: 'km', guide: true, assist: true, snd: true, plane: 'hiyori' };
try { Object.assign(cfg, JSON.parse(localStorage.getItem('hiyori') || '{}')); } catch { }
if (cfg.ver !== 3) { cfg.unit = 'km'; cfg.ver = 3; } delete cfg.free;
if (cfg.rw !== SHIP.id && !RWYS.some(r => r.id === cfg.rw)) cfg.rw = 'shio'; if (!TIMES[cfg.time]) cfg.time = 'day'; if (!PLANES[cfg.plane]) cfg.plane = 'hiyori';
const save = () => { try { localStorage.setItem('hiyori', JSON.stringify(cfg)); } catch { } };
const rwy = () => RWYS.find(r => r.id === cfg.rw), angd = a => ((a + Math.PI) % TAU + TAU) % TAU - Math.PI;
let P = PLANES[cfg.plane], W = null, mode = 'load'; const tips = {};

// ---- 描画 ----
{ const t = document.createElement('canvas'); if (!t.getContext('webgl2') && !t.getContext('webgl')) { $('bar').hidden = true; $('loadmsg').textContent = 'このブラウザでは3D表示（WebGL）が使えないため、遊べません。別のブラウザで開いてください。'; throw new Error('WebGL unavailable'); } }
const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.autoClear = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, 2, 2, 60000), cpScene = new THREE.Scene(), cpCam = new THREE.PerspectiveCamera(58, 2, .05, 20);
let SW = 800, SH = 400, rot = false, prMax = Math.min(devicePixelRatio || 1, 2), pr = Math.min(prMax, 1.75);
function layout() {
  const w = innerWidth, h = innerHeight; rot = h > w && matchMedia('(pointer:coarse)').matches; SW = rot ? h : w; SH = rot ? w : h;
  stage.style.width = SW + 'px'; stage.style.height = SH + 'px'; stage.style.transform = rot ? `translateX(${w}px) rotate(90deg)` : 'none';
  stage.classList.toggle('rot', rot); stage.classList.toggle('tall', SW < SH * 1.05); stage.classList.toggle('narrow', SW < 620);
  renderer.setPixelRatio(pr); renderer.setSize(SW, SH, false); for (const c of [cam, cpCam]) { c.aspect = SW / SH; c.fov = SW < SH ? 70 : 51; c.updateProjectionMatrix(); } U.uPx.value = SH * pr;
}
addEventListener('resize', layout); addEventListener('orientationchange', () => setTimeout(layout, 250));
const pt = e => rot ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY];

// ---- 機体の状態 ----
const S = { p: new V3(), v: new V3(), psi: 0, th: 0, ph: 0, q: 0, pr: 0, thr: 0, pw: 0, flap: .45, gnd: true, air: 0, al: 0, V: 0, stall: 0, warn: 0, dead: '', land: null, bob: 0, bv: 0, agl: 0, rpm: 0, wr: 0, still: 0, gd: 1, sp: 0, hv: 0, hov: false, tr: false, ak: 0, aq: 0, ap: 0, ab: 0, bk: 0, bkOn: false, ps: 0, po: false, rc: 0, gh: 0, gt: 0, gi: 0, rh: 0, rt: 0, ry: 0, lw: 0, lo: false, cat: null, arr: null, lt: 0, hk: 0, hs: 0, bol: false, ax: 0, jolt: 0, cy: 0, auto: null, tx: 0, yw: 0, v0: 0, pin: false, from: '', tc: 0, onc: false, ocr: '', tt: 0 };
const IN = { x: 0, y: 0, r: 0, kx: 0, ky: 0 }, wind = new V3();
const clmax = f => P.cl0 + f * P.clf + P.cla * (P.aStall - 1.5 * f) * RAD, vs = f => Math.sqrt(2 * P.mass * G9 / (RHO * P.S * clmax(f)));
const tmax = V => P.thrust / (1 + Math.max(V, 0) / P.vT);
function setWind() { const r = rwy(), k = [0, 4.5, 8.5][cfg.wind]; wind.set(r.r[0] * k, 0, r.r[1] * k); }
const cl = (a, f, sep = 0) => { const as = P.aStall - 1.5 * f, d = a / RAD, L = P.cl0 + f * P.clf; return Math.max(L + P.cla * Math.min(d, as) * RAD, -.8) * (1 - .46 * sep); };
const cd = (c, f, st, ge, V = 0) => P.cd0 * (1 + (P.vne ? 3 * Math.pow(V / P.vne, 8) : 0)) + f * P.cdf + P.k * c * c * ge + st * .1;
// 着艦フック：付け根の高さ・前後、のばした長さ、先端が重心からどれだけ後ろか
const HOOK = { hiyori: [-.5, 2.4], umineko: [-1.6, 9], shironagasu: [-2.6, 17], kawasemi: [-.45, 4.6], hayabusa: [-.5, 5] }, HA = 50 * RAD;
const hkOf = () => { const [y, z] = HOOK[cfg.plane] || HOOK.hiyori, n = (P.gear + y + .45) / Math.sin(HA); return { y, z, n, back: z + n * Math.cos(HA) }; };
let HK = null;
const catNew = ph => { const [x, z] = SHIP.world(...W.ship.catStart), V1 = P.vr * 1.35, a = clamp(V1 * V1 / 180, 16, 60); return { ph, t: 0, k: 0, up: 0, s: 0, v: 0, a, L: Math.min(90, V1 * V1 / (2 * a)), x, z, dx: SHIP.sf[0], dz: SHIP.sf[1] }; };
function spawn(kind, r = rwy()) {
  Object.assign(S, { q: 0, pr: 0, ph: 0, stall: 0, warn: 0, dead: '', land: null, bob: 0, bv: 0, still: 0, al: 0, pt: 0, kind, hv: 0, hov: false, tr: false, ak: 0, aq: 0, ap: 0, sp: 0, gd: 1, bk: 0, ps: 0, po: false, rc: 0, gh: kind === 'final' ? -r.glide * RAD : 0, gt: 0, gi: 0, rh: 0, rt: 0, ry: 0, lw: 0, lo: false, cat: null, arr: null, lt: 0, hk: 0, hs: 0, bol: false, ax: 0, jolt: 0, auto: null, tx: 0, yw: 0, v0: 0, pin: false, from: kind === 'final' ? '' : r.id, tc: 0, onc: false, tt: 0 }); hovUI(); W.ship.free();
  if (kind === 'final') {
    const g = -r.glide * RAD; S.flap = 1; S.th = P.nt * RAD; S.al = S.th - g;
    const c = cl(S.al, 1), V = Math.sqrt(2 * P.mass * G9 * Math.cos(g) / (RHO * P.S * c)), T = .5 * RHO * V * V * P.S * cd(c, 1, 0, 1) + P.mass * G9 * Math.sin(g); S.thr = S.pw = clamp(T / tmax(V), 0, 1);
    const d = r.dist * clamp(1 + (V / 29 - 1) * .55, 1, 1.85), [x, z] = fromUV(r, -r.len / 2 + r.aim - d, 0); S.psi = r.hdg * RAD; S.p.set(x, r.elev + P.gear + d * Math.tan(r.glide * RAD), z); S.v.set(r.f[0] * V * Math.cos(g), V * Math.sin(g), r.f[1] * V * Math.cos(g));
    if (cfg.wind) { const a = Math.asin(clamp((wind.x * r.r[0] + wind.z * r.r[1]) / V, -.6, .6)); S.psi -= a; } S.gnd = false; S.air = 9;
  } else if (r.ship) { // カタパルトにつないだ状態から
    S.cat = catNew(0); S.psi = r.sh * RAD; S.p.set(S.cat.x, r.elev + .05 + P.gear, S.cat.z); S.v.set(0, 0, 0); S.thr = S.pw = 0; S.flap = .45; S.th = .3 * RAD; S.gnd = true; S.air = 0;
  } else {
    const s = r.toRev ? -1 : 1, [x, z] = fromUV(r, -s * (r.len / 2 - Math.min(40, r.len * .05)), 0); S.psi = (r.hdg + (r.toRev ? 180 : 0)) * RAD; S.p.set(x, r.elev + .05 + P.gear, z); S.v.set(0, 0, 0); S.thr = S.pw = 0; S.flap = .45; S.th = .3 * RAD; S.gnd = true; S.air = 0;
  }
  S.V = S.v.length(); camInit = true; $('card').hidden = true; $('warn').hidden = true; lever();
}
function crash(why) { if (S.dead) return; S.dead = why; aud.thump(1); navigator.vibrate?.(180); $('flash').textContent = why; $('flash').style.opacity = .92; setTimeout(() => { if (!S.dead) return; spawn('final'); $('flash').style.opacity = 0; }, 1500); }

// 滑走路へ降りていく最後の数百メートルで入る。入っている間は操縦桿を横に倒しても、傾けずに向きだけ変える
const ex = (x, p) => Math.sign(x) * Math.pow(Math.abs(x), p);
function landW(V) {
  const vh = Math.hypot(S.v.x, S.v.z); if (!cfg.assist || S.hv > .05 || vh < 8) return 0; const h0 = 30 + .3 * V;
  for (const r of RWYS) {
    const al = (S.v.x * r.f[0] + S.v.z * r.f[1]) / vh, [u0, v0] = toUV(r, S.p.x, S.p.z), uu = u0 * Math.sign(al), bf = Math.max(-uu - r.len / 2, 0), h = S.p.y - P.gear - r.elev;
    if (bf > 2600 || uu > r.len / 2 + 60 || h < -15 || Math.abs(v0) > r.wid / 2 + 50 + bf * .14) continue; if (!S.lo && !bf && S.v.y > -1.5) return 0;  // 離陸した直後は入れない
    return sst(.82, .92, Math.abs(al)) * (1 - sst(h0, h0 * 1.9, h)) * (1 - sst(1.8, 2.3, V / vs(1))) * (1 - sst(60, 90, Math.abs(angd(S.ph)) / RAD)) * (1 - (S.thr > .75 ? sst(0, 1.5, S.v.y) : sst(2, 4.5, S.v.y)));
  }
  return 0;
}
// ---- 地上：着陸したあと、自分で向きを変えて走り、そのまま次の離陸へ ----
// 出力35%までは走る速さの指定（最大およそ50km/h、甲板では30km/h）。それより上げると、ふつうの滑走
const taxi = () => S.cat || S.arr || S.hov || S.hv > .02 ? null : S.bk > .5 ? 0 : S.auto ? S.tx : S.thr < .35 ? (S.thr < .03 ? 0 : 1.5 + (S.thr - .03) / .32 * (S.g?.ship ? 6.5 : 12)) : null;
const pvt = () => (P.span > 50 ? 26 : P.span > 20 ? 32 : 46) * RAD;
function autoYaw(gs) {
  const s = S.auto.q[0]; if (!s) { S.auto = null; S.tx = 0; return 0; } const w = pvt();
  if (s.psi !== undefined) { S.tx = 0; const e = angd(s.psi - S.psi); if (Math.abs(e) < .006 && gs < .3) { S.psi = s.psi; S.yw = 0; S.auto.q.shift(); return 0; } return gs > 1.5 ? 0 : clamp(e * 2.6, -w, w); }
  const dx = s.x - S.p.x, dz = s.z - S.p.z, d = Math.hypot(dx, dz), e = angd(Math.atan2(dx, -dz) - S.psi), b = Math.abs(e); if (d < .8 || (d < 5 && b > 1.3)) { S.auto.q.shift(); return 0; }
  S.tx = b > .35 && gs < 3 ? 0 : Math.min(s.v, Math.sqrt(3.6 * d) + .5) * (b > .2 ? .5 : 1); return clamp(e * 2.4, -w, w);
}
// 止まった場所から次に飛ぶための動き。必要なければ null
function nextMove() {
  if (!S.gnd || S.cat || S.arr || S.hov) return null;
  if (S.g?.ship) { const [u, v] = W.ship.local(S.p.x, S.p.z), q = [], at = (u, v, s) => { const [x, z] = SHIP.world(u, v); return { x, z, v: s }; }, [cu, cv] = W.ship.catStart; if (!(u < cu - 8 && u > cu - 45 && Math.abs(v - cv) < 2)) q.push(at(cu - 20, cv, 13)); q.push({ psi: SHIP.sh * RAD }, at(cu, cv, 6.5)); return { t: 'カタパルトへ', q }; }
  const r = W.runwayAt(S.p.x, S.p.z, 3); if (!r) return null; const h = r.hdg * RAD, s = Math.cos(S.psi - h) >= 0 ? 1 : -1, [u] = toUV(r, S.p.x, S.p.z), fw = r.len / 2 - u * s, bw = r.len / 2 + u * s, n = P.need[0], ok = d => !(r.toRev && d > 0), face = d => ({ psi: h + (d > 0 ? 0 : Math.PI) });
  if (ok(s) && fw >= n) return null; if (ok(-s) && bw >= n) return { t: '向きを変える', q: [face(-s)] };
  const e = r.toRev ? 1 : fw < bw ? s : -s, ue = e * (r.len / 2 - Math.min(14, r.len * .03)); if (Math.abs(u - ue) < 12) return e === s ? { t: '向きを変える', q: [face(-e)] } : null; const [x, z] = fromUV(r, ue, 0); return { t: '滑走路の端へ', q: [{ x, z, v: 22 }, face(-e)] };
}
const f = new V3(), u = new V3(), r = new V3(), a = new V3(), F = new V3(), l = new V3();
function step(dt) {
  if (S.dead) return; const m = P.mass;
  const sx = Math.sign(IN.x) * Math.pow(Math.abs(IN.x), 1.45), sy = Math.sign(IN.y) * Math.pow(Math.abs(IN.y), 1.35), LQ = P.lagq || 5.5, LP = P.lagp || 7, CA = P.ca || [5.5, 40, 60], FL = P.fl || [9, .55, .2, 3.2], V1 = vs(1);
  S.pw += ((S.hv > .02 ? lerp(S.thr, .82, S.hv) : S.thr) - S.pw) * (1 - Math.exp(-dt * P.spool));
  const sP = Math.sin(S.psi), cP = Math.cos(S.psi), sT = Math.sin(S.th), cT = Math.cos(S.th), sF = Math.sin(S.ph), cF = Math.cos(S.ph);
  f.set(sP * cT, sT, -cP * cT); u.set(-sP * sT, cT, cP * sT); r.set(cP, 0, sP); const ux = u.clone(); u.multiplyScalar(cF).addScaledVector(r, sF); r.multiplyScalar(cF).addScaledVector(ux, -sF);
  S.v0 = S.v.x * sP - S.v.z * cP; const ox = S.p.x, oz = S.p.z; if (S.auto && (!S.gnd || S.thr > .05 || Math.abs(IN.x) > .35 || Math.abs(IN.r) > .35)) S.auto = null;
  const g = W.ground(S.p.x, S.p.z); S.g = g; S.agl = S.p.y - P.gear - g.h; const wk = S.gnd ? .35 : clamp(.5 + S.agl / 120, .5, 1); a.copy(S.v).addScaledVector(wind, -wk);
  const V = a.length(); S.V = V; const q = .5 * RHO * V * V * P.S; S.al = V > 3 ? Math.atan2(-a.dot(u), a.dot(f)) : 0; const be = V > 3 ? Math.asin(clamp(a.dot(r) / V, -1, 1)) : 0;
  // フラップ・脚・スポイラーは自動
  S.pt = S.thr > .44 ? S.pt + dt : 0; const ft = S.gnd ? (V > 12 && S.thr < .3 ? 1 : .45) : S.hv > .3 ? 1 : V > P.vf ? 0 : S.pt === 0 ? 1 : S.pt < 2 ? S.flap : V > P.vf * .76 && S.air > 7 ? 0 : .45; S.flap += clamp(ft - S.flap, -dt * .11, dt * .25);
  if (P.retract) { const dn = S.gnd || S.agl < 12 || S.hv > .3 || (S.agl < 520 && V < P.vf * 1.02 && !(S.v.y > 1.5 && S.thr > .5)); S.gd = clamp(S.gd + (dn ? dt : -dt) * .36, 0, 1); }
  S.sp = clamp(S.sp + (P.spoil && S.gnd && S.thr < .05 && V > 12 ? dt * 2.5 : -dt), 0, 1);
  // ホバー（対応機だけ）：1=浮いて止まる、tr=前進飛行への移り変わり
  const ht = S.hov ? 1 : S.tr ? 1 - sst(V1 * 1.05, V1 * 1.45, V) : 0; if (S.tr && (V > V1 * 1.45 || S.gnd)) S.tr = false; S.hv = clamp(S.hv + clamp(ht - S.hv, -dt * .5, dt * .55), 0, 1);
  // ブレーキ＝空気抵抗を増やす。戦闘機は押しながら強く引くと、迎え角の制限が外れる（コブラ）
  S.bk = clamp(S.bk + (S.bkOn ? 5 : -4) * dt, 0, 1); const was = S.po, can = S.bkOn && P.acro && !S.gnd && S.hv < .05 && S.agl > 12; S.po = can && (S.po || IN.y > .55); if (was && !S.po) S.rc = 3;
  const as = P.aStall - 1.5 * S.flap, ad = S.al / RAD, psm = S.po || S.rc > 0; if (S.rc > 0 && ((S.rc -= dt) <= 0 || Math.abs(ad) < 13)) { S.rc = 0; S.gh = Math.atan2(S.v.y, Math.hypot(S.v.x, S.v.z)); } S.ps = clamp(S.ps + (psm ? 6 : -4) * dt, 0, 1);
  const ge = 1 - .42 * Math.exp(-Math.max(S.agl, 0) / (P.span * .41)), on = 1 - S.hv; S.stall = S.gnd || S.hv > .3 || S.ps > .2 ? 0 : clamp(S.stall + (ad > as ? 2.6 : ad < as - 4.5 ? -2.2 : 0) * dt, 0, 1); S.warn = S.gnd || S.agl < .6 || S.hv > .3 || S.ps > .2 ? 0 : sst(as - 3.6, as - .6, ad);
  const pw = sst(as + 3, as + 18, Math.abs(ad)), c = lerp(cl(S.al, S.flap, S.stall) * (1 + .05 * Math.exp(-Math.max(S.agl, 0) / 4)) * (1 - .62 * S.sp) * (1 - (P.spoil ? .18 : 0) * S.bk), .95 * Math.sin(2 * S.al), pw);
  const D = Math.min(q * (lerp(cd(c, S.flap, S.stall, ge, V), .06 + 1.75 * Math.sin(S.al) ** 2, pw) + S.bk * (P.cdb || .08)), m * 52);
  F.copy(f).multiplyScalar(S.pw * tmax(V)); if (V > 1) { l.copy(r).cross(a).normalize(); F.addScaledVector(l, q * c).addScaledVector(a, -D / V).addScaledVector(r, -be * q * 1.1); }
  F.y -= m * G9; F.multiplyScalar(1 / m); let af = 0;
  if (S.hv > 0) { // 前後は操縦桿、上下は左レバー（まん中で停止）
    const vf = S.v.x * sP - S.v.z * cP, vl = S.v.x * cP + S.v.z * sP; af = clamp(((S.hov ? -sy * (sy < 0 ? 34 : 11) : P.vf + 25) - vf) * .7, -7, 7); const al = clamp(-vl * 1.1, -9, 9), vy = clamp(((S.hov ? climb() : 3) - S.v.y) * 1.7, -5, 6);
    F.x = lerp(F.x, sP * af + cP * al, S.hv); F.z = lerp(F.z, -cP * af + sP * al, S.hv); F.y = lerp(F.y, S.gnd && vy < .5 ? -1 : vy, S.hv);
  }
  S.v.addScaledVector(F, dt);

  const auth = clamp(Math.pow(V / P.vr, 2), 0, 1.25); S.ak = P.acro && !S.gnd && S.hv < .05 ? sst(P.acro[0], P.acro[1], V) : 0;
  if (S.hv > .5 && !S.gnd) {
    S.q += (clamp((2.5 - af * 1.15 - S.th / RAD) * 2, -14, 14) - S.q) * (1 - Math.exp(-dt * 5)); S.th += S.q * RAD * dt; S.pr += (clamp((sx * 13 - S.ph / RAD) * 2.4, -40, 40) - S.pr) * (1 - Math.exp(-dt * 6)); S.ph += S.pr * RAD * dt; S.psi += ((sx + ex(IN.r, 1.3)) * 62 / (1 + V / 45) * RAD) * dt; S.air += dt;
  } else if (!S.gnd) {
    const rw = W.runwayAt(S.p.x, S.p.z, 12), low = rw && S.agl < 3.5, flare = cfg.assist && rw && S.agl < FL[0] && S.thr < .65 && S.v.y < -.5 && sy > -.15, trk = angd(Math.atan2(S.v.x, -S.v.z) - S.psi); S.air += dt; { const w = landW(V); S.lo = w > (S.lo ? .3 : .5); S.lw = clamp(S.lw + (S.lo ? 1.8 : -2) * dt, 0, 1); if (S.lw > .5 && S.air > 5 && !landTip) { landTip = true; if ((cfg.tL = (cfg.tL || 0) + 1) < 4) { save(); say('ここからは、横に倒しても傾かない', 3); } } if (S.lw < .05) landTip = false; }
    if (psm) { S.ak = 0; post(dt, ad, be, (q * c / m - G9 * u.y) / Math.max(V, 15)); }
    else { S.ak = 0; manual(dt, V, q, c, low ? trk * 2.2 / 3 : be, sy, 1, true, flare ? (rw.ship ? -(2.3 + Math.max(S.agl, 0) * .9) : -(FL[1] + S.agl * FL[2])) : null); }
    // 傾けない方向転換：左スティックの横（いつでも）と、着陸前の操縦桿の横。機首と進む向きを一緒に回す
    S.ry += ((psm ? 0 : Math.min(10, .65 * G9 / Math.max(V, 15) / RAD) * Math.min(auth * 1.3, 1) * clamp(ex(IN.r, 1.25) * Math.cos(S.ph) + S.lw * ex(IN.x, 1.25), -1, 1)) - S.ry) * (1 - Math.exp(-dt * LP * .8));
    // 曲がりやすさ：傾けた分だけ、進む向きも機首も実機より多く回す
    if (!psm && V > 12) { const cb = Math.cos(S.ph), d = ((P.tb - 1) * G9 * Math.tan(clamp(S.ph, -1.15, 1.15)) / Math.max(V, 20) * clamp(cb * 3, 0, 1) + (cb > 0 ? IN.x * P.yr * RAD * Math.min(auth, 1) * (1 - S.lw) : 0)) * clamp(Math.cos(S.th) * 1.6, 0, 1) * (low ? .3 : 1) * dt + S.ry * RAD * clamp(Math.cos(S.th) * 1.6, 0, 1) * dt, cd = Math.cos(d), sd = Math.sin(d), vx = S.v.x; S.v.x = vx * cd - S.v.z * sd; S.v.z = vx * sd + S.v.z * cd; S.psi += d; }
  } else {
    const t = S.lt > 0 ? 5 : S.arr ? -1.6 : sy > 0 && !S.hov ? (3 + sy * (P.retract ? 8 : 10)) * sst(.5, .95, V / P.vr) : .3; S.q += (clamp((t - S.th / RAD) * LQ * .47, -Math.min(7, P.pitch), P.pitch) - S.q) * (1 - Math.exp(-dt * LQ)); S.th += S.q * RAD * dt; S.ph *= Math.exp(-dt * 7); S.pr = 0;
    const gs = Math.hypot(S.v.x, S.v.z); S.ry *= Math.exp(-dt * 8); const sw = clamp(IN.x + IN.r, -1, 1), tx = taxi();
    if (gs < 12) { S.lo = false; S.lw = 0; }
    // 止まっているときは、その場で向きを変えられる。離すと滑走路の向きにそろう
    let w = S.auto ? autoYaw(gs) : ex(sw, 1.16) * Math.max(gs / (6 + gs * gs * .26), tx !== null ? pvt() * (1 - sst(.8, 4.5, gs)) : 0);
    if (!S.auto && !sw && tx !== null && gs < 2.5 && g.t === 'rw') { const h = (g.ship ? SHIP.sh : g.r.hdg) * RAD, e = angd(h - S.psi), e2 = angd(h + Math.PI - S.psi), q = Math.abs(e) < Math.abs(e2) ? e : e2; if (Math.abs(q) < 9 * RAD) w = clamp(q * 2, -.2, .2); }
    S.yw += (w - S.yw) * (1 - Math.exp(-dt * (gs > 8 ? 30 : 7))); S.psi += S.yw * dt; if (gs > 6) S.psi += angd(Math.atan2(S.v.x, -S.v.z) - S.psi) * Math.min(2.5 * Math.abs(S.ck || 0), 2.5) * dt; S.ck = (S.ck || 0) * Math.exp(-dt);
  }
  S.p.addScaledVector(S.v, dt);
  // 甲板のふちと艦橋：ゆっくり走っている間は、手前で止まる
  if (S.gnd && g.ship && !S.cat && !S.arr && Math.abs(S.v0) < 9 && S.thr < .35) { const K = W.ship; if ((K.onDeck(ox, oz, -2.4) && !K.onDeck(S.p.x, S.p.z, -2.4)) || !K.onDeck(S.p.x, S.p.z, -.6) || K.hit(S.p, P.span)) { S.p.x = ox; S.p.z = oz; S.v.x = S.v.z = 0; S.v0 = 0; } }

  // 接地
  const g2 = W.ground(S.p.x, S.p.z), y0 = g2.h + P.gear; S.agl = S.p.y - y0;
  if (S.p.y <= y0) {
    if (g2.t === 'sea') return crash('着水しました'); if (g2.ship && y0 - S.p.y > 1.2) return crash('船体に当たりました');
    const e = 6, gx = g2.t === 'rw' ? 0 : (W.terrain(S.p.x + e, S.p.z) - W.terrain(S.p.x - e, S.p.z)) / (2 * e), gz = g2.t === 'rw' ? 0 : (W.terrain(S.p.x, S.p.z + e) - W.terrain(S.p.x, S.p.z - e)) / (2 * e), vn = S.v.y - S.v.x * gx - S.v.z * gz, sink = -vn, vg = Math.hypot(S.v.x, S.v.z);
    if (sink > P.sinkOk + (g2.ship ? 1.5 : 0) || Math.abs(S.ph) > 32 * RAD || S.th < -9 * RAD) return crash('接地が強すぎました'); if (Math.hypot(gx, gz) > .3 && vg > 6) return crash('斜面に当たりました');
    S.p.y = y0;
    if (!S.gnd) {
      if (S.air > 2.5) touch(sink, vg); if (S.air > .25) { aud.chirp(clamp(vg / 30, 0, 1), sink); S.bv -= sink * .5; if (sink > 1.3) navigator.vibrate?.(sink * 18); S.ck = 1; }
    }
    if (sink > 1.7 && !S.gnd && !S.arr) { S.v.y = sink * .2; S.p.y = y0 + .002; S.air = Math.max(S.air * 0, .3); } else { S.v.y = S.v.x * gx + S.v.z * gz; S.gnd = true; S.air = 0; }
    if (S.gnd) {
      const rw = g2.t === 'rw', N = Math.max(0, m * G9 - q * c * Math.cos(S.ph)), sP2 = Math.sin(S.psi), cP2 = Math.cos(S.psi); let vf = S.v.x * sP2 - S.v.z * cP2, vl = S.v.x * cP2 + S.v.z * sP2; vl *= Math.exp(-dt * (rw ? 6 : 4));
      const tx = taxi(), br = S.thr < .03 || S.hov || S.bk > .5 || tx !== null ? sst(0, .5, N / (m * G9)) * (rw ? P.brake : P.brake * .8) * (S.thr < .03 || S.hov || S.bk > .5 ? 1 : .6) : 0, fr = ((rw ? .022 : .075) * N / m + br) * dt;
      if (tx !== null && S.v0 > -.5 && S.v0 <= tx + .02) vf = Math.min(tx, Math.max(S.v0, 0) + (S.auto ? 4 : 2.6) * dt); else vf = Math.abs(vf) <= fr ? 0 : vf - Math.sign(vf) * fr;
      S.v.x = sP2 * vf + cP2 * vl; S.v.z = -cP2 * vf + sP2 * vl; S.wr = vf / .2; if (!rw) S.bv += (Math.random() - .5) * vg * dt * 1.3; else S.bv += (Math.random() - .5) * vg * dt * .1;
      if (S.land && !S.land.done) { if (S.thr > (S.hov ? .62 : .5)) S.land.done = true; else if (vg < Math.max(.6, (taxi() ?? 0) + .4)) { S.still += dt; if (S.still > .5) { S.land.done = true; S.land.roll = Math.hypot(S.p.x - S.land.x, S.p.z - S.land.z); card(); } } else S.still = 0; }
    }
  } else if (S.p.y > y0 + .03) { if (S.gnd) S.air = 0; S.gnd = false; }
  ship(dt); if (S.dead) return;
  S.bv += (-S.bob * 190 - S.bv * 13) * dt; S.bob = clamp(S.bob + S.bv * dt, -.16, .1);
  if (Math.hypot(S.p.x, S.p.z) > 60000) spawn('final'); if (S.p.y > (P.ceil || 4500)) S.v.y = Math.min(S.v.y, 0);
}
// ---- 空母：カタパルトと制動ワイヤー ----
function ship(dt) {
  S.lt = Math.max(0, S.lt - dt); S.jolt *= Math.exp(-dt * 5); let ax = 0; const K = W.ship, E0 = SHIP.elev + .05;
  if (S.cat) {
    const c = S.cat; if (S.hov || S.hv > .02) { S.cat = null; sayT = Math.min(sayT, .01); return; }
    if (c.ph < 0) { // 台車の位置まで、なめらかに寄せる
      c.t = Math.min(1, c.t + dt / c.T); const e = 1 - (1 - c.t) ** 2; S.p.set(lerp(c.fx, c.x, e), E0 + P.gear, lerp(c.fz, c.z, e)); S.v.set(0, 0, 0); S.psi = SHIP.sh * RAD + c.dp * (1 - sst(0, 1, c.t)); S.gnd = true; S.air = 0; S.wr = (1 - c.t) * 8; S.ph = S.q = S.pr = 0; S.th = .3 * RAD;
      if (c.t >= 1) { c.ph = 0; c.t = 0; S.land = null; S.from = SHIP.id; aud.bump(); S.jolt = .4; say('出力を全開にすると、射出', 1e4); } return;
    }
    c.up = S.pw;
    if (c.ph === 0) { c.t = S.thr > .9 && S.pw > .7 ? c.t + dt : Math.max(0, c.t - dt * 2); c.k = sst(0, .5, c.t); S.th = (.3 - 1.1 * c.k) * RAD; if (c.t > .95) { c.ph = 1; S.jolt = 1; sayT = Math.min(sayT, .05); aud.cat(c.L / c.a); navigator.vibrate?.(60); } }
    else { c.v += c.a * dt; c.s += c.v * dt; ax = c.a; S.th = lerp(-.8, 4.5, sst(.45, 1, c.s / c.L)) * RAD; }
    S.p.set(c.x + c.dx * c.s, E0 + P.gear, c.z + c.dz * c.s); S.v.set(c.dx * c.v, 0, c.dz * c.v); S.psi = SHIP.sh * RAD; S.ph = S.q = S.pr = 0; S.gnd = true; S.air = 0; S.agl = 0; S.wr = c.v / .2;
    if (c.ph === 1 && c.s >= c.L) { S.cat = null; S.lt = 3.5; S.gh = 6 * RAD; S.gt = 0; S.gi = 0; S.jolt = 1; aud.bump(); navigator.vibrate?.(90); }
  } else if (Math.hypot(S.p.x - SHIP.cx, S.p.z - SHIP.cz) < 3600) {
    if (S.lt > 0 && !S.gnd && IN.y === 0 && S.gt <= 0) S.gh = 6 * RAD;
    if (K.hit(S.p, P.span)) return crash('艦橋に当たりました');
    if (S.gnd && !S.arr && !S.hov && S.hv < .02 && S.lt <= 0 && Math.abs(S.v0) < 7 && S.g?.ship) { const [u, v] = K.local(S.p.x, S.p.z), [cu, cv] = K.catStart, dp = angd(S.psi - SHIP.sh * RAD), d = Math.hypot(u - cu, v - cv); if (Math.abs(v - cv) < 3.5 && u > cu - 7 && u < cu + 9 && Math.abs(dp) < .6) { S.cat = Object.assign(catNew(-1), { fx: S.p.x, fz: S.p.z, dp, T: clamp(2 * d / Math.max(Math.abs(S.v0), 1.5), .8, 3.5) }); S.auto = null; S.thr = Math.min(S.thr, .3); $('card').hidden = true; return; } }
    // フックは近づくと自動で下りる
    const dn = S.hv < .05 && !S.hov && S.lt <= 0 && S.gd > .8 && S.V < P.vf * 1.2 && (!S.gnd || S.arr || S.hk > .5); S.hk = clamp(S.hk + (dn ? 1.4 : -1) * dt, 0, 1);
    const sp = Math.sin(S.psi), cp = Math.cos(S.psi), [u, v] = toUV(SHIP, S.p.x - sp * HK.back, S.p.z + cp * HK.back), s = u + SHIP.len / 2, tip = S.p.y - P.gear - E0 - HK.back * Math.sin(S.th) - .45, vf = S.v.x * SHIP.f[0] + S.v.z * SHIP.f[1];
    if (!S.arr && S.hk > .6 && vf > 12 && tip < .35 && tip > -2.5 && Math.abs(v) < 15) for (let i = 0; i < 4; i++) if (S.hs < SHIP.wires[i] && s >= SHIP.wires[i]) {
      const V = Math.hypot(S.v.x, S.v.z), D = clamp(V * V / 52, 30, 92); S.arr = { i, t: 0, v: V, a: V * V / (2 * D), dx: S.v.x / V, dz: S.v.z / V, end: 0, sy: Math.max(-S.v.y, 0) }; S.wire = i + 1; K.grab(i); S.thr = 0; held.zl = null; homeL(); lever(); S.jolt = 1.4; aud.wire(); navigator.vibrate?.([120, 30, 60]); say(`${i + 1}番ワイヤーにかかった`, 2.4); break;
    }
    if (!S.arr && !S.bol && S.hk > .6 && vf > 20 && S.hs < 106 && s >= 106 && s < 130 && S.p.y - P.gear - E0 < 4 && Math.abs(v) < 20) { S.bol = true; say('ワイヤーに届かず。そのまま飛び立つ', 3); if (cfg.assist) { S.thr = 1; held.zl = null; homeL(); lever(); S.lt = 3.5; S.gh = 5 * RAD; } } if (s < 0) S.bol = false;
    S.hs = s;
    if (S.arr) { const A = S.arr; A.t += dt;
      if (A.v > 0) { const k = sst(0, .14, A.t); A.v = Math.max(0, A.v - A.a * k * dt); ax = -A.a * k; const m = Math.min(1.5 * dt, 1); A.dx = lerp(A.dx, SHIP.f[0], m); A.dz = lerp(A.dz, SHIP.f[1], m); } else A.end += dt;
      const w = A.v > 0 ? A.v : -1.1 * Math.sin(Math.PI * clamp(A.end / 1.1, 0, 1)); S.v.x = A.dx * w; S.v.z = A.dz * w; S.psi += angd(Math.atan2(A.dx, -A.dz) - S.psi) * Math.min(4 * dt, 1); S.ph *= Math.exp(-dt * 8); S.wr = w / .2;
      if (!S.gnd) S.v.y = Math.max(S.v.y - 16 * dt, -4.5); if (A.end > 1.3) { K.drop(A.i); S.arr = null; S.hk = .5; }
    }
  } else S.hk = Math.max(0, S.hk - dt);
  S.ax += (ax - S.ax) * (1 - Math.exp(-dt * (ax ? 9 : 4)));
}
// 左レバー→上下の速さ（ホバー中）。地面が近いほど降りる速さを抑える
const climb = () => { const t = (S.thr - .5) / .5; return Math.abs(t) < .1 ? 0 : t > 0 ? (t - .1) / .9 * 10 : Math.max((t + .1) / .9 * 9, -(1 + Math.max(S.agl, 0) * .22)); };
// 機体を軸にして回す飛び方。fr=true がフリー（離すと、傾きも進む向きもそのまま）、false は戦闘機のおまかせ
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), ea = new THREE.Euler(0, 0, 0, 'YXZ');
const spin = (q, y, p) => { ea.set(S.th, -S.psi, -S.ph); qa.setFromEuler(ea); ea.set(q, -y, -p); qa.multiply(qb.setFromEuler(ea)); ea.setFromQuaternion(qa, 'YXZ'); S.th = ea.x; S.psi = -ea.y; S.ph = -ea.z; };
function manual(dt, V, q, c, be, sy, w, fr, sink) {
  const ac = !!P.acro, W0 = P.mass * G9, hv = Math.hypot(S.v.x, S.v.z), ga = Math.atan2(S.v.y, hv), cb = Math.cos(S.ph), ix = IN.x, x = Math.abs(ix), as = P.aStall - 1.5 * S.flap, ad = S.al / RAD, LQ = ac ? 9 : P.lagq || 5.5, LP = ac ? 9 : P.lagp || 7, rr = ac ? P.rr : P.roll * 1.25;
  const clean = P.cl0 + S.flap * P.clf, an = n => clamp((n * W0 / Math.max(q, 1) - clean) / P.cla / RAD, -9, P.aStall * 1.08);
  // 指を離したときに保つ進路
  S.gt = Math.abs(sy) > .01 ? .22 : S.gt - dt; if (S.gt > 0 || Math.abs(cb) < .17) { S.gh = ga; S.gi = 0; } S.rt = x > .02 || Math.abs(sy) > .05 ? .2 : S.rt - dt; if (S.rt > 0) S.rh = S.ph; const kg = Math.min(2, LQ * .22); if (fr && S.gt <= 0 && S.agl > 60 && Math.abs(S.gh) < 1.2 * RAD) S.gh = 0; if (fr) S.gi = clamp(S.gi + (S.gh - ga) * dt * kg * kg * .25, -.1, .1); let gr = fr ? (S.gh - ga) * kg + S.gi : -ga * .9; if (sink !== null && sink > S.v.y) gr = (Math.asin(clamp(sink / Math.max(V, 15), -1, 1)) - ga) * Math.min(2.4, LQ * .36);
  const n0 = Math.abs(cb) > .17 && (fr || cb > 0) ? clamp((Math.cos(ga) + V * clamp(gr, -.22, .22) / G9) / cb, -1.5, P.gmax) : fr ? 0 : .3; let a0 = an(n0); if (a0 > as - 5) { a0 = as - 5; S.gh += (ga - S.gh) * Math.min(dt, 1); }
  const aM = Math.min(an(P.gmax), P.aStall * lerp(1.08, .84, sst(1.4, 1.9, V / vs(0)))), at = sy >= 0 ? lerp(a0, Math.max(aM, a0), sy) : lerp(a0, Math.min(an(ac ? -5 : -1.4), a0), -sy);
  let qt = clamp((at - ad) * LQ * .44, ac ? -70 : -P.pitch * 1.7, ac ? 70 : P.pitch * 1.7) + clamp((q * c / P.mass - G9 * Math.cos(S.th) * cb) / Math.max(V, 15) / RAD, -40, 40); if (S.stall > .02) qt = lerp(qt, -22 - Math.max(ad - as, 0) * .8, Math.min(S.stall * 1.5, 1)); if (ad < -28) qt = 45;
  let pt;
  if (fr) { pt = Math.sign(ix) * Math.pow(x, 1.35) * rr * clamp(Math.pow(V / P.vr, 2) * 1.1, .2, 1); if (S.rt <= 0 && Math.abs(S.th) < 60 * RAD) pt = angd((Math.abs(angd(S.rh)) < 6 * RAD ? 0 : S.rh) - S.ph) / RAD * 2; }
  if (fr && S.lw > 0) { pt = lerp(pt, clamp(-angd(S.ph) / RAD * 3, -rr, rr), S.lw); if (S.lw > .3) S.rh = S.ph; }
  if (!fr) { const st = Math.max(sst(35, 55, Math.abs(S.th) / RAD), sst(95, 120, Math.abs(angd(S.ph)) / RAD)) * sst(.08, .35, Math.abs(sy)); pt = clamp((Math.sign(ix) * 80 * Math.pow(Math.min(x / .9, 1), .85) - angd(S.ph) / RAD) * 3.6, -200, 200) * clamp(Math.cos(S.th) * 2, .1, 1); pt = lerp(pt, ix * rr * .8, st); }  // 引いている間は勝手に水平へ戻さない
  S.aq += (qt - S.aq) * (1 - Math.exp(-dt * LQ)); S.ap += (pt + S.stall * Math.sin(U.uT.value * 5) * 18 - S.ap) * (1 - Math.exp(-dt * LP)); const k = w * dt * RAD; spin(S.aq * k, be / RAD * 3 * k, S.ap * k); S.q = S.aq; S.pr = S.ap;
}
// 迎え角の制限を外した飛び方：機首の向きを、進む向きと関係なく回す
function post(dt, ad, be, om) {
  const e = 1 - Math.exp(-dt * 8), ix = IN.x, hi = S.po, sa = Math.abs(Math.sin(ad * RAD)), qt = hi ? IN.y * 118 : clamp(-(ad - 5) * 3.4, -135, 135) + clamp(om / RAD, -30, 30);
  S.aq += (qt - S.aq) * e; S.ap += ((hi ? ix * 150 * Math.cos(ad * RAD) : 0) - S.ap) * e; const y = hi ? ix * 85 * sa : be / RAD * 3; spin(S.aq * dt * RAD, y * dt * RAD, S.ap * dt * RAD);
}
// 離陸後や着陸をやめたとき：近くて、向いている先にある滑走路を選ぶ。名前を押して選んだら、着陸するまでそのまま
const usable = r => { const s = fit(r); return P.vtol || !(s && s !== '離陸には短い'); };
function target(hold) {
  if (S.pin || S.gnd || S.air < 8 || S.agl < 60 || S.dead || hold || S.air < S.tt) return; const vh = Math.hypot(S.v.x, S.v.z), cost = r => { const dx = r.x - S.p.x, dz = r.z - S.p.z, d = Math.hypot(dx, dz), c = vh > 8 && d > 1 ? (dx * S.v.x + dz * S.v.z) / d / vh : 0; return (d + 600) * (1 + 1.1 * (1 - c)) * (r.id === S.from && S.air < 90 ? 1.8 : 1) * (usable(r) ? 1 : 6); };
  let b = null, bc = 1e12; for (const r of RWYS) { const c = cost(r); if (c < bc) { bc = c; b = r; } } if (b && b.id !== cfg.rw && bc < cost(rwy()) * .72) { cfg.rw = b.id; S.tt = S.air + 8; if ((cfg.tN = (cfg.tN || 0) + 1) < 3) say('矢印は、向いている先の滑走路', 4); save(); }
}
const feel = s => s < .75 ? 'ふわりと接地' : s < 1.5 ? 'なめらかに接地' : s < 2.6 ? 'しっかり接地' : 'どすんと接地';
function touch(sink, vg) { if (S.arr) sink = Math.min(sink, S.arr.sy); const ln = W.runwayAt(S.p.x, S.p.z, 1), rw = ln || (W.ground(S.p.x, S.p.z).ship ? SHIP : undefined); S.land = { sink, rw, vt: S.hv > .5, x: S.p.x, z: S.p.z, off: ln ? toUV(ln, S.p.x, S.p.z)[1] : null, vg }; S.still = 0; S.auto = null; S.pin = false; if (rw) S.from = rw.id; S.wire = S.arr ? S.arr.i + 1 : 0; if (!S.arr) say(feel(sink), 2.2); }

// ---- 音：エンジン・風・接地音・失速警報だけ ----
const aud = (() => {
  let c, o1, o2, eg, ef, ng, wg, wf, rg, hg, out, nb, jg, jf, w1, w2, wh, bg; const A = {};
  A.start = () => { if (c) { c.state !== 'running' && c.resume?.(); return; } const X = window.AudioContext || window.webkitAudioContext; if (!X) return; try { c = new X(); } catch { return; }
    out = c.createGain(); out.gain.value = cfg.snd ? .8 : 0; const cm = c.createDynamicsCompressor(); out.connect(cm); cm.connect(c.destination);
    nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = nb.getChannelData(0); let b = 0; for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = (b + .04 * w) / 1.04; d[i] = w * .35 + b * 4; }
    const G = (v, to) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; }, fl = (t, fq, q, to) => { const x = c.createBiquadFilter(); x.type = t; x.frequency.value = fq; x.Q.value = q; x.connect(to); return x; }, ns = to => { const s = c.createBufferSource(); s.buffer = nb; s.loop = true; s.connect(to); s.start(0, Math.random()); return s; };
    eg = G(0, out); ef = fl('lowpass', 500, .8, eg); o1 = c.createOscillator(); o1.type = 'sawtooth'; o2 = c.createOscillator(); o2.type = 'square'; o1.connect(G(.55, ef)); o2.connect(G(.4, ef)); o1.start(); o2.start(); ng = G(.3, ef); ns(ng);
    wg = G(0, out); wf = fl('bandpass', 500, .5, wg); ns(wf); rg = G(0, out); ns(fl('lowpass', 170, 1, rg));
    jg = G(0, out); jf = fl('lowpass', 500, .4, jg); ns(jf); wh = G(0, out); w1 = c.createOscillator(); w2 = c.createOscillator(); w1.type = w2.type = 'triangle'; w1.connect(wh); w2.connect(G(.5, wh)); w1.start(); w2.start(); bg = G(0, out); ns(fl('lowpass', 240, 2, bg));
    hg = G(0, out); const hf = fl('bandpass', 1150, 1.2, hg), h1 = c.createOscillator(), h2 = c.createOscillator(); h1.type = h2.type = 'sawtooth'; h1.frequency.value = 392; h2.frequency.value = 397; h1.connect(hf); h2.connect(hf); h1.start(); h2.start(); };
  const set = (p, v, t = .06) => p.setTargetAtTime(v, c.currentTime, t);
  A.update = on => { if (!c) return; const k = on && !S.dead ? 1 : 0, cp = cfg.view === 'pit'; const hz = 21 + S.pw * 52 + Math.min(S.V, 70) * .2; set(o1.frequency, hz * 2); set(o2.frequency, hz); set(ef.frequency, 260 + S.pw * 1500 * (cp ? .6 : 1)); const jt = P.snd !== 'prop', fi = P.snd === 'fighter', jv = k * (cp ? .55 : 1); set(eg.gain, jt ? 0 : k * (.13 + S.pw * .24)); set(jf.frequency, (fi ? 420 : 300) + S.pw * (fi ? 2600 : 1500) * (cp ? .5 : 1)); set(jg.gain, jt ? jv * (.1 + S.pw * S.pw * (fi ? .5 : .36)) : 0); const wr = (P.span > 50 ? 420 : fi ? 900 : 620) * (1 + S.pw * 1.5); set(w1.frequency, wr); set(w2.frequency, wr * 1.503); set(wh.gain, jt ? jv * (.012 + .022 * S.pw) : 0); set(bg.gain, jt ? jv * (S.ab * .9 + S.hv * .35) : 0); set(wf.frequency, 260 + Math.min(S.V * 14, 1800)); set(wg.gain, k * clamp(S.V * S.V / (P.snd === 'prop' ? 3600 : 30000), 0, 1) * .34 * (S.gnd ? .6 : 1)); set(rg.gain, k * (S.gnd ? clamp(Math.hypot(S.v.x, S.v.z) / 30, 0, 1) * (S.g && S.g.t !== 'rw' ? 1.5 : .75) : 0), .03);
    set(hg.gain, k * (S.warn > .12 ? .3 + .35 * S.warn : 0), .015); };
  const burst = (fq, q, v, t, ty = 'bandpass') => { if (!c) return; const s = c.createBufferSource(), x = c.createBiquadFilter(), g = c.createGain(), n = c.currentTime; s.buffer = nb; x.type = ty; x.frequency.setValueAtTime(fq, n); x.frequency.exponentialRampToValueAtTime(fq * .55, n + t); x.Q.value = q; g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.001, n + t); s.connect(x); x.connect(g); g.connect(out); s.start(n, Math.random()); s.stop(n + t); };
  A.chirp = (k, s) => { burst(1500, 7, .5 + k * .9, .2); setTimeout(() => burst(1750, 8, .3 + k * .5, .15), 70); burst(130, .8, clamp(.4 + s * .5, .4, 2.2), .28, 'lowpass'); };
  A.wire = () => { burst(190, .8, 2.2, .35, 'lowpass'); burst(2300, 9, .5, .22); burst(1500, 5, .55, .9); }; A.bump = () => { burst(140, .8, 2, .3, 'lowpass'); burst(1700, 6, .35, .14); }; A.cat = t => { burst(170, .8, 1.5, .25, 'lowpass'); burst(900, .6, .6, t + .5); };
  A.thump = () => burst(150, .7, 2.4, .6, 'lowpass'); A.mute = () => { if (c) set(out.gain, cfg.snd ? .8 : 0); }; A.pause = p => c && (p ? c.suspend() : c.resume()); return A;
})();

// ---- 操縦席 ----
const pit = makePit({ S, IN, cfg, units: () => units(), vs: f => vs(f), scene: cpScene, cam: cpCam });

// ---- 視点 ----
let hookM = null; const hkP = new V3(); let camInit = true, cP = 0, cT = 0, orb = 0, plane, lightsP; const cD = new V3(0, 0, -1), cU = new V3(0, 1, 0), tv = new V3(); const look = new V3(), q0 = new THREE.Quaternion(), eul = new THREE.Euler(0, 0, 0, 'YXZ');
const dirV = (p, t) => new V3(Math.sin(p) * Math.cos(t), Math.sin(t), -Math.cos(p) * Math.cos(t));
function camera(dt) {
  const k = t => camInit ? 1 : 1 - Math.exp(-dt * t);
  if (mode === 'menu') { cam.fov = SW < SH ? 70 : 51; orb += dt * .035; const a = Math.atan2(U.uSun.value.x, -U.uSun.value.z) + 1.0 + Math.sin(orb) * .6, wide = SW > SH * 1.05, mw = wide ? $('menu').offsetWidth : 0, z = P.cam[0] / 13.5, d = (wide ? clamp(17 * 290 / Math.max(SW - mw, 60), 15, 36) : 21) * z * (P.retract ? 1.2 : 1); cam.position.set(S.p.x + Math.sin(a) * d, S.p.y + (1.1 + Math.sin(orb * .7) * .5) * Math.sqrt(z), S.p.z - Math.cos(a) * d); const g = W.ground(cam.position.x, cam.position.z).h; cam.position.y = Math.max(cam.position.y, g + 1.3); cam.up.set(0, 1, 0); cam.lookAt(S.p.x, S.p.y + 1.6 * Math.sqrt(z), S.p.z); cam.near = 1.5; if (wide) cam.setViewOffset(SW, SH, -mw / 2, 0, SW, SH); else cam.setViewOffset(SW, SH, 0, SH * .3, SW, SH); camInit = true; cam.updateProjectionMatrix(); return; }
  if (cam.view) cam.clearViewOffset();
  if (cfg.view === 'pit') { cam.quaternion.copy(plane.quaternion); cam.position.set(...P.eye).applyQuaternion(cam.quaternion).add(plane.position); cam.rotateX((-4 + clamp(S.ax * .05, -1.4, 1.6)) * RAD); cam.near = clamp(S.agl * .15, .9, 9); camInit = true; }
  else { // 宙返りしても追えるカメラ
    const V = S.v.length(), z = P.cam[0] / 13.5, steep = Math.max(sst(45, 78, Math.abs(S.th) / RAD), sst(72, 110, Math.abs(angd(S.ph)) / RAD)), ak = S.ps > .05 ? 0 : !S.gnd && S.hv < .05 ? lerp(P.acro ? sst(P.acro[0], P.acro[1], V) * .7 : .22, 1, steep) : S.ak; f.set(0, 0, -1).applyQuaternion(plane.quaternion); u.set(0, 1, 0).applyQuaternion(plane.quaternion); tv.copy(f).multiplyScalar((ak > 0 ? .5 : .3) * (1 - S.ps * .94)); if (S.hv > .3) tv.set(f.x, -.1 * S.hv, f.z).normalize(); else if (V > 8) tv.addScaledVector(S.v, .7 * sst(8, 40, V) / V); if (tv.length() < .05) tv.copy(f); tv.normalize();
    cD.lerp(tv, k(lerp(z > 2 ? 2.6 : 3.6, 5.5, ak))).normalize(); tv.set(0, 1, 0).multiplyScalar(1 - .86 * ak).addScaledVector(u, (.32 + ak) * (1 - S.ps)); cU.lerp(tv.normalize(), k(lerp(3, 5, ak))).normalize(); if (camInit) { cD.copy(f); cU.set(0, 1, 0); }
    S.cy += ((S.cat || S.arr ? 1 : 0) - S.cy) * k(S.cat ? 1.6 : 3);
    const bk = P.cam[0] + clamp(V / 250, 0, 1) * 5 + S.ab * 1.5 + (clamp(S.ax * .2, -1.5, 7) + S.cy * 3) * Math.sqrt(z), up = P.cam[1] * (1 + S.hv * .75) + S.cy * 2.4 * Math.sqrt(z); cam.position.copy(plane.position).addScaledVector(cD, -bk).addScaledVector(cU, up); const g = W.ground(cam.position.x, cam.position.z).h; cam.position.y = Math.max(cam.position.y, g + 1.6);
    look.copy(plane.position).addScaledVector(cD, 46 * z * (1 - S.hv * .86) * (1 - .74 * S.cy)).addScaledVector(cU, 2.2 * z * (1 - S.hv) * (1 - .6 * S.cy)); cam.up.copy(cU); cam.lookAt(look); cam.near = clamp(S.agl * .1, 1.6, 6 * Math.sqrt(z)); cP = S.psi; cT = S.th; camInit = false; }
  if (S.jolt > .01) { const j = S.jolt * (cfg.view === 'pit' ? .05 : .22); cam.position.x += (Math.random() - .5) * j; cam.position.y += (Math.random() - .5) * j; cam.position.z += (Math.random() - .5) * j; }
  const fv = SW < SH ? 70 : 51; cam.fov = fv + (cfg.view === 'pit' ? 0 : clamp(S.ax * .28, -3, 9));
  cam.updateProjectionMatrix();
}
function pose(dt) {
  eul.set(S.th, -S.psi, -S.ph); plane.quaternion.setFromEuler(eul); plane.position.copy(S.p); plane.position.y += S.bob; const p = plane.userData, e = 1 - Math.exp(-dt * 12);
  for (const [o, x, kx = 0, ky = 0, kf = 0, ks = 0, kh = 0, kb = 0] of p.surf) o.rotation[x] += ((x === 'y' ? clamp(IN.x + IN.r * 1.6, -1.6, 1.6) : IN.x) * kx + IN.y * ky + S.flap * kf + Math.max(S.sp, S.bk * .7) * ks + S.hv * kh + S.bk * kb - o.rotation[x]) * e;
  if (p.legs) for (const [o, rx, rz] of p.legs) { const q = 1 - sst(0, 1, S.gd); o.rotation.x = rx * q; o.rotation.z = rz * q; o.visible = S.gd > .03; }
  if (hookM) { const h = (S.p.y - W.ground(S.p.x, S.p.z).h + HK.y) / HK.n, an = S.arr ? 18 * RAD : Math.min(HA, h < 1 ? Math.asin(Math.max(h, 0)) : HA); hookM.visible = S.hk > .02 && mode === 'fly'; hookM.rotation.x += (lerp(.03, an, S.hk) - hookM.rotation.x) * e; }
  for (const w of p.wheels) w.children[0].rotation.x -= S.wr * dt * (P.retract ? .35 : 1); if (!S.gnd) S.wr *= Math.exp(-dt * .6); if (p.steer) p.steer.rotation.y = S.gnd ? -clamp(IN.x + IN.r, -1, 1) * .4 : 0;
  S.ab += ((P.snd === 'fighter' && mode === 'fly' ? sst(.86, .98, S.pw) * (1 - S.hv) : 0) - S.ab) * (1 - Math.exp(-dt * 5)); if (p.flames) for (const o of p.flames) { const q = Math.max(S.ab, S.hv * .3); o.visible = q > .01; o.material.uniforms.o.value = q * 1.5; o.material.uniforms.t.value += dt; o.scale.set(1, 1, .5 + q * .6); }
  const rp = mode === 'menu' ? 0 : .22 + S.pw * .78; S.rpm += (rp - S.rpm) * (1 - Math.exp(-dt * 2)); if (p.fans) for (const o of p.fans) o.rotation.z += Math.min(S.rpm * 60, 17) * dt; if (p.lift) p.lift.rotation.y += S.hv * 18 * dt; if (p.prop) { p.prop.rotation.z += Math.min(S.rpm * 110, 19) * dt; p.prop.visible = S.rpm < .85; } const o = sst(.1, .5, S.rpm);
  const lg = .35 + .65 * clamp(W.hemi.color.g + W.sun.color.g * .25, 0, 1); for (const d of [p.disc, pit.disc]) if (d) { d.material.uniforms.o.value = o; d.material.uniforms.a.value += dt * (7 + S.rpm * 5); d.material.uniforms.l.value.setScalar(lg * lg); }
}

// ---- 画面の数字 ----
const eye = new V3(), units = () => ({ ...(cfg.unit === 'kt' ? { kt: 1, sk: 1.94384, sn: 'ノット' } : { kt: 0, sk: 3.6, sn: 'km/h' }), ...(cfg.unit === 'km' ? { ft: 0, ak: 1, an: 'm', vk: 1, vn: 'm/秒' } : { ft: 1, ak: 3.28084, an: 'フィート', vk: 196.85, vn: 'ft/分' }) });
let sayT = 0; const say = (t, s = 3) => { $('msg').textContent = t; $('msg').style.opacity = 1; sayT = s; };
let hT = 0, cue = false; const vt = new V3();
function hud(dt) {
  if (sayT > 0 && (sayT -= dt) <= 0) $('msg').style.opacity = 0;
  vt.copy(S.v).normalize(); const vis = !S.gnd && S.V > 15 && !S.dead; if (vis) { vt.multiplyScalar(600).add(S.p).project(cam); } $('fpv').style.visibility = vis && vt.z < 1 ? 'visible' : 'hidden'; if (vis) $('fpv').style.transform = `translate(${((vt.x * .5 + .5) * SW).toFixed(1)}px,${((-vt.y * .5 + .5) * SH).toFixed(1)}px)`;
  const wn = S.warn > .12 && !S.dead; if ($('warn').hidden === wn) { $('warn').hidden = !wn; stage.classList.toggle('shake', wn); if (wn) navigator.vibrate?.([60, 40, 60]); } $('edge').style.opacity = wn ? .35 + .65 * S.warn : 0; if (wn) { const s = S.stall > .1 ? '操縦桿を前へ倒して機首を下げる' : '機首をゆるめて、出力を上げる'; if ($('warnt').textContent !== s) { $('warnt').textContent = s; $('warn').firstChild.textContent = S.stall > .1 ? '失速' : '失速注意'; } }
  if (!tipR && !S.gnd && S.kind === 'takeoff' && S.air > 7 && S.agl > 40 && !S.hov) { tipR = 1; if ((cfg.tR = (cfg.tR || 0) + 1) < 3) { save(); say('左を横に倒すと、傾けずに向きだけ変わる', 4); } }
  if (S.gnd && !cue && !S.hov && !S.cat && S.lt <= 0 && S.thr > .5 && S.V > P.vr && (!S.land || S.land.done)) { cue = true; say('手前に引いて、離陸', 2.4); } if (S.gnd && S.V < 10) cue = false;
  if ((hT += dt) < .09) return; hT = 0; const un = units(), T = (i, v) => { const e = $(i); if (e.textContent !== v) e.textContent = v; };
  T('iS', String(Math.round(S.V * un.sk))); T('iA', String(Math.max(0, Math.round((S.p.y - P.gear) * un.ak)))); const vv = S.v.y * un.vk; T('iV', (vv > 0 ? '+' : '') + (un.ft ? Math.round(vv / 10) * 10 : (Math.abs(vv) < .05 ? 0 : vv).toFixed(1))); T('uS', un.sn); T('uA', un.an); T('uV', un.vn);
  const s1 = vs(S.flap), sb = $('sb'); sb.firstChild.style.width = clamp(S.V / (vs(1) * 2.75) * 100, 0, 100) + '%'; sb.className = S.gnd || S.hv > .3 ? '' : S.V < s1 * 1.09 ? 'w' : S.V < s1 * 1.5 && S.flap > .6 ? 'g' : '';
  const r = rwy(), dk = r.ship && Math.hypot(S.p.x - r.x, S.p.z - r.z) < 1600, hg = dk ? S.p.y - P.gear - r.elev : S.agl, low = !S.gnd && hg < 45 && hg > -.5 && S.air > 3 && S.lt <= 0 && !S.arr, gt = gndUI(); $('agl').style.opacity = low || gt ? 1 : 0; if (gt) T('agl', gt); if (low) T('agl', (dk ? '甲板まで ' : '地上まで ') + (un.ft ? Math.round(Math.max(hg, 0) * 3.28) + ' ft' : Math.round(Math.max(hg, 0)) + ' m'));
  const [x, z] = fromUV(r, -r.len / 2 + r.aim, 0), dx = x - S.p.x, dz = z - S.p.z, d = Math.hypot(dx, dz), [uu, vv2] = toUV(r, S.p.x, S.p.z);
  // 進入コースに乗るまでは横の回り込み口、乗ったら滑走路へまっすぐ入る線を指す
  const bf = -uu - r.len / 2, av = Math.abs(vv2), k2 = clamp(1 + (P.vr / 29 - 1) * .55, 1, 1.85), De = r.dist * k2 * .95; S.onc = !S.gnd && S.ocr === r.id && S.onc ? bf > 120 && av < 400 + bf * 1.6 : !S.gnd && bf > 350 && (av < 120 + bf * .32 || (bf > De * .6 && av < bf * 1.2)); S.ocr = r.id;
  const sd = vv2 < 0 ? -1 : 1, [tx1, tz1] = S.gnd || S.onc ? fromUV(r, -r.len / 2 - (S.onc ? Math.max(bf - 700 * k2 - av * .8, -r.aim) : -r.aim), 0) : fromUV(r, -r.len / 2 - De, sd * 650 * k2), ax = tx1 - S.p.x, az = tz1 - S.p.z, ed = Math.hypot(ax, az), rel = angd(Math.atan2(ax, -az) - S.psi);
  $('arr').style.transform = `rotate(${(rel / RAD).toFixed(0)}deg)`; T('navt', `${r.name}  ${(d / 1000).toFixed(1)}km`);
  const ap = !S.gnd && uu < -r.len / 2 - 20 && d < 7000 && Math.abs(vv2) < 1300 && Math.cos(S.psi - r.hdg * RAD) > .5; $('pp').style.display = ap || !(S.gnd || S.onc) ? 'flex' : 'none'; $('pp').classList.toggle('t', !ap); target(S.onc || Math.cos(rel) > .6); if (!ap && !S.gnd && !S.onc) T('ppt', `回り込む所まで ${(ed / 1000).toFixed(1)}km`);
  if (ap) { const e = Math.atan2(S.p.y - P.gear - r.elev, d) / RAD; let w = 0; for (let i = 0; i < 4; i++) { const wh = e > r.glide + (i - 1.5) * .36 * r.glide / 3; w += wh; $('pp').children[3 - i].className = wh ? '' : 'r'; } T('ppt', ['低すぎ', '少し低い', 'ちょうどいい', '少し高い', '高すぎ'][w]); }
  for (const g of guides) g.visible = cfg.guide && g.userData === r && !S.gnd && (uu < -r.len / 2 - 50 || Math.abs(vv2) > 250) && mode === 'fly';
  if (S.hv > .3 || S.hov) lever(); if (cfg.view === 'pit') pit.draw();
}
function card() {
  const L = S.land, mv = nextMove(); $('cT').textContent = L.rw?.ship && S.wire ? `${S.wire}番ワイヤーで着艦` : L.rw?.ship ? `空母に${feel(L.sink)}` : L.rw ? `${L.rw.name}に${feel(L.sink)}` : '滑走路の外に着陸';
  $('c1').textContent = [`降下率 ${L.sink.toFixed(1)} m/秒`, L.off !== null && `中心線から ${Math.abs(L.off).toFixed(1)} m`, L.vt ? '垂直着陸' : L.rw && !L.rw.ship && `滑走 ${Math.round(L.roll)} m`].filter(Boolean).join('　');
  $('c2').textContent = S.hov ? '左を上げれば、そのまま浮かぶ' : L.rw?.ship ? '自分で走っても、ボタンでも、カタパルトへ戻れる' : mv ? '横に倒すと、その場で向きが変わる' : '出力を上げれば、そのまま離陸'; $('card').hidden = false; $('msg').style.opacity = 0; sayT = 0; S.tc = 7; if (L.rw) { cfg.rw = L.rw.id; save(); }
}
// 地上の案内：滑走路の残りと、次に飛ぶためのボタン
function gndUI() {
  const gs = Math.hypot(S.v.x, S.v.z), on = S.gnd && !S.dead && S.land?.done && !S.cat && !S.arr && !S.hov && S.thr < .35 && gs < 24, mv = on && !S.auto ? nextMove() : null, b = $('bAct'); b.hidden = !(on && (mv || S.auto)); if (!b.hidden) { const t = S.auto ? '自分で動かす' : mv.t; if (b.textContent !== t) b.textContent = t; b.classList.toggle('on', !S.auto); }
  if (!$('card').hidden && ((S.tc -= .09) <= 0 || !S.gnd || S.thr > .35 || S.auto || S.cat)) $('card').hidden = true; W.ship.mark = on && !!S.g?.ship;
  const r = on && $('card').hidden && !S.g?.ship && W.runwayAt(S.p.x, S.p.z, 3); if (!r) return ''; const s = Math.cos(S.psi - r.hdg * RAD) >= 0 ? 1 : -1, un = units(), m = Math.max(0, r.len / 2 - toUV(r, S.p.x, S.p.z)[0] * s); return `滑走路の残り ${un.ft ? Math.round(m * 3.28) + ' ft' : Math.round(m) + ' m'}`;
}

// ---- 左右のスティック ----
const held = {}; let sc = null;
function lever() { const h = $('lever').clientHeight || 180; $('knobL').style.bottom = 6 + S.thr * (h - 60) + 'px'; $('fill').style.height = S.thr * (h - 60) + 'px'; if (S.hov) { const v = climb(); $('knobL').textContent = Math.abs(v) < .05 ? '停止' : (v > 0 ? '▲' : '▼') + Math.abs(v).toFixed(0 + (Math.abs(v) < 3)); } else $('knobL').textContent = Math.round(S.thr * 100); }
function hovUI() { $('bHov').hidden = !P.vtol; $('bHov').textContent = S.hov ? '前進' : 'ホバー'; $('bHov').classList.toggle('on', S.hov); $('capL').textContent = S.hov ? '上下' : '出力'; stage.classList.toggle('hov', S.hov); }
function hover() { if (!P.vtol || S.dead) return; S.hov = !S.hov; if (S.hov) { S.thr = .5; S.tr = false; if (tipH++ < 2) say('左で上下、右で前後と向き。離すと止まる', 4.5); } else { S.thr = .9; S.tr = !S.gnd; } held.zl = null; homeL(); hovUI(); lever(); }
let tipH = 0, tipB = 0, tipR = 0, landTip = false, brk = () => { };
function rudDraw() { const k = $('knobL'); k.style.transform = IN.r ? `translateX(${(IN.r * 17).toFixed(1)}px)` : ''; k.classList.toggle('l', IN.r < 0); k.classList.toggle('r', IN.r > 0); }
function stickDraw() { const R = $('stick').clientWidth / 2 - 30; $('knobR').style.transform = `translate(${IN.x * R}px,${(cfg.inv ? -1 : 1) * IN.y * R}px)`; }
function home() { $('stick').style.transform = ''; IN.x = IN.y = 0; stickDraw(); }
function homeL() { IN.r = 0; rudDraw(); }
for (const id of ['zl', 'zr']) {
  const e = $(id); e.addEventListener('pointerdown', v => { if (held[id] || mode !== 'fly') return; v.preventDefault(); aud.start(); try { e.setPointerCapture(v.pointerId); } catch { } const [x, y] = pt(v); held[id] = { i: v.pointerId, x, y, t: S.thr, px: x, py: y };
    if (id === 'zr') { const R = $('stick').clientWidth / 2, st = getComputedStyle(stage), cx = SW - 28 - R - parseFloat(getComputedStyle($('stick')).right) + 28, cy = SH - R - parseFloat(getComputedStyle($('stick')).bottom), nx = clamp(x, SW * .55, SW - R * .7), ny = clamp(y, SH * .3, SH - R * .75); held[id].x = nx; held[id].y = ny; $('stick').style.transform = `translate(${nx - cx}px,${ny - cy}px)`; drag(id, x, y); } });
  const drag = (i, x, y) => { const h = held[i]; if (i === 'zl') { const mx = Math.abs(x - h.px), my = Math.abs(y - h.py), D0 = 11;
      // 横の基準は、上下に動かしている間だけ指についてくる（出力の操作で向きが変わらないように）
      if (!IN.r) h.x += clamp(x - h.x, -my * .6, my * .6);
      const dx = x - h.x, lim = dx < 0 ? clamp(h.x - D0 - 16, 24, 44) : 44; IN.r = Math.abs(dx) < D0 ? 0 : clamp((dx - Math.sign(dx) * D0) / lim, -1, 1);
      // 向きを変えている間は、少しの上下ぶれで出力を動かさない
      h.t = clamp(h.t + (h.py - y) / Math.max(($('lever').clientHeight - 60) * .95, 60) * (IN.r && mx >= my ? .15 : IN.r ? .6 : 1), 0, 1); h.px = x; h.py = y; const t = h.t; S.thr = t < .03 ? 0 : t > .97 ? 1 : t; lever(); rudDraw(); } else { const R = $('stick').clientWidth / 2 - 14; let a = (x - h.x) / R, b = (y - h.y) / R; const m = Math.hypot(a, b); if (m > 1) { a /= m; b /= m; } const dz = q => Math.abs(q) < .05 ? 0 : (q - Math.sign(q) * .05) / .95; IN.x = dz(a); IN.y = dz(b) * (cfg.inv ? -1 : 1); stickDraw(); } };
  e.addEventListener('pointermove', v => { if (held[id]?.i === v.pointerId) { v.preventDefault(); drag(id, ...pt(v)); } });
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(n, v => { if (held[id]?.i === v.pointerId) { held[id] = null; id === 'zr' ? home() : homeL(); } });
}
addEventListener('touchmove', e => { if (!e.target.closest?.('#menu')) e.preventDefault(); }, { passive: false }); addEventListener('contextmenu', e => e.preventDefault());
const keys = {}; addEventListener('keydown', e => { const k = e.key.toLowerCase(); if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k) && mode === 'fly') e.preventDefault(); if (e.repeat) return; keys[k] = 1; if (mode === 'fly') { aud.start(); if (k === 'v') view(); if (k === 'r') go('final'); if (k === 't') go('takeoff'); if (k === 'h') hover(); if (k === 'b' || k === ' ') brk(true); } if (k === 'escape') mode === 'fly' ? menu() : mode === 'menu' && !$('bBack').hidden && back(); }); addEventListener('keyup', e => { const k = e.key.toLowerCase(); keys[k] = 0; if (k === 'b' || k === ' ') brk(false); });
function keyb(dt) { const x = (keys.arrowright || 0) - (keys.arrowleft || 0), y = ((keys.arrowdown || 0) - (keys.arrowup || 0)) * (cfg.inv ? -1 : 1), t = (keys.w || 0) - (keys.s || 0), ya = (keys.d || 0) - (keys.a || 0); if (!held.zl && (ya || IN.r)) { IN.r += (ya * .85 - IN.r) * (1 - Math.exp(-dt * 7)); if (!ya && Math.abs(IN.r) < .01) IN.r = 0; rudDraw(); } if (t) { S.thr = clamp(S.thr + t * dt * .6, 0, 1); lever(); } if (!held.zr && (x || y || IN.x || IN.y)) { const k = 1 - Math.exp(-dt * 6); IN.x += (x * .85 - IN.x) * k; IN.y += (y * .75 - IN.y) * k; if (!x && Math.abs(IN.x) < .01) IN.x = 0; if (!y && Math.abs(IN.y) < .01) IN.y = 0; stickDraw(); } }

// ---- 機体 ----
function setPlane(id) {
  if (plane) { scene.remove(plane); plane.traverse(o => { o.geometry?.dispose(); for (const m of o.material ? [o.material].flat() : []) if (m !== LPM) { m.map?.dispose(); m.dispose(); } }); }
  cfg.plane = id; P = PLANES[id]; plane = P.build(); scene.add(plane); lightsP = lightPoints(plane.userData.lights); plane.add(lightsP); W.shadow(P.span); HK = hkOf(); { const k = Math.sqrt(P.span / 11), g = new GB(); g.box(.1 * k, .1 * k, HK.n, 0, 0, HK.n / 2, '#20272b'); g.box(.24 * k, .16 * k, .4 * k, 0, 0, HK.n - .1, '#e8402a'); hookM = new THREE.Group(); hookM.add(new THREE.Mesh(g.geo(), lam())); hookM.position.set(0, HK.y, HK.z); hookM.visible = false; plane.add(hookM); SHIP.aim = AIM[id] || 78; } pit.kind(P, id); S.ab = 0; camInit = true; hovUI();
}
const AIM = { hiyori: 86, umineko: 97, shironagasu: 110, kawasemi: 95, hayabusa: 100 };  // 空母で3番ワイヤーあたりに降りる目安
// この機体で使える長さか
const fit = r => { if (r.ship) return P.span > 20 ? '本来は大きすぎる' : ''; const t = P.need[0] <= r.len - Math.min(40, r.len * .05), l = r.aim + P.need[1] <= r.len; return t && l ? '' : P.vtol ? 'ホバーなら使える' : l ? '離陸には短い' : t ? '着陸には短い' : 'この機体には短い'; };
// ---- メニュー ----
function menuDraw() {
  $('rws').innerHTML = RWYS.map(r => `<button class="rw" id="rw-${r.id}" aria-pressed="${r.id === cfg.rw}"><span class="sign">${r.no}</span><span>${r.name}${fit(r) ? `<small>${fit(r)}</small>` : ''}</span><span class="lv" role="img" aria-label="難しさ${r.lv}">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= r.lv ? 'on' : ''}" style="height:${5 + i * 3}px"></i>`).join('')}</span></button>`).join(''); const r = rwy(); $('note').textContent = r.note;
  $('bPlane').textContent = '機体：' + P.name; $('pls').innerHTML = Object.entries(PLANES).map(([k, p]) => `<button class="rw pl" id="pl-${k}" aria-pressed="${k === cfg.plane}"><span>${p.name}</span><span>${p.kind}</span></button>`).join(''); $('pn').textContent = P.note; $('pf').innerHTML = [['最高速度', cfg.unit === 'kt' ? P.fact[0] + ' kt' : Math.round(P.fact[0] * .1852) * 10 + ' km/h'], ['翼の幅', P.fact[1]], ['離陸の滑走', '約' + P.need[0] + ' m']].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  Object.keys(PLANES).forEach(k => $('pl-' + k).onclick = () => { if (k === cfg.plane) return; setPlane(k); save(); spawn('takeoff'); menuDraw(); $('bBack').hidden = true; });
  const seg = (id, o, cur, fn) => { $(id).innerHTML = o.map(([v, t]) => `<button id="${id}-${v}" aria-pressed="${v === cur}">${t}</button>`).join(''); o.forEach(([v]) => $(`${id}-${v}`).onclick = () => { fn(v); save(); menuDraw(); }); };
  RWYS.forEach(r => $('rw-' + r.id).onclick = () => { cfg.rw = r.id; save(); menuDraw(); setWind(); spawn('takeoff'); $('bBack').hidden = true; });
  seg('sTime', Object.entries(TIMES).map(([k, t]) => [k, t.n]), cfg.time, v => { cfg.time = v; W.setTime(v); }); seg('sWind', [[0, 'なし'], [1, '弱い'], [2, '強い']], cfg.wind, v => { cfg.wind = v; setWind(); });
  $('set').innerHTML = [['inv', '操縦桿', [[false, '手前で上昇'], [true, '奥で上昇']]], ['unit', '単位'], ['guide', '進入の道しるべ', [[true, 'あり'], [false, 'なし']]], ['assist', '着陸の補助', [[true, 'あり'], [false, 'なし']]], ['snd', '音', [[true, 'あり'], [false, 'なし']]]].map(([k, n]) => `<div class="row" style="grid-template-columns:8em minmax(0,1fr)"><span>${n}</span><div class="seg" id="s-${k}"></div></div>`).join('');
  seg('s-inv', [[false, '手前で上昇'], [true, '奥で上昇']], cfg.inv, v => cfg.inv = v); seg('s-unit', [['km', 'km/h・m'], ['kf', 'km/h・ft'], ['kt', 'kt・ft']], cfg.unit, v => cfg.unit = v); for (const k of ['guide', 'assist', 'snd']) seg('s-' + k, [[true, 'あり'], [false, 'なし']], cfg[k], v => { cfg[k] = v; aud.mute(); });
}
function menu() { mode = 'menu'; brk(false); if (S.hov) { S.thr = .5; } $('menu').hidden = false; $('hud').hidden = true; $('card').hidden = true; $('bBack').hidden = false; tab(''); menuDraw(); aud.pause(true); }
const tab = t => { $('menu').dataset.t = t; $('opt').hidden = $('rws').hidden = t !== ''; $('set').hidden = t !== 'set'; $('hang').hidden = t !== 'hang'; $('bPlane').hidden = t !== ''; $('bSet').textContent = t ? 'もどる' : '設定'; };
function back() { mode = 'fly'; $('menu').hidden = true; $('hud').hidden = false; camInit = true; aud.start(); aud.pause(false); home(); homeL(); lever(); last = 0; }
function go(kind) { setWind(); spawn(kind); back(); cue = false; $('flash').style.opacity = 0; const nt = (tips[cfg.plane] = (tips[cfg.plane] || 0) + 1) < 3; if (rwy().ship) { if (kind !== 'final') say('出力を全開にすると、射出', 1e4); else if (nt) say('機首を起こさず、そのまま甲板へ', 4); else sayT = .01; } else if (S.cat === null && sayT > 99) sayT = .01; if (!rwy().ship && nt) say(kind === 'final' ? 'そのまま真っすぐ。高さは出力、ずれたら操縦桿を横へ' : '左の出力を上げて、滑走をはじめる', 4); }
const view = () => { cfg.view = cfg.view === 'pit' ? 'chase' : 'pit'; save(); vbtn(); camInit = true; }, vbtn = () => { $('bView').textContent = cfg.view === 'pit' ? '外から' : '操縦席'; $('ins').style.visibility = cfg.view === 'pit' && SW > SH ? 'hidden' : 'visible'; };
$('goTo').onclick = $('bTo').onclick = () => go('takeoff'); $('goLd').onclick = $('bLd').onclick = () => go('final'); $('bAct').onclick = () => { if (S.auto) { S.auto = null; return; } const mv = nextMove(); if (mv) { S.thr = 0; held.zl = null; homeL(); lever(); S.auto = mv; } }; $('bHov').onclick = hover;
{ const e = $('bBrk'), on = v => { S.bkOn = v; e.classList.toggle('on', v); if (v && P.acro && !S.gnd && (tipB = tipB + 1) < 4) say('押したまま手前いっぱいに引くと、コブラ', 3); }; let id = null; e.addEventListener('pointerdown', v => { v.preventDefault(); aud.start(); id = v.pointerId; try { e.setPointerCapture(id); } catch { } on(true); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) e.addEventListener(n, v => { if (v.pointerId === id) { id = null; on(false); } }); brk = on; } $('bView').onclick = view; $('bMenu').onclick = menu; $('bBack').onclick = back; $('bSet').onclick = () => tab($('menu').dataset.t ? '' : 'set'); $('bPlane').onclick = () => tab('hang');
$('nav').onclick = () => { const i = RWYS.indexOf(rwy()); cfg.rw = RWYS[(i + 1) % RWYS.length].id; S.pin = true; save(); menuDraw(); };
document.addEventListener('visibilitychange', () => { aud.pause(document.hidden || mode !== 'fly'); last = 0; });

// ---- 進入の道しるべ（降下の道に沿った点） ----
const guides = []; function makeGuides() { const M = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: 'uniform float uPx;varying float o;void main(){vec4 m=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;float d=-m.z;gl_PointSize=clamp(uPx*3.4/d,2.6,uPx*.024);o=smoothstep(25.,110.,d)*(1.-smoothstep(3800.,6000.,d));}', fragmentShader: 'varying float o;void main(){float r=length(gl_PointCoord-.5)*2.;float a=smoothstep(1.,.75,r);vec3 c=mix(vec3(.93,.28,.16),vec3(1.),smoothstep(.62,.5,r));gl_FragColor=vec4(c,a*o*.9);}' });
  for (const r of RWYS) { const p = []; for (let d = 300; d <= 5200; d += 200) { const [x, z] = fromUV(r, -r.len / 2 + r.aim - d, 0), y = r.elev + 1 + d * Math.tan(r.glide * RAD); if (d > r.aim + 120) for (const k of [-1, 1]) p.push(x + r.r[0] * k * (r.wid * .5 + 9), y, z + r.r[1] * k * (r.wid * .5 + 9)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const m = new THREE.Points(g, M); m.frustumCulled = false; m.renderOrder = 8; m.userData = r; m.visible = false; scene.add(m); guides.push(m); } }

// ---- 毎フレーム ----
const AX = new V3(1, 0, 0); let last = 0, acc = 0, slow = 0, nF = 0; const H = 1 / 120;
function frame(t) {
  requestAnimationFrame(frame); if (window.__game.freeze) return render(); let dt = last ? (t - last) / 1000 : 1 / 60; last = t; if (dt > .004 && dt < .3) { slow += dt; if (++nF === 50) { const av = slow / 50; if (av > .027 && pr > .8) { pr = Math.max(.8, pr * .84); layout(); } else if (av < .0172 && pr < Math.min(prMax, 1.75)) { pr = Math.min(prMax, 1.75, pr * 1.08); layout(); } slow = nF = 0; } } dt = Math.min(dt, .1); tickGame(dt); render();
}
function tickGame(dt) { if (mode === 'fly') { keyb(dt); acc += dt; while (acc >= H) { step(H); acc -= H; } } pose(dt); if (mode === 'fly') pit.feel(dt, plane.quaternion); camera(dt); plane.updateMatrixWorld();
  if (S.arr) hkP.set(0, 0, HK.n).applyAxisAngle(AX, hookM.rotation.x).add(hookM.position).applyQuaternion(plane.quaternion).add(plane.position);
  W.update(dt, cam, plane.position, wind); W.papi(eye.copy(S.p).setY(S.p.y - P.gear + .9)); W.ship.ball(eye); W.ship.update(dt, cam.position, S.arr ? hkP : null, S.cat, P.span > 20, wind); U.uLI.value = U.uNight.value > .5 && mode === 'fly' ? sst(.5, 1, U.uNight.value) * .9 : 0; U.uLP.value.copy(plane.position); U.uLD.value.set(0, -.13, -1).normalize().applyQuaternion(plane.quaternion); if (mode === 'fly') hud(dt); aud.update(mode === 'fly'); }
function render() { const pv = mode === 'fly' && cfg.view === 'pit'; for (const c of plane.children) c.visible = c !== hookM || (S.hk > .02 && mode === 'fly'); if (plane.userData.disc) plane.userData.disc.visible = !pv; for (const o of plane.userData.flames || []) o.layers.set(0), pv && (o.visible = false); lightsP.visible = !pv; if (pv) plane.traverse(o => { if (o.isMesh) o.layers.set(1); }); else plane.traverse(o => { if (o.isMesh) o.layers.set(0); }); W.sun.shadow.camera.layers.enableAll(); W.sun.shadow.camera.layers.mask = 3; cam.layers.mask = pv ? 1 : 3;
  U.uCam.value.copy(cam.position); renderer.clear(); renderer.render(scene, cam); if (pv) { pit.light(plane.quaternion); U.uCam.value.set(0, 0, 0); renderer.clearDepth(); renderer.render(cpScene, cpCam); } }

async function boot(hot) {
  layout(); W = await buildWorld(scene, renderer, p => $('bar').style.setProperty('--p', p)); buildShip(W, scene, renderer); pit.world(W); makeGuides(); if (hot?.cfg && PLANES[hot.cfg.plane]) Object.assign(cfg, hot.cfg); setPlane(cfg.plane);
  // 駐機している仲間
  [['#ffffff', '#274b8f', '#f2b632'], ['#fff3dc', '#8f2f3c', '#1f7a68'], ['#eaf3f6', '#3b4a52', '#2f93c7']].forEach(([top, belly, line], i) => { const g = PLANES.hiyori.build({ top, belly, line }), r = RWYS[i === 2 ? 1 : 0], [x, z] = i === 2 ? fromUV(r, 80, 52) : fromUV(r, -60 - i * 26, 150); g.userData.disc.visible = false; g.position.set(x, r.elev + PLANES.hiyori.gear + .04, z); g.rotation.y = -(r.hdg + 200 + i * 9) * RAD; g.traverse(o => { o.castShadow = false; }); scene.add(g); });
  { const g = PLANES.umineko.build(), r = RWYS[0], [x, z] = fromUV(r, 130, 172); g.position.set(x, r.elev + PLANES.umineko.gear + .04, z); g.rotation.y = -(r.hdg + 90) * RAD; g.traverse(o => { o.castShadow = false; }); scene.add(g); }
  W.setTime(cfg.time, true); setWind(); menuDraw(); vbtn(); spawn('takeoff'); mode = 'menu'; $('menu').hidden = false;
  if (hot?.s) { Object.assign(cfg, hot.cfg); Object.assign(S, hot.s, { p: new V3(...hot.p), v: new V3(...hot.v), g: null, land: null, dead: '' }); $('bBack').hidden = !hot.fly; menuDraw(); }
  try { await document.fonts?.ready; } catch { } frame(performance.now()); $('load').style.opacity = 0; setTimeout(() => $('load').hidden = true, 750);
}
window.__game = { hud, nextMove, target, scene, renderer, setPlane, hover, pit, brk: v => brk(v), get P() { return P; }, clmax, S, IN, cfg, step, spawn, go, tickGame, render, menu, get W() { return W; }, get cam() { return cam; }, vs, set mode(m) { mode = m; } };
const start = d => boot(d).catch(e => { $('loadmsg').textContent = '表示できませんでした。ページを読み込み直してください'; console.error(e); }); start({});
}
