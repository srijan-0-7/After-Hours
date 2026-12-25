// Plays through the same commands as a person. It sees the ball late, reads it imperfectly, weighs a few strokes, and presses with human timing error.
import { PITCH, TICK } from '../core/config.js';
import { clamp, DEG, gauss, rnd } from '../core/vec.js';
import { cloneBall, trace } from '../physics/ball.js';
import { choose, STROKES } from '../batting/strokes.js';
import { BIT, HOME } from '../sim/batter.js';

export const makeBat = (skill = 0.6, mood = 0.5) => ({ skill, mood, ball: -1, plan: null, press: 0 });
// sit: {need, left, wickets}
export function batCmd(w, A, sit = {}) {
  const s = w.s, c = { az: A.plan ? A.plan.az : 0, b: 0, f: 1, r: 0 };
  if (s.phase === 'ready' || s.phase === 'runup') { if (A.plan && s.batter.ai) s.batter.ai.read = rnd(s) < 0.35 + 0.65 * A.skill; A.plan = null; A.ball = -1; return c; }
  if (s.phase === 'flight') {
    const see = 0.17 + 0.07 * (1 - A.skill); if (!A.plan && s.relT >= see) A.plan = think(w, A, sit); const p = A.plan; if (!p) return c; c.b = p.bits;
    if (!p.fixed && s.ball.bounces) { p.fixed = true; const g = look(w, 0.4 + 0.6 * A.skill, p.z); if (g) p.at = p.at * 0.45 + (s.t + g.t) * 0.55; }
    const press = p.at - p.T + p.err; if (p.id === 'leave') { c.b |= BIT.LEAVE; return c; } if (p.defend) { if (s.t + TICK >= press) c.b |= BIT.DEFEND; } else if (s.t + TICK < press) { if (!p.soft || s.t > press - 0.07) c.b |= BIT.HOLD; } else c.f = clamp((press - s.t) / TICK, 0.01, 1); return c;
  }
  if (s.phase === 'live' && !s.ball0.dead) { const R = s.run, urge = sit.need ? clamp(sit.need / Math.max(1, sit.left) - 1, 0, 1) * 0.5 : 0; if (s.t - s.ball0.batT > 0.3 && !R.again && s.tick % 6 === 0 && R.spare != null && R.advice !== 'WAIT') { const go = R.spare + urge * 0.4 > 0.05; if (!R.on && go) c.r = 1; else if (R.on && R.n < 2 && R.spare > 0.35 && R.legs.every((l) => Math.abs(l.z) > 5 && Math.sign(l.z) === Math.sign(l.dir))) c.r = 1; } if (R.on && R.spare < -0.1) c.r = 3; }
  return c;
}
function look(w, wit, z) { const s = w.s, b = cloneBall(s.ball), k = b.bounces ? 1 : wit; b.w = b.w.map((v) => v * k); const r = trace(b, k > 0.85 ? w.env : { ...w.env, flat: true }, 1.4, (c) => c.p[2] >= z); return r.ok ? { t: r.t, p: r.b.p, v: r.b.v } : null; }
function think(w, A, sit) {
  const s = w.s, h = s.cfg.hand, zs = HOME.z - 0.9, g = look(w, rnd(s) < 0.25 + 0.75 * A.skill ? 1 : 0.2, zs); if (!g) return { id: 'leave', az: 0, bits: 0, fixed: true, at: 0, T: 0, err: 0 }; const x = g.p[0] * h, y = g.p[1], len = s.batter.seenBounce == null ? 5 : PITCH.HALF - s.batter.seenBounce, foot = len > 6.9 ? 'back' : 'front';
  const rate = sit.need != null ? sit.need / Math.max(1, sit.left) : 1.1, risk = clamp(0.2 + (rate - 0.8) * 0.45 + (A.mood - 0.5) * 0.7 + (sit.left <= 2 ? 0.25 : 0) - (sit.wickets === 1 ? 0.12 : 0), 0.05, 1.3);
  if ((x > 0.75 || x < -0.75 || y > 2) && risk < 1) return { id: 'leave', az: 0, bits: 0, fixed: true, at: 0, T: 0, err: 0 }; const F = s.people.filter((p) => p.role === 'fielder' || p.role === 'bowler').map((p) => [Math.atan2(p.x * h, -(p.z - 9)) / DEG, Math.hypot(p.x, p.z - 9)]); let best = null;
  for (const az of [-140, -115, -90, -70, -52, -35, -18, 0, 12, 24, 38, 52, 72, 95, 125]) for (const loft of [0, 1, 2]) for (const mod of [0, BIT.SWEEP]) {
    const slow = s.ball0.kph < 105; if (mod && (!slow || Math.abs(az) < 45 || az > 0)) continue; const id = choose({ az, y, foot, loft: loft === 1, sweep: !!mod }), S = STROKES[id]; let gap = 60; for (const [a, d] of F) { const e = Math.abs(Math.atan2(Math.sin((az - a) * DEG), Math.cos((az - a) * DEG))) / DEG; gap = Math.min(gap, e * (d > 30 ? 1.3 : 1)); }
    const want = x > 0.3 ? 35 : x < -0.05 ? -55 : y > 0.95 ? -75 : 5, fit = Math.exp(-(((az - want) / 58) ** 2)), reach = y > S.y[1] + 0.05 || y < S.y[0] - 0.04 || x - s.batter.x < S.reach[0] - 0.05 || x - s.batter.x > S.reach[1] + 0.15 ? 0.25 : 1, soft = loft === 2, runs = soft ? 0.95 * clamp(gap / 14, 0.3, 1) : loft ? (S.up > 25 && S.V > 18 ? 4.2 : 1) * (0.35 + 0.33 * A.skill) : clamp(gap / 16, 0.15, 1) * (S.V > 12 ? 3.2 : 2), out = (soft ? 0.03 : loft ? 0.30 : 0.095) + (1 - fit) * 0.16 + (1 - reach) * 0.4;
    const u = runs * fit * reach * (0.5 + risk) - out * (9 - 6 * Math.min(1, risk)) * (sit.wickets === 1 ? 1.25 : 1) + rnd(s) * 0.7; if (!best || u > best.u) best = { u, az, bits: (loft === 1 ? BIT.LOFT : 0) | mod, id, soft };
  }
  const guard = best.u < 0.28 && risk < 0.9, id = guard ? (foot === 'back' ? 'bdef' : 'fdef') : best.id, S = STROKES[id], z = HOME.z + ((S.foot || foot) === 'front' ? -0.38 : 0.14) - S.z, g2 = look(w, A.skill > rnd(s) ? 1 : 0.3, z) || g; const sig = 0.021 + 0.027 * (1 - A.skill) + (s.ball0.kph > 130 ? 0.006 : 0);
  return { id, z, az: (guard ? (x > 0.2 ? 15 : -5) : best.az + gauss(s) * 6) * DEG * h, bits: guard ? 0 : best.bits, defend: guard, soft: !guard && best.soft, at: s.t + g2.t, T: S.T, err: gauss(s) * sig, fixed: false };
}
