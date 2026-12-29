/* 3D cutaway models of nine aerospace engines for the engine slides.
   Each engine lies along the x axis (air enters on the left) with a quarter of its casing cut away so the inside shows.
   Rotors spin, combustion glows and flickers, and particles show the flow: blue while cold, orange once fuel has burned. */

const ENGINE_VIEWS = {
  eng:      [[0.9, 2.6, 15.2], [0.45, 1.0, 0]],
  'eng-hero': [[6.5, 3.2, 8.5], [0, -0.6, 0]],
};

function buildEngines(T){
  const root = new T.Group(), engines = {};
  const M = (color, o = {}) => new T.MeshStandardMaterial(Object.assign({color, roughness:.42, metalness:.55}, o));
  const casingM = M('#aeb8c3', {side: T.DoubleSide, metalness:.6, roughness:.38});
  const innerM = M('#808b97', {side: T.DoubleSide});
  const bladeCold = M('#cfd8e0', {metalness:.75, roughness:.28}), bladeHot = M('#c08c5a', {metalness:.7, roughness:.32});
  const bladeFan = M('#6c7a89', {metalness:.7, roughness:.3}), shaftM = M('#8c96a0', {metalness:.8, roughness:.25});
  const darkM = M('#3a4048', {metalness:.4}), copperM = M('#b87333', {metalness:.8, roughness:.3, side: T.DoubleSide});
  const glowMat = () => new T.MeshStandardMaterial({color:'#ffb066', emissive:'#ff6a1a', emissiveIntensity:1.5, roughness:.6, side: T.DoubleSide});
  const box = (w, h, d) => new T.BoxGeometry(w, h, d);
  const CUT = Math.PI*1.5;                                   // keep three quarters: the upper quadrant facing the camera is removed
  const mesh = (geo, mat, parent, x = 0, y = 0, z = 0) => {
    const o = new T.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; parent.add(o); return o;
  };
  // surface of revolution about the x axis through [x, r] points
  const lathe = (pts, mat, parent, full) => {
    const o = mesh(new T.LatheGeometry(pts.map(([x, r]) => new T.Vector2(r, x)), 56, 0, full ? Math.PI*2 : CUT), mat, parent);
    o.rotation.z = -Math.PI/2; return o;
  };
  const shaft = (parent, x0, x1, r, mat = shaftM) => { const o = mesh(new T.CylinderGeometry(r, r, x1 - x0, 20), mat, parent, (x0 + x1)/2); o.rotation.z = Math.PI/2; return o; };
  // one rotor stage: hub disc plus n twisted blades between radius r0 and r1
  const stage = (parent, x, r0, r1, n, mat, chord = .07, twist = .55, thick = .018) => {
    const g = new T.Group(); g.position.x = x; parent.add(g);
    const hub = mesh(new T.CylinderGeometry(r0, r0, chord*1.15, 28), shaftM, g); hub.rotation.z = Math.PI/2;
    const bg = box(thick, r1 - r0, chord);
    for (let i = 0; i < n; i++){
      const piv = new T.Group(); piv.rotation.x = i/n*Math.PI*2; g.add(piv);
      mesh(bg, mat, piv, 0, (r0 + r1)/2, 0).rotation.y = twist;
    }
    return g;
  };
  const stages = (parent, x0, x1, count, r0a, r0b, r1a, r1b, n, mat, chord, twist) => {
    const out = [];
    for (let i = 0; i < count; i++){ const k = count > 1 ? i/(count - 1) : 0;
      out.push(stage(parent, x0 + (x1 - x0)*k, r0a + (r0b - r0a)*k, r1a + (r1b - r1a)*k, n, mat, chord, twist)); }
    return out;
  };
  // annular combustor: a glowing ring between rIn and rOut, cut away like the casing
  const combustor = (parent, x0, x1, rIn, rOut) => {
    const m = glowMat(); lathe([[x0, rIn], [x0 + .1, rOut], [x1 - .1, rOut], [x1, rIn*1.05], [x0, rIn]], m, parent); return m;
  };
  // flame / exhaust plume: two nested additive cones that flicker
  const plume = (parent, x, r, len, outer = '#ff7a2a', inner = '#ffe2a8') => {
    const g = new T.Group(); g.position.x = x; parent.add(g); const mats = [];
    for (const [k, col, op] of [[1, outer, .45], [.55, inner, .7]]){
      const m = new T.MeshBasicMaterial({color: col, transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false}); mats.push(m);
      const c = new T.Mesh(new T.CylinderGeometry(r*k*.12, r*k, len*(k < 1 ? .6 : 1), 32, 1, true), m);
      c.rotation.z = -Math.PI/2; c.position.x = len*(k < 1 ? .6 : 1)/2; g.add(c);
    }
    return g;
  };
  // smoky exhaust for engines whose exhaust does not glow: soft grey puffs leave the nozzle, drift, grow and fade
  const puffTex = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 64; const g = cv.getContext('2d');
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(.5, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new T.CanvasTexture(cv); })();
  const smokes = [];
  const smoke = (parent, x, r, len, n = 34) => {
    const g = new T.Group(); g.position.x = x; parent.add(g);
    const puffs = Array.from({length: n}, (_, i) => {
      const m = new T.SpriteMaterial({map: puffTex, color: '#cfd5db', transparent: true, depthWrite: false, opacity: 0});
      const sp = new T.Sprite(m); g.add(sp);
      return {sp, age: i/n, a: Math.random()*Math.PI*2, f: Math.random()*.6, spin: (Math.random() - .5)*.6};
    });
    const update = dt => {
      for (const p of puffs){
        p.age += dt/2.6; if (p.age >= 1){ p.age -= 1; p.a = Math.random()*Math.PI*2; p.f = Math.random()*.6; }
        const k = p.age, rad = r*p.f*(1 + 1.6*k);
        p.sp.position.set(k*len, rad*Math.cos(p.a) + .15*k*k, rad*Math.sin(p.a));   // slight rise as it cools
        p.sp.scale.setScalar(r*(.9 + 2.6*k));
        p.sp.material.opacity = .32*Math.min(1, k*6)*(1 - k);
        p.sp.material.rotation += p.spin*dt;
      }
    };
    update(0); g.userData.update = update; smokes.push(g); return g;
  };
  // particles that stream along the engine; radius limits and speed vary along x
  const flow = (parent, o) => {
    const n = o.n || 500, pos = new Float32Array(n*3), col = new Float32Array(n*3), P = [];
    const cold = new T.Color(o.cold || '#7fd4ff'), hot = new T.Color(o.hotColor || '#ff8a3d'), smokeC = new T.Color('#8f979f'), c = new T.Color();
    const seed = () => ({x: o.x0 + Math.random()*(o.x1 - o.x0), a: Math.random()*Math.PI*2, f: Math.random()});
    for (let i = 0; i < n; i++) P.push(seed());
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 3));
    const pts = new T.Points(geo, new T.PointsMaterial({size: o.size || .045, vertexColors: true, transparent: true, opacity: .95, blending: T.AdditiveBlending, depthWrite: false}));
    pts.frustumCulled = false; parent.add(pts);
    const update = dt => {
      for (let i = 0; i < n; i++){
        const p = P[i]; p.x += o.speed(p.x)*dt; if (o.swirl) p.a += o.swirl(p.x)*dt;
        if (p.x > o.x1){ Object.assign(p, seed()); p.x = o.x0; }
        const rIn = o.rIn(p.x), r = rIn + p.f*(o.rOut(p.x) - rIn);
        if (o.planar){ pos[i*3] = p.x; pos[i*3+1] = o.planar(p.x, p.f); pos[i*3+2] = (p.a/Math.PI - 1)*.45; }
        else { pos[i*3] = p.x; pos[i*3+1] = r*Math.cos(p.a); pos[i*3+2] = r*Math.sin(p.a); }
        c.copy(cold).lerp(hot, Math.max(0, Math.min(1, o.hot(p.x))));
        if (o.smokeFrom !== undefined) c.lerp(smokeC, Math.max(0, Math.min(1, (p.x - o.smokeFrom)/1.2))*.85);   // exhaust cools to grey smoke
        col[i*3] = c.r; col[i*3+1] = c.g; col[i*3+2] = c.b;
      }
      geo.attributes.position.needsUpdate = true; geo.attributes.color.needsUpdate = true;
    };
    update(0); return update;
  };
  const lerp = (a, b, k) => a + (b - a)*Math.max(0, Math.min(1, k));
  const ramp = (x, x0, x1) => Math.max(0, Math.min(1, (x - x0)/(x1 - x0)));

  // each builder returns {spools: [[group, rad/s]], flows, glows, plumes, tags: [[name, sub, x, y, z, label lift in px (optional)]]}
  const make = (name, offsetX, build) => {
    const g = new T.Group(); g.position.x = offsetX; g.visible = false; root.add(g);
    engines[name] = Object.assign({group: g, spools: [], flows: [], glows: [], plumes: [], tags: []}, build(g));
  };

  // ---------- PISTON: air-cooled horizontally opposed six, after the Continental O-470
  // Built at 1 unit = 10 inches (bore 5 in, stroke 4 in), then scaled and tilted so both banks of cylinders show.
  // Crank angle th runs 0-720 degrees per working cycle; cylinder n fires when th = FIRE[n].
  make('piston', .3, g => {
    const m = new T.Group(); g.add(m); m.scale.setScalar(1.28); m.position.set(3.1, .2, 0); m.rotation.set(.78, .42, 0);
    const BORE = .25, R = .2, ROD = .66, CROWN = .14, HEAD = 1.07, D = Math.PI/180;
    const FIRE = {1: 0, 6: 120, 3: 240, 2: 360, 5: 480, 4: 600};              // firing order 1-6-3-2-5-4, cylinder 1 at the rear right
    const caseM = M('#7f8c7a', {side: T.DoubleSide, metalness: .45}), finM = M('#59616b', {side: T.DoubleSide, metalness: .6}), headM = M('#b9c1c9', {side: T.DoubleSide, metalness: .5});
    const cutM = M('#c23b3b', {side: T.DoubleSide, metalness: .15, roughness: .6}), steelM = M('#dfe5ea', {metalness: .75, roughness: .25}), goldM = M('#d1a54a', {metalness: .7, roughness: .3});
    const blackM = M('#23272e', {metalness: .3, roughness: .6}), pipeM = M('#a8775a', {metalness: .6}), inM = M('#c9d0d6', {metalness: .5});
    // part of a surface of revolution about x with an opening at the top, and red faces where the metal is cut
    const open = (pts, mat, parent, half) => {
      const a = Math.PI*1.5 + half, len = Math.PI*2 - 2*half, o = mesh(new T.LatheGeometry(pts.map(([x, r]) => new T.Vector2(r, x)), 48, a, len), mat, parent); o.rotation.z = -Math.PI/2;
      const sh = new T.Shape(pts.map(([x, r]) => new T.Vector2(x, r))), sg = new T.ShapeGeometry(sh);
      for (const ph of [a, a + len]) mesh(sg, cutM, parent).rotation.x = ph + Math.PI/2;
      return o;
    };
    const tube = (pts, r, mat) => mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), 40, r, 12), mat, m);
    const cyl = (r, len, mat, parent, x, y, z, axis) => { const o = mesh(new T.CylinderGeometry(r, r, len, 24), mat, parent, x, y, z); if (axis === 'x') o.rotation.z = Math.PI/2; if (axis === 'z') o.rotation.x = Math.PI/2; return o; };

    // crankcase, open at the top, with main bearing webs; sump, carburettor and accessories
    open([[-1.32, .16], [-1.28, .34], [-1.12, .44], [1.2, .44], [1.24, .4], [1.24, .34], [1.14, .38], [-1.08, .38], [-1.2, .3], [-1.24, .16]], caseM, m, 1.35);
    for (const x of [-1.05, -.45, .27, 1.1]) mesh(new T.CylinderGeometry(.38, .38, .05, 32, 1, false, 0, Math.PI), caseM, m, x, 0, 0).rotation.z = -Math.PI/2;
    mesh(box(1.9, .34, .56), caseM, m, .1, -.56, 0); mesh(box(1.5, .08, .46), blackM, m, .1, -.76, 0);
    mesh(box(.3, .26, .3), goldM, m, .1, -.92, 0); cyl(.13, .12, blackM, m, .1, -1.1, 0);                     // carburettor below the sump
    mesh(box(.22, .74, .74), caseM, m, 1.36, -.06, 0);
    for (const z of [.2, -.2]){ cyl(.13, .34, blackM, m, 1.62, .17, z, 'x'); mesh(box(.12, .2, .22), blackM, m, 1.84, .17, z);
      for (let i = 0; i < 3; i++) cyl(.022, .1, goldM, m, 1.93, .1 + i*.07, z, 'x'); }                       // two magnetos
    cyl(.11, .4, steelM, m, 1.64, -.22, .2, 'x'); cyl(.12, .3, goldM, m, 1.6, -.22, -.2, 'x');               // starter, oil filter

    // crankshaft turning about x; the propeller bolts to its flange
    const crank = new T.Group(); m.add(crank);
    const X = n => 1.0 - (n - 1)*.38, side = n => n % 2 ? -1 : 1;                                           // odd cylinders on the right (-z), even on the left
    cyl(.07, .36, steelM, crank, -1.4, 0, 0, 'x'); cyl(.24, .05, steelM, crank, -1.6, 0, 0, 'x'); cyl(.07, .3, steelM, crank, 1.2, 0, 0, 'x');
    for (let i = 0; i < 6; i++) cyl(.025, .07, darkM, crank, -1.63, .17*Math.cos(i*Math.PI/3), .17*Math.sin(i*Math.PI/3), 'x');
    // three-blade propeller, turning with the crankshaft; the real blades are about twice as long
    const prop = new T.Group(); prop.position.x = -1.74; crank.add(prop);
    const bladeM = M('#b4bec8', {side: T.DoubleSide, metalness: .35, roughness: .4}), tipM = M('#f3c94b', {side: T.DoubleSide, roughness: .5}), {loftRings} = airframeKit(T, x => x);
    const section = (r, c, th, pitch) => Array.from({length: 18}, (_, k) => { const a = k/18*Math.PI*2, u = c/2*Math.cos(a), v = th/2*Math.sin(a); return [u*Math.sin(pitch) + v*Math.cos(pitch), r, u*Math.cos(pitch) - v*Math.sin(pitch)]; });
    const BL = [[.12, .14, .13, .95], [.3, .17, .11, .85], [.55, .3, .08, .72], [.95, .36, .06, .55], [1.4, .33, .045, .42], [1.8, .28, .035, .33]], TIP = [[1.8, .28, .035, .33], [1.98, .22, .028, .3], [2.08, .09, .018, .29]];
    for (let i = 0; i < 3; i++){ const b = new T.Group(); b.rotation.x = i*Math.PI*2/3; prop.add(b);
      mesh(loftRings(BL.map(q => section(...q))), bladeM, b); mesh(loftRings(TIP.map(q => section(...q))), tipM, b); }
    cyl(.2, .22, steelM, prop, 0, 0, 0, 'x');
    mesh(new T.LatheGeometry([[0, .42], [.07, .39], [.15, .27], [.21, .1], [.235, -.08]].map(q => new T.Vector2(...q)), 32), M('#e9edf1', {side: T.DoubleSide, metalness: .3, roughness: .35}), prop, -.02, 0, 0).rotation.z = Math.PI/2;   // spinner
    const pinAt = n => [-side(n)*R*Math.sin(FIRE[n]*D), side(n)*R*Math.cos(FIRE[n]*D)];
    for (let n = 1; n <= 6; n++){
      const [y, z] = pinAt(n), x = X(n); cyl(.062, .2, steelM, crank, x, y, z, 'x');
      for (const dx of [-.12, .12]){ const w = mesh(box(.05, R + .2, .17), steelM, crank, x + dx, y/2, z/2); w.rotation.x = Math.atan2(z, y); }
    }
    for (const x of [-1.05, -.45, .27]) cyl(.08, .16, steelM, crank, x, 0, 0, 'x');

    // six cylinders; inside each group +x points outward from the crankshaft
    const units = [];
    const finned = (x0, x1, n, r0, r1) => { const p = []; for (let i = 0; i < n; i++){ const a = x0 + (x1 - x0)*i/n, w = (x1 - x0)/n; p.push([a, r0], [a + w*.5, r0], [a + w*.5, r1], [a + w*.8, r1], [a + w*.8, r0]); } return p; };
    for (let n = 1; n <= 6; n++){
      const s = side(n), c = new T.Group(); c.position.x = X(n); c.rotation.y = -s*Math.PI/2; m.add(c);
      open([[.4, .28], [.42, .33], [.46, .33], ...finned(.47, 1.0, 9, .285, .345), [1.0, .285], [1.0, BORE], [.4, BORE]], finM, c, .95);           // steel barrel
      open([[1.0, BORE], [1.0, .3], ...finned(1.01, 1.42, 6, .3, .355), [1.44, .3], [1.44, .05], [HEAD + .06, .05], [HEAD + .04, .18], [HEAD, BORE]], headM, c, .95);   // aluminium head
      const piston = new T.Group(); c.add(piston);
      cyl(BORE - .008, .2, steelM, piston, CROWN - .1, 0, 0, 'x'); for (const dx of [.03, .06, .09]) cyl(BORE - .003, .012, blackM, piston, CROWN - dx, 0, 0, 'x');
      const rod = new T.Group(); m.add(rod); mesh(box(.055, ROD, .09), goldM, rod, 0, ROD/2, 0); cyl(.095, .08, goldM, rod, 0, 0, 0, 'x'); cyl(.06, .08, goldM, rod, 0, ROD, 0, 'x');
      const gasM = new T.MeshBasicMaterial({color: '#4fc3ff', transparent: true, opacity: .5, depthWrite: false}), gas = new T.Mesh(new T.CylinderGeometry(BORE - .012, BORE - .012, 1, 28), gasM); gas.rotation.z = Math.PI/2; c.add(gas);
      const valves = [-1, 1].map(k => { const v = new T.Group(); v.position.z = k*.115; c.add(v); cyl(.09, .02, k < 0 ? inM : pipeM, v, HEAD + .005, .02, 0, 'x'); cyl(.018, .5, steelM, v, HEAD + .25, .02, 0, 'x');
        const sp = cyl(.045, .14, goldM, v, 1.5, .02, 0, 'x'); sp.material = goldM; return v; });
      for (const k of [-1, 1]){ mesh(box(.1, .2, .17), blackM, c, 1.62, -.06, k*.115); cyl(.028, 1.06, steelM, c, .98, -.36, k*.09, 'x'); }       // rocker covers, pushrod tubes
      for (const y of [.3, -.36]) cyl(.03, .16, y > 0 ? steelM : goldM, c, HEAD + .1, y, 0);                                                  // two spark plugs
      units.push({n, s, piston, rod, gas, gasM, valves});
      tube([[X(n) - .1*s, -.3, s*1.25], [X(n) - .1*s, -.5, s*1.15], [.1 + (X(n) - .1)*.55, -.56, s*.6], [.1 + (X(n) - .1)*.5, -.56, s*.25]], .055, inM);   // intake pipe from the sump
      tube([[X(n) + .1*s, -.3, s*1.32], [X(n) + .1*s, -.5, s*1.4], [X(n) + .1*s + .12, -.62, s*1.42]], .055, pipeM);
    }
    for (const s of [1, -1]) tube([[-1.05, -.62, s*1.42], [0, -.63, s*1.42], [1.2, -.63, s*1.42], [1.75, -.7, s*1.3]], .075, pipeM);          // exhaust collectors
    const pl = smoke(m, 1.75, .11, 1.3, 26); pl.position.set(1.78, -.7, 1.3);

    // propeller slipstream: drawn in ahead of the blades, pushed back between the cylinders, slightly warmer once it has cooled them
    const slip = flow(m, {x0: -3.1, x1: 3.6, n: 1500, size: .062, cold: '#7fd4ff', hotColor: '#ffb27a',
      rIn: x => x < -1.75 ? .25 : lerp(.3, .55, ramp(x, -1.75, -1.2)),
      rOut: x => x < -1.75 ? 2.15 : 2.0 - .06*(x + 1.75),
      speed: x => x < -1.75 ? 1.5 : 2.4, hot: x => .7*ramp(x, -.6, 1.4), swirl: x => x > -1.75 ? -.7 : 0});

    const CHARGE = new T.Color('#4fc3ff'), SQUEEZED = new T.Color('#2b6cff'), FIRED = new T.Color('#ff7a1a'), FLASH = new T.Color('#fff0b0'), SPENT = new T.Color('#8f979f');
    let th = 40;                                         // slowed down greatly: about 25 rpm instead of 2,600
    const turn = dt => {
      th = (th + 150*dt) % 720; crank.rotation.x = -th*D;
      for (const u of units){
        const ph = ((th - FIRE[u.n]) % 720 + 720) % 720, a = ph*D, lat = R*Math.sin(a), pin = R*Math.cos(a) + Math.sqrt(ROD*ROD - lat*lat), top = pin + CROWN;
        u.piston.position.x = pin; u.rod.position.set(X(u.n), u.s*lat, u.s*R*Math.cos(a)); u.rod.rotation.x = Math.atan2(u.s*(pin - R*Math.cos(a)), -u.s*lat);
        u.gas.scale.y = Math.max(.01, HEAD - top); u.gas.position.x = (HEAD + top)/2;
        const f = (ph % 180)/180, k = Math.floor(ph/180);   // 0 power, 1 exhaust, 2 intake, 3 compression
        if (k === 0){ u.gasM.color.copy(FLASH).lerp(FIRED, Math.min(1, f*2.5)); u.gasM.opacity = .95 - .3*f; }
        else if (k === 1){ u.gasM.color.copy(FIRED).lerp(SPENT, Math.min(1, f*2)); u.gasM.opacity = .6 - .25*f; }
        else if (k === 2){ u.gasM.color.copy(CHARGE); u.gasM.opacity = .4; }
        else { u.gasM.color.copy(CHARGE).lerp(SQUEEZED, f); u.gasM.opacity = .4 + .45*f; }
        u.valves[0].position.x = k === 2 ? -.05*Math.sin(f*Math.PI) : 0; u.valves[1].position.x = k === 1 ? -.05*Math.sin(f*Math.PI) : 0;
      }
    };
    turn(0); m.updateMatrix();
    const at = (x, y, z) => { const v = new T.Vector3(x, y, z).applyMatrix4(m.matrix); return [v.x, v.y, v.z]; };
    return {spools: [], flows: [turn, slip], glows: [], plumes: [pl],
      tags: [['Propeller', 'bolted to the crankshaft', ...at(-1.9, .25, 0)], ['Cooling fins', '', ...at(X(5) - .15, .3, -1.35)], ['Crankshaft', '', ...at(.95, .12, 0)],
             ['Piston', '', ...at(X(3), .2, -.75)], ['Valves', '', ...at(X(1), .05, -1.45)], ['Magnetos', 'two, for the spark plugs', ...at(1.75, .3, 0)], ['Slipstream', 'thrust, and cools the cylinders', ...at(2.7, 0, 1.0), 24]]};
  });

  // ---------- TURBOJET
  make('turbojet', -.2, g => {
    lathe([[-2.8, .62], [-2.6, .7], [-2.2, .72], [-.6, .66], [-.4, .8], [.9, .8], [1.1, .72], [1.6, .7], [2.8, .45]], casingM, g);
    const rot = new T.Group(); g.add(rot);
    lathe([[-2.75, 0], [-2.45, .18], [-2.2, .22]], darkM, rot, true);
    shaft(rot, -2.2, 1.5, .07);
    stages(rot, -2.1, -.75, 7, .22, .3, .67, .52, 22, bladeCold);
    stages(rot, 1.05, 1.3, 2, .3, .3, .62, .66, 26, bladeHot, .08, -.5);
    lathe([[1.45, .3], [2.3, .08], [2.42, 0]], bladeHot, g, true);
    const glow = combustor(g, -.35, .85, .3, .64);
    const pl = smoke(g, 2.8, .45, 3.2);
    const fl = flow(g, {x0: -3.4, x1: 6.2, n: 650, smokeFrom: 2.8,
      rIn: x => x < -2.2 || x > 2.4 ? 0 : x < 1.45 ? .25 : lerp(.28, .05, ramp(x, 1.45, 2.4)),
      rOut: x => x < -2.2 ? .66 : x < -.6 ? lerp(.66, .52, ramp(x, -2.2, -.6)) : x < 1.6 ? .62 : x < 2.8 ? lerp(.62, .44, ramp(x, 1.6, 2.8)) : .44 + (x - 2.8)*.1,
      speed: x => x < -.4 ? 2.2 : x < 1.5 ? 1.7 : 4.6, hot: x => ramp(x, -.3, .6)});
    return {spools: [[rot, 14]], flows: [fl], glows: [glow], plumes: [pl],
      tags: [['Inlet', '', -2.7, .85, 0], ['Compressor', 'squeezes incoming air', -1.45, .85, 0], ['Combustion chamber', 'fuel burns in compressed air', .25, .95, 0],
             ['Turbine', 'drives the compressor', 1.18, .88, 0], ['Nozzle', 'jet exhaust = thrust', 2.4, .7, 0]]};
  });

  // ---------- TURBOSHAFT
  make('turboshaft', .5, g => {
    lathe([[-2.6, .56], [-2.2, .6], [-.8, .56], [-.6, .7], [.6, .7], [.8, .62], [1.8, .68], [2.4, .85], [2.8, .9]], casingM, g);
    const gg = new T.Group(), pw = new T.Group(); g.add(gg, pw);
    shaft(pw, -3.8, 1.7, .055); const fl0 = mesh(new T.CylinderGeometry(.26, .26, .06, 24), shaftM, pw, -3.8); fl0.rotation.z = Math.PI/2;
    for (let i = 0; i < 6; i++){ const piv = new T.Group(); piv.rotation.x = i/6*Math.PI*2; pw.add(piv); mesh(new T.CylinderGeometry(.025, .025, .08, 8), darkM, piv, -3.82, .18, 0).rotation.z = Math.PI/2; }
    shaft(gg, -2.2, .95, .11);
    stages(gg, -2.0, -.95, 5, .2, .26, .55, .47, 22, bladeCold);
    stages(gg, .75, .95, 2, .28, .28, .6, .6, 24, bladeHot, .08, -.5);
    stages(pw, 1.25, 1.5, 2, .25, .25, .64, .66, 26, bladeHot, .08, -.6);
    const glow = combustor(g, -.45, .55, .28, .62);
    const pl = smoke(g, 2.8, .82, 1.6);
    const fl = flow(g, {x0: -3.0, x1: 4.2, n: 550, smokeFrom: 2.8,
      rIn: x => x < -2.2 ? 0 : x < 1.7 ? .13 : 0,
      rOut: x => x < -2.2 ? .58 : x < -.6 ? lerp(.56, .47, ramp(x, -2.2, -.6)) : x < 1.8 ? .6 : lerp(.68, .9, ramp(x, 1.8, 2.8)) + Math.max(0, x - 2.8)*.2,
      speed: x => x < -.4 ? 2 : x < 1.6 ? 1.6 : 1.4, hot: x => ramp(x, -.4, .5) - .35*ramp(x, 1.2, 1.7)});
    return {spools: [[gg, 16], [pw, 6]], flows: [fl], glows: [glow], plumes: [pl],
      tags: [['Output shaft', 'to rotor gearbox or pump', -3.4, .32, 0], ['Air inlet', '', -2.45, .72, 0], ['Compressor', '', -1.5, .7, 0],
             ['Combustion chamber', '', 0, .88, 0], ['Gas-generator turbine', 'drives compressor', .85, .78, 0], ['Free power turbine', 'drives output shaft only', 1.4, .85, 0],
             ['Exhaust', '', 2.6, 1.05, 0]]};
  });

  // ---------- TURBOPROP
  make('turboprop', .4, g => {
    const prop = new T.Group(); g.add(prop);
    lathe([[-3.55, 0], [-3.35, .2], [-3.12, .27]], darkM, prop, true);
    for (let i = 0; i < 4; i++){ const piv = new T.Group(); piv.rotation.x = i/4*Math.PI*2; prop.add(piv); mesh(box(.05, 1.25, .2), bladeFan, piv, -3.2, .85, 0).rotation.y = .5; }
    lathe([[-3.12, .28], [-2.9, .44], [-2.5, .46], [-2.3, .42]], casingM, g);
    const gear = new T.Group(); g.add(gear);
    const gb = mesh(new T.CylinderGeometry(.34, .34, .08, 32), M('#d1a54a', {metalness:.8, roughness:.3}), prop, -2.85); gb.rotation.z = Math.PI/2;
    const gs = mesh(new T.CylinderGeometry(.12, .12, .1, 18), M('#d1a54a', {metalness:.8, roughness:.3}), gear, -2.65); gs.rotation.z = Math.PI/2;
    shaft(prop, -3.12, -2.8, .06);
    lathe([[-2.3, .44], [-2.1, .55], [-.8, .5], [-.6, .62], [.6, .62], [.8, .56], [1.6, .58], [2.2, .5]], casingM, g);
    const rot = new T.Group(); g.add(rot);
    shaft(rot, -2.7, 1.4, .07);
    stages(rot, -2.0, -.95, 5, .2, .26, .52, .45, 22, bladeCold);
    stages(rot, .8, 1.25, 3, .27, .27, .56, .58, 24, bladeHot, .08, -.5);
    const glow = combustor(g, -.45, .55, .27, .57);
    const pl = smoke(g, 2.2, .48, 1.8);
    const fl = flow(g, {x0: -3.0, x1: 4.0, n: 500, smokeFrom: 2.2,
      rIn: x => x < -2.3 ? .3 : x < 1.4 ? .12 : 0,
      rOut: x => x < -2.3 ? .46 : x < -.6 ? lerp(.54, .45, ramp(x, -2.3, -.6)) : x < 1.6 ? .56 : .5 + Math.max(0, x - 2.2)*.12,
      speed: x => x < -.4 ? 2 : x < 1.4 ? 1.6 : 2.4, hot: x => ramp(x, -.4, .5) - .3*ramp(x, 1, 1.5)});
    // propeller slipstream: a big, slow-turning tube of air pushed back around the outside of the engine
    const slip = flow(g, {x0: -4.8, x1: 4.2, n: 480, size: .038, cold: '#a9d4f5',
      rIn: x => x < -3.3 ? .3 : x < 2.2 ? .7 : .55,
      rOut: x => x < -3.3 ? 1.35 : 1.28 - (x + 3.3)*.035,
      speed: x => x < -3.2 ? 2.2 : 3.4, hot: () => 0, swirl: x => x > -3.2 ? .9 : 0});
    return {spools: [[rot, 15], [gear, 15], [prop, 5]], flows: [fl, slip], glows: [glow], plumes: [pl],
      tags: [['Propeller', 'about 90% of thrust', -3.2, 1.55, 0], ['Propeller slipstream', 'most of the air flows around the engine', 2.0, 1.15, 0], ['Reduction gearbox', 'slows shaft for the prop', -2.7, .62, 0], ['Compressor', '', -1.5, .68, 0],
             ['Combustion chamber', '', 0, .8, 0], ['Turbine', 'drives compressor + propeller', 1.02, .74, 0], ['Exhaust', '', 2.3, .66, 0]]};
  });

  // ---------- TURBOFAN
  make('turbofan', -.1, g => {
    lathe([[-2.9, 1.22], [-2.7, 1.3], [-1.8, 1.33], [0, 1.28], [1.2, 1.15], [1.5, 1.08]], casingM, g);
    lathe([[-1.9, .6], [-1.7, .63], [0, .61], [1.0, .63], [1.6, .58], [2.4, .5], [2.9, .38]], innerM, g);
    const lp = new T.Group(), hp = new T.Group(); g.add(lp, hp);
    lathe([[-2.85, 0], [-2.55, .2], [-2.3, .28]], darkM, lp, true);
    stage(lp, -2.35, .28, 1.2, 18, bladeFan, .26, .7, .025);
    shaft(lp, -2.3, 1.9, .05);
    stages(lp, -1.7, -1.3, 3, .25, .27, .59, .57, 24, bladeCold);
    stages(lp, 1.35, 1.75, 3, .28, .28, .58, .6, 26, bladeHot, .08, -.55);
    shaft(hp, -1.1, 1.2, .1);
    stages(hp, -1.05, -.15, 6, .3, .34, .56, .44, 24, bladeCold);
    stages(hp, .95, 1.12, 2, .3, .3, .55, .55, 26, bladeHot, .08, -.5);
    lathe([[1.9, .28], [2.7, .08], [2.82, 0]], bladeHot, g, true);
    const glow = combustor(g, .05, .75, .3, .56);
    const pl = smoke(g, 2.9, .38, 2.8);
    const core = flow(g, {x0: -3.4, x1: 5.6, n: 420, smokeFrom: 2.9,
      rIn: x => x < -2.3 || x > 2.7 ? 0 : x < 1.9 ? .28 : lerp(.28, .05, ramp(x, 1.9, 2.7)),
      rOut: x => x < -1.9 ? .56 : x < -.1 ? lerp(.58, .44, ramp(x, -1.9, -.1)) : x < 1.8 ? .56 : x < 2.9 ? lerp(.55, .38, ramp(x, 1.8, 2.9)) : .38 + (x - 2.9)*.1,
      speed: x => x < 0 ? 2.1 : x < 1.9 ? 1.6 : 4.2, hot: x => ramp(x, .1, .7)});
    const bypass = flow(g, {x0: -3.4, x1: 4.2, n: 520, size: .04,
      rIn: x => x < -1.9 ? .62 : x < 1.6 ? .66 : lerp(.6, .4, ramp(x, 1.6, 2.9)),
      rOut: x => x < 1.5 ? 1.18 : 1.06 - (x - 1.5)*.04,
      speed: () => 2.7, hot: () => 0});
    return {spools: [[lp, 6], [hp, 15]], flows: [core, bypass], glows: [glow], plumes: [pl],
      tags: [['Fan', 'most air bypasses the core', -2.35, 1.48, 0], ['LP compressor', '', -1.5, .78, 0], ['HP compressor', '', -.6, .72, 0],
             ['Combustor', '', .45, .7, 0], ['HP turbine', '', 1.03, .7, 0], ['LP turbine', 'spins the fan', 1.55, .76, 0],
             ['Bypass air', 'cool, quiet, efficient thrust', -.2, 1.12, 0], ['Core exhaust', '', 3.5, .45, 0]]};
  });

  // ---------- RAMJET
  make('ramjet', -.3, g => {
    lathe([[-2.9, .62], [-2.6, .66], [-.6, .7], [1.3, .7], [1.8, .5], [2.0, .48], [2.9, .64]], casingM, g);
    lathe([[-3.4, 0], [-2.4, .3], [-1.6, .35], [-1.0, .2], [-.8, 0]], darkM, g, true);
    for (let i = 0; i < 12; i++){ const piv = new T.Group(); piv.rotation.x = i/12*Math.PI*2; g.add(piv);
      mesh(new T.CylinderGeometry(.018, .018, .26, 8), shaftM, piv, -.6, .56, 0); }
    for (const r of [.22, .48]){ const t = mesh(new T.TorusGeometry(r, .035, 8, 40), darkM, g, -.3); t.rotation.y = Math.PI/2; }
    const flameM = new T.MeshBasicMaterial({color:'#ff8a2a', transparent:true, opacity:.4, blending: T.AdditiveBlending, depthWrite:false});
    const flame = new T.Mesh(new T.CylinderGeometry(.6, .45, 1.6, 32, 1, true), flameM); flame.rotation.z = Math.PI/2; flame.position.x = .55; g.add(flame);
    const pl = plume(g, 2.9, .62, 3.6);
    const fl = flow(g, {x0: -4.2, x1: 6.6, n: 700,
      rIn: x => x < -3.4 || x > -.8 ? 0 : x < -2.4 ? lerp(0, .3, ramp(x, -3.4, -2.4)) : x < -1.6 ? .34 : lerp(.33, 0, ramp(x, -1.6, -.8)),
      rOut: x => x < -2.6 ? .66 : x < 1.3 ? .68 : x < 2.0 ? lerp(.68, .47, ramp(x, 1.3, 2.0)) : x < 2.9 ? lerp(.48, .63, ramp(x, 2.0, 2.9)) : .63 + (x - 2.9)*.1,
      speed: x => x < -2.4 ? 4.2 : x < 1.5 ? 2.2 : 5.2, hot: x => ramp(x, -.4, .5)});
    return {spools: [], flows: [fl], glows: [], plumes: [pl], flames: [flame],
      tags: [['Inlet', 'supersonic air (M > 1)', -2.85, .85, 0], ['Diffuser / center body', 'ram compression, M < 1', -2.0, .45, 0], ['Fuel injection', '', -.6, .9, 0],
             ['Flame holders', '', -.3, .55, 0], ['Combustion chamber', '', .7, .9, 0], ['C-D nozzle', 'accelerates exhaust, M > 1', 2.1, .7, 0]]};
  });

  // ---------- SCRAMJET: the vehicle's underside is the engine
  make('scramjet', 0, g => {
    const ext = (pts, mat, depth = 1.0) => { const sh = new T.Shape(); sh.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) sh.lineTo(q[0], q[1]);
      const geo = new T.ExtrudeGeometry(sh, {depth, bevelEnabled: false}); geo.translate(0, 0, -depth/2); return mesh(geo, mat, g); };
    ext([[-3.2, .3], [-1, .75], [2.2, .75], [3.2, .55], [3.2, .35], [1.2, -.2], [-.6, -.2]], M('#9aa5b1', {metalness:.5}));     // body: forebody ramp, aftbody nozzle
    ext([[-.9, -.62], [1.4, -.62], [1.4, -.7], [-.7, -.72]], M('#9aa5b1', {metalness:.5}));                                    // engine cowl
    const shockM = new T.MeshBasicMaterial({color:'#9fd8ff', transparent:true, opacity:.22, side: T.DoubleSide, blending: T.AdditiveBlending, depthWrite:false});
    for (const [a, b] of [[[-3.2, .3], [-.9, -.62]], [[-1.9, .05], [-.75, -.6]]]){
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), s = new T.Mesh(new T.PlaneGeometry(len, 1.0), shockM);
      s.position.set((a[0] + b[0])/2, (a[1] + b[1])/2, 0); s.rotation.z = Math.atan2(b[1] - a[1], b[0] - a[0]); g.add(s);
    }
    for (let i = 0; i < 5; i++) mesh(new T.CylinderGeometry(.02, .02, .14, 8), shaftM, g, -.2, -.27, -.4 + i*.2);
    const glowM = new T.MeshBasicMaterial({color:'#ff8a2a', transparent:true, opacity:.45, blending: T.AdditiveBlending, depthWrite:false});
    const flame = new T.Mesh(box(1.3, .36, .95), glowM); flame.position.set(.55, -.41, 0); g.add(flame);
    const plM = new T.MeshBasicMaterial({color:'#ff7a2a', transparent:true, opacity:.3, blending: T.AdditiveBlending, depthWrite:false, side: T.DoubleSide});
    const sh = new T.Shape(); sh.moveTo(1.4, -.2); sh.lineTo(3.2, .35); sh.lineTo(4.4, .4); sh.lineTo(4.4, -1.0); sh.lineTo(1.4, -.62); sh.closePath();
    const plGeo = new T.ExtrudeGeometry(sh, {depth: .9, bevelEnabled: false}); plGeo.translate(0, 0, -.45);
    const pl = new T.Mesh(plGeo, plM); g.add(pl);
    const fl = flow(g, {x0: -3.6, x1: 4.6, n: 600, rIn: () => 0, rOut: () => 0,
      planar: (x, f) => { const top = x < -.6 ? lerp(.3, -.2, ramp(x, -3.2, -.6)) : x < 1.2 ? -.2 : lerp(-.2, .35, ramp(x, 1.2, 3.2));
        const bot = x < -.9 ? top - .9 + .25*ramp(x, -3.6, -.9) : x < 1.4 ? -.62 : lerp(-.62, -1.0, ramp(x, 1.4, 4.4));
        return top - .03 - f*(top - bot - .06); },
      speed: x => x < -.6 ? 5 : x < 1.4 ? 4 : 5.5, hot: x => ramp(x, -.1, .6)});
    return {spools: [], flows: [fl], glows: [], plumes: [], flames: [flame], fadePlume: pl,
      tags: [['Forebody ramp', 'vehicle nose compresses the air', -2.7, .35, .5], ['Oblique shock waves', '', -1.75, -.32, .5], ['Inlet / isolator', 'flow stays supersonic', -.75, -.45, .5],
             ['Fuel injection', '', -.15, -.22, .5], ['Supersonic combustion', '', .75, -.45, .5], ['Aftbody nozzle', 'underside expands exhaust', 2.5, .2, .5]]};
  });

  // ---------- ROCKET
  make('rocket', -.2, g => {
    lathe([[-3.6, 0], [-3.2, .35], [-2.7, .55], [-2.6, .62], [1.6, .62], [1.7, .55]], casingM, g);
    const pay = mesh(new T.CylinderGeometry(.28, .32, .45, 24), M('#d4af37', {metalness:.8, roughness:.3}), g, -3.0); pay.rotation.z = Math.PI/2;
    const tank = (x0, x1, col) => { const m = M(col, {metalness:.35, roughness:.5}); const c = mesh(new T.CylinderGeometry(.52, .52, x1 - x0, 32), m, g, (x0 + x1)/2); c.rotation.z = Math.PI/2;
      for (const [x, s] of [[x0, -1], [x1, 1]]){ const d = mesh(new T.SphereGeometry(.52, 24, 12, 0, Math.PI*2, 0, Math.PI/2), m, g, x); d.rotation.z = -s*Math.PI/2; d.scale.y = .35; } };
    tank(-2.4, -.8, '#6fa8dc'); tank(-.5, 1.0, '#c9a86a');
    for (const [x0, z] of [[-.8, .15], [1.0, -.15]]){ const l = mesh(new T.CylinderGeometry(.03, .03, 1.45 - x0, 8), shaftM, g, (x0 + 1.45)/2, -.42, z); l.rotation.z = Math.PI/2; }
    const pump = new T.Group(); pump.position.x = 1.45; g.add(pump);
    const ph = mesh(new T.CylinderGeometry(.2, .2, .26, 24), darkM, g, 1.45); ph.rotation.z = Math.PI/2;
    stage(pump, .14, .05, .18, 10, bladeCold, .05, .5);
    lathe([[1.75, 0], [1.75, .28], [2.2, .28], [2.36, .17]], copperM, g, true);
    lathe([[2.36, .17], [2.6, .3], [3.0, .47], [3.42, .62]], copperM, g);
    const pl = plume(g, 3.42, .6, 4.2, '#ff8a2a', '#fff2c8');
    const fl = flow(g, {x0: 2.3, x1: 7.6, n: 450, rIn: () => 0, rOut: x => x < 3.42 ? lerp(.17, .6, ramp(x, 2.36, 3.42)) : .6 + (x - 3.42)*.14,
      speed: () => 6, hot: () => 1, hotColor: '#ffb066'});
    return {spools: [[pump, 30]], flows: [fl], glows: [], plumes: [pl],
      tags: [['Payload / guidance', '', -3.0, .78, 0], ['Oxidizer tank', 'e.g. liquid oxygen', -1.6, .78, 0], ['Fuel tank', 'e.g. kerosene, hydrogen', .25, .78, 0],
             ['Turbopump', '', 1.45, .3, 0], ['Combustion chamber', '', 2.0, .4, 0], ['Bell nozzle', '', 3.05, .65, 0]]};
  });

  // ---------- GAS TURBINE as an aircraft auxiliary power unit (APU): shaft power for a generator and an air pump, no thrust
  make('gasturbine', .9, g => {
    const gen = mesh(new T.CylinderGeometry(.5, .5, 1.1, 40), M('#5c7a6a', {metalness:.4}), g, -3.55, 0, 0); gen.rotation.z = Math.PI/2;
    for (let i = 0; i < 6; i++) mesh(new T.CylinderGeometry(.515, .515, .04, 40), darkM, g, -3.95 + i*.16, 0, 0).rotation.z = Math.PI/2;
    mesh(box(.5, 1.25, 1.1), M('#8c96a0'), g, -2.72, -.08, 0); mesh(box(.42, .3, .8), darkM, g, -2.72, -.82, 0);        // gearbox and oil sump
    const rot = new T.Group(); g.add(rot); shaft(rot, -2.5, 1.55, .09);
    // centrifugal compressor wheel: air enters along the shaft and is flung outward
    const impeller = (x, R) => {
      lathe([[x - .02, .1], [x + .12, .16], [x + .28, .3], [x + .4, R*.75], [x + .44, R], [x + .5, R], [x + .5, .1]], shaftM, rot, true);
      const sh = new T.Shape([[0, .14], [0, R*.55], [.16, R*.62], [.3, R*.8], [.36, R], [.44, R], [.4, R*.75], [.28, .3], [.12, .16]].map(([a, r]) => new T.Vector2(x + a, r)));
      const bg = new T.ExtrudeGeometry(sh, {depth: .018, bevelEnabled: false}); bg.translate(0, 0, -.009);
      for (let i = 0; i < 16; i++) mesh(bg, bladeCold, rot).rotation.x = i/16*Math.PI*2;
    };
    impeller(-1.75, .72); impeller(-.65, .66);
    lathe([[-2.45, .9], [-2.3, .98], [-2.1, .9], [-1.95, .5], [-1.65, .5], [-1.4, .78], [-1.3, 1.0], [-1.05, 1.0], [-1.0, .5], [-.6, .46], [-.32, .7], [-.2, .92], [1.0, .92], [1.15, .74], [1.6, .66], [2.9, .7]], casingM, g);
    // bleed-air duct leaving the load compressor
    const duct = new T.TubeGeometry(new T.CatmullRomCurve3([[-1.18, -.8, .3], [-1.18, -1.15, .5], [-.8, -1.42, .6], [0, -1.45, .6], [1.1, -1.45, .6]].map(p => new T.Vector3(...p))), 40, .17, 18); mesh(duct, M('#4f8fc0', {metalness:.5}), g);
    stages(rot, 1.12, 1.4, 2, .26, .26, .56, .6, 24, bladeHot, .08, -.5);
    const glow = combustor(g, 0, .95, .34, .74);
    const pl = smoke(g, 2.9, .6, 1.5);
    const fl = flow(g, {x0: -2.4, x1: 4.2, n: 520, smokeFrom: 2.9,
      rIn: x => x < -1.7 ? .16 : x < -1.3 ? lerp(.16, .6, ramp(x, -1.7, -1.3)) : x < -.65 ? .16 : x < -.2 ? lerp(.16, .6, ramp(x, -.65, -.2)) : x < 1.0 ? .4 : .28,
      rOut: x => x < -1.95 ? .85 : x < -1.65 ? .46 : x < -1.3 ? lerp(.46, .9, ramp(x, -1.65, -1.3)) : x < -1.0 ? .8 : x < -.6 ? .42 : x < -.2 ? lerp(.42, .85, ramp(x, -.6, -.2)) : x < 1.0 ? .85 : .6,
      speed: x => x < 0 ? 1.7 : x < 1.4 ? 1.4 : 2, hot: x => ramp(x, 0, .8) - .35*ramp(x, 1.2, 1.6)});
    const bleed = flow(g, {x0: 1.1, x1: 2.6, n: 120, rIn: () => 0, rOut: () => 0, planar: (x, f) => -1.45 + (f - .5)*(.24 + (x - 1.1)*.25), speed: () => 1.6, hot: () => 0});
    return {spools: [[rot, 13]], flows: [fl, bleed], glows: [glow], plumes: [pl],
      tags: [['Generator', 'electricity for the aircraft', -3.55, .55, 0], ['Gearbox', '', -2.72, .58, 0], ['Load compressor', '', -1.4, 1.02, 0],
             ['Compressor', '', -.45, .75, 0], ['Combustion chamber', '', .5, .95, 0], ['Turbine', '', 1.3, .75, 0], ['Exhaust', 'little thrust', 2.7, .75, 0],
             ['Bleed air', 'cabin air and engine starting', 1.7, -1.2, .6]]};
  });

  // ---------- WHERE EACH ENGINE IS USED: a small model below the engine, with its engine glowing
  const hiM = new T.MeshStandardMaterial({color: '#ffb347', emissive: '#ff8a2a', emissiveIntensity: .6, roughness: .4, metalness: .3});
  const exM = {white: M('#e9edf1', {metalness: .2, roughness: .45}), grey: M('#9aa5b1', {metalness: .4}), dark: darkM,
               red: M('#d64545', {metalness: .2, roughness: .4}), glass: M('#24527d', {metalness: .5, roughness: .1}), green: M('#5c7a6a', {metalness: .3})};
  const exFlameM = new T.MeshBasicMaterial({color: '#ff8a2a', transparent: true, opacity: .75, blending: T.AdditiveBlending, depthWrite: false});
  const spinners = [], flames = []; let building = null;   // spinners and flames remember which engine's example they belong to
  const cylX = (e, r0, r1, len, mat, x, y = 0, z = 0, seg = 18) => { const m = mesh(new T.CylinderGeometry(r1, r0, len, seg), mat, e, x, y, z); m.rotation.z = -Math.PI/2; return m; };  // along +x, r0 at the left
  const flameX = (e, r, len, x, y = 0, z = 0) => { const f = new T.Mesh(new T.ConeGeometry(r, len, 16, 1, true), exFlameM); f.rotation.z = Math.PI/2; f.position.set(x + len/2, y, z); e.add(f); f.userData.owner = building; flames.push(f); return f; };
  const flatShape = (pts, depth) => { const sh = new T.Shape(); sh.moveTo(pts[0][0], pts[0][1]); for (const q of pts.slice(1)) sh.lineTo(q[0], q[1]); const g = new T.ExtrudeGeometry(sh, {depth, bevelEnabled: false}); g.translate(0, 0, -depth/2); return g; };
  const wingXZ = (e, pts, mat, y) => { const m = mesh(flatShape(pts.map(([x, z]) => [x, -z]), .03), mat, e, 0, y, 0); m.rotation.x = -Math.PI/2; return m; };  // planform in the x-z plane
  const airliner = (e, engineM) => {                     // twin-engine jet airliner
    cylX(e, .2, .2, 3.0, exM.white, 0);
    mesh(new T.SphereGeometry(.2, 18, 12), exM.white, e, -1.5, 0, 0).scale.x = 1.6;
    mesh(new T.ConeGeometry(.2, .55, 18), exM.white, e, 1.77, .05, 0).rotation.z = -Math.PI/2;
    for (const sz of [-1, 1]){
      wingXZ(e, [[-.45, .15*sz], [.35, 1.55*sz], [.55, 1.55*sz], [.25, .15*sz]], exM.white, -.08);
      cylX(e, .11, .1, .5, engineM, -.1, -.2, .6*sz);       // turbofan engines under the wings
      wingXZ(e, [[1.25, .1*sz], [1.6, .55*sz], [1.7, .55*sz], [1.55, .1*sz]], exM.white, .08);
    }
    mesh(flatShape([[1.1, .15], [1.55, .7], [1.72, .7], [1.7, .15]], .03), exM.grey, e);
  };
  const EXAMPLES = {
    turboshaft: e => {                                   // helicopter
      mesh(new T.SphereGeometry(.45, 24, 16), exM.red, e).scale.set(1.5, .9, .9);
      mesh(new T.SphereGeometry(.3, 20, 12), exM.glass, e, -.45, .05, 0).scale.set(1, .8, .9);
      cylX(e, .08, .04, 1.5, exM.red, 1.2, .15);
      mesh(box(.25, .38, .03), exM.red, e, 1.92, .3, 0);
      const tr = new T.Group(); tr.position.set(1.92, .3, .06); e.add(tr); mesh(box(.03, .42, .02), exM.dark, tr); spinners.push([tr, 'z', 30, building]);
      for (const z of [-.3, .3]){ mesh(box(1.3, .04, .04), exM.dark, e, 0, -.52, z); for (const x of [-.35, .35]) mesh(box(.03, .14, .03), exM.dark, e, x, -.44, z); }
      mesh(box(.72, .24, .38), hiM, e, .3, .46, 0);      // the turboshaft engine above the cabin
      mesh(new T.CylinderGeometry(.04, .04, .22, 10), exM.grey, e, 0, .66, 0);
      const rot = new T.Group(); rot.position.set(0, .77, 0); e.add(rot); spinners.push([rot, 'y', 14, building]);
      for (let i = 0; i < 4; i++){ const piv = new T.Group(); piv.rotation.y = i*Math.PI/2; rot.add(piv); mesh(box(1.15, .02, .09), exM.dark, piv, .6, 0, 0); }
    },
    piston: e => {                                       // Cessna 182 Skylane
      const p = buildSkylane(T, {engineMat: hiM}); p.root.rotation.y = Math.PI - .5; p.root.scale.setScalar(.36); p.root.position.set(-1.5, -.5, 0); e.add(p.root); spinners.push([p.prop, 'x', 22, building]);
    },
    turboprop: e => {                                    // ATR 72 regional airliner
      const p = buildATR72(T, {engineMat: hiM}); p.root.rotation.y = Math.PI - .45; p.root.scale.setScalar(.18); p.root.position.set(.5, -.65, 0); e.add(p.root); for (const pr of p.props) spinners.push([pr, 'x', 22, building]);
    },
    turbofan: e => airliner(e, hiM),
    turbojet: e => {                                     // MiG-21 and Concorde, each at its own scale; both rolled a little to show the wing shape
      const mig = new T.Group(); mig.position.set(-1.1, 0, 0); mig.rotation.x = .5; e.add(mig);
      const silver = M('#c6ced6', {metalness: .45, roughness: .4, side: T.DoubleSide});
      lathe([[-1.42, .08], [-1.36, .092], [-1.0, .122], [.9, .13], [1.3, .115]], silver, mig, true);
      cylX(mig, .078, .078, .02, exM.dark, -1.36);       // nose air intake with its shock cone
      mesh(new T.ConeGeometry(.055, .24, 18), exM.green, mig, -1.46, 0, 0).rotation.z = Math.PI/2;
      cylX(mig, .008, .012, .5, exM.dark, -1.6, .09);    // air data boom
      mesh(new T.SphereGeometry(.09, 18, 12), exM.glass, mig, -.8, .11, 0).scale.set(2.3, .9, .8);
      cylX(mig, .068, .05, 1.5, silver, .1, .1);         // spine behind the canopy
      const star = (x, y, z, r, flat) => { const p = []; for (let k = 0; k < 10; k++){ const a = Math.PI/2 + k*Math.PI/5, q = k % 2 ? r*.4 : r; p.push([q*Math.cos(a), q*Math.sin(a)]); }
        const o = mesh(flatShape(p, .036), exM.red, mig, x, y, z); if (flat) o.rotation.x = -Math.PI/2; };
      for (const sz of [-1, 1]){
        wingXZ(mig, [[-.45, .1*sz], [.47, .73*sz], [.56, .73*sz], [.56, .1*sz]], silver, 0);
        wingXZ(mig, [[.92, .1*sz], [1.3, .38*sz], [1.42, .38*sz], [1.24, .1*sz]], silver, -.01); star(.36, 0, .47*sz, .085, true);
      }
      mesh(flatShape([[.55, .1], [1.13, .56], [1.4, .56], [1.27, .1]], .03), silver, mig); star(1.12, .36, 0, .08);
      mesh(flatShape([[.65, -.1], [.8, -.22], [1.12, -.22], [1.2, -.1]], .02), silver, mig);
      cylX(mig, .115, .105, .16, hiM, 1.37); flameX(mig, .085, .5, 1.45);

      const con = new T.Group(); con.position.set(3.4, 0, 0); con.rotation.x = .5; e.add(con);
      lathe([[-2.1, 0], [-1.95, .03], [-1.6, .078], [-1.3, .1], [1.0, .1], [1.7, .055], [2.1, .005]], exM.white, con, true);
      mesh(box(.1, .03, .1), exM.dark, con, -1.62, .062, 0);
      for (const sz of [-1, 1]){
        wingXZ(con, [[-1.05, .07], [-.6, .17], [-.1, .31], [.35, .47], [.8, .75], [1.1, .87], [1.32, .87], [1.42, .5], [1.45, .07]].map(([x, z]) => [x, z*sz]), exM.white, -.05);   // slender ogee delta
        mesh(box(.8, .11, .22), exM.grey, con, .95, -.12, .37*sz);
        for (const dz of [-.055, .055]){ cylX(con, .05, .045, .2, hiM, 1.44, -.12, .37*sz + dz); flameX(con, .035, .28, 1.54, -.12, .37*sz + dz); }   // four turbojets in pairs
      }
      mesh(flatShape([[.75, .08], [1.3, .48], [1.48, .48], [1.8, .24], [1.85, .05]], .03), exM.white, con);
      return [['MiG-21', 'one turbojet', -1.4, .22, 0], ['Concorde', 'four turbojets', 2.9, .16, 0]];
    },
    ramjet: e => {                                       // supersonic cruise missile
      cylX(e, .12, .12, 2.4, exM.white, -.1);
      mesh(new T.ConeGeometry(.12, .5, 18), exM.white, e, -1.55, 0, 0).rotation.z = Math.PI/2;
      cylX(e, .125, .125, 1.0, hiM, .6);                 // the ramjet section
      mesh(box(.6, .1, .14), hiM, e, .1, -.16, 0);       // air intake
      for (let i = 0; i < 4; i++){ const piv = new T.Group(); piv.rotation.x = i*Math.PI/2 + Math.PI/4; piv.position.x = .95; e.add(piv); mesh(box(.3, .22, .02), exM.grey, piv, 0, .2, 0); }
      flameX(e, .1, .6, 1.1);
    },
    scramjet: e => {                                     // hypersonic test aircraft
      mesh(flatShape([[-1.4, .02], [1.1, .2], [1.3, .08], [1.3, -.08], [.3, -.16], [-1.4, .02]], .8), exM.grey, e);
      for (const z of [-.3, .3]) mesh(flatShape([[.9, .15], [1.25, .45], [1.32, .45], [1.3, .1]], .02), exM.grey, e, 0, 0, z);
      mesh(box(1.0, .12, .6), hiM, e, .45, -.22, 0);     // the scramjet module underneath
      flameX(e, .08, .7, .95, -.22);
    },
    rocket: e => {                                       // space launcher climbing away
      const r = new T.Group(); r.rotation.z = .64; r.position.set(.2, .55, 0); r.scale.setScalar(.72); e.add(r);   // built along +y, tilted so the nose leads up and to the left
      mesh(new T.CylinderGeometry(.18, .18, 2.4, 24), exM.white, r, 0, 0, 0);
      mesh(new T.CylinderGeometry(.185, .185, .12, 24), exM.dark, r, 0, .35, 0);
      mesh(new T.ConeGeometry(.18, .5, 24), exM.white, r, 0, 1.45, 0);
      for (const [x, z] of [[0, 0], [.09, .08], [-.09, .08], [0, -.1]]){ const b = mesh(new T.CylinderGeometry(.04, .07, .14, 12), hiM, r, x, -1.27, z); }
      const f = new T.Mesh(new T.ConeGeometry(.2, 1.0, 16, 1, true), exFlameM); f.rotation.z = Math.PI; f.position.y = -1.85; r.add(f); f.userData.owner = building; flames.push(f);
    },
    gasturbine: e => {                                   // airliner with its auxiliary power unit in the tail cone
      const p = new T.Group(); p.scale.setScalar(1.15); e.add(p); airliner(p, exM.grey);
      mesh(new T.ConeGeometry(.125, .36, 18), hiM, p, 1.9, .05, 0).rotation.z = -Math.PI/2;
    },
  };
  for (const [name, build] of Object.entries(EXAMPLES)){
    building = name; const eng = engines[name], e = new T.Group(), sc = eng.group.scale.y;
    e.position.set(.3/sc - eng.group.position.x/sc, -2.55/sc, 0); e.scale.setScalar(.85/sc); eng.group.add(e); const named = build(e);
    e.updateMatrix(); if (Array.isArray(named)) for (const [n, sub, ...p] of named) eng.tags.push([n, sub, ...new T.Vector3(...p).applyMatrix4(e.matrix).toArray(), 24]);   // examples may name their aircraft
    eng.example = e;
  }

  let current = null, currentName = null;
  const show = name => { for (const k in engines) engines[k].group.visible = k === name; current = engines[name] || null; currentName = name; };
  const update = (t, dt, reduce) => {
    if (!current) return;
    const e = current, flick = reduce ? 1 : 1 + .08*Math.sin(t*23) + .05*Math.sin(t*37 + 1);
    if (!reduce){
      for (const [g, w] of e.spools) g.rotation.x += w*dt;
      for (const f of e.flows) f(dt);
    }
    for (const m of e.glows) m.emissiveIntensity = 1.5*flick;
    for (const p of e.plumes) if (!smokes.includes(p)) p.scale.set(flick, 1 + (flick - 1)*.6, 1 + (flick - 1)*.6);
    for (const f of e.flames || []) f.material.opacity = .4*flick;
    hiM.emissiveIntensity = reduce ? .7 : .35 + .45*(.5 + .5*Math.sin(t*3));     // the engine on the example glows
    if (!reduce) for (const [o, ax, w, owner] of spinners) if (owner === currentName) o.rotation[ax] += w*dt;
    for (const f of flames) if (f.userData.owner === currentName) f.scale.set(1, flick, 1);
    for (const sm of smokes) if (e.plumes.includes(sm)) sm.userData.update(reduce ? 0 : dt);
  };
  return {root, show, update, engines, tags: () => current ? current.tags : [], group: () => current ? current.group : null};
}
if (typeof module !== 'undefined') module.exports = {buildEngines};
