// shots_pond.js —— 水田荷塘：主歌二前半（line32–34：种莲、发芽、开到天边）、最后一遍副歌（bar59 一年又一年 → 四季 → 夜里小船举灯 → 金莲 → 放灯 → 万灯升空 → 两灯相碰 → 星河 → 星光莲花）
(() => {
const MZ = window.MZ, LP = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
// 机位：Catmull-Rom 穿过关键帧（中途不停），整组首尾缓起缓停。keys = [[t, pos, target, fov], …]
const path = (keys, t, M) => { const n = keys.length; if (t <= keys[0][0]) return keys[0].slice(1); if (t >= keys[n - 1][0]) return keys[n - 1].slice(1);
  let i = 0; while (i < n - 2 && t > keys[i + 1][0]) i++; const a = keys[Math.max(0, i - 1)], b = keys[i], c = keys[i + 1], d = keys[Math.min(n - 1, i + 2)], u = (t - b[0]) / (c[0] - b[0]);
  const cr = (p0, p1, p2, p3) => { const u2 = u * u, u3 = u2 * u; return .5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3); };
  return [[0, 1, 2].map(k => cr(a[1][k], b[1][k], c[1][k], d[1][k])), [0, 1, 2].map(k => cr(a[2][k], b[2][k], c[2][k], d[2][k])), cr(a[3], b[3], c[3], d[3])]; };
const ramp = (keys, t) => { if (t <= keys[0][0]) return keys[0][1]; for (let i = 0; i < keys.length - 1; i++) { const [t0, v0] = keys[i], [t1, v1] = keys[i + 1]; if (t <= t1) { const u = (t - t0) / (t1 - t0), e = u * u * (3 - 2 * u); return v0 + (v1 - v0) * e; } } return keys[keys.length - 1][1]; };
// 自己的姿势（局部常量，不挂到 MZ.V.P）
const H = (V) => ({ L: V.hands, P: V.P });
const plantP = (V, rel = 0) => ({ hips: [0, .68, -.10], bones: { hips: [18, 0, 0], spine: [36, 0, 0], chest: [18, 0, 0], upperChest: [10, 0, 0], neck: [-14, 0, 0], head: [-8, 0, 0], leftUpperLeg: [-48, 0, 0], rightUpperLeg: [-48, 0, 0], leftLowerLeg: [62, 0, 0], rightLowerLeg: [62, 0, 0], leftFoot: [-12, 0, 0], rightFoot: [-12, 0, 0], ...V.hands('left', 'relax'), ...V.fingers('right', [38 + (14 - 38) * rel, 55 + (14 - 55) * rel, 70 + (14 - 70) * rel, 78 + (14 - 78) * rel], 42 + (12 - 42) * rel) } });
const hairDrape = () => { const sb = MZ.V.vrm && MZ.V.vrm.springBoneManager; if (!sb) return;
  for (const j of sb.joints) if (/hair/i.test(j.bone.name)) { j.settings.gravityPower = Math.max(j.settings.gravityPower, 1.15); j.settings.stiffness *= .55; j.settings.dragForce = .72; } };
const standP = (V) => ({ bones: { ...V.P.stand.bones } });
let wake;
let SHOOT_R = null, SHOOT_L = [], SHOOT_P = [];
MZ.setup = MZ.setup || [];
MZ.setup.push(async () => {
  const X = MZ.X, T = X.THREE, sc = MZ.pond.w.sc;
  // 灯底飞出的两缕金屑随近灯移动，局部坐标由每帧最终机位决定。
  wake = X.pts(680, { vs: `
      float age = fract(aS.x+uT*(.56+.28*aS.w));
      float phi = 3.14159*step(.5,aS.y)+age*5.7+uT*1.8;
      float radius = .022+.085*sin(age*3.14)+age*(aS.z-.5)*.16;
      p = vec3(radius*cos(phi)+age*.08, -.43*age, radius*sin(phi));
      sz = .006+.016*aS.w*aS.w;
      vA = smoothstep(0.,.09,age)*(1.-smoothstep(.16,1.,age))*(.12+.88*aS.z);`,
      fs: 'c=vec3(1.,.53,.12)*(exp(-r*r*70.)*2.+exp(-r*r*12.)*.35);' });
  wake.visible = false; MZ.pond.hero.mesh.add(wake);
  const bulbM = X.mat({ rough: .55, c: 0xd8c49a, key: 'pdShootBulb' }), leafM = X.mat({ rough: .42, c: 0x56a43e, key: 'pdShootLeaf' }), tipM = X.mat({ rough: .42, c: 0x7ecc54, key: 'pdShootTip' });
  const mkShoot = (s = 1) => {
    const g = new T.Group(), b = new T.Mesh(new T.SphereGeometry(.012 * s, 10, 8).scale(.85, 1.8, .85), bulbM); b.position.y = -.006 * s; g.add(b);
    for (const [rx, rz] of [[-.22, .18], [.2, -.15]]) { const rt = new T.Mesh(new T.CylinderGeometry(.0016 * s, .0007 * s, .032 * s, 6), bulbM); rt.position.set(rx * .02 * s, -.026 * s, rz * .02 * s); rt.rotation.set(rx, 0, rz); g.add(rt); }
    for (const [ang, h, rad, tilt] of [[0, .155, .0038, .12], [2.1, .185, .0042, .22], [4.3, .135, .0034, -.16]]) {
      const sg = new T.Group(); sg.rotation.set(Math.sin(ang) * tilt, ang, Math.cos(ang) * tilt);
      const st = new T.Mesh(new T.CylinderGeometry(rad * .58 * s, rad * s, h * s, 8), leafM); st.position.y = h * .5 * s; sg.add(st);
      const tp = new T.Mesh(new T.SphereGeometry(.010 * s, 8, 6).scale(.72, 1.75, 1.05), tipM); tp.position.set(0, (h + .014) * s, .004 * s); tp.rotation.x = .32; sg.add(tp);
      g.add(sg);
    }
    g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    g.visible = false; sc.add(g); return g;
  };
  SHOOT_R = mkShoot(1.0);
  for (let i = 0; i < 3; i++) SHOOT_L.push(mkShoot(.92 - i * .06));
  for (let i = 0; i < 5; i++) SHOOT_P.push(mkShoot(1.05));
});
const begin = (PD, M) => { const V = MZ.V, PR = MZ.prop; PD.reset(); wake.visible = false; if (V.root.parent !== PD.w.sc) PD.w.sc.add(V.root); V.root.visible = true; if (PR.into) PR.into(PD.w.sc);
  for (const k of ['pin', 'brazier', 'letter', 'mark']) if (PR[k]) PR[k].visible = false;
  if (SHOOT_R) { SHOOT_R.visible = false; for (const g of SHOOT_L) g.visible = false; for (const g of SHOOT_P) g.visible = false; } };
const blink = (t, s) => MZ.blink(t, s);
// 弯腰按莲秧：每次按下的时刻 presses；第一株直按进泥，后续先把右手伸向左手苗束接苗再移到穴位按进泥里
const plantArm = (t, presses, M) => {
  let k = 0; for (let i = 0; i < presses.length; i++) if (t > presses[i] - 1.2) k = i;
  const tp = presses[k], u = t - tp, sxArr = [-.06, -.16, .02, -.10, -.02], szArr = [.40, .37, .43, .36, .41], sx = sxArr[k % 5], sz = szArr[k % 5];
  if (k === 0) {
    const down = M.smooth(-.65, -.05, u) * (1 - M.smooth(.35, .95, u));
    return { t: [sx, .49 - .28 * down, sz], pole: [-.5, -.35, -.7], roll: 10, down, k, u, hasGrab: true };
  }
  const sxP = sxArr[(k - 1) % 5], szP = szArr[(k - 1) % 5];
  const goL = M.ease.inOut2(M.smooth(-1.20, -.92, u)), goR = M.ease.inOut2(M.smooth(-.84, -.52, u));
  const p1 = LP([sxP, .49, szP], [.10, .58, .28], goL), bp = LP(p1, [sx, .49, sz], goR);
  const down = M.smooth(-.55, -.05, u) * (1 - M.smooth(.35, .95, u)), y = bp[1] - (bp[1] - .21) * down;
  return { t: [bp[0], y, bp[2]], pole: [-.5, -.35, -.7], roll: 10 + 25 * goL * (1 - goR), down, k, u, hasGrab: u >= -.88 };
};
const HERY = -.28;   // 她脚底在水下 28 厘米（水到小腿）
const PLANT_M = [[-0.0592, 0.3423, 0.3486], [-0.1366, 0.3372, 0.3274], [-0.0001, 0.3562, 0.3652], [-0.0900, 0.3326, 0.3213], [-0.0250, 0.3450, 0.3550]];
const shootRot = (i) => [.06 * ((i % 2) * 2 - 1), i * 1.9, .05 * ((i % 3) - 1)];
const m2wP = (T, ry, p) => new T.Vector3(p[0] * Math.cos(ry) + p[2] * Math.sin(ry), HERY + p[1], -p[0] * Math.sin(ry) + p[2] * Math.cos(ry));
const placeShoots = (V, T, t, presses, o, a, M) => {
  if (!SHOOT_R) return;
  const hd = MZ.prop.hand(V, 'right'), lh = MZ.prop.hand(V, 'left');
  const taken = a.k + (a.k > 0 && !a.hasGrab ? -1 : 0);
  const rem = Math.min(SHOOT_L.length, Math.max(0, presses.length - 1 - taken + (o.extraL || 0)));
  if (o.activeL) for (let i = 0; i < rem; i++) {
    const g = SHOOT_L[i], kFade = o.fadeL ?? 1; g.visible = kFade > .02; if (!g.visible) continue;
    g.position.copy(lh.p).addScaledVector(lh.f, .048 + i * .006).addScaledVector(lh.u, -.016).addScaledVector(lh.th, (i - 1) * .014);
    const dir = lh.f.clone().multiplyScalar(.72).add(new T.Vector3(0, .65, 0)).addScaledVector(lh.th, (i - 1) * .12).normalize();
    g.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir); g.scale.setScalar(kFade * (.92 - i * .06)); g.updateMatrixWorld(true);
  }
  if (o.activeR && a.hasGrab && a.u < .05) {
    SHOOT_R.visible = true;
    const eq = new T.Quaternion().setFromEuler(new T.Euler(...shootRot(a.k)));
    const upP = new T.Vector3(0, 1, 0).applyQuaternion(eq), qP = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), upP);
    const upH = new T.Vector3(0, 1, 0).addScaledVector(hd.f, .22).addScaledVector(hd.u, -.12).normalize(), qH = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), upH);
    const kAl = M.ease.inOut2(M.smooth(-.45, -.05, a.u));
    const q = qH.clone().slerp(qP, kAl), upNow = new T.Vector3(0, 1, 0).applyQuaternion(q);
    const rhPos = hd.p.clone().addScaledVector(hd.f, .062).addScaledVector(hd.th, .008).addScaledVector(upNow, -.055);
    SHOOT_R.position.copy(rhPos);
    SHOOT_R.quaternion.copy(q);
    SHOOT_R.scale.setScalar(1.0);
    SHOOT_R.updateMatrixWorld(true);
  }
  for (let i = 0; i < presses.length && i < SHOOT_P.length; i++) {
    if (t < presses[i] + .05) continue;
    const kFade = o.fadeP ? o.fadeP(i) : 1; if (kFade <= .02) continue;
    const g = SHOOT_P[i], eq = new T.Quaternion().setFromEuler(new T.Euler(...shootRot(i))), upP = new T.Vector3(0, 1, 0).applyQuaternion(eq);
    const wp = m2wP(T, o.rotY0, PLANT_M[i % 5]).addScaledVector(upP, -.055);
    g.visible = true; g.position.copy(wp);
    g.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), upP);
    g.scale.setScalar(kFade);
    g.updateMatrixWorld(true);
  }
};

// ======================= A：line32–34 芒种清晨，种莲 → 发芽 → 开到天边 =======================
const pondA = (ctx, s, M) => {
  const PD = MZ.pond, V = MZ.V, X = MZ.X, T = X.THREE, t = s.t, st = t - 100;
  const tZ = M.word(32, '种'), l33 = M.ref('line33'), tFa = M.word(33, '发'), tYa = M.word(33, '芽'), l34 = M.ref('line34'), tWan = M.word(34, '万'), tEnd = M.ref('line35');
  begin(PD, M); hairDrape();
  const presses = [tZ + .14, tZ + 2.55, tZ + 4.85, tZ + 7.1, tZ + 9.3];
  const poseAt = (tt) => { const a = plantArm(tt, presses, M), rel = a.k > 0 ? Math.max(M.smooth(.05, .35, a.u), 1 - M.smooth(-.94, -.82, a.u)) : M.smooth(.05, .35, a.u), P = plantP(V, rel), up = M.smooth(tZ + .7, tZ + 1.6, tt) * (1 - M.smooth(tZ + 1.75, tZ + 2.3, tt));
    P.bones.spine = [36 - 12 * up, 0, 0]; P.bones.neck = [-14 - 4 * up, 0, 0];
    P.arms = { right: { t: a.t, pole: a.pole, roll: a.roll }, left: { t: [.13, .56 + .04 * up, .24], pole: [.6, -.3, -.5], roll: 20 } };
    P.pos = [0, HERY, 0]; P.rotY = -.55; P.expr = { blink: blink(tt, 4), relaxed: .3 + .2 * up, happy: .12 * up }; return P; };
  V.at(t, 102.3, poseAt, 'pondA'); V.expose(.74);
  const a = plantArm(t, presses, M);
  placeShoots(V, T, t, presses, { activeR: true, activeL: true, extraL: 2, rotY0: -.55, fadeP: () => 1 - M.smooth(l33 + 1.2, l33 + 2.4, t) }, a, M);
  const ripples = presses.filter(tp => t > tp - .02).slice(-3).map((tp) => { const idx = presses.indexOf(tp), q = m2wP(T, -.55, PLANT_M[idx % 5]); return { x: q.x, z: q.z, age: t - tp + .02, k: idx === 0 ? 1.2 : .7 }; });
  // 莲：发芽（前沿从她脚下推开，「发芽」那一下成片破水）→ 舒展 → 花苞 → 花开的浪平稳推到天边
  const lf = ramp([[l33 - .1, -3], [tFa, 22], [tYa + .05, 65], [l34 + .2, 130], [109.2, 560], [110.5, 1650], [tEnd, 2800]], t), ls = ramp([[l33, 30], [tYa, 110], [l34 + .5, 130], [110.0, 300]], t);
  const bd = ramp([[l34 + .2, -20], [l34 + .95, 70], [109.8, 900], [tEnd, 3400]], t), bl = ramp([[l34 + .65, -40], [tWan, 480], [110.4, 1650], [tEnd, 4000]], t);
  PD.lotus({ leaf: lf, leafS: ls, bud: bd, bloom: bl, flS: 75, rice: 1, clr: .45 });
  // 由近及远匀速拉开（不用踩点样条，缓起步后保持恒定角速度与对数拉远速度，避免忽快忽慢像卡顿）
  const tPull0 = l33 - .05, tPull1 = tEnd + .3, ism = (a, b, x) => { if (x <= a) return 0; if (x >= b) return (b - a) * .5 + (x - b); const u = (x - a) / (b - a); return (b - a) * (u ** 3 - u ** 4 / 2); };
  let cp, ct, fov;
  if (t <= tPull0) {
    [cp, ct, fov] = path([[102.7, [1.44, .65, 1.31], [-.1, .42, .2], 33], [104.0, [1.48, .655, 1.35], [-.1, .41, .19], 34], [tPull0, [1.52, .66, 1.38], [-.1, .42, .18], 34]], t, M);
  } else {
    const s = M.clamp(ism(tPull0, tPull0 + .85, t) / ism(tPull0, tPull0 + .85, tPull1));
    cp = [1.52 * (20 / 1.52) ** s, .66 * (125 / .66) ** s, 1.38 * (135 / 1.38) ** s];
    const pitch = -.118 * (1 - s) + -.139 * s - .22 * Math.sin(Math.PI * s) ** 1.1;
    const yaw = -2.208 + (-3.069 - -2.208) * (s ** 1.7);
    ct = [cp[0] + Math.cos(pitch) * Math.sin(yaw) * 100, cp[1] + Math.sin(pitch) * 100, cp[2] + Math.cos(pitch) * Math.cos(yaw) * 100];
    fov = 34 + 16 * s;
  }
  PD.cam(cp, ct, fov);
  // 俯瞰时雾压低（light 覆盖 mood 的雾）：看得见花开到天边
  const hk = M.smooth(4, 70, cp[1]); const ro = PD.set('dawn', { to: 'day', k: hk, t: st, ripples, focus: [0, .5, 0], light: { fogD: .0021 * (1 - hk) + .00035 * hk, fogH: .012 * (1 - hk) + .004 * hk }, post: { edge: .22, dof: t < l33 + .6 ? { d: Math.hypot(cp[0], cp[1] - .4, cp[2] - .25), r: 1.2, k: .9 * (1 - M.smooth(l33, l33 + .6, t)) } : null } });
  X.render(ctx, PD.w, ro); MZ.finish(ctx);
};
MZ.S.plant = pondA; MZ.S.sprout = pondA; MZ.S.bloomSea = pondA;

// ======================= B1：bar59 一年又一年（静）、line49 四季转一圈 =======================
const pondB1 = (ctx, s, M) => {
  const PD = MZ.pond, V = MZ.V, X = MZ.X, T = X.THREE, t = s.t, b59 = M.ref('bar59'), st = t - 140, tNi = M.word(48, '你'), l49 = M.ref('line49'), l50 = M.ref('line50');
  begin(PD, M); hairDrape();
  const presses = [b59 + .70];
  const tp = PD.P.temple, look = [tp.x, tp.y + 40, tp.z];
  const turn = M.ease.inOut2(M.smooth(tNi - .1, tNi + 1.3, t));
  const poseAt = (tt) => { const tw = M.ease.inOut2(M.smooth(tNi - .1, tNi + 1.3, tt)), stand = M.ease.inOut2(M.smooth(tNi - .05, tNi + 1.0, tt)), a = plantArm(Math.min(tt, tNi - .1), presses, M);
    const B = plantP(V, M.smooth(.05, .35, a.u)), Sd = standP(V); let P = V.mix(B, Sd, stand);
    P.arms = stand < .98 ? { right: { t: LP(a.t, [-.16, .82, .12], stand), pole: [-.5, -.5, -.6], roll: 10 }, left: { t: LP([.13, .56, .24], [.17, .80, .10], stand), pole: [.6, -.4, -.5], roll: 20 } } : undefined;
    const lift = M.smooth(tNi + .2, tNi + 1.6, tt); P.bones = { ...P.bones, neck: [(P.bones.neck ? P.bones.neck[0] : 0) - 6 * lift, 0, 0], head: [(P.bones.head ? P.bones.head[0] : 0) - 10 * lift, 0, 0] };
    P.pos = [0, HERY, 0]; P.rotY = Math.PI / 2 + tw * (Math.PI / 2 - .12); P.expr = { blink: blink(tt, 7), relaxed: .3, sad: .18 * lift }; P.look = lift > .2 ? look : undefined; return P; };
  V.at(t, b59 - .8, poseAt, 'pondB1');
  const a = plantArm(t, presses, M);
  placeShoots(V, T, t, presses, { activeR: t < tNi, activeL: t < tNi + .85, extraL: 1, fadeL: 1 - M.smooth(tNi + .15, tNi + .85, t), rotY0: Math.PI / 2, fadeP: () => 1 - M.smooth(143.55, 144.15, t) }, a, M);
  const ripples = presses.filter(p => t > p - .02 && t < 144.2).map(p => { const q = m2wP(T, Math.PI / 2, PLANT_M[0]); return { x: q.x, z: q.z, age: t - p + .02, k: .9 }; });
  // 四季缓转（不踩点）：夏 → 秋(142.9–143.9) → 冬雪(143.65–144.45) → 缓融春生再入夏(144.45–146.65，超过 2 秒)
  const wi = M.smooth(143.05, 143.95, t) * 1.12;
  const autK = M.smooth(142.85, 143.45, t) * (1 - M.smooth(143.65, 144.25, t));
  const snowK = M.smooth(143.65, 144.25, t) * (1 - M.smooth(144.55, 146.45, t));
  const fall = M.smooth(143.75, 144.20, t) * (1 - M.smooth(144.50, 145.50, t));
  const thawK = M.smooth(144.55, 146.45, t);
  const ru = M.clamp((t - 144.45) / 2.25);
  const reb = t < 144.45 ? -60 : -14 + 170 * ru;
  const ext = 900 + 600 * M.smooth(144.60, 146.50, t);
  PD.lotus({ leaf: 2600, leafS: 180, bud: 2600, bloom: 2600, flS: 120, wither: wi, rebirth: reb, ext, rice: 0, clr: .5 });
  PD.snowU.uSF.value = fall;
  V.expose(.66 + .06 * snowK + .05 * thawK);
  const keys = [[b59 - .4, [1.95, .95, 1.85], [-.2, .62, -.4], 34], [b59 + .5, [2.00, .97, 1.95], [-.2, .62, -.4], 34], [tNi, [2.05, 1.0, 2.05], [-.3, .78, -.8], 35],
    [tNi + 1.1, [2.15, 1.15, 2.5], [-.6, 1.2, -4], 38], [l49 + .9, [2.5, 1.6, 3.6], [-.8, 1.4, -8], 44], [l50 + .4, [3.2, 2.0, 4.6], [-1.2, 1.6, -12], 46]];
  const [cp, ct, fov] = path(keys, t, M); PD.cam(cp, ct, fov);
  const mood = PD.mixO(PD.mixO(PD.mixO(PD.MOODS.day, PD.MOODS.autumn, autK), PD.MOODS.snow, snowK), PD.MOODS.dawn, thawK);
  const ro = PD.set(mood, { t: st, ripples, focus: [0, .6, 0], post: { edge: .24, dof: { d: Math.hypot(cp[0], cp[1] - .9, cp[2]), r: 1.6, k: .5 * (1 - M.smooth(tNi + .3, tNi + 1.2, t)) } } });
  X.render(ctx, PD.w, ro); MZ.finish(ctx);
};
MZ.S.years = pondB1; MZ.S.seasons = pondB1;

// ======================= 夜：小船、她的灯 =======================
const BOATP = [0, 0, 0];
const herOnBoat = (V, t) => { const b = .012 * Math.sin(t * 1.1), r = .012 * Math.sin(t * .8 + 1); return { y: PD0().floorY + b, roll: r }; };
const PD0 = () => MZ.pond;
const placeBoat = (PD, t) => { const B = PD.boat, h = herOnBoat(MZ.V, t); B.visible = true; B.position.set(BOATP[0], h.y - PD.floorY, BOATP[2]); B.rotation.set(h.roll * .5, Math.PI / 2 + .25, h.roll); return h; };
// 手里的灯：两手中点上方
const lampInHands = (V) => { const T = MZ.X.THREE, l = V.bones.leftHand.getWorldPosition(new T.Vector3()), r = V.bones.rightHand.getWorldPosition(new T.Vector3()); return l.add(r).multiplyScalar(.5).add(new T.Vector3(0, .015, 0)); };
// 她的灯此刻的位置：手里 → 慢慢离手升起 → 跟着灯群升空（K 是灯群的公共高度）
const Kat = (t, M) => { const a = 3.99, b = .87, t0 = 155.73, t1 = 161.5; if (t <= t0) return 0; if (t <= t1) return a * (Math.exp(b * (t - t0)) - 1); const v0 = a * b * Math.exp(b * (t1 - t0)), Tm = 1.45, u = Math.min(t - t1, Tm); return 600 + v0 * (u - u * u / (2 * Tm)) + Math.max(0, t - t1 - Tm) * 2; };

// ======================= B2：line50–52 夜里小船上举灯、满塘花开、花心亮金 =======================
const pondB2 = (ctx, s, M) => {
  const PD = MZ.pond, V = MZ.V, X = MZ.X, T = X.THREE, t = s.t, st = t - 140, l50 = M.ref('line50'), tKu = M.word(50, '苦'), b62 = M.ref('bar62'), l52 = M.ref('line52'), tLian = M.word(52, '莲'), tHua = M.word(52, '华'), l53 = M.ref('line53');
  begin(PD, M);
  const lift = M.ease.inOut3(M.smooth(b62 - .55, b62 + 1.1, t));
  // 举灯之后，这一镜最后一秒多把灯收回胸前：下一镜（release）近景里灯在胸前许愿再放飞（原来这里一直举着，切过去灯突然在胸前）
  const poseAt = (tt) => { const lf = M.ease.inOut3(M.smooth(b62 - .55, b62 + 1.1, tt)) * (1 - M.ease.inOut3(M.smooth(l53 - 1.4, l53 - .2, tt))), h = herOnBoat(V, tt), P = V.mix(V.P.hold, standP(V), 0);
    const y = 1.02 + .58 * lf, z = .26 - .04 * lf; P.bones = { ...V.P.hold.bones, neck: [8 - 14 * lf, 0, 0], head: [18 - 34 * lf, 0, 0], spine: [3 - 6 * lf, 0, 0] };
    P.arms = { left: { t: [.07 - .01 * lf, y, z], pole: [.6, -1, -.4 + .3 * lf], roll: 70 + 10 * lf }, right: { t: [-.07 + .01 * lf, y, z], pole: [-.6, -1, -.4 + .3 * lf], roll: 70 + 10 * lf } };
    P.pos = [BOATP[0], h.y, BOATP[2]]; P.rotY = Math.PI + .1; P.expr = { blink: blink(tt, 2), sad: .3 * (1 - lf), relaxed: .2 + .3 * lf }; return P; };
  placeBoat(PD, t); V.at(t, l50 - .8, poseAt, 'pondB2');
  const lp = lampInHands(V), dark = M.smooth(tKu - .3, tKu + .6, t) * (1 - M.smooth(b62 - .3, b62 + 1.2, t) * .6);
  PD.hero.mesh.visible = true; PD.hero.place({ x: lp.x, y: lp.y, z: lp.z, k: 1, s: .16, yaw: .3 }, st); if (PD.hero.light) { PD.hero.light.distance = 10 + 10 * lift; PD.hero.light.intensity *= .55 + .9 * lift; }
  // 满塘的花：一直是花苞，「莲华」那一下同时开，花心从她身边一朵朵亮起金光
  const bl = ramp([[tLian - .35, -80], [tLian + .55, 2600]], t), gold = ramp([[tLian - .05, -5], [tHua + .2, 40], [l53, 600]], t);
  PD.lotus({ leaf: 2600, leafS: 150, bud: 2600, bloom: bl, flS: 120, gold, goldK: M.smooth(tLian - .1, tLian + .4, t), rice: 0, clr: 2.3, ext: 300 });
  PD.ffU.uFF.value = 1 - .7 * dark;
  V.expose(.34 + .04 * lift, [.9, .95, 1.08]); V.rim([.45, .6, 1], .45);   // 月光冷边
  const keys = [[l50 - .4, [.55, 1.08, -3.5], [0, 1.15, 0], 34], [tKu, [.62, 1.14, -3.68], [0, 1.15, 0], 34], [b62 + 1.2, [.74, 1.26, -4.05], [0, 1.35, 0], 36],
    [l52, [1.0, 1.6, -5.4], [0, 1.2, 2], 40], [l53 + .4, [2.2, 3.2, -9.5], [0, .8, 4], 44]];
  const [cp, ct, fov] = path(keys, t, M); PD.cam(cp, ct, fov);
  PD.hero.front(PD.w.cam);
  const ro = PD.set('night', { t: st, lamps: [{ x: lp.x, y: lp.y, z: lp.z, k: 1 + lift }], focus: [0, 1, 0], post: { exp: 1.2 - .35 * dark, dof: { d: Math.hypot(cp[0], cp[1] - 1.2, cp[2]), r: 1.3, k: .6 } } });
  X.render(ctx, PD.w, ro); MZ.finish(ctx);
};
MZ.S.oldBoat = pondB2; MZ.S.bloomGold = pondB2;

// ======================= B3：line53–56 + bar68 放灯、万灯升空、两灯相碰、星河 =======================
// 近处网格灯群：第 k 盏从第 crowdIdx[k] 朵花里升起（和远处点的公式一样）
const crowdAt = (PD, k, tt, K, L0, Lv) => { const fi = PD.crowdIdx[k], f = PD.flowerTop(fi), rr = Math.hypot(f[0], f[2]), sx = MZ.X.M.hash(k, 61), sw = MZ.X.M.hash(k, 62), tl = L0 + rr / Lv + sx * .9, age = Math.max(0, tt - tl);
  const y = f[1] + age * 1.3 + K * (.30 + .95 * sw) * MZ.X.sm(0, 2.5, age), sh = 1 - .5 * MZ.X.sm(0, 600, K) * MZ.X.sm(0, 4, age);
  return { x: (f[0] + Math.sin(age * .31 + sw * 30) * .7 * Math.min(age, 3)) * sh, y, z: (f[2] + Math.cos(age * .27 + sx * 20) * .7 * Math.min(age, 3)) * sh, on: MZ.X.sm(0, .35, tt - tl), born: tt > tl - .05, sx, sw }; };
const bandAt = (PD, ph, gA, gB, BC) => { const B = PD.BAND, R = 1300, sg = 150, c = Math.cos(ph), s = Math.sin(ph), rd = B.E1.clone().multiplyScalar(c).addScaledVector(B.E2, s); return BC.clone().addScaledVector(rd, R + gA * sg).addScaledVector(B.E3, gB * sg * .45); };
const pondB3 = (ctx, s, M) => {
  const PD = MZ.pond, V = MZ.V, X = MZ.X, T = X.THREE, t = s.t, st = t - 140, l53 = M.ref('line53'), l54 = M.ref('line54'), tZhong = M.word(54, '众'), tLai = M.word(54, '来'), l55 = M.ref('line55'), l56 = M.ref('line56'), tQiu = M.word(56, '求'), b68 = M.ref('bar68'), l57 = M.ref('line57');
  begin(PD, M);
  const tOff = l53 + .7, close = M.smooth(l53 + .2, l53 + 1.6, t);
  const poseAt = (tt) => { const h = herOnBoat(V, tt), off = M.smooth(l53 + .5, l53 + 1.6, tt), up = M.smooth(l54, l55, tt), P = V.mix(V.P.hold, standP(V), 0);
    P.bones = { ...V.P.hold.bones, ...V.hands('left', off > .3 ? 'open' : 'cup'), ...V.hands('right', off > .3 ? 'open' : 'cup'), neck: [8 - 6 * off - 12 * up, 0, 0], head: [14 - 10 * off - 24 * up, 0, 0] };
    const y = 1.02 + .08 * off, z = .27 + .05 * off; P.arms = { left: { t: [.08 + .03 * off, y, z], pole: [.6, -1, -.4], roll: 70 + 15 * off }, right: { t: [-.08 - .03 * off, y, z], pole: [-.6, -1, -.4], roll: 70 + 15 * off } };
    P.pos = [BOATP[0], h.y, BOATP[2]]; P.rotY = Math.PI + .1; const cl = M.smooth(l53 + .2, l53 + 1.6, tt); P.expr = { blink: Math.max(cl, blink(tt, 3) * (1 - cl)), relaxed: .25 + .45 * cl }; return P; };
  placeBoat(PD, t); V.at(t, l53 - .8, poseAt, 'pondB3');
  MZ.prop.markAt(V, 'left', { k: .45 * M.smooth(l53 + .4, l53 + 1.4, t) * (1 - M.smooth(l54 + 1, l55, t)) });
  // 她的灯
  const K = Kat(t, M), hand = lampInHands(V), rise = M.ease.inOut2(M.smooth(tOff, l54 + .5, t));
  // 灯边升边往她身前、身侧移（身前 = 手相对髋部的水平方向）：原来直直往上，从她头顶擦过，像顶着一朵莲花帽
  const hp = V.bones.hips.getWorldPosition(new T.Vector3()), fx = hand.x - hp.x, fz = hand.z - hp.z, fl = Math.hypot(fx, fz) || 1;
  // 偏移只在贴近她头的那段：相机从 l54 起绕着灯转，绕之前飘回原路线，机位和 deflash 的压暗时刻都不变
  const off = rise * (1 - M.smooth(l54 - .6, l54 + .2, t));
  const HL = new T.Vector3(hand.x + (fx * .4 + fz * .2) / fl * off, hand.y + .75 * rise + K, hand.z + (fz * .4 - fx * .2) / fl * off);
  // 两灯相碰的那一点（她的灯在「求」时的位置），他的灯从山寺升起飞过来
  const Kq = Kat(tQiu, M), Mp = new T.Vector3(hand.x, hand.y + .75 + Kq, hand.z - .05), tpl = PD.P.temple, TS = new T.Vector3(tpl.x - 40, tpl.y + 30, tpl.z + 10);
  const ug = M.clamp((t - (tLai + .1)) / (tQiu - .02 - (tLai + .1))), e = 1 - Math.pow(1 - Math.pow(ug, 1.5), 3);
  const side = new T.Vector3(.33, 0, 0), HIS = TS.clone().lerp(Mp.clone().add(side), e).add(new T.Vector3(0, Math.sin(Math.PI * e) * 160, 0));
  if (t > tQiu - .02) HIS.copy(Mp).add(side);
  const riseAt = (tt) => { const d = Math.max(0, tt - tQiu); return 1.5 * d * d / (d + .35); };   // 碰上后一起升：从静止缓缓起
  if (t > tQiu - .02) { HL.y = HIS.y = Mp.y + riseAt(t); HL.x = Mp.x; }
  // 相碰这一镜：按海拔 K 算，她的灯最后 0.06 秒才从画面底下冲上来，看不见相遇；改成一句里从左下慢慢升到碰点
  else if (s.scene === 'meet') { const a = 1 - M.ease.inOut2(M.clamp((t - l56) / (tQiu - .02 - l56))); HL.set(Mp.x - .085 * a, Mp.y - .13 * a, hand.z); }
  // 星河：bar68 炸开，灯铺成一圈横贯天空的星河（圈心就是两灯相碰的地方）
  const sts = t - b68, BC = Mp.clone(), B = PD.BAND; const glow = M.smooth(tQiu - .05, tQiu + .6, t);
  const ringV = (ph, gA = 0, gB = 0) => BC.clone().addScaledVector(B.E1, Math.cos(ph) * (1300 + gA * 150)).addScaledVector(B.E2, Math.sin(ph) * (1300 + gA * 150)).addScaledVector(B.E3, gB * 67.5);
  const d0 = b68 + .1 - (tQiu - .25);
  const p0V = new T.Vector3(Mp.x + .9, Mp.y + .35 + d0 * 1.2, Mp.z + 2.2 + d0 * .15), t0V = new T.Vector3(Mp.x + .15, Mp.y - .25 + d0 * 1.35, Mp.z - 3);
  const pMid = p0V.clone().lerp(ringV(.62, .25, .45), .45), d0Vec = t0V.clone().sub(p0V).normalize();
  const starCamAt = (tt) => {
    const u = M.clamp((tt - (b68 + .1)) / (l57 - (b68 + .1))), eEnter = M.smooth(0, .44, u), eLook = M.smooth(0, .46, u);
    const phCam = .62 + .60 * M.smooth(.10, 1, u), weaveA = .34 * Math.sin(u * Math.PI * 1.3 - .2), weaveB = .52 + .20 * Math.cos(u * Math.PI * 1.1);
    const flyV = ringV(phCam, weaveA, weaveB), flyLookV = ringV(phCam + .24, -weaveA * .45, weaveB * .2 - .22);
    const cpVec = p0V.clone().lerp(pMid, eEnter).lerp(pMid.clone().lerp(flyV, eEnter), eEnter);
    const dFlyVec = flyLookV.clone().sub(flyV).normalize();
    const lookDir = d0Vec.clone().lerp(dFlyVec, eLook).normalize();
    const ctVec = cpVec.clone().addScaledVector(lookDir, 100);
    const fov = 34 + 14 * M.smooth(0, .75, u);
    return { cpVec, ctVec, lookDir, fov, u, phCam };
  };
  // 从相碰到交接完整走两圈。起止角速度为零，中段匀速，避免两条直线插值穿过圆心。
  const orbit = (tt) => {
    const duration = l57 - .35 - tQiu, age = M.clamp(tt - tQiu, 0, duration);
    const ramp = .78;
    const ease = (x) => x**3 / (ramp*ramp) * (1 - .5*x/ramp);
    const arc = age < ramp ? ease(age) : age > duration-ramp
      ? duration-ramp-ease(duration-age) : age-ramp*.5;
    return 2*M.TAU*arc/(duration-ramp);
  };
  // 机位先算，再据相机轨编排双主角灯与星河灯群走廊
  const H = [HL.x, HL.y, HL.z], tp = [tpl.x, tpl.y, tpl.z];
  const head = V.bones.head.getWorldPosition(new T.Vector3());
  const keys = [[l53 - .5, [head.x + .25, head.y + .02, head.z - .95], [head.x, head.y - .12, head.z], 30], [tOff + .6, [head.x + .25, head.y + .05, head.z - .9], [head.x, head.y - .02, head.z], 30],
    [l54 - .2, [head.x + .3, head.y - .02, head.z - 1.3], [head.x, head.y + .5, head.z], 34]];
  let cp, ct, fov;
  if (t < l54 - .2) [cp, ct, fov] = path(keys, t, M);
  else if (t < l55) { const u = M.clamp((t - (l54 - .2)) / (l55 - l54 + .2)), b = M.ease.inOut2(M.smooth(.35, .9, u));
    const th = 2.9 - 1.3 * M.ease.inOut2(M.smooth(0, .6, u)), rr = 1.33 + 1.3 * M.smooth(0, .6, u), f1 = [H[0] + Math.sin(th) * rr, H[1] - .45 - .2 * M.smooth(0, .6, u), H[2] + Math.cos(th) * rr], g1 = [H[0], H[1] + .05, H[2]];
    const f2 = [head.x + Math.sin(.45) * 5.62, head.y + .88, head.z + Math.cos(.45) * 5.62], g2 = [tp[0] * .03, 4.5, tp[2] * .03];
    [cp, ct] = X.lerpCam(f1, g1, f2, g2, b); fov = 34 + 4 * b;
    const [kp, kt, kf] = path(keys, l54 - .2, M), w = M.ease.inOut2(M.smooth(0, .3, u)); [cp, ct] = X.lerpCam(kp, kt, cp, ct, w); fov = kf + (fov - kf) * w; }
  else if ((t < l56 && s.scene !== 'meet' && s.scene !== 'starRiver') || s.scene === 'climb' || s.scene === 'ascend') { const cu = M.ease.inOut2(M.clamp((t - l55) / (l56 - l55))), dt = Math.max(0, t - l56);
    const a1 = [head.x + Math.sin(.45) * 5.62, head.y + .88, head.z + Math.cos(.45) * 5.62], a2 = [H[0] + 14 + dt * 4, H[1] + 25 + dt * 8, H[2] + 24 + dt * 6]; const t1_ = [tp[0] * .03, 4.5, tp[2] * .03], t2_ = [H[0] * .2, 0, H[2] * .2 - 30]; [cp, ct] = X.lerpCam(a1, t1_, a2, t2_, cu); fov = 38 + 12 * cu; }
  else if (t < b68 + .1) { const u = M.ease.inOut2(M.clamp((t - l56) / (tQiu - .25 - l56))), a2 = [Mp.x + .80, Mp.y + .30, Mp.z + 1.95], a3 = [Mp.x + .9, Mp.y + .35, Mp.z + 2.2];
    const t2_ = [Mp.x + .12, Mp.y - .28, Mp.z - 2.6], t3_ = [Mp.x + .15, Mp.y - .25, Mp.z - 3]; [cp, ct] = X.lerpCam(a2, t2_, a3, t3_, u); fov = 34;
    if (t > tQiu - .25) { const d = t - (tQiu - .25); cp = [Mp.x + .9, Mp.y + .35 + d * 1.2, Mp.z + 2.2 + d * .15]; ct = [Mp.x + .15, Mp.y - .25 + d * 1.35, Mp.z - 3]; fov = 34; } }
  else {
    const sc = starCamAt(t); cp = [sc.cpVec.x, sc.cpVec.y, sc.cpVec.z]; ct = [sc.ctVec.x, sc.ctVec.y, sc.ctVec.z]; fov = sc.fov;
  }
  PD.cam(cp, ct, fov);
  const cpVec = new T.Vector3(cp[0], cp[1], cp[2]);
  const travel = M.smooth(tQiu, tQiu + 2.6, t);
  const tw = { th: orbit(t) };
  const hlS = .16, hlBrt = 1 + .25 * travel;
  const TW_NX = .18, TW_NY = .0, TW_NS = .105;
  // 直接取相机的实际右轴和上轴，俯拍经过垂直方向时也不会切换参考轴。
  const camBasis = (cam) => ({
    pos: cam.position.clone(), dir: cam.getWorldDirection(new T.Vector3()),
    right: new T.Vector3(1, 0, 0).applyQuaternion(cam.quaternion),
    up: new T.Vector3(0, 1, 0).applyQuaternion(cam.quaternion),
    tanH: Math.tan(cam.fov * Math.PI / 360)
  });
  // 俯拍与平视叠化时，两台相机共用花心在画面中的轨迹和视半径。
  const carryLotus = (cam, k) => {
    const b = camBasis(cam), climb = M.smooth(l55, l56 + .32, t);
    const lift = M.smooth(l56 - .12, tQiu, t);
    const halfHeight = 1.33 - .48 * climb - .13 * lift;
    const x = -.23 - .26 * climb - .13 * lift, y = .24 - .55 * climb + .39 * lift;
    const target = b.pos.addScaledVector(b.dir, halfHeight / b.tanH)
      .addScaledVector(b.right, x * halfHeight).addScaledVector(b.up, y * halfHeight);
    target.y -= .063;
    HL.lerp(target, k);
  };
  const yawH = .3 + .2 * Math.max(0, t - tOff) + Math.max(0, sts) * .4, yawS = -.4 + .3 * st;
  const kHero = (1 + .6 * glow) * hlBrt, hisOn = t > tLai - .2, kHis = (hisOn ? 1 : 0) * (1 + .6 * glow) * M.smooth(tLai - .2, tLai + .4, t) * hlBrt;
  PD.hero.mesh.visible = true; PD.hero.place({ x: HL.x, y: HL.y, z: HL.z, k: kHero, s: hlS, yaw: yawH }, st);
  if (PD.hero.light) PD.hero.light.intensity *= (1 - M.smooth(l55, l55 + 1, t)) * (.35 + .5 * rise); PD.hero.u.uLK.value = 1 + .3 * M.smooth(l56, tQiu, t) + .18 * travel; PD.his.u.uLK.value = PD.hero.u.uLK.value;
  PD.his.mesh.visible = hisOn; PD.his.place({ x: HIS.x, y: HIS.y, z: HIS.z, k: kHis, s: hlS, yaw: yawS }, st); if (PD.his.light) PD.his.light.visible = false;
  // 相机平滑取前后 1.2 秒平均，会把碰完飞向星河的几百米位移提前算进来，没碰就把灯甩出画面；所以平滑之后再守住碰点，碰完 1.3 秒并入飞向星河的轨道（拖长了后面追得更急，1.3 秒时转速峰值和原来一样，24.5°/s）
  const holdCam = () => { const u = M.ease.inOut2(M.clamp((t - l56) / (tQiu - l56))), y = Mp.y + riseAt(t) * .9, L = (a, b) => a + (b - a) * u;
    const p = new T.Vector3(Mp.x + L(.80, .9), y + L(.30, .35), Mp.z + L(1.95, 2.2)), dir = new T.Vector3(Mp.x + L(.12, .15), y + L(-.28, -.25), Mp.z + L(-2.6, -3)).sub(p).normalize();
    const right = dir.clone().cross(new T.Vector3(0, 1, 0)).normalize(), up = right.clone().cross(dir).normalize(); return { p, dir, right, up }; };
  const afterCam = (cam) => {
    // 放灯后用平滑机位的局部坐标编排近灯，远处的灯群保持世界运动。
    // 先从手边飞到画面右上，再随俯拍滑回左下，接相逢镜头。
    if (['release', 'ascend', 'climb'].includes(s.scene)) {
      const follow = M.smooth(tOff + .42, l54 - .22, t);
      if (!follow) return;
      const b = camBasis(cam), a = M.smooth(l54 - .4, l55, t), climb = M.smooth(l55, l56, t);
      const depth = 1.04 + 1.85 * a + 1.5 * Math.sin(Math.PI * climb) - .65 * climb;
      const x = .86 - 1.09 * a - .19 * climb, y = -.21 + .45 * a - .62 * climb;
      const target = b.pos.clone().addScaledVector(b.dir, depth)
        .addScaledVector(b.right, x * depth * b.tanH).addScaledVector(b.up, y * depth * b.tanH);
      HL.lerp(target, follow);
      if (t > l55) {
        carryLotus(cam, M.smooth(l55, l56 - .45, t));
        // 飞越镜头的背景灯提前缩小，距离按平滑后的真实机位计算。
        const fade = M.smooth(l55, l55 + .7, t);
        const pt = new T.Vector3();
        for (let i = 0; i < C.n; i++) {
          pt.fromBufferAttribute(C.aP, i);
          const k = M.smooth(5, 18, pt.distanceTo(cam.position));
          C.aP.setW(i, C.aP.getW(i) * (1 - fade * (1 - k)));
        }
        C.commit();
      }
      const power = PD.hero.light.intensity;
      PD.hero.place({ x: HL.x, y: HL.y, z: HL.z, k: kHero, s: hlS, yaw: yawH }, st);
      PD.hero.light.intensity = power;
      wake.position.copy(HL);
      wake.visible = true;
      wake.material.uniforms.uK.value = follow*(1-M.smooth(l56-.65,l56,t));
      return;
    }
    if (s.scene !== 'meet' && s.scene !== 'starRiver') return;
    const hc = holdCam(), go = M.clamp((t - (tQiu + .15)) / 1.3), g = go * go * go * (go * (go * 6 - 15) + 10);
    if (g < 1) {
      // 连同平滑机位的滚转一起过渡，避免退出锁定时突然跳回原姿态。
      const end = cam.quaternion.clone();
      cam.position.lerpVectors(hc.p, cam.position, g);
      cam.fov = 34 + (cam.fov - 34) * g;
      cam.lookAt(cam.position.clone().add(hc.dir));
      cam.quaternion.slerp(end, g);
      cam.updateMatrixWorld(); cam.updateProjectionMatrix();
    }
    if (t <= tQiu) {
      carryLotus(cam, 1 - M.smooth(l56 + .30, tQiu, t));
      PD.hero.place({ x: HL.x, y: HL.y, z: HL.z, k: kHero, s: hlS, yaw: yawH }, st);
      PD.hero.light.intensity = 0;
      return;
    }
    const cb = camBasis(cam), align = M.smooth(l57 - 1.85, l57 - .35, t);
    const mix = (a,b,k) => a + (b-a)*k;
    const join = M.smooth(tQiu, tQiu + 1.65, t);
    const radius = mix(.236 + .065*join, TW_NX, align);
    const depth = mix(2.3,14,travel);
    // 相机空间只插值两灯的中心、半径和前后距离，分离角从碰点连续积分。
    const startA = new T.Vector3(Mp.x, Mp.y + riseAt(t), hand.z).sub(hc.p);
    const startB = new T.Vector3(Mp.x+.33, Mp.y + riseAt(t), Mp.z).sub(hc.p);
    const initial = (axis, v) => v.dot(axis)/v.dot(hc.dir)/cb.tanH;
    const half = (axis) => (initial(axis,startB)-initial(axis,startA))*.5;
    const center = (axis) => (initial(axis,startB)+initial(axis,startA))*.5;
    const rx = mix(half(hc.right), radius, join), ry = mix(half(hc.up), 0, join);
    const dx = rx*Math.cos(tw.th) + ry*Math.sin(tw.th);
    const dy = ry*Math.cos(tw.th) - rx*Math.sin(tw.th)*.83;
    const cx = center(hc.right)*(1-join), cy = mix(center(hc.up),-.06,join)*(1-align);
    const at = (x,y,d) => cb.pos.clone().addScaledVector(cb.dir,d)
      .addScaledVector(cb.right,x*d*cb.tanH).addScaledVector(cb.up,y*d*cb.tanH);
    const put = (point, start, sign) => {
      const d = mix(start.dot(hc.dir),depth,join);
      point.copy(at(cx+sign*dx,cy+sign*dy,d));
    };
    put(HL,startA,-1); put(HIS,startB,1);
    const sFin = mix(hlS,depth*cb.tanH*mix(.215,TW_NS,travel),join);
    PD.hero.u.uBob.value = PD.his.u.uBob.value = 1-align;
    Object.assign(tw,{ center:at(cx,cy,depth),right:cb.right,up:cb.up,dir:cb.dir,
      helixR:rx*depth*cb.tanH,leadDist:depth });
    PD.hero.place({ x: HL.x, y: HL.y, z: HL.z, k: kHero, s: sFin, yaw: yawH }, st);
    PD.his.place({ x: HIS.x, y: HIS.y, z: HIS.z, k: kHis, s: sFin, yaw: yawS }, st);
  };
  // 灯群：「众生」从她身边的花里一盏盏亮起升空，bar68 后汇成升空旋臂与星河灯光隧道
  const L0 = tZhong - 140 - .5, Lv = 70; const su = PD.sky.material.uniforms; PD.sky.visible = t > tZhong - 1;
  const bt = Math.max(0, t - M.bar().t0), beatP = Math.exp(-bt * 2.8) * Math.min(1, bt * 12) * M.smooth(b68, b68 + .6, t);
  su.uTt.value = st; su.uL0.value = L0; su.uLv.value = Lv; su.uRf.value = 300; su.uAlt.value = K; su.uSt.value = sts; su.uLit.value = 1; su.uBC.value.copy(BC); su.uFlow.value = Math.max(0, sts) * .004; su.uStarB.value = M.smooth(b68 + .2, b68 + 3.5, t) * 1.2 + 1 - M.smooth(b68, b68 + .6, t); su.uCol.value = 0;
  su.uBeat.value = beatP * (.45 + .55 * M.intensity()); su.uWave.value = .56 + Math.max(0, sts) * .10;
  PD.dust.visible = PD.ribbonPts.visible = t > l56;
  const C = PD.crowd; C.mesh.visible = t > tZhong - 1; C.u.uSpin.value = .25; C.u.uBob.value = 1;
  if (!X.dry && C.mesh.visible) { const N = PD.crowdIdx.length, nAsc = Math.floor(N * .36), nCor = Math.floor(N * .72);
    for (let k = 0; k < N; k++) { const c = crowdAt(PD, k, st, K, L0, Lv); let p = new T.Vector3(c.x, c.y, c.z), cs = .1;
      if (sts > 0) { const k3 = M.smooth(c.sx * .65, c.sx * .65 + 1.95, sts); let sp;
        if (k < nAsc) { const fs = .01 + .32 * M.hash(k, 63), scA = starCamAt(b68 + .1 + fs * (l57 - (b68 + .1)));
          const upA = Math.abs(scA.lookDir.y) > .95 ? new T.Vector3(0, 0, -1) : new T.Vector3(0, 1, 0), rA = scA.lookDir.clone().cross(upA).normalize(), uA = rA.clone().cross(scA.lookDir).normalize();
          const rad = 8 + 34 * M.hash(k, 65), ang = M.hash(k, 66) * M.TAU + sts * .22;
          sp = scA.cpVec.clone().addScaledVector(scA.lookDir, 10 + 70 * M.hash(k, 64)).addScaledVector(rA, Math.cos(ang) * rad).addScaledVector(uA, (Math.sin(ang) * .75 - .45) * rad);
          cs = .1 + (.38 + .42 * M.hash(k, 67)) * k3;
        } else if (k < nCor) { const phK = .60 + M.hash(k, 63) * .88 + su.uFlow.value * .5, radOff = 14 + 56 * Math.pow(M.hash(k, 64), .75), angK = M.hash(k, 65) * M.TAU + sts * .12;
          sp = ringV(phK, Math.cos(angK) * radOff / 150, (Math.sin(angK) * radOff * .75 - 16) / 67.5); cs = .1 + (.36 + .44 * M.hash(k, 66)) * k3;
        } else { const u1 = (c.sx * 17.31 + c.sw * 3.7) % 1, u2 = (c.sw * 11.17 + c.sx * 5.3) % 1;
          sp = bandAt(PD, (M.hash(k, 63) - .5) * M.TAU + su.uFlow.value, (u1 + u2 - 1) * 1.45, (M.hash(k, 64) - .5) * 1.55, BC); cs = .1 + (.65 + .65 * M.hash(k, 66)) * k3; }
        p = p.lerp(sp, k3);
        const dv = p.clone().sub(cpVec), dist = dv.length();
        if (dist < 9.5) p.addScaledVector(dist > 1e-4 ? dv.normalize() : new T.Vector3(1, 0, 0), (9.5 - dist)*k3);
      }
      C.set(k, { x: p.x, y: c.born ? p.y : -80, z: p.z, s: cs, k: c.on * (1 + M.smooth(0,1.4,sts)*(.45 + .55 * beatP)), seed: c.sx, tilt: .06 }); } C.commit(); }
  // 满塘的花开着、花心亮着；climb 段逐块水田温和点亮尚未铺亮的金光
  const plotWave = s.scene === 'climb' || t >= l55 ? M.clamp((t - l55) / (l56 - .20 - l55)) : 0;
  PD.lotus({ leaf: 2600, leafS: 150, bud: 2600, bloom: 2600, flS: 120, gold: 2600, goldK: 1, rice: 0, clr: 2.3, ext: 750, plotWave });
  PD.ffU.uFF.value = 1 - M.smooth(l54, l55, t);
  // 天：夜 → 星（升高）→ bar68 后转入深邃靛蓝金银星河
  const hz = M.smooth(b68 + .1, b68 + 2.8, t); PD.haze.material.uniforms.uHz.value = hz; PD.haze.material.uniforms.uGoldK.value = M.smooth(b68 + 1, l57, t); PD.haze.material.uniforms.uFl.value = Math.max(0, sts);
  const mood = PD.mixO(PD.mixO(PD.MOODS.night, PD.MOODS.star, M.smooth(l55, l56, t)), PD.MOODS.gold, M.smooth(b68 + .3, b68 + 4.5, t) * .95);
  V.root.visible = t < l55 + .3; PD.boat.visible = V.root.visible;
  V.expose(.27 + .1 * rise, [.92, .96, 1.06]);
  const lamps = t < l55 ? [{ x: HL.x, y: Math.min(HL.y, 3), z: HL.z, k: (1 - M.smooth(l54, l55, t)) * 1.3 }] : [];
  const ro = PD.set(mood, { t: st, lamps, focus: [0, 1, 0], noMist: t > l55, post: { dof: t < l54 ? { d: Math.hypot(cp[0] - head.x, cp[1] - head.y, cp[2] - head.z), r: .8, k: .8 * (1 - M.smooth(tOff, l54 - .35, t)) } : null, bloom: .5 + .35 * hz, thr: .8 - .1 * hz } });
  X.render(ctx, PD.w, { ...ro, afterCam, overlay: (c) => { const glowAt = (P, k, rmin) => { const q = MZ.proj(PD.w.cam, P); if (!q.on || k <= .01) return; const r = Math.max(rmin, .35 * q.k); const g = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, r * 3); g.addColorStop(0, 'rgba(255,236,190,' + (.8 * k) + ')'); g.addColorStop(.25, 'rgba(255,170,80,' + (.35 * k) + ')'); g.addColorStop(1, 'rgba(255,120,40,0)'); c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.beginPath(); c.arc(q.x, q.y, r * 3, 0, 6.2832); c.fill(); c.restore(); };
    if (t > b68 + .15 && tw.center) { const trK = M.smooth(b68 + .15, b68 + .8, t);
      const hx0 = tw.right.clone().multiplyScalar(Math.cos(tw.th) * tw.helixR).addScaledVector(tw.up, -Math.sin(tw.th) * tw.helixR * .83), oH = HL.clone().sub(tw.center).add(hx0), oS = HIS.clone().sub(tw.center).sub(hx0);
      const tk = tw.leadDist / 14.7;   // 灯还近的时候尾迹按距离缩短，不然伸到镜头后面，像几根弦划过天空
      const pts = []; for (let i = 0; i < 20; i++) { const lag = i * .036 * Math.min(1, tk * 1.6), thLag = orbit(t-lag);
        const rLag = tw.helixR * (1 + lag * .25), cLag = tw.center.clone().addScaledVector(tw.dir, -lag * 5.2 * tk).addScaledVector(tw.up, -lag * 1.45 * tk);
        const pH = cLag.clone().addScaledVector(tw.right, -Math.cos(thLag) * rLag).addScaledVector(tw.up, Math.sin(thLag) * rLag * .83);
        const pS = cLag.clone().addScaledVector(tw.right, Math.cos(thLag) * rLag).addScaledVector(tw.up, -Math.sin(thLag) * rLag * .83);
        pts.push({ hl: i === 0 ? HL : pH.add(oH), his: i === 0 ? HIS : pS.add(oS) }); }
      c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; c.lineJoin = 'round';
      for (let pass = 0; pass < 2; pass++) for (let w = 0; w < 2; w++) { const col = w === 0 ? '255,215,110,' : '165,225,255,';
        for (let i = 0; i < pts.length - 1; i++) { const pA = w === 0 ? pts[i].hl : pts[i].his, pB = w === 0 ? pts[i + 1].hl : pts[i + 1].his;
          const q0 = MZ.proj(PD.w.cam, [pA.x, pA.y, pA.z]), q1 = MZ.proj(PD.w.cam, [pB.x, pB.y, pB.z]);
          if (!q0.on || !q1.on || q0.d < 1 || q1.d < 1) continue;
          const fade = 1 - i / (pts.length - 1), lw = Math.max(1.2, Math.min(5.5, .020 * q0.k) * fade);
          c.strokeStyle = 'rgba(' + col + (fade * fade * (pass === 0 ? .2 : .55) * trK).toFixed(3) + ')';
          c.lineWidth = lw * (pass === 0 ? 2.5 : 1);
          c.beginPath(); c.moveTo(q0.x, q0.y); c.lineTo(q1.x, q1.y); c.stroke(); } }
      c.restore();
      glowAt([HL.x, HL.y, HL.z], .48 * trK, 6); glowAt([HIS.x, HIS.y, HIS.z], .48 * trK, 6);
    }
    if (t > tOff && t < b68 + 1.5) { const kk = (.10 + .06 * M.smooth(l56 - .5, l56, t)) * M.smooth(tOff, tOff + .8, t) * (1 + .5 * glow) * (1 - M.smooth(b68, b68 + 1.5, t)); glowAt([HL.x, HL.y + .08, HL.z], kk, 3); if (hisOn && t > l56 - .5) glowAt([HIS.x, HIS.y + .08, HIS.z], kk, 3); }
    if (!hisOn || t > b68 + .15) return; const q = MZ.proj(PD.w.cam, [HIS.x, HIS.y, HIS.z]); if (!q.on || q.d < 12) return; const k = M.smooth(tLai - .2, tLai + .4, t) * M.smooth(12, 40, q.d), r = Math.max(5, .5 * q.k);
    const g = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, r * 3); g.addColorStop(0, 'rgba(255,236,190,' + (.95 * k) + ')'); g.addColorStop(.2, 'rgba(255,170,80,' + (.45 * k) + ')'); g.addColorStop(1, 'rgba(255,120,40,0)'); c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.beginPath(); c.arc(q.x, q.y, r * 3, 0, 6.2832); c.fill(); c.restore(); } });
  MZ.finish(ctx);
};
MZ.S.release = pondB3; MZ.S.ascend = pondB3; MZ.S.climb = pondB3; MZ.S.meet = pondB3; MZ.S.starRiver = pondB3;

// ======================= B4：line57 承接上一镜双花共舞 → 盘旋相融逐渐盛放为星光巨莲 =======================
MZ.S.starLotus = (ctx, s, M) => {
  const PD = MZ.pond, V = MZ.V, X = MZ.X, T = X.THREE, t = s.t, st = t - 160, l57 = M.ref('line57'), tQiu = M.word(57, '求'), b74 = M.ref('bar74');
  begin(PD, M); V.root.visible = false;
  const BC = new T.Vector3(0, 1700, -1), B = PD.BAND, LC = BC.clone().addScaledVector(B.E2, 1300);
  const su = PD.sky.material.uniforms; PD.sky.visible = PD.dust.visible = true; su.uTt.value = st; su.uL0.value = -1e4; su.uAlt.value = 600; su.uBeat.value = su.uWave.value = 0; su.uSt.value = 20; su.uLit.value = 1; su.uBC.value.copy(BC); su.uFlow.value = .03 + st * .004; su.uStarB.value = .7 - .34 * M.smooth(l57+.3,tQiu,t); su.uCol.value = .3;
  const u = M.clamp((t - (l57 - .5)) / (b74 + .5 - (l57 - .5)));
  const cp = [LC.x + 30 - 20 * u, LC.y + 150 - 40 * u, LC.z + 820 - 240 * u], ct = [LC.x, LC.y + 110 - 10 * u, LC.z], fov = 40 - 4 * u;
  PD.cam(cp, ct, fov);
  const TW_NX = .18, TW_NY = .0, TW_NS = .105;
  const camBasis = (cam) => { const d = cam.getWorldDirection(new T.Vector3()), upW = Math.abs(d.y) > .95 ? new T.Vector3(0, 0, -1) : new T.Vector3(0, 1, 0);
    const right = d.clone().cross(upW).normalize(), up = right.clone().cross(d).normalize();
    return { pos: cam.position.clone(), dir: d, right, up, tanH: Math.tan(cam.fov * Math.PI / 360) }; };
  // 叠化窗口 [170.10, 170.70] 全程锁定双花屏幕坐标与上镜 starRiver 完全重合；过切后盘旋融成待放花苞并聚满萤火虫，「求」开唱前 0.1 秒（172.5，播放器上 176.5，用户定）以原速 2/3 随萤火虫缓舒盛放成星光巨莲
  const tBloom = tQiu - .1, burstSpeed = 2 / 3;
  const converge = M.ease.inOut2(M.smooth(l57 + .25, tQiu - .22, t)), orbShrink = 1 - M.ease.in2(M.smooth(l57 + 1.05, tQiu - .12, t)), trFade = 1 - M.smooth(l57 + 1.05, tQiu - .05, t);
  const asm = M.ease.inOut2(M.smooth(l57 + .30, tQiu - .10, t)), burstAge = Math.max(0, t - tBloom), burstEff = burstAge * burstSpeed, brU = M.clamp(burstEff / 1.05);
  const lotScale = 42 + 108 * M.ease.out3(asm) + 12 * M.ease.out3(M.clamp(burstEff / 1.2));
  const orbAng = converge * 1.45, heartW = new T.Vector3(LC.x, LC.y + .72 * lotScale, LC.z);
  const twinA = new T.Vector3(), twinB = new T.Vector3(), center3 = new T.Vector3(), camR = new T.Vector3(), camU = new T.Vector3(), camDir = new T.Vector3();
  let sep = 0;
  const lu = PD.lotusU; PD.lotusMesh.visible = PD.lotusPts.visible = PD.budFF.visible = true; PD.lotusMesh.position.copy(LC); PD.lotusMesh.scale.setScalar(lotScale);
  lu.uLC.value.copy(LC); lu.uLS.value = lotScale; lu.uAsm.value = asm;
  const preBreath = .05 * (1 - M.smooth(tBloom - .25, tBloom, t));
  lu.uBloom.value = burstAge <= 0 ? preBreath : M.clamp(1 - Math.pow(1 - brU, 3.6) + .04 * Math.sin(brU * Math.PI * 2) * Math.exp(-brU * 3.5), 0, 1.06);
  lu.uSway.value = M.smooth(tBloom + .5, tBloom + 1.7, t);
  lu.uLB.value = M.smooth(l57 + .30, tQiu - .35, t) * (1 + .42 * Math.exp(-burstEff * 1.1) * M.smooth(tBloom - .02, tBloom + .18, t) + .18 * M.smooth(tBloom, tBloom + .75, t)); lu.uTt2.value = st;
  lu.uTw.value = M.ease.inOut2(M.smooth(l57 + .35, tQiu - .12, t)); lu.uTwB.value = M.smooth(tBloom - .04, tBloom + .42, t) * (1 - .25 * M.smooth(tBloom + 3.0, b74, t));
  const ffVis = M.smooth(l57 + .35, l57 + 1.05, t), ffCoc = M.ease.inOut2(M.smooth(l57 + .32, tQiu - .15, t));
  PD.budFFU.uVis.value = ffVis; PD.budFFU.uCocoon.value = ffCoc; PD.budFFU.uBurst.value = burstEff;
  const afterCam = (cam) => {
    const cb = camBasis(cam), dist = cb.pos.distanceTo(LC);
    camR.copy(cb.right); camU.copy(cb.up); camDir.copy(cb.dir);
    const sep0 = TW_NX * cb.tanH * dist, s0 = TW_NS * cb.tanH * dist;
    const c0 = cb.pos.clone().addScaledVector(cb.dir, dist).addScaledVector(cb.up, TW_NY * cb.tanH * dist);
    sep = sep0 * (1 - .58 * converge);
    center3.copy(c0).lerp(heartW, asm);
    twinA.copy(center3).addScaledVector(cb.right, -Math.cos(orbAng) * sep).addScaledVector(cb.up, Math.sin(orbAng) * sep * .48);
    twinB.copy(center3).addScaledVector(cb.right, Math.cos(orbAng) * sep).addScaledVector(cb.up, -Math.sin(orbAng) * sep * .48);
    lu.uTwinA.value.copy(twinA); lu.uTwinB.value.copy(twinB);
    const twinS = s0 * (1 + .45 * converge) * orbShrink;
    if (orbShrink > .02) {
      PD.hero.mesh.visible = PD.his.mesh.visible = true;
      PD.hero.u.uBob.value = PD.his.u.uBob.value = 0;
      PD.hero.u.uLK.value = PD.his.u.uLK.value = 1.6 + 1.2 * converge;
      PD.hero.place({ x: twinA.x, y: twinA.y, z: twinA.z, k: 1.6 + 1.2 * converge, s: twinS, yaw: .4 + orbAng * 1.2 }, st);
      PD.his.place({ x: twinB.x, y: twinB.y, z: twinB.z, k: 1.6 + 1.2 * converge, s: twinS, yaw: -.4 - orbAng * 1.2 }, st);
    }
  };
  const pu = PD.lotusPts.material.uniforms; pu.uBC.value.copy(BC);
  PD.haze.material.uniforms.uHz.value = 1 - .62 * asm; PD.haze.material.uniforms.uGoldK.value = .8 * (1 - asm); PD.haze.material.uniforms.uFl.value = st;
  PD.lotus({ leaf: 2600, bud: 2600, bloom: 2600, gold: 2600, goldK: 1, rice: 0 });
  const ro = PD.set(PD.mixO(PD.MOODS.star, PD.MOODS.gold, .7), { t: st, noMist: true, post: { bloom: .48 + .14 * Math.exp(-burstEff * 1.4) * (burstEff > 0 ? 1 : 0), thr: .92 - .06 * Math.exp(-burstEff * 1.4) * (burstEff > 0 ? 1 : 0) } });
  const starOvr = (c) => {
    if (trFade > .01) {
      c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
      for (const [isHis, col, baseA] of [[0, '255,215,110,', orbAng], [1, '165,225,255,', orbAng + Math.PI]]) {
        for (let i = 0; i < 20; i++) {
          const lag = i * .038, angL = baseA - lag * 1.4, rL = sep * (1 + lag * .45);
          const p0 = center3.clone().addScaledVector(camR, -Math.cos(angL) * rL).addScaledVector(camU, Math.sin(angL) * rL * .48).addScaledVector(camDir, lag * 18);
          const angL2 = baseA - (i + 1) * .038 * 1.4, rL2 = sep * (1 + (i + 1) * .038 * .45);
          const p1 = center3.clone().addScaledVector(camR, -Math.cos(angL2) * rL2).addScaledVector(camU, Math.sin(angL2) * rL2 * .48).addScaledVector(camDir, (i + 1) * .038 * 18);
          const q0 = MZ.proj(PD.w.cam, i === 0 ? (isHis ? twinB : twinA).toArray() : p0.toArray()), q1 = MZ.proj(PD.w.cam, p1.toArray());
          if (!q0.on || !q1.on) continue;
          const fade = (1 - i / 20) * trFade;
          c.strokeStyle = 'rgba(' + col + (fade * .72).toFixed(3) + ')'; c.lineWidth = Math.max(1.2, 4.2 * fade);
          c.beginPath(); c.moveTo(q0.x, q0.y); c.lineTo(q1.x, q1.y); c.stroke();
        }
        const pw = (isHis ? twinB : twinA).toArray(), qw = MZ.proj(PD.w.cam, pw);
        if (qw.on) { const gr = 30 + 18 * converge, g = c.createRadialGradient(qw.x, qw.y, 0, qw.x, qw.y, gr); g.addColorStop(0, 'rgba(' + col + (.78 * trFade).toFixed(3) + ')'); g.addColorStop(1, 'rgba(' + col + '0)'); c.fillStyle = g; c.beginPath(); c.arc(qw.x, qw.y, gr, 0, 6.2832); c.fill(); }
      }
      c.restore();
    }
    if (ffVis > .01) {
      c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
      const cam = PD.w.cam, dtEff = .05 * burstSpeed, eK = burstEff > 0 ? 1 - Math.exp(-burstEff * 2.1) : 0;
      const eKPrev = burstEff > dtEff ? 1 - Math.exp(-(burstEff - dtEff) * 2.1) : 0;
      for (let i = 0; i < 85; i++) {
        const sgn = i % 2 === 0 ? 1 : -1, h = M.hash(i, 71), vsh = .10 + .82 * h;
        const budR = (.20 + .56 * Math.pow(Math.max(0, Math.sin(vsh * 2.85)), .82)) * (1 - .68 * M.smooth(.52, 1, vsh));
        const rShell = budR * (1.58 - .46 * ffCoc + .22 * M.hash(i, 72)), yBud = .10 + vsh * 1.44;
        const a0 = M.hash(i, 73) * M.TAU + st * (.7 + .85 * M.hash(i, 74)) * sgn + h * 2.5;
        const ptAt = (bA, kE) => { const rN = rShell + kE * (2.6 + 4.4 * M.hash(i, 75)) + bA * .35;
          const aN = a0 + kE * 1.2 * sgn, yN = yBud + (h - .36) * kE * (2.2 + 2.5 * M.hash(i, 76));
          return [LC.x + Math.cos(aN) * rN * lotScale, LC.y + yN * lotScale, LC.z + Math.sin(aN) * rN * lotScale]; };
        const q1 = MZ.proj(cam, ptAt(burstEff, eK)); if (!q1.on) continue;
        const tailDt = burstEff > dtEff ? dtEff : .08, ptPrev = burstEff > dtEff ? ptAt(burstEff - dtEff, eKPrev) : (() => {
          const aP = a0 - tailDt * (.7 + .85 * M.hash(i, 74)) * sgn; return [LC.x + Math.cos(aP) * rShell * lotScale, LC.y + yBud * lotScale, LC.z + Math.sin(aP) * rShell * lotScale]; })();
        const q0 = MZ.proj(cam, ptPrev), twk = .55 + .45 * Math.sin(st * (3.5 + 2 * M.hash(i, 77)) + i);
        const al = ffVis * twk * (.78 + .35 * Math.exp(-burstEff * 1.2) * (burstEff > 0 ? 1 : 0)) * (1 - .45 * M.smooth(2.5, 5.5, burstEff));
        const col = M.hash(i, 78) > .45 ? '120,215,255' : '214,152,255';
        if (q0.on && Math.hypot(q1.x - q0.x, q1.y - q0.y) > 1.5) {
          c.strokeStyle = `rgba(${col},${(.52 * al).toFixed(3)})`; c.lineWidth = Math.max(1.2, (2.2 + 1.6 * M.hash(i, 79)) * (burstEff > 0 ? 1.35 : .85));
          c.beginPath(); c.moveTo(q0.x, q0.y); c.lineTo(q1.x, q1.y); c.stroke();
        }
        const rr = (4.5 + 6.5 * M.hash(i, 80)) * (burstEff > 0 && burstEff < 1.2 ? 1 + .45 * Math.exp(-burstEff * 1.6) : 1);
        const fg = c.createRadialGradient(q1.x, q1.y, 0, q1.x, q1.y, rr * 2.2);
        fg.addColorStop(0, `rgba(255,252,225,${(.92 * al).toFixed(3)})`); fg.addColorStop(.32, `rgba(${col},${(.52 * al).toFixed(3)})`); fg.addColorStop(1, `rgba(${col},0)`);
        c.fillStyle = fg; c.beginPath(); c.arc(q1.x, q1.y, rr * 2.2, 0, 6.2832); c.fill();
      }
      if (burstEff > 0 && burstEff < 1.8) {
        const qC = MZ.proj(cam, [LC.x, LC.y + .72 * lotScale, LC.z]), bFade = Math.sin(M.clamp(burstEff / 1.8) * Math.PI) * Math.exp(-burstEff * .9);
        if (qC.on && bFade > .01) {
          const rRing = (40 + 520 * (1 - Math.exp(-burstEff * 2.6))) * (qC.k / 1400);
          const rg = c.createRadialGradient(qC.x, qC.y, rRing * .55, qC.x, qC.y, rRing);
          rg.addColorStop(0, 'rgba(255,236,160,0)'); rg.addColorStop(.68, `rgba(255,232,148,${(.28 * bFade).toFixed(3)})`); rg.addColorStop(1, 'rgba(205,255,155,0)');
          c.fillStyle = rg; c.beginPath(); c.arc(qC.x, qC.y, rRing, 0, 6.2832); c.fill();
        }
      }
      c.restore();
    }
    const dx = ((1 - lu.uTw.value) * .14 + .045) * lotScale, sy = LC.y + .72 * lotScale, br = (.45 + .55 * lu.uTwB.value) * lu.uLB.value;
    if (br <= .02) return;
    c.save(); c.globalCompositeOperation = 'lighter';
    for (const [sx, col, rCol] of [[-1, '255,220,132', '255,244,210'], [1, '180,232,255', '235,248,255']]) {
      const pStar = asm < .95 ? new T.Vector3().lerpVectors(sx < 0 ? twinA : twinB, new T.Vector3(LC.x + sx * dx, sy, LC.z), M.smooth(.22, .95, asm)) : new T.Vector3(LC.x + sx * dx, sy, LC.z);
      const q = MZ.proj(PD.w.cam, pStar.toArray()); if (!q.on) continue;
      const rr = (10 + 18 * lu.uTwB.value) * (q.k / 1400);
      const g = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, rr * 2.4);
      g.addColorStop(0, `rgba(${rCol},${(.85 * br).toFixed(3)})`); g.addColorStop(.28, `rgba(${col},${(.42 * br).toFixed(3)})`); g.addColorStop(1, `rgba(${col},0)`);
      c.fillStyle = g; c.beginPath(); c.arc(q.x, q.y, rr * 2.4, 0, 6.2832); c.fill();
      c.strokeStyle = `rgba(${rCol},${(.65 * br).toFixed(3)})`; c.lineWidth = Math.max(.8, 1.3 * (q.k / 1400));
      for (const [ax, ay] of [[1, 0], [0, 1]]) { const len = rr * (1.8 + .9 * lu.uTwB.value); c.beginPath(); c.moveTo(q.x - ax * len, q.y - ay * len); c.lineTo(q.x + ax * len, q.y + ay * len); c.stroke(); }
    }
    c.restore();
  };
  X.render(ctx, PD.w, { ...ro, afterCam, overlay: starOvr }); MZ.finish(ctx);
};
})();
