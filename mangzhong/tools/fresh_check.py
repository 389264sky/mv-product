"""每个镜头取中间一刻，开新页面单独渲（等于多进程渲染时每段的第一帧），和顺序渲的草稿同一刻比：差得多 = 画面依赖之前画过什么。
  tools/fresh_check.py .        （先跑过 mvcheck，用 out/mv_草稿.mp4）"""
import sys, io, json, subprocess
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / '.codex/skills/mv-director/scripts'))
import render
from playwright.sync_api import sync_playwright
from PIL import Image
import numpy as np
root = Path(sys.argv[1]).resolve(); vid = root / 'out/mv_草稿.mp4'
small = lambda im: np.asarray(im.convert('L').resize((96, 54), Image.BILINEAR), dtype=float)
C = json.loads((root / 'cues.json').read_text(encoding='utf-8')); S = json.loads((root / 'song.json').read_text(encoding='utf-8'))
def ref(x):
    if isinstance(x, (int, float)): return float(x)
    if x.startswith('line'): return S['lines'][int(x[4:]) - 1]['t0']
    if x.startswith('bar'): return S['downbeats'][int(x[3:]) - 1]
    return float(x)
shots = [{'n': s['scene'], 't': ref(s['at'])} for s in C['shots']]
if not shots: sys.exit('读不到镜头表')
shots = sorted(shots, key=lambda s: s['t']); ends = [s['t'] for s in shots[1:]] + [215.9]
bad = 0
for s, e in zip(shots, ends):
    t = round((s['t'] + e) / 2, 2)
    with sync_playwright() as p:
        b, pg, errs = render.open_page(p, root, '&scale=1'); d = render.still(pg, t)[0]; b.close()
    a = small(Image.open(io.BytesIO(d)))
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{t:.3f}', '-i', str(vid), '-frames:v', '1', '-vf', 'scale=96:54,format=gray', '-f', 'rawvideo', '-'], capture_output=True).stdout
    v = np.frombuffer(raw, np.uint8).reshape(54, 96).astype(float)
    mae = float(np.abs(a - v).mean()); flag = mae > 12
    bad += flag; print(f"{'✗' if flag else ' '} {t:7.2f} {s['n']:<14} 差 {mae:5.1f}  单独渲亮度 {a.mean():5.1f} / 草稿 {v.mean():5.1f}")
print('有问题的镜头：', bad)
