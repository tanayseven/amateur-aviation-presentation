/* Animated 2D diagrams for the "learning to fly" slides.
   A <canvas data-anim="name" data-w data-h> is drawn by LESSON_ANIMS[name](ctx, w, h, t) while its slide is showing;
   any other element with data-anim gets LESSON_ANIMS[name](el, t). t restarts at 0 each time the slide is shown. */
const LESSON_ANIMS = {};
const LC = {bg: '#0c2238', panel: '#10294a', line: '#2c4562', text: '#e8eef5', muted: '#9fbad6', yel: '#f3c94b',
            green: '#7ee081', red: '#ff7a7a', blue: '#4fc3ff', orange: '#ffb347', white: '#ffffff', sky: '#1b4a73', ground: '#3f6b3a'};

function startLessons(deck){
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let active = [], t0 = performance.now();
  const prep = el => {
    if (el.tagName !== 'CANVAS' || el._ctx) return;
    const w = +el.dataset.w, h = +el.dataset.h, dpr = Math.min(3, (devicePixelRatio || 1)*1.5);
    el.style.width = w + 'px'; el.style.height = h + 'px'; el.width = w*dpr; el.height = h*dpr;
    el._ctx = el.getContext('2d'); el._ctx.scale(dpr, dpr); el._w = w; el._h = h;
  };
  const set = slide => { LessonAudio.stop(); active = slide ? [...slide.querySelectorAll('[data-anim]')] : []; active.forEach(prep); t0 = performance.now(); };
  LessonAudio.init();
  deck.on('ready', e => set(e.currentSlide)); deck.on('slidechanged', e => set(e.currentSlide));
  if (deck.isReady && deck.isReady()) set(deck.getCurrentSlide());
  const loop = now => {
    const t = reduce ? 6 : Math.max(0, (now - t0)/1000);   // the frame time can be slightly earlier than t0
    for (const el of active){
      const f = LESSON_ANIMS[el.dataset.anim]; if (!f) continue;
      try { if (el._ctx){ el._ctx.clearRect(0, 0, el._w, el._h); f(el._ctx, el._w, el._h, t, el); } else f(el, t); }
      catch (err){ console.error('lesson animation', el.dataset.anim, err); }   // one broken diagram must not stop the others
    }
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

// ---------- drawing helpers
const L = {
  text(g, s, x, y, size = 16, col = LC.text, align = 'center', weight = 600){ g.fillStyle = col; g.font = `${weight} ${size}px Barlow, Arial, sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y); },
  line(g, x0, y0, x1, y1, col, w = 2, dash){ g.strokeStyle = col; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.setLineDash([]); },
  arrow(g, x0, y0, x1, y1, col, w = 3, head = 12){
    const a = Math.atan2(y1 - y0, x1 - x0); L.line(g, x0, y0, x1 - Math.cos(a)*head*.6, y1 - Math.sin(a)*head*.6, col, w);
    g.fillStyle = col; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - head*Math.cos(a - .45), y1 - head*Math.sin(a - .45)); g.lineTo(x1 - head*Math.cos(a + .45), y1 - head*Math.sin(a + .45)); g.closePath(); g.fill(); },
  // top view of a light aircraft; angle in radians, 0 = pointing up (north)
  planeTop(g, x, y, ang, s = 1, col = LC.white){
    g.save(); g.translate(x, y); g.rotate(ang); g.scale(s, s); g.fillStyle = col;
    g.beginPath(); g.moveTo(0, -16); g.quadraticCurveTo(3.5, -12, 3, -4); g.lineTo(2, 13); g.lineTo(-2, 13); g.lineTo(-3, -4); g.quadraticCurveTo(-3.5, -12, 0, -16); g.fill();
    g.beginPath(); g.moveTo(-18, -2); g.lineTo(18, -2); g.lineTo(17, 3); g.lineTo(-17, 3); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(-7, 11); g.lineTo(7, 11); g.lineTo(6, 14); g.lineTo(-6, 14); g.closePath(); g.fill(); g.restore(); },
  // side view, nose to the right; ang radians (positive = nose up)
  planeSide(g, x, y, ang, s = 1, col = LC.white){
    g.save(); g.translate(x, y); g.rotate(-ang); g.scale(s, s); g.fillStyle = col;
    g.beginPath(); g.moveTo(16, 0); g.quadraticCurveTo(14, -5, 4, -5); g.lineTo(-14, -3); g.lineTo(-18, -10); g.lineTo(-21, -10); g.lineTo(-19, 1); g.lineTo(10, 3); g.closePath(); g.fill();
    g.fillRect(-4, -7, 12, 2.2); g.restore(); },
  cloud(g, x, y, s, col = 'rgba(232,238,245,.9)'){
    g.fillStyle = col; g.beginPath();
    for (const [dx, dy, r] of [[-28, 6, 16], [-10, -6, 22], [14, -4, 20], [32, 6, 15], [0, 10, 18]]){ g.moveTo(x + dx*s + r*s, y + dy*s); g.arc(x + dx*s, y + dy*s, r*s, 0, Math.PI*2); }
    g.fill(); },
  chip(g, s, x, y, on, col = LC.yel){
    g.font = '600 15px Barlow, Arial, sans-serif'; const w = g.measureText(s).width + 22;
    g.fillStyle = on ? col : 'rgba(255,255,255,.08)'; g.beginPath(); g.roundRect ? g.roundRect(x - w/2, y - 14, w, 28, 14) : g.rect(x - w/2, y - 14, w, 28); g.fill();
    L.text(g, s, x, y + 1, 15, on ? '#0b1a2e' : LC.muted); return w; },
  ease: u => u*u*(3 - 2*u),
  clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
};

// ---------- How a wing makes lift: angle of attack sweeps up to the stall and back
// The wing pitches nose up as the angle grows. Air rises just ahead of it (upwash), speeds up over the curved top,
// and leaves turned downward (downwash). Past about 15° the flow over the rear of the top surface breaks away:
// a turbulent wake forms, the downwash weakens and lift drops.
LESSON_ANIMS.wing = (g, w, h, t) => {
  const cyc = (t % 12)/12, aoa = 20*(cyc < .5 ? L.ease(cyc*2) : L.ease((1 - cyc)*2)), stall = aoa > 15;
  const sev = stall ? L.clamp((aoa - 15)/4, 0, 1) : 0;                  // how far into the stall
  const cx = w*.46, cy = h*.52, chord = 260, a = aoa*Math.PI/180, ca = Math.cos(a), sa = Math.sin(a);
  const camber = x => x < .4 ? .02/.16*(2*.4*x - x*x) : .02/.36*(.2 + .8*x - x*x);
  const thick = x => .6*(.2969*Math.sqrt(x) - .126*x - .3516*x*x + .2843*x**3 - .1015*x**4);
  // aerofoil point (chord fraction u, height v in chords) -> canvas; rotated nose-up about the 30% chord point
  const P = (u, v) => { const X = (u - .3)*chord, Y = -v*chord; return [cx + X*ca - Y*sa, cy + X*sa + Y*ca]; };
  const xLE = P(0, 0)[0], xTE = P(1, 0)[0];
  // height of the upper and lower surface at canvas x (searching along the chord)
  const surf = (x, upper) => { let best = null;
    for (let k = 0; k <= 60; k++){ const u = k/60, v = camber(u) + (upper ? 1 : -1)*thick(u), [px, py] = P(u, v);
      if (best === null || Math.abs(px - x) < Math.abs(best[0] - x)) best = [px, py]; }
    return best[1]; };
  const lift = aoa <= 15 ? .25 + .1*aoa : .25 + .1*15 - (aoa - 15)*.28;   // lift coefficient: rises, then collapses past the stall
  // streamlines
  for (let i = -5; i <= 5; i++){
    if (!i) continue;
    const up = i < 0, y0 = cy + i*30, far = 1/(1 + Math.abs(i)*.35);
    g.strokeStyle = up ? 'rgba(127,212,255,.85)' : 'rgba(127,212,255,.45)'; g.lineWidth = 2; g.setLineDash([14, 10]);
    g.lineDashOffset = -t*(up ? 130 : 80)*(1 + .4*far*(up ? 1 : -.5));
    g.beginPath();
    for (let x = 8; x <= w - 8; x += 5){
      const xr = x - cx;
      let y = y0 - lift*9*far*Math.tanh(xr/110);                         // upwash ahead (higher), downwash behind (lower)
      y -= (up ? 1 : -1)*14*far*Math.exp(-((xr/140)**2));                // flow divides round the wing's thickness
      const wgt = x < xLE ? L.ease(L.clamp((x - xLE + 70)/70, 0, 1)) : x > xTE ? 1 - L.ease(L.clamp((x - xTE)/110, 0, 1)) : 1;
      if (wgt > 0){                                                        // never pass through the wing; ease in and out of it smoothly
        const clear = 8 + (Math.abs(i) - 1)*24, xs = L.clamp(x, xLE, xTE);
        const yc = up ? Math.min(y, surf(xs, true) - clear) : Math.max(y, surf(xs, false) + clear);
        y += (yc - y)*wgt;
      }
      if (stall && up && Math.abs(i) <= 2 && x > cx - 20)                  // separated, turbulent flow above the rear of the wing
        y += Math.sin(x*.075 + t*9 + i*2)*sev*(10 - Math.abs(i)*3)*L.clamp((x - cx + 20)/120, 0, 1);
      x === 8 ? g.moveTo(x, y) : g.lineTo(x, y);
    }
    g.stroke(); g.setLineDash([]);
  }
  // aerofoil (NACA 2412 shape)
  g.fillStyle = '#cfd8e0'; g.beginPath();
  for (let k = 0; k <= 50; k++){ const u = .5 - .5*Math.cos(Math.PI*k/50), [x, y] = P(u, camber(u) + thick(u)); k ? g.lineTo(x, y) : g.moveTo(x, y); }
  for (let k = 50; k >= 0; k--){ const u = .5 - .5*Math.cos(Math.PI*k/50), [x, y] = P(u, camber(u) - thick(u)); g.lineTo(x, y); }
  g.closePath(); g.fill();
  // stall wake: eddies peeling off the rear of the upper surface
  if (stall) for (let k = 0; k < 5; k++){
    const u = .35 + k*.16, [x, y] = P(Math.min(u, 1.15), .12 + .03*k), r = (7 + k*3)*(.4 + .6*sev);
    g.strokeStyle = `rgba(255,122,122,${.35 + .4*sev})`; g.lineWidth = 2; g.beginPath(); g.arc(x + Math.sin(t*3 + k)*3, y - Math.cos(t*4 + k)*3, r, t*5 + k, t*5 + k + 4.6); g.stroke();
  }
  // chord line and the angle of attack against the oncoming air
  const [lx, ly] = P(0, 0), [tx, ty] = P(1, 0);
  L.line(g, lx - 40, ly, lx + 120, ly, 'rgba(255,255,255,.35)', 1, [4, 4]); L.line(g, lx, ly, tx, ty, 'rgba(255,255,255,.35)', 1, [4, 4]);
  g.strokeStyle = LC.yel; g.lineWidth = 2; g.beginPath(); g.arc(lx, ly, 70, 0, a); g.stroke();
  L.text(g, 'α', lx + 82, ly + 14, 18, LC.yel);
  // lift: perpendicular to the oncoming air, acting near the quarter-chord point
  const [qx, qy] = P(.25, camber(.25) + thick(.25));
  L.arrow(g, qx, qy - 4, qx, qy - 16 - lift*42, stall ? LC.red : LC.green, 5, 16);
  L.text(g, 'Lift', qx + 30, qy - 26 - lift*38, 18, stall ? LC.red : LC.green);
  L.arrow(g, 30, h - 44, 140, h - 44, LC.muted, 2, 10); L.text(g, 'Oncoming air', 85, h - 26, 14, LC.muted);
  L.text(g, `Angle of attack α: ${aoa.toFixed(0)}°`, w - 20, 26, 20, LC.yel, 'right');
  if (stall) L.text(g, 'STALL: airflow breaks away from the top, lift collapses', w/2 + 40, h - 26, 17, LC.red);
  else L.text(g, 'Faster, lower-pressure air over the top; air turned downward behind', w/2 + 70, h - 26, 15, LC.muted);
};

// ---------- Phases of a flight: side profile
LESSON_ANIMS.phases = (g, w, h, t) => {
  const gy = h - 70, cyc = (t % 16)/16;
  const P = [['Taxi', 0, .08], ['Take-off', .08, .18], ['Climb', .18, .38], ['Cruise', .38, .6], ['Descent', .6, .78], ['Approach', .78, .92], ['Landing', .92, 1]];
  const alt = u => u < .1 ? 0 : u < .18 ? (u - .1)/.08*.05 : u < .38 ? .05 + (u - .18)/.2*.95 : u < .6 ? 1 : u < .78 ? 1 - (u - .6)/.18*.6 : u < .95 ? .4 - (u - .78)/.17*.4 : 0;
  const X = u => 30 + u*(w - 60), Y = u => gy - alt(u)*(h - 190);
  g.fillStyle = '#2e4a2c'; g.fillRect(0, gy + 8, w, h - gy - 8); L.line(g, 0, gy + 8, w, gy + 8, '#4e7a48', 2);
  g.strokeStyle = 'rgba(243,201,75,.5)'; g.setLineDash([6, 6]); g.lineWidth = 2; g.beginPath();
  for (let u = 0; u <= 1.001; u += .005) u ? g.lineTo(X(u), Y(u)) : g.moveTo(X(u), Y(u)); g.stroke(); g.setLineDash([]);
  const u = cyc, ang = Math.atan2(-(Y(u + .004) - Y(u)), X(u + .004) - X(u));
  L.planeSide(g, X(u), Y(u) + (alt(u) === 0 ? 0 : 0), ang, 1.3);
  g.font = '600 15px Barlow, Arial, sans-serif';             // measure every chip, then centre the row
  const widths = P.map(([n]) => g.measureText(n).width + 22), gap = 8, total = widths.reduce((a, b) => a + b, 0) + gap*(P.length - 1);
  let x = (w - total)/2;
  P.forEach(([n, a, b], i) => { L.chip(g, n, x + widths[i]/2, 30, u >= a && u < b); x += widths[i] + gap; });
  const cur = P.find(([, a, b]) => u >= a && u < b) || P[0];
  const tip = {Taxi: 'Steer with the rudder pedals, keep speed low', 'Take-off': 'Full power; rotate at about 55 kt', Climb: 'Best rate of climb about 80 kt', Cruise: 'Level, trimmed, typically 130–145 kt',
    Descent: 'Reduce power, keep the speed in the green arc', Approach: 'Flaps down, 60–70 kt on final', Landing: 'Flare just above the runway, touch down on the main wheels'}[cur[0]];
  L.text(g, tip, w/2, 70, 17, LC.text, 'center', 500);
};

// ---------- Wind, windsock and the runway in use
LESSON_ANIMS.windsock = (g, w, h, t) => {
  const windFrom = 270 + 110*Math.sin(t*2*Math.PI/18), spd = 12 + 4*Math.sin(t*.7);
  const cx = w/2, cy = h*.55;
  g.fillStyle = '#3a5f36'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#3a3f47'; g.fillRect(cx - 230, cy - 22, 460, 44);
  for (let x = cx - 190; x < cx + 190; x += 34) g.fillStyle = '#fff', g.fillRect(x, cy - 2, 18, 4);
  L.text(g, '09', cx - 205, cy, 18, '#fff', 'center', 700); L.text(g, '27', cx + 205, cy, 18, '#fff', 'center', 700);
  // north arrow
  L.arrow(g, 40, 80, 40, 40, LC.muted, 2, 10); L.text(g, 'N', 40, 28, 15, LC.muted);
  // windsock: points downwind, fuller in a stronger wind
  const sx = cx + 120, sy = cy - 90, toward = (windFrom + 180)*Math.PI/180, len = 30 + spd*2.4, fl = Math.sin(t*9)*3;
  L.line(g, sx, sy, sx, sy + 55, '#ddd', 3);
  g.save(); g.translate(sx, sy); g.rotate(toward - Math.PI/2);
  for (let k = 0; k < 5; k++){ g.fillStyle = k % 2 ? '#fff' : '#ff6a2a'; const x0 = k*len/5, x1 = (k + 1)*len/5, r0 = 11 - k*1.4, r1 = 11 - (k + 1)*1.4;
    g.beginPath(); g.moveTo(x0, -r0 + fl*k/5); g.lineTo(x1, -r1 + fl*(k + 1)/5); g.lineTo(x1, r1 + fl*(k + 1)/5); g.lineTo(x0, r0 + fl*k/5); g.closePath(); g.fill(); }
  g.restore();
  // wind arrow from the windward side
  const wx = Math.sin(toward), wy = -Math.cos(toward);
  L.arrow(g, 110 - wx*45, 110 - wy*45, 110 + wx*45, 110 + wy*45, LC.blue, 5, 16); L.text(g, 'Wind', 110, 172, 15, LC.blue);
  L.text(g, `Wind from ${String(Math.round(((windFrom % 360) + 360) % 360)).padStart(3, '0')}° at ${spd.toFixed(0)} kt`, w - 20, 30, 18, LC.blue, 'right');
  // runway in use: the one pointing most into the wind
  const head27 = Math.cos((windFrom - 270)*Math.PI/180), use27 = head27 >= 0;
  L.text(g, `Runway in use: ${use27 ? '27' : '09'} (take off and land into the wind)`, w/2, h - 26, 18, LC.yel);
  const k = (t % 4)/4, px = use27 ? cx + 190 - k*380 : cx - 190 + k*380;
  L.planeTop(g, px, cy, use27 ? -Math.PI/2 : Math.PI/2, 1.1);
};

// ---------- VFR minimum distances from cloud
LESSON_ANIMS.vfrmin = (g, w, h, t) => {
  const base = 150, px = 170 + 50*Math.sin(t*.6), py = 300;
  const grad = g.createLinearGradient(0, 0, 0, h); grad.addColorStop(0, '#1b4a73'); grad.addColorStop(1, '#2d6a9a'); g.fillStyle = grad; g.fillRect(0, 0, w, h);
  g.fillStyle = '#3a5f36'; g.fillRect(0, h - 40, w, 40);
  for (let k = 0; k < 5; k++) L.cloud(g, 380 + k*60 + Math.sin(t*.3 + k)*4, base - 30 + (k % 2)*12, 1.25);
  L.cloud(g, 520, 250, 1.4);
  L.planeSide(g, px, py, 0, 1.4);
  L.line(g, px, py - 12, px, base, LC.yel, 2, [5, 4]); L.text(g, '1,000 ft below cloud', px + 10, (py + base)/2, 16, LC.yel, 'left');
  L.line(g, px + 26, py, 470, py, LC.yel, 2, [5, 4]); L.text(g, '1,500 m from cloud', (px + 470)/2 + 10, py + 18, 16, LC.yel);
  L.arrow(g, 30, h - 60, w - 30, h - 60, LC.white, 2, 10); L.text(g, 'At least 5 km visibility', w/2, h - 74, 16, LC.white);
};

// ---------- Navigation: true vs magnetic heading
LESSON_ANIMS.compass = (g, w, h, t) => {
  const cx = w/2 - 60, cy = h/2 + 10, R = 150, VAR = 10, tru = (t*18) % 360, mag = (tru + VAR) % 360;
  g.strokeStyle = LC.line; g.lineWidth = 2; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI*2); g.stroke();
  for (let a = 0; a < 360; a += 10){ const r0 = a % 30 ? R - 8 : R - 16, s = Math.sin(a*Math.PI/180), c = -Math.cos(a*Math.PI/180); L.line(g, cx + s*r0, cy + c*r0, cx + s*R, cy + c*R, LC.muted, a % 30 ? 1 : 2); }
  for (const [lab, a] of [['N', 0], ['E', 90], ['S', 180], ['W', 270]]) L.text(g, lab, cx + Math.sin(a*Math.PI/180)*(R - 32), cy - Math.cos(a*Math.PI/180)*(R - 32), 20, LC.text);
  L.arrow(g, cx, cy, cx, cy - R - 30, LC.white, 3, 14); L.text(g, 'True north', cx + 8, cy - R - 44, 15, LC.white, 'left');
  const mv = -VAR*Math.PI/180; L.arrow(g, cx, cy, cx + Math.sin(mv)*(R + 30), cy - Math.cos(mv)*(R + 30), LC.red, 3, 14);
  L.text(g, 'Magnetic north', cx + Math.sin(mv)*(R + 44) - 18, cy - Math.cos(mv)*(R + 44), 15, LC.red, 'right');
  const ha = tru*Math.PI/180; L.planeTop(g, cx + Math.sin(ha)*(R*.55), cy - Math.cos(ha)*(R*.55), ha, 1.4, LC.yel);
  L.line(g, cx, cy, cx + Math.sin(ha)*(R - 20), cy - Math.cos(ha)*(R - 20), 'rgba(243,201,75,.5)', 2, [4, 4]);
  const fmt = v => String(Math.round(v) % 360).padStart(3, '0');
  L.text(g, `True heading ${fmt(tru)}°`, w - 20, 60, 18, LC.white, 'right');
  L.text(g, `Variation ${VAR}° west`, w - 20, 92, 18, LC.red, 'right');
  L.text(g, `Magnetic heading ${fmt(mag)}°`, w - 20, 124, 18, LC.yel, 'right');
  L.text(g, '"West is best, east is least"', w - 20, h - 30, 16, LC.muted, 'right', 500);
};

// ---------- Navigation: wind drift and heading correction
LESSON_ANIMS.windtri = (g, w, h, t) => {
  const A = [80, h - 70], B = [w - 120, 90], trk = Math.atan2(B[0] - A[0], -(B[1] - A[1])), wca = 14.5*Math.PI/180;
  for (let k = 0; k < 6; k++){ const y = 60 + k*60, off = ((t*40 + k*30) % 80); L.arrow(g, 10 + off, y, 60 + off, y + 18, 'rgba(79,195,255,.55)', 2, 8); }
  L.text(g, 'Wind', 30, 30, 15, LC.blue, 'left');
  L.line(g, A[0], A[1], B[0], B[1], LC.yel, 2, [8, 6]);
  g.fillStyle = LC.yel; g.beginPath(); g.arc(A[0], A[1], 6, 0, 7); g.arc(B[0], B[1], 6, 0, 7); g.fill();
  L.text(g, 'Departure', A[0], A[1] + 22, 15, LC.muted); L.text(g, 'Destination', B[0], B[1] - 22, 15, LC.muted);
  const k = (t % 9)/9, x = A[0] + (B[0] - A[0])*k, y = A[1] + (B[1] - A[1])*k, hd = trk - wca;
  L.planeTop(g, x, y, hd, 1.4);
  L.line(g, x, y, x + Math.sin(hd)*90, y - Math.cos(hd)*90, LC.white, 2, [3, 4]);
  L.text(g, 'Heading 046°: nose pointed into the wind', w - 20, h - 60, 16, LC.white, 'right');
  L.text(g, 'Track 060°: the path over the ground', w - 20, h - 34, 16, LC.yel, 'right');
  L.text(g, 'Drift correction 14° for 25 kt across a 100 kt aeroplane', w - 20, h - 8, 14, LC.muted, 'right', 500);
};

// ---------- VOR: radials and the course deviation indicator
LESSON_ANIMS.vor = (g, w, h, t) => {
  const cx = 230, cy = h/2, R = 190, k = (t % 12)/12;
  for (let a = 0; a < 360; a += 30){ const s = Math.sin(a*Math.PI/180), c = -Math.cos(a*Math.PI/180);
    L.line(g, cx + s*20, cy + c*20, cx + s*R, cy + c*R, a === 90 ? LC.yel : 'rgba(159,186,214,.35)', a === 90 ? 3 : 1);
    L.text(g, String(a).padStart(3, '0'), cx + s*(R + 16), cy + c*(R + 16), 12, a === 90 ? LC.yel : LC.muted); }
  g.fillStyle = LC.blue; g.beginPath(); for (let i = 0; i < 6; i++){ const a = i*Math.PI/3; g.lineTo(cx + 12*Math.cos(a), cy + 12*Math.sin(a)); } g.closePath(); g.fill();
  L.text(g, 'VOR', cx - 30, cy + 26, 14, LC.blue);
  // aircraft intercepts and flies outbound on the 090 radial
  const P0 = [cx + 40, cy - 150], P1 = [cx + 120, cy + 10], P2 = [cx + 190, cy];
  const bz = u => [(1 - u)**2*P0[0] + 2*(1 - u)*u*P1[0] + u*u*P2[0], (1 - u)**2*P0[1] + 2*(1 - u)*u*P1[1] + u*u*P2[1]];
  const [x, y] = bz(k), [x2, y2] = bz(Math.min(1, k + .01)); L.planeTop(g, x, y, Math.atan2(x2 - x, -(y2 - y)), 1.2, LC.yel);
  const radial = (Math.atan2(x - cx, -(y - cy))*180/Math.PI + 360) % 360, dev = L.clamp((radial - 90)/10, -1, 1);
  // CDI
  const ix = w - 140, iy = h/2, IR = 100;
  g.fillStyle = '#121418'; g.beginPath(); g.arc(ix, iy, IR, 0, 7); g.fill(); g.strokeStyle = '#555'; g.lineWidth = 6; g.stroke();
  for (let d = -5; d <= 5; d++) if (d){ g.fillStyle = '#fff'; g.beginPath(); g.arc(ix + d*15, iy + 30, 3, 0, 7); g.fill(); }
  L.line(g, ix - dev*75, iy - 70, ix - dev*75, iy + 60, LC.white, 4);
  L.text(g, 'OBS 090', ix, iy - 82, 13, LC.yel); L.text(g, 'FROM', ix + 50, iy - 20, 12, LC.muted);
  L.text(g, Math.abs(dev) < .1 ? 'Needle centred: on the radial' : 'Needle off centre: fly toward it', ix, iy + IR + 24, 15, LC.text);
};

// ---------- Airspace classes (side view)
LESSON_ANIMS.airspace = (g, w, h, t) => {
  const gy = h - 40, Y = ft => gy - ft/20000*(h - 80), big = 230, small = w - 120;
  g.fillStyle = '#2e4a2c'; g.fillRect(0, gy, w, 40);
  g.fillStyle = 'rgba(255,122,122,.12)'; g.fillRect(0, 0, w, Y(18000)); L.text(g, 'Class A: above 18,000 ft, IFR only', w/2, Y(19000), 15, LC.red);
  g.fillStyle = 'rgba(159,186,214,.08)'; g.fillRect(0, Y(18000), w, Y(1200) - Y(18000)); L.text(g, 'Class E: controlled, VFR needs no clearance', w - 20, Y(14000), 14, LC.muted, 'right');
  L.text(g, 'Class G: uncontrolled, near the ground', 20, Y(500), 13, LC.muted, 'left');
  g.fillStyle = 'rgba(79,195,255,.25)'; g.strokeStyle = LC.blue; g.lineWidth = 2;
  for (const [r, lo] of [[150, 5000], [100, 3000], [50, 0]]){ g.fillRect(big - r, Y(10000), 2*r, Y(lo) - Y(10000)); g.strokeRect(big - r, Y(10000), 2*r, Y(lo) - Y(10000)); }
  L.text(g, 'Class B / C: busy airport, clearance needed', big, Y(11000), 14, LC.blue);
  g.fillStyle = 'rgba(126,224,129,.25)'; g.strokeStyle = LC.green; g.fillRect(small - 45, Y(2500), 90, gy - Y(2500)); g.strokeRect(small - 45, Y(2500), 90, gy - Y(2500));
  L.text(g, 'Class D: towered', small, Y(3200), 14, LC.green);
  for (const x of [big, small]){ g.fillStyle = '#ccc'; g.fillRect(x - 14, gy - 4, 28, 4); }
  // a VFR flight passes over the busy airport and lands at the towered one
  const k = (t % 14)/14, X = 20 + k*(small - 20);
  const ft = k < .15 ? k/.15*11000 : k < .62 ? 11000 : k < .95 ? 11000 - (k - .62)/.33*11000 : 0;
  L.planeSide(g, X, Y(ft) - 6, k < .15 ? .5 : k > .62 && k < .95 ? -.35 : 0, 1);
  if (k > .8) L.text(g, 'Call the tower before entering Class D', small - 120, Y(5000), 14, LC.yel);
};

// ---------- Right of way: three situations
LESSON_ANIMS.rightofway = (g, w, h, t) => {
  const sc = Math.floor(t/6) % 3, k = (t % 6)/6, cx = w/2, cy = h/2 + 10;
  const titles = ['Head-on: both turn right', 'Converging: give way to the aircraft on your right', 'Overtaking: pass on the right'];
  L.text(g, titles[sc], cx, 30, 20, LC.yel);
  const turn = (k, s) => L.clamp((k - .35)/.3, 0, 1)*s;
  if (sc === 0){
    const d = 230*(1 - k*.9), off = turn(k, 1)*60;
    L.planeTop(g, cx - d, cy + off, Math.PI/2 + turn(k, .5), 2.2, LC.white); L.planeTop(g, cx + d, cy - off, -Math.PI/2 + turn(k, .5), 2.2, LC.yel);
  } else if (sc === 1){
    const ax = cx - 40, ay = cy + 180 - k*300, bx = cx + 200 - k*300, by = cy - 40;
    const give = turn(k, 1);
    L.planeTop(g, ax + give*70, ay, give*.6, 2.2, LC.white); L.text(g, 'You: give way', ax - 80, cy + 150, 15, LC.white);
    L.planeTop(g, bx, by, -Math.PI/2, 2.2, LC.yel); L.text(g, 'On your right: has right of way', cx + 170, cy - 80, 15, LC.yel);
  } else {
    const slow = [cx - 150 + k*180, cy], fast = [cx - 260 + k*420, cy + turn(k, 1)*55*(k < .8 ? 1 : (1 - k)*5)];
    L.planeTop(g, slow[0], slow[1], Math.PI/2, 2.2, LC.yel); L.planeTop(g, fast[0], fast[1], Math.PI/2 + (k > .35 && k < .55 ? .3 : 0), 2.2, LC.white);
    L.text(g, 'Slower aircraft ahead has right of way', cx, h - 30, 15, LC.muted);
  }
};

// ---------- Weight and balance: centre of gravity must stay inside the limits
LESSON_ANIMS.wb = (g, w, h, t) => {
  const steps = [['Empty aircraft', .45], ['+ pilot and front passenger', .41], ['+ two rear passengers', .55], ['+ 20 kg baggage', .64], ['+ 60 kg more baggage', .83]];
  const i = Math.floor(t/2.4) % steps.length, [label, cg] = steps[i];
  const y = h/2, x0 = 70, x1 = w - 70, X = u => x0 + u*(x1 - x0);
  L.planeSide(g, w/2, y - 40, 0, 7, 'rgba(207,216,224,.18)');
  g.fillStyle = 'rgba(126,224,129,.25)'; g.fillRect(X(.3), y + 40, X(.75) - X(.3), 24);
  L.line(g, x0, y + 52, x1, y + 52, LC.muted, 2); L.text(g, 'Forward limit', X(.3), y + 82, 14, LC.green); L.text(g, 'Aft limit', X(.75), y + 82, 14, LC.green);
  const ok = cg >= .3 && cg <= .75, col = ok ? LC.green : LC.red;
  g.fillStyle = col; g.beginPath(); g.arc(X(cg), y + 52, 13, 0, 7); g.fill(); g.fillStyle = '#0b1a2e'; g.beginPath(); g.moveTo(X(cg), y + 52); g.arc(X(cg), y + 52, 13, 0, Math.PI/2); g.lineTo(X(cg), y + 52); g.arc(X(cg), y + 52, 13, Math.PI, Math.PI*1.5); g.fill();
  L.text(g, 'CG', X(cg), y + 24, 15, col);
  L.text(g, label, w/2, 40, 20, LC.text);
  L.text(g, ok ? 'Within limits' : 'Too far aft: unsafe, the aircraft may not recover from a stall', w/2, h - 30, 17, col);
};

// ---------- Take-off distance grows with heat, height and weight
LESSON_ANIMS.tod = (g, w, h, t) => {
  const rows = [['Sea level, 15 °C, light', 1], ['Hot day, 35 °C', 1.25], ['Airfield at 5,000 ft', 1.6], ['Hot, high and heavy', 2.2]];
  const k = (t % 10)/10, rwy = 2.0, X = v => 250 + v/2.4*(w - 290);
  rows.forEach(([lab, v], i) => {
    const y = 70 + i*72, grow = L.clamp(k*4 - i*.6, 0, 1)*v, over = grow > rwy;
    L.text(g, lab, 20, y, 16, LC.text, 'left');
    g.fillStyle = '#3a3f47'; g.fillRect(X(0), y - 14, X(rwy) - X(0), 28);
    g.fillStyle = over ? LC.red : LC.yel; g.fillRect(X(0), y - 5, X(Math.min(grow, 2.38)) - X(0), 10);
    L.planeTop(g, X(Math.min(grow, 2.38)), y, Math.PI/2, .9);
    if (grow >= v - .001) L.text(g, `×${v.toFixed(2).replace(/0$/, '')}`, X(v) + 30, y, 15, over ? LC.red : LC.muted);
  });
  L.line(g, X(rwy), 40, X(rwy), 340, LC.red, 2, [5, 4]); L.text(g, 'End of runway', X(rwy), 30, 14, LC.red);
};

// ---------- Engine failure: glide to a field (ABC)
LESSON_ANIMS.glide = (g, w, h, t) => {
  const k = (t % 13)/13, gy = h - 50;
  g.fillStyle = '#2e4a2c'; g.fillRect(0, gy, w, 50);
  const fields = [[w*.55, 90, '#6c9a4a'], [w*.82, 120, '#8bbf5a'], [w*.3, 60, '#5d7f3f']];
  fields.forEach(([x, fw, c], i) => { g.fillStyle = (k > .35 && i === 1) ? LC.yel : c; g.fillRect(x - fw/2, gy, fw, 8); });
  const sx = 40, sy = 70, ex = w*.82 - 30, ey = gy - 6, x = sx + (ex - sx)*k, y = sy + (ey - sy)*L.clamp(k*1.05, 0, 1);
  L.line(g, sx, sy, ex, ey, 'rgba(243,201,75,.35)', 2, [6, 6]);
  L.planeSide(g, x, y, -.12, 1.5);
  const steps = [['A', 'Airspeed: best glide, about 76 kt', 0], ['B', 'Best field: pick a landing area', .33], ['C', 'Checklist: fuel, mixture, magnetos; then Mayday', .66]];
  steps.forEach(([l, s, a], i) => { const on = k >= a && (i === 2 || k < steps[i + 1][2]); L.chip(g, `${l}  ${s}`, w - 20 - 170, 34 + i*36, on); });
  L.text(g, 'A light aircraft like the 182 glides about 1.5 nautical miles for every 1,000 ft of height', 20, h - 18, 14, LC.muted, 'left', 500);
};

// ---------- PAPI: the pilot's view above, the light sectors seen from the side below
LESSON_ANIMS.papi = (g, w, h, t) => {
  const SET = [2.5, 2.83, 3.17, 3.5];                            // degrees, left to right; the light nearest the runway is set highest
  const stops = [3, 3.34, 3.8, 3.34, 3, 2.66, 2.2, 2.66], per = 2.2, i = Math.floor(t/per), u = L.ease(L.clamp((t/per - i)*2.5 - 1.5, 0, 1));
  const ang = stops[i % 8] + (stops[(i + 1) % 8] - stops[i % 8])*u, white = SET.filter(a => ang > a).length;
  // the runway is drawn the same at every angle: only the lights and the side view show the height
  const hy = 74, ry = 224, top = ry - 96, cx = w/2;
  g.fillStyle = LC.sky; g.fillRect(0, 0, w, hy); g.fillStyle = LC.ground; g.fillRect(0, hy, w, 176);
  g.fillStyle = '#3a3f47'; g.beginPath(); g.moveTo(cx - 74, ry); g.lineTo(cx + 74, ry); g.lineTo(cx + 24, top); g.lineTo(cx - 24, top); g.closePath(); g.fill();
  g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); L.line(g, cx, ry - 22, cx, top + 6, '#fff', 3, [12, 9]);
  for (let k = -3; k <= 3; k++) if (k){ g.fillStyle = '#fff'; g.fillRect(cx + k*18 - 5, ry - 15, 10, 11); }
  const py = ry - (ry - top)*.42;
  SET.forEach((a, k) => { const x = cx - 212 + k*36, c = ang > a ? '#ffffff' : '#ff3b3b', r = g.createRadialGradient(x, py, 2, x, py, 24);
    r.addColorStop(0, c); r.addColorStop(.35, ang > a ? 'rgba(255,255,255,.45)' : 'rgba(255,59,59,.5)'); r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r; g.fillRect(x - 24, py - 24, 48, 48); g.fillStyle = c; g.beginPath(); g.arc(x, py, 8, 0, 7); g.fill(); });
  L.text(g, 'PAPI', cx - 158, py + 34, 15, LC.white);
  const [msg, col] = [['Too low: four red', LC.red], ['Slightly low: one white, three red', LC.orange], ['On the glide path: two white, two red', LC.green], ['Slightly high: three white, one red', LC.orange], ['Too high: four white', LC.red]][white];
  g.fillStyle = '#0b1a2e'; g.fillRect(0, 250, w, 44); L.text(g, msg, cx, 273, 22, col, 'center', 700);
  // side view: five sectors, angles exaggerated
  const gx = w - 90, gy = h - 26, A = a => (a - 3)*9*Math.PI/180 + .2, R = 660;
  const edges = [2.08, ...SET, 3.95], cols = ['rgba(255,59,59,.5)', 'rgba(255,140,90,.38)', 'rgba(126,224,129,.4)', 'rgba(255,210,170,.32)', 'rgba(255,255,255,.4)'];
  g.save(); g.beginPath(); g.rect(0, 294, w, gy - 294); g.clip();
  for (let k = 0; k < 5; k++){ g.fillStyle = cols[k]; g.beginPath(); g.moveTo(gx, gy); g.lineTo(gx - R*Math.cos(A(edges[k])), gy - R*Math.sin(A(edges[k]))); g.lineTo(gx - R*Math.cos(A(edges[k + 1])), gy - R*Math.sin(A(edges[k + 1]))); g.closePath(); g.fill(); }
  L.line(g, gx, gy, gx - R*Math.cos(A(3)), gy - R*Math.sin(A(3)), LC.green, 2, [8, 6]); g.restore();
  g.fillStyle = '#2e4a2c'; g.fillRect(0, gy, w, 26); g.fillStyle = '#5a616b'; g.fillRect(gx - 40, gy, 130, 6);
  for (let k = 0; k < 4; k++){ g.fillStyle = '#e8eef5'; g.fillRect(gx - 12 + k*8, gy - 6, 6, 6); }
  const D = 300; L.planeSide(g, gx - D*Math.cos(A(ang)), gy - D*Math.sin(A(ang)), -.08, 1.5, LC.yel);
  L.text(g, `${ang.toFixed(1)}°`, gx - D*Math.cos(A(ang)) + 46, gy - D*Math.sin(A(ang)) - 14, 16, LC.yel);
};

// ---------- ILS glide slope: the radio beam from the side, and what the needle shows
LESSON_ANIMS.glideslope = (g, w, h, t) => {
  const gy = h - 46, gx = w - 120, SL = .27, k = (t % 16)/16, X0 = 46, len = gx - X0;
  const beam = (a, b, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(gx, gy); g.lineTo(0, gy - gx*a); g.lineTo(0, gy - gx*b); g.closePath(); g.fill(); };
  beam(SL, SL + .13, 'rgba(79,195,255,.28)'); beam(SL - .13, SL, 'rgba(255,179,71,.28)');
  L.line(g, gx, gy, 0, gy - gx*SL, LC.green, 3, [10, 7]);
  g.fillStyle = '#2e4a2c'; g.fillRect(0, gy, w, 46); g.fillStyle = '#5a616b'; g.fillRect(gx - 30, gy, 150, 8);
  L.line(g, gx + 4, gy, gx + 4, gy - 30, LC.white, 4); for (const y of [12, 22]) L.line(g, gx - 5, gy - y, gx + 13, gy - y, LC.white, 3);
  L.text(g, 'Glide slope antenna', gx + 22, gy - 46, 14, LC.white);
  for (const [n, f] of [[1, .7], [2, .4], [3, .1]]){ const x = X0 + len*f, y = gy - (gx - x)*SL; L.line(g, x, gy, x, y, 'rgba(159,186,214,.45)', 1, [3, 4]);
    L.text(g, `${n} NM`, x, gy + 16, 14, LC.muted); L.text(g, `about ${n*300} ft`, x, gy + 34, 14, LC.text); }
  L.text(g, '90 Hz lobe', 62, gy - (gx - 62)*(SL + .065), 14, LC.blue); L.text(g, '150 Hz lobe', 66, gy - (gx - 66)*(SL - .075), 14, LC.orange);
  // the aircraft drifts above the path, corrects, drifts below, then settles on it
  const devAt = q => q < .85 ? Math.sin(q/.85*Math.PI*2)*(1 - q*.45) : 0;    // -1 to 1 = full needle deflection
  const at = q => { const x = X0 + 30 + (len - 70)*q; return [x, gy - (gx - x)*(SL + .085*devAt(q))]; };
  const [x, y] = at(k), [x2, y2] = at(Math.min(1, k + .01)), dev = devAt(k); L.planeSide(g, x, y - 4, -Math.atan2(y2 - y, Math.max(1, x2 - x))*.6, 1.5, LC.yel);
  // instrument
  const ix = w - 118, iy = 116, R = 92; g.fillStyle = '#121418'; g.beginPath(); g.arc(ix, iy, R, 0, 7); g.fill(); g.strokeStyle = '#555'; g.lineWidth = 6; g.stroke();
  for (const d of [-2, -1, 1, 2]){ g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(ix, iy + d*28, 4, 0, 7); g.stroke(); }
  L.line(g, ix - 14, iy, ix + 14, iy, LC.muted, 2); L.line(g, ix, iy - 70, ix, iy + 70, 'rgba(255,255,255,.35)', 2);
  L.line(g, ix - 66, iy + dev*62, ix + 66, iy + dev*62, LC.yel, 5);
  const [msg, col] = Math.abs(dev) < .15 ? ['On the glide slope', LC.green] : dev > 0 ? ['Too high: fly down', LC.orange] : ['Too low: fly up', LC.red];
  L.text(g, msg, ix, iy + R + 24, 18, col, 'center', 700);
};

// ---------- DOM cycles: highlight one step at a time ("one") or fill up progressively ("fill")
LESSON_ANIMS.cycle = (el, t) => {
  const steps = el.querySelectorAll('.step'), per = +(el.dataset.period || 1.5), mode = el.dataset.mode || 'one';
  const n = steps.length, hold = mode === 'fill' ? 3 : 0, i = el._manual !== undefined ? el._manual : Math.floor(t/per) % (n + hold);   // audio drives the highlight while it plays
  steps.forEach((s, k) => { s.classList.toggle('on', k === i); s.classList.toggle('done', mode === 'fill' ? k < i : false); });
  const d = el.querySelector('.desc'); if (d){ const cur = steps[Math.min(i, n - 1)]; if (cur && d.textContent !== cur.dataset.desc) d.textContent = cur.dataset.desc || ''; }
};

// ---------- Transponder squawk codes
LESSON_ANIMS.squawk = (el, t) => {
  const codes = [['1200', 'VFR flight in the United States'], ['7000', 'VFR flight in Europe'], ['7700', 'Emergency'], ['7600', 'Radio failure'], ['7500', 'Unlawful interference (hijack)']];
  const [c, m] = codes[Math.floor(t/2.8) % codes.length], code = el.querySelector('.sq-code'), mean = el.querySelector('.sq-mean');
  if (code.textContent !== c){ code.textContent = c; mean.textContent = m; el.classList.toggle('alert', c[0] === '7' && c !== '7000'); }
};

// ---------- Spoken audio (browser speech synthesis: no files or API keys needed)
// A <button class="listen" data-for="selector"> speaks each .step of that element in turn and highlights it while speaking;
// data-text="..." speaks a fixed text instead. Steps can carry data-speak (how to say it) and class "atc" for the tower voice.
const LessonAudio = (() => {
  const ok = typeof window !== 'undefined' && 'speechSynthesis' in window;
  let run = 0, activeBtn = null, voices = [];
  const loadVoices = () => { voices = ok ? speechSynthesis.getVoices().filter(v => /^en/i.test(v.lang)) : []; };
  if (ok){ loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
  // Pick natural voices by name, never the novelty ones (macOS lists voices like "Albert", "Bad News" and "Zarvox" as en-US).
  // Pilot: an American male voice. Tower: a British voice. The two are always different.
  const NOVELTY = /albert|bad news|bahh|bells|boing|bubbles|cellos|good news|jester|organ|superstar|trinoids|whisper|wobble|zarvox|junior|ralph|kathy|fred|grandma|grandpa|eddy|flo|reed|rocko|sandy|shelley/i;
  const PREFER = {
    pilot: ['Microsoft Guy', 'Microsoft Andrew', 'Microsoft Christopher', 'Microsoft Eric', 'Microsoft David', 'Google US English', 'Aaron', 'Alex', 'Tom', 'Evan', 'Nathan'],
    atc:   ['Microsoft Sonia', 'Microsoft Libby', 'Microsoft Ryan', 'Google UK English Female', 'Google UK English Male', 'Serena', 'Kate', 'Martha', 'Daniel', 'Arthur'],
  };
  const pickVoice = (role, avoid) => {
    const usable = voices.filter(v => !NOVELTY.test(v.name) && v !== avoid);
    for (const name of PREFER[role]){ const v = usable.find(x => x.name.startsWith(name)); if (v) return v; }
    const lang = role === 'atc' ? /en-GB/i : /en-US/i;
    return usable.find(v => lang.test(v.lang)) || usable[0] || null;
  };
  let chosen = null;                                               // chosen once, then kept: the pilot always sounds the same, the tower always different
  const voiceFor = role => {
    if (!chosen && voices.length){ const atc = pickVoice('atc'); chosen = {atc, pilot: pickVoice('pilot', atc)}; }
    return chosen ? chosen[role === 'atc' ? 'atc' : 'pilot'] : null;
  };
  const say = (text, role) => new Promise(res => {
    const u = new SpeechSynthesisUtterance(text), v = voiceFor(role);
    if (v) u.voice = v; u.lang = v ? v.lang : 'en-GB';
    u.rate = role === 'atc' ? 1.0 : 1.05; u.pitch = 1;          // natural voices sound best at their own pitch
    u.onend = u.onerror = () => res(); speechSynthesis.speak(u);
  });
  const pause = ms => new Promise(r => setTimeout(r, ms));
  let clip = null;
  const playClip = src => new Promise(res => {                    // a recorded clip; resolves when it ends (or fails)
    clip = new Audio(src); clip.onended = clip.onerror = () => res(); clip.play().catch(() => res()); });
  const CLIPS = 'audio/phonetic/';
  const label = (btn, playing) => { btn.textContent = playing ? '■ Stop' : btn.dataset.label; btn.classList.toggle('playing', playing); };
  const stop = () => { run++; if (ok) speechSynthesis.cancel(); if (clip){ clip.pause(); clip = null; } document.querySelectorAll('[data-anim]').forEach(el => { delete el._manual; }); if (activeBtn) label(activeBtn, false); activeBtn = null; };
  const play = async btn => {
    stop(); const me = run; activeBtn = btn; label(btn, true);
    if (btn.dataset.clips){                                       // a list of recorded words; "," adds a pause
      for (const word of btn.dataset.clips.split(' ')){ if (me !== run) return; if (word === ',') { await pause(500); continue; } await playClip(CLIPS + word + '.mp3'); await pause(120); }
    }
    else if (btn.dataset.text){ for (const part of btn.dataset.text.split('|')){ if (me !== run) return; await say(part.trim(), btn.dataset.role); await pause(250); } }
    else {
      const el = btn.closest('section').querySelector(btn.dataset.for), steps = [...el.querySelectorAll('.step')];
      for (let i = 0; i < steps.length; i++){
        if (me !== run) return; el._manual = i;
        const s = steps[i];
        if (s.dataset.clip) await playClip(CLIPS + s.dataset.clip + '.mp3');
        else await say(s.dataset.speak || s.textContent, s.classList.contains('atc') ? 'atc' : 'pilot');
        await pause(+(btn.dataset.gap || 250));
      }
      if (me === run) await pause(800);
    }
    if (me === run) stop();
  };
  const playOne = async step => {                                   // click a single letter to hear it
    stop(); const me = run, el = step.closest('[data-anim]'); el._manual = [...el.querySelectorAll('.step')].indexOf(step);
    await playClip(CLIPS + step.dataset.clip + '.mp3'); await pause(400); if (me === run) stop(); };
  if (typeof document !== 'undefined') document.addEventListener('click', e => {
    const one = e.target.closest('.step[data-clip]'); if (one){ playOne(one); return; }
    const btn = e.target.closest('button.listen'); if (!btn) return;
    e.preventDefault(); btn.blur(); if (btn === activeBtn) stop(); else play(btn);
  });
  const init = () => document.querySelectorAll('button.listen').forEach(b => { b.dataset.label = b.textContent; if (!ok && !b.dataset.clips && !b.dataset.for){ b.disabled = true; b.title = 'This browser cannot speak'; } });
  return {ok, stop, init};
})();
