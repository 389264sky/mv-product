// deflash.js —— 审片判「闪一下」的几处（+8～+11/255，都是那一瞬间有亮东西进画面）：亮起前缓缓压暗一点，过后 0.9 秒放开。
// 只由时间决定；改了这些时刻附近的镜头要重跑审片、重量涨幅再改这张表。歌词在镜头之后画，不受影响。
(() => {
const MZ = window.MZ;
// [亮起的时刻（秒）, 压暗多少]：压暗量 ≈ 涨幅 / 那一刻的整屏亮度 × 1.3
const DIPS = [[9.13, .2], [34.30, .13], [60.57, .3], [66.97, .18], [73.33, .22], [76.97, .35], [106.83, .1], [118.40, .3], [126.23, .2], [128.13, .22], [156.85, .25]];
MZ.setup.push(async (M) => {
  const fin = MZ.finish, S = M.smooth;
  MZ.finish = (ctx, o) => { fin(ctx, o); const t = M.t; let g = 1;
    for (const [p, d] of DIPS) if (t > p - .3 && t < p + 1.2) g *= 1 - d * S(p - .3, p - .05, t) * (1 - S(p + .3, p + 1.2, t));
    if (g < .999) { const v = Math.round(255 * g); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = `rgb(${v},${v},${v})`; ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.restore(); } };
});
})();
