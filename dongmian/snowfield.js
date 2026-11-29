// snowfield.js —— 第七段：暴雪里的雪原。阁楼摊成一个四面倒下的纸盒，中间是茶杯床（梦里的；片尾回到真的阁楼）。单位厘米，盒子中心在原点。
let SN;
const BOX = { w: 110, d: 80, h: 60 };
const snH = (x, z) => (1.6 * Math.sin(x * .011) * Math.cos(z * .013) + 3 * Math.sin(x * .004 + 1) * Math.sin(z * .005)) * smooth01((Math.hypot(x, z) - 90) / 140);   // 雪原的起伏，盒子周围压平
function buildSnowfield() {
  const W = makeWorld({ fov: 32, bloom: .35, exposure: 1.05, near: 1 }), sc = W.sc; SN = W; W.bokeh.materialBokeh.uniforms.uJit.value = 1;
  sc.fog = new THREE.FogExp2(C('#3e4862'), .002); W.sky = skyDome({ top: '#0e1322', hor: '#3a4460', glow: '#56607a', stars: 0 }); sc.add(W.sky);
  const gg = new THREE.PlaneGeometry(4000, 4000, 220, 220); gg.rotateX(-Math.PI / 2); { const p = gg.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, snH(p.getX(i), p.getZ(i))); gg.computeVertexNormals(); }
  const ground = fuzzy(gg, felt('#eef2f8', { bump: .8, rep: 120 }), { n: 3, len: .25, density: 2 }); ground.userData.body.castShadow = false; sc.add(ground);
  // 盒子：旧木地板 + 四面贴墙纸的墙，每面墙的转轴在地板边上（往外倒）；后墙带窗
  const floor = new THREE.Mesh(new THREE.BoxGeometry(BOX.w, 1, BOX.d), wood({ rx: 5, ry: 3, tint: '#a07a58' })); floor.position.y = .5; floor.receiveShadow = floor.castShadow = true; sc.add(floor);
  const wallM = new THREE.MeshStandardMaterial({ map: wallpaperTex(21), roughness: .92, bumpMap: KIT.paperBump, bumpScale: .6 }); wallM.map.repeat.set(3, 3);
  const X = BOX.w / 2, Z = BOX.d / 2, H = BOX.h, T = 2.5; W.walls = [];
  const wall = (piv, axis, sgn, geo) => { const g = new THREE.Group(); g.position.copy(piv); sc.add(g); const m = new THREE.Mesh(geo, wallM); m.castShadow = m.receiveShadow = true; g.add(m); W.walls.push({ g, axis, sgn }); return g; };
  const back = new THREE.Shape(); back.moveTo(-X, 0); back.lineTo(X, 0); back.lineTo(X, H); back.lineTo(-X, H); back.lineTo(-X, 0);
  const hole = new THREE.Path(); hole.moveTo(-9, 14); hole.lineTo(9, 14); hole.lineTo(9, 38); hole.lineTo(-9, 38); hole.lineTo(-9, 14); back.holes.push(hole);
  const bg = new THREE.ExtrudeGeometry(back, { depth: T, bevelEnabled: false }); bg.translate(0, 0, -T); { const uv = bg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 40, uv.getY(i) / 40); }
  const bw = wall(V3(0, 1, -Z), 'x', -1, bg), fw = wood({ tint: '#b08a62', rx: .3, ry: 1 });
  for (const [x, y, w, h] of [[0, 38.8, 21.4, 1.6], [-9.9, 26, 1.6, 24], [9.9, 26, 1.6, 24], [0, 26, .7, 24], [0, 28, 18, .7], [0, 13.2, 22, 1.6]]) { const b = new THREE.Mesh(new KIT.RoundedBoxGeometry(w, h, 3, 2, .25), fw); b.position.set(x, y, .5); b.castShadow = true; bw.add(b); }
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(18, 24), new THREE.MeshStandardMaterial({ color: C('#dfe8f4'), roughness: .6, transparent: true, opacity: .82, emissive: C('#9fb0d0'), emissiveIntensity: .25 })); gl.position.set(0, 26, -1.2); bw.add(gl);   // 结满霜的玻璃
  const plain = (w) => { const g = new THREE.BoxGeometry(w, H, T); g.translate(0, H / 2, 0); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 40, uv.getY(i) * H / 40); return g; };
  wall(V3(0, 1, Z), 'x', 1, plain(BOX.w).translate(0, 0, T / 2));
  wall(V3(-X, 1, 0), 'z', 1, plain(BOX.d).rotateY(Math.PI / 2).translate(-T / 2, 0, 0));
  wall(V3(X, 1, 0), 'z', -1, plain(BOX.d).rotateY(Math.PI / 2).translate(T / 2, 0, 0));
  // 墙砸地扬起的雪浪（原来是一排毡球，像棉花团）
  W.burst = powderBurst(4000); sc.add(W.burst);
  // 茶杯床、蜡烛、燕羽、她坐的位置
  W.bed = teacupBed(); W.bed.rotation.y = -.5; sc.add(W.bed); W.candle = candle(); W.candle.position.set(-12, 1, 5); sc.add(W.candle);
  W.hold = new THREE.Group(); W.hold.position.set(0, 1, 0); sc.add(W.hold); W.feather = featherMesh(); W.feather.visible = false; sc.add(W.feather);
  W.bed.position.y = 1;
  // 光：屋里一盏暖灯 + 烛火；外面暴风雪的冷光
  W.lamp = new THREE.PointLight(C('#ffb46a'), 2200, 0, 2); W.lamp.position.set(20, 38, 22); W.lamp.castShadow = true; W.lamp.shadow.mapSize.set(2048, 2048); W.lamp.shadow.bias = -.001; sc.add(W.lamp);
  W.hemi = new THREE.HemisphereLight(C('#8a96b4'), C('#cfd6e4'), .35); sc.add(W.hemi);
  W.moon = new THREE.DirectionalLight(C('#b4c4ec'), .6); W.moon.position.set(-150, 300, -200); W.moon.castShadow = true; W.moon.shadow.mapSize.set(4096, 4096); Object.assign(W.moon.shadow.camera, { left: -140, right: 140, top: 140, bottom: -140, near: 10, far: 900 }); W.moon.shadow.bias = -.0005; sc.add(W.moon);
  W.storm = snowField(14000, [300, 220, 300], { size: .3, fall: 7, wind: 18, alpha: 0 }); W.stormFar = snowField(9000, [1400, 900, 1400], { size: 1.4, fall: 12, wind: 40, alpha: 0 });
  W.gale = galeSnow(12000, [260, 180, 260], { size: .22 }); W.galeFar = galeSnow(16000, [1400, 600, 1400], { size: 1.3, wind: [200, -36, -52] });   // 狂风横着刮的雪（暴雪那几镜才开）
  sc.add(W.storm, W.stormFar, W.gale, W.galeFar); sc.userData.noDepth.push(W.storm, W.stormFar, W.gale, W.galeFar, W.burst);
  // 泪结冰：冰的材质 + 一圈小冰刺
  W.iceM = new THREE.MeshPhysicalMaterial({ color: C('#eaf4ff'), roughness: .3, transmission: .45, thickness: .3, ior: 1.31, clearcoat: 1, clearcoatRoughness: .2 });
  W.spikes = new THREE.Group(); for (let i = 0; i < 9; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(.035, .16, 5).translate(0, .08, 0), W.iceM); const a = i * 2.4, b = .4 + (i % 3) * .5; c.quaternion.setFromUnitVectors(V3(0, 1, 0), V3(Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b) + .3).normalize()); c.position.copy(V3(Math.cos(a) * Math.sin(b), Math.cos(b), Math.sin(a) * Math.sin(b)).multiplyScalar(.18)); W.spikes.add(c); }
  W.spikes.visible = false;
}
// 四面墙被风推开往外倒：越倒越快，0.5 秒拍到地上，砸地后弹一下；砸地那一刻墙底下喷出雪浪。t0 = 开始倒
function boxFall(t, t0) {
  const W = SN, ts = [];
  W.walls.forEach((w, i) => { const s = t0 + [0, .1, .05, .15][i], T = .5, tau = t - s, k = Math.max(0, Math.min(1, tau / T));
    let a = Math.PI / 2 * k * k; if (tau > T) a = Math.PI / 2 - .07 * Math.exp(-5 * (tau - T)) * Math.abs(Math.sin(12 * (tau - T)));
    w.g.rotation.set(0, 0, 0); w.g.rotation[w.axis] = w.sgn * a; ts.push(s + T); });
  W.burst.material.uniforms.uT.value = t; W.burst.material.uniforms.uTs.value.set(...ts);
}
const snPx = (cam) => GL.height / 2 / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));   // 一个单位在 1 远处占几个像素
// 狂风里的雪：每片按自己的速度拉成一小段（出图没有运动模糊，圆点看不出快），一阵一阵成片顺着风扫过去。n 片，在镜头周围 size3 的盒子里循环
function galeSnow(n, size3, o = {}) {
  const q = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = n;
  const seed = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) seed[i] = KIT.hash(i >> 2, 70 + (i & 3));
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(seed, 4));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    uniforms: { uT: { value: 0 }, uS: { value: V3(...size3) }, uC: { value: V3(0, 0, 0) }, uWind: { value: V3(...(o.wind || [130, -24, -34])) }, uSize: { value: o.size ?? .22 }, uStreak: { value: o.streak ?? .038 },
      uRes: { value: new THREE.Vector2(1920, 1080) }, uPx: { value: 1000 }, uAlpha: { value: 0 }, uCol: { value: C(o.color || '#eef3ff') } },
    vertexShader: `attribute vec4 seed; uniform float uT, uSize, uStreak, uPx; uniform vec3 uS, uC, uWind; uniform vec2 uRes; varying vec2 vQ; varying float vA;
      void main(){
        float sp = .65 + seed.w * .7, ph = uT * (1.1 + seed.z * 1.9) + seed.x * 40.0;
        vec3 w = seed.xyz * uS + uWind * uT * sp + vec3(sin(ph), .6 * cos(ph * 1.3), cos(ph * .8)) * 2.5;
        vec3 p = uC + mod(w - uC + uS * .5, uS) - uS * .5, v = uWind * sp;
        vec4 a = projectionMatrix * viewMatrix * vec4(p, 1.0), b = projectionMatrix * viewMatrix * vec4(p - v * uStreak, 1.0);
        vA = 0.0; vQ = vec2(0.0); gl_Position = vec4(0.0, 0.0, 2.0, 1.0); if (a.w < 2.0 || b.w < 1.0) return;
        vec2 h = a.xy / a.w * uRes * .5, tl = b.xy / b.w * uRes * .5, d = h - tl; float L = length(d), wd = max(1.2, uSize * (.5 + seed.w) * uPx / a.w);
        vec2 n = L > .001 ? d / L : vec2(0.0, 1.0); L = max(L, wd);
        vec2 pix = h - n * L * (.5 - position.y) + vec2(n.y, -n.x) * wd * position.x * 1.6;   // 头在这一帧的位置，尾巴拖在它来的方向（横向取 (n.y, -n.x)：反过来三角形背朝镜头被剔掉）
        gl_Position = vec4(pix / (uRes * .5) * a.w, a.z, a.w); vQ = position.xy * 2.0;
        vec3 e = mod(w - uC + uS * .5, uS) / uS; float edge = smoothstep(0.0, .08, e.x) * smoothstep(1.0, .92, e.x) * smoothstep(0.0, .08, e.y) * smoothstep(1.0, .92, e.y) * smoothstep(0.0, .08, e.z) * smoothstep(1.0, .92, e.z);
        vec2 gd = normalize(uWind.xz); float gust = .3 + .7 * smoothstep(-.4, .9, sin(dot(p.xz, gd) * .016 - uT * length(uWind.xz) * .016 + seed.y * .9));   // 浓的一片顺着风扫过去
        vA = edge * gust * smoothstep(3.0, 12.0, a.w) * min(1.0, wd * 2.0 / L + .35);   // 贴着镜头的不画；拉得越长越淡
      }`,
    fragmentShader: `uniform vec3 uCol; uniform float uAlpha; varying vec2 vQ; varying float vA;
      void main(){ float a = smoothstep(1.0, .25, abs(vQ.x)) * smoothstep(-1.0, -.4, vQ.y) * smoothstep(1.0, .75, vQ.y) * vA * uAlpha; if (a < .004) discard; gl_FragColor = vec4(uCol, a); }` });
  const p = new THREE.Mesh(g, m); p.frustumCulled = false; p.renderOrder = 6;
  p.userData.set = (t, cam, a) => { const u = m.uniforms; u.uT.value = t; u.uC.value.copy(cam.position); u.uAlpha.value = a; u.uRes.value.set(GL.width, GL.height); u.uPx.value = snPx(cam); };
  return p;
}
// 雪浪：每面墙砸地时从墙底下往外喷一大片软雪雾，贴着地滚开、往上翻，再被风带走。顺序和 W.walls 一样：后、前、左、右
function powderBurst(n) {
  const g = new THREE.BufferGeometry(), seed = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) seed[i] = KIT.hash(i >> 2, 80 + (i & 3));
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    uniforms: { uT: { value: 0 }, uTs: { value: new THREE.Vector4(1e4, 1e4, 1e4, 1e4) }, uB: { value: V3(BOX.w / 2, BOX.d / 2, BOX.h) }, uWind: { value: V3(130, 0, -34) }, uPx: { value: 1000 }, uCol: { value: C('#e9eff9') } },
    vertexShader: `attribute vec4 seed; uniform float uT, uPx; uniform vec4 uTs; uniform vec3 uB, uWind; varying float vA;
      void main(){
        float fi = floor(seed.x * 4.0), ts = fi < .5 ? uTs.x : fi < 1.5 ? uTs.y : fi < 2.5 ? uTs.z : uTs.w, age = uT - ts;
        vA = 0.0; gl_PointSize = 0.0; gl_Position = vec4(0.0, 0.0, 2.0, 1.0); if (age <= 0.0) return;
        vec2 nrm = fi < .5 ? vec2(0.0, -1.0) : fi < 1.5 ? vec2(0.0, 1.0) : fi < 2.5 ? vec2(-1.0, 0.0) : vec2(1.0, 0.0);
        float hw = fi < 1.5 ? uB.x : uB.y, ext = fi < 1.5 ? uB.y : uB.x, sd = seed.z * 2.0 - 1.0;
        vec2 tg = vec2(-nrm.y, nrm.x), p0 = nrm * (ext + uB.z * (.15 + .9 * seed.y)) + tg * sd * (hw + 6.0);   // 倒下的墙底下
        float k = 3.0, s = 1.0 - exp(-k * age), v = 80.0 + 170.0 * seed.w;
        vec2 xz = p0 + (nrm * v + tg * sd * 40.0) * s / k + uWind.xz * .9 * (age - s / k);   // 先冲出去、被空气拖慢，再顺风飘
        float y = 1.0 + (5.0 + 18.0 * seed.y * seed.y) * (1.0 - exp(-2.2 * age));   // 贴着地滚，少数翻高
        vec4 mv = viewMatrix * vec4(xz.x, y, xz.y, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = min((3.5 + 8.0 * seed.w) * (.5 + 1.1 * (1.0 - exp(-1.5 * age))) * uPx / max(-mv.z, 1.0), 500.0);
        vA = smoothstep(0.0, .4, age) * exp(-.9 * age) * (.55 + .45 * seed.y) * .35;   // 0.4 秒涌起、0.8 秒散掉一半（原来 0.05 秒冒出来、0.4 秒散一半，审片判成闪一下；4K 成片量到 224.2s 还贴着门槛，再放慢）
      }`,
    fragmentShader: `uniform vec3 uCol; varying float vA;
      void main(){ float r = length(gl_PointCoord - .5) * 2.0, a = pow(max(0.0, 1.0 - r), 1.6) * vA * .42; if (a < .003) discard; gl_FragColor = vec4(uCol, a); }` });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 4; return p;
}
