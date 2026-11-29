// lyrics.js —— 右下角歌词，逐帧高亮：唱到哪个字，一道暖光就从这个字的左边一点点擦到右边（擦的速度 = 这个字唱的长度），
// 擦过的地方亮起来、微微浮起，擦的前沿带一颗小星光。上一句往上淡出，下一句从下面浮上来，交接不重叠。
const LY = { px: 62, x1: 1838, base: 1000, font: 'ZCOOLKuaiLe', sp: 0.1 };
function lyricSpans(M) {   // 每句：显示区间、每个字的位置和擦亮时长（只由 song.json 定，算一次）
  if (LY.L) return LY.L;
  const ctx = document.createElement('canvas').getContext('2d'); ctx.font = `${LY.px}px "${LY.font}"`;
  const lines = M.song.lines;
  LY.L = lines.map((L, n) => {
    const nx = lines[n + 1], glyphs = []; let x = 0, ci = 0;
    for (const ch of L.text) {
      if (/\s/.test(ch)) { x += LY.px * .45; continue; }
      const w = ctx.measureText(ch).width, c = L.chars[ci]; const t = c ? c.t : L.t0;
      const tn = ci + 1 < L.chars.length ? L.chars[ci + 1].t : Math.max(L.sung_end, t + .25);
      glyphs.push({ ch, x, w, t, d: Math.min(1.5, Math.max(.12, tn - t)), i: ci }); x += w + LY.px * LY.sp; ci++;
    }
    const W = x - LY.px * LY.sp, last = glyphs[glyphs.length - 1];
    const show = L.t0 - .3, hide = Math.max(last.t + last.d + .15, Math.min(L.sung_end + .6, nx ? nx.t0 - .06 : L.sung_end + 1.2));
    return { n: L.n, text: L.text, glyphs, W, show, hide, exitDur: Math.min(.38, Math.max(.14, hide - (last.t + .3))) };
  });
  return LY.L;
}
function drawLyrics(ctx, M) {
  if (M.noLyrics) return;
  const t = M.t, spans = lyricSpans(M), E = M.ease;
  // 右下角一层很淡的压暗，雪地、白霜上字也看得清（全片一样，不闪）
  const vg = M.cached('lyrShade2', 900, 320, (g) => { g.translate(900, 320); g.scale(900 / 320, 1); const r = g.createRadialGradient(0, 0, 0, 0, 0, 320);
    r.addColorStop(0, 'rgba(4,6,12,.4)'); r.addColorStop(.45, 'rgba(4,6,12,.2)'); r.addColorStop(.8, 'rgba(4,6,12,.05)'); r.addColorStop(1, 'rgba(4,6,12,0)'); g.fillStyle = r; g.fillRect(-320, -320, 320, 320); }, true);   // 椭圆渐变到方块的上边、左边正好是 0，不留边
  ctx.drawImage(vg, M.W - 900, M.H - 320, 900, 320);
  for (const S of spans) {
    if (t < S.show || t > S.hide) continue;
    const x0 = LY.x1 - S.W, exK = E.in2(M.clamp((t - (S.hide - S.exitDur)) / S.exitDur));
    let amax = 0;
    ctx.save(); ctx.font = `${LY.px}px "${LY.font}"`; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    S.glyphs.forEach((G, j) => {
      const inK = E.out3(M.clamp((t - S.show - j * .028) / .32));
      const a = inK * (1 - exK); if (a <= .003) return;
      const p = M.clamp((t - G.t) / G.d), pe = E.inOut2(p), lift = 3 * E.out3(M.clamp((t - G.t) / .25));
      const x = x0 + G.x, y = LY.base + (1 - inK) * 16 - exK * 30 - lift;
      // 没唱到的：淡奶白，底下一层软投影
      ctx.globalAlpha = a; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 2;
      ctx.fillStyle = 'rgba(236,228,214,.46)'; ctx.fillText(G.ch, x, y);
      ctx.shadowColor = 'transparent'; ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
      if (p > 0) {   // 擦亮：横向渐变的前沿就是这一刻唱到的位置
        const f = G.w * .42, fx = x - f / 2 + pe * (G.w + f), g = ctx.createLinearGradient(fx - f, 0, fx, 0);
        g.addColorStop(0, 'rgba(255,244,222,1)'); g.addColorStop(1, 'rgba(255,214,150,0)');
        ctx.fillStyle = p >= 1 ? '#fff4de' : g;
        ctx.save(); ctx.shadowColor = 'rgba(255,176,90,.85)'; ctx.shadowBlur = 18; ctx.fillText(G.ch, x, y); ctx.restore();
        ctx.fillText(G.ch, x, y);
        if (p < 1) {   // 前沿的小星光
          const sx = Math.min(x + G.w, fx - f * .3), sy = y - LY.px * .38, sa = a * Math.sin(Math.PI * Math.min(1, p * 1.15)) * .95, r = LY.px * .2;
          ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = sa;
          const rg = ctx.createRadialGradient(sx, sy, 0, sx, sy, r * 1.6); rg.addColorStop(0, 'rgba(255,240,210,.9)'); rg.addColorStop(.3, 'rgba(255,200,130,.3)'); rg.addColorStop(1, 'rgba(255,200,130,0)');
          ctx.fillStyle = rg; ctx.fillRect(sx - r * 2, sy - r * 2, r * 4, r * 4);
          ctx.fillStyle = 'rgba(255,248,232,.9)'; ctx.beginPath();
          for (let k = 0; k < 8; k++) { const ang = k * Math.PI / 4 + t * .8, rr = k % 2 ? r * .14 : r * (.75 + .1 * Math.sin(t * 6)); ctx.lineTo(sx + Math.cos(ang) * rr, sy + Math.sin(ang) * rr); }
          ctx.closePath(); ctx.fill(); ctx.restore();
        }
      }
      amax = Math.max(amax, a);
      if (window.__lyrLayout) window.__lyrLayout.push({ n: S.n, i: j, st: inK > .99 && exK < .01 ? 1 : 0, c: G.ch, x: x + G.w / 2, y: y - LY.px * .36, r: LY.px / 2, a });
    });
    ctx.restore();
    M.logLyric(S.n, LY.px, amax, S.text);
  }
}
