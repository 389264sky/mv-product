// winter.js —— 第六段：小巷的大雪、空燕窝被雪填满、屋里的落叶漩涡变燕子。单位厘米。
function buildWinter() {
  ST.snowDense = snowField(9000, [170, 170, 170], { size: .24, fall: 5.5, wind: 2.2, alpha: 0 }); ST.sc.add(ST.snowDense); ST.sc.userData.noDepth.push(ST.snowDense);
  ST.nestFeather = featherMesh(); ST.nestFeather.scale.setScalar(.42); ST.nestFeather.rotation.set(-1.25, .3, -.5); ST.nestFeather.position.set(.6, -1.6, 2.2); ST.nest.add(ST.nestFeather); ST.nestFeather.visible = false;
  const lm = felt('#ffffff', { sheen: '#ffd8a0', m: { side: THREE.DoubleSide } }), cols = ['#c8562a', '#e2a23c', '#b8401f', '#d98a2b', '#8f3a1c', '#e9c25a'], c = new THREE.Color();
  RM.leaves = new THREE.InstancedMesh(leafGeo(), lm, 300); RM.leaves.castShadow = true; RM.leaves.frustumCulled = false; RM.leaves.visible = false;
  for (let i = 0; i < 300; i++) RM.leaves.setColorAt(i, c.set(cols[Math.floor(KIT.hash(i, 901) * 6)])); RM.sc.add(RM.leaves);
  RM.flock = Array.from({ length: 10 }, () => { const b = swallow(); b.visible = false; RM.sc.add(b); return b; });
  RM.auCam = new THREE.PerspectiveCamera(58, 16 / 9, 1, 4000); RM.auCam.position.set(10, 42, 175); RM.auCam.lookAt(-8, 50, 0);
  const tg = new THREE.Mesh(new THREE.SphereGeometry(.2, 24, 16), new THREE.MeshPhysicalMaterial({ color: C('#ffffff'), roughness: .02, metalness: 0, transmission: .92, thickness: .35, ior: 1.33, clearcoat: 1 }));
  tg.scale.set(.85, 1.1, .7); tg.visible = false; tg.userData.mat0 = tg.material; RM.d.userData.P.eyeBalls[0].parent.add(tg); RM.tear = tg;   // 原来的玻璃材质（结冰时换掉，拍完换回）
  RM.scarf = RM.d.children.find(o => o.geometry && o.geometry.type === 'TorusGeometry');
}
// 窗外换成秋天：从秋树世界拍一张当背景板（拍之前把秋树的叶子按 tGust 摆好）
function autumnBacking(t, tg) {
  const W = AU; W.tree.userData.leaves.visible = true; W.tree.userData.leaves.userData.set(t, tg); W.swarm.visible = true; W.swarm.userData.set(t * .6, V3(0, 50, 80), V3(30, 4, -4), 3, 1.4);
  for (const b of W.flock) b.visible = false; if (BIRD.parent === W.sc) BIRD.visible = false; if (RM.d.parent === W.sc) RM.d.visible = false; W.sunAt(V3(0, 50, 20), 120);
  R.toneMapping = THREE.NoToneMapping; R.setRenderTarget(RM.backRT); R.render(W.sc, RM.auCam); R.setRenderTarget(null);
}
// 她家屋顶屋脊的顶面（往下打一条射线，算一次存起来）
function roofSeat() { if (ST.seat) return ST.seat.clone(); const rc = new THREE.Raycaster(V3(-60, 400, 86), V3(0, -1, 0)); ST.houses[0].updateMatrixWorld(true); const h = rc.intersectObject(ST.houses[0], true)[0]; ST.seat = V3(-60, h ? h.point.y : 106, 86); return ST.seat.clone(); }
