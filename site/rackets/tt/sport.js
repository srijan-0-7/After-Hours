// Table tennis as the shared engine sees it: where to stand, when to hit, what each button does to the ball, and the laws.
import { BIT, RPM, UPV, add, clamp, cross, gauss, len, lerp, mad, mul, norm, qaxis, qrot, sideOf } from '../core/base.js';
import * as P from './physics.js';
const { TABLE, TOP } = P, H = TABLE.H;
export const TT = {
  id: 'tt', name: 'Table Tennis', phys: P, points: 11, speed: 3.5, accel: 22, area: [2.7, 1.5, 4.6], jump: 0, lead: 0.1, charge: 0.42, recover: 0.2, window: [0.03, 0.065, 0.11, 0.165],
  home: (w, id) => [0.05 * sideOf(id), 2.05 * sideOf(id)],
  serveSpot(w, id) { const k = sideOf(id); return w.s.srv === id ? [-0.32 * k * w.s.pl[id].hand, 1.78 * k] : [-0.12 * k * w.s.pl[id].hand, 2.15 * k]; },
  base(w, p) { const k = sideOf(p.id); return [clamp(w.s.ball.p[0] * 0.12, -0.3, 0.3) - 0.12 * k * p.hand, clamp(p.z * k, 1.85, 2.35) * k]; },
  held(w, p) { const k = sideOf(p.id); return [p.x - 0.2 * k * p.hand, 0.98, p.z - 0.3 * k]; },
  live: () => true, legal: (w, at) => at.n === 1, mine: () => true,
  sideFor: (w, p, b) => ((b[0] - p.x) * sideOf(p.id) * p.hand > -0.02 ? 1 : -1),
  /** Arm's length used, above 1 = out of reach. */
  reach(w, p, b, t) { const d = clamp(t - w.s.t, 0, 0.3), x = p.x + p.vx * d, z = p.z + p.vz * d; return (Math.hypot((b[0] - x), (b[2] - z) * 0.9) - 0.62) / 0.62; },
  ideal(w, p, from) {
    const k = sideOf(p.id), L = w.path(); let best = null; const t0 = Math.max(from, L[0].t), n = L.length; for (let i = Math.max(0, Math.floor((t0 - L[0].t) * 60)); i < n - 1; i++) { if (L[i].n < 1) continue; if (L[i].n > 1) break;
      for (let j = 0; j < 4; j++) { const t = L[i].t + j / 240; if (t < t0) continue; const a = L[i].p, b = L[i + 1].p, f = j / 4, y = a[1] + (b[1] - a[1]) * f; if (y < 0.45) continue; const x = a[0] + (b[0] - a[0]) * f, z = (a[2] + (b[2] - a[2]) * f) * k, d = t - w.s.t, pz = (p.z + p.vz * Math.min(0.2, d)) * k, px = p.x + p.vx * Math.min(0.2, d);
        const c = Math.abs(z - (pz - 0.48)) + Math.max(0, H + 0.1 - y) * 1.6 + Math.max(0, y - 1.32) * 1.2 + Math.max(0, Math.abs(x - px) - 0.7) * 0.5; if (!best || c < best.c) best = { t, p: [x, y, z * k], c }; } } return best;
  },
  /** Where to stand for the coming ball, for the footwork help and the opponents. */
  intercept(w, p, now) {
    const k = sideOf(p.id), L = w.path(), V = TT.speed * p.sp * 0.9; let best = null; for (const q of L) { if (q.n < 1 || q.t < now + 0.05) continue; if (q.n > 1) break; const y = q.p[1], z = q.p[2] * k; if (y < 0.6) continue; const rel = (q.p[0] - p.x) * k * p.hand, sd = rel > -0.12 ? 1 : -1, sx = q.p[0] - (sd > 0 ? 0.42 : -0.16) * k * p.hand, sz = clamp(z + 0.48, 1.55, 4.4) * k, need = Math.max(0, Math.hypot(sx - p.x, sz - p.z) - 0.12) / V + 0.06, late = Math.max(0, need - (q.t - now)); const c = late * 9 + Math.abs(y - 1.0) * 0.8 + Math.abs(z - 1.55) * 0.55 + Math.abs(sz * k - 2.05) * 0.25; if (!best || c < best.c) best = { t: q.t, p: q.p, stand: [sx, sz], side: sd, c, late, v: q.v, w: q.w }; } return best;
  },
  aim(p) { return [p.ax * (TABLE.HW - 0.1) * sideOf(p.id), TOP, -lerp(0.32, TABLE.HL - 0.27, p.az) * sideOf(p.id)]; },
  /** Topspin (+) or backspin (-) of a ball along its own flight, rad/s. */
  top(b) { const h = norm([b.v[0], 0, b.v[2]], [0, 0, 1]), a = cross(UPV, h); return a[0] * b.w[0] + a[2] * b.w[2]; },
  hit(w, p, q, serve) {
    const s = w.s, B = s.ball, k = sideOf(p.id), c = q.c, to = TT.aim(p), d = norm([to[0] - B.p[0], 0, to[2] - B.p[2]]), ax = cross(UPV, d), spin = (top, side) => add(mul(ax, top), mul(UPV, side)); let name, sol; const e = (q.e || 0) * (1 - 0.35 * p.assist), h = B.p[1] - H, pow = p.pow * (0.88 + 0.12 * Math.min(1, p.st * 3));
    if (serve) {
      const A = q.b === BIT.A, C = q.b === BIT.C, top = A ? 170 : C ? 0 : -190, side = -p.sx * 210; name = Math.abs(p.sx) > 0.3 ? 'Sidespin Serve' : A ? 'Topspin Serve' : C ? 'Float Serve' : 'Backspin Serve'; const v0 = A ? 6.9 : 5.7; sol = P.solveServe(B.p, to, spin(top, side), v0) || P.solveServe(B.p, [to[0] * 0.6, TOP, -0.85 * k], spin(top * 0.4, side * 0.4), 6) || P.solveServe(B.p, [0, TOP, -0.8 * k], [0, 0, 0], 6.2); if (!sol) return null;
    } else {
      const inc = TT.top(B), far = p.z * k > 2.7, gap = 0.022 + 0.035 * p.assist + p.err * 1.3; let top, side = -p.sx * 120, v;
      if (q.b === BIT.A) { if (h > 0.3 && c > 0.5) { name = 'Smash'; top = 60; v = (15 + 10.5 * c) * pow; } else if (inc < -60) { name = 'Topspin Loop'; top = 250 + 90 * c; v = (7.5 + 5 * c) * pow; } else { name = c > 0.8 ? 'Power Loop' : 'Topspin'; top = 150 + 160 * c; v = (8.6 + 9 * c) * pow; } }
      else if (q.b === BIT.B) { if (far) { name = 'Chop'; top = -230 - 80 * c; v = 7.5 + 1.5 * c; } else { name = 'Backspin Push'; top = -130 - 110 * c; v = 4.6 + 1.8 * c; } }
      else if (far) { name = 'Lob'; top = 90; v = 4.6 + c; } else { name = 'Block'; top = 25; v = 4.5 + len(B.v) * 0.28 + 2.2 * c; }
      if (name !== 'Smash' && name !== 'Lob' && B.p[1] < H + 0.04) v *= 0.85; sol = P.solveShot(B.p, to, spin(top, side), v, gap, 2.4); q.top = top; void h;
    }
    // the player expects a little less of the incoming spin than there is, unless the stroke suits it
    const suit = q.b === BIT.B ? 0.95 : q.b === BIT.C ? 0.8 : 0.72, seen = serve ? 1 : clamp(suit + (1 - suit) * p.read, 0, 1), body = { p: B.p, v: B.v, w: mul(B.w, seen) }, R = P.solvePaddle(body, sol.v, sol.w);
    // a mistimed swing: the face has turned too little or too much, and the arm is not at full speed yet
    const E = serve ? 0.5 : 1, g = p.err * (1 + q.r * 0.8) * (serve ? 1 : 1 + clamp(len(B.v) - 6, 0, 10) * 0.09), yaw = (e * 1.7 * q.side * p.hand + gauss(s) * (0.005 + g)) * E, pit = ((Math.abs(e) * e * 6 + e * 0.5) * (1 - 0.6 * p.assist) + gauss(s) * (0.0025 + g * 0.62) + (q.r || 0) * 0.02 - 0.009 * (1 - p.assist)) * E, sp = (1 - Math.min(0.35, (e / 0.13) ** 2 * 0.3)) * (1 + gauss(s) * (0.006 + g * 0.6) * E) * (1 - (q.r || 0) * 0.12);
    const rot = (v) => qrot(qaxis(UPV, yaw), qrot(qaxis(norm(cross(d, UPV)), pit), v)), n = norm(rot(R.n)), V = mul(rot(R.V), sp); if (!P.rubber(B, n, V)) { B.v = mad(B.v, n, 1.5); } return { n, V, name, spin: TT.top(B) };
  },
  serve(w, p, now, was, te, t0) {
    const s = w.s, B = s.ball; let q = p.sw;
    if (s.phase === 'serve') { if (now && !was && s.pt > 0.12) { s.phase = 'toss'; s.pt = 0; p.sw = { k: 'toss', b: now & -now, t0: te, c: 0 }; B.v = [0, 3.0, 0]; B.w = [0, 0, 0]; B.hid++; B.at = s.tick; w.emit('toss', { id: p.id }); } return; }
    if (!q) { s.phase = 'serve'; return; } if (q.k === 'swing') { if (q.done && s.phase === 'toss') { s.phase = 'serve'; s.pt = 0; p.sw = null; } return; }
    const vy = B.v[1], fall = t0 + (vy + Math.sqrt(Math.max(0, vy * vy + 2 * 9.81 * (B.p[1] - 0.94)))) / 9.81; q.c = clamp((t0 - q.t0) / (fall - q.t0), 0, 1); q.at = fall;
    if (!now && t0 > q.t0 + 0.1) { const tc = te + 0.075, e = tc - fall; if (Math.abs(e) < 0.17) p.sw = { k: 'swing', b: q.b, t0: te, tc, c: 0.6, done: 0, p: B.p.slice(), e: e * 0.7, side: 1, r: 0, serve: 1 }; else { s.phase = 'serve'; s.pt = 0; p.sw = null; w.emit('fault', { id: p.id, why: e < 0 ? 'early' : 'late' }); } }
    else if (B.p[1] < 0.72) { s.phase = 'serve'; s.pt = 0; p.sw = null; w.emit('fault', { id: p.id, why: 'late' }); }
  },
  judge(w, e) {
    const s = w.s, h = w.team(s.last), o = 1 - h; if (e.k === 'cord') { s.touched = 1; return null; }
    if (!s.serveOk && s.shots === 1) { if (e.k === 'table') { const own = e.side === sideOf(h); if (!s.sv) { s.sv = 1; s.bounced = 0; return own ? null : { win: o, why: 'fault' }; } if (own) return { win: o, why: 'fault' }; s.sv = 0; s.serveOk = 1; s.bounced = 1; return s.touched ? { let: 1 } : null; } if (e.k === 'net') return { win: o, why: 'net' }; if (e.k === 'floor' || e.k === 'wall') return { win: o, why: 'fault' }; return null; }
    if (e.k === 'table') { if (e.side === sideOf(h)) return { win: o, why: s.bounced > 10 || s.touched ? 'net' : 'out' }; return s.bounced > 1 ? { win: h, why: s.bounced > 1 ? 'winner' : '' } : null; }
    if (e.k === 'net') return { win: s.bounced ? h : o, why: s.bounced ? 'winner' : 'net' }; if (e.k === 'floor' || e.k === 'wall') return s.bounced === 1 ? { win: h, why: 'winner' } : { win: o, why: 'out' }; return null;
  },
  speedOf: (b) => len(b.v), spinOf: (b) => len(b.w) * RPM, cost: (q) => 0.006 + 0.012 * q.c,
};
