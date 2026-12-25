// Turns a stroke, an aim and what the batter can see of the ball into a bat movement: arms turning about the shoulders, bat turning about
// the wrists, in one tilted plane. After the swing starts nothing corrects it. All maths is for a right-hander; a left-hander is its mirror image.
import { BALLS, BAT } from '../core/config.js';
import { add, clamp, cross, DEG, dot, len, mad, mix, mul, norm, qaxis, qbasis, qmul, qrot, qslerp, smooth, sub } from '../core/vec.js';

export const HAND = (BAT.HAND_LOW + BAT.HAND_TOP) / 2, ARM = 0.55, LEVER = HAND - BAT.SWEET[1];
const ortho = (h, n) => norm(mad(h, n, -dot(h, n)), [0, 1, 0]);
export const mirror = (P) => ({ p: [-P.p[0], P.p[1], P.p[2]], q: [P.q[0], -P.q[1], -P.q[2], P.q[3]] });
const grip = (P) => mad(P.p, qrot(P.q, [0, HAND, 0]), 1), hang = (g, q) => ({ p: sub(g, qrot(q, [0, HAND, 0])), q });
export const blend = (A, B, k) => k <= 0 ? A : k >= 1 ? B : hang(mix(grip(A), grip(B), k), qslerp(A.q, B.q, k));

// Face direction that sends a ball arriving at vin towards direction d off a bat moving at V. k = share of the closing speed returned.
export function faceFor(vin, d, V, kind = 'red', soft = 0) {
  const B = BALLS[kind], k = (1 + B.eBat * (1 - 0.55 * soft) * 1.03) / (1 + B.m * 1.02 * (1 + 0.4 * soft)); let n = norm(d);
  for (let i = 0; i < 14; i++) { const J = Math.max(0.5, k * (V - dot(vin, n))), out = Math.max(0.5, dot(add(vin, mul(n, J)), d)), m = norm(sub(mul(d, out), vin)); n = norm(mix(n, m, 0.6)); } return n;
}
// body = {x, z} centre of the batter; ball = {p, v} expected at contact
export function plan(st, { P, vin, az, loft, body, power = 1, kind = 'red', t0, tc }) {
  const V = st.V * (0.45 + 0.55 * power), el = (loft ? st.up : st.el) * DEG, a = az * DEG, d = [Math.sin(a) * Math.cos(el), Math.sin(el), -Math.cos(a) * Math.cos(el)], n = faceFor(vin, d, V, kind, st.soft), lat = P[0] - body.x; let u;
  if (st.plane === 'v') u = ortho(st.ramp ? [-0.35, 0.5, 0.9] : [-clamp((lat - 0.08) * 0.75, -0.25, 0.85) - (st.tilt || 0) * 0.6, 1, 0.05], n);
  else u = ortho([body.x - P[0] - 0.12 * Math.sign(lat || 1), clamp(1.12 - P[1], 0.12, 0.9) * (st.knee ? 0.45 : 0.6), body.z - 0.1 - P[2]], n);
  const by = clamp(Math.min(BAT.SWEET[1], (P[1] - 0.012) / Math.max(0.3, u[1])), 0.03, BAT.SWEET[1]), qc = qbasis(cross(u, n), u, n), g = add(P, sub(qrot(qc, [0, HAND - by, 0]), mul(n, BAT.FACE_Z + BALLS[kind].r)));
  const s = norm(cross(mul(u, -1), n)), wb = V * 0.72 / LEVER, wa = V * 0.28 / ARM, T = tc - t0; if (Math.abs(V) < 3) return { st, s, qc, g, O: mad(g, u, ARM), wb: 0, wa: 0, A: st.back, Aa: st.arm, F: st.on, Fa: st.armOn, push: mul(n, V), t0, tc, T, Tf: 0.25, n };
  return { st, s, qc, g, O: mad(g, u, ARM), wb, wa, A: Math.max(st.back * (0.55 + 0.45 * power), wb * T / 2.7), Aa: Math.max(st.arm * (0.55 + 0.45 * power), wa * T / 2.7), F: st.on, Fa: st.armOn, push: mul(n, 0.7), t0, tc, T, Tf: Math.min(0.34, 2.7 * st.on / wb), n };
}
const down = (u, A, m) => -A * (2 * u * u * u - 3 * u * u + 1) + m * (u * u * u - u * u), through = (u, F, m) => F * (3 * u * u - 2 * u * u * u) + m * (u * u * u - 2 * u * u + u);
export const peak = (p) => Math.max(1.6 * p.A / p.T, p.wb) * 0.85 + Math.max(1.6 * p.Aa / p.T, p.wa) * 0.6 + 9;   // upper bound for the speed of any point of the bat
export function pose(pl, t, from) {
  const k = t - pl.tc; let th, ph;
  if (k < 0) { const u = clamp(1 + k / pl.T, 0, 1); th = down(u, pl.A, pl.wb * pl.T); ph = down(u, pl.Aa, pl.wa * pl.T); } else { const u = clamp(k / pl.Tf, 0, 1); th = through(u, pl.F, pl.wb * pl.Tf); const f = Math.min(pl.Tf * 1.15, 2.7 * Math.abs(pl.Fa) / (pl.wa || 1e-9)), w = clamp(k / f, 0, 1); ph = through(w, pl.Fa, pl.wa * f); }
  const q = qmul(qaxis(pl.s, th), pl.qc), g = mad(add(pl.O, qrot(qaxis(pl.s, ph), sub(pl.g, pl.O))), pl.push, clamp(k, -pl.T, pl.Tf)); let P = hang(g, q);
  if (from) P = blend(from, P, smooth((t - pl.t0) / (pl.T * 0.5))); return ground(P);
}
// the bat may brush the pitch but never goes into it
export function ground(P) { let low = 1e9; for (const x of [-BAT.HW, BAT.HW]) for (const z of [BAT.FACE_Z, BAT.FACE_Z - BAT.SPINE]) low = Math.min(low, P.p[1] + qrot(P.q, [x, 0, z])[1]); return low < 0.004 ? { p: [P.p[0], P.p[1] + 0.004 - low, P.p[2]], q: P.q } : P; }

export const look = (toe, handle, face) => { const u = norm(sub(handle, toe)), n = ortho(face, u); return { p: toe, q: qbasis(cross(u, n), u, n) }; };
export const stance = (b, tap = 0) => look([b.x + 0.42, 0.014 + tap, b.z - 0.02], [b.x + 0.13, 0.80 + tap * 0.6, b.z - 0.16], [0.25, 0, -1]);   // toe on the crease outside the feet, hands in front of the thigh
export const present = (b) => look([b.x + 0.98, 0.70, b.z - 0.30], [b.x + 0.42, 1.13, b.z - 0.36], [0.3, 0.45, -1]);   // waiting for the bowler: bat held out in front, as on the asset sheet
export const lifted = (b, k = 1) => look([b.x + 0.12 + 0.02 * k, 1.12 + 0.55 * k, b.z + 0.52], [b.x + 0.22, 0.98 + 0.14 * k, b.z - 0.06], [0.8, 0.5, 0.2]);   // backlift: hands by the back hip, blade up towards the slips
