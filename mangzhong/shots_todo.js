// shots_todo.js —— 还没做的镜头：暗场占位（按段落一段段做，做好一镜就从这里删掉它的名字）
(() => {
const MZ = window.MZ;
const TODO = ['pastRain', 'palm', 'inkEye', 'buddha', 'letGo', 'surge', 'windUp',
  'plant', 'sprout', 'bloomSea', 'beads', 'tonsure', 'sutra', 'corridor', 'hisPalm', 'herEye', 'hall', 'altar', 'runOut',
  'years', 'seasons', 'oldBoat', 'bloomGold', 'release', 'ascend', 'climb', 'meet', 'starRiver', 'starLotus', ];
for (const n of TODO) if (!MZ.S[n]) MZ.S[n] = (ctx, s, M) => {
  const g = ctx.createLinearGradient(0, 0, 0, M.H); g.addColorStop(0, '#161a24'); g.addColorStop(1, '#0b0d12'); ctx.fillStyle = g; ctx.fillRect(0, 0, M.W, M.H);
  ctx.fillStyle = 'rgba(220,200,160,.35)'; ctx.font = '40px "ZCOOLKuaiLe"'; ctx.textAlign = 'center'; ctx.fillText('（待做：' + n + '）', M.W / 2, M.H / 2);
};
})();
