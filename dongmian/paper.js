// paper.js —— 第五段纸做的东西：纸雕隧道书（overlap）。单位厘米。
let PB;
const PI2 = Math.PI * 2, TB = { w: 64, h: 44, ppc: 64, z: [0, -9, -18, -27, -36], gap: [.7, -3.35] };   // 五层（前→后：冬、秋、夏、春、天光），gap：最前一层屋脊上她身边的空位
// 画布按厘米画：原点在中心、y 朝上
function cmCanvas(w, h, ppc, draw) { const c = document.createElement('canvas'); c.width = Math.round(w * ppc); c.height = Math.round(h * ppc); const g = c.getContext('2d'); g.setTransform(ppc, 0, 0, -ppc, c.width / 2, c.height / 2); draw(g); return c; }
function cardMat(cv, glow, o = {}) {   // 卡纸：剪空的地方透明（alphaTest），背光透过来的那点亮用自发光（同一张图）
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const b = KIT.paperBump.clone(); b.repeat.set(o.rep ?? 3, o.rep ?? 3); b.needsUpdate = true;
  return new THREE.MeshStandardMaterial({ map: t, alphaTest: .5, side: THREE.DoubleSide, roughness: .95, bumpMap: b, bumpScale: .7, emissive: C(glow), emissiveMap: t, emissiveIntensity: o.ei ?? 0 });
}
function cardMesh(geo, m) {   // 镂空卡纸在景深深度图里也按镂空写（不然透过洞看到的后层被当成和这层一样近）
  const me = new THREE.Mesh(geo, m); me.castShadow = me.receiveShadow = true;
  me.userData.shellDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: m.map, alphaTest: .5, side: THREE.DoubleSide, blending: THREE.NoBlending }); return me;
}
const blobs = (g, list) => { g.beginPath(); for (const [x, y, rx, ry, a = 0] of list) { g.moveTo(x + rx * Math.cos(a), y + rx * Math.sin(a)); g.ellipse(x, y, rx, ry, a, 0, PI2); } g.fill(); };
// 剪影：睡鼠侧坐朝右（y = 坐的那条线），燕子停着（dir 1 朝右、-1 朝左）
function silMouse(g, x, y, s) {
  g.save(); g.translate(x, y); g.scale(s, s);
  blobs(g, [[0, 2.3, 2.15, 2.45], [.95, 5.25, 1.8, 1.7], [2.55, 4.85, .85, .62, -.25], [.15, 7.05, 1.0, 1.05, .3], [1.5, 7.0, .75, .8, -.3], [1.35, .35, .95, .4]]);
  g.strokeStyle = g.fillStyle; g.lineCap = 'round'; g.lineWidth = 1.15; g.beginPath(); g.moveTo(-1.3, 1.0);   // 尾巴用描边画，颜色跟身子一样（用户 11/27：原来沿用了上一次的描边色）
   g.bezierCurveTo(-4.2, 1.0, -4.4, 5.2, -2.8, 6.4); g.bezierCurveTo(-2.0, 7.0, -1.3, 6.4, -1.7, 5.8); g.stroke();
  g.restore();
}
function silBird(g, x, y, s, dir = 1, wing = true) {   // wing false：不画贴在身上的翅膀（纸长卷那只翅膀是单独两片）
  g.save(); g.translate(x, y); g.scale(s * dir, s);
  blobs(g, [[0, 1.9, 1.7, 1.05, .45], [1.25, 3.0, .85, .82], ...(wing ? [[-.5, 1.95, 2.3, .62, .32]] : [])]);
  g.beginPath(); g.moveTo(1.95, 3.18); g.lineTo(2.75, 2.98); g.lineTo(1.95, 2.72); g.fill();
  g.beginPath(); g.moveTo(-1.0, 1.25); g.quadraticCurveTo(-2.8, .5, -4.6, -.5); g.lineTo(-3.3, .35); g.quadraticCurveTo(-3.1, -.6, -3.9, -1.7); g.quadraticCurveTo(-2.4, -.3, -.6, .95); g.fill();
  g.lineWidth = .14; g.beginPath(); g.moveTo(.2, .9); g.lineTo(.25, 0); g.moveTo(.7, 1.0); g.lineTo(.75, 0); g.stroke();
  g.restore();
}
function roofRow(g, list) {   // 侧看的房子：[x0, 宽, 墙顶, 屋脊高, 脊长比例]，从画布底下长上来
  for (const [x0, w, top, ridge, k = .3] of list) { const rr = (w * (1 - k)) / 2; g.beginPath(); g.moveTo(x0, -30); g.lineTo(x0, top); g.lineTo(x0 + rr, ridge); g.lineTo(x0 + w - rr, ridge); g.lineTo(x0 + w, top); g.lineTo(x0 + w, -30); g.fill(); }
}
function roofSnow(g, list, r) {   // 屋顶上一层厚雪：沿屋顶轮廓的白边，上沿鼓包
  g.save(); g.fillStyle = '#e9eef7'; g.strokeStyle = '#e9eef7'; g.lineCap = g.lineJoin = 'round';
  for (const [x0, w, top, ridge, k = .3] of list) { const rr = (w * (1 - k)) / 2; g.lineWidth = .9; g.beginPath(); g.moveTo(x0 - .4, top - .15); g.lineTo(x0 + rr, ridge + .2); g.lineTo(x0 + w - rr, ridge + .2); g.lineTo(x0 + w + .4, top - .15); g.stroke();
    for (let i = 0; i < w / 1.6; i++) { const u = (i + .5) / (w / 1.6), px = x0 + u * w, py = px < x0 + rr ? top + (ridge - top) * (px - x0) / rr : px > x0 + w - rr ? top + (ridge - top) * (x0 + w - px) / rr : ridge; blobs(g, [[px, py + .45, .7 + r() * .4, .35 + r() * .2]]); }
    for (let i = 0; i < 3; i++) { const px = x0 + r() * w * .2, ln = .6 + r() * 1.2; g.beginPath(); g.moveTo(px - .25, top); g.lineTo(px, top - ln); g.lineTo(px + .25, top); g.fill(); } }   // 檐口冰溜子
  g.restore();
}
function cutWin(g, x, y, w, h) { g.save(); g.globalCompositeOperation = 'destination-out'; const b = .22; for (const [a, c] of [[0, 0], [1, 0], [0, 1], [1, 1]]) g.fillRect(x + a * (w / 2 + b / 2), y + c * (h / 2 + b / 2), w / 2 - b / 2, h / 2 - b / 2); g.restore(); }
function leafShape(g, x, y, s, a) { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); g.beginPath(); g.moveTo(0, -1); g.bezierCurveTo(.9, -.4, .8, .6, 0, 1.2); g.bezierCurveTo(-.8, .6, -.9, -.4, 0, -1); g.fill(); g.restore(); }
function branch(g, pts, w0, w1) { g.lineCap = 'round'; for (let i = 1; i < pts.length; i++) { g.lineWidth = w0 + (w1 - w0) * i / (pts.length - 1); g.beginPath(); g.moveTo(...pts[i - 1]); g.lineTo(...pts[i]); g.stroke(); } }
// 吊在线上的小纸片：pivot 在线的上端（挂在上一层画框上），set(角度) 摆动
function hanger(w, h, len, glow, draw, ppc = 64) {
  const G = new THREE.Group(), m = cardMat(cmCanvas(w, h, ppc, draw), glow, { rep: .5 }), pc = cardMesh(new THREE.PlaneGeometry(w, h), m); pc.position.y = -len - h / 2 + .3; G.add(pc);
  const th = new THREE.Mesh(new THREE.CylinderGeometry(.02, .02, len, 5).translate(0, -len / 2, 0), new THREE.MeshStandardMaterial({ color: C('#d8cdb8'), roughness: .6 })); G.add(th); G.userData.mat = m; return G;
}
function buildTunnel(M) {
  const W = makeWorld({ fov: 30, bloom: .12, exposure: .95, near: 1 }), sc = W.sc; PB = W; W.bokeh.materialBokeh.uniforms.uJit.value = 1;
  sc.background = C('#07060a');
  const r = KIT.rng(301), H = TB.h / 2, X = TB.w / 2;
  // 重叠那一刻的机位：夏夜那层的燕子放在这个机位看过去正好落在她身边的空位上（剪纸是死的，靠镜头走到这儿时的透视对齐）
  const tq = M.word(17, '重'), c0 = tbCam(M, tq), gp = V3(TB.gap[0], TB.gap[1], TB.z[0]), dir = gp.clone().sub(c0), kz = (TB.z[2] - c0.z) / dir.z, bp = c0.clone().addScaledVector(dir, kz), bs = (TB.z[2] - c0.z) / (TB.z[0] - c0.z);
  W.layers = [];
  const L = (draw, z, glow, ei, seed) => { const geo = new THREE.PlaneGeometry(TB.w, TB.h, 64, 8), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, .3 * Math.sin(x * .09 + seed) + .15 * Math.sin(x * .23 + seed * 2)); } geo.computeVertexNormals();   // 卡纸微微翘，不是一块平板
    const me = cardMesh(geo, cardMat(cmCanvas(TB.w, TB.h, TB.ppc, draw), glow, { ei })); me.position.z = z; sc.add(me); W.layers.push(me); return me; };
  // 1 冬（现在）：深石板蓝卡纸，上沿挂冰溜子，两边高墙，底下一排雪屋顶；她一个人坐在中间偏左那条屋脊上，身边空着
  const wRoofs = [[-24, 7, -12, -8.5, .1], [-16, 24, -9.2, -3.4 - .45, .45], [8.6, 6, -11, -7.5, .1], [15, 7, -8.5, -4.5, .2]];
  L((g) => { g.fillStyle = '#28324d';
    g.beginPath(); g.moveTo(-X - 1, H + 1); g.lineTo(X + 1, H + 1); g.lineTo(X + 1, H - 3.2); for (let x = X; x > -X; x -= 1.1) g.lineTo(x, H - 3.2 - .5 * Math.sin(x * 1.7) - (r() < .3 ? 1.2 + 2 * r() : 0)); g.lineTo(-X - 1, H - 3.2); g.fill();
    roofRow(g, [[-X - 1, 10.5, 9, 15.5, .02], [X - 11, 12, 6, 12, .02], ...wRoofs]);
    g.fillRect(-X - 1, -30, 10.5, 40); g.fillRect(X - 11, -30, 12, 37);
    g.fillRect(-15, -9.5, 2.2, 8.5); g.fillRect(17.5, -8.5, 2, 7);   // 烟囱从屋顶里长出来（用户 11/27：原来悬空）
    roofSnow(g, [[-X - 1, 10.5, 9, 15.5, .02], [X - 11, 12, 6, 12, .02], ...wRoofs], r);
    g.fillStyle = '#e9eef7'; blobs(g, [[-13.9, -.8, 1.5, .5], [18.5, -1.3, 1.4, .5]]);
    for (const [x, y] of [[-29.5, 1], [-25.5, 1], [-29.5, -7], [-25.5, -7], [24, -1], [28, -1], [24, -9], [28, -9], [-11, -15], [-3, -15], [10, -17], [16.5, -14], [-21.5, -17.5]]) cutWin(g, x, y, 2.6, 3.4);
    g.fillStyle = '#28324d'; silMouse(g, -6.8, -3.35, 1.0);
  }, TB.z[0], '#9fb2e0', .05, 1);
  // 2 秋：铁锈红卡纸，两边两棵树伸进来，枝头一簇簇金黄和红的叶子，底下一道土坡堆着落叶
  L((g) => { g.fillStyle = '#5a3524'; g.strokeStyle = '#5a3524';
    const B = [[[[-X - 1, -24], [-29, -8], [-27, 4], [-24, 13], [-18, 18], [-9, 20.5]], 3.4, .4], [[[-27, 4], [-20, 8], [-14, 9]], 1.2, .3], [[[-25, 11], [-28, 19], [-30, 23]], 1, .3], [[[-21, 16], [-16, 21.5], [-11, 23.5]], .9, .25],
      [[[X + 1, -24], [29, -10], [26.5, 2], [22, 12], [14, 17.5]], 3.2, .4], [[[26.5, 2], [19, 6.5], [13, 6.8]], 1.1, .3], [[[23.5, 9], [27, 16], [30, 21]], .9, .25], [[[18, 15], [15, 21], [10, 23]], .8, .25]];
    for (const [pts, w0, w1] of B) branch(g, pts, w0, w1);
    g.beginPath(); g.moveTo(-X - 1, -30); for (let x = -X - 1; x <= X + 1; x += 1) g.lineTo(x, -14.5 + 1.6 * Math.sin(x * .17 + 1) + .5 * Math.sin(x * .9)); g.lineTo(X + 1, -30); g.fill();
    const lc = ['#b4471f', '#d8892a', '#e2b043', '#9c3a1a'];
    for (const [pts] of B) for (let k = 1; k < pts.length; k++) { const [ax, ay] = pts[k - 1], [bx, by] = pts[k], L = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / L, ny = (bx - ax) / L;   // 叶子都长在枝上：沿枝条每隔一点伸一根细枝，叶子长在细枝头上（用户 11/27：原来一团团悬空）
      if (Math.max(ay, by) < 2) continue;
      for (let m = 0; m < L / .7; m++) { const u = r(), px = ax + (bx - ax) * u, py = ay + (by - ay) * u, sd = r() < .5 ? -1 : 1, l = .5 + r() * 2, a = Math.atan2(ny * sd + (r() - .5) * .9, nx * sd + (r() - .5) * .9), ex = px + Math.cos(a) * l, ey = py + Math.sin(a) * l;
        g.lineWidth = .13; g.beginPath(); g.moveTo(px, py); g.lineTo(ex, ey); g.stroke(); g.fillStyle = lc[Math.floor(r() * 4)]; leafShape(g, ex + Math.cos(a) * .5, ey + Math.sin(a) * .5, .55 + r() * .4, a - Math.PI / 2 + (r() - .5) * .6); g.fillStyle = '#5a3524'; } }
    for (const [cx, cy, R, n] of [[-X + 3, -14, 6, 40], [X - 4, -13, 7, 50], [0, -15.5, 9, 40]])   // 坡上堆着的落叶
      for (let i = 0; i < n; i++) { const a = r() * PI2, d = R * Math.sqrt(r()); g.fillStyle = lc[Math.floor(r() * 4)]; leafShape(g, cx + Math.cos(a) * d, cy + Math.sin(a) * d * .35, .55 + r() * .45, r() * PI2); }
  }, TB.z[1], '#ffb070', .1, 2);
  // 3 夏夜：靛蓝卡纸，两边一丛丛灌木上停着萤火，底下一排没有雪的屋顶；燕子停在对好的那条屋脊上（燕子单独一片，挂在这层上）
  const sy = bp.y, sRoofs = [[-26, 12, -13, -9, .2], [bp.x - 9, 16, sy - 4.5, sy, .5], [bp.x + 9, 10, sy - 6, sy - 3, .2], [16, 12, -12, -8, .2]];
  L((g) => { g.fillStyle = '#232a5c';
    g.beginPath(); g.moveTo(-X - 1, H + 1); g.lineTo(X + 1, H + 1); g.lineTo(X + 1, H - 2); for (let x = X; x > -X; x -= .8) g.lineTo(x, H - 2.2 - .4 * Math.sin(x * 2.3)); g.lineTo(-X - 1, H - 2); g.fill();
    roofRow(g, sRoofs);
    blobs(g, Array.from({ length: 70 }, (_, i) => { const sd = i % 2 ? 1 : -1, y = -22 + r() * 34; return [sd * (X - 2 - r() * 7 * (1 - (y + 22) / 50)), y, 2 + r() * 2.5, 1.8 + r() * 2]; }));
    g.fillStyle = '#d9ff8e'; blobs(g, Array.from({ length: 30 }, () => { const sd = r() < .5 ? 1 : -1; return [sd * (X - 2 - r() * 6), -14 + r() * 26, .16, .16]; }));
    g.fillStyle = '#232a5c'; silBird(g, bp.x, sy, bs, 1);   // 和她朝同一边坐着，一起看远处（用户 11/27：原来脸对脸像在啄她）
  }, TB.z[2], '#b8c4ff', .08, 3);
  // 4 春：粉白樱花枝从两个上角垂下来，底下绿坡开满雏菊
  L((g) => { g.strokeStyle = g.fillStyle = '#6b4a3a';
    branch(g, [[-X - 1, 17], [-24, 15.5], [-16, 16.5], [-9, 14]], 1.6, .3); branch(g, [[-20, 16], [-17, 11], [-13, 9.5]], .8, .2);
    branch(g, [[X + 1, 19], [24, 15], [15, 15], [8, 17]], 1.6, .3); branch(g, [[20, 15], [18, 10], [14, 8.5]], .8, .2);
    g.beginPath(); g.moveTo(-X - 1, H + 1); g.lineTo(X + 1, H + 1); g.lineTo(X + 1, H - 1.5); g.lineTo(-X - 1, H - 1.5); g.fill();
    for (const [cx, cy, R, n] of [[-22, 15, 7, 120], [-13, 11, 4, 50], [-X + 2, 18, 5, 60], [20, 15, 7, 120], [14, 10, 4, 50], [X - 2, 18, 5, 50]])
      for (let i = 0; i < n; i++) { const a = r() * PI2, d = R * Math.sqrt(r()); g.fillStyle = ['#f3b6c4', '#fbe3e7', '#e88aa0'][Math.floor(r() * 3)]; blobs(g, [[cx + Math.cos(a) * d, cy + Math.sin(a) * d * .7, .45 + r() * .35, .4 + r() * .3]]); }
    g.fillStyle = '#6f9e4e'; g.beginPath(); g.moveTo(-X - 1, -30); for (let x = -X - 1; x <= X + 1; x += 1) g.lineTo(x, -12 + 2.2 * Math.sin(x * .12 + 2) + .4 * Math.sin(x * .7)); g.lineTo(X + 1, -30); g.fill();
    for (let i = 0; i < 60; i++) { const x = -X + r() * TB.w, y = -12 + 2.2 * Math.sin(x * .12 + 2) - .2; g.strokeStyle = '#6f9e4e'; g.lineWidth = .15; g.beginPath(); g.moveTo(x, y - 1); g.lineTo(x, y + .6 + r()); g.stroke();
      g.fillStyle = '#fbf6ea'; blobs(g, [[x, y + .9, .5, .5]]); g.fillStyle = '#f0b43a'; blobs(g, [[x, y + .9, .18, .18]]); }
  }, TB.z[3], '#ffd0dc', .14, 4);
  // 5 天光：最里面一张暖色渐变纸，中间低处一轮太阳，几朵剪纸云
  const back = cmCanvas(TB.w, TB.h, 32, (g) => { const gr = g.createRadialGradient(0, -4, 1, 0, -4, 40); gr.addColorStop(0, '#fff3d2'); gr.addColorStop(.25, '#ffd58c'); gr.addColorStop(.6, '#f2a05a'); gr.addColorStop(1, '#b65a3c'); g.fillStyle = gr; g.fillRect(-X, -H, TB.w, TB.h);
    g.fillStyle = 'rgba(255,248,230,.55)'; for (const [x, y, s] of [[-16, 6, 1], [14, 9, .8], [3, 13, .6]]) blobs(g, [[x, y, 4 * s, 1.4 * s], [x - 2.5 * s, y + .8 * s, 2.2 * s, 1.5 * s], [x + 2 * s, y + 1 * s, 2.6 * s, 1.8 * s]]); });
  const bt = new THREE.CanvasTexture(back); bt.colorSpace = THREE.SRGBColorSpace;
  W.back = new THREE.Mesh(new THREE.PlaneGeometry(TB.w + 6, TB.h + 4), new THREE.MeshStandardMaterial({ map: bt, emissive: C('#ffffff'), emissiveMap: bt, emissiveIntensity: .7, roughness: 1 })); W.back.position.z = TB.z[4]; sc.add(W.back);
  // 两边折成手风琴的纸条把五层连起来，底下压在旧木桌上
  for (const sd of [-1, 1]) { const g = new THREE.PlaneGeometry(TB.z[0] - TB.z[4] + 2, TB.h, 40, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const u = p.getX(i), f = ((u + 100) / 4.5) % 1; p.setZ(i, (Math.abs(f - .5) * 2 - .5) * 2.2); } g.computeVertexNormals();
    const m = new THREE.Mesh(g, paper('#d9c7a6', { side: THREE.DoubleSide, rep: 2 })); m.rotation.y = Math.PI / 2; m.position.set(sd * (X + 1.1), 0, (TB.z[0] + TB.z[4]) / 2); m.castShadow = m.receiveShadow = true; sc.add(m); }
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(400, 300), wood({ rx: 3, ry: 3, tint: '#6a4a36' })); desk.rotation.x = -Math.PI / 2; desk.position.y = -H - .1; desk.receiveShadow = true; sc.add(desk);
  // 吊在线上会摆的小纸片：前层的雪花、夏层的弯月和星、春层的纸蝴蝶
  const hang = (w, h, len, glow, draw, x, y, li) => { const o = hanger(w, h, len, glow, draw); o.position.set(x, y, .2); W.layers[li].add(o); o.userData.ph = r() * PI2; o.userData.amp = .06 + r() * .05; (W.hang ??= []).push(o); return o; };
  const flake = (g) => { g.strokeStyle = '#e9eef7'; g.lineCap = 'round'; g.lineWidth = .28; for (let i = 0; i < 6; i++) { const a = i * PI2 / 6; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 1.3, Math.sin(a) * 1.3); g.moveTo(Math.cos(a) * .7, Math.sin(a) * .7); g.lineTo(Math.cos(a + .5) * 1.05, Math.sin(a + .5) * 1.05); g.moveTo(Math.cos(a) * .7, Math.sin(a) * .7); g.lineTo(Math.cos(a - .5) * 1.05, Math.sin(a - .5) * 1.05); g.stroke(); } };
  for (const [x, len] of [[-17, 5], [2, 7.5], [19, 4]]) hang(3, 3, len, '#cfe0ff', flake, x, H - 3.3, 0);
  W.moonH = hang(9, 9, 3.5, '#ffe2a8', (g) => { g.fillStyle = '#f6e6b8'; g.beginPath(); g.arc(0, 0, 4.2, 0, PI2); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(1.6, .7, 3.6, 0, PI2); g.fill(); }, 10, H - 2.2, 2);
  for (const [x, len, s] of [[-13, 3, 1], [-3, 6, .7], [3, 2.5, .8]]) hang(3 * s, 3 * s, len, '#ffe2a8', (g) => { g.fillStyle = '#ffe6a6'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, rr = (i % 2 ? .55 : 1.35) * s; g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.fill(); }, x, H - 2.2, 2);
  hang(4, 3, 7, '#ffd0dc', (g) => { g.fillStyle = '#f2a5b8'; blobs(g, [[-.9, .3, 1, .8, .4], [.9, .3, 1, .8, -.4], [-.6, -.6, .6, .5, -.3], [.6, -.6, .6, .5, .3]]); g.fillStyle = '#6b4a3a'; blobs(g, [[0, 0, .14, .8]]); }, -4, H - 1.5, 3);
  // 光：前面一道冷月光（把前层的影子投到后面几层上），每两层之间藏一盏暖灯（越往里越亮），最里面那张纸自己亮
  sc.add(new THREE.HemisphereLight(C('#3a4470'), C('#1a1210'), .35));
  const moonL = new THREE.DirectionalLight(C('#a8bcff'), 1.1); moonL.position.set(-30, 45, 70); moonL.castShadow = true; moonL.shadow.mapSize.set(4096, 4096); moonL.shadow.bias = -.0004;
  { const c = moonL.shadow.camera; c.left = c.bottom = -45; c.right = c.top = 45; c.near = 1; c.far = 250; } sc.add(moonL); W.moonL = moonL;
  W.warm = TB.z.slice(0, 4).map((z, i) => { const l = new THREE.PointLight(C('#ffb766'), [60, 110, 170, 260][i], 0, 1); l.position.set((i % 2 ? 6 : -5), -16, z - 4.5); sc.add(l); return l; });
  W.dust = snowField(500, [60, 40, 40], { color: '#ffe2b0', fall: .12, wind: .08, size: .05, alpha: .45 }); sc.add(W.dust); sc.userData.noDepth.push(W.dust);
  W.bird = { pos: bp, s: bs };
}
// 三层回忆纸板（秋、夏、春）一开始错着位，从两边滑进来，唱到「重叠」正好落定对齐（夏夜那层的燕子落进她身边的空位）
const TB_OFF = [0, -18, 32, -14];
function tbSlide(M, t) { const t0 = M.song.downbeats[43] + .1, t1 = M.word(17, '重'); PB.layers.forEach((L, i) => { const u = Math.max(0, Math.min(1, (t - t0) / (t1 - t0))), e = u < .5 ? 4 * u ** 3 : 1 - (2 - 2 * u) ** 3 / 2; L.position.x = TB_OFF[i] * (1 - e); }); }
// 镜头：从书外面（看得到整本书立在桌上）慢慢推进，带一点从右往左的横移；唱到「重叠」正好走到对齐的机位，再接着慢慢推近她俩
function tbCam(M, t) { const t0 = M.song.downbeats[43], t1 = M.song.downbeats[45], u = Math.max(0, Math.min(1, (t - t0) / (t1 - t0))), k = .25 * u + .75 * (u < .5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u));
  return V3(9 - 15 * k, 4 - 5.5 * k, 92 - 52 * k); }
const tbLook = (M, t) => { const p = tbCam(M, t); return V3(-1.5 - 4.5 * (92 - p.z) / 52, -3 - .2 * (92 - p.z) / 52, -16 + 10 * (92 - p.z) / 52); };

// ---------- 稿纸（write）：比她大十倍的一张稿纸摊在旧木桌上，写满了信；她抱着写秃的铅笔头一笔一划写「再留一会儿」；四周是揉成团的废稿 ----------
let LT;
const SH = { w: 54, h: 70, ppc: 40, cols: 15, rows: 17, cell: 3.2, pitch: 3.8, row: 14, col0: 4 };   // 第 15 行（row 14）前 4 格已写「才能让你」，她从第 5 格接着写
const shX = (j) => -SH.w / 2 + 3 + SH.cell / 2 + j * SH.cell, shZ = (i) => -SH.h / 2 + 3 + SH.cell / 2 + i * SH.pitch, shU = 1024 / SH.w;   // 格子中心（厘米）；strokeMap 用的「1024 宽」单位
const LETTER = ['阿南：', '　　春天的蝴蝶还贴在窗上，', '夏天的月亮我也收好了。', '　　你说秋天就要往南飞，', '那里没有雪，也没有冬天。', '　　我想跟你一起去，可是', '我一到冬天就要睡着。', '　　我把今年的事都写下来，', '蝴蝶、月亮、萤火虫、', '树上的花、屋顶的风……', '　　写了好多好多字，', '还是不够。', '　　我不知道还要写多少，', '还要写多久，', '才能让你'];
const WR = { chars: '再留一会儿'.split('').map((ch, k) => [ch, (shX(SH.col0 + k) + SH.w / 2) * shU, (shZ(SH.row) + SH.h / 2) * shU, 2.55 * shU]), t0: .45, dur: [.8, 1.05, .35, .8, .45], gap: [.28, .28, .28, .28, 0] };
function pencilStub(L = 2.9) {   // 写秃的铅笔头：黄漆六棱杆、削开的木头尖、石墨芯；+y 从笔尖往上，原点在笔尖
  const G = new THREE.Group(), flat = (g) => { g = g.toNonIndexed(); g.computeVertexNormals(); return g; };
  const lead = new THREE.Mesh(flat(new THREE.ConeGeometry(.075, .26, 6).rotateX(Math.PI).translate(0, .13, 0)), new THREE.MeshStandardMaterial({ color: C('#2b2b30'), roughness: .35, metalness: .4 }));
  const wd = new THREE.Mesh(flat(new THREE.CylinderGeometry(.37, .075, 1.0, 6, 1).translate(0, .76, 0)), wood({ tint: '#f0c896', rx: .3, ry: .3 }));
  const body = new THREE.Mesh(flat(new THREE.CylinderGeometry(.37, .37, L - 1.26, 6, 1).translate(0, 1.26 + (L - 1.26) / 2, 0)), new THREE.MeshPhysicalMaterial({ color: C('#e6b52e'), roughness: .45, clearcoat: .6, clearcoatRoughness: .3 }));
  const end = new THREE.Mesh(new THREE.CylinderGeometry(.365, .365, .02, 6).translate(0, L + .01, 0), wood({ tint: '#e8c08c', rx: .2, ry: .2 }));
  const core = new THREE.Mesh(new THREE.CylinderGeometry(.075, .075, .03, 12).translate(0, L + .015, 0), lead.material);
  for (const m of [lead, wd, body, end, core]) { m.castShadow = m.receiveShadow = true; G.add(m); }
  return G;
}
function crumple(seed, R) {   // 揉成团的废稿：球被十几刀随机的平面往里压出大块平面和折棱，再加细皱，按面算法线（一棱一棱）
  const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, v = new THREE.Vector3(), h = (k) => KIT.hash(seed, k);
  const cuts = Array.from({ length: 10 }, (_, k) => [V3(h(k * 4) - .5, h(k * 4 + 1) - .5, h(k * 4 + 2) - .5).normalize(), .66 + .25 * h(k * 4 + 3)]);
  const ax = Array.from({ length: 14 }, (_, k) => V3(h(k * 3 + 90) - .5, h(k * 3 + 91) - .5, h(k * 3 + 92) - .5).normalize());
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); for (const [a, c] of cuts) { const d = v.dot(a) - c; if (d > 0) v.addScaledVector(a, -d * .7); }
    let w = 0; ax.forEach((a, k) => { w += .03 * (1 - Math.abs(Math.sin(v.dot(a) * (4 + 7 * h(k + 70)) + 6 * h(k + 80)))); }); v.multiplyScalar(R * (1 + w)); p.setXYZ(i, v.x, v.y, v.z); }   // 细皱用 1-|sin|：尖的是折棱、平的是纸面
  const out = g.toNonIndexed(); out.computeVertexNormals(); return out;
}
function buildLetter(M) {
  const W = makeWorld({ fov: 30, bloom: .3, exposure: 1, near: 1 }), sc = W.sc; LT = W; W.bokeh.materialBokeh.uniforms.uJit.value = 1; sc.background = C('#0b0806');
  const r = KIT.rng(401), cw = SH.w * SH.ppc, ch = SH.h * SH.ppc, X = (x) => (x + SH.w / 2) * SH.ppc, Z = (z) => (z + SH.h / 2) * SH.ppc;
  const mk = () => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; return c; };
  // 底稿：奶白稿纸、暗红方格、铅笔写满的信（字有点歪、有涂掉的）；另存一张只有字的（亮字那一下用）
  const base = mk(), g = base.getContext('2d'), glowB = mk(), gg = glowB.getContext('2d');
  g.fillStyle = '#f3ead6'; g.fillRect(0, 0, cw, ch);
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() < .5 ? '255,255,250' : '170,150,120'},${.04 + r() * .05})`; g.fillRect(r() * cw, r() * ch, 1 + r() * 3, 1); }
  const eg = g.createRadialGradient(cw / 2, ch / 2, cw * .3, cw / 2, ch / 2, cw * .8); eg.addColorStop(0, 'rgba(160,120,60,0)'); eg.addColorStop(1, 'rgba(160,120,60,.16)'); g.fillStyle = eg; g.fillRect(0, 0, cw, ch);
  g.strokeStyle = 'rgba(184,74,60,.75)'; g.lineWidth = 2.2;
  for (let i = 0; i < SH.rows; i++) { const z0 = Z(shZ(i) - SH.cell / 2); g.strokeRect(X(-SH.w / 2 + 3), z0, SH.cols * SH.cell * SH.ppc, SH.cell * SH.ppc); for (let j = 1; j < SH.cols; j++) { g.beginPath(); g.moveTo(X(shX(j) - SH.cell / 2), z0); g.lineTo(X(shX(j) - SH.cell / 2), z0 + SH.cell * SH.ppc); g.stroke(); } }
  const px = 2.55 * SH.ppc; for (const o of [g, gg]) { o.font = `${px}px "ZCOOLKuaiLe"`; o.textAlign = 'center'; o.textBaseline = 'middle'; }
  LETTER.forEach((line, i) => [...line].forEach((c, j) => { if (c === '　') return; const x = X(shX(j)) + (r() - .5) * 6, y = Z(shZ(i)) + (r() - .5) * 6, a = (r() - .5) * .12;
    for (const [o, col] of [[g, `rgba(58,56,62,${.6 + r() * .12})`], [gg, '#fff']]) { o.save(); o.translate(x, y); o.rotate(a); o.fillStyle = col; o.fillText(c, 0, px * .04); if (o === g) { o.strokeStyle = '#f3ead6'; o.lineWidth = px * .06; o.strokeText(c, 0, px * .04); } o.restore(); } }));   // 铅笔字：描一圈纸色让笔画细一点
  for (const [i, j] of [[5, 12], [11, 5], [11, 6], [13, 6]]) { const x = X(shX(j)), y = Z(shZ(i)); g.fillStyle = 'rgba(52,50,56,.75)'; g.fillText('想留'[j % 2], x, y); g.strokeStyle = 'rgba(52,50,56,.8)'; g.lineWidth = 7; g.lineJoin = g.lineCap = 'round'; g.beginPath();   // 写了又涂掉的（圆角：尖角接头在锐角折处戳出长刺，像故障毛刺，审片 11/28）
    for (let k = 0; k < 9; k++) g.lineTo(x - px * .45 + k * px * .11, y + (k % 2 ? -1 : 1) * px * .32); g.stroke(); }
  for (const c of WR.chars) { gg.fillStyle = '#fff'; gg.fillText(c[0], c[1] / shU * SH.ppc, c[2] / shU * SH.ppc + px * .04); }   // 亮字那一下她写的那几个也亮
  W.base = base; W.glowB = glowB; W.live = mk(); W.glow = mk(); W.tmp = mk();
  const tex = new THREE.CanvasTexture(W.live), gtex = new THREE.CanvasTexture(W.glow); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16; gtex.colorSpace = THREE.SRGBColorSpace; W.tex = tex; W.gtex = gtex;
  const sheetGeo = (w, h, seed, curl = 1) => { const geo = new THREE.PlaneGeometry(w, h, 90, 120), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), ex = Math.max(0, Math.abs(x) - w / 2 + 6) / 6, ey = Math.max(0, Math.abs(y) - h / 2 + 7) / 7; p.setZ(i, curl * (.06 * Math.sin(x * .2 + seed) * Math.sin(y * .13) + 1.6 * (ex * ey) ** 1.6 + .2 * ey * ey)); }   // 纸面微微起伏，四个角翘起来（压在底下的那几张平铺）
    geo.computeVertexNormals(); return geo; };
  const bump = KIT.paperBump.clone(); bump.repeat.set(5, 6); bump.needsUpdate = true;
  W.sheet = new THREE.Mesh(sheetGeo(SH.w, SH.h, 1), new THREE.MeshStandardMaterial({ map: tex, roughness: .9, bumpMap: bump, bumpScale: .5, emissive: C('#ff9a3c'), emissiveMap: gtex, emissiveIntensity: 0 }));
  W.sheet.rotation.x = -Math.PI / 2; W.sheet.receiveShadow = true; sc.add(W.sheet);
  const stat = new THREE.CanvasTexture(base); stat.colorSpace = THREE.SRGBColorSpace; const statM = new THREE.MeshStandardMaterial({ map: stat, roughness: .9, bumpMap: bump, bumpScale: .5, side: THREE.DoubleSide });
  for (const [x, z, a] of [[-38, -14, .5], [34, 10, -.35], [-10, 44, .15], [30, -40, .8]]) { const m = new THREE.Mesh(sheetGeo(SH.w, SH.h, a * 9, 0), statM); m.rotation.set(-Math.PI / 2, 0, a); m.position.set(x, -.3 - .04 * Math.abs(a), z); m.receiveShadow = true; sc.add(m); }   // 底下压着别的写满的稿纸
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(900, 700), wood({ rx: 6, ry: 6, tint: '#7a5236' })); desk.rotation.x = -Math.PI / 2; desk.position.y = -.6; desk.receiveShadow = true; sc.add(desk);
  // 揉掉的废稿：一圈圈堆在纸边上（比她还大），有几团滚到纸上
  const st2 = canvasTex(512, 512, (o, w, h) => { o.fillStyle = '#efe5cf'; o.fillRect(0, 0, w, h); o.strokeStyle = 'rgba(184,74,60,.6)'; o.lineWidth = 2; for (let i = 0; i < 6; i++) o.strokeRect(10, 20 + i * 84, w - 20, 64); for (let j = 1; j < 8; j++) { o.beginPath(); o.moveTo(10 + j * 62, 0); o.lineTo(10 + j * 62, h); o.stroke(); }
    o.strokeStyle = 'rgba(58,56,62,.55)'; o.lineWidth = 3; for (let i = 0; i < 30; i++) { const x = 20 + r() * 460, y = 30 + Math.floor(r() * 6) * 84 + 10 + r() * 30; o.beginPath(); o.moveTo(x, y); for (let k = 0; k < 4; k++) o.lineTo(x + 6 + r() * 26, y + (r() - .5) * 34); o.stroke(); } }, { srgb: true });   // 废稿团：一小块稿纸格 + 几笔字迹
  const balls = [], crM = new THREE.MeshStandardMaterial({ map: st2, roughness: .88, bumpMap: bump, bumpScale: .6 });
  for (let i = 0; i < 46; i++) { const a = r() * PI2, on = i < 3, R = 1.8 + r() * 2.0; let x, z;
    if (on) { x = -SH.w / 2 + 6 + r() * (SH.w - 12); z = -SH.h / 2 + 5 + r() * 30; } else { const e = r() < .5; x = e ? (r() < .5 ? -1 : 1) * (SH.w / 2 + 2 + r() * 14) : -SH.w / 2 - 10 + r() * (SH.w + 20); z = e ? -SH.h / 2 - 8 + r() * (SH.h + 16) : (r() < .35 ? 1 : -1) * (SH.h / 2 + 3 + r() * 12); }
    const b = new THREE.Mesh(crumple(i + 7, R), crM); b.position.set(x, R * .52, z); b.rotation.set(r() * 6, r() * 6, r() * 6); b.castShadow = b.receiveShadow = true; sc.add(b); balls.push(b); }
  W.balls = balls;
  // 削下来的铅笔屑（一圈带黄漆边的木头卷）
  for (let i = 0; i < 4; i++) { const sh = new THREE.Mesh(new THREE.ConeGeometry(.9, .5, 6, 1, true), new THREE.MeshStandardMaterial({ color: C('#e9c79a'), roughness: .8, side: THREE.DoubleSide })); sh.position.set(shX(SH.col0 + 7) + 2 + i * 1.6, .25, shZ(SH.row) + 4 + (i % 2) * 2); sh.rotation.set(1.3, i * 2, .4); sh.castShadow = true; sc.add(sh); }
  W.pencil = pencilStub(); sc.add(W.pencil); W.hold = new THREE.Group(); sc.add(W.hold);
  // 光：左上一盏台灯（暖），屋里冷的环境光
  sc.add(new THREE.HemisphereLight(C('#8a8478'), C('#2a1c12'), .45));
  const lamp = new THREE.SpotLight(C('#ffd6a0'), 5.5, 0, .62, .75, 0); lamp.position.set(-25, 85, -62); lamp.target.position.set(0, 0, 10); lamp.castShadow = true; lamp.shadow.mapSize.set(4096, 4096); lamp.shadow.bias = -.0002; lamp.shadow.normalBias = .02; lamp.shadow.camera.near = 20; lamp.shadow.camera.far = 300; sc.add(lamp, lamp.target); W.lamp = lamp;
  const fill = new THREE.DirectionalLight(C('#c8c4d8'), .35); fill.position.set(60, 40, 80); sc.add(fill);
}
// 每帧：底稿 + 她已经写到的笔画（每个像素到了自己的时刻擦开，同窗上的字一个算法，不淌水珠）
function letterInk(M, lt) {
  const W = LT, g = W.live.getContext('2d'), sc = W.live.width / 1024; g.drawImage(W.base, 0, 0);
  for (const S of titleStrokes(M, WR)) { if (lt <= S.t0) continue; const m = S.map ??= strokeMap(S, sc), eps = .05; let src = m.cv;
    if (lt < m.tmax + eps) { const d = m.img.data, tm = m.tm, cov = m.cov; for (let i = 0, n = tm.length; i < n; i++) { const a = (lt - tm[i]) / eps; d[i * 4 + 3] = a <= 0 ? 0 : a >= 1 ? cov[i * 4 + 3] : cov[i * 4 + 3] * a; } m.out.getContext('2d').putImageData(m.img, 0, 0); src = m.out; }
    g.save(); g.globalAlpha = .78; g.drawImage(src, m.x0, m.y0); g.restore(); }
  W.tex.needsUpdate = true;
}
function letterPen(M, lt) { for (const S of titleStrokes(M, WR)) { const k = (lt - S.t0) / S.dur; if (k > 0 && k < 1) { const ink = titleInk(S, k), [q, len] = ink[ink.length - 1]; let L = 0;
  for (let i = 1; i < q.length; i++) { const s = Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); if (L + s >= len) return q[i]; L += s; } return q[q.length - 1]; } } return null; }
// 亮字：一行行从上往下亮起来（front 是亮到第几行，带 1.5 行的软边）
function letterGlow(front) {
  const W = LT, g = W.glow.getContext('2d'), tg = W.tmp.getContext('2d'), ch = W.glow.height; g.fillStyle = '#000'; g.fillRect(0, 0, W.glow.width, ch);
  if (front > -1) { tg.clearRect(0, 0, W.tmp.width, ch); tg.globalCompositeOperation = 'source-over'; tg.drawImage(W.glowB, 0, 0); tg.globalCompositeOperation = 'destination-in';
    const y = (i) => (shZ(i) + SH.h / 2) * SH.ppc, gr = tg.createLinearGradient(0, y(front - 1.5), 0, y(front)); gr.addColorStop(0, '#fff'); gr.addColorStop(1, 'rgba(255,255,255,0)'); tg.fillStyle = gr; tg.fillRect(0, 0, W.tmp.width, ch); tg.globalCompositeOperation = 'source-over';
    g.drawImage(W.tmp, 0, 0); }
  W.gtex.needsUpdate = true;
}

// ---------- 纸长卷（world）：燕子南飞的路，摊在深蓝毡布上；唱到海、山、风、月，那样东西从纸面上立起来（立体书的折页） ----------
let SCR;
const SCL = { L: 170, w: 34 };   // 长卷 170 × 34 厘米，沿 x
function buildScroll(M) {
  const W = makeWorld({ fov: 30, bloom: .3, exposure: 1, near: 1 }), sc = W.sc; SCR = W; W.bokeh.materialBokeh.uniforms.uJit.value = 1; sc.background = C('#0d0b14');
  const r = KIT.rng(801), X = SCL.L / 2, Z = SCL.w / 2;
  // 卷面：奶白宣纸，淡淡的水彩晕（左边蓝、中间青灰、右边夜蓝），一条虚线是燕子飞的路，几处小墨点
  const cv = cmCanvas(SCL.L, SCL.w, 24, (g) => { g.fillStyle = '#f1e7d2'; g.fillRect(-X, -Z, SCL.L, SCL.w);
    for (const [x0, x1, col] of [[-X, -40, 'rgba(90,140,200,.16)'], [-40, 0, 'rgba(110,140,120,.14)'], [0, 35, 'rgba(200,200,220,.1)'], [35, X, 'rgba(50,60,120,.2)']]) for (let i = 0; i < 26; i++) { g.fillStyle = col; blobs(g, [[x0 + r() * (x1 - x0), (r() - .5) * SCL.w * .8, 3 + r() * 8, 2 + r() * 5, r() * 3]]); }
    g.strokeStyle = 'rgba(70,55,45,.55)'; g.lineWidth = .18; g.setLineDash([.9, .7]); g.beginPath(); for (let x = -X + 6; x <= X - 6; x += 1) g.lineTo(x, -5 + 3 * Math.sin(x * .07) + 1.2 * Math.sin(x * .19)); g.stroke(); g.setLineDash([]);
    for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${r() < .5 ? '255,255,250' : '150,130,100'},${.05 + r() * .06})`; g.fillRect(-X + r() * SCL.L, -Z + r() * SCL.w, .1 + r() * .2, .05); } });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16;
  const sg = new THREE.PlaneGeometry(SCL.L, SCL.w, 160, 20), sp = sg.attributes.position; for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), y = sp.getY(i); sp.setZ(i, .15 * Math.sin(x * .13) * Math.cos(y * .2)); } sg.computeVertexNormals();
  const scroll = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ map: tex, roughness: .9, bumpMap: KIT.paperBump, bumpScale: .4 })); scroll.rotation.x = -Math.PI / 2; scroll.receiveShadow = true; sc.add(scroll);
  for (const sd of [-1, 1]) { const roll = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, SCL.w + 1, 40), paper('#e8dcc2', { rep: 2 })); roll.rotation.x = Math.PI / 2; roll.position.set(sd * (X + 1.4), 1.6, 0); roll.castShadow = true; sc.add(roll);
    for (const e of [-1, 1]) { const knob = new THREE.Mesh(new THREE.CylinderGeometry(.75, .75, 3, 24), wood({ tint: '#7a4a30' })); knob.rotation.x = Math.PI / 2; knob.position.set(sd * (X + 1.4), 1.6, e * (Z + 2)); sc.add(knob); } }
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(900, 600), felt('#1e2440', { rep: 30 })); cloth.rotation.x = -Math.PI / 2; cloth.position.y = -.2; cloth.receiveShadow = true; sc.add(cloth);
  // 立起来的折页：每个是一组卡片，底边是折痕（group 原点），rotation.x = -π/2 平躺，0 立直
  const card = (w, h, glow, draw, x, z, ei = 0) => { const G = new THREE.Group(), m = cardMesh(new THREE.PlaneGeometry(w, h), cardMat(cmCanvas(w, h, 40, draw), glow, { ei, rep: .4 })); m.position.y = h / 2; G.add(m); G.position.set(x, .03, z); G.rotation.x = -Math.PI / 2; sc.add(G); return G; };
  const wave = (col, foam, h, ph) => (g) => { g.fillStyle = col; g.beginPath(); g.moveTo(-17, -h / 2); for (let x = -17; x <= 17; x += .25) g.lineTo(x, h / 2 - 2.2 + 1.6 * Math.sin(x * .55 + ph) + .7 * Math.sin(x * 1.3 + ph * 2)); g.lineTo(17, -h / 2); g.fill();
    g.strokeStyle = foam; g.lineWidth = .35; g.lineCap = 'round'; for (let x = -15; x < 16; x += 5.5) { const y = h / 2 - 2.2 + 1.6 * Math.sin(x * .55 + ph) + .7 * Math.sin(x * 1.3 + ph * 2); g.beginPath(); g.arc(x + .9, y - .9, .9, Math.PI, Math.PI * 2.6); g.stroke(); } };
  const mtn = (col, h, seed, snow) => (g) => { const rr = KIT.rng(seed), pk = []; g.fillStyle = col; g.beginPath(); g.moveTo(-17, -h / 2); for (let x = -17; x <= 17; x += 3.4 + rr() * 2) { const y = -h / 2 + h * (.45 + .5 * rr()); g.lineTo(x, y); pk.push([x, y]); } g.lineTo(17, -h / 2); g.fill();
    if (snow) { g.fillStyle = '#f4f1ea'; for (const [x, y] of pk) if (y > 0) { g.beginPath(); g.moveTo(x - 1.3, y - 1.6); g.lineTo(x, y); g.lineTo(x + 1.3, y - 1.6); g.lineTo(x + .4, y - 1.2); g.lineTo(x - .3, y - 1.7); g.fill(); } } };
  const swirl = (g) => { g.strokeStyle = '#f6f1e6'; g.lineCap = 'round'; g.lineWidth = .7; for (const [cx, cy, R, dir] of [[-6, 1, 3.2, 1], [2.5, -1, 2.4, -1], [8, 2.5, 1.8, 1]]) { g.beginPath(); for (let a = 0; a < 9.5; a += .1) { const rr = R * (1 - a / 11); g.lineTo(cx + dir * Math.cos(a) * rr, cy + Math.sin(a) * rr); } g.stroke(); }
    g.beginPath(); g.moveTo(-14, -4); g.bezierCurveTo(-8, -5, -2, -3, 4, -4.2); g.bezierCurveTo(9, -5, 12, -3, 14, -3.6); g.stroke(); };
  const ex = (c) => scrollCX(M, M.word(23, c)) + 9;   // 每一页放在唱到它那一刻镜头正对的地方
  W.pops = {
    海: [wave('#1d4c88', '#cfe4f6', 9, 0), wave('#2c6aac', '#e4f0fa', 8, 1.7), wave('#5895cc', '#f6fbff', 7, 3.1)].map((d, i) => card(34, 9 - i, '#9cc8ff', d, ex('海'), 4 - i * 4)),
    山: [mtn('#8fa49c', 17, 3, true), mtn('#6e8a74', 14, 7, false), mtn('#4e6a58', 11, 11, false)].map((d, i) => card(34, 17 - 3 * i, '#b8d8c0', d, ex('山'), 4 - i * 4)),
    风: [0, 1].map((i) => card(30, 12, '#ffffff', swirl, ex('风') + i * 3, 2 - i * 5)),
  };
  // 月：一根细铁丝从纸面立起来，顶上一弯奶白纸月（会微微发光）；弯月用 destination-out 挖（反向圆弧挖洞时小圆伸出大圆的那截会被填上，像封了口，用户 11/28）
  const mg = new THREE.Group(); mg.position.set(ex('月') + 2, .03, -4); sc.add(mg); const wire = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, 1, 6).translate(0, .5, 0), new THREE.MeshStandardMaterial({ color: C('#888078'), metalness: .6, roughness: .4 })); mg.add(wire);
  const moonC = cardMesh(new THREE.PlaneGeometry(10, 10), cardMat(cmCanvas(10, 10, 40, (g) => { g.fillStyle = '#f7e9bf'; g.beginPath(); g.arc(0, 0, 4.6, 0, PI2); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(1.9, .9, 3.9, 0, PI2); g.fill(); }), '#ffe2a0', { ei: .5, rep: .3 })); mg.add(moonC);
  W.moon = { g: mg, wire, card: moonC };
  // 纸燕子：一根细铁丝挑着，在镜头前面领路，两片翅膀扇
  const sw = new THREE.Group(), bm = cardMat(cmCanvas(7, 4, 60, (g) => { g.fillStyle = '#26315e'; silBird(g, 0, -1.2, .9, 1, false); }), '#000000');
  sw.add(cardMesh(new THREE.PlaneGeometry(7, 4), bm)); W.wings = [-1, 1].map((s) => { const wg = new THREE.Group(), wm = cardMesh(new THREE.PlaneGeometry(4, 1.4).translate(2, 0, 0), cardMat(cmCanvas(4, 1.4, 60, (g) => { g.fillStyle = '#26315e'; g.beginPath(); g.moveTo(-2, .5); g.quadraticCurveTo(0, .9, 2, -.6); g.lineTo(-2, -.4); g.fill(); }), '#000000')); wm.rotation.x = Math.PI / 2; wg.add(wm); wg.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2; wg.position.set(-.25, .55, 0); sw.add(wg); return wg; });   // 两片翅膀从肩上往身子两边伸（用户 11/27：原来沿身子前后长）
  const sw2 = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, 200, 4).translate(-.25, 100.8, 0), new THREE.MeshStandardMaterial({ color: C('#d8cdb8'), roughness: .6 })), knot = new THREE.Mesh(new THREE.SphereGeometry(.09, 8, 6), sw2.material); knot.position.set(-.25, .8, 0); sw.add(sw2, knot); sc.add(sw); W.swallow = sw;   // 一根细线从背上吊到画外（同夏夜纸月的吊线），不从纸面底下穿上来
  // 光：右上一盏暖光（像窗外进来的夕阳），左边冷补光
  const key = new THREE.SpotLight(C('#ffd2a0'), 6, 0, .55, .7, 0); key.position.set(60, 90, 50); key.target.position.set(0, 0, 0); key.castShadow = true; key.shadow.mapSize.set(4096, 4096); key.shadow.bias = -.0002; key.shadow.camera.near = 20; key.shadow.camera.far = 400; sc.add(key, key.target); W.key = key;
  sc.add(new THREE.HemisphereLight(C('#6a74a8'), C('#1a1420'), .55)); const fill = new THREE.DirectionalLight(C('#9fb0e8'), .5); fill.position.set(-80, 40, 60); sc.add(fill);
}
// 折页立起来：到点从平躺转到直立，带一点纸的回弹
function scrollCX(M, t) { const t0 = M.song.downbeats[52], u = Math.max(0, Math.min(1, (t - t0) / (M.song.downbeats[53] - t0))); return -60 + 112 * (.6 * u + .4 * (u < .5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u))); }
const popUp = (t, t0, d = .55) => { const k = Math.max(0, Math.min(1, (t - t0) / d)); return k <= 0 ? 0 : 1 - Math.exp(-5 * k) * Math.cos(k * 7.5) * (1 - k) - (1 - k) ** 3 * 0; };
