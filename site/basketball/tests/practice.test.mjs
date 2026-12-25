import { Practice } from '../systems/practice.js'; import { World } from '../sim/world.js';
const w = new World({ half: false }); w.addPlayer({ id: 0, z: -7 }); const b = w.addBall(); w.giveBall(0, b.id); const a = new Practice(0); let s = 0, m = 0, l = 0;
for (let i = 0; i < 3600; i++) { w.step({ 0: a.think(w) }); for (const e of w.events) { if (e.type === 'score') s++; if (e.type === 'miss') m++; if (e.type === 'lost') l++; } }
console.log('one minute alone: made', s, 'missed', m, 'lost', l); process.exit(s + m > 4 ? 0 : 1);
