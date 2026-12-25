// Shuttlecock: weight and heavy drag, the skirt that turns the cork forward, the sagging net, and the string bed.
import { G, clamp, dot, len, mad, mul, norm, sub } from '../core/base.js';
export const LINES = { HL: 6.7, HW: 2.59, HWD: 3.05, SHORT: 1.98, LONG2: 5.94, LINE: 0.04, POST: 1.55, MID: 1.524, BOTTOM: 0.79 };
export const COURT = { X: 5.0, Z: 9.2, ROOF: 12.5 };
export const DRAG = 0.205;                              // 1/m, terminal speed 6.9 m/s like a feather shuttle
const E_STR = 0.75, R = 0.03;
export const netTop = (x) => { const t = Math.min(1, Math.abs(x) / 3.05); return LINES.MID + (LINES.POST - LINES.MID) * t * t; };
export const ball0 = () => ({ p: [0, 1, 0], v: [0, 0, 0], d: [0, -1, 0], w: 0 });   // d = where the cork points, w = how much it still tumbles
export const copy = (b) => ({ p: b.p.slice(), v: b.v.slice(), d: b.d.slice(), w: b.w });

export function fly(b, dt) {
  const k = DRAG * (1 + b.w * 0.5), s = len(b.v), a = [-k * s * b.v[0], -G - k * s * b.v[1], -k * s * b.v[2]], v1 = mad(b.v, a, dt / 2), s1 = len(v1); b.p = mad(b.p, v1, dt); b.v = [b.v[0] - k * s1 * v1[0] * dt, b.v[1] - (G + k * s1 * v1[1]) * dt, b.v[2] - k * s1 * v1[2] * dt];
  b.w *= Math.exp(-dt * 4.5);
}
/** The cork swings round to lead (looks only; the flight above already includes the drag of a tumbling shuttle). */
function turn(b, dt) { const s = len(b.v); if (s < 0.2) return; const t = mul(b.v, 1 / s), k = 1 - Math.exp(-dt * Math.min(38, 6 + s * 2.2) / (1 + b.w * 3)); let d = mad(mul(b.d, 1 - k), t, k); if (len(d) < 0.05) d = [b.d[1], -b.d[0], b.d[2]]; b.d = norm(d); }
export function step(b, dt, ev, SUB = 4) {
  const h = dt / SUB; for (let i = 0; i < SUB; i++) {
    const a = b.p; if (b.rest) return b; fly(b, h); turn(b, h); const p = b.p;
    if (a[2] * p[2] <= 0 && a[2] !== p[2] && Math.abs(p[0]) < 3.05) {
      const f = a[2] / (a[2] - p[2]), y = a[1] + (p[1] - a[1]) * f, x = a[0] + (p[0] - a[0]) * f, top = netTop(x), s = Math.sign(a[2]) || -Math.sign(b.v[2]) || 1;
      if (y > LINES.BOTTOM && y < top - 0.012) { b.p = [x, y, s * 0.04]; b.v = [b.v[0] * 0.15, Math.min(0, b.v[1]) * 0.2 - 0.2, s * Math.min(0.6, Math.abs(b.v[2]) * 0.05)]; b.w = 0.8; ev?.push({ k: 'net', side: s, p: b.p.slice() }); }
      else if (y >= top - 0.012 && y < top + R) { b.v = [b.v[0] * 0.6, Math.abs(b.v[1]) * 0.25 + 0.5, b.v[2] * 0.42]; b.p[1] = Math.max(p[1], top + 0.01); b.w = 1; ev?.push({ k: 'cord', side: s, p: b.p.slice() }); }
    }
    if (b.p[1] < R && b.v[1] < 0) { const f = clamp((a[1] - R) / Math.max(1e-9, a[1] - b.p[1]), 0, 1), q = [a[0] + (b.p[0] - a[0]) * f, R, a[2] + (b.p[2] - a[2]) * f], sp = -b.v[1]; b.p = q; if (!b.down) { b.down = 1; ev?.push({ k: 'floor', side: Math.sign(q[2]) || 1, p: q.slice(), v: sp }); } b.v = [b.v[0] * 0.35, sp > 1 ? sp * 0.18 : 0, b.v[2] * 0.35]; if (len(b.v) < 0.35) { b.rest = 1; b.v = [0, 0, 0]; b.d = norm([b.d[0], -0.18, b.d[2]], [1, 0, 0]); } }
    if (b.p[1] > COURT.ROOF) { b.p[1] = COURT.ROOF; b.v[1] = -Math.abs(b.v[1]) * 0.2; ev?.push({ k: 'roof', side: Math.sign(b.p[2]) }); }
    for (const [j, L] of [[0, COURT.X + 7], [2, COURT.Z + 1.5]]) if (Math.abs(b.p[j]) > L) { b.p[j] = Math.sign(b.p[j]) * L; b.v[j] *= -0.2; }
  } return b;
}
/** Racket (face normal n, velocity V) that gives the shuttle the velocity v1. */
export function solveRacket(b, v1) { const J = sub(v1, b.v), j = len(J) || 1e-6, n = mul(J, 1 / j); return { n, V: mul(n, dot(b.v, n) + j / (1 + E_STR)) }; }
export function strings(b, n, V) { const un = dot(sub(b.v, V), n); if (un >= 0) return null; const J = mul(n, -(1 + E_STR) * un); b.v = mad(b.v, J, 1); return J; }

export function landing(p, v, w = 0) {
  const b = { p: p.slice(), v: v.slice(), w, d: [0, 0, 0] }, h = 1 / 90; let net = 9, top = p[1]; if (!Number.isFinite(v[0] + v[1] + v[2])) return { ok: false, net, p, t: 0, top };
  for (let i = 1; i < 420; i++) { const a = b.p; fly(b, h); if (a[2] * b.p[2] <= 0 && net === 9 && a[2] !== b.p[2]) { const f = a[2] / (a[2] - b.p[2]); net = a[1] + (b.p[1] - a[1]) * f - netTop(a[0]); } if (b.p[1] > top) top = b.p[1]; if (b.p[1] < R) { const f = clamp((a[1] - R) / Math.max(1e-9, a[1] - b.p[1]), 0, 1); return { ok: net !== 9, net, p: [a[0] + (b.p[0] - a[0]) * f, R, a[2] + (b.p[2] - a[2]) * f], t: (i - 1 + f) * h, top, v: b.v }; } } return { ok: false, net, p: b.p, t: 9, top };
}
const aimAt = (p, to) => { const dx = to[0] - p[0], dz = to[2] - p[2], D = Math.hypot(dx, dz) || 1; return { D, ux: dx / D, uz: dz / D }; }, vel = (a, s, th) => [a.ux * Math.cos(th) * s, Math.sin(th) * s, a.uz * Math.cos(th) * s], run = (a, p, r) => (r.p[0] - p[0]) * a.ux + (r.p[2] - p[2]) * a.uz;
/** Launch at angle th (radians above level) with the speed that lands on `to`. */
export function byAngle(p, to, th, w = 0, max = 66) { let q = at(p, to, th, w); for (let i = 0; i < 5 && (q.s > max || q.err > 0.1) && th > 0.35; i++) { th *= 0.87; const o = at(p, to, th, w); if (o.r.net < 0.05) break; q = o; } return q; }
function at(p, to, th, w) { const a = aimAt(p, to); let lo = 1, hi = 78, r, v; for (let i = 0; i < 15; i++) { const m = Math.sqrt(lo * hi); v = vel(a, m, th); r = landing(p, v, w); if (run(a, p, r) < a.D) lo = m; else hi = m; } return { v, r, s: Math.sqrt(lo * hi), err: Math.abs(run(a, p, r) - a.D) }; }
/** Launch with speed s on the flat path that lands on `to`. When the net is in the way the shuttle goes deeper, then slower. */
export function bySpeed(p, to, s, gap = 0.06) {
  const a = aimAt(p, to); let best = null; for (let n = 0; n < 10; n++) { let lo = -1.2, hi = 0.35, r, v, th; for (let i = 0; i < 13; i++) { th = (lo + hi) / 2; v = vel(a, s, th); r = landing(p, v); if (run(a, p, r) < a.D) lo = th; else hi = th; } const out = { v, r, s, th, err: Math.abs(run(a, p, r) - a.D) }; if (r.ok && r.net >= gap) return out; if (r.ok && (!best || r.net > best.r.net)) best = out;
    // lift the path just enough for the net
    let l2 = th, h2 = 0.6; for (let i = 0; i < 10; i++) { const m = (l2 + h2) / 2, q = landing(p, vel(a, s, m)); if (q.net < gap || q.net === 9) l2 = m; else h2 = m; } const v2 = vel(a, s, h2), r2 = landing(p, v2); if (r2.ok && r2.net >= gap * 0.8 && Math.abs(r2.p[2]) < LINES.HL - 0.12) return { v: v2, r: r2, s, th: h2, err: Math.abs(run(a, p, r2) - a.D) }; s *= 0.86; } return best || byAngle(p, to, 0.7);
}
