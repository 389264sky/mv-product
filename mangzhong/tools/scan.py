"""全片逐帧扫三类问题（她在画面里时）：点光源贴着头照（头发变色）、手停在小腹前（读成怀孕）、镜头到她脸之间有东西挡着。
  ../../.venv/bin/python -I tools/scan.py . [步长秒=0.25]   → out/scan.json，打印按镜头归并的可疑区间"""
import sys, json
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / '.codex/skills/mv-director/scripts'))
import render
from playwright.sync_api import sync_playwright

JS = r"""(t) => { window.render(t); const V = MZ.V, w = MZ.X.last, T = MZ.X.THREE; if (!w || !V.root.visible) return null;
  let sc = V.root; while (sc.parent) sc = sc.parent; if (sc !== w.sc) return null;
  const P = n => V.bones[n] ? V.bones[n].getWorldPosition(new T.Vector3()) : null, head = P('head'), cam = w.cam;
  const c = cam.getWorldPosition(new T.Vector3()), n = head.clone().project(cam);
  if (!(n.z < 1 && Math.abs(n.x) < 1.05 && Math.abs(n.y) < 1.05)) return null;
  const eye = head.clone().add(new T.Vector3(0, .08, 0)), d = c.distanceTo(eye);
  let L = [0, null]; sc.traverse(o => { if (!(o.isPointLight || o.isSpotLight) || !o.visible || o.intensity <= 0) return; const p = o.getWorldPosition(new T.Vector3()), r = Math.max(p.distanceTo(eye), .05);
    if (o.distance && r > o.distance) return; const e = o.intensity / Math.pow(r, o.decay || 0); if (e > L[0]) L = [e, [+r.toFixed(2), +o.intensity.toFixed(2), o.color.getHexString()]]; });
  const hip = V.bones.hips; hip.updateMatrixWorld(); const hands = [];
  for (const s of ['left', 'right']) { const q = hip.worldToLocal(P(s + 'Hand')); if (Math.abs(q.x) < .12 && q.y > -.03 && q.y < .26 && Math.abs(q.z) > .04 && Math.abs(q.z) < .26) hands.push(s + (q.z > 0 ? '+' : '-') + q.toArray().map(v => v.toFixed(2)).join(',')); }
  let occ = null; const rc = new T.Raycaster(c, eye.clone().sub(c).normalize(), .05, d - .25);
  const objs = []; sc.traverse(o => { if (!o.isMesh || !o.visible) return; for (let p = o; p; p = p.parent) { if (p === V.root || !p.visible) return; } const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (m && (m.opacity < .3 || (m.transparent && !m.depthWrite) || m.blending === T.AdditiveBlending)) return; objs.push(o); });
  const hit = rc.intersectObjects(objs, false)[0];
  if (hit) { const o = hit.object, m = Array.isArray(o.material) ? o.material[0] : o.material; occ = [o.name || (o.parent && o.parent.name) || '', m && (m.name || m.type), o.geometry.type, +hit.distance.toFixed(2), +d.toFixed(2)]; }
  return { d: +d.toFixed(2), sx: +n.x.toFixed(2), sy: +n.y.toFixed(2), L: L[0] > 0 ? [+L[0].toFixed(1), L[1]] : null, hands, occ }; }"""

root = Path(sys.argv[1]).resolve(); step = float(sys.argv[2]) if len(sys.argv) > 2 else .25
with sync_playwright() as p:
    b, pg, errs = render.open_page(p, root, '&scale=1&nolyrics')
    info = pg.evaluate('window.MV_INFO()'); dur = info['dur']; shots = info['shots']; rows = []
    t = 0.0
    while t < dur - .05:
        rows.append([round(t, 2), pg.evaluate(JS, t)]); t += step
    b.close()
    if errs: print('页面报错：', ' | '.join(errs[:3]))
(root / 'out' / 'scan.json').write_text(json.dumps(rows), encoding='utf-8')
shot = lambda t: next((s['id'] for s in shots if s['t0'] <= t < s['t1']), '?')
def report(title, pick):
    print(f'## {title}'); cur = None
    for t, r in rows:
        v = pick(r) if r else None
        if v is not None and cur and cur[2] == shot(t) and t - cur[1] <= step * 1.5: cur[1] = t; cur[3].append(v); continue
        if cur: print(f'  {cur[0]:7.2f}–{cur[1]:7.2f} {cur[2]:<12} {cur[3][len(cur[3]) // 2]}')
        cur = [t, t, shot(t), [v]] if v is not None else None
    if cur: print(f'  {cur[0]:7.2f}–{cur[1]:7.2f} {cur[2]:<12} {cur[3][len(cur[3]) // 2]}')
seen = [r for _, r in rows if r]
print(f'她在画面里的帧：{len(seen)} / {len(rows)}；点光源照到脸的强度（强度/距离^衰减）最大 10 个：', sorted((r['L'][0] for r in seen if r['L']), reverse=True)[:10])
report('点光源贴着头（>8）', lambda r: r['L'] if r['L'] and r['L'][0] > 8 else None)
report('手在小腹前后（髋骨局部坐标 x,y,z）', lambda r: r['hands'] or None)
report('镜头到脸之间有东西（名字、材质、几何、命中距离、到脸距离）', lambda r: r['occ'])
