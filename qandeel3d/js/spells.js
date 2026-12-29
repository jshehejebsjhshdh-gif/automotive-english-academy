/* ===== قنديل ٣D — التعاويذ والجزيئات ===== */

G.initSpells = function(){
  G.fx = { proj: [], bursts: [], rings: [] };
  G.breath = 1;
  G.castAnim = 0;
  G._v1 = new THREE.Vector3();
  G._v2 = new THREE.Vector3();
  G.breathEl = document.getElementById('breath-fill');
  G.breathTxt = document.getElementById('breath-txt');
};

G.wandTip = function(out){
  out = out || new THREE.Vector3();
  G.hero.wtip.getWorldPosition(out);
  return out;
};

/* هدف التعويذة: أقرب حاجة قصاد اللاعب */
G.aimTarget = function(maxDist){
  const p = G.player;
  const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw);
  let best = null, bestScore = -99;
  Q.items.forEach(o => {
    if (o.kind === 'npc') return;
    const dx = o.pos.x - p.pos.x, dz = o.pos.z - p.pos.z;
    const d = Math.hypot(dx, dz);
    if (d > maxDist || d < 0.1) return;
    const dot = (dx*fx + dz*fz) / d;
    if (dot < 0.35) return;
    const score = dot * 2.2 - d * 0.08;
    if (score > bestScore){ bestScore = score; best = o; }
  });
  return best;
};

/* انفجار جزيئات */
G.burst = function(pos, color, count, speed, life, size){
  count = Math.round(count * (G.settings.quality === 'low' ? 0.5 : 1));
  const geo = new THREE.BufferGeometry();
  const arr = new Float32Array(count * 3);
  const vel = [];
  for (let i = 0; i < count; i++){
    arr[i*3] = pos.x; arr[i*3+1] = pos.y; arr[i*3+2] = pos.z;
    const a = Math.random() * Math.PI * 2, b = (Math.random() - 0.25) * Math.PI;
    const sp = speed * (0.35 + Math.random() * 0.9);
    vel.push(new THREE.Vector3(Math.cos(a)*Math.cos(b)*sp, Math.sin(b)*sp*0.9 + 0.4, Math.sin(a)*Math.cos(b)*sp));
  }
  geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
  const mat = new THREE.PointsMaterial({
    color, size: size || 0.22, map: Q.tex.glow, transparent: true, opacity: 1,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: false
  });
  const pts = new THREE.Points(geo, mat);
  G.scene.add(pts);
  G.fx.bursts.push({ pts, geo, mat, vel, t: 0, life: life || 0.7 });
};

/* وميض اصطدام */
G.flashAt = function(pos, color){
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: Q.tex.glow, color: color || 0xffd9a0, transparent: true, opacity: 0.95,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false
  }));
  sp.position.copy(pos);
  sp.scale.setScalar(1.0);
  G.scene.add(sp);
  G.fx.bursts.push({ sprite: sp, t: 0, life: 0.34, isSprite: true });
};

/* حلقة هواء */
G.ring = function(pos, color, maxR, life){
  const geo = new THREE.RingGeometry(0.4, 0.62, 28);
  const mat = new THREE.MeshBasicMaterial({
    color: color || 0xa8f0ff, transparent: true, opacity: 0.85, side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false
  });
  const m = new THREE.Mesh(geo, mat);
  m.rotation.x = -Math.PI/2;
  m.position.copy(pos);
  m.position.y += 0.35;
  G.scene.add(m);
  G.fx.rings.push({ m, mat, t: 0, life: life || 0.85, maxR: maxR || 6 });
};

G.updateSpells = function(dt){
  // نَفَس
  G.breath = Math.min(1, G.breath + dt * 0.14);
  if (G.breathEl){
    G.breathEl.style.transform = 'scaleX(' + G.breath.toFixed(3) + ')';
  }
  ['sp-shula', 'sp-nafas'].forEach(id => {
    const b = document.getElementById(id);
    if (b) b.classList.toggle('cool', G.breath < 0.28);
  });

  const fx = G.fx;
  if (!fx) return;

  // مقذوفات
  for (let i = fx.proj.length - 1; i >= 0; i--){
    const p = fx.proj[i];
    p.t += dt / p.dur;
    const k = Math.min(1, p.t);
    p.pos.lerpVectors(p.from, p.to, k * k * (3 - 2*k));
    p.pts.position.copy(p.pos);
    p.light.position.copy(p.pos);
    p.light.intensity = 3.2 * (1 - k * 0.35);
    // ذيل
    if (Math.random() < 0.7) G.burst(p.pos, p.color, 2, 0.5, 0.35, 0.16);
    if (k >= 1){
      G.scene.remove(p.pts); p.pts.geometry.dispose();
      G.scene.remove(p.light);
      fx.proj.splice(i, 1);
      G.flashAt(p.pos, 0xffd9a0);
      if (p.onHit) p.onHit(p.pos.clone());
    }
  }

  // انفجارات
  for (let i = fx.bursts.length - 1; i >= 0; i--){
    const b = fx.bursts[i];
    b.t += dt;
    if (b.isSprite){
      const k = b.t / b.life;
      b.sprite.scale.setScalar(1.0 + k * 3.4);
      b.sprite.material.opacity = Math.max(0, 0.95 * (1 - k));
      if (k >= 1){
        G.scene.remove(b.sprite); b.sprite.material.dispose();
        fx.bursts.splice(i, 1);
      }
      continue;
    }
    const a = b.geo.attributes.position.array;
    for (let j = 0; j < b.vel.length; j++){
      const v = b.vel[j];
      a[j*3] += v.x * dt; a[j*3+1] += v.y * dt; a[j*3+2] += v.z * dt;
      v.y -= 2.4 * dt;
      v.multiplyScalar(1 - dt * 1.6);
    }
    b.geo.attributes.position.needsUpdate = true;
    b.mat.opacity = Math.max(0, 1 - b.t / b.life);
    if (b.t >= b.life){
      G.scene.remove(b.pts); b.geo.dispose(); b.mat.dispose();
      fx.bursts.splice(i, 1);
    }
  }

  // حلقات
  for (let i = fx.rings.length - 1; i >= 0; i--){
    const r = fx.rings[i];
    r.t += dt;
    const k = r.t / r.life;
    const s = 0.2 + k * r.maxR;
    r.m.scale.set(s, s, s);
    r.mat.opacity = Math.max(0, 0.8 * (1 - k));
    if (k >= 1){
      G.scene.remove(r.m); r.m.geometry.dispose(); r.mat.dispose();
      fx.rings.splice(i, 1);
    }
  }
};

/* ---------- شُعلة ---------- */
G.castShula = function(){
  const p = G.player;
  const from = G.wandTip();
  const target = G.aimTarget(11);
  const to = target ? target.pos.clone() : new THREE.Vector3(
    p.pos.x + Math.sin(p.yaw) * 7, 1.1, p.pos.z + Math.cos(p.yaw) * 7);

  const N = 16;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N*3), 3));
  const mat = new THREE.PointsMaterial({
    color: 0xffb457, size: 0.34, map: Q.tex.glow, transparent: true, opacity: 0.95,
    blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: false
  });
  const pts = new THREE.Points(geo, mat);
  G.scene.add(pts);
  const light = new THREE.PointLight(0xffa24a, 3, 9, 2);
  G.scene.add(light);

  G.fx.proj.push({
    pts, light, pos: from.clone(), from: from.clone(), to,
    t: 0, dur: 0.34 + from.distanceTo(to) * 0.028, color: 0xffb457,
    onHit: (pos) => {
      G.burst(pos, 0xffc06a, 34, 3.4, 0.75, 0.3);
      G.burst(pos, 0xfff0c0, 14, 1.6, 0.5, 0.22);
      G.ring(pos, 0xffb457, 2.2, 0.5);
      if (G.sfx) G.sfx('fire');
      if (target) G.onSpellHit(target, 'shula');
    }
  });
  G.castAnim = 1;
  if (G.sfx) G.sfx('cast');
  G.spendBreath(0.3);
};

/* ---------- نَفَس ---------- */
G.castNafas = function(){
  const p = G.player;
  const from = new THREE.Vector3(p.pos.x, p.pos.y + 1.1, p.pos.z);
  G.ring(from, 0xa8e6ff, 7.5, 0.9);
  G.ring(from, 0xffffff, 3.2, 0.5);
  G.burst(from, 0xbfe9ff, 26, 2.2, 0.7, 0.24);
  G.castAnim = 1;
  if (G.sfx) G.sfx('whoosh');

  // تطفّي النور القريب
  Q.items.forEach(o => {
    if (o.kind === 'light' && o.lit && !o.mother){
      if (o.pos.distanceTo(from) < 5.2){
        Q.setLit(o, false);
        if (o.practice) G.questEvent('candle_out');
      }
    }
  });

  // تدفع أي حاجة قصادك
  const target = G.aimTarget(5.5);
  if (target) G.onSpellHit(target, 'nafas');

  G.spendBreath(0.24);
};

G.spendBreath = function(cost){
  G.breath = Math.max(0, G.breath - cost);
};

G.cast = function(which){
  if (G.state !== 'play') return;
  if (!G.flags.learned && !G.flags.godmode){
    G.toast('لسه مش عارف التعويذة. الأستاذ حامد في قاعة الدرس.');
    return;
  }
  if (G.breath < 0.22){
    G.toast('نَفَسك خلص — استنى ثانية.');
    return;
  }
  const btn = document.getElementById(which === 'shula' ? 'sp-shula' : 'sp-nafas');
  if (btn){ btn.classList.remove('pulse'); void btn.offsetWidth; btn.classList.add('pulse'); }
  if (which === 'shula') G.castShula(); else G.castNafas();
};

/* تأثير التعويذة على الهدف */
G.onSpellHit = function(item, spell){
  if (spell === 'shula'){
    if (item.kind === 'light' && !item.lit){
      Q.setLit(item, true);
      G.burst(item.pos, 0xffcf8a, 18, 1.4, 0.6, 0.2);
      G.questEvent('lit:' + item.id);
    } else if (item.kind === 'prop' || item.kind === 'wick' || item.kind === 'cupboard'){
      // نار على حاجة مش قابلة للولع: أثر بسيط
    }
    if (item.id === 'lantern' && G.flags.hasWick && !G.flags.lanternLit){
      G.relightLantern();
    }
  } else if (spell === 'nafas'){
    if (item.id === 'cupboard' && !G.flags.cupboardOpen){
      G.openCupboard();
    }
    if (item.kind === 'light' && item.lit){
      Q.setLit(item, false);
      if (item.practice) G.questEvent('candle_out');
    }
  }
};
