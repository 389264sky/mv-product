"""和 three.js 同一刻对比（在项目文件夹跑）：../../.venv/bin/python -I tools/cmp.py 名字 时刻…
  渲 Blender 原帧 → 摆成底图（主图 + c 层）→ 合成和纯 three.js 各出一张 → out/stills/<名字>_cmp.jpg（左 three 右合成）"""
import sys, json, shutil, subprocess
from pathlib import Path
name, ts = sys.argv[1], sys.argv[2:]; root = Path('.').resolve(); py = str(root.parents[1] / '.venv/bin/python')
r = subprocess.run([py, '-I', str(root.parents[1] / '.codex/skills/mv-director/scripts/blender.py'), str(root), 'stills', *ts], capture_output=True, text=True, cwd=root.parents[1])
if r.returncode: sys.exit(r.stdout[-1500:] + r.stderr[-1500:])
od = root / 'out/blender'; bak = od / 'plates.json.bak'; pj = od / 'plates.json'
if pj.exists(): pj.rename(bak)
LY = ('c',); made, pl = [], {'_layers': list(LY)}
for x in json.load(open(od / 'job.json'))['stills']:
    d = od / x['shot']; f = x['f']; made.append((d, f))
    for ly in LY: (d / ly).mkdir(parents=True, exist_ok=True)
    for src, dst in ((Path(x['out']), d / f'{f:05d}.png'), *((Path(x['out']).parent / ly / f'{f:05d}.png', d / ly / f'{f:05d}.png') for ly in LY)):
        if dst.exists(): shutil.copy(dst, str(dst) + '.keep')
        shutil.copy(src, dst)
    pl.setdefault(x['shot'], []).append(f)
try:
    json.dump(pl, open(pj, 'w'))
    for nm in (name + '_comp',): print(subprocess.run([py, '-I', 'tools/still.py', '.', nm, *ts], capture_output=True, text=True).stdout.strip().splitlines()[-1:])
    pj.unlink()
    print(subprocess.run([py, '-I', 'tools/still.py', '.', name + '_three', *ts], capture_output=True, text=True).stdout.strip().splitlines()[-1:])
finally:
    if pj.exists(): pj.unlink()
    if bak.exists(): bak.rename(pj)
    for d, f in made:
        for p in (d / f'{f:05d}.png', *(d / ly / f'{f:05d}.png' for ly in LY)):
            k = Path(str(p) + '.keep')
            if k.exists(): k.replace(p)
            elif p.exists(): p.unlink()
        for ly in LY:
            if d.joinpath(ly).exists() and not any(d.joinpath(ly).iterdir()): d.joinpath(ly).rmdir()
        if not any(d.iterdir()): d.rmdir()
fs = [f'out/stills/{name}_{k}/' for k in ('three', 'comp')]
pairs = [p for t in sorted(Path(fs[0]).glob('t_*.jpg')) for p in (str(t), fs[1] + t.name)]
subprocess.run([py, '-I', 'tools/tile.py', f'out/stills/{name}_cmp.jpg', '2', *pairs])
