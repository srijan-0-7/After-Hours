// Every duo mode played to the end by scripted players, through commands only. node tests/duo.test.mjs [name]
import assert from 'node:assert/strict';
import { Worker, isMainThread, workerData, parentPort } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { World } from '../sim/world.js';
import { BTN, HOOPS } from '../core/config.js';
import { compare, createDuo, trickScore } from '../modes/duo.js';
import { createMode, has, ready } from '../modes/index.js';
import { BasketballAI } from '../ai/ai.js';
import { ACT, aim, bankAim, chase, go, idle, rimAim, shoot, shootFrom, still } from './bots.mjs';

const H = HOOPS[0];
function play(id, opts, brain, max = 420) {
  const w = new World({ seed: 5, preset: opts.preset }), m = createDuo(id, w, opts), out = [], ev = []; m.start(); const c = {};
  for (let i = 0; i < 60 * max && !m.done; i++) { for (const p of w.s.players) c[p.id] = idle(p); brain(w, m, c, i); m.pre(c); w.step(c); const before = w.s.tick; ev.push(...w.events); m.post(w.events); out.push(...m.out); assert.equal(before, w.s.tick); if (i % 50 === 0) { JSON.stringify(m.s); for (const p of m.ids) { m.hud(p); m.scene(p); } } }
  assert.ok(m.done, id + ' did not finish'); assert.deepEqual(JSON.parse(JSON.stringify(m.s)), JSON.parse(JSON.stringify(structuredClone(m.s)))); return { w, m, out, ev, r: [m.result(m.ids[0]), m.result(m.ids[1])] };
}
const spots = [[0, -5.4], [3, -7], [-3, -7], [2, -9], [-4, -9], [5, -8], [0, -8], [-6, -7]];
const horseBrain = (miss) => (w, m, c) => { const s = m.s, p = w.player(m.turn); if (s.phase === 'set') { const q = spots[s.used.length % 8]; c[p.id] = shootFrom(p, q[0], q[1], { bank: Math.abs(q[0]) > 2.5 }); } else if (s.phase === 'match') c[p.id] = shootFrom(p, s.sig.x, s.sig.z, { bank: s.sig.board, miss: miss(m) }); };

const T = {
  horse() {
    const { m, r, out } = play('horse', {}, horseBrain((m) => m.s.sets[0] % 3 !== 0)); assert.deepEqual(m.s.letters, [0, 5]); assert.equal(m.s.winner, 0); assert.equal(r[0].tone, 'win'); assert.equal(r[1].tone, 'loss'); assert.ok(m.s.copies[1] >= 1); assert.equal(out.filter((e) => e.type === 'countdown').map((e) => e.n).join(''), '321'); assert.equal(out.filter((e) => e.type === 'violation').length, 5); assert.equal(out.at(-1).type, 'buzzer');
    // a made shot from the wrong place or without the glass does not count
    const g = { x: 3, z: -7, fam: 'jump', variant: '', air: true, dir: null, move: '', board: true, floor: 0 }, a = { x: 3.2, z: -7.1, type: 'jumper', air: true, run: 0, vx: 0, vz: 0, moves: '', board: 1, floor: 0, dist: 6 };
    assert.equal(compare(g, a), ''); assert.match(compare(g, { ...a, x: 1 }), /SPOT/); assert.match(compare(g, { ...a, board: 0 }), /BACKBOARD/); assert.match(compare(g, { ...a, air: false }), /FLOOR/); assert.match(compare({ ...g, move: 'cross' }, a), /CROSSOVER/); assert.match(compare({ ...g, dir: 0 }, a), /APPROACH/); assert.equal(compare({ ...g, dir: 0.2 }, { ...a, run: 3, vx: -1.5, vz: -2.6 }), '');
    return `letters ${m.s.letters} copies ${m.s.copies}`;
  },
  horseGhost() {
    let seen = 0, moved = new Set(); const w = new World({}), m = createDuo('horse', w, {}); m.start(); const b = horseBrain(() => false);
    for (let i = 0; i < 1200; i++) { const c = {}; for (const p of w.s.players) c[p.id] = idle(p); b(w, m, c); m.pre(c); w.step(c); m.post(w.events); const s = m.scene(0); if (m.s.phase === 'match' && s && s.ghost) { seen++; moved.add(s.ghost.hr[1].toFixed(2)); assert.ok(s.path.length > 8 && s.markers.length === 1 && s.ghost.look === 'you'); } }
    assert.ok(seen > 60 && moved.size > 15, 'ghost does not move'); const L = m.s.ghost || m.s.used; assert.ok(L); return `${seen} ghost ticks, ${moved.size} hand heights`;
  },
  horseLocal() { // one input device plays both seats
    const { m } = play('horse', { local: true, players: [{ id: 0, name: 'A' }, { id: 1, name: 'B' }] }, (w, m, c) => { const t = m.turn; horseBrain((m) => m.s.turn === 0)(w, m, c); const mine = c[t]; for (const k in c) delete c[k]; c[0] = mine; }); assert.equal(m.s.winner, m.s.letters[0] === 5 ? 1 : 0); assert.ok(m.s.sets[0] + m.s.sets[1] >= 5); return `letters ${m.s.letters}`;
  },
  horseActions() { const w = new World({}), m = createDuo('horse', w, {}); m.start(); for (let i = 0; i < 200; i++) { w.step({}); m.post(w.events); } const c = m.s.clock; assert.equal(m.action(1, 'timeout'), false); assert.equal(m.action(0, 'timeout'), true); assert.ok(m.s.clock > c + 29); assert.equal(m.action(0, 'timeout'), false); assert.equal(m.action(0, 'skip'), true); assert.equal(m.s.next.i, 1); return 'ok'; },
  duel3() {
    const brain = (w, m, c) => { for (const i of [0, 1]) { const L = m.s.lanes[i], p = m.P(i), [x, z] = m.spot(i, Math.min(4, L.rack)); c[p.id] = shootFrom(p, x, z, { hoop: HOOPS[L.hoop], eps: 0.4, miss: i === 1 && L.idx % 2 === 0 }); } };
    const { m, r } = play('duel3', {}, brain); assert.deepEqual(m.s.sets, [2, 0]); assert.equal(m.s.winner, 0); assert.ok(m.s.best[0] >= 26, 'best ' + m.s.best); assert.ok(m.s.best[1] < m.s.best[0]); const rec = m.records(); assert.equal(rec[0].value, m.s.best[0]); return `rounds ${m.s.sets} best ${m.s.best} of 30, made ${m.s.made}/${m.s.shots}`;
  },
  duel3Sudden() { // equal scores all the way, then one ball decides
    const { m } = play('duel3', { local: true, rounds: 1, seconds: 20 }, (w, m, c) => { const i = m.s.turn, L = m.s.lanes[i], p = m.P(i), [x, z] = m.spot(i, Math.min(4, L.rack)); for (const k in c) delete c[k]; const miss = m.s.sudden ? i === 0 : L.dots.length > 1; c[p.id] = shootFrom(p, x, z, { eps: 0.4, miss }); }); assert.equal(m.s.sets[1], 1); assert.equal(m.s.winner, 1); assert.deepEqual(m.s.total, [2, 2]); return `total ${m.s.total} then sudden death`;
  },
  knockout() {
    const brain = (w, m, c) => { const s = m.s; for (const i of [0, 1]) { const p = m.P(i), b = w.ball(s.balls[i]); if (s.phase !== 'play') continue; const bad = s.wins[0] < 2 ? i === 1 : i === 0; if (p.ball < 0) c[p.id] = b.st === 'shot' && b.v[1] > 0 ? idle(p) : chase(p, b); else if (s.first[i]) { if (p.shot || i === s.front || s.shot[s.front]) c[p.id] = shootFrom(p, i ? 0.7 : -0.7, -7.9, { miss: bad }); else c[p.id] = go(p, i ? 0.7 : -0.7, -7.2, rimAim(p)); } else c[p.id] = bad && s.wins[0] < 2 ? go(p, 0, -6, rimAim(p)) : shootFrom(p, clampX(p.x), -10.2, {}); } };
    const clampX = (x) => Math.max(-1.6, Math.min(1.6, x)); const { m, ev } = play('knockout', {}, brain); assert.equal(Math.max(...m.s.wins), 3); assert.equal(m.s.winner, m.s.wins[0] === 3 ? 0 : 1); assert.ok(!ev.some((e) => e.type === 'pass')); return `wins ${m.s.wins} rounds ${m.s.round}`;
  },
  knockoutOrder() { const w = new World({}), m = createDuo('knockout', w, {}); m.start(); for (let i = 0; i < 400; i++) { const c = { 0: idle(m.P(0)), 1: shoot(m.P(1), rimAim(m.P(1))) }; m.pre(c); w.step(c); m.post(w.events); } assert.equal(m.s.shots[1], 0, 'second player shot before the first'); return 'second in line is locked'; },
  trick() {
    let declared = false; const { m, r } = play('trick', {}, (w, m, c) => { const s = m.s, p = w.player(m.turn), i = s.turn, k = s.n >> 1; if (s.phase === 'prep') { if (i === 0 && !s.declared.length) { assert.equal(m.action(p.id, 'declare', ['bank']), true); declared = true; } assert.equal(m.action(1 - p.id, 'skip'), false); m.action(p.id, 'skip'); } if (s.phase === 'play') { const q = i === 0 ? [[3, -7], [-4, -7.5], [4.4, -8.5]][k] || [3, -8] : [0, -6]; c[p.id] = shootFrom(p, q[0], q[1], { bank: i === 0 }); } });
    assert.ok(declared); assert.equal(m.s.winner, 0); assert.ok(m.s.best.replay.path.length > 8 && m.s.best.replay.poses.length > 4); assert.ok(r[0].best.text.includes('Bank')); assert.ok(m.s.pts[0] > m.s.pts[1]); assert.ok(m.records().length === 2);
    const a = { type: 'jumper', x: 0, z: -7, dist: 5.4, board: 0, rim: 0, floor: 0, run: 0, moves: '', behind: false, swish: true }; assert.equal(trickScore(a).points, trickScore({ ...a, rim: 9, swish: true }).points); assert.equal(trickScore(a, ['bank']).points, 0); assert.ok(trickScore({ ...a, type: 'throw', floor: 1 }).points >= trickScore(a).points + 40); assert.equal(trickScore({ ...a, moves: 'crossL' }).points, trickScore({ ...a, moves: 'spinR' }).points);
    return `points ${m.s.pts} best "${m.s.best.text}" ${m.s.best.points}`;
  },
  bounceShot() { // a floor-bounce shot is really possible, and is measured as one
    let hit = null; for (let z = -8.5; z > -11 && !hit; z -= 0.25) for (let pitch = -1.3; pitch < -0.5 && !hit; pitch += 0.02) { const w = new World({}), m = createDuo('trick', w, {}); m.start(); m.phase('play'); m.s.clock = 20; w.place(0, 0, z, 0); w.giveBall(0, m.s.ball); for (let i = 0; i < 150; i++) { const p = w.player(0), c = { 0: { ...idle(p), yaw: 0, pitch, b: BTN.SPRINT, a: i === 5 ? ACT.PASS : 0 } }; m.pre(c); w.step(c); m.post(w.events); } if (m.s.last && m.s.last.points) hit = { z, pitch, last: m.s.last, best: m.s.best }; }
    assert.ok(hit, 'no floor-bounce make found'); assert.ok(hit.last.parts.some((q) => q[0] === 'Floor Bounce')); return `z ${hit.z} pitch ${hit.pitch.toFixed(2)}: ${hit.best.text} · ${hit.last.points}`;
  },
  rush() {
    const order = ['passes', 'bounce', 'bank', 'givego', 'threes', 'swap', 'oop']; let st = { f: 0 };
    const { m, r } = play('rush', { order, seconds: 90 }, (w, m, c) => rushBrain(w, m, c, st)); const h = m.s.hits; assert.ok(h.length >= 5, 'objectives ' + h); assert.deepEqual(h.slice(0, 5), order.slice(0, 5)); assert.ok(m.s.score >= 850 && m.s.bestCombo >= 2); assert.ok(m.s.made[0] && m.s.made[1]); assert.equal(m.records()[0].value, m.s.score); assert.equal(r[0].score, r[1].score); return `score ${m.s.score} combo x${m.s.bestCombo}: ${h.join(' ')}`;
  },
  rushSolo() { // one player alone never completes anything
    const { m } = play('rush', { seconds: 40, order: ['threes', 'bank'] }, (w, m, c) => { const p = m.P(0), b = w.ball(m.s.ball); c[0] = p.ball >= 0 ? shootFrom(p, 0, -5.2) : chase(p, b); }); assert.ok(m.s.made[0] >= 2); assert.equal(m.s.hits.length, 0); assert.equal(m.records().length, 0); return `${m.s.made[0]} solo makes, 0 objectives`;
  },
  ooplab() {
    let th = 0;
    const { m, ev } = play('ooplab', { preset: 'arcade' }, (w, m, c) => { const s = m.s; if (s.phase !== 'play') return; const a = m.P(s.turn), f = m.P(1 - s.turn), b = w.ball(s.ball), d = Math.hypot(f.x - H.x, f.z - H.z); c[a.id] = { ...idle(a), ...aim(a, H.x, 3, H.z) }; if (!s.thrown && s.t > 1.6 && a.ball >= 0) c[a.id].a = ACT.PASS;
th = s.thrown ? th + 1 : 0; c[f.id] = th < 46 ? go(f, H.x, H.z + 1.6, rimAim(f), false, 0.1) : { ...idle(f), ...rimAim(f), mz: d > 0.5 && f.grounded ? 1 : 0, b: BTN.SPRINT | (d < 1.4 || !f.grounded ? BTN.JUMP | BTN.SHOOT : 0) }; });
    const made = m.s.dots.filter((d) => d === 'made').length; assert.equal(m.s.dots.length, 10); assert.ok(made >= 5, 'finished ' + m.s.dots); assert.equal(made, m.s.oops[0] + m.s.oops[1]); assert.ok(m.s.oops[0] && m.s.oops[1]); assert.ok(ev.filter((e) => e.type === 'score' && e.oop).length >= made); return `${made}/10 finished, dunks ${m.s.dunks}, score ${m.s.score}`;
  },
  twovtwo() {
    const w = new World({ seed: 9 }), m = createMode('twovtwo', w, { target: 3, winBy2: false, players: [{ id: 0, name: 'Asha' }, { id: 1, name: 'Rohan' }], rivals: ['fresher', 'shooter'] }); m.start(); assert.deepEqual(w.s.players.map((p) => p.team), [0, 0, 1, 1]); assert.equal(m.bots.length, 2);
    const ais = [...m.bots, { pid: 0, profile: 'captain' }, { pid: 1, profile: 'captain' }].map((b) => new BasketballAI(b.profile, b.pid, { seed: 4 })); let i = 0; for (; i < 60 * 600 && !m.done; i++) { const c = {}; for (const a of ais) c[a.pid] = a.think(w, m.info()); m.pre(c); w.step(c); m.post(w.events); } assert.ok(m.done); const h = m.hud(1); assert.equal(Math.max(h.you, h.rival), 3); assert.equal(m.result(0).tone, m.result(1).tone); return `${h.you}-${h.rival} after ${(i / 60).toFixed(0)} s`;
  },
};
function rushBrain(w, m, c, st) {
  const s = m.s, b = w.ball(s.ball), k = s.cur, P = [m.P(0), m.P(1)], hi = P.findIndex((p) => p.ball >= 0); if (s.phase !== 'play') return; const home = k === 'threes' ? [[-1.6, -5.2], [1.6, -5.2]] : k === 'swap' ? (s.crossed[0] && s.crossed[1] ? [[P[0].x, -8], [P[1].x, -8]] : s.side.map((q, i) => [-q * 2.2, i ? -7 : -8.8])) : [[-2.4, -8], [2.4, -8]];
  if (hi < 0) { const t = P.map((p) => Math.hypot(p.x - b.p[0], p.z - b.p[2])), n = b.st === 'pass' ? -1 : t[0] < t[1] ? 0 : 1; for (const i of [0, 1]) c[i] = i === n ? chase(P[i], b) : go(P[i], ...home[i], b.st === 'pass' ? aim(P[i], b.p[0], b.p[1], b.p[2]) : null); if (b.st === 'pass') for (const i of [0, 1]) c[i] = { ...idle(P[i]), ...aim(P[i], b.p[0], b.p[1], b.p[2]) }; return; }
  const p = P[hi], q = P[1 - hi], L = s.chain[s.chain.length - 1], toMe = L && L.to === hi, A = aim(p, q.x, q.y + 1.3, q.z); c[q.id] = go(q, ...home[1 - hi], aim(q, p.x, 1.4, p.z)); const pass = (bits = 0) => { c[p.id] = { ...idle(p), ...A, b: bits }; const ok = still(q) && still(p); st.f = ok ? st.f + 1 : 0; if (ok && st.f > 12) { st.f = 0; c[p.id].a = ACT.PASS; } };
  if (p.shot) { c[p.id] = shoot(p, k === 'bank' ? bankAim(p) : rimAim(p)); return; }
  const fire = () => { const h = home[hi]; c[p.id] = shootFrom(p, h[0], h[1], { bank: k === 'bank', eps: k === 'swap' ? 0.8 : 1.2 }); };
  if (k === 'passes') pass(); else if (k === 'bounce') toMe && L.kind === 'bounce' ? fire() : pass(BTN.STANCE); else if (k === 'bank') toMe ? fire() : pass(); else if (k === 'givego') { const o = s.chain[s.chain.length - 2]; toMe && o && o.from === hi ? fire() : pass(); } else if (k === 'threes') s.last === hi ? pass() : fire(); else if (k === 'swap') s.crossed[0] && s.crossed[1] ? fire() : c[p.id] = go(p, ...home[hi], rimAim(p)); else { pass(BTN.LOB); }
}

const run = (n) => { const t = performance.now(); try { return { n, ok: true, text: T[n](), ms: performance.now() - t }; } catch (e) { return { n, ok: false, text: e.stack, ms: performance.now() - t }; } };
assert.ok(await ready); for (const id of ['rivalry', 'horse', 'duel3', 'knockout', 'trick', 'rush', 'ooplab', 'twovtwo']) assert.ok(has(id), id);
if (!isMainThread) parentPort.postMessage(run(workerData)); else {
  const names = process.argv[2] ? [process.argv[2]] : Object.keys(T), t = performance.now(); let bad = 0;
  await Promise.all(names.map((n) => new Promise((ok) => { const w = new Worker(fileURLToPath(import.meta.url), { workerData: n }); w.on('message', (r) => { if (!r.ok) bad++; console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.n} (${(r.ms / 1000).toFixed(1)} s) ${r.text}`); }); w.on('error', (e) => { bad++; console.log('FAIL', n, e); ok(); }); w.on('exit', ok); })));
  console.log(`${names.length - bad}/${names.length} passed in ${((performance.now() - t) / 1000).toFixed(1)} s`); process.exit(bad ? 1 : 0);
}
