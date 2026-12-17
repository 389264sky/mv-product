"""云上（L4 / T4，Linux 无头）渲 Blender 底图：不开浏览器，直接用 Mac 上 blender.py 写好的 out/blender/job.json。
  python3 blender/gpu_render.py --blender /opt/blender/blender                 # 渲全部镜头
  python3 blender/gpu_render.py --blender ... --shots s1,s2,s3                  # 只渲这几镜（多台机器各分一批）
  python3 blender/gpu_render.py --blender ... --list                            # 列出镜头和帧数
只用标准库。需要：本项目整个文件夹（含 out/bake、blender/assets、assets/vrm）、skill 目录（.codex/skills/mv-director）、VRM 插件（MV_VRM_ADDON_DIR）。"""
import argparse, json, os, subprocess, sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
ap = argparse.ArgumentParser(); ap.add_argument('--blender', default=os.environ.get('MV_BLENDER', 'blender'))
ap.add_argument('--shots'); ap.add_argument('--list', action='store_true'); ap.add_argument('--index', action='store_true', help='只按磁盘上的帧重写 plates.json（几台机器的帧拷到一起以后）')
ap.add_argument('--skill', default=os.environ.get('MV_SKILL_DIR', str(root.parents[1] / '.codex' / 'skills' / 'mv-director')))
a = ap.parse_args()
od = root / 'out' / 'blender'
def index():
    pl = {d.name: sorted(int(f.stem) for f in d.glob('*.png')) for d in od.iterdir() if d.is_dir() and not d.name.startswith('.')}
    ly = sorted({x.name for d in od.iterdir() if d.is_dir() and not d.name.startswith('.') for x in d.iterdir() if x.is_dir()})   # 附加图层（人物 c/）
    if ly: pl['_layers'] = ly
    (od / 'plates.json').write_text(json.dumps(pl), encoding='utf-8'); return pl
if a.index: pl = index(); print('plates.json：' + '、'.join(f'{k} {len(v)} 帧' for k, v in pl.items() if k != '_layers')); sys.exit()
jf = od / 'job.json'
if not jf.exists(): sys.exit('没有 out/blender/job.json：先在 Mac 上跑一次 blender.py <项目> stills <任一时刻>，它会写这个文件')
job = json.loads(jf.read_text(encoding='utf-8'))
bl = [s for s in job['shots'] if s.get('blender')]
if a.list:
    for s in bl: print(f"{s['id']:<5} {s['scene']:<14} 帧 {s['f0']}–{s['f1']}（{s['f1'] - s['f0'] + 1} 帧）")
    print('共', sum(s['f1'] - s['f0'] + 1 for s in bl), '帧'); sys.exit()
pick = a.shots.split(',') if a.shots else [s['id'] for s in bl]
bad = set(pick) - {s['id'] for s in bl}
if bad: sys.exit('不是 Blender 镜头：' + '、'.join(sorted(bad)))
job.update(root=str(root), mode='frames', pick=pick)
for s in bl:
    if s['id'] in pick: (root / 'out' / 'blender' / s['id']).mkdir(parents=True, exist_ok=True)
jl = root / 'out' / 'blender' / 'job_gpu.json'; jl.write_text(json.dumps(job, ensure_ascii=False), encoding='utf-8')
env = {**os.environ, 'BLENDER_USER_RESOURCES': str(root / 'out' / '.blender')}
r = subprocess.run([a.blender, '-b', '--factory-startup', '--python-exit-code', '1', '--python', str(Path(a.skill) / 'scripts' / 'blender.py'), '--', str(jl)], env=env)
if r.returncode: sys.exit(f'Blender 出错（退出码 {r.returncode}）')
pl = index()
print('✓ 渲好：' + '、'.join(f'{k} {len(v)} 帧' for k, v in pl.items() if k in pick) + (f'；附加图层 {pl["_layers"]}' if '_layers' in pl else ''))
