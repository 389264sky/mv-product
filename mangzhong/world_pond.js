// world_pond.js —— 水田荷塘世界：镜面水田（倒影 + 细纹 + 涟漪 + 灯的暖光）、一行行秧苗、田埂、远处白墙黛瓦村子、远山和山腰山寺（借河湾世界的山、寺、房子、树的几何）、
// 水田里的莲（莲子 → 卷着的嫩叶 → 浮叶 / 立叶 → 花苞 → 开花 → 枯荷，按「前沿」从她脚下一波波推开；近处三维实例，远处画在水面上一直铺到天边）、
// 小船、萤火、落雪、山寺夜灯；夜空里的灯群 → 星河 → 星光莲花。mood：dawn / day / night / snow / silver / star / gold。
// 用法：
//   const w = MZ.pond.w;                               // X.world：{ sc, cam, sun, sky }
//   MZ.pond.cam([x,y,z], [tx,ty,tz], fov)              // 机位（米；水面 y=0，她种莲的地方在原点，山寺在 -z 方向约 1.8 公里的山腰）
//   MZ.pond.lotus({ leaf, bud, bloom, gold, goldK, wither, ext, rice })   // 莲的生长：各是「前沿」离原点多少米（d < 前沿的长出来），ext 荷塘边界，wither 0..1 枯，rice 0..1 秧苗
//   const ro = MZ.pond.set('dawn', { t, to: 'day', k: .3, lamps: [{x,y,z,k}], ripples: [{x,z,age,k}], post: {…} })
//   MZ.X.render(ctx, w, { ...ro, overlay }); MZ.finish(ctx);
//   MZ.pond.hero / his / crowd：纸莲灯（MZ.lantern.make）；MZ.pond.sky.u：远处灯群 → 星河的 uniform；MZ.pond.boat：小船（Group）；MZ.pond.P：地标
(() => {
const MZ = window.MZ = window.MZ || {}; MZ.S = MZ.S || {}; MZ.setup = MZ.setup || [];
const PD = MZ.pond = MZ.pond || {};
// 和 core.js GLSL 同一套整数哈希、值噪声：JS 摆实例、着色器上色两边对得上
const _h = (x) => { x ^= x >>> 16; x = Math.imul(x, 0x7feb352d); x ^= x >>> 15; x = Math.imul(x, 0x846ca68b | 0); x ^= x >>> 16; return x >>> 0; };
const h2 = (a, b) => _h((Math.imul(a | 0, 1597334677) ^ _h(Math.imul(b | 0, 3812015801 | 0))) >>> 0) / 4294967295;
const vn = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * u * (u * (u * 6 - 15) + 10); v = v * v * v * (v * (v * 6 - 15) + 10);
  const a = h2(i, j), b = h2(i + 1, j), c = h2(i, j + 1), d = h2(i + 1, j + 1); return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v; };
// 生长前沿的「距离」：离原点的距离加一点大块起伏，前沿不是正圆
const dj = PD.dj = (x, z) => Math.hypot(x, z) + 30 * (vn(x * .012 + 3.1, z * .012 + 7.7) - .5);
const PA = .1, PC = Math.cos(PA), PS = Math.sin(PA), CW = 24, CD = 15;   // 田块：转 0.1 弧度的 24×15 米格子
PD.plot = (x, z) => { const qx = (x * PC - z * PS) / CW + .5, qz = (x * PS + z * PC) / CD + .5, i = Math.floor(qx), j = Math.floor(qz), fx = qx - i, fz = qz - j; return { i, j, e: Math.min(Math.min(fx, 1 - fx) * CW, Math.min(fz, 1 - fz) * CD) }; };
const GL = PD.GL = /* glsl */`
  uniform float uLeafF, uLeafS, uBudF, uBloomF, uFlS, uGoldF, uGoldK, uWither, uRebirth, uExt, uRice, uRiceR, uR3, uClr, uPlotWave;
  float djf(vec2 p){ return length(p) + 30.*(vn(p*.012 + vec2(3.1,7.7)) - .5); }
  vec3 plotQ(vec2 p){ vec2 q = vec2(p.x*${PC.toFixed(9)} - p.y*${PS.toFixed(9)}, p.x*${PS.toFixed(9)} + p.y*${PC.toFixed(9)}); vec2 g = q/vec2(${CW}.,${CD}.) + .5; vec2 f = fract(g); return vec3(min(min(f.x,1.-f.x)*${CW}., min(f.y,1.-f.y)*${CD}.), q); }
  float plotLit(vec2 p){ float ang = atan(p.y, p.x); float w = .10 + .56*clamp(length(p)/230., 0., 1.) + .16*(fbm(p*.016) - .5) + .05*sin(ang*3. + length(p)*.024); return smoothstep(w, w + .20, uPlotWave); }
  vec3 gbS(vec3 c, float fr, float k){ return c * (1. - k*.34*smoothstep(.45, 1., fr)); }`;
// 村子：几处高出水田的土台，房子、树都在上面
const VILL = PD.VILL = [[150, -300, 46], [-230, -430, 55], [330, -620, 60], [-430, -170, 44], [400, 110, 50], [-280, 290, 48], [70, 440, 42], [-70, -760, 70], [560, -330, 50]];
const mound = PD.mound = (x, z) => { let h = -1; for (const [cx, cz, r] of VILL) { const d = Math.hypot(x - cx, z - cz) / r + .16 * (vn(x * .05 + cx, z * .05) - .5); h = Math.max(h, 1.15 * (1 - smoothstep(.62, 1, d)) - .5 * smoothstep(.9, 1.15, d)); } return h; };
function smoothstep(a, b, x) { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }

MZ.X.build.push((X, THREE, M) => {
  const V3 = X.V3, U = (v) => ({ value: v }), TAU = M.TAU, RV = MZ.river, O = new THREE.Object3D(), r = M.rng(5151);
  const w = PD.w = X.world(14000), sc = w.sc; w.cam.near = .03; w.cam.far = 14000;
  PD.u = { uLeafF: U(-50), uLeafS: U(16), uBudF: U(-50), uBloomF: U(-50), uFlS: U(18), uGoldF: U(-50), uGoldK: U(0), uWither: U(0), uRebirth: U(-50), uExt: U(1e5), uRice: U(1), uRiceR: U(40), uR3: U(84), uWinK: U(0), uClr: U(0), uPlotWave: U(10) };
  PD.P = { her: V3(0, 0, 0) };
  const geo = (P, N, UV, I) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); if (I) g.setIndex(I); return g; };
  const find = (key) => { let f = null; RV.w.sc.traverse(o => { if (!f && o.isInstancedMesh && o.material.customProgramCacheKey && o.material.customProgramCacheKey().startsWith(key)) f = o; }); if (!f) throw new Error('world_pond：河湾世界里找不到 ' + key); return f; };

  // ---------- 远山、山寺（和河湾同一片山、同一座寺）----------
  RV.mounts.forEach(m => { const k = new THREE.Mesh(m.geometry, m.material); k.position.copy(m.position); k.frustumCulled = false; sc.add(k); });
  // 山寺：同一座寺，挪到荷塘正对的前山山腰上（原位置从荷塘看被前山挡住）
  { const m0 = RV.mounts[0], a = -Math.PI / 2 - .2, q = m0.at(a, .42); PD.temple = RV.temple.clone(); PD.temple.position.set(q[0], q[1] + m0.position.y - 2, q[2] + m0.position.z); PD.temple.scale.setScalar(.85); PD.temple.lookAt(0, PD.temple.position.y, 0); sc.add(PD.temple);
    PD.P.temple = PD.temple.position.clone(); }

  // ---------- 水田：平面镜像 + 细纹 + 涟漪 + 灯光 + 远处的莲（画在水面上）+ 远处的秧苗行 ----------
  PD.wu = { tRefl: U(null), uVPm: U(new THREE.Matrix4()), uWT: U(V3(.03, .045, .04)), uGlit: U(1), uRefK: U(1), uIce: U(0),
    uRp: U([0, 1, 2, 3].map(() => new THREE.Vector4())), uLp: U([0, 1, 2, 3].map(() => new THREE.Vector4())), uLc: U([0, 1, 2, 3].map(() => V3(1, .55, .2))), ...PD.u };
  const water = PD.water = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), X.smat({ u: PD.wu, fs: `
    varying vec2 vUv; varying vec3 vWP; uniform sampler2D tRefl; uniform mat4 uVPm; uniform vec3 uWT; uniform float uGlit, uRefK, uIce, uSnow; uniform vec4 uRp[4], uLp[4]; uniform vec3 uLc[4];
    ${GL}
    vec3 leafCol(float rr, float th, float h, float s, float wi, float sn){
      float va = fract(th/6.2832*17. + .5) - .5; float vein = (1. - smoothstep(0., .05, abs(va)))*smoothstep(.1, .3, rr);
      vec3 c = mix(vec3(.040,.19,.095), vec3(.075,.29,.15), h); c = mix(vec3(.26,.32,.10), c, smoothstep(.04, .22, rr));
      c *= 1. + .4*vein; c = mix(c, vec3(.015,.075,.045), smoothstep(.7, 1., rr)*.55);
      c = mix(c, mix(vec3(.16,.26,.05), vec3(.26,.08,.08), smoothstep(.5,1.,rr)), (1. - smoothstep(.5, 1., s))*.8);
      c = mix(c, mix(vec3(.25,.15,.045), vec3(.08,.045,.02), h), wi*(.55+.45*h));
      return mix(c, vec3(.78,.83,.90), sn*smoothstep(.3,.7,h+.2)*.8); }
    vec4 carpet(vec2 p, float px){
      vec4 acc = vec4(0.); vec3 gsum = vec3(0.);
      for (int k = 0; k < 2; k++) { float cs = k == 0 ? 1.05 : .75; vec2 off = k == 0 ? vec2(0.) : vec2(.37,.71); vec2 q = p/cs + off; vec2 id = floor(q), f = fract(q);
        float h = h2(id + float(k)*53.); vec2 c0 = .5 + (vec2(h2(id+3.), h2(id+7.)) - .5)*.32; vec2 cw = (id + c0 - off)*cs;
        float dd = djf(cw); float rb = smoothstep(0., 36., uRebirth - dd); float wi = uWither*(1. - rb); float sn = uSnow*(1. - rb);
        float s = clamp((uLeafF - dd)/uLeafS, 0., 1.)*smoothstep(uExt, uExt*.55, dd)*mix(smoothstep(.15, .95, plotQ(cw).x + (fbm(cw*.09) - .5)*1.8), smoothstep(.24,.53,fbm(cw*.031)), smoothstep(17.,50.,length(cw)))*(1. - .72*4.*rb*(1. - rb)*smoothstep(.1, .5, uWither));
        float R = (.30 + .17*h)*cs*smoothstep(.06, .9, s)*(1. - .25*wi); vec2 v = (f - c0)*cs; float rr = length(v);
        float aa = px*.8 + .01; float m = (1. - smoothstep(R - aa, R + aa, rr))*step(.001, s);
        vec3 col = leafCol(rr/max(R,.01), atan(v.y, v.x), h, s, wi, sn);
        float fl = step(.42, h2(id + 11. + float(k)*7.));
        float bd = clamp((uBudF - dd)/uFlS, 0., 1.)*smoothstep(uExt, uExt*.55, dd)*(1. - .75*4.*rb*(1. - rb)*smoothstep(.1, .5, uWither));
        float bl = clamp((uBloomF - dd - h*6.)/uFlS, 0., 1.)*step(.001, bd)*(1. - .85*(1. - rb)*smoothstep(.2, .6, uWither));
        float fR = cs*(.07 + .25*bl)*bd*(1. - wi); float fm = fl*(1. - smoothstep(fR - aa, fR + aa, length(v - vec2(.12,.08)*cs*h)));
        vec3 fc = mix(vec3(.62,.18,.28), vec3(1.0,.45,.58), smoothstep(.0, 1., bl)); float crest = exp(-pow((uBloomF - dd)/45., 2.))*smoothstep(uExt, uExt*.55, dd); float gk = clamp((uGoldF - dd)/8., 0., 1.)*uGoldK;
        float marshPat = .58*(.55 + .85*fbm(p*.034 + float(k)*2.1));
        vec3 goldTone = vec3(1.55, .98, .34)*gk*(.82 + .35*fbm(p*.06));
        col = mix(col, fc, fm); gsum += goldTone*fm*bl + vec3(1.1,.52,.42)*crest*fm*.55;
        float cov = 3.1416*R*R/(cs*cs); float fcov = marshPat*3.1416*fR*fR/(cs*cs);   // 远景按平滑群落覆盖率积分，无像素椒盐噪点
        float far = smoothstep(.22, .85, px/cs);
        vec4 near_ = vec4(col, m), farv = vec4(mix(leafCol(.55, .3, .5, s, wi, sn), fc, fcov/max(cov,.01)), clamp(cov*(.65 + .45*fbm(p*.04)), 0., .90));
        vec4 lay = mix(near_, farv, far); acc.rgb = mix(acc.rgb, lay.rgb, lay.a); acc.a = acc.a + lay.a*(1. - acc.a);
        gsum = mix(gsum, goldTone*fcov*bl*1.65 + vec3(1.1,.52,.42)*crest*fcov*.55, far); acc.a = max(acc.a, crest*.25*step(.001, s)); }
      return vec4(acc.rgb + gsum, acc.a); }
    void main(){
      vec3 V = normalize(vWP - cameraPosition); float dist = length(vWP - cameraPosition); vec2 p = vWP.xz; float px = length(fwidth(p));
      float near = 1. - smoothstep(15., 260., dist);
      float cat = smoothstep(.5, .78, fbm(p*.025 + vec2(uT*.015, uT*.004)));   // 风吹过的一片片细纹
      vec2 g = vec2(vn3(vec3(p*.6, uT*.22)) - .5, vn3(vec3(p*.6 + 5.3, uT*.22)) - .5);
      vec2 g2 = vec2(vn3(vec3(p*vec2(2.4,4.2), uT*.45)) - .5, vn3(vec3(p*vec2(2.4,4.2) + 3.1, uT*.45)) - .5);
      vec2 rn = vec2(0.); float rl = 0.;
      for (int i = 0; i < 4; i++) { vec4 L = uRp[i]; if (L.w <= 0.) continue; vec2 dd = p - L.xy; float r = length(dd);
        for (int j = 0; j < 4; j++) { float a = L.z - float(j)*.32; if (a <= 0.) continue; float R = .04 + .62*sqrt(a); float x = (r - R)/(.018 + .03*a); float ring = exp(-x*x)*exp(-a*.75)*smoothstep(0., .08, a)*L.w;
          rl += ring; rn += dd/max(r,1e-3)*(-2.*x*ring)*.028; } }
      vec2 nn = (g*.010 + g2*.016*(.25 + cat))*near + rn;
      vec3 N = normalize(vec3(-nn.x, 1., -nn.y));
      vec4 c4 = uVPm*vec4(vWP,1.); vec2 uvr = c4.xy/c4.w*.5 + .5; uvr += vec2(nn.x*.6, nn.y*1.4)*.22*(.25 + .75*near);
      vec3 rf = texture2D(tRefl, clamp(uvr, .002, .998)).rgb;
      float cosv = max(dot(-V, N), 0.); float fres = .05 + .95*pow(1. - cosv, 5.);
      vec3 mud = uWT*(uAmb*.9 + .03)*(.8 + .4*vn(p*.4));
      vec3 c = mix(mud, rf*.94, clamp(fres*uRefK + .38*uRefK, 0., .96));   // 水浅、天光亮：水田如镜
      vec3 Rr = reflect(V, N); float sp = pow(max(dot(Rr, uSunDir), 0.), 600.); vec3 Rg = reflect(V, normalize(N + vec3(g2.x, 0., g2.y)*.35*near));
      float gl = pow(max(dot(Rg, uSunDir), 0.), 260.)*smoothstep(.55, .7, vn(p*vec2(9.,15.) + vec2(uT*.5, -uT*.4)))*(.3 + .7*cat);
      c += uSunCol*vec3(1.2,1.,.7)*(sp*.5 + gl*2.2)*uGlit;
      c = mix(c, c*1.08 + uLnC0()*.0, 0.);
      c += vec3(.9,.95,1.)*rl*.06*(uAmb.g*2. + .2);
      for (int i = 0; i < 4; i++) { vec4 Lp = uLp[i]; if (Lp.w <= 0.) continue; vec3 Ld = Lp.xyz - vWP; float dd = length(Ld); Ld /= dd;
        c += uLc[i]*Lp.w*(.08/(1. + dd*dd*1.6) + pow(max(dot(Rr, Ld), 0.), 90.)*2./(1. + dd*dd*.15) + rl*.6/(1. + dd*dd)); }
      // 远处秧苗：一行行（转到田块坐标里画行），太远按覆盖率平均
      vec3 pq = plotQ(p); float dC = length(p);
      float rk = uRice*smoothstep(uRiceR - 5., uRiceR, dC)*step(.45, pq.x)*smoothstep(uLeafF + 6., uLeafF + 30., djf(p));
      if (rk > 0.) { float rowd = abs(fract(pq.z/.28) - .5)*.28, cl = abs(fract(pq.y/.22 + h2(vec2(floor(pq.z/.28), 3.))) - .5)*.22;
        float m = (1. - smoothstep(.025, .025 + px, length(vec2(rowd, cl*.6)))); float fr_ = smoothstep(.04, .2, px);
        vec3 rc = vec3(.10,.24,.05)*(uAmb*1.3 + uSunCol*max(uSunDir.y,0.)*.7)*(.8 + .4*h2(floor(p*3.)));
        c = mix(c, rc, rk*mix(m*.95, .30, fr_)); }
      // 远处的莲与近处尚未铺亮的田块：uPlotWave 按田块先后逐块温和亮起
      float wave = uPlotWave < 5. ? plotLit(p) : 1.;
      float cr = max(smoothstep(uR3 - 6., uR3 + 4., dC)*mix(.12, 1., wave), .88*smoothstep(.6, 2.5, dC - uClr)*smoothstep(5., 20., cameraPosition.y)*wave);
      if (cr > 0. && uLeafF > 0.) { vec4 lc = carpet(p, px); vec3 emit = max(lc.rgb - 1., 0.); vec3 lit = lc.rgb*(uAmb*1.25 + uSunCol*max(uSunDir.y, .05)*.8); c = mix(c, lit, lc.a*cr) + emit*cr*.90; }
      // 俯瞰时以疏密相间的浅滩、水道和弧形花潮串起田块。
      float high = smoothstep(9.,65.,cameraPosition.y)*smoothstep(16.,80.,dC);
      if(high>0.){
        vec2 bank = p + 15.*(vec2(fbm(p*.012),fbm(p*.012+8.))-.5);
        float r = length(bank), phi = atan(bank.y,bank.x);
        float curl = cos(6.*phi-r*.057+1.6*fbm(bank*.018));
        float clusterK = smoothstep(.28,.73,fbm(bank*.025)+.17*curl);
        float opened = smoothstep(0.,max(1.,uFlS),uBloomF-djf(p));
        vec3 dye = mix(vec3(.012,.074,.068),vec3(.82,.23,.32),clusterK*clusterK);
        vec3 lit = mix(dye*(uAmb*1.55+.16),vec3(.016,.035,.066)+vec3(.59,.24,.047)*clusterK*clusterK*wave*(.24+.76*fbm(p*.36)) + vec3(.85,.44,.13)*pow(.5+.5*curl,22.)*wave*(.15+.85*fbm(p*.08)), uGoldK);
        c = mix(c,lit,high*opened*(.38+.24*uGoldK)*(1.-uWither));
      }
      float dRb = smoothstep(0., 36., uRebirth - djf(p));
      c = mix(c, vec3(.66,.74,.84)*(uAmb + .22), uIce*(1. - dRb)*smoothstep(.4, .7, fbm(p*.08))*.6);
      gl_FragColor = vec4(aerial(c, vWP), 1.); }`.replace('c = mix(c, c*1.08 + uLnC0()*.0, 0.);', '') }));
  water.renderOrder = 1; sc.add(water);

  // ---------- 田埂：沿田块边放一段段土埂（顶上草、两侧湿泥），在顶点里按世界坐标扭一点，不是尺子画的直线 ----------
  { const P = [], N = [], UV = [], I = [], prof = [[-.42, -.5], [-.31, -.05], [-.24, .07], [-.18, .115], [-.06, .128], [.06, .128], [.18, .115], [.24, .07], [.31, -.05], [.42, -.5]], NL = 14;
    for (let i = 0; i <= NL; i++) { const x = i / NL; prof.forEach(([z, y], k) => { P.push(x, y, z); N.push(0, 1, 0); UV.push(x, k / (prof.length - 1)); }); }
    for (let i = 0; i < NL; i++) for (let k = 0; k < prof.length - 1; k++) { const a = i * prof.length + k, b = a + prof.length; I.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = geo(P, N, UV, I); g.computeVertexNormals();
    const segs = []; const RG = 1100;
    for (let i = -Math.ceil(RG / CW) - 2; i <= Math.ceil(RG / CW) + 2; i++) for (let j = -Math.ceil(RG / CD) - 2; j <= Math.ceil(RG / CD) + 2; j++) {
      const wx = (a, b) => [(a - .5) * CW * PC + (b - .5) * CD * PS, -(a - .5) * CW * PS + (b - .5) * CD * PC];
      for (const [di, dj_, L] of [[1, 0, CW], [0, 1, CD]]) { const p0 = wx(i, j), p1 = wx(i + di, j + dj_), mx = (p0[0] + p1[0]) / 2, mz = (p0[1] + p1[1]) / 2;
        if (Math.hypot(mx, mz) > RG || mound(mx, mz) > .1 || h2(i * 3 + di + 500, j * 7 + dj_ + 900) < .12) continue; segs.push([p0, p1, L]); } }
    const rm = new THREE.InstancedMesh(g, X.mat({ rough: .95, key: 'pdRidge', u: PD.u, decl: GL, vary: 'varying float vRid;', rim: 0,
      vert: `vec4 iw = instanceMatrix*vec4(transformed, 1.); vec2 wp = iw.xz; transformed.z += (fbm(wp*.05) - .5)*1.4 + (vn(wp*.18) - .5)*.45; transformed.y += (vn(wp*.35) - .5)*.08*step(-.07, position.y) - .34*smoothstep(17., 50., length(wp)); vRid = vn(wp*1.7);`,
      color: `float y = vOP.y; float n = fbm(vWP.xz*2.3); float tuft = smoothstep(.45, .8, vn(vWP.xz*9.)); float rb = smoothstep(0., 36., uRebirth - djf(vWP.xz));
        vec3 grass = mix(vec3(.05,.085,.03), vec3(.13,.17,.06), n)*(.75 + .5*tuft); vec3 mud = mix(vec3(.10,.07,.042), vec3(.15,.105,.06), n);
        dc = mix(mud, grass, smoothstep(.05, .10, y + (vRid - .5)*.06)); dc = mix(dc, mix(vec3(.17,.12,.07), vec3(.24,.18,.10), n), (1. - smoothstep(.04, .09, abs(vOP.z + (vRid - .5)*.05)))*smoothstep(.1, .12, y)*.8); dc = mix(dc, vec3(.035,.028,.02), 1. - smoothstep(-.02, .05, y));
        dc += vec3(.26,.16,.05)*uGoldK*.65;
        dc = mix(dc, vec3(.78,.80,.85), uSnow*(1. - rb)*smoothstep(.0, .12, y)*(.6 + .4*n));`,
      late: 'outgoingLight = gbS(outgoingLight, fr, .5);' }), segs.length);
    segs.forEach(([p0, p1, L], k) => { O.position.set(p0[0], 0, p0[1]); O.rotation.set(0, -Math.atan2(p1[1] - p0[1], p1[0] - p0[0]), 0); O.scale.set(L, 1, 1); O.updateMatrix(); rm.setMatrixAt(k, O.matrix); });
    rm.frustumCulled = false; rm.receiveShadow = true; sc.add(rm); PD.ridges = rm; }

  // ---------- 村子：土台、白墙黛瓦（借河湾的房子）、树 ----------
  { const P = [], N = [], UV = [], I = [];
    for (const [cx, cz, R0] of VILL) { const o = P.length / 3, NR = 26, NA = 64;
      for (let i = 0; i <= NR; i++) for (let j = 0; j <= NA; j++) { const rr = i / NR * R0 * 1.18, a = j / NA * TAU, x = cx + Math.cos(a) * rr, z = cz + Math.sin(a) * rr; P.push(x, mound(x, z) + (X.fbm(x * .2, z * .2, 3) - .5) * .25 * smoothstep(R0 * 1.0, R0 * .5, rr), z); N.push(0, 1, 0); UV.push(x, z); }
      for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const a = o + i * (NA + 1) + j, b = a + NA + 1; I.push(a, a + 1, b, a + 1, b + 1, b); } }   // 正面朝上（原来写反：从上往下看土台被剔掉）
    const g = geo(P, N, UV, I); g.computeVertexNormals();
    const mm = new THREE.Mesh(g, X.mat({ rough: .95, key: 'pdMound', decl: GL, rim: 0,
      color: `float n = fbm(vWP.xz*.35), n2 = vn(vWP.xz*3.); dc = mix(vec3(.05,.10,.03), vec3(.14,.20,.06), n)*(.8 + .4*n2); dc = mix(dc, vec3(.20,.14,.08), smoothstep(.62,.8,fbm(vWP.xz*.08+3.))*.7);
        dc = mix(dc, vec3(.05,.04,.03), 1. - smoothstep(-.05, .15, vWP.y)); dc = mix(dc, vec3(.80,.82,.87), uSnow*smoothstep(.0,.2,vWP.y)*(.7+.3*n2));`,
      late: 'outgoingLight = gbS(outgoingLight, fr, .4);' }));
    mm.receiveShadow = true; mm.frustumCulled = false; sc.add(mm);
    const wall = find('rvWall'), roof = find('rvRoof'), tree = find('rvTree'), hs = [], ts = [];
    for (const [cx, cz, R0] of VILL) { const ang = r() * TAU, n = Math.round(R0 / 5);
      for (let k = 0; k < n; k++) { const a = r() * TAU, d = Math.sqrt(r()) * R0 * .55, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (hs.some(q => Math.hypot(q[0] - x, q[1] - z) < 10)) continue; hs.push([x, z, ang + Math.floor(r() * 4) * Math.PI / 2 + (r() - .5) * .15, .85 + r() * .3, 1 + (r() < .25 ? .4 : 0)]); }
      for (let k = 0; k < R0 / 2.2; k++) { const a = r() * TAU, d = (.45 + .5 * Math.sqrt(r())) * R0 * .85, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; ts.push([x, z]); } }
    const wm = new THREE.InstancedMesh(wall.geometry, wall.material, hs.length), rfm = new THREE.InstancedMesh(roof.geometry, roof.material, hs.length);
    hs.forEach(([x, z, a, s, hy], i) => { O.position.set(x, mound(x, z) - .05, z); O.rotation.set(0, a, 0); O.scale.set(s, s * hy, s); O.updateMatrix(); wm.setMatrixAt(i, O.matrix); rfm.setMatrixAt(i, O.matrix); });
    const tm = new THREE.InstancedMesh(tree.geometry, tree.material, ts.length); ts.forEach(([x, z], i) => { const s = .8 + .7 * r(); O.position.set(x, mound(x, z) - .2, z); O.rotation.set(0, r() * TAU, 0); O.scale.set(s, s * (.8 + .5 * r()), s); O.updateMatrix(); tm.setMatrixAt(i, O.matrix); });
    for (const m of [wm, rfm, tm]) { m.frustumCulled = false; m.castShadow = m.receiveShadow = true; sc.add(m); }
    PD.houses = hs;
    // 秧苗：借河湾堤上草丛的几何，换成秧绿、成行插（她周围 uRiceR 米内是三维的，再远画在水面上）
    const grass = find('rvGrass'), rice = [];
    for (let qz = -48; qz <= 48; qz += .28) for (let qx = -48; qx <= 48; qx += .22) { const jx = qx + (h2(qx * 50 | 0, qz * 50 | 0) - .5) * .11, jz = qz + (h2(qz * 70 | 0, qx * 30 | 0) - .5) * .09;
      const x = jx * PC + jz * PS, z = -jx * PS + jz * PC; if (Math.hypot(x, z) > 41 || PD.plot(x, z).e < .5 || Math.hypot(x, z) < .5) continue; rice.push([x, z]); }
    const ric = PD.rice = new THREE.InstancedMesh(grass.geometry, X.mat({ side: THREE.DoubleSide, rough: .66, key: 'pdRice', u: PD.u, decl: GL, vary: 'varying float vId, vV;', rim: 0,
      vert: `vId = float(gl_InstanceID); vV = uv.y; vec3 ip = instanceMatrix[3].xyz; float dC = length(ip.xz); float k = uRice*(1. - smoothstep(uRiceR - 6., uRiceR, dC))*step(uClr, dC);
        transformed *= k; float h = clamp(position.y, 0., 1.), arch = pow(clamp(position.y/.32, 0., 1.), 1.6); transformed.xz *= 1. + arch*1.45; transformed.y -= arch*.055*k;
        transformed.x += h*h*(.07 + .07*sin(uT*1.8 + ip.x*.45 + ip.z*.35))*uWind; transformed.z += h*h*.045*sin(uT*1.4 + vId)*uWind;`,
      color: `float k = h2(vec2(vId, 4.)); dc = mix(vec3(.07,.21,.04), vec3(.26,.46,.11), clamp(vV*.85 + k*.25, 0., 1.)); dc = mix(dc, vec3(.30,.22,.08), uWither*.6);`,
      late: '{ vec3 Vd = normalize(vWP - cameraPosition); outgoingLight += diffuseColor.rgb*uSunCol*pow(max(dot(Vd, uSunDir), 0.), 4.)*.55; }' }), rice.length);
    rice.forEach(([x, z], i) => { const s = .55 + .25 * h2(i, 9); O.position.set(x, -.04, z); O.rotation.set((h2(i, 3) - .5) * .25, h2(i, 5) * TAU, (h2(i, 4) - .5) * .25); O.scale.set(s * .8, s * (.75 + .3 * h2(i, 6)), s * .8); O.updateMatrix(); ric.setMatrixAt(i, O.matrix); });
    ric.frustumCulled = false; sc.add(ric); }

  // ---------- 莲：叶（莲子破水的尖芽 → 两边卷着的嫩叶 → 舒展成浮叶 / 立叶）和花（花苞 → 开花 → 花心金光 → 枯），实例化，生长全在顶点着色器里按前沿算 ----------
  const sites = [];   // 近处的莲（离原点 uR3 米内）：避开田埂、村子，她脚边留一小块空
  for (let i = 0; sites.length < 26000 && i < 200000; i++) { const a = r() * TAU, rr = Math.sqrt(r()) * 86, x = Math.cos(a) * rr, z = Math.sin(a) * rr;
    if (PD.plot(x, z).e < .55 || mound(x, z) > -.2 || Math.hypot(x, z) < .6) continue; sites.push([x, z]); }
  { const NR = 10, NT = 40, P = [], N = [], UV = [], K = [], I = [];
    P.push(0, 0, 0); N.push(0, 1, 0); UV.push(0, 0); K.push(0);
    for (let i = 1; i <= NR; i++) for (let j = 0; j <= NT; j++) { P.push(0, 0, 0); N.push(0, 1, 0); UV.push(Math.pow(i / NR, .9), j / NT); K.push(0); }
    for (let j = 0; j < NT; j++) I.push(0, 1 + j + 1, 1 + j);
    for (let i = 1; i < NR; i++) for (let j = 0; j < NT; j++) { const a = 1 + (i - 1) * (NT + 1) + j, b = a + NT + 1; I.push(a, a + 1, b, a + 1, b + 1, b); }
    const sb = P.length / 3, SS = 5, SV = 6; for (let i = 0; i <= SV; i++) for (let j = 0; j <= SS; j++) { P.push(0, 0, 0); N.push(0, 1, 0); UV.push(i / SV, j / SS); K.push(1); }
    for (let i = 0; i < SV; i++) for (let j = 0; j < SS; j++) { const a = sb + i * (SS + 1) + j, b = a + SS + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.InstancedBufferGeometry(), base = geo(P, N, UV, I); for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); g.setIndex(base.index); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 1));
    const n = sites.length, aA = new Float32Array(n * 4), aB = new Float32Array(n * 4);
    sites.forEach(([x, z], i) => { const st = h2(i, 21) < .42 ? 1 : 0; aA.set([x, z, (st ? .19 : .12) + (st ? .14 : .11) * Math.pow(h2(i, 22), 1.4), h2(i, 23)], i * 4); aB.set([dj(x, z) + (h2(i, 24) - .5) * 5, st, .25 + .7 * h2(i, 25), (h2(i, 26) - .5) * .7], i * 4); });
    g.setAttribute('aA', new THREE.InstancedBufferAttribute(aA, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(aB, 4)); g.instanceCount = n;
    const lm = X.mat({ side: THREE.DoubleSide, rough: .64, key: 'pdLeaf', u: PD.u, rim: 0, amb: '1.15', decl: GL,
      vdecl: `attribute vec4 aA; attribute vec4 aB; attribute float aK; vec3 gP, gN;
        vec3 leafMap(float rho, float th, float u, float cup, float R, float sd){
          float Rl = R * (1. + .042*sin(th*11. + sd*19.) + .022*sin(th*5. + sd*7.));
          float X = rho*cos(th)*Rl, Z = rho*sin(th)*Rl;
          float wav = (sin(th*7. + sd*21.)*.6 + sin(th*12. + sd*9.)*.4)*.095*Rl*rho*rho*rho*smoothstep(.55, 1., u);
          float Y = cup*Rl*pow(rho, 1.55) + wav;
          float Rr = Rl*(.03 + .9*u*u*u); float ph = min(abs(X)/Rr, 8.);
          vec3 rl = vec3(sign(X)*Rr*sin(ph), Rr*(1. - cos(ph)) + Y*u, Z);
          vec3 p = mix(rl, vec3(X, Y, Z), smoothstep(.72, 1., u));
          p.z += Rl*(1. - u)*.95; float al = (1. - u)*1.5, ca = cos(al), sa = sin(al);
          return vec3(p.x, p.y*ca + p.z*sa, -p.y*sa + p.z*ca); }`,
      vary: 'varying float vK, vS, vSd, vRho, vTh, vWi, vRb;',
      vnorm: `{ vK = aK; vSd = aA.w; float d = aB.x; float s0 = clamp((uLeafF - d)/uLeafS, 0., 1.)*step(d, uExt);
        float rb = smoothstep(0., 36., uRebirth - d); vRb = rb;
        float s = s0*(1. - .72*4.*rb*(1. - rb)*smoothstep(.1, .5, uWither));
        float wi = uWither*(.55 + .45*aA.w)*(1. - rb); vWi = wi; vS = s;
        float e = smoothstep(0., .16, s), u = smoothstep(.2, .78, s); float R = aA.z*mix(.3, 1., smoothstep(.08, .95, s))*(1. - .2*wi);
        float st = aB.y; float top = st > .5 ? mix(-.25, .04, e) + aB.z*smoothstep(.3, 1., s)*(1. - .55*wi) : mix(-.25, .04, e)*(1. - u) + .018*u;
        float cup = st > .5 ? mix(.32, -.45, wi) : mix(.12, -.12, wi); float tilt = st > .5 ? aB.w*.62 + wi*1.2 : (aA.w - .5)*.08; float yaw = aA.w*43.98;
        float cy = cos(yaw), sy = sin(yaw), ct = cos(tilt), stt = sin(tilt);
        if (aK < .5) { float rho = uv.x, th = uv.y*6.2832; vRho = rho; vTh = th;
          vec3 p0 = leafMap(rho, th, u, cup, R, aA.w), p1 = leafMap(rho + .03, th, u, cup, R, aA.w), p2 = leafMap(max(rho, .03), th + .04, u, cup, R, aA.w), p3 = leafMap(max(rho, .03), th, u, cup, R, aA.w);
          vec3 nn = normalize(cross(p2 - p3, p1 - p3)); if (rho < .02) nn = vec3(0., 1., 0.);
          gP = vec3(p0.x, p0.y*ct - p0.z*stt, p0.y*stt + p0.z*ct); gN = vec3(nn.x, nn.y*ct - nn.z*stt, nn.y*stt + nn.z*ct);
          gP = vec3(cy*gP.x + sy*gP.z, gP.y + top, -sy*gP.x + cy*gP.z); gN = vec3(cy*gN.x + sy*gN.z, gN.y, -sy*gN.x + cy*gN.z);
        } else { float v = uv.x, an = uv.y*6.2832, rs = .005 + .012*aA.z; vRho = v; vTh = an;
          vec3 tp = st > .5 ? vec3(0., top, 0.) : vec3(0., min(top, .0), 0.); vec3 c = mix(vec3(-(aA.w - .5)*.25, -.45, .1*(aA.w - .5)), tp, v); c.x += sin(v*3.1416)*.09*(aA.w - .5);
          gP = c + vec3(cos(an)*rs, 0., sin(an)*rs); gN = vec3(cos(an), 0., sin(an)); gP = vec3(cy*gP.x + sy*gP.z, gP.y, -sy*gP.x + cy*gP.z); }
        if (s0 <= 0. || length(aA.xy) < uClr) gP = vec3(0., -5., 0.);
        gP.xz += aA.xy; objectNormal = gN; }`,
      vert: 'transformed = gP;',
      color: `if (vK > .5) { dc = mix(vec3(.07,.16,.05), vec3(.16,.26,.08), vn(vec2(vRho*30., vSd*20.))); dc *= 1. - .45*step(.9, h2(floor(vec2(vRho*260., vTh*5.)))); dc = mix(dc, vec3(.18,.11,.05), vWi); }
        else { float rho = vRho, th = vTh, sd = vSd; if (vWi > .25 && rho > .5 && fbm(vec2(th*5., rho*6.) + sd*31.) < (vWi - .25)*.9*smoothstep(.5, 1., rho) + .1*smoothstep(.85, 1., rho)*vWi) discard;
          float nv = 19.; float va = fract(th/6.2832*nv + .5) - .5; float vein = (1. - smoothstep(0., .03 + .02*rho, abs(va)))*smoothstep(.05, .2, rho)*(1. - smoothstep(.93, 1., rho));
          float va2 = fract(th/6.2832*nv*2. + .5 + .35*sin(rho*9. + sd*20.)) - .5; float vein2 = (1. - smoothstep(0., .025, abs(va2)))*smoothstep(.45, .75, rho)*.55;
          float mott = fbm(vec2(th*3., rho*5.) + sd*17.);
          vec3 tp = mix(vec3(.055,.22,.105), vec3(.10,.34,.16), mott); tp = mix(vec3(.24,.31,.11), tp, smoothstep(.03, .16, rho));
          tp = mix(tp, tp*vec3(1.52,1.38,1.18) + vec3(.022,.028,.014), max(vein, vein2)*.82); tp = mix(tp, vec3(.028,.11,.06), smoothstep(.76, 1., rho)*.18); tp = mix(tp, vec3(.22,.15,.05), smoothstep(.96, .995, rho)*.35);
          vec3 un = mix(vec3(.18,.30,.22), vec3(.28,.38,.28), mott)*(1. + .55*max(vein, vein2));
          dc = gl_FrontFacing ? tp : un;
          float yg = 1. - smoothstep(.5, .95, vS); dc = mix(dc, mix(vec3(.15,.25,.05), vec3(.30,.08,.09), smoothstep(.5, 1., rho)), yg*.85);
          dc = mix(dc, mix(vec3(.28,.17,.05), vec3(.07,.04,.02), smoothstep(.35, .8, fbm(vec2(th*4., rho*5.) + sd*9.))), smoothstep(0., .7, vWi));
          dc = mix(dc, vec3(.82,.87,.94), uSnow*(1. - vRb)*(gl_FrontFacing ? 1. : 0.)*smoothstep(.35, .65, fbm(vec2(th*2., rho*3.) + sd*5.) + .2*rho)); }`,
      late: `{ vec3 Vd = normalize(vWP - cameraPosition); outgoingLight += diffuseColor.rgb*uSunCol*pow(max(dot(Vd, uSunDir), 0.), 3.)*.70*(1. - vK);
        outgoingLight += vec3(.08,.14,.16)*pow(fr, 2.8)*uAmb*.65*(1. - vK); outgoingLight = gbS(outgoingLight, fr, .32); }` });
    const mesh = PD.leaves = new THREE.Mesh(g, lm); mesh.frustumCulled = false; sc.add(mesh); }
  // 花：三层瓣（外 9、中 8、内 6），莲蓬、一圈雄蕊、花梗
  const fsites = PD.fsites = []; for (let i = 0; i < sites.length && fsites.length < 3600; i++) if (h2(i, 31) < .16) { const [x, z] = sites[i]; fsites.push([x + .2 * (h2(i, 32) - .5), z + .2 * (h2(i, 33) - .5), i]); }
  { const P = [], N = [], UV = [], F = [], I = [], add = (u, v, f) => { P.push(0, 0, 0); N.push(0, 1, 0); UV.push(u, v); F.push(...f); };
    const NU = 4, NV = 6, RINGS = [9, 8, 6];
    RINGS.forEach((np, ring) => { for (let p = 0; p < np; p++) { const b = P.length / 3, phi = (p + (ring % 2) * .5) / np * TAU + ring * .3;
      for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) add(-1 + 2 * i / NU, j / NV, [0, ring, phi, p]);
      for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = b + j * (NU + 1) + i; I.push(a, a + 1, a + NU + 2, a, a + NU + 2, a + NU + 1); } } });
    { const b = P.length / 3, prof = [[0, -.012], [.014, -.012], [.026, .012], [.031, .03], [.024, .036], [0, .038]], S = 12;   // 莲蓬：车削
      prof.forEach(([rr, y], j) => { for (let i = 0; i <= S; i++) { add(i / S, j / (prof.length - 1), [1, rr, y, 0]); } });
      for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < S; i++) { const a = b + j * (S + 1) + i; I.push(a, a + S + 1, a + 1, a + 1, a + S + 1, a + S + 2); } }
    for (let k = 0; k < 26; k++) { const b = P.length / 3, an = k / 26 * TAU + .1 * Math.sin(k * 7); for (let j = 0; j <= 2; j++) for (let i = 0; i <= 1; i++) add(i, j / 2, [2, an, 0, k]); I.push(b, b + 1, b + 3, b, b + 3, b + 2, b + 2, b + 3, b + 5, b + 2, b + 5, b + 4); }
    { const b = P.length / 3, SS = 5, SV = 7; for (let i = 0; i <= SV; i++) for (let j = 0; j <= SS; j++) add(i / SV, j / SS, [3, 0, 0, 0]); for (let i = 0; i < SV; i++) for (let j = 0; j < SS; j++) { const a = b + i * (SS + 1) + j, c = a + SS + 1; I.push(a, c, a + 1, a + 1, c, c + 1); } }
    const g = new THREE.InstancedBufferGeometry(), base = geo(P, N, UV, I); for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); g.setIndex(base.index); g.setAttribute('aF', new THREE.Float32BufferAttribute(F, 4));
    const n = fsites.length, aA = new Float32Array(n * 4), aB = new Float32Array(n * 4);
    fsites.forEach(([x, z, i], k) => { aA.set([x, z, 1.25 + .6 * h2(i, 34), h2(i, 35)], k * 4); aB.set([dj(x, z) + (h2(i, 36) - .5) * 4, .55 + .6 * h2(i, 37), h2(i, 38) * TAU, (h2(i, 39) - .5) * .35], k * 4); });
    g.setAttribute('aA', new THREE.InstancedBufferAttribute(aA, 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(aB, 4)); g.instanceCount = n;
    PD.fA = aA; PD.fB = aB;
    const fm = X.mat({ side: THREE.DoubleSide, rough: .55, key: 'pdFlower', u: PD.u, rim: 0, amb: '1.15', decl: GL,
      vdecl: 'attribute vec4 aA; attribute vec4 aB; attribute vec4 aF; vec3 gP, gN;',
      vary: 'varying float vKind, vU, vV, vBl, vGk, vWi, vSd;',
      vnorm: `{ float d = aB.x; float rb = smoothstep(0., 36., uRebirth - d);
        float sb = clamp((uBudF - d)/uFlS, 0., 1.)*step(d, uExt)*(1. - .75*4.*rb*(1. - rb)*smoothstep(.1, .5, uWither));
        float bl = clamp((uBloomF - d - aA.w*5.)/uFlS, 0., 1.)*step(.001, sb)*(1. - .85*(1. - rb)*smoothstep(.2, .6, uWither));
        float wi = uWither*(.5 + .5*aA.w)*(1. - rb); vWi = wi; vBl = bl; vSd = aA.w; vKind = aF.x; vU = uv.x; vV = uv.y; float plf = uPlotWave < 5. ? mix(.04, 1.22, plotLit(aA.xy)) : 1.; vGk = clamp((uGoldF - d)/7., 0., 1.)*uGoldK*bl*plf;
        float S = aA.z*.068*mix(.35, 1., smoothstep(0., .7, sb)); float hS = aB.y*smoothstep(0., .8, sb)*(1. - .45*wi) - .3*(1. - smoothstep(0., .18, sb));
        float yaw = aB.z, tl = aB.w, ct = cos(tl), stl = sin(tl); vec3 Y = vec3(0., 1., 0.);
        gP = vec3(0.); gN = Y;
        if (aF.x < .5) { float ring = aF.y, phi = aF.z + yaw; vec3 Od = vec3(cos(phi), 0., sin(phi)), Sd = vec3(-sin(phi), 0., cos(phi));
          float br = smoothstep(ring*.12, .62 + ring*.12, bl); float L = (ring < .5 ? 1.55 : ring < 1.5 ? 1.35 : 1.05), Wd = (ring < .5 ? .80 : ring < 1.5 ? .74 : .60), r0 = (ring < .5 ? .30 : ring < 1.5 ? .24 : .17);
          float thb = mix(ring < .5 ? .30 : ring < 1.5 ? .20 : .10, ring < .5 ? 1.30 : ring < 1.5 ? .98 : .62, br), tht = mix(-.62, thb - .32, br);
          float fall = smoothstep(.35, .7, wi + h2(vec2(aF.w + ring*13., aA.w*900.))*.3); thb += fall*.9; tht += fall*1.3;
          vec3 B = Od*r0 + Y*(.02 + .03*ring); float v = uv.y, u = uv.x; vec3 Pp = B; float th = thb;
          for (int k = 0; k < 6; k++) { if (float(k) + .5 > v*6.) break; th = mix(thb, tht, (float(k) + .5)/6.); Pp += L/6.*(sin(th)*Od + cos(th)*Y); }
          th = mix(thb, tht, v); vec3 In = -cos(th)*Od + sin(th)*Y; float wv = Wd*pow(max(sin(3.1416*pow(v, .72)), 0.), .6)*(1. - .2*v); float cupK = .5 - .15*br;
          gP = Pp + Sd*u*wv + In*cupK*u*u*wv; gN = normalize(In - 2.*cupK*u*Sd); gP *= 1. - step(.98, fall);
        } else if (aF.x < 1.5) { float an = uv.x*6.2832; gP = vec3(cos(an)*aF.y, aF.z, sin(an)*aF.y)*mix(.75, 1.05, bl); gN = normalize(vec3(cos(an), .6, sin(an)));
          if (uv.y > .7) gN = Y; gP.y += .01;
        } else if (aF.x < 2.5) { float an = aF.y, v = uv.y; vec3 Od = vec3(cos(an), 0., sin(an)); gP = Od*(.026 + .035*v*(.3 + .7*bl)) + Y*(.004 + .03*v*(1. - .3*bl)) + vec3(-Od.z, 0., Od.x)*(uv.x - .5)*.006; gN = Y; gP *= 1. - wi;
        } else { float v = uv.x, an = uv.y*6.2832, rs = .07; vec3 c = vec3(sin(v*3.1416)*.4*(aA.w - .5), mix(-4.5, hS/S - .1, v) , 0.); gP = c + vec3(cos(an)*rs, 0., sin(an)*rs); gN = vec3(cos(an), 0., sin(an)); }
        if (aF.x < 2.5) { gP = vec3(gP.x, gP.y*ct - gP.z*stl, gP.y*stl + gP.z*ct); gP.y += hS/S; }
        gP *= S; if (sb <= 0. || length(aA.xy) < uClr) gP = vec3(0., -5., 0.);
        gP.xz += aA.xy; objectNormal = gN; }`,
      vert: 'transformed = gP;',
      color: `if (vKind < .5) { float v = vV, u = abs(vU);
          vec3 c = mix(vec3(.86,.80,.68), vec3(.82,.40,.48), smoothstep(.12, .62, v)); c = mix(c, vec3(.60,.07,.19), smoothstep(.62, 1., v)*(.65 + .35*(1. - u)));
          c *= 1. - .12*(1. - smoothstep(.0, .12, abs(fract(vU*4.5 + v*.6) - .5)))*smoothstep(.15, .5, v);
          c = mix(c, vec3(.80,.56,.18), smoothstep(.88, .97, u)*smoothstep(.1, .3, v)); if (!gl_FrontFacing) c *= vec3(1.02,.96,.97);
          dc = mix(mix(vec3(.18,.10,.05), c, .25)*.9, c, smoothstep(.15, .6, vBl + .35)); dc = mix(dc, vec3(.25,.15,.07), smoothstep(.2, .7, vWi)); }
        else if (vKind < 1.5) { dc = mix(vec3(.30,.36,.08), vec3(.50,.52,.14), vV); float hole = step(.7, vV)*(1. - smoothstep(.15, .3, length(fract(vec2(vU*7., vV*6.)) - .5))); dc = mix(dc, vec3(.08,.12,.03), hole*.7); dc = mix(dc, vec3(.18,.12,.06), vWi); }
        else if (vKind < 2.5) { dc = mix(vec3(.85,.62,.14), vec3(.95,.86,.40), vV); }
        else { dc = mix(vec3(.07,.15,.05), vec3(.15,.25,.08), vn(vec2(vU*20., vSd*9.))); dc = mix(dc, vec3(.16,.10,.05), vWi); }`,
      emis: `if (vKind > .5 && vKind < 2.5) em = vec3(3.4,2.1,.7)*vGk*1.2; else if (vKind < .5) em = vec3(2.6,1.5,.6)*vGk*smoothstep(.55, .0, vV)*.9 + vec3(1.,.5,.6)*vGk*.08;`,
      late: `{ vec3 Vd = normalize(vWP - cameraPosition); float bk = pow(max(dot(Vd, uSunDir), 0.), 3.); outgoingLight += diffuseColor.rgb*uSunCol*bk*(vKind < .5 ? .9 : .2); outgoingLight = gbS(outgoingLight, fr, .35); }` });
    const mesh = PD.flowers = new THREE.Mesh(g, fm); mesh.frustumCulled = false; sc.add(mesh); }
  // 第 k 朵近处的花此刻的花心位置（灯从这里升起）：和着色器同一公式（不算歪）
  PD.flowerTop = (k) => { const A = PD.fA, B = PD.fB; return [A[k * 4], B[k * 4 + 1] + .05, A[k * 4 + 1]]; };

  // ---------- 小船：一条木舢板（船身放样、船舷、两道横梁、船底板）----------
  { const P = [], N = [], UV = [], I = [], NL = 28, NA = 14, Lh = 1.7;
    for (let i = 0; i <= NL; i++) { const x = -Lh + 2 * Lh * i / NL, e = Math.abs(x) / Lh, wd = .48 * Math.pow(Math.max(0, 1 - Math.pow(e, 2.3)), .55) + .02, sh = .26 + .20 * Math.pow(e, 3), dp = .36 * (1 - .55 * Math.pow(e, 4));
      for (let j = 0; j <= NA; j++) { const a = (j / NA - .5) * Math.PI; P.push(x, sh - dp * Math.pow(Math.cos(a), .7), wd * Math.sin(a)); N.push(0, -Math.cos(a), Math.sin(a)); UV.push(x, j / NA); } }
    for (let i = 0; i < NL; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    const hull = geo(P, N, UV, I); hull.computeVertexNormals();
    const wood = X.mat({ side: THREE.DoubleSide, rough: .8, key: 'pdWood', rim: 0, color: `vec2 q = vUvX; float pl = abs(fract(q.y*7.) - .5); float gr = fbm(vec2(q.x*3., q.y*60.)); dc = mix(vec3(.16,.09,.045), vec3(.30,.18,.09), gr)*(1. - .45*(1. - smoothstep(.0, .06, pl))); dc *= .8 + .3*vn(q*vec2(1.,40.));`, late: 'outgoingLight = gbS(outgoingLight, fr, .5);', decl: GL });
    const bt = PD.boat = new THREE.Group(); const hm = new THREE.Mesh(hull, wood); bt.add(hm);
    const fl = new THREE.Mesh(new THREE.BoxGeometry(2.3, .03, .62), wood); fl.position.set(0, .04, 0); bt.add(fl);
    for (const x of [-.95, .85]) { const th = new THREE.Mesh(new THREE.BoxGeometry(.16, .04, .86), wood); th.position.set(x, .2, 0); bt.add(th); }
    for (const sd of [-1, 1]) { const c = []; for (let i = 0; i <= 20; i++) { const x = -Lh + 2 * Lh * i / 20, e = Math.abs(x) / Lh; c.push(new THREE.Vector3(x, .27 + .2 * Math.pow(e, 3), sd * (.48 * Math.pow(Math.max(0, 1 - Math.pow(e, 2.3)), .55) + .02))); }
      bt.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c), 40, .025, 6), wood)); }
    bt.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); bt.visible = false; sc.add(bt); PD.floorY = .055; }

  // ---------- 灯：她的、他的（山寺升起的那盏）、近处的灯群（网格），远处的灯群 → 星河（点）----------
  PD.hero = MZ.lantern.make(sc, 1, { lod: 'hero' }); PD.his = MZ.lantern.make(sc, 1, { lod: 'hero' });
  PD.crowdIdx = fsites.map((f, k) => [Math.hypot(f[0], f[1]), k]).sort((a, b) => a[0] - b[0]).slice(0, 1200).map(q => q[1]);
  PD.crowd = MZ.lantern.make(sc, PD.crowdIdx.length, { lod: 'crowd' });
  for (const L of [PD.hero, PD.his, PD.crowd]) L.mesh.visible = false;
  // 星河：圈在 E1、E2 张成的平面上、圆心 uBC、半径 uRb；E3 是法线
  const BAND = PD.BAND = { E1: V3(1, 0, .18).normalize(), E2: null, E3: null };
  BAND.E2 = V3(.12, 1, -.6).normalize(); BAND.E2.sub(BAND.E1.clone().multiplyScalar(BAND.E2.dot(BAND.E1))).normalize(); BAND.E3 = BAND.E1.clone().cross(BAND.E2).normalize();
  const SKYU = { uTt: U(0), uL0: U(1e4), uLv: U(60), uAlt: U(0), uRf: U(520), uSt: U(-1), uLit: U(0), uStarB: U(1), uBC: U(V3(0, 700, 0)), uE1: U(BAND.E1), uE2: U(BAND.E2), uE3: U(BAND.E3), uRb: U(1300), uSig: U(150), uCol: U(0), uFlow: U(0), uBeat: U(0), uWave: U(0) };
  const BANDGL = /* glsl */`uniform float uTt, uL0, uLv, uAlt, uRf, uSt, uLit, uStarB, uRb, uSig, uCol, uFlow, uBeat, uWave; uniform vec3 uBC, uE1, uE2, uE3;
    vec3 bandAt(float ph, float gA, float gB){ vec3 rd = cos(ph)*uE1 + sin(ph)*uE2; return uBC + rd*(uRb + gA*uSig) + uE3*gB*uSig*.45; }
    float waveAt(float ph){ float dp = atan(sin(ph - uWave), cos(ph - uWave)); return exp(-dp*dp*2.2)*uBeat; }`;
  PD.sky = X.pts(26000, { u: SKYU, decl: BANDGL + ' varying vec3 vC; varying float vB;', vs: `
      float rr = 24. + sqrt(aS.x)*(uRf - 24.); float th0 = aS.y*6.2832; vec3 base = vec3(rr*cos(th0), 1.1, rr*sin(th0));
      float tl = uL0 + rr/uLv + aS.z*.9; float age = max(0., uTt - tl); float on = smoothstep(0., .35, uTt - tl);
      float y = base.y + age*1.3 + uAlt*(.30 + .95*aS.w)*smoothstep(0., 2.5, age);
      vec2 xz = base.xz + vec2(sin(age*.31 + aS.w*30.), cos(age*.27 + aS.z*20.))*.7*min(age, 3.); xz *= 1. - .5*smoothstep(0., 600., uAlt)*smoothstep(0., 4., age);
      // 远灯受上升气流卷成六条流线，留出暗水，靠近星河后自然解开。
      float lift = smoothstep(8.,125.,uAlt)*smoothstep(0.,1.45,age);
      float drift = .76*lift*sin(6.*th0 - rr*.043 - y*.006 + .48*sin(th0*3.));
      float rot = drift/6. + lift*(.002*y + .14*age);
      xz = mat2(cos(rot),sin(rot),-sin(rot),cos(rot))*xz;
      vec3 lp = vec3(xz.x, y, xz.y);
      float u1 = fract(aS.x*17.31 + aS.w*3.7), u2 = fract(aS.z*11.17 + aS.y*5.3), u3 = fract(aS.w*7.77 + aS.x*2.9), u4 = fract(u1*9.13 + u3*2.1);
      float ph = (aS.y - .5)*6.2832 + uFlow*(.6 + .8*u3); vec3 sp = bandAt(ph, (u1 + u2 - 1.)*1.85, (u3 + u4 - 1.)*1.75);
      float k = clamp((uSt - aS.z*.7)/2.4, 0., 1.); k = 1. - pow(1. - k, 3.);
      vec3 mid = mix(lp, sp, .5) + uE2*length(sp - lp)*.18; p = mix(mix(lp, mid, k), mix(mid, sp, k), k);
      float wv = waveAt(ph);
      sz = mix(1.7, (4. + 9.*u1*u1)*(1. + .20*wv)*clamp(length(p - cameraPosition)/450., .06, 1.), k);
      vC = mix(vec3(1., .52, .17), mix(vec3(1., .80, .46), mix(vec3(1., .96, .88), mix(vec3(.55, .82, 1.), vec3(1., .72, .82), step(.92, u4)), step(.78, u2)), step(.48, u4)), k);
      vC = mix(vC, vec3(1., .84, .44), (uCol*.6 + wv*.65)*k);
      float glint = .25 + .75*smoothstep(.44,.98,u3);
      vA = mix(glint,1.,k)*on*uLit*step(.5, step(0., uTt - tl) + step(.0001, uSt)); vB = mix(1., uStarB*(.65 + .35*sin(uTt*(.6 + u3*1.8) + u1*40.))*(1. + .9*wv), k);`,
    fs: 'c = vC*vB*(exp(-r*r*78.)*1.4 + exp(-r*r*12.)*.20); a = smoothstep(.5, .0, r);' });
  PD.dust = X.pts(60000, { u: SKYU, decl: BANDGL + ' varying vec3 vC;', vs: `
      float u1 = fract(aS.x*13.1 + aS.w*5.3), u2 = fract(aS.z*7.7 + aS.y*3.1); float ph = (aS.y - .5)*6.2832 + uFlow*(.5 + .9*aS.w);
      float gA = (aS.x + u1 - 1.)*2.15, gB = (aS.z + u2 - 1.)*1.95; gA *= .4 + .6*vn(vec2(ph*14., 3.)); p = bandAt(ph, gA, gB);
      float wv = waveAt(ph), gap = .18 + .82*smoothstep(.12, .50, length(vec2(gA, gB)));
      sz = (1.5 + 3.4*aS.w*aS.w)*(1. + .16*wv)*clamp(length(p - cameraPosition)/450., .06, 1.);
      vC = mix(mix(vec3(1., .86, .58), mix(vec3(.55, .82, 1.), vec3(1., .68, .80), smoothstep(.60, 1., abs(gB))), smoothstep(.24, 1., abs(gA))), vec3(1., .90, .54), wv*.48);
      vA = gap*smoothstep(aS.z*.9, aS.z*.9 + 1.4, uSt)*uStarB*(.55 + .4*sin(uTt*(.5 + u2) + u1*50.))*(1. + .55*wv);`,
    fs: 'c = vC*(exp(-r*r*60.)*.48 + exp(-r*r*11.)*.06); a = smoothstep(.5, .0, r);' });
  // 星河意象流带：四股交织锦缎星丝 + 两侧十朵双层立体星莲星座，顺节拍流动泛金
  PD.ribbonPts = X.pts(38000, { u: SKYU, decl: BANDGL + ' varying vec3 vC; varying float vB;', vs: `
      float ph, gA, gB;
      if (aS.w < .52) {
        float rib = floor(aS.w / .13);
        ph = (aS.y - .5)*6.2832 + uFlow*(.62 + .09*rib);
        float phase = ph*2. + rib*1.5708;
        gA = (.82 + .18*sin(rib*2.3))*sin(phase) + (aS.x - .5)*.16 + .04*cos(ph*6. + uTt*.8);
        gB = (.74 + .15*cos(rib*1.9))*cos(phase + .4) + (aS.z - .5)*.14 + .04*sin(ph*5. - uTt*.7);
        vec3 r0 = mix(vec3(1., .84, .42), vec3(1., .96, .78), aS.x);
        vec3 r1 = mix(vec3(.45, .82, 1.), vec3(1., .90, .62), aS.z);
        vec3 r2 = mix(vec3(1., .68, .78), vec3(1., .88, .58), aS.x);
        vec3 r3 = mix(vec3(.42, .92, .80), vec3(.92, .96, 1.), aS.z);
        vC = rib < .5 ? r0 : rib < 1.5 ? r1 : rib < 2.5 ? r2 : r3;
        vB = .78 + .28*sin(ph*6. + uTt*1.5 + rib*1.7);
      } else {
        float idx = floor(fract(aS.w*23.17)*10.);
        float ph0 = .68 + idx*.105 + uFlow*.22;
        float sgnS = mod(idx, 2.) < .5 ? -1. : 1.;
        float tier = fract(aS.z*7.9) < .42 ? 1. : 0.;
        float nP = tier < .5 ? 10. : 8.;
        float np = floor(fract(aS.x*19.7)*nP);
        float th = np/nP*6.2832 + tier*.314 + idx*.45, v = aS.y;
        float breath = .85 + .15*sin(uTt*1.2 + idx*1.3);
        float rad = sin(v*3.1416)*breath*(tier < .5 ? 1.08 : .64);
        float cupH = (tier < .5 ? .34 : .68)*(1. - cos(v*2.2));
        float edge = (aS.z < .5 ? -1. : 1.)*pow(abs(aS.z*2. - 1.), .35), ang = th + edge*.22*(1. - v*.35);
        ph = ph0 + cos(ang)*rad*.032;
        gA = sgnS*(.48 + .15*fract(idx*.618)) + sin(ang)*rad*.28;
        gB = .15*cos(idx*2.1) + cupH + sin(th*2.)*.06;
        vec3 tipC = sgnS < 0. ? vec3(1., .62, .78) : vec3(.44, .90, .86);
        vC = mix(vec3(1., .86, .44), mix(vec3(1., .95, .84), tipC, v), .65 + .35*tier);
        vB = (.60 + .60*smoothstep(.55, 1., abs(aS.z*2. - 1.)))*(.90 + .25*sin(uTt*1.6 + idx));
      }
      p = bandAt(ph, gA, gB); float wv = waveAt(ph);
      sz = (2.5 + 3.8*aS.x)*(1. + .22*wv)*clamp(length(p - cameraPosition)/450., .08, 1.);
      vC = mix(vC, vec3(1., .92, .56), wv*.6); vB *= 1. + .75*wv;
      vA = smoothstep(0., 1.1, uSt)*(.55 + .45*uStarB);`,
    fs: 'c = vC*vB*(exp(-r*r*68.)*.62 + exp(-r*r*15.)*.08); a = smoothstep(.5, .0, r);' });
  // 星光莲花：四层曲面花瓣光纱（含经脉/琉璃棱线）+ 4.8 万点细星丝描金、花蕊、莲蓬；0、1 号为双星（金、青月白）
  PD.lotusU = { uLC: U(V3(0, 900, -900)), uLS: U(140), uAsm: U(0), uLB: U(0), uTw: U(0), uTwB: U(0), uTt2: U(0), uTwinA: U(V3()), uTwinB: U(V3()), uBloom: U(1), uSway: U(0) };
  // 盛开后花瓣的摆动（光纱面和描金星点共用，才不会脱开）：整朵缓缓开合（2.4 秒 = 一小节）+ 微风绕着花逐瓣起伏 + 瓣尖侧摆；瓣根（v = 0）不动
  const SWAY = `uniform float uSway;
    vec3 petalSway(vec3 q, float v, float tier, float tt){
      // 花瓣与星点同一条扭转曲线，沿外层瓣尖形成琉璃反翘。
      float r = length(q.xz); if(r < 1e-4) return q;
      float open = smoothstep(.1,.95,uBloom);
      float twist = open*v*v*(.235-.33*tier);
      q.y += open*pow(v,4.)*(.17+.08*cos(atan(q.z,q.x)*5.))*(1.-tier);
      float a = atan(q.z, q.x)+twist;
      float b = uSway*v*(.05*sin(tt*2.618 - tier*1.1) + .045*sin(a*2. + tt*1.9 + tier*2.1) + .02*sin(a*3. - tt*3.1 + tier*4.));
      a += uSway*v*v*.035*sin(a*2. - tt*2.3 + tier*1.3);
      vec2 m = vec2(r - .18, q.y - .04); m = vec2(m.x*cos(b) + m.y*sin(b), m.y*cos(b) - m.x*sin(b));
      r = max(m.x + .18, 0.); return vec3(cos(a)*r, m.y + .04, sin(a)*r); }`;
  PD.lotusMesh = (() => {
    const P = [], N = [], UV = [], T_ = [], I = [];
    const tiers = [[10, 1.72, .50, 1.24, .70, .20, .02, 0.], [10, 1.48, .44, .90, .34, .18, .06, .33], [8, 1.20, .37, .58, .10, .15, .10, .66], [6, .88, .28, .32, -.08, .12, .14, 1.]];
    const NV = 48, NU = 24, V3 = THREE.Vector3, Y = new V3(0, 1, 0);
    for (let tr = 0; tr < tiers.length; tr++) {
      const [np, L, Wd, thb, tht, r0, y0, tv] = tiers[tr];
      for (let pi = 0; pi < np; pi++) {
        const phi = (pi + (tr % 2) * .5) / np * Math.PI * 2 + tr * .31, Od = new V3(Math.cos(phi), 0, Math.sin(phi)), Sd = new V3(-Math.sin(phi), 0, Math.cos(phi));
        const spine = [Od.clone().multiplyScalar(r0).addScaledVector(Y, y0)], ins = [Od.clone().multiplyScalar(-Math.cos(thb)).addScaledVector(Y, Math.sin(thb))];
        for (let k = 1; k <= NV; k++) { const vm = (k - .5) / NV, th = thb + (tht - thb) * vm + .12 * Math.sin(vm * Math.PI);
          spine.push(spine[k - 1].clone().addScaledVector(Od, L / NV * Math.sin(th)).addScaledVector(Y, L / NV * Math.cos(th)));
          const v = k / NV, th2 = thb + (tht - thb) * v + .12 * Math.sin(v * Math.PI);
          ins.push(Od.clone().multiplyScalar(-Math.cos(th2)).addScaledVector(Y, Math.sin(th2))); }
        const base = P.length / 3;
        for (let j = 0; j <= NV; j++) { const v = j / NV, wv = Wd * Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(v, .68))), .72) * (1 - .15 * v * v * v);
          for (let i = 0; i <= NU; i++) { const u = i / NU * 2 - 1, q = spine[j].clone().addScaledVector(Sd, u * wv).addScaledVector(ins[j], .34 * u * u * wv);
            P.push(q.x, q.y, q.z); N.push(ins[j].x, ins[j].y, ins[j].z); UV.push(u, v); T_.push(tv); } }
        for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = base + j * (NU + 1) + i; I.push(a, a + NU + 1, a + 1, a + 1, a + NU + 1, a + NU + 2); }
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setAttribute('aTier', new THREE.Float32BufferAttribute(T_, 1)); g.setIndex(I); g.computeVertexNormals();
    const m = X.smat({ add: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, u: PD.lotusU,
      vs: `attribute float aTier; varying vec2 vUv; varying vec3 vWP, vN; varying float vTier; uniform float uBloom, uTt2; ${SWAY}
        void main(){ vUv=uv; vTier=aTier; vec3 p=position;
          if(aTier>=0.){
            float tb = smoothstep(aTier*.18, .72 + aTier*.18, uBloom);
            float v = clamp(uv.y, 0., 1.); float pr = length(p.xz); vec2 rd = pr > 1e-4 ? p.xz/pr : vec2(1., 0.);
            float budR = (.16 + .48*pow(max(sin(v*2.75), 0.), .85)*(1. - .22*aTier))*(1. - .72*smoothstep(.52, 1., v)) + .008*(1. - aTier);
            budR *= 1. + .06*(1. - uv.x*uv.x)*sin(v*3.1416);
            float budY = .10 + v*(1.38 - .16*aTier) + .08*sin(v*3.1416);
            p = petalSway(mix(vec3(rd.x*budR, budY, rd.y*budR), p, tb), v, aTier, uTt2);
          }
          vec4 w=modelMatrix*vec4(p,1.); vWP=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }`,
      fs: `varying vec2 vUv; varying vec3 vWP, vN; varying float vTier; uniform float uAsm, uLB, uTt2, uBloom;
        void main(){ float vis = smoothstep(.18, .92, uAsm)*uLB; if(vis < .005) discard;
          float v = vUv.y, u = vUv.x;
          // 靛蓝阴面、青白棱线和紫色瓣尖。用实际变形后的曲面求法线。
          vec3 normal = normalize(cross(dFdx(vWP),dFdy(vWP)));
          float grazing = pow(1.-min(1.,abs(dot(normal,normalize(cameraPosition-vWP)))),2.);
          float x = abs(u);
          float edge = smoothstep(.86,.998,x);
          float keel = exp(-x*x*170.);
          float arc = v-.21*x*x;
          float wave = pow(.5+.5*cos(6.28318*(arc-uTt2*.26+.18*vTier)),8.);
          float fil = 5.*x + .33*sin(arc*4.+x*2.);
          float veins = pow(.5+.5*cos(6.28318*fil),12.)*(1.-smoothstep(.1,.42,fwidth(fil)));
          float facets = abs(fract(3.*x+.46*arc)-.5);
          vec3 base = mix(vec3(.026,.064,.46),vec3(.48,.06,.74),smoothstep(.44,1.,v));
          vec3 rim = mix(vec3(.09,.78,1.),vec3(1.,.45,.94),smoothstep(.57,1.,v));
          vec3 col = base*(.28+.53*facets+.35*grazing+.36*wave);
          col += rim*(.56*edge+.14*keel+.095*veins+.18*wave*veins+.23*grazing);
          col += vec3(.72,.94,1.)*(.32*edge*wave+.58*smoothstep(.94,1.,v));
          float veil = smoothstep(.03,.54,v)*mix(.36,1.,smoothstep(0.,.72,uBloom));
          gl_FragColor = vec4(col*vis*veil*.56,1.); }` });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return mesh;
  })();
  PD.lotusPts = X.pts(48000, { u: { ...PD.lotusU, uRb: SKYU.uRb, uBC: SKYU.uBC, uE1: SKYU.uE1, uE2: SKYU.uE2, uE3: SKYU.uE3, uSig: SKYU.uSig }, decl: `uniform vec3 uLC, uTwinA, uTwinB, uBC, uE1, uE2, uE3; uniform float uLS, uAsm, uLB, uTw, uTwB, uTt2, uBloom, uRb, uSig; varying vec3 vC; varying float vB; ${SWAY}`, vs: `
      float id = float(gl_VertexID); vec3 Y = vec3(0., 1., 0.); vec3 q = vec3(0.);
      if (id < 1.5) { q = vec3((id < .5 ? -1. : 1.)*((1. - uTw)*.14 + .045), .72, 0.); sz = 6.5; vC = id < .5 ? vec3(1., .86, .48) : vec3(.68, .92, 1.); vB = 1.;
      } else { float pr = aS.x;
        if (pr < .74) {
          float ring = pr < .22 ? 0. : pr < .44 ? 1. : pr < .61 ? 2. : 3.;
          float np = ring < .5 ? 10. : ring < 1.5 ? 10. : ring < 2.5 ? 8. : 6.;
          float pi = floor(fract(pr*53.)*np);
          float phi = (pi + mod(ring, 2.)*.5)/np*6.2832 + ring*.31; vec3 Od = vec3(cos(phi), 0., sin(phi)), Sd = vec3(-sin(phi), 0., cos(phi));
          float L = ring < .5 ? 1.72 : ring < 1.5 ? 1.48 : ring < 2.5 ? 1.20 : .88;
          float Wd = ring < .5 ? .50 : ring < 1.5 ? .44 : ring < 2.5 ? .37 : .28;
          float thb = ring < .5 ? 1.24 : ring < 1.5 ? .90 : ring < 2.5 ? .58 : .32;
          float tht = ring < .5 ? .70 : ring < 1.5 ? .34 : ring < 2.5 ? .10 : -.08;
          float role = aS.w; float v = aS.y, u = 0.;
          if (role < .42) { u = aS.z < .5 ? -1. : 1.; }
          else if (role < .74) { float vk = floor(aS.z*5.) - 2.; u = vk/2.4; }
          else { v = pow(aS.y, .85); u = (aS.z*2. - 1.)*.92; }
          vec3 P = Od*(.20 - .026*ring) + Y*(.02 + .04*ring);
          for (int k = 0; k < 10; k++) { float sk = clamp(v*10. - float(k), 0., 1.); if (sk <= 0.) break; float vm = (float(k) + .5)/10.; float th = mix(thb, tht, vm) + .12*sin(vm*3.1416); P += L/10.*sk*(sin(th)*Od + cos(th)*Y); }
          float th = mix(thb, tht, v) + .12*sin(v*3.1416); vec3 In = -cos(th)*Od + sin(th)*Y;
          float wv = Wd*pow(max(sin(3.1416*pow(v, .68)), 0.), .72)*(1. - .15*v*v*v);
          q = P + Sd*u*wv + In*.34*u*u*wv;
          { float aTier = ring / 3.; float tb = smoothstep(aTier*.18, .72 + aTier*.18, uBloom);
            float pr2 = length(q.xz); vec2 rd = pr2 > 1e-4 ? q.xz/pr2 : vec2(1., 0.);
            float budR = (.16 + .48*pow(max(sin(v*2.75), 0.), .85)*(1. - .22*aTier))*(1. - .72*smoothstep(.52, 1., v)) + .008*(1. - aTier);
            budR *= 1. + .06*(1. - u*u)*sin(v*3.1416);
            float budY = .10 + v*(1.38 - .16*aTier) + .08*sin(v*3.1416);
            q = petalSway(mix(vec3(rd.x*budR, budY, rd.y*budR), q, tb), v, aTier, uTt2); }
          float pDim = mix(.55, 1., smoothstep(0., .55, uBloom));
          if (role < .42) { sz = 1.4 + 1.5*v; vC = mix(vec3(.07,.53,1.), vec3(.87,.96,1.), v); vB = 1.15*mix(.72, 1., smoothstep(0., .55, uBloom)); }
          else if (role < .74) { sz = 1.1 + 1.1*v; vC = mix(vec3(.32,.13,1.), vec3(.63,.85,1.), v); vB = .82*pDim; }
          else { sz = 1.0 + 1.2*aS.z; vC = mix(vec3(.12,.35,1.), vec3(.92,.31,1.), smoothstep(.35, .95, v)); vB = .40*pDim; }
        } else if (pr < .88) {
          float si = floor(fract(pr*71.)*42.), sa = si/42.*6.2832 + .1*sin(si), sr0 = .21 + .07*mod(si, 2.), sv = aS.y;
          float rr = sr0 + .16*sv, yy = .23 + .32*sin(sv*1.35);
          float stK = mix(.42, 1., smoothstep(.1, .75, uBloom));
          q = vec3(cos(sa)*rr*stK, yy*mix(.85, 1., uBloom), sin(sa)*rr*stK);
          float tip = step(.84, sv); sz = tip > .5 ? 2.1 : 1.0; vC = tip > .5 ? vec3(.96,.83,1.) : vec3(.51,.74,1.); vB = tip > .5 ? 1.35 : .68;
        } else if (pr < .95) {
          float a = aS.y*6.2832, rr = .31*sqrt(aS.z)*sin(aS.w*3.14159);
          q = vec3(cos(a)*rr, .07 + .49*aS.w, sin(a)*rr);
          sz = .95 + .72*aS.w; vC = vec3(.23, .78, 1.); vB = .64;
        } else {
          float a = aS.y*6.2832 + uTt2*.08, rr = (1.55 + .85*aS.z)*mix(.52, 1.15, clamp(uBloom, 0., 1.));
          q = vec3(cos(a)*rr, -.1 + 1.1*aS.w, sin(a)*rr);
          sz = 1.1 + .7*aS.z; vC = mix(vec3(1., .88, .62), vec3(.78, .90, 1.), aS.w); vB = .42;
        } }
      vec3 lp = uLC + q*uLS;
      float which = step(.5, aS.w);
      float a0 = aS.y*6.2832 + uTt2*(which < .5 ? .9 : -.9), r0 = 8. + 24.*aS.y;
      vec3 src = mix(uTwinA, uTwinB, which) + vec3(cos(a0)*r0, (aS.z - .5)*r0*.7, sin(a0)*r0);
      float k = clamp((uAsm - aS.z*.28)/.72, 0., 1.); k = k*k*(3. - 2.*k);
      vec3 toC = lp - uLC; float sw = 1.6*sin(3.1416*k)*(which < .5 ? 1. : -1.);
      vec3 swirl = vec3(toC.x*cos(sw) - toC.z*sin(sw), toC.y + 38.*sin(3.1416*k), toC.x*sin(sw) + toC.z*cos(sw));
      vec3 morphed = mix(src, mix(lp, uLC + swirl, .45*sin(3.1416*k)), k);
      vec3 starP = mix(id < .5 ? uTwinA : uTwinB, lp, smoothstep(.22, .95, uAsm));
      p = id < 1.5 ? starP : morphed;
      vC = id < 1.5 ? vC : mix(which < .5 ? vec3(1., .86, .48) : vec3(.66, .92, 1.), vC, smoothstep(.05, .45, k));
      vA = (id < 1.5 ? 1. : .50*uLB*(.78 + .22*sin(uTt2*(.7 + aS.x*1.3) + aS.w*60.)));
      if (id < 1.5) { vB = .45 + uTwB*1.2; sz *= 1. + uTwB*.75; }`,
    fs: 'c = vC*vB*(exp(-r*r*115.)*1.85 + exp(-r*r*14.)*.16); a = smoothstep(.5, .0, r);' });
  // 护蕾萤火茧：2400 只萤火虫随星莲合成并在「求」前密密缠绕包住待放花苞，「求」字一响伴花瓣盛放向四周螺旋炸开
  PD.budFFU = { uLC: PD.lotusU.uLC, uLS: PD.lotusU.uLS, uCocoon: U(0), uBurst: U(0), uVis: U(0), uTt2: PD.lotusU.uTt2 };
  PD.budFF = X.pts(2400, { u: PD.budFFU, decl: 'uniform vec3 uLC; uniform float uLS, uCocoon, uBurst, uVis, uTt2; varying vec3 vC; varying float vB;', vs: `
      float id = float(gl_VertexID); float sgn = mod(id, 2.) < .5 ? 1. : -1.;
      float h = fract(aS.y*1.13 + aS.z*.27); float vsh = clamp(.08 + .86*h, 0., 1.);
      float budR = (.20 + .56*pow(max(sin(vsh*2.85), 0.), .82))*(1. - .68*smoothstep(.52, 1., vsh));
      float rShell = budR*mix(1.55, 1.04 + .28*aS.z, uCocoon) + .05*sin(uTt2*2.1 + aS.w*30.);
      float yBud = .08 + vsh*1.44 + .06*cos(uTt2*1.8 + aS.x*24.);
      float ang = aS.x*6.2832 + uTt2*(.65 + .95*aS.w)*sgn + h*2.6;
      float expK = 1. - exp(-uBurst*(1.85 + 1.45*aS.w)); float uB = clamp(uBurst, 0., 10.);
      float rNow = rShell + expK*(2.6 + 4.8*aS.z) + uB*.32*(.5 + aS.z);
      float angNow = ang + expK*1.25*sgn;
      float yNow = yBud + (h - .36)*expK*(2.4 + 2.6*aS.w) + sin(uTt2*2.5 + aS.x*40.)*.22*expK;
      p = uLC + vec3(cos(angNow)*rNow, yNow, sin(angNow)*rNow)*uLS;
      float blink = .48 + .52*sin(uTt2*(3.2 + 2.8*aS.w) + aS.z*70.);
      float flash = 1. + .66*exp(-uB*1.35)*smoothstep(0.,.14,uBurst);
      sz = (3.4 + 5.2*aS.w)*flash*(.75 + .35*blink)*clamp(length(p - cameraPosition)/620., .12, 1.35);
      vC = mix(vec3(.19,.72,1.), vec3(.92,.39,1.), aS.x);
      vC = mix(vC, vec3(1., .96, .72), .35*exp(-uB*1.2)*step(.001, uBurst));
      vB = (.85 + .95*blink)*flash*(1. - .38*smoothstep(2.5, 6.0, uB)); vA = uVis;`,
    fs: 'c = vC*vB*(exp(-r*r*78.)*1.75 + exp(-r*r*9.)*.34); a = smoothstep(.5, .0, r);' });
  // 双灯留下的两道星轨，一条掠过莲座，一条从背后穿过。轨迹在三维空间倾斜，随开瓣扩张。
  PD.orbits = X.pts(24000,{ u: PD.budFFU,
    decl: 'uniform vec3 uLC; uniform float uLS,uBurst,uTt2; varying vec3 vC;', vs: `
      float side = aS.x<.5?-1.:1.;
      float spread = 1.-exp(-max(0.,uBurst)*2.2);
      float th = aS.y*6.283185+uTt2*.19*side;
      float width = (.007+.066*pow(aS.z,5.))*(aS.w-.5);
      float radius = (.25+spread*(1.57+.21*side))*(1.+width);
      float y = .14 + .19*side*cos(th)+.10*sin(th*2.+uTt2*.5)+width;
      p = uLC + uLS*vec3(radius*cos(th),y,radius*sin(th));
      float spark = pow(.5+.5*cos(3.*th-uTt2*1.72*side),10.);
      sz = .95+1.33*aS.z+1.1*spark;
      vC = mix(vec3(.15,.78,1.),vec3(.89,.32,1.),.5+.5*side);
      vA = smoothstep(.03,.58,uBurst)*(.34+.95*spark)*(.32+.68*aS.w);`,
    fs: 'c=vC*(exp(-r*r*60.)+exp(-r*r*12.)*.18);' });
  PD.lotusPts.add(PD.orbits);
  // 星河的光雾（天穹上一条带，去 atan 切口，保持全向 C∞ 平滑）
  PD.haze = new THREE.Mesh(new THREE.SphereGeometry(9000, 64, 32), X.smat({ side: THREE.BackSide, add: true, transparent: true, depthWrite: false, u: { uHz: U(0), uE3: SKYU.uE3, uE1: SKYU.uE1, uGoldK: U(0), uFl: SKYU.uFlow },
    vs: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*mat4(mat3(viewMatrix))*vec4(position, 1.); gl_Position = p.xyww; }',
    fs: `varying vec3 vD; uniform float uHz, uGoldK, uFl; uniform vec3 uE3, uE1; void main(){ vec3 rd = normalize(vD); float b = dot(rd, uE3); vec3 e2 = cross(uE3, uE1);
      float x0 = dot(rd, uE1), y0 = dot(rd, e2);
      float c1 = cos(uFl*.3), s1 = sin(uFl*.3); vec2 q1 = vec2(x0*c1 - y0*s1, x0*s1 + y0*c1);
      float c2 = cos(-uFl*.18), s2 = sin(-uFl*.18); vec2 q2 = vec2(x0*c2 - y0*s2, x0*s2 + y0*c2);
      float n = fbm(q1*4.5 + vec2(b*12., -b*8.)), n2 = fbm(q2*11. + vec2(b*26., -b*18.) + 7.), n3 = fbm(q1*7.5 + vec2(-b*16., b*14.) + 2.1);
      float core = exp(-b*b*95.), ribbon = exp(-b*b*32.), wide = exp(-b*b*9.);
      float lane = smoothstep(.38, .66, fbm(q1*6.2 + vec2(b*22., b*11.) + 3.))*exp(-b*b*240.);
      vec3 neb = mix(vec3(.24, .52, .95), vec3(.18, .82, .72), smoothstep(.35, .75, n3));
      float sin3a = 3.*x0*x0*y0 - y0*y0*y0;
      vec3 rose = vec3(.95, .48, .58)*exp(-(b - .12*sin3a)*(b - .12*sin3a)*45.)*smoothstep(.45, .78, n2);
      vec3 c = vec3(1., .80, .42)*core*(.45 + .85*n)*(1. - .82*lane) + neb*ribbon*(.28 + .68*n2) + rose*.62 + vec3(.22, .38, .82)*wide*(.16 + .38*n3);
      c += vec3(1., .88, .58)*uGoldK*ribbon*.28;
      gl_FragColor = vec4(c*uHz*.36, 1.); }` }));
  PD.haze.renderOrder = -99; PD.haze.frustumCulled = false; sc.add(PD.haze);
  // 萤火（夜）、落雪、山寺夜灯
  PD.ffU = { uFF: U(0) };
  PD.ff = X.pts(700, { u: PD.ffU, decl: 'uniform float uFF; varying float vF;', vs: `
      vec3 b = vec3((aS.x - .5)*60., .25 + aS.y*2.2, (aS.z - .5)*60.); float sp = .3 + .4*aS.w;
      p = b + vec3(sin(uT*sp + aS.w*40.)*1.2, sin(uT*sp*1.7 + aS.x*30.)*.25, cos(uT*sp*1.3 + aS.y*50.)*1.2); sz = .07; float bl = .5 + .5*sin(uT*(1.1 + aS.w) + aS.z*80.); vF = bl*bl; vA = uFF;`,
    fs: 'c = vec3(.75, 1., .45)*vF*(exp(-r*r*60.)*2.5 + exp(-r*r*7.)*.6); a = smoothstep(.5, .0, r);' });
  PD.ff.material.uniforms.uBox.value.set(6, 6, 6);
  PD.snowU = { uSF: U(0) };
  PD.snow = X.pts(9000, { add: false, u: PD.snowU, decl: 'uniform float uSF;', vs: `
      vec3 bx = vec3(70., 24., 70.); vec3 q = aS.xyz*bx; q.y -= uT*(.7 + .5*aS.w); q.x += sin(uT*.6 + aS.w*30.)*.6 + uT*.3; q.z += cos(uT*.5 + aS.x*20.)*.5;
      vec3 c0 = cameraPosition - bx*.5; p = c0 + mod(q - c0, bx); sz = .03 + .03*aS.w; vec3 e = abs(p - cameraPosition)/(bx*.5); vA = uSF*(1. - smoothstep(.75, 1., max(e.x, max(e.y, e.z))))*step(-.2, p.y);`,
    fs: 'c = vec3(.92, .94, 1.)*(uAmb*1.4 + .35); a = smoothstep(.5, .25, r)*.85;' });
  PD.temLamp = X.pts(60, { u: { uTL: PD.u.uWinK }, decl: 'uniform float uTL; uniform vec3 uTP;', vs: `
      p = uTP + vec3((aS.x - .5)*60., 4. + aS.y*28.*step(.7, aS.w), (aS.z - .5)*40.); sz = 4. + 6.*aS.y; vA = uTL*(.8 + .2*sin(uT*1.3 + aS.x*30.));`,
    fs: 'c = vec3(1., .62, .25)*(exp(-r*r*40.)*3.5 + exp(-r*r*6.)*.5); a = smoothstep(.5, .0, r);' });
  PD.temLamp.material.uniforms.uTP = U(PD.P.temple.clone());
  for (const k of [PD.sky, PD.dust, PD.ribbonPts, PD.lotusMesh, PD.lotusPts, PD.budFF, PD.ff, PD.snow, PD.temLamp]) sc.add(k);
  PD.hide = [PD.snow, PD.haze];
});

// ---------- mood：天色、光、水色、雾、后期 ----------
PD.MOODS = {
  dawn: { pal: { zen: [.15, .33, .48], hor: [.78, .84, .82], gnd: [.28, .33, .30], sun: [1.75, 1.40, 1.05], fog: [.60, .70, .74], cl: [1.1, 1.05, .98], cs: [.42, .50, .56], amb: [.36, .44, .50], haze: .7, stars: 0, moon: 0, int: 1.8, sunE: 9, sunA: 128 },
    o: { fogD: .0021, fogH: .012, wind: .35, sunSize: .03 }, water: [.05, .075, .07], glit: .8, win: 0, refK: 1, snow: 0, ice: 0,
    mist: { y0: -1, y1: 4, cov: .46, den: .38, scale: .03, fog: .0028, far: 260 }, post: { exp: 1.02, sat: 1.04, con: 1.04, bloom: .5, edge: .42, edgeFar: 3000, ao: .5, aoR: .5, rays: .45, thr: 1.0 } },
  day: { pal: { zen: [.10, .30, .52], hor: [.66, .80, .82], gnd: [.30, .36, .30], sun: [1.9, 1.75, 1.5], fog: [.55, .68, .72], cl: [1.15, 1.12, 1.05], cs: [.40, .50, .56], amb: [.40, .48, .52], haze: .4, stars: 0, moon: 0, int: 2.4, sunE: 38, sunA: 150 },
    o: { fogD: .0009, fogH: .008, wind: .6, sunSize: .03 }, water: [.05, .08, .075], glit: 1, win: 0, refK: 1, snow: 0, ice: 0,
    mist: null, post: { exp: 1.0, sat: 1.08, con: 1.06, bloom: .45, edge: .42, edgeFar: 3000, ao: .55, aoR: .5, rays: .2, thr: 1.1 } },
  silver: { pal: { zen: [.20, .30, .40], hor: [.70, .76, .80], gnd: [.30, .34, .36], sun: [1.15, 1.18, 1.22], fog: [.56, .63, .68], cl: [.95, .98, 1.0], cs: [.40, .46, .52], amb: [.40, .46, .52], haze: .35, stars: 0, moon: 0, int: 1.2, sunE: 16, sunA: 160 },
    o: { fogD: .0005, fogH: .010, wind: .2, sunSize: .03 }, water: [.05, .065, .07], glit: .4, win: 0, refK: 1, snow: 0, ice: 0,
    mist: { y0: -1, y1: 3.0, cov: .42, den: .28, scale: .025, fog: .002, far: 160 }, post: { exp: 1.0, sat: .82, con: 1.0, bloom: .4, edge: .42, edgeFar: 3000, ao: .5, aoR: .5, rays: .15, thr: 1.1, tint: [.95, 1.0, 1.04] } },
  autumn: { pal: { zen: [.22, .32, .44], hor: [.82, .66, .48], gnd: [.34, .26, .16], sun: [1.55, 1.02, .48], fog: [.64, .52, .38], cl: [1.05, .86, .66], cs: [.48, .38, .30], amb: [.44, .34, .24], haze: .45, stars: 0, moon: 0, int: 1.5, sunE: 14, sunA: 158 },
    o: { fogD: .0009, fogH: .009, wind: .45, sunSize: .03 }, water: [.06, .055, .045], glit: .55, win: .1, refK: .95, snow: 0, ice: 0,
    mist: { y0: -1, y1: 3.2, cov: .40, den: .26, scale: .025, fog: .0018, far: 180 }, post: { exp: 1.02, sat: 1.06, con: 1.05, bloom: .45, edge: .42, edgeFar: 3000, ao: .5, aoR: .5, rays: .3, thr: 1.05 } },
  snow: { pal: { zen: [.18, .32, .52], hor: [.76, .84, .92], gnd: [.58, .66, .76], sun: [1.08, 1.05, 1.06], fog: [.66, .76, .86], cl: [.96, .97, 1.0], cs: [.48, .56, .66], amb: [.50, .56, .65], haze: .3, stars: 0, moon: 0, int: 1.1, sunE: 20, sunA: 160 },
    o: { fogD: .0020, fogH: .009, wind: .3, snow: 1, sunSize: .03 }, water: [.06, .08, .10], glit: .25, win: .3, refK: .85, snow: 1, ice: .7,
    mist: null, post: { exp: 1.02, sat: .88, con: 1.02, bloom: .35, edge: .45, edgeFar: 3000, ao: .5, aoR: .5, rays: .05, thr: 1.15 } },
  night: { pal: { zen: [.004, .016, .048], hor: [.020, .052, .095], gnd: [.006, .016, .028], sun: [.50, .60, .80], fog: [.020, .048, .085], cl: [.30, .40, .55], cs: [.02, .035, .065], amb: [.055, .085, .135], haze: .25, stars: .9, moon: 1, int: 1.0, sunE: 22, sunA: 168 },
    o: { full: true, moonR: .028, moonB: 1.5, milky: .6, fogD: .0006, fogH: .006, wind: .25 }, water: [.004, .015, .03], glit: 1, win: 1, refK: 1, snow: 0, ice: 0,
    mist: { y0: -1.5, y1: 2.6, cov: .36, den: .40, scale: .016, fog: .001, far: 400 }, post: { exp: 1.2, sat: 1.08, con: 1.08, bloom: .5, edge: .5, edgeFar: 3000, ao: .55, aoR: .5, rays: .05, thr: .8 } },
  star: { pal: { zen: [.005, .016, .045], hor: [.035, .075, .13], gnd: [.010, .022, .04], sun: [.4, .48, .62], fog: [.03, .06, .10], cl: [.3, .38, .5], cs: [.02, .035, .06], amb: [.04, .06, .10], haze: .2, stars: 1, moon: 0, int: .6, sunE: 22, sunA: 168 },
    o: { milky: .25, fogD: .00012, fogH: .002, wind: .2 }, water: [.004, .012, .025], glit: .3, win: 1, refK: 1, snow: 0, ice: 0,
    mist: null, post: { exp: 1.15, sat: 1.1, con: 1.08, bloom: .65, edge: .35, edgeFar: 3000, ao: 0, rays: 0, thr: .75 } },
  gold: { pal: { zen: [.008, .020, .068], hor: [.14, .11, .20], gnd: [.012, .020, .048], sun: [1.2, .85, .4], fog: [.03, .04, .08], cl: [.55, .62, .88], cs: [.06, .08, .15], amb: [.12, .14, .22], haze: .18, stars: 1.0, moon: 0, int: .5, sunE: -2, sunA: 168 },
    o: { milky: .35, fogD: .00008, fogH: .002, wind: .2 }, water: [.01, .01, .01], glit: .2, win: 1, refK: 1, snow: 0, ice: 0,
    mist: null, post: { exp: 1.14, sat: 1.16, con: 1.08, bloom: .72, edge: .25, edgeFar: 3000, ao: 0, rays: 0, thr: .76 } },
};
const mixO = (a, b, k) => { if (!b || k <= 0) return a; if (k >= 1) return b; if (a == null || b == null) return k < .5 ? a : b; if (typeof a === 'number' || Array.isArray(a)) return MZ.X.mix(a, b, k); if (typeof a === 'boolean') return k < .5 ? a : b; const o = {}; for (const n in a) o[n] = n in b ? mixO(a[n], b[n], k) : a[n]; for (const n in b) if (!(n in o)) o[n] = b[n]; return o; };
PD.mixO = mixO;
PD.cam = (pos, look, fov = 40) => { const c = PD.w.cam; c.position.set(...pos); c.up.set(0, 1, 0); c.lookAt(...look); c.fov = fov; c.aspect = 16 / 9; c.updateProjectionMatrix(); c.updateMatrixWorld(); };
// 莲的生长：只写要改的；没写的保持上一次的值
PD.lotus = (o = {}) => { const u = PD.u, m = { leaf: 'uLeafF', leafS: 'uLeafS', bud: 'uBudF', bloom: 'uBloomF', flS: 'uFlS', gold: 'uGoldF', goldK: 'uGoldK', wither: 'uWither', rebirth: 'uRebirth', ext: 'uExt', rice: 'uRice', riceR: 'uRiceR', clr: 'uClr', plotWave: 'uPlotWave' }; for (const k in o) if (m[k]) u[m[k]].value = o[k]; };
// 全部归位（每个镜头开头调一次，再按需要设）
PD.reset = () => { PD.lotus({ leaf: -50, leafS: 16, bud: -50, bloom: -50, flS: 18, gold: -50, goldK: 0, wither: 0, rebirth: -50, ext: 1e5, rice: 1, riceR: 40, clr: 0, plotWave: 10 });
  for (const L of [PD.hero, PD.his, PD.crowd]) { L.mesh.visible = false; L.u.uLK.value = 1; L.u.uSpin.value = 0; L.u.uBob.value = 1; if (L.light) { L.light.intensity = 0; L.light.visible = false; L.light.distance = 9; } }
  const s = PD.sky.material.uniforms; s.uL0.value = 1e4; s.uSt.value = -1; s.uLit.value = 0; s.uAlt.value = 0; s.uFlow.value = 0; s.uCol.value = 0; s.uStarB.value = 1; s.uBeat.value = 0; s.uWave.value = 0;
  PD.dust.visible = PD.sky.visible = PD.ribbonPts.visible = PD.lotusMesh.visible = PD.lotusPts.visible = PD.budFF.visible = false; PD.lotusU.uLB.value = 0; PD.lotusU.uTwB.value = 0; PD.budFFU.uVis.value = 0; PD.budFFU.uCocoon.value = 0; PD.budFFU.uBurst.value = 0; PD.haze.material.uniforms.uHz.value = 0; PD.haze.material.uniforms.uGoldK.value = 0;
  PD.ffU.uFF.value = 0; PD.snowU.uSF.value = 0; PD.boat.visible = false; PD.w.sun.castShadow = true; };
PD.set = (mood, o = {}) => {
  const X = MZ.X, w = PD.w, a = typeof mood === 'string' ? PD.MOODS[mood] : mood, b = o.to ? (typeof o.to === 'string' ? PD.MOODS[o.to] : o.to) : null, m = mixO(a, b, o.k || 0), t = o.t ?? 0;
  X.light(w, m.pal, { ...m.o, ...(o.light || {}), focus: X.V3(...(o.focus || [0, 1, 0])), shadowR: o.shadowR ?? 6 });   // o.light：按镜头覆盖雾等
  const wu = PD.wu; wu.uWT.value.set(...m.water); wu.uGlit.value = m.glit; wu.uRefK.value = m.refK; wu.uIce.value = m.ice ?? 0;
  MZ.river.u.uWin.value = m.win; PD.u.uWinK.value = m.win; MZ.river.u.uWet.value = 0;
  const L = o.lamps || []; for (let i = 0; i < 4; i++) { const l = L[i]; wu.uLp.value[i].set(l ? l.x : 0, l ? (l.y ?? .1) : 0, l ? l.z : 0, l ? (l.k ?? 1) : 0); if (l && l.c) wu.uLc.value[i].set(...l.c); else wu.uLc.value[i].set(1, .55, .2); }
  const R = o.ripples || []; for (let i = 0; i < 4; i++) { const q = R[i]; wu.uRp.value[i].set(q ? q.x : 0, q ? q.z : 0, q ? q.age : 0, q ? (q.k ?? 1) : 0); }
  const mk = 1 - smoothstep(6, 30, PD.w.cam.position.y), mi = m.mist, cl = mi && !o.noMist && mk > .01 ? { y0: mi.y0, y1: mi.y1, cov: mi.cov, den: mi.den * mk, scale: mi.scale, fog: mi.fog, far: mi.far, wind: [t * .3, t * .05] } : null;
  return { t, lt: t, mirror: { y: 0, mesh: PD.water, hide: PD.hide }, cloud: cl, ...m.post, ...(o.post || {}) };
};
})();
