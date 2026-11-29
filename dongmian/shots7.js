// shots7.js —— 第七段（副歌三后半 line31–33 + 尾句 line34 + 尾奏，bar62–结尾）：阁楼四面墙倒下、暴雪 → 泪结成冰 → 雪原中间一点光 → 抱着燕羽睡下、烛灭 → 回到真的阁楼，霜封住窗，只留「冬眠」透明。
// 用到 scene.js 的 ss / lerpV / TITLE / titleStrokes，shots2.js 的 V3 / roomCommon，shots3.js 的 put / blinkAt，snowfield.js 的 SN / boxFall。
const BAR7 = (M, n) => M.song.downbeats[n - 1];
const tFall = (M) => BAR7(M, 62) - .1;   // 墙开始倒：bar62 下拍前一点点，下拍那一刻已经在动，0.4–0.55 秒后砸地
// 她坐（或躺）在雪原上的茶杯床里，两只拳头横着攥住燕羽：羽轴根在右拳里，羽片朝左拳（原来竖在两手中间，羽尖插进下巴、躺下时从嘴里穿出来，用户 11/28）
function snBed(M, t, o) {
  const W = SN, d = RM.d; put(W, d); if (d.parent !== W.hold) W.hold.add(d); d.visible = true; RM.cup.visible = false; W.hold.rotation.set(0, o.yaw ?? 0, 0);
  d.position.set(0, o.y ?? 5.6, o.z ?? -1.2); d.rotation.set(0, 0, 0); d.userData.pose(o.pose);
  holdFeather(d, W.feather); return d.userData.P;
}
function holdFeather(d, fe) {   // 两只拳头横着攥住燕羽（hibernate 和尾奏 end 同一个攥法）；fe 要直接挂在场景根上
  d.updateMatrixWorld(true); const P = d.userData.P, g = P.arms.map(a => a.userData.hand.localToWorld(V3(0, -.32, -.08)));   // 拳心（同 keepsake）
  const y = g[1].clone().sub(g[0]).normalize(), z = V3(0, 0, 1).applyQuaternion(d.getWorldQuaternion(new THREE.Quaternion())); z.addScaledVector(y, -z.dot(y)).normalize();   // 羽轴顺着右拳到左拳，羽片平面朝身子前面
  fe.visible = true; fe.scale.setScalar(.55); fe.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3().crossVectors(y, z), y, z)); fe.position.copy(g[0]).addScaledVector(y, .4 * .55);   // 羽轴 y=-.4 那一截在右拳里，根露出一点
}
function snStorm(t, cam, a, far = a, gale = 0) { const W = SN; W.gale.userData.set(t, cam, .65 * gale); W.galeFar.userData.set(t, cam, .55 * gale); W.burst.material.uniforms.uPx.value = snPx(cam);   // gale：狂风横刮的雪
  W.storm.material.uniforms.uAlpha.value = .85 * a; W.stormFar.material.uniforms.uAlpha.value = .6 * far; W.storm.userData.set(t, cam, W); W.stormFar.userData.set(t, cam, W); }

// 片尾的霜窗：霜从四边往里合拢，透明的一块越缩越小，最后只剩片名和演唱者那几个字是透明的（和片头雾窗写字一个位置）
function endFrost(g, M, k) {
  const r = 1 - k; if (r > .01) { g.save(); g.filter = `blur(${30 + 50 * r}px)`; g.beginPath(); g.ellipse(512, 640, 560 * r, 760 * r, 0, 0, PI2); g.fill(); g.restore(); }
  for (const S of titleStrokes(M)) g.fill(S.P);
}
const S7 = {
  // line31 你听啊冬至的白雪（最后的大时刻）：茶杯床里她抱着燕羽坐着；bar62 下拍那一下四面墙被风推开往外砸下去，墙底下喷出雪浪，狂风横着刮、雪一阵阵成片扫过去，
  // 镜头跟着往后往上拔，屋子摊在一整片暴风雪的雪原上；「白雪」雪雾大到快看不清（用户 11/28：原来下拍后快两秒墙才倒、雪稀稀拉拉，不够炸）
  blizzard(ctx, s, M) {
    const t = s.t, W = SN, t0 = BAR7(M, 62), tf = tFall(M), tw = M.word(31, '白');
    const gale = M.ease.out3(ss(t0 - .05, t0 + .6, t)), fell = M.ease.inOut2(ss(tf + .3, tf + 1.1, t)), white = M.ease.inOut2(ss(tw - .8, tw + .5, t)), look = M.ease.inOut2(ss(tf, tf + .5, t)), curl = M.ease.inOut2(ss(t0 + 1.6, t0 + 2.8, t));
    boxFall(t, tf); W.candle.userData.set(t, 1 - .4 * fell, .3);
    snBed(M, t, { pose: { t, yaw: .5 * Math.sin((t - tf) * 1.3) * look * (1 - curl), pitch: .25 * look - .3 * curl, ear: .9 * look - 1.1 * curl, blink: look > .05 && look < .95 ? 0 : Math.max(blinkAt(t, s.t0, 3.2, .4), .3 * curl), smile: -.2,
      quilt: 1, lean: .05 + .15 * curl, armR: [.95, -.32, 0], armL: [.95, -.32, 0], grip: .8, tail: .5 + .3 * curl } });   // 墙一倒耳朵竖起来、东张西望；风雪扑上来缩成一团、耳朵贴下去
    W.lamp.intensity = 2200 * (1 - .15 * fell); W.hemi.intensity = .3 + .1 * fell; W.moon.intensity = .6 + .15 * fell;   // 外面压成深蓝，屋里那一圈暖光留着
    const fc = W.sc.fog.color; fc.set('#3e4862').lerp(C('#222b44'), fell).lerp(C('#8e9ab8'), .45 * white); W.sc.fog.density = .0015 + .0035 * fell + .0012 * white;   // 「白雪」雾变白变浓（1.3 秒缓起、白到一半：原来 0.8 秒白到底，紧接着淡出到 tear，审片判成闪一下）
    const k = .75 * M.ease.inOut2(ss(t0 + .05, t0 + 2.3, t)) + .25 * M.ease.inOut2(ss(t0 + 2.0, s.t1, t)), cam = W.cam; cam.fov = 32;   // 墙一砸地就往后往上拔（起步缓，不在拍上跳），两秒拉开，之后慢慢再升
    cam.position.set(...lerpV([-11, 21, 37], [40, 95, 150], k)); cam.lookAt(...lerpV([0, 13, -6], [0, 4, 0], k)); cam.updateProjectionMatrix();
    focusOn(W, cam.position.distanceTo(V3(0, 9, 0)), 24 - 12 * k, 60); snStorm(t, cam, .6 * fell + .3 * white, fell, gale * (.8 + .2 * white));
    paint(ctx, M, W); fc.set('#3e4862');
  },
  // line32 你听它掩饰着哽咽：暴风雪里她眼睛的大特写，雪粒从镜头前刮过；一颗泪在下眼角慢慢鼓起来、往下滑，「哽咽」那一下冻成冰珠，长出一圈小冰刺，睫毛上挂霜
  tear(ctx, s, M) {
    const t = s.t, lt = t - s.t0, W = SN, th = M.word(32, '哽'), tw = s.t0 + .6, fr = M.ease.inOut2(ss(th - .05, th + .7, t)), sob = Math.exp(-(((t - th) / .14) ** 2)), slide = M.ease.inOut2(ss(tw + 1.0, th, t));
    boxFall(t, tFall(M)); W.candle.userData.set(t, .6, .35); W.lamp.intensity = 1650; W.hemi.intensity = .6; W.moon.intensity = .9; W.sc.fog.density = .0035;
    const P = snBed(M, t, { pose: { t, yaw: .15, pitch: -.05 + .06 * sob, roll: .04, ear: -.7, blink: Math.max(.3, blinkAt(t, s.t0, 3.6, 1.6), .7 * sob), smile: -.3, quilt: 1, lean: .12, breath: .5 + .5 * Math.sin(lt * 2.4) + .8 * sob, armR: [.95, -.32, 0], armL: [.95, -.32, 0], grip: .8, tail: .7 } });
    const tr = RM.tear; tr.visible = t > tw; tr.material = fr > .3 ? W.iceM : tr.userData.mat0; const grow = M.ease.out3(ss(tw, tw + 1.0, t));   // 冻住以后换成冰的材质
    tr.position.set(-.12, -.42 - .55 * slide, .36 - .05 * slide); tr.scale.set(.85, 1.1 + .15 * slide - .1 * fr, .7).multiplyScalar(grow * (1 + .15 * fr));
    if (W.spikes.parent !== tr) tr.add(W.spikes); W.spikes.visible = fr > 0; W.spikes.scale.setScalar(fr * 1.3);   // 冰珠上长出一圈小冰刺
    RM.sc.updateMatrixWorld(true); W.sc.updateMatrixWorld(true); const eye = P.eyeBalls[0].getWorldPosition(V3()), q = RM.d.getWorldQuaternion(new THREE.Quaternion()), cam = W.cam; cam.fov = 26;
    const k = M.ease.inOut2(M.clamp(lt / s.dur)); cam.position.copy(eye).add(V3(-1.6 + .5 * k, -.6 + .2 * k, 6.2 - 1.6 * k).applyQuaternion(q)); cam.lookAt(eye.clone().add(V3(0, -.45, 0).applyQuaternion(q))); cam.updateProjectionMatrix();
    focusOn(W, cam.position.distanceTo(eye), 140, 140); snStorm(t, cam, .7, .8, .85);   // 风雪接着上一镜刮
    const cL = []; W.candle.traverse(o => { if (o.isLight && o.castShadow) { cL.push(o); o.castShadow = false; } });   // 烛光这镜不投影：矮烛被杯沿挡住，在大特写的脸颊上切出一道硬边（审片 11/28）
    paint(ctx, M, W); tr.visible = false; tr.material = tr.userData.mat0; W.spikes.visible = false; cL.forEach(o => { o.castShadow = true; });
  },
  // line33 在没有你的世界：镜头从她头顶笔直往上升，风雪慢慢停；摊开的盒子缩成雪原中间一个小木十字，最后只剩一点暖光（烛火和灯照着的地板）
  world2(ctx, s, M) {
    const t = s.t, lt = t - s.t0, W = SN, u = M.clamp(lt / s.dur), calm = M.ease.inOut2(u);
    boxFall(t, tFall(M)); W.candle.userData.set(t, .6, .4); W.lamp.intensity = 1650; W.hemi.intensity = .6 - .15 * calm; W.moon.intensity = .9 + .3 * calm; W.sc.fog.density = .0035 - .0028 * calm;
    snBed(M, t, { yaw: 0, pose: { t, yaw: .1, pitch: -.15 - .2 * calm, ear: -.7, blink: Math.max(.35 + .3 * calm, blinkAt(t, s.t0, 3.8, .5)), smile: -.25, quilt: 1, lean: .12 + .1 * calm, armR: [.95, -.32, 0], armL: [.95, -.32, 0], grip: .8, tail: .8 } });
    const h = 34 * Math.pow(1300 / 34, .15 * u + .85 * M.ease.inOut2(u)), tw = .25 * calm, cam = W.cam; cam.fov = 32;   // 高度按比例往上（越升越快、首尾缓），只轻轻转一点
    cam.up.set(Math.sin(tw), 0, -Math.cos(tw)); cam.position.set(1.5, h, 2 + .02 * h); cam.lookAt(0, 4, 0); cam.updateProjectionMatrix();
    focusOn(W, h, 10, 40); snStorm(t, cam, .7 * (1 - calm) + .12, .8 * (1 - calm), .85 * (1 - calm));
    paint(ctx, M, W); cam.up.set(0, 1, 0);
  },
  // line34 再没有你的冬眠：她在茶杯床里侧身躺下，搂着燕羽，眼睛慢慢合上，耳朵贴下去，尾巴卷过来盖住；雪轻轻落下来；「冬」烛火一点点小下去、灭了，只剩月光
  hibernate(ctx, s, M) {
    const t = s.t, lt = t - s.t0, W = SN, td = M.word(34, '冬'), down = M.ease.inOut2(ss(s.t0 + .1, s.t0 + 3.3, t)), sleep = M.ease.inOut2(ss(s.t0 + 2.0, td - .6, t)), out = M.ease.inOut2(ss(td - 1.4, td + .3, t));
    boxFall(t, tFall(M)); W.candle.userData.set(t, .6 * (1 - out) + .001, .55); W.lamp.intensity = 1650 * (1 - .75 * out); W.hemi.intensity = .45; W.moon.intensity = 1.2; W.sc.fog.density = .0012;   // 烛火缩到看不见就灭了
    // 躺下：先往后靠（上身慢慢仰到一半、头往前收一点），停一下，再整个躺平、腿伸开；转轴在腰背（不是脚底），身子不再绕着脚甩一大圈（用户 11/28：像在转圈）
    const d1 = M.ease.inOut2(ss(s.t0 + .1, s.t0 + 1.5, t)), d2 = M.ease.inOut2(ss(s.t0 + 1.9, s.t0 + 3.3, t)), ln = .12 - .8 * d1 - (Math.PI / 2 - .18 - .68) * d2;
    const pv = V3(0, 1.6, -1.2), rp = V3(0, pv.y * Math.cos(ln) - pv.z * Math.sin(ln), pv.y * Math.sin(ln) + pv.z * Math.cos(ln)), bp = V3(0, 5.6 - 1.9 * d2, -1.2 + 1.9 * d2).add(pv).sub(rp);   // 躺平后往杯子中间少挪 1.0：原来右耳插进杯沿（审片 11/28）
    const P = snBed(M, t, { yaw: -.67, y: bp.y, z: bp.z, pose: { t, quilt: 1, lean: ln, legs: (Math.PI / 2 - .5) * d2, yaw: .3 * d2, roll: .05 * d2, pitch: -.1 - .25 * d1 * (1 - d2),
      blink: Math.max(.35 + .65 * sleep, blinkAt(t, s.t0, 3.4, .3) * (1 - sleep)), ear: -.6 - .8 * sleep, smile: -.15 + .2 * sleep, breath: .5 + .5 * Math.sin(lt * (2.1 - .9 * sleep)), armR: [.95, -.32, 0], armL: [.95, -.32, 0], grip: .8, tail: .7 + .3 * sleep } });   // 侧身躺下（同间奏里那样横躺），抱着羽毛，慢慢睡着
    RM.sc.updateMatrixWorld(true); W.sc.updateMatrixWorld(true); const head = P.head.getWorldPosition(V3()), k = M.ease.inOut2(M.clamp(lt / s.dur)), cam = W.cam; cam.fov = 30;
    cam.position.set(head.x + 3 - 5 * k, head.y + 14 - 6 * k, head.z + 26 - 10 * k); cam.lookAt(head.x - 1, head.y - 1.2, head.z); cam.updateProjectionMatrix();
    focusOn(W, cam.position.distanceTo(head), 60, 90); snStorm(t, cam, .22, .25);
    paint(ctx, M, W);
  },
  // 尾奏：回到真的阁楼（梦醒了，屋子好好的），烛火灭了，她在月光里睡着；后面的窗被霜从四边封住，只剩「冬眠」「司南」几个字透明，透出外面的雪夜和月亮；镜头慢慢推向窗，最后暗下去
  end(ctx, s, M) {
    const t = s.t, lt = t - s.t0, d = RM.d, T = s.dur, te = s.t0 + T, cl = ss(s.t0, s.t0 + 8.5, t), close = .3 * cl + .7 * M.ease.inOut2(cl), fade = .72 * M.ease.inOut2(ss(te - 7, te, t)), push = M.clamp(lt / T);   // 匀速推镜一直推到最后一帧；最后不全黑，停在暗下来的霜窗上，字里还透着外面下的雪（审片：开头和结尾不能停住）
    const cam = RM.cam; cam.fov = 30; cam.position.set(...lerpV([62, 30, 68], [19, 24.5, 31], push)); cam.lookAt(...lerpV([23, 9, 15], [-1, 25.5, -2], push)); cam.updateProjectionMatrix();
    moonThrough(cam, V3(...glassPt(250, 560, -1.9)), 2.0);   // 月亮躲在「冬」字后面
    const wins = []; ST.sc.traverse(o => { if (o.userData.wins) wins.push(...o.userData.wins); });   // 夜深了，对面楼的灯一盏盏熄掉，整座城都睡了（亮窗透过「南」字太金，用户 11/28）
    wins.forEach((m, i) => { m.userData.ei0 ??= m.emissiveIntensity; const t1 = s.t0 + 1 + 6 * KIT.hash(i, 77); m.emissiveIntensity = m.userData.ei0 * (1 - ss(t1, t1 + .8, t)); });
    roomCommon(M, t, { fog: .92, frost: .3 + .7 * close, lit: .3 * (1 - fade), lamp: 240, cold: 0, candle: 0, exposure: 1 - fade, look: LOOK4, mask: (g) => endFrost(g, M, close) }); moonHome(); glassInDepth(true, 2 + 2 * push); RM.backMat.uniforms.uGain.value = 1 - fade; RM.glass.uniforms.uCold.value.set('#c8d8f0').multiplyScalar(1 - fade);   // 窗玻璃（霜）和窗外的背景板不吃曝光，暗场时单独压下去
    moonlight(1, .85 - .35 * close);   // 窗棂的月光影子落在茶杯床上，霜合拢时暗一点
    inBed(d, { y: 6.4, z: 3.6, yaw: -.67 });
    d.userData.pose({ t, quilt: 1, lean: -Math.PI / 2 + .18, legs: Math.PI / 2 - .5, yaw: .3, roll: .05, blink: 1, ear: -1, smile: .1, breath: .5 + .5 * Math.sin(lt * 1.6), armR: [.95, -.32, 0], armL: [.95, -.32, 0], grip: .8, tail: 1 });
    if (!RM.handFeather) { RM.handFeather = featherMesh(); RM.sc.add(RM.handFeather); } holdFeather(d, RM.handFeather);   // 睡着了手里还攥着燕羽（接上一镜，原来换回阁楼就没了，用户 11/28）
    RM.sc.updateMatrixWorld(true); const head = d.userData.P.head.getWorldPosition(V3()), fk = M.ease.inOut2(ss(s.t0 + 3, s.t0 + 9, t));
    focusOn(RM, cam.position.distanceTo(head) * (1 - fk) + cam.position.distanceTo(V3(-2, 26, -1.9)) * fk, 60, 90);
    paint(ctx, M, RM); after4(); RM.handFeather.visible = false; RM.backMat.uniforms.uGain.value = 1; RM.glass.uniforms.uCold.value.set('#c8d8f0'); for (const m of wins) m.emissiveIntensity = m.userData.ei0;   // 灯放回去（别的镜头还要拍小巷）
  },
};
