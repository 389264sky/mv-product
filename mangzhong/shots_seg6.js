// shots_seg6.js —— 尾奏（bar74 起）：天亮的芒种清晨，同一座石桥；她走上桥、停在桥心回望山寺、看掌心的莲纹笑了；镜头升起，桥下两盏莲灯并排漂远，天上金线写片名
(() => {
const MZ = window.MZ, V = (x, y, z) => [x, y, z], LP = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const S6 = MZ.s6 = {};
MZ.setup.push(async (M) => {
  const R = MZ.river; S6.lan = MZ.lantern.make(R.w.sc, 2, { lod: 'hero', glow: true });
  R.onSet = R.onSet || []; R.onSet.push((m, t, o) => { const on = !!o.s6lan; S6.lan.mesh.visible = on; if (S6.lan.glow) S6.lan.glow.visible = on; if (S6.lan.light && !on) S6.lan.light.intensity = 0; });
});
const ZW = -71.75, X0 = -9.2, X1 = 0, deck = (x) => MZ.river.bridgeTop(x) - .07;
// 走：从 bar74 起沿桥面往 +x 走，到桥心（186.4 秒）慢下来停住
const walkAt = (M, t) => { const b74 = M.ref('bar74'), tStop = b74 + 8.8, v = (X1 - X0) / (8.8 - .45);   // 最后 0.9 秒匀减速
  if (t <= tStop - .9) return { x: X0 + v * (t - b74), sp: 1 };
  const a = Math.min(t, tStop) - (tStop - .9), x = X0 + v * (tStop - .9 - b74) + v * (a - a * a / 1.8); return { x, sp: Math.max(0, 1 - a / .9) }; };
const walkPose = (VM, M, t, ph, sp) => { const s = Math.sin(ph), c = Math.cos(ph), sw = (k) => k * sp, kn = (q) => 6 + 40 * Math.pow(Math.max(0, Math.cos(q)), 2);
  const B = { ...VM.P.stand.bones };
  B.leftUpperLeg = [sw(-21 * s), 0, 0]; B.rightUpperLeg = [sw(21 * s), 0, 0];
  B.leftLowerLeg = [sw(kn(ph)), 0, 0]; B.rightLowerLeg = [sw(kn(ph + Math.PI)), 0, 0];
  B.leftFoot = [sw(-.35 * (kn(ph) - 21 * s)), 0, 0]; B.rightFoot = [sw(-.35 * (kn(ph + Math.PI) + 21 * s)), 0, 0];
  B.leftUpperArm = [sw(13 * s), 0, -72]; B.rightUpperArm = [sw(-13 * s), 0, 72]; B.leftLowerArm = [0, -14 - sw(6 * Math.max(0, -s)), 0]; B.rightLowerArm = [0, 14 + sw(6 * Math.max(0, s)), 0];
  B.spine = [-1, sw(-4 * s), 0]; B.chest = [0, sw(-3 * s), 0];
  return { bones: B, hips: [0, VM.hips0.y - sw(.012 + .02 * Math.cos(2 * ph)), 0], hipsYaw: sw(5 * s) }; };
const herAt = (VM, M, t) => { const R = MZ.river, b74 = M.ref('bar74'), w = walkAt(M, t), ph = (w.x - X0) / 1.12 * M.TAU, wp = walkPose(VM, M, t, ph, w.sp);
  const tTurn = b74 + 9.6, tk = M.smooth(tTurn, tTurn + 1.3, t), back = M.smooth(M.ref('bar80') - 1.6, M.ref('bar80') - .2, t) * 0;
  const B = wp.bones; B.hips = [0, wp.hipsYaw - 10 * tk, 0]; B.spine = [B.spine[0], B.spine[1] + 14 * tk, 0]; B.chest = [0, B.chest[1] + 16 * tk, 0]; B.neck = [2, 22 * tk, 0]; B.head = [-3 * tk, 26 * tk, 0];
  return { bones: B, hips: wp.hips, pos: [w.x, deck(w.x), ZW], rotY: Math.PI / 2, look: tk > .3 ? [-271, 59, -1828] : [w.x + 10, 9.2, ZW], expr: { relaxed: .4 + .2 * tk, happy: .1, blink: MZ.blink(t, 2) } }; };
const begin = (M, her) => { const R = MZ.river, VM = MZ.V, PR = MZ.prop; if (VM.root.parent !== R.w.sc) R.w.sc.add(VM.root); VM.root.visible = her; PR.into(R.w.sc);
  PR.brazier.visible = PR.letter.visible = PR.pin.visible = false; PR.mark.visible = false; R.hero.place({ x: 0, y: -80, z: 0, k: 0, s: .2 }, M.t); };
const camAt = (...a) => MZ.camAt(...a);

// bar74 尾奏：从天上降到天亮的芒种清晨，同一座石桥、麦田、水田；她一个人走上桥
// bar77：她走到桥心停下，回头望向山寺的方向（晨曦破雾、远寺微光、一行白鹭掠过山谷）
const walkShot = (ctx, s, M) => {
  const t = s.t, R = MZ.river, VM = MZ.V, b74 = M.ref('bar74'), b77 = M.ref('bar77'), b80 = M.ref('bar80'); begin(M, true);
  VM.at(t, b74, (tt) => herAt(VM, M, tt), 'seg6walk'); VM.expose(.72, [1.03, .99, .96]);
  const hp = VM.bones.hips.getWorldPosition(new MZ.X.THREE.Vector3()), H = [hp.x, hp.y + .35, hp.z];
  const keys = [[b74, V(-30, 5, -38), V(-18, 17, -70), 50], [b74 + 3.4, V(-24, 9, -48), V(-6, 9.5, -72), 40], [b77, V(-9.5, 10.2, -63.8), V(-2.5, 9.4, -72), 33],
    [b77 + 2.6, V(-3.6, 10.0, -65.8), V(-.4, 9.6, -72), 30], [b80, V(2.2, 10.1, -66.6), V(-.6, 9.9, -76), 28]];
  const [, cp, ct, fov] = camAt(keys, t, M); const k = M.smooth(b74 + 2.6, b74 + 5.5, t), tg = LP(ct, H, t < b77 ? .35 * k : .35 + .5 * M.smooth(b77, b77 + 2.6, t));
  R.cam(cp, t < b77 + 2.6 ? tg : LP(tg, ct, M.smooth(b77 + 2.6, b80, t)), fov);
  const dawnRise = M.ease.inOut2(M.smooth(b77 + .8, b80 - .2, t));
  const dm = R.MOODS.dawn, dawnSun = { ...dm, pal: { ...dm.pal, hor: [1.14, .88, .62], sun: [2.6, 1.8, 1.05], fog: [.70, .71, .66], haze: .8, sunE: 11.5, sunA: 42 }, o: { ...dm.o, fogD: .0013, fogH: .012 }, mist: { ...dm.mist, cov: .34, den: .22, fog: .0018 }, post: { ...dm.post, rays: .92, bloom: .62, sat: 1.08 } };
  const ro = R.set('dawn', { t, to: dawnSun, k: dawnRise });
  const valleyOvr = (c) => {
    if (dawnRise <= .01) return;
    const al = dawnRise;
    // 1. 远山古寺晨曦微光与轻柔晨钟气韵波纹
    const tPos = R.P.temple ? [R.P.temple.x, R.P.temple.y + 22, R.P.temple.z] : [-271, 59, -1828];
    const qt = MZ.proj(R.w.cam, tPos);
    if (qt.on) {
      c.save(); c.globalCompositeOperation = 'lighter';
      const br = 90 + 70 * al, g = c.createRadialGradient(qt.x, qt.y, 0, qt.x, qt.y, br);
      g.addColorStop(0, `rgba(255,228,158,${(.42 * al).toFixed(3)})`); g.addColorStop(.38, `rgba(255,196,110,${(.18 * al).toFixed(3)})`); g.addColorStop(1, 'rgba(255,180,90,0)');
      c.fillStyle = g; c.beginPath(); c.arc(qt.x, qt.y, br, 0, M.TAU); c.fill();
      c.restore();
      c.save();
      for (let i = 0; i < 2; i++) {
        const p = ((t - b77) * .32 + i * .5) % 1, rr = 14 + p * 68, ra = Math.sin(p * Math.PI) * .28 * al;
        if (ra <= .005) continue;
        c.strokeStyle = `rgba(255,236,182,${ra.toFixed(3)})`; c.lineWidth = 1.4;
        c.beginPath(); c.ellipse(qt.x, qt.y, rr * 1.15, rr * .75, 0, 0, M.TAU); c.stroke();
      }
      c.restore();
    }
    // 2. 一群沐浴晨光的白鹭自远山谷口振翅斜飞掠过她的视线
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    for (let i = 0; i < 10; i++) {
      const lag = i * .22 + (M.hash(i, 91) - .5) * .12, u = (t - (b77 + .8)) / 7.5 + (1 - i * .06) * .22 - lag * .18;
      if (u < -.1 || u > 1.25) continue;
      const wp = [-142 + u * 124 + (M.hash(i, 92) - .5) * 26, 14 + u * 10 + Math.sin(t * 1.4 + i) * .8 + (i % 3) * 1.6, -320 + u * 75 + (M.hash(i, 93) - .5) * 28];
      const qb = MZ.proj(R.w.cam, wp); if (!qb.on) continue;
      const sc = Math.max(6.5, Math.min(17.5, 2.4 * qb.k / 200)), fl = Math.sin(t * 5.6 + i * 1.15) * sc * .46;
      const ba = (.75 + .22 * Math.sin(t * 2 + i)) * al;
      c.strokeStyle = `rgba(255,250,236,${ba.toFixed(3)})`; c.lineWidth = Math.max(1.6, sc * .19);
      c.beginPath(); c.moveTo(qb.x - sc, qb.y - fl); c.quadraticCurveTo(qb.x - sc * .42, qb.y - Math.abs(fl) * .45 - sc * .28, qb.x, qb.y);
      c.quadraticCurveTo(qb.x + sc * .42, qb.y - Math.abs(fl) * .45 - sc * .28, qb.x + sc, qb.y - fl * .85); c.stroke();
    }
    c.restore();
    // 3. 山谷破雾金尘光粒
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 18; i++) {
      const wx = -22 + M.hash(i, 95) * 38 + Math.sin(t * .4 + i) * 1.5, wy = 10.2 + M.hash(i, 96) * 8 + ((t * .25 + M.hash(i, 97)) % 1) * 2.5, wz = -125 + M.hash(i, 98) * 45;
      const qm = MZ.proj(R.w.cam, [wx, wy, wz]); if (!qm.on) continue;
      const mr = Math.max(1.2, .055 * qm.k), ma = (.28 + .25 * Math.sin(t * 2.5 + i * 1.9)) * al;
      c.fillStyle = `rgba(255,232,165,${ma.toFixed(3)})`; c.beginPath(); c.arc(qm.x, qm.y, mr, 0, M.TAU); c.fill();
    }
    c.restore();
  };
  MZ.X.render(ctx, R.w, { ...ro, dof: t > b74 + 4 ? { d: Math.hypot(cp[0] - H[0], cp[1] - H[1], cp[2] - H[2]), r: 2.5, k: M.smooth(b74 + 4, b74 + 6, t), far: 900 } : null, overlay: valleyOvr });
  MZ.finish(ctx);
};
MZ.S.nextDawn = walkShot; MZ.S.nextPass = walkShot;

// bar80：她摊开的掌心特写，莲纹还在，淡淡发光；她看着它笑了
const twistTo = (VM, side, upW, k = 1) => {
  const T = MZ.X.THREE, h = MZ.prop.hand(VM, side), lo = VM.bones[side + 'LowerArm'], el = lo.getWorldPosition(new T.Vector3()), ax = h.p.clone().sub(el).normalize();
  const U = new T.Vector3(...upW), a = h.u.clone().addScaledVector(ax, -h.u.dot(ax)).normalize(), b = U.addScaledVector(ax, -U.dot(ax)).normalize(), ang = Math.atan2(ax.dot(new T.Vector3().crossVectors(a, b)), a.dot(b)) * k;
  const q = new T.Quaternion().setFromAxisAngle(ax, ang), wq = lo.getWorldQuaternion(new T.Quaternion()), pq = lo.parent.getWorldQuaternion(new T.Quaternion());
  lo.quaternion.copy(pq.invert().multiply(q.multiply(wq))); lo.updateMatrixWorld(true); VM.vrm.humanoid.update(); VM.root.updateMatrixWorld(true);
};
MZ.S.nextPalms = (ctx, s, M) => {
  const t = s.t, X = MZ.X, TH = X.THREE, R = MZ.river, VM = MZ.V, PR = MZ.prop, b80 = M.ref('bar80'), b82 = M.ref('bar82'); begin(M, true);
  const up = M.smooth(b80 - .4, b80 + 1.1, t), sm = M.smooth(b80 + 2.0, b80 + 3.2, t);
  // 掌心抬到胸前偏内，前臂旋外、手指轻舒微散如兰（芊芊玉手），机位 3/4 侧前入画避免手指直指镜头造成透视缩短
  const pose = (tt) => { const u = M.smooth(b80 - .9, b80 + 1.1, tt), m = M.smooth(b80 + 2.0, b80 + 3.2, tt), fb = VM.fingers('left', [3, 6, 11, 15], 4);
    fb.leftHand = [6, -24, -4]; fb.leftIndexProximal[1] += 4; fb.leftRingProximal[1] -= 3; fb.leftLittleProximal[1] -= 7;
    return { ...VM.P.stand, pos: [X1, deck(X1), ZW], rotY: Math.PI / 2 + .25, bones: { ...VM.P.stand.bones, ...fb, neck: [12, 4, 0], head: [14 - 4 * m, 2, 0] },
      arms: { left: { t: LP([.20, .82, .05], [-.02, 1.13, .29], u), pole: [.65, -.95, -.25], roll: 0 } }, expr: { relaxed: .35 * (1 - m) + .2 * m, happy: .42 * m, blink: MZ.blink(tt, 7) } }; };
  VM.at(t, b80, pose, 'seg6palm'); VM.expose(.75, [1.03, .99, .96]);
  if (up > .01) twistTo(VM, 'left', [0, -1, 0], up);
  VM.slenderHand('left', 1);
  PR.markAt(VM, 'left', { k: up * (.9 + .1 * Math.sin(t * 2.2)) });   // 和「掌心刻」那镜同一个印记、同样大小
  const h = PR.hand(VM, 'left'), palm = h.p.clone().addScaledVector(h.f, .05).addScaledVector(h.u, -.02), face = VM.bones.head.getWorldPosition(new TH.Vector3()).add(new TH.Vector3(0, .07, 0));
  const side = new TH.Vector3(Math.cos(Math.PI / 2 + .25), 0, -Math.sin(Math.PI / 2 + .25)), fwd = new TH.Vector3(Math.sin(Math.PI / 2 + .25), 0, Math.cos(Math.PI / 2 + .25));
  const tg = palm.clone().lerp(face, .08 + .40 * sm), cam = palm.clone().addScaledVector(fwd, .24 + .32 * sm).addScaledVector(side, .28 + .28 * sm).add(new TH.Vector3(0, .18 + .15 * sm, 0));
  R.cam([cam.x, cam.y, cam.z], [tg.x, tg.y, tg.z], 32 + 4 * sm);
  const ro = R.set('dawn', { t });
  const moteK = M.smooth(b82 - 1.6, b82 - .1, t);
  const palmOvr = moteK <= .01 ? null : (c) => {
    const mp = PR.mark.visible ? PR.mark.position : palm;
    c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 16; i++) {
      const ph = ((t - (b82 - 1.6)) * (.45 + .25 * M.hash(i, 41)) + M.hash(i, 42)) % 1;
      const wp = [mp.x + (M.hash(i, 43) - .5) * .04 + ph * (.06 + .05 * M.hash(i, 44)), mp.y + ph * (.22 + .12 * M.hash(i, 45)) + Math.sin(t * 3 + i) * .01, mp.z - ph * (.30 + .15 * M.hash(i, 46))];
      const q = MZ.proj(R.w.cam, wp); if (!q.on) continue;
      const al = Math.sin(ph * Math.PI) * moteK * .78, r = Math.max(1.8, .009 * q.k);
      const g = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, r * 2.6);
      g.addColorStop(0, `rgba(255,244,205,${al.toFixed(3)})`); g.addColorStop(.4, `rgba(255,190,90,${(al * .45).toFixed(3)})`); g.addColorStop(1, 'rgba(255,170,60,0)');
      c.fillStyle = g; c.beginPath(); c.arc(q.x, q.y, r * 2.6, 0, M.TAU); c.fill();
    }
    c.restore();
  };
  X.render(ctx, R.w, { ...ro, dof: { d: cam.distanceTo(palm.clone().lerp(face, sm)), r: 1.6, k: 1 }, overlay: palmOvr });
  MZ.finish(ctx);
};

// bar82 片尾：她站在桥栏边朝河面摊开带莲纹的手心，一缕金光自掌心化流落向河心、唤亮并牵引两盏纸莲灯并排漂远；随后镜头一路平顺升起俯瞰芒种田野与水乡，天上金线写片名与尾声题记
MZ.S.finale = (ctx, s, M) => {
  const t = s.t, R = MZ.river, VM = MZ.V, PR = MZ.prop, b82 = M.ref('bar82'), end = M.ref('end'), L = S6.lan; begin(M, true);
  const PX = .72, PZ = -73.72, RY = Math.PI + .22;
  const pose = (tt) => {
    const ext = 1 - M.ease.inOut2(M.smooth(b82 + 2.4, b82 + 4.1, tt)), fb = VM.fingers('left', [6, 9, 13, 17].map(v => v * ext + 14 * (1 - ext)), 6 * ext + 12 * (1 - ext));
    fb.leftHand = [6 * ext, -18 * ext, -4 * ext];
    return { ...VM.P.stand, pos: [PX, deck(PX), PZ], rotY: RY, bones: { ...VM.P.stand.bones, ...fb, spine: [-2 + 4 * ext, 4 * ext, 0], neck: [12, 8 * ext, 0], head: [14, 10 * ext, 0] },
      arms: ext > .005 ? { left: { t: LP([.20, .82, .05], [.24, 1.24, .42], ext), pole: [.55, -.85, -.35], roll: 0 } } : undefined,
      look: [0, .5, -84], expr: { relaxed: .5, happy: .35, blink: MZ.blink(tt, 4) } };
  };
  const extend = 1 - M.ease.inOut2(M.smooth(b82 + 2.4, b82 + 4.1, t));
  VM.at(t, b82, pose, 'seg6fin'); VM.expose(.75, [1.03, .99, .96]);
  if (extend > .01) twistTo(VM, 'left', [0, -.72, -.69], extend);
  VM.slenderHand('left', extend);
  PR.markAt(VM, 'left', { k: extend * (.95 + .1 * Math.sin(t * 2.4)) });
  const a = Math.max(0, t - b82), arrive = M.smooth(b82 + .75, b82 + 1.85, t), pairDraw = M.ease.inOut2(M.smooth(b82 + .3, b82 + 2.8, t));
  const sepX = .36 - .09 * pairDraw;
  const p0 = MZ.lantern.float(a, { x: -sepX, z: -85.2, vz: -.35, seed: .21, spin: .2, s: .18 + .04 * arrive }), p1 = MZ.lantern.float(a, { x: sepX, z: -85.35, vz: -.35, seed: .63, spin: -.2, s: .22 });
  const k0 = .22 + .78 * arrive, k1 = .58 + .42 * arrive;
  L.place({ ...p0, k: k0 }, t); L.set(1, { ...p1, k: k1 }); L.commit();
  // 片尾一条不停顿、俯瞰无遮挡的路径：起点在桥上她左后方，同时收入摊开的发光掌心 + 落向河面的金色光流 + 桥下并排两盏莲灯，随后平稳升向黎明水乡全景
  const KF = [[b82, [.20, 11.60, -71.95, .15, 2.6, -83.6, 40]], [b82 + 4.6, [1.25, 16.5, -76.5, .0, 1.4, -89.5, 43]], [b82 + 9.8, [3.2, 31.0, -92.0, -4.0, 6.0, -310.0, 45.5]], [end, [5.0, 43.0, -104.0, -6.0, 9.0, -480.0, 46]]];
  const cr = (u) => { const n = KF.length, tt = M.clamp(u, KF[0][0], KF[n - 1][0]); let i = 0; while (i < n - 2 && tt > KF[i + 1][0]) i++;
    const P = (j) => KF[Math.max(0, Math.min(n - 1, j))][1], tk = tt;
    const f = (tk - KF[i][0]) / (KF[i + 1][0] - KF[i][0]), p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
    return p1.map((_, j) => .5 * (2 * p1[j] + (-p0[j] + p2[j]) * f + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * f * f + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * f * f * f)); };
  const [, , ct0, fov] = camAt(KF.map(([tk, v]) => [tk, v.slice(0, 3), v.slice(3, 6), v[6]]), t, M), cp = cr(t).slice(0, 3);
  R.cam(cp, ct0, fov);
  const palmW = PR.mark.visible ? PR.mark.position.clone() : PR.hand(VM, 'left').p.clone();
  const ro = R.set('dawn', { t, s6lan: true, lamps: [{ x: p0.x, y: .08, z: p0.z, k: .75 * k0 }, { x: p1.x, y: .08, z: p1.z, k: .75 * k1 }] });
  const finaleOvr = t > b82 + 3.4 ? null : (c) => {
    const uHead = M.ease.inOut2(M.smooth(b82 - .15, b82 + 1.35, t)), uTail = M.ease.in2(M.smooth(b82 + 1.05, b82 + 2.35, t));
    const fade = 1 - M.smooth(b82 + 1.9, b82 + 3.2, t), haloFade = 1 - M.smooth(b82 + 2.3, b82 + 3.4, t);
    if (haloFade <= .01) return;
    const P0 = [palmW.x, palmW.y, palmW.z], P3 = [p0.x, .16, p0.z], P1 = [P0[0] - .35, P0[1] + .55, P0[2] - 2.6], P2 = [P3[0] - .15, 3.2, P3[2] + 3.4];
    const bez = (u) => { const m = 1 - u; return [0, 1, 2].map(k => m * m * m * P0[k] + 3 * m * m * u * P1[k] + 3 * m * u * u * P2[k] + u * u * u * P3[k]); };
    c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    const N = 34, span = Math.max(.001, uHead - uTail);
    if (fade > .01 && span > .02) {
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 0; i < N; i++) {
          const f0 = i / N, f1 = (i + 1) / N, u0 = uTail + span * f0, u1 = uTail + span * f1;
          const q0 = MZ.proj(R.w.cam, bez(u0)), q1 = MZ.proj(R.w.cam, bez(u1));
          if (!q0.on || !q1.on) continue;
          const env = Math.sin(f0 * Math.PI) * fade;
          c.strokeStyle = `rgba(255,212,118,${((pass === 0 ? .24 : .72) * env).toFixed(3)})`;
          c.lineWidth = (pass === 0 ? 7.5 : 2.4) * (.55 + .45 * (1 - u0));
          c.beginPath(); c.moveTo(q0.x, q0.y); c.lineTo(q1.x, q1.y); c.stroke();
        }
      }
      for (let i = 0; i < 24; i++) {
        const uu = ((M.hash(i, 71) + (t - b82) * .42) % 1), u = uTail + span * uu;
        const b = bez(u), spr = .10 * Math.sin(u * Math.PI);
        const wp = [b[0] + Math.sin(t * 2.5 + i * 2.1) * spr, b[1] + Math.cos(t * 2.1 + i) * spr * .7, b[2]];
        const q = MZ.proj(R.w.cam, wp); if (!q.on) continue;
        const al = Math.sin(uu * Math.PI) * fade * .85, r = Math.max(1.8, (3.2 + 2.5 * M.hash(i, 72)) * (1 - .35 * u));
        const g = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, r * 2.5);
        g.addColorStop(0, `rgba(255,246,208,${al.toFixed(3)})`); g.addColorStop(.4, `rgba(255,194,95,${(al * .45).toFixed(3)})`); g.addColorStop(1, 'rgba(255,170,60,0)');
        c.fillStyle = g; c.beginPath(); c.arc(q.x, q.y, r * 2.5, 0, M.TAU); c.fill();
      }
      const qP = MZ.proj(R.w.cam, P0), palmGlow = (1 - uTail) * fade;
      if (qP.on && palmGlow > .02) { const gr = 28 * palmGlow, g = c.createRadialGradient(qP.x, qP.y, 0, qP.x, qP.y, gr); g.addColorStop(0, `rgba(255,240,185,${(.62 * palmGlow).toFixed(3)})`); g.addColorStop(1, 'rgba(255,190,90,0)'); c.fillStyle = g; c.beginPath(); c.arc(qP.x, qP.y, gr, 0, M.TAU); c.fill(); }
    }
    if (arrive > .02) {
      const w0 = MZ.proj(R.w.cam, [p0.x, .04, p0.z]), w1 = MZ.proj(R.w.cam, [p1.x, .04, p1.z]);
      if (w0.on) MZ.rippleRings(c, w0.x, w0.y, w0.k * 1.4, (t - (b82 + .75)) * .8, 3, '255,218,140');
      if (w0.on && w1.on) {
        const mx = (w0.x + w1.x) / 2, my = (w0.y + w1.y) / 2, mr = Math.max(28, Math.hypot(w1.x - w0.x, w1.y - w0.y) * 1.55);
        const bg = c.createRadialGradient(mx, my, 0, mx, my, mr);
        bg.addColorStop(0, `rgba(255,220,145,${(.32 * arrive * haloFade).toFixed(3)})`); bg.addColorStop(1, 'rgba(255,180,90,0)');
        c.fillStyle = bg; c.beginPath(); c.arc(mx, my, mr, 0, M.TAU); c.fill();
      }
    }
    c.restore();
  };
  MZ.X.render(ctx, R.w, { ...ro, overlay: finaleOvr });
  MZ.finish(ctx);
};
})();
