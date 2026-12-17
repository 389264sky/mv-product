"""查相机抖动和猛动：读烘焙的逐帧相机（out/bake，60 帧/秒，Blender 渲的就是这份），每镜列出超门槛的区间。
  ../../.venv/bin/python -I tools/camshake.py . [角速度门槛=45] [抖动门槛=8]   → 打印 + out/camshake.json
  抖动 = 角速度减去 0.5 秒滑动平均后剩下的（来回抖、一帧一跳）；猛动 = 视线角速度（度/秒）、视场变化（度/秒）、平移（米/秒）
  只按 0.1 秒取样（tools/camspeed.py）会漏掉零点几秒一次的回跳，所以用烘焙的每一帧"""
import sys, json, gzip
from pathlib import Path
import numpy as np

def qmul(a, b):
    x1, y1, z1, w1 = a[..., 0], a[..., 1], a[..., 2], a[..., 3]; x2, y2, z2, w2 = b[..., 0], b[..., 1], b[..., 2], b[..., 3]
    return np.stack([w1 * x2 + x1 * w2 + y1 * z2 - z1 * y2, w1 * y2 - x1 * z2 + y1 * w2 + z1 * x2, w1 * z2 + x1 * y2 - y1 * x2 + z1 * w2, w1 * w2 - x1 * x2 - y1 * y2 - z1 * z2], -1)
def smooth(x, k=31):
    w = np.ones(k) / k
    return np.stack([np.convolve(np.pad(x[:, i], (k // 2, k - 1 - k // 2), mode='edge'), w, 'valid') for i in range(x.shape[1])], 1)
def runs(mask, t):   # 连着超门槛的帧 → [(起, 止)]
    out, i = [], 0
    while i < len(mask):
        if mask[i]:
            j = i
            while j + 1 < len(mask) and mask[j + 1]: j += 1
            out.append((float(t[i]), float(t[j]))); i = j + 1
        else: i += 1
    return out

root = Path(sys.argv[1]).resolve(); thr = float(sys.argv[2]) if len(sys.argv) > 2 else 45; jthr = float(sys.argv[3]) if len(sys.argv) > 3 else 8
bk = root / 'out' / 'bake'; meta = json.loads((bk / 'meta.json').read_text(encoding='utf-8')); res = []
for s in meta['shots']:
    f = bk / f"{s['id']}.json.gz"
    if not f.exists(): continue
    R = json.load(gzip.open(f, 'rt', encoding='utf-8'))['recs']
    if len(R) < 8: continue
    t = np.array([r['t'] for r in R]); c = np.array([r['cam'] for r in R], np.float64); fov = np.array([r['fov'] for r in R])
    q = c[:, 3:7].copy()
    for i in range(1, len(q)):
        if np.dot(q[i], q[i - 1]) < 0: q[i] = -q[i]
    dq = qmul(q[1:], q[:-1] * np.array([-1, -1, -1, 1])); dt = np.maximum(np.diff(t), 1e-3)
    ang = 2 * np.arctan2(np.linalg.norm(dq[:, :3], axis=1), np.abs(dq[:, 3])) / dt
    w = dq[:, :3] / np.maximum(np.linalg.norm(dq[:, :3], axis=1, keepdims=True), 1e-9) * np.sign(dq[:, 3:4]) * ang[:, None]
    v = np.diff(c[:, :3], axis=0) / dt[:, None]
    jw = np.degrees(np.linalg.norm(w - smooth(w), axis=1)); jv = np.linalg.norm(v - smooth(v), axis=1)
    A = np.degrees(ang); Fv = np.abs(np.diff(fov)) / dt; tt = t[1:]
    hot = {'抖': runs(jw > jthr, tt), '转': runs(A > thr, tt), '视场': runs(Fv > 12, tt)}
    res.append({'shot': s['id'], 'scene': s['scene'], 't0': s['t0'], 't1': s['t1'], 'jit95': float(np.percentile(jw, 95)), 'jitmax': float(jw.max()),
                'ang95': float(np.percentile(A, 95)), 'angmax': float(A.max()), 'tang': float(tt[A.argmax()]), 'vjit95': float(np.percentile(jv, 95)), 'hot': hot})
(root / 'out' / 'camshake.json').write_text(json.dumps(res, ensure_ascii=False, indent=1), encoding='utf-8')
bad = [r for r in res if any(r['hot'].values())]
print(f'{len(res)} 镜，{len(bad)} 镜有超门槛（转 >{thr:g}°/s、抖 >{jthr:g}°/s、视场 >12°/s）')
for r in sorted(bad, key=lambda r: -max(r['jitmax'], r['angmax'])):
    seg = '；'.join(f"{k} " + ' '.join(f'{a:.2f}–{b:.2f}' for a, b in v[:4]) + (f' 等 {len(v)} 段' if len(v) > 4 else '') for k, v in r['hot'].items() if v)
    print(f"{r['shot']:4s} {r['scene']:13s} {r['t0']:6.1f}–{r['t1']:6.1f}  抖 p95 {r['jit95']:6.1f} 最大 {r['jitmax']:6.1f}  转 p95 {r['ang95']:6.1f} 最大 {r['angmax']:6.1f}@{r['tang']:.2f}  | {seg}")
