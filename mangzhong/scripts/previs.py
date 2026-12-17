"""动态分镜和色彩脚本。直接读 song.json 与 cues.json，精细镜头代码完成前也能预演。"""
import argparse
from bisect import bisect_right
import json
from math import ceil
from pathlib import Path
import subprocess
import sys
import tempfile

from PIL import Image, ImageDraw, ImageFont, ImageStat, ImageOps

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
from cue_lint import Song

W, H = 640, 360
FONT = ImageFont.truetype(str(HERE.parent / 'fonts/NotoSansSC[wght].ttf'), 16)


def timeline(song, cues):
    grid = Song(song, cues)
    rows = sorted(((max(0, grid.ref(sh['at'])), sh) for sh in cues['shots']), key=lambda x: x[0])
    if not rows or rows[0][0] != 0:
        raise ValueError('先排好从 0 开始的 shots')
    ids = set()
    for i, (start, sh) in enumerate(rows):
        sid = sh.get('id') or f's{i+1}'
        end = rows[i+1][0] if i+1 < len(rows) else song['dur']
        if end <= start or sid in ids: raise ValueError(f'{sid} 重复或长度无效')
        ids.add(sid)
        yield start, end, sid, sh


def lerp(a, b, k):
    if isinstance(a, list):
        if not isinstance(b, list) or len(a) != len(b): raise ValueError('关键姿势维度不一致')
        return [lerp(x, y, k) for x, y in zip(a, b)]
    return a + (b-a)*k


def sample(keys, p):
    if not keys: raise ValueError('缺关键姿势')
    if p <= keys[0][0]: return keys[0][1:]
    for a, b in zip(keys, keys[1:]):
        if p <= b[0]: return lerp(a[1:], b[1:], (p-a[0])/(b[0]-a[0]))
    return keys[-1][1:]


# 头、颈、骨盆、两侧肘腕、两侧膝踝。单位为身高。
POSE = [[0,-.91],[0,-.8],[0,-.49],[-.13,-.63],[-.15,-.45],
        [.13,-.63],[.15,-.45],[-.08,-.24],[-.1,0],[.08,-.24],[.1,0]]


def panel(row, t):
    start, end, _, sh = row
    p = max(0., min(1., (t-start)/(end-start)))
    spec = sh.get('previs', {})
    im = Image.new('RGB', (W,H), spec.get('bg','#243047'))
    d = ImageDraw.Draw(im)
    cx, cy, zoom = sample(spec.get('camera', [[0,.5,.5,1]]), p)
    def xy(x,y): return round(W*(.5+(x-cx)*zoom)), round(H*(.5+(y-cy)*zoom))
    d.rectangle([0,max(0,min(H-1,xy(0,spec.get('horizon',.66))[1])),W,H],spec.get('ground','#465678'))
    for x, y, w, h, color in spec.get('blocks', []):
        d.rectangle([xy(x,y), xy(x+w,y+h)], fill=color)
    for actor in spec.get('actors', [{'keys':[[0,.5,.82,.62]]}]):
        x,y,height = sample(actor['keys'],p)
        pose = sample(actor.get('poses',[[0,*POSE]]),p)
        if len(pose)!=11: raise ValueError('姿势需要 11 个关节点')
        pts = [xy(x+dx*height*H/W,y+dy*height) for dx,dy in pose]
        color = actor.get('color','#f7d698')
        for chain in ((0,1,2),(4,3,1,5,6),(8,7,2,9,10)):
            d.line([pts[i] for i in chain],color,width=max(1,round(height*zoom*H*.042)),joint='curve')
        u,v=pts[0]
        r=max(1,height*zoom*H*.08)
        d.ellipse((u-r,v-r,u+r,v+r),color)
    return im


def animatic(root, song, cues, rows, fps, out):
    starts = [r[0] for r in rows]
    with tempfile.TemporaryDirectory(dir=out) as tmp:
        file = Path(tmp)/'animatic.mp4'
        cmd = ['ffmpeg','-v','error','-f','rawvideo','-pixel_format','rgb24','-video_size',f'{W}x{H}',
               '-framerate',str(fps),'-i','-','-i',str(root/'audio.wav'),'-map','0:v','-map','1:a',
               '-t',str(song['dur']),'-c:v','libx264','-pix_fmt','yuv420p','-c:a','aac','-movflags','+faststart',str(file)]
        with subprocess.Popen(cmd,stdin=subprocess.PIPE) as proc:
            for i in range(ceil(song['dur']*fps)):
                t=i/fps
                j=bisect_right(starts,t)-1
                row=rows[j]
                sh=row[3]
                image=panel(row,t)
                for k in (j,j+1):
                    if not 0 < k < len(rows): continue
                    tr = rows[k][3]
                    if tr.get('in','cut') == 'cut': continue
                    length=tr.get('inDur',1 if tr['in']=='fade' else .5)*song['beat']
                    a=(t-starts[k])/length+.5
                    if 0 < a < 1:
                        image=Image.blend(panel(rows[k-1],t),panel(rows[k],t),a)
                        break
                d=ImageDraw.Draw(image)
                d.rectangle((0,0,W,27),'#10151d')
                d.rectangle((0,H-30,W,H),'#10151d')
                d.text((8,1),f'{t:.2f}s    {row[2]}    {sh["scene"]}    {sh.get("in","cut")}',font=FONT)
                d.text((8,H-27),sh.get('why','')[:38],font=FONT)
                proc.stdin.write(image.tobytes())
        if proc.returncode: raise ValueError('动态分镜编码失败')
        file.replace(out/'animatic.mp4')
    print(out/'animatic.mp4')


def palette(image):
    im=image.convert('RGB').resize((160,90),Image.Resampling.BOX)
    q=im.quantize(colors=5)
    colors=q.getpalette()
    return dict(colors=[dict(hex='#%02x%02x%02x'%tuple(colors[i*3:i*3+3]),share=round(n/14400,4))
                        for n,i in sorted(q.getcolors(),reverse=True)],
                luma=round(ImageStat.Stat(im.convert('L')).mean[0]/255,3),
                saturation=round(ImageStat.Stat(im.convert('HSV')).mean[1]/255,3))


def contact(samples, out, name):
    records=[]
    for i,(label,image) in enumerate(samples):
        if not i%9:
            page=Image.new('RGB',(1440,1080),'#171b22')
            draw=ImageDraw.Draw(page)
        data=palette(image)
        records.append(dict(label=label,**data))
        x,y=(i%3)*480,(i%9//3)*360
        page.paste(ImageOps.pad(image.convert('RGB'),(464,261)),(x+8,y+8))
        draw.text((x+8,y+274),label[:45],font=FONT)
        draw.text((x+8,y+297),f'亮度 {data["luma"]:.2f}    饱和度 {data["saturation"]:.2f}',font=FONT)
        for c in data['colors']:
            width=round(464*c['share'])
            if width: draw.rectangle((x+8,y+325,x+7+width,y+348),fill=c['hex'])
            x+=width
        if i%9==8: page.save(out/f'{name}-{i//9+1}.jpg', quality=94)
    if not records: raise ValueError('没有可分析的画面')
    if len(records)%9: page.save(out/f'{name}-{i//9+1}.jpg', quality=94)
    for old in out.glob(name+'-*.jpg'):
        suffix=old.stem.split('-')[-1]
        if suffix.isdigit() and int(suffix)>ceil(len(records)/9): old.unlink()
    (out/f'{name}.json').write_text(json.dumps(records,ensure_ascii=False,indent=2),encoding='utf-8')
    print(name, len(records), '张，输出到', out)


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('project',type=Path)
    p.add_argument('mode',choices=['animatic','colors','compare'])
    p.add_argument('images',nargs='*',type=Path)
    p.add_argument('--fps',type=int,choices=range(1,61),default=12)
    p.add_argument('--rough',action='store_true')
    a=p.parse_args()
    out=a.project/'out/previs'
    out.mkdir(exist_ok=True,parents=True)
    if a.mode=='compare':
        return contact(((path.name,Image.open(path).convert('RGB')) for path in a.images),out,'compare')
    song,cues=[json.loads((a.project/file).read_text(encoding='utf-8')) for file in ('song.json','cues.json')]
    rows=list(timeline(song,cues))
    if a.mode=='animatic':
        return animatic(a.project,song,cues,rows,a.fps,out)
    def samples():
        for row in rows:
            t=min(song['dur']-.01,(row[0]+row[1])/2)
            path=a.project/'out/stills/每镜'/f't_{t:07.3f}.jpg'
            if not a.rough and not path.exists(): raise ValueError('先跑 render.py shots，或用 --rough 只看预演色彩')
            yield f'{row[2]}  {t:.2f}s',panel(row,t) if a.rough else Image.open(path).convert('RGB')
    contact(samples(),out,'rough' if a.rough else 'colors')


if __name__=='__main__':
    try: main()
    except (OSError, ValueError, KeyError, IndexError, BrokenPipeError) as exc:
        print('预演失败',exc,file=sys.stderr)
        sys.exit(2)
