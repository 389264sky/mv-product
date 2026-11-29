// chars.js —— 两个主角：睡鼠「眠眠」（羊毛毡定格偶）和家燕「阿南」。单位厘米，脚底中心为原点，脸朝 +z。
// 姿势全部由 pose(p) 一次摆好（p 由镜头按 t 算出），不存上一帧。

function dormouse() {
  const fz = (g, m, o = {}) => fuzzy(g, m, { ...o, density: (o.density ?? 9) * 1.8, len: (o.len ?? .12) * .55 });   // 毛颗粒调细（用户 11/28：近景暗光下一身迷彩一样的黑斑）；绒边缩窄：半透明的那一圈太宽，景深一虚就成锐利的白块（同日：胳膊被白块盖住）
  const G = new THREE.Group(), P = {};
  const fur = '#c9792f', cream = '#f1e0c2', pink = '#e7a99a', dark = '#2a1a12';
  const furM = felt('#ffffff', { vc: true, sheen: '#f6c27a' });
  const bodyCol = (a, n) => { const front = smooth01((n.z - .05) / .5) * smooth01((3.4 - a.y) / 1.6 + .4); return C(fur).lerp(C(cream), front * .92); };
  // 身体：下宽上窄的蛋形
  const bodyG = paintVerts(blob(48, (v) => { const y = v.y; v.x *= 2.05 * (1 + .12 * (-y)); v.z *= 1.85 * (1 + .1 * (-y)); v.y = 2.45 + y * 2.45; }), bodyCol);
  const body = fz(bodyG, furM, { len: .16, density: 10 }); G.add(body); P.body = body;
  // 头
  const head = new THREE.Group(); head.position.set(0, 5.05, .2); G.add(head); P.head = head;
  const headCol = (a, n) => { const muzzle = smooth01((n.z - .55) / .35) * smooth01((.35 - a.y) / .9), cheek = Math.max(...[-1, 1].map(sd => Math.exp(-((a.x - sd * 1.5) ** 2 + 1.4 * (a.y - .15) ** 2 + (a.z - 1.5) ** 2) / .4)));
    return C(fur).lerp(C(cream), muzzle * .85).lerp(C('#f5857f'), cheek * .9); };   // 两颊染一点粉（用户 11/27：画可爱一点）
  const skull = paintVerts(blob(56, (v) => { v.x *= 2.3; v.y = v.y * 2.0 + .75; v.z = v.z * 2.05 + .1; if (v.z > 1.2) v.y -= (v.z - 1.2) * .18; }), headCol);
  const skullF = fz(skull, furM, { len: .14, density: 11 }); head.add(skullF);
  const muzzleG = paintVerts(blob(32, (v) => { v.x *= 1.0; v.y = v.y * .78; v.z = v.z * .85; }), () => C(cream));
  const muzzle = fz(muzzleG, felt('#ffffff', { vc: true }), { len: .1, density: 14 }); muzzle.position.set(0, .3, 1.55); head.add(muzzle);
  const nose = new THREE.Mesh(blob(20, (v) => { v.x *= .3; v.y *= .22; v.z *= .24; }), ceramic('#d0807c', { rough: .4 })); nose.position.set(0, .58, 2.4); nose.scale.setScalar(.85); head.add(nose);   // 小一点的粉鼻头
  // 眼睛：黑玻璃珠，带眼皮（眨眼、闭眼）
  P.lids = [];
  const lidM = felt(fur, { sheen: '#f6c27a', bump: 1.4 });
  for (const sd of [-1, 1]) {
    const eye = new THREE.Group(); eye.position.set(sd * 1.0, 1.05, 1.78); eye.rotation.y = sd * .38; head.add(eye);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(.52, 40, 28), bead('#0b0706')); ball.scale.set(1, 1.1, .78); eye.add(ball); (P.eyeBalls ??= []).push(ball);
    for (const [x, y, r] of [[-.17 * sd, .2, .1], [.13 * sd, -.13, .05]]) { const z = .406 * Math.sqrt(1 - (x / .52) ** 2 - (y / .572) ** 2) + .006, d = new THREE.Mesh(new THREE.CircleGeometry(r, 24), KIT.sparkleM ??= new THREE.MeshBasicMaterial({ color: C('#f2f4ff').multiplyScalar(.95), map: canvasTex(64, 64, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, '#fff'); gr.addColorStop(.55, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); }), transparent: true, depthWrite: false }));
      d.position.set(x, y, z); d.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(x / .27, y / .327, z / .165).normalize()); eye.add(d); }   // 眼睛里一大一小两个柔和的反光点（毛绒玩偶那样水汪汪的；眨眼时被眼皮盖住）
    // 眼皮：单位半球放在和眼珠同形、大 8% 的缩放组里，沿 x 轴转下来时一直贴着眼珠的椭球面（原来是半径 .62 的正球，闭眼时像一颗球鼓在脸上，用户 11/28）；带一层短绒
    const lidS = new THREE.Group(); lidS.scale.set(.52, .572, .406).multiplyScalar(1.08); eye.add(lidS);
    const lid = fz(new THREE.SphereGeometry(1, 40, 20, 0, Math.PI * 2, 0, Math.PI / 2), lidM, { len: .09, density: 12, n: 5 });
    lid.traverse(o => { if (o.isMesh) o.castShadow = false; }); lidS.add(lid); P.lids.push(lid);
  }
  // 嘴：缝线
  const mouthM = new THREE.MeshStandardMaterial({ color: C('#3b1f18'), roughness: .8 });
  P.mouth = new THREE.Group(); head.add(P.mouth);
  const onMuzzle = (x, y) => [x, y, 1.55 + .85 * Math.sqrt(Math.max(0, 1 - x * x - ((y - .3) / .78) ** 2)) + .04];
  P.mouthShape = (sm) => {
    P.mouth.children.forEach(c => c.geometry.dispose()); P.mouth.clear();
    P.mouth.add(new THREE.Mesh(tube([onMuzzle(0, .36), onMuzzle(0, .2), onMuzzle(0, .08)], .03, .03, 8, 6), mouthM));
    for (const sd of [-1, 1]) P.mouth.add(new THREE.Mesh(tube([onMuzzle(0, .08), onMuzzle(sd * .2, .02 - sm * .1), onMuzzle(sd * .4, .08 + sm * .3)], .03, .025, 14, 6), mouthM));
  };
  // 胡须
  const whM = new THREE.MeshStandardMaterial({ color: C('#1c120d'), roughness: .5 });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const w = new THREE.Mesh(tube([[s * .45, .42 - i * .1, 2.25], [s * 1.6, .55 - i * .22, 2.4], [s * 2.6, .4 - i * .42, 2.2]], .018, .006, 16, 5), whM); w.userData.noDepth = true; head.add(w); (P.whiskers ??= []).push(w);   // 胡须不写景深深度：细线压在亮背景前会让背景在虚化里留下锐利的碎块（用户 11/28）
  }
  // 耳朵：碗口朝前，立在头顶两侧，外毛内粉
  for (const sd of [-1, 1]) {
    const ear = new THREE.Group(); ear.position.set(sd * 1.45, 2.45, -.35); ear.rotation.set(-.1, sd * -.35, sd * -.38); head.add(ear);
    const pts = []; for (let i = 0; i <= 16; i++) { const a = i / 16 * Math.PI * .5; pts.push(new THREE.Vector2(Math.sin(a) * .95 + .001, (1 - Math.cos(a)) * .38)); }
    const cup = new THREE.LatheGeometry(pts, 40); cup.rotateX(Math.PI / 2); cup.scale(1, 1.08, 1); cup.translate(0, .55, 0);
    const outer = new THREE.Mesh(cup, felt(fur, { sheen: '#f6c27a', m: { side: THREE.DoubleSide } })); outer.castShadow = true;
    const inner = new THREE.Mesh(cup.clone().scale(.8, .8, .8).translate(0, .1, .07), felt(pink, { m: { side: THREE.DoubleSide } }));
    ear.add(outer, inner); (P.ears = P.ears || []).push({ g: ear, sd });
  }
  // 手臂（肩为轴）+ 小手
  P.arms = [];
  const limbM = felt('#ffffff', { vc: true });
  for (const s of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(s * 1.55, 3.45, .75); G.add(arm);
    const ag = paintVerts(tube([[0, .2, 0], [s * .25, -.6, .3], [s * .2, -1.35, .55]], (u) => .42 - u * .12, 0, 24, 14), () => C(fur));
    const limb = fz(ag, limbM, { len: .1, density: 12 }); arm.add(limb); arm.userData.limb = limb;
    arm.userData.caps = []; for (const [c, r] of [[[s * .08, .05, .05], .52], [[s * .2, -1.35, .55], .31]]) { const cap = fz(paintVerts(blob(16, (v) => v.multiplyScalar(r)), () => C(fur)), limbM, { len: .1, density: 12 }); cap.position.set(...c); limb.add(cap); arm.userData.caps.push(cap); }   // 胳膊根一团毛和身子接上（用户 11/27 嫌像断了），手腕一团毛把管子口封上（像撕开的袖口）
    const hand = new THREE.Group(); hand.position.set(s * .2, -1.45, .6); arm.add(hand);
    const paw = stubPaw(); paw.rotation.z = Math.PI; paw.position.y = -.05; paw.scale.setScalar(.8); hand.add(paw);   // 指尖朝下；pose 的 grip 弯指、spread 张开
    hand.userData.grip = paw.userData.grip; hand.userData.tips = paw.userData.tips; arm.userData.h0 = hand.position.clone();
    arm.userData.hand = hand; P.arms.push(arm);
  }
  // 脚
  for (const s of [-1, 1]) {
    const leg = new THREE.Group(); leg.position.set(s * 1.05, .3, .55); G.add(leg); (P.legs ??= []).push(leg);   // 一只脚连脚趾一组，在胯部转（pose 的 legs）
    const f = new THREE.Mesh(blob(24, (v) => { v.x *= .58; v.y = v.y * .32 + .3; v.z = v.z * .95 + .2; }), felt(pink)); f.position.set(0, -.3, .7); f.rotation.y = s * .25; f.castShadow = true; leg.add(f);
    for (let k = 0; k < 4; k++) { const t = new THREE.Mesh(new THREE.SphereGeometry(.12, 10, 8), felt(pink)); t.position.set((k - 1.5) * .18 + s * .2, -.12, 1.5 - Math.abs(k - 1.5) * .07); leg.add(t); }
    leg.add(fz(paintVerts(blob(16, (v) => { v.x *= .56; v.y = v.y * .4 + .05; v.z = v.z * .7 + .5; }), () => C(fur)), felt('#ffffff', { vc: true, sheen: '#f6c27a' }), { len: .08, density: 14 }));   // 脚踝：后半截脚盖一团毛接到身子上（用户 11/27：脚像没接上）
  }
  // 尾巴：从背后翘起，尖在头后面往外卷，毛最长
  P.tailG = new THREE.Group(); P.tailG.position.set(0, .9, -1.6); G.add(P.tailG);
  P.tailShape = (curl) => {
    const c = curl, pts = [[0, 0, 0], [0, .9, -1.4], [0, 2.6, -2.2 + c * .3], [0, 4.4, -2.0 + c * .6], [0, 5.5, -1.7 + c * .6], [0, 5.9, -2.6 + c * .5]];   // 尖在头后面往外卷（像片中纸剪影那样），不插进后脑勺（用户 11/28：尾巴尖不像）
    const g = paintVerts(tube(pts, (u) => (.45 + Math.sin(Math.min(1, u * 1.3) * Math.PI) * .55 - u * .2) * Math.max(.15, Math.sqrt(Math.min(1, (1 - u) / .1))), 0, 60, 20), (a) => C(fur).lerp(C('#8c4f1c'), smooth01((a.y - 3) / 3) * .35));
    if (!P.tail) { P.tail = fz(g, furM, { len: .26, density: 11, n: 12 }); P.tailG.add(P.tail); return; }   // 毛团细一点、短一点：逆光时边上不再一个个缺口（用户 11/27 嫌锯齿）
    const og = P.tail.userData.body.geometry; for (const k of ['position', 'normal', 'color']) { og.attributes[k].array.set(g.attributes[k].array); og.attributes[k].needsUpdate = true; } og.computeBoundingSphere(); g.dispose();   // 之后只原地改顶点（毛壳共用这份几何体）：连续卷曲、不新建材质，预览不卡（用户 11/27）
  };
  P.tailShape(0);
  // 围巾：针织，奶白 + 砖红条纹（阿南留下的）
  const ring = new THREE.TorusGeometry(1.55, .42, 24, 96); ring.rotateX(Math.PI / 2); ring.scale(1.05, 1, 1);
  const scarf = new THREE.Mesh(ring, knit('#ffffff', { stripes: 5, rx: 40, ry: 3 })); scarf.position.set(0, 4.15, .15); scarf.rotation.x = .1; scarf.castShadow = scarf.receiveShadow = true; G.add(scarf);
  const tailS = new THREE.BoxGeometry(.95, 2.6, .28, 4, 24, 2);
  { const p = tailS.attributes.position, uv = tailS.attributes.uv; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, p.getZ(i) + Math.sin((y + 1.3) * 1.1) * .25); uv.setXY(i, (1.3 - y) / 2.6, .5); } tailS.computeVertexNormals(); }
  const scarfM = knit('#ffffff', { stripes: 2.5, rx: 3, ry: 8 });
  P.scarfEnd = new THREE.Mesh(tailS, scarfM); P.scarfEnd.position.set(.75, 3.0, 1.55); P.scarfEnd.rotation.set(-.12, .2, .12); P.scarfEnd.castShadow = true; G.add(P.scarfEnd);
  for (let k = 0; k < 6; k++) { const fr = new THREE.Mesh(new THREE.CylinderGeometry(.04, .03, .45, 5), knit('#efe4d2')); fr.position.set(.75 - .38 + k * .15, 1.55, 1.75 + Math.sin(k) * .05); P.scarfEnd.parent.add(fr); fr.userData.fringe = true; }
  G.traverse(o => { if (o.isMesh) { o.castShadow = o.castShadow || false; o.receiveShadow = true; } });
  head.traverse(o => { if (o.isMesh && o !== skullF.userData.body) o.castShadow = false; });   // 眼珠、口鼻不往脸上投硬影
  G.userData.P = P;
  // 小被子（pose 的 quilt）：从脚盖到胸口、比身子宽的一床带褶的针织被，背面那半埋在杯里的毯子里（用户 11/27：drift 里看着不像要睡觉）
  P.quilt = new THREE.Mesh(blob(40, (v) => { const y = v.y; v.x *= 3.9 * (1 - .1 * Math.max(0, -y)); v.y = Math.min(.5 + y * 2.9, 3.35); v.z = .4 + v.z * 2.15 + .18 * Math.sin(v.x * 1.7 + y * 3.1) + .1 * Math.sin(y * 7.3 - v.x); }), knit('#8e9cc4', { rx: 6, ry: 6 }));
  P.quilt.castShadow = P.quilt.receiveShadow = true; P.quilt.visible = false; G.add(P.quilt);
  // 姿势：p = { yaw, pitch, roll（头）, lean（身体前倾）, blink 0..1, smile -1..1, armL/armR: [抬, 外展, 内收], tail 0..1, breath }
  // p.t（给了的话）：活物的小动作——呼吸、头的微晃、耳朵隔一会儿抖一下，只由 t 定；ear：-1 耷拉 … 1 竖起；grip、spread：手指
  G.userData.pose = (p = {}) => {
    const it = p.t; let yaw = p.yaw || 0, pitch = p.pitch || 0, roll = p.roll || 0, br = p.breath;
    if (it !== undefined) { yaw += .03 * M_noise(it * .35 + 3) + .012 * Math.sin(it * 1.1); pitch += .022 * M_noise(it * .3 + 11); roll += .018 * M_noise(it * .25 + 23);   // 头的微动放慢（用户 11/27：眼睛里的光闪得太快）
      if (br === undefined) br = .5 + .5 * Math.sin(it * 2.3); }
    br = br || 0; head.rotation.set(-pitch, yaw, roll, 'YXZ'); head.position.y = 5.05 + br * .05; P.body.scale.set(1 + .012 * br, 1 + .022 * br, 1 + .012 * br);
    const ea = p.ear || 0; for (const { g, sd } of P.ears) { const tw = it === undefined ? 0 : Math.exp(-((((it + (sd > 0 ? 2.1 : 0)) % 5.3) - .25) ** 2) * 90); g.rotation.set(-.1 - .15 * ea + .12 * tw, sd * -.35, sd * (-.38 + .3 * ea - .22 * tw)); }
    for (const a of P.arms) { a.userData.hand.rotation.set(0, 0, 0); a.userData.hand.scale.setScalar(1); a.userData.hand.visible = true; a.userData.hand.position.copy(a.userData.h0); a.userData.limb.scale.setScalar(1); for (const c of a.userData.caps) c.scale.setScalar(1); }   // 手腕转角、特写大手只给单个镜头临时改，每次重摆先归零
    for (const a of P.arms) a.userData.hand.userData.grip(p.grip ?? .3, p.spread || 0);
    for (const b of P.eyeBalls) { const es = p.eyeSoft || 0; b.material.roughness = .11 + .2 * es; b.material.clearcoatRoughness = .05 + .2 * es; b.material.clearcoat = 1 - .7 * es; b.material.specularIntensity = 1 - .6 * es; }   // eyeSoft：近处有烛火时让玻璃珠的高光散开，不像眼睛自己在发光
    const bl = p.blink || 0, bv = [p.blinkR ?? bl, p.blinkL ?? bl]; P.lids.forEach((l, i) => { l.rotation.x = -Math.PI / 2 + bv[i] * Math.PI; });   // blinkR / blinkL：侧面镜头里远处那只眼皮看着低，单独少合一点
    const sm = Math.round((p.smile ?? .25) * 24) / 24; if (P._sm !== sm) { P._sm = sm; P.mouthShape(sm); }   // 嘴按 1/24 档重建，不每帧重建
    const arm = (a, v) => { v = v || [0, 0, 0]; a.rotation.set(-v[0], 0, (a.position.x > 0 ? 1 : -1) * v[1] + v[2], 'XYZ'); };
    arm(P.arms[0], p.armR); arm(P.arms[1], p.armL);
    const tc = Math.round((p.tail || 0) * 200) / 200; if (P._tc !== tc) { P._tc = tc; P.tailShape(tc); }   // 卷尾巴：原地改顶点，200 档等于连续
    P.quilt.visible = !!p.quilt; for (const l of P.legs) l.rotation.x = p.legs || 0;   // 腿：0 坐着朝前伸，正的往下（躺平时顺着身子伸直是 π/2），负的往上抬
    G.rotation.x = p.lean || 0;
  };
  G.userData.pose({});
  return G;
}

function flipWinding(g) { for (const a of Object.values(g.attributes)) { const n = a.itemSize, v = a.array; for (let i = 0; i < a.count; i += 3) for (let k = 0; k < n; k++) { const t = v[(i + 1) * n + k]; v[(i + 1) * n + k] = v[(i + 2) * n + k]; v[(i + 2) * n + k] = t; } a.needsUpdate = true; } return g; }   // 非索引几何体：每个三角形交换后两个顶点

function swallow() {
  const G = new THREE.Group(), P = {};
  const navy = '#1f2b55', white = '#efe9dc', rust = '#b4472e';
  const bodyM = felt('#ffffff', { vc: true, sheen: '#5a6aa8' });
  const bcol = (a, n) => { const top = smooth01((n.y + .05) / .35); const c = C(white).lerp(C(navy), top); return c; };
  // 身体：沿 z 的水滴，头在 +z
  const bodyG = paintVerts(blob(48, (v) => { const z = v.z; v.x *= 1.25 * (1 - .35 * Math.max(0, -z)); v.y *= 1.2 * (1 - .3 * Math.max(0, -z)); v.z = z * 2.6; }), bcol);
  G.add(fuzzy(bodyG, bodyM, { len: .08, density: 14, n: 8 }));
  const head = new THREE.Group(); head.position.set(0, .55, 2.35); G.add(head); P.head = head;
  const hcol = (a, n) => { const face = smooth01((n.z - .2) / .4) * smooth01((.55 - n.y) / .5); const throat = smooth01((-n.y - .1) / .4) * smooth01((n.z + .2) / .5); let c = C(navy).lerp(C(rust), Math.max(face, throat)); return c; };
  head.add(fuzzy(paintVerts(blob(40, (v) => { v.x *= 1.05; v.y *= 1.0; v.z *= 1.1; }), hcol), bodyM, { len: .07, density: 16, n: 8 }));
  const beak = new THREE.Mesh(new THREE.ConeGeometry(.22, .6, 16), ceramic('#151515', { rough: .5 })); beak.rotation.x = Math.PI / 2; beak.position.set(0, -.1, 1.25); head.add(beak);
  for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(.2, 24, 16), bead('#050505')); e.position.set(s * .62, .2, .72); head.add(e); }
  // 翅膀：展开时沿 +x，弦向沿 z；两层毡片，后缘一片片羽毛
  const wingShape = () => { const s = new THREE.Shape(); s.moveTo(0, .4); s.bezierCurveTo(2.4, .9, 5.2, .2, 7.6, -1.9);
    for (let i = 0; i < 7; i++) { const x = 7.6 - i * 1.05, y = -1.9 + i * .1; s.quadraticCurveTo(x - .25, y - .5 + i * .02, x - 1.05, y + .08); } s.quadraticCurveTo(.5, -1.6, 0, -1.4); s.lineTo(0, .4); return s; };
  P.wings = [];
  for (const sd of [-1, 1]) {
    const w = new THREE.Group(); w.position.set(sd * .85, .75, .9); G.add(w);
    const g = new THREE.ExtrudeGeometry(wingShape(), { depth: .12, bevelEnabled: true, bevelThickness: .05, bevelSize: .05, bevelSegments: 2, curveSegments: 24 });
    g.rotateX(Math.PI / 2); if (sd < 0) { g.scale(-1, 1, 1); flipWinding(g); }   // 镜像以后三角形绕向反了：不翻回来，左翅正面被剔掉、看到的是反面（飞起来那一面发白）
    const wm = felt('#ffffff', { sheen: '#3c4c86' }); wm.map = KIT.wingMap;
    const m = new THREE.Mesh(g, wm); m.castShadow = true; m.receiveShadow = true; w.add(m);
    const g2 = g.clone(); g2.scale(.8, 1, .75); g2.translate(0, -.1, -.15); const under = new THREE.Mesh(g2, felt('#26315e', { sheen: '#3c4c86' })); w.add(under);
    P.wings.push(w);
  }
  // 尾羽：深叉，往后
  for (const sd of [-1, 1]) {
    const s = new THREE.Shape(); s.moveTo(-sd * .35, 0); s.quadraticCurveTo(sd * .7, -2.4, sd * 1.25, -5.4); s.lineTo(sd * .95, -5.2); s.quadraticCurveTo(sd * .2, -2.6, -sd * .45, -.4); s.lineTo(-sd * .35, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: .08, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 1 }); g.rotateX(Math.PI / 2 + .1);
    const m = new THREE.Mesh(g, felt('#1d2850', { sheen: '#3c4c86' })); m.position.set(0, .3, -2.0); m.rotation.x = -.12; m.castShadow = true; G.add(m);
  }
  // 脚（停着时）
  for (const sd of [-1, 1]) { const f = new THREE.Mesh(tube([[sd * .35, -.9, .3], [sd * .38, -1.4, .45], [sd * .38, -1.45, .8]], .07, .05, 8, 6), ceramic('#3a2a22')); G.add(f); P.feet = (P.feet || []).concat(f); }
  G.userData.P = P;
  G.userData.pose = (p = {}) => {
    const f = p.flap || 0;
    for (const w of P.wings) { const sd = w.position.x > 0 ? 1 : -1, fo = p.fold ?? 0;   // 收翅：翅尖朝后、略往下，顺着身侧搭下来，弦向收窄（不再竖成一把扇子）
      w.rotation.set(-.25 * fo, sd * fo * 1.45, sd * f * (1 - fo) - sd * .55 * fo, 'ZXY'); w.position.y = .75 + fo * .25; w.scale.set(1 - .12 * fo, 1, 1 - .45 * fo); }
    let yaw = p.yaw || 0, pitch = p.pitch || 0;
    if (p.t !== undefined) { const k = Math.floor(p.t * 1.4), e = smooth01((p.t * 1.4 - k) / .16), h = (i, s) => KIT.hash(i, s) - .5;   // 鸟的头是一下一下转的：每隔一会儿快速转到新的角度停住
      yaw += .5 * (h(k - 1, 61) + (h(k, 61) - h(k - 1, 61)) * e); pitch += .25 * (h(k - 1, 62) + (h(k, 62) - h(k - 1, 62)) * e); }
    head.rotation.set(-pitch, yaw, p.roll || 0, 'YXZ');
    for (const ft of P.feet) ft.visible = !p.flying;
  };
  G.userData.pose({ fold: 1 });
  return G;
}

// 短粗毡指的手（用户 11/27 从手型比对图里挑的 F）：姜黄毛的掌、掌心一块粉垫，四根圆滚滚的两节短指，指头奶白、指肚粉。
// 本地 +y 是指尖方向，掌心朝 -z；grip(k, spread)：k 0 伸直…1 握拳，spread 张开；tips 是四个指肚（按霜窗的手印用）；o.arm 给长度就带一截毛前臂
function stubPaw(o = {}) {
  const G = new THREE.Group(), fur = (a) => C('#c9792f').lerp(C('#e8c9a0'), smooth01((.05 - a.z) / .3) * .45);
  const furM = felt('#ffffff', { vc: true, sheen: '#f6c27a' }), fM = felt('#c9792f', { sheen: '#f6c27a' }), tipM = felt('#efd9b8', { sheen: '#fff0d8' }), padM = felt('#d88a80', { sheen: '#ffc8b8' });
  G.add(fuzzy(paintVerts(blob(24, (v) => { v.x *= .38; v.y *= .34; v.z *= .2; }), fur), furM, { len: .05, density: 20, n: 6 }));
  const pp = new THREE.Mesh(new THREE.SphereGeometry(.17, 16, 12), padM); pp.position.set(0, -.05, -.15); pp.scale.set(1, .8, .35); G.add(pp);
  const fingers = [], tips = [];
  for (const [x, y, sp] of [[-.25, .22, .25], [-.085, .3, .07], [.085, .3, -.07], [.25, .22, -.25]]) {
    let par = new THREE.Group(); par.position.set(x, y, 0); par.rotation.z = sp; par.userData.sp = sp; G.add(par); const segs = [];
    [.13, .11].forEach((L, j) => { const m = fuzzy(new THREE.CapsuleGeometry(.085 - j * .01, L, 4, 12), j ? tipM : fM, { len: .03, density: 30, n: 4 }); m.position.y = L / 2; par.add(m); segs.push(par);
      const nx = new THREE.Group(); nx.position.y = L; par.add(nx); par = nx; });
    const pad = new THREE.Mesh(new THREE.SphereGeometry(.05, 10, 8), padM); pad.position.set(0, -.02, -.06); pad.scale.z = .6; par.add(pad); tips.push(pad); fingers.push(segs);
  }
  if (o.arm) G.add(fuzzy(paintVerts(tube([[0, -.25, 0], [0, -o.arm * .5, .1 * o.arm], [0, -o.arm, .25 * o.arm]], (u) => .27 + .06 * u, 0, 20, 14), fur), furM, { len: .07, density: 16, n: 8 }));
  G.userData.tips = tips;
  G.userData.grip = (k, spread = 0) => { for (const sg of fingers) { sg[0].rotation.x = -(.1 + 1.25 * k) * .9; sg[1].rotation.x = -(.1 + 1.25 * k); sg[0].rotation.z = sg[0].userData.sp * (1 + 1.2 * spread); } };
  G.userData.grip(.2); G.traverse(m => { if (m.isMesh) m.castShadow = true; }); return G;
}
