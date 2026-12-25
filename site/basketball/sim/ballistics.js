// Launch solver. Starts from the vacuum projectile formula, then refines against the real flight model (drag + Magnus + board).
import { BALL, G, H, HOOP, HOOPS, SURF } from '../core/config.js';
import { flight, boxContact, FIXTURES } from '../physics/ball.js';

/** v0 = sqrt(g d^2 / (2 cos^2 t (d tan t - dh))). NaN when the angle cannot reach. */
export function vacuumSpeed(d, dh, th) {
  const k = d * Math.tan(th) - dh; if (k <= 0 || d <= 0) return NaN;
  return Math.sqrt(G * d * d / (2 * Math.cos(th) ** 2 * k));
}
const T = { p: [0, 0, 0], v: [0, 0, 0], w: [0, 0, 0] };
/** Fly with the true model until the ball falls through height y. out = [x, z, time, entryAngle] or null. */
export function flyTo(P, V, W, y, hoop, board, out) {
  T.p[0] = P[0]; T.p[1] = P[1]; T.p[2] = P[2]; T.v[0] = V[0]; T.v[1] = V[1]; T.v[2] = V[2]; T.w[0] = W[0]; T.w[1] = W[1]; T.w[2] = W[2];
  let t = 0; const F = board ? FIXTURES[hoop][0] : null;
  while (t < 4) {
    const x = T.p[0], py = T.p[1], z = T.p[2]; flight(T, H); t += H;
    if (F) boxContact(T, ...F);
    if (T.v[1] < 0 && T.p[1] <= y && py > y) {
      const u = (py - y) / (py - T.p[1]); out[0] = x + (T.p[0] - x) * u; out[1] = z + (T.p[2] - z) * u; out[2] = t;
      out[3] = Math.atan2(-T.v[1], Math.hypot(T.v[0], T.v[2])); return out;
    }
    if (T.p[1] < 0) return null;
  }
  return null;
}
const O = [0, 0, 0, 0], O2 = [0, 0, 0, 0], O3 = [0, 0, 0, 0];
export function dirVel(az, th, s, v = [0, 0, 0]) { const c = Math.cos(th); v[0] = -Math.sin(az) * c * s; v[1] = Math.sin(th) * s; v[2] = -Math.cos(az) * c * s; return v; }
/** Backspin axis for a launch azimuth (yaw convention). spin in rad/s. */
export function backspin(az, spin) { return [Math.cos(az) * spin, 0, -Math.sin(az) * spin]; }

/** Direct shot at a point (tx, y, tz). Returns {s, az, th, time, entry} or null when infeasible. */
export function solveDirect(P, tx, y, tz, th, spin) {
  const dx = tx - P[0], dz = tz - P[2], d = Math.hypot(dx, dz), az = Math.atan2(-dx, -dz);
  for (let tries = 0; tries < 8; tries++, th += 0.05) {
    let s = vacuumSpeed(Math.max(d, 0.05), y - P[1], th); if (!(s < 24)) continue;
    const W = backspin(az, spin), V = [0, 0, 0]; let ok = true;
    for (let i = 0; i < 7; i++) {
      if (!flyTo(P, dirVel(az, th, s, V), W, y, 0, false, O)) { s *= 1.04; ok = i < 6; continue; }
      const got = -(O[0] - P[0]) * Math.sin(az) - (O[1] - P[2]) * Math.cos(az), e = d - got;
      if (Math.abs(e) < 0.003) break;
      s *= 1 + Math.max(-0.12, Math.min(0.12, e / Math.max(got, 0.4) * 0.52));
    }
    if (ok && flyTo(P, dirVel(az, th, s, V), W, y, 0, false, O)) return { s, az, th, time: O[2], entry: O[3], bank: false };
  }
  return null;
}
/** Bank shot: Newton on (speed, azimuth) against the real board contact so the ball drops on the rim centre. */
export function solveBank(P, hoop, th, spin) {
  const h = HOOPS[hoop], gap = Math.abs(h.z - h.board) - BALL.R, k = 0.72, mz = h.board + h.face * BALL.R - h.face * gap / k; // mirrored rim, stretched by restitution
  const g = solveDirect(P, h.x, h.y, mz, th, spin); if (!g) return null;
  let s = g.s, az = g.az; const V = [0, 0, 0];
  for (let i = 0; i < 9; i++) {
    if (!flyTo(P, dirVel(az, th, s, V), backspin(az, spin), h.y, hoop, true, O)) { s *= 1.03; continue; }
    const ex = h.x - O[0], ez = h.z - O[1]; if (Math.hypot(ex, ez) < 0.006) return { s, az, th, time: O[2], entry: O[3], bank: true };
    const ds = s * 0.004, da = 0.004;
    if (!flyTo(P, dirVel(az, th, s + ds, V), backspin(az, spin), h.y, hoop, true, O2) || !flyTo(P, dirVel(az + da, th, s, V), backspin(az + da, spin), h.y, hoop, true, O3)) return null;
    const a = (O2[0] - O[0]) / ds, b = (O3[0] - O[0]) / da, c = (O2[1] - O[1]) / ds, d = (O3[1] - O[1]) / da, D = a * d - b * c;
    if (Math.abs(D) < 1e-7) return null;
    s += Math.max(-0.4, Math.min(0.4, (ex * d - b * ez) / D)); az += Math.max(-0.12, Math.min(0.12, (a * ez - c * ex) / D));
    if (!(s > 1 && s < 25)) return null;
  }
  return Math.hypot(h.x - O[0], h.z - O[1]) < 0.05 ? { s, az, th, time: O[2], entry: O[3], bank: true } : null;
}
/** Sampled path for the training overlay, using the same flight model. */
export function samplePath(P, V, W, hoop = 0, n = 40, step = 0.045) {
  const b = { p: P.slice(), v: V.slice(), w: W.slice() }, out = [P.slice()];
  for (let i = 0; i < n && b.p[1] > 0.1; i++) { for (let t = 0; t < step; t += H) { flight(b, H); boxContact(b, ...FIXTURES[hoop][0]); } out.push(b.p.slice()); }
  return out;
}
export { SURF, HOOP };
