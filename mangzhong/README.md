# 《芒种》MV（可预览、可渲染的工程）

一支用网页画出来的 MV：`index.html` 逐帧画画面（three.js r170 + `@pixiv/three-vrm` 3.6.1，工笔重彩 × 3D 光影，全片 55 个镜头代码生成，支持纯浏览器渲染，也支持可选的 Blender EEVEE 光影底图混渲），`scripts/render.py` 把它渲成视频。

芒种，有「收」，亦有「种」：那一夜，她在江南古镇河埠头点起一盏纸莲灯，烧掉他的旧信。他进了山寺，全片从未露面，只留下白发带、竹斗笠、莲子、青伞、断线念珠、供桌长发与经卷。前世春雨古桥、苦海金莲、水田种莲、山寺长廊、万灯升空化成星河，天亮时桥下两盏灯并排漂远。歌词在画面右下角逐字亮起。

> **声明：本工程仅供个人学习和非商业使用，禁止任何商业用途**（包括但不限于出售、收费代做、用于广告或商业推广）。详见文末「署名与许可」。

> **角色模型前置说明（必读）**：原女主角 VRM 模型「轻装女角色」（作者 DuYang）授权禁止再分发，**未包含在本仓库中**。预览或渲染前，请自行准备一个 VRM 1.0 人形角色模型，放到 `assets/vrm/heroine.vrm`（该目录已在 `.gitignore` 中忽略，不会被提交）。

目录：[准备](#准备) → [预览](#预览带声音) → [渲染](#渲染) → [文件说明](#文件说明) → [署名与许可](#署名与许可)

## 准备

要装三样东西，并放入角色模型，才能预览和渲染：

1. **放置 VRM 角色模型**：准备一个 VRM 1.0 人形角色文件，保存为 `assets/vrm/heroine.vrm`。
2. **Python 3.10 以上**（[python.org](https://www.python.org/downloads/)）。
3. **Python 依赖**（playwright、pillow、numpy，版本在 `requirements.txt`）和渲染用的浏览器。在工程目录里跑：
   ```
   pip install -r requirements.txt
   python -m playwright install chromium
   ```
4. **ffmpeg**，装好后 `ffmpeg -version` 能打印版本号才算成。macOS：`brew install ffmpeg`；Windows：`winget install ffmpeg`；Linux：`sudo apt install ffmpeg`。

只想预览不渲染的话，有第 1、2 项就够。全片是 WebGL 画的，要用显卡，没有显卡的机器（比如云服务器）会很慢。

作者跑通的环境：macOS（Apple 芯片）+ 云端 Linux GPU（Blender EEVEE 混渲）。Windows 没有实测。

## 预览（带声音）

```
python scripts/preview.py .
```

打开打印出来的网址：空格播放，←→ 跳小节。预览默认按半分辨率画，渲出来是全分辨率。

## 渲染

> **本仓库不放视频**（1080P 成片约 597 MB，超过 GitHub 单文件 100 MB 上限）。装好上面的环境并放好 `assets/vrm/heroine.vrm` 后，在工程目录里运行：

```
python scripts/render.py . video --draft     # 草稿 960×540、30 帧 → out/mv_草稿.mp4
python scripts/render.py . video             # 成片 1920×1080、60 帧 → out/mv.mp4
python scripts/render.py . shots             # 每个镜头一张 → out/stills/
python scripts/render.py . stills 60         # 第 60 秒一张 → out/stills/
```

其他出图方式见 `scripts/render.py` 开头的说明。

### 可选：Blender EEVEE 光影混渲

默认直接跑 `scripts/render.py` 走纯 three.js 渲染即可成片。如果需要和作者最终版一致的 Blender EEVEE 实体漫反射光照与人物底图合成，可按 `BLENDER.md` 与 `blender/README_GPU.md` 的步骤，使用 `tools/bake.py`、`tools/export_glb.py`、`blender/build.py` 和 `blender/gpu_render.py` 烘焙导出并在 Blender 5.3（EEVEE）中渲染底图到 `out/blender/`，生成 `out/blender/plates.json` 后，`scripts/render.py` 会自动读取底图合成。

## 文件说明

- 画面与引擎：`core.js` 是公共渲染、后期、描边、雾效与底图合成；`vrm.js` 加载并驱动 VRM 骨骼、表情与弹簧骨；`world_river.js`、`world_sea.js`、`world_pond.js`、`world_temple.js` 搭建江南河湾、苦海、荷塘与山寺四个世界；`lantern3d.js`、`props.js`、`figure.js`、`stage.js`、`sheet.js`、`deflash.js` 为道具与辅助模块；`shots_seg1.js`、`shots_seg2.js`、`shots_seg3.js`、`shots_pond.js`、`shots_temple.js`、`shots_seg6.js`、`shots_todo.js` 是逐个镜头；`scene.js` 是入口与相机平滑；`title.js` 画片名线条字，`lyrics.js` 画右下角逐字擦亮歌词。
- `cues.json`：55 个镜头的时间表、分镜与歌词上屏配置（含片头卡 `assets/intro_card.jpg`）；拍点和逐字时间在 `song.json`（对齐过程与数据在 `align/`、`tools/realign.py`、`tools/fuse.py`）。
- `blender/` 与 `tools/`：可选的 Blender EEVEE 混渲脚本（`build.py`、`veg.py`、`gpu_render.py`、`README_GPU.md`）以及烘焙、导出、相机抖动检查等工具脚本；导出的 `.glb`/`.npz` 与 `out/bake/` 可随时重建，不进仓库。
- `lib/`：three.js r170 与 `@pixiv/three-vrm` 3.6.1。`stems/`：用 demucs 从原曲分出来的四轨，对拍点、对歌词时用的，预览和渲染用不到。
- `out/`：横竖封面（`cover_16x9.png`、`cover_3x4.png`、`cover_4x3.png`）、`发布文案.txt`、`cue_map.png` 与草稿审片记录。
- `plan.md`、`NOTES.md`、`BLENDER.md`、`feedback.json`：作者做这支 MV 时的设计、署名记录、Blender 混渲文档和逐条修改意见。

## 署名与许可

- **禁止商业用途**：本工程里作者自己的内容（画面与镜头设计、`cues.json`、Blender 构建脚本等）采用 CC BY-NC 4.0（署名-非商业性使用）许可，全文和说明见仓库根目录的 `LICENSE`。可以个人学习、修改，但要注明出处，且不得用于任何商业用途（出售、收费代做、广告或商业推广）；商用需作者书面同意。
- 下面几项是第三方的东西，按它们各自的许可来，不受上一条限制，也不因上一条而放宽：
  - `scripts/`、`mv/mv.js` 来自 mv-director，MIT 许可，见 `scripts/LICENSE`。
  - `lib/three-0.170.0*` 是 three.js r170，MIT 许可；`lib/three-vrm-3.6.1/` 是 `@pixiv/three-vrm` 3.6.1，MIT 许可（见 `lib/three-vrm-3.6.1/LICENSE`）。
  - 字体许可见 `fonts/字体授权.md` 和 `fonts/OFL_*.txt`（画面上用到的是站酷快乐体 ZCOOL KuaiLe，SIL OFL 1.1）。
  - 歌曲《芒种》词：假寐 / 米卡兽，曲：殇小谨，演唱：赵方婧，出品：音阙诗听，版权归原权利人。`audio.wav`、`stems/` 只供个人预览，不要公开发布。
  - 原人物模型「轻装女角色」by DuYang，授权仅限原作者本人个人非商用且禁止再分发，未纳入本仓库。
