"""mv-director · 渲染：静帧、联系表、成片（多进程并行，60 帧，BT.709）。

在任何地方跑都行，第一个参数是项目文件夹（里面有 index.html、scene.js、song.json、cues.json、audio.wav）：
  python -I render.py <项目> stills bar9 bar13.3 line8 12.5     指定时刻的静帧 → out/stills/，再拼一张联系表
  python -I render.py <项目> review                             合并每镜、每小节、重点时刻和逐句取样，同一时刻只渲一次
  python -I render.py <项目> shots                              每个镜头正中一张 → out/stills/每镜.jpg（每格约 1000 宽，一页 6 镜）
  python -I render.py <项目> bars                               每小节一张（刚过小节头）→ out/stills/每小节.jpg
  python -I render.py <项目> moments                            每个大时刻前后 6 帧 → out/stills/大时刻.jpg
  python -I render.py <项目> strip line8 1.5                    从第 8 句开唱起 1.5 秒，等间隔 12 帧（--n 改帧数）→ out/stills/连拍.jpg（看动作、镜头运动顺不顺）
  python -I render.py <项目> lines                              每句歌词唱到关键词那一刻一张 → out/stills/逐句.jpg（对着歌词看演没演出来）
  python -I render.py <项目> lines --blind                      同上但不画歌词、标签只写第几句 → out/stills/逐句_盲审.jpg（给没参与制作的子 agent 盲审）
  python -I render.py <项目> determinism                        同一个 t 换个顺序再画一遍，像素必须一样（不一样 = 依赖了上一帧，并行渲染的分段交界会跳）
  python -I render.py <项目> video --draft                      草稿：960×540、30 帧，几分钟出来，用来审节奏
  python -I render.py <项目> video                              成片：1920×1080、60 帧、运动模糊（每帧 4 个子帧，--subframes 1 关掉）→ out/mv.mp4
  python -I render.py <项目> video --master hevc                成片外加母版 out/mv_母版.mov（hevc：10 bit H.265，上传平台用；prores：ProRes 422 HQ，进剪辑软件用；音轨都是无损 PCM）
有 out/blender/plates.json（blender.py frames 渲过）时，Blender 镜头自动用渲好的帧当底图（M.plate）。
出图模式加 --changed：联系表只拼上次出图后变了的帧（渲染是确定性的，没改的镜头不用重看）。
出图和成片一样按 2× 超采样渲、缩回 1920（没有运动模糊）。原帧在 out/stills/<图名>/t_*.jpg，每次出图删掉这次没出的旧帧；联系表长边超过 2000 就分页：<图名>_p1.jpg、_p2.jpg…
可选：--debug（画面顶上印 bar / 段落 / 镜头 / 大时刻，审片用，成片别加）  --workers N（默认按 CPU 和内存定：每进程约 1 GB，留 2 GB 给系统）  --from 秒 --to 秒

需要：Python 装了 playwright（python -m playwright install chromium 一次）、Pillow；ffmpeg 在 PATH。
"""
import argparse, base64, concurrent.futures as cf, functools, http.server, json, os, re, shutil, subprocess, sys, threading, time
from pathlib import Path
import hashlib
import platform
import tempfile
from urllib.parse import unquote, urlsplit
from uuid import uuid4

sys.path.insert(0, str(Path(__file__).parent))
import delivery_check
from delivery_check import digest
from cue_lint import timing_level

FF = shutil.which('ffmpeg') or sys.exit('找不到 ffmpeg：先装 ffmpeg 并放进 PATH（见 references/安装.md）')


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()


Quiet.extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript',
                        '.json': 'application/json', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.wav': 'audio/wav'}


def serve(root, browser=None):
    http.server.ThreadingHTTPServer.request_queue_size = 128   # 默认只排 5 个：几个渲染进程同时开页面、一页几十个文件，会被拒（ERR_CONNECTION_RESET）
    h = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(root)))
    threading.Thread(target=h.serve_forever, daemon=True).start()
    if browser:
        browser.on('disconnected', lambda _: threading.Thread(target=stop_server, args=(h,), daemon=True).start())
    return h.server_address[1]


def stop_server(h):
    h.shutdown()
    h.server_close()


def open_page(p, root, query, deps=None):
    args = ['--enable-gpu', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--js-flags=--max-old-space-size=8192']
    try:
        b = p.chromium.launch(channel='chrome', headless=True, args=args)
    except Exception:
        b = p.chromium.launch(headless=True, args=args)
    pg = b.new_page(viewport={'width': 1920, 'height': 1080}, device_scale_factor=1)
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    def on_console(m):
        url = (m.location or {}).get('url', '') if isinstance(m.location, dict) else ''
        if m.type == 'error' and 'favicon' not in url: errs.append(m.text + (f'（{url}）' if url else ''))
    pg.on('console', on_console)
    port = serve(root, b)
    if deps is not None:
        # 按块记录实际本地请求，包括运行库、异步资源、附加图层、字体及逐帧底图。
        def requested(req):
            u = urlsplit(req.url)
            if u.scheme in ('data', 'blob'): return
            if req.method != 'GET' or u.netloc != f'127.0.0.1:{port}':
                deps['unsafe'] = True
                return
            try:
                f = root / unquote(u.path).lstrip('/')
                rel = f.relative_to(root).as_posix()
                if f.resolve() != f or not f.is_file() or (rel.startswith('out/') and not rel.startswith('out/blender/')):
                    deps['unsafe'] = True
                    return
                if rel not in deps['files']: deps['files'][rel] = digest(f)
            except (ValueError, OSError):
                deps['unsafe'] = True
        pg.context.on('request', requested)
        pg.on('websocket', lambda _: deps.update(unsafe=True))
        pg.context.on('serviceworker', lambda _: deps.update(unsafe=True))
    if (Path(root) / 'out' / 'blender' / 'plates.json').exists(): query += '&plates'
    if not (Path(root) / 'glyphs.json').is_file(): query += '&noglyphs'
    pg.goto(f'http://127.0.0.1:{port}/index.html?render' + query)
    t0 = time.time()
    while True:
        st = pg.evaluate('[window.READY === true, window.MV_ERROR || null]')
        if st[1] or errs: b.close(); raise ValueError('页面出错了：\n' + (st[1] or '\n'.join(errs[:6])))
        if st[0]: break
        if time.time() - t0 > 300: b.close(); raise ValueError('等了 300 秒页面还没准备好（字体、图片太大？setup 卡住？）')
        time.sleep(0.15)
    return b, pg, errs


GRAB = """async ([t, q]) => { if (window.prep) await window.prep(t); const log = window.render(t); const c = document.getElementById('c');
  return [q === null ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', q), log, window.__mvCamera || {}]; }"""


def grab(pg, t, q=0.92):
    data, log, cameras = pg.evaluate(GRAB, [t, q])
    return base64.b64decode(data.split(',', 1)[1]), log, cameras


def still(pg, t):
    """出图的一帧：2× 超采样渲的画布缩回 1920，边缘和成片一样（项目钉住的旧版 mv.js 不认 scale=2，拿到的就是 1920，原样用）。"""
    import io
    from PIL import Image
    data, log, _ = grab(pg, t, 0.95)
    im = Image.open(io.BytesIO(data))
    if im.width > 1920:
        b = io.BytesIO(); im.resize((1920, 1080), Image.LANCZOS).save(b, 'JPEG', quality=93); data = b.getvalue()
    return data, log


MAXPX = 2000   # 查看大图时长边超过 2000 px 会整张缩小：联系表按这个尺寸分页，格子才不会被缩成缩略图


def sheet(items, out, cols=5, w=None, title=''):
    from PIL import Image, ImageDraw, ImageFont
    for old in out.parent.glob(f'{out.stem}*{out.suffix}'):   # 上次的联系表（单页或分页）先删，免得看到旧图
        if re.fullmatch(re.escape(out.stem) + r'(_p\d+)?', old.stem): old.unlink()
    if not items: return []
    w = w or (MAXPX - (cols - 1) * 6) // cols
    with Image.open(items[0][0]) as im0: h = round(w * im0.height / im0.width)
    top = 40 if title else 0
    NL = chr(10)
    lh = 30 if not any(NL in lab for _, lab in items) else 52     # 标签两行时留高一点
    per = cols * max(1, (MAXPX - top) // (h + lh))
    pages = [items[i:i + per] for i in range(0, len(items), per)]
    font = None
    for fp in [r'C:\Windows\Fonts\msyh.ttc', r'C:\Windows\Fonts\simhei.ttf', '/System/Library/Fonts/PingFang.ttc', '/System/Library/Fonts/Hiragino Sans GB.ttc', '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc']:
        if Path(fp).exists(): font = ImageFont.truetype(fp, 18); break
    outs = []
    for n, page in enumerate(pages, 1):
        rows = (len(page) + cols - 1) // cols
        S = Image.new('RGB', (cols * w + (cols - 1) * 6, top + rows * (h + lh)), (22, 22, 26))
        d = ImageDraw.Draw(S)
        if title: d.text((8, 8), title + (f'（第 {n}/{len(pages)} 页）' if len(pages) > 1 else ''), fill=(255, 220, 120), font=font)
        for i, (f, label) in enumerate(page):
            x, y = (i % cols) * (w + 6), top + (i // cols) * (h + lh)
            with Image.open(f) as im: S.paste(im.resize((w, h)), (x, y + lh - 2))   # 逐张开关：几百张全帧同时留在内存会 OOM
            for k, part in enumerate(label.split(NL)[:2]):
                while font and len(part) > 4 and d.textlength(part, font=font) > w - 8: part = part[:-2]
                d.text((x + 4, y + 3 + k * 23), part, fill=(240, 210, 140) if k == 0 else (190, 190, 200), font=font)
        o = out if len(pages) == 1 else out.with_name(f'{out.stem}_p{n}{out.suffix}')
        S.save(o, quality=88); outs.append(o)
        print('联系表', o)
    return outs


def changed_px(a, b):
    """两张帧有多少比例的像素明显不一样（和 determinism 同一个标准：差 24 级以上才算）。"""
    import io
    import numpy as np
    from PIL import Image
    if a == b: return 0.0
    A, B = (np.asarray(Image.open(io.BytesIO(x)).convert('RGB'), np.int16) for x in (a, b))
    return 1.0 if A.shape != B.shape else float((np.abs(A - B).max(2) > 24).mean())


def stills(root, times, labels, out_name, debug, cols=5, title='', blind=False, changed=False):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b, pg, errs = open_page(p, root, '&scale=2' + ('&nolyrics' if blind else '&debug' if debug else ''))
        items = make_sheet(root, pg, {}, times, labels, out_name, cols, title, blind, changed)
        b.close()
    if errs: raise ValueError('页面报错：' + ' | '.join(errs[:3]))
    return items


def make_sheet(root, pg, cache, times, labels, out_name, cols, title, blind, changed):
    # 缓存只在当前页面有效。普通、调试、盲审图不跨页面复用。
    od = root / 'out' / 'stills' / Path(out_name).stem; od.mkdir(parents=True, exist_ok=True)   # 每种图一个文件夹：原帧按时刻命名，混在一起会拿到别的图、旧版本的帧
    ts = pg.evaluate('''rs => {const end = window.MV_INFO().dur - 0.001; return rs.map(r => typeof r === "string"
        ? Math.min(end, window.MV.M.ref(r)) : r)}''', times)
    items, leaked, new = [], set(), set()
    for t, lab in zip(ts, labels):
        if t in cache:
            data = cache[t].read_bytes()
        else:
            data, log = still(pg, float(t))
            if blind: leaked.update(e['n'] for e in log)
        f = od / f't_{float(t):07.3f}.jpg'
        old_data = f.read_bytes() if f.exists() else None
        if old_data != data:
            if old_data is None or changed_px(old_data, data) > 0: new.add(f)
            f.write_bytes(data)
        cache[t] = f
        items.append((f, lab or f'{t:.2f}s'))
    for old in set(od.glob('t_*.jpg')) - {f for f, _ in items}: old.unlink()   # 这次没出的时刻是旧帧
    print(f'上次出图后变了 {len(new)}/{len({f for f, _ in items})} 张')
    if changed:
        items = [x for x in items if x[0] in new]
        title = (title + ' · ' if title else '') + '只拼了上次出图后变了的帧'
    if leaked:   # 自动歌词在盲审时不画，还记到歌词 = scene.js 自己画了
        sys.exit(f'✗ 盲审图里还有歌词（line{"、line".join(map(str, sorted(leaked)))}）：scene.js 自己画歌词，没看 M.noLyrics。'
                 '在画歌词（连同译文、引句）的地方加 if (M.noLyrics) return，再重出')
    sheet(items, od.parent / out_name, cols=cols, title=title)
    return items


PNG = """async (t) => { if (window.prep) await window.prep(t); window.render(t); return document.getElementById('c').toDataURL('image/png'); }"""
DRAW = """async (t) => { if (window.prep) await window.prep(t); window.render(t); }"""   # 渲过 Blender 帧以后，每画一帧都要先读进那一刻的帧


def worker_count(n0, n1, workers=None, dsf=2):
    try: mem = os.sysconf('SC_PAGE_SIZE') * os.sysconf('SC_PHYS_PAGES') / 2 ** 30
    except (AttributeError, ValueError, OSError): mem = 64                    # Windows 没有 sysconf，不按内存限
    # 每个进程（Chrome + x264）实测：1080p 约 1.0 GB，2× 超采样约 1.2 GB；再给系统留 2 GB
    per = 1.25 if dsf > 1 else 1
    nw = max(1, min(workers or max(1, min(max(2, min(8, (os.cpu_count() or 4) // 3)), int((mem - 2) / per))), (n1 - n0) // 30 or 1))
    return nw


def worker_edges(n0, n1, workers):
    return [n0 + (n1 - n0) * k // workers for k in range(workers + 1)]


def risk_samples(info, fps=60, quick=False, edges=None):
    """覆盖镜头、切点两侧、转场边界、重点时刻及分段边缘。"""
    dur = info['dur']
    dt = 1 / fps
    points = {0, dur, dur * .5}
    for sh in info['shots']:
        points.add((sh['t0'] + sh['t1']) / 2)
        if sh['t0'] > 0:
            points.update((sh['t0'] - dt, sh['t0'], sh['t0'] + dt))
            if sh.get('in') != 'cut':
                points.update(sh['t0'] + sign * sh.get('td', 0) / 2 for sign in (-1, 1))
    for moment in info.get('moments') or []:
        if moment.get('big'): points.add(moment['t'])
    start = edges[0] / fps if edges else 0
    end = edges[-1] / fps if edges else dur
    for frame in edges or []:
        points.update((frame / fps - dt, frame / fps, frame / fps + dt))
    first = round(start * fps)
    last = max(first, round(end * fps) - 1)
    times = sorted({min(last, max(first, round(t * fps))) / fps for t in points if start <= t <= end})
    if quick and len(times) > 9:
        times = [times[round(i * (len(times)-1) / 8)] for i in range(9)]
    return times


def determinism(root, song, quick=False, fps=60, options=None):
    """逐帧顺序与新页面乱序比较。暂存无损帧，避免长片把全部 RGB 数组留在内存。"""
    from playwright.sync_api import sync_playwright
    dur = song['dur']
    def shot(pg, t):
        return base64.b64decode(pg.evaluate(PNG, t).split(',', 1)[1])
    with sync_playwright() as p, tempfile.TemporaryDirectory() as folder:
        draft = bool(options and options.draft)
        fps = 30 if draft else fps
        dsf = 1 if not options else min(2, max(1, options.dsf))
        query = '&scale=0.5' if draft else '' if dsf == 1 else '&scale=2'
        b, pg, errs = open_page(p, root, query)
        info = pg.evaluate('window.MV_INFO()')
        lo, hi = delivery_check.bounds(root, fps)
        if options and vars(options)['from'] is not None: lo = round(vars(options)['from'] * fps)
        if options and options.to is not None: hi = round(options.to * fps)
        if hi <= lo: raise ValueError('确定性检查时间范围无效')
        workers = worker_count(lo, hi, options.workers if options else None, 1 if draft else dsf)
        edges = worker_edges(lo, hi, workers)
        if options and options.incremental:
            edges = sorted(set(edges) | set(cache_edges(info, lo, hi, fps)))
        ts = risk_samples(info, fps, quick, edges)
        for i, t in enumerate(ts):
            for k in (3, 2, 1): pg.evaluate(DRAW, max(lo / fps, t - k / fps))
            (Path(folder) / str(i)).write_bytes(shot(pg, t))
        b.close()
        b, pg, errs2 = open_page(p, root, query)
        bad = []
        for i in reversed(range(len(ts))):
            pg.evaluate(DRAW, (ts[i] * 0.61 + 0.17 * dur) % dur)
            diff = changed_px(shot(pg, ts[i]), (Path(folder) / str(i)).read_bytes())
            if diff > 0.0005: bad.append(f'{ts[i]:.2f}s（{diff * 100:.2f}% 像素不一样）')
        b.close()
    if errs or errs2: raise ValueError('页面报错：' + ' | '.join((errs + errs2)[:3]))
    if bad:
        sys.exit('✗ 不确定：' + '、'.join(reversed(bad)) + '\n同一个 t 画两遍不一样。查 scene.js：Math.random()、Date / performance.now()、'
                 '上一帧留下的状态（累加的变量、没清的画布）、CSS 动画、异步加载完得晚。真要用上一帧的状态就改用 M.sim。')
    print(f'✓ 确定：{len(ts)} 个时刻换个顺序重画，像素一致（{"、".join(f"{t:.2f}s" for t in ts)}）')


TAG = ',setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709'   # 只给 -color_* 参数时新版 ffmpeg 只写进 colorspace，原色和传输函数成了 unknown
COLOR = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv']
MASTER = {'hevc': ('yuv420p10le', ['-c:v', 'libx265', '-preset', 'medium', '-crf', '10', '-tag:v', 'hvc1', '-x265-params', 'log-level=error']),
          'prores': ('yuv422p10le', ['-c:v', 'prores_ks', '-profile:v', '3', '-vendor', 'apl0'])}


def worker(args):
    root, i0, i1, fps, query, seg, wid, crf, preset, vf, sub, master, draft = args[:13]
    cache = args[13] if len(args) > 13 else None
    deps = {'files': {}} if cache else None
    from playwright.sync_api import sync_playwright
    root = Path(root)
    # 成片保留 RGB 到最后一次缩放，避免 JPEG 色损和提前抽样色度。草稿 JPEG 是全范围 BT.601。
    source = 'in_color_matrix=bt601:' if draft else ''
    mb = ''
    if sub > 1:
        mb = f'format=gbrp16le,tmix=frames={sub},select=not(mod(n+1\\,{sub})),setpts=N/({fps}*TB),'
    end = lambda fmt: f'scale={vf}{source}in_range=pc:out_color_matrix=bt709:out_range=tv,format={fmt}' + TAG
    codec = 'mjpeg' if draft else 'png'
    cmd = [FF, '-y', '-v', 'error', '-f', 'image2pipe', '-framerate', str(fps * sub), '-c:v', codec, '-i', '-',
           '-vf', mb + end('yuv420p'), '-r', str(fps), '-c:v', 'libx264', '-preset', preset, '-crf', str(crf),
           '-g', str(fps * 2), *COLOR, seg]
    if master:   # 同一路帧再编一份母版（ffmpeg 一个输入多个输出，只解一次）
        cmd += ['-vf', mb + end(MASTER[master][0]), '-r', str(fps), *MASTER[master][1], *COLOR, str(Path(seg).with_name(Path(seg).stem + '_m.mov'))]
    logs = []
    with sync_playwright() as p:
        b, pg, errs = open_page(p, root, query, deps)
        if wid == 0:   # 一眼看出 WebGL 有没有用上显卡（SwiftShader = CPU 软件渲染，3D 会慢几十倍）
            gpu = pg.evaluate("(() => { const g = document.createElement('canvas').getContext('webgl2'); if (!g) return '无 WebGL2'; const e = g.getExtension('WEBGL_debug_renderer_info'); return g.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : g.RENDERER); })()")
            print(f'WebGL：{gpu}' + ('  ⚠ 软件渲染，没用上显卡' if 'SwiftShader' in gpu else ''), flush=True)
            if vf and pg.evaluate("document.getElementById('c').width") <= 1920:   # 项目钉住的旧版 mv.js 把 scale 卡在 1
                print('⚠ 项目的 mv/mv.js 是旧版、不认 scale=2，这次没有超采样；要超采样就从 skill 的 runtime/mv.js 重拷', flush=True)
        with subprocess.Popen(cmd, stdin=subprocess.PIPE) as ff:
            t0 = time.time(); last = t0
            cuts = ([0.0] + [s['t0'] for s in pg.evaluate('window.MV_INFO().shots')]) if sub > 1 else []
            for i in range(i0, i1):
                t = i / fps
                span = min([0.5 / fps] + [c - t for c in cuts if c > t + 1e-6])   # 半帧快门，不跨过切镜：硬切不会糊成半帧叠化
                for k in range(sub):
                    data, log, cameras = grab(pg, t + k * span / sub, 0.93 if draft else None)
                    ff.stdin.write(data)
                    if k == 0: logs.append((log, cameras))
                if time.time() - last > 15:
                    last = time.time(); print(f'  [进程{wid}] {i - i0}/{i1 - i0} 帧，{last - t0:.0f} 秒', flush=True)
                if errs: break
        b.close()
        if errs: return wid, None, '页面报错：' + ' | '.join(errs[:3])
    if ff.returncode: return wid, None, f'ffmpeg 编码失败（{ff.returncode}）'
    if cache and not deps.get('unsafe'):
        save_chunk(root, Path(seg), cache, deps['files'], logs, master)
    return wid, logs, None


def cache_edges(info, n0, n1, fps):
    edges = {n0, n1}
    for shot in info['shots']:
        half = shot.get('td', 0) / 2 if shot.get('in') != 'cut' else 0
        for t in (shot['t0'] - half, shot['t0'] + half):
            i = round(t * fps)
            if n0 < i < n1: edges.add(i)
    return sorted(edges)


def cache_prefix(root, query, options):
    # 重新打开本地页面，检查环境变化与外部请求。全局程序和时间表按整文件签名。
    from playwright.sync_api import sync_playwright
    deps = {'files': {}}
    with sync_playwright() as p:
        b, pg, errs = open_page(p, root, query, deps)
        info = pg.evaluate('window.MV_INFO()')
        gpu = pg.evaluate("""() => {
            const gl=document.createElement('canvas').getContext('webgl2');
            if (!gl) return 'none';
            const ext=gl.getExtension('WEBGL_debug_renderer_info');
            return gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER)
        }""")
        browser = b.version
        b.close()
    if errs: raise ValueError(str(errs[:3]))
    if deps.get('unsafe'): return None, info
    for name in ['song.json', 'cues.json', 'scene.js', 'audio.wav', 'index.html']:
        deps['files'][name] = digest(root / name)
    identity = [query, options, deps, platform.platform(), platform.node(), browser, gpu,
                digest(__file__), digest(FF), subprocess.check_output([FF, '-version']).decode()]
    return hashlib.sha256(json.dumps(identity, sort_keys=True).encode()).hexdigest(), info


def valid_files(root, files):
    for rel, expected in files.items():
        path = (root / rel).resolve()
        if path != root / rel or not path.is_relative_to(root) or not path.is_file() or digest(path) != expected:
            return False
    return bool(files)


def chunk_files(seg, master):
    return [seg, seg.with_name(seg.stem + '_m.mov')] if master else [seg]


def save_chunk(root, seg, cache, files, logs, master):
    if not valid_files(root, files): raise ValueError('渲染中途有输入发生变化，重新渲染')
    cache = Path(cache)
    cache.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=cache) as tmp:
        tmp = Path(tmp)
        for i, f in enumerate(chunk_files(seg, master)):
            os.link(f, tmp / str(i))
        (tmp / 'log').write_text(json.dumps(logs))
        meta = {'files': files, 'outputs': {f.name: digest(f) for f in tmp.iterdir()}}
        (tmp / 'meta').write_text(json.dumps(meta))
        for f in tmp.iterdir():
            if f.name != 'meta': f.replace(cache / f.name)
        (tmp / 'meta').replace(cache / 'meta')


def reuse_chunk(root, seg, cache, master, count):
    try:
        meta = json.loads((cache / 'meta').read_text())
        targets = chunk_files(seg, master)
        if set(meta['outputs']) != {'log', *map(str, range(len(targets)))}: return None
        if not valid_files(root, meta['files']) or not valid_files(cache, meta['outputs']): return None
        logs = json.loads((cache / 'log').read_text())
        if len(logs) != count: return None
        for i, target in enumerate(targets): os.link(cache / str(i), target)
        return logs
    except (OSError, ValueError, TypeError, KeyError):
        for f in chunk_files(seg, master): f.unlink(missing_ok=True)
        return None


def publish(stage, out, names, retire=()):
    """同卷替换。先备份完整旧组，若任何一步失败恢复已替换的文件。"""
    archive = out / 'versions' / (time.strftime('%Y%m%d-%H%M%S') + '-' + uuid4().hex[:8])
    old = [name for name in [*names, *retire] if (out / name).exists()]
    if old:
        archive.mkdir(parents=True)
        for name in old:
            os.link(out / name, archive / name)
    done = []
    try:
        for name in names:
            (stage / name).replace(out / name)
            done.append(name)
        for name in retire:
            if name in old:
                (out / name).unlink()
                done.append(name)
    except BaseException:
        for name in reversed(done):
            if name in old: (archive / name).replace(out / name)
            else: (out / name).unlink(missing_ok=True)
        raise
    if old: print('旧版保存在', archive)


def video(root, a):
    fps = 30 if a.draft else a.fps
    if fps <= 0 or (a.uhd and (a.draft or a.dsf < 2)) or (a.master and a.draft):
        raise ValueError('检查 --fps、--4k、--dsf、--draft、--master 的组合')
    if a.out and (Path(a.out).name != a.out or not a.out.endswith('.mp4') or a.out.lower() in ('mv.mp4', 'mv_草稿.mp4') or re.fullmatch(r'seg[0-9]+[.]mp4', a.out)):
        raise ValueError('--out 用独立的 mp4 文件名，默认文件名留给正式输出')
    if a.debug and not (a.out or a.draft or a.to is not None or vars(a)['from'] is not None):
        raise ValueError('调试输出请加 --out 文件名或指定分段范围')
    dsf = 1 if a.draft else min(2, max(1, a.dsf))
    vf = '' if dsf == 1 or a.uhd else '1920:1080:flags=lanczos:'
    sub = 1 if a.draft else max(1, a.subframes)
    start, end = delivery_check.bounds(root, fps)
    n0 = start if vars(a)['from'] is None else round(vars(a)['from'] * fps)
    n1 = end if a.to is None else round(a.to * fps)
    if not start <= n0 < n1 <= end: raise ValueError('分段超出项目时间或不足一帧')
    segment = f'{n0}-{n1}-{fps}' if vars(a)['from'] is not None or a.to is not None else None
    t_from, t_to = n0 / fps, n1 / fps
    nw = worker_count(n0, n1, a.workers, dsf)
    query = ('&scale=0.5' if a.draft else ('' if dsf == 1 else f'&scale={dsf:g}')) + ('&debug' if a.debug else '')
    od = delivery_check.destination(root, segment)
    od.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='.render-', dir=od) as staging:
        tmp = Path(staging)
        edges = worker_edges(n0, n1, nw)
        prefix = None
        if getattr(a, 'incremental', False):
            prefix, info = cache_prefix(root, query, [fps, sub, vf, a.draft, a.master])
            if prefix:
                edges = cache_edges(info, n0, n1, fps)
            else:
                print('⚠ 依赖无法核验，本轮不复用')
        jobs, logs = [], [None] * (len(edges) - 1)
        for k, (lo, hi) in enumerate(zip(edges, edges[1:])):
            seg = tmp / f'seg{k:05d}.mp4'
            cache = root / 'out' / '.chunks' / prefix / f'{lo}-{hi}' if prefix else None
            if cache:
                logs[k] = reuse_chunk(root, seg, cache, a.master, hi - lo)
                if logs[k] is not None: continue
            jobs.append((str(root), lo, hi, fps, query, str(seg), k, 22 if a.draft else 15,
                         'veryfast' if a.draft else 'medium', vf, sub, a.master, a.draft, cache))
        if prefix: print(f'复用 {len(logs) - len(jobs)}/{len(logs)} 个镜头或转场块')
        print(f'渲染 {t_from:.2f}–{t_to:.2f} 秒，{n1 - n0} 帧 · {fps} 帧/秒 · {"草稿 960×540" if a.draft else ("3840×2160（--4k：2× 画布原样输出）" if a.uhd and dsf > 1 else "1920×1080" + ("（2× 超采样：3840×2160 渲、缩回 1080p）" if dsf > 1 else ""))} · {nw} 个进程并行' + (f' · 运动模糊（每帧 {sub} 个子帧）' if sub > 1 else ''))
        T = time.time()
        if jobs:
            with cf.ProcessPoolExecutor(max_workers=min(nw, len(jobs))) as ex:
                for wid, lg, err in ex.map(worker, jobs):
                    if err: raise ValueError(f'进程 {wid} 失败：{err}')
                    logs[wid] = lg
        name = a.out or ('mv_草稿.mp4' if a.draft else 'mv.mp4')
        suffix = '_custom_' + Path(a.out).stem if a.out else '_草稿' if a.draft else ''
        names = [name]
        for is_master in range(1 + bool(a.master)):
            ext = '_m.mov' if is_master else '.mp4'
            lst = tmp / 'list.txt'
            lst.write_text(''.join(f"file 'seg{k:05d}{ext}'\nduration {(edges[k+1] - edges[k]) / fps:.9f}\n" for k in range(len(logs))))
            cmd = [FF, '-y', '-v', 'error', '-f', 'concat', '-safe', '1', '-i', str(lst)]
            if t_from < 0:
                rate = int(delivery_check.probe(root / 'audio.wav')[0]['sample_rate'])
                cmd += ['-i', str(root / 'audio.wav'), '-af', f'adelay={round(-t_from * rate)}S:all=1']
            else:
                cmd += ['-ss', f'{t_from:.9f}', '-i', str(root / 'audio.wav')]
            if is_master: names.append('mv_母版.mov')
            audio = ['pcm_s24le'] if is_master else ['aac', '-b:a', '256k']
            cmd += ['-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', *audio,
                    '-t', f'{(n1 - n0) / fps:.9f}', '-movflags', '+faststart', str(tmp / names[-1])]
            subprocess.run(cmd, check=True)
        flat = [x for lg in logs for x in lg]
        if len(flat) != n1 - n0: raise ValueError('日志帧数与计划不符')
        names.append(f'textlog{suffix}.json')
        (tmp / names[-1]).write_text(json.dumps({'fps': fps, 'from': t_from, 'frames': [x[0] for x in flat],
            'cameras': [x[1] for x in flat]}, ensure_ascii=False, separators=(',', ':')), encoding='utf-8')
        files = []
        report, errors = delivery_check.validate(root, tmp, files_info=files, draft=a.draft, master=a.master, uhd=a.uhd, fps=fps, segment=segment, name=name)
        print(*report, sep='\n')
        if errors:
            print(*('✗ ' + error for error in errors), sep='\n')
            return 1
        if a.out and a.master:
            names[1] = (tmp / names[1]).rename(tmp / f'{Path(name).stem}_母版.mov').name
            files[1]['name'] = names[1]
            report = [line.replace('mv_母版.mov', names[1]) for line in report]
        names.extend(delivery_check.write_report(tmp, suffix, report, errors, files))
        retire = [] if a.out else [f'审片{suffix}.md', f'审片{suffix}.json']
        if not a.draft and not a.master and not a.out: retire.append('mv_母版.mov')
        publish(tmp, od, names, retire)
    print(f'写好了 {od / name}（{t_to - t_from:.2f} 秒，用时 {time.time() - T:.0f} 秒）')
    if segment: print('分段审片参数 --segment=' + segment)


def mv_info(root):
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b, pg, _ = open_page(p, root, '')
        info = pg.evaluate('window.MV_INFO()'); b.close()
    return info


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('project'); ap.add_argument('mode', choices=['review', 'stills', 'strip', 'shots', 'bars', 'moments', 'lines', 'video', 'determinism'])
    ap.add_argument('times', nargs='*')
    ap.add_argument('--incremental', action='store_true', help='按镜头和转场范围复用已核验的本地渲染块')
    ap.add_argument('--quick', action='store_true', help='确定性快速抽查，完整交付仍需全检')
    ap.add_argument('--draft', action='store_true'); ap.add_argument('--debug', action='store_true')
    ap.add_argument('--blind', action='store_true', help='只配 lines：不画歌词，出 逐句_盲审.jpg')
    ap.add_argument('--changed', action='store_true', help='出图模式：联系表只拼上次出图后变了的帧')
    ap.add_argument('--fps', type=int, default=60); ap.add_argument('--workers', type=int)
    ap.add_argument('--dsf', type=float, default=2, help='成片超采样倍数（默认 2：3840×2160 渲染后 lanczos 降到 1080p；1 = 不超采样）。草稿不超采样')
    ap.add_argument('--4k', dest='uhd', action='store_true', help='只配成片：出 3840×2160（就是 2× 超采样的画布、不缩回 1080p；渲染时间差不多，编码慢些、文件约 4 倍）')
    ap.add_argument('--subframes', type=int, default=4, help='成片每帧渲几个子时刻、平均成运动模糊（半帧快门；1 = 不做）。草稿不做')
    ap.add_argument('--master', choices=['hevc', 'prores'], help='只配成片：再出一份母版 out/mv_母版.mov（hevc：10 bit H.265；prores：ProRes 422 HQ；音轨无损）')
    ap.add_argument('--n', type=int, default=12, help='只配 strip：出几帧')
    ap.add_argument('--from', type=float); ap.add_argument('--to', type=float); ap.add_argument('--out')
    a = ap.parse_args()
    if a.fps < 1 or (a.workers is not None and a.workers < 1): ap.error('--fps 和 --workers 必须大于零')
    root = Path(a.project).resolve()
    for need in ['index.html', 'scene.js', 'song.json', 'cues.json']:
        if not (root / need).exists(): raise ValueError(f'项目里缺 {need}：先跑 new_project.py，或检查第一个参数是不是项目文件夹')
    if (root / 'out/blender/plates.json').exists():
        from blender import check_manifest
        check_manifest(root)
    if a.mode == 'video' and not (root / 'audio.wav').exists():   # 本地补丁：别等所有帧渲完、合成音轨时才报缺
        raise ValueError('项目里缺 audio.wav：成片要把它混进视频。它是第 0 步（new_project.py）的产出、不进 git：运行 project.py <项目> restore-audio --song 原曲')
    if a.mode == 'video':
        status = video(root, a)
        if not status: update_progress(root)
        return status
    song = json.loads((root / 'song.json').read_text(encoding='utf-8'))
    if a.mode == 'determinism': return determinism(root, song, a.quick, a.fps, a)
    if a.mode == 'stills':
        if not a.times: ap.error('stills 后面写时刻：bar9 bar13.3 line8 12.5')
        ts = [x if not x.replace('.', '', 1).isdigit() else float(x) for x in a.times]
        stills(root, ts, [str(x) for x in a.times], '静帧.jpg', a.debug, cols=2, changed=a.changed)
    elif a.mode == 'strip':
        if len(a.times) != 2 or a.n < 2: ap.error('strip 后面写起点和秒数：strip line8 1.5（从第 8 句开唱起 1.5 秒，等间隔出 --n 帧）')
        step = float(a.times[1]) / (a.n - 1)
        stills(root, [f'{a.times[0]}+{k * step:.3f}s' for k in range(a.n)], [f'{a.times[0]} +{k * step:.2f}s' for k in range(a.n)], '连拍.jpg', a.debug, cols=4, changed=a.changed,
               title='连拍：同一段时间等间隔的帧。姿势过渡顺不顺、脚滑不滑、有没有跳帧、镜头起停硬不硬')
    else:
        review(root, song, a)
        if a.mode in ('review', 'shots'): update_progress(root)


def update_progress(root):
    try:
        from progress import refresh
        refresh(root)
    except Exception as exc:
        print(f'⚠ 渲染已成功，进度刷新失败，稍后运行 progress.py 核查。{exc}', file=sys.stderr)


def review(root, song, a):
    from playwright.sync_api import sync_playwright
    if a.blind and a.mode != 'lines': raise ValueError('--blind 只用于 lines')
    cues = json.loads((root / 'cues.json').read_text(encoding='utf-8'))
    modes = {'shots', 'bars', 'moments', 'lines'} if a.mode == 'review' else {a.mode}

    with sync_playwright() as p:
        b, pg, errs = open_page(p, root, '&scale=2' + ('&nolyrics' if a.blind else '&debug' if a.debug else ''))
        info = pg.evaluate('window.MV_INFO()')
        cache = {}
        for ts, labs, name, cols, title in review_sheets(song, cues, info, modes, a.blind):
            make_sheet(root, pg, cache, ts, labs, name, cols, title, a.blind, a.changed)
        b.close()
    if errs: raise ValueError('页面报错：' + ' | '.join(errs[:3]))


def review_sheets(song, cues, info, modes, blind):
    if 'shots' in modes:
        shots = info['shots']
        ts = [min(song['dur'] - 0.01, (s['t0'] + s['t1']) / 2) for s in shots]
        labs = [f'{s["id"]} · {s["scene"]}  {s["t0"]:.2f}–{s["t1"]:.2f}s' for s in shots]
        yield ts, labs, '每镜.jpg', 2, '每镜正中看构图、画风和人物，脸、手、材质、细线再看原帧'
    if 'lines' in modes:
        board = {int(b['line']): b for b in cues.get('board') or []}
        ts, labs = [], []
        # 从逐句切换到分段时，也清除上次生成的逐句联系表。
        lines = [] if cues.get('board') is False and 'shots' in modes else song['lines']
        for line in lines:
            n = line['n']
            if line['t0'] >= song['dur'] - 0.2: continue
            row = board.get(n, {})
            keys = row.get('keys') if timing_level(line, cues) == 'high' else []
            for key in keys or ['']:
                ts.append(f'line{n}' + (f'@{key}' if key else '') + '+0.25s')
                label = f'line{n}'
                if not blind:
                    label += f'「{line["text"]}」 {key or "开头"}'
                    if row.get('see'): label += chr(10) + row['see']
                labs.append(label)
        if blind:
            yield ts, labs, '逐句_盲审.jpg', 3, '按时间顺序观察故事和情绪的变化'
        else:
            yield ts, labs, '逐句.jpg', 3, '句首或关键词后 0.25 秒，结合前后镜头检查表达'
    if 'bars' in modes:
        ds = [d for d in song['downbeats'] if 0 <= d < song['dur']]
        ts = [min(d + 0.07, song['dur'] - 0.01) for d in ds]
        labs = [f'bar{round((d - song["first_downbeat"]) / song["bar"]) + 1}  {d:.2f}s' for d in ds]
        yield ts, labs, '每小节.jpg', 6, '结合乐句看构图、表演与节奏'
    if 'moments' in modes:
        offs = [-0.2, 0.0, 0.05, 0.15, 0.35, 0.7]
        ts, labs = [], []
        for m in info['moments'] or []:
            for o in offs:
                ts.append(max(0, min(song['dur'] - 0.01, m['t'] + o)))
                labs.append(f'{"★" if m["big"] else "·"}{m["name"]} {o:+.2f}s')
        yield ts, labs, '大时刻.jpg', len(offs), '每行一个时刻，检查前后的视觉变化与音乐关系'


if __name__ == '__main__':
    try:
        sys.exit(main())
    except Exception as e:
        print(f'渲染无法运行 {e}', file=sys.stderr)
        sys.exit(2)
