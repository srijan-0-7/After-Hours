// The bat as a solid: blade cross-section extruded along the bat plus the handle and the gloves on it. Swept against the ball with
// conservative advancement, so neither a fast ball nor a fast bat can pass through. Bat frame: see core/config.js.
import { BALLS, BAT } from '../core/config.js';
import { clamp, cross, dot, len, mad, norm, qinv, qrot, sub } from '../core/vec.js';
import { impulse } from './ball.js';

const F = BAT.FACE_Z, C = F - BAT.CROWN, W = BAT.HW, POLY = [[-W, C], [-W * 0.45, F], [W * 0.45, F], [W, C], [W, C - BAT.EDGE], [W * 0.3, F - BAT.SPINE * 0.86], [0, F - BAT.SPINE], [-W * 0.3, F - BAT.SPINE * 0.86], [-W, C - BAT.EDGE]];
function poly(x, z) {
  let d = 1e9, inside = true;
  for (let i = 0, n = POLY.length; i < n; i++) {
    const a = POLY[i], b = POLY[(i + 1) % n], ex = b[0] - a[0], ez = b[1] - a[1], px = x - a[0], pz = z - a[1], k = clamp((px * ex + pz * ez) / (ex * ex + ez * ez), 0, 1), dx = px - ex * k, dz = pz - ez * k;
    d = Math.min(d, dx * dx + dz * dz); if (ex * pz - ez * px > 0) inside = false;
  } d = Math.sqrt(d); return inside ? -d : d;
}
const capsule = (x, y, z, y0, y1, r) => Math.hypot(x, y - clamp(y, y0, y1), z) - r, GLOVE = 0.042;
export const parts = (x, y, z) => { const p = poly(x, z), h = BAT.BLADE / 2, dy = Math.abs(y - h) - h, blade = Math.hypot(Math.max(p, 0), Math.max(dy, 0)) + Math.min(Math.max(p, dy), 0); return [blade, capsule(x, y, z, BAT.BLADE, BAT.LEN - BAT.HANDLE_R, BAT.HANDLE_R), capsule(x, y, z, BAT.HAND_LOW - 0.03, BAT.HAND_TOP + 0.03, GLOVE)]; };
export const sdf = (x, y, z) => { const a = parts(x, y, z); return Math.min(a[0], a[1], a[2]); };
const grad = (l) => { const h = 2e-4; return norm([sdf(l[0] + h, l[1], l[2]) - sdf(l[0] - h, l[1], l[2]), sdf(l[0], l[1] + h, l[2]) - sdf(l[0], l[1] - h, l[2]), sdf(l[0], l[1], l[2] + h) - sdf(l[0], l[1], l[2] - h)], [0, 0, 1]); };
export const quality = (x, y) => Math.exp(-0.5 * (((x - BAT.SWEET[0]) / BAT.SIGMA[0]) ** 2 + ((y - BAT.SWEET[1]) / BAT.SIGMA[1]) ** 2));
export const toLocal = (pose, p) => qrot(qinv(pose.q), sub(p, pose.p));

// Earliest time in [0, h] at which the ball (moving straight at b.v) touches the bat. pose(t) = bat pose t seconds into the step, vmax = fastest any bat point moves.
export function sweep(b, pose, h, vmax) {
  const r = BALLS[b.kind].r, L = len(b.v) + vmax + 0.5; let t = 0;
  for (let i = 0; i < 64; i++) { const P = pose(t), l = toLocal(P, mad(b.p, b.v, t)), d = sdf(l[0], l[1], l[2]) - r; if (d < 2e-4) return { t, P, l, d }; t += d / L; if (t > h) return null; } return null;
}
// Resolves the hit with effective-mass impulses. soft 0..1 = how loosely the hands hold the bat. Returns what was measured.
export function strike(b, hit, pose, soft = 0) {
  const B = BALLS[b.kind], { t, P, l } = hit, nl = grad(l), n = qrot(P.q, nl), cl = mad(l, nl, -(B.r + hit.d)), at = (T) => { const q = pose(T); return [q.p, qrot(q.q, cl)]; };
  const e = 1e-4, a = at(Math.max(0, t - e)), c = at(t + e), k = 1 / (t + e - Math.max(0, t - e)), vs = [0, 1, 2].map((i) => (c[0][i] + c[1][i] - a[0][i] - a[1][i]) * k);
  const vb = b.v.slice(), wr = cross(b.w, [-n[0] * B.r, -n[1] * B.r, -n[2] * B.r]), vn = dot([vb[0] + wr[0] - vs[0], vb[1] + wr[1] - vs[1], vb[2] + wr[2] - vs[2]], n); if (vn >= 0) return null;
  const d = parts(l[0], l[1], l[2]), blade = d[0] <= d[1] && d[0] <= d[2], x = cl[0], y = cl[1], Q = blade && nl[2] > 0.6 ? quality(x, y) : 0;
  const part = !blade ? (d[2] < d[1] ? 'glove' : 'handle') : nl[2] > 0.6 ? (y < 0.045 ? 'toe' : y > BAT.BLADE - 0.06 ? 'shoulder' : Math.abs(x) > 0.044 ? 'edge' : 'face') : nl[2] < -0.5 ? 'back' : nl[1] < -0.6 ? 'toe' : nl[1] > 0.6 ? 'shoulder' : 'edge';
  const rb = [cl[0], cl[1] - BAT.COM, cl[2]], tq = cross(rb, nl), M = BAT.M + BAT.GRIP_MASS * (1 - soft), im = 1 / M + (tq[0] ** 2 + tq[2] ** 2) / (BAT.ITRANS * (1.25 - 0.5 * soft)) + tq[1] ** 2 / (BAT.ILONG * 1.6);
  const eb = B.eBat * (part === 'glove' ? 0.35 : 0.52 + 0.48 * Q) * (1 - 0.55 * soft) * clamp(1.16 - 0.0032 * -vn, 0.7, 1.12); impulse(b, n, eb, part === 'glove' ? 0.6 : 0.28, vs, im); b.rolling = false;
  const s = len(b.v), flat = Math.hypot(b.v[0], b.v[2]);
  return { q: Q, part, side: x > 0 ? 1 : -1, bx: x, by: y, speed: -vn, batSpeed: len(vs), exitKph: s * 3.6, launch: Math.atan2(b.v[1], flat) * 57.29578, az: Math.atan2(b.v[0], -b.v[2]), n, dv: len(sub(b.v, vb)) };
}
