// scene.js —— 《冬眠》镜头。零件在 kit.js / chars.js / sets.js / street.js / room.js，转场 trans.js，歌词 lyrics.js。
const SA = (M, x) => M.song.lines[x - 1];
const W = (M, n, ch) => M.word(n, ch);
const ss = (a, b, x) => x <= a ? 0 : x >= b ? 1 : ((x - a) / (b - a)) ** 2 * (3 - 2 * ((x - a) / (b - a)));
const lerpV = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const st12 = (t) => t;   // 用户要动作顺滑（11/27）：偶不再按每秒 12 格步进，名字留着、调用处不用改
// 路灯：前奏偶尔闪，第 1 句起接触不良，唱到「灭」灭掉 1.6 秒再挣扎着亮回来
function lampFlick(M, t) {
  const tOff = M.word(1, '灭'), base = flicker(t, 3);
  if (t < M.song.lines[0].t0 - .5) return 1;   // 前奏里路灯好好的，第 1 句起才接触不良
  if (t > M.song.downbeats[11]) return 1;   // 只在第 1 句（路灯那一镜）接触不良，之后一直稳定亮着（用户 11/28：后面好多镜头里窗户、墙跟着一明一暗）
  if (t >= tOff && t < tOff + 1.6) return .02 + .98 * (1 - ss(tOff, tOff + .14, t)) * 1;
  if (t >= tOff + 1.6 && t < tOff + 2.4) return .02 + base * ss(tOff + 1.6, tOff + 2.4, t);
  return base;
}
// 照到墙上的光：灯泡明灭取前 0.5 秒的平均，再只留一半幅度，慢慢明暗
function lampGlow(M, t) { let a = 0; for (let k = 0; k < 3; k++) a += lampFlick(M, t - k * .02); return .72 + .28 * a / 3; }   // 照墙的光跟着灯泡一起明灭（只差两帧，幅度减半），不然看着像墙自己在闪
// 片名：雾窗上写「冬眠」（左下格竖写），右边小字「司南」
const TITLE = { chars: [['冬', 250, 790, 300], ['眠', 250, 1115, 300], ['司', 446, 1040, 124], ['南', 446, 1176, 124]], t0: 2.2, dur: [1.35, 1.45, .6, .6], gap: [.15, .25, .08, 0] };   // 用户 11/27：不用踩拍，写快一点
// 笔顺：Make Me a Hanzi 的笔画中线（title_strokes.json，1024 格、y 朝上），按包围盒套到站酷快乐体的字形上；手指沿中线一笔一笔扫，扫过的范围 ∩ 字形 = 擦出来的字
const polyLen = (q) => { let L = 0; for (let i = 1; i < q.length; i++) L += Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); return L; };
function smoothLine(q, n = 6) {   // Catmull-Rom 细分，笔画中线不出折角
  if (q.length < 3) return q; const out = [];
  for (let i = 0; i < q.length - 1; i++) { const a = q[Math.max(0, i - 1)], b = q[i], c = q[i + 1], d = q[Math.min(q.length - 1, i + 2)];
    for (let k = 0; k < n; k++) { const u = k / n, u2 = u * u, u3 = u2 * u; out.push([0, 1].map(j => .5 * (2 * b[j] + (-a[j] + c[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u2 + (-a[j] + 3 * b[j] - 3 * c[j] + d[j]) * u3))); } }
  out.push(q[q.length - 1]); return out;
}
function titleStrokes(M, D = TITLE) {   // D：哪一段字（片名 TITLE、间奏窗上那句 WISH），笔顺中线都在 title_strokes.json
  if (D.S) return D.S; const TR = M.trace; TR.font('ZCOOLKuaiLe'); let t = D.t0;
  D.S = D.chars.map(([ch, cx, cy, px], i) => {
    const c = TR.compose('ZCOOLKuaiLe', ch, px, cx - px / 2, cy + px * .38), b = TR.ink(c.raw);
    const med = TITLE.med[ch].map(q => q.map(([x, y]) => [x, 900 - y])), mb = TR.ink(med), ins = px * .07;
    const sx = (b[2] - b[0] - 2 * ins) / Math.max(1, mb[2] - mb[0]), sy = (b[3] - b[1] - 2 * ins) / Math.max(1, mb[3] - mb[1]);
    const strokes = med.map(q => smoothLine(q.map(([x, y]) => [b[0] + ins + (x - mb[0]) * sx, b[1] + ins + (y - mb[1]) * sy]))), lens = strokes.map(polyLen), lift = px * .3;
    const o = { strokes, lens, lift, T: lens.reduce((a, l) => a + l + lift, 0) - lift, P: TR.path(c.raw), t0: t, dur: D.dur[i], px, b, i }; t += D.dur[i] + D.gap[i]; return o;
  });
  return D.S;
}
function titleInk(S, k) {   // 写到第几笔、这一笔写到哪：时间按笔长分（提笔换笔也占一点），每一笔起收慢、中间快
  const out = []; let acc = 0; const d = k * S.T;
  for (let j = 0; j < S.strokes.length; j++) { const L = S.lens[j]; if (d <= acc) break; const u = Math.min(1, (d - acc) / L); out.push([S.strokes[j], M_ease(u) * L]); acc += L + S.lift; }
  return out;
}
const M_ease = (u) => u < .5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u);
// 用户 11/27：字要一笔一划写出来。字形（站酷快乐体）里每个像素归到离它最近的那一笔（交叉处取先写到的那笔），
// 在笔尖走到它在这一笔上投影的那一刻擦开；这样每一笔都是顺着笔顺长出来的，没有扫漏、最后再补上的部分。算一次，存成「擦开时刻图」
const M_einv = (v) => v < .5 ? Math.sqrt(v / 2) : 1 - Math.sqrt((1 - v) / 2);   // M_ease 的反函数
function strokeMap(S, sc) {
  const pad = 4, x0 = Math.floor(S.b[0] * sc) - pad, y0 = Math.floor(S.b[1] * sc) - pad, W = Math.ceil((S.b[2] - S.b[0]) * sc) + 2 * pad, H = Math.ceil((S.b[3] - S.b[1]) * sc) + 2 * pad;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  c.setTransform(sc, 0, 0, sc, -x0, -y0); c.fillStyle = c.strokeStyle = '#000'; c.fill(S.P);
  c.globalCompositeOperation = 'destination-out'; c.lineWidth = S.px * .022; c.stroke(S.P); c.globalCompositeOperation = 'source-over';   // 往里收一圈：字细一点（用户 11/26）
  const cov = c.getImageData(0, 0, W, H).data, acc = []; let a = 0; for (const L of S.lens) { acc.push(a); a += L + S.lift; }
  const rt = (j, s) => S.t0 + S.dur * (acc[j] + M_einv(Math.min(1, s / S.lens[j])) * S.lens[j]) / S.T;   // 笔尖走到第 j 笔、离起笔 s（1024 坐标）的时刻
  const st = S.strokes.map(q => q.map(([x, y]) => [x * sc - x0, y * sc - y0])), tm = new Float32Array(W * H).fill(1e9), tol = S.px * sc * .05;
  for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) {
    let any = 0; for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) if (y + dy < H && x + dx < W && cov[((y + dy) * W + x + dx) * 4 + 3] > 0) any = 1; if (!any) continue;
    const px = x + 1, py = y + 1, dj = [], sj = [];
    for (const q of st) { let best = 1e9, bs = 0, c0 = 0;
      for (let k = 1; k < q.length; k++) { const ax = q[k - 1][0], ay = q[k - 1][1], ex = q[k][0] - ax, ey = q[k][1] - ay, l2 = ex * ex + ey * ey, l = Math.sqrt(l2);
        const u = l2 > 0 ? Math.max(0, Math.min(1, ((px - ax) * ex + (py - ay) * ey) / l2)) : 0, d = Math.hypot(px - ax - u * ex, py - ay - u * ey); if (d < best) { best = d; bs = c0 + u * l; } c0 += l; }
      dj.push(best); sj.push(bs / sc); }
    const dm = Math.min(...dj); let t = 1e9; for (let j = 0; j < dj.length; j++) if (dj[j] <= dm + tol) t = Math.min(t, rt(j, sj[j]));
    for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) if (y + dy < H && x + dx < W) tm[(y + dy) * W + x + dx] = t;
  }
  let tmax = 0; for (const v of tm) if (v < 1e8 && v > tmax) tmax = v;
  // 水珠：起点挑在字形笔画的下沿上（这一列往下有足够的空白，不会落进别的笔画或「南」的内框），那一点擦开以后才淌；长短按字号（用户 11/27）
  const drips = [], cand = [], need = Math.round(S.px * sc * .2);
  for (let x = 2; x < W - 2; x += 2) for (let y = 1; y < H - 1; y++) { if (cov[(y * W + x) * 4 + 3] > 200 && cov[((y + 1) * W + x) * 4 + 3] < 40) {
    let free = 0; while (y + 1 + free < H && free < need && cov[((y + 1 + free) * W + x) * 4 + 3] < 40) free++; if (free >= need || y + 1 + free >= H) cand.push([x, y]); } }
  cand.sort((p, q) => q[1] - p[1]); const low = cand.slice(0, Math.max(3, Math.ceil(cand.length * .5)));   // 偏下半部的下沿
  for (let k = 0; k < 3 && low.length; k++) { const c = low[Math.floor(KIT.hash(S.i, k * 5 + 1) * low.length)]; if (drips.some(d => Math.abs(d[0] * sc - x0 - c[0]) < S.px * sc * .12)) continue;
    const d0 = KIT.hash(S.i, k * 3 + 2); drips.push([(c[0] + x0) / sc, (c[1] + y0 - .5) / sc, tm[c[1] * W + c[0]] + .25 + d0 * .6, S.px * (.06 + .1 * KIT.hash(k, S.i + 7)), d0]); }
  const out = document.createElement('canvas'); out.width = W; out.height = H;
  return { x0, y0, W, H, cov, tm, tmax, cv, out, img: out.getContext('2d').createImageData(W, H), drips };
}
// 在雾遮罩上擦出字（lt = 镜头内秒）：每个像素到了自己的时刻擦开（前沿 0.06 秒的软边），再淌水珠
function writeFog(g, M, lt, D = TITLE) {
  const sc = RM.fogCanvas.width / 1024;
  for (const S of titleStrokes(M, D)) {
    if (lt <= S.t0) continue; const m = S.map ??= strokeMap(S, sc), eps = .06;
    let src = m.cv;
    if (lt < m.tmax + eps) { const d = m.img.data, tm = m.tm, cov = m.cov; for (let i = 0, n = tm.length; i < n; i++) { const a = (lt - tm[i]) / eps; d[i * 4 + 3] = a <= 0 ? 0 : a >= 1 ? cov[i * 4 + 3] : cov[i * 4 + 3] * a; } m.out.getContext('2d').putImageData(m.img, 0, 0); src = m.out; }
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(src, m.x0, m.y0); g.restore();
    g.save(); g.lineCap = 'round'; g.strokeStyle = g.fillStyle = '#000';   // 水珠往下淌（用户 11/28：慢慢落，一直落到切镜）：软起步后匀速慢慢滑，最多滑 11 秒（别的镜头借用写完的雾窗时不至于拖太长），清出一道越往下越细的痕，底下挂一颗圆水珠（长度按原来的）
    for (const [x, y, st, L, d0] of m.drips) { if (lt <= st) continue; const tau = Math.min(11, lt - st), len = S.px * .016 * (.7 + .6 * d0) * (tau - .6 * (1 - Math.exp(-tau / .6))), w = S.px * .016, wx = (v) => x + Math.sin(v / S.px * 6) * S.px * .012 * Math.min(1, v / (S.px * .05));   // 顶端不摆，正好接在笔画上
      for (let k = 0; k < 16; k++) { const a = k / 16, b = (k + 1) / 16; g.globalAlpha = .9 - .4 * a; g.lineWidth = w * (1 - .5 * a); g.beginPath(); g.moveTo(wx(len * a), y + len * a); g.lineTo(wx(len * b), y + len * b); g.stroke(); }
      g.globalAlpha = .95; g.beginPath(); g.arc(wx(len), y + len, w * .9, 0, Math.PI * 2); g.fill(); }
    g.restore();
  }
}
function titlePen(M, lt) { for (const S of titleStrokes(M)) { const k = (lt - S.t0) / S.dur; if (k > 0 && k < 1) { const ink = titleInk(S, k), [q, len] = ink[ink.length - 1]; let L = 0;
  for (let i = 1; i < q.length; i++) { const s = Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); if (L + s >= len) return q[i]; L += s; } return q[q.length - 1]; } } return null; }
// 间奏窗上那句（用户 11/27：放背景音乐那段，窗上写一段和歌相配的话）：右上格两行横写，按真实笔顺擦开雾；坐标按 1024 宽的雾遮罩，时间按 drift 镜头内秒
const WISH = { chars: [['我', 615, 215, 96], ['先', 718, 222, 96], ['睡', 822, 212, 96], ['了', 922, 220, 96], ['春', 650, 372, 96], ['天', 755, 366, 96], ['见', 858, 374, 96]], t0: .6, dur: [.55, .5, .75, .3, .6, .4, .4], gap: [.08, .08, .08, .35, .08, .08, 0] };
const glassPt = (u, v, z = -1.55) => [WIN.x0 + u / 1024 * (WIN.x1 - WIN.x0), WIN.y1 - v / 1365 * (WIN.y1 - WIN.y0), z];

MV.scene({
  async setup(M) {
    await kitSetup(M); TITLE.med = await (await fetch('title_strokes.json')).json();
    buildStreet(); buildRoom(); transSetup(); await buildSpring(); buildSummer();
    RM.paw = pawRig(); RM.sc.add(RM.paw); await buildBook(M); buildTunnel(M); buildLetter(M); buildAutumnRoof(); buildAutumn(); buildScroll(M); buildWinter(); buildSnowfield();
  },
  transitions: TRANSITIONS,
  shots: {
    ...S2, ...S3, ...S4, ...S5, ...S6, ...S7,
    // ---------- 前奏：雾窗写片名 ----------
    title(ctx, s, M) {
      const t = s.t, lt = s.lt, cam = RM.cam;
      RM.d.visible = false; RM.cup.visible = false; RM.box.visible = false; RM.yarn.visible = false; glassInDepth(true, 5.5); RM.glass.uniforms.uBrR.value = .5;
      roomBacking(t, lampFlick(M, t), lampGlow(M, t)); fogMask((g) => writeFog(g, M, lt), .92 * M.ease.inOut2(ss(9.9, 12.4, lt)));
      // 每小节哈一口气：玻璃下半部糊上一团暖白雾，再慢慢退（呼吸 1.1 秒起，2.4 秒退）
      const sb = M.since('bar'), brA = (M.t >= M.song.downbeats[0] ? ss(0, 1.1, sb) * (1 - ss(1.1, 3.5, sb)) : 0) * (M.count('bar') >= 3 ? .9 : .55);   // 第 3 小节那口气最大，把字盖回去
      RM.glass.uniforms.uBr.value.set(.42 + .1 * Math.sin(M.count('bar')), .22, brA); RM.glass.uniforms.uT.value = lt;
      RM.glass.uniforms.uFog.value = .6 + .32 * M.ease.out3(ss(0, 2.2, lt)); RM.glass.uniforms.uFrost.value = .12 + .08 * ss(0, 13, lt); RM.glass.uniforms.uLit.value = .9;
      // 小手：跟着笔尖（取前 0.12 秒的平均，抬笔换笔画时滑过去），写之前从右下伸进来，写完收回
      const tl = st12(lt), pts = [];
      for (let k = 0; k < 6; k++) { const p2 = titlePen(M, Math.max(0, tl - k * .025)); if (p2) pts.push(p2); }
      const last = titleStrokes(M).at(-1), inK = ss(.2, TITLE.t0, lt), outK = ss(last.t0 + last.dur + .2, last.t0 + last.dur + 1.6, lt);
      let tip = pts.length ? pts.reduce((a, b) => [a[0] + b[0] / pts.length, a[1] + b[1] / pts.length], [0, 0]) : [300, 1250];
      if (!pts.length) tip = lt < TITLE.t0 ? lerpV([620, 1500], [250, 680], inK) : lerpV([440, 1180], [700, 1600], outK);
      const gp = glassPt(tip[0], tip[1], -1.5 + (1 - inK + outK) * 1.2);
      RM.paw.visible = false;   // 第一人称：不露手（手的造型还不够好，宁可不露） posePaw(RM.paw, gp, [gp[0] + 7, gp[1] - 12, 16]);
      const push = M.clamp(lt / 14) * .85 + M.ease.inOut2(M.clamp(lt / 14)) * .15;
      RM.exposure = .12 + .88 * M.ease.inOut2(ss(0, 2.2, lt));   // 从暗处亮起
      cam.fov = 30; cam.position.set(-1.6 - push * 2.9, 23.4 - push * 2.1, 30 - push * 10); cam.lookAt(-4.5 + push * .6, 21.1 - push * .5, -1.9); cam.updateProjectionMatrix();
      focusOn(RM, cam.position.distanceTo(new THREE.Vector3(-4.5, 21.1, -1.9)), 70, 80);
      RM.lampL.intensity = 900; RM.coldL.intensity = 2600;
      paint(ctx, M, RM);
    },
    // ---------- 前奏：小城远景，慢慢降 ----------
    town(ctx, s, M) {
      stReset();
      const k = M.ease.inOut2(s.p), cam = ST.cam; cam.fov = 32;
      cam.position.set(...lerpV([170, 250, 380], [120, 150, 290], k)); cam.lookAt(...lerpV([-20, 30, -60], [-25, 52, 30], k)); cam.updateProjectionMatrix();
      focusOn(ST, cam.position.distanceTo(new THREE.Vector3(HER.x, HER.winY - 10, HER.z)), 34, 60);   // 移轴感：近处、远处都虚，只有她家那一带清楚
      streetTick(s.t, lampFlick(M, s.t), lampGlow(M, s.t));
      paint(ctx, M, ST);
    },
    // ---------- 前奏尾：贴地沿巷子推到巷口 ----------
    alley(ctx, s, M) {
      stReset();
      const k = M.ease.inOut2(s.p), cam = ST.cam; cam.fov = 38;
      const z = -150 + 220 * k, y = 9 + 7 * k;
      cam.position.set(10 - 4 * k, y, z); cam.lookAt(-6 - 10 * k, y + 4 + 26 * ss(.55, 1, s.p), z + 60); cam.updateProjectionMatrix();
      focusOn(ST, 70 + 30 * k, 30, 60); streetTick(s.t, lampFlick(M, s.t), lampGlow(M, s.t));
      paint(ctx, M, ST);
    },
    // ---------- line1 巷口灯光忽明忽灭 ----------
    lamp(ctx, s, M) {
      stReset();
      const cam = ST.cam, lan = new THREE.Vector3(-23.6, 30.6, 112), win = new THREE.Vector3(HER.x + 2, HER.winY, HER.z);
      const up = M.ease.inOut3(ss(M.bar ? 0 : 0, 1, (s.t - (s.t0 + s.dur * .62)) / (s.dur * .38)));
      cam.fov = 30; cam.position.set(-6 - 5 * s.p + 10 * up, 26 + 30 * up, 132 - 7 * s.p + 14 * up); cam.lookAt(...lerpV([lan.x, lan.y, lan.z], [win.x, win.y, win.z], up)); cam.updateProjectionMatrix();
      ST.herGlass.emissiveIntensity = 2.4;
      focusOn(ST, cam.position.distanceTo(lan) * (1 - up) + cam.position.distanceTo(win) * up, 36, 60); streetTick(s.t, lampFlick(M, s.t), lampGlow(M, s.t));
      paint(ctx, M, ST);
    },
    // ---------- line2 手中甜咖啡已冷却 ----------
    cup(ctx, s, M) {
      const t = s.t, ta = st12(s.lt), d = RM.d; if (d.parent !== RM.sc) RM.sc.add(d); d.visible = true; if (BF.parent === RM.sc) BF.visible = false; glassInDepth(false); RM.exposure = 1; RM.box.visible = false; RM.yarn.visible = false; RM.cup.visible = true; RM.paw.visible = false;
      roomBacking(t, lampFlick(M, t), lampGlow(M, t)); fogMask((g) => { g.globalAlpha = .45; writeFog(g, M, 99); });
      RM.glass.uniforms.uBr.value.z = 0; RM.glass.uniforms.uFog.value = .55; RM.glass.uniforms.uFrost.value = .5; RM.glass.uniforms.uLit.value = .8;
      d.position.set(3.5, 15.3, 3.6); d.rotation.set(0, -.55, 0);
      const br = Math.sin(ta * 2.1) * .5 + .5;
      d.userData.pose({ t, yaw: .45, pitch: .32, smile: .05, blink: blinkAt(ta, 0, 4.3), breath: br });
      holdCup(d, br);   // 左手握住杯把、右手托着杯身（用户 11/27）
      const tc = M.word(2, '冷'), cool = M.ease.inOut2(ss(tc - .3, tc + 1.4, t)); RM.cup.userData.steam.uniforms.uA.value = 0;
      d.updateMatrixWorld(true); const tgt = RM.cup.getWorldPosition(new THREE.Vector3()).lerp(d.userData.P.head.localToWorld(new THREE.Vector3(0, .58, 2.4)), .6);   // 对准杯子和鼻子之间偏上：捧杯的手和脸（鼻子、嘴）都在画里（用户 11/27：原来只框到下巴）
      const cam = RM.cam, k = M.ease.inOut2(s.p); cam.fov = 28;
      cam.position.set(tgt.x - 4.4 - 1.4 * k, tgt.y + 1.2 - .3 * k, tgt.z + 10.8 - 1.4 * k); cam.lookAt(tgt); cam.updateProjectionMatrix();
      focusOn(RM, cam.position.distanceTo(tgt), 60, 80);
      RM.lampL.intensity = 2400 - 1100 * cool; RM.coldL.intensity = 1800 + 900 * cool;   // 冷却：暖光退、冷光进
      paint(ctx, M, RM);
    },
  },
  overlay(ctx, M) { drawLyrics(ctx, M); },
});
