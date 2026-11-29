// kit.js —— 3D 底座：渲染器、后期链、材质（羊毛毡、木、纸、陶、玻璃、毛线）、通用小件。单位：厘米（微缩布景）。
// 画面只由 t 决定：这里只建东西，不存逐帧状态。
let THREE, R, GL, KIT = {};
let SS = 1;
async function kitSetup(M) {
  THREE = await import('three');
  const get = async (f, n) => (await import('three/addons/' + f))[n];
  const [EffectComposer, RenderPass, ShaderPass, OutputPass, UnrealBloomPass, BokehPass, RoundedBoxGeometry] = await Promise.all([
    get('postprocessing/EffectComposer.js', 'EffectComposer'), get('postprocessing/RenderPass.js', 'RenderPass'), get('postprocessing/ShaderPass.js', 'ShaderPass'),
    get('postprocessing/OutputPass.js', 'OutputPass'), get('postprocessing/UnrealBloomPass.js', 'UnrealBloomPass'), get('postprocessing/BokehPass.js', 'BokehPass'),
    get('geometries/RoundedBoxGeometry.js', 'RoundedBoxGeometry')]);
  Object.assign(KIT, { EffectComposer, RenderPass, ShaderPass, OutputPass, UnrealBloomPass, BokehPass, RoundedBoxGeometry });
  SS = M.SC < 2 ? 2 : 1;   // 预览（scale 0.5 / 1）也超采样一倍，边缘不出锯齿；出图、成片 scale=2 时 SS=1，仍是 3840×2160
  GL = document.createElement('canvas'); GL.width = M.W * M.SC * SS; GL.height = M.H * M.SC * SS;
  R = new THREE.WebGLRenderer({ canvas: GL, antialias: false, preserveDrawingBuffer: true, precision: 'highp', powerPreference: 'high-performance' });
  R.setPixelRatio(1); R.setSize(GL.width, GL.height, false);
  if (R.getContext().drawingBufferWidth !== GL.width) throw new Error(`WebGL 画布开不到 ${GL.width}×${GL.height}，画质会悄悄变低`);
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  KIT.rng = M.rng; KIT.hash = M.hash;
  KIT.merge = (await import('three/addons/utils/BufferGeometryUtils.js')).mergeGeometries;
  buildTextures(M);
}

// ---------- 程序纹理（setup 时画一次，种子固定） ----------
function canvasTex(w, h, draw, opt = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  if (opt.srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function buildTextures(M) {
  const r = M.rng(11);
  // 羊毛毡纤维：几万根细短弯纤维叠成的高度图
  KIT.feltBump = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); g.lineCap = 'round';
    for (let i = 0; i < 60000; i++) {
      const x = r() * w, y = r() * h, a = r() * Math.PI * 2, L = 6 + r() * 22, b = (r() - .5) * 1.4, v = r() < .5 ? 255 : 0;
      g.strokeStyle = `rgba(${v},${v},${v},${0.05 + r() * 0.09})`; g.lineWidth = 0.6 + r() * 1.1;
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a + b) * L * .5, y + Math.sin(a + b) * L * .5, x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke();
    }
    for (let i = 0; i < 900; i++) { const x = r() * w, y = r() * h, rr = 3 + r() * 10; const gr = g.createRadialGradient(x, y, 0, x, y, rr); const v = r() < .5 ? 255 : 0; gr.addColorStop(0, `rgba(${v},${v},${v},.08)`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
  });
  // 燕子翅膀：藏青毡底，一排排羽片的弧边（UV 就是翅膀平面上的厘米坐标：x 0..7.6，y -2..0.4）
  KIT.wingMap = canvasTex(1024, 512, (g, w, h) => {
    g.fillStyle = '#1b2650'; g.fillRect(0, 0, w, h);
    const X = (x) => x / 8 * w, Y = (y) => (1 - (y + 2.2) / 2.8) * h;
    for (let row = 0; row < 3; row++) for (let i = 0; i < 14; i++) {
      const x0 = .3 + i * .55 + row * .2, y0 = .2 - row * .7, len = 1.2 + row * .9 + (i / 14) * 1.2;
      g.strokeStyle = `rgba(150,170,230,${.10 + row * .05})`; g.lineWidth = 3;
      g.beginPath(); g.ellipse(X(x0 + .2), Y(y0 - len * .5), X(.32) , (len / 2.8) * h * .5, .35, 0, Math.PI * 2); g.stroke();
      g.fillStyle = `rgba(10,14,35,${.12 + row * .06})`; g.fill();
    }
    for (let i = 0; i < 9000; i++) { const x = r() * w, y = r() * h; g.fillStyle = `rgba(${r() < .5 ? '120,140,200' : '5,8,20'},${.05 + r() * .05})`; g.fillRect(x, y, 1 + r() * 3, 1); }
  }, { srgb: true });
  KIT.wingMap.repeat.set(1 / 8, 1 / 2.8); KIT.wingMap.offset.set(0, 2.2 / 2.8);
  // 围巾条纹：沿围巾长度方向的砖红 / 奶白
  KIT.stripeMap = canvasTex(512, 64, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#efe4d2' : '#a4382b'; g.fillRect(i * w / 8, 0, w / 8, h); } }, { srgb: true });
  // 木纹（巴沙木、旧木板）
  KIT.woodMap = canvasTex(1024, 1024, (g, w, h) => {
    for (let y = 0; y < h; y++) { const k = Math.sin(y * 0.045 + Math.sin(y * 0.011) * 3) * .5 + .5; const v = 150 + k * 40 + (r() - .5) * 14; g.fillStyle = `rgb(${v},${v * .72 | 0},${v * .5 | 0})`; g.fillRect(0, y, w, 1); }
    for (let i = 0; i < 3000; i++) { const y = r() * h, x = r() * w, L = 40 + r() * 300; g.strokeStyle = `rgba(60,35,20,${.04 + r() * .08})`; g.lineWidth = .5 + r() * 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + L, y + (r() - .5) * 3); g.stroke(); }
  }, { srgb: true });
  KIT.woodMap.wrapS = KIT.woodMap.wrapT = THREE.RepeatWrapping;
  // 纸：纤维、轻微起伏
  KIT.paperBump = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 25000; i++) { const x = r() * w, y = r() * h, a = r() * 6.28, L = 2 + r() * 9, v = r() < .5 ? 255 : 0; g.strokeStyle = `rgba(${v},${v},${v},${.04 + r() * .06})`; g.lineWidth = .5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); }
  });
  // 毛线针织：一行行 V 字
  KIT.knitBump = canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h); const cw = 32, ch = 32;
    for (let y = 0; y < h; y += ch) for (let x = 0; x < w; x += cw) for (const s of [-1, 1]) {
      const gr = g.createLinearGradient(x + cw / 2, y, x + cw / 2 + s * cw / 2, y); gr.addColorStop(0, '#666'); gr.addColorStop(.5, '#fff'); gr.addColorStop(1, '#333');
      g.save(); g.translate(x + cw / 2 + s * cw * .23, y + ch / 2); g.rotate(s * .5); g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, cw * .2, ch * .56, 0, 0, 6.28); g.fill(); g.restore();
    }
  });
}

// ---------- 材质 ----------
const C = (hex) => new THREE.Color(hex);
function felt(hex, o = {}) {   // 羊毛毡：粗糙 + 绒光（sheen）+ 纤维凹凸
  const m = new THREE.MeshPhysicalMaterial({ color: C(hex), roughness: .92, sheen: 1, sheenRoughness: .55, sheenColor: C(o.sheen || hex).lerp(C('#ffffff'), .35),
    bumpMap: KIT.feltBump, bumpScale: o.bump ?? 1.2, vertexColors: !!o.vc, ...o.m });
  if (o.rep) { m.bumpMap = KIT.feltBump.clone(); m.bumpMap.repeat.set(o.rep, o.rep); m.bumpMap.needsUpdate = true; }
  return m;
}
function wood(o = {}) { const map = KIT.woodMap.clone(); map.repeat.set(o.rx || 1, o.ry || 1); map.needsUpdate = true;
  return new THREE.MeshStandardMaterial({ map, color: C(o.tint || '#ffffff'), roughness: o.rough ?? .78, bumpMap: map, bumpScale: o.bump ?? .6 }); }
function paper(hex, o = {}) { const b = KIT.paperBump.clone(); b.repeat.set(o.rep || 1, o.rep || 1); b.needsUpdate = true;
  return new THREE.MeshStandardMaterial({ color: C(hex), roughness: .95, bumpMap: b, bumpScale: o.bump ?? .5, side: o.side ?? THREE.FrontSide, ...o.m }); }
function knit(hex, o = {}) { const b = KIT.knitBump.clone(); b.repeat.set(o.rx || 6, o.ry || 6); b.needsUpdate = true;
  let map = null; if (o.stripes) { map = KIT.stripeMap.clone(); map.repeat.set(o.stripes, 1); map.needsUpdate = true; }
  return new THREE.MeshPhysicalMaterial({ color: C(hex), map, roughness: .95, sheen: 1, sheenRoughness: .6, sheenColor: C(hex).lerp(C('#fff'), .4), bumpMap: b, bumpScale: o.bump ?? 2.5, vertexColors: !!o.vc }); }
function ceramic(hex, o = {}) { return new THREE.MeshPhysicalMaterial({ color: C(hex), roughness: o.rough ?? .35, clearcoat: 1, clearcoatRoughness: .08, ...o.m }); }
function bead(hex) {   // 玻璃珠（眼珠）：自己挂一张全黑的环境图，不映场景那张（屋里的窗、暖灯会在珠子里映成方块光晕，用户 11/27；材质上设 envMapIntensity 对场景环境图不起作用），只留灯打出来的圆高光
  if (!KIT.noEnv) { const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 4, 4); KIT.noEnv = new THREE.CubeTexture([c, c, c, c, c, c]); KIT.noEnv.needsUpdate = true; }
  const m = new THREE.MeshPhysicalMaterial({ color: C(hex), roughness: .08, clearcoat: 1, clearcoatRoughness: .02, metalness: 0, envMap: KIT.noEnv });
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(1.2));'); };   // 高光封顶：照样是白点，但亮不到让光晕（bloom）在低分辨率层上糊出方块、漫过眼皮
  m.customProgramCacheKey = () => 'beadClamp'; return m;
}

// 绒毛壳：同一几何体沿法线往外推 n 层，按三维噪声挖掉，外层越稀 → 轮廓毛茸茸
const SHELL_GLSL = `
uint hsh(uint x){ x ^= x >> 16; x *= 0x7feb352dU; x ^= x >> 15; x *= 0x846ca68bU; x ^= x >> 16; return x; }
float h3(ivec3 p){ return float(hsh(uint(p.x) * 73856093U ^ hsh(uint(p.y) * 19349663U ^ hsh(uint(p.z) * 83492791U)))) / 4294967295.0; }
float vn(vec3 p){ ivec3 i = ivec3(floor(p)); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h3(i), h3(i + ivec3(1,0,0)), f.x), mix(h3(i + ivec3(0,1,0)), h3(i + ivec3(1,1,0)), f.x), f.y),
             mix(mix(h3(i + ivec3(0,0,1)), h3(i + ivec3(1,0,1)), f.x), mix(h3(i + ivec3(0,1,1)), h3(i + ivec3(1,1,1)), f.x), f.y), f.z); }`;
// 毛壳在景深深度图里的材质：和颜色那遍一样往外推、一样镂空（不然伸出轮廓的绒毛拿到背后的深度，被当成远处一起虚掉，身上一圈重影）
const SHELL_DEPTH = new Map();
function shellDepthMat(k, len, d) {   // 深度按颜色那遍同样的透明度来写：只有颜色里不怎么透明（> 0.5）的毛才写深度。轮廓处淡掉的外层毛不写，景深就把那一圈当背景一起虚，
  // 不会在虚化里留下锐利的背景碎块（用户 11/28：手臂被白块盖住、轮廓锯齿）
  const key = k.toFixed(4) + '_' + len + '_' + d; if (SHELL_DEPTH.has(key)) return SHELL_DEPTH.get(key);
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, blending: THREE.NoBlending, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP, vDN, vVP;').replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${(k * len).toFixed(5)}; vOP = position;
      vec4 mvp = vec4(transformed, 1.0); vec3 nn = normal;
      #ifdef USE_INSTANCING
        mvp = instanceMatrix * mvp; nn = mat3(instanceMatrix) * nn;
      #endif
      vVP = -(modelViewMatrix * mvp).xyz; vDN = normalize(normalMatrix * nn);`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vOP, vDN, vVP;' + SHELL_GLSL).replace('#include <alphatest_fragment>', `#include <alphatest_fragment>
      vec3 q = vOP * ${(+d).toFixed(4)}; float f = vn(q) * .5 + vn(q * 2.7 + 7.1) * .3 + vn(q * 7.9 + 2.3) * .2, thr = ${(.32 + k * .62).toFixed(5)}, kk = ${k.toFixed(5)};
      float al = smoothstep(thr, thr + .08 + .28 * kk, f) * (1.0 - .55 * kk * kk) * mix(1.0, smoothstep(.06, .42, abs(dot(normalize(vDN), normalize(vVP)))), kk); if (al < .5) discard;`);
  };
  m.customProgramCacheKey = () => 'shellDepth2' + key; SHELL_DEPTH.set(key, m); return m;
}
function shellMats(base, n, density, len) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const k = (i + 1) / n, m = base.clone();
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uK = { value: k }; sh.uniforms.uLen = { value: len }; sh.uniforms.uD = { value: density };
      m.userData.sh = sh;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uK, uLen; varying vec3 vOP;')
        .replace('#include <begin_vertex>', 'vec3 transformed = position + normal * uK * uLen; vOP = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uK, uD; varying vec3 vOP;' + SHELL_GLSL)
        .replace('#include <alphatest_fragment>', `
          vec3 q = vOP * uD; float f = vn(q) * .5 + vn(q * 2.7 + 7.1) * .3 + vn(q * 7.9 + 2.3) * .2, thr = .32 + uK * .62;   // 加一层细纤维：毛是细绒，不是一块块的斑（用户 11/28：暗处一身黑斑）
          float al = smoothstep(thr, thr + .08 + .28 * uK, f) * (1.0 - .55 * uK * uK); al *= mix(1.0, smoothstep(.06, .42, abs(dot(normalize(vNormal), normalize(vViewPosition)))), uK);   // 轮廓处外层壳是侧着看的，一层层叠成台阶：越靠外越淡掉（用户 11/27 仍嫌锯齿）
          if (al < .03) discard; diffuseColor.a *= al;   // 阈值附近一条渐变带：轮廓上伸出来的是半透明的细绒，不是硬边的碎块（用户 11/27 嫌锯齿）
          diffuseColor.rgb *= mix(.82, 1.03, uK);`);
    };
    m.customProgramCacheKey = () => 'shell' + i + '_' + n + '_' + len + '_' + density;
    m.bumpMap = null; m.transparent = true; m.userData.shellDepth = shellDepthMat(k, len, density); out.push(m);   // 半透明按里层到外层的顺序画（同一物体的壳同距离，按加入顺序），照样写深度
  }
  return out;
}
// 带绒毛的网格：主体 + n 层壳（壳不投影）
function fuzzy(geo, mat, o = {}) {
  const g = new THREE.Group(), body = new THREE.Mesh(geo, mat); body.castShadow = body.receiveShadow = true; g.add(body);
  const n = o.n ?? 10, len = o.len ?? .12;
  for (const m of shellMats(mat, n, o.density ?? 9, len)) { const s = new THREE.Mesh(geo, m); s.receiveShadow = true; s.userData.shellDepth = m.userData.shellDepth; g.add(s); }
  g.userData.body = body; return g;
}

// ---------- 几何小工具 ----------
// 变形球：f(v, n) 在单位球上改点（v 是球面点，返回新位置）
function blob(seg, f) {
  const g = new THREE.SphereGeometry(1, seg * 2, seg); const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = v.clone(); f(v, n); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals(); return g;
}
function paintVerts(g, fn) {   // 顶点色：fn(position, normal) → Color
  const p = g.attributes.position, n = g.attributes.normal, col = new Float32Array(p.count * 3), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(n, i); const c = fn(a, b); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
function tube(pts, r0, r1, seg = 48, rad = 16) {   // 渐细的管子（胳膊、尾巴、胡须）
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, seg, 1, rad, false); const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i <= seg; i++) { const u = i / seg, rr = typeof r0 === 'function' ? r0(u) : r0 + (r1 - r0) * u, c = curve.getPointAt(u);
    for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j; p.setXYZ(k, c.x + n.getX(k) * rr, c.y + n.getY(k) * rr, c.z + n.getZ(k) * rr); } }
  // 两头封口：用小球盖
  g.computeVertexNormals(); return g;
}
const smooth01 = (x) => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);

// ---------- 世界：场景 + 相机 + 后期链 ----------
// UnrealBloom 自带的模糊核：标准差等于核半径、又正好截在 1 个标准差，权重几乎是平的，等于方框模糊，横竖各一遍 → 小亮点的光晕成了方块（用户 11/27）。
// 换成截到 2.5σ 的真高斯，核放大，让每层的模糊范围和原来差不多；另外画边上的亮部渐弱
function roundBloom(b) {
  [5, 8, 11, 14, 17].forEach((r, i) => { const old = b.separableBlurMaterials[i], m = b.getSeperableBlurMaterial(r), sg = r / 2.5;
    m.uniforms.gaussianCoefficients.value = Array.from({ length: r }, (_, k) => Math.exp(-.5 * k * k / (sg * sg))); m.uniforms.invSize.value.copy(old.uniforms.invSize.value); old.dispose(); b.separableBlurMaterials[i] = m; });
  const hp = b.materialHighPassFilter, g0 = 'gl_FragColor = mix( outputColor, texel, alpha );'; if (!hp.fragmentShader.includes(g0)) throw new Error('roundBloom: 高光提取着色器变了');
  hp.fragmentShader = hp.fragmentShader.replace(g0, 'alpha *= smoothstep(0., .09, min(vUv.y, 1. - vUv.y)) * smoothstep(0., .05, min(vUv.x, 1. - vUv.x));\n' + g0); hp.needsUpdate = true;   // 离画边 1/11 以内的亮部渐弱再进光晕：亮东西（蜡烛）随镜头从画边进来时光晕慢慢长出来，不一帧铺开（审片 133.7s 闪）
}
function makeWorld(o = {}) {
  const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(o.fov || 32, 16 / 9, o.near ?? 0.5, 4000), fx = new KIT.EffectComposer(R);
  fx.setPixelRatio(1); fx.setSize(GL.width, GL.height);
  fx.addPass(new KIT.RenderPass(sc, cam));
  const bokeh = new KIT.BokehPass(sc, cam, { focus: 30, aperture: 0, maxblur: 1 }); lensDof(bokeh, sc); fx.addPass(bokeh);
  const bloom = new KIT.UnrealBloomPass(new THREE.Vector2(GL.width, GL.height), o.bloom ?? .35, .6, .82); roundBloom(bloom); fx.addPass(bloom);
  fx.addPass(new KIT.OutputPass());
  const grade = new KIT.ShaderPass(GRADE); fx.addPass(grade);
  return { sc, cam, fx, bokeh, bloom, grade, tone: o.tone ?? THREE.AgXToneMapping, exposure: o.exposure ?? 1 };
}
// 调色 + 镜头瑕疵（sRGB 空间）：暗部偏冷亮部偏暖、轻微色散、桶形畸变、暗角
const GRADE = {
  uniforms: { tDiffuse: { value: null }, uLift: { value: [0.0, 0.004, 0.012] }, uGain: { value: [1.0, 0.985, 0.96] }, uCA: { value: 0.0012 }, uVig: { value: .32 }, uSat: { value: .92 } },
  vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 uLift, uGain; uniform float uCA, uVig, uSat; varying vec2 vUv;
  void main(){
    vec2 d = vUv - .5; float r2 = dot(d * vec2(1.7778, 1.0), d * vec2(1.7778, 1.0));
    vec2 uv = .5 + d * (1.0 - .018 * r2);
    vec3 c; c.r = texture2D(tDiffuse, .5 + (uv - .5) * (1.0 + uCA)).r; c.g = texture2D(tDiffuse, uv).g; c.b = texture2D(tDiffuse, .5 + (uv - .5) * (1.0 - uCA)).b;
    float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, uSat);
    c = uLift + c * (uGain - uLift);
    c *= mix(1.0, 1.0 - uVig, smoothstep(.15, 1.25, r2));
    gl_FragColor = vec4(c, 1.0);
  }`,
};
// 景深：沿用 BokehPass 渲深度的那一半，合成换成自己的——黄金角圆盘 56 采样，按各采样点自己的弥散圆加权（前景虚影能盖到身后清楚的东西上）。
// focus = 对焦距离（厘米），aperture = 无穷远处的弥散圆半径（按 3840 宽的像素），maxblur = 弥散圆上限（像素）。
// 透明的东西（雾玻璃、雪、热气）登记进 sc.userData.noDepth，不写深度，不然窗外的背景板会被当成和玻璃一样近。
function lensDof(bokeh, sc) {
  sc.userData.noDepth = []; bokeh.materialDepth.side = THREE.DoubleSide;   // 双面的薄片（纸蝴蝶、花瓣）背面也要写深度，不然背面那半被当成远处一起虚掉
  const m = bokeh.materialBokeh; m.uniforms.uPx = { value: new THREE.Vector2(1 / GL.width, 1 / GL.height) }; m.uniforms.uJit = { value: 0 }; m.uniforms.uMin = { value: 1.2 };
  m.fragmentShader = `#include <common>
#include <packing>
varying vec2 vUv; uniform sampler2D tColor, tDepth; uniform float maxblur, aperture, nearClip, farClip, focus, uJit, uMin; uniform vec2 uPx;
float vz(vec2 uv){ return -perspectiveDepthToViewZ(unpackRGBAToDepth(texture2D(tDepth, uv)), nearClip, farClip); }
float coc(float z){ return max(uMin, min(maxblur, aperture * abs(z - focus) / max(z, 1e-3))); }   // uMin：最小 1.2 个渲染像素的柔化，等于抗锯齿（毛壳镂空的碎点、轮廓的台阶，用户 11/27 嫌锯齿）
void main(){
  vec3 c0 = texture2D(tColor, vUv).rgb; if (aperture <= 0.0) { gl_FragColor = vec4(c0, 1.0); return; }
  float zc = vz(vUv), cc = coc(zc), R = cc;
  float rot0 = uJit * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2831853;
  for (int i = 0; i < 16; i++){ float a = float(i) * .3927 + rot0, rr = maxblur * (mod(float(i), 2.0) < .5 ? .3 : .7); vec2 o = vec2(cos(a), sin(a)) * rr * uPx; float z = vz(vUv + o), cz = coc(z); if (z < zc - 1.0 && cz > rr) R = max(R, cz * .9); }   // 前景虚影只有真盖得到这里才扩大（原来没查，旁边更近的口鼻把胳膊混成一块块奶白三角，用户 11/28）
  vec3 acc = c0; float wt = 1.0; float rot = uJit * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2831853;
  for (int i = 0; i < 56; i++){
    float r = sqrt((float(i) + .5) / 56.0), a = float(i) * 2.39996323 + rot;
    vec2 uv = vUv + vec2(cos(a), sin(a)) * r * R * uPx;
    float z = vz(uv), cs = coc(z), d = r * R;
    float w = z < zc - 1.0 ? smoothstep(d - 2.0, d + 2.0, cs) : smoothstep(d - 2.0, d + 2.0, min(cs, cc));
    acc += texture2D(tColor, uv).rgb * w; wt += w;
  }
  gl_FragColor = vec4(acc / wt, 1.0);
}`;
  m.needsUpdate = true;
  // 照 BokehPass.render 写，只是深度那遍不用 overrideMaterial：每个物体换成深度材质，毛壳换成自己那层的（shellDepthMat）；noDepth 里的透明东西不写深度
  const md = bokeh.materialDepth, oc = new THREE.Color();
  bokeh.render = (r, wb, rb) => {
    const hid = sc.userData.noDepth.filter(o => o.visible); sc.traverseVisible(o => { if (o.userData.noDepth === true) hid.push(o); }); hid.forEach(o => o.visible = false);   // 物体自己标了 noDepth 的（胡须）也不写深度
    const sw = []; sc.traverseVisible(o => { if (o.isMesh || o.isPoints || o.isLine) { sw.push(o, o.material); o.material = o.userData.shellDepth || md; } });
    r.getClearColor(oc); const oa = r.getClearAlpha(), ac = r.autoClear; r.autoClear = false; r.setClearColor(0xffffff); r.setClearAlpha(1);
    r.setRenderTarget(bokeh.renderTargetDepth); r.clear(); r.render(sc, bokeh.camera);
    for (let i = 0; i < sw.length; i += 2) sw[i].material = sw[i + 1]; hid.forEach(o => o.visible = true);
    const u = bokeh.uniforms; u.tColor.value = rb.texture; u.nearClip.value = bokeh.camera.near; u.farClip.value = bokeh.camera.far;
    if (bokeh.renderToScreen) { r.setRenderTarget(null); bokeh.fsQuad.render(r); } else { r.setRenderTarget(wb); r.clear(); bokeh.fsQuad.render(r); }
    r.setClearColor(oc); r.setClearAlpha(oa); r.autoClear = ac;
  };
}
function paint(ctx, M, w) {
  R.toneMapping = w.tone; R.toneMappingExposure = w.exposure; w.fx.render(); R.getContext().finish();
  ctx.imageSmoothingQuality = 'high'; ctx.drawImage(GL, 0, 0, M.W, M.H);
}
function focusOn(w, dist, ap = 40, maxblur = 70) { const u = w.bokeh.uniforms, f = GL.width / 3840; u.focus.value = dist; u.aperture.value = ap * f * .5; u.maxblur.value = maxblur * f * .65; }   // 弥散圆按 3840 宽写，预览画布小时等比缩；各镜写的光圈统一 ×0.5、上限 ×0.65：原来虚得太重，整屏只剩主角清楚，显得画质差（用户 11/28）
