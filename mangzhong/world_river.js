// world_river.js —— 河湾世界：河（马远水纹 + 镜像倒影 + 碎金）、单孔青石拱桥（拱券、莲花望柱、青苔）、河埠头石阶、三棵垂柳、石榴树（红花、送花神彩带）、
// 两岸麦田水田、白墙黛瓦村舍、远山层叠和山腰寺塔、雾。mood：night / sunset / rain / dawn。
// 用法：
//   const w = MZ.river.w;                         // X.world：{ sc, cam, sun, sky }
//   MZ.river.cam([x,y,z], [tx,ty,tz], fov)       // 设机位（米；水面 y=0，河沿 -z 方向流，河宽 30 米，河心 x≈0；桥在 z=-72）
//   const ro = MZ.river.set('night', { t: s.lt, lamps: [灯位…], to: 'sunset', k: .3, post: {…} })   // 换 mood（可插值），返回 X.render 的参数
//   MZ.X.render(ctx, w, { ...ro, overlay }); MZ.finish(ctx);
//   MZ.river.P：地标坐标（桥、河埠头、柳树、石榴树、寺塔），MZ.river.H(x, z)：地面高度，MZ.river.hero：主角纸莲灯（MZ.lantern.make 的返回值）
(() => {
const MZ = window.MZ = window.MZ || {}; MZ.S = MZ.S || {}; MZ.setup = MZ.setup || [];
const RV = MZ.river = MZ.river || {};
// JS 版整数哈希，和 core.js GLSL 的 h2 同一个：田块类型 JS（摆麦子）、着色器（上色）两边对得上
const _h = (x) => { x ^= x >>> 16; x = Math.imul(x, 0x7feb352d); x ^= x >>> 15; x = Math.imul(x, 0x846ca68b | 0); x ^= x >>> 16; return x >>> 0; };
const h2 = RV.h2 = (a, b) => _h((Math.imul(a | 0, 1597334677) ^ _h(Math.imul(b | 0, 3812015801 | 0))) >>> 0) / 4294967295;
const cx = RV.cx = (z) => z < -100 ? .0018 * (z + 100) ** 2 : 0;   // 河心线：桥以远往右拐
const PA = .1, PC = Math.cos(PA), PS = Math.sin(PA);
RV.plot = (x, z) => { const qx = (x * PC - z * PS) / 24, qz = (x * PS + z * PC) / 15, i = Math.floor(qx), j = Math.floor(qz), fx = qx - i, fz = qz - j; return { k: h2(i + 1000, j + 1000), e: Math.min(Math.min(fx, 1 - fx) * 24, Math.min(fz, 1 - fz) * 15), fx, fz }; };
RV.GL = /* glsl */`
  uniform float uTrans;
  float rcx(float z){ return z < -100. ? .0018*(z+100.)*(z+100.) : 0.; }
  vec4 plotAt(vec2 p){ vec2 q = vec2(p.x*${PC.toFixed(9)} - p.y*${PS.toFixed(9)}, p.x*${PS.toFixed(9)} + p.y*${PC.toFixed(9)})/vec2(24.,15.); vec2 id = floor(q), f = q - id; float k = h2(id + 1000.); return vec4(k, min(min(f.x,1.-f.x)*24., min(f.y,1.-f.y)*15.), f); }
  float vill(vec2 p){ float d = abs(p.x - rcx(p.y)); return smoothstep(-118., -100., -p.y)*(1.-smoothstep(-400., -340., -p.y))*(1.-smoothstep(95., 135., d)); }
  #define jl(d, w) (1. - smoothstep(w, w + fwidth(d)*1.5 + 1e-4, d))   // 砖缝、瓦缝：离缝 d 米，线宽 w 米
  vec3 gbShade(vec3 c, float fr, float k){ return c * (1. - k*.34*smoothstep(.45, 1., fr)); }   // 分染：轮廓里加深`;
RV.vill = (x, z) => { const d = Math.abs(x - cx(z)); return M0().smooth(-118, -100, -z) * (1 - M0().smooth(-400, -340, -z)) * (1 - M0().smooth(95, 135, d)); };
const M0 = () => MZ.X.M;

MZ.X.build.push((X, THREE, M) => {
  const V = X.V3, U = (v) => ({ value: v }), S = M.smooth, TAU = M.TAU;
  const w = RV.w = X.world(9000), sc = w.sc; w.cam.near = .04; w.cam.far = 9000;
  RV.u = { uCut: U(new THREE.Vector4(0, 0, -1, -1)), uGust: U(new THREE.Vector4(1, 0, 0, 0)), uWin: U(1), uWet: U(0), uWheat: U(0), uWheatC: U(V(.5, .33, .09)), uRainK: U(0), uWD: U(new THREE.Vector2(1, .25)), uDry: U(0), uTrans: U(.3) };
  RV.P = { bridge: V(0, 0, -72), steps: V(-13.3, .3, -4.0), willows: [], pome: null, temple: null, pagoda: null };

  // ---------- 地面：两岸驳岸、堤顶路、麦田水田、村落地面 ----------
  const H = RV.H = (x, z) => {
    const c = cx(z), d = Math.abs(x - c), n = X.fbm(x * .025 + 3, z * .025 + 7, 3) - .5, top = 1.5 + n * .25;
    const wall = S(-150, -120, z) * (1 - S(60, 90, z)), prof = (1 - wall) * S(11.5, 19, d) + wall * S(14.86, 15.14, d);
    let h = -1.8 - .5 * (1 - S(4, 12, d)) + (top + 1.8) * prof;
    if (d > 15.1) {
      const emb = 1 - S(19, 21, d), v = RV.vill(x, z), p = RV.plot(x, z), pad = p.k >= .5 && p.k < .86 ? 1 : 0, ridge = 1 - S(.25, .5, p.e);
      const field = top - .1 - pad * .2 * (1 - ridge) + .05 * ridge;
      h += (M.lerp(field, top + .1, Math.max(emb, v)) - top) * S(15.1, 16, d);
    }
    return h + S(420, 800, Math.hypot(x, z + 250)) * (.3 + X.fbm(x * .006, z * .006, 3)) * 50;
  };
  { const xs = [], zs = []; for (let x = 0; x < 640;) { xs.push(x); x += x < 11.5 ? .5 : x < 18.6 ? .1 : x < 40 ? .5 : .5 + (x - 40) * .02; }
    const X2 = [...xs.slice(1).map(x => -x).reverse(), ...xs];
    for (let z = 170; z > -1150;) { zs.push(z); z -= z > 20 ? 1.5 : z > -110 ? .3 : .3 + (-110 - z) * .012; }
    const nx = X2.length, nz = zs.length, pos = new Float32Array(nx * nz * 3), idx = new Uint32Array((nx - 1) * (nz - 1) * 6);
    for (let j = 0, k = 0; j < nz; j++) for (let i = 0; i < nx; i++, k++) { const z = zs[j], x = X2[i] + cx(z) * S(-100, -130, z) * 0 + (z < -100 ? cx(z) : 0); pos[k * 3] = x; pos[k * 3 + 1] = H(x, z); pos[k * 3 + 2] = z; }
    for (let j = 0, q = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1; idx[q++] = a; idx[q++] = b; idx[q++] = c; idx[q++] = b; idx[q++] = d; idx[q++] = c; }   // 正面朝上（原来写反：从上往下看整片地面被剔掉，看到的「田」是河水里的倒影）
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(idx, 1)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(nx * nz * 2), 2));
    const m = X.mat({ rough: .95, key: 'rvGround', u: RV.u, decl: 'uniform float uWin, uWet, uWheat, uRainK, uDry; uniform vec3 uWheatC; uniform vec2 uWD; float gPad, gSeed;' + RV.GL, vary: 'varying vec3 vNw;', vert: 'vNw = normalize(mat3(modelMatrix)*normal);', rim: 0,
      color: `vec3 Ng = normalize(vNw); vec2 p = vWP.xz; float d = abs(p.x - rcx(p.y)); float n = fbm(p*.13), n2 = vn(p*1.7), n3 = vn(p*6.);
        gPad = 0.; gSeed = 0.;
        // 驳岸条石（陡的地方）：沿岸方向 z、高度 y 排砖，错缝
        float rowH = .36; float yy = vWP.y + 2.; float row = floor(yy/rowH); float bl = .85 + .55*h2(vec2(row, 8.)); float uu = (p.y + h2(vec2(row,5.))*3.)/bl; vec2 sid = vec2(floor(uu), row);
        float jd = min(min(fract(uu),1.-fract(uu))*bl, min(fract(yy/rowH),1.-fract(yy/rowH))*rowH);
        vec3 stone = mix(vec3(.085,.095,.10), vec3(.17,.175,.17), h2(sid+3.)) * (.82 + .3*n2) * (1. + (h2(sid+9.)-.5)*.25*vec3(1.1,1.,.85));
        stone = mix(stone, vec3(.03,.055,.022), smoothstep(.45,.75, fbm(vec2(p.y, vWP.y)*1.6)) * .75 * (1.-smoothstep(-.2, 1.4, vWP.y)));   // 青苔：下半截
        stone *= 1. - .45*(1.-smoothstep(-.05, .45, vWP.y + .04*sin(p.y*2.3)));   // 水渍线：水面上下一截深
        stone = mix(stone, vec3(.02,.025,.02), jl(jd, .012)*.75);
        // 河床（水下）
        vec3 bed = mix(vec3(.03,.032,.022), vec3(.06,.055,.04), n);
        // 堤顶路、草
        vec3 grass = mix(vec3(.035,.075,.022), vec3(.09,.14,.04), n2) * (.8 + .4*n3);
        vec3 earth = mix(vec3(.13,.10,.07), vec3(.21,.17,.12), n) * (.85 + .3*n3);
        float path = (1.-smoothstep(1.0, 1.8, abs(d - 17.3 + (n-.5)*1.5))) * (1.-smoothstep(19.5, 21., d));
        vec3 g0 = mix(grass, earth, path*.85);
        // 田：麦（行、穗、风里起伏的亮暗）、水田（镜面 + 秧苗点）、菜地
        vec4 pl = plotAt(p); float wh = step(pl.x, .5), pad = step(.5, pl.x)*step(pl.x, .86), veg = step(.86, pl.x); float ridge = 1. - smoothstep(.22, .45, pl.y);
        float rowsW = abs(fract(pl.w*15./.32) - .5); float wave = .5 + .5*sin(dot(p, uWD)*.2 - uT*.7 + fbm(p*.03)*5.); float aW = 1. - smoothstep(.25, .85, fwidth(pl.w*15./.32));
        vec3 wheat = mix(uWheatC*.54, uWheatC*.96, n3*.5 + wave*.5*uWheat + .2*(1.-uWheat)) * (.8 + .35*mix(.25, smoothstep(.1,.4,rowsW), aW));
        wheat = mix(wheat, vec3(.10,.13,.05), (1.-uDry)*.0);
        float sd = step(.62, h2(floor(vec2(pl.z*24./.25, pl.w*15./.22)))); gSeed = sd * pad * (1.-ridge);
        vec3 padc = mix(vec3(.05,.06,.045), vec3(.08,.20,.05), gSeed);
        vec3 vegc = mix(vec3(.04,.10,.03), vec3(.10,.20,.06), step(.5, fract(pl.z*24./.6))) * (.8+.4*n3);
        vec3 fld = wheat*wh + padc*pad + vegc*veg; fld = mix(fld, mix(grass, earth, .5), ridge);
        gPad = pad * (1.-ridge) * (1.-gSeed*.85);
        float fieldK = smoothstep(19.2, 20.5, d) * (1.-vill(p));
        vec3 top = mix(g0, fld, fieldK); gPad *= fieldK;
        top = mix(top, mix(earth, vec3(.16,.16,.15)*(.8+.4*h2(floor(p*1.3))), .4), vill(p)*(1.-fieldK)*.0 + vill(p)*.85);
        float steep = 1. - smoothstep(.42, .78, Ng.y);
        dc = mix(top, stone, max(steep, (1.-smoothstep(15.25, 15.45, d))*step(-.4, vWP.y)*0.));
        if (vWP.y < -.3 && d < 15.) dc = bed;
        dc = mix(dc, dc*.62, uWet*(1.-gPad));`,
      roughf: 'roughnessFactor = mix(roughnessFactor, .35, uWet*.8);',
      late: `if (gPad > .01) { vec3 Vv2 = normalize(vWP - cameraPosition); vec3 Nr = normalize(vec3((vn(vWP.xz*2.+uT*.3)-.5)*.04, 1., (vn(vWP.zx*2.-uT*.2)-.5)*.04)); vec3 Rr = reflect(Vv2, Nr); Rr.y = abs(Rr.y);
          vec3 sk = skyBase(Rr) + uSunCol*pow(max(dot(Rr,uSunDir),0.),600.)*4. + uSunCol*vec3(1.,.9,.7)*smoothstep(cos(.05),cos(.04),dot(Rr,uSunDir))*3.*uMoon;
          float f = .08 + .92*pow(1.-max(-Vv2.y,0.),5.); outgoingLight = mix(outgoingLight, sk, clamp(f,0.,1.)*gPad); }
        outgoingLight = gbShade(outgoingLight, fr, .6);`
    });
    m.dithering = true;
    const mesh = RV.ground = new THREE.Mesh(g, m); mesh.receiveShadow = true; mesh.castShadow = true; sc.add(mesh); }

  // ---------- 河水：马远细线浪纹（等值线随水流走、慢慢变）+ 平面镜像倒影 + 碎金 + 灯的暖光和涟漪 ----------
  RV.wu = { tRefl: U(null), uVPm: U(new THREE.Matrix4()), uWT: U(V(.01, .03, .05)), uLnC: U(V(.2, .26, .32)), uLn: U(1), uRain: U(0), uFlowV: U(.22), uGlit: U(1),
    uLp: U([0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0))), uLc: U([0, 1, 2, 3].map(() => V(1, .55, .2))) };
  const water = RV.water = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800).rotateX(-Math.PI / 2), X.smat({ u: RV.wu, fs: `
    varying vec2 vUv; varying vec3 vWP; uniform sampler2D tRefl; uniform mat4 uVPm; uniform vec3 uWT, uLnC; uniform float uLn, uRain, uFlowV, uGlit; uniform vec4 uLp[4]; uniform vec3 uLc[4];
    float fld(vec2 p){ vec2 q = p + vec2(0., uT*uFlowV);
      vec2 w = vec2(vn3(vec3(q*.08, uT*.035)), vn3(vec3(q*.08+vec2(7.3,1.9), uT*.035))) - .5;
      vec2 s = (q + w*11.)*vec2(1.0, .42);
      return vn3(vec3(s*.55, uT*.09))*.62 + vn3(vec3(s*1.35+3.1, uT*.15))*.38; }
    void main(){
      vec3 V = normalize(vWP - cameraPosition); float dist = length(vWP - cameraPosition); vec2 p = vWP.xz;
      float F = fld(p); float ee = .04; vec2 g = vec2(fld(p+vec2(ee,0.)) - F, fld(p+vec2(0.,ee)) - F)/ee;
      float near = 1. - smoothstep(25., 300., dist);
      vec2 fine = vec2(vn(p*vec2(2.2,4.)+vec2(0.,uT*.6)) - .5, vn(p*vec2(2.2,4.)+vec2(5.2,uT*.45)) - .5);
      vec2 rn = vec2(0.); float rl = 0.;
      for (int i = 0; i < 4; i++) { vec4 L = uLp[i]; if (L.w <= 0.) continue; vec2 dd = p - L.xz; float r = length(dd);
        for (int j = 0; j < 3; j++) { float ph = fract(uT*.30 + float(j)/3.); float R = .2 + ph*1.1; float a = (1.-ph)*(1.-ph)*smoothstep(0.,.12,ph)*min(L.w,1.)*.55;
          float x = (r - R)/(.018+.014*ph); float ring = exp(-x*x); rl += ring*a; rn += dd/max(r,1e-3)*(-2.*x*ring)*a*.035; } }
      if (uRain > 0.) for (int k = 0; k < 3; k++) { vec2 cp = p*(1.6+float(k)*.7) + float(k)*vec2(.37,.71); vec2 id = floor(cp), f = fract(cp)-.5; float hs = h2(id + float(k)*91.);
        vec2 c0 = (vec2(h2(id+3.), h2(id+7.))-.5)*.36; float ph = fract(uT*(.6+.5*hs) + hs*7.); vec2 dd = f - c0; float r = length(dd); float x = (r - ph*.3)/.035;
        float ring = exp(-x*x)*(1.-ph)*(1.-ph)*smoothstep(0.,.06,ph)*(1.-smoothstep(4., 30., dist)); rl += ring*uRain*.7; rn += dd/max(r,1e-3)*ring*uRain*.05; }
      vec2 nn = g*.030*near + fine*.045*near + rn;
      vec3 N = normalize(vec3(-nn.x, 1., -nn.y));
      vec4 c4 = uVPm*vec4(vWP,1.); vec2 uvr = c4.xy/c4.w*.5+.5; uvr += vec2(nn.x*.6, nn.y*1.4)*.22*(.25+.75*near);
      vec3 rf = texture2D(tRefl, clamp(uvr, .002, .998)).rgb;
      float cosv = max(dot(-V, N), 0.); float fres = .03 + .97*pow(1.-cosv, 5.);
      vec3 c = mix(uWT*(uAmb*.7+.05), rf*.92, clamp(fres, 0., .95));
      vec3 Rr = reflect(V, N); vec3 Nf = normalize(N + vec3(fine.x, 0., fine.y)*.5*near); vec3 Rf = reflect(V, Nf);
      float sp = pow(max(dot(Rr, uSunDir), 0.), 700.); vec2 f2 = vec2(vn(p*vec2(11.,19.)+vec2(uT*.9,0.)) - .5, vn(p*vec2(11.,19.)+vec2(3.3,-uT*.8)) - .5); float fk = 1. - smoothstep(.15, .6, fwidth(p.y*19.)); vec3 Rg = reflect(V, normalize(N + vec3(fine.x + f2.x*1.4, 0., fine.y + f2.y*1.4)*.5*near));
      float gl = pow(max(dot(Rg, uSunDir), 0.), 300.) * smoothstep(.55,.66, vn(p*vec2(14.,26.)+vec2(uT*.7,-uT*.9))) * (.35 + .65*fk);
      c += uSunCol*vec3(1.25,1.,.66)*(sp*.45 + gl*3.0)*uGlit;
      // 水纹线：近处一套细的，远处一套粗的，太密就淡掉；线是浪脊受光，对着月亮/太阳那一条成金
      vec2 qq = p + vec2(0., uT*uFlowV); float wp = vn3(vec3(qq*vec2(.16,.11), uT*.05)) - .5, wp2 = vn3(vec3(qq*vec2(.5,.35)+9.1, uT*.09)) - .5;
      float wp3 = vn3(vec3(qq*vec2(1.1,.6)+3.7, uT*.12)) - .5; float Ph = qq.y + wp*2.2 + wp2*.7 + wp3*.5 + .36*sin(qq.x*2.4 + wp*7. + uT*.4)*(.55 + .45*sin(qq.x*.45 + wp2*4. + 1.3));
      float Lv = Ph*2.0; float fw = fwidth(Lv); float id = floor(Lv+.5); float dl = abs(Lv - id); float ln = (1.-smoothstep(fw*.4, fw*1.3+.012, dl)) * (1.-smoothstep(.07, .26, fw));
      ln *= smoothstep(.30, .62, vn(vec2(qq.x*.32 + id*3.7, id*1.31)));
      float Lv2 = Ph*.40; float fw2 = fwidth(Lv2); float id2 = floor(Lv2+.5); float dl2 = abs(Lv2 - id2); float ln2 = (1.-smoothstep(fw2*.4, fw2*1.3+.008, dl2)) * smoothstep(.06, .2, fw) * (1.-smoothstep(.10, .36, fw2));
      ln2 *= smoothstep(.45, .75, vn(vec2(qq.x*.12 + id2*2.3, id2*.7)));
      float LL = max(ln, ln2*.8) * (.45 + .7*vn(qq*vec2(.9,.3))) + rl*.9;
      float path = pow(max(dot(Rr, uSunDir), 0.), 18.);
      vec3 lc = mix(uLnC*(.6 + .5*near), uSunCol*vec3(1.35,1.0,.5)*1.4, path);
      c = mix(c, lc, clamp(LL*uLn, 0., 1.)*.28);
      for (int i = 0; i < 4; i++) { vec4 Lp = uLp[i]; if (Lp.w <= 0.) continue; vec3 Ld = Lp.xyz - vWP; float dd = length(Ld); Ld /= dd;
        c += uLc[i]*Lp.w*(.06/(1.+dd*dd*2.5) + pow(max(dot(Rf, Ld),0.), 80.)*1.8/(1.+dd*dd*.25) + rl*.9/(1.+dd*dd*1.5)); }
      gl_FragColor = vec4(aerial(c, vWP), 1.); }` }));
  water.position.set(0, 0, -500); water.receiveShadow = false; sc.add(water);

  // ---------- 主角灯 ----------
  RV.hero = MZ.lantern.make(sc, 1, { lod: 'hero', glow: true });
  RV.hide = [...RV.hero.hide];
});

// ---------- 单孔青石拱桥、河埠头石阶 ----------
MZ.X.build.push((X, THREE, M) => {
  const V = X.V3, sc = RV.w.sc, ZB = -72, BW = 4.6, RA = 7.2, L = 26, TAU = M.TAU;
  const topY = RV.bridgeTop = (x) => 1.55 + 7.2 * Math.pow(Math.cos(Math.min(1, Math.abs(x) / L) * Math.PI / 2), 1.35);
  // 桥身：侧面轮廓（台阶 + 拱洞）挤出；拱洞是正半圆、圆心在水面，和倒影合成一个圆
  const sh = new THREE.Shape(), ris = [];
  { let lv = 0; for (let x = -L; x <= 0; x += .01) { const l = Math.floor((topY(x) - 1.55) / .155 + 1e-6); if (l > lv) { ris.push([x, 1.55 + l * .155]); lv = l; } } }
  sh.moveTo(-L - .6, -1.9); sh.lineTo(-L - .6, 1.55); let py = 1.55;
  for (const [x, y] of ris) { sh.lineTo(x, py); sh.lineTo(x, y); py = y; }
  for (let i = ris.length - 1; i >= 0; i--) { const [x, y] = ris[i], y2 = i ? ris[i - 1][1] : 1.55; sh.lineTo(-x, y); sh.lineTo(-x, y2); }
  sh.lineTo(L + .6, 1.55); sh.lineTo(L + .6, -1.9); sh.lineTo(RA, -1.9); sh.lineTo(RA, 0); sh.absarc(0, 0, RA, 0, Math.PI, false); sh.lineTo(-RA, -1.9); sh.closePath();
  const bg = new THREE.ExtrudeGeometry(sh, { depth: BW, bevelEnabled: false, curveSegments: 96, steps: 1 });
  const stoneCol = /* glsl */`
    vec3 stoneBase(vec2 id, float n){ vec3 c = mix(vec3(.105,.118,.122), vec3(.20,.205,.20), h2(id+3.)); c *= 1. + (h2(id+9.)-.5)*.22*vec3(1.15,1.,.8); return c*(.84+.3*n); }`;
  const bm = X.mat({ rough: .9, key: 'rvBridge', u: RV.u, decl: 'uniform float uWet;' + RV.GL + stoneCol, vary: 'varying vec3 vNo;', vert: 'vNo = normal;', rim: 0,
    color: `vec3 P = vOP; vec3 No = normalize(vNo); float r = length(P.xy), an = atan(P.y, P.x); float n = vn(P.xy*3.+P.z), nf = fbm(P.xy*.7+P.z*.3);
      vec2 id; float jd; float ra = ${RA.toFixed(2)}, re = ${(RA + .82).toFixed(2)};
      if (abs(No.z) > .6) {
        if (r < re && P.y > -.3) { float a = an/3.14159265*29.; id = vec2(floor(a), 1.); jd = min(min(fract(a),1.-fract(a))*r*3.14159265/29., min(abs(r-re), abs(r-ra))); }   // 拱券：径向分块
        else { float rh = .40; float yy = P.y + 1.9; float row = floor(yy/rh); float bl = 1.0 + .45*h2(vec2(row, 4.)); float uu = (P.x + h2(vec2(row,2.))*3.)/bl; id = vec2(floor(uu), row); jd = min(min(fract(uu),1.-fract(uu))*bl, min(fract(yy/rh),1.-fract(yy/rh))*rh); jd = min(jd, abs(r-re)); }
      } else if (r < ra + .06 && abs(P.x) < ra + .01 && P.y > -1.95) { float a = an/3.14159265*29.; float row = floor(a); float uu = P.z/1.15 + mod(row,2.)*.5; id = vec2(row, floor(uu)+40.); jd = min(min(fract(a),1.-fract(a))*ra*3.14159265/29., min(fract(uu),1.-fract(uu))*1.15); }   // 拱腹
      else { float uu = P.z/1.15 + mod(floor(P.x*3.),2.)*.5; id = vec2(floor(P.x/.33), floor(uu)+80.); jd = min(fract(uu),1.-fract(uu))*1.15; }   // 桥面：条石
      dc = stoneBase(id, n);
      dc *= .78 + .3*smoothstep(.3,.7,nf);                                     // 雨水冲刷的深浅
      dc *= 1. - .25*smoothstep(.55,.8, vn(vec2(P.x*2.5, P.y*.25)))*step(.6,abs(No.z));   // 竖向水痕
      float moss = smoothstep(.42,.72, fbm(P.xy*1.1 + P.z*.5 + 3.)) * (1.-smoothstep(.0, 3.2, P.y)) + smoothstep(.55,.75, fbm(P.xz*2.+7.))*smoothstep(.6,.9,No.y)*.6 + (1.-smoothstep(.0,.14,jd))*.35*smoothstep(.4,.7,n)*(1.-smoothstep(1.,6.,P.y));
      dc = mix(dc, mix(vec3(.025,.055,.018), vec3(.07,.11,.03), n), clamp(moss,0.,1.)*.85);   // 青苔
      dc *= 1. - .5*(1.-smoothstep(-.08, .5, P.y + .05*sin(P.x*2.1+P.z)));            // 水渍线
      dc = mix(dc, vec3(.018,.02,.018), jl(jd, .014)*.8);
      dc = mix(dc, dc*.6, uWet);`,
    normalf: 'normal = normalize(normal + (vec3(vn(vOP.xy*9.), vn(vOP.yz*9.+3.), vn(vOP.zx*9.+7.))-.5)*.18);',
    roughf: 'roughnessFactor = mix(roughnessFactor, .32, uWet*.85);',
    late: 'outgoingLight = gbShade(outgoingLight, fr, .7);' });
  const bridge = new THREE.Mesh(bg, bm); bridge.position.set(0, 0, ZB - BW / 2); bridge.castShadow = bridge.receiveShadow = true; sc.add(bridge); RV.bridge = bridge;
  // 桥栏：望柱按弧长等距，栏板沿桥面曲线；莲花柱头车削出八瓣
  const arc = []; { let a = 0, px = -L + .4; for (let x = -L + .4; x <= L - .4; x += .02) { a += Math.hypot(.02, topY(x) - topY(x - .02)); arc.push([x, a]); } }
  const tot = arc[arc.length - 1][1], NP = Math.round(tot / 2.05), posts = [];
  for (let i = 0; i <= NP; i++) { const a = i / NP * tot; let k = 0; while (k < arc.length - 1 && arc[k][1] < a) k++; posts.push(arc[k][0]); }
  const cap = (() => { const pr = [[.0, 0], [.15, 0], [.15, .05], [.12, .07], [.125, .09], [.16, .14], [.17, .20], [.15, .26], [.10, .30], [.115, .34], [.11, .40], [.07, .47], [.025, .52], [0, .54]].map(([r, y]) => new THREE.Vector2(r, y));
    const g = new THREE.LatheGeometry(pr, 48), a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), th = Math.atan2(z, x), lob = y > .08 && y < .34 ? 1 + .14 * Math.pow(Math.abs(Math.cos(th * 4)), .6) * Math.sin(Math.PI * (y - .08) / .26) : y >= .34 ? 1 + .08 * Math.pow(Math.abs(Math.cos(th * 4 + .4)), .5) * Math.sin(Math.PI * (y - .34) / .2) : 1; a.setXYZ(i, x * lob, y, z * lob); } g.computeVertexNormals(); return g; })();
  const shaft = new THREE.BoxGeometry(.24, 1.25, .24, 1, 4, 1).translate(0, .3, 0); cap.translate(0, .925, 0);
  const merge = (gs) => { const nn = gs.map(g => g.index ? g.toNonIndexed() : g); let n = 0; nn.forEach(g => n += g.attributes.position.count); const P = new Float32Array(n * 3), N = new Float32Array(n * 3), UV = new Float32Array(n * 2); let o = 0; nn.forEach(g => { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); if (g.attributes.uv) UV.set(g.attributes.uv.array, o * 2); o += g.attributes.position.count; }); const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.BufferAttribute(P, 3)); r.setAttribute('normal', new THREE.BufferAttribute(N, 3)); r.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); return r; };
  RV.merge = merge;
  const postG = merge([shaft, cap]);
  const railM = X.mat({ rough: .88, key: 'rvRail', u: RV.u, decl: 'uniform float uWet;' + RV.GL + stoneCol, vary: 'varying vec3 vNo; varying float vId;', vert: 'vNo = normal; vId = float(gl_InstanceID);', rim: 0,
    color: `float n = vn(vWP.xy*4.+vWP.z*3.); dc = stoneBase(vec2(vId, 7.), n)*1.12; float moss = smoothstep(.55,.8, fbm(vWP.xy*2.+vWP.z+vId)); dc = mix(dc, vec3(.03,.06,.02), moss*.6*(1.-smoothstep(.0,.6,vOP.y))); dc = mix(dc, dc*.6, uWet);
      float lot = smoothstep(.62,.66,vOP.y); dc = mix(dc, dc*1.08, lot);`,
    roughf: 'roughnessFactor = mix(roughnessFactor, .32, uWet*.85);', late: 'outgoingLight = gbShade(outgoingLight, fr, .7);' });
  const pm = new THREE.InstancedMesh(postG, railM, posts.length * 2), O = new THREE.Object3D(); let k = 0;
  for (const zs of [ZB - BW / 2 + .14, ZB + BW / 2 - .14]) for (const x of posts) { O.position.set(x, topY(x), zs); O.rotation.set(0, 0, 0); O.updateMatrix(); pm.setMatrixAt(k++, O.matrix); }
  pm.castShadow = pm.receiveShadow = true; sc.add(pm);
  // 栏板
  { const P = [], N = [], UV = [], I = []; const quad = (a, b, c, d, n, uv) => { const o = P.length / 3; P.push(...a, ...b, ...c, ...d); for (let i = 0; i < 4; i++) N.push(...n); UV.push(...uv); I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    for (const zs of [ZB - BW / 2 + .14, ZB + BW / 2 - .14]) for (let i = 0; i < posts.length - 1; i++) { const x0 = posts[i] + .12, x1 = posts[i + 1] - .12, ns = 10;
      for (let j = 0; j < ns; j++) { const a = x0 + (x1 - x0) * j / ns, b = x0 + (x1 - x0) * (j + 1) / ns, ya = topY(a), yb = topY(b), u0 = j / ns, u1 = (j + 1) / ns, t = .065;
        quad([a, ya - .3, zs + t], [b, yb - .3, zs + t], [b, yb + .78, zs + t], [a, ya + .78, zs + t], [0, 0, 1], [u0, 0, u1, 0, u1, 1, u0, 1]);
        quad([b, yb - .3, zs - t], [a, ya - .3, zs - t], [a, ya + .78, zs - t], [b, yb + .78, zs - t], [0, 0, -1], [u1, 0, u0, 0, u0, 1, u1, 1]);
        quad([a, ya + .78, zs + t], [b, yb + .78, zs + t], [b, yb + .78, zs - t], [a, ya + .78, zs - t], [0, 1, 0], [u0, 1, u1, 1, u1, 1, u0, 1]); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I);
    const m = X.mat({ rough: .88, key: 'rvPanel', u: RV.u, decl: 'uniform float uWet;' + RV.GL + stoneCol, rim: 0,
      color: `float n = vn(vWP.xy*4.+vWP.z*3.); dc = stoneBase(vec2(floor(vWP.x/2.05), 11.), n)*1.08; vec2 q = vUvX; float fr_ = min(min(q.x, 1.-q.x)*2.0, min(abs(q.y-.30), abs(q.y-.92))*1.1); float inF = step(.08, q.x)*step(q.x,.92)*step(.30,q.y)*step(q.y,.92);
        dc *= mix(1., .82, inF*smoothstep(.0,.05,fr_)); dc = mix(dc, vec3(.02), jl(abs(fr_-.07)*.6, .006)*.7*step(.25,q.y));   // 浅浮雕框
        dc = mix(dc, vec3(.03,.06,.02), smoothstep(.6,.85, fbm(vWP.xy*1.5))*.55*(1.-q.y)); dc = mix(dc, dc*.6, uWet);`,
      roughf: 'roughnessFactor = mix(roughnessFactor, .32, uWet*.85);', late: 'outgoingLight = gbShade(outgoingLight, fr, .7);' });
    const me = new THREE.Mesh(g, m); me.castShadow = me.receiveShadow = true; sc.add(me); }
  RV.P.bridge.set(0, topY(0), ZB);

  // 河埠头：九级条石从岸边伸进水里，踏面中间被踩出浅凹、前沿磨圆
  { const gs = [], NS = 9; for (let k = 0; k < NS; k++) { const yt = 1.5 - (k + 1) * .235, x0 = -15.25 + k * .37, x1 = x0 + .37 + .06, wz = 2.9 + (M.hash(k, 3) - .5) * .12, zc = -4.0 + (M.hash(k, 4) - .5) * .08;
      const g = new THREE.BoxGeometry(x1 - x0, yt + 2.1, wz, 6, 2, 22), a = g.attributes.position, hy = (yt + 2.1) / 2;
      for (let i = 0; i < a.count; i++) { let x = a.getX(i), y = a.getY(i), z = a.getZ(i); if (y > hy - 1e-4) { const fx = (x + (x1 - x0) / 2) / (x1 - x0), zz = z / (wz / 2);
          y -= .032 * Math.exp(-Math.pow((z - (M.hash(k, 6) - .5) * .4) / .55, 2)) * Math.sin(Math.PI * Math.min(1, Math.max(0, fx * 1.1)));   // 踩出的凹
          y -= .03 * Math.pow(Math.max(0, fx - .8) / .2, 2) + .015 * Math.pow(Math.abs(zz), 6); }
        x += (M.hash(k * 31 + Math.round(y * 9), Math.round(z * 7)) - .5) * .008; a.setXYZ(i, x, y, z); }
      g.computeVertexNormals(); g.translate((x0 + x1) / 2, yt - hy, zc); const id = new Float32Array(a.count).fill(k); g.setAttribute('aId', new THREE.BufferAttribute(id, 1)); gs.push(g.toNonIndexed()); }
    const n = gs.reduce((s, g) => s + g.attributes.position.count, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), ID = new Float32Array(n), UV = new Float32Array(n * 2); let o = 0;
    gs.forEach(g => { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); ID.set(g.attributes.aId.array, o); o += g.attributes.position.count; });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); g.setAttribute('aId', new THREE.BufferAttribute(ID, 1));
    const m = X.mat({ rough: .85, key: 'rvSteps', u: RV.u, decl: 'uniform float uWet;' + RV.GL + stoneCol, vdecl: 'attribute float aId;', vary: 'varying vec3 vNo; varying float vId;', vert: 'vNo = normal; vId = aId;', rim: 0,
      color: `vec3 No = normalize(vNo); float n = vn(vWP.xz*5.+vWP.y*3.), nf = fbm(vWP.xz*1.3+vWP.y); dc = stoneBase(vec2(vId, 21.), n)*1.05;
        float wear = exp(-pow((vWP.z+4.0)/.6, 2.))*smoothstep(.6,.9,No.y); dc = mix(dc, dc*1.25+vec3(.01), wear*.6);                // 踩亮的地方
        float lay = abs(fract((vWP.y+2.1)/.235 + .5)-.5)*.235; dc = mix(dc, vec3(.02), jl(lay, .01)*.6*(1.-smoothstep(.6,.9,No.y)));   // 侧面一层层石缝
        float wetb = 1.-smoothstep(-.05, .32, vWP.y + .03*sin(vWP.z*4.)); dc *= 1. - .45*wetb;
        dc = mix(dc, mix(vec3(.02,.05,.015), vec3(.06,.10,.03), n), smoothstep(.45,.72, nf)*(1.-smoothstep(-.3, .9, vWP.y))*.85 + smoothstep(.62,.8,nf)*(1.-wear)*.35);   // 青苔：靠水的几级多
        dc = mix(dc, dc*.62, uWet);`,
      normalf: 'normal = normalize(normal + (vec3(vn(vWP.xz*14.), vn(vWP.zy*14.+3.), vn(vWP.xy*14.+7.))-.5)*.16);',
      roughf: 'roughnessFactor = mix(roughnessFactor, .45, 1.-smoothstep(-.05,.3,vWP.y)); roughnessFactor = mix(roughnessFactor, .28, uWet*.85);', late: 'outgoingLight = gbShade(outgoingLight, fr, .7);' });
    const me = new THREE.Mesh(g, m); me.castShadow = me.receiveShadow = true; sc.add(me); RV.steps = me; }
});

// ---------- 三棵大垂柳、石榴树（红花、送花神彩带） ----------
MZ.X.build.push((X, THREE, M) => {
  const V = X.V3, sc = RV.w.sc, TAU = M.TAU, lerp = M.lerp, O = new THREE.Object3D();
  // 放样管：粗细沿长度变、表面有疙瘩
  const tube = RV.tube = (pts, r0, r1, seg = 40, rad = 12, lk = .2) => { const c = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(c, seg, 1, rad, false), A = g.attributes.position;
    for (let i = 0; i <= seg; i++) { const q = c.getPointAt(i / seg), r = lerp(r0, r1, Math.pow(i / seg, .8)) * (1 + .14 * (X.n2(i * .5 + r0 * 99, r0 * 33) - .5)); for (let j = 0; j <= rad; j++) { const k = i * (rad + 1) + j, lump = 1 + lk * (X.n2(i * .45, j * .9 + r0 * 10) - .5); A.setXYZ(k, q.x + (A.getX(k) - q.x) * r * lump, q.y + (A.getY(k) - q.y) * r * lump, q.z + (A.getZ(k) - q.z) * r * lump); } }
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i) * c.getLength() * .5); g.computeVertexNormals(); g.curve = c; return g; };
  const barkM = (key, c0, c1, crack) => X.mat({ rough: .95, key, u: RV.u, decl: 'uniform float uWet;' + RV.GL, rim: 0,
    color: `vec2 q = vec2(vUvX.x*${crack[0]}., vUvX.y*${crack[1]}.); vec2 n = floor(q), f = fract(q); float m1 = 9., m2 = 9.; for (int j=-1;j<=1;j++) for (int i=-1;i<=1;i++){ vec2 g = vec2(i,j); vec2 o = vec2(h2(n+g), h2(n+g+31.7)); float d = length(g+o-f); if (d<m1){ m2=m1; m1=d; } else if (d<m2) m2=d; }
      float e = smoothstep(.02,.20,m2-m1); dc = mix(vec3(.012,.010,.008), mix(vec3(${c0}), vec3(${c1}), h2(floor(q))), e) * (.7 + .5*fbm(q*1.3));
      dc = mix(dc, vec3(.03,.06,.02), smoothstep(.55,.8, fbm(vWP.xz*.8+vWP.y*.5))*.5); dc = mix(dc, dc*.6, uWet);`,
    normalf: `normal = normalize(normal + (vec3(vn(vUvX*vec2(${crack[0]}.,${crack[1]}.)*2.), vn(vUvX*vec2(${crack[0]}.,${crack[1]}.)*2.+5.), 0.)-.5)*.6);`, late: 'outgoingLight = gbShade(outgoingLight, fr, .8);' });
  const wBark = barkM('rvWBark', '.16,.13,.10', '.27,.23,.18', [10, 34]), pBark = barkM('rvPBark', '.20,.13,.09', '.30,.21,.15', [16, 50]);

  // 柳条：一条长的细茎（两片十字交叉的窄带）+ 一路下垂的柳叶；长度、风在顶点着色器里按实例算
  const NS = 22, NL = 64, strand = (() => { const P = [], N = [], UV = [], S = [], I = [];
    for (let i = 0; i <= NS; i++) { const s = i / NS, w = .0035 * (1 - .5 * s); for (const [ax, az] of [[1, 0], [0, 1]]) { P.push(-ax * w, 0, -az * w, ax * w, 0, az * w); N.push(az, 0, -ax, az, 0, -ax); UV.push(0, s, 0, s); S.push(s, s); } }
    for (let i = 0; i < NS; i++) for (let r = 0; r < 2; r++) { const a = (i * 2 + r) * 2, b = ((i + 1) * 2 + r) * 2; I.push(a, b, a + 1, a + 1, b, b + 1); }
    for (let j = 0; j < NL; j++) { const s = .05 + .95 * (j + M.hash(j, 1) * .6) / NL, az = M.hash(j, 2) * TAU, el = (28 + 30 * M.hash(j, 3)) * Math.PI / 180, l = .11 + .06 * M.hash(j, 4), wd = .011 + .005 * M.hash(j, 5);
      const d = [Math.cos(az) * Math.sin(el), -Math.cos(el), Math.sin(az) * Math.sin(el)], sd = [-Math.sin(az), 0, Math.cos(az)], nm = [d[1] * sd[2] - d[2] * sd[1], d[2] * sd[0] - d[0] * sd[2], d[0] * sd[1] - d[1] * sd[0]], o = P.length / 3;
      for (let k = 0; k <= 4; k++) { const v = k / 4, wv = wd * Math.sin(Math.PI * Math.pow(v, .7)) * (k === 4 ? 0 : 1), c = [d[0] * l * v, d[1] * l * v - .004 * Math.sin(Math.PI * v), d[2] * l * v];
        P.push(c[0] - sd[0] * wv, c[1], c[2] - sd[2] * wv, c[0] + sd[0] * wv, c[1], c[2] + sd[2] * wv); N.push(...nm, ...nm); UV.push(1, v, 1, v); S.push(s, s); }
      for (let k = 0; k < 4; k++) { const a = o + k * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 1)); g.setIndex(I); return g; })();
  const strandM = X.mat({ side: THREE.DoubleSide, rough: .7, key: 'rvStrand', u: RV.u, decl: 'uniform vec2 uWD; uniform float uWet;' + RV.GL, vdecl: 'attribute float aS; attribute vec4 aI;', vary: 'varying float vS, vSeed, vLeaf;', rim: 0,
    vert: `float L = aI.x, u = aS*L; vS = aS; vSeed = aI.y; vLeaf = uv.x;
      vec3 ax = vec3(.55*(1.-exp(-u/.45)) + .03*u, .45*(1.-exp(-u/.3))*aI.w - u*smoothstep(0.,1.2,u), 0.);
      mat3 IR = mat3(instanceMatrix); vec3 wl = transpose(IR)*vec3(uWD.x, 0., uWD.y); vec3 side = vec3(-wl.z, 0., wl.x); vec3 ip = instanceMatrix[3].xyz;
      float g = .55 + .30*sin(uT*.7 - dot(ip.xz, uWD)*.09 + aI.y*.6) + .15*sin(uT*1.6 + aI.z*6.283 - u*.8);
      vec3 disp = (wl*(g*.28 + .05*sin(uT*2.3 + aI.y*9. - u*1.4)) + side*sin(uT*1.15 + aI.z*6.283 - u*.6)*.09) * pow(aS, 1.3) * L * uWind;
      vec3 b = ax + disp; b.y += dot(disp.xz, disp.xz)/(2.*max(u, .5))*.5;
      transformed = b + position;`,
    color: `vec3 lg = mix(vec3(.050,.12,.022), vec3(.17,.26,.045), clamp(h2(vec2(vSeed*977., floor(vS*60.)))*.6 + vS*.35 + (vSeed-.5)*.3, 0., 1.)); dc = mix(vec3(.07,.09,.03), lg, vLeaf); dc = mix(dc, dc*.7, uWet);`,
    late: `{ vec3 Vd = normalize(vWP - cameraPosition); outgoingLight += diffuseColor.rgb*uSunCol*pow(max(dot(Vd, uSunDir), 0.), 5.)*uTrans*.9*vLeaf; outgoingLight = gbShade(outgoingLight, fr, .4); }` });

  RV.willow = (seed, x, z, H0, lean) => { const r = M.rng(seed), g = new THREE.Group(), y0 = RV.H(x, z) - .25, at = [];
    const pts = []; let px = 0, py = -.4, pz = 0; for (let i = 0; i <= 6; i++) { pts.push(V(px, py, pz)); py += (H0 + .4) / 6; px += lean[0] * .4 * (1 - i / 8) + (r() - .5) * .35; pz += lean[1] * .4 * (1 - i / 8) + (r() - .5) * .35; }
    const tg = tube(pts, .62, .34, 70, 18, .3), tm = new THREE.Mesh(tg, wBark); tm.castShadow = tm.receiveShadow = true; g.add(tm);
    const top = pts[6], nl = 6, limbs = [];
    for (let i = 0; i < nl; i++) { const a = i / nl * TAU + r() * .8 + Math.atan2(lean[1], lean[0]), b = tg.curve.getPointAt(.72 + .28 * r()), len = 3.6 + 2.2 * r(), el = .75 + .35 * r(), d = V(Math.cos(a), 0, Math.sin(a));
      const lp = [b.clone(), b.clone().addScaledVector(d, len * .25).add(V(0, len * .38 * el, 0)), b.clone().addScaledVector(d, len * .55).add(V(0, len * .62 * el, 0)), b.clone().addScaledVector(d, len * .85).add(V(0, len * .66 * el, 0)), b.clone().addScaledVector(d, len * 1.05).add(V(0, len * .55 * el, 0))];
      const lg = tube(lp, .26, .07, 40, 10), m = new THREE.Mesh(lg, wBark); m.castShadow = true; g.add(m); limbs.push(lg);
      for (let k = 0; k < 3; k++) { const c = lg.curve.getPointAt(.35 + .5 * r()), a2 = a + (r() - .5) * 2.2, d2 = V(Math.cos(a2), 0, Math.sin(a2)), l2 = 1.4 + 1.4 * r();
        const tw = tube([c.clone(), c.clone().addScaledVector(d2, l2 * .5).add(V(0, l2 * .35, 0)), c.clone().addScaledVector(d2, l2).add(V(0, l2 * .25, 0))], .07, .025, 16, 6); const tm2 = new THREE.Mesh(tw, wBark); g.add(tm2); limbs.push(tw); } }
    limbs.forEach((lg, li) => { const nA = li % 4 === 0 ? 24 : 12; for (let k = 0; k < nA; k++) { const p = lg.curve.getPointAt(.3 + .7 * (k + r()) / nA), nb = 5 + Math.floor(r() * 8); for (let b = 0; b < nb; b++) at.push([p.x + (r() - .5) * .06, p.y + (r() - .5) * .05, p.z + (r() - .5) * .06]); } });
    const n = at.length, im = new THREE.InstancedMesh(strand, strandM, n), aI = new Float32Array(n * 4);
    at.forEach(([ax, ay, az], i) => { const wx = x + ax, wz = z + az, gy = Math.max(RV.H(wx, wz), 0) + .25 + r() * .9, Lm = Math.max(.8, y0 + ay - gy); const ox = ax, oz = az, ang = Math.atan2(-oz, ox) + (r() - .5) * 1.4;
      O.position.set(ax, ay, az); O.rotation.set(0, ang, 0); O.scale.set(1, 1, 1); O.updateMatrix(); im.setMatrixAt(i, O.matrix); aI.set([Lm * (.25 + .75 * Math.pow(r(), .45)), r(), r(), .4 + .8 * r()], i * 4); });
    strand.setAttribute('aI', new THREE.InstancedBufferAttribute(new Float32Array(0), 4));
    const sg = strand.clone(); sg.setAttribute('aI', new THREE.InstancedBufferAttribute(aI, 4)); im.geometry = sg;
    im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true; g.add(im);
    g.position.set(x, y0, z); sc.add(g); RV.P.willows.push(V(x, y0, z)); return g; };
  RV.willow(11, -19.5, -11, 4.2, [1, -.2]);
  RV.willow(23, 19.0, -33, 3.8, [-1, .1]);
  RV.willow(37, -20.0, -50, 4.0, [1, .2]);

  // ---------- 石榴树：叶簇、红花、送花神彩带 ----------
  { const x = 20.5, z = -55, y0 = RV.H(x, z) - .1, r = M.rng(777), g = new THREE.Group(), tips = [];
    const tp = [V(0, -.3, 0), V(.15, .8, .1), V(-.1, 1.6, .05)]; const tg = tube(tp, .22, .14, 24, 12, .35), tm = new THREE.Mesh(tg, pBark); tm.castShadow = tm.receiveShadow = true; g.add(tm);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + r() * .6, b = tg.curve.getPointAt(.75 + .25 * r()), l = 1.8 + 1.2 * r(), d = V(Math.cos(a), 0, Math.sin(a));
      const bp = [b.clone(), b.clone().addScaledVector(d, l * .3).add(V(0, l * .45, 0)), b.clone().addScaledVector(d, l * .7).add(V(0, l * .75, 0)), b.clone().addScaledVector(d, l).add(V(0, l * .85, 0))];
      const bgm = tube(bp, .09, .025, 24, 8), m = new THREE.Mesh(bgm, pBark); m.castShadow = true; g.add(m);
      for (let k = 0; k < 5; k++) { const c = bgm.curve.getPointAt(.4 + .6 * r()), a2 = a + (r() - .5) * 2, d2 = V(Math.cos(a2), 0, Math.sin(a2)), l2 = .8 + .8 * r(); const tw = tube([c.clone(), c.clone().addScaledVector(d2, l2 * .5).add(V(0, l2 * .4, 0)), c.clone().addScaledVector(d2, l2).add(V(0, l2 * .45 - .15, 0))], .03, .012, 10, 5); g.add(new THREE.Mesh(tw, pBark)); for (let q = 0; q < 10; q++) tips.push(tw.curve.getPointAt(.2 + .8 * r())); }
      for (let q = 0; q < 14; q++) tips.push(bgm.curve.getPointAt(.45 + .55 * r())); }
    // 叶簇：一根小枝 + 七片对生的长椭圆叶
    const leafTw = (() => { const P = [], N = [], UV = [], I = []; const leaf = (bx, by, bz, ang, up, l, wd) => { const o = P.length / 3, d = [Math.cos(ang) * Math.cos(up), Math.sin(up), Math.sin(ang) * Math.cos(up)], sd = [-Math.sin(ang), 0, Math.cos(ang)];
        for (let k = 0; k <= 4; k++) { const v = k / 4, wv = wd * Math.sin(Math.PI * Math.pow(v, .85)), c = [bx + d[0] * l * v, by + d[1] * l * v - .01 * v * v, bz + d[2] * l * v]; P.push(c[0] - sd[0] * wv, c[1] + .004, c[2] - sd[2] * wv, c[0] + sd[0] * wv, c[1] + .004, c[2] + sd[2] * wv); N.push(0, 1, 0, 0, 1, 0); UV.push(1, v, 1, v); }
        for (let k = 0; k < 4; k++) { const a = o + k * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } };
      for (let j = 0; j < 7; j++) { const s = j / 6, bx = .24 * s; leaf(bx, 0, 0, j === 6 ? 0 : (j % 2 ? 1 : -1) * (.9 + .3 * M.hash(j, 4)), .15 + .3 * M.hash(j, 5), .07 + .02 * M.hash(j, 6), .016); }
      P.push(0, 0, -.003, .24, 0, -.002, .24, 0, .002, 0, 0, .003); N.push(0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0); UV.push(0, 0, 0, 1, 0, 1, 0, 0); const o = P.length / 3 - 4; I.push(o, o + 1, o + 2, o, o + 2, o + 3);
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); gg.setIndex(I); return gg; })();
    const leafM = X.mat({ side: THREE.DoubleSide, rough: .45, key: 'rvPomLeaf', u: RV.u, decl: 'uniform float uWet;' + RV.GL, vary: 'varying float vId;', rim: 0,
      vert: 'vId = float(gl_InstanceID); transformed += vec3(0., sin(uT*2.1+vId*.7)*.025, cos(uT*1.7+vId*1.3)*.02)*position.x*4.*uWind;',
      color: 'dc = mix(vec3(.025,.07,.02), vec3(.07,.15,.035), h2(vec2(vId, floor(vUvX.y*3.)))*.7 + vUvX.y*.3); dc = mix(vec3(.10,.05,.03), dc, vUvX.x);',
      late: '{ vec3 Vd = normalize(vWP - cameraPosition); outgoingLight += diffuseColor.rgb*uSunCol*pow(max(dot(Vd, uSunDir), 0.), 5.)*uTrans*.7; outgoingLight = gbShade(outgoingLight, fr, .4); }' });
    const nT = tips.length * 5, lm = new THREE.InstancedMesh(leafTw, leafM, nT);
    for (let i = 0; i < nT; i++) { const t = tips[i % tips.length]; O.position.set(t.x + (r() - .5) * .02, t.y + (r() - .5) * .02, t.z + (r() - .5) * .02); O.rotation.set((r() - .5) * .8, r() * TAU, (r() - .5) * .9 + .2); O.scale.setScalar(1.2 + .7 * r()); O.updateMatrix(); lm.setMatrixAt(i, O.matrix); }
    lm.frustumCulled = false; lm.castShadow = true; lm.receiveShadow = true; g.add(lm);
    // 花：花萼（肉质小壶）+ 六瓣皱瓣
    const fl = (() => { const pr = [[0, 0], [.010, .004], [.014, .016], [.011, .028], [.013, .034], [.020, .040]].map(([a, b]) => new THREE.Vector2(a, b)); const ca = new THREE.LatheGeometry(pr, 18); const ka = new Float32Array(ca.attributes.position.count).fill(0);
      const pe = new THREE.LatheGeometry([[.008, .030], [.020, .040], [.032, .052], [.040, .066], [.043, .074]].map(([a, b]) => new THREE.Vector2(a, b)), 36), A = pe.attributes.position; for (let i = 0; i < A.count; i++) { const x = A.getX(i), y = A.getY(i), z = A.getZ(i), th = Math.atan2(z, x), k = 1 + .25 * Math.pow(Math.abs(Math.cos(th * 3)), 2) * (y - .03) / .044 + .06 * Math.sin(th * 17 + y * 300); A.setXYZ(i, x * k, y + .004 * Math.sin(th * 11), z * k); } pe.computeVertexNormals(); const kp = new Float32Array(A.count).fill(1);
      ca.setAttribute('aF', new THREE.BufferAttribute(ka, 1)); pe.setAttribute('aF', new THREE.BufferAttribute(kp, 1)); const a = ca.toNonIndexed(), b = pe.toNonIndexed(); const n = a.attributes.position.count + b.attributes.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), F = new Float32Array(n), UV = new Float32Array(n * 2);
      P.set(a.attributes.position.array); P.set(b.attributes.position.array, a.attributes.position.count * 3); N.set(a.attributes.normal.array); N.set(b.attributes.normal.array, a.attributes.normal.count * 3); F.set(a.attributes.aF.array); F.set(b.attributes.aF.array, a.attributes.position.count); UV.set(a.attributes.uv.array); UV.set(b.attributes.uv.array, a.attributes.position.count * 2);
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(P, 3)); gg.setAttribute('normal', new THREE.BufferAttribute(N, 3)); gg.setAttribute('aF', new THREE.BufferAttribute(F, 1)); gg.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); return gg; })();
    const flM = X.mat({ side: THREE.DoubleSide, rough: .6, key: 'rvPomFl', u: RV.u, decl: RV.GL, vdecl: 'attribute float aF;', vary: 'varying float vF, vId;', vert: 'vF = aF; vId = float(gl_InstanceID);', rim: 0,
      color: 'dc = mix(vec3(.50,.10,.03), vec3(.62,.045,.02), vF) * (.85 + .3*h2(vec2(vId, 2.))); dc = mix(dc, vec3(.75,.20,.05), vF*smoothstep(.6,1.,vUvX.y)*.4);',
      late: '{ vec3 Vd = normalize(vWP - cameraPosition); outgoingLight += diffuseColor.rgb*uSunCol*pow(max(dot(Vd, uSunDir), 0.), 4.)*uTrans*.9; outgoingLight = gbShade(outgoingLight, fr, .5); }' });
    const nF = 320, fm = new THREE.InstancedMesh(fl, flM, nF); for (let i = 0; i < nF; i++) { const t = tips[Math.floor(r() * tips.length)]; O.position.set(t.x + (r() - .5) * .03, t.y + (r() - .5) * .03, t.z + (r() - .5) * .03); O.rotation.set((r() - .5) * 1.6, r() * TAU, (r() - .5) * 1.6); O.scale.setScalar(1.3 + .5 * r()); O.updateMatrix(); fm.setMatrixAt(i, O.matrix); }
    fm.frustumCulled = false; g.add(fm);
    // 彩带：系在外侧枝上，垂下来随风飘
    const NR = 11, rb = (() => { const P = [], UV = [], I = [], C = [], N = []; const cols = [[.62, .05, .03], [.80, .55, .08], [.10, .40, .26], [.10, .25, .55], [.70, .12, .26], [.85, .50, .55]];
      for (let k = 0; k < NR; k++) { const t = tips[Math.floor(M.hash(k, 9) * tips.length)], L = .55 + .5 * M.hash(k, 10), wd = .035 + .02 * M.hash(k, 11), ph = M.hash(k, 12) * TAU, col = cols[k % cols.length], o = P.length / 3;
        for (let i = 0; i <= 30; i++) { const s = i / 30; P.push(t.x, t.y, t.z, t.x, t.y, t.z); UV.push(0, s, 1, s); C.push(...col, ...col, L, ph, ...[L, ph]); N.push(0, 0, 1, 0, 0, 1); }
        for (let i = 0; i < 30; i++) { const a = o + i * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); gg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
      const cc = new Float32Array(P.length / 3 * 3), lp = new Float32Array(P.length / 3 * 2); for (let i = 0, j = 0; i < C.length; i += 5, j++) { cc.set(C.slice(i, i + 3), j * 3); lp.set(C.slice(i + 3, i + 5), j * 2); } gg.setAttribute('color', new THREE.BufferAttribute(cc, 3)); gg.setAttribute('aLp', new THREE.BufferAttribute(lp, 2)); gg.setIndex(I); return gg; })();
    const rbM = X.mat({ side: THREE.DoubleSide, vc: true, rough: .5, key: 'rvRibbon', u: RV.u, decl: 'uniform vec2 uWD;' + RV.GL, vdecl: 'attribute vec2 aLp;', rim: 0,
      vnorm: `float s = uv.y, L = aLp.x, ph = aLp.y; float g = .55 + .3*sin(uT*.8 + ph) + .15*sin(uT*1.7 + ph*2.);
        vec3 wd = vec3(uWD.x, 0., uWD.y); vec3 sd = normalize(vec3(-uWD.y, 0., uWD.x)); float tw = sin(s*6. - uT*2.5 + ph)*.9*s, wdh = .03 + .016*fract(ph*7.); objectNormal = cos(tw)*wd - sin(tw)*sd;`,
      vert: `
        vec3 off = vec3(0., -s*L*(1. - .22*g*uWind*s), 0.) + wd*pow(s, 1.2)*L*(.42*g*uWind) + vec3(0., sin(s*L*5. - uT*4.2 + ph)*.05*s, 0.) + sd*sin(s*L*3.1 - uT*3.1 + ph*1.7)*.08*s*uWind;
        transformed = position + off + (cos(tw)*sd + sin(tw)*wd)*(uv.x - .5)*2.*wdh;`,
      color: 'dc = vColor.rgb * (.85 + .25*vn(vec2(vUvX.x*6., vUvX.y*80.)));', late: '{ vec3 Vd = normalize(vWP - cameraPosition); outgoingLight += diffuseColor.rgb*uSunCol*pow(max(dot(Vd, uSunDir), 0.), 4.)*uTrans*.8; outgoingLight = gbShade(outgoingLight, fr, .3); }' });
    const rm = new THREE.Mesh(rb, rbM); rm.frustumCulled = false; g.add(rm);
    g.position.set(x, y0, z); sc.add(g); RV.P.pome = V(x, y0, z); RV.P.pomeTips = tips.map(p => p.clone().add(g.position)); }
});

// ---------- 白墙黛瓦村舍（马头墙）、远山层叠、山腰寺塔、树、麦、草 ----------
MZ.X.build.push((X, THREE, M) => {
  const V = X.V3, sc = RV.w.sc, TAU = M.TAU, O = new THREE.Object3D(), merge = RV.merge;
  const geo = (P, N, UV, I) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); if (I) g.setIndex(I); return g; };
  // 房子（本地：长边沿 x，正面朝 +z，地面 y=0）
  const HW = 9, HD = 7, HH = 4.2;
  const wallG = (() => { const gs = [new THREE.BoxGeometry(HW, HH, HD).translate(0, HH / 2, 0)];
    const lv = [[3.75, 5.3], [2.33, 6.05], [1.17, 6.85]];   // 马头墙：三级跌落，每级都高出屋面
    for (const sx of [-1, 1]) { const shp = new THREE.Shape(); shp.moveTo(-HD / 2 - .15, 0); shp.lineTo(-HD / 2 - .15, lv[0][1]); shp.lineTo(-lv[1][0], lv[0][1]); shp.lineTo(-lv[1][0], lv[1][1]); shp.lineTo(-lv[2][0], lv[1][1]); shp.lineTo(-lv[2][0], lv[2][1]);
      shp.lineTo(lv[2][0], lv[2][1]); shp.lineTo(lv[2][0], lv[1][1]); shp.lineTo(lv[1][0], lv[1][1]); shp.lineTo(lv[1][0], lv[0][1]); shp.lineTo(HD / 2 + .15, lv[0][1]); shp.lineTo(HD / 2 + .15, 0); shp.closePath();
      const e = new THREE.ExtrudeGeometry(shp, { depth: .32, bevelEnabled: false }); e.rotateY(Math.PI / 2); e.translate(sx * (HW / 2 - .16) - .16, 0, 0); gs.push(e); }
    return merge(gs); })();
  const roofG = (() => { const P = [], N = [], UV = [], I = []; const zE = HD / 2 + .6, yE = HH - .15, yR = HH + 2.15, nx = 2, nz = 10;
    for (const sz of [-1, 1]) { const o = P.length / 3; for (let j = 0; j <= nz; j++) { const t = j / nz, zz = sz * zE * (1 - t), y = yE + (yR - yE) * (1 - Math.pow(1 - t, 1.35)); for (let i = 0; i <= nx; i++) { const x = -HW / 2 + .1 + (HW - .2) * i / nx; P.push(x, y, zz); N.push(0, .8, sz * .6); UV.push(x, (1 - t) * 3.4); } }
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = o + j * (nx + 1) + i, b = a + nx + 1; if (sz > 0) I.push(a, a + 1, b, a + 1, b + 1, b); else I.push(a, b, a + 1, a + 1, b, b + 1); } }
    const g = geo(P, N, UV, I); g.computeVertexNormals(); const ridge = new THREE.BoxGeometry(HW - .1, .32, .34).translate(0, yR + .1, 0);
    const lv = [[3.75, 5.3], [2.33, 6.05], [1.17, 6.85]], cps = []; for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) for (const sz of [-1, 1]) { const a = k === 2 ? 0 : lv[k + 1][0], b = k === 0 ? HD / 2 + .15 : lv[k][0], len = Math.abs(b - a) + .3; cps.push(new THREE.BoxGeometry(.6, .16, len).translate(sx * (HW / 2 - .16 + (sx > 0 ? .16 : -.16) * 0), lv[k][1] + .08, sz * (a + b) / 2)); if (k === 0) cps.push(new THREE.BoxGeometry(.5, .14, .5).rotateX(sz * .5).translate(sx * (HW / 2 - .16), lv[0][1] + .2, sz * (HD / 2 + .35))); }
    return merge([g, ridge, ...cps]); })();
  const houseU = { uWin: RV.u.uWin, uWet: RV.u.uWet };
  const wallM = X.mat({ rough: .9, key: 'rvWall', u: houseU, decl: 'uniform float uWin, uWet; float gWin;' + RV.GL, vary: 'varying vec3 vNo; varying float vId;', vert: 'vNo = normal; vId = float(gl_InstanceID);', rim: 0,
    color: `vec3 P = vOP; vec3 No = normalize(vNo); float n = fbm(P.xy*.6 + P.z*.4 + vId*3.1); gWin = 0.;
      dc = vec3(.60,.59,.55)*(.92 + .1*n);
      float st = smoothstep(.45,.85, vn(vec2(P.x*1.3 + P.z*1.3 + vId, P.y*.12)))*smoothstep(1.2, 5., P.y);
      dc *= 1. - .30*st - .35*(1.-smoothstep(.2, 1.5, P.y))*smoothstep(.35,.7,n);   // 雨痕、墙根返潮
      if (P.y < .5) dc = mix(vec3(.10,.11,.11), vec3(.17,.17,.16), h2(floor(vec2(P.x+P.z, P.y)*2.)+vId));          // 石勒脚
      vec2 f = vec2(P.x, P.y); float front = step(.5, No.z)*step(${(HD / 2 - .05).toFixed(2)}, P.z), back = step(.5, -No.z)*step(P.z, -${(HD / 2 - .05).toFixed(2)});
      float wn = 0., wd = 0.;
      for (int k = 0; k < 3; k++) { float cx = k == 0 ? -2.4 : (k == 1 ? 2.4 : 0.); if (k == 2 && back < .5) continue; vec2 q = (f - vec2(cx, 2.0))/vec2(.75, .62); float inW = step(abs(q.x), 1.)*step(abs(q.y), 1.)*max(front*step(float(k), 1.5), back*step(1.5, float(k)));
        if (inW > 0.) { vec2 lq = f - vec2(cx, 2.0); float lat = max(step(abs(fract(lq.x/.15)-.5), .1), step(abs(fract(lq.y/.15)-.5), .1)); float fr0 = step(.72, abs(q.x))+step(.86, abs(q.y)); wn = 1.-min(1., lat+fr0); wd = 1.;
          gWin = wn * step(.62, h2(vec2(vId*7.+float(k), 5.))); } }
      float door = front*step(abs(f.x), .7)*step(f.y, 2.4); if (door > 0.) { dc = mix(vec3(.05,.035,.025), vec3(.09,.06,.04), vn(f*vec2(20.,1.))); dc *= 1. - .5*step(abs(f.x), .03); }
      if (wd > 0.) dc = mix(vec3(.05,.035,.025), vec3(.42,.38,.30), wn);
      dc = mix(dc, dc*.7, uWet);`,
    emis: 'em = vec3(4.5,2.3,.75)*gWin*uWin*(.75 + .35*vn(vOP.xy*3.+vId));', late: 'outgoingLight = gbShade(outgoingLight, fr, .6);' });
  const roofM = X.mat({ rough: .7, key: 'rvRoof', u: houseU, decl: 'uniform float uWet;' + RV.GL, vary: 'varying float vId;', vert: 'vId = float(gl_InstanceID);', rim: 0, side: THREE.DoubleSide,
    color: `float tl = abs(fract(vUvX.x/.24)-.5)*2.; float rw = smoothstep(.82,1.,fract(vUvX.y/.26)); float n = vn(vUvX*vec2(2.,6.)+vId);
      dc = mix(vec3(.020,.023,.027), vec3(.065,.072,.078), smoothstep(.1,.85,1.-tl)) * (.75 + .5*n); dc = mix(dc, vec3(.012), rw*.6); dc = mix(dc, vec3(.03,.05,.02), smoothstep(.62,.85, fbm(vUvX*.8+vId))*.5); dc = mix(dc, dc*.7, uWet);`,
    roughf: 'roughnessFactor = mix(roughnessFactor, .3, uWet);', late: 'outgoingLight = gbShade(outgoingLight, fr, .5);' });
  const H = RV.H, cx = RV.cx, spots = [], r = M.rng(9090);
  for (const sd of [-1, 1]) for (let z = -108 - r() * 6; z > -360; z -= 10.5 + r() * 5) { if (r() < .12) continue; const dz = .0036 * (z + 100), tang = z < -100 ? Math.atan(dz) : 0; spots.push([cx(z) + sd * (24.5 + r() * 2.5), z, sd > 0 ? -Math.PI / 2 : Math.PI / 2, .9 + r() * .3, 1 + (r() < .3 ? .45 : 0)]);
    if (r() < .7) spots.push([cx(z) + sd * (38 + r() * 6), z + (r() - .5) * 4, (sd > 0 ? -Math.PI / 2 : Math.PI / 2) + (r() - .5) * .2, .85 + r() * .3, 1]); }
  for (let c = 0; c < 9; c++) { const cz = -200 - r() * 520, cxx = cx(cz) + (r() < .5 ? -1 : 1) * (70 + r() * 220), nn = 3 + Math.floor(r() * 6), ang = r() * TAU; for (let i = 0; i < nn; i++) spots.push([cxx + (r() - .5) * 40, cz + (r() - .5) * 30, ang + Math.floor(r() * 4) * Math.PI / 2, .85 + r() * .35, 1 + (r() < .2 ? .4 : 0)]); }
  const nH = spots.length, wm = new THREE.InstancedMesh(wallG, wallM, nH), rm = new THREE.InstancedMesh(roofG, roofM, nH);
  spots.forEach(([x, z, a, s, hy], i) => { const y = Math.min(H(x - 3, z - 3), H(x + 3, z + 3), H(x, z)) - .05; O.position.set(x, y, z); O.rotation.set(0, a, 0); O.scale.set(s, s * hy, s); O.updateMatrix(); wm.setMatrixAt(i, O.matrix); rm.setMatrixAt(i, O.matrix); });
  for (const m of [wm, rm]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; sc.add(m); } RV.houses = spots;

  // 树：干 + 几团叶冠（村边、田埂、远处），按 M.hash 大小、朝向、颜色都不同
  const treeG = (() => { const gs = [], col = []; const push = (g, c) => { const q = g.index ? g.toNonIndexed() : g; gs.push(q); for (let i = 0; i < q.attributes.position.count; i++) { const v = M.hash(i, 77); col.push(c[0] * (.75 + .5 * v), c[1] * (.75 + .5 * v), c[2] * (.75 + .5 * v)); } };
    push(new THREE.CylinderGeometry(.12, .3, 4.5, 6).translate(0, 2.0, 0), [.10, .07, .045]);
    [[0, 4.6, 0, 2.3], [1.1, 4.0, .5, 1.7], [-1.0, 4.2, -.4, 1.8], [.2, 5.8, -.2, 1.5], [-.4, 3.5, .9, 1.4]].forEach(([x, y, z, rr], k) => { const b = new THREE.IcosahedronGeometry(rr, 2), p = b.attributes.position; for (let i = 0; i < p.count; i++) { const a = .78 + .4 * M.hash(Math.round(p.getX(i) * 50) + k * 7, Math.round(p.getZ(i) * 50 + p.getY(i) * 31)); p.setXYZ(i, p.getX(i) * a, p.getY(i) * .8 * a, p.getZ(i) * a); } b.translate(x, y, z); push(b, [.035, .085 + .015 * k, .03]); });
    const g = merge(gs); g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g; })();
  const treeM = X.mat({ vc: true, rough: .9, key: 'rvTree', u: RV.u, decl: 'uniform float uWet;' + RV.GL, vary: 'varying float vId;', vert: 'vId = float(gl_InstanceID); transformed.x += sin(uT*1.1*uWind + vId)*.04*max(position.y-2.,0.)*uWind;', rim: 0,
    color: 'float h = h2(vec2(vId, 3.)); dc *= mix(vec3(1.), vec3(1.25,1.05,.7), h*.6) * (.8 + .4*vn(vWP.xy*1.3+vWP.z)); dc = mix(dc, dc*.75, uWet);', late: 'outgoingLight = gbShade(outgoingLight, fr, .8);' });
  { const pts = []; for (const [x, z] of spots) { const k = 1 + Math.floor(r() * 3); for (let i = 0; i < k; i++) { const a = r() * TAU, d = 7 + r() * 9, tx = x + Math.cos(a) * d, tz = z + Math.sin(a) * d; if (Math.abs(tx - cx(tz)) > 19.5 && H(tx, tz) > .8) pts.push([tx, tz]); } }
    for (let i = 0; i < 500; i++) { const z = -100 - Math.pow(r(), .8) * 900, sd = r() < .5 ? -1 : 1, x = cx(z) + sd * (60 + r() * 520); if (RV.plot(x, z).e < 2.5 || r() < .5) pts.push([x, z]); }
    for (let i = 0; i < 60; i++) { const z = -30 - r() * 70, sd = r() < .5 ? -1 : 1; pts.push([sd * (60 + r() * 220), z]); }
    const tm = new THREE.InstancedMesh(treeG, treeM, pts.length); pts.forEach(([x, z], i) => { const s = .8 + .7 * r(); O.position.set(x, H(x, z) - .2, z); O.rotation.set(0, r() * TAU, 0); O.scale.set(s, s * (.8 + .5 * r()), s); O.updateMatrix(); tm.setMatrixAt(i, O.matrix); });
    tm.castShadow = tm.receiveShadow = true; tm.frustumCulled = false; sc.add(tm); }

  // 麦子（近岸几块麦田）和堤上的草：一丛几根，风里成片起伏（麦浪）
  // 麦浪每秒走 3.5 米（.7/.2，地面着色器同一个公式）：原来 10 米/秒，和航拍镜头同向时像贴在镜头上一起走
  const tuft = (nb, hgt, ear) => { const P = [], N = [], UV = [], I = [];
    for (let b = 0; b < nb; b++) { const a = M.hash(b, 31) * TAU, rr = .05 * M.hash(b, 32), lean = (M.hash(b, 33) - .5) * .35, h = hgt * (.8 + .35 * M.hash(b, 34)), w = ear ? .017 : .012, bx = Math.cos(a) * rr, bz = Math.sin(a) * rr, sx = -Math.sin(a), sz = Math.cos(a), nx = Math.cos(a) * .32, ny = .92, nz = Math.sin(a) * .32, o = P.length / 3;
      for (let k = 0; k <= 3; k++) { const v = k / 3, ww = w * (1 - v * (ear ? .3 : .9)); P.push(bx + Math.cos(a) * lean * v * v * h - sx * ww, h * v, bz + Math.sin(a) * lean * v * v * h - sz * ww, bx + Math.cos(a) * lean * v * v * h + sx * ww, h * v, bz + Math.sin(a) * lean * v * v * h + sz * ww); N.push(nx, ny, nz, nx, ny, nz); UV.push(0, v, 1, v); }
      for (let k = 0; k < 3; k++) { const q = o + k * 2; I.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
      if (ear) { const tx = bx + Math.cos(a) * lean * h, tz = bz + Math.sin(a) * lean * h, o2 = P.length / 3; for (let k = 0; k <= 4; k++) { const v = k / 4, ww = .016 * Math.sin(Math.PI * Math.pow(v, .8)); P.push(tx - sx * ww, h + .09 * v, tz - sz * ww, tx + sx * ww, h + .09 * v, tz + sz * ww); N.push(nx, ny, nz, nx, ny, nz); UV.push(0, 2, 1, 2); }
        for (let k = 0; k < 4; k++) { const q = o2 + k * 2; I.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); } } }
    return geo(P, N, UV, I); };
  const tuftM = (key, c0, c1) => X.mat({ side: THREE.DoubleSide, rough: .8, key, u: RV.u, decl: 'uniform vec2 uWD; uniform float uWheat, uWet; uniform vec3 uWheatC; uniform vec4 uCut, uGust;' + RV.GL, vary: 'varying float vId, vV;', rim: 0,
    vert: `vId = float(gl_InstanceID); vV = uv.y; vec3 ip = instanceMatrix[3].xyz; float wv = .5 + .5*sin(dot(ip.xz, uWD)*.2 - uT*.7 + fbm(ip.xz*.03)*5.); float h = clamp(position.y, 0., 2.);
      vec3 wl = transpose(mat3(instanceMatrix))*vec3(uWD.x, 0., uWD.y); transformed += wl*h*h*(.10 + .22*wv*uWheat + .04*sin(uT*2.6 + vId))*uWind; transformed.y -= h*h*.05*wv*uWheat*uWind;
      float gs = uGust.w*exp(-pow((dot(ip.xz, uGust.xy) - uGust.z)/7., 2.)); transformed += wl*h*h*gs*.75; transformed.y -= h*h*gs*.3;   // 一阵风压过麦浪
      float cut = step(uCut.x, ip.x)*step(ip.x, uCut.z)*step(uCut.y, ip.z)*step(ip.z, uCut.w); transformed = mix(transformed, vec3(transformed.x*.4, min(transformed.y, .1), transformed.z*.4), cut);   // 割过的只剩麦茬`,
    color: `float k = h2(vec2(vId, 4.)); dc = mix(${c0}, ${c1}, clamp(vV*.7 + k*.4, 0., 1.)); if (vV > 1.5) dc = ${c1}*1.15; dc = mix(dc, dc*.7, uWet);`,
    late: '{ vec3 Vd = normalize(vWP - cameraPosition); outgoingLight += diffuseColor.rgb*uSunCol*pow(max(dot(Vd, uSunDir), 0.), 5.)*uTrans*.6; outgoingLight = gbShade(outgoingLight, fr, .3); }' });
  { const pts = []; for (let i = 0; pts.length < 56000 && i < 650000; i++) { const z = 20 - Math.pow(r(), 1.15) * 260, sd = r() < .5 ? -1 : 1, d = 20.3 + Math.pow(r(), 1.35) * 105, x = cx(z) + sd * d; const p = RV.plot(x, z); if (p.k < .5 && p.e > .45 && RV.vill(x, z) < .1 && Math.hypot(x - RV.P.pome.x, z - RV.P.pome.z) > 5) pts.push([x, z, d]); }   // 石榴树周围留 5 米空地：树种在麦田边上，麦子贴着树干长，看着和树在一个平面上
    const wmM = new THREE.InstancedMesh(tuft(7, .95, true), tuftM('rvWheat', 'uWheatC*vec3(.62,.6,.42)', 'uWheatC'), pts.length);
    pts.forEach(([x, z, d], i) => { const fade = (1 - .75 * M.smooth(55, 115, d)) * (1 - .70 * M.smooth(-145, -225, z)), s = (.85 + .3 * r()) * fade; O.position.set(x, H(x, z) - .05, z); O.rotation.set(0, r() * TAU, 0); O.scale.set(s, s, s); O.updateMatrix(); wmM.setMatrixAt(i, O.matrix); });
    wmM.frustumCulled = false; wmM.receiveShadow = true; sc.add(wmM); RV.wheat = wmM; }
  { const pts = []; for (let i = 0; pts.length < 30000 && i < 300000; i++) { const z = 25 - r() * 160, sd = r() < .5 ? -1 : 1, x = sd * (15.2 + r() * 4.6), d = Math.abs(x); if (Math.abs(d - 17.3) < .8 && r() < .85) continue; if (z > -6 && z < -2 && sd < 0 && d < 16.2) continue; if (Math.abs(z + 72) < 3) continue; pts.push([x, z]); }
    const gm = new THREE.InstancedMesh(tuft(9, .32, false), tuftM('rvGrass', 'vec3(.02,.045,.012)', 'vec3(.08,.15,.035)'), pts.length);
    pts.forEach(([x, z], i) => { const s = .6 + .8 * r(); O.position.set(x, H(x, z) - .03, z); O.rotation.set(0, r() * TAU, 0); O.scale.set(s, s * (.7 + .6 * r()), s); O.updateMatrix(); gm.setMatrixAt(i, O.matrix); });
    gm.frustumCulled = false; gm.receiveShadow = true; sc.add(gm); }

  // 远山：江南水墨青绿叠嶂（柔和山形 + 坡向明暗 + 克制矿石青绿，不再刺眼）
  const mtM = X.mat({ side: THREE.DoubleSide, rough: .95, key: 'rvMount', u: RV.u, decl: 'uniform float uWet;' + RV.GL, vary: 'varying vec3 vNw;', vert: 'vNw = normalize(mat3(modelMatrix)*normal);', rim: 0,
    color: `float v = vUvX.y; float n = fbm(vec2(vUvX.x*32., v*3.)); float rel = .74 + .38*max(dot(normalize(vNw), uSunDir), 0.);
      float st = fbm(vec2(vUvX.x*260. + n*4., v*7.)); float st2 = vn(vec2(vUvX.x*1100., v*26.));
      vec3 zhe = vec3(.22,.14,.075), lv = vec3(.048,.115,.092), qing = vec3(.022,.078,.20);
      dc = mix(zhe, lv, smoothstep(.05,.40, v + (n-.5)*.28)); dc = mix(dc, qing, smoothstep(.42,.92, v + (n-.5)*.36));
      float a1 = 1. - smoothstep(.25, .9, fwidth(vUvX.x*260.)), a2 = 1. - smoothstep(.25, .9, fwidth(vUvX.x*1100.)), a3 = 1. - smoothstep(.25, .9, fwidth(vUvX.x*2200.));
      dc *= rel * (.82 + .24*mix(.5, smoothstep(.3,.72,st), a1) + .05*(st2-.5)*a2);
      float dot_ = step(.82, h2(floor(vec2(vUvX.x*2200., v*80.))))*smoothstep(.15,.6,v)*smoothstep(1.,.85,v)*a3; dc = mix(dc, vec3(.015,.038,.024), dot_*.65);
      dc = mix(dc, mix(uHor, vec3(.25,.28,.30), .35), smoothstep(.22, .0, v)*.45);`,
    late: 'outgoingLight = gbShade(outgoingLight, fr, .5);' });
  const ridge = (R0, h, seed, K = 26, seg = 1400) => { const Pn = [], Un = [], In = []; const hh = (a) => { const c = Math.cos(a), s = Math.sin(a), crest = .5 + .5 * Math.cos(c * 9.5 + seed + 2.2 * X.n2(c * 4.5, s * 4.5 + seed)), f = X.fbm(c * 3.2 + seed, s * 3.2 + seed * 2, 5); return h * (.22 + 1.05 * Math.pow(f, 1.45) * 1.55 + .42 * crest * f + .04 * (X.fbm(c * 24 + seed, s * 24, 3) - .5)); };
    const at = (a, v) => { const c = Math.cos(a), s = Math.sin(a), jag = (X.fbm(c * 18 + seed, s * 18 + v * 4, 3) - .5) * h * .16 * (1 - v * .6), rr = R0 + v * h * .55 + jag; return [c * rr, hh(a) * Math.pow(v, 1.2) + (X.fbm(c * 42 + seed, s * 42 + v * 6, 2) - .5) * h * .03, s * rr]; };
    for (let i = 0; i <= seg; i++) { const a = i / seg * TAU; for (let j = 0; j <= K; j++) { const v = j / K; Pn.push(...at(a, v)); Un.push(a, v); } }
    for (let i = 0; i < seg; i++) for (let j = 0; j < K; j++) { const a = i * (K + 1) + j; In.push(a, a + 1, a + K + 1, a + 1, a + K + 2, a + K + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Pn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Un, 2)); g.setIndex(In); g.computeVertexNormals(); const m = new THREE.Mesh(g, mtM); m.frustumCulled = false; m.position.z = -250; sc.add(m); m.at = at; return m; };
  RV.mounts = [ridge(950, 95, 3.1), ridge(1550, 250, 7.7), ridge(2700, 560, 12.3)];
  RV.mounts[0].position.y = -4;

  // 山腰寺院和塔：台基、红墙大殿（歇山顶）、配殿、院墙、七层八角塔（每层出檐）、塔刹
  const roof = (n, R0, hgt, flare) => { const rows = 12, seg = n * 8, P = [], I = [], Uv = []; for (let i = 0; i <= rows; i++) { const t = i / rows, rad = R0 * (1 - t) + .1, y = hgt * Math.pow(t, 1.7); for (let j = 0; j <= seg; j++) { const a = j / seg * TAU + Math.PI / n, f = (j / seg * n) % 1, c = Math.abs(f - .5) * 2, ap = Math.cos(Math.PI / n) / Math.cos((f - .5) * TAU / n), corner = Math.pow(c, 5); P.push(Math.cos(a) * rad * ap * (1 + corner * .08 * (1 - t)), y + corner * flare * Math.pow(1 - t, 2.2), Math.sin(a) * rad * ap * (1 + corner * .08 * (1 - t))); Uv.push(j / seg * n * 9, t * 6); } }
    for (let i = 0; i < rows; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j; I.push(a, a + seg + 1, a + 1, a + 1, a + seg + 1, a + seg + 2); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(Uv, 2)); g.setIndex(I); g.computeVertexNormals(); return g; };
  RV.roof = roof;
  const redM = X.mat({ rough: .7, key: 'rvRed', u: houseU, decl: 'uniform float uWin;' + RV.GL, rim: 0, color: 'dc = mix(vec3(.30,.04,.025), vec3(.42,.07,.035), vn(vWP.xy*vec2(3.,.5)+vWP.z*3.));', emis: 'em = vec3(2.,1.,.3)*uWin*step(.82, h2(floor(vWP.xz*.5)+floor(vWP.y*.7)))*step(1.5, mod(vWP.y, 3.6))*.5;', late: 'outgoingLight = gbShade(outgoingLight, fr, .5);' });
  const tileM = X.mat({ rough: .6, key: 'rvTile', side: THREE.DoubleSide, decl: RV.GL, rim: 0, color: 'float tl = abs(fract(vUvX.x)-.5)*2.; dc = mix(vec3(.02,.03,.035), vec3(.07,.09,.09), smoothstep(.1,.8,tl))*(.8+.4*vn(vUvX*vec2(3.,9.)));', late: 'outgoingLight = gbShade(outgoingLight, fr, .5);' });
  const stM = X.mat({ rough: .9, key: 'rvTStone', decl: RV.GL, rim: 0, color: 'dc = mix(vec3(.16,.15,.13), vec3(.30,.28,.24), fbm(vWP.xz*.4+vWP.y*.3));', late: 'outgoingLight = gbShade(outgoingLight, fr, .5);' });
  const goldM = X.mat({ rough: .3, metal: .9, c: 0xd8a24a, key: 'rvGold', emis: 'em = vec3(.10,.06,.015);' });
  { const mt = RV.mounts[1], a = -Math.PI / 2 - .17, p = mt.at(a, .32), base = V(p[0], p[1] - 4, p[2] - 250), g = new THREE.Group(), add = (geo, m, x = 0, y = 0, z = 0) => { const k = new THREE.Mesh(geo, m); k.position.set(x, y, z); k.castShadow = k.receiveShadow = true; g.add(k); return k; };
    add(new THREE.BoxGeometry(70, 10, 46), stM, 0, 1, 0);
    add(new THREE.BoxGeometry(24, 8, 13), redM, 0, 10, -4); add(roof(4, 17, 7, 1.6), tileM, 0, 14, -4).scale.set(1, 1, .62); add(roof(4, 12, 4, 1.2), tileM, 0, 19, -4).scale.set(1, 1, .5);
    for (const sx of [-1, 1]) { add(new THREE.BoxGeometry(10, 6, 9), redM, sx * 22, 9, 6); add(roof(4, 9, 4, 1.0), tileM, sx * 22, 12, 6).scale.set(1, 1, .72); }
    for (const [w_, d_, x_, z_] of [[70, 1, 0, 23], [70, 1, 0, -23], [1, 46, 35, 0], [1, 46, -35, 0]]) add(new THREE.BoxGeometry(w_, 3.4, d_), redM, x_, 7.5, z_);
    const pg = new THREE.Group(); let y = 6, R = 5.2; for (let i = 0; i < 7; i++) { const hgt = 4.6 - .25 * i; const b = new THREE.Mesh(new THREE.CylinderGeometry(R * .92, R, hgt, 8), i % 2 ? stM : redM); b.position.y = y + hgt / 2; pg.add(b); const rf = new THREE.Mesh(roof(8, R + 1.9, 1.5, .8), tileM); rf.position.y = y + hgt - .2; pg.add(rf); y += hgt + .3; R *= .9; }
    const sp = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [.9, 0], [.5, .8], [1.0, 1.4], [.4, 2.2], [.6, 3.0], [.25, 3.8], [.35, 4.6], [.12, 5.6], [0, 7.6]].map(([a, b]) => new THREE.Vector2(a, b)), 16), goldM); sp.position.y = y; pg.add(sp);
    pg.position.set(-48, 0, 10); pg.children.forEach(c => { c.castShadow = c.receiveShadow = true; }); g.add(pg);
    g.position.copy(base); g.lookAt(0, base.y, 0); sc.add(g); RV.P.temple = base.clone(); RV.P.pagoda = base.clone().add(V(-48, 0, 10)); RV.temple = g; }
});

// ---------- mood：天色、光、水色、雾、后期 ----------
RV.MOODS = {
  night: { pal: { zen: [.003, .016, .052], hor: [.022, .058, .105], gnd: [.008, .02, .035], sun: [.52, .60, .78], fog: [.024, .058, .100], cl: [.36, .46, .60], cs: [.020, .042, .075], amb: [.065, .10, .155], haze: .25, stars: .8, moon: 1, int: 1.1, sunE: 14, sunA: 8.4 },
    o: { full: true, moonR: .030, moonB: 1.5, milky: .5, fogD: .0011, fogH: .006, wind: .45 }, trans: .25, water: [.004, .022, .048], line: [.10, .15, .21], glit: 1, win: 1, wheat: .3, wheatC: [.30, .22, .08], rain: 0, wet: 0,
    mist: { y0: -1.5, y1: 2.4, cov: .38, den: .45, scale: .014, fog: .001, far: 420 }, post: { exp: 1.2, sat: 1.08, con: 1.08, bloom: .45, edge: .5, edgeFar: 4000, ao: .6, aoR: .5, rays: .08, thr: .8 } },
  sunset: { pal: { zen: [.04, .05, .17], hor: [1.50, .42, .10], gnd: [.30, .14, .08], sun: [3.2, 1.5, .38], fog: [.62, .28, .14], cl: [1.3, .66, .36], cs: [.20, .12, .20], amb: [.28, .19, .21], haze: .6, stars: 0, moon: 0, int: 2.6, sunE: 8, sunA: 25 },
    o: { fogD: .00055, fogH: .010, wind: 1, sunSize: .03 }, water: [.05, .04, .045], line: [.55, .36, .20], glit: 1, win: .15, wheat: 1, wheatC: [.75, .50, .12], rain: 0, wet: 0,
    trans: .9, mist: null, post: { exp: 1.0, sat: 1.2, con: 1.08, bloom: .7, edge: .5, edgeFar: 4000, ao: .65, aoR: .5, rays: .55, thr: 1.0 } },
  rain: { pal: { zen: [.10, .16, .17], hor: [.38, .48, .45], gnd: [.10, .14, .12], sun: [.55, .62, .60], fog: [.30, .40, .38], cl: [.55, .62, .62], cs: [.18, .24, .25], amb: [.26, .33, .32], haze: .3, stars: 0, moon: 0, int: .9, sunE: 40, sunA: 30 },
    o: { fogD: .0035, fogH: .01, wind: .7, shadow: false }, water: [.04, .07, .065], line: [.40, .50, .48], glit: .3, win: .3, wheat: .2, wheatC: [.30, .42, .14], rain: 1, wet: 1,
    mist: { y0: -1, y1: 6, cov: .45, den: .35, scale: .02, fog: .004, far: 600 }, post: { exp: 1.05, sat: .95, con: 1.02, bloom: .4, edge: .45, edgeFar: 4000, ao: .6, aoR: .5, rays: 0, thr: 1.2 } },
  dawn: { pal: { zen: [.18, .36, .50], hor: [.80, .82, .74], gnd: [.30, .34, .30], sun: [1.7, 1.35, 1.0], fog: [.62, .70, .72], cl: [1.1, 1.05, .95], cs: [.40, .48, .52], amb: [.36, .42, .46], haze: .6, stars: 0, moon: 0, int: 2.0, sunE: 7, sunA: 55 },
    o: { fogD: .0022, fogH: .015, wind: .3, sunSize: .03 }, water: [.05, .09, .10], line: [.60, .70, .74], glit: .7, win: 0, wheat: .4, wheatC: [.45, .50, .20], rain: 0, wet: .2,
    mist: { y0: -1, y1: 4.5, cov: .50, den: .45, scale: .03, fog: .003, far: 600 }, post: { exp: 1.0, sat: 1.0, con: 1.0, bloom: .5, edge: .42, edgeFar: 4000, ao: .55, aoR: .5, rays: .4, thr: 1.1 } },
};
// 两个 mood 之间插值：目标是 0 也要插（以前 !b 把 0 当成没有）；雾一边有一边没有（null）就把没有的那边当成浓度 0 的同一团雾
const fog0 = (m) => ({ ...m, den: 0, cov: 0 });
const mixO = (a, b, k) => { if (b === undefined || k <= 0) return a; if (k >= 1 && b !== null) return b;
  if (a && b === null && typeof a === 'object' && 'den' in a) b = fog0(a); if (b && a === null && typeof b === 'object' && 'den' in b) a = fog0(b);
  if (a == null || b == null) return k < .5 ? a : b; if (typeof a === 'number' || Array.isArray(a)) return MZ.X.mix(a, b, k); const o = {}; for (const n in a) o[n] = n in b ? mixO(a[n], b[n], k) : a[n]; for (const n in b) if (!(n in o)) o[n] = b[n]; return o; };
RV.cam = (pos, look, fov = 40) => { const c = RV.w.cam; c.position.set(...pos); c.up.set(0, 1, 0); c.lookAt(...look); c.fov = fov; c.aspect = 16 / 9; c.updateProjectionMatrix(); c.updateMatrixWorld(); };
// lamps：[{ x, y, z, k }]（最多 4 盏给水面打暖光、涟漪；主角灯另由 MZ.river.hero 自己画）
RV.set = (mood, o = {}) => {
  const X = MZ.X, w = RV.w, M = X.M, a = typeof mood === 'string' ? RV.MOODS[mood] : mood, b = o.to ? (typeof o.to === 'string' ? RV.MOODS[o.to] : o.to) : null, m = mixO(a, b, o.k || 0), t = o.t ?? 0;
  X.light(w, m.pal, { ...m.o, focus: X.V3(-4, 2, -30), shadowR: 60 });
  const u = RV.u, wu = RV.wu; u.uWin.value = m.win; u.uWet.value = m.wet; u.uWheat.value = m.wheat; u.uWheatC.value.set(...m.wheatC); u.uRainK.value = m.rain; u.uWD.value.set(1, .25); u.uTrans.value = m.trans ?? .5;
  wu.uWT.value.set(...m.water); wu.uLnC.value.set(...m.line); wu.uGlit.value = m.glit; wu.uRain.value = m.rain;
  const L = o.lamps || []; for (let i = 0; i < 4; i++) { const l = L[i]; wu.uLp.value[i].set(l ? l.x : 0, l ? (l.y ?? .08) : 0, l ? l.z : 0, l ? (l.k ?? 1) : 0); }
  u.uCut.value.set(...(o.cut || [0, 0, -1, -1])); u.uGust.value.set(...(o.gust || [1, 0, 0, 0]));   // 每次都重设：别的镜头不受影响
  (RV.onSet || []).forEach(f => f(m, t, o));
  const mi = m.mist, cl = mi ? { y0: mi.y0, y1: mi.y1, cov: mi.cov, den: mi.den, scale: mi.scale, fog: mi.fog, far: mi.far, wind: [t * .35, t * .06] } : null;
  return { t, lt: t, mirror: { y: 0, mesh: RV.water, hide: RV.hide }, cloud: cl, ...m.post, ...(o.post || {}) };
};

// ---------- 测试镜头：片头那一镜（夜 → 芒种傍晚，证明换 mood 可用）----------
MZ.S.river_test = (ctx, s, M) => {
  const X = MZ.X, lt = s.lt, p = M.ease.inOut2(M.clamp(lt / s.dur, 0, 1));
  const mood = M.bar().n < 7 ? 'night' : 'sunset'; const _dbg = new URLSearchParams(location.search).get('mood');
  RV.cam([-10.8 + .3 * p, .8 + .45 * p, 1.5 - 1.6 * p], [-3.0, 3.4 + .4 * p, -72], 40);
  const lp = MZ.lantern.float(lt, { x: -10.4, z: -3.4, vx: .06, vz: -.14, spin: .30, seed: .41, s: .2 });
  RV.hero.place(lp, lt);
  const ro = RV.set(mood, { t: lt, lamps: [{ x: lp.x, y: .09, z: lp.z, k: lp.k }] });
  X.render(ctx, RV.w, { ...ro, overlay: (c) => MZ.drawFigures && MZ.drawFigures(c, s, M) });
  MZ.finish(ctx);
};
})();
