// shots_seg1.js —— 第 1 段：引子（一镜到底）、片头、主歌一
(() => {
const MZ = window.MZ;
const V = (x, y, z) => [x, y, z], LP = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
// 机位关键帧插值：keys = [[t, pos, target, fov], …]，段内 inOut3（每段起停都缓）；视线按角度转（X.lerpCam），不直接插注视点
function camAt(keys, t, M) {
  if (t <= keys[0][0]) return keys[0];
  for (let i = 0; i < keys.length - 1; i++) { const a = keys[i], b = keys[i + 1]; if (t <= b[0]) { const k = M.ease.inOut3(M.clamp((t - a[0]) / (b[0] - a[0]))), [p, q] = MZ.X.lerpCam(a[1], a[2], b[1], b[2], k); return [t, p, q, a[3] + (b[3] - a[3]) * k]; } }
  return keys[keys.length - 1];
}
MZ.camAt = camAt;
// 她（VRM 模型）站在河埠头第 6 级（离水 9 厘米），面朝河（+x）。放灯后安坐到第 5 级石阶（k=4），捡起石阶上的旧信轻凑火盆高处引燃（手距火苗留足安全距离），静看余烬飘向柳梢
const HER = V(-13.15, .078, -4.0), DROP = V(-12.5, .02, -4.12), BRZ = V(-13.10, .085, -3.45), LGND = V(-13.08, .096, -3.72);
MZ.HER = HER;
const blink = (t, seed = 0) => { const per = 3.3 + (seed % 3) * .45, u = ((t + seed * 1.7) % per + per) % per; return u < .09 ? u / .09 : u < .24 ? 1 - (u - .09) / .15 : 0; };
MZ.blink = blink;
// 序幕安稳垂裙：加大裙摆弹簧阻尼并在站立/落座期夹住侧后片张角、前片 standing 期夹角，确保不被夜风吹开
const lockPrologueSkirt = () => { const VM = MZ.V, sb = VM.vrm && VM.vrm.springBoneManager; if (!sb) return;
  for (const j of sb.joints) if (/skirt/i.test(j.bone.name)) { j.settings.stiffness *= 7; j.settings.dragForce = .96; j.settings.gravityPower += 1.6; } };
const clampPrologueSkirt = (sitK) => { const VM = MZ.V, T = VM.THREE; if (!VM.skirt) return [];
  const down = new T.Vector3(0, -1, 0), saved = [];
  for (const c of VM.skirt) {
    if (sitK >= .18 && c.part === 'Front') continue;
    const lim = (c.part === 'Front' ? 18 : 11) * Math.PI / 180;
    for (const [j, ch] of [[c.j1, c.j2], [c.j2, c.je]]) {
      j.updateWorldMatrix(true, false); ch.updateWorldMatrix(true, false);
      const pj = j.getWorldPosition(new T.Vector3()), d = ch.getWorldPosition(new T.Vector3()).sub(pj).normalize(), a = d.angleTo(down);
      if (a <= lim) continue;
      saved.push([j, j.quaternion.clone()]);
      const q = new T.Quaternion().setFromAxisAngle(new T.Vector3().crossVectors(d, down).normalize(), a - lim), wq = j.getWorldQuaternion(new T.Quaternion()), pq = j.parent.getWorldQuaternion(new T.Quaternion());
      j.quaternion.copy(pq.invert().multiply(q.multiply(wq))); j.updateMatrixWorld(true);
    }
  }
  return saved;
};
const LEG = [.3525, .4032], HIPJ = [.0722, -.0387, .0013];
const legIK = (J, A, pitch = 0) => {
  const dx = A[0] - J[0], dy = A[1] - J[1], dz = A[2] - J[2];
  const Ls = Math.min(Math.hypot(dy, dz), (LEG[0] + LEG[1]) * .9995), a = LEG[0], b = LEG[1];
  const knee = Math.PI - Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - Ls * Ls) / (2 * a * b))));
  const th = Math.atan2(dz, -dy) + Math.acos(Math.max(-1, Math.min(1, (a * a + Ls * Ls - b * b) / (2 * a * Ls))));
  const R = 180 / Math.PI, roll = Math.atan2(dx, Math.hypot(dy, dz)) * R;
  return { up: [-th * R, 0, roll], lo: [knee * R, 0, 0], ft: [pitch + th * R - knee * R, 0, -roll] };
};
const poseAt = (M, t, T) => {   // 从容匀速：捧灯 → 俯身放灯 → 匀速安坐第 5 级石阶（双膝并拢、双脚踏第 6 级） → 拾起地上旧信 → 手持上角举于火盆高处安全引燃 → 早松手落入盆中并抬头看火星
  const V = MZ.V, steady = (a, b, x) => { const u = M.clamp((x - a) / (b - a)); return .65 * u + .35 * u * u * (3 - 2 * u); };
  const bend = M.ease.inOut2(M.smooth(T.l4 - .05, T.l4 + .85, t)) * (1 - M.ease.inOut2(M.smooth(T.tPut, T.tPut + .85, t)));
  const sitK = steady(T.tSit0, T.tSit1, t);
  const toPick = steady(T.tPick - .62, T.tPick, t), toHold = steady(T.tPick, T.tHoldArm, t), toRest = steady(T.tDrop + .32, T.tDrop + 1.55, t);
  const reachW = toPick * (1 - toRest * .7), holdW = toHold * (1 - toRest), gazeUp = steady(T.tDrop + .4, T.tAsh + 1.6, t);
  let P = V.mix(V.P.hold, V.P.bend, bend);
  if (sitK > 0) {
    const sitP = { hips: [0, .505, -.30], bones: { ...V.P.stand.bones, hips: [0, 0, 0], spine: [9 + 6 * reachW + 8 * holdW - 7 * gazeUp, -8 + 1 * gazeUp - 5 * reachW - 11 * holdW, 0], chest: [6 + 4 * reachW + 6 * holdW - 5 * gazeUp, -6 + .5 * gazeUp - 4 * reachW - 9 * holdW, 0], upperChest: [2 + 2 * holdW, -2 - 4 * holdW, 0],
      neck: [4 - 16 * gazeUp, -8 * (1 - gazeUp) - 4 * holdW, 0], head: [10 - 24 * gazeUp, -10 * (1 - gazeUp) - 4 * holdW, 0],
      leftUpperLeg: [-94, -5.5, 2], rightUpperLeg: [-94, 5.5, -2], leftLowerLeg: [78, 0, 0], rightLowerLeg: [78, 0, 0], leftFoot: [16, 0, 0], rightFoot: [16, 0, 0] } };
    P = V.mix(P, sitP, sitK);
  }
  if (bend > .001 || sitK > .001) {
    const hp = P.hips || [0, V.hips0 ? V.hips0.y : .8981, 0];
    const ax = .0722 + (.055 - .0722) * sitK, ay = .1046 + (.109 - .1046) * Math.max(bend, sitK), az = -.032;
    const lk = legIK([hp[0] + HIPJ[0], hp[1] + HIPJ[1], hp[2] + HIPJ[2]], [ax, ay, az], 0);
    const rk = legIK([hp[0] - HIPJ[0], hp[1] + HIPJ[1], hp[2] + HIPJ[2]], [-ax, ay, az], 0);
    P.bones.leftUpperLeg = lk.up; P.bones.leftLowerLeg = lk.lo; P.bones.leftFoot = lk.ft;
    P.bones.rightUpperLeg = rk.up; P.bones.rightLowerLeg = rk.lo; P.bones.rightFoot = rk.ft;
  }
  const hA = V.P.hold.arms, rel = steady(T.tPut - .2, T.tPut + .4, t);
  const lerpA = (a, b, k) => ({ t: LP(a.t, b.t, k), pole: LP(a.pole, b.pole, k), roll: a.roll + (b.roll - a.roll) * k });
  const armLan = { left: { t: hA.left.t.map((v, k) => v + ([.08, .3, .52][k] - v) * bend), pole: [.5, -.6, -.5], roll: 70 - 30 * rel }, right: { t: hA.right.t.map((v, k) => v + ([-.08, .3, .52][k] - v) * bend), pole: [-.5, -.6, -.5], roll: 70 - 30 * rel } };
  const armLap = { left: { t: [.11, .52, .02], pole: [.42, -.5, -.6], roll: 12 }, right: { t: [-.11, .52, .02], pole: [-.42, -.5, -.6], roll: 12 } };
  const armPick = { left: { t: [.11, .52, .02], pole: [.42, -.5, -.6], roll: 12 }, right: { t: [-.28, .24, .03], pole: [-.48, -.2, -.7], roll: -16 } };
  const armHold = { left: { t: [.11, .53, .03], pole: [.42, -.5, -.6], roll: 14 }, right: { t: [-.52, .61, .05], pole: [-.55, -.25, -.65], roll: -20 } };
  const blendSit = (a, b, k) => lerpA(a, b, k);
  const rightSeat = blendSit(blendSit(blendSit(armLap.right, armPick.right, toPick), armHold.right, toHold), armLap.right, toRest);
  const leftSeat = blendSit(armLap.left, armHold.left, toHold * (1 - toRest));
  P.arms = { left: lerpA(armLan.left, leftSeat, sitK), right: lerpA(armLan.right, rightSeat, sitK) };
  const fLerp = (a, b, k) => { const o = {}; for (const n of Object.keys(a)) o[n] = LP(a[n], b[n], k); return o; };
  const handPose = (sd, pk) => fLerp(fLerp(V.hands(sd, 'cup'), V.hands(sd, 'relax'), rel), V.hands(sd, 'pinch'), pk);
  const pinR = steady(T.tPick - .18, T.tPick + .02, t) * (1 - steady(T.tDrop - .16, T.tDrop + .08, t));
  P.bones = { ...P.bones, ...handPose('left', 0), ...handPose('right', pinR) };
  if (sitK > .01) { P.drape = 'sit'; P.drapeK = sitK; }
  P.pos = HER; P.rotY = Math.PI / 2;
  const sad = .35 + .25 * M.smooth(T.l5 - .5, T.l5 + 1, t);
  P.expr = { blink: Math.max(blink(t, 1), T.closeEyes ? T.closeEyes(t) : 0), sad, relaxed: .18 + .12 * gazeUp };
  return P;
};
MZ.S.prologue = (ctx, s, M) => MZ.prologueAt(ctx, s, M, s.t);
MZ.prologueAt = (ctx, s, M, t) => {
  const R = MZ.river, VM = MZ.V, PR = MZ.prop, TH = VM.THREE, T0 = (r) => M.ref(r);
  const tLight = .55, tYou = M.word(1, '你'), b1 = T0('bar1'), l3 = T0('line3'), l4 = T0('line4'), l5 = T0('line5'), b6 = T0('bar6'), tDream = M.word(3, '梦'), tLong = M.word(3, '久');
  const steady = (a, b, x) => { const u = M.clamp((x - a) / (b - a)); return .65 * u + .35 * u * u * (3 - 2 * u); };
  const tPut = l4 + .90, tSit0 = 8.00, tSit1 = 9.15, tPick = 9.72, tHoldArm = 10.50, tIgn = 10.05, tDrop = 10.95, tAsh = 12.15;
  const TT = { l4, l5, tPut, tSit0, tSit1, tPick, tHoldArm, tIgn, tDrop, tAsh };
  if (VM.root.parent !== R.w.sc) R.w.sc.add(VM.root); VM.root.visible = true; PR.into(R.w.sc); PR.brazier.visible = true; PR.pin.visible = false; PR.mark.visible = false;
  lockPrologueSkirt();
  VM.at(t, 0, (tt) => poseAt(M, tt, TT), 'prologue');
  const sitK = steady(tSit0, tSit1, t);
  const _skSaved = clampPrologueSkirt(sitK);
  try {
    // 灯：在两手中间 → 放到水面 → 漂
    const lh = VM.bones.leftHand.getWorldPosition(new TH.Vector3()), rh = VM.bones.rightHand.getWorldPosition(new TH.Vector3()), hc = lh.clone().add(rh).multiplyScalar(.5);
    const fl = (tt) => MZ.lantern.float(Math.max(0, tt - tPut), { x: DROP[0], z: DROP[2], vx: .3, vz: -.5, spin: .45, seed: 3, s: .16 });
    const inHand = [hc.x + .05, hc.y + .02, hc.z], land = M.ease.inOut2(M.clamp((t - (tPut - .45)) / .45));
    let LP = t < tPut ? inHand.map((v, k) => v + (DROP[k] - v) * land) : (() => { const f = fl(t); return [f.x, f.y, f.z]; })();
    const lit = M.smooth(tLight - .1, tLight + .35, t) * (.75 + .25 * M.smooth(tYou - .05, tYou + .45, t));   // 点着，唱到「你」灯焰缓缓旺起来（不闪）
    const yaw = t < tPut ? 0 : fl(t).yaw || 0;
    R.hero.place({ x: LP[0], y: LP[1], z: LP[2], k: lit, s: .16, yaw }, t);
    // 火盆：安坐时左前已燃旺炭火；旧信安稳平放第 5 级石阶（k=4）旁，坐下拾起后手持上角在火盆高处安全引燃，手指始终距火苗 ~35cm，余纸提前松手落入火盆燃尽
    const brz = (.55 + .45 * M.smooth(l4 + .1, l4 + .95, t)) * (1 + .12 * M.smooth(tIgn - .2, tIgn + .4, t) * (1 - M.smooth(tAsh, tAsh + 1.2, t)));
    PR.setBrazier(BRZ, brz, t, M);
    const burnP = M.clamp((t - tIgn) / (tAsh - tIgn)), showL = burnP < 1;
    const lift = steady(tPick, tPick + .62, t), dropK = M.ease.in2(M.smooth(tDrop, tDrop + .42, t));
    PR.letter.visible = showL; PR.letter.scale.set(1, 1, 1);
    if (showL) {
      const pGnd = new TH.Vector3(...LGND), pPinch = rh.clone().add(new TH.Vector3(.01, -.115, .02)), pDrop = new TH.Vector3(BRZ[0], BRZ[1] + .18, BRZ[2]);
      const qGnd = new TH.Quaternion().setFromEuler(new TH.Euler(-Math.PI / 2, 0, .05)), qHold = new TH.Quaternion().setFromEuler(new TH.Euler(.14, Math.PI / 2, -.16 + .02 * Math.sin(t * 1.1))), qDrop = new TH.Quaternion().setFromEuler(new TH.Euler(-Math.PI / 2, 0, .55));
      PR.letter.position.copy(pGnd).lerp(pPinch, lift).lerp(pDrop, dropK);
      PR.letter.quaternion.copy(qGnd).slerp(qHold, lift).slerp(qDrop, dropK);
      PR.letterM.uniforms.uBurn.value = burnP; PR.letterM.uniforms.uT.value = t; PR.letterM.uniforms.uLit.value.setRGB(.24 + .28 * lit + .65 * brz, .20 + .20 * lit + .40 * brz, .18 + .12 * lit + .16 * brz);
    }
    // 机位：前段只单向往后上方平稳拉开（不往复推拉）；叠化后平稳构图映出她安坐石阶、拾信烧纸与左下炭火盆，再仰向柳枝
    const part2 = s.params && (s.params.phase === 'float' || s.params.phase === 'ash');
    const keys1 = [
      [0, V(-12.05, 1.46, -3.35), V(-13.0, 1.50, -4.0), 34],
      [b1 - .05, V(-12.00, 1.48, -3.28), V(-13.0, 1.50, -4.0), 34.5],
      [b1 + 1.8, V(-11.15, 1.80, -1.10), V(-11.6, 1.15, -6.8), 41],
      [l3 + 1.4, V(-10.25, 2.15, .80), V(-8.2, .15, -13.5), 45],
      [l4 + .5, V(-10.00, 2.25, 1.20), V(-8.0, .10, -14.0), 46],
    ];
    const keys2 = [
      [l4 - .3, V(-11.25, 1.32, -2.05), V(-13.02, .56, -3.85), 42],
      [l5 + .25, V(-11.30, 1.24, -2.02), V(-13.18, .50, -3.72), 42],
      [l5 + 2.40, V(-11.52, 1.48, -1.98), V(-13.22, .80, -3.70), 44],
      [b6, V(-11.80, 2.40, -1.60), V(-14.00, 5.00, -6.20), 48],
    ];
    let [, cp, ct, fov] = MZ.camAt(part2 ? keys2 : keys1, t, M);
    const follow = M.smooth(tPut + .15, tPut + .65, t) * (1 - M.smooth(tPut + .9, tPick - .1, t));
    if (part2 && follow > 0) { const f = fl(t), cq = [f.x + 1.45, 1.02, f.z + 2.25], tq = [f.x - .2, .12, f.z - .6]; cp = cp.map((v, k) => v + (cq[k] - v) * follow * .35); ct = ct.map((v, k) => v + (tq[k] - v) * follow * .65); fov = fov + (42 - fov) * follow * .35; }
    R.cam(cp, ct, fov);
    // 模型曝光：灯在手里离脸近时压暗，灯走远了只剩月光和火盆暖照（克制补光以免浅裙过曝）
    const near = t < tPut ? 1 : 1 - M.smooth(tPut, tPut + 1.5, t);
    VM.expose(.23 + .17 * (1 - near) * (1 - brz * .65) + .05 * brz * (1 - near)); VM.rim([.45, .6, 1], .48);
    const ro = R.set('night', { t, lamps: [{ x: LP[0], y: .08, z: LP[2], k: lit }, ...(brz > .01 ? [{ x: BRZ[0], y: .32, z: BRZ[2], k: brz * .72 }] : [])] });
    ro.exp = (ro.exp ?? 1) * (1 - .17 * M.smooth(8.8, 9.05, t) * (1 - M.smooth(9.3, 10.2, t)));   // 9 秒镜头转回主路径时月下的雾涌进画面：压一点再缓放
    R.hero.front(R.w.cam);
    MZ.X.render(ctx, R.w, { ...ro, overlay: (c) => {
      // 「梦」：一片石榴花瓣落进月影；「久」：涟漪把月影揉碎
      if (t > tDream - 1.2 && t < tLong + 2.6) { const k = M.clamp((t - (tDream - 1.2)) / 1.2), PW = [-8.806, 0, -6.894], s0 = 1 / 155;
        const pf = MZ.proj(R.w.cam, [PW[0] + .39 * (1 - k) + .09 * Math.sin(t * 3), 1.68 * (1 - k * k), PW[2]]), pw = MZ.proj(R.w.cam, [PW[0] + .013 * Math.sin(t * 2), 0, PW[2]]);
        if (k < 1) { if (pf.on) MZ.petal2D(c, pf.x, pf.y, 14 * pf.k * s0, t * 2.2, 1); } else if (pw.on) MZ.petal2D(c, pw.x, pw.y, 12 * pw.k * s0, .4, Math.max(0, 1 - (t - tLong) / 2.4));
        if (pw.on && t > tDream) MZ.rippleRings(c, pw.x, pw.y, 900 * pw.k * s0, t - tDream, 2, '230,235,255'); if (pw.on && t > tLong) MZ.rippleRings(c, pw.x, pw.y, 2400 * pw.k * s0, t - tLong, 4, '240,240,255'); }
      if (t > tPut - .1 && t < tPut + 3) { const w0 = MZ.proj(R.w.cam, DROP); MZ.rippleRings(c, w0.x, w0.y, w0.k, t - tPut + .05, 3, '255,210,150'); }
      // 火盆炭火暖晕与飞升细火星（t >= l4 起在画面左侧随火苗跳动）
      if (brz > .02) {
        const qb = MZ.proj(R.w.cam, [BRZ[0], BRZ[1] + .28, BRZ[2]]);
        if (qb.on) { c.save(); c.globalCompositeOperation = 'lighter'; const fr = Math.max(24, .28 * qb.k), g = c.createRadialGradient(qb.x, qb.y, 0, qb.x, qb.y, fr);
          const pulse = .85 + .15 * Math.sin(t * 9.5);
          g.addColorStop(0, `rgba(255,215,130,${(.42 * brz * pulse).toFixed(3)})`); g.addColorStop(.35, `rgba(255,120,40,${(.24 * brz * pulse).toFixed(3)})`); g.addColorStop(1, 'rgba(255,80,20,0)');
          c.fillStyle = g; c.beginPath(); c.arc(qb.x, qb.y, fr, 0, Math.PI * 2); c.fill(); c.restore(); }
        const bpts = []; for (let i = 0; i < 12; i++) { const ph = (t * (.75 + .45 * M.hash(i, 81)) + M.hash(i, 82)) % 1, spx = BRZ[0] + (M.hash(i, 83) - .5) * .18 + Math.sin(t * 4 + i) * .03, spy = BRZ[1] + .25 + ph * .48, spz = BRZ[2] + (M.hash(i, 84) - .5) * .18 + Math.cos(t * 3.5 + i) * .03;
          const qs = MZ.proj(R.w.cam, [spx, spy, spz]); if (!qs.on) continue;
          bpts.push({ x: qs.x, y: qs.y, r: Math.max(.9, (.004 + .005 * M.hash(i, 85)) * qs.k), a: Math.sin(ph * Math.PI) * brz * .75, h: M.hash(i, 86) }); }
        MZ.ashEmbers(c, M, bpts, t);
      }
      // 信纸被炭火点着后升起的火星（锚在火盆正上方燃角处，粒子轻巧）
      if (t > tIgn) { const pts = [], lp0 = new TH.Vector3(BRZ[0], .42, BRZ[2] - .03); for (let i = 0; i < 32; i++) { const bt = tIgn + M.hash(i, 5) * Math.min(t - tIgn, 3.4), age = t - bt; if (age < 0) continue;
          const wp = [lp0.x + (M.hash(i, 6) - .5) * .08 + age * (.04 + .07 * M.hash(i, 7)), lp0.y + .06 + age * (.72 + .42 * M.hash(i, 8)) + Math.sin(age * 3 + i) * .035, lp0.z + (M.hash(i, 9) - .5) * .10 - age * (.14 + .12 * M.hash(i, 10))], q = MZ.proj(R.w.cam, wp);
          pts.push({ x: q.x, y: q.y, r: (.0035 + .0045 * M.hash(i, 10)) * q.k, a: Math.max(0, 1 - age / (2.2 + 1.5 * M.hash(i, 11))) * (.62 + .35 * Math.sin(age * 9 + i)), h: M.hash(i, 12) }); }
        MZ.ashEmbers(c, M, pts, t); }
    } });
    MZ.finish(ctx);
  } finally { for (let i = _skSaved.length - 1; i >= 0; i--) { const [j, q] = _skSaved[i]; j.quaternion.copy(q); j.updateMatrixWorld(true); } }
};
// 一片石榴花瓣（2D）：x, y 中心，r 大小，a 翻转相位，alpha
MZ.petal2D = (c, x, y, r, a, al) => { if (al <= .01) return; c.save(); c.globalAlpha *= al; c.translate(x, y); c.rotate(a * .7); c.scale(1, .45 + .55 * Math.abs(Math.cos(a)));
  const g = c.createRadialGradient(0, -r * .2, 0, 0, 0, r * 1.2); g.addColorStop(0, '#f0705a'); g.addColorStop(1, '#a8261c'); c.fillStyle = g; c.beginPath(); c.moveTo(0, r); c.bezierCurveTo(r * 1.1, r * .3, r * .9, -r * .9, 0, -r * .7); c.bezierCurveTo(-r * .9, -r * .9, -r * 1.1, r * .3, 0, r); c.fill(); c.restore(); };
// 火盆：一只三足小铜盆，盆里炭火（2D）
MZ.brazier = (ctx, M, x, y, R, t, k, amb = .3) => {   // k：炭火；amb：没点着时被旁边的灯照到多少
  const F = MZ.F; ctx.save(); ctx.translate(x, y); ctx.globalAlpha *= .35 + .65 * Math.max(k, amb * .6);
  for (const dx of [-.6, 0, .6]) { ctx.fillStyle = '#3a2a1e'; ctx.fillRect(dx * R - R * .05, -R * .25, R * .1, R * .25); }
  const bowl = new Path2D(); bowl.moveTo(-R, -R * .55); bowl.quadraticCurveTo(-R * .9, -R * .1, 0, -R * .15); bowl.quadraticCurveTo(R * .9, -R * .1, R, -R * .55); bowl.closePath();
  const g = ctx.createLinearGradient(0, -R * .6, 0, -R * .1); g.addColorStop(0, '#8a6a3a'); g.addColorStop(1, '#3a2716'); ctx.fillStyle = g; ctx.fill(bowl); ctx.strokeStyle = '#1e140d'; ctx.lineWidth = Math.max(.6, R * .03); ctx.stroke(bowl);
  ctx.fillStyle = '#2a1a12'; ctx.beginPath(); ctx.ellipse(0, -R * .55, R, R * .22, 0, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < 14; i++) { const a = M.hash(i, 31) * Math.PI * 2, rr = Math.sqrt(M.hash(i, 32)) * R * .85; F.glow(ctx, Math.cos(a) * rr, -R * .55 + Math.sin(a) * rr * .2, R * .18, `rgba(255,${Math.round(90 + 80 * M.noise(t * 2 + i))},30,1)`, k * (.6 + .4 * M.noise(t * 3 + i * 1.7))); }
  ctx.restore();
};
})();
// —— 开场一镜的后三段要用的 2D 零件 ——
(() => {
const MZ = window.MZ, TAU = Math.PI * 2;
// 水中幻影：一层人物，上下翻（倒影）、按行抖、银青色，k 显出多少，rip 0..1 涟漪把它揉碎
MZ.ghostInWater = (ctx, M, drawFn, wx, wy, k, rip, t) => {
  if (k <= .01) return;
  const A = M.layer('ghost'), a = A.getContext('2d'); a.save(); M.resetTransform(a); a.clearRect(0, 0, M.W, M.H); drawFn(a); a.restore();
  const B = M.layer('ghost2'), b = B.getContext('2d'); b.save(); M.resetTransform(b); b.globalCompositeOperation = 'copy'; b.drawImage(A, 0, 0, M.W, M.H);
  b.globalCompositeOperation = 'source-in'; b.fillStyle = 'rgb(16,20,34)'; b.fillRect(0, 0, M.W, M.H); b.restore();   // 月光路里的深色人影（亮底上的暗影才认得出）
  ctx.save(); M.resetTransform(ctx); const rows = 70, top = wy - 320;
  for (let i = 0; i < rows; i++) {   // 倒影：第 i 行取原图从水线往上第 i 行，上下翻，按行抖；涟漪时抖得大、碎成一段段
    const y0 = wy + i * 320 / rows, src = wy - (i + 1) * 320 / rows, d = Math.sin(i * .9 + t * 3.1) * (1.5 + i * .05) + rip * Math.sin(i * 1.7 - t * 9) * (6 + 40 * rip) * (i % 3 === 0 ? 1.6 : 1);
    ctx.globalAlpha = k * (1 - rip * .85) * (.82 - .5 * i / rows) * (rip > .1 && (i + Math.floor(t * 12)) % 4 === 0 ? .3 : 1);
    ctx.save(); ctx.translate(d, y0 + 320 / rows); ctx.scale(1, -1); ctx.drawImage(B, 0, Math.max(0, src) * M.SC, B.width, 320 / rows * M.SC, 0, 0, M.W, 320 / rows); ctx.restore();
  }
  ctx.restore();
};
// 涟漪圈：水面上一圈圈扩开的亮环（投影成椭圆）；age 秒
MZ.rippleRings = (ctx, x, y, kpm, age, n = 3, col = '255,240,210') => {   // kpm：这里每米多少像素
  for (let i = 0; i < n; i++) { const a = age - i * .3; if (a <= 0) continue; const r = (.06 + .32 * Math.sqrt(a)) * kpm, al = Math.max(0, 1 - a / 2.2) * (.5 - i * .12);
    if (al <= 0) continue; ctx.save(); ctx.globalAlpha = al; ctx.strokeStyle = `rgba(${col},1)`; ctx.lineWidth = 1.3; ctx.beginPath(); ctx.ellipse(x, y, r, r * .24, 0, 0, TAU); ctx.stroke(); ctx.restore(); }
};
// 烧着的信：一张宣纸，火线从一角往对角烧过去，烧过的地方卷黑、碎成灰；p 0..1 烧到哪
MZ.burningLetter = (ctx, M, x, y, w, h, p, t, ang = 0) => {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
  const edge = (u) => -w * .6 + (w * 1.9) * p + Math.sin(u * 9 + t * 7) * w * .05;   // 火线位置（沿对角）
  const paper = new Path2D(); paper.moveTo(-w / 2, -h / 2); for (let i = 0; i <= 10; i++) paper.lineTo(-w / 2 + w * i / 10, -h / 2 + Math.sin(i * 2.3) * 1.2); paper.lineTo(w / 2, h / 2); paper.lineTo(-w / 2, h / 2); paper.closePath();
  ctx.save(); ctx.clip(paper);
  ctx.fillStyle = '#efe3c8'; ctx.fillRect(-w / 2, -h / 2, w, h);
  ctx.fillStyle = 'rgba(40,30,25,.55)'; for (let r = 0; r < 6; r++) for (let c = 0; c < 9; c++) if (M.hash(r * 9 + c, 77) > .25) ctx.fillRect(w * .32 - r * w * .13, -h * .4 + c * h * .09, w * .05, h * .06);   // 竖排的字（只是墨点，看不清内容）
  ctx.globalCompositeOperation = 'destination-out'; ctx.beginPath(); ctx.moveTo(-w, -h); for (let i = 0; i <= 12; i++) { const u = i / 12; ctx.lineTo(edge(u) - w * .5 + u * w, -h / 2 + u * h * 1.5 - h * .25); } ctx.lineTo(-w, h); ctx.closePath(); ctx.fill();   // 烧掉的部分没了
  ctx.globalCompositeOperation = 'source-over';
  for (let i = 0; i <= 12; i++) { const u = i / 12, ex = edge(u) - w * .5 + u * w, ey = -h / 2 + u * h * 1.5 - h * .25; ctx.fillStyle = 'rgba(30,18,12,.85)'; ctx.beginPath(); ctx.arc(ex + w * .04, ey, w * .06, 0, TAU); ctx.fill(); }   // 焦边
  ctx.restore();
  if (p > 0 && p < 1) for (let i = 0; i <= 12; i++) { const u = i / 12, ex = edge(u) - w * .5 + u * w, ey = -h / 2 + u * h * 1.5 - h * .25;   // 火线
    MZ.F.glow(ctx, ex, ey, w * .16, 'rgba(255,150,50,.95)', .8); MZ.F.glow(ctx, ex, ey - w * .08, w * .22 * (.6 + .4 * M.noise(t * 8 + i)), 'rgba(255,200,90,.8)', .6); }
  ctx.restore();
};
// 纸灰火星：从 (x0,y0) 往上飘，按世界投影后的屏幕坐标画；带火星的先亮后灭，灰片翻着飘
MZ.ashEmbers = (ctx, M, pts, t) => {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const q of pts) { if (q.a <= 0) continue; MZ.F.glow(ctx, q.x, q.y, q.r * 3, `rgba(255,${Math.round(140 + 60 * q.h)},60,1)`, q.a * .7); ctx.fillStyle = `rgba(255,${Math.round(200 + 50 * q.h)},150,${q.a})`; ctx.beginPath(); ctx.arc(q.x, q.y, Math.max(.6, q.r * .5), 0, TAU); ctx.fill(); }
  ctx.restore();
};
})();
// —— 片头：火星升天、夜空倒流成芒种黄昏（bar6–bar10）；航拍芒种田野飞向石桥（bar10–line6）——
(() => {
const MZ = window.MZ, V = (x, y, z) => [x, y, z], LP = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), camAt = (...a) => MZ.camAt(...a);
const HER = V(-13.15, .078, -4.0);
const embersAt = (M, R, t, born0, born1, n) => {   // 纸灰火星：持续往上飘，越高越淡、慢慢变成星点
  const pts = [];
  for (let i = 0; i < n; i++) { const bt = born0 + M.hash(i, 41) * (born1 - born0), age = t - bt; if (age < 0) continue;
    const wp = [HER[0] + .5 + (M.hash(i, 42) - .5) * .4 - age * (.2 + .25 * M.hash(i, 43)) + Math.sin(age * .7 + i) * .3, HER[1] + .7 + age * (.6 + .5 * M.hash(i, 44)), HER[2] + (M.hash(i, 45) - .5) * .6 - age * (.2 + .2 * M.hash(i, 46))], q = MZ.proj(R.w.cam, wp);
    if (!q.on) continue; const life = 3.2 + 3 * M.hash(i, 47); pts.push({ x: q.x, y: q.y, r: Math.max(1.2, (.007 + .006 * M.hash(i, 48)) * q.k), a: Math.max(0, 1 - age / life) * (.55 + .45 * Math.sin(age * 7 + i)), h: M.hash(i, 49) }); }
  return pts;
};
MZ.S.skyTurn = (ctx, s, M) => {
  const t = s.t, R = MZ.river, b6 = M.ref('bar6'), b7 = M.ref('bar7'), b10 = M.ref('bar10');
  const keys = [[b6, V(-11.8, 2.4, -1.6), V(-14.0, 5.0, -6.2), 48], [b6 + 4.2, V(-9.0, 3.6, 3.0), V(-8.0, 26, -30), 52], [b10 + .6, V(-3.0, 24, 24), V(1.0, 2.0, -70), 53]];
  const [, cp, ct, fov] = MZ.camAt(keys, t, M); R.cam(cp, ct, fov);
  const k = M.ease.inOut2(M.clamp((t - b7) / (b10 - .4 - b7)));   // 夜 → 黄昏（时间倒流回那天傍晚）
  R.hero.place({ x: 0, y: -80, z: 0, k: 0, s: .2 }, t); const ro = R.set('night', { t, to: 'sunset', k });
  MZ.X.render(ctx, R.w, { ...ro, overlay: (c) => MZ.ashEmbers(c, M, embersAt(M, R, t, M.word(5, '烧'), b6 + 2.5, 140), t) });
  MZ.finish(ctx);
};
MZ.S.memoryFly = (ctx, s, M) => {
  const t = s.t, R = MZ.river, b10 = M.ref('bar10'), l6 = M.ref('line6'), pm = R.P.pome ? [R.P.pome.x, R.P.pome.y, R.P.pome.z] : [16, 0, -40];
  const keys = [[b10 - 1, V(-3.0, 24, 24), V(1.0, 2.0, -70), 53], [b10 + 4.5, V(8, 14, 6), V(4, 1, -60), 50], [l6 - .3, V(pm[0] - 5, pm[1] + 4.2, pm[2] + 9), V(pm[0], pm[1] + 3.2, pm[2]), 44]];
  const [, cp, ct, fov] = MZ.camAt(keys, t, M); R.cam(cp, ct, fov);
  R.hero.place({ x: 0, y: -80, z: 0, k: 0, s: .2 }, t); if (MZ.V.root) MZ.V.root.visible = false; if (MZ.prop.brazier) MZ.prop.brazier.visible = false; const ro = R.set('sunset', { t });
  MZ.X.render(ctx, R.w, { ...ro });
  MZ.finish(ctx);
};
// ===== 第 1 段（line6–11）：石榴枝头 → 落花擦过她的脸 → 麦田斗笠滑落 → 白发带亮成金 → 桥上撒下莲子 → 桥下涟漪 =====
// 这几镜的道具都挂在河湾里，默认隐藏：MZ.river.set(mood, { s1: { petals, ribbon, hat, seeds } }) 才显示（别的镜头调 set 时自动藏起来）
const S1 = MZ.s1 = {};
MZ.setup.push(async (M) => {
  const X = MZ.X, T = X.THREE, R = MZ.river, sc = R.w.sc, TAU = M.TAU;
  // 石榴花瓣：皱一点的橙红小瓣
  const ps = new T.Shape(); ps.moveTo(0, -.013); ps.bezierCurveTo(.017, -.009, .016, .012, 0, .017); ps.bezierCurveTo(-.016, .012, -.017, -.009, 0, -.013);
  const pg = new T.ShapeGeometry(ps, 6); { const a = pg.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i); a.setZ(i, (x * x + y * y) * 10 + .002 * Math.sin(x * 900) ); } pg.computeVertexNormals(); }
  const petals = S1.petals = new T.InstancedMesh(pg, new T.MeshStandardMaterial({ color: 0xd8331c, roughness: .55, side: T.DoubleSide, emissive: 0x6a1206, emissiveIntensity: .5 }), 96); petals.frustumCulled = false; sc.add(petals);
  // 他的白发带：系在最靠河那根枝梢上，两条带尾随风飘；uSw 一道余晖从结扫到带尾，uGlow 整条亮成金
  const tips = R.P.pomeTips; S1.tip1 = tips.reduce((b, q) => q.distanceTo(new T.Vector3(15.5, 5.34, -46)) < b.distanceTo(new T.Vector3(15.5, 5.34, -46)) ? q : b);
  S1.tip2 = tips.reduce((b, q) => q.x + .4 * Math.abs(q.y - 5) < b.x + .4 * Math.abs(b.y - 5) ? q : b);
  S1.ru = { uSw: { value: -1 }, uGlow: { value: 0 } };
  const rib = (() => { const P = [], UV = [], I = [], L = [], N = [];
    for (const [Ln, ph] of [[.62, 0], [.48, 2.1]]) { const o = P.length / 3; for (let i = 0; i <= 40; i++) { const s = i / 40; P.push(0, 0, 0, 0, 0, 0); UV.push(0, s, 1, s); L.push(Ln, ph, Ln, ph); N.push(0, 0, 1, 0, 0, 1); }
      for (let i = 0; i < 40; i++) { const a = o + i * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('aLp', new T.Float32BufferAttribute(L, 2)); g.setIndex(I); return g; })();
  const ribM = X.mat({ c: 0xf4f1ea, side: T.DoubleSide, rough: .35, key: 's1Ribbon', u: { ...R.u, ...S1.ru }, decl: 'uniform vec2 uWD; uniform float uSw, uGlow;' + R.GL, vdecl: 'attribute vec2 aLp;', rim: 0,
    vnorm: `float s = uv.y, L = aLp.x, ph = aLp.y; float g = .55 + .3*sin(uT*.8 + ph) + .15*sin(uT*1.7 + ph*2.);
      vec3 wd = normalize(vec3(uWD.x, 0., uWD.y)); vec3 sd = normalize(vec3(-uWD.y, 0., uWD.x)); float tw = sin(s*5. - uT*2.2 + ph)*.8*s; objectNormal = cos(tw)*wd - sin(tw)*sd;`,
    vert: `vec3 off = vec3(0., -s*L*(1. - .35*g*uWind*s), 0.) + wd*pow(s, 1.1)*L*(.7*g*uWind) + vec3(0., sin(s*L*6. - uT*4. + ph)*.04*s, 0.) + sd*sin(s*L*3.4 - uT*3. + ph*1.7)*.13*s*uWind + wd*sin(s*4. - uT*2.6 + ph)*.05*s;
      transformed = position + off + (cos(tw)*sd + sin(tw)*wd)*(uv.x - .5)*.02;`,
    color: 'dc = vec3(.93,.92,.88) * (.9 + .12*vn(vec2(vUvX.x*30., vUvX.y*6.)));',
    late: `{ vec3 Vd = normalize(vWP - cameraPosition); outgoingLight *= .5 + .5*smoothstep(uSw, uSw - .18, vUvX.y); outgoingLight += diffuseColor.rgb*uSunCol*pow(max(dot(Vd, uSunDir), 0.), 3.)*.3*smoothstep(uSw, uSw - .18, vUvX.y);
      float fib = .55 + .45*vn(vec2(vUvX.x*46., vUvX.y*3.)), lit = smoothstep(uSw, uSw - .18, vUvX.y), band = exp(-pow((vUvX.y - uSw)*7., 2.));
      outgoingLight = mix(outgoingLight, outgoingLight*vec3(1., .7, .32), lit*uGlow); outgoingLight += vec3(1., .62, .2)*fib*(lit*.75*uGlow + band*2.2*step(-.5, uSw)*(1. - .6*uGlow) + lit*.35); }` });
  const ribbon = S1.ribbon = new T.Group(); const rm = new T.Mesh(rib, ribM); rm.frustumCulled = false; ribbon.add(rm);
  const knot = new T.Mesh(new T.SphereGeometry(.012, 12, 8), new T.MeshStandardMaterial({ color: 0xeeeae0, roughness: .4 })); knot.scale.set(1.3, .8, 1); ribbon.add(knot);
  ribbon.position.copy(S1.tip2); sc.add(ribbon);
  // 麦田：割了一半（uCut）、麦束、田埂尽头的木桩和他的斗笠
  const FC = S1.field = { cut: [23, -47.3, 41, -41], post: [31.2, -41.35] };
  const cvs = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.wrapS = tx.wrapT = T.RepeatWrapping; return tx; };
  const straw = cvs(512, 256, (g, w, h) => { g.fillStyle = '#c99a52'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1400; i++) { const x = M.hash(i, 1) * w, l = 20 + M.hash(i, 2) * 90; g.strokeStyle = `rgba(${M.hash(i, 3) < .5 ? '120,80,30' : '240,205,130'},${.15 + .25 * M.hash(i, 4)})`; g.lineWidth = 1 + M.hash(i, 5) * 1.5; g.beginPath(); g.moveTo(x, M.hash(i, 6) * h); g.lineTo(x + (M.hash(i, 7) - .5) * 6, M.hash(i, 6) * h + l); g.stroke(); } });
  const weave = cvs(512, 256, (g, w, h) => { g.fillStyle = '#c4a065'; g.fillRect(0, 0, w, h); g.strokeStyle = 'rgba(95,65,30,.55)'; for (let y = 0; y < h; y += 7) { g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
    g.strokeStyle = 'rgba(250,225,170,.35)'; for (let x = 0; x < w; x += 5) { g.lineWidth = 1; g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } });
  const hat = S1.hat = new T.Group(), hatM = new T.MeshStandardMaterial({ map: weave, roughness: .85, side: T.DoubleSide });
  const hp = [[0, .165], [.014, .162], [.05, .125], [.15, .058], [.26, .01], [.278, 0], [.272, -.006], [.15, .046], [.05, .112], [0, .152]].map(([x, y]) => new T.Vector2(x, y));
  const hb = new T.Mesh(new T.LatheGeometry(hp, 56), hatM); hb.castShadow = true; hat.add(hb);
  const rimR = new T.Mesh(new T.TorusGeometry(.276, .006, 6, 56), new T.MeshStandardMaterial({ color: 0x4a3520, roughness: .8 })); rimR.rotation.x = Math.PI / 2; hat.add(rimR);
  // 不加顶珠：用户看成木桩尖从斗笠里露出来
  const fieldG = S1.fieldG = new T.Group(); fieldG.add(hat);
  const timberC = cvs(256, 512, (g, w, h) => { g.fillStyle = '#5b432c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 650; i++) { const x = M.hash(i, 91) * w, wd = 1 + M.hash(i, 92) * 3.5; g.fillStyle = `rgba(${M.hash(i, 93) < .5 ? '36,24,14' : '118,88,58'},${.14 + .22 * M.hash(i, 94)})`; g.fillRect(x, M.hash(i, 95) * h, wd, 30 + M.hash(i, 96) * 180); } for (let k = 0; k < 6; k++) { const kx = M.hash(k, 97) * w, ky = M.hash(k, 98) * h; g.strokeStyle = 'rgba(34,22,12,.38)'; g.lineWidth = 2; g.beginPath(); g.ellipse(kx, ky, 5 + 4 * M.hash(k, 99), 18 + 14 * M.hash(k, 100), .1, 0, TAU); g.stroke(); } });
  const timberB = cvs(256, 512, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); for (let i = 0; i < 650; i++) { const x = M.hash(i, 91) * w, wd = 1 + M.hash(i, 92) * 3.5; g.fillStyle = `rgba(${M.hash(i, 93) < .5 ? '20,20,20' : '225,225,225'},${.16 + .24 * M.hash(i, 94)})`; g.fillRect(x, M.hash(i, 95) * h, wd, 30 + M.hash(i, 96) * 180); } });
  const wood = new T.MeshStandardMaterial({ color: 0x4f3a26, roughness: .95 });
  const postM = new T.MeshStandardMaterial({ map: timberC, bumpMap: timberB, bumpScale: .018, roughness: .92 });
  const post = new T.Mesh(new T.CylinderGeometry(.044, .057, 1.3, 24), postM);
  const py = R.H(FC.post[0], FC.post[1]); post.position.set(FC.post[0], py + .62, FC.post[1]); post.rotation.z = .05; post.castShadow = true; fieldG.add(post); S1.postTop = new T.Vector3(FC.post[0] - .65 * Math.sin(.05), py + .62 + .65 * Math.cos(.05), FC.post[1]);   // 桩绕 z 转 +.05：顶往 −x 偏（原来写成 +x，斗笠偏到一边，桩从斗笠里戳出来）
  const sp = [[0, 0], [.125, 0], [.135, .05], [.105, .38], [.088, .46], [.1, .54], [.155, .74], [.14, .84], [.085, .93], [0, .98]].map(([x, y]) => new T.Vector2(x, y));
  const sheafG0 = 0; const sheafG = new T.LatheGeometry(sp, 64); { const a = sheafG.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), an = Math.atan2(z, x), r = Math.hypot(x, z); if (r < 1e-4) continue;
    const k = 1 + .07 * Math.sin(an * 23 + y * 4) + .04 * Math.sin(an * 51) + (y > .74 ? .3 * Math.max(0, Math.sin(an * 19 + y * 60)) * (y - .74) / .24 : 0) - (y < .05 ? .0 : 0); a.setX(i, x * k); a.setZ(i, z * k); } sheafG.computeVertexNormals(); }   // 一根根麦秆的起伏、顶上炸开的麦穗
  const NS = 16, sheaves = new T.InstancedMesh(sheafG, new T.MeshStandardMaterial({ map: straw, roughness: .8 }), NS), bands = new T.InstancedMesh(new T.TorusGeometry(.09, .012, 6, 18), wood, NS), O = new T.Object3D();
  for (let i = 0; i < NS; i++) { const near = i < 3, x = near ? [30.35, 32.2, 29.7][i] : FC.cut[0] + 1.5 + (i % 4) * 4.3 + (M.hash(i, 21) - .5) * 1.6, z = near ? [-42.3, -42.75, -43.6][i] : FC.cut[1] + 1.2 + Math.floor(i / 4) * 1.2 + (M.hash(i, 22) - .5) * .6;
    O.position.set(x, R.H(x, z) - .03, z); O.rotation.set((M.hash(i, 23) - .5) * .12, M.hash(i, 24) * TAU, (M.hash(i, 25) - .5) * .12); O.scale.setScalar(.9 + .25 * M.hash(i, 26)); O.updateMatrix(); sheaves.setMatrixAt(i, O.matrix);
    O.translateY(.46); O.rotateX(Math.PI / 2); O.updateMatrix(); bands.setMatrixAt(i, O.matrix); }
  sheaves.castShadow = sheaves.receiveShadow = true; fieldG.add(sheaves, bands); sc.add(fieldG);
  // 莲子：从桥栏上撒下（慢动作），落进拱前的水里
  const NSd = 30, seeds = S1.seeds = new T.InstancedMesh(new T.SphereGeometry(.011, 12, 8), new T.MeshStandardMaterial({ color: 0x6e5c34, roughness: .3, metalness: .15, envMap: X.env('dusk'), envMapIntensity: 1.4 }), NSd); seeds.frustumCulled = false; sc.add(seeds);
  S1.seedP = (i, t) => { const t0 = M.word(10, '洒') + .32 * M.hash(i, 41), a = t - t0, g = 1.55, v = [(M.hash(i, 42) - .5) * 1.3, .2 + .4 * M.hash(i, 43), .35 + .9 * M.hash(i, 44)], p0 = [-.8 + 1.6 * M.hash(i, 45), 9.55, -69.55 + .06 * M.hash(i, 46)];
    const hit = (v[1] + Math.sqrt(v[1] * v[1] + 2 * g * p0[1])) / g; const aa = Math.min(Math.max(a, 0), hit);
    return { on: a > 0, hit: t0 + hit, p: [p0[0] + v[0] * aa, p0[1] + v[1] * aa - g * aa * aa / 2, p0[2] + v[2] * aa], a }; };
  R.onSet = R.onSet || [];
  R.onSet.push((m, t, o) => { const f = o.s1 || {}; petals.visible = !!f.petals; ribbon.visible = !!f.ribbon; fieldG.visible = !!f.hat; seeds.visible = !!f.seeds; });
});
const s1Begin = (M, her) => { const R = MZ.river, VM = MZ.V, PR = MZ.prop; if (VM.root.parent !== R.w.sc) R.w.sc.add(VM.root); VM.root.visible = her; PR.into(R.w.sc);
  PR.brazier.visible = PR.letter.visible = PR.pin.visible = PR.mark.visible = false; R.hero.place({ x: 0, y: -80, z: 0, k: 0, s: .2 }, M.t); };
const A = (v) => [v.x, v.y, v.z];

// line6「于鲜活的枝丫」：接着航拍飞到石榴树前，「枝丫」推到枝头
MZ.S.branch = (ctx, s, M) => {
  const t = s.t, R = MZ.river, pm = R.P.pome, T1 = A(S1.tip1), l6 = M.ref('line6'), l7 = M.ref('line7'), wz = M.word(6, '枝'); s1Begin(M, false);
  const c0 = V(pm.x - 5, pm.y + 4.2, pm.z + 9), d = [c0[0] - T1[0], c0[1] - T1[1], c0[2] - T1[2]], dl = Math.hypot(...d), dn = d.map(v => v / dl);
  const keys = [[l6 - .3, c0, V(pm.x, pm.y + 3.2, pm.z), 44], [wz, LP(T1, c0, 1.5 / dl).map((v, i) => v + [0, .1, 0][i]), T1, 34], [l7 + .3, T1.map((v, i) => v + dn[i] * 1.25 + [.06, .12, 0][i]), T1, 32]];
  const [, cp, ct, fov] = camAt(keys, t, M); R.cam(cp, ct, fov);
  const ro = R.set('sunset', { t }); const fd = Math.hypot(cp[0] - T1[0], cp[1] - T1[1], cp[2] - T1[2]);
  MZ.X.render(ctx, R.w, { ...ro, dof: { d: fd, r: 1, k: M.smooth(l6 + .2, wz, t) } });
  MZ.finish(ctx);
};

// line7「凋零下的无暇」：她站在石榴树下仰着脸，一阵风把花瓣带落，擦过她的脸，一片落进她摊开的左手心
MZ.S.petals = (ctx, s, M) => {
  const t = s.t, X = MZ.X, TH = X.THREE, R = MZ.river, VM = MZ.V, l7 = M.ref('line7'), l8 = M.ref('line8'), tLand = M.word(7, '无') + .02, tBrush = M.word(7, '的') - .05; s1Begin(M, true);
  const hx = 18.9, hz = -53.6, HP = V(hx, R.H(hx, hz), hz), rot = Math.atan2(20.5 - hx, -55 - hz), up = M.smooth(l7 + .35, l7 + 1.2, t), look = M.smooth(tLand + .1, tLand + .8, t);
  const pose = (tt) => { const k = M.smooth(l7 + .35, l7 + 1.2, tt), lk = M.smooth(tLand + .1, tLand + .8, tt);
    return { ...VM.P.stand, pos: HP, rotY: rot, bones: { ...VM.P.stand.bones, ...VM.hands('left', k > .5 ? 'open' : 'relax'), neck: [-9 + 15 * lk, 0, 0], head: [-13 + 22 * lk, 4 * (1 - lk), 0], spine: [-3, 0, 0] },
      arms: { left: { t: LP([.2, .8, .03], [.1, 1.16, .3], k), pole: [.7, -1, -.2], roll: 20 + 105 * k } }, look: LP([20.6, 4.3, -55.2], [hx + .1, 1.1 + HP[1], hz - .1], lk),
      expr: { relaxed: .35, sad: .2 + .15 * lk, blink: MZ.blink(tt, 5) } }; };
  VM.at(t, s.t0, pose, 'petals'); VM.expose(.66, [1.04, .97, .92]);
  const hd = VM.bones.head.getWorldPosition(new TH.Vector3()), f0 = 0, f = new TH.Vector3(Math.sin(rot), 0, Math.cos(rot)), lf = new TH.Vector3(Math.cos(rot), 0, -Math.sin(rot)), U = new TH.Vector3(0, 1, 0);
  const face = hd.clone().addScaledVector(U, .07).addScaledVector(f, .085);
  const PR = MZ.prop, h = PR.hand(VM, 'left'), palm = h.p.clone().addScaledVector(h.f, .05).addScaledVector(h.u, -.03), O = new TH.Object3D(), P = S1.petals;
  const dn = M.smooth(tLand - .25, l8, t), cam = face.clone().addScaledVector(f, .62 + .1 * dn).addScaledVector(lf, .3 + .06 * up).addScaledVector(U, -.1 - .05 * dn), tg = face.clone().addScaledVector(U, -.06).addScaledVector(lf, .02).lerp(palm, .4 * dn);
  R.cam(A(cam), A(tg), 31 + 3 * dn);
  // 花瓣：在镜头前 0.3–3.5 米的视野里往下飘（各自在不同时刻穿过画面中线）；第 0 片擦过她的脸，第 1 片落进手心
  const fw = tg.clone().sub(cam).normalize(), rt = new TH.Vector3().crossVectors(fw, U).normalize(), up2 = new TH.Vector3().crossVectors(rt, fw);
  for (let i = 0; i < 96; i++) { let p;
    if (i === 0) p = face.clone().addScaledVector(lf, .05).addScaledVector(f, .03).addScaledVector(U, -.02).add(new TH.Vector3(-.45, -.55, .1).applyAxisAngle(U, rot).multiplyScalar(t - tBrush)).addScaledVector(rt, .03 * Math.sin((t - tBrush) * 5));
    else if (i === 1) p = face.clone().addScaledVector(rt, .25).addScaledVector(U, .5 - .45 * (t - l7)).addScaledVector(fw, -.05).lerp(palm, M.smooth(tLand - 1.0, tLand, t));
    else { const d = .3 + 3.2 * Math.pow(M.hash(i, 51), 1.4), tc = l7 - .3 + 2.9 * M.hash(i, 52), v = .3 + .3 * M.hash(i, 53), ph = M.hash(i, 54) * 6.3, a = t - tc;
      p = cam.clone().addScaledVector(fw, d).addScaledVector(rt, (M.hash(i, 55) - .5) * d * .75 + .16 * a + .05 * Math.sin(a * 1.7 + ph) * d).addScaledVector(up2, -v * a + (M.hash(i, 56) - .5) * .1 * d); }
    const a = t - l7; O.position.copy(p);
    // 第 1 片落掌心前 0.5 秒从翻滚平滑转到半朝镜头（平贴掌面时从脸的高度看只剩一条红线，像划伤）
    O.rotation.set(a * 2.1 + i, a * 1.6 + i * 2, a * 1.2 + i * .7);
    const kl = i === 1 ? M.smooth(tLand - .5, tLand, t) : 0;
    if (kl > 0) O.quaternion.slerp(new TH.Quaternion().setFromUnitVectors(new TH.Vector3(0, 0, 1), h.u.clone().negate().add(cam.clone().sub(palm).normalize()).normalize()), kl);
    O.scale.setScalar(i < 2 ? 1.1 + .35 * kl : .8 + .4 * M.hash(i, 57)); O.updateMatrix(); P.setMatrixAt(i, O.matrix); }
  P.instanceMatrix.needsUpdate = true;
  const ro = R.set('sunset', { t, s1: { petals: true } });
  MZ.X.render(ctx, R.w, { ...ro, dof: { d: cam.distanceTo(face.clone().lerp(palm, dn)), r: 1.2, k: 1 } });
  MZ.finish(ctx);
};

// line8「是收获谜底的代价」：麦田收了一半，麦束立着；田埂尽头木桩上是他的斗笠；「收获」一阵风压过麦浪，「代价」斗笠被风掀起吹翻落下
MZ.S.harvest = (ctx, s, M) => {
  const t = s.t, X = MZ.X, TH = X.THREE, R = MZ.river, l8 = M.ref('line8'), l9 = M.ref('line9'), tG = M.word(8, '收'), tS = M.word(8, '代'); s1Begin(M, false);
  const FC = S1.field, top = S1.postTop, hat = S1.hat, hc = [top.x, top.y - .06, top.z], dur = 1.15, land = [top.x + .42, R.H(top.x + .42, top.z - .42) + .16, top.z - .42];
    // 镜头跟着斗笠被掀翻、落进麦茬：留足上方空间让掀起时不裁顶，平缓低头落到倒扣的斗笠（避开左前麦束）
  const keys = [[l8, V(hc[0] + .50, hc[1] + .12, hc[2] - 2.05), V(hc[0] - .04, hc[1] + .04, hc[2]), 31], [tS, V(hc[0] + .36, hc[1] + .14, hc[2] - 1.82), V(hc[0] + .06, hc[1] + .14, hc[2]), 32], [tS + .48, V(hc[0] + .38, hc[1] + .08, hc[2] - 1.88), LP(hc, land, .35).map((v, i) => v + [0, .14, 0][i]), 33],
    [tS + 1.05, V(hc[0] + .40, hc[1] - .08, hc[2] - 2.05), LP(hc, land, .95), 34], [l9, V(hc[0] + .40, hc[1] - .10, hc[2] - 2.08), LP(hc, land, 1.0), 34]];
  const [, cp, ct, fov] = camAt(keys, t, M); R.cam(cp, ct, fov);
  // 斗笠：在桩顶随风晃；「代价」一阵风从帽檐下兜起，先向上掀离木桩、翻面露出内侧，再抛物线翻滚倒扣落进麦茬
  const u = M.clamp((t - tS) / dur, 0, 1), sw = .06 * Math.sin(t * 2.3) + .04 * Math.sin(t * 3.7 + 1) + .12 * Math.exp(-Math.pow((t - tG - .55) / .45, 2));
  const y0 = top.y - .09, q0 = new TH.Quaternion().setFromEuler(new TH.Euler(sw * .6 * (1 - u), .4 + .55 * M.smooth(.08, .86, u), .1 + sw * (1 - u)));
  if (u <= 0) { hat.position.set(top.x, y0, top.z); hat.quaternion.copy(q0); }
  else {
    const hprog = M.smooth(0, .24, u) * .35 + M.smooth(.14, .88, u) * .65;
    const lift = .22 * M.smooth(0, .28, u) * (1 - M.smooth(.28, .88, u));
    const drop = (y0 - land[1]) * Math.pow(M.smooth(.12, .88, u), 1.35);
    const bo = u > .88 ? .025 * Math.sin(Math.PI * (u - .88) / .12) : 0;
    hat.position.set(top.x + .42 * hprog, y0 + lift - drop + bo, top.z - .42 * hprog);
    const phi = (Math.PI + .22) * M.smooth(0, .86, u) - .38 * M.smooth(.86, 1, u) + .06 * Math.sin(Math.PI * Math.max(0, (u - .86) / .14));
    const ax = new TH.Vector3(-.42, 0, -.42).normalize();
    hat.quaternion.setFromAxisAngle(ax, phi).multiply(q0);
  }
  // 开头几片上一镜的石榴花瓣跟着风飘过
  const O = new TH.Object3D(), P = S1.petals;
  for (let i = 0; i < 96; i++) { const a = t - l8 - .5 * M.hash(i, 61), on = i < 14 && a > -.5; O.position.set(...LP(cp, ct, .25 + .5 * M.hash(i, 62))).add(new TH.Vector3(-.9 + 1.6 * (a + .5), (M.hash(i, 63) - .5) * .5 - .25 * a, (M.hash(i, 64) - .5) * .4));
    O.rotation.set(a * 3 + i, a * 2 + i, 0); O.scale.setScalar(on ? .9 : 0); O.updateMatrix(); P.setMatrixAt(i, O.matrix); }
  P.instanceMatrix.needsUpdate = true;
  const gf = M.clamp((t - tG + .25) / 1.4, 0, 1), gust = [0, 1, M.lerp(-42, -10, gf), Math.sin(Math.PI * gf)];
  const ro = R.set('sunset', { t, s1: { hat: true, petals: t < l8 + 1.6 }, cut: FC.cut, gust });
  const fp = u > .5 ? LP(hc, land, M.smooth(tS + .4, l9, t)) : hc;
  MZ.X.render(ctx, R.w, { ...ro, dof: { d: Math.hypot(cp[0] - fp[0], cp[1] - fp[1], cp[2] - fp[2]), r: 1.4, k: 1 } });
  MZ.finish(ctx);
};

// line9「余晖沾上远行人的发」：石榴枝上他的白发带特写，最后一道夕阳扫过，「发」亮成金
MZ.S.hairLight = (ctx, s, M) => {
  const t = s.t, R = MZ.river, l9 = M.ref('line9'), l10 = M.ref('line10'), tF = M.word(9, '发'); s1Begin(M, false);
  const T2 = A(S1.tip2), mid = [T2[0] + .16, T2[1] - .24, T2[2]], k = M.smooth(l9, l10, t);
  R.cam(V(mid[0] - .8 + .2 * k, mid[1] - .1 + .03 * k, mid[2] + .44 - .12 * k), V(mid[0] + .03 * k, mid[1], mid[2]), 38 - 4 * k);
  S1.ru.uSw.value = M.lerp(-.35, 1.25, M.smooth(tF - 1.6, tF, t)); S1.ru.uGlow.value = M.smooth(tF - .35, tF + .2, t) * (1 - .25 * M.smooth(tF + .3, l10, t));
  const ro = R.set('sunset', { t, s1: { ribbon: true } });
  MZ.X.render(ctx, R.w, { ...ro, dof: { d: Math.hypot(.8 - .2 * k, .44 - .12 * k), r: 1.4, k: 1 } });
  MZ.finish(ctx);
};

// line10「他洒下手中牵挂」：镜头从发带摇到桥前、贴着水面仰拍，一把莲子从桥栏上方撒下（看不到人），夕阳里闪着慢慢落
// line11「于桥下」：接着往下跟，莲子落进拱前的水里，涟漪一圈圈荡开，倒影里桥上空无一人
const seedCam = (t, M) => { const T2 = A(S1.tip2), mid = [T2[0] + .12, T2[1] - .25, T2[2]], l10 = M.ref('line10'), l11 = M.ref('line11'), l12 = M.ref('line12');
  const T2b = A(S1.tip2), mb = [T2b[0] + .16, T2b[1] - .24, T2b[2]];
  return camAt([[l10, V(mb[0] - .6, mb[1] - .07, mb[2] + .32), V(mb[0] + .03, mb[1], mb[2]), 34], [l10 + 1.6, V(13.6, 2.4, -56.3), V(5.5, .1, -63.5), 38], [l10 + 2.5, V(9.6, 2.3, -57.4), V(.4, 8.7, -69.7), 40],   // 原来 .75、1.5：从发带甩向河面、再仰起看桥太快（莲子落 3 秒多，晚一点看桥也赶得上）   // 先低头看河再仰起看桥：不扫过太阳 [l11 - .7, V(4.8, 1.2, -60.3), V(.6, 3.6, -68.0), 40],
    [l11 + .9, V(3.2, 1.2, -61.6), V(.5, .1, -67.2), 40], [l12, V(2.4, .95, -62.6), V(.3, -.2, -67.6), 40]], t, M); };
const seedShot = (ctx, s, M) => {
  const t = s.t, X = MZ.X, TH = X.THREE, R = MZ.river; s1Begin(M, false);
  const [, cp, ct, fov] = seedCam(t, M); R.cam(cp, ct, fov);
  const O = new TH.Object3D(), SD = S1.seeds, st = [];
  for (let i = 0; i < 30; i++) { const q = S1.seedP(i, t); st.push(q); O.position.set(...q.p); O.rotation.set(q.a * 3 + i, q.a * 2 + i, 0); O.scale.set(1, 1.25, 1).multiplyScalar(q.on && t < q.hit ? 1 : 0); O.updateMatrix(); SD.setMatrixAt(i, O.matrix); }
  SD.instanceMatrix.needsUpdate = true;
  // 承接发带特写，逐渐放开焦点。单独从桥景开始播放时也使用相同的金色余晖。
  const l10 = M.ref('line10'), focus = 1 - M.smooth(l10, l10 + .68, t);
  S1.ru.uSw.value = 1.25;
  S1.ru.uGlow.value = .75 * (1 - M.smooth(l10, l10 + 1.2, t));
  const ro = R.set('sunset', { t, s1: { seeds: true, ribbon: t < l10 + 1.2 } });
  const dof = focus > 0 ? { d: Math.hypot(.6, .32), r: 1.4, k: focus } : null;
  X.render(ctx, R.w, { ...ro, dof, overlay: (c) => {
    c.save(); c.globalCompositeOperation = 'lighter';
    st.forEach((q, i) => { if (!q.on || t >= q.hit) return; const w = MZ.proj(R.w.cam, q.p); if (!w.on) return; const gl = .25 + .75 * Math.pow(Math.max(0, Math.sin(t * 6.5 + i * 2.3)), 6), r = Math.min(34, Math.max(7, w.k * .07)) * (1 + gl);   // 离镜头近的莲子闪光封顶，不然入水那一下整屏一亮
      const g = c.createRadialGradient(w.x, w.y, 0, w.x, w.y, r * 2.2); g.addColorStop(0, `rgba(255,226,160,${.85 * gl})`); g.addColorStop(.3, `rgba(255,170,80,${.35 * gl})`); g.addColorStop(1, 'rgba(255,140,60,0)'); c.fillStyle = g; c.fillRect(w.x - r * 2.2, w.y - r * 2.2, r * 4.4, r * 4.4); });
    c.restore();
    st.forEach((q) => { if (t < q.hit) return; const w = MZ.proj(R.w.cam, [q.p[0], 0, q.p[2]]); if (w.on) MZ.rippleRings(c, w.x, w.y, w.k, t - q.hit, 3, '255,225,180'); }); } });
  MZ.finish(ctx);
};
MZ.S.bridgeScatter = seedShot; MZ.S.underBridge = seedShot;
})();
