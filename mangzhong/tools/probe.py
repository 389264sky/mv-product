"""在某个时刻渲一帧后执行一段 JS、打印结果（调试用）：tools/probe.py . 秒 'JS 表达式'"""
import sys, json
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parents[3] / '.codex/skills/mv-director/scripts'))
import render
from playwright.sync_api import sync_playwright
root, t, js = Path(sys.argv[1]).resolve(), float(sys.argv[2]), sys.argv[3]
with sync_playwright() as p:
    b, pg, errs = render.open_page(p, root, '&scale=1')
    render.still(pg, t); print(json.dumps(pg.evaluate(js), ensure_ascii=False)); b.close()
    if errs: print('页面报错：', ' | '.join(errs[:3]))
