/* ===== قنديل ٣D — الأثاث والعناصر التفاعلية والنور ===== */

Q.items = [];          // كل حاجة ممكن تتفاعل معاها
Q.lights = [];         // كل النور اللي بيتغيّر مع الوقت
Q.anim = [];           // حاجات بتتحرك كل فريم

Q.addItem = function(o){
  o.pos = o.pos || new THREE.Vector3();
  Q.items.push(o);
  return o;
};

/* لهب صغير: نقاط مضيئة بتطلع لفوق */
Q.makeFlame = function(parent, x, y, z, scale, color){
  scale = scale || 1;
  const N = 14;
  const pos = new Float32Array(N*3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: color || 0xffb457, size: 0.30*scale, map: Q.tex.glow, transparent: true,
    opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: false
  });
  const pts = new THREE.Points(geo, mat);
  pts.position.set(x, y, z);
  parent.add(pts);
  const seeds = [];
  for (let i = 0; i < N; i++) seeds.push({ t: Math.random(), sp: 0.55 + Math.random()*0.6, r: Math.random()*0.12 });
  pts.userData.update = (dt) => {
    const a = geo.attributes.position.array;
    for (let i = 0; i < N; i++){
      const s = seeds[i];
      s.t += dt * s.sp;
      if (s.t > 1) { s.t -= 1; s.r = Math.random()*0.12; }
      const k = s.t;
      a[i*3]   = Math.sin(k*7 + i)*0.06*scale*(1-k) + s.r*Math.sin(i);
      a[i*3+1] = k * 0.55 * scale;
      a[i*3+2] = Math.cos(k*6 + i)*0.06*scale*(1-k);
    }
    geo.attributes.position.needsUpdate = true;
    mat.opacity = 0.9;
  };
  pts.visible = false;
  return pts;
};

/* جسم قابل للولع */
Q.lightable = function(o){
  // o: {id, label, pos, scale, color, intensity, distance, parent}
  const grp = new THREE.Group();
  grp.position.copy(o.pos);
  (o.parent || Q.root).add(grp);

  const flame = Q.makeFlame(grp, 0, o.flameY || 0.06, 0, o.scale || 1, o.color || 0xffb457);
  const light = null;   // النور بيتاخد من بور لييتس في game.js

  const obj = { id: o.id, label: o.label, pos: o.pos.clone(), r: o.r || 2.0,
    grp, flame, light, lit: false, kind: 'light', intensity: o.intensity || 1.6,
    distance: o.distance || 9, color: o.color || 0xffb45a, emitters: o.emitters || [],
    lightPos: new THREE.Vector3(o.pos.x, o.pos.y + (o.flameY || 0) + 0.22, o.pos.z) };
  Q.items.push(obj);
  Q.lights.push(obj);
  return obj;
};

Q.setLit = function(obj, on){
  if (!obj) return;
  if (obj.lit === !!on && obj.flame) { if (Q.rebuildPools) Q.rebuildPools(); return; }
  obj.lit = !!on;
  obj.flame.visible = !!on;
  if (Q.rebuildPools) Q.rebuildPools();
  if (obj.emitters) obj.emitters.forEach(m => {
    const mat = (m && m.material) ? m.material : m;
    if (mat && mat.emissiveIntensity !== undefined) mat.emissiveIntensity = on ? 1.0 : 0.0;
  });
};

/* ================= الأثاث والعناصر ================= */
Q.buildProps = function(scene){
  const root = Q.root;
  const add = (m) => { root.add(m); return m; };

  /* ---------- الفسقية ---------- */
  const fount = new THREE.Group();
  fount.position.set(0, 0, 0);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(2.5, 2.62, 0.8, 8), Q.M.stoneD);
  basin.position.y = 0.4; fount.add(basin);
  const rim = new THREE.Mesh(new THREE.CylinderGeometry(2.62, 2.62, 0.16, 8), Q.M.stone);
  rim.position.y = 0.84; fount.add(rim);
  const waterMat = Q.mat.toon(0x3fa0a8, { map: Q.tex.water, emissive: 0x1b5a60, emissiveIntensity: 0.7 });
  const water = new THREE.Mesh(new THREE.CircleGeometry(2.32, 8), waterMat);
  water.rotation.x = -Math.PI/2; water.position.y = 0.78; fount.add(water);
  Q.anim.push((dt) => { waterMat.map.offset.x += dt*0.012; waterMat.map.offset.y += dt*0.008; });
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.38, 1.7, 8), Q.M.stoneD);
  pillar.position.y = 1.5; fount.add(pillar);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.55, 0.3, 8), Q.M.stone);
  bowl.position.y = 2.35; fount.add(bowl);
  const bowlWater = new THREE.Mesh(new THREE.CircleGeometry(0.88, 8), waterMat);
  bowlWater.rotation.x = -Math.PI/2; bowlWater.position.y = 2.5; fount.add(bowlWater);
  // ماسورة ماء
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.5, 6),
    Q.mat.basic(0x9fe6ee, { opacity: 0.35 }));
  stream.position.y = 1.65; fount.add(stream);
  add(fount);
  Q.addCollider(-2.7, -2.7, 2.7, 2.7);
  Q.addItem({ id:'fountain', label:'الفسقية', pos:new THREE.Vector3(0, 0.8, 0), r:3.2, kind:'prop' });

  /* ---------- دكّة أم هانم ---------- */
  const stall = new THREE.Group();
  stall.position.set(9.6, 0, 4.4);
  Q.box(stall, 1.8, 1.0, 3.4, Q.M.wood, 0, 0.5, 0);
  Q.box(stall, 2.0, 0.1, 3.6, Q.M.woodDark, 0, 1.03, 0);
  for (let i = 0; i < 4; i++){
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.34, 8), Q.M.brass);
    jar.position.set(-0.4 + (i%2)*0.7, 1.25, -1.2 + i*0.8); stall.add(jar);
  }
  // مظلّة
  const awn = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 3.8), Q.M.rug);
  awn.position.set(-0.2, 2.5, 0); awn.rotation.z = 0.06; stall.add(awn);
  [-1.6, 1.6].forEach(z => Q.box(stall, 0.1, 2.5, 0.1, Q.M.woodDark, -1.4, 1.25, z));
  add(stall);
  Q.addCollider(9.1, 3.0, 10.4, 5.9);
  Q.addItem({ id:'stall', label:'دكّة أم هانم', pos:new THREE.Vector3(9.6, 1.2, 4.4), r:2.4, kind:'prop' });

  /* ---------- القنديل الأم ---------- */
  const ml = new THREE.Group();
  ml.position.set(-22, 0, 0);
  const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 3.4, 5), Q.M.iron);
  chain.position.y = 5.6; ml.add(chain);
  const topCone = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.5, 6), Q.M.brass);
  topCone.position.y = 3.9; ml.add(topCone);
  const glassMat = Q.mat.toon(0xdca152, { emissive: 0x5a2c08, emissiveIntensity: 0.4, transparent: true, opacity: 0.94 });
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.44, 1.05, 6), glassMat);
  glass.position.y = 3.1; ml.add(glass);
  const bottom = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.34, 0.28, 6), Q.M.brass);
  bottom.position.y = 2.45; ml.add(bottom);
  for (let i = 0; i < 6; i++){
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.2, 0.06), Q.M.brass);
    const a = i/6*Math.PI*2;
    bar.position.set(Math.cos(a)*0.58, 3.1, Math.sin(a)*0.58);
    ml.add(bar);
  }
  add(ml);
  const motherLantern = Q.lightable({
    id:'lantern', label:'القنديل الأم', pos:new THREE.Vector3(-22, 3.0, 0),
    scale: 2.4, color: 0xffc879, intensity: 3.2, distance: 26, flameY: 0.0, r: 3.4, parent: ml,
    emitters: [glass]
  });
  motherLantern.grp.position.set(0, 0, 0);
  motherLantern.mother = true;
  motherLantern.emissiveMat = glassMat;
  Q.motherLantern = motherLantern;
  Q.addItem({ id:'lantern', label:'القنديل الأم', pos:new THREE.Vector3(-22, 1.2, 0), r:3.4, kind:'prop' });

  /* ---------- فوانيس معلّقة في الساحة والرواق ---------- */
  const hangPos = [
    [-8, 4.6, -10.2], [-1, 4.6, -10.2], [6, 4.6, -10.2],
    [11.2, 4.6, -5], [11.2, 4.6, 2],
    [-34, 2.7, 0], [-40, 2.7, 0], [-48, 2.7, 0]
  ];
  hangPos.forEach((p, i) => {
    const g = new THREE.Group();
    g.position.set(p[0], p[1], p[2]);
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.9, 4), Q.M.iron);
    cord.position.y = 0.45; g.add(cord);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.4, 6), Q.M.brass);
    g.add(body);
    const glassM = Q.mat.toon(0xffc98a, { emissive: 0x000000, emissiveIntensity: 0 });
    const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.11, 0.3, 6), glassM);
    g.add(gl);
    root.add(g);
    const L = Q.lightable({
      id: 'lamp' + i, label: 'فانوس', pos: new THREE.Vector3(p[0], p[1] - 0.1, p[2]),
      scale: 0.75, color: 0xffbe72, intensity: 1.1, distance: 10, flameY: -0.05, r: 1.5, parent: g,
      emitters: [glassM]
    });
    L.grp.position.set(0, 0, 0);
    // الساحة مولّعة من الأول، الرواق نصّه
    if (i < 5 || i === 7) Q.setLit(L, true);
  });

  /* ---------- مجمرة الفصل + الشمعة ---------- */
  const braz = new THREE.Group();
  braz.position.set(-46.6, 0, -3.6);
  const bbowl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.26, 0.4, 8), Q.M.iron);
  bbowl.position.y = 0.7; braz.add(bbowl);
  for (let i = 0; i < 3; i++){
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.7, 5), Q.M.iron);
    const a = i/3*Math.PI*2;
    leg.position.set(Math.cos(a)*0.22, 0.35, Math.sin(a)*0.22);
    leg.rotation.z = Math.cos(a)*0.2; leg.rotation.x = -Math.sin(a)*0.2;
    braz.add(leg);
  }
  add(braz);
  Q.addItem({ id:'brazier', label:'المجمرة', pos:new THREE.Vector3(-46.6, 0.9, -3.6), r:2.0, kind:'prop' });

  // الشمعة على حامل
  const stand = new THREE.Group();
  stand.position.set(-43.5, 0, -5.4);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 0.9, 6), Q.M.brass);
  pole.position.y = 0.45; stand.add(pole);
  const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.1, 0.06, 8), Q.M.brass);
  dish.position.y = 0.92; stand.add(dish);
  const candleMat = Q.mat.toon(0xf2e6c8);
  const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.28, 7), candleMat);
  candle.position.y = 1.09; stand.add(candle);
  add(stand);
  Q.addCollider(-43.7, -5.6, -43.3, -5.2);
  const candleL = Q.lightable({
    id:'candle', label:'الشمعة', pos:new THREE.Vector3(-43.5, 1.22, -5.4),
    scale: 0.45, color: 0xffd9a0, intensity: 0.8, distance: 6, flameY: 0.02, r: 2.2, parent: stand,
    emitters: [candleMat]
  });
  candleL.grp.position.set(0, 1.2, 0);
  candleL.practice = true;

  /* ---------- الحجر السرّي (باب الممر) ---------- */
  const panelMat = Q.mat.toon(0x7a6f5e, { map: Q.tex.plaster });
  const panel = new THREE.Mesh(new THREE.BoxGeometry(2.05, 2.66, 0.34), panelMat);
  panel.position.set(-44, 1.33, 2.4);
  add(panel);
  // نقش كف الإيد
  const hand = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.5), Q.mat.basic(0x2a2418, { opacity: 0.55, blending: THREE.NormalBlending }));
  hand.position.set(-44, 1.4, 2.19);
  add(hand);
  const panelColl = { minX: -45.1, minZ: 2.2, maxX: -42.9, maxZ: 2.6 };
  Q.colliders.push(panelColl);
  Q.panelObj = panel;
  Q.panelColl = panelColl;
  Q.addItem({ id:'panel', label:'حجر في الحيطة', pos:new THREE.Vector3(-44, 1.4, 2.4), r:2.2, kind:'panel' });

  /* ---------- خزانة عبده + الفتيل ---------- */
  const cup = new THREE.Group();
  cup.position.set(-47.2, 0, 11.4);
  Q.box(cup, 0.9, 2.0, 1.6, Q.M.woodDark, 0, 1.0, 0);
  const door = Q.box(cup, 0.08, 1.7, 1.4, Q.M.wood, 0.48, 1.0, 0);
  Q.box(cup, 0.06, 0.2, 0.1, Q.M.brass, 0.53, 1.05, 0.35);
  add(cup);
  Q.addCollider(-47.8, 10.5, -46.5, 12.3);
  Q.cupboardDoor = door;
  Q.addItem({ id:'cupboard', label:'خزانة عبده', pos:new THREE.Vector3(-46.7, 1.1, 11.4), r:2.2, kind:'cupboard' });

  // الفتيل جوه الخزانة
  const wick = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.34, 6), Q.M.brass);
  wick.rotation.z = Math.PI/2;
  wick.position.set(-47.0, 1.15, 11.4);
  wick.visible = false;
  add(wick);
  Q.wickMesh = wick;
  Q.addItem({ id:'wick', label:'فتيل القنديل', pos:new THREE.Vector3(-47.0, 1.15, 11.4), r:1.8, kind:'wick' });

  /* ---------- فوانيس الممر (مقفولة) ---------- */
  [[-45.35, 2.1, 4.4], [-45.35, 2.1, 6.6], [-42.65, 2.1, 5.4]].forEach((p, i) => {
    const g = new THREE.Group(); g.position.set(p[0], p[1], p[2]);
    const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.26, 6), Q.M.brass);
    g.add(gl);
    root.add(g);
    const L = Q.lightable({
      id:'passage_lamp'+i, label:'فانوس الحائط', pos:new THREE.Vector3(p[0], p[1], p[2]),
      scale: 0.7, color: 0xffb457, intensity: 1.2, distance: 8, flameY: 0.0, r: 1.8, parent: g,
      emitters: []
    });
    L.grp.position.set(0, 0, 0);
  });

  /* ---------- حجرة الممر: رفوف وورق ---------- */
  const shelf = new THREE.Group();
  shelf.position.set(-47.4, 0, 9.4);
  Q.box(shelf, 0.7, 2.2, 1.8, Q.M.woodDark, 0, 1.1, 0);
  for (let i = 0; i < 3; i++){
    for (let k = 0; k < 5; k++){
      const b = Q.box(shelf, 0.16, 0.3, 0.1, Q.M.rug, 0.0, 0.5 + i*0.6, -0.7 + k*0.34);
      b.material = Q.M.rug;
    }
  }
  add(shelf);
  Q.addCollider(-47.8, 8.4, -47.0, 10.4);

  /* ---------- القاعة: سجاجيد ودكك ---------- */
  [[-24, 0, 0, 8, 5], [-19, 0, 5, 5, 3]].forEach(r => {
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(r[3], r[4]), Q.M.rug);
    rug.rotation.x = -Math.PI/2; rug.position.set(r[0], 0.04, r[2]);
    add(rug);
  });
  [[-27.6, -4], [-27.6, 3], [-16.4, -4], [-16.4, 3]].forEach(p => {
    const bench = new THREE.Group(); bench.position.set(p[0], 0, p[1]);
    Q.box(bench, 0.6, 0.12, 2.2, Q.M.wood, 0, 0.5, 0);
    Q.box(bench, 0.6, 0.5, 0.14, Q.M.woodDark, 0, 0.25, -0.9);
    Q.box(bench, 0.6, 0.5, 0.14, Q.M.woodDark, 0, 0.25, 0.9);
    add(bench);
    Q.addCollider(p[0]-0.4, p[1]-1.2, p[0]+0.4, p[1]+1.2);
  });

  /* ---------- الفصل: دكك وسبورة ---------- */
  const board = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.7, 0.08), Q.mat.toon(0x1c2a24));
  board.position.set(-43.5, 2.4, -10.8); add(board);
  Q.box(root, 3.8, 0.12, 0.18, Q.M.wood, -43.5, 1.5, -10.75);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 2; c++){
    const x = -45.6 + c*3.4, z = -4.2 - r*2.6;
    const desk = new THREE.Group(); desk.position.set(x, 0, z);
    Q.box(desk, 1.5, 0.1, 0.72, Q.M.wood, 0, 0.72, 0);
    [[-0.65, -0.28], [0.65, -0.28], [-0.65, 0.28], [0.65, 0.28]].forEach(l => {
      Q.box(desk, 0.09, 0.72, 0.09, Q.M.woodDark, l[0], 0.36, l[1]);
    });
    Q.box(desk, 1.4, 0.1, 0.34, Q.M.wood, 0, 0.44, 0.62);
    add(desk);
    Q.addCollider(x-0.8, z-0.45, x+0.8, z+0.45);
    Q.addCollider(x-0.75, z+0.5, x+0.75, z+0.85);
  }
  // مكتب الأستاذ
  const tdesk = new THREE.Group(); tdesk.position.set(-46.6, 0, -9.4);
  Q.box(tdesk, 2.0, 0.12, 0.9, Q.M.wood, 0, 0.85, 0);
  Q.box(tdesk, 1.8, 0.8, 0.7, Q.M.woodDark, 0, 0.42, 0);
  add(tdesk);
  Q.addCollider(-47.7, -9.9, -45.5, -8.9);
  // كتب على المكتب
  for (let i = 0; i < 3; i++){
    const bk = Q.box(root, 0.3, 0.07, 0.22, Q.M.rug, -47.0 + i*0.06, 0.95 + i*0.07, -9.4 + i*0.03);
    bk.rotation.y = 0.1*i;
  }

  /* ---------- أعمدة إنارة على الحيطة (زينة) ---------- */
  const bannerMat = Q.mat.toon(0x3a2b52, { side: THREE.DoubleSide });
  [-27, -19].forEach(x => {
    const b = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 3.2), bannerMat);
    b.position.set(x, 4.4, 8.7); b.rotation.y = Math.PI;
    add(b);
  });

  /* ---------- غبار في الهوا ---------- */
  const DUST = 260;
  const dp = new Float32Array(DUST*3), ds = new Float32Array(DUST);
  for (let i = 0; i < DUST; i++){
    dp[i*3] = -30 + Math.random()*44;
    dp[i*3+1] = 0.4 + Math.random()*5;
    dp[i*3+2] = -11 + Math.random()*22;
    ds[i] = 0.5 + Math.random();
  }
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xffe0b0, size: 0.055, map: Q.tex.glow, transparent: true, opacity: 0.5,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: false
  });
  const dust = new THREE.Points(dg, dustMat);
  add(dust);
  Q.anim.push((dt, t) => {
    const a = dg.attributes.position.array;
    for (let i = 0; i < DUST; i++){
      a[i*3+1] += dt * 0.06 * ds[i];
      a[i*3] += Math.sin(t*0.3 + i) * dt * 0.02;
      if (a[i*3+1] > 5.6) a[i*3+1] = 0.3;
    }
    dg.attributes.position.needsUpdate = true;
  });

  return root;
};
