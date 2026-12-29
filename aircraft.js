/* Airframe shape helpers, and the aircraft models that are not split into teaching parts:
   the Cessna 182 Skylane (title slide, piston engine slide) and the ATR 72 (turboprop slide).
   Aircraft are built in metres with the nose toward +x, the ground at y = 0 and the span along z.
   A station s is a distance aft of the nose; X(s) turns it into a world x. */

function airframeKit(T, X){
  // ---------- lofting helpers ------------------------------------------------
  const geoFrom = (pos, idx) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  function loftRings(rings, capStart=true, capEnd=true, flip=true){
    const M = rings[0].length, pos = [], idx = [];
    rings.forEach(r => r.forEach(p => pos.push(p[0], p[1], p[2])));
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < M; j++){
      const a = i*M + j, b = i*M + (j+1)%M, c = (i+1)*M + j, d = (i+1)*M + (j+1)%M;
      flip ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d);
    }
    const cap = (i, fl) => {
      const r = rings[i], cx = r.reduce((s,p)=>s+p[0],0)/M, cy = r.reduce((s,p)=>s+p[1],0)/M, cz = r.reduce((s,p)=>s+p[2],0)/M;
      const ci = pos.length/3; pos.push(cx, cy, cz);
      for (let j = 0; j < M; j++){ const a = i*M + j, b = i*M + (j+1)%M; (fl !== flip) ? idx.push(ci, b, a) : idx.push(ci, a, b); }
    };
    if (capStart) cap(0, true); if (capEnd) cap(rings.length - 1, false);
    return geoFrom(pos, idx);
  }
  // fuselage cross-section: superellipse between bottom b and top t, half-width w, squareness n
  const RN = 40;
  const ring = (x, b, t, w, n, phi0=0, phi1=360, steps=RN) => {
    const yc = (b+t)/2, hh = (t-b)/2, out = [];
    for (let k = 0; k < steps; k++){
      const f = (phi0 + (phi1-phi0)*k/(phi1 === 360 && phi0 === 0 ? steps : steps-1))*Math.PI/180, c = Math.cos(f), s = Math.sin(f);
      out.push([x, yc + hh*Math.sign(s)*Math.abs(s)**(2/n), w*Math.sign(c)*Math.abs(c)**(2/n)]);
    }
    return out;
  };
  const lerpKeys = (keys, s) => {        // keys: [s, b, t, w, n]
    for (let i = 0; i < keys.length - 1; i++){ const A = keys[i], B = keys[i+1];
      if (s >= A[0] && s <= B[0]){ const f = (s - A[0])/(B[0] - A[0]); return A.map((v,k) => v + (B[k]-v)*f); } }
    return keys[keys.length-1];
  };
  // a skin patch laid just outside the fuselage between stations s0..s1 and angles phi0..phi1 (degrees)
  const skinPatch = (keys, s0, s1, phi0, phi1, off) => {
    const rings = [];
    for (let s = s0; s <= s1 + 1e-6; s += (s1 - s0)/10){
      const [, b, t, w, n] = lerpKeys(keys, s);
      rings.push(ring(X(s), b - off, t + off, w + off, n, phi0, phi1, 9));
    }
    const pos = [], idx = [], M = 9;
    rings.forEach(r => r.forEach(p => pos.push(...p)));
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < M - 1; j++){ const a = i*M+j, b = a+1, c = a+M, d = c+1; idx.push(a, b, c, b, d, c); }
    return geoFrom(pos, idx);
  };
  // NACA 4-digit section between chord fractions u0..u1 -> closed loop of [u, v]
  const naca = (u0, u1, t, m=0, p=.4, K=14) => {
    const pt = u => { const yt = 5*t*(0.2969*Math.sqrt(u) - 0.126*u - 0.3516*u*u + 0.2843*u**3 - 0.1036*u**4);
      const yc = m ? (u < p ? m/(p*p)*(2*p*u - u*u) : m/((1-p)**2)*((1-2*p) + 2*p*u - u*u)) : 0; return [yc + yt, yc - yt]; };
    const us = []; for (let k = 0; k <= K; k++) us.push(u0 + (u1-u0)*(1 - Math.cos(Math.PI*k/K))/2);
    const up = us.map(u => [u, pt(u)[0]]), lo = us.slice(1, -1).reverse().map(u => [u, pt(u)[1]]);
    return up.concat(lo);
  };
  // loft lifting-surface sections. axis 'z': span along z (wing, stabilizer). axis 'y': span along y (fin).
  const surface = (secs, axis, cap=true) => loftRings(secs.map(S => naca(S.u0 ?? 0, S.u1 ?? 1, S.t, S.m || 0).map(([u, v]) =>
    axis === 'z' ? [S.le[0] - u*S.c, S.le[1] + v*S.c, S.le[2]] : [S.le[0] - u*S.c, S.le[1], S.le[2] + v*S.c])), cap, cap, axis === 'z');
  return {geoFrom, loftRings, ring, lerpKeys, skinPatch, naca, surface};
}

// Builds the mesh and rod helpers for one model.
function airframeParts(T, root){
  const mat = (color, o = {}) => new T.MeshStandardMaterial(Object.assign({color, roughness: .4, metalness: .1}, o));
  const mesh = (geo, m, x = 0, y = 0, z = 0, parent = root) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o; };
  const rod = (a, b, r, m, flat = 1) => { const A = new T.Vector3(...a), B = new T.Vector3(...b), o = mesh(new T.CylinderGeometry(r, r, A.distanceTo(B), 14), m);
    o.position.copy(A).add(B).multiplyScalar(.5); o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), B.clone().sub(A).normalize()); o.scale.x = flat; return o; };
  const wheel = (x, r, w, z, tyre, hub, y = r) => { mesh(new T.CylinderGeometry(r, r, w, 28), tyre, x, y, z).rotation.x = Math.PI/2; mesh(new T.CylinderGeometry(r*.5, r*.5, w + .012, 18), hub, x, y, z).rotation.x = Math.PI/2; };
  // propeller turning about x; blade = [[radius, chord], ...] from root to tip
  const propeller = (x, y, z, n, blade, bladeM, tipM, twist, tip) => {
    const g = new T.Group(); g.position.set(x, y, z); root.add(g);
    const shape = pts => { const s = new T.Shape(); s.moveTo(-pts[0][1]*.55, pts[0][0]); pts.forEach(([r, c]) => s.lineTo(-c*.55, r)); pts.slice().reverse().forEach(([r, c]) => s.lineTo(c*.45, r)); return s; };
    const geo = (pts, d) => { const e = new T.ExtrudeGeometry(shape(pts), {depth: d, bevelEnabled: false}); e.translate(0, 0, -d/2); e.rotateY(Math.PI/2); return e; };
    const R = blade[blade.length - 1][0], main = geo(blade, R*.022), end = geo(blade.filter(([r]) => r >= tip), R*.026);
    for (let i = 0; i < n; i++){ const p = new T.Group(); p.rotation.x = i/n*Math.PI*2; g.add(p); mesh(main, bladeM, 0, 0, 0, p).rotation.y = twist; mesh(end, tipM, 0, 0, 0, p).rotation.y = twist; }
    return g;
  };
  return {mat, mesh, rod, wheel, propeller};
}

// Cessna 182 Skylane: length 8.84 m (29 ft), span 10.97 m (36 ft), height 2.84 m (9 ft 4 in).
// High strutted wing, constant chord inboard and tapered outboard, and a three-blade constant-speed propeller.
// The colour-coded version in five parts is buildPlane in index.html: change both together.
// o.engineMat replaces the cowling paint, so an engine slide can make it glow.
function buildSkylane(T, o = {}){
  const root = new T.Group(), X = s => 4.1 - s, {mat, mesh, rod, wheel, propeller} = airframeParts(T, root);
  const {loftRings, ring, lerpKeys, skinPatch, surface} = airframeKit(T, X);
  const white = mat('#eef1f5'), red = mat('#a8232f', {side: T.DoubleSide}), navy = mat('#1d3557', {side: T.DoubleSide}), glass = mat('#1f4a70', {roughness: .06, metalness: .55});
  const dark = mat('#20242b', {roughness: .7}), chrome = mat('#d4d9df', {metalness: .8, roughness: .22}), grey = mat('#8f98a2', {metalness: .4}), tyre = mat('#1c2026', {roughness: .9});
  // [station, bottom, top, half-width, squareness]
  const FK = [
    [.38, .98, 1.50, .33, 2.5], [.50, .84, 1.60, .45, 2.7], [.80, .72, 1.67, .53, 3.0], [1.20, .64, 1.71, .565, 3.2],
    [1.60, .59, 1.74, .585, 3.3], [1.85, .57, 1.78, .59, 3.4], [2.10, .56, 1.89, .595, 3.4], [2.32, .55, 2.00, .60, 3.4],
    [2.56, .55, 2.08, .605, 3.4], [3.00, .55, 2.10, .605, 3.4], [3.60, .57, 2.10, .595, 3.4], [4.20, .63, 2.06, .56, 3.2],
    [4.65, .72, 1.98, .49, 3.0], [5.10, .81, 1.87, .41, 2.8], [5.70, .93, 1.73, .31, 2.6], [6.40, 1.06, 1.60, .215, 2.4],
    [7.10, 1.17, 1.50, .14, 2.3], [7.80, 1.25, 1.43, .08, 2.2], [8.30, 1.30, 1.38, .035, 2.0]];
  const hull = (s0, s1) => { const out = [], n = Math.round((s1 - s0)/.08); for (let i = 0; i <= n; i++){ const s = s0 + (s1 - s0)*i/n, [, b, t, w, q] = lerpKeys(FK, s); out.push(ring(X(s), b, t, w, q)); } return out; };
  const patch = (s0, s1, a, b, m, off = .006) => mesh(skinPatch(FK, s0, s1, a, b, off), m);
  mesh(loftRings(hull(1.6, 8.3)), white);
  mesh(loftRings(hull(.38, 1.6), true, false), o.engineMat || white);                                   // cowling
  patch(1.87, 2.50, 22, 158, glass);                                                                   // windshield
  for (const [a, b] of [[8, 46], [134, 172]]){ patch(2.62, 3.48, a, b, glass); patch(3.62, 4.18, a + 3, b - 3, glass); }
  patch(4.26, 4.86, 42, 138, glass);                                                                   // rear "Omni-Vision" window
  const s0 = o.engineMat ? 1.62 : 1.0;                                                                  // stripes start behind a glowing cowling
  for (const [a, b, m, off] of [[-16, -6, red, .005], [186, 196, red, .005], [-21, -18, navy, .005], [198, 201, navy, .005]]) for (let i = 0; i < 12; i++) patch(s0 + (7.9 - s0)*i/12, s0 + (7.9 - s0)*(i + 1)/12, a, b, m, off + .004);   // short patches hug the hull
  for (const z of [.603, -.603]){
    for (const s of [2.56, 3.55]) mesh(new T.BoxGeometry(.012, 1.2, .008), grey, X(s), 1.26, z);         // door edges
    mesh(new T.BoxGeometry(.13, .025, .025), chrome, X(3.32), 1.36, z*1.01);
  }
  // cowling details: cooling inlets, carburettor air intake, cowl flaps, twin exhaust stacks
  for (const z of [.25, -.25]){ const g = mesh(new T.CylinderGeometry(.09, .09, .03, 24), dark, X(.385), 1.27, z); g.rotation.z = Math.PI/2; g.scale.z = 1.15; }
  mesh(new T.BoxGeometry(.05, .1, .24), dark, X(.48), .93, 0);
  for (const z of [.27, -.27]){ mesh(new T.BoxGeometry(.3, .012, .26), white, X(1.5), .57, z).rotation.z = .22; rod([X(1.25), .68, z*.8], [X(1.48), .5, z*.8], .034, chrome); }
  const spin = new T.LatheGeometry([[.215, 0], [.21, .08], [.175, .2], [.11, .3], [.04, .37], [0, .38]].map(([r, a]) => new T.Vector2(r, a)), 32); spin.rotateZ(-Math.PI/2);
  mesh(spin, chrome, X(.38), 1.27, 0);
  const prop = propeller(X(.26), 1.27, 0, 3, [[.1, .1], [.3, .16], [.55, .165], [.78, .14], [.92, .11], [1.0, .05]], dark, mat('#f1f3f5'), .34, .9);

  // wing: constant chord inboard, tapered outboard
  const WY = 2.12, dih = Math.tan(1.73*Math.PI/180), HX = X(3.76);
  const sec = z => { const a = Math.abs(z), y = WY + a*dih, f = Math.max(0, Math.min(1, (a - 2.6)/2.7));
    return a > 5.31 ? {le: [X(3.1), y + .012, z], c: .96, t: .07, m: .02} : {le: [X(2.52 + .5*f), y, z], c: 1.63 - .5*f, t: .12, m: .02}; };
  const cut = z => { const S = sec(z); return (S.le[0] - HX)/S.c; };
  const wing = (zs, m, part) => mesh(surface(zs.slice().sort((a, b) => a - b).map(z => Object.assign(sec(z), part === 'fixed' ? {u1: cut(z)} : {u0: cut(z) + (part === 'moving' ? .014 : 0)})), 'z'), m);
  wing([-5.3, -2.6, 0, 2.6, 5.3], white, 'fixed'); wing([-.62, 0, .62], white, 'rear');
  for (const s of [1, -1]){
    wing([5.3*s, 5.485*s], red, 'fixed'); wing([5.18*s, 5.3*s, 5.485*s], red, 'rear');
    wing([.65*s, 2.62*s], white, 'moving'); wing([2.66*s, 5.16*s], white, 'moving');                   // flap, aileron
    rod([X(3.2), .74, s*.57], [X(3.24), WY + 2.6*dih - .05, s*2.6], .036, white, 2.5);
    mesh(new T.SphereGeometry(.045, 12, 8), s > 0 ? mat('#3fd36a', {emissive: '#1f8a3a'}) : mat('#ff4a4a', {emissive: '#a01818'}), X(3.2), WY + 5.48*dih + .02, s*5.5);
    mesh(new T.CylinderGeometry(.045, .045, .014, 16), grey, X(2.95), WY + 1.5*dih + .125, s*1.5);      // fuel cap
  }
  mesh(new T.BoxGeometry(.04, .07, .34), mat('#fff8e0', {emissive: '#d8cfa8', roughness: .1}), X(2.53), WY + 3*dih, -3.0);
  rod([X(2.4), 2.06, -3.8], [X(2.85), 2.06, -3.8], .012, grey);                                        // pitot tube
  rod([X(4.0), 2.08, .18], [X(4.18), 2.42, .18], .011, dark); rod([X(4.0), 2.08, -.18], [X(4.18), 2.42, -.18], .011, dark);

  // tail: swept fin with dorsal fillet, stabilizer, and the movable surfaces behind a hinge gap
  const TY = 1.32, EH = X(8.02), hs = z => { const f = Math.abs(z)/1.78; return {le: [X(7.2 + .34*f), TY, z], c: 1.44 - .42*f, t: .1}; }, eu = z => { const S = hs(z); return (S.le[0] - EH)/S.c; };
  mesh(surface([-1.78, 0, 1.78].map(z => Object.assign(hs(z), {u1: eu(z)})), 'z'), white);
  for (const [a, b] of [[-1.78, -.03], [.03, 1.78]]) mesh(surface([a, b].map(z => Object.assign(hs(z), {u0: eu(z) + .015})), 'z'), white);
  const fy0 = 1.36, fy1 = 2.80, fin = y => { const f = (y - fy0)/(fy1 - fy0); return {le: [X(6.5 + 1.38*f), y, 0], c: 2.28 - 1.32*f, t: .11}; }, ru = y => (.655 - .02*(y - fy0));
  mesh(surface([fy0, fy1].map(y => Object.assign(fin(y), {u1: ru(y)})).concat([{le: [X(7.95), fy1 + .04, 0], c: .5, t: .08}]), 'y'), white);
  mesh(surface([fy0 - .06, fy1 - .01].map(y => Object.assign(fin(y), {u0: ru(y) + .012})), 'y'), red);
  const dors = new T.Shape([[5.1, 1.85], [6.95, 2.02], [6.95, 1.5]].map(([s, y]) => new T.Vector2(X(s), y))), dg = new T.ExtrudeGeometry(dors, {depth: .05, bevelEnabled: false}); dg.translate(0, 0, -.025); mesh(dg, white);
  mesh(new T.SphereGeometry(.05, 12, 8), mat('#ff3030', {emissive: '#b01010'}), X(8.1), fy1 + .06, 0);

  // fixed tricycle gear with wheel fairings
  const pant = (s, y, z, L, H, W) => { mesh(new T.SphereGeometry(1, 28, 18), white, X(s), y, z).scale.set(L, H, W); const c = mesh(new T.ConeGeometry(H*.8, L*.95, 20), white, X(s) - L*1.02, y + H*.12, z); c.rotation.z = Math.PI/2; c.scale.z = W/H; };
  for (const z of [1.36, -1.36]){ rod([X(3.86), .62, z*.33], [X(3.9), .27, z*.95], .046, white, 2.3); wheel(X(3.94), .23, .16, z, tyre, chrome); pant(3.86, .28, z, .4, .21, .14); }
  rod([X(1.12), .7, 0], [X(1.02), .36, 0], .036, chrome); wheel(X(1.0), .2, .13, 0, tyre, chrome); pant(.96, .25, 0, .33, .18, .115);
  return {root, prop};
}

// ATR 72-600: length 27.17 m, span 27.05 m, height 7.65 m, wing area 61 square metres; high wing, T-tail, two six-blade propellers.
// The main wheels hang from fairings on the sides of the fuselage. o.engineMat replaces the nacelle paint.
function buildATR72(T, o = {}){
  const root = new T.Group(), X = s => 13 - s, {mat, mesh, rod, wheel, propeller} = airframeParts(T, root);
  const {loftRings, ring, lerpKeys, skinPatch, surface} = airframeKit(T, X);
  const white = mat('#eef1f5'), blue = mat('#1f5fa8', {side: T.DoubleSide}), glass = mat('#16324d', {roughness: .08, metalness: .5}), dark = mat('#23272e', {roughness: .7});
  const grey = mat('#9aa4af', {metalness: .3}), belly = mat('#c3cad2'), tyre = mat('#1c2026', {roughness: .9}), chrome = mat('#d4d9df', {metalness: .8, roughness: .25});
  const FK = [
    [.02, 1.62, 1.86, .12, 2], [.25, 1.30, 2.18, .46, 2], [.70, 1.02, 2.50, .80, 2], [1.30, .82, 2.82, 1.06, 2], [1.75, .74, 3.12, 1.20, 2.1],
    [2.30, .68, 3.38, 1.33, 2.1], [3.10, .64, 3.50, 1.42, 2], [4.0, .64, 3.50, 1.43, 2], [18.2, .64, 3.50, 1.43, 2], [20.0, .92, 3.50, 1.33, 2],
    [22.0, 1.48, 3.48, 1.05, 2], [24.0, 2.10, 3.42, .68, 2], [25.6, 2.62, 3.32, .33, 2], [26.5, 2.92, 3.20, .10, 2]];
  const hull = []; for (let i = 0; i <= 90; i++){ const s = .02 + 26.48*(i/90)**1.25, [, b, t, w, n] = lerpKeys(FK, s); hull.push(ring(X(s), b, t, w, n)); }
  const patch = (s0, s1, a, b, m, off = .015) => mesh(skinPatch(FK, s0, s1, a, b, off), m);
  mesh(loftRings(hull), white);
  for (const [a, b] of [[62, 88], [92, 118], [33, 59], [121, 147]]) patch(1.36, 1.98, a, b, glass, .02);  // flight-deck windows
  for (const [a, b] of [[-15, -8], [188, 195]]) patch(3.0, 23.5, a, b, blue, .02);                         // cheat line
  patch(4.0, 18.2, 222, 318, belly, .01);
  const doors = mat('#7f8a96');
  for (const side of [0, 1]){
    const A = (a, b) => side ? [180 - b, 180 - a] : [a, b];
    for (let i = 0; i < 26; i++){ const s = 5.6 + i*.58; patch(s, s + .27, ...A(10, 23), glass, .02); }
    const frame = (s0, s1, a, b) => { for (const s of [s0, s1]) patch(s, s + .05, ...A(a, b), doors, .02); patch(s0, s1, ...A(b - 1, b), doors, .02); patch(s0, s1, ...A(a, a + 1), doors, .02); };
    frame(20.55, 21.3, -22, 36); if (side) frame(3.6, 4.85, -28, 38);                                     // rear passenger door; forward cargo door on the left
  }
  // wing on top of the fuselage: straight centre section, tapered outer panels
  const WY = 3.62, sec = z => { const a = Math.abs(z), f = Math.max(0, (a - 4.9)/8.625); return {le: [X(11.35 + .38*f), WY + Math.max(0, a - 4.9)*.035, z], c: 2.57 - .98*f, t: .18 - .05*f, m: .02}; };
  mesh(surface([-13.525, -4.9, 0, 4.9, 13.525].map(z => Object.assign(sec(z), {u1: .72})), 'z'), white);
  for (const [a, b] of [[-13.3, -9.6], [-9.5, -4.95], [-4.9, 4.9], [4.95, 9.5], [9.6, 13.3]]) mesh(surface([a, b].map(z => Object.assign(sec(z), {u0: .73})), 'z'), grey);
  mesh(new T.SphereGeometry(1, 32, 20), white, X(12.7), 3.42, 0).scale.set(2.7, .42, 1.15);               // wing-to-body fairing
  const props = [];
  for (const s of [1, -1]){
    const z = s*4.05, NK = [[8.9, 3.0, 3.5, .25, 2], [9.2, 2.72, 3.66, .44, 2.3], [9.9, 2.52, 3.78, .52, 2.5], [11.4, 2.6, 3.86, .53, 2.5], [13.0, 2.95, 3.8, .46, 2.4], [14.7, 3.42, 3.72, .16, 2]], nac = [];
    for (let i = 0; i <= 24; i++){ const st = 8.9 + 5.8*i/24, [, b, t, w, n] = lerpKeys(NK, st); nac.push(ring(X(st), b, t, w, n)); }
    mesh(loftRings(nac), o.engineMat || white, 0, 0, z);
    const inl = mesh(new T.SphereGeometry(1, 20, 12), dark, X(9.16), 2.82, z); inl.scale.set(.1, .13, .3);     // chin air intake
    const cone = new T.LatheGeometry([[.29, 0], [.27, .2], [.18, .45], [.07, .62], [0, .65]].map(([r, a]) => new T.Vector2(r, a)), 28); cone.rotateZ(-Math.PI/2); mesh(cone, grey, X(8.9), 3.25, z);
    props.push(propeller(X(8.72), 3.25, z, 6, [[.2, .16], [.6, .26], [1.1, .34], [1.6, .32], [1.85, .25], [1.965, .14]], dark, mat('#f1f3f5'), .5, 1.6));
    mesh(new T.SphereGeometry(.09, 12, 8), s > 0 ? mat('#3fd36a', {emissive: '#1f8a3a'}) : mat('#ff4a4a', {emissive: '#a01818'}), X(11.95), WY + .3, s*13.55);
    // main gear fairing and twin wheels
    mesh(new T.SphereGeometry(1, 32, 20), white, X(12.9), 1.02, s*1.3).scale.set(2.5, .5, .62);
    rod([X(12.9), 1.0, s*1.4], [X(13.0), .43, s*1.95], .1, chrome); for (const dz of [-.2, .2]) wheel(X(13.0), .43, .24, s*2.0 + dz, tyre, chrome);
  }
  rod([X(2.3), .9, 0], [X(2.2), .32, 0], .07, chrome); for (const dz of [-.17, .17]) wheel(X(2.2), .32, .17, dz, tyre, chrome);
  // swept fin, dorsal fillet, T-tail
  const fin = y => { const f = (y - 3.2)/4.2; return {le: [X(20.9 + 3.5*f), y, 0], c: 4.7 - 2.2*f, t: .11}; };
  mesh(surface([3.2, 7.4].map(y => Object.assign(fin(y), {u1: .69})), 'y'), blue); mesh(surface([3.25, 7.3].map(y => Object.assign(fin(y), {u0: .7})), 'y'), blue);
  const dors = new T.Shape([[17.9, 3.45], [22.0, 4.45], [22.0, 3.2]].map(([s, y]) => new T.Vector2(X(s), y))), dg = new T.ExtrudeGeometry(dors, {depth: .14, bevelEnabled: false}); dg.translate(0, 0, -.07); mesh(dg, blue);
  const hs = z => { const f = Math.abs(z)/3.655; return {le: [X(24.6 + .75*f), 7.5, z], c: 2.5 - 1.2*f, t: .11}; };
  mesh(surface([-3.655, 0, 3.655].map(z => Object.assign(hs(z), {u1: .68})), 'z'), white);
  for (const [a, b] of [[-3.6, -.05], [.05, 3.6]]) mesh(surface([a, b].map(z => Object.assign(hs(z), {u0: .69})), 'z'), grey);
  mesh(new T.SphereGeometry(1, 20, 12), white, X(25.5), 7.5, 0).scale.set(1.45, .15, .2);
  return {root, props};
}
