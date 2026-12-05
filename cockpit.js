/* 3D Cessna 172 instrument panel for the cockpit slides.
   Dial faces are drawn on canvases; bezels, glass, needles, knobs, switches and avionics boxes are 3D parts.
   A small flight model (gentle climbing and descending turns) drives every instrument so the readings agree. */

// camera position, look-at target (the panel faces +z, centred near the origin)
const COCKPIT_VIEWS = {
  'ck-hero':  [[3.4, 1.0, 23.5], [1.9, -2.9, 0]],
  'ck-panel': [[1.3, 0.6, 15.5], [0, -0.3, 0]],
  'ck-asi':   [[-1.4, 2.2, 6.8], [-2.6, 1.4, 0]],
  'ck-ai':    [[1.1, 2.1, 6.4],  [0, 1.4, 0]],
  'ck-alt':   [[3.7, 2.1, 6.4],  [2.6, 1.4, 0]],
  'ck-tc':    [[-1.5, -0.6, 6.4],[-2.6, -1.4, 0]],
  'ck-hdg':   [[1.1, -0.6, 6.4], [0, -1.4, 0]],
  'ck-vsi':   [[3.7, -0.6, 6.4], [2.6, -1.4, 0]],
  'ck-eng':   [[7.4, -0.5, 8.6], [6.6, -1.9, 0]],
  'ck-sw':    [[-0.2, -2.5, 8.6],[-0.6, -3.75, 0]],
  'ck-avn':   [[7.2, 2.0, 7.4],  [6.6, 1.25, 0]],
};

function buildCockpit(T, aniso){
  const root = new T.Group();
  const D2R = Math.PI/180, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const FONT = 'Barlow, Arial, sans-serif', YEL = '#f3c94b';

  // ---------- canvas textures (static ones are redrawn once the web font has loaded)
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
    d.arc(.85, asiDeg(40), asiDeg(85), .06, '#f2f2f2');
    d.arc(.93, asiDeg(48), asiDeg(129), .07, '#2fb24f'); d.arc(.93, asiDeg(129), asiDeg(163), .07, '#f2c230');
    for (let v = 40; v <= 200; v += 5) d.tick(v % 20 === 0 ? .8 : v % 10 === 0 ? .86 : .9, .97, asiDeg(v), v % 10 === 0 ? .016 : .01);
    d.tick(.76, .98, asiDeg(163), .028, '#e8352e');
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
    g.strokeStyle = '#f39a1e'; g.lineWidth = .05*R; g.lineCap = 'round';
    g.beginPath(); g.moveTo(C, C - .36*R); g.lineTo(C, C + .32*R); g.moveTo(C - .32*R, C - .02*R); g.lineTo(C + .32*R, C - .02*R);
    g.moveTo(C - .13*R, C + .26*R); g.lineTo(C + .13*R, C + .26*R); g.stroke();
  });

  const vsiFace = canvasTex(512, 512, (g, S) => { const d = dial(g, S); d.fill('#121418');
    for (let v = -2000; v <= 2000; v += 100) d.tick(v % 500 === 0 ? .8 : .88, .97, vsiDeg(v), v % 500 === 0 ? .018 : .01);
    for (const v of [0, 5, 10, 15, 20]) for (const s of v ? [1, -1] : [1]) d.textAt(String(v), .65, vsiDeg(s*v*100), .16);
    d.text('UP', .14, -.3, .08, '#b9c0c8'); d.text('DOWN', .14, .3, .08, '#b9c0c8');
    d.text('FT/MIN ×100', .3, 0, .055, '#8a929b');
  });

  const tachFace = canvasTex(512, 512, (g, S) => { const d = dial(g, S); d.fill('#121418');
    d.arc(.92, tachDeg(2100), tachDeg(2700), .07, '#2fb24f');
    for (let v = 0; v <= 3500; v += 100) d.tick(v % 500 === 0 ? .8 : .88, .97, tachDeg(v), v % 500 === 0 ? .018 : .01);
    d.tick(.76, .98, tachDeg(2700), .03, '#e8352e');
    for (let v = 0; v <= 35; v += 5) d.textAt(String(v), .64, tachDeg(v*100), .15);
    d.text('RPM', 0, -.3, .09, '#b9c0c8'); d.text('×100', 0, .24, .07, '#b9c0c8');
    g.fillStyle = '#000'; g.fillRect(d.C - .2*d.RP, d.C + .4*d.RP, .4*d.RP, .15*d.RP); d.text('1234.5', 0, .475, .085);
  });

  // ---------- panel with painted placards, glare shield
  const PX0 = -5.4, PX1 = 9.2, PY0 = -4.65, PY1 = 3.1, PW = PX1 - PX0, PH = PY1 - PY0;
  const SIX = {asi:[-2.6, 1.4], ai:[0, 1.4], alt:[2.6, 1.4], tc:[-2.6, -1.4], hdg:[0, -1.4], vsi:[2.6, -1.4]};
  const TACH = [5.0, -1.7], THR = [6.4, -2.75], MIX = [7.4, -2.75], KEY = [8.5, -1.6];
  const SW = [['BAT', '#b8322b'], ['ALT', '#b8322b'], ['AVN 1'], ['AVN 2'], ['PITOT'], ['BCN'], ['LAND'], ['TAXI'], ['NAV'], ['STROBE']];
  const swX = i => -3.1 + i*.56, SWY = -3.8;
  const LABELS = [['AIRSPEED', -2.6, 0], ['ATTITUDE', 0, 0], ['ALTIMETER', 2.6, 0],
    ['TURN COORDINATOR', -2.6, -2.8], ['HEADING', 0, -2.8], ['VERTICAL SPEED', 2.6, -2.8], ['TACHOMETER', TACH[0], -2.8],
    ['THROTTLE', THR[0], -2.27], ['MIXTURE', MIX[0], -2.27], ['MAGNETOS', KEY[0], -.86],
    ['MASTER', (swX(0) + swX(1))/2, -3.28], ['AVIONICS', (swX(2) + swX(3))/2, -3.28], ['HEAT', swX(4), -3.28], ['EXTERNAL LIGHTS', swX(7), -3.28]];
  const panelTex = canvasTex(2048, Math.round(2048*PH/PW), (g, w, h) => {
    const U = w/PW, X = x => (x - PX0)*U, Y = y => (PY1 - y)*U;
    const grad = g.createLinearGradient(0, 0, 0, h); grad.addColorStop(0, '#41464f'); grad.addColorStop(1, '#30343b');
    g.fillStyle = grad; g.fillRect(0, 0, w, h);
    g.font = `600 ${.16*U}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const [s, x, y] of LABELS){ const tw = g.measureText(s).width + .2*U;
      g.fillStyle = '#16191e'; g.beginPath(); g.roundRect ? g.roundRect(X(x) - tw/2, Y(y) - .13*U, tw, .26*U, .13*U) : g.rect(X(x) - tw/2, Y(y) - .13*U, tw, .26*U); g.fill();
      g.fillStyle = YEL; g.fillText(s, X(x), Y(y)); }
    g.font = `600 ${.13*U}px ${FONT}`; g.fillStyle = '#fff';
    SW.forEach(([s], i) => g.fillText(s, X(swX(i)), Y(SWY - .48)));
    g.fillStyle = '#9fbad6'; g.font = `500 ${.11*U}px ${FONT}`; g.fillText('push in = more power · rich', X((THR[0] + MIX[0])/2), Y(-3.4));
  });
  const panelFront = new T.MeshStandardMaterial({map: panelTex.tex, roughness:.85, metalness:.05});
  const pSide = M('#2a2e34');
  const panel = new T.Mesh(box(PW, PH, .3), [pSide, pSide, pSide, pSide, panelFront, pSide]);
  panel.position.set((PX0 + PX1)/2, (PY0 + PY1)/2, -.15); panel.receiveShadow = true; root.add(panel);
  const glare = mesh(box(PW + .4, .36, 1.1), M('#1b1e23', {roughness:.9}), root, (PX0 + PX1)/2, PY1 + .18, .25, false);
  glare.receiveShadow = false;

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
  const tachG = instrument(...TACH, tachFace.tex, .8); const tachN = needle(tachG, .88, .07); hub(tachG);

  // ---------- engine controls: throttle and mixture plungers, magneto key
  const plunger = (x, y, col, ribbed) => {
    const g = new T.Group(); g.position.set(x, y, 0); root.add(g);
    const bush = mesh(new T.CylinderGeometry(.11, .13, .06, 20), mMetal, g, 0, 0, .03); bush.rotation.x = Math.PI/2;
    const shaft = mesh(new T.CylinderGeometry(.045, .045, 1, 12), mMetal, g); shaft.rotation.x = Math.PI/2;
    const knob = mesh(new T.CylinderGeometry(.26, .26, .17, ribbed ? 14 : 36), M(col, {roughness:.45, flatShading: !!ribbed}), g); knob.rotation.x = Math.PI/2;
    return out => { const L = .2 + out*.75; shaft.scale.y = L; shaft.position.z = L/2; knob.position.z = L + .085; };
  };
  const setThrottle = plunger(...THR, '#151618'), setMixture = plunger(...MIX, '#c8302a', true);

  const KEYPOS = {OFF:-80, R:-40, L:0, BOTH:40, START:80};
  const keyPlate = canvasTex(256, 256, (g, S) => { const d = dial(g, S); d.fill('#14171b');
    for (const [s, a] of Object.entries(KEYPOS)) d.textAt(s, .72, a, s.length > 2 ? .15 : .19, '#fff', 700); });
  mesh(new T.CylinderGeometry(.62, .62, .04, 40), mBezel, root, KEY[0], KEY[1], .02).rotation.x = Math.PI/2;
  mesh(new T.CircleGeometry(.6, 40), faceMat(keyPlate.tex), root, KEY[0], KEY[1], .042, false);
  const keyG = new T.Group(); keyG.position.set(KEY[0], KEY[1], .05); root.add(keyG);
  const barrel = mesh(new T.CylinderGeometry(.14, .14, .08, 24), mMetal, keyG, 0, 0, .04); barrel.rotation.x = Math.PI/2;
  mesh(box(.08, .5, .05), mMetal, keyG, 0, .05, .1); mesh(box(.24, .2, .05), M('#2a2d33', {roughness:.4}), keyG, 0, .34, .1);

  // ---------- switch row (rockers tip in at the top when on)
  const swPiv = SW.map(([, col], i) => {
    mesh(box(.38, .68, .03), mBlack, root, swX(i), SWY, .015);
    const piv = new T.Group(); piv.position.set(swX(i), SWY, .05); root.add(piv);
    mesh(box(.27, .52, .1), M(col || '#22252a', {roughness:.45}), piv);
    mesh(box(.2, .045, .006), M('#f4f4f4', {emissive:'#fff', emissiveIntensity:.2}), piv, 0, .18, .053, false);
    return piv;
  });

  // ---------- avionics stack: COM/NAV radio, autopilot, transponder
  const screen = (g, x, y, w, h) => { g.fillStyle = '#071209'; g.fillRect(x, y, w, h); g.strokeStyle = '#333'; g.lineWidth = 3; g.strokeRect(x, y, w, h); };
  const txt = (g, s, x, y, size, col = '#7ee081', align = 'center', weight = 600) => {
    g.fillStyle = col; g.font = `${weight} ${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); };
  const btn = (g, x, y, w, h, s, lit) => { g.fillStyle = '#2a2e35'; g.fillRect(x, y, w, h); g.strokeStyle = '#555'; g.lineWidth = 2; g.strokeRect(x, y, w, h);
    txt(g, s, x + w/2, y + h/2, 26, lit ? '#7ee081' : '#e8e8e8'); };
  const unit = (x, y, w, h, draw) => {
    const t = canvasTex(1024, Math.round(1024*h/w), draw);
    const front = new T.MeshStandardMaterial({map: t.tex, roughness:.45, emissive:'#ffffff', emissiveMap: t.tex, emissiveIntensity:.35});
    const b = new T.Mesh(box(w, h, .24), [mUnit, mUnit, mUnit, mUnit, front, mUnit]); b.position.set(x, y, .12); b.castShadow = b.receiveShadow = true; root.add(b);
    return b;
  };
  const AVX = 6.6, AVW = 3.8;
  unit(AVX, 2.25, AVW, .8, (g, w, h) => { g.fillStyle = '#1a1d22'; g.fillRect(0, 0, w, h);
    screen(g, 24, 30, 470, h - 60); screen(g, 530, 30, 470, h - 60);
    txt(g, 'COM', 44, 60, 24, '#9fbad6', 'left'); txt(g, '118.30', 150, 125, 64); txt(g, '121.50', 400, 125, 44, '#4a8f52');
    txt(g, 'NAV', 550, 60, 24, '#9fbad6', 'left'); txt(g, '110.30', 656, 125, 64); txt(g, '113.90', 906, 125, 44, '#4a8f52'); });
  const apBox = unit(AVX, 1.3, AVW, .8, (g, w, h) => { g.fillStyle = '#1a1d22'; g.fillRect(0, 0, w, h);
    screen(g, 24, 20, 470, 92); txt(g, 'HDG', 90, 66, 44); txt(g, 'ALT', 210, 66, 44); txt(g, '3800 FT', 400, 66, 38);
    ['AP', 'HDG', 'NAV', 'APR', 'REV', 'ALT'].forEach((s, i) => btn(g, 24 + i*80, 130, 70, 62, s, s === 'HDG' || s === 'ALT'));
    btn(g, 530, 130, 70, 62, 'UP'); btn(g, 610, 130, 70, 62, 'DN'); btn(g, 690, 130, 80, 62, 'ARM');
    txt(g, 'AUTOPILOT', 650, 66, 26, '#9fbad6'); });
  { const k = mesh(new T.CylinderGeometry(.2, .22, .12, 28), M('#2a2d33', {roughness:.4, metalness:.3}), apBox, 1.48, 0, .18); k.rotation.x = Math.PI/2; }
  unit(AVX, .42, AVW, .7, (g, w, h) => { g.fillStyle = '#1a1d22'; g.fillRect(0, 0, w, h);
    screen(g, 24, 26, 300, h - 52); txt(g, '1200', 150, h/2, 76); txt(g, 'ALT', 290, h/2 - 40, 24);
    for (let i = 0; i < 8; i++) btn(g, 350 + i*58, 64, 50, 60, String(i));
    btn(g, 830, 30, 80, 56, 'VFR'); btn(g, 830, 100, 80, 56, 'CLR'); txt(g, 'XPDR', 966, h/2, 24, '#9fbad6'); });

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
  let hdg = 30, alt = 3800, rpmS = 2300, iasS = 100, vsS = 0, rateS = 0, phiS = 0, lastBank = 0;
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
    let thr = clamp((2700 - P.rpm)/1200, 0, 1), key = 'BOTH', rpm = P.rpm, ias = iasS + gust;
    if (mode === 'engine'){
      const seq = ['OFF', 'OFF', 'R', 'L', 'BOTH', 'START', 'BOTH', 'BOTH'];
      key = seq[Math.floor(t/1.1) % seq.length]; thr = .5 + .45*Math.sin(t*1.2);
      rpm = key === 'OFF' ? 0 : key === 'START' ? 700 : 900 + (1 - thr)*1600;
    }
    rpmS += (rpm - rpmS)*(reduce ? 1 : .06);

    setAng(asiN, asiDeg(ias));
    aiFace.paint(pitch, bank);
    setAng(alt100, (alt % 1000)/1000*360); setAng(alt1k, (alt % 10000)/10000*360); setAng(alt10k, alt/100000*360);
    tcPlane.rotation.z = -clamp(rateS/3, -1.6, 1.6)*20*D2R;            // wingtip on the mark = 3°/s
    ball.position.set(.95*Math.sin(phiS), .4 - .95*Math.cos(phiS), .07);
    hdgCard.rotation.z = hdg*D2R;
    setAng(vsiN, vsiDeg(vsS)); setAng(tachN, tachDeg(rpmS));
    setThrottle(thr); setMixture(.05);
    keyG.rotation.z += (-KEYPOS[key]*D2R - keyG.rotation.z)*(reduce ? 1 : .25);
    let on = [1, 1, 1, 1, 0, 1, 0, 0, 0, 0];
    if (mode === 'switches'){ const n = Math.floor(t/.6) % 16; on = SW.map((_, i) => i < n ? 1 : 0); }
    swPiv.forEach((p, i) => { const goal = on[i] ? -.3 : .3; p.rotation.x += (goal - p.rotation.x)*(reduce ? 1 : .25); });
  };
  update(0, 0, '', true);
  return {root, update};
}
