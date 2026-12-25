// The ball: drag, Magnus force, seam swing, spin decay, and impulse contacts with the pitch and the grass.
import { AIR, BALLS, DT, G, GRASS, MU_AIR, PITCH, PITCHES } from '../core/config.js';
import { clamp, cross, dot, hash, len, mad, mul, noise, norm, qaxis, qmul, qnorm, qrot } from '../core/vec.js';

export const makeBall = (kind = 'red') => ({ live: false, kind, wear: 0.1, asym: 0.8, p: [0, 1, 0], v: [0, 0, 0], w: [0, 0, 0], q: [0, 0, 0, 1], bounces: 0, rolling: false });
const AREA = {}, areaOf = (b) => AREA[b.kind] ??= Math.PI * BALLS[b.kind].r ** 2;

// Lateral coefficient of conventional and reverse swing. Calibrated approximation, not fluid dynamics:
// best with the seam about 20 degrees across the airflow, fades above 38 m/s, turns round on a worn ball at high speed.
export function swingCoef(b, U, sinA) {
  const B = BALLS[b.kind], a = Math.asin(clamp(sinA, 0, 1)) * 57.29578, shape = a < 20 ? a / 20 : a < 90 ? Math.max(0, 1 - (a - 20) / 45) : 0;
  const Re = AIR * U * 2 * B.r / MU_AIR, onset = clamp((Re - 4.5e4) / 4e4, 0, 1), rev = b.wear * b.asym, crit = 39 - 9 * rev, k = clamp((U - crit) / 4, -1, 1);
  const spin = len(b.w), s = qrot(b.q, [0, 1, 0]), stable = spin > 1 ? Math.abs(dot(b.w, s)) / spin : 0, hold = clamp(spin / 60, 0, 1) * stable ** 6;
  return 0.17 * B.swing * shape * onset * hold * (0.55 + 0.45 * b.asym) * (k < 0 ? -k : -k * clamp(rev * 1.6, 0, 1));
}
export function accel(b, v) {
  const B = BALLS[b.kind], U = len(v), a = [0, -G, 0]; if (U < 0.3) return a; const q = 0.5 * AIR * areaOf(b) / B.m;
  const cd = B.cd * (1 + 0.08 * b.wear), kd = -q * cd * U; a[0] += kd * v[0]; a[1] += kd * v[1]; a[2] += kd * v[2];
  const c = cross(b.w, v), cl = len(c);
  if (cl > 1e-3) { const S = B.r * cl / (U * U), k = q * U * U / (2 + 1 / S) / cl; a[0] += k * c[0]; a[1] += k * c[1]; a[2] += k * c[2]; }
  if (B.swing) { const s = qrot(b.q, [0, 1, 0]), su = dot(s, v) / U, sa = Math.abs(su); if (sa > 0.01) { const n = norm(mad(s, v, -su / U)), k = -Math.sign(su) * q * U * U * swingCoef(b, U, sa); a[0] += k * n[0]; a[1] += k * n[1]; a[2] += k * n[2]; } }
  return a;
}
export const onPitch = (x, z) => Math.abs(x) < PITCH.W / 2 && Math.abs(z) < PITCH.HALF + 1.5;

// What the surface does at one spot. Fixed for a seed: the same ball on the same spot always behaves the same way.
export function surfaceAt(x, z, env) {
  if (env.flat && onPitch(x, z)) { const P = PITCHES[env.pitch] || PITCHES.balanced; return { grass: false, e: P.e, mu: P.mu, seam: 0, nx: 0, nz: 0 }; } // what a batter expects of the pitch, not what this spot does
  if (!onPitch(x, z)) return { grass: true, e: GRASS.e, mu: GRASS.mu, seam: 0, nx: noise(x * 1.7, z * 1.7, 9) * 0.03, nz: noise(x * 1.7, z * 1.7, 5) * 0.03 };
  const P = PITCHES[env.pitch] || PITCHES.balanced, s = env.seed | 0, k = P.vary, rough = Math.max(0, noise(x * 1.3 + 4, z * 0.6, s + 3)) * k;
  return { grass: false, e: P.e * (1 + 0.09 * k * noise(x * 3, z * 2, s)) * (1 - 0.06 * rough), mu: P.mu * (1 + 0.14 * k * noise(x * 3, z * 2, s + 1) + 0.18 * rough), seam: P.seam, nx: 0.007 * k * noise(x * 5, z * 5, s + 2), nz: 0.006 * k * noise(x * 5, z * 5, s + 4) };
}
// One contact with a surface of normal n. vs = surface velocity at the contact, im = its inverse effective mass (0 = immovable).
export function impulse(b, n, e, mu, vs = [0, 0, 0], im = 0) {
  const B = BALLS[b.kind], rc = mul(n, -B.r), wr = cross(b.w, rc), vr = [b.v[0] + wr[0] - vs[0], b.v[1] + wr[1] - vs[1], b.v[2] + wr[2] - vs[2]], vn = dot(vr, n); if (vn >= 0) return 0;
  const Jn = -(1 + e) * vn / (1 / B.m + im), t = mad(vr, n, -vn), tl = len(t), I = B.k * B.m * B.r * B.r;
  const Jt = tl > 1e-6 ? Math.min(mu * Jn, tl / (1 / B.m + B.r * B.r / I + im)) : 0, J = tl > 1e-6 ? mad(mul(n, Jn), t, -Jt / tl) : mul(n, Jn);
  b.v = mad(b.v, J, 1 / B.m); b.w = mad(b.w, cross(rc, J), 1 / I); return Jn;
}
export function bounce(b, env) {
  const B = BALLS[b.kind], s = surfaceAt(b.p[0], b.p[2], env), n = norm([s.nx, 1, s.nz]), vn = -b.v[1], inSpeed = len(b.v);
  if (s.seam && B.seam) { // a seam that lands proud kicks the ball a little: the way it was tilted, and by where on the seam it hit
    const ax = qrot(b.q, [0, 1, 0]), on = clamp(1 - Math.abs(ax[1]) / 0.35, 0, 1); if (on > 0) {
      const su = dot(ax, b.v) / (inSpeed || 1), spot = hash(Math.floor(b.p[0] * 40), Math.floor(b.p[2] * 40), env.seed | 0) * 2 - 1, side = norm([ax[0], 0, ax[2]], [1, 0, 0]);
      const k = B.seam * s.seam * on * (-0.05 * su + 0.016 * spot * (side[0] < 0 ? -1 : 1)) * (1 - 0.4 * b.wear); n[0] += side[0] * k; n[2] += side[2] * k; const l = len(n); n[0] /= l; n[1] /= l; n[2] /= l; } }
  const e = clamp(s.e * (s.grass ? 1 : B.e) * (1.13 - 0.015 * vn) * (s.grass ? 1 : 0.9 + 0.1 * clamp((inSpeed - 22) / 12, 0, 1)), 0.12, 0.86), mu = s.mu * (s.grass ? 1 : B.mu); impulse(b, n, e, mu); b.bounces++; return { p: b.p.slice(), speed: vn, inSpeed, grass: s.grass };
}
function spinQuat(b, h) { const w = len(b.w); if (w > 1e-4) b.q = qnorm(qmul(qaxis([b.w[0] / w, b.w[1] / w, b.w[2] / w], w * h), b.q)); }
// Free motion for h seconds, no contacts. Midpoint rule.
export function fly(b, h) {
  const a = accel(b, b.v), vm = mad(b.v, a, h / 2), a2 = accel(b, vm); b.p = mad(b.p, vm, h); b.v = mad(b.v, a2, h);
  const k = 1 - 0.05 * h; b.w = mul(b.w, k); spinQuat(b, h);
}
// Ground contact for a step. Returns the bounce that happened, or null.
export function step(b, h, env) {
  const B = BALLS[b.kind], r = B.r;
  if (b.rolling) {
    const s = Math.hypot(b.v[0], b.v[2]), pitch = onPitch(b.p[0], b.p[2]), dec = (pitch ? 1.1 : GRASS.roll * B.roll) + (pitch ? 0.02 : GRASS.drag) * s, k = s > dec * h ? 1 - dec * h / s : 0;
    const ux = b.v[0] + r * b.w[2], uz = b.v[2] - r * b.w[0], u = Math.hypot(ux, uz);   // slip of the contact point: the ball skids until friction has given it the spin of rolling
    if (u > 0.05) { const j = Math.min(0.42 * G * h, u / (1 + 1 / B.k)) / u, q = 1 / (B.k * r); b.v = [b.v[0] - ux * j, 0, b.v[2] - uz * j]; b.w = [b.w[0] + uz * j * q, b.w[1] * (1 - 2 * h), b.w[2] - ux * j * q]; const d = GRASS.drag * h * (pitch ? 0.3 : 1); b.v[0] *= 1 - d; b.v[2] *= 1 - d; }
    else { b.v = [b.v[0] * k, 0, b.v[2] * k]; b.w = [b.v[2] / r, b.w[1] * (1 - 2 * h), -b.v[0] / r]; } b.p = [b.p[0] + b.v[0] * h, r, b.p[2] + b.v[2] * h]; spinQuat(b, h); return null;
  }
  const y0 = b.p[1]; fly(b, h); if (b.p[1] >= r || b.v[1] >= 0) { if (b.p[1] < r) b.p[1] = r; return null; }
  const f = clamp((y0 - r) / Math.max(1e-9, y0 - b.p[1]), 0, 1), back = (1 - f) * h; b.p = mad(b.p, b.v, -back); b.p[1] = r; // time of impact, then the rest of the step
  const hit = bounce(b, env); if (Math.abs(b.v[1]) < 0.45) { b.rolling = true; b.v[1] = 0; b.p[1] = r; } else b.p = mad(b.p, b.v, back); if (b.p[1] < r) b.p[1] = r; return hit;
}
export const cloneBall = (b) => ({ ...b, p: b.p.slice(), v: b.v.slice(), w: b.w.slice(), q: b.q.slice() });
// Runs a copy of the ball forward with the real physics until stop(b, t) or tMax.
export function trace(b, env, tMax, stop, each, h = DT) { const c = cloneBall(b); let t = 0, prev = c.p; while (t < tMax) { prev = c.p; const hit = step(c, h, env); t += h; if (each) each(c, t, hit); if (stop && stop(c, t, prev, hit)) return { b: c, t, prev, ok: true }; } return { b: c, t, prev, ok: false }; }
