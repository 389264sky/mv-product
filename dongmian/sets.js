// sets.js —— 布景：阁楼小屋（窗、窗台、书桌、茶杯床）、窗外的巷子（路灯、对面的房子、石板路）、雪。单位厘米。

// 墙纸：奶油底、褪色的小碎花，旧纸的黄斑
function wallpaperTex(seed, base = '#d9c9a8', ink = '#9a7f62') {
  const r = KIT.rng(seed);
  return canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { const x = r() * w, y = r() * h, rr = 40 + r() * 200, gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, `rgba(150,110,60,${.03 + r() * .05})`); gr.addColorStop(1, 'rgba(150,110,60,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }
    g.strokeStyle = ink; g.fillStyle = ink;
    for (let y = 0; y < h; y += 128) for (let x = (y / 128 % 2) * 64; x < w; x += 128) {
      g.globalAlpha = .38 + r() * .1; g.save(); g.translate(x + 32, y + 32);
      for (let k = 0; k < 5; k++) { g.rotate(Math.PI * 2 / 5); g.beginPath(); g.ellipse(0, -9, 4.5, 9, 0, 0, 6.28); g.fill(); }
      g.lineWidth = 2; g.beginPath(); g.moveTo(0, 12); g.quadraticCurveTo(10, 30, 4, 46); g.stroke(); g.beginPath(); g.ellipse(9, 34, 7, 3.4, .6, 0, 6.28); g.fill(); g.restore();
    }
    g.globalAlpha = 1; for (let x = 0; x < w; x += 64) { g.fillStyle = 'rgba(120,90,60,.06)'; g.fillRect(x, 0, 2, h); }
  }, { srgb: true });
}
// 石板路
function cobbleTex(seed) {
  const r = KIT.rng(seed);
  return canvasTex(1024, 1024, (g, w, h) => {
    g.fillStyle = '#2b2a2c'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 64) for (let x = -((y / 64) % 2) * 40; x < w; x += 80) { const v = 70 + r() * 50; g.fillStyle = `rgb(${v},${v * .97},${v * .95})`; g.beginPath(); g.roundRect(x + 4, y + 4, 72 + r() * 6, 56, 18); g.fill(); }
  }, { srgb: true });
}

// 雪：点精灵。每片在一个以相机为中心的盒子里按种子取模铺开（相机走到哪雪都一样密，同一片雪在世界里位置不变），
// 往下落、被风吹、左右飘；大小和透明度按镜头的景深算（和 lensDof 同一个弥散圆公式）。只由 t 和相机位置定。
function snowField(n, size3, o = {}) {
  const g = new THREE.BufferGeometry(), seed = new Float32Array(n * 4), pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { seed[i * 4] = KIT.hash(i, 1); seed[i * 4 + 1] = KIT.hash(i, 2); seed[i * 4 + 2] = KIT.hash(i, 3); seed[i * 4 + 3] = KIT.hash(i, 4); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 4));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false,
    uniforms: { uT: { value: 0 }, uS: { value: new THREE.Vector3(...size3) }, uC: { value: new THREE.Vector3() }, uSize: { value: o.size ?? .3 }, uFall: { value: o.fall ?? 3.2 }, uWind: { value: o.wind ?? .6 },
      uCol: { value: C(o.color || '#eef2ff') }, uPx: { value: 1000 }, uAlpha: { value: o.alpha ?? .85 }, uFocus: { value: 30 }, uAp: { value: 0 }, uMaxB: { value: 70 }, uFloor: { value: o.floor ?? 0 } },
    vertexShader: `attribute vec4 seed; uniform float uT, uSize, uFall, uWind, uPx, uFocus, uAp, uMaxB, uFloor; uniform vec3 uS, uC; varying float vA; varying float vB;
      void main(){
        float sp = uFall * (.7 + seed.w * .6), ph = uT * (.5 + seed.z * .8) + seed.x * 40.0;
        vec3 w = vec3(seed.x * uS.x + uWind * uT * (.6 + seed.z * .5) + sin(ph) * .9, seed.y * uS.y - uT * sp, seed.z * uS.z + cos(ph * .7) * .7);
        vec3 p = uC + mod(w - uC + uS * .5, uS) - uS * .5;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        float d = max(-mv.z, .5), core = uSize * (.45 + seed.w) * uPx / d, coc = min(uMaxB, uAp * abs(d - uFocus) / d) * .5;
        gl_PointSize = min(core + coc * 2.0, 220.0);
        vB = clamp(coc * 2.0 / (core + coc * 2.0), 0.0, 1.0);
        vec3 q = mod(w - uC + uS * .5, uS) / uS;   // 到盒子边上淡掉，取模换边时看不出来
        float edge = smoothstep(0.0, .06, q.y) * smoothstep(1.0, .94, q.y) * smoothstep(0.0, .05, q.x) * smoothstep(1.0, .95, q.x) * smoothstep(0.0, .05, q.z) * smoothstep(1.0, .95, q.z);
        vA = edge * mix(1.0, .1, vB) * step(uFloor, p.y);
      }`,
    fragmentShader: `uniform vec3 uCol; uniform float uAlpha; varying float vA; varying float vB;
      void main(){ vec2 q = gl_PointCoord - .5; float r = length(q) * 2.0;
        float sharp = smoothstep(1.0, .45, r), soft = smoothstep(1.0, .7, r) * (.75 + .25 * smoothstep(.6, .95, r));
        float a = mix(sharp, soft, vB) * vA * uAlpha; if (a < .004) discard; gl_FragColor = vec4(uCol, a); }`,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 5;
  p.userData.set = (t, cam, w) => { const u = m.uniforms, b = w ? w.bokeh.uniforms : null; u.uT.value = t; u.uC.value.copy(cam.position); u.uPx.value = GL.height / 2 / Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    u.uFocus.value = b ? b.focus.value : 1e4; u.uAp.value = b ? b.aperture.value : 0; u.uMaxB.value = b ? b.maxblur.value : 0; };
  return p;
}

// 路灯：铸铁杆 + 四面玻璃灯笼，灯泡发光；flick 0..1 明暗（巷口灯光忽明忽灭）
function streetLamp(o = {}) {
  const G = new THREE.Group(), iron = new THREE.MeshStandardMaterial({ color: C('#1c1b1d'), roughness: .55, metalness: .6 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.35, .5, 30, 20), iron); pole.position.y = 15; pole.castShadow = true; G.add(pole);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(.9, 1.1, 2.2, 20), iron); base.position.y = 1.1; G.add(base);
  const arm = new THREE.Mesh(tube([[0, 29, 0], [0, 31, 0], [1.2, 32.4, 0], [3.2, 32.6, 0]], .2, .16, 20, 8), iron); G.add(arm);
  const lan = new THREE.Group(); lan.position.set(3.4, 30.6, 0); G.add(lan);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(1.5, 1.2, 4), iron); cap.rotation.y = Math.PI / 4; cap.position.y = 1.9; lan.add(cap);
  const bot = new THREE.Mesh(new THREE.CylinderGeometry(.75, .45, .5, 4), iron); bot.rotation.y = Math.PI / 4; bot.position.y = -1.2; lan.add(bot);
  for (let k = 0; k < 4; k++) { const ed = new THREE.Mesh(new THREE.BoxGeometry(.12, 2.6, .12), iron); const a = k * Math.PI / 2 + Math.PI / 4; ed.position.set(Math.cos(a) * 1.0, .2, Math.sin(a) * 1.0); lan.add(ed); }
  const glassM = new THREE.MeshPhysicalMaterial({ color: C('#ffe2b0'), roughness: .25, transmission: 0, transparent: true, opacity: .35, emissive: C('#ffb25a'), emissiveIntensity: 0 });
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(1.25, .8, 2.4, 4, 1, true), glassM); glass.rotation.y = Math.PI / 4; glass.position.y = .2; lan.add(glass);
  const bulbM = new THREE.MeshStandardMaterial({ color: C('#fff1d6'), emissive: C('#ffc27a'), emissiveIntensity: 6 });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(.45, 20, 14), bulbM); lan.add(bulb);
  const light = new THREE.PointLight(C('#ffb35c'), 1, 120, 1.6); light.position.copy(lan.position); light.castShadow = !!o.shadow; light.shadow.mapSize.set(2048, 2048); light.shadow.bias = -.002; G.add(light);
  // flick 管灯泡（快），glow 管照到墙上、雪上的光（慢，整屏亮度不跟着跳）
  G.userData.set = (flick, glow = flick) => { bulbM.emissiveIntensity = .15 + 7 * flick; glassM.emissiveIntensity = .05 + 1.1 * flick; light.intensity = (o.power ?? 900) * (.05 + .95 * glow); };
  G.userData.lantern = lan; G.userData.set(1);
  return G;
}
// 路灯接触不良的明灭：只由 t 定。大多时候亮，偶尔一串快闪、偶尔暗下去一会
function flicker(t, seed = 3) {   // 路灯接触不良的明灭：只由 t 定。每 1/6 秒一个格，格与格之间整格缓过去（每次变化 ≥ 0.15 秒，整屏不跳）
  const k = Math.floor(t * 6), f = t * 6 - k, h = (i) => KIT.hash(i + seed * 977, seed);
  const v = (i) => { const r = h(i); return r < .16 ? .08 + r : r < .26 ? .5 : 1; };
  const a = v(k), b = v(k + 1), e = f * f * (3 - 2 * f);
  return a + (b - a) * e;
}
// 小房子立面（卡纸 + 窗格 + 窗里的光），对面的巷子用
function winGlowTex() { return KIT.winGlow ??= canvasTex(64, 64, (g, w, h) => { g.fillStyle = '#2a2a2a'; g.fillRect(0, 0, w, h); const gr = g.createRadialGradient(w / 2, h * .55, 2, w / 2, h * .55, w * .7); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.55, '#d8d8d8'); gr.addColorStop(1, '#6a6a6a'); g.fillStyle = gr; g.fillRect(4, 4, w - 8, h - 8); }); }
function facade(w, h, seed, o = {}) {
  const G = new THREE.Group(), r = KIT.rng(seed);
  const cols = ['#5d4a3e', '#4d5363', '#6a5240', '#3f4a52', '#70604c'];
  const wall = new THREE.Mesh(new KIT.RoundedBoxGeometry(w, h, 4, 2, .3), paper(cols[seed % cols.length], { rep: 2, bump: .8 })); wall.position.y = h / 2; wall.castShadow = wall.receiveShadow = true; G.add(wall);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(w + 2, 1.2, 6), paper('#2b2524')); roof.position.set(0, h + .6, .5); G.add(roof);
  const snowRoof = new THREE.Mesh(new KIT.RoundedBoxGeometry(w + 2.2, 1.1, 6.2, 3, .5), felt('#e8ecf5', { bump: .8 })); snowRoof.position.set(0, h + 1.5, .5); snowRoof.receiveShadow = true; G.add(snowRoof);
  const nx = Math.max(1, Math.round(w / 9)), ny = Math.max(1, Math.round((h - 6) / 11)); G.userData.wins = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = (i - (nx - 1) / 2) * (w / nx), y = 8 + j * 11; const lit = r() < (o.lit ?? .4);
    const fr = new THREE.Mesh(new THREE.BoxGeometry(4.6, 6.4, .6), wood({ tint: '#7a6a5a' })); fr.position.set(x, y, 2.1); G.add(fr);
    const wm = new THREE.MeshStandardMaterial({ color: C(lit ? '#ffcf8a' : '#1b2233'), emissive: C(lit ? '#ffb050' : '#000000'), emissiveIntensity: lit ? 2.0 + r() * 1.8 : 0, emissiveMap: winGlowTex(), roughness: .3 });
    const wp = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 5.6), wm); wp.position.set(x, y, 2.62); G.add(wp); G.userData.wins.push(wm);
    const mul = new THREE.Mesh(new THREE.BoxGeometry(.25, 5.6, .3), wood({ tint: '#5a4a3a' })); mul.position.set(x, y, 2.78); G.add(mul);
    const mul2 = new THREE.Mesh(new THREE.BoxGeometry(3.8, .25, .3), wood({ tint: '#5a4a3a' })); mul2.position.set(x, y + .6, 2.78); G.add(mul2);
    const sill = new THREE.Mesh(new KIT.RoundedBoxGeometry(5.2, .9, 1.6, 2, .35), felt('#e8ecf5')); sill.position.set(x, y - 3.5, 2.6); G.add(sill);
  }
  return G;
}

// 有体积的小房子：墙（卡纸）、双坡屋顶（瓦 + 积雪）、烟囱、正面窗格、底层门；本地坐标正面朝 +z，底面中心为原点
function tileTex() { if (KIT.tile) return KIT.tile; const r = KIT.rng(99);
  return KIT.tile = canvasTex(512, 512, (g, w, h) => { g.fillStyle = '#2c2726'; g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 32) for (let x = -((y / 32) % 2) * 20; x < w; x += 40) { const v = 52 + r() * 26; g.fillStyle = `rgb(${v},${v * .9 | 0},${v * .86 | 0})`; g.beginPath(); g.moveTo(x + 2, y); g.lineTo(x + 38, y); g.lineTo(x + 38, y + 22); g.quadraticCurveTo(x + 20, y + 34, x + 2, y + 22); g.fill(); } }, { srgb: true }); }
function house(w, h, d, seed, o = {}) {   // o.bare：夏天，没有雪；o.chimney false：不要烟囱
  const G = new THREE.Group(), r = KIT.rng(seed);
  const cols = ['#6b4f3f', '#4f5668', '#7a5c44', '#45505a', '#7d6a52', '#5c4a5a', '#866650'];
  const wallM = paper(cols[seed % cols.length], { rep: 2, bump: .9 });
  const body = new THREE.Mesh(new KIT.RoundedBoxGeometry(w, h, d, 2, .35), wallM); body.position.y = h / 2; body.castShadow = body.receiveShadow = true; G.add(body);
  // 屋顶：脊沿 x，两坡朝前后；瓦 + 一层厚积雪（毛毡）
  const rh = Math.min(w, d) * .38, slope = Math.atan2(rh, d / 2 + 1.5), L = Math.hypot(rh, d / 2 + 1.5);
  const tm = new THREE.MeshStandardMaterial({ map: tileTex().clone(), roughness: .8, bumpMap: KIT.paperBump, bumpScale: .6 }); tm.map.repeat.set(w / 12, L / 12); tm.map.needsUpdate = true;
  for (const sd of [-1, 1]) {
    const pl = new THREE.Mesh(new THREE.BoxGeometry(w + 3, .9, L), tm); pl.position.set(0, h + rh / 2, sd * (d / 4 + .75)); pl.rotation.x = sd * slope; pl.castShadow = pl.receiveShadow = true; G.add(pl);
    const sn = new THREE.Mesh(new KIT.RoundedBoxGeometry(w + 2.6, 2.0, L * .96, 3, .9), felt('#f3f6fc', { bump: .6 }));
    sn.position.copy(pl.position).add(new THREE.Vector3(0, 1.3 * Math.cos(slope), -sd * 1.3 * Math.sin(slope) * 0 + sd * .2)); sn.rotation.x = sd * slope; sn.castShadow = sn.receiveShadow = true; if (!o.bare) G.add(sn);
    for (let k = 0; k < 5; k++) { const lump = new THREE.Mesh(new THREE.SphereGeometry(1.2 + r() * .8, 12, 8), sn.material); lump.scale.set(2.2, .7, 1.2);   // 檐口挂着的雪
      lump.position.set((k / 4 - .5) * w * .9, h + .2, sd * (d / 2 + 1.6)); if (!o.bare) G.add(lump); }
  }
  const gable = new THREE.Shape(); gable.moveTo(-d / 2, 0); gable.lineTo(0, rh); gable.lineTo(d / 2, 0); gable.lineTo(-d / 2, 0);
  for (const sd of [-1, 1]) { const gm = new THREE.Mesh(new THREE.ShapeGeometry(gable), wallM); gm.rotation.y = Math.PI / 2; gm.position.set(sd * (w / 2 - .01), h, 0); if (sd < 0) gm.rotation.y = -Math.PI / 2; G.add(gm); }
  if (r() < .75 && o.chimney !== false) { const cx = (r() - .5) * w * .6, ch = new THREE.Mesh(new THREE.BoxGeometry(4, rh + 7, 4), paper('#5a3b30', { rep: 1 })); ch.position.set(cx, h + (rh + 7) / 2 - 1, -d / 5); ch.castShadow = true; G.add(ch);
    const cap = new THREE.Mesh(new KIT.RoundedBoxGeometry(5.4, 1.4, 5.4, 2, .6), o.bare ? paper('#4a3028') : felt('#eef2fa')); cap.position.set(cx, h + rh + 6.7, -d / 5); G.add(cap); }
  // 窗
  const nx = Math.max(1, Math.round(w / 12)), ny = Math.max(1, Math.floor((h - 8) / 14)); G.userData.wins = [];
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = (i - (nx - 1) / 2) * (w / nx), y = 10 + j * 14; if (j === 0 && o.door && i === Math.floor(nx / 2)) continue;
    const lit = r() < (o.lit ?? .4), warm = ['#ffb050', '#ffc574', '#ff9a40'][Math.floor(r() * 3)];
    const fr = new THREE.Mesh(new THREE.BoxGeometry(5.4, 7.6, .7), wood({ tint: '#6e5a48' })); fr.position.set(x, y, d / 2 + .1); G.add(fr);
    const wm = new THREE.MeshStandardMaterial({ color: C(lit ? '#ffd9a0' : '#141a28'), emissive: C(lit ? warm : '#000000'), emissiveIntensity: lit ? 1.8 + r() * 2.0 : 0, emissiveMap: winGlowTex(), roughness: .3 });   // 窗光中间亮、边上柔（带 mipmap）：窗小到一两个像素时亮度是平均下来的，镜头一动不再一闪一闪（用户 11/28）
    const wp = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 6.6), wm); wp.position.set(x, y, d / 2 + .62); G.add(wp); G.userData.wins.push(wm);   // 玻璃离窗框正面 0.17：太近远处两个面抢深度，窗光一闪一闪
    if (lit && r() < .6) { const cu = new THREE.Mesh(new THREE.PlaneGeometry(2, 6.4), paper(['#a8433a', '#d8c9a8', '#5a6e8a'][Math.floor(r() * 3)])); cu.position.set(x + (r() < .5 ? -1.2 : 1.2), y, d / 2 + .8); G.add(cu); }
    for (const [ww, hh, yy] of [[.3, 6.6, 0], [4.4, .3, .8]]) { const mm = new THREE.Mesh(new THREE.BoxGeometry(ww, hh, .3), wood({ tint: '#4e3e30' })); mm.position.set(x, y + yy, d / 2 + .92); G.add(mm); }
    const sill = new THREE.Mesh(new KIT.RoundedBoxGeometry(6.2, 1.1, 1.8, 2, .45), o.bare ? wood({ tint: '#5a4636' }) : felt('#eef2fa')); sill.position.set(x, y - 4.3, d / 2 + .7); sill.castShadow = true; G.add(sill);
  }
  if (o.door) { const dr = new THREE.Mesh(new KIT.RoundedBoxGeometry(6.5, 11, 1, 2, .3), wood({ tint: '#6a3c2c' })); dr.position.set(0, 5.5, d / 2 + .3); G.add(dr);
    const dl = new THREE.Mesh(new THREE.SphereGeometry(.35, 12, 8), new THREE.MeshStandardMaterial({ color: C('#c9a050'), metalness: .8, roughness: .3 })); dl.position.set(2.2, 5.5, d / 2 + .9); G.add(dl);
    const step = new THREE.Mesh(new KIT.RoundedBoxGeometry(9, 1.6, 4, 2, .5), felt('#e8edf7')); step.position.set(0, .8, d / 2 + 2); G.add(step); }
  G.rotation.z = (r() - .5) * .008;   // 手工搭的，不完全正
  return G;
}
