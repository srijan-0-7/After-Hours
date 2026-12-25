// Every mode, played the way the page plays it: only this player's own commands are sent. The player must really control the bat or the ball.
import assert from 'node:assert/strict';
import { World } from '../sim/world.js';
import { Match, MODES, worldCfg } from '../modes/match.js';
import { batCmd, makeBat } from '../ai/batsman.js';
for (const id in MODES) for (const first of ['bat', 'bowl']) {
  const w = new World(worldCfg(id, { seed: 21, autoRun: true, assist: 0.6 })), m = new Match(w, id, { human: [true, false], names: ['You', 'Campus XI'], first, level: 0.5, step: 0 }), A = makeBat(0.7, 0.5); m.start(); let swings = 0, hits = 0, mine = 0, bowled = 0, balls = 0, held = 0; const roles = {};
  for (let i = 0; i < 60 * 60 * 9 && !m.done && balls < 40; i++) {
    const s = w.s, r = m.role(0), P = {}; roles[r] = 1; if (id !== 'duo') assert.notEqual(m.role(1), r, `${id}: two people have the same job`);
    if (r === 'striker') { s.batter.ai = null; P[0] = batCmd(w, A, m.sit()); } else if (r === 'bowler') { const c = { az: 0, b: 0, f: 1 }; if (m.s.picking && s.pt > 0.3) c.plan = { id: 'legbreak', len: 4, line: 0.1, swing: 1, arm: 1, effort: 0.5 }; held = s.phase === 'runup' ? s.pt > s.runT - 0.13 ? 0 : 1 : m.s.picking && s.pt > 0.4 ? 1 : 0; c.b = held; P[0] = c; }
    w.step(m.pre(P)); for (const e of w.events) { if (e.type === 'swing' && r === 'striker') swings++; if (e.type === 'bat' && r === 'striker') hits++; if (e.type === 'result') { balls++; if (r === 'striker') mine++; if (r === 'bowler' && e.ball.id === 'legbreak') bowled++; } } m.post(w.events);
  }
  if (roles.striker && mine > 3) assert.ok(swings > mine * 0.3 && hits > 0, `${id}: ${mine} balls faced, ${swings} swings, ${hits} contacts`); if (roles.bowler) assert.ok(bowled > 0, `${id}: the player's own ball was never bowled`); assert.ok(balls > 0, id);
  console.log(`  ok ${id.padEnd(9)} first to ${first.padEnd(4)}: ${mine} faced, ${swings} swings, ${hits} contacts, ${bowled} own balls bowled${m.done ? ', finished' : ''}`);
}
console.log('modes: all passed');
