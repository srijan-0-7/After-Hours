// Can each drill be returned? A steady player and the pro AI on the same feeds.
import { Session } from '../modes/session.js'; import { AI, profile } from '../sim/ai.js'; import { DRILLS } from '../modes/drills.js';
for (const sport of ['tt', 'bad']) for (const id of ['practice', 'target', 'smash', 'survival']) for (const k of id === 'practice' ? Object.keys(DRILLS[sport]) : ['-']) for (const lv of ['intermediate', 'professional']) {
  const S = new Session(id, { sport, seed: 5, names: ['a', 'b'], hands: [1, 1], assist: [0.6, 0], foot: [0.6, 0], endless: id === 'practice', drill: id === 'practice' ? { kind: k } : undefined }), a = new AI(0, profile(lv), 3), why = {}; let i = 0;
  for (; i < 60 * 70 && !S.done; i++) { S.world.step(S.pre({ 0: a.cmd(S.world) })); S.post(S.world.events); for (const e of S.world.events) { if (e.type === 'swing' && e.air) why['air ' + e.why] = (why['air ' + e.why] || 0) + 1; if (e.type === 'point') { const q = e.why + (e.shots ?? ''); why[q] = (why[q] || 0) + 1; } } S.told = null; }
  const s = S.s; console.log(sport, id, k, lv, `n ${s.n} struck ${s.struck} landed ${s.landed} ret ${s.returns} hits ${s.hits} pts ${s.points}`, JSON.stringify(why)); }
