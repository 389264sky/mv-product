// lyrics.js —— 右下角歌词（用户指定）：站酷快乐体，逐字擦亮。没唱到的字是半透明蛤粉白；唱到时一道暖金从字的左边擦到右边（擦的速度 = 这个字唱的长度），
// 前沿一点笔尖光。和声句（BACK）和主唱同时在屏：主句一行、和声小一号淡石绿排在下面一行，两行一起进、一起退（cues.json 写 early）。
(() => {
const MZ = window.MZ = window.MZ || {};
const LY = { px: 64, pxB: 50, x1: 1836, base: 1002, gapB: 64, font: 'ZCOOLKuaiLe', sp: .1 };
const BACK = { 13: 12, 15: 14, 18: 17, 20: 19, 39: 38, 41: 40, 44: 43, 46: 45 };   // 和声句 → 跟着的主句
const lay = (M) => {
  if (LY.L) return LY.L;
  const g = document.createElement('canvas').getContext('2d'), lines = M.song.lines, main = (n) => BACK[n] || n;
  const one = (L, px) => { g.font = `${px}px "${LY.font}"`; const out = []; let x = 0, ci = 0;
    for (const ch of L.text) { if (/\s/.test(ch)) { x += px * .42; continue; } const w = g.measureText(ch).width, c = L.chars[ci], t = c ? c.t : L.t0, nx = L.chars[ci + 1];
      const d = Math.min(1.5, Math.max(.12, (nx ? nx.t : Math.max(L.sung_end, t + .3)) - t)); out.push({ ch, x, w, t, d, i: ci }); x += w + px * LY.sp; ci++; }
    return { g: out, W: x - px * LY.sp }; };
  const groups = {};   // 主句号 → [主句, 和声句]
  for (const L of lines) (groups[main(L.n)] = groups[main(L.n)] || []).push(L);
  const keys = Object.keys(groups).map(Number).sort((a, b) => a - b), res = [];
  keys.forEach((k, gi) => {
    const G = groups[k], nextK = keys[gi + 1], nx = nextK ? groups[nextK][0] : null, last = G[G.length - 1];
    const lastC = Math.max(...G.map(L => { const o = one(L, L.n === k ? LY.px : LY.pxB); const q = o.g[o.g.length - 1]; return q.t + q.d; }));
    const show = Math.min(...G.map(L => L.t0)) - .3, hide = Math.max(lastC + .15, Math.min(Math.max(...G.map(L => L.sung_end)) + .6, nx ? nx.t0 - .3 : 1e9));
    const hideC = nx ? Math.min(hide, nx.t0 - .3 + .28) : hide;   // 下一句上屏 0.3 秒内一定走完（拖尾）
    G.forEach(L => { const isB = L.n !== k, px = isB ? LY.pxB : LY.px, o = one(L, px);
      res.push({ n: L.n, text: L.text, back: isB, px, glyphs: o.g, W: o.W, show, hide: Math.max(hideC, show + .5), two: G.length > 1 }); });
  });
  return (LY.L = res);
};
MZ.drawLyrics = (ctx, M) => {
  if (M.noLyrics || /sheet|_test/.test(M.shot().scene)) return;   // 定妆表、测试镜头不画歌词
  const t = M.t, E = M.ease, spans = lay(M);
  const act = spans.filter(S => t >= S.show && t <= S.hide); if (!act.length) return;
  // 右下角很淡的一层压暗（任何底上都看得清，全片一样）
  const vg = M.cached('lyrShade', 1000, 340, (g) => { g.translate(1000, 340); g.scale(1000 / 340, 1); const r = g.createRadialGradient(0, 0, 0, 0, 0, 340); r.addColorStop(0, 'rgba(6,5,10,.42)'); r.addColorStop(.5, 'rgba(6,5,10,.2)'); r.addColorStop(.85, 'rgba(6,5,10,.04)'); r.addColorStop(1, 'rgba(6,5,10,0)'); g.fillStyle = r; g.fillRect(-340, -340, 340, 340); }, true);
  ctx.drawImage(vg, M.W - 1000, M.H - 340, 1000, 340);
  for (const S of act) {
    const exK = E.in2(M.clamp((t - (S.hide - .3)) / .3)), x0 = LY.x1 - S.W, base = S.back ? LY.base + 6 : (S.two ? LY.base - LY.gapB + 6 : LY.base);
    let amax = 0;
    ctx.save(); ctx.font = `${S.px}px "${LY.font}"`; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    S.glyphs.forEach((G, j) => {
      const inK = E.out3(M.clamp((t - S.show - j * .03) / .32)), a = inK * (1 - exK); if (a <= .003) return;
      const p = M.clamp((t - G.t) / G.d), pe = E.inOut2(p), lift = 3 * E.out3(M.clamp((t - G.t) / .25)), x = x0 + G.x, y = base + (1 - inK) * 14 - exK * 22 - lift;
      ctx.globalAlpha = a; ctx.shadowColor = 'rgba(4,3,8,.7)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 2;
      ctx.fillStyle = S.back ? 'rgba(196,228,214,.5)' : 'rgba(243,237,224,.5)'; ctx.fillText(G.ch, x, y);
      ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      if (p > 0) {   // 擦亮：渐变前沿就是这一刻唱到的位置
        const f = G.w * .4, fx = x - f / 2 + pe * (G.w + f), g = ctx.createLinearGradient(fx - f, 0, fx, 0);
        const c1 = S.back ? 'rgba(236,250,236,1)' : 'rgba(255,242,214,1)', c2 = S.back ? 'rgba(170,220,190,0)' : 'rgba(240,196,110,0)';
        g.addColorStop(0, c1); g.addColorStop(1, c2);
        ctx.fillStyle = p >= 1 ? (S.back ? '#e3f4e6' : '#ffe9bd') : g;
        ctx.save(); ctx.shadowColor = S.back ? 'rgba(120,200,170,.7)' : 'rgba(255,170,70,.8)'; ctx.shadowBlur = 16; ctx.fillText(G.ch, x, y); ctx.restore();
        ctx.fillText(G.ch, x, y);
        if (p < 1) {   // 前沿的笔尖光
          const sx = Math.min(x + G.w, fx - f * .3), sy = y - S.px * .36, sa = a * Math.sin(Math.PI * Math.min(1, p * 1.1)), r = S.px * .2;
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = sa;
          const rg = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 1.7); rg.addColorStop(0, 'rgba(255,244,214,.95)'); rg.addColorStop(.3, 'rgba(255,200,120,.35)'); rg.addColorStop(1, 'rgba(255,200,120,0)');
          ctx.fillStyle = rg; ctx.fillRect(sx - r * 2, sy - r * 2, r * 4, r * 4); ctx.fillStyle = 'rgba(255,250,236,.95)'; ctx.beginPath(); ctx.arc(sx, sy, Math.max(1.2, r * .12), 0, Math.PI * 2); ctx.fill(); ctx.restore();
        }
      }
      amax = Math.max(amax, a);
      if (window.__lyrLayout) window.__lyrLayout.push({ n: S.n, i: j, st: inK > .99 && exK < .01 ? 1 : 0, c: G.ch, x: x + G.w / 2, y: y - S.px * .36, r: S.px / 2, a });
    });
    ctx.restore();
    M.logLyric(S.n, S.px, amax, S.text);
  }
};
MZ.LYBACK = BACK;
})();
