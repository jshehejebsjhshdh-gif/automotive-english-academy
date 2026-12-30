/* ===== قنديل ٣D — الشخصيات: هيكل عظمي مبني بالكود + أنمي ===== */
Q.skin = 0xd8a878;

/* ---------- دمج الهندسة: مش واحد لكل (عظمة + خامة) بدل عشرات ---------- */
Q.mergeGeos = function(list){
  let total = 0;
  const items = list.map(it => {
    const g = it.geo.index ? it.geo.toNonIndexed() : it.geo.clone();
    if (it.m) g.applyMatrix4(it.m);
    total += g.attributes.position.count;
    return g;
  });
  const pos = new Float32Array(total * 3);
  const nor = new Float32Array(total * 3);
  const uv  = new Float32Array(total * 2);
  let op = 0, ou = 0;
  items.forEach(g => {
    const n = g.attributes.position.count;
    pos.set(g.attributes.position.array, op);
    if (g.attributes.normal) nor.set(g.attributes.normal.array, op);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, ou);
    op += n * 3; ou += n * 2;
    g.dispose();
  });
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  out.computeBoundingSphere();
  return out;
};

/* ---------- أشكال صغيرة ---------- */
Q.geo = {
  cyl(rTop, rBot, h, seg){ return new THREE.CylinderGeometry(rTop, rBot, h, seg || 7, 1, false); },
  ball(r, w, h){ return new THREE.SphereGeometry(r, w || 10, h || 8); },
  box(w, h, d){ return new THREE.BoxGeometry(w, h, d); },
  // خصلة شعر: مخروط مسطّح
  strand(rTop, rBot, h, seg){
    const g = new THREE.CylinderGeometry(rTop, rBot, h, seg || 5, 1, false);
    g.scale(1, 1, 0.55);
    return g;
  },
  // مستوى مقوّس بسيط: حواف للخلف، سنتر للأمام
  curved(w, h, bulge, seg){
    const g = new THREE.PlaneGeometry(w, h, seg || 2, seg || 2);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++){
      const x = p.getX(i) / (w * 0.5), y = p.getY(i) / (h * 0.5);
      p.setZ(i, bulge * (1 - x * x) * (1 - y * y * 0.35));
    }
    p.needsUpdate = true;
    g.computeVertexNormals();
    return g;
  },
  // بقعة على كرة: العين والفم بيقعدوا على وش الكورة نفسها
  spherePatch(R, x0, y0, w, h, out, seg){
    const nx = seg || 4, ny = seg || 4;
    const pos = [], uv = [], idx = [];
    for (let j = 0; j <= ny; j++){
      for (let i = 0; i <= nx; i++){
        const u = (i/nx - 0.5) * w, v = (j/ny - 0.5) * h;
        const X = x0 + u, Y = y0 + v;
        const Z = Math.sqrt(Math.max(0.0001, R*R - X*X - Y*Y)) + out;
        pos.push(X, Y, Z);
        uv.push(i/nx, j/ny);
      }
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++){
      const a = j*(nx+1)+i, b = a+1, c = a+nx+1, d = c+1;
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  },
  m(x, y, z, rx, ry, rz, sx, sy, sz){
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rx || 0, ry || 0, rz || 0));
    m.compose(new THREE.Vector3(x || 0, y || 0, z || 0), q, new THREE.Vector3(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz));
    return m;
  }
};

/* ---------- جامع الأجزاء ---------- */
Q.Builder = function(){
  this.map = new Map();     // bone -> { matKey -> [geo] }
  this.outline = new Map(); // bone -> [geo]
};
Q.Builder.prototype.add = function(bone, geo, matKey, mat4, outline){
  let b = this.map.get(bone);
  if (!b){ b = {}; this.map.set(bone, b); }
  if (!b[matKey]) b[matKey] = [];
  b[matKey].push({ geo, m: mat4 });
  if (outline !== false){
    if (!this.outline.has(bone)) this.outline.set(bone, []);
    this.outline.get(bone).push({ geo, m: mat4 });
  }
  return this;
};
// يبني مش لكل عظمة/خامة + مش خط خارجي واحد لكل عظمة
Q.Builder.prototype.build = function(bones, mats, outlineMat, outlineScale){
  const meshes = [];
  this.map.forEach((byMat, boneName) => {
    const bone = bones[boneName];
    if (!bone) return;
    Object.keys(byMat).forEach(k => {
      const mat = mats[k];
      if (!mat) return;
      const g = Q.mergeGeos(byMat[k]);
      const m = new THREE.Mesh(g, mat);
      bone.add(m);
      meshes.push(m);
    });
  });
  if (outlineMat){
    this.outline.forEach((list, boneName) => {
      const bone = bones[boneName];
      if (!bone || !list.length) return;
      const g = Q.mergeGeos(list);
      const m = new THREE.Mesh(g, outlineMat);
      m.renderOrder = -1;
      bone.add(m);
      meshes.push(m);
    });
  }
  return meshes;
};

/* ---------- خامات الوش: عين وفم مرسومين على كانفس (واضحين من بعيد) ---------- */
Q.faceTex = (function(){
  const eyeCache = {}, mouthCache = {};
  function mk(size, draw){
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    draw(g, size);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  }
  function hex(n){ return '#' + ('000000' + n.toString(16)).slice(-6); }
  return {
    eye(irisHex, dark, closed){
      const key = irisHex + '|' + dark + '|' + (closed ? 1 : 0);
      if (eyeCache[key]) return eyeCache[key];
      if (closed){
        const ct = mk(128, (g, S) => {
          g.beginPath(); g.moveTo(S*0.10, S*0.56);
          g.quadraticCurveTo(S*0.5, S*0.74, S*0.90, S*0.54);
          g.lineWidth = S*0.075; g.lineCap = 'round'; g.strokeStyle = '#141020'; g.stroke();
          g.beginPath(); g.moveTo(S*0.12, S*0.50);
          g.quadraticCurveTo(S*0.5, S*0.66, S*0.88, S*0.48);
          g.lineWidth = S*0.022; g.strokeStyle = 'rgba(30,22,36,.6)'; g.stroke();
        });
        eyeCache[key] = ct;
        return ct;
      }
      const t = mk(128, (g, S) => {
        const cx = S * 0.5, cy = S * 0.54, rx = S * 0.40, ry = S * 0.44;
        // بياض العين
        g.save();
        g.beginPath(); g.ellipse(cx, cy, rx, ry, 0, 0, 7); g.closePath();
        g.fillStyle = '#fdfaf4'; g.fill();
        // ظل الجفن
        const sh = g.createLinearGradient(0, cy - ry, 0, cy + ry * 0.2);
        sh.addColorStop(0, 'rgba(120,130,170,.55)'); sh.addColorStop(1, 'rgba(120,130,170,0)');
        g.fillStyle = sh; g.fill();
        g.clip();
        // القزحية
        const ir = S * 0.315;
        const gr = g.createRadialGradient(cx, cy + ir * 0.25, ir * 0.15, cx, cy, ir);
        gr.addColorStop(0, hex(irisHex));
        gr.addColorStop(0.55, hex(irisHex));
        gr.addColorStop(1, dark ? '#120e16' : '#1a1220');
        g.beginPath(); g.arc(cx, cy + S * 0.02, ir, 0, 7); g.fillStyle = gr; g.fill();
        // حد القزحية
        g.lineWidth = S * 0.035; g.strokeStyle = 'rgba(10,8,14,.85)';
        g.beginPath(); g.arc(cx, cy + S * 0.02, ir, 0, 7); g.stroke();
        // البؤبؤ
        g.beginPath(); g.ellipse(cx, cy + S * 0.03, ir * 0.44, ir * 0.52, 0, 0, 7);
        g.fillStyle = '#0a0810'; g.fill();
        // لمعات
        g.beginPath(); g.arc(cx - ir * 0.34, cy - ir * 0.42, ir * 0.30, 0, 7);
        g.fillStyle = 'rgba(255,255,255,.96)'; g.fill();
        g.beginPath(); g.arc(cx + ir * 0.36, cy + ir * 0.44, ir * 0.15, 0, 7);
        g.fillStyle = 'rgba(255,255,255,.7)'; g.fill();
        g.restore();
        // الرمش العلوي: خط تقيل بجناح
        g.beginPath();
        g.moveTo(cx - rx * 1.06, cy - ry * 0.30);
        g.quadraticCurveTo(cx - rx * 0.55, cy - ry * 1.16, cx + rx * 0.62, cy - ry * 0.92);
        g.quadraticCurveTo(cx + rx * 1.02, cy - ry * 0.80, cx + rx * 1.14, cy - ry * 0.36);
        g.quadraticCurveTo(cx + rx * 0.72, cy - ry * 0.74, cx - rx * 0.30, cy - ry * 0.62);
        g.quadraticCurveTo(cx - rx * 0.78, cy - ry * 0.56, cx - rx * 1.06, cy - ry * 0.30);
        g.closePath();
        g.fillStyle = dark ? '#0b0912' : '#161020'; g.fill();
        // رمش سفلي رفيع
        g.beginPath();
        g.moveTo(cx - rx * 0.86, cy + ry * 0.52);
        g.quadraticCurveTo(cx, cy + ry * 1.02, cx + rx * 0.9, cy + ry * 0.44);
        g.lineWidth = S * 0.018; g.strokeStyle = 'rgba(20,14,26,.55)'; g.stroke();
      });
      eyeCache[key] = t;
      return t;
    },
    mouth(kind){
      if (mouthCache[kind]) return mouthCache[kind];
      const t = mk(64, (g, S) => {
        const c = S / 2;
        g.lineJoin = 'round';
        if (kind === 'open'){
          g.beginPath(); g.ellipse(c, c, S * 0.19, S * 0.26, 0, 0, 7);
          g.fillStyle = '#3a1420'; g.fill();
          g.beginPath(); g.ellipse(c, c + S * 0.10, S * 0.12, S * 0.10, 0, 0, 7);
          g.fillStyle = '#b8576a'; g.fill();
        } else if (kind === 'smile'){
          g.beginPath(); g.moveTo(S * 0.22, S * 0.42);
          g.quadraticCurveTo(c, S * 0.80, S * 0.78, S * 0.42);
          g.quadraticCurveTo(c, S * 0.62, S * 0.22, S * 0.42);
          g.closePath(); g.fillStyle = '#5a1c28'; g.fill();
        } else if (kind === 'frown'){
          g.beginPath(); g.moveTo(S * 0.24, S * 0.62);
          g.quadraticCurveTo(c, S * 0.34, S * 0.76, S * 0.62);
          g.lineWidth = S * 0.10; g.strokeStyle = '#3a1a22'; g.lineCap = 'round'; g.stroke();
        } else {
          g.beginPath(); g.moveTo(S * 0.28, S * 0.50);
          g.quadraticCurveTo(c, S * 0.62, S * 0.72, S * 0.50);
          g.lineWidth = S * 0.075; g.strokeStyle = '#4a2028'; g.lineCap = 'round'; g.stroke();
        }
      });
      mouthCache[kind] = t;
      return t;
    }
  };
})();

/* ---------- الراس: جمجمة مستديرة بذقن مدبّب + وش أنمي ---------- */
Q.skullGeo = function(r){
  const g = new THREE.SphereGeometry(r, 14, 11);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++){
    const y = p.getY(i), z = p.getZ(i);
    const ny = y / r;
    if (ny < 0){
      const t = Math.min(1, -ny);
      const k = 1 - 0.56 * Math.pow(t, 1.25);      // ضيق الفك
      p.setX(i, p.getX(i) * k);
      p.setZ(i, z * k * (z < 0 ? 0.94 : 1));
    }
    if (z < 0) p.setZ(i, z * 0.95);                 // القفا مسطّح شوية
  }
  p.needsUpdate = true;
  g.scale(0.94, 1.10, 0.96);
  g.computeVertexNormals();
  return g;
};

Q.buildHead = function(B, bones, mats, c){
  const R = 0.134, CY = 0.100;
  // جمجمة
  B.add('head', Q.skullGeo(R), 'skin', Q.geo.m(0, CY, 0));
  // دقن مستديرة
  B.add('head', Q.geo.ball(0.036, 8, 6), 'skin', Q.geo.m(0, CY - 0.118, 0.030, 0, 0, 0, 1, 0.78, 0.92));
  // ودان
  B.add('head', Q.geo.ball(0.038, 7, 6), 'skin', Q.geo.m(-0.128, CY + 0.002, -0.004, 0, 0, 0, 0.5, 0.95, 0.75));
  B.add('head', Q.geo.ball(0.038, 7, 6), 'skin', Q.geo.m(0.128, CY + 0.002, -0.004, 0, 0, 0, 0.5, 0.95, 0.75));
  // أنف صغير
  B.add('head', Q.geo.cyl(0.004, 0.009, 0.020, 5), 'skin', Q.geo.m(0, CY - 0.038, 0.122, 1.40, 0, 0), false);
  // حواجب وحاجات بتتحرك: مش بتتدمج
  const browGeo = Q.geo.box(0.056, 0.014, 0.012);
  const browL = new THREE.Mesh(browGeo, mats.hair);
  browL.position.set(-0.048, CY + 0.066, 0.114);
  browL.rotation.z = -0.10; browL.rotation.y = -0.26;
  const browR = browL.clone();
  browR.position.x = 0.048; browR.rotation.z = 0.10; browR.rotation.y = 0.26;
  bones.head.add(browL, browR);
  // عيون: مستوى مقوّس على وش الكورة
  const eyeGeo = Q.mergeGeos([
    { geo: Q.geo.spherePatch(R, -0.048, 0.008, 0.080, 0.094, 0.004, 4) },
    { geo: Q.geo.spherePatch(R, 0.048, 0.008, 0.080, 0.094, 0.004, 4) }
  ]);
  const eyes = new THREE.Mesh(eyeGeo, mats.eye);
  eyes.position.set(0, CY, 0);
  eyes.userData.blink = false;
  bones.head.add(eyes);
  // فم
  const mouthMat = new THREE.MeshBasicMaterial({
    map: Q.faceTex.mouth('neutral'), transparent: false, alphaTest: 0.3,
    side: THREE.DoubleSide, depthWrite: true, color: 0xffffff
  });
  const mouth = new THREE.Mesh(Q.geo.spherePatch(R, 0, -0.084, 0.046, 0.032, 0.005, 3), mouthMat);
  mouth.position.set(0, CY, 0);
  bones.head.add(mouth);
  return { browL, browR, eyes, eyeL: eyes, eyeR: eyes, mouth, mouthMat };
};


/* ---------- غطا الشعر: كورة مقطوع منها الوش ---------- */
Q.hairCapGeo = function(R, thetaLen){
  let g = new THREE.SphereGeometry(R, 16, 11, 0, Math.PI * 2, 0, thetaLen);
  g = g.toNonIndexed();
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  const pos = [], nor = [], uvs = [];
  for (let i = 0; i < p.count; i += 3){
    const cx = (p.getX(i) + p.getX(i+1) + p.getX(i+2)) / 3;
    const cy = (p.getY(i) + p.getY(i+1) + p.getY(i+2)) / 3;
    const cz = (p.getZ(i) + p.getZ(i+1) + p.getZ(i+2)) / 3;
    if (cz > R * 0.38 && cy < R * 0.33) continue;      // الوش مكشوف
    for (let k = 0; k < 3; k++){
      pos.push(p.getX(i+k), p.getY(i+k), p.getZ(i+k));
      nor.push(n.getX(i+k), n.getY(i+k), n.getZ(i+k));
      uvs.push(uv.getX(i+k), uv.getY(i+k));
    }
  }
  // حدّ الشعر مكسر: نزّل/طلّع الريموت حسب الزاوية
  const tmp = new THREE.Vector3();
  for (let i = 0; i < pos.length; i += 3){
    tmp.set(pos[i], pos[i+1], pos[i+2]);
    const phi = Math.atan2(tmp.z, tmp.x);
    const lower = 1 - Math.min(1, Math.max(0, (tmp.y / R + 0.15) / 0.9));
    const wob = (Math.sin(phi * 6.0) * 0.030 + Math.sin(phi * 11.0 + 1.3) * 0.018) * R;
    pos[i+1] += wob * lower;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.dispose();
  out.computeVertexNormals();
  return out;
};

/* ---------- الشعر: غطا + غرّة + خصلات، كل ستايل ليه سيلويت مختلف ---------- */
Q.buildHair = function(B, bones, mats, c){
  const CY = 0.100, R = 0.150;
  const style = c.hairStyle || 'short';
  const capMat = 'hair';
  if (style !== 'scarf' && style !== 'turban'){
    // غطا الراس
    B.add('head', Q.hairCapGeo(R, Math.PI * 0.56), capMat, Q.geo.m(0, CY, -0.004));
    // كتلة ورا الراس
    B.add('head', Q.geo.ball(0.126, 10, 8), capMat, Q.geo.m(0, CY - 0.004, -0.034, 0, 0, 0, 1.0, 0.94, 0.80));
  }
  // غرّة: خصلات على الجبهة بتخفي حرف الغطا
  const fringe = [
    [-0.116, 0.140, 0.100, 0.40, -0.52],
    [-0.086, 0.156, 0.132, 0.26, -0.30],
    [-0.046, 0.164, 0.096, 0.14, -0.10],
    [-0.004, 0.168, 0.140, 0.02, 0.02],
    [ 0.040, 0.164, 0.104, -0.12, 0.14],
    [ 0.082, 0.156, 0.134, -0.26, 0.34],
    [ 0.114, 0.142, 0.092, -0.40, 0.54]
  ];
  if (style !== 'scarf' && style !== 'turban'){
    fringe.forEach((f, i) => {
      const h = style === 'spiky' ? f[2] * 1.25 : f[2];
      B.add('head', Q.geo.strand(0.026, 0.010, h, 5), capMat,
        Q.geo.m(f[0], f[1] - h * 0.5, 0.094 - Math.abs(f[0]) * 0.22 + (i % 2 ? -0.012 : 0.010),
                0.26, f[3], f[4]));
    });
  }
  // خصلات جنب الوش
  if (style !== 'scarf' && style !== 'turban'){
    [-1, 1].forEach(s => {
      const len = (style === 'long' || style === 'ponytail') ? 0.24 : 0.15;
      B.add('head', Q.geo.strand(0.030, 0.012, len, 5), capMat,
        Q.geo.m(s * 0.124, CY + 0.048 - len * 0.5, 0.048, 0.06, s * 0.34, s * 0.10));
    });
  }
  if (style === 'long'){
    // كتلة شعر طويل لتحت الكتاف
    B.add('head', Q.geo.cyl(0.132, 0.108, 0.40, 9), capMat,
      Q.geo.m(0, CY - 0.21, -0.052, 0.05, 0, 0, 1.0, 1, 0.62));
  }
  if (style === 'ponytail'){
    // ديل حصان عالي
    B.add('head', Q.geo.cyl(0.030, 0.012, 0.30, 6), capMat,
      Q.geo.m(0, CY + 0.075, -0.155, -0.75, 0, 0));
    B.add('head', Q.geo.cyl(0.040, 0.040, 0.030, 6), 'sash',
      Q.geo.m(0, CY + 0.115, -0.095, 0.5, 0, 0));
    B.add('head', Q.geo.strand(0.028, 0.010, 0.22, 5), capMat,
      Q.geo.m(0.030, CY + 0.010, -0.150, -1.05, 0, 0.25));
  }
  if (style === 'spiky'){
    // شعر شوك: بيوسّع السيلويت
    const spikes = [[0, 0.20, -0.02, -0.25, 0], [-0.09, 0.19, -0.03, -0.1, -0.5],
      [0.09, 0.19, -0.03, -0.1, 0.5], [-0.12, 0.15, 0.02, 0.2, -0.9], [0.12, 0.15, 0.02, 0.2, 0.9],
      [0, 0.16, -0.13, -0.9, 0], [-0.07, 0.17, -0.10, -0.7, -0.4], [0.07, 0.17, -0.10, -0.7, 0.4]];
    spikes.forEach(s => {
      B.add('head', Q.geo.cyl(0.026, 0.004, 0.12, 5), capMat,
        Q.geo.m(s[0], CY + s[1], s[2], s[3], 0, s[4]));
    });
  }
  if (style === 'scarf'){
    // طرحة: غطا واسع + طرف على الكتف
    B.add('head', Q.hairCapGeo(0.168, Math.PI * 0.66), 'sash',
      Q.geo.m(0, CY + 0.006, -0.006, 0, 0, 0, 1.02, 1.0, 1.0));
    B.add('head', Q.geo.cyl(0.150, 0.120, 0.34, 10), 'sash',
      Q.geo.m(0, CY - 0.20, -0.040, 0.04, 0, 0, 1.06, 1, 0.62));
    B.add('head', Q.geo.strand(0.040, 0.020, 0.20, 5), 'sash',
      Q.geo.m(-0.130, CY - 0.13, 0.055, 0.05, -0.30, 0.05));
    B.add('head', Q.geo.strand(0.030, 0.014, 0.16, 5), 'sash',
      Q.geo.m(0.132, CY - 0.10, 0.050, 0.05, 0.30, -0.05));
  }
  if (style === 'turban'){
    B.add('head', Q.geo.ball(0.168, 12, 9), 'sash', Q.geo.m(0, CY + 0.085, -0.006, 0, 0, 0, 1.0, 0.72, 1.0));
    B.add('head', Q.geo.cyl(0.163, 0.160, 0.052, 12), 'sash', Q.geo.m(0, CY + 0.036, -0.006, 0, 0, 0, 1.0, 1, 1.0));
    B.add('head', Q.geo.strand(0.036, 0.016, 0.16, 5), 'sash',
      Q.geo.m(0.02, CY - 0.02, -0.150, -0.55, 0, 0.1));
  }
  if (style !== 'scarf' && style !== 'turban'){
    [[-1, 0.10, 0.085], [-1, 0.02, 0.070], [1, 0.10, 0.085], [1, 0.02, 0.070]].forEach(t => {
      B.add('head', Q.geo.strand(0.020, 0.007, t[2], 4), capMat,
        Q.geo.m(t[0] * 0.126, CY + t[1] - t[2] * 0.5, 0.070, 0.10, t[0] * 0.55, t[0] * 0.22));
    });
  }
  if (c.headband){
    B.add('head', new THREE.CylinderGeometry(0.158, 0.158, 0.030, 14, 1, true), 'sash',
      Q.geo.m(0, CY + 0.052, -0.004));
    B.add('head', Q.geo.strand(0.020, 0.010, 0.14, 4), 'sash',
      Q.geo.m(0.115, CY + 0.010, -0.090, -0.9, 0, 0.5));
  }
  if (c.beard){
    B.add('head', Q.geo.ball(0.108, 10, 8), 'hair', Q.geo.m(0, CY - 0.135, 0.030, 0, 0, 0, 0.92, 0.92, 0.86));
    B.add('head', Q.geo.ball(0.048, 7, 6), 'hair', Q.geo.m(0, CY - 0.062, 0.118, 0, 0, 0, 1.3, 0.55, 0.6));
  }
};

/* ---------- الجسم: هيكل عظمي + تونيك + دراعات + رجلين ---------- */
Q.makeHuman = function(cfg){
  const c = Object.assign({
    robe: 0x2a2f52, robe2: 0x232748, sash: 0xc99a4b, hair: 0x1a1420, skin: 0xd8a878,
    iris: 0x4a3420, height: 1.0, build: 1.0, hairStyle: 'short', beard: false, headband: false,
    trim: 0x8a6a2a, pants: 0x24222e, outline: 0x0b0d16, emissive: 0x1a1e30, darkEyes: false
  }, cfg || {});
  const b = c.build || 1, s = c.height || 1;
  const root = new THREE.Group();
  root.scale.setScalar(s);

  const RIM = { rimStrength: 0.55, rimPower: 2.3, rimColor: 0xffe0b8 };
  const EM = c.emissive;
  const cm = (hex, extra) => Q.mat.toon(hex, Object.assign({ emissive: EM, emissiveIntensity: 1 }, RIM, extra || {}));
  const mats = {
    robe: cm(c.robe), robe2: cm(c.robe2), sash: cm(c.sash, { rimStrength: 0.6 }),
    skin: cm(c.skin, { emissive: 0x2a1f18, rimStrength: 0.55, rimPower: 2.6 }),
    hair: cm(c.hair, { emissive: 0x14101c, rimStrength: 0.5, rimPower: 2.8 }), dark: cm(c.pants),
    trim: cm(c.trim, { rimStrength: 1.4 }),
    eye: new THREE.MeshBasicMaterial({ map: Q.faceTex.eye(c.iris, c.darkEyes), alphaTest: 0.25,
      side: THREE.DoubleSide, depthWrite: true, color: 0xffffff })
  };
  const OL = Q.mat.outline(c.outline, 0.85);

  /* ----- العظام ----- */
  const HIP_Y = 0.94;
  const hips = new THREE.Group(); hips.position.y = HIP_Y; root.add(hips);
  const torso = new THREE.Group(); hips.add(torso);
  const head = new THREE.Group(); head.position.y = 0.575; torso.add(head);
  const armL = new THREE.Group(); armL.position.set(-0.186 * b, 0.446, 0); torso.add(armL);
  const armR = new THREE.Group(); armR.position.set(0.186 * b, 0.446, 0); torso.add(armR);
  const foreL = new THREE.Group(); foreL.position.y = -0.30; armL.add(foreL);
  const foreR = new THREE.Group(); foreR.position.y = -0.30; armR.add(foreR);
  const handL = new THREE.Group(); handL.position.y = -0.27; foreL.add(handL);
  const handR = new THREE.Group(); handR.position.y = -0.27; foreR.add(handR);
  const thighL = new THREE.Group(); thighL.position.set(-0.098 * b, 0, 0); hips.add(thighL);
  const thighR = new THREE.Group(); thighR.position.set(0.098 * b, 0, 0); hips.add(thighR);
  const shinL = new THREE.Group(); shinL.position.y = -0.45; thighL.add(shinL);
  const shinR = new THREE.Group(); shinR.position.y = -0.45; thighR.add(shinR);
  const footL = new THREE.Group(); footL.position.y = -0.43; shinL.add(footL);
  const footR = new THREE.Group(); footR.position.y = -0.43; shinR.add(footR);
  const bones = { hips, torso, head, armL, armR, foreL, foreR, handL, handR,
                  thighL, thighR, shinL, shinR, footL, footR };

  const B = new Q.Builder();
  const M = Q.geo.m;

  /* ----- التورسو ----- */
  B.add('torso', Q.geo.cyl(0.166 * b, 0.134 * b, 0.33, 9), 'robe', M(0, 0.305, 0, 0, 0, 0, 1.08, 1, 0.80));
  B.add('torso', Q.geo.cyl(0.136 * b, 0.144 * b, 0.26, 9), 'robe', M(0, 0.035, 0, 0, 0, 0, 1.04, 1, 0.82));
  B.add('torso', Q.geo.cyl(0.070 * b, 0.086 * b, 0.050, 9), 'sash', M(0, 0.448, 0, 0, 0, 0, 1.02, 1, 0.86));
  B.add('torso', Q.geo.box(0.040 * b, 0.30, 0.085), 'sash', M(0.044 * b, 0.290, 0.052, 0.06, 0, 0.40));
  B.add('torso', Q.geo.cyl(0.146 * b, 0.148 * b, 0.055, 9), 'sash', M(0, -0.03, 0, 0, 0, 0, 1.06, 1, 0.86));
  B.add('torso', Q.geo.cyl(0.040, 0.046, 0.15, 7), 'skin', M(0, 0.520, 0));

  /* ----- الحوض والتونيك ----- */
  B.add('hips', Q.geo.cyl(0.158 * b, 0.142 * b, 0.19, 9), 'robe', M(0, -0.03, 0, 0, 0, 0, 1.04, 1, 0.86));
  B.add('hips', Q.geo.cyl(0.180 * b, 0.226 * b, 0.30, 10, true), 'robe', M(0, -0.20, 0, 0, 0, 0, 1.04, 1, 0.86));
  B.add('hips', Q.geo.cyl(0.228 * b, 0.230 * b, 0.045, 10, true), 'trim', M(0, -0.345, 0, 0, 0, 0, 1.04, 1, 0.86));

  /* ----- الدراعات ----- */
  [-1, 1].forEach(sx => {
    const A = sx < 0 ? 'armL' : 'armR', F = sx < 0 ? 'foreL' : 'foreR', H = sx < 0 ? 'handL' : 'handR';
    B.add(A, Q.geo.ball(0.046 * b, 8, 6), 'robe', M(sx * 0.000, -0.004, 0, 0, 0, 0, 0.95, 1, 0.92));
    B.add(A, Q.geo.cyl(0.050 * b, 0.042 * b, 0.30, 7), 'robe', M(0, -0.152, 0));
    B.add(A, Q.geo.cyl(0.052 * b, 0.047 * b, 0.055, 7), 'robe', M(0, -0.272, 0));
    B.add(F, Q.geo.ball(0.042, 7, 6), 'skin', M(0, 0, 0));
    B.add(F, Q.geo.cyl(0.038, 0.030, 0.26, 7), 'skin', M(0, -0.135, 0));
    B.add(H, Q.geo.box(0.052, 0.075, 0.036), 'skin', M(0, -0.032, 0));
    B.add(H, Q.geo.ball(0.020, 6, 5), 'skin', M(sx * 0.030, -0.020, 0.012));
  });

  /* ----- الرجلين ----- */
  [-1, 1].forEach(sx => {
    const T = sx < 0 ? 'thighL' : 'thighR', S = sx < 0 ? 'shinL' : 'shinR', F = sx < 0 ? 'footL' : 'footR';
    B.add(T, Q.geo.cyl(0.074 * b, 0.058 * b, 0.45, 7), 'dark', M(0, -0.225, 0));
    B.add(S, Q.geo.ball(0.056, 7, 6), 'dark', M(0, 0, 0));
    B.add(S, Q.geo.cyl(0.055 * b, 0.042 * b, 0.43, 7), 'dark', M(0, -0.215, 0));
    B.add(F, Q.geo.box(0.088 * b, 0.072, 0.20), 'trim', M(0, -0.026, 0.046));
  });

  /* ----- الراس والشعر ----- */
  const face = Q.buildHead(B, bones, mats, c);
  Q.buildHair(B, bones, mats, c);

  B.build(bones, mats, OL);

  /* ----- العصاية ----- */
  const wand = new THREE.Group();
  wand.position.set(0, -0.045, 0.01);
  const wstick = new THREE.Mesh(Q.geo.cyl(0.011, 0.015, 0.40, 5), mats.trim);
  wstick.position.set(0, -0.10, 0.05); wstick.rotation.x = 0.32;
  wand.add(wstick);
  const wtipMat = Q.mat.basic(0xffd9a0, { opacity: 0.0 });
  const wtip = new THREE.Mesh(Q.geo.ball(0.034, 8, 6), wtipMat);
  wtip.position.set(0, -0.24, 0.145);
  wand.add(wtip);
  handR.add(wand);

  /* ----- ظل ----- */
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95),
    new THREE.MeshBasicMaterial({ map: Q.shadowTex, transparent: true, depthWrite: false, opacity: 0.72 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.022;
  root.add(shadow);

  const rig = {
    root, hips, torso, head, bones, mats,
    armL: { g: armL, fore: foreL, hand: handL }, armR: { g: armR, fore: foreR, hand: handR },
    legL: { g: thighL, shin: shinL, foot: footL }, legR: { g: thighR, shin: shinR, foot: footR },
    wand, wtip, wtipMat, shadow, face,
    cfg: c, height: 1.78 * s, HIP_Y,
    _p: { phase: Math.random(), castT: 0, talkT: 0, blink: 0, blinkT: 1.5 + Math.random() * 3,
          mood: 'neutral', t: 0, drop: 0, yaw: 0 }
  };
  rig.animate = (dt, st) => Q.animateHuman(rig, dt, st || {});
  rig.setMood = (m) => Q.setMood(rig, m);
  rig.resetCast = () => { rig._castT = 0; };
  rig.makeTag = (text) => Q.makeTag(rig, text);
  return rig;
};

/* ---------- اسم فوق الراس ---------- */
Q.makeTag = function(rig, text){
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 64;
  const g = cv.getContext('2d');
  g.font = '600 30px "Noto Naskh Arabic", serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 7; g.strokeStyle = 'rgba(4,6,12,.9)';
  g.strokeText(text, 128, 33);
  g.fillStyle = '#ffe9be';
  g.fillText(text, 128, 33);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  const sm = new THREE.SpriteMaterial({ map: t, transparent: true, opacity: 0, depthTest: false, fog: false });
  const tag = new THREE.Sprite(sm);
  tag.scale.set(1.1, 0.28, 1);
  tag.position.set(0, 2.02, 0);
  tag.renderOrder = 10;
  rig.root.add(tag);
  rig.tag = tag;
  return tag;
};

/* ---------- المزاج ---------- */
Q.setMood = function(rig, m){
  if (!rig._p) return;
  const p = rig._p;
  if (p.mood === m) return;
  p.mood = m;
  const f = rig.face;
  if (f && f.mouthMat){
    f.mouthMat.map = Q.faceTex.mouth(m === 'happy' ? 'smile' : (m === 'worried' || m === 'angry') ? 'frown' : 'neutral');
  }
};

/* ---------- الحركة: مشي وعدو بقدم بتثبت على الأرض + وقوف + سحر ---------- */
Q.animateHuman = function(rig, dt, st){
  const p = rig._p;
  if (!p || p.drop == null) return;
  const s = rig.cfg.height || 1, b = rig.cfg.build || 1;
  const v = st.speed || 0;
  const running = !!st.running;
  const airborne = !!st.airborne;
  p.t += dt;
  const k = 1 - Math.pow(0.0015, dt);

  const a = 0.45, bb = 0.43, L = a + bb;          // طول الفخذ والساق
  const ankleY = 0.06;
  const D = Math.max(0.14, Math.min(running ? 0.98 : 0.66, v * 0.30));
  const stanceFrac = running ? 0.44 : 0.58;
  const stanceTime = D / Math.max(v, 0.35);
  const T = Math.max(0.30, Math.min(1.15, stanceTime / stanceFrac));
  const moving = v > 0.06 && !airborne;

  if (moving) p.phase = (p.phase + dt / T) % 1;
  else p.phase = (p.phase + dt * 0.55) % 1;

  // أهداف الأقدام في مستوى الحوض
  function footTarget(u){
    u = ((u % 1) + 1) % 1;
    if (!moving) return { z: 0, lift: 0 };
    if (u < stanceFrac){
      const t = u / stanceFrac;
      return { z: D * 0.5 - t * D, lift: 0 };
    }
    const t = (u - stanceFrac) / (1 - stanceFrac);
    const e = t * t * (3 - 2 * t);
    const lift = (running ? 0.20 : 0.12) * Math.sin(Math.PI * t);
    return { z: -D * 0.5 + e * D, lift: lift };
  }
  const fL = footTarget(p.phase), fR = footTarget(p.phase + 0.5);

  // نزول الحوض: لازم الرجل توصل الأرض من غير ما تتكسر
  let dzMax = Math.max(Math.abs(fL.z), Math.abs(fR.z));
  const reach = Math.sqrt(Math.max(0.0001, (L * 0.985) * (L * 0.985) - dzMax * dzMax));
  const wantDrop = Math.max(0, 0.88 - reach) + (running ? 0.025 : 0) + (moving ? 0 : 0.004 * Math.sin(p.t * 1.7));
  p.drop += (wantDrop - p.drop) * Math.min(1, dt * 9);
  rig.hips.position.y = rig.HIP_Y - p.drop;

  function solveLeg(leg, tgt, air){
    const groundY = -(rig.HIP_Y - p.drop) + ankleY;
    let ty = groundY + tgt.lift, tz = tgt.z;
    let d = Math.hypot(ty, tz);
    const maxD = L * 0.995, minD = 0.22;
    if (d > maxD){ ty *= maxD / d; tz *= maxD / d; d = maxD; }
    if (d < minD){ ty *= minD / d; tz *= minD / d; d = minD; }
    const theta = Math.atan2(tz, -ty);
    const beta = Math.acos(Math.max(-1, Math.min(1, (a * a + d * d - bb * bb) / (2 * a * d))));
    const gamma = Math.acos(Math.max(-1, Math.min(1, (a * a + bb * bb - d * d) / (2 * a * bb))));
    let thighX = -(theta - beta);
    let shinX = Math.PI - gamma;
    let footX = -(thighX + shinX);
    if (air){
      thighX = -0.55; shinX = 0.95; footX = -0.35;
    }
    const kk = air ? Math.min(1, dt * 12) : k;
    leg.g.rotation.x += (thighX - leg.g.rotation.x) * kk;
    leg.shin.rotation.x += (shinX - leg.shin.rotation.x) * kk;
    leg.foot.rotation.x += (footX - leg.foot.rotation.x) * kk;
    // لف خفيف للرجل للخارج
    leg.g.rotation.z = (leg === rig.legL ? 1 : -1) * 0.02;
  }
  solveLeg(rig.legL, fL, airborne);
  solveLeg(rig.legR, fR, airborne);

  // الدراعات
  const amp = moving ? Math.min(1, v / 2.2) : 0;
  const swing = Math.cos(p.phase * Math.PI * 2) * amp * (running ? 0.85 : 0.52);
  p.castT += ((st.casting ? 1 : 0) - p.castT) * Math.min(1, dt * (st.casting ? 7 : 5));
  const ct = p.castT;
  const idleSway = Math.sin(p.t * 1.25) * 0.035;
  let axL = swing + idleSway * (1 - amp);
  let axR = -swing - idleSway * (1 - amp);
  if (airborne){ axL = -0.85; axR = -0.85; }
  axR = axR * (1 - ct) - 1.45 * ct;
  axL = axL * (1 - ct) - 0.35 * ct;
  rig.armL.g.rotation.x += (axL - rig.armL.g.rotation.x) * k;
  rig.armR.g.rotation.x += (axR - rig.armR.g.rotation.x) * k;
  const bendBase = running ? 0.95 : 0.16;
  rig.armL.fore.rotation.x += ((-(bendBase + 0.22 * Math.max(0, axL)) * (1 - ct) - 0.5 * ct) - rig.armL.fore.rotation.x) * k;
  rig.armR.fore.rotation.x += ((-(bendBase + 0.22 * Math.max(0, axR)) * (1 - ct) - 0.55 * ct) - rig.armR.fore.rotation.x) * k;
  rig.armL.g.rotation.z += ((0.10 + (airborne ? 0.5 : 0) + ct * 0.35) - rig.armL.g.rotation.z) * k;
  rig.armR.g.rotation.z += ((-0.10 - (airborne ? 0.5 : 0) - ct * 0.30) - rig.armR.g.rotation.z) * k;

  // جسم
  const lean = (running ? 0.16 : 0.05 * amp) + ct * 0.10;
  rig.torso.rotation.x += (lean - rig.torso.rotation.x) * k;
  rig.torso.rotation.y += ((ct * -0.22 + (moving ? Math.sin(p.phase * Math.PI * 2) * 0.05 : 0)) - rig.torso.rotation.y) * k;
  rig.torso.rotation.z += ((moving ? Math.sin(p.phase * Math.PI * 2) * 0.02 : Math.sin(p.t * 0.6) * 0.012) - rig.torso.rotation.z) * k;

  // كلام
  if (st.talking) p.talkT += dt;
  const nod = st.talking ? Math.sin(p.talkT * 3.6) * 0.055 : 0;
  const lookY = st.lookYaw != null ? st.lookYaw : 0;
  rig.head.rotation.x += ((nod - lean * 0.55) - rig.head.rotation.x) * k;
  rig.head.rotation.y += (lookY - rig.head.rotation.y) * Math.min(1, dt * 4);

  // فم بيتكلم
  const f = rig.face;
  if (f && f.mouthMat){
    const moodKey = p.mood === 'happy' ? 'smile' : (p.mood === 'worried' || p.mood === 'angry') ? 'frown' : 'neutral';
    const want = st.talking ? (Math.sin(p.talkT * 15) > 0.1 ? 'open' : moodKey) : moodKey;
    const tex = Q.faceTex.mouth(want);
    if (f.mouthMat.map !== tex) f.mouthMat.map = tex;
  }
  // رمش
  p.blinkT -= dt;
  if (p.blinkT <= 0){ p.blink = 1; p.blinkT = 2.2 + Math.random() * 3.4; }
  if (p.blink > 0){
    p.blink = Math.max(0, p.blink - dt * 9);
    if (f.eyes && !f.eyes.userData.blink){
      f.eyes.userData.blink = true;
      f.eyes.material.map = Q.faceTex.eye(rig.cfg.iris, rig.cfg.darkEyes, true);
    }
  } else if (f.eyes && f.eyes.userData.blink){
    f.eyes.userData.blink = false;
    f.eyes.material.map = Q.faceTex.eye(rig.cfg.iris, rig.cfg.darkEyes, false);
  }

  // حواجب حسب المزاج
  const mz = p.mood;
  const bz = mz === 'angry' ? 0.34 : mz === 'worried' ? -0.20 : mz === 'happy' ? 0.14 : 0.05;
  const by = mz === 'happy' ? 0.008 : mz === 'angry' ? -0.006 : 0;
  f.browL.rotation.z += (-bz - f.browL.rotation.z) * k;
  f.browR.rotation.z += (bz - f.browR.rotation.z) * k;
  f.browL.position.y += ((0.182 + by) - f.browL.position.y) * k;
  f.browR.position.y += ((0.182 + by) - f.browR.position.y) * k;

  // نور العصاية
  rig.wtipMat.opacity = ct * 0.95;
  rig.wtip.scale.setScalar(1 + ct * 0.6);

  // ظل
  if (rig.shadow){
    const sc = 1 - Math.min(0.5, Math.max(0, (st.airY || 0)) * 0.35);
    rig.shadow.scale.setScalar(sc);
    rig.shadow.material.opacity = 0.72 * sc;
  }
  if (rig.tag){
    const dd = st.camDist != null ? st.camDist : 6;
    const op = THREE.MathUtils.clamp((9 - dd) / 4, 0, 0.92);
    rig.tag.material.opacity = op;
    rig.tag.visible = !rig.tagHidden && op > 0.02;
  }
};

/* ================= طاقم «قنديل» ================= */
Q.castDefs = {
  hero:  { robe: 0x4d5ac0, robe2: 0x3d489c, sash: 0xe0b05e, hair: 0x3b2f52, iris: 0x6a4a26,
           skin: 0xd8a878, hairStyle: 'short', height: 1.0, build: 1.0, pants: 0x2a2a3e, trim: 0x6a4a2a },
  nour:  { robe: 0x2f9c8c, robe2: 0x26847a, sash: 0xf0c86e, hair: 0x3a2233, iris: 0x3f6a2a,
           skin: 0xd9ab84, hairStyle: 'ponytail', height: 0.95, build: 0.92, pants: 0x2b4a48, trim: 0xe0b05e },
  seif:  { robe: 0xb87a44, robe2: 0x9c6636, sash: 0x6a4a26, hair: 0x2a1c12, iris: 0x3a2a18,
           skin: 0x8a5a3a, hairStyle: 'short', headband: true, height: 1.02, build: 1.10,
           pants: 0x4a3524, trim: 0x8a5a30, darkEyes: true },
  hosam: { robe: 0xb83a5c, robe2: 0x9a2e4c, sash: 0xf0c86e, hair: 0x2a1c30, iris: 0x2a2a3a,
           skin: 0xd5a37c, hairStyle: 'spiky', height: 1.06, build: 1.05, pants: 0x3a1e2a, trim: 0xe8bd72 },
  hamed: { robe: 0xf6efdc, robe2: 0xe8dcc2, sash: 0x8a6a34, hair: 0xe6dfd0, iris: 0x4a4a3a,
           skin: 0xc99a72, hairStyle: 'turban', beard: true, height: 1.03, build: 1.06,
           pants: 0xcfc3a8, trim: 0x9a7a3a },
  hanem: { robe: 0x6a3f66, robe2: 0x563352, sash: 0xd09a42, hair: 0x2e2020, iris: 0x3a2a1a,
           skin: 0xc99a72, hairStyle: 'scarf', height: 0.88, build: 1.18, pants: 0x4a2a48, trim: 0x8a3a44 }
};
