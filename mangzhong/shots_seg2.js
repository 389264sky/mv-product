// shots_seg2.js —— 第 2 段（51.47–71.99）：她梦回前世。雨桥迟来、青伞擦肩 → 掌心刻莲、握拳按心（雨停在空中）→ 泪落成墨、墨莲
//   → 雾里佛光、腕上红线断成金粉 → 手指松开、褪成白描 → 攥紧抬头、波澜涌回颜色 → 迎风望月、镜头急退入夜
(() => {
const MZ = window.MZ; MZ.S = MZ.S || {}; MZ.setup = MZ.setup || [];
const Z = MZ.seg2 = {};
const D2R = Math.PI / 180, TAU = Math.PI * 2;
const LP = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const cl01 = (x) => x < 0 ? 0 : x > 1 ? 1 : x;
const sm = (a, b, x) => { const t = cl01((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const ism = (a, b, x) => { if (x <= a) return 0; if (x >= b) return (b - a) * .5 + (x - b); const u = (x - a) / (b - a); return (b - a) * (u ** 3 - u ** 4 / 2); };   // ∫ smoothstep，冻住的时间用
// 按时间关键帧的 Catmull-Rom：K = [[t, [..]], …]（中间不停顿）
const crAt = (K, t) => { const n = K.length; if (t <= K[0][0]) return K[0][1].slice(); if (t >= K[n - 1][0]) return K[n - 1][1].slice();
  let i = 0; while (t > K[i + 1][0]) i++; const p0 = K[Math.max(0, i - 1)], p1 = K[i], p2 = K[i + 1], p3 = K[Math.min(n - 1, i + 2)], dt = p2[0] - p1[0], u = (t - p1[0]) / dt, u2 = u * u, u3 = u2 * u;
  const tg = (a, b, c, k) => { const d0 = (b[1][k] - a[1][k]) / ((b[0] - a[0]) || 1), d1 = (c[1][k] - b[1][k]) / ((c[0] - b[0]) || 1); return d0 * d1 <= 0 ? 0 : 2 / (1 / d0 + 1 / d1); };   // 调和平均斜率：不冲过头
  return p1[1].map((v, k) => { const m1 = (i === 0 ? 0 : tg(p0, p1, p2, k)) * dt, m2 = (i + 2 >= n ? 0 : tg(p1, p2, p3, k)) * dt; return (2 * u3 - 3 * u2 + 1) * v + (u3 - 2 * u2 + u) * m1 + (-2 * u3 + 3 * u2) * p2[1][k] + (u3 - u2) * m2; }); };
// 相机关键帧（C7）用：注视点先换成沿视线 6 米处的点再插（近处的她、几十米外的点直接插，视线会被远的那个甩过去）
const dir6 = (a) => { const d = [a[3] - a[0], a[4] - a[1], a[5] - a[2]], l = Math.hypot(...d) || 1; return [a[0], a[1], a[2], a[0] + d[0] / l * 6, a[1] + d[1] / l * 6, a[2] + d[2] / l * 6, a[6]]; };
const camCr = (K, t) => crAt(K.map(([kt, a]) => [kt, dir6(a)]), t);
// 她的模型坐标 ↔ 世界（rotY = th；模型 +Z 前、+X 她的左边）
const m2w = (m, pos, th) => [pos[0] + m[0] * Math.cos(th) + m[2] * Math.sin(th), pos[1] + m[1], pos[2] - m[0] * Math.sin(th) + m[2] * Math.cos(th)];
const w2m = (p, pos, th) => { const dx = p[0] - pos[0], dz = p[2] - pos[2]; return [dx * Math.cos(th) - dz * Math.sin(th), p[1] - pos[1], dx * Math.sin(th) + dz * Math.cos(th)]; };
const v3a = (v) => [v.x, v.y, v.z];
// 机位：[pos, tgt, fov] 七个数一起插
const C7 = (p, q, f) => [...p, ...q, f], C7s = (c) => [c.slice(0, 3), c.slice(3, 6), c[6]];
const LC = (a, b, k) => { const [p, q] = MZ.X.lerpCam(a.slice(0, 3), a.slice(3, 6), b.slice(0, 3), b.slice(3, 6), k); return [...p, ...q, a[6] + (b[6] - a[6]) * k]; };   // 两个机位（C7）插值：视线按角度转

// ---------- 石桥台阶：踏面高度、踏步中点（和 world_river.js 的桥身同一套算法） ----------
let RIS = null;
const risers = () => RIS || (RIS = (() => { const a = []; let lv = 0; for (let x = -26; x <= 0; x += .01) { const l = Math.floor((MZ.river.bridgeTop(x) - 1.55) / .155 + 1e-6); if (l > lv) { a.push(x); lv = l; } } return a; })());
const stairY = (x) => 1.55 + Math.floor((MZ.river.bridgeTop(Math.min(x, -1e-3)) - 1.55) / .155 + 1e-6) * .155;
const treadC = (x) => { const a = risers(); for (let i = 0; i < a.length - 1; i++) if (x >= a[i] && x < a[i + 1]) return (a[i] + a[i + 1]) / 2; return x; };

// ---------- 她：腿 IK、风 ----------
const LEG = { a: .352, b: .403, hd: .039, ank: .105 };
const legIK = (hipH, fz, ay) => {   // 髋关节在 (0, hipH - hd)，脚踝目标 (前 fz, 高 ay)；够不着就踮脚。返回 [大腿, 小腿, 脚] 绕 x（度）
  const a = LEG.a, b = LEG.b, Lm = (a + b) * .985; let dy = hipH - LEG.hd - ay, toe = 0;
  if (Math.hypot(fz, dy) > Lm) { const ny = Math.sqrt(Math.max(0, Lm * Lm - fz * fz)); toe = Math.min(40, Math.asin(Math.min(1, (dy - ny) / .13)) / D2R); dy = ny; }
  const L = Math.max(.2, Math.hypot(fz, dy)), phi = Math.atan2(fz, dy), al = Math.acos(Math.max(-1, Math.min(1, (a * a + L * L - b * b) / (2 * a * L)))), kn = Math.PI - Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - L * L) / (2 * a * b))));
  return [-(phi + al) / D2R, kn / D2R, (phi + al - kn) / D2R + toe];
};
let SPR = null;
const springs = () => SPR || (SPR = MZ.V.spring0.map(o => { const n = o.j.bone.name; return { j: o.j, k: /Hair/.test(n) ? 1 : /CoatSkirt/.test(n) ? .5 : 0, g: o.gp, d: o.gd, s: o.st }; }));   // 用模型原值（vrm.js 载入时记下的），不受别的镜头改过的影响
// 风只吹头发和腰上的衬衫（裙摆不动）；k=0 恢复原样。dir 世界方向
const wind = (k = 0, dir = [0, 0, 0]) => { for (const o of springs()) { const st = o.j.settings, kk = o.k * k; st.gravityPower = o.g; st.gravityDir.copy(o.d); st.stiffness = o.s; if (kk <= 0) continue;
  st.gravityDir.set(o.d.x * (1 - kk) + dir[0] * kk, o.d.y * (1 - kk) + dir[1] * kk - .12 * kk, o.d.z * (1 - kk) + dir[2] * kk).normalize(); st.gravityPower = o.g + kk * 2.6; st.stiffness = o.s * (1 - .6 * kk); } };
const fingersMix = (VM, side, a, b, k) => { const A = VM.hand[a], B = VM.hand[b], ca = Array.isArray(A[0]) ? A[0] : [A[0], A[0], A[0], A[0]], cb = Array.isArray(B[0]) ? B[0] : [B[0], B[0], B[0], B[0]];
  return VM.fingers(side, ca.map((v, i) => v + (cb[i] - v) * (Array.isArray(k) ? k[i] : k)), A[1] + (B[1] - A[1]) * (Array.isArray(k) ? k[4] : k)); };
// 前臂绕自身轴拧，让手背朝 upW（世界方向）；k 混合
const twistTo = (VM, side, upW, k = 1) => { const T = MZ.X.THREE, h = MZ.prop.hand(VM, side), lo = VM.bones[side + 'LowerArm'], el = lo.getWorldPosition(new T.Vector3()), ax = h.p.clone().sub(el).normalize();
  const U = new T.Vector3(...upW), a = h.u.clone().addScaledVector(ax, -h.u.dot(ax)).normalize(), b = U.addScaledVector(ax, -U.dot(ax)).normalize(), ang = Math.atan2(ax.dot(new T.Vector3().crossVectors(a, b)), a.dot(b)) * k;
  const q = new T.Quaternion().setFromAxisAngle(ax, ang), wq = lo.getWorldQuaternion(new T.Quaternion()), pq = lo.parent.getWorldQuaternion(new T.Quaternion());
  lo.quaternion.copy(pq.invert().multiply(q.multiply(wq))); lo.updateMatrixWorld(true); };
// 头、颈转向某个世界点（模型坐标里算偏航、俯仰，分给颈和头）
const headTo = (look, pos, th, k = 1, base = [0, 0]) => { const m = w2m(look, pos, th), yaw = Math.max(-70, Math.min(70, Math.atan2(m[0], m[2]) / D2R)), pit = Math.max(-35, Math.min(40, -Math.atan2(m[1] - 1.42, Math.hypot(m[0], m[2])) / D2R));
  return { neck: [base[0] + (pit * .4 - base[0]) * k, yaw * .4 * k, 0], head: [base[1] + (pit * .6 - base[1]) * k, yaw * .55 * k, 0] }; };

// ---------- 零件 ----------
MZ.setup.push(async (M) => {
  const X = MZ.X, T = X.THREE, R = MZ.river, sc = R.w.sc;
  const { mergeGeometries } = await import('three/addons/utils/BufferGeometryUtils.js');
  Z.objs = [];
  const add = (o) => { o.visible = false; sc.add(o); Z.objs.push(o); return o; };
  // 油纸伞：伞顶在原点、伞柄沿 -Y；24 根伞骨，油纸在骨间微微下垂，伞边一圈深色、两道泥金线；从下面看油纸透光、看得见伞骨的影子
  const RC = .52, HC = .15, NB = 24, prof = (r) => -HC * Math.pow(r / RC, 1.55);
  const canopyG = (() => { const NA = NB * 6, NR = 22, P = [], UV = [], I = [];
    for (let j = 0; j <= NR; j++) for (let i = 0; i <= NA; i++) { const a = i / NA * TAU, s = Math.sin(Math.PI * (i % 6) / 6), u = j / NR, r = u * RC * (1 - .035 * s * u * u);
      P.push(Math.cos(a) * r, prof(r) - .012 * s * Math.pow(u, 1.2), Math.sin(a) * r); UV.push(i / NA, u); }
    for (let j = 0; j < NR; j++) for (let i = 0; i < NA; i++) { const a = j * (NA + 1) + i, b = a + NA + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals(); return g; })();
  const frameG = (() => { const gs = []; for (let k = 0; k < NB; k++) { const a = k / NB * TAU, c = Math.cos(a), s = Math.sin(a), pts = [];
      for (let i = 0; i <= 8; i++) { const r = .012 + (RC - .014) * i / 8; pts.push(new T.Vector3(c * r, prof(r) - .0062, s * r)); }
      gs.push(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 10, .0022, 5, false));
      gs.push(new T.TubeGeometry(new T.LineCurve3(new T.Vector3(c * .013, -.235, s * .013), new T.Vector3(c * .25, prof(.25) - .008, s * .25)), 1, .0015, 5, false)); }
    const sh = new T.CylinderGeometry(.0062, .0062, .86, 10); sh.translate(0, -.39, 0);
    const ru = new T.CylinderGeometry(.013, .011, .05, 14); ru.translate(0, -.235, 0);
    const tp = new T.CylinderGeometry(.007, .015, .03, 14); tp.translate(0, .006, 0);
    return mergeGeometries([...gs, sh, ru, tp]); })();
  const handleG = new T.CylinderGeometry(.0125, .0125, .17, 14); handleG.translate(0, -.735, 0);
  Z.uTr = { value: 1 };
  const paperM = (hex) => X.mat({ c: hex, rough: .38, side: T.DoubleSide, key: 'z2umb', rim: .5, u: { uTr: Z.uTr }, decl: 'uniform float uTr;',
    color: `float zAng = vUvX.x * ${NB}.0, zFr = min(fract(zAng), 1. - fract(zAng)), zR = vUvX.y;
      float zRib = 1. - smoothstep(.0015, .0045, zFr * 6.2831853 / ${NB}.0 * zR * ${RC});
      float zFib = vn(vUvX * vec2(900., 140.)) * .5 + vn(vUvX * vec2(260., 34.) + 4.) * .5;
      dc *= .84 + .24 * zFib;
      dc = mix(dc, dc * .5, smoothstep(.905, .915, zR) * (1. - smoothstep(.962, .972, zR)));
      dc = mix(dc, vec3(.55, .36, .10), (smoothstep(.866, .872, zR) - smoothstep(.880, .886, zR)) * .85);
      dc = mix(dc, dc * .45, 1. - smoothstep(.155, .165, zR));
      dc = mix(dc, vec3(.55, .36, .10), (smoothstep(.20, .205, zR) - smoothstep(.212, .217, zR)) * .75);
      dc *= 1. - .4 * zRib * (gl_FrontFacing ? .25 : 1.);`,
    emis: 'em = diffuseColor.rgb * (uHor * .5 + uZen * .3 + uAmb * .6) * uTr * (gl_FrontFacing ? .15 : .9);' });
  const bamM = X.mat({ c: 0x8c6a3c, rough: .55, key: 'z2bam' }), hdlM = X.mat({ c: 0x3b2417, rough: .7, key: 'z2hdl', color: 'dc *= .7 + .3 * step(.5, fract(vOP.y * 150.));' });
  const makeUmb = (hex) => { const g = new T.Group(); g.add(new T.Mesh(canopyG, paperM(hex)), new T.Mesh(frameG, bamM), new T.Mesh(handleG, hdlM)); g.children.forEach(m => { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; }); return add(g); };
  Z.red = makeUmb(0xb8322a); Z.green = makeUmb(0x3f7a66);
  Z.Y = new T.Vector3(0, 1, 0);
  Z.umbGrip = (U, grip, dir, roll = 0) => { const d = new T.Vector3(...dir).normalize(); U.quaternion.setFromUnitVectors(Z.Y, d); if (roll) U.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(d, roll)); U.position.copy(grip).addScaledVector(d, .72); U.visible = true; U.updateMatrixWorld(true); };

  // 雨：实例化的细雨丝（朝相机的条带），以相机为中心的循环盒子，盒边、贴脸处渐隐；uFall = 已经落下的路程（停雨时不再增加，雨丝缩成悬在空中的水珠）
  const NRn = 16000, qg = new T.InstancedBufferGeometry();
  qg.setAttribute('position', new T.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); qg.setIndex([0, 1, 2, 0, 2, 3]);
  const sd = new Float32Array(NRn * 4); for (let i = 0; i < NRn; i++) for (let k = 0; k < 4; k++) sd[i * 4 + k] = M.hash(i, 211 + k);
  qg.setAttribute('aS', new T.InstancedBufferAttribute(sd, 4)); qg.instanceCount = NRn;
  Z.rainU = { uFall: { value: 0 }, uLen: { value: .4 }, uW: { value: .004 }, uK: { value: 1 }, uBox: { value: new T.Vector3(24, 16, 24) }, uDir: { value: new T.Vector3(.1, -1, .05) }, uCol: { value: new T.Vector3(.6, .66, .68) } };
  Z.rain = add(new T.Mesh(qg, new T.ShaderMaterial({ uniforms: Z.rainU, side: T.DoubleSide, transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    vertexShader: `attribute vec4 aS; uniform float uFall, uLen, uW, uK; uniform vec3 uBox, uDir; varying float vA; varying vec2 vQ;
      void main(){ vec3 dir = normalize(uDir); vec3 p = (aS.xyz - .5) * uBox + dir * uFall * (.82 + .36 * aS.w);
        vec3 rel = mod(p - cameraPosition + uBox * .5, uBox) - uBox * .5; vec3 wp = cameraPosition + rel; float d = length(rel);
        vec3 sd = normalize(cross(dir, normalize(rel))); float still = 1.-smoothstep(.006,.13,uLen);
        float w = max(uW, d * .00086)*(1.+still*(.8+2.4*aS.w));
        float len = max(uLen * (.8 + .4 * aS.w), w * 1.18);
        vQ = position.xy; vec3 q = wp + sd * position.x * w + dir * (position.y - .5) * len;
        vec3 rb = abs(rel) / (uBox * .5); vA = (1. - smoothstep(.55, 1., max(rb.x, max(rb.y, rb.z)))) * smoothstep(.1, .45, d) * uK * min(1., uW / w * 2.) * (.45 + .55 * aS.w);
        gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.); }`,
    fragmentShader: `uniform vec3 uCol; uniform float uLen; varying float vA; varying vec2 vQ;
      void main(){
        vec2 q = vQ-vec2(0.,.5);
        float streak = (1.-abs(q.x)*2.)*(1.-smoothstep(.06,.5,abs(q.y)));
        float still = 1.-smoothstep(.006,.13,uLen);
        float rim = smoothstep(.18,.4,length(q))*(1.-smoothstep(.38,.5,length(q)));
        float gleam = exp(-95.*dot(q+vec2(.14,.18),q+vec2(.14,.18)));
        vec3 drop = vec3(.42,.68,.91)*(.25*rim)+vec3(1.,.76,.4)*gleam*2.;
        gl_FragColor = vec4(mix(uCol*streak*.52,drop,still),vA);
      }` })));
  Z.rain.frustumCulled = false; Z.rain.renderOrder = 8;

  // 腕上红线：细圆环 + 线结 + 两截线头；断的时候从结的对面往两边一段段化掉（uCut），断口发金
  Z.thU = { uCut: { value: 0 }, uGlow: { value: 0 }, uLit: { value: new T.Vector3(1, 1, 1) } };
  const thFs = (cut) => `uniform float uCut, uGlow; uniform vec3 uLit; varying vec2 vUv; varying vec3 vN;
    void main(){ float a = abs(vUv.x - .5) * 2.; ${cut ? 'if (a < uCut) discard;' : ''} float l = .45 + .55 * (vN.y * .5 + .5); float e = ${cut ? 'smoothstep(uCut + .12, uCut, a) * step(.001, uCut)' : '0.'};
      gl_FragColor = vec4(vec3(.46, .025, .02) * uLit * l + vec3(1.3, .5, .14) * (uGlow * .5 + e * 2.5), 1.); }`;
  const thVs = 'varying vec2 vUv; varying vec3 vN; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }';
  const thM = new T.ShaderMaterial({ uniforms: Z.thU, vertexShader: thVs, fragmentShader: thFs(true) }), knM = new T.ShaderMaterial({ uniforms: Z.thU, vertexShader: thVs, fragmentShader: thFs(false) });
  const th = Z.thread = add(new T.Group()); Z.ring = new T.Mesh(new T.TorusGeometry(.026, .0011, 6, 96), thM); th.add(Z.ring);
  const kn = Z.knot = new T.Group(); th.add(kn); const kb = new T.Mesh(new T.SphereGeometry(.0027, 10, 8), knM); kb.position.set(0, .026, 0); kn.add(kb);
  for (const s of [-1, 1]) { const e = new T.Mesh(new T.CylinderGeometry(.0009, .0006, .018, 5), knM); e.position.set(s * .003, .03, -.008); e.rotation.set(-1.1, 0, s * .35); kn.add(e); }

  // 泪：上细下圆的水滴形 3D 水珠（透光折射 + 高光），落下时渐变成浓墨
  const tearPts = [[0, -1.0], [.36, -.94], [.72, -.74], [.96, -.42], [1.0, -.08], [.86, .28], [.58, .66], [.32, 1.05], [.13, 1.42], [0, 1.72]].map(([r, y]) => new T.Vector2(r, y));
  const tearG = new T.LatheGeometry(tearPts, 32); tearG.computeVertexNormals();
  Z.tearU = { uInk: { value: 0 } };
  Z.tearM = X.smat({ transparent: true, depthWrite: false, u: Z.tearU,
    vs: 'varying vec3 vN, vWP; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vWP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fs: `varying vec3 vN, vWP; uniform float uInk;
      void main(){ vec3 N = normalize(vN), V = normalize(cameraPosition - vWP);
        float ndv = max(dot(N, V), 0.), fr = pow(1. - ndv, 2.2);
        vec3 L = normalize(V * .75 + vec3(0., .75, 0.) - cross(vec3(0., 1., 0.), V) * .45), H = normalize(V + L);
        float sp = pow(max(dot(N, H), 0.), 90.) + .35 * pow(max(dot(N, H), 0.), 20.);
        float rimBot = smoothstep(-.2, -.85, N.y) * (.45 + .55 * fr);
        vec3 clearC = mix(vec3(.92, .96, .99), vec3(.42, .34, .32), rimBot * .7) + vec3(1., .99, .96) * (sp * 1.4 + fr * .45);
        float clearA = clamp(.14 + fr * .55 + rimBot * .32 + sp * .9, 0., .96);
        vec3 inkC = mix(vec3(.012, .014, .018), vec3(.14, .16, .18), fr * .5) + vec3(.85, .88, .92) * sp * .75;
        gl_FragColor = vec4(mix(clearC, inkC, uInk), mix(clearA, .96, uInk)); }` });
  Z.tear = add(new T.Mesh(tearG, Z.tearM));
  Z.tear.renderOrder = 7;
  Z.faces = []; MZ.V.vrm.scene.traverse(o => { if (o.isMesh && /^Face/.test(o.name)) Z.faces.push(o); });
  Z.ray = new T.Raycaster();

  // 墨莲：贴在水面上的一块着色器面片（透明混合）。墨先带着卷须晕开，再慢慢收成八瓣 + 八瓣的莲，瓣边积墨、瓣心淡、莲蓬最浓
  Z.inkU = { uAge: { value: 0 }, uK: { value: 1 }, uSh: { value: 0 }, uHal: { value: 0 } };
  Z.ink = add(new T.Mesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new T.ShaderMaterial({ uniforms: Z.inkU, transparent: true, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: X.GLSL + `uniform float uAge, uK, uSh, uHal; varying vec2 vUv;
      float pet(float th, float n, float off){ float a = fract(th / 6.2831853 * n + off) - .5; return pow(max(0., 1. - abs(a) * 2.), .7); }
      void main(){ vec2 p = (vUv - .5) * 1.4; float age = uAge, g = 1. - exp(-age * .8);
        vec2 w = vec2(fbm(p * 5. + vec2(age * .11, 1.3)), fbm(p * 5. + vec2(4.2, -age * .09))) - .5;
        vec2 q = p + w * (.11 - .07 * smoothstep(.5, 2.5, age));
        float r = length(q), th = atan(q.y, q.x);
        float Rc = (.03 + .30 * g) * (.55 + .8 * fbm(vec2(th * 1.3 + 2., age * .3)));
        float cloud = smoothstep(Rc, Rc * .15, r) * (.3 + .7 * fbm(q * 13. + age * .25));
        float ten = smoothstep(.56, .74, fbm(vec2(th * 5., r * 8. - age * .7))) * smoothstep(Rc * 1.7, Rc * .4, r) * .55;
        float Ro = .31 * g, Ri = .20 * g, Rp = .06 * g;
        float rO = Ro * (.40 + .60 * pet(th, 8., 0.)), rI = Ri * (.45 + .55 * pet(th, 8., .5));
        float inO = smoothstep(rO + .007, rO - .004, r), inI = smoothstep(rI + .006, rI - .004, r);
        float eO = inO * smoothstep(rO * .6, rO * .97, r), eI = inI * smoothstep(rI * .55, rI * .97, r);
        float dO = abs(fract(th / 6.2831853 * 8.) - .5) * 6.2831853 / 8. * r, dI = abs(fract(th / 6.2831853 * 8. + .5) - .5) * 6.2831853 / 8. * r;
        float vein = (1. - smoothstep(.0, .005, dO)) * inO * (1. - inI) * smoothstep(rO * .9, rO * .5, r) + (1. - smoothstep(.0, .004, dI)) * inI * smoothstep(Rp, Rp * 2.5, r) * smoothstep(rI, rI * .6, r);
        float pod = smoothstep(Rp + .006, Rp - .006, r), seeds = pod * smoothstep(.55, .75, vn(q * 160.));
        float lotus = inO * .16 + inI * .14 + eO * .5 + eI * .42 + vein * .3 + pod * .45 + seeds * .3;
        float k = smoothstep(.5, 2.6, age);
        float d = mix(cloud + ten, lotus * (.7 + .55 * fbm(q * 20. + 3.)) + (cloud + ten) * .18, k);
        d *= 1. - smoothstep(.6, .69, length(p));
        float a = clamp(d * (1. + uSh), 0., 1.) * uK;
        float hal = pow(1. - smoothstep(.05, .68, length(p)), 1.6) * .42 * uHal;   // 清水：落点周围一片映着天光的浅水，墨才看得出来（盲审说一片暗里一个黑点）
        vec3 inkC = mix(vec3(.05, .055, .065), vec3(.008, .009, .013), smoothstep(.15, .7, d)), col = mix(vec3(.5, .57, .58), inkC, clamp(a / max(uK, .001), 0., 1.));
        // 墨在水中扩散，沿外瓣先后浮出金线，接到下一镜的佛光。
        float edge = min(abs(r-rO),abs(r-rI));
        float aa = max(.0016,fwidth(edge));
        float line = 1.-smoothstep(.001, .001+aa*1.25,edge);
        float flow = smoothstep(.15,.76,k)*smoothstep(.12,.64,fbm(q*18.-age*.27));
        float gold = (line*.95+.32*vein)*flow;
        col = mix(col,vec3(1.6,.89,.29),gold);
        gl_FragColor = vec4(col, max(max(a, hal),gold)); }` })));
  Z.ink.renderOrder = 6;

  // 佛像：逆光剪影画在画布上（R = 形、G = 衣纹莲瓣的细线、B = 模糊的形，算勾边和外辉光），贴在雾里远处一块面片上；后面一块面片画头光、身光同心圆环
  const S = 1024, mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
  const A = mk(), Lc = mk(), Bc = mk(); Z.drawBuddha(A.getContext('2d'), Lc.getContext('2d'));
  { const g = Bc.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, S, S); g.filter = 'blur(16px)'; g.drawImage(A, 0, 0); }
  const da = A.getContext('2d').getImageData(0, 0, S, S).data, dl = Lc.getContext('2d').getImageData(0, 0, S, S).data, db = Bc.getContext('2d').getImageData(0, 0, S, S).data, out = new Uint8Array(S * S * 4);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4, o = ((S - 1 - y) * S + x) * 4; out[o] = da[i]; out[o + 1] = dl[i]; out[o + 2] = db[i]; out[o + 3] = 255; }
  const btex = new T.DataTexture(out, S, S, T.RGBAFormat); btex.generateMipmaps = true; btex.minFilter = T.LinearMipmapLinearFilter; btex.magFilter = T.LinearFilter; btex.needsUpdate = true;
  Z.budU = { tB: { value: btex }, uRim: { value: 0 }, uLit: { value: 0 }, uFogK: { value: .55 } };
  Z.bud = add(new T.Mesh(new T.PlaneGeometry(160, 160), X.smat({ u: Z.budU, fs: `varying vec2 vUv; varying vec3 vWP; uniform sampler2D tB; uniform float uRim, uLit, uFogK;
    void main(){ vec4 b = texture2D(tB, vUv); if (b.r < .5) discard;
      float rim = pow(clamp((1. - b.b) * 2.4, 0., 1.), 1.5);
      vec3 base = vec3(.010, .012, .018) + uAmb * .03; vec3 c = mix(base, aerial(base, vWP), uFogK);
      c += vec3(1.7, 1.08, .42) * (rim * uRim + b.g * uLit * .22);
      gl_FragColor = vec4(c, 1.); }` })));
  Z.haloU = { tB: { value: btex }, uR: { value: [0, 0, 0, 0, 0, 0, 0] }, uGlow: { value: 0 } };
  Z.halo = add(new T.Mesh(new T.PlaneGeometry(160, 160), X.smat({ add: true, transparent: true, depthWrite: false, u: Z.haloU, fs: `varying vec2 vUv; varying vec3 vWP; uniform sampler2D tB; uniform float uR[7]; uniform float uGlow;
    float rg(float r, float r0, float w){ float x = (r - r0) / w; return exp(-x * x); }
    void main(){ vec4 b = texture2D(tB, vUv); float rh = length(vUv - vec2(.5, ${(20 + .83 * 990) / 1024})), rb = length((vUv - vec2(.5, ${(20 + .5 * 990) / 1024})) * vec2(1., .96));
      float c = uR[0] * rg(rh, .137, .009) + uR[1] * rg(rh, .160, .007) + uR[2] * rg(rh, .181, .006)
              + uR[3] * rg(rb, .405, .010) + uR[4] * rg(rb, .445, .008) + uR[5] * rg(rb, .482, .007);
      c += (uR[0] * .5 + uR[1] * .3) * smoothstep(.19, .02, rh) + uR[6] * .32 * smoothstep(.50, .25, rb);
      c += uR[5] * .25 * smoothstep(.62, .48, rb) * smoothstep(.40, .5, rb) * (.6 + .4 * sin(atan(vUv.y - .5, vUv.x - .5) * 46.));
      c += b.b * (1. - b.r) * uGlow * 1.6;
      gl_FragColor = vec4(vec3(1.25, .80, .32) * c * 3.2, 1.); }` })));
  Z.bud.renderOrder = 1; Z.halo.renderOrder = 0;

  // 浪：河面上自己的一层网格（只在河里，离岸渐隐）。从她脚下一圈圈推出去，浪脊一道道马远水纹细线、浪头蛤粉白沫
  Z.wavU = { uA: { value: 0 }, uRf: { value: 0 }, uTw: { value: 0 }, uO: { value: new T.Vector2(-12.7, -4.0) }, uK: { value: 1 } };
  const WH = `uniform float uA, uRf, uTw; uniform vec2 uO;
    float wH(vec2 p, out float ph, out float msk){ vec2 d = p - uO; float r = length(d);
      msk = smoothstep(uRf, uRf - 6., r) * (1. - smoothstep(12.6, 14.8, abs(p.x)));
      vec2 w = vec2(vn(p * .07 + 3.), vn(p * .07 + 9.)) - .5;
      ph = (r + w.x * 9. + w.y * 3.) * 3.1 - uTw * 5.0;
      float c1 = pow(.5 + .5 * sin(ph), 3.);
      float c2 = pow(.5 + .5 * sin(dot(p, vec2(1.5, -1.9)) + w.y * 9. - uTw * 3.1), 3.);
      float h = c1 * .7 + c2 * .3;
      return h * uA * msk * (.08 + .92 * smoothstep(.8, 9., r)); }`;
  const wg = new T.PlaneGeometry(31, 120, 160, 620).rotateX(-Math.PI / 2); wg.translate(0, 0, -18);
  Z.wave = add(new T.Mesh(wg, X.smat({ transparent: true, u: Z.wavU,
    vs: `${WH} varying vec3 vWP; varying vec3 vN; varying float vH, vPh, vM;
      void main(){ vec4 w0 = modelMatrix * vec4(position, 1.); float ph, m, a, b; float h = wH(w0.xz, ph, m); float e = .12;
        float hx = wH(w0.xz + vec2(e, 0.), a, b), hz = wH(w0.xz + vec2(0., e), a, b);
        vN = normalize(vec3(h - hx, e, h - hz)); vH = h; vPh = ph; vM = m; w0.y += h + .012; vWP = w0.xyz; gl_Position = projectionMatrix * viewMatrix * w0; }`,
    fs: `varying vec3 vWP, vN; varying float vH, vPh, vM; uniform float uA, uK;
      void main(){ if (vM < .002) discard; vec3 N = normalize(vN), V = normalize(cameraPosition - vWP);
        float fr = .03 + .97 * pow(1. - max(dot(N, V), 0.), 5.); vec3 sky = skyBase(reflect(-V, N)); float dif = max(dot(N, uSunDir), 0.);
        float hn = clamp(vH / max(uA, .01), -1., 1.2);
        vec3 lit = uAmb * 1.9 + uSunCol * (.18 + .42 * dif);
        vec3 c = mix(mix(vec3(.01, .025, .04), vec3(.04, .10, .14), smoothstep(-.6, 1.0, hn)) * lit, sky, fr * .22);
        float lp = vPh / 6.2831853 * 2.5; float fw = fwidth(lp); float dl = abs(fract(lp + .5) - .5);
        float ln = (1. - smoothstep(fw * .5, fw * 1.5 + .04, dl)) * (1. - smoothstep(.3, .8, fw)) * smoothstep(.28, .66, vn(vWP.xz * vec2(1.1, .65) + floor(lp) * 3.1));
        vec3 shell = vec3(.78, .84, .90) * (uAmb * .95 + uSunCol * .28);
        c = mix(c, mix(vec3(.008, .02, .04), shell * .75, smoothstep(.35, .9, hn)), ln * .38 * vM);
        float lace = smoothstep(.34, .76, fbm(vWP.xz * 3.6 + vPh * .25));
        float cl = smoothstep(.90, .99, sin(vPh) + (lace - .5) * .35) * smoothstep(.15, .55, hn) * lace * (1. - smoothstep(.25, .6, fwidth(vPh)));
        float foam = smoothstep(.66, 1.05, hn + (fbm(vWP.xz * 3.0 + vPh * .25) - .5) * .75) * lace;
        c = mix(c, shell, max(foam * .55, cl * .48));
        gl_FragColor = vec4(aerial(c, vWP), smoothstep(0., .3, vM) * uK); }` })));
  Z.wave.frustumCulled = false; Z.wave.renderOrder = 3;

  // 握拳时指缝里的金光
  Z.pl = new T.PointLight(0xffb45a, 0, .7, 2); sc.add(Z.pl);
});

// 佛像剪影（画布坐标：y 0..1 = 莲座底到髻珠顶，x 以中线为 0，单位同 y）
Z.drawBuddha = (g, gl) => {
  const S = 990, P = (x, y) => [512 + x * S, 1004 - y * S];
  const spl = (pts, n = 6) => { const o = []; for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      for (let k = 0; k < n; k++) { const u = k / n, u2 = u * u, u3 = u2 * u; o.push([0, 1].map(j => .5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * u + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * u2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * u3))); } }
    o.push(pts[pts.length - 1]); return o; };
  const fillSym = (c, half) => { const pts = spl(half), all = [...pts, ...pts.slice().reverse().map(([x, y]) => [-x, y])]; c.beginPath(); all.forEach((p, i) => { const [a, b] = P(...p); i ? c.lineTo(a, b) : c.moveTo(a, b); }); c.closePath(); c.fill(); };
  const ell = (c, x, y, rx, ry) => { const [a, b] = P(x, y); c.beginPath(); c.ellipse(a, b, rx * S, ry * S, 0, 0, TAU); c.fill(); };
  const line = (pts, w = 2.6) => { gl.lineWidth = w; gl.beginPath(); spl(pts, 8).forEach((p, i) => { const [a, b] = P(...p); i ? gl.lineTo(a, b) : gl.moveTo(a, b); }); gl.stroke(); };
  const mir = (pts, w) => { line(pts, w); line(pts.map(([x, y]) => [-x, y]), w); };
  g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024); gl.fillStyle = '#000'; gl.fillRect(0, 0, 1024, 1024); g.fillStyle = '#fff'; gl.strokeStyle = '#fff'; gl.lineCap = 'round';
  // 莲座：底座、覆莲（下）、束腰、仰莲（上，瓣尖朝上）
  fillSym(g, [[0, 0], [.38, 0], [.395, .012], [.385, .028], [.41, .042], [.455, .065], [.452, .08], [.41, .092], [.355, .098], [.37, .108], [.45, .128], [.505, .152], [.52, .168], [0, .168]]);
  for (let k = -5; k <= 5; k++) { const a = k / 5.6 * 1.32, x = Math.sin(a) * .5, w = .062 * (.55 + .45 * Math.cos(a)), y0 = .118 + .02 * Math.cos(a);   // 仰莲瓣
    const half = [[0, 0], [w, .015], [w * .8, .045], [w * .3, .068], [0, .078]].map(([u, v]) => [x + u, y0 + v]), lh = half.map(([u, v]) => [2 * x - u, v]);
    g.beginPath(); [...spl(half), ...spl(lh).reverse()].forEach((p, i) => { const [a2, b2] = P(...p); i ? g.lineTo(a2, b2) : g.moveTo(a2, b2); }); g.fill();
    line([[x - w * .9, y0 + .012], [x - w * .6, y0 + .05], [x, y0 + .078], [x + w * .6, y0 + .05], [x + w * .9, y0 + .012]], 2.2); line([[x, y0 + .01], [x, y0 + .06]], 1.6); }
  for (let k = -5; k <= 5; k++) { const a = (k + .5) / 5.6 * 1.32, x = Math.sin(a) * .42; line([[x - .035, .078], [x - .02, .05], [x, .042], [x + .02, .05], [x + .035, .078]], 2); }   // 覆莲瓣线
  line([[-.36, .1], [0, .094], [.36, .1]], 2); line([[-.38, .03], [0, .026], [.38, .03]], 2);
  // 盘腿（双膝）
  { const [a, b] = P(-.45, .305); g.beginPath(); g.roundRect(a, b, .9 * S, .15 * S, .07 * S); g.fill(); }
  // 身、臂（禅定印：双手叠在腹前），溜肩
  fillSym(g, [[0, .27], [.31, .275], [.358, .3], [.377, .345], [.37, .40], [.355, .47], [.342, .54], [.326, .588], [.29, .622], [.22, .65], [.15, .67], [.088, .69], [.07, .705], [.066, .745], [0, .745]]);
  g.globalCompositeOperation = 'destination-out';
  for (const s of [-1, 1]) { g.beginPath(); [[.268, .36], [.284, .40], [.28, .455], [.262, .405]].forEach(([x, y], i) => { const [a, b] = P(s * x, y); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.closePath(); g.fill(); }   // 臂和腰之间透光的小窗
  g.globalCompositeOperation = 'source-over';
  // 施无畏印：右前臂竖起、掌心向前、五指朝上（禅定印叠在腹前，剪影里看不出来）
  g.beginPath(); [[.30, .615], [.355, .60], [.43, .49], [.445, .435], [.405, .415], [.37, .44], [.32, .52]].forEach(([x, y], i) => { const [a, b] = P(x, y); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.closePath(); g.fill();
  g.beginPath(); [[.405, .415], [.448, .43], [.452, .6], [.41, .605]].forEach(([x, y], i) => { const [a, b] = P(x, y); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.closePath(); g.fill();
  { const [a, b] = P(.398, .69); g.beginPath(); g.roundRect(a, b, .062 * S, .095 * S, .018 * S); g.fill(); }
  for (const [x, h] of [[.404, .052], [.417, .062], [.43, .06], [.443, .05]]) { const [a, b] = P(x - .0055, .69 + h); g.beginPath(); g.roundRect(a, b, .011 * S, h * S, .0055 * S); g.fill(); }
  ell(g, .393, .655, .009, .02);   // 拇指
  // 头：下颌、头形、螺发、肉髻、髻珠
  fillSym(g, [[0, .705], [.04, .712], [.068, .728], [.086, .752], [.094, .785], [.097, .82], [.094, .86], [0, .86]]);
  ell(g, 0, .832, .095, .086);
  for (let d = -12; d <= 192; d += 7.5) { const a = d * D2R; ell(g, Math.cos(a) * .093, .834 + Math.sin(a) * .084, .0115, .0115); }
  ell(g, 0, .93, .058, .05); for (let d = 8; d <= 172; d += 13) { const a = d * D2R; ell(g, Math.cos(a) * .054, .932 + Math.sin(a) * .047, .0105, .0105); }
  ell(g, 0, .984, .013, .012);
  // 耳：长耳垂垂到下颌，垂上一个拉长的孔
  for (const s of [-1, 1]) { g.beginPath(); spl([[.092, .852], [.112, .853], [.124, .836], [.125, .80], [.121, .77], [.118, .745], [.11, .728], [.1, .727], [.094, .745], [.093, .78], [.092, .852]]).forEach(([x, y], i) => { const [a, b] = P(s * x, y); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.fill();
    g.globalCompositeOperation = 'destination-out'; ell(g, s * .111, .748, .0035, .009); g.globalCompositeOperation = 'source-over'; }
  ell(g, 0, .72, .066, .03);   // 颈
  // 内部细线（逆光下只隐约看见）：三道颈纹、通肩袈裟的 U 形衣纹、臂上斜纹、手印、腿上衣纹、发际
  for (const y of [.712, .724]) line([[-.055, y], [0, y - .006], [.055, y]], 1.8);
  for (let i = 0; i < 6; i++) { const y = .64 - i * .045, w = .2 - i * .012; line([[-w, y + .02], [-w * .55, y - .03], [0, y - .045 - i * .004], [w * .55, y - .03], [w, y + .02]], 2.2); }
  for (let i = 0; i < 4; i++) mir([[.24 + i * .02, .6 - i * .02], [.3 + i * .01, .5 - i * .03], [.33, .38 - i * .01]], 2);
  line([[-.14, .32], [-.07, .345], [0, .35], [.07, .345], [.14, .32], [.07, .30], [0, .298], [-.07, .30], [-.14, .32]], 2.4); line([[-.03, .35], [0, .362], [.03, .35]], 1.8);
  for (let i = 0; i < 4; i++) mir([[.43 - i * .02, .27 - i * .025], [.3, .25 - i * .03], [.15, .245 - i * .03], [.02, .24 - i * .03]], 2);
  line([[-.088, .8], [-.06, .836], [0, .845], [.06, .836], [.088, .8]], 1.8);
};

// ---------- 每镜共用 ----------
const begin = (t) => { const R = MZ.river, VM = MZ.V, PR = MZ.prop;
  for (const o of Z.objs) o.visible = false; Z.pl.intensity = 0; Z.thU.uCut.value = 0; Z.thU.uGlow.value = 0;
  if (VM.root.parent !== R.w.sc) R.w.sc.add(VM.root); VM.root.visible = true; PR.into(R.w.sc);
  PR.brazier.visible = false; PR.letter.visible = false; PR.pin.visible = false; if (PR.mark) PR.mark.visible = false; PR.goldM.emissiveIntensity = 0; if (!Z.env0) { Z.env0 = PR.goldM.envMap; Z.envN = MZ.X.env('qing'); } PR.goldM.envMap = Z.envN; PR.goldM.envMapIntensity = .9;
  R.hero.place({ x: 0, y: -80, z: 0, k: 0, s: .2 }, t); wind(0); };
const RO = (ro, o = {}) => ({ ...ro, ripple: 0, ...o, mirror: { ...ro.mirror, hide: [...ro.mirror.hide, ...[Z.rain, Z.wave, Z.ink].filter(x => x.visible)] } });
const rainSet = (fall, o = {}) => { const u = Z.rainU; Z.rain.visible = (o.k ?? 1) > .001; u.uFall.value = fall; u.uLen.value = o.len ?? .42; u.uW.value = o.w ?? .0035; u.uK.value = o.k ?? .5; u.uBox.value.set(...(o.box || [22, 14, 22])); u.uDir.value.set(...(o.dir || [.1, -1, .05])); u.uCol.value.set(...(o.col || [.55, .62, .64])); };
// 渲完把原始骨骼停回最后一步的姿势：vrm.js 推弹簧骨时读的是上一次 humanoid.update 留下的骨骼矩阵，
// 不停回去的话，下一帧接着推和从头推差一步，结果就跟出图顺序有关
const settle = (pose, t0) => { const V = MZ.V, s = V.sim; if (!s) return; const tt = Math.abs(s.t - t0) < 1e-9 ? t0 - 1 + 59 / 60 : s.t; V.apply(pose(tt)); V.vrm.humanoid.update(); };
// 试算临近镜头也会打开雨丝和伞，结束即清场，防止拖动时间轴后带入别的河湾镜头。
const end = () => { for (const o of Z.objs) o.visible = false; Z.pl.intensity = 0; wind(0); MZ.prop.goldM.envMapIntensity = 1.2; if (Z.env0) MZ.prop.goldM.envMap = Z.env0; };
// 两个 mood 插值（world_river.js 的 mixO 遇到目标值是 0 或 null 会不插值，这里自己插）
const mixMood = (a, b, k) => { const MO = MZ.river.MOODS; a = typeof a === 'string' ? MO[a] : a; b = typeof b === 'string' ? MO[b] : b; if (k <= 0) return a; if (k >= 1) return b;
  const ob = (v) => v && typeof v === 'object' && !Array.isArray(v), mx = (x, y) => { if (x == null && y == null) return x; if (x == null) x = ob(y) ? { ...y, den: 0 } : y; if (y == null) y = ob(x) ? { ...x, den: 0 } : x;
    if (typeof x === 'number' && typeof y === 'number') return x + (y - x) * k; if (Array.isArray(x)) return x.map((v, i) => v + (y[i] - v) * k);
    if (ob(x)) { const o = {}; for (const n of new Set([...Object.keys(x), ...Object.keys(y)])) o[n] = mx(x[n], y[n]); return o; } return k < .5 ? x : y; };
  return mx(a, b); };
// 雾：梦里的江南雾（雨停以后）
const FOG = { pal: { zen: [.15, .19, .21], hor: [.52, .58, .57], gnd: [.12, .15, .15], sun: [.95, .88, .72], fog: [.46, .52, .52], cl: [.62, .66, .66], cs: [.24, .28, .29], amb: [.30, .35, .36], haze: .3, stars: 0, moon: 0, int: .75, sunE: 22.6, sunA: 8.1 },
  o: { fogD: .0052, fogH: .011, wind: .3, shadow: false }, water: [.05, .075, .075], line: [.30, .35, .35], glit: 0, win: .1, wheat: .2, wheatC: [.32, .40, .18], rain: 0, wet: .6,
  mist: { y0: -1, y1: 9, cov: .55, den: .45, scale: .018, fog: .005, far: 700 }, post: { exp: 1.0, sat: .9, con: 1.04, bloom: .55, edge: .42, edgeFar: 160, ao: .55, aoR: .5, rays: 0, thr: 1.05 } };
Z.FOG = FOG;

// ======================= pastRain（line12–13）：春雨古桥，她撑红伞正常步速走上桥，「迟来」桥上空空；「擦肩」青伞被风卷起擦过她的肩，落进河里 =======================
const RUN = { ts: 50.85, v: 1.22, d0: 52.05, D: .65, x0: -14.81, z: -70.95, L: .60 };
const runS = (t) => { if (t < RUN.d0) return RUN.v * (t - RUN.ts); const u = Math.min(t - RUN.d0, RUN.D); return RUN.v * (RUN.d0 - RUN.ts) + RUN.v * (u - u * u / (2 * RUN.D)); };
const tStop = RUN.d0 + RUN.D;
let FX = null; const fX = () => FX ?? (FX = treadC(RUN.x0 + runS(99)));
const footRaw = (s, k) => {   // 路程 s 时第 k 只脚：落在踏步中间、着地时不动；摆动时抬过台阶
  const L = RUN.L, c = .28 * L, e = .42 * L, per = 2 * L, m = Math.floor((s - k * L) / per), sL = (2 * m + k) * L;
  const A = treadC(RUN.x0 + sL + c), B = treadC(RUN.x0 + sL + per + c), yA = stairY(A), yB = stairY(B), u = cl01((s - sL - c - e) / (per - c - e));
  if (u <= 0) return { x: A, g: yA, y: yA };
  const ue = u * u * (3 - 2 * u), g = yA + (yB - yA) * sm(0, .55, u); return { x: A + (B - A) * ue, g, y: g + Math.sin(Math.PI * u) * (.03 + .11 * Math.max(0, yB - yA)) }; };
const footAt = (t, k) => { const f = footRaw(runS(t), k); if (t <= tStop) return f; const x1 = fX(), g1 = stairY(x1), b = sm(tStop, tStop + .32, t), mv = Math.abs(x1 - f.x) > .03 ? 1 : 0;
  return { x: f.x + (x1 - f.x) * b, g: f.g + (g1 - f.g) * b, y: f.y + (g1 - f.y) * b + Math.sin(Math.PI * b) * .06 * mv }; };
// 青伞：桥栏上 → 风卷起、翻滚 → 擦过她右肩 → 越过桥栏 → 落进河里漂走（坐标是伞顶）
const GK = [[52.30, [-11.1, 7.8, -69.62]], [52.55, [-11.9, 7.9, -70.1]], [52.80, [-13.35, 7.5, -70.6]], [53.05, [-14.0, 7.3, -69.6]], [53.40, [-14.3, 5.6, -68.6]], [53.85, [-14.4, 2.0, -67.8]], [54.15, [-14.45, .05, -67.5]]];
const greenAt = (t) => t <= 54.15 ? crAt(GK, t) : [-14.45, .05 + .012 * Math.sin(t * 3.1), -67.5 - .22 * (t - 54.15)];
const rainPose = (M, t) => {
  const VM = MZ.V, S = runS(t), fl = footAt(t, 0), fr = footAt(t, 1), bst = sm(tStop, tStop + .32, t), run = 1 - sm(RUN.d0, tStop + .1, t);
  const rx = (RUN.x0 + S) * (1 - bst) + fX() * bst, ry = (fl.g + fr.g) / 2, turn = sm(52.92, 53.55, t), th = Math.PI / 2 - 2.2 * turn, pos = [rx, ry, RUN.z];
  const hipH = .898 - .012 - .018 * run + .012 * run * Math.cos(TAU * S / RUN.L), zl = fl.x - rx, zr = fr.x - rx;
  const [ul, ll, fl2] = legIK(hipH, zl, fl.y + LEG.ank - ry), [ur, lr, fr2] = legIK(hipH, zr, fr.y + LEG.ank - ry);
  const arm = Math.max(-1, Math.min(1, (zr - zl) / .45)) * run;
  const gp = greenAt(Math.min(t, 53.6)), look = LP([-4, 9.4, RUN.z], gp, sm(52.55, 52.78, t));
  const bones = { ...VM.P.stand.bones, ...VM.hands('right', 'fist'), ...fingersMix(VM, 'left', 'relax', 'open', sm(53.1, 53.5, t)),
    leftUpperLeg: [ul, 0, 0], leftLowerLeg: [ll, 0, 0], leftFoot: [fl2, 0, 0], rightUpperLeg: [ur, 0, 0], rightLowerLeg: [lr, 0, 0], rightFoot: [fr2, 0, 0],
    spine: [4 * run, 4 * arm, 0], chest: [1.5 * run, 0, 0], leftUpperArm: [-20 * arm, 0, -72 + 4 * run], leftLowerArm: [0, -14 - 22 * run, 0],
    ...headTo(look, pos, th, 1, [3, 0]) }; bones.neck[0] = Math.min(bones.neck[0], 9); bones.head[0] = Math.min(bones.head[0], 13);
  const arms = { right: { t: [-.16, 1.13 + .008 * run * Math.sin(TAU * S / RUN.L), .17], pole: [-.6, -1, -.15], roll: -10 } };
  const fli = sm(52.6, 52.78, t), rea = sm(53.05, 53.6, t);
  if (fli > 0) { const sh = [.09, 1.26, 0], m = w2m(gp, pos, th), d = m.map((v, i) => v - sh[i]); d[1] = Math.max(d[1], -.35 * Math.hypot(d[0], d[2])); const L = Math.hypot(...d), rt = sh.map((v, i) => v + d[i] / L * .44);
    arms.left = { t: LP(LP([.2, .84, .04], [.12, 1.2, .2], fli), rt, rea), pole: [.6, -1, -.4], roll: 15 * rea }; }
  const expr = { blink: MZ.blink(t, 5) * (1 - sm(52.6, 52.7, t) * (1 - sm(53.4, 53.5, t))), relaxed: .18 * run, aa: .05 * run, surprised: .5 * sm(52.64, 52.82, t) * (1 - sm(53.2, 53.7, t)), sad: .22 * sm(52.2, 52.6, t) + .35 * sm(53.2, 53.9, t) };
  return { pos, rotY: th, hips: [0, hipH, 0], bones, arms, expr, look, _th: th };
};
MZ.S.pastRain = (ctx, s, M) => {
  const t = M.t, X = MZ.X, T = X.THREE, R = MZ.river, VM = MZ.V; begin(t);
  VM.at(t, s.t0, (tt) => { const P = rainPose(M, tt), run = 1 - sm(RUN.d0, tStop + .1, tt), gust = sm(52.3, 52.6, tt) * (1 - sm(53.3, 53.9, tt)); wind(.15 * run + .45 * gust, [-1, 0, .35]); return P; }, 'seg2rain');
  wind(0);
  // 红伞在右手里：伞柄穿过拳心，伞往后、往她左边斜，露出脸
  const P = rainPose(M, t), h = MZ.prop.hand(VM, 'right'), grip = h.p.clone().addScaledVector(h.f, .045).addScaledVector(h.u, -.02);
  const dm = [.12, 1, -.38 + .05 * Math.sin(t * 7.3) * (1 - sm(RUN.d0, tStop, t))], dw = m2w(dm, [0, 0, 0], P._th);
  Z.umbGrip(Z.red, grip, dw, t * .15);
  // 青伞
  const gp = greenAt(t), G = Z.green; G.visible = true; G.position.set(...gp);
  const q0 = new T.Quaternion().setFromUnitVectors(Z.Y, new T.Vector3(-.3, .8, -.5).normalize()), tu = Math.max(0, t - 52.3), sp = 1 - Math.exp(-tu * 1.6);
  const qs = new T.Quaternion().setFromAxisAngle(new T.Vector3(.35, .25, 1).normalize(), 5.2 * sp + 1.2 * tu), qw = new T.Quaternion().setFromUnitVectors(Z.Y, new T.Vector3(.35, -.85, .35).normalize());
  G.quaternion.copy(q0).multiply(t > 52.3 ? qs : new T.Quaternion()).slerp(qw, sm(53.75, 54.2, t)); G.updateMatrixWorld(true);
  // 机位：从桥边的雨水（涟漪 = 上一镜的涟漪）上摇到桥上走来的她 →「擦肩」→ 跟着青伞往下，拉开看它落进河里
  const K = [[50.9, C7([-12.5, 8.25, -67.0], [-13.6, 0, -66.2], 32)], [51.4, C7([-12.45, 8.25, -66.95], [-13.6, 5.6, -69.6], 33)], [52.0, C7([-12.35, 8.25, -66.85], [-13.35, 7.15, -70.8], 34)],
    [52.6, C7([-12.25, 8.3, -66.75], [-12.95, 7.2, -70.7], 34)], [53.2, C7([-12.1, 8.5, -66.4], [-13.05, 6.8, -70.2], 35)], [53.8, C7([-11.9, 9.1, -65.7], [-13.4, 5.2, -69.4], 37)], [54.6, C7([-11.6, 10.2, -64.6], [-14.3, .6, -67.6], 40)]];
  const [cp, ct, fov] = C7s(camCr(K, t)); R.cam(cp, ct, fov);
  VM.expose(.78);
  const ro = R.set('rain', { t }); ro.exp = 1.2;
  rainSet(9.5 * (t - 50), { k: .5, len: .44, w: .0032, box: [22, 14, 22], dir: [.14, -1, .06] });
  const her = VM.bones.head.getWorldPosition(new T.Vector3()), dd = her.distanceTo(R.w.cam.position);
  X.render(ctx, R.w, RO(ro, { dof: { d: dd, r: 1.5, k: .5 }, overlay: (c) => { if (t > 54.12) { const q = MZ.proj(R.w.cam, [gp[0], 0, gp[2]]); MZ.rippleRings(c, q.x, q.y, q.k * 2.2, t - 54.12, 3, '220,232,230'); } } }));
  MZ.finish(ctx); end(); settle((tt) => rainPose(M, tt), s.t0);
};

// ======================= palm（line14–15）：掌心刻莲，「刻」划完亮金；「来生记得」握拳按心口，金光从指缝透出，雨停在空中 =======================
const PH = { th: 0 };
const palmPos = () => [fX(), stairY(fX()), RUN.z];
const PEN = { dir: [-.78, .42, .46], grip: [.078, -.014, .02] };   // 握笔：簪子在手的坐标系里（沿指尖、手背、拇指）
const penAt = () => { const d = PEN.dir, L = Math.hypot(...d), D = d.map(v => v / L); return { D, at: PEN.grip.map((v, i) => v + D[i] * .03), tip: PEN.grip.map((v, i) => v - D[i] * .045) }; };
const palmPose = (M, t) => {
  const VM = MZ.V, close = sm(55.5, 56.15, t), lift = sm(55.55, 56.35, t), away = sm(55.3, 55.95, t);
  const bones = { ...VM.P.stand.bones, ...fingersMix(VM, 'left', 'open', 'fist', close), ...VM.hands('right', 'pinch'), spine: [3, 0, 0], neck: [12 - 8 * lift, 0, 0], head: [16 - 12 * lift, 0, 0] };
  const arms = { left: { t: LP([.055, 1.07, .30], [.075, 1.2, .115], lift), pole: [.6, -1, -.4], roll: 70 - 85 * lift }, right: { t: LP([-.01, 1.12, .27], [-.14, .95, .2], away), pole: [-.6, -1, -.2], roll: -60 + 50 * away } };
  const pos = palmPos();
  return { pos, rotY: PH.th, bones, arms, look: [pos[0] + .05, pos[1] + 1.0, pos[2] + .3 + .4 * lift], expr: { sad: .35 + .2 * lift, relaxed: .1, blink: Math.max(MZ.blink(t, 2) * (1 - sm(56.0, 56.2, t)), .82 * sm(56.2, 56.6, t)) } };
};
MZ.S.palm = (ctx, s, M) => {
  const t = M.t, X = MZ.X, T = X.THREE, R = MZ.river, VM = MZ.V, PR = MZ.prop; begin(t);
  VM.at(t, s.t0, (tt) => palmPose(M, tt), 'seg2palm');
  const draw = M.ease.inOut2(cl01((t - 54.36) / (55.08 - 54.36))), lit = sm(54.98, 55.45, t), close = sm(55.5, 56.15, t);
  twistTo(VM, 'left', [0, -1, 0], 1 - sm(55.5, 56.1, t)); VM.vrm.humanoid.update();
  PR.markAt(VM, 'left', { k: (.55 + 1.15 * lit) * (1 - sm(55.85, 56.3, t)), draw: t < 54.36 ? 0 : draw });
  // 右手握笔：按掌心那一笔的位置解右臂（三次迭代），簪尖跟着笔画走；划完抬起、移开
  const pen = penAt(), hl = PR.hand(VM, 'left'), nrm = hl.u.clone().negate(), w = 1 - sm(55.3, 55.85, t);
  if (w > 0) { const tip = PR.markPt(Math.max(.0001, draw)).addScaledVector(nrm, .001 + .015 * (1 - sm(54.18, 54.36, t)) + .03 * sm(55.1, 55.4, t));
    for (let it = 0; it < 3; it++) { const h = PR.hand(VM, 'right'), want = tip.clone().sub(h.f.clone().multiplyScalar(pen.tip[0]).addScaledVector(h.u, pen.tip[1]).addScaledVector(h.th, pen.tip[2]));
      const cur = h.p, wr = cur.clone().lerp(want, w); VM.ik('right', v3a(VM.root.worldToLocal(wr)), [-.6, -1, -.2], 0); twistTo(VM, 'right', [-.45, 1, .1], w); }
    VM.vrm.humanoid.update(); }
  PR.pinAt(VM, 'right', { at: pen.at, dir: pen.D }); PR.goldM.emissiveIntensity = .04 + .32 * lit - .18 * close;
  // 红伞放在她身后的桥面上（虚成一团暖色）
  const pos = palmPos(); Z.umbGrip(Z.red, new T.Vector3(pos[0] + .55, pos[1] + .02, pos[2] - 1.15), [.5, .55, -.65], .4);
  // 指缝里的金光：直接贴在左手卷起的指骨之间，握拳按心口时不脱离手掌
  const mp = VM.bones.leftMiddleProximal.getWorldPosition(new T.Vector3()), mi = VM.bones.leftMiddleIntermediate.getWorldPosition(new T.Vector3());
  const ri = VM.bones.leftRingIntermediate.getWorldPosition(new T.Vector3()), ii = VM.bones.leftIndexIntermediate.getWorldPosition(new T.Vector3());
  const fistC = mp.clone().add(mi).add(ri).multiplyScalar(1 / 3);
  const gk = sm(55.85, 56.5, t); Z.pl.position.copy(fistC); Z.pl.intensity = .14 * Math.max(gk, sm(54.9, 55.6, t) * .65);
  // 机位：掌心特写（俯拍）→ 留足头顶构图地拉开到脸与胸前
  const pc = hl.p.clone().addScaledVector(hl.f, .05), A1 = C7([pc.x - .06, pc.y + .3, pc.z + .25], [pc.x - .025, pc.y + .03, pc.z - .01], 32), A2 = C7([pos[0] - .2, pos[1] + 1.44, pos[2] + .92], [pos[0] + .02, pos[1] + 1.38, pos[2] + .08], 38);
  // 结尾接着往她脸上慢慢推（下一镜 inkEye 从同一个机位接着推到眼睛：原来叠化过去一下就贴到眼睛上）
  const [cp, ct, fov] = C7s(LC(LC(A1, A2, M.ease.inOut2(sm(55.05, 56.15, t))), faceCam(), M.ease.inOut2(sm(56.2, 57.7, t)))); R.cam(cp, ct, fov);
  VM.expose(.74);
  const tw = t - ism(55.5, 56.3, t), stop = 1 - sm(55.5, 56.3, t);   // 雨（和水面、云）的时间慢到停
  const ro = R.set('rain', { t: tw });
  rainSet(9.5 * (tw - 54), { k: .42 + .3 * (1 - stop), len: .44 * stop + .004, w: .0016, box: [7, 6, 7], dir: [.14, -1, .06], col: [.6, .66, .68] });
  const fd = new T.Vector3(...ct).distanceTo(R.w.cam.position);
  X.render(ctx, R.w, RO(ro, { dof: { d: fd, r: .55, k: 1 }, overlay: (c) => { if (gk > .01) { c.save(); c.globalCompositeOperation = 'lighter';
    const q = MZ.proj(R.w.cam, v3a(fistC)); if (q.on) { MZ.F.glow(c, q.x, q.y, .019 * q.k, 'rgba(255,190,90,1)', .24 * gk); MZ.F.glow(c, q.x, q.y, .010 * q.k, 'rgba(255,235,175,1)', .36 * gk); }
    for (const fp of [ii, mi, ri]) { const qp = MZ.proj(R.w.cam, v3a(fp)); if (qp.on) MZ.F.glow(c, qp.x, qp.y, .007 * qp.k, 'rgba(255,220,145,1)', .22 * gk); }
    c.restore(); } } }));
  MZ.finish(ctx); end(); settle((tt) => palmPose(M, tt), s.t0);
};

// ======================= inkEye（line16）+ buddha（line17–18）一镜到底 =======================
const HER2 = [-13.08, .09, -4.0], TH2 = Math.PI / 2;
const BUD = [30, 82, -300];   // 抬高：莲座露出雾面（原 70.9）   // 佛像面片中心（底在水面下、高约 150 米）
const budHead = () => [BUD[0], BUD[1] + ((20 + .83 * 990) / 1024 - .5) * 160, BUD[2]];
const sqz = (t) => sm(57.76, 57.9, t) * (1 - sm(57.96, 58.1, t)) * .96;   // 那一下慢眨，把泪挤出来
const inkPose = (M, t) => {
  const VM = MZ.V, rea = M.ease.inOut2(sm(61.6, 62.45, t)), lk = sm(61.8, 62.6, t);
  const bones = { ...VM.P.stand.bones, ...fingersMix(VM, 'left', 'relax', 'open', rea), spine: [4 * (1 - lk), 0, 0], neck: [10 - 16 * lk, 14 * lk, 0], head: [13 - 22 * lk, 20 * lk, 0] };
  const arms = rea > 0 ? { left: { t: LP([.2, .84, .04], [.36, 1.38, .26], rea), pole: [.6, -.7, -.5], roll: -20 * rea } } : undefined;
  const bl = MZ.blink(t, 7) * (t < 57.2 || t > 59.6 ? 1 : 0);
  return { pos: HER2, rotY: TH2, bones, arms, look: lk > .5 ? budHead() : [HER2[0] + 1.0, 0, HER2[2] + .1], expr: { sad: .55, relaxed: .08, blink: Math.max(bl, sqz(t)) } };
};
// 泪的路：眼下 → 顺着脸颊 → 下颌（头的坐标系里的偏移，射线打到脸上）
const tearPath = (n = 10) => { const VM = MZ.V, T = MZ.X.THREE, hd = VM.bones.head, hp = hd.getWorldPosition(new T.Vector3()), hq = hd.getWorldQuaternion(new T.Quaternion());
  const f = new T.Vector3(0, 0, 1).applyQuaternion(hq), u = new T.Vector3(0, 1, 0).applyQuaternion(hq), l = new T.Vector3(1, 0, 0).applyQuaternion(hq), pts = [];
  VM.root.updateMatrixWorld(true); for (const m of Z.faces) { m.skeleton && m.skeleton.update(); m.boundingSphere = null; }
  for (let i = 0; i <= n; i++) { const k = i / n, dy = Z.EYE[1] - .017 - k * .055, dx = Z.EYE[0] + .002 - .012 * k;
    const o = hp.clone().addScaledVector(u, dy).addScaledVector(l, dx).addScaledVector(f, .2); Z.ray.set(o, f.clone().negate());
    const hit = Z.ray.intersectObjects(Z.faces, false)[0]; pts.push(hit ? hit.point.clone().addScaledVector(f, .0012) : hp.clone().addScaledVector(u, dy).addScaledVector(l, dx).addScaledVector(f, Z.EYE[2] - .01 * k)); }
  return { pts, f, u, l, hp }; };
Z.EYE = [.043, .053, .075];   // 左眼（她的左）虹膜中心在头骨坐标系里：[左, 上, 前]
const eyeW = () => { const VM = MZ.V, T = MZ.X.THREE, hd = VM.bones.head, hq = hd.getWorldQuaternion(new T.Quaternion()), hp = hd.getWorldPosition(new T.Vector3());
  const f = new T.Vector3(0, 0, 1).applyQuaternion(hq), u = new T.Vector3(0, 1, 0).applyQuaternion(hq), l = new T.Vector3(1, 0, 0).applyQuaternion(hq);
  return { E: hp.clone().addScaledVector(l, Z.EYE[0]).addScaledVector(u, Z.EYE[1]).addScaledVector(f, Z.EYE[2]), f, u, l }; };
const T_DROP = 58.45, T_HIT = 59.35;
const faceCam = () => { const ew = eyeW(); return C7(v3a(ew.E.clone().addScaledVector(ew.f, .42).addScaledVector(ew.l, .06).addScaledVector(ew.u, .01)), v3a(ew.E), 30); };   // palm 结尾、inkEye 开头共用：离左眼 .42 米
MZ.S.inkEye = (ctx, s, M) => MZ.seg2Ink(ctx, s, M, M.t, M.ref('line16'));
MZ.S.buddha = (ctx, s, M) => MZ.seg2Ink(ctx, s, M, M.t, M.ref('line16'));
MZ.seg2Ink = (ctx, s, M, t, t0) => {
  const X = MZ.X, T = X.THREE, R = MZ.river, VM = MZ.V, PR = MZ.prop; begin(t);
  VM.at(t, t0, (tt) => inkPose(M, tt), 'seg2ink');
  const ew = eyeW(), fwH = new T.Vector3(1, 0, 0), lfH = new T.Vector3(0, 0, -1);
  // 泪（上细下圆水滴形；尖端朝路径反方向/上方）
  let tear = null, J = null, trail = null, upDir = new T.Vector3(0, 1, 0);
  if (!X.dry && t > 57.9 && t < T_HIT + .02) {
    const tp = tearPath(), P = tp.pts, n = P.length - 1, at = (k) => { const x = k * n, i = Math.min(n - 1, Math.floor(x)), u = x - i; return P[i].clone().lerp(P[i + 1], u); };
    J = P[n]; const r = .0042 * sm(57.92, 58.14, t);
    if (t < T_DROP) { const k = M.ease.in2(cl01((t - 58.12) / (T_DROP - 58.12))), cur = at(k), prv = at(Math.max(0, k - .15));
      if (cur.distanceTo(prv) > 1e-5) upDir.subVectors(prv, cur).normalize().lerp(new T.Vector3(0, 1, 0), .35).normalize();
      tear = { p: cur, r, st: 1.05 + .15 * sm(58.12, 58.35, t), ink: 0 };
      trail = k > .08 ? P.slice(0, Math.max(1, Math.ceil(k * n)) + 1).map((v, i, a) => i === a.length - 1 ? cur.clone().addScaledVector(upDir, r * tear.st * 1.45) : v) : null; }
    else { const tau = t - T_DROP, th = T_HIT - T_DROP, v0 = -.12, a = 2 * (J.y + v0 * th) / (th * th), y = J.y + v0 * tau - .5 * a * tau * tau, dx = .3 * (tau / th) ** 1.3;
      const vy = v0 - a * tau; upDir.set(-.3 * 1.3 * Math.pow(tau / th, .3) / th, -vy, -.02).normalize();
      tear = { p: new T.Vector3(J.x + dx, y, J.z + .02 * tau), r: r * (1 + .3 * sm(58.7, 59.1, t)), st: 1.1 + Math.min(.55, -vy * .25), ink: sm(58.95, 59.35, t) * .45 }; trail = P; }
  }
  if (tear) { const m = Z.tear; m.visible = true; m.position.copy(tear.p); m.scale.set(tear.r, tear.r * tear.st, tear.r);
    m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), upDir); m.updateMatrixWorld(true); Z.tearU.uInk.value = tear.ink; }
  // 落水点（和泪的落点同一个算式；落水后用它）
  const HIT = J ? new T.Vector3(J.x + .3, .004, J.z + .02 * (T_HIT - T_DROP)) : new T.Vector3(-12.7129, .004, -4.015);
  const age = t - T_HIT;
  // 清水那圈浅色在墨滴落下前 0.8 秒就亮起：墨滴是落进一片映着天光的清水（盲审取到的半空那一刻原来是一片暗）
  if (age > -.8) { Z.ink.visible = true; Z.ink.position.copy(HIT); Z.inkU.uAge.value = Math.max(0, age); Z.inkU.uK.value = sm(0, .15, age); Z.inkU.uHal.value = sm(-.8, -.3, age); Z.inkU.uSh.value = .25 * sm(61.2, 62.3, t); Z.ink.scale.setScalar(1 + .06 * sm(61.2, 62.5, t)); }
  // 佛像、背光（远处雾里）
  const bk = sm(60.8, 61.6, t);
  if (bk > 0) { Z.bud.visible = Z.halo.visible = true; Z.bud.position.set(...BUD); Z.halo.position.set(BUD[0], BUD[1], BUD[2] - 4); const tb = M.word(17, '佛');
    for (let i = 0; i < 7; i++) Z.haloU.uR.value[i] = (.24 + .76 * sm(tb - .05 + i * .14, tb + .6 + i * .14, t)) * (i === 6 ? .8 : 1.1);   // 光圈一开始就淡淡亮着：盲审没认出佛，光圈是最强的标志
    Z.haloU.uGlow.value = .25 + .75 * sm(tb - .2, tb + .8, t); Z.budU.uRim.value = .2 + 1.1 * sm(tb - .1, tb + .7, t); Z.budU.uLit.value = .3 * sm(tb, tb + 1, t); }
  // 腕上红线
  const tg = M.word(18, '挂'), cut = sm(tg, tg + .35, t);
  if (t > 61.0 && cut < 1) { const h = PR.hand(VM, 'left'), z = h.f.clone(), y = h.u.clone(), x = new T.Vector3().crossVectors(y, z).normalize(); y.crossVectors(z, x);
    Z.thread.visible = true; Z.thread.position.copy(h.p).addScaledVector(z, -.018); Z.thread.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)); Z.thread.updateMatrixWorld(true);
    Z.thU.uCut.value = cut; Z.thU.uGlow.value = .6 * sm(tg - .6, tg, t); Z.knot.visible = t < tg + .05; }
  // 机位
  const E = ew.E, tpp = tear ? tear.p : E, A0 = C7(v3a(E.clone().addScaledVector(ew.f, .165).addScaledVector(ew.l, .05).addScaledVector(ew.u, -.004)), v3a(E), 30);
  const A0b = C7(v3a(E.clone().addScaledVector(ew.f, .145).addScaledVector(ew.l, .045)), v3a(E), 30);
  const M1 = E.clone().lerp(HIT, .20), M2 = E.clone().lerp(HIT, .74);
  const B1 = C7(v3a(M1.clone().addScaledVector(fwH, .36).addScaledVector(lfH, .11).add(new T.Vector3(0, .06, 0))), v3a(M1), 33);
  const B2 = C7(v3a(M2.clone().addScaledVector(fwH, .48).addScaledVector(lfH, .15).add(new T.Vector3(0, .28, 0))), v3a(HIT.clone().lerp(M2, .45)), 38);
  const A3 = C7(v3a(HIT.clone().addScaledVector(fwH, .48).addScaledVector(lfH, .16).add(new T.Vector3(0, .48, 0))), v3a(HIT), 38);
  const A4 = C7(v3a(HIT.clone().addScaledVector(fwH, .62).addScaledVector(lfH, .2).add(new T.Vector3(0, .8, 0))), v3a(HIT), 40);
  const bh = budHead(), A5 = C7([-12.38, 1.05, -3.55], [bh[0] - 14, bh[1] - 40, bh[2]], 42);
  let cam = LC(faceCam(), LC(A0, A0b, sm(56.95, 57.95, t)), sm(56.95, 57.85, t));   // 从 palm 结尾的机位接着推到眼睛，再沿解析眼→水面路径柔顺跟拍
  cam = LC(cam, B1, sm(58.05, 58.75, t)); cam = LC(cam, B2, sm(58.55, 59.25, t)); cam = LC(cam, A3, sm(58.95, 59.75, t));
  cam = LC(cam, A4, sm(59.60, 61.50, t)); cam = LC(cam, A5, sm(60.8, 63.2, t));   // 仰头看大佛转了 110°：原来挤在 0.95 秒里（每秒三百多度），拉到 2.4 秒、两头缓
  if (t > 62.6) { const H = PR.hand(VM, 'left').p, bd = new T.Vector3(...bh).sub(H).normalize(), rt = new T.Vector3().crossVectors(bd, new T.Vector3(0, 1, 0)).normalize(), up = new T.Vector3().crossVectors(rt, bd);
    const A6 = C7(v3a(H.clone().addScaledVector(bd, -.42).addScaledVector(rt, .13).addScaledVector(up, .09)), v3a(H.clone().addScaledVector(bd, 3).addScaledVector(rt, .5).addScaledVector(up, .45)), 43);
    cam = LC(cam, A6, M.ease.inOut2(sm(62.7, 63.45, t))); }
  const [cp, ct, fov] = C7s(cam); R.cam(cp, ct, fov);
  // 天：雨 → 雾；佛光亮起时体积光
  VM.expose(.74);
  const fogk = sm(56.95, 58.6, t), tb = M.word(17, '佛'), ro = R.set(mixMood('rain', FOG, fogk), { t });
  if (t < 57.8) rainSet(9.5 * (55.5 - 54) + 0 * t, { k: .55 * (1 - sm(57.0, 57.7, t)), len: .004, w: .0016, box: [7, 6, 7] });
  const camP = R.w.cam.position, rd = new T.Vector3(...bh).sub(camP).normalize();
  const fd = t < 58.0 ? E.distanceTo(camP) : t < T_HIT ? tpp.distanceTo(camP) : t < 61.9 ? HIT.distanceTo(camP) : t < 62.4 ? 300 : PR.hand(VM, 'left').p.distanceTo(camP);
  X.render(ctx, R.w, RO(ro, { exp: (ro.exp ?? 1) * (1 - .18 * M.smooth(62.55, 62.85, t) * (1 - M.smooth(63.3, 64.3, t))), dof: { d: fd, r: t < 59.4 ? .5 : .9, k: 1, far: 400 }, rays: .85 * sm(tb - .2, tb + .9, t), rayK: .7, rayDir: rd, bloom: .55 + .2 * sm(tb, tb + 1, t), overlay: (c) => {
    // 瞳孔里的烟波：去掉硬边“隐形眼镜”圆片，只在虹膜内极柔弱地渐隐映出一点青雾反光
    if (t < 58.4) { const iris = E.clone().addScaledVector(ew.l, -.0025).addScaledVector(ew.u, -.003), q = MZ.proj(R.w.cam, v3a(iris)), rr = .0055 * q.k, al = .08 * Math.max(0, 1 - sqz(t) * 2.5) * (1 - MZ.blink(t, 7) * (t < 57.2 ? 1 : 0));
      if (al > .01 && q.on) { c.save(); c.globalCompositeOperation = 'screen'; c.globalAlpha = al;
        const gr = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, rr); gr.addColorStop(0, 'rgba(170,195,200,1)'); gr.addColorStop(.65, 'rgba(120,150,158,.4)'); gr.addColorStop(1, 'rgba(120,150,158,0)');
        c.fillStyle = gr; c.beginPath(); c.arc(q.x, q.y, rr, 0, TAU); c.fill(); c.restore(); } }
    // 脸上的湿痕（极细柔和，终点停在水滴上尖，不穿过水珠像细棍）
    if (trail && t < T_HIT && trail.length > 1) { const pts = trail.map(p => MZ.proj(R.w.cam, v3a(p))), k0 = pts[0].k, fade = 1 - sm(58.6, 59.2, t);
      if (Math.hypot(pts[pts.length - 1].x - pts[0].x, pts[pts.length - 1].y - pts[0].y) > 3) {
        c.save(); c.lineCap = 'round'; c.globalCompositeOperation = 'screen'; c.strokeStyle = `rgba(230,240,248,${.07 * fade})`; c.lineWidth = .0007 * k0; c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)); c.stroke();
        c.strokeStyle = `rgba(255,255,255,${.13 * fade})`; c.lineWidth = .0002 * k0; c.stroke(); c.restore(); } }
    // 墨滴入水的涟漪
    if (age > 0 && age < 2.5) { const q = MZ.proj(R.w.cam, v3a(HIT)); MZ.rippleRings(c, q.x, q.y, q.k * .9, age, 3, '205,212,212'); }
    // 红线断成金粉，朝佛光飘散
    if (t > tg) { const h = Z.thread, pts = []; for (let i = 0; i < 90; i++) { const bt = tg + M.hash(i, 401) * .35, ag = t - bt; if (ag < 0) continue; const a = (M.hash(i, 402) - .5) * TAU * Math.min(1, (bt - tg) / .35 + .1);
        const lp = new T.Vector3(Math.sin(a) * .026, Math.cos(a) * .026, 0).applyMatrix4(h.matrixWorld), dr = new T.Vector3(M.hash(i, 403) - .5, .6 + M.hash(i, 404), -.7 - M.hash(i, 405)).normalize();
        const wp = lp.addScaledVector(dr, ag * (.08 + .1 * M.hash(i, 406))).add(new T.Vector3(Math.sin(ag * 3 + i) * .01, 0, 0)), q = MZ.proj(R.w.cam, v3a(wp)); if (!q.on) continue;
        pts.push({ x: q.x, y: q.y, r: Math.max(.8, .0016 * q.k), a: Math.max(0, 1 - ag / (1.0 + .8 * M.hash(i, 407))) * (.6 + .4 * Math.sin(ag * 11 + i)), h: .5 + .5 * M.hash(i, 408) }); }
      c.save(); c.globalCompositeOperation = 'lighter'; for (const p of pts) { MZ.F.glow(c, p.x, p.y, p.r * 4, 'rgba(255,200,110,1)', p.a * .5); c.fillStyle = `rgba(255,${Math.round(215 + 30 * p.h)},150,${p.a})`; c.beginPath(); c.arc(p.x, p.y, p.r, 0, TAU); c.fill(); } c.restore(); }
  } }));
  MZ.finish(ctx); end(); settle((tt) => inkPose(M, tt), t0);
};

// ======================= letGo（line19–20）+ surge（line21）+ windUp（line22）一镜到底 =======================
const T19 = 63.49, TB = 67.12;
const letPose = (M, t) => {
  const VM = MZ.V, grip = sm(66.21, 66.42, t), lift = M.ease.inOut2(sm(66.32, 66.95, t)), moon = M.ease.inOut2(sm(71.2, 71.75, t));
  const ft = [63.94, 63.80, 63.66, 63.52], o = ft.map(a => sm(a, a + .38, t) * (1 - grip)), ot = sm(64.0, 64.4, t) * (1 - grip);
  const F = VM.hand.fist[0], O = [10, 12, 14, 16], curls = F.map((v, i) => v + (O[i] - v) * o[i]);
  const bones = { ...VM.P.stand.bones, ...VM.fingers('right', curls, 55 + (8 - 55) * ot), spine: [3 - 5 * lift, 18 * moon, 0],
    neck: [12 - 19 * lift - 4 * moon, 16 * moon, 0], head: [18 - 32 * lift - 14 * moon, 22 * moon, 0] };
  const tr = .0024 * (1 - .6 * grip), nz = (k) => M.noise(t * 9.3 + k * 7.1, k) * tr;
  const base = LP([-.065, 1.03, .30], [-.03, 1.13, .17], sm(66.25, 66.6, t)), rt = [base[0] + nz(1), base[1] + nz(2), base[2] + nz(3)];
  const arms = { right: { t: rt, pole: [-.6, -1, -.4], roll: 70 - 60 * sm(66.25, 66.6, t) } };
  const mo = MZ.river.MOODS.night.pal, e = mo.sunE * D2R, a = mo.sunA * D2R, md = [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)];
  const look = moon > .3 ? [HER2[0] + md[0] * 80, 1.4 + md[1] * 80, HER2[2] + md[2] * 80] : lift > .4 ? [HER2[0] + 30, 2.5, HER2[2] - 6] : v3a(MZ.V.bones.rightHand.getWorldPosition(new MZ.X.THREE.Vector3()));
  const det = sm(66.3, 67.1, t), expr = { sad: .55 * (1 - det) + .14 * det, angry: .28 * det * (1 - .5 * moon), relaxed: .12 * moon, surprised: .1 * moon, blink: MZ.blink(t, 9) };
  return { pos: HER2, rotY: TH2 + .45 * moon, bones, arms, look, expr };
};
const pinOpen = (M, t) => { const grip = sm(66.21, 66.42, t), o = sm(63.6, 64.3, t) * (1 - grip), sl = sm(64.3, 65.3, t) * (1 - grip);
  return { at: LP(LP([.05, -.025, 0], [.075, -.03, -.006], o), [.098, -.03, -.012], sl), dir: LP(LP([.15, 0, 1], [.4, -.12, .9], o), [.62, -.15, .77], sl), roll: .3 * sl }; };
MZ.S.letGo = (ctx, s, M) => MZ.seg2Let(ctx, s, M, M.t);
MZ.S.surge = (ctx, s, M) => MZ.seg2Let(ctx, s, M, M.t);
MZ.S.windUp = (ctx, s, M) => MZ.seg2Let(ctx, s, M, M.t);
MZ.seg2Let = (ctx, s, M, t) => {
  const X = MZ.X, T = X.THREE, R = MZ.river, VM = MZ.V, PR = MZ.prop; begin(t);
  const wk = (tt) => sm(70.3, 70.95, tt) * (.82 + .18 * M.noise(tt * 1.7, 3));
  VM.at(t, T19, (tt) => { wind(wk(tt), [-1, .05, .28]); return letPose(M, tt); }, 'seg2let');
  wind(0);
  twistTo(VM, 'right', [0, -1, 0], 1 - sm(66.25, 66.6, t)); VM.vrm.humanoid.update();
  const po = pinOpen(M, t); PR.pinAt(VM, 'right', po); PR.goldM.emissiveIntensity = .05 + .25 * sm(66.2, 66.5, t) * (1 - sm(67.0, 68, t));
  // 浪
  const A = .22 * sm(TB, TB + .45, t) + .26 * sm(TB + .45, 70.8, t) + .3 * sm(70.8, 72.2, t);
  if (t > TB - .02) { Z.wave.visible = true; Z.wavU.uA.value = A; Z.wavU.uRf.value = 15 * (t - TB) + 1; Z.wavU.uTw.value = t - TB; Z.wavU.uK.value = 1; }
  // 机位：letGo 从握簪手特写单向拉开到黑白长河；surge→windUp 由她攥紧抬头单向拉开、迎风升高（fade 断开，避免推拉往复）
  const h = PR.hand(VM, 'right'), hc = h.p.clone().addScaledVector(h.f, .06), ecu = C7(m2w([-.1, .25, .24], v3a(hc), TH2), v3a(hc), 30);
  const K1 = [[64.3, C7([-12.5, 1.32, -3.8], [-12.8, 1.04, -3.95], 30)], [64.95, C7([-11.4, 1.85, -2.7], [-13.0, 1.15, -4.05], 40)], [65.9, C7([-4.6, 3.2, 8.0], [-11.5, 2.0, -20], 46)], [67.0, C7([-3.0, 3.7, 10.8], [-11.2, 2.1, -22], 47)]];
  const K2 = [[66.2, C7([-11.3, 1.56, -5.6], [-13.0, 1.30, -4.05], 34)], [67.8, C7([-10.9, 1.66, -6.2], [-13.0, 1.30, -4.08], 35)], [68.6, C7([-10.3, 1.85, -7.0], [-12.9, 1.24, -4.12], 36)], [70.6, C7([-8.4, 2.6, -9.6], [-12.6, 1.05, -4.3], 40)], [71.38, C7([-7.4, 3.4, -11.2], [-12.4, .85, -4.0], 42)]];
  let cam;
  if (s.scene === 'letGo') { cam = t < 64.2 ? ecu : LC(ecu, camCr(K1, t), M.ease.inOut2(sm(64.2, 64.9, t))); if (t >= 64.9) cam = camCr(K1, t); }
  else { cam = camCr(K2, t); if (t > 71.38) { const u = cl01((t - 71.38) / (72.6 - 71.38)) ** 1.8, k0 = camCr(K2, 71.38); cam = LC(k0, C7([2, 36, -44], [-10, -4, 14], 52), u); } }
  const [cp, ct, fov] = C7s(cam); R.cam(cp, ct, fov);
  // 天：雾 →（白描）→ 波澜时夕照涌回 → 入夜
  const ro = R.set(t < 67.7 ? mixMood(FOG, 'sunset', sm(66.95, 67.7, t)) : mixMood('sunset', 'night', sm(67.7, 71.4, t)), { t });
  VM.expose(t < 67.7 ? .6 + .1 * sm(66.95, 67.7, t) : .7 - .25 * sm(67.7, 71.4, t));
  const wash = sm(M.word(19, '执'), M.word(20, '色') + .05, t) * (1 - sm(TB, TB + .8, t)), veil = .18 * sm(65.5, 66.5, t) * (1 - sm(66.9, TB + .2, t));   // 褪色和绢白都缓起（1 秒以上）：快了整屏一亮像闪
  const dk = sm(71.62, 72.36, t), fd = t < 64.5 ? hc.distanceTo(R.w.cam.position) : VM.bones.head.getWorldPosition(new T.Vector3()).distanceTo(R.w.cam.position);
  X.render(ctx, R.w, RO(ro, { wash, washZ: [2.5, 260], exp: (ro.exp ?? 1) * (1 - .42 * dk) * (1 - .1 * M.smooth(66.7, 66.95, t) * (1 - M.smooth(67.2, 68.2, t))), dof: { d: fd, r: t < 64.5 ? .5 : 1.4, k: t < 64.5 ? 1 : .5, far: 400 }, overlay: (c) => {
    if (veil > .005) { c.save(); c.fillStyle = `rgba(236,229,212,${veil})`; c.fillRect(0, 0, M.W, M.H); c.restore(); } } }));
  MZ.finish(ctx); end(); settle((tt) => letPose(M, tt), T19);
};
})();
