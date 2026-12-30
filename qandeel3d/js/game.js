/* ===== قنديل ٣D — قلب اللعبة: عالم، حركة، كاميرا، وقت ===== */
const G = {
  state: 'boot',       // boot | title | play | dialogue | pause | settings | intro | end
  time: 18.3,          // ساعة اللعبة
  timeSpeed: 24/300,   // يوم كامل في ٥ دقايق
  quality: 'mid',
  flags: {},
  stage: 0,
  fps: 0,
  ready: false,
  paused: false
};

G.settings = { quality:'mid', sound:true, voice:true, speed:'normal', outline:true };

/* ---------- إعداد الرسم ---------- */
G.init = function(){
  const canvas = document.getElementById('scene');
  G.canvas = canvas;
  const r = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
  r.outputColorSpace = THREE.SRGBColorSpace;
  r.setClearColor(0x0a0e18, 1);
  G.renderer = r;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x1a2440, 16, 72);
  G.scene = scene;

  const cam = new THREE.PerspectiveCamera(58, 1, 0.1, 240);
  G.camera = cam;

  // سماء
  G.sky = Q.makeSky(scene);

  // نور
  G.sun = new THREE.DirectionalLight(0xffd9a0, 1.0);
  G.sun.position.set(20, 30, 12);
  scene.add(G.sun);
  G.hemi = new THREE.HemisphereLight(0xa8c6ec, 0x5a6076, 1.0);
  scene.add(G.hemi);
  G.fill = new THREE.PointLight(0xcfe0ff, 0.6, 9, 2);
  scene.add(G.fill);
  G.ambient = new THREE.AmbientLight(0x5a6c9c, 0.5);
  scene.add(G.ambient);

  // المكان
  Q.buildShell(scene);
  Q.buildProps(scene);
  Q.buildDetail(scene);
  // الفسقية قليلة: مش بتحجب كاميرا الحوار
  Q.colliders.forEach(c => {
    if (Math.abs(c.minX + 2.7) < 0.01 && Math.abs(c.maxX - 2.7) < 0.01 &&
        Math.abs(c.minZ + 2.7) < 0.01 && Math.abs(c.maxZ - 2.7) < 0.01) c.low = true;
  });
  G.initLightPool();
  Q.rebuildPools();

  // الشخصيات
  G.spawnCast();

  // اللاعب
  const hero = Q.makeHuman(Q.castDefs.hero);
  hero.root.position.set(3.2, 0, 7.2);
  hero.root.rotation.y = Math.PI * 0.85;
  scene.add(hero.root);
  G.hero = hero;
  G.player = {
    pos: hero.root.position, vy: 0, y: 0, grounded: true, yaw: Math.PI*0.85,
    speed: 0, run: false, moving: false
  };

  // كاميرا
  G.cam = { yaw: Math.PI*0.85 + Math.PI, pitch: -0.10, dist: 5.6, curDist: 5.6, target: new THREE.Vector3(), lastDrag: -9 };
  G.camera.position.set(3.2, 3, 12);

  // جزيئات السحر
  G.initSpells();

  G.resize();
  window.addEventListener('resize', G.resize);
  if (window.visualViewport) window.visualViewport.addEventListener('resize', G.resize);

  G.bindInput();
  G.applyQuality();

  // عدّاد فريمات
  G._ft = []; G._last = performance.now();
  G.loop(performance.now());
  G.ready = true;
};

G.resize = function(){
  const w = window.innerWidth, h = window.innerHeight;
  const pr = G.pixelRatio ? G.pixelRatio() : Math.min(devicePixelRatio || 1, 1.5);
  G.renderer.setPixelRatio(pr);
  G.renderer.setSize(w, h, false);
  G.camera.aspect = w / h;
  G.baseFov = w / h < 0.62 ? 62 : 56;
  G.camera.fov = G.baseFov * (1 - 0.16 * (G.cineT || 0));
  G.camera.updateProjectionMatrix();
  G.vw = w; G.vh = h;
};

G.pixelRatio = function(){
  const d = devicePixelRatio || 1;
  if (G.settings.quality === 'low') return 1;
  if (G.settings.quality === 'high') return Math.min(d, 2);
  return Math.min(d, 1.4);
};

/* ---------- طاقم الشخصيات في العالم ---------- */
G.spawnCast = function(){
  const place = [
    { id:'nour',  pos:[1.6, 0, -3.6],  yaw: 0.4,  mood:'happy'   },
    { id:'hanem', pos:[10.9, 0, 4.4],  yaw: -1.5, mood:'neutral' },
    { id:'hosam', pos:[-17.6, 0, 3.4], yaw: 2.1,  mood:'angry'   },
    { id:'hamed', pos:[-44.6, 0, -8.4],yaw: 0.2,  mood:'neutral' },
    { id:'seif',  pos:[-38.2, 0, 1.2], yaw: -1.2, mood:'neutral' }
  ];
  G.npcs = {};
  place.forEach(p => {
    const h = Q.makeHuman(Q.castDefs[p.id]);
    h.root.position.set(p.pos[0], 0, p.pos[2]);
    h.root.rotation.y = p.yaw;
    h.setMood(p.mood);
    h.makeTag(STORY.cast[p.id].name);
    G.scene.add(h.root);
    const npc = {
      id: p.id, model: h, baseYaw: p.yaw,
      pos: h.root.position.clone(), r: 3.3, kind: 'npc',
      label: 'تكلّم مع ' + STORY.cast[p.id].name,
      mood: p.mood, wanderT: Math.random()*3
    };
    Q.items.push(npc);
    G.npcs[p.id] = npc;
  });
};

/* ---------- الطوابق والدرج ---------- */
Q.zones = [
  { minX:-29.6, maxX:-14.6, minZ:-9, maxZ:-6.6, y:1.5 },                  // رواق القاعة العلوي
  { minX:-17.7, maxX:-15.3, minZ:-6.6, maxZ:-4.0, y0:0, y1:1.5, ramp:true } // الدرج
];
Q.groundAt = function(x, z){
  for (let i = 0; i < Q.zones.length; i++){
    const zn = Q.zones[i];
    if (x > zn.minX && x < zn.maxX && z > zn.minZ && z < zn.maxZ){
      if (!zn.ramp) return zn.y;
      const t = THREE.MathUtils.clamp((z - zn.maxZ) / (zn.minZ - zn.maxZ), 0, 1);
      return zn.y0 + (zn.y1 - zn.y0) * t;
    }
  }
  return 0;
};

/* ---------- مدخلات اللمس ---------- */
G.bindInput = function(){
  const stick = document.getElementById('stick');
  const knob = document.getElementById('stick-knob');
  const input = G.input = { mx:0, mz:0, active:false, id:null, camId:null, lastCam:{x:0,y:0} };

  function stickCenter(){
    const r = stick.getBoundingClientRect();
    return { x: r.left + r.width/2, y: r.top + r.height/2, R: r.width/2 };
  }

  function onDown(e){
    if (G.state !== 'play') return;
    const t = e.target;
    if (t && t.closest && t.closest('button, .seg, #dialogue, .screen, .rbtn')) return;
    const w = window.innerWidth, h = window.innerHeight;
    if (e.clientX < w * 0.46 && e.clientY > h * 0.40 && input.id == null){
      input.id = e.pointerId;
      input.active = true;
      input.origin = stickCenter();
      input.mx = 0; input.mz = 0;
      e.preventDefault();
    } else if (e.clientX >= w * 0.46 && input.camId == null){
      input.camId = e.pointerId;
      input.lastCam.x = e.clientX; input.lastCam.y = e.clientY;
    }
  }

  function onMove(e){
    if (e.pointerId === input.id && input.active){
      const c = input.origin;
      let dx = (e.clientX - c.x) / (c.R * 0.86);
      let dy = (e.clientY - c.y) / (c.R * 0.86);
      const len = Math.hypot(dx, dy);
      if (len > 1){ dx /= len; dy /= len; }
      input.mx = dx; input.mz = dy;
      knob.style.transform = 'translate(' + (dx * c.R * 0.62).toFixed(1) + 'px,' + (dy * c.R * 0.62).toFixed(1) + 'px)';
    } else if (e.pointerId === input.camId){
      const dx = e.clientX - input.lastCam.x;
      const dy = e.clientY - input.lastCam.y;
      input.lastCam.x = e.clientX; input.lastCam.y = e.clientY;
      G.cam.yaw -= dx * 0.0062;
      G.cam.pitch = THREE.MathUtils.clamp(G.cam.pitch - dy * 0.0042, -0.62, 0.42);
      G.cam.lastDrag = performance.now() / 1000;
    }
  }

  function onUp(e){
    if (e.pointerId === input.id){
      input.id = null; input.active = false; input.mx = 0; input.mz = 0;
      knob.style.transform = 'translate(0,0)';
    }
    if (e.pointerId === input.camId) input.camId = null;
  }

  window.addEventListener('pointerdown', onDown, { passive: false });
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);

  // كيبورد للتجربة على الكمبيوتر
  G.keys = {};
  window.addEventListener('keydown', (e) => {
    G.keys[e.code] = true;
    if (e.code === 'Space'){ e.preventDefault(); G.jump(); }
    if (e.code === 'KeyE') G.interact();
    if (e.code === 'Digit1') G.cast('shula');
    if (e.code === 'Digit2') G.cast('nafas');
    if (e.code === 'ShiftLeft') G.player.run = true;
  });
  window.addEventListener('keyup', (e) => {
    G.keys[e.code] = false;
    if (e.code === 'ShiftLeft') G.player.run = false;
  });

  // أزرار
  document.getElementById('btn-jump').addEventListener('click', () => G.jump());
  document.getElementById('btn-run').addEventListener('click', () => {
    G.player.run = !G.player.run;
    document.getElementById('btn-run').classList.toggle('on', G.player.run);
  });
  document.getElementById('btn-action').addEventListener('click', () => G.interact());
  document.getElementById('sp-shula').addEventListener('click', () => G.cast('shula'));
  document.getElementById('sp-nafas').addEventListener('click', () => G.cast('nafas'));
};

/* ---------- حركة اللاعب ---------- */
G.updatePlayer = function(dt){
  const p = G.player, inp = G.input;
  let mx = inp.mx, mz = inp.mz;
  if (G.keys){
    if (G.keys.KeyW || G.keys.ArrowUp) mz -= 1;
    if (G.keys.KeyS || G.keys.ArrowDown) mz += 1;
    if (G.keys.KeyA || G.keys.ArrowLeft) mx -= 1;
    if (G.keys.KeyD || G.keys.ArrowRight) mx += 1;
  }
  const mag = Math.min(1, Math.hypot(mx, mz));
  const running = p.run || (G.keys && G.keys.ShiftLeft);
  const maxSpeed = running ? 4.6 : 2.3;
  const targetSpeed = mag * maxSpeed;
  p.speed += (targetSpeed - p.speed) * Math.min(1, dt * 9);
  p.moving = mag > 0.06;

  if (p.moving){
    // اتجاه نسبة للكاميرا
    const camYaw = G.cam.yaw;
    const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);   // لقدام
    const rx = -Math.cos(camYaw), rz = Math.sin(camYaw);    // يمين
    let dx = fx * (-mz) + rx * mx;
    let dz = fz * (-mz) + rz * mx;
    const l = Math.hypot(dx, dz) || 1;
    dx /= l; dz /= l;
    p.dirX = dx; p.dirZ = dz;
    const step = p.speed * dt;
    G.moveWithCollision(p.pos, dx * step, dz * step, 0.36);
    // لف الموديل ناحية الحركة
    const want = Math.atan2(dx, dz);
    let diff = ((want - p.yaw + Math.PI*3) % (Math.PI*2)) - Math.PI;
    p.yaw += diff * Math.min(1, dt * 12);
  }

  // جاذبية ودرج
  const g = Q.groundAt(p.pos.x, p.pos.z);
  if (!p.grounded){
    p.vy -= 18 * dt;
    p.y += p.vy * dt;
    if (p.y <= g){ p.y = g; p.vy = 0; p.grounded = true; }
  } else {
    if (g > p.y + 0.02) p.y = Math.min(g, p.y + Math.max(0.6, p.speed) * dt * 1.4);
    else if (g < p.y - 0.02) { p.y = g; }
    else p.y = g;
  }
  p.pos.y = p.y;

  G.hero.root.rotation.y = p.yaw;
  G.hero.animate(dt, {
    speed: p.speed, running: running, airborne: !p.grounded,
    talking: G.talkTarget === G.npcs && false, casting: G.castAnim > 0,
    lookYaw: G.lookYaw || 0
  });
  if (G.castAnim > 0) G.castAnim -= dt * 2.2;

  // كاميرا تتبع تلقائي لو مفيش سحب
  const sinceDrag = performance.now()/1000 - G.cam.lastDrag;
  if (p.moving && sinceDrag > 1.6){
    const want = Math.atan2(-p.dirX, -p.dirZ);
    let diff = ((want - G.cam.yaw + Math.PI*3) % (Math.PI*2)) - Math.PI;
    G.cam.yaw += diff * Math.min(1, dt * 1.6);
  }

  G.updateNpcs(dt);
  G.updateInteract();
};

G.moveWithCollision = function(pos, dx, dz, r){
  const nx = pos.x + dx;
  if (!G.blocked(nx, pos.z, r)) pos.x = nx;
  const nz = pos.z + dz;
  if (!G.blocked(pos.x, nz, r)) pos.z = nz;
};

G.blocked = function(x, z, r){
  const cs = Q.colliders;
  for (let i = 0; i < cs.length; i++){
    const c = cs[i];
    if (x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r) return true;
  }
  return false;
};

G.jump = function(){
  if (G.state !== 'play') return;
  const p = G.player;
  if (p.grounded){ p.vy = 5.6; p.grounded = false; p.y += 0.01; if (G.sfx) G.sfx('jump'); }
};

/* ---------- الشخصيات: وقوف وتحرّك بسيط ---------- */
G.updateNpcs = function(dt){
  const p = G.player;
  for (const id in G.npcs){
    const n = G.npcs[id];
    const dx = p.pos.x - n.pos.x, dz = p.pos.z - n.pos.z;
    const dist = Math.hypot(dx, dz);
    // يبصّ على اللاعب لو قريب
    let wantYaw = n.baseYaw;
    if (dist < 6){
      wantYaw = Math.atan2(dx, dz);
    }
    let diff = ((wantYaw - n.model.root.rotation.y + Math.PI*3) % (Math.PI*2)) - Math.PI;
    n.model.root.rotation.y += diff * Math.min(1, dt * 2.2);
    const talking = G.talkNpc === n;
    n.model.animate(dt, { speed: 0, talking, camDist: dist });
    if (talking) n.model.setMood(G.talkMood || 'neutral');
  }
  // وقت الحوار اللاعب بيبص على اللي بيكلّمه
  if (G.talkNpc && G.talkNpc.model){
    const dx2 = G.talkNpc.pos.x - p.pos.x, dz2 = G.talkNpc.pos.z - p.pos.z;
    const rel = Math.atan2(dx2, dz2) - G.player.yaw;
    const look = Math.atan2(Math.sin(rel), Math.cos(rel));
    G.hero.animate(dt, { speed: 0, talking: false, lookYaw: THREE.MathUtils.clamp(look, -0.7, 0.7), camDist: 4 });
  }
};

/* ---------- الكاميرا ---------- */
G.updateCamera = function(dt){
  const cam = G.camera, p = G.player;
  const target = G._camTarget.set(p.pos.x, p.pos.y + 1.55, p.pos.z);
  const pitch = G.cam.pitch;
  const yaw = G.cam.yaw;
  const dist = G.cam.dist;
  const offX = Math.sin(yaw) * Math.cos(pitch) * dist;
  const offZ = Math.cos(yaw) * Math.cos(pitch) * dist;
  const offY = -Math.sin(pitch) * dist + 0.95;
  const desired = G._camDesired.set(target.x + offX, target.y + offY, target.z + offZ);

  // تصادم الكاميرا مع الحيطة
  const hit = G.rayDist(target, desired);
  const wantDist = Math.max(1.2, hit - 0.35);
  G.cam.curDist += (wantDist - G.cam.curDist) * Math.min(1, dt * (wantDist < G.cam.curDist ? 14 : 3));
  const k = G.cam.curDist / dist;
  const finalPos = G._camFinal.set(
    target.x + offX * k,
    Math.max(target.y + offY * k, Q.groundAt(target.x + offX*k, target.z + offZ*k) + 0.45),
    target.z + offZ * k
  );
  // لو الكاميرا دخلت في حيطة، قرّبها
  let guard = 0;
  while (guard < 7 && G.blocked(finalPos.x, finalPos.z, 0.32) && finalPos.distanceTo(target) > 0.9){
    finalPos.lerp(target, 0.22);
    guard++;
  }
  // هزة راس خفيفة مع المشي
  G.bobT = (G.bobT || 0) + dt * (2.2 + p.speed * 2.6);
  const bobAmp = Math.min(1, p.speed / 2.6) * 0.035 * (1 - (G.cineT || 0));
  finalPos.y += Math.sin(G.bobT) * bobAmp;

  // كاميرا الحوار: بتدخل وبتطلع بنعومة من غير ما تلمس التحكم
  if (G.cine && G.cine.pos) G.cineLast = G.cine;
  const wantCine = (G.cine && G.cine.pos) ? 1 : 0;
  G.cineT = (G.cineT || 0) + (wantCine - (G.cineT || 0)) * Math.min(1, dt * 3.6);
  if (G.cineT < 0.004) G.cineT = wantCine ? G.cineT : 0;
  const lookPos = G._camLook.copy(target);
  if (G.cineT > 0.004 && G.cineLast){
    const e = G.cineT * G.cineT * (3 - 2 * G.cineT);
    finalPos.lerp(G.cineLast.pos, e);
    lookPos.lerp(G.cineLast.look, e);
  }
  const smooth = G.cineT > 0.004 ? Math.min(1, dt * 16) : 1 - Math.pow(0.00001, dt);
  cam.position.lerp(finalPos, smooth);
  G._lookAt.lerp(lookPos, smooth);
  cam.lookAt(G._lookAt);
  const wantFov = (G.baseFov || 56) * (1 - 0.17 * G.cineT);
  if (Math.abs(cam.fov - wantFov) > 0.02){
    cam.fov += (wantFov - cam.fov) * Math.min(1, dt * 6);
    cam.updateProjectionMatrix();
  }
  if (G.fill){
    G._v1.set(0, 0, -1).applyQuaternion(cam.quaternion).multiplyScalar(1.8);
    G.fill.position.copy(cam.position).add(G._v1);
    G.fill.position.y += 0.5;
  }
};

G.rayDist = function(from, to){
  // مسافة أقرب حيطة على شعاع من from لـ to (في المستوى الأفقي)
  const dx = to.x - from.x, dz = to.z - from.z;
  const len = Math.hypot(dx, dz);
  if (len < 0.001) return len;
  let best = 1;
  const cs = Q.colliders;
  for (let i = 0; i < cs.length; i++){
    const c = cs[i];
    // تقاطع شعاع مع مستطيل (slab)
    let t0 = 0, t1 = 1;
    for (let ax = 0; ax < 2; ax++){
      const o = ax === 0 ? from.x : from.z;
      const d = ax === 0 ? dx : dz;
      const mn = ax === 0 ? c.minX : c.minZ;
      const mx = ax === 0 ? c.maxX : c.maxZ;
      if (Math.abs(d) < 1e-6){
        if (o < mn || o > mx){ t0 = 2; break; }
      } else {
        let ta = (mn - o) / d, tb = (mx - o) / d;
        if (ta > tb){ const tmp = ta; ta = tb; tb = tmp; }
        t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
      }
    }
    if (t0 <= t1 && t0 > 0.02 && t0 < best) best = t0;
  }
  return best * len;
};

G._camTarget = new THREE.Vector3();
G._camDesired = new THREE.Vector3();
G._camFinal = new THREE.Vector3();
G._camLook = new THREE.Vector3();
G.cineT = 0;
G._lookAt = new THREE.Vector3(0, 1, 0);

/* ---------- الوقت والنور ---------- */
G.updateSky = function(dt){
  G.time = (G.time + dt * G.timeSpeed) % 24;
  const s = Q.skyAt(G.time);
  const ang = (G.time - 6) / 12 * Math.PI;
  const night = G.time < 6 || G.time > 18.6;
  const dir = new THREE.Vector3(Math.cos(ang), Math.sin(ang), 0.32).normalize();
  if (dir.y < 0) dir.y = -dir.y;      // القمر
  G.sun.position.copy(dir).multiplyScalar(60);
  G.sun.color.copy(s.sun);
  G.sun.intensity = s.sunI * 1.2;
  G.hemi.color.copy(s.hemiS);
  G.hemi.groundColor.copy(s.hemiG);
  G.hemi.intensity = s.hemiI * 1.18;
  G.ambient.intensity = 0.34 + s.hemiI * 0.32;
  G.ambient.color.setHex(G.isInside() ? 0x3e4666 : 0x4a5e92);
  // ضوء تعبئة بارد بيمشي مع الكاميرا عشان الشخصية تبان في الضلمة
  if (G.fill){
    const night = THREE.MathUtils.clamp((0.95 - s.hemiI) / 0.45, 0, 1);
    G.fill.intensity = 1.1 + night * 2.1;
    G.fill.color.setHex(0xa8c8ff);
  }
  // تلوين الحجر: بارد بالليل، دافي بالنهار — من غير أي تكلفة
  if (Q.baseCol && Q.M){
    const n = THREE.MathUtils.clamp((0.95 - s.hemiI) / 0.45, 0, 1);
    const cool = new THREE.Color(0x7f95c8);
    const set = (mat, base) => { if (mat) mat.color.setHex(base).lerp(cool, n * 0.5); };
    set(Q.M.stone, Q.baseCol.stone);
    set(Q.M.stoneD, Q.baseCol.stoneD);
    set(Q.M.plaster, Q.baseCol.plaster);
    set(Q.M.plasterD, Q.baseCol.plasterD);
    set(Q.M.ceil, Q.baseCol.ceil);
  }

  if (G.sky.group) G.sky.group.position.copy(G.camera.position);
  G.sky.mat.uniforms.uTop.value.copy(s.top);
  G.sky.mat.uniforms.uHorizon.value.copy(s.hor);
  G.sky.mat.uniforms.uSunColor.value.copy(s.sun);
  G.sky.mat.uniforms.uSun.value.copy(dir);
  G.sky.mat.uniforms.uSunPow.value = night ? 0.22 : 0.7;
  G.sky.starMat.opacity = s.star * 0.9;
  G.sky.disc.position.copy(dir).multiplyScalar(150);
  G.sky.disc.material.color.copy(s.sun);
  G.sky.disc.material.opacity = night ? 0.0 : 0.42;
  // القمر
  if (G.sky.moon){
    G.sky.moon.position.copy(dir).multiplyScalar(-148);
    G.sky.moon.position.y = Math.abs(G.sky.moon.position.y) + 8;
    G.sky.moon.material.opacity = night ? 0.62 : 0.0;
  }
  // سحاب بيتحرك وبياخد لون السما
  if (G.sky.clouds1){
    G.sky.clouds1.rotation.y += dt * 0.0045;
    G.sky.clouds2.rotation.y += dt * 0.0072;
    const cc = s.hor.clone().lerp(new THREE.Color(0xffffff), 0.55);
    G.sky.cloudMat1.color.copy(cc);
    G.sky.cloudMat2.color.copy(s.top.clone().lerp(new THREE.Color(0xffffff), 0.35));
    const dayFade = 0.22 + (1 - s.star) * 0.5;
    G.sky.cloudMat1.opacity = G.settings.quality === 'low' ? 0 : dayFade * 0.85;
    G.sky.cloudMat2.opacity = G.settings.quality === 'low' ? 0 : dayFade * 0.55;
  }

  // ضباب
  const inside = G.isInside();
  const fogCol = s.hor.clone().lerp(new THREE.Color(inside ? 0x1b1a26 : 0x222b40), inside ? 0.62 : 0.5);
  // الضباب بيمسك لون الفوانيس بالليل
  if (s.lamp > 0.35){
    const near = G.nearestLit ? G.nearestLit() : null;
    if (near && near.dist < 9){
      const k = (1 - near.dist / 9) * s.lamp * 0.55;
      fogCol.lerp(new THREE.Color(0xffa955), k);
    }
  }
  G.scene.fog.color.copy(fogCol);
  G.scene.fog.near = inside ? 14 : 34;
  G.scene.fog.far = inside ? 62 : 120;

  // الفوانيس: بور نواة صغير بيتوزّع على أقرب الفوانيس
  G.assignLights(s);
  if (Q.poolMesh) Q.poolMesh.material.opacity = 0.16 + 0.24 * s.lamp;
};

G.isInside = function(){
  const p = G.player.pos;
  if (p.x < -14 && p.x > -30 && p.z > -9 && p.z < 9) return true;
  if (p.x < -30 && p.x > -52 && p.z > -2.4 && p.z < 2.4) return true;
  if (p.x < -39 && p.x > -48 && p.z > -11 && p.z < -2.4) return true;
  if (p.x < -40 && p.x > -48 && p.z > 2.4) return true;
  return false;
};

G.zoneName = function(){
  const p = G.player.pos;
  if (p.x < -40 && p.z > 2.4) return 'الممر السرّي';
  if (p.x < -39 && p.z < -2.4) return 'قاعة الدرس';
  if (p.x < -30 && p.z > -2.4 && p.z < 2.4) return 'الرواق';
  if (p.x < -14) return 'القاعة الكبيرة';
  return 'الساحة';
};

/* ---------- الحلقة الرئيسية ---------- */
G.loop = function(now){
  requestAnimationFrame(G.loop);
  let dt = (now - G._last) / 1000;
  G._last = now;
  if (dt > 0.08) dt = 0.08;
  if (dt <= 0) dt = 0.016;

  // عدّاد
  G._ft.push(dt);
  if (G._ft.length > 45) G._ft.shift();
  const avg = G._ft.reduce((a, b) => a + b, 0) / G._ft.length;
  G.fps = Math.round(1 / avg);

  if (G.state === 'play'){
    G.updatePlayer(dt);
    G.updateCamera(dt);
    G.updateSky(dt);
    G.tickDialogue(dt);
    G.updateSpells(dt);
    G.updateQuestTriggers(dt);
  } else if (G.state === 'dialogue'){
    G.updateNpcs(dt);
    G.updateCamera(dt);
    G.updateSky(dt);
    G.tickDialogue(dt);
    G.updateSpells(dt);
  } else if (G.state === 'title' || G.state === 'boot'){
    G.titleCamera(dt);
    G.updateSky(dt);
    G.updateSpells(dt);
  } else {
    G.updateSky(dt);
    G.updateSpells(dt);
  }

  for (let i = 0; i < Q.anim.length; i++) Q.anim[i](dt, now/1000);
  G.renderer.render(G.scene, G.camera);
};

G.titleCamera = function(dt){
  const t = performance.now() / 1000;
  const a = t * 0.045;
  const cx = -1 + Math.cos(a) * 13, cz = 2 + Math.sin(a) * 13;
  G.camera.position.set(cx, 5.2 + Math.sin(t*0.3)*0.5, cz);
  G.camera.lookAt(-1, 2.2, 0);
  // لازم اللاعب يفضل في مكانه
};

/* ---------- بور النور: عدد ثابت من الأضواء، بيتوزّع على أقرب الفوانيس ---------- */
G.initLightPool = function(){
  G.lightPool = [];
  for (let i = 0; i < 7; i++){
    const l = new THREE.PointLight(0xffb457, 0, 11, 2);
    l.visible = false;
    G.scene.add(l);
    G.lightPool.push(l);
  }
  G.poolCount = 5;
};

G.assignLights = function(s){
  const pool = G.lightPool;
  if (!pool) return;
  const n = Math.min(G.poolCount, pool.length);
  const t = performance.now();
  const lit = Q.items.filter(o => o.kind === 'light' && o.lit);
  // القنديل الأم له أولوية دايمًا
  lit.sort((a, b) => {
    const da = a.pos.distanceToSquared(G.player.pos) - (a.mother ? 900 : 0);
    const db = b.pos.distanceToSquared(G.player.pos) - (b.mother ? 900 : 0);
    return da - db;
  });
  for (let i = 0; i < pool.length; i++){
    const l = pool[i];
    if (i >= n){ l.visible = false; continue; }
    const o = lit[i];
    if (!o){ l.visible = false; continue; }
    l.visible = true;
    l.color.setHex(o.color || 0xffb457);
    l.position.copy(o.lightPos || o.pos);
    l.distance = o.distance || 9;
    const flick = 0.88 + Math.sin(t*0.004 + i*2.1) * 0.08 + Math.sin(t*0.011 + i*1.7) * 0.04;
    const boost = o.mother ? (G.motherBoost || 1) : 1;
    l.intensity = o.intensity * boost * (0.42 + 0.6 * s.lamp) * flick * 4.2;
    l.distance = (o.distance || 9) * 1.25;
  }
};

G.applyQuality = function(){
  const q = G.settings.quality;
  G.renderer.setPixelRatio(G.pixelRatio());
  G.resize();
  G.lightBudget = q === 'low' ? 3 : q === 'high' ? 7 : 5;
  G.poolCount = G.lightBudget;
  Q.rim.uRimStrength.value = q === 'low' ? 0.35 : 0.55;
  G.outlines = G.settings.outline;
  G.scene.traverse(o => {
    if (o.material && o.material.isShaderMaterial && o.material.uniforms && o.material.uniforms.uW){
      o.visible = G.outlines;
    }
  });
  if (G.lightPool){
    G.lightPool.forEach((l, i) => { l.visible = i < G.poolCount; });
  }
  if (Q.shadows) Q.shadows.forEach(m => { m.visible = q !== 'low'; });
  G.particles = q === 'low' ? 0.45 : q === 'high' ? 1.3 : 1;
};

Q.rebuildPools = function(){
  if (!Q.poolMesh){
    Q.poolMesh = new THREE.Mesh(new THREE.BufferGeometry(),
      new THREE.MeshBasicMaterial({ map: Q.tex.glow, transparent: true, blending: THREE.AdditiveBlending,
        depthWrite: false, opacity: 0.5, color: 0xffb45a, fog: true }));
    Q.poolMesh.frustumCulled = false;
    Q.poolMesh.renderOrder = 2;
    G.scene.add(Q.poolMesh);
  }
  const list = [];
  Q.items.forEach(o => {
    if (o.kind !== 'light' || !o.lit) return;
    const r = (o.distance || 9) * 0.62;
    const g = new THREE.PlaneGeometry(r * 2, r * 2);
    g.rotateX(-Math.PI / 2);
    g.translate(o.pos.x, Q.groundAt(o.pos.x, o.pos.z) + 0.04, o.pos.z);
    list.push({ geo: g });
  });
  if (Q.poolMesh.geometry) Q.poolMesh.geometry.dispose();
  Q.poolMesh.geometry = list.length ? Q.mergeGeos(list) : new THREE.BufferGeometry();
  Q.poolMesh.visible = list.length > 0;
};

G.nearestLit = function(){
  let best = null;
  for (let i = 0; i < Q.items.length; i++){
    const o = Q.items[i];
    if (o.kind !== 'light' || !o.lit) continue;
    const d = Math.hypot(o.pos.x - G.player.pos.x, o.pos.z - G.player.pos.z);
    if (!best || d < best.dist) best = { o, dist: d };
  }
  return best;
};
