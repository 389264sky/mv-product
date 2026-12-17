// figure.js —— 工笔人物（Canvas 2D）：铁线描墨线（两头细）、分染、三白法、发丝、衣纹、披帛。
// 坐标：人物身高 1000 单位，脚底中点是原点，y 朝下；pose.s = 每单位多少像素（1080p 下）。头部另有自己的坐标（头心为原点，头高约 132）。
(() => {
const MZ = window.MZ = window.MZ || {}; MZ.S = MZ.S || {}; MZ.setup = MZ.setup || [];
const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const L2 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)];
const rot = (p, a, c = [0, 0]) => { const s = Math.sin(a), k = Math.cos(a), x = p[0] - c[0], y = p[1] - c[1]; return [c[0] + x * k - y * s, c[1] + x * s + y * k]; };
const add = (p, q, k = 1) => [p[0] + q[0] * k, p[1] + q[1] * k];

// ---------- 曲线 ----------
function crSegs(p, closed, k = 1 / 6) {   // Catmull-Rom 经过每个点 → 三次贝塞尔段
  const n = p.length, at = (i) => closed ? p[(i % n + n) % n] : p[Math.max(0, Math.min(n - 1, i))], m = closed ? n : n - 1, segs = [];
  for (let i = 0; i < m; i++) { const p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
    segs.push([p1, [p1[0] + (p2[0] - p0[0]) * k, p1[1] + (p2[1] - p0[1]) * k], [p2[0] - (p3[0] - p1[0]) * k, p2[1] - (p3[1] - p1[1]) * k], p2]); }
  return segs;
}
function crPath(p, closed = true, path = new Path2D()) {
  const s = crSegs(p, closed); path.moveTo(s[0][0][0], s[0][0][1]);
  for (const [, a, b, c] of s) path.bezierCurveTo(a[0], a[1], b[0], b[1], c[0], c[1]);
  if (closed) path.closePath(); return path;
}
function crSample(p, closed = false, per = 8) {
  const out = [];
  for (const [a, b, c, d] of crSegs(p, closed)) for (let i = 0; i < per; i++) { const t = i / per, u = 1 - t;
    out.push([u * u * u * a[0] + 3 * u * u * t * b[0] + 3 * u * t * t * c[0] + t * t * t * d[0], u * u * u * a[1] + 3 * u * u * t * b[1] + 3 * u * t * t * c[1] + t * t * t * d[1]]); }
  const l = closed ? p[0] : p[p.length - 1]; out.push([l[0], l[1]]); return out;
}
// 铁线描：两头细的墨线。w 中段宽；a / b 起笔、收笔粗细比；sw 起收笔各占全长的比例；press(u) 额外的粗细变化
function brush(ctx, pts, w, col, o = {}) {
  if (!pts || pts.length < 2 || w <= 0) return;
  w *= LK.k; const q = o.raw ? pts : crSample(pts, !!o.closed, o.per || 10), n = q.length;
  const Ls = [0]; for (let i = 1; i < n; i++) Ls.push(Ls[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]));
  const T = Ls[n - 1] || 1, a = o.a ?? .3, b = o.b ?? .15, sw = o.sw ?? .2, lf = [], rt = [];
  for (let i = 0; i < n; i++) {
    const u = Ls[i] / T; let k = 1;
    if (!o.closed) { if (u < sw) k = a + (1 - a) * Math.sin(u / sw * Math.PI / 2); else if (u > 1 - sw) k = b + (1 - b) * Math.sin((1 - u) / sw * Math.PI / 2); }
    if (o.press) k *= o.press(u);
    const p0 = q[Math.max(0, i - 1)], p1 = q[Math.min(n - 1, i + 1)]; let dx = p1[0] - p0[0], dy = p1[1] - p0[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d;
    const h = Math.max(.35, w * k) / 2; lf.push([q[i][0] - dy * h, q[i][1] + dx * h]); rt.push([q[i][0] + dy * h, q[i][1] - dx * h]);
  }
  ctx.beginPath(); ctx.moveTo(lf[0][0], lf[0][1]); for (const p of lf) ctx.lineTo(p[0], p[1]);
  for (let i = n - 1; i >= 0; i--) ctx.lineTo(rt[i][0], rt[i][1]); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
}
const LK = { k: 1 };   // 线宽系数：特写时线相对变细（铁线描在大尺寸下仍是细线）
const setLK = (s) => { LK.k = Math.min(1, 1.3 / Math.pow(Math.max(.1, s), .6)); };
// 分染：在形里沿边缘往里晕一圈颜色（内阴影）。px 是晕开的宽度（屏幕像素，1080p）
function shadeIn(ctx, path, col, px, alpha = 1, off = [0, 0]) {
  ctx.save(); ctx.clip(path); const a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * alpha;
  const big = new Path2D(); big.rect(-1e5, -1e5, 2e5, 2e5); big.addPath(path);
  ctx.shadowColor = col; ctx.shadowBlur = px; ctx.shadowOffsetX = off[0]; ctx.shadowOffsetY = off[1]; ctx.fillStyle = col; ctx.fill(big, 'evenodd');
  ctx.restore();
}
function glow(ctx, x, y, r, col, a = 1, inner = 0) {   // 圆形柔光（提白、胭脂、灯晕）
  const g = ctx.createRadialGradient(x, y, r * inner, x, y, r); g.addColorStop(0, col); g.addColorStop(1, col.replace(/[\d.]+\)$/, '0)'));
  ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.restore();
}
function ellGlow(ctx, x, y, rx, ry, ang, col, a = 1) { ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.scale(rx / ry, 1); glow(ctx, 0, 0, ry, col, a); ctx.restore(); }
MZ.F = { crSegs, crPath, crSample, brush, shadeIn, glow, ellGlow, rot, L2, add, lerp, clamp, setLK, LK };

// ---------- 颜色 ----------
const INK = '#221a17', SKIN_LINE = '#8d5b47', HAIR_LINE = '#55606d';
const COS = {
  young: { skin: '#f3e1cd', skinSh: '#d9a48a', jacket: '#eef0ea', jacketSh: '#b9c3c6', collar: '#c9a0a8', collarSh: '#8f6470', skirt: '#b8432f', skirtSh: '#6e1d16', skirtHi: '#d9715a',
    sash: '#8fbfae', sashSh: '#4f7f72', shawl: 'rgba(169,211,196,.55)', shawlLine: '#5f9585', hair: '#17131a', shoe: '#9e3a2b', gold: '#d4a94a', inner: '#f6f1e6', lip: '#c8402a' },
  past: { skin: '#f3e1cd', skinSh: '#d9a48a', jacket: '#e4efe8', jacketSh: '#9fbfb2', collar: '#5fa38c', collarSh: '#2e6e5c', skirt: '#3f7d68', skirtSh: '#1d4a3c', skirtHi: '#6fa58f',
    sash: '#e9d9b8', sashSh: '#a9946a', shawl: 'rgba(240,236,224,.5)', shawlLine: '#9a9486', hair: '#17131a', shoe: '#2e6e5c', gold: '#d4a94a', inner: '#f6f1e6', lip: '#c24a36' },
};
COS.man = { skin: '#ecd3b9', skinSh: '#c99474', robe: '#2f5f7f', robeSh: '#173f5a', robeHi: '#4f7f9c', collar: '#1f4058', collarSh: '#0f2a3c', inner: '#f2efe6', belt: '#e8e2d2', beltSh: '#a9a08a', hair: '#141116', ribbon: '#f3f1ea', ribbonSh: '#b9b6ac',
  shoe: '#1d1a1c', trouser: '#e3ddd0', hat: '#c9a66b', hatSh: '#7d5f32', bundle: '#3c5a86', bundleSh: '#22385a', gold: '#d4a94a', lip: '#b5634f', lipD: '#9a4c3a', lipL: '#c98068', lipLine: '#6a3022' };
COS.manPast = { ...COS.man, robe: '#7fa8a0', robeSh: '#4f7a72', robeHi: '#a5c8bf', collar: '#3f6a62', collarSh: '#24463f' };
COS.monk = { ...COS.man, shaved: true, scalp: [[-37, -38], [-40, -52], [-30, -66], [-10, -73], [15, -74], [37, -66], [51, -48], [55, -24], [53, -2], [48, 14], [44, 10], [44.5, -2], [43, -12], [37, -17], [31, -28], [23, -43], [8, -52], [-11, -54], [-27, -49]], robe: '#b07a3c', robeSh: '#6d4518', robeHi: '#d39c58', collar: '#8a5a24', collarSh: '#5a3510', kasaya: '#9e3a2b', kasayaSh: '#5e1d14', beads: '#6b3e26' };
COS.old = { ...COS.young, skin: '#ecd5bf', skinSh: '#c99478', hair: '#d9d6d0', jacket: '#d9ddd6', skirt: '#7d3a2e', skirtSh: '#4a1c15', skirtHi: '#a35a48', lip: '#b0584a' };
MZ.COS = COS;

// ---------- 头（四分之三侧面，朝画面左）：头心为原点 ----------
const FACE = [[-35, -50], [-41, -33], [-43.5, -16], [-42.5, -5], [-44.5, 7], [-42, 23], [-35.5, 39], [-25, 52], [-13, 60.5], [-3, 62], [8, 57.5], [19, 48], [27.5, 35], [32, 19], [33.5, 2], [33, -16], [28, -36], [16, -50], [-4, -57], [-22, -56]];
const NECK = [[1, 55], [-1, 76], [-4, 96], [-6, 118], [32, 118], [29, 96], [26, 72], [24, 36]];
const EAR = [[33, -7], [37.5, -11.5], [42.5, -8.5], [44.5, 1.5], [42.8, 11], [38.5, 16.5], [34, 14]];
const HAIRCAP = [[-39, -31], [-43, -47], [-33, -64], [-11, -74], [16, -76], [40, -67], [55, -48], [60, -24], [58, -2], [53, 14], [47, 22], [44, 13], [45.5, 1], [43.5, -10], [37, -15.5], [31, -24], [23, -40], [8, -50], [-11, -52], [-28, -46]];
const BUN = [[4, -72], [-3, -92], [1, -114], [13, -130], [30, -135], [44, -125], [49, -105], [45, -86], [34, -72]];
function eyeLids(E, open) {   // 上下眼睑的点（开合插值到闭眼的弧）
  const { ic, oc } = E, up = [], lo = [];
  for (let i = 0; i <= 4; i++) { const u = i / 4, b = L2(ic, oc, u), bump = Math.sin(Math.PI * Math.pow(u, E.skew || .85));
    const openY = b[1] - E.up * bump - (E.tail || 0) * Math.max(0, u - .7) * 2.2, shutY = b[1] + E.lo * .55 * bump; up.push([b[0], lerp(shutY, openY, open)]); lo.push([b[0], b[1] + E.lo * bump]); }
  return { up, lo };
}
function drawEye(ctx, E, st, C) {
  const open = clamp(st.open ?? 1), { up, lo } = eyeLids(E, open), dir = Math.sign(E.oc[0] - E.ic[0]);
  if (open > .08) {
    const white = new Path2D(); crPath([...up, ...lo.slice(1, -1).reverse()], true, white);
    ctx.fillStyle = '#f7f1e8'; ctx.fill(white);
    ctx.save(); ctx.clip(white);
    const ix = E.iris[0] + (st.gx || 0) * E.ir * .8, iy = E.iris[1] + (st.gy || 0) * E.ir * .5;
    const ig = ctx.createRadialGradient(ix, iy, 0, ix, iy, E.ir); ig.addColorStop(0, '#1a100c'); ig.addColorStop(.42, '#2c1a12'); ig.addColorStop(.8, '#5a3a28'); ig.addColorStop(1, '#3a2418');
    ctx.fillStyle = ig; ctx.beginPath(); ctx.ellipse(ix, iy, E.ir * (E.irx || 1), E.ir, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(70,40,30,.35)'; ctx.fill(white);   // 上眼睑投在眼白上的影
    shadeIn(ctx, white, 'rgba(120,80,60,.9)', E.ir * 1.1 * (st.s || 1), .55, [0, E.ir * .5 * (st.s || 1)]);
    ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.beginPath(); ctx.arc(ix - E.ir * .35 * dir, iy - E.ir * .4, E.ir * .2, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.arc(ix + E.ir * .3 * dir, iy + E.ir * .35, E.ir * .1, 0, TAU); ctx.fill();
    if (st.wet) { ctx.fillStyle = `rgba(255,255,255,${.25 * st.wet})`; ctx.fill(white); }
    ctx.restore();
    brush(ctx, lo.slice(1), E.lw * .32, 'rgba(110,70,55,.55)', { a: .2, b: .9, sw: .4 });   // 下眼睑：淡、只画外半
  }
  const tail = add(up[4], [dir * E.lw * 1.8, -E.lw * (1.2 + (E.tail || 0) * .08)]);
  brush(ctx, [...up, tail], E.lw * (open > .08 ? 1 : .8), INK, { a: .25, b: .05, sw: .3, press: (u) => .55 + .7 * Math.sin(Math.PI * Math.min(1, u * 1.15)) });
  if (open > .3) brush(ctx, up.slice(1).map(p => [p[0], p[1] - E.up * .42 - 1.2]), E.lw * .32, 'rgba(60,35,28,.8)', { a: .2, b: .3 });   // 双眼皮
  if (open > .5 && E.lash) for (let i = 0; i < 3; i++) { const p = L2(up[3], up[4], .3 + i * .35); brush(ctx, [p, add(p, [dir * (1.6 + i), -2.4 - i * .4])], E.lw * .28, INK, { a: .6, b: .1 }); }
}
// 脸谱：她、他各一套五官参数（同一套笔法）
const SPEC = {
  her: { face: FACE, neck: NECK, ear: EAR, cap: HAIRCAP, capLine: 11, hairTo: [[-4, -68], [48, -64]],
    browF: [[[-23, -20.5], [-29, -22.5], [-35, -22.5], [-40.5, -19.5]], 2.0, .5, .1], browN: [[[-8, -21], [1, -25], [11, -26], [20, -24], [27, -20]], 2.3, .55, .06],
    eyeF: { ic: [-24, -7.5], oc: [-37.5, -9], up: 3.9, lo: 2.0, iris: [-30.8, -7.2], ir: 3.5, irx: .72, lw: 1.7, tail: 1.0, skew: .8 },
    eyeN: { ic: [-8, -6.5], oc: [16, -10], up: 5.8, lo: 2.9, iris: [2.6, -7.4], ir: 4.7, irx: .95, lw: 2.1, tail: 1.6, lash: true, skew: .85 },
    nose: [[-21.5, -16], [-19.8, -6], [-20.2, 4], [-22.6, 13], [-24.2, 17.4]], nostril: [[-24.2, 17.8], [-21, 20.2], [-17, 20.2], [-14.6, 18.4]], noseSh: [-18.5, 22, 4.2],
    lips: { up: [[-22.5, 33], [-19, 30.2], [-15.6, 31], [-11.4, 29.9], [-5, 32.6]], line: [[-22.5, 33], [-18.6, 32.6], [-15.3, 33.3], [-10.6, 32.5], [-5, 32.6]], lo: [[-21.4, 33.9], [-18, 36.8], [-13.8, 37.8], [-9, 36.6], [-6.2, 33.8]], y0: 29, y1: 38.5, hi: [-13.8, 35.8] },
    white: [[-14, -40, 24], [-17.5, 0, 3.8, 17], [-9, 51, 10]], blush: [[10, 15, 15, 12, .28], [-36, 13, 6, 9, .2]], lineW: 1.0, earring: true },
  him: { face: [[-35, -52], [-41, -35], [-44, -17], [-43, -5], [-45.5, 8], [-44.5, 24], [-41, 39], [-34, 52], [-22, 61.5], [-7, 66], [9, 63], [23, 55], [32.5, 43], [36, 25], [36.5, 4], [35, -16], [30, -36], [17, -51], [-4, -58], [-22, -57]],
    neck: [[-4, 56], [-6, 80], [-9, 114], [33, 114], [31, 80], [29, 38]], ear: [[34, -8], [39, -12.5], [44.5, -9], [46.5, 2], [44.5, 12.5], [40, 18], [35, 15.5]],
    cap: [[-39, -33], [-42, -49], [-32, -65], [-10, -74], [17, -76], [41, -67], [56, -48], [61, -24], [59, -2], [54, 14], [48, 22], [45, 13], [46.5, 1], [44.5, -11], [38, -16.5], [31, -27], [23, -42], [8, -52], [-11, -54], [-29, -48]], capLine: 11, hairTo: [[10, -74], [38, -74]],
    browF: [[[-22.5, -21], [-29, -24.5], [-35.5, -25.5], [-41.5, -23]], 2.6, .75, .12], browN: [[[-7, -22], [3, -27], [14, -29.5], [24.5, -28.5], [31.5, -25]], 3.1, .8, .1],
    eyeF: { ic: [-23.5, -8.5], oc: [-37, -9.8], up: 2.6, lo: 1.4, iris: [-30.4, -8.4], ir: 3.1, irx: .7, lw: 1.8, tail: .3, skew: .75 },
    eyeN: { ic: [-7.5, -7.8], oc: [15.5, -9.8], up: 3.7, lo: 2.0, iris: [2.8, -8.3], ir: 4.0, irx: .95, lw: 2.0, tail: .45, skew: .78 },
    nose: [[-21, -16], [-19.6, -5], [-21, 6], [-24.6, 16], [-26.2, 19.6]], nostril: [[-26, 20], [-22, 22.6], [-17.4, 22.4], [-14.2, 20.2]], noseSh: [-19, 24.5, 4.8],
    lips: { up: [[-24.5, 36], [-19.5, 34.2], [-15.6, 34.8], [-11, 34], [-3, 35.6]], line: [[-24.5, 36], [-19.3, 35.8], [-15.3, 36.2], [-10.2, 35.7], [-3, 35.6]], lo: [[-23.2, 36.6], [-19, 38.4], [-14, 39], [-8.5, 38.2], [-4.2, 36.3]], y0: 33.5, y1: 39.5, hi: [-14, 37.8] },
    white: [[-14, -40, 18], [-18, 0, 3, 15], [-9, 56, 7]], blush: [[10, 16, 15, 12, .06]], lineW: 1.1, jaw: true, brow2: true,
    fringe: [[[-6, -52], [-14, -40], [-17, -27]], [[2, -53], [-4, -42], [-6, -31]]] },
};
function drawNeck(ctx, st, C, s, G = SPEC.her) {
  const n = G.neck, neck = crPath(n); ctx.fillStyle = C.skin; ctx.fill(neck); shadeIn(ctx, neck, C.skinSh, 6 * s, .8);
  ctx.save(); ctx.clip(neck); ellGlow(ctx, 10, 56, 24, 9, 0, 'rgba(150,95,75,1)', .35); ellGlow(ctx, 2, 100, 10, 6, 0, 'rgba(150,95,75,1)', .15); ctx.restore();   // 下巴投影（软）、锁骨窝
  const h = Math.ceil(n.length / 2); brush(ctx, n.slice(0, h), .9, SKIN_LINE, { a: .3, b: .05 }); brush(ctx, n.slice(h).reverse(), .9, SKIN_LINE, { a: .3, b: .05 });
  if (G.jaw) brush(ctx, [[2, 70], [6, 76], [10, 80]], .7, 'rgba(141,91,71,.5)', { a: .3, b: .3 });   // 喉结
}
MZ.drawNeck = (ctx, st, C, s, spec) => drawNeck(ctx, st, C, s, spec || SPEC.her);
function drawHead(ctx, st, C, s, spec = SPEC.her) {
  const ex = st.expr || {}, sad = ex.sad || 0, smile = ex.smile || 0, G = spec;
  const cap = crPath(G.cap);
  if (!st.noNeck) drawNeck(ctx, st, C, s, G);
  const ear = crPath(G.ear); ctx.fillStyle = C.skin; ctx.fill(ear); shadeIn(ctx, ear, C.skinSh, 3 * s, .9);
  const E0 = G.ear; brush(ctx, E0, .95, SKIN_LINE, { a: .4, b: .3 }); brush(ctx, [L2(E0[0], E0[1], .6), L2(E0[1], E0[2], .7), L2(E0[3], E0[0], .35), L2(E0[4], E0[0], .3)], .7, SKIN_LINE, { a: .3, b: .2 });
  if (G.earring) { const eg = [39.5, 17.5], sw2 = st.pinSwing || 0; brush(ctx, [eg, [eg[0] + sw2 * 2, eg[1] + 6]], .6, '#b08a40', { a: 1, b: 1 }); glow(ctx, eg[0] + sw2 * 3, eg[1] + 9.5, 3.2, 'rgba(255,255,248,1)', .95, .45); }
  const face = crPath(G.face);
  ctx.fillStyle = C.skin; ctx.fill(face); shadeIn(ctx, face, C.skinSh, 9 * s, .75, [2 * s, 1 * s]);
  ctx.save(); ctx.clip(face);
  const [w0, w1, w2] = G.white; glow(ctx, w0[0], w0[1], w0[2], 'rgba(255,250,242,.9)', .7); ellGlow(ctx, w1[0], w1[1], w1[2], w1[3], .06, 'rgba(255,250,242,.9)', .6); glow(ctx, w2[0], w2[1], w2[2], 'rgba(255,250,242,.9)', .6);
  for (const b of G.blush) ellGlow(ctx, b[0], b[1], b[2], b[3], .2, `rgba(232,140,132,1)`, b[4] + .1 * smile);
  if (!G.jaw) { ellGlow(ctx, 6, -13, 15, 6, -.12, 'rgba(226,120,120,1)', .22); ellGlow(ctx, 15, -11, 6, 4, -.3, 'rgba(210,90,95,1)', .22); ellGlow(ctx, -31, -12, 7, 4, .1, 'rgba(226,120,120,1)', .16); }   // 桃花妆：眼皮上一层胭脂，眼尾深
  ellGlow(ctx, -20, -12, 6, 10, 0, 'rgba(170,110,90,1)', .12);   // 眼窝（鼻根两侧）
  ellGlow(ctx, -40, -24, 8, 16, .2, 'rgba(180,120,95,1)', .14);   // 远侧太阳穴
  ellGlow(ctx, 22, 30, 14, 9, -.6, 'rgba(180,115,90,1)', .14);   // 颧下
  ellGlow(ctx, 8, 58, 26, 7, -.15, 'rgba(160,100,80,1)', .2);   // 下颌底的影
  if (C.old) { brush(ctx, [[-1, 22], [-5, 32], [-9, 40]], .8, 'rgba(140,90,70,.5)'); brush(ctx, [[17, -3], [22, -1], [25, 3]], .7, 'rgba(140,90,70,.5)'); brush(ctx, [[17, 1], [22, 4], [24, 8]], .6, 'rgba(140,90,70,.4)'); }
  ctx.restore();
  brush(ctx, G.face.slice(0, 15), G.lineW, SKIN_LINE, { a: .4, b: .3, per: 8 });
  const bl = sad * 5, br = smile * 1.5, bf = G.browF[0].map((p, i) => [p[0], p[1] - bl * [1.3, 1, .2, 0][i] + (i ? br : 0)]), bn = G.browN[0].map((p, i) => [p[0], p[1] - bl * [1.4, .9, 0, 0, 0][i] + (i ? br : 0)]);
  brush(ctx, bf, G.browF[1], '#33262a', { a: G.browF[2], b: G.browF[3], sw: .35 }); brush(ctx, bn, G.browN[1], '#33262a', { a: G.browN[2], b: G.browN[3], sw: .35 });
  if (G.brow2) brush(ctx, [[-6, -15], [4, -18.5], [14, -18]], .5, 'rgba(141,91,71,.35)', { a: .3, b: .3 });
  const open = st.open ?? 1;
  drawEye(ctx, G.eyeF, { open, gx: st.gx, gy: st.gy, s, wet: ex.wet }, C); drawEye(ctx, G.eyeN, { open, gx: st.gx, gy: st.gy, s, wet: ex.wet }, C);
  brush(ctx, G.nose, .85, 'rgba(141,91,71,.85)', { a: .15, b: .9, sw: .35 }); brush(ctx, G.nostril, .95, SKIN_LINE, { a: .8, b: .25 });
  ctx.fillStyle = 'rgba(150,90,70,.2)'; ctx.beginPath(); ctx.ellipse(G.noseSh[0], G.noseSh[1], G.noseSh[2], 1.4, 0, 0, TAU); ctx.fill();
  const mo = ex.open || 0, mc = -smile * 1.6 + sad * 1.2, Lp = G.lips;
  const lipsUp = Lp.up.map((p, i) => [p[0], p[1] + (i === 0 || i === 4 ? mc : 0)]), mouthLine = Lp.line.map((p, i) => [p[0], p[1] + (i === 0 || i === 4 ? mc : 0) + (i === 2 ? mo * 2 : 0)]), lipsLo = Lp.lo.map((p, i) => [p[0], p[1] + (i === 0 || i === 4 ? mc * .4 : mo * 2)]);
  const pu = crPath([...lipsUp, ...mouthLine.slice(1, -1).reverse()]), pl = crPath([mouthLine[0], ...lipsLo, mouthLine[4], ...mouthLine.slice(1, -1).reverse()]);
  const lg = ctx.createLinearGradient(0, Lp.y0, 0, Lp.y1); lg.addColorStop(0, C.lipD || '#b8352a'); lg.addColorStop(.45, C.lip); lg.addColorStop(1, C.lipL || '#d9644a');
  ctx.fillStyle = lg; ctx.fill(pu); ctx.fill(pl); shadeIn(ctx, pl, 'rgba(120,20,15,.8)', 1.6 * s, .6);
  if (mo > .05) { ctx.fillStyle = '#5a1a14'; ctx.fill(crPath([...mouthLine, ...mouthLine.slice(1, -1).map(p => [p[0], p[1] + mo * 2.4]).reverse()])); }
  brush(ctx, mouthLine, .95, C.lipLine || '#6a1e16', { a: .5, b: .5 });
  glow(ctx, Lp.hi[0], Lp.hi[1] + mo * 2, 2.2, 'rgba(255,235,225,.9)', .45);
  if (ex.tear > 0) { const ty = lerp(-3, 40, clamp(ex.tear)), tp = [-2 + ty * .05, ty]; ctx.save(); ctx.globalAlpha *= clamp(ex.tear * 4) * (1 - clamp((ex.tear - .9) * 10)); glow(ctx, tp[0], tp[1], 3.4, 'rgba(255,255,255,.9)', .6); ctx.fillStyle = 'rgba(235,245,250,.75)'; ctx.beginPath(); ctx.ellipse(tp[0], tp[1], 1.8, 2.4, 0, 0, TAU); ctx.fill(); ctx.restore(); if (ex.tear > .1) brush(ctx, [[-1, -1], [-.5, Math.min(ty - 3, 40)]], 1.1, 'rgba(255,255,255,.35)', { a: .4, b: .9 }); }
  // 头发（光头的话是一层青色头皮）
  ctx.save(); const hp = new Path2D(); hp.addPath(cap);
  if (C.shaved) { const sc = crPath(C.scalp || G.cap); ctx.fillStyle = C.skin; ctx.fill(sc); ctx.clip(sc); ctx.fillStyle = 'rgba(105,125,130,.16)'; ctx.fill(sc); glow(ctx, 0, -58, 26, 'rgba(255,250,240,.9)', .45); shadeIn(ctx, sc, C.skinSh, 9 * s, .7, [2 * s, 2 * s]); ctx.restore(); brush(ctx, (C.scalp || G.cap).slice(0, 11), G.lineW, SKIN_LINE, { a: .4, b: .5 }); return; }
  ctx.fillStyle = C.hair; ctx.fill(hp); shadeIn(ctx, hp, 'rgba(70,88,110,.9)', 5 * s, .45, [-2 * s, -2 * s]); ctx.clip(hp);
  const hl = crSample(G.cap.slice(G.capLine).concat([G.cap[0]]), false, 3);
  const NS = s > 1.8 ? 90 : 30;
  for (let i = 0; i < NS; i++) { const u = i / (NS - 1), p = hl[Math.floor(u * (hl.length - 1))], tg = L2(G.hairTo[0], G.hairTo[1], u), wv = Math.sin(i * 1.7) * 2;
    brush(ctx, [p, add(L2(p, tg, .4), [wv, 0]), add(L2(p, tg, .78), [wv * .5, 0]), tg], s > 1.8 ? .32 : .45, `rgba(${95 + (i % 3) * 10},${108 + (i % 3) * 9},${126 + (i % 3) * 8},${.06 + .1 * Math.sin(i * 2.7) ** 2})`, { a: .3, b: .02, sw: .45 }); }
  ellGlow(ctx, 6, -60, 30, 7, -.2, 'rgba(120,140,165,.7)', .26);
  ctx.restore();
  brush(ctx, G.cap.slice(0, G.capLine), 1.0, INK, { a: .4, b: .5 }); brush(ctx, G.cap.slice(G.capLine).concat([G.cap[0]]), .7, 'rgba(34,26,23,.8)', { a: .3, b: .3 });
  for (let i = 0; i < 9; i++) { const u = i / 8, q = crSample(G.cap.slice(G.capLine + 2), false, 4), p = q[Math.floor(u * (q.length - 1))] || G.cap[G.capLine]; brush(ctx, [p, add(p, [-1.5 - u, 4 + 2 * Math.sin(i)])], .5, 'rgba(23,19,26,.7)', { a: .8, b: .1 }); }
  if (G.fringe) for (const f of G.fringe) brush(ctx, f, .7, 'rgba(23,19,26,.9)', { a: .6, b: .05 });
}
function drawBun(ctx, st, C, s) {   // 单螺髻 + 金莲簪（簪头三层莲瓣）+ 一串小珠
  const bun = crPath(BUN); ctx.fillStyle = C.hair; ctx.fill(bun); shadeIn(ctx, bun, 'rgba(70,88,110,.9)', 6 * s, .5, [-2 * s, -2 * s]);
  ctx.save(); ctx.clip(bun);
  for (let k = 0; k < 6; k++) { const pts = []; for (let i = 0; i <= 14; i++) { const a = -2.7 + i / 14 * 3.4 + k * .16, r = 26 - k * 3.6; pts.push([25 + Math.cos(a) * r * .85, -104 + Math.sin(a) * r * .95 + k * 1.2]); } brush(ctx, pts, .6, 'rgba(110,128,150,.35)', { a: .2, b: .2 }); }
  ellGlow(ctx, 22, -124, 14, 5, -.3, 'rgba(130,150,175,.8)', .35);
  ctx.restore(); brush(ctx, BUN, 1.15, INK, { closed: true, per: 8 });
  if (st.noPin) return;
  const G = C.gold, a = [-6, -84], b = [56, -128];   // 簪身
  brush(ctx, [a, L2(a, b, .5), b], 2.4, '#8a6526', { a: .6, b: 1 }); brush(ctx, [a, L2(a, b, .5), b], 1.1, '#f0d48a', { a: .4, b: 1 });
  ctx.save(); ctx.translate(b[0] + 4, b[1] - 3); ctx.rotate(-.55);
  for (const [k, r, n, col] of [[0, 11, 7, '#c8952e'], [1, 8, 6, '#e0b14a'], [2, 5, 5, '#f3d37c']]) for (let i = 0; i < n; i++) {   // 三层莲瓣
    const ang = -Math.PI / 2 + (i - (n - 1) / 2) * (1.0 - k * .1), pts = [[0, 0], rot([-r * .35, -r * .6], ang + Math.PI / 2), rot([0, -r * 1.05], ang + Math.PI / 2), rot([r * .35, -r * .6], ang + Math.PI / 2)];
    const p = crPath(pts); ctx.fillStyle = col; ctx.fill(p); brush(ctx, [...pts, pts[0]], .55, '#7a5418', { a: .5, b: .5 });
  }
  glow(ctx, 0, -6, 9, 'rgba(255,236,170,.9)', .35); ctx.fillStyle = '#fff1c0'; ctx.beginPath(); ctx.arc(-2, -7, 1.3, 0, TAU); ctx.fill();
  ctx.restore();
  const sw = st.pinSwing || 0; let p = [b[0] - 2, b[1] + 2];   // 一串三颗小珍珠（跟头动轻摆）
  for (let i = 0; i < 3; i++) { const q = [p[0] + Math.sin(sw) * 6, p[1] + 6]; brush(ctx, [p, q], .5, '#a88a4a', { a: 1, b: 1 }); p = q; glow(ctx, p[0], p[1] + 1.8, 2.4, 'rgba(255,255,250,1)', .9, .4); }
}
MZ.drawHead = drawHead; MZ.drawBun = drawBun; MZ.SPEC = SPEC;

// ---------- 手：手腕为原点，手的方向朝 +y（掌长约 70 单位） ----------
// 每根手指：根部位置、长度、弯曲（三节各转多少）、方向
const HANDS = {
  relax: { palm: [[-11, 0], [-14, 12], [-15, 26], [-14, 38], [-9, 45], [2, 47], [11, 44], [14, 34], [13, 18], [10, 4], [8, 0]],
    fingers: [[-10.5, 43, 29, -.08, [.12, .22, .16]], [-3.5, 46, 33, -.02, [.14, .22, .16]], [3.5, 45.5, 31, .06, [.2, .28, .2]], [10, 41, 24, .16, [.3, .28, .18]]], thumb: [[-13, 12], [-20, 22], [-24, 31], [-25.5, 38]] },
  cup: { palm: [[-11, 0], [-14, 12], [-15, 26], [-14, 38], [-9, 45], [2, 47], [11, 44], [14, 34], [13, 18], [10, 4], [8, 0]],
    fingers: [[-10.5, 43, 28, -.14, [.38, .45, .32]], [-3.5, 46, 32, -.06, [.36, .45, .32]], [3.5, 45.5, 30, .04, [.38, .46, .32]], [10, 41, 23, .14, [.42, .45, .3]]], thumb: [[-13, 12], [-22, 19], [-29, 26], [-32, 32]] },
  open: { palm: [[-12, 0], [-15, 12], [-16, 26], [-15, 39], [-10, 46], [2, 48], [12, 45], [15, 35], [14, 18], [11, 4], [8, 0]],
    fingers: [[-11, 44, 29, -.2, [.04, .06, .04]], [-3.5, 47, 33, -.06, [.03, .05, .03]], [4, 46.5, 31, .08, [.04, .05, .04]], [11, 42, 24, .22, [.06, .08, .06]]], thumb: [[-14, 12], [-25, 19], [-33, 26], [-38, 31]] },
  fist: { palm: [[-11, 0], [-14, 12], [-15, 26], [-14, 37], [-9, 42], [2, 44], [11, 41], [14, 32], [13, 18], [10, 4], [8, 0]],
    fingers: [[-10.5, 40, 22, -.05, [1.25, 1.4, 1.1]], [-3.5, 42, 25, 0, [1.25, 1.42, 1.1]], [3.5, 42, 24, .04, [1.3, 1.4, 1.1]], [10, 38, 19, .08, [1.35, 1.35, 1.1]]], thumb: [[-13, 12], [-17, 24], [-12, 33], [-4, 36]] },
  pinch: { palm: [[-11, 0], [-14, 12], [-15, 26], [-14, 38], [-9, 45], [2, 47], [11, 44], [14, 34], [13, 18], [10, 4], [8, 0]],
    fingers: [[-10.5, 43, 27, -.18, [.6, .7, .45]], [-3.5, 46, 32, -.04, [.2, .28, .18]], [3.5, 45.5, 30, .1, [.1, .14, .1]], [10, 41, 23, .3, [.04, .08, .05]]], thumb: [[-13, 12], [-21, 24], [-22, 36], [-18, 45]] },
};
function fingerPts(f) { const [x, y, len, dir, bend] = f, seg = [len * .42, len * .32, len * .26]; let p = [x, y], a = dir; const pts = [p]; for (let i = 0; i < 3; i++) { a += bend[i]; p = [p[0] + Math.sin(a) * seg[i] * -1 * 0 + Math.sin(a) * seg[i], p[1] + Math.cos(a) * seg[i]]; pts.push(p); } return pts; }
function drawHand(ctx, shape, C, s, o = {}) {
  const H = HANDS[shape] || HANDS.relax, fill = C.skin, line = SKIN_LINE, back = !!o.back;
  const fp = H.fingers.map(fingerPts), order = back ? [3, 2, 1, 0] : [0, 1, 2, 3];
  const drawFinger = (pts, w) => {   // 一根手指：粗细从根到尖收细、指尖圆
    const q = crSample(pts, false, 6), L = [], R = [];
    q.forEach((p, i) => { const u = i / (q.length - 1), p0 = q[Math.max(0, i - 1)], p1 = q[Math.min(q.length - 1, i + 1)]; let dx = p1[0] - p0[0], dy = p1[1] - p0[1]; const d = Math.hypot(dx, dy) || 1; dx /= d; dy /= d; const h = w * (1 - .42 * u) * (1 + .06 * Math.sin(u * 9.4)) / 2; L.push([p[0] - dy * h, p[1] + dx * h]); R.push([p[0] + dy * h, p[1] - dx * h]); });
    const tip = q[q.length - 1], tv = [q[q.length - 1][0] - q[q.length - 2][0], q[q.length - 1][1] - q[q.length - 2][1]], tl = Math.hypot(...tv) || 1, tw = w * .68 / 2;
    const path = new Path2D(); path.moveTo(L[0][0], L[0][1]); for (const p of L) path.lineTo(p[0], p[1]);
    path.quadraticCurveTo(tip[0] + tv[0] / tl * tw * 1.6, tip[1] + tv[1] / tl * tw * 1.6, R[R.length - 1][0], R[R.length - 1][1]); for (let i = R.length - 1; i >= 0; i--) path.lineTo(R[i][0], R[i][1]); path.closePath();
    ctx.fillStyle = fill; ctx.fill(path); shadeIn(ctx, path, C.skinSh, 2.2 * s, .7);
    const nail = L2(q[q.length - 3], tip, .55); if (!back) { } else { ctx.fillStyle = 'rgba(240,190,185,.75)'; ctx.beginPath(); ctx.ellipse(nail[0], nail[1], w * .22, w * .32, Math.atan2(tv[0], tv[1]) * -1, 0, TAU); ctx.fill(); }
    brush(ctx, L, .7, line, { raw: true, a: .5, b: .7 }); brush(ctx, R, .7, line, { raw: true, a: .5, b: .7 });
    { const p = pts[1], a = Math.atan2(pts[2][1] - pts[0][1], pts[2][0] - pts[0][0]) + Math.PI / 2; brush(ctx, [add(p, [Math.cos(a) * w * .2, Math.sin(a) * w * .2]), add(p, [-Math.cos(a) * w * .15, -Math.sin(a) * w * .15])], .4, 'rgba(141,91,71,.3)', { a: .5, b: .5 }); }   // 指节：只一道很淡的
  };
  const palm = crPath(H.palm);
  if (back) order.forEach(i => drawFinger(fp[i], 8.2 - i * .5));
  ctx.fillStyle = fill; ctx.fill(palm); shadeIn(ctx, palm, C.skinSh, 4 * s, .6);
  if (!back) { brush(ctx, [[-12, 20], [-4, 28], [8, 30]], .7, 'rgba(141,91,71,.5)'); brush(ctx, [[-14, 30], [-2, 34], [12, 33]], .6, 'rgba(141,91,71,.4)'); }   // 掌纹
  if (o.lotus) drawPalmLotus(ctx, o.lotus, C, s);
  brush(ctx, H.palm.slice(0, 4), .8, line, { a: .5, b: .6 }); brush(ctx, H.palm.slice(7), .8, line, { a: .6, b: .5 });
  if (!back) order.forEach(i => drawFinger(fp[i], 8.2 - i * .5));
  // 拇指（根部带一块大鱼际）
  const th = H.thumb; const thb = crPath([[-12, 4], [-18, 12], [-21, 22], [-12, 26], [-6, 14]]); ctx.fillStyle = fill; ctx.fill(thb); shadeIn(ctx, thb, C.skinSh, 3 * s, .5); drawFinger(th, 9.6);
}
function drawPalmLotus(ctx, k, C, s) {   // 掌心莲纹：k 0..1 刻到哪
  const petals = [[[0, 26], [-5, 18], [0, 8], [5, 18]], [[0, 26], [-10, 20], [-11, 11], [-4, 16]], [[0, 26], [10, 20], [11, 11], [4, 16]], [[-6, 27], [0, 29], [6, 27]]];
  let left = k * petals.length;
  for (const p of petals) { if (left <= 0) break; const part = clamp(left); left -= 1; const q = crSample(p, false, 8); brush(ctx, q.slice(0, Math.max(2, Math.ceil(q.length * part))), 1.1, '#b23a2a', { raw: true, a: .5, b: .5 }); }
  if (k > .9) glow(ctx, 0, 18, 18, 'rgba(255,210,120,.9)', (k - .9) * 6);
}
MZ.drawHand = drawHand; MZ.HANDS = HANDS;
// 合十：两掌相贴、指尖朝上（四分之三侧面看过去，近手手背、远手指尖露一点）。原点 = 两腕中点，往上是指尖。k 0..1 两掌分开多少（看掌心莲纹）
MZ.drawPrayer = (ctx, C, s, k = 0, lotus = 0) => {
  const sp = k * 26;
  ctx.save(); ctx.translate(-sp * .5, 0); ctx.rotate(-k * .5);   // 远手（只露指尖和掌缘）
  const far = crPath([[-6, 0], [-10, -26], [-12, -52], [-9, -78], [-4, -92], [2, -94], [5, -80], [6, -50], [6, -20], [4, 0]]); ctx.fillStyle = C.skin; ctx.fill(far); shadeIn(ctx, far, C.skinSh, 3 * s, .7); brush(ctx, [[-6, 0], [-10, -26], [-12, -52], [-9, -78], [-4, -92], [2, -94]], .8, '#8d5b47', { a: .4, b: .4 });
  ctx.restore();
  ctx.save(); ctx.translate(sp * .5, 0); ctx.rotate(k * .6);
  if (k > .02) { ctx.save(); ctx.globalAlpha *= Math.min(1, k * 2); ctx.translate(-2, -36); ctx.scale(.72, .72); ctx.rotate(Math.PI); drawPalmLotus(ctx, lotus, C, s); ctx.restore(); }
  const near = crPath([[-4, 2], [-8, -22], [-9, -48], [-6, -74], [0, -88], [8, -90], [16, -78], [19, -52], [18, -24], [12, 2]]); ctx.fillStyle = C.skin; ctx.fill(near); shadeIn(ctx, near, C.skinSh, 4 * s, .7);
  for (const [x0, x1, top] of [[-6, -2, -86], [-1, 4, -89], [5, 10, -86], [10, 15, -78]]) brush(ctx, [[x1, -48], [x1 + .5, -64], [(x0 + x1) / 2 + 1, top + 4]], .55, 'rgba(141,91,71,.55)', { a: .3, b: .2 });   // 指缝
  const th = crPath([[12, -6], [22, -18], [24, -34], [18, -44], [12, -30]]); ctx.fillStyle = C.skin; ctx.fill(th); shadeIn(ctx, th, C.skinSh, 3 * s, .6); brush(ctx, [[12, -6], [22, -18], [24, -34], [18, -44]], .8, '#8d5b47', { a: .4, b: .3 });
  brush(ctx, [[-4, 2], [-8, -22], [-9, -48], [-6, -74], [0, -88], [8, -90], [16, -78], [19, -52], [18, -24], [12, 2]], .85, '#8d5b47', { a: .4, b: .4 });
  ctx.restore();
};
})();

// ---------- 身体（她）：四分之三侧面朝画面左。pose 由镜头给（可以是 t 的函数） ----------
(() => {
const { crPath, crSample, brush, shadeIn, glow, ellGlow, rot, L2, add, lerp, clamp, setLK } = MZ.F, TAU = Math.PI * 2, INK = '#221a17';
const nrm = (v) => { const d = Math.hypot(v[0], v[1]) || 1; return [v[0] / d, v[1] / d]; }, sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
// 链条模拟（头发、披帛、腰带垂带、袖口）：anchor(t) 给锚点，n 个点、每段 seg 长；重力 + 风；固定步长，只由 t 决定（M.sim）
MZ.chain = (M, key, t0, t, anchor, n, seg, o = {}) => M.sim(key, t0, t, () => { const a = anchor(t0), d = o.dir0 || [0, 1]; return { p: Array.from({ length: n }, (_, i) => [a[0] + d[0] * seg * i, a[1] + d[1] * seg * i]), q: Array.from({ length: n }, (_, i) => [a[0] + d[0] * seg * i, a[1] + d[1] * seg * i]) }; },
  (st, tt, dt) => { const a = anchor(tt), g = o.g ?? 900, damp = o.damp ?? .985, P = st.p, Q = st.q;
    const w = o.wind ? o.wind(tt) : [0, 0];
    for (let i = 1; i < n; i++) { const u = i / (n - 1), vx = (P[i][0] - Q[i][0]) * damp, vy = (P[i][1] - Q[i][1]) * damp; Q[i] = [P[i][0], P[i][1]];
      const gust = M.noise(tt * 1.7 + i * .23, (o.seed || 0) + u) * (o.flutter ?? 0);
      P[i] = [P[i][0] + vx + (w[0] + gust * 260) * dt * dt * (.4 + u), P[i][1] + vy + (g + w[1]) * dt * dt]; }
    P[0] = [a[0], a[1]]; Q[0] = [a[0], a[1]];
    const it = o.iter ?? 8;
    for (let k = 0; k < it; k++) for (let i = 1; i < n; i++) { const A = P[i - 1], B = P[i], dx = B[0] - A[0], dy = B[1] - A[1], d = Math.hypot(dx, dy) || 1e-6, f = (d - seg) / d;
      if (i === 1) { P[i] = [B[0] - dx * f, B[1] - dy * f]; } else { P[i - 1] = [A[0] + dx * f * .5, A[1] + dy * f * .5]; P[i] = [B[0] - dx * f * .5, B[1] - dy * f * .5]; }
      if (o.floor != null && P[i][1] > o.floor) P[i][1] = o.floor;
      if (o.bend && i > 1) { const C = P[i - 2], m = [(C[0] + P[i][0]) / 2, (C[1] + P[i][1]) / 2]; P[i - 1] = L2(P[i - 1], m, o.bend); } }
  }, o.dt || 1 / 120).p;
// 一条飘带：沿链条画，宽度随扭转变化（看得出是一条薄纱在翻）
function ribbon(ctx, pts, w, fill, line, o = {}) {
  const q = crSample(pts, false, 5), n = q.length, Lf = [], Rt = [];
  for (let i = 0; i < n; i++) { const u = i / (n - 1), p0 = q[Math.max(0, i - 1)], p1 = q[Math.min(n - 1, i + 1)], d = nrm(sub(p1, p0)), tw = Math.cos((o.twist || 0) + u * (o.turns || 2.2) * Math.PI), h = w / 2 * (.35 + .65 * Math.abs(tw)) * (o.taper ? 1 - .5 * u : 1);
    Lf.push([q[i][0] - d[1] * h, q[i][1] + d[0] * h]); Rt.push([q[i][0] + d[1] * h, q[i][1] - d[0] * h]); }
  const p = new Path2D(); p.moveTo(Lf[0][0], Lf[0][1]); for (const v of Lf) p.lineTo(v[0], v[1]); for (let i = n - 1; i >= 0; i--) p.lineTo(Rt[i][0], Rt[i][1]); p.closePath();
  ctx.fillStyle = fill; ctx.fill(p);
  if (line) { brush(ctx, Lf, o.lw || .9, line, { raw: true, a: .4, b: .3 }); brush(ctx, Rt, o.lw || .9, line, { raw: true, a: .4, b: .3 }); }
  return p;
}
MZ.ribbon = ribbon;
// 宽袖：肩 S、肘 E、腕 Wr（身体坐标）。上臂贴身、前臂渐宽、袖口下面垂一个长袋（大袖）。D 下垂深，sway 摆动
function sleeve(S, E, Wr, o = {}) {
  const wc = o.wc ?? 78, D = o.D ?? 120, sw = o.sway || [0, 0], g = [0, 1];
  const fu = nrm(sub(E, S)), ff = nrm(sub(Wr, E));
  let nu = [fu[1], -fu[0]]; if (nu[0] * (o.side || 1) < 0) nu = [-nu[0], -nu[1]];   // 上臂外侧
  let nf = [ff[1], -ff[0]]; if (nf[1] > .2 || (Math.abs(nf[1]) <= .2 && nf[0] * (o.side || 1) < 0)) nf = [-nf[0], -nf[1]];   // 前臂上侧
  const cuffTop = add(Wr, nf, wc * .42), cuffBot = add(add(add(Wr, nf, -wc * .58), g, D * .12), sw, .5);
  const top = [add(S, [0, -4]), add(L2(S, E, .45), nu, 15), add(E, nf, 19), add(L2(E, Wr, .55), nf, 24), cuffTop];
  const bag1 = add(add(add(L2(Wr, E, .15), nf, -wc * .62), g, D * .62), sw, .9), bag2 = add(add(add(L2(Wr, E, .55), nf, -wc * .5), g, D * .95), sw, 1), bag3 = add(add(add(E, nf, -26), g, D * .55), sw, .6);
  const arm = add(add(S, nu, -18), g, 46);
  const bottom = [cuffBot, bag1, bag2, bag3, arm];
  return { pts: [...top, ...bottom], top, bottom, cuffTop, cuffBot, Wr, ff, nf };
}
// 交领：沿一条线画领缘带子 + 金线缠枝纹
function collarBand(ctx, line, w, C, s) {
  const q = crSample(line, false, 10), n = q.length, Lf = [], Rt = [];
  for (let i = 0; i < n; i++) { const p0 = q[Math.max(0, i - 1)], p1 = q[Math.min(n - 1, i + 1)], d = nrm(sub(p1, p0)); Lf.push([q[i][0] - d[1] * w / 2, q[i][1] + d[0] * w / 2]); Rt.push([q[i][0] + d[1] * w / 2, q[i][1] - d[0] * w / 2]); }
  const p = new Path2D(); p.moveTo(Lf[0][0], Lf[0][1]); for (const v of Lf) p.lineTo(v[0], v[1]); for (let i = n - 1; i >= 0; i--) p.lineTo(Rt[i][0], Rt[i][1]); p.closePath();
  ctx.fillStyle = C.collar; ctx.fill(p); shadeIn(ctx, p, C.collarSh, 3 * s, .7);
  ctx.save(); ctx.clip(p);   // 金线缠枝：一条波线 + 小卷叶
  const wv = q.map((v, i) => { const d = nrm(sub(q[Math.min(n - 1, i + 1)], q[Math.max(0, i - 1)])); return add(v, [-d[1], d[0]], Math.sin(i * .9) * w * .22); });
  brush(ctx, wv, .7, C.gold, { raw: true, a: 1, b: 1 });
  for (let i = 2; i < n - 2; i += 3) { const d = nrm(sub(q[i + 1], q[i - 1])), sg = i % 2 ? 1 : -1, c = add(wv[i], [-d[1], d[0]], sg * w * .18); ctx.strokeStyle = C.gold; ctx.lineWidth = .5; ctx.beginPath(); ctx.arc(c[0], c[1], w * .14, 0, TAU * .75); ctx.stroke(); }
  ctx.restore();
  brush(ctx, Lf, .9, INK, { raw: true, a: .4, b: .4 }); brush(ctx, Rt, .9, INK, { raw: true, a: .4, b: .4 });
}
// 裙褶：从腰往下的游丝描
function folds(ctx, top, bottom, k, col, lw, seed = 0) {
  for (let i = 0; i < k; i++) { const u = (i + .5) / k + Math.sin(i * 7.3 + seed) * .03, a = L2(top[0], top[1], u), b = L2(bottom[0], bottom[1], Math.pow(u, .95)), m = L2(a, b, .5);
    brush(ctx, [a, add(m, [Math.sin(i * 2.1 + seed) * 8, 0]), add(b, [0, -4])], lw * (.7 + .5 * Math.sin(i * 1.7 + seed) ** 2), col, { a: .15, b: .5, sw: .3 }); }
}

// her(ctx, pose, M, t)：pose = { x, y, s, flip, kneel, lean, head:{tilt,nod}, open, gx, gy, expr, armF:{el,wr,hand,ha,back}, armN:{…}, wind, costume, shawl, sim:{key,t0,poseAt} }
MZ.her = (ctx, P, M, t = M.t) => {
  const C = MZ.COS[P.costume || 'young'], s = P.s, K = P.kneel || 0, drop = 312 * K; setLK(s);
  const PA = (tt) => (P.sim && P.sim.poseAt ? P.sim.poseAt(tt) : P);
  const W = (tt) => { const w = PA(tt).wind || P.wind || [60, 0]; return [w[0] * (1 + .35 * M.noise(tt * .6, 3)), w[1] || 0]; };
  const key = (P.sim && P.sim.key) || 'her', T0 = (P.sim && P.sim.t0 != null) ? P.sim.t0 : t - 3;
  ctx.save(); ctx.translate(P.x, P.y); ctx.scale(s * (P.flip ? -1 : 1), s);
  if (P.alpha != null) ctx.globalAlpha *= P.alpha;
  const lean = P.lean || 0, up = (p) => rot([p[0], p[1] + drop], lean, [0, -640 + drop]);
  const at = (tt, f) => { const pp = PA(tt), dd = 312 * (pp.kneel || 0); return rot([f[0], f[1] + dd], pp.lean || 0, [0, -640 + dd]); };
  const shF = up([-47, -756]), shN = up([53, -750]);
  const aF = P.armF || {}, aN = P.armN || {};
  const elF = up(aF.el || [-60, -632]), wrF = up(aF.wr || [-46, -520]);
  const elN = up(aN.el || [70, -628]), wrN = up(aN.wr || [24, -566]);
  const headC = up([-4, -884]);
  // —— 模拟：背后长发、近鬓一缕、披帛两端、腰带两条垂带
  const hairBack = MZ.chain(M, key + ':hb', T0, t, (tt) => at(tt, [44, -846]), 10, 31, { wind: W, flutter: .2, seed: 1, damp: .97, bend: .3 });
  const lockN = MZ.chain(M, key + ':ln', T0, t, (tt) => at(tt, [33, -890]), 7, 19, { wind: W, flutter: .3, seed: 3, damp: .96, bend: .35 });
  const sashA = MZ.chain(M, key + ':sa', T0, t, (tt) => at(tt, [-1, -628]), 11, 30, { wind: W, flutter: .4, seed: 4, damp: .975, floor: -8, bend: .2 });
  const sashB = MZ.chain(M, key + ':sb', T0, t, (tt) => at(tt, [9, -628]), 10, 29, { wind: W, flutter: .4, seed: 5, damp: .975, floor: -8, bend: .2 });
  const shAnchor = (arm, def) => (tt) => { const a = PA(tt)[arm] || {}; return at(tt, a.el ? L2(a.el, a.wr || a.el, .3) : def); };
  const sF = P.shawl !== false ? MZ.chain(M, key + ':shF', T0, t, shAnchor('armF', [-58, -640]), 13, 33, { wind: W, flutter: .9, seed: 6, damp: .985, floor: -6, bend: .15 }) : null;
  const sN = P.shawl !== false ? MZ.chain(M, key + ':shN', T0, t, shAnchor('armN', [66, -640]), 13, 33, { wind: W, flutter: .9, seed: 7, damp: .985, floor: -6, bend: .15 }) : null;
  // —— 背后长发（一束，从后脑垂到腰）
  const hb = [up([22, -860]), up([42, -850]), ...hairBack.slice(1).map((p, i) => add(p, [9 - i * .9, 0])), ...hairBack.slice(1).reverse().map((p, i) => add(p, [-9 + (9 - i) * .9 * 0, 0]).map((v, k) => k ? v : v - 8 + i * .7)), up([14, -800])];
  const bhp = crPath(hb); ctx.fillStyle = C.hair; ctx.fill(bhp); shadeIn(ctx, bhp, 'rgba(70,88,110,.9)', 4 * s, .35);
  for (let i = 0; i < 5; i++) brush(ctx, hairBack.map((p) => add(p, [-6 + i * 3, 0])), .5, 'rgba(110,128,150,.3)', { a: .3, b: .1 });
  // —— 披帛：颈后那一段
  if (sF) ribbon(ctx, [elN, shN, up([26, -792]), up([-14, -788]), shF, elF], 28, C.shawl, null, { turns: .6 });
  // —— 远袖、远手（在身体后面）
  const handAt = (wr, ff, a, shape, back, flipH) => { ctx.save(); ctx.translate(wr[0], wr[1]); ctx.rotate(Math.atan2(ff[1], ff[0]) - Math.PI / 2 + (a || 0)); if (flipH) ctx.scale(-1, 1); MZ.drawHand(ctx, shape || 'relax', C, s, { back, lotus: P.lotus }); ctx.restore(); };
  const slF = sleeve(shF, elF, wrF, { D: aF.D ?? 120, side: -1, sway: [12 * M.noise(t * .8, 9), 0] });
  if (!aF.hide) handAt(wrF, slF.ff, aF.ha, aF.hand, aF.back, aF.flip);
  drawSleeve(ctx, slF, C, s);
  // —— 裙
  let skirt, sTop, sBot;
  if (K < .5) { skirt = [up([-44, -640]), [-58, -560], [-76, -430], [-96, -280], [-116, -130], [-134, -26], [-138, -6], [-112, 3], [-70, -3], [-30, 5], [12, 0], [56, 6], [104, 1], [150, 7], [184, -2], [176, -20], [150, -110], [124, -260], [98, -420], [74, -560], up([52, -640])]; sTop = [up([-40, -632]), up([48, -632])]; sBot = [[-130, -3], [168, -2]]; }
  else { skirt = [up([-44, -640]), up([-80, -576]), up([-138, -505]), [-186, -150], [-208, -88], [-204, -22], [-180, -2], [-100, 3], [-20, 2], [60, 3], [112, -2], [122, -40], [112, -130], up([88, -540]), up([66, -610]), up([52, -640])]; sTop = [up([-40, -632]), up([48, -632])]; sBot = [[-196, -6], [114, -6]]; }
  const sk = crPath(skirt); const skg = ctx.createLinearGradient(-140, 0, 180, 0); skg.addColorStop(0, C.skirtSh); skg.addColorStop(.22, C.skirt); skg.addColorStop(.5, C.skirtHi); skg.addColorStop(.72, C.skirt); skg.addColorStop(1, C.skirtSh);
  ctx.fillStyle = skg; ctx.fill(sk); shadeIn(ctx, sk, C.skirtSh, 16 * s, .55, [3 * s, -4 * s]);
  ctx.save(); ctx.clip(sk);
  for (let i = 0; i < 9; i++) { const u = (i + .5) / 9, a = L2(sTop[0], sTop[1], u), b = L2(sBot[0], sBot[1], Math.pow(u, 1.05)), sh = i % 2 ? C.skirtSh : C.skirtHi; ctx.globalAlpha = i % 2 ? .16 : .2; ctx.strokeStyle = sh; ctx.lineWidth = 10 + 8 * Math.sin(i * 1.3) ** 2; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(lerp(a[0], b[0], .55) + 5, lerp(a[1], b[1], .55), b[0], b[1]); ctx.stroke(); }
  ctx.globalAlpha = .9;
  for (let i = 0; i < 34; i++) { const x = lerp(-130, 170, M.hash(i, 21)), y = lerp(-600 + drop, -40, M.hash(i, 22)); ctx.strokeStyle = 'rgba(235,160,130,.16)'; ctx.lineWidth = .6; ctx.beginPath(); ctx.arc(x, y, 4.5, .3, TAU * .75); ctx.stroke(); ctx.beginPath(); ctx.arc(x + 5.5, y - 3, 2.2, 0, TAU); ctx.stroke(); }   // 暗花（折枝小团花）
  // 裙摆的一道深色压边
  brush(ctx, skirt.slice(6, 15).map(p => [p[0], p[1] - 9]), 6, 'rgba(90,25,18,.35)', { a: .6, b: .6 });
  ctx.restore();
  for (let i = 0; i < 7; i++) { const u = (i + .6) / 7.4, a = L2(sTop[0], sTop[1], u), b = L2(sBot[0], sBot[1], Math.pow(u, 1.05)), m = L2(a, b, .55), len = .55 + .45 * Math.sin(i * 2.3 + 1) ** 2;
    brush(ctx, [a, add(m, [Math.sin(i * 2.1) * 7, 0]), L2(a, b, len)], .8 + .3 * Math.sin(i * 1.7) ** 2, 'rgba(50,14,10,.8)', { a: .15, b: .2, sw: .3 }); }
  brush(ctx, skirt.slice(0, 7), 1.05, INK, { a: .4, b: .2 }); brush(ctx, skirt.slice(-7), 1.05, INK, { a: .2, b: .4 });
  brush(ctx, skirt.slice(5, 16), .95, INK, { a: .3, b: .3 });
  if (K < .5) for (const [x, y] of [[-50, 2], [10, 4]]) { const pth = crPath([[x - 13, y - 1], [x - 16, y - 8], [x - 7, y - 12], [x + 7, y - 7], [x + 9, y]]); ctx.fillStyle = C.shoe; ctx.fill(pth); brush(ctx, [[x - 16, y - 7], [x - 7, y - 12], [x + 7, y - 7]], .8, INK); ctx.fillStyle = C.gold; ctx.beginPath(); ctx.arc(x - 11, y - 8, 1.8, 0, TAU); ctx.fill(); }
  // —— 腰带垂带
  for (const [ch, w] of [[sashA, 17], [sashB, 14]]) ribbon(ctx, ch, w, C.sash, C.sashSh, { turns: 1.2, twist: .4, lw: .7 });
  // —— 脖子（先画，让衣领压住）
  const hd0 = P.head || {}, headX = (g) => { g.translate(headC[0], headC[1]); g.rotate((hd0.tilt || 0) * .35 + lean * .4); };
  ctx.save(); headX(ctx); MZ.drawNeck(ctx, {}, C, s, MZ.SPEC.her); ctx.restore();
  // —— 上身（短襦）
  const torso = [[-9, -798], [-28, -786], [-45, -764], [-52, -735], [-49, -700], [-45, -664], [-49, -616], [-8, -608], [36, -611], [55, -616], [51, -664], [55, -700], [58, -735], [55, -757], [40, -782], [22, -800]].map(up);
  const tp = crPath(torso); const tg = ctx.createLinearGradient(-50, 0, 60, 0); tg.addColorStop(0, C.jacketSh); tg.addColorStop(.35, C.jacket); tg.addColorStop(1, C.jacket);
  ctx.fillStyle = tg; ctx.fill(tp); shadeIn(ctx, tp, C.jacketSh, 10 * s, .75, [-2 * s, 2 * s]);
  ctx.save(); ctx.clip(tp); for (let i = 0; i < 4; i++) brush(ctx, [up([-34 + i * 20, -706]), up([-31 + i * 20, -666]), up([-30 + i * 22, -620])], .6, 'rgba(120,135,140,.5)', { a: .2, b: .6 }); ctx.restore();
  brush(ctx, [torso[15], torso[0]], .9, INK, { a: .5, b: .5 }); brush(ctx, torso.slice(5, 11), .9, INK, { a: .3, b: .3 });
  // 腰带
  const sashP = [up([-50, -652]), up([0, -656]), up([55, -650]), up([55, -627]), up([0, -629]), up([-50, -627])];
  const sash = crPath(sashP); ctx.fillStyle = C.sash; ctx.fill(sash); shadeIn(ctx, sash, C.sashSh, 4 * s, .8); brush(ctx, sashP.slice(0, 3), .8, INK); brush(ctx, sashP.slice(3), .8, INK);
  const kn = [up([-6, -647]), up([8, -651]), up([13, -639]), up([6, -627]), up([-7, -629])], knot = crPath(kn); ctx.fillStyle = C.sash; ctx.fill(knot); shadeIn(ctx, knot, C.sashSh, 3 * s, 1); brush(ctx, kn, .7, INK, { closed: true });
  // 交领（右衽）：里衣白领、远侧领、近侧领压上
  brush(ctx, [up([-9, -792]), up([-1, -768]), up([5, -744])], 6, C.inner, { a: 1, b: .6 });
  collarBand(ctx, [up([-11, -793]), up([-4, -772]), up([2, -750])], 10, C, s);
  collarBand(ctx, [up([21, -797]), up([9, -764]), up([-12, -722]), up([-32, -688]), up([-45, -668])], 11.5, C, s);
  // —— 头
  const hd = P.head || {};
  ctx.save(); ctx.translate(headC[0], headC[1] + 40); ctx.rotate((hd.tilt || 0) - (hd.nod || 0) * .09 + lean * .4); ctx.translate(0, -40);   // 低头抬头：绕脖子根转，不拉长脖子
  const hs = { open: P.open ?? 1, gx: P.gx || 0, gy: P.gy || 0, expr: P.expr || {}, pinSwing: Math.sin(t * 2.1) * .25 + (hd.tilt || 0) * 2, noNeck: true };
  MZ.drawBun(ctx, hs, C, s); MZ.drawHead(ctx, hs, C, s);
  ctx.restore();
  // 近鬓一缕（从耳前垂到肩）
  const lk = [up([30, -905]), up([35, -885]), ...lockN.slice(1)];
  ribbon(ctx, lk, 5, C.hair, null, { turns: .3, taper: true }); brush(ctx, lk, .45, 'rgba(110,128,150,.4)', { a: .4, b: .1 });
  // —— 近手、近袖
  if (P.hold && P.holdDraw) P.holdDraw(ctx, L2(wrF, wrN, .5), s);
  const slN = sleeve(shN, elN, wrN, { D: aN.D ?? 128, side: 1, sway: [14 * M.noise(t * .7, 4), 0] });
  if (!aN.hide) handAt(wrN, slN.ff, aN.ha, aN.hand, aN.back, aN.flip);
  drawSleeve(ctx, slN, C, s);
  // —— 披帛前面垂下的两端
  if (sF) { ribbon(ctx, sF, 30, C.shawl, C.shawlLine, { turns: 2.4, twist: .3, lw: .7 }); ribbon(ctx, sN, 30, C.shawl, C.shawlLine, { turns: 2.0, twist: 1.1, lw: .7 }); }
  ctx.restore();
};
MZ.sleeveOf = (S, E, Wr, o) => sleeve(S, E, Wr, o); MZ.drawSleeveOf = (ctx, sl, C, s) => drawSleeve(ctx, sl, C, s);
function drawSleeve(ctx, sl, C, s) {
  const p = crPath(sl.pts); const g = ctx.createLinearGradient(sl.top[0][0], sl.top[0][1], sl.bottom[2][0], sl.bottom[2][1]); g.addColorStop(0, C.jacket); g.addColorStop(1, C.jacketSh);
  ctx.fillStyle = g; ctx.fill(p); shadeIn(ctx, p, C.jacketSh, 10 * s, .8, [-2 * s, 3 * s]);
  ctx.save(); ctx.clip(p); for (let i = 0; i < 4; i++) { const u = .2 + i * .2, a = L2(sl.top[2], sl.top[4], u * .8), b = L2(sl.bottom[3], sl.bottom[1], u); brush(ctx, [a, L2(a, b, .55), b], .6, 'rgba(110,125,130,.6)', { a: .2, b: .5 }); } ctx.restore();
  brush(ctx, sl.top, .95, INK, { a: .4, b: .8 }); brush(ctx, sl.bottom, .95, INK, { a: .8, b: .3 });
  const mid = add(L2(sl.cuffTop, sl.cuffBot, .5), sl.ff, 5);
  const lin = crPath([sl.cuffTop, mid, sl.cuffBot, add(L2(sl.cuffTop, sl.cuffBot, .5), sl.ff, -8)]); ctx.fillStyle = '#cfc6bc'; ctx.fill(lin);
  brush(ctx, [sl.cuffTop, mid, sl.cuffBot], 8, C.collar, { a: .8, b: .8 }); brush(ctx, [sl.cuffTop, mid, sl.cuffBot], .7, C.gold, { a: 1, b: 1 });
  brush(ctx, [add(sl.cuffTop, sl.ff, -4), add(mid, sl.ff, -4), add(sl.cuffBot, sl.ff, -4)], .8, INK, { a: .6, b: .6 });
}
})();

// ---------- 他：四分之三侧面朝画面左（书生 / 出家后）----------
(() => {
const { crPath, crSample, brush, shadeIn, glow, ellGlow, rot, L2, add, lerp, clamp } = MZ.F, TAU = Math.PI * 2, INK = '#221a17';
const nrm = (v) => { const d = Math.hypot(v[0], v[1]) || 1; return [v[0] / d, v[1] / d]; }, sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
MZ.him = (ctx, P, M, t = M.t) => {
  const C = MZ.COS[P.costume || 'man'], s = P.s, monk = !!C.shaved; MZ.F.setLK(s);
  const PA = (tt) => (P.sim && P.sim.poseAt ? P.sim.poseAt(tt) : P);
  const W = (tt) => { const w = PA(tt).wind || P.wind || [60, 0]; return [w[0] * (1 + .35 * M.noise(tt * .6, 13)), w[1] || 0]; };
  const key = (P.sim && P.sim.key) || 'him', T0 = (P.sim && P.sim.t0 != null) ? P.sim.t0 : t - 3;
  ctx.save(); ctx.translate(P.x, P.y); ctx.scale(s * (P.flip ? -1 : 1), s); if (P.alpha != null) ctx.globalAlpha *= P.alpha;
  const lean = P.lean || 0, up = (p) => rot(p, lean, [0, -560]), at = (tt, f) => rot(f, PA(tt).lean || 0, [0, -560]);
  const shF = up([-60, -746]), shN = up([62, -740]);
  const aF = P.armF || {}, aN = P.armN || {};
  const elF = up(aF.el || [-74, -610]), wrF = up(aF.wr || [-62, -486]), elN = up(aN.el || [82, -604]), wrN = up(aN.wr || [70, -478]);
  const headC = up([-2, -870]), HS = .97;
  // 发带两尾（书生）
  const rb1 = !monk ? MZ.chain(M, key + ':r1', T0, t, (tt) => at(tt, [36, -954]), 8, 18, { wind: W, flutter: 1.0, seed: 11, damp: .975, bend: .2, dir0: [.5, .87] }) : null;
  const rb2 = !monk ? MZ.chain(M, key + ':r2', T0, t, (tt) => at(tt, [33, -950]), 7, 18, { wind: W, flutter: 1.0, seed: 12, damp: .975, bend: .2, dir0: [.4, .9] }) : null;
  if (rb1) { MZ.ribbon(ctx, [up([36, -954]), ...rb1.slice(1)], 9, C.ribbon, C.ribbonSh, { turns: 1.6, twist: .5, lw: .6 }); MZ.ribbon(ctx, [up([33, -950]), ...rb2.slice(1)], 8, C.ribbon, C.ribbonSh, { turns: 1.3, twist: 1.2, lw: .6 }); }
  // 斗笠（背在背后）、包袱
  if (!monk && P.hat !== false) {
    ctx.save(); const hc = up([46, -700]); ctx.translate(hc[0], hc[1]); ctx.rotate(-.35 + lean);
    const hat = new Path2D(); hat.ellipse(0, 0, 128, 112, 0, 0, TAU); const hg = ctx.createRadialGradient(-20, -20, 10, 0, 0, 130); hg.addColorStop(0, '#e2c58b'); hg.addColorStop(.6, C.hat); hg.addColorStop(1, C.hatSh);
    ctx.fillStyle = hg; ctx.fill(hat); ctx.save(); ctx.clip(hat);
    for (let r = 12; r < 130; r += 9) { ctx.strokeStyle = 'rgba(110,80,40,.45)'; ctx.lineWidth = .8; ctx.beginPath(); ctx.ellipse(0, 0, r, r * .875, 0, 0, TAU); ctx.stroke(); }
    for (let k = 0; k < 48; k++) { const a = k / 48 * TAU; ctx.strokeStyle = 'rgba(120,90,45,.35)'; ctx.lineWidth = .6; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 9); ctx.lineTo(Math.cos(a) * 128, Math.sin(a) * 112); ctx.stroke(); }
    shadeIn(ctx, hat, C.hatSh, 14 * s, .7); ctx.restore();
    ctx.strokeStyle = INK; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.ellipse(0, 0, 128, 112, 0, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.ellipse(0, 0, 122, 106, 0, 0, TAU); ctx.lineWidth = .6; ctx.stroke();
    ctx.restore();
    const bp = [up([-10, -730]), up([40, -742]), up([84, -712]), up([96, -650]), up([70, -610]), up([16, -618]), up([-8, -660])], bdl = crPath(bp);
    ctx.fillStyle = C.bundle; ctx.fill(bdl); shadeIn(ctx, bdl, C.bundleSh, 10 * s, .8); ctx.save(); ctx.clip(bdl); for (let i = 0; i < 4; i++) brush(ctx, [up([10 + i * 18, -730]), up([24 + i * 16, -680]), up([20 + i * 18, -620])], .7, 'rgba(20,30,50,.5)'); ctx.restore(); brush(ctx, bp, .95, INK, { closed: true });
  }
  // 远袖
  const sleeve = (S, E, Wr, o) => MZ.sleeveOf(S, E, Wr, o), drawSleeve = (sl) => MZ.drawSleeveOf(ctx, sl, { jacket: C.robe, jacketSh: C.robeSh, collar: C.collar, gold: C.robeHi }, s);
  const handAt = (wr, ff, a, shape, back, flipH) => { ctx.save(); ctx.translate(wr[0], wr[1]); ctx.rotate(Math.atan2(ff[1], ff[0]) - Math.PI / 2 + (a || 0)); if (flipH) ctx.scale(-1, 1); ctx.scale(1.12, 1.12); MZ.drawHand(ctx, shape || 'relax', C, s, { back, lotus: P.lotus }); ctx.restore(); };
  const slF = sleeve(shF, elF, wrF, { D: aF.D ?? 80, wc: 66, side: -1, sway: [10 * M.noise(t * .8, 19), 0] });
  if (!aF.hide) handAt(wrF, slF.ff, aF.ha, aF.hand, aF.back, aF.flip);
  drawSleeve(slF);
  // 袍（上身 + 下摆一体）
  const robe = [[-12, -784], [-36, -772], [-58, -748], [-64, -712], [-60, -650], [-56, -580], [-66, -460], [-84, -300], [-100, -140], [-110, -42], [-80, -34], [-30, -40], [20, -36], [70, -42], [118, -38], [112, -150], [96, -300], [80, -460], [66, -580], [64, -650], [68, -712], [66, -742], [44, -772], [22, -786]].map((p, i) => i > 5 && i < 19 ? p : up(p));
  const rp = crPath(robe), rg = ctx.createLinearGradient(-90, 0, 110, 0); rg.addColorStop(0, C.robeSh); rg.addColorStop(.3, C.robe); rg.addColorStop(.6, C.robeHi); rg.addColorStop(1, C.robeSh);
  // 裤脚和鞋
  for (const [x, y] of [[-38, -2], [32, 0]]) { const tr = crPath([[x - 16, -46], [x + 16, -46], [x + 14, y - 12], [x - 14, y - 12]]); ctx.fillStyle = C.trouser; ctx.fill(tr); brush(ctx, [[x - 16, -46], [x - 14, y - 12]], .8, INK); brush(ctx, [[x + 16, -46], [x + 14, y - 12]], .8, INK);
    const sh = crPath([[x - 22, y], [x - 20, y - 14], [x + 6, y - 16], [x + 20, y - 8], [x + 18, y]]); ctx.fillStyle = C.shoe; ctx.fill(sh); brush(ctx, [[x - 20, y - 14], [x + 6, y - 16], [x + 20, y - 8]], .8, '#000'); }
  ctx.fillStyle = rg; ctx.fill(rp); shadeIn(ctx, rp, C.robeSh, 14 * s, .7, [2 * s, 0]);
  ctx.save(); ctx.clip(rp);
  for (let i = 0; i < 6; i++) { const u = (i + .5) / 6, a = L2(up([-50, -570]), up([60, -570]), u), b = L2([-104, -40], [114, -40], u); ctx.globalAlpha = .16; ctx.strokeStyle = i % 2 ? C.robeSh : C.robeHi; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.quadraticCurveTo(lerp(a[0], b[0], .5), lerp(a[1], b[1], .5), b[0], b[1]); ctx.stroke(); }
  ctx.globalAlpha = 1; ctx.restore();
  for (let i = 0; i < 5; i++) { const u = (i + .7) / 5.6, a = L2(up([-52, -560]), up([62, -560]), u), b = L2([-104, -42], [114, -42], u); brush(ctx, [a, L2(a, b, .5), L2(a, b, .7 + .3 * Math.sin(i * 2.3) ** 2)], .8, 'rgba(10,25,35,.7)', { a: .15, b: .2 }); }
  brush(ctx, robe.slice(0, 11), 1.05, INK, { a: .4, b: .2 }); brush(ctx, robe.slice(-10), 1.05, INK, { a: .2, b: .4 }); brush(ctx, robe.slice(9, 16), .95, INK, { a: .3, b: .3 });
  // 袈裟（出家后）：从左肩（近侧）斜披过胸到右腰，垂到小腿；田相格（一条条长方补块，细金缝线）；胸前一只袈裟环
  if (monk) { const kp = [up([26, -786]), up([60, -756]), up([72, -690]), up([76, -560]), [78, -420], [70, -300], [10, -312], [-46, -350], [-76, -400], up([-70, -500]), up([-60, -600]), up([-40, -680]), up([-6, -740])], ks = crPath(kp);
    const kg = ctx.createLinearGradient(-70, 0, 80, 0); kg.addColorStop(0, C.kasayaSh); kg.addColorStop(.45, C.kasaya); kg.addColorStop(1, C.kasayaSh);
    ctx.fillStyle = kg; ctx.fill(ks); shadeIn(ctx, ks, C.kasayaSh, 10 * s, .8); ctx.save(); ctx.clip(ks);
    const ang = -.62, ca = Math.cos(ang), sa = Math.sin(ang);
    for (let i = -6; i <= 6; i++) for (let j = -6; j <= 7; j++) {   // 补块：斜着排的长方块，每块一圈缝线
      const cx = i * 34 + (j % 2) * 17, cy = j * 62, x = 10 + cx * ca - cy * sa, y = -560 + cx * sa + cy * ca;
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang); ctx.strokeStyle = 'rgba(230,180,100,.55)'; ctx.lineWidth = .8; ctx.strokeRect(-15, -29, 30, 58);
      ctx.fillStyle = `rgba(${i % 2 ? '120,30,22' : '170,60,45'},.16)`; ctx.fillRect(-15, -29, 30, 58); ctx.restore(); }
    ctx.restore(); brush(ctx, kp, 1, INK, { closed: true, per: 6 });
    for (let k = 0; k < 7; k++) brush(ctx, [up([-50 + k * 18, -650 + k * 14]), [-40 + k * 18, -470 + k * 10], [-30 + k * 16, -330 + k * 4]], .7, 'rgba(60,15,10,.6)', { a: .2, b: .3 });
    const rg = up([20, -730]); ctx.strokeStyle = '#d4a94a'; ctx.lineWidth = 2.4; ctx.beginPath(); ctx.arc(rg[0], rg[1], 7, 0, TAU); ctx.stroke(); ctx.strokeStyle = '#7a5418'; ctx.lineWidth = .6; ctx.stroke(); }
  // 腰带
  const bl = [up([-58, -586]), up([2, -590]), up([66, -584]), up([66, -562]), up([2, -566]), up([-58, -562])], bt = crPath(bl); ctx.fillStyle = C.belt; ctx.fill(bt); shadeIn(ctx, bt, C.beltSh, 3 * s, .8); brush(ctx, bl.slice(0, 3), .8, INK); brush(ctx, bl.slice(3), .8, INK);
  // 交领（脖子先画）
  { const hd0 = P.head || {}; ctx.save(); ctx.translate(headC[0], headC[1]); ctx.rotate((hd0.tilt || 0) * .35 + lean * .4); ctx.scale(HS, HS); MZ.drawNeck(ctx, {}, C, s * HS, MZ.SPEC.him); ctx.restore(); }
  brush(ctx, [up([-10, -784]), up([-1, -758]), up([6, -730])], 6, C.inner, { a: 1, b: .6 });
  const band = (line, w) => { const q = crSample(line, false, 10), n = q.length, Lf = [], Rt = []; for (let i = 0; i < n; i++) { const d = nrm(sub(q[Math.min(n - 1, i + 1)], q[Math.max(0, i - 1)])); Lf.push([q[i][0] - d[1] * w / 2, q[i][1] + d[0] * w / 2]); Rt.push([q[i][0] + d[1] * w / 2, q[i][1] - d[0] * w / 2]); }
    const pp = new Path2D(); pp.moveTo(Lf[0][0], Lf[0][1]); for (const v of Lf) pp.lineTo(v[0], v[1]); for (let i = n - 1; i >= 0; i--) pp.lineTo(Rt[i][0], Rt[i][1]); pp.closePath(); ctx.fillStyle = C.collar; ctx.fill(pp); shadeIn(ctx, pp, C.collarSh, 3 * s, .7); brush(ctx, Lf, .8, INK, { raw: true }); brush(ctx, Rt, .8, INK, { raw: true }); };
  band([up([-12, -785]), up([-5, -762]), up([1, -740])], 11); band([up([23, -788]), up([10, -752]), up([-14, -706]), up([-36, -660]), up([-50, -600])], 13);
  // 包袱带（斜挎过胸）
  if (!monk && P.hat !== false) { brush(ctx, [up([46, -760]), up([10, -716]), up([-30, -660]), up([-56, -612])], 9, C.bundle, { a: 1, b: 1 }); brush(ctx, [up([46, -760]), up([10, -716]), up([-30, -660]), up([-56, -612])], .8, INK, { a: .5, b: .5 }); }
  // 念珠（出家后，挂在胸前）
  if (monk && P.beads !== false) { const n = 26; for (let i = 0; i < n; i++) { const u = i / (n - 1), p = up([lerp(-30, 40, u) + Math.sin(u * Math.PI) * -6, -770 + Math.sin(u * Math.PI) * 120]); glow(ctx, p[0] - 1, p[1] - 1, 4.4, 'rgba(160,110,70,1)', 1, .5); ctx.fillStyle = C.beads; ctx.beginPath(); ctx.arc(p[0], p[1], 4, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,220,180,.5)'; ctx.beginPath(); ctx.arc(p[0] - 1.2, p[1] - 1.4, 1.1, 0, TAU); ctx.fill(); } }
  // 头（男：束髻 + 白发带；出家：光头）
  const hd = P.head || {};
  ctx.save(); ctx.translate(headC[0], headC[1] + 40); ctx.rotate((hd.tilt || 0) - (hd.nod || 0) * .09 + lean * .4); ctx.translate(0, -40); ctx.scale(HS, HS);
  if (!monk) { const kn = crPath([[2, -70], [-2, -84], [8, -98], [26, -100], [36, -88], [32, -72]]); ctx.fillStyle = C.hair; ctx.fill(kn); shadeIn(ctx, kn, 'rgba(70,88,110,.9)', 4 * s, .5); brush(ctx, [[2, -70], [-2, -84], [8, -98], [26, -100], [36, -88], [32, -72]], 1, INK, { closed: true });
    const rbn = crPath([[0, -80], [36, -84], [37, -76], [1, -72]]); ctx.fillStyle = C.ribbon; ctx.fill(rbn); shadeIn(ctx, rbn, C.ribbonSh, 2 * s, .8); brush(ctx, [[0, -80], [36, -84]], .7, INK); brush(ctx, [[1, -72], [37, -76]], .7, INK); }
  MZ.drawHead(ctx, { open: P.open ?? 1, gx: P.gx || 0, gy: P.gy || 0, expr: P.expr || {}, noNeck: true }, C, s * HS, MZ.SPEC.him);
  ctx.restore();
  // 近手、近袖
  const slN = sleeve(shN, elN, wrN, { D: aN.D ?? 86, wc: 68, side: 1, sway: [12 * M.noise(t * .7, 14), 0] });
  if (P.holdDraw) P.holdDraw(ctx, wrN, s);
  if (P.prayer != null) { const c = up([-46, -650]); ctx.save(); ctx.translate(c[0], c[1]); ctx.rotate(-.12 + lean); ctx.scale(1.1, 1.1); MZ.drawPrayer(ctx, C, s, P.prayer, P.lotus || 0); ctx.restore(); }
  else if (!aN.hide) handAt(wrN, slN.ff, aN.ha, aN.hand, aN.back, aN.flip);
  drawSleeve(slN);
  ctx.restore();
};
})();

// ---------- 纸莲花灯（2D，手里捧的、近景的那一盏；和 lantern3d.js 同一款）----------
(() => {
const { crPath, brush, shadeIn, glow, ellGlow, lerp, clamp } = MZ.F, TAU = Math.PI * 2;
// x, y = 灯底中心；R = 半径（单位）；tilt = 俯视程度 0..1；lit = 火光 0..1；o.t 时间（火苗跳）
MZ.lantern2D = (ctx, x, y, R, t, o = {}) => {
  const lit = o.lit ?? 1, tilt = o.tilt ?? .42, M = o.M, fl = M ? M.noise(t * 7.3, 2) : 0, fl2 = M ? M.noise(t * 11.1, 5) : 0;
  ctx.save(); ctx.translate(x, y);
  if (lit > 0) glow(ctx, 0, -R * .5, R * 3.2, `rgba(255,170,80,${.45 * lit})`, 1);   // 灯晕
  // 底座：一片翻边的荷叶
  const leaf = new Path2D(); leaf.ellipse(0, 0, R * 1.08, R * 1.08 * tilt, 0, 0, TAU);
  ctx.fillStyle = '#3f6b4c'; ctx.fill(leaf); shadeIn(ctx, leaf, '#1f3a28', 4, .8); ctx.strokeStyle = '#2a2018'; ctx.lineWidth = .8; ctx.stroke(leaf);
  for (let k = 0; k < 14; k++) { const a = k / 14 * TAU; brush(ctx, [[0, 0], [Math.cos(a) * R, Math.sin(a) * R * tilt]], .5, 'rgba(160,200,150,.35)', { a: .2, b: .6 }); }
  const petal = (ang, r, h, w, back, ring) => {   // 一片瓣：根在 (cos, sin*tilt)*r0，尖往上翘
    const c = Math.cos(ang), s = Math.sin(ang), bx = c * r * .45, by = s * r * .45 * tilt, tx = c * r * (1.02 - .12 * ring), ty = s * r * tilt - h, side = [-s, c * tilt];
    const pts = [[bx, by], [lerp(bx, tx, .45) + side[0] * w, lerp(by, ty, .45) + side[1] * w - h * .15], [tx, ty], [lerp(bx, tx, .45) - side[0] * w, lerp(by, ty, .45) - side[1] * w - h * .15]];
    const p = crPath(pts), g = ctx.createLinearGradient(bx, by, tx, ty), inner = back ? 1 : .55;
    g.addColorStop(0, `rgba(255,${Math.round(lerp(236, 250, lit))},${Math.round(lerp(214, 200, lit))},1)`); g.addColorStop(.62, lit > .2 ? `rgba(255,${Math.round(214 + 20 * inner)},190,1)` : '#f3e6e0'); g.addColorStop(1, '#e8a0ac');
    ctx.fillStyle = g; ctx.fill(p);
    if (lit > 0) { ctx.save(); ctx.clip(p); ctx.globalCompositeOperation = 'lighter'; glow(ctx, 0, -R * .3, R * 1.3, `rgba(255,150,60,${(back ? .55 : .32) * lit})`, 1); ctx.restore(); }
    ctx.save(); ctx.clip(p); for (let i = 0; i < 6; i++) brush(ctx, [[bx, by], [lerp(bx, tx, .5) + side[0] * w * (i / 3 - .8), lerp(by, ty, .5) - h * .1], [tx, ty]], .35, 'rgba(200,120,110,.28)', { a: .5, b: .2 }); ctx.restore();   // 瓣脉（宣纸纤维）
    brush(ctx, [...pts, pts[0]], .55, '#b88a3a', { a: .8, b: .8 });   // 描金细边
  };
  const rings = [[8, R * .98, R * .5, R * .24, 0], [7, R * .78, R * .66, R * .2, .4], [6, R * .56, R * .74, R * .16, .8]], back = [], front = [];
  rings.forEach(([n, r, h, w, off], ri) => { for (let i = 0; i < n; i++) { const a = (i + off) / n * TAU + .2, item = [a, r, h, w, ri]; (Math.sin(a) < 0 ? back : front).push(item); } });
  back.sort((a, b) => a[4] - b[4]).forEach(([a, r, h, w, ri]) => petal(a, r, h, w, true, ri));
  // 烛和火苗
  const ch = R * .5, cw = R * .13; ctx.fillStyle = '#b8322a'; ctx.fillRect(-cw / 2, -ch, cw, ch * .95); ctx.fillStyle = 'rgba(255,200,170,.5)'; ctx.fillRect(-cw / 2, -ch, cw * .3, ch * .95);
  if (lit > 0) { const fh = R * (.42 + .06 * fl) * lit, fx = R * .03 * fl2; ctx.save(); ctx.translate(0, -ch);
    glow(ctx, 0, -fh * .45, fh * 1.6, `rgba(255,190,100,${.8 * lit})`, 1, .1);
    const f = new Path2D(); f.moveTo(0, 0); f.bezierCurveTo(fh * .32, -fh * .25, fh * .18 + fx, -fh * .7, fx * 1.6, -fh); f.bezierCurveTo(-fh * .2 + fx, -fh * .7, -fh * .32, -fh * .25, 0, 0);
    const fg = ctx.createLinearGradient(0, 0, 0, -fh); fg.addColorStop(0, 'rgba(255,255,240,1)'); fg.addColorStop(.5, 'rgba(255,220,130,1)'); fg.addColorStop(1, 'rgba(255,120,40,.2)'); ctx.fillStyle = fg; ctx.fill(f); ctx.restore(); }
  front.sort((a, b) => b[4] - a[4]).forEach(([a, r, h, w, ri]) => petal(a, r, h, w, false, ri));
  ctx.restore();
};
// ---------- 给 2D 人物打光：夜里整体压暗，灯火暖照，月光勾边 ----------
// draw(g)：在一张透明层上画人物；o.amb 环境光颜色（乘），o.lights=[{x,y,r,col:[r,g,b],k}]（加），o.rim={dx,dy,col,k}（边光）
MZ.relight = (ctx, M, draw, o = {}) => {
  const A = M.layer('fig'), a = A.getContext('2d'); a.save(); M.resetTransform(a); a.clearRect(0, 0, M.W, M.H); draw(a); a.restore();
  const B = M.layer('figL'), b = B.getContext('2d');
  const tinted = (col, mask) => { b.save(); M.resetTransform(b); b.globalCompositeOperation = 'copy'; b.drawImage(A, 0, 0, M.W, M.H); b.globalCompositeOperation = 'multiply'; b.fillStyle = col; b.fillRect(0, 0, M.W, M.H); b.globalCompositeOperation = 'destination-in'; b.drawImage(A, 0, 0, M.W, M.H); if (mask) { b.globalCompositeOperation = 'destination-in'; mask(b); } b.restore(); return B; };
  const amb = o.amb || [1, 1, 1], rgb = (c, k = 1) => `rgb(${Math.round(Math.min(255, c[0] * 255 * k))},${Math.round(Math.min(255, c[1] * 255 * k))},${Math.round(Math.min(255, c[2] * 255 * k))})`;
  ctx.save(); M.resetTransform(ctx); if (o.alpha != null) ctx.globalAlpha = o.alpha;
  ctx.drawImage(tinted(rgb(amb)), 0, 0, M.W, M.H);
  for (const L of o.lights || []) {   // 每盏灯：人物 × 灯色，按距离衰减，加上去
    tinted(rgb(L.col, L.k ?? 1), (g) => { const gr = g.createRadialGradient(L.x, L.y, 0, L.x, L.y, L.r); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(.35, 'rgba(0,0,0,.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, M.W, M.H); });
    ctx.globalCompositeOperation = 'lighter'; ctx.drawImage(B, 0, 0, M.W, M.H); ctx.globalCompositeOperation = 'source-over';
  }
  if (o.rim) { const r = o.rim; b.save(); M.resetTransform(b); b.globalCompositeOperation = 'copy'; b.drawImage(A, 0, 0, M.W, M.H); b.globalCompositeOperation = 'destination-out'; b.drawImage(A, r.dx, r.dy, M.W, M.H); b.globalCompositeOperation = 'source-in'; b.fillStyle = rgb(r.col); b.fillRect(0, 0, M.W, M.H);
    b.globalCompositeOperation = 'destination-in'; b.drawImage(A, 0, 0, M.W, M.H); b.restore();   // 只留在人物里面（往里收的一道光，不是外面一圈白边）
    ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (o.alpha ?? 1) * (r.k ?? .45); ctx.filter = `blur(${r.blur ?? 2}px)`; ctx.drawImage(B, 0, 0, M.W, M.H); ctx.filter = 'none'; ctx.globalCompositeOperation = 'source-over'; }
  ctx.restore();
  return A;
};
// 水面倒影：把人物层上下翻到 waterY 下面，横向按行抖、越远越淡
MZ.reflect = (ctx, M, layer, waterY, o = {}) => {
  const k = o.k ?? .35, t = o.t ?? M.t, rows = 90, h = M.H - waterY;
  ctx.save(); M.resetTransform(ctx);
  for (let i = 0; i < rows; i++) { const y0 = waterY + i * h / rows, src = waterY - (i + 1) * h / rows, dx = Math.sin(i * .7 + t * 2.1) * (1 + i * .06) * (o.wob ?? 2.2);
    ctx.globalAlpha = k * (1 - i / rows) ** 1.4; ctx.save(); ctx.translate(dx, y0 + h / rows); ctx.scale(1, -1); ctx.drawImage(layer, 0, src * M.SC, layer.width, h / rows * M.SC, 0, 0, M.W, h / rows); ctx.restore(); }
  ctx.restore();
};
})();

// ---------- 他的背影（走远）：后脑发丝收进发髻、白发带两尾、背上斗笠、长衫背面；walk = 步伐相位（秒），0 = 站着 ----------
(() => {
const { crPath, crSample, brush, shadeIn, glow, ellGlow, rot, L2, add, lerp, clamp } = MZ.F, TAU = Math.PI * 2, INK = '#221a17';
MZ.himBack = (ctx, P, M, t = M.t) => {
  const C = MZ.COS[P.costume || 'man'], s = P.s, monk = !!C.shaved; MZ.F.setLK(s);
  const PA = (tt) => (P.sim && P.sim.poseAt ? P.sim.poseAt(tt) : P), key = (P.sim && P.sim.key) || 'himB', T0 = (P.sim && P.sim.t0 != null) ? P.sim.t0 : t - 3;
  const W = (tt) => { const w = PA(tt).wind || P.wind || [40, 0]; return [w[0] * (1 + .35 * M.noise(tt * .6, 23)), w[1] || 0]; };
  const wk = P.walk != null ? P.walk : 0, ph = wk * TAU * 1.7, bob = P.walk != null ? Math.abs(Math.sin(ph)) * -6 : 0, sway = P.walk != null ? Math.sin(ph) : 0;
  const bobAt = (tt) => { const pp = PA(tt); return pp.walk != null ? Math.abs(Math.sin(pp.walk * TAU * 1.7)) * -6 : 0; };
  ctx.save(); ctx.translate(P.x, P.y); ctx.scale(s * (P.flip ? -1 : 1), s); if (P.alpha != null) ctx.globalAlpha *= P.alpha;
  ctx.translate(0, bob);
  const HS = .97, head = [0, -872];
  // 发带两尾（模拟）
  const rb1 = !monk ? MZ.chain(M, key + ':r1', T0, t, (tt) => [4, -954 + bobAt(tt)], 9, 18, { wind: W, flutter: 1.1, seed: 31, damp: .975, bend: .2 }) : null;
  const rb2 = !monk ? MZ.chain(M, key + ':r2', T0, t, (tt) => [-2, -952 + bobAt(tt)], 8, 18, { wind: W, flutter: 1.1, seed: 32, damp: .975, bend: .2 }) : null;
  // 后颈（先画，让衣领压住）
  ctx.save(); ctx.translate(head[0], head[1]); ctx.scale(HS, HS);
  const neck = crPath([[-16, 40], [-18, 66], [-21, 90], [21, 90], [18, 66], [16, 40]]); ctx.fillStyle = C.skin; ctx.fill(neck); shadeIn(ctx, neck, C.skinSh, 6 * s, .8); brush(ctx, [[-16, 40], [-18, 66], [-21, 90]], .9, '#8d5b47', { a: .3, b: .05 }); brush(ctx, [[16, 40], [18, 66], [21, 90]], .9, '#8d5b47', { a: .3, b: .05 });
  ctx.restore();
  // 腿和鞋（走路时一前一后露出鞋跟）
  for (const [x, k] of [[-22, 1], [22, -1]]) { const lift = P.walk != null ? Math.max(0, Math.sin(ph) * k) * 14 : 0, y = -2 - lift; const sh = crPath([[x - 15, y], [x - 14, y - 12], [x + 14, y - 12], [x + 15, y]]); ctx.fillStyle = C.shoe; ctx.fill(sh); ctx.fillStyle = C.trouser; ctx.fillRect(x - 13, y - 44, 26, 32); brush(ctx, [[x - 13, y - 44], [x - 13, y - 12]], .8, INK); brush(ctx, [[x + 13, y - 44], [x + 13, y - 12]], .8, INK); }
  // 长衫背面（下摆随步子左右摆）
  const hem = sway * 10, robe = [[-16, -806], [-44, -784], [-66, -754], [-74, -700], [-70, -620], [-66, -560], [-74, -440], [-88, -280], [-100 + hem, -130], [-106 + hem, -42], [-50 + hem, -36], [0 + hem, -40], [50 + hem, -36], [106 + hem, -42], [100 + hem, -130], [88, -280], [74, -440], [66, -560], [70, -620], [74, -700], [66, -754], [44, -784], [16, -806]];
  const rp = crPath(robe), rg = ctx.createLinearGradient(-100, 0, 100, 0); rg.addColorStop(0, C.robeSh); rg.addColorStop(.35, C.robe); rg.addColorStop(.65, C.robeHi); rg.addColorStop(1, C.robeSh);
  ctx.fillStyle = rg; ctx.fill(rp); shadeIn(ctx, rp, C.robeSh, 14 * s, .7);
  for (let i = 0; i < 6; i++) { const u = (i + .5) / 6, a = L2([-60, -560], [60, -560], u), b = L2([-100 + hem, -42], [100 + hem, -42], u); brush(ctx, [a, L2(a, b, .5), L2(a, b, .75 + .25 * Math.sin(i * 2.1) ** 2)], .8, 'rgba(10,25,35,.65)', { a: .15, b: .2 }); }
  brush(ctx, [[0, -780], [0, -580]], .9, 'rgba(10,25,35,.6)', { a: .3, b: .5 });   // 背中缝
  brush(ctx, robe, 1.05, INK, { closed: true, per: 6 });
  const bl = [[-66, -588], [0, -592], [66, -588], [66, -566], [0, -570], [-66, -566]], bt = crPath(bl); ctx.fillStyle = C.belt; ctx.fill(bt); shadeIn(ctx, bt, C.beltSh, 3 * s, .8); brush(ctx, bl.slice(0, 3), .8, INK); brush(ctx, bl.slice(3), .8, INK);
  // 两袖（走路时前后摆，从背后看是左右两团）
  for (const k of [-1, 1]) { const sw = sway * k * 14, sl = [[k * 60, -754], [k * 82, -700], [k * 92 + sw * .3, -620], [k * 96 + sw, -520], [k * 80 + sw, -470], [k * 62 + sw * .5, -500], [k * 58, -620]];
    const p = crPath(k > 0 ? sl : sl.slice().reverse()); ctx.fillStyle = C.robe; ctx.fill(p); shadeIn(ctx, p, C.robeSh, 10 * s, .85); brush(ctx, sl, 1, INK, { closed: true }); }
  // 斗笠（背在背后，一根绳挂在脖子上）、包袱压在下面
  if (!monk && P.hat !== false) {
    const bp = [[-46, -700], [44, -706], [58, -640], [40, -600], [-36, -598], [-56, -640]], bd = crPath(bp); ctx.fillStyle = C.bundle; ctx.fill(bd); shadeIn(ctx, bd, C.bundleSh, 8 * s, .8); brush(ctx, bp, .9, INK, { closed: true });
    ctx.save(); ctx.translate(sway * 3, -640); ctx.rotate(sway * .04 + .06);
    const R0 = 104, hat = new Path2D(); hat.ellipse(0, 0, R0, R0 * .9, 0, 0, TAU); const hg = ctx.createRadialGradient(-16, -20, 8, 0, 0, R0 * 1.02); hg.addColorStop(0, '#e6cb92'); hg.addColorStop(.55, C.hat); hg.addColorStop(1, C.hatSh); ctx.fillStyle = hg; ctx.fill(hat);
    ctx.save(); ctx.clip(hat);   // 竹篾：一圈圈放射的篾条，每条有宽窄、深浅；外圈两道箍
    for (let k = 0; k < 72; k++) { const a = k / 72 * TAU + (k % 2) * .02, c = k % 3 ? 'rgba(120,88,44,.38)' : 'rgba(250,230,180,.25)'; brush(ctx, [[Math.cos(a) * 8, Math.sin(a) * 7], [Math.cos(a) * R0 * .55, Math.sin(a) * R0 * .5], [Math.cos(a) * R0, Math.sin(a) * R0 * .9]], k % 3 ? .9 : .6, c, { a: .2, b: 1 }); }
    for (let r = 14; r < R0; r += 6.5) { ctx.strokeStyle = `rgba(110,80,40,${.16 + .1 * ((r / 6.5) % 2)})`; ctx.lineWidth = .55; ctx.beginPath(); ctx.ellipse(0, 0, r, r * .9, 0, 0, TAU); ctx.stroke(); }
    shadeIn(ctx, hat, C.hatSh, 12 * s, .75); ctx.restore();
    ctx.strokeStyle = '#7a5a2e'; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(0, 0, R0 - 3, R0 * .9 - 3, 0, 0, TAU); ctx.stroke(); ctx.strokeStyle = INK; ctx.lineWidth = 1; ctx.stroke(hat); ctx.restore();
    brush(ctx, [[-24, -806], [-34, -760], [-12, -700]], 1.1, '#6b4a22', { a: 1, b: 1 }); brush(ctx, [[24, -806], [34, -760], [12, -700]], 1.1, '#6b4a22', { a: 1, b: 1 });   // 斗笠绳
  }
  // 后颈和后脑
  ctx.save(); ctx.translate(head[0], head[1]); ctx.scale(HS, HS);
  for (const k of [-1, 1]) { const ear = crPath([[k * 40, -8], [k * 47, -12], [k * 50, 2], [k * 46, 16], [k * 40, 14]]); ctx.fillStyle = C.skin; ctx.fill(ear); shadeIn(ctx, ear, C.skinSh, 3 * s, .9); brush(ctx, [[k * 40, -8], [k * 47, -12], [k * 50, 2], [k * 46, 16], [k * 40, 14]], .8, '#8d5b47'); }
  const back = [[-42, -30], [-44, -52], [-32, -70], [0, -78], [32, -70], [44, -52], [42, -30], [40, 0], [34, 30], [22, 44], [0, 48], [-22, 44], [-34, 30], [-40, 0]];
  const bk = crPath(back);
  if (monk) { ctx.fillStyle = C.skin; ctx.fill(bk); ctx.save(); ctx.clip(bk); ctx.fillStyle = 'rgba(105,125,130,.16)'; ctx.fill(bk); glow(ctx, -6, -50, 28, 'rgba(255,250,240,.9)', .4); shadeIn(ctx, bk, C.skinSh, 9 * s, .7); ctx.restore(); brush(ctx, back, 1, '#8d5b47', { closed: true }); }
  else {
    ctx.fillStyle = C.hair; ctx.fill(bk); shadeIn(ctx, bk, 'rgba(70,88,110,.9)', 5 * s, .45, [-2 * s, -2 * s]);
    ctx.save(); ctx.clip(bk); const NS = s > 1.8 ? 110 : 40;
    for (let i = 0; i < NS; i++) { const u = i / (NS - 1), a = lerp(-Math.PI * .95, -Math.PI * .05, u), p = [Math.cos(a) * 44, 46 + Math.sin(a + Math.PI) * -6], q = [Math.cos(a) * 14, -74];   // 从后发际往上梳向髻
      const lit = P.rimHair || 0, c = lit > 0 ? `rgba(${Math.round(lerp(110, 255, lit * u))},${Math.round(lerp(125, 190, lit * u))},${Math.round(lerp(145, 90, lit * u))},${.1 + .25 * lit * u * Math.sin(i * 2.7) ** 2 + .08 * Math.sin(i * 1.3) ** 2})` : `rgba(110,125,145,${.08 + .1 * Math.sin(i * 2.7) ** 2})`;
      brush(ctx, [p, add(L2(p, q, .45), [Math.sin(i) * 3, 0]), q], s > 1.8 ? .35 : .5, c, { a: .2, b: .05, sw: .4 }); }
    if (P.rimHair) { ctx.globalCompositeOperation = 'lighter'; ellGlow(ctx, 36, -10, 14, 60, .1, `rgba(255,170,80,1)`, .5 * P.rimHair); ellGlow(ctx, 20, -60, 30, 12, .5, `rgba(255,190,110,1)`, .35 * P.rimHair); ctx.globalCompositeOperation = 'source-over'; }
    ctx.restore(); brush(ctx, back, 1.0, INK, { closed: true });
    for (let i = 0; i < 12; i++) { const u = i / 11, p = [lerp(-30, 30, u), 44 + 4 * Math.sin(u * Math.PI)]; brush(ctx, [p, add(p, [Math.sin(i * 3) * 2, 7 + 3 * Math.sin(i)])], .5, 'rgba(20,16,22,.75)', { a: .8, b: .05 }); }   // 后颈碎发
    // 髻 + 白发带
    const kn = crPath([[-16, -70], [-20, -86], [-10, -100], [10, -100], [20, -86], [16, -70]]); ctx.fillStyle = C.hair; ctx.fill(kn); shadeIn(ctx, kn, 'rgba(70,88,110,.9)', 4 * s, .5); brush(ctx, [[-16, -70], [-20, -86], [-10, -100], [10, -100], [20, -86], [16, -70]], 1, INK, { closed: true });
    const rbn = crPath([[-19, -84], [19, -84], [19, -76], [-19, -76]]); ctx.fillStyle = C.ribbon; ctx.fill(rbn); shadeIn(ctx, rbn, C.ribbonSh, 2 * s, .8); brush(ctx, [[-19, -84], [19, -84]], .7, INK); brush(ctx, [[-19, -76], [19, -76]], .7, INK);
  }
  ctx.restore();
  if (rb1) { MZ.ribbon(ctx, [[4, -954], ...rb1.slice(1)], 9, C.ribbon, C.ribbonSh, { turns: 1.6, twist: .5, lw: .6 }); MZ.ribbon(ctx, [[-2, -952], ...rb2.slice(1)], 8, C.ribbon, C.ribbonSh, { turns: 1.3, twist: 1.2, lw: .6 }); }
  ctx.restore();
};
})();
