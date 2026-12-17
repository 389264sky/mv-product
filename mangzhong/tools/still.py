"""按名字出静帧，几个人同时出图不互相删：在项目文件夹里跑
  ../../.venv/bin/python -I tools/still.py . <名字> 时刻…      → out/stills/<名字>/t_*.jpg（原帧）、out/stills/<名字>.jpg（联系表）
时刻写法和 render.py 一样（12.5、bar9、line8、line8@某字）。按 2× 超采样渲、缩回 1920，和成片一样。"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / '.codex/skills/mv-director/scripts'))
import render
root, name, times = Path(sys.argv[1]).resolve(), sys.argv[2], sys.argv[3:]
if not times: sys.exit('用法：tools/still.py <项目> <名字> 时刻…')
ts = [x if not x.replace('.', '', 1).isdigit() else float(x) for x in times]
render.stills(root, ts, [str(x) for x in times], f'{name}.jpg', False, cols=2)
