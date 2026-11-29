// autumn.js —— 秋天：毛毡落叶（会飘的一群）、夏夜屋脊换成秋天傍晚（leave 那镜）。单位厘米。
function leafGeo() {   // 毡叶子：卵形、尖头、边上三处浅缺，沿叶脉折起、叶尖往下弯；1.7 厘米长
  const s = new THREE.Shape(), N = 80;
  for (let i = 0; i <= N; i++) { const a = i / N * PI2, y0 = Math.sin(a), x0 = Math.cos(a), w = .52 * (1 - .35 * Math.max(0, y0)) * (1 + .12 * Math.sin(a * 6) * Math.max(0, y0 + .3)), x = x0 * w, y = y0 > 0 ? y0 * (.95 + .1 * Math.max(0, 1 - Math.abs(x0) * 5)) : y0 * .55; i ? s.lineTo(x, y + .2) : s.moveTo(x, y + .2); }
  const g = new THREE.ShapeGeometry(s, 4), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, .3 * Math.abs(x) - .12 * y * y); }
  g.computeVertexNormals(); const st = new THREE.CylinderGeometry(.03, .025, .45, 5).translate(0, -.55, 0).toNonIndexed(); return KIT.merge([g.toNonIndexed(), st].map(x => { for (const k of Object.keys(x.attributes)) if (!['position', 'normal'].includes(k)) x.deleteAttribute(k); return x; }));
}
// 一群被风吹着飘的叶子：在 size 大小的盒子里按风速走、翻滚，盒子跟着 center（取模换边，边上缩小，看不出）
function leafSwarm(n, size, o = {}) {
  const cols = o.cols || ['#c8562a', '#e2a23c', '#b8401f', '#d98a2b', '#8f3a1c', '#e9c25a'], m = felt('#ffffff', { sheen: '#ffd8a0', m: { side: THREE.DoubleSide } });
  const I = new THREE.InstancedMesh(leafGeo(), m, n), c = new THREE.Color(); I.castShadow = true; I.receiveShadow = true; I.frustumCulled = false;
  for (let i = 0; i < n; i++) I.setColorAt(i, c.set(cols[Math.floor(KIT.hash(i, 501) * cols.length)]).offsetHSL(0, 0, (KIT.hash(i, 502) - .5) * .08));
  const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sv = new THREE.Vector3(), S = V3(...size);
  I.userData.set = (t, center, wind = V3(12, 0, 0), fall = 3, scale = 1) => { for (let i = 0; i < n; i++) { const h = (k) => KIT.hash(i, 510 + k), sp = .6 + .8 * h(4);
      v.set(h(1) * S.x + wind.x * t * sp + 3 * Math.sin(t * (1 + h(5)) + 9 * h(6)), h(2) * S.y - fall * t * sp + wind.y * t + 1.5 * Math.sin(t * (1.6 + h(7)) + 9 * h(8)), h(3) * S.z + wind.z * t * sp + 3 * Math.cos(t * (.9 + h(9)) + 9 * h(10)));
      v.sub(center).add(S.clone().multiplyScalar(.5)); v.set(((v.x % S.x) + S.x) % S.x, ((v.y % S.y) + S.y) % S.y, ((v.z % S.z) + S.z) % S.z); const u = [v.x / S.x, v.y / S.y, v.z / S.z], edge = Math.min(...u.map(a => Math.min(a, 1 - a))) / .06;
      v.sub(S.clone().multiplyScalar(.5)).add(center);
      e.set(t * (1.5 + 3 * h(11)) + 6 * h(12), t * (1 + 2 * h(13)) + 6 * h(14), t * (.8 + 2 * h(15))); q.setFromEuler(e); sv.setScalar(scale * (.8 + .6 * h(16)) * Math.min(1, edge)); mx.compose(v, q, sv); I.setMatrixAt(i, mx); }
    I.instanceMatrix.needsUpdate = true; };
  return I;
}
// 夏夜屋顶 → 秋天傍晚：天、雾、光、远处的树换掉；拍完 summerBack() 还原
function buildAutumnRoof() {
  const W = SU, sc = W.sc;
  W.au = { sun: new THREE.DirectionalLight(C('#ffc27a'), 0), hemi: new THREE.HemisphereLight(C('#9fb4d8'), C('#7a4a2a'), 0), fill: new THREE.DirectionalLight(C('#ffd9b0'), 0) };
  const sun = W.au.sun; sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0003; sun.shadow.normalBias = .03; { const c = sun.shadow.camera; c.left = c.bottom = -45; c.right = c.top = 45; c.near = 10; c.far = 900; } sc.add(sun, sun.target, W.au.hemi, W.au.fill);
  const tg = KIT.merge([part(new THREE.CylinderGeometry(.9, 1.4, 14, 8), '#4a3426', MX([0, 7, 0])), ...[[0, 20, 0, 9], [-5, 15, 1, 6.5], [5.5, 16, -1, 7], [1, 26, 0, 6]].map(([x, y, z, s], k) => part(blob(12, () => {}), (p, n) => C(['#b8501f', '#d98a2b', '#c66a28', '#e2a23c'][k]).lerp(C('#f0c060'), smooth01(n.y) * .4), MX([x, y, z], [0, 0, 0], s)))]);
  W.auTrees = field(tg, felt('#ffffff', { vc: true }), W.treeList, { fur: 3, len: .3, density: 1.5 }); W.auTrees.visible = false; sc.add(W.auTrees);
  W.leaves = leafSwarm(260, [110, 60, 70]); W.leaves.visible = false; sc.add(W.leaves);
  W.feather = featherMesh(); W.feather.visible = false; sc.add(W.feather);
  const u = W.sky.material.uniforms; W.sumDef = { top: u.uTop.value.clone(), hor: u.uHor.value.clone(), glow: u.uGlow.value.clone(), stars: u.uStars.value, fog: sc.fog.color.clone(), fd: sc.fog.density, tone: W.tone, ex: W.exposure };
}
function summerAutumn() {
  const W = SU, u = W.sky.material.uniforms; u.uTop.value.set('#c9a888'); u.uHor.value.set('#ffb066'); u.uGlow.value.set('#ff8a3c'); u.uStars.value = 0;
  W.sc.fog.color.set('#f0a868'); W.sc.fog.density = .0011; W.hemi.intensity = 0; W.cool.intensity = 0; for (const l of W.ffL) l.intensity = 0;
  W.au.hemi.intensity = .9; W.au.sun.intensity = 3.4; W.au.fill.intensity = .5; W.moon.visible = false; W.ff.visible = false; for (const s of W.stars) s.visible = false;
  W.trees.visible = false; W.auTrees.visible = true; W.leaves.visible = true; W.tone = THREE.ACESFilmicToneMapping; W.exposure = .8; W.auTrees.userData.set(0, 0);
}
function summerBack() {
  const W = SU, u = W.sky.material.uniforms, d = W.sumDef; u.uTop.value.copy(d.top); u.uHor.value.copy(d.hor); u.uGlow.value.copy(d.glow); u.uStars.value = d.stars; W.sc.fog.color.copy(d.fog); W.sc.fog.density = d.fd;
  W.hemi.intensity = .8; W.cool.intensity = .5; W.au.hemi.intensity = W.au.sun.intensity = W.au.fill.intensity = 0; W.moon.visible = W.ff.visible = true; for (const s of W.stars) s.visible = true;
  W.trees.visible = true; W.auTrees.visible = W.leaves.visible = W.feather.visible = false; W.tone = d.tone; W.exposure = d.ex;
}

// ---------- 秋树世界 AU（autumn / migrate / alone）：小山坡上一棵巨大的毛毡秋树，远处一圈秋天的毡树和山，晚霞、棉花云 ----------
let AU;
const ah = (x, z) => 6 * Math.exp(-(x * x + z * z) / 9000) + 3 * Math.sin(x * .011 + 1) * Math.cos(z * .009) + 1.5 * Math.sin(x * .027) * Math.sin(z * .021) + Math.max(0, Math.hypot(x, z) - 380) ** 1.5 * .02;   // 地面高度：树在一个缓坡顶上
function skyMat(o) { return new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { uTop: { value: C(o.top) }, uHor: { value: C(o.hor) }, uSun: { value: o.sun }, uSunC: { value: C(o.sunC) }, uDisk: { value: o.disk ?? 1 } },
  vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform vec3 uTop, uHor, uSun, uSunC; uniform float uDisk; varying vec3 vD;
    void main(){ vec3 d = normalize(vD); float h = clamp(d.y, 0.0, 1.0), s = max(dot(d, uSun), 0.0);
      vec3 c = mix(uHor, uTop, pow(h, .45)) + uSunC * (pow(s, 6.0) * .35 + pow(s, 60.0) * .6 + smoothstep(.9994, .9997, s) * 5.0 * uDisk);
      gl_FragColor = vec4(c, 1.0); }` }); }
function buildAutumn() {
  const W = makeWorld({ fov: 34, bloom: .22, exposure: .82, tone: THREE.ACESFilmicToneMapping, near: 1 }), sc = W.sc; AU = W; W.bokeh.materialBokeh.uniforms.uJit.value = 1; W.grade.uniforms.uSat.value = 1.1;
  sc.fog = new THREE.Fog(C('#f6c08a'), 300, 2400);
  W.sunDir = V3(.72, .28, .25).normalize();   // 夕阳在镜头右边，侧着把满树红黄照亮
  W.sky = new THREE.Mesh(new THREE.SphereGeometry(2000, 48, 24), skyMat({ top: '#8aa0c8', hor: '#ffc888', sun: W.sunDir, sunC: '#ffa850' })); W.sky.renderOrder = -10; sc.add(W.sky);
  const r = KIT.rng(601);
  // 地：起伏的毡，枯黄、赭石、橄榄绿一块块，撒着落叶
  const gm = canvasTex(1024, 1024, (g, w, h) => { g.fillStyle = '#b08a48'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { g.fillStyle = ['#c49a50', '#9c7a3e', '#8a8440', '#b86a32', '#a85a2c'][Math.floor(r() * 5)]; g.globalAlpha = .25 + r() * .25; g.beginPath(); g.ellipse(r() * w, r() * h, 20 + r() * 90, 12 + r() * 50, r() * 3, 0, PI2); g.fill(); }
    for (let i = 0; i < 2600; i++) { g.fillStyle = ['#c8562a', '#e2a23c', '#b8401f', '#d98a2b', '#8f3a1c'][Math.floor(r() * 5)]; g.globalAlpha = .7; g.beginPath(); g.ellipse(r() * w, r() * h, 2 + r() * 3, 1.5 + r() * 2, r() * 3, 0, PI2); g.fill(); } g.globalAlpha = 1; }, { srgb: true });
  gm.repeat.set(24, 24);
  const gg = new THREE.PlaneGeometry(1600, 1600, 220, 220); gg.rotateX(-Math.PI / 2); { const p = gg.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, ah(p.getX(i), p.getZ(i))); gg.computeVertexNormals(); }
  const ground = fuzzy(gg, felt('#ffffff', { rep: 60, bump: 1.4, m: { map: gm } }), { n: 3, len: .35, density: 2 }); ground.userData.body.castShadow = false; W.land = new THREE.Group(); sc.add(W.land); W.land.add(ground);
  // 远处的山（三层，越远越淡）和山上一圈秋天的毡树
  for (let i = 0; i < 14; i++) { const a = i * PI2 / 14 + r() * .2, D = 600 + (i % 3) * 180 + r() * 80, R = 220 + r() * 160;
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), felt(['#a8783e', '#b98c58', '#c6a07a'][i % 3], { bump: 2, rep: 8 })); m.scale.set(R, R * (.15 + r() * .1), R * .7); m.position.set(Math.sin(a) * D, -R * .05, Math.cos(a) * D); m.rotation.y = a; m.receiveShadow = true; W.land.add(m); }
  const tg = KIT.merge([part(new THREE.CylinderGeometry(.5, .8, 6, 8), '#4a3426', MX([0, 3, 0])), ...[[0, 9, 0, 4.2], [-2.4, 7.4, .6, 3], [2.5, 7.8, -.4, 3.2], [.3, 12, .2, 2.8]].map(([x, y, z, s], k) => part(blob(12, () => {}), (p, n) => C(['#b8501f', '#d98a2b', '#c66a28', '#e2a23c'][(k + Math.floor(x + 9)) % 4]).lerp(C('#f0c060'), smooth01(n.y) * .35), MX([x, y, z], [0, 0, 0], s)))]);
  const tl = []; for (let i = 0; i < 70; i++) { const a = r() * PI2, D = 180 + r() * 380, x = Math.sin(a) * D, z = Math.cos(a) * D; if (z > 150 && z < 300 && Math.abs(x - 25) < 55) continue; tl.push({ x, y: ah(x, z) - .5, z, ry: r() * 6, tx: 0, tz: 0, s: 1.6 + r() * 1.8, ph: r() * 6, flex: .15 }); }
  W.land.add(W.far = field(tg, felt('#ffffff', { vc: true }), tl, { fur: 3, len: .25, density: 2 }));
  // 棉花云，被夕阳染成桃色
  for (let i = 0; i < 8; i++) { const gs = []; for (let k = 0; k < 8; k++) { const o = Math.abs(k - 3.5); gs.push(part(blob(14, () => {}), (p, n) => C('#fff1e0').lerp(C('#e0a6a0'), smooth01(-n.y) * .7), MX([(k - 3.5) * 13 * (.8 + r() * .4), r() * 10 * (1 - o / 4), r() * 8], [0, 0, 0], 13 + r() * 9 - o * 2))); }
    const cm = felt('#ffffff', { vc: true, sheen: '#ffe0c0' }); cm.fog = false; const cl = fuzzy(KIT.merge(gs), cm, { n: 4, len: 1.6, density: .25 }); cl.userData.body.castShadow = false;
    const a = Math.PI + (i - 3.5) * .4 + r() * .15; cl.position.set(Math.sin(a) * 1150, 160 + r() * 300, Math.cos(a) * 1150); cl.scale.setScalar(1.4 + r()); cl.lookAt(0, cl.position.y, 0); sc.add(cl); }
  // 大树
  W.tree = bigTree(); W.tree.position.set(0, ah(0, 0) - 1, 0); sc.add(W.tree);
  // 光：低低的夕阳、天光、暖的反光
  const sun = new THREE.DirectionalLight(C('#ffc27a'), 3.6); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0003; sun.shadow.normalBias = .04; sc.add(sun, sun.target); W.sun = sun;
  W.sunAt = (tg, R = 80) => { sun.target.position.copy(tg); sun.position.copy(tg).addScaledVector(W.sunDir, 500); const c = sun.shadow.camera; c.left = c.bottom = -R; c.right = c.top = R; c.near = 10; c.far = 1200; c.updateProjectionMatrix(); };
  W.hemi = new THREE.HemisphereLight(C('#a9b8d8'), C('#8a5a30'), .75); sc.add(W.hemi);
  W.fill = new THREE.DirectionalLight(C('#ffe0c0'), .45); W.fill.position.set(200, 120, 300); sc.add(W.fill);
  W.swarm = leafSwarm(360, [160, 90, 120]); sc.add(W.swarm);
  // 落了一地的叶子（alone 那镜才露出来）、最后一片叶子、她攥着的那根燕羽
  { const n = 1800, I = new THREE.InstancedMesh(leafGeo(), felt('#ffffff', { sheen: '#ffd8a0', m: { side: THREE.DoubleSide } }), n), c = new THREE.Color(), mx = new THREE.Matrix4(), q = new THREE.Quaternion(), cols = ['#c8562a', '#e2a23c', '#b8401f', '#d98a2b', '#8f3a1c', '#e9c25a'];
    for (let i = 0; i < n; i++) { const a = r() * PI2, d = 10 + 75 * Math.sqrt(r()), x = Math.sin(a) * d, z = Math.cos(a) * d; q.setFromEuler(new THREE.Euler(-Math.PI / 2 + (r() - .5) * .5, r() * 6.3, (r() - .5) * .5, 'YXZ')); mx.compose(V3(x, ah(x, z) + .25, z), q, V3(1, 1, 1).multiplyScalar(2 + r())); I.setMatrixAt(i, mx); I.setColorAt(i, c.set(cols[Math.floor(r() * 6)])); }
    I.receiveShadow = true; I.visible = false; sc.add(I); W.fallen = I; }
  W.last = new THREE.Mesh(leafGeo(), felt('#c8562a', { sheen: '#ffd8a0', m: { side: THREE.DoubleSide } })); W.last.castShadow = true; W.last.scale.setScalar(2.4); W.last.rotation.z = Math.PI; W.last.position.y = -.775 * 2.4;
  W.lastPivot = new THREE.Group(); W.lastPivot.add(W.last); W.lastPivot.visible = false; sc.add(W.lastPivot);   // 最后一片叶子：叶柄头就是转轴，挂在细枝梢上（用户 11/28：原来叶根没接在树枝上）
  W.feather = featherMesh(); W.feather.visible = false;
  W.flock = Array.from({ length: 13 }, () => { const b = swallow(); sc.add(b); return b; });
}
// 巨大的毛毡秋树：树干 + 六根大枝 + 小枝，叶子一簇簇长在枝梢（InstancedMesh，home 是长在树上的位置），左边一根低平的枝给她坐
function bigTree() {
  const G = new THREE.Group(), r = KIT.rng(611), bark = felt('#5e4030', { sheen: '#9a7458' }), tips = [];
  const trunk = [[0, -3, 0], [2, 14, 1], [-1, 30, -1], [1.5, 44, 0], [0, 58, 1]]; G.add(fuzzy(tube(trunk, (u) => 7.5 - 4.5 * u, 0, 40, 16), bark, { n: 5, len: .2, density: 4 }));
  for (let i = 0; i < 4; i++) { const a = i * 1.6 + .3; G.add(fuzzy(tube([[0, 2, 0], [Math.sin(a) * 7, .5, Math.cos(a) * 7], [Math.sin(a) * 13, -1.5, Math.cos(a) * 13]], (u) => 3.6 - 3 * u, 0, 16, 10), bark, { n: 4, len: .2, density: 4 })); }   // 树根
  const limb = (p0, dir, L, rad, depth) => { const pts = [p0.clone()], d = dir.clone().normalize(); let p = p0.clone();
    for (let k = 1; k <= 4; k++) { d.add(V3((r() - .5) * .35, .08 + (r() - .5) * .2, (r() - .5) * .35)).normalize(); p = p.clone().addScaledVector(d, L / 4); pts.push(p); }
    G.add(fuzzy(tube(pts.map(v => v.toArray()), (u) => rad * (1 - .75 * u), 0, 24, 10), bark, { n: 3, len: .15, density: 5 }));
    if (depth > 0) for (let k = 0; k < 3; k++) { const u = .45 + k * .2, q = pts[Math.min(4, Math.round(u * 4))]; limb(q, d.clone().add(V3(r() - .5, .3 + r() * .4, r() - .5)), L * .55, rad * .5, depth - 1); }
    else tips.push(p); tips.push(pts[3]); return pts; };
  for (let i = 0; i < 6; i++) { const a = i * PI2 / 6 + r() * .5; limb(V3(0, 34 + i * 3.5, 0), V3(Math.sin(a), .55 + r() * .3, Math.cos(a)), 34 + r() * 10, 3.4, 2); }
  limb(V3(0, 56, 0), V3(.1, 1, 0), 26, 3, 2);
  // 她坐的低枝：从树干左侧平平地伸出去
  const seatPts = [[0, 24, 0], [-9, 25.5, 2], [-19, 27, 3.5], [-29, 29.5, 3], [-37, 32.5, 2]].map(v => V3(...v)), seat = new THREE.CatmullRomCurve3(seatPts), sR = (u) => 2.6 - 1.9 * u;
  G.add(fuzzy(tube(seatPts.map(v => v.toArray()), sR, 0, 40, 12), bark, { n: 4, len: .15, density: 5 })); tips.push(seatPts[4], seatPts[3].clone().add(V3(0, 4, 0)));
  const twigs = []; for (let k = 0; k < 4; k++) { const p = seat.getPointAt(.55 + k * .12), e = p.clone().add(V3((r() - .5) * 6, 4 + r() * 5, (r() - .5) * 6)); G.add(new THREE.Mesh(tube([p.toArray(), p.clone().lerp(e, .5).add(V3(0, .6, 0)).toArray(), e.toArray()], .45, .12, 10, 6), bark)); tips.push(e); twigs.push(e); }
  // 叶子：每个枝梢一簇
  const list = []; for (const c of tips) for (let k = 0; k < 62; k++) { const d = V3(r() - .5, r() - .3, r() - .5).normalize().multiplyScalar(11 * Math.cbrt(r())), p = c.clone().add(d); list.push({ p, rot: new THREE.Euler(r() * 6.3, r() * 6.3, r() * 6.3), s: 2.2 + r() * 1.2 }); }
  const m = felt('#ffffff', { sheen: '#ffd8a0', m: { side: THREE.DoubleSide } }), I = new THREE.InstancedMesh(leafGeo(), m, list.length), c = new THREE.Color(), cols = ['#c8562a', '#e2a23c', '#b8401f', '#d98a2b', '#e9c25a', '#a8401c'];
  list.forEach((l, i) => I.setColorAt(i, c.set(cols[Math.floor(r() * cols.length)]).offsetHSL(0, 0, (r() - .5) * .08))); I.castShadow = I.receiveShadow = true; I.frustumCulled = false; G.add(I);
  // set(t, tGust)：风吹着叶子轻轻抖；tGust 起一片片被扯下来，跟着风往 +x 翻滚着飞上天（各自的起飞时刻按离风来的那边远近错开）
  const mx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sv = new THREE.Vector3();
  I.userData.set = (t, tg = 1e9, still = 0) => { list.forEach((l, i) => { const h = (k) => KIT.hash(i, 620 + k), td = tg + .3 * smooth01((l.p.x + 50) / 100) + .35 * h(1), tau = t - td, w = 1 - still;
      if (tau > 0) { const f = 1 - Math.exp(-tau * 4), sw = Math.min(1, tau * 2); v.set(l.p.x + (95 + 60 * h(2)) * tau * f + 12 * sw * Math.sin(tau * 2 + 9 * h(3)), l.p.y + (30 + 40 * h(4)) * tau * f - 3 * tau * tau * h(5) + 6 * sw * Math.sin(tau * 1.3 + 9 * h(6)), l.p.z + (h(7) - .35) * 70 * tau * f + 10 * sw * Math.cos(tau * 1.7 + 9 * h(8)));
        e.set(l.rot.x + tau * (4 + 5 * h(9)), l.rot.y + tau * (3 + 4 * h(10)), l.rot.z + tau * 3); sv.setScalar(l.s * Math.max(0, 1 - Math.max(0, tau - 3.5) / 1.5)); }
      else { v.copy(l.p); e.set(l.rot.x + w * .12 * Math.sin(t * 3.1 + i), l.rot.y, l.rot.z + w * .1 * Math.sin(t * 2.3 + i * 1.7)); sv.setScalar(l.s); }
      q.setFromEuler(e); mx.compose(v, q, sv); I.setMatrixAt(i, mx); }); I.instanceMatrix.needsUpdate = true; };
  I.userData.set(0); G.userData = { leaves: I, seat, sR, list, twigs }; return G;
}
