// Opponents. They see the ball after a reaction time, run with the same legs, press the same three buttons as a player, and miss through the same timing and aiming errors.
import { BIT, IDLEC, TICK, clamp, gauss, rand, sideOf } from '../core/base.js';
/** react s, speed, tim = timing error s, err = racket error rad, pow, read = spin reading, agg = attack, place = how close to the lines, foot */
export const LEVELS = {
  beginner: { name: 'Beginner', tag: 'CASUAL', react: 0.3, speed: 0.72, tim: 0.042, err: 0.036, pow: 0.72, read: 0.35, agg: 0.25, place: 0.45 },
  intermediate: { name: 'Intermediate', tag: 'CLUB', react: 0.23, speed: 0.86, tim: 0.03, err: 0.023, pow: 0.86, read: 0.6, agg: 0.45, place: 0.6 },
  professional: { name: 'Professional', tag: 'VARSITY', react: 0.17, speed: 0.97, tim: 0.02, err: 0.013, pow: 0.96, read: 0.82, agg: 0.62, place: 0.78 },
  champion: { name: 'Champion', tag: 'NATIONAL', react: 0.12, speed: 1.08, tim: 0.012, err: 0.007, pow: 1.05, read: 0.95, agg: 0.75, place: 0.88 },
};
/** The ladder: each plays differently. */
export const RIVALS = [
  { id: 'fresher', name: 'Fresher', look: 'fresher', line: 'Just got the room key and a borrowed racket.', at: 'beginner', mix: {} },
  { id: 'wall', name: 'The Wall', look: 'wall', line: 'Gives everything back. Bored before you are? Never.', at: 'intermediate', mix: { agg: 0.1, err: 0.014, tim: 0.022, speed: 0.95, soft: 0.5 } },
  { id: 'spin', name: 'Spin Doctor', look: 'spin', line: 'Watch the wrist, not the ball.', at: 'intermediate', mix: { agg: 0.35, soft: 0.65, side: 1, place: 0.8, err: 0.016 } },
  { id: 'smash', name: 'Hostel Hammer', look: 'smash', line: 'Lifts something heavy every morning, then hits you with it.', at: 'professional', mix: { agg: 0.95, pow: 1.12, err: 0.019, soft: 0.1 } },
  { id: 'ghost', name: 'The Ghost', look: 'ghost', line: 'Is always already there.', at: 'professional', mix: { speed: 1.12, react: 0.12, agg: 0.4, soft: 0.45, place: 0.9 } },
  { id: 'captain', name: 'Team Captain', look: 'captain', line: 'Has had the key to this hall for three years.', at: 'champion', mix: {} },
];
export const LEGEND = { id: 'legend', name: 'Night Watchman', look: 'legend', line: 'He locks up at midnight. One game first?', at: 'champion', mix: { react: 0.1, tim: 0.009, err: 0.005, speed: 1.12, place: 0.93, side: 0.6 } };
export const profile = (r) => (typeof r === 'string' ? { soft: 0.35, side: 0.25, ...LEVELS[r] } : { soft: 0.35, side: 0.25, ...LEVELS[r.at], ...r.mix, name: r.name });
const lerpL = (a, b, t) => Object.fromEntries(Object.keys(a).map((k) => [k, typeof a[k] === 'number' ? a[k] + (b[k] - a[k]) * t : a[k]]));
/** Any strength between the levels, v = 0..1. */
export function strength(v) { const L = Object.values(LEVELS), x = clamp(v, 0, 1) * 3, i = Math.min(2, Math.floor(x)); return { soft: 0.35, side: 0.25, ...lerpL(L[i], L[i + 1], x - i) }; }

export class AI {
  constructor(id, prof, seed = 5) { this.id = id; this.f = prof; this.r = { rng: (seed * 7919 + id * 31) | 0 }; this.k = null; this.plan = null; this.serve = null; }
  /** Its legs, arm and eyes, written into the player it controls. */
  dress(p) { const f = this.f; p.sp = f.speed; p.pow = f.pow; p.err = f.err; p.read = f.read; p.assist = 0; p.foot = 0; }
  cmd(w) {
    const s = w.s, p = s.pl[this.id], f = this.f, R = this.r, S = w.S, k = sideOf(p.id), c = { ...IDLEC, ax: this.ax ?? 0, az: this.az ?? 0.7, sx: this.sx ?? 0 }; const go = (q) => { const dx = q[0] - p.x, dz = q[1] - p.z, d = Math.hypot(dx, dz); if (d < 0.04) return; const m = Math.min(1, d * 4); c.mx = dx / d * m * k; c.mz = dz / d * m * k; };
    if ((s.phase === 'serve' || s.phase === 'toss') && s.srv === p.id) {
      const q = this.serve ||= { t: s.t + 0.5 + rand(R) * 0.7, b: rand(R) < (S.id === 'bad' ? (w.cfg.n > 2 ? 0.85 : 0.45) : 0.5) ? BIT.B : BIT.A, hold: gauss(R) * f.tim * 1.1 }; if (!q.on) { this.ax = c.ax = (rand(R) * 2 - 1) * f.place; this.az = c.az = 0.2 + rand(R) * 0.6 * (0.6 + f.place * 0.5); this.sx = c.sx = rand(R) < f.side ? (rand(R) < 0.5 ? -1 : 1) : 0; q.on = 1; }
      if (s.t >= q.t) { if (S.id === 'tt') { const sw = p.sw; if (!sw || sw.k !== 'toss') c.b = q.let ? 0 : q.b; else if (s.t < sw.at - 0.075 + q.hold - TICK * 0.5) c.b = q.b; else q.let = 1; if (s.phase === 'serve' && q.let) this.serve = null; } else c.b = s.t < q.t + 0.6 + q.hold ? q.b : 0; } return c;
    } this.serve = null;
    if (!w.canPlay(p)) { this.plan = null; if (s.phase === 'rally') go(S.base(w, p)); return c; }
    const key = s.ball.hid; if (this.k !== key) { this.k = key; this.plan = null; this.seen = s.t + f.react * (0.85 + rand(R) * 0.3); } if (s.t < this.seen) { go(S.base(w, p)); return c; }
    let P = this.plan; if (!P) { if (w.cfg.n > 2 && !S.mine(w, p)) { go(S.base(w, p)); return c; } const q = S.intercept(w, p, s.t); if (!q) { return c; } P = this.plan = { q, err: gauss(R) * f.tim, at: s.t }; if (S.id === 'bad') { // leave a shuttle that is flying out
        const L = w.path(), e = L[L.length - 1].p; P.leave = S.out(w, [e[0] * (1 - 0.02 / f.place), 0, e[2]]) && rand(R) < f.read && L[L.length - 1].t - s.t > 0.25 && q.p[1] > 0.8 && Math.abs(e[2]) > 5; } this.choose(w, p, P); }
    if (P.leave) { go(S.base(w, p)); return c; }
    if (s.t - P.at > 0.12 && !p.sw) { const q = S.intercept(w, p, s.t); if (q) P.q = q; P.at = s.t; } go(P.q.stand); c.ax = this.ax; c.az = this.az; c.sx = this.sx;
    const I = w.ideal(p, s.t); if (!I) return c; const rel = I.t - S.lead + P.err; if (p.sw?.k === 'swing' && !p.sw.done) return c; if (P.jump && S.jump && I.p[1] > 2.05 && I.t - s.t < 0.3 && I.t - s.t > 0.2) c.b |= BIT.J; if (s.t > rel - P.load && s.t < rel - TICK * 0.5) c.b |= P.b; else if (p.sw?.k !== 'load' && s.t >= rel - TICK * 0.5 && I.t - s.t > 0.02 && !p.sw) c.b |= P.b; return c;
  }
  /** Stroke and target. */
  choose(w, p, P) {
    const s = w.s, f = this.f, R = this.r, S = w.S, k = sideOf(p.id), q = P.q, foes = s.pl.filter((o) => (o.id & 1) !== (p.id & 1)), foe = foes[0], strained = q.late > 0.05 || (q.t - s.t) < (S.id === 'tt' ? 0.17 : 0.28); let b = BIT.A, az = 0.75, ax; const away = -Math.sign(foe.x || (rand(R) - 0.5)) * k, wide = f.place * (0.55 + rand(R) * 0.45); ax = rand(R) < 0.3 + f.place * 0.45 ? away * wide : (rand(R) * 2 - 1) * wide; P.load = 0.12 + 0.3 * rand(R) * f.agg + 0.08; P.jump = 0;
    if (S.id === 'tt') {
      const y = q.p[1] - 0.76, top = S.top(q); az = 0.55 + rand(R) * 0.4 * (0.5 + f.place * 0.5); if (y > 0.31 && rand(R) < f.agg + 0.25) { b = BIT.A; P.load = 0.4; } else if (strained) b = top > 60 ? BIT.C : BIT.B; else if (top < -50) b = rand(R) < f.agg ? BIT.A : BIT.B; else b = rand(R) < f.agg + 0.42 ? BIT.A : rand(R) < f.soft * 0.8 ? BIT.B : BIT.C; if (b === BIT.B && Math.abs(q.p[2]) < 1.3 && rand(R) < f.place) az = 0.15; this.sx = rand(R) < f.side * 0.6 ? (rand(R) * 2 - 1) : 0;
    } else {
      const y = q.p[1], z = q.p[2] * k, deep = foe.z * -k > 4.6, up = foe.z * -k < 3.4; if (y > 1.95) { const r = rand(R); if (!strained && z < 5.6 && r < f.agg) { b = BIT.A; P.load = 0.45; P.jump = rand(R) < f.agg * 0.6; az = 0.3 + rand(R) * 0.5; } else if (deep || r < f.soft + 0.35 * f.agg) { b = BIT.B; az = rand(R) * 0.6; } else { b = BIT.C; az = 0.55 + rand(R) * 0.4; } if (strained && z > 4.5) { b = BIT.C; az = 0.7; } if (up && rand(R) < f.read) { b = BIT.C; az = 0.75; } }
      else if (y > 1.2) { b = rand(R) < f.agg * 0.8 ? BIT.A : rand(R) < 0.55 ? BIT.C : BIT.B; az = 0.35 + rand(R) * 0.45; } else { b = z < 3.4 ? (rand(R) < f.soft + (deep ? 0.35 : 0) ? BIT.B : BIT.C) : rand(R) < 0.45 ? BIT.B : BIT.C; az = b === BIT.B ? 0.1 + rand(R) * 0.5 : 0.5 + rand(R) * 0.4; } if (w.cfg.n > 2) ax *= 0.9;
    } P.b = b; this.ax = clamp(ax, -1, 1); this.az = clamp(az, 0, 1);
  }
}
