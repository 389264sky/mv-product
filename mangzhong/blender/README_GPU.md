# 在 L4 / T4 上渲 Blender 底图（Linux，无头）

渲染器：EEVEE（保留人物的 MToon 卡通质感）。动画、几何都在 Mac 上从 three.js 烘好，GPU 机器只跑 Blender，不用浏览器。

## 1. 机器

- Linux x86_64，NVIDIA 驱动 ≥ 535（L4 要求 ≥ 525），装好驱动自带的 EGL（Ubuntu：`libnvidia-gl-<版本>`、`libegl1`）。
- Blender 5.3（和 Mac 上同一版）：从 blender.org 下 Linux 的 tar.xz 解开，比如 `/opt/blender-5.3/blender`。
- 系统自带的 python3 就行，不用装别的包。

自检（能出图就说明无头 EEVEE 可用）：

```
/opt/blender-5.3/blender -b --factory-startup --python-expr "import bpy; s=bpy.context.scene; s.render.engine='BLENDER_EEVEE'; s.render.filepath='eevee_test.png'; bpy.ops.render.render(write_still=True)"
```

报找不到显示、GL 上下文失败：先确认 `nvidia-smi` 正常、EGL 库装了；实在不行用 `xvfb-run -a` 包一层（会退到软件渲染，很慢，只用来排错）。

## 2. 代码和数据

代码从 GitHub 拉（私有仓库）；不进 git 的文件打成一个包，放在这个仓库的 Release `mangzhong-render-data` 里（约 435 MB）：
烘焙数据 `out/bake/`、`out/blender/job.json`、场景资产 `blender/assets/`、人物模型 `assets/vrm/heroine.vrm`、VRM 插件 `.codex/.cache/blender-addons/io_scene_vrm/`。

```
git clone https://github.com/389264sky/common-make-music-video.git && cd common-make-music-video
export GITHUB_TOKEN=...        # 能读这个私有仓库的 token；装了 gh 的话直接：gh release download mangzhong-render-data
A=$(curl -s -H "Authorization: Bearer $GITHUB_TOKEN" https://api.github.com/repos/389264sky/common-make-music-video/releases/tags/mangzhong-render-data | python3 -c "import json,sys; print(json.load(sys.stdin)['assets'][0]['url'])")
curl -L -H "Authorization: Bearer $GITHUB_TOKEN" -H "Accept: application/octet-stream" "$A" -o mangzhong-render-data.tar.gz
tar xzf mangzhong-render-data.tar.gz          # 在仓库根解开，文件各回原位
```

- 人物模型的许可不允许再分发：只放在这个私有仓库的 Release 里、只下到你自己的机器上；仓库要改公开，先删掉这个 Release。
- VRM 插件在包里，build.py 会在仓库根的 `.codex/.cache/blender-addons/` 找到它，不用设 `MV_VRM_ADDON_DIR`。

## 3. 渲

```
python3 mv-out/mangzhong/blender/gpu_render.py --blender /opt/blender-5.3/blender --list          # 看镜头和帧数
python3 mv-out/mangzhong/blender/gpu_render.py --blender /opt/blender-5.3/blender --shots s1,s2   # 渲这几镜
```

- 帧出在 `out/blender/<镜头>/#####.png`（帧号 = 秒 × 60），同名的 `c/`（人物颜色）子文件夹里各一张，都要拷回。每次渲一镜会先清掉这一镜的旧帧。
- 整片 15220 帧（转场重叠的帧两个镜头各渲一张）。Mac（M5）上约 10 秒一帧（植被几百万个随风位移的顶点 + 影子），L4 / T4 上会快一些，先渲一镜看每帧耗时再分机器。
- 多台机器：`--list` 看帧数，按帧数大致均分镜头，各渲各的。渲完把所有 `out/blender/<镜头>/` 拷回 Mac 的同一位置，跑一次 `gpu_render.py --index` 重写 `plates.json`。
- 改了 three.js 的镜头或 build.py：Mac 上重烘（`tools/bake.py`）、重导出（`tools/export_glb.py`），重新打包换掉 Release 里的包（BLENDER.md 第 4 节），云上重新下载解开，重渲改动的镜头。

## 4. 回到 Mac

帧和 `plates.json` 放回 `out/blender/` 以后，`render.py` 的出图、草稿、成片自动用这些底图：人物颜色、实体（建筑、道具、植被、纸莲灯）的光照取自底图；水、天、雾、粒子、星河、歌词仍由浏览器画，按深度合成。
