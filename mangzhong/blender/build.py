"""芒种 · Blender 场景（EEVEE），由 skill 的 blender.py 调 build(job)。

动画全部来自 three.js：tools/bake.py 烘的 out/bake/（相机含平滑、人物骨骼含头发弹簧、表情、灯、天色、会动的实体），
几何来自 tools/export_glb.py 导出的 blender/assets/<世界>.glb。这里不手写关键帧、不手写秒数。
转场的重叠帧两个镜头各渲一张，所以每镜一套动作；逐帧回调按当前相机认出是哪一镜，换上那一镜的动作、世界和人物显隐。
"""
import bpy, sys, os, json, gzip, math, bisect, addon_utils
from pathlib import Path
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from bpy_extras import anim_utils
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import veg

C = Matrix(((1, 0, 0, 0), (0, 0, -1, 0), (0, 1, 0, 0), (0, 0, 0, 1)))   # three（Y 朝上）→ Blender（Z 朝上）
CN = np.array(C)
WORLDS = ('river', 'temple', 'sea', 'pond')
# three 的光强 → Blender：实测 Blender 太阳 1、点光源 4π 瓦（1 米处）照白漫反射都是 1/π，和 three 的平行光 1、点光源 1 坎德拉一样；AMB_K 乘环境光
SUN_K, POINT_K, AMB_K = 1.0, 4 * math.pi, 1.0
LA_N = 3   # 人物灯光量 A(P) 的点光源槽数：每镜最多 3 盏（s36–s41）
PROBE_E = 1000.0   # 探针太阳（只照人物，量太阳阴影）的强度


def light_a_group():
    """人物的灯光，照 three-vrm 的 MToon 逐盏灯算：Lᵢ = 灯色·强度·衰减 / π，sᵢ = linearstep(−1+toony, 1−toony, N·lᵢ + shift) · 阴影。
    输出 A = ΣLᵢ、B = ΣLᵢ·sᵢ，颜色 = 暗面色·A + (亮面色 − 暗面色)·B。点光源在 three.js 里都不投影；太阳的阴影从「探针太阳」量：
    它只照人物（灯光链接）、强度 PROBE_E，法线朝太阳的白色漫反射 × π / PROBE_E 就是阴影系数，其他灯和环境光相比可忽略。
    槽里的值每镜一套动作：sun（色·强度/π）、sundir（朝太阳的单位向量）、shk（three 的太阳投影 1，不投影 0）、
    p<j>（位置）、c<j>（色·强度/π）、cut<j>（截断距离，0 写成 1e6）、dec<j>（衰减指数）。"""
    T = bpy.data.node_groups.new('MZ_LightA', 'ShaderNodeTree')
    for nm, kind in (('Normal', 'NodeSocketVector'), ('Shift', 'NodeSocketFloat'), ('Toony', 'NodeSocketFloat')): T.interface.new_socket(nm, in_out='INPUT', socket_type=kind)
    for nm in ('A', 'B'): T.interface.new_socket(nm, in_out='OUTPUT', socket_type='NodeSocketColor')
    N, L = T.nodes, T.links
    def nd(kind, name=None, **kw):
        n = N.new(kind)
        if name: n.name = name
        for k, v in kw.items(): setattr(n, k, v)
        return n
    def op(kind, a, b, clamp=False):
        n = nd('ShaderNodeMath', operation=kind, use_clamp=clamp)
        for i, x in enumerate((a, b)):
            if isinstance(x, (int, float)): n.inputs[i].default_value = x
            else: L.new(x, n.inputs[i])
        return n.outputs[0]
    def vop(kind, a, b=None, out=0):
        n = nd('ShaderNodeVectorMath', operation=kind); L.new(a, n.inputs[0])
        if b is not None: L.new(b, n.inputs['Scale' if kind == 'SCALE' else 1])
        return n.outputs[out]
    gi = nd('NodeGroupInput'); shift, toony = gi.outputs['Shift'], gi.outputs['Toony']; geo = nd('ShaderNodeNewGeometry'); pos = geo.outputs['Position']
    nrm = vop('SCALE', gi.outputs['Normal'], op('SUBTRACT', 1.0, op('MULTIPLY', geo.outputs['Backfacing'], 2.0)))   # 双面材质看到背面时法线翻过来（three-vrm 的 faceDirection）
    w = op('MAXIMUM', op('MULTIPLY', op('SUBTRACT', 1.0, toony), 2.0), 1e-4); lo = op('SUBTRACT', toony, 1.0)
    def shade(l): return op('DIVIDE', op('SUBTRACT', op('ADD', vop('DOT_PRODUCT', nrm, l, 'Value'), shift), lo), w, clamp=True)   # three 的 getShading（不含阴影）
    # 太阳
    sun = nd('ShaderNodeRGB', 'sun').outputs[0]; sd = nd('ShaderNodeCombineXYZ', 'sundir'); sd.inputs[2].default_value = 1; shk = nd('ShaderNodeValue', 'shk'); shk.outputs[0].default_value = 1
    df = nd('ShaderNodeBsdfDiffuse'); df.inputs['Color'].default_value = (1, 1, 1, 1); L.new(sd.outputs[0], df.inputs['Normal'])
    s2r = nd('ShaderNodeShaderToRGB'); L.new(df.outputs[0], s2r.inputs[0]); sep = nd('ShaderNodeSeparateColor'); L.new(s2r.outputs[0], sep.inputs[0])
    shadow = op('MULTIPLY', sep.outputs[0], math.pi / PROBE_E, clamp=True)
    shadow = op('SUBTRACT', 1.0, op('MULTIPLY', shk.outputs[0], op('SUBTRACT', 1.0, shadow)))          # three 里太阳不投影的镜头不算阴影
    A, B = sun, vop('SCALE', sun, op('MULTIPLY', shade(sd.outputs[0]), shadow))
    for j in range(LA_N):
        pj = nd('ShaderNodeCombineXYZ', f'p{j}'); cj = nd('ShaderNodeRGB', f'c{j}'); cut = nd('ShaderNodeValue', f'cut{j}'); dec = nd('ShaderNodeValue', f'dec{j}')
        cj.outputs[0].default_value = (0, 0, 0, 1); cut.outputs[0].default_value = 1e6; dec.outputs[0].default_value = 2
        rel = vop('SUBTRACT', pj.outputs[0], pos); d = vop('LENGTH', rel, None, 'Value')
        fall = op('DIVIDE', 1.0, op('MAXIMUM', op('POWER', d, dec.outputs[0]), .01))                  # three：1 / max(d^decay, 0.01)
        win = op('POWER', op('MAXIMUM', op('SUBTRACT', 1.0, op('POWER', op('DIVIDE', d, cut.outputs[0]), 4.0)), 0.0), 2.0)   # × (1 − (d/截断)⁴)²
        Lj = vop('SCALE', cj.outputs[0], op('MULTIPLY', fall, win))
        A = vop('ADD', A, Lj); B = vop('ADD', B, vop('SCALE', Lj, shade(vop('NORMALIZE', rel))))
    go = nd('NodeGroupOutput'); L.new(A, go.inputs['A']); L.new(B, go.inputs['B'])
    return T


def mtoon_lit(T, la):
    """插件的 MToon 输出组按总光量分一次明暗、不乘灯光，改成 three-vrm 的逐灯算法：
    漫反射（也喂描边）= 暗面色·A + (亮面色 − 暗面色)·B，轮廓光、matcap × mix(1, A, rimLightingMix)。
    导入后节点名和插件模板对不上（会顺延），所以按连线认节点：明暗混合 = B 输入来自「亮面贴图 × 亮面色」的混合节点，
    它后面两个相加节点的 B 输入依次是轮廓光、matcap。"""
    N, L = T.nodes, T.links
    gi = next(n for n in N if n.type == 'GROUP_INPUT')
    def src(sock):   # 顺着转接点找真正的来源
        l = next((l for l in L if l.to_socket == sock), None)
        while l and l.from_node.type == 'REROUTE': l = next((x for x in L if x.to_node == l.from_node), None)
        return l.from_socket if l else None
    def dst(out):    # 顺着转接点找所有去处
        r = []
        for l in L:
            if l.from_socket == out: r += dst(l.to_node.outputs[0]) if l.to_node.type == 'REROUTE' else [l.to_socket]
        return r
    def inp(n, name): return next(i for i in n.inputs if i.enabled and i.name == name)
    def from_gi(sock, name): return sock is not None and sock.node.type == 'GROUP_INPUT' and sock.name == name
    def one(xs, what):
        if len(xs) != 1: raise SystemExit(f'MToon 输出组里认不出{what}（找到 {len(xs)} 个）：VRM 插件版本变了，按新模板改 build.py 的 mtoon_lit')
        return xs[0]
    mixes = [n for n in N if n.type == 'MIX' and n.data_type == 'RGBA']
    lm = one([n for n in mixes if n.blend_type == 'MIX' and (b := src(inp(n, 'B'))) and b.node.type == 'MIX' and from_gi(src(inp(b.node, 'A')), 'Lit Color Texture Color')], '明暗混合')
    old = next(o for o in lm.outputs if o.enabled and o.is_linked)
    s1 = one([x.node for x in dst(old) if x.node.type == 'MIX' and x.node.blend_type == 'ADD'], '漫反射 + 轮廓光')
    s2 = one([x.node for x in dst(next(o for o in s1.outputs if o.enabled and o.is_linked)) if x.node.type == 'MIX' and x.node.blend_type == 'ADD'], '+ matcap')
    sh = one([n for n in N if n.type == 'MATH' and n.operation == 'ADD' and any(from_gi(src(i), 'Shading Shift') for i in n.inputs[:2])
              and any((q := src(i)) and q.node.type == 'MATH' and q.node.operation == 'MULTIPLY' and any(from_gi(src(k), 'Shading Shift Texture Scale') for k in q.node.inputs[:2]) for i in n.inputs[:2])], 'shift + 贴图')
    g = N.new('ShaderNodeGroup'); g.node_tree = la
    L.new(gi.outputs['Normal'], g.inputs['Normal']); L.new(sh.outputs[0], g.inputs['Shift']); L.new(gi.outputs['Shading Toony'], g.inputs['Toony'])
    def vm(kind, a, b):
        n = N.new('ShaderNodeVectorMath'); n.operation = kind; L.new(a, n.inputs[0]); L.new(b, n.inputs[1]); return n.outputs[0]
    shd, lit = src(inp(lm, 'A')), src(inp(lm, 'B'))
    col = vm('ADD', vm('MULTIPLY', shd, g.outputs['A']), vm('MULTIPLY', vm('SUBTRACT', lit, shd), g.outputs['B']))
    for l in [l for l in L if l.from_socket == old]: L.new(col, l.to_socket)
    rm = N.new('ShaderNodeMix'); rm.data_type = 'RGBA'; rm.inputs[6].default_value = (1, 1, 1, 1)   # 系数默认夹在 0–1
    L.new(gi.outputs['Rim LightingMix'], rm.inputs[0]); L.new(g.outputs['A'], rm.inputs[7])
    for sx in (s1, s2):   # 轮廓光、matcap
        b = inp(sx, 'B'); v = src(b); m = N.new('ShaderNodeMix'); m.data_type = 'RGBA'; m.blend_type = 'MULTIPLY'; m.inputs[0].default_value = 1
        L.new(v, m.inputs[6]); L.new(rm.outputs[2], m.inputs[7]); L.new(m.outputs[2], b)


def m16(e):   # three 列主序 16 → Matrix
    return Matrix((e[0:4], e[4:8], e[8:12], e[12:16])).transposed()


def vrm_addon(root):
    for d in (os.environ.get('MV_VRM_ADDON_DIR'), str(root.parents[1] / '.codex' / '.cache' / 'blender-addons'), str(root / 'blender' / 'addons')):
        if d and (Path(d) / 'io_scene_vrm').exists():
            if d not in sys.path: sys.path.append(d)
            addon_utils.enable('io_scene_vrm', default_set=True)
            return
    raise SystemExit('找不到 VRM 插件 io_scene_vrm：设 MV_VRM_ADDON_DIR 指到它的上一级目录（见 blender/README_GPU.md）')


def new_objs(fn):
    before = set(bpy.data.objects); fn(); return [o for o in bpy.data.objects if o not in before]


def into(coll, objs):
    for o in objs:
        for c in list(o.users_collection): c.objects.unlink(o)
        coll.objects.link(o)


def action(idb, name, frames, curves, kind='OBJECT'):
    """一次写完一套关键帧：curves = {(data_path, index): 数组}；线性插值，镜头外保持两头的值。"""
    act = bpy.data.actions.new(name); slot = act.slots.new(id_type=kind, name=idb.name)
    cb = anim_utils.action_ensure_channelbag_for_slot(act, slot); n = len(frames)
    for (path, idx), vals in curves.items():
        fc = cb.fcurves.new(path, index=idx); fc.keyframe_points.add(n)
        co = np.empty(2 * n, np.float32); co[0::2] = frames; co[1::2] = vals
        fc.keyframe_points.foreach_set('co', co); fc.keyframe_points.foreach_set('interpolation', np.full(n, 1, np.int32)); fc.update()
    return act, slot


def quat_seq(R):   # (F,3,3) 旋转 → (F,4) wxyz，相邻帧保持同号
    q = np.array([Matrix(r.tolist()).to_quaternion()[:] for r in R], np.float64)
    for i in range(1, len(q)):
        if np.dot(q[i], q[i - 1]) < 0: q[i] = -q[i]
    return q


def decompose(M):   # (F,4,4) → loc (F,3), quat wxyz (F,4), scale (F,3)
    loc = M[:, :3, 3]; S = np.linalg.norm(M[:, :3, :3], axis=1); R = M[:, :3, :3] / S[:, None, :]
    return loc, quat_seq(R), S


def build(job):
    root = Path(job['root']); bk = root / 'out' / 'bake'; sc = bpy.context.scene
    meta = json.loads((bk / 'meta.json').read_text(encoding='utf-8'))
    sc.render.engine = 'BLENDER_EEVEE'; sc.render.use_lock_interface = True   # 回调里换动作：渲染时锁住界面数据
    sc.eevee.use_raytracing = True; sc.eevee.use_shadows = True
    # 底图不做色调映射、不加雾：浏览器把底图当实体颜色，雾（aerial）、色调映射、调色、描边、景深和水、灯海一起统一做
    sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'; sc.view_settings.exposure = 0
    # 底图两张：主图 = 实体的漫反射光照（实体当纯漫反射，浏览器乘 three.js 自己算的颜色：core.js 的 MZ_PLATE；EEVEE 的 Diffuse Direct 含环境光），
    # c/ 层 = 人物颜色（MToon 全是自发光）。分开存：掺在一张里，人物轮廓上会多一圈实体的光照（亮边）。
    # 透明背景，各自除以自己的覆盖率还原边缘（人物覆盖率用 AOV mzc 量），再往外补 4 像素（three.js 差一点像素对不齐时不取到 0）；
    # 每个通道存 x/(1+x)：8 位 PNG 也装得下高于 1 的亮度，不然红通道先截断、颜色发艳、泛光也没了；core.js 解回 y/(1−y)
    vl = sc.view_layers[0]; vl.use_pass_diffuse_direct = True; vl.use_pass_emit = True; sc.render.film_transparent = True
    if 'mzc' not in vl.aovs: av = vl.aovs.add(); av.name = 'mzc'; av.type = 'VALUE'
    enc = bpy.data.node_groups.new('MZ_plateEnc', 'CompositorNodeTree'); enc.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    E = enc.nodes; rl, go = E.new('CompositorNodeRLayers'), E.new('NodeGroupOutput')
    def cn(kind, *ins, **kw):
        n = E.new(kind)
        for k, v in kw.items(): setattr(n, k, v)
        for i, x in enumerate(ins):
            if x is None: continue
            if isinstance(x, (int, float, tuple)): n.inputs[i].default_value = x
            else: enc.links.new(x, n.inputs[i])
        return n.outputs[0]
    def layer(img, cov):   # 除以覆盖率 → 往外补 4 像素 → x/(1+x)
        un = cn('ShaderNodeVectorMath', img, None, None, cn('ShaderNodeMath', 1.0, cn('ShaderNodeMath', cov, 1e-4, operation='MAXIMUM'), operation='DIVIDE'), operation='SCALE')
        sa = E.new('CompositorNodeSetAlpha'); sa.inputs['Type'].default_value = 'Replace Alpha'; enc.links.new(un, sa.inputs['Image']); enc.links.new(cov, sa.inputs['Alpha'])
        ip = E.new('CompositorNodeInpaint'); ip.inputs['Size'].default_value = 4; enc.links.new(sa.outputs[0], ip.inputs['Image'])
        x = ip.outputs[0]; return cn('ShaderNodeVectorMath', x, cn('ShaderNodeVectorMath', x, (1, 1, 1), operation='ADD'), operation='DIVIDE')
    cc = rl.outputs['mzc']
    enc.links.new(layer(rl.outputs['Diffuse Direct'], cn('ShaderNodeMath', cn('ShaderNodeMath', rl.outputs['Alpha'], cc, operation='SUBTRACT'), 0.0, operation='MAXIMUM')), go.inputs[0])
    fo = E.new('CompositorNodeOutputFile'); fo.file_name = '#####'; fo.format.media_type = 'IMAGE'; fo.format.file_format = 'PNG'; fo.format.color_mode = 'RGB'; fo.format.color_depth = '8'
    fo.file_output_items.new('RGBA', ''); enc.links.new(layer(rl.outputs['Emission'], cc), fo.inputs[0])
    sc.compositing_node_group = enc; sc.render.use_compositing = True
    def char_dir(scene, *_):   # c/ 层跟着主图：<主图所在目录>/c/<帧号>.png（frames 是 out/blender/<镜头>/c/，stills 是 out/stills/c/）
        fo.directory = os.path.join(os.path.dirname(bpy.path.abspath(scene.render.filepath)), 'c')
    bpy.app.handlers.render_init.append(char_dir); bpy.app.handlers.render_pre.append(char_dir)   # 动画的第一帧在 render_pre 之前就定了输出目录
    vrm_addon(root)

    # ---- 世界几何：每个世界一个集合，镜头用到哪个才显示（回调里切）----
    W = {}
    for wn in WORLDS:
        f = root / 'blender' / 'assets' / f'{wn}.glb'
        coll = bpy.data.collections.new('W_' + wn); sc.collection.children.link(coll); W[wn] = coll
        if f.exists(): into(coll, new_objs(lambda f=f: bpy.ops.import_scene.gltf(filepath=str(f))))
    VMAT, VOBJ = {}, {}   # 植被（veg.py）：物体名字 = 烘焙的 blid，会动、显隐照常按烘焙打关键帧；材质里的 uniform 逐镜打
    for wn in WORLDS: VOBJ[wn], VMAT[wn] = veg.build_world(root, wn, W[wn])
    byname = {o.name: o for o in bpy.data.objects}
    shadows = [o for o in bpy.data.objects if o.get('shadow')]
    for o in shadows:   # 投影替身（export_glb.py：留在 three.js 但会投影的树、竹叶、幡）：只投影，不出镜、不进光照探针
        o.visible_camera = False
        for k in ('hide_probe_volume', 'hide_probe_sphere', 'hide_probe_plane'):
            if hasattr(o, k): setattr(o, k, True)
    # 实体只用来算光：一律纯漫反射（不要金属、高光、自发光、透射），颜色只影响反弹光；真正的颜色、高光、自发光在浏览器里用 three.js 的材质算
    for mt in {s.material for o in bpy.data.objects if o.type == 'MESH' for s in o.material_slots if s.material and s.material.node_tree}:
        for n in mt.node_tree.nodes:
            if n.type != 'BSDF_PRINCIPLED': continue
            for k, v in (('Metallic', 0.), ('Specular IOR Level', 0.), ('Emission Strength', 0.), ('Coat Weight', 0.), ('Transmission Weight', 0.), ('Sheen Weight', 0.), ('Roughness', 1.)):
                i = n.inputs[k]
                for l in list(i.links): mt.node_tree.links.remove(l)
                i.default_value = v
    base = {o.name: o.matrix_world.copy() for o in bpy.data.objects}

    # ---- 人物 ----
    vobjs = new_objs(lambda: bpy.ops.import_scene.vrm(filepath=str(root / 'assets' / 'vrm' / 'heroine.vrm')))
    arm = next(o for o in vobjs if o.type == 'ARMATURE'); hcoll = bpy.data.collections.new('heroine'); sc.collection.children.link(hcoll); into(hcoll, vobjs)
    try: arm.data.vrm_addon_extension.spring_bone1.enable_animation = False   # 头发弹簧不让插件模拟：骨骼全部用 three.js 烘的
    except AttributeError: pass
    meshes = [o for o in vobjs if o.type == 'MESH']
    for mt in {sl.material for o in meshes for sl in o.material_slots if sl.material and sl.material.node_tree}:   # 人物覆盖率（合成器拿它分开人物和实体）
        ao = mt.node_tree.nodes.new('ShaderNodeOutputAOV'); ao.aov_name = 'mzc'; ao.inputs['Value'].default_value = 1
    la = light_a_group()
    for t in {s.material.node_tree.nodes['Mtoon1Material.Mtoon1Output'].node_tree for o in meshes for s in o.material_slots
              if s.material and s.material.node_tree and 'Mtoon1Material.Mtoon1Output' in s.material.node_tree.nodes}: mtoon_lit(t, la)
    R = meta['bones']; names = R['names']; nb = len(names)
    A = arm.matrix_world.copy(); AI = A.inverted(); pb = arm.pose.bones; bl = arm.data.bones
    idx = {n: i for i, n in enumerate(names) if n in bl}
    R3 = {n: m16(R['rest'][i]) for n, i in idx.items()}
    # 两边静止姿势的整体朝向：VRM0 在 three-vrm 里可能转过 180°；比左右上臂的 x 定
    Gm = Matrix.Identity(4)
    try:
        lb = next(n for n in idx if 'leftupperarm' in n.lower().replace('_', '').replace('.', '')) if any('leftupperarm' in n.lower().replace('_', '').replace('.', '') for n in idx) else None
        if lb and ((C @ R3[lb]).translation.x * (A @ bl[lb].matrix_local).translation.x) < 0: Gm = Matrix.Rotation(math.pi, 4, 'Z')
    except StopIteration: pass
    K = {n: (Gm @ C @ R3[n]).inverted() @ (A @ bl[n].matrix_local) for n in idx}
    KN = {n: np.array(K[n]) for n in K}; ANI = np.array(AI)
    order = [b.name for b in bl if b.name in idx]   # 父骨在前
    LR = {b.name: np.array(b.matrix_local) for b in bl}

    # ---- 每镜：相机、人物、实体、灯、天色 ----
    PER, CAM2SHOT = {}, {}
    sunobj = {}
    for wn in WORLDS:
        ld = bpy.data.lights.new('sun_' + wn, 'SUN'); so = bpy.data.objects.new('sun_' + wn, ld); W[wn].objects.link(so); so.rotation_mode = 'QUATERNION'; sunobj[wn] = so
        pr = bpy.data.objects.new('sunprobe_' + wn, bpy.data.lights.new('sunprobe_' + wn, 'SUN')); pr.data.energy = PROBE_E; pr.parent = so; W[wn].objects.link(pr)
        pr.light_linking.receiver_collection = hcoll   # 跟着太阳转、只照人物：量太阳落在人身上的阴影（light_a_group）
    world = sc.world or bpy.data.worlds.new('mz'); sc.world = world; world.use_nodes = True
    nt = world.node_tree; nt.nodes.clear()
    # 环境光照 three.js 实体材质的 uAmb·(.55 + .45·法线朝上)：亮度 uAmb·max(0, .55 + .675·z)（z 是视线方向朝上分量，余弦积分后 = .55 + .45·nz；朝下略偏亮）
    # 天空本身由 three.js 画，这里只管照明；人物不吃环境光（three.js 里 MToon 没有环境光，A(P) 也不算它）
    tc, sep, mad, mx, amb, sc3, bg, out = (nt.nodes.new(k) for k in ('ShaderNodeTexCoord', 'ShaderNodeSeparateXYZ', 'ShaderNodeMath', 'ShaderNodeMath', 'ShaderNodeRGB', 'ShaderNodeVectorMath', 'ShaderNodeBackground', 'ShaderNodeOutputWorld'))
    mad.operation = 'MULTIPLY_ADD'; mad.inputs[1].default_value, mad.inputs[2].default_value = .675, .55; mx.operation = 'MAXIMUM'; mx.inputs[1].default_value = 0; sc3.operation = 'SCALE'
    for a, b in ((tc.outputs['Generated'], sep.inputs[0]), (sep.outputs['Z'], mad.inputs[0]), (mad.outputs[0], mx.inputs[0]), (amb.outputs[0], sc3.inputs[0]), (mx.outputs[0], sc3.inputs['Scale']), (sc3.outputs[0], bg.inputs[0]), (bg.outputs[0], out.inputs[0])): nt.links.new(a, b)

    need = {x['shot'] for x in job.get('stills') or []} if job.get('mode') == 'stills' else set(job.get('pick') or [])   # 只建用得到的镜头
    for sid, (f0, f1) in sorted(meta['baked'].items()):
        if need and sid not in need: continue
        if not (bk / f'{sid}.json.gz').exists(): continue
        with gzip.open(bk / f'{sid}.json.gz', 'rt', encoding='utf-8') as fh: D = json.load(fh)
        fr = np.array(D['frames'], np.float32); recs = D['recs']; n = len(recs)
        wn = max(set(r['w'] for r in recs), key=[r['w'] for r in recs].count)
        acts = []
        # 相机
        cd = bpy.data.cameras.new('cam_' + sid); cam = bpy.data.objects.new('cam_' + sid, cd); W[wn].objects.link(cam); cam.rotation_mode = 'QUATERNION'
        cd.sensor_fit = 'VERTICAL'; cd.clip_start = recs[0]['near']; cd.clip_end = recs[0]['far']
        Mc = np.array([np.array(C @ (Matrix.Translation(r['cam'][:3]) @ Quaternion((r['cam'][6], *r['cam'][3:6])).to_matrix().to_4x4())) for r in recs])
        loc, q, _ = decompose(Mc)
        cv = {('location', i): loc[:, i] for i in range(3)}; cv.update({('rotation_quaternion', i): q[:, i] for i in range(4)})
        acts.append((cam, *action(cam, f'{sid}_cam', fr, cv)))
        lens = np.array([cd.sensor_height / 2 / math.tan(math.radians(r['fov']) / 2) for r in recs], np.float32)
        dofd = np.array([((r['post'].get('dof') or {}).get('d') or 10) for r in recs], np.float32)
        dofk = np.array([((r['post'].get('dof') or {}).get('k') or 0) for r in recs], np.float32)
        cd.dof.use_dof = bool(dofk.max() > .05)
        acts.append((cd, *action(cd, f'{sid}_lens', fr, {('lens', 0): lens, ('dof.focus_distance', 0): dofd, ('dof.aperture_fstop', 0): 1.4 + 14 * (1 - np.clip(dofk, 0, 1))}, 'CAMERA')))
        CAM2SHOT[cam.name] = sid
        # 人物
        has = np.load(bk / f'{sid}_hasvrm.npy'); vrm_on = bool(has.any())
        if vrm_on:
            Bz = np.load(bk / f'{sid}_bones.npy')   # (n, nb, 12)：列主序前 3 行
            M3 = np.zeros((n, nb, 4, 4)); M3[:, :, 3, 3] = 1
            for c in range(4): M3[:, :, :3, c] = Bz[:, :, 3 * c:3 * c + 3]
            first = int(np.argmax(has)); M3[~has] = M3[first]   # 不在画里的帧停在头一帧（回调里整镜不显示时会藏掉）
            P = {}
            for nm in order: P[nm] = ANI @ CN @ M3[:, idx[nm]] @ KN[nm]   # 姿势（骨架空间）= A⁻¹ · C · three 世界矩阵 · K
            cv = {}
            for nm in order:
                b = bl[nm]; Lr = LR[nm]
                if b.parent and b.parent.name in P: Bm = np.linalg.inv(np.linalg.inv(LR[b.parent.name]) @ Lr) @ np.linalg.inv(P[b.parent.name]) @ P[nm]
                else: Bm = np.linalg.inv(Lr) @ P[nm]
                l, qq, s = decompose(Bm); p = f'pose.bones["{nm}"]'
                for i in range(3): cv[(p + '.location', i)] = l[:, i]
                for i in range(4): cv[(p + '.rotation_quaternion', i)] = qq[:, i]
                for i in range(3): cv[(p + '.scale', i)] = s[:, i]
            for b in pb: b.rotation_mode = 'QUATERNION'
            acts.append((arm, *action(arm, f'{sid}_pose', fr, cv)))
            # 表情：按形态键个数对上 three 的 morph 网格
            mk = {}
            for r in recs:
                for k, v in ((r.get('vrm') or {}).get('morph') or {}).items(): mk.setdefault(k, len(v))
            for mn, cnt in mk.items():
                tgt = next((o for o in meshes if o.data.shape_keys and len(o.data.shape_keys.key_blocks) - 1 == cnt), None)
                if not tgt: continue
                vals = np.zeros((n, cnt), np.float32)
                for k, r in enumerate(recs):
                    m = ((r.get('vrm') or {}).get('morph') or {}).get(mn)
                    if m: vals[k] = m
                kb = tgt.data.shape_keys
                cv = {(f'key_blocks["{kb.key_blocks[i + 1].name}"].value', 0): vals[:, i] for i in range(cnt) if vals[:, i].max() > 1e-3}
                if cv: acts.append((kb, *action(kb, f'{sid}_morph_{tgt.name}', fr, cv, 'KEY')))
        # 会动的实体：烘的是变化量，摊开成每帧完整的世界矩阵
        # 整镜不动、又和导出时一样的跳过；整镜不动但位置或显隐不同的只打一帧
        names_here = {nm for r in recs for nm in r['objs']}
        for nm in names_here:
            o = byname.get(nm)
            if not o: continue
            seq, last = [], None
            for r in recs:
                if nm in r['objs']: last = r['objs'][nm]
                seq.append(last)
            first_v = next(x for x in seq if x is not None); seq = [x if x is not None else first_v for x in seq]
            still = all(x == seq[0] for x in seq)
            M0 = C @ m16(seq[0][1:]) @ C.inverted()
            if still and seq[0][0] == 1 and all(abs(a - b) < 1e-4 for ra, rb in zip(M0, base[nm]) for a, b in zip(ra, rb)): continue
            use = [seq[0]] if still else seq; ff = fr[:1] if still else fr
            Mo = np.array([np.array(C @ m16(x[1:]) @ C.inverted()) for x in use]); l, qq, sc3 = decompose(Mo); vis = np.array([x[0] for x in use], np.float32)
            o.rotation_mode = 'QUATERNION'
            cv = {('location', i): l[:, i] for i in range(3)}; cv.update({('rotation_quaternion', i): qq[:, i] for i in range(4)}); cv.update({('scale', i): sc3[:, i] for i in range(3)})
            cv[('hide_render', 0)] = 1 - vis
            acts.append((o, *action(o, f'{sid}_{nm}', ff, cv)))
        # 实例网格（≤2000 个实例的烘焙记了变化）：glTF 导入成空物体 + 每个实例一个子物体（创建顺序 = 实例顺序，.001、.002…）。
        # 子物体相对空物体的矩阵 = C·实例矩阵·C⁻¹；缩放为 0 的实例（还没出现）藏掉；整镜不动又和导出时一样的跳过
        for nm in sorted({nm for r in recs for nm in r.get('inst', {})}):
            e = byname.get(nm)
            if not e or e.type != 'EMPTY' or not e.children: continue
            kids = sorted(e.children, key=lambda c: int(c.name.rsplit('.', 1)[1]) if c.name.rsplit('.', 1)[-1].isdigit() and '.' in c.name else 0)
            seq, last = [], None
            for r in recs: last = r.get('inst', {}).get(nm, last); seq.append(last)
            first_v = next(x for x in seq if x); seq = [x or first_v for x in seq]
            nmax = max(x['n'] for x in seq)
            if nmax > len(kids): print(f'{sid}：{nm} 有 {nmax} 个实例，导出时只有 {len(kids)} 个，多的不显示', flush=True)
            still = all(x is seq[0] for x in seq)
            for i, ch in enumerate(kids):
                raw = np.array([x['m'][16 * i:16 * i + 16] if i < x['n'] else [0] * 16 for x in seq], np.float64).reshape(-1, 4, 4).transpose(0, 2, 1)   # 列主序
                ok = np.abs(np.linalg.det(raw[:, :3, :3])) > 1e-12
                if not ok.any(): raw[:] = np.array(ch.matrix_local); ok[:] = False
                else: raw[~ok] = raw[ok][0]
                Ml = np.einsum('ij,fjk,kl->fil', CN, raw, np.linalg.inv(CN)) if ok.any() else raw
                Ml = np.einsum('ij,fjk->fik', np.linalg.inv(np.array(ch.matrix_parent_inverse)), Ml)
                if still and ok.all() and np.allclose(Ml[0], np.array(ch.matrix_basis), atol=1e-4): continue
                use = slice(0, 1) if still else slice(None); ff = fr[:1] if still else fr
                l, qq, sc3 = decompose(Ml[use]); ch.rotation_mode = 'QUATERNION'
                cv = {('location', k): l[:, k] for k in range(3)}; cv.update({('rotation_quaternion', k): qq[:, k] for k in range(4)}); cv.update({('scale', k): sc3[:, k] for k in range(3)})
                cv[('hide_render', 0)] = (~ok[use]).astype(np.float32)
                acts.append((ch, *action(ch, f'{sid}_{nm}#{i}', ff, cv)))
        # 太阳：three 的平行光（位置 → 目标），强度、颜色
        suns = [next((l for l in r['lights'] if l['type'] == 'DirectionalLight'), None) for r in recs]
        if any(suns):
            ref = next(x for x in suns if x); suns = [x or ref for x in suns]
            Qn = np.array([Vector(CN[:3, :3] @ (np.array(l['tg']) - np.array(l['p']))).to_track_quat('-Z', 'Y')[:] for l in suns])   # 太阳沿自己的 -Z 照
            cv = {('rotation_quaternion', i): Qn[:, i] for i in range(4)}
            so = sunobj[wn]; acts.append((so, *action(so, f'{sid}_sunobj', fr, cv)))
            acts.append((so.data, *action(so.data, f'{sid}_sun', fr, {('energy', 0): np.array([l['i'] * SUN_K for l in suns], np.float32),
                         **{('color', i): np.array([l['c'][i] for l in suns], np.float32) for i in range(3)}}, 'LIGHT')))
        # 环境光：uAmb
        g = [r['g'] for r in recs]
        cv = {(f'nodes["{amb.name}"].outputs[0].default_value', i): np.array([x.get('uAmb', [0, 0, 0])[i] for x in g], np.float32) for i in range(3)}
        cv[(f'nodes["{bg.name}"].inputs[1].default_value', 0)] = np.full(n, AMB_K, np.float32)
        acts.append((nt, *action(nt, f'{sid}_sky', fr, cv, 'NODETREE')))
        # 植被风摆的 uniform：uT、uWind 在全局 g 里，其余在 vu[物体名]（向量分量节点名 uWD.0 这样）
        for key, vm in VMAT[wn].items():
            vals = [n.name for n in vm.node_tree.nodes if n.type == 'VALUE']
            if not vals: continue
            def ux(r, nm, key=key):
                b, _, i = nm.partition('.'); v = r['g'].get(b) if b in r['g'] else ((r.get('vu') or {}).get(key) or {}).get(b, 0)
                return v[int(i)] if i else v
            cv = {(f'nodes["{nm}"].outputs[0].default_value', 0): np.array([ux(r, nm) for r in recs], np.float32) for nm in vals}
            acts.append((vm.node_tree, *action(vm.node_tree, f'{sid}_veg_{key}', fr, cv, 'NODETREE')))
        # 人物材质：three.js 每帧的颜色（V.expose 的压暗偏色、头发压冷）、轮廓光、发顶高光 → MToon 输出组的输入
        if vrm_on:
            mats = {}
            for k, r in enumerate(recs):
                for mn, v in ((r.get('vrm') or {}).get('mats') or {}).items(): mats.setdefault(mn, [None] * n)[k] = v
            for mn, seq in mats.items():
                bm = bpy.data.materials.get(mn); og = bm and bm.node_tree and bm.node_tree.nodes.get('Mtoon1Material.Mtoon1Output')
                if not og: continue
                first_v = next(x for x in seq if x); seq = [x or first_v for x in seq]
                ins = {i.name.lower().replace(' ', ''): j for j, i in enumerate(og.inputs)}
                cv = {}
                def put(name, key, comps=3, scale=1.0):
                    j = ins.get(name)
                    if j is None or seq[0].get(key) is None: return
                    v = seq[0][key]
                    if isinstance(v, list):
                        for c in range(min(comps, len(v))): cv[(f'nodes["{og.name}"].inputs[{j}].default_value', c)] = np.array([x[key][c] * scale for x in seq], np.float32)
                    else: cv[(f'nodes["{og.name}"].inputs[{j}].default_value', 0)] = np.array([x[key] * scale for x in seq], np.float32)
                put('litcolor', 'c'); put('shadecolor', 's'); put('emissivefactor', 'e'); put('parametricrimcolor', 'rim')
                put('parametricrimfresnelpower', 'rp'); put('parametricrimlift', 'rl'); put('matcapfactor', 'mc')
                if cv: acts.append((bm.node_tree, *action(bm.node_tree, f'{sid}_mat_{mn}', fr, cv, 'NODETREE')))
        # 点光源（手里的莲灯这类）：按出现顺序编号，每镜一组，只在这一镜亮
        pls = [[l for l in r['lights'] if l['type'] in ('PointLight', 'SpotLight')] for r in recs]
        lights_here = []
        # Blender 点光源只有平方反比：decay ≠ 2 的（海上莲灯 1.1）按人物根（没有人物就相机）处的亮度折算功率
        refp = [np.array(r['vrm']['root'][12:15]) if (r.get('vrm') or {}).get('root') else np.array(r['cam'][:3]) for r in recs]
        for j in range(max((len(x) for x in pls), default=0)):
            seq = [x[j] if j < len(x) else None for x in pls]; ref = next(x for x in seq if x)
            ld = bpy.data.lights.new(f'{sid}_pt{j}', 'POINT'); ld.shadow_soft_size = .05; lo = bpy.data.objects.new(f'{sid}_pt{j}', ld); W[wn].objects.link(lo); lights_here.append(lo)
            ld.use_shadow = any(x and x.get('sh') for x in seq); ld.use_custom_distance = True   # 截断距离照 three.js，不然 EEVEE 按亮度阈值把弱灯整个剪掉
            P3 = np.array([CN[:3, :3] @ np.array((x or ref)['p']) for x in seq])
            en = [x['i'] * POINT_K * float(np.linalg.norm(np.array(x['p']) - q)) ** (2 - x.get('decay', 2)) if x else 0 for x, q in zip(seq, refp)]
            acts.append((lo, *action(lo, f'{sid}_pt{j}_o', fr, {('location', i): P3[:, i] for i in range(3)})))
            acts.append((ld, *action(ld, f'{sid}_pt{j}_l', fr, {('energy', 0): np.array(en, np.float32), ('cutoff_distance', 0): np.array([x['d'] if x and x.get('d') else 1000 for x in seq], np.float32),
                         **{('color', i): np.array([(x or ref)['c'][i] for x in seq], np.float32) for i in range(3)}}, 'LIGHT')))
        # 人物灯光量 A(P)：每镜把所有槽都写上（空槽写 0），不沿用上一镜的值
        if vrm_on:
            if max((len(x) for x in pls), default=0) > LA_N: print(f'{sid}：点光源超过 {LA_N} 盏，人物只算前 {LA_N} 盏（改 LA_N）', flush=True)
            sa = [next((l for l in r['lights'] if l['type'] == 'DirectionalLight'), None) for r in recs]
            cv = {('nodes["sun"].outputs[0].default_value', i): np.array([l['c'][i] * l['i'] / math.pi if l else 0 for l in sa], np.float32) for i in range(3)}
            dirs = np.array([CN[:3, :3] @ (np.array(l['p']) - np.array(l['tg'])) if l else np.array([0, 0, 1.]) for l in sa]); dirs /= np.linalg.norm(dirs, axis=1, keepdims=True)
            cv.update({(f'nodes["sundir"].inputs[{i}].default_value', 0): dirs[:, i] for i in range(3)})
            cv[('nodes["shk"].outputs[0].default_value', 0)] = np.array([1 if l and l.get('sh') else 0 for l in sa], np.float32)
            for j in range(LA_N):
                seq = [x[j] if j < len(x) else None for x in pls]; ref = next((x for x in seq if x), {'p': [0, 0, 0]})
                P3 = np.array([CN[:3, :3] @ np.array((x or ref)['p']) for x in seq])
                cv.update({(f'nodes["p{j}"].inputs[{i}].default_value', 0): P3[:, i] for i in range(3)})
                cv.update({(f'nodes["c{j}"].outputs[0].default_value', i): np.array([x['c'][i] * x['i'] / math.pi if x else 0 for x in seq], np.float32) for i in range(3)})
                cv[(f'nodes["cut{j}"].outputs[0].default_value', 0)] = np.array([x['d'] if x and x.get('d') else 1e6 for x in seq], np.float32)
                cv[(f'nodes["dec{j}"].outputs[0].default_value', 0)] = np.array([x.get('decay', 2) if x else 2 for x in seq], np.float32)
            acts.append((la, *action(la, f'{sid}_la', fr, cv, 'NODETREE')))
        vcp = bk / f'{sid}_vc.npz'; vcs = {}   # 逐顶点捕获的小网格：帧号 → 物体坐标（three）
        if vcp.exists():
            Z = np.load(vcp)
            for k in Z.files:
                if k.endswith('#f') or k not in byname: continue
                vcs[k] = (dict(zip(fr[Z[k + '#f']].round().astype(int).tolist(), range(len(Z[k + '#f'])))), Z[k] @ veg.C3.T.astype(np.float32))
        ias = {}   # 植被的实例属性（灯的 aP/aR、荷叶的 aA/aB）：只在变了的帧记，回调里取不晚于当前帧的最后一次
        iap = bk / f'{sid}_ia.npz'
        if iap.exists():
            Z = np.load(iap)
            for k in Z.files:
                nm = k[:-2]
                if not k.endswith('#f') or nm not in byname: continue
                ats = {k2.split('|', 1)[1]: Z[k2] for k2 in Z.files if k2.startswith(nm + '|')}
                ias[nm] = (fr[Z[k]].round().astype(int).tolist(), [{a: v[i] for a, v in ats.items()} for i in range(len(Z[k]))])
        PER[sid] = {'world': wn, 'acts': acts, 'vrm': vrm_on, 'lights': lights_here, 'vc': vcs, 'ia': ias}

    anim_all = {id(a[0]): a[0] for p in PER.values() for a in p['acts']}

    def on_frame(scene, *_):
        cam = scene.camera; sid = CAM2SHOT.get(cam.name) if cam else None
        if sid is None or scene.get('_mz_shot') == sid: return
        scene['_mz_shot'] = sid; p = PER[sid]
        for wn, coll in W.items(): coll.hide_render = wn != p['world']
        hcoll.hide_render = not p['vrm']
        for q in PER.values():
            for lo in q['lights']: lo.hide_render = q is not p
        mine = {id(a[0]) for a in p['acts']}
        for k, idb in anim_all.items():   # 别的镜头的动作先卸掉，回到导出时的位置
            if k not in mine and idb.animation_data: idb.animation_data.action = None
            if k not in mine and isinstance(idb, bpy.types.Object) and idb.name in base: idb.matrix_world = base[idb.name]; idb.hide_render = False   # 显隐也回到导出时（上一镜关掉的不能留着）
        for idb, act, slot in p['acts']:
            ad = idb.animation_data_create(); ad.action = act; ad.action_slot = slot

    def vc_frame(scene, *_):   # 捕获类植被换上这一帧的顶点；实例属性变过的（主角灯）换上这一帧的实例
        sid = scene.get('_mz_shot'); p = PER.get(sid)
        for nm, (idx, arr) in (p or {}).get('vc', {}).items():
            k = idx.get(scene.frame_current)
            if k is not None: me = byname[nm].data; me.vertices.foreach_set('co', arr[k].ravel()); me.update()
        for nm, (fs, ds) in (p or {}).get('ia', {}).items():
            k = max(bisect.bisect_right(fs, scene.frame_current) - 1, 0); o = byname[nm]
            if o.get('_ia') != f'{sid}:{k}': veg.set_inst(o, ds[k]); o['_ia'] = f'{sid}:{k}'

    bpy.app.handlers.frame_change_pre.append(on_frame)
    bpy.app.handlers.frame_change_pre.append(vc_frame)
    bpy.app.handlers.render_pre.append(on_frame); bpy.app.handlers.render_pre.append(vc_frame)
    print(f'build：植被 {sum(len(v) for v in VOBJ.values())} 个；投影替身 {len(shadows)} 个；{len(PER)} 镜，{sum(len(p["acts"]) for p in PER.values())} 套动作；人物骨骼对上 {len(idx)}/{nb}，整体转向 {"180°" if Gm != Matrix.Identity(4) else "无"}', flush=True)
