// What the AI believes: the chance of making a shot, and what it has learned about each opponent.
import { SHOTS } from '../sim/shooting.js';
import { shotValue, region } from '../core/config.js';
import { clamp } from '../sim/util.js';

/** Normal CDF (Zelen & Severo), enough for probabilities. */
export function cdf(x) { const t = 1 / (1 + 0.2316419 * Math.abs(x)), d = 0.3989423 * Math.exp(-x * x / 2), p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return x > 0 ? 1 - p : p; }

// Fitted against the simulator (scratch calibration, 133 releases per row): the ball drops while lo < err/win < hi.
// top = make rate with a perfect release at the usual body speed.
export const FIT = {
  set: { lo: -1.1, hi: 1.7, top: 1 }, free: { lo: -1.1, hi: 1.7, top: 1 }, jumper: { lo: -1.05, hi: 1.6, top: 1 }, three: { lo: -0.85, hi: 1.4, top: 1 }, deep: { lo: -0.8, hi: 1.15, top: 0.98 },
  stepback: { lo: -0.9, hi: 1.4, top: 0.98 }, fadeaway: { lo: -0.8, hi: 1.2, top: 0.9 }, hook: { lo: -1, hi: 1.4, top: 0.95 }, floater: { lo: -1, hi: 1, top: 0.85 },
  running: { lo: -0.6, hi: 0.8, top: 0.35 }, layup: { lo: -0.9, hi: 1.05, top: 0.97 }, reverse: { lo: -0.8, hi: 1, top: 0.9 }, tip: { lo: -1, hi: 1, top: 0.6 }, dunk: { lo: -9, hi: 9, top: 0.97 },
};
/** Half window in seconds, the same formula the simulator uses for the player's own meter. */
export function windowOf(p, type, D, contest, sp) {
  const S = SHOTS[type], hard = type === 'layup' || type === 'reverse' ? 1 : clamp(1.2 - D * 0.045, 0.45, 1.05);
  return S.win * p.winK * hard * (1 - 0.45 * contest) * (0.65 + 0.35 * Math.sqrt(p.stamina)) * (S.comp > 0.95 ? clamp(1.08 - sp * 0.07, 0.7, 1.05) : 1);
}
/** How much a defender spreads this player's release timing. Finishing through a body is far less tidy than a jumper with a hand up. */
export const strain = (type, c, poise) => 1 + c * (type === 'layup' || type === 'reverse' ? 1.9 * (1.35 - poise * 0.6) : 0.5 * (1.1 - poise));
/** Chance that a clean release of `type` drops, given this player's own execution spread. Blocks are separate. */
export function shotP(p, skill, type, D, contest, sp = 0) {
  const F = FIT[type] || FIT.jumper; if (type === 'dunk') return F.top;
  const sq = 1 + contest * 0.3 + (1 - p.stamina) * 0.2, w = windowOf(p, type, D, contest, sp) / sq, st = skill.timing * strain(type, contest, skill.poise);
  const mid = (F.lo + F.hi) / 2 * w * 0.6, time = cdf((F.hi * w - mid) / st) - cdf((F.lo * w - mid) / st);
  if (type === 'layup' || type === 'reverse' || type === 'tip') return clamp(F.top * time, 0, 1);
  const tol = 0.135 / Math.max(2, D) / (1 - (p.assist || 0)), aim = 2 * cdf(tol / skill.aim) - 1;
  return clamp(F.top * time * aim, 0, 1);
}

// ---- learning ------------------------------------------------------------
export const blankModel = () => ({ v: 1, opp: {} });
const blankOpp = () => ({ shots: 0, three: 0, fakes: 0, drive: [0, 0], spots: {}, seq: {}, last: '', dir: 0 });
/** One file of plain JSON per opponent id. Counts fade, so a change of habits is noticed. */
export function habits(model, id) { return model.opp[id] || (model.opp[id] = blankOpp()); }
const bump = (o, k, by = 1) => { o[k] = (o[k] || 0) + by; };
export function observe(model, w, team) {
  for (const e of w.events) {
    if (e.type !== 'release' && e.type !== 'move' && e.type !== 'fake' && e.type !== 'score') continue;
    const q = w.player(e.player); if (!q || q.team === team) continue; const o = habits(model, q.id);
    if (e.type === 'release') {
      if (o.shots > 40) { o.shots *= 0.6; o.three *= 0.6; o.fakes *= 0.6; for (const k in o.spots) { o.spots[k][0] *= 0.6; o.spots[k][1] *= 0.6; } }
      o.shots++; if (shotValue(e.x, e.z, e.hoop) === 3) o.three++; const r = region(e.x, e.z, e.hoop); (o.spots[r] = o.spots[r] || [0, 0])[1]++; link(o, 'shot');
    } else if (e.type === 'score') { const r = region(e.x, e.z, e.hoop); if (o.spots[r]) o.spots[r][0]++; } else if (e.type === 'fake') { o.fakes++; link(o, 'fake'); } else {
      if (e.dir) { if (o.drive[0] + o.drive[1] > 40) { o.drive[0] *= 0.6; o.drive[1] *= 0.6; } o.drive[e.dir > 0 ? 1 : 0]++; }
      link(o, e.k + (e.dir > 0 ? 'R' : e.dir < 0 ? 'L' : ''));
    }
  }
}
function link(o, k) { if (o.last) { const m = o.seq[o.last] || (o.seq[o.last] = {}); bump(m, k); } o.last = k === 'shot' ? '' : k; }
export function noteDrive(o, side) { o.drive[side > 0 ? 1 : 0] += 0.5; }
/** Beliefs with confidence: every number starts neutral and moves slowly. */
export function read(o) {
  const c = o.shots / (o.shots + 8), d = o.drive[0] + o.drive[1], cd = d / (d + 8);
  return { conf: c, three: 0.4 + (o.three / Math.max(1, o.shots) - 0.4) * c, side: d ? (o.drive[1] - o.drive[0]) / d * cd : 0, fake: o.fakes / Math.max(1, o.fakes + o.shots) * ((o.fakes + o.shots) / (o.fakes + o.shots + 5)) };
}
/** Likelihood that the opponent shoots from this region, relative to an even spread. -1..1 */
export function spotHeat(o, r) { const s = o.spots[r]; if (!s || o.shots < 3) return 0; return clamp((s[1] / o.shots - 0.15) * 2.2, -0.4, 1) * o.shots / (o.shots + 8); }
/** Most likely next action after the last observed one: {k, p} */
export function nextMove(o, out) { out.k = ''; out.p = 0; const m = o.seq[o.last]; if (!m) return out; let n = 3, b = 0; for (const k in m) { n += m[k]; if (m[k] > b) { b = m[k]; out.k = k; } } out.p = b / n; return out; }
