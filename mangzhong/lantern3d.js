// lantern3d.js —— 纸莲花灯：七层粉白宣纸莲瓣（瓣尖胭脂、描金细边、宣纸透光有纤维），红烛火苗；实例化（上千到一万盏），也能单独放一盏当主角
// 用法：
//   const L = MZ.lantern.make(sc, n, { lod: 'hero' | 'crowd', glow: true })   // glow：水面上每盏下面一团暖光（漂在水上才开）
//   L.set(i, { x, y, z, s, yaw, tilt, k, seed })   // 第 i 盏的基准位置；k = 火光亮度（0 灭，1 正常）；改完 L.commit()
//   L.u.uFlow.value.set(vx, vy, vz)                // 整群随时间漂（米/秒，着色器里按 uT 算，每盏快慢不同）；uSpin 打转、uBob 起伏、uRise 升空、uWander 漂移幅度
//   MZ.lantern.float(t, { x, z, vx, vz, spin, seed })  // 单独一盏顺水漂、打转：返回 { x, y, z, yaw, tilt }，交给 L.set(0, …)
//   L.light：主角灯（lod 'hero'）带的点光源，照亮旁边的石阶、柳条；L.pos(i) 返回第 i 盏此刻的火苗位置（给水面暖光、涟漪用）
(() => {
const MZ = window.MZ = window.MZ || {}; MZ.S = MZ.S || {}; MZ.setup = MZ.setup || [];
const LN = MZ.lantern = {};
const GEO = {};
// 一盏灯的几何（灯坐标：底在 y=0，半径约 .16 米）。aK：0..6 莲瓣层（0 最外），10 烛身，11 火苗，12 底座，13 烛芯
LN.geo = (lod) => {
  if (GEO[lod]) return GEO[lod];
  const X = MZ.X, THREE = X.THREE, M = X.M, hi = lod === 'hero';
  const P = [], N = [], UV = [], K = [], I = [];
  const quadGrid = (nu, nv, f, k) => {   // f(u,v) → [x,y,z]；u∈[-1,1] 横、v∈[0,1] 纵
    const b = P.length / 3;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = -1 + 2 * i / nu, v = j / nv, p = f(u, v); P.push(...p); N.push(0, 1, 0); UV.push(u * .5 + .5, v); K.push(k); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = b + j * (nu + 1) + i; I.push(a, a + 1, a + nu + 2, a, a + nu + 2, a + nu + 1); }
  };
  const TAU = Math.PI * 2, D = Math.PI / 180;
  // 莲瓣：七层，外层大而开，里层小而直；瓣身中段宽、瓣尖尖，边缘往里卷成勺
  for (let L = 0; L < 7; L++) {
    const k = L / 6, n = 8, r0 = .062 - .046 * k, h0 = .012 + .030 * k, len = .135 - .058 * k, wid = .064 - .024 * k, tilt = (56 - 46 * k) * D, bend = (14 - 30 * k) * D, cup = .34 + .30 * k;
    for (let p = 0; p < n; p++) {
      const ph = (p + (L % 2) * .5) / n * TAU + (M.hash(L * 16 + p, 3) - .5) * .12, cs = Math.cos(ph), sn = Math.sin(ph);
      const O = [cs, 0, sn], S = [-sn, 0, cs], lj = len * (.92 + .16 * M.hash(L * 16 + p, 5)), tj = tilt + (M.hash(L * 16 + p, 7) - .5) * .12;
      const NV = hi ? 16 : 5, NU = hi ? 10 : 4, C = [[r0 * cs, h0, r0 * sn]], TH = [];   // 先积分出中线
      for (let j = 0; j <= NV; j++) { const v = j / NV, th = tj + bend * v * v; TH.push(th); if (j) { const q = C[j - 1], ds = lj / NV, th2 = tj + bend * ((j - .5) / NV) ** 2; C.push([q[0] + (Math.sin(th2) * O[0]) * ds, q[1] + Math.cos(th2) * ds, q[2] + (Math.sin(th2) * O[2]) * ds]); } }
      quadGrid(NU, NV, (u, v) => {
        const j = Math.round(v * NV), c = C[j], th = TH[j], w = wid * Math.pow(Math.sin(Math.PI * Math.pow(v, .62)), .55) * (1 - .10 * v);
        const inw = [-Math.cos(th) * O[0], Math.sin(th), -Math.cos(th) * O[2]];   // 指向灯心那一面
        const wr = 1 + (hi ? .05 * (M.hash(L * 977 + p * 31 + j, Math.round((u + 1) * 5)) - .5) : 0);   // 宣纸皱
        const cu = cup * u * u * w * wr;
        return [c[0] + S[0] * u * w + inw[0] * cu, c[1] + inw[1] * cu, c[2] + S[2] * u * w + inw[2] * cu];
      }, L);
    }
  }
  // 底座：一圈浅绿纸托，微凹
  { const NR = hi ? 48 : 16, b = P.length / 3; P.push(0, .004, 0); N.push(0, 1, 0); UV.push(.5, 0); K.push(12);
    for (let i = 0; i <= NR; i++) { const a = i / NR * TAU, r = .105 * (1 + .06 * Math.cos(a * 8)); P.push(Math.cos(a) * r, .016, Math.sin(a) * r); N.push(0, 1, 0); UV.push(i / NR, 1); K.push(12); }
    for (let i = 0; i < NR; i++) I.push(b, b + 2 + i, b + 1 + i); }
  // 红烛、烛芯、火苗（车削）
  const lathe = (prof, seg, k) => { const b = P.length / 3; prof.forEach(([r, y], j) => { for (let i = 0; i <= seg; i++) { const a = i / seg * TAU; P.push(Math.cos(a) * r, y, Math.sin(a) * r); N.push(Math.cos(a), 0, Math.sin(a)); UV.push(i / seg, j / (prof.length - 1)); K.push(k); } });
    for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < seg; i++) { const a = b + j * (seg + 1) + i; I.push(a, a + seg + 1, a + 1, a + 1, a + seg + 1, a + seg + 2); } };
  lathe([[.0, .012], [.017, .012], [.017, .052], [.0155, .058], [.006, .057], [0, .055]], hi ? 24 : 8, 10);
  lathe([[.0012, .055], [.0010, .064], [0, .066]], 5, 13);
  const fp = []; for (let j = 0; j <= (hi ? 12 : 5); j++) { const v = j / (hi ? 12 : 5); fp.push([.0095 * Math.pow(Math.sin(Math.PI * Math.pow(v, .55)), .9) * (1 - .15 * v), .060 + .046 * v]); }
  lathe(fp, hi ? 16 : 6, 11);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1)); g.setIndex(I);
  g.computeVertexNormals();
  return (GEO[lod] = g);
};
// 每盏灯此刻的姿态（着色器、JS 两边同一套）：漂、起伏、打转、升空
const MOTION = /* glsl */`
  uniform vec3 uFlow; uniform float uSpin, uBob, uRise, uWander;
  attribute vec4 aP; attribute vec4 aR;   // aP: x y z 大小；aR: 朝向 种子 火光 倾斜
  vec3 lnPos(float t){ float sd = aR.y; vec3 p = aP.xyz + uFlow*t*(.8+.4*sd); p.x += sin(t*.21+sd*40.)*.35*uWander; p.z += cos(t*.17+sd*31.)*.35*uWander; p.y += uRise*t*(.7+.6*sd) + sin(t*1.3+sd*20.)*.010*uBob*aP.w/.16; return p; }
  mat3 lnRot(float t){ float sd = aR.y, a = aR.x + uSpin*t*(.6+.8*sd)*(sd > .5 ? 1. : -1.), tx = aR.w*sin(t*.9+sd*7.)+.05*uBob*sin(t*1.7+sd*11.), tz = aR.w*cos(t*.8+sd*5.)+.05*uBob*sin(t*1.3+sd*3.);
    float ca = cos(a), sa = sin(a), cx = cos(tx), sx = sin(tx), cz = cos(tz), sz = sin(tz);
    return mat3(cz, sz, 0., -sz, cz, 0., 0., 0., 1.) * mat3(1., 0., 0., 0., cx, sx, 0., -sx, cx) * mat3(ca, 0., -sa, 0., 1., 0., sa, 0., ca); }`;
LN.make = (sc, n, o = {}) => {
  const X = MZ.X, THREE = X.THREE, M = X.M, U = (v) => ({ value: v }), hi = o.lod === 'hero';
  const base = LN.geo(hi ? 'hero' : 'crowd'), g = new THREE.InstancedBufferGeometry();
  for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); g.setIndex(base.index); g.instanceCount = n;
  const aP = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4), aR = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
  aP.setUsage(THREE.DynamicDrawUsage); aR.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aP', aP); g.setAttribute('aR', aR);
  const u = { uFlow: U(X.V3()), uSpin: U(0), uBob: U(1), uRise: U(0), uWander: U(0), uLK: U(1) };
  const mat = X.mat({ side: THREE.DoubleSide, rough: .75, key: 'lantern' + (hi ? 'H' : 'C'), u, rim: 0, amb: '1.15',
    decl: 'uniform float uLK;', vdecl: MOTION + ' attribute float aK;',
    vary: 'varying float vK; varying vec3 vLP; varying vec2 vLu; varying float vSd, vFl;',
    vnorm: 'objectNormal = lnRot(uT) * objectNormal;',
    vert: `vK = aK; vLP = position; vLu = uv; vSd = aR.y; vFl = aR.z;
      vec3 q = position;
      if (aK > 10.5 && aK < 11.5) { float fl = sin(uT*9.+aR.y*50.)*.5 + sin(uT*14.3+aR.y*20.)*.3; float hy = clamp((q.y-.060)/.046, 0., 1.); q.x += fl*.0035*hy*hy; q.z += sin(uT*7.1+aR.y*9.)*.003*hy*hy; q.y = .060 + (q.y-.060)*(1.+.12*fl); }
      transformed = lnRot(uT) * (q * aP.w/.16) + lnPos(uT);`,
    color: `float v = vLu.y, u = abs(vLu.x*2.-1.);
      if (vK < 6.5) {
        float fib = vn(vec2(vLu.x*46.+vK*3., v*7.)) * .6 + vn(vec2(vLu.x*140.+vSd*9., v*24.)) * .4;
        dc = mix(vec3(.80,.62,.60), vec3(.93,.86,.82), smoothstep(.0,.55,v)) * (.94 + .1*fib);
        dc = mix(dc, vec3(.70,.10,.20), smoothstep(.70,1.,v) * smoothstep(.95,.35,u) * .85);   // 瓣尖一点胭脂
        dc = mix(dc, vec3(.72,.52,.20), smoothstep(.86,.96,u) * smoothstep(.04,.2,v));        // 描金细边
      } else if (vK < 10.5) dc = vec3(.46,.035,.025) * (.85 + .2*vn(vLP.xy*400.));
      else if (vK < 11.5) dc = vec3(1.,.8,.4);
      else if (vK < 12.5) dc = mix(vec3(.30,.42,.22), vec3(.50,.58,.36), vn(vec2(vLu.x*60., vLu.y*3.)));
      else dc = vec3(.02);`,
    emis: `float fl = vFl * uLK * (.92 + .08*sin(uT*11.+vSd*40.) + .05*sin(uT*17.3+vSd*13.));
      vec3 fc = vec3(1.0,.52,.16);
      if (vK < 6.5) {   // 宣纸透光：离火越近越亮；纤维处厚、暗一点
        float d = length(vLP - vec3(0.,.075,0.)); float fib = vn(vec2(vLu.x*46.+vK*3., vLu.y*7.)) * .6 + vn(vec2(vLu.x*140.+vSd*9., vLu.y*24.)) * .4;
        float tr = (.42 + 1.9 * exp(-d*d/.0045)) * (1.08 - .35*fib) * mix(1., .45, smoothstep(.72,1.,vLu.y));
        em = vec3(1.,.70,.52) * tr * fl * mix(vec3(1.), vec3(1.0,.45,.52), smoothstep(.7,1.,vLu.y)*smoothstep(.95,.35,abs(vLu.x*2.-1.)));
        em += vec3(.9,.6,.2) * smoothstep(.86,.96,abs(vLu.x*2.-1.)) * fl * .18;
      } else if (vK < 10.5) em = vec3(.5,.06,.02) * fl * smoothstep(.03,.058,vLP.y) * .8;
      else if (vK < 11.5) { float hy = clamp((vLP.y-.060)/.046, 0., 1.); em = mix(vec3(9.,6.,2.6), vec3(4.,1.3,.25), smoothstep(.15,.95,hy)) * fl * (1.-.6*smoothstep(.85,1.,hy)); }
      else if (vK < 12.5) {
        // 仰拍纸托：八瓣透光纹、烛心和外圈压金。
        float rad = length(vLP.xz)/.105, phi = atan(vLP.z,vLP.x);
        float lobe = .5+.5*cos(8.*phi);
        float line = 1.-smoothstep(.012,.055,abs(rad-.42-.31*lobe));
        float edge = smoothstep(.91,.99,vLu.y);
        em = fl*(vec3(1.,.39,.08)*(.13+.14*lobe+.42*line+.72*edge)
               + vec3(1.6,.96,.34)*exp(-rad*rad*6.));
      }`,
    late: 'outgoingLight *= 1. - .25*smoothstep(.6,1.,fr)*step(vK,6.5);' });
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false; sc.add(mesh);
  const L = { mesh, u, n, aP, aR, mat, hide: [] };
  if (o.glow) {   // 水面暖光：每盏下面一块平放的方片，加色混合
    const qg = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
    for (const k in pl.attributes) qg.setAttribute(k, pl.attributes[k]); qg.setIndex(pl.index); qg.setAttribute('aP', aP); qg.setAttribute('aR', aR); qg.instanceCount = n;
    const gm = X.smat({ transparent: true, add: true, depthWrite: false, u: { ...u },
      vs: MOTION + 'uniform float uLK; varying vec2 vUv; varying vec3 vWP; varying float vF; void main(){ vUv=uv; vec3 c=lnPos(uT); c.y = .012; float r = aP.w/.16*3.2; vec3 w = c + position*vec3(r,1.,r); vWP=w; vF = aR.z*uLK*(.92+.08*sin(uT*11.+aR.y*40.)); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
      fs: 'varying vec2 vUv; varying vec3 vWP; varying float vF; void main(){ vec2 q=vUv-.5; float r=length(q)*2.; float a=exp(-r*r*7.)*.55+exp(-r*r*40.)*.6; a*=smoothstep(1.,.8,r); gl_FragColor=vec4(vec3(1.,.55,.18)*a*vF*.55,1.); }' });
    const gmesh = new THREE.Mesh(qg, gm); gmesh.frustumCulled = false; gmesh.renderOrder = 5; sc.add(gmesh); L.glow = gmesh; L.hide.push(gmesh);
  }
  if (hi) { L.light = new THREE.PointLight(0xffa04a, 0, 9, 2); L.light.castShadow = false; sc.add(L.light); }
  L.set = (i, p) => { aP.setXYZW(i, p.x ?? 0, p.y ?? 0, p.z ?? 0, p.s ?? .16); aR.setXYZW(i, p.yaw ?? 0, p.seed ?? M.hash(i, 17), p.k ?? 1, p.tilt ?? .04); };
  L.commit = () => { aP.needsUpdate = true; aR.needsUpdate = true; };
  // 第 i 盏此刻火苗的世界坐标（和着色器 lnPos 同一公式，旋转忽略）
  L.pos = (i, t) => { const sd = aR.getY(i), s = aP.getW(i), f = u.uFlow.value, k = .8 + .4 * sd, wd = u.uWander.value;
    return [aP.getX(i) + f.x * t * k + Math.sin(t * .21 + sd * 40) * .35 * wd, aP.getY(i) + f.y * t * k + u.uRise.value * t * (.7 + .6 * sd) + .08 * s / .16, aP.getZ(i) + f.z * t * k + Math.cos(t * .17 + sd * 31) * .35 * wd]; };
  // 主角灯每帧：放好位置、点光源跟着火苗（光源压低到火苗上方 .2：原来高 .45 正在她头发高度，把黑发照成棕色）
  L.place = (p, t = 0) => { L.set(0, p); L.commit(); if (L.light) { const q = L.q = L.pos(0, t), k = (p.k ?? 1) * u.uLK.value; L.light.position.set(q[0], q[1] + .2, q[2]); L.light.intensity = 1.6 * k * (.92 + .08 * Math.sin(t * 11 + (p.seed ?? .3) * 40)); L.light.visible = k > .001; } };
  // 捧在胸前、贴近下巴的灯：光源在灯上下都会照爆头发或裙子。相机设好、渲染前调，把光源挪到火苗朝镜头一侧 d 米，正面照脸
  L.front = (cam, d = .3) => { if (!L.light || !L.q) return; const q = L.q, c = cam.position, dx = c.x - q[0], dz = c.z - q[2], r = Math.hypot(dx, dz) || 1; L.light.position.set(q[0] + dx / r * d, q[1] + .1, q[2] + dz / r * d); };
  return L;
};
// 单独一盏顺水漂：慢慢打着转、轻轻起伏摇晃
LN.float = (t, o = {}) => { const sd = o.seed ?? .37, vx = o.vx ?? 0, vz = o.vz ?? -.12, sp = o.spin ?? .35;
  const ease = o.t0 != null ? Math.max(0, t - o.t0) : t;   // t0 之前停在手里（不动），之后开始漂
  const x = (o.x ?? 0) + vx * ease + Math.sin(ease * .37 + sd * 9) * .06 * Math.min(1, ease), z = (o.z ?? 0) + vz * ease + Math.sin(ease * .29 + sd * 4) * .05 * Math.min(1, ease);
  return { x, z, y: o.y ?? -.006, yaw: (o.yaw ?? 0) + sp * ease + .25 * Math.sin(ease * .6 + sd * 3) * Math.min(1, ease), tilt: o.tilt ?? .035, s: o.s ?? .16, k: o.k ?? 1, seed: sd };
};
})();
