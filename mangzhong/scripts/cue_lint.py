"""mv-director · 卡点表检查：cues.json 对不对得上 song.json（拍子、段落、大时刻候选、歌词）。

  python -I cue_lint.py <项目>

✗ = 修复后再渲染；⚠ = 人工复核，可合并同类问题。
顺手出一张 out/cue_map.png：歌的能量 + 你排的镜头、大时刻、歌词上屏方式、起伏曲线，一眼看出哪里空、哪里挤。
"""
import json, math, re, sys, unicodedata
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from blender import ENGINE, safe, unique

MODES = {'line', 'pop', 'slam', 'karaoke', 'type', 'chat', 'stamp', 'wave', 'scatter', 'big', 'stack', 'bubble', 'trace', 'scene', 'none'}
FX = {'rgb', 'zoomblur', 'ring', 'speedlines', 'stutter', 'freeze', 'slowmo', 'drift'}   # 整画面抖、闪的特效运行库里没有
TRANS = {'cut', 'fade', 'whip', 'zoom', 'iris', 'wipe', 'push'}
EVENTS = {'beat', 'bar', 'kick', 'snare', 'hat', 'line', 'char', 'shot', 'big', 'moment'}
SIZES = {'hero': 210, 'big': 150, 'mid': 108, 'small': 78}


def lyric_style(C, rs, L):
    """这句歌词最后用的样式：lyrics.default → 所在镜头的 lyrics → lyrics.lines.lineN。rs = 按时间排好的 [(t0, 镜头)]。"""
    ly = C.get('lyrics', {}); st = {'mode': '', 'size': 'big', **ly.get('default', {})}
    sh = next((s for t, s in reversed(rs) if t <= L['t0'] + 0.05), None)
    st.update((sh or {}).get('lyrics') or {}); st.update(ly.get('lines', {}).get(f'line{L["n"]}', {}))
    return st


def has_scene(js, name):
    """scene.js 或别的 js 里有没有这个画面：name(…)、name: …、'name': …、X.name = …、简写 name, 都算。"""
    return re.search(rf'(?<![\w$]){re.escape(name)}[\'"]?\s*(?:[(:,}}=]|$)', js, re.M) is not None


ACCEPT = {'大时刻', '死画面', '起伏', '硬切', '接着演', '歌词上屏', '上屏时间', '字号', '歌词版面', '歌词交接'}   # 可以由用户同意留着的 ✗；闪和抖不给开关


def accepted(C, sg):
    """cues.json 的 accept（用户明确同意留着的 ✗）→ ok(项目, t0, t1)：返回理由，没同意返回 None。写了 at 只认那一处（前后各 0.5 秒），没写认整项。"""
    rows = [(a.get('item'), None if a.get('at') is None else sg.ref(a['at']), a.get('why', '')) for a in C.get('accept') or [] if a.get('item') in ACCEPT and a.get('why')]
    def ok(item, t0=None, t1=None):
        for it, at, why in rows:
            if it == item and (at is None or (t0 is not None and t0 - .5 <= at <= (t0 if t1 is None else t1) + .5)): return why
    return ok


def suspect_lines(lines):
    """逐字时间可疑的句子：[(句, [原因…])]。中日韩逐字查，其他语言逐词查（同一个词里的字母本来就挤在一起）。"""
    out = []
    for l in lines:
        us, ci = [], 0                                       # [(字或词, 开唱秒)]
        for w in l['text'].split():
            cs = l['chars'][ci:ci + len(w)]; ci += len(w)
            if any('\u3040' <= c <= '\u9fff' or '\uac00' <= c <= '\ud7af' for c in w):
                us += [(x['c'], x['t']) for x in cs if x['c'].isalnum()]
            elif cs:
                us.append((w, cs[0]['t']))
        if not us: continue
        why = [f'「{a[0]}{b[0]}」同一刻开唱' for a, b in zip(us, us[1:]) if b[1] - a[1] < 0.04]
        why += [f'「{b[0]}」前空了 {b[1] - a[1]:.2f} 秒' for a, b in zip(us, us[1:]) if b[1] - a[1] > 1.0]
        tail = l['sung_end'] - us[-1][1]
        if tail < 0.05: why.append(f'末字「{us[-1][0]}」没有时长（开唱 {us[-1][1]:.2f}，唱完 {l["sung_end"]:.2f}）')
        if tail > 4.0: why.append(f'末字「{us[-1][0]}」拖了 {tail:.1f} 秒')
        if why: out.append((l, why))
    return out


def timing_level(line, cues=None):
    """分句决定逐字权限。旧项目仍可使用原有强制对齐来源。"""
    cues = cues or {}
    status = line.get('timingStatus')
    source = line.get('timing', '')
    if status is None:
        if source.startswith('强制对齐'): status = 'forced'
        elif source.startswith(('LRC', '歌词自带逐字时间')): status = 'lrc'
    if 'sung_end' in line and not line['sung_end'] > line['t0']: return 'low'
    manual = line['n'] in cues.get('confirmedLines', []) or status == 'manual'
    if not manual and line['n'] in cues.get('confirmedStarts', []): return 'medium'
    if not manual and status == 'lrc': return 'medium'
    if not manual and (status != 'forced' or line.get('timingIssues')): return 'low'
    if not line.get('chars'): return 'low'
    chars = line['chars']
    if ''.join(c['c'] for c in chars) != re.sub(r'\s+', '', line['text']): return 'low'
    if any(type(c.get('t')) not in (int, float) or not math.isfinite(c['t']) for c in chars): return 'low'
    if any(a['t'] > b['t'] for a, b in zip(chars, chars[1:])): return 'low'
    if not manual and suspect_lines([line]): return 'low'
    return 'high'


class Song:
    def __init__(self, s, cues=None):
        self.cues = cues
        self.s = s
        self.db0 = min(range(len(s['downbeats'])), key=lambda i: abs(s['downbeats'][i] - s['first_downbeat'])) if s['downbeats'] else 0

    def bar_t(self, n, beat=1):
        s = self.s; i = self.db0 + n - 1
        t = s['downbeats'][i] if 0 <= i < len(s['downbeats']) else s['first_downbeat'] + (n - 1) * s['bar']
        if beat < 1: raise ValueError(f'小节内的拍号从 1 开始：bar{n}.{beat}')
        if beat != 1:
            bi = next((k for k, b in enumerate(s['beats']) if abs(b - t) < 0.03), None)
            t = s['beats'][bi + beat - 1] if bi is not None and bi + beat - 1 < len(s['beats']) else t + (beat - 1) * s['beat']
        return t

    def ref(self, r):
        if type(r) in (int, float):
            if not math.isfinite(r): raise ValueError('时间必须是有限数')
            return float(r)
        x = re.sub(r'\s+', '', str(r))
        m = re.match(r'^(bar-?\d+(?:\.\d+)?|line\d+(?:@[^+\-]+)?|beat\d+|end|start|-?\d*\.?\d+)((?:[+-]\d*\.?\d+(?:bar|b|s)?)*)$', x)
        if not m: raise ValueError(f'看不懂的时间「{r}」（写 bar9 / bar9.3 / line4 / line4@某个词 / line4@end / 12.5，可加 +0.5b / -0.1s）')
        base = m.group(1)
        if base.startswith('bar'):
            n, _, b = base[3:].partition('.'); t = self.bar_t(int(n), int(b) if b else 1)
        elif base.startswith('line'):
            ln, _, word = base[4:].partition('@')
            L = next((l for l in self.s['lines'] if l['n'] == int(ln)), None)
            if not L: raise ValueError(f'没有这一句：line{ln}')
            t = L['t0'] if not word else (L['sung_end'] if word == 'end' else self.word_t(L, word))
        elif base.startswith('beat'):
            n = int(base[4:])
            if not 1 <= n <= len(self.s['beats']): raise ValueError(f'没有这一拍：beat{n}')
            t = self.s['beats'][n - 1]
        elif base == 'end': t = self.s['dur']
        elif base == 'start': t = 0.0
        else: t = float(base)
        for o in re.findall(r'[+-]\d*\.?\d+(?:bar|b|s)?', m.group(2)):
            v = float(re.match(r'[+-]\d*\.?\d+', o).group(0))
            t += v * self.s['bar'] if o.endswith('bar') else v * self.s['beat'] if o.endswith('b') else v
        return t

    def word_t(self, L, word):
        if timing_level(L, self.cues) != 'high':
            raise ValueError(f'line{L["n"]}@{word} 需要高可信逐字时间，请改用句首或人工复核')
        txt = ''.join(c['c'] for c in L['chars']); k = txt.find(re.sub(r'\s+', '', word))
        if k < 0: raise ValueError(f'第 {L["n"]} 句「{L["text"]}」里没有「{word}」')
        return L['chars'][k]['t']

    def label(self, t):
        s = self.s; db = s['downbeats']
        i = max([k for k, d in enumerate(db) if d <= t + 0.03], default=None)
        if i is None: return f'bar0（{t:.2f}s）'
        b = i - self.db0 + 1; nb = len([x for x in s['beats'] if db[i] - 0.03 <= x <= t + 0.03])
        return f'bar{b}' + ('' if abs(t - db[i]) < 0.03 else f'.{max(1, nb)}') + f'（{t:.2f}s）'


def has_text(value):
    return isinstance(value, str) and bool(value.strip())


def board_errors(C, S, sg):
    """按段创作可关闭 board。逐句模式下，keys 还会传给 render.py lines。"""
    literal = C.get('literal', False)
    if not isinstance(literal, bool):
        yield 'literal 必须是布尔值'
    rows = C.get('board', [])
    if rows is False:
        if literal: yield 'literal: true 需要逐句 board，不能同时设置 board: false'
        return
    if not isinstance(rows, list):
        yield 'board 写逐句数组或 false'
        return
    lines = {line['n']: line for line in S['lines']}
    seen = set()
    for i, row in enumerate(rows, 1):
        n = row.get('line') if isinstance(row, dict) else None
        if not re.fullmatch(r'\d+', str(n)) or int(n) not in lines:
            yield f'board 第 {i} 条的 line 无效：{n}'
            continue
        n = int(n)
        tag = f'board line{n}'
        if n in seen: yield f'{tag} 重复'
        seen.add(n)
        for field in ('see', 'says', 'hit') if literal else ('see',):
            if not has_text(row.get(field)): yield f'{tag}：{field} 不能为空'
        keys = row.get('keys', [])
        if not isinstance(keys, list) or not all(map(has_text, keys)):
            yield f'{tag}：keys 写歌词原词数组'
            continue
        if literal and not keys: yield f'{tag}：literal 模式需要 keys'
        text = re.sub(r'\s+', '', lines[n]['text'])
        for key in keys:
            if re.sub(r'\s+', '', key) not in text:
                yield f'{tag}：keys 中的「{key}」不是本句原词'
                continue
            if timing_level(lines[n], C) != 'high': continue  # 原词仍可作分镜说明
            try: sg.ref(f'line{n}@{key}')
            except (ValueError, KeyError, IndexError) as exc: yield f'{tag}：keys 无法定位「{key}」：{exc}'
    for n, line in lines.items():
        if line['t0'] < S['dur'] - 0.3 and n not in seen:
            yield f'board 缺少 line{n}；按段创作可写 "board": false'


def main():
    root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
    S = json.loads((root / 'song.json').read_text(encoding='utf-8'))
    C = json.loads((root / 'cues.json').read_text(encoding='utf-8'))
    js = '\n'.join(f.read_text(encoding='utf-8') for f in sorted(root.glob('*.js')))
    sg = Song(S, C); dur = S['dur']; bar = S['bar']
    err, warn, ok = [], [], []
    X = lambda m: err.append(m); Wn = lambda m: warn.append(m)

    numbers = {line['n'] for line in S['lines']}
    for field in ('confirmedLines', 'confirmedStarts'):
        vals = C.get(field, [])
        if not isinstance(vals, list) or any(type(n) is not int or n not in numbers for n in vals):
            X(f'{field} 须为已核准的歌词编号数组')
            C[field] = []
    if set(C.get('confirmedLines', [])) & set(C.get('confirmedStarts', [])):
        X('同一句只能登记一种人工确认级别')
    levels = {'high': [], 'medium': [], 'low': []}
    for line in S['lines']:
        levels[timing_level(line, C)].append(f'line{line["n"]}')
    if levels['low']: X('时间可信度低，先听人声复核：' + '、'.join(levels['low']))
    if levels['medium']: Wn('仅按句上屏，跳过 char 事件：' + '、'.join(levels['medium']))

    # ---------- 用户同意的例外 ----------
    for a in C.get('accept') or []:
        if a.get('item') not in ACCEPT: X(f'accept：没有「{a.get("item")}」这一项（{" ".join(sorted(ACCEPT))}；闪和抖不给开关）')
        elif len(a.get('why', '')) < 4: X(f'accept「{a["item"]}」：why 写用户哪天、怎么说的')
        try: a.get('at') is None or sg.ref(a['at'])
        except Exception as e: X(f'accept「{a.get("item")}」：{e}')

    # ---------- 立意与分镜 ----------
    for field in ('concept', 'story'):
        if not has_text(C.get(field)): X(f'{field} 不能为空')
    err.extend(board_errors(C, S, sg))

    # ---------- 镜头 ----------
    shots = C.get('shots', [])
    if not isinstance(shots, list) or not shots:
        X('shots 必须是非空数组')
        shots = []
    rs = []
    for i, sh in enumerate(shots):
        try: t0 = max(0.0, sg.ref(sh['at']))
        except Exception as e: X(f'镜头 {i + 1}：{e}'); continue
        rs.append((t0, sh))
    rs.sort(key=lambda x: x[0])
    if rs and rs[0][0] > 0.01: X(f'第一个镜头要从 0 秒开始（现在从 {rs[0][0]:.2f} 秒）')
    ids = set()
    for k, (t0, sh) in enumerate(rs):
        sid = sh.get('id', f's{k + 1}')
        if sh.get('blender'):
            if 'id' not in sh: X(f'镜头 {k + 1}：Blender 镜头需要显式稳定 id')
            if sh['blender'] not in ENGINE: X(f'镜头 {k + 1}：blender 写 eevee 或 cycles')
        try:
            key = unicodedata.normalize('NFC', safe(sid)).casefold()
            if key in ids: X(f'镜头 {k + 1}：id 重复 {sid}（含大小写和自动编号）')
            ids.add(key)
            layers = sh.get('plateLayers', [])
            if not isinstance(layers, list): raise ValueError('plateLayers 要写数组')
            unique(layers)
        except ValueError as exc:
            X(f'镜头 {k + 1}：{exc}')
        t1 = rs[k + 1][0] if k + 1 < len(rs) else dur
        nm = sh.get('scene')
        if not has_text(nm):
            X(f'镜头 {k + 1}：scene 不能为空')
            continue
        tag = f'镜头 {k + 1}「{nm}」{sg.label(t0)}'
        if js and not has_scene(js, nm): X(f'{tag}：项目的 js 里没有画面 {nm}')
        if sh.get('match') and (sh['match'] not in ('action', 'gaze', 'emotion') or not has_text(sh.get('why'))):
            X(f'{tag}：match 写 action、gaze 或 emotion，并在 why 说明衔接理由')
        if t1 <= t0: X(f'{tag}：镜头时长必须大于 0，请查重复切点和片尾时间')
        full = sh.get('in', 'cut')
        if not has_text(full) or (full.split('-')[0] not in TRANS and not ('transitions' in js and has_scene(js, full))):
            X(f'{tag}：没有这种转场 {full}（{" ".join(sorted(TRANS))}，自定义转场放 MV.scene 的 transitions）')
        if k > 0 and 'in' not in sh and not sh.get('cont'):
            X(f'{tag}：请明确转场，直接切写 "in": "cut"，连续镜头写 "cont": true')
        if 'inDur' in sh and (type(sh['inDur']) not in (float, int) or sh['inDur'] <= 0):
            X(f'{tag}：inDur 须为正拍数，直接切请写 "in": "cut"')
    if rs:
        avg = dur / len(rs)
        ok.append(f'{len(rs)} 个镜头，平均 {avg:.1f} 秒（{avg / bar:.1f} 小节）')

    # ---------- 大时刻 ----------
    ms = []
    for i, m in enumerate(C.get('moments', [])):
        try: ms.append((sg.ref(m['at']), m))
        except Exception as e: X(f'大时刻 {i + 1}：{e}')
    big = [(t, m) for t, m in ms if m.get('big')]
    for t, m in ms:
        tag = f'大时刻「{m.get("name", "?")}」{sg.label(t)}'
        if not isinstance(m.get('fx', []), list):
            X(f'{tag}：fx 写特效数组')
            continue
        for spec in m.get('fx', []):
            f = spec.get('fx') if isinstance(spec, dict) else spec
            if not isinstance(f, str) or f not in FX: X(f'{tag}：没有这种特效 {f}（{" ".join(sorted(FX))}；不做整画面抖、闪）')

    if not C.get('look', {}).get('accent') and any(str(s_.get('in', '')).startswith('wipe') for _, s_ in rs):
        Wn('look.accent 没写：wipe 转场的色带用它，不写就是 #ffd400')

    # ---------- 歌词 ----------
    style = lambda L: lyric_style(C, rs, L)
    modes = set(); undecided = []; small = []
    for L in S['lines']:
        st = style(L); tag = f'line{L["n"]}'
        mode = st['mode']
        if not mode: undecided.append(tag); continue
        if not isinstance(mode, str) or mode not in MODES:
            X(f'{tag}：没有这种上屏方式 {mode}（{" ".join(sorted(MODES))}）')
            continue
        modes.add(mode)
        if st.get('sync', 'char') not in ('char', 'word', 'line'):
            X(f'{tag}：sync 写 char、word 或 line')
        if st.get('sync') == 'word' and 'words' in st:
            words = st['words']
            if (not isinstance(words, list) or not all(map(has_text, words)) or
                    re.sub(r'\s+', '', ''.join(words)) != re.sub(r'\s+', '', L['text'])):
                X(f'{tag}：words 按顺序分词，拼起来须与原文一致')
        if st.get('direction', 'horizontal') not in ('horizontal', 'vertical-rl', 'vertical-lr'):
            X(f'{tag}：direction 写 horizontal、vertical-rl 或 vertical-lr')
        if mode not in ('scene', 'none', 'stack', 'big'):
            px = SIZES.get(st['size']) if isinstance(st['size'], str) else st['size']
            if type(px) not in (int, float) or px <= 0: X(f'{tag}：size 写正数字号或 {" ".join(SIZES)}')
            elif px < 100 and not st.get('quiet'): small.append(tag)
    if undecided: X(f'{"、".join(undecided)}：上屏方式还没定，在 lyrics.default、shots[].lyrics 或 lyrics.lines 里写 mode')
    if small: Wn(f'{len(small)} 句歌词字号小于 100px（从 {small[0]} 起），按目标屏幕复核可读性')
    if 'scene' in modes and 'logLyric' not in js and 'drawLine' not in js:
        Wn('有歌词写了 mode: scene（自己画），但项目的 js 里没有调用 M.logLyric / M.drawLine：审片会以为这句没上屏')

    # ---------- 字体 ----------
    try: fl = json.loads((root / 'fonts' / 'fonts.json').read_text(encoding='utf-8'))
    except Exception: fl = {}
    for k, used in (('font', bool(modes - {'none'})), ('titleFont', 'trace.title' in js)):
        f = C.get('look', {}).get(k)
        if f and (not has_text(f) or f not in fl): X(f'look.{k} = {f}：fonts/fonts.json 里没有这种字体')
        if used and not f: Wn(f'look.{k} 没写，请核对实际字体和字形覆盖')

    # ---------- 起伏 ----------
    arc = []
    points = C.get('arc', [])
    if not isinstance(points, list):
        X('arc 写 [时间, 强度] 的数组')
        points = []
    for i, point in enumerate(points, 1):
        if not isinstance(point, list) or len(point) != 2:
            X(f'arc 第 {i} 项写 [时间, 强度]')
            continue
        r, v = point
        if type(v) not in (int, float) or not 0 <= v <= 1:
            X(f'arc 第 {i} 项强度应为 0 到 1 的数值')
            continue
        try: arc.append((sg.ref(r), v))
        except Exception as e: X(f'arc：{e}')
    arc.sort()

    # ---------- 规则 ----------
    for r in C.get('rules', []):
        if r.get('on') not in EVENTS: X(f'rules：on 写 {r.get("on")}，只能是 {" ".join(sorted(EVENTS))}')
        if r.get('fx') not in FX: X(f'rules：没有这种特效 {r.get("fx")}（{" ".join(sorted(FX))}；不做整画面抖、闪）')
        try:
            span = sg.ref(r.get('to', 'end')) - sg.ref(r.get('from', 0))
            if span <= 0: X('rules：结束时间必须晚于开始时间')
        except Exception as e: X(f'rules：{e}')

    # ---------- 输出 ----------
    print(f'检查 {root.name}/cues.json  ·  {len(rs)} 镜头 · {len(ms)} 个时刻（big {len(big)}）· {len(S["lines"])} 句歌词')
    for m in ok: print('  ✓', m)
    for m in err: print('  ✗', m)
    for m in warn: print('  ⚠', m)
    (root / 'out').mkdir(exist_ok=True)
    result = dict(ok=not err, errors=err, warnings=warn, timing=levels, shots=len(rs))
    (root / 'out/cue_lint.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding='utf-8')
    if err: print(f'\n{len(err)} 个必须改。改完再跑一遍。'); sys.exit(1)
    draw(root, S, sg, rs, ms, arc, style)
    print('\n通过 ✓' + (f'（还有 {len(warn)} 个提醒，过一遍）' if warn else '') + '。看一眼 out/cue_map.png，然后开始画。')


def draw(root, S, sg, rs, ms, arc, style):
    import matplotlib; matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    from matplotlib import font_manager
    for name in ['Microsoft YaHei', 'SimHei', 'Noto Sans CJK SC', 'PingFang SC']:
        if any(f.name == name for f in font_manager.fontManager.ttflist): plt.rcParams['font.family'] = name; break
    dur = S['dur']; env = S['env']; fps = env['fps']
    fig, ax = plt.subplots(figsize=(max(16, dur * 0.42), 6.2), dpi=110)
    fig.patch.set_facecolor('#16161a'); ax.set_facecolor('#1d1d22'); ax.tick_params(colors='#bbb')
    t = [i / fps for i in range(len(env['energy']))]
    ax.fill_between(t, 0, env['energy'], color='#e8c170', alpha=0.25, lw=0)
    for d in S['downbeats']:
        if 0 <= d <= dur: ax.axvline(d, color='#555', lw=0.6)
    for s in S['sections']:
        ax.text(s['t0'] + 0.05, 1.33, s['kind'], color='#aaa', fontsize=9)
        ax.axvline(s['t0'], color='#999', lw=1.5)
    cols = ['#3b6ea5', '#c0504d', '#4f9a6b', '#a0782a', '#7d5ba6', '#2f8f8f', '#b05f8f', '#8a8a8a']
    scn = {}
    for k, (t0, sh) in enumerate(rs):
        t1 = rs[k + 1][0] if k + 1 < len(rs) else dur
        c = cols[scn.setdefault(sh.get('scene'), len(scn)) % len(cols)]
        ax.add_patch(plt.Rectangle((t0, 1.05), t1 - t0, 0.2, color=c, alpha=0.85))
        ax.text(t0 + 0.05, 1.15, f'{sh.get("scene")}', color='#fff', fontsize=8, va='center', clip_on=True)
        if sh.get('in', 'cut') != 'cut': ax.text(t0, 1.27, sh['in'], color='#ffd34d', fontsize=7, ha='center')
    for L in S['lines']:
        st = style(L)
        ax.plot([L['t0'], L['sung_end']], [0.95, 0.95], color='#ffd34d' if L['hook'] else '#ddd', lw=3)
        ax.text(L['t0'], 0.88 - (L['n'] % 2) * 0.06, f'{st["mode"]}', color='#ffd34d' if L['hook'] else '#ccc', fontsize=7)
    for tm, m in ms:
        ax.plot([tm], [0.75], marker='*' if m.get('big') else 'o', color='#ff3b3b' if m.get('big') else '#ff9a3b', ms=16 if m.get('big') else 7)
        ax.text(tm, 0.66, m.get('name', ''), color='#ff8080', fontsize=8, ha='center')
    for c in S.get('big', []):
        ax.plot([c['t']], [0.58], marker='v', color='#6fd3ff', ms=8)
    if arc:
        ax.plot([a for a, _ in arc], [v * 0.5 for _, v in arc], color='#ff5fd2', lw=2, label='计划的起伏 arc（×0.5）')
    ax.set_ylim(0, 1.4); ax.set_xlim(0, dur); ax.set_yticks([])
    ax.set_title('卡点表：上排色块 = 镜头；黄线 = 歌词（金色 = 金句，下面写上屏方式）；红星 = big 大时刻；蓝三角 = 音乐上的大时刻候选；粉线 = 起伏', color='#eee', fontsize=10, loc='left')
    if arc: ax.legend(loc='lower right', fontsize=8, facecolor='#222', labelcolor='#ddd')
    (root / 'out').mkdir(exist_ok=True)
    fig.tight_layout(); fig.savefig(root / 'out' / 'cue_map.png', facecolor=fig.get_facecolor()); plt.close(fig)


if __name__ == '__main__':
    try:
        main()
    except Exception as exc:
        print(f'卡点检查运行错误：{exc}', file=sys.stderr)
        sys.exit(2)
