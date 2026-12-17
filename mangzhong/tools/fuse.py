"""把 realign.py（Qwen，逐句窗）和 Whisper（同窗、带歌词提示，整体早约 0.17 秒）的逐字时间合起来，起音点校准。
规则：Qwen 不塌就用 Qwen；塌了（相邻字 < 0.06 秒）或卡在窗起点，就用 Whisper+0.17（字数对得上、或按字对得上的那几个字）；
都没有就在前后好字之间按人声起音点分。和声句（MAN）在给的区间里按起音点分。MANUAL 里是看频谱图手定的字。
先跑 realign.py（它会把 song.json 改回纯 Qwen），再跑本脚本、redraw.py。

  python -I tools/fuse.py <项目> [--plot]
"""
import json, sys, difflib, subprocess, unicodedata, numpy as np
from pathlib import Path

D = Path(sys.argv[1]); PLOT = '--plot' in sys.argv
WOFF = 0.17
kept = lambda ch: ch == "'" or unicodedata.category(ch)[0] in ('L', 'N')
# 和声句：(起, 止) 里按起音点均分
MAN = {13: (52.62, 53.95), 15: (55.05, 56.85), 18: (62.35, 63.2), 20: (65.15, 66.4), 39: (122.3, 123.6), 41: (124.85, 126.5), 44: (132.05, 132.85), 46: (134.65, 135.5)}
# 看频谱手定（副歌每两句同一节奏、相隔两小节；最后一遍副歌 = 第一遍 + 72 秒，自动同步）
HAND = {22: [70.80, 70.94, 71.08, 71.38, 71.66, 71.86], 26: [78.88, 79.35, 79.65, 79.80, 80.08, 80.26, 80.41, 80.58, 80.92],
        28: [83.73, 84.27, 84.55, 84.69, 84.89, 85.08, 85.19, 85.43, 85.78], 30: [89.50, 90.02, 90.40, 90.85], 31: [97.42, 98.25, 99.60, 100.60]}
HAND.update({n + 26: [x + 72.0 for x in v] for n, v in list(HAND.items()) if n + 26 <= 57})
HAND.update({17: [61.80, 62.08, 62.18], 43: [131.40, 131.68, 131.78], 37: [117.85, 119.32, 119.80]})   # 若：起音峰；的：Whisper（悲后 0.3 秒）
MANUAL = {(n, i): x for n, v in HAND.items() for i, x in enumerate(v)}   # (句, 第几个字): 秒
SE = {36: 117.8, 5: 12.6, 16: 61.35, 30: 92.7, 31: 103.0, 42: 130.8, 56: 163.6, 57: 173.3}       # 句: 唱完（拖长音看频谱定）
PAIRS = [(a, a + 26, 69.6) for a in range(12, 22)] + [(a, a + 26, 72.0) for a in (22, 24, 26, 28, 30)] + [(31, 57, 72.0)]   # 前副歌第二遍晚 29 小节，最后一遍副歌晚 30 小节
S = json.loads((D / 'song.json').read_text(encoding='utf-8')); L = S['lines']
S['fixes'] = [x for x in S.get('fixes', []) if not str(x.get('why', '')).startswith('tools/fuse.py')]   # 重跑不重复记
QL = {int(k): v for k, v in json.loads((D / 'align/qwen_lines.json').read_text(encoding='utf-8')).items()}
W = {int(k): v for k, v in json.loads((D / 'align/whisper_lines.json').read_text(encoding='utf-8')).items()}
src = (D / 'tools/realign.py').read_text(encoding='utf-8'); i0 = src.index('WIN = {') + 6
WIN = eval(src[i0: src.index('}\n', i0) + 1])

import librosa
vox = next((D / 'stems').rglob('vocals.wav'))
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(vox), '-f', 'f32le', '-ar', '16000', '-ac', '1', '-'], capture_output=True, check=True).stdout
y = np.frombuffer(raw, '<f4').copy(); HOP = 160
env = librosa.onset.onset_strength(y=y, sr=16000, hop_length=HOP, n_mels=64, fmax=7000, lag=2, max_size=3)
env = env / (np.percentile(env, 99) + 1e-9)
pk = librosa.util.peak_pick(env, pre_max=6, post_max=6, pre_avg=20, post_avg=20, delta=0.06, wait=8)
PK = pk * HOP / 16000; PS = env[pk]


def snap(t, r=0.09):
    j = np.where(np.abs(PK - t) <= r)[0]
    return float(PK[j[np.argmax(PS[j])]]) if len(j) else t


def spread(a, b, n):   # a..b 里挑 n 个起音点（最强的、按时间排），不够就均分补
    j = np.where((PK >= a - 0.02) & (PK <= b))[0]
    if len(j) >= n:
        best = sorted(j[np.argsort(-PS[j])[:n]])
        return [float(PK[k]) for k in best]
    return list(np.linspace(a, b, n, endpoint=False))


rep = []; T = {}; CAND = {}
WF = []   # 整首 Whisper（align/whisper_check.txt）的逐字
for ln in (D / 'align/whisper_check.txt').read_text(encoding='utf-8').splitlines():
    if ln.startswith('    '):
        for tok in ln.split():
            c, _, x = tok.rpartition('@'); cs = [ch for ch in c if kept(ch)]
            for q_, ch in enumerate(cs): WF.append((ch, float(x)))
for l in L:
    n = l['n']; w = WIN.get(n)
    if not w or len(w) == 3: continue
    want = [c for c in l['text'] if kept(c)]; N = len(want)
    q = [x[1] for x in QL[n]]; qe = QL[n][-1][2]
    if n in MAN:
        t = spread(*MAN[n], N); why = '和声：起音点分'
    else:
        wt = [None] * N; wv = W.get(n, [])
        if len(wv) == N: wt = [x[1] + WOFF for x in wv]
        elif wv:
            sm = difflib.SequenceMatcher(None, ''.join(want), ''.join(x[0] for x in wv), autojunk=False)
            for a_, b_, k in sm.get_matching_blocks():
                for z in range(k): wt[a_ + z] = wv[b_ + z][1] + WOFF
        wf = [None] * N; seg = [x for x in WF if w[0] - 0.3 <= x[1] <= w[1] + 0.1]
        if seg:
            sm = difflib.SequenceMatcher(None, ''.join(want), ''.join(x[0] for x in seg), autojunk=False)
            for a_, b_, k in sm.get_matching_blocks():
                for z in range(k): wf[a_ + z] = seg[b_ + z][1] + WOFF
        bad = [False] * N
        for i in range(N):
            if (i and q[i] - q[i - 1] < 0.06) or (i + 1 < N and q[i + 1] - q[i] < 0.06): bad[i] = True
        if q[0] - w[0] < 0.03: bad[0] = True
        for i in range(1, N):   # 字距异常：Qwen 空了 0.8 秒以上，Whisper 只空 0.5 秒以内
            if wt[i] is not None and wt[i - 1] is not None and q[i] - q[i - 1] > 0.8 and wt[i] - wt[i - 1] < 0.5: bad[i] = True
        CAND[n] = [[x for x in ((None if bad[i] else q[i],) + ((wt[i], wf[i]) if i or bad[0] else ())) if x is not None] for i in range(N)]   # 句首字 Whisper 会把句前气声算进去，只信 Qwen
        t = list(q); why = []
        for i in range(N):
            if bad[i] and wt[i] is not None and abs(wt[i] - q[i]) > 0.12: t[i] = snap(wt[i]); why.append(f'{want[i]}←W')
        for i in range(N):   # 还塌着的：前后好字之间按起音点分
            if bad[i] and (wt[i] is None):
                j = i
                while j < N and bad[j] and wt[j] is None: j += 1
                a_ = t[i - 1] + 0.1 if i else w[0]; b_ = t[j] if j < N else max(l['sung_end'], a_ + 0.3 * (j - i))
                for k, x in enumerate(spread(a_, b_, j - i)): t[i + k] = x
                why.append(''.join(want[i:j]) + '←起音')
                break
        why = ' '.join(why)
    T[n] = (t, qe, why, q)
for a, b, off in PAIRS:   # 重复句：两遍的所有估计（平移到同一遍）取中位数，两遍都用它
    ta, tb = T[a][0], T[b][0]
    for i in range(len(ta)):
        cs = (CAND.get(a, [[]] * len(ta))[i] + [x - off for x in CAND.get(b, [[]] * len(ta))[i]]) or [ta[i], tb[i] - off]
        if a in MAN: cs = [ta[i], tb[i] - off]
        m_ = float(np.median(cs)); ta[i] = m_; tb[i] = m_ + off
    T[a] = (ta,) + T[a][1:3] + (T[a][3],); T[b] = (tb,) + T[b][1:]
for l in L:
    n = l['n']
    if n not in T: continue
    t, qe, why, q = T[n]; N = len(t); want = [c for c in l['text'] if kept(c)]
    for (nn, i), x in MANUAL.items():
        if nn == n: t[i] = x
    for i in range(1, N): t[i] = max(t[i], t[i - 1] + 0.06)
    se = round(max(qe, t[-1] + 0.25), 3)
    if [round(x, 2) for x in t] != [round(c['t'], 2) for c in l['chars']] or True:
        if [round(x, 2) for x in t] != [round(x, 2) for x in q]: rep.append(f'line{n:>2} {why}\n   Q ' + ' '.join(f'{c}{x:.2f}' for c, x in zip(want, q)) + '\n   → ' + ' '.join(f'{c}{x:.2f}' for c, x in zip(want, t)))
        for c, x in zip(l['chars'], t): c['t'] = round(x, 3)
        l['t0'] = l['chars'][0]['t']; l['sung_end'] = SE.get(n, se)
        if why: S.setdefault('fixes', []).append({'line': n, 'why': 'tools/fuse.py：' + why})
for l in L:   # Wu 拖腔：从上一句最后一个字后 0.25 秒（不早于看频谱定的起点）到下一句开唱前 0.04 秒
    w = WIN.get(l['n'])
    if not w or len(w) != 3: continue
    p, nx = L[l['n'] - 2], L[l['n']]
    a = max(w[0], p['chars'][-1]['t'] + 0.25); b = nx['t0'] - 0.04
    p['sung_end'] = min(p['sung_end'], a)
    l['chars'] = [{'c': 'W', 't': round(a, 3)}, {'c': 'u', 't': round(a + (b - a) * .45, 3)}]; l['t0'] = l['chars'][0]['t']; l['sung_end'] = round(b, 3)
for i, l in enumerate(L):
    nx = L[i + 1]['t0'] if i + 1 < len(L) else S['dur']
    l['t1'] = round(min(nx, max(l['sung_end'] + .35, l['t0'] + .6)), 3)
print('\n'.join(rep))
(D / 'song.json').write_text(json.dumps(S, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
if PLOT:   # 每句一格：频谱 + 起音曲线 + 最后的逐字时间
    import matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
    from scipy.signal import stft
    from matplotlib import font_manager
    fp = font_manager.FontProperties(fname=str(Path(__file__).resolve().parents[3] / '.codex/skills/mv-director/fonts/NotoSansSC[wght].ttf'))
    ns = [int(a) for a in sys.argv[2:] if a.isdigit()] or [l['n'] for l in L]
    cols = 3; rows = (len(ns) + cols - 1) // cols
    fig, axs = plt.subplots(rows, cols, figsize=(cols * 9, rows * 2.3)); axs = np.array(axs).reshape(-1)
    for ax, n in zip(axs, ns):
        l = L[n - 1]; a = l['chars'][0]['t'] - 0.6; b = max(l['sung_end'], l['chars'][-1]['t']) + 0.5
        x = y[int(a * 16000):int(b * 16000)]; f, tt, Z = stft(x, 16000, nperseg=1024, noverlap=1024 - 160)
        Sg = 20 * np.log10(np.abs(Z) + 1e-6); k = (f > 80) & (f < 3000)
        ax.pcolormesh(tt + a, f[k], Sg[k], shading='auto', cmap='magma', vmin=Sg.max() - 65, vmax=Sg.max()); ax.set_yscale('log'); ax.set_ylim(90, 3000)
        e0, e1 = int(a * 100), int(b * 100); ax2 = ax.twinx(); ax2.plot(np.arange(e0, e1) / 100, env[e0:e1], color='w', lw=.8, alpha=.7); ax2.set_ylim(0, 3); ax2.set_yticks([])
        for c in l['chars']:
            ax.axvline(c['t'], color='cyan', lw=1); ax.text(c['t'] + .01, 2300, c['c'], color='cyan', fontsize=11, fontproperties=fp)
        ax.axvline(l['sung_end'], color='lime', lw=1, ls='--'); ax.set_title(f'line{n} {l["text"]}', fontproperties=fp, fontsize=9); ax.tick_params(labelsize=7)
        ax.set_xlim(a, b)
    for ax in axs[len(ns):]: ax.axis('off')
    plt.subplots_adjust(left=.02, right=.99, top=.97, bottom=.03, hspace=.45, wspace=.08); plt.savefig(D / 'align/check.png', dpi=60)
