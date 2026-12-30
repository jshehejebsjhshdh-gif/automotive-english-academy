/* ===== قنديل ٣D — الأساس: ألوان، خامات مرسومة بالكود، إضاءة، سماء ===== */
const Q = {};

/* ---------- لوحة الألوان: نحاس وليل ---------- */
Q.pal = {
  indigo:0x232a4a, night:0x0b1020, stone:0x8d8172, stoneDark:0x5f564a,
  plaster:0xb59a70, wood:0x3b2418, woodLight:0x6b4a2b, brass:0xa9772f,
  gold:0xe8bd72, teal:0x1f5a55, maroon:0x6b2438, cream:0xe6dcc4,
  rug:0x5a1f24, water:0x1d4a52, leaf:0x3f5a34
};

/* ---------- خامات مولّدة على كانفس (مفيش صور محمّلة) ---------- */
Q.tex = {};
(function makeTextures(){
  function tex(size, draw, rx, ry){
    const c = document.createElement('canvas');
    c.width = c.height = size;
    const g = c.getContext('2d');
    draw(g, size);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx || 1, ry || 1);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }
  function noise(g, s, n, alpha, light){
    for (let i = 0; i < n; i++){
      const x = Math.random()*s, y = Math.random()*s, r = Math.random()*s*0.02+0.4;
      g.fillStyle = 'rgba(' + (light?255:0) + ',' + (light?250:0) + ',' + (light?235:0) + ',' + (Math.random()*alpha).toFixed(3) + ')';
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
  }

  // أرضية حجرية: بلاطات كبيرة
  Q.tex.stone = tex(512, (g, s) => {
    g.fillStyle = '#b8ada0'; g.fillRect(0, 0, s, s);
    const n = 4, cell = s/n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++){
      const v = 0.82 + Math.random()*0.3;
      g.fillStyle = 'rgb(' + Math.round(196*v) + ',' + Math.round(186*v) + ',' + Math.round(172*v) + ')';
      g.fillRect(x*cell+2, y*cell+2, cell-4, cell-4);
    }
    g.strokeStyle = 'rgba(40,34,28,.55)'; g.lineWidth = 3;
    for (let i = 0; i <= n; i++){
      g.beginPath(); g.moveTo(i*cell, 0); g.lineTo(i*cell, s); g.stroke();
      g.beginPath(); g.moveTo(0, i*cell); g.lineTo(s, i*cell); g.stroke();
    }
    noise(g, s, 2600, 0.16, true); noise(g, s, 1800, 0.2, false);
  }, 8, 8);

  // جبس/حجر الجدران
  Q.tex.plaster = tex(512, (g, s) => {
    g.fillStyle = '#ddcaa8'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 60; i++){
      g.fillStyle = 'rgba(' + (190 + Math.random()*55) + ',' + (170 + Math.random()*55) + ',' + (140 + Math.random()*45) + ',.16)';
      g.beginPath(); g.arc(Math.random()*s, Math.random()*s, 20 + Math.random()*70, 0, 7); g.fill();
    }
    noise(g, s, 3000, 0.14, true); noise(g, s, 2200, 0.18, false);
    g.strokeStyle = 'rgba(70,56,40,.22)'; g.lineWidth = 1.5;
    for (let i = 0; i < 7; i++){
      g.beginPath();
      let x = Math.random()*s, y = Math.random()*s;
      g.moveTo(x, y);
      for (let k = 0; k < 5; k++){ x += (Math.random()-0.5)*70; y += Math.random()*50; g.lineTo(x, y); }
      g.stroke();
    }
  }, 3, 2);

  // خشب
  Q.tex.wood = tex(256, (g, s) => {
    g.fillStyle = '#3a2418'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i++){
      g.strokeStyle = 'rgba(' + (90 + Math.random()*60) + ',' + (58 + Math.random()*35) + ',' + (34 + Math.random()*22) + ',' + (0.1 + Math.random()*0.35) + ')';
      g.lineWidth = 0.7 + Math.random()*2.4;
      const y = Math.random()*s;
      g.beginPath(); g.moveTo(0, y);
      for (let x = 0; x <= s; x += 16) g.lineTo(x, y + Math.sin(x*0.05 + i)*2.2);
      g.stroke();
    }
    noise(g, s, 900, 0.12, false);
  }, 2, 2);

  // سجادة
  Q.tex.rug = tex(256, (g, s) => {
    g.fillStyle = '#5a1f24'; g.fillRect(0, 0, s, s);
    g.strokeStyle = '#c9a05a'; g.lineWidth = 6; g.strokeRect(10, 10, s-20, s-20);
    g.strokeStyle = '#8a3a3a'; g.lineWidth = 3; g.strokeRect(20, 20, s-40, s-40);
    g.fillStyle = 'rgba(201,160,90,.75)';
    for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++){
      const cx = 40 + i*44, cy = 40 + j*44;
      g.beginPath();
      g.moveTo(cx, cy-11); g.lineTo(cx+11, cy); g.lineTo(cx, cy+11); g.lineTo(cx-11, cy);
      g.closePath(); g.fill();
    }
    noise(g, s, 1200, 0.16, false);
  }, 1, 1);

  // بلاط القاعة: نجمة ثمانية
  Q.tex.tile = tex(256, (g, s) => {
    g.fillStyle = '#2c3a63'; g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(240,205,140,.7)'; g.lineWidth = 2;
    const step = s/2;
    for (let x = 0; x < 2; x++) for (let y = 0; y < 2; y++){
      const cx = step/2 + x*step, cy = step/2 + y*step, R = step*0.42;
      g.fillStyle = (x + y) % 2 ? '#2f7a70' : '#3a4a80';
      g.beginPath();
      for (let k = 0; k < 16; k++){
        const a = k/16*Math.PI*2, r = k % 2 ? R*0.52 : R;
        const px = cx + Math.cos(a)*r, py = cy + Math.sin(a)*r;
        k ? g.lineTo(px, py) : g.moveTo(px, py);
      }
      g.closePath(); g.fill(); g.stroke();
    }
    noise(g, s, 900, 0.12, true);
  }, 6, 6);

  // ماء
  Q.tex.water = tex(256, (g, s) => {
    g.fillStyle = '#123c44'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 90; i++){
      g.strokeStyle = 'rgba(' + (110 + Math.random()*80) + ',' + (190 + Math.random()*60) + ',' + (190 + Math.random()*60) + ',' + (0.05 + Math.random()*0.18) + ')';
      g.lineWidth = 0.8 + Math.random()*1.6;
      const y = Math.random()*s;
      g.beginPath();
      for (let x = 0; x <= s; x += 12) g.lineTo(x, y + Math.sin(x*0.06 + i*1.7)*4);
      g.stroke();
    }
  }, 3, 3);

  // ورق/بردية
  Q.tex.paper = tex(128, (g, s) => {
    g.fillStyle = '#d8c8a4'; g.fillRect(0, 0, s, s);
    noise(g, s, 700, 0.2, false);
  }, 1, 1);


  // شريط نقش محفور (زخرفة إسلامية بإحساس بارز)
  Q.tex.carve = tex(512, (g, s) => {
    g.fillStyle = '#c9ae82'; g.fillRect(0, 0, s, s);
    const gold = 'rgba(246,224,182,.85)', dark = 'rgba(96,72,44,.55)';
    function star(cx, cy, R, col, off){
      g.strokeStyle = col; g.lineWidth = 5; g.beginPath();
      for (let k = 0; k < 16; k++){
        const a = k/16*Math.PI*2, r = k % 2 ? R*0.5 : R;
        const x = cx + Math.cos(a)*r + (off||0), y = cy + Math.sin(a)*r + (off||0);
        k ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.closePath(); g.stroke();
    }
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++){
      const cx = s*0.25 + i*s*0.5, cy = s*0.25 + j*s*0.5;
      star(cx, cy, s*0.19, dark, 2);       // ظل
      star(cx, cy, s*0.19, gold, -1);      // ضوء
      star(cx, cy, s*0.10, gold, 0);
      g.strokeStyle = dark; g.lineWidth = 3;
      g.strokeRect(cx - s*0.235, cy - s*0.235, s*0.47, s*0.47);
      g.strokeStyle = gold; g.lineWidth = 2;
      g.strokeRect(cx - s*0.235, cy - s*0.235, s*0.47, s*0.47);
    }
    noise(g, s, 900, 0.12, false);
  }, 1, 1);

  // سحاب ناعم
  Q.tex.cloud = tex(512, (g, s) => {
    g.clearRect(0, 0, s, s);
    for (let i = 0; i < 46; i++){
      const x = Math.random()*s, y = Math.random()*s;
      const r = 26 + Math.random()*80;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      const a = 0.10 + Math.random()*0.22;
      gr.addColorStop(0, 'rgba(255,255,255,' + a.toFixed(3) + ')');
      gr.addColorStop(0.55, 'rgba(255,255,255,' + (a*0.45).toFixed(3) + ')');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    // الحواف تختفي عشان مفيش خط حاد في السما
    g.globalCompositeOperation = 'destination-in';
    const fade = g.createRadialGradient(s/2, s/2, s*0.12, s/2, s/2, s*0.5);
    fade.addColorStop(0, 'rgba(0,0,0,1)');
    fade.addColorStop(0.72, 'rgba(0,0,0,.85)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fade; g.fillRect(0, 0, s, s);
    g.globalCompositeOperation = 'source-over';
  }, 1, 1);

  // بقعة ضوء ناعمة (للجزيئات)
  Q.tex.glow = tex(128, (g, s) => {
    const gr = g.createRadialGradient(s/2, s/2, 0, s/2, s/2, s/2);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.35, 'rgba(255,235,200,.65)');
    gr.addColorStop(1, 'rgba(255,200,120,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
  }, 1, 1);
})();

/* ---------- تظليل الأنمي: تدرّج مسطّح + نور حافّة ---------- */
Q.rim = {
  uRimColor:   { value: new THREE.Color(0xffd9a0) },
  uRimPower:   { value: 2.2 },
  uRimStrength:{ value: 0.72 }
};

Q.gradient = (function(){
  const data = new Uint8Array([152, 152, 152, 255,  192, 192, 192, 255,  226, 226, 226, 255,  255, 255, 255, 255]);
  const t = new THREE.DataTexture(data, 4, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
})();

Q.mat = {
  toon(hex, opts){
    opts = opts || {};
    const m = new THREE.MeshToonMaterial({
      color: hex,
      gradientMap: Q.gradient,
      map: opts.map || null,
      vertexColors: !!opts.vertexColors,
      emissive: opts.emissive != null ? opts.emissive : 0x000000,
      emissiveIntensity: opts.emissiveIntensity != null ? opts.emissiveIntensity : 1,
      transparent: !!opts.transparent,
      opacity: opts.opacity != null ? opts.opacity : 1,
      side: opts.side || THREE.FrontSide,
      depthWrite: opts.depthWrite !== false
    });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uRimColor = opts.rimColor != null ? { value: new THREE.Color(opts.rimColor) } : Q.rim.uRimColor;
      shader.uniforms.uRimPower = opts.rimPower != null ? { value: opts.rimPower } : Q.rim.uRimPower;
      shader.uniforms.uRimStrength = opts.rimStrength != null ? { value: opts.rimStrength } : Q.rim.uRimStrength;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vRimN;\nvarying vec3 vRimV;')
        .replace('#include <project_vertex>', '#include <project_vertex>\n\tvRimV = -mvPosition.xyz;\n\tvRimN = normalize(transformedNormal);');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vRimN;\nvarying vec3 vRimV;\nuniform vec3 uRimColor;\nuniform float uRimPower;\nuniform float uRimStrength;')
        .replace('#include <opaque_fragment>',
          'float rimF = pow(1.0 - clamp(dot(normalize(vRimN), normalize(vRimV)), 0.0, 1.0), uRimPower);\n' +
          'outgoingLight += uRimColor * rimF * uRimStrength;\n#include <opaque_fragment>');
    };
    return m;
  },
  basic(hex, opts){
    opts = opts || {};
    return new THREE.MeshBasicMaterial({
      color: hex, transparent: opts.transparent !== false, opacity: opts.opacity != null ? opts.opacity : 1,
      blending: opts.blending || THREE.AdditiveBlending, depthWrite: false, side: opts.side || THREE.FrontSide,
      map: opts.map || null, fog: false
    });
  },
  // الخط الخارجي: هيكل مقلوب مكبّر
  outline(color, width){
    return new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Color(color || 0x0a0c14) }, uW: { value: width || 0.022 } },
      vertexShader: `
        uniform float uW;
        void main(){
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vec3 n = normalize(normalMatrix * normal);
          float d = clamp(-mv.z, 0.6, 34.0);
          mv.xyz += n * uW * d * 0.0038;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `uniform vec3 uColor; void main(){ gl_FragColor = vec4(uColor, 1.0); }`,
      side: THREE.BackSide
    });
  }
};

/* ---------- تصادم: صناديق ثابتة في المستوى الأفقي ---------- */
Q.colliders = [];
Q.addCollider = function(minX, minZ, maxX, maxZ){ Q.colliders.push({ minX, minZ, maxX, maxZ }); };

Q.box = function(parent, w, h, d, mat, x, y, z, ry){
  const geo = new THREE.BoxGeometry(w, h, d);
  // تكرار الخامة على قد الحجم (بدل ما تتمدد)
  const uv = geo.attributes.uv;
  const scale = 1/2.6;
  for (let f = 0; f < 6; f++){
    let su, sv;
    if (f < 2){ su = d; sv = h; }
    else if (f < 4){ su = w; sv = d; }
    else { su = w; sv = h; }
    for (let i = 0; i < 4; i++){
      const idx = f*4 + i;
      uv.setXY(idx, uv.getX(idx) * su * scale, uv.getY(idx) * sv * scale);
    }
  }
  uv.needsUpdate = true;
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (ry) m.rotation.y = ry;
  parent.add(m);
  return m;
};

/* حيطة على محور Z (ثابتة x) مع فتحات */
Q.wallX = function(parent, x, z1, z2, h, t, mat, openings){
  const segs = Q.splitSegments(z1, z2, openings || [], h);
  segs.forEach(s => {
    if (s.len <= 0.001 || s.y1 - s.y0 <= 0.001) return;
    Q.box(parent, t, s.y1 - s.y0, s.len, mat, x, (s.y0 + s.y1)/2, (s.a + s.b)/2);
    if (!s.lintel) Q.addCollider(x - t/2, s.a, x + t/2, s.b);
  });
};
/* حيطة على محور X (ثابتة z) */
Q.wallZ = function(parent, z, x1, x2, h, t, mat, openings){
  const segs = Q.splitSegments(x1, x2, openings || [], h);
  segs.forEach(s => {
    if (s.len <= 0.001 || s.y1 - s.y0 <= 0.001) return;
    Q.box(parent, s.len, s.y1 - s.y0, t, mat, (s.a + s.b)/2, (s.y0 + s.y1)/2, z);
    if (!s.lintel) Q.addCollider(s.a, z - t/2, s.b, z + t/2);
  });
};

/* يقسّم حيطة لقطاعات حول الفتحات، ويعمل عتبة فوق كل فتحة */
Q.splitSegments = function(a, b, openings, h){
  const out = [];
  const ops = openings.slice().sort((p, q) => p.c - q.c);
  let cur = a;
  ops.forEach(o => {
    const oa = o.c - o.w/2, ob = o.c + o.w/2;
    if (oa > cur) out.push({ a: cur, b: oa, len: oa - cur, y0: 0, y1: h });
    if (o.lintel !== false && (o.h || h) < h - 0.01){
      out.push({ a: oa, b: ob, len: o.w, y0: o.h || h, y1: h, lintel: true });
    }
    cur = Math.max(cur, ob);
  });
  if (b > cur) out.push({ a: cur, b: b, len: b - cur, y0: 0, y1: h });
  return out;
};

/* ---------- السماء ---------- */
Q.makeSky = function(scene){
  const geo = new THREE.SphereGeometry(190, 24, 14);
  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTop: { value: new THREE.Color(0x0a1024) },
      uHorizon: { value: new THREE.Color(0x1a2440) },
      uSun: { value: new THREE.Vector3(0, 1, 0) },
      uSunColor: { value: new THREE.Color(0xffd9a0) },
      uSunPow: { value: 0.6 }
    },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      uniform vec3 uTop, uHorizon, uSunColor; uniform vec3 uSun; uniform float uSunPow;
      varying vec3 vDir;
      void main(){
        float h = clamp(vDir.y * 1.15 + 0.08, -1.0, 1.0);
        vec3 col = mix(uHorizon, uTop, pow(clamp(h, 0.0, 1.0), 0.75));
        if (h < 0.0) col = mix(uHorizon, uHorizon * 0.55, clamp(-h * 3.0, 0.0, 1.0));
        float sd = max(dot(normalize(vDir), normalize(uSun)), 0.0);
        col += uSunColor * pow(sd, 8.0) * uSunPow;
        col += uSunColor * pow(sd, 220.0) * 1.6;
        gl_FragColor = vec4(col, 1.0);
      }`,
    side: THREE.BackSide, depthWrite: false, fog: false
  });
  const sky = new THREE.Mesh(geo, mat);
  sky.frustumCulled = false;
  const group = new THREE.Group();
  scene.add(group);
  group.add(sky);

  // نجوم
  const N = 420;
  const pos = new Float32Array(N*3), sz = new Float32Array(N);
  for (let i = 0; i < N; i++){
    const u = Math.random()*Math.PI*2, v = Math.acos(Math.random()*0.92);
    const r = 175;
    pos[i*3] = Math.sin(v)*Math.cos(u)*r;
    pos[i*3+1] = Math.cos(v)*r + 6;
    pos[i*3+2] = Math.sin(v)*Math.sin(u)*r;
    sz[i] = 0.7 + Math.random()*1.7;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('size', new THREE.BufferAttribute(sz, 1));
  const starMat = new THREE.PointsMaterial({
    color: 0xfff3d0, size: 1.5, sizeAttenuation: false, transparent: true, opacity: 0,
    depthWrite: false, fog: false, map: Q.tex.glow, blending: THREE.AdditiveBlending
  });
  const stars = new THREE.Points(g, starMat);
  stars.frustumCulled = false;
  group.add(stars);

  // قرص القمر/الشمس
  const disc = new THREE.Mesh(new THREE.CircleGeometry(7, 24), Q.mat.basic(0xfff0cf, { opacity: 0.9, map: Q.tex.glow }));
  disc.frustumCulled = false;
  group.add(disc);
  const moon = new THREE.Mesh(new THREE.CircleGeometry(5.2, 24), Q.mat.basic(0xdfe8ff, { opacity: 0.85, map: Q.tex.glow }));
  moon.frustumCulled = false;
  group.add(moon);

  // سحاب: طبقتين بتلفّوا ببطء
  const cloudMat1 = new THREE.MeshBasicMaterial({
    map: Q.tex.cloud, transparent: true, opacity: 0.55, depthWrite: false,
    side: THREE.BackSide, blending: THREE.NormalBlending, fog: false, color: 0xffffff
  });
  const cloudMat2 = cloudMat1.clone();
  cloudMat2.opacity = 0.32;
  const cg = new THREE.SphereGeometry(168, 24, 12, 0, Math.PI*2, 0, Math.PI*0.56);
  const clouds1 = new THREE.Mesh(cg, cloudMat1);
  const clouds2 = new THREE.Mesh(cg, cloudMat2);
  clouds2.scale.setScalar(0.92);
  clouds2.position.y = 12;
  clouds1.frustumCulled = false; clouds2.frustumCulled = false;
  group.add(clouds1, clouds2);

  return { group, mesh: sky, mat, stars, starMat, disc, moon, clouds1, clouds2, cloudMat1, cloudMat2 };
};

/* ---------- جدول الوقت والليل ---------- */
Q.skyKeys = [
  { t: 0.0,  top:0x121c40, hor:0x2b3d70, sun:0x9fb8e8, sunI:0.26, hemiS:0x3a5088, hemiG:0x232e4a, hemiI:0.55, lamp:1.00, star:1.00 },
  { t: 4.6,  top:0x121c40, hor:0x2b3d70, sun:0x9fb8e8, sunI:0.26, hemiS:0x3a5088, hemiG:0x232e4a, hemiI:0.55, lamp:1.00, star:0.95 },
  { t: 6.1,  top:0x2b3a6e, hor:0xd08a5e, sun:0xffb070, sunI:0.55, hemiS:0x54648f, hemiG:0x3a3038, hemiI:0.58, lamp:0.55, star:0.18 },
  { t: 7.6,  top:0x5f8fc8, hor:0xe8cba4, sun:0xffd8a8, sunI:1.05, hemiS:0x9dc0e8, hemiG:0x6a5a46, hemiI:0.88, lamp:0.08, star:0.00 },
  { t: 11.5, top:0x4f92d4, hor:0xdceaf2, sun:0xfff6e2, sunI:1.35, hemiS:0xbcd8f2, hemiG:0x7a6a50, hemiI:1.05, lamp:0.00, star:0.00 },
  { t: 15.5, top:0x5f9ad0, hor:0xf0d2a4, sun:0xffe6bc, sunI:1.20, hemiS:0xc0d6ec, hemiG:0x7a6448, hemiI:0.95, lamp:0.05, star:0.00 },
  { t: 18.0, top:0x3a4a8c, hor:0xffa765, sun:0xffab5c, sunI:0.90, hemiS:0x7a86b8, hemiG:0x4a3f4e, hemiI:0.72, lamp:0.60, star:0.10 },
  { t: 19.6, top:0x1b2a5e, hor:0x7a5a7a, sun:0xd9a084, sunI:0.32, hemiS:0x3a4a7e, hemiG:0x222438, hemiI:0.50, lamp:0.95, star:0.62 },
  { t: 22.0, top:0x121c40, hor:0x2a3c6e, sun:0x9fb8e8, sunI:0.26, hemiS:0x3a5088, hemiG:0x232e4a, hemiI:0.55, lamp:1.00, star:1.00 },
  { t: 24.0, top:0x121c40, hor:0x2b3d70, sun:0x9fb8e8, sunI:0.26, hemiS:0x3a5088, hemiG:0x232e4a, hemiI:0.55, lamp:1.00, star:1.00 }
];

Q.skyAt = function(t){
  t = ((t % 24) + 24) % 24;
  const k = Q.skyKeys;
  let i = 0;
  while (i < k.length - 2 && k[i+1].t <= t) i++;
  const a = k[i], b = k[i+1];
  const f = THREE.MathUtils.clamp((t - a.t) / (b.t - a.t || 1), 0, 1);
  const lerpC = (x, y) => new THREE.Color(x).lerp(new THREE.Color(y), f);
  const lerpN = (x, y) => x + (y - x) * f;
  return {
    top: lerpC(a.top, b.top), hor: lerpC(a.hor, b.hor), sun: lerpC(a.sun, b.sun),
    sunI: lerpN(a.sunI, b.sunI), hemiS: lerpC(a.hemiS, b.hemiS), hemiG: lerpC(a.hemiG, b.hemiG),
    hemiI: lerpN(a.hemiI, b.hemiI), lamp: lerpN(a.lamp, b.lamp), star: lerpN(a.star, b.star)
  };
};

Q.clockLabel = function(t){
  t = ((t % 24) + 24) % 24;
  if (t < 5) return 'الليل';
  if (t < 6.6) return 'الفجر';
  if (t < 11) return 'الصبح';
  if (t < 15) return 'الظهر';
  if (t < 17.8) return 'العصر';
  if (t < 19.4) return 'المغرب';
  if (t < 22) return 'بالليل';
  return 'آخر الليل';
};

/* ---------- دمج الأشكال الثابتة: يقلل نداءات الرسم ---------- */
Q.mergeStatic = function(group){
  group.updateMatrixWorld(true);
  const buckets = new Map();
  const toRemove = [];
  group.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh) return;
    if (!o.material || o.material.transparent || o.material.isShaderMaterial) return;
    if (!o.geometry || !o.geometry.attributes || !o.geometry.attributes.uv) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(o.matrixWorld);
    const key = o.material.uuid;
    if (!buckets.has(key)) buckets.set(key, { mat: o.material, geos: [] });
    buckets.get(key).geos.push(g);
    toRemove.push(o);
  });
  toRemove.forEach(o => { if (o.parent) o.parent.remove(o); });
  let made = 0;
  buckets.forEach(({ mat, geos }) => {
    let total = 0;
    geos.forEach(g => { total += g.attributes.position.count; });
    if (total > 65000) return;          // نخليها زي ما هي لو كبيرة
    const pos = new Float32Array(total*3), nor = new Float32Array(total*3), uv = new Float32Array(total*2);
    let off = 0, offUv = 0;
    geos.forEach(g => {
      pos.set(g.attributes.position.array, off);
      if (g.attributes.normal) nor.set(g.attributes.normal.array, off);
      uv.set(g.attributes.uv.array, offUv);
      off += g.attributes.position.count * 3;
      offUv += g.attributes.position.count * 2;
      g.dispose();
    });
    const merged = new THREE.BufferGeometry();
    merged.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    merged.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    merged.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const m = new THREE.Mesh(merged, mat);
    m.frustumCulled = false;
    group.add(m);
    made++;
  });
  return made;
};
