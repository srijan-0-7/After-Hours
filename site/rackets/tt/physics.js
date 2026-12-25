// Table tennis ball: gravity, drag, Magnus force, bounces with friction, the net, and the rubber. Forward and inverse use the same impulse equations.
import { AIR, G, add, clamp, cross, dot, len, mad, mul, norm, sub } from '../core/base.js';
export const TABLE = { L: 2.74, W: 1.525, HL: 1.37, HW: 0.7625, H: 0.76, NET: 0.1525, NET_HW: 0.915, LINE: 0.02 };
export const R = 0.02, M = 0.0027, TOP = TABLE.H + R, CORD = TABLE.H + TABLE.NET;
const K = 0.5 * AIR * Math.PI * R * R / M, CD = 0.42, SPIN_LOSS = 0.18, E_TABLE = 0.89, MU_TABLE = 0.26, E_FLOOR = 0.7, MU_FLOOR = 0.35, E_RUB = 0.82, MU_RUB = 1.05, GRIP = 0.35;
export const COURT = { X: 3.5, Z: 6.2, WALL: 0.75 };   // surrounds
export const ball0 = () => ({ p: [0, TOP, 0], v: [0, 0, 0], w: [0, 0, 0] });

/** Free flight for dt (midpoint step). */
export function fly(b, dt) {
  const A = (v) => { const s = len(v); if (s < 1e-4) return [0, -G, 0]; const w = len(b.w), S = w * R / s, cl = 0.55 * S / (0.6 + S), a = mul(v, -K * CD * s); a[1] -= G; if (w > 1) { const f = cross(b.w, v), l = len(f); if (l > 1e-6) { const k = K * cl * s * s / l; a[0] += f[0] * k; a[1] += f[1] * k; a[2] += f[2] * k; } } return a; };
  const v1 = mad(b.v, A(b.v), dt / 2), a = A(v1); b.p = mad(b.p, v1, dt); b.v = mad(b.v, a, dt); const q = 1 - SPIN_LOSS * dt; b.w = mul(b.w, q);
}
/** Thin-shell collision with a surface of normal n (towards the ball) that moves with velocity V. Changes v and w. Returns the impulse per mass. */
export function impulse(b, n, V, e, mu, kt = 0) {
  const c = mul(n, -R), u = sub(add(b.v, cross(b.w, c)), V), un = dot(u, n); if (un >= 0) return null; const jn = -(1 + e) * un, ut = mad(u, n, -un), l = len(ut), t = l > 1e-9 ? mul(ut, -1 / l) : [0, 0, 0], jt = Math.min(mu * jn, 0.4 * (1 + kt) * l);
  const J = mad(mul(n, jn), t, jt); b.v = add(b.v, J); b.w = mad(b.w, cross(n, J), -1.5 / R); return J;
}
const UP = [0, 1, 0], ZERO = [0, 0, 0];
/** Moves the ball by dt and reports what it touched: {k: 'table'|'floor'|'net'|'cord'|'wall', side, p}. */
export function step(b, dt, ev, SUB = 4) {
  const h = dt / SUB; for (let i = 0; i < SUB; i++) {
    const a = b.p; fly(b, h); const p = b.p;
    if (a[2] * p[2] <= 0 && a[2] !== p[2] && Math.abs(p[0]) < TABLE.NET_HW) { // through the plane of the net
      const f = a[2] / (a[2] - p[2]), y = a[1] + (p[1] - a[1]) * f, s = Math.sign(a[2]) || -Math.sign(b.v[2]) || 1;
      if (y > TABLE.H - 0.06 && y < CORD - R * 0.4) { b.p = [a[0] + (p[0] - a[0]) * f, y, s * 0.012]; b.v = [b.v[0] * 0.25, b.v[1] * 0.3, s * Math.abs(b.v[2]) * 0.06]; b.w = mul(b.w, 0.3); ev?.push({ k: 'net', side: s, p: b.p.slice() }); }
      else if (y >= CORD - R * 0.4 && y < CORD + R) { const o = (y - CORD) / R, n = norm([0, Math.max(0.15, o + 0.35), s * (1 - Math.max(0, o)) * 0.55]); const vn = dot(b.v, n); if (vn < 0) b.v = mad(b.v, n, -(1.42) * vn); b.v = mul(b.v, 0.82); b.w = mul(b.w, 0.6); b.p = [p[0], Math.max(p[1], y), p[2]]; ev?.push({ k: 'cord', side: s, p: b.p.slice() }); }
    }
    if (b.v[1] < 0 && a[1] >= TOP - 1e-6 && b.p[1] < TOP && Math.abs(b.p[0]) < TABLE.HW + R * 0.6 && Math.abs(b.p[2]) < TABLE.HL + R * 0.6) {
      const f = clamp((a[1] - TOP) / Math.max(1e-9, a[1] - b.p[1]), 0, 1), q = [a[0] + (b.p[0] - a[0]) * f, TOP, a[2] + (b.p[2] - a[2]) * f]; b.p = q; const edge = Math.abs(q[0]) > TABLE.HW || Math.abs(q[2]) > TABLE.HL, sp = -b.v[1]; impulse(b, UP, ZERO, E_TABLE - Math.min(0.1, sp * 0.008), MU_TABLE);
      if (edge) { b.v[0] += Math.sign(q[0]) * (Math.abs(q[0]) > TABLE.HW ? 1.2 : 0); b.v[1] *= 0.6; } ev?.push({ k: 'table', side: Math.sign(q[2]) || 1, p: q.slice(), v: sp, edge }); fly(b, h * (1 - f));
    } else if (b.p[1] < R && b.v[1] < 0) { b.p[1] = R; const sp = -b.v[1]; impulse(b, UP, ZERO, sp < 0.35 ? 0 : E_FLOOR, MU_FLOOR); if (sp > 0.3) ev?.push({ k: 'floor', side: Math.sign(b.p[2]), p: b.p.slice(), v: sp }); else b.v = mul(b.v, 0.985); }
    for (const [i2, L] of [[0, COURT.X], [2, COURT.Z]]) if (Math.abs(b.p[i2]) > L && b.p[1] < COURT.WALL && Math.abs(a[i2]) <= L) { b.p[i2] = Math.sign(b.p[i2]) * (L - 0.01); b.v[i2] *= -0.35; ev?.push({ k: 'wall', side: 0, p: b.p.slice() }); }
  } return b;
}
export const copy = (b) => ({ p: b.p.slice(), v: b.v.slice(), w: b.w.slice() });

/** Paddle that turns the incoming ball into one with velocity `v1` and spin `w1` (as far as the rubber's grip allows). Returns {n, V}. */
export function solvePaddle(b, v1, w1) {
  const J = sub(v1, b.v), j = len(J) || 1e-6, d = mul(J, 1 / j), dw = sub(w1, b.w); // dw = -1.5/R n x J  ->  the angle between n and J sets the spin
  let ax = mad(dw, d, -dot(dw, d)); const a = len(ax), sin = clamp(a * R / 1.5 / j, 0, Math.sin(Math.atan(MU_RUB * 0.94))); ax = a > 1e-6 ? mul(ax, 1 / a) : [1, 0, 0]; // spin axis, at right angles to J
  const s = -sin, side = cross(ax, d), n = norm(mad(mul(d, Math.sqrt(1 - sin * sin)), side, -s)); const chk = dot(cross(n, J), dw) <= 0 ? n : norm(mad(mul(d, Math.sqrt(1 - sin * sin)), side, s));
  const N = chk, jn = dot(J, N), Jt = mad(J, N, -jn), c = add(b.v, cross(b.w, mul(N, -R))), cn = dot(c, N); const Vn = cn + jn / (1 + E_RUB); const ct = mad(c, N, -cn), V = add(mul(N, Vn), mad(ct, Jt, 1 / (0.4 * (1 + GRIP)))); return { n: N, V };
}
export const rubber = (b, n, V) => impulse(b, n, V, E_RUB, MU_RUB, GRIP);

/** Where a ball crosses the height of the table (or lands on it), and how high it passed the net. */
export function landing(p, v, w, bounces = 0) {
  const b = { p: p.slice(), v: v.slice(), w: w.slice() }, h = 1 / 120; let net = 9, own = null; if (p[2] * v[2] >= 0) return { ok: false, net, p: b.p, t: 0 };
  for (let i = 1; i < 260; i++) { const a = b.p; fly(b, h); if (a[2] * b.p[2] <= 0 && net === 9) { const f = a[2] / (a[2] - b.p[2] || 1); net = a[1] + (b.p[1] - a[1]) * f - CORD; }
    if (b.p[1] < TOP && b.v[1] < 0) { const f = clamp((a[1] - TOP) / Math.max(1e-9, a[1] - b.p[1]), 0, 1), q = [a[0] + (b.p[0] - a[0]) * f, TOP, a[2] + (b.p[2] - a[2]) * f]; if (bounces-- > 0) { own = q; if (Math.abs(q[2]) > TABLE.HL || Math.abs(q[0]) > TABLE.HW || net !== 9) return { ok: false, own, net, p: q, t: i * h }; b.p = q; impulse(b, UP, ZERO, E_TABLE - Math.min(0.1, -b.v[1] * 0.008), MU_TABLE); continue; } return { ok: true, own, net, p: q, t: (i - 1 + f) * h, v: b.v }; }
  } return { ok: false, net, p: b.p, t: 9 };
}
/** Velocity that lands on `to` with horizontal speed vh and spin w. bounces = 1 for a serve. */
function shoot(p, to, w, vh, bounces, it = 7) {
  let dx = to[0] - p[0], dz = to[2] - p[2]; const D = Math.hypot(dx, dz) || 1; let yaw = Math.atan2(dx, dz), vy = bounces ? -1.4 : clamp((TOP - p[1]) * vh / D + 0.5 * G * D / vh, -8, 6), y0 = vy, e0 = null, r = null, v;
  for (let i = 0; i < it; i++) { v = [Math.sin(yaw) * vh, vy, Math.cos(yaw) * vh]; r = landing(p, v, w, bounces); const ex = r.p[0] - p[0], ez = r.p[2] - p[2], c = (ex * dx + ez * dz) / D, e = c - D, lat = (ex * dz - ez * dx) / D; yaw -= clamp(lat / D, -0.4, 0.4) * 0.9; if (Math.abs(e) < 0.012 && Math.abs(lat) < 0.012) break; const old = vy; let g = e0 === null || Math.abs(vy - y0) < 1e-4 ? D * 0.16 : (e - e0) / (vy - y0); if (!(g > 0.04)) g = D * 0.2; vy -= clamp(e / g, -1.6, 1.6); y0 = old; e0 = e; }
  return { v, r, err: Math.hypot(r.p[0] - to[0], r.p[2] - to[2]) };
}
/** Fastest stroke not above `speed` (m/s along the table) that clears the net by `gap` and lands on `to`; slower and higher when it must. */
export function solveShot(p, to, w, speed, gap = 0.03, slow = 2.2) {
  let hi = speed, best = null; for (let i = 0; i < 9; i++) { const k = hi / speed, s = shoot(p, to, mul(w, 0.4 + 0.6 * k), hi, 0); if (s.r.ok && s.err < 0.12) { const c = s.r.net; if (c >= gap) return { ...s, w: mul(w, 0.4 + 0.6 * k), vh: hi }; if (!best || c > best.r.net) best = { ...s, w: mul(w, 0.4 + 0.6 * k), vh: hi }; } hi = Math.max(slow, hi * (hi > 12 ? 0.86 : 0.88)); } return best || { ...shoot(p, to, mul(w, 0.4), slow, 0), w: mul(w, 0.4), vh: slow };
}
/** Serve: own half first, then over the net to `to`. */
export function solveServe(p, to, w, speed) {
  const dx = to[0] - p[0], dz = to[2] - p[2], D = Math.hypot(dx, dz) || 1, yaw0 = Math.atan2(dx, dz), run = (vh, vy, yaw) => { const v = [Math.sin(yaw) * vh, vy, Math.cos(yaw) * vh], r = landing(p, v, w, 1), ex = r.p[0] - p[0], ez = r.p[2] - p[2]; return { v, r, c: (ex * dx + ez * dz) / D, lat: (ex * dz - ez * dx) / D }; };
  let best = null; const wide = (s) => s.r.ok && s.r.net > 0.023 && s.r.net < 0.5;
  for (const k of [1, 0.88, 1.13, 0.77, 1.28, 1.45, 0.66, 1.65, 0.56]) {
    const vh = clamp(speed * k, 2.2, 8.5); let a = null; for (let vy = -4.6; vy < 0.9; vy += 0.2) { const s = run(vh, vy, yaw0); if (!s.r.ok) { a = null; continue; } if (a && (a.c - D) * (s.c - D) <= 0) { // the landing point passes the target between these two: close in
      let lo = a.vy, hi = vy, el = a.c - D, m = s, yaw = yaw0; for (let i = 0; i < 9; i++) { const y = (lo + hi) / 2; m = run(vh, y, yaw); yaw -= clamp(m.lat / D, -0.3, 0.3); if ((m.c - D) * el > 0) lo = y; else hi = y; } m = run(vh, (lo + hi) / 2, yaw); const err = Math.hypot(m.c - D, m.lat);
      if (wide(m) && err < 0.15) { const q = err * 2 + Math.max(0, m.r.net - 0.09) * 3 + Math.max(0, 0.035 - m.r.net) * 25 + Math.abs(k - 1); if (!best || q < best.q) best = { v: m.v, r: m.r, err, w, vh, q }; } } a = { c: s.c, vy }; }
    if (best && best.q < 0.25) break;
  } return best;
}
