/* ===== قنديل ٣D — بناء المكان: ساحة، قاعة، رواق، فصل، ممر سرّي ===== */

Q.M = {};
Q.buildShell = function(scene){
  const root = new THREE.Group();
  scene.add(root);

  Q.M.stone   = Q.mat.toon(0xe0d6c6, { map: Q.tex.stone });
  Q.M.plaster = Q.mat.toon(0xf4e6ca, { map: Q.tex.plaster });
  Q.M.plasterD= Q.mat.toon(0xd6c2a0, { map: Q.tex.plaster });
  Q.M.tile    = Q.mat.toon(0xffffff, { map: Q.tex.tile });
  Q.M.wood    = Q.mat.toon(0x8a6238, { map: Q.tex.wood });
  Q.M.woodDark= Q.mat.toon(0x3b2418, { map: Q.tex.wood });
  Q.M.brass   = Q.mat.toon(0xc08a3a);
  Q.M.iron    = Q.mat.toon(0x4a4a52);
  Q.M.rug     = Q.mat.toon(0xffffff, { map: Q.tex.rug });
  Q.M.ceil    = Q.mat.toon(0xa8946f);
  Q.M.stoneD  = Q.mat.toon(0xc0b3a0);
  Q.baseCol = { stone:0xe0d6c6, plaster:0xf4e6ca, plasterD:0xd6c2a0, stoneD:0xc0b3a0, ceil:0xa8946f };

  function floor(x1, z1, x2, z2, mat, y){
    const w = x2 - x1, d = z2 - z1;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d, 1, 1), mat);
    m.rotation.x = -Math.PI/2;
    m.position.set((x1+x2)/2, y == null ? 0 : y, (z1+z2)/2);
    root.add(m);
    return m;
  }
  function ceiling(x1, z1, x2, z2, y, mat){
    const m = new THREE.Mesh(new THREE.PlaneGeometry(x2-x1, z2-z1, 1, 1), mat || Q.M.ceil);
    m.rotation.x = Math.PI/2;
    m.position.set((x1+x2)/2, y, (z1+z2)/2);
    root.add(m);
    return m;
  }
  Q.floor = floor; Q.ceiling = ceiling;

  const T = 0.5;  // سماكة الحيطة

  /* ---------------- الساحة ---------------- */
  floor(-15, -12, 13, 12, Q.M.stone, 0);
  // حيطة الشرق فيها البوابة (مقفولة)
  Q.wallX(root, 12.5, -11.5, 11.5, 5.4, T, Q.M.plaster, [{ c: 6.6, w: 3.6, h: 5.2 }]);
  // البوابة الخشبية
  const gate = new THREE.Group();
  Q.box(gate, 1.7, 5.0, 0.22, Q.M.woodDark, -0.86, 2.5, 0);
  Q.box(gate, 1.7, 5.0, 0.22, Q.M.woodDark, 0.86, 2.5, 0);
  for (let i = 0; i < 6; i++) Q.box(gate, 3.4, 0.09, 0.26, Q.M.iron, 0, 0.6 + i*0.8, 0.02);
  gate.position.set(12.35, 0, 6.6);
  gate.rotation.y = Math.PI/2;
  root.add(gate);
  Q.addCollider(12.1, 4.8, 12.6, 8.4);
  // حيطة الجنوب
  Q.wallZ(root, 11.5, -15, 12.5, 5.4, T, Q.M.plaster, [{ c: -6, w: 2.6, h: 3.4 }]);
  // حيطة الشمال
  Q.wallZ(root, -11.5, -15, 12.5, 5.4, T, Q.M.plaster, []);
  // حيطة الغرب فيها مدخل القاعة
  Q.wallX(root, -14, -11.5, 11.5, 5.4, T, Q.M.plaster, [{ c: 0, w: 3.8, h: 4.6 }]);
  // حافة علوية للساحة
  Q.wallZ(root, 11.5, -15, 12.5, 0.5, 0.7, Q.M.stoneD);
  Q.wallZ(root, -11.5, -15, 12.5, 0.5, 0.7, Q.M.stoneD);
  Q.wallX(root, 12.5, -11.5, 11.5, 0.5, 0.7, Q.M.stoneD);
  Q.wallX(root, -14, -11.5, 11.5, 0.5, 0.7, Q.M.stoneD);


  /* ---------------- شرايط بلاط ملوّنة (تباين) ---------------- */
  const bandMat = Q.mat.toon(0xffffff, { map: Q.tex.tile });
  function band(w, d, x, z){
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.85, d), bandMat);
    m.position.set(x, 1.05, z);
    root.add(m);
  }
  band(27.4, 0.12, -1, -11.42);
  band(27.4, 0.12, -1, 11.42);
  band(0.12, 22.8, 12.42, 0);
  band(0.12, 22.8, -13.92, 0);


  /* ---------------- نوافذ مضيئة في حيطة الساحة ---------------- */
  const winGlow = Q.mat.toon(0xffcf8a, { emissive: 0x8a5a20, emissiveIntensity: 1.0 });
  function win(x, z, ry){
    const g = new THREE.Group();
    g.position.set(x, 2.5, z);
    g.rotation.y = ry || 0;
    Q.box(g, 1.15, 1.7, 0.12, Q.M.stoneD, 0, 0, 0);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.4), winGlow);
    gl.position.z = 0.075;
    g.add(gl);
    // قضبان
    Q.box(g, 0.05, 1.4, 0.06, Q.M.iron, -0.2, 0, 0.09);
    Q.box(g, 0.05, 1.4, 0.06, Q.M.iron, 0.2, 0, 0.09);
    Q.box(g, 0.85, 0.05, 0.06, Q.M.iron, 0, 0.2, 0.09);
    root.add(g);
  }
  win(-6, -11.4, 0); win(2, -11.4, 0); win(9.4, -11.4, 0);
  win(-4, 11.4, Math.PI); win(4, 11.4, Math.PI);
  win(12.4, -3, -Math.PI/2); win(12.4, 2.5, -Math.PI/2);

  /* ---------------- القاعة الكبيرة ---------------- */
  floor(-30, -9, -14, 9, Q.M.tile, 0.02);
  ceiling(-30, -9, -14, 9, 7.4);
  Q.wallZ(root, -9, -30, -14, 7.4, T, Q.M.plaster, []);
  Q.wallZ(root, 9, -30, -14, 7.4, T, Q.M.plaster, []);
  Q.wallX(root, -30, -9, 9, 7.4, T, Q.M.plaster, [{ c: 0, w: 3.4, h: 3.8 }]);
  // حواف القاعة
  Q.wallZ(root, -9, -30, -14, 0.6, 0.7, Q.M.stoneD);
  Q.wallZ(root, 9, -30, -14, 0.6, 0.7, Q.M.stoneD);
  // كرانيش القاعة
  for (let i = 0; i < 4; i++){
    Q.box(root, 16, 0.35, 0.5, Q.M.stoneD, -22, 6.6 - i*0.02, -8.4 + i*0.001);
    Q.box(root, 16, 0.35, 0.5, Q.M.stoneD, -22, 6.6 - i*0.02, 8.4);
  }

  /* ---------------- رواق القاعة العلوي + الدرج ---------------- */
  // سقف الرواق العلوي (بلاطة)
  const slab = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.32, 2.5), Q.M.stoneD);
  slab.position.set(-22.2, 1.34, -7.8);
  root.add(slab);
  // حواف الرواق
  Q.box(root, 15.2, 0.5, 0.18, Q.M.stoneD, -22.2, 1.75, -6.6);
  Q.box(root, 0.2, 0.5, 2.5, Q.M.stoneD, -29.8, 1.75, -7.8);
  // سور الرواق (بيتحركش)
  Q.addCollider(-29.9, -6.75, -17.8, -6.45);
  Q.addCollider(-30, -9.1, -14.5, -6.5);
  // الدرج: ٦ درجات
  for (let i = 0; i < 6; i++){
    const h = 0.25 * (i + 1);
    Q.box(root, 2.4, h, 0.44, Q.M.stone, -16.5, h/2, -4.22 - i*0.435);
  }
  Q.addCollider(-17.8, -6.7, -15.2, -4.3);
  // فانوسين على الرواق
  [[-26, 1.5, -8.2], [-18.5, 1.5, -8.2]].forEach(p => {
    const g = new THREE.Group(); g.position.set(p[0], p[1], p[2]);
    g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.12, 0.36, 6), Q.M.brass));
    root.add(g);
    const L = Q.lightable({
      id: 'gal' + p[0], label: 'فانوس', pos: new THREE.Vector3(p[0], p[1], p[2]),
      scale: 0.7, color: 0xffbe72, intensity: 1.0, distance: 9, flameY: 0.05, r: 1.4, parent: g
    });
    L.grp.position.set(0, 0, 0);
    Q.setLit(L, true);
  });

  /* ---------------- الرواق ---------------- */
  floor(-52, -2.4, -30, 2.4, Q.M.stone, 0.02);
  ceiling(-52, -2.4, -30, 2.4, 3.8);
  // حيطة الشمال فيها الممر السرّي (فتحة عند x=-44)
  Q.wallZ(root, 2.4, -52, -30, 3.8, T, Q.M.plasterD, [{ c: -44, w: 2.1, h: 2.7 }]);
  // حيطة الجنوب فيها باب الفصل
  Q.wallZ(root, -2.4, -52, -30, 3.8, T, Q.M.plasterD, [{ c: -43.5, w: 2.3, h: 3.0 }]);
  // نهاية الرواق
  Q.wallX(root, -52, -2.4, 2.4, 3.8, T, Q.M.plasterD, []);
  // عتبات الرواق
  Q.box(root, 22, 0.16, 0.34, Q.M.stoneD, -41, 3.55, 2.25);
  Q.box(root, 22, 0.16, 0.34, Q.M.stoneD, -41, 3.55, -2.25);

  /* ---------------- قاعة الدرس ---------------- */
  floor(-48, -11, -39, -2.4, Q.M.wood, 0.02);
  ceiling(-48, -11, -39, -2.4, 4.2);
  Q.wallX(root, -48, -11, -2.4, 4.2, T, Q.M.plaster, []);
  Q.wallZ(root, -11, -48, -39, 4.2, T, Q.M.plaster, []);
  Q.wallX(root, -39, -11, -2.4, 4.2, T, Q.M.plaster, []);
  // حواف
  Q.wallZ(root, -11, -48, -39, 0.5, 0.6, Q.M.stoneD);
  Q.wallX(root, -48, -11, -2.4, 0.5, 0.6, Q.M.stoneD);
  Q.wallX(root, -39, -11, -2.4, 0.5, 0.6, Q.M.stoneD);

  /* ---------------- الممر السرّي والحجرة ---------------- */
  floor(-45.6, 2.4, -42.4, 8, Q.M.stoneD, 0.02);
  ceiling(-45.6, 2.4, -42.4, 8, 3.0, Q.M.stoneD);
  Q.wallX(root, -45.6, 2.4, 8, 3.0, T, Q.M.stoneD, []);
  Q.wallX(root, -42.4, 2.4, 8, 3.0, 0.4, Q.M.stoneD, []);

  floor(-48, 8, -40, 13, Q.M.stoneD, 0.02);
  ceiling(-48, 8, -40, 13, 3.4, Q.M.stoneD);
  Q.wallX(root, -48, 8, 13, 3.4, T, Q.M.stoneD, []);
  Q.wallX(root, -40, 8, 13, 3.4, 0.4, Q.M.stoneD, []);
  Q.wallZ(root, 13, -48, -40, 3.4, 0.4, Q.M.stoneD, []);
  Q.wallZ(root, 8, -48, -45.6, 3.4, 0.4, Q.M.stoneD, []);
  Q.wallZ(root, 8, -42.4, -40, 3.4, 0.4, Q.M.stoneD, []);

  /* ---------------- كمرات وأعمدة ---------------- */
  // عمدان القاعة
  const colGeo = new THREE.CylinderGeometry(0.26, 0.32, 6.4, 8);
  const capGeo = new THREE.BoxGeometry(0.72, 0.28, 0.72);
  const baseGeo = new THREE.BoxGeometry(0.8, 0.3, 0.8);
  const colPos = [];
  [-26, -18].forEach(x => [-6, 0, 6].forEach(z => colPos.push([x, z])));
  const cols = new THREE.InstancedMesh(colGeo, Q.M.stoneD, colPos.length);
  const caps = new THREE.InstancedMesh(capGeo, Q.M.stoneD, colPos.length);
  const bases = new THREE.InstancedMesh(baseGeo, Q.M.stoneD, colPos.length);
  const mtx = new THREE.Matrix4();
  colPos.forEach((p, i) => {
    mtx.makeTranslation(p[0], 3.2, p[1]); cols.setMatrixAt(i, mtx);
    mtx.makeTranslation(p[0], 6.5, p[1]); caps.setMatrixAt(i, mtx);
    mtx.makeTranslation(p[0], 0.15, p[1]); bases.setMatrixAt(i, mtx);
    Q.addCollider(p[0]-0.45, p[1]-0.45, p[0]+0.45, p[1]+0.45);
  });
  root.add(cols, caps, bases);

  // أروقة الساحة: عمدان وأقواس
  const arcCols = [];
  for (let i = 0; i < 6; i++) arcCols.push([-11 + i*3.6, -10.3]);   // شمال
  for (let i = 0; i < 5; i++) arcCols.push([11.4, -8.4 + i*3.6]);   // شرق
  const aCol = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.22, 0.27, 4.4, 8), Q.M.stoneD, arcCols.length);
  const aCap = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.22, 0.62), Q.M.stoneD, arcCols.length);
  const aBase= new THREE.InstancedMesh(new THREE.BoxGeometry(0.7, 0.26, 0.7), Q.M.stoneD, arcCols.length);
  arcCols.forEach((p, i) => {
    mtx.makeTranslation(p[0], 2.2, p[1]); aCol.setMatrixAt(i, mtx);
    mtx.makeTranslation(p[0], 4.4, p[1]); aCap.setMatrixAt(i, mtx);
    mtx.makeTranslation(p[0], 0.13, p[1]); aBase.setMatrixAt(i, mtx);
    Q.addCollider(p[0]-0.38, p[1]-0.38, p[0]+0.38, p[1]+0.38);
  });
  root.add(aCol, aCap, aBase);

  // قوس واحد مكرّر
  const archShape = new THREE.Shape();
  archShape.moveTo(-1.0, 0);
  archShape.lineTo(-1.0, 0.15);
  archShape.absarc(0, 0.15, 1.0, Math.PI, 0, true);
  archShape.lineTo(1.0, 0);
  archShape.lineTo(0.74, 0);
  archShape.absarc(0, 0.15, 0.74, 0, Math.PI, false);
  archShape.lineTo(-0.74, 0);
  archShape.lineTo(-1.0, 0);
  const archGeo = new THREE.ExtrudeGeometry(archShape, { depth: 0.42, bevelEnabled: false, curveSegments: 8 });
  archGeo.translate(0, 0, -0.21);
  const archCount = 5 + 4;
  const arches = new THREE.InstancedMesh(archGeo, Q.M.stoneD, archCount);
  let ai = 0;
  const q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i < 5; i++){
    v.set(-11 + 1.8 + i*3.6, 4.5, -10.3);
    s.set(1.75, 1.5, 1);
    mtx.compose(v, q, s); arches.setMatrixAt(ai++, mtx);
  }
  const qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0), Math.PI/2);
  for (let i = 0; i < 4; i++){
    v.set(11.4, 4.5, -8.4 + 1.8 + i*3.6);
    s.set(1.75, 1.5, 1);
    mtx.compose(v, qy, s); arches.setMatrixAt(ai++, mtx);
  }
  root.add(arches);

  // سطح الرواق (ظلّة)
  const shade = new THREE.Mesh(new THREE.BoxGeometry(22, 0.3, 2.6), Q.M.woodDark);
  shade.position.set(-0.8, 5.6, -10.2); root.add(shade);
  const shade2 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.3, 20), Q.M.woodDark);
  shade2.position.set(11.3, 5.6, -0.2); root.add(shade2);

  Q.root = root;
  return root;
};
