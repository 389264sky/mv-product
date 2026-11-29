// shots4.js —— 第四段（间奏 bar34–bar42 + 桥段 line16，到 bar44）：睡不着的一夜（延时）→ 她的视角翻绘本 → 空白的最后一页，书页飞出来卷成漩涡。
// 用到 scene.js 的 ss / lerpV，shots2.js 的 V3 / roomCommon，shots3.js 的 blinkAt，book.js 的道具。本段新加的东西（书、飞页、特写手、月光位置、蜡烛烧短、窗外月亮）拍完就放回去，别的镜头不用管它们。
const BAR = (M, n) => M.song.downbeats[n - 1];
const LOOK4 = [HER.x + 62, HER.winY + 10, HER.z + 6];   // 窗外背景板往上一点拍，带上天
async function buildBook(M) {
  await document.fonts.load('80px "ZCOOLKuaiLe"');
  const atlas = bookAtlas(M); RM.book = bookProp(atlas); RM.book.rotation.order = 'YXZ'; RM.fly = flyingPages(atlas, 36); RM.hold = new THREE.Group();
  RM.pawR = povPaw(); RM.pawL = povPaw(); RM.pawL.scale.x = -1; RM.tray = trayProp();   // 左手是右手照镜子
  for (const o of [RM.pawR, RM.pawL]) o.rotation.order = 'ZYX';
  RM.sc.add(RM.hold, RM.fly); RM.hold.add(RM.tray); RM.book.add(RM.pawR, RM.pawL); after4();
}
// 窗外的月亮挪到背景板 (nx, ny) 处（-1..1），拍完背景板马上 moonHome() 放回去
function moonAt(look, nx, ny, sc) {
  const c = RM.backCam, m = ST.moon; c.position.set(HER.x + 6, HER.winY + 2, HER.z); c.lookAt(...look); c.updateMatrixWorld(true);
  const dir = V3(nx, ny, .5).unproject(c).sub(c.position).normalize(); m.position.copy(c.position).addScaledVector(dir, 1500); m.lookAt(c.position); m.scale.setScalar(sc); m.material.color.set('#eef2ff');
}
// 让月亮从当前机位看过去正好在窗上 wp 这一点后面：背景板（微缩片场的天幕）跟着横移，月亮放到背景板上对应的地方。之后 roomCommon 拍背景板、moonHome 放回月亮
function moonThrough(cam, wp, sc) {
  const dir = wp.clone().sub(cam.position), k = (-70 - cam.position.z) / dir.z, bx = cam.position.x + dir.x * k, by = cam.position.y + dir.y * k;
  RM.back.position.x = bx + 30; moonAt(LOOK4, -.4, Math.max(-.9, Math.min(.9, (by - 26) / 42.2)), sc);
}
function moonHome() { const m = ST.moon; m.position.set(-380, 520, -1500); m.rotation.set(0, 0, 0); m.scale.setScalar(1); m.material.color.set('#fff4dc'); }
// 月光：冷光从窗外斜照进来，窗框十字棂的影子落在地板上；k 0..1 月亮往西挪，光斑从窗下一路滑到茶杯床上（k=1 正好罩住床）
function moonlight(k, I = 1) { const L = RM.coldL; L.position.set(-16 - 56 * k, 75, -46 - 9 * k); L.target.position.set(-L.position.x, 52 - L.position.y, -L.position.z); L.angle = .42; L.penumbra = .25; L.intensity = 30000 * I; L.color.set('#9cb6f2'); }
function after4() {
  RM.back.position.x = 0; glassInDepth(false); const L = RM.coldL; L.position.set(0, 30, -40); L.target.position.set(0, 10, 10); L.angle = .55; L.penumbra = .8; L.color.set('#8aa6e8');
  RM.book.visible = RM.fly.visible = RM.pawR.visible = RM.pawL.visible = RM.tray.visible = false; RM.candle.userData.set(0, 1, 0);
}
// 坐在茶杯床里（holder 在床的位置，朝屋里转 0.9：背对窗）：o.lean 前倾，o.spin 身子转
function inBed(d, o = {}) {
  const H = RM.hold, b = RM.bed.position; if (d.parent !== H) H.add(d); H.position.set(b.x, 0, b.z); H.rotation.set(0, o.yaw ?? .9, 0);
  d.position.set(0, o.y ?? 5.6, o.z ?? -1.2); d.rotation.set(0, o.spin || 0, 0); d.visible = true;
}
// 书页绕书脊翻：τ 0..1；前 38% 被手（或者风）掀起来，外沿领先往上翘；后面自己落下去，外沿落在后面
function turnOf(tau) { if (tau <= 0) return [0, 0]; if (tau >= 1) return [Math.PI, 0];
  if (tau < .38) { const k = tau / .38; return [1.05 * (k * k * (3 - 2 * k)), .5 * Math.sin(Math.PI * k)]; }
  const k = (tau - .38) / .62; return [1.05 + (Math.PI - 1.05) * (k < .5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k)), -.6 * Math.sin(Math.PI * k)]; }
// 一页纸上某一点（离书脊 sf·w、沿高 z）在书本地坐标里的位置，和 leafMesh 同一个积分
function leafPt(th, bend, y0, sf, z, nx = 28) { const ds = BK.w / nx; let x = 0, y = y0; const n = Math.round(sf * nx);
  for (let i = 1; i <= n; i++) { const ph = th + bend * ((i - .5) / nx) ** 1.4; x += ds * Math.cos(ph); y += ds * Math.sin(ph); } return [V3(x, y, z), th + bend * (n / nx) ** 1.4]; }
const leafY = (i, th) => { const k = M_clamp01(th / Math.PI); return (BK.N - i) * BK.th * (1 - k) + (i + 1) * BK.th * k + .004; };
function bookInLap(B) { if (B.parent !== RM.hold) RM.hold.add(B); RM.tray.position.set(0, 6.75, 2.4); RM.tray.visible = true; B.position.set(0, 6.84, 2.4); B.rotation.set(0, Math.PI, 0); B.visible = true; }   // 书搁在她身前的床上小书桌上
const S4 = {
  // 间奏前半（bar34，延时）：回忆里的纸月退回窗外真的冷月；镜头从窗降到茶杯床。一夜过去：月光带着窗棂的影子爬过地板、爬上她，蜡烛烧短；她睁着眼睡不着，抬手去接月光，最后坐起来，看地上那本绘本
  drift(ctx, s, M) {
    const t = s.t, u = t - s.t0, T = s.dur, d = RM.d, night = M.ease.inOut2(M_clamp01(u / T));
    // 先在窗前停 5 秒多：看不见的手指在雾上按笔顺写「我先睡了 / 春天见」（用户 11/27），镜头慢慢往里推；写完再退到茶杯床、推近
    const P0 = [6.5, 30.6, 21], L0 = [4.2, 32.6, -1.9], P1 = [66, 17, 52], L1 = [33, 9.5, 24.5], P2 = [56, 13.5, 44], L2 = [34.5, 7.6, 26.5], pin = .7 * u;
    const s1 = ss(5.0, 11.6, u), k = .3 * s1 + .7 * M.ease.inOut2(s1), k2 = M.ease.inOut2(ss(9, T + 3, u)), cam = RM.cam; cam.fov = 30;   // 窗 → 床、再推近两段叠着走，首尾留一点速度，中途不停
    const cp = lerpV([P0[0] - .3 * pin, P0[1] - .1 * pin, P0[2] - pin], P1, k).map((v, i) => v + (P2[i] - P1[i]) * k2), cl = lerpV([L0[0] + .12 * Math.min(u, 5), L0[1], L0[2]], L1, k).map((v, i) => v + (L2[i] - L1[i]) * k2);
    cam.position.set(...cp); cam.lookAt(...cl); cam.updateProjectionMatrix();
    moonThrough(cam, V3(4.6, 36.6 - 2 * night, -1.9), 2.6);   // 月亮在右上格、字的后面，一夜里慢慢往下落
    roomCommon(M, t, { fog: .5 - .38 * ss(6, 11, u), frost: .15 + .25 * night, lamp: 420, candle: .85, look: LOOK4, mask: (g) => writeFog(g, M, u, WISH) }); moonHome(); glassInDepth(true, 1 + 2.5 * k);   // 一夜里霜从窗边慢慢长满；玻璃写进深度（不然远看窗框下沿景深出台阶）
    RM.candle.userData.set(t, .85 - .2 * night, .1 + .65 * night); moonlight(M.ease.inOut2(ss(0, 10, u)));
    const B = RM.book; if (B.parent !== RM.sc) RM.sc.add(B); B.position.set(37.6, .77, 32.4); B.rotation.set(0, -1.07, .146); B.userData.set([0, 0, 0, 0]); B.visible = true;   // 搁在茶托上、朝镜头那侧（茶托面往外翘，书顺着斜）
    // 横躺在茶杯床里睁着眼（用户 11/27：横躺）→ 抬手接月光 → 不翻身（这偶身子是一整块，整个滚过去像木头，用户嫌生硬）：
    // 一串错开的小动作，像人躺着那样一个带一个——先叹口气、耳朵一动，头先转过来看茶托上的书，身子跟着往这边侧一点，腿慢慢屈起，最后这边的手伸出去够书
    const hand = M.ease.inOut2(ss(7.6, 9.4, u)) * (1 - M.ease.inOut2(ss(10.2, 11.4, u))), sigh = Math.sin(Math.PI * ss(10.6, 11.8, u)), ear = Math.exp(-(((u - 11.5) / .18) ** 2));
    const look = M.ease.inOut2(ss(11.4, 12.6, u)), lean = M.ease.inOut3(ss(11.9, 13.4, u)), knee = M.ease.inOut2(ss(12.2, 13.8, u)), reach = M.ease.inOut2(ss(12.8, 14.6, u));
    inBed(d, { y: 6.4 + .1 * lean, z: 3.6, yaw: -.67, spin: .32 * lean });   // 横着躺在镜头前（头在画面右边），身子只往镜头这边侧一点；陷进杯里的毯子、盖着小被子（用户 11/27）
    const ta = t, br = .5 + .5 * Math.sin(u * 1.6) + .6 * sigh;
    d.userData.pose({ t, quilt: 1, lean: -Math.PI / 2 + .18, legs: Math.PI / 2 - .5 * knee, yaw: .25 * Math.sin(u * .35) * (1 - look) + .75 * look, pitch: -.1 + .25 * hand - .2 * reach, roll: .04 - .1 * look, breath: br, smile: -.05 + .08 * reach,
      blink: Math.max(blinkAt(ta, s.t0, 3.6, .8), .7 * Math.exp(-(((u - 11.55) / .12) ** 2))), ear: -.35 + .3 * hand + .3 * look + .25 * ear, armL: [.5 + 1.5 * hand + .55 * reach, .15 + .3 * hand + .75 * reach, 0], armR: [.5 + .25 * knee, -.25, 0],
      grip: .3 - .25 * hand - .2 * reach, spread: .6 * hand + .5 * reach, tail: .4 + .2 * knee });
    RM.sc.updateMatrixWorld(true); const head = d.userData.P.head.getWorldPosition(V3()), fk = ss(.25, .6, k);
    focusOn(RM, cam.position.distanceTo(V3(-3.5, 31.5, -1.9)) * (1 - fk) + cam.position.distanceTo(head) * fk, 60, 90);
    paint(ctx, M, RM); after4();
  },
  // 间奏后半（bar38，她的视角）：绘本平放在毯子上，一双特写手翻开牛皮纸封面，春、夏、秋一页页翻过去
  book(ctx, s, M) {
    const t = s.t, u = t - s.t0, d = RM.d, B = RM.book;
    moonAt(LOOK4, -.34, .5, 2.6); roomCommon(M, t, { fog: .12, frost: .4, lamp: 300, candle: .62, look: LOOK4 }); moonHome();
    RM.candle.userData.set(t, .62, .78); moonlight(1);
    inBed(d, { spin: 0 }); d.userData.pose({ t }); d.visible = false; bookInLap(B);
    const T0 = [.7, 3.1, 5.4], D = 1.25, tb = T0.map(a => turnOf((u - a) / D));
    B.userData.set([tb[0][0], tb[1][0], tb[2][0], 0], [tb[0][1], tb[1][1], tb[2][1], 0]);
    // 手从书外侧伸过来（用户 11/27：手要到书页的边上去翻，不能贴着纸面就翻起来、不能穿书）：指尖朝书脊、掌心朝下，指尖搭在那一摞纸的外沿上；
    // 翻页时右手指尖勾住纸的外沿，跟着纸边转着掀起来，掀到一半松手（手停在松手的地方慢慢落回外沿），纸自己翻过去
    const w = BK.w, h = BK.h, zg = h / 2 - .55, L = .3, fR = V3(-.6, 0, -.8).normalize(), fL = V3(.6, 0, -.8).normalize();
    const rz = (v, a) => V3(v.x * Math.cos(a) - v.y * Math.sin(a), v.x * Math.sin(a) + v.y * Math.cos(a), v.z);
    const quat = (f, a) => { const y = rz(f, a), z = rz(V3(0, 1, 0), a); return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(y.clone().cross(z), y, z)); };
    const edgeR = (i) => V3(w + .04, leafY(Math.min(3, i), 0) + .03, zg), tipAt = (e, f, a) => e.clone().addScaledVector(rz(f, a), -L).addScaledVector(rz(V3(0, 1, 0), a), .07);   // 指尖落在 e 点时手掌中心在哪
    let lift = -1; for (let i = 0; i < 3; i++) if (u > T0[i] - .4 && u < T0[i] + D * .38 + .6) lift = i;
    const turned = tb.filter(x => x[0] > 1.6).length; let pr = tipAt(edgeR(turned), fR, 0), ar = 0, gr = .35;
    if (lift >= 0) { const a = T0[lift], tau = (u - a) / D, [thr, bdr] = turnOf(Math.min(tau, .38)), [ep, ang] = leafPt(thr, bdr, leafY(lift, thr), 1, zg);
      const grab = M.ease.inOut2(ss(a - .4, a, u)), let_ = M.ease.inOut2(ss(a + D * .38, a + D * .38 + .6, u));
      pr = tipAt(edgeR(lift), fR, 0).lerp(tipAt(ep.clone().add(V3(.04, 0, 0)), fR, ang), grab).lerp(tipAt(edgeR(lift + 1), fR, 0), let_); ar = ang * grab * (1 - let_); gr = .35 + .3 * grab * (1 - let_); }
    const P = RM.pawR; P.visible = true; P.position.copy(pr); P.quaternion.copy(quat(fR, ar)); P.scale.set(.5, .5, .5); P.userData.grip(gr, .1);
    // 左手：书合着时指尖搭在书脊外侧（不压在封面上），封面翻起来时挪到左边，指尖搭在封面落下来的位置外面
    const open = M.ease.inOut2(ss(.85, 1.45, u)), PL = RM.pawL; PL.visible = true;
    PL.position.copy(tipAt(V3(-.04, .03, zg), fL, 0).lerp(tipAt(V3(-w - .06, leafY(0, Math.PI) + .03, zg), fL, 0), open)); PL.position.y += .25 * Math.sin(Math.PI * open);
    PL.quaternion.copy(quat(fL, 0)); PL.scale.set(-.5, .5, .5); PL.userData.grip(.35, .1);
    RM.sc.updateMatrixWorld(true);
    const lean = M.ease.inOut2(M_clamp01(u / s.dur)), eye = RM.hold.localToWorld(V3(.15, 12.6 - 1.1 * lean, .2 + .6 * lean)), ctr = B.localToWorld(V3(1.2 * (1 - M.ease.inOut2(ss(.6, 2.4, u))), 0, .1)), cam = RM.cam;   // 合着时看右半边（书合着只在右边），翻开后看正中；整段慢慢俯近书
    cam.fov = 34; cam.position.copy(eye).add(V3(.25 * Math.sin(u * .5), .18 * Math.sin(u * .37 + 1), 0)); cam.lookAt(ctr.x, ctr.y, ctr.z); cam.updateProjectionMatrix();
    focusOn(RM, cam.position.distanceTo(ctr), 45, 70);
    paint(ctx, M, RM); after4();
  },
  // bar40 起：她坐在茶杯床里低头看秋天那页（燕子飞走了）；bar42 最后一页自己掀起来——空白的，暖光从书里涌出来，书页一张张飞出；bar43 卷成绕着茶杯床转的大漩涡，镜头被卷着升起来
  lastpage(ctx, s, M) {
    const t = s.t, d = RM.d, B = RM.book, t40 = BAR(M, 40), t42 = BAR(M, 42), t43 = BAR(M, 43), u = t - t40;
    const glow = M.ease.inOut2(ss(t42 + .1, t42 + 1.0, t)), hush = ss(t42 - .6, t42 - .1, t) * (1 - glow), wow = M.ease.inOut2(ss(t43 - .3, t43 + 1.4, t));
    moonAt(LOOK4, -.34, .5, 2.6); roomCommon(M, t, { fog: .12, frost: .4, lamp: 300 * (1 - .4 * hush) + 600 * glow, candle: .62 - .12 * hush, look: LOOK4 }); moonHome();
    RM.candle.userData.set(t, .62 - .12 * hush, .78); moonlight(1, 1 - .45 * glow);
    inBed(d, { spin: 0 }); bookInLap(B);
    const [th3, bd3] = turnOf((t - (t42 + .12)) / 1.5); B.userData.set([Math.PI, Math.PI, Math.PI, th3], [0, 0, 0, bd3 * .8]);
    const mt = B.userData.mats; mt.gF.emissiveIntensity = mt.gB.emissiveIntensity = .3 * glow; B.userData.light.intensity = 9 * glow;   // 暖光缓起、不冲白
    const sigh = Math.sin(Math.PI * ss(t42 - 2.6, t42 - 1.2, t)), look = M.ease.inOut2(ss(t42 + .3, t42 + 1.6, t));
    d.userData.pose({ t, quilt: 1, lean: .12 - .1 * look, yaw: -.05 + .35 * wow * Math.sin((t - t43) * .9), pitch: -.62 + .55 * look + .2 * wow, breath: hush > 0 ? .2 : .5 + .5 * Math.sin(u * 1.7) + .4 * sigh, smile: -.18 + .2 * glow + .35 * wow,
      blink: glow > .05 ? 0 : Math.max(blinkAt(t, t40, 3.4, 1.4), .3 * sigh), ear: -.45 - .1 * hush + 1.05 * glow, armR: [1.05 - .2 * glow, -.45 + .3 * glow, 0], armL: [1.05 - .2 * glow, -.45 + .3 * glow, 0], grip: .6 - .3 * glow, spread: .5 * glow, tail: .4 });
    // 飞页：从空白页上一张张冒出来，先往前上方飞（离开她的脸），再绕茶杯床转成漩涡，越转越大、越升越高
    const F = RM.fly, NF = F.children.length, ramp = (x) => x <= 0 ? 0 : x < 1 ? x * x / 2 : x - .5; F.visible = glow > 0; F.userData.mats.mF.emissiveIntensity = F.userData.mats.mB.emissiveIntensity = .14 * glow;
    RM.sc.updateMatrixWorld(true); const bq = B.getWorldQuaternion(new THREE.Quaternion()), H = RM.hold;
    F.position.copy(H.position); F.rotation.copy(H.rotation);
    F.children.forEach((p, i) => { const te = t42 + .45 + i * 2.2 / NF, tau = t - te; p.visible = tau > 0; if (tau <= 0) return;
      const h = (k) => KIT.hash(i, k), Rf = 8 + 9 * h(1), Hf = 4 + 15 * h(2), a0 = (h(3) - .5) * 2.6, e1 = 1 - Math.exp(-tau * 1.25), e2 = 1 - Math.exp(-tau * .8), ro = ramp(t - t43);
      const a = a0 * (1 - Math.exp(-tau)) + (h(4) < .5 ? 1 : 1) * (1.05 * tau + 1.3 * ro), r = 3.4 + (Rf - 3.4) * e1 + 2.2 * ro * h(5), y = 6.3 + Hf * e2 + 2.4 * ro * (.4 + h(6));
      p.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
      const flat = new THREE.Quaternion().copy(H.getWorldQuaternion(new THREE.Quaternion())).invert().multiply(bq), rad = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2 + .5 * Math.sin(tau * 2.1 + 6 * h(7)), a + .4 * Math.sin(tau * 1.3 + 6 * h(8)), .45 * Math.sin(tau * 1.7 + 6 * h(9)), 'YXZ'));
      p.quaternion.copy(flat).slerp(rad, M.ease.inOut2(M_clamp01(tau / .7))); p.scale.setScalar(.45 + 1.45 * e2); });
    // 镜头：她右侧稍前（看得到低头的侧脸和书页）慢慢推近 → bar42 起升高、往外让 → bar43 起绕着漩涡转着往上升（转速 ≤ 25°/s）
    const pre = M_clamp01(u / (t42 - t40)), up = M.ease.inOut2(ss(t42, t43 + 3.6, t)), orb = ramp((t - t43) / 1.2) * 1.2 * .42;
    const R = 19 - 3.5 * pre + 22 * up, Y = 12.8 - .6 * pre + 30 * up, a = -.85 + .047 * u + orb, cam = RM.cam; cam.fov = 32;   // 一直往她正面那边弧移，bar43 起加速环绕（同一方向）
    cam.position.copy(H.localToWorld(V3(Math.sin(a) * R, Y, Math.cos(a) * R))); const lk = H.localToWorld(V3(0, 8.8 + 6 * up, 1.2 - 1.2 * up)); cam.lookAt(lk); cam.updateProjectionMatrix();
    const head = d.userData.P.head.getWorldPosition(V3()), fp = M.ease.inOut2(ss(t43 - .5, t43 + 1.5, t)); focusOn(RM, cam.position.distanceTo(head) * (1 - fp) + (R - 12) * fp, 45 - 15 * up, 80);   // bar43 起焦点从她拉到镜头这边的书页上
    paint(ctx, M, RM); after4(); mt.gF.emissiveIntensity = mt.gB.emissiveIntensity = 0; B.userData.light.intensity = 0;
  },
};
