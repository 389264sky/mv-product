"""用已渲好的草稿离线看起伏：tools/arc_fit.py .   —— 打印 arc 和画面运动量的相关度，以及对不上最严重的几段（按小节）"""
import sys, json
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / '.codex/skills/mv-director/scripts'))
import check
from cue_lint import Song
root = Path(sys.argv[1]).resolve(); C = json.loads((root / 'cues.json').read_text(encoding='utf-8')); S = json.loads((root / 'song.json').read_text(encoding='utf-8'))
cache = root / 'out' / '_motion.npy'
if cache.exists() and cache.stat().st_mtime > (root / 'out/mv_草稿.mp4').stat().st_mtime: d, fps = np.load(cache), int(open(str(cache) + '.fps').read())
else:
    fps = int(round(min(60, check.src_fps(root / 'out/mv_草稿.mp4')))); F = check.frames(root / 'out/mv_草稿.mp4', fps).astype(np.float32)
    d = np.r_[0, np.abs(np.diff(F, axis=0)).mean((1, 2))]; np.save(cache, d); open(str(cache) + '.fps', 'w').write(str(fps))
t = np.arange(len(d)) / fps; k = int(S['bar'] * fps); sm = np.convolve(d, np.ones(k) / k, 'same')
sg = Song(S)
def corr(arc):
    a = sorted((sg.ref(r), v) for r, v in arc); av = np.interp(t, [x for x, _ in a], [v for _, v in a]); return float(np.corrcoef(sm, av)[0, 1]), av
c0, av = corr(C['arc']); print('当前相关', round(c0, 3))
z = (sm - sm.mean()) / sm.std(); za = (av - av.mean()) / av.std(); D = S['downbeats']
rows = []
for i in range(len(D) - 1):
    w = (t >= D[i]) & (t < D[i + 1]); rows.append((i + 1, float(z[w].mean()), float(za[w].mean())))
print('计划高、画面静（arc 可降）：', ', '.join(f'bar{b}({m:+.1f}/{a:+.1f})' for b, m, a in sorted(rows, key=lambda r: r[1] - r[2])[:8]))
print('计划低、画面动（arc 可升）：', ', '.join(f'bar{b}({m:+.1f}/{a:+.1f})' for b, m, a in sorted(rows, key=lambda r: r[2] - r[1])[:8]))
