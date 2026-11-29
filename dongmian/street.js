// street.js —— 外景世界 STREET：雪夜小巷（巷子沿 z，巷口在 +z）。阁楼窗、路灯、燕窝、对面房子、远景剪影、天、雪。单位厘米。
let ST;
const HER = { x: -35, z: 80, winY: 74 };   // 她家：巷口左手第一栋，阁楼窗朝巷子（+x）
function skyDome(o = {}) {   // 夜空：竖向渐变 + 星（整数哈希，换机器一致）
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTop: { value: C(o.top || '#050a1c') }, uHor: { value: C(o.hor || '#1d2b4e') }, uStars: { value: o.stars ?? 1 }, uMilky: { value: 0 }, uGlow: { value: C(o.glow || '#3a4a7a') } },
    vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: SHELL_GLSL + `uniform vec3 uTop, uHor, uGlow; uniform float uStars, uMilky; varying vec3 vD;
      void main(){ float h = clamp(vD.y, 0.0, 1.0); vec3 c = mix(uHor, uTop, pow(h, .55)) + uGlow * exp(-h * 9.0) * .35;
        vec3 q = vD * 900.0; ivec3 i = ivec3(floor(q)); float s = h3(i); vec3 f = fract(q) - .5;
        float st = step(.9965, s) * smoothstep(.5, .0, length(f)) * (s - .9965) / .0035 * uStars * smoothstep(.02, .25, h);
        vec3 q2 = vD * 300.0; float s2 = h3(ivec3(floor(q2))); st += step(.9993, s2) * smoothstep(.5, .0, length(fract(q2) - .5)) * 2.5 * uStars * smoothstep(.02, .3, h);
        vec3 ax = normalize(vec3(.35, .25, .9)); float band = exp(-pow(dot(vD, ax) / .16, 2.0)) * smoothstep(.0, .3, h);   // 银河
        float mw = vn(vD * 14.0) * .6 + vn(vD * 37.0) * .4; vec3 q3 = vD * 1400.0; float s3 = h3(ivec3(floor(q3)));
        float dense = step(1.0 - .02 * band, s3) * smoothstep(.5, .0, length(fract(q3) - .5)) * 1.6;
        c += uMilky * (vec3(.32, .36, .55) * band * (.35 + .65 * mw) * .55 + vec3(.9, .92, 1.0) * dense * band);
        gl_FragColor = vec4(c + vec3(.85, .9, 1.0) * st, 1.0); }` });
  const s = new THREE.Mesh(new THREE.SphereGeometry(o.r || 2500, 48, 24), m); s.renderOrder = -10; return s;
}
function snowGroundTex(seed) {   // 雪地：石板路上踩出来的一条道，两边是雪
  const r = KIT.rng(seed);
  return canvasTex(1024, 2048, (g, w, h) => {
    g.fillStyle = '#2a2a2e'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 48) for (let x = -((y / 48) % 2) * 30; x < w; x += 62) { const v = 62 + r() * 46; g.fillStyle = `rgb(${v},${v * .96 | 0},${v * .93 | 0})`; g.beginPath(); g.roundRect(x + 3, y + 3, 56 + r() * 4, 42, 14); g.fill(); }
    for (let i = 0; i < 1400; i++) {   // 雪：两边厚、中间被踩薄
      const x = r() * w, y = r() * h, cx = Math.abs(x / w - .5) * 2, rr = 20 + r() * 70 * (.4 + cx);
      if (cx < .28 && r() < .75) continue;
      const gr = g.createRadialGradient(x, y, 0, x, y, rr); const a = .55 + .45 * cx;
      gr.addColorStop(0, `rgba(236,240,250,${a})`); gr.addColorStop(.7, `rgba(226,232,246,${a * .8})`); gr.addColorStop(1, 'rgba(220,228,244,0)'); g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2);
    }
    for (let i = 0; i < 260; i++) { const x = w * (.42 + r() * .16), y = r() * h; g.fillStyle = 'rgba(30,30,34,.35)'; g.beginPath(); g.ellipse(x, y, 7, 11, 0, 0, 6.28); g.fill(); }   // 脚印
  }, { srgb: true });
}
function nest() {   // 燕子泥窝：半个碗，泥丸一颗颗垒起来，里面积了雪
  const G = new THREE.Group(), mud = new THREE.MeshStandardMaterial({ color: C('#5b4632'), roughness: 1, bumpMap: KIT.feltBump, bumpScale: 2 });
  for (let row = 0; row < 7; row++) for (let i = 0; i < 18; i++) {
    const a = Math.PI * (i / 17), rr = 4.2 - row * .1 - (row / 7) ** 2 * 1.2, y = -row * .85;
    const b = new THREE.Mesh(new THREE.SphereGeometry(.62 + KIT.hash(row, i) * .2, 10, 8), mud); b.position.set(Math.cos(a) * rr * (1 - row * .07), y, Math.sin(a) * rr * (1 - row * .07)); b.scale.y = .8; b.castShadow = true; G.add(b);
  }
  const snow = new THREE.Mesh(blob(20, (v) => { v.x *= 3.6; v.y = v.y * .9 + .3; v.z = v.z * 1.8 + 1.8; }), felt('#e9eef8', { bump: .6 })); G.add(snow); G.userData.snow = snow;
  return G;
}
function buildStreet() {
  const W = makeWorld({ fov: 35, bloom: .55, exposure: 1.35, near: 3 }); const sc = W.sc; ST = W; W.bokeh.materialBokeh.uniforms.uJit.value = 1;   // 外景都离得远：近裁剪面放大，深度精度高 8 倍，远处的窗不抢深度
  sc.fog = new THREE.FogExp2(C('#121a30'), .0019);
  W.sky = skyDome(); sc.add(W.sky);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(76, 640), new THREE.MeshStandardMaterial({ map: snowGroundTex(5), roughness: .85, bumpMap: KIT.feltBump, bumpScale: .8 }));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, 0, -120); ground.receiveShadow = true; sc.add(ground);
  const snowField0 = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), felt('#c9d2e6', { bump: .4, rep: 30 })); snowField0.rotation.x = -Math.PI / 2; snowField0.position.y = -.3; snowField0.receiveShadow = true; sc.add(snowField0);
  // 两排房子
  const rowL = [[80, 52, 88], [26, 50, 96], [-30, 56, 78], [-92, 62, 92], [-158, 60, 84], [-222, 66, 104]], rowR = [[92, 58, 80], [34, 54, 100], [-26, 50, 86], [-84, 64, 76], [-150, 58, 96], [-214, 62, 88]];
  W.houses = [];
  rowL.forEach(([z, w, h], i) => { const f = house(w, h, 46, 10 + i, { lit: .4, door: i % 2 === 1 }); f.rotation.y = Math.PI / 2; f.position.set(-37 - 23, 0, z); sc.add(f); W.houses.push(f); });
  rowR.forEach(([z, w, h], i) => { const f = house(w, h, 46, 30 + i, { lit: .35, door: i % 2 === 0 }); f.rotation.y = -Math.PI / 2; f.position.set(37 + 23, 0, z); sc.add(f); W.houses.push(f); });
  // 后面几排：给远景、俯拍凑成一座城
  for (let k = 0; k < 2; k++) for (const sd of [-1, 1]) for (let i = 0; i < 7; i++) {
    const z = 130 - i * 62 + (k % 2) * 25, w = 48 + KIT.hash(i, k + sd * 3 + 7) * 18, h = 60 + KIT.hash(i, k + 11 + sd) * 50;
    const f = house(w, h, 44, 60 + i + k * 10 + (sd > 0 ? 40 : 0), { lit: .3 }); f.rotation.y = sd > 0 ? -Math.PI / 2 : Math.PI / 2; f.position.set(sd * (120 + k * 62), 0, z); sc.add(f);
  }
  // 她的阁楼窗：比别的窗大、暖、有窗台积雪和一盆冻住的小植物
  const her = new THREE.Group(); her.position.set(HER.x + 2.2, HER.winY, HER.z); her.rotation.y = Math.PI / 2; sc.add(her);
  const hf = new THREE.Mesh(new KIT.RoundedBoxGeometry(14, 17, 1.4, 2, .3), wood({ tint: '#8a6a4a' })); her.add(hf);
  W.herGlass = new THREE.MeshStandardMaterial({ color: C('#ffd9a0'), emissive: C('#ffae55'), emissiveIntensity: 2.4, roughness: .4 });
  const hg = new THREE.Mesh(new THREE.PlaneGeometry(11.6, 14.6), W.herGlass); hg.position.z = .75; her.add(hg);
  for (const [x, y, ww, hh] of [[0, 0, .5, 14.6], [0, 1, 11.6, .5]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(ww, hh, .6), wood({ tint: '#6a4e36' })); m.position.set(x, y, .9); her.add(m); }
  const hs = new THREE.Mesh(new KIT.RoundedBoxGeometry(16, 1.4, 3.4, 2, .5), felt('#eef2fa')); hs.position.set(0, -8.9, 1.4); her.add(hs);
  W.herSil = herSilhouette(); W.herSil.scale.setScalar(.95); W.herSil.position.set(1.8, -3.4, 1.0); her.add(W.herSil);
  const spill = new THREE.SpotLight(C('#ffb766'), 1600, 160, .75, .9, 1.6); spill.position.set(HER.x + 3, HER.winY, HER.z); spill.target.position.set(10, 0, HER.z + 6); sc.add(spill, spill.target); W.spill = spill;
  // 燕窝：她家屋檐下
  W.nest = nest(); W.nest.position.set(HER.x + 5.5, 84, HER.z - 12); W.nest.rotation.y = Math.PI / 2; sc.add(W.nest);
  // 路灯：巷口
  W.lamp = streetLamp({ shadow: true, power: 1500 }); W.lamp.position.set(-27, 0, 112); sc.add(W.lamp);
  // 墙根的积雪
  for (let i = 0; i < 40; i++) for (const sd of [-1, 1]) {
    const z = 120 - i * 9.5, b = new THREE.Mesh(blob(14, (v) => { v.x *= 3 + KIT.hash(i, 3) * 2; v.y *= 1.4 + KIT.hash(i, sd + 5) * 1.6; v.z *= 6 + KIT.hash(i, 9) * 4; }), felt('#e3e9f6', { bump: .5 }));
    b.position.set(sd * (33 - KIT.hash(i, 2) * 2), 0, z); b.receiveShadow = true; sc.add(b);
  }
  // 远景：一层层卡纸剪影屋顶，窗是一颗颗暖点
  for (let k = 0; k < 3; k++) {
    const r = KIT.rng(70 + k), shape = new THREE.Shape(); let x = -900; shape.moveTo(-900, 0);
    while (x < 900) { const w = 40 + r() * 90, h = 60 + r() * 120 + k * 40; shape.lineTo(x, h); if (r() < .5) shape.lineTo(x + w / 2, h + 30 + r() * 30); shape.lineTo(x + w, h); x += w; }
    shape.lineTo(900, 0); shape.lineTo(-900, 0);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(shape), paper(['#172036', '#121a2d', '#0e1424'][k], { side: THREE.DoubleSide }));
    m.position.set(0, 0, -420 - k * 160); sc.add(m);
    const dots = new THREE.InstancedMesh(new THREE.PlaneGeometry(4, 5), new THREE.MeshBasicMaterial({ color: C('#ffc070'), map: winGlowTex(), fog: true }), 120);
    const o = new THREE.Object3D(); for (let i = 0; i < 120; i++) { o.position.set(-850 + r() * 1700, 20 + r() * (90 + k * 30), -419 - k * 160); o.updateMatrix(); dots.setMatrixAt(i, o.matrix); } sc.add(dots);
  }
  // 月亮：纸片圆，有一点自发光
  W.moon = new THREE.Mesh(new THREE.CircleGeometry(34, 48), new THREE.MeshBasicMaterial({ color: C('#fff4dc'), fog: false })); W.moon.position.set(-380, 520, -1500); sc.add(W.moon);
  // 光
  const moonL = new THREE.DirectionalLight(C('#a9bfff'), 2.4); moonL.position.set(-200, 400, -300); moonL.target.position.set(0, 0, 0); moonL.castShadow = true;
  moonL.shadow.mapSize.set(4096, 4096); Object.assign(moonL.shadow.camera, { left: -160, right: 160, top: 200, bottom: -200, near: 10, far: 1200 }); moonL.shadow.bias = -.0005; sc.add(moonL, moonL.target);
  sc.add(new THREE.HemisphereLight(C('#4a5c96'), C('#2a2018'), .8));
  for (const z of [30, -60, -150]) { const p = new THREE.PointLight(C('#ffb060'), 500, 90, 1.8); p.position.set(z % 2 ? 20 : -20, 40, z); sc.add(p); }
  W.snow = snowField(3200, [170, 170, 170], { size: .2, fall: 4.2, wind: .9 }); sc.add(W.snow);
  W.snowFar = snowField(7000, [900, 700, 900], { size: .8, fall: 9, wind: 3, alpha: .6 }); sc.add(W.snowFar);
  sc.userData.noDepth.push(W.snow, W.snowFar);
  return W;
}
// 每帧：雪、路灯明灭、她的窗
function streetTick(t, flick, glow = flick) {   // 先 focusOn 再调：雪的景深跟着镜头
  ST.lamp.userData.set(flick, glow); ST.snow.userData.set(t, ST.cam, ST); ST.snowFar.userData.set(t, ST.cam, ST);
}

function stReset() {   // 外景每镜开头：雾、星、银河、月亮回到默认（night 镜头会改）
  ST.sc.fog.density = .0019; ST.herSil.visible = false; ST.exposure = 1.35; ST.herGlass.emissiveIntensity = 2.4; ST.spill.intensity = 1600; const u = ST.sky.material.uniforms; u.uStars.value = 1; u.uMilky.value = 0; ST.moon.scale.setScalar(1);
}
