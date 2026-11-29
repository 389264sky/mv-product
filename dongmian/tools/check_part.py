# 分段草稿审片：check.py 量整首，只渲了前一段时会崩（后面段落是空的）。这里把 song.json / cues.json 截到 --to 秒再交给 check.py。
# python -I tools/check_part.py <到第几秒> [check.py 的其他参数]
import sys, json, runpy
from pathlib import Path
end = float(sys.argv.pop(1)); root = Path(__file__).resolve().parents[1]
_loads = json.loads
def loads(s, *a, **k):
    d = _loads(s, *a, **k)
    if isinstance(d, dict) and 'sections' in d and 'lines' in d:
        d['sections'] = [x for x in d['sections'] if x['t0'] < end - 1]
        for x in d['sections']: x['t1'] = min(x['t1'], end)
        d['lines'] = [x for x in d['lines'] if x['t1'] <= end]; d['big'] = [x for x in d.get('big', []) if x['t'] < end - .5]
    return d
S0 = _loads((root / 'song.json').read_text(encoding='utf-8')); DB = S0['downbeats']
NL = sum(1 for x in S0['lines'] if x['t1'] <= end)
def keep(at):
    import re; at = str(at); m = re.match(r'(line|bar)(\d+)', at)
    if not m: return True
    n = int(m.group(2)); return n <= NL if m.group(1) == 'line' else DB[min(n, len(DB)) - 1] < end - .05
_loads2 = loads
def loads(s, *a, **k):
    d = _loads2(s, *a, **k)
    if isinstance(d, dict) and 'shots' in d:
        d['shots'] = [x for x in d['shots'] if keep(x.get('at', 0))]; d['moments'] = [x for x in d.get('moments', []) if keep(x.get('at', 0))]
        d['arc'] = [x for x in d.get('arc', []) if keep(x[0]) and x[0] != 'end'] + [[end - .01, .3]]
    return d
json.loads = loads
sys.argv = [str(root / '../../.claude/skills/mv-director/scripts/check.py'), str(root)] + sys.argv[1:]
runpy.run_path(sys.argv[0], run_name='__main__')
