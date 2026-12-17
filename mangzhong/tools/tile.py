"""把几张原帧拼成一张看：tools/tile.py 输出.jpg 列数 图…（每格 640 宽，左上角印文件名里的秒数）"""
import sys, re
from PIL import Image, ImageDraw
out, cols, fs = sys.argv[1], int(sys.argv[2]), sys.argv[3:]
W = 640; ims = [Image.open(f).convert('RGB') for f in fs]; H = round(W * ims[0].height / ims[0].width)
rows = (len(ims) + cols - 1) // cols; sheet = Image.new('RGB', (cols * W, rows * H), (20, 20, 24)); d = ImageDraw.Draw(sheet)
for i, (f, im) in enumerate(zip(fs, ims)):
    x, y = i % cols * W, i // cols * H; sheet.paste(im.resize((W, H), Image.LANCZOS), (x, y))
    m = re.search(r't_(\d+\.\d+)', f); d.rectangle([x, y, x + 70, y + 18], fill=(0, 0, 0)); d.text((x + 4, y + 3), m.group(1) if m else f, fill=(255, 220, 140))
sheet.save(out, quality=88)
