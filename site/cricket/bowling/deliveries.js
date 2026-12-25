// Every delivery is only a set of launch conditions: speed, seam, spin axis and release point. What it then does is up to the physics.
import { DT, PITCH } from '../core/config.js';
import { makeBall, trace } from '../physics/ball.js';
import { clamp, cross, DEG, gauss, mul, norm, qbasis } from '../core/vec.js';

// kph [low, high], seam = angle of the seam in degrees (+ = towards slip for a right-handed batter), rev = spin in revolutions a second,
// axis: 'seam' = backspin round the seam axis, or [side, top, drill]: side + turns from leg to off, top + is overspin. len = usual pitching distance from the stumps.
export const DELIVERIES = {
  seam:      { name: 'Seam up', type: 'fast', kph: [126, 138], seam: 2, rev: 20, axis: 'seam', len: 6.4 },
  outswing:  { name: 'Outswinger', type: 'fast', kph: [122, 134], seam: 20, rev: 21, axis: 'seam', len: 5.4 },
  inswing:   { name: 'Inswinger', type: 'fast', kph: [122, 135], seam: -20, rev: 21, axis: 'seam', len: 5.2 },
  yorker:    { name: 'Yorker', type: 'fast', kph: [132, 143], seam: 2, rev: 18, axis: 'seam', len: 1.6 },
  wideyorker:{ name: 'Wide yorker', type: 'fast', kph: [130, 140], seam: 2, rev: 18, axis: 'seam', len: 1.6, line: 0.62 },
  bouncer:   { name: 'Bouncer', type: 'fast', kph: [132, 144], seam: 4, rev: 22, axis: 'seam', len: 10.2 },
  slower:    { name: 'Slower ball', type: 'fast', kph: [98, 110], seam: 60, rev: 12, axis: [0.3, 0.7, 0], len: 5 },
  offcutter: { name: 'Off-cutter', type: 'fast', kph: [108, 120], seam: -30, rev: 21, axis: [-0.9, 0.2, 0.2], len: 6 },
  legcutter: { name: 'Leg-cutter', type: 'fast', kph: [108, 120], seam: 30, rev: 21, axis: [0.9, 0.2, 0.2], len: 6 },
  cross:     { name: 'Cross seam', type: 'fast', kph: [124, 136], seam: 88, rev: 16, axis: 'back', len: 7 },
  knuckle:   { name: 'Knuckleball', type: 'fast', kph: [100, 112], seam: 6, rev: 1.2, axis: 'seam', len: 4.6 },
  reverse:   { name: 'Reverse swing', type: 'fast', kph: [136, 146], seam: 20, rev: 20, axis: 'seam', len: 3.2, wear: 0.9 },
  offbreak:  { name: 'Off-break', type: 'spin', kph: [76, 88], seam: -40, rev: 32, axis: [-0.92, 0.35, 0.15], len: 4.4 },
  legbreak:  { name: 'Leg-break', type: 'spin', kph: [74, 86], seam: 40, rev: 34, axis: [0.94, 0.3, 0.12], len: 4.4 },
  googly:    { name: 'Googly', type: 'spin', kph: [74, 85], seam: -40, rev: 30, axis: [-0.88, 0.45, 0.1], len: 4.4 },
  topspin:   { name: 'Topspinner', type: 'spin', kph: [76, 86], seam: 0, rev: 33, axis: [0.1, 1, 0], len: 4.8 },
  slider:    { name: 'Slider', type: 'spin', kph: [84, 94], seam: 50, rev: 22, axis: [0.35, -0.6, 0.6], len: 4.2 },
  flipper:   { name: 'Flipper', type: 'spin', kph: [86, 97], seam: 4, rev: 24, axis: 'back', len: 5 },
  arm:       { name: 'Arm ball', type: 'spin', kph: [86, 96], seam: 18, rev: 18, axis: 'seam', len: 4.2 },
  flighted:  { name: 'Flighted', type: 'spin', kph: [66, 74], seam: -40, rev: 34, axis: [-0.8, 0.6, 0.1], len: 3.6 },
  quicker:   { name: 'Quicker one', type: 'spin', kph: [92, 102], seam: -40, rev: 24, axis: [-0.5, -0.3, 0.2], len: 4 },
};
// Right-arm over the wicket lets go just off-side of the stumps (seen by a right-hander); left-arm over mirrors it.
export const releasePoint = (type, arm = 1, round = false, h = 1.82) => [(round ? -1.0 : type === 'spin' ? 0.42 : 0.36) * arm, h * (type === 'spin' ? 1.17 : 1.2), -PITCH.HALF + PITCH.POP + (type === 'spin' ? 0.05 : 0.25)];

// Ball in the hand at the moment of release. o: {id, kph, hand (batter), arm, el, az, seamErr, rev, swing}
export function launch(o) {
  const D = DELIVERIES[o.id], b = makeBall(o.ball || 'red'), s = o.kph / 3.6, ce = Math.cos(o.el), hd = o.hand || 1, dir = [Math.sin(o.az) * ce, Math.sin(o.el), Math.cos(o.az) * ce]; b.live = true; b.p = (o.from || releasePoint(D.type, o.arm)).slice(); b.v = mul(dir, s); b.wear = o.wear ?? D.wear ?? 0.15;
  const a = (D.seam * (o.swing ?? 1) * hd + (o.seamErr || 0)) * DEG + o.az, ax = [Math.cos(a), 0, -Math.sin(a)], z = [Math.sin(a), 0, Math.cos(a)], W = (o.rev ?? D.rev) * 2 * Math.PI; b.q = qbasis(cross(ax, z), ax, z);
  // backspin about the seam axis turns the front of the ball upwards: w along -x for a ball going +z
  b.w = D.axis === 'seam' ? mul(ax, -W) : D.axis === 'back' ? [-W, 0, 0] : mul(norm([D.axis[1], D.axis[2] * hd, -D.axis[0] * hd]), W); return b;
}
// Finds the launch angles that pitch the ball on the target, trying them in the real physics. No force ever steers it afterwards.
export function solve(o, target, env) {
  let el = -0.06, az = 0; const from = o.from || releasePoint(DELIVERIES[o.id].type, o.arm); az = Math.atan2(target[0] - from[0], target[1] - from[2]);
  const land = (e, a) => { const b = launch({ ...o, from, el: e, az: a }); let at = null; const r = trace(b, env, 2.4, (c, t, p, h) => { if (h) at = h.p; return !!h || c.p[2] > PITCH.HALF + 8; }, null, DT * 2); return at ? [at[0], at[2]] : [r.b.p[0], r.b.p[2] + r.b.p[1] * 4]; };
  let L = land(el, az); for (let i = 0; i < 12; i++) {
    const ex = target[0] - L[0], ez = target[1] - L[1]; if (Math.abs(ex) < 0.004 && Math.abs(ez) < 0.012) break; const h = 0.002, E = land(el + h, az), A = land(el, az + h), a = (E[0] - L[0]) / h, b = (A[0] - L[0]) / h, c = (E[1] - L[1]) / h, d = (A[1] - L[1]) / h, D = a * d - b * c; if (Math.abs(D) < 1e-6) break;
    el = clamp(el + clamp((d * ex - b * ez) / D, -0.06, 0.06), -0.35, 0.45); az = clamp(az + clamp((a * ez - c * ex) / D, -0.06, 0.06), -0.3, 0.3); L = land(el, az);
  } return { el, az, from, err: Math.hypot(target[0] - L[0], target[1] - L[1]) };
}
// A bowler's human error: small mistakes in speed, angles and seam at the moment of release. skill 0..1.
export function execute(o, sol, rng, skill = 0.8, slip = 0) { const k = 1 - skill; return launch({ ...o, from: sol.from, kph: o.kph * (1 + gauss(rng) * 0.012 * (0.4 + k) - Math.abs(slip) * 0.06), el: sol.el + (gauss(rng) * 0.0135 * (0.12 + k)) - slip * 0.05, az: sol.az + gauss(rng) * 0.0125 * (0.12 + k) + slip * 0.012, seamErr: gauss(rng) * 9 * k }); }
