// spring.js —— 回忆世界 SPRING（第 9–11 句）：毛毡花田（雏菊、郁金香、葡萄风信子、草丛）、远山、棉花云、斜阳和光柱、开花的树枝、纸蝴蝶。单位厘米。
let SP, BF, BIRD;
const SPRING = { tree: [64, -58] };
const gh = (x, z) => 2.2 * Math.sin(x * .012 + 1) * Math.cos(z * .010) + 1.2 * Math.sin(x * .031) * Math.sin(z * .027);   // 花田地面高度
const MX = (p = [0, 0, 0], r = [0, 0, 0], s = 1, ord = 'YXZ') => new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r, ord)), new THREE.Vector3(...(typeof s === 'number' ? [s, s, s] : s)));
function part(g, col, m) {   // 拼零件：去索引、按零件自己的坐标上顶点色、再摆到位
  g = g.index ? g.toNonIndexed() : g; paintVerts(g, typeof col === 'function' ? col : () => C(col));
  if (m) g.applyMatrix4(m);
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
  return g;
}
const leafG = (w, L) => blob(10, (v) => { v.x *= w; v.y *= .07; v.z *= L; v.y += .22 * (v.z / L) ** 2; });
function daisyG(tip) {
  const H = 12, gs = [part(tube([[0, 0, 0], [.35, H * .45, .1], [.12, H * .8, .25], [0, H, .3]], .2, .13, 24, 8), '#6b9446')];
  for (const s of [-1, 1]) gs.push(part(leafG(.5, 1.7), '#78a552', MX([s * .9, 1.6 + (s > 0 ? 1.4 : 0), 0], [-.75, s * 1.4 + .3, 0])));
  const hm = MX([0, H, .3], [.45, 0, 0]);
  gs.push(part(blob(16, (v) => { v.x *= .82; v.z *= .82; v.y = v.y * .42 + .12; }), (p, n) => C('#f2b532').lerp(C('#b9791c'), smooth01(-n.y * 1.5)), hm));
  for (let i = 0; i < 13; i++) { const a = i / 13 * Math.PI * 2 + (i % 2) * .08;
    gs.push(part(blob(10, (v) => { v.x *= .34; v.y *= .07; v.z *= 1.15; v.y += .18 * (v.z / 1.15) ** 2; }), (p) => C('#f9f4ea').lerp(C(tip), smooth01((p.z - .1) / 1.0) * .9),
      hm.clone().multiply(MX([Math.sin(a) * 1.85, .02 + (i % 2) * .05, Math.cos(a) * 1.85], [-.14, a, 0])))); }
  const g = KIT.merge(gs); g.userData.head = hm; return g;
}
function tulipG(col, base) {
  const H = 14, gs = [part(tube([[0, 0, 0], [.3, H * .5, 0], [0, H, 0]], .24, .18, 24, 8), '#69964a')];
  for (const a of [.4, 2.6]) gs.push(part(leafG(.75, 3.6), '#7aa554', MX([Math.sin(a) * .5, 3.4, Math.cos(a) * .5], [-1.05, a, 0])));
  for (let i = 0; i < 6; i++) { const inner = i % 2, a = i / 6 * Math.PI * 2, rr = inner ? .42 : .62;
    gs.push(part(blob(14, (v) => { v.x *= .95; v.y *= 1.8; v.z *= .42; if (v.z < 0) v.z *= .5; }),
      (p) => C(base).lerp(C(col), smooth01((p.y + 1.6) / 1.9)).lerp(C('#fff3e6'), smooth01((p.y - 1.35) / .5) * .35), MX([Math.sin(a) * rr, H + 1.45, Math.cos(a) * rr], [inner ? .08 : .2, a, 0]))); }
  return KIT.merge(gs);
}
function hyacG() {
  const H = 8, gs = [part(tube([[0, 0, 0], [.15, H * .6, 0], [0, H, 0]], .17, .14, 16, 6), '#5c8a46')];
  for (let i = 0; i < 3; i++) { const a = i * 2.1; gs.push(part(leafG(.32, 2.6), '#6e9c50', MX([Math.sin(a) * .3, 2.4, Math.cos(a) * .3], [-1.2, a, 0]))); }
  for (let i = 0; i < 26; i++) { const k = i / 25, a = i * 2.4, rr = .72 * (1 - k) + .18, y = H - .4 + k * 3.4;
    gs.push(part(blob(8, (v) => { v.y *= 1.2; }), (p, n) => C('#4a4cae').lerp(C('#9fa8f0'), k * .8 + .2 * smooth01(n.y)), MX([Math.cos(a) * rr, y, Math.sin(a) * rr], [0, 0, 0], .36 - k * .14))); }
  return KIT.merge(gs);
}
function blossomG() {   // 樱花：五瓣，花心深一点
  const gs = [];
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; gs.push(part(blob(10, (v) => { v.x *= .5; v.y *= .08; v.z *= .55; v.y += .06 * (v.z / .55 + 1) ** 2; }),
    (p) => C('#fbe3e7').lerp(C('#e88aa0'), smooth01((-p.z + .1) / .6) * .75), MX([Math.sin(a) * .5, 0, Math.cos(a) * .5], [-.25, a, 0]))); }
  gs.push(part(blob(8, (v) => { v.y *= .5; }), '#d9a03a', MX([0, .08, 0], [0, 0, 0], .22)));
  return KIT.merge(gs);
}
function bladeG() { const g = new THREE.PlaneGeometry(.36, 1, 1, 5); g.translate(0, .5, 0); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setX(i, p.getX(i) * (1 - y * .88)); p.setZ(i, y * y * .3); } g.computeVertexNormals();
  return part(g, (q) => C('#43703a').lerp(C('#a8d077'), q.y ** .8)); }
const SPwind = (x, z, t) => .35 + .65 * (.5 + .5 * Math.sin(t * 1.25 - x * .035 - z * .012)) * (.6 + .4 * Math.sin(t * .37 + 1));   // 一阵阵风沿 +x 吹过花田
function field(geo, mat, list, o = {}) {   // 一种花一个 InstancedMesh（毛壳共用同一份矩阵）；set(t) 按风摆
  const n = list.length, G = new THREE.Group(), body = new THREE.InstancedMesh(geo, mat, n), meshes = [body];
  body.castShadow = o.shadow ?? true; body.receiveShadow = true;
  if (o.fur) for (const m of shellMats(mat, o.fur, o.density ?? 12, o.len ?? .05)) { const s = new THREE.InstancedMesh(geo, m, n); s.instanceMatrix = body.instanceMatrix; s.receiveShadow = true; meshes.push(s); }
  for (const m of meshes) { m.frustumCulled = false; G.add(m); }
  const e = new THREE.Euler(0, 0, 0, 'ZXY'), q = new THREE.Quaternion(), v = new THREE.Vector3(), sc = new THREE.Vector3(), mx = new THREE.Matrix4();
  G.userData.set = (t, wind = 1) => { for (let i = 0; i < n; i++) { const f = list[i], w = SPwind(f.x, f.z, t) * wind * (f.flex ?? 1);
      e.set(f.tx + .05 * w * Math.sin(t * 1.7 + f.ph), f.ry, f.tz - .16 * w - .03 * Math.sin(t * 2.3 + f.ph) * wind);
      q.setFromEuler(e); v.set(f.x, f.y, f.z); sc.set(f.sx ?? f.s, f.s, f.sx ?? f.s); mx.compose(v, q, sc); body.setMatrixAt(i, mx); }
    body.instanceMatrix.needsUpdate = true; };
  G.userData.set(0); return G;
}
function groundMapTex() {   // 花田的底色：几片深浅不一的绿 + 远处看成色点的小花
  const r = KIT.rng(41);
  return canvasTex(2048, 2048, (g, w, h) => {
    g.fillStyle = '#7fae55'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { const x = r() * w, y = r() * h, rr = 40 + r() * 220, c = ['#a7c96a', '#5f8f45', '#93bb5e', '#6e9a4c', '#b8cf74'][Math.floor(r() * 5)];
      const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, c + '88'); gr.addColorStop(1, c + '00'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); }
    for (let i = 0; i < 26000; i++) { const x = r() * w, y = r() * h, c = ['#fbf6ec', '#f3b7c4', '#f2c64a', '#8e90e0', '#f7d2a0'][Math.floor(r() * r() * 5)];
      g.fillStyle = c; g.globalAlpha = .55 + r() * .45; g.beginPath(); g.arc(x, y, .8 + r() * 1.6, 0, 6.28); g.fill(); }
    g.globalAlpha = 1;
  }, { srgb: true });
}
function wingTex() {   // 纸蝴蝶的翅膀：水彩晕开的粉、桃、奶黄，深梅色外缘带白点，翅脉，后翅一只眼斑（UV = 翅膀平面上的厘米坐标）
  const r = KIT.rng(53), sh = wingShape(), pts = sh.getPoints(80);
  const t = canvasTex(1024, 1536, (g, w, h) => {
    const X = (x) => x / 3.2 * w, Y = (y) => (1 - (y + 2.6) / 4.8) * h, path = () => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(X(p.x), Y(p.y)) : g.moveTo(X(p.x), Y(p.y))); g.closePath(); };
    g.fillStyle = '#f4b9c4'; g.fillRect(0, 0, w, h); g.save(); path(); g.clip();
    const gr = g.createRadialGradient(X(0), Y(-.1), 0, X(0), Y(-.1), X(3.3)); gr.addColorStop(0, '#e98ea4'); gr.addColorStop(.45, '#f5b4b0'); gr.addColorStop(.8, '#f8d3a2'); gr.addColorStop(1, '#f9e2b0');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 380; i++) { const x = r() * w, y = r() * h, rr = 8 + r() * 60; g.fillStyle = ['#e58aa0', '#f7c98e', '#fbe7c4', '#ee9fa8'][Math.floor(r() * 4)]; g.globalAlpha = .05 + r() * .06; g.beginPath(); g.arc(x, y, rr, 0, 6.28); g.fill(); }
    g.globalAlpha = .5; g.strokeStyle = '#8a3f55'; g.lineCap = 'round';
    for (let i = 4; i < pts.length - 4; i += 6) { const p = pts[i]; g.lineWidth = 2.2 + r() * 1.5; g.beginPath(); g.moveTo(X(.05), Y(-.05)); g.quadraticCurveTo(X(p.x * .45), Y(p.y * .62 - .05), X(p.x), Y(p.y)); g.stroke(); }
    g.globalAlpha = 1; g.lineJoin = 'round'; g.strokeStyle = '#4e2638'; g.lineWidth = X(.46); path(); g.stroke();
    g.fillStyle = '#fff3e2';
    for (let i = 2; i < pts.length - 2; i += 3) { const p = pts[i], q = new THREE.Vector2(.05, -.1).sub(p).normalize().multiplyScalar(.1); if (p.x < .4) continue; g.beginPath(); g.arc(X(p.x + q.x), Y(p.y + q.y), 4 + r() * 3, 0, 6.28); g.fill(); }
    for (const [x, y, k] of [[1.4, -1.45, 1], [2.25, 1.25, .6]]) { for (const [rr, c] of [[.34, '#34478e'], [.22, '#fbe9c6'], [.12, '#2a1d2a']]) { g.fillStyle = c; g.beginPath(); g.arc(X(x), Y(y), X(rr * k), 0, 6.28); g.fill(); }
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(X(x - .04 * k), Y(y + .05 * k), X(.035 * k), 0, 6.28); g.fill(); }
    const rg = g.createRadialGradient(X(0), Y(-.1), 0, X(0), Y(-.1), X(.8)); rg.addColorStop(0, 'rgba(110,60,60,.55)'); rg.addColorStop(1, 'rgba(110,60,60,0)'); g.fillStyle = rg; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 14000; i++) { const v = r() < .5 ? 255 : 90; g.fillStyle = `rgba(${v},${v},${v},${.03 + r() * .05})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1); }
    g.restore();
  }, { srgb: true });
  t.repeat.set(1 / 3.2, 1 / 4.8); t.offset.set(0, 2.6 / 4.8); return t;
}
function wingShape() {
  const s = new THREE.Shape(); s.moveTo(.05, .55);
  s.bezierCurveTo(.9, 1.5, 2.0, 2.05, 3.0, 1.95); s.bezierCurveTo(3.15, 1.3, 2.95, .45, 2.6, .05); s.quadraticCurveTo(2.1, -.25, 1.7, -.3);
  s.bezierCurveTo(2.3, -.6, 2.4, -1.35, 2.0, -1.75); s.bezierCurveTo(1.75, -2.05, 1.5, -2.5, 1.25, -2.55); s.bezierCurveTo(1.0, -2.3, .55, -1.9, .3, -1.2);
  s.quadraticCurveTo(.1, -.8, .05, -.6); s.lineTo(.05, .55); return s;
}
// 纸蝴蝶的右翅：镜像放在物体上（渲染器会翻正反面）；在几何体上翻会把光照反过来
function paperButterfly() {   // 纸蝴蝶：两片卡纸翅（尖端微翘）+ 毡身子 + 铁丝触角。set(angle)：0 平展，1.45 合起；uSat/uTint：冻住时褪色
  const G = new THREE.Group(), U = { uSat: { value: 1 }, uTint: { value: C('#ffffff') }, uIce: { value: 0 } };
  const wg = new THREE.ShapeGeometry(wingShape(), 40); wg.rotateX(Math.PI / 2);
  { const p = wg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, .05 * x * x + .03 * Math.sin(z * 1.6)); } wg.computeVertexNormals(); }
  const wt = wingTex(), wm = paper('#ffffff', { side: THREE.DoubleSide, bump: .25, m: { map: wt, emissive: C('#ffffff'), emissiveMap: wt, emissiveIntensity: 0 } });   // 逆光时纸透光：emissiveIntensity 每镜给
  wm.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSat, uIce; uniform vec3 uTint;' + SHELL_GLSL)
      .replace('#include <map_fragment>', '#include <map_fragment>\n{ float l = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722)); diffuseColor.rgb = mix(vec3(l) * uTint, diffuseColor.rgb, uSat);\n  float fz = vn(vec3(vMapUv * vec2(14.0, 21.0), 2.0));\n  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.86, .92, 1.0), uIce * (.55 + .3 * smoothstep(.3, .8, fz))); }'); };   // uIce：冻住时整片蒙一层均匀的白霜、带很淡的大块浓淡（原来高频噪点硬阈值，深色翅边上成一圈黑白脏点，审片 11/28）
  const wings = [];
  for (const sd of [1, -1]) { const w = new THREE.Group(); w.position.set(sd * .16, .06, 0); const m = new THREE.Mesh(wg, wm); if (sd < 0) m.scale.x = -1; m.castShadow = true; m.receiveShadow = true; w.add(m); G.add(w); wings.push([w, sd]); }
  const bm = felt('#3d2b2e', { sheen: '#8a6a5a' });
  G.add(fuzzy(blob(16, (v) => { v.x *= .24; v.y *= .24; v.z *= 1.25; if (v.z < 0) { v.x *= .8; v.y *= .8; } }), bm, { n: 4, len: .07, density: 20 }));
  const hd = new THREE.Mesh(new THREE.SphereGeometry(.27, 16, 12), bm); hd.position.set(0, .04, 1.36); G.add(hd);
  const wire = new THREE.MeshStandardMaterial({ color: C('#2a1d1d'), roughness: .5, metalness: .3 });
  for (const sd of [-1, 1]) { G.add(new THREE.Mesh(tube([[sd * .08, .15, 1.5], [sd * .32, .8, 2.3], [sd * .52, 1.12, 3.0]], .025, .02, 16, 5), wire));
    const tip = new THREE.Mesh(new THREE.SphereGeometry(.075, 10, 8), wire); tip.position.set(sd * .53, 1.13, 3.02); G.add(tip);
    const e = new THREE.Mesh(new THREE.SphereGeometry(.09, 10, 8), bead('#0a0606')); e.position.set(sd * .19, .12, 1.48); G.add(e); }
  G.userData.set = (a) => { for (const [w, sd] of wings) w.rotation.z = sd * a; };
  G.userData.U = U; G.userData.wm = wm; G.userData.set(.2); return G;
}
function sunBeamMat(seed) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
    uniforms: { uA: { value: 0 }, uT: { value: 0 }, uCol: { value: C('#ffd9a0') }, uS: { value: seed } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: SHELL_GLSL + `uniform float uA, uT, uS; uniform vec3 uCol; varying vec2 vUv;
      void main(){ float x = vUv.x * 2.0 - 1.0, w = exp(-x * x * 4.5), along = smoothstep(0.0, .3, vUv.y) * smoothstep(1.0, .5, vUv.y);
        float n = vn(vec3(vUv.x * 3.0 + uS * 7.0, vUv.y * 1.5 - uT * .08, uT * .15 + uS));
        gl_FragColor = vec4(uCol, w * along * (.4 + .6 * n) * uA); }` });
}
function blossomTree() {   // 开花的树：毡树干 + 一根横伸的枝（她和燕子坐在上面）+ 一团团樱花
  const G = new THREE.Group(), r = KIT.rng(61), bark = felt('#6e4a34', { sheen: '#a07a5a' });
  G.add(fuzzy(tube([[0, -2, 0], [1.5, 10, .5], [0, 20, -1], [2, 30, 0], [1, 42, 1]], (u) => 3.6 - 1.8 * u, 0, 40, 14), bark, { n: 5, len: .12, density: 6 }));
  const bp = [[1.2, 24, 0], [10, 25.6, 1.4], [22, 27.2, 1], [34, 29.6, -1], [47, 33.5, 0]].map(p => new THREE.Vector3(...p)), curve = new THREE.CatmullRomCurve3(bp), brR = (u) => 1.75 - 1.1 * u;
  G.add(fuzzy(tube(bp.map(p => p.toArray()), brR, 0, 60, 14), bark, { n: 5, len: .1, density: 7 }));
  const up = [[[1, 40, 1], [-6, 52, -3], [-12, 60, -2]], [[1.5, 38, 1], [9, 50, 2], [14, 58, -2]], [[1, 41, 1], [2, 55, 6], [-2, 64, 4]]];
  for (const u of up) G.add(new THREE.Mesh(tube(u, (k) => 1.5 - 1.1 * k, 0, 20, 10), bark));
  const twigs = [], spots = [];
  for (let i = 0; i < 9; i++) { const u = .55 + i * .05, p = curve.getPointAt(Math.min(u, 1)), a = (r() - .5) * 2.2, L = 4 + r() * 6;
    const end = p.clone().add(new THREE.Vector3(Math.sin(a) * L * .6 + L * .3, L * (.4 + r() * .5), Math.cos(a) * L * .6)); twigs.push([p, end]);
    G.add(new THREE.Mesh(tube([p.toArray(), p.clone().lerp(end, .5).add(new THREE.Vector3(0, .5, 0)).toArray(), end.toArray()], .45, .15, 10, 6), bark)); spots.push([end, 3.2]); }
  for (const u of up) spots.push([new THREE.Vector3(...u[2]), 9], [new THREE.Vector3(...u[1]), 7]);
  spots.push([new THREE.Vector3(-4, 46, 0), 8], [new THREE.Vector3(6, 47, -3), 8], [curve.getPointAt(1), 4]);
  const list = [], seat = [curve.getPointAt(.3), curve.getPointAt(.43)];
  for (const [c, R] of spots) for (let k = 0; k < (R > 5 ? 120 : 40); k++) {
    const d = new THREE.Vector3(r() - .5, r() - .5, r() - .5).normalize().multiplyScalar(R * Math.cbrt(r())), p = c.clone().add(d);
    if (seat.some(s => s.distanceTo(p) < 7)) continue;
    list.push({ x: p.x, y: p.y, z: p.z, ry: r() * 6.28, tx: (r() - .5) * 2.4, tz: (r() - .5) * 2.4, s: .7 + r() * .45, ph: r() * 6.28, flex: .6 }); }
  const bl = field(blossomG(), felt('#ffffff', { vc: true, sheen: '#ffd6de', m: { side: THREE.DoubleSide } }), list, { fur: 2, len: .03, density: 20 }); G.add(bl);
  G.userData = { curve, brR, blossoms: bl }; return G;
}
async function buildSpring() {
  const W = makeWorld({ fov: 32, bloom: .16, exposure: .78, tone: THREE.ACESFilmicToneMapping }); const sc = W.sc; SP = W; W.bokeh.materialBokeh.uniforms.uJit.value = 1; W.grade.uniforms.uSat.value = 1.16;   // 白天用 ACES：比 AgX 对比、饱和高，春天不发灰
  sc.fog = new THREE.Fog(C('#eaeadc'), 300, 2600);
  W.sunDir = new THREE.Vector3(.6, .5, .55).normalize();   // 花田那两镜顺光（太阳在镜头右后方）；树枝那镜单独改成逆光
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2000, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTop: { value: C('#6aa2da') }, uHor: { value: C('#f1e0c4') }, uSun: { value: W.sunDir }, uSunC: { value: C('#ffd59a') } },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uTop, uHor, uSun, uSunC; varying vec3 vD;
      void main(){ vec3 d = normalize(vD); float h = clamp(d.y, 0.0, 1.0), s = max(dot(d, uSun), 0.0);
        vec3 c = mix(uHor, uTop, pow(h, .5)) + uSunC * (pow(s, 8.0) * .18 + pow(s, 120.0) * .5 + smoothstep(.99955, .9998, s) * 7.0);
        gl_FragColor = vec4(c, 1.0); }` }));
  sky.renderOrder = -10; sc.add(sky); W.sky = sky;
  // 地：起伏的毛毡，远处慢慢翘起来接远山
  const gg = new THREE.PlaneGeometry(1600, 1600, 240, 240); gg.rotateX(-Math.PI / 2);
  { const p = gg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, gh(x, z) + Math.max(0, Math.hypot(x, z) - 320) ** 1.5 * .02); } gg.computeVertexNormals(); }
  const gm = felt('#ffffff', { rep: 60, bump: 1.4, m: { map: groundMapTex() } });
  const ground = fuzzy(gg, gm, { n: 3, len: .3, density: 2.2 }); ground.userData.body.castShadow = false; sc.add(ground);
  // 远山（三层，越远越蓝越淡）和山上的毡树
  const r = KIT.rng(71);
  for (let i = 0; i < 12; i++) { const a = Math.PI - 1.5 + i * .27 + r() * .1, D = 560 + (i % 3) * 170 + r() * 80, R = 200 + r() * 150;
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), felt(['#5f9a48', '#77a866', '#8fb49a'][i % 3], { bump: 2, rep: 8 }));
    m.scale.set(R, R * (.15 + r() * .09), R * .7); m.position.set(Math.sin(a) * D, -R * .06, Math.cos(a) * D); m.receiveShadow = true; sc.add(m); }
  const treeG = KIT.merge([part(new THREE.CylinderGeometry(.5, .8, 6, 8), '#6a4a34', MX([0, 3, 0])), ...[[0, 9, 0, 4.2], [-2.4, 7.4, .6, 3], [2.5, 7.8, -.4, 3.2], [.3, 12, .2, 2.8]].map(([x, y, z, s]) => part(blob(12, () => {}), (p, n) => C('#5f9145').lerp(C('#9cc46a'), smooth01(n.y)), MX([x, y, z], [0, 0, 0], s)))]);
  const tl = []; for (let i = 0; i < 46; i++) { const a = Math.PI - 1.2 + r() * 2.4, D = 220 + r() * 300, x = Math.sin(a) * D, z = Math.cos(a) * D; tl.push({ x, y: gh(x, z) + Math.max(0, D - 320) ** 1.5 * .02 - .5, z, ry: r() * 6, tx: 0, tz: 0, s: 1.4 + r() * 1.6, ph: r() * 6, flex: .15 }); }
  const trees = field(treeG, felt('#ffffff', { vc: true }), tl, { fur: 3, len: .25, density: 2 }); sc.add(trees);
  // 棉花云
  for (let i = 0; i < 7; i++) { const gs = []; for (let k = 0; k < 8; k++) { const o = Math.abs(k - 3.5); gs.push(part(blob(14, () => {}), (p, n) => C('#ffffff').lerp(C('#e4dcef'), smooth01(-n.y) * .55), MX([(k - 3.5) * 13 * (.8 + r() * .4), r() * 10 * (1 - o / 4), r() * 8], [0, 0, 0], 13 + r() * 9 - o * 2))); }
    const cm = felt('#ffffff', { vc: true, sheen: '#fff2e0' }); cm.fog = false; const cl = fuzzy(KIT.merge(gs), cm, { n: 4, len: 1.6, density: .25 }); cl.userData.body.castShadow = false;
    const a = Math.PI - 1.1 + i * .37 + r() * .15; cl.position.set(Math.sin(a) * 1150, 230 + r() * 260, Math.cos(a) * 1150); cl.scale.setScalar(1.4 + r()); cl.lookAt(0, cl.position.y, 0); sc.add(cl); }
  // 花：按区域撒（她坐的地方、纸蝴蝶停的花、树根附近空出来）
  const keep = [[0, 0, 6], [9, -4, 4.5], [SPRING.tree[0], SPRING.tree[1], 7]], spot = (n, seed, fn) => { const rr = KIT.rng(seed), out = [];
    while (out.length < n) { const x = -150 + rr() * 300, z = -170 + rr() * 220; if (keep.some(([a, b, R]) => Math.hypot(x - a, z - b) < R)) continue; if (x > -16 && x < 6 && z > 4 && z < 44) continue; if (x > -55 && x < 48 && z > -3.5 && z < 9) continue;   // 两个镜头贴着走的路线上空出来：近处的花挡脸、虚成大黑块划出画面会闪
      out.push(fn(x, z, rr)); } return out; };
  const fl = (sMin, sR, flex) => (x, z, rr) => ({ x, y: gh(x, z) - .3, z, ry: rr() * 6.28, tx: (rr() - .5) * .25, tz: (rr() - .5) * .25, s: sMin + rr() * sR, ph: rr() * 6.28, flex });
  const fm = felt('#ffffff', { vc: true, sheen: '#ffffff', m: { side: THREE.DoubleSide } });
  W.flowers = [field(daisyG('#f2b8c6'), fm, spot(300, 1, fl(.8, .7, 1)), { fur: 3 }), field(tulipG('#ee8aa0', '#f6d6c8'), fm, spot(130, 2, fl(.8, .6, .8)), { fur: 3 }),
    field(tulipG('#f6c95e', '#f4e6b8'), fm, spot(90, 3, fl(.8, .6, .8)), { fur: 3 }), field(hyacG(), fm, spot(180, 4, fl(.8, .8, .5)), { fur: 3, density: 18 })];
  const tuft = []; spot(1700, 5, (x, z, rr) => { for (let k = 0; k < 6; k++) { const a = rr() * 6.28, d = rr() * 1.4; tuft.push({ x: x + Math.cos(a) * d, y: gh(x, z) - .2, z: z + Math.sin(a) * d, ry: rr() * 6.28, tx: (rr() - .5) * .5, tz: (rr() - .5) * .5, s: 3 + rr() * 4.5, sx: 1 + rr() * .6, ph: rr() * 6.28, flex: 1.4 }); } return 0; });
  W.flowers.push(field(bladeG(), felt('#ffffff', { vc: true, m: { side: THREE.DoubleSide } }), tuft, { shadow: false }));
  for (const f of W.flowers) sc.add(f);
  // 停蝴蝶的那朵大雏菊（单独一朵，跟着风摆）
  const hd = daisyG('#f2b8c6'), hero = new THREE.Group(); hero.add(fuzzy(hd, fm, { n: 3, len: .05, density: 12 })); hero.position.set(9, gh(9, -4) - .3, -4); hero.scale.setScalar(1.15); hero.rotation.y = -.5; sc.add(hero);
  W.hero = hero; W.heroHead = new THREE.Object3D(); W.heroHead.applyMatrix4(hd.userData.head); W.heroHead.translateY(.42); hero.add(W.heroHead);
  // 树
  W.tree = blossomTree(); W.tree.position.set(SPRING.tree[0], gh(...SPRING.tree), SPRING.tree[1]); sc.add(W.tree);
  // 光
  const sun = new THREE.DirectionalLight(C('#ffe1b4'), 4.2); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0003; sun.shadow.normalBias = .03; sc.add(sun, sun.target); W.sun = sun;
  W.sunAt = (tg, R = 40) => { sun.target.position.copy(tg); sun.position.copy(tg).addScaledVector(W.sunDir, 400); const c = sun.shadow.camera; c.left = c.bottom = -R; c.right = c.top = R; c.near = 10; c.far = 900; c.updateProjectionMatrix(); };
  W.sunAt(new THREE.Vector3());
  sc.add(new THREE.HemisphereLight(C('#cfe0f5'), C('#7e9a52'), .55));
  const fill = new THREE.DirectionalLight(C('#fff0dc'), .5); fill.position.set(-60, 80, 300); sc.add(fill); W.fill = fill;
  // 光柱、花粉、飘落的花瓣
  W.beams = []; const rb = KIT.rng(81);
  for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).translate(0, .5, 0), sunBeamMat(i * 1.7));
    m.userData.base = new THREE.Vector3(SPRING.tree[0] - 30 + rb() * 80, rb() * 18, SPRING.tree[1] - 10 + rb() * 40); m.userData.w = 3 + rb() * 9; m.userData.L = 160 + rb() * 120;
    m.renderOrder = 6; m.frustumCulled = false; sc.add(m); sc.userData.noDepth.push(m); W.beams.push(m); }
  W.pollen = snowField(900, [90, 50, 90], { color: '#fff1cc', fall: .35, wind: .6, size: .1, alpha: .6 }); sc.add(W.pollen); sc.userData.noDepth.push(W.pollen);
  const pg = part(blob(8, (v) => { v.x *= .55; v.y *= .06; v.z *= .45; v.y += .1 * (v.x / .55) ** 2; }), '#f6c6d2'), pm = felt('#ffffff', { vc: true, m: { side: THREE.DoubleSide } });
  W.petals = new THREE.InstancedMesh(pg, pm, 160); W.petals.frustumCulled = false; W.petals.castShadow = true; sc.add(W.petals);
  W.petalSeed = Array.from({ length: 160 }, (_, i) => [KIT.hash(i, 31), KIT.hash(i, 32), KIT.hash(i, 33), KIT.hash(i, 34)]);
  BF = paperButterfly(); sc.add(BF);
  BIRD = swallow(); sc.add(BIRD);
}
function springTick(t, cam, o = {}) {   // 每镜调一次：风、光柱朝向、花粉、花瓣
  const W = SP, wind = o.wind ?? 1; for (const f of W.flowers) f.userData.set(t, wind); W.tree.userData.blossoms.userData.set(t, wind);
  const hw = SPwind(W.hero.position.x, W.hero.position.z, t) * wind; W.hero.rotation.set(.04 * Math.sin(t * 1.7), -.5, -.05 * hw - .02 * Math.sin(t * 2.3) * wind, 'ZXY');
  const ax = W.sunDir, toC = new THREE.Vector3(), X = new THREE.Vector3(), Z = new THREE.Vector3();
  for (const b of W.beams) { b.position.copy(b.userData.base).add(W.tree.position).sub(new THREE.Vector3(...[SPRING.tree[0], 0, SPRING.tree[1]]));
    toC.subVectors(cam.position, b.position); X.crossVectors(ax, toC).normalize(); Z.crossVectors(X, ax).normalize();
    b.matrixAutoUpdate = false; b.matrix.makeBasis(X.multiplyScalar(b.userData.w), ax.clone().multiplyScalar(b.userData.L), Z).setPosition(b.position); b.matrixWorldNeedsUpdate = true;
    b.material.uniforms.uT.value = t; b.material.uniforms.uA.value = (o.beams ?? .25) * (.75 + .25 * Math.sin(t * .6 + b.material.uniforms.uS.value)); }
  W.pollen.userData.set(t, cam, W);
  const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), [tx, tz] = SPRING.tree;
  W.petalSeed.forEach(([a, b, c, d], i) => { const life = (t * (.07 + .05 * a) + b) % 1, env = smooth01(life / .08) * smooth01((1 - life) / .1);
    v.set(tx - 5 + a * 60 + life * 40 * wind + 2 * Math.sin(t * 1.3 + c * 6), gh(tx, tz) + 2 + (1 - life) * 52, tz - 15 + c * 40 + 2 * Math.cos(t * 1.1 + d * 6));
    e.set(t * (1 + 2 * a) + c * 6, t * (.7 + b) + d * 6, a * 6); q.setFromEuler(e); s.setScalar(env * (1.1 + .5 * d)); mx.compose(v, q, s); W.petals.setMatrixAt(i, mx); });
  W.petals.instanceMatrix.needsUpdate = true;
}
