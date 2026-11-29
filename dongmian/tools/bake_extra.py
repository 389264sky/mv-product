# 歌词、片名以外、scene 里写在窗上的字（间奏那句「我先睡了 / 春天见」）也要字形轮廓：用 skill 的 bake_glyphs 烘好并进 glyphs.json。
# 重跑过 bake_glyphs.py（会整份重写 glyphs.json）之后要再跑这个：python -I tools/bake_extra.py
import sys, json
from pathlib import Path
root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root.parents[1] / '.claude/skills/mv-director/scripts'))
import bake_glyphs as B
EXTRA = '我先睡了春天见再留一会儿'
fl = json.loads((root / 'fonts' / 'fonts.json').read_text()); g = json.loads((root / 'glyphs.json').read_text())
data, miss = B.bake(B.font_file(root, fl['ZCOOLKuaiLe']), sorted(set(EXTRA)))
assert not miss, miss
g['ZCOOLKuaiLe']['glyphs'].update(data['glyphs'])
(root / 'glyphs.json').write_text(json.dumps(g, ensure_ascii=False, separators=(',', ':')))
print('并进', ''.join(sorted(set(EXTRA))), '→', len(g['ZCOOLKuaiLe']['glyphs']), '字')
