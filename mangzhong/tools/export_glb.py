"""搬 Blender：把各世界归 Blender 的实体（X.blSolid）导出成 glb → blender/assets/<世界>.glb；
留在 three.js 但会投影的网格（远处的树、竹叶这些）也导出，标 shadow：Blender 里只投影、不出镜，影子才落得到 Blender 算的地面和人身上
名字 = 烘焙用的名字（世界:路径:材质key），材质名 = mk 的 key。实体当时的世界变换写进节点；会动的在 build.py 里按烘焙数据打关键帧。
搬进 Blender 的植被（core.js 的 X.blVeg）不走 glb：几何的全部属性（含自定义的）、索引、实例矩阵原样写进 blender/assets/<世界>_veg.npz，清单 <世界>_veg.json
  ../../.venv/bin/python -I tools/export_glb.py ."""
import sys, json, base64
import numpy as np
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / '.codex/skills/mv-director/scripts'))
import render
from playwright.sync_api import sync_playwright

WALK = r"""(ts) => { MZ.X.bake = true; for (const t of ts) window.render(t); MZ.X.bake = false; MZ.X.bakeOut = {}; MZ.X.bakePrev = {}; return true; }"""
EXPORT = r"""async (wn) => { const X = MZ.X, T = X.THREE, w = X.WORLDS()[wn]; X.blNames(w);
  const { GLTFExporter } = await import('three/addons/exporters/GLTFExporter.js');
  const sc = new T.Scene(), stat = { n: 0, inst: 0, shadow: 0, skip: [] }, mats = new Map(), vr = MZ.V && MZ.V.root;
  // 颜色写在 GLSL 里（dc = vec3(...)），材质本身的 color 多是白的：取颜色代码里 vec3 常量的平均当基础色（粗估：Blender 只拿它算反弹光的颜色，画面上的颜色是浏览器里 three.js 材质算的）
  const albedo = (m) => { const code = (m.userData && m.userData.colorCode) || '', cs = [];
    for (const g of code.matchAll(/vec3\(\s*([-.\d]+)\s*(?:,\s*([-.\d]+)\s*,\s*([-.\d]+)\s*)?\)/g)) { const a = +g[1], b = g[2] != null ? +g[2] : a, c = g[3] != null ? +g[3] : a; if ([a, b, c].every((x) => x >= 0 && x <= 1.5)) cs.push([a, b, c]); }
    if (!cs.length) return null; return cs.reduce((s, c) => s.map((v, i) => v + c[i] / cs.length), [0, 0, 0]); };
  // 几何只留位置、法线、UV、顶点色，NaN 换成 0（自定义属性 Blender 用不上；有 NaN 时 glb 的取值范围写成 null，Blender 读不了）
  const geos = new Map(), cleanGeo = (g) => { if (geos.has(g)) return geos.get(g); const ng = new T.BufferGeometry();
    for (const k of ['position', 'normal', 'uv', 'color']) { const at = g.attributes[k]; if (!at) continue; const a = new Float32Array(at.count * at.itemSize);
      for (let i = 0; i < at.count; i++) for (let j = 0; j < at.itemSize; j++) { const v = at.getComponent ? at.getComponent(i, j) : at.array[i * at.itemSize + j]; a[i * at.itemSize + j] = Number.isFinite(v) ? v : 0; }
      ng.setAttribute(k, new T.BufferAttribute(a, at.itemSize)); }
    if (g.index) ng.setIndex(g.index.clone()); for (const gr of g.groups) ng.addGroup(gr.start, gr.count, gr.materialIndex); geos.set(g, ng); return ng; };
  const expMat = (m) => { if (mats.has(m)) return mats.get(m); const e = m.clone(); e.onBeforeCompile = () => {}; const a = albedo(m); if (a) e.color.setRGB(...a).multiply(m.color); e.name = m.name; mats.set(m, e); return e; };
  // 投影替身：three.js 的阴影那一遍用默认深度材质，不带 X.mat 的顶点动画（风摆），实例矩阵各镜都一样（查过烘焙），所以按实例矩阵摊平成一个静止网格就和 three.js 的影子一样
  const shadowMat = new T.MeshStandardMaterial({ name: 'mzShadow' });
  const shadowGeo = (o) => { const g = o.geometry, P = g.attributes.position, ix = g.index, n = o.isInstancedMesh ? o.count : 1, mm = new T.Matrix4(), v = new T.Vector3(), keep = [];
    for (let i = 0; i < n; i++) { if (o.isInstancedMesh) mm.fromArray(o.instanceMatrix.array, i * 16); else mm.identity(); if (Math.abs(mm.determinant()) > 1e-12) keep.push(mm.clone()); }   // 缩放为 0 的实例（还没出现）不要
    const nv = P.count, ni = ix ? ix.count : nv, pos = new Float32Array(keep.length * nv * 3), ind = new Uint32Array(keep.length * ni);
    keep.forEach((M, i) => { for (let k = 0; k < nv; k++) { v.fromBufferAttribute(P, k).applyMatrix4(M); pos.set([v.x, v.y, v.z].map((x) => Number.isFinite(x) ? x : 0), (i * nv + k) * 3); }
      for (let k = 0; k < ni; k++) ind[i * ni + k] = (ix ? ix.getX(k) : k) + i * nv; });
    const ng = new T.BufferGeometry(); ng.setAttribute('position', new T.BufferAttribute(pos, 3)); ng.setIndex(new T.BufferAttribute(ind, 1)); return ng; };   // 不带法线：只投影用不着，文件小一半
  const inVrm = (o) => { for (let q = o; q; q = q.parent) if (q === vr) return true; return false; };
  w.sc.updateMatrixWorld(true);
  w.sc.traverse((o) => { if (!o.isMesh || !o.castShadow || !o.userData.blid || X.blSolid(o) || inVrm(o)) return;
    const px = new T.Mesh(shadowGeo(o), shadowMat); o.matrixWorld.decompose(px.position, px.quaternion, px.scale); px.name = o.userData.blid;
    px.userData = { blid: o.userData.blid, shadow: 1, vis: o.visible }; sc.add(px); stat.shadow++; });
  w.sc.traverse((o) => { if (!X.blSolid(o) || X.blVeg[(Array.isArray(o.material) ? o.material[0] : o.material).name]) return; let px;
    if (o.isInstancedMesh) { px = new T.InstancedMesh(cleanGeo(o.geometry), expMat(Array.isArray(o.material) ? o.material[0] : o.material), o.count); px.instanceMatrix.array.set(o.instanceMatrix.array.subarray(0, o.count * 16)); stat.inst++;
      const mm = new T.Matrix4(), pp = new T.Vector3(); for (let i = 0; i < o.count; i++) { mm.fromArray(px.instanceMatrix.array, i * 16); if (Math.abs(mm.determinant()) < 1e-12) { pp.setFromMatrixPosition(mm); mm.compose(pp, new T.Quaternion(), new T.Vector3(1e-4, 1e-4, 1e-4)); mm.toArray(px.instanceMatrix.array, i * 16); } } }   // 缩放为 0 的实例（还没出现）分解旋转会得 NaN
    else px = new T.Mesh(cleanGeo(o.geometry), expMat(Array.isArray(o.material) ? o.material[0] : o.material));
    o.matrixWorld.decompose(px.position, px.quaternion, px.scale); px.name = o.userData.blid; px.userData = { blid: o.userData.blid, mat: (Array.isArray(o.material) ? o.material[0] : o.material).name, vis: o.visible };
    sc.add(px); stat.n++; });
  const ab = await new GLTFExporter().parseAsync(sc, { binary: true, onlyVisible: false, includeCustomExtensions: false });
  const u8 = new Uint8Array(ab); let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return { glb: btoa(s), stat }; }"""
VEG = r"""(wn) => { const X = MZ.X, w = X.WORLDS()[wn]; X.blNames(w); w.sc.updateMatrixWorld(true); const out = [];
  const b64 = (a) => { const u8 = new Uint8Array(a.buffer, a.byteOffset, a.byteLength); let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  w.sc.traverse((o) => { if (!o.isMesh || !o.userData.blid) return; const m = Array.isArray(o.material) ? o.material[0] : o.material, kind = m && X.blVeg[m.name]; if (!kind) return;
    const g = o.geometry, at = {};
    for (const [k, a] of Object.entries(g.attributes)) { const n = a.count, f = new Float32Array(n * a.itemSize);
      for (let i = 0; i < n; i++) for (let j = 0; j < a.itemSize; j++) { const v = a.getComponent(i, j); f[i * a.itemSize + j] = Number.isFinite(v) ? v : 0; }
      at[k] = { d: b64(f), k: a.itemSize, inst: !!a.isInstancedBufferAttribute }; }
    const r = { blid: o.userData.blid, key: m.name, kind, cast: o.castShadow, mw: Array.from(o.matrixWorld.elements), at, idx: g.index ? b64(Uint32Array.from(g.index.array)) : null };
    if (o.isInstancedMesh) { r.n = o.count; r.im = b64(o.instanceMatrix.array.slice(0, o.count * 16)); }
    else if (g.isInstancedBufferGeometry) r.n = g.instanceCount;   // 荷叶、灯：一个模板按实例属性画 n 次
    out.push(r); });
  return out; }"""
root = Path(sys.argv[1]).resolve(); od = root / 'blender' / 'assets'; od.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    b, pg, errs = render.open_page(p, root, '&scale=1&nolyrics')
    shots = pg.evaluate('window.MV_INFO().shots')
    pg.evaluate(WALK, [round((s['t0'] + s['t1']) / 2, 3) for s in shots])   # 每镜走一帧：镜头里才建的东西先建出来
    for wn in ('river', 'temple', 'sea', 'pond'):
        r = pg.evaluate(EXPORT, wn); data = base64.b64decode(r['glb']); (od / f'{wn}.glb').write_bytes(data)
        print(f'{wn}: {r["stat"]["n"]} 个实体（{r["stat"]["inst"]} 个实例网格），{r["stat"]["shadow"]} 个投影替身，{len(data) / 1e6:.1f} MB')
        arrs, man = {}, {}
        for v in pg.evaluate(VEG, wn):
            nm = v['blid']; man[nm] = {k: v[k] for k in ('key', 'kind', 'cast', 'mw', 'n') if k in v}; man[nm]['at'] = {}
            for k, a in v['at'].items():
                arrs[f'{nm}|{k}'] = np.frombuffer(base64.b64decode(a['d']), np.float32).reshape(-1, a['k']); man[nm]['at'][k] = a['inst']
            if v['idx']: arrs[f'{nm}|index'] = np.frombuffer(base64.b64decode(v['idx']), np.uint32)
            if 'im' in v: arrs[f'{nm}|im'] = np.frombuffer(base64.b64decode(v['im']), np.float32).reshape(-1, 16)
        np.savez_compressed(od / f'{wn}_veg.npz', **arrs); (od / f'{wn}_veg.json').write_text(json.dumps(man, ensure_ascii=False), encoding='utf-8')
        print(f'  植被 {len(man)} 个：' + '、'.join(sorted({m["key"] for m in man.values()})) + f'，{(od / f"{wn}_veg.npz").stat().st_size / 1e6:.1f} MB')
    b.close()
    if errs: print('页面报错：', ' | '.join(errs[:3]))
