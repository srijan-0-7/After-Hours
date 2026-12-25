// Running between the wickets with real positions. leg 0 starts as the striker, leg 1 as the non-striker.
import { PITCH, TICK } from '../core/config.js';
import { clamp } from '../core/vec.js';
export const CR = PITCH.HALF - PITCH.POP, REACHB = 0.95, DIVE = 1.9;
const VR = 6.0, AR = 5.2;
export const makeRun = () => ({ on: false, n: 0, legs: [{ z: CR + 0.3, v: 0, to: 0, dive: 0, on: false, turn: 0, since: 0 }, { z: -CR - 0.2, v: 0, to: 1, dive: 0, on: false, turn: 0, since: 0 }], again: false });
// to: 0 = the +z end, 1 = the -z end. Is some part of the runner or his bat grounded behind the popping crease of that end?
export const groundedAt = (l, end) => { const s = end === 0 ? 1 : -1, reach = l.dive > 0.28 ? DIVE : (l.on || l.in) && l.v > 1 && Math.sign(l.dir || 0) === s ? REACHB : 0.35; return s * l.z + reach >= CR; };
// k: 'yes' (go, or turn for another), 'no' (stay, or go back). who: undefined = both runners, 0 or 1 = only that one (two human batters)
export function call(w, k, who) {
  const R = w.s.run, s = w.s; if (s.phase !== 'live' || s.ball0.dead) return; const L = who === undefined ? R.legs : [R.legs[who]];
  if (k === 'yes') {
    const fresh = L.filter((l) => !l.on);
    if (fresh.length) { R.on = true; for (const l of fresh) { if (l.in) { l.in = false; l.v = 0; } l.from = l.to; l.to = 1 - l.to; l.on = true; l.dive = 0; l.since = s.t; l.again = l.home = l.back = false; } w.emit({ type: 'call', k: 'YES!', who: who ?? 0 }); }
    else { for (const l of L) l.again = true; w.emit({ type: 'call', k: 'TWO!', who: who ?? 0 }); }
  } else if (k === 'no') {
    for (const l of L) l.again = false;
    if (L.every((l) => l.on && !l.back && !l.home && (l.to === 0 ? -l.z : l.z) > 0 && Math.abs(l.z) > 1.5)) for (const l of L) { l.back = true; l.to = l.from; l.turn = 0.3; }
    w.emit({ type: 'call', k: 'NO!', who: who ?? 0 });
  }
}
export function dive(w, who) { const s = w.s; s.run.legs.forEach((l, i) => { if (who !== undefined && i !== who) return; if (l.on && l.v > 4 && !l.dive && Math.abs((l.to === 0 ? CR : -CR) - l.z) < 3.2) { l.dive = 0.001; w.emit({ type: 'slide', p: [i ? -1.3 : 1.1, 0.05, l.z] }); } }); }
export function stepRun(w) {
  const R = w.s.run; if (!R.on && !R.legs.some((l) => l.in)) return;
  for (const l of R.legs) {
    if (l.in) { const d = (l.to === 0 ? CR + 0.45 : -CR - 0.45) - l.z; l.v = l.dive ? Math.max(0, l.v - 5.5 * TICK) : Math.min(l.v, Math.sqrt(14 * Math.abs(d)) + 0.4); l.z += Math.sign(d) * Math.min(Math.abs(d), l.v * TICK); if (Math.abs(d) < 0.03 || l.v <= 0) { l.in = false; l.v = 0; } } // safe already: carries on over the line instead of stopping where the bat reached
    if (!l.on) continue; const goal = l.to === 0 ? CR + 0.45 : -CR - 0.45, d = goal - l.z, dir = Math.sign(d) || 1; l.dir = dir; if (l.turn > 0) { l.turn -= TICK; l.v = Math.max(0, l.v - 22 * TICK); continue; }
    if (l.dive) { l.dive += TICK; l.v = Math.max(0, l.v - 5.5 * TICK); } else l.v += clamp((l.again ? VR : Math.min(VR, Math.sqrt(2 * 7 * Math.abs(d)) + 0.4)) - l.v, -9 * TICK, AR * TICK); l.z += dir * Math.min(Math.abs(d), l.v * TICK);
    if (groundedAt(l, l.to)) { if (l.back) { l.back = false; l.on = false; l.in = true; } else l.home = true; }
  }
  const [a, b] = R.legs;
  if (a.home && b.home && a.to !== b.to) { R.n++; w.emit({ type: 'run', n: R.n }); for (const l of R.legs) { l.home = false; if (l.again) { l.from = l.to; l.to = 1 - l.to; l.turn = l.dive ? 1.1 : 0.32; l.dive = 0; l.again = false; l.since = w.s.t; } else { l.on = false; l.in = true; } } }
  R.on = R.legs.some((l) => l.on); R.again = R.legs.some((l) => l.again);
}
// Rough time for one more run from standing, and from a turn
export const runTimeOf = (rolling) => rolling ? 3.15 : 3.45;
