// stage.js —— 2D 工笔人物放进 3D 世界：投影（3D 点 → 屏幕坐标和每单位像素）、打光、倒影，最后过绢纹（MZ.finish）
(() => {
const MZ = window.MZ = window.MZ || {}; MZ.S = MZ.S || {};
const U = .0016;   // 人物 1 单位 = 1.6 毫米（身高 1000 单位 = 1.6 米）
// 3D 点 → { x, y 屏幕（1920×1080）, d 深度（米）, k 每米多少像素, s 人物每单位像素 }
MZ.proj = (cam, p) => {
  const T = MZ.X.THREE, v = new T.Vector3(p[0], p[1], p[2]); cam.updateMatrixWorld(); const vv = v.clone().applyMatrix4(cam.matrixWorldInverse), d = -vv.z;
  const n = v.clone().project(cam), f = 540 / Math.tan(cam.fov * Math.PI / 360);
  return { x: (n.x * .5 + .5) * 1920, y: (-n.y * .5 + .5) * 1080, d, k: f / Math.max(.01, d), s: f / Math.max(.01, d) * U, on: d > 0 };
};
MZ.U = U;
// 一个镜头的标准流程：3D 渲染 → overlay 里画人物（打光、倒影）→ 绢纹
// figs：[{ draw(g, s, at), at:[x,y,z] 脚底的世界坐标, light:{amb, lights:[{p:[x,y,z] 或 x,y, r(米), col, k}], rim}, reflect:{waterY 世界 y, k} }]
MZ.stage = (ctx, s, M, w, ro, figs = [], o = {}) => {
  MZ.X.render(ctx, w, { ...ro, overlay: (c) => {
    if (o.under) o.under(c);
    for (const F of figs) {
      const P = MZ.proj(w.cam, F.at); if (!P.on) continue;
      const L = F.light || {}, lights = (L.lights || []).map(l => { if (l.p) { const q = MZ.proj(w.cam, l.p); return { x: q.x, y: q.y, r: (l.r || 1) * q.k, col: l.col, k: l.k }; } return l; });
      const lay = MZ.relight(c, M, (g) => F.draw(g, P.s, [P.x, P.y], P), { amb: L.amb || [1, 1, 1], lights, rim: L.rim, alpha: F.alpha });
      if (F.reflect) { const wy = MZ.proj(w.cam, [F.at[0], F.reflect.y ?? 0, F.at[2]]).y; MZ.reflect(c, M, lay, wy, { k: F.reflect.k ?? .3, wob: F.reflect.wob ?? 2 }); }
    }
    if (o.over) o.over(c);
  } });
  MZ.finish(ctx, o.finish || {});
};
})();
