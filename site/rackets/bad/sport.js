// Badminton as the shared engine sees it: footwork, contact height, the strokes behind each button, service courts and the laws.
import { BIT, UPV, clamp, cross, gauss, len, lerp, mul, norm, qaxis, qrot, sideOf } from '../core/base.js';
import * as P from './physics.js';
import { courtOf } from '../sim/score.js';
const { LINES } = P, SH = 1.42, REACH = 1.34;
const half = (w) => (w.cfg.n > 2 ? LINES.HWD : LINES.HW);
export const BAD = {
  id: 'bad', name: 'Badminton', phys: P, points: 21, speed: 5.1, accel: 24, area: [4.0, 0.55, 8.3], jump: 3.15, lead: 0.115, charge: 0.5, recover: 0.2, window: [0.035, 0.08, 0.14, 0.21],
  home(w, id, n) { const k = sideOf(id); return n > 2 ? [(id >> 1 ? 1.35 : -1.35) * k, 4.1 * k] : [0, 4.1 * k]; },
  serveSpot(w, id) { const k = sideOf(id), s = w.s, c = courtOf(w, id) ? -1 : 1; if (s.srv === id) return [0.75 * c * k, 2.65 * k]; if (s.rcv === id) return [1.15 * c * k, 3.7 * k]; if (w.cfg.n > 2) return (id & 1) === (s.srv & 1) ? [0.2 * c * k, 5.0 * k] : [1.3 * c * k, 5.2 * k]; return [0, 4.1 * k]; },
  base(w, p) { const k = sideOf(p.id), s = w.s; if (w.cfg.n > 2) { const mate = s.pl[(p.id + 2) % 4], att = s.last >= 0 && w.team(s.last) === w.team(p.id) && s.ball.v[1] < 0.5; if (att) return p.z * k > mate.z * k || (p.z * k === mate.z * k && p.id > 1) ? [mate.x * 0.2, 5.0 * k] : [s.ball.p[0] * 0.35, 2.6 * k]; return [(p.x === mate.x ? (p.id >> 1 ? 1 : -1) * k > 0 : p.x > mate.x) ? 1.4 : -1.4, 4.2 * k]; } return [clamp(s.ball.p[0] * 0.14, -0.4, 0.4), 4.05 * k]; },
  held(w, p) { const k = sideOf(p.id); return [p.x - 0.12 * k * p.hand, 1.06, p.z - 0.52 * k]; },
  live: (w) => !w.s.ball.down, legal: (w, at) => at.p[1] > 0.1 && at.p[2] * sideOf(1 - w.team(w.s.last)) > -0.02,
  mine(w, p) { const m = w.s.pl[(p.id + 2) % 4], a = BAD.intercept(w, p, w.s.t), b = BAD.intercept(w, m, w.s.t); if (!a) return false; if (!b) return true; const d = a.c - b.c; return Math.abs(d) < 0.02 ? p.id < m.id : d < 0; },
  sideFor: (w, p, b) => ((b[0] - p.x) * sideOf(p.id) * p.hand > (b[1] > 1.75 ? -0.55 : -0.05) ? 1 : -1),
  height(p, d) { return p.y > 0 || p.vy > 0 ? Math.max(0, p.y + p.vy * d - 4.905 * d * d) : 0; },
  reach(w, p, b, t) { const d = clamp(t - w.s.t, 0, 0.35), x = p.x + p.vx * d, z = p.z + p.vz * d, y = BAD.height(p, d); return (Math.hypot(b[0] - x, (b[1] - SH - y) * 0.92, b[2] - z) - REACH) / 0.6; },
  ideal(w, p, from) {
    const k = sideOf(p.id), L = w.path(), n = L.length; let best = null; const t0 = Math.max(from, L[0].t); for (let i = Math.max(0, Math.floor((t0 - L[0].t) * 60)); i < n - 1; i++) for (let j = 0; j < 4; j++) {
      const t = L[i].t + j / 240, a = L[i].p, b = L[i + 1].p, f = j / 4; if (t < t0) continue; const y = a[1] + (b[1] - a[1]) * f, z = (a[2] + (b[2] - a[2]) * f) * k; if (z < 0.02 || y < 0.12) continue; const d = t - w.s.t, q = Math.min(0.2, d), x = a[0] + (b[0] - a[0]) * f, dx = x - p.x - p.vx * q, dz = z - (p.z + p.vz * q) * k, hy = 2.5 + BAD.height(p, d), r = Math.hypot(dx, dz, (y - SH - hy + 2.5) * 0.92);
      const c = Math.max(0, r - REACH * 0.92) * 3 + Math.abs(y - hy) * (y > hy ? 1.2 : 0.75) + Math.abs(dz + 0.42) * (y < 1.7 ? 0.95 : 0.55) + d * 0.12; if (!best || c < best.c) best = { t, p: [x, y, z * k], c }; } return best;
  },
  intercept(w, p, now) {
    const k = sideOf(p.id), L = w.path(), V = BAD.speed * p.sp * 0.9; let best = null; for (const q of L) { const y = q.p[1], z = q.p[2] * k; if (q.t < now + 0.08 || z < 0.1 || y < 0.25 || y > 2.55) continue; const hi = y > 1.75, sd = (q.p[0] - p.x) * k * p.hand > (hi ? -0.7 : -0.1) ? 1 : -1, sx = q.p[0] - (hi ? 0.3 : 0.62) * sd * k * p.hand, sz = clamp(z + (hi ? 0.4 : 0.62), 0.8, 7.9) * k, need = Math.max(0, Math.hypot(sx - p.x, sz - p.z) - 0.3) / V + 0.1, late = Math.max(0, need - (q.t - now)), c = late * 7 + Math.max(0, 2.45 - y) * 0.5 + (q.t - now) * 0.16; if (!best || c < best.c) best = { t: q.t, p: q.p, stand: [sx, sz], side: sd, c, late, v: q.v }; } return best;
  },
  out(w, q) { return Math.abs(q[0]) > half(w) + 0.02 || Math.abs(q[2]) > LINES.HL + 0.02; },
  /** Which stroke this button plays at contact height y. */
  kind(b, y, z, air) { if (b === BIT.A) return y > 1.85 ? (air ? 'Jump Smash' : 'Smash') : y > 1.15 ? 'Drive' : 'Lift'; if (b === BIT.B) return y > 1.85 ? 'Drop' : z < 2.9 ? 'Net Shot' : 'Block'; return y > 1.7 ? 'Clear' : 'Lift'; },
  hit(w, p, q, serve) {
    const s = w.s, B = s.ball, k = sideOf(p.id), c = q.c, X = half(w) - 0.2, e = (q.e || 0) * (1 - 0.35 * p.assist), pow = p.pow * (0.86 + 0.14 * Math.min(1, p.st * 3)), rush = 1 + clamp(len(B.v) - 9, 0, 14) * 0.11, g = p.err * (1 + (q.r || 0)) * rush; let name, sol, to, soft = 0;
    if (serve) {
      const ct = courtOf(w, p.id) ? -1 : 1, x = (-ct * (X + 0.05) / 2 + p.ax * (X - 0.3) / 2) * k, dm = (q.m ?? 0); if (q.b === BIT.B) { name = 'Low Serve'; to = [x, 0.03, -lerp(2.2, 3.4, p.az) * k]; let th = 0.2; do { sol = P.byAngle(B.p, to, th, 0, 200); th += 0.05; } while (sol.r.net < 0.09 && th < 1.1); } else { name = 'High Serve'; to = [x, 0.03, -(w.cfg.n > 2 ? lerp(4.4, 5.65, p.az) : lerp(4.8, 6.35, p.az)) * k]; sol = P.byAngle(B.p, to, 0.85); }
      const v = mul(sol.v, 1 + dm * 0.16 + gauss(s) * (0.004 + g * 0.3)), R = P.solveRacket(B, qrot(qaxis(UPV, gauss(s) * (0.004 + g * 0.3)), v)); P.strings(B, R.n, R.V); B.w = 0.3; return { ...R, name };
    }
    const safe = 0.05 * p.assist + p.err * Math.abs(B.p[2]) * 1.3; const y = B.p[1], oz = B.p[2] * k, air = p.y > 0.12; name = BAD.kind(q.b, y, oz, air); const ax = p.ax * X * k, dz = (a, b) => -lerp(a, b, p.az) * k;
    if (name.endsWith('Smash')) { to = [ax, 0.03, dz(3.2, 6.1)]; sol = P.bySpeed(B.p, to, (43 + 25 * c + (air ? 8 : 0)) * pow, 0.06 + safe); }
    else if (name === 'Drive') { to = [ax, 0.03, dz(3.4, 6.0)]; sol = P.bySpeed(B.p, to, (20 + 16 * c) * pow, 0.07 + safe); }
    else if (name === 'Drop') { to = [ax, 0.03, dz(1.0, 2.7)]; sol = P.bySpeed(B.p, to, 11.5 + oz * 1.6 + 3 * c, 0.06 + safe); soft = 1; }
    else if (name === 'Net Shot') { to = [ax, 0.03, dz(0.45, 1.7)]; let th = y > 1.4 ? 0.35 : 0.7; do { sol = P.byAngle(B.p, to, th, 0, 200); th += 0.09; } while (sol.r.net < 0.05 + safe && th < 1.42); soft = 1; }
    else if (name === 'Block') { to = [ax, 0.03, dz(0.9, 2.6)]; let th = 0.15;  do { sol = P.byAngle(B.p, to, th, 0, 200); th += 0.07; } while (sol.r.net < 0.12 + safe * rush && th < 1.3); soft = 1; }
    else { to = [ax, 0.03, dz(4.7, 6.35)]; let th = name === 'Clear' ? 0.62 : clamp(1.15 - oz * 0.07, 0.72, 1.1); do { sol = P.byAngle(B.p, to, th); th += 0.06; } while (sol.r.net < 0.25 && th < 1.35); }
    // mistimed: early meets the shuttle in front with the face already turning down and across, late meets it behind with the face open
    const flat = name.endsWith('Smash') || name === 'Drive', d = norm([sol.v[0], 0, sol.v[2]]), th0 = Math.atan2(sol.v[1], Math.hypot(sol.v[0], sol.v[2])), up = clamp(1 - Math.max(0, th0) / 0.8, 0, 1), yaw = e * (flat ? 1.5 : 1.7) * q.side * p.hand + gauss(s) * (0.006 + g), pit = (flat ? e * 1.0 : e * 0.6 * up) + gauss(s) * (0.003 + g * 0.6) * (0.35 + 0.65 * up), sp = (1 - Math.min(0.4, (e / 0.16) ** 2 * (soft ? 0.5 : 0.6))) * (1 + gauss(s) * (0.005 + g * 0.6)) * (1 - (q.r || 0) * 0.1);
    const v = mul(qrot(qaxis(UPV, yaw), qrot(qaxis(norm(cross(d, UPV)), pit), sol.v)), sp), R = P.solveRacket(B, v); P.strings(B, R.n, R.V); B.w = soft && name === 'Net Shot' ? 1 : 0.35; B.d = norm(mul(B.d, 1)); return { ...R, name };
  },
  /** The service: the bar swings between empty and full while the button is held; let go in the marked part. */
  serve(w, p, now, was, te, t0) {
    const s = w.s; let q = p.sw; if (s.phase !== 'serve') return; if (q?.k === 'swing') return; if (!q) { if (now && !was && s.pt > 0.12) p.sw = { k: 'load', b: now & -now, t0: te, c: 0, serve: 1 }; return; }
    const u = Math.max(0, (now ? t0 : te) - q.t0) / 0.75, tri = 1 - Math.abs((u % 2) - 1); q.c = tri; if (now) { q.b = now & -now; return; } if (te - q.t0 < 0.06) { q.c = 0.8; } const m = Math.abs(q.c - 0.8) < 0.1 ? 0 : q.c - 0.8; p.sw = { k: 'swing', b: q.b, t0: te, tc: te + 0.14, c: q.c, m, done: 0, p: s.ball.p.slice(), e: 0, side: 1, r: 0, serve: 1 }; w.emit('swing', { id: p.id });
  },
  judge(w, e) {
    const s = w.s, h = w.team(s.last), o = 1 - h; if (e.k !== 'floor') return null; const over = e.side !== sideOf(h); if (!over) return { win: o, why: 'net' };
    if (!s.serveOk && s.shots === 1) { const k = sideOf(h), ct = courtOf(w, s.last) ? -1 : 1, x = e.p[0] * k, z = -e.p[2] * k, W = half(w), long = w.cfg.n > 2 ? LINES.LONG2 : LINES.HL; if (z < LINES.SHORT - 0.02) return { win: o, why: 'short' }; if (z > long + 0.02 || x * ct > 0.03 || Math.abs(x) > W + 0.02) return { win: o, why: 'out' }; return { win: h, why: 'ace' }; }
    return BAD.out(w, e.p) ? { win: o, why: 'out' } : { win: h, why: 'winner' };
  },
  speedOf: (b) => len(b.v), spinOf: () => 0, cost: (q) => 0.01 + 0.03 * q.c * (q.b === BIT.A ? 1 : 0.4),
};
