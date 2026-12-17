// props.js —— 她手边的 3D 道具：火盆（三足小铜盆、炭火、火光）、旧信（宣纸面片，火线从一角烧过去，焦边发亮）
(() => {
const MZ = window.MZ = window.MZ || {}; MZ.S = MZ.S || {}; MZ.setup = MZ.setup || [];
const PR = MZ.prop = {};
MZ.setup.push(async (M) => {
  const X = MZ.X, T = X.THREE;
  // 火盆
  const br = PR.brazier = new T.Group();
  const bronze = new T.MeshStandardMaterial({ color: 0x6a4a2c, metalness: .65, roughness: .45 });
  const prof = [[0, 0], [.06, .005], [.13, .03], [.17, .075], [.185, .11], [.178, .115], [.16, .08], [.11, .045], [0, .04]].map(p => new T.Vector2(p[0], p[1]));
  const bowl = new T.Mesh(new T.LatheGeometry(prof, 40), bronze); bowl.position.y = .12; bowl.castShadow = bowl.receiveShadow = true; br.add(bowl);
  for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2, leg = new T.Mesh(new T.CylinderGeometry(.012, .016, .13, 8), bronze); leg.position.set(Math.cos(a) * .11, .065, Math.sin(a) * .11); leg.rotation.z = Math.cos(a) * .15; leg.rotation.x = -Math.sin(a) * .15; br.add(leg); }
  const coalM = PR.coalM = new T.MeshStandardMaterial({ color: 0x1a0c08, roughness: 1, emissive: 0xff480a, emissiveIntensity: 0 });
  const coals = new T.InstancedMesh(new T.IcosahedronGeometry(.028, 1), coalM, 18), mm = new T.Matrix4();
  for (let i = 0; i < 18; i++) { const a = M.hash(i, 61) * Math.PI * 2, r = Math.sqrt(M.hash(i, 62)) * .13; mm.compose(new T.Vector3(Math.cos(a) * r, .2 + M.hash(i, 63) * .02, Math.sin(a) * r), new T.Quaternion().setFromEuler(new T.Euler(i, i * 2, i * 3)), new T.Vector3(1, .7 + .5 * M.hash(i, 64), 1)); coals.setMatrixAt(i, mm); }
  br.add(coals);
  const flameM = X.smat({ add: true, transparent: true, depthWrite: false, side: T.DoubleSide, u: { uFT: { value: 0 }, uFK: { value: 0 } },
    vs: `uniform float uFT; varying vec2 vUv; varying vec3 vLocal;
      void main(){ vUv = uv; vLocal = position; float y2 = uv.y * uv.y;
        vec3 p = position;
        p.x += (sin(uFT * 8.5 + position.z * 28. + uv.y * 4.) * .018 + sin(uFT * 14. + position.x * 20.) * .007) * y2;
        p.z += (cos(uFT * 7.2 + position.x * 26. + uv.y * 3.5) * .016) * y2;
        vec4 w = modelMatrix * vec4(p, 1.); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fs: `uniform float uFT, uFK; varying vec2 vUv; varying vec3 vLocal;
      void main(){
        if (uFK <= .005) discard;
        float u = vUv.x * 2. - 1., v = vUv.y;
        float wid = max(.08, 1. - pow(v, .78) * .88);
        float core = exp(-pow(u / (.32 * wid), 2.));
        float n1 = vn(vec2(u * 3.2 + sin(v * 3. - uFT * 3.5) * .4, v * 3.4 - uFT * 4.2));
        float n2 = vn(vec2(u * 7. + v * 2., v * 5.5 - uFT * 6.5));
        float tongue = clamp(core * (.55 + .75 * n1) + (.35 * n2 - .14), 0., 1.);
        float env = smoothstep(0., .18, v) * smoothstep(1., .22, v) * smoothstep(1., .15, abs(u) / wid);
        float a = clamp(tongue * env * uFK * 1.45, 0., 1.);
        vec3 col = mix(vec3(1.15, .28, .04), vec3(1.45, .72, .14), smoothstep(.18, .68, core * (1. - v * .55)));
        col = mix(col, vec3(1.75, 1.45, .82), smoothstep(.62, .95, core * (1. - v * .65)));
        gl_FragColor = vec4(col * a * 1.35, 1.);
      }` });
  const flameG = new T.Group(), cardG = new T.PlaneGeometry(.20, .24, 6, 8);
  cardG.translate(0, .12, 0);
  for (let i = 0; i < 5; i++) {
    const m = new T.Mesh(cardG, flameM);
    m.rotation.y = (i / 5) * Math.PI + (i % 2 ? .2 : -.15);
    m.position.set(Math.cos(i * 2.1) * .018, .205, Math.sin(i * 2.1) * .018);
    m.scale.set(i === 0 ? 1.1 : .82 + .06 * (i % 3), i === 0 ? 1.15 : .85 + .1 * (i % 2), 1);
    m.castShadow = m.receiveShadow = false; m.frustumCulled = false; m.renderOrder = 6;
    flameG.add(m);
  }
  flameG.visible = false; br.add(flameG); PR.brazierFlame = flameG;
  const bl = PR.brazierLight = new T.PointLight(0xff8a3c, 0, 4.2, 2); bl.position.set(0, .35, 0); br.add(bl);
  // 旧信：宣纸 + 竖排墨字（看不清内容的墨点），烧的时候 uBurn 从 0 到 1
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 352; const g = cv.getContext('2d');
  g.fillStyle = '#efe2c6'; g.fillRect(0, 0, 256, 352); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(150,120,80,${.05 + .05 * M.hash(i, 71)})`; g.fillRect(M.hash(i, 72) * 256, M.hash(i, 73) * 352, 1 + M.hash(i, 74) * 6, 1); }
  g.fillStyle = 'rgba(30,24,20,.82)'; for (let c = 0; c < 7; c++) for (let r = 0; r < 12; r++) if (M.hash(c * 12 + r, 75) > .2) { const x = 210 - c * 30, y = 26 + r * 26; g.fillRect(x, y, 14, 4); g.fillRect(x + 5, y - 5, 3, 16); if (M.hash(c * 12 + r, 76) > .5) g.fillRect(x + 1, y + 8, 12, 3); }
  const tex = new T.CanvasTexture(cv); tex.colorSpace = T.SRGBColorSpace;
  const lm = PR.letterM = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { tP: { value: tex }, uBurn: { value: 0 }, uT: { value: 0 }, uLit: { value: new T.Color(1, 1, 1) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: X.GLSL + `uniform sampler2D tP; uniform float uBurn, uT; uniform vec3 uLit; varying vec2 vUv;
      void main(){ float v = (vUv.x * .6 + vUv.y * .8) / 1.4 + (vn(vUv * 7. + 3.) - .5) * .18; float f = uBurn * 1.25 - .1;
        if (v < f - .015) discard;
        vec3 c = pow(texture2D(tP, vUv).rgb, vec3(2.2)) * uLit;
        float ch = smoothstep(f + .07, f, v); c = mix(c, vec3(.03, .02, .015), ch);   // 焦边
        float ed = smoothstep(.03, 0., abs(v - f)); c += vec3(3.2, 1.1, .25) * ed * step(.001, uBurn) * (.7 + .3 * vn(vUv * 30. + uT * 4.));
        gl_FragColor = vec4(c, 1.); }` });
  const letter = PR.letter = new T.Mesh(new T.PlaneGeometry(.15, .21, 1, 1), lm); letter.visible = false;
});
// 把道具放进某个世界（换场景时挪过去）
PR.into = (sc) => { for (const o of [PR.brazier, PR.letter, PR.pin, PR.mark]) if (o && o.parent !== sc) sc.add(o); if (PR.goldM) PR.goldM.emissiveIntensity = 0; };   // 发光每个镜头自己设，不继承上一个镜头的
PR.setBrazier = (pos, k, t, M) => { const b = PR.brazier; b.position.set(...pos); PR.coalM.emissiveIntensity = k * (2.5 + .7 * M.noise(t * 2.5, 9)); PR.brazierLight.intensity = k * (1.35 + .35 * M.noise(t * 3.1, 4)); if (PR.brazierFlame) { PR.brazierFlame.visible = k > .01; const m = PR.brazierFlame.children[0].material; m.uniforms.uFT.value = t; m.uniforms.uFK.value = k; } };
// 金莲簪（他留下的）：簪身沿 +Y、长 15 cm，原点在簪身中点，簪头（三层莲瓣 + 莲蓬）在 +Y 端。PR.goldM.emissiveIntensity 让它发光
// 掌心莲纹：PR.markAt(V, side, { k 亮度, draw 笔顺进度 0..1 }) 贴在手心；PR.markPt(进度) → 那一笔此刻的世界坐标（簪尖跟着画）
// PR.hand(V, side) → { p 腕, f 指尖方向, u 手背方向, th 拇指方向 }（世界坐标，左右手一样用）；PR.pinAt(V, side, { at:[沿指,沿手背,沿拇指], dir:[同], roll }) 把簪放进手里
MZ.setup.push(async (M) => {
  const X = MZ.X, T = X.THREE;
  const col = (g, f) => { const a = g.attributes.position, c = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) c.set(f(a.getX(i), a.getY(i), a.getZ(i)), i * 3); g.setAttribute('color', new T.BufferAttribute(c, 3)); return g; };
  const gold = PR.goldM = new T.MeshStandardMaterial({ color: 0xe0ad4e, metalness: .85, roughness: .26, emissive: 0xffa53a, emissiveIntensity: 0, vertexColors: true, side: T.DoubleSide, envMap: X.env('dusk'), envMapIntensity: 1.2 });
  const pin = PR.pin = new T.Group(); pin.visible = false;
  pin.add(new T.Mesh(col(new T.CylinderGeometry(.0024, .0008, .15, 12), () => [1, 1, 1]), gold));
  for (const y of [.052, .058, .064]) { const r = new T.Mesh(col(new T.TorusGeometry(.0027, .0006, 6, 16), () => [1, 1, 1]), gold); r.rotation.x = Math.PI / 2; r.position.y = y; pin.add(r); }
  const ps = new T.Shape(); ps.moveTo(0, 0); ps.bezierCurveTo(.0075, .004, .0062, .012, 0, .018); ps.bezierCurveTo(-.0062, .012, -.0075, .004, 0, 0);
  const pg = new T.ShapeGeometry(ps, 10), pa = pg.attributes.position;
  for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), y = pa.getY(i); pa.setZ(i, -x * x * 30 + y * y * 3); }   // 瓣两边往里兜、瓣尖往外翻
  pg.computeVertexNormals(); col(pg, (x, y) => { const k = Math.min(1, Math.max(0, (y - .009) / .009)) ** 1.5; return [1 - .05 * k, 1 - .45 * k, 1 - .5 * k]; });   // 瓣尖一点胭脂
  const head = new T.Group(); head.position.y = .077; pin.add(head);
  for (const [n, tilt, s, off, r] of [[8, 1.05, 1.15, 0, .0035], [8, .7, 1, .5, .0028], [6, .35, .82, .25, .002]])
    for (let i = 0; i < n; i++) { const g = new T.Group(), m = new T.Mesh(pg, gold); g.rotation.y = (i + off) / n * Math.PI * 2; m.position.z = r; m.rotation.x = tilt; m.scale.setScalar(s); g.add(m); head.add(g); }
  const pod = new T.Mesh(col(new T.CylinderGeometry(.0042, .003, .005, 16), () => [1, .95, .8]), gold); pod.position.y = .004; head.add(pod);
  head.add(new T.Mesh(col(new T.SphereGeometry(.0034, 12, 8), () => [1, 1, 1]), gold));
  pin.traverse(o => { if (o.isMesh) o.castShadow = true; });
  // 莲纹：五瓣 + 一道水纹，按笔顺编号（g 通道 = 第几笔的进度，a = 线）
  const S = 256, cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), B = [.5, .80], strokes = [];
  const q = (a, c, b, n) => Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return [(1 - u) ** 2 * a[0] + 2 * u * (1 - u) * c[0] + u * u * b[0], (1 - u) ** 2 * a[1] + 2 * u * (1 - u) * c[1] + u * u * b[1]]; });
  const petal = (th, L, w) => { const tx = B[0] + Math.sin(th) * L, ty = B[1] - Math.cos(th) * L, mx = (B[0] + tx) / 2, my = (B[1] + ty) / 2, px = Math.cos(th) * w, py = Math.sin(th) * w;
    strokes.push([...q(B, [mx - px, my - py], [tx, ty], 20), ...q([tx, ty], [mx + px, my + py], B, 20).slice(1)]); };
  petal(0, .58, .16); petal(.5, .5, .13); petal(-.5, .5, .13); petal(1.0, .38, .1); petal(-1.0, .38, .1);
  strokes.push(q([.2, .87], [.5, .80], [.8, .87], 24));
  let tot = 0; const segs = []; for (const st of strokes) for (let i = 1; i < st.length; i++) { const l = Math.hypot(st[i][0] - st[i - 1][0], st[i][1] - st[i - 1][1]); segs.push([st[i - 1], st[i], tot, l]); tot += l; }
  g.fillStyle = 'rgb(0,255,0)'; g.fillRect(0, 0, S, S); g.lineCap = 'round'; g.lineWidth = S * .022;   // 不透明底：r = 线，g = 笔顺（底是 1，缩小混色时只会往「晚」偏，不会提前露出没画的笔）
  for (const [a, b, o, l] of [...segs].reverse()) { g.strokeStyle = `rgb(255,${Math.round((o + l / 2) / tot * 255)},0)`; g.beginPath(); g.moveTo(a[0] * S, a[1] * S); g.lineTo(b[0] * S, b[1] * S); g.stroke(); }   // 倒着画：交叠处留先画的那笔
  PR.markPath = (k) => { const d = M.clamp(k, 0, 1) * tot; for (const [a, b, o, l] of segs) if (d <= o + l) { const u = (d - o) / l; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; } return segs[segs.length - 1][1]; };
  const mm = PR.markM = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { tM: { value: new T.CanvasTexture(cv) }, uK: { value: 1 }, uDraw: { value: 1 }, uC: { value: new T.Color(1, .7, .28) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D tM; uniform float uK, uDraw; uniform vec3 uC; varying vec2 vUv;
      void main(){ vec4 m = texture2D(tM, vUv); float od = (m.g - (1. - m.r)) / max(m.r, .02), on = m.r * smoothstep(uDraw + .004, uDraw - .004, od);
        float tip = m.r * exp(-pow((od - uDraw) * 70., 2.)) * step(.002, uDraw) * step(uDraw, .995);
        gl_FragColor = vec4(uC * (on * 1.5 + tip * 5.) * uK, 1.); }` });
  const mk = PR.mark = new T.Mesh(new T.PlaneGeometry(.042, .042), mm); mk.visible = false; mk.renderOrder = 5; mk.frustumCulled = false;
  PR.hand = (V, side) => { const w = (n) => V.bones[side + n].getWorldPosition(new T.Vector3()), p = w('Hand'), sg = side === 'left' ? 1 : -1;   // 用指根、拇指骨的位置定方向，不靠骨骼轴
    const f = w('MiddleProximal').sub(p).normalize(), t0 = w('ThumbProximal').sub(p), th = t0.addScaledVector(f, -t0.dot(f)).normalize();
    return { p, f, th, u: new T.Vector3().crossVectors(th, f).multiplyScalar(sg) }; };
  const at = (h, a) => h.p.clone().addScaledVector(h.f, a[0]).addScaledVector(h.u, a[1]).addScaledVector(h.th, a[2]);
  PR.markAt = (V, side, o = {}) => { const h = PR.hand(V, side), k = o.k ?? 1; mk.visible = k > .001; if (!mk.visible) return;
    // 贴着掌心皮肤：从掌心外 7 厘米朝手打射线，落在皮肤外 4 毫米（再近会被掌心的弧度切掉）（原来固定悬空 3 厘米，相机一动莲纹就在手上滑）
    const a0 = o.at || [.05, -.031, 0], base = at(h, [a0[0], 0, a0[2]]), out = h.u.clone().negate();
    if (!PR.skin) { PR.skin = []; V.vrm.scene.traverse((m) => { if (m.isMesh && !/HAIR/i.test(m.material?.name || '')) PR.skin.push(m); }); }
    PR.ray = PR.ray || new T.Raycaster(); PR.ray.set(base.clone().addScaledVector(out, .07), h.u); PR.ray.far = .1;
    const hit = MZ.X && MZ.X.dry ? null : PR.ray.intersectObjects(PR.skin, false).find((x) => x.point.distanceTo(base) < .028);   // 只认手心附近的命中：握拳贴胸时射线先打到胸口；干算相机时跳过射线避免卡顿
    mk.position.copy(hit ? hit.point.addScaledVector(out, .004) : at(h, a0)); const z = out, y = h.f.clone(), x = new T.Vector3().crossVectors(y, z);
    mk.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)); mk.scale.setScalar(o.s ?? 1); mk.updateMatrixWorld(true); mm.uniforms.uK.value = k; mm.uniforms.uDraw.value = o.draw ?? 1; };
  PR.markPt = (k) => { const [u, v] = PR.markPath(k); return mk.localToWorld(new T.Vector3((u - .5) * .042, (.5 - v) * .042, .002)); };
  PR.pinAt = (V, side, o = {}) => { const h = PR.hand(V, side), d = o.dir || [.15, 0, 1]; pin.visible = true; pin.position.copy(at(h, o.at || [.05, -.025, 0]));
    const dir = h.f.clone().multiplyScalar(d[0]).addScaledVector(h.u, d[1]).addScaledVector(h.th, d[2]).normalize();
    pin.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir); if (o.roll) pin.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(dir, o.roll)); pin.updateMatrixWorld(true); };
});
})();
