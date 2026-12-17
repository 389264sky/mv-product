"""mv-director · Blender 镜头：卡点表里写了 "blender" 的镜头，由项目的 blender/build.py 建场景，导出 glTF 给 three.js 渲；需要真帧的镜头可由 Blender 渲，成片时当底图（M.plate）合进去。

在任何地方跑都行，第一个参数是项目文件夹（写法见 references/blender.md）：
  python -I blender.py <项目> glb                   导出 blender/scene.glb：three.js 用的素材（模型、烘好的光照、机位、动作）
  python -I blender.py <项目> stills line8 bar13    只渲这几刻的 Blender 原帧 → out/stills/b_t_*.png（定妆镜、看光影）
  python -I blender.py <项目> frames                渲变化或新增的 Blender 镜头 → out/blender/<镜头>/#####.png；之后 render.py video 自动合进去
  python -I blender.py <项目> frames --shots s3,s7  只重渲这几个镜头（其余镜头渲好的帧留着）
  python -I blender.py <项目> frames --resume       校验同任务断点或已发布帧，补缺帧，--force 强制整镜重渲
  python -I blender.py <项目> determinism           同一帧隔着别的帧渲两遍，像素必须一样

需要：blender 在 PATH（或设 MV_BLENDER 指到可执行文件）。Blender 的用户配置写在 <项目>/out/.blender，不碰 home。
"""
import hashlib, json, os, re, shutil, subprocess, sys, tempfile, unicodedata
from pathlib import Path

FPS = 60   # Blender 帧号 = round(t × 60)，跟 mv.js 的 M.plate 对上；成片 60 帧，草稿 30 帧取偶数帧
ENGINE = {'eevee': 'BLENDER_EEVEE', 'cycles': 'CYCLES'}


def span(shots, k, n):
    """镜头 k 在画面上出现的帧（含前后转场），两头各多 12 帧给 warp 留余量。"""
    s, nx = shots[k], shots[k + 1] if k + 1 < len(shots) else None
    t0 = s['t0'] - (s['td'] / 2 if s['in'] != 'cut' else 0)
    t1 = s['t1'] + (nx['td'] / 2 if nx and nx['in'] != 'cut' else 0)
    return max(0, round(t0 * FPS) - 12), min(n - 1, round(t1 * FPS) + 12)


def read(path, default=None):
    return json.loads(path.read_text(encoding='utf-8')) if path.exists() else default


def write(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile('w', encoding='utf-8', dir=path.parent, delete=False) as fp:
        json.dump(obj, fp, ensure_ascii=False)
    try:
        os.replace(fp.name, path)
    finally:
        Path(fp.name).unlink(missing_ok=True)


def safe(name):
    if not isinstance(name, str) or not re.fullmatch(r'[\w-][\w.-]*', name) or name.casefold() in {
            '_layers', '_meta', 'job.json', 'plates.json', '__proto__'} or name.endswith('.'):
        raise ValueError(f'无效的镜头或图层名称 {name!r}')
    return name


def unique(names):
    names = list(names)
    keys = [unicodedata.normalize('NFC', safe(s)).casefold() for s in names]
    if len(keys) != len(set(keys)):
        raise ValueError(f'镜头 id 或图层名称重复（含大小写）{names}')


def digest(obj):
    return hashlib.sha256(json.dumps(obj, sort_keys=True, separators=(',', ':')).encode()).hexdigest()


def sources(root, cues):
    """共享代码、模型、烘焙输入、时间表和合成配置。镜头私有参数单独算。"""
    files = [Path(__file__), root / 'song.json', root / 'mv/mv.js']
    for folder in ('blender', 'assets', 'out/bake'):
        files.extend(sorted(f for f in (root / folder).rglob('*') if f.is_file()
                            and '__pycache__' not in f.parts and f.name != '.DS_Store' and f != root / 'blender/scene.glb'))
    h = hashlib.sha256()
    for f in files:
        h.update((str(f.relative_to(root)) if f != Path(__file__) else 'blender.py').encode() + b'\0')
        with f.open('rb') as fp:
            h.update(hashlib.file_digest(fp, 'sha256').digest())
    timeline = [{k: s.get(k) for k in ('id', 'at', 'in', 'inDur')} for s in cues['shots']]
    return digest([h.hexdigest(), {k: v for k, v in cues.items() if k != 'shots'}, timeline, FPS])


def signatures(root, cues):
    base = sources(root, cues)
    rows = [s for s in cues['shots'] if s.get('blender')]
    unique(s.get('id') for s in rows)
    return {s['id']: digest([base, s]) for s in rows}


def layer_names(folder, expected=None):
    found = sorted(x.name for x in folder.iterdir() if x.is_dir() and not x.name.startswith('.'))
    layers = found if expected is None else expected
    if not isinstance(layers, list):
        raise ValueError(f'{folder.name} 的 plateLayers 要写数组')
    unique(layers)
    if found != sorted(layers):
        raise ValueError(f'{folder.name} 的附加层应为 {layers}，实际为 {found}')
    return sorted(layers)


def group(folder, frame, layers):
    name = f'{frame:05d}.png'
    return [folder / name] + [folder / ly / name for ly in layers]


def valid_group(paths, size, known=None):
    """已验证过的文件可以按内容签名复核。首次接收要同时验证 PNG 结构和像素。"""
    from PIL import Image
    h = hashlib.sha256()
    try:
        for f in paths:
            if f.is_symlink() or f.parent.is_symlink():
                return None
            with f.open('rb') as fp:
                h.update(hashlib.file_digest(fp, 'sha256').digest())
            if known is None:
                with f.open('rb') as fp:
                    fp.seek(-12, os.SEEK_END)
                    if fp.read() != b'\0\0\0\0IEND\xaeB`\x82': return None
                with Image.open(f) as im:
                    if im.format != 'PNG' or im.size != tuple(size): return None
                    im.verify()
                with Image.open(f) as im: im.load()
    except (OSError, ValueError, SyntaxError, EOFError, Image.DecompressionBombError):
        return None
    return h.hexdigest() if known is None or h.hexdigest() == known else None


def verify(folder, meta, layers):
    frames = list(range(meta['f0'], meta['f1'] + 1))
    want = {f'{n:05d}.png' for n in frames}
    if not frames or meta['f0'] < 0:
        raise ValueError(f'{folder.name} 帧区间无效')
    for d in [folder] + [folder / name for name in layers]:
        if d.is_symlink() or {p.name for p in d.glob('*.png')} != want:
            raise ValueError(f'{d} 帧区间不完整或有多余帧，应为 {frames[0]}–{frames[-1]}')
    size = (meta['width'], meta['height'])
    hashes = {}
    for n in frames:
        hashes[str(n)] = valid_group(group(folder, n, layers), size, meta.get('hashes', {}).get(str(n)))
        if not hashes[str(n)]: raise ValueError(f'{folder.name} 第 {n} 帧或附加层损坏、内容变动或分辨率不符 {size}')
    return frames, hashes


def require_runtime(root):
    if 'plateLayersByShot' not in (root / 'mv/mv.js').read_text(encoding='utf-8'):
        raise ValueError('新版分镜底图清单需要先用 skill 的 runtime/mv.js 更新项目 mv/mv.js')


def check_manifest(root):
    """在合成主进程启动前检查一次，避免每个 worker 再扫一遍。"""
    from PIL import Image
    root = Path(root)
    od = root / 'out/blender'
    pl = read(od / 'plates.json')
    if pl is None: return
    if not isinstance(pl, dict) or not pl: raise ValueError('底图清单为空或格式无效')
    cues = read(root / 'cues.json')
    ids = [k for k in pl if k not in ('_layers', '_meta')]
    unique(ids)
    declared = {s['id']: s for s in cues['shots'] if s.get('blender') and s.get('id')}
    layers = pl.get('_layers', [])
    meta = pl.get('_meta', {})
    if not ids or not isinstance(meta, dict) or set(meta) - set(ids):
        raise ValueError('底图清单缺少镜头或元数据不匹配')
    if isinstance(layers, dict):
        require_runtime(root)
        if set(layers) != set(ids): raise ValueError('分镜图层清单与镜头不一致')
    sigs = signatures(root, cues) if meta else {}
    for i in ids:
        if not isinstance(pl[i], list) or not pl[i] or i not in declared or not all(type(f) is int and f >= 0 for f in pl[i]):
            raise ValueError(f'底图 {i} 没有帧或不在当前 Blender 镜头中')
        names = layer_names(od / i, layers[i] if isinstance(layers, dict) else layers)
        m = meta.get(i)
        if m:
            if (not isinstance(m.get('config'), dict) or not isinstance(m.get('hashes'), dict)
                    or set(m['hashes']) != set(map(str, pl[i]))
                    or m.get('f0') != pl[i][0] or m.get('f1') != pl[i][-1]):
                raise ValueError(f'{i} 底图元数据不完整')
            if (m.get('fps') != FPS or m.get('config') != read(od / i / '.config.json')
                    or any(m.get(k) != m['config'][k] for k in ('width', 'height', 'version'))):
                raise ValueError(f'{i} 底图渲染配置与清单不符')
            if m.get('signature') != sigs.get(i) or m.get('engine') != declared[i]['blender']:
                raise ValueError(f'{i} 底图与当前制作输入不符，请重渲')
        else:  # 旧版 / Colab 清单没有来源签名，仍要检查所有图层和 PNG。
            with Image.open(group(od / i, pl[i][0], names)[0]) as im:
                m = dict(f0=pl[i][0], f1=pl[i][-1], width=im.width, height=im.height)
            print(f'⚠ {i} 旧版清单只能验证现有帧，不能核实制作输入。')
        if pl[i] != verify(od / i, m, names)[0]:
            raise ValueError(f'{i} 清单帧区间不完整')


def ranges(frames):
    spans = []
    for n in frames:
        if not spans or n != spans[-1][1] + 1: spans.append([n, n])
        else: spans[-1][1] = n
    return spans


def configure(root, job, version, resume=False, force=False, restore=None):
    """缓存按镜头和输入签名隔离。续渲只在暂存区工作，不写已发布目录。"""
    od = root / 'out/blender'
    pending = od / '.pending'
    if pending.is_symlink(): raise ValueError('暂存目录不能为符号链接')
    old = read(od / 'plates.json', {})
    sigs = signatures(root, job['cues'])
    rows = {s['id']: s for s in job['cues']['shots'] if s.get('blender')}
    restore_job = read(restore / 'job.json', {}) if restore else {}
    configs = {}
    for s in job['shots']:
        i = s['id']
        if i not in job['pick']: continue
        opts = dict(f0=s['f0'], f1=s['f1'], engine=s['blender'], signature=sigs[i], version=version, fps=FPS)
        expect = rows[i].get('plateLayers')
        if expect is not None:
            if not isinstance(expect, list): raise ValueError('plateLayers 要写数组')
            unique(expect)
        folder = pending / i
        live = od / i
        if folder.is_symlink() or live.is_symlink(): raise ValueError(f'{i} 目录不能为符号链接')
        meta = old.get('_meta', {}).get(i, {})
        matches = not force and all(meta.get(k) == v for k, v in opts.items())
        continuing = resume and read(folder / '.input.json') == opts
        if continuing or restore:
            matches = False
        if matches:
            try:
                names = layer_names(live, old['_layers'][i])
                if verify(live, meta, names)[0] == old[i]:
                    print(f'✓ {i} 输入和帧组均未变化')
                    continue
            except (ValueError, OSError, KeyError):
                pass
        if not continuing:
            if folder.exists():
                parked = Path(tempfile.mkdtemp(dir=pending)) / i
                folder.rename(parked)
            write(folder / '.input.json', opts)
        if any(p.is_symlink() for p in folder.rglob('*')): raise ValueError(f'{i} 暂存区含符号链接')
        cfg = read(folder / '.config.json')
        if resume and matches:
            cfg = meta['config']
            expect = old['_layers'][i]
        if restore:
            if restore_job.get('signatures', {}).get(i) != sigs[i]:
                raise ValueError(f'无法验证 {i} 回传帧的任务指纹')
            restored_cfg = read(restore / i / '.config.json')
            if cfg and restored_cfg != cfg: raise ValueError(f'{i} 本地和回传设置不同')
            cfg = restored_cfg
            if not cfg or cfg['version'] != version: raise ValueError(f'{i} 回传渲染设置缺失或版本不同')
            if expect is None: expect = layer_names(restore / i)
        missing = []
        layers = expect if expect is not None else layer_names(folder)
        for n in range(s['f0'], s['f1'] + 1):
            dest = group(folder, n, layers)
            if cfg and resume:
                size = cfg['width'], cfg['height']
                if valid_group(dest, size): continue
                src = restore / i if restore else live
                files = group(src, n, layers)
                known = meta.get('hashes', {}).get(str(n)) if matches and not restore else None
                if (matches or restore) and valid_group(files, size, known):
                    for source, target in zip(files, dest):
                        target.parent.mkdir(parents=True, exist_ok=True)
                        shutil.copy2(source, target)
                    continue
            missing.append(n)
        if cfg: write(folder / '.config.json', cfg)
        configs[i] = dict(options=opts, layers=expect, ranges=ranges(missing), previous=cfg)
    job['signatures'] = sigs
    return configs


def publish(root, job, configs):
    od = root / 'out/blender'
    old = read(od / 'plates.json', {})
    ids = {s['id'] for s in job['shots'] if s.get('blender')}
    pl = {k: v for k, v in old.items() if k in ids}
    old_layers = old.get('_layers', [])
    pl['_layers'] = {i: old_layers.get(i, []) if isinstance(old_layers, dict) else old_layers for i in pl}
    pl['_meta'] = {k: v for k, v in old.get('_meta', {}).items() if k in ids}
    for i, plan in configs.items():
        d = od / '.pending' / i
        cfg = read(d / '.config.json')
        if not cfg or cfg['version'] != plan['options']['version'] or (plan['previous'] and cfg != plan['previous']):
            raise ValueError(f'{i} 缺少渲染配置或配置已变化，需 --force 重做')
        names = layer_names(d, plan['layers'])
        meta = dict(plan['options'], config=cfg, width=cfg['width'], height=cfg['height'])
        pl[i], meta['hashes'] = verify(d, meta, names)
        pl['_layers'][i] = names
        pl['_meta'][i] = meta
    if signatures(root, read(root / 'cues.json')) != job['signatures']:
        raise ValueError('渲染期间输入已变化，保留旧帧，请重新运行')
    if pl == old and not configs: return
    backup = Path(tempfile.mkdtemp(prefix='.previous-', dir=od))
    moved = []
    try:
        if old and any((od / i).exists() for i in configs):
            shutil.copy2(od / 'plates.json', backup / 'plates.json')
        for i in configs:
            live, stage = od / i, od / '.pending' / i
            if live.exists(): live.rename(backup / i)
            moved.append((live, stage))
            stage.rename(live)
        write(od / 'plates.json', pl)
    except BaseException:
        for live, stage in reversed(moved):
            if live.exists(): live.rename(stage)
            if (backup / live.name).exists(): (backup / live.name).rename(live)
        raise
    if not any(backup.iterdir()): backup.rmdir()
    else: print(f'旧帧保留在 {backup.name}，核对成片后可清理。')


def compare(od, picks):
    import numpy as np
    from PIL import Image
    for i in picks:
        a, b = (np.asarray(Image.open(od / '.det' / i / f'{k}.png').convert('RGB'), np.int16) for k in 'ab')
        if a.shape != b.shape: raise ValueError(f'{i} 两次分辨率不同')
        diff = float((np.abs(a - b).max(2) > 24).mean())
        if diff > 0.0005: raise ValueError(f'✗ {i} 同一帧渲两遍 {diff * 100:.2f}% 像素不一致。检查随机种子和模拟烘焙。')
        print(f'✓ {i} 确定性通过')


def outer():
    import argparse
    sys.path.insert(0, str(Path(__file__).parent))   # -I 不把脚本目录放进 sys.path
    import render
    ap = argparse.ArgumentParser()
    ap.add_argument('project'); ap.add_argument('mode', choices=['glb', 'stills', 'frames', 'determinism'])
    ap.add_argument('times', nargs='*'); ap.add_argument('--shots')
    grp = ap.add_mutually_exclusive_group()
    grp.add_argument('--resume', action='store_true', help='验证并补全断点或已发布镜头的缺帧')
    grp.add_argument('--force', action='store_true', help='忽略已有缓存，完整重做选中镜头')
    ap.add_argument('--restore-from', type=Path, help='从同任务 Colab 暂存目录恢复，需带 job.json 和各镜 .config.json')
    a = ap.parse_args()
    if a.restore_from and a.force: ap.error('--restore-from 不能与 --force 同用')
    if a.mode != 'frames' and (a.resume or a.force or a.restore_from): ap.error('只可用于 frames')
    root = Path(a.project).resolve()
    if not (root / 'blender' / 'build.py').exists(): sys.exit('项目里没有 blender/build.py：写法见 references/blender.md')
    exe = os.environ.get('MV_BLENDER') or shutil.which('blender') or sys.exit('找不到 blender：装 Blender 并放进 PATH，或设 MV_BLENDER 指到可执行文件')
    if a.mode == 'stills' and not a.times: sys.exit('stills 后面写时刻：line8 bar13 12.5')
    if 'window.prep' not in (root / 'mv' / 'mv.js').read_text(encoding='utf-8'):
        sys.exit('项目的 mv/mv.js 是旧版、不认 Blender 底图：从 skill 的 runtime/mv.js 重拷')
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b, pg, _ = render.open_page(p, root, '&info')
        info = pg.evaluate('window.MV_INFO()')
        ts = [pg.evaluate('(r) => window.MV.M.ref(r)', x) if not x.replace('.', '', 1).isdigit() else float(x) for x in a.times]
        b.close()
    song = json.loads((root / 'song.json').read_text(encoding='utf-8'))
    n = max(1, int(song['dur'] * FPS + .5))
    shots = info['shots']
    for k, s in enumerate(shots): s['f0'], s['f1'] = span(shots, k, n)
    unique(s['id'] for s in shots)
    bl = [s for s in shots if s['blender']]
    if not bl: sys.exit('卡点表里没有写 "blender" 的镜头')
    for s in bl:
        if s['blender'] not in ENGINE: sys.exit(f'镜头 {s["id"]} 的 "blender" 写成了 {s["blender"]!r}：只能是 eevee 或 cycles')
    od = root / 'out' / 'blender'; od.mkdir(parents=True, exist_ok=True)
    pick = set(a.shots.split(',')) if a.shots else {s['id'] for s in bl}
    if pick - {s['id'] for s in bl}: sys.exit('--shots 里这些不是 Blender 镜头：' + '、'.join(sorted(pick - {s['id'] for s in bl})))
    stills = []
    for t in ts:
        s = next((s for s in bl if s['t0'] <= t < s['t1']), None)
        if not s: sys.exit(f'{t:.2f}s 不在任何 Blender 镜头里')
        stills.append({'shot': s['id'], 'f': round(t * FPS), 'out': str(root / 'out' / 'stills' / f'b_t_{t:07.3f}.png')})
    job = {'mode': a.mode, 'root': str(root), 'fps': FPS, 'frames': n, 'dur': song['dur'], 'song': song,
           'cues': json.loads((root / 'cues.json').read_text(encoding='utf-8')), 'shots': shots, 'moments': info['moments'],
           'pick': sorted(pick), 'stills': stills}
    env = {**os.environ, 'BLENDER_USER_RESOURCES': str(root / 'out' / '.blender')}
    configs = None
    if a.mode == 'frames':
        require_runtime(root)
        version = subprocess.check_output([exe, '--version'], env=env, text=True).splitlines()[0]
        configs = configure(root, job, version, a.resume or bool(a.restore_from), a.force, a.restore_from)
    else:
        job['signatures'] = signatures(root, job['cues'])
    write(od / 'job.json', job)
    if configs is None or any(c['ranges'] for c in configs.values()):
        jf = od / '.local-job.json'
        write(jf, dict(job, plans=configs))
        r = subprocess.run([exe, '-b', '--factory-startup', '--python-exit-code', '1', '--python', __file__, '--', str(jf)], env=env)
        if r.returncode: sys.exit(f'Blender 出错（退出码 {r.returncode}），保留旧帧。frames 可用 --resume 续渲。')
    if a.mode == 'frames':
        publish(root, job, configs)
        print('✓ 已验证镜头：' + '、'.join(job['pick']))
    elif a.mode == 'determinism':
        compare(od, job['pick'])
    elif a.mode == 'stills':
        print('出图：' + '  '.join(s['out'] for s in stills))
    else:
        print(f'导出：{root / "blender" / "scene.glb"}')


def inner(job):
    import importlib.util
    import bpy
    sys.dont_write_bytecode = True                              # 别在项目 blender/ 里留 __pycache__
    root, sc = Path(job['root']), bpy.context.scene
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)   # 出厂场景的方块、灯、相机
    r = sc.render
    r.fps, r.fps_base, r.resolution_x, r.resolution_y, r.resolution_percentage = FPS, 1, 3840, 2160, 100
    r.use_motion_blur, r.motion_blur_shutter = True, 0.5          # 半帧快门，跟 render.py 的运动模糊一样
    r.image_settings.file_format, r.image_settings.color_mode, r.image_settings.color_depth = 'PNG', 'RGB', '8'
    r.dither_intensity = 1                                        # 浏览器只吃 8 bit：靠抖动防渐变出色带
    sc.frame_start, sc.frame_end = 0, job['frames'] - 1
    cp = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA', 'METAL', 'HIP', 'ONEAPI'):     # 云上 NVIDIA（L4、T4）用 OPTIX / CUDA，Mac 用 METAL；都没有就 CPU
        try: cp.compute_device_type = kind; cp.get_devices()
        except TypeError: continue
        if any(d.type == kind for d in cp.devices):
            for d in cp.devices: d.use = d.type == kind
            sc.cycles.device = 'GPU'; break
    sc.cycles.samples, sc.cycles.use_denoising, sc.cycles.seed, sc.cycles.use_animated_seed = 256, True, 0, False
    sc.eevee.taa_render_samples = 128
    spec = importlib.util.spec_from_file_location('build', root / 'blender' / 'build.py')
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    m.build(job)                                                  # build.py 可以改上面任何默认值
    bpy.ops.ptcache.bake_all(bake=True)                           # 模拟先烘焙：帧和帧之间不靠渲染顺序
    unique(s['id'] for s in job['shots'])
    shots = {s['id']: s for s in job['shots']}
    plans = job.get('plans')
    od = root / 'out/blender'
    fallback = sc.camera

    def use(s):
        r.engine = ENGINE[s['blender']]
        cam = bpy.data.objects.get('cam_' + s['id']) or fallback
        if not cam: raise SystemExit(f'镜头 {s["id"]} 没有相机：build.py 里建一个叫 cam_{s["id"]} 的相机')
        sc.camera = cam

    def still(s, f, out):
        use(s); r.filepath = out; sc.frame_set(f)
        if bpy.ops.render.render(write_still=True) != {'FINISHED'}: raise RuntimeError(f'出图中断 {out}')

    if job['mode'] == 'glb':
        bpy.ops.export_scene.gltf(filepath=str(root / 'blender' / 'scene.glb'), export_format='GLB', export_cameras=True,
                                  export_lights=True, export_animations=True, export_animation_mode='SCENE')
    elif job['mode'] == 'stills':
        for x in job['stills']: still(shots[x['shot']], x['f'], x['out'])
    elif job['mode'] == 'determinism':
        for i in job['pick']:
            s = shots[i]
            mid = (s['f0'] + s['f1']) // 2
            for k, f in [('a', mid), ('x', s['f0']), ('b', mid)]:
                still(s, f, str(od / '.det' / i / f'{k}.png'))
    else:
        for i in job['pick']:
            s = shots[i]
            plan = plans.get(i) if plans is not None else {'ranges': [[s['f0'], s['f1']]]}
            if not plan or not plan['ranges']: continue
            use(s)
            out_dir = od / '.pending' / i if plans is not None else od / i
            r.filepath = str(out_dir / '#####')
            if r.image_settings.file_format != 'PNG' or r.fps != FPS or r.fps_base != 1:
                raise ValueError('底图需 PNG，帧率应为 60')
            cfg = dict(width=r.resolution_x * r.resolution_percentage // 100,
                       height=r.resolution_y * r.resolution_percentage // 100,
                       version='Blender ' + bpy.app.version_string, samples=sc.cycles.samples if r.engine == 'CYCLES' else sc.eevee.taa_render_samples,
                       blur=r.use_motion_blur, shutter=r.motion_blur_shutter, color=sc.view_settings.view_transform,
                       depth=r.image_settings.color_depth, mode=r.image_settings.color_mode)
            if plan.get('previous') and cfg != plan['previous']:
                raise ValueError(f'{i} 渲染设置变化，使用 --force 整镜重渲')
            write(out_dir / '.config.json', cfg)
            for start, end in plan['ranges']:
                sc.frame_start, sc.frame_end = start, end
                print(f'渲 {i}（{s["blender"]}）：第 {start}–{end} 帧', flush=True)
                res = bpy.ops.render.render(animation=True)
                if res != {'FINISHED'}: raise RuntimeError(f'{i} 渲染中断（{res}）')
                for f in range(start, end + 1):
                    for path in group(out_dir, f, plan.get('layers') or []):
                        if not path.is_file() or not path.stat().st_size: raise ValueError(f'缺帧 {path}')


if __name__ == '__main__':
    if '--' in sys.argv: inner(json.loads(Path(sys.argv[sys.argv.index('--') + 1]).read_text(encoding='utf-8')))
    else:
        try: outer()
        except (ValueError, OSError) as e: sys.exit(f'✗ Blender {e}')
