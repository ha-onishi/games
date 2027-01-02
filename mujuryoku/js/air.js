// air.js : 大気圏から下。突入のつづき、空の飛行、着陸、離陸、宇宙への帰り
'use strict';
// 空気の濃さ kg/m³（標準大気のおおよその値。高度km）
const RHO_T = [[0, 1.225], [10, .4135], [20, .0889], [30, .0184], [40, .004], [50, .00103], [60, 3.1e-4], [70, 8.3e-5], [80, 1.85e-5], [90, 3.4e-6], [100, 5.6e-7], [110, 9.7e-8], [120, 2.2e-8], [150, 2e-9], [240, 1e-11]].map(([h, r]) => [h, Math.log(r)]);
const RHO = h => { let i = 1; while (i < RHO_T.length - 1 && RHO_T[i][0] < h) i++; const [a, p] = RHO_T[i - 1], [b, q] = RHO_T[i]; return Math.exp(p + (q - p) * (Math.max(h, 0) - a) / (b - a)); };
const ORB = 7200, G0 = 9.8, WL = 250, GEAR = 1.32; // 地面に対する軌道の速さ、重力、翼面荷重、車輪までの高さ

function makeAir(X) {
  const { S, IN, cfg, tsu, plasma, cam, cq, say, aud, clunk, look, curve: ex, space } = X, RW = LAND.RWYS, LU = LAND.U, A = { rw: 0 }, UP = v3(0, 1, 0), R = new Qn(), Ri = new Qn(), O = v3(); let L = null;
  const nose = v3(), rt = v3(), ub = v3(), vh = v3(), rh = v3(), uv = v3(), hn = v3(), ac = v3(), hc = v3(), up = v3(), nd = v3(), a = v3(), b = v3(), qd = new Qn(), q1 = new Qn(), iq = new Qn(), Z0 = { x: 0, z: 0 };
  A.scene = new THREE.Scene(); A.target = () => RW[A.rw];
  A.build = async (renderer, prog) => { L = A.L = await LAND.buildWorld(A.scene, renderer, prog); L.shadow(14); A.rings(); A.warm = () => { cam.near = 1; cam.far = 90000; cam.position.set(-600, 60, 7000); cam.lookAt(-600, 0, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); L.setTime('day', true); L.update(0, cam, cam.position, Z0); LU.uCam.value.copy(cam.position); A.scene.add(tsu); renderer.render(L.skyS, cam); renderer.render(A.scene, cam); space.add(tsu); }; };

  // ---- 宇宙の座標と、島を中心にした地面の座標を行き来する ----
  const bs = (r, u, f) => new THREE.Matrix4().makeBasis(r, u, f.clone().negate());
  function setFrame(P0, hd, lf, pl) { // 宇宙のP0にいて hd へ向かう船を、地面では pl にいて lf へ向かうように置く
    const u = P0.clone().sub(EC).normalize(), f = hd.clone().addScaledVector(u, -hd.dot(u)).normalize(); R.setFromRotationMatrix(bs(v3().crossVectors(f, u), u, f).multiply(bs(v3().crossVectors(lf, UP), UP, lf).transpose())); Ri.copy(R).invert(); O.copy(P0).sub(a.copy(pl).applyQuaternion(R));
    const n = O.clone().sub(EC).normalize(), c = Math.cos(U.uRot.value), s = Math.sin(U.uRot.value); U.uAn.value.set(n.x, n.y * c - n.z * s, n.y * s + n.z * c); S.ak = 0;
    const id = { day: 'day', dawn: 'morning', night: 'night' }[cfg.time], sv = (cfg.time === 'night' ? v3(...TIMES_S.night.moon) : U.uS.value.clone()).normalize().applyQuaternion(Ri); if (sv.y < .16) { sv.y = 0; sv.normalize().multiplyScalar(.98).setY(.17).normalize(); } L.sunv = sv; L.setTime(id, true); A.night = id === 'night'; A.id = id;
  }
  const TIMES_S = X.TIMES;
  function enter() { S.land = true; A.scene.add(tsu, plasma); S.gnd = false; S.td = null; S.airT = 9; S.still = 0; S.cap = false; S.ent = false; S.rec = false; S.lat = false; S.miss = false; S.near0 = false; S.tip = 0; S.rr = 0; S.agl = 1e4; X.phase(); }
  A.toLand = () => { // 突入のまっ最中（高度46km）に地面の座標へ移る。止まる場所を先に計算し、その先に島を置く
    const r = A.target(), lf = v3(r.f[0], 0, r.f[1]), P0 = S.p.clone(), vr = S.v.clone(); vr.z += ORB - S.orb; const u = P0.clone().sub(EC).normalize(), h = HEIGHT(P0), vu = vr.dot(u), hd = vr.clone().addScaledVector(u, -vu); let vs = hd.length(); if (vs < 200) hd.set(0, 0, -1).applyQuaternion(S.q).addScaledVector(u, -u.dot(hd)); hd.normalize();
    let s = 0, y = h, w = vu, v = vs; for (let i = 0; i < 4000 && y > 17000; i++) { const V = Math.hypot(w, v); if (V < 520) break; const k = Math.min(.5 * RHO(y / 1000) * V * V / BETA(V) / V, 8); v -= v * k * .02; w -= (w * k + G0) * .02; s += v * .02; y += w * .02; }
    const [tx, tz] = LAND.fromUV(r, -r.len / 2, 0), pl = v3(tx, h, tz).addScaledVector(lf, -(s + y * 1.75 + 7000)); setFrame(P0, hd, lf, pl); S.p.copy(pl); S.v.copy(vr).applyQuaternion(Ri); S.q.premultiply(Ri); S.w.applyQuaternion(Ri); cq.premultiply(Ri); S.as = 430; S.gh = -.5; S.orb = 0; enter(); S.tip = 1; S.ent = true; S.rec = true; S.lat = true; S.bp = 0;
  };
  A.toSpace = () => { // 空気がほぼなくなったら（高度62km）、ステーションの座標へ。地面の模様がずれないように回して合わせる
    const c = S.p.clone().applyQuaternion(R).add(O).sub(EC), d = -52000 / RE - Math.atan2(c.z, c.y), qx = new Qn().setFromAxisAngle(v3(1, 0, 0), d), q = qx.clone().multiply(R); S.p.copy(c.applyQuaternion(qx)).add(EC); S.v.applyQuaternion(q); S.w.set(0, 0, 0); S.q.premultiply(q); cq.premultiply(q); U.uRot.value -= d; S.orb = ORB; S.land = false; S.air = true; S.idx = 0; S.g = 0; space.add(tsu, plasma); X.phase(); say('空気を抜けた。軌道の速さ、秒速7.2kmまで加速していく', 5);
  };
  A.start = kind => { const r = A.target(), s = kind === 'gnd' && r.toRev ? -1 : 1, lf = v3(r.f[0] * s, 0, r.f[1] * s), P0 = v3(0, 1, -.066).normalize().multiplyScalar(RE + 9000).add(EC), pl = v3(); S.orb = 0; U.uRot.value = 2.75;
    if (kind === 'gnd') { const [x, z] = LAND.fromUV(r, -s * (r.len / 2 - Math.min(40, r.len * .06)), 0); pl.set(x, r.elev + .05 + GEAR, z); } else { const d = r.lv === 1 ? 9500 : 5400, [x, z] = LAND.fromUV(r, -r.len / 2 - d, r.lv === 1 ? 260 : 60); pl.set(x, r.elev + d * .1, z); S.as = r.lv === 1 ? 165 : 120; }
    setFrame(P0, v3(0, 0, 1), lf, pl); S.ak = 1; S.p.copy(pl); S.q.copy(look(lf, UP)); cq.copy(S.q); S.w.set(0, 0, 0); enter(); for (const g of A.rg) g.hit = false; S.stun = 0; S.bst = 0; S.bp = 0; if (kind === 'gnd') { S.v.set(0, 0, 0); S.as = 0; S.gh = 0; S.gnd = true; S.airT = 0; S.gear = 1; } else { S.v.copy(lf).multiplyScalar(S.as); S.gh = -.03; S.gear = 0; } S.pl = 0; };
  A.next = () => { A.rw = (A.rw + 1) % RW.length; A.rings(); };

  // ---- 進入の道しるべ：降りる角度に並べた光の輪 ----
  const ringM = new THREE.MeshBasicMaterial({ color: C('#ff8a2a').multiplyScalar(1.5), transparent: true, opacity: .8, depthWrite: false, side: THREE.DoubleSide }), RN = 11, ringI = new THREE.InstancedMesh(new THREE.TorusGeometry(1, .034, 6, 48), ringM, RN); ringI.frustumCulled = false; ringI.renderOrder = 7; A.scene.add(ringI);
  A.rings = () => { const r = A.target(), t = Math.tan(r.glide * RAD); A.rg = []; A.far = 0; let ok = true; for (let i = 0; i < RN; i++) { const d = 260 + i * 330 + i * i * 42, [x, z] = LAND.fromUV(r, -r.len / 2 - d, 0), R0 = 18 + d * .008, p = v3(x, r.elev + t * (d + r.aim) + 2, z); if (i > 3 && L.terrain(x, z) > p.y - R0 - 25) ok = false; if (ok) { A.rg.push({ p, R: R0, d }); A.far = d; } ringI.setMatrixAt(i, mat4(p.x, p.y, p.z, 0, -r.hdg * RAD, 0, ok ? R0 : 0)); } // 山にかかる輪は置かない
    ringI.instanceMatrix.needsUpdate = true; };

  // 目標の印と着陸の手助け：降りる道の、いまより少し先の点
  A.way = (out, x, z) => { const r = A.target(), [u, v] = LAND.toUV(r, x, z), D = -r.len / 2 - u, past = D < -r.len * .6, far = A.far, q = past ? far : Math.min(Math.max(D - Math.max(Math.min(700, r.len * .6), D * .3), -r.aim), D - 250, far), [px, pz] = LAND.fromUV(r, -r.len / 2 - q, 0); A.D = D; A.v = v; A.q = q; let py = r.elev + Math.tan(r.glide * RAD) * Math.max(q + r.aim, 0) + (q > 0 ? 2 : 0); if (D > far || past) for (let k = 1; k < 10; k++) { const f = k / 10, nd = L.terrain(x + (px - x) * f, z + (pz - z) * f) + 110; if (S.p.y + (py - S.p.y) * f < nd) py = Math.max(py, S.p.y + (nd - S.p.y) / f); } out.set(px, Math.min(py, r.elev + 2500), pz); return out; }; // 途中に山があれば、印を持ち上げて越えさせる
  const wp = v3();
  const BETA = V => lerp(6000, 260, sst(700, 1700, V)); // 速いときは機体を立てて大きく空気を受ける。遅くなると、すっと空気を切る
  A.BETA = BETA;
  // ---- 1歩進める ----
  A.step = dt => {
    S.t += dt; S.hT -= dt; S.airT += dt; S.stun = Math.max(0, S.stun - dt); S.ak = Math.min(1, S.ak + dt * .8);
    const y = S.p.y, V = S.v.length(), q = .5 * RHO(y / 1000) * V * V, gr = L.ground(S.p.x, S.p.z), gh = gr.t === 'sea' ? .5 : GEAR; S.agl = y - gh - gr.h; S.h = y / 1000;
    nose.set(0, 0, -1).applyQuaternion(S.q); rt.set(1, 0, 0).applyQuaternion(S.q); ub.set(0, 1, 0).applyQuaternion(S.q); if (S.lat && !IN.bo) S.lat = false; const bo = IN.bo && !S.lat; S.bst = clamp(S.bst + (bo ? 5 : -7) * dt, 0, 1); S.bp = clamp(S.bp + (bo ? .24 : -1.5) * dt, 0, 1); if (S.ent && V < 900) S.ent = false;
    const sx = ex(IN.yaw), sy = ex(IN.pit), mf = ex(IN.mf), hy = S.ent ? sst(1300, 2600, V) : 0; hn.set(nose.x, 0, nose.z); if (hn.lengthSq() < 1e-4) hn.copy(ub).setY(0).multiplyScalar(-nose.y); hn.normalize();
    if (mf) S.as = clamp(clamp(S.as, V * .85 - 20, V * 1.15 + 20) + mf * lerp(24, 180, sst(60, 500, V)) * dt, 0, 6000);
    if (IN.br) S.as = Math.max(0, Math.min(S.as, V) - (S.gnd ? 15 : lerp(12, 75, sst(75, 300, V)) + V * .2 * sst(200, 600, V)) * dt); if (S.bst > .05 && hy < .5) S.as = Math.max(S.as, Math.min(V, 6000));
    if (S.gnd) return ground(dt, gr, gh, sx, sy, mf);
    // 進む向きを基準にした、右と上
    if (V > 2) vh.copy(S.v).multiplyScalar(1 / V); else vh.copy(hn); const gm = Math.asin(clamp(vh.y, -1, 1)), cg = Math.cos(gm), ve = sst(.975, .998, Math.abs(vh.y)); rh.set(-vh.z, 0, vh.x); rh.normalize().lerp(a.copy(rt).addScaledVector(vh, -rt.dot(vh)).normalize(), ve).normalize(); uv.crossVectors(rh, vh);
    const rw = L.runwayAt(S.p.x, S.p.z, 14), hv = sst(56, 38, V), soon = rw || (S.v.y < -8 && L.runwayAt(S.p.x + S.v.x * 1.2, S.p.z + S.v.z * 1.2, 14)), flare = cfg.la && soon && sy < .08 && S.v.y < .5 && S.airT > 3 && S.agl < Math.max(8, Math.min(S.v.y * S.v.y / 26, 90)), fl = -(.8 + Math.max(S.agl, 0) * .42), lim = q / WL * 1.3, free = !sx && !sy && !IN.rol; if (S.rec && !free) S.rec = false; const fr = !S.ent && !(free && (S.cap || S.rec)), aM = Math.min(lim, Math.max(180, V * .12)) + 80, pull = Math.max(Math.min(135, V * .5), V * .12); let force = false;
    // 前後：左スティックで決めた速さを保つ
    const aD = Math.min(q / (S.ent ? BETA(V) : 14000), V * .35 / dt), bk = IN.br ? 80 + V * .24 * sst(200, 600, V) : 9 + Math.min(q / 9000, 60), dv = clamp((S.as - V) * 1.6, -bk, 180); let aT = clamp(dv + aD + G0 * vh.y, -bk, 200 + aD); aT = lerp(aT, lerp(350, 1000, S.bp), S.bst) * (1 - hy);
    // 上下と左右：翼で曲がる。翼で足りない分は噴射で支える
    let at = 0, an = 0;
    if (fr) { an = sy * pull; S.gh = gm; } else { const gt = Math.max(S.gh, -(.06 + .42 * sst(500, 9000, y))); an = clamp((gt - gm) * V * 1.3, -22, clamp(V * .14, 70, 170)); if (S.rec && !S.ent && gm > gt - .03) S.rec = false; }
    // ぶつかる直前だけ引き起こす（下へ倒しているあいだは効かない）
    if (cfg.av && !S.cap && !flare && V > 75 && !S.ent && sy > -.05) for (const t of [.5, 1.1, 2.1]) { const px = S.p.x + S.v.x * t, pz = S.p.z + S.v.z * t; if (V < 150 && L.runwayAt(px, pz, 260)) continue; const g0 = Math.max(L.terrain(px, pz), 0), need = gm < -.03 ? V * V * (1 - cg) / aM * 1.35 + V * .1 + 8 : 0; if (S.p.y - g0 < need || S.p.y + S.v.y * t - g0 < 12) { an = gm < -.03 ? aM : Math.max(60, V * .2); force = true; } }
    // 光の輪に入ったら、手を離していても滑走路へ導く。スティックを倒している間は自分の操縦が優先
    const r0 = A.target(); A.way(wp, S.p.x, S.p.z); if (S.cap && (!cfg.la || A.D < -r0.len * .7 || Math.abs(A.v) > 130 + Math.max(A.D, 0) * .2 || S.bst > .3)) S.cap = false;
    if (S.cap) { const dx = wp.x - S.p.x, dz = wp.z - S.p.z, ah = Math.max(Math.hypot(dx, dz), 1); if (!sx) at = clamp((Math.atan2(-A.v, Math.max(A.D - A.q, 350)) - Math.atan2(S.v.x * r0.r[0] + S.v.z * r0.r[1], S.v.x * r0.f[0] + S.v.z * r0.f[1])) * V * 1.1, -45, 45); if (!sy && !flare) an = clamp((clamp(Math.atan2(wp.y + GEAR - S.p.y, ah), -.24, .12) - gm) * V * 1.3, -22, 45); if (!mf && !IN.br) { const vt = (r0.len < 500 ? 58 : 72) + 60 * sst(1800, 7000, A.D); S.as += clamp(vt - S.as, -26 * dt, 8 * dt); } }
    if (flare) { an = clamp((fl - S.v.y) * 2.4, -5, 60); force = true; }
    if (fr) { const cb = ub.dot(uv), tn = cb > 0 ? clamp(G0 * 1.5 * ub.dot(rh) / Math.max(cb, .2), -60, 60) * sst(0, .2, cb) * cg : 0; ac.copy(ub).addScaledVector(vh, -ub.dot(vh)).normalize().multiplyScalar(force ? 0 : an).addScaledVector(rh, tn).addScaledVector(UP, G0).addScaledVector(vh, -G0 * vh.y); if (force) ac.addScaledVector(uv, an); } else ac.copy(rh).multiplyScalar(at).addScaledVector(uv, an + G0 * cg);
    ac.multiplyScalar(1 - hy); { const m = ac.length(), mx = aM; if (m > mx) ac.multiplyScalar(mx / m); } const pm = ac.length(), lift = Math.min(pm, lim), jet = (pm - lift) / Math.max(pm, .01);
    // ゆっくりのとき：下向きの噴射で宙に浮く
    hc.set(0, 0, 0); if (hv > 0) { let vy = sy * (sy > 0 ? 22 : 20 + Math.max(S.agl, 0) * .06); if (vy < 0) vy = Math.max(vy, -(.8 + Math.max(S.agl, 0) * .4)); if (flare) vy = fl; hc.copy(hn).multiplyScalar(Math.min(S.as, 90)).addScaledVector(a.set(-hn.z, 0, hn.x), ex(IN.mx) * 14).sub(b.set(S.v.x, 0, S.v.z)).multiplyScalar(1.5); const m = hc.length(); if (m > 24) hc.multiplyScalar(24 / m); hc.y = clamp((vy - S.v.y) * 2.4, -7, 26) + G0; }
    const air = b.copy(ac).addScaledVector(vh, aT - aD).multiplyScalar(1 - hv).addScaledVector(hc, hv); S.v.addScaledVector(air, dt); S.v.y -= G0 * dt;
    // 噴射の見た目と音に使う力（機体から見た向き）
    iq.copy(S.q).invert(); a.copy(ac).multiplyScalar(jet * (1 - hv)).addScaledVector(hc, hv).applyQuaternion(iq); a.z -= Math.max(aT, 0) * (1 - hv); if (aT < -10) a.z -= (aT + 10) * (1 - hv); S.ab.lerp(a, 1 - Math.exp(-dt * 20)); const nzs = tsu.userData.nz; for (const n of nzs) { const k = Math.max(0, -S.ab.dot(n.e)) / (n.e.z ? 190 : 95); n.a += ((k < .03 ? 0 : clamp(k * (n.e.z ? 1 : 2.2), 0, 1)) - n.a) * (1 - Math.exp(-dt * 18)); }
    // 機体の向き：風に向き、揚力の分だけ機首を上げ、曲がる方へ傾く
    S.rr += ((fr ? IN.yaw * Math.abs(IN.yaw) * 3.4 * (1 - hv) : 0) + IN.rol * 3.4 - S.rr) * (1 - Math.exp(-dt * 9)); if (Math.abs(S.rr) > .01) { S.q.premultiply(q1.setFromAxisAngle(nose, S.rr * dt)); ub.applyQuaternion(q1); rt.applyQuaternion(q1); }
    if (fr || Math.abs(IN.rol) > .1) up.copy(ub).addScaledVector(vh, -ub.dot(vh)).normalize(); else { const ph = clamp(Math.atan2(at, Math.max(an + G0 * cg, 6)), -1.4, 1.4) * (1 - hy); up.copy(uv).multiplyScalar(Math.cos(ph)).addScaledVector(rh, Math.sin(ph)); }
    const al = clamp(Math.sign(ac.dot(up)) * lift / Math.max(q / WL * 4.6, .5), -.24, .27); nd.copy(vh).multiplyScalar(Math.cos(al)).addScaledVector(up, Math.sin(al)); if (flare) nd.y += .05;
    if (hv > 0) { a.copy(hn).applyAxisAngle(UP, -sx * 1.05 * dt * 9).setY(clamp(-hc.dot(hn) * .006, -.16, .16) + .035).normalize(); nd.lerp(a, hv); up.lerp(a.copy(UP).addScaledVector(rt, sx * .2), hv); } qd.copy(look(nd, up)); const an2 = S.q.angleTo(qd); S.q.rotateTowards(qd, Math.min(an2 * (1 - Math.exp(-dt * (hv > .5 ? 9 : 5.5))), 3.4 * dt)).normalize(); S.w.set(0, 0, 0);
    S.p.addScaledVector(S.v, dt); S.gear = clamp(S.gear + ((S.agl < 650 && V < 175 && S.v.y < 12 && gr.t !== 'sea') || S.agl < 9 ? .55 : -.55) * dt, 0, 1); S.pl = S.ent ? sst(1500, 5200, V) * sst(9000, 20000, y) : .2 * sst(2200, 5000, V) * sst(.0005, .05, q / V / V);
    for (const g of A.rg) if (!g.hit && Math.abs(g.p.x - S.p.x) < 150 && g.p.distanceTo(S.p) < g.R * 1.5 + 4) { g.hit = true; if (cfg.guide) aud.ring(); const r = A.target(); if (cfg.la && !S.cap && S.v.x * r.f[0] + S.v.z * r.f[1] > V * .6) { S.cap = true; S.tip = 0; say('輪に入った。手を離しても滑走路へ降りる', 4); } } else if (g.hit && g.p.distanceTo(S.p) > 900) g.hit = false;
    // 地面・海に触れた
    const g2 = L.ground(S.p.x, S.p.z), h2 = g2.t === 'sea' ? .5 : GEAR, ag = S.p.y - h2 - g2.h; if (ag <= 0) { const e = 4; b.set(0, 1, 0); if (g2.t === 'land') b.set(L.terrain(S.p.x - e, S.p.z) - L.terrain(S.p.x + e, S.p.z), 2 * e, L.terrain(S.p.x, S.p.z - e) - L.terrain(S.p.x, S.p.z + e)).normalize(); const vn = S.v.dot(b); S.p.y = g2.h + h2 + .01;
      if (vn < -9.5 || (b.y < .9 && vn < -4)) { S.v.addScaledVector(b, -vn * 1.5).multiplyScalar(.72); S.gh = .1; S.as = Math.min(S.as, S.v.length()); S.airT = 0; S.stun = .6; clunk(clamp(-vn * .16, 2, 7), S.p); say(g2.t === 'rw' ? '降りる速さが速すぎた。はじかれた' : 'はじかれた', 2.5); }
      else if (vn < 0) { const r = g2.r, sink = -S.v.y; if (S.airT > 2) { S.td = { sink: Math.max(sink, 0), v: Math.hypot(S.v.x, S.v.z), t: g2.t, r, off: r ? Math.abs(LAND.toUV(r, S.p.x, S.p.z)[1]) : 0, x: S.p.x, z: S.p.z, done: false }; } aud.touch(clamp(sink / 4, .15, 1), g2.t, Math.hypot(S.v.x, S.v.z)); S.hit = Math.max(S.hit, clamp(sink * .25, .2, 1.6)); S.gnd = true; S.still = 0; S.v.y = 0; if (S.td && !IN.bo) S.as = 0; } }
    if (!S.miss && A.D < -A.target().len && A.D > -A.target().len - 2500 && S.v.y > -8 && S.near0) { S.miss = true; say('通りすぎた。左上の「進入から」で、すぐやり直せる', 5); } S.near0 = S.near0 || (A.D > 0 && A.D < 1500 && Math.abs(A.v) < 300 && S.agl < 400); if (S.tip === 1 && V < 1500) { S.tip = 2; say(`突入を抜けた。行く先の島に${A.target().name}がある`, 4.5); } else if (S.tip === 2 && V > 120 && Math.hypot(S.p.x - A.rg[0].p.x, S.p.z - A.rg[0].p.z) < 13000) { S.tip = 0; say('左を手前に引いて減速。四角い印へ向かい、光の輪へ', 4.5); }
    if (S.p.y > 62000 && S.v.y > 0) A.toSpace(); else if (S.p.y > 62000) S.p.y = 62000;
  };
  // ---- 地面の上 ----
  function ground(dt, gr, gh, sx, sy, mf) {
    const sea = gr.t === 'sea'; let vf = S.v.x * hn.x + S.v.z * hn.z; hn.applyAxisAngle(UP, -sx * Math.min(.85, 7 / Math.max(Math.abs(vf), 5)) * dt); const d = clamp((S.as - vf) * 1.5, -(IN.br ? 16 : sea ? 9 : gr.t === 'rw' ? (cfg.la && S.td?.r ? clamp(vf * vf / (2 * Math.max(S.td.r.len / 2 - LAND.toUV(S.td.r, S.p.x, S.p.z)[0] - 40, 15)) * 1.15, 4.6, 16) : 4.6) : 7), lerp(34, 260, S.bst)), dd = S.bst > .1 ? 260 * S.bst : d; vf += dd * dt; if (Math.abs(vf) < .05 && S.as < .5) vf = 0;
    S.p.x += hn.x * vf * dt; S.p.z += hn.z * vf * dt; const g2 = L.ground(S.p.x, S.p.z), y1 = g2.h + (g2.t === 'sea' ? .5 : GEAR), vy = clamp((y1 - S.p.y) / dt, -12, 12); S.v.set(hn.x * vf, 0, hn.z * vf);
    if (S.p.y - y1 > 1.2 && vf > 30) { S.gnd = false; S.airT = 0; S.gh = 0; S.as = vf; return; } // 崖や台地の端から飛び出した
    S.p.y = lerp(S.p.y, y1, 1 - Math.exp(-dt * 14)); S.p.y = Math.max(S.p.y, y1 - .02); const sl = g2.t === 'land' ? clamp((L.terrain(S.p.x + hn.x * 5, S.p.z + hn.z * 5) - L.terrain(S.p.x - hn.x * 5, S.p.z - hn.z * 5)) / 10, -.5, .5) : 0; nd.copy(hn).setY(sl + (sea ? .03 : 0)).normalize(); qd.copy(look(nd, UP)); S.q.slerp(qd, 1 - Math.exp(-dt * 6)); S.w.set(0, 0, 0); S.agl = 0; S.near = 999; S.pl = 0;
    S.ab.lerp(a.set(0, 0, dd > 0 ? -dd : IN.br && vf > 1 ? 40 : 0), 1 - Math.exp(-dt * 12)); for (const n of tsu.userData.nz) { const k = n.e.z ? Math.max(0, S.ab.z) / 60 : 0; n.a += (clamp(k, 0, .8) - n.a) * (1 - Math.exp(-dt * 12)); } S.gear = clamp(S.gear + (sea ? -.55 : .55) * dt, 0, 1);
    if (S.td && !S.td.done) { if (IN.bo) S.td = null; else if (Math.abs(vf) < .5) { S.still += dt; if (S.still > .7) { S.td.done = true; S.td.roll = Math.hypot(S.p.x - S.td.x, S.p.z - S.td.z); X.card(S.td); } } }
    if (sy > .12 && vf > 52) { S.gnd = false; S.airT = 0; S.gh = .14; S.v.y = 1.5; S.as = Math.max(S.as, vf); S.td = null; aud.touch(.1, 'up', 0); } else if (sy > .25) { S.gnd = false; S.airT = 0; S.gh = 0; S.v.y = .8; S.as = vf; S.td = null; }
  }

  // ---- 毎フレーム：視点、景色、表示 ----
  A.camera = (k, init) => { const t = clamp(S.v.length() / 200, 0, 1), d = a.set(0, 0, -1).applyQuaternion(S.q).clone(), w = Math.max(S.cap ? .42 : .8, sst(.72, .96, Math.abs(d.y)), S.pl), u = b.set(0, 1, 0).applyQuaternion(S.q).multiplyScalar(w).addScaledVector(UP, 1 - w); if (S.v.lengthSq() > 2500 && !S.gnd) d.lerp(v3().copy(S.v).normalize(), .5).normalize(); qd.copy(look(d, u)); if (init) cq.copy(qd); else cq.slerp(qd, k(4.5)); cam.position.set(-S.ca.x * .006, lerp(3, 3.1, t) - S.ca.y * .004, 11.2 - clamp(S.ca.z, -420, 60) * .011).applyQuaternion(cq).add(S.p); cam.up.copy(UP).applyQuaternion(cq); const sh = S.bst * .02 + S.pl * .3; cam.position.x += (Math.random() - .5) * sh; cam.position.y += (Math.random() - .5) * sh; A.floor(); cam.lookAt(a.set(0, 1.6, -34).applyQuaternion(cq).add(S.p)); };
  A.floor = () => { const g = Math.max(L.terrain(cam.position.x, cam.position.z), 0) + 1.3; if (cam.position.y < g) cam.position.y = g; };
  A.tick = dt => { const y = cam.position.y; cam.near = clamp(y / 2500, 1, 3.2); L.update(dt, cam, S.p, Z0); L.papi(a.copy(S.p)); ringI.visible = cfg.guide && !S.gnd && S.p.distanceTo(A.rg[A.rg.length - 1].p) < 26000 && S.p.y < 15000; ringM.opacity = .9 * sst(26000, 14000, S.p.distanceTo(A.rg[A.rg.length - 1].p)); { const m = L.sea.material, h = y > 1200; m.polygonOffsetFactor = h ? 0 : 1; m.polygonOffsetUnits = h ? 0 : 30; } L.alpha.value = 1 - sst(8000, 25000, y); LU.uHi.value = sst(2500, 24000, y); LU.uLI.value = A.night ? .9 : 0; LU.uLP.value.copy(S.p); LU.uLD.value.set(0, -.13, -1).normalize().applyQuaternion(S.q); LU.uPx.value = U.uPx.value; U.uAk.value = S.ak; };
  const keep = { s: v3(), e: v3(), u: v3() }, SK = { day: [.3, .5, .85], morning: [.42, .52, .72], night: [.02, .04, .09] }, GD = { day: [.2, .27, .24], morning: [.22, .22, .2], night: [.012, .018, .03] };
  A.render = (renderer, back) => { const y = cam.position.y, pc = a.copy(cam.position).applyQuaternion(R).add(O); setEarth(pc); LU.uCam.value.copy(cam.position); renderer.toneMappingExposure = lerp(L.ex, X.ex(), sst(9000, 30000, y)); U.uB.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q1.copy(R).multiply(cam.quaternion))); renderer.clear(); if (y > 7900) { renderer.render(back, cam); } renderer.render(L.skyS, cam); renderer.clearDepth();
    keep.s.copy(U.uS.value); keep.e.copy(U.uEC.value); const hz = U.uHz.value, lo = 1 - LU.uHi.value * .8; U.uS.value.copy(L.sunv); U.uUp.value.copy(UP); U.uHz.value = -.03; U.uEC.value.set(...GD[A.id]); U.uSk.value.set(...SK[A.id]).multiplyScalar(lo * .8); U.uB.value.setFromMatrix4(cam.matrixWorld); renderer.render(A.scene, cam); U.uS.value.copy(keep.s); U.uEC.value.copy(keep.e); U.uHz.value = hz; U.uSk.value.set(0, 0, 0); };
  A.hint = () => S.gnd ? (S.v.length() > 52 && S.as > 50 ? '右スティックで機首を上げて、離陸' : '') : ''; A.frame = { R, O };
  return A;
}
