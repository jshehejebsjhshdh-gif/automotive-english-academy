/* ===== قنديل ٣D — الشخصيات: موديل أنمي مبني بالكود + حركة ===== */

Q.skin = 0xd8a878;

Q.makeHuman = function(cfg){
  const c = Object.assign({
    robe: 0x2a2f52, sash: 0xc99a4b, hair: 0x1a1420, skin: 0xd8a878,
    height: 1.0, build: 1.0, hairStyle: 'short', beard: false, trim: 0x8a6a2a,
    robe2: null, cape: false, outline: 0x0b0d16
  }, cfg || {});

  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const RIM = { rimStrength: 1.25, rimPower: 1.9, rimColor: 0xffe0b8 };
  const EM = c.emissive != null ? c.emissive : 0x1a1e30;
  function cm(hex, extra){
    return Q.mat.toon(hex, Object.assign({ emissive: EM, emissiveIntensity: 1 }, RIM, extra || {}));
  }
  const matRobe = cm(c.robe);
  const matRobe2 = cm(c.robe2 != null ? c.robe2 : c.robe);
  const matSash = cm(c.sash);
  const matSkin = cm(c.skin, { emissive: 0x2a1f18, rimStrength: 1.1 });
  const matHair = cm(c.hair, { emissive: 0x14101c });
  const matTrim = cm(c.trim, { rimStrength: 1.4, rimColor: 0xffe9c4 });
  const matDark = Q.mat.toon(0x1e1c2a, { emissive: 0x121420 });
  const matWhite = Q.mat.toon(0xfffaf0, { emissive: 0x2a2a30 });

  const OL = Q.mat.outline(c.outline, 0.9);
  function part(geo, mat, x, y, z, ol){
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    if (ol === true){
      const o = new THREE.Mesh(geo, OL);
      o.scale.setScalar(1.04);
      m.add(o);
    }
    return m;
  }

  /* ----- جسم ----- */
  const hips = new THREE.Group();
  hips.position.y = 0.92 * c.height;
  body.add(hips);

  const torso = new THREE.Group();
  hips.add(torso);

  const chest = part(new THREE.BoxGeometry(0.42*c.build, 0.50, 0.235), matRobe, 0, 0.26, 0, true);
  chest.geometry.translate(0, 0, 0);
  torso.add(chest);
  // صدر/ياقة
  torso.add(part(new THREE.BoxGeometry(0.31*c.build, 0.15, 0.255), matSash, 0, 0.44, 0.004, false));
  // كتاف
  torso.add(part(new THREE.BoxGeometry(0.13, 0.10, 0.22), matSash, -0.24*c.build, 0.42, 0, false));
  torso.add(part(new THREE.BoxGeometry(0.13, 0.10, 0.22), matSash, 0.24*c.build, 0.42, 0, false));
  // حزام
  torso.add(part(new THREE.BoxGeometry(0.42*c.build, 0.09, 0.25), matSash, 0, 0.02, 0, false));

  // عباءة/جبة من الوسط لتحت
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.25*c.build, 0.42*c.build, 0.98, 9, 1, true), matRobe2);
  skirt.position.y = -0.47;
  const skirtOl = new THREE.Mesh(skirt.geometry, OL);
  skirtOl.scale.setScalar(1.045);
  skirt.add(skirtOl);
  hips.add(skirt);
  const hem = new THREE.Mesh(new THREE.CylinderGeometry(0.43*c.build, 0.44*c.build, 0.09, 9, 1, true), matTrim);
  hem.position.y = -0.93;
  hips.add(hem);

  /* ----- راس ----- */
  const head = new THREE.Group();
  head.position.y = 0.63;
  torso.add(head);
  const skull = part(new THREE.SphereGeometry(0.165, 12, 10), matSkin, 0, 0.02, 0, true);
  skull.scale.set(0.96, 1.02, 0.94);
  head.add(skull);
  // رقبة
  head.add(part(new THREE.CylinderGeometry(0.055, 0.06, 0.1, 6), matSkin, 0, -0.14, 0, false));

  // شعر
  if (c.hairStyle !== 'none'){
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.176, 12, 9, 0, Math.PI*2, 0, Math.PI*0.46), matHair);
    cap.position.set(0, 0.035, -0.005);
    const capOl = new THREE.Mesh(cap.geometry, OL); capOl.scale.setScalar(1.04); cap.add(capOl);
    head.add(cap);
  }
  if (c.hairStyle !== 'none'){
    // غرّة
    const fr = new THREE.Mesh(new THREE.BoxGeometry(0.30, 0.085, 0.10), matHair);
    fr.position.set(0, 0.115, 0.115); fr.rotation.x = -0.25;
    head.add(fr);
    // خصلات جانبية
    const l1 = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.20, 0.09), matHair);
    l1.position.set(-0.155, 0.0, 0.055);
    const l2 = l1.clone(); l2.position.x = 0.155;
    head.add(l1, l2);
  }
  if (c.hairStyle === 'long'){
    const back = part(new THREE.BoxGeometry(0.27, 0.46, 0.13), matHair, 0, -0.17, -0.10);
    head.add(back);
  }
  if (c.hairStyle === 'scarf'){
    const sc = new THREE.Mesh(new THREE.SphereGeometry(0.19, 12, 9, 0, Math.PI*2, 0, Math.PI*0.62), matTrim);
    sc.position.set(0, 0.03, -0.01);
    const scOl = new THREE.Mesh(sc.geometry, OL); scOl.scale.setScalar(1.05); sc.add(scOl);
    head.add(sc);
    const drape = part(new THREE.BoxGeometry(0.30, 0.34, 0.2), matTrim, 0, -0.16, -0.04);
    head.add(drape);
  }
  if (c.beard){
    head.add(part(new THREE.BoxGeometry(0.14, 0.10, 0.10), matHair, 0, -0.11, 0.10, false));
  }

  // عيون أنمي
  const eyes = new THREE.Group();
  eyes.position.set(0, 0.028, 0.145);
  head.add(eyes);
  const matIris = Q.mat.toon(c.iris != null ? c.iris : 0x5a3a22);
  const eyeL = new THREE.Mesh(new THREE.PlaneGeometry(0.112, 0.132), matWhite);
  eyeL.position.set(-0.072, 0, 0.004);
  const eyeR = eyeL.clone(); eyeR.position.x = 0.072;
  eyes.add(eyeL, eyeR);
  const pupL = new THREE.Mesh(new THREE.PlaneGeometry(0.074, 0.098), matIris);
  pupL.position.set(-0.072, -0.006, 0.008);
  const pupR = pupL.clone(); pupR.position.x = 0.072;
  eyes.add(pupL, pupR);
  const pup2L = new THREE.Mesh(new THREE.PlaneGeometry(0.036, 0.054), matDark);
  pup2L.position.set(-0.072, -0.008, 0.011);
  const pup2R = pup2L.clone(); pup2R.position.x = 0.072;
  eyes.add(pup2L, pup2R);
  const hiL = new THREE.Mesh(new THREE.PlaneGeometry(0.032, 0.038), matWhite);
  hiL.position.set(-0.052, 0.028, 0.014);
  const hiR = hiL.clone(); hiR.position.x = 0.092;
  eyes.add(hiL, hiR);
  // رمش علوي
  const lashL = new THREE.Mesh(new THREE.BoxGeometry(0.116, 0.014, 0.012), matHair);
  lashL.position.set(-0.072, 0.072, 0.148);
  const lashR = lashL.clone(); lashR.position.x = 0.072;
  head.add(lashL, lashR);
  // حواجب
  const browGeo = new THREE.BoxGeometry(0.075, 0.016, 0.016);
  const browL = new THREE.Mesh(browGeo, matHair); browL.position.set(-0.062, 0.072, 0.15);
  const browR = new THREE.Mesh(browGeo, matHair); browR.position.set(0.062, 0.072, 0.15);
  head.add(browL, browR);
  // فم
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.014, 0.012), matDark);
  mouth.position.set(0, -0.062, 0.15);
  head.add(mouth);

  /* ----- دراعات ----- */
  function arm(side){
    const g = new THREE.Group();
    g.position.set(side * 0.245 * c.build, 0.42, 0);
    const upper = part(new THREE.BoxGeometry(0.115, 0.34, 0.115), matRobe, 0, -0.17, 0, true);
    g.add(upper);
    const fore = new THREE.Group();
    fore.position.y = -0.34;
    fore.add(part(new THREE.BoxGeometry(0.10, 0.30, 0.10), matSkin, 0, -0.15, 0));
    const hand = part(new THREE.SphereGeometry(0.055, 7, 6), matSkin, 0, -0.31, 0);
    fore.add(hand);
    g.add(fore);
    torso.add(g);
    return { g, fore, hand };
  }
  const armL = arm(-1), armR = arm(1);

  // عصاية سحرية في الإيد اليمين
  const wand = new THREE.Group();
  wand.position.set(0, -0.33, 0.02);
  const wstick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.016, 0.36, 5), matTrim);
  wstick.rotation.x = Math.PI/2.4;
  wstick.position.set(0, 0.03, 0.10);
  wand.add(wstick);
  const wtipMat = Q.mat.basic(0xffd9a0, { opacity: 0.0 });
  const wtip = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), wtipMat);
  wtip.position.set(0, 0.09, 0.22);
  wand.add(wtip);
  armR.fore.add(wand);

  /* ----- رجلين ----- */
  function leg(side){
    const g = new THREE.Group();
    g.position.set(side * 0.10 * c.build, 0, 0);
    g.add(part(new THREE.BoxGeometry(0.13, 0.54, 0.13), matDark, 0, -0.27, 0, true));
    const shin = new THREE.Group();
    shin.position.y = -0.54;
    shin.add(part(new THREE.BoxGeometry(0.115, 0.44, 0.115), matDark, 0, -0.22, 0, false));
    shin.add(part(new THREE.BoxGeometry(0.13, 0.07, 0.22), matTrim, 0, -0.42, 0.045, false));
    g.add(shin);
    hips.add(g);
    return { g, shin };
  }
  const legL = leg(-1), legR = leg(1);

  // ظل رمادي تحت الشخصية
  const shadowTex = (function(){
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(32,32,2,32,32,31);
    gr.addColorStop(0,'rgba(0,0,0,.55)'); gr.addColorStop(1,'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0,0,64,64);
    const t = new THREE.CanvasTexture(c); return t;
  })();
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.85),
    new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.75 }));
  shadow.rotation.x = -Math.PI/2; shadow.position.y = 0.03;
  root.add(shadow);

  /* ----- اسم فوق الراس ----- */
  let tag = null;
  function makeTag(text){
    const cv = document.createElement('canvas');
    cv.width = 256; cv.height = 64;
    const g = cv.getContext('2d');
    g.clearRect(0, 0, 256, 64);
    g.font = '600 30px "Noto Naskh Arabic", serif';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '600 30px "Noto Naskh Arabic", serif';
    g.lineWidth = 7; g.strokeStyle = 'rgba(4,6,12,.9)';
    g.strokeText(text, 128, 33);
    g.fillStyle = '#ffe9be';
    g.fillText(text, 128, 33);
    const t = new THREE.CanvasTexture(cv);
    t.colorSpace = THREE.SRGBColorSpace;
    const sm = new THREE.SpriteMaterial({ map: t, transparent: true, opacity: 0, depthTest: false, fog: false });
    tag = new THREE.Sprite(sm);
    tag.scale.set(1.1, 0.28, 1);
    tag.position.set(0, 2.02 * c.height, 0);
    tag.renderOrder = 10;
    root.add(tag);
  }

  /* ----- حركة ----- */
  let phase = Math.random() * 6, talkT = 0, castT = 0, mood = 'neutral';
  const cur = { armLx: 0, armRx: 0, legLx: 0, legRx: 0, lean: 0, bob: 0, headX: 0, headY: 0, wandLift: 0 };

  function lerp(a, b, k){ return a + (b - a) * k; }

  function setMood(m){
    if (mood === m) return;
    mood = m;
    if (m === 'happy'){ browL.rotation.z = 0.12; browR.rotation.z = -0.12; mouth.scale.set(1.5, 1.6, 1); mouth.position.y = -0.058; }
    else if (m === 'worried'){ browL.rotation.z = -0.22; browR.rotation.z = 0.22; mouth.scale.set(0.8, 0.8, 1); }
    else if (m === 'angry'){ browL.rotation.z = 0.34; browR.rotation.z = -0.34; mouth.scale.set(1.2, 0.7, 1); }
    else { browL.rotation.z = 0.06; browR.rotation.z = -0.06; mouth.scale.set(1, 1, 1); }
  }

  function animate(dt, st){
    st = st || {};
    const speed = st.speed || 0;
    const running = !!st.running;
    const airborne = !!st.airborne;
    const k = 1 - Math.pow(0.0001, dt);

    if (speed > 0.05 && !airborne){
      phase += dt * (running ? 11 : 7) * Math.min(1.4, 0.5 + speed/2.6);
    } else {
      phase += dt * 1.4;
    }
    const amp = airborne ? 0 : Math.min(1, speed / (running ? 4.4 : 2.4));

    let legSwing = Math.sin(phase) * 0.62 * amp;
    let armSwing = -Math.sin(phase) * 0.52 * amp;
    let bob = Math.abs(Math.sin(phase)) * 0.045 * amp;
    let lean = running ? 0.13 : 0.04 * amp;

    if (airborne){
      legSwing = 0.35; armSwing = -0.7; bob = 0; lean = 0.06;
    }
    if (st.talking){ talkT += dt; }
    if (st.casting){ castT = Math.min(1, castT + dt*5); } else { castT = Math.max(0, castT - dt*4); }

    cur.legLx = lerp(cur.legLx, legSwing, k);
    cur.legRx = lerp(cur.legRx, -legSwing, k);
    cur.armLx = lerp(cur.armLx, armSwing + Math.sin(talkT*2.1)*0.12*(st.talking?1:0), k);
    cur.armRx = lerp(cur.armRx, -armSwing - castT*1.9, k);
    cur.lean = lerp(cur.lean, lean, k);
    cur.bob = lerp(cur.bob, bob, k);

    legL.g.rotation.x = cur.legLx;
    legR.g.rotation.x = cur.legRx;
    legL.shin.rotation.x = Math.max(0, -cur.legLx) * 0.7;
    legR.shin.rotation.x = Math.max(0, -cur.legRx) * 0.7;
    armL.g.rotation.x = cur.armLx;
    armR.g.rotation.x = cur.armRx;
    armR.g.rotation.z = -castT * 0.28;
    armL.g.rotation.z = 0.06;

    torso.rotation.x = cur.lean;
    hips.position.y = (0.86 * c.height) + cur.bob;

    // تنفّس
    const br = Math.sin(phase * 0.5) * 0.012;
    chest.scale.y = 1 + br;

    // راس
    const nod = st.talking ? Math.sin(talkT * 3.4) * 0.06 : 0;
    head.rotation.x = lerp(head.rotation.x, nod - cur.lean * 0.5, k);
    if (st.lookYaw != null) head.rotation.y = lerp(head.rotation.y, st.lookYaw, k * 0.5);

    // نور العصاية وقت السحر
    wtipMat.opacity = castT * 0.95;
    wtip.scale.setScalar(1 + castT * 0.6);

    if (tag){
      const d = st.camDist != null ? st.camDist : 6;
      tag.material.opacity = THREE.MathUtils.clamp((9 - d) / 4, 0, 0.92);
    }
  }

  function resetCast(){ castT = 0; }

  return {
    root, body, hips, torso, head, armL, armR, legL, legR, wand, wtip, wtipMat,
    animate, setMood, makeTag, resetCast, cfg: c,
    height: 1.75 * c.height
  };
};

/* ================= طاقم «قنديل» ================= */
Q.castDefs = {
  hero:  { robe: 0x4d5ac0, robe2: 0x3d489c, sash: 0xe0b05e, hair: 0x4a3a5e, iris: 0x4a3420, skin: 0xd8a878, hairStyle: 'short', height: 1.0, build: 1.0 },
  nour:  { robe: 0x2f9c8c, robe2: 0x26847a, sash: 0xf0c86e, hair: 0x4a3346, iris: 0x3a5a2a, skin: 0xd9ab84, hairStyle: 'long', height: 0.95, build: 0.92 },
  seif:  { robe: 0xb87a44, robe2: 0x9c6636, sash: 0x6a4a26, hair: 0x3a281c, skin: 0x8a5a3a, hairStyle: 'short', height: 1.05, build: 1.08 },
  hosam: { robe: 0xb83a5c, robe2: 0x9a2e4c, sash: 0xf0c86e, hair: 0x33243a, iris: 0x2a2a3a, skin: 0xd5a37c, hairStyle: 'short', height: 1.02, build: 1.04, trim: 0xe8bd72 },
  hamed: { robe: 0xf6efdc, robe2: 0xe8dcc2, sash: 0x8a6a34, hair: 0xe0d8c8, iris: 0x4a4a3a, skin: 0xc99a72, hairStyle: 'short', height: 1.03, build: 1.05, beard: true },
  hanem: { robe: 0x6a3f66, robe2: 0x563352, sash: 0xd09a42, hair: 0x2e2020, iris: 0x3a2a1a, skin: 0xc99a72, hairStyle: 'scarf', height: 0.88, build: 1.16, trim: 0x8a3a44 }
};
