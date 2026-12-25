import { GROUND } from '../core/config.js';
// Field settings: [name, x (m, + = off side for a right-hander), z (m, - = towards the bowler's end)], all inside the 33 x 52 m rope.
export const FIELDS = {
  balanced: { name: 'Balanced', f: [['short third', 9, 25], ['deep point', 29.5, 8], ['cover', 18, -4], ['deep extra cover', 24.5, -27], ['long-off', 8, -46], ['long-on', -11, -43], ['deep midwicket', -28, -12], ['midwicket', -16, 1], ['deep square leg', -29, 13]] },
  attacking: { name: 'Attacking', f: [['first slip', 1.9, 21.5], ['second slip', 3.4, 21.0], ['gully', 7.5, 17], ['point', 20, 9], ['cover', 17, -4], ['mid-off', 8, -20], ['mid-on', -8, -20], ['short midwicket', -12, 1], ['square leg', -20, 11]] },
  spread: { name: 'Spread', f: [['deep point', 30, 8], ['deep extra cover', 25.5, -24], ['long-off', 9, -46], ['long-on', -14, -43], ['deep midwicket', -28, -12], ['deep square leg', -30, 11], ['fine leg', -17, 38], ['cover', 15, -4], ['midwicket', -14, 0]] },
  spin: { name: 'Spin', f: [['slip', 1.7, 14.6], ['deep point', 29, 7], ['cover', 17, -4], ['deep extra cover', 24.5, -27], ['long-off', 8, -46], ['long-on', -12, -43], ['midwicket', -16, 0], ['deep midwicket', -28, -11], ['deep square leg', -29, 12]] },
  legside: { name: 'Leg-side trap', f: [['point', 23, 8], ['cover', 20, -6], ['mid-off', 9, -24], ['long-on', -13, -43], ['deep midwicket', -28, -12], ['midwicket', -15, -1], ['deep square leg', -30, 10], ['short fine leg', -10, 20], ['fine leg', -17, 38]] },
  offside: { name: 'Off-side ring', f: [['slip', 1.9, 21.5], ['third man', 15, 39], ['point', 21, 9], ['deep point', 30, 6], ['cover', 17, -3], ['extra cover', 15, -13], ['long-off', 13, -43], ['mid-on', -9, -24], ['midwicket', -20, 0]] },
};
export const pickField = (sit, spin, rate) => sit.wickets != null && rate > 2.2 || sit.left <= 6 && rate > 1.5 ? 'spread' : spin ? 'spin' : rate < 0.9 ? 'attacking' : 'balanced';

const ang = (x, z) => Math.atan2(x, 9 - z), apart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
/** What a captain does about a gap that keeps costing fours: a man goes back to the rope on that line. `gaps` holds the direction of each four of the innings (0 straight, + off side). */
export function plug(f, gaps, most = 2) {
  const out = f.map((p) => p.slice()), rope = (x, z) => Math.hypot(x / GROUND.RX, z / GROUND.RZ); let left = gaps.slice(-8), n = 0;
  while (n < most) {
    let best = null, bn = 1; for (const a of left) { const k = left.filter((b) => apart(a, b) < 0.24).length; if (k > bn) { bn = k; best = a; } } if (best == null) break;
    const near = left.filter((b) => apart(best, b) < 0.24), a = near.reduce((q, b) => q + Math.atan2(Math.sin(b - best), Math.cos(b - best)), best * near.length) / near.length; left = left.filter((b) => !near.includes(b));
    if (out.some(([, x, z]) => rope(x, z) > 0.75 && apart(ang(x, z), a) < 0.13)) continue;
    let d = 10; while (d < 80 && rope(Math.sin(a) * (d + 0.5), 9 - Math.cos(a) * (d + 0.5)) < 0.9) d += 0.5; const X = Math.sin(a) * d, Z = 9 - Math.cos(a) * d;
    let man = out.findIndex(([name]) => /slip|gully/.test(name)); if (man < 0) { let bd = 1e9; out.forEach(([, x, z], i) => { const e = Math.hypot(x - X, z - Z); if (rope(x, z) < 0.75 && e < bd) { bd = e; man = i; } }); } if (man < 0) break;
    out[man] = ['sweeper', +X.toFixed(1), +Z.toFixed(1)]; n++;
  }
  return out;
}
