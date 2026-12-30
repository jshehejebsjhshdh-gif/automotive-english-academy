/* ===== قنديل ٣D — طبقة التفاصيل: نقش، تيجان أعمدة، نبات، حاجات مبعثرة، ظل تحت كل حاجة ===== */

Q.shadowTex = (function(){
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 2, 64, 64, 63);
  gr.addColorStop(0, 'rgba(0,0,0,.5)');
  gr.addColorStop(0.55, 'rgba(0,0,0,.28)');
  gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();

Q.shadows = [];
Q.contactShadow = function(x, z, size, op, y){
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size),
    new THREE.MeshBasicMaterial({ map: Q.shadowTex, transparent: true, depthWrite: false,
      opacity: op == null ? 0.7 : op, color: 0x000000 }));
  m.rotation.x = -Math.PI/2;
  m.position.set(x, (y == null ? 0.035 : y), z);
  m.renderOrder = 1;
  (Q.detailGroup || Q.root).add(m);
  Q.shadows.push(m);
  return m;
};

Q.buildDetail = function(scene){
  const DG = new THREE.Group();
  Q.root.add(DG);
  Q.detailGroup = DG;
  const root = DG;
  const add = m => { root.add(m); return m; };

  Q.M.carve = Q.mat.toon(0xf0dcb8, { map: Q.tex.carve });
  Q.M.carveD = Q.mat.toon(0xd8c49c, { map: Q.tex.carve });

  /* ---------- شرايط نقش محفور على الحيطة ---------- */
  function carveBand(w, d, x, z, y, mat, ry){
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.9, d), mat || Q.M.carve);
    m.position.set(x, y, z);
    if (ry) m.rotation.y = ry;
    root.add(m);
    // حافتين بارزتين
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.07, d + 0.08), Q.M.stoneD);
    cap.position.set(x, y + 0.48, z);
    if (ry) cap.rotation.y = ry;
    root.add(cap);
    const cap2 = cap.clone(); cap2.position.y = y - 0.48; root.add(cap2);
  }
  carveBand(27.2, 0.14, -1, -11.36, 3.1);
  carveBand(27.2, 0.14, -1, 11.36, 3.1);
  carveBand(0.14, 22.6, 12.36, 0, 3.1);
  carveBand(0.14, 22.6, -13.86, 0, 3.1);
  carveBand(15.6, 0.14, -22, -8.72, 3.6, Q.M.carveD);
  carveBand(15.6, 0.14, -22, 8.72, 3.6, Q.M.carveD);
  carveBand(21.6, 0.12, -41, 2.24, 2.1, Q.M.carveD);
  carveBand(21.6, 0.12, -41, -2.24, 2.1, Q.M.carveD);

  /* ---------- تيجان وقواعد الأعمدة ---------- */
  const colPos = [];
  [-26, -18].forEach(x => [-6, 0, 6].forEach(z => colPos.push([x, z])));
  const capGeo = new THREE.BoxGeometry(0.86, 0.2, 0.86);
  const abacus = new THREE.BoxGeometry(1.0, 0.14, 1.0);
  const ringGeo = new THREE.TorusGeometry(0.34, 0.055, 5, 10);
  const caps = new THREE.InstancedMesh(capGeo, Q.M.stone, colPos.length);
  const abs = new THREE.InstancedMesh(abacus, Q.M.stoneD, colPos.length);
  const rings = new THREE.InstancedMesh(ringGeo, Q.M.stoneD, colPos.length);
  const mtx = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1,1,1);
  const qx = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0), Math.PI/2);
  colPos.forEach((p, i) => {
    mtx.compose(new THREE.Vector3(p[0], 6.2, p[1]), q, one); caps.setMatrixAt(i, mtx);
    mtx.compose(new THREE.Vector3(p[0], 6.36, p[1]), q, one); abs.setMatrixAt(i, mtx);
    mtx.compose(new THREE.Vector3(p[0], 6.02, p[1]), qx, one); rings.setMatrixAt(i, mtx);
    Q.contactShadow(p[0], p[1], 1.5, 0.55);
  });
  root.add(caps, abs, rings);

  // تيجان أعمدة الساحة
  const arcCols = [];
  for (let i = 0; i < 6; i++) arcCols.push([-11 + i*3.6, -10.3]);
  for (let i = 0; i < 5; i++) arcCols.push([11.4, -8.4 + i*3.6]);
  const aCaps = new THREE.InstancedMesh(new THREE.BoxGeometry(0.72, 0.18, 0.72), Q.M.stone, arcCols.length);
  const aAbs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.86, 0.12, 0.86), Q.M.stoneD, arcCols.length);
  arcCols.forEach((p, i) => {
    mtx.compose(new THREE.Vector3(p[0], 4.3, p[1]), q, one); aCaps.setMatrixAt(i, mtx);
    mtx.compose(new THREE.Vector3(p[0], 4.45, p[1]), q, one); aAbs.setMatrixAt(i, mtx);
    Q.contactShadow(p[0], p[1], 1.1, 0.5);
  });
  root.add(aCaps, aAbs);

  /* ---------- حجر مفتاح في نص كل قوس ---------- */
  const keyGeo = new THREE.BoxGeometry(0.26, 0.42, 0.52);
  const keys = new THREE.InstancedMesh(keyGeo, Q.M.stone, 9);
  let ki = 0;
  for (let i = 0; i < 5; i++){
    mtx.compose(new THREE.Vector3(-11 + 1.8 + i*3.6, 5.98, -10.3), q, one); keys.setMatrixAt(ki++, mtx);
  }
  const qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0), Math.PI/2);
  for (let i = 0; i < 4; i++){
    mtx.compose(new THREE.Vector3(11.4, 5.98, -8.4 + 1.8 + i*3.6), qy, one); keys.setMatrixAt(ki++, mtx);
  }
  root.add(keys);

  /* ---------- طاقات محفورة (نيش) في حيطة الساحة ---------- */
  function niche(x, z, ry){
    const g = new THREE.Group();
    g.position.set(x, 1.9, z);
    g.rotation.y = ry || 0;
    Q.box(g, 1.5, 2.4, 0.16, Q.M.carve, 0, 0, 0);
    Q.box(g, 1.1, 2.0, 0.2, Q.M.stoneD, 0, -0.05, 0.02);
    Q.box(g, 0.86, 1.7, 0.1, Q.mat.toon(0x6d6152), 0, -0.1, 0.05);
    root.add(g);
  }
  niche(-11, -11.32, 0); niche(-1.5, -11.32, 0); niche(6.5, -11.32, 0);
  niche(-11, 11.32, Math.PI); niche(1.5, 11.32, Math.PI);

  /* ---------- نبات في أُصص ---------- */
  function plant(x, z, scale){
    scale = scale || 1;
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.28*scale, 0.2*scale, 0.42*scale, 8), Q.M.wood);
    pot.position.y = 0.21*scale; g.add(pot);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.31*scale, 0.31*scale, 0.07*scale, 8), Q.M.brass);
    rim.position.y = 0.42*scale; g.add(rim);
    const leafMat = Q.mat.toon(0x6aa84a, { emissive: 0x14220e });
    for (let i = 0; i < 7; i++){
      const h = (0.7 + Math.random()*0.7) * scale;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.09*scale, h, 4), leafMat);
      const a = i/7*Math.PI*2;
      leaf.position.set(Math.cos(a)*0.13*scale, 0.42*scale + h/2, Math.sin(a)*0.13*scale);
      leaf.rotation.z = Math.cos(a)*0.42; leaf.rotation.x = -Math.sin(a)*0.42;
      g.add(leaf);
    }
    root.add(g);
    Q.contactShadow(x, z, 1.1*scale, 0.55);
    Q.addCollider(x - 0.3*scale, z - 0.3*scale, x + 0.3*scale, z + 0.3*scale);
  }
  plant(-12.4, -10.2, 1.15); plant(10.2, -10.2, 1.0); plant(-12.4, 10.2, 1.0);
  plant(-28.6, -7.8, 0.95); plant(-15.6, 7.8, 0.95); plant(-51.2, 1.9, 0.8);

  /* ---------- حاجات مبعثرة: صناديق وجرار ووسائد ---------- */
  function crate(x, z, s, ry){
    s = s || 1;
    const g = new THREE.Group();
    g.position.set(x, 0, z); g.rotation.y = ry || 0;
    Q.box(g, 0.62*s, 0.5*s, 0.62*s, Q.M.wood, 0, 0.25*s, 0);
    Q.box(g, 0.66*s, 0.06*s, 0.66*s, Q.M.woodDark, 0, 0.5*s, 0);
    Q.box(g, 0.66*s, 0.06*s, 0.66*s, Q.M.woodDark, 0, 0.06*s, 0);
    root.add(g);
    Q.contactShadow(x, z, 1.1*s, 0.5);
    Q.addCollider(x - 0.35*s, z - 0.35*s, x + 0.35*s, z + 0.35*s);
  }
  crate(-11.9, 8.6, 1.0, 0.4); crate(-11.3, 9.3, 0.85, -0.2); crate(-29.2, 6.6, 1.1, 0.2);
  crate(-36, -1.7, 0.9, 0.3);

  function jar(x, z, s){
    s = s || 1;
    const g = new THREE.Group(); g.position.set(x, 0, z);
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.26*s, 9, 7), Q.M.brass);
    body.position.y = 0.28*s; body.scale.y = 1.15; g.add(body);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.1*s, 0.14*s, 0.16*s, 8), Q.M.brass);
    neck.position.y = 0.52*s; g.add(neck);
    root.add(g);
    Q.contactShadow(x, z, 0.9*s, 0.5);
    Q.addCollider(x - 0.26*s, z - 0.26*s, x + 0.26*s, z + 0.26*s);
  }
  jar(-12.6, 9.4, 1.0); jar(9.0, 8.8, 1.1); jar(8.4, 8.0, 0.85); jar(-27.4, -8.4, 0.9);

  // وسائد على دكك القاعة
  const cushionMat = Q.mat.toon(0x8a3a46);
  [[-27.4, -4], [-16.6, 3]].forEach(p => {
    for (let i = 0; i < 2; i++){
      const c = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), cushionMat);
      c.scale.set(1.5, 0.5, 1.1);
      c.position.set(p[0], 0.62, p[1] - 0.5 + i*0.9);
      root.add(c);
    }
  });

  /* ---------- ظلال تحت الأثاث الكبير ---------- */
  Q.contactShadow(0, 0, 6.4, 0.55);            // الفسقية
  Q.contactShadow(9.6, 4.4, 4.2, 0.45);        // الدكة
  Q.contactShadow(-22, 0, 5.0, 0.4);           // القنديل
  Q.contactShadow(-46.8, -3.6, 1.6, 0.5);      // المجمرة
  Q.contactShadow(-47.2, 11.4, 1.8, 0.5);      // الخزانة
  Q.contactShadow(-47.4, 9.4, 1.9, 0.45);      // الرفوف
  [-4.2, -6.8, -9.4].forEach(z => [-45.6, -42.2].forEach(x => Q.contactShadow(x, z, 2.0, 0.4)));
  Q.contactShadow(-46.6, -9.4, 2.2, 0.45);

  /* ---------- شرايط حجرية على الأرض (تكسر السطح) ---------- */
  const inlay = Q.mat.toon(0x2f7a70, { map: Q.tex.tile });
  [[-1, 0, 24, 0.5], [0, 0, 0.5, 20]].forEach(r => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(r[2], r[3]), inlay);
    m.rotation.x = -Math.PI/2; m.position.set(r[0], 0.045, r[1]);
    root.add(m);
  });

  try { Q.mergeStatic(DG); } catch (e) { console.warn('merge skipped', e && e.message); }
  return root;
};
