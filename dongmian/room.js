// room.js —— 内景世界 ROOM：阁楼小屋。窗在后墙 z=0（窗洞 x -9..9，y 14..38），窗台座 y=14、深 7（z 0..7）。
// 窗外是一块「背景板」：每帧把 STREET 从窗口的位置拍一张贴上去（微缩片场的天幕做法）。
let RM;
const WIN = { x0: -9, x1: 9, y0: 14, y1: 38 };
function glassMat() {   // 雾 + 霜：雾按遮罩（手指擦过的地方透明），霜从窗边往里长
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { tMask: { value: null }, uBr: { value: new THREE.Vector3(.5, .3, 0) }, uBrR: { value: .5 }, uFog: { value: .8 }, uFrost: { value: 0 }, uWarm: { value: C('#d9cbb8') }, uCold: { value: C('#c8d8f0') }, uT: { value: 0 }, uLit: { value: 1 } },
    vertexShader: `varying vec2 vUv; varying vec3 vW; void main(){ vUv = uv; vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
    fragmentShader: SHELL_GLSL + `uniform sampler2D tMask; uniform float uFog, uFrost, uT, uLit; uniform vec3 uWarm, uCold, uBr; uniform float uBrR; varying vec2 vUv;
      float fbm(vec3 p){ float a = .5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * vn(p); p *= 2.03; a *= .5; } return s; }
      void main(){
        float m = texture2D(tMask, vUv).a;   // 1 = 有雾，0 = 擦掉了（读 alpha：全透明像素的 RGB 在画布转 GPU 加速后不可靠）
        float n = fbm(vec3(vUv * 9.0, 1.3));
        float bth = uBr.z * smoothstep(uBrR, .0, length((vUv - uBr.xy) * vec2(1.0, 1.33))) * (.55 + .45 * fbm(vec3(vUv * 5.0, uT * .3)));   // 一口哈气：一团暖白雾
        float fog = min(1.0, uFog * m * (.62 + .38 * n) + bth);
        // 霜：离窗框越近越早长出来，带枝杈的冰纹
        vec2 e = min(vUv, 1.0 - vUv); float edge = min(e.x * 1.3, e.y);
        float br = abs(fbm(vec3(vUv * 13.0, 4.0)) * 2.0 - 1.0); float fern = smoothstep(.28, .0, br) * .55 + fbm(vec3(vUv * 30.0, 9.0)) * .35;   // 冰纹粗一点、柔一点，镜头动时不闪
        float grow = uFrost * .62 - edge + n * .12;
        float frost = smoothstep(0.0, .06, grow) * (.35 + .65 * fern) * m;
        vec3 col = mix(uWarm * uLit * (1.0 + bth * .25), uCold, clamp(frost * 1.2, 0.0, 1.0));
        float a = clamp(fog * .7 + frost * .95, 0.0, .97);
        gl_FragColor = vec4(col * (1.0 + frost * .25), a);
      }` });
}
function thimbleCup() {   // 顶针大小的陶杯：奶白釉、杯沿一圈蓝线、杯把；咖啡面上有一层皮
  const G = new THREE.Group();
  const pts = [[.001, 0], [.7, 0], [.8, .03], [.84, .12]];   // 外壁：圈足 → 鼓肚 → 杯沿外圈
  for (let i = 0; i <= 16; i++) { const u = i / 16; pts.push([.9 + .1 * Math.sin(u * Math.PI * .9) + .04 * u, .14 + u * 2.06]); }
  pts.push([.99, 2.25], [.96, 2.3], [.91, 2.31], [.87, 2.28], [.855, 2.2]);   // 圆杯沿（壁厚约 1.3 毫米）
  for (let i = 1; i <= 10; i++) { const u = i / 10; pts.push([.855 - .06 * u - .03 * Math.sin(u * Math.PI), 2.2 - u * 1.9]); }   // 内壁往下收
  pts.push([.6, .26], [.001, .24]);
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 64), ceramic('#efe6d6', { rough: .3 })); body.castShadow = body.receiveShadow = true; G.add(body);
  const band = new THREE.Mesh(new THREE.TorusGeometry(1.025, .035, 8, 64), ceramic('#3d5a8a')); band.rotation.x = Math.PI / 2; band.position.y = 1.95; G.add(band);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(.5, .12, 14, 32, Math.PI * 1.25), ceramic('#efe6d6', { rough: .3 })); handle.position.set(1.12, 1.2, 0); handle.rotation.z = -Math.PI * .65; G.add(handle);
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(.82, 48), new THREE.MeshPhysicalMaterial({ color: C('#3a2012'), roughness: .25, clearcoat: .6, clearcoatRoughness: .3 })); coffee.rotation.x = -Math.PI / 2; coffee.position.y = 1.85; G.add(coffee);
  const skin = new THREE.Mesh(new THREE.RingGeometry(.5, .8, 48), new THREE.MeshStandardMaterial({ color: C('#6b4a30'), roughness: .6, transparent: true, opacity: .55 })); skin.rotation.x = -Math.PI / 2; skin.position.y = 1.86; G.add(skin);
  const sugar = new THREE.Mesh(new KIT.RoundedBoxGeometry(.42, .42, .42, 2, .06), new THREE.MeshStandardMaterial({ color: C('#fbf7ee'), roughness: .9, bumpMap: KIT.feltBump, bumpScale: 1.5 })); sugar.position.set(.3, 1.9, -.25); sugar.rotation.set(.2, .5, .1); G.add(sugar);
  // 热气：一张朝镜头的板，片元里用流动的噪声画几缕卷着往上的白汽；uA 总量，uCut 从上往下收（断掉）
  const sm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uA: { value: 1 }, uCut: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0); c.xy += position.xy; gl_Position = projectionMatrix * c; }`,
    fragmentShader: SHELL_GLSL + `uniform float uT, uA, uCut; varying vec2 vUv;
      float fbm(vec3 p){ float a = .5, s = 0.0; for (int i = 0; i < 4; i++){ s += a * vn(p); p *= 2.1; a *= .5; } return s; }
      void main(){ vec2 q = vUv; float h = q.y; float x = q.x - .5 + sin(h * 6.0 - uT * 1.3) * .08 * h + (fbm(vec3(h * 3.0, uT * .4, 1.0)) - .5) * .25 * h;
        float band = smoothstep(.16 + .2 * h, 0.0, abs(x)); float n = fbm(vec3(x * 6.0, h * 3.0 - uT * .9, uT * .2));
        float a = band * smoothstep(.25, .75, n + .2 * (1.0 - h)) * smoothstep(0.0, .1, h) * smoothstep(uCut, uCut - .35, h) * .35 * uA;
        if (a < .003) discard; gl_FragColor = vec4(vec3(.96, .95, .93), a); }` });
  const sp = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 5.5), sm); sp.geometry.translate(0, 2.75, 0); sp.position.set(0, 2.0, 0); sp.visible = false; G.add(sp);   // 用户嫌假，不用
  G.userData.steam = sm; return G;
}
function buildRoom() {
  const W = makeWorld({ fov: 30, bloom: .45 }); const sc = W.sc; RM = W; W.bokeh.materialBokeh.uniforms.uJit.value = 1;   // 景深采样逐像素转一下：不然虚得多的地方拼出一格格方块和锯齿边（用户 11/28）
  sc.background = C('#0c0a0a');
  // 后墙（带窗洞）
  const wallM = new THREE.MeshStandardMaterial({ map: wallpaperTex(21), roughness: .92, bumpMap: KIT.paperBump, bumpScale: .6 }); wallM.map.repeat.set(3, 3);
  const wallS = new THREE.Shape(); wallS.moveTo(-80, -10); wallS.lineTo(80, -10); wallS.lineTo(80, 70); wallS.lineTo(-80, 70); wallS.lineTo(-80, -10);
  const hole = new THREE.Path(); hole.moveTo(WIN.x0, WIN.y0); hole.lineTo(WIN.x1, WIN.y0); hole.lineTo(WIN.x1, WIN.y1); hole.lineTo(WIN.x0, WIN.y1); hole.lineTo(WIN.x0, WIN.y0); wallS.holes.push(hole);
  const wg = new THREE.ExtrudeGeometry(wallS, { depth: 3, bevelEnabled: false }); wg.translate(0, 0, -3);
  { const uv = wg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 40, uv.getY(i) / 40); }
  const wall = new THREE.Mesh(wg, wallM); wall.receiveShadow = true; wall.castShadow = true; sc.add(wall);
  // 窗框（巴沙木）、十字棂、窗台座
  const fw = wood({ tint: '#b08a62', rx: .3, ry: 1 }), ins = 1.1;
  for (const [x, y, w, h] of [[0, WIN.y1 + .6, WIN.x1 - WIN.x0 + 3.4, 1.6], [WIN.x0 - .9, (WIN.y0 + WIN.y1) / 2, 1.6, WIN.y1 - WIN.y0], [WIN.x1 + .9, (WIN.y0 + WIN.y1) / 2, 1.6, WIN.y1 - WIN.y0]]) {
    const b = new THREE.Mesh(new KIT.RoundedBoxGeometry(w, h, 4, 2, .25), fw); b.position.set(x, y, -1.2); b.castShadow = b.receiveShadow = true; sc.add(b);
  }
  for (const [x, y, w, h] of [[0, (WIN.y0 + WIN.y1) / 2, .7, WIN.y1 - WIN.y0], [0, WIN.y0 + (WIN.y1 - WIN.y0) * .58, WIN.x1 - WIN.x0, .7]]) { const b = new THREE.Mesh(new KIT.RoundedBoxGeometry(w, h, 1.2, 2, .15), fw); b.position.set(x, y, -1.6); b.castShadow = true; sc.add(b); }
  const seat = new THREE.Mesh(new KIT.RoundedBoxGeometry(30, 2.4, 10, 3, .5), wood({ tint: '#9a7652', rx: 2, ry: .3 })); seat.position.set(0, WIN.y0 - 1.35, 2); seat.receiveShadow = seat.castShadow = true; sc.add(seat);   // 顶面比窗洞底面低一点，不然两个面抢深度、一闪一闪
  const cushion = new THREE.Mesh(new KIT.RoundedBoxGeometry(16, 1.4, 7, 4, .6), knit('#7b8fa8', { rx: 8, ry: 4 })); cushion.position.set(4, WIN.y0 + .6, 3); cushion.receiveShadow = true; sc.add(cushion);
  // 玻璃（雾 + 霜）
  W.fogCanvas = document.createElement('canvas'); W.fogCanvas.width = 2048; W.fogCanvas.height = 2731;   // 片名坐标按 1024 宽写，画的时候放大
  W.fogTex = new THREE.CanvasTexture(W.fogCanvas); W.fogTex.colorSpace = THREE.NoColorSpace;
  W.glass = glassMat(); W.glass.uniforms.tMask.value = W.fogTex;
  const gl = new THREE.Mesh(new THREE.PlaneGeometry(WIN.x1 - WIN.x0, WIN.y1 - WIN.y0), W.glass); gl.position.set(0, (WIN.y0 + WIN.y1) / 2, -1.9); sc.add(gl); sc.userData.noDepth.push(gl); W.glassMesh = gl;   // 玻璃和毛壳一样按远近排序（原来固定最后画：屋里拍时玻璃在毛后面却后画，被毛写的深度挡掉，毛的轮廓外一圈漏掉玻璃，发花、锯齿，用户 11/28）
  // 背景板：窗外的小巷
  W.backRT = new THREE.WebGLRenderTarget(2048, 1152, { type: THREE.HalfFloatType, colorSpace: THREE.LinearSRGBColorSpace, samples: 0, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  // 背景板自己能先虚（uBias = mipmap 层级）：玻璃写进深度、景深不再虚它时用
  W.backMat = new THREE.ShaderMaterial({ uniforms: { map: { value: W.backRT.texture }, uBias: { value: 0 }, uGain: { value: 1 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D map; uniform float uBias, uGain; varying vec2 vUv; void main(){ vec3 c = texture2D(map, vUv, uBias).rgb * .6 + texture2D(map, vUv, uBias + 1.0).rgb * .4; gl_FragColor = vec4(c * uGain, 1.0); }` });   // uGain：窗外换景时慢慢亮起来
  const back = new THREE.Mesh(new THREE.PlaneGeometry(150, 84.4), W.backMat); back.position.set(0, 26, -70); sc.add(back); W.back = back;
  W.backCam = new THREE.PerspectiveCamera(58, 16 / 9, 1, 4000);
  // 燕羽：别在右边窗框上
  
  // 地板（旧木板）和屋里的东西：茶杯床、蜡烛（离窗远一点）、火柴盒、坐垫上一根燕羽
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(220, 140), wood({ rx: 6, ry: 4, tint: '#a07a58' })); floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0, 70); floor.receiveShadow = true; sc.add(floor);
  W.bed = teacupBed(); W.bed.position.set(34, 0, 26); W.bed.rotation.y = -.5; sc.add(W.bed);
  W.candle = candle(); W.candle.position.set(24, 0, 30); sc.add(W.candle);
  W.box = matchbox(); W.box.position.set(-1.5, 15.3, 5.3); W.box.rotation.y = .15; sc.add(W.box);   // 离她的脚留出 1 厘米多，不穿进盒子
  W.yarn = new THREE.Group(); sc.add(W.yarn);
  W.feather2 = featherMesh(); W.feather2.scale.setScalar(.8); W.feather2.rotation.set(-Math.PI / 2 + .05, 0, -.9); W.feather2.position.set(6.2, 15.36, 6.6); sc.add(W.feather2);
  // 人物和道具
  W.d = dormouse(); sc.add(W.d);
  W.cup = thimbleCup(); sc.add(W.cup); W.cup.traverse(o => { if (o.material && o.material.type === 'ShaderMaterial') sc.userData.noDepth.push(o); });
  // 光：屋里一盏暖灯（画外右前方），窗外冷光进来
  const lamp = new THREE.PointLight(C('#ffb46a'), 2600, 0, 2); lamp.position.set(26, 30, 30); lamp.castShadow = true; lamp.shadow.mapSize.set(4096, 4096); lamp.shadow.bias = -.001; lamp.shadow.radius = 6; sc.add(lamp); W.lampL = lamp;
  const coldL = new THREE.SpotLight(C('#8aa6e8'), 2200, 0, .55, .8, 2); coldL.position.set(0, 30, -40); coldL.target.position.set(0, 10, 10); coldL.castShadow = true; coldL.shadow.mapSize.set(2048, 2048); sc.add(coldL, coldL.target); W.coldL = coldL;
  const fill = new THREE.HemisphereLight(C('#5a6a8e'), C('#3a281a'), .9); sc.add(fill);
  const pm = new THREE.PMREMGenerator(R); sc.environment = pm.fromScene(roomEnvScene(), .02).texture; sc.environmentIntensity = .35;
  return W;
}
function roomEnvScene() {   // 给玻璃珠眼睛、陶杯一个有窗和暖灯的环境反射
  const s = new THREE.Scene(); s.background = C('#1a1410');
  const glow = canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, '#fff'); gr.addColorStop(.45, '#bbb'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const win = new THREE.Mesh(new THREE.CircleGeometry(3.2, 48), new THREE.MeshBasicMaterial({ color: C('#9fb8ff').multiplyScalar(3), map: glow })); win.position.set(0, 1, -8); s.add(win);   // 窗：中间亮、边上渐暗的圆光斑（原来是长方形平面，光滑的瓷、玻璃珠上映成硬边方块，用户 11/27）
  const lmp = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 8), new THREE.MeshBasicMaterial({ color: C('#ffb46a').multiplyScalar(8) })); lmp.position.set(7, 6, 7); s.add(lmp);
  return s;
}
function featherMesh() {   // 燕子的羽毛：羽轴 + 两边羽片，藏青带一点金属蓝
  const G = new THREE.Group(), s = new THREE.Shape();
  s.moveTo(0, 0); s.bezierCurveTo(.55, .6, .6, 3.2, .05, 5.2); s.bezierCurveTo(-.45, 3.4, -.5, .8, 0, 0);
  const vane = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .04, bevelEnabled: false }), new THREE.MeshPhysicalMaterial({ color: C('#1b2550'), roughness: .5, sheen: 1, sheenColor: C('#5b7ad0'), sheenRoughness: .3, side: THREE.DoubleSide, bumpMap: KIT.feltBump, bumpScale: 1 }));
  vane.castShadow = true; G.add(vane);
  const shaft = new THREE.Mesh(tube([[0, -.8, .03], [0, 2.5, .05], [.04, 5.1, .03]], .045, .015, 20, 6), new THREE.MeshStandardMaterial({ color: C('#d8d2c4'), roughness: .5 })); G.add(shaft);
  return G;
}
// 背景板：从她窗口的位置拍外景（只在内景镜头需要窗外时调）
function roomBacking(t, flick, glow = flick, look) {
  const c = RM.backCam; c.position.set(HER.x + 6, HER.winY + 2, HER.z); c.lookAt(...(look || [HER.x + 62, HER.winY - 24, HER.z + 26]));
  ST.lamp.userData.set(flick, glow); ST.snow.userData.set(t, c, null); ST.snowFar.userData.set(t, c, null);
  R.toneMapping = THREE.NoToneMapping; R.setRenderTarget(RM.backRT); R.render(ST.sc, c); R.setRenderTarget(null);
}
// 雾遮罩：fill 是雾的底；draw(g) 在上面擦（destination-out）
function fogMask(fn, refog = 0) {   // refog 0..1：新雾整片均匀地盖回去
  const g = RM.fogCanvas.getContext('2d'), w = RM.fogCanvas.width, h = RM.fogCanvas.height;
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
  if (fn) { g.save(); g.scale(w / 1024, w / 1024); g.globalCompositeOperation = 'destination-out'; fn(g, w, h); g.restore(); }
  if (refog > 0) { g.save(); g.globalAlpha = refog; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); g.restore(); }
  RM.fogTex.needsUpdate = true;
}

// 写字的小手（第一人称）：指尖在原点，手臂沿 +z 伸向画外
function pawRig() {
  const G = new THREE.Group(), fur = felt('#c9792f', { sheen: '#f6c27a' }), pink = felt('#e9ad9c');
  const arm = fuzzy(tube([[0, -.2, 1.0], [0, -.5, 4], [0, -.4, 12]], (u) => .42 + u * .2, 0, 24, 14), fur, { len: .12, density: 11 }); G.add(arm);
  const hand = new THREE.Mesh(blob(20, (v) => { v.x *= .5; v.y *= .26; v.z = v.z * .48 + .6; }), pink); hand.rotation.x = -.5; G.add(hand);
  for (let f = 0; f < 4; f++) { const L = f === 1 ? .5 : .28, fg = new THREE.Mesh(new THREE.CapsuleGeometry(.085, L, 4, 8), pink); fg.rotation.x = Math.PI / 2 - (f === 1 ? 0 : .5); fg.rotation.y = (f - 1.5) * .25; fg.position.set((f - 1.5) * .2, f === 1 ? 0 : -.08, f === 1 ? L / 2 + .02 : .3); G.add(fg); }
  G.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return G;
}
function posePaw(G, tip, toward) { G.position.set(...tip); G.lookAt(...toward); }

// 窗玻璃要不要写进深度：对焦在玻璃上的镜头写（雾、擦出的字清楚），背景板改成自己先虚；别的镜头不写（窗外交给景深）
function glassInDepth(on, bias = 4) {
  const L = RM.sc.userData.noDepth, i = L.indexOf(RM.glassMesh);
  if (on && i >= 0) L.splice(i, 1); if (!on && i < 0) L.push(RM.glassMesh);
  RM.backMat.uniforms.uBias.value = on ? bias : 0;
}
