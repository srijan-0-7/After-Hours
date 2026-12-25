// Where do clean, well-aimed overhead strokes end up? A player with chosen timing error on the overhead drill.
import { Session } from '../modes/session.js'; import { BIT } from '../core/base.js';
for (const [btn, name] of [[BIT.A, 'attack'], [BIT.B, 'touch'], [BIT.C, 'clear']]) for (const err of [0, 0.05, 0.09]) for (const az of [0.3, 0.7, 1]) {
  const S = new Session('practice', { sport: 'bad', seed: 9, names: ['a', 'b'], hands: [1, 1], assist: [0.6, 0], foot: [0.6, 0], endless: true, drill: { kind: 'over' } }), W = S.world, why = {}; let nm = {}, h = [], km = 0, c = 0;
  for (let i = 0; i < 60 * 60; i++) { const s = W.s, p = s.pl[0], I = W.canPlay(p) ? W.ideal(p, s.t) : null, cmd = { mx: 0, mz: 0, ax: (i % 7 - 3) / 5, az, sx: 0, b: 0, f: 1 };
    if (I) { cmd.mx = Math.max(-1, Math.min(1, (I.p[0] - p.x - 0.3) * 3)); cmd.mz = Math.max(-1, Math.min(1, (I.p[2] + 0.2 - p.z) * 3)); const at = I.t - W.S.lead + err; if (I.t - s.t < 0.75 && at > s.t + 1 / 60) cmd.b = btn; else if (at > s.t && at <= s.t + 1 / 60) cmd.f = (at - s.t) * 60; }
    W.step(S.pre({ 0: cmd })); for (const e of W.events) { if (e.type === 'hit' && e.id === 0) { nm[e.name] = (nm[e.name] || 0) + 1; h.push(e.p[1]); km += e.kmh; c++; } if (e.type === 'point') why[e.why] = (why[e.why] || 0) + 1; } S.post(W.events); S.told = null; }
  console.log(name, 'err', err, 'az', az, `struck ${S.s.struck}/${S.s.n} landed ${S.s.landed}`, JSON.stringify(nm), 'y', (h.reduce((a, b) => a + b, 0) / h.length).toFixed(2), Math.round(km / c) + 'km/h', JSON.stringify(why)); }
