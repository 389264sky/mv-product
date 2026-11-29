// props.js —— 第二段的道具和布景：屋里的地板、茶杯床、蜡烛、火柴盒信物、红毛线；窗里她的剪影。单位厘米。
function candle() {   // 瓶盖里的一截蜡烛：蜡、烛泪、芯、火苗（自发光 + 点光）；set(t, size, burn) 只由 t 定
  const G = new THREE.Group();
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.5, .7, 32, 1, true), new THREE.MeshStandardMaterial({ color: C('#b8b0a0'), metalness: .8, roughness: .35, side: THREE.DoubleSide })); cap.position.y = .35; G.add(cap);
  const capB = new THREE.Mesh(new THREE.CircleGeometry(1.5, 32), cap.material); capB.rotation.x = -Math.PI / 2; capB.position.y = .05; G.add(capB);
  const wax = new THREE.Mesh(new THREE.LatheGeometry([[.001, 0], [.62, 0], [.62, 2.0], [.58, 2.12], [.3, 2.15], [.001, 2.1]].map(([x, y]) => new THREE.Vector2(x, y)), 32), new THREE.MeshPhysicalMaterial({ color: C('#f3e6cf'), roughness: .5, transmission: 0, sheen: .4, sheenColor: C('#fff0d0') }));
  wax.position.y = .1; wax.castShadow = true; G.add(wax);
  const drips = []; for (let k = 0; k < 3; k++) { const d = new THREE.Mesh(new THREE.CapsuleGeometry(.09, .5 + k * .2, 4, 8), wax.material); const a = k * 2.1; d.position.set(Math.cos(a) * .6, 1.6 - k * .2, Math.sin(a) * .6); G.add(d); drips.push(d); }
  const wick = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, .3, 6), new THREE.MeshStandardMaterial({ color: C('#1a1410') })); wick.position.y = 2.35; G.add(wick);
  const fm = new THREE.MeshBasicMaterial({ color: C('#ffd890').multiplyScalar(6), transparent: true, opacity: .95, depthWrite: false });
  const flame = new THREE.Mesh(new THREE.LatheGeometry([[.001, 0], [.12, .08], [.16, .25], [.1, .5], [.001, .75]].map(([x, y]) => new THREE.Vector2(x, y)), 20), fm); flame.position.y = 2.42; G.add(flame);
  const core = new THREE.Mesh(new THREE.SphereGeometry(.07, 10, 8), new THREE.MeshBasicMaterial({ color: C('#7fa8ff').multiplyScalar(2) })); core.position.y = 2.47; G.add(core);
  const L = new THREE.PointLight(C('#ffae5c'), 300, 0, 2); L.position.y = 2.9; L.castShadow = true; L.shadow.mapSize.set(1024, 1024); L.shadow.bias = -.002; G.add(L);
  G.userData.set = (t, size = 1, burn = 0) => { const dr = 1.33 * burn; wax.scale.y = 1 - .62 * burn; drips.forEach((d, k) => { d.position.y = (1.6 - k * .2) * (1 - .62 * burn); }); wick.position.y = 2.35 - dr; flame.position.y = 2.42 - dr; core.position.y = 2.47 - dr; L.position.y = 2.9 - dr;   // burn 0..1：蜡烧短
    const f = 1 + .08 * Math.sin(t * 6) + .06 * Math.sin(t * 3.4 + 1) + .05 * M_noise(t * 1.4); flame.scale.set(size * (1 - .05 * Math.sin(t * 4.2)), size * f, size); flame.rotation.z = .06 * Math.sin(t * 1.2); L.intensity = 300 * size * size * (.9 + .1 * f); core.scale.setScalar(Math.max(.01, size)); };
  G.userData.light = L; return G;
}
const M_noise = (x) => { const i = Math.floor(x), f = x - i, a = KIT.hash(i, 5), b = KIT.hash(i + 1, 5), u = f * f * (3 - 2 * f); return (a + (b - a) * u) * 2 - 1; };
function teacupBed() {   // 茶杯床：大茶杯（奶白描金边）+ 茶托 + 杯里一床针织毯
  const G = new THREE.Group(), cer = ceramic('#f3ece0', { rough: .25 });
  const pts = [[.001, 0], [3.2, 0], [3.5, .4]]; for (let i = 0; i <= 18; i++) { const u = i / 18; pts.push([3.6 + 2.6 * Math.sin(u * Math.PI * .55), .5 + u * 6.2]); }
  pts.push([6.3, 6.8], [6.2, 6.95], [6.0, 6.8]); for (let i = 1; i <= 12; i++) { const u = i / 12; pts.push([6.0 - 2.6 * Math.sin(u * Math.PI * .55) * u, 6.8 - u * 6.0]); } pts.push([.001, .9]);
  const cup = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 72), cer); cup.position.y = .8; cup.castShadow = cup.receiveShadow = true; G.add(cup);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(6.22, .07, 8, 96), new THREE.MeshStandardMaterial({ color: C('#c9a050'), metalness: .9, roughness: .25 })); rim.rotation.x = Math.PI / 2; rim.position.y = .8 + 6.92; G.add(rim);
  const saucer = new THREE.Mesh(new THREE.LatheGeometry([[.001, 0], [5, 0], [8.5, .7], [8.6, .85], [5.2, .35], [.001, .4]].map(([x, y]) => new THREE.Vector2(x, y)), 72), cer); saucer.castShadow = saucer.receiveShadow = true; G.add(saucer);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(1.8, .38, 16, 40, Math.PI * 1.2), cer); handle.position.set(6.4, 4.6, 0); handle.rotation.z = -Math.PI * .6; G.add(handle);
  const blanket = new THREE.Mesh(blob(40, (v) => { v.x *= 5.4; v.z *= 5.4; v.y = v.y * 1.6 + 4.6 + .35 * Math.sin(v.x * 1.3) * Math.cos(v.z * 1.1); }), knit('#9c6b8e', { rx: 5, ry: 5, stripes: 0 })); blanket.material.map = null; blanket.receiveShadow = blanket.castShadow = true; G.add(blanket);
  return G;
}
function matchbox() {   // 火柴盒：外套印着一只燕子，抽屉拉开，里面一根燕羽、一朵压干的小花、一张合照，外面绕一圈红毛线
  const G = new THREE.Group();
  const label = canvasTex(512, 320, (g, w, h) => { g.fillStyle = '#c9472f'; g.fillRect(0, 0, w, h); g.fillStyle = '#f2e4c4'; g.fillRect(18, 18, w - 36, h - 36); g.fillStyle = '#1f2b55';
    g.save(); g.translate(w / 2, h / 2 + 10); g.beginPath(); g.ellipse(0, 0, 70, 34, -.1, 0, 6.28); g.fill(); g.beginPath(); g.moveTo(-40, -10); g.quadraticCurveTo(-120, -110, -210, -60); g.quadraticCurveTo(-110, -50, -20, 10); g.fill();
    g.beginPath(); g.moveTo(40, -10); g.quadraticCurveTo(120, -110, 210, -60); g.quadraticCurveTo(110, -50, 20, 10); g.fill(); g.beginPath(); g.moveTo(-10, 25); g.lineTo(-40, 120); g.lineTo(0, 45); g.lineTo(40, 120); g.lineTo(10, 25); g.fill();
    g.fillStyle = '#c9472f'; g.beginPath(); g.arc(0, -28, 14, 0, 6.28); g.fill(); g.restore(); }, { srgb: true });
  const sleeve = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.6, 3.6), [paper('#c9472f'), paper('#c9472f'), new THREE.MeshStandardMaterial({ map: label, roughness: .9, bumpMap: KIT.paperBump, bumpScale: .4 }), paper('#c9472f'), paper('#c9472f'), paper('#c9472f')]);
  sleeve.position.set(-3.2, .8, 0); sleeve.castShadow = sleeve.receiveShadow = true; G.add(sleeve);
  const tray = new THREE.Group(); tray.position.set(1.2, 0, 0); G.add(tray); const pm = paper('#e6d6b4', { side: THREE.DoubleSide });
  for (const [w, h, d, x, y, z] of [[5, .12, 3.4, 0, .06, 0], [5, 1.3, .12, 0, .65, 1.64], [5, 1.3, .12, 0, .65, -1.64], [.12, 1.3, 3.4, 2.44, .65, 0], [.12, 1.3, 3.4, -2.44, .65, 0]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), pm); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; tray.add(b); }
  const photo = canvasTex(256, 320, (g, w, h) => { g.fillStyle = '#f6f0e2'; g.fillRect(0, 0, w, h); const gr = g.createLinearGradient(0, 16, 0, 250); gr.addColorStop(0, '#9fc2d8'); gr.addColorStop(1, '#e8d6a8'); g.fillStyle = gr; g.fillRect(16, 16, w - 32, 240);
    g.fillStyle = '#c9792f'; g.beginPath(); g.arc(96, 190, 34, 0, 6.28); g.fill(); g.beginPath(); g.arc(74, 150, 14, 0, 6.28); g.arc(118, 150, 14, 0, 6.28); g.fill(); g.fillStyle = '#111'; g.beginPath(); g.arc(86, 186, 5, 0, 6.28); g.arc(106, 186, 5, 0, 6.28); g.fill();
    g.fillStyle = '#1f2b55'; g.beginPath(); g.ellipse(170, 196, 30, 20, -.2, 0, 6.28); g.fill(); g.fillStyle = '#b4472e'; g.beginPath(); g.arc(184, 194, 9, 0, 6.28); g.fill(); g.fillStyle = '#efe9dc'; g.beginPath(); g.ellipse(166, 206, 18, 9, -.2, 0, 6.28); g.fill(); }, { srgb: true });
  const ph = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 2.5), new THREE.MeshStandardMaterial({ map: photo, roughness: .6 })); ph.rotation.set(-Math.PI / 2, 0, .2); ph.position.set(.6, .2, .1); tray.add(ph);
  const fl = new THREE.Group(); fl.position.set(-1.2, .22, .6); fl.rotation.x = -Math.PI / 2; tray.add(fl);
  for (let k = 0; k < 5; k++) { const p = new THREE.Mesh(new THREE.CircleGeometry(.32, 16), new THREE.MeshStandardMaterial({ color: C('#d98aa0'), roughness: .9, side: THREE.DoubleSide })); p.scale.y = 1.6; const a = k / 5 * 6.28; p.position.set(Math.cos(a) * .38, Math.sin(a) * .38, 0); p.rotation.z = a - Math.PI / 2; fl.add(p); }
  const ctr = new THREE.Mesh(new THREE.CircleGeometry(.16, 12), new THREE.MeshStandardMaterial({ color: C('#e0b440') })); ctr.position.z = .01; fl.add(ctr);
  const fe = featherMesh(); fe.scale.setScalar(.75); fe.rotation.set(-Math.PI / 2, 0, -1.25); fe.position.set(-1.8, .32, .2); tray.add(fe);
  G.userData.tray = tray; return G;
}
// 红毛线：在抽屉里绕信物一圈（按抽屉自己的坐标画，圈在内腔以内、比信物高一点，不穿墙）+ 靠她那边一个结，两个线头先越过抽屉后壁、再收进她两只拳头里；k 0..1 结拉紧（圈收小、结变小）
function yarnTie(G, tray, hands, k) {
  if (G.userData.m) { G.children.forEach(c => c.geometry.dispose()); G.clear(); } else G.userData.m = new THREE.MeshStandardMaterial({ color: C('#b8262a'), roughness: .85, bumpMap: KIT.knitBump, bumpScale: .5 });
  tray.updateMatrixWorld(true); const m = G.userData.m, W = (x, y, z) => tray.localToWorld(new THREE.Vector3(x, y, z)).toArray(), rx = 2.0 - .2 * k, rz = 1.3 - .12 * k, loop = [];
  for (let i = 0; i <= 24; i++) { const a = i / 24 * Math.PI * 2; loop.push(W(Math.cos(a) * rx, .42 + .05 * Math.sin(a * 3), Math.sin(a) * rz)); }
  G.add(new THREE.Mesh(tube(loop, .07, .07, 80, 6), m));
  const kn = W(0, .5, -rz); const knot = new THREE.Mesh(new THREE.TorusKnotGeometry(.22 - .07 * k, .07, 48, 8, 2, 3), m); knot.position.set(...kn); G.add(knot);
  hands.forEach((h, i) => { const sd = i ? 1 : -1; G.add(new THREE.Mesh(tube([kn, W(sd * .25, 1.2, -rz - .05), W(sd * .45, 1.75, -1.75), [h.x, h.y, h.z]], .06, .06, 32, 6), m)); });
}
// 窗里她的剪影（外景远看时）：卡纸剪的圆头、大耳朵、身子
function herSilhouette() {
  const s = new THREE.Shape(); s.absarc(0, 3, 2.2, 0, Math.PI * 2, false);
  const m = new THREE.MeshBasicMaterial({ color: C('#3a2414'), transparent: true, opacity: .82, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });   // 离窗玻璃 0.25 厘米再加深度偏移：远看不和玻璃抢深度（用户 11/28：窗里的影子在闪）
  const G = new THREE.Group(); G.add(new THREE.Mesh(new THREE.ShapeGeometry(s, 32), m));
  for (const sd of [-1, 1]) { const e = new THREE.Shape(); e.absarc(0, 0, 1.0, 0, Math.PI * 2, false); const em = new THREE.Mesh(new THREE.ShapeGeometry(e, 24), m); em.position.set(sd * 1.6, 5.0, 0); G.add(em); }
  const b = new THREE.Shape(); b.absellipse(0, -1.2, 2.4, 3.2, 0, Math.PI * 2, false); G.add(new THREE.Mesh(new THREE.ShapeGeometry(b, 32), m));
  return G;
}
