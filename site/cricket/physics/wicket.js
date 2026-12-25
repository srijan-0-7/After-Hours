// Three stumps and two bails as separate bodies. A wicket falls only when a bail really leaves its groove or a stump leaves the ground.
import { BALLS, BAT, DT, G, WICKET } from '../core/config.js';
import { clamp, cross, dot, len, mad, mul, norm, qaxis, qinv, qmul, qnorm, qrot, sub } from '../core/vec.js';

const bailP = (i, z) => [(WICKET.XS[i] + WICKET.XS[i + 1]) / 2, WICKET.H + WICKET.BAIL_R * 0.6, z];
export const makeWicket = (z) => ({ z, stumps: WICKET.XS.map((x) => ({ p: [x, 0, z], q: [0, 0, 0, 1], v: [0, 0, 0], w: [0, 0, 0], down: false, free: false })), bails: [0, 1].map((i) => ({ p: bailP(i, z), q: [0, 0, 0, 1], v: [0, 0, 0], w: [0, 0, 0], on: true, live: false })), broken: false, busy: false });
export const reset = (w) => Object.assign(w, makeWicket(w.z));

function knock(w, i, J, at, out) {                       // impulse J (kg m/s) on stump i at height at: it tilts about its foot, or is torn out
  const s = w.stumps[i], a = Math.hypot(J[0], J[2]); if (a < 1e-4) return; const lever = clamp(at, 0.05, WICKET.H), om = a * lever / 0.105, ax = norm(cross([0, 1, 0], [J[0], 0, J[2]]));
  s.w = mad(s.w, ax, Math.min(om, 26)); w.busy = true;
  if (om > 4.5) { s.free = true; s.down = true; s.v = [J[0] * 1.1, 0.6 + a * 0.35, J[2] * 1.1]; } else if (om > 0.9) s.down = s.down || om > 2;
  for (const j of [i - 1, i]) if (j >= 0 && j < 2) pop(w, j, mul(J, 1.3), 0.7 + om * 0.11, out, om);
}
function pop(w, j, J, up, out, om) { const b = w.bails[j]; if (!b.on || om < 0.35) return; b.on = false; b.live = true; b.v = [J[0] * 0.9 + (j ? 0.5 : -0.5) * up * 0.4, up, J[2] * 0.9]; b.w = [6 + up * 5, up * 4, (j ? -1 : 1) * 14]; w.busy = true; if (!w.broken) { w.broken = true; out.first = true; } }

// Ball moving along b.v for h seconds. Returns {speed, bails, stumps, first} when it touches wood.
export function ballHit(w, b, h) {
  const B = BALLS[b.kind], z0 = b.p[2], z1 = z0 + b.v[2] * h; if (Math.min(Math.abs(z0 - w.z), Math.abs(z1 - w.z)) > 0.4 && (z0 - w.z) * (z1 - w.z) > 0) return null;
  let best = null; const vx = b.v[0], vz = b.v[2], vv = vx * vx + vz * vz; if (vv < 1e-6) return null;
  w.stumps.forEach((s, i) => { if (s.free) return; const R = B.r + WICKET.R, dx = b.p[0] - s.p[0], dz = b.p[2] - w.z, B2 = dx * vx + dz * vz, C = dx * dx + dz * dz - R * R, D = B2 * B2 - vv * C; if (D < 0) return; const t = (-B2 - Math.sqrt(D)) / vv; if (t < -1e-4 || t > h) return; const y = b.p[1] + b.v[1] * t; if (y > WICKET.H + B.r * 0.6) return; if (!best || t < best.t) best = { t, i, y }; });
  const out = { speed: 0, stump: -1, first: false };
  if (best) {
    const p = mad(b.p, b.v, best.t), s = w.stumps[best.i], n = norm([p[0] - s.p[0], 0, p[2] - w.z]), vn = dot(b.v, n); if (vn >= 0) return null;
    const J = -(1 + 0.35) * vn / (1 / B.m + 1 / 0.42); b.p = p; b.v = mad(b.v, n, J / B.m); b.v = mul(b.v, 0.9); b.rolling = false; out.speed = -vn; out.stump = best.i; knock(w, best.i, mul(n, -J), best.y, out); return { ...out, t: best.t, bails: w.bails.filter((x) => !x.on).length };
  }
  for (let j = 0; j < 2; j++) { const q = w.bails[j]; if (!q.on) continue; const t = clamp((w.z - z0) / (b.v[2] || 1e-9), 0, h), p = mad(b.p, b.v, t), dx = Math.max(0, Math.abs(p[0] - q.p[0]) - WICKET.BAIL_L / 2); if (Math.hypot(dx, p[1] - q.p[1], p[2] - w.z) < B.r + WICKET.BAIL_R) { pop(w, j, mul(b.v, 0.05), 1.2, out, 9); b.v = mul(b.v, 0.97); out.speed = len(b.v); return { ...out, t, bails: w.bails.filter((x) => !x.on).length }; } }
  return null;
}
// The bat brushing the wicket (hit wicket). pose0/1 = bat pose before and after h.
export function batHit(w, pose0, pose1, h) {
  for (let i = 0; i < 3; i++) { const s = w.stumps[i]; if (s.free) continue; for (let y = 0.02; y < BAT.LEN; y += 0.07) { const c = [0, y, -0.004], a = mad(pose1.p, qrot(pose1.q, c), 1); if (a[1] > 0 && a[1] < WICKET.H && Math.hypot(a[0] - s.p[0], a[2] - w.z) < WICKET.R + 0.022) { const v = mul(sub(a, mad(pose0.p, qrot(pose0.q, c), 1)), 1 / h), out = { first: false }; if (Math.hypot(v[0], v[2]) < 0.8) continue; knock(w, i, mul(v, 0.12), a[1], out); if (out.first) return { speed: len(v), bails: 1 }; } } } return null;
}
export function step(w, h = DT) {
  if (!w.busy) return; let busy = false;
  for (const b of w.bails) if (b.live) { b.v[1] -= G * h; b.p = mad(b.p, b.v, h); const o = len(b.w); if (o > 1e-3) b.q = qnorm(qmul(qaxis(mul(b.w, 1 / o), o * h), b.q)); if (b.p[1] < WICKET.BAIL_R) { b.p[1] = WICKET.BAIL_R; b.v = [b.v[0] * 0.55, Math.abs(b.v[1]) * 0.3, b.v[2] * 0.55]; b.w = mul(b.w, 0.55); if (len(b.v) < 0.12) { b.live = false; b.w = [0, 0, 0]; } } busy ||= b.live; }
  for (const s of w.stumps) {
    const o = len(s.w); if (s.free) {
      s.v[1] -= G * h; if (o > 1e-3) { const mid = qrot(s.q, [0, 0.35, 0]), q = qnorm(qmul(qaxis(mul(s.w, 1 / o), o * h), s.q)), m2 = qrot(q, [0, 0.35, 0]); s.p = mad(mad(s.p, mid, 1), m2, -1); s.q = q; } s.p = mad(s.p, s.v, h);
      const top = mad(s.p, qrot(s.q, [0, WICKET.H, 0]), 1), low = Math.min(s.p[1], top[1]); if (low < WICKET.R) { s.p[1] += WICKET.R - low; if (s.v[1] < 0) s.v[1] *= -0.2; s.v[0] *= 0.86; s.v[2] *= 0.86; const lift = Math.max(s.p[1], top[1]) - WICKET.R, ax = qrot(s.q, [0, 1, 0]); if (lift > 0.02) { const f = norm(cross([0, 1, 0], [ax[0], 0, ax[2]]), [1, 0, 0]), sg = ax[1] > 0 ? 1 : -1; s.w = mad(mul(s.w, 0.8), f, sg * 9 * h * 2); } else s.w = mul(s.w, 0.6); if (lift < 0.02 && len(s.v) < 0.15) { s.v = [0, 0, 0]; s.w = [0, 0, 0]; continue; } } busy = true;
    } else if (o > 1e-3) { const up = qrot(s.q, [0, 1, 0]), tilt = Math.acos(clamp(up[1], -1, 1)); s.q = qnorm(qmul(qaxis(mul(s.w, 1 / o), o * h), s.q)); s.w = mul(s.w, Math.max(0, 1 - (7 + tilt * 60) * h)); busy ||= len(s.w) > 0.02; }
  } w.busy = busy;
}
