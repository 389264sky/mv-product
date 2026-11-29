// shots6.js —— 第六段（副歌二后半 line24–26 + 副歌三前半 line27–30，bar54–bar62）：雪夜小巷 → 埋进围巾 → 空燕窝 → 落叶涌进屋 → 叶子变燕子飞走 → 雪屋顶上目送、镜头升起看整座城。
// 用到 scene.js 的 ss / lerpV / lampFlick / lampGlow，shots2.js 的 V3 / roomCommon，shots3.js 的 put / blinkAt，winter.js 的零件。本段改过的雪、燕窝、围巾、窗外的光拍完就放回去。
const S6 = {
  // line24 你听啊冬至的白雪：隔着巷子从路灯后面看她亮着的阁楼窗和屋檐下的空燕窝，她的影子在窗里；「白雪」雪一下变密，灯和窗都被雪幕罩住
  snowfall(ctx, s, M) {
    stReset(); ST.herSil.visible = true; const t = s.t, lt = t - s.t0, tw = M.word(24, '白'), dense = M.ease.inOut2(ss(tw - .2, tw + .6, t));
    ST.snowDense.material.uniforms.uAlpha.value = .85 * dense; ST.sc.fog.density = .0019 + .0035 * dense;
    const k = M.ease.inOut2(M.clamp(lt / s.dur)), cam = ST.cam; cam.fov = 34;
    cam.position.set(22 - 7 * k, 36 + 4 * k, 128 - 4 * k); cam.lookAt(-30 - 2 * k, 70 + 2 * k, 76); cam.updateProjectionMatrix();
    focusOn(ST, cam.position.distanceTo(V3(-33, 76, 76)), 30, 60); streetTick(t, lampFlick(M, t), lampGlow(M, t)); ST.snowDense.userData.set(t, cam, ST);
    paint(ctx, M, ST); ST.snowDense.material.uniforms.uAlpha.value = 0; ST.sc.fog.density = .0019; ST.herSil.visible = false;   // 小巷还会被屋里的镜头拍成窗外背景板：改过的雾、剪影拍完放回去
  },
  // line25 你听它掩饰着哽咽：窗台上她的脸部近景，身后窗外大雪；「掩」她把脸慢慢埋进围巾（围巾往上提），眼角一颗玻璃珠一样的泪滑下来；「哽咽」肩膀抽两下
  hide(ctx, s, M) {
    const t = s.t, lt = t - s.t0, d = RM.d, tm = M.word(25, '掩'), th = M.word(25, '哽');
    RM.backCam.position.set(HER.x + 6, HER.winY + 2, HER.z); ST.snowDense.material.uniforms.uAlpha.value = .85; ST.snowDense.userData.set(t, RM.backCam, null);   // 窗外的背景板也下大雪（背景板拍之前摆好）
    roomCommon(M, t, { fog: .3, frost: .7, lamp: 1100, cold: 2600, candle: .55 }); ST.snowDense.material.uniforms.uAlpha.value = 0;
    d.position.set(2.2, 15.3, 2.8); d.rotation.set(0, .12, 0);
    const bury = M.ease.inOut2(ss(tm - .2, tm + 1.3, t)), sob = Math.exp(-(((t - th) / .13) ** 2)) + .7 * Math.exp(-(((t - th - .5) / .13) ** 2)), br = .5 + .5 * Math.sin(lt * 2.2);
    d.userData.pose({ t, yaw: .1 - .06 * bury, pitch: -.08 - .1 * bury + .08 * sob, roll: .05 * bury, smile: -.35, blink: Math.max(.25 + .1 * bury, blinkAt(t, s.t0, 2.6, .3), .8 * Math.exp(-(((t - th - .2) / .25) ** 2))), ear: -.3 - .08 * sob, breath: br + 1.1 * sob,
      armR: [.75 + .35 * bury, -.45, 0], armL: [.75 + .35 * bury, -.45, 0], grip: .75, tail: .6 });   // 两手往上拢着围巾
    const P = d.userData.P; P.head.position.y -= .25 * bury + .1 * sob; d.position.y -= .1 * sob;   // 头往下缩进围巾；抽一下整个人一沉
    RM.scarf.scale.set(1 + .15 * bury, 1 + .45 * bury, 1 + .5 * bury); RM.scarf.position.y = 4.15 + .62 * bury;   // 围巾整个往上提、往前鼓，盖住嘴和鼻头（前沿原来比鼻头靠后，口鼻从围巾里穿出来，用户 11/28）
    const tt = tm + .9, ft = M.ease.inOut2(ss(tt, tt + 2.6, t)); RM.tear.visible = t > tt; RM.tear.position.set(-.12, -.42 - 1.25 * ft, .36 - .1 * ft); RM.tear.scale.set(.85, 1.1 + .25 * ft, .7).multiplyScalar(1 - .5 * ss(.85, 1, ft));   // 右眼下眼角冒出来，顺着脸颊慢慢滑到围巾里
    d.updateMatrixWorld(true); const head = P.head.getWorldPosition(V3()).add(V3(0, .3, 0)), k = M.ease.inOut2(M.clamp(lt / s.dur)), cam = RM.cam; cam.fov = 30;
    cam.position.copy(head).add(V3(-2.4 + .7 * k, .9 - .3 * k, 10.5 - 2.2 * k)); cam.lookAt(head); cam.updateProjectionMatrix();
    focusOn(RM, cam.position.distanceTo(P.eyeBalls[0].getWorldPosition(V3())), 110, 120);   // 对焦在眼睛上
    P.whiskers.forEach(w => { w.visible = bury < .45; });   // 围巾提上来盖住口鼻后胡须收进围巾里（原来浮在围巾面上，审片 11/28）
    paint(ctx, M, RM); RM.scarf.scale.set(1, 1, 1); RM.scarf.position.y = 4.15; RM.tear.visible = false; P.whiskers.forEach(w => { w.visible = true; });
  },
  // line26 在没有你的世界：屋檐下的空燕窝微距，雪一片片落进去，把窝慢慢填满，窝里那根燕羽被雪盖住；旁边是她亮着的小窗
  empty(ctx, s, M) {
    stReset(); ST.herSil.visible = true; ST.herGlass.emissiveIntensity = 1.1; const t = s.t, lt = t - s.t0, N = ST.nest, sn = N.userData.snow, fill = M.ease.inOut2(M.clamp((lt + .3) / (s.dur - .6)));
    sn.scale.set(.6 + .4 * fill, .3 + .75 * fill, .6 + .4 * fill); sn.position.y = -3.2 + 3.2 * fill; ST.nestFeather.visible = true;   // 雪从窝底一点点堆上来，最后鼓出窝沿
    ST.snowDense.material.uniforms.uAlpha.value = .45;
    const k = M.ease.inOut2(M.clamp(lt / s.dur)), np = N.getWorldPosition(V3()), cam = ST.cam; cam.fov = 30;
    cam.position.set(np.x + 17 - 5 * k, np.y + 5.5 - 1 * k, np.z - 7 + 2.5 * k); cam.lookAt(np.x + 1.5, np.y - 1.8, np.z + 3.5 + 1 * k); cam.updateProjectionMatrix();   // 斜上方往窝里看，她的窗在右下
    focusOn(ST, cam.position.distanceTo(np), 55, 80); streetTick(t, lampFlick(M, t), lampGlow(M, t)); ST.snowDense.userData.set(t, cam, ST);
    paint(ctx, M, ST); sn.scale.set(1, 1, 1); sn.position.y = 0; ST.nestFeather.visible = false; ST.snowDense.material.uniforms.uAlpha.value = 0; ST.herGlass.emissiveIntensity = 2.4; ST.herSil.visible = false;
  },
  // line27 你听啊秋末的落叶（副歌三大时刻）+ line28 你听它叹息着离别（cont）：霜窗一下化开，窗外换成秋天的大树，满窗落叶涌进屋子，绕着她卷成漩涡；
  // 叶子里有十片一片片变成燕子，绕她飞一圈，「离别」带着剩下的叶子从窗口飞出去，霜重新长回来。两镜同一套公式（按绝对时间），接缝处连续
  indoor(ctx, s, M) {
    const t = s.t, d = RM.d, t27 = M.song.lines[26].t0, t28 = M.song.lines[27].t0, tlf = M.word(27, '落'), tl = M.word(28, '离'), C0 = V3(2.2, 0, 2.8);
    const open = M.ease.inOut2(ss(t27 - .15, t27 + .55, t)), refrost = M.ease.inOut2(ss(tl + .5, tl + 1.6, t)), win = open * (1 - refrost);
    roomCommon(M, t, { fog: .45 * (1 - win), frost: .35 * (1 - win) + .3 * refrost, lit: .35 + .45 * refrost, lamp: 1300, cold: 2200 * (1 - win), candle: .6 });   // 开头雾玻璃压暗：窗只从暗往亮走（雾化开时原来先亮后暗，审片报闪）
    if (win > 0) { autumnBacking(t, t27 - .05); RM.backMat.uniforms.uGain.value = .25 + .75 * ss(.15, .9, open); }   // 窗外不再是雪夜：秋天的大树，叶子正被风刮下来
    const L = RM.coldL; L.color.set('#ffc27a'); L.intensity = 2200 * (1 - win) + 5200 * win; L.color.lerpColors(C('#8aa6e8'), C('#ffc27a'), win);   // 暖金色的光从窗口灌进来
    const up = M.ease.inOut2(ss(tlf - .3, tlf + .6, t)) * (1 - M.ease.inOut2(ss(t28 + .4, t28 + 1.2, t)));
    // 镜头：屋里看向窗，她在中间偏左；两句里慢慢绕着她往右转（≈ 7°/秒），带一点往上看漩涡
    const ang = -.42 + .9 * M.clamp((t - t27) / (M.word(29, '只') - t27)), cam = RM.cam, hp = V3(C0.x, 20.5, C0.z); cam.fov = 34;
    cam.position.set(C0.x + Math.sin(ang) * 23, 22.5 + 2 * up, C0.z + Math.cos(ang) * 23); cam.lookAt(hp.x - .5, hp.y + 2.5 + 3 * up, hp.z - 4); cam.updateProjectionMatrix();
    // 叶子：一片片从窗口冲进来（先密后疏），绕着她转成漩涡、越转越开、往上飘；有十片变成燕子；「离别」剩下的叶子被吸回窗外
    const Lv = RM.leaves, n = Lv.count, mx = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = V3(0, 0, 0), sv = V3(1, 1, 1), birds = [];
    Lv.visible = t > t27 - .2; const cp = cam.position;
    for (let i = 0; i < n; i++) { const h = (k) => KIT.hash(i, 910 + k), te = t27 + .1 + 2.2 * h(1) ** 1.6, tau = i < 130 ? t - te : -1; let sc = 0;
      if (tau > 0) { const p0x = -8 + 16 * h(2), p0y = 15 + 22 * h(3), p0z = -2.5, a0 = Math.atan2(p0x - C0.x, p0z - C0.z), r0 = Math.hypot(p0x - C0.x, p0z - C0.z), R = 4.5 + 8 * h(4), w = (1.3 + 1.1 * h(5)) * (1 + .5 * ss(tlf - .5, tlf + .5, t));
        const r = r0 + (R - r0) * (1 - Math.exp(-1.8 * tau)), a = a0 + w * (tau - (1 - Math.exp(-tau)) * .8), y = p0y + (16 + 15 * h(7) - p0y) * (1 - Math.exp(-1.2 * tau)) + 1.6 * Math.sin(1.7 * tau + 6 * h(6));
        v.set(C0.x + Math.sin(a) * r, y, C0.z + Math.cos(a) * r); sc = (.8 + .5 * h(8)) * Math.min(1, tau * 4) * ss(7, 12, v.distanceTo(cp));   // 贴着镜头的那几片淡掉，不糊成大块
        const ex = M.ease.in2(ss(tl - .3 + .6 * h(9), tl + .7 + .6 * h(9), t)); v.lerp(V3(-2 + 4 * h(2), 22 + 10 * h(3), -40), ex); sc *= 1 - ss(.75, 1, ex);   // 「离别」被吸回窗外
        if (i < 10) { const tm = t28 + .6 + .13 * i, mk = ss(tm, tm + .4, t); birds.push([v.clone(), a, mk, ex]); sc *= 1 - mk; }   // 前十片变燕子：叶子缩没、燕子在同一处长出来
        e.set(tau * (2 + 3 * h(10)) + 6 * h(11), tau * (1.5 + 2 * h(12)), tau * 2 + 6 * h(13)); q.setFromEuler(e); }
      sv.setScalar(sc); mx.compose(v, q, sv); Lv.setMatrixAt(i, mx); }
    Lv.instanceMatrix.needsUpdate = true;
    RM.flock.forEach((b, j) => { const B = birds[j]; b.visible = !!B && B[2] > 0 && B[3] < .95; if (!b.visible) return; const [p, a, mk, ex] = B;
      b.position.copy(p); b.scale.setScalar(.55 * mk); b.quaternion.setFromEuler(new THREE.Euler(-.1 * ex, (a + Math.PI / 2) * (1 - ex) + Math.PI * ex, .25 * (1 - ex), 'YXZ'));   // 顺着漩涡转的方向飞，出窗时转向窗外
      b.userData.pose({ fold: 0, flying: true, flap: .9 * Math.sin(t * 28 + j * 1.7) }); });
    // 她：窗一开先往后一缩、抬手挡、眯眼；接着睁开眼跟着叶子转头，嘴角翘起来（是回忆）；「落叶」仰头看漩涡；叶子变燕子时耳朵竖起、睁大眼；「离别」回头看着它们飞出窗
    const flinch = Math.sin(Math.PI * ss(t27 - .1, t27 + 1.1, t)), wonder = M.ease.inOut2(ss(t27 + .8, t27 + 1.8, t));
    const amaze = M.ease.inOut2(ss(t28 + .5, t28 + 1.2, t)), back = M.ease.inOut2(ss(tl - .6, tl + .5, t));
    d.position.set(2.2, 15.3, 2.8); d.rotation.set(0, .3 - .55 * back, 0);
    d.userData.pose({ t, lean: -.1 * flinch + .06 * amaze, yaw: (.35 * Math.sin((t - t27) * 1.6) * wonder) * (1 - amaze) - 1.0 * back, pitch: -.05 + .45 * up + .2 * amaze - .1 * back, roll: .06 * Math.sin((t - t27) * 1.1) * wonder,
      blink: Math.max(.8 * flinch, blinkAt(t, s.t0, 3.4, .7) * (1 - flinch)), smile: .05 + .4 * wonder - .35 * back, ear: -.2 + .9 * wonder - .7 * flinch - .5 * back, armR: [.35 + .95 * flinch + .25 * amaze, -.15, 0], armL: [.35 + .7 * flinch, -.15, 0], spread: .6 * flinch + .4 * amaze, tail: .45 + .25 * wonder });
    d.updateMatrixWorld(true); const hc = d.userData.P.head.localToWorld(V3(0, .75, .4));   // 绕着转的叶子不许穿进头（原来漩涡里偶尔有一片插进额头，审片 11/28）：落在头这个球里的推到球面外
    for (let i = 0; i < n; i++) { Lv.getMatrixAt(i, mx); mx.decompose(v, q, sv); const dv = v.clone().sub(hc), dl = dv.length(); if (dl < 3.2) { v.copy(hc).addScaledVector(dv, 3.2 / Math.max(dl, 1e-3)); mx.compose(v, q, sv); Lv.setMatrixAt(i, mx); } }
    focusOn(RM, cam.position.distanceTo(hp), 50, 80);
    paint(ctx, M, RM); RM.backMat.uniforms.uGain.value = 1; L.color.set('#8aa6e8'); Lv.visible = false; for (const b of RM.flock) b.visible = false;
  },
  // line29 只剩我独自领略：她一个人坐在自家雪屋顶的屋脊上，仰头看月亮那边一小队燕子越飞越远，「独自」缩成一点不见了；
  // line30 海与山 风和月（panorama，cont）：镜头从她身后升起、转着往上，整座雪夜小城在月光下铺开（下一拍就是暴雪）
  roof(ctx, s, M) {
    stReset(); const t = s.t, D = RM.d, W = ST, t29 = M.song.lines[28].t0, tdu = M.word(29, '独'), t30 = M.song.lines[29].t0, t62 = M.song.downbeats[61];
    put(W, D); D.visible = true; RM.cup.visible = false; W.herSil.visible = false;
    const seat = roofSeat(); D.position.copy(seat).add(V3(0, .2, 0)); D.rotation.set(0, Math.PI, 0);   // 坐在屋脊雪上，脸朝 -z（月亮那边）
    const mp = W.moon.position, dirM = mp.clone().sub(seat).normalize(), gone = ss(tdu - .5, tdu + .6, t), droop = M.ease.inOut2(ss(tdu, tdu + 1.2, t));
    D.userData.pose({ t, pitch: .55 - .4 * droop, yaw: .1 * Math.sin(t * .4), roll: -.05 * droop, ear: -.15 - .5 * droop, smile: -.2, blink: Math.max(blinkAt(t, t29, 3.3, .2), .25 * droop), armR: [.55, -.35, 0], armL: [.55, -.35, 0], grip: .6, tail: .55, legs: .1 });
        // 镜头：先在她右后方低处，越过肩膀看月亮和燕队，慢慢推；line30 起从她身后升起、绕着往右转，拉成整座城的俯瞰（转速 ≤ 50°/秒）
    const pk = M.ease.in2(ss(t30 - .2, t62 + .4, t)), a = .4 + .85 * pk, R = 26 + 50 * pk, H = 4 + 90 * pk, push = M.clamp((t - t29) / (t30 - t29));
    const cam = W.cam; cam.fov = 34; cam.position.set(seat.x + Math.sin(a) * R * (1 - .12 * push * (1 - pk)), seat.y + H, seat.z + Math.cos(a) * R * (1 - .12 * push * (1 - pk)));
    const look = seat.clone().add(V3(0, 9, 0)).addScaledVector(dirM, 30).lerp(V3(seat.x - 30, 25, seat.z - 260), pk); cam.lookAt(look); cam.updateProjectionMatrix();   // 升起来以后往远处看：一整片雪屋顶一直铺到月亮下面
    AU.flock.forEach((b, i) => { const j = i ? Math.ceil(i / 2) : 0, sd = i ? (i % 2 ? -1 : 1) : 0, f = (t - t29) / 3.2, dist = 120 + 380 * f * f + 80 * f, p = seat.clone().addScaledVector(dirM, dist).add(V3(sd * j * 7 - 10, -j * 2 + 8 + 2 * Math.sin(t * 1.3 + i), 0));
      if (b.parent !== W.sc) W.sc.add(b); b.visible = gone < 1 && t < t30 && i < 11; b.position.copy(p); b.scale.setScalar(1 - .6 * gone); b.lookAt(p.clone().add(dirM)); b.userData.pose({ fold: 0, flying: true, flap: .9 * Math.sin(t * 24 + i * 1.3) }); });   // 借秋天那镜的燕队：从她身后朝月亮飞远，「独自」缩没
    focusOn(W, cam.position.distanceTo(seat) * (1 - pk) + 150 * pk, 16 - 8 * pk, 50); streetTick(t, lampFlick(M, t), lampGlow(M, t));
    const hush = M.ease.inOut2(ss(t62 - .6, t62, t)), su = [W.snow, W.snowFar].map(o => o.material.uniforms.uAlpha), sa = su.map(u => u.value);   // 暴雪前一静：最后 0.6 秒暗下来、雪停住（大时刻前先收）
    W.exposure *= 1 - .4 * hush; su.forEach(u => { u.value *= 1 - .85 * hush; });
    paint(ctx, M, W); su.forEach((u, i) => { u.value = sa[i]; }); for (const b of AU.flock) { b.visible = false; AU.sc.add(b); } D.visible = false;   // 燕队放回秋树世界
  },
};
