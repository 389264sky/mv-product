// world_temple.js —— 山寺世界 MZ.temple：大殿（金佛、背光、供桌、烛台、香炉、蒲团、经案、侧窗外荷塘）、长廊（朱红柱、美人靠、檐下灯笼、青砖、竹、荷缸、水边、尽头木门）、
// 殿前月台和荷缸、石阶、山门、远山，水廊下的溪水和河底泥沙（念珠落下去的地方）。暮色 + 烛光。
// 用法（照 world_river.js）：
//   const T = MZ.temple, w = T.w;                         // X.world：{ sc, cam, sun, hemi, sky }
//   T.cam([x,y,z], [tx,ty,tz], fov)
//   T.lamps([{ p:[x,y,z], k, c:[r,g,b], r }…])            // 最多 16 盏画出来的灯（灯笼、烛火）给景物打暖光（不投影）；她（MToon）只认 T.pl 里 4 盏真点光
//   const ro = T.set({ t, sunA, sunE, under, post })       // 设天色和光、返回 X.render 参数；t 用 T.lt(全片秒)（本段内秒数，着色器用）
//   T.P：地标（米）。大殿：殿门在 z=0、佛在 z≈-11.25；长廊轴 x=40、尽头门在 z=4；殿前荷缸 T.P.vat；念珠挂点 T.P.beads
(() => {
const MZ = window.MZ = window.MZ || {}; MZ.S = MZ.S || {};
const TP = MZ.temple = {};
TP.T0 = 108;   // 本段着色器时间的零点（全片秒）：数值小、不丢精度，跨镜头连续
TP.lt = (t) => t - TP.T0;
MZ.X.build.push((X, THREE, M) => {
  const V = X.V3, U = (v) => ({ value: v }), S = M.smooth, TAU = M.TAU, H = M.hash;
  const w = TP.w = X.world(6000), sc = w.sc; w.cam.near = .012;
  const v4 = () => Array.from({ length: 16 }, () => new THREE.Vector4());
  const u = TP.u = { uTL: U(v4()), uTLC: U(v4()), uLT: U(99), uRead: U(-1), uCover: U(0), uBedY: U(-1.45), uDay: U(1), uRip: U(Array.from({ length: 8 }, () => new THREE.Vector4(0, 0, -99, 0))), uWY: U(-.55), uUnder: U(0), uDoor: U(0), uLotus: U(0), uSway: U(0) };
  // 画出来的灯：sum k/(1+r²·f)·兰伯特；她不吃这个（MToon 只认真光源）
  const TG = /* glsl */`
    uniform vec4 uTL[16]; uniform vec4 uTLC[16]; uniform float uLT, uRead, uCover, uBedY, uDay, uWY, uUnder, uDoor, uLotus, uSway; uniform vec4 uRip[8];
    vec3 tlight(vec3 wp, vec3 n){ vec3 s = vec3(0.); for(int i=0;i<16;i++){ vec4 L = uTL[i]; if(L.w<=0.) continue; vec3 d = L.xyz-wp; float r2 = dot(d,d)+.0025; float k = L.w/(1.+r2*uTLC[i].w); s += uTLC[i].rgb*k*(.22+.78*max(dot(n, d*inversesqrt(r2)),0.)); } return s; }
    #define jl(d, w) (1. - smoothstep(w, w + fwidth(d)*1.5 + 1e-5, d))
    #ifdef gl_FragColor
    float lnz(float d, float w){ return 1. - smoothstep(w*.5, w*.5 + fwidth(d)*1.3 + 1e-6, abs(d)); }
    #else
    float lnz(float d, float w){ return 0.; }
    #endif
    vec3 gbShade(vec3 c, float fr, float k){ return c * (1. - k*.34*smoothstep(.45, 1., fr)); }`;
  const LATE = 'outgoingLight += diffuseColor.rgb * tlight(vWP, Nw);';
  const mk = (o) => X.mat({ rough: .8, ...o, u: u, decl: TG + (o.decl || ''), rim: o.rim ?? 0, late: LATE + (o.late || '') + ` outgoingLight = gbShade(outgoingLight, fr, ${(o.gb ?? .5).toFixed(2)});` });
  const ENV = X.env({ zen: [.10, .05, .03], hor: [.55, .30, .12], gnd: [.10, .05, .025], sun: [1.4, .8, .35] });
  TP.P = { buddha: V(0, 1.68, -11.25), altar: V(0, .95, -6.05), burner: V(0, 0, -3.4), desk: V(6.2, .36, -5.0), vat: V(2.35, 0, 1.25), corrX: 40, door: V(40, 0, 4.04), beads: V(42.68, 2.72, 20.2), bedY: -1.45, waterY: -.55, hair: V(-.55, .967, -6.0), pin: V(.32, .967, -5.86) };
  const add = (geo, mat, x = 0, y = 0, z = 0, par = sc, sh = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = sh; par.add(m); return m; };
  const lathe = (pr, seg = 48, phi0 = Math.PI) => new THREE.LatheGeometry(pr.map(([r, y]) => new THREE.Vector2(r, y)), seg, phi0, TAU);
  const merge = MZ.river.merge;
  // 变粗细的管子：pts 控制点、rad(u) 半径
  const tube = (pts, rad, nT = 32, nR = 14) => { const cv = new THREE.CatmullRomCurve3(pts.map(p => V(...p))), g = new THREE.TubeGeometry(cv, nT, 1, nR, false), P = g.attributes.position;
    for (let i = 0; i <= nT; i++) { const c = cv.getPointAt(i / nT), r = typeof rad === 'function' ? rad(i / nT) : rad; for (let j = 0; j <= nR; j++) { const k = i * (nR + 1) + j; P.setXYZ(k, c.x + (P.getX(k) - c.x) * r, c.y + (P.getY(k) - c.y) * r, c.z + (P.getZ(k) - c.z) * r); } }
    g.computeVertexNormals(); return g; };
  const xf = (g, o = {}) => { const m = new THREE.Matrix4().compose(V(...(o.p || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r || [0, 0, 0]), o.ord || 'XYZ')), V(...(o.s || [1, 1, 1]))); g.applyMatrix4(m); return g; };
  TP.add = add; TP.tube = tube; TP.xf = xf; TP.mk = mk;

  // ================= 材质 =================
  const lacq = mk({ key: 'tpLacq', rough: .34, gb: .45, more: { envMap: ENV, envMapIntensity: .55 }, color: `float g = vn(vec2(vOP.y*2.6, atan(vOP.z,vOP.x)*5.)); dc = vec3(.31,.032,.022)*(.80+.35*g); float wr = smoothstep(.58,.82, fbm(vWP.xy*2.5+vWP.z*1.7)); dc = mix(dc, vec3(.12,.042,.026), wr*.35);` });
  const wood = mk({ key: 'tpWood', rough: .62, color: `float g = vn(vec2(dot(vWP.xz, vec2(.7,.7))*3.+vWP.y*.4, vWP.y*28.+vn(vWP.xz*9.)*3.)); dc = vec3(.17,.055,.03)*(.75+.45*g);` });
  const woodL = mk({ key: 'tpWoodL', rough: .55, color: `float g = vn(vec2(vOP.x*2.+vOP.z*2., vOP.y*40.+vn(vOP.xz*12.)*4.)); dc = vec3(.30,.13,.06)*(.75+.4*g);` });
  const brick = mk({ key: 'tpBrick', rough: .6, gb: .2, color: `vec2 g = vWP.xz/.6; vec2 id = floor(g), f = fract(g); float e = min(min(f.x,1.-f.x),min(f.y,1.-f.y))*.6; float k = h2(id);
      dc = mix(vec3(.050,.056,.062), vec3(.095,.10,.108), k)*(.82+.34*fbm(vWP.xz*2.7)); dc *= .9+.2*vn(vWP.xz*40.); dc = mix(dc, vec3(.018,.018,.02), jl(e, .007)*.85);`,
    roughf: 'roughnessFactor = mix(.62, .34, h2(floor(vWP.xz/.6)+5.)*.8);' });
  const brickC = mk({ key: 'tpBrickC', rough: .7, gb: .2, color: `vec2 g = vec2(vWP.x/.42, vWP.z/.21); g.x += .5*mod(floor(g.y),2.); vec2 id = floor(g), f = fract(g); float e = min(min(f.x,1.-f.x)*.42,min(f.y,1.-f.y)*.21); float k = h2(id+9.);
      dc = mix(vec3(.05,.058,.066), vec3(.10,.108,.118), k)*(.8+.35*fbm(vWP.xz*3.1)); dc = mix(dc, vec3(.02,.02,.022), jl(e, .005)*.8); dc = mix(dc, vec3(.03,.05,.03), smoothstep(.62,.8,fbm(vWP.xz*1.3))*.4);` });
  const stone = mk({ key: 'tpStone', rough: .82, gb: .35, color: `vec2 q = vec2((vWP.x+vWP.z)/.58, vWP.y/.34); q.x += .5*mod(floor(q.y),2.); vec2 f = fract(q); float e = min(min(f.x,1.-f.x)*.58, min(f.y,1.-f.y)*.34); float blk = h2(floor(q)+3.);
      dc = mix(vec3(.16,.155,.14), vec3(.30,.285,.25), .45*blk + .55*fbm(vWP.xz*1.2+vWP.y*1.4))*(.86+.24*vn(vWP.xy*28.+vWP.z*22.)); dc = mix(dc, vec3(.04,.045,.04), jl(e, .006)*.65);
      dc = mix(dc, vec3(.05,.095,.055), smoothstep(.6,.85,fbm(vWP.xz*2.2+vWP.y*1.6))*.42*(1.-smoothstep(-.4,.2,vWP.y)));` });
  const plaster = mk({ key: 'tpPlaster', rough: .9, gb: .3, color: `dc = vec3(.36,.11,.055)*(.8+.3*fbm(vWP.xy*.7+vWP.z*.6)); dc *= .92+.1*vn(vWP.xy*25.+vWP.z*20.); dc = mix(dc, vec3(.25,.07,.04), smoothstep(1.2,.0,vWP.y)*.5);` });
  const plasterW = mk({ key: 'tpPlasterW', rough: .88, gb: .28, color: `float pl = fbm(vWP.xy*.55+vWP.z*.45); dc = mix(vec3(.52,.49,.44), vec3(.70,.66,.58), pl)*(.9+.14*vn(vWP.xy*14.));
      dc = mix(dc, vec3(.16,.16,.15)*(.85+.25*vn(vWP.xy*12.)), 1.-smoothstep(.45,.68, vWP.y)); dc = mix(dc, vec3(.22,.23,.20), smoothstep(1.1,.1,vWP.y)*smoothstep(.52,.78,fbm(vWP.xz*2.8+vWP.y*3.2))*.55);` });
  const tile = mk({ key: 'tpTile', rough: .55, gb: .4, side: THREE.DoubleSide, color: `float tl = abs(fract(vUvX.x*24.)-.5)*2.; dc = mix(vec3(.02,.025,.03), vec3(.075,.085,.09), smoothstep(.1,.85,tl))*(.8+.4*vn(vUvX*vec2(30.,60.))); dc *= .85+.15*step(.08, fract(vUvX.y*14.));` });
  // 彩画梁枋：沿梁长（本地 x）青绿相间、金线、旋花
  const beam = mk({ key: 'tpBeam', rough: .7, gb: .3, color: `float s = vOP.x, y = vOP.y; float b = fract(s/1.4); vec3 qing = vec3(.020,.075,.20), lv = vec3(.06,.22,.15);
      dc = mix(qing, lv, step(.5, fract(s/1.4 + .25))); dc = mix(dc, dc*1.9+.03, smoothstep(.25,.0,abs(fract(s/.35)-.5))*.25);
      vec2 c = vec2((fract(s/1.4+.5)-.5)*1.4, y); float r = length(c); dc = mix(dc, vec3(.55,.36,.08), lnz(r-.13, .018)+lnz(r-.07,.014)); dc = mix(dc, vec3(.35,.04,.02), smoothstep(.045,.035,r));
      float ed = min(b, 1.-b)*1.4; dc = mix(dc, vec3(.62,.42,.10), lnz(ed-.06, .018)); dc = mix(dc, vec3(.25,.03,.02), smoothstep(.04,.02,ed));` });
  const paperRed = mk({ key: 'tpLan', rough: .7, gb: .2, side: THREE.DoubleSide, vary: 'varying float vId;', vert: 'vId = float(gl_InstanceID);',
    color: `float rib = lnz(fract(atan(vOP.z,vOP.x)/6.2832*16.)-.5, .06); dc = vec3(.55,.05,.03)*(.85+.2*vn(vOP.xy*60.)); dc = mix(dc, vec3(.12,.02,.01), rib*.6);`,
    emis: `float rib = lnz(fract(atan(vOP.z,vOP.x)/6.2832*16.)-.5, .06); float yy = vOP.y/.21; em = vec3(1.9,.42,.12)*(1.-yy*yy*.7)*(1.-rib*.65)*(.9+.2*vn(vOP.xy*40.)) * (.9+.1*sin(uLT*7.+vId*3.1));` });
  const brass = mk({ key: 'tpBrass', rough: .35, metal: .85, c: 0xffffff, gb: .2, more: { envMap: ENV, envMapIntensity: .9 }, color: 'dc = vec3(.55,.36,.12)*(.8+.3*fbm(vWP.xy*30.+vWP.z*20.));' });
  const bronze = mk({ key: 'tpBronze', rough: .42, metal: .78, c: 0xffffff, gb: .24, more: { envMap: ENV, envMapIntensity: .85 }, color: `float p = smoothstep(.52,.82, fbm(vOP.xy*12.+vOP.z*10.)); float rim = lnz(fract(vOP.y*22.)-.5, .04);
      dc = mix(vec3(.24,.15,.08), vec3(.14,.18,.13), p*.45)*(.86+.26*vn(vOP.xz*55.)); dc = mix(dc, vec3(.42,.29,.13), rim*.35);` });
  const silk = mk({ key: 'tpSilk', rough: .5, side: THREE.DoubleSide, color: `dc = vec3(.62,.40,.06)*(.85+.2*vn(vUvX*vec2(80.,4.))); float b = min(vUvX.y, 1.-vUvX.y); dc = mix(dc, vec3(.40,.04,.03), smoothstep(.12,.1,b)); dc = mix(dc, vec3(.75,.55,.15), lnz(b-.06, .01));` });
  const cloth = mk({ key: 'tpCloth', rough: .72, side: THREE.DoubleSide, color: `float wv = .88 + .16*vn(vWP.xy*vec2(140.,22.)+vWP.z*60.); dc = vec3(.34,.032,.026)*wv; float y = vWP.y; float bd = smoothstep(.70,.72,y)*smoothstep(.93,.91,y);
      vec2 q = vec2(vWP.x*16., (y-.815)*16.); vec2 df = abs(fract(q)-.5); float pat = lnz(abs(df.x+df.y)-.36, .045) + lnz(abs(df.x-.25)+abs(df.y-.25)-.18, .04)*.6;
      dc = mix(dc, vec3(.64,.44,.11), clamp(bd*(.22+.65*pat), 0., 1.)); dc = mix(dc, vec3(.68,.46,.12), lnz(y-.70, .006)+lnz(y-.93,.006));
      dc = mix(dc, vec3(.62,.42,.10), lnz(y-.15, .016)*.85);` });
  // ================= 大殿 =================
  const hall = new THREE.Group(); sc.add(hall); TP.hall = hall;
  // 殿内地坪和月台在檐柱位置对接，防止同高度的两层砖面争抢深度。
  const porchStart = 2.6, floorBack = -15.2, baseBack = -15.3;
  add(new THREE.BoxGeometry(19.6, .5, porchStart - floorBack), brick, 0, -.25, (porchStart + floorBack) / 2, hall);
  add(new THREE.BoxGeometry(19.8, 1.5, porchStart - baseBack), stone, 0, -1.26, (porchStart + baseBack) / 2, hall);
  // 天花（藻井）、墙
  const ceil = mk({ key: 'tpCeil', rough: .8, side: THREE.DoubleSide, color: `vec2 g = vWP.xz/1.3; vec2 id = floor(g), f = fract(g)-.5; float e = max(abs(f.x),abs(f.y)); dc = mix(vec3(.03,.11,.08), vec3(.015,.05,.13), smoothstep(.36,.34,e));
      float r = length(f); dc = mix(dc, vec3(.55,.36,.08), lnz(r-.22, .03)+lnz(r-.12,.02)+lnz(e-.43,.03)); dc = mix(dc, vec3(.4,.05,.03), smoothstep(.06,.04,r)); for(int k=0;k<8;k++){ float a = float(k)*.785; vec2 d = vec2(cos(a),sin(a)); dc = mix(dc, vec3(.62,.42,.12)*.9, smoothstep(.045,.0,length(f-d*.17))*.8); }` });
  add(new THREE.PlaneGeometry(18, 14.6).rotateX(Math.PI / 2), ceil, 0, 8.4, -7.3, hall);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(.4, 8.6, 14.6), plaster, sx * 9.2, 4.3, -7.3, hall);
  add(new THREE.BoxGeometry(18.8, 8.6, .4), plaster, 0, 4.3, -14.8, hall);
  // 侧窗（右墙 x=9.2，经案旁）：挖一个窗洞 —— 用墙块拼
  hall.children.filter(c => c.position.x > 9).forEach(c => hall.remove(c));
  for (const [z0, z1, y0, y1] of [[-14.6, -6.3, 0, 8.6], [-3.7, 0, 0, 8.6], [-6.3, -3.7, 0, .55], [-6.3, -3.7, 2.75, 8.6]]) add(new THREE.BoxGeometry(.4, y1 - y0, z1 - z0), plaster, 9.2, (y0 + y1) / 2, (z0 + z1) / 2, hall);
  { const fr = (w_, h_, d_, x, y, z) => add(new THREE.BoxGeometry(w_, h_, d_), woodL, x, y, z, hall);
    fr(.5, .1, 2.7, 9.2, .55, -5.0); fr(.5, .1, 2.7, 9.2, 2.75, -5.0); fr(.5, 2.3, .1, 9.2, 1.65, -6.3); fr(.5, 2.3, .1, 9.2, 1.65, -3.7);
    for (let i = 1; i < 6; i++) fr(.06, 2.2, .04, 9.32, 1.65, -6.3 + i * 2.6 / 6);   // 直棂
    for (const sz of [-1, 1]) { const sh = add(new THREE.BoxGeometry(.05, 2.2, 1.3), woodL, 9.55 + .45, 1.65, -5.0 + sz * 1.8, hall); sh.rotation.y = sz * .9; } }
  // 柱、柱础、梁、额枋
  const colG = merge([new THREE.CylinderGeometry(.27, .3, 8.4, 28, 6).translate(0, 4.2, 0)]), baseG = lathe([[0, 0], [.46, 0], [.46, .08], [.42, .14], [.36, .2], [.32, .26], [0, .26]], 28);
  const cols = []; for (const z of [-12.2, -8.4, -3.6]) for (const x of [-5.2, 5.2]) cols.push([x, z]); for (const x of [-9, -5.4, -1.8, 1.8, 5.4, 9]) cols.push([x, 0]); for (const x of [-9, -5.4, -1.8, 1.8, 5.4, 9]) cols.push([x, 2.6]);
  for (const [x, z] of cols) { add(colG, lacq, x, 0, z, hall).scale.set(1, z > 1 ? .79 : 1, 1); add(baseG, stone, x, 0, z, hall); }
  const beamB = (len, x, y, z, ry = 0, h_ = .55, d_ = .32) => { const m = add(new THREE.BoxGeometry(len, h_, d_), beam, x, y, z, hall); m.rotation.y = ry; return m; };
  beamB(18.4, 0, 7.9, 0); beamB(18.4, 0, 6.35, 0, 0, .45, .3); beamB(18.4, 0, 6.35, 2.6, 0, .4, .26); beamB(18.4, 0, 7.9, -12.2); beamB(18.4, 0, 7.9, -8.4); beamB(18.4, 0, 7.9, -3.6);
  for (const x of [-5.2, 5.2]) beamB(12.4, x, 7.6, -6.2, Math.PI / 2);
  // 殿门：中三间敞开，两梢间格扇（窗纸透暮光）
  const lat = mk({ key: 'tpLat', rough: .65, color: `vec2 q = vec2(vWP.x*6.8, vWP.y*6.8); vec2 f = abs(fract(q)-.5); float bar = max(1.-smoothstep(.055,.09,f.x), 1.-smoothstep(.055,.09,f.y)); vec2 d = abs(fract(q+.5)-.5); bar = max(bar, 1.-smoothstep(.035,.065,abs(d.x-d.y)));
      float frame = 1.-smoothstep(.0,.06, min(min(abs(fract(vWP.x/1.8+.5)-.5)*1.8, abs(vWP.y-.05)), min(abs(vWP.y-1.0), abs(vWP.y-5.5)))); bar = max(bar, frame); dc = mix(vec3(.76,.66,.48)*(.92+.12*vn(vWP.xy*14.)), vec3(.18,.055,.028), bar);`,
    emis: `vec2 q = vec2(vWP.x*6.8, vWP.y*6.8); vec2 f = abs(fract(q)-.5); float bar = max(1.-smoothstep(.055,.09,f.x), 1.-smoothstep(.055,.09,f.y)); vec2 d = abs(fract(q+.5)-.5); bar = max(bar, 1.-smoothstep(.035,.065,abs(d.x-d.y))); em = vec3(.65,.38,.16)*uDay*(1.-bar)*(.72+.28*fbm(vWP.xy*2.5))*step(1.0, vWP.y);` });
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(3.4, 6.1, .08), lat, sx * 7.2, 3.05, 0, hall);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(.3, .22, 2.6), stone, sx * 9.0, .11, 1.3, hall);
  add(new THREE.BoxGeometry(10.8, .16, .3), woodL, 0, .08, 0, hall);   // 门槛
  // 檐：前檐椽子、飞椽、瓦面
  { const n = 70, rg = new THREE.BoxGeometry(.1, .1, 3.6), rm = new THREE.InstancedMesh(rg, woodL, n), O = new THREE.Object3D();
    for (let i = 0; i < n; i++) { O.position.set(-9.6 + i * 19.2 / (n - 1), 6.9, 1.6); O.rotation.set(-.32, 0, 0); O.updateMatrix(); rm.setMatrixAt(i, O.matrix); } rm.castShadow = true; hall.add(rm);
    const roofP = add(new THREE.PlaneGeometry(20.4, 4.4), tile, 0, 7.25, 1.7, hall); roofP.rotation.x = -Math.PI / 2 - .32;
    add(new THREE.BoxGeometry(20.6, 1.2, 15.6), tile, 0, 9.0, -7.3, hall); }
  // 檐下两盏大灯笼（瞳孔里映的灯）
  // （灯笼几何在下面长廊那节统一建，这里只记位置）
  TP.hallLan = [[-3.6, 4.95, 1.9], [3.6, 4.95, 1.9], [-7.2, 4.95, 1.9], [7.2, 4.95, 1.9]];
  // 幡：两条长幡从天花垂下
  const banM = mk({ key: 'tpBan', rough: .75, side: THREE.DoubleSide, color: `float y = vUvX.y; dc = mix(vec3(.45,.30,.04), vec3(.38,.04,.03), step(.5, fract(y*6.))); dc = mix(dc, vec3(.05,.18,.12), step(.83, fract(y*6.+.1))); dc = mix(dc, vec3(.65,.45,.1), lnz(fract(y*6.)-.5, .02)+lnz(vUvX.x-.06,.02)+lnz(vUvX.x-.94,.02)); dc *= .85+.2*vn(vUvX*vec2(4.,90.));`,
    vert: 'transformed.z += sin(position.y*1.3 + uT*.9)*.04*(1.-uv.y);' });
  for (const sx of [-1, 1]) add(new THREE.PlaneGeometry(.62, 5.2, 4, 24), banM, sx * 3.4, 5.7, -8.9, hall);
  // 外面：月台、石阶、院子、山门、远山、窗外荷塘
  const porchDepth = 7.2;
  add(new THREE.BoxGeometry(19.6, 1.5, porchDepth), brickC, 0, -.75, porchStart + porchDepth / 2, hall);
  for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(6.6, .25, .42), stone, 0, -.125 - i * .25, 9.95 + i * .4, hall);
  add(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), brickC, 0, -1.5, 50, hall);
  { const g = new THREE.Group(); hall.add(g); g.position.set(0, -1.5, 40); add(new THREE.BoxGeometry(14, 5.2, 2.2), plaster, 0, 2.6, 0, g); add(new THREE.BoxGeometry(2.6, 3.4, 2.4), new THREE.MeshBasicMaterial({ color: 0x050302 }), 0, 1.7, 0, g, false);
    const rf = add(MZ.river.roof(4, 10, 3, 1.0), tile, 0, 5.2, 0, g); rf.scale.set(1, 1, .3); add(new THREE.BoxGeometry(15, .4, 2.8), beam, 0, 5.0, 0, g); }
  // 远山：两圈青绿山脊（山脚赭、山腰石绿、山头石青）
  const mtM = X.mat({ key: 'tpMt', rough: 1, rim: 0, color: `float h = clamp(vOP.y/vOP.x*0.+(vWP.y+40.)/260., 0., 1.); dc = mix(vec3(.16,.10,.05), vec3(.05,.20,.15), smoothstep(.05,.4,h)); dc = mix(dc, vec3(.03,.10,.22), smoothstep(.4,.9,h)); dc *= .8+.3*vn(vWP.xz*.02+vWP.y*.03); dc *= .85+.2*vn(vec2(atan(vWP.z,vWP.x)*300., vWP.y*.05));` });
  for (const [R, hh, s0] of [[700, 230, 1], [1300, 420, 2]]) { const n = 360, g = new THREE.CylinderGeometry(R, R, 1, n, 6, true), P = g.attributes.position;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), a = Math.atan2(z, x), r = X.fbm(a * 4 + s0 * 9, s0, 5), top = -60 + hh * (.25 + 1.1 * r * r); P.setY(i, y > 0 ? top : -200); }
    g.computeVertexNormals(); const m = new THREE.Mesh(g, mtM); m.material.side = THREE.DoubleSide; sc.add(m); }
  // 窗外荷塘（她种的）：山下一大片，水里映暮天、荷叶成片、花点点
  const pond = X.smat({ fs: `varying vec2 vUv; varying vec3 vWP; void main(){ vec2 p = vWP.xz; float n = fbm(p*.012); vec3 sky = mix(uHor, uZen, .2); vec3 c = mix(vec3(.05,.04,.05), sky*.55+uSunCol*.08, .6+.4*n);
      vec2 g = p/2.2; vec2 id = floor(g); vec2 f = fract(g)-.5; float best = 9.; float hk = 0.; for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){ vec2 o = vec2(i,j); vec2 cc = o + vec2(h2(id+o), h2(id+o+7.))-.5; float d = length(f-cc)/(.42+.25*h2(id+o+3.)); if(d<best){ best = d; hk = h2(id+o+11.); } }
      float dens = smoothstep(.25,.6, fbm(p*.006+3.)); vec3 lf = mix(vec3(.05,.14,.06), vec3(.12,.26,.10), hk)*(uAmb*1.6+uSunCol*.22); c = mix(c, lf, smoothstep(1.,.9,best)*step(hk, .35+.6*dens));
      if(hk>.93 && best<.35) c = mix(c, vec3(.95,.55,.62)*(uSunCol*.35+.25), smoothstep(.35,.2,best));
      float bund = min(abs(fract(p.x/90.)-.5), abs(fract(p.y/70.)-.5)); c = mix(c, vec3(.10,.08,.05), smoothstep(.006,.0,bund)*.8);
      c = aerial(c, vWP); gl_FragColor = vec4(c,1.); }` });
  add(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), pond, 400, -60, -60, sc, false);

  // ---------- 古寺鎏金坐佛：低垂眉眼、禅定印、袈裟浮雕、双层莲座与舟形背光 ----------
  const BU = new THREE.Group(); BU.position.copy(TP.P.buddha); BU.scale.setScalar(.80); sc.add(BU); TP.bu = BU;
  const goldM = (key, color = '', options = {}) => mk({
    key, rough: .56, metal: .72, gb: .14, more: { envMap: ENV, envMapIntensity: .82 },
    color: `float leaf = fbm(vWP.xy*5.2 + vWP.z*vec2(2.1, 5.8));
      float pits = vn(vWP.xz*97. + vec2(vWP.y*77., vWP.y*53.));
      float loss = smoothstep(.60,.77,leaf + (pits-.5)*.12);
      dc = mix(vec3(.52,.34,.15), vec3(.76,.57,.29), leaf)*(.90+.18*pits);
      dc = mix(dc, vec3(.23,.126,.067), loss*.65);
      ${color}`,
    roughf: 'roughnessFactor = mix(.44,.70,fbm(vWP.xy*4. + vWP.z*3.));',
    ...options
  });
  const trim = goldM('tpRing', 'dc *= 1.12;');
  const recess = goldM('tpPetalRecess', 'dc *= vec3(.46,.43,.36);');
  const bodyM = goldM('tpRobe', `vec3 q = vOP; float f = smoothstep(.18,.42,q.z);
    float collar = q.y - (1.96 + .70*q.x*q.x + .24*q.x);
    float edge = lnz(collar, .038)*f*smoothstep(2.88,2.62,q.y);
    float hem = abs(collar+.11);
    float seed = pow(max(0.,cos(q.x*46.+q.y*14.)),4.);
    dc *= mix(vec3(.69,.60,.49), vec3(1.), f*smoothstep(-.12,.05,collar));
    dc *= 1. - .31*lnz(hem-.034,.024)*f;
    dc = mix(dc, dc*1.48, edge*.85 + lnz(hem-.008,.015)*f*.46);
    dc += vec3(.17,.095,.031)*seed*lnz(hem,.043)*f;`);
  const skinM = goldM('tpSkin');

  // 须弥座、两层立体覆莲。每瓣为有厚度的起脊铸件，两层交错压叠。
  const base = lathe([[0,-2.10],[2.13,-2.10],[2.20,-2.04],[2.20,-1.91],[2.07,-1.86],
    [1.91,-1.78],[1.89,-1.68],[1.66,-1.61],[1.57,-1.45],[1.57,-1.28],[1.67,-1.12],
    [1.91,-1.05],[2.01,-.97],[2.01,-.84],[1.93,-.80],[0,-.80]], 96);
  const baseM = goldM('tpSum', `float y = vOP.y, a = atan(vOP.z,vOP.x);
    float band = smoothstep(.12,.08,abs(y+1.39));
    float block = pow(.5+.5*cos(a*30.), 2.);
    dc *= mix(vec3(.40,.27,.22), vec3(.92,.75,.51), band*(.24+.66*block));
    dc += vec3(.32,.21,.09)*(lnz(y+1.86,.028)+lnz(y+1.12,.022)+lnz(y+.95,.022));`);
  add(base, baseM, 0, 0, 0, BU);
  add(lathe([[0,-.85],[1.94,-.85],[1.91,-.55],[1.73,-.23],[1.54,.04],[1.39,.15],[0,.15]], 80), recess, 0, 0, 0, BU);
  const petalM = goldM('tpPet', `float across = abs(vUvX.x-.5)*2., height = vUvX.y;
    dc *= .56 + .45*smoothstep(.05,.8,height);
    dc *= .84+.17*smoothstep(.65,.1,across);
    dc += vec3(.21,.12,.042)*(lnz(across-.82,.047)*.65+lnz(across,.035)*.34)*sin(height*3.14159);`);
  const petal = (width, height, reach) => {
    const g = new THREE.SphereGeometry(1, 32, 26), p = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i), v = (p.getY(i)+1)*.5;
      const point = Math.pow(1 - .83*v, .60);
      p.setXYZ(i, x*width*.62*point, v*height, reach*v*v + z*.105*(1-.45*v));
      uv.setXY(i, .5+.5*x/Math.max(.001,Math.sqrt(4*v*(1-v))), v);
    }
    g.computeVertexNormals();
    return g;
  };
  for (const [count, radius, y, width, height, reach, phase] of [
    [24, 1.85, -.87, .59, .56, .20, 0], [20, 1.59, -.46, .65, .58, .31, .5]
  ]) {
    const petals = new THREE.InstancedMesh(petal(width,height,reach), petalM, count);
    const o = new THREE.Object3D();
    for (let i = 0; i < count; i++) {
      const a = (i+phase)*TAU/count;
      o.position.set(radius*Math.sin(a), y, radius*Math.cos(a));
      o.rotation.y = a;
      o.updateMatrix();
      petals.setMatrixAt(i,o.matrix);
    }
    petals.castShadow = petals.receiveShadow = true;
    BU.add(petals);
  }

  // 跏趺坐宽而稳。衣纹直接雕进连续曲面，肩、垂袖和膝部的褶线各有受力方向。
  const ridge = (d, w) => Math.exp(-((d/w)**2));
  const profile = new THREE.CatmullRomCurve3([
    [0,.16,0], [.77,.18,.59], [1.33,.25,.75], [1.51,.43,.81], [1.48,.59,.80],
    [1.27,.77,.71], [1.06,.94,.61], [1.03,1.24,.57], [1.00,1.60,.55],
    [.94,1.98,.57], [.95,2.30,.60], [.85,2.57,.52], [.62,2.74,.40], [.31,2.84,.29], [0,2.88,0]
  ].map(p => V(...p)));
  const rings = profile.getPoints(126);
  const torso = lathe(rings.map(p => [Math.max(0,p.x),p.y]), 112), bp = torso.attributes.position;
  for (let i = 0; i < bp.count; i++) {
    const x = bp.getX(i), y = bp.getY(i), z = bp.getZ(i), ax = Math.abs(x);
    const ring = rings[i % rings.length];
    const front = S(.05,.66,z);
    const collar = y - (1.96 + .70*x*x + .24*x);
    const breast = .040*ridge(ax-.28,.25)*ridge(y-2.28,.40);
    const sash = .063*ridge(collar,.065) - .036*ridge(collar+.086,.040);
    const fall = y + .34*x - 1.29 - .40*(x+.32)**2;
    const hanging = (.033*ridge(fall,.07) + .041*ridge(fall+.23,.09) + .029*ridge(fall+.44,.075))
      * S(.20,.72,y) * (1-S(-.39,-.10,collar));
    const lap = y + .23*x*x + .045*x - .69;
    const folds = (.057*ridge(lap,.075) - .034*ridge(lap+.08,.045) + .045*ridge(lap+.19,.063))
      * (1-S(.74,1.0,y));
    const lapSupport = .096*ridge(y-.764,.104)*ridge(x-.03,.56);
    const sleeves = (.078*ridge(ax-(.79+.12*Math.sin(y*2)),.19)
      - .048*ridge(ax-(.59+.08*Math.cos(y*2)),.075))*S(.70,1.14,y)*S(2.59,2.10,y);
    bp.setZ(i, (ring.x > .001 ? z*ring.z/ring.x : 0) + front*(breast+sash+hanging+folds+lapSupport+sleeves));
  }
  torso.computeVertexNormals();
  add(torso, bodyM, 0, 0, 0, BU);

  // 腕部与袖口共享中心线，腕身从袈裟的卷边里伸出。
  const sleeveM = goldM('tpSleeve', `float fold = vUvX.y + .09*sin(vUvX.x*4.7);
    dc *= vec3(.79,.71,.61)*(1.-.17*lnz(fract(fold*4.)-.48,.09));`);
  const cuffM = goldM('tpCuff', `dc *= vec3(.75,.67,.55);
    dc += vec3(.19,.12,.045)*lnz(vOP.y+.007,.024);`);
  const cuffG = lathe([[.125,-.066],[.139,-.048],[.144,-.018],[.136,.012],[.122,.032],
    [.103,.039],[.085,.024],[.083,-.012],[.098,-.066],[.125,-.066]], 44);

  // 从连续曲面取等值面，让指根、掌肉和腕部合为整块铸件。
  const handSurface = (field, wrist, side) => {
    const step = .013, x0 = -.196, y0 = -.126, z0 = -.294;
    const nx = Math.ceil((.77-x0)/step)+1;
    const ny = Math.ceil((.308-y0)/step)+1;
    const nz = Math.ceil((.238-z0)/step)+1;
    const plane = nx*ny;
    const axis = [1,nx,plane], corner = [0,1,nx,nx+1,plane,plane+1,plane+nx,plane+nx+1];
    const samples = new Float32Array(plane*nz);
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      samples[k*plane+j*nx+i] = field(x0+i*step,y0+j*step,z0+k*step);
    }
    const cell = new Int32Array(samples.length).fill(-1), vertices = [], indices = [], values = new Float32Array(8);
    for (let k = 0; k < nz-1; k++) for (let j = 0; j < ny-1; j++) for (let i = 0; i < nx-1; i++) {
      const id = k*plane+j*nx+i;
      let inside = 0;
      for (let c = 0; c < 8; c++) {
        values[c] = samples[id+corner[c]];
        inside += values[c] < 0;
      }
      if (inside === 0 || inside === 8) continue;

      // 顶点放在网格单元内所有过零边的平均交点。
      let x = 0, y = 0, z = 0, count = 0;
      for (let d = 0; d < 3; d++) {
        const bit = 1 << d;
        for (let c = 0; c < 8; c++) {
          if ((c & bit) || (values[c] < 0) === (values[c | bit] < 0)) continue;
          const t = values[c]/(values[c]-values[c | bit]);
          x += (c & 1) + (d === 0 ? t : 0);
          y += ((c >> 1) & 1) + (d === 1 ? t : 0);
          z += (c >> 2) + (d === 2 ? t : 0);
          count++;
        }
      }
      cell[id] = vertices.length/3;
      vertices.push(wrist[0]-side*(x0+(i+x/count)*step),
        wrist[1]+y0+(j+y/count)*step, wrist[2]+z0+(k+z/count)*step);

      // 四个相邻单元围绕一条过零边组成一个面。
      for (let d = 0; d < 3; d++) {
        if ((values[0] < 0) === (values[1 << d] < 0)) continue;
        const a = axis[(d+1)%3], b = axis[(d+2)%3];
        const p = cell[id-a], q = cell[id-a-b], r = cell[id-b], v = cell[id];
        if (p < 0 || q < 0 || r < 0) continue;
        if ((values[0] < 0) === (side < 0)) indices.push(v,p,q,v,q,r);
        else indices.push(v,r,q,v,q,p);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(vertices.length/3*2),2));
    g.setIndex(indices);
    g.computeVertexNormals();
    return g;
  };
  const smoothJoin = (a, b, width) => {
    const overlap = Math.max(width-Math.abs(a-b),0);
    return Math.min(a,b)-overlap*overlap/(4*width);
  };
  const ellipsoid = (x, y, z, cx, rx, ry, rz) =>
    (Math.sqrt(((x-cx)/rx)**2+(y/ry)**2+(z/rz)**2)-1)*ry;
  const castHand = (wrist, side) => {
    // 小指到食指。指根略拢，指节逐渐上弯，中指最长。
    const fingers = [
      [[.245,.002,.092,.047],[.374,.016,.117,.045],[.474,.027,.127,.037],[.523,.055,.129,.029]],
      [[.288,.006,.040,.049],[.426,.011,.054,.047],[.558,.022,.064,.040],[.630,.051,.066,.032]],
      [[.302,.008,-.027,.050],[.454,.017,-.022,.049],[.597,.030,-.013,.041],[.672,.058,-.010,.034]],
      [[.284,.014,-.092,.049],[.432,.023,-.093,.046],[.552,.042,-.087,.039],[.619,.069,-.082,.031]]
    ];
    const rise = side < 0 ? .134 : .202;
    const tipDepth = side < 0 ? -.202 : -.219;
    // 大拇指从掌根的内缘往上收，双手的指腹轻触。
    fingers.push([[.128,.001,-.067,.068],[.238,.043,-.143,.058],
      [.330,rise-.036,-.192,.046],[.435,rise,tipDepth,.036]]);
    const segments = fingers.flatMap(finger => finger.slice(1).map(([x,y,z,r],i) => {
      const [ax,ay,az,ar] = finger[i];
      const dx = x-ax, dy = (y-ay)*1.14, dz = z-az;
      return {ax,ay,az,ar,dx,dy,dz,dr:r-ar,inv:1/(dx*dx+dy*dy+dz*dz)};
    }));
    const field = (x,y,z) => {
      const forearm = ellipsoid(x,y,z,.007,.172,.075,.099);
      const palm = ellipsoid(x,y-.008,z,.226,.238,.078,.147);
      let value = smoothJoin(forearm,palm,.050);
      for (const s of segments) {
        const px = x-s.ax, py = (y-s.ay)*1.14, pz = z-s.az;
        const t = M.clamp((px*s.dx+py*s.dy+pz*s.dz)*s.inv);
        const dist = Math.sqrt((px-s.dx*t)**2+(py-s.dy*t)**2+(pz-s.dz*t)**2)-s.ar-s.dr*t;
        value = smoothJoin(value,dist,.020);
      }
      return value;
    };
    return handSurface(field,wrist,side);
  };
  for (const side of [-1,1]) {
    // 佛像右掌在上（画面左袖），左掌在下，托住右手。
    const wrist = [side*.46, side < 0 ? .978 : .892, side < 0 ? .884 : .926];
    const sleeve = tube([[side*.68,2.23,.30],[side*.89,1.72,.44],[side*.84,1.20,.57],
      [side*.70,wrist[1]+.016,wrist[2]-.060],[side*.62,wrist[1],wrist[2]],wrist],
      q => .245 - .114*q + .017*Math.sin(q*19)*Math.sin(q*Math.PI), 52, 28);
    add(sleeve,sleeveM,0,0,0,BU);
    const cuff = add(cuffG,cuffM,...wrist,BU);
    cuff.rotation.z = side*Math.PI/2;
    add(castHand(wrist,side),skinM,0,0,0,BU);
  }

  // 眉弓、低垂眼睑和唇线同脸面一起起伏，金层积在凸面，凹线留铜色。
  add(lathe([[0,2.64],[.41,2.70],[.36,2.79],[.285,2.88],[.28,2.94],[.288,2.96],
    [.279,2.99],[.265,3.02],[.274,3.05],[.26,3.10],[.26,3.31],[0,3.33]], 64), skinM, 0, 0, .035, BU);
  const head = new THREE.Group();
  head.position.set(0,3.41,.115);
  head.rotation.x = .105;
  BU.add(head);
  const faceM = goldM('tpHead', `vec2 f = vOP.xy / vec2(.435,.53); float x = abs(f.x);
    float front = smoothstep(.10,.37,vOP.z);
    float eye = clamp((x-.14)/.58,0.,1.);
    float arc = -.005 + .075*sin(eye*3.14159) - .052*eye;
    float lids = lnz(f.y-arc,.024)*smoothstep(.14,.22,x)*smoothstep(.72,.64,x);
    float lips = lnz(f.y+.369-.30*x*x,.019)*smoothstep(.32,.23,x);
    float nose = length(vec2((x-.12)*1.6,f.y+.213));
    dc *= 1.-front*(.34*lids+.37*lips+.28*smoothstep(.058,.022,nose));`);
  const gHead = new THREE.SphereGeometry(1,144,112), hp = gHead.attributes.position;
  for (let i = 0; i < hp.count; i++) {
    const u0 = hp.getX(i), v0 = hp.getY(i), nz = hp.getZ(i);
    const f = S(.15,.65,nz);
    const x = u0*(1 - .19*S(-.20,-.95,v0) - .05*S(.18,.78,v0));
    const y = v0 - .053*S(-.24,-.88,v0)*S(-.1,.75,nz);
    const v = y, ax = Math.abs(x);
    const eye = Math.max(0, Math.min(1,(ax-.14)/.58));
    const lid = -.005 + .075*Math.sin(Math.PI*eye) - .052*eye;
    const eyeWidth = S(.13,.22,ax)*S(.73,.64,ax);
    const brow = .236 + .080*Math.sin(Math.PI*eye) - .10*eye;
    const sockets = -.038*ridge(v-lid,.105)*eyeWidth;
    const brows = .036*ridge(v-brow,.058)*eyeWidth;
    const lids = (.026*ridge(v-lid-.031,.035) - .016*ridge(v-lid,.024)
      + .018*ridge(v-lid+.068,.050))*eyeWidth;
    const bridge = .083*ridge(x,.128)*ridge(v+.062,.230);
    const nose = .069*ridge(x,.143)*ridge(v+.185,.083) + .039*ridge(ax-.124,.067)*ridge(v+.189,.051);
    const cheeks = .049*ridge(ax-.52,.19)*ridge(v+.19,.20);
    const mouth = v+.369-.30*x*x;
    const lips = (.029*ridge(mouth-.039,.046) - .018*ridge(mouth,.023)
      + .036*ridge(mouth+.051,.055))*ridge(x,.26);
    const chin = .040*ridge(x,.30)*ridge(v+.66,.12);
    hp.setXYZ(i,x*.435,y*.53,nz*.395 + f*(sockets+brows+lids+bridge+nose+cheeks+lips+chin));
  }
  gHead.computeVertexNormals();
  TP.head = add(gHead, faceM, 0, 0, 0, head);

  // 垂耳背贴颊侧，厚耳缘围合凹雕；白毫用旧金托嵌一粒哑光浅石。
  const earM = goldM('tpEar', `float hollow = length(vec2(vOP.x/.073,(vOP.y+.075)/.24));
    dc *= 1.-.54*smoothstep(.93,.33,hollow)*smoothstep(.012,.044,vOP.z);`);
  for (const side of [-1,1]) {
    const shape = new THREE.Shape();
    shape.moveTo(-.066*side,.168);
    shape.bezierCurveTo(.123*side,.235,.156*side,.063,.124*side,-.080);
    shape.bezierCurveTo(.101*side,-.201,.112*side,-.415,.023*side,-.439);
    shape.bezierCurveTo(-.086*side,-.461,-.054*side,-.330,-.052*side,-.220);
    shape.bezierCurveTo(-.044*side,-.080,-.148*side,.082,-.066*side,.168);
    const ear = new THREE.ExtrudeGeometry(shape,{depth:.066,bevelSize:.019,bevelThickness:.019,bevelSegments:4,curveSegments:20}).translate(0,0,-.033);
    const e = add(ear,earM,side*.389,-.024,.034,head);
    e.rotation.y = side*.54;
    e.rotation.z = side*.13;
  }
  add(new THREE.SphereGeometry(.038,24,16).scale(1,1,.46),trim,0,.119,.400,head);
  const urna = mk({ key:'tpUrna', rough:.72, color:'dc = vec3(.79,.67,.44)*(.92+.11*vn(vOP.xy*240.));' });
  add(new THREE.SphereGeometry(.026,24,16).scale(1,1,.50),urna,0,.119,.416,head);

  // 螺发与肉髻同为深铜，螺发以半球相叠，凹槽带少量石青残色。
  const crownM = goldM('tpCurl', `dc = dc*vec3(.25,.29,.32) + vec3(.018,.027,.030)*fbm(vWP.xy*15.+vWP.z*5.);`);
  const hairline = (a) => 1.64 - .70*Math.max(0,Math.cos(a))**2;
  const crown = new THREE.SphereGeometry(1,88,44), cp = crown.attributes.position, cu = crown.attributes.uv;
  // 球帽包含整个后脑，前额发际比较高。
  for (let i = 0; i < cp.count; i++) {
    const a = (cu.getX(i)-.5)*TAU, p = hairline(a)*(1-cu.getY(i));
    cp.setXYZ(i,.453*Math.sin(p)*Math.sin(a),.548*Math.cos(p),.408*Math.sin(p)*Math.cos(a));
  }
  crown.computeVertexNormals();
  add(crown,crownM,0,0,0,head);
  add(new THREE.SphereGeometry(1,36,22).scale(.212,.210,.192),crownM,0,.528,-.045,head);
  const curls = [];
  for (const [top, rows, offset] of [[false,13,0],[true,5,.045]]) {
    for (let row = 0; row < rows; row++) {
      const p = (row+.30)*(top ? .245 : .143);
      const count = Math.max(3,Math.round((top ? 24 : 40)*Math.sin(p)));
      for (let i = 0; i < count; i++) {
        const a = (i + .5*(row%2))*TAU/count;
        if (!top && p > hairline(a)+.04) continue;
        const n = V(Math.sin(p)*Math.sin(a),Math.cos(p),Math.sin(p)*Math.cos(a));
        const pos = top ? V(n.x*.208,n.y*.208+.528,n.z*.190-offset) : V(n.x*.451,n.y*.546,n.z*.405);
        curls.push({pos,n,s: (top ? .75 : 1)*(.92+.13*H(curls.length,3))});
      }
    }
  }
  const curlG = lathe([[0,-.014],[.034,-.014],[.038,-.004],[.034,.016],[.023,.030],[.010,.038],[0,.034]], 12);
  const curlsMesh = new THREE.InstancedMesh(curlG,crownM,curls.length), curl = new THREE.Object3D(), up = V(0,1,0);
  curls.forEach(({pos,n,s}, i) => {
    curl.position.copy(pos);
    curl.quaternion.setFromUnitVectors(up,n);
    curl.scale.setScalar(s);
    curl.updateMatrix();
    curlsMesh.setMatrixAt(i,curl.matrix);
  });
  curlsMesh.castShadow = true;
  head.add(curlsMesh);

  // 舟形背光：深铜地，金色火焰卷草沿内框伸展，头光环内刻一圈莲瓣。
  const haloW = (t) => 1.86*Math.pow(Math.sin(Math.PI*t),.68)*(1.08-.29*t);
  const halo = new THREE.Shape();
  halo.moveTo(0,-.33);
  for (const side of [1,-1]) {
    for (let i = 1; i <= 64; i++) {
      const t = side > 0 ? i/64 : 1-i/64;
      halo.lineTo(side*haloW(t), -.33+4.96*t);
    }
  }
  halo.closePath();
  const haloM = goldM('tpHalo', `vec2 q = vOP.xy; float t = clamp((q.y+.33)/4.96,.001,.999);
    float w = 1.86*pow(sin(3.14159*t),.68)*(1.08-.29*t), side = abs(q.x)/w;
    float band = smoothstep(.73,.77,side)*smoothstep(1.,.94,side);
    float scroll = sin(t*105.+side*13.);
    float flame = lnz(side - (.80+.096*scroll),.023)*(1.-smoothstep(.48,1.,cos(t*105.+side*13.)));
    vec3 field = mix(vec3(.079,.109,.093),vec3(.19,.134,.065),fbm(q*6.));
    dc = mix(field, dc, clamp(.34*band + .65*flame + .86*lnz(side-.97,.021)+.75*lnz(side-.73,.018),0.,1.));
    vec2 d = q-vec2(0.,3.54); float r = length(d), a = atan(d.y,d.x);
    float lobe = .50+.50*cos(a*20.);
    float petals = smoothstep(.45,.53,r)*(1.-smoothstep(.58+.18*lobe,.79,r));
    float rim = lnz(r-.98,.024)+lnz(r-.82,.019)+lnz(r-.47,.018);
    dc = mix(dc,vec3(.56,.35,.13),clamp(.64*petals+.74*rim,0.,1.));`, {
    late: 'outgoingLight += diffuseColor.rgb * vec3(.18,.15,.11);'
  });
  add(new THREE.ExtrudeGeometry(halo,{depth:.05,bevelSize:.018,bevelThickness:.015,bevelSegments:3}),haloM,0,0,-.93,BU);
  add(new THREE.TorusGeometry(.98,.032,12,112),trim,0,3.54,-.85,BU);

  // ---------- 供桌、供品、烛台、香炉、蒲团、经案 ----------
  const AL = TP.P.altar;
  { const g = new THREE.Group(); g.position.set(AL.x, 0, AL.z); sc.add(g); TP.altarG = g;
    add(new THREE.BoxGeometry(3.4, .08, .9), wood, 0, .91, 0, g); for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.BoxGeometry(.1, .9, .1), wood, sx * 1.6, .45, sz * .38, g);
    const cl = new THREE.PlaneGeometry(3.3, .95, 60, 6), Q = cl.attributes.position; for (let i = 0; i < Q.count; i++) Q.setZ(i, .012 * Math.sin(Q.getX(i) * 18) * (.5 - Q.getY(i))); cl.computeVertexNormals(); add(cl, cloth, 0, .46, .47, g);
    add(new THREE.BoxGeometry(3.42, .012, .92), mk({ key: 'tpTop', rough: .58, color: 'float tw = .88+.16*vn(vec2(vWP.x*160., vWP.z*36.))+.08*sin(vWP.x*220.+vWP.z*180.); dc = vec3(.38,.042,.028)*tw; float bd = lnz(abs(vWP.z+6.05)-.40, .008) + lnz(abs(vWP.z+6.05)-.375, .004)*.6; dc = mix(dc, vec3(.66,.46,.12), clamp(bd,0.,1.));' }), 0, .955, 0, g);
    // 供品：两只果盘（叠放饱满柑橘）、一只龙泉青瓷插荷花瓶（全贴合桌面 y=.961）
    const fruitM = mk({ key: 'tpFruit', rough: .36, color: 'vec3 dn = normalize(vOP); float por = vn(vOP.xz*260.+vOP.y*220.); dc = mix(vec3(.56,.20,.03), vec3(.72,.32,.05), .5+.5*por); dc = mix(dc, vec3(.14,.16,.05), smoothstep(.93,.98,dn.y));' });
    for (const sx of [-1.15, 1.15]) { add(lathe([[0, 0], [.08, 0], [.05, .03], [.14, .07], [.16, .09], [0, .09]], 32), brass, sx, .961, -.18, g);
      for (const [fx, fy, fz] of [[0, 1.076, -.045], [-.042, 1.076, .028], [.042, 1.076, .028], [0, 1.132, .004]]) { const fr = add(new THREE.SphereGeometry(.040, 18, 14), fruitM, sx + fx, fy, -.18 + fz, g); fr.scale.set(1, .84, 1); } }
    const vaseM = mk({ key: 'tpVase', rough: .14, gb: .15, more: { envMap: ENV, envMapIntensity: 1.0 }, color: 'float y = clamp(vOP.y/.32, 0., 1.); float cr = lnz(abs(vn(vOP.xz*22.+vOP.y*16.)-.5), .028); dc = mix(vec3(.18,.34,.30), vec3(.34,.52,.46), .35+.65*sin(y*2.2)); dc = mix(dc, vec3(.52,.64,.56), cr*.28);' });
    add(lathe([[0, 0], [.07, 0], [.09, .08], [.06, .2], [.035, .27], [.05, .32], [0, .32]], 48), vaseM, 0, .961, -.3, g); }
  // 烛火：实例面片（始终竖直朝镜头），aS.y = 点着的先后（uLT 过了它才亮，0.7 秒慢慢旺起）
  const flames = []; const flameAt = (x, y, z, s, ord) => flames.push([x, y, z, s, ord]);
  const candleG = new THREE.CylinderGeometry(1, 1, 1, 16, 2).translate(0, .5, 0), wax = mk({ key: 'tpWax', rough: .5, vary: 'varying float vId;', vert: 'vId = float(gl_InstanceID);', color: 'dc = mix(vec3(.45,.03,.02), vec3(.62,.55,.40), step(.5, h2(vec2(vId,3.)))); dc *= .85+.2*vn(vOP.xy*30.);', emis: 'em = vec3(1.2,.4,.1)*smoothstep(.55,1.,vOP.y)*.35;' });
  const candles = [];
  for (const sx of [-1, 1]) for (let r = 0; r < 3; r++) { const n = 11 - r; for (let i = 0; i < n; i++) { const x = sx * (2.15 + (i + .5) * 2.0 / n + (r % 2) * .05), z = AL.z + .25 - r * .32, y = .78 + r * .28, h = .1 + .12 * H(i * 7 + r, 31 + sx), rr = .02 + .006 * H(i, r + 9);
    candles.push([x, y, z, rr, h]); flameAt(x, y + h + .008, z, .05 + .015 * H(i, r), .15 + .85 * ((sx > 0 ? 0 : .5) + (r / 3 + i / n / 3) * .5)); } }
  for (const sx of [-1.45, 1.45]) { candles.push([sx, .955, AL.z - .25, .045, .42]); flameAt(sx, .955 + .43, AL.z - .25, .085, 0); }
  { const m = new THREE.InstancedMesh(candleG, wax, candles.length), O = new THREE.Object3D(); candles.forEach(([x, y, z, r, h], i) => { O.position.set(x, y, z); O.scale.set(r, h, r); O.updateMatrix(); m.setMatrixAt(i, O.matrix); }); m.castShadow = true; sc.add(m);
    for (const sx of [-1, 1]) for (let r = 0; r < 3; r++) { add(new THREE.BoxGeometry(2.2, .05, .26), brass, sx * 3.17 + (r % 2) * .05 * sx, .755 + r * .28, AL.z + .25 - r * .32); add(new THREE.BoxGeometry(2.2, .755 + r * .28, .04), wood, sx * 3.17, (.755 + r * .28) / 2, AL.z + .12 - r * .32); }
    for (const sx of [-1.45, 1.45]) add(lathe([[0, 0], [.1, 0], [.09, .02], [.03, .05], [.025, .3], [.07, .33], [.08, .36], [0, .36]], 24), brass, sx, .955 - .36 + .36, AL.z - .25).scale.set(1, .0001 + .0 + 1, 1); }
  // 香炉：三足圆鼎 + 双立耳，炉里插三支香（香头红亮），木几座
  { const g = new THREE.Group(); const B = TP.P.burner; g.position.copy(B); sc.add(g); TP.burnerG = g;
    add(new THREE.CylinderGeometry(.55, .5, .5, 6), wood, 0, .25, 0, g); add(new THREE.CylinderGeometry(.6, .6, .05, 6), wood, 0, .52, 0, g);
    add(lathe([[0, .1], [.3, .1], [.4, .2], [.43, .33], [.4, .45], [.36, .5], [.38, .54], [.33, .54], [.31, .5], [0, .5]], 40), bronze, 0, .55, 0, g);
    for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .5; add(tube([[Math.cos(a) * .25, .25, Math.sin(a) * .25], [Math.cos(a) * .33, .1, Math.sin(a) * .33], [Math.cos(a) * .36, -.02, Math.sin(a) * .36]], (q) => .045 - .015 * q, 10, 10), bronze, 0, .55, 0, g); }
    for (const sx of [-1, 1]) { const ear = add(new THREE.TorusGeometry(.08, .022, 10, 24, Math.PI), bronze, sx * .3, 1.1, 0, g); ear.rotation.set(0, Math.PI / 2, 0); }
    add(new THREE.CylinderGeometry(.33, .33, .02, 32), mk({ key: 'tpAsh', rough: 1, color: 'dc = vec3(.32,.30,.27)*(.8+.3*vn(vOP.xz*80.));' }), 0, 1.03, 0, g);
    TP.sticks = [[-.04, .02], [.035, .03], [0, -.035]].map(([x, z], i) => { const h = .28 + .03 * i; add(new THREE.CylinderGeometry(.004, .004, h, 6).translate(0, h / 2, 0), mk({ key: 'tpStick', rough: .8, color: 'dc = vec3(.25,.05,.03);' }), x, 1.03, z, g).rotation.set((i - 1) * .06, 0, (i - 1) * .05);
      return [B.x + x + (i - 1) * .05 * h * 0, 1.03 + h, B.z + z]; });
    for (const s of TP.sticks) flameAt(s[0], s[1] - .006, s[2], .012, -5); }
  // 蒲团：草编圆垫（螺旋编纹）
  const cushM = mk({ key: 'tpCush', rough: .95, color: 'float r = length(vOP.xz); float a = atan(vOP.z,vOP.x); float sp = fract(r*28. - a/6.2832); dc = vec3(.40,.28,.12)*(.75+.35*smoothstep(.0,.5,sp)*smoothstep(1.,.5,sp)); dc *= .9+.15*vn(vec2(a*60.,r*90.)); dc = mix(dc, vec3(.35,.06,.04), smoothstep(.34,.36,r)*step(vOP.y,.13)*.0);' });
  const cushG = lathe([[0, 0], [.34, 0], [.39, .04], [.4, .09], [.37, .14], [.3, .16], [0, .165]], 48);
  for (const [x, z] of [[-1.3, -4.7], [-2.7, -4.7], [5.45, -5.0]]) add(cushG, cushM, x, 0, z);
  // 经案：矮案 + 摊开的经卷（两头卷轴），字一列列（竖排）；uRead 亮到第几列
  { const D = TP.P.desk, g = new THREE.Group(); g.position.set(D.x, 0, D.z); g.rotation.y = -Math.PI / 2; sc.add(g); TP.deskG = g;
    add(new THREE.BoxGeometry(1.3, .05, .55), wood, 0, .33, 0, g); for (const sx of [-1, 1]) { add(tube([[sx * .6, .31, -.22], [sx * .63, .15, -.24], [sx * .6, .0, -.24]], .025, 10, 8), wood, 0, 0, 0, g); add(tube([[sx * .6, .31, .22], [sx * .63, .15, .24], [sx * .6, .0, .24]], .025, 10, 8), wood, 0, 0, 0, g); add(new THREE.BoxGeometry(.05, .03, .55), wood, sx * .6, .015, 0, g); }
    const scrM = mk({ key: 'tpScroll', rough: .9, gb: .15, side: THREE.DoubleSide,
      color: `vec2 q = vUvX*vec2(26., 16.); vec2 id = floor(q), f = fract(q); float col = id.x; float margin = step(1.,id.y)*step(id.y,14.)*step(1.,col)*step(col,24.)*step(.5, h2(vec2(col,1.))*0.+1.);
        float st = 0.; for(int k=0;k<4;k++){ vec2 c = vec2(h2(id+float(k)*1.7), h2(id+float(k)*3.1+9.))*.6+.2; vec2 dd = f-c; float hz = step(.5, h2(id+float(k)*5.3)); vec2 ab = hz>.5 ? vec2(.28,.05) : vec2(.05,.26); st = max(st, 1.-smoothstep(.0,.05, max(abs(dd.x)-ab.x, abs(dd.y)-ab.y))); }
        st *= margin*step(.12, h2(id+77.)); dc = vec3(.80,.72,.55)*(.9+.12*vn(vUvX*vec2(300.,40.))); dc = mix(dc, vec3(.62,.12,.06), lnz(fract(q.x)-.0, .04)*.25*step(1.,col)*step(col,25.));
        float lit = smoothstep(col-1., col, uRead*24.+1.)*step(0., uRead); dc = mix(dc, mix(vec3(.05,.035,.03), vec3(.85,.55,.12), lit), st);`,
      emis: `vec2 q = vUvX*vec2(26., 16.); vec2 id = floor(q), f = fract(q); float col = id.x; float st = 0.; for(int k=0;k<4;k++){ vec2 c = vec2(h2(id+float(k)*1.7), h2(id+float(k)*3.1+9.))*.6+.2; vec2 dd = f-c; float hz = step(.5, h2(id+float(k)*5.3)); vec2 ab = hz>.5 ? vec2(.28,.05) : vec2(.05,.26); st = max(st, 1.-smoothstep(.0,.05, max(abs(dd.x)-ab.x, abs(dd.y)-ab.y))); }
        st *= step(1.,id.y)*step(id.y,14.)*step(1.,col)*step(col,24.)*step(.12, h2(id+77.)); float rr = uRead*24.+1.; float lit = smoothstep(col-1., col, rr)*step(0., uRead); float fresh = exp(-max(0., rr-col)*1.2); em = vec3(2.6,1.5,.4)*st*lit*(.55+.9*fresh);` });
    const sp = new THREE.PlaneGeometry(.92, .34, 40, 4), Q = sp.attributes.position; for (let i = 0; i < Q.count; i++) Q.setZ(i, .006 * Math.sin(Q.getX(i) * 30)); sp.computeVertexNormals(); sp.rotateX(-Math.PI / 2);
    add(sp, scrM, 0, .362, 0, g); for (const sx of [-1, 1]) { add(new THREE.CylinderGeometry(.018, .018, .38, 16).rotateX(Math.PI / 2), wood, sx * .48, .375, 0, g); add(new THREE.CylinderGeometry(.03, .03, .4, 16).rotateX(Math.PI / 2), mk({ key: 'tpRoll', rough: .7, color: 'dc = vec3(.62,.50,.3)*(.9+.1*vn(vOP.xy*50.));' }), sx * .52, .38, 0, g); } }

  { const D = TP.P.desk, lp = [D.x - .05, .36, D.z - .48]; TP.deskLamp = [lp[0], lp[1] + .1, lp[2]];
    add(lathe([[0, 0], [.04, 0], [.03, .015], [.012, .03], [.01, .07], [.05, .075], [.055, .09], [.03, .095], [0, .095]], 24), brass, lp[0], lp[1], lp[2]); flameAt(lp[0] + .03, lp[1] + .1, lp[2], .028, -5); }
  // ================= 长廊（水廊） =================
  const CX = TP.P.corrX, Z0 = 4, NB = 13, BAY = 2.8;
  const cor = new THREE.Group(); sc.add(cor); TP.corr = cor;
  add(new THREE.BoxGeometry(3.6, .2, NB * BAY + .4), brick, CX, -.1, Z0 + NB * BAY / 2, cor);
  add(new THREE.BoxGeometry(3.9, 1.2, NB * BAY + .6), stone, CX, -.8, Z0 + NB * BAY / 2, cor);
  add(new THREE.PlaneGeometry(60, 80).rotateX(-Math.PI / 2), mk({ key: 'tpGround', rough: 1, color: 'dc = mix(vec3(.05,.07,.035), vec3(.12,.10,.06), fbm(vWP.xz*.4))*(.8+.3*vn(vWP.xz*9.));' }), CX - 32, -.2, 25, cor);
  const ccol = new THREE.CylinderGeometry(.12, .13, 2.95, 20).translate(0, 1.475, 0), cbase = lathe([[0, 0], [.22, 0], [.22, .05], [.18, .1], [.15, .13], [0, .13]], 20);
  for (let i = 0; i <= NB; i++) for (const sx of [-1, 1]) { const z = Z0 + i * BAY; add(ccol, lacq, CX + sx * 1.5, 0, z, cor); add(cbase, stone, CX + sx * 1.5, 0, z, cor); }
  for (const sx of [-1, 1]) { const b = add(new THREE.BoxGeometry(NB * BAY, .26, .2), beam, CX + sx * 1.5, 2.98, Z0 + NB * BAY / 2, cor); b.rotation.y = Math.PI / 2; }
  for (let i = 0; i <= NB; i++) add(new THREE.BoxGeometry(3.4, .22, .18), beam, CX, 3.05, Z0 + i * BAY, cor);
  { const n = NB * 9, rg = new THREE.BoxGeometry(.08, .07, 2.35), rm = new THREE.InstancedMesh(rg, woodL, n * 2), O = new THREE.Object3D(); let k = 0;
    for (let i = 0; i < n; i++) for (const sx of [-1, 1]) { O.position.set(CX + sx * 1.05, 3.4, Z0 + (i + .5) * NB * BAY / n); O.rotation.set(0, Math.PI / 2, sx * -.42); O.updateMatrix(); rm.setMatrixAt(k++, O.matrix); } rm.castShadow = true; cor.add(rm);
    for (const sx of [-1, 1]) { const rp = add(new THREE.PlaneGeometry(2.6, NB * BAY + .8), tile, CX + sx * 1.15, 3.5, Z0 + NB * BAY / 2, cor); rp.rotation.set(-Math.PI / 2, sx * .42, 0, 'YXZ'); rp.rotation.set(0, 0, 0); rp.rotateY(0); rp.rotation.order = 'ZXY'; rp.rotation.set(-Math.PI / 2, 0, 0); rp.rotation.y = 0; rp.rotateOnWorldAxis(V(0, 0, 1), sx * -.42); rp.position.y = 3.62; }
    add(new THREE.BoxGeometry(.25, .2, NB * BAY + .8), tile, CX, 4.12, Z0 + NB * BAY / 2, cor); }
  // 美人靠：坐板 + 外倾的靠背栏
  { const n = NB * 2, seat = new THREE.BoxGeometry(.3, .05, BAY - .3), sm = new THREE.InstancedMesh(seat, woodL, n), O = new THREE.Object3D(), sl = new THREE.BoxGeometry(.025, .5, .03), slm = new THREE.InstancedMesh(sl, woodL, n * 16), top = new THREE.BoxGeometry(.06, .06, BAY - .3), tm = new THREE.InstancedMesh(top, woodL, n); let k = 0, q = 0;
    for (let i = 0; i < NB; i++) for (const sx of [-1, 1]) { const z = Z0 + (i + .5) * BAY; O.position.set(CX + sx * 1.42, .45, z); O.rotation.set(0, 0, 0); O.updateMatrix(); sm.setMatrixAt(q, O.matrix);
      O.position.set(CX + sx * 1.62, .95, z); O.updateMatrix(); tm.setMatrixAt(q++, O.matrix); for (let j = 0; j < 16; j++) { O.position.set(CX + sx * 1.6, .72, z - (BAY - .4) / 2 + j * (BAY - .4) / 15); O.rotation.set(0, 0, sx * -.32); O.updateMatrix(); slm.setMatrixAt(k++, O.matrix); O.rotation.set(0, 0, 0); } }
    for (const m of [sm, slm, tm]) { m.castShadow = m.receiveShadow = true; cor.add(m); } }
  // 尽头：墙 + 门洞 + 两扇会合上的木门（门钉、铺首）
  add(new THREE.BoxGeometry(3.6, 3.4, .4), plasterW, CX - 3.9, 1.7, Z0 - .2, cor); add(new THREE.BoxGeometry(3.6, 3.4, .4), plasterW, CX + 3.9, 1.7, Z0 - .2, cor);
  add(new THREE.BoxGeometry(3.0, .8, .4), plasterW, CX, 3.0, Z0 - .2, cor); for (const sx of [-1, 1]) add(new THREE.BoxGeometry(1.14, 2.6, .4), plasterW, CX + sx * 1.6, 1.3, Z0 - .2, cor);
  add(new THREE.BoxGeometry(11, .3, .6), tile, CX, 3.5, Z0 - .2, cor);
  for (const sx of [-1, 1]) add(new THREE.BoxGeometry(.14, 2.62, .5), wood, CX + sx * .97, 1.31, Z0 - .2, cor); add(new THREE.BoxGeometry(2.08, .16, .5), wood, CX, 2.62, Z0 - .2, cor); add(new THREE.BoxGeometry(2.0, .12, .5), stone, CX, .06, Z0 - .2, cor);
  const doorM = mk({ key: 'tpDoor', rough: .55, color: `float pl = lnz(fract(vOP.x/.15)-.5, .04); float g = vn(vec2(vOP.x*32., vOP.y*3.2+vn(vWP.xy*vec2(40.,4.))*2.)); dc = vec3(.22,.052,.03)*(.75+.42*g); dc = mix(dc, vec3(.07,.018,.01), pl*.5 + lnz(fract(vOP.x/.225)-.5,.02)*.55);
      float fr2 = min(.45-abs(vOP.x), 1.28-abs(vOP.y-1.3)); dc = mix(dc, dc*.62, 1.-smoothstep(.04,.07,fr2));` });
  TP.doors = []; for (const sx of [-1, 1]) { const piv = new THREE.Group(); piv.position.set(CX + sx * .9, 0, Z0 - .2); cor.add(piv); const leaf = add(new THREE.BoxGeometry(.9, 2.56, .07), doorM, -sx * .45, 1.3, 0, piv);
    const st = new THREE.InstancedMesh(new THREE.SphereGeometry(.022, 10, 8, 0, TAU, 0, Math.PI / 2).rotateX(Math.PI / 2), brass, 30), O = new THREE.Object3D(); let k = 0; for (let r = 0; r < 6; r++) for (let c = 0; c < 5; c++) { O.position.set(-sx * (.1 + c * .17), .55 + r * .32, .036); O.updateMatrix(); st.setMatrixAt(k++, O.matrix); } piv.add(st);
    add(new THREE.TorusGeometry(.06, .008, 8, 24), brass, -sx * .78, 1.25, .05, piv); add(new THREE.CylinderGeometry(.045, .045, .015, 16).rotateX(Math.PI / 2), brass, -sx * .78, 1.31, .04, piv);
    TP.doors.push({ piv, sx }); }
  TP.setDoor = (k) => { for (const d of TP.doors) d.piv.rotation.y = d.sx * (1 - k) * 1.35; };   // k=1 合上
  // 门外：院落黛瓦粉墙与庭院古木（暮光顺门缝漫进长廊）
  add(new THREE.PlaneGeometry(40, 30).rotateX(-Math.PI / 2), brickC, CX, 0, Z0 - 16, cor);
  add(new THREE.BoxGeometry(30, 6.2, 1), plasterW, CX, 3.1, Z0 - 22, cor);
  add(new THREE.BoxGeometry(30.8, .35, 1.5), tile, CX, 6.35, Z0 - 22, cor);
  { const treeM = mk({ key: 'tpCTree', rough: .9, color: 'dc = mix(vec3(.035,.065,.035), vec3(.08,.12,.055), fbm(vWP.xz*.6+vWP.y*.5));' });
    for (const [tx, ty, tz, tr] of [[CX - 4.2, 5.4, Z0 - 19.5, 2.3], [CX + 3.8, 5.0, Z0 - 18.8, 2.0], [CX - 1.5, 6.2, Z0 - 20.5, 2.6], [CX + 6.5, 4.6, Z0 - 19.5, 2.2]]) add(new THREE.IcosahedronGeometry(tr, 2), treeM, tx, ty, tz, cor); }
  // 荷缸（陆侧、殿前）：釉缸 + 水 + 荷叶
  const vatM = mk({ key: 'tpVat', rough: .25, gb: .3, color: `float y = vOP.y; dc = mix(vec3(.04,.10,.12), vec3(.10,.22,.22), smoothstep(.1,.7,y)); float cr = lnz(vn(vOP.xz*12.+y*9.)-.5, .02)*.3; dc = mix(dc, vec3(.25,.35,.32), cr); dc = mix(dc, vec3(.6,.45,.12), lnz(y-.58,.012)+lnz(y-.2,.008)); float a = atan(vOP.z,vOP.x); dc = mix(dc, vec3(.55,.4,.1), lnz(fract(a/6.2832*12.)-.5, .05)*step(.3,y)*step(y,.5)*.5);` });
  const waterV = mk({ key: 'tpVatW', rough: .2, metal: .0, gb: 0, physical: true, more: { envMap: ENV, envMapIntensity: .1, specularIntensity: .25 }, color: `dc = vec3(.005,.009,.008);`,
    normalf: `{ vec2 p = vWP.xz; float h = 0.; for(int i=0;i<8;i++){ vec4 R = uRip[i]; if(R.z<-50.) continue; float a = uLT - R.z; if(a<0.) continue; float d = length(p-R.xy); h += R.w*sin(d*90.-a*14.)*exp(-a*.9)*exp(-pow((d-a*.16)/(.05+a*.05),2.)); }
      vec2 gr = vec2(dFdx(h), dFdy(h)); normal = normalize(normal + vec3(gr.x, 0., gr.y)*40.); }` });
  const leafM = mk({ key: 'tpLeaf', rough: .55, side: THREE.DoubleSide, color: `float r = length(vOP.xz)/.17; float a = atan(vOP.z,vOP.x); dc = mix(vec3(.04,.12,.05), vec3(.10,.24,.09), r)*(.85+.25*vn(vOP.xz*40.)); dc = mix(dc, vec3(.16,.30,.12), lnz(fract(a/6.2832*18.)-.5, .06)*step(.08,r)*.6); dc = mix(dc, vec3(.3,.35,.15), smoothstep(.1,.0,r));` });
  const leafG = (() => { const g = new THREE.CircleGeometry(.17, 48, .25, TAU - .5), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), r = Math.hypot(x, y); P.setXYZ(i, x, -y, .02 * Math.sin(Math.atan2(y, x) * 9) * r / .17 + .4 * r * r); } g.rotateX(-Math.PI / 2); g.computeVertexNormals(); return g; })();
  const vatG = lathe([[0, 0], [.3, 0], [.36, .05], [.44, .3], [.46, .5], [.45, .6], [.48, .63], [.49, .66], [.45, .66], [.42, .62], [0, .62]], 56);
  const budG = lathe([[0, 0], [.028, .008], [.05, .04], [.054, .075], [.044, .11], [.024, .138], [0, .155]], 24);
  const budM = mk({ key: 'tpBud', rough: .5, color: 'float y = vOP.y/.155; dc = mix(vec3(.93,.66,.70), vec3(.80,.20,.36), smoothstep(.45, 1., y)); dc = mix(dc, vec3(.55,.62,.30), smoothstep(.12, .0, y));' });
  add(tube([[0, 1.22, -.3], [.025, 1.38, -.31], [.04, 1.50, -.29]], .0045, 10, 6), leafM, 0, 0, 0, TP.altarG);
  add(budG, budM, .04, 1.495, -.29, TP.altarG).scale.setScalar(.48);
  TP.vats = [];
  const mkVat = (x, y, z, s = 1, seed = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s); sc.add(g); add(vatG, vatM, 0, 0, 0, g); const wm = add(new THREE.CircleGeometry(.43, 48).rotateX(-Math.PI / 2), waterV, 0, .6, 0, g); wm.castShadow = false;
    for (let i = 0; i < 3; i++) { const a = seed === 1 ? .6 + i * .55 : H(seed, i) * TAU, r = seed === 1 ? .31 : .14 + .1 * H(seed, i + 5); const l = add(leafG, leafM, Math.cos(a) * r, .605, Math.sin(a) * r, g); l.rotation.y = H(seed, i + 9) * TAU; l.scale.setScalar(.7 + .4 * H(seed, i + 2)); }
    const sgn = seed === 1 ? -1 : 1, st = add(tube([[.1, .6, -.1 * sgn - .15 * (sgn < 0)], [.13, .8, -.12 * sgn - .15 * (sgn < 0)], [.11, 1.0, -.09 * sgn - .15 * (sgn < 0)]], .007, 12, 6), leafM, 0, 0, 0, g); const up = add(leafG, leafM, .11, 1.0, -.09 * sgn - .15 * (sgn < 0), g); up.rotation.set(.5, .3, .2); up.scale.setScalar(.85);
    // 一支高出荷叶的荷花苞（盲审把只有叶子的荷缸看成「一盆绿苗」）
    { const bx = -.13 * sgn, bz = .1, st2 = add(tube([[bx, .6, bz], [bx - .02, .9, bz + .01], [bx + .01, 1.18, bz - .01]], .006, 12, 6), leafM, 0, 0, 0, g);
      const bud = add(budG, budM, bx + .01, 1.17, bz - .01, g); bud.rotation.set(.12, 0, -.08); }
    TP.vats.push({ g, y: y + .6 * s }); return g; };
  mkVat(TP.P.vat.x, TP.P.vat.y, TP.P.vat.z, 1, 1);
  for (const z of [9.6, 18.0, 26.4]) mkVat(CX - 2.35, -.2, z, .95, z);
  // 竹：竿（竹节）+ 叶（实例小叶片、风里摇）
  const bamM = mk({ key: 'tpBam', rough: .5, vary: 'varying float vId;', vert: 'vId = float(gl_InstanceID); float sw = sin(uT*.8 + vId*.7)*.05*pow(max(position.y,0.)/6.,2.); transformed.x += sw;', color: 'float nd = lnz(fract(vOP.y/.42)-.5, .05); dc = mix(vec3(.06,.18,.06), vec3(.14,.26,.08), h2(vec2(vId,1.)))*(.85+.2*vn(vOP.xy*vec2(40.,3.))); dc = mix(dc, vec3(.20,.22,.10), nd*.7);' });
  const bamPts = []; for (let i = 0; i < 170; i++) { const side = i < 110; const x = side ? CX - 3.6 - H(i, 1) * 7 : CX + 9 + H(i, 1) * 6, z = Z0 - 2 + H(i, 2) * (NB * BAY + 4); bamPts.push([x, side ? -.2 : -.6, z, 5 + 3 * H(i, 3)]); }
  { const g = new THREE.CylinderGeometry(.028, .035, 1, 8, 12).translate(0, .5, 0), m = new THREE.InstancedMesh(g, bamM, bamPts.length), O = new THREE.Object3D(); bamPts.forEach(([x, y, z, h], i) => { O.position.set(x, y, z); O.scale.set(1, h, 1); O.rotation.set((H(i, 4) - .5) * .08, 0, (H(i, 5) - .5) * .08); O.updateMatrix(); m.setMatrixAt(i, O.matrix); }); m.castShadow = true; cor.add(m);
    const lg = new THREE.PlaneGeometry(.045, .2, 1, 3).translate(0, .1, 0), lm = mk({ key: 'tpBLeaf', rough: .6, side: THREE.DoubleSide, more: { alphaTest: .5 }, vary: 'varying float vId;', vert: 'vId = float(gl_InstanceID); float sw = sin(uT*1.3 + vId*.37)*.08 + sin(uT*2.9+vId)*.03; transformed.x += sw*position.y*2.;',
      color: 'float w = 1.-abs(vUvX.x-.5)*2.; float sh = sin(3.1416*pow(vUvX.y,.8)); if(w < 1.-sh*.95) discard; dc = mix(vec3(.04,.13,.04), vec3(.12,.25,.07), h2(vec2(vId,2.)))*(.8+.3*vUvX.y);' });
    const NL = 9000, lmI = new THREE.InstancedMesh(lg, lm, NL); for (let i = 0; i < NL; i++) { const b = bamPts[i % bamPts.length], hh = b[3] * (.45 + .55 * H(i, 7)); O.position.set(b[0] + (H(i, 8) - .5) * .9 * hh / 6, b[1] + hh, b[2] + (H(i, 9) - .5) * .9 * hh / 6); O.rotation.set((H(i, 10) - .2) * 2.2, H(i, 11) * TAU, (H(i, 12) - .5) * 1.5); O.scale.setScalar(.8 + .5 * H(i, 13)); O.updateMatrix(); lmI.setMatrixAt(i, O.matrix); } lmI.castShadow = true; cor.add(lmI); }
  // 水（廊外溪水）：半透清溪 + 灯笼倒影 + 念珠落水涟漪；水下清晰映出游珠与河床沙砾
  const wy = TP.P.waterY;
  const waterM = X.smat({ side: THREE.DoubleSide, transparent: true, depthWrite: false, u: { ...u }, fs: `varying vec2 vUv; varying vec3 vWP; ${TG.replace(/#define jl[^\n]*\n/, '').replace('float lnz', 'float _lnz')}
      float rip(vec2 p){ float h = 0.; for(int i=0;i<8;i++){ vec4 R = uRip[i]; if(R.z<-50.) continue; float a = uLT - R.z; if(a<0.) continue; float d = length(p-R.xy); h += R.w*sin(d*70.-a*13.)*exp(-a*1.)*exp(-pow((d-a*.22)/(.04+a*.08),2.)); } return h; }
      void main(){ vec2 p = vWP.xz; float n = fbm(p*1.3+vec2(uT*.05, uT*.12)) + .5*fbm(p*4.-vec2(uT*.1,0.)); float rp = rip(p); vec2 gr = vec2(fbm(p*1.3+vec2(.1,0.)+vec2(uT*.05,uT*.12))-fbm(p*1.3+vec2(uT*.05,uT*.12)), fbm(p*1.3+vec2(0.,.1)+vec2(uT*.05,uT*.12))-fbm(p*1.3+vec2(uT*.05,uT*.12)))*1.2 + vec2(dFdx(rp),dFdy(rp))*6.;
        vec3 vd = normalize(vWP - cameraPosition);
        if(gl_FrontFacing){ float fres = pow(1.-abs(vd.y), 3.4); vec3 c = vec3(.018,.045,.046) + mix(uHor, uZen, .3)*.30*fres + uSunCol*.06*fres;
          for(int i=0;i<16;i++){ vec4 L = uTL[i]; if(L.w<=0.) continue; vec3 lm = vec3(L.x, 2.*uWY - L.y, L.z); vec3 a = normalize(lm - cameraPosition); float hz = abs(dot(normalize(cross(a, vec3(0.,1.,0.))), vd - a)); c += uTLC[i].rgb*L.w*.14*exp(-pow(hz/.014,2.))*exp(-pow((dot(vd-a, vec3(0.,1.,0.)))/.20,2.))*(.6+.6*n); }
          c += vec3(.55,.5,.38)*abs(rp)*.45; c = aerial(c, vWP); gl_FragColor = vec4(c, clamp(mix(.24, .82, fres) + abs(rp)*.2, .22, .88)); }
        else { float up = abs(vd.y); vec3 c = mix(vec3(.04,.12,.11), vec3(.34,.46,.36)*(.5+uSunCol*.18), smoothstep(.50,.82,up))*(.8+.4*n) + vec3(.35,.4,.3)*abs(rp)*.6; for(int i=0;i<16;i++){ vec4 L = uTL[i]; if(L.w<=0.) continue; vec2 d = p - L.xz; c += uTLC[i].rgb*L.w*.05/(1.+dot(d,d)*3.5)*smoothstep(.45,.82,up); } gl_FragColor = vec4(c, .42); } }` });
  const wm = add(new THREE.PlaneGeometry(40, 80, 1, 1).rotateX(-Math.PI / 2), waterM, CX + 21.9, wy, 25, sc, false); wm.receiveShadow = false; wm.renderOrder = 2; TP.water = wm;
  // 河底泥沙：暖赭沙纹（随水慢慢移）、细砂粒、鹅卵石、清亮焦散
  const bedM = mk({ key: 'tpBed', rough: .92, gb: 0, color: `vec2 p = vWP.xz; float w = sin((p.x*.6+p.y*.8)*26. + fbm(p*3.)*4. - uLT*.35*uSway); dc = mix(vec3(.20,.16,.11), vec3(.34,.27,.18), .5+.5*fbm(p*2.1))*(.84+.18*w); dc *= .86+.28*h2(floor(p*900.)); float pb = smoothstep(.60,.65, vn(p*13.)); dc = mix(dc, vec3(.14,.13,.11)*(.75+.55*vn(p*60.)), pb*.85);
      float cs = pow(1.-abs(vn(p*7.+vec2(uLT*.3,uLT*.2))-.5)*2., 5.) + pow(1.-abs(vn(p*11.-vec2(uLT*.25,-uLT*.15)+3.)-.5)*2., 7.); dc += vec3(.58,.54,.36)*cs*(.35 + .65*uUnder);` });
  { const g = new THREE.PlaneGeometry(14, 60, 140, 300).rotateX(-Math.PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i); P.setY(i, .04 * X.fbm(x * .8 + 9, z * .8, 4) + .012 * Math.sin((x * .6 + z * .8) * 28)); } g.computeVertexNormals(); const b = add(g, bedM, CX + 8.9, TP.P.bedY, 20, sc); b.castShadow = false; TP.bed = b; }
  add(new THREE.BoxGeometry(.3, 2.2, NB * BAY + 4), stone, CX + 2.05, -1.0, Z0 + NB * BAY / 2, cor);
  // 念珠：108 颗温润紫檀木珠（木纹、油光）+ 红线；uCover 泥沙从下往上盖住
  const BR = .0085; TP.BR = BR;
  const beadM = mk({ key: 'tpBead', rough: .24, gb: .12, vary: 'varying float vId;', vert: 'vId = float(gl_InstanceID);', more: { envMap: ENV, envMapIntensity: .65 },
    color: `vec3 q = vOP/${BR.toFixed(4)}; float gr = sin(q.y*9. + vn(q.xz*3.+vId)*5. + vn(vec2(q.x*2.,vId))*2.); dc = mix(vec3(.28,.095,.035), vec3(.52,.22,.09), .5+.5*gr)*(.82+.32*h2(vec2(vId,7.))); dc = mix(dc, vec3(.10,.035,.018), smoothstep(.18,.12,length(q.xz))*.75);
      float cov = smoothstep(-.002, .002, (uBedY + uCover) - vWP.y + (vn(vWP.xz*900.)-.5)*.004); dc = mix(dc, vec3(.28,.23,.15)*(.8+.35*h2(floor(vWP.xz*1200.)+floor(vWP.y*1200.))), cov);`,
    roughf: `float cov2 = smoothstep(-.002, .002, (uBedY + uCover) - vWP.y); roughnessFactor = mix(roughnessFactor, 1., cov2);` });
  const bm = TP.beads = new THREE.InstancedMesh(new THREE.SphereGeometry(BR, 24, 16), beadM, 109); bm.castShadow = true; bm.receiveShadow = true; bm.frustumCulled = false; sc.add(bm);
  TP.thread = add(new THREE.BufferGeometry(), mk({ key: 'tpThread', rough: .6, color: 'dc = vec3(.40,.03,.03);' }), 0, 0, 0, sc, true); TP.thread.frustumCulled = false;
  TP.tassel = add(lathe([[.0, -.072], [.016, -.07], [.012, -.03], [.005, -.004], [0, 0]], 16)   /* 车削轮廓要自下而上，否则面朝里 */, mk({ key: 'tpTassel', rough: .8, color: 'dc = vec3(.42,.04,.03)*(.7+.4*vn(vec2(atan(vOP.z,vOP.x)*20., vOP.y*40.)));' }), 0, 0, 0, sc, true);
  add(new THREE.TorusGeometry(.012, .002, 8, 16), brass, TP.P.beads.x, TP.P.beads.y + .008, TP.P.beads.z, sc);
  add(new THREE.BoxGeometry(.08, .1, .3), woodL, TP.P.beads.x, TP.P.beads.y + .07, TP.P.beads.z, sc);
  // 泥沙粒：顺水流（+z）一跳一跳地走，近底，远近渐隐
  TP.sand = X.pts(2200, { add: false, u: { uC: U(V(TP.P.beads.x, TP.P.bedY, TP.P.beads.z)), uSd: U(0) }, decl: 'uniform vec3 uC; uniform float uSd;',
    vs: `float L = 1.4; float x = (aS.x-.5)*1.0; float sp = (.08+.14*aS.y)*uSd; float z = fract(aS.z + uT*sp/L)*L - L*.5; float hop = abs(sin(uT*(2.+3.*aS.w)+aS.x*40.))*.012*(.3+aS.y); p = uC + vec3(x, .004 + hop + aS.w*.01, z); sz = .0012+.0016*aS.y; vA = smoothstep(.5,.35, abs(z)/L)*smoothstep(.0,.25,uSd)*.85;`,
    fs: 'c = vec3(.16,.13,.09)*(.7+.6*vS.x); a = smoothstep(.5,.2,r)*.8;' });
  TP.sand.visible = false; sc.add(TP.sand);

  // ================= 灯笼（长廊两排 + 殿前四盏）=================
  const lanBody = lathe([[0, -.19], [.07, -.2], [.13, -.17], [.165, -.1], [.175, 0], [.165, .1], [.13, .17], [.07, .2], [0, .19]], 32);
  const capG = new THREE.CylinderGeometry(.075, .085, .035, 20), tasG = lathe([[0, -.17], [.03, -.17], [.016, -.02], [.012, 0], [0, 0]], 12), strG = new THREE.CylinderGeometry(.004, .004, 1, 6).translate(0, -.5, 0);
  TP.lan = []; for (let i = 0; i < NB; i++) for (const sx of [-1, 1]) TP.lan.push({ hang: [CX + sx * 1.5, 2.86, Z0 + (i + .5) * BAY], L: .28, s: 1, id: TP.lan.length });
  for (const p of TP.hallLan) TP.lan.push({ hang: [p[0], p[1] + .9, p[2]], L: .7, s: 1.6, id: TP.lan.length });
  const NLn = TP.lan.length; TP.lanM = { body: new THREE.InstancedMesh(lanBody, paperRed, NLn), cap: new THREE.InstancedMesh(capG, brass, NLn * 2), tas: new THREE.InstancedMesh(tasG, mk({ key: 'tpTas', rough: .8, color: 'dc = vec3(.40,.03,.02)*(.7+.4*vn(vec2(atan(vOP.z,vOP.x)*30., vOP.y*10.)));' }), NLn), str: new THREE.InstancedMesh(strG, woodL, NLn) };
  for (const k in TP.lanM) { TP.lanM[k].castShadow = false; TP.lanM[k].frustumCulled = false; sc.add(TP.lanM[k]); }
  // ang(i) → [绕 x, 绕 z] 摆角（弧度）；返回每盏的灯心位置（长廊不可见时自动隐去 26 盏廊灯，不漏进大殿镜头）
  TP.swingLan = (ang) => { const O = new THREE.Object3D(), P = []; TP.lan.forEach((l, i) => { const [ax, az] = ang(i, l), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(ax, 0, az)), hang = V(...l.hang), hid = i < NB * 2 && !cor.visible;
      const set = (m, k, off, s = 1) => { O.position.copy(hang).add(off.clone().applyQuaternion(q)); O.quaternion.copy(q); O.scale.setScalar(hid ? 0 : l.s * s); O.updateMatrix(); m.setMatrixAt(k, O.matrix); };
      set(TP.lanM.str, i, V(0, 0, 0), 1); O.scale.set(hid ? 0 : l.s, hid ? 0 : l.L, hid ? 0 : l.s); O.position.copy(hang); O.quaternion.copy(q); O.updateMatrix(); TP.lanM.str.setMatrixAt(i, O.matrix);
      const c = V(0, -l.L - .2 * l.s, 0); set(TP.lanM.body, i, c); set(TP.lanM.cap, i * 2, c.clone().add(V(0, .205 * l.s, 0))); set(TP.lanM.cap, i * 2 + 1, c.clone().add(V(0, -.205 * l.s, 0))); set(TP.lanM.tas, i, c.clone().add(V(0, -.22 * l.s, 0)));
      P.push(hang.clone().add(c.applyQuaternion(q))); }); for (const k in TP.lanM) TP.lanM[k].instanceMatrix.needsUpdate = true; return P; };
  TP.swingLan(() => [0, 0]);

  // ================= 烛焰（实例面片）=================
  const NF = flames.length, fg = new THREE.InstancedBufferGeometry(), pl = new THREE.PlaneGeometry(1, 1); fg.index = pl.index; fg.setAttribute('position', pl.attributes.position); fg.setAttribute('uv', pl.attributes.uv);
  const aP = new Float32Array(NF * 4), aF = new Float32Array(NF * 4); flames.forEach(([x, y, z, s, o], i) => { aP.set([x, y, z, s], i * 4); aF.set([H(i, 51), o, H(i, 52), 0], i * 4); });
  fg.setAttribute('aP', new THREE.InstancedBufferAttribute(aP, 4)); fg.setAttribute('aF', new THREE.InstancedBufferAttribute(aF, 4)); fg.instanceCount = NF;
  const flM = X.smat({ transparent: true, add: true, depthWrite: false, u: { uLT: u.uLT, uIgn: TP.uIgn = U(99), uFK: TP.uFK = U(1), uWindF: TP.uWindF = U(0) },
    vs: `attribute vec4 aP, aF; varying vec3 vWP; varying vec2 vUv; varying vec4 vF; varying float vK; uniform float uLT, uIgn, uFK, uWindF; void main(){ vUv = uv; vF = aF;
      float lit = aF.y < -1. ? 1. : smoothstep(aF.y*1.4, aF.y*1.4+.8, uIgn); float fl = .86 + .14*vn(vec2(uT*6.+aF.x*50., aF.x*9.)); vK = lit*uFK;
      vec3 c = aP.xyz; vec3 dir = normalize(c - cameraPosition); vec3 R = normalize(cross(dir, vec3(0.,1.,0.))); float h = aP.w*(.25+.75*lit)*fl; float sw = (vn(vec2(uT*2.1+aF.x*30., 1.))-.5)*.35 + uWindF*(.6+.4*vn(vec2(uT*5.,aF.x*9.)));
      vec2 q = position.xy; vec3 p = c + R*q.x*h*1.9 + vec3(0.,1.,0.)*(q.y+.32)*h*2.2; p += R*sw*h*pow(max(q.y+.3,0.),2.)*1.2; vec4 mv = viewMatrix*vec4(p,1.); vWP = p; gl_Position = projectionMatrix*mv; }`,
    fs: `varying vec2 vUv; varying vec4 vF; varying float vK; uniform float uLT; void main(){ vec2 q = vUv - vec2(.5,.18); q.x *= 1.9; float y = q.y/.62;
      float wd = .22*sin(3.1416*clamp(pow(max(y,0.),.55),0.,1.))*(1.-.2*y) + .001; float d = abs(q.x)/wd; float body = (1.-smoothstep(.55,1.,d))*step(0.,y)*step(y,1.);
      float core = (1.-smoothstep(.1,.55,d))*smoothstep(.0,.15,y)*smoothstep(.62,.3,y); float base = smoothstep(.12,.0,y)*step(-.04,y)*(1.-smoothstep(.3,1.,d));
      vec3 c = vec3(1.6,.55,.12)*body + vec3(2.6,2.1,1.2)*core*1.6 + vec3(.15,.22,.9)*base*.5; float a = max(body, base);
      float halo = exp(-dot(q*vec2(.55,1.1),q*vec2(.55,1.1))*16.)*.22; c += vec3(1.,.55,.18)*halo; c *= vK; if(vK<.003) discard; gl_FragColor = vec4(c, 1.); }` });
  const fm = new THREE.Mesh(fg, flM); fm.frustumCulled = false; fm.renderOrder = 5; sc.add(fm); TP.flames = fm; TP.flameN = NF; TP.flameList = flames;

  // ================= 真点光（给她 MToon、也照景物）=================
  TP.pl = [0, 1, 2, 3].map(() => { const l = new THREE.PointLight(0xffa050, 0, 12, 2); l.castShadow = false; sc.add(l); return l; });
  w.hemi.intensity = 0;
});

// ---------- 设光、设机位 ----------
TP.cam = (pos, look, fov = 40) => { const c = TP.w.cam; c.position.set(...pos); c.up.set(0, 1, 0); c.lookAt(...look); c.fov = fov; c.aspect = 16 / 9; c.updateProjectionMatrix(); c.updateMatrixWorld(); };
TP.lamps = (L) => { const a = TP.u.uTL.value, b = TP.u.uTLC.value; for (let i = 0; i < 16; i++) { const l = L[i]; if (!l) { a[i].set(0, 0, 0, 0); continue; } a[i].set(l.p[0], l.p[1], l.p[2], l.k ?? 1); const c = l.c || [1, .55, .2]; b[i].set(c[0], c[1], c[2], l.f ?? 2); } };
// 真点光：[{ p, c, k, d }]，最多 4 盏
TP.real = (L) => TP.pl.forEach((l, i) => { const q = L[i]; if (!q) { l.visible = false; l.intensity = 0; return; } l.visible = true; l.position.set(...q.p); l.color.setRGB(...(q.c || [1, .62, .3])); l.intensity = q.k ?? 1; l.distance = q.d ?? 12; });
TP.PAL = {
  dusk: { zen: [.035, .035, .10], hor: [1.05, .40, .14], gnd: [.16, .08, .05], sun: [2.4, 1.05, .38], fog: [.30, .17, .14], cl: [1.1, .6, .4], cs: [.16, .1, .16], amb: [.075, .05, .045], haze: .7, stars: .05, moon: 0, int: 2.2, sunE: 6, sunA: 180 },
  under: { zen: [.03, .08, .08], hor: [.09, .18, .15], gnd: [.03, .06, .05], sun: [.95, .88, .68], fog: [.055, .115, .105], cl: [.35, .45, .42], cs: [.06, .10, .10], amb: [.12, .16, .14], haze: .2, stars: 0, moon: 0, int: 1.0, sunE: 42, sunA: 150 },
};
// o: { t 全片秒, sunA, sunE, under 0..1, focus:[x,y,z], shadowR, post, amb }
TP.set = (o = {}) => {
  const X = MZ.X, w = TP.w, lt = TP.lt(o.t ?? 0), un = o.under || 0;
  const p = X.pal(TP.PAL.dusk, TP.PAL.under, un); if (o.amb) p.amb = p.amb.map((v, i) => v * o.amb);
  X.light(w, p, { sunE: o.sunE ?? 6, sunA: o.sunA ?? 180, fogD: X.mix(o.fogD ?? .0016, .14, un), fogH: un > .5 ? 0 : .004, fogY: un > .5 ? 50 : -60, wind: .4, focus: X.V3(...(o.focus || [0, 1, -4])), shadowR: o.shadowR ?? 16, sunSize: .035 });
  w.sun.intensity *= o.sunK ?? 1;
  const u = TP.u; u.uLT.value = lt; u.uUnder.value = un; u.uDay.value = o.day ?? 1; u.uSway.value = o.sway ?? 0;
  return { t: lt, lt, cloud: null, exp: 1.05, sat: 1.12, con: 1.08, bloom: .65, edge: .5, edgeFar: 400, ao: .75, aoR: .45, rays: .35, rayK: .5, thr: .95, ...(o.post || {}) };
};
// ---------- 供桌上那束剪下的长发（他的），白发带系着；垫一方黄绫 ----------
MZ.X.build.push((X, THREE, M) => {
  const V = X.V3, H = M.hash, sc = TP.w.sc, P0 = TP.P.hair, g = new THREE.Group(); g.position.copy(P0); g.rotation.y = .35; sc.add(g); TP.hairG = g;
  const cl = new THREE.PlaneGeometry(.62, .34, 30, 10).rotateX(-Math.PI / 2), Q = cl.attributes.position; for (let i = 0; i < Q.count; i++) Q.setY(i, .002 * Math.sin(Q.getX(i) * 40) + .0015 * Math.cos(Q.getZ(i) * 50));
  cl.computeVertexNormals(); const silkY = TP.mk({ key: 'tpSilkY', rough: .45, color: 'dc = vec3(.62,.42,.07)*(.82+.25*vn(vec2(vWP.x*300., vWP.z*20.))); dc *= .9+.12*vn(vWP.xz*60.);' });
  const c = new THREE.Mesh(cl, silkY); c.position.set(.08, .001, 0); c.receiveShadow = true; g.add(c);
  // 发丝：N 条细带，从系结处（x=0）往 +x 铺开约 0.5 米，S 形、渐渐散开；另一头齐剪的短发茬（x<0）
  const N = 1600, SEG = 26, pos = [], nor = [], uv = [], idx = []; let vtx = 0;
  for (let i = 0; i < N; i++) { const a = H(i, 1) * Math.PI * 2, rr = Math.sqrt(H(i, 2)), len = .48 + .1 * H(i, 3), wv = .02 * (H(i, 4) - .5), ph = H(i, 5) * 6, lay = .002 + .016 * rr * (.5 + .5 * Math.sin(a));
    const pts = []; for (let k = 0; k <= SEG; k++) { const u = k / SEG, x = -.045 + (len + .045) * u, spread = .008 + .03 * Math.pow(Math.max(0, u - .06), 1.2);   // 一束长发：尾端只微微散开，不是扫帚
      const zz = Math.cos(a) * rr * spread + .045 * Math.sin(u * 5.5 + .5) * u + wv * u * u * 3 + .003 * Math.sin(u * 30 + ph) * u, yy = lay * (1 - .6 * u) + .0025 * (1 - u) + (u < .1 ? .006 * Math.cos(a) * rr : 0); pts.push([x, yy + .002, zz]); }
    const w = .0014 * (.7 + .6 * H(i, 6));
    for (let k = 0; k <= SEG; k++) { const p = pts[k], q = pts[Math.min(SEG, k + 1)], o = pts[Math.max(0, k - 1)], tx = q[0] - o[0], tz = q[2] - o[2], l = Math.hypot(tx, tz) || 1, nx = -tz / l * w, nz = tx / l * w;
      const sxn = Math.cos(a) * rr * .55; pos.push(p[0] + nx, p[1], p[2] + nz, p[0] - nx, p[1], p[2] - nz); nor.push(-tz / l * sxn, .88, tx / l * sxn, tz / l * sxn, .88, -tx / l * sxn); uv.push(0, k / SEG, 1, k / SEG); if (k < SEG) idx.push(vtx + 2 * k, vtx + 2 * k + 1, vtx + 2 * k + 2, vtx + 2 * k + 1, vtx + 2 * k + 3, vtx + 2 * k + 2); }
    vtx += 2 * (SEG + 1); }
  const hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); hg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); hg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); hg.setIndex(idx);
  const hairM = TP.mk({ key: 'tpHair', rough: .32, side: THREE.DoubleSide, gb: 0, color: 'dc = vec3(.062,.042,.030)*(.75+.55*vn(vec2(vWP.z*900., vWP.x*8.)));',
    late: 'vec3 vw = normalize(cameraPosition - vWP); float sh = 0.; for(int i=0;i<16;i++){ vec4 L = uTL[i]; if(L.w<=0.) continue; vec3 l = normalize(L.xyz - vWP); vec3 hh = normalize(l+vw); sh += L.w*pow(max(0.,1.-abs(hh.x*.85+hh.z*.35)),14.)/(1.+dot(L.xyz-vWP,L.xyz-vWP)*uTLC[i].w); } outgoingLight += vec3(1.,.68,.38)*sh*.85*(.45+vn(vec2(vWP.z*700.,vWP.x*30.)));' });
  const hm = new THREE.Mesh(hg, hairM); hm.castShadow = true; hm.receiveShadow = true; g.add(hm);
  // 白发带：系结处绕两圈的带子 + 柔垂发带尾（清晰浮于黄绫之上，不穿桌面）
  const white = TP.mk({ key: 'tpRibbon', rough: .42, side: THREE.DoubleSide, gb: .12, color: 'dc = vec3(.84,.82,.78)*(.9+.08*vn(vec2(vUvX.x*400., vUvX.y*40.))); dc *= .94+.06*sin(vUvX.y*900.);' });
  for (const dx of [-.006, .006]) { const r = new THREE.Mesh(new THREE.TorusGeometry(.0135, .002, 8, 32), white); r.rotation.y = Math.PI / 2; r.scale.set(1, .75, 1); r.position.set(dx, .0115, 0); r.castShadow = true; g.add(r); }
  const strip = (pts, w) => { const cv = new THREE.CatmullRomCurve3(pts.map(p => V(...p))), n = 40, P = [], Nn = [], Uv = [], I = []; for (let k = 0; k <= n; k++) { const p = cv.getPointAt(k / n), t = cv.getTangentAt(k / n), s_ = V(-t.z, 0, t.x).normalize().multiplyScalar(w / 2);
      P.push(p.x + s_.x, p.y, p.z + s_.z, p.x - s_.x, p.y, p.z - s_.z); Nn.push(0, 1, 0, 0, 1, 0); Uv.push(0, k / n, 1, k / n); if (k < n) I.push(2 * k, 2 * k + 1, 2 * k + 2, 2 * k + 1, 2 * k + 3, 2 * k + 2); }
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); bg.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); bg.setAttribute('uv', new THREE.Float32BufferAttribute(Uv, 2)); bg.setIndex(I); const m = new THREE.Mesh(bg, white); m.castShadow = true; g.add(m); };
  strip([[0, .022, -.004], [-.02, .019, -.03], [-.06, .009, -.06], [-.11, .0065, -.08], [-.17, .006, -.07]], .010);
  strip([[0, .022, .004], [-.015, .018, .03], [-.045, .009, .07], [-.09, .0065, .1], [-.13, .006, .135]], .010);
  for (const sg of [-1, 1]) { const lp = new THREE.Mesh(new THREE.TorusGeometry(.012, .0028, 8, 24), white); lp.position.set(-.004, .025, sg * .012); lp.rotation.set(Math.PI / 2 - .35, sg * .6, 0); lp.scale.set(1, .52, 1); g.add(lp); }
});
})();
