// shots2.js —— 第二段镜头（line3–line8，bar14–line9）。用到 scene.js 里的 ss / st12 / lerpV / lampFlick / lampGlow（调用时已定义）。
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
function roomCommon(M, t, o = {}) {   // 内景每镜开头：主角在、窗外背景板、窗的雾霜、灯
  if (RM.d.parent !== RM.sc) RM.sc.add(RM.d); RM.d.rotation.set(0, 0, 0); RM.d.visible = true; RM.cup.visible = !!o.cup;   // 睡鼠只有一只，回忆世界拍完要放回屋里
  if (BF.parent === RM.sc) BF.visible = false; RM.paw.visible = false; glassInDepth(false); RM.exposure = o.exposure ?? 1;
  roomBacking(t, lampFlick(M, t), lampGlow(M, t), o.look);
  const g = RM.glass.uniforms; g.uBr.value.z = 0; g.uBrR.value = .5; RM.box.visible = !!o.box; g.uFog.value = o.fog ?? .45; g.uFrost.value = o.frost ?? .6; g.uLit.value = o.lit ?? .8;
  RM.lampL.intensity = o.lamp ?? 2400; RM.coldL.intensity = o.cold ?? 1800; RM.candle.userData.set(t, o.candle ?? 1);
  RM.yarn.visible = !!o.yarn;
  if (o.mask !== false) fogMask(o.mask || null);   // 每帧都重画雾的遮罩：不靠上一帧留下的（多进程分段渲染时接缝处会跳）
}
function drawBreathHole(g, p, k) {   // 霜上化开的圆洞：k 0..1 从嘴前往外化开，边缘软，外圈先化薄一层（fogMask 画布按 1024 坐标，模糊半径按两倍画布写）
  g.save(); g.fillStyle = '#000';
  g.globalAlpha = .12 * k; g.filter = `blur(${16 + 80 * k}px)`; g.beginPath(); g.arc(p[0], p[1], 20 + 280 * k, 0, 6.283); g.fill();
  g.globalAlpha = Math.min(1, k * 1.5); g.filter = `blur(${24 + 36 * k}px)`; g.beginPath(); g.ellipse(p[0], p[1], 40 + 215 * k, 36 + 195 * k, 0, 0, 6.283); g.fill();
  g.filter = 'none'; g.restore();
}
// 把手（hand 原点）伸到 target（世界坐标）。胳膊是一根硬的、只有抬和外展两个转轴：先按需要把胳膊伸长到正好够得着（定格动画常用的作弊，捧杯这种近处动作用），再解析算两个转角
function reachTo(d, arm, target) {
  d.updateMatrixWorld(true); const T = d.worldToLocal(target.clone()).sub(arm.position), h0 = arm.userData.h0, k = Math.sqrt(Math.max(.01, T.lengthSq() - h0.x * h0.x - h0.z * h0.z)) / Math.abs(h0.y);
  arm.userData.limb.scale.set(1, k, 1); for (const c of arm.userData.caps) c.scale.set(1, 1 / k, 1); const h = arm.userData.hand.position.set(h0.x, h0.y * k, h0.z); T.setLength(h.length());   // 只沿胳膊长度方向伸长：粗细、肩头和手腕的毛团都不变（用户 11/27：两只手看着不一样大）
  const R = Math.hypot(h.x, h.y), ph = Math.atan2(h.y, h.x), c = Math.acos(Math.max(-1, Math.min(1, T.x / R))), wr = (x) => Math.atan2(Math.sin(x), Math.cos(x));
  const g = Math.abs(wr(c - ph)) < Math.abs(wr(-c - ph)) ? c - ph : -c - ph, y1 = h.x * Math.sin(g) + h.y * Math.cos(g);
  arm.rotation.set(Math.atan2(T.z, T.y) - Math.atan2(h.z, y1), 0, g, 'XYZ'); arm.updateMatrixWorld(true);
}
// 手腕摆成给定朝向：x、y、z 是手的三个轴在她身上（d 本地）的方向（手的 -y 是指尖、-z 是掌心）
function wristTo(d, arm, x, y, z) {
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3(...x), V3(...y), V3(...z)));
  const H = arm.userData.hand; H.quaternion.copy(H.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(d.getWorldQuaternion(new THREE.Quaternion())).multiply(q));
}
// 捧着顶针杯（用户 11/27：手要握住杯把）：杯把朝她左手，左手四指穿过杯把握住，右手托着杯身另一侧；br 呼吸起伏
function holdCup(d, br = 0) {
  const P = d.userData.P, cup = RM.cup; if (cup.parent !== d) d.add(cup);
  cup.position.set(-.15, 2.2 + br * .04, 2.75); cup.rotation.set(0, 0, 0); cup.scale.setScalar(.66);
  reachTo(d, P.arms[1], d.localToWorld(V3(1.14, 3.02 + br * .04, 2.5))); reachTo(d, P.arms[0], d.localToWorld(V3(-.97, 2.9 + br * .04, 2.6)));
  wristTo(d, P.arms[1], [0, -.97, -.25], [0, .25, -.97], [1, 0, 0]); wristTo(d, P.arms[0], [0, .95, -.3], [0, -.3, -.95], [-1, 0, 0]);
  P.arms[1].userData.hand.userData.grip(.9, 0); P.arms[0].userData.hand.userData.grip(.75, .05); d.updateMatrixWorld(true);   // 右手手指也弯过来贴着杯身
}
let MELT_C = [.5, .45];
const S2 = {
  // line3 嘴角不经意泄露想念：脸部近景，低头看坐垫上的燕羽，「想念」时嘴角慢慢翘起，焦点移到燕羽
  face(ctx, s, M) {
    const t = s.t, ta = st12(s.lt) + s.t0, d = RM.d; roomCommon(M, t, { cup: true, fog: .5, frost: .55, mask: (g) => { g.globalAlpha = .45; writeFog(g, M, 99); } });   // 接着 cup 那镜：窗上还留着淡淡的片名
    if (RM.cup.parent !== d) d.add(RM.cup);
    d.position.set(2.2, 15.3, 2.8); d.rotation.y = .3;
    const tx = M.word(3, '想'), sm = .02 + .6 * M.ease.inOut2(ss(tx - .1, tx + 1.3, ta)), look = M.ease.inOut2(ss(s.t0 + .2, s.t0 + 1.8, ta));
    const br = Math.sin(ta * 2.1) * .5 + .5;
    d.userData.pose({ t, yaw: .05 + .18 * look, pitch: -.04 - .55 * look, roll: -.06 * look, smile: Math.round(sm * 12) / 12, blink: Math.max(.1 * look, blinkAt(ta, s.t0, 3.7, 1.9)), breath: br });
    holdCup(d, br); RM.cup.userData.steam.uniforms.uA.value = 0;
    const head = d.userData.P.head.getWorldPosition(V3()).add(V3(0, .6, 0)), fe = RM.feather2.position.clone().add(V3(0, .2, 0));
    const cam = RM.cam, k = M.ease.inOut2(s.p), rf = M.ease.inOut2(ss(tx + .5, tx + 2.0, t));
    cam.fov = 32; cam.position.set(-2.8 + 1.0 * k, 21.6 - .6 * k, 18.5 - 2.2 * k); cam.lookAt(head.clone().lerp(fe, .3 + .2 * rf)); cam.updateProjectionMatrix();
    focusOn(RM, cam.position.distanceTo(head) * (1 - rf) + cam.position.distanceTo(fe) * rf, 110, 120);
    paint(ctx, M, RM);
  },
  // line4 在发呆的窗前凝结：侧面中景，她贴着窗发呆，每口气在玻璃上糊一团白；「凝结」霜从窗边长满
  sill(ctx, s, M) {
    const t = s.t, ta = st12(s.lt) + s.t0, d = RM.d; roomCommon(M, t, { exposure: 1 - .18 * M.ease.inOut2(ss(s.t1 - 1.6, s.t1, t)), lamp: 1500, cold: 2700, mask: false });   // 大时刻前慢慢收一点
    const tn = M.word(4, '凝'), fr = ss(tn - .2, tn + 2.4, t), ph = ((t - s.t0) % 2.4) / 2.4, bth = ss(0, .22, ph) * (1 - ss(.3, 1, ph));
    fogMask(null); const g = RM.glass.uniforms;
    g.uBrR.value = .2; g.uFog.value = .1 + .12 * ss(s.t0, s.t0 + 4, t); g.uBr.value.set((2.4 - WIN.x0) / 18, (20.6 - WIN.y0) / 24, .3 + .5 * bth); g.uFrost.value = .35 + 1.3 * M.ease.out2(fr); g.uT.value = s.lt;
    d.position.set(.9, 15.3, 3.3); d.rotation.y = Math.PI - .6;   // 斜对着窗，镜头在右边看得到 3/4 侧脸
    const bk = blinkAt(ta, s.t0, 4.1); d.userData.pose({ t, yaw: 0, pitch: .1, smile: 0, blinkR: .3 + .7 * bk, blinkL: .16 + .84 * bk, armR: [.22 + .04 * bth, .1, 0], armL: [.28 + .04 * bth, .06, 0], grip: .3, breath: bth });   // 发呆：两手自然垂在身子两侧（用户 11/27：平伸的胳膊和窗框连成一条线；搭在肚子前又看着像断了）
    const cam = RM.cam, k = .5 * s.p + .5 * M.ease.inOut2(s.p); cam.fov = 30;   // 推镜带初速、末尾不刹死（审片：不能有 1 秒不动）
    cam.position.set(15.5 - 4 * k, 22 - 1.1 * k, 5.2 - 1.2 * k); cam.lookAt(.6, 20.6 - .5 * k, .2); cam.updateProjectionMatrix();
    focusOn(RM, cam.position.distanceTo(V3(2.0, 20.6, 1.4)), 80, 100);
    paint(ctx, M, RM);
  },
  // line5 其实不爱漫漫长夜（大时刻）：从她亮着的窗一路往后、往上拉，小城缩成一点，星河和大月亮压下来
  night(ctx, s, M) {
    const t = s.t, k = M.clamp(s.lt / s.dur), cam = ST.cam; stReset();
    const win = V3(HER.x + 2.2, HER.winY, HER.z), e = M.ease.inOut3(k), dist = 34 * Math.exp(3.4 * M.ease.in2(k));   // 起点就让窗只占画面一小块，拉远时整屏亮度不跟着掉
    const dir = V3(.75, .72 + .9 * e, .5 + .45 * e).normalize();   // 往后的同时往上升，越过对面屋顶，不撞进对面的墙
    cam.fov = 32 + 18 * e; cam.position.copy(win).addScaledVector(dir, dist);
    const tl = M.word(5, '长'), up = M.ease.inOut2(ss(s.t0 + s.dur * .4, s.t1, t));
    cam.lookAt(win.clone().lerp(V3(-20, 40, -40), M.ease.inOut2(M.clamp(k / .55))).lerp(V3(-300, 900, -1800), up * .36)); cam.updateProjectionMatrix();
    ST.sc.fog.density = .0019 * (1 - .9 * e); ST.herSil.visible = false;
    const rise = M.ease.inOut2(ss(s.t0 - .5, s.t0 + 1.4, t)); const wr = M.ease.inOut2(ss(s.t0 - .3, s.t0 + 2.2, t)); ST.exposure = 1.1 + .15 * wr; ST.herGlass.emissiveIntensity = .45 + .6 * wr; ST.spill.intensity = 500;   // 窗光缓起；照对面墙的光压低、不变，镜头一转整面墙扫进来时整屏不跳
    const sk = ST.sky.material.uniforms; sk.uStars.value = 1 + 1.8 * ss(tl - .6, tl + 2.2, t); sk.uMilky.value = 1.6 * M.ease.inOut2(ss(tl - 1.2, tl + 2.6, t));
    ST.moon.scale.setScalar(1 + 1.6 * up);
    focusOn(ST, cam.position.distanceTo(win), 22 * (1 - e) + 3, 60);
    streetTick(t, .8, .35);   // 这一镜路灯不闪、照墙的光压低：拉远时整屏亮度只跟着镜头变
    paint(ctx, M, ST);
  },
  // line6 因为你才多了情结：俯拍火柴盒里的燕羽、小花、合照，她捏着红毛线两头，「结」字往两边一拉，结打紧
  keepsake(ctx, s, M) {
    const t = s.t, ta = st12(s.lt) + s.t0, d = RM.d; roomCommon(M, t, { fog: .4, frost: 1.1, yarn: true, box: true, lamp: 2600 });
    d.position.set(-1.0, 15.3, .6); d.rotation.y = .12;
    const tq = M.word(6, '结'), pk = M.ease.out3(ss(tq - .12, tq + .4, ta)), ti = M.word(6, '情');
    const fid = .06 * Math.sin((ta - s.t0) * 2.6) * (1 - pk);
    d.userData.pose({ t, yaw: .05 + .08 * Math.sin((ta - s.t0) * .9), pitch: -.5, smile: .12, blink: Math.max(.25, blinkAt(ta, s.t0, 3.3)), armR: [.78 + .1 * pk + fid, -.12 + .5 * pk, 0], armL: [.78 + .1 * pk - fid, -.12 + .5 * pk, 0], grip: .9 });   // 拳头攥着线头
    d.updateMatrixWorld(true); RM.box.updateMatrixWorld(true);
    const hs = d.userData.P.arms.map(a => a.userData.hand.localToWorld(V3(0, -.32, -.08)));   // 拳心（手的 -y 是指尖、-z 是掌心）
    const ctr = RM.box.userData.tray.getWorldPosition(V3());
    yarnTie(RM.yarn, RM.box.userData.tray, hs, pk);
    const cam = RM.cam, k = M.ease.inOut2(s.p); cam.fov = 32;
    const oa = -.35 + .7 * k; cam.position.set(ctr.x + Math.sin(oa) * 10 + 1.5, ctr.y + 15 - 3 * k, ctr.z + Math.cos(oa) * 10 - 1.5 * k); cam.lookAt(V3(ctr.x - .5, ctr.y + .6, ctr.z - .2).lerp(d.userData.P.head.getWorldPosition(V3()), .3)); cam.updateProjectionMatrix();   // 瞄准点往她头上挪三成：原来画面上沿切在鼻子，看不到眼睛（审片 11/28）
    focusOn(RM, cam.position.distanceTo(ctr), 0, 0);   // 这一镜不加景深：一开景深右手边就糊出两个白圈（光圈减到 15、对焦到手上都还在），用户 11/28
    paint(ctx, M, RM);
  },
  // line7 可是蜷缩的回忆不热烈：茶杯床里，坐着 →「蜷缩」慢慢缩成一团；「不热烈」床头烛火缩下去，屋里暗一档
  bed(ctx, s, M) {
    const t = s.t, ta = st12(s.lt) + s.t0, d = RM.d;
    const tc = M.word(7, '蜷'), cu = M.ease.inOut2(ss(tc - .9, tc + 1.8, ta)), tr = M.word(7, '热'), dim = M.ease.inOut2(ss(tr - .3, tr + 1.4, t));
    roomCommon(M, t, { fog: .45, frost: 1.2, lamp: 1500 * (1 - .5 * dim), cold: 700, candle: 1 - .6 * dim });
    const b = RM.bed.position; d.position.set(b.x - .3, 5.6 - 1.4 * cu + .06 * Math.sin((ta - s.t0) * 2.2), b.z + .6); d.rotation.set(.5 * cu, -.4, .2 * cu);   // 身子前倾、头低下去的幅度收小：原来 .85 加头 -.6，脸埋进肚子、胡须穿过胳膊（审片 11/28）
    d.userData.pose({ t, yaw: .1 - .1 * cu, pitch: -.15 - .25 * cu, roll: -.1 * cu, smile: 0, blink: .2 + .8 * cu, tail: cu, eyeSoft: 1, armR: [.5 + .5 * cu, -.35, 0], armL: [.5 + .5 * cu, -.35, 0] });
    const cam = RM.cam, k = M.ease.inOut2(s.p); cam.fov = 30;
    cam.position.set(b.x - 5 + 4 * k, 18 - 5 * k, b.z + 25 - 8 * k); cam.lookAt(b.x - 2, 6.2, b.z); cam.updateProjectionMatrix();
    d.updateMatrixWorld(true); focusOn(RM, cam.position.distanceTo(d.userData.P.head.getWorldPosition(V3())), 70, 100);
    paint(ctx, M, RM);
  },
  // line8 我如何把孤单融解：窗外正对霜窗。她凑到窗前对着玻璃哈两口气，暖雾糊上去又退；「融解」从她嘴前化开一个圆洞，露出贴着窗往外望的脸（下一镜春天从这个洞化开）。用户 11/27 嫌按窗的手难看，改成哈气、不露手
  frostpaw(ctx, s, M) {
    const t = s.t, ta = st12(s.lt) + s.t0, d = RM.d, u = ta - s.t0, tm = M.word(8, '融'), mk = M.ease.out3(ss(tm - .2, tm + 1.8, t)), near = M.ease.inOut2(ss(.2, 1.8, u));
    roomCommon(M, t, { fog: .3 - .1 * mk, frost: .7, lamp: 2600, cold: 1500, mask: false });   // 霜薄一点：看得到她的影子凑过来
    const puff = (a) => Math.exp(-(((u - a) / .35) ** 2)), br = Math.max(puff(1.0), puff(2.4));   // 两口气
    d.position.set(4.5, 15.3, 1.5); d.rotation.y = Math.PI;   // 右边那格窗前，脸朝窗
    const pose = () => { d.userData.pose({ t, lean: .16 * near, yaw: .05 * Math.sin(u * .7), pitch: .05 - .08 * br, smile: .04 + .26 * mk, blink: Math.max(.1 + .25 * br, blinkAt(ta, s.t0, 3.6, 1.1)), ear: -.25 + .55 * mk, armR: [.45, -.25, 0], armL: [.45, -.25, 0], grip: .35, breath: .5 + .5 * br });
      d.updateMatrixWorld(true); return d.userData.P.head.localToWorld(V3(0, .58, 2.6)); };
    let nose = pose(); d.position.z += -1.45 - nose.z; nose = pose();   // 鼻尖停在玻璃前 0.45 厘米
    const UV = (q) => [(q.x - WIN.x0) / 18 * 1024, (WIN.y1 - q.y) / 24 * 1365], pm = UV(V3(nose.x, nose.y - .35, 0)), g = RM.glass.uniforms;
    g.uBr.value.set((nose.x - WIN.x0) / 18, (nose.y - .4 - WIN.y0) / 24, .85 * br * (1 - mk)); g.uBrR.value = .2; g.uT.value = u;
    fogMask((c) => { if (mk > 0) drawBreathHole(c, pm, mk); });
    if (!RM.farWall) { const m = new THREE.MeshStandardMaterial({ map: wallpaperTex(23), roughness: .92 }); m.map.repeat.set(4, 2); RM.farWall = new THREE.Mesh(new THREE.PlaneGeometry(160, 80), m); RM.farWall.rotation.y = Math.PI; RM.farWall.position.set(0, 30, 48); RM.farWall.receiveShadow = true; RM.sc.add(RM.farWall); }
    RM.farWall.visible = true;   // 窗外往里看时她身后要有东西：屋子另一面墙（别的镜头拍不到，拍完就藏）
    const cam = RM.cam, k = M.ease.inOut2(s.p), pe = V3(nose.x, nose.y + .2, -1.9); cam.fov = 30;
    cam.position.set(pe.x + .5 - .9 * k, pe.y + .5, -14 + 3 * k); cam.lookAt(pe.x - .2, pe.y + .3, -1.9); cam.updateProjectionMatrix();   // 窗外正对玻璃
    focusOn(RM, cam.position.distanceTo(nose), 70, 90);
    const ndc = pe.clone().project(cam); MELT_C = [(ndc.x + 1) / 2, (ndc.y + 1) / 2];   // 下一镜「化开」从这个洞的位置开始
    paint(ctx, M, RM);
    RM.farWall.visible = false;
  },

};
