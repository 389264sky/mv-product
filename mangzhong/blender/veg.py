"""芒种 · 搬进 Blender 的植被（第二段）。几何和实例来自 tools/export_glb.py 的 blender/assets/<世界>_veg.npz / _veg.json，
种类见 core.js 的 X.blVeg：
  p：three.js 顶点着色器里的风摆照抄成 EEVEE 材质位移（逐顶点、在 GPU 上算，影子跟着动）。公式在 WIND，一个材质 key 一个函数，和 three.js 的 vert 逐句对照；
     一个模板按实例属性画 n 次的（荷叶荷花、纸莲灯）也是 p：实例原点取属性（ORIGIN），实例属性变了（灯群每帧重摆）由 build.py 逐帧套 out/bake/<镜头>_ia.npz；
  s：位移不随时间变（荷塘田埂），建场景时用 numpy 一次算好；
  c：小网格、公式长（彩带、幡），烘焙时逐顶点捕获（out/bake/<镜头>_vc.npz），每帧换顶点。
公式一律按 three 的坐标（Y 朝上）算，最后乘每个实例的 w0..w2（C·mat3(物体矩阵·实例矩阵) 的三列）变成 Blender 世界里的位移。
实测（Blender 5.3 EEVEE）：位移要直接连到材质输出的 Displacement（经 Vector Displacement 节点不生效），按世界坐标；实例属性用 Attribute 节点的 INSTANCER 读。"""
import bpy, json, numpy as np
from mathutils import Matrix

C3 = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]], np.float64)   # three（Y 朝上）→ Blender（Z 朝上）


# ---- core.js 的整数哈希值噪声 h2 / vn / fbm，numpy 照抄（整数运算逐位一样）----
M32 = 0xFFFFFFFF
def _h(x):
    x = x & M32; x ^= x >> 16; x = (x * 0x7feb352d) & M32; x ^= x >> 15; x = (x * 0x846ca68b) & M32; x ^= x >> 16
    return x
def h2(i, j):   # i, j：floor 过的格点（GLSL：_h(uint(i.x) * 1597334677u ^ _h(uint(i.y) * 3812015801u))）
    a = (i.astype(np.int64) & M32).astype(np.uint64); b = (j.astype(np.int64) & M32).astype(np.uint64)
    return _h(((a * 1597334677) & M32) ^ _h((b * 3812015801) & M32)).astype(np.float64) / 4294967295.0
def vn(x, y):
    ix, iy = np.floor(x), np.floor(y); fx, fy = x - ix, y - iy
    fx = fx * fx * fx * (fx * (fx * 6 - 15) + 10); fy = fy * fy * fy * (fy * (fy * 6 - 15) + 10)
    a, b, c, d = h2(ix, iy), h2(ix + 1, iy), h2(ix, iy + 1), h2(ix + 1, iy + 1)
    return (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fy
def fbm(x, y):
    a, s = .5, 0.
    for _ in range(5): s = s + a * vn(x, y); x, y = 1.6 * x - 1.2 * y + 7.3, 1.2 * x + 1.6 * y + 7.3; a *= .5
    return s


# ---- 节点表达式：照 GLSL 的写法拼着色器节点 ----
class E:
    """o = 节点输出口，或 Python 常数（数 / 三元组）；n = 1 标量、3 向量"""
    T = None   # 正在拼的节点树
    def __init__(s, o, n=1): s.o, s.n, s._s = o, n, None
    def __add__(a, b): return _bin('ADD', a, b)
    def __radd__(a, b): return _bin('ADD', b, a)
    def __sub__(a, b): return _bin('SUBTRACT', a, b)
    def __rsub__(a, b): return _bin('SUBTRACT', b, a)
    def __mul__(a, b): return _bin('MULTIPLY', a, b)
    def __rmul__(a, b): return _bin('MULTIPLY', b, a)
    def __truediv__(a, b): return _bin('DIVIDE', a, b)
    def __rtruediv__(a, b): return _bin('DIVIDE', b, a)
    def __neg__(a): return _bin('MULTIPLY', a, -1.0)
    def _c(s, i):
        if isinstance(s.o, tuple): return E(float(s.o[i]))
        if s._s is None: s._s = _node('ShaderNodeSeparateXYZ'); _in(s._s.inputs[0], s)
        return E(s._s.outputs[i])
    x = property(lambda s: s._c(0)); y = property(lambda s: s._c(1)); z = property(lambda s: s._c(2))

def _e(v): return v if isinstance(v, E) else E(tuple(float(c) for c in v), 3) if isinstance(v, (tuple, list)) else E(float(v))
def _k(v): return not isinstance(v.o, bpy.types.NodeSocket)
def _node(kind, **kw):
    n = E.T.nodes.new(kind)
    for a, b in kw.items(): setattr(n, a, b)
    return n
def _in(sock, v):
    v = _e(v)
    if not _k(v): E.T.links.new(v.o, sock)
    elif sock.type == 'VALUE': sock.default_value = v.o
    else: sock.default_value = v.o if isinstance(v.o, tuple) else (v.o,) * 3
def _m(op, *xs):
    n = _node('ShaderNodeMath', operation=op)
    for i, x in enumerate(xs): _in(n.inputs[i], x)
    return E(n.outputs[0])
def _v3(v): v = _e(v); return v if v.n == 3 else vec3(v, v, v)
def _vm(op, *xs, scale=None):
    n = _node('ShaderNodeVectorMath', operation=op)
    for i, x in enumerate(xs): _in(n.inputs[i], _v3(x))
    if scale is not None: _in(n.inputs['Scale'], scale)
    return E(n.outputs['Value'], 1) if op in ('DOT_PRODUCT', 'LENGTH', 'DISTANCE') else E(n.outputs['Vector'], 3)
PYOP = {'ADD': lambda a, b: a + b, 'SUBTRACT': lambda a, b: a - b, 'MULTIPLY': lambda a, b: a * b, 'DIVIDE': lambda a, b: a / b}
def _bin(op, a, b):
    a, b = _e(a), _e(b)
    if a.n == b.n == 1:
        if _k(a) and _k(b): return E(PYOP[op](a.o, b.o))
        if op == 'MULTIPLY' and ((_k(a) and a.o == 1) or (_k(b) and b.o == 1)): return b if _k(a) else a
        if op in ('ADD', 'SUBTRACT') and _k(b) and b.o == 0: return a
        return _m(op, a, b)
    if op == 'MULTIPLY' and 1 in (a.n, b.n): v, s = (b, a) if a.n == 1 else (a, b); return _vm('SCALE', v, scale=s)
    if op == 'DIVIDE' and b.n == 1: return _vm('SCALE', a, scale=1.0 / b)
    return _vm(op, a, b)

def sin(x): return _m('SINE', x)
def cos(x): return _m('COSINE', x)
def exp(x): return _m('EXPONENT', x)
def mn(a, b): return _m('MINIMUM', a, b)
def mx(a, b): return _m('MAXIMUM', a, b)
def pw(a, b): return _m('POWER', a, b)
def clamp(x, a, b): return mn(mx(x, a), b)
def step(e, x): return 1.0 - _m('LESS_THAN', x, e)   # GLSL step(e, x) = x < e ? 0 : 1
def smoothstep(e0, e1, x): t = clamp((x - e0) / (_e(e1) - e0), 0., 1.); return t * t * (3. - 2. * t)
def mix(a, b, t): return a + (b - a) * t
def dot(a, b): return _vm('DOT_PRODUCT', a, b)
def length(a): return _vm('LENGTH', a)
def vec3(x, y, z):
    xs = [_e(v) for v in (x, y, z)]
    if all(_k(v) for v in xs): return E(tuple(v.o for v in xs), 3)
    n = _node('ShaderNodeCombineXYZ')
    for i, v in enumerate(xs): _in(n.inputs[i], v)
    return E(n.outputs[0], 3)

_cache = {}
def U(name, n=1):   # three 的 uniform：每个分量一个 Value 节点（名字 uWD.0 这样），build.py 按烘焙逐镜打关键帧
    def one(nm):
        k = (E.T, nm)
        if k not in _cache: v = _node('ShaderNodeValue'); v.name = v.label = nm; _cache[k] = E(v.outputs[0])
        return _cache[k]
    return one(name) if n == 1 else tuple(one(f'{name}.{i}') for i in range(n))
def A(name, n=1, inst=True):   # 属性：inst = 每个实例一个（INSTANCER）；n = 4 返回 (xyz, w)
    k = (E.T, name, inst)
    if k not in _cache:
        a = _node('ShaderNodeAttribute', attribute_type='INSTANCER' if inst else 'GEOMETRY', attribute_name=name)
        _cache[k] = (E(a.outputs['Vector'], 3), E(a.outputs['Alpha'])) if n == 4 else E(a.outputs['Vector'], 3) if n == 3 else E(a.outputs['Fac'])
    return _cache[k]
def P():   # 顶点的物体坐标（three 坐标）
    k = (E.T, 'P')
    if k not in _cache: b = E(_node('ShaderNodeTexCoord').outputs['Object'], 3); _cache[k] = vec3(b.x, b.z, -b.y)
    return _cache[k]
def inst():   # 实例矩阵的平移 ip、mat3 三列、gl_InstanceID
    return A('ip', 3), (A('i0', 3), A('i1', 3), A('i2', 3)), A('iid')
def tmul(IR, v): return vec3(dot(IR[0], v), dot(IR[1], v), dot(IR[2], v))   # transpose(mat3(instanceMatrix)) * v


# ---- 风摆：返回 transformed − position（three 物体坐标）。对照的 three.js 源码在每个函数的注释里 ----
def w_tuft(p):   # world_river.js tuftM（rvWheat、rvGrass）
    ip, IR, vId = inst(); uT, uWind, uWheat = U('uT'), U('uWind'), U('uWheat'); wd, gu, cu = U('uWD', 2), U('uGust', 4), U('uCut', 4)
    wv = .5 + .5 * sin((ip.x * wd[0] + ip.z * wd[1]) * .2 - uT * .7 + A('fb') * 5.)   # fb = fbm(ip.xz*.03)，按实例算好
    h = clamp(p.y, 0., 2.); hh = h * h
    wl = tmul(IR, vec3(wd[0], 0., wd[1]))
    t = p + wl * (hh * (.10 + .22 * wv * uWheat + .04 * sin(uT * 2.6 + vId)) * uWind) - vec3(0., hh * .05 * wv * uWheat * uWind, 0.)
    q = ((ip.x * gu[0] + ip.z * gu[1]) - gu[2]) / 7.; gs = gu[3] * exp(-(q * q))
    t = t + wl * (hh * gs * .75) - vec3(0., hh * gs * .3, 0.)
    cut = step(cu[0], ip.x) * step(ip.x, cu[2]) * step(cu[1], ip.z) * step(ip.z, cu[3])
    return mix(t, vec3(t.x * .4, mn(t.y, .1), t.z * .4), cut) - p
def w_rice(p):   # world_pond.js pdRice
    ip, IR, vId = inst(); uT, uWind = U('uT'), U('uWind')
    dC = length(vec3(ip.x, 0., ip.z)); k = U('uRice') * (1. - smoothstep(U('uRiceR') - 6., U('uRiceR'), dC)) * step(U('uClr'), dC)
    h = clamp(p.y, 0., 1.); hh = h * h
    return p * k + vec3(hh * (.05 + .05 * sin(uT * 1.7 + ip.x * .4 + ip.z * .3)) * uWind, 0., hh * .03 * sin(uT * 1.3 + vId) * uWind) - p
def w_strand(p):   # world_river.js strandM（柳条）
    ip, IR, _ = inst(); uT, uWind = U('uT'), U('uWind'); wd = U('uWD', 2); aI, aIw = A('aI', 4); aS = A('aS', inst=False)
    L = aI.x; u = aS * L
    ax = vec3(.55 * (1. - exp(-u / .45)) + .03 * u, .45 * (1. - exp(-u / .3)) * aIw - u * smoothstep(0., 1.2, u), 0.)
    wl = tmul(IR, vec3(wd[0], 0., wd[1])); side = vec3(-wl.z, 0., wl.x)
    g = .55 + .30 * sin(uT * .7 - (ip.x * wd[0] + ip.z * wd[1]) * .09 + aI.y * .6) + .15 * sin(uT * 1.6 + aI.z * 6.283 - u * .8)
    disp = (wl * (g * .28 + .05 * sin(uT * 2.3 + aI.y * 9. - u * 1.4)) + side * (sin(uT * 1.15 + aI.z * 6.283 - u * .6) * .09)) * (pw(aS, 1.3) * L * uWind)
    return ax + disp + vec3(0., (disp.x * disp.x + disp.z * disp.z) / (2. * mx(u, .5)) * .5, 0.)
def w_tree(p):   # world_river.js treeM
    _, _, vId = inst(); uT, uWind = U('uT'), U('uWind')
    return vec3(sin(uT * 1.1 * uWind + vId) * .04 * mx(p.y - 2., 0.) * uWind, 0., 0.)
def w_pomleaf(p):   # world_river.js leafM（石榴叶）
    _, _, vId = inst(); uT, uWind = U('uT'), U('uWind')
    return vec3(0., sin(uT * 2.1 + vId * .7) * .025, cos(uT * 1.7 + vId * 1.3) * .02) * (p.x * 4. * uWind)
def w_bam(p):   # world_temple.js bamM（竹竿）
    _, _, vId = inst(); q = mx(p.y, 0.) / 6.
    return vec3(sin(U('uT') * .8 + vId * .7) * .05 * q * q, 0., 0.)
def w_bleaf(p):   # world_temple.js tpBLeaf（竹叶）
    _, _, vId = inst(); uT = U('uT')
    return vec3((sin(uT * 1.3 + vId * .37) * .08 + sin(uT * 2.9 + vId) * .03) * p.y * 2., 0., 0.)
def sel(c, a, b): return mix(b, a, c)   # c 是 0/1：GLSL 的 c ? a : b
def sgn(x): return _m('SIGN', x)
def ab(x): return _m('ABSOLUTE', x)
def rnd2(a, b):   # 代替 three.js 的 h2(vec2(a, b))：整数哈希节点里算不了，用白噪声（值不一样，分布一样）
    n = _node('ShaderNodeTexWhiteNoise', noise_dimensions='3D'); _in(n.inputs['Vector'], vec3(_m('FLOOR', a), _m('FLOOR', b), 0.)); return E(n.outputs['Value'])

def leafmap(rho, th, u, cup, R, sd):   # world_pond.js leafMap
    X = rho * cos(th) * R; Z = rho * sin(th) * R
    wav = (sin(th * 7. + sd * 21.) * .6 + sin(th * 12. + sd * 9.) * .4) * .075 * R * rho * rho * rho * smoothstep(.6, 1., u)
    Y = cup * R * pw(rho, 1.6) + wav
    Rr = R * (.03 + .9 * u * u * u); ph = mn(ab(X) / Rr, 8.)
    rl = vec3(sgn(X) * Rr * sin(ph), Rr * (1. - cos(ph)) + Y * u, Z)
    p = mix(rl, vec3(X, Y, Z), smoothstep(.72, 1., u))
    pz = p.z + R * (1. - u) * .95; al = (1. - u) * 1.5; ca, sa = cos(al), sin(al)
    return vec3(p.x, p.y * ca + pz * sa, -p.y * sa + pz * ca)
def hidden(s, aA):   # GLSL：if (s <= 0. || length(aA.xy) < uClr) gP = vec3(0., -5., 0.)
    return mx(_m('LESS_THAN', s, 1e-6), _m('LESS_THAN', length(vec3(aA.x, aA.y, 0.)), U('uClr')))
def w_leaf(p):   # world_pond.js pdLeaf 的 vnorm（叶 aK=0、梗 aK=1）；gP.xz += aA.xy 由实例平移做（ORIGIN）
    aA, aAw = A('aA', 4); aB, aBw = A('aB', 4); aK = A('aK', inst=False); uv = A('tuv', 3, inst=False)
    d = aB.x; rb = smoothstep(0., 36., U('uRebirth') - d); uW = U('uWither')
    s0 = clamp((U('uLeafF') - d) / U('uLeafS'), 0., 1.) * step(d, U('uExt'))
    s = s0 * (1. - .72 * 4. * rb * (1. - rb) * smoothstep(.1, .5, uW))
    wi = uW * (.55 + .45 * aAw) * (1. - rb)
    e = smoothstep(0., .16, s); u = smoothstep(.2, .78, s); R = aA.z * mix(.3, 1., smoothstep(.08, .95, s)) * (1. - .2 * wi)
    st = step(.5, aB.y)
    top = sel(st, mix(-.25, .04, e) + aB.z * smoothstep(.3, 1., s) * (1. - .55 * wi), mix(-.25, .04, e) * (1. - u) + .012 * u)
    cup = sel(st, mix(.24, -.45, wi), mix(.05, -.12, wi)); tilt = st * (aBw * .55 + wi * 1.2); yaw = aAw * 43.98
    cy, sy, ct, stt = cos(yaw), sin(yaw), cos(tilt), sin(tilt)
    p0 = leafmap(uv.x, uv.y * 6.2832, u, cup, R, aAw)
    g = vec3(p0.x, p0.y * ct - p0.z * stt, p0.y * stt + p0.z * ct)
    leaf = vec3(cy * g.x + sy * g.z, g.y + top, -sy * g.x + cy * g.z)
    v = uv.x; an = uv.y * 6.2832; rs = .005 + .012 * aA.z
    c = mix(vec3(-(aAw - .5) * .25, -.45, .1 * (aAw - .5)), vec3(0., sel(st, top, mn(top, 0.)), 0.), v)
    q = c + vec3(sin(v * 3.1416) * .05 * (aAw - .5) + cos(an) * rs, 0., sin(an) * rs)
    stem = vec3(cy * q.x + sy * q.z, q.y, -sy * q.x + cy * q.z)
    return mix(mix(leaf, stem, step(.5, aK)), vec3(0., -5., 0.), hidden(s0, aA)) - p
def w_flower(p):   # world_pond.js pdFlower 的 vnorm（aF.x：0 瓣、1 莲蓬、2 雄蕊、3 梗）；gP.xz += aA.xy 由实例平移做
    aA, aAw = A('aA', 4); aB, aBw = A('aB', 4); aF, aFw = A('aF', 4, inst=False); uv = A('tuv', 3, inst=False)
    d = aB.x; uFlS = U('uFlS'); rb = smoothstep(0., 36., U('uRebirth') - d); uW = U('uWither')
    sb = clamp((U('uBudF') - d) / uFlS, 0., 1.) * step(d, U('uExt')) * (1. - .75 * 4. * rb * (1. - rb) * smoothstep(.1, .5, uW))
    bl = clamp((U('uBloomF') - d - aAw * 5.) / uFlS, 0., 1.) * step(.001, sb) * (1. - .85 * (1. - rb) * smoothstep(.2, .6, uW))
    wi = uW * (.5 + .5 * aAw) * (1. - rb)
    S = aA.z * .068 * mix(.35, 1., smoothstep(0., .7, sb)); hS = aB.y * smoothstep(0., .8, sb) * (1. - .45 * wi) - .3 * (1. - smoothstep(0., .18, sb))
    ct, stl = cos(aBw), sin(aBw); k0, k1, k2 = step(.5, aF.x), step(1.5, aF.x), step(2.5, aF.x)
    ring = aF.y; phi = aF.z + aB.z; Od = vec3(cos(phi), 0., sin(phi)); Sd = vec3(-sin(phi), 0., cos(phi)); q0, q1 = step(.5, ring), step(1.5, ring)
    def by3(a, b, c): return sel(q1, c, sel(q0, b, a))   # ring 0 / 1 / 2
    br = smoothstep(ring * .12, .62 + ring * .12, bl); L, Wd, r0 = by3(1.55, 1.35, 1.05), by3(.80, .74, .60), by3(.30, .24, .17)
    thb = mix(by3(.30, .20, .10), by3(1.30, .98, .62), br); tht = mix(-.62, thb - .32, br)
    # shortcut: three.js 这里用整数哈希 h2 定哪片花瓣先落，节点里换成白噪声，凋谢那几镜落的瓣和 three.js 不同；要一样就把每朵 23 片的哈希按实例属性存
    fall = smoothstep(.35, .7, wi + rnd2(aFw + ring * 13., aAw * 900.) * .3); thb = thb + fall * .9; tht = tht + fall * 1.3
    v, u = uv.y, uv.x; Pp = Od * r0 + vec3(0., .02 + .03 * ring, 0.)
    for k in range(6):   # GLSL 里 v*6 之前的几段才加（for + break）
        th = mix(thb, tht, (k + .5) / 6.); Pp = Pp + (Od * sin(th) + vec3(0., cos(th), 0.)) * (L / 6. * step(k + .5, v * 6.))
    th = mix(thb, tht, v); In = vec3(0., sin(th), 0.) - Od * cos(th)
    wv = Wd * pw(mx(sin(3.1416 * pw(v, .72)), 0.), .6) * (1. - .2 * v); cupK = .5 - .15 * br
    petal = (Pp + Sd * (u * wv) + In * (cupK * u * u * wv)) * (1. - step(.98, fall))
    an = uv.x * 6.2832; pod = vec3(cos(an) * aF.y, aF.z, sin(an) * aF.y) * mix(.75, 1.05, bl) + vec3(0., .01, 0.)
    O2 = vec3(cos(aF.y), 0., sin(aF.y))
    stam = (O2 * (.026 + .035 * v * (.3 + .7 * bl)) + vec3(0., .004 + .03 * v * (1. - .3 * bl), 0.) + vec3(-O2.z, 0., O2.x) * ((uv.x - .5) * .006)) * (1. - wi)
    a3 = uv.y * 6.2832; stem = vec3(sin(uv.x * 3.1416) * .4 * (aAw - .5) + cos(a3) * .07, mix(-4.5, hS / S - .1, uv.x), sin(a3) * .07)
    g = sel(k0, sel(k1, sel(k2, stem, stam), pod), petal)
    g = sel(k2, g, vec3(g.x, g.y * ct - g.z * stl, g.y * stl + g.z * ct) + vec3(0., hS / S, 0.))   # 梗以外：倾斜，抬到梗顶
    return mix(g * S, vec3(0., -5., 0.), hidden(sb, aA)) - p
def w_lantern(p):   # lantern3d.js：transformed = lnRot(uT) * (q * aP.w/.16) + lnPos(uT)，q = 火苗抖过的 position；lnPos 里的 aP.xyz 由实例平移做
    aP, aPw = A('aP', 4); aR, aRw = A('aR', 4); aK = A('aK', inst=False); t = U('uT'); fw = U('uFlow', 3); uSpin, uBob, uRise, uWander = U('uSpin'), U('uBob'), U('uRise'), U('uWander')
    sd = aR.y; flame = step(10.5, aK) * (1. - step(11.5, aK))
    fl = sin(t * 9. + sd * 50.) * .5 + sin(t * 14.3 + sd * 20.) * .3; hy = clamp((p.y - .060) / .046, 0., 1.); hh = hy * hy
    q = (p + vec3(fl * .0035 * hh, (p.y - .060) * .12 * fl, sin(t * 7.1 + sd * 9.) * .003 * hh) * flame) * (aPw / .16)
    a = aR.x + uSpin * t * (.6 + .8 * sd) * (step(.5, sd) * 2. - 1.)
    tx = aRw * sin(t * .9 + sd * 7.) + .05 * uBob * sin(t * 1.7 + sd * 11.); tz = aRw * cos(t * .8 + sd * 5.) + .05 * uBob * sin(t * 1.3 + sd * 3.)
    ca, sa = cos(a), sin(a); v1 = vec3(ca * q.x + sa * q.z, q.y, -sa * q.x + ca * q.z)
    cx, sx = cos(tx), sin(tx); v2 = vec3(v1.x, cx * v1.y - sx * v1.z, sx * v1.y + cx * v1.z)
    cz, sz = cos(tz), sin(tz); v3 = vec3(cz * v2.x - sz * v2.y, sz * v2.x + cz * v2.y, v2.z)
    k = .8 + .4 * sd
    pos = vec3(fw[0] * t * k + sin(t * .21 + sd * 40.) * .35 * uWander, fw[1] * t * k + uRise * t * (.7 + .6 * sd) + sin(t * 1.3 + sd * 20.) * .010 * uBob * aPw / .16,
               fw[2] * t * k + cos(t * .17 + sd * 31.) * .35 * uWander)
    return v3 + pos - p

# 一个模板按实例属性画 n 次的（InstancedBufferGeometry）：实例原点（three 坐标）取哪个属性
ORIGIN = {'pdLeaf': lambda a: np.stack([a['aA'][:, 0], np.zeros(len(a['aA'])), a['aA'][:, 1]], 1), 'pdFlower': lambda a: np.stack([a['aA'][:, 0], np.zeros(len(a['aA'])), a['aA'][:, 1]], 1),
          'lanternH': lambda a: a['aP'][:, :3], 'lanternC': lambda a: a['aP'][:, :3]}
REACH = {'rvStrand': 9., 'pdLeaf': 1.5, 'pdFlower': 2., 'lanternH': 300., 'lanternC': 300.}   # 最大位移（米）：柳条 aI.x（条长）最长 8.3 米；灯随 uT 一直漂（uFlow·t、uRise·t）
WIND = {'pdLeaf': w_leaf, 'pdFlower': w_flower, 'lanternH': w_lantern, 'lanternC': w_lantern, 'rvWheat': w_tuft, 'rvGrass': w_tuft, 'pdRice': w_rice, 'rvStrand': w_strand, 'rvTree': w_tree, 'rvPomLeaf': w_pomleaf, 'tpBam': w_bam, 'tpBLeaf': w_bleaf}

def ridge(P, M):   # world_pond.js pdRidge：iw = instanceMatrix*position，按 iw.xz 的噪声挪 z、y（不随时间）。P (n,3)，M (k,4,4) → 每个实例挪过的物体坐标 (k,n,3)
    iw = np.einsum('kij,nj->kni', M[:, :3, :3], P) + M[:, None, :3, 3]; x, z = iw[..., 0], iw[..., 2]
    out = np.broadcast_to(P, iw.shape).copy()
    shore = np.clip((np.hypot(x, z) - 17.) / 33., 0., 1.)
    out[..., 2] += (fbm(x * .05, z * .05) - .5) * 1.4 + (vn(x * .18, z * .18) - .5) * .45
    out[..., 1] += (vn(x * .35, z * .35) - .5) * .08 * (P[:, 1] >= -.07) - .34 * shore * shore * (3. - 2. * shore)
    return out


# ---- 建 Blender 物体 ----
def mesh(name, V, F, at=None):   # V (n,3) Blender 坐标，F (m,3) 三角形
    me = bpy.data.meshes.new(name); me.vertices.add(len(V)); me.vertices.foreach_set('co', np.ascontiguousarray(V, np.float32).ravel())
    if len(F):
        me.loops.add(F.size); me.loops.foreach_set('vertex_index', F.astype(np.int32).ravel())
        me.polygons.add(len(F)); me.polygons.foreach_set('loop_start', np.arange(0, F.size, 3, dtype=np.int32))
    for k, (dom, a) in (at or {}).items():
        a = np.asarray(a, np.float32); n = 1 if a.ndim == 1 else a.shape[1]
        typ = {1: 'FLOAT', 2: 'FLOAT2', 3: 'FLOAT_VECTOR', 4: 'FLOAT_COLOR'}[n]
        me.attributes.new(k, typ, dom).data.foreach_set('color' if n == 4 else 'vector' if n in (2, 3) else 'value', a.ravel())
    me.update(); return me

def mat_of(nm, key, kind):   # 每个物体一份：风摆的 uniform 按物体逐镜打关键帧（几盏灯共用 key，参数各不一样）
    m = bpy.data.materials.new('veg_' + nm); m.use_nodes = True; T = m.node_tree
    b = T.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (.12, .2, .06, 1) if key != 'pdRidge' else (.25, .2, .12, 1); b.inputs['Roughness'].default_value = 1.
    for k in ('Specular IOR Level', 'Metallic'): b.inputs[k].default_value = 0.
    if kind == 'p':
        m.displacement_method = 'DISPLACEMENT'; E.T = T
        d = WIND[key](P()); w = A('w0', 3), A('w1', 3), A('w2', 3)
        _in(T.nodes['Material Output'].inputs['Displacement'], w[0] * d.x + w[1] * d.y + w[2] * d.z)
    return m

def gn_instance(src):   # 点 → 实例（几何取 src），每个实例的变换取点属性 xf（4×4）
    g = bpy.data.node_groups.new('veg_inst_' + src.name, 'GeometryNodeTree')
    g.interface.new_socket('Geometry', in_out='INPUT', socket_type='NodeSocketGeometry'); g.interface.new_socket('Geometry', in_out='OUTPUT', socket_type='NodeSocketGeometry')
    N, L = g.nodes, g.links; gi, go = N.new('NodeGroupInput'), N.new('NodeGroupOutput')
    io, oi, st, na = N.new('GeometryNodeInstanceOnPoints'), N.new('GeometryNodeObjectInfo'), N.new('GeometryNodeSetInstanceTransform'), N.new('GeometryNodeInputNamedAttribute')
    oi.inputs['Object'].default_value = src; na.data_type = 'FLOAT4X4'; na.inputs['Name'].default_value = 'xf'
    L.new(gi.outputs[0], io.inputs['Points']); L.new(oi.outputs['Geometry'], io.inputs['Instance'])
    L.new(io.outputs[0], st.inputs['Instances']); L.new(na.outputs['Attribute'], st.inputs['Transform']); L.new(st.outputs[0], go.inputs[0])
    return g

C4 = np.block([[C3, np.zeros((3, 1))], [np.zeros((1, 3)), np.ones((1, 1))]])
def inst_attrs(me, key, mw, IM, iat):
    """写每个实例的属性：IM (n,4,4) three 实例矩阵（模板按属性画的，平移取 ORIGIN），iat 实例属性（three 原样）。xf = Blender 里的实例变换"""
    n = len(IM)
    if key in ORIGIN: IM = IM.copy(); IM[:, :3, 3] = ORIGIN[key](iat)
    W3 = np.einsum('ij,jk,nkl->nil', C3, mw[:3, :3], IM[:, :3, :3])   # 位移 three 物体坐标 → Blender 世界
    xf = np.einsum('ij,njk,kl->nil', C4, IM, C4.T)
    pat = {'ip': IM[:, :3, 3], 'i0': IM[:, :3, 0], 'i1': IM[:, :3, 1], 'i2': IM[:, :3, 2], 'iid': np.arange(n, dtype=np.float32), 'w0': W3[:, :, 0], 'w1': W3[:, :, 1], 'w2': W3[:, :, 2], **iat}
    if WIND[key] is w_tuft: pat['fb'] = fbm(IM[:, 0, 3] * .03, IM[:, 2, 3] * .03)
    if len(me.vertices) != n: me.clear_geometry(); me.vertices.add(n)
    me.vertices.foreach_set('co', np.ascontiguousarray(xf[:, :3, 3], np.float32).ravel())
    for k, a in pat.items():
        a = np.asarray(a, np.float32); a = a[:, 0] if a.ndim == 2 and a.shape[1] == 1 else a; c = 1 if a.ndim == 1 else a.shape[1]
        at = me.attributes.get(k) or me.attributes.new(k, {1: 'FLOAT', 2: 'FLOAT2', 3: 'FLOAT_VECTOR', 4: 'FLOAT_COLOR'}[c], 'POINT')
        at.data.foreach_set('color' if c == 4 else 'vector' if c in (2, 3) else 'value', a.ravel())
    at = me.attributes.get('xf') or me.attributes.new('xf', 'FLOAT4X4', 'POINT'); at.data.foreach_set('value', xf.transpose(0, 2, 1).astype(np.float32).ravel())
    me.update()

def build_world(root, wn, coll):
    """建这个世界的植被，返回 {名字: 物体}（名字 = 烘焙用的 blid，会动、显隐照常按烘焙打关键帧）和 {名字: 材质}"""
    f = root / 'blender' / 'assets' / f'{wn}_veg.json'
    if not f.exists(): return {}, {}
    man = json.loads(f.read_text(encoding='utf-8')); Z = np.load(root / 'blender' / 'assets' / f'{wn}_veg.npz')
    objs, mats = {}, {}
    for nm, v in man.items():
        key, kind = v['key'], v['kind']; mw = np.array(v['mw'], np.float64).reshape(4, 4).T   # 列主序
        Pt = Z[f'{nm}|position'].astype(np.float64); F = Z[f'{nm}|index'].reshape(-1, 3) if f'{nm}|index' in Z else np.arange(len(Pt)).reshape(-1, 3)
        ren = {'uv': 'tuv', 'color': 'tcol'}   # 不叫 uv：Blender 会当 UV 贴图
        vat = {ren.get(k, k): ('POINT', Z[f'{nm}|{k}'][:, 0] if Z[f'{nm}|{k}'].shape[1] == 1 else Z[f'{nm}|{k}']) for k, ins in v['at'].items() if not ins and k not in ('position', 'normal')}
        Mo = C4 @ mw @ C4.T   # 物体的世界矩阵（Blender）
        m = mats[nm] = mat_of(nm, key, kind)
        if kind == 'p':
            n = v['n']; IM = Z[f'{nm}|im'].astype(np.float64).reshape(-1, 4, 4).transpose(0, 2, 1) if f'{nm}|im' in Z else np.tile(np.eye(4), (n, 1, 1))
            # 包围盒按没位移的网格算：柳条整条靠位移垂下来，树冠在画外时整株会被剔掉。加两个不连面的散点（不渲）把包围盒撑到最大位移
            R = REACH.get(key, 1.); pad = np.array([[-R] * 3, [R] * 3])
            vat = {k: (d, np.concatenate([a, np.zeros((2,) + a.shape[1:], a.dtype)])) for k, (d, a) in vat.items()}
            src = bpy.data.objects.new(nm + '#m', mesh(nm + '#m', np.concatenate([Pt @ C3.T, pad]), F, vat)); src.data.materials.append(m); src.hide_render = True; coll.objects.link(src)
            pm = bpy.data.meshes.new(nm); inst_attrs(pm, key, mw, IM, {k: Z[f'{nm}|{k}'][:n] for k, ins in v['at'].items() if ins})
            o = bpy.data.objects.new(nm, pm); o.modifiers.new('veg', 'NODES').node_group = gn_instance(src); o['veg_key'] = key; o['veg_mw'] = mw.ravel().tolist(); o['veg_isz'] = {k: int(Z[f'{nm}|{k}'].shape[1]) for k, ins in v['at'].items() if ins}
        elif kind == 's':
            IM = Z[f'{nm}|im'].astype(np.float64).reshape(-1, 4, 4).transpose(0, 2, 1)
            loc = ridge(Pt, IM); Vw = np.einsum('kij,knj->kni', IM[:, :3, :3], loc) + IM[:, None, :3, 3]
            Fa = (F[None] + (np.arange(len(IM)) * len(Pt))[:, None, None]).reshape(-1, 3)
            o = bpy.data.objects.new(nm, mesh(nm, Vw.reshape(-1, 3) @ C3.T, Fa)); o.data.materials.append(m)
        else:
            o = bpy.data.objects.new(nm, mesh(nm, Pt @ C3.T, F)); o.data.materials.append(m)
        o.matrix_world = Matrix(Mo.tolist()); coll.objects.link(o); objs[nm] = o   # 要用 Matrix：直接给列表会按列读
        o.visible_shadow = bool(v['cast'])   # 投不投影照 three.js（麦、草、柳条不投：一大片互相遮住，夕阳里麦穗的金色就没了；接收别人的影子照常）
    return objs, mats

def set_inst(o, ia):   # 烘焙里实例属性变了（主角灯每帧重摆）：重写这个物体的实例。ia = {属性: 展平的数}；只用于模板按属性画的（ORIGIN 里的）
    iat = {k: np.asarray(a, np.float32).reshape(-1, o['veg_isz'][k]) for k, a in ia.items()}
    inst_attrs(o.data, o['veg_key'], np.array(o['veg_mw'], np.float64).reshape(4, 4), np.tile(np.eye(4), (len(next(iter(iat.values()))), 1, 1)), iat)
