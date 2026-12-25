// Builds the World, the rules and any computer players for one match.
import { ASSISTS } from '../site/basketball/core/config.js';
import { BasketballAI } from '../site/basketball/ai/ai.js';
import { createMode, ready } from '../site/basketball/modes/index.js';

if (!(await ready)) throw new Error('modes/duo.js could not be loaded');

export function buildMode(id, opts, seed, World) {
  // a lob can only be finished by a player who gets above the ring, so the lab always uses the higher jump
  const world = new World({ preset: id === 'ooplab' || id === 'rush' ? 'arcade' : opts.preset, assist: ASSISTS[opts.assist], seed });
  if (id === 'rivalry') opts.players.forEach((p, i) => world.addPlayer({ ...p, team: i, x: i ? 1 : -1, z: -5 }));
  const mode = createMode(id, world, id === 'rivalry' ? { ...opts, title: 'CAMPUS RIVALRY · FINAL' } : opts); mode.start();
  const ais = (mode.bots || []).map((b) => new BasketballAI(b.profile, b.pid, { seed }));
  return { world, mode, winner: () => (id === 'twovtwo' ? -2 : typeof mode.winner === 'function' ? mode.winner() : mode.s.winner), think: ais.length ? (cmds) => { const info = mode.info(); for (const a of ais) cmds[a.pid] = a.think(world, info); } : null };
}
