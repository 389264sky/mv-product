"""搬 Blender：逐帧（60 帧/秒）烘出 Blender 要的动画数据，three.js 是唯一来源（运镜含平滑、姿势含头发弹簧）。
  ../../.venv/bin/python -I tools/bake.py . [起秒 止秒]   → out/bake/meta.json、<镜头>.json.gz、<镜头>_bones.npy
每镜：相机、景深与后期参数、全局天色 uniform、灯、会动的实体（只记变化）、人物（根、骨骼世界矩阵 3×4、表情、材质色）、
植被的风摆 uniform（vu），逐顶点捕获的小网格 → <镜头>_vc.npz（名字 → (帧, 顶点, 3)，名字#f → 这一镜第几帧），
植被变过的实例属性 → <镜头>_ia.npz（名字|属性 → (帧, 展平)，名字#f）。"""
import sys, json, gzip, base64, time
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / '.codex/skills/mv-director/scripts'))
import render
from playwright.sync_api import sync_playwright

FPS = 60
REST = r"""() => { const V = MZ.V, T = MZ.X.THREE, bones = []; V.vrm.scene.traverse((b) => { if (b.isBone) bones.push(b); }); V.blBones = bones;
  V.root.updateMatrixWorld(true); const inv = V.root.matrixWorld.clone().invert();
  return { names: bones.map((b) => b.name), parents: bones.map((b) => b.parent && b.parent.isBone ? b.parent.name : null),
    rest: bones.map((b) => Array.from(inv.clone().multiply(b.matrixWorld).elements)),
    morphMeshes: (() => { const L = []; V.vrm.scene.traverse((m) => { if (m.morphTargetInfluences) L.push([m.name, m.morphTargetInfluences.length, Object.keys(m.morphTargetDictionary || {})]); }); return L; })() }; }"""
STEP = r"""(ts) => { const X = MZ.X; X.bake = true; for (const t of ts) window.render(t); X.bake = false;
  const out = X.bakeOut; X.bakeOut = {};
  const b64 = (b) => { const u8 = new Uint8Array(b.buffer); let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
  for (const sid in out) for (const r of out[sid]) { if (r.vrm) r.vrm.bones = b64(r.vrm.bones); for (const k in r.vc) r.vc[k] = b64(r.vc[k]); for (const k in r.ia) for (const a in r.ia[k]) r.ia[k][a] = b64(r.ia[k][a]); }
  return out; }"""

root = Path(sys.argv[1]).resolve(); od = root / 'out' / 'bake'; od.mkdir(parents=True, exist_ok=True)
with sync_playwright() as p:
    b, pg, errs = render.open_page(p, root, '&scale=1&nolyrics')
    info = pg.evaluate('window.MV_INFO()'); dur = info['dur']
    a0 = float(sys.argv[2]) if len(sys.argv) > 2 else 0.0; a1 = float(sys.argv[3]) if len(sys.argv) > 3 else dur
    rest = pg.evaluate(REST)   # 先记静止姿势：还没画过任何一帧，骨骼在 glTF 原样
    frames = list(range(round(a0 * FPS), min(round(a1 * FPS), round(dur * FPS))))
    acc, t0 = {}, time.time()
    for i in range(0, len(frames), 60):
        chunk = pg.evaluate(STEP, [f / FPS for f in frames[i:i + 60]])
        for sid, recs in chunk.items(): acc.setdefault(sid, {}).update({round(r['t'] * FPS): r for r in recs})   # 同一刻画两次只留最后一次
        if i % 1200 == 0: print(f'  {frames[i] / FPS:7.2f}s  {time.time() - t0:6.1f}s', flush=True)
    b.close()
    if errs: print('页面报错：', ' | '.join(errs[:3]))
nb = len(rest['names'])
meta = {'fps': FPS, 'dur': dur, 'shots': info['shots'], 'bones': rest, 'baked': {}}
mp = od / 'meta.json'
if mp.exists(): meta['baked'] = json.loads(mp.read_text(encoding='utf-8')).get('baked', {})
skip = []
for sid, recs in acc.items():
    fs = sorted(recs); R = [recs[f] for f in fs]
    old = meta['baked'].get(sid)
    if len(sys.argv) > 2 and old and (fs[0] > old[0] or fs[-1] < old[1]): skip.append(sid); continue   # 只烘了一段（起止秒切在镜头中间）：不覆盖原来整镜的数据
    B = np.zeros((len(R), nb, 12), np.float32); has = np.zeros(len(R), bool)
    for k, r in enumerate(R):
        if r['vrm']: B[k] = np.frombuffer(base64.b64decode(r['vrm'].pop('bones')), np.float32).reshape(nb, 12); has[k] = True
    np.save(od / f'{sid}_bones.npy', B); np.save(od / f'{sid}_hasvrm.npy', has)
    VC = {}   # 逐顶点捕获的小网格（core.js 的 X.vcap）：名字 → {这一镜第几帧: 物体坐标 (n, 3)}
    for k, r in enumerate(R):
        for nm, b in (r.pop('vc', None) or {}).items(): VC.setdefault(nm, {})[k] = np.frombuffer(base64.b64decode(b), np.float32).reshape(-1, 3)
    vp = od / f'{sid}_vc.npz'
    if VC: np.savez_compressed(vp, **{k: v for nm, d in VC.items() for k, v in ((nm, np.stack([d[i] for i in sorted(d)])), (nm + '#f', np.array(sorted(d), np.int32)))})
    elif vp.exists(): vp.unlink()
    IA = {}   # 植被的实例属性（灯的 aP/aR、荷叶的 aA/aB），变了的帧才有：名字 → {第几帧: {属性: 展平的数}}
    for k, r in enumerate(R):
        for nm, d in (r.pop('ia', None) or {}).items(): IA.setdefault(nm, {})[k] = {a: np.frombuffer(base64.b64decode(b), np.float32) for a, b in d.items()}
    ip_ = od / f'{sid}_ia.npz'
    if IA: np.savez_compressed(ip_, **{k: v for nm, d in IA.items() for k, v in ([(nm + '#f', np.array(sorted(d), np.int32))] + [(f'{nm}|{a}', np.stack([d[i][a] for i in sorted(d)])) for a in d[min(d)]])})
    elif ip_.exists(): ip_.unlink()
    with gzip.open(od / f'{sid}.json.gz', 'wt', encoding='utf-8') as fh: json.dump({'frames': fs, 'recs': R}, fh, ensure_ascii=False, separators=(',', ':'))
    meta['baked'][sid] = [fs[0], fs[-1]]
mp.write_text(json.dumps(meta, ensure_ascii=False), encoding='utf-8')
print('烘了', {k: f'{v[0]}–{v[1]}' for k, v in meta['baked'].items() if k in acc and k not in skip}, '骨骼', nb)
if skip: print('只烘到一部分、没覆盖原数据的镜头：', ' '.join(skip), '（要重烘就让起止秒包住整镜，含转场重叠）')
