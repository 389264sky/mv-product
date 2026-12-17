"""核验实际视频和音轨。delivery_check.py <项目> [--draft | --master hevc|prores] [--4k] [--fps 60] [--segment 起帧-止帧-fps]"""
import argparse
from fractions import Fraction
import json
import hashlib
from pathlib import Path
import re
import shutil
import subprocess
import sys

import numpy as np


def digest(path):
    with Path(path).open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


def probe(path):
    cmd = [shutil.which('ffprobe') or 'ffprobe', '-v', 'error', '-show_streams', '-of', 'json', str(path)]
    return json.loads(subprocess.check_output(cmd, stderr=subprocess.PIPE))['streams']


def destination(root, segment=None):
    if segment and not re.fullmatch(r'-?\d+--?\d+-[1-9]\d*', segment):
        raise ValueError('分段名应为起帧-止帧-fps，例如 60-180-60')
    return root / 'out' / 'segments' / segment if segment else root / 'out'


def bounds(root, fps, segment=None):
    if segment:
        m = re.fullmatch(r'(-?\d+)-(-?\d+)-(\d+)', segment)
        if not m or int(m[3]) != fps or int(m[2]) <= int(m[1]):
            raise ValueError('分段范围或帧率与参数不符')
        return int(m[1]), int(m[2])
    song = json.loads((root / 'song.json').read_text(encoding='utf-8'))
    cues = root / 'cues.json'
    intro = (json.loads(cues.read_text(encoding='utf-8')).get('intro') or {}) if cues.exists() else {}
    start = -float(intro.get('dur') or 0) if intro.get('image') else 0
    return round(start * fps), round(song['dur'] * fps)


def decode(path, rate, channels, black=None):
    # 音频保持采样率、声道和浮点峰值。视频额外完整解码，避免只核对容器元数据。
    cmd = ['ffmpeg', '-nostdin', '-v', 'error', '-xerror', '-i', str(path)]
    if black is not None:
        cmd += ['-nostats', '-v', 'info', '-map', '0:v:0', '-vf', 'blackdetect=d=0:pic_th=1:pix_th=0.01', '-f', 'null', '-']
    cmd += ['-map', '0:a:0', '-ac', str(channels), '-ar', str(rate), '-f', 'f32le', '-']
    result = subprocess.run(cmd, capture_output=True, check=True)
    if black is not None:
        for start, end in re.findall(rb'black_start:([0-9.e+-]+) black_end:([0-9.e+-]+)', result.stderr):
            black.append((float(start), float(end)))
    return np.frombuffer(result.stdout, '<f4').reshape(-1, channels)


def audio_issues(signal, reference, rate, start, duration, full):
    """对齐后逐秒、逐声道比对。响度相近仍需波形相关，避免把错歌或错位当作正常。"""
    issues, warnings = [], []
    if not np.isfinite(signal).all():
        return ['音频包含非有限采样值'], []
    a = round(max(0, -start) * rate)
    b = round(max(0, start) * rate)
    n = min(len(reference) - b, len(signal) - a, round(duration * rate) - a)
    if a > rate * .05 and np.any(np.abs(signal[:a - round(.05 * rate)]) > .001):
        issues.append('片头预留静音中提前出现声音')
    if n <= 0:
        if full:
            issues.append('没有可用的歌曲音频')
        return issues, warnings
    active = False
    for i in range(0, n, rate):
        k = min(rate, n - i)
        x = reference[b+i:b+i+k].astype(float)
        y = signal[a+i:a+i+k].astype(float)
        xx = np.mean(x*x, axis=0)
        yy = np.mean(y*y, axis=0)
        if np.any(xx > 1e-9):
            active = True
        if k < rate * .05:
            continue
        t = (a+i) / rate
        if np.any((xx > 1e-8) & (yy < xx * 1e-4)):
            issues.append(f'{t:.2f}s 起音轨异常静音')
            break
        similarity = np.mean(x*y, axis=0) / np.sqrt(np.maximum(1e-25, xx * yy))
        if np.any((xx > 1e-7) & ((similarity < .7) | (yy > 2*xx) | (yy < .5*xx))):
            issues.append(f'{t:.2f}s 起与源音频不符，检查偏移、声道、增益或音源')
            break
    if full and not active:
        issues.append('整首歌曲静音，检查 audio.wav')
    # AAC 重建可能略超满刻度。区分孤立过峰和持续削波。
    over = np.abs(signal) >= .99995
    if np.any(over):
        if np.any(over[:-3] & over[1:-2] & over[2:-1] & over[3:]):
            warnings.append('连续至少 4 个采样达到满刻度，疑似削波，复核波形和源音频')
        else:
            warnings.append('存在满刻度采样，复核编码过峰')
    return issues, warnings


def validate(root, out, *, draft=False, master=None, uhd=False, fps=60, segment=None, name=None, files_info=None):
    """返回报告行与阻断项。正式发布前可传入同卷暂存目录。"""
    if draft:
        fps = 30
    begin, end = bounds(root, fps, segment)
    expected = (end - begin) / fps
    size = (960, 540) if draft else (3840, 2160) if uhd else (1920, 1080)
    report, errors = [], []
    cues = root / 'cues.json'
    intent = json.loads(cues.read_text(encoding='utf-8')).get('intentionalBlack') if cues.exists() else None
    source = root / 'audio.wav'
    source_info = next(s for s in probe(source) if s['codec_type'] == 'audio')
    rate, channels = int(source_info['sample_rate']), source_info['channels']
    reference = decode(source, rate, channels)
    files = [(name or ('mv_草稿.mp4' if draft else 'mv.mp4'), None)]
    if master:
        files.append(('mv_母版.mov', master))
    for filename, kind in files:
        path = out / filename
        problems = []
        if not path.is_file() or path.stat().st_size == 0:
            errors.append(f'{filename} 缺失或为空')
            continue
        try:
            streams = probe(path)
            videos = [s for s in streams if s['codec_type'] == 'video']
            audios = [s for s in streams if s['codec_type'] == 'audio']
            if len(videos) != 1 or len(audios) != 1:
                errors.append(f'{filename} 应有一条视频和一条音轨，实测 {len(videos)} / {len(audios)}')
                continue
            v, a = videos[0], audios[0]
            measured = (v['width'], v['height'])
            vf = float(Fraction(v['avg_frame_rate']))
            vd, ad = float(v['duration']), float(a['duration'])
            report.append(f'{filename} · {measured[0]}×{measured[1]} · {vf:.3f} fps · {vd:.3f}s / 音轨 {ad:.3f}s · {v["codec_name"]} {v["pix_fmt"]} / {a["codec_name"]}')
            if files_info is not None:
                files_info.append(dict(name=filename, sha256=digest(path), width=measured[0], height=measured[1],
                                       fps=vf, frames=int(v.get('nb_frames', 0)), duration=vd, audio_duration=ad,
                                       video_codec=v['codec_name'], pixel_format=v['pix_fmt'], audio_codec=a['codec_name'],
                                       sample_rate=int(a['sample_rate']), channels=a['channels']))
            if measured != size:
                problems.append(f'分辨率应为 {size[0]}×{size[1]}')
            if abs(vf - fps) > .05:
                problems.append(f'帧率应为 {fps}')
            if abs(vd - expected) > 1 / fps or abs(ad - expected) > max(.05, 1 / fps) or abs(vd - ad) > .05:
                problems.append(f'音画时长与计划 {expected:.3f}s 不符')
            if int(v.get('nb_frames', 0)) != end - begin:
                problems.append(f'视频帧数应为 {end - begin}')
            if max(abs(float(s.get('start_time', 0))) for s in (v, a)) > .025:
                problems.append('音视频轨起点偏移')
            if v.get('codec_name') != (kind or 'h264') or a.get('codec_name') != ('pcm_s24le' if kind else 'aac'):
                problems.append('音视频编码与目标不符')
            if kind and v.get('pix_fmt') != ('yuv420p10le' if kind == 'hevc' else 'yuv422p10le'):
                problems.append('母版位深或色度采样错误')
            if kind == 'prores' and v.get('profile') != 'HQ':
                problems.append('母版应为 ProRes HQ')
            if any(v.get(tag) != 'bt709' for tag in ('color_space', 'color_transfer', 'color_primaries')):
                problems.append('BT.709 色彩标记不完整')
            if int(a['sample_rate']) != rate or a['channels'] != channels:
                problems.append('音轨采样率或声道数与原始文件不符')
            black = []
            signal = decode(path, rate, channels, black=black)
            for lo, hi in black:
                if lo == 0 and hi >= vd - 1.01 / fps and not segment and not (isinstance(intent, str) and intent.strip()):
                    problems.append('全片黑屏，核对素材和渲染。仅有意纯黑作品可在 intentionalBlack 写明理由')
                elif hi - lo >= .2 or (lo == 0 and hi >= vd - 1.01 / fps):
                    report.append(f'⚠ {filename} {lo:.3f}–{hi:.3f}s 黑屏，复核是否有意')
            if files_info is not None: files_info[-1]['black'] = black
            if abs(len(signal) / rate - expected) > max(.05, 2048 / rate):
                problems.append('实际解码音频长度异常')
            defects, warnings = audio_issues(signal, reference, rate, begin / fps, expected, not segment)
            problems.extend(defects)
            report.extend(f'⚠ {filename} {w}' for w in warnings)
        except (KeyError, ValueError, ZeroDivisionError, subprocess.CalledProcessError) as exc:
            problems.append(f'探测或解码失败 {exc}')
        errors.extend(f'{filename} {p}' for p in problems)
    return report, errors


def write_report(out, suffix, report, errors, files):
    lines = report + (['✗ ' + error for error in errors] or ['✓ 文件验收通过，仍需人工审片'])
    stem = f'验收{suffix}'
    (out / f'{stem}.md').write_text('\n\n'.join(lines) + '\n', encoding='utf-8')
    result = dict(ok=not errors, errors=errors, warnings=[w for w in report if w.startswith('⚠')], files=files)
    (out / f'{stem}.json').write_text(json.dumps(result, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    return [f'{stem}.md', f'{stem}.json']


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('project', type=Path)
    parser.add_argument('--segment')
    parser.add_argument('--fps', type=int, default=60)
    parser.add_argument('--4k', dest='uhd', action='store_true')
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument('--draft', action='store_true')
    mode.add_argument('--master', choices=('hevc', 'prores'))
    args = vars(parser.parse_args())
    root = args.pop('project').resolve()
    if args['fps'] < 1:
        parser.error('fps 必须大于 0')
    out = destination(root, args['segment'])
    files = []
    report, errors = validate(root, out, files_info=files, **args)
    lines = report + (['✗ ' + error for error in errors] or ['✓ 文件验收通过，仍需人工审片'])
    print(*lines, sep='\n')
    out.mkdir(parents=True, exist_ok=True)
    write_report(out, '_草稿' if args['draft'] else '', report, errors, files)
    return int(bool(errors))


if __name__ == '__main__':
    try:
        sys.exit(main())
    except (OSError, ValueError, KeyError, StopIteration, subprocess.CalledProcessError) as e:
        print(f'文件验收无法运行 {e}', file=sys.stderr)
        sys.exit(2)
