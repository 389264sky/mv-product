// scene.js —— 《芒种》：她是用户的 VRM 模型（vrm.js），景物在 core.js / world*.js（three.js），镜头在 shots*.js，歌词在 lyrics.js，片名在 title.js
// 每帧进镜头函数前先把模型恢复原样（弹簧骨参数等），哪个镜头改过都不会留给下一个镜头
// 相机平滑（用户：运镜太快、为卡点特意运镜，看着晕）：每帧在同一镜头里前后 ±1.2 秒取 8 个时刻试算相机（不画画面、不推弹簧），
// core.js 的 X.render 按高斯权重（σ 0.6 秒）和这一帧的相机平均。慢的漂移几乎不变，0.3 秒的猛摇猛推摊成一秒多；结果只由时刻决定
const CAM_SMOOTH = { sig: .6, offs: [-1.2, -.8, -.4, -.2, .2, .4, .8, 1.2], skip: new Set(['herEye', 'inkEye']),   // skip：近景绕拍、贴脸的镜头平均会把相机挤到她身边；镜头里有切点（inkEye 墨色转场盖住的那一下）的，取样跨过切点会跳
};
// 两个相邻镜头是不是连着拍的（转场靠连续运镜）：接缝那一刻两边的原始机位差不到 .5 米、8°。只和镜头定义有关，算一次记住
const joinMemo = new Map();
const joinedAt = (A, B, M) => { const k = A.id + '|' + B.id; if (joinMemo.has(k)) return joinMemo.get(k);
  const fa = MZ.S[A.scene], fb = MZ.S[B.scene], ca = fa && dryCam(fa, A, M, B.t0 - 1e-3), cb = fb && dryCam(fb, B, M, B.t0);
  const ok = !!(ca && cb && ca.w === cb.w && ca.p.distanceTo(cb.p) < .5 && ca.f.angleTo(cb.f) < .14); joinMemo.set(k, ok); return ok; };
let dryCtx = null;
const dryCam = (f, s, M, tau) => { const X = MZ.X, keepT = M.t, keepS = M.s, s2 = { ...s, t: tau, lt: Math.max(0, tau - s.t0), p: Math.max(0, Math.min(1, (tau - s.t0) / s.dur)) };
  dryCtx = dryCtx || Object.assign(document.createElement('canvas'), { width: 64, height: 36 }).getContext('2d');
  X.dry = true; X.dryCam = null; M.t = tau; M.s = s2;
  try { if (MZ.V && MZ.V.resetShared) MZ.V.resetShared(); dryCtx.save(); f(dryCtx, s2, M); } finally { dryCtx.restore(); X.dry = false; M.t = keepT; M.s = keepS; }
  return X.dryCam; };
// 平滑的范围是这一镜所在的一整条连续镜头：连着拍的几镜（joinedAt）连起来算，取样跨到别的镜头就用那一镜自己的函数，接缝两边算出来一样，不断开；
// 取样落到范围外的钳到首尾（不能丢：样本一个个进出窗口，平均每隔零点几秒跳一下）。只有挨着不平滑的镜头（skip）时，那一头 1 秒内渐弱到原机位，接得上。
// 硬切、叠化的地方照常平滑（原来首尾一律渐弱，开头一秒里的猛摇没人管）
const wrapShot = (f) => typeof f === 'function' ? (ctx, s, M) => {
  const X = MZ.X, S = [];
  if (X && !X.dry && !CAM_SMOOTH.skip.has(s.scene)) {
    const L = M.shots(), i = L.findIndex((x) => x.id === s.id), joined = (j, k) => j >= 0 && k < L.length && joinedAt(L[j], L[k], M);
    let a = i, b = i;
    if (i >= 0) { while (joined(a - 1, a) && !CAM_SMOOTH.skip.has(L[a - 1].scene)) a--; while (joined(b, b + 1) && !CAM_SMOOTH.skip.has(L[b + 1].scene)) b++; }
    const lo = Math.min(i >= 0 ? L[a].t0 : s.t0, s.t), hi = Math.max(i >= 0 ? L[b].t1 : s.t1, s.t);
    const e0 = Math.min(i >= 0 && joined(a - 1, a) ? s.t - L[a].t0 : 9, i >= 0 && joined(b, b + 1) ? L[b].t1 - s.t : 9), edge = e0 <= 0 ? 0 : e0 >= 1 ? 1 : e0 * e0 * (3 - 2 * e0);
    const cache = new Map(), at = (tau) => { if (cache.has(tau)) return cache.get(tau);
      let j = i; if (i >= 0 && (tau < s.t0 || tau >= s.t1)) for (let k = a; k <= b; k++) if (tau >= L[k].t0 && (tau < L[k].t1 || k === b)) { j = k; break; }
      const c = j === i ? dryCam(f, s, M, tau) : dryCam(MZ.S[L[j].scene], L[j], M, tau); cache.set(tau, c); return c; };
    if (edge > 0) for (const o of CAM_SMOOTH.offs) { const c = at(Math.min(hi, Math.max(lo, s.t + o))); if (c) S.push({ c, k: edge * Math.exp(-o * o / (2 * CAM_SMOOTH.sig ** 2)) }); }
  }
  if (X) X.camOv = S.length ? S : null;
  if (MZ.V && MZ.V.resetShared) MZ.V.resetShared();
  try { return f(ctx, s, M); } finally { if (X) X.camOv = null; } } : f;   // 用完就清：这一镜没画同一个世界时，样本不能留给下一帧
MV.scene({
  bg: '#120f12',
  transitions: {
    seaMist(o, a, b, k, M) {
      const W = M.W, H = M.H, e = M.ease.inOut2(k), m = M.smooth(.15, .85, k);
      const zA = 1 + .08 * e, zB = 1.06 - .06 * e;
      o.save(); o.translate(W / 2, H / 2); o.scale(zA, zA); o.drawImage(a, -W / 2, -H / 2, W, H); o.restore();
      if (m > 0) { o.save(); o.globalAlpha = m; o.translate(W / 2, H / 2); o.scale(zB, zB); o.drawImage(b, -W / 2, -H / 2, W, H); o.restore(); }
      const veil = Math.sin(Math.PI * k);
      if (veil > .005) {
        const g = o.createRadialGradient(W * .5, H * .48, H * .08, W * .5, H * .5, W * .75);
        g.addColorStop(0, `rgba(18, 28, 52, ${(0.14 * veil).toFixed(3)})`);
        g.addColorStop(.55, `rgba(10, 18, 38, ${(0.28 * veil).toFixed(3)})`);
        g.addColorStop(1, `rgba(6, 12, 26, ${(0.38 * veil).toFixed(3)})`);
        o.fillStyle = g; o.fillRect(0, 0, W, H);
        for (let i = 0; i < 5; i++) {
          const y = H * (.28 + i * .13), x = W * (.35 + .30 * ((i * .37 + k * .6) % 1));
          const mg = o.createRadialGradient(x, y, 10, x, y, W * .38);
          mg.addColorStop(0, `rgba(115, 145, 185, ${(0.065 * veil).toFixed(3)})`);
          mg.addColorStop(1, 'rgba(60, 85, 125, 0)');
          o.save(); o.translate(x, y); o.scale(1.8, .35); o.translate(-x, -y);
          o.fillStyle = mg; o.beginPath(); o.arc(x, y, W * .38, 0, M.TAU); o.fill(); o.restore();
        }
        const hg = o.createRadialGradient(W * .5, H * .5, 0, W * .5, H * .5, H * .22);
        hg.addColorStop(0, `rgba(255, 210, 130, ${(0.08 * veil).toFixed(3)})`);
        hg.addColorStop(1, 'rgba(255, 180, 90, 0)');
        o.save(); o.globalCompositeOperation = 'lighter'; o.fillStyle = hg;
        o.beginPath(); o.arc(W * .5, H * .5, H * .22, 0, M.TAU); o.fill(); o.restore();
      }
    },
    scrollUnfurl(o, a, b, k, M) {
      const W = M.W, H = M.H, pi = M.clamp((k - .02) / .42), zA = 1 + .62 * M.ease.in2(pi);
      const pK = M.smooth(.12, .40, k), u = M.ease.inOut3(M.clamp((k - .34) / .58));
      // 1. 推进书卷纹理（宣纸经页底 + 朱丝行栏）
      o.save(); o.translate(W * .5, H * .5); o.scale(zA, zA); o.drawImage(a, -W * .5, -H * .5, W, H); o.restore();
      if (pK > .005) {
        o.save(); o.fillStyle = `rgba(218, 194, 142, ${(.40 * pK * (1 - u * .35)).toFixed(3)})`; o.fillRect(0, 0, W, H);
        o.globalCompositeOperation = 'lighter';
        const cg = o.createRadialGradient(W * .5, H * .5, 10, W * .5, H * .5, H * .58);
        cg.addColorStop(0, `rgba(255, 224, 148, ${(.28 * pK * (1 - u * .4)).toFixed(3)})`);
        cg.addColorStop(.55, `rgba(255, 190, 95, ${(.10 * pK * (1 - u * .5)).toFixed(3)})`);
        cg.addColorStop(1, 'rgba(255, 175, 80, 0)');
        o.fillStyle = cg; o.fillRect(0, 0, W, H);
        o.restore();
      }
      // 2. 书卷自正中向左右两侧对称铺开下个画面
      if (u > .001) {
        const halfW = (W * .5 + 75) * u, xL = W * .5 - halfW, xR = W * .5 + halfW, zB = 1.07 - .07 * u;
        o.save(); o.beginPath(); o.rect(xL, 0, Math.max(0, xR - xL), H); o.clip();
        o.save(); o.translate(W * .5, H * .5); o.scale(zB, zB); o.drawImage(b, -W * .5, -H * .5, W, H); o.restore();
        const washOut = (1 - M.smooth(.38, .86, k)) * .38;
        if (washOut > .005) { o.fillStyle = `rgba(225, 196, 138, ${washOut.toFixed(3)})`; o.fillRect(xL, 0, xR - xL, H); }
        const bdr = Math.max(0, 1 - u * .92) * 18;
        if (bdr > .5) {
          o.fillStyle = 'rgba(138, 92, 42, .85)'; o.fillRect(xL, 0, xR - xL, bdr); o.fillRect(xL, H - bdr, xR - xL, bdr);
          o.fillStyle = 'rgba(218, 174, 88, .9)'; o.fillRect(xL, bdr - 3, xR - xL, 3); o.fillRect(xL, H - bdr, xR - xL, 3);
        }
        const edSh = (1 - u * .8) * .52;
        if (edSh > .01) {
          const shL = o.createLinearGradient(xL, 0, xL + 84, 0); shL.addColorStop(0, `rgba(20, 12, 6, ${edSh.toFixed(3)})`); shL.addColorStop(1, 'rgba(20, 12, 6, 0)');
          o.fillStyle = shL; o.fillRect(xL, 0, 84, H);
          const shR = o.createLinearGradient(xR, 0, xR - 84, 0); shR.addColorStop(0, `rgba(20, 12, 6, ${edSh.toFixed(3)})`); shR.addColorStop(1, 'rgba(20, 12, 6, 0)');
          o.fillStyle = shR; o.fillRect(xR - 84, 0, 84, H);
        }
        o.restore();
        const rAlpha = M.smooth(.32, .42, k) * (1 - M.smooth(.88, .98, k));
        if (rAlpha > .01) {
          const rw = 36;
          o.save(); o.globalAlpha *= rAlpha;
          for (const rx of [xL, xR]) {
            const sg = o.createLinearGradient(rx - rw * 1.4, 0, rx + rw * 1.4, 0);
            sg.addColorStop(0, 'rgba(12, 8, 5, 0)'); sg.addColorStop(.5, 'rgba(12, 8, 5, .58)'); sg.addColorStop(1, 'rgba(12, 8, 5, 0)');
            o.fillStyle = sg; o.fillRect(rx - rw * 1.4, 0, rw * 2.8, H);
            const wg = o.createLinearGradient(rx - rw * .5, 0, rx + rw * .5, 0);
            wg.addColorStop(0, '#2a150b'); wg.addColorStop(.32, '#8c562c'); wg.addColorStop(.52, '#be844b'); wg.addColorStop(.78, '#542c16'); wg.addColorStop(1, '#1b0d07');
            o.fillStyle = wg; o.fillRect(rx - rw * .5, 0, rw, H);
            o.fillStyle = '#c89b44'; o.fillRect(rx - rw * .55, 0, rw * 1.1, 22); o.fillRect(rx - rw * .55, H - 22, rw * 1.1, 22);
            o.fillStyle = 'rgba(255, 224, 150, .7)'; o.fillRect(rx - rw * .5 - 1, 22, 2, H - 44); o.fillRect(rx + rw * .5 - 1, 22, 2, H - 44);
          }
          o.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 36; i++) {
            const side = i % 2 === 0 ? xL : xR, dir = i % 2 === 0 ? -1 : 1;
            const px = side + dir * (6 + 52 * M.hash(i, 61) * (1 - u * .5)) + Math.sin(u * 9 + i) * 14, py = H * (.06 + .88 * M.hash(i, 62));
            const rr = 8 + 14 * M.hash(i, 63), gg = o.createRadialGradient(px, py, 0, px, py, rr);
            gg.addColorStop(0, `rgba(255, 236, 172, ${(.62 * rAlpha).toFixed(3)})`); gg.addColorStop(1, 'rgba(255, 185, 75, 0)');
            o.fillStyle = gg; o.beginPath(); o.arc(px, py, rr, 0, M.TAU); o.fill();
          }
          o.restore();
        }
      }
    },
  },
  async setup(M) { for (const f of (MZ.setup || [])) await f(M); },
  overlay(ctx, M) { if (MZ.drawTitle) MZ.drawTitle(ctx, M); if (MZ.drawLyrics) MZ.drawLyrics(ctx, M); },
  shots: new Proxy({}, { get: (_, k) => wrapShot(MZ.S[k]), has: (_, k) => k in MZ.S, ownKeys: () => Object.keys(MZ.S), getOwnPropertyDescriptor: (_, k) => ({ enumerable: true, configurable: true, value: wrapShot(MZ.S[k]) }) }),
});
