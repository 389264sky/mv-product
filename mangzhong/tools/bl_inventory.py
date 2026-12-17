"""盘点各世界的物体，给「实体进 Blender / 效果留 three.js」分类用：
  ../../.venv/bin/python -I tools/bl_inventory.py .   → out/bl_inventory.json，按世界、材质 key 汇总打印"""
import sys, json
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / '.codex/skills/mv-director/scripts'))
import render
from playwright.sync_api import sync_playwright
JS = r"""() => { const out = {}; const W = { river: MZ.river && MZ.river.w, temple: MZ.temple && MZ.temple.w, sea: MZ.sea && MZ.sea.w, pond: MZ.pond && MZ.pond.w };
  for (const [wn, w] of Object.entries(W)) { if (!w) continue; const rows = []; MZ.X.blNames(w);
    w.sc.traverse(o => { if (!(o.isMesh || o.isPoints || o.isLine)) return; let path = [], p = o; while (p && p !== w.sc) { path.unshift(p.name || p.type); p = p.parent; }
      const m = Array.isArray(o.material) ? o.material[0] : o.material, g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox, sz = bb ? bb.getSize(new MZ.X.THREE.Vector3()).toArray().map(v => +v.toFixed(2)) : null;
      rows.push({ path: path.join('/'), type: o.type, mat: m ? (m.name || m.type) : '', shader: !!(m && m.isShaderMaterial), vert: !!(m && m.userData && m.userData.vertAnim), tr: !!(m && m.transparent), add: !!(m && m.blending === 2),
        verts: g.attributes.position ? g.attributes.position.count : 0, inst: o.isInstancedMesh ? o.count : 0, size: sz, vis: o.visible, blid: o.userData.blid || '', solid: MZ.X.blSolid(o), uni: m && m.isShaderMaterial ? Object.keys(m.uniforms).join(' ') : '', vrm: !!(MZ.V && MZ.V.root && (() => { for (let q = o; q; q = q.parent) if (q === MZ.V.root) return true; return false; })()) }); });
    out[wn] = rows; }
  return out; }"""
root = Path(sys.argv[1]).resolve()
with sync_playwright() as p:
    b, pg, errs = render.open_page(p, root, '&scale=1&nolyrics')
    for t in (5, 60, 75, 120, 150): render.still(pg, t)   # 每个世界都建好
    inv = pg.evaluate(JS); b.close()
(root / 'out' / 'bl_inventory.json').write_text(json.dumps(inv, ensure_ascii=False, indent=0), encoding='utf-8')
for wn, rows in inv.items():
    by = {}
    for r in rows:
        if r['vrm']: continue
        k = r['mat'] + ('·shader' if r['shader'] else '') + ('·vert' if r['vert'] else '') + ('·透明' if r['tr'] else '') + ('·加色' if r['add'] else '')
        e = by.setdefault(k, [0, 0, 0]); e[0] += 1; e[1] += r['verts']; e[2] += r['inst']
    print(f'## {wn}：{len(rows)} 个网格')
    print('  ' + '；'.join(f'{k} ×{n}（{v} 顶点{f"、{i} 实例" if i else ""}）' for k, (n, v, i) in sorted(by.items())))
