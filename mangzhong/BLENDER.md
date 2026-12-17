# 芒种 · 搬到 Blender（EEVEE）：交接文档

> 新会话接手先读这一份，再读 plan.md 的「交接」和 feedback.json。所有命令都在仓库根或本文件夹（mv-out/mangzhong）里跑，Python 一律 `.venv/bin/python -I`。

## 1. 用户定下的事（不要再问）

- 2026-12-08：整片从 three.js 搬到 Blender，渲染器用 **EEVEE**（保留 VRM 人物的 MToon 卡通质感；Cycles 不支持 Shader to RGB，人物会变样）。
- 只写代码、在 Mac 上出少量原帧验证；整片由用户放到 **L4 / T4 云 GPU（Linux、无头）** 上渲，不在 Mac 上渲整片。
- 运镜要慢，不为卡点特意运镜（用户说看着晕）；预览里用户按 N 提的意见在 `feedback.json`，每轮先读、改完把 done 标 true、fix 写改法。
- 2026-12-09：Blender 效果更好的地方不用和 three.js 一致（比如全场阴影让长廊顶棚变暗）；和 three.js 并排比只用来找错（虚影、缺物体、位置不对）。
- 人物模型 `assets/vrm/heroine.vrm` 的许可不允许再分发：不进 git、不放公开处；改 `NOTES.md` 里的署名别删。
- 2026-12-09：云上从 GitHub 拉。不进 git 的渲染数据（烘焙、job.json、场景资产）和人物模型、VRM 插件打成一个包，放这个私有仓库的 Release `mangzhong-render-data`；
  模型仍不进 git 历史，仓库改公开前先删这个 Release。

## 2. 总体做法：分两段

1. **第一段（完成）**：人物（VRM）和实体（建筑、桥、台阶、树干、船、缸、佛像、道具）的**光**每帧由 Blender EEVEE 算；
   人物整个颜色在 Blender 里出（MToon），实体只出漫反射光照，浏览器拿 three.js 自己材质算的颜色去乘（2026-12-09 定，见第 6 节「底图」）：
   材质的程序化颜色（青苔、砖缝、木纹）、高光和金属反光、自发光（灯笼）、菲涅尔轮廓光都还是 three.js 的，不用逐个翻成 Blender 节点。
   水、天、雾、灯海、麦浪、柳条、草、粒子这些在着色器里按时间动的效果**留在 three.js**，按深度和底图合成。
   雾（aerial）、色调映射、调色、描边、景深、泛光仍由浏览器统一做，所以整体观感和现在的预览一致，变的是光影（阴影、遮蔽、点光源）。
2. **第二段（完成，2026-12-09）**：效果逐类搬进 Blender，每搬一类都和 three.js 版并排出图对比（`tools/cmp.py`）。分工照第一段：Blender 出光，three.js 出颜色。
   - **植被和灯**：麦、稻、草、柳条、远树、石榴叶、竹竿竹叶、田埂、荷叶荷花、彩带、幡、纸莲灯（主角灯和灯群）（core.js 的 `X.blVeg`），在 Blender 里有了几何、
     跟 three.js 一样随风摆、漂、长，进主图当实体：接收全场的影子（树、房子、人），会投影的影子跟着风动，替掉了第一段的静止投影替身。做法见第 6 节「植被」。
   - **雾（做过、撤掉了，见第 5 节）**：三种做法都出不来看得见的光束，反倒让片尾、雾桥这些最亮的几刻发灰；雾还是浏览器的 aerial。
   - **不搬**：水、天、粒子、星河、灯下的暖光片——着色器里的程式化效果和自发光，Blender 的光对它们没好处，搬过去只是逐行翻译，留在浏览器画。

## 3. 数据流和文件

```
three.js（时间、运镜、姿势、道具的唯一来源；Blender 里不手写关键帧、不手写秒数）
  ├─ tools/bake.py        逐帧（60 帧/秒）烘：相机（含平滑）、景深与后期参数、全局天色 uniform、灯、
  │                       会动的实体（只记变化）、人物（根、136 根骨骼世界矩阵 3×4、表情 morph、MToon 材质色）、
  │                       植被风摆用到的 uniform（vu，按物体）、捕获类植被的逐顶点位置（core.js 的 X.vcap）、变过的实例属性（灯的位置）
  │                       → out/bake/meta.json、<镜头>.json.gz、<镜头>_bones.npy、<镜头>_hasvrm.npy、<镜头>_vc.npz、<镜头>_ia.npz（整片约 10 分钟、470 MB）
  └─ tools/export_glb.py  四个世界里归 Blender 的实体导成 glb → blender/assets/<river|temple|sea|pond>.glb；
                          植被不走 glb：几何全部属性、索引、实例矩阵 → <世界>_veg.npz + 清单 <世界>_veg.json（约 10 秒）
Blender（blender/build.py，由 skill 的 scripts/blender.py 调 build(job)）
  导入 VRM + 四个 glb（每个世界一个集合），每镜一台相机 cam_<镜头> 和一套动作；逐帧回调按当前相机认出镜头，
  换上那一镜的动作、世界、人物显隐、点光源 → 底图两张（帧号 = 秒 × 60）：
    out/blender/<镜头>/#####.png    实体的漫反射光照
    out/blender/<镜头>/c/#####.png  人物颜色（plates.json 的 _layers 列出附加图层，mv.js 的 M.plate(id, 'c') 取）
浏览器（core.js 的 X.plateSwap）
  这一镜有底图时，主画面里：人物换成「按屏幕坐标取 c 层颜色」的材质；实体换成原材质的克隆加 MZ_PLATE
  （three.js 的漫反射和环境光换成「自己的颜色 × 主图光照」，其余照旧；每帧从原材质同步属性）。正反面跟原材质一样，深度照常写；
  其他东西照常画、照常被遮挡；倒影、阴影那几遍不换；后期 AO 关掉（Blender 已经算过）
```

| 文件 | 作用 |
|---|---|
| `core.js` | `X.mat` 给材质记 `name = key`、`userData.vertAnim`（顶点随时间动或在着色器里挪位置 → 留在 three.js）、`userData.colorCode`；`X.WORLDS / X.worldName / X.blNames`（物体名 = 世界:子节点序号路径:材质key，数序号时跳过人物）；`X.blSolid`（归 Blender 的实体）；`X.bake / X.bakeRec`（烘焙记录）；`X.plateSwap`（底图合成） |
| `scene.js` | 相机平滑（见第 6 节），和 Blender 无关但烘焙会带上它 |
| `vrm.js` | `V.at` 在 `X.dry` 时只摆姿势；`V.posedT` |
| `tools/bake.py` `tools/export_glb.py` | 见上 |
| `tools/bl_inventory.py` | 盘点各世界物体、材质 key、是否着色器动画 → out/bl_inventory.json |
| `blender/veg.py` | 植被（第二段）：three.js 噪声 h2/vn/fbm 的 numpy 照抄、照 GLSL 写法拼着色器节点的小工具（`E`、`sin`、`vec3`、`U`、`A`…）、各植被的风摆公式 `WIND`（和 three.js 的 vert 逐句对照）、`build_world` |
| `blender/build.py` | Blender 场景；文件头常数 `SUN_K=1、POINT_K=4π`（实测换算，不是手调）、`AMB_K`、`LA_N`、`PROBE_E`；`light_a_group` / `mtoon_lit` 是人物光照（见第 6 节） |
| `blender/gpu_render.py` `blender/README_GPU.md` | 云上不开浏览器、直接用 `out/blender/job.json` 渲；`--list`、`--shots`、`--index` |
| skill `scripts/blender.py`、`runtime/mv.js`（和本项目 `mv/mv.js`） | 已改：Cycles 设备按 OPTIX → CUDA → METAL 自动挑；frames 的清单写 `_layers`，mv.js 预读附加图层、`M.plate(id, 图层)` |
| `lib/three-0.170.0-addons/exporters/GLTFExporter.js` | three r170 的导出器（从 GitHub 取的原文件） |

## 4. 常用命令

```
# 改了 three.js 的镜头、物体、材质以后，必须重烘、重导出（物体名、动画都从这来）
cd mv-out/mangzhong
../../.venv/bin/python -I tools/bake.py .              # 整片约 10 分钟；只烘一段：tools/bake.py . 起秒 止秒（起止切在镜头中间时，那一镜不覆盖、会打印出来）
../../.venv/bin/python -I tools/export_glb.py .          # 实体 glb + 植被 npz，约 10 秒
# 出 Blender 原帧看（只建图里用到的那几镜，每张约 15–40 秒）
cd ../.. && .venv/bin/python -I .codex/skills/mv-director/scripts/blender.py mv-out/mangzhong stills 1.53 76.33
#   → mv-out/mangzhong/out/stills/b_t_<秒>.png；和 three.js 同一刻并排：tools/still.py 出 three 的图，tools/tile.py 拼
# 查相机抖动和猛动（读烘焙的每一帧）：tools/camshake.py . → out/camshake.json，列出超门槛的区间
# 渲一整镜底图（Mac 上约 10 秒一帧，植被搬进来前约 4.6 秒；只用来验证）
.venv/bin/python -I .codex/skills/mv-director/scripts/blender.py mv-out/mangzhong frames --shots s1
# 看带底图的合成：out/blender/plates.json 存在时 render.py / tools/still.py 自动用底图
# 交给云上（重烘、重导出之后）：在仓库根打包，换掉 Release mangzhong-render-data 里的包（网页上传，或用 API：token 用钥匙串里推送用的那个，经 curl -K - 传，别打印）
COPYFILE_DISABLE=1 tar -czf mv-out/mangzhong/out/mangzhong-render-data.tar.gz --exclude __pycache__ --exclude .DS_Store mv-out/mangzhong/out/bake mv-out/mangzhong/out/blender/job.json \
  mv-out/mangzhong/blender/assets mv-out/mangzhong/assets/vrm/heroine.vrm .codex/.cache/blender-addons/io_scene_vrm
```

- 现在 `out/blender/` 里有 s1 的 120 帧测试底图（2026-12-09 植被搬进 Blender 后重渲），清单改名成 `plates.s1-test.json`（这样预览仍是纯 three.js）；要看合成就复制成 `plates.json`，看完再挪开。
- 底图（frames 和 stills 出的 PNG）每个通道存的是 x/(1+x)，浏览器 core.js 解回 y/(1−y)；主图是光照不是颜色，看着像灰模。stills 的人物层在 `out/stills/c/<帧号>.png`。
- 和 three.js 同一刻对比：`tools/cmp.py 名字 时刻…`（在本文件夹跑）：渲原帧 → 拷成 `out/blender/<镜头>/` 和 `c/` → 临时 plates.json（含 `_layers`）→ still.py 出合成和纯 three.js → 拼成 `out/stills/<名字>_cmp.jpg`（左 three 右合成）→ 还原。
- `out/blender/job.json` 是 blender.py 每次跑时写的，云上渲靠它：交给用户前在 Mac 上跑一次 `blender.py ... stills <任一时刻>` 刷新。

## 5. 进度

已完成（2026-12-09）：

- [x] 整片 55 镜烘好（out/bake/，约 100 MB）；四个世界导成 glb（river 198 个实体、temple 331、sea 10、pond 40）。
- [x] build.py：VRM 骨骼 136/136 对上、两边静止姿势朝向一致；相机、骨骼（含头发弹簧）、表情、会动的实体、太阳、点光源、天色渐变、人物 MToon 材质逐帧调色。
- [x] s1 渲了 120 帧底图验证：姿势、头发、相机和 three.js 逐帧一致；合成后人物、台阶、树干来自底图，水、柳、芦苇、天、莲灯来自 three.js，遮挡正确。
- [x] 修过的坑：glb 里自定义属性和 NaN（导出时只留位置、法线、UV、顶点色）；缩放为 0 的实例分解出 NaN 旋转（换成极小缩放）；
      底图材质一律双面会让原来被剔掉的河岸背面挡住水面（改成跟原材质同面）。

- [x] 对光（2026-12-09）：人物在 0.25（只有月光）、1.53、76.33、121.86、153.45 五刻和 three.js 基本一致（脸、脖子像素差 ≤ 5/255）。做法见第 6 节「光」。
- [x] 材质（2026-12-09）：不翻节点材质，改成「Blender 出光照、three.js 出颜色」（第 2 节）。1.53、56.3、76.33、121.86、153.45 合成和纯 three.js
      整帧平均差 0.8–2.6/255，船、朱漆柱子、栏杆、灯笼、地砖、道具的金都对上；人物和实体分两张图后轮廓没有亮边。
      顺手修了 core.js 的老 bug：`m.userData.colorCode = …` 写在注释后面，从来没执行，导出 glb 的颜色粗估一直是白的（已重导）。
      还不一样的地方：121.86 长廊顶棚比 three.js 暗——three.js 太阳阴影只覆盖焦点周围 shadowR（9 米），远处的梁没阴影被低太阳照亮，Blender 全场有阴影；
      要原来的观感就给这类镜头补光，先问用户。
- [x] 植被投影（2026-12-09）：麦、草、柳条、芦苇、稻在 three.js 里本来就不投影（castShadow 关着），所以 Blender 接管漫反射后没有丢影子。
      three.js 里会投影、又不归 Blender 的只有 7 个：河边远树 rvTree（659 棵）、石榴叶 rvPomLeaf，寺里竹叶 tpBLeaf（9000 片）、竹竿 tpBam、两面幡 tpBan，荷塘树 rvTree。
      export_glb.py 把它们按实例矩阵摊平成静止网格（three.js 阴影那一遍用默认深度材质，不带风摆；实例矩阵各镜都一样，查过烘焙），标 shadow；
      build.py 设成只投影、不出镜、不进光照探针。让替身出镜对过位置，和 three.js 的竹子、树对齐。
      （第二段起这些植被本身搬进了 Blender，影子跟着风动，现在导出 0 个替身；替身的代码留着，给以后会投影、又不归 Blender 的东西用。）
- [x] 55 镜全能建（2026-12-09）：每镜中间一刻跑 tools/cmp.py（一个 Blender 进程连着建、连着渲），修了三个只在连着渲时或个别镜头才露出来的 bug：
      ① 换镜头时卸掉别的镜头的动作只恢复了位置、没恢复显隐 → 上一镜藏掉的柱子、墙在下一镜还藏着，浏览器取到后面东西的光照，成了半透明虚影（云上连渲也会中）；
      ② build.py 没用烘焙的实例矩阵 → 寺里灯笼（tpLan、tpBrass、tpTas、tpWoodL）、念珠、海上花瓣停在导出时的摆位；现在按实例给子物体打关键帧；
      ③ 人物双面材质看到背面时法线没翻（three-vrm 会翻）。
      剩下和 three.js 不一样的都是 Blender 更真的光影（用户说这种不用对齐）：长廊顶棚、大殿柱子下半截的影子，s54 低太阳从身后来、头发在衬衫上投的自影。
      没查到底的两件小事：s34（116.34）three.js 里花瓶上有几道细影，Blender 没有（实例、可见物体都逐个对过，不是缺东西，来源没找到）；
      `temple:57.*` 是导出之后才建的物体，不在 glb 里——查过整片烘焙，它一次都没露面，不用管。

第二段（2026-12-09 起）：

- [x] 雾里的光束：做了、比过 55 镜，撤掉了（代码都删了，雾还是浏览器的 aerial）。试过的三种：
      ① EEVEE 体积光直接加回画面：水下也算进去（水面一片白）、和 aerial 叠成一层白纱、黄昏迎着太阳亮到 7 倍；
      ② Blender 只量阴影比（两盏只照雾的探针太阳，R 带影子、G 不带，比值和散射角无关），aerial 的雾色乘它、雾加浓 1.6 倍：日出太阳低（s53、s55 只有 7°），
         贴地的雾整片在田埂房子树的影子里，晨雾整片变暗；只乘 aerial 里迎着太阳那团光晕、再只取阴影比的局部起伏（光束条纹）也一样——
      ③ 雾一加浓，片尾「芒种」后面那团光晕、雾里的桥洞亮处都被抹平发灰（206、181 秒），不加浓又看不出光束：片里柱子、树正好挡在镜头和太阳之间的镜头很少。
      真要光束：得逐镜手动加浓雾、只在那几镜开，先问用户。
- [x] 植被、灯（做法见第 2 节、第 6 节「植被」）：整片重烘、重导出；55 镜中间一刻对比见下。
      和 three.js 不一样的地方都是 Blender 的光影：43.71 石榴树下的彩带落在树影里、40.31 斗笠在麦子上的影子形状、129/130 殿里荷缸的花苞照不到夕阳（发灰）、194.43 衬衫偏蓝、
      88.04 金莲中心的点光源把旁边的灯照亮（泛光更大）、145.35 凋谢下垂的荷叶挤在一起更暗。几何（灯群旋臂、荷叶的位置形状）都和 three.js 对上了。
      55 镜中间一刻整帧平均差 < 3 的 44 镜，中位 1.46（第一段 48 镜、0.97）；确定性、歌词版面检查通过。s1 测试底图按最终场景重渲。
- [x] 第三轮意见与网格法线修补（2026-12-10）：
      修 `rvGround`（`world_river.js`）、`pdMound`（`world_pond.js`）、`TP.tassel`/`tasG`（`world_temple.js`）三角形绕序让法线朝外；删去陈旧 `out/blender/plates.json`。
      完成 `feedback.json` #18–#31 修复并标 `done: true`：`shots_pond.js` 在 `MZ.setup` 建 3D 莲秧（`pdShoot*`，纳入 `pond.glb`），`world_pond.js` / `blender/veg.py` 同步 `uRebirth` 四季因果重生波与 `PD.ribbonPts` 星河莲纹流带，`core.js` 去节拍扩大光圈并移除临时 `X.dbgCam`，`shots_seg2.js` 平滑 `inkEye` 坠泪运镜。
      重跑 `tools/export_glb.py .`（pond 120 实体）与 `tools/bake.py .` 全 55 镜（0–12959 帧，并修复 `bake.py` 转场变短时不覆盖的判定），已刷新 `out/blender/job.json` 供 Colab 渲染；`cue_lint.py`、`lyric_layout.py`、`camshake.py` 通过，未在本地跑 Blender（按用户计划留待 Colab 渲染）。
- [x] 第四轮意见 #32–#39 修复与全片重烘（2026-12-10）：
      `vrm.js` 修复 `V.mix` 对缺省 `hips` 的静止高度插值并重设 `bend.hips`，结合 `shots_seg1.js` 序幕地面/机位修正露出双足花鞋；`scene.js` 新增午夜雾霭转场 `seaMist` 接入 `cues.json` `s21 sea` 并平滑 `shots_seg2/3.js` 衔接；
      `shots_pond.js` 将 `s32 bloomSea` 改为恒速率指数拉远，实测指尖坐标实现 `s42 years` 等高无缝插秧交接，并将 `s43 seasons` 延至 2.25 秒非踩点渐变（`uRebirth` 羽化 36m 同步进 `world_pond.js` 与 `blender/veg.py`，`s44` `inDur` 设为 `1.5`）；
      `world_temple.js` 重塑古铜镀金大佛与透雕背光（无负缩放/翻转面）；`world_pond.js`/`shots_pond.js` 将 `s50 starRiver` 升级为午夜靛蓝多层星云、四股丝绸星河、八朵立体星莲星座与 S 形穿行灯群走廊。
      重跑 `tools/export_glb.py .`、`tools/bake.py .` 全 55 镜并刷新 `out/blender/job.json`（不跑本地 Blender，保持无 `plates.json`）；全部门禁通过。
- [x] 第五轮意见 #40–#44 修复与精准重烘（2026-12-10）：
      `world_sea.js` 与 `shots_seg3.js` 裁剪苦海小舟船舱内水面并抬高船底/站姿，消除船底渗海；`shots_pond.js` 为 `plantArm` 增加右手实触左掌取苗动作并保留 `s31 sprout` 左手余苗；
      `shots_temple.js` 与 `cues.json` 重构 `s39 hall`（烛海香炉望向殿门身影）与 `s40/s41 altar/runOut`（低机位跟拍供桌金簪与冲出殿门）机位，避开人偶感正面佛像；`shots_seg1.js` 改序幕前段为严格单向拉远、后段柔化跟灯，消除往复推拉眩晕。
      已按改动区间重烘 `s1–s5`、`s21–s25`、`s30–s32`、`s39–s42` 并刷新 `out/blender/job.json`（不跑本地 Blender，无 `plates.json`），全部门禁通过。
- [x] 第六轮全片防往复推拉（防晕）审查与精准重烘（2026-12-10）：
      对全片 55 镜 60fps 烘焙数据做推拉与 FOV 极值审计并消除全部非预期往复：`shots_seg1.js`（`s4–s7`/`s13` FOV 单调化）、`shots_seg2.js` + `cues.json`（`s14 pastRain` 单向拉出、`s16+s17` 平滑 FOV、`s19 surge` 改为 `fade` 并拆分为双段单向运镜）、`shots_seg3.js`（`s21–s25` 单调 FOV、`s28 onLotus` 单向推拉与 FOV）、`shots_temple.js`（`s34+s35 hairCam` 去 Z/FOV 回弹）、`shots_pond.js` + `cues.json`（`s30–s32`/`s42+s43`/`s44+s45` 去先推进再拉远、`s46–s48` FOV 单调递增、`s49 meet` 改为 `fade` 并加叠化保护防 35m 空降、`s50 starRiver` FOV 单调扫宽）。
      已按改动区间顺序重烘 `s4–s7`、`s13–s14`、`s16–s25`、`s28`、`s30–s35`、`s42–s50` 并刷新 `out/blender/job.json`（无 `plates.json`），全片 60fps 运镜复查与门禁校验通过。
- [x] 第七轮意见 #45–#52 修复与重导重烘（2026-12-10）：
      `shots_seg1.js` 修复 `s4 prologue` 信纸出现与身体衔接为连续探袖展信；`core.js` 与 `world_river.js` 消除 `finM` 屏幕坐标勾线噪声与薄尖刺黑斑并优化麦叶法线与 `rowsW` 抗锯齿，解决 `s7`/`s52` 麦田锁屏感；
      `world_pond.js` 去除 `PD.haze` `atan` 接缝斜线并将 `s51 starLotus` 升级为 4 层半透光纱莲花（`PD.lotusMesh`）+ 4.8 万点细星丝描金与花蕊莲蓬（配合 `shots_pond.js` 双星光芒）；
      `shots_seg6.js`、`vrm.js` 与 `blender/build.py` 为 `s53 nextPass` 增加山寺朝霞破雾/晨曦波纹/白鹭群，并为 `s54 nextPalms` 实装 `V.slenderHand` 纤指缩放、错落指姿、3/4 侧前机位及 Blender 缩放关键帧输出。
      已重导 GLB 资产、顺序重烘 `s4–s5`、`s7`、`s50–s54` 并刷新 `out/blender/job.json`（无 `plates.json`），全部门禁通过。
- [x] 第八轮意见 #53–#54 修复与重烘（2026-12-10）：
      `shots_seg1.js` 让 `s1–s5 prologue` 信纸自开场即平放于第 5 级石阶（火盆旁），放灯后轻蹲弯身并开启 `kneel` 垂裙从石阶拾起信纸平滑举至胸前焚烧；
      排查定位 `s17 buddha`（`63.13s`）卡顿主因并非浏览器而是每帧全量脸部蒙皮网格射线求交（82–95 ms/帧）与 `s17↔s18` 叠化反复重推 450+ 步弹簧骨，`shots_seg2.js`/`props.js`/`vrm.js` 移除无效射线并加入 3 槽确定性弹簧缓存 `V.simCache`（`63.13s` 由 `91.8 ms` 降至 `7.0 ms`）。
      已按序重烘 `s1–s5` 与 `s16–s18` 并刷新 `out/blender/job.json`（无 `plates.json`），确定性及全部门禁验证通过。
- [x] 第九轮意见 #55–#60 修复与片尾情感跋文（2026-12-10）：
      `props.js` 与 `shots_seg1.js` 点燃左下角炭火盆（`PR.brazierFlame` + 火星光晕）并在「烧」字前凑信入火盆实燃升灰；`shots_temple.js` 与 `cues.json` 将 `s41 runOut` 改为挺拔修长的步走 `walkOutPose`（内收双臂、贴身垂裙、避柱走道与快速追色）；
      `world_pond.js` 与 `shots_pond.js` 为 `s48 climb` 增加田块渐次亮光 `plotLit(p)`，`s50→s51` 无缝衔接双花并在花心缩放收束的同时由 4.8 万星丝与四层光纱渐次盛放为星河巨莲；
      `shots_seg6.js` 从 `s54` 掌心逸光接续 `s55` 桥上摊手流光落水唤亮并并排牵引河心双灯，且在 `title.js` 为片尾 `芒种 / 赵方婧` 下方加入四行 `LXGWWenKai` 尾声题记点明女主角从收割、不甘到化执念为守候的释然情感。
      已按序重烘 `s1–s5`、`s40–s41`、`s46–s51`、`s54–s55` 并刷新 `out/blender/job.json`（无 `plates.json`），全部门禁验证通过。
- [x] 第十轮意见 #61–#62 修复、片头题记与 MV 发布封面（2026-12-10）：
      `vrm.js`、`props.js` 与 `shots_seg1.js` 修复 `#61`：`s5` 改为 8.00–9.15s 匀速安坐石阶、双膝并拢且裙摆前片内收、`Side/Back` 压风防吹开，旧信平放石阶右侧并于高处安全烧纸（左下先燃、提前松手落入火盆）；`core.js`（`afterCam`）与 `shots_pond.js` 修复 `#62`：`s50→s51` 叠化期在相机平滑后屏幕坐标精准对齐双花（`≤1.17px@1920×1080`）再平滑融合成星河巨莲；
      `title.js` 为 `bar8–bar12.3` 片头新增与片尾呼应的三行 `LXGWWenKai` 开篇题记；并基于 4K 超采样原生 Three.js 夜景水乡与 VRM 女主合成本片 16:9（`out/cover_16x9.png`）与 3:4（`out/cover_3x4.png`）发布封面。
      已按序重烘 `s1–s5`（`0.0–14.8s`）与 `s50–s51`（`162.8–178.2s`）并刷新 `out/blender/job.json`（无 `plates.json`）。
- [x] 第十一轮意见 #63 修复与全片 55 镜画面精修（2026-12-10）：
      `shots_seg1.js`（`s5`）修复 `#63`：移近火盆 `BRZ`/`LGND`、坐姿加入上身向火盆微转、右腕举纸稳居火焰上方安全高度并调整捏纸姿态使纸片自然垂向火焰先燃一角后提前松手落盆，`feedback.json`（#63）已标为完成；
      全片 55 镜质感与布光精修：`shots_seg1.js`（`s10` 24 段木纹/凹凸木桩）、`world_temple.js` 与 `shots_temple.js`（水下透明水体与紫檀念珠/石砖灰缝/砂砾河床、落发黄丝垫抬高防穿插与龙泉青瓷莲花瓶、竹影与走廊灯笼按视野隔离、格栅门斜棂/红漆柱环境反射/四颗叠放柑橘供果/青铜香炉四层缕烟）、`vrm.js`（`RabbitTail` 垂坠重力防弯腰翘尾）、`world_pond.js` 与 `shots_pond.js`（有机光浪与远堤渐隐下沉、秧苗多簇垂叶与弯腰垂发、荷叶锯齿叶缘/叶脉与化冰）、`world_sea.js`/`world_river.js`/`shots_seg2.js`（莲瓣扇形丝脉、蕾丝白沫海浪、矿石青绿墨染远山、+X 马头墙山墙对齐、`s20` 浪峰泡沫与 `s15`/`s16` 泪光提亮）；
      同步重绘更新两版 4K 超采样封面（`out/cover_16x9.png`、`out/cover_3x4.png`），按三段顺序（`0.0–75.0s`、`73.5–146.0s`、`144.0–216.0s`）全量重烘 55 镜并刷新 `out/blender/job.json`（未运行本地 Blender，无 `plates.json`）。
- [x] 第十二轮意见 #64–#65 修复（2026-12-10）：
      `shots_seg1.js` 与 `vrm.js` 修复 `#64`：在 `poseAt` 引入解析双骨 `legIK` 绑定第 6 级石阶踏点（俯身至落座全时段锁定，鞋梯最大穿插 `maxPen = -0.001m` 零穿模）、抬高 `sitP.hips` 并把上身微转迁至 `spine`/`chest`；同时修复 `vrm.js` 中 `aim()` 与 `snap.tails` 恢复未对 `matrixAutoUpdate = false` 的弹簧骨调用 `updateMatrix()` 导致前裙垂铺失效的缺陷，并将 `sit.Front` 调为 `[[-0.04, -0.04, 0.998], [-0.05, -0.22, 0.974]]` 使前裙平顺盖住双膝；
      `shots_temple.js` 修复 `#65`：将 `walkOutPose` 与 `altarPose` 的左右手 IK 目标外移至 `[0.262, 0.835, ...]` / `[-0.248, 0.868, ...]` 并配合 `pole`，使 `s41 runOut` 走路全时段双手与金莲簪稳居裙摆之外（左 `+0.008–+0.017m`、右 `+0.026–+0.034m`）。
      已按序重烘 `s1–s5`（`0.0–15.0s`）与 `s40–s41`（`132.4–142.3s`）并刷新 `out/blender/job.json`（未运行本地 Blender，无 `plates.json`）。
- [x] 第十三轮电影级精修 #66–#70（2026-12-11）：
      `shots_temple.js` 修复 `#66`：`walkOutPose` 步态归一化改为 `/0.48`（对齐 `181s` 节拍并加入骨盆/胸椎反扭转），左右手同步反相大摆动且保底 `|x|>=0.262`（136.5–139.0s 左/右裙摆净空 `>= +0.023m/+0.046m`）；
      `shots_temple.js`、`scene.js` 与 `cues.json` 实现 `#67`：`s35 sutra` 结尾顺滑俯冲贴近发光经卷并扬起金墨浮尘，`scene.js` 新增确定性双卷轴转场 `scrollUnfurl`（由中央对称拉开一对立体紫檀金轴并缀金墨星火铺出 `s36 corridor`，`inDur: 2.2`）；
      `shots_temple.js` 修复 `#68`：`eyePose` 转身拉长至 `2.30s`（`131.10–133.40s`）并加入视线与头部先导（`headTurn`、`spine/chest/neck/head` 渐进跟随）；
      `shots_temple.js` 修复 `#69`：`PIN_REST` 抬至 `y=0.974`、横倾置桌并提前在落手前放平簪身倾角，配合 `Box3.min.y >= 0.962` 钳位确保全程 `clearTable >= +0.0001m` 零嵌入供桌；
      `world_pond.js` 与 `shots_pond.js` 重构 `#70`：重写 `PD.lotusMesh` / `PD.lotusPts` 着色器使双星聚为含苞待放的尖瓣星莲，新增 2400 粒 GPU 护蕾萤火茧 `PD.budFF` 与 85 只 2D 高光萤火虫随尾轨迹紧紧包绕花苞；唱到「求」（`172.20s`）一瞬花瓣由外而内逐层舒展，2400+ 萤火虫伴金色光环同步螺旋绽开；
      已按序重烘 `s34–s36`（`114.0–125.0s`）、`s38–s41`（`126.0–142.3s`）与 `s51`（`169.5–178.5s`）并刷新 `out/blender/job.json`（未运行本地 Blender，无 `plates.json`）。
- [x] 第十四轮意见 #71 节奏精调（2026-12-11）：
      `shots_pond.js` 修复 `#71`：`s51 starLotus` 将花苞绽放起始从 `tQiu`（`172.20s`）后移 `+1.0s` 至 `tBloom = 173.20s`，并引入 `burstSpeed = 2/3`（速度放慢三分之一、花瓣舒展由 `1.05s` 延至 `1.575s`），同步驱动 `lu.uBloom`、`lotScale`、`lu.uLB`、`lu.uTwB`、2400 粒 `PD.budFFU.uBurst` 萤火虫、后期泛光及 85 只 2D 萤火虫散开与光环；
      已重烘 `s51`（`169.5–178.5s`）并刷新 `out/blender/job.json`（未运行本地 Blender，无 `plates.json`）。
- [x] 星莲绽放时刻回调（2026-12-11）：用户在带 4s 片头的预览 177s（正片 173s）处指出绽放晚约 1s，`shots_pond.js` 将 `tBloom` 由 `tQiu + 1.0` 改回 `tQiu`（`172.20s`，「求」开唱即绽放），保留 `burstSpeed = 2/3` 放慢节奏；已重烘 `s51`（`169.5–178.5s`）并刷新 `out/blender/job.json`（无 `plates.json`）。
- [x] 片头 4 秒导语卡片（2026-12-11）：
      将片头图片保存为 `assets/intro_card.jpg`（`1920×1080`）并在 `cues.json` 新增 `"intro"` 配置（`dur: 4.0`, `fadeIn: 0.0`, `fadeOut: 0.45`, `zoom: 1.03`）；同步升级 `mv/mv.js`、`.codex/skills/mv-director/scripts/render.py` 与 `check.py` 以支持 `t ∈ [-4, 0)` 正片前导片头：
      预览播放与 `render.py video` 自动前插 4s 片头并将 `audio.wav` 延后 4s（`adelay=4000:all=1`），正片歌时间轴仍保持 `t ∈ [0, 216.0]`，已有 `out/bake/` 与 `out/blender/job.json`（55 镜、12960 帧）无需重烘、可直接用于 Colab 渲染。

待办（按顺序做）：

1. 浏览器预览确认后打包去 Colab 渲染（2026-12-10）：整片已重导重烘、`job.json` 已刷新，先由用户用 `preview.py` 看过纯 three.js 效果确认后，按下面命令打包传到 Release `mangzhong-render-data`。云上怎么渲见 `blender/README_GPU.md`；渲完帧拷回 `out/blender/`，`gpu_render.py --index` 写清单，
   再在 Mac 上 `render.py` 出成片（浏览器合成：底图 + 水、天、粒子、歌词、后期）。
2. 以后改了 three.js 的镜头、物体、植被：重跑 tools/bake.py、tools/export_glb.py，重新打包换掉 Release 里的包（第 4 节），重渲改动的镜头。

## 6. 容易踩的坑

- **光**（build.py）：
  - 单位是实测的：Blender 太阳强度 1、点光源 4π 瓦（1 米处）照白漫反射都是 1/π，和 three.js 平行光 1、点光源 1 坎德拉一样，所以 `SUN_K=1、POINT_K=4π`。
    decay ≠ 2 的点光源（海上莲灯 1.1）Blender 做不了，按人物根（没有人物用相机）处的亮度折算功率。
  - EEVEE 按亮度阈值剪掉弱点光源（1 瓦在 1 米处直接是 0），所以点光源都开了自定义截断距离，照 three.js 的 distance。
  - 环境光：世界背景只管照明，亮度 `uAmb·max(0, .55 + .675·z)`，余弦积分后正好是 three.js 实体的 `uAmb·(.55 + .45·法线朝上)`。
  - 人物：VRM 插件的 MToon 输出组只出明暗混合色、不乘灯光（灯光只用来分明暗），和 three-vrm 不一样。`mtoon_lit` 把它改成 three-vrm 的逐灯算法：
    颜色 = 暗面色·A + (亮面色 − 暗面色)·B，A = ΣLᵢ，B = ΣLᵢ·sᵢ，Lᵢ = 灯色·强度·衰减/π，sᵢ = linearstep(−1+toony, 1−toony, N·lᵢ + shift)；轮廓光、matcap × A（rimLightingMix = 1）。
    A、B 在 `MZ_LightA` 节点组里按着色点位置算，灯的值每镜一套动作；人物不吃环境光（three.js 里也没有）。
  - 太阳落在人身上的阴影用「探针太阳」量：每个世界一盏，跟着太阳转，强度 PROBE_E=1000，灯光链接只照人物；法线朝太阳的白漫反射 × π/1000 就是阴影系数。
  - 插件节点组导入后节点名会顺延（模板里的 Mix.024 在导入后是另一个节点），`mtoon_lit` 按连线认节点，不要按名字。
- **换镜头**：on_frame 卸掉别的镜头的动作时，物体要回到导出时的状态：位置（matrix_world = base）和显隐（hide_render = False）都要回去。
  build 对「整镜不动、又和导出时一样」的物体不打关键帧，就是靠这个前提。
- **实例网格**：glTF 导入成空物体 + 每个实例一个子物体（共用网格），子物体创建顺序 = 实例顺序（.001、.002…，查过静止的实例全对上）。
  烘焙只记 ≤2000 个实例的矩阵；更多的（竹叶 9000）各镜都不变，导出时的摆位就对。
- **植被**（veg.py，第二段）：
  - 三类（core.js 的 `X.blVeg`）：p = 风摆公式照抄成 EEVEE 材质位移（大片实例）；s = 位移不随时间变，numpy 一次算好（田埂）；
    c = 小网格、公式长（彩带、幡），烘焙时逐顶点捕获，Blender 每帧换顶点。新加一种植被：在 `X.blVeg` 登记，p 类在 `WIND` 里照 three.js 的 vert 写一个函数。
  - 一个模板按实例属性画 n 次的（InstancedBufferGeometry：荷叶荷花 aA/aB、灯 aP/aR）也是 p 类：实例原点取属性（`ORIGIN`），公式里减掉。
    灯群的位置每帧在 JS 里重算（海上九千盏顺水漂、随浪起伏）：烘焙按内容比较，变了才记，存 `<镜头>_ia.npz`；灯的 aR.z 是火光亮度，比较时不算。build.py 的 vc_frame 每帧套上。
  - uniform 按物体记（vu[blid]）、材质每个物体一份：几盏灯共用材质 key，漂流参数各不一样。
  - 荷花公式里按花瓣取的整数哈希节点里算不了，换成白噪声（只影响凋谢那几镜哪片花瓣先落）。
  - EEVEE 材质位移（实测）：要直接连到材质输出的 Displacement，经 Vector Displacement 节点不生效；位移按世界坐标，所以公式在 three 物体坐标里算完，
    乘每个实例的 w0..w2（C·mat3(物体矩阵·实例矩阵) 的三列）；实例属性用 Attribute 节点的 INSTANCER 读；Texture Coordinate 的 Object = 实例网格自己的坐标。影子跟着位移走。
  - 包围盒按没位移的网格算：柳条整条靠位移垂下 8 米，树冠在画外时整株被剔掉。单株网格加两个不连面的散点撑大包围盒（`REACH`）；材质的 max_vertex_displacement 不管用。
  - 投不投影照 three.js 的 castShadow：麦、草、柳条不投（试过全投：一大片互相遮暗，夕阳里麦穗的金色没了）。接收影子照常，这才是搬过来要的。
  - 噪声：three.js 的 h2 是整数哈希，numpy 逐位照抄（`veg.h2/vn/fbm`），每个实例的常量（麦浪相位 fbm）建场景时算好放实例属性。
  - 顶点捕获（core.js 的 `X.vcap`）：材质加宏 MZ_VCAP，网格画成点（不带索引，每个顶点画一次）、一个顶点一个像素，读回 transformed。
  - 烘焙模式原来在设 uT 之前就返回，g.uT 一直是 0（第一段用不到它）；现在先设 uT 再记。
  - `obj.matrix_world = [[...], ...]` 给普通列表会按列读（平移跑到最后一行、物体回到原点），要 `Matrix(...)`。
- **底图**（build() 开头的合成器 + core.js）：
  - 实体在 Blender 里一律纯漫反射（金属、高光、自发光、透射都清零），主图取 EEVEE 的 Diffuse Direct 通道（含环境光，实测）；人物 MToon 全是自发光，取 Emission 通道写 c 层。
  - 透明背景，各自除以覆盖率还原边缘：实体覆盖率 = Alpha − 人物 AOV `mzc`（每个人物材质加了 AOV 输出 1）；再 Inpaint 往外补 4 像素。人物和实体掺在一张里，人物轮廓会多一圈实体光照的亮边。
  - 每个通道存 x/(1+x)，core.js 解回。8 位直接存会把高于 1 的亮度截掉（莲灯照亮处颜色发艳、泛光没了）。两边要一起改。
  - 浏览器：X.mat 的环境光那行在 `#ifdef MZ_PLATE` 里换成 `material.diffuseColor × 光照 − three.js 自己的漫反射`；不是 X.mat 的标准材质（河边 42 个道具）由 `plateInject` 补同样的注入。

- **物体名**：烘焙和导出都靠 `X.blNames` 的父子路径名对上。改了世界里物体的创建顺序或父子关系，就要重烘 + 重导出，否则 Blender 里对不上（不报错，只是不动）。
- **相机平滑**（scene.js `CAM_SMOOTH`、core.js 的 camPose）：每帧前后 ±1.2 秒取 8 个时刻试算相机（`X.dry`：不画、`V.at` 只摆姿势），按高斯权重平均位置和注视点。
  2026-12-10 用户说「画面抖」，用烘焙的每一帧量出来四个毛病，都修了（别改回去）：
  ① 取样落到镜头外就丢 → 样本一个个进出窗口，平均每隔零点几秒跳一下（「来回抖」）：现在钳到首尾；
  ② 注视距离（她的头在不在视野里）硬切 → 一个时刻的切换被 8 个取样轮流碰到，每 0.2–0.4 秒跳一下：现在按角度渐变；
  ③ 各样本用各自的注视距离 → 相机冲近拉远时远近不一的点一平均就晃：现在都用这一帧的距离；
  ④ 镜头首尾 1 秒一律不平滑 → 开头一秒里的猛摇没人管：现在只有连着拍的接缝（`joinedAt`：接缝两边原始机位差 < .5 米、8°）才一起平滑、跨过去用那一镜自己的函数，
     挨着不平滑的镜头（skip：herEye、inkEye）才渐弱；硬切照常平滑。
  机位插值别直接插注视点：近处的点插到远处的点（贴脸 → 远景），一开头视线就猛甩。用 `X.lerpCam`（视线按角度转），关键帧样条先把注视点换成沿视线 6 米处的点（seg2 的 `camCr`、seg3 的 `dir6`）。
  改了运镜跑 `tools/camshake.py .`（重烘之后），看「抖」和「转」两列；`deflash.js` 的 DIPS 表（压暗时刻）要按审片报的闪重新对时刻。
  注视点只在这一刻摆过她的镜头里用她的头（`V.posedT`），不然渲染顺序一变结果就变（确定性检查会挂）。
- **确定性**：烘焙、平滑都不能留跨帧状态；改完跑 `render.py mv-out/mangzhong determinism`。`mvcheck` 跑完会退出 shell，它后面的命令另开 ssh。
- **逐镜检查** `tools/fresh_check.py` 报 climb、meet 两镜差值大：是镜头太快、草稿帧时刻取整差几毫秒，不是状态问题。
- **Blender 5.3 写法**：动作要建 slot（`act.slots.new`），关键帧曲线用 `bpy_extras.anim_utils.action_ensure_channelbag_for_slot`，换动作时同时设 `animation_data.action_slot`；
  渲染时回调里换数据要 `render.use_lock_interface = True`（build.py 已设）。
- **坐标**：three Y 朝上 → Blender Z 朝上，`C = (x, -z, y)`。物体世界矩阵 `C·M·C⁻¹`；相机 `C·M`（两边相机都是 -Z 看、+Y 朝上）；
  骨骼用 `K = (C·R_three)⁻¹ · (A·L_rest)` 校正，再换算成 pose basis（见 build.py）。
- **底图不做色调映射**：build.py 设了 Standard 视图变换；Blender 里不要加雾、不要开 AgX，否则浏览器那边会再做一遍。
- **手搭几何绕序**：自己拼索引网格（地面、斜坡）或 `LatheGeometry` 轮廓顺序写反时，法线会朝内；three.js 按 `FrontSide` 背面剔除会整片穿透漏出水底（导出 glb 给 Blender 光照也跟着反）。改完网格顺手抽样检查 `normal.y > 0` 或外法线方向。
- **VRM 插件**：`.codex/.cache/blender-addons/io_scene_vrm`（v4.10.5），build.py 先找环境变量 `MV_VRM_ADDON_DIR`；插件的弹簧骨模拟已关（骨骼全用烘的）。
