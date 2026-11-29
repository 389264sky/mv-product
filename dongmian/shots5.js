// shots5.js —— 第五段（桥段 line17–19 + 副歌二前半 line20–23，bar44–bar54）：不回阁楼（用户 11/27），纸雕隧道书 → 稿纸 → 秋天屋脊 → 秋树 → 燕队 → 秃枝 → 纸长卷。
// 用到 scene.js 的 ss / lerpV，shots2.js 的 V3，shots3.js 的 put / blinkAt，paper.js 的 PB / tbCam / tbLook。

// 笔尖：S 写到 k（0..1）时笔尖在哪、是不是提着（笔画之间提笔滑过去）
const alongPoly = (q, len) => { let L = 0; for (let i = 1; i < q.length; i++) { const s = Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]); if (L + s >= len) { const f = (len - L) / s; return [q[i - 1][0] + (q[i][0] - q[i - 1][0]) * f, q[i - 1][1] + (q[i][1] - q[i - 1][1]) * f]; } L += s; } return q[q.length - 1]; };
function penState(S, k) { const d = k * S.T; let acc = 0;
  for (let j = 0; j < S.strokes.length; j++) { const L = S.lens[j], q = S.strokes[j];
    if (d <= acc + L) return { p: alongPoly(q, M_ease(Math.max(0, (d - acc) / L)) * L), up: 0 };
    acc += L; if (j + 1 < S.strokes.length && d <= acc + S.lift) { const f = M_ease((d - acc) / S.lift); return { p: lerpV(q[q.length - 1], S.strokes[j + 1][0], f), up: Math.sin(Math.PI * f) }; } acc += S.lift; }
  return { p: S.strokes.at(-1).at(-1), up: 0 }; }
// 整句：第几个字、笔尖（稿纸单位）、提笔高度、她该坐在哪一格（字和字之间挪过去）
function writeState(M, lt) {
  const SS = titleStrokes(M, WR), cx = (k) => shX(SH.col0 + Math.max(0, Math.min(SS.length - 1, k)));
  if (lt < SS[0].t0) return { ...penState(SS[0], 0), up: .5 * (1 - ss(SS[0].t0 - .4, SS[0].t0, lt)), x: cx(0), done: 0 };
  for (let k = 0; k < SS.length; k++) { const S = SS[k], e = S.t0 + S.dur;
    if (lt <= e) return { ...penState(S, (lt - S.t0) / S.dur), x: cx(k), done: 0 };
    const N = SS[k + 1]; if (N && lt < N.t0) { const f = M.ease.inOut2((lt - e) / (N.t0 - e)); return { p: lerpV(penState(S, 1).p, penState(N, 0).p, f), up: Math.sin(Math.PI * f), x: cx(k) + (cx(k + 1) - cx(k)) * f, hop: Math.sin(Math.PI * f), done: 0 }; } }
  const e = SS.at(-1).t0 + SS.at(-1).dur; return { p: penState(SS.at(-1), 1).p, up: 1.4 * M.ease.inOut2(ss(e, e + .8, lt)), x: cx(SS.length - 1), done: ss(e, e + 1, lt) };
}
const S5 = {
  // line17 过往和光阴都重叠：纸雕隧道书，五层（冬、秋、夏、春、天光）；唱到「重叠」机位正好走到夏夜那层的燕子叠进她身边的空位
  overlap(ctx, s, M) {
    const t = s.t, W = PB, cam = W.cam, td = M.word(17, '叠'), warm = M.ease.inOut2(ss(td, td + 1.8, t));
    tbSlide(M, t); cam.fov = 30; cam.position.copy(tbCam(M, t)); cam.lookAt(tbLook(M, t)); cam.updateProjectionMatrix();
    focusOn(W, cam.position.distanceTo(V3(-4, -1, 0)), 38, 70);
    for (const o of W.hang) { o.rotation.z = o.userData.amp * Math.sin(t * 1.05 + o.userData.ph); o.rotation.y = .25 * Math.sin(t * .6 + o.userData.ph * 2); }   // 吊着的纸片被暖气流吹着慢慢摆、慢慢转
    W.back.material.emissiveIntensity = .7 + .3 * warm; W.warm.forEach((l, i) => { l.intensity = [60, 110, 170, 260][i] * (1 + .5 * warm); });   // 叠上以后最里面的暖光慢慢亮一点（不闪）
    W.dust.userData.set(t, cam, W);
    paint(ctx, M, W);
  },
  // line18 我用尽所有字眼去描写：稿纸上抱着铅笔头一笔一划写「再留一会儿」，字和字之间挪一格；镜头从她左前方绕到身后、升高，整张写满的信露出来；「描写」一行行字亮起暖光
  write(ctx, s, M) {
    const t = s.t, lt = t - s.t0, W = LT, d = RM.d, H = W.hold, ws = writeState(M, lt), td = M.word(18, '描');
    letterInk(M, lt); letterGlow(-1 + 16 * M.ease.inOut2(ss(td, td + 1.7, t))); W.sheet.material.emissiveIntensity = 2.2 * ss(td, td + .6, t);
    const tip = V3(ws.p[0] / shU - SH.w / 2, .03 + .9 * ws.up, ws.p[1] / shU - SH.h / 2), rz = shZ(SH.row) + 4.4, back = M.ease.inOut2(ws.done);
    if (d.parent !== H) H.add(d); d.visible = true; d.position.set(0, .45 * (ws.hop || 0), 0); d.rotation.set(0, 0, 0);
    H.position.set(ws.x + .55 * (tip.x - ws.x) * (1 - back) + 2.6 * back, .05, rz + .5 * (tip.z - shZ(SH.row)) * (1 - back) + 1.2 * back); H.rotation.set(0, Math.PI - .22 * Math.max(-1, Math.min(1, (tip.x - ws.x) / 1.4)), 0);   // 背对稿纸上沿坐着（脸朝 -z），笔尖往哪边去身子就跟着挪、拧一点（胳膊不拉长，用户 11/27）；写完往右后方挪开，露出刚写的字
    const lean = .3 - .2 * back + .04 * Math.sin(lt * 2.1);
    d.userData.pose({ t, lean, legs: .05, tail: .45, smile: -.1 + .22 * back, ear: .15 + .35 * back, grip: .95, armR: [.6 - .1 * back, -.88, 0], armL: [.92 - .1 * back, -.88, 0], blink: blinkAt(t, s.t0, 2.7, .4), breath: .5 + .5 * Math.sin(lt * 2.6) });
    H.updateMatrixWorld(true); const hR = d.userData.P.arms[0].userData.hand.getWorldPosition(V3()), hL = d.userData.P.arms[1].userData.hand.getWorldPosition(V3()), piv = hR.clone().lerp(hL, .5), dir = piv.clone().sub(tip).normalize(), P = W.pencil;   // 两只手往里收、一高一低攥住笔杆，笔杆从笔尖穿过两只手中间（用户 11/27：要双手握住）
    P.position.copy(tip); P.quaternion.setFromUnitVectors(V3(0, 1, 0), dir); P.visible = true;
    const hl = d.userData.P.head.parent.worldToLocal(back > 0 ? V3(ws.x, 0, shZ(4)) : tip.clone()), hp = V3(0, 5.05, .2), dv = hl.sub(hp);   // 写字时盯着笔尖；写完抬头看整张信
    const yaw = Math.atan2(dv.x, dv.z), pitch = Math.max(-.62, Math.min(.4, Math.atan2(dv.y, Math.hypot(dv.x, dv.z))));
    d.userData.P.head.rotation.set(-pitch, yaw * .8, .04 * Math.sin(lt * 1.3), 'YXZ');
    // 镜头：从她左前方低处（看得到脸和笔尖）绕到身后、升高，最后从稿纸下沿高处往上看整张信
    const u = M.clamp(lt / s.dur), k = .15 * u + .85 * M.ease.inOut2(ss(.1, .95, u)), a = 2.75 - 2.75 * k, el = .28 + .78 * k, D = 24 + 77 * k;
    const tg = lerpV([ws.x - .4, 2.2, rz - 2.2], [0, 0, 5], k), cam = W.cam; cam.fov = 30;
    cam.position.set(tg[0] + D * Math.sin(a) * Math.cos(el), tg[1] + D * Math.sin(el), tg[2] + D * Math.cos(a) * Math.cos(el)); cam.lookAt(...tg); cam.updateProjectionMatrix();
    const head = d.userData.P.head.getWorldPosition(V3()); focusOn(W, cam.position.distanceTo(head) * (1 - k) + D * k, 55 - 25 * k, 80);
    paint(ctx, M, W);
  },
  // line19 无法留你片刻停歇：回忆，秋天傍晚还是夏天那条屋脊。燕子朝南站着；「留你」回头看她、她抬手；他蹲一下，「停」起飞朝夕阳飞走，她探身去够；「歇」手里只抓到空气，一根羽毛飘下来
  leave(ctx, s, M) {
    const t = s.t, lt = t - s.t0, W = SU, D = RM.d, B = BIRD; put(W, D, B); D.visible = B.visible = true; RM.cup.visible = false; summerAutumn();
    const tl = M.word(19, '留'), tt = M.word(19, '停'), tx = M.word(19, '歇'), ctr = V3(0, RIDGE.y, 0), sd = V3(1, .22, -.5).normalize();
    W.au.sun.position.copy(ctr).addScaledVector(sd, 400); W.au.sun.target.position.copy(ctr); W.au.fill.position.set(-40, 60, 120);   // 夕阳在他们朝着的西南边（+x、往远处），从侧面低低地照过来
    // 燕子：站远一点、先斜对镜头（原来正背着她，长尾巴插进她肚子，审片 11/28）；回头看她、起飞的朝向不变；「留你」身子拧回来看她；起飞前蹲一下，「停」朝夕阳往上飞，越飞越快
    const look = M.ease.inOut2(ss(tl - .5, tl + .3, t)) * (1 - M.ease.inOut2(ss(tt - .7, tt - .25, t))), crouch = ss(tt - .45, tt - .05, t) * (1 - ss(tt - .05, tt + .08, t)), fly = Math.max(0, t - tt);
    const b0 = V3(5.4, RIDGE.y + 1.4 + 1.42, 0), bp = b0.clone().add(V3(8 * fly + 5 * fly * fly, 6 * fly + 4 * fly * fly - .35 * crouch, -15 * fly - 12 * fly * fly));
    B.position.copy(bp); B.scale.setScalar(1); B.quaternion.setFromEuler(new THREE.Euler(-.45 * Math.min(1, fly * 3) + .25 * crouch, Math.PI / 2 - .5 - 1.6 * look - .2 * Math.min(1, fly * 2), 0, 'YXZ'));
    B.userData.pose({ t, fold: fly > 0 ? Math.max(0, 1 - fly * 8) : 1, flap: fly > 0 ? .95 * Math.sin(fly * 31) : 0, flying: fly > .05, yaw: -.55 * look, pitch: .15 * look - .2 * crouch });
    // 她：先看着南边发呆；他回头时耳朵竖起、抬起手；他飞起来那一下探身伸手去够、手指张开；「歇」手合上——空的；手慢慢放下，耳朵耷拉
    const follow = M.ease.inOut2(ss(tt + .25, tx, t)), lift = M.ease.inOut2(ss(tl, tl + .7, t)) * (1 - M.ease.inOut2(ss(tt - .2, tt + .1, t))), reach = M.ease.out3(ss(tt - .05, tt + .45, t)), close = M.ease.inOut2(ss(tx - .15, tx + .15, t)), drop = M.ease.inOut2(ss(tx + .4, tx + 1.7, t));
    D.position.set(-4, RIDGE.seat + .3 * reach * (1 - drop), 0); D.rotation.set(0, Math.PI / 2, 0); D.updateMatrixWorld(true);
    const bl = D.worldToLocal(bp.clone().add(V3(0, 1, 0))).sub(V3(0, 5.05, .2)), yaw = Math.max(-.8, Math.min(.8, Math.atan2(bl.x, bl.z))), pitch = Math.max(-.3, Math.min(.75, Math.atan2(bl.y, Math.hypot(bl.x, bl.z))));
    D.userData.pose({ t, lean: .22 * reach * (1 - .6 * drop), yaw: yaw * (1 - .5 * drop), pitch: Math.min(.45, pitch) * (1 - drop) - .25 * drop, roll: .08 * look - .06 * drop, smile: .2 + .1 * look - .45 * close, ear: .1 + .5 * look + .3 * reach - 1.1 * drop,
      blink: Math.max(blinkAt(t, s.t0, 3.1, .5), .45 * drop), armR: [.35 + .55 * lift * (1 - reach) + (1.25 + .15 * follow) * reach * (1 - .75 * drop), -.05 + .4 * reach * (1 - drop), 0], armL: [.35 + .15 * reach, -.15, 0], spread: .4 * lift + reach * (1 - close), grip: .3 + .65 * close * (1 - .3 * drop), tail: .4 });
    D.updateMatrixWorld(true); const hd = D.userData.P.head.getWorldPosition(V3());   // 先摆好她再取头的位置（对焦用），不然拿到的是上一帧的
    // 羽毛：起飞那一下从他身上掉下来，在他原来站的地方左右飘着落下
    const fe = W.feather, ft = t - tt - .12; fe.visible = ft > 0; if (ft > 0) { fe.scale.setScalar(.62); fe.position.copy(b0).add(V3(-1.1 * ft + .9 * Math.sin(ft * 2.6), 4.2 - 1.7 * ft + .3 * Math.sin(ft * 5.2), 1.2 + .5 * Math.cos(ft * 2.1))); fe.rotation.set(.4 + .5 * Math.sin(ft * 2.6), ft * .8, 1.2 + .6 * Math.cos(ft * 2.6)); }
    W.leaves.userData.set(t, V3(0, RIDGE.y + 10, 0), V3(16, 1, -3), 3, .9);
    const u = M.clamp(lt / s.dur), k = .25 * u + .75 * M.ease.inOut2(u), cam = W.cam; cam.fov = 30;
    cam.position.set(...lerpV([11, RIDGE.y + 3.2, 27], [7.5, RIDGE.y + 4.4, 19.5], k)); cam.lookAt(...lerpV([-.4, RIDGE.y + 5.4, 0], [-1.6, RIDGE.y + 6.0, 0], k)); cam.updateProjectionMatrix();
    focusOn(W, cam.position.distanceTo(hd), 45, 80);
    paint(ctx, M, W); summerBack();
  },
  // line20 你听啊秋末的落叶（副歌二大时刻）：她坐在大秋树的树根上仰头，夕阳从树冠后面透过来；「落」前半秒风停、叶子不动；「落叶」一阵风把满树叶子一起扯下来，卷上天，镜头跟着往上抬
  autumn(ctx, s, M) {
    const t = s.t, lt = t - s.t0, W = AU, D = RM.d, tg = M.word(20, '落') - .05, hush = ss(tg - .55, tg - .2, t) * (1 - ss(tg, tg + .3, t)), go = t - tg;
    put(W, D); D.visible = true; RM.cup.visible = false; for (const b of W.flock) b.visible = false; if (BIRD.parent === W.sc) BIRD.visible = false;
    const tr = W.tree, Lv = tr.userData.leaves; Lv.visible = true; Lv.userData.set(t, tg, hush);
    const gx = -12, gz = 48; D.position.set(gx, ah(gx, gz) - .3, gz); D.rotation.set(0, Math.atan2(-gx, -gz) - .25, 0);
    const up = M.ease.inOut2(ss(tg - .1, tg + 1.2, t));
    D.userData.pose({ t, yaw: -.25 + .2 * up, pitch: .55 + .2 * up, roll: .05, lean: -.08, ear: .25 + .7 * up, smile: .15 - .1 * up, blink: up > .05 && up < .95 ? 0 : blinkAt(t, s.t0, 3.3, .3), armL: [.3 + .4 * up, -.3, 0], armR: [.3 + .4 * up, -.3, 0], spread: .6 * up, tail: .5 + .3 * up });   // 风一来耳朵竖起、两手张开
    const ramp = (x) => x <= 0 ? 0 : x - (1 - Math.exp(-x * 1.3)) / 1.3;
    W.swarm.visible = true; W.swarm.userData.set(t * .35 + 3.2 * ramp(go) - .3 * Math.max(0, Math.min(.5, t - (tg - .55))), V3(0, 50, 60), V3(30, 4, -4), 3, 1.6);   // 风停那半秒这些叶子也几乎停住
    W.sunAt(V3(0, 50, 20), 120); W.exposure = .82 * (1 - .1 * hush);
    const u = M.clamp(lt / s.dur), k = .3 * u + .7 * M.ease.inOut2(u), cam = W.cam; cam.fov = 40;
    cam.position.set(22 - 6 * k, 6 - 1 * k, 175 - 30 * k); cam.lookAt(-2, 52 + 6 * k + 4 * up, 0); cam.updateProjectionMatrix();
    const hd = D.userData.P.head.getWorldPosition(V3()); focusOn(W, cam.position.distanceTo(hd), 16, 50);
    paint(ctx, M, W);
  },
  // line21 你听它叹息着离别：镜头甩上天，一队燕子排成人字朝夕阳飞；离镜头最近、落在队尾的那只（阿南）「叹息」时放慢、回头看一眼；「离别」转回去猛扇几下追上队伍，飞进晚霞
  migrate(ctx, s, M) {
    const t = s.t, lt = t - s.t0, W = AU, B = BIRD, tb = M.word(21, '它'), tl = M.word(21, '离');
    put(W, B); B.visible = true; if (RM.d.parent === W.sc) RM.d.visible = false; W.tree.visible = false; W.land.visible = false;   // 高空：只有天、云、叶子和燕子
    W.sunDir.set(.9, .1, .3).normalize();   // 这一镜太阳低在他们飞去的方向上（拍完还原）
    const f = V3(.9, .08, .3).normalize(), rg = f.clone().cross(V3(0, 1, 0)).normalize(), upv = rg.clone().cross(f), F0 = V3(-60, 230, 120), sp = 55, F = F0.clone().addScaledVector(f, sp * lt);
    const back = M.ease.inOut2(ss(tb - .2, tb + .8, t)) * (1 - M.ease.inOut2(ss(tl - .15, tl + .35, t))), lag = 9 * M.ease.inOut2(ss(tb, tl - .2, t)) * (1 - M.ease.inOut2(ss(tl - .05, tl + .45, t))), burst = ss(tl - .1, tl + .2, t) * (1 - ss(tl + 1.2, tl + 2, t));
    const place = (b, j, sd, k) => { const ph = KIT.hash(k, 701) * 6.3, p = F.clone().addScaledVector(f, -j * 11).addScaledVector(rg, sd * j * 6.5).addScaledVector(upv, j * .7 + .6 * Math.sin(t * 2.2 + ph));
      b.position.copy(p); b.quaternion.setFromEuler(new THREE.Euler(-.08 + .05 * Math.sin(t * 2.2 + ph), Math.atan2(f.x, f.z), .06 * Math.sin(t * 1.3 + ph), 'YXZ')); b.visible = true;
      b.userData.pose({ fold: 0, flap: .95 * Math.sin(t * 30 + ph), flying: true }); };
    place(W.flock[0], 0, 0, 0); for (let j = 1; j <= 6; j++) place(W.flock[j], j, -1, j); for (let j = 1; j <= 5; j++) place(W.flock[6 + j], j, 1, 6 + j); W.flock[12].visible = false;
    // 阿南：队尾、离镜头最近；回头时身子往右拧一点、头转过来看镜头（看回家的方向），翅膀滑翔不扇；「离别」转回去连扇几下追上
    const hp = F.clone().addScaledVector(f, -6 * 11 - lag).addScaledVector(rg, 6 * 6.5).addScaledVector(upv, 6 * .7 + .5 * Math.sin(t * 2.2));
    B.position.copy(hp); B.scale.setScalar(1); B.quaternion.setFromEuler(new THREE.Euler(-.05 - .1 * burst, Math.atan2(f.x, f.z) - .35 * back, -.25 * back, 'YXZ'));
    B.userData.pose({ t, fold: 0, flying: true, flap: (.95 - .75 * back + .1 * burst) * Math.sin(t * (30 + 14 * burst)), yaw: -1.5 * back, pitch: .1 * back });
    W.swarm.visible = true; W.swarm.userData.set(t * 1.6, F.clone().addScaledVector(f, -70), V3(30, 6, 8), 3, 1.3);
    const cam = W.cam, hk = M.ease.inOut2(M.clamp(lt / s.dur)); cam.fov = 30;   // 贴着他右侧跟拍（他回头能看见脸），镜头慢慢落后、让队伍往前飞远
    cam.position.copy(hp).addScaledVector(f, -10 - 3 * hk + .5 * lag).addScaledVector(upv, -4.5).addScaledVector(rg, 33 + 10 * hk); cam.lookAt(hp.clone().addScaledVector(f, 4 + 5 * hk).addScaledVector(rg, -4).addScaledVector(upv, 1)); cam.updateProjectionMatrix();   // 跟着他（他落后时镜头只跟一半，看得出队伍在往前走）
    focusOn(W, cam.position.distanceTo(hp), 18, 60);
    paint(ctx, M, W); W.sunDir.set(.72, .28, .25).normalize(); for (const b of W.flock) b.visible = false; W.tree.visible = W.land.visible = true;
  },
  // line22 只剩我独自领略：天刚黑下来，她一个坐在秃了的低枝上，两手攥着那根燕羽；身边枝梢上最后一片叶子，「独自」掉下去打着旋落地；镜头往后往上拉成大远景：秃树、晚霞、小小的她
  alone(ctx, s, M) {
    const t = s.t, lt = t - s.t0, W = AU, D = RM.d, tr = W.tree, tdu = M.word(22, '独'), u0 = .4, fe = W.feather;
    put(W, D); D.visible = true; RM.cup.visible = false; if (BIRD.parent === W.sc) BIRD.visible = false; for (const b of W.flock) b.visible = false;
    tr.userData.leaves.visible = false; W.fallen.visible = true; W.swarm.visible = false;
    const sk = W.sky.material.uniforms, top0 = sk.uTop.value.clone(), hor0 = sk.uHor.value.clone(); sk.uTop.value.set('#3e4a7e'); sk.uHor.value.set('#ff9466'); sk.uSunC.value.set('#ff7a3a'); W.sunDir.set(-.2, .025, -1).normalize();   // 太阳刚落到树后面的山后（拍完还原）
    W.sun.intensity = 1.6; W.hemi.color.set('#8a86b8'); W.hemi.intensity = .9; W.sc.fog.color.set('#c88a7a');
    tr.updateMatrixWorld(true); const cv = tr.userData.seat, sp = tr.localToWorld(cv.getPointAt(u0).clone()).add(V3(0, tr.userData.sR(u0) - .35, 0));
    D.position.copy(sp).add(V3(0, -.15, .55)); D.rotation.set(0, 0, 0);   // 正对镜头、坐在枝子靠前的边上，两只脚从前面垂下去
    const look = M.ease.inOut2(ss(tdu - .3, tdu + .6, t)), sky = M.ease.inOut2(ss(tdu + 1.2, tdu + 2.4, t));
    D.userData.pose({ t, yaw: .55 * look - .2 * sky, pitch: -.35 * look + .45 * sky - .1, roll: -.08, lean: .06, ear: -.6, smile: -.25, blink: Math.max(blinkAt(t, s.t0, 3.6, .2), .25), legs: 1.0, tail: .55, grip: .75, armR: [.95, -.32, 0], armL: [.95, -.32, 0], breath: .5 + .5 * Math.sin(lt * 1.6) });
    D.updateMatrixWorld(true); const hR = D.userData.P.arms[0].userData.hand.getWorldPosition(V3()), hL = D.userData.P.arms[1].userData.hand.getWorldPosition(V3());   // 燕羽夹在两只手中间（胳膊不拉长，两边一样）
    if (fe.parent !== W.sc) W.sc.add(fe); fe.visible = true; fe.scale.setScalar(.55); fe.quaternion.copy(D.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-.3, .3, .12))); fe.position.copy(hR.lerp(hL, .5)).add(V3(0, -.55, .25));
        const tw = tr.localToWorld(tr.userData.twigs[0].clone()), ft = Math.max(0, t - tdu), L = W.lastPivot; L.visible = true;   // 叶柄头挂在细枝梢上，被风吹得抖；「独」脱开，叶柄领头打着旋落下去
    L.position.copy(tw).add(V3(-1.6 * ft + 1.8 * Math.sin(ft * 2.4), -(2.2 * ft + 2.6 * ft * ft), 1.4 * Math.sin(ft * 1.7)));
    L.rotation.set(ft > 0 ? ft * 3.1 : .18 * Math.sin(t * 9), ft * 2.2 + .5, ft > 0 ? 1.2 * Math.sin(ft * 2.4) : -1.0 + .25 * Math.sin(t * 7.3));   // 叶片从枝梢往外斜着垂，不贴着细枝
    const u = M.clamp(lt / s.dur), k = .12 * u + .88 * M.ease.inOut2(ss(.3, 1, u)), cam = W.cam; cam.fov = 32;
    const near = sp.clone().add(V3(0, 3, 26)), far = V3(sp.x + 45, 22, 235), ln = sp.clone().add(V3(1.6, 4, 0)), lf = V3(-8, 58, 0);
    cam.position.copy(near.lerp(far, k)); cam.lookAt(ln.lerp(lf, M.ease.inOut2(ss(.3, 1, u)))); cam.updateProjectionMatrix();
    W.sunAt(V3(-10, 40, 0), 120); focusOn(W, cam.position.distanceTo(sp), 30 - 18 * k, 70);
    paint(ctx, M, W);
    sk.uTop.value.copy(top0); sk.uHor.value.copy(hor0); sk.uSunC.value.set('#ffa850'); W.sunDir.set(.72, .28, .25).normalize(); W.sun.intensity = 3.6; W.hemi.color.set('#a9b8d8'); W.hemi.intensity = .75; W.sc.fog.color.set('#f6c08a');
    W.fallen.visible = false; L.visible = false; fe.visible = false; tr.userData.leaves.visible = true;
  },
  // line23 海与山 风和月：纸长卷（燕子南飞要经过的路）摊在深蓝毡布上，镜头贴着纸面横移，纸燕子在前面领路；唱到海、山、风、月，那一页就从纸上折起来立住
  world(ctx, s, M) {
    const t = s.t, lt = t - s.t0, W = SCR, tw = ['海', '山', '风'].map(c => M.word(23, c)), tm = M.word(23, '月');
    ['海', '山', '风'].forEach((c, i) => W.pops[c].forEach((G, j) => { const p = popUp(t, tw[i] - .12 + j * .09); G.rotation.x = -Math.PI / 2 * (1 - p) + (c === '海' ? .05 * Math.sin(t * 2.2 + j) * p : 0); if (c === '风') G.rotation.y = .25 * Math.sin(t * 1.4 + j * 2) * p; }));   // 海浪立起来后跟着前后摇，风的纸卷左右扭
    const mk = popUp(t, tm - .1, .7), mh = 2 + 13 * M.ease.out3(M.clamp((t - tm + .1) / 1.1)); W.moon.g.visible = mk > 0; W.moon.wire.scale.y = Math.max(.01, mh * Math.min(1, mk * 3)); W.moon.card.position.y = mh + 4; W.moon.g.rotation.x = -Math.PI / 2 * (1 - Math.min(1, mk * 1.4)); W.moon.card.rotation.z = .15 * Math.sin(t * .9);   // 缩放成 0 的矩阵求逆出 NaN，被光晕扩散成黑方块：没立起来之前整组藏起来
    const cx = scrollCX(M, t), cam = W.cam; cam.fov = 30;   // 跟着歌词往右走：唱到哪个字，那一页正好在画面中间
    const sw = W.swallow; sw.position.set(cx + 17, 19 + 1.2 * Math.sin(t * 3), 3 + 2 * Math.sin(t * .8)); sw.rotation.set(0, 0, .12 * Math.sin(t * 3 + 1)); sw.scale.setScalar(1.7); W.wings.forEach((w, i) => { w.rotation.x = (i ? -1 : 1) * .6 * Math.sin(t * 14); });
    cam.position.set(cx - 5, 29, 72); cam.lookAt(cx + 9, 9 + 5 * M.ease.inOut2(ss(tm - .4, tm + 1, t)), -2); cam.updateProjectionMatrix();   // 月亮升起来时镜头跟着抬一点
    focusOn(W, 72, 18, 60);
    paint(ctx, M, W);
  },
};
