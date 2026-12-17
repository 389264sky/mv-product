// sheet.js —— 定妆表（临时镜头）：她、他（书生、出家）全身并排，脸，手
(() => {
const MZ = window.MZ;
MZ.S.sheet = (ctx, s, M) => {
  const W = M.W, H = M.H, t = s.t, page = t < 2 ? 1 : 2;
  const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#efe4cc'); bg.addColorStop(1, '#e2d3b4'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(120,90,50,.06)'; for (let i = 0; i < 400; i++) ctx.fillRect(M.hash(i, 1) * W, M.hash(i, 2) * H, 1 + M.hash(i, 3) * 3, 1);
  const lab = (txt, x, y, sz = 24) => { ctx.fillStyle = '#5a4630'; ctx.font = `${sz}px "ZCOOLKuaiLe"`; ctx.textAlign = 'center'; ctx.fillText(txt, x, y); };
  lab(page === 1 ? '《芒种》定妆表 · 一　全身' : '《芒种》定妆表 · 二　脸、表情、手、道具', W / 2, 52, 34);
  if (page === 1) {
    MZ.her(ctx, { x: 200, y: 1000, s: .86, wind: [70, 0], sim: { key: 'shH', t0: t - 4 }, armF: { el: [-60, -640], wr: [-40, -560], hand: 'relax', ha: .5 }, armN: { el: [72, -636], wr: [30, -586], hand: 'relax', ha: .9 } }, M, t);
    const kp = { x: 560, y: 1000, s: .86, ...MZ.herKneel({ shawl: false }), sim: { key: 'shKn', t0: t - 4 } }; kp.holdDraw = (g) => MZ.lantern2D(g, -116, -260, 50, t, { lit: 1, M }); kp.hold = true; MZ.her(ctx, kp, M, t);
    MZ.him(ctx, { x: 900, y: 1000, s: .9, wind: [70, 0], sim: { key: 'shM', t0: t - 4 }, armN: { el: [80, -612], wr: [40, -540], hand: 'relax', ha: .6 } }, M, t);
    MZ.himBack(ctx, { x: 1240, y: 1000, s: .9, walk: t, wind: [120, 0], sim: { key: 'shB', t0: t - 4, poseAt: (tt) => ({ walk: tt, wind: [120, 0] }) } }, M, t);
    MZ.him(ctx, { x: 1600, y: 1000, s: .9, costume: 'monk', wind: [40, 0], sim: { key: 'shK', t0: t - 4 }, prayer: 0, armF: { el: [-70, -612], wr: [-56, -610], hand: 'relax', hide: true, D: 90 }, armN: { el: [40, -606], wr: [-30, -640], hide: true, D: 96 } }, M, t);
    [['她（站）', 200], ['她（跪坐捧灯）', 560], ['他（书生）', 900], ['他（远行·背影）', 1240], ['他（出家）', 1600]].forEach(([n, x]) => lab(n, x, 1052));
    return;
  }
  const head = (x, y, sc, C, st, spec, name, bun) => { ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); const cl = new Path2D(); cl.rect(-90, -160, 180, 245); ctx.clip(cl);
    if (bun) MZ.drawBun(ctx, { pinSwing: 0 }, C, sc); MZ.drawNeck(ctx, {}, C, sc, spec); MZ.drawHead(ctx, { ...st, noNeck: true }, C, sc, spec);
    const fg = ctx.createLinearGradient(0, 50, 0, 86); fg.addColorStop(0, 'rgba(230,217,188,0)'); fg.addColorStop(1, 'rgba(230,217,188,1)'); ctx.fillStyle = fg; ctx.fillRect(-90, 50, 180, 36); ctx.restore(); lab(name, x, y + 190); };
  head(240, 330, 1.75, MZ.COS.young, { expr: {} }, MZ.SPEC.her, '她·平静', true);
  head(520, 330, 1.75, MZ.COS.young, { expr: { sad: 1, wet: .6, tear: .5 } }, MZ.SPEC.her, '她·含泪', true);
  head(800, 330, 1.75, MZ.COS.young, { open: .7, expr: { smile: 1 } }, MZ.SPEC.her, '她·来世的笑', true);
  head(1080, 330, 1.75, MZ.COS.old, { open: .8, expr: { sad: .3 } }, MZ.SPEC.her, '她·晚年', true);
  head(1360, 330, 1.75, MZ.COS.man, { expr: {} }, MZ.SPEC.him, '他·书生', false);
  head(1640, 330, 1.75, MZ.COS.monk, { open: 0, expr: {} }, MZ.SPEC.him, '他·出家（闭目）', false);
  ['relax', 'cup', 'open', 'fist', 'pinch'].forEach((h, i) => { const x = 180 + i * 190, y = 640; ctx.save(); ctx.translate(x, y); ctx.scale(1.9, 1.9); MZ.drawHand(ctx, h, MZ.COS.young, 1.9, { lotus: h === 'open' ? 1 : 0 }); ctx.restore(); lab(['手·放松', '手·捧', '手·掌心莲纹', '手·握拳', '手·捏簪'][i], x, 900); });
  [[0, '纸莲灯·未点'], [1, '纸莲灯·点亮']].forEach(([lit, nm], i) => { const x = 1160 + i * 230, y = 860; ctx.save(); ctx.translate(x, y); ctx.scale(1.7, 1.7); MZ.lantern2D(ctx, 0, 0, 50, t, { lit, M }); ctx.restore(); lab(nm, x, 960); });
  ctx.save(); ctx.translate(1660, 890); ctx.scale(1.6, 1.6); ctx.beginPath(); ctx.rect(-40, -150, 140, 120); ctx.clip(); MZ.drawBun(ctx, { pinSwing: 0 }, MZ.COS.young, 1.6); ctx.restore(); lab('金莲簪', 1700, 960);
};
MZ.S.river_test = MZ.S.river_test || ((ctx, s, M) => { ctx.fillStyle = '#111'; ctx.fillRect(0, 0, M.W, M.H); });   // 子代理在 world_river.js 里写真的
})();
// 跪坐捧灯的测试（夜里、灯火打光、水面倒影），时间槽 bar10 以后
MZ.herKneel = (o = {}) => ({ kneel: 1, lean: -.08, head: { tilt: -.16, nod: 1 }, open: .5, gy: 1, gx: -.4, wind: [40, 0], hold: true,
  armF: { el: [-74, -664], wr: [-128, -604], hand: 'relax', ha: -.6, back: true, D: 70 }, armN: { el: [14, -652], wr: [-92, -598], hand: 'relax', ha: .5, back: true, D: 80 }, ...o });
MZ.S.kneel_test = (ctx, s, M) => {
  const t = s.t, W = M.W, H = M.H;
  const sky = ctx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#0b1424'); sky.addColorStop(.62, '#1b2a3e'); sky.addColorStop(.63, '#0f1a28'); sky.addColorStop(1, '#070c14'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  const P = { x: 760, y: 700, s: .62, sim: { key: 'kt', t0: s.t0 }, ...MZ.herKneel() };
  const lp = [P.x + (-116) * P.s, P.y + (-600 + 312) * P.s];   // 灯焰的位置
  P.holdDraw = (g, at, sc) => MZ.lantern2D(g, -116, -572 + 312, 50, t, { lit: 1, M });
  const lay = MZ.relight(ctx, M, (g) => MZ.her(g, P, M, t), { amb: [.2, .24, .36], lights: [{ x: lp[0], y: lp[1], r: 300, col: [1.0, .6, .3], k: 1.1 }], rim: { dx: -3, dy: 2, col: [.55, .65, .85], k: .5 } });
  MZ.reflect(ctx, M, lay, P.y + 4, { k: .3 });
};
// 脸部大特写测试（t > 38）：黄昏逆光、花瓣
MZ.S._kneelTest = MZ.S.kneel_test;
MZ.S.kneel_test = (ctx, s, M) => {
  if (s.t >= 24 && s.t < 38.6 && MZ.prologueAt) return MZ.prologueAt(ctx, s, M, s.t - 24);   // 临时：在这个时段预演开场一镜
  if (s.t < 38) return MZ.S._kneelTest(ctx, s, M);
  const t = s.t, W = M.W, H = M.H, g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#f2b45e'); g.addColorStop(.5, '#d9733e'); g.addColorStop(1, '#5b3a4e'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  MZ.F.glow(ctx, 300, 260, 520, 'rgba(255,236,180,1)', .7);
  const P = { x: 1120, y: 3480, s: 3.6, wind: [80, -10], sim: { key: 'face', t0: s.t0 }, head: { tilt: .08, nod: -1.2 }, gx: -.6, gy: -.8, open: 1, expr: { sad: .3 }, armF: { hide: true }, armN: { hide: true }, shawl: false };
  MZ.relight(ctx, M, (c) => MZ.her(c, P, M, t), { amb: [.82, .74, .72], lights: [{ x: 300, y: 260, r: 1500, col: [.35, .22, .1], k: 1 }], rim: { dx: 5, dy: 3, col: [1, .75, .4], k: .35, blur: 3 } });
};
MZ.S._kt2 = MZ.S.kneel_test;
MZ.S.kneel_test = (ctx, s, M) => {
  if (!(s.t >= 38.6 && s.t < 39.5)) return MZ.S._kt2(ctx, s, M);
  const t = s.t, g = ctx.createLinearGradient(0, 0, 0, M.H); g.addColorStop(0, '#f0b260'); g.addColorStop(1, '#6a3a3a'); ctx.fillStyle = g; ctx.fillRect(0, 0, M.W, M.H);
  MZ.himBack(ctx, { x: 420, y: 1040, s: .95, walk: t, wind: [60, 0], sim: { key: 'hb1', t0: t - 3, poseAt: (tt) => ({ walk: tt, wind: [60, 0] }) } }, M, t);
  MZ.himBack(ctx, { x: 1300, y: 2900, s: 3.2, walk: t, wind: [60, 0], rimHair: 1, sim: { key: 'hb2', t0: t - 3, poseAt: (tt) => ({ walk: tt, wind: [60, 0] }) } }, M, t);
};
