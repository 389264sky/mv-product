// trans.js —— 自己写的转场（在 GPU 上合）：snowveil 雪幕、melt 霜化开、frost 结霜、breath 哈气起雾
let TQ;
function transSetup() {
  const tex = () => { const t = new THREE.CanvasTexture(document.createElement('canvas')); t.colorSpace = THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; return t; };
  const A = tex(), B = tex();
  const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false,
    uniforms: { tA: { value: A }, tB: { value: B }, uK: { value: 0 }, uKind: { value: 0 }, uC: { value: new THREE.Vector2(.5, .5) }, uSeed: { value: 0 } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position, 1.0); }`,
    fragmentShader: SHELL_GLSL + `uniform sampler2D tA, tB; uniform float uK, uKind, uSeed; uniform vec2 uC; varying vec2 vUv;
      float fbm(vec3 p){ float a = .5, s = 0.0; for (int i = 0; i < 5; i++){ s += a * vn(p); p *= 2.07; a *= .5; } return s; }
      void main(){
        vec2 uv = vUv, asp = vec2(1.7778, 1.0); float k = uK;
        vec3 a = texture2D(tA, uv).rgb, b = texture2D(tB, uv).rgb, c;
        if (uKind < .5) {            // snowveil：一团团柔边的雪片从各处长大，透出下一镜，边上一圈白
          vec2 g = uv * vec2(16.0, 9.0); vec2 id = floor(g); float m = 0.0, rim = 0.0;
          for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {   // 雪片最大半径 1.9 格，只查 3×3 格时大雪片的边被格子线切成直角方块
            vec2 c2 = id + vec2(float(i), float(j)); float h1 = h3(ivec3(ivec2(c2), 11)), h2 = h3(ivec3(ivec2(c2), 23)), h3v = h3(ivec3(ivec2(c2), 37));
            vec2 ctr = c2 + vec2(h1, h2); float d = length(g - ctr);
            float r = smoothstep(h3v * .55, h3v * .55 + .45, k) * 1.9;
            m = max(m, smoothstep(r, r - .55, d)); rim = max(rim, smoothstep(.35, 0.0, abs(d - r + .2)) * step(.01, r) * (1.0 - smoothstep(.85, 1.0, k)));
          }
          c = mix(a, b, m) + vec3(.9, .93, 1.0) * rim * .03;
        } else if (uKind < 1.5) {    // melt：从 uC 往外化开，边缘不齐，化开的边上透一圈暖光，旧画面在边上被折一点
          float n = fbm(vec3(uv * 6.0, uSeed)) - .5; float d = length((uv - uC) * asp) + n * .22;
          float r = k * 2.25; float m = smoothstep(r, r - .06, d);
          float edge = smoothstep(.12, 0.0, abs(d - r)) * (1.0 - k);
          vec3 aa = texture2D(tA, uv + normalize(uv - uC + 1e-4) * edge * .012).rgb;
          c = mix(aa, b, m) + vec3(1.0, .78, .45) * edge * .2 * smoothstep(0.0, .25, k);   // 化开的边只透一点暖光，慢慢起（猛加亮会闪）
        } else if (uKind < 2.5) {    // frost：霜从四边往中间长，霜线白亮，霜后是下一镜
          vec2 e = min(uv, 1.0 - uv); float edge = min(e.x * 1.4, e.y);
          float br = abs(fbm(vec3(uv * 18.0, 3.0)) * 2.0 - 1.0); float n = fbm(vec3(uv * 5.0, 7.0));
          float front = k * .78 - edge + (n - .5) * .25 + smoothstep(.25, .0, br) * .05;
          float m = smoothstep(0.0, .03, front - .06); float line = smoothstep(.07, 0.0, abs(front - .02)) * (1.0 - k);
          c = mix(a, b, m); float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(c, vec3(l) * vec3(.9, .98, 1.1), line * .7) + vec3(.03, .035, .04) * line;   // 霜线：把那一圈变冷、褪色，不整体加亮（加亮会闪）
        } else {                     // breath：一口哈气把画面糊成白雾（越糊越虚），雾散开时已经是下一镜
          float n = fbm(vec3(uv * 4.0 + vec2(0.0, k * .6), 5.0));
          float fog = smoothstep(0.0, .55, k) * smoothstep(1.0, .45, k) * (.55 + .45 * n);
          float lod = fog * 7.0;
          vec3 aa = texture2D(tA, uv, lod).rgb, bb = texture2D(tB, uv, lod).rgb;
          c = mix(aa, bb, smoothstep(.42, .58, k + (n - .5) * .3));
          c = mix(c, (aa + bb) * .5 * (.9 + .15 * n), fog * .45);   // 雾是两镜的平均色，不整体提亮
        }
        gl_FragColor = vec4(c, 1.0);
      }` });
  const sc = new THREE.Scene(), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m); q.frustumCulled = false; sc.add(q);
  TQ = { sc, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), m, A, B };
}
function glTrans(kind, o, a, b, k, M, center) {
  TQ.A.image = a; TQ.A.needsUpdate = true; TQ.B.image = b; TQ.B.needsUpdate = true;
  const u = TQ.m.uniforms; u.uK.value = k; u.uKind.value = kind; u.uSeed.value = 3.7; if (center) u.uC.value.set(center[0], center[1]);
  R.toneMapping = THREE.NoToneMapping; R.setRenderTarget(null); R.render(TQ.sc, TQ.cam); R.getContext().finish();
  o.imageSmoothingQuality = 'high'; o.drawImage(GL, 0, 0, M.W, M.H);
}
// 甩镜：两张首尾相接甩过去，拖影 = 错开的 N 份平均。自带的只叠 8 份，甩得最快时一格一格的重影看着像卡（用户 11/27）；按速度叠到 40 份
const whipN = (dir) => (o, a, b, k, M) => {
  const W = M.W, H = M.H, e = M.ease.inOut3(k), v = Math.sin(Math.PI * k), N = Math.max(2, Math.round(40 * v));
  for (let g = 0; g < N; g++) { const p = M.clamp(e + (g / (N - 1) - .5) * v * .14), x = Math.round(p * W), y = Math.round(p * H); o.globalAlpha = 1 / (g + 1); o.drawImage(a, dir[0] * x, dir[1] * y, W, H); o.drawImage(b, dir[0] * (x - W), dir[1] * (y - H), W, H); }   // 第 g 份透明度 1/(g+1)：各份权重一样
};
const TRANSITIONS = {
  'whip-left': whipN([-1, 0]), 'whip-right': whipN([1, 0]), 'whip-up': whipN([0, -1]), 'whip-down': whipN([0, 1]),
  snowveil(o, a, b, k, M) { glTrans(0, o, a, b, k, M); },
  melt(o, a, b, k, M) { glTrans(1, o, a, b, k, M, MELT_C); },
  frost(o, a, b, k, M) { glTrans(2, o, a, b, k, M); },
  breath(o, a, b, k, M) { glTrans(3, o, a, b, k, M); },
};
