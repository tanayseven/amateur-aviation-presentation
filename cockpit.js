/* 3D Cessna 182 Skylane cockpit for the cockpit slides: panel, radio stack, engine controls, pedestal, pedals and yokes.
   The layout follows a photograph of a 1961 Cessna 182D (Wikimedia Commons, Cessna_182D_Skylane_Cockpit.jpg). Positions are
   pixels in that photo at 1600 x 1060, converted by PX(x), PY(y): 47 pixels make one unit and (385, 297) is the origin.
   Dial faces are drawn on canvases; bezels, glass, needles, knobs, switches and avionics boxes are 3D parts.
   A small flight model (gentle climbing and descending turns) drives every instrument so the readings agree. */
const CK_PX = x => (x - 385)/47, CK_PY = y => (297 - y)/47;

// camera position, look-at target (the panel faces +z): photo pixel to look at, distance, sideways and upward shift of the camera
const ckView = (x, y, d, dx = 1.1, dy = .7) => [[CK_PX(x) + dx, CK_PY(y) + dy, d], [CK_PX(x), CK_PY(y), 0]];
const COCKPIT_VIEWS = {
  'ck-hero':  ckView(838, 590, 53, 2.5, 5),
  'ck-panel': ckView(385, 350, 17),
  'ck-asi':   ckView(253, 262, 6.8),
  'ck-ai':    ckView(380, 236, 6.4),
  'ck-alt':   ckView(510, 230, 6.4),
  'ck-tc':    ckView(267, 380, 6.4),
  'ck-hdg':   ckView(390, 358, 6.4),
  'ck-vsi':   ckView(520, 347, 6.4),
  'ck-eng':   ckView(935, 560, 18.5, 1.5, 2),
  'ck-ctl':   ckView(890, 850, 23, 1.5, 3),
  'ck-sw':    ckView(375, 605, 15.5, 1, 1.5),
  'ck-avn':   ckView(850, 370, 19),
};

function buildCockpit(T, aniso){
  const root = new T.Group();
  const D2R = Math.PI/180, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const FONT = 'Barlow, Arial, sans-serif', YEL = '#f3c94b';

  // ---------- canvas textures (static ones are redrawn once the web font has loaded)
  const SWX = [320, 360, 396, 432, 468, 504];                     // photo x of the pitot-heat and light switches
  const BRK = [397, 417, 437, 458, 481, 525, 547, 569, 591, 614, 637, 660, 682];   // photo x of the circuit breakers
  const redraws = [];
  const canvasTex = (w, h, draw, live) => {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    const g = cv.getContext('2d'), tex = new T.CanvasTexture(cv); tex.anisotropy = aniso || 1;
    const paint = (...a) => { g.clearRect(0, 0, w, h); draw(g, w, h, ...a); tex.needsUpdate = true; };
    paint(); if (!live) redraws.push(paint);
    return {tex, paint};
  };
  if (document.fonts && document.fonts.load) document.fonts.load(`600 40px Barlow`).then(() => redraws.forEach(f => f())).catch(() => {});

  // dial drawing in face units: radius 1 = face edge, angles in degrees clockwise from 12 o'clock
  const dial = (g, S) => {
    const C = S/2, RP = S/2*0.985;
    const P = (r, d) => [C + r*RP*Math.sin(d*D2R), C - r*RP*Math.cos(d*D2R)];
    return {C, RP, P,
      fill(col){ g.fillStyle = col; g.beginPath(); g.arc(C, C, RP, 0, 7); g.fill(); },
      tick(r0, r1, d, w, col = '#fff'){ const [x0, y0] = P(r0, d), [x1, y1] = P(r1, d);
        g.strokeStyle = col; g.lineWidth = w*RP; g.lineCap = 'butt'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); },
      arc(r, d0, d1, w, col){ g.strokeStyle = col; g.lineWidth = w*RP; g.lineCap = 'butt'; g.beginPath(); g.arc(C, C, r*RP, (d0 - 90)*D2R, (d1 - 90)*D2R); g.stroke(); },
      text(s, x, y, size, col = '#fff', weight = 600){ g.fillStyle = col; g.font = `${weight} ${size*RP}px ${FONT}`;
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, C + x*RP, C + y*RP); },
      textAt(s, r, d, size, col, weight){ this.text(s, r*Math.sin(d*D2R), -r*Math.cos(d*D2R), size, col, weight); },
    };
  };

  // ---------- scales (value -> needle angle)
  const ASI_K = [[0,0],[40,30],[60,72],[80,114],[100,155],[120,190],[140,222],[160,252],[180,282],[200,310]];
  const asiDeg = v => { v = clamp(v, 0, 200);
    for (let i = 0; i < ASI_K.length - 1; i++){ const [a, da] = ASI_K[i], [b, db] = ASI_K[i+1]; if (v <= b) return da + (v - a)/(b - a)*(db - da); }
    return 310; };
  const vsiDeg = v => -90 + clamp(v, -2000, 2000)/2000*170;
  const tachDeg = v => -130 + clamp(v, 0, 3500)/3500*260;

  // ---------- materials and mesh helpers
  const M = (color, o = {}) => new T.MeshStandardMaterial(Object.assign({color, roughness:.6, metalness:.1}, o));
  const mBezel = M('#17191d', {roughness:.42, metalness:.35}), mBezelIn = M('#0b0c0e', {side: T.BackSide, roughness:.8});
  const mScrew = M('#a7afb8', {metalness:.75, roughness:.3}), mMetal = M('#c9ced6', {metalness:.8, roughness:.25});
  const mUnit = M('#202328', {roughness:.5, metalness:.25}), mBlack = M('#16181b', {roughness:.5});
  const glassM = new T.MeshStandardMaterial({color:'#d8e8ff', transparent:true, opacity:.08, roughness:.04, metalness:.6, depthWrite:false});
  const faceMat = tex => new T.MeshStandardMaterial({map: tex, roughness:.75, metalness:0, emissive:'#ffffff', emissiveMap: tex, emissiveIntensity:.3});
  const box = (w, h, d) => new T.BoxGeometry(w, h, d);
  const mesh = (geo, mat, parent, x = 0, y = 0, z = 0, shadow = true) => {
    const o = new T.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = shadow; o.receiveShadow = true; parent.add(o); return o;
  };
  const setAng = (piv, deg) => { piv.rotation.z = -deg*D2R; };

  // ---------- one round instrument: bezel, recessed face, glass, four mounting screws
  const FACE_Z = .02, BZ = .16;
  const instrument = (x, y, faceTex, scale = 1) => {
    const g = new T.Group(); g.position.set(x, y, 0); g.scale.setScalar(scale); root.add(g);
    const outer = mesh(new T.CylinderGeometry(1.13, 1.16, BZ, 56, 1, true), mBezel, g, 0, 0, BZ/2); outer.rotation.x = Math.PI/2;
    const inner = mesh(new T.CylinderGeometry(1.0, 1.0, BZ - FACE_Z, 56, 1, true), mBezelIn, g, 0, 0, (BZ + FACE_Z)/2); inner.rotation.x = Math.PI/2;
    mesh(new T.RingGeometry(1.0, 1.13, 56), mBezel, g, 0, 0, BZ);
    mesh(new T.CircleGeometry(1.0, 64), faceMat(faceTex), g, 0, 0, FACE_Z, false);
    const glass = mesh(new T.CircleGeometry(1.0, 48), glassM, g, 0, 0, BZ - .01, false); glass.receiveShadow = false;
    for (const sx of [-1, 1]) for (const sy of [-1, 1]){ const s = mesh(new T.CylinderGeometry(.06, .06, .03, 12), mScrew, g, sx, sy, .015); s.rotation.x = Math.PI/2; }
    return g;
  };
  const needle = (parent, len, w, col = '#f4f4f4', tail = .2, z = .04) => {
    const s = new T.Shape(); s.moveTo(-w/2, -tail); s.lineTo(w/2, -tail); s.lineTo(w/2, len - w*2); s.lineTo(0, len); s.lineTo(-w/2, len - w*2); s.closePath();
    const piv = new T.Group(); piv.position.z = z; parent.add(piv);
    mesh(new T.ExtrudeGeometry(s, {depth:.012, bevelEnabled:false}), M(col, {roughness:.35, emissive: col, emissiveIntensity:.18}), piv);
    return piv;
  };
  const hub = (parent, z = .065) => { const h = mesh(new T.CylinderGeometry(.075, .075, .03, 20), M('#2b2f36', {metalness:.5}), parent, 0, 0, z); h.rotation.x = Math.PI/2; };
  const overlay = (parent, tex, z, r = 1) => mesh(new T.PlaneGeometry(2*r, 2*r), new T.MeshStandardMaterial({map: tex, transparent:true, roughness:.5, emissive:'#ffffff', emissiveMap: tex, emissiveIntensity:.3, depthWrite:false}), parent, 0, 0, z, false);

  // ---------- dial faces
  const asiFace = canvasTex(512, 512, (g, S) => { const d = dial(g, S); d.fill('#121418');
    d.arc(.85, asiDeg(41), asiDeg(100), .06, '#f2f2f2');
    d.arc(.93, asiDeg(51), asiDeg(140), .07, '#2fb24f'); d.arc(.93, asiDeg(140), asiDeg(175), .07, '#f2c230');
    for (let v = 40; v <= 200; v += 5) d.tick(v % 20 === 0 ? .8 : v % 10 === 0 ? .86 : .9, .97, asiDeg(v), v % 10 === 0 ? .016 : .01);
    d.tick(.76, .98, asiDeg(175), .028, '#e8352e');
    for (let v = 40; v <= 200; v += 20) d.textAt(String(v), .64, asiDeg(v), .15);
    d.text('AIRSPEED', 0, -.3, .085, '#b9c0c8'); d.text('KNOTS', 0, .3, .085, '#b9c0c8');
  });

  const drawAI = (g, S, _h, pitch = 2, bank = 0) => {
    const d = dial(g, S), C = d.C, RP = d.RP, k = .032*RP;          // k: pixels per degree of pitch
    const seg = (x0, y0, x1, y1, w) => { g.lineWidth = w*RP; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
    const tri = (a, r0, r1, half, col) => { const p = (r, da) => [Math.sin((a + da)*D2R)*r*RP, -Math.cos((a + da)*D2R)*r*RP];
      const [ax, ay] = p(r0, 0), [bx, by] = p(r1, -half), [cx, cy] = p(r1, half);
      g.fillStyle = col; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.lineTo(cx, cy); g.closePath(); g.fill(); };
    g.save(); g.translate(C, C); g.rotate(-bank*D2R);
    // outer ring turns with bank: sky and ground halves carrying the bank scale
    g.fillStyle = '#2a73c0'; g.beginPath(); g.arc(0, 0, RP, Math.PI, 2*Math.PI); g.fill();
    g.fillStyle = '#7c5127'; g.beginPath(); g.arc(0, 0, RP, 0, Math.PI); g.fill();
    g.strokeStyle = '#fff'; g.lineCap = 'butt';
    const tk = (a, r0, w) => seg(Math.sin(a*D2R)*r0*RP, -Math.cos(a*D2R)*r0*RP, Math.sin(a*D2R)*.97*RP, -Math.cos(a*D2R)*.97*RP, w);
    for (const a of [10, 20]){ tk(a, .87, .014); tk(-a, .87, .014); }
    for (const a of [30, 60]){ tk(a, .8, .024); tk(-a, .8, .024); }
    for (const a of [90, -90]) tk(a, .8, .03);
    tri(45, .8, .95, 4, '#fff'); tri(-45, .8, .95, 4, '#fff'); tri(0, .8, .97, 6, '#fff');
    // inner card moves with pitch: horizon, pitch ladder, bank reference lines
    g.save(); g.beginPath(); g.arc(0, 0, .76*RP, 0, 7); g.clip();
    const off = pitch*k;
    g.fillStyle = '#3b8fe2'; g.fillRect(-RP, -2*RP + off, 2*RP, 2*RP);
    g.fillStyle = '#93602e'; g.fillRect(-RP, off, 2*RP, 2*RP);
    g.strokeStyle = 'rgba(255,255,255,.75)';
    for (const a of [-60, -30, 30, 60]) seg(Math.sin(a*D2R)*.18*RP, off + Math.cos(a*D2R)*.18*RP, Math.sin(a*D2R)*1.1*RP, off + Math.cos(a*D2R)*1.1*RP, .01);
    g.strokeStyle = '#fff'; seg(-RP, off, RP, off, .022);
    g.fillStyle = '#fff'; g.font = `700 ${.085*RP}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const p of [2.5, 5, 7.5, 10, 15, 20]) for (const sg of [1, -1]){
      const y = off - sg*p*k, hw = (p % 10 === 0 ? .25 : p % 5 === 0 ? .14 : .06)*RP;
      seg(-hw, y, hw, y, p % 5 === 0 ? .014 : .01);
      if (p % 10 === 0){ g.fillText(String(p), -hw - .09*RP, y); g.fillText(String(p), hw + .09*RP, y); }
    }
    g.restore(); g.restore();
    // fixed parts: inner rim and the orange bank index at the top
    g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = .014*RP; g.beginPath(); g.arc(C, C, .765*RP, 0, 7); g.stroke();
    g.save(); g.translate(C, C); tri(0, .79, .67, 7, '#f39a1e'); g.restore();
  };

  const altFace = canvasTex(512, 512, (g, S) => { const d = dial(g, S), C = d.C, RP = d.RP, U = v => v*RP;
    d.fill('#121418');
    for (let i = 0; i < 50; i++) d.tick(i % 5 === 0 ? .82 : .9, .97, i*7.2, i % 5 === 0 ? .02 : .01);   // a tick every 20 ft
    for (let n = 0; n < 10; n++) d.textAt(String(n), .67, n*36, .19);
    // low-altitude warning flag: a striped sector that shows below 10,000 ft
    g.save(); g.beginPath(); g.arc(C, C, U(.46), (-90 - 24)*D2R, (-90 + 24)*D2R); g.arc(C, C, U(.3), (-90 + 24)*D2R, (-90 - 24)*D2R, true); g.closePath(); g.clip();
    g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, S, S); g.fillStyle = '#111';
    for (let k = -20; k < 20; k++){ g.beginPath(); const x = C + U(k*.06); g.moveTo(x, C - U(.5)); g.lineTo(x + U(.03), C - U(.5)); g.lineTo(x + U(.03) + U(.2), C - U(.25)); g.lineTo(x + U(.2), C - U(.25)); g.closePath(); g.fill(); }
    g.restore();
    g.strokeStyle = '#555'; g.lineWidth = U(.012); g.beginPath(); g.arc(C, C, U(.46), (-90 - 24)*D2R, (-90 + 24)*D2R); g.arc(C, C, U(.3), (-90 + 24)*D2R, (-90 - 24)*D2R, true); g.closePath(); g.stroke();
    // barometric setting windows: a rotating drum scale behind a fixed index
    const drum = (cx, value, step, labelEvery, fmt) => {
      const x0 = C + U(cx - .14), y0 = C - U(.085), w = U(.28), h = U(.17);
      g.fillStyle = '#050505'; g.fillRect(x0, y0, w, h);
      g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip();
      const per = U(.28)/(labelEvery*1.3);                 // pixels per unit of pressure
      for (let v = Math.floor((value - labelEvery*1.5)/step)*step; v <= value + labelEvery*1.5; v += step){
        const x = C + U(cx) + (v - value)*per, major = Math.abs(v/labelEvery - Math.round(v/labelEvery)) < 1e-6;
        g.strokeStyle = '#ddd'; g.lineWidth = U(.008); g.beginPath(); g.moveTo(x, y0 + h); g.lineTo(x, y0 + h - U(major ? .05 : .028)); g.stroke();
        if (major){ g.fillStyle = '#fff'; g.font = `600 ${U(.062)}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(fmt(v), x, y0 + U(.06)); }
      }
      g.restore();
      g.fillStyle = YEL; g.beginPath(); g.moveTo(C + U(cx), y0 + h - U(.06)); g.lineTo(C + U(cx - .022), y0 + h + U(.005)); g.lineTo(C + U(cx + .022), y0 + h + U(.005)); g.closePath(); g.fill();
      g.strokeStyle = '#666'; g.lineWidth = U(.012); g.strokeRect(x0, y0, w, h);
    };
    drum(.44, 29.92, .02, .1, v => v.toFixed(1));        // inches of mercury, set to 29.92
    drum(-.44, 1013, 2, 10, v => String(Math.round(v)));  // millibars, set to 1013
    d.text('IN HG', .44, .15, .05, '#b9c0c8'); d.text('MB', -.44, .15, .05, '#b9c0c8');
    d.text('ALT', 0, -.19, .075, '#b9c0c8'); d.text('100 FEET', 0, .25, .065, '#b9c0c8');
    d.text('CALIBRATED TO', 0, .37, .04, '#8a929b'); d.text('20,000 FEET', 0, .43, .04, '#8a929b');
  });

  const tcFace = canvasTex(512, 512, (g, S) => { const d = dial(g, S); d.fill('#121418');
    for (const a of [90, -90]) d.tick(.72, .93, a, .035);
    for (const a of [110, -110]) d.tick(.72, .93, a, .035);
    d.text('L', -.66, .46, .13); d.text('R', .66, .46, .13);
    d.text('TURN COORDINATOR', 0, -.5, .07, '#b9c0c8'); d.text('2 MIN', 0, .8, .07, '#b9c0c8'); d.text('NO PITCH INFORMATION', 0, -.4, .045, '#8a929b');
    // inclinometer tube along an arc centred at (0, -0.4), radius 0.95
    g.strokeStyle = 'rgba(190,215,220,.28)'; g.lineWidth = .16*d.RP; g.lineCap = 'round';
    g.beginPath(); g.arc(d.C, d.C - .4*d.RP, .95*d.RP, (90 - 22)*D2R, (90 + 22)*D2R); g.stroke();
    for (const s of [-1, 1]){ const a = s*.095;
      const x = d.C + .95*Math.sin(a)*d.RP, y = d.C - .4*d.RP + .95*Math.cos(a)*d.RP;
      g.strokeStyle = '#ddd'; g.lineWidth = .014*d.RP; g.lineCap = 'butt'; g.beginPath(); g.moveTo(x, y - .1*d.RP); g.lineTo(x, y + .1*d.RP); g.stroke(); }
  });
  const tcPlaneTex = canvasTex(512, 512, (g, S) => { const C = S/2, R = S/2*.985;
    g.fillStyle = '#f4f4f4'; g.strokeStyle = '#f4f4f4'; g.lineCap = 'round';
    g.lineWidth = .07*R; g.beginPath(); g.moveTo(C - .72*R, C); g.lineTo(C + .72*R, C); g.stroke();
    g.beginPath(); g.arc(C, C, .11*R, 0, 7); g.fill();
    g.lineWidth = .05*R; g.beginPath(); g.moveTo(C, C - .1*R); g.lineTo(C, C - .3*R); g.stroke();
    g.beginPath(); g.moveTo(C - .17*R, C - .25*R); g.lineTo(C + .17*R, C - .25*R); g.stroke();
  });

  const hdgBase = canvasTex(256, 256, (g, S) => { const d = dial(g, S); d.fill('#0e1013'); });
  const hdgCardTex = canvasTex(512, 512, (g, S) => { const d = dial(g, S); d.fill('#121418');
    for (let a = 0; a < 360; a += 5) d.tick(a % 10 === 0 ? .8 : .87, .96, a, a % 10 === 0 ? .018 : .011);
    const lab = {0:'N', 90:'E', 180:'S', 270:'W'};
    for (let a = 0; a < 360; a += 30){ const [x, y] = d.P(.66, a);
      g.save(); g.translate(x, y); g.rotate(a*D2R); g.fillStyle = lab[a] ? YEL : '#fff';
      g.font = `700 ${(lab[a] ? .2 : .16)*d.RP}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(lab[a] || String(a/10), 0, 0); g.restore(); }
  });
  const hdgFixed = canvasTex(512, 512, (g, S) => { const C = S/2, R = S/2*.985;
    g.fillStyle = '#f39a1e'; g.beginPath(); g.moveTo(C, C - .78*R); g.lineTo(C - .07*R, C - .97*R); g.lineTo(C + .07*R, C - .97*R); g.closePath(); g.fill();
    g.fillStyle = '#fff';
    for (let a = 45; a < 360; a += 45){ g.save(); g.translate(C, C); g.rotate(a*D2R); g.fillRect(-.012*R, -.98*R, .024*R, a % 90 ? .08*R : .12*R); g.restore(); }
    g.strokeStyle = '#f4f4f4'; g.lineWidth = .035*R; g.lineJoin = 'round'; g.beginPath();
    [[0, -.46], [.06, -.36], [.07, -.14], [.4, .1], [.4, .18], [.07, .08], [.05, .3], [.17, .4], [.17, .46], [0, .42]].forEach(([x, y], i) => i ? g.lineTo(C + x*R, C + y*R) : g.moveTo(C, C + y*R));
    [[-.17, .46], [-.17, .4], [-.05, .3], [-.07, .08], [-.4, .18], [-.4, .1], [-.07, -.14], [-.06, -.36]].forEach(([x, y]) => g.lineTo(C + x*R, C + y*R)); g.closePath(); g.stroke();
  });

  const vsiFace = canvasTex(512, 512, (g, S) => { const d = dial(g, S); d.fill('#121418');
    for (let v = -2000; v <= 2000; v += 100) d.tick(v % 500 === 0 ? .8 : .88, .97, vsiDeg(v), v % 500 === 0 ? .018 : .01);
    for (const v of [0, 5, 10, 15, 20]) for (const s of v ? [1, -1] : [1]) d.textAt(String(v), .65, vsiDeg(s*v*100), .16);
    d.text('UP', .14, -.3, .08, '#b9c0c8'); d.text('DOWN', .14, .3, .08, '#b9c0c8');
    d.text('FT/MIN ×100', .3, 0, .055, '#8a929b');
  });

  const tachFace = canvasTex(512, 512, (g, S) => { const d = dial(g, S); d.fill('#121418');
    d.arc(.92, tachDeg(2000), tachDeg(2400), .07, '#2fb24f');
    for (let v = 0; v <= 3500; v += 100) d.tick(v % 500 === 0 ? .8 : .88, .97, tachDeg(v), v % 500 === 0 ? .018 : .01);
    d.tick(.76, .98, tachDeg(2400), .03, '#e8352e');
    for (let v = 0; v <= 35; v += 5) d.textAt(String(v), .64, tachDeg(v*100), .15);
    d.text('RPM', 0, -.3, .09, '#b9c0c8'); d.text('×100', 0, .24, .07, '#b9c0c8');
    g.fillStyle = '#000'; g.fillRect(d.C - .2*d.RP, d.C + .4*d.RP, .4*d.RP, .15*d.RP); d.text('1234.5', 0, .475, .085);
  });

  // ---------- photo positions of the instruments and controls
  const PX = CK_PX, PY = CK_PY, at = (x, y) => [PX(x), PY(y)];
  const SIX = {asi: at(253, 262), ai: at(380, 236), alt: at(510, 230), tc: at(267, 380), hdg: at(390, 358), vsi: at(520, 347)};
  const TACH = at(1030, 485), THR = at(807, 662), PROP = at(897, 662), MIX = at(975, 662), KEY = at(248, 660), FLAP = at(1050, 592), FLAP_STEP = .32;
  const mPanel = M('#24262a', {roughness:.95}), mLower = M('#1b1d20', {roughness:.85}), mRail = M('#121316', {roughness:.7}), mRed = M('#a5202c', {roughness:.55}), mRedDark = M('#7d1822', {roughness:.8}), mCloth = M('#2b2d38', {roughness:1}), mWine = M('#4a1c30', {roughness:1});
  const slab = (x0, y0, x1, y1, z0, z1, m) => mesh(box((x1 - x0)/47, (y1 - y0)/47, z1 - z0), m, root, PX((x0 + x1)/2), PY((y0 + y1)/2), (z0 + z1)/2);
  // a flat plate cut to a photo outline: [x, y] is a corner, [cx, cy, x, y] a curve
  const plate = (pts, z, depth, m, bevel = 0) => { const s = new T.Shape(); pts.forEach((p, i) => p.length === 4 ? s.quadraticCurveTo(PX(p[0]), PY(p[1]), PX(p[2]), PY(p[3])) : i ? s.lineTo(PX(p[0]), PY(p[1])) : s.moveTo(PX(p[0]), PY(p[1]))); s.closePath();
    return mesh(new T.ExtrudeGeometry(s, {depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 24}), m, root, 0, 0, z); };

  // ---------- black panel with rounded shoulders, black switch strip, red fairing round the lower edge
  plate([[148, 556], [100, 400], [70, 250, 210, 160], [420, 122, 850, 112], [1260, 118, 1480, 165], [1620, 230, 1570, 400], [1524, 556]], -.3, .3, mPanel);
  slab(170, 554, 1505, 634, -.3, -.02, mLower);
  plate([[143, 470], [160, 470], [182, 632], [1500, 632], [1522, 485], [1536, 485], [1494, 696], [1010, 696], [930, 700], [720, 700], [180, 692]], -.25, .32, mRed, .06);
  for (let i = 0; i < 52; i++){ const x = 200 + i*25; if (x < 715 || x > 1015) mesh(box(.05, .2, .03), mRedDark, root, PX(x), PY(684), .14, false); }     // pleated edge
  for (const x of [724, 951]) slab(x - 3, 137, x + 3, 552, 0, .03, mBlack);                    // seams either side of the radio stack
  // painted lettering: transparent decals laid over a surface
  const decal = (x0, y0, x1, y1, z, draw) => { const w = 2*(x1 - x0), h = 2*(y1 - y0), t = canvasTex(w, h, g => { g.save(); g.scale(2, 2); g.translate(-x0, -y0); g.textAlign = 'center'; g.textBaseline = 'middle'; draw(g); g.restore(); });
    const m = new T.MeshStandardMaterial({map: t.tex, transparent:true, roughness:.7, emissive:'#ffffff', emissiveMap: t.tex, emissiveIntensity:.35, depthWrite:false});
    mesh(new T.PlaneGeometry((x1 - x0)/47, (y1 - y0)/47), m, root, PX((x0 + x1)/2), PY((y0 + y1)/2), z, false); };
  const say = (g, s, x, y, size = 9, col = '#f2f2f2', align = 'center') => { g.fillStyle = col; g.textAlign = align; g.font = `600 ${size}px ${FONT}`; s.split('\n').forEach((l, i, a) => g.fillText(l, x, y + (i - (a.length - 1)/2)*size*1.1)); };
  const tag = (g, s, x, y, size = 11) => { g.font = `700 ${size}px ${FONT}`; const w = g.measureText(s).width + 10; g.fillStyle = '#0d0f12'; g.fillRect(x - w/2, y - size*.72, w, size*1.44); say(g, s, x, y + .5, size, YEL); };
  const bolts = (pts, z = 0, r = .22) => { for (const [x, y] of pts){ const b = mesh(new T.SphereGeometry(r, 18, 12), mBezel, root, PX(x), PY(y), z); b.scale.z = .5; mesh(box(r*1.1, .04, .02), mScrew, root, PX(x), PY(y), z + r*.5, false).rotation.z = (x + y) % 3; } };
  bolts([[687, 150], [465, 402], [703, 517], [988, 245], [972, 525], [1235, 255], [1500, 307], [150, 300]]);
  decal(150, 137, 720, 553, .006, g => { say(g, 'GPS limited to VFR use only', 625, 156, 9);
    for (const [s, x, y, size = 9] of [['AIRSPEED', 253, 322], ['ATTITUDE', 380, 296], ['ALTIMETER', 512, 287.5, 7], ['TURN COORDINATOR', 262, 440], ['HEADING', 385, 419], ['VERTICAL SPEED', 522, 404, 7]]) tag(g, s, x, y, size);
    say(g, 'NAV 1', 641, 289, 9); say(g, 'NAV 2', 672, 410, 9); say(g, 'CLOCK', 288, 533, 8); say(g, 'SUCTION', 404, 533, 8); });
  slab(362, 430, 430, 447, 0, .02, mBlack); decal(362, 430, 430, 447, .03, g => { g.strokeStyle = '#999'; g.strokeRect(364, 432, 64, 13); say(g, 'G-ABCD', 396, 439, 10); });
  decal(170, 556, 1505, 632, .006, g => { tag(g, 'MASTER', 214, 563, 9); say(g, 'BAT   GEN', 214, 626, 8); tag(g, 'AVIONICS', 607, 563, 9); say(g, 'RADIOS', 607, 626, 8);
    ['PITOT', 'BCN', 'LAND', 'TAXI', 'NAV', 'STROBE'].forEach((s, i) => say(g, s, SWX[i], 625, 8)); say(g, 'LIGHTS', 432, 563, 9, YEL); g.strokeStyle = '#ddd'; g.beginPath(); g.moveTo(350, 570); g.lineTo(515, 570); g.stroke();
    tag(g, 'WING FLAPS', 1108, 566, 9); ['UP', '10°', '20°', 'FULL'].forEach((s, i) => say(g, s, 1024, 569.5 + i*15, 9)); say(g, 'CABIN HEAT      FRESH AIR      DEFROST', 1260, 622, 9); });
  decal(200, 634, 1200, 694, .14, g => { ['AUD\nAMP', 'AUTO\nPILOT', 'RADIO\n1', 'RADIO\n2', 'TURN\nCOORD', 'BCN', 'FLAP', 'CABIN\nLIGHTS', 'INST', 'PITOT\nHEAT', 'NAV\nLIGHTS', 'LDG\nLIGHTS', 'GEN'].forEach((s, i) => say(g, s, BRK[i], 668, 6.6));
    say(g, 'CARB\nHEAT\nPULL ON', 771, 654, 7.5); say(g, 'PUSH\nOPEN', 845, 650, 7.5); say(g, 'PUSH\nINCR\nRPM', 934, 654, 7.5); say(g, 'PULL\nLEAN', 1010, 650, 7.5);
    tag(g, 'THROTTLE', 812, 687, 9.5); tag(g, 'PROPELLER', 893, 687, 9.5); tag(g, 'MIXTURE', 975, 687, 9.5); tag(g, 'MAGNETOS', 325, 680, 9.5); say(g, 'CABIN\nHEAT', 1175, 655, 8); });

  // ---------- padded glare shield, side walls, floor, rudder pedals, and the headset resting on top
  { const pts = [[128, 452], [96, 380], [80, 290], [110, 205], [205, 152], [420, 117], [640, 106], [850, 103], [1060, 105], [1280, 116], [1480, 158], [1572, 220], [1592, 310], [1570, 400], [1546, 470]].map(([x, y]) => new T.Vector3(PX(x), PY(y), .35)), pad = M('#17191c', {roughness:.8});
    mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 200, .42, 18), pad, root); for (const p of [pts[0], pts[pts.length - 1]]) mesh(new T.SphereGeometry(.42, 18, 14), pad, root, p.x, p.y, p.z); }
  plate([[60, 420], [130, 440], [182, 700], [365, 700], [330, 900, 250, 1100], [-40, 1100], [-40, 480]], -.9, .3, mCloth); plate([[1545, 480], [1640, 430], [1720, 520], [1720, 1100], [1440, 1100], [1330, 860, 1300, 700], [1490, 700]], -.9, .3, mCloth);
  plate([[60, 420], [130, 440], [150, 560], [-40, 660], [-40, 500]], -.58, .1, mWine); plate([[1545, 480], [1640, 430], [1720, 520], [1720, 700], [1515, 580]], -.58, .1, mWine);
  plate([[-40, 470], [95, 366], [132, 452], [-40, 545]], -.46, .35, mRed, .06); plate([[1545, 470], [1580, 385], [1720, 480], [1720, 560]], -.46, .35, mRed, .06);
  plate([[70, 960], [160, 985], [330, 850, 340, 745], [372, 760], [380, 920, 260, 1040], [170, 1060, 90, 1040]], -.55, .5, M('#1b1c21', {roughness:.7}), .08);                      // map pocket
  slab(365, 690, 1300, 1100, -3.2, -3, M('#0c0d10')); slab(455, 700, 1225, 1000, -3, -2.8, mRedDark); { const f = slab(455, 960, 1225, 1100, -3, -.4, mRed); f.rotation.x = .2; }
  for (const [x, y, s] of [[495, 850, 1], [682, 845, -1], [975, 853, 1], [1145, 850, -1]]){ const g = new T.Group(); g.position.set(PX(x), PY(y), -1.6); g.rotation.set(-.25, 0, 0); root.add(g);
    const sh = new T.Shape(); [[-.95, 1.5], [.95, 1.5], [1.2, -.1], [-1.2, -.1]].forEach(([a, b], i) => i ? sh.lineTo(a, b) : sh.moveTo(a, b)); sh.closePath(); mesh(new T.ExtrudeGeometry(sh, {depth:.16, bevelEnabled:true, bevelSize:.05, bevelThickness:.05}), mBlack, g);
    for (const k of [1, .68, .36]) for (const [a, b, c, d] of [[-.85, 0, -.62, 1.35], [.85, 0, .62, 1.35], [-.62, 1.35, .62, 1.35]]){ const X0 = a*k, Y0 = b*k + .05, X1 = c*k, Y1 = d*k + .05, r = mesh(box(Math.hypot(X1 - X0, Y1 - Y0) + .06, .08, .07), mUnit, g, (X0 + X1)/2, (Y0 + Y1)/2, .24, false); r.rotation.z = Math.atan2(Y1 - Y0, X1 - X0); }   // raised ribs
    const foot = mesh(box(2.6, .95, .5), mBlack, g, 0, -.65, .25); foot.rotation.x = -.35; for (let i = -4; i <= 4; i++) mesh(box(.06, .9, .06), mUnit, g, i*.27, -.65, .54, false).rotation.x = -.35; mesh(new T.CylinderGeometry(.1, .1, 1.4, 12), mMetal, g, s*.5, -1.5, -.2); }
  { const hs = new T.Group(); hs.position.set(PX(450), PY(58), .3); root.add(hs); const dk = M('#1d1f23', {roughness:.6});
    for (const [x, r] of [[-1.15, .25], [1.0, -.35]]){ const c = new T.Group(); c.position.x = x; c.rotation.set(0, r*2.4, r*.6); hs.add(c); mesh(new T.CylinderGeometry(.95, .95, .5, 36), dk, c).rotation.z = Math.PI/2; mesh(new T.TorusGeometry(.72, .27, 14, 36), M('#0e0f11', {roughness:.9}), c, x < 0 ? .3 : -.3).rotation.y = Math.PI/2; mesh(new T.CylinderGeometry(.6, .6, .56, 30), M('#5a6069', {metalness:.4}), c, x < 0 ? -.05 : .05).rotation.z = Math.PI/2; }
    const cord = (pts, r, m) => mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(([x, y, z]) => new T.Vector3(PX(x), PY(y), z))), 90, r, 10), m, root);
    cord([[372, 86, .8], [345, 118, 1], [368, 145, 1], [402, 152, 1]], .06, mMetal); mesh(new T.SphereGeometry(.42, 18, 14), dk, root, PX(416), PY(156), 1).scale.set(1.2, .8, .8); }

  // ---------- the six-pack and tachometer
  const asiG = instrument(...SIX.asi, asiFace.tex); const asiN = needle(asiG, .88, .07); hub(asiG);

  const aiFace = canvasTex(512, 512, drawAI, true); const aiG = instrument(...SIX.ai, aiFace.tex);
  const oM = M('#f39a1e', {emissive:'#f39a1e', emissiveIntensity:.25, roughness:.4});
  const mini = new T.Group(); mini.position.z = .075; aiG.add(mini);
  mesh(box(.4, .05, .03), oM, mini, -.34, 0, 0); mesh(box(.4, .05, .03), oM, mini, .34, 0, 0);
  const v1 = mesh(box(.15, .045, .03), oM, mini, -.07, -.045, 0); v1.rotation.z = -.62;
  const v2 = mesh(box(.15, .045, .03), oM, mini, .07, -.045, 0); v2.rotation.z = .62;
  mesh(new T.SphereGeometry(.035, 12, 8), oM, mini, 0, 0, .01);
  mesh(box(.05, .5, .03), M('#1a1c20'), mini, 0, -.72, -.02);                       // support stem

  const altG = instrument(...SIX.alt, altFace.tex);
  const alt10k = needle(altG, .9, .022, '#f4f4f4', .05, .035);
  { const s = new T.Shape(); s.moveTo(0, .98); s.lineTo(-.07, .84); s.lineTo(.07, .84); s.closePath();
    mesh(new T.ExtrudeGeometry(s, {depth:.012, bevelEnabled:false}), M('#f4f4f4', {emissive:'#fff', emissiveIntensity:.18}), alt10k); }
  const alt1k = needle(altG, .52, .13, '#f4f4f4', .1, .047), alt100 = needle(altG, .86, .07, '#f4f4f4', .2, .059); hub(altG, .075);
  { // knurled barometric setting knob at 7 o'clock on the bezel (sits over the lower-left screw)
    const k = mesh(new T.CylinderGeometry(.2, .2, .14, 24), M('#1d1f23', {roughness:.5, metalness:.3, flatShading:true}), altG, -1, -1, .07); k.rotation.x = Math.PI/2;
    const c = mesh(new T.CylinderGeometry(.12, .12, .02, 20), M('#2e3238', {metalness:.4, roughness:.35}), altG, -1, -1, .15); c.rotation.x = Math.PI/2; }

  const tcG = instrument(...SIX.tc, tcFace.tex);
  const tcPlane = overlay(tcG, tcPlaneTex.tex, .06);
  const ball = mesh(new T.SphereGeometry(.075, 18, 12), M('#0c0c0c', {roughness:.2, metalness:.3}), tcG, 0, -.55, .07);

  const hdgG = instrument(...SIX.hdg, hdgBase.tex);
  const hdgCard = mesh(new T.CircleGeometry(.97, 64), faceMat(hdgCardTex.tex), hdgG, 0, 0, .03, false);
  const bug = mesh(box(.15, .07, .02), M('#ff8a2b', {emissive:'#ff8a2b', emissiveIntensity:.3}), hdgCard, 0, 0, .012);
  const BUG = 60; bug.position.set(.9*Math.sin(BUG*D2R), .9*Math.cos(BUG*D2R), .012); bug.rotation.z = -BUG*D2R;
  overlay(hdgG, hdgFixed.tex, .07);

  const vsiG = instrument(...SIX.vsi, vsiFace.tex); const vsiN = needle(vsiG, .88, .07); hub(vsiG);
  const BIG = 1.08, tachG = instrument(...TACH, tachFace.tex, BIG); const tachN = needle(tachG, .88, .07); hub(tachG);
  const mpDeg = v => -140 + clamp((v - 10)/40, 0, 1)*280;
  const mpFace = canvasTex(512, 512, (g, S) => { const d = dial(g, S); d.fill('#121418'); d.arc(.92, mpDeg(15), mpDeg(23), .07, '#2fb24f');
    for (let v = 10; v <= 50; v++) d.tick(v % 5 ? .88 : .8, .97, mpDeg(v), v % 5 ? .01 : .018); for (let v = 10; v <= 50; v += 10) d.textAt(String(v), .62, mpDeg(v), .17); d.text('MANIFOLD', 0, -.25, .1, '#e8e8e8'); d.text('PRESSURE', 0, -.13, .1, '#e8e8e8'); d.text('INCHES OF MERCURY', 0, .4, .065, '#b9c0c8'); });
  const mpG = instrument(...at(1040, 365), mpFace.tex, BIG), mpN = needle(mpG, .84, .07); hub(mpG);
  // small gauges: title, scale marks and a fixed reading (degrees clockwise from the top)
  const minor = (x, y, scale, title, marks, reading, col = '#121418') => { const g = instrument(...at(x, y), canvasTex(256, 256, (c, S) => { const d = dial(c, S); d.fill(col);
    for (let i = 0; i <= 16; i++) d.tick(i % 4 ? .86 : .76, .96, -120 + i*15, .02); marks.forEach((m, i) => d.textAt(m, .56, -120 + i*240/(marks.length - 1), .17)); title.split('\n').forEach((s, i) => d.text(s, 0, .5 + i*.17, .14, '#e8e8e8')); }).tex, scale), n = needle(g, .7, .07); hub(g); setAng(n, reading); return n; };
  const clockG = instrument(...at(288, 492), canvasTex(256, 256, (g, S) => { const d = dial(g, S); d.fill('#121418'); for (let i = 0; i < 60; i++) d.tick(i % 5 ? .9 : .8, .97, i*6, i % 5 ? .012 : .03); for (const [s, a] of [['12', 0], ['3', 90], ['6', 180], ['9', 270]]) d.textAt(s, .62, a, .24); }).tex, .6);
  const clockH = needle(clockG, .45, .09, '#f4f4f4', .1, .04), clockM = needle(clockG, .75, .06, '#f4f4f4', .1, .055), clockS = needle(clockG, .8, .025, '#ff8a2b', .2, .07);
  minor(404, 487, .62, 'SUCT\'N', ['2', '4', '6', '8'], 0); minor(1163, 350, .72, 'COMBUSTION', ['L', '', 'H'], -30); minor(1328, 300, .74, 'CARB\nTEMP', ['-30', '0', '30'], 40);
  instrument(...at(1420, 307), canvasTex(256, 256, (g, S) => { const d = dial(g, S); d.fill('#17191d'); g.fillStyle = '#5b5250'; g.fillRect(56, 88, 144, 74); d.text('23:15', 0, -.02, .4, '#120d0c', 700); d.text('START STOP', 0, -.55, .14); d.text('MIN   SEC', 0, .55, .14); }).tex, .74);
  // three-in-one engine gauges in rectangular cases, top right
  const trio = (x, y, items) => { slab(x - 105, y - 27, x + 105, y + 27, 0, .1, mBezel); decal(x - 100, y - 23, x + 100, y + 23, .107, g => items.forEach(([name, lo, hi, v, green], i) => { const cx = x - 66 + i*66; g.fillStyle = '#101215'; g.fillRect(cx - 30, y - 20, 60, 40);
    const A = u => (-140 + u*100)*D2R; g.lineWidth = 3; g.strokeStyle = '#2fb24f'; g.beginPath(); g.arc(cx, y + 24, 34, A(green[0]), A(green[1])); g.stroke(); g.lineWidth = 1; g.strokeStyle = '#eee'; for (let k = 0; k <= 4; k++){ const a = A(k/4); g.beginPath(); g.moveTo(cx + 30*Math.cos(a), y + 24 + 30*Math.sin(a)); g.lineTo(cx + 37*Math.cos(a), y + 24 + 37*Math.sin(a)); g.stroke(); }
    g.lineWidth = 1.8; g.beginPath(); g.moveTo(cx, y + 18); g.lineTo(cx + 34*Math.cos(A(v)), y + 24 + 34*Math.sin(A(v))); g.stroke(); say(g, lo, cx - 24, y + 5, 7); say(g, hi, cx + 24, y + 5, 7); say(g, name, cx, y + 15, 7.5); })); };
  trio(1117, 187, [['FUEL L', 'E', 'F', .75, [.12, 1]], ['AMPS', '–', '+', .55, [.45, .8]], ['FUEL R', 'E', 'F', .68, [.12, 1]]]); trio(1112, 249, [['CYL TEMP', '200', '500', .45, [0, 1]], ['OIL TEMP', '75', '245', .55, [.15, 1]], ['OIL PSI', '0', '100', .65, [.45, .85]]]);
  slab(1046, 278, 1170, 301, 0, .02, mBlack); decal(1046, 278, 1170, 301, .03, g => { g.strokeStyle = '#ccc'; g.strokeRect(1048, 280, 120, 19); say(g, 'REMOVE WINTER KIT WHEN\nOUTSIDE AIR IS ABOVE 20°F', 1108, 290, 7); });
  const paper = (x0, y0, x1, y1, z, s, col = '#333', size = 7) => { slab(x0, y0, x1, y1, 0, z, M('#ecebe6', {roughness:.9})); decal(x0, y0, x1, y1, z + .008, g => say(g, s, (x0 + x1)/2, (y0 + y1)/2, size, col)); };
  paper(1244, 158, 1328, 199, .02, 'WARNING\nPITOT HEATER MUST BE\nON IN CLOUD OR RAIN', '#c22', 7); paper(1364, 171, 1446, 250, .02, 'CO DETECTOR', '#222', 9); mesh(new T.CircleGeometry(.3, 28), M('#e07b28'), root, ...at(1405, 226), .035, false);
  slab(1262, 352, 1517, 500, 0, .08, mBezel); slab(1270, 372, 1500, 482, .08, .12, mLower); paper(1322, 378, 1424, 408, .13, 'CHECKLIST: BEFORE START', '#333', 7.5); paper(1314, 414, 1424, 446, .13, 'CHECKLIST: SHUT-DOWN', '#333', 7.5); slab(1270, 474, 1500, 480, .12, .2, mMetal);   // glove box
  // navigation indicators: compass ring with course needles
  const navFace = (lab, gs) => canvasTex(512, 512, (g, S) => { const d = dial(g, S); d.fill('#121418');
    for (let a = 0; a < 360; a += 10) d.tick(a % 30 ? .88 : .82, .97, a, .014); for (const [s, a] of [['N', 0], ['3', 30], ['6', 60], ['E', 90], ['12', 120], ['15', 150], ['S', 180], ['21', 210], ['24', 240], ['W', 270], ['30', 300], ['33', 330]]) d.textAt(s, .7, a, .13);
    if (gs !== null) for (let k = -4; k <= 4; k++) if (k){ g.fillStyle = '#fff'; for (const [x, y] of gs ? [[k*.11, 0], [0, k*.11]] : [[k*.11, 0]]){ g.beginPath(); g.arc(d.C + x*d.RP, d.C + y*d.RP, 5, 0, 7); g.fill(); } }
    d.text(lab, .32, .36, .1, '#b9c0c8'); });
  const nav1G = instrument(...at(641, 228), navFace('NAV 1', true).tex), nav2G = instrument(...at(645, 350), navFace('NAV 2', false).tex), adfG = instrument(...at(655, 470), navFace('ADF', null).tex);
  const bar = (p, w, h, z) => mesh(box(w, h, .012), M('#f4f4f4', {emissive:'#fff', emissiveIntensity:.25}), p, 0, 0, z);
  const loc1 = bar(nav1G, .035, 1.05, .05), gs1 = bar(nav1G, 1.05, .035, .06), loc2 = bar(nav2G, .035, 1.05, .05), adfN = needle(adfG, .62, .07, '#f2c230', .55); hub(adfG);

  // ---------- engine controls: throttle and mixture plungers, magneto key
  const plunger = (x, y, col, ribbed) => {
    const g = new T.Group(); g.position.set(x, y, 0); root.add(g);
    const bush = mesh(new T.CylinderGeometry(.11, .13, .06, 20), mMetal, g, 0, 0, .03); bush.rotation.x = Math.PI/2;
    const shaft = mesh(new T.CylinderGeometry(.045, .045, 1, 12), mMetal, g); shaft.rotation.x = Math.PI/2;
    const knob = mesh(new T.CylinderGeometry(.26, .26, .17, ribbed ? 14 : 36), M(col, {roughness:.45, flatShading: !!ribbed}), g); knob.rotation.x = Math.PI/2;
    return out => { const L = .2 + out*.75; shaft.scale.y = L; shaft.position.z = L/2; knob.position.z = L + .085; };
  };
  const setThrottle = plunger(...THR, '#17181b'), setMixture = plunger(...MIX, '#d0202a', true);
  mesh(new T.CylinderGeometry(.3, .34, .16, 6), M('#c79a3a', {metalness:.7, roughness:.3}), root, THR[0], THR[1], .2).rotation.x = Math.PI/2;                     // brass friction lock
  const setProp = (() => {                                       // black, ridged propeller control with a chrome vernier button
    const g = new T.Group(); g.position.set(PROP[0], PROP[1], 0); root.add(g);
    mesh(new T.CylinderGeometry(.26, .3, .16, 20), mMetal, g, 0, 0, .18).rotation.x = Math.PI/2; const shaft = mesh(new T.CylinderGeometry(.07, .07, 1, 12), mMetal, g); shaft.rotation.x = Math.PI/2;
    const k = new T.Group(); g.add(k); mesh(new T.CylinderGeometry(.34, .4, .36, 14), M('#1b1c20', {roughness:.5, flatShading:true}), k).rotation.x = Math.PI/2; mesh(new T.CylinderGeometry(.2, .2, .1, 24), mMetal, k, 0, 0, .22).rotation.x = Math.PI/2;
    return out => { const L = .3 + out*.9; shaft.scale.y = L; shaft.position.z = L/2; k.position.z = L + .18; }; })();

  const KEYPOS = {OFF:-80, R:-40, L:0, BOTH:40, START:80};
  const keyPlate = canvasTex(256, 256, (g, S) => { const d = dial(g, S); d.fill('#14171b');
    for (const [s, a] of Object.entries(KEYPOS)) d.textAt(s, .72, a, s.length > 2 ? .17 : .2, '#fff', 700); });
  mesh(new T.CylinderGeometry(.66, .66, .04, 40), mBezel, root, KEY[0], KEY[1], .15).rotation.x = Math.PI/2;
  mesh(new T.CircleGeometry(.64, 40), faceMat(keyPlate.tex), root, KEY[0], KEY[1], .175, false);
  const keyG = new T.Group(); keyG.position.set(KEY[0], KEY[1], .18); root.add(keyG);
  mesh(new T.CylinderGeometry(.2, .2, .1, 24), mMetal, keyG, 0, 0, .05).rotation.x = Math.PI/2;
  mesh(box(.08, .4, .16), mMetal, keyG, 0, .06, .15);

  // ---------- flap lever: moves down a slot with stops at UP, 10, 20 and FULL
  slab(1036, 562, 1064, 622, -.02, .05, mBlack); mesh(box(.12, 1.16, .02), M('#050607'), root, FLAP[0], FLAP[1], .055);
  const flapG = new T.Group(); flapG.position.set(FLAP[0], FLAP[1], 0); root.add(flapG);
  mesh(box(.08, .08, .5), mMetal, flapG, 0, 0, .28); mesh(box(.5, .18, .16), M('#e9edf1', {roughness:.4}), flapG, 0, 0, .56);   // wing-shaped handle
  const setFlaps = deg => { flapG.position.y = FLAP[1] + (1.5 - deg/10)*FLAP_STEP; };

  // ---------- rocker switches on the black strip, breakers on the red fairing
  // order in which the switches slide turns them on: battery, generator, pitot heat, lights left to right, radios
  const rocker = (x, y, col) => { slab(x - 9, y - 20, x + 9, y + 20, -.02, .06, mBlack); const p = new T.Group(); p.position.set(PX(x), PY(y), .08); root.add(p);
    mesh(box(.3, .74, .16), M(col, {roughness:.4}), p); mesh(box(.18, .05, .01), M('#fff', {emissive:'#fff', emissiveIntensity:.3}), p, 0, .22, .085, false); return {p, a: .22}; };
  const swPiv = [rocker(204, 594, '#c8202a'), rocker(225, 594, '#c8202a'), ...SWX.map(x => rocker(x, 594, '#33373e')), rocker(607, 594, '#e9edf1')];
  BRK.forEach((x, i) => { mesh(new T.CylinderGeometry(.2, .22, .08, 24), mMetal, root, ...at(x, 645), .16).rotation.x = Math.PI/2;
    mesh(new T.CircleGeometry(.15, 22), faceMat(canvasTex(64, 64, (g, S) => { g.fillStyle = '#f0f0ea'; g.fillRect(0, 0, S, S); g.fillStyle = '#111'; g.font = `700 32px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(['5', '5', '10', '10', '5', '10', '15', '10', '5', '10', '10', '20', '50'][i], S/2, S/2 + 2); }).tex), root, ...at(x, 645), .205, false); });
  const knob = (x, y, r, col = '#2a2d33', z = 0, h = .26) => { const k = mesh(new T.CylinderGeometry(r*.92, r, h, 28), M(col, {roughness:.45, metalness:.25}), root, PX(x), PY(y), z + h/2); k.rotation.x = Math.PI/2; const l = mesh(box(.04, r*.8, .01), M('#f4f4f4'), root, PX(x), PY(y) + r*.45, z + h + .005, false); return [k, l]; };
  for (const [x, y, z] of [[739, 668, .12], [1144, 655, .12]]){ knob(x, y, .34, '#1c1e22', z, .4); mesh(new T.CylinderGeometry(.2, .2, .06, 22), mMetal, root, ...at(x, y), z + .43).rotation.x = Math.PI/2; }   // carburettor heat, cabin heat
  for (const x of [675, 695]) knob(x, 590, .16, '#c9ced6');
  slab(156, 306, 206, 536, 0, .05, mBlack); for (const [y, r] of [[322, .2], [356, .2], [394, .2], [522, .24]]) knob(180, y, r, '#33373e', .05, .14);                      // marker-beacon receiver
  for (const y of [430, 466]){ const t = mesh(new T.CylinderGeometry(.06, .04, .34, 12), mMetal, root, PX(180), PY(y), .2); t.rotation.x = 1.2; }
  decal(156, 306, 206, 536, .06, g => { ['MIDDLE', 'OUTER', 'AIRWAYS'].forEach((s, i) => say(g, s, 180, [339, 374, 412][i], 8)); say(g, 'HI · LO', 180, 446, 8); say(g, 'SPKR · PHONE', 180, 482, 7); say(g, 'MARKER\nBEACON', 180, 501, 7); });

  // ---------- the two yokes: black horns with chrome tips and a blue triangular hub, on chrome control columns.
  // They hide much of the panel, as in the real aircraft, so only the overview slide (data-ckanim="yokes") shows them.
  const mGloss = M('#0d0e11', {roughness:.18, metalness:.35}), mChrome = M('#e6eaee', {metalness:.7, roughness:.18});
  const yokes = [[455, 512, 440], [1222, 1135, 440]].map(([cx, sx, sy], k) => {
    mesh(new T.CylinderGeometry(.62, .68, .18, 32), mBezel, root, ...at(sx, sy), .09).rotation.x = Math.PI/2; mesh(new T.CylinderGeometry(.44, .44, .06, 28), M('#050607'), root, ...at(sx, sy), .19).rotation.x = Math.PI/2;
    const y = new T.Group(); y.position.set(PX(cx), PY(540), 3.4); root.add(y); const Q = (px, py) => [(px - 445)/47, (540 - py)/47];
    const shape = pts => { const s = new T.Shape(); pts.forEach((p, i) => p.length === 4 ? s.quadraticCurveTo(...Q(p[0], p[1]), ...Q(p[2], p[3])) : i ? s.lineTo(...Q(...p)) : s.moveTo(...Q(...p))); s.closePath(); return s; };
    const solid = (pts, d, b, m, z) => { const g = new T.ExtrudeGeometry(shape(pts), {depth: d, bevelEnabled:true, bevelSize: b, bevelThickness: b, bevelSegments: 5, curveSegments: 20}); return mesh(g, m, y, 0, 0, z); };
    solid([[425, 492], [445, 478, 465, 492], [500, 525], [540, 566, 610, 566], [655, 575], [650, 616], [600, 608], [445, 578, 290, 608], [240, 602], [235, 570], [280, 566], [350, 566, 390, 525]], .4, .12, mGloss, -.2);     // cross-piece
    solid([[430, 496], [445, 486, 460, 496], [522, 572], [445, 562, 368, 572]], .06, .03, mChrome, .34); solid([[432, 503], [445, 494, 458, 503], [505, 562], [445, 554, 385, 562]], .05, .01, M('#5f86a3', {metalness:.3, roughness:.35}), .4);   // blue emblem plate
    const nameplate = canvasTex(256, 48, (g, w, h) => { g.fillStyle = '#d9dee3'; g.fillRect(0, 0, w, h); g.fillStyle = '#30353c'; g.font = `600 34px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('S K Y L A N E', w/2, h/2 + 2); }); mesh(new T.PlaneGeometry(2.2, .34), faceMat(nameplate.tex), y, ...Q(445, 567), .5, false);
    for (const s of [-1, 1]){ const P = (px, py, z) => new T.Vector3(s*(px - 445)/47, (540 - py)/47, z);
      mesh(new T.TubeGeometry(new T.CatmullRomCurve3([P(632, 594, 0), P(652, 578, .1), P(654, 530, .25), P(642, 480, .35), P(626, 436, .35)]), 50, .4, 18), mGloss, y); mesh(new T.SphereGeometry(.4, 18, 14), mGloss, y, ...P(632, 594, 0).toArray());
      const tip = mesh(new T.SphereGeometry(.5, 24, 18), mGloss, y, ...P(622, 430, .4).toArray()); tip.scale.set(1, .85, 1); const shine = mesh(new T.SphereGeometry(.36, 20, 14), mChrome, y, ...P(622, 424, .62).toArray()); shine.scale.set(1, .6, .6); }
    { const s = k ? 1 : -1, b = mesh(box(.75, 1.0, .3), mChrome, y, s*2.55, .1, .35); b.rotation.z = -s*.5; mesh(new T.CylinderGeometry(.18, .18, .2, 20), k ? M('#c8202a') : mMetal, y, s*2.6, .2, .58).rotation.x = Math.PI/2; }            // push-to-talk button
    const A = new T.Vector3(PX(cx), PY(520), 3.2), B = new T.Vector3(PX(sx), PY(sy), 0), col = mesh(new T.CylinderGeometry(.34, .34, A.distanceTo(B), 24), mChrome, root); col.position.copy(A).add(B).multiplyScalar(.5); col.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize());
    const coil = Array.from({length: 121}, (_, i) => { const u = i/120, a = u*Math.PI*2*14; return new T.Vector3(PX(cx + 10 + 34*Math.sin(u*Math.PI)) + .2*Math.cos(a), PY(605 + 90*Math.sin(u*Math.PI*.62)), 3 - 2.6*u + .2*Math.sin(a)); });
    const lead = mesh(new T.TubeGeometry(new T.CatmullRomCurve3(coil), 420, .07, 7), mBlack, root); const extra = [col, lead];
    if (k){ const w = new T.Group(); w.position.set(0, 2.35, .1); y.add(w); mesh(box(1.75, 1.2, .3), mMetal, w, 0, -.45, -.1); mesh(new T.CylinderGeometry(.95, .95, .3, 36), mMetal, w, 0, 0, .2).rotation.x = Math.PI/2;                      // clip-on clock
      mesh(new T.CircleGeometry(.86, 36), faceMat(canvasTex(256, 256, (g, S) => { const d = dial(g, S); d.fill('#e6e3d8'); for (let i = 0; i < 12; i++) d.textAt(String(i || 12), .76, i*30, .2, '#222'); d.fill; g.strokeStyle = '#222'; g.lineWidth = 7; g.beginPath(); g.moveTo(d.C, d.C); g.lineTo(...d.P(.5, 70)); g.moveTo(d.C, d.C); g.lineTo(...d.P(.68, 200)); g.stroke(); }).tex), w, 0, 0, .36, false); mesh(new T.CylinderGeometry(.14, .14, .3, 16), mMetal, w, 0, 1.1, .2); }
    y.userData.parts = [y, ...extra]; return y; });
  { const h = slab(436, 700, 530, 724, .2, .5, M('#e9eaec', {roughness:.5})); h.rotation.z = -.13; mesh(new T.PlaneGeometry(1.9, .4), new T.MeshStandardMaterial({map: canvasTex(256, 56, (g, w, H) => { g.fillStyle = '#e9eaec'; g.fillRect(0, 0, w, H); g.fillStyle = '#222'; g.font = `600 32px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PARKING BRAKE', w/2, H/2); }).tex}), h, 0, 0, .155, false); }
  slab(552, 696, 642, 730, -.2, .3, mBlack); knob(570, 713, .3, '#c79a3a', .3, .1); knob(610, 713, .3, '#1c1e22', .3, .35);                                              // lighter socket, dimmer

  // ---------- red pedestal: trim wheels, cowl flap lever, microphone, fuel selector
  const PZ = .5, FUEL = at(825, 1036), TRIM = at(766, 832), FUELPOS = {LEFT: -90, BOTH: 0, RIGHT: 90, OFF: 180};
  plate([[722, 700], [928, 700], [920, 980], [920, 1115, 825, 1118], [730, 1115, 730, 980]], -.6, 1.02, mRed, .08);
  slab(752, 700, 780, 720, PZ, PZ + .08, mBlack); slab(810, 694, 866, 736, .3, PZ + .2, mBlack);
  decal(724, 736, 926, 1112, PZ + .012, g => { tag(g, 'PITCH TRIM', 762, 746, 8.5); tag(g, 'RUDDER TRIM', 850, 763, 8.5); tag(g, 'COWL FLAPS', 897, 846, 7.5);
    say(g, 'NOSE\nDOWN', 742, 772, 8); say(g, 'NOSE\nUP', 742, 902, 8); say(g, 'TAKE\nOFF ▸', 739, 834, 7.5); say(g, 'NOSE\nLEFT', 797, 787, 8); say(g, 'NOSE\nRIGHT', 905, 787, 8);
    g.strokeStyle = '#08090b'; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.moveTo(789, 812); g.lineTo(911, 812); g.stroke(); g.lineCap = 'butt';   // slot the rudder trim wheel stands in
    say(g, 'OPEN', 868, 859, 8); say(g, 'CLOSED', 864, 942, 8);
    g.fillStyle = '#fff'; for (let i = 0; i <= 8; i++) g.fillRect(i % 4 ? 893 : 891, 857 + i*10, i % 4 ? 7 : 11, 1.5);
    g.fillStyle = '#101114'; g.beginPath(); g.arc(825, 1036, 66, 0, 7); g.fill(); g.strokeStyle = '#c9ced6'; g.lineWidth = 2; g.stroke(); say(g, 'BOTH', 825, 982, 11); say(g, 'LEFT', 775, 1022, 10); say(g, 'RIGHT', 876, 1022, 10); say(g, 'OFF', 825, 1092, 10); });
  { slab(806, 953, 892, 967, PZ, PZ + .02, mBlack); decal(806, 953, 892, 967, PZ + .03, g => say(g, 'FUEL SELECTOR', 849, 960.5, 10, YEL)); }
  slab(757, 750, 776, 912, PZ, PZ + .03, mBlack);                                              // slot the trim wheel stands in
  const trimW = new T.Group(); trimW.position.set(TRIM[0], TRIM[1], PZ - 1.1); root.add(trimW);
  mesh(new T.CylinderGeometry(1.68, 1.68, .28, 72), M('#1a1c20', {roughness:.6}), trimW).rotation.z = Math.PI/2;
  for (let i = 0; i < 48; i++){ const a = i/48*Math.PI*2; mesh(box(.3, .08, .08), M(i % 8 ? '#50565f' : '#f4f4f4'), trimW, 0, 1.69*Math.cos(a), 1.69*Math.sin(a)).rotation.x = a; }   // grip ridges
  slab(748, 786, 754, 882, PZ, PZ + .02, M('#050607')); const trimMark = mesh(box(.2, .08, .1), M('#ff8a2b', {emissive:'#ff8a2b', emissiveIntensity:.5}), root, PX(751), TRIM[1], PZ + .06);
  const setTrim = v => { trimW.rotation.x = -v*1.2; trimMark.position.y = TRIM[1] + v*.85; };   // v from -1 (nose up) to 1 (nose down)
  // rudder trim: a knobbed wheel lying nearly flat in a slot, so only its front edge shows, under a domed cover with a curved indicator window
  const RT = {R: 1.42, back: .6, tilt: .48}, rudTilt = new T.Group(), rudW = new T.Group(); root.add(rudTilt); rudTilt.add(rudW);
  rudTilt.rotation.x = RT.tilt; rudTilt.position.set(PX(850), PY(812) + RT.back*Math.sin(RT.tilt), PZ - RT.back*Math.cos(RT.tilt));
  { const mRim = M('#17181b', {roughness:.42, metalness:.1}), mWeb = M('#26282d', {roughness:.65});
    mesh(new T.TorusGeometry(RT.R, .125, 16, 96), mRim, rudW).rotation.x = Math.PI/2;
    mesh(new T.CylinderGeometry(RT.R, RT.R, .07, 72), mWeb, rudW);
    for (const r of [1.0, 1.16]) mesh(new T.TorusGeometry(r, .03, 8, 72), mRim, rudW, 0, .035, 0).rotation.x = Math.PI/2;             // moulded rings on the web
    for (let i = 0; i < 14; i++){ const a = i/14*Math.PI*2; mesh(new T.SphereGeometry(.155, 18, 14), mRim, rudW, (RT.R + .05)*Math.sin(a), .01, (RT.R + .05)*Math.cos(a)); }   // finger knobs
    const c = new T.Shape(); c.moveTo(PX(808), PY(807)); c.quadraticCurveTo(PX(850), PY(752), PX(892), PY(807)); c.quadraticCurveTo(PX(850), PY(817), PX(808), PY(807));
    mesh(new T.ExtrudeGeometry(c, {depth:.12, bevelEnabled:true, bevelSize:.1, bevelThickness:.16, bevelSegments:8, curveSegments:32}), mRed, root, 0, 0, PZ); }
  const winAt = u => new T.Vector3(PX(850 + u*31), PY(802.5 - 4*u*u), PZ + .285);                      // indicator window, u from -1 (nose left) to 1 (nose right)
  { const w = mesh(new T.TubeGeometry(new T.CatmullRomCurve3([-1, -.5, 0, .5, 1].map(winAt)), 40, .075, 10), M('#08090b', {roughness:.8}), root); w.scale.z = .1; w.position.z = (PZ + .285)*.9;
    for (const u of [-1, 1]){ const p = winAt(u); mesh(new T.CircleGeometry(.075, 16), M('#08090b', {roughness:.8}), root, p.x, p.y, p.z + .003, false); } }
  const rudMark = mesh(box(.05, .19, .02), M('#f4f4f4', {emissive:'#f4f4f4', emissiveIntensity:.25}), root, 0, 0, 0, false);
  const setRud = v => { rudW.rotation.y = v*1.3; rudMark.position.copy(winAt(v*.85)); rudMark.position.z += .02; };   // v from -1 (nose left) to 1 (nose right)
  slab(882, 852, 890, 944, PZ, PZ + .02, M('#050607')); const cowlG = new T.Group(); root.add(cowlG); cowlG.position.set(PX(886), PY(938), PZ);
  mesh(new T.CylinderGeometry(.07, .07, .7, 14), mMetal, cowlG, 0, 0, .35).rotation.x = Math.PI/2; mesh(new T.SphereGeometry(.27, 24, 18), mGloss, cowlG, 0, 0, .8);
  const setCowl = v => { cowlG.position.y = PY(938 - 78*v); };                                      // 0 closed, 1 open
  { const cream = M('#d8d2bd', {roughness:.5}); mesh(new T.CylinderGeometry(.42, .42, .3, 30), cream, root, ...at(815, 878), PZ + .3).rotation.x = Math.PI/2; slab(796, 878, 834, 945, PZ + .1, PZ + .5, mBlack); for (let i = 0; i < 4; i++) mesh(box(.4, .04, .02), M('#7a7566'), root, PX(815), PY(870 + i*5), PZ + .46, false);
    const pts = [[815, 945, PZ + .3], [800, 953, PZ + .4], [765, 950, PZ + .4], [730, 930, PZ + .3], [716, 880, .4], [712, 800, .3], [700, 740, .2], [688, 706, .1]].map(([x, y, z]) => new T.Vector3(PX(x), PY(y), z)), path = new T.CatmullRomCurve3(pts);
    const coil = Array.from({length: 700}, (_, i) => { const u = i/699, p = path.getPoint(u), a = u*Math.PI*2*62, r = u < .1 ? 0 : .12; return new T.Vector3(p.x + r*Math.cos(a), p.y, p.z + r*Math.sin(a)); }); mesh(new T.TubeGeometry(new T.CatmullRomCurve3(coil), 1400, .045, 6), mBlack, root); }   // microphone with a coiled lead
  const fuelG = new T.Group(); fuelG.position.set(FUEL[0], FUEL[1], PZ + .02); fuelG.scale.setScalar(.72); root.add(fuelG);
  { const s = new T.Shape(); [[0, 1.3], [.2, .95], [.3, .42], [.5, .3], [.5, -.3], [.3, -.42], [.18, -1.0], [-.18, -1.0], [-.3, -.42], [-.5, -.3], [-.5, .3], [-.3, .42], [-.2, .95]].forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath();
    mesh(new T.ExtrudeGeometry(s, {depth:.28, bevelEnabled:true, bevelSize:.04, bevelThickness:.04}), M('#eef0f2', {roughness:.4}), fuelG, 0, 0, .08); mesh(new T.CylinderGeometry(.24, .24, .1, 24), mBlack, fuelG, 0, 0, .44).rotation.x = Math.PI/2; const t = mesh(new T.ConeGeometry(.13, .34, 3), M('#c8202a'), fuelG, 0, 1.0, .42); t.scale.z = .2; }

  // ---------- radio stack, top to bottom: registration and ELT, audio panel, COM, NAV, GPS, ADF receiver, transponder
  const txt = (g, s, x, y, size, col = '#e8e8e8', align = 'center', weight = 600) => { g.fillStyle = col; g.font = `${weight} ${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); };
  const glassBox = (g, x, y, w, h) => { g.fillStyle = '#0a0b0d'; g.fillRect(x, y, w, h); g.strokeStyle = '#555b64'; g.lineWidth = 2; g.strokeRect(x, y, w, h); };
  const keycap = (g, x, y, w, h, s) => { g.fillStyle = '#3a3e45'; g.fillRect(x, y, w, h); g.strokeStyle = '#777'; g.lineWidth = 2; g.strokeRect(x, y, w, h); txt(g, s, x + w/2, y + h/2 + 1, Math.min(h*.6, 20)); };
  const RX0 = 735, RK = 5;                                            // canvas pixels per photo pixel; drawing and knob positions below use photo pixels
  const unit = (y0, y1, draw, knobs = [], face = '#26282c') => { const w = 203*RK, h = Math.round((y1 - y0)*RK), t = canvasTex(w, h, g => { g.fillStyle = face; g.fillRect(0, 0, w, h); g.strokeStyle = '#45494f'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, h - 8); draw(g, x => (x - RX0)*RK, y => (y - y0)*RK); });
    const front = new T.MeshStandardMaterial({map: t.tex, roughness:.6, emissive:'#ffffff', emissiveMap: t.tex, emissiveIntensity:.4}), b = new T.Mesh(box(203/47, (y1 - y0 - 1.5)/47, .3), [mUnit, mUnit, mUnit, mUnit, front, mUnit]);
    b.position.set(PX(836.5), PY((y0 + y1)/2), .15); b.castShadow = b.receiveShadow = true; root.add(b); for (const [x, y, r, c] of knobs) knob(x, y, r, c || '#17181b', .3, .28); };
  unit(137, 177, (g, X, Y) => { g.fillStyle = '#ecebe6'; g.fillRect(X(748), Y(153), 96*RK, 18*RK); txt(g, 'G-ABCD', X(796), Y(162), 80, '#15171a', 'center', 700); txt(g, 'ELT', X(853), Y(156), 36); }, [], '#6b6f75'); slab(862, 140, 896, 150, .3, .42, M('#d0202a', {emissive:'#d0202a', emissiveIntensity:.3}));
  unit(178, 243, (g, X, Y) => { ['COM 1', 'COM 2', 'NAV 1', 'NAV 2', 'ADF', 'MKR', 'DME'].forEach((s, i) => { txt(g, s, X(766 + i*24), Y(185), 27); g.fillStyle = '#c9ced6'; g.beginPath(); g.arc(X(766 + i*24), Y(195), 13, 0, 7); g.fill(); }); txt(g, 'SPEAKER · OFF · PHONE', X(836), Y(207), 30); txt(g, 'TRANSMIT', X(806), Y(230), 28); txt(g, 'IC', X(848), Y(230), 28); txt(g, 'EMERG', X(911), Y(230), 28); }, [[782, 224, .22], [836, 228, .12, '#c9ced6'], [898, 212, .12, '#c9ced6']]);
  const radio = (y0, name, freq) => unit(y0, y0 + 63, (g, X, Y) => { txt(g, name, X(837), Y(y0 + 10), 40); glassBox(g, X(818), Y(y0 + 22), 40*RK, 18*RK); txt(g, freq, X(838), Y(y0 + 31.5), 64, '#fff', 'center', 700); txt(g, 'OFF  ON', X(768), Y(y0 + 11), 26); txt(g, 'MHZ', X(803), Y(y0 + 40), 26); txt(g, 'KHZ', X(873), Y(y0 + 40), 26); txt(g, 'SQL', X(823), Y(y0 + 55), 24); txt(g, 'VOL', X(852), Y(y0 + 55), 24);
    for (const x of [744, 929]) for (const y of [14, 32, 50]){ g.fillStyle = '#111'; g.beginPath(); g.arc(X(x), Y(y0 + y), 17, 0, 7); g.fill(); } }, [[771, y0 + 40, .36], [903, y0 + 40, .36], [837, y0 + 53, .16]]);
  radio(245, 'COM', '118.300'); radio(311, 'NAV', '110.30');
  unit(378, 468, (g, X, Y) => {                                       // GPS with a small moving map
    const x = X(776), y = Y(388), W = 120*RK, H = 62*RK; g.save(); g.beginPath(); g.rect(x, y, W, H); g.clip(); g.fillStyle = '#16261c'; g.fillRect(x, y, W, H); g.fillStyle = '#29432f'; for (const [a, b, r] of [[90, 70, 80], [480, 240, 120], [420, 40, 60]]){ g.beginPath(); g.arc(x + a, y + b, r, 0, 7); g.fill(); }
    g.strokeStyle = '#2f6da3'; g.lineWidth = 12; g.beginPath(); g.moveTo(x, y + 220); g.bezierCurveTo(x + 180, y + 140, x + 300, y + 320, x + W, y + 180); g.stroke(); g.strokeStyle = '#e23ad0'; g.lineWidth = 7; g.beginPath(); g.moveTo(x + 270, y + H); g.lineTo(x + 300, y + 170); g.lineTo(x + 440, y + 30); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x + 300, y + 145); g.lineTo(x + 318, y + 192); g.lineTo(x + 300, y + 181); g.lineTo(x + 282, y + 192); g.fill(); txt(g, 'GS 118 KT', x + 80, y + 24, 30, '#7ee081'); txt(g, '12.4 NM', x + W - 70, y + 24, 30, '#7ee081'); txt(g, 'TRK 030°', x + 78, y + H - 22, 30, '#fff'); g.restore(); g.strokeStyle = '#777'; g.lineWidth = 4; g.strokeRect(x, y, W, H);
    ['C', 'V', 'ID'].forEach((s, i) => keycap(g, X(742), Y(390 + i*15), 60, 44, s)); ['RNG', '−D→', 'MENU', 'CLR', 'ENT'].forEach((s, i) => keycap(g, X(903 + (i % 2)*15), Y(390 + Math.floor(i/2)*15), 66, 44, s)); ['CDI', 'OBS', 'MSG', 'FPL', 'PROC'].forEach((s, i) => keycap(g, X(780 + i*23), Y(456), 86, 38, s)); txt(g, 'GPS', X(748), Y(383), 24); }, [[750, 453, .26], [922, 453, .3]], '#1d1f22');
  unit(470, 558, (g, X, Y) => {                                       // ADF receiver with a tuning drum and signal meter
    g.fillStyle = '#c9c5b4'; g.beginPath(); g.arc(X(829), Y(500), 25*RK, Math.PI, 0); g.fill(); g.strokeStyle = '#222'; g.lineWidth = 3; for (let i = 1; i < 16; i++){ const a = Math.PI*(1 + i/16); g.beginPath(); g.moveTo(X(829) + 18*RK*Math.cos(a), Y(500) + 18*RK*Math.sin(a)); g.lineTo(X(829) + 24*RK*Math.cos(a), Y(500) + 24*RK*Math.sin(a)); g.stroke(); }
    glassBox(g, X(744), Y(477), 34*RK, 20*RK); g.strokeStyle = '#eee'; g.beginPath(); g.arc(X(761), Y(498), 60, Math.PI*1.2, Math.PI*1.8); g.moveTo(X(761), Y(494)); g.lineTo(X(768), Y(481)); g.stroke(); txt(g, 'OFF  ADF  REC  CW', X(764), Y(511), 26); txt(g, '190–440   420–850   850–1750', X(894), Y(506), 22); txt(g, 'TEST', X(877), Y(482), 24); txt(g, 'ADF 323 KHZ', X(829), Y(550), 30); }, [[760, 534, .34], [829, 523, .4, '#55595f'], [908, 534, .34], [900, 488, .22]]);
  unit(560, 610, (g, X, Y) => { glassBox(g, X(758), Y(567), 126*RK, 18*RK); txt(g, 'FL 038', X(790), Y(576.5), 58, '#ff7a2a'); txt(g, '1200', X(855), Y(576.5), 72, '#ff7a2a'); txt(g, 'IDENT', X(747), Y(576), 22); for (let i = 0; i < 8; i++) keycap(g, X(745 + i*17), Y(592), 66, 52, String(i)); txt(g, 'OFF SBY ON ALT', X(909), Y(567), 24); }, [[912, 588, .3]], '#1d1f22');
  slab(790, 617, 880, 631, 0, .05, mBlack); decal(790, 617, 880, 631, .06, g => { g.strokeStyle = '#bbb'; g.strokeRect(792, 619, 86, 10); say(g, 'VFR CODE A/C 7000', 835, 624.5, 8); });

  // ---------- flight model and animation
  // One scripted 72-second flight loop. The pilot sets bank, pitch and power; everything else responds:
  // vertical speed follows the flight path with the VSI's lag, airspeed trades with climb, altitude and heading integrate,
  // the turn coordinator shows the turn rate that the bank produces, and the ball slips briefly while rolling.
  // Light turbulence (gusts and gentle up- and down-draughts) keeps airspeed, altimeter and VSI alive even when level.
  //              time  bank  pitch  rpm
  const SCRIPT = [[0,    0,    2,  2300],   // straight and level
                  [3,    0,    2,  2300],
                  [6,   15,    7,  2500],   // full power: climbing turn to the right (standard rate, about 15° bank)
                  [20,  15,    7,  2500],
                  [23,   0,    2,  2300],   // level off
                  [26,   0,    2,  2300],
                  [29, -15,   -3,  2000],   // reduce power: descending turn to the left
                  [43, -15,   -3,  2000],
                  [46,   0,    7,  2500],   // straight climb
                  [56,   0,    7,  2500],
                  [59,   0,   -3,  2000],   // straight descent
                  [66,   0,   -3,  2000],
                  [69,   0,    2,  2300],   // level again
                  [72,   0,    2,  2300]];
  const LOOP = SCRIPT[SCRIPT.length - 1][0];
  const pilot = t => {
    t = ((t % LOOP) + LOOP) % LOOP;
    let i = 0; while (i < SCRIPT.length - 2 && t > SCRIPT[i+1][0]) i++;
    const a = SCRIPT[i], b = SCRIPT[i+1], u = clamp((t - a[0])/(b[0] - a[0]), 0, 1), e = u*u*(3 - 2*u);
    return {bank: a[1] + (b[1] - a[1])*e, pitch: a[2] + (b[2] - a[2])*e, rpm: a[3] + (b[3] - a[3])*e};
  };
  const LEVEL_PITCH = 2;                                          // pitch attitude that holds level flight at cruise
  const vsFor = (pitch, ias) => 101.3*ias*Math.sin((pitch - LEVEL_PITCH)*D2R);   // ft/min along the flight path
  const iasFor = (pitch, rpm) => 100 - 3.2*(pitch - LEVEL_PITCH) + (rpm - 2300)*.02;
  let hdg = 30, alt = 3800, rpmS = 2300, iasS = 100, vsS = 0, rateS = 0, phiS = 0, lastBank = 0, flapS = 0, trimS = 0, rudS = 0, cowlS = 0, mpS = 20;
  const lag = (cur, goal, tau, dt) => cur + (goal - cur)*(1 - Math.exp(-dt/tau));
  const update = (t, dt, mode, reduce) => {
    if (reduce){ t = 15; dt = 0; }
    const P = pilot(t), bank = P.bank + .8*Math.sin(t*.7) + .4*Math.sin(t*1.9), pitch = P.pitch + .35*Math.sin(t*1.1 + 1);
    const gust = 1.6*Math.sin(t*.9) + 1.1*Math.sin(t*2.3 + 1), draught = 140*Math.sin(t*.5) + 70*Math.sin(t*1.3 + 2);   // kt, ft/min
    if (reduce){ iasS = iasFor(pitch, P.rpm); vsS = vsFor(pitch, iasS); rateS = 1091*Math.tan(bank*D2R)/iasS; }
    iasS = lag(iasS, iasFor(pitch, P.rpm), 5, dt);                // airspeed settles over several seconds
    const vsTrue = vsFor(pitch, iasS) + draught;
    vsS = lag(vsS, vsTrue, 1.8, dt);                              // the VSI lags the real climb rate
    const rate = 1091*Math.tan(bank*D2R)/iasS;                    // turn rate, degrees per second
    rateS = lag(rateS, rate, .35, dt);                            // turn coordinator gyro response
    const rollRate = dt > 0 ? (bank - lastBank)/dt : 0; lastBank = bank;
    phiS = lag(phiS, clamp(rollRate*.012, -.16, .16), .6, dt);    // ball slips toward the low wing while rolling
    hdg = (hdg + rate*dt + 360) % 360; alt += vsTrue/60*dt;
    let thr = clamp((2700 - P.rpm)/1200, 0, 1), prp = .15, key = 'BOTH', rpm = P.rpm, ias = iasS + gust;
    if (mode === 'engine'){
      const seq = ['OFF', 'OFF', 'R', 'L', 'BOTH', 'START', 'BOTH', 'BOTH'];
      key = seq[Math.floor(t/1.1) % seq.length]; thr = .5 + .45*Math.sin(t*1.2);
      prp = .5 + .45*Math.sin(t*.8 + 1); rpm = key === 'OFF' ? 0 : key === 'START' ? 700 : Math.min(1000 + (1 - thr)*2000, 2400 - prp*600);   // the propeller control caps the rpm
    }
    rpmS += (rpm - rpmS)*(reduce ? 1 : .06);

    setAng(asiN, asiDeg(ias));
    aiFace.paint(pitch, bank);
    setAng(alt100, (alt % 1000)/1000*360); setAng(alt1k, (alt % 10000)/10000*360); setAng(alt10k, alt/100000*360);
    tcPlane.rotation.z = -clamp(rateS/3, -1.6, 1.6)*20*D2R;            // wingtip on the mark = 3°/s
    ball.position.set(.95*Math.sin(phiS), .4 - .95*Math.cos(phiS), .07);
    hdgCard.rotation.z = hdg*D2R;
    setAng(vsiN, vsiDeg(vsS)); setAng(tachN, tachDeg(rpmS));
    setThrottle(thr); setProp(prp); setMixture(.05);
    const mp = rpm < 100 ? 29.9 : 12 + (1 - thr)*14; mpS += (mp - mpS)*(reduce ? 1 : .06); setAng(mpN, mpDeg(mpS)); setAng(clockS, t*6); setAng(clockM, 48 + t*.1); setAng(clockH, 304 + t/120);
    loc1.position.x = .3*Math.sin(t*.21); gs1.position.y = .25*Math.sin(t*.17 + 1); loc2.position.x = -.25*Math.sin(t*.13 + 2); setAng(adfN, 60 - hdg);
    for (const y of yokes){ for (const p of y.userData.parts) p.visible = mode === 'yokes'; y.rotation.z = -clamp(rollRate*.05 + bank*.004, -.4, .4); y.position.z = 3.4 + (pitch - LEVEL_PITCH)*.05; }
    keyG.rotation.z += (-KEYPOS[key]*D2R - keyG.rotation.z)*(reduce ? 1 : .25);
    let flap = 0, trim = -(pitch - LEVEL_PITCH)*.05, fuel = 'BOTH', rud = 0, cowl = pitch > 5 ? 1 : 0;                   // cowl flaps open in the climb
    if (mode === 'controls'){                                          // step through every position
      flap = reduce ? 10 : [0, 10, 20, 30, 20, 10][Math.floor(t/1.8) % 6]; trim = reduce ? 0 : .8*Math.sin(t*.8); rud = reduce ? 0 : .9*Math.sin(t*.6); cowl = reduce ? .5 : .5 + .5*Math.sin(t*.9);
      fuel = reduce ? 'BOTH' : ['BOTH', 'LEFT', 'BOTH', 'RIGHT'][Math.floor(t/2.4) % 4];
    }
    const ease = reduce ? 1 : .12;
    flapS += (flap - flapS)*ease; trimS += (trim - trimS)*ease; setFlaps(flapS); setTrim(trimS); rudS += (rud - rudS)*ease; setRud(rudS); cowlS += (cowl - cowlS)*ease; setCowl(cowlS);
    fuelG.rotation.z += (-FUELPOS[fuel]*D2R - fuelG.rotation.z)*ease;
    let on = [1, 1, 0, 1, 0, 0, 1, 1, 1];
    if (mode === 'switches'){ const n = Math.floor(t/.6) % 15; on = swPiv.map((_, i) => i < n ? 1 : 0); }
    swPiv.forEach(({p, a}, i) => { const goal = on[i] ? -a : a; p.rotation.x += (goal - p.rotation.x)*(reduce ? 1 : .25); });
  };
  update(0, 0, '', true);
  return {root, update};
}
