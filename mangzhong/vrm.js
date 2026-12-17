// vrm.js —— 用户给的 VRM 角色（three-vrm 3.6.1，lib/ 里钉死版本）：加载、按人形骨骼摆姿势、表情、看向、弹簧骨（头发衣服）按时间确定地往前推。
// 模型原文件只读，路径见 plan.md；项目里的拷贝在 assets/vrm/（授权禁止再分发，不进 git）。
(() => {
const MZ = window.MZ = window.MZ || {}; MZ.S = MZ.S || {}; MZ.setup = MZ.setup || [];
const V = MZ.V = { ready: false };
MZ.setup.push(async (M) => {
  const THREE = MZ.X.THREE;
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const VR = await import('./lib/three-vrm-3.6.1/three-vrm.module.min.js');
  const loader = new GLTFLoader(); loader.register((p) => new VR.VRMLoaderPlugin(p));
  const gltf = await loader.loadAsync('assets/vrm/heroine.vrm');
  const vrm = gltf.userData.vrm; if (!vrm) throw new Error('assets/vrm/heroine.vrm 不是 VRM');
  VR.VRMUtils.removeUnnecessaryVertices(gltf.scene);
  vrm.scene.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
  V.vrm = vrm; V.VR = VR; V.THREE = THREE; V.root = new THREE.Group(); V.root.add(vrm.scene);
  V.bones = {}; for (const n of Object.keys(vrm.humanoid.humanBones)) V.bones[n] = vrm.humanoid.getNormalizedBoneNode(n);
  V.lookTarget = new THREE.Object3D(); V.root.add(V.lookTarget); if (vrm.lookAt) vrm.lookAt.target = V.lookTarget;
  V.hips0 = V.bones.hips.position.clone();   // 站立时髋的位置（归一化骨骼）
  V.root.updateMatrixWorld(true); const wp = (n) => V.bones[n].getWorldPosition(new THREE.Vector3());
  V.len = {}; for (const sd of ['left', 'right']) V.len[sd] = [wp(sd + 'UpperArm').distanceTo(wp(sd + 'LowerArm')), wp(sd + 'LowerArm').distanceTo(wp(sd + 'Hand'))];
  // 裙子 6 条链（左右 × 前侧后）：Skirt0 根（不动）→ Skirt1 → Skirt2 → end；跪、坐时弹簧推完再按方向铺开
  V.skirt = []; for (const sd of ['L', 'R']) for (const part of ['Front', 'Side', 'Back']) {
    const g = (n) => vrm.scene.getObjectByName(`J_Sec_${sd}_Skirt${part}${n}_01`), j1 = g(1), j2 = g(2), je = g('2_end');
    if (j1 && j2 && je) V.skirt.push({ sd: sd === 'L' ? 1 : -1, part, j1, j2, je }); }
  V.mats = []; vrm.scene.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (m && m.color && !V.mats.includes(m)) V.mats.push(m); });
  V.mat0 = V.mats.map(m => ({ c: m.color.clone(), s: m.shadeColorFactor ? m.shadeColorFactor.clone() : null, e: m.emissive ? m.emissive.clone() : null, mc: m.matcapFactor ? m.matcapFactor.clone() : null,
    r: m.parametricRimColorFactor ? m.parametricRimColorFactor.clone() : null, rp: m.parametricRimFresnelPowerFactor, rl: m.parametricRimLiftFactor }));
  if (vrm.springBoneManager) for (const j of vrm.springBoneManager.joints) if (/rabbittail/i.test(j.bone.name)) { j.settings.gravityPower = Math.max(j.settings.gravityPower, 4.5); j.settings.stiffness *= .06; j.settings.dragForce = .65; }
  V.spring0 = vrm.springBoneManager ? [...vrm.springBoneManager.joints].map(j => ({ j, st: j.settings.stiffness, gp: j.settings.gravityPower, gd: j.settings.gravityDir.clone(), df: j.settings.dragForce, hr: j.settings.hitRadius })) : [];
  V.ready = true;
});
// 曝光：按镜头的光缩放材质颜色（只在渲染时，不改模型文件）。k 整体，warm 往暖里偏（夜里灯火照着）
// 头发统一压暗、偏冷：模型发色是深棕，灯火暖光下会偏棕红，盲审以为换了个人
// 头发偏冷：颜色、自发光、发顶 matcap 高光都乘它，她捧灯时暖光贴脸照，头发也不会被照成棕色
const HAIRK = [.24, .28, .45];
V.expose = (k = 1, tint = [1, 1, 1]) => { V.mats.forEach((m, i) => { const o = V.mat0[i], hr = /HAIR/i.test(m.name), h = hr ? HAIRK : [1, 1, 1], tn = hr ? tint.map(v => v ** .35) : tint, r = k * tn[0] * h[0], g = k * tn[1] * h[1], b = k * tn[2] * h[2];
  m.color.setRGB(o.c.r * r, o.c.g * g, o.c.b * b); if (o.s) m.shadeColorFactor.setRGB(o.s.r * r, o.s.g * g, o.s.b * b); if (hr && o.e) m.emissive.setRGB(o.e.r * r, o.e.g * g, o.e.b * b); if (hr && o.mc) m.matcapFactor.setRGB(o.mc.r * r * 1.5, o.mc.g * g * 1.5, o.mc.b * b * 1.5); }); };
const D2R = Math.PI / 180;
// 摆一个姿势：p = { pos:[x,y,z], rotY 弧度, bones:{ 骨名:[x,y,z] 度 }, expr:{ blink, happy, sad, relaxed, surprised, aa… }, look:[x,y,z] 世界坐标 }
V.apply = (p) => {
  const T = V.THREE, vrm = V.vrm;
  V.root.position.set(...(p.pos || [0, 0, 0])); V.root.rotation.set(0, p.rotY || 0, 0);
  for (const n in V.bones) { const b = V.bones[n], e = p.bones && p.bones[n]; if (e) b.rotation.set(e[0] * D2R, e[1] * D2R, e[2] * D2R, 'YXZ'); else b.rotation.set(0, 0, 0); }
  V.bones.hips.position.copy(V.hips0); if (p.hips) V.bones.hips.position.set(V.hips0.x + p.hips[0], p.hips[1], V.hips0.z + p.hips[2]);   // hips[1] 是绝对高度（米，离脚底）
  if (p.arms) for (const sd of ['left', 'right']) { const A = p.arms[sd]; if (A) V.ik(sd, A.t, A.pole || [sd === 'left' ? .4 : -.4, -1, -.3], A.roll || 0); }
  const em = vrm.expressionManager; if (em) { for (const k of ['blink', 'happy', 'sad', 'relaxed', 'surprised', 'angry', 'aa', 'ih', 'ou', 'ee', 'oh']) em.setValue(k, (p.expr && p.expr[k]) || 0); }
  if (p.look) { V.root.updateMatrixWorld(true); V.lookTarget.position.copy(V.root.worldToLocal(new T.Vector3(...p.look))); }
  else V.lookTarget.position.set(0, 1.4, 3);   // 没给视线就看正前方：不能留着上一个镜头的目标
};
// 每帧进镜头前（scene.js）恢复模型原样：弹簧骨参数（有的镜头加风、改裙摆硬度）不能留给下一个镜头
// 边缘光（月光冷边）：V.rim([r,g,b], k)，每帧 resetShared 还原成模型原值
V.rim = (rgb, k = 1, pw = 7) => V.mats.forEach((m) => { if (!m.parametricRimColorFactor) return; const kk = /HAIR/i.test(m.name) ? k * .35 : k; m.parametricRimColorFactor.setRGB(rgb[0] * kk, rgb[1] * kk, rgb[2] * kk); m.parametricRimFresnelPowerFactor = pw; m.parametricRimLiftFactor = 0; });   // 窄一道边；头发上弱一些（太宽会把整片头发提亮成浅棕，盲审以为换了人）
// 每镜开头颜色与指骨缩放复位：不调 expose 的镜头头发也压暗，且不沿用上一镜的曝光或纤手缩放
V.resetShared = () => { if (V.mats) V.expose(1); (V.mats || []).forEach((m, i) => { const o = V.mat0[i]; if (o && o.r && m.parametricRimColorFactor) { m.parametricRimColorFactor.copy(o.r); m.parametricRimFresnelPowerFactor = o.rp; m.parametricRimLiftFactor = o.rl; } }); for (const o of V.spring0 || []) { const z = o.j.settings; z.stiffness = o.st; z.gravityPower = o.gp; z.gravityDir.copy(o.gd); z.dragForce = o.df; z.hitRadius = o.hr; }
  const hm = V.vrm && V.vrm.humanoid; if (hm) for (const sd of ['left', 'right']) for (const f of ['IndexProximal', 'MiddleProximal', 'RingProximal', 'LittleProximal', 'ThumbMetacarpal']) { const b = hm.getRawBoneNode(sd + f); if (b) b.scale.set(1, 1, 1); } };
V.slenderHand = (side, k = 1) => { const hm = V.vrm && V.vrm.humanoid; if (!hm) return;
  for (const f of ['IndexProximal', 'MiddleProximal', 'RingProximal', 'LittleProximal']) { const b = hm.getRawBoneNode(side + f); if (b) b.scale.set(1 + .22 * k, 1 - .12 * k, 1 - .12 * k); }
  const th = hm.getRawBoneNode(side + 'ThumbMetacarpal'); if (th) th.scale.set(1 + .10 * k, 1 - .08 * k, 1 - .08 * k);
  V.root.updateMatrixWorld(true); };
const springSig = () => { let h = 0; for (const o of V.spring0 || []) { const z = o.j.settings; h = (h * 31 + Math.round(z.stiffness * 1e4) + Math.round(z.gravityPower * 1e4) * 7 + Math.round(z.dragForce * 1e4) * 13 + Math.round((z.gravityDir.x * 3 + z.gravityDir.y * 5 + z.gravityDir.z * 11) * 1e4)) | 0; } return h; };
// 往前推到 t：姿势按 poseAt(t) 摆，弹簧骨从镜头开头 t0 起按固定步长 1/60 推（往回跳就从 t0 重来）——同一个 t 永远同一个样子
V.simCache = new Map();
V.at = (t, t0, poseAt, key = 'v') => {
  const vrm = V.vrm, dt = 1 / 60;
  V.posedT = t;   // 相机平滑只在这一刻摆过她的镜头里才用她的头当注视点（没摆的镜头她停在上一帧的位置，用了就跟渲染顺序有关）
  if (MZ.X && MZ.X.dry) { V.apply(poseAt(t)); V.root.updateMatrixWorld(true); vrm.humanoid.update(); return; }   // 相机平滑在别的时刻试算相机：只摆姿势（镜头要对准她），弹簧模拟不动
  const sig = springSig(), ck = `${key}|${t0}|${sig}`, sbm = vrm.springBoneManager, jnts = sbm ? [...sbm.joints] : null;
  const saveSim = () => { if (!jnts) return; V.simCache.delete(ck); V.simCache.set(ck, { t: V.sim.t, tails: jnts.map(j => [j, j._currentTail.clone(), j._prevTail.clone(), j.bone.quaternion.clone()]) });
    if (V.simCache.size > 3) V.simCache.delete(V.simCache.keys().next().value); };
  if (!V.sim || V.sim.key !== key || V.sim.t0 !== t0 || V.sim.sig !== sig || t < V.sim.t - 1e-6) {
    const snap = V.simCache.get(ck);
    if (snap && t >= snap.t - 1e-6) {
      V.sim = { key, t0, t: snap.t, sig };
      V.apply(poseAt(V.sim.t)); V.root.updateMatrixWorld(true); vrm.humanoid.update();
      for (const [j, ct, pt, bq] of snap.tails) { j._currentTail.copy(ct); j._prevTail.copy(pt); j.bone.quaternion.copy(bq); if (!j.bone.matrixAutoUpdate) j.bone.updateMatrix(); }
      V.root.updateMatrixWorld(true);
    } else {
      V.apply(poseAt(t0 - 1)); V.root.updateMatrixWorld(true); vrm.update(0); V.root.updateMatrixWorld(true); sbm && sbm.reset();   // 先刷新世界坐标：别的镜头把人挪走过，弹簧骨重置不能读到旧位置
      for (let k = 0; k < 60; k++) { V.apply(poseAt(t0 - 1 + k * dt)); V.root.updateMatrixWorld(true); vrm.update(dt); }   // 预跑 1 秒，让头发衣服先垂好
      V.sim = { key, t0, t: t0, sig };
    }
  }
  else if (V.sim.t + dt <= t + 1e-6) { V.apply(poseAt(V.sim.t)); V.root.updateMatrixWorld(true); vrm.humanoid.update(); V.root.updateMatrixWorld(true); }   // 接着推之前先回到上一步结束时的姿势：上一帧停在两步之间，直接接着推会差一点
  while (V.sim.t + dt <= t + 1e-6) { V.sim.t += dt; V.apply(poseAt(V.sim.t)); V.root.updateMatrixWorld(true); vrm.update(dt); }
  saveSim();
  const P = poseAt(t); V.apply(P); V.root.updateMatrixWorld(true);   // 只刷新姿势、视线、表情：vrm.update(0) 也会把弹簧骨的惯性往前推，画面就跟渲染顺序有关了
  vrm.humanoid.update(); if (vrm.lookAt) vrm.lookAt.update(0); if (vrm.expressionManager) vrm.expressionManager.update(); if (vrm.nodeConstraintManager) vrm.nodeConstraintManager.update();
  if (P.drape) V.drape(P.drape, P.drapeK ?? 1);
};
// 裙子铺开：mode 'kneel'（跪坐）、'sit'（安坐石阶，前片顺腿铺向膝盖、侧后贴身顺垂不被风吹开），k 0..1 混合
const aim = (j, child, dirW, k) => {   // 把骨头 j 转到 j→child 指向 dirW（世界方向），按 k 混合
  const T = V.THREE, pj = new T.Vector3(), pc = new T.Vector3(); j.updateWorldMatrix(true, false); child.updateWorldMatrix(true, false); j.getWorldPosition(pj); child.getWorldPosition(pc);
  const cur = pc.sub(pj).normalize(), q = new T.Quaternion().setFromUnitVectors(cur, dirW.clone().normalize()); if (k < 1) q.slerp(new T.Quaternion(), 1 - k);
  const wq = j.getWorldQuaternion(new T.Quaternion()), pq = j.parent.getWorldQuaternion(new T.Quaternion());
  j.quaternion.copy(pq.invert().multiply(q.multiply(wq))); if (!j.matrixAutoUpdate) j.updateMatrix(); j.updateMatrixWorld(true);
};
V.drape = (mode, k) => {
  if (!k || !V.skirt) return; const T = V.THREE, rq = V.root.getWorldQuaternion(new T.Quaternion()), w = (x, y, z) => new T.Vector3(x, y, z).applyQuaternion(rq);
  const D = {
    kneel: { Front: [[.12, -.18, 1], [.08, -1, .32]], Side: [[.75, -.55, .35], [.45, -1, .1]], Back: [[.22, -.75, -.6], [.15, -.35, -1]] },
    sit: { Front: [[-.04, -.04, .998], [-.05, -.22, .974]], Side: [[.04, -.90, .38], [.02, -.98, .12]], Back: [[.02, -.96, -.22], [.01, -.99, -.08]] }
  }[mode]; if (!D) return;
  for (const c of V.skirt) { const [a, b] = D[c.part]; aim(c.j1, c.j2, w(a[0] * c.sd, a[1], a[2]), k); aim(c.j2, c.je, w(b[0] * c.sd, b[1], b[2]), k); }
};
// 胳膊 IK：把手放到 target（模型坐标：+Z 前、+Y 上、+X 她的左边；单位米，原点在脚底中间），pole 是肘尖大概朝哪（模型坐标的方向），roll 手掌绕小臂转多少度（正 = 掌心朝上）
V.ik = (side, target, pole, roll = 0) => {
  const T = V.THREE, up = V.bones[side + 'UpperArm'], lo = V.bones[side + 'LowerArm'], hd = V.bones[side + 'Hand'];
  V.root.updateMatrixWorld(true);
  const toW = (v) => V.root.localToWorld(new T.Vector3(...v)), dirW = (v) => new T.Vector3(...v).applyQuaternion(V.root.getWorldQuaternion(new T.Quaternion())).normalize();
  const S = up.getWorldPosition(new T.Vector3()), Eo = lo.getWorldPosition(new T.Vector3()), Ho = hd.getWorldPosition(new T.Vector3());
  const a = V.len[side][0], b = V.len[side][1], Tw = toW(target), d = Tw.clone().sub(S), L = Math.min(d.length(), (a + b) * .999), dn = d.normalize();
  const ca = (a * a + L * L - b * b) / (2 * a * L), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
  const pw = dirW(pole), perp = pw.clone().sub(dn.clone().multiplyScalar(pw.dot(dn))).normalize();
  const E = S.clone().add(dn.clone().multiplyScalar(a * ca)).add(perp.multiplyScalar(a * sa));
  aim(up, lo, E.clone().sub(S), 1); aim(lo, hd, Tw.clone().sub(E), 1);
  if (roll) { const ax = Tw.clone().sub(E).normalize(), q = new T.Quaternion().setFromAxisAngle(ax, (side === 'left' ? -1 : 1) * roll * D2R), wq = hd.getWorldQuaternion(new T.Quaternion()), pq = hd.parent.getWorldQuaternion(new T.Quaternion());
    hd.quaternion.copy(pq.invert().multiply(q.multiply(wq))); hd.updateMatrixWorld(true); }
};
// 两个姿势按 k 插值（骨头逐个转角线性插值，够用；大转动请多加中间帧）
V.mix = (a, b, k) => { const o = { ...a, ...b, bones: {}, expr: {} }; const lerp = (x, y) => x + (y - x) * k;
  for (const n of new Set([...Object.keys(a.bones || {}), ...Object.keys(b.bones || {})])) { const x = (a.bones || {})[n] || [0, 0, 0], y = (b.bones || {})[n] || [0, 0, 0]; o.bones[n] = [lerp(x[0], y[0]), lerp(x[1], y[1]), lerp(x[2], y[2])]; }
  for (const n of new Set([...Object.keys(a.expr || {}), ...Object.keys(b.expr || {})])) o.expr[n] = lerp((a.expr || {})[n] || 0, (b.expr || {})[n] || 0);
  if (a.pos && b.pos) o.pos = a.pos.map((v, i) => lerp(v, b.pos[i])); if (a.rotY != null && b.rotY != null) o.rotY = lerp(a.rotY, b.rotY);
  if (a.hips || b.hips) { const h0 = [0, V.hips0 ? V.hips0.y : .8981, 0], ha = a.hips || h0, hb = b.hips || h0; o.hips = ha.map((v, i) => lerp(v, hb[i])); } if (a.look && b.look) o.look = a.look.map((v, i) => lerp(v, b.look[i]));
  return o; };
// 常用姿势（度；归一化骨骼：模型朝 +Z、Y 朝上；左臂往下垂 = leftUpperArm z 约 +70）
// 归一化骨骼：模型朝 +Z、Y 朝上、T 字形为零。欧拉角（度）按 YXZ：先绕 Z（左臂负 = 放下），再绕 X（负 = 往前抬），最后绕 Y。
// 手肘弯：左小臂绕 Y 负、右小臂绕 Y 正 = 往前弯。大腿绕 X 负 = 往前抬；小腿绕 X 正 = 往后折。
const fingers = (side, curl, thumb = curl) => {   // curl：一个数（四指一样）或 [食, 中, 无名, 小]；拇指往掌心收（左手绕 +Y、+X，右手镜像）
  const o = {}, sg = side === 'left' ? -1 : 1, c = Array.isArray(curl) ? curl : [curl, curl, curl, curl];
  ['Index', 'Middle', 'Ring', 'Little'].forEach((f, k) => { o[side + f + 'Proximal'] = [0, 0, sg * c[k] * 1.0]; o[side + f + 'Intermediate'] = [0, 0, sg * c[k] * 1.2]; o[side + f + 'Distal'] = [0, 0, sg * c[k] * .9]; });
  o[side + 'ThumbMetacarpal'] = [thumb * .25, -sg * thumb * .5, 0]; o[side + 'ThumbProximal'] = [thumb * .2, -sg * thumb * .45, 0]; o[side + 'ThumbDistal'] = [thumb * .15, -sg * thumb * .4, 0]; return o; };
V.hand = { relax: [14, 12], cup: [[26, 30, 34, 38], 22], fist: [[85, 90, 92, 95], 55], pinch: [[38, 55, 70, 78], 42], open: [[2, 0, 2, 4], 0] };
V.hands = (side, name) => fingers(side, V.hand[name][0], V.hand[name][1]);
V.fingers = fingers;
V.P = {
  stand: { bones: { leftUpperArm: [0, 0, -70], rightUpperArm: [0, 0, 70], leftLowerArm: [0, -12, 0], rightLowerArm: [0, 12, 0], leftHand: [0, 0, -6], rightHand: [0, 0, 6], spine: [-2, 0, 0], neck: [3, 0, 0], ...V.hands('left', 'relax'), ...V.hands('right', 'relax') } },
  // 站着捧灯：两手合拢在胸前偏下，掌心朝上托着灯座；低头看灯
  hold: { bones: { spine: [3, 0, 0], neck: [8, 0, 0], head: [18, 0, 0], ...V.hands('left', 'cup'), ...V.hands('right', 'cup') },
    arms: { left: { t: [.07, 1.02, .26], pole: [.6, -1, -.4], roll: 70 }, right: { t: [-.07, 1.02, .26], pole: [-.6, -1, -.4], roll: 70 } } },
  // 俯身放灯：腰往前弯、膝微屈，两手伸到身前低处
  bend: { hips: [0, .860, -.06], bones: { spine: [30, 0, 0], chest: [18, 0, 0], upperChest: [8, 0, 0], neck: [4, 0, 0], head: [8, 0, 0], leftUpperLeg: [-26, 0, 0], rightUpperLeg: [-26, 0, 0], leftLowerLeg: [32, 0, 0], rightLowerLeg: [32, 0, 0], leftFoot: [-6, 0, 0], rightFoot: [-6, 0, 0], ...V.hands('left', 'cup'), ...V.hands('right', 'cup') },
    arms: { left: { t: [.08, .42, .52], pole: [.5, -.4, -.6], roll: 60 }, right: { t: [-.08, .42, .52], pole: [-.5, -.4, -.6], roll: 60 } } },
};
})();
