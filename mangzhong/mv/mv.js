/* mv-director · mv.js —— MV 画面运行库（MIT）
 *
 * 一条铁规矩：画面只由时间 t 决定。同一个 t 画两遍必须一模一样（不许用 Math.random、Date、上一帧的状态）。
 * 这样渲染才能多进程并行、逐帧精确卡点；要随机就用 M.rng(种子) / M.hash(i)。
 *
 * 页面加载顺序：mv/mv.js → 画风要用的库（可选）→ scene.js（里面调用 MV.scene({...})）。
 * mv.js 读 song.json（听歌拆解）和 cues.json（卡点表），把节拍、歌词、镜头、大时刻变成函数交给 scene.js。
 * 普通打开 = 带声音的预览播放器（空格播放、←→ 跳小节、D 显示节拍信息、N 提意见）；?render = 给 render.py 逐帧截图用。
 * 提意见要用 scripts/preview.py 打开，意见存进项目的 feedback.json。
 * 说明书：references/画面库.md
 */
(() => {
'use strict';
const W = 1920, H = 1080, TAU = Math.PI * 2;
const Q = new URLSearchParams(location.search);
const RENDER = Q.has('render');
let DEBUG = Q.has('debug');
const NOLYR = Q.has('nolyrics');   // 盲审出图：不画歌词，只看画面能不能看懂
let PL = null; const PIMG = {};    // Blender 镜头的底图：render.py 见到 out/blender/plates.json 才传 &plates（成片），预览不读
const SC = Math.max(0.25, Math.min(2, +(Q.get('scale') || (RENDER ? 1 : 0.5))));   // 预览默认半分辨率，播放才跟得上；?scale=1 看全清晰度；成片 render.py 传 scale=2（2× 超采样）

// ---------------- 数学 ----------------
const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const ease = {
  lin: t => t,
  in2: t => t * t, out2: t => 1 - (1 - t) ** 2, inOut2: t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2,
  in3: t => t ** 3, out3: t => 1 - (1 - t) ** 3, inOut3: t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2,
  out5: t => 1 - (1 - t) ** 5, inOut5: t => t < .5 ? 16 * t ** 5 : 1 - (-2 * t + 2) ** 5 / 2,
  outExpo: t => t >= 1 ? 1 : 1 - 2 ** (-10 * t), inExpo: t => t <= 0 ? 0 : 2 ** (10 * t - 10),
  outBack: (t, s = 1.70158) => 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2,
  outElastic: t => t <= 0 ? 0 : t >= 1 ? 1 : 2 ** (-10 * t) * Math.sin((t * 10 - .75) * TAU / 3) + 1,
};
const E = (name) => typeof name === 'function' ? name : (ease[name] || ease.inOut3);
const hash = (i, j = 0) => { let h = (Math.imul(i | 0, 374761393) + Math.imul(j | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
const rng = (seed) => { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
const noise = (x, y = 0) => {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash(xi, yi), hash(xi + 1, yi), u), lerp(hash(xi, yi + 1), hash(xi + 1, yi + 1), u), v) * 2 - 1;
};
const lastIdx = (arr, t, key) => { let lo = 0, hi = arr.length - 1, r = -1; while (lo <= hi) { const m = (lo + hi) >> 1; const v = key ? arr[m][key] : arr[m]; if (v <= t) { r = m; lo = m + 1; } else hi = m - 1; } return r; };

// ---------------- 画布 ----------------
// shadowBlur、shadowOffset、filter 里的长度不随 setTransform 缩放：按 SC 开的画布上换算回来，超采样、半分辨率时光晕、模糊、投影才和 1× 一样
const LENS = ['shadowBlur', 'shadowOffsetX', 'shadowOffsetY'].map(k => [k, Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, k)]);
const FILTER = Object.getOwnPropertyDescriptor(CanvasRenderingContext2D.prototype, 'filter');
const pxs = (v, k) => String(v).replace(/(-?\d*\.?\d+)px/g, (_, n) => +n * k + 'px');
const lens = (x) => {
  if (SC === 1) return x;
  for (const [k, d] of LENS) Object.defineProperty(x, k, { get() { return d.get.call(this) / SC; }, set(v) { d.set.call(this, v * SC); } });
  if (FILTER) Object.defineProperty(x, 'filter', { get() { return pxs(FILTER.get.call(this), 1 / SC); }, set(v) { FILTER.set.call(this, pxs(v, SC)); } });
  return x;
};
const mk = (w = W, h = H) => { const c = document.createElement('canvas'); c.width = Math.round(w * SC); c.height = Math.round(h * SC); lens(c.getContext('2d')).setTransform(SC, 0, 0, SC, 0, 0); return c; };   // 坐标照写 w×h，画布按 SC 开
const LAYERS = {};
const layer = (k) => LAYERS[k] || (LAYERS[k] = mk());
const CACHE = {};
const cached = (key, w, h, fn, hi) => { if (!CACHE[key]) { const c = hi ? mk(w, h) : Object.assign(document.createElement('canvas'), { width: w, height: h }); fn(c.getContext('2d'), c); CACHE[key] = c; } return CACHE[key]; };   // hi = true：按 SC 开（跟着超采样），坐标照旧写 w×h，贴的时候 drawImage(c, x, y, w, h)；不传按 w×h 像素开，成片里是糊的，只给 createPattern 的图案、createImageData 的纹理
// 模拟：状态 = 从 t0 按固定步长一步步算到 t，所以还是只由 t 决定；t 往回跳（倒放、换渲染进程）就从 t0 重算
const SIMS = {};
const sim = (key, t0, t, init, step, dt = 1 / 120) => { const n = Math.max(0, Math.floor((t - t0) / dt + 1e-6)); let s = SIMS[key]; if (!s || s.t0 !== t0 || s.n > n) s = SIMS[key] = { t0, n: 0, v: init() }; for (; s.n < n; s.n++) step(s.v, t0 + s.n * dt, dt); return s.v; };
const begin = (c, bg) => { const x = c.getContext('2d'); x.setTransform(SC, 0, 0, SC, 0, 0); x.globalAlpha = 1; x.globalCompositeOperation = 'source-over'; x.filter = 'none'; x.shadowBlur = 0; x.shadowColor = 'transparent';
  if (bg) { x.fillStyle = bg; x.fillRect(0, 0, W, H); } else x.clearRect(0, 0, W, H); return x; };

// ---------------- 状态 ----------------
let S = null, C = null, SCENE = null, INTRO_DUR = 0;
const M = { W, H, TAU, SC, clamp, lerp, smooth, ease, hash, rng, noise, layer, cached, sim, t: 0, img: {}, fonts: {}, resetTransform: (ctx) => ctx.setTransform(SC, 0, 0, SC, 0, 0) };
const MV = window.MV = { M };
MV.scene = (def) => { SCENE = def; };

// ---------------- 时间引用：'bar9' 'bar9.3' 'line4' 'beat12' 'end' 数字，后面可加 '+0.5b' '-0.1s' '+1bar' ----------------
let DB0 = 0;   // first_downbeat 在 downbeats 里的下标
const barT = (n, beat = 1) => {
  const i = DB0 + n - 1, db = S.downbeats;
  let t = (i >= 0 && i < db.length) ? db[i] : S.first_downbeat + (n - 1) * S.bar;
  if (beat !== 1) { const bi = S.beats.findIndex(b => Math.abs(b - t) < 0.03); t = (bi >= 0 && bi + beat - 1 < S.beats.length) ? S.beats[bi + beat - 1] : t + (beat - 1) * S.beat; }
  return t;
};
const ref = (r) => {
  if (r === undefined || r === null) return NaN;
  if (typeof r === 'number') return r;
  const s = String(r).replace(/\s+/g, '');
  const m = s.match(/^(bar-?\d+(?:\.\d+)?|line\d+(?:@[^+\-]+)?|beat\d+|end|start|-?\d*\.?\d+)((?:[+-]\d*\.?\d+(?:b|s|bar)?)*)$/);
  if (!m) throw new Error('看不懂的时间：' + r + '（写 bar9 / bar9.3 / line4 / line4@某个词 / line4@end / 12.5，可加 +0.5b / -0.1s）');
  let t, base = m[1];
  if (base.startsWith('bar')) { const [n, b] = base.slice(3).split('.'); t = barT(+n, b ? +b : 1); }
  else if (base.startsWith('line')) {
    const [ln, word] = base.slice(4).split('@'); const L = S.lines.find(l => l.n === +ln); if (!L) throw new Error('没有这一句：line' + ln);
    if (!word) t = L.t0; else if (word === 'end') t = L.sung_end; else t = wordT(L, word);
  }
  else if (base.startsWith('beat')) t = S.beats[+base.slice(4) - 1] ?? NaN;
  else if (base === 'end') t = S.dur; else if (base === 'start') t = 0;
  else t = +base;
  for (const o of (m[2].match(/[+-]\d*\.?\d+(?:b|s|bar)?/g) || [])) {
    const v = parseFloat(o); t += o.endsWith('bar') ? v * S.bar : o.endsWith('b') ? v * S.beat : v;
  }
  return t;
};
M.ref = ref;
// 某句里某个词开唱的时刻（逐字时间来自强制对齐）：wordT(第 5 句, '灯火')
function wordT(L, word) {
  const txt = L.chars.map(c => c.c).join(''), k = txt.indexOf(word.replace(/\s+/g, ''));
  if (k < 0) throw new Error(`第 ${L.n} 句「${L.text}」里没有「${word}」`);
  return L.chars[k].t;
}
M.word = (n, word) => wordT(M.lineN(n), word);

// ---------------- 事件与包络 ----------------
const EV = {};
const evTimes = (kind) => {
  if (Array.isArray(kind)) return kind.map(ref).sort((a, b) => a - b);
  if (EV[kind]) return EV[kind];
  throw new Error('没有这种事件：' + kind + '（beat bar kick snare hat line char shot big moment）');
};
M.events = (kind) => evTimes(kind);
M.since = (kind = 'beat', t = M.t) => { const a = evTimes(kind), i = lastIdx(a, t); return i < 0 ? Infinity : t - a[i]; };
M.until = (kind = 'beat', t = M.t) => { const a = evTimes(kind), i = lastIdx(a, t); return i + 1 < a.length ? a[i + 1] - t : Infinity; };
M.count = (kind = 'beat', t = M.t) => lastIdx(evTimes(kind), t) + 1;
// 打点包络：事件那一刻 = 1，之后按 decay（秒）指数回落；pre > 0 时事件前 pre 秒开始往上蓄力
M.pulse = (kind = 'beat', o = {}) => {
  const t = o.t ?? M.t, a = evTimes(kind), i = lastIdx(a, t), d = o.decay ?? 0.18;
  let v = i < 0 ? 0 : Math.exp(-(t - a[i]) / d);
  if (o.weight && i >= 0 && STR[kind]) v *= STR[kind][i];
  if (o.pre && i + 1 < a.length) { const k = 1 - (a[i + 1] - t) / o.pre; if (k > 0) v = Math.max(v, k * k * (o.preAmt ?? 0.6)); }
  return v;
};
const STR = {};
M.beat = (t = M.t) => { const b = S.beats, i = lastIdx(b, t); if (i < 0) return { i: -1, p: 0, t0: 0, len: S.beat }; const len = (b[i + 1] ?? b[i] + S.beat) - b[i]; return { i, p: clamp((t - b[i]) / len), t0: b[i], len }; };
M.bar = (t = M.t) => {
  const d = S.downbeats, i = lastIdx(d, t);
  const t0 = i < 0 ? S.first_downbeat - S.bar : d[i], len = i < 0 ? S.bar : (d[i + 1] ?? d[i] + S.bar) - d[i];
  const n = i - DB0 + 1;
  return { n, i, p: clamp((t - t0) / len), beat: Math.min(S.meter, Math.floor((t - t0) / (len / S.meter)) + 1), t0, len };
};
M.env = (name = 'energy', t = M.t) => { const a = S.env[name]; if (!a) return 0; const f = clamp(t * S.env.fps, 0, a.length - 1), i = Math.floor(f); return lerp(a[i], a[Math.min(a.length - 1, i + 1)], f - i); };
M.section = (t = M.t) => { const s = S.sections; let i = s.findIndex(x => t >= x.t0 && t < x.t1); if (i < 0) i = t < (s[0]?.t0 ?? 0) ? 0 : s.length - 1; const x = s[i]; return { ...x, i, p: clamp((t - x.t0) / (x.t1 - x.t0)) }; };
M.intensity = (t = M.t) => {
  const a = ARC; if (!a.length) return M.env('energy', t);
  if (t <= a[0][0]) return a[0][1]; if (t >= a[a.length - 1][0]) return a[a.length - 1][1];
  const i = lastIdx(a.map(x => x[0]), t); const [t0, v0] = a[i], [t1, v1] = a[i + 1]; return lerp(v0, v1, ease.inOut2((t - t0) / (t1 - t0)));
};
let ARC = [];

// ---------------- 歌词 ----------------
M.line = (t = M.t, lead = 0) => { const L = S.lines; for (let i = L.length - 1; i >= 0; i--) if (t >= L[i].t0 - lead && t < L[i].t1) return L[i]; return null; };   // lead：想提前几秒拿到下一句（默认 0，正好开唱那一刻换）
M.lineN = (n) => S.lines.find(l => l.n === n);
M.chars = (line, t = M.t, dur = 0.16) => { const L = typeof line === 'number' ? M.lineN(line) : line; if (!L) return [];
  return L.chars.map((c, j) => ({ c: c.c, t: c.t, j, age: t - c.t, on: clamp((t - c.t) / dur), sung: t >= c.t })); };
M.sungText = (line, t = M.t) => M.chars(line, t).filter(c => c.sung).map(c => c.c).join('');

// ---------------- 卡点表：镜头、大时刻、规则 ----------------
let SHOTS = [], MOMENTS = [], FXEV = [], DRIFT = [];
const TDUR = { cut: 0, fade: 1, whip: .5, 'whip-left': .5, 'whip-right': .5, 'whip-up': .5, 'whip-down': .5, zoom: .75, iris: 1, wipe: .75, push: 1, 'push-left': 1, 'push-right': 1, 'push-up': 1, 'push-down': 1 };
const FXDEF = {
  rgb: { amt: 16, decay: .3 }, zoomblur: { amt: .14, decay: .32 }, ring: { decay: .6, color: '#ffffff' }, speedlines: { decay: .5, color: '#000000' },
  stutter: { dur: 1, slice: .25 }, freeze: { dur: 1 }, slowmo: { dur: 2, k: .3 }, drift: { amt: .03, decay: 2 },
};
const normFx = (f) => { const o = typeof f === 'string' ? { fx: f } : { ...f }; const d = FXDEF[o.fx]; if (!d) throw new Error('没有这种特效：' + o.fx + '（' + Object.keys(FXDEF).join(' ') + '）'); return { ...d, ...o }; };
const beatsOr = (v) => typeof v === 'string' && /b$/.test(v) ? parseFloat(v) * S.beat : v;   // 'dur' 写 '2b' = 两拍；写数字 = 拍数（stutter/freeze/slowmo）

function buildCues() {
  C.shots = C.shots || [{ at: 0, scene: Object.keys(SCENE.shots || {})[0] || 'main' }];
  SHOTS = C.shots.map((s, i) => ({ ...s, i, t0: Math.max(0, ref(s.at)), in: s.in || 'cut' })).sort((a, b) => a.t0 - b.t0);
  SHOTS.forEach((s, i) => { s.t1 = i + 1 < SHOTS.length ? SHOTS[i + 1].t0 : S.dur; s.dur = s.t1 - s.t0; s.td = (s.inDur ?? TDUR[s.in] ?? 0.5) * S.beat; s.id = s.id || ('s' + (i + 1)); });
  MOMENTS = (C.moments || []).map((m, i) => ({ ...m, i, t: ref(m.at), name: m.name || ('m' + (i + 1)), fx: (m.fx || []).map(normFx) }));
  FXEV = [];
  for (const m of MOMENTS) for (const f of m.fx) FXEV.push({ ...f, t: m.t, big: !!m.big });
  for (const r of (C.rules || [])) {
    const t0 = r.from ? ref(r.from) : 0, t1 = r.to ? ref(r.to) : S.dur, every = r.every || 1, f = normFx(r);
    const ts = evTimes(r.on).filter(t => t >= t0 - 1e-3 && t < t1 - 1e-3);
    ts.forEach((t, k) => { if (k % every === (r.offset || 0)) FXEV.push({ ...f, t, rule: true, scaleArc: r.scale !== false }); });
  }
  FXEV.sort((a, b) => a.t - b.t);
  DRIFT = FXEV.filter(e => e.fx === 'drift');
  ARC = (C.arc || []).map(([r, v]) => [ref(r), v]).sort((a, b) => a[0] - b[0]);
  EV.shot = SHOTS.map(s => s.t0); EV.moment = MOMENTS.map(m => m.t).sort((a, b) => a - b); EV.big = MOMENTS.filter(m => m.big).map(m => m.t).sort((a, b) => a - b);
}
M.shot = (t = M.t) => { const i = Math.max(0, lastIdx(SHOTS, t, 't0')); const s = SHOTS[i]; return { ...s, lt: t - s.t0, p: clamp((t - s.t0) / s.dur) }; };
M.shots = () => SHOTS;
M.moment = (name) => MOMENTS.find(m => m.name === name);
M.hit = (name, o = {}) => { const m = M.moment(name); if (!m) return 0; const dt = (o.t ?? M.t) - m.t; if (dt < 0) return o.pre ? Math.max(0, 1 + dt / o.pre) ** 2 * (o.preAmt ?? .6) : 0; return Math.exp(-dt / (o.decay ?? .4)); };
M.after = (name, t = M.t) => { const m = M.moment(name); return m ? t - m.t : -Infinity; };

// 当前帧的特效强度（纯函数）
function fxAt(t) {
  const o = { drift: 0, rgb: 0, zoomblur: 0, ring: [], speed: 0, speedColor: '#000', warp: null };
  const i1 = lastIdx(FXEV, t + 1e-6, 't');
  for (let i = i1; i >= 0; i--) {
    const e = FXEV[i], dt = t - e.t; if (dt > 6) break;
    const k = e.scaleArc ? (0.35 + 0.65 * M.intensity(e.t)) : 1;
    const dec = (d) => Math.exp(-dt / d) * k;
    switch (e.fx) {
      case 'rgb': o.rgb += e.amt * dec(e.decay); break;
      case 'zoomblur': o.zoomblur += e.amt * dec(e.decay); break;
      case 'ring': if (dt < e.decay * 3) o.ring.push({ dt, e }); break;
      case 'speedlines': { const v = dec(e.decay); if (v > o.speed) { o.speed = v; o.speedColor = e.color; } break; }
      case 'stutter': case 'freeze': case 'slowmo': {
        const d = (typeof e.dur === 'number' ? e.dur * S.beat : beatsOr(e.dur));
        if (dt >= 0 && dt < d && !o.warp) o.warp = e;
        break;
      }
    }
  }
  // drift 推近不回弹，留到这个镜头结束；放在上面 6 秒的循环里会在 6 秒后一帧缩回去
  const st = SHOTS[Math.max(0, lastIdx(SHOTS, t, 't0'))].t0;
  for (let i = lastIdx(DRIFT, t + 1e-6, 't'); i >= 0 && DRIFT[i].t >= st; i--) o.drift += DRIFT[i].amt * (1 - Math.exp(-(t - DRIFT[i].t) / DRIFT[i].decay));
  return o;
}
// 时间扭曲（卡顿 / 定格 / 慢放）：只改镜头看到的时间，歌词和声音照常
function warpT(t, w) {
  if (!w) return t; const dt = t - w.t;
  if (w.fx === 'freeze') return w.t;
  if (w.fx === 'slowmo') return w.t + dt * w.k;
  if (w.fx === 'stutter') { const sl = w.slice * S.beat; return w.t + (dt % sl); }
  return t;
}

// ---------------- 字（歌词也是画面） ----------------
const SIZES = { hero: 210, big: 150, mid: 108, small: 78 };
const DEFSTYLE = { mode: 'pop', size: 'big', pos: 'lower', font: 'NotoSansSC-900', weight: '', fill: '#ffffff', stroke: '#000000', strokeW: 0.09,
  shadow: null, shadowOff: [0.05, 0.06], glow: null, dim: null, spacing: 0.02, maxW: 1640, exit: 'fade', exitDur: 0.22, lead: 0.1, layer: 'world', align: 'center' };
const lyricStyle = (L) => {
  const lc = (C.lyrics || {}), sh = SHOTS[Math.max(0, lastIdx(SHOTS, L.t0 + 0.05, 't0'))];
  const st = { ...DEFSTYLE, ...(C.look && C.look.font ? { font: C.look.font } : {}), ...(SCENE.lyricDefault || {}), ...(lc.default || {}), ...((sh && sh.lyrics) || {}), ...((lc.lines || {})['line' + L.n] || {}) };
  if (typeof st.size === 'string') st.px = SIZES[st.size] || 150; else st.px = st.size;
  return st;
};
const scratch = document.createElement('canvas').getContext('2d');
const fontStr = (st, px) => `${st.weight || ''} ${px}px "${st.font}", "NotoSansSC-900", sans-serif`;
const LAYC = {};
function layout(text, st, px) {
  const key = text + '|' + px + '|' + st.font + '|' + st.maxW + '|' + st.spacing;
  if (LAYC[key]) return LAYC[key];
  scratch.font = fontStr(st, px);
  const chars = [...text].filter(c => c !== ' ' && c !== '　');
  const raw = [...text];
  const ws = chars.map(c => scratch.measureText(c).width + st.spacing * px);
  const total = ws.reduce((a, b) => a + b, 0);
  let rows;
  if (total <= st.maxW || chars.length < 4) rows = [[0, chars.length]];
  else {   // 分两行：优先在空格处断，其次正中间
    let cut = -1, k = 0; const spaces = [];
    raw.forEach(c => { if (c === ' ' || c === '　') spaces.push(k); else k++; });
    if (spaces.length) cut = spaces.reduce((b, s) => Math.abs(s - chars.length / 2) < Math.abs(b - chars.length / 2) ? s : b, spaces[0]);
    else cut = Math.ceil(chars.length / 2);
    rows = [[0, cut], [cut, chars.length]];
  }
  const out = { chars: [], rows: [], px, lineH: px * 1.18 };
  rows.forEach(([a, b], r) => {
    const w = ws.slice(a, b).reduce((x, y) => x + y, 0); let x = -w / 2;
    out.rows.push({ w, a, b });
    for (let j = a; j < b; j++) { out.chars.push({ c: chars[j], j, r, x: x + ws[j] / 2, w: ws[j] }); x += ws[j]; }
  });
  const nr = rows.length; out.chars.forEach(c => { c.y = (c.r - (nr - 1) / 2) * out.lineH; });
  out.w = Math.max(...out.rows.map(r => r.w)); out.h = nr * out.lineH;
  return (LAYC[key] = out);
}
const anchor = (st) => {
  if (Array.isArray(st.pos)) return { x: st.pos[0], y: st.pos[1] };
  if (st.pos && typeof st.pos === 'object') return { x: st.pos.x ?? W / 2, y: st.pos.y ?? H / 2 };
  return { center: { x: W / 2, y: H / 2 }, lower: { x: W / 2, y: H * 0.8 }, upper: { x: W / 2, y: H * 0.2 }, left: { x: W * 0.3, y: H / 2 }, right: { x: W * 0.7, y: H / 2 } }[st.pos] || { x: W / 2, y: H * 0.8 };
};
function glyph(ctx, ch, x, y, px, st) {
  if (st.traceT != null && TR.has(st.font, ch)) return traceChar(ctx, ch, x, y, px, st, st.traceT);   // 缺字形的字照常排字
  if (SCENE.glyph) return SCENE.glyph(ctx, ch, x, y, px, st, M);
  ctx.font = fontStr(st, px); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if (st.shadow) { ctx.fillStyle = st.shadow; ctx.fillText(ch, x + st.shadowOff[0] * px, y + st.shadowOff[1] * px); if (st.stroke && st.strokeW) { ctx.lineWidth = st.strokeW * px * 2; ctx.lineJoin = 'round'; ctx.strokeStyle = st.shadow; ctx.strokeText(ch, x + st.shadowOff[0] * px, y + st.shadowOff[1] * px); } }
  if (st.glow) { ctx.shadowColor = st.glow; ctx.shadowBlur = px * 0.3; }
  if (st.stroke && st.strokeW) { ctx.lineWidth = st.strokeW * px * 2; ctx.lineJoin = 'round'; ctx.strokeStyle = st.stroke; ctx.strokeText(ch, x, y); }
  ctx.fillStyle = st.fillNow || st.fill; ctx.fillText(ch, x, y);
  if (st.glow) { ctx.shadowBlur = 0; ctx.shadowColor = 'transparent'; }
}
M.glyph = glyph;

// ---------------- 线条字：字形轮廓当线一笔一笔描出来，再从下往上灌金（歌词 mode 'trace'；片名、演唱者在 scene.js 用 M.trace）----------------
// 轮廓是 bake_glyphs.py 从字体烘的 glyphs.json：{ 字体名: { asc, desc, glyphs: { 字: { a 字宽, c [[x,y,x,y…] 每段轮廓] } } } }，单位 em，y 朝下、基线 0
let GLY = {};
const GOLD = { line: '#e9d7a5', fill: ['#fbeecb', '#ecd39a', '#d6b06e', '#bf9350'], edge: '#fff3d2' };
const TR = {
  has: (font, ch) => !!(GLY[font] && GLY[font].glyphs[ch]),
  font(font) { if (!GLY[font]) throw new Error(`线条字没有 ${font} 的字形：跑 bake_glyphs.py <项目>（字体要写进 cues.json 或跟在命令后面）`); return GLY[font]; },
  compose(font, str, size, x0, base) {   // 一串字的轮廓：groups 每个字一组（按书写顺序），raw 全部；x0 第一个字的左边，base 基线
    const F = TR.font(font), raw = [], groups = []; let x = x0;
    for (const ch of str) {
      const g = F.glyphs[ch]; if (!g) { x += size * 0.3; continue; }
      const gs = g.c.map(c => { const p = []; for (let i = 0; i < c.length; i += 2) p.push([x + c[i] * size, base + c[i + 1] * size]); return p; });
      raw.push(...gs); groups.push(gs); x += g.a * size;
    }
    return { raw, groups, w: x - x0 };
  },
  ink(raw) { const b = [1e9, 1e9, -1e9, -1e9]; for (const s of raw) for (const q of s) { b[0] = Math.min(b[0], q[0]); b[1] = Math.min(b[1], q[1]); b[2] = Math.max(b[2], q[0]); b[3] = Math.max(b[3], q[1]); } return b; },
  chain(groups, pen) {   // 每段轮廓按「离上一笔收笔最近」排先后，方向取先往右的一侧；一个字描完才进下一个字
    const out = [];
    for (const raw of groups) {
      const rest = raw.slice();
      while (rest.length) {
        let bi = 0, bp = 0, bd = 1e9;
        rest.forEach((s, i) => s.forEach((q, k) => { const d = (q[0] - pen[0]) ** 2 + (q[1] - pen[1]) ** 2; if (d < bd) { bd = d; bi = i; bp = k; } }));
        const s = rest.splice(bi, 1)[0], fwd = s.slice(bp).concat(s.slice(0, bp + 1)), rev = fwd.slice().reverse();
        let df = 0, dr = 0; for (let i = 1; i < Math.min(fwd.length, 9); i++) { df += fwd[i][0] - fwd[i - 1][0]; dr += rev[i][0] - rev[i - 1][0]; }
        const pts = df >= dr ? fwd : rev, cum = [0]; let L = 0;
        for (let i = 1; i < pts.length; i++) cum.push(L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
        out.push({ pts, cum, L }); pen = pts[pts.length - 1];
      }
    }
    return out;
  },
  path(raw) { const p = new Path2D(); for (const s of raw) { s.forEach((q, i) => (i ? p.lineTo(q[0], q[1]) : p.moveTo(q[0], q[1]))); p.closePath(); } return p; },
  total: (ss, gap) => ss.reduce((T, s) => T + s.L + gap, 0),
  penAt(ss, upto, gap) {   // 描到第 upto 像素时笔尖在哪
    for (const s of ss) {
      if (upto <= s.L) { let i = 0; while (i < s.cum.length - 1 && s.cum[i + 1] <= upto) i++; const u = clamp((upto - s.cum[i]) / ((s.cum[i + 1] - s.cum[i]) || 1)), b = s.pts[Math.min(i + 1, s.pts.length - 1)]; return [lerp(s.pts[i][0], b[0], u), lerp(s.pts[i][1], b[1], u)]; }
      upto -= s.L + gap;
    }
    const l = ss[ss.length - 1]; return l.pts[l.pts.length - 1];
  },
  drawTo(o, ss, upto, gap) {   // 描到第 upto 像素，提笔处断开（每段之间空 gap 像素的时间）
    for (const s of ss) {
      if (upto <= 0) break;
      const take = Math.min(upto, s.L);
      if (take > 0.4) {
        o.beginPath(); o.moveTo(s.pts[0][0], s.pts[0][1]); let i = 1;
        for (; i < s.pts.length && s.cum[i] <= take; i++) o.lineTo(s.pts[i][0], s.pts[i][1]);
        if (i < s.pts.length) { const u = (take - s.cum[i - 1]) / ((s.cum[i] - s.cum[i - 1]) || 1); o.lineTo(lerp(s.pts[i - 1][0], s.pts[i][0], u), lerp(s.pts[i - 1][1], s.pts[i][1], u)); }
        o.stroke();
      }
      upto -= s.L + gap;
    }
  },
  pen(o, p, a, r = 30) {   // 笔尖光（不跟拍闪）
    if (a <= 0.01) return;
    const g = o.createRadialGradient(p[0], p[1], 0, p[0], p[1], r);
    g.addColorStop(0, `rgba(255,244,218,${0.85 * a})`); g.addColorStop(0.35, `rgba(233,215,165,${0.26 * a})`); g.addColorStop(1, 'rgba(233,215,165,0)');
    o.save(); o.globalCompositeOperation = 'lighter'; o.fillStyle = g; o.beginPath(); o.arc(p[0], p[1], r, 0, TAU); o.fill();
    o.fillStyle = `rgba(255,248,230,${0.95 * a})`; o.beginPath(); o.arc(p[0], p[1], Math.max(1.2, r * 0.08), 0, TAU); o.fill(); o.restore();
  },
  fill(o, P, b, k, cols = GOLD.fill) {   // 金从字底往上灌到 k：渐变钉在字上，只抬液面，液面一线亮边；b 是 ink 框
    const top = b[1] - 4, bot = b[3] + 4, fy = bot - (bot - top) * k, a0 = o.globalAlpha, h = Math.max(4, (bot - top) * 0.14);
    o.save(); o.clip(P, 'nonzero');
    const g = o.createLinearGradient(0, top, 0, bot); cols.forEach((c, i) => g.addColorStop(i / (cols.length - 1), c));
    o.globalAlpha = a0 * 0.97; o.fillStyle = g; o.fillRect(b[0] - 4, fy, b[2] - b[0] + 8, bot - fy + 4);
    const gg = o.createLinearGradient(0, fy - h, 0, fy + 2); gg.addColorStop(0, 'rgba(247,227,180,0)'); gg.addColorStop(1, 'rgba(247,227,180,0.96)');
    o.globalAlpha = a0 * (1 - clamp((k - 0.92) / 0.08)); o.fillStyle = gg; o.fillRect(b[0] - 4, fy - h, b[2] - b[0] + 8, h + 2);
    o.restore();
  },
};
// 片名和演唱者（SKILL.md 第 3 步「片名和演唱者」的默认画法）：笔描歌名轮廓 → 从下往上灌金 → 一道柔光从左扫到右 → 署名线从右往左 → 描演唱者、灌金。
// scene.js 的 overlay 里调：M.trace.title(ctx, 从起笔算的秒, 透明度, opts)；什么时候写、什么时候退由 scene.js 定，写完约 TR.titleDur 秒。
// opts（都可省）：title 歌名（默认 cues.title → song.title）、artist 演唱者（默认 song.artist）、font / artistFont（默认 look.titleFont）、
//   x 中线、y 歌名基线、size、artistY、artistSize、line 线色、fill 灌金的渐变
const TTL = {};
TR.titleDur = 6.6;
TR.title = (o, lt, a, opts = {}) => {
  if (lt < -0.12 || a <= 0.002) return;
  const look = C.look || {}, font = opts.font || look.titleFont, afont = opts.artistFont || font;
  const title = opts.title ?? (C.title || String(S.title || '').replace(/_/g, ' ')), artist = opts.artist ?? (S.artist || '');
  const X = opts.x ?? W / 2, TB = opts.y ?? 340, TS = opts.size ?? 200, AB = opts.artistY ?? TB + 130, AS = opts.artistSize ?? 46, GAP = 18;
  const key = [font, afont, title, artist, X, TB, TS, AB, AS].join('|');
  let I = TTL[key];
  if (!I) {
    const lay = (f, str, sz, base) => { const c0 = TR.compose(f, str, sz, 0, 0), b = TR.ink(c0.raw), dx = X - (b[0] + b[2]) / 2, c = TR.compose(f, str, sz, dx, base); return { c, b: TR.ink(c.raw) }; };
    const t = lay(font, title, TS, TB), tS = TR.chain(t.c.groups, [t.b[0] - 20, TB - TS]);
    I = { tS, tT: TR.total(tS, GAP), tP: TR.path(t.c.raw), tb: t.b };
    if (artist) { const r = lay(afont, artist, AS, AB), aS = TR.chain(r.c.groups, [r.b[0] - 20, AB - AS]); Object.assign(I, { aS, aT: TR.total(aS, 9), aP: TR.path(r.c.raw), ab: r.b, ruleY: AB - AS - 4, rule: [r.b[0] - 46, r.b[2] + 46] }); }   // 左右各出 46：署名居中在横线下（原来只左边出头，名字偏右）
    TTL[key] = I;
  }
  const K = { fill: 3.05, sheen: 4.0, rule: 4.9, art0: 5.35, art1: 6.15 }, line = opts.line || GOLD.line, cols = opts.fill || GOLD.fill;
  const e = (t0, d) => ease.inOut3(clamp((lt - t0) / d)), tp = e(0, 3.0), fp = e(K.fill, 1.1), b = I.tb;
  o.save(); o.globalAlpha *= a; o.lineCap = 'round'; o.lineJoin = 'round';
  if (tp > 0) { o.save(); o.strokeStyle = line; o.lineWidth = Math.max(2.1, TS * 0.0105); o.shadowColor = line; o.shadowBlur = 4; o.globalAlpha *= 0.92 - 0.45 * fp; TR.drawTo(o, I.tS, tp * I.tT, GAP); o.restore(); }
  if (fp > 0) {
    TR.fill(o, I.tP, b, fp, cols);
    const rv = clamp((fp - 0.86) / 0.14);
    if (rv > 0) { o.save(); o.globalAlpha *= 0.5 * rv; o.strokeStyle = GOLD.edge; o.lineWidth = 1.1; o.stroke(I.tP); o.restore(); }   // 灌满再压一道细亮边
  }
  const sp = e(K.sheen, 1.1);
  if (sp > 0 && sp < 1) {   // 走光
    const w = b[2] - b[0], bx = b[0] - 260 + (w + 560) * sp, g2 = o.createLinearGradient(bx - 170, 0, bx + 170, 0);
    g2.addColorStop(0, 'rgba(255,252,240,0)'); g2.addColorStop(0.5, 'rgba(255,252,240,.46)'); g2.addColorStop(1, 'rgba(255,252,240,0)');
    o.save(); o.clip(I.tP, 'nonzero'); o.globalCompositeOperation = 'lighter'; o.globalAlpha *= 0.9; o.fillStyle = g2; o.fillRect(b[0] - 200, b[1] - 40, w + 400, b[3] - b[1] + 80); o.restore();
  }
  let pen = tp < 1 ? TR.penAt(I.tS, tp * I.tT, GAP) : TR.penAt(I.tS, I.tT, GAP), pa = tp < 1 ? 1 : 0.7;
  if (I.aS) {
    const rp = e(K.rule, 0.45), [x0, x1] = I.rule, ap = e(K.art0, K.art1 - K.art0), af = clamp((lt - K.art1) / 0.45);
    if (rp > 0) { o.save(); o.strokeStyle = line; o.lineWidth = 1.5; o.globalAlpha *= 0.62 * rp; o.beginPath(); o.moveTo(x1, I.ruleY); o.lineTo(x1 - (x1 - x0) * rp, I.ruleY); o.stroke(); o.restore(); }   // 署名线从右往左
    if (ap > 0) { o.save(); o.strokeStyle = line; o.lineWidth = 1.45; o.shadowColor = line; o.shadowBlur = 3; o.globalAlpha *= 0.82; TR.drawTo(o, I.aS, ap * I.aT, 9); o.restore(); }
    if (af > 0) {   // 小字描完也灌金，只留轮廓会发虚
      const ab = I.ab, ag = o.createLinearGradient(0, ab[1], 0, ab[3]); cols.forEach((c, i) => ag.addColorStop(i / (cols.length - 1), c));
      o.save(); o.globalAlpha *= 0.94 * af; o.fillStyle = ag; o.fill(I.aP, 'nonzero'); o.globalAlpha = o.globalAlpha / 0.94 * 0.5; o.strokeStyle = GOLD.edge; o.lineWidth = 0.9; o.stroke(I.aP); o.restore();
    }
    if (lt >= K.rule && lt < K.art0) { pen = [x1 - (x1 - x0) * rp, I.ruleY]; pa = 1; }
    else if (lt >= K.art0) { pen = TR.penAt(I.aS, ap * I.aT, 9); pa = ap < 1 ? 1 : 0.7 * (1 - clamp((lt - K.art1) / 0.8)); }
  } else if (tp >= 1) pa = 0.7 * (1 - clamp((lt - K.sheen) / 0.8));
  TR.pen(o, pen, pa * clamp((lt + 0.12) / 0.12));   // 笔尖光：描的时候跟着笔，阶段之间停在收笔处，写完慢慢收
  o.restore();
};
M.trace = TR;
const TRC = {};
function traceChar(o, ch, x, y, px, st, lt) {   // 歌词 trace 的一个字：开唱起 traceDur 秒描完轮廓，接着灌金，灌满压一道亮边
  const key = st.font + '|' + ch + '|' + px;
  let G = TRC[key];
  if (!G) {
    const F = GLY[st.font], w = F.glyphs[ch].a * px, c = TR.compose(st.font, ch, px, -w / 2, (F.asc - F.desc) / 2 * px), b = TR.ink(c.raw);   // 和 fillText 的 center / middle 对齐
    const ss = TR.chain(c.groups, [b[0] - px * 0.1, b[1]]);
    G = TRC[key] = { ss, T: TR.total(ss, px * 0.09), P: TR.path(c.raw), b };
  }
  const d = st.traceDur || 0.34, gap = px * 0.09, lw = Math.max(2, px * 0.024), line = st.traceLine || GOLD.line;
  const tp = ease.inOut3(clamp(lt / d)), fp = ease.out3(clamp((lt - d * 0.75) / 0.3)), rv = clamp((lt - d * 0.75 - 0.24) / 0.12);
  o.save(); o.translate(x, y); o.lineCap = 'round'; o.lineJoin = 'round';
  if (fp < 1) { o.save(); o.strokeStyle = line; o.lineWidth = lw; o.shadowColor = line; o.shadowBlur = lw * 2; o.globalAlpha *= 0.92 - 0.45 * fp; TR.drawTo(o, G.ss, tp * G.T, gap); o.restore(); }
  if (fp > 0) TR.fill(o, G.P, G.b, fp, st.traceFill || GOLD.fill);
  if (rv > 0) { o.save(); o.globalAlpha *= 0.5 * rv; o.strokeStyle = GOLD.edge; o.lineWidth = lw * 0.6; o.stroke(G.P); o.restore(); }
  if (tp < 1) TR.pen(o, TR.penAt(G.ss, tp * G.T, gap), 1, px * 0.28);
  o.restore();
}
let LOG = [];
const logText = (n, px, a, txt) => { if (a > 0.02 && px > 0) LOG.push({ n, px: Math.round(px), a: +a.toFixed(2), txt: (txt || '').slice(0, 16) }); };
M.logLyric = (n, px, alpha = 1, txt = '') => logText(n, px, alpha, txt);   // 自己画歌词（mode: 'scene'）时调用，审片才知道这句上屏了
M.noLyrics = NOLYR;   // 自己画歌词的地方也要看它，为 true 就别画
// Blender 镜头：返回 blender.py 渲好的这一帧（Image）；没渲过返回 null，这时由 three.js 画（references/blender.md）
M.plate = (id = M.s.id, layer = '') => { const f = Math.round(M.t * 60), fs = PL && PL[id]; if (!fs || (layer && !(PL._layers || new Set()).has(layer))) return null;   // id：要别的镜头同一刻的帧（自己做叠化）；layer：附加图层（<镜头>/<图层>/<帧>.png），没有这层是 null
  const k = id + '/' + (layer ? layer + '/' : '') + f; if (!PIMG[k]) throw new Error(`Blender 镜头 ${id} 缺第 ${f} 帧${layer ? '的 ' + layer + ' 层' : ''}（out/blender/）：重跑 blender.py frames`); return PIMG[k]; };
window.prep = async (t) => {   // 每帧画之前等它（render.py、lyric_layout.py、预览）：scene.js 的 prep 里要等的东西，这一刻要用的 Blender 帧
  if (t < 0 && INTRO_DUR > 0) return;
  if (SCENE.prep) { const { out, inn } = onStage(t), w = fxAt(t).warp; for (const sh of out ? [out, inn] : [inn]) { const fn = SCENE.prep[sh.scene]; if (fn) { const s = shotS(sh, t, w); M.t = s.t; M.s = s; await fn(s, M); } } }
  if (!PL) return; const f = Math.round(warpT(t, fxAt(t).warp) * 60), need = {};
  for (const id in PL) if (id !== '_layers' && PL[id].has(f)) { const n = String(f).padStart(5, '0'); need[id + '/' + f] = `out/blender/${id}/${n}.png`; for (const ly of PL._layers || []) need[id + '/' + ly + '/' + f] = `out/blender/${id}/${ly}/${n}.png`; }
  for (const k in PIMG) if (!need[k]) delete PIMG[k];
  await Promise.all(Object.entries(need).filter(([k]) => !PIMG[k]).map(([k, u]) => new Promise((ok, bad) => { const im = new Image(); im.onload = () => { PIMG[k] = im; ok(); }; im.onerror = () => bad(new Error('Blender 帧读不到：' + u)); im.src = u; })));
};

// 退场：返回对一个字状态的修改
function exitMod(kind, ex, j, n, s, cx, cy) {
  if (ex <= 0) return;
  const h = hash(j + 1, n * 7 + 3);
  switch (kind) {
    case 'cut': s.a = 0; break;
    case 'up': s.y -= ex * ex * 140; s.a *= 1 - ex; break;
    case 'down': s.y += ex * ex * 140; s.a *= 1 - ex; break;
    case 'zoom': s.sc *= 1 + ex * 1.6; s.a *= 1 - ex; break;
    case 'fall': { const e = clamp(ex * 1.4 - (j / Math.max(1, n)) * 0.4); s.y += e * e * 900; s.rot += (h - .5) * e * 2.4; s.a *= 1 - e * e; break; }
    case 'shatter': { const ang = Math.atan2(s.y - cy, s.x - cx + (h - .5) * 40) + (h - .5) * 0.8, d = ex ** 1.4 * (700 + h * 500); s.x += Math.cos(ang) * d; s.y += Math.sin(ang) * d; s.rot += (h - .5) * ex * 7; s.sc *= 1 + ex * .5; s.a *= 1 - ex; break; }
    case 'squash': s.sc *= 1 - ex * 0.9; s.a *= 1 - ex * ex; break;
    default: s.a *= 1 - ex;   // fade
  }
}
// 各种上屏方式：返回每个字的 {x, y, sc, rot, a, fill}
const MODES = {
  pop(L, st, t, c, lay) { const on = clamp((t - c.t) / 0.16); if (t < c.t) return null; return { sc: ease.outBack(on, 2.2), a: 1 }; },
  slam(L, st, t, c, lay) { if (t < c.t) return null; const on = clamp((t - c.t) / 0.11); const land = t - c.t - 0.11; const jig = land > 0 ? Math.exp(-land / 0.08) * 0.06 : 0; return { sc: lerp(2.5, 1, ease.out3(on)) + jig, a: smooth(0, .35, on), ghost: on < 1 }; },
  karaoke(L, st, t, c, lay) { if (t < L.t0 - st.lead) return null; const k = clamp((t - c.t) / 0.08); const bump = t >= c.t ? Math.exp(-(t - c.t) / 0.12) * 0.1 : 0;
    return { sc: 1 + bump, a: smooth(L.t0 - st.lead, L.t0 + 0.05, t), fill: k >= 1 ? st.fill : (st.dim || 'rgba(255,255,255,.32)'), mix: k }; },
  type(L, st, t, c, lay) { if (t < c.t) return null; return { sc: 1, a: 1 }; },
  stamp(L, st, t, c, lay) { const k = clamp((t - L.t0) / 0.13); if (t < L.t0) return null; return { sc: lerp(1.55, 1, ease.out3(k)), a: k > 0 ? 1 : 0, rotLine: lerp(-0.16, -0.05, ease.out3(k)) * (hash(L.n) > .5 ? 1 : -1) }; },
  wave(L, st, t, c, lay) { if (t < c.t) return null; const on = clamp((t - c.t) / 0.16), b = M.beat(t); return { sc: ease.outBack(on, 2) * (1 + 0.08 * M.pulse('beat', { t, decay: .15 })), dy: Math.sin(TAU * b.p + c.j * 0.7) * lay.px * 0.09, a: 1 }; },
  scatter(L, st, t, c, lay) { if (t < c.t) return null; const on = clamp((t - c.t) / 0.15), h1 = hash(c.j + 3, L.n), h2 = hash(c.j + 9, L.n + 5), h3 = hash(c.j, L.n + 11);
    return { abs: [lerp(260, W - 260, h1), lerp(220, H - 220, h2)], sc: ease.outBack(on, 2.4) * lerp(0.75, 1.6, h3), rot: (h2 - .5) * 0.5, a: 1 }; },
  big(L, st, t, c, lay) { if (t < c.t) return null; const on = clamp((t - c.t) / 0.1); return { sc: lerp(1.35, 1, ease.out3(on)), a: smooth(0, .5, on) }; },
  stack(L, st, t, c, lay, chs) {   // 正在唱的那个字占满画面，唱过的排到下方一行
    if (t < c.t) return null;
    const cur = chs.filter(x => t >= x.t).length - 1, n = chs.length;
    const rowPx = Math.min(110, 1500 / n), rowX = W / 2 - (n - 1) * rowPx * 0.55 + c.j * rowPx * 1.1;
    if (c.j === cur) { const on = clamp((t - c.t) / 0.12); return { abs: [W / 2, H * 0.44], scPx: 560, sc: lerp(1.25, 1, ease.out3(on)), a: 1 }; }
    const k = ease.inOut3(clamp((t - chs[c.j + 1].t) / 0.16));
    return { abs: [lerp(W / 2, rowX, k), lerp(H * 0.44, H * 0.86, k)], scPx: lerp(560, rowPx, k), sc: 1, a: 1 };
  },
};
MODES.trace = (L, st, t, c) => t < c.t ? null : { sc: 1, a: 1, tr: t - c.t };   // 线条字：每个字开唱时描线、灌金（traceChar）
MODES.chat = MODES.type; MODES.bubble = MODES.pop;

function drawLine(ctx, L, st, t, camZoom) {
  const mode = MODES[st.mode]; if (!mode) throw new Error('没有这种歌词上屏方式：' + st.mode + '（' + Object.keys(MODES).join(' ') + ' scene none）');
  if (st.mode === 'trace') TR.font(st.font);
  let px = st.px;
  if (st.mode === 'big') { const l0 = layout(L.text, { ...st, maxW: 99999 }, 100); px = Math.min(260, 100 * (W * 0.86) / l0.w); }
  else if (st.mode !== 'stack' && st.mode !== 'scatter') {   // 一行太长就缩字号，别出画面（最多两行）
    const l1 = layout(L.text, { ...st, maxW: 99999 }, px), rows = l1.w > st.maxW ? 2 : 1, need = l1.w / rows * (rows === 2 ? 1.08 : 1);
    if (need > Math.min(st.maxW, W * 0.84)) px *= Math.min(st.maxW, W * 0.84) / need;
  }
  const lay = layout(L.text, st, px), A = anchor(st);
  const tEnd = L.t1, ex = clamp((t - tEnd) / st.exitDur);
  const chs = L.chars;
  // 气泡 / 聊天框 / 印章框（整句的底）
  const firstOn = t >= L.t0;
  if ((st.mode === 'bubble' || st.mode === 'chat' || st.box) && t >= L.t0 - st.lead) {
    const k = ease.outBack(clamp((t - L.t0 + st.lead) / 0.2), 1.8) * (1 - ex), padX = px * 0.55, padY = px * 0.42;
    let bw = lay.w + padX * 2;
    if (st.mode === 'chat') { const shown = chs.filter(c => t >= c.t).length; bw = Math.max(px * 2, (lay.w * shown / chs.length) + padX * 2); }
    const bh = lay.h + padY * 2;
    ctx.save(); ctx.translate(A.x, A.y); ctx.scale(k, k);
    const fill = st.boxFill || (st.mode === 'chat' ? '#ffffff' : '#ffffff'), line = st.boxStroke || '#111111';
    ctx.beginPath(); const x0 = st.mode === 'chat' ? -lay.w / 2 - padX : -bw / 2;
    ctx.roundRect(x0, -bh / 2, bw, bh, st.mode === 'chat' ? px * 0.5 : px * 0.6);
    if (st.mode === 'bubble') { const tx = st.tail ? st.tail[0] - A.x : -bw * 0.2, ty = st.tail ? st.tail[1] - A.y : bh * 1.1; ctx.moveTo(-bw * 0.08, bh / 2 - 2); ctx.lineTo(tx, ty); ctx.lineTo(bw * 0.08, bh / 2 - 2); }
    ctx.fillStyle = fill; ctx.fill(); if (st.boxStrokeW !== 0) { ctx.lineWidth = st.boxStrokeW || px * 0.06; ctx.strokeStyle = line; ctx.stroke(); }
    ctx.restore();
  }
  if (st.mode === 'stamp' && st.frame !== false && firstOn) {
    const s0 = MODES.stamp(L, st, t, chs[0], lay); if (s0) { ctx.save(); ctx.globalAlpha *= (1 - ex); ctx.translate(A.x, A.y); ctx.rotate(s0.rotLine); ctx.scale(s0.sc, s0.sc);
      ctx.strokeStyle = st.frameColor || st.fill; ctx.lineWidth = px * 0.07; ctx.strokeRect(-lay.w / 2 - px * 0.35, -lay.h / 2 - px * 0.22, lay.w + px * 0.7, lay.h + px * 0.44); ctx.restore(); }
  }
  let vis = 0, amax = 0;
  for (const c of lay.chars) {
    const cs = chs[c.j] || { t: L.t0 };
    const s0 = mode(L, st, t, { ...c, t: cs.t, j: c.j }, lay, chs.map((x, j) => ({ ...x, j })));
    if (!s0) continue;
    const s = { x: A.x + c.x, y: A.y + c.y, sc: s0.sc ?? 1, rot: s0.rot || 0, a: s0.a ?? 1 };
    if (st.mode === 'chat' || st.align === 'left') s.x = A.x - lay.w / 2 + c.x + lay.rows[c.r].w / 2;
    if (s0.abs) { s.x = s0.abs[0]; s.y = s0.abs[1]; }
    if (s0.dy) s.y += s0.dy;
    if (s0.rotLine) { const ca = Math.cos(s0.rotLine), sa = Math.sin(s0.rotLine), dx = s.x - A.x, dy = s.y - A.y; s.x = A.x + (dx * ca - dy * sa) * s.sc; s.y = A.y + (dx * sa + dy * ca) * s.sc; s.rot += s0.rotLine; }
    exitMod(st.exit, ex, c.j, chs.length, s, A.x, A.y);
    if (s.a <= 0.01) continue;
    const cpx = s0.scPx || px;
    ctx.save(); ctx.globalAlpha *= s.a; ctx.translate(s.x, s.y); ctx.rotate(s.rot); ctx.scale(s.sc, s.sc);
    if (s0.ghost) { ctx.save(); ctx.globalAlpha *= 0.25; ctx.scale(1.25, 1.25); glyph(ctx, c.c, 0, 0, cpx, st); ctx.restore(); }
    let st2 = s0.fill ? { ...st, fillNow: s0.fill } : st;
    if (s0.tr != null) st2 = { ...st2, traceT: s0.tr };
    glyph(ctx, c.c, 0, 0, cpx, st2);
    ctx.restore();
    vis++; amax = Math.max(amax, s.a);
    if (st.mode === 'stack' && s0.scPx === 560) logText(L.n, cpx * s.sc * camZoom, s.a, c.c);
  }
  // 打字机光标
  if ((st.mode === 'type' || st.mode === 'chat') && t >= L.t0 && ex < 1 && st.cursor !== false) {
    const shown = chs.filter(c => t >= c.t).length; const last = lay.chars[Math.max(0, shown - 1)];
    if (Math.floor((t - L.t0) / (S.beat / 2)) % 2 === 0 || shown < chs.length) {
      const x = A.x + (last ? last.x + last.w / 2 : -lay.w / 2) + px * 0.12, y = A.y + (last ? last.y : 0);
      ctx.save(); ctx.globalAlpha *= 1 - ex; ctx.fillStyle = st.cursorColor || st.fill; ctx.fillRect(x, y - px * 0.42, px * 0.09, px * 0.84); ctx.restore();
    }
  }
  if (vis && st.mode !== 'stack') logText(L.n, px * camZoom, amax * (1 - ex * 0.5), L.text);
}
function drawLyrics(ctx, t, where, camZoom) {
  if (NOLYR) return;
  for (const L of S.lines) {
    const st = lyricStyle(L);
    if (st.mode === 'scene' || st.mode === 'none' || (st.layer || 'world') !== where) continue;
    if (t < L.t0 - st.lead - 0.05 || t > L.t1 + st.exitDur) continue;
    drawLine(ctx, L, st, t, camZoom);
  }
}
M.drawLine = (ctx, n, o = {}, t = M.t) => { const L = M.lineN(n); if (L && !NOLYR) drawLine(ctx, L, { ...lyricStyle(L), ...o, px: o.px || SIZES[o.size] || o.size || lyricStyle(L).px }, t, 1); };
M.text = (ctx, str, x, y, o = {}) => {   // 普通的字（不是歌词）
  const px = o.size || 64, st = { ...DEFSTYLE, ...o, px };
  ctx.save(); ctx.globalAlpha *= o.alpha ?? 1; ctx.translate(x, y); if (o.rot) ctx.rotate(o.rot);
  const lay = layout(str, { ...st, maxW: o.maxW || 99999 }, px);
  for (const c of lay.chars) glyph(ctx, c.c, c.x + (o.align === 'left' ? lay.w / 2 : o.align === 'right' ? -lay.w / 2 : 0), c.y, px, st);
  ctx.restore(); return lay.w;
};
M.measure = (str, o = {}) => layout(str, { ...DEFSTYLE, ...o, maxW: 99999 }, o.size || 64).w;

// ---------------- 图片（生图素材）：铺满 + 推拉摇 ----------------
// zoom 1 = 正好铺满画面；cx / cy（0..1）= 图上哪一点放在画面中心；会自动收住，不露边
M.photo = (ctx, img, o = {}) => {
  if (typeof img === 'string') { const k = img; img = M.img[k]; if (!img) throw new Error('没有这张图：' + k + '（在 cues.json images 或 scene.js images 里登记）'); }
  const zoom = Math.max(1, o.zoom ?? 1), cx = o.cx ?? .5, cy = o.cy ?? .5;
  const sc = Math.max(W / img.width, H / img.height) * zoom, w = img.width * sc, h = img.height * sc;
  const x = Math.min(0, Math.max(W - w, W / 2 - cx * w)), y = Math.min(0, Math.max(H - h, H / 2 - cy * h));
  ctx.save(); ctx.globalAlpha *= o.alpha ?? 1; if (o.filter) ctx.filter = o.filter; ctx.drawImage(img, x, y, w, h); ctx.restore();
};
// 镜头内从 from 推到 to：返回 {zoom, cx, cy}
M.kb = (s, from = {}, to = {}, easeName = 'inOut2') => { const e = E(easeName)(clamp(s.p)); return { zoom: lerp(from.zoom ?? 1, to.zoom ?? from.zoom ?? 1, e), cx: lerp(from.cx ?? .5, to.cx ?? from.cx ?? .5, e), cy: lerp(from.cy ?? .5, to.cy ?? from.cy ?? .5, e) }; };
// 氛围粒子（纯函数）：embers 火星上飘 / dust 风沙横吹 / rain 雨 / snow 雪 / petals 花瓣 / sparks 炸开的火花（at 时刻） / fireworks 烟花（at 时刻或 on 拍子）
M.particles = (ctx, name, o = {}) => {
  const t = o.t ?? M.t, n = o.n ?? 60, col = o.color, seed = o.seed ?? 7, a0 = o.alpha ?? 1;
  ctx.save(); ctx.globalAlpha *= a0;
  const R = (i, k) => hash(i + seed * 1000, k);
  if (name === 'embers' || name === 'snow' || name === 'rain' || name === 'dust' || name === 'petals') {
    for (let i = 0; i < n; i++) {
      const sp = { embers: 90, snow: 60, rain: 1400, dust: 700, petals: 120 }[name] * (0.6 + R(i, 1)) * (o.speed ?? 1);
      const life = (H + 200) / sp, ph = R(i, 2) * life, k = ((t + ph) % life) / life;
      let x = R(i, 3) * (W + 400) - 200, y;
      if (name === 'embers') { y = H + 50 - k * (H + 200); x += Math.sin(t * 1.3 + i) * 40; }
      else if (name === 'dust') { x = ((R(i, 3) * W + t * sp) % (W + 400)) - 200; y = R(i, 4) * H; }
      else { y = -100 + k * (H + 200); x += (name === 'rain' ? -0.25 : 0.15) * k * H + (name === 'petals' ? Math.sin(t * 2 + i) * 60 : 0); }
      const r = (o.size ?? { embers: 3, snow: 4, rain: 1.5, dust: 2, petals: 6 }[name]) * (0.5 + R(i, 5));
      ctx.fillStyle = col || { embers: '#ffb347', snow: '#ffffff', rain: '#cfe3ff', dust: '#d9b77a', petals: '#ff9fb3' }[name];
      if (name === 'rain') { ctx.globalAlpha = a0 * 0.5; ctx.fillRect(x, y, r, 38); }
      else { ctx.globalAlpha = a0 * (name === 'embers' ? (1 - k) * (0.5 + 0.5 * Math.sin(t * 9 + i)) : 0.8); ctx.beginPath(); ctx.ellipse(x, y, r * (name === 'petals' ? 1.6 : 1), r, t + i, 0, TAU); ctx.fill(); }
    }
  } else if (name === 'sparks' || name === 'fireworks') {
    const times = o.at !== undefined ? [].concat(o.at).map(ref) : evTimes(o.on || 'bar');
    for (let q = 0; q < times.length; q++) {
      const dt = t - times[q]; if (dt < 0 || dt > 1.6) continue;
      const cx = o.x ?? (name === 'fireworks' ? lerp(300, W - 300, R(q, 11)) : W / 2), cy = o.y ?? (name === 'fireworks' ? lerp(150, 450, R(q, 12)) : H / 2);
      const hue = o.hue ?? (R(q, 13) * 360), k = dt / 1.6, rad = ease.outExpo(Math.min(1, dt / 0.9)) * (o.r ?? 320);
      for (let i = 0; i < n; i++) {
        const ang = i / n * TAU + R(q, i) * 0.2, rr = rad * (0.7 + 0.3 * R(i, q + 3)), drop = dt * dt * 120;
        ctx.globalAlpha = a0 * (1 - k) ** 1.5; ctx.fillStyle = col || `hsl(${hue} 90% ${65 + 20 * R(i, 9)}%)`;
        ctx.beginPath(); ctx.arc(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr + drop, (o.size ?? 3.5) * (1 - k * 0.6), 0, TAU); ctx.fill();
      }
    }
  }
  ctx.restore();
};
// 内置镜头 photo：一张图 + 推拉摇 + 氛围粒子。cues.json 里直接写，不用写代码：
// {"at":"line3","scene":"photo","params":{"img":"s3","from":{"zoom":1.05,"cx":0.4},"to":{"zoom":1.2,"cx":0.55},"particles":[{"name":"embers","n":50}]}}
const PHOTO_SHOT = (ctx, s, M) => {
  const P = s.params || {}; const v = M.kb(s, P.from || { zoom: 1.04 }, P.to || { zoom: 1.12 }, P.ease || 'inOut2');
  M.photo(ctx, P.img, v);
  if (P.tint) { ctx.save(); ctx.globalAlpha = P.tint.alpha ?? 0.25; ctx.globalCompositeOperation = P.tint.mode || 'multiply'; ctx.fillStyle = P.tint.color; ctx.fillRect(0, 0, W, H); ctx.restore(); }
  for (const q of (P.particles || [])) M.particles(ctx, q.name, q);
};

// ---------------- 转场 ----------------
const share = (m, N, g) => m / (N - (N - 1 - g) * m);   // N 份叠成一张时第 g 份的透明度：各占一样多，合起来不透明度 m
const mirror = (o, img, z) => {   // 绕画面中心缩放；小于 1 时四周用镜像补满，不露黑边
  const r = z < 1 ? 1 : 0;
  for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { o.save(); o.translate(W / 2 + i * W * z, H / 2 + j * H * z); o.scale(i ? -z : z, j ? -z : z); o.drawImage(img, -W / 2, -H / 2, W, H); o.restore(); }
};
const TRANS = {
  fade(o, a, b, k) { o.drawImage(a, 0, 0, W, H); o.globalAlpha = ease.inOut2(k); o.drawImage(b, 0, 0, W, H); o.globalAlpha = 1; },
  whip(o, a, b, k, dir = [-1, 0]) {   // 两张首尾相接一起甩过去，中间最快；拖影 = 错开的 8 份平均
    const e = ease.inOut3(k), v = Math.sin(Math.PI * k), N = 8;
    for (let g = 0; g < N; g++) {
      const p = clamp(e + (g / (N - 1) - .5) * v * .14), x = Math.round(p * W), y = Math.round(p * H);
      o.globalAlpha = share(1, N, g); o.drawImage(a, dir[0] * x, dir[1] * y, W, H); o.drawImage(b, dir[0] * (x - W), dir[1] * (y - H), W, H);
    }
    o.globalAlpha = 1;
  },
  push(o, a, b, k, dir = [-1, 0]) { const e = ease.inOut5(k); o.drawImage(a, dir[0] * e * W, dir[1] * e * H, W, H); o.drawImage(b, dir[0] * (e - 1) * W, dir[1] * (e - 1) * H, W, H); },
  zoom(o, a, b, k) {   // 一路往里冲：前一张放大、后一张从远处迎上来，同一个速度，中段叠化
    const N = 5, r = Math.log(1.8), e = ease.inOut2(k), v = Math.sin(Math.PI * k), m = smooth(.3, .7, k);
    const draw = (img, z, m) => { if (m <= 0) return; for (let g = 0; g < N; g++) { o.globalAlpha = share(m, N, g); mirror(o, img, z * (1 + (g / (N - 1) - .5) * .08 * v)); } };
    draw(a, Math.exp(r * e), 1); draw(b, Math.exp(r * (e - 1)), m); o.globalAlpha = 1;
  },
  iris(o, a, b, k) { o.drawImage(a, 0, 0, W, H); o.save(); o.beginPath(); o.arc(W / 2, H / 2, ease.inOut3(k) * Math.hypot(W, H) / 2, 0, TAU); o.clip(); o.drawImage(b, 0, 0, W, H); o.restore(); },
  wipe(o, a, b, k) {
    const e = ease.inOut3(k), x = lerp(-H * 0.6, W + H * 0.6, e), band = 90;
    o.drawImage(a, 0, 0, W, H);
    o.save(); o.beginPath(); o.moveTo(x - H * 0.5, H); o.lineTo(x + H * 0.5, 0); o.lineTo(-10, 0); o.lineTo(-10, H); o.closePath(); o.clip(); o.drawImage(b, 0, 0, W, H); o.restore();
    o.save(); o.fillStyle = (C.look && C.look.accent) || '#ffd400'; o.beginPath(); o.moveTo(x - H * 0.5, H); o.lineTo(x + H * 0.5, 0); o.lineTo(x + H * 0.5 + band, 0); o.lineTo(x - H * 0.5 + band, H); o.closePath(); o.fill(); o.restore();
  },
};
const DIRS = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
function transition(name) {
  const own = (SCENE.transitions || {})[name]; if (own) return (o, a, b, k) => { o.save(); own(o, a, b, k, M); o.restore(); };   // scene.js 自己写的转场
  const [base, d] = name.split('-');
  const f = TRANS[base]; if (!f) throw new Error('没有这种转场：' + name + '（cut fade whip-left/right/up/down push-… zoom iris wipe，或 MV.scene 的 transitions 里自己写的）');
  return (o, a, b, k) => f(o, a, b, k, DIRS[d] || [-1, 0]);
}

// ---------------- 一帧 ----------------
let MAIN, MCTX;
function shotS(sh, t, warp) { const tw = warpT(t, warp); return { id: sh.id, scene: sh.scene, i: sh.i, t: tw, lt: Math.max(0, tw - sh.t0), dur: sh.dur, p: clamp((tw - sh.t0) / sh.dur), params: sh.params || {}, t0: sh.t0, t1: sh.t1, why: sh.why }; }
function onStage(t) {   // 这一刻台上的镜头：inn 正在演的；转场中 out 是要下去的、k 是转场进度
  const i = Math.max(0, lastIdx(SHOTS, t, 't0')), cur = SHOTS[i], nxt = SHOTS[i + 1];
  if (nxt && nxt.in !== 'cut' && t >= nxt.t0 - nxt.td / 2) return { cur, out: cur, inn: nxt, k: (t - (nxt.t0 - nxt.td / 2)) / nxt.td };
  if (cur.in !== 'cut' && i > 0 && t < cur.t0 + cur.td / 2) return { cur, out: SHOTS[i - 1], inn: cur, k: (t - (cur.t0 - cur.td / 2)) / cur.td };
  return { cur, out: null, inn: cur, k: 1 };
}
function paintShot(L, sh, t, warp) {
  const ctx = begin(L, (C.look && C.look.bg) || SCENE.bg || '#000');
  const fn = (SCENE.shots || {})[sh.scene] || (sh.scene === 'photo' ? PHOTO_SHOT : null);
  if (!fn) throw new Error(`卡点表里的镜头用了画面 "${sh.scene}"，scene.js 的 shots 里没有`);
  const s = shotS(sh, t, warp), keep = M.t; M.t = s.t; M.s = s;
  ctx.save(); fn(ctx, s, M); ctx.restore();
  M.t = keep;
  return ctx;
}
function drawIntro(o, tau) {
  const cfg = C.intro || {}, dur = INTRO_DUR, img = M.img.__intro;
  o.setTransform(1, 0, 0, 1, 0, 0); o.globalAlpha = 1; o.globalCompositeOperation = 'source-over';
  o.fillStyle = '#000'; o.fillRect(0, 0, MAIN.width, MAIN.height);
  if (!img || dur <= 0) return;
  const u = clamp(tau / dur), fi = +(cfg.fadeIn ?? 0), fo = +(cfg.fadeOut ?? 0.45);
  const aIn = fi > 0 ? ease.out2(clamp(tau / fi)) : 1;
  const aOut = fo > 0 ? ease.inOut2(clamp((dur - tau) / fo)) : 1;
  const a = aIn * aOut;
  if (a > 0.001) {
    const z = lerp(1, +(cfg.zoom ?? 1.03), ease.inOut2(u));
    const sc = Math.max(W / img.width, H / img.height) * z, w = img.width * sc, h = img.height * sc;
    o.save(); o.setTransform(SC, 0, 0, SC, 0, 0); o.globalAlpha = a;
    o.imageSmoothingEnabled = true; o.imageSmoothingQuality = 'high';
    o.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
    o.restore();
  }
  if (DEBUG) {
    o.save(); o.setTransform(SC, 0, 0, SC, 0, 0);
    o.font = '28px monospace'; o.textAlign = 'left'; o.textBaseline = 'top';
    o.fillStyle = 'rgba(0,0,0,.6)'; o.fillRect(0, 0, W, 46);
    o.fillStyle = '#ffe14d'; o.fillText(`片头 ${tau.toFixed(2)} / ${dur.toFixed(2)}s  (正片前导)`, 12, 9);
    o.restore();
  }
}
function frame(t) {
  LOG = [];
  if (t < 0 && INTRO_DUR > 0) { M.t = t; drawIntro(MCTX, clamp(t + INTRO_DUR, 0, INTRO_DUR)); return; }
  M.t = t;
  const fx = M.fx = fxAt(t);
  const cam = M.cam = { zoom: 1 + fx.drift, x: 0, y: 0, rot: 0 };
  const { cur, out, inn, k } = onStage(t);
  if (cur.cam) { const p = clamp((t - cur.t0) / cur.dur), c0 = cur.cam.from || {}, c1 = cur.cam.to || {}, e = E(cur.cam.ease || 'inOut3')(p);
    cam.zoom *= lerp(c0.zoom ?? 1, c1.zoom ?? c0.zoom ?? 1, e); cam.x += lerp(c0.x ?? 0, c1.x ?? c0.x ?? 0, e); cam.y += lerp(c0.y ?? 0, c1.y ?? c0.y ?? 0, e); cam.rot += lerp(c0.rot ?? 0, c1.rot ?? c0.rot ?? 0, e); }
  if (SCENE.camera) SCENE.camera(cam, M);
  const A = layer('A');
  let actx;
  if (!out) actx = paintShot(A, inn, t, fx.warp);
  else {
    paintShot(layer('B'), out, t, fx.warp); paintShot(layer('Cc'), inn, t, fx.warp);
    actx = begin(A, '#000'); transition(inn.in)(actx, layer('B'), layer('Cc'), clamp(k));
  }
  const zoomNow = Math.max(cam.zoom, 1 + 2 * Math.max(Math.abs(cam.x) / W, Math.abs(cam.y) / H) + Math.abs(cam.rot) * 0.9);
  drawLyrics(actx, t, 'world', zoomNow);
  if (SCENE.post) { actx.save(); SCENE.post(actx, M); actx.restore(); }
  // 合成：镜头（推拉摇移）+ 色散 + 径向模糊
  const o = MCTX; o.setTransform(1, 0, 0, 1, 0, 0); o.globalAlpha = 1; o.globalCompositeOperation = 'source-over'; o.fillStyle = '#000'; o.fillRect(0, 0, MAIN.width, MAIN.height);
  o.setTransform(SC, 0, 0, SC, 0, 0);
  o.save(); o.translate(W / 2 + cam.x, H / 2 + cam.y); o.rotate(cam.rot); o.scale(zoomNow, zoomNow); o.translate(-W / 2, -H / 2);
  if (fx.rgb > 0.6) {
    const T = layer('T'), tc = T.getContext('2d');
    o.globalCompositeOperation = 'lighter';
    [['#ff0000', -1], ['#00ff00', 0], ['#0000ff', 1]].forEach(([col, d]) => {
      tc.setTransform(1, 0, 0, 1, 0, 0); tc.globalCompositeOperation = 'source-over'; tc.drawImage(A, 0, 0); tc.globalCompositeOperation = 'multiply'; tc.fillStyle = col; tc.fillRect(0, 0, T.width, T.height);
      o.drawImage(T, d * fx.rgb, d * fx.rgb * 0.3, W, H);
    });
    o.globalCompositeOperation = 'source-over';
  } else o.drawImage(A, 0, 0, W, H);
  if (fx.zoomblur > 0.005) for (let g = 1; g <= 5; g++) { const z = 1 + fx.zoomblur * g / 5; o.globalAlpha = 0.18; o.drawImage(A, W / 2 - W * z / 2, H / 2 - H * z / 2, W * z, H * z); }
  o.globalAlpha = 1; o.restore();
  drawLyrics(o, t, 'screen', 1);
  for (const r of fx.ring) { const e = r.e, k2 = r.dt / (e.decay * 3); o.save(); o.strokeStyle = e.color; o.globalAlpha = (1 - k2) * 0.9; o.lineWidth = 40 * (1 - k2) + 2; o.beginPath(); o.arc(e.x ?? W / 2, e.y ?? H / 2, ease.out3(k2) * W * 0.75, 0, TAU); o.stroke(); o.restore(); }
  if (fx.speed > 0.02) { o.save(); o.fillStyle = fx.speedColor; o.globalAlpha = Math.min(1, fx.speed * 1.2); const st = Math.floor(t * 30);
    for (let s = 0; s < 64; s++) { const a = (s / 64) * TAU + hash(s, st) * 0.08, r0 = 330 + hash(s + 5, st) * 260, w = 0.012 + hash(s + 9, st) * 0.016;
      o.beginPath(); o.moveTo(W / 2 + Math.cos(a) * r0, H / 2 + Math.sin(a) * r0); o.lineTo(W / 2 + Math.cos(a - w) * 1500, H / 2 + Math.sin(a - w) * 1500); o.lineTo(W / 2 + Math.cos(a + w) * 1500, H / 2 + Math.sin(a + w) * 1500); o.closePath(); o.fill(); }
    o.restore(); }
  if (SCENE.overlay) { o.save(); SCENE.overlay(o, M); o.restore(); }
  const look = C.look || {};
  if (look.vignette) { const g = cached('vig' + look.vignette, W, H, (c) => { const gr = c.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 1.0); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${look.vignette})`); c.fillStyle = gr; c.fillRect(0, 0, W, H); }); o.drawImage(g, 0, 0, W, H); }
  if (look.grain) { const g = cached('grain', 512, 512, (c) => { const d = c.createImageData(512, 512), r = rng(7); for (let i = 0; i < d.data.length; i += 4) { const v = r() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } c.putImageData(d, 0, 0); });
    o.save(); o.globalAlpha = look.grain; o.globalCompositeOperation = 'overlay'; const fr = Math.floor(t * 30), ox = hash(fr) * 512, oy = hash(fr, 3) * 512; o.translate(-ox, -oy); o.fillStyle = o.createPattern(g, 'repeat'); o.fillRect(0, 0, W + 512, H + 512); o.restore(); }
  if (DEBUG) debugOverlay(o, t, cur);
}
function debugOverlay(o, t, cur) {
  const b = M.bar(t), sec = M.section(t), L = M.line(t);
  o.save(); o.font = '28px monospace'; o.textAlign = 'left'; o.textBaseline = 'top'; o.fillStyle = 'rgba(0,0,0,.6)'; o.fillRect(0, 0, W, 46);
  o.fillStyle = '#ffe14d'; o.fillText(`${t.toFixed(2)}s  bar${b.n}.${b.beat}  ${sec.letter}${sec.i + 1}${sec.kind}  镜头 ${cur.id}:${cur.scene}  ${L ? 'line' + L.n : ''}  ${MOMENTS.filter(m => Math.abs(t - m.t) < 0.25).map(m => '★' + m.name).join(' ')}`, 12, 9);
  for (let k = 0; k < 4; k++) { o.fillStyle = k + 1 === b.beat ? '#ff4d4d' : '#555'; o.fillRect(W - 220 + k * 50, 8, 40, 30); }
  o.restore();
}

// ---------------- 加载 ----------------
async function loadAll() {
  const j = (u) => fetch(u, { cache: 'no-store' }).then(r => { if (!r.ok) throw new Error('读不到 ' + u); return r.json(); });
  S = await j('song.json'); C = await j('cues.json');
  M.song = S; M.cues = C; M.dur = S.dur;
  INTRO_DUR = (C.intro && C.intro.image && +C.intro.dur > 0) ? +C.intro.dur : 0;
  DB0 = Math.max(0, S.downbeats.findIndex(d => Math.abs(d - S.first_downbeat) < 1e-3));
  EV.beat = S.beats; EV.bar = S.downbeats; EV.kick = S.kicks.map(x => x.t); EV.snare = S.snares.map(x => x.t); EV.hat = S.hats.map(x => x.t);
  STR.kick = S.kicks.map(x => x.s); STR.snare = S.snares.map(x => x.s); STR.hat = S.hats.map(x => x.s);
  EV.line = S.lines.map(l => l.t0); EV.char = S.lines.flatMap(l => l.chars.map(c => c.t)).sort((a, b) => a - b);
  if (!SCENE) throw new Error('scene.js 没有调用 MV.scene({...})');
  // 字体：fonts/fonts.json 里的全部 + scene.fonts
  let fl = {}; try { fl = await j('fonts/fonts.json'); } catch (e) { }
  Object.assign(fl, SCENE.fonts || {});
  try { GLY = await j('glyphs.json'); } catch (e) { }   // 线条字的轮廓（bake_glyphs.py），没有就不用线条字
  await Promise.all(Object.entries(fl).map(async ([name, url]) => { const f = new FontFace(name, `url("${url}")`); await f.load(); document.fonts.add(f); M.fonts[name] = true; }));
  const imgs = { ...(C.images || {}), ...(SCENE.images || {}) };
  if (INTRO_DUR > 0) imgs.__intro = C.intro.image;
  await Promise.all(Object.entries(imgs).map(([k, u]) => new Promise((ok, bad) => { const im = new Image(); im.onload = () => { M.img[k] = im; ok(); }; im.onerror = () => bad(new Error('图片读不到：' + u)); im.src = u; })));
  buildCues();
  MAIN = document.getElementById('c'); MAIN.width = W * SC; MAIN.height = H * SC; MCTX = lens(MAIN.getContext('2d'));
  if (Q.has('plates')) PL = Object.fromEntries(Object.entries(await j('out/blender/plates.json')).map(([k, v]) => [k, new Set(v)]));
  if (SCENE.setup && !Q.has('info')) await SCENE.setup(M);   // &info：blender.py 只要时间表，scene.glb 可能还没导出
  window.DUR = S.dur; window.FPS_HINT = 60;
  window.render = (t) => { frame(t); window.__mvlog = LOG; return LOG; };
  window.MV_INFO = () => ({ dur: S.dur, intro: INTRO_DUR, shots: SHOTS.map(s => ({ id: s.id, scene: s.scene, t0: s.t0, t1: s.t1, in: s.in, td: s.td, blender: s.blender || null, params: s.params || {} })), moments: MOMENTS.map(m => ({ name: m.name, t: m.t, big: !!m.big, fx: m.fx.map(f => f.fx) })) });
  window.READY = true;
  if (!RENDER) player();
}
function player() {
  const introD = INTRO_DUR, totD = introD + S.dur;
  document.body.style.cssText = 'margin:0;background:#111;color:#ddd;font:14px sans-serif;overflow:hidden';
  MAIN.style.cssText = 'display:block;position:absolute;left:50%;top:calc(50% - 22px);transform:translate(-50%,-50%);width:min(100vw,calc((100vh - 44px)*16/9));height:auto;aspect-ratio:16/9;background:#000';
  const au = new Audio('audio.wav'); au.preload = 'auto';
  const bar = document.createElement('div'); bar.style.cssText = 'position:fixed;left:0;right:0;bottom:0;height:44px;background:#1b1b1f;display:flex;align-items:center;gap:12px;padding:0 12px;user-select:none';
  bar.innerHTML = '<button id=pp style="width:70px">播放</button><div id=tl style="flex:1;height:18px;background:#333;position:relative;cursor:pointer"><div id=ph style="position:absolute;top:0;bottom:0;width:2px;background:#ffd34d"></div></div><span id=tm style="width:300px;font-family:monospace"></span><span style="color:#888">空格 播放 · ←→ 小节 · D 节拍 · N 提意见</span>';
  document.body.appendChild(bar);
  const tl = bar.querySelector('#tl');
  if (introD > 0) { const d = document.createElement('div'); d.style.cssText = `position:absolute;top:0;bottom:0;left:0;width:${introD / totD * 100}%;background:rgba(110,78,225,.65);border-left:1px solid #000`; d.title = `片头卡片 ${introD}s`; tl.appendChild(d); }
  for (const s of S.sections) { const d = document.createElement('div'); d.style.cssText = `position:absolute;top:0;bottom:0;left:${(introD + s.t0) / totD * 100}%;width:${(s.t1 - s.t0) / totD * 100}%;background:hsla(${s.letter.charCodeAt(0) * 67 % 360},50%,45%,.45);border-left:1px solid #000`; d.title = s.kind; tl.appendChild(d); }
  for (const m of MOMENTS.filter(m => m.big)) { const d = document.createElement('div'); d.style.cssText = `position:absolute;top:-4px;width:4px;height:26px;left:${(introD + m.t) / totD * 100}%;background:#ff4d4d`; d.title = m.name; tl.appendChild(d); }
  const ph = bar.querySelector('#ph'); tl.appendChild(ph);
  const mark = (f) => { const d = document.createElement('div'); d.style.cssText = `position:absolute;bottom:-5px;width:9px;height:9px;margin-left:-4px;border-radius:50%;left:${(introD + f.t) / totD * 100}%;background:#4dc3ff`; d.title = '意见：' + f.text; tl.appendChild(d); };
  fetch('feedback.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : []).then(a => a.filter(f => !f.done && typeof f.t === 'number').forEach(mark)).catch(() => { });
  let pt = 0, playing = false, unlocked = false, lastNow = performance.now();
  au.addEventListener('ended', () => { playing = false; });
  const seek = (x) => {
    pt = clamp(x, 0, totD - 0.01); lastNow = performance.now();
    if (pt < introD) { if (!au.paused) au.pause(); au.currentTime = 0; }
    else { au.currentTime = clamp(pt - introD, 0, S.dur - 0.01); if (playing && au.paused) au.play().catch(() => {}); }
  };
  // 预览链接用播放器时间（含片头），渲染时不经过 player。
  const startAt = Number(Q.get("start"));
  if (Number.isFinite(startAt) && startAt > 0) seek(startAt);
  const note = async () => {
    playing = false; au.pause();
    const t = pt - introD;
    if (t < 0) {
      const text = prompt(`片头 ${pt.toFixed(2)}s（0–${introD.toFixed(1)}s）\n这里要怎么改？`);
      if (!text || !text.trim()) return;
      const f = { t: +t.toFixed(2), bar: 0, line: null, lyric: null, shot: 'intro', scene: 'intro', text: text.trim() };
      const r = await fetch('feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) }).catch(() => null);
      if (r && r.ok) mark(f); else alert('意见没存上：要用 scripts/preview.py 打开预览（python -m http.server 存不了）。\n你写的是：' + text);
      return;
    }
    const b = M.bar(t), L = M.line(t), sh = M.shot(t);
    const text = prompt(`${t.toFixed(2)}s · bar${b.n}${L ? ' · line' + L.n + '「' + L.text + '」' : ''} · 镜头 ${sh.id}\n这里要怎么改？`);
    if (!text || !text.trim()) return;
    const f = { t: +t.toFixed(2), bar: b.n, line: L ? L.n : null, lyric: L ? L.text : null, shot: sh.id, scene: sh.scene, text: text.trim() };
    const r = await fetch('feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) }).catch(() => null);
    if (r && r.ok) mark(f); else alert('意见没存上：要用 scripts/preview.py 打开预览（python -m http.server 存不了）。\n你写的是：' + text);
  };
  tl.onclick = (e) => { const r = tl.getBoundingClientRect(); seek((e.clientX - r.left) / r.width * totD); };
  const toggle = () => {
    if (playing) { playing = false; au.pause(); return; }
    playing = true; lastNow = performance.now();
    if (pt >= totD - 0.05) pt = 0;
    if (pt < introD) {
      if (!unlocked && pt < introD - 0.15) {
        au.muted = true; au.currentTime = 0;
        au.play().then(() => { unlocked = true; if (pt < introD) { au.pause(); au.currentTime = 0; } au.muted = false; }).catch(() => { au.muted = false; });
      }
    } else {
      unlocked = true; au.muted = false; au.currentTime = clamp(pt - introD, 0, S.dur - 0.01); au.play().catch(() => {});
    }
  };
  bar.querySelector('#pp').onclick = toggle;
  addEventListener('keydown', (e) => { if (e.code === 'Space') { e.preventDefault(); toggle(); } if (e.code === 'ArrowRight') seek(pt + S.bar); if (e.code === 'ArrowLeft') seek(pt - S.bar); if (e.key === 'd' || e.key === 'D') DEBUG = !DEBUG; if (e.key === 'n' || e.key === 'N') { e.preventDefault(); note(); } });
  const loop = async () => {
    const now = performance.now();
    if (playing) {
      if (pt < introD) {
        pt += Math.min(0.1, Math.max(0, (now - lastNow) / 1000));
        if (pt >= introD) { au.muted = false; au.currentTime = clamp(pt - introD, 0, S.dur - 0.01); au.play().catch(() => {}); }
      } else if (!au.paused) pt = introD + au.currentTime;
    }
    lastNow = now;
    const t = pt - introD;
    if (t >= 0 && SCENE.prep) await window.prep(t);
    frame(t); ph.style.left = (pt / totD * 100) + '%'; bar.querySelector('#pp').textContent = playing ? '暂停' : '播放';
    if (t < 0) bar.querySelector('#tm').textContent = `${pt.toFixed(2)} / ${totD.toFixed(1)}s  片头`;
    else { const b = M.bar(t); bar.querySelector('#tm').textContent = `${pt.toFixed(2)} / ${totD.toFixed(1)}s  bar${b.n}.${b.beat}`; }
    requestAnimationFrame(loop);
  };
  loop();
}
addEventListener('load', () => loadAll().catch(e => { console.error(e); window.MV_ERROR = String(e && e.stack || e); document.body.insertAdjacentHTML('beforeend', `<pre style="color:#f66;font:16px monospace;white-space:pre-wrap;padding:20px">${String(e && e.stack || e)}</pre>`); }));
})();
