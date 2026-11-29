// shots3.js —— 第三段镜头（副歌一 line9–line15）：春天花田 → 纸蝴蝶 → 斜阳树枝 → 冻在窗上的纸蝶 → 夏夜屋顶吊线纸月 → 月亮收走萤火 → 弯月变笑脸。
const put = (W, ...os) => { for (const o of os) if (o.parent !== W.sc) W.sc.add(o); };   // 睡鼠、燕子、纸蝴蝶各只有一只，哪个世界拍就放进哪个
const blinkAt = (ta, t0, per, off = 0) => { const x = (((ta - t0 + off) % per) + per) % per; return x < .1 ? smooth01(x / .1) : x < .16 ? 1 : x < .36 ? 1 - smooth01((x - .16) / .2) : 0; };   // 眨眼：0.1 秒合上、停一下、0.2 秒慢慢睁开
const S3 = {
  // line9 你看啊春日的蝴蝶（大时刻）：手印化开，整个春天涌进来。花田里她抬手指着高高的雏菊，「蝴蝶」焦点移过去，纸蝴蝶慢慢张开翅膀
  spring(ctx, s, M) {
    const t = s.t, ta = st12(t), D = RM.d; RM.cup.visible = false; put(SP, D, BIRD); D.visible = true; BIRD.visible = false; BF.visible = true;
    const tk = M.word(9, '看'), tb = M.word(9, '蝴'), pt = M.ease.inOut2(ss(tk - .25, tk + .7, ta)), op = M.ease.inOut2(ss(tb - .1, tb + .9, ta));
    D.position.set(0, gh(0, 0) - .25, 0); D.rotation.set(0, .75, 0);
    D.userData.pose({ t, yaw: .35 + .1 * pt, pitch: .18 + .22 * pt, smile: .35 + .35 * op, blink: blinkAt(ta, s.t0, 3.1, 1.2), armL: [1.25 * pt, .25 + .2 * pt, 0], armR: [.35, -.2, 0], breath: Math.sin(ta * 2.4) * .5 + .5 });
    if (BF.parent !== SP.heroHead) SP.heroHead.add(BF); BF.position.set(0, .3, 0); BF.rotation.set(0, 2.2, 0); BF.scale.setScalar(.9 / 1.15); BF.userData.U.uSat.value = 1; BF.userData.wm.emissiveIntensity = .3;
    BF.userData.set(1.38 - 1.2 * op + (op > .99 ? .25 * (.5 + .5 * Math.sin((ta - tb) * 3.2)) : 0) + .03 * Math.sin(ta * 21) * (1 - op));
    const cam = SP.cam, k = M.ease.inOut2(M.clamp((t - s.t0 + .9) / (s.dur + .9))); cam.fov = 32;
    cam.position.set(-6 + 3 * k, 6.5 + 1.5 * k, 24 - 7 * k); cam.lookAt(3 + 2 * k, 10 + 2 * k, .5 - 2.5 * k); cam.updateProjectionMatrix();
    SP.sc.updateMatrixWorld(true);
    const head = D.userData.P.head.getWorldPosition(V3()), bf = BF.getWorldPosition(V3()), rf = M.ease.inOut2(ss(tb - .35, tb + .6, t));
    focusOn(SP, cam.position.distanceTo(head) * (1 - rf) + cam.position.distanceTo(bf) * rf, 70, 90);
    SP.sunAt(V3(3, 6, 2), 30); SP.exposure = 1; springTick(t, cam, { beams: .16 });
    paint(ctx, M, SP);
  },
  // line10 你看它颤抖着飞越：跟着纸蝴蝶横移，近处的花一朵朵虚着划过；「飞越」燕子从后面一个俯冲掠过去
  butterfly(ctx, s, M) {
    const t = s.t, ta = st12(t), D = RM.d; put(SP, D, BF, BIRD); D.visible = false; BIRD.visible = true; BF.visible = true;
    const u = ta - s.t0, ph = u * 4.6 * Math.PI * 2, fl = Math.sin(ph + .45 * Math.sin(ph));   // 扑翅每秒 4.6 下，下扑快、上抬慢；身子跟着扑翅一下一下往上送
    const bx = -30 + 15.5 * u, by = 15 + 2.6 * Math.sin(u * 2.3) - .28 * fl + .35 * M_noise(u * 3 + 5), bz = -18 + 3.5 * Math.sin(u * .8);
    BF.position.set(bx, by, bz); BF.rotation.set(-.15 + .25 * Math.cos(u * 2.3), Math.PI / 2 + .25 * Math.sin(u * .8), .18 * Math.sin(u * 3.1), 'YXZ'); BF.scale.setScalar(1.15); BF.userData.U.uSat.value = 1; BF.userData.wm.emissiveIntensity = .35;
    BF.userData.set(.6 + .62 * fl + .05 * M_noise(u * 11));
    const tf = M.word(10, '飞'), w = M.clamp((t - (tf - .5)) / 1.5), cx = -30 + 15.5 * (t - s.t0);
    const A = V3(cx - 60, 50, -75), B = V3(cx + 5, 9, -42), Cc = V3(cx + 85, 46, -70), q = (a) => A.clone().multiplyScalar((1 - a) ** 2).add(B.clone().multiplyScalar(2 * a * (1 - a))).add(Cc.clone().multiplyScalar(a * a));
    const bp = q(w), bn = q(Math.min(1, w + .02)).sub(q(Math.max(0, w - .02)));
    BIRD.visible = w > 0 && w < 1; BIRD.position.copy(bp); BIRD.rotation.set(0, Math.atan2(bn.x, bn.z), 0, 'YXZ'); BIRD.rotateX(-Math.atan2(bn.y, Math.hypot(bn.x, bn.z))); BIRD.rotateZ(-.5 * (w - .5));
    BIRD.userData.pose({ t, flap: .9 * Math.sin(ta * Math.PI * 2 * 3), fold: w > .4 && w < .62 ? .35 : 0, flying: true });
    const cam = SP.cam; cam.fov = 30; const cxs = -30 + 15.5 * (t - s.t0);
    const uc = t - s.t0, byc = 15 + 1.8 * Math.sin(uc * 2.3);   // 镜头跟它慢的起伏，不跟每格的颤
    cam.position.set(cxs - 6, 12.5 + .5 * (byc - 15) + .6 * Math.sin(uc * 1.1), 1.5); cam.lookAt(cxs + 1.5, byc - .6, -18); cam.updateProjectionMatrix();
    focusOn(SP, cam.position.distanceTo(BF.position), 60, 90);
    SP.sunAt(V3(cxs, 8, -15), 36); SP.exposure = 1 - .1 * (1 - M.ease.inOut2(ss(s.t0 + .2, s.t0 + 1.4, t))); springTick(t, cam, { beams: .2 });   // 开头 0.6 秒近处还没有花挡着、整屏偏亮，甩镜一落地亮一下又暗回去（审片 97.1s 闪）：曝光从 0.9 慢慢回到 1
    paint(ctx, M, SP);
  },
  // line11 和风与暖阳倾斜：逆光仰拍开花的树枝，她和燕子并排坐着，花瓣被风吹着飘；「倾斜」太阳往下沉一点，光柱更斜更亮
  sunbeam(ctx, s, M) {
    const t = s.t, ta = st12(t), D = RM.d; RM.cup.visible = false; put(SP, D, BIRD, BF); D.visible = true; BIRD.visible = true; BF.visible = true;
    const tq = M.word(11, '倾'), sl = M.ease.inOut2(ss(tq - .3, tq + 1.8, t)), tr = SP.tree, cv = tr.userData.curve; tr.updateMatrixWorld(true);
    const seat = (u) => tr.localToWorld(cv.getPointAt(u).clone()).add(V3(0, tr.userData.brR(u), 0));
    const pD = seat(.3), pB = seat(.43), lean = M.ease.inOut2(ss(s.t0 + .4, s.t0 + 2.2, ta));
    D.position.copy(pD).add(V3(0, -.35, 0)); D.rotation.set(0, .12, 0);
    D.userData.pose({ t, yaw: -.25 * lean, pitch: .12, roll: -.18 * lean, smile: .55, blink: Math.max(.15 * lean, blinkAt(ta, s.t0, 2.9, .6)), armL: [.35, -.1, 0], armR: [.35, -.15, 0], breath: Math.sin(ta * 2.2) * .5 + .5 });
    BIRD.position.copy(pB).add(V3(0, 1.3, 0)); BIRD.rotation.set(0, -.75, 0); BIRD.userData.pose({ t, fold: 1, yaw: .35 + .1 * Math.sin(ta * 1.3), pitch: .05, roll: .12 * lean });
    BF.position.copy(seat(.62)).add(V3(.5, 4.5 + .8 * Math.sin(ta * 2.6), 2.5)); BF.rotation.set(0, -1.9 + .4 * Math.sin(ta * 1.1), 0); BF.scale.setScalar(.8); BF.userData.U.uSat.value = 1; BF.userData.wm.emissiveIntensity = .4;
    { const ph = ta * 3.2 * Math.PI * 2; BF.userData.set(.7 + .55 * Math.sin(ph + .45 * Math.sin(ph))); }
    SP.sunDir.set(-.18 - .06 * sl, .5 - .1 * sl, -.85).normalize(); SP.sun.color.set(C('#ffd296').lerp(C('#ffb066'), sl)); SP.sun.intensity = 4.6 + .8 * sl; SP.bloom.strength = .32;   // 太阳藏在左上的花团后面，逆光
    const mid = pD.clone().lerp(pB, .45).add(V3(0, 4.2, 0)), cam = SP.cam, k = M.ease.inOut2(M.clamp((t - s.t0 + .5) / (s.dur + .5))); cam.fov = 30;
    cam.position.copy(mid).add(V3(-6 + 8 * k, -11 + 1.5 * k, 27 - 4 * k)); cam.lookAt(mid.clone().add(V3(0, 2.2, 0))); cam.updateProjectionMatrix();
    focusOn(SP, cam.position.distanceTo(mid), 60, 90);
    SP.fill.intensity = 1.3; SP.sunAt(mid, 26); SP.exposure = 1.05; springTick(t, cam, { wind: 1.5, beams: .5 + .4 * sl });
    paint(ctx, M, SP); SP.fill.intensity = .7; SP.sunDir.set(.6, .5, .55).normalize(); SP.sun.color.set('#ffe1b4'); SP.sun.intensity = 4.2; SP.bloom.strength = .16;
  },
  // line12 却冰冷 的季节：屋里贴近窗看：纸蝴蝶冻在窗外的玻璃上，颜色一点点褪成冷蓝、结上白霜，玻璃上的霜也往里长；「季节」焦点越过它，落到窗外的雪夜小巷
  frozen(ctx, s, M) {
    const t = s.t, ta = st12(t), D = RM.d, tc = M.word(12, '冰'), tj = M.word(12, '季'), ice = M.ease.inOut2(ss(tc - .4, tc + 2.2, t)), rf = M.ease.inOut2(ss(tj - .3, tj + 1.3, t));
    roomCommon(M, t, { lamp: 2100 - 1400 * ice, cold: 2500 + 1000 * ice }); put(RM, BF); BF.visible = true; D.visible = false;   // 冷下来：屋里暖光退、窗外冷光进
    BF.position.set(4.2, 22.2, -1.72); BF.scale.setScalar(.85); BF.userData.set(0); BF.userData.wm.emissiveIntensity = 0;   // 剪纸蝴蝶贴在玻璃里面
    BF.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3(-1, 0, 0), V3(0, 0, 1), V3(0, 1, 0))); BF.rotateY(-.3);   // 翅膀正面朝屋里
    const U = BF.userData.U; U.uSat.value = 1 - .88 * ice; U.uTint.value.setRGB(.62 + .38 * (1 - ice), .8, 1.3); U.uIce.value = ice;
    const g = RM.glass.uniforms; g.uFrost.value = .2 + .95 * ice; g.uFog.value = .02 + .2 * ice;   // 开头玻璃是清的，看得见窗外的雪夜；霜和雾随「冰冷」长上来
    const cam = RM.cam, k = M.ease.inOut2(M.clamp((t - s.t0 + .9) / (s.dur + .9))); cam.fov = 30;
    cam.position.set(6.6 - .8 * k + 1.2 * rf, 23.4 - .2 * k + .6 * rf, 9.6 - 2.2 * k + 3.5 * rf); cam.lookAt(4.0 - .6 * rf, 22.4 + 1.2 * rf, -2.3); cam.updateProjectionMatrix();   // 「季节」慢慢退开，露出整片结霜的窗
    focusOn(RM, cam.position.distanceTo(BF.position), 110, 120);   // 焦点一直在蝴蝶上：故事就是它褪色、结霜
    RM.exposure = 1 - .1 * ice;
    paint(ctx, M, RM); U.uIce.value = 0; U.uTint.value.setRGB(1, 1, 1);
  },
  // line13 你看啊仲夏的弯月 / line14 你看它把欢愉偷窃（同一个屋顶接着演）：
  //   13：她和燕子背对镜头坐在屋脊上，卡纸弯月沿着细线从天上降下来，满屋顶萤火
  //   14：侧面，月亮荡过来，萤火一只只被它收进去，月亮越来越亮；她伸手去够面前最后一只，「窃」也被收走
  summer(ctx, s, M) {
    const t = s.t, ta = st12(t), D = RM.d, st = !!s.params.steal; RM.cup.visible = false; put(SU, D, BIRD); D.visible = true; BIRD.visible = true;
    const t13 = M.song.lines[12].t0, tw = M.word(13, '弯'), tq = M.word(14, '窃'), t14 = M.song.lines[13].t0;
    const down = M.ease.out3(ss(t13 - .8, tw + .6, t)), pv = V3(-2, RIDGE.y + 175, -26), len = 49 + 84 * down, rest = V3(-2, RIDGE.y + 26, -26);   // 吊线放长，月亮从画外降下来，停在他们前上方
    const e14 = M.ease.inOut2(ss(t14, t14 + 2.4, t)), amp = .02 * (1 - down * .6) * (1 - e14) + .16 * e14, sw = amp * Math.sin((t - t13) * 1.5);   // 两镜同一套公式，接缝处连续
    SU.moon.position.copy(pv); SU.moon.rotation.set(0, .15 * Math.sin(t * .4) + 1.0 * e14, sw); const glowK = st ? ss(t14 + .3, tq + .4, t) : 0;   // 纸月在线上会自己转：侧面那镜转过来对着镜头
    SU.moon.userData.pose(len, -.35 + .1 * Math.sin(t * .5), .8 + .7 * glowK, 0, SU.cam, .7); SU.moon.updateMatrixWorld(true);
    const mp = SU.moon.userData.moon.getWorldPosition(V3());
    D.position.set(-3.4, RIDGE.seat, .2); D.rotation.set(0, Math.PI + .15 - .5 * M.ease.inOut2(ss(t14, t14 + 1.4, ta)), 0);
    const hk = ss(t14 + .3, t14 + 1.1, ta);   // 侧面那镜屋脊正对镜头，两只会叠在一起：燕子一跳，落到前坡上
    BIRD.position.copy(V3(-9.6, RIDGE.y + 1.4 + 1.42, .1).lerp(V3(-5.5, RIDGE.y + .55 - 6.5 * RIDGE.rh / 23.5 + 1.42, -6.5), hk)).add(V3(0, 2.4 * Math.sin(Math.PI * hk), 0)); BIRD.rotation.set(0, Math.PI - .25 + .65 * hk, 0);
    // 演：13 句耳朵跟着月亮慢慢竖起来；14 句先盯着面前那只萤火，伸手前往后收一下（预备），再探身、手指张开去够；「窃」扑空、手握住，接着整个人塌下去、耳朵耷拉
    const hp = V3(-3.4, RIDGE.seat + 5.5, .2), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    const reach = st ? M.ease.inOut2(ss(tq - 1.5, tq - .4, ta)) * (1 - M.ease.inOut2(ss(tq + .3, tq + 1.4, ta))) : 0, pre = st ? ss(tq - 2.1, tq - 1.6, ta) * (1 - ss(tq - 1.6, tq - 1.1, ta)) : 0;
    const lost = st ? M.ease.inOut2(ss(tq + .4, tq + 1.9, ta)) : 0, lookF = st ? M.ease.inOut2(ss(tq - 2.2, tq - 1.4, ta)) * (1 - M.ease.inOut2(ss(tq + .1, tq + .9, ta))) : 0, miss = st ? ss(tq - .1, tq + .3, ta) : 0;
    const hf0 = V3(-3.6, RIDGE.seat + 8.2, -7.5).add(V3(.8 * Math.sin(t * 1.3), .5 * Math.sin(t * 1.9), .6 * Math.cos(t * 1.1)));
    const lk = mp.clone().lerp(hf0, lookF).sub(hp), yawTo = Math.atan2(lk.x, lk.z) - D.rotation.y, pitchTo = Math.atan2(lk.y, Math.hypot(lk.x, lk.z));
    D.position.y += .25 * reach;
    D.userData.pose({ t, lean: .2 * reach - .07 * pre - .05 * lost, yaw: M.clamp(wrap(yawTo), -.7, .7), pitch: M.clamp(pitchTo, -.2, .65) * .8 - .3 * lost, roll: .12 * reach - .06 * lost,
      smile: .5 - .2 * e14 - .45 * glowK - .2 * lost, ear: st ? .7 * e14 * (1 - lost) - .85 * lost : .45 * down, blink: Math.max(.35 * lost, blinkAt(ta, s.t0, 3.4, .9)),
      armR: [.4 + 1.35 * reach - .15 * pre, -.2 + .35 * reach, 0], armL: [.35 + .2 * reach, -.2, 0], spread: reach * (1 - miss), grip: .3 + .6 * miss * (1 - .5 * lost) });
    const hop = Math.sin(Math.PI * hk), jolt = st ? ss(tq - .1, tq + .1, ta) * (1 - ss(tq + .3, tq + 1.0, ta)) : 0;   // 燕子：跳下前坡；萤火被收走那一下惊得扑两下翅膀
    BIRD.userData.pose({ t, fold: 1 - .75 * hop - .55 * jolt, flap: .7 * Math.sin(ta * 40) * Math.max(hop, jolt), pitch: M.clamp(pitchTo, -.2, .6) * .7 + .2 * jolt, yaw: .1 * Math.sin(ta * .9) });
    // 萤火：13 句自由飘；14 句按从左到右的顺序被荡过来的月亮收走（飞进月亮、熄掉），她面前那只最后走
    const S = SU.ff.userData.S, hero = V3(-3.6, RIDGE.seat + 8.2, -7.5), hf = hero.clone().add(V3(.8 * Math.sin(t * 1.3), .5 * Math.sin(t * 1.9), .6 * Math.cos(t * 1.1)));
    let hfNow = hf;
    SU.ff.userData.set(t, (i, p, b) => {
      if (i === 0) { p = hf.clone(); b = .55 + .45 * Math.sin(t * 2.2) ** 2; }
      if (!st) return [p, b];
      const tc = i === 0 ? tq - .15 : t14 + .6 + (S[i].c.x + 60) / 120 * (tq - t14 - 1.2), k = M.ease.in2(ss(tc, tc + 1.0, t));
      p.lerp(mp, k); if (i === 0) hfNow = p.clone(); return [p, b * (1 - k) + 1.5 * k * (1 - k)];
    });
    SU.ffL[0].position.copy(hfNow); SU.ffL[0].intensity = st ? 30 * (1 - ss(tq - .15, tq + .6, t)) : 30; SU.ffL[1].intensity = 0;
    const cam = SU.cam, k = M.ease.inOut2(s.p); cam.fov = st ? 36 : 36;
    if (!st) { cam.position.set(17 - 3 * k, RIDGE.y + 9 + 1.5 * k, 34 - 3 * k); cam.lookAt(V3(0, RIDGE.y + 6, -2).lerp(mp, .36)); }
    else {   // 从上一镜结尾的机位绕着他们转到侧面（同一个屋顶接着演，不硬切）
      const P0 = V3(14, RIDGE.y + 10.5, 31), P1 = V3(40 - 3 * k, RIDGE.y + 9, -2 - 2 * k), c0 = V3(-3, 0, 0), eo = M.ease.inOut2(ss(t14, t14 + 2.6, t));
      const a0 = Math.atan2(P0.x - c0.x, P0.z - c0.z), a1 = Math.atan2(P1.x - c0.x, P1.z - c0.z), r0 = Math.hypot(P0.x - c0.x, P0.z - c0.z), r1 = Math.hypot(P1.x - c0.x, P1.z - c0.z), a = a0 + (a1 - a0) * eo, r = r0 + (r1 - r0) * eo;
      cam.position.set(c0.x + Math.sin(a) * r, P0.y + (P1.y - P0.y) * eo, c0.z + Math.cos(a) * r); cam.lookAt(V3(0, RIDGE.y + 6, -2).lerp(mp, .36).lerp(hp.clone().lerp(rest, .38), eo)); }
    cam.updateProjectionMatrix();
    const fm = st ? (1 - M.ease.inOut2(ss(t14, t14 + 1.6, t))) * down + .6 * ss(tq - .2, tq + .8, t) : down;
    focusOn(SU, cam.position.distanceTo(hp) * (1 - fm) + cam.position.distanceTo(mp) * fm, 32, 70);
    summerTick(t, cam); SU.exposure = 1.2 - (st ? .12 * glowK : 0); for (const e of SU.eyes) e.visible = false;
    paint(ctx, M, SU);
  },
  // line15 倒挂天际的笑靥：月亮转成尖朝上的弯（两根线吊着两个尖），她和燕子坐在弯里荡；镜头往后拉，两颗吊线纸星是眼睛——天上一张笑脸
  smile(ctx, s, M) {
    const t = s.t, ta = st12(t), D = RM.d; RM.cup.visible = false; D.visible = true; BIRD.visible = true;
    const rig = SU.moon; if (D.parent !== rig) rig.add(D); if (BIRD.parent !== rig) rig.add(BIRD);
    const tx = M.word(15, '笑'), Y0 = RIDGE.y + 40, sw = .03 * Math.sin((t - s.t0) * 1.7 + .6);
    rig.position.set(0, Y0 + 200, -30); rig.rotation.set(0, 0, sw); rig.userData.pose(200, Math.PI / 2, 1.0, 1, SU.cam, .14);
    const mo = rig.userData.moon.position;
    D.position.set(mo.x, mo.y - 9.28 + .05, 0); D.rotation.set(0, -.15, 0); D.userData.P.tailG.rotation.z = -.45;   // 尾巴往她左边歪出去：正面坐时整条藏在身后看不见（用户 11/28），画完放回
    const sm = M.ease.inOut2(ss(tx - .4, tx + .8, ta));
    D.userData.pose({ t, yaw: -.2 + .12 * Math.sin(ta * .9), pitch: .15, roll: .1 * Math.sin((t - s.t0) * 1.7), smile: .55 + .4 * sm, blink: blinkAt(ta, s.t0, 3.3, 2.2), armL: [.75, .15, 0], armR: [.75, .15, 0], tail: 0, breath: Math.sin(ta * 2.2) * .5 + .5 });
    BIRD.position.set(mo.x + 12.6, mo.y + 7.2 + 1.45, 0); BIRD.rotation.set(0, -1.1, 0); BIRD.userData.pose({ t, fold: 1, yaw: .4, pitch: .1 });
    rig.updateMatrixWorld(true); const mp = rig.userData.moon.getWorldPosition(V3());
    SU.eyes.forEach((e, i) => { e.visible = true; e.position.set(mp.x + (i ? 11.5 : -11.5), mp.y + 24, mp.z - 2); });
    SU.ff.userData.set(t, (i, p, b) => { if (i > 34) return [p, b * .5]; const a = t * (.35 + .2 * (i % 3)) + i * 1.9, rr = 26 + (i % 5) * 4; return [V3(mp.x + Math.cos(a) * rr, mp.y + 6 + Math.sin(a) * rr * .55, mp.z + Math.sin(a * 1.3) * 8), b]; });
    SU.ffL[0].intensity = 0; SU.ffL[1].intensity = 0;
    const cam = SU.cam, k = M.ease.inOut2(M.clamp((t - s.t0 + .9) / (tx + 1.6 - s.t0 + .9))), k2 = M.clamp((t - tx - 1.6) / (s.t1 - tx - 1.6)); cam.fov = 32;
    cam.position.set(mp.x + 3 - 3 * k, mp.y - 5 - 5 * k - 1.5 * k2, mp.z + 17 + 58 * k + 7 * k2); cam.lookAt(mp.x, mp.y - 6 + 11.5 * k + .5 * k2, mp.z); cam.updateProjectionMatrix();
    focusOn(SU, cam.position.distanceTo(mp), 40 - 22 * k, 70);
    summerTick(t, cam); SU.exposure = 1.1;
    paint(ctx, M, SU); D.userData.P.tailG.rotation.z = 0;
  },
};
