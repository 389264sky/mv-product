// title.js —— 片名、演唱者与片头/片尾题记：站酷快乐体片名线条字（M.trace.title），片头（bar8–bar12.3）与片尾（bar84–end）附 LXGWWenKai 前后呼应短跋。
(() => {
const MZ = window.MZ = window.MZ || {};
const PROLOGUE = [
  { dt: 2.0, y: 528, col: '#f7dfa6', text: '芒种，有「收」，亦有「种」。' },
  { dt: 3.3, y: 594, col: '#f6f1e6', text: '那一夜，她点一盏纸莲灯，烧去旧信；' },
  { dt: 4.7, y: 660, col: '#ffe7b6', text: '纸灰升入夜空，故事便回到芒种黄昏——缘分被收割的那一天。' },
];
const EPILOGUE = [
  { dt: 2.2, y: 514, col: '#f7dfa6', text: '芒种，既「收」，也「种」。' },
  { dt: 3.4, y: 580, col: '#f6f1e6', text: '他入山寺断尘缘，此生相守就此收割；' },
  { dt: 4.7, y: 646, col: '#f6f1e6', text: '她曾不舍与不甘，却把思念年复一年种成满塘莲花。' },
  { dt: 6.0, y: 712, col: '#ffe7b6', text: '天亮时两盏灯并排漂远——把执念化作守候，便是她的释然。' },
];
const drawSpaced = (ctx, text, cx, y, track = 2.2) => {
  const gs = [...text], ws = gs.map((c) => ctx.measureText(c).width);
  const tot = ws.reduce((s, v) => s + v, 0) + Math.max(0, gs.length - 1) * track;
  let x = cx - tot / 2;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  for (let i = 0; i < gs.length; i++) {
    ctx.strokeText(gs[i], x, y);
    ctx.fillText(gs[i], x, y);
    x += ws[i] + track;
  }
};
const drawNote = (ctx, M, cx, ruleY, scrimY, scrimRx, scrimRy, lines, lt, a, inDelay) => {
  const epIn = M.ease.out2(M.clamp((lt - inDelay) / 1.1)), epA = a * epIn;
  if (epA <= .004) return;
  ctx.save();
  // 柔暗椭圆雾衬，确保黄昏亮云与晨雾水乡上文字依然清朗
  ctx.save(); ctx.globalAlpha = epA; ctx.translate(cx, scrimY); ctx.scale(scrimRx, scrimRy);
  const sg = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  sg.addColorStop(0, 'rgba(8,10,16,.58)'); sg.addColorStop(.55, 'rgba(8,10,16,.32)'); sg.addColorStop(1, 'rgba(8,10,16,0)');
  ctx.fillStyle = sg; ctx.fillRect(-1, -1, 2, 2); ctx.restore();
  // 一道细金隔线分隔片名署名与题记
  const ruleW = 220 * epIn;
  const lg = ctx.createLinearGradient(cx - ruleW, 0, cx + ruleW, 0);
  lg.addColorStop(0, 'rgba(247,216,138,0)'); lg.addColorStop(.5, `rgba(247,216,138,${(.68 * epA).toFixed(3)})`); lg.addColorStop(1, 'rgba(247,216,138,0)');
  ctx.strokeStyle = lg; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(cx - ruleW, ruleY); ctx.lineTo(cx + ruleW, ruleY); ctx.stroke();
  ctx.font = '36px "LXGWWenKai"';
  ctx.shadowColor = 'rgba(4,6,12,.85)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 2;
  ctx.strokeStyle = 'rgba(8,10,16,.38)'; ctx.lineWidth = 2.6; ctx.lineJoin = 'round';
  for (const L of lines) {
    const li = M.ease.out3(M.clamp((lt - L.dt) / 1.1)), la = a * li;
    if (la <= .004) continue;
    ctx.globalAlpha = la;
    ctx.fillStyle = L.col;
    drawSpaced(ctx, L.text, cx, L.y + (1 - li) * 10, 2.2);
  }
  ctx.restore();
};
MZ.drawTitle = (ctx, M) => {
  const t = M.t, TT = MZ.TITLE || [], sc = M.shot && M.shot().scene;
  for (const T of TT) {
    const t0 = M.ref(T.at), lt = t - t0, out = T.out != null ? M.ref(T.out) : t0 + 12, a = M.clamp(1 - (t - out) / .9) * M.clamp((lt + .12) / .12);
    if (lt < -.12 || a <= .002) continue;
    // 字后面一团很淡的暗晕：任何天色上金字都压得住（小酒一壶的意见：片名被背景光挡住）
    ctx.save(); ctx.globalAlpha = a * M.clamp(lt / .8) * .55; const g = ctx.createRadialGradient(T.x ?? 960, (T.y ?? 340) - 40, 30, T.x ?? 960, (T.y ?? 340) - 40, 420);
    g.addColorStop(0, 'rgba(10,8,14,.6)'); g.addColorStop(1, 'rgba(10,8,14,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, M.W, M.H); ctx.restore();
    M.trace.title(ctx, lt, a, { title: '芒种', artist: '赵方婧', x: T.x ?? 960, y: T.y ?? 340, size: T.size ?? 230, artistSize: 50, artistY: (T.y ?? 340) + 120 });
    const cx = T.x ?? 960;
    if (!/sheet|_test/.test(sc || '')) {
      if (T.prologue) drawNote(ctx, M, cx, 456, 594, 660, 175, PROLOGUE, lt, a, 1.6);
      if (T.epilogue) drawNote(ctx, M, cx, 442, 612, 640, 210, EPILOGUE, lt, a, 1.8);
    }
  }
};
})();
MZ.TITLE = [{ at: 'bar8', out: 'bar12.3', x: 960, y: 270, prologue: true }, { at: 'bar84', out: 'end-1.5s', x: 960, y: 255, epilogue: true }];
