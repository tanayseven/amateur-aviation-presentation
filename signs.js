/* Airfield signs for the 3D airport, drawn in the ICAO style: location signs (yellow on black), direction, destination and
   information signs (black on yellow), boundary signs (black pattern on yellow), mandatory signs (white on red), and the same
   panels painted flat on the pavement.
   A sign is a row of cells, each [kind, ...items]; an item is text or an arrow: '<' left, '>' right, '^' ahead.
   heading is the way the reading pilot travels (N = -z, E = +x, S = +z, W = -x), so an upright sign faces the other way. */
const SIGN_TURN = {N: 0, E: -Math.PI/2, S: Math.PI, W: Math.PI/2};
const SIGN_KINDS = {
  loc:  {bg: '#0b0b0b', ink: '#ffd800'},     // where you are
  dir:  {bg: '#ffd800', ink: '#0b0b0b'},     // which way to go; also destinations and information
  man:  {bg: '#c8202a', ink: '#ffffff'},     // do not pass without clearance
  vac:  {bg: '#ffd800', ink: '#0b0b0b'},     // runway vacated: the holding-position pattern
  ils:  {bg: '#ffd800', ink: '#0b0b0b'},     // ILS critical area boundary: a ladder pattern
};

function buildSigns(T, {group, mat, canvasTex}){
  const H = 128, PAD = 26, GAP = 14, ARROW = 74, FONT = 'bold 92px Arial, sans-serif', SMALL = 'bold 44px Arial, sans-serif';
  const probe = document.createElement('canvas').getContext('2d');
  const isArrow = s => '<>^'.includes(s);
  const lines = s => s.split('\n');
  const width = s => { if (isArrow(s)) return ARROW; probe.font = s.includes('\n') ? SMALL : FONT; return Math.max(...lines(s).map(l => probe.measureText(l).width)); };
  const cellWidth = ([kind, ...items]) => kind === 'vac' || kind === 'ils' ? 210 : Math.max(H, PAD*2 + items.reduce((w, s) => w + width(s), 0) + GAP*(items.length - 1));
  const arrow = (g, x, turn, ink) => {        // drawn pointing left, then turned
    g.save(); g.translate(x + ARROW/2, H/2); g.rotate(turn); g.strokeStyle = ink; g.lineWidth = 13; g.lineCap = 'butt'; g.lineJoin = 'miter';
    g.beginPath(); g.moveTo(36, 0); g.lineTo(-28, 0); g.stroke(); g.beginPath(); g.moveTo(-4, -28); g.lineTo(-31, 0); g.lineTo(-4, 28); g.stroke(); g.restore();
  };
  const texture = cells => {
    const ws = cells.map(cellWidth), W = Math.round(ws.reduce((a, b) => a + b, 0));
    const tex = canvasTex(W, H, g => {
      let x = 0;
      cells.forEach(([kind, ...items], i) => {
        const {bg, ink} = SIGN_KINDS[kind], w = ws[i];
        g.fillStyle = bg; g.fillRect(x, 0, w, H);
        if (kind === 'vac'){                  // two solid and two dashed lines, as painted at the holding position
          g.fillStyle = ink; for (const y of [22, 44]) g.fillRect(x + 8, y, w - 16, 9);
          for (const y of [70, 92]) for (let k = 0; k < 5; k++) g.fillRect(x + 12 + k*39, y, 26, 9);
        } else if (kind === 'ils'){
          g.fillStyle = ink; for (const y of [38, 81]) g.fillRect(x + 8, y, w - 16, 9);
          for (let k = 0; k < 4; k++) for (const d of [0, 16]) g.fillRect(x + 24 + k*46, 38, 8, 48);
        } else {
          let cx = x + (w - items.reduce((s, it) => s + width(it), 0) - GAP*(items.length - 1))/2;
          for (const it of items){
            if (isArrow(it)) arrow(g, cx, {'<': 0, '^': Math.PI/2, '>': Math.PI}[it], ink);
            else { const L = lines(it); g.fillStyle = ink; g.font = L.length > 1 ? SMALL : FONT; g.textAlign = L.length > 1 ? 'center' : 'left'; g.textBaseline = 'middle';
              L.forEach((l, k) => g.fillText(l, L.length > 1 ? cx + width(it)/2 : cx, H/2 + 5 + (k - (L.length - 1)/2)*50)); }
            cx += width(it) + GAP;
          }
        }
        if (kind === 'loc' && cells.length === 1){ g.strokeStyle = ink; g.lineWidth = 6; g.strokeRect(x + 9, 9, w - 18, H - 18); }
        if (i){ g.fillStyle = '#0b0b0b'; g.fillRect(x - 2, 0, 4, H); }
        x += w;
      });
    });
    return {tex, ratio: W/H};
  };
  const body = mat('signs', '#7c858f'), leg = mat('signs', '#d08a2a');
  const put = (geo, m, parent, x, y, z) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  // upright sign: kept low so wings pass over it, and lit from inside so it still reads at night
  const upright = (cells, x, z, heading, h = .19) => {
    const {tex, ratio} = texture(cells), w = h*ratio, g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = SIGN_TURN[heading]; group.add(g);
    put(new T.BoxGeometry(w + .02, h + .02, .05), body, g, 0, .04 + h/2, -.03);
    const face = put(new T.PlaneGeometry(w, h), mat('signs', '#ffffff', {map: tex, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: .35, roughness: .6}, true), g, 0, .04 + h/2, 0); face.castShadow = false;
    for (const s of w > .3 ? [-1, 1] : [0]) put(new T.CylinderGeometry(.012, .012, .04, 6), leg, g, s*w*.35, .02, -.03);
  };
  // the same panel painted on the pavement, upright for a pilot travelling along heading
  const painted = (cells, x, z, heading, h = .22) => {
    const {tex, ratio} = texture(cells), g = new T.Group(); g.position.set(x, .0335, z); g.rotation.y = SIGN_TURN[heading]; group.add(g);
    const p = put(new T.PlaneGeometry(h*ratio, h), mat('signs', '#ffffff', {map: tex, roughness: .9}, true), g, 0, 0, 0); p.rotation.x = -Math.PI/2; p.castShadow = false; p.receiveShadow = true;
  };

  // ---------- every taxiway-to-runway link: mandatory sign on the way in, "runway vacated" sign on the way out
  for (const [x, name, rwy] of [[-17, 'A1', '09'], [-6, 'A2', '09-27'], [17, 'A4', '27']]){
    upright([['man', rwy], ['loc', name]], x - .78, -6.42, 'N');
    upright([['loc', name], ['vac']], x + .74, -6.48, 'S');
  }
  // ---------- leaving the runway on A2: which way along A, and the ILS critical area boundary
  upright([['dir', '<', 'A'], ['loc', 'A2'], ['dir', 'A', '>']], -6.86, -5.92, 'S');
  upright([['ils']], -5.24, -5.95, 'S');
  painted([['loc', 'A2']], -5.8, -5.95, 'S'); painted([['dir', 'A', '>']], -6.21, -5.95, 'S', .19);
  // ---------- eastbound on A, coming up to link D
  upright([['loc', 'A'], ['dir', 'D', '>']], -2.5, -5.68, 'E');
  upright([['dir', 'APRON', '>']], -2.5, -4.2, 'E');
  upright([['dir', 'NOISE ABATEMENT\nRWY 09 CLIMB 2000 FT']], -3.45, -5.86, 'E', .21);
  upright([['dir', 'VOR CHECK\n113.6 MHZ']], -3.45, -4.2, 'E', .21);
  painted([['loc', 'A']], -3.1, -5.18, 'E'); painted([['dir', 'D', '>']], -3.1, -4.8, 'E', .19);
  // ---------- around the rest of the airfield
  upright([['loc', 'A'], ['dir', 'A1', '<']], -13.2, -4.3, 'W');
  upright([['dir', 'C', '>'], ['loc', 'A']], -16.7, -4.3, 'E');
  upright([['loc', 'A']], 9, -5.7, 'E'); upright([['dir', '^', '27'], ['loc', 'A']], 12.5, -4.3, 'E');
  upright([['loc', 'B'], ['dir', 'RAMP', '>']], -10.7, -1.5, 'E'); upright([['loc', 'B'], ['dir', 'APRON', '>']], 2.3, -1.5, 'E');
  upright([['dir', 'FUEL', '>']], 10.6, -1.5, 'E'); upright([['loc', 'B']], 7, -2.9, 'E');
}
