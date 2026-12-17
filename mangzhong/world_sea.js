// world_sea.js —— 苦海世界（副歌一 bar30–line31）：马远《水图》式卷浪夜海（细线浪纹、浪尖蛤粉、墨 + 深石青）、浪墙、低压乌云（裂缝镶金、后来开洞）、
// 光柱、金莲（三十来米，四层花瓣一层层开、泥金描金、瓣尖胭脂、半透明发光）、一叶小舟、万盏莲灯（lantern3d 实例化）、破水水花。
// 用法（照 world_river.js）：
//   const w = MZ.sea.w;                                      // X.world：{ sc, cam, sun, sky }
//   MZ.sea.cam([x,y,z], [tx,ty,tz], fov)                     // 机位（米；海面 y=0；小舟在原点、船头朝 -z；金莲在 MZ.sea.P.lotus；云底 y=P.cloudY）
//   const ro = MZ.sea.set('storm', { t, to: 'gold', k, st, lotus, crack, beam, hole, field, lamp, spray, dawn, post })   // 返回 X.render 参数
//   MZ.sea.h(x, z)：此刻海面高度（JS 版，和着色器同一套，灯、小舟浮在浪上用）；MZ.sea.petalAt(层, 第几瓣, u, v)：花瓣上一点的世界坐标（她站在瓣上用）
//   MZ.sea.crowd（万盏灯，水面暖光）、MZ.sea.swarm（飞起来的灯）、MZ.sea.pair（来世相碰的两盏）、MZ.sea.hero（她手里那盏）、MZ.sea.boat、MZ.sea.lotus
(() => {
const MZ = window.MZ = window.MZ || {}; MZ.S = MZ.S || {}; MZ.setup = MZ.setup || [];
const SE = MZ.sea = MZ.sea || {};
const f = (v) => (+v).toFixed(5);
SE.P = { boat: [0, 0, 0], lotus: [0, 0, -55], cloudY: 170 };
// 涌浪：方向（度）、波长（米）、振幅（米）；JS、着色器同一套
const WV = [[12, 38, 1.0], [-18, 23, .7], [35, 15, .45], [-40, 9.5, .3], [70, 6.3, .18], [5, 4.1, .12], [-65, 2.7, .07]].map(([a, l, amp], i) => { const r = a * Math.PI / 180, k = 2 * Math.PI / l; return { dx: Math.cos(r), dz: Math.sin(r), k, w: Math.sqrt(9.8 * k) * .7, a: amp, ph: i * 1.7 }; });
SE.ST = { amp: 1, calm: 0, calmR: 0, wall: [16, 0, 3.2, 0], mound: [0, 0, 0, 0], tt: 0 };
const L0 = SE.P.lotus;
const SEAD = /* glsl */`
  uniform float uAmp, uCalm, uCalmR, uBoat; uniform vec4 uLo, uWall, uMound;
  float swell(vec2 p, float t, out float crest){ float s = 0., c = 0., q;
    ${WV.map(v => `q = .5 + .5*sin(${f(v.k)}*dot(p, vec2(${f(v.dx)}, ${f(v.dz)})) - ${f(v.w)}*t + ${f(v.ph)}); s += ${f(v.a)}*(q*q - .375); c += ${f(v.a)}*pow(q, 10.);`).join('\n    ')}
    crest = c; return s; }
  vec3 seaD(vec2 p, out float crest, out float wk){ float t = uT; float rb = length(p), rl = length(p - uLo.xz);
    float env = (.12 + .88*smoothstep(1.6, 7., rb)) * (1. - uCalm*(1. - smoothstep(uCalmR*.7, uCalmR + 1., rl)));
    float h = swell(p, t, crest)*uAmp*env; crest *= uAmp*env;
    float an = atan(p.y, p.x); float va = .78 + .22*sin(an*3. + t*.5) + .12*sin(an*7. - t*.8 + 1.3) + .08*sin(an*13. + t*1.1);
    float hw = uWall.y*va*exp(-pow((rb - uWall.x)/uWall.z, 2.)); wk = hw/max(uWall.y*1.2, .01); h += hw;
    h += uMound.x*exp(-rl*rl/180.) + uMound.z*exp(-pow((rl - uMound.y)/3.5, 2.));
    float rbB = length(vec2(p.x / .72, p.y / 2.30)); h *= 1. - uBoat * (1. - smoothstep(.85, 2.1, rbB));
    vec2 sh = -p/max(rb, .01)*uWall.w*hw*wk*wk;   // 浪墙顶往小舟这边卷
    return vec3(p.x + sh.x, h, p.y + sh.y); }`;
SE.h = (x, z) => {
  const S = SE.ST, t = S.tt, sm = MZ.X.M.smooth; let s = 0;
  for (const v of WV) { const q = .5 + .5 * Math.sin(v.k * (x * v.dx + z * v.dz) - v.w * t + v.ph); s += v.a * (q * q - .375); }
  const rb = Math.hypot(x, z), rl = Math.hypot(x - L0[0], z - L0[2]), an = Math.atan2(z, x);
  const env = (.12 + .88 * sm(1.6, 7, rb)) * (1 - S.calm * (1 - sm(S.calmR * .7, S.calmR + 1, rl)));
  const va = .78 + .22 * Math.sin(an * 3 + t * .5) + .12 * Math.sin(an * 7 - t * .8 + 1.3) + .08 * Math.sin(an * 13 + t * 1.1);
  return s * S.amp * env + S.wall[1] * va * Math.exp(-(((rb - S.wall[0]) / S.wall[2]) ** 2)) + S.mound[0] * Math.exp(-rl * rl / 180) + S.mound[2] * Math.exp(-(((rl - S.mound[1]) / 3.5) ** 2));
};
// 金莲四层花瓣：n 瓣、瓣根半径、瓣根高、长、宽、勺深、往里卷（弧度）、合着时倾角、开到多大（度，往外）
const LAY = [{ n: 10, r0: 4.4, h0: 1.6, len: 16, wid: 5.35, cup: .36, bend: .74, c: -6, o: 83 }, { n: 10, r0: 3.8, h0: 2.4, len: 14.5, wid: 4.85, cup: .42, bend: .75, c: -9, o: 62 },
  { n: 8, r0: 3.1, h0: 3.2, len: 12.5, wid: 4.15, cup: .46, bend: .64, c: -12, o: 42 }, { n: 8, r0: 2.4, h0: 3.9, len: 10, wid: 3.15, cup: .50, bend: .55, c: -15, o: 23 }];   // wid 是半宽
SE.LAY = LAY;
const NVC = 80;
const centerline = (Ly) => { const C = [[0, 0, 0]], TH = [0]; for (let j = 1; j <= NVC; j++) { const th = Ly.bend * ((j - .5) / NVC) ** 2, ds = Ly.len / NVC, q = C[j - 1]; C.push([0, q[1] + Math.cos(th) * ds, q[2] + Math.sin(th) * ds]); TH.push(Ly.bend * (j / NVC) ** 2); } return { C, TH }; };
const petalLocal = (Ly, CL, u, v) => { const j = Math.min(NVC, Math.round(v * NVC)), c = CL.C[j], th = CL.TH[j], w = Ly.wid * Math.pow(Math.sin(Math.PI * Math.pow(Math.max(v, 1e-4), .80)), .76) * (1 - .1 * v), cu = w * (Ly.cup * u * u + .026 * Math.sin(u * 13) * u * u + .06 * Math.exp(-u * u * 35));
  return [u * w, c[1] - Math.sin(th) * cu, c[2] + Math.cos(th) * cu]; };

MZ.X.build.push((X, THREE, M) => {
  const V = X.V3, U = (v) => ({ value: v }), TAU = M.TAU;
  const w = SE.w = X.world(14000), sc = w.sc; w.cam.near = .03; w.cam.far = 14000;
  const u = SE.u = { uAmp: U(1), uCalm: U(0), uCalmR: U(0), uLo: U(new THREE.Vector4(L0[0], 8, L0[2], 0)), uWall: U(new THREE.Vector4(16, 0, 3.2, 0)), uMound: U(new THREE.Vector4()),
    uLp: U(new THREE.Vector4()), uBeam: U(new THREE.Vector4(L0[0], 0, L0[2], 0)), uField: U(new THREE.Vector4(0, 0, 0, 0)), uDawn: U(0), uLit: U(.3), uBoat: U(1) };
  // ---------- 海：以小舟为心的极坐标网格（近密远疏），顶点里算浪，片元里画马远浪纹、蛤粉浪尖、金光、灯海 ----------
  { const NA = 720, NR = 400, b = Math.log(9000 / .6 + 1) / NR, pos = new Float32Array((NR + 1) * (NA + 1) * 3), idx = [];
    for (let i = 0; i <= NR; i++) { const r = .6 * (Math.exp(b * i) - 1); for (let j = 0; j <= NA; j++) { const a = j / NA * TAU, k = (i * (NA + 1) + j) * 3; pos[k] = Math.cos(a) * r; pos[k + 2] = Math.sin(a) * r; } }
    for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, c = a + NA + 1; idx.push(a, c, a + 1, a + 1, c, c + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = X.smat({ side: THREE.DoubleSide, u,
      vs: SEAD + `varying vec3 vWP, vN; varying vec2 vP; varying float vH, vCr, vWl;
        void main(){ vec2 p = (modelMatrix*vec4(position,1.)).xz; float cr, wk, c2, w2; vec3 d = seaD(p, cr, wk); float e = max(.06, length(p)*.004);
          vec3 dx = seaD(p + vec2(e, 0.), c2, w2) - d, dz = seaD(p + vec2(0., e), c2, w2) - d; vN = normalize(cross(dz, dx));
          vWP = d; vP = p; vH = d.y; vCr = cr; vWl = wk; gl_Position = projectionMatrix*viewMatrix*vec4(d, 1.); }`,
      fs: `varying vec3 vWP, vN; varying vec2 vP; varying float vH, vCr, vWl;
        uniform float uAmp, uCalm, uLit, uDawn, uBoat; uniform vec4 uLo, uLp, uBeam, uField, uMound, uWall;
        void main(){
          if (uBoat > .5) { float bs = abs(vWP.z) / 2.1; if (bs < .995 && abs(vWP.x) < .545 * pow(max(0., 1. - pow(bs, 2.6)), .55)) discard; }
          vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
          vec3 Vd = vWP - cameraPosition; float dist = length(Vd); Vd /= dist; vec2 p = vP; float t = uT, A = max(uAmp, .25);
          float near = 1. - smoothstep(20., 260., dist);
          vec2 fn = vec2(sin(p.x*1.7 + p.y*.6 + t*1.3) + .7*sin(p.x*.5 - p.y*2.3 - t*1.1), sin(p.y*1.9 - p.x*.7 + t*1.2) + .6*sin(-p.x*2.6 + p.y*.4 + t*.9))*.13 + vec2(sin(p.x*.83 - p.y*1.31 + t*.7), sin(p.x*1.13 + p.y*.71 - t*.8))*.06;
          vec3 Nn = normalize(N + vec3(fn.x, 0., fn.y)*.22*near);
          float cosv = max(dot(-Vd, Nn), 0.), fres = .02 + .98*pow(1. - cosv, 5.);
          vec3 R = reflect(Vd, Nn); R.y = abs(R.y) + .02; R = normalize(R);
          // 设色：谷里墨、坡上深石青、浪背和浪墙提石青；天亮转天青
          float hn = clamp(vH/(1.5*A)*.5 + .5, 0., 1.);
          vec3 base = mix(vec3(.004,.006,.010), vec3(.010,.042,.095), smoothstep(.2, .8, hn));
          base = mix(base, vec3(.03,.11,.19), smoothstep(.62, 1., hn)*.55 + vWl*.35);
          base = mix(base, vec3(.30,.40,.44), uDawn*.55);
          vec3 c = base*(uAmb*2.2 + .35*uLit)*(.6 + .4*max(Nn.y, 0.));
          c = mix(c, skyBase(R)*.8, clamp(fres, 0., .8)*(1. - .8*smoothstep(.15, .6, vWl)));   // 浪墙陡，别反满天光变成灰布
          c += uSunCol*pow(max(dot(R, uSunDir), 0.), 24.)*.25;
          // 马远浪纹：顺着浪前的等值线，随浪高挤密；近一套细的、远一套粗的，太密就淡；线断续像笔线
          vec2 d0 = vec2(${f(WV[0].dx)}, ${f(WV[0].dz)}), d1 = vec2(-d0.y, d0.x);
          float w1 = vn(p*.035 + vec2(0., t*.03)) - .5, w2 = vn(p*.11 + 7.1 + t*.05) - .5;
          float Ph = dot(p, d0)*.10 + w1*2.4 + w2*.7 + vH/A*.95*(1. - .6*vWl) + vWl*(1.4 + .7*sin(atan(p.y, p.x)*26. + vWP.y*.4 - t*.8)) + (vn(p*.45 + t*.1) - .5)*.9 + .36*sin(dot(p, d1)*.21 + w1*7. + t*.4)*(.55 + .45*sin(dot(p, d1)*.04 + w2*4. + 1.3));
          float Lv = Ph*2.6, fw = fwidth(Lv), id = floor(Lv + .5), dl = abs(Lv - id);
          float ln = (1. - smoothstep(fw*.5, fw*1.5 + .015, dl))*(1. - smoothstep(.12, .4, fw))*smoothstep(.25, .6, vn(vec2(dot(p, d1)*.08 + id*3.7, id*1.3)));
          float Lv2 = Ph*.7, fw2 = fwidth(Lv2), id2 = floor(Lv2 + .5), dl2 = abs(Lv2 - id2);
          float ln2 = (1. - smoothstep(fw2*.5, fw2*1.5 + .01, dl2))*smoothstep(.08, .3, fw)*(1. - smoothstep(.15, .45, fw2))*smoothstep(.3, .6, vn(vec2(dot(p, d1)*.02 + id2*2.3, id2)));
          float LL = max(ln, ln2*.7) * (.55 + .45*vn(p*.35));
          vec3 lc = mix(vec3(.12,.19,.24), vec3(.44,.50,.54), smoothstep(.55, .95, hn))*(.45 + .9*uLit);
          c = mix(c, lc, LL*.34);
          // 浪尖蛤粉：碎花泡沫与风拉泡沫丝，打破硬白边缘
          float an = atan(p.y, p.x), streak = vn(vec2(dot(p, d1)*1.2, dot(p, d0)*5.) + t*.3);
          float lace = smoothstep(.34, .76, fbm(p*.85 + t*.18) * vn(p*2.6 - t*.32));
          float foam = smoothstep(.38, .84, vCr/(A*1.25) + (streak - .5)*.4)*(.42 + .58*lace)*(.4 + .6*near);
          float wt = smoothstep(.5, .9, vWl)*smoothstep(.66, .93, vWP.y/max(uWall.y, .5))*(.35 + .65*lace);
          float wf = smoothstep(.25, .7, vWl)*smoothstep(.55, .88, fbm(vec2(an*20., vWP.y*.15 + t*.6)))*.16;
          foam *= 1. - .82*smoothstep(.25, .7, vWl);
          foam = clamp(max(foam, max(wt, wf)), 0., 1.);
          c = mix(c, vec3(.81,.78,.67)*(.16 + .52*uLit), foam*.78);
          // 浪尖薄处的青碧透光，背浪被风扯成竖丝，沿实际波面的高度走。
          float storm = smoothstep(.45,1.1,uAmp)*(1.-uCalm);
          float fringe = smoothstep(.12,.86,vWl);
          vec2 fold = vec2(32.*sin(an),32.*cos(an)) + vWP.y*.16 + t*.35;
          float stria = fbm(fold + .55*fbm(fold*2.));
          // 沿浪面贴合的碎沫和细流，向浪谷渐隐。用三维噪声绕过极角接缝。
          vec3 flow = vec3(p.x*1.6,vWP.y*.68+t*1.45,p.y*1.6);
          float froth = fbm3(flow + 1.8*stria);
          float rip = fbm3(flow*3.3 + froth*2.4);
          float cap = smoothstep(.32,.94,vWl)*smoothstep(.29,.74,froth+.36*(rip-.5));
          float spray = smoothstep(.43,.73,froth+.27*rip-.12)*fringe;
          c += vec3(.24,.54,.62)*storm*(.52*cap+spray*.18);
          c += vec3(.41,.63,.70)*storm*cap*smoothstep(.54,.80,rip);
          c += storm*(vec3(.009,.098,.145)*hn*hn*(.16+.84*near)
             + fringe*vec3(.012,.24,.31)*(.12+.88*stria*stria)
             + vec3(.32,.66,.72)*foam*(.15+.85*fringe));
          // 金莲的光：照亮浪背、海面上一条金路、近处浪纹描金
          vec3 gold = vec3(1.5,.95,.38); vec3 Ld = uLo.xyz - vWP; float ld = length(Ld); Ld /= ld; float gk = uLo.w;
          c += gold*gk*(max(dot(Nn, Ld), 0.)*1.3/(1. + ld*ld/350.) + pow(max(dot(R, Ld), 0.), 40.)*2.2/(1. + ld/120.));
          c = mix(c, gold*(.6 + .6*hn), LL*gk*clamp(30./(ld + 5.), 0., 1.)*.6);
          c += gold*foam*gk*.4/(1. + ld*ld/1600.);
          // 光柱落点
          float bd = length(vWP.xz - uBeam.xz); c += gold*uBeam.w*(exp(-bd*bd/60.)*1.2 + LL*exp(-bd*bd/300.)*1.5 + foam*exp(-bd*bd/200.));
          // 她手里那盏灯
          vec3 Lq = uLp.xyz - vWP; float lq = length(Lq); Lq /= lq;
          c += vec3(1.,.55,.2)*uLp.w*(max(dot(Nn, Lq), 0.)*.3/(1. + lq*lq*.5) + pow(max(dot(R, Lq), 0.), 60.)*1.4/(1. + lq*lq*.06) + LL*.35/(1. + lq*lq*.25) + foam*.3/(1. + lq*lq*.3) + .012*exp(-lq/5.));
          // 金莲破水：涌开的白沫圈
          float rl = length(vWP.xz - uLo.xz);
          c = mix(c, vec3(.85,.8,.66)*(.3 + .5*uLit) + gold*gk*.3, clamp(uMound.w*exp(-pow((rl - uMound.y)/2.4, 2.))*(.45 + .55*vn(p*.8 + t)), 0., 1.));
          c = aerial(c, vWP);
          // 灯海（远处一盏盏的灯点 + 一层暖光；近处的灯是实例化的 3D 灯）：x 点亮半径，y 亮度，z 旋臂，w 旋转
          vec2 q = vWP.xz - uLo.xz; float r = length(q), aq = atan(q.y, q.x);
          float arm = pow(.5 + .5*cos(6.*(aq - uField.w) - 2.6*log(r/20. + 1.)), 3.), armK = mix(1., arm*1.7, uField.z);
          float lit = smoothstep(uField.x, uField.x - 120., r)*uField.y;
          vec2 g = vWP.xz/5., gi = floor(g), gf = fract(g) - .5; float hs = h2(gi + 31.); vec2 go = (vec2(h2(gi + 3.), h2(gi + 9.)) - .5)*.6;
          float dd = length(gf - go)*5., px = max(fwidth(vWP.x), fwidth(vWP.z)), rad = max(.3, px*1.1);
          float dt = smoothstep(rad, 0., dd)*step(.45, hs)*smoothstep(650., 950., r)*min(1., .5/rad + .35);
          c += vec3(1.,.58,.2)*lit*armK*(dt*1.6 + .03);
          gl_FragColor = vec4(c, 1.); }` });
    const sea = SE.sea = new THREE.Mesh(g, m); sea.frustumCulled = false; sc.add(sea); }

  // ---------- 乌云底：一层低压的云（墨色，薄处透月白；勾云细线）；裂缝镶金、缝里透金光；后来以金莲为心开洞 ----------
  SE.cu = { uCk: U(new THREE.Vector4(0, 0, .25, 0)) };
  { const m = X.smat({ side: THREE.DoubleSide, transparent: true, depthWrite: false, u: { ...u, ...SE.cu },
      fs: `varying vec2 vUv; varying vec3 vWP; uniform vec4 uCk, uLo; uniform float uLit, uDawn;
        void main(){ vec2 p = vWP.xz; float t = uT; vec2 q = p*.0045 + vec2(t*.012, t*.004);
          float d = fbm(q) + .55*fbm(q*2.7 + 3.1) - .75 + uCk.z;
          vec2 c0 = p - uLo.xz; float along = c0.x, across = c0.y + (vn(vec2(along*.012, 1.)) - .5)*60. + (vn(vec2(along*.05, 4.)) - .5)*14.;
          float wd = uCk.x*(10. + 14.*vn(vec2(along*.02, 9.)))*(1. - smoothstep(150., 520., abs(along)));
          float gap = (1. - smoothstep(wd*.55, wd + 1., abs(across)))*step(.001, uCk.x);
          float rr = length(c0) + (fbm(p*.01) - .5)*uCk.y*.5, hole = (1. - smoothstep(uCk.y*.75, uCk.y + 1., rr))*step(1., uCk.y);
          float dens = clamp(d*2.4, 0., 1.)*(1. - gap)*(1. - hole);
          float edge = exp(-pow((abs(across) - wd)/(10. + wd*.6), 2.))*uCk.x*step(.001, wd) + exp(-pow((rr - uCk.y)/(25. + uCk.y*.15), 2.))*step(1., uCk.y)*.7;
          bool below = cameraPosition.y < vWP.y;
          vec3 dark = vec3(.006,.009,.016)*(1. + 3.*uLit), lite = vec3(.10,.13,.18)*(.6 + .8*uLit);
          vec3 col = below ? mix(dark, lite*.6, (1. - smoothstep(.2, .9, dens))*.6) : mix(lite*.55, lite*1.5, smoothstep(.3, 1., dens));
          float lv = d*7., fwl = fwidth(lv); float cl = (1. - smoothstep(fwl*.6, fwl*1.6 + .01, abs(fract(lv) - .5)))*(1. - smoothstep(.1, .4, fwl));
          col = mix(col, lite*1.5, cl*.35*dens);
          col = mix(col, uHor*1.1 + uSunCol*.15, uDawn*.8);
          vec3 gold = vec3(1.6,1.0,.42);
          col += gold*edge*1.6*(1. - uDawn);
          float a = max(dens, edge*.85*(1. - gap)*(1. - hole));
          vec3 cg = vec3(2.4,1.7,.8)*(1. + 1.5*(1. - smoothstep(0., wd*.6 + .1, abs(across))));
          col = mix(col, cg, gap*uCk.x); a = max(a, gap*uCk.x*.95);
          float dist = length(vWP - cameraPosition); float fa = smoothstep(1800., 7000., dist); col = mix(col, uHor, fa*.85); a *= 1. - smoothstep(6000., 7500., dist);
          gl_FragColor = vec4(col, a); }` });
    const cl = SE.cloud = new THREE.Mesh(new THREE.PlaneGeometry(16000, 16000).rotateX(-Math.PI / 2), m); cl.position.set(0, SE.P.cloudY, -400); cl.frustumCulled = false; cl.renderOrder = -50; sc.add(cl); }

  // ---------- 光柱：从裂缝落到海面的一束金光（加色，往下长） ----------
  SE.bu = { uBm: U(new THREE.Vector4(0, SE.P.cloudY, 0, 0)) };
  { const H = SE.P.cloudY, m = X.smat({ side: THREE.DoubleSide, transparent: true, add: true, depthWrite: false, u: SE.bu,
      vs: 'varying vec3 vWP, vNw, vO; void main(){ vO = position; vec4 w = modelMatrix*vec4(position,1.); vWP = w.xyz; vNw = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*viewMatrix*w; }',
      fs: `varying vec3 vWP, vNw, vO; uniform vec4 uBm;
        void main(){ vec3 Vv = normalize(cameraPosition - vWP); float fc = abs(dot(normalize(vNw), Vv)); float core = .38*pow(fc, 3.) + .62*pow(fc, 21.);
          float ang = atan(vO.z, vO.x), streak = (.45 + .9*vn(vec2(ang*5. + 1.7, vWP.y*.012 - uT*.035)))*(.7 + .5*vn(vec2(ang*14. + 4.1, vWP.y*.025)));   // 一道道光丝
          float front = smoothstep(uBm.y - 4., uBm.y + 14., vWP.y);
          float mote = .7 + .6*vn3(vec3(vWP.x*.35, vWP.y*.06 - uT*.5, vWP.z*.35));
          float a = uBm.x*core*front*mote*streak*(.35 + .65*smoothstep(0., 60., vWP.y))*(1. - smoothstep(${f(H - 25)}, ${f(H)}, vWP.y)*.5);
          gl_FragColor = vec4(vec3(1.35,.95,.5)*a*.2, 1.); }` });   // 别压成一块白：亮度留在不饱和的范围里，边缘才看得出衰减
    const bm = SE.beam = new THREE.Mesh(new THREE.CylinderGeometry(6, 19, H, 96, 1, true), m); bm.position.set(L0[0], H / 2, L0[2]); bm.frustumCulled = false; bm.renderOrder = 6; sc.add(bm); }

  // ---------- 金莲 ----------
  const lotus = SE.lotus = new THREE.Group(); sc.add(lotus); lotus.position.set(L0[0], -30, L0[2]);
  SE.lu = { uGlowL: U(0) };
  const petalM = X.mat({ side: THREE.DoubleSide, rough: .42, metal: .28, key: 'seaPetal', u: SE.lu, decl: 'uniform float uGlowL;', rim: .45, amb: '.85', fog: 1,
    color: `float v = vUvX.y, x = abs(2.*vUvX.x-1.);
      float silk = fbm(vec2(x*34.,v*4.));
      float blush = smoothstep(.46,1.,v+.14*x+.075*(silk-.5));
      dc = mix(vec3(.51,.13,.018),vec3(1.,.67,.28),smoothstep(.06,.58,v));
      dc = mix(dc,vec3(.74,.048,.075),blush);
      dc *= (.76+.4*silk)*(1.-.38*x*x);`,
    emis: `float v=vUvX.y, x=abs(2.*vUvX.x-1.);
      float rib=x*(8.5-3.6*v)+.16*sin(v*7.+x*4.);
      float lines=pow(.5+.5*cos(6.2832*rib),9.)*(1.-smoothstep(.12,.48,fwidth(rib)));
      float edge=smoothstep(.92,.995,x)+smoothstep(.96,1.,v);
      float heart=exp(-x*x*3.)*(1.-smoothstep(.15,.92,v));
      float blush=smoothstep(.53,.96,v+.12*x);
      vec3 amber=mix(vec3(1.,.38,.045),vec3(.68,.035,.024),blush);
      em=uGlowL*(amber*(.12+.43*heart+.036*lines)+vec3(1.,.73,.29)*(.75*edge+.14*exp(-x*x*180.)+.44*heart*heart));`,
    late: 'outgoingLight *= 1. - .16*smoothstep(.6, 1., fr);' });
  SE.petals = LAY.map((Ly) => { const CL = Ly.CL = centerline(Ly), NU = 36, NV = NVC, P = [], UV = [], I = [];
    for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) { const uu = -1 + 2 * i / NU, v = j / NV; P.push(...petalLocal(Ly, CL, uu, v)); UV.push(uu * .5 + .5, v); }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = j * (NU + 1) + i; I.push(a, a + 1, a + NU + 2, a, a + NU + 2, a + NU + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals();
    const im = new THREE.InstancedMesh(g, petalM, Ly.n); im.frustumCulled = false; im.receiveShadow = true; lotus.add(im); return im; });
  // 莲蓬（泥金，顶上一圈圈莲子孔）+ 一圈花蕊
  { const pr = [[0, 0], [1.8, 0], [2.5, .8], [2.9, 1.9], [3.0, 2.5], [2.85, 2.7], [1.5, 2.66], [0, 2.64]].map(([a, b]) => new THREE.Vector2(a, b));
    const podM = X.mat({ rough: .4, metal: .45, key: 'seaPod', u: SE.lu, decl: 'uniform float uGlowL;', rim: .5,
      color: `dc = mix(vec3(.55,.36,.10), vec3(.85,.62,.22), smoothstep(.0, 2.6, vOP.y)); if (vOP.y > 2.55) { float r = length(vOP.xz), a = atan(vOP.z, vOP.x); float ring = floor(r/.62); float n = max(1., floor(ring*6.)); vec2 cc = vec2(fract(r/.62) - .5, fract(a/6.2832*n) - .5); float hole = 1. - smoothstep(.22, .3, length(cc*vec2(1., r*6.2832/n/.62))); dc = mix(dc, vec3(.22,.12,.03), hole*step(.5, ring)); }`,
      emis: 'em = vec3(1.,.62,.22)*uGlowL*.5*smoothstep(1.2, 2.7, vOP.y);' });
    const pod = new THREE.Mesh(new THREE.LatheGeometry(pr, 48), podM); pod.position.y = 3.2; lotus.add(pod);
    const stG = new THREE.CylinderGeometry(.025, .05, 2.6, 5).translate(0, 1.3, 0), stM = X.mat({ rough: .5, key: 'seaStamen', u: SE.lu, decl: 'uniform float uGlowL;', rim: 0,
      color: 'dc = mix(vec3(.85,.62,.25), vec3(1.,.85,.4), smoothstep(1.8, 2.6, vOP.y));', emis: 'em = vec3(1.4,.9,.35)*uGlowL*smoothstep(1.9, 2.6, vOP.y)*1.5;' });
    const st = new THREE.InstancedMesh(stG, stM, 160), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    for (let i = 0; i < 160; i++) { const a = i / 160 * TAU + M.hash(i, 3) * .05, r = 3.0 + .5 * M.hash(i, 4); e.set(0, -a, (20 + 30 * M.hash(i, 5)) * Math.PI / 180, 'YXZ'); q.setFromEuler(e); m4.compose(V(Math.cos(a) * r, 3.4, Math.sin(a) * r), q, V(1, .8 + .4 * M.hash(i, 6), 1)); st.setMatrixAt(i, m4); }
    st.frustumCulled = false; lotus.add(st); }
  // 开瓣：open 0..1（外层先开），每层的瓣按 Ry·Rx 摆到瓣根
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _qx = new THREE.Quaternion(), XA = V(1, 0, 0), YA = V(0, 1, 0);
  SE.petalMat = (L, j, open, out = new THREE.Matrix4()) => { const Ly = LAY[L], ph = (j + .5 * (L % 2)) / Ly.n * TAU + (M.hash(L * 31 + j, 7) - .5) * .06, ko = M.ease.inOut2(M.clamp(open * 1.6 - L * .2)), tilt = (Ly.c + (Ly.o - Ly.c) * ko + (M.hash(L * 31 + j, 9) - .5) * 5 * ko) * Math.PI / 180;
    _q.setFromAxisAngle(YA, Math.atan2(-Math.cos(ph), -Math.sin(ph))); _qx.setFromAxisAngle(XA, -tilt); _q.multiply(_qx);
    return out.compose(V(Math.cos(ph) * Ly.r0, Ly.h0, Math.sin(ph) * Ly.r0), _q, V(1, 1, 1)); };
  SE.setLotus = (rise, open, glow) => { lotus.position.y = rise; lotus.visible = rise > -29; SE.lu.uGlowL.value = glow; SE.open = open;
    SE.petals.forEach((im, L) => { for (let j = 0; j < LAY[L].n; j++) im.setMatrixAt(j, SE.petalMat(L, j, open, _m)); im.instanceMatrix.needsUpdate = true; }); lotus.updateMatrixWorld(true); };
  SE.petalAt = (L, j, uu, v) => { const p = petalLocal(LAY[L], LAY[L].CL, uu, v), m = SE.petalMat(L, j, SE.open ?? 1, new THREE.Matrix4()); lotus.updateMatrixWorld(true); return V(...p).applyMatrix4(m).applyMatrix4(lotus.matrixWorld); };
  SE.lotusLight = new THREE.PointLight(0xffc27a, 0, 0, 1.1); sc.add(SE.lotusLight);

  // ---------- 小舟：一叶木舟（两头翘、船板、两道横梁），墨线描边 ----------
  { const NS = 40, NK = 16, P = [], UV = [], I = [];
    for (let i = 0; i <= NS; i++) { const s = i / NS * 2 - 1, z = s * 2.1, wd = .56 * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(s), 2.6)), .55), yT = .30 + .22 * Math.abs(s) ** 3, yB = -.20 * (1 - .65 * s * s);
      for (let k = 0; k <= NK; k++) { const th = k / NK * Math.PI; P.push(-Math.cos(th) * wd, yT - (yT - yB) * Math.pow(Math.sin(th), .8), z); UV.push(k / NK, i / NS); } }
    for (let i = 0; i < NS; i++) for (let k = 0; k < NK; k++) { const a = i * (NK + 1) + k, b = a + NK + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(I); g.computeVertexNormals();
    const woodM = X.mat({ side: THREE.DoubleSide, rough: .85, key: 'seaWood', rim: .5,
      color: 'float pl = abs(fract(vUvX.x*9.) - .5); dc = mix(vec3(.10,.06,.035), vec3(.20,.12,.06), vn(vec2(vUvX.y*40., vUvX.x*9.))); dc *= 1. - .55*(1. - smoothstep(.0, .06, pl)); dc *= .8 + .3*vn(vWP.xz*30.);',
      late: 'outgoingLight *= 1. - .3*smoothstep(.55, 1., fr);' });
    const boat = SE.boat = new THREE.Group(), hull = new THREE.Mesh(g, woodM); boat.add(hull);
    const fl = new THREE.Mesh(new THREE.BoxGeometry(.8, .03, 2.6), woodM); fl.position.y = -.05; boat.add(fl);
    for (const z of [-1.15, 1.15]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.98, .05, .16), woodM); b.position.set(0, .2, z); boat.add(b); }
    boat.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); sc.add(boat); }

  // ---------- 灯：万盏（水面暖光贴着浪）、飞灯、来世两盏、她手里一盏 ----------
  const glowUp = (L) => { if (L.glow) L.glow.material.vertexShader = L.glow.material.vertexShader.replace('c.y = .012;', 'c.y += .03;'); };
  SE.NC = 9000; SE.crowd = MZ.lantern.make(sc, SE.NC, { lod: 'crowd', glow: true }); glowUp(SE.crowd);
  SE.NS = 700; SE.swarm = MZ.lantern.make(sc, SE.NS, { lod: 'crowd' });
  SE.pair = MZ.lantern.make(sc, 2, { lod: 'hero', glow: true }); glowUp(SE.pair); if (SE.pair.light) { sc.remove(SE.pair.light); SE.pair.light = null; }
  SE.hero = MZ.lantern.make(sc, 1, { lod: 'hero' });
  for (const L of [SE.crowd, SE.swarm, SE.pair, SE.hero]) { L.u.uFlow.value.set(0, 0, 0); L.u.uSpin.value = .12; L.u.uBob.value = .6; L.u.uWander.value = 0; L.u.uRise.value = 0; }
  // 每盏灯的布局种子：旋臂号、离金莲多远、横向偏多少
  SE.seed = []; for (let i = 0; i < SE.NC; i++) SE.seed.push({ arm: i % 6, r0: 26 + 1050 * Math.pow(M.hash(i, 51), 1.8), lat: (M.hash(i, 52) + M.hash(i, 53) - 1), fld: M.hash(i, 54) < .22, a0: M.hash(i, 55) * TAU, sd: M.hash(i, 56), sp: .8 + .4 * M.hash(i, 57) });

  // ---------- 破水水花：从金莲四周甩起来的水珠（抛物线，纯时间函数） ----------
  { const n = 2600, g = new THREE.BufferGeometry(), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) a[i * 4 + k] = M.hash(i, 61 + k);
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('aS', new THREE.BufferAttribute(a, 4));
    SE.su = { uAge: U(0), uSK: U(0), uPx: U(1000) };
    const m = X.smat({ transparent: true, depthWrite: false, u: { ...u, ...SE.su },
      vs: `attribute vec4 aS; uniform float uAge, uSK, uPx; uniform vec4 uLo; varying float vA, vG;
        void main(){ float a = aS.x*6.2832, r0 = 4. + aS.y*11., vu = 6. + 15.*aS.z*aS.z, vo = 1.5 + 6.*aS.w, tt = uAge - aS.w*.3;
          vec3 p = vec3(uLo.x + cos(a)*(r0 + vo*tt), -.3 + vu*tt - 4.9*tt*tt, uLo.z + sin(a)*(r0 + vo*tt));
          vA = uSK*step(0., tt)*step(0., p.y)*(1. - smoothstep(1.4, 3.0, tt)); vG = aS.y;
          vec4 mv = viewMatrix*vec4(p, 1.); gl_Position = projectionMatrix*mv; gl_PointSize = max(1.5, (.12 + .2*aS.z)*uPx/max(1., -mv.z)); }`,
      fs: 'varying float vA, vG; uniform float uLit; void main(){ vec2 q = gl_PointCoord - .5; float d = length(q)*2.; float a = (1. - smoothstep(.5, 1., d))*vA; if (a < .01) discard; gl_FragColor = vec4(mix(vec3(.9,.85,.72), vec3(1.6,1.05,.45), .4 + .4*vG)*(.4 + .8*uLit), a*.8); }' });
    const pts = SE.spray = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 7; sc.add(pts); }

  // 浪脊飞沫。以海面同一套位移取发射点，每颗水珠按自己的初速、重力和风偏运动。
  SE.spindrift = X.pts(32000, { u, decl: SEAD, vs: `
    float angle = aS.x*6.2831853;
    vec2 dir = vec2(cos(angle),sin(angle));
    float cr, wk;
    p = seaD(dir*(uWall.x + (aS.y-.5)*1.8),cr,wk);
    float life = .48 + .72*aS.z;
    float phase = fract(uT/life + aS.w), age = phase*life;
    float gust = .5+.5*sin(angle*17.+uT*2.3);
    p.xz += age*(vec2(1.4,.48)-dir*(.55+aS.y*2.2));
    p.y += age*(life*(3.2+2.1*gust)-4.9*age);
    vA = smoothstep(.08,.7,wk)*smoothstep(.0,.09,phase)*(1.-smoothstep(.35,1.,phase));
    vA *= smoothstep(.35,3.,uWall.y)*(.14+.86*gust);
    sz = .023+.105*aS.y*aS.y;`,
    fs: 'c=vec3(.48,.84,1.)*(exp(-r*r*62.)+.24*exp(-r*r*12.));' });
  sc.add(SE.spindrift);

  // 破水的金沫沿花萼周围的八股弧线升起，淡入远处的灯海。
  SE.pollen = X.pts(18500, { u: { uLo: u.uLo, uAge: SE.su.uAge }, decl: 'uniform vec4 uLo; uniform float uAge; varying float vHot;', vs: `
    float life = fract(aS.y + uAge*(.13+.08*aS.w));
    float ang = floor(aS.x*8.)*.785398 + life*2.65 + .13*uAge + (aS.z-.5)*(.04+.52*life);
    float rad = 10.+16.*sin(life*2.62)+6.*(aS.w-.5)*life;
    p = vec3(uLo.x+rad*cos(ang), .2+life*life*(38.+18.*aS.z),uLo.z+rad*sin(ang));
    vHot = pow(aS.w,5.);
    sz = .12+.42*vHot;
    vA = smoothstep(.15,1.6,uAge-life*1.3)*(1.-smoothstep(3.,5.4,uAge))*
         smoothstep(.0,.1,life)*(1.-smoothstep(.64,1.,life));`,
    fs: 'c=vec3(1.,.59,.17)*(.28+2.8*vHot)*(exp(-r*r*65.)+.14*exp(-r*r*11.));' });
  sc.add(SE.pollen);
});

// ---------- mood：天色、光、后期 ----------
SE.MOODS = {
  storm: { pal: { zen: [.003, .006, .013], hor: [.018, .030, .045], gnd: [.015, .025, .038], sun: [.30, .38, .52], fog: [.016, .027, .040], cl: [.3, .4, .5], cs: [.02, .03, .05], amb: [.040, .055, .080], haze: .2, stars: 0, moon: 0, int: .7, sunE: 38, sunA: -25 },
    o: { fogD: .00045, fogH: .004, wind: 1, sunSize: .0001 }, lit: .25, cov: .30, post: { exp: 1.25, sat: 1.05, con: 1.10, bloom: .55, edge: .55, edgeFar: 3000, ao: .45, aoR: .5, rays: .35, thr: .9 } },
  gold: { pal: { zen: [.006, .010, .028], hor: [.075, .065, .07], gnd: [.05, .045, .05], sun: [1.3, .9, .48], fog: [.065, .055, .055], cl: [.9, .7, .4], cs: [.05, .04, .04], amb: [.07, .075, .09], haze: .4, stars: .2, moon: 0, int: 1.0, sunE: 55, sunA: 180 },
    o: { fogD: .00028, fogH: .004, wind: .6, sunSize: .0001 }, lit: .75, cov: .26, post: { exp: 1.12, sat: 1.12, con: 1.06, bloom: .8, edge: .5, edgeFar: 3000, ao: .45, aoR: .5, rays: .55, thr: .95 } },
  high: { pal: { zen: [.004, .012, .036], hor: [.05, .06, .09], gnd: [.04, .05, .07], sun: [.6, .7, .9], fog: [.05, .055, .07], cl: [.5, .6, .7], cs: [.03, .04, .06], amb: [.10, .11, .14], haze: .3, stars: 1, moon: 0, int: .9, sunE: 30, sunA: 140 },
    o: { fogD: .00012, fogH: .003, wind: .5, milky: .7, sunSize: .0001 }, lit: .8, cov: .26, post: { exp: 1.15, sat: 1.12, con: 1.06, bloom: .85, edge: .4, edgeFar: 5000, ao: .3, aoR: .5, rays: .3, thr: .95 } },
  dawn: { pal: { zen: [.16, .26, .38], hor: [.92, .90, .84], gnd: [.50, .54, .55], sun: [1.3, 1.15, 1.0], fog: [.62, .66, .68], cl: [1, .95, .9], cs: [.4, .45, .5], amb: [.34, .38, .42], haze: .6, stars: 0, moon: 0, int: 1.4, sunE: 2, sunA: 172 },
    o: { fogD: .0006, fogH: .004, wind: .4, sunSize: .0001 }, lit: 1.6, cov: .2, post: { exp: 1.0, sat: 1.0, con: 1.02, bloom: .55, edge: .45, edgeFar: 3000, ao: .45, aoR: .5, rays: .3, thr: 1.1 } },
};
const mixO = (a, b, k) => { if (!b || k <= 0) return a; if (a == null || b == null) return k < .5 ? a : b; if (typeof a === 'number' || Array.isArray(a)) return MZ.X.mix(a, b, k); const o = {}; for (const n in a) o[n] = n in b ? mixO(a[n], b[n], k) : a[n]; for (const n in b) if (!(n in o)) o[n] = b[n]; return o; };
SE.cam = (pos, look, fov = 40) => { const c = SE.w.cam; c.position.set(...pos); c.up.set(0, 1, 0); c.lookAt(...look); c.fov = fov; c.aspect = 16 / 9; c.updateProjectionMatrix(); c.updateMatrixWorld(); };
// o：t 海的时间（秒）；st { amp, calm, calmR, wall:[R,H,W,curl], mound:[丘高, 圈半径, 圈高, 白沫] }；lotus { rise, open, glow, sea（海上金光）, light }；
//    crack 0..1；beam { k, y }；hole 云洞半径；field [点亮半径, 亮度, 旋臂, 旋转]；lamp [x,y,z,k]；spray { age, k }；dawn；rayAt [x,y,z]；focus [x,y,z]；post
SE.set = (mood, o = {}) => {
  const X = MZ.X, w = SE.w, a = typeof mood === 'string' ? SE.MOODS[mood] : mood, b = o.to ? (typeof o.to === 'string' ? SE.MOODS[o.to] : o.to) : null, m = mixO(a, b, o.k || 0), t = o.t ?? 0;
  const fc = o.focus || [0, 1, 0];
  X.light(w, m.pal, { ...m.o, focus: X.V3(...fc), shadowR: 5, ...(o.light || {}) });
  const S = SE.ST, st = o.st || {}; S.tt = t; S.amp = st.amp ?? 1; S.calm = st.calm ?? 0; S.calmR = st.calmR ?? 0; S.wall = st.wall || [16, 0, 3.2, 0]; S.mound = st.mound || [0, 0, 0, 0];
  const u = SE.u; u.uAmp.value = S.amp; u.uCalm.value = S.calm; u.uCalmR.value = S.calmR; u.uWall.value.set(...S.wall); u.uMound.value.set(...S.mound); u.uBoat.value = SE.boat.visible ? 1 : 0;
  const lo = o.lotus || {}; SE.setLotus(lo.rise ?? -30, lo.open ?? 0, lo.glow ?? 0); u.uLo.value.w = lo.sea ?? 0;
  SE.lotusLight.position.set(L0[0], 9 + (lo.rise ?? -30), L0[2]); SE.lotusLight.intensity = lo.light ?? 0;
  const L = o.lamp || [0, 0, 0, 0]; u.uLp.value.set(...L);
  const bm = o.beam || {}; SE.bu.uBm.value.set(bm.k ?? 0, bm.y ?? SE.P.cloudY, 0, 0); SE.beam.visible = (bm.k ?? 0) > .001; u.uBeam.value.w = bm.spot ?? 0;
  SE.cu.uCk.value.set(o.crack ?? 0, o.hole ?? 0, m.cov, o.dawn ?? 0);
  u.uField.value.set(...(o.field || [0, 0, 0, 0])); u.uDawn.value = o.dawn ?? 0; u.uLit.value = m.lit;
  const sp = o.spray || {}; SE.su.uAge.value = sp.age ?? 0; SE.su.uSK.value = sp.k ?? 0; SE.spray.visible = (sp.k ?? 0) > .001; SE.su.uPx.value = X.H / 2 / Math.tan(w.cam.fov * Math.PI / 360);
  SE.spindrift.visible = S.wall[1] > .35;
  SE.pollen.visible = sp.age > .15 && sp.age < 5.4;
  SE.cloud.renderOrder = w.cam.position.y > SE.P.cloudY ? 10 : -50;
  const ra = o.rayAt, cp = w.cam.position, rayDir = ra ? X.V3(ra[0] - cp.x, ra[1] - cp.y, ra[2] - cp.z).normalize() : null;
  return { t, lt: t, ripple: 0, ...(rayDir ? { rayDir } : {}), ...m.post, ...(o.post || {}) };
};
})();
