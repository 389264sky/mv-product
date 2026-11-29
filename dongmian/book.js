// book.js —— 第四段道具：两个人手做的小绘本（彩铅画在奶白纸上、一页页能翻）、从书里飞出来的书页。单位厘米。
// 书的本地坐标：书脊沿 z 轴在 x=0，右页在 +x，纸面朝 +y；读的人坐在 +z 那边看，页顶在 -z。
const BK = { w: 2.4, h: 3.0, th: .035, N: 4, cw: 1024, ch: 1280, cols: 4, rows: 3 };
// ---------- 彩铅画（setup 时画一次，种子固定） ----------
function pencilKit(g, r) {
  const ell = (x, y, rx, ry, a = 0) => { const p = new Path2D(); p.ellipse(x, y, rx, ry, a, 0, Math.PI * 2); return { p, b: [x - Math.max(rx, ry), y - Math.max(rx, ry), x + Math.max(rx, ry), y + Math.max(rx, ry)] }; };
  const poly = (pts, close = true) => { const p = new Path2D(); p.moveTo(...pts[0]); for (const q of pts.slice(1)) q.length === 6 ? p.bezierCurveTo(...q) : q.length === 4 ? p.quadraticCurveTo(...q) : p.lineTo(...q); if (close) p.closePath();
    const xs = pts.flatMap(q => q.filter((_, i) => i % 2 === 0)), ys = pts.flatMap(q => q.filter((_, i) => i % 2 === 1)); return { p, b: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] }; };
  // 上色：先薄薄铺一层，再在形状里排一层斜向短线（彩铅的笔触），最后描一道软边
  const fill = (s, col, o = {}) => {
    const [x0, y0, x1, y1] = s.b, area = (x1 - x0) * (y1 - y0), n = Math.min(6000, (o.n ?? 1) * area / 260), a0 = o.ang ?? -.62;
    g.save(); g.clip(s.p); g.globalAlpha = o.wash ?? .5; g.fillStyle = col; g.fillRect(x0 - 2, y0 - 2, x1 - x0 + 4, y1 - y0 + 4);
    g.strokeStyle = col; g.lineCap = 'round';
    for (let i = 0; i < n; i++) { const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), L = 9 + r() * 20, a = a0 + (r() - .5) * .3;
      g.globalAlpha = (o.a ?? .5) * (.45 + r() * .55); g.lineWidth = 1.4 + r() * 2.2; g.beginPath(); g.moveTo(x - Math.cos(a) * L, y - Math.sin(a) * L); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); }
    g.restore();
    if (o.line) line(s.p, o.line, o.lw ?? 3.2, o.la ?? .7);
  };
  const line = (p, col, lw = 3.2, a = .7) => { g.save(); g.lineJoin = g.lineCap = 'round'; g.strokeStyle = col; for (let k = 0; k < 2; k++) { g.globalAlpha = a * (k ? .45 : .8); g.lineWidth = lw * (k ? .6 : 1); g.translate(k ? 1.4 : 0, k ? -1 : 0); g.stroke(p); } g.restore(); };
  const dot = (x, y, rr, col, a = .9) => { g.save(); g.globalAlpha = a; g.fillStyle = col; g.beginPath(); g.arc(x, y, rr, 0, Math.PI * 2); g.fill(); g.restore(); };
  const glow = (x, y, rr, col, a = .6) => { g.save(); const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, col); gr.addColorStop(1, 'rgba(255,240,180,0)'); g.globalAlpha = a; g.fillStyle = gr; g.fillRect(x - rr, y - rr, rr * 2, rr * 2); g.restore(); };
  const text = (s, x, y, px, col = '#6b4a32', a = .85) => { g.save(); g.font = `${px}px "ZCOOLKuaiLe"`; g.fillStyle = col; g.globalAlpha = a; g.textBaseline = 'middle'; g.fillText(s, x, y); g.restore(); };
  // 睡鼠：姜黄身子、奶白肚皮、大圆耳、红白条围巾、卷尾巴；(x, y) 是坐着的底，s = 缩放
  const mouse = (x, y, s, o = {}) => {
    const T = new Path2D(); T.moveTo(x + 50 * s, y - 30 * s); T.bezierCurveTo(x + 140 * s, y - 20 * s, x + 150 * s, y - 140 * s, x + 95 * s, y - 150 * s); line(T, '#c97a30', 20 * s, .8);
    fill(ell(x, y - 70 * s, 62 * s, 74 * s), '#d98a3a', { line: '#8a4f22' }); fill(ell(x, y - 58 * s, 36 * s, 48 * s), '#f6e7cc', { a: .3, wash: .7 });
    for (const sd of [-1, 1]) { fill(ell(x + sd * 52 * s, y - 232 * s, 32 * s, 32 * s), '#d98a3a', { line: '#8a4f22' }); fill(ell(x + sd * 52 * s, y - 230 * s, 19 * s, 19 * s), '#eea0a0', { a: .4, wash: .6 }); }
    fill(ell(x, y - 175 * s, 64 * s, 58 * s), '#d98a3a', { line: '#8a4f22' }); fill(ell(x, y - 156 * s, 34 * s, 24 * s), '#f6e7cc', { a: .3, wash: .75 });
    const sc = poly([[x - 50 * s, y - 128 * s], [x + 50 * s, y - 128 * s], [x + 46 * s, y - 108 * s], [x - 46 * s, y - 108 * s]]); fill(sc, '#efe2cf', { a: .3, wash: .8 });
    g.save(); g.clip(sc.p); for (let i = -4; i < 5; i++) { g.fillStyle = '#b8452f'; g.globalAlpha = .75; g.fillRect(x + i * 22 * s, y - 130 * s, 11 * s, 24 * s); } g.restore();
    fill(poly([[x + 18 * s, y - 112 * s], [x + 34 * s, y - 112 * s], [x + 30 * s, y - 70 * s], [x + 20 * s, y - 72 * s]]), '#b8452f', { a: .5 });
    const ey = y - 182 * s, look = o.look ?? 0; for (const sd of [-1, 1]) { dot(x + sd * 22 * s + look * 4 * s, ey, 8 * s, '#1d1410'); dot(x + sd * 22 * s + look * 4 * s - 2.5 * s, ey - 3 * s, 2.6 * s, '#fff'); dot(x + sd * 36 * s, ey + 20 * s, 10 * s, '#f0a0a0', .35); }
    dot(x, y - 164 * s, 6 * s, '#e58c8c');
    const mo = new Path2D(); mo.moveTo(x - 9 * s, y - 152 * s); mo.quadraticCurveTo(x, y - 145 * s, x + 9 * s, y - 152 * s); line(mo, '#6b3a22', 2.6 * s, .8);
    for (const sd of [-1, 1]) { const a = o.arm && sd === 1 ? o.arm : 0, A = new Path2D(); A.moveTo(x + sd * 50 * s, y - 95 * s); A.lineTo(x + sd * (62 + 30 * Math.cos(a)) * s, y - (70 + 60 * Math.sin(a)) * s); line(A, '#d98a3a', 15 * s, .85); }
  };
  // 家燕：藏青背、奶白肚、砖红喉、剪刀尾；f = 1 朝右，fly 张翅
  const bird = (x, y, s, f = 1, fly = 0) => {
    g.save(); g.translate(x, y); g.scale(f * s, s);
    const tl = new Path2D(); tl.moveTo(-40, 6); tl.lineTo(-118, -10); tl.moveTo(-40, 10); tl.lineTo(-112, 26); line(tl, '#24346a', 9, .85);
    fill(poly([[-50, 6], [-20, -34, 40, -34, 58, -6], [44, 26, -10, 30, -50, 6]]), '#24346a', { line: '#151d3a', ang: -.3 });
    fill(poly([[-30, 12], [0, 26, 30, 22, 46, 6], [20, 12, -10, 12, -30, 12]]), '#f3ead8', { a: .25, wash: .8 });
    fill(ell(46, -2, 12, 11), '#b8452f', { a: .5 });
    dot(48, -14, 4.5, '#0d0a08'); dot(47, -15.5, 1.5, '#fff');
    fill(poly([[60, -8], [76, -4], [60, 0]]), '#1d1410', { a: .9 });
    const wy = fly ? -70 : -6; fill(poly([[-6, -14], [10, wy - 10, -40, wy - 20, -70, wy], [-40, -6, -20, -2, -6, -14]]), '#2c3f7c', { line: '#151d3a', ang: -.2 });
    g.restore();
  };
  const fly = (x, y, s, rot = 0) => {   // 纸蝴蝶：粉翅、黄点
    g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
    for (const sd of [-1, 1]) { fill(ell(sd * 34, -20, 34, 26, sd * -.5), '#f2a9b8', { line: '#b86a7a' }); fill(ell(sd * 26, 18, 22, 18, sd * .4), '#f6c2a0', { line: '#b86a7a' }); dot(sd * 38, -24, 7, '#f5d36b'); }
    line((() => { const p = new Path2D(); p.moveTo(0, -30); p.lineTo(0, 30); p.moveTo(0, -30); p.quadraticCurveTo(-8, -55, -18, -60); p.moveTo(0, -30); p.quadraticCurveTo(8, -55, 18, -60); return p; })(), '#3a2a20', 4, .85);
    g.restore();
  };
  const daisy = (x, y, s, stem = 120) => {
    const st = new Path2D(); st.moveTo(x, y); st.quadraticCurveTo(x - 10 * s, y + stem * .5 * s, x + 4 * s, y + stem * s); line(st, '#5e8f3e', 6 * s, .8);
    for (let k = 0; k < 11; k++) { const a = k / 11 * Math.PI * 2; fill(ell(x + Math.cos(a) * 22 * s, y + Math.sin(a) * 22 * s, 17 * s, 7 * s, a), '#fbf6ec', { a: .2, wash: .9, line: '#c9bca5', lw: 2 }); }
    fill(ell(x, y, 11 * s, 11 * s), '#f2c23c', { line: '#c9902a', lw: 2 });
  };
  const star = (x, y, rr, col = '#f5d36b') => { const p = []; for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? rr * .45 : rr; p.push([x + Math.cos(a) * q, y + Math.sin(a) * q]); } fill(poly(p), col, { a: .4, wash: .85, line: '#c9a040', lw: 2 }); };
  const crescent = (x, y, rr, rot = 0) => { g.save(); g.translate(x, y); g.rotate(rot); const p = new Path2D(); p.arc(0, 0, rr, -Math.PI * .62, Math.PI * .62, true); p.arc(rr * .42, -rr * .02, rr * .78, Math.PI * .58, -Math.PI * .58, false); p.closePath(); fill({ p, b: [-rr, -rr, rr, rr] }, '#fbe9a8', { a: .4, wash: .85, line: '#c9a040' }); g.restore(); };
  return { ell, poly, fill, line, dot, glow, text, mouse, bird, fly, daisy, star, crescent };
}
function paperBase(g, w, h, r, col = '#f4ead5') {   // 奶白手工纸：纤维、边上一圈旧黄
  g.fillStyle = col; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { g.globalAlpha = .05 + r() * .06; g.strokeStyle = r() < .5 ? '#c9b48e' : '#fffaf0'; g.lineWidth = 1 + r() * 1.5; const x = r() * w, y = r() * h, a = r() * 6.3, L = 4 + r() * 14; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); }
  g.globalAlpha = 1; const gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * .35, w / 2, h / 2, Math.max(w, h) * .75); gr.addColorStop(0, 'rgba(200,170,120,0)'); gr.addColorStop(1, 'rgba(190,150,95,.28)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
}
// 三个跨页（春、夏、秋）各画成一整张，再切成左右两页；封面、空白末页、飞页用的四张回忆单独画
function bookAtlas(M) {
  const { cw, ch, cols, rows } = BK, A = document.createElement('canvas'); A.width = cw * cols; A.height = ch * rows;
  const ga = A.getContext('2d'), cell = (i, draw, seed) => { const c = document.createElement('canvas'); c.width = cw; c.height = ch; const g = c.getContext('2d'), r = M.rng(seed); paperBase(g, cw, ch, r); draw(g, r, pencilKit(g, r)); ga.drawImage(c, (i % cols) * cw, Math.floor(i / cols) * ch); };
  const spread = (iL, iR, draw, seed) => { const c = document.createElement('canvas'); c.width = cw * 2; c.height = ch; const g = c.getContext('2d'), r = M.rng(seed); paperBase(g, cw * 2, ch, r); draw(g, r, pencilKit(g, r));
    const gut = g.createLinearGradient(cw - 60, 0, cw + 60, 0); gut.addColorStop(0, 'rgba(120,90,50,0)'); gut.addColorStop(.5, 'rgba(120,90,50,.22)'); gut.addColorStop(1, 'rgba(120,90,50,0)'); g.fillStyle = gut; g.fillRect(cw - 60, 0, 120, ch);
    for (const [i, x] of [[iL, 0], [iR, cw]]) ga.drawImage(c, x, 0, cw, ch, (i % cols) * cw, Math.floor(i / cols) * ch, cw, ch); };
  // 0 封面：牛皮纸板、一圈缝线、贴一张奶白标签写书名，下面画他们俩
  cell(0, (g, r, K) => { paperBase(g, cw, ch, r, '#b88a58'); for (let i = 0; i < 1800; i++) { g.globalAlpha = .08; g.fillStyle = r() < .5 ? '#7a5532' : '#d9b07c'; g.fillRect(r() * cw, r() * ch, 2 + r() * 5, 1 + r() * 2); }
    g.globalAlpha = .8; g.setLineDash([22, 16]); g.strokeStyle = '#efe2c8'; g.lineWidth = 5; g.strokeRect(56, 56, cw - 112, ch - 112); g.setLineDash([]); g.globalAlpha = 1;
    g.save(); g.translate(cw / 2, 330); g.rotate(-.03); g.fillStyle = '#f4ead5'; g.shadowColor = 'rgba(60,40,20,.35)'; g.shadowBlur = 14; g.fillRect(-330, -120, 660, 240); g.restore();
    K.text('我们的四季', cw / 2 - 290, 330, 118, '#5a3a24', .9);
    K.mouse(cw / 2 - 150, 1080, 1.35); K.bird(cw / 2 + 190, 900, 1.6, -1); K.daisy(cw / 2 + 40, 1020, 1.2, 90); K.star(cw / 2 + 300, 560, 30); K.star(cw / 2 - 320, 600, 22); }, 101);
  // 1+2 春：花田、太阳、她指着高处的纸蝴蝶，燕子飞过来
  spread(1, 2, (g, r, K) => { const W = cw * 2;
    K.fill(K.poly([[0, 0], [W, 0], [W, 760], [0, 760]]), '#a9d4e2', { a: .35, wash: .55, ang: -.55 });
    K.fill(K.ell(220, 210, 120, 120), '#f7cf5a', { line: '#d9a03a' }); for (let k = 0; k < 12; k++) { const a = k / 12 * 6.28, p = new Path2D(); p.moveTo(220 + Math.cos(a) * 150, 210 + Math.sin(a) * 150); p.lineTo(220 + Math.cos(a) * 200, 210 + Math.sin(a) * 200); K.line(p, '#e9b440', 7, .7); }
    K.fill(K.poly([[0, 760], [500, 640, 1100, 700, W, 620], [W, ch], [0, ch]]), '#9cc57a', { line: '#5e8f3e', n: 1.2 });
    for (let i = 0; i < 70; i++) { const x = r() * W, y = 720 + r() * 520; K.dot(x, y, 9 + r() * 10, ['#f2a9b8', '#f6d36b', '#ffffff', '#c7a3e0'][i % 4], .85); }
    for (const [x, y, s] of [[640, 640, 1.3], [1260, 560, 1.6], [1700, 760, 1.1], [420, 820, 1], [1900, 880, 1.2]]) K.daisy(x, y, s, 260);
    K.mouse(700, 1150, 1.5, { arm: 1.05, look: 1 }); K.fly(1330, 360, 1.5, .2); K.bird(1650, 300, 1.3, -1, 1);
    K.text('春天', 120, 1040, 110); K.text('一起看蝴蝶', 120, 1160, 72); }, 102);
  // 3+4 夏夜：深蓝天、吊在线上的弯月、屋脊上坐着的两个、萤火
  spread(3, 4, (g, r, K) => { const W = cw * 2;
    K.fill(K.poly([[0, 0], [W, 0], [W, ch], [0, ch]]), '#1c2550', { a: .85, wash: .75, n: 1.6, ang: -.5 });
    for (let i = 0; i < 70; i++) K.dot(r() * W, r() * 800, 2 + r() * 4, '#fff6d8', .8);
    const str = new Path2D(); str.moveTo(1420, 0); str.lineTo(1420, 250); K.line(str, '#d9d2c0', 3, .8); K.crescent(1420, 420, 190, -.35);
    K.star(560, 220, 46); K.star(880, 140, 30); K.star(1820, 300, 36);
    K.fill(K.poly([[0, ch], [0, 1010], [420, 860], [900, 1010], [1300, 1010], [1640, 900], [W, 1040], [W, ch]]), '#7a3b2c', { line: '#3d1d14', a: .7, n: 1.4 });
    K.fill(K.poly([[1180, 1010], [1180, 940], [1230, 940], [1230, 1010]]), '#5a2a1f', { a: .7 });
    K.mouse(380, 870, .9, { look: 1 }); K.bird(500, 840, .85, -1);
    for (let i = 0; i < 26; i++) { const x = 200 + r() * 1700, y = 450 + r() * 520; K.glow(x, y, 34, 'rgba(255,236,140,.9)', .8); K.dot(x, y, 6, '#fff3a0'); }
    K.text('夏天', 1640, 1130, 100, '#f4ead5', .85); K.text('月亮在笑', 1600, 1225, 64, '#f4ead5', .8); }, 103);
  // 5+6 秋：一棵红黄的大树、落叶飘过中缝，燕子往右边远处飞走，她在树下挥手
  spread(5, 6, (g, r, K) => { const W = cw * 2;
    K.fill(K.poly([[0, 0], [W, 0], [W, ch], [0, ch]]), '#f3d6a8', { a: .3, wash: .4, ang: -.3 });
    K.fill(K.poly([[0, 1050], [700, 980, 1300, 1060, W, 1000], [W, ch], [0, ch]]), '#c99a5a', { line: '#8a6233', a: .5 });
    K.fill(K.poly([[480, 1060], [500, 820], [450, 640], [520, 640], [560, 820], [580, 1060]]), '#7a4a2a', { line: '#4a2a14' });
    for (const [x, y, rr, c] of [[380, 520, 210, '#c8562a'], [640, 450, 230, '#e2a23c'], [520, 300, 220, '#d9742e'], [760, 620, 160, '#c8562a'], [300, 700, 150, '#e2a23c']]) K.fill(K.ell(x, y, rr, rr * .85), c, { line: '#8a3a1a', n: 1.1 });
    for (let i = 0; i < 46; i++) { const x = 250 + r() * 1500, y = 500 + r() * 600; K.fill(K.ell(x, y, 16, 9, r() * 3), ['#c8562a', '#e2a23c', '#d9742e'][i % 3], { a: .6, wash: .8, line: '#8a3a1a', lw: 2 }); }
    K.mouse(820, 1110, .95, { arm: 1.3, look: 1 });
    K.bird(1500, 520, 1.1, 1, 1); for (const [x, y] of [[1760, 330], [1840, 280], [1900, 360], [1960, 300]]) { const v = new Path2D(); v.moveTo(x - 26, y - 12); v.quadraticCurveTo(x - 10, y - 4, x, y + 4); v.quadraticCurveTo(x + 10, y - 4, x + 26, y - 12); K.line(v, '#24346a', 6, .85); }
    K.text('秋天', 1240, 1140, 100); K.text('你要飞去南方', 1240, 1235, 64); }, 104);
  // 7 空白的最后一页：什么也没画
  cell(7, () => {}, 105);
  // 8 冬：雪夜小屋、亮着的小窗（飞页用）
  cell(8, (g, r, K) => { K.fill(K.poly([[0, 0], [cw, 0], [cw, ch], [0, ch]]), '#2a3560', { a: .8, wash: .7, n: 1.4 }); K.fill(K.poly([[0, 1000], [500, 930, cw, 1020], [cw, ch], [0, ch]]), '#eef2fa', { a: .2, wash: .9, line: '#9aa8c8' });
    K.fill(K.poly([[300, 1000], [300, 700], [720, 700], [720, 1000]]), '#c9a27a', { line: '#6b4a32' }); K.fill(K.poly([[260, 710], [510, 470], [760, 710]]), '#7a3b2c', { line: '#3d1d14' }); K.fill(K.poly([[260, 712], [510, 470], [760, 712], [740, 690], [510, 500], [280, 690]]), '#f4f6fb', { a: .2, wash: .9 });
    K.glow(510, 830, 160, 'rgba(255,190,90,.9)', .7); K.fill(K.poly([[450, 780], [570, 780], [570, 880], [450, 880]]), '#ffc060', { line: '#6b4a32', a: .3, wash: .9 });
    for (let i = 0; i < 120; i++) K.dot(r() * cw, r() * ch, 3 + r() * 6, '#ffffff', .85); K.text('冬天', 80, 140, 100, '#f4ead5'); }, 106);
  // 9 开花的树枝上并排坐着
  cell(9, (g, r, K) => { K.fill(K.poly([[0, 0], [cw, 0], [cw, ch], [0, ch]]), '#fbe3c8', { a: .3, wash: .45 }); const br = new Path2D(); br.moveTo(0, 900); br.bezierCurveTo(300, 860, 700, 820, cw, 700); K.line(br, '#6b4a32', 34, .85);
    for (let i = 0; i < 40; i++) K.fill(K.ell(r() * cw, 500 + r() * 500, 26 + r() * 20, 22 + r() * 14), ['#f7c8d2', '#f2a9b8', '#fff2f4'][i % 3], { a: .4, wash: .8, line: '#c98a9a', lw: 2 });
    K.mouse(380, 860, 1.05, { look: 1 }); K.bird(620, 820, 1.05, -1); K.text('靠着你', 80, 160, 90); }, 107);
  // 10 燕子飞过海
  cell(10, (g, r, K) => { K.fill(K.poly([[0, 0], [cw, 0], [cw, 760], [0, 760]]), '#f6d9b0', { a: .3, wash: .5 }); K.fill(K.ell(720, 640, 130, 130), '#f29a5a', { line: '#c8562a' });
    K.fill(K.poly([[0, 760], [cw, 760], [cw, ch], [0, ch]]), '#4f7fb0', { line: '#2c4f7a', n: 1.3, ang: -.1 }); for (let i = 0; i < 9; i++) { const w = new Path2D(), y = 820 + i * 52; w.moveTo(0, y); for (let x = 0; x <= cw; x += 64) w.quadraticCurveTo(x + 32, y - 18, x + 64, y); K.line(w, '#e8f0f8', 4, .6); }
    K.bird(420, 480, 1.4, 1, 1); K.text('很远很远', 80, 150, 90); }, 108);
  // 11 火柴盒里的燕羽和红毛线
  cell(11, (g, r, K) => { K.fill(K.poly([[200, 600], [820, 600], [860, 980], [160, 980]]), '#e6c08a', { line: '#6b4a32' }); K.fill(K.poly([[230, 630], [790, 630], [820, 950], [200, 950]]), '#f4e2c0', { a: .3 });
    const f = new Path2D(); f.moveTo(300, 900); f.quadraticCurveTo(520, 640, 760, 680); K.line(f, '#1c2550', 8, .9); for (let k = 0; k < 18; k++) { const u = k / 18, x = 300 + 460 * u, y = 900 - 230 * u + 60 * u * u, b = new Path2D(); b.moveTo(x, y); b.lineTo(x + 30, y - 60); b.moveTo(x, y); b.lineTo(x + 50, y + 20); K.line(b, '#2c3f7c', 5, .7); }
    const yarn = new Path2D(); yarn.ellipse(510, 790, 320, 210, 0, 0, Math.PI * 2); K.line(yarn, '#b8452f', 9, .85); K.text('留着', 80, 150, 90); }, 109);
  const tex = new THREE.CanvasTexture(A); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8; return tex;
}
const cellUV = (c, a, b) => [((c % BK.cols) + a) / BK.cols, 1 - (Math.floor(c / BK.cols) + 1 - b) / BK.rows];
// ---------- 一页纸：正反两面共用顶点和法线，各自的 uv 指到图集里的格子 ----------
function leafMesh(cf, cb, mF, mB, nx = 28) {
  const n = (nx + 1) * 2, pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3), uvF = [], uvB = [], idx = [];
  for (let i = 0; i <= nx; i++) for (let j = 0; j < 2; j++) { const a = i / nx; uvF.push(...cellUV(cf, a, 1 - j)); uvB.push(...cellUV(cb, 1 - a, 1 - j)); }
  for (let i = 0; i < nx; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const gF = new THREE.BufferGeometry(), gB = new THREE.BufferGeometry(); gF.setAttribute('position', pos); gF.setIndex(idx); gF.setAttribute('uv', new THREE.Float32BufferAttribute(uvF, 2));
  gB.setAttribute('position', pos); gB.setIndex(idx); gB.setAttribute('uv', new THREE.Float32BufferAttribute(uvB, 2));
  const F = new THREE.Mesh(gF, mF), B = new THREE.Mesh(gB, mB); F.receiveShadow = B.receiveShadow = true; F.frustumCulled = B.frustumCulled = false;   // 书页不投影：一摞纸挨得太近，自己的影子会在纸面上排出一道道横纹
  const G = new THREE.Group(); G.add(F, B); G.userData = { gF, gB, nx };
  // θ：绕书脊转的角（0 平躺在右边，π 翻到左边）；bend：纸沿着宽度弯（正 = 外沿领先往上翘，负 = 外沿落在后面）；y0：书脊处离书底的高度
  G.userData.set = (th, bend = 0, y0 = 0, w = BK.w, h = BK.h) => {
    const p = pos.array, ds = w / nx; let x = 0, y = y0;
    for (let i = 0; i <= nx; i++) { if (i > 0) { const ph = th + bend * ((i - .5) / nx) ** 1.4; x += ds * Math.cos(ph); y += ds * Math.sin(ph); }
      p.set([x, y, -h / 2], i * 6); p.set([x, y, h / 2], i * 6 + 3); }
    pos.needsUpdate = true; gF.computeVertexNormals(); gB.setAttribute('normal', gF.getAttribute('normal'));
  };
  G.userData.set(0); return G;
}
function bookProp(atlas) {
  const G = new THREE.Group(), bump = KIT.paperBump.clone(); bump.repeat.set(3, 3); bump.needsUpdate = true;
  const pm = (side, glow) => new THREE.MeshStandardMaterial({ map: atlas, roughness: .92, side, emissiveMap: atlas, emissive: C(glow ? '#ffd9a0' : '#ffcf8a'), emissiveIntensity: 0, shadowSide: THREE.DoubleSide });
  const mF = pm(THREE.FrontSide), mB = pm(THREE.BackSide), gF = pm(THREE.FrontSide, 1), gB = pm(THREE.BackSide, 1);
  const kraft = new THREE.MeshStandardMaterial({ color: C('#a87c4e'), roughness: .9, bumpMap: bump, bumpScale: .4 });
  G.userData.leaves = [[0, 1], [2, 3], [4, 5], [6, 7]].map(([f, b], i) => { const L = leafMesh(f, b, i === 3 ? gF : mF, i === 3 ? gB : mB); G.add(L); return L; });
  const last = leafMesh(7, 0, gF, gB); G.add(last); last.userData.set(0, 0, 0);   // 封底的里面：最后一页右边那面，也是空白
  const board = new THREE.Mesh(new KIT.RoundedBoxGeometry(BK.w + .08, .08, BK.h + .08, 2, .02), kraft); board.position.set(BK.w / 2, -.045, 0); board.receiveShadow = true; G.add(board);
  G.userData.mats = { mF, mB, gF, gB };
  G.userData.light = new THREE.PointLight(C('#ffc27a'), 0, 0, 1); G.userData.light.position.set(BK.w * .25, 1.0, -.9); G.add(G.userData.light);   // 衰减按 1/d：离得近的脸、瓷杯内壁不会一下烧白
  // turns[i]：第 i 张纸翻到的角度；bends[i] 弯；右边一摞从上往下是 0..N-1，翻过去的在左边从下往上叠
  G.userData.set = (turns, bends = []) => { const N = BK.N, th = BK.th;
    G.userData.leaves.forEach((L, i) => { const k = M_clamp01(turns[i] / Math.PI); L.userData.set(turns[i], bends[i] || 0, (N - i) * th * (1 - k) + (i + 1) * th * k + .004); }); };
  G.userData.set([0, 0, 0, 0]); return G;
}
const M_clamp01 = (x) => x < 0 ? 0 : x > 1 ? 1 : x;
// 飞起来的书页：每张一幅回忆（图集里的格子），纸微微弯着；位置、朝向由镜头按 t 摆
function flyingPages(atlas, n) {
  const G = new THREE.Group(), bump = KIT.paperBump.clone(); bump.repeat.set(3, 3); bump.needsUpdate = true;
  const mF = new THREE.MeshStandardMaterial({ map: atlas, roughness: .9, emissiveMap: atlas, emissive: C('#ffcf8a'), emissiveIntensity: 0, shadowSide: THREE.DoubleSide });
  const mB = mF.clone(); mB.side = THREE.BackSide;   // 撕下来的一张纸正反两面都画着
  const cells = [2, 4, 6, 9, 1, 3, 10, 5, 8, 11, 0];
  for (let i = 0; i < n; i++) { const L = leafMesh(cells[i % cells.length], cells[(i + 5) % cells.length], mF, mB, 12); L.userData.set(0, (KIT.hash(i, 31) - .5) * 1.1);
    L.userData.gF.translate(-BK.w / 2, 0, 0); L.children.forEach(m => { m.castShadow = false; }); L.userData.set = null; G.add(L); }   // 弯好就不再变；几何体挪到中心
  G.userData.mats = { mF, mB }; return G;
}
// 床上小书桌：一块木板 + 四条短腿，腿陷进圆顶毯子里（书不再被毯子顶穿）；本地原点在桌面中心
function trayProp() {
  const G = new THREE.Group(), wm = wood({ tint: '#b58a5e', rx: .4, ry: .3 });
  const top = new THREE.Mesh(new KIT.RoundedBoxGeometry(5.4, .24, 3.4, 2, .08), wm); top.position.y = -.12; top.castShadow = top.receiveShadow = true; G.add(top);
  for (const [x, z] of [[-2.35, -1.35], [2.35, -1.35], [-2.35, 1.35], [2.35, 1.35]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.14, .12, 1.9, 12), wm); l.position.set(x, -1.15, z); l.castShadow = true; G.add(l); }
  return G;
}
// 她视角里的手：短粗毡指（stubPaw）连着一截毛前臂，伸向镜头下方
function povPaw() { const G = stubPaw({ arm: 3.4 }); G.userData.grip(.25); return G; }
