# 一句里的音节起点候选（响度谷后变响、或清辅音过零率高段的起点）：python -I tools/onsets.py <句号...>
import sys, json, subprocess, numpy as np
from pathlib import Path
root = Path(__file__).resolve().parents[1]
S = json.loads((root / 'song.json').read_text()); wav = next((root / 'stems').rglob('vocals.wav')); sr = 16000
for n in map(int, sys.argv[1:]):
    L = S['lines'][n - 1]; a = L['chars'][0]['t'] - .4; b = max(L['sung_end'], L['chars'][-1]['t']) + 1.0
    y = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'quiet', '-ss', str(a), '-t', str(b - a), '-i', str(wav), '-ac', '1', '-ar', str(sr), '-f', 'f32le', '-'], capture_output=True).stdout, np.float32)
    h = int(.02 * sr); fr = len(y) // h
    db = np.array([10 * np.log10((y[i * h:(i + 1) * h] ** 2).mean() + 1e-10) for i in range(fr)])
    zc = np.array([(np.abs(np.diff(np.sign(y[i * h:(i + 1) * h]))) > 0).mean() for i in range(fr)])
    on = []
    for i in range(2, fr - 3):
        if db[i] <= db[i - 1] and db[i] <= db[i + 1] and db[i + 1:i + 4].max() - db[i] > 5 and db[i + 1:i + 4].max() > -32: on.append((a + i * h / sr, round(float(db[i + 1:i + 4].max() - db[i]), 1)))
        elif zc[i] > .3 and zc[i - 1] <= .3 and db[i] > -45: on.append((a + i * h / sr, 'zc'))
    print(f"line{n} {L['text']}  对齐：" + ' '.join(f"{c['c']}{c['t']:.2f}" for c in L['chars']))
    print('   起点候选：' + ' '.join(f"{t:.2f}({d})" for t, d in on))
    # 有声段
    v = db > -35; segs = []; s0 = None
    for i, x in enumerate(v):
        if x and s0 is None: s0 = i
        if not x and s0 is not None: segs.append((a + s0 * .02, a + i * .02)); s0 = None
    if s0 is not None: segs.append((a + s0 * .02, b))
    print('   有声段：' + ' '.join(f"{p:.2f}-{q:.2f}" for p, q in segs if q - p > .06))
