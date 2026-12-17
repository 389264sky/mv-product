// shots_temple.js —— 山寺一段（line35–47，111.80–141.59）：beads、tonsure、sutra、corridor、hisPalm、herEye、hall、altar、runOut
// 他全片不露面：只拍念珠、长发、经卷；她（VRM）跑进长廊、按门、落泪、放簪又抓回。世界在 world_temple.js（MZ.temple）。
(() => {
const MZ = window.MZ, TAU = Math.PI * 2;
const L3 = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
let TP;
// 每镜开头：道具全关、她在不在、公用状态归位
// 第二遍「滴一滴墨」的升级：荷缸里金墨莲开过以后，一朵几米长的金线莲花从荷缸沿青砖地一笔笔画到殿门（莲纹是母题）
MZ.setup.push(async (M) => { const T = MZ.X.THREE, PR = MZ.prop, TPw = MZ.temple, S = 5.6;
  const mat = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { tM: { value: PR.markM.uniforms.tM.value }, uDraw: { value: 0 }, uK: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D tM; uniform float uDraw, uK; varying vec2 vUv;
      void main(){ vec4 m = texture2D(tM, vUv); float od = (m.g - (1. - m.r)) / max(m.r, .02), on = m.r * smoothstep(uDraw + .004, uDraw - .004, od);
        float tip = m.r * exp(-pow((od - uDraw) * 60., 2.)) * step(.002, uDraw) * step(uDraw, .995);
        gl_FragColor = vec4(vec3(1., .68, .26) * (on * .9 + tip * 3.) * uK, 1.); }` });
  const g = new T.PlaneGeometry(S, S).rotateX(-Math.PI / 2), m = TPw.flo = new T.Mesh(g, mat); m.visible = false; m.renderOrder = 4; m.frustumCulled = false; TPw.w.sc.add(m);
  // 簪子被取回的一拍，案上的金粉被带起，顺着退向殿外的风散去。
  TPw.ash = MZ.X.pts(4600, { decl: 'varying float vHeat;', vs: `
    float age = max(0.,uP - .64*aS.x);
    float phase = aS.y*6.2831853 + 1.8*age;
    float r = (.06+age*(.31+1.27*aS.z))*(.4+.6*aS.w);
    p = uO + vec3(r*cos(phase),age*(.38+1.06*aS.w)-.19*age*age,
                  age*(1.24+.95*aS.z)+r*sin(phase));
    vHeat = pow(aS.w,4.);
    sz = .006+.024*vHeat;
    vA = smoothstep(0.,.28,age)*(1.-smoothstep(.6,2.8,age))*(.18+.82*aS.z);`,
    fs: 'c=vec3(1.,.51,.14)*(.6+2.4*vHeat)*(exp(-r*r*54.)+.12*exp(-r*r*12.));' });
  TPw.ash.visible = false;
  // 地面莲纹平时隐藏，金粉使用独立世界坐标。
  TPw.w.sc.add(TPw.ash);
  TPw.floAt = (hit, k, draw) => { m.visible = k > .002; if (!m.visible) return; m.rotation.y = Math.PI + .37; m.position.set(hit[0] + .108 * S, .012, hit[2] + .279 * S); mat.uniforms.uK.value = k; mat.uniforms.uDraw.value = draw; };   // 莲底（贴图 v=.2）落在荷缸，莲尖朝院子、往右偏 21°：从两根廊柱（x=1.8、5.4）之间的空当铺出去
});
const begin = (her, where = 'hall') => {
  TP = MZ.temple; TP.ash.visible = false; if (TP.flo) TP.flo.visible = false; TP.hall.visible = where !== 'corr'; TP.corr.visible = where === 'corr'; const V = MZ.V, PR = MZ.prop;
  PR.into(TP.w.sc); PR.brazier.visible = false; PR.letter.visible = false; PR.pin.visible = false; PR.mark.visible = false; PR.goldM.emissiveIntensity = 0;
  V.root.visible = her; if (her && V.root.parent !== TP.w.sc) TP.w.sc.add(V.root);
  TP.beads.visible = TP.thread.visible = TP.tassel.visible = TP.sand.visible = false;
  TP.uIgn.value = 99; TP.uFK.value = 1; TP.uWindF.value = 0; const u = TP.u; u.uRead.value = -1; u.uCover.value = 0; u.uDay.value = .6;
  u.uRip.value.forEach(r => r.set(0, 0, -99, 0)); TP.setDoor(0); TP.real([]);
};
const W = (M, n, w) => M.word(n, w);
// 裙摆弹簧骨：跑、停时加硬加阻尼，免得甩起来走光；每镜结束还原（别人的镜头不受影响、确定性不依赖出图顺序）
const skirt = (k) => { const V = MZ.V, sb = V.vrm && V.vrm.springBoneManager; if (!sb) return;
  if (!V._tpSk) { V._tpSk = []; sb.joints.forEach(j => { if (/skirt/i.test(j.bone.name)) V._tpSk.push([j, { stiffness: j.settings.stiffness, dragForce: j.settings.dragForce, gravityPower: j.settings.gravityPower }]); }); }
  for (const [j, o] of V._tpSk) { j.settings.stiffness = o.stiffness * (1 + 4 * k); j.settings.dragForce = Math.min(.92, o.dragForce + .55 * k); j.settings.gravityPower = o.gravityPower + .8 * k; } };
// 裙摆侧片、后片离竖直往下最多 lim 度（只改这一帧的显示，弹簧骨的模拟状态不动）
const clampSkirt = (tight = false) => { const V = MZ.V, T = V.THREE; if (!V.skirt) return; const down = new T.Vector3(0, -1, 0);
  for (const c of V.skirt) { const lim = (tight ? (c.part === 'Front' ? 17 : 13) : (c.part === 'Front' ? 60 : c.part === 'Side' ? 40 : 34)) * Math.PI / 180;
    for (const [j, ch] of [[c.j1, c.j2], [c.j2, c.je]]) { j.updateWorldMatrix(true, false); ch.updateWorldMatrix(true, false); const pj = j.getWorldPosition(new T.Vector3()), d = ch.getWorldPosition(new T.Vector3()).sub(pj).normalize(), a = d.angleTo(down); if (a <= lim) continue;
      (V._tpUn = V._tpUn || []).push([j, j.quaternion.clone()]); const q = new T.Quaternion().setFromAxisAngle(new T.Vector3().crossVectors(d, down).normalize(), a - lim), wq = j.getWorldQuaternion(new T.Quaternion()), pq = j.parent.getWorldQuaternion(new T.Quaternion()); j.quaternion.copy(pq.invert().multiply(q.multiply(wq))); j.updateMatrixWorld(true); } } };
const unclamp = () => { const V = MZ.V; if (V._tpUn) { for (let i = V._tpUn.length - 1; i >= 0; i--) { const [j, q] = V._tpUn[i]; j.quaternion.copy(q); j.updateMatrixWorld(true); } V._tpUn = null; } };   // 渲完把夹过的裙骨还原，下一帧弹簧骨接着推时不受影响
// V.at 重推前先把弹簧骨按初始姿势彻底复位几遍（vrm.js 的 reset 按链顺序会带上一镜的残留，出图顺序不同结果差一点点）
const vat = (t, t0, fn, key) => { const V = MZ.V, S0 = V.sim; if (!S0 || S0.key !== key || S0.t0 !== t0 || t < S0.t - 1e-6) { const sb = V.vrm.springBoneManager; V.apply(fn(t0 - 1)); V.vrm.update(0); if (sb) for (let k = 0; k < 6; k++) { sb.reset(); V.root.updateMatrixWorld(true); } V.sim = null; }
  V.at(t, t0, fn, key); };
const her = (fn) => (ctx, s, M) => { skirt(1); try { fn(ctx, s, M); } finally { unclamp(); skirt(0); } };
// ---------- 灯 ----------
const idleSway = (t) => (i, l) => [.025 * Math.sin(t * 1.7 + i * 1.3) * (l.s > 1 ? .4 : 1), .02 * Math.sin(t * 1.3 + i * 2.1) * (l.s > 1 ? .4 : 1)];
const nearLamps = (P, f, n = 12, k = .6) => P.map((p, i) => [p, i, (p.x - f[0]) ** 2 + (p.y - f[1]) ** 2 + (p.z - f[2]) ** 2]).sort((a, b) => a[2] - b[2]).slice(0, n)
  .map(([p, i]) => ({ p: [p.x, p.y, p.z], k: k * (i >= P.length - 4 ? 1.6 : 1), c: [1, .36, .12], f: 3 }));
const hallLamps = (M, ign, extra = []) => {
  const F = TP.flameList, lit = (o) => o < -1 ? 1 : M.smooth(o * 1.4, o * 1.4 + .8, ign);
  const cl = (sel) => { let n = 0, k = 0, x = 0, y = 0, z = 0; for (const f of F) if (sel(f)) { n++; k += lit(f[4]); x += f[0]; y += f[1]; z += f[2]; } return { p: [x / n, y / n + .06, z / n + .1], k: k / n }; };
  const rl = cl(f => f[0] < -2 && f[1] < 1.7), rr = cl(f => f[0] > 2 && f[0] < 5), al = cl(f => Math.abs(f[0] + 1.45) < .01), ar = cl(f => Math.abs(f[0] - 1.45) < .01);
  return { L: [{ p: rl.p, k: 1.1 * rl.k, c: [1, .52, .18], f: 1.4 }, { p: rr.p, k: 1.1 * rr.k, c: [1, .52, .18], f: 1.4 }, { p: al.p, k: .7 * al.k, c: [1, .58, .22], f: 3 }, { p: ar.p, k: .7 * ar.k, c: [1, .58, .22], f: 3 },
    { p: TP.deskLamp, k: .35, c: [1, .55, .22], f: 5 }, { p: [0, 2.6, 2.2], k: .22, c: [1, .55, .32], f: .06 }, ...extra], lit: (rl.k + rr.k + al.k + ar.k) / 4 };
};
// ---------- 香烟：三缕从香头升起；sep 缠→散，wave 被风卷成浪；occ 她的身体（在她后面的烟被挡住）----------
const smoke = (c, M, cam, t, o = {}) => {
  const sep = o.sep || 0, wave = o.wave || 0, lt = t - TP.T0, pts3 = [];
  TP.sticks.forEach((b, j) => {
    const pts = []; for (let k = 0; k <= 64; k++) { const h = k / 64 * 2.3, ph = j * TAU / 3;
      const tw = (1 - sep) * (.012 + .03 * h) * Math.min(1, h * 6), a = h * 7 - lt * 1.1 + ph;   // 缠：三缕绕一根轴
      let x = b[0] + Math.cos(a) * tw + (1 - sep) * .05 * Math.sin(h * 2.2 - lt * .5) * h, z = b[2] + Math.sin(a) * tw;
      x += sep * ((j - 1) * .34 * Math.pow(h, 1.15) + .07 * Math.sin(h * (3 + j) - lt * (.7 + .2 * j) + j * 2) * h);   // 散：各成一条
      z += sep * .05 * Math.sin(h * 2.5 + j - lt * .6) * h;
      let y = b[1] + h;
      if (wave > 0) { const s = h * 3.2 - lt * 2.2 + j * 1.7, A = wave * (.09 + .2 * h) * M.smooth(.05, .6, h);   // 浪：摆线卷，顺她带起的风（+z）
        z += wave * .55 * h * h + A * Math.sin(s) * 1.3; y += A * (Math.cos(s) - 1) * .8; x += wave * .1 * (j - 1) * h; }
      pts.push([x, y, z, h]); }
    pts3.push(pts); });
  const occ = o.occ || [];
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  for (const pts of pts3) {
    const P = pts.map(p => ({ q: MZ.proj(cam, [p[0], p[1], p[2]]), h: p[3] }));
    const vis = P.map(b => { let al = M.smooth(0, .15, b.h) * (1 - M.smooth(1.2, 2.3, b.h)) * (o.alpha ?? 1); if (!b.q.on) return 0;
      for (const sg of occ) if (b.q.d > sg.d) { const dx = sg.b[0] - sg.a[0], dy = sg.b[1] - sg.a[1], l2 = dx * dx + dy * dy || 1, u = M.clamp(((b.q.x - sg.a[0]) * dx + (b.q.y - sg.a[1]) * dy) / l2), ex = sg.a[0] + dx * u - b.q.x, ey = sg.a[1] + dy * u - b.q.y; if (ex * ex + ey * ey < sg.r * sg.r) al = 0; }
      return al; });
    for (const [wk, ak] of [[7.5, .024], [4.2, .042], [2.1, .072], [.9, .088]]) for (let k0 = 0; k0 < P.length - 1; k0 += 4) { const k1 = Math.min(P.length - 1, k0 + 4), al = (vis[k0] + vis[k1]) / 2 * ak; if (al < .002 || !P[k0].q.on || !P[k1].q.on) continue;
      c.beginPath(); for (let k = k0; k <= k1; k++) k === k0 ? c.moveTo(P[k].q.x, P[k].q.y) : c.lineTo(P[k].q.x, P[k].q.y); const b = P[(k0 + k1) >> 1];
      c.strokeStyle = `rgba(${o.col || '226,216,200'},${al})`; c.lineWidth = Math.max(.8, (.004 + .022 * b.h) * b.q.k * wk); c.stroke(); } }
  c.restore();
};
// 她身体的遮挡胶囊（屏幕）：烟在她后面就不画
const herOcc = (cam) => { const V = MZ.V, T = V.THREE, w = (n) => V.bones[n].getWorldPosition(new T.Vector3()), q = (v) => MZ.proj(cam, [v.x, v.y, v.z]);
  const segs = [['hips', 'head', .2], ['head', 'head', .17], ['upperChest', 'leftHand', .07], ['upperChest', 'rightHand', .07], ['hips', 'leftFoot', .2], ['hips', 'rightFoot', .2], ['leftUpperLeg', 'rightUpperLeg', .24]];
  return segs.map(([a, b, r]) => { const A = q(w(a)), B = q(w(b)); return { a: [A.x, A.y], b: [B.x, B.y], r: r * A.k, d: Math.min(A.d, B.d) - .15 }; }); };

// ================= 她：姿势工具 =================
const LEG = [.3525, .4032], ANK = .1037, HIPJ = [.0722, -.0387, .0013];
// 腿 IK（模型坐标，米）：髋关节 J、踝 A → 大腿、小腿、脚的欧拉角（度）
const legIK = (J, A, pitch = 0, side = 1) => { const dx = A[0] - J[0], dy = A[1] - J[1], dz = A[2] - J[2], Ls = Math.min(Math.hypot(dy, dz), (LEG[0] + LEG[1]) * .9995), a = LEG[0], b = LEG[1];
  const knee = Math.PI - Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - Ls * Ls) / (2 * a * b)))), th = Math.atan2(dz, -dy) + Math.acos(Math.max(-1, Math.min(1, (a * a + Ls * Ls - b * b) / (2 * a * Ls))));
  const R = 180 / Math.PI, roll = Math.atan2(dx, Math.hypot(dy, dz)) * R; return { up: [-th * R, 0, roll], lo: [knee * R, 0, 0], ft: [pitch + th * R - knee * R, 0, -roll] }; };
// 步态：直线跑。d(t) 走过的路（米），v(t) 速度；脚落点算好，站着的脚不滑
const gait = (o) => {
  const c = (v) => 1.8 + .45 * Math.min(v, 3.4), stance = (v) => (1.2 - .55 * Math.min(1, v / 3)) / c(v), steps = [[], []], tS = o.tStart;
  let side = o.first ?? 0, t = tS + 1 / c(Math.max(.9, o.v(tS + .2))), last = null;
  steps[0].push({ t: -1e9, z: o.d(tS), lift: side === 0 ? tS : Infinity }); steps[1].push({ t: -1e9, z: o.d(tS), lift: side === 1 ? tS : Infinity });
  let first = true;
  while (t < o.tEnd) { const v = o.v(t); if (v < .35 && !first) break; const st = stance(Math.max(v, .6)), z = o.d(t) + .5 * (o.d(t + st) - o.d(t));
    steps[side].push({ t, z, lift: t + st }); if (first) { steps[1 - side][0].lift = t + .3 / c(v); first = false; } last = { t, side }; side = 1 - side; t += 1 / c(Math.max(v, .9)); }
  if (last) { const zf = o.d(o.tEnd), t1 = last.t + .34, t2 = t1 + .32, ls = steps[last.side];   // 收步：先迈到停的地方，后脚再并上来
    steps[side].push({ t: t1, z: zf + .06, lift: Infinity }); ls[ls.length - 1].lift = Math.min(ls[ls.length - 1].lift, t1 + .04); ls.push({ t: t2, z: zf - .02, lift: Infinity }); }
  const foot = (s, t) => { const S = steps[s]; let i = 0; while (i + 1 < S.length && S[i + 1].t <= t) i++; const a = S[i];
    if (t < a.lift) { const pre = a.lift < 1e8 ? M0().smooth(a.lift - .12, a.lift, t) : 0; return [a.z, ANK + .04 * pre, 22 * pre]; }
    const b = S[i + 1]; if (!b) return [a.z, ANK, 0]; const u = M0().clamp((t - a.lift) / (b.t - a.lift)), vv = Math.min(1, o.v(t) / 3);
    return [a.z + (b.z - a.z) * M0().ease.inOut2(u), ANK + (.035 + .085 * vv) * Math.sin(Math.PI * Math.pow(u, .5)), 22 * (1 - u) - 8 * Math.sin(Math.PI * u) * vv]; };
  return { steps, foot, c };
};
const M0 = () => MZ.X.M;
// 出殿用步行周期。按走过的距离确定落脚点，双脚都有短暂的承重期。
const walkOutPose = (M, t) => {
  const V = MZ.V, d = roD(t), speed = roV(t) / RO_V;
  const step = .535, cycle = d / step, phase = Math.PI * cycle;
  const foot = (side) => {
    // 左脚起初承重，右脚先迈出半步。支撑期间脚掌留在原地。
    const start = side > 0 ? 0 : -1;
    const at = start + 2 * Math.floor((cycle - start + .5) / 2);
    const first = at < 0, u = cycle - at;
    const swing = first ? M.clamp(cycle / .5) : M.clamp((u - .62) / .88);
    const a = swing*swing*(3 - 2*swing);
    const forward = step * (first ? a : at + 2*a);
    const toe = first ? Math.sin(Math.PI * swing)**2 : M.smooth(.31,.62,u)*(1-M.smooth(.62,1.17,u));
    const heel = M.smooth(1.14,1.43,u) + 1-M.smooth(-.5,-.28,u);
    const land = first ? M.smooth(.72,1,swing) : heel * M.smooth(.1,.35,cycle);
    const lift = Math.sin(Math.PI * swing)**2;
    return [side*(.067+.012*lift), ANK+.043*toe+.041*lift+.016*land, forward-d, 19*toe-10*land];
  };
  const L = foot(1), R = foot(-1);
  // 换重心先于摆腿，落地屈膝缓冲，胸腔反向旋转，头部只跟随一小部分。
  const sway = Math.cos(phase+.12)*speed, stride = -Math.sin(phase)*speed;
  const breath = Math.sin(2.65*(t-RO_T1));
  const x = .023*sway, z = -.012*speed;
  const hy = .8981 - speed*(.017 + .030*Math.sin(phase+.15)**2);
  const leg = (side, f) => legIK([x+side*HIPJ[0],hy+HIPJ[1],z+.0038+HIPJ[2]],f,f[3]);
  const lk = leg(1,L), rk = leg(-1,R);
  const shoulder = -Math.sin(phase-.20)*speed;
  const lean = speed*(4.7+.52*breath+.47*Math.sin(2*phase-.5));
  // 肘部先行，手腕滞后，持簪手比空手收敛。手臂沿弧线摆动，避免伸直卡住。
  const arm = (side) => {
    const free = side > 0;
    const swing = side*Math.sin(phase-(free ? .39:.49))*speed;
    const dz = swing*(free ? .129:.098);
    const dx = side*((free ? .141:.148)+.009*swing);
    const reach = (free ? .397:.388) - .008*Math.max(swing,0);
    const drop = Math.sqrt(reach*reach - dx*dx - dz*dz);
    return { t: [x+side*.086+dx, hy+.363-drop, .046+dz+(free?0:.018)],
      pole: [side*.29,-.35,-1], roll: (free?6:12)+4*swing };
  };
  return { pos: [AL_P[0]+Math.sin(RO_DIR)*d,0,AL_P[2]+Math.cos(RO_DIR)*d], rotY: RO_DIR, hips: [x,hy,z],
    bones: { hips: [0,-3.1*stride,1.2*sway],
      leftUpperLeg: lk.up, leftLowerLeg: lk.lo, leftFoot: lk.ft,
      rightUpperLeg: rk.up, rightLowerLeg: rk.lo, rightFoot: rk.ft,
      spine: [lean,3.1*stride+1.8*shoulder,-2.6*sway], chest: [1.2*speed,3.2*shoulder,.55*sway],
      neck: [-.54*lean,-3.6*shoulder,.42*sway],
      head: [2-.31*lean+.62*breath,-1.1*shoulder,.25*sway],
      ...V.hands('left','relax'), ...V.hands('right','fist') },
    arms: { left:arm(1), right:arm(-1) } };
};
// 跑步姿势：base 原点（世界），dir 方向角（rotY），G 步态，d(t)，v(t)
const runPose = (M, t, o) => {
  const V = MZ.V, G = o.G, v = o.v(t), vv = Math.min(1, v / 3), d = o.d(t), run = o.run ?? 1;
  const L = G.foot(0, t), R = G.foot(1, t), hipsY = .8981 - (.012 + .03 * vv) * run - .018 * vv * Math.cos(TAU * (G.c(v) * t)) * 0;
  const bob = -.016 * vv * Math.max(0, Math.cos(Math.PI * Math.min(Math.abs(L[0] - d), Math.abs(R[0] - d)) / .4));
  const hy = hipsY + bob, J = (sd) => [sd * HIPJ[0], hy + HIPJ[1], .0038 + HIPJ[2]];
  const lk = legIK(J(1), [.085, L[1], L[0] - d], L[2]), rk = legIK(J(-1), [-.085, R[1], R[0] - d], R[2]);
  const sw = M.clamp(((L[0] - d) - (R[0] - d)) / .9, -1, 1);   // 左脚在前 → 右手在前
  const lean = (4 + 9 * vv) * run;
  const P = { pos: [o.base[0] + Math.sin(o.rotY) * d, 0, o.base[2] + Math.cos(o.rotY) * d], rotY: o.rotY, hips: [0, hy, 0],
    bones: { leftUpperLeg: lk.up, leftLowerLeg: lk.lo, leftFoot: lk.ft, rightUpperLeg: rk.up, rightLowerLeg: rk.lo, rightFoot: rk.ft,
      spine: [lean * .6, -6 * sw * vv, 0], chest: [lean * .3, -5 * sw * vv, 0], upperChest: [0, 0, 0], neck: [-lean * .3, 4 * sw * vv, 0], head: [-lean * .4 + 4, 5 * sw * vv, 0], ...V.hands('left', 'relax'), ...V.hands('right', 'fist') },
    // 手在身体两侧前后摆：离中线太近、在小腹高度，往前一摆就像捂着小腹（盲审读成怀孕）
    arms: { left: { t: [.27 - .02 * vv, .80 + .09 * vv * Math.max(0, -sw) + .03 * vv, .04 - .22 * vv * sw], pole: [.35, -.2, -1], roll: 10 }, right: { t: [-.27 + .02 * vv, .80 + .09 * vv * Math.max(0, sw) + .03 * vv, .04 + .22 * vv * sw], pole: [-.35, -.2, -1], roll: 10 } } };
  return P;
};
const blink = (t, s) => MZ.blink(t, s);
// 两个姿势按 k 混合（手臂 IK 目标也插值）
const mixP = (a, b, k) => { const V = MZ.V, o = V.mix(a, b, k); if (a.arms && b.arms) { o.arms = {}; for (const sd of ['left', 'right']) { const x = a.arms[sd], y = b.arms[sd]; o.arms[sd] = { t: L3(x.t, y.t, k), pole: L3(x.pole, y.pole, k), roll: x.roll + (y.roll - x.roll) * k }; } } else o.arms = k < .5 ? a.arms : b.arms; return o; };
const STAND = () => ({ bones: { ...MZ.V.P.stand.bones }, arms: { left: { t: [.23, .8, .05], pole: [.3, 0, -1], roll: 0 }, right: { t: [-.23, .8, .05], pole: [-.3, 0, -1], roll: 0 } } });   // 双手垂在身侧：收在小腹前会被看成捂着肚子
// 簪在右手（公用件）
const pinInHand = () => MZ.prop.pinAt(MZ.V, 'right', {});

// ================= line35 念珠 =================
// 108 颗檀木珠挂在水廊檐下，线断，珠子一颗颗滑落（升格）、落水、沉到河底，泥沙慢慢盖住
let BD = null;
const beadSetup = () => { if (BD) return BD; const T = MZ.X.THREE, H = MZ.X.M.hash, N = 109, Hp = TP.P.beads, sh = (a) => [Math.sin(a) * .09 * Math.pow((1 - Math.cos(a)) / 2, .3), -.31 * (1 - Math.cos(a))];
  const smp = []; let Lt = 0, pv = sh(0); for (let i = 1; i <= 3000; i++) { const p = sh(i / 3000 * TAU); Lt += Math.hypot(p[0] - pv[0], p[1] - pv[1]); smp.push([Lt, p]); pv = p; }
  const sc = (N * 2 * TP.BR * 1.04) / Lt, pos = [], ss = [];
  for (let i = 0; i < N; i++) { const s = (i + .5) / N, tgt = s * Lt; let k = 0; while (smp[k][0] < tgt) k++; const p = smp[k][1]; pos.push([Hp.x + (H(i, 3) - .5) * .004, Hp.y - .012 + p[1] * sc, Hp.z + p[0] * sc]); ss.push(s); }
  const tp = pos.map(p => new T.Vector3(...p)); tp.push(tp[0].clone()); TP.thread.geometry = new T.TubeGeometry(new T.CatmullRomCurve3([new T.Vector3(Hp.x, Hp.y, Hp.z), ...tp.slice(0, 1), ...tp.slice(1, 54), ...tp.slice(55)], true), 400, .0007, 6, true);
  return (BD = { N, pos, s: ss, guru: 54, sc }); };
const bedH = (x, z) => TP.P.bedY + .04 * MZ.X.fbm((x - 48.9) * .8 + 9, (z - 20) * .8, 4) + .012 * Math.sin(((x - 48.9) * .6 + (z - 20) * .8) * 28);
// 第 i 颗珠子此刻的位置、转角、入水时刻
const beadAt = (M, i, t, ts) => { const B = BD, H = M.hash, s = B.s[i], wy = TP.P.waterY, g = 6.5, p0 = B.pos[i], sway = .04 * Math.sin((t - TP.T0) * 1.2);
  const del = ts + 1.1 * Math.min(s, 1 - s) + .03 * H(i, 9), tau = t - del, Hp = TP.P.beads;
  if (tau <= 0) { const dy = p0[1] - Hp.y, dz = p0[2] - Hp.z; return { p: [p0[0], Hp.y + dy * Math.cos(sway) - dz * Math.sin(sway), Hp.z + dy * Math.sin(sway) + dz * Math.cos(sway)], rot: 0, te: Infinity }; }
  const side = s < .5 ? 1 : -1, v0 = [(H(i, 4) - .5) * .35, .05 + .1 * H(i, 5), side * (.1 + .15 * H(i, 6))], y0 = p0[1], te = Math.sqrt(2 * (y0 - wy) / g);
  let p; if (tau < te) p = [p0[0] + v0[0] * tau, y0 + v0[1] * tau - .5 * g * tau * tau, p0[2] + v0[2] * tau];
  else { const tu = tau - te, ve = g * te, vt = .75, kd = .09, dep = vt * tu + (ve - vt) * kd * (1 - Math.exp(-tu / kd)), lat = 1 - Math.exp(-tu / .45);
    const x = Math.max(TP.P.beads.x - .22, p0[0] + v0[0] * te + (H(i, 7) - .5) * .14 * lat), z = p0[2] + v0[2] * te + (H(i, 8) - .5) * .14 * lat + .05 * tu; p = [x, Math.max(wy - dep, bedH(x, z) + TP.BR * .85), z]; }
  return { p, rot: tau * (3 + 4 * H(i, 10)), te: del + te, ax: [H(i, 11) - .5, H(i, 12) - .5, H(i, 13) - .5] }; };
MZ.S.beads = (ctx, s, M) => {
  begin(false, 'corr'); beadSetup(); const t = s.t, T = MZ.X.THREE, ts = W(M, 35, '珠') + .02, tN = W(M, 35, '泥'), tS = W(M, 35, '沙'), Hp = TP.P.beads, wy = TP.P.waterY, B = BD;
  TP.beads.visible = TP.tassel.visible = true; const O = new T.Object3D(), Q = []; let cx = 0, cy = 0, cz = 0, n = 0, under = 0;
  for (let i = 0; i < B.N; i++) { const b = beadAt(M, i, t, ts); Q.push(b); O.position.set(...b.p); const ax = new T.Vector3(...(b.ax || [0, 1, 0])).normalize(); O.quaternion.setFromAxisAngle(ax, b.rot); O.scale.setScalar(i === B.guru ? 1.55 : 1); O.updateMatrix(); TP.beads.setMatrixAt(i, O.matrix);
    if (t > ts + .05) { cx += b.p[0]; cy += b.p[1]; cz += b.p[2]; n++; } if (b.p[1] < wy) under++; }
  TP.beads.instanceMatrix.needsUpdate = true;
  const gb = Q[B.guru]; TP.tassel.position.set(gb.p[0], gb.p[1] - TP.BR * 1.4, gb.p[2]); TP.tassel.rotation.set(0, 0, 0); TP.tassel.visible = gb.p[1] > wy - .5;
  TP.thread.visible = t < ts + .9; const td = Math.max(0, t - ts); TP.thread.position.set(0, -.5 * 6.5 * td * td * .55, 0); TP.thread.rotation.set(.04 * Math.sin((t - TP.T0) * 1.2) * 0, 0, 0);
  // 落水涟漪：挑 8 颗
  for (let k = 0; k < 8; k++) { const b = Q[k * 13 + 3]; if (b.te < 1e8) TP.u.uRip.value[k].set(b.p[0], b.p[2], b.te - TP.T0, .006); }
  // 机位：挂着的念珠特写 → 跟着珠子穿过清澈水面 → 俯拍河底沙砾间念珠渐被流沙掩埋
  const c0 = n ? [cx / n, cy / n, cz / n] : [Hp.x, Hp.y - .3, Hp.z], fol = M.smooth(ts + .05, ts + .75, t), land = M.smooth(tS - 1.15, tS + .15, t);
  const pile = [Hp.x + .03, TP.P.bedY + .03, Hp.z + .05];
  let tg = L3([Hp.x, Hp.y - .3, Hp.z], [c0[0], Math.max(c0[1], TP.P.bedY + .06), c0[2]], fol), cp = L3([Hp.x + .52, Hp.y - .26, Hp.z + .16], [tg[0] + .72, tg[1] + .28, tg[2] + .30], fol);
  tg = L3(tg, pile, land); cp = L3(cp, [pile[0] + .42, TP.P.bedY + .42, pile[2] + .34], land); cp[1] -= .03 * M.smooth(tN, s.t1, t); cp[0] -= .04 * M.smooth(tN, s.t1, t);
  TP.cam(cp, tg, 40 - 4 * land); under = M.smooth(wy + .06, wy - .14, cp[1]);
  const P = TP.swingLan(idleSway(t - TP.T0)); TP.lamps([...nearLamps(P, [Hp.x, 2.3, Hp.z], 12, .55), { p: [pile[0] + .35, TP.P.bedY + .55, pile[2] + .25], k: .85, c: [1, .76, .42], f: 1.8 }]);
  TP.u.uCover.value = M.smooth(tN - .05, tS + .75, t) * TP.BR * 2.4; TP.sand.visible = t > tN - 1.4; TP.sand.material.uniforms.uSd.value = M.smooth(tN - 1.4, tN, t); TP.sand.material.uniforms.uC.value.set(pile[0], TP.P.bedY + .01, pile[2]);
  const ro = TP.set({ t, sunA: 155, sunE: 18, under, focus: [Hp.x, -.6, Hp.z], shadowR: 3, sway: under, post: { dof: { d: Math.max(.2, Math.hypot(cp[0] - tg[0], cp[1] - tg[1], cp[2] - tg[2])), r: .38, k: .55, far: 60 }, edge: .28, rays: under * .4 } });
  MZ.X.render(ctx, TP.w, { ...ro, overlay: (c) => {
    const cam = TP.w.cam; c.save(); c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < B.N; i += 2) { const b = Q[i]; if (b.te > 1e8) continue; const a = t - b.te;
      if (a > 0 && a < .48) for (let k = 0; k < 2; k++) { const vx = (M.hash(i, k + 20) - .5) * .35, vy = .45 + .35 * M.hash(i, k + 30), vz = (M.hash(i, k + 40) - .5) * .35, y = wy + vy * a - 3.2 * a * a; if (y < wy) continue;
        const q = MZ.proj(cam, [b.p[0] + vx * a, y, b.p[2] + vz * a]); if (!q.on) continue; c.fillStyle = `rgba(220,215,200,${.38 * (1 - a / .48)})`; c.beginPath(); c.arc(q.x, q.y, Math.max(.6, .0014 * q.k), 0, TAU); c.fill(); }
      if (a > 0 && a < .9 && b.p[1] < wy) for (let k = 0; k < 3; k++) { const ab = a - k * .08; if (ab < 0) continue; const by = wy - (wy - b.p[1]) * (1 - Math.min(1, ab * (2 + k))) + .02; if (by >= wy) continue; const q = MZ.proj(cam, [b.p[0] + .006 * Math.sin(ab * 20 + k), by, b.p[2]]);
        if (!q.on) continue; const r = Math.max(.5, (.0010 + .0006 * k) * q.k); c.strokeStyle = `rgba(215,240,230,${.18 * (1 - a / .9)})`; c.lineWidth = Math.max(.4, r * .28); c.beginPath(); c.arc(q.x, q.y, r, 0, TAU); c.stroke(); } }
    c.restore(); } });
  MZ.finish(ctx);
};

// ================= line36–37 供桌长发 → 经案 =================
const hairCam = (M, t) => { const l36 = M.ref('line36'), l37 = M.ref('line37'), e = M.ref('line38');
  return MZ.camAt([[l36 - .4, [-.42, 1.24, -5.55], [-.36, .965, -6.1], 34], [l37, [-.02, 1.28, -5.5], [-.26, .97, -6.08], 36], [l37 + 1.45, [2.70, 1.20, -4.88], [6.05, .46, -5.02], 38], [e - .55, [5.15, .94, -4.88], [6.20, .37, -5.00], 35], [e + .65, [6.10, .46, -4.98], [6.22, .355, -5.00], 26]], t, M); };
const hallSet = (M, t, o = {}) => { const ign = o.ign ?? 99; TP.uIgn.value = ign; const P = TP.swingLan(idleSway(t - TP.T0)), front = P.slice(P.length - 4).map(p => ({ p: [p.x, p.y, p.z], k: .45, c: [1, .36, .12], f: 1.5 }));
  const HL = hallLamps(M, ign, [...front, ...(o.extra || [])]); TP.lamps(HL.L); return HL; };
MZ.S.tonsure = (ctx, s, M) => {
  begin(false); const t = s.t, tg = W(M, 36, '割'), tc = W(M, 36, '慈');
  const [, cp, ct, fov] = hairCam(M, t); TP.cam(cp, ct, fov);
  const up = M.smooth(tg - .05, tg + .75, t);   // 「割舍」：供桌这头的烛光缓缓旺起来，照亮长发（不闪）
  TP.uFK.value = 1 + .35 * up; const fl = .92 + .08 * M.noise((t - TP.T0) * 3.1, 2);
  hallSet(M, t, { extra: [{ p: [-1.45, 1.42, -6.3], k: (.25 + 1.25 * up) * fl, c: [1, .6, .28], f: 6 }] });
  TP.real([{ p: [-1.4, 1.45, -6.2], k: (.15 + .9 * up) * fl, c: [1, .6, .3], d: 4 }]);
  const ro = TP.set({ t, sunA: 180, sunE: 6, focus: [0, 1, -6], shadowR: 6, sunK: .6, post: { dof: { d: Math.hypot(cp[0] - ct[0], cp[1] - ct[1], cp[2] - ct[2]), r: .25, k: .8, far: 40 }, exp: 1.05 + .15 * up, rays: .15 } });
  MZ.X.render(ctx, TP.w, { ...ro, overlay: (c) => smoke(c, M, TP.w.cam, t, { alpha: .8 }) }); MZ.finish(ctx);
};
MZ.S.sutra = (ctx, s, M) => {
  begin(false); const t = s.t, tr = W(M, 37, '读'), e = M.ref('line38');
  const [, cp, ct, fov] = hairCam(M, t); TP.cam(cp, ct, fov);
  TP.u.uRead.value = t < tr - .05 ? -1 : M.clamp((t - tr) / (e - .2 - tr));   // 「读法」经文一列列亮起金光
  const rd = M.smooth(tr, tr + .6, t), dive = M.ease.inOut2(M.smooth(e - .75, e + .35, t)), kb = M.smooth(s.t0, s.t0 + 1.3, t), L = (a, b) => a + (b - a) * kb, fl = .92 + .08 * M.noise((t - TP.T0) * 3.1, 2);   // kb：从上一镜（长发）的光过渡过来；dive：结尾俯冲入书卷
  TP.uFK.value = L(1.35, 1);
  hallSet(M, t, { extra: [{ p: [TP.P.desk.x, .52, TP.P.desk.z], k: .35 * rd + .65 * dive, c: [1, .72, .28], f: 8 }, { p: [-1.45, 1.42, -6.3], k: 1.5 * fl * (1 - kb), c: [1, .6, .28], f: 6 }] });
  TP.real([{ p: [-1.4, 1.45, -6.2], k: 1.05 * fl * (1 - kb), c: [1, .6, .3], d: 4 }]);
  const ro = TP.set({ t, sunA: L(180, 95), sunE: L(6, 5), focus: [L(0, 6.2), L(1, .42), L(-6, -5.0)], shadowR: L(6, 7), day: .3 * kb, post: { dof: { d: Math.hypot(cp[0] - ct[0], cp[1] - ct[1], cp[2] - ct[2]), r: L(.25, .5), k: L(.8, .48) * (1 - .75 * dive), far: L(40, 300) }, exp: L(1.2, 1) * (1 - .32 * M.smooth(118.05, 118.35, t) * (1 - M.smooth(118.55, 119.2, t))), rays: L(.15, .55) } });   // 镜头扫过一排蜡烛那半秒压一点
  MZ.X.render(ctx, TP.w, { ...ro, overlay: kb < 1 || dive > .01 ? (c) => { if (kb < 1) smoke(c, M, TP.w.cam, t, { alpha: .8 * (1 - kb) });
    if (dive > .01) { const cam = TP.w.cam; c.save(); c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 22; i++) { const ph = ((t - (e - 1)) * (.45 + .35 * M.hash(i, 71)) + M.hash(i, 72)) % 1;
        const wx = TP.P.desk.x + (M.hash(i, 73) - .5) * .30 + Math.sin(t * 3 + i) * .02, wy = .37 + ph * .46, wz = TP.P.desk.z + (M.hash(i, 74) - .5) * .72 + Math.cos(t * 2.5 + i) * .02;
        const q = MZ.proj(cam, [wx, wy, wz]); if (!q.on || q.d < .04) continue;
        const al = Math.sin(ph * Math.PI) * dive * (.55 + .45 * M.hash(i, 75)), r = Math.max(1.2, .0035 * q.k);
        const g = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, r * 2.8);
        g.addColorStop(0, `rgba(255,232,160,${al.toFixed(3)})`); g.addColorStop(.45, `rgba(255,180,75,${(al * .45).toFixed(3)})`); g.addColorStop(1, 'rgba(255,160,60,0)');
        c.fillStyle = g; c.beginPath(); c.arc(q.x, q.y, r * 2.8, 0, TAU); c.fill(); }
      c.restore(); } } : null }); MZ.finish(ctx);
};

// ================= line38–41 长廊：跑进来、灯笼一晃、门合上、停住、按门 =================
const C_STOP = 4.2, C_T1 = 122.75, C_T2 = 123.8, C_V = 2.6;
const cD = (t) => t < C_T1 ? C_V * (t - 121.0) : C_V * (C_T1 - 121.0) + C_V * ((t - C_T1) - .5 * Math.min(t - C_T1, C_T2 - C_T1) ** 2 / (C_T2 - C_T1)) * (t < C_T2 ? 1 : 0) + (t >= C_T2 ? C_V * (C_T2 - C_T1) / 2 : 0);
const cV = (t) => t < C_T1 ? C_V : Math.max(0, C_V * (C_T2 - t) / (C_T2 - C_T1));
const C_Z0 = C_STOP + cD(C_T2);
let CG = null;
const corrPose = (M, t) => {
  const V = MZ.V; if (!CG) CG = gait({ tStart: 118.6, tEnd: C_T2, d: cD, v: cV, first: 0 });
  const o = { G: CG, d: cD, v: cV, base: [40, 0, C_Z0], rotY: Math.PI };
  let P = runPose(M, t, o); const st = M.smooth(C_T2 - .1, C_T2 + .5, t);
  const lift = M.ease.inOut2(M.smooth(123.65, 124.55, t)), press = M.ease.inOut2(M.smooth(124.55, 125.40, t));   // 先缓抬手到门前悬停，再慢慢按上门
  const breath = Math.sin((t - C_T2) * 4.2) * .5 + .5, rest = M.smooth(C_T2, C_T2 + .8, t);
  if (st > 0) { const S = STAND(); S.bones.spine = [2 + 2 * breath * rest, 0, 0]; S.bones.chest = [-1 - 2 * breath * rest, 0, 0]; S.bones.neck = [4, 0, 0]; S.bones.head = [2 + 8 * M.smooth(125.4, 126.3, t), -4, 0]; S.bones = { ...S.bones, ...V.hands('right', 'fist') };
    const Pl = P; P = mixP(P, S, st); P.bones = { ...P.bones, leftUpperLeg: Pl.bones.leftUpperLeg, leftLowerLeg: Pl.bones.leftLowerLeg, leftFoot: Pl.bones.leftFoot, rightUpperLeg: Pl.bones.rightUpperLeg, rightLowerLeg: Pl.bones.rightLowerLeg, rightFoot: Pl.bones.rightFoot };
    P.hips = [0, Pl.hips[1] + (.8981 - .004 - Pl.hips[1]) * st, 0]; }
  if (lift > 0) { const hover = [.28, 1.24, C_STOP - 3.87 - .18], door = [.3, 1.27, C_STOP - 3.87 - .02], a0 = P.arms.left.t;
    P.arms.left = { t: L3(L3(a0, hover, lift), door, press), pole: L3(P.arms.left.pole, [.6, -.6, -.5], lift), roll: 0 };
    const sp = .5 * lift + .5 * press;
    P.bones = { ...P.bones, leftHand: [0, 0, 0], ...V.fingers('left', [2, 0, 2, 4].map(v => v * sp), 24 * sp) };
    P.bones.leftIndexProximal = [0, 9 * sp, 1]; P.bones.leftRingProximal = [0, -5 * sp, 2]; P.bones.leftLittleProximal = [0, -12 * sp, 3]; P.bones.leftThumbProximal = [0, -6 * sp, 0];
    P.bones.spine = [P.bones.spine[0] + 2 * lift + 2 * press, 4 * lift, 0]; }
  const sad = .25 + .35 * M.smooth(123.6, 125.0, t) + .2 * M.smooth(125.7, 126.4, t);
  P.expr = { blink: Math.max(blink(t, 4), .55 * M.smooth(125.6, 126.4, t)), sad, surprised: .25 * M.smooth(122.1, 122.6, t) * (1 - M.smooth(123.4, 124.2, t)), aa: .12 * (1 - st) + .08 * st * breath };
  P.look = [39.72, 1.32 - .08 * M.smooth(124.0, 125.1, t), 3.6]; return P;
};
// 灯笼一晃：一阵风从门那头沿廊走过来，「擦肩」时从她身边过去
const gust = (M, t) => { const tc = W(M, 39, '擦'), zc = C_Z0 - cD(tc);
  return (i, l) => { const base = idleSway(t - TP.T0)(i, l); if (l.s > 1) return base; const tg = tc + (l.hang[2] - zc) / 6.5, a = t - tg; if (a < 0) return base;
    const A = .26 * (.85 + .3 * M.hash(i, 3)), T = 1.05 + .1 * M.hash(i, 4); return [base[0] - A * Math.sin(TAU * a / T) * Math.exp(-a / 1.3) * M.smooth(0, .12, a), base[1] + .06 * Math.sin(TAU * a / (T * 1.3) + i) * Math.exp(-a / 1.1) * M.smooth(0, .12, a)]; }; };
const renderCorr = her((ctx, s, M) => {
  begin(true, 'corr'); const t = s.t, V = MZ.V, T = MZ.X.THREE, PR = MZ.prop, tc = W(M, 39, '擦'), tD0 = tc + .15, tD1 = C_T2 - .05, tJ = W(M, 41, '记'), b52 = M.ref('bar52');
  vat(t, M.ref('line38'), (tt) => corrPose(M, tt), 'corr'); clampSkirt(); pinInHand();
  const dk = M.ease.inOut2(M.smooth(tD0, tD1, t)); TP.setDoor(.04 + .96 * dk); TP.doorK = dk;   // 尽头的门慢慢合上
  // 掌心慢转朝门（+z）
  { const hd = V.bones.leftHand, kk = M.ease.inOut2(M.smooth(123.85, 125.10, t));
    if (kk > 0) { const Xa = new T.Vector3(0, 1, 0), Ya = new T.Vector3(0, 0, 1), Za = new T.Vector3().crossVectors(Xa, Ya);
      const want = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(Xa, Ya, Za)), pq = hd.parent.getWorldQuaternion(new T.Quaternion());
      const loc = pq.clone().invert().multiply(want); hd.quaternion.slerp(loc, kk); hd.updateMatrixWorld(true); V.vrm.humanoid.update(); V.root.updateMatrixWorld(true); } }
  const g = .22 * M.smooth(b52 - .1, b52 + .6, t) + .78 * M.smooth(tJ - .35, tJ + 1.0, t), mk = M.smooth(123.85, 124.45, t), lm = M.smooth(123.6, 124.6, t);
  if (mk > 0) PR.markAt(V, 'left', { k: mk * (.12 + .55 * g), draw: 1 }); else PR.mark.visible = false;
  const hp = PR.hand(V, 'left'), palm = hp.p.clone().addScaledVector(hp.f, .05), lp = [palm.x, palm.y, 3.95];
  const gk = 1 - M.smooth(123.5, 124.5, t), gf = gust(M, t), idl = idleSway(t - TP.T0);
  const P = TP.swingLan(gk <= 0 ? idl : (i, l) => { const a = idl(i, l), b = gf(i, l); return [a[0] + (b[0] - a[0]) * gk, a[1] + (b[1] - a[1]) * gk]; });
  const herZ = C_Z0 - cD(t), L = nearLamps(P, [40, 2, herZ + (4.6 - herZ) * lm], 12, .6), n2 = L.slice(0, 2);
  if (g > .01) L.unshift({ p: lp, k: .9 * g, c: [1, .68, .25], f: 40 }); TP.lamps(L);
  TP.real([{ p: n2[0].p, k: 1.6 - .2 * lm, c: [1, .45, .2], d: 5 }, { p: n2[1].p, k: 1.6 * (1 - lm), c: [1, .45, .2], d: 5 },
    { p: [40, 1.4, 3.0], k: 2.2 * (1 - .85 * dk) * (1 - lm), c: [1, .62, .3], d: 6 },
    { p: [lp[0] + .05, lp[1] + .05, 4.12], k: .35 * g, c: [1, .72, .3], d: 1.2 }, { p: [40.6, 2.2, 5.5], k: .6 * lm, c: [1, .5, .25], d: 5 }]);
  const [, cp, ct, fov] = MZ.camAt([[121.07, [38.85, 1.32, 6.40], [40.1, 1.15, C_Z0 - cD(121.07) + .2], 46],
    [122.2, [38.85, 1.36, 6.55], [40.05, 1.25, 4.8], 44], [123.6, [38.95, 1.44, 6.10], [39.9, 1.33, 4.05], 40],
    [124.55, [39.26, 1.56, 5.15], [39.78, 1.31, 3.92], 36], [125.6, [39.40, 1.57, 4.78], [39.75, 1.30, 3.90], 34],
    [126.55, [39.46, 1.55, 4.62], [39.74, 1.30, 3.90], 32]], t, M);
  TP.cam(cp, ct, fov); V.expose(.5 + .1 * dk - .15 * lm, [1, .93 - .01 * lm, .86 - .01 * lm]);
  const ro = TP.set({ t, sunA: 0, sunE: 5, focus: [40, 1, 7 - 2.5 * lm], shadowR: 9 - 5 * lm, sunK: 1,
    post: { dof: { d: Math.hypot(cp[0] - ct[0], cp[1] - ct[1], cp[2] - ct[2]), r: .45 - .15 * lm, k: .45 + .1 * lm, far: 60 - 30 * lm }, rays: .5 * (1 - lm), bloom: .5 + (.15 + .15 * g) * lm } });
  MZ.X.render(ctx, TP.w, { ...ro, overlay: g < .02 ? null : (c) => {   // 门缝透出的金光：从手的高度往上下走开
    const cam = TP.w.cam; c.save(); c.globalCompositeOperation = 'lighter'; const spread = M.smooth(tJ, tJ + 1.4, t);
    { const q = MZ.proj(cam, [palm.x, palm.y, 3.86]), r = (.08 + .1 * g) * q.k, gr = c.createRadialGradient(q.x, q.y, r * .15, q.x, q.y, r); gr.addColorStop(0, `rgba(255,200,110,${.42 * g})`); gr.addColorStop(.5, `rgba(255,160,70,${.16 * g})`); gr.addColorStop(1, 'rgba(255,140,50,0)'); c.fillStyle = gr; c.beginPath(); c.arc(q.x, q.y, r, 0, TAU); c.fill(); }
    for (let k = 0; k < 40; k++) { const y0 = lp[1] + (k / 39 - .5) * 2.5 * (.15 + .85 * spread), y1 = y0 + 2.5 / 39 * (.15 + .85 * spread); if (y0 < .05 || y1 > 2.6) continue;
      const a = MZ.proj(cam, [40, y0, 3.84]), b = MZ.proj(cam, [40, y1, 3.84]); if (!a.on) continue; const f = Math.exp(-Math.abs((y0 - lp[1]) / (.4 + 1.2 * spread))) * g;
      c.strokeStyle = `rgba(255,180,80,${.22 * f})`; c.lineWidth = Math.max(1, .012 * a.k); c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke(); c.strokeStyle = `rgba(255,230,170,${.5 * f})`; c.lineWidth = Math.max(.6, .002 * a.k); c.stroke(); }
    c.restore(); } });
  MZ.finish(ctx);
});
MZ.S.corridor = renderCorr; MZ.S.hisPalm = renderCorr;

// ================= line42 她眼的大特写，泪落进荷缸，金墨开成莲 =================
const VAT = () => [TP.P.vat.x, TP.vats[0].y, TP.P.vat.z];
const HER_V = [1.8, 0, 1.25];
const eyePose = (M, t) => {
  const V = MZ.V, S = STAND(), tB = W(M, 43, '佛'), headTurn = M.ease.inOut2(M.smooth(130.85, 132.85, t)), turn = M.ease.inOut2(M.smooth(131.10, 133.40, t)), lead = headTurn - turn, bow = M.smooth(127.9, 128.6, t) * (1 - turn);
  S.pos = HER_V; S.rotY = Math.PI / 2 + Math.PI / 2 * turn;
  const lean = (1 - turn) * (.35 + .65 * bow); S.hips = [0, .8981 - .012 * lean, -.08 * lean]; S.bones.spine = [4 + 22 * lean, 6 * lead, 0]; S.bones.chest = [3 + 13 * lean, 8 * lead, 0]; S.bones.neck = [10 + 6 * bow - 14 * turn, 10 * lead, 0]; S.bones.head = [10 + 12 * bow - 18 * turn, 14 * lead, 0]; S.bones = { ...S.bones, ...V.hands('right', 'fist') };
  S.arms.left.t = [.15, .9, .06]; S.arms.right.t = [-.13, .95, .12];
  S.expr = { blink: Math.max(blink(t, 2), .25 * M.smooth(127.0, 127.6, t) * (1 - M.smooth(129.5, 130.4, t))), sad: .55 + .2 * M.smooth(127, 128, t) - .2 * turn, relaxed: .1 * turn };
  S.look = L3([VAT()[0] + .05, VAT()[1], VAT()[2]], [0, 5.6, -10.3], headTurn); return S;
};
// 泪：眼角 → 顺脸颊滑下 → 从下巴坠下 → 入水
const tearAt = (M, t) => { const V = MZ.V, T = V.THREE, hd = V.bones.head, ey = V.bones.leftEye || hd, tS = 127.72, tD = W(M, 42, '墨') - .36;
  const loc = (x, y, z) => { const e0 = ey.getWorldPosition(new T.Vector3()), q = hd.getWorldQuaternion(new T.Quaternion()); return e0.add(new T.Vector3(x, y, z).applyQuaternion(q)); };
  const path = [[-.012, -.006, .016], [-.010, -.022, .018], [-.004, -.045, .02], [.0, -.07, .016], [-.004, -.092, .006]];
  if (t < tS) return { p: loc(...path[0]), st: 'form', k: M.smooth(126.9, tS, t) };
  if (t < tD) { const u = M.ease.in2(M.clamp((t - tS) / (tD - tS))) * (path.length - 1), i = Math.min(path.length - 2, Math.floor(u)), f = u - i; return { p: loc(...L3(path[i], path[i + 1], f)), st: 'slide', u: u / (path.length - 1), trail: path.slice(0, i + 1).map(q => loc(...q)) }; }
  const p0 = loc(...path[path.length - 1]), a = t - tD, y = p0.y - .5 * 9.8 * a * a, wy = VAT()[1];
  return { p: new T.Vector3(p0.x + .02 * a, Math.max(wy, y), p0.z), st: y > wy ? 'fall' : 'in', v: 9.8 * a, hit: new T.Vector3(p0.x + .02 * Math.sqrt(2 * (p0.y - wy) / 9.8), wy, p0.z) };
};
let TEAR_HIT = null;
const tearHit = (M) => { if (TEAR_HIT) return TEAR_HIT; const V = MZ.V, tm = W(M, 42, '墨'); vat(tm - .01, 126.55, (tt) => eyePose(M, tt), 'eye'); const r = tearAt(M, tm - .01); TEAR_HIT = [r.hit.x, r.hit.y, r.hit.z]; return TEAR_HIT; };
// 金墨莲：入水 → 墨团带着卷须散开 → 卷须一根根长成八瓣莲的轮廓 → 金线勾边
const inkLotus = (c0, M, cam, t, ctr, wy, occ = []) => {
  const t0 = W(M, 42, '墨'), a = t - t0; if (a < 0) return; const H = M.hash, R = .16, grow = M.ease.out3(M.clamp(a / 1.4)), form = M.ease.inOut2(M.smooth(.25, 1.7, a)), gold = M.smooth(.8, 2.2, a);
  const LY = M.layer('tpInk'), c = LY.getContext('2d'); c.save(); M.resetTransform(c); c.clearRect(0, 0, M.W, M.H);
  const P = (x, z) => MZ.proj(cam, [ctr[0] + x, wy + .001, ctr[2] + z]);
  const petal = (j, sgn, u, n = 8, rr = 1, off = .3) => { const th = j / n * TAU + off, ax = [Math.cos(th), Math.sin(th)], nx = [-ax[1], ax[0]], r = R * rr * u * .85, w = R * rr * (n > 5 ? .5 : .4) * Math.sin(Math.PI * Math.pow(u, n > 5 ? .7 : .5)) * (1 - .1 * u) * sgn; return [ax[0] * r + nx[0] * w, ax[1] * r + nx[1] * w]; };
  const tendril = (k, u) => { const th = k / 24 * TAU + (H(k, 1) - .5) * .4, cu = (H(k, 2) - .5) * 1.4 * u + Math.sin(u * 5 + k) * .22 * (1 - form), r = R * grow * u * (.85 + .4 * H(k, 3)); return [Math.cos(th + cu) * r, Math.sin(th + cu) * r]; };
  const q0 = P(0, 0);
  for (let k = 0; k < 7; k++) { const q = P((H(k, 5) - .5) * .03 * grow, (H(k, 6) - .5) * .03 * grow), rr = (.025 + .07 * grow) * q.k * (.6 + .5 * H(k, 7)), g = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, Math.max(1, rr));   // 墨团
    g.addColorStop(0, `rgba(96,64,22,${.4 * (1 - .55 * form)})`); g.addColorStop(1, 'rgba(96,64,22,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(q.x, q.y, Math.max(1, rr), Math.max(1, rr * .6), 0, 0, TAU); c.fill(); }
  for (let k = 0; k < 24; k++) { const j = Math.floor(k / 3), sgn = k % 3 === 0 ? 1 : k % 3 === 1 ? -1 : 0; c.beginPath();   // 卷须 → 瓣边、瓣脉
    for (let i = 0; i <= 30; i++) { const u = i / 30, a1 = tendril(k, u), b1 = sgn ? petal(j, sgn, u * grow) : petal(j, 0, u * grow * .92), p = L3(a1, b1, form), q = P(p[0], p[1]); i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y); }
    c.strokeStyle = `rgba(112,76,26,${(.12 + .18 * (1 - form)) * Math.min(1, a * 4)})`; c.lineWidth = Math.max(.6, .003 * q0.k); c.stroke(); c.strokeStyle = `rgba(112,76,26,${.06 * (1 - form) + .03})`; c.lineWidth = Math.max(1.5, .011 * q0.k); c.stroke(); }
  for (const [n, rr, off, ink] of [[6, 1, .3, .2], [5, .62, .0, .42]]) for (let j = 0; j < n; j++) {   // 两层瓣：淡墨晕染、金线勾边
    c.beginPath(); for (let i = 0; i <= 40; i++) { const u = i <= 20 ? i / 20 : (40 - i) / 20, p = petal(j, i <= 20 ? 1 : -1, u * grow, n, rr, off), q = P(p[0], p[1]); i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y); } c.closePath();
    const qt = P(...petal(j, 0, grow, n, rr, off)), g = c.createLinearGradient(q0.x, q0.y, qt.x, qt.y); g.addColorStop(0, `rgba(120,82,28,${ink * form})`); g.addColorStop(.7, `rgba(168,118,46,${ink * .45 * form})`); g.addColorStop(1, `rgba(190,136,56,${ink * .15 * form})`); c.fillStyle = g; c.fill();
    if (gold > .01 && n === 5) { c.globalCompositeOperation = 'lighter'; c.strokeStyle = `rgba(255,190,90,${.5 * gold})`; c.lineWidth = Math.max(.6, .0012 * q0.k); c.stroke(); c.strokeStyle = `rgba(255,160,60,${.12 * gold})`; c.lineWidth = Math.max(1.6, .005 * q0.k); c.stroke(); c.globalCompositeOperation = 'source-over'; } }
  if (gold > .01) { c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(q0.x, q0.y, 0, q0.x, q0.y, R * .4 * q0.k); g.addColorStop(0, `rgba(255,205,120,${.3 * gold})`); g.addColorStop(1, 'rgba(255,170,60,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(q0.x, q0.y, R * .4 * q0.k, R * .26 * q0.k, 0, 0, TAU); c.fill();
    for (let k = 0; k < 14; k++) { const p = [(H(k, 31) - .5) * .045, (H(k, 32) - .5) * .045], q = P(p[0], p[1]); c.fillStyle = `rgba(255,215,130,${.6 * gold})`; c.beginPath(); c.arc(q.x, q.y, Math.max(.6, .0016 * q.k), 0, TAU); c.fill(); } c.globalCompositeOperation = 'source-over'; }   // 莲心金点
  c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; for (const sg of occ) if (sg.d < q0.d) { c.lineCap = 'round'; c.lineWidth = sg.r * 2; c.strokeStyle = '#000'; c.beginPath(); c.moveTo(sg.a[0], sg.a[1]); c.lineTo(sg.b[0] + .01, sg.b[1]); c.stroke(); }   // 她挡在前面的地方擦掉
  c.restore(); c0.save(); M.resetTransform(c0); c0.setTransform(1, 0, 0, 1, 0, 0); c0.drawImage(LY, 0, 0); c0.restore();
};
const drawTear = (c, M, cam, tr, t) => {
  const q = MZ.proj(cam, [tr.p.x, tr.p.y, tr.p.z]); if (!q.on) return; const r = Math.max(1.2, (tr.st === 'form' ? .0012 + .0012 * tr.k : .0024) * q.k);
  c.save();
  if (tr.trail) { c.beginPath(); tr.trail.concat([tr.p]).forEach((p, i) => { const s = MZ.proj(cam, [p.x, p.y, p.z]); i ? c.lineTo(s.x, s.y) : c.moveTo(s.x, s.y); }); c.strokeStyle = 'rgba(255,240,225,.10)'; c.lineWidth = Math.max(.5, r * .25); c.lineCap = 'round'; c.stroke(); }
  const st = tr.st === 'fall' ? Math.min(2.2, 1 + tr.v * .12) : tr.st === 'slide' ? 1.1 : 1;
  c.translate(q.x, q.y); c.scale(1, st);
  const drop = () => { c.beginPath(); c.moveTo(0, -r * 1.85); c.bezierCurveTo(r * .35, -r * 1.05, r, -r * .35, r, r * .1); c.arc(0, r * .1, r, 0, Math.PI); c.bezierCurveTo(-r, -r * .35, -r * .35, -r * 1.05, 0, -r * 1.85); c.closePath(); };
  const g = c.createRadialGradient(-r * .2, -r * .2, r * .1, 0, r * .1, r * 1.1); g.addColorStop(0, 'rgba(255,250,240,.35)'); g.addColorStop(.7, 'rgba(225,205,190,.20)'); g.addColorStop(1, 'rgba(110,75,65,.32)');
  drop(); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(255,248,235,.35)'; c.lineWidth = Math.max(.5, r * .14); c.stroke();
  c.fillStyle = 'rgba(255,255,250,.9)'; c.beginPath(); c.ellipse(-r * .36, -r * .15, r * .2, r * .28, -.4, 0, TAU); c.fill(); c.restore();
};
const eyeLight = (M, t, ign) => { const HL = hallSet(M, t, { ign }); const P = TP.lanM ? null : null;
  TP.real([{ p: [3.6, 4.4, 1.9], k: 1.6, c: [1, .42, .18], d: 7 }, { p: [-3.6, 4.4, 1.9], k: 1.0, c: [1, .42, .18], d: 7 }, { p: [1.2, 1.8, -.8], k: .4 + 1.6 * HL.lit, c: [1, .6, .3], d: 6 }]); return HL; };
MZ.S.herEye = her((ctx, s, M) => {
  begin(true); const t = s.t, V = MZ.V, T = V.THREE, tm = W(M, 42, '墨'), tB = W(M, 43, '佛');
  const hit = tearHit(M); vat(t, s.t0, (tt) => eyePose(M, tt), 'eye'); clampSkirt(); pinInHand(); const tr = tearAt(M, t);
  TP.u.uRip.value[0].set(hit[0], hit[2], tm - TP.T0, .006); TP.u.uRip.value[1].set(hit[0], hit[2], tm + .35 - TP.T0, .003);
  const ey = (V.bones.leftEye || V.bones.head).getWorldPosition(new T.Vector3()), hq = V.bones.head.getWorldQuaternion(new T.Quaternion()), fw = new T.Vector3(0, 0, 1).applyQuaternion(hq), rt = new T.Vector3(1, 0, 0).applyQuaternion(hq);
  // 机位（第二遍升级，不重放第一遍的眼睛大特写）：她俯在荷缸边的侧脸中近景 → 从侧面跟着泪落下去 → 升到荷缸正上方几米高俯拍，地上一朵金线莲一笔笔画到殿门
  const up = new T.Vector3(0, 1, 0), ctr = new T.Vector3(...hit), eyeP = ey.clone();
  const side0 = eyeP.clone().addScaledVector(rt, .78).addScaledVector(fw, .3).addScaledVector(up, .04), tg0 = eyeP.clone().addScaledVector(fw, .12).addScaledVector(up, -.06);
  const E = [4.6, 3.3, 6.4], tgE = [2.9, 0, 2.6];   // 落水时隔着荷缸看她；然后斜着升到院子里回头看（正俯拍会被廊柱、檐椽挡）
  const k1 = M.ease.inOut2(M.smooth(127.6, tm + .3, t)), k2 = M.ease.inOut2(M.smooth(tm + .15, s.t1, t)), push = M.smooth(s.t0, 127.85, t);
  const tf = tr.p ? [tr.p.x, Math.max(tr.p.y, hit[1]), tr.p.z] : hit;
  // 不绕、不跟拍（用户：运镜太快看着晕；跟着泪往下压会扫过腰腹）：身侧前方的中景，脸和荷缸同在画里，泪在画里落下，只缓缓推近一点
  // 方向取她身体根节点（头一低，头部的左右前后跟着转，相机会甩）
  const rq = V.root.getWorldQuaternion(new T.Quaternion()), rtB = new T.Vector3(1, 0, 0).applyQuaternion(rq), fwB = new T.Vector3(0, 0, 1).applyQuaternion(rq);
  const mid = ctr.clone().addScaledVector(up, .45), s0 = mid.clone().addScaledVector(rtB, -1.9).addScaledVector(fwB, .85).addScaledVector(up, .2), s0b = mid.clone().addScaledVector(rtB, -1.3).addScaledVector(fwB, .62).addScaledVector(up, .1);
  // 整镜匀速慢推、同时绕她转约 15°（只推不转，景深又浅，审片报死画面）
  const uu = (t - s.t0) / (s.t1 - s.t0), c0v = L3([s0.x, s0.y, s0.z], [s0b.x, s0b.y, s0b.z], uu).map((v, i) => v - [mid.x, mid.y, mid.z][i]), ang = -.13 + .26 * uu, ca = Math.cos(ang), sa = Math.sin(ang);
  const c1 = [mid.x + c0v[0] * ca + c0v[2] * sa, mid.y + c0v[1], mid.z - c0v[0] * sa + c0v[2] * ca];
  let cp = c1; const tgt = L3([mid.x, mid.y + .08, mid.z], [mid.x, mid.y - .06, mid.z], k1), tg2 = tgt;   // 不再升到院子（那段路线穿过柱子背后、挡住她）：下一镜 hall 叠化进来
  const fov = 32;
  TP.floAt(hit, M.smooth(129.1, 129.6, t), M.smooth(129.25, 131.1, t));
  TP.cam(cp, tg2, fov); eyeLight(M, t, -1); V.expose(.42, [1, .9, .84]);
  const ro = TP.set({ t, sunA: 180, sunE: 6, focus: [1.8, 1, 1.2], shadowR: 4, day: .45, post: { dof: { d: Math.hypot(cp[0] - tg2[0], cp[1] - tg2[1], cp[2] - tg2[2]), r: .18, k: .7 * (1 - M.smooth(s.t1 - 1.2, s.t1, t)), far: 40 }, edge: .4 } });   // 镜头跟泪扫过浅色衬衫：压一点，不然一亮一暗像闪
  MZ.X.render(ctx, TP.w, { ...ro, overlay: (c) => { const cam = TP.w.cam;
    if (tr.st !== 'in') drawTear(c, M, cam, tr, t);
    inkLotus(c, M, cam, t, hit, hit[1]); } });
  MZ.finish(ctx);
});

// ================= line43–44 从荷缸升起拉开到大殿：烛火一盏盏亮、香烟散 =================
MZ.S.hall = her((ctx, s, M) => {
  begin(true); const t = s.t, V = MZ.V, tB = W(M, 43, '佛'), b55 = M.ref('bar55'), tG = W(M, 44, '挂'), hit = tearHit(M);
  vat(t, M.ref("line42"), (tt) => eyePose(M, tt), "eye"); clampSkirt(); pinInHand();
  // 从殿内高烛台与香炉一侧平滑移近：佛像在镜头身后，视野穿过烛海与香炉青烟望向殿门立着的她与莲缸
  TP.floAt(hit, 1 - M.smooth(s.t0 + .6, s.t0 + 2.2, t), 1);
  const [, cp, ct, fov] = MZ.camAt([[s.t0, [-2.35, 1.55, -7.2], [.55, 1.32, -1.6], 38], [s.t1 + .25, [-1.55, 1.62, -5.4], [.95, 1.36, .1], 42]], t, M);
  TP.cam(cp, ct, fov);
  const ign = t - tB; const HL = eyeLight(M, t, ign); V.expose(.45, [1, .9, .84]);
  const sep = M.ease.inOut2(M.smooth(b55, tG + .2, t));
  // 全镜用固定的日光阴影范围，避免远处的山门进出阴影相机的裁切面，让月台成片跳亮。
  // 日光强度、光束和描边仍在镜头开头逐渐衔接上一镜。
  const kb = M.smooth(s.t0, s.t0 + 1.2, t), Lb = (x, y) => x + (y - x) * kb;
  const ro = TP.set({ t, sunA: 180, sunE: 6, sunK: 1 - .68 * kb, focus: [.8, 1.3, -1.5], shadowR: 12, day: .45, post: { rays: Lb(.35, .5), edge: Lb(.4, .45) } });
  MZ.X.render(ctx, TP.w, { ...ro, overlay: (c) => { inkLotus(c, M, TP.w.cam, t, hit, hit[1], herOcc(TP.w.cam)); smoke(c, M, TP.w.cam, t, { sep, alpha: .9, occ: herOcc(TP.w.cam) }); } });
  MZ.finish(ctx);
});

// ================= line45–47 供桌前放簪（无色褪成白描）→ 抓回簪子从容步出大殿 =================
const AL_P = [.95, 0, -5.38], PIN_REST = [1.1, .974, -5.8];
const RO_T1 = 136.48, RO_V = 1.15;
const roV = (t) => t < RO_T1 ? 0 : RO_V * M0().ease.inOut2(M0().clamp((t - RO_T1) / .9));
const roD = (t) => { if (t < RO_T1) return 0; const a = Math.min(t - RO_T1, .9); let d = 0; for (let k = 0; k < 18; k++) { const u = (k + .5) / 18 * a; d += roV(RO_T1 + u) * a / 18; } return d + Math.max(0, t - RO_T1 - .9) * RO_V; };
const RO_DIR = Math.atan2(-.28, 5.4);

const altarPose = (M, t) => {
  const V = MZ.V, tD = W(M, 45, '下'), tW = W(M, 47, '我'), turn0 = tW + .22, turn1 = RO_T1 + .05;
  const lean = M.ease.inOut2(M.smooth(133.0, 134.35, t)) * (1 - M.ease.inOut2(M.smooth(tW, tW + .35, t)));
  const S = STAND(); S.pos = AL_P; S.rotY = Math.PI; S.hips = [0, .8981 - .012 * lean, -.03 * lean];
  S.bones.spine = [14 * lean, 0, 0]; S.bones.chest = [10 * lean, 0, 0]; S.bones.neck = [6 * lean, 0, 0]; S.bones.head = [12 * lean + 4, 0, 0];
  const place = M.ease.inOut2(M.smooth(133.09, 134.55, t)), grab = M.smooth(tW - .05, tW + .12, t), open = M.ease.inOut2(M.smooth(134.55, 135.25, t)) * (1 - grab), ret = M.ease.inOut2(M.smooth(134.95, 135.45, t)) * (1 - grab);
  const hand = L3(L3([-.15, 1.15, .30], [-.15, 1.032, .42], place), [-.15, 1.075, .37], ret);
  S.arms.right = { t: L3(hand, [-.262, .870, .06], M.smooth(tW + .12, tW + .4, t)), pole: [-.48, -.55, -.78], roll: 12 - 34 * place * (1 - grab) };
  S.arms.left = { t: [.265, .865 + .02 * lean, .02 + .03 * lean], pole: [.50, -.55, -.75], roll: 6 };
  S.bones = { ...S.bones, ...V.fingers('right', [85, 90, 92, 95].map((v, i) => v * (1 - open) + [22, 30, 40, 48][i] * open), 55 * (1 - open) + 30 * open) };
  const sad = .45 + .3 * M.smooth(tD, 135.4, t);
  S.expr = { blink: Math.max(blink(t, 5), .35 * M.smooth(134.3, 135.2, t) * (1 - grab)), sad: sad * (1 - .4 * grab), angry: .25 * grab, surprised: .15 * M.smooth(tW, tW + .2, t) * (1 - M.smooth(tW + .6, tW + 1.2, t)) };
  S.look = L3(PIN_REST, [TP.P.buddha.x, TP.P.buddha.y + 2.73, TP.P.buddha.z + .4], M.smooth(134.6, 135.5, t) * (1 - grab));
  if (t < turn0) return S;
  // 转身（原地，脚跟着身子转）→ 沿殿心宽敞走道平稳步出（避开 x=±1.8 朱柱）
  const tk = M.ease.inOut2(M.smooth(turn0, turn1, t)); S.rotY = Math.PI + (RO_DIR - Math.PI) * tk; S.look = [AL_P[0] + .4, 1.4, AL_P[2] + 6];
  if (t < RO_T1 - .05) return S;
  const Wk = walkOutPose(M, t);
  const P = mixP(S, Wk, M.ease.inOut2(M.smooth(RO_T1 - .05, RO_T1 + .35, t)));
  P.expr = S.expr; P.look = [.8, 1.45, 4]; return P;
};
const pinOnTable = () => { const T = MZ.X.THREE, pin = MZ.prop.pin; pin.visible = true; pin.position.set(...PIN_REST); pin.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(-1, .14, -.3).normalize()); pin.updateMatrixWorld(true); };
const pinStep = (M, t) => { const T = MZ.X.THREE, pin = MZ.prop.pin, tW = W(M, 47, '我');
  if (t < 133.45 || t > tW + .22) { pinInHand(); return; }
  if (t >= 134.55 && t <= tW) { pinOnTable(); return; }
  pinInHand(); const p1 = pin.position.clone(), q1 = pin.quaternion.clone(); pinOnTable(); const p2 = pin.position.clone(), q2 = pin.quaternion.clone();
  const kP = t < 134.55 ? M.ease.inOut2(M.smooth(133.95, 134.55, t)) : 1 - M.smooth(tW, tW + .22, t);
  const kQ = t < 134.55 ? M.ease.inOut2(M.smooth(133.45, 134.20, t)) : 1 - M.smooth(tW, tW + .22, t);
  pin.position.lerpVectors(p1, p2, kP); pin.quaternion.copy(q1.slerp(q2, kQ)); pin.updateMatrixWorld(true);
  if (pin.position.z < -5.55) { const b = new T.Box3().setFromObject(pin); if (b.min.y < .962) { pin.position.y += (.962 - b.min.y); pin.updateMatrixWorld(true); } } };
const altarLight = (M, t) => { const HL = hallSet(M, t, { ign: t - W(M, 43, '佛') });
  TP.real([{ p: [3.0, 1.4, -6.0], k: 1.5, c: [1, .55, .25], d: 6 }, { p: [-1.45, 1.5, -6.1], k: 1.0, c: [1, .6, .3], d: 5 }, { p: [1.0, 2.8, 2.5], k: 1.2, c: [1, .5, .3], d: 12 }]); return HL; };
const altarCam = (M, t) => MZ.camAt([
  [133.0, [1.62, 1.20, -5.18], [1.06, .98, -5.82], 30],
  [134.85, [1.66, 1.28, -4.92], [.95, 1.05, -5.90], 34],
  [136.20, [1.56, 1.32, -4.15], [.92, 1.08, -5.15], 36],
  [138.20, [1.32, 1.38, -2.05], [.84, 1.08, -3.85], 38],
  // 随她退过殿门，逐渐拉开上下空间，让远处的莲座和头光进入构图。
  [140.00, [1.10, 1.42, .90], [.67, 1.27, -1.45], 52],
  [141.60, [.96, 1.46, 2.80], [.59, 1.30, .12], 52]
], t, M);
const renderAltar = (ctx, s, M, key) => {
  begin(true); const t = s.t, V = MZ.V, tN = W(M, 46, '无'), tC = W(M, 46, '色'), tW = W(M, 47, '我'), tP = W(M, 47, '波');
  vat(t, M.ref('line45'), (tt) => altarPose(M, tt), 'altar'); clampSkirt(t > RO_T1 - .15); pinStep(M, t);
  const [, cp, ct, fov] = altarCam(M, t); TP.cam(cp, ct, fov); altarLight(M, t);
  const returnK = M.smooth(tW, tW + 1.1, t);
  V.expose(.42 + .29 * returnK, [1, .92, .88]);
  V.rim([1, .56, .24], .57 * returnK, 4);
  TP.ash.visible = t > tW && t < tW + 3.5;
  TP.ash.material.uniforms.uP.value = t - tW;
  TP.ash.material.uniforms.uO.value.set(...PIN_REST);
  // 「无色」：远处先褪成白描（k 0→1）；「我怎能」抓回簪子后色彩与立体光影立刻追回，让身形线条立体利落
  const wash = M.ease.inOut2(M.smooth(tN - .1, tC + .35, t)) * (1 - M.ease.inOut2(M.smooth(tW + .15, tW + 1.85, t))), back = t > tW;
  const wave = M.smooth(tP - .2, tP + .5, t) * (1 - .6 * M.smooth(tP + 2.5, 141.5, t)), sep = 1;
  TP.uWindF.value = .9 * M.smooth(tP, tP + .4, t) * (1 - M.smooth(tP + 1.5, tP + 3.5, t));
  const ro = TP.set({ t, sunA: 180, sunE: 6, sunK: .28, focus: [1, 1, -4], shadowR: 9, day: .45, post: { dof: { d: Math.hypot(cp[0] - ct[0], cp[1] - ct[1], cp[2] - ct[2]), r: .45, k: .45 * (1 - M.smooth(134.5, 135.5, t)), far: 50 }, rays: .4 } });
  // 第二遍「无相无色」加码：白描之后墨线也被绢白一层层盖掉，只剩供桌上那支金莲簪一点金；抓回簪子后色彩迅速追回
  const veil = .72 * M.smooth(tN, tC + .3, t) * (1 - M.ease.inOut2(M.smooth(tW + .15, tW + 1.25, t)));
  MZ.X.render(ctx, TP.w, { ...ro, wash, washZ: back ? [14, 1.5] : [1.5, 14], overlay: (c) => { smoke(c, M, TP.w.cam, t, { sep, wave, alpha: .9, occ: herOcc(TP.w.cam), col: wash > .5 ? '150,140,130' : '212,200,182' });
    if (veil > .005) { const PR = MZ.prop, T = MZ.X.THREE, cam = TP.w.cam; c.save(); c.fillStyle = `rgba(236,229,212,${veil})`; c.fillRect(0, 0, M.W, M.H);
      if (PR.pin.visible) { const a = MZ.proj(cam, PR.pin.localToWorld(new T.Vector3(0, -.075, 0)).toArray()), h = MZ.proj(cam, PR.pin.localToWorld(new T.Vector3(0, .077, 0)).toArray());
        if (a.on && h.on) { const k = veil / .72; c.globalCompositeOperation = 'source-over'; c.strokeStyle = `rgba(214,160,60,${.95 * k})`; c.lineWidth = Math.max(3, .007 * h.k); c.lineCap = 'round'; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(h.x, h.y); c.stroke();
          const r = Math.max(22, .11 * h.k), g = c.createRadialGradient(h.x, h.y, 0, h.x, h.y, r); g.addColorStop(0, `rgba(255,200,90,${k})`); g.addColorStop(.35, `rgba(230,160,60,${.6 * k})`); g.addColorStop(1, 'rgba(230,160,60,0)'); c.fillStyle = g; c.fillRect(h.x - r, h.y - r, 2 * r, 2 * r); } }
      c.restore(); } } });
  MZ.finish(ctx);
};
MZ.S.altar = her((ctx, s, M) => renderAltar(ctx, s, M, 'altar'));
MZ.S.runOut = her((ctx, s, M) => renderAltar(ctx, s, M, 'runOut'));
})();
