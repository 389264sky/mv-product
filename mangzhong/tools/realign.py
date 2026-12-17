"""逐句重对齐：每句给一个时间窗（看人声频谱图定的），只在窗里跑 Qwen3-ForcedAligner；Wu、wo 这类拖腔按窗手标。
改 song.json 的 chars / t0 / t1 / sung_end / at，记进 fixes。重跑 listen.py 会覆盖，之后再跑一次本脚本和 redraw.py。

  python -I tools/realign.py <项目>            # 跑表里所有句
  python -I tools/realign.py <项目> 13 15      # 只跑这几句
"""
import json, subprocess, sys, unicodedata
from pathlib import Path

D = Path(sys.argv[1]); ONLY = {int(x) for x in sys.argv[2:]}
# 句号: (窗起, 窗止)。拖腔句: (起, 止, 'hold')，W 在起点、u 在 45% 处，唱完 = 止
WIN = {
    1: (0.8, 2.42), 2: (2.40, 4.62, 'hold'), 3: (4.5, 6.6), 4: (7.15, 9.25, 'hold'), 5: (9.1, 12.8),
    6: (33.3, 35.65), 7: (35.6, 37.85), 8: (37.75, 41.2), 9: (41.6, 45.15), 10: (45.0, 48.4), 11: (48.8, 50.7),
    12: (50.7, 53.0), 13: (52.5, 54.2), 14: (53.8, 55.4), 15: (55.0, 56.95), 16: (56.7, 61.4), 17: (61.3, 62.65),
    18: (62.3, 63.5), 19: (63.2, 65.6), 20: (65.0, 66.5), 21: (66.0, 69.4), 22: (69.3, 72.05),
    23: (72.0, 73.55, 'hold'), 24: (73.5, 76.45), 25: (76.45, 78.2, 'hold'), 26: (78.0, 81.3), 27: (81.35, 83.15, 'hold'),
    28: (83.0, 86.4), 29: (86.35, 89.6, 'hold'), 30: (89.4, 92.8), 31: (96.3, 103.1), 32: (103.0, 105.2),
    33: (104.9, 107.55), 34: (107.4, 110.8), 35: (111.4, 114.75), 36: (114.5, 117.8), 37: (117.4, 120.4),
    38: (120.4, 122.75), 39: (122.4, 123.5), 40: (123.2, 125.0), 41: (124.6, 126.7), 42: (126.4, 130.9),
    43: (130.7, 132.4), 44: (132.0, 133.0), 45: (132.7, 135.2), 46: (134.6, 135.9), 47: (135.5, 139.7),
    48: (142.6, 144.3), 49: (144.25, 145.75, 'hold'), 50: (145.6, 148.4), 51: (148.45, 150.55, 'hold'),
    52: (150.4, 153.2), 53: (153.2, 155.45, 'hold'), 54: (155.3, 158.15), 55: (158.25, 161.25, 'hold'),
    56: (161.0, 163.6),   # 57 不在表里：和声太乱 Qwen 对不准，song.json 里按人声能量手标（见 fixes）
}
kept = lambda ch: ch == "'" or unicodedata.category(ch)[0] in ('L', 'N')

S = json.loads((D / 'song.json').read_text(encoding='utf-8'))
L = S['lines']
todo = [n for n in sorted(WIN) if not ONLY or n in ONLY]
need = [n for n in todo if len(WIN[n]) == 2]
res = {}
if need:
    import numpy as np, torch
    from transformers import AutoModelForTokenClassification, AutoProcessor
    vox = next((D / 'stems').rglob('vocals.wav'))
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(vox), '-f', 'f32le', '-ar', '16000', '-ac', '1', '-'], capture_output=True, check=True).stdout
    wav = np.frombuffer(raw, '<f4').copy()
    mid = 'Qwen/Qwen3-ForcedAligner-0.6B-hf'
    proc = AutoProcessor.from_pretrained(mid); model = AutoModelForTokenClassification.from_pretrained(mid, dtype=torch.bfloat16).eval()
    for n in need:
        a, b = WIN[n]; text = L[n - 1]['text']
        inputs, words = proc.prepare_forced_aligner_inputs(audio=wav[int(a * 16000):int(b * 16000)], transcript=text, language='Chinese')
        inputs = inputs.to('cpu', torch.bfloat16)
        with torch.inference_mode(): out = model(**inputs)
        items = proc.decode_forced_alignment(logits=out.logits, input_ids=inputs['input_ids'], word_lists=words, timestamp_token_id=model.config.timestamp_token_id)[0]
        cs = []
        for it in items:   # 一个词（英文）多个字母：按字母均分
            tx = [c for c in str(it.get('text', '')) if kept(c)] or [str(it.get('text', ''))]
            s0, s1 = a + float(it['start_time']), a + float(it['end_time'])
            for q, c in enumerate(tx): cs.append((c, s0 + q * (s1 - s0) / len(tx), s0 + (q + 1) * (s1 - s0) / len(tx)))
        want = [c for c in text if kept(c)]
        if len(cs) != len(want): print(f'⚠ line{n} 对齐出 {len(cs)} 个字，歌词 {len(want)} 个'); continue
        res[n] = cs
for n in todo:
    if len(WIN[n]) == 3:
        a, b, _ = WIN[n]; res[n] = [('W', a, a + (b - a) * .45), ('u', a + (b - a) * .45, b)]


def at_of(t):   # 和 listen.py 的 ref_bar 一样的写法：barN 或 barN.拍
    db = S['downbeats']; bt = S['beats']
    i = max([k for k, x in enumerate(db) if x <= t + 0.05], default=-1)
    if i < 0: return 'bar0'
    beats = [x for x in bt if db[i] - 0.05 <= x < (db[i + 1] if i + 1 < len(db) else 1e9) - 0.05]
    j = max([k for k, x in enumerate(beats) if x <= t + 0.05], default=0)
    return f'bar{i + 1}' + (f'.{j + 1}' if j else '')


(D / 'align/qwen_lines.json').write_text(json.dumps({n: [[c, t0, t1] for c, t0, t1 in cs] for n, cs in res.items()}, ensure_ascii=False), encoding='utf-8')
fixes = S['fixes'] = [x for x in S.get('fixes', []) if not str(x.get('why', '')).startswith('逐句重对齐') or x.get('line') not in res]   # 重跑不重复记
for n, cs in sorted(res.items()):
    l = L[n - 1]; old = (l['t0'], l['sung_end'])
    l['chars'] = [{'c': c, 't': round(t0, 3)} for c, t0, _ in cs]
    l['t0'] = l['chars'][0]['t']; l['sung_end'] = round(max(WIN[n][1] if len(WIN[n]) == 3 else cs[-1][2], cs[-1][1] + .12), 3)
    l['at'] = at_of(l['t0']); l['timing'] = '强制对齐（逐句按人声频谱定窗 + Qwen3-ForcedAligner，约 80 ms 精度；Wu、wo 拖腔按频谱手标）'
    fixes.append({'line': n, 'why': '逐句重对齐（tools/realign.py）', 'old': [round(old[0], 3), round(old[1], 3)], 'new': [l['t0'], l['sung_end']]})
    print(f'line{n:>2} {l["t0"]:7.2f}-{l["sung_end"]:7.2f} {l["at"]:>9}  ' + ' '.join(f'{c["c"]}{c["t"]:.2f}' for c in l['chars']))
for i, l in enumerate(L):   # t1 = 下一句开唱前（listen.py 的写法）
    nx = L[i + 1]['t0'] if i + 1 < len(L) else S['dur']
    l['t1'] = round(min(nx, max(l['sung_end'] + .35, l['t0'] + .6)), 3)
bad = [l['n'] for i, l in enumerate(L[1:], 1) if l['t0'] < L[i - 1]['t0']]
if bad: print('⚠ 开唱顺序倒了：', bad)
(D / 'song.json').write_text(json.dumps(S, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
