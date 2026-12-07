/* Airport traffic: an airliner and a light aircraft land, taxi, park and take off again on one shared loop.
   Routes are smooth curves through taxiway centrelines (points are [x, z] on the ground or [x, y, z] in the air).
   The cargo airliner lands on runway 09, takes the high-speed exit and parks at the free cargo stand; later it pushes back,
   taxis to the 09 threshold and departs. The terminal airliner departs from its gate, and on return rolls out to the end
   of the runway and takes the last exit. The light aircraft leaves general-aviation parking, flies a circuit, lands short
   and turns off mid-runway. */
function buildTraffic(T, planes){
  const G = .03;                                         // wheels-on-ground height
  const V = p => p.length === 2 ? new T.Vector3(p[0], G, p[1]) : new T.Vector3(p[0], p[1], p[2]);
  const EASE = {linear: u => u, in: u => u*u, out: u => 1 - (1 - u)*(1 - u), inout: u => u*u*(3 - 2*u)};
  const route = legs => {
    let t = 0;
    const out = legs.map(l => {
      if (l.hold !== undefined){ const o = Object.assign({t0: t, dur: l.hold}, l); t += l.hold; return o; }
      const curve = new T.CatmullRomCurve3(l.pts.map(V), false, 'centripetal');
      const o = Object.assign({t0: t, dur: curve.getLength()/l.v, curve, ease: 'linear'}, l); t += o.dur; return o;
    });
    return {legs: out, total: t};
  };
  // shared ground paths
  const B_TO_HOLD_09 = [[-13.6, -2.2], [-14.6, -2.5], [-15, -3.2], [-15, -3.9], [-15.4, -4.75], [-16.2, -5.05], [-16.85, -5.6], [-17, -6.3], [-17, -6.6]];
  // turn onto the runway, then a short straight stretch on the centreline so the aircraft stops exactly aligned
  const LINE_UP_09 = [[-17, -6.6], [-17, -7.2], [-16.8, -7.7], [-16.3, -7.97], [-15.7, -8], [-15.2, -8], [-14.9, -8]];
  const APRON_TO_B = [[3.85, -0.6], [4, -1.3], [3.8, -1.95], [3.1, -2.2]];

  const airliner = route([
    {pts: [[-50, 6.5, -8], [-30, 2.9, -8], [-17, .4, -8], [-14, G, -8]], v: 5.6, air: true},            // final approach to 09
    {pts: [[-14, -8], [-6, -8], [-2.6, -8]], v: 2.4, ease: 'out'},                                     // touchdown and rollout
    {pts: [[-2.6, -8], [-1.2, -7.95], [.2, -7.6], [1, -7.25], [3.8, -6.2], [6.6, -5.15], [7.8, -5], [9, -5]], v: 1.6},   // high-speed exit
    {pts: [[9, -5], [13.6, -5], [14.6, -4.7], [15, -4], [15, -3.4], [14.7, -2.5], [13.9, -2.2], [5.2, -2.2], [4.3, -1.9], [4, -1.3], [3.9, -.6], [3.65, .1], [3.6, .8]], v: 1.3},
    {pts: [[3.6, .8], [3.6, 1.6], [3.6, 2.3]], v: .6, ease: 'out'},                                     // onto the cargo stand
    {hold: 22},                                                                                         // parked: unloading
    {pts: [[3.6, 2.3], [3.6, 1.2], [3.2, .4], [2.4, .05]], v: .45, ease: 'inout', rev: true},          // pushback
    {hold: 3},
    {pts: [[2.4, .05], [3.2, -.15], ...APRON_TO_B, ...B_TO_HOLD_09], v: 1.3, ease: 'inout'},            // taxi to the 09 holding point
    {hold: 5},
    {pts: LINE_UP_09, v: .8, ease: 'inout'}, {hold: 2},                                                 // line up and wait
    {pts: [[-14.9, -8], [-6, -8], [1, -8]], v: 2.8, ease: 'in'},                                          // take-off roll
    {pts: [[1, G, -8], [6, .5, -8], [16, 2.4, -8], [30, 5.5, -8], [44, 8.5, -8]], v: 5.6, air: true},   // climb out
  ]);
  const ga = route([
    {pts: [[.8, 3.9], [.8, 4.5], [1.25, 4.85], [1.7, 4.45], [1.7, 1.6], [2, .4], [3, -.2], ...APRON_TO_B, ...B_TO_HOLD_09], v: 1.1, ease: 'inout'},
    {hold: 3},
    {pts: LINE_UP_09, v: .6, ease: 'inout'}, {hold: 1},
    {pts: [[-14.9, -8], [-9.5, -8]], v: 1.3, ease: 'in'},
    {pts: [[-9.5, G, -8], [-4, .4, -8], [6, 1.6, -8], [14, 2.4, -9], [18, 2.8, -12.5], [14, 3, -16.5], [0, 3, -17], [-16, 3, -17],
           [-26, 2.8, -15.5], [-30, 2.4, -11.5], [-27, 1.8, -8.4], [-22, 1, -8], [-14.5, G, -8]], v: 2.6, air: true},   // left-hand circuit
    {pts: [[-14.5, -8], [-9, -8], [-7.4, -8]], v: 1.2, ease: 'out'},
    {pts: [[-7.4, -8], [-6.8, -7.95], [-6.25, -7.6], [-6, -7], [-6, -6.2], [-5.8, -5.4], [-5.1, -5], [-2.1, -5], [-1.3, -4.7], [-1, -4], [-1, -3.2],
           [-.7, -2.5], [0, -2.2], [2.9, -2.2], [3.7, -2], [4, -1.4], [3.9, -.7], [3.3, -.1], [2.2, .7], [1.2, 1.6], [.85, 2.6]], v: 1.1},
    {pts: [[.85, 2.6], [.82, 3.3], [.8, 3.9]], v: .5, ease: 'out'},                                     // back into its parking spot
  ]);
  // airliner at the terminal gate next to the tower: pushback, taxi out, depart, then land and return to the same gate
  const term = route([
    {pts: [[-3.8, 3.75], [-3.8, 1.4], [-4, .15], [-4.5, -.3], [-5.2, -.45]], v: .45, ease: 'inout', rev: true},   // pushback, nose turns east
    {hold: 3},
    {pts: [[-5.2, -.45], [-3, -.45], [3.4, -.45], [3.85, -.65], [4, -1.1], [3.8, -1.95], [3.1, -2.2], ...B_TO_HOLD_09], v: 1.3, ease: 'inout'},
    {hold: 5},
    {pts: LINE_UP_09, v: .8, ease: 'inout'}, {hold: 2},
    {pts: [[-14.9, -8], [-6, -8], [1, -8]], v: 2.8, ease: 'in'},
    {pts: [[1, G, -8], [6, .5, -8], [16, 2.4, -8], [30, 5.5, -8], [44, 8.5, -8]], v: 5.6, air: true},
    {hold: 8, hide: true},                                                                                      // away
    {pts: [[-50, 6.5, -8], [-30, 2.9, -8], [-17, .4, -8], [-14, G, -8]], v: 5.6, air: true},
    {pts: [[-14, -8], [0, -8], [12, -8], [16.2, -8]], v: 2.4, ease: 'out'},                           // long rollout to the end of the runway
    {pts: [[16.2, -8], [16.75, -7.75], [17, -7.2], [17, -6.3], [16.8, -5.4], [16.1, -5.02], [15.4, -4.7], [15.05, -4], [15, -3.4],
           [14.8, -2.6], [14.2, -2.25], [13.4, -2.2], [4.9, -2.2], [4.2, -1.9], [4, -1.3], [3.9, -.8], [3.4, -.48], [2.6, -.45],
           [-3, -.45], [-3.55, -.3], [-3.8, .2], [-3.8, 1]], v: 1.2},                                           // last exit, taxiways A and B, apron
    {pts: [[-3.8, 1], [-3.8, 2.6], [-3.8, 3.75]], v: .6, ease: 'out'},                                         // onto the gate
  ]);
  const PERIOD = Math.ceil(Math.max(airliner.total, ga.total) + 12);
  const pad = (r, extra) => { const last = r.legs[r.legs.length - 1]; r.legs.push(Object.assign({t0: r.total, dur: PERIOD - r.total, hold: PERIOD - r.total}, extra)); r.total = PERIOD; return last; };
  pad(airliner, {hide: true});                          // out of sight until the next approach
  pad(ga, {});                                          // parked until the next departure
  pad(term, {});                                        // at the gate until the next departure

  const pose = (r, t) => {
    t = ((t % PERIOD) + PERIOD) % PERIOD;
    let i = r.legs.findIndex(l => t < l.t0 + l.dur); if (i < 0) i = r.legs.length - 1;
    let l = r.legs[i], u = 1, hide = !!l.hide;
    if (l.hold !== undefined){ let j = i; while (r.legs[j].hold !== undefined) j--; l = r.legs[j]; }   // holding: stay at the end of the last move
    else u = EASE[l.ease]((t - l.t0)/l.dur);
    const p = l.curve.getPointAt(u), d = l.curve.getTangentAt(u); if (l.rev) d.negate();
    return {p, d, air: !!l.air, hide: hide || Math.abs(p.x) > 32};
  };
  const OFFSET = {airliner: 0, ga: 6, term: 120};   // chosen (by simulation) so the aircraft stay well apart all round the loop
  const state = {};
  for (const k of ['airliner', 'ga', 'term']){ planes[k].rotation.order = 'YXZ'; state[k] = {head: null, bank: 0}; }
  const update = (t, dt) => {
    for (const [k, r] of [['airliner', airliner], ['ga', ga], ['term', term]]){
      const o = planes[k], s = state[k], q = pose(r, t + OFFSET[k]);
      o.visible = !q.hide; o.position.copy(q.p);
      const head = Math.atan2(q.d.x, q.d.z), climb = Math.asin(Math.max(-1, Math.min(1, q.d.y)));
      let turn = 0;
      if (s.head !== null && dt > 0){ turn = Math.atan2(Math.sin(head - s.head), Math.cos(head - s.head))/dt; }
      s.head = head;
      const goal = q.air ? Math.max(-.6, Math.min(.6, -turn*.9)) : 0;
      s.bank += (goal - s.bank)*Math.min(1, dt*3);
      o.rotation.set(-(climb + (q.air ? .05 : 0)), head, s.bank);
    }
  };
  return {update, PERIOD, pose: (k, t) => pose({airliner, ga, term}[k], t + OFFSET[k]), totals: {airliner: airliner.total, ga: ga.total}};
}
if (typeof module !== 'undefined') module.exports = {buildTraffic};
