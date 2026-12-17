// shots_seg3.js —— 副歌一（bar30 71.99 – line32 103.16），全在苦海世界（world_sea.js）：
// sea（dive / walls / crack，一镜到底）河变苦海、浪墙囚人、云裂光落 → goldLotus 金莲破水开瓣、万灯从近到远亮到天边 → ferry 俯拍灯河、来世两灯相碰
// → galaxy 拔到云上、灯旋成银河 → onLotus 她立在莲瓣上向光伸手、灯群绕身升起 → faceDawn 脸的大特写、含泪闭眼、灯熄天白
(() => {
const MZ = window.MZ, PI = Math.PI;
const LP = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), NRM = (a) => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
let TC = null;
const TM = (M) => TC || (TC = { b30: M.ref('bar30'), l24: M.ref('line24'), ku: M.word(24, '苦'), qiu: M.word(24, '囚'), l25: M.ref('line25'), l26: M.ref('line26'), hua: M.word(26, '华'),
  l27: M.ref('line27'), l28: M.ref('line28'), lai: M.word(28, '来'), shi: M.word(28, '世'), l29: M.ref('line29'), l30: M.ref('line30'), q1: M.word(30, '求'), b39: M.ref('bar39'),
  l31: M.ref('line31'), b42: M.ref('bar42'), q2: M.word(31, '求'), end: M.ref('line32') });
// 机位样条：K = [[t, [值…]], …]，按时间的 Hermite（首尾速度 0，中间不停顿）
const path = (K, t) => { const n = K.length; if (t <= K[0][0]) return K[0][1].slice(); if (t >= K[n - 1][0]) return K[n - 1][1].slice();
  let i = 0; while (t > K[i + 1][0]) i++;
  const a = K[i], b = K[i + 1], h = b[0] - a[0], s = (t - a[0]) / h, s2 = s * s, s3 = s2 * s;
  const tg = (j) => (j <= 0 || j >= n - 1) ? K[j][1].map(() => 0) : K[j + 1][1].map((v, k) => (v - K[j - 1][1][k]) / (K[j + 1][0] - K[j - 1][0]));
  const ma = tg(i), mb = tg(i + 1);
  return a[1].map((v, k) => (2 * s3 - 3 * s2 + 1) * v + (s3 - 2 * s2 + s) * h * ma[k] + (-2 * s3 + 3 * s2) * b[1][k] + (s3 - s2) * h * mb[k]); };
const prep = (inV) => { const P = MZ.prop || {}; for (const k of ['pin', 'mark', 'brazier', 'letter']) if (P[k]) P[k].visible = false;
  const V = MZ.V, SE = MZ.sea; V.root.visible = inV; if (inV && V.root.parent !== SE.w.sc) SE.w.sc.add(V.root); };
// 头发的风（只动头发的弹簧骨，裙摆不动）：在 poseAt 里按步进时间设，镜头画完还原
let HJ = null;
const hairJ = () => HJ || (HJ = [...MZ.V.vrm.springBoneManager.joints].filter(j => /Hair/.test(j.bone.name)).map(j => ({ j, d: j.settings.gravityDir.clone(), p: j.settings.gravityPower })));
const wind = (dir, pw) => { const d = NRM(dir); for (const h of hairJ()) { h.j.settings.gravityDir.set(d[0], d[1], d[2]); h.j.settings.gravityPower = pw; } };
const calmHair = () => { for (const h of hairJ()) { h.j.settings.gravityDir.copy(h.d); h.j.settings.gravityPower = h.p; } };
const inHands = (rotY) => { const V = MZ.V, TH = V.THREE, l = V.bones.leftHand.getWorldPosition(new TH.Vector3()), r = V.bones.rightHand.getWorldPosition(new TH.Vector3()), c = l.add(r).multiplyScalar(.5);
  return [c.x + Math.sin(rotY) * .05, c.y + .02, c.z + Math.cos(rotY) * .05]; };
const toW = (pos, rotY, p) => [pos[0] + p[0] * Math.cos(rotY) + p[2] * Math.sin(rotY), pos[1] + p[1], pos[2] - p[0] * Math.sin(rotY) + p[2] * Math.cos(rotY)];

// ---------- 她的姿势（局部常量，不挂 MZ.V.P） ----------
const HN = (s, n) => MZ.V.hands(s, n), CUP = () => ({ ...HN('left', 'cup'), ...HN('right', 'cup') });
const ARM = (lt, rt, lp, rp, roll, rroll = roll) => ({ left: { t: lt, pole: lp, roll }, right: { t: rt, pole: rp, roll: rroll } });
const twistTo = (V, side, wantBack, k) => {
  const T = MZ.X.THREE, lo = V.bones[side + 'LowerArm'], hd = V.bones[side + 'Hand']; if (!lo || !hd || k <= 0) return;
  V.root.updateMatrixWorld(true);
  const wp = (n) => V.bones[side + n].getWorldPosition(new T.Vector3()), p = wp('Hand'), sg = side === 'left' ? 1 : -1;
  const ax = p.clone().sub(lo.getWorldPosition(new T.Vector3())).normalize();
  const f = wp('MiddleProximal').sub(p).normalize(), ac = wp('IndexProximal').sub(wp('LittleProximal'));
  const kn = ac.addScaledVector(f, -ac.dot(f)).normalize(), u = new T.Vector3().crossVectors(kn, f).multiplyScalar(sg);
  const uP = u.clone().addScaledVector(ax, -u.dot(ax)), w0 = new T.Vector3(...wantBack), wP = w0.clone().addScaledVector(ax, -w0.dot(ax));
  if (uP.lengthSq() < 1e-4 || wP.lengthSq() < 1e-4) return;
  uP.normalize(); wP.normalize();
  const ang = Math.atan2(ax.dot(new T.Vector3().crossVectors(uP, wP)), uP.dot(wP)) * k;
  const q = new T.Quaternion().setFromAxisAngle(ax, ang), wq = lo.getWorldQuaternion(new T.Quaternion()), pq = lo.parent.getWorldQuaternion(new T.Quaternion());
  lo.quaternion.copy(pq.invert().multiply(q.multiply(wq))); lo.updateMatrixWorld(true);
  V.vrm.humanoid.update(); V.root.updateMatrixWorld(true);
};
const P_hold = { bones: { spine: [2, 0, 0], neck: [6, 0, 0], head: [14, 0, 0], ...CUP() }, arms: ARM([.07, 1.02, .26], [-.07, 1.02, .26], [.6, -1, -.4], [-.6, -1, -.4], 70) };
const P_guard = { bones: { spine: [10, 0, 0], chest: [7, 0, 0], upperChest: [3, 0, 0], neck: [8, 0, 0], head: [14, 0, 0], ...CUP() }, arms: ARM([.05, 1.08, .18], [-.05, 1.08, .18], [.9, -.6, -.2], [-.9, -.6, -.2], 78) };
const P_up = { bones: { spine: [-3, 0, 0], chest: [-4, 0, 0], neck: [-10, 0, 0], head: [-22, 0, 0], ...CUP() }, arms: ARM([.07, .99, .25], [-.07, .99, .25], [.6, -1, -.4], [-.6, -1, -.4], 70) };
const P_gaze = { bones: { spine: [-2, 0, 0], neck: [-5, 0, 0], head: [-12, 0, 0], ...CUP() }, arms: ARM([.07, 1.04, .27], [-.07, 1.04, .27], [.6, -1, -.4], [-.6, -1, -.4], 70) };
const P_offer = { bones: { spine: [-4, 0, 0], chest: [-3, 0, 0], neck: [-6, 0, 0], head: [-14, 0, 0], ...CUP() }, arms: ARM([.075, 1.26, .46], [-.075, 1.26, .46], [.6, -1, -.1], [-.6, -1, -.1], 62) };
const P_reach = { bones: { spine: [-5, 0, 0], chest: [-4, 0, 0], neck: [-8, 0, 0], head: [-18, 0, 0], ...HN('left', 'relax'), ...MZ.V.fingers('right', [8, 10, 12, 15], 8) }, arms: ARM([.07, 1.16, .16], [-.16, 1.30, .48], [.8, -1, -.3], [-.6, -.8, -.2], 10, 0) };
const P_heart = { bones: { spine: [-2, 0, 0], neck: [-4, 0, 0], head: [-8, 0, 0], ...HN('left', 'relax'), ...HN('right', 'relax') }, arms: ARM([.035, 1.16, .15], [-.02, 1.13, .17], [.9, -1, -.2], [-.9, -1, -.2], 5) };
const mixA = (a, b, k) => ({ t: LP(a.t, b.t, k), pole: LP(a.pole, b.pole, k), roll: a.roll + (b.roll - a.roll) * k });
const mixP = (a, b, k) => { const o = MZ.V.mix(a, b, k); o.arms = { left: mixA(a.arms.left, b.arms.left, k), right: mixA(a.arms.right, b.arms.right, k) }; return o; };
const breathe = (P, t) => { const c = P.bones.chest || [0, 0, 0]; P.bones.chest = [c[0] + 1.1 * Math.sin(t * 1.75), c[1], c[2]]; return P; };

// ---------- 苦海的状态（全按时间算） ----------
const ROT = (t, T) => { const a = T.l29, b = T.l30, u = M0().clamp((t - a) / (b - a)); return .015 * Math.max(0, t - T.l28 + .6) + .035 * ((b - a) * (u ** 3 - u ** 4 / 2) + Math.max(0, t - b)); };
const M0 = () => MZ.X.M;
const litT = (T, r0, sd) => T.l27 + 2.18 * Math.pow(Math.max(0, r0 - 25) / 6000, 1 / 2.6) + sd * .12;
const seaWorld = (t, M, T) => {
  const sm = (a, b) => M.smooth(a, b, t), E = M.ease, CY = MZ.sea.P.cloudY, age = t - T.l26;
  const amp = (.25 + .95 * sm(T.b30 + .45, T.b30 + 1.4)) * (1 - .35 * sm(T.l26, T.l28));
  const wH = (3 * sm(T.l24 - .3, T.ku) + 6.5 * sm(T.ku - .2, T.qiu + .05)) * (1 - sm(T.l25 + .9, T.l26 - .1));
  const wR = 19 - 8 * sm(T.l24, T.qiu + .1) + 7 * sm(T.l25 + .9, T.l26), curl = .55 * sm(T.ku, T.qiu + .1) * (1 - sm(T.l25 + .3, T.l25 + 1.5));
  const mound = [2.2 * sm(T.l26 - .6, T.l26 - .05) * (1 - sm(T.l26, T.l26 + .3)), 8 + 16 * Math.max(0, age), age > 0 ? 1.6 * Math.exp(-age * .9) : 0, age > 0 ? M.smooth(0, .12, age) * Math.exp(-age * .55) : 0];
  const lr = M.clamp((t - T.l27) / (T.l28 - .2 - T.l27)), litR = t < T.l27 ? 0 : 25 + 6000 * lr ** 2.6;
  const bY = CY * (1 - E.inOut2(M.clamp((t - (T.l25 + .7)) / (T.l26 - .35 - T.l25 - .7))));
  return { t: t - T.b30,
    st: { amp, calm: sm(T.l26 - .2, T.l26 + .3), calmR: Math.max(0, t - T.l26 + .2) * 70, wall: [wR, wH, 3.2, curl], mound },
    lotus: { rise: -30 + 28.8 * E.out3(M.clamp((t - (T.l26 - .25)) / 1.6)), open: sm(T.hua - .15, T.l27 - .1), glow: .15 + 1.65 * sm(T.l26 - .1, T.hua + .6), sea: sm(T.l26 - .1, T.hua + .8), light: 30 * sm(T.l26 - .1, T.hua + .6) },
    crack: sm(T.l25 + .2, T.l25 + 1.6) * (1 - sm(T.l27, T.l28)), beam: { k: sm(T.l25 + .55, T.l25 + 1.3) * (1 - .55 * sm(T.l26 + .3, T.l27 + 1)), y: bY, spot: sm(T.l26 - .9, T.l26 - .3) * (1 - sm(T.l26 + .2, T.l27)) * 1.5 },
    hole: Math.max(0, t - T.l26 + .5) * 28, field: [litR, sm(T.l27, T.l27 + .5), sm(T.l28, T.l29 + 1), ROT(t, T)],
    spray: { age: age + .1, k: age > -.1 && age < 3.6 ? 1 : 0 }, dawn: sm(T.b42 - .1, T.end - .2) };
};
// 万盏灯：沿六条旋臂（和海面灯海一套）流向金莲；点亮时间按离金莲多远，从近到远
const crowdXZ = (i, t, T) => { const SE = MZ.sea, s = SE.seed[i], L = SE.P.lotus, flow = Math.max(0, t - T.l28 + .6), r = Math.max(23 + 3 * s.sd, s.r0 - s.sp * (1 + s.r0 / 250) * flow), rot = ROT(t, T);
  const a = s.fld ? s.a0 + rot * .5 : s.arm * PI / 3 + .433 * Math.log(r / 20 + 1) + rot + s.lat * (2.5 + .06 * r) / r;
  return [L[0] + Math.cos(a) * r, L[2] + Math.sin(a) * r]; };
const placeCrowd = (t, T, M, o = {}) => { const SE = MZ.sea, C = SE.crowd, on0 = t > T.l27 - .1; C.mesh.visible = on0; C.glow.visible = on0; if (!on0) return;
  const big = 1 + 1.3 * M.smooth(T.l29, T.l29 + 2.5, t);
  for (let i = 0; i < SE.NC; i++) { const s = SE.seed[i]; let [x, z] = crowdXZ(i, t, T);
    const db = Math.hypot(x, z); if (db < 3.2) { x *= 3.2 / (db || 1); z *= 3.2 / (db || 1); }
    if (o.pair) { const dx = x - o.pair[0], dz = z - o.pair[1], d = Math.hypot(dx, dz); if (d < 1.5) { x = o.pair[0] + dx / (d || 1) * 1.5; z = o.pair[1] + dz / (d || 1) * 1.5; } }
    const tl = litT(T, s.r0, s.sd), off = o.off ? 1 - M.smooth(o.off + s.sd * 2.2, o.off + s.sd * 2.2 + .6, t) : 1;
    C.set(i, { x, y: SE.h(x, z) - .012, z, s: .17 * M.smooth(tl - .45, tl + .15, t) * big, yaw: s.a0, k: M.smooth(tl, tl + .5, t) * off * (.8 + .3 * s.sp), seed: s.sd, tilt: .035 }); }
  C.commit(); };
const hideLamps = (...Ls) => { for (const L of Ls) { L.mesh.visible = false; if (L.glow) L.glow.visible = false; if (L.light) L.light.intensity = 0; } };

// ================= sea（bar30 dive / line24 walls / line25 crack）+ goldLotus（line26 / line27 lights）：一镜到底 =================
const bob = (tt) => .035 * Math.sin(tt * 1.3) + .018 * Math.sin(tt * 2.1 + 1);
const boatPhase = (M, t, T) => { const E = M.ease.inOut2, sm = (a, b) => E(M.smooth(a, b, t));
  const guard = sm(T.ku - .7, T.qiu + .15) * (1 - sm(T.l25 + .1, T.l25 + 1.1)), up = sm(T.l25 + .2, T.l25 + 1.3), gaze = sm(T.l26 - .2, T.l26 + 1.2);
  return { guard, up, gaze, rotY: PI + .85 * guard }; };
const poseBoat = (M, t, T) => {
  const ph = boatPhase(M, t, T), W = seaWorld(t, M, T);
  let P = mixP(P_hold, P_guard, ph.guard); P = mixP(P, P_up, ph.up * (1 - ph.gaze)); P = mixP(P, P_gaze, ph.gaze); breathe(P, t);
  P.pos = [0, bob(t - T.b30) + .045, 0]; P.rotY = ph.rotY;
  const L = MZ.sea.P.lotus, lan = [Math.sin(ph.rotY) * .3, .95, Math.cos(ph.rotY) * .3];
  P.look = LP(LP(lan, [L[0], Math.max(12, W.beam.y), L[2]], ph.up), [L[0], 14, L[2]], ph.gaze);
  const sur = .35 * M.smooth(T.l26 - .1, T.l26 + .4, t) * (1 - M.smooth(T.l26 + 1.5, T.l27, t));
  P.expr = { blink: MZ.blink(t, 2), sad: .25 + .3 * ph.guard - .2 * ph.gaze, surprised: sur, relaxed: .1 + .2 * ph.gaze };
  // 风往侧下方吹：往上吹会把长发吹成齐肩短发的轮廓
  wind([1, -.45, .3], .1 + .1 * ph.guard + .03 * Math.sin(t * 2.3));
  return P;
};
const seaCam = (t, M, T) => {
  const dEnd = T.b30 + 2.05, P1 = [-1.6, 1.9, -3.2], G1 = [0, 1.15, 0];
  if (t < dEnd) {   // 镜头在转场雾色里缓缓下滑、推进，随后俯冲到小舟。从她身后（−z）扎下来、一路朝 +z 看
    const e = M.ease.inOut3(M.clamp((t - (T.b30 + .35)) / (dEnd - T.b30 - .35))), drift = M.clamp((t - (T.b30 - .6)) / 2.6);
    const P0 = [-30 + 5 * drift, 256 - 10 * drift, -174 + 14 * drift], C = [-18, 40, -46], q = 1 - e, pos = P0.map((v, k) => q * q * v + 2 * q * e * C[k] + e * e * P1[k]);
    return [...pos, ...LP([0, 0, -10], G1, e), 52 - 10 * e];
  }
  const L = MZ.sea.P.lotus;
  const K = [
    [dEnd, [...P1, ...G1, 42]],
    [T.qiu, [-2.5, 1.3, -1.5, 0, 1.0, .1, 45]],
    [T.l25 + .2, [-2.4, 1.25, .1, 0, 1.15, 0, 46]],   // 转到她身后的半路上镜头一直看着她
    [T.l25 + 1.4, [-1.4, 1.3, 4.8, L[0], 30, L[2], 50]],
    [T.l26 - .3, [-1.8, 1.6, 6.2, L[0], 10, L[2], 51]],
    [T.l26 + 2.0, [-5, 4.5, 17, L[0], 12, L[2], 52]],
    [T.l27 + .8, [-10, 16, 48, L[0], 8, L[2], 54]],
    [T.l28 + .5, [-15, 30, 80, L[0], 5, L[2], 55]]];
  // 注视点先换成沿视线 6 米处的点再插：近处的她、几十米高的光柱直接插，视线会被远的那个甩过去
  const dir6 = (a) => { const d = [a[3] - a[0], a[4] - a[1], a[5] - a[2]], l = Math.hypot(...d) || 1; return [a[0], a[1], a[2], a[0] + d[0] / l * 6, a[1] + d[1] / l * 6, a[2] + d[2] / l * 6, a[6]]; };
  return path(K.map(([kt, a]) => [kt, dir6(a)]), t);
};
const seaShot = (ctx, s, M) => {
  const t = s.t, T = TM(M), SE = MZ.sea, V = MZ.V; prep(true);
  const W = seaWorld(t, M, T), tt = W.t;
  SE.boat.visible = true; SE.boat.position.set(0, bob(tt) + .08, 0); SE.boat.rotation.set(.012 * Math.sin(tt * 1.1), 0, .02 * Math.sin(tt * .9 + 1));
  V.at(t, T.b30, (u) => poseBoat(M, u, T), 'mzSeaBoat'); calmHair();
  const ph = boatPhase(M, t, T), lp = inHands(ph.rotY);
  SE.hero.mesh.visible = true; SE.hero.place({ x: lp[0], y: lp[1], z: lp[2], s: .16, k: 1, yaw: .4, seed: .3 }, tt);
  hideLamps(SE.swarm, SE.pair);
  const c = seaCam(t, M, T); // 开瓣时让金莲占据画面中心，保留前景小舟作尺度参照。
  const reveal = M.smooth(T.l26 - .38, T.l26 + 1.6, t) * (1 - M.smooth(T.l27, T.l28, t));
  c[0] += 3.15 * reveal;
  c[3] += 2.88 * reveal;
  c[4] -= .48 * reveal;
  SE.cam(c.slice(0, 3), c.slice(3, 6), c[6] - 14 * reveal);
  const L = SE.P.lotus, crk = M.smooth(T.l25, T.l25 + 1.5, t) * (1 - M.smooth(T.l26 - .4, T.l26 + .2, t));
  const ro = SE.set('storm', { ...W, to: 'gold', k: M.smooth(T.l25 + .9, T.l26 + 1.6, t), lamp: [lp[0], lp[1] + .08, lp[2], 1], focus: [0, 1, 0],
    rayAt: crk > .5 ? [L[0], SE.P.cloudY, L[2]] : [L[0], W.lotus.rise + 13, L[2]] });
  placeCrowd(t, T, M);   // 灯浮在浪上：要在 set 写好此刻的海面状态之后
  ro.exp *= .55 + .45 * M.smooth(T.b30 + 1.1, T.b30 + 2.2, t);   // 先收：高空看满海白沫很亮，压着曝光冲下去，到小舟边（暗水）再放开——不然一亮一暗像闪
  ro.exp *= 1 - .55 * M.smooth(T.l25 + .3, T.l25 + .55, t) * (1 - M.smooth(T.l25 + 1.45, T.l25 + 2.45, t));   // 镜头转向被照亮的浪墙、仰向云缝：压暗再 1 秒缓缓放开，不然整屏一亮
  V.expose(.22 + .05 * ph.up + .25 * ph.gaze); V.rim([.4, .55, .9], .45 * (1 - ph.gaze));   // 夜海冷边，金光来了就退
  // 高空俯冲时小舟只有针尖大：给她手里的灯一团暖光，满屏暗浪里只有这一点灯火；冲近、真灯看得清了再淡掉
  const hg = M.smooth(T.b30 - .05, T.b30 + .35, t) * (1 - M.smooth(T.b30 + 1.7, T.b30 + 2.3, t));
  SE.hero.front(SE.w.cam);
  MZ.X.render(ctx, SE.w, { ...ro, overlay: hg > .01 ? (c) => { const q = MZ.proj(SE.w.cam, [lp[0], lp[1] + .1, lp[2]]); if (!q.on) return; const r = 26 + 10 * Math.sin(t * 2.1);
    c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, r * 3); g.addColorStop(0, `rgba(255,214,140,${.9 * hg})`); g.addColorStop(.18, `rgba(255,170,80,${.45 * hg})`); g.addColorStop(1, 'rgba(255,140,60,0)');
    c.fillStyle = g; c.fillRect(q.x - r * 3, q.y - r * 3, r * 6, r * 6); c.restore(); } : null });
  MZ.finish(ctx);
};
MZ.S.sea = seaShot; MZ.S.goldLotus = seaShot;

// ================= ferry（line28）+ galaxy（line29）：俯拍灯河 → 拔到云上 =================
const pairAt = (t, T) => { const L = MZ.sea.P.lotus, tc = T.lai + .17, am = .433 * Math.log(60 / 20 + 1), r = 60 - 1.24 * (t - tc), a = am + ROT(t, T) - ROT(tc, T) + .433 * Math.log(r / 20 + 1) - .433 * Math.log(4);
  const c = [L[0] + Math.cos(a) * r, L[2] + Math.sin(a) * r], fd = NRM([L[0] - c[0], L[2] - c[1]]), sd = [-fd[1], fd[0]];
  const gap = t < tc ? .34 + (tc - t) * .55 : .34 + .07 * Math.sin(Math.min(PI, (t - tc) * 2.6));
  return { c, fd, sd, gap, tc, A: [c[0] + sd[0] * gap / 2, c[1] + sd[1] * gap / 2], B: [c[0] - sd[0] * gap / 2, c[1] - sd[1] * gap / 2] }; };
const fgCam = (t, M, T) => {
  const L = MZ.sea.P.lotus, cf = (u) => { const p = pairAt(u, T), h = 5.6 + .35 * (u - T.l28); return [p.c[0] - p.fd[0] * 3.2, h, p.c[1] - p.fd[1] * 3.2, p.c[0] + p.fd[0] * 1.5, 0, p.c[1] + p.fd[1] * 1.5, 44]; };
  const t0 = T.l29 - .6, e = M.ease.inOut2(M.clamp((t - t0) / (T.l30 + .3 - t0)));
  if (e <= 0) return cf(t);
  const A = cf(t0), P1 = [L[0] + 150, 470, L[2] + 320], C = [A[0] + 10, 140, A[2] + 30], q = 1 - e;
  return [...[0, 1, 2].map(k => q * q * A[k] + 2 * q * e * C[k] + e * e * P1[k]), ...LP(A.slice(3, 6), [L[0], 0, L[2]], M.ease.inOut2(M.clamp(e * 1.4))), 44 + 8 * e];
};
const fgShot = (ctx, s, M) => {
  const t = s.t, T = TM(M), SE = MZ.sea; prep(false); SE.boat.visible = false;
  const W = seaWorld(t, M, T), tt = W.t, p = pairAt(t, T);
  hideLamps(SE.swarm, SE.hero);
  const c = fgCam(t, M, T); SE.cam(c.slice(0, 3), c.slice(3, 6), c[6]);
  const L = SE.P.lotus, ro = SE.set('gold', { ...W, to: 'high', k: M.smooth(T.l29, T.l30 - .3, t), focus: [p.c[0], 0, p.c[1]], rayAt: [L[0], 14, L[2]] });
  placeCrowd(t, T, M, { pair: p.c });
  const PR = SE.pair, bright = 1 + .3 * M.smooth(p.tc - .1, p.tc + .5, t); PR.mesh.visible = PR.glow.visible = true;
  PR.set(0, { x: p.A[0], y: SE.h(p.A[0], p.A[1]) - .012, z: p.A[1], s: .22, yaw: .7 + .2 * tt, k: bright, seed: .21 }); PR.set(1, { x: p.B[0], y: SE.h(p.B[0], p.B[1]) - .012, z: p.B[1], s: .22, yaw: 2.1 - .15 * tt, k: bright, seed: .77 }); PR.commit();
  MZ.X.render(ctx, SE.w, { ...ro, overlay: (cx) => {   // 「来世」两盏相碰：一圈金色涟漪
    if (t > p.tc - .05 && t < p.tc + 2.4) { const q = MZ.proj(SE.w.cam, [p.c[0], 0, p.c[1]]); if (q.on) MZ.rippleRings(cx, q.x, q.y, q.k, t - p.tc + .05, 3, '255,214,140'); } } });
  MZ.finish(ctx);
};
MZ.S.ferry = fgShot; MZ.S.galaxy = fgShot;

// ================= onLotus（line30，bar39 灯群绕身）+ faceDawn（line31，bar42 灯熄天白） =================
let HS = null;
const herSpot = () => { if (HS) return HS; const SE = MZ.sea, L = SE.P.lotus; SE.setLotus(-1.2, 1, 1.8); const p = SE.petalAt(0, 2, 0, .5), pos = [p.x, p.y + .02, p.z];
  const C = NRM([L[0] - pos[0], L[2] - pos[2]]), Tn = [C[1], -C[0]], F = NRM([Tn[0] + .6 * C[0], Tn[1] + .6 * C[1]]);
  return (HS = { pos, C, F, rotY: Math.atan2(F[0], F[1]) }); };
const lotusPhase = (M, t, T) => { const E = M.ease.inOut2, sm = (a, b) => E(M.smooth(a, b, t)), rel = T.q1 + .35;
  // 过渡都拉长、互相叠着（用户：动作慢一点，不然生硬）；灯离手的时刻 rel 不变
  return { rel, offer: sm(T.q1 - 1.1, T.q1 + .25) * (1 - sm(rel, rel + 1.5)), reach: sm(rel - .2, rel + 1.7) * (1 - sm(T.b39 + 2.0, T.b39 + 4.4)), heart: sm(T.b39 + 2.0, T.b39 + 4.4),
    close: sm(T.q2 - .7, T.q2 + .5), bow: sm(T.q2 + .3, T.end) }; };
const poseLotus = (M, t, T) => {
  const H = herSpot(), ph = lotusPhase(M, t, T), L = MZ.sea.P.lotus;
  const P0 = { ...P_hold, bones: { ...P_hold.bones, neck: [-4, 0, 0], head: [-10, 0, 0] } };
  let P = mixP(P0, P_offer, ph.offer); P = mixP(P, P_reach, ph.reach); P = mixP(P, P_heart, ph.heart); breathe(P, t);
  const hd = P.bones.head || [0, 0, 0]; P.bones.head = [hd[0] + 7 * ph.bow + 4 * ph.close, hd[1], hd[2]];
  P.pos = H.pos; P.rotY = H.rotY;
  const up = [L[0], 40, L[2]], sw = [H.pos[0] + H.F[0] * 3, H.pos[1] + 7, H.pos[2] + H.F[1] * 3], lan = toW(H.pos, H.rotY, [0, 1.4, .6]);
  P.look = LP(LP(LP(LP([L[0], 12, L[2]], lan, ph.offer), up, ph.reach), sw, ph.heart * (1 - M.smooth(T.l31 - .8, T.l31, t))), [L[0], 8, L[2]], M.smooth(T.l31 - .8, T.l31, t));
  P.expr = { blink: Math.max(MZ.blink(t, 5), ph.close), sad: (.3 - .1 * ph.reach + .2 * ph.heart) * (1 - .35 * ph.close), relaxed: .2 + .1 * ph.reach + .25 * ph.close };
  const out = [-H.C[0], -H.C[1]]; wind([out[0] * .9, .12, out[1] * .9], .3 + .1 * Math.sin(t * 1.6) + .05 * Math.sin(t * 2.9 + 1));
  return P;
};
const segD = (p, a, b) => { const ab = b.map((v, i) => v - a[i]), ap = p.map((v, i) => v - a[i]), k = Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / (ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2))); return Math.hypot(ap[0] - ab[0] * k, ap[1] - ab[1] * k, ap[2] - ab[2] * k); };
const placeSwarm = (t, T, M, H, off) => { const S = MZ.sea.swarm, n = MZ.sea.NS, cp = MZ.sea.w.cam.position, hd = [H.pos[0], H.pos[1] + 1.4, H.pos[2]]; S.mesh.visible = t > T.b39 - 1;
  if (!S.mesh.visible) return;
  for (let j = 0; j < n; j++) { const h = (k) => M.hash(j, 80 + k), t0 = T.b39 - .7 + 2.4 * h(0), D = 5 + 4 * h(1), e = M.ease.inOut2(M.clamp((t - t0) / D)), ex = Math.max(0, t - t0 - D);
    const rho = 3 + 6 * h(2) + (1.4 + 2.2 * h(3) - 3 - 6 * h(2)) * e, a = h(4) * 2 * PI + (.25 + .3 * h(5)) * Math.max(0, t - t0);
    const y = H.pos[1] + .4 + .22 * (3 + 6 * h(2)) + .6 * h(7) + e * (3 + 8 * h(8)) + ex * (.6 + .5 * h(8)), k = off ? 1 - M.smooth(off + h(9) * 2.2, off + h(9) * 2.2 + .6, t) : 1;
    const x = H.pos[0] + Math.cos(a) * rho, z = H.pos[2] + Math.sin(a) * rho, dc = Math.hypot(x - cp.x, y - cp.y, z - cp.z), ds = segD([x, y, z], [cp.x, cp.y, cp.z], hd);   // 贴着镜头、挡在她脸前的灯缩掉
    S.set(j, { x, y, z, s: (j < 280 ? .16 : 0) * M.smooth(t0 - .2, t0 + .9, t) * M.smooth(.9, 2.4, dc) * M.smooth(.25, .7, ds), yaw: h(10) * 6, k: k * (.85 + .3 * h(11)), seed: h(12), tilt: .06 }); }
  S.commit(); };
// 泪：从眼角沿脸颊滑下（头骨坐标里的一条线，投影到屏幕画 2D 水珠和湿痕）
// 泪：从左眼内眼角（睫毛线下）渗出，沿鼻侧流到脸颊。三点是在 101.77 秒用射线打到脸上量的头骨局部坐标，路径过中点、离皮肤 1.5 毫米
const TEAR = { s: [.0262, .0372, .0839], m: [.0239, .0199, .0925], e: [.026, .0032, .0879] };
const drawTear = (cx, M, t, T, cam) => {
  const V = MZ.V, TH = V.THREE, hb = V.bones.head; hb.updateWorldMatrix(true, false);
  const w0 = (p) => new TH.Vector3(...p).applyMatrix4(hb.matrixWorld), born = T.l31 + .5, fall = M.ease.in2(M.clamp((t - born - .7) / 3.2)), well = M.smooth(born, born + .7, t), fade = 1 - .5 * M.smooth(T.end - 1, T.end, t);
  if (well <= 0 || fade <= 0) return;
  const C = TEAR.m.map((v, i) => 2 * v - .5 * (TEAR.s[i] + TEAR.e[i]));   // 二次曲线的控制点：u=.5 时正好过 m
  const at = (u) => MZ.proj(cam, w0(TEAR.s.map((v, i) => (1 - u) * (1 - u) * v + 2 * u * (1 - u) * C[i] + u * u * TEAR.e[i])).toArray());
  const q = at(fall); if (!q.on) return;
  cx.save(); cx.setTransform(MZ.X.M.SC, 0, 0, MZ.X.M.SC, 0, 0); cx.globalAlpha = fade; cx.globalCompositeOperation = 'source-over'; cx.filter = 'none'; cx.shadowBlur = 0; cx.shadowColor = 'transparent'; cx.setLineDash([]); cx.lineJoin = 'round'; cx.lineCap = 'round';   // 画布是公用的，别的镜头可能留下状态
  if (fall > .01) {   // 泪痕：整条一笔画（分段画接头会叠出亮点，像虚线）；一道半透明湿痕 + 偏一侧的细亮线
    const n = 24, P = Array.from({ length: n + 1 }, (_, i) => at(fall * i / n)), line = (dx) => { cx.beginPath(); P.forEach((p, i) => i ? cx.lineTo(p.x + dx, p.y) : cx.moveTo(p.x + dx, p.y)); };
    line(0); cx.strokeStyle = 'rgba(255,240,225,.12)'; cx.lineWidth = .0017 * q.k; cx.stroke();
    line(-.00035 * q.k); cx.strokeStyle = 'rgba(255,252,245,.38)'; cx.lineWidth = .0004 * q.k; cx.stroke();
  }
  // 泪珠：上尖下圆的水滴，透明、底边微暗（折射）、左上一点高光
  const r = .0026 * q.k * (.45 + .55 * well) * (1 + .15 * fall), x = q.x, y = q.y;
  const drop = () => { cx.beginPath(); cx.moveTo(x, y - r * 1.9); cx.bezierCurveTo(x + r * .35, y - r * 1.1, x + r, y - r * .35, x + r, y + r * .1); cx.arc(x, y + r * .1, r, 0, Math.PI); cx.bezierCurveTo(x - r, y - r * .35, x - r * .35, y - r * 1.1, x, y - r * 1.9); cx.closePath(); };
  const g = cx.createRadialGradient(x - r * .2, y - r * .2, r * .1, x, y + r * .1, r * 1.1);
  g.addColorStop(0, 'rgba(255,250,240,.30)'); g.addColorStop(.7, 'rgba(240,225,210,.18)'); g.addColorStop(1, 'rgba(150,110,95,.30)');
  drop(); cx.fillStyle = g; cx.fill(); cx.strokeStyle = 'rgba(255,248,235,.35)'; cx.lineWidth = .00035 * q.k; cx.stroke();
  cx.fillStyle = 'rgba(255,255,250,.9)'; cx.beginPath(); cx.ellipse(x - r * .38, y - r * .2, r * .2, r * .3, -.4, 0, 2 * Math.PI); cx.fill();
  cx.fillStyle = 'rgba(255,255,250,.35)'; cx.beginPath(); cx.arc(x + r * .35, y + r * .55, r * .12, 0, 2 * Math.PI); cx.fill();
  cx.restore();
};
const lotusShot = (ctx, s, M) => {
  const t = s.t, T = TM(M), SE = MZ.sea, V = MZ.V, face = s.scene === 'faceDawn'; prep(true); SE.boat.visible = false;
  const W = seaWorld(t, M, T), tt = W.t, H = herSpot(), ph = lotusPhase(M, t, T), dk = M.smooth(T.b42 - .1, T.end - .3, t);
  W.lotus.glow *= 1 - .45 * dk; W.lotus.light *= .5 * (1 - .4 * dk);
  SE.setLotus(W.lotus.rise, 1, W.lotus.glow);
  V.at(t, T.l30 - .6, (u) => poseLotus(M, u, T), 'mzSeaLotus'); calmHair();
  // 她的灯：「求」时捧向光，松手，慢慢升向光柱
  const tgt = toW(H.pos, H.rotY, [0, 1.28, .53]);
  let lp = inHands(H.rotY); if (t > ph.rel - .3) { const a = M.clamp((t - ph.rel + .3) / .3), u = Math.max(0, t - ph.rel), fl = [tgt[0] + H.C[0] * .22 * u + .08 * Math.sin(u * 1.3), tgt[1] + .42 * u * M.smooth(0, 1.2, u), tgt[2] + H.C[1] * .22 * u];
    lp = t < ph.rel ? LP(lp, tgt, a) : fl; }
  SE.hero.mesh.visible = true; SE.hero.place({ x: lp[0], y: lp[1], z: lp[2], s: .16, k: 1 - M.smooth(T.b42, T.b42 + 1, t), yaw: .4 + .3 * Math.max(0, t - ph.rel), seed: .3 }, tt);
  hideLamps(SE.pair);
  // 机位：onLotus 绕她、随灯群升；faceDawn 脸的大特写
  const F = H.F, C = H.C, rot = (az) => [F[0] * Math.cos(az) + C[0] * Math.sin(az), F[1] * Math.cos(az) + C[1] * Math.sin(az)];
  let cp, ct, fov, dof;
  if (!face) { const v = path([[T.l30 - .5, [3.6, -.6, 1.2, 1.35, 38]], [T.q1, [4.1, -.45, 1.3, 1.4, 40]], [T.b39, [4.8, -.25, 1.6, 1.5, 43]], [T.b39 + 2.6, [5.8, 0, 2.4, 1.7, 46]], [T.l31 + .5, [6.8, .25, 3.4, 1.8, 48]]], t);
    const d = rot(v[1]); cp = [H.pos[0] + d[0] * v[0], H.pos[1] + v[2], H.pos[2] + d[1] * v[0]]; ct = [H.pos[0], H.pos[1] + v[3], H.pos[2]]; fov = v[4]; dof = { d: Math.hypot(v[0], v[2] - v[3]), r: 1, k: .45, far: 3000 }; }
  else { const hp = V.bones.head.getWorldPosition(new V.THREE.Vector3()), k = M.ease.inOut2(M.clamp((t - T.l31 + .5) / (T.end - T.l31 + .5))), dist = .56 - .08 * k, d = rot(.32 - .08 * k);
    cp = [hp.x + d[0] * dist, hp.y - .02 - .01 * k, hp.z + d[1] * dist]; ct = [hp.x, hp.y + .07, hp.z]; fov = 30; dof = { d: dist, r: 1, k: 1.1, far: 3000 }; }
  SE.cam(cp, ct, fov);
  const reachK = ph.reach * (1 - ph.heart);
  if (reachK > .01) { const toCam = new V.THREE.Vector3(...cp).sub(V.bones.rightHand.getWorldPosition(new V.THREE.Vector3())).normalize(), wb = new V.THREE.Vector3(0, -.96, 0).addScaledVector(toCam, -.28).normalize();
    twistTo(V, 'right', [wb.x, wb.y, wb.z], reachK); }
  const bg = [-F[0], -F[1]], sunA = Math.atan2(bg[0], -bg[1]) * 180 / PI;
  const ro = SE.set('gold', { ...W, to: 'dawn', k: dk, focus: H.pos, light: dk > 0 ? { sunA } : {}, rayAt: [SE.P.lotus[0], 30, SE.P.lotus[2]], post: { dof } });
  placeCrowd(t, T, M, { off: T.b42 }); placeSwarm(t, T, M, H, T.b42);
  V.expose(.5 + .22 * dk + (face ? -.04 : 0));
  SE.hero.front(SE.w.cam);
  MZ.X.render(ctx, SE.w, { ...ro, overlay: face ? (cx) => drawTear(cx, M, t, T, SE.w.cam) : null });
  MZ.finish(ctx);
};
MZ.S.onLotus = lotusShot; MZ.S.faceDawn = lotusShot;
})();
