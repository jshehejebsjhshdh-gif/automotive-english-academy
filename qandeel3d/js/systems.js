/* ===== قنديل ٣D — الحوار، الأصوات، المهمة، الحفظ، الإعدادات ===== */

/* ---------------- أدوات واجهة ---------------- */
G.$ = (id) => document.getElementById(id);
G.toast = function(text, ms){
  const box = G.$('toast');
  const el = document.createElement('div');
  el.className = 'toast-item';
  el.textContent = text;
  box.appendChild(el);
  while (box.children.length > 2) box.removeChild(box.firstChild);
  setTimeout(() => {
    el.style.transition = 'opacity .35s'; el.style.opacity = '0';
    setTimeout(() => el.remove(), 380);
  }, ms || 2400);
};

G.refreshHud = function(){
  const q = G.$('quest-text');
  if (q) q.textContent = STORY.stages[Math.min(G.stage, STORY.stages.length-1)];
  const z = G.$('zone'); if (z) z.textContent = G.zoneName();
  const c = G.$('clock'); if (c) c.textContent = Q.clockLabel(G.time);
};

/* ---------------- الصوت ---------------- */
G.audio = { ctx: null, master: null, amb: null };
G.startAudio = function(){
  if (G.audio.ctx) { if (G.audio.ctx.state === 'suspended') G.audio.ctx.resume(); return; }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    const master = ctx.createGain();
    master.gain.value = G.settings.sound ? 0.5 : 0;
    master.connect(ctx.destination);
    G.audio.ctx = ctx; G.audio.master = master;
    // طبقة جوّ هادية
    const pad = ctx.createGain(); pad.gain.value = 0.035; pad.connect(master);
    [110, 164.8, 220].forEach((f, i) => {
      const o = ctx.createOscillator(); o.type = 'sine'; o.frequency.value = f;
      const g = ctx.createGain(); g.gain.value = 0.5 / (i + 1);
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.06 + i*0.03;
      const lg = ctx.createGain(); lg.gain.value = 0.28 / (i + 1);
      lfo.connect(lg); lg.connect(g.gain);
      o.connect(g); g.connect(pad); o.start(); lfo.start();
    });
  } catch (e) { /* مفيش صوت، مفيش مشكلة */ }
};

G.sfx = function(name){
  const a = G.audio;
  if (!a.ctx || !G.settings.sound) return;
  const ctx = a.ctx, now = ctx.currentTime;
  function noise(dur, freq, q, gain, sweepTo){
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random()*2 - 1) * (1 - i/len);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.setValueAtTime(freq, now); bp.Q.value = q || 1;
    if (sweepTo) bp.frequency.exponentialRampToValueAtTime(sweepTo, now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(bp); bp.connect(g); g.connect(a.master);
    src.start(now); src.stop(now + dur);
  }
  function tone(freq, dur, type, gain, to){
    const o = ctx.createOscillator(); o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, now);
    if (to) o.frequency.exponentialRampToValueAtTime(to, now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(gain || 0.2, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g); g.connect(a.master);
    o.start(now); o.stop(now + dur + 0.02);
  }
  if (name === 'tap') tone(660, 0.06, 'triangle', 0.09, 520);
  else if (name === 'cast') { noise(0.25, 700, 1.2, 0.16, 2200); tone(520, 0.22, 'sine', 0.1, 880); }
  else if (name === 'fire') { noise(0.4, 320, 0.8, 0.22, 90); tone(140, 0.3, 'sawtooth', 0.06, 70); }
  else if (name === 'whoosh') noise(0.45, 900, 0.7, 0.2, 180);
  else if (name === 'jump') tone(300, 0.14, 'sine', 0.1, 560);
  else if (name === 'step') noise(0.06, 220, 1.5, 0.05);
  else if (name === 'chime') { tone(880, 0.9, 'sine', 0.14); tone(1320, 0.8, 'sine', 0.07); tone(1760, 0.7, 'sine', 0.04); }
  else if (name === 'light') { tone(523, 0.5, 'sine', 0.12, 784); tone(784, 0.6, 'triangle', 0.06); }
};

/* ---------------- الأصوات (كلام) ---------------- */
G.tts = { voices: [], ar: [], ready: false, note: '' };

G.ttsRefresh = function(){
  if (!('speechSynthesis' in window)) { G.tts.note = 'جهازك مش بيدعم الكلام الصوتي.'; return; }
  const all = speechSynthesis.getVoices() || [];
  G.tts.voices = all;
  G.tts.ar = all.filter(v => (v.lang || '').toLowerCase().startsWith('ar'));
  G.tts.ready = true;
  if (!G.tts.ar.length){
    G.tts.note = 'مفيش صوت عربي متاح على الجهاز ده. النص بيتقرا في الحوار، والصوت هيتفعّل لو ركّبت صوت عربي في إعدادات الموبايل.';
  } else {
    G.tts.note = 'الأصوات العربية المتاحة: ' + G.tts.ar.length + '. كل شخصية ليها طبقة وسرعة مختلفة.';
  }
  const el = G.$('voice-note');
  if (el) el.textContent = G.tts.note;
};

G.ttsPick = function(profile){
  if (!G.tts.ar.length) return null;
  const idx = (profile.v || 0) % G.tts.ar.length;
  // فضّل ar-EG لو موجود
  const eg = G.tts.ar.filter(v => (v.lang || '').toLowerCase().indexOf('eg') >= 0);
  const pool = eg.length ? eg : G.tts.ar;
  return pool[idx % pool.length];
};

G.speak = function(text, who){
  if (!G.settings.voice) return;
  if (!('speechSynthesis' in window)) return;
  if (!G.tts.ready) G.ttsRefresh();
  if (!G.tts.ar.length) return;
  const prof = STORY.voices[who] || STORY.voices.narrator;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = G.ttsPick(prof);
    if (v){ u.voice = v; u.lang = v.lang; } else { u.lang = 'ar-EG'; }
    u.pitch = prof.p;
    u.rate = prof.r;
    u.volume = 1;
    speechSynthesis.speak(u);
  } catch (e) {}
};

/* ---------------- الحوار ---------------- */
G.dlg = { active: false, lines: [], i: 0, shown: 0, full: '', typing: false, who: 'narrator', onDone: null, t: 0, speed: 38 };

G.say = function(who, lines, onDone){
  if (!lines || !lines.length){ if (onDone) onDone(); return; }
  if (G.npcs) for (const k in G.npcs){ const m = G.npcs[k].model; if (m && m.tag) m.tagHidden = true; }
  G.dlg.active = true;
  G.dlg.lines = lines.slice();
  G.dlg.i = 0;
  G.dlg.who = who;
  G.dlg.onDone = onDone || null;
  G.state = 'dialogue';
  G.$('dialogue').classList.remove('hidden');
  G.$('hud').style.opacity = '0.25';
  G.setDialogueCam();
  G.showLine(0);
};

G.speedRate = function(){
  const s = G.settings.speed;
  return s === 'slow' ? 24 : s === 'fast' ? 78 : 40;
};

G.showLine = function(i){
  const d = G.dlg;
  d.i = i;
  const text = d.lines[i];
  d.full = text;
  d.shown = 0;
  d.typing = true;
  d.t = 0;
  d.speed = G.speedRate();
  const nameEl = G.$('dlg-name');
  const prof = STORY.voices[d.who] || { n: '' };
  nameEl.textContent = prof.n || '';
  G.$('dlg-text').textContent = '';
  G.$('dlg-hint').textContent = 'اضغط للمتابعة';
  G.speak(text, d.who);
};

G.tickDialogue = function(dt){
  const d = G.dlg;
  if (!d.active || !d.typing) return;
  d.t += dt;
  const target = Math.floor(d.t * d.speed);
  if (target > d.shown){
    d.shown = Math.min(d.full.length, target);
    G.$('dlg-text').textContent = d.full.slice(0, d.shown);
  }
  if (d.shown >= d.full.length){
    d.typing = false;
    G.$('dlg-text').textContent = d.full;
  }
};

G.advanceDialogue = function(){
  const d = G.dlg;
  if (!d.active) return;
  if (d.typing){
    d.typing = false;
    d.shown = d.full.length;
    G.$('dlg-text').textContent = d.full;
    return;
  }
  if (d.i + 1 < d.lines.length){
    if (G.sfx) G.sfx('tap');
    G.showLine(d.i + 1);
  } else {
    G.endDialogue();
  }
};

G.endDialogue = function(){
  const d = G.dlg;
  const done = d.onDone;
  d.active = false;
  d.onDone = null;
  if ('speechSynthesis' in window) { try { speechSynthesis.cancel(); } catch (e) {} }
  G.$('dialogue').classList.add('hidden');
  G.$('hud').style.opacity = '1';
  G.cine = null;
  G.state = 'play';
  G.talkNpc = null;
  if (G.npcs) for (const k in G.npcs){ const m = G.npcs[k].model; if (m && m.tag) m.tagHidden = false; }
  if (done) done();
};

G.setDialogueCam = function(){
  const npc = G.talkNpc;
  if (!npc || !npc.model){ G.cine = null; return; }
  const hh = npc.model.cfg.height || 1;
  const head = npc.model.head.getWorldPosition(new THREE.Vector3());
  head.y += 0.10 * hh;
  const p = G.player.pos;
  const ph = new THREE.Vector3(p.x, p.y + 1.52, p.z);
  const axis = new THREE.Vector3(head.x - p.x, 0, head.z - p.z);
  if (axis.lengthSq() < 0.0001) axis.set(0, 0, 1);
  axis.normalize();
  const side = new THREE.Vector3(-axis.z, 0, axis.x);
  const tall = (pos) => {
    for (let i = 0; i < Q.colliders.length; i++){
      const c = Q.colliders[i];
      if (c.low) continue;
      if (pos.x > c.minX - 0.26 && pos.x < c.maxX + 0.26 && pos.z > c.minZ - 0.26 && pos.z < c.maxZ + 0.26) return true;
    }
    return false;
  };
  // لازم الوش يبان: مفيش حيطة بين الكاميرا والراس
  // شعاع من الكاميرا للراس: بيرجع المسافة لحد أول حيطة (الفوانيس والأثاث القصير مش بتحجب)
  const freeDist = (from, to) => {
    const dx = to.x - from.x, dz = to.z - from.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.001) return len;
    let best = 1;
    for (let i = 0; i < Q.colliders.length; i++){
      const c = Q.colliders[i];
      if (c.low) continue;
      let t0 = 0, t1 = 1, skip = false;
      for (let ax = 0; ax < 2; ax++){
        const o = ax === 0 ? from.x : from.z;
        const d = ax === 0 ? dx : dz;
        const mn = ax === 0 ? c.minX : c.minZ;
        const mx = ax === 0 ? c.maxX : c.maxZ;
        if (Math.abs(d) < 1e-6){ if (o < mn || o > mx){ skip = true; break; } }
        else {
          let ta = (mn - o) / d, tb = (mx - o) / d;
          if (ta > tb){ const tmp = ta; ta = tb; tb = tmp; }
          t0 = Math.max(t0, ta); t1 = Math.min(t1, tb);
        }
      }
      if (!skip && t0 <= t1 && t0 > 0.02 && t0 < best) best = t0;
    }
    return best * len;
  };
  const clear = (pos) => {
    if (tall(pos)) return false;
    const d = Math.hypot(pos.x - head.x, pos.z - head.z);
    return freeDist(pos, head) >= d - 0.10;
  };
  const flat = (pos) => { const q = pos.clone(); q.y = 0; return q; };
  const cands = [];
  [[34, 1.85], [-34, 1.85], [50, 1.95], [-50, 1.95], [64, 1.90], [-64, 1.90],
   [34, 1.58], [-34, 1.58], [50, 1.62], [-50, 1.62], [20, 2.10], [-20, 2.10]].forEach(t => {
    const a = t[0] * Math.PI / 180, d = t[1];
    const dir = axis.clone().multiplyScalar(-Math.cos(a)).add(side.clone().multiplyScalar(Math.sin(a)));
    cands.push(head.clone().add(dir.multiplyScalar(d)));
  });
  // برضه فوق كتف اللاعب
  cands.push(ph.clone().add(side.clone().multiplyScalar(0.60)).add(axis.clone().multiplyScalar(-0.35)));
  cands.push(ph.clone().add(side.clone().multiplyScalar(-0.60)).add(axis.clone().multiplyScalar(-0.35)));
  let pos = null;
  for (let i = 0; i < cands.length; i++){
    const c = cands[i];
    c.y = head.y + 0.05;
    const gy = Q.groundAt(c.x, c.z);
    if (c.y < gy + 1.02) c.y = gy + 1.02;
    if (clear(c)){ pos = c; break; }
  }
  if (!pos){
    pos = head.clone().add(axis.clone().multiplyScalar(-1.4));
    pos.y = head.y + 0.16;
  }
  // الراس فوق النص شوية: بنبص تحت الراس عشان يطلع في التلت العلوي
  const look = head.clone();
  look.y -= 0.20;
  G.cine = { pos: pos, look: look };
};

G.talk = function(npc){
  if (G.state !== 'play') return;
  G.talkNpc = npc;
  // يبصّوا على بعض
  G.player.yaw = Math.atan2(npc.pos.x - G.player.pos.x, npc.pos.z - G.player.pos.z);
  G.hero.root.rotation.y = G.player.yaw;
  npc.model.root.rotation.y = Math.atan2(G.player.pos.x - npc.pos.x, G.player.pos.z - npc.pos.z);
  npc.baseYaw = npc.model.root.rotation.y;
  const lines = G.linesFor(npc.id);
  G.talkMood = lines.mood || 'neutral';
  G.say(npc.id, lines.text, () => { G.questEvent('talk:' + npc.id); });
};

G.linesFor = function(id){
  const c = STORY.cast[id];
  if (!c) return { text: ['...'] };
  const keys = Object.keys(c.lines).map(Number).sort((a, b) => a - b);
  let use = null;
  keys.forEach(k => { if (k <= G.stage) use = k; });
  if (use == null) use = keys[0];
  const text = c.lines[use].slice();
  // كلام إضافي حسب الحالة
  if (id === 'nour' && G.stage === 0) text.push('(هتتعلم تمشي بإيدك الشمال، وتلفّ الكاميرا بإيدك اليمين. ولما تقف قصاد حد، زرار «تفاعل» بيظهر.)');
  return { text, mood: id === 'hosam' ? 'angry' : (id === 'nour' ? 'happy' : 'neutral') };
};

/* ---------------- الأشياء ---------------- */
G.updateInteract = function(){
  const p = G.player.pos;
  let best = null, bestD = 99, bestScore = 1e9;
  Q.items.forEach(o => {
    const d = Math.hypot(o.pos.x - p.x, o.pos.z - p.z);
    const reach = (o.r || 2) * 0.9;
    if (d >= reach) return;
    // الناس أولوية على الأشياء
    const score = d - (o.kind === 'npc' ? 4 : 0);
    if (score < bestScore){ bestScore = score; best = o; bestD = d; }
  });
  G.nearItem = best;
  const btn = G.$('btn-action');
  if (best && G.state === 'play'){
    btn.classList.remove('hidden');
    btn.textContent = best.kind === 'npc' ? 'تكلّم' : 'بصّ';
  } else {
    btn.classList.add('hidden');
  }
  const hint = G.$('aim-hint');
  if (best && best.kind === 'light' && G.flags.learned && !best.lit){
    hint.classList.remove('hidden');
    hint.textContent = 'تعويذة شُعلة تولّع ' + (best.label || 'ده');
  } else if (best && best.id === 'cupboard' && !G.flags.cupboardOpen && G.flags.learned){
    hint.classList.remove('hidden');
    hint.textContent = 'تعويذة نَفَس تفتح الصدأ';
  } else {
    hint.classList.add('hidden');
  }
};

G.interact = function(){
  if (G.state !== 'play') return;
  const it = G.nearItem;
  if (!it) return;
  if (it.kind === 'npc') { G.talk(it); return; }
  G.useItem(it);
};

G.useItem = function(it){
  if (G.sfx) G.sfx('tap');
  if (it.id === 'panel'){
    if (G.stage >= 5 && !G.flags.panelOpen) G.openPanel();
    else if (G.flags.panelOpen) G.say('narrator', ['الفتحة مفتوحة، والممر جوه.']);
    else G.say('narrator', ['الحجر بارد، ومفيش فيه أي حاجة غير نقش كف إيد.',
      'مش كل حاجة في المدرسة بتفتح بالكلام.']);
    return;
  }
  if (it.id === 'cupboard'){
    if (G.flags.cupboardOpen){
      G.say('narrator', STORY.props.cupboard_open.lines);
    } else {
      G.say('narrator', STORY.props.cupboard.lines);
    }
    return;
  }
  if (it.id === 'wick'){
    if (G.flags.hasWick) return;
    G.flags.hasWick = true;
    if (Q.wickMesh) Q.wickMesh.visible = false;
    G.toast('خدت فتيل القنديل. ودّيه للقنديل الأم في القاعة الكبيرة.');
    if (G.sfx) G.sfx('chime');
    G.questEvent('take:wick');
    G.save();
    return;
  }
  if (it.id === 'lantern'){
    if (G.flags.lanternLit){
      G.say('narrator', STORY.props.lantern_lit.lines);
    } else if (G.flags.hasWick){
      G.say('narrator', STORY.props.lantern_with_wick.lines);
    } else {
      G.say('narrator', STORY.props.lantern_off.lines);
    }
    return;
  }
  if (it.kind === 'light'){
    G.say('narrator', [it.lit ? 'الفانوس مولّع، والنور بيرقص جوّه الزجاج.' : 'الفانوس مطفي. محتاج شُعلة.']);
    return;
  }
  if (it.id === 'fountain'){
    G.say('narrator', ['الفسقية بتلمع زي مراية. في قاعها حروف محفورة بلغة قديمة.',
      '«كل اسم بيتنفّس. واللي بيتنفّس، بينسى.»']);
    return;
  }
  if (it.id === 'stall'){
    G.say('narrator', ['الدكّة مليانة حلاوة وعسل وجرار نحاس. أم هانم وراها واقفة زي حيطة.']);
    return;
  }
  G.say('narrator', ['مفيش حاجة تستاهل هنا.']);
};

/* ---------------- أحداث المهمة ---------------- */
G.setStage = function(n){
  if (n <= G.stage) return;
  G.stage = n;
  G.refreshHud();
  G.save();
};

G.questEvent = function(ev){
  const st = G.stage;
  if (ev === 'talk:nour'){
    if (st === 0) { G.setStage(1); G.toast('مهمة جديدة: فتيل القنديل'); }
    else if (st >= 9 && st < 10){ G.setStage(10); setTimeout(() => G.showEnd(), 900); }
    return;
  }
  if (ev === 'talk:hanem' && st >= 1 && st < 2) { G.setStage(2); G.toast('أم هانم: خد نور من الأستاذ حامد.'); return; }
  if (ev === 'talk:hamed' && st >= 2 && st < 3){
    G.flags.learned = true;
    G.setStage(3);
    G.toast('اتعلّمت: شُعلة ونَفَس. جرّب شُعلة على الشمعة.');
    if (G.sfx) G.sfx('chime');
    return;
  }
  if (ev === 'lit:candle' && st === 3){
    G.setStage(4);
    G.toast('شُعلة صح. روح لسيف في الرواق.');
    return;
  }
  if (ev === 'talk:seif' && st >= 4 && st < 5) { G.setStage(5); G.toast('الجدار الشمالي في الرواق. ورا القوس التالت.'); return; }
  if (ev === 'open:panel' && st >= 5 && st < 6) { G.setStage(6); G.toast('الممر اتفتح. ولّع الفوانيس عشان تشوف.'); return; }
  if (ev === 'open:cupboard' && st >= 6 && st < 7) { G.setStage(7); return; }
  if (ev === 'take:wick' && st >= 7 && st < 8) { G.setStage(8); return; }
  if (ev === 'relight:lantern' && st >= 8 && st < 9){ G.setStage(9); G.toast('القنديل الأم ولّع. اتكلّم مع نور.'); return; }
};

/* ---------------- فتح الممر والخزانة ---------------- */
G.openPanel = function(){
  if (G.flags.panelOpen) return;
  G.flags.panelOpen = true;
  const p = Q.panelObj;
  const c = Q.panelColl;
  const idx = Q.colliders.indexOf(c);
  if (idx >= 0) Q.colliders.splice(idx, 1);
  if (G.sfx) G.sfx('whoosh');
  G.burst(new THREE.Vector3(-44, 1.4, 2.4), 0xbfae90, 22, 1.4, 0.9, 0.16);
  let t = 0;
  Q.anim.push((dt) => {
    if (t >= 1) return;
    t = Math.min(1, t + dt * 0.7);
    p.position.x = -44 - t * 2.05;
    p.position.z = 2.4 + t * 0.15;
  });
  G.questEvent('open:panel');
  G.save();
};

G.openCupboard = function(){
  if (G.flags.cupboardOpen) return;
  G.flags.cupboardOpen = true;
  if (Q.cupboardDoor){
    let t = 0;
    Q.anim.push((dt) => {
      if (t >= 1) return;
      t = Math.min(1, t + dt * 1.2);
      Q.cupboardDoor.rotation.y = -t * 1.5;
      Q.cupboardDoor.position.x = 0.48 + t * 0.05;
    });
  }
  if (Q.wickMesh) Q.wickMesh.visible = true;
  if (G.sfx) G.sfx('whoosh');
  G.burst(new THREE.Vector3(-46.8, 1.1, 11.4), 0xb08a4a, 18, 1.2, 0.8, 0.15);
  G.toast('الخزانة اتفتحت. الفتيل جوه.');
  G.questEvent('open:cupboard');
  G.save();
};

G.relightLantern = function(){
  if (G.flags.lanternLit) return;
  G.flags.lanternLit = true;
  const m = Q.motherLantern;
  Q.setLit(m, true);
  m.emissiveMat.emissiveIntensity = 1.2;
  G.motherBoost = 2.1;
  const pos = new THREE.Vector3(-22, 3.2, 0);
  G.burst(pos, 0xffd08a, 60, 4.2, 1.2, 0.4);
  G.burst(pos, 0xfff3d0, 30, 2.0, 0.9, 0.3);
  G.ring(pos, 0xffd08a, 9, 1.2);
  if (G.sfx) G.sfx('chime');
  G.flash();
  G.toast('القنديل الأم ولّع. أسماء المدينة رجعت تتنفّس.');
  G.questEvent('relight:lantern');
  G.save();
};

G.flash = function(){
  const f = G.$('flash');
  f.style.opacity = '0.85';
  setTimeout(() => { f.style.opacity = '0'; }, 420);
};

/* ---------------- حفظ وتحميل ---------------- */
G.SAVE_KEY = 'qandeel3d.save.v1';
G.save = function(){
  if (!G.player) return;
  const data = {
    stage: G.stage, flags: G.flags, time: G.time,
    pos: { x: +G.player.pos.x.toFixed(2), z: +G.player.pos.z.toFixed(2) },
    settings: G.settings, ts: Date.now()
  };
  try { localStorage.setItem(G.SAVE_KEY, JSON.stringify(data)); } catch (e) {}
};
G.hasSave = function(){
  try { return !!localStorage.getItem(G.SAVE_KEY); } catch (e) { return false; }
};
G.load = function(){
  let d = null;
  try { d = JSON.parse(localStorage.getItem(G.SAVE_KEY)); } catch (e) {}
  if (!d) return false;
  G.stage = d.stage || 0;
  G.flags = d.flags || {};
  G.time = d.time != null ? d.time : 18.3;
  if (d.settings) { G.settings = Object.assign(G.settings, d.settings); G.applySettings(); }
  if (d.pos && G.player){ G.player.pos.x = d.pos.x; G.player.pos.z = d.pos.z; }
  G.restoreWorld();
  G.refreshHud();
  return true;
};

G.restoreWorld = function(){
  if (G.flags.panelOpen){
    if (Q.panelObj){ Q.panelObj.position.x = -46.05; Q.panelObj.position.z = 2.55; }
    const idx = Q.colliders.indexOf(Q.panelColl);
    if (idx >= 0) Q.colliders.splice(idx, 1);
  }
  if (G.flags.cupboardOpen){
    if (Q.cupboardDoor){ Q.cupboardDoor.rotation.y = -1.5; }
    if (Q.wickMesh && !G.flags.hasWick) Q.wickMesh.visible = true;
  }
  if (G.flags.hasWick && Q.wickMesh) Q.wickMesh.visible = false;
  if (G.flags.lanternLit){
    Q.setLit(Q.motherLantern, true);
    Q.motherLantern.emissiveMat.emissiveIntensity = 1.2;
    G.motherBoost = 2.1;
  }
  // فوانيس الممر حسب المرحلة
  if (G.stage >= 6){
    Q.items.forEach(o => { if (o.id && o.id.indexOf('passage_lamp') === 0) Q.setLit(o, true); });
  }
};

/* ---------------- الإعدادات ---------------- */
G.applySettings = function(){
  const s = G.settings;
  ['quality', 'sound', 'voice', 'speed', 'outline'].forEach(k => {
    const seg = G.$('seg-' + k);
    if (!seg) return;
    const v = String(s[k]);
    seg.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.v === v));
  });
  if (G.audio.master) G.audio.master.gain.value = s.sound ? 0.5 : 0;
  G.applyQuality();
};

G.bindSettings = function(){
  [['quality', 'seg-quality'], ['sound', 'seg-sound'], ['voice', 'seg-voice'],
   ['speed', 'seg-speed'], ['outline', 'seg-outline']].forEach(pair => {
    const seg = G.$(pair[1]);
    if (!seg) return;
    seg.querySelectorAll('button').forEach(b => {
      b.addEventListener('click', () => {
        const v = b.dataset.v;
        G.settings[pair[0]] = (v === 'on' ? true : v === 'off' ? false : v);
        G.applySettings();
        G.save();
        if (G.sfx) G.sfx('tap');
        if (pair[0] === 'voice' && v === 'on') G.speak('الصوت شغال. أنا نور، وأنا سيف، وأنا الأستاذ حامد.', 'nour');
      });
    });
  });
  const note = G.$('voice-note');
  if (note) note.textContent = G.tts.note;
};

/* ---------------- الشاشات ---------------- */
G.showScreen = function(id){
  ['scr-title', 'scr-intro', 'scr-pause', 'scr-settings', 'scr-end'].forEach(s => {
    const el = G.$(s);
    if (el) el.classList.toggle('hidden', s !== id);
  });
};

G.hideScreens = function(){
  ['scr-title', 'scr-intro', 'scr-pause', 'scr-settings', 'scr-end'].forEach(s => {
    const el = G.$(s);
    if (el) el.classList.add('hidden');
  });
};

G.showEnd = function(){
  G.state = 'end';
  G.showScreen('scr-end');
  G.$('hud').classList.add('hidden');
};

G.startPlay = function(fresh){
  if (fresh){
    G.stage = 0; G.flags = {}; G.time = 18.3;
    G.player.pos.x = 3.2; G.player.pos.z = 7.2; G.player.y = 0;
    G.player.yaw = Math.PI * 0.85;
    G.breath = 1;
  }
  G.hideScreens();
  G.$('hud').classList.remove('hidden');
  G.state = 'play';
  G.cam.yaw = G.player.yaw + Math.PI;
  G.refreshHud();
  G.applySettings();
  G.startAudio();
  G.ttsRefresh();
  if (fresh){
    setTimeout(() => G.say('narrator', [
      'الباب قفل وراك، والزقاق اختفى. قدامك ساحة المدرسة، وفي نصّها فسقية بتلمع، وفوق منها دخان نور.',
      'نور واقفة عند الفسقية. هي أول واحدة كلّمتك.'
    ]), 500);
  }
};

/* ---------------- الترتيب العام ---------------- */
G.boot = function(){
  G.init();
  G.bindSettings();
  G.bindScreens();
  G.applySettings();
  G.ttsRefresh();
  if ('speechSynthesis' in window) speechSynthesis.onvoiceschanged = G.ttsRefresh;
  // افتح على شاشة العنوان
  G.state = 'title';
  G.$('hud').classList.add('hidden');
  G.showScreen('scr-title');
  if (G.hasSave()) G.$('btn-continue').classList.remove('hidden');
  // اختبار
  G.debug = true;
  // السيرفس وركر بتاع اللعبة نفسه
  if ('serviceWorker' in navigator){
    try {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
    } catch (e) {}
  }
};

G.bindScreens = function(){
  G.$('btn-start').addEventListener('click', () => {
    G.startAudio(); G.sfx('tap');
    G.state = 'intro';
    G.showScreen('scr-intro');
    G.$('hud').classList.add('hidden');
  });
  G.$('btn-intro-go').addEventListener('click', () => {
    G.sfx('tap');
    G.startPlay(true);
  });
  G.$('btn-continue').addEventListener('click', () => {
    G.startAudio(); G.sfx('tap');
    G.startPlay(false);
    G.load();
  });
  G.$('btn-title-settings').addEventListener('click', () => {
    G.sfx('tap'); G.settingsReturn = 'scr-title'; G.showScreen('scr-settings');
  });
  G.$('btn-settings-back').addEventListener('click', () => {
    G.sfx('tap'); G.showScreen(G.settingsReturn || 'scr-title');
    if (G.settingsReturn === 'scr-pause') { G.state = 'pause'; }
  });
  G.$('btn-reset').addEventListener('click', () => {
    try { localStorage.removeItem(G.SAVE_KEY); } catch (e) {}
    G.$('btn-continue').classList.add('hidden');
    G.toast('الحفظ اتمسح.');
    G.showScreen('scr-title');
    G.state = 'title';
  });
  G.$('btn-pause').addEventListener('click', () => G.pause());
  G.$('btn-resume').addEventListener('click', () => G.resume());
  G.$('btn-p-settings').addEventListener('click', () => {
    G.settingsReturn = 'scr-pause'; G.showScreen('scr-settings');
  });
  G.$('btn-save').addEventListener('click', () => {
    G.save();
    G.$('save-note').textContent = 'اتحفظ. (' + new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' }) + ')';
    G.sfx('tap');
  });
  G.$('btn-quit').addEventListener('click', () => {
    G.save();
    G.state = 'title';
    G.$('hud').classList.add('hidden');
    G.showScreen('scr-title');
    G.$('btn-continue').classList.remove('hidden');
  });
  G.$('btn-end-continue').addEventListener('click', () => {
    G.hideScreens(); G.$('hud').classList.remove('hidden'); G.state = 'play';
  });
  G.$('btn-end-title').addEventListener('click', () => {
    G.state = 'title'; G.showScreen('scr-title');
  });
  // حوار
  const dlg = G.$('dialogue');
  dlg.addEventListener('pointerdown', (e) => {
    if (e.target.id === 'dlg-skip') return;
    G.advanceDialogue();
  });
  G.$('dlg-skip').addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    G.endDialogue();
  });
  G.$('dlg-replay').addEventListener('pointerdown', (e) => {
    e.stopPropagation();
    G.speak(G.dlg.full, G.dlg.who);
  });
  // منع تكبير بالإصبعين
  document.addEventListener('gesturestart', (e) => e.preventDefault());
};

G.pause = function(){
  if (G.state !== 'play') return;
  G.state = 'pause';
  G.showScreen('scr-pause');
  G.save();
};
G.resume = function(){
  G.hideScreens();
  G.state = 'play';
};

G.updateQuestTriggers = function(dt){
  G._hudT = (G._hudT || 0) + dt;
  if (G._hudT > 0.5){
    G._hudT = 0;
    G.refreshHud();
  }
  // تنبيه أول مرة يدخل الممر
  if (G.stage >= 6 && !G.flags.seenPassage && G.player.pos.x < -42 && G.player.pos.z > 3){
    G.flags.seenPassage = true;
    G.toast('الممر ضلمة. اضغط شُعلة على الفوانيس.');
  }
};


/* ---------------- واجهة اختبار (تتستخدم في التست بس) ---------------- */
window.Q3D = {
  get G(){ return G; },
  get Q(){ return Q; },
  teleport(x, z, yaw){
    G.player.pos.x = x; G.player.pos.z = z; G.player.y = Q.groundAt(x, z);
    if (yaw != null){ G.player.yaw = yaw; G.cam.yaw = yaw + Math.PI; }
    G.updateCamera(0.5);
  },
  stage(n){ G.stage = n; G.refreshHud(); },
  learn(){ G.flags.learned = true; },
  cast(w){ G.cast(w); },
  talk(id){ if (G.npcs[id]) G.talk(G.npcs[id]); },
  use(id){ const it = Q.items.find(o => o.id === id); if (it) G.useItem(it); },
  openPanel(){ G.openPanel(); },
  takeWick(){ const it = Q.items.find(o => o.id === 'wick'); if (it) G.useItem(it); },
  relight(){ G.relightLantern(); },
  advance(n){ for (let i=0;i<(n||1);i++) G.advanceDialogue(); },
  endDlg(){ G.endDialogue(); },
  play(){ G.state = 'play'; },
  setTime(h){ G.time = h; },
  stats(){
    const info = G.renderer.info;
    return {
      fps: G.fps, calls: info.render.calls, tris: info.render.triangles,
      geometries: info.memory.geometries, textures: info.memory.textures,
      pos: { x: +G.player.pos.x.toFixed(2), y: +G.player.pos.y.toFixed(2), z: +G.player.pos.z.toFixed(2) },
      grounded: G.player.grounded, state: G.state, stage: G.stage, zone: G.zoneName(),
      lights: Q.lights.length, items: Q.items.length, colliders: Q.colliders.length
    };
  },
  save(){ G.save(); },
  clearSave(){ try { localStorage.removeItem(G.SAVE_KEY); } catch(e){} }
};

document.addEventListener('DOMContentLoaded', () => {
  try { G.boot(); } catch (e) { console.error('boot failed: ' + (e && e.stack ? e.stack : e)); window.__bootErr = String(e && e.stack || e); }
});
