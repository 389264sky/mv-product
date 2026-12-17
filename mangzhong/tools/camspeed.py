"""逐 0.1 秒量相机运动：视线角速度（度/秒）、视场角变化（度/秒）、平移（米/秒），按镜头列出超过门槛的区间（转场、切镜那一下不算）。
  ../../.venv/bin/python -I tools/camspeed.py . [步长=0.1] [角速度门槛=25]   → out/camspeed.json"""
import sys, json, math
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / '.codex/skills/mv-director/scripts'))
import render
from playwright.sync_api import sync_playwright

JS = r"""(t) => { window.render(t); const w = MZ.X.last; if (!w) return null; const c = w.cam, T = MZ.X.THREE; c.updateMatrixWorld();
  const d = c.getWorldDirection(new T.Vector3()), p = c.getWorldPosition(new T.Vector3()); return [p.x, p.y, p.z, d.x, d.y, d.z, c.fov]; }"""
root = Path(sys.argv[1]).resolve(); step = float(sys.argv[2]) if len(sys.argv) > 2 else .1; thr = float(sys.argv[3]) if len(sys.argv) > 3 else 25
with sync_playwright() as p:
    b, pg, errs = render.open_page(p, root, '&scale=1&nolyrics')
    info = pg.evaluate('window.MV_INFO()'); dur, shots = info['dur'], info['shots']; rows = []; t = 0.0
    while t < dur - .05: rows.append([round(t, 2), pg.evaluate(JS, t)]); t += step
    b.close()
shot = lambda t: next((s for s in shots if s['t0'] <= t < s['t1']), None)
out = []
for (t0, a), (t1, b) in zip(rows, rows[1:]):
    s0, s1 = shot(t0), shot(t1)
    if not a or not b or not s0 or s0 is not s1 or t0 < s0['t0'] + (s0.get('td') or 0) + .05: continue   # 切镜、转场那一下不算
    dot = max(-1, min(1, a[3] * b[3] + a[4] * b[4] + a[5] * b[5])); ang = math.degrees(math.acos(dot)) / (t1 - t0)
    mv = math.dist(a[:3], b[:3]) / (t1 - t0); fov = abs(b[6] - a[6]) / (t1 - t0)
    out.append({'t': t0, 'shot': s0['id'], 'scene': s0['scene'], 'ang': round(ang, 1), 'mv': round(mv, 2), 'fov': round(fov, 1)})
(root / 'out' / 'camspeed.json').write_text(json.dumps(out), encoding='utf-8')
assert out, '一帧都没量到'
print('角速度分位：', {q: sorted(o['ang'] for o in out)[int(len(out) * q) - 1] for q in (.5, .9, .99, 1.0)})
cur = None
for o in out + [None]:
    hot = o and (o['ang'] > thr or o['fov'] > 12)
    if hot and cur and cur['shot'] == o['shot'] and o['t'] - cur['t1'] <= step * 1.5: cur['t1'] = o['t']; cur['peak'] = max(cur['peak'], o['ang']); cur['fov'] = max(cur['fov'], o['fov']); cur['mv'] = max(cur['mv'], o['mv']); continue
    if cur: print(f"  {cur['t0']:7.2f}–{cur['t1']:7.2f} {cur['shot']:<5} {cur['scene']:<12} 角速度峰 {cur['peak']:5.1f}°/s  视场 {cur['fov']:4.1f}°/s  平移 {cur['mv']:5.2f} m/s")
    cur = {'t0': o['t'], 't1': o['t'], 'shot': o['shot'], 'scene': o['scene'], 'peak': o['ang'], 'fov': o['fov'], 'mv': o['mv']} if hot else None
