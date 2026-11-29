// summer.js —— 回忆世界 SUMMER（第 13–15 句）：夏夜屋顶（没有雪的卡纸房子）、吊线卡纸弯月、吊线纸星、萤火。单位厘米。
let SU;
const RIDGE = { h: 40, rh: 44 * .38 };   // 她坐的那栋：墙高 40、屋顶高（rh = 进深 44 × .38）
function crescentShape(R = 10, r = 8.8, d = 3.0) {   // 外圆减去右移的内圆：开口朝 +x
  const xi = (R * R - r * r + d * d) / (2 * d), yi = Math.sqrt(R * R - xi * xi), a0 = Math.atan2(yi, xi), b0 = Math.atan2(yi, xi - d), s = new THREE.Shape();
  for (let i = 0; i <= 64; i++) { const a = a0 + (2 * Math.PI - 2 * a0) * i / 64; i ? s.lineTo(R * Math.cos(a), R * Math.sin(a)) : s.moveTo(R * Math.cos(a), R * Math.sin(a)); }
  for (let i = 1; i < 64; i++) { const b = -b0 - (2 * Math.PI - 2 * b0) * i / 64; s.lineTo(d + r * Math.cos(b), r * Math.sin(b)); }
  s.closePath(); return s;
}
function moonTex() {   // 卡纸月亮：奶白纸，水彩晕的淡黄斑和几圈浅环形山，边上压暗一点（UV = 月亮平面坐标 -11..11）
  const r = KIT.rng(91);
  const t = canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#fff3d8'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { const x = r() * w, y = r() * h, rr = 10 + r() * 70; g.fillStyle = ['#f6deaa', '#fde9c0', '#efd3a0'][Math.floor(r() * 3)]; g.globalAlpha = .06 + r() * .07; g.beginPath(); g.arc(x, y, rr, 0, 6.28); g.fill(); }
    for (let i = 0; i < 16; i++) { const x = r() * w, y = r() * h, rr = 12 + r() * 40; g.globalAlpha = .22; g.strokeStyle = '#d9bd88'; g.lineWidth = 3 + r() * 4; g.beginPath(); g.arc(x, y, rr, 0, 6.28); g.stroke();
      g.globalAlpha = .12; g.fillStyle = '#e8cd96'; g.fill(); }
    for (let i = 0; i < 12000; i++) { const v = r() < .5 ? 255 : 150; g.globalAlpha = .04 + r() * .05; g.fillStyle = `rgb(${v},${v},${v * .9 | 0})`; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1); }
    g.globalAlpha = 1;
  }, { srgb: true });
  t.repeat.set(1 / 22, 1 / 22); t.offset.set(.5, .5); return t;
}
function paperMoon() {   // 厚卡纸弯月（R=16 厘米，厚 3 厘米）挂在细线上；rig 是吊点，moon 是月亮本身
  const tex = moonTex(), m = paper('#ffffff', { bump: .4, m: { map: tex, emissive: C('#ffe2a8'), emissiveMap: tex, emissiveIntensity: .8 } });
  const g = new THREE.ExtrudeGeometry(crescentShape(), { depth: 1.6, bevelEnabled: true, bevelThickness: .2, bevelSize: .2, bevelSegments: 2, curveSegments: 64 }); g.translate(0, 0, -.8); g.scale(1.6, 1.6, 1.6);
  const moon = new THREE.Mesh(g, m); moon.castShadow = true; moon.receiveShadow = true;
  const rig = new THREE.Group(); rig.add(moon);
  const thM = new THREE.MeshStandardMaterial({ color: C('#e6dccb'), roughness: .6 });
  const th = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, 1, 6).translate(0, .5, 0), thM); rig.add(th);
  const th2 = [0, 1].map(() => { const x = new THREE.Mesh(th.geometry, thM); rig.add(x); return x; });
  const L = new THREE.PointLight(C('#ffe6b5'), 6000, 0, 2); L.castShadow = true; L.shadow.mapSize.set(2048, 2048); L.shadow.bias = -.002; rig.add(L);
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uA: { value: .3 } }, vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform float uA; varying vec2 vUv; void main(){ float d = length(vUv - .5) * 2.0; gl_FragColor = vec4(vec3(1.0, .86, .6), exp(-d * d * 5.0) * smoothstep(1.0, .7, d) * uA); }` }));
  halo.scale.setScalar(64); halo.renderOrder = 3; rig.add(halo); rig.userData.halo = halo;
  halo.onBeforeRender = (r, s, cam) => { halo.parent.getWorldQuaternion(halo.quaternion).invert().multiply(cam.quaternion); halo.updateMatrixWorld(); };   // 渲染那一刻正对当前相机（原来在摆机位之前用上一镜的相机朝向，转场时侧着成一道光柱、转场一结束天突然亮一档）
  // pose(len, tilt, glow, smile)：len 吊线长（月亮顶到吊点），tilt 月亮自己转的角，smile 1 = 两根线吊着两个尖、尖朝上
  rig.userData.pose = (len, tilt, glow, smile = 0, cam, lit = 1) => {   // lit：月亮照别人的光（离得近时调小）
    moon.rotation.z = tilt; m.emissiveIntensity = glow; L.intensity = (2500 + 3500 * glow) * lit; halo.material.uniforms.uA.value = .05 + .07 * glow;
    const top = new THREE.Vector3(0, 16, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), tilt);
    if (smile >= .5) top.set(0, 0, 0); moon.position.set(-top.x, -len - top.y, 0); th.visible = smile < .5; th.position.set(0, -len, 0); th.scale.y = 900;
    const horns = [[5.26 * 1.6, 8.5 * 1.6], [5.26 * 1.6, -8.5 * 1.6]].map(([x, y]) => new THREE.Vector3(x, y, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), tilt).add(moon.position));
    th2.forEach((x, i) => { x.visible = smile >= .5; x.position.copy(horns[i]); x.scale.y = 900; });
    L.position.copy(moon.position).add(new THREE.Vector3(0, 4, 14)); halo.position.copy(moon.position).add(new THREE.Vector3(0, 0, -6));
  };
  rig.userData.moon = moon; return rig;
}
function paperStar(s = 1, seed = 1) {   // 吊线的卡纸五角星
  const sh = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? 1.0 : 2.3; i ? sh.lineTo(Math.cos(a) * rr, Math.sin(a) * rr) : sh.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } sh.closePath();
  const g = new THREE.ExtrudeGeometry(sh, { depth: .4, bevelEnabled: true, bevelThickness: .12, bevelSize: .12, bevelSegments: 2 }); g.translate(0, 0, -.2);
  const G = new THREE.Group(), st = new THREE.Mesh(g, paper('#ffe6a6', { bump: .3, m: { emissive: C('#ffd27a'), emissiveIntensity: 1.1 } })); st.castShadow = true; G.add(st);
  const th = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 900, 5).translate(0, 450 + 2.3, 0), new THREE.MeshStandardMaterial({ color: C('#e6dccb'), roughness: .6 })); G.add(th);
  G.scale.setScalar(s); G.userData.seed = seed; return G;
}
function fireflies(n) {   // 萤火：自己算景深的软光点（像雪那样），不交给景深后期去虚——小亮点被后期虚掉会变成一圈圈点；每只沿自己的慢轨迹飘、各自明灭
  const g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3), br = new Float32Array(n);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('b', new THREE.BufferAttribute(br, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uCol: { value: C('#d6ff8c') }, uPx: { value: 1000 }, uFocus: { value: 30 }, uAp: { value: 0 }, uMaxB: { value: 70 }, uSize: { value: .75 } },
    vertexShader: `attribute float b; uniform float uPx, uFocus, uAp, uMaxB, uSize; varying float vB, vS;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; float d = max(-mv.z, .5);
        float core = uSize * uPx / d, coc = min(uMaxB, uAp * abs(d - uFocus) / d), sz = clamp(core + coc * 2.0, 2.0, 220.0);
        gl_PointSize = sz; vS = core / sz; vB = b * max(vS * vS, .07); }`,
    fragmentShader: `uniform vec3 uCol; varying float vB, vS; void main(){ float r = length(gl_PointCoord - .5) * 2.0; if (r > 1.0) discard;
        float foc = exp(-r * r * 9.0) * 1.6 + exp(-r * r * 2.5) * .35, disc = smoothstep(1.0, .78, r) * (.85 + .15 * r);
        gl_FragColor = vec4(uCol * mix(disc, foc, smoothstep(.25, .75, vS)) * vB * 6.0, 1.0); }` });
  const P = new THREE.Points(g, m); P.frustumCulled = false; P.renderOrder = 6;
  const S = Array.from({ length: n }, (_, i) => ({ c: new THREE.Vector3(-60 + KIT.hash(i, 41) * 120, RIDGE.h + RIDGE.rh - 14 + KIT.hash(i, 42) * 46, -60 + KIT.hash(i, 43) * 80), f: [KIT.hash(i, 44), KIT.hash(i, 45), KIT.hash(i, 46)], ph: KIT.hash(i, 47) * 40 }));
  P.userData.at = (i, t) => { const s = S[i], f = s.f; return new THREE.Vector3(s.c.x + 7 * Math.sin(t * (.25 + .3 * f[0]) + s.ph), s.c.y + 3 * Math.sin(t * (.4 + .3 * f[1]) + s.ph * 1.3), s.c.z + 7 * Math.cos(t * (.22 + .3 * f[2]) + s.ph * .7)); };
  P.userData.blink = (i, t) => { const s = S[i]; return .12 + .88 * smooth01((Math.sin(t * (1.1 + 1.6 * s.f[1]) + s.ph) - .2) / .8); };
  P.userData.set = (t, fn) => { for (let i = 0; i < n; i++) { let p = P.userData.at(i, t), b = P.userData.blink(i, t); if (fn) [p, b] = fn(i, p, b); pos.set([p.x, p.y, p.z], i * 3); br[i] = b; }
    g.attributes.position.needsUpdate = true; g.attributes.b.needsUpdate = true; };
  P.userData.cam = (cam, w) => { const u = m.uniforms, b = w.bokeh.uniforms; u.uPx.value = GL.height / 2 / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)); u.uFocus.value = b.focus.value; u.uAp.value = b.aperture.value; u.uMaxB.value = b.maxblur.value; };
  P.userData.S = S; return P;
}
function buildSummer() {
  const W = makeWorld({ fov: 32, bloom: .42, exposure: 1.2, near: 2 }); const sc = W.sc; SU = W; W.bokeh.materialBokeh.uniforms.uJit.value = 1;
  sc.fog = new THREE.FogExp2(C('#1b2250'), .0011);
  W.sky = skyDome({ top: '#060a22', hor: '#2a2f66', glow: '#5a4278', stars: 1.3 }); sc.add(W.sky);
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), felt('#1f2c22', { rep: 80 })); gr.rotation.x = -Math.PI / 2; gr.receiveShadow = true; sc.add(gr);
  // 她坐的那栋：没有雪、没有烟囱；脊上加一排筒瓦，好坐
  const h0 = house(56, RIDGE.h, 44, 5, { bare: true, chimney: false, lit: .7 }); h0.rotation.z = 0; sc.add(h0); W.home = h0;
  RIDGE.y = RIDGE.h + RIDGE.rh + .5;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 59, 24), new THREE.MeshStandardMaterial({ color: C('#6a5a58'), roughness: .7, bumpMap: KIT.paperBump, bumpScale: .5 })); cap.rotation.z = Math.PI / 2; cap.position.y = RIDGE.y; cap.castShadow = cap.receiveShadow = true; sc.add(cap);
  RIDGE.seat = RIDGE.y + 1.25;
  // 小城：前面（-z）一片低一点的房子，两边几栋，后面几栋（反打用）
  const r = KIT.rng(17);
  for (let i = 0; i < 26; i++) { const back = i >= 21, x = back ? -120 + (i - 21) * 60 + r() * 20 : -190 + (i % 7) * 62 + r() * 25, z = back ? 110 + r() * 40 : -90 - Math.floor(i / 7) * 75 - r() * 25;
    const hh = house(34 + r() * 30, 22 + r() * 34, 30 + r() * 14, 11 + i, { bare: true, lit: .55, door: r() < .3 }); hh.position.set(x, 0, z); hh.rotation.y = (r() - .5) * .3 + (back ? Math.PI : 0); sc.add(hh); }
  const treeG = KIT.merge([part(new THREE.CylinderGeometry(.9, 1.4, 14, 8), '#3a2c22', MX([0, 7, 0])), ...[[0, 20, 0, 9], [-5, 15, 1, 6.5], [5.5, 16, -1, 7], [1, 26, 0, 6]].map(([x, y, z, s]) => part(blob(12, () => {}), (p, n) => C('#1f3d2a').lerp(C('#3f6a44'), smooth01(n.y)), MX([x, y, z], [0, 0, 0], s)))]);
  const tl = []; for (let i = 0; i < 22; i++) { const x = -200 + r() * 400, z = -60 - r() * 260; if (Math.abs(x) < 40 && z > -80) continue; tl.push({ x, y: 0, z, ry: r() * 6, tx: 0, tz: 0, s: .9 + r() * .8, ph: r() * 6, flex: 0 }); }
  sc.add(W.trees = field(treeG, felt('#ffffff', { vc: true }), tl, { fur: 3, len: .3, density: 1.5 })); W.treeList = tl;
  // 天边两层卡纸剪影山
  for (const [z, y0, col, amp] of [[-900, 0, '#141a3e', 70], [-1300, 0, '#1b2350', 120]]) { const s = new THREE.Shape(); s.moveTo(-2000, -50);
    for (let i = 0; i <= 40; i++) { const x = -2000 + i * 100; s.lineTo(x, y0 + amp * (.5 + .5 * Math.sin(i * .7 + z) * Math.sin(i * .23 + 1)) + 20); } s.lineTo(2000, -50); s.closePath();
    const m = new THREE.Mesh(new THREE.ShapeGeometry(s), paper(col, { m: { fog: false } })); m.position.z = z; sc.add(m); }
  // 光：天光、冷补光、月亮自己的光（在月亮里）
  W.hemi = new THREE.HemisphereLight(C('#5664a8'), C('#1a1c28'), .8); sc.add(W.hemi);
  const cool = new THREE.DirectionalLight(C('#9aaaf0'), .5); cool.position.set(60, 120, 80); sc.add(cool); W.cool = cool;
  W.moon = paperMoon(); sc.add(W.moon); sc.userData.noDepth.push(W.moon.userData.halo);
  W.stars = []; const rs = KIT.rng(23);
  for (let i = 0; i < 12; i++) { const st = paperStar(.7 + rs() * 1.1, i); st.position.set(-110 + rs() * 220, RIDGE.y + 25 + rs() * 75, -50 - rs() * 140); sc.add(st); W.stars.push(st); }
  W.eyes = [paperStar(1.6, 77), paperStar(1.6, 78)]; for (const e of W.eyes) { e.visible = false; sc.add(e); }
  W.ff = fireflies(90); sc.add(W.ff); sc.userData.noDepth.push(W.ff);
  W.ffL = [0, 1].map(() => { const l = new THREE.PointLight(C('#c8ff7a'), 0, 0, 2); sc.add(l); return l; });
}
function summerTick(t, cam) { SU.ff.userData.cam(cam, SU); for (const st of SU.stars) st.rotation.y = .7 * Math.sin(t * .45 + st.userData.seed * 1.7); for (const e of SU.eyes) e.rotation.y = .35 * Math.sin(t * .6 + e.userData.seed); SU.sky.material.uniforms.uMilky.value = 0; }
