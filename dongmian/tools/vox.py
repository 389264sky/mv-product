# 看人声响度和逐字时间：python -I tools/vox.py <起秒> <止秒> [步长]
import sys, json, subprocess, numpy as np
from pathlib import Path
root = Path(__file__).resolve().parents[1]
a, b = float(sys.argv[1]), float(sys.argv[2]); step = float(sys.argv[3]) if len(sys.argv) > 3 else .05
wav = next((root / 'stems').rglob('vocals.wav'))
sr = 16000
y = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'quiet', '-ss', str(a), '-t', str(b - a), '-i', str(wav), '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
S = json.loads((root / 'song.json').read_text())
marks = {}
for L in S['lines']:
    for c in L['chars']:
        if a <= c['t'] < b: marks.setdefault(round((c['t'] - a) / step), []).append(f"L{L['n']}{c['c']}")
n = int(step * sr)
for i in range(len(y) // n):
    seg = y[i * n:(i + 1) * n]; db = 10 * np.log10((seg ** 2).mean() + 1e-10)
    zc = (np.abs(np.diff(np.sign(seg))) > 0).mean()
    bar = '█' * max(0, int((db + 60) / 2))
    print(f"{a + i * step:7.2f} {db:6.1f} zc{zc:.2f} {bar:<30} {' '.join(marks.get(i, []))}")
