// AI and solo-mode validation. `node site/basketball/tests/ai.test.mjs [matches per pair]`  Exits non-zero on failure.
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { cpus } from 'node:os';
import { World } from '../sim/world.js';
import { ACT, BTN, DT, HOOPS, shotValue } from '../core/config.js';
import { BasketballAI } from '../ai/ai.js';
import { bodyFor, LADDER } from '../ai/profiles.js';
import { createMode } from '../modes/index.js';
import { RACKS, slotPos, SPOTS, SCENARIOS } from '../modes/solo.js';
import { FIVE } from '../modes/midnight.js';
import { statOf } from '../modes/base.js';
const h = HOOPS[0];

// ---- one full AI-v-AI game with an independent referee ---------------------------------
function play(a, b, seed) {
  const w = new World({ seed }), m = createMode('onevone', w, { first: seed % 2 }); w.addPlayer({ id: 0, team: 0, ...bodyFor(a) }); w.addPlayer({ id: 1, team: 1, ...bodyFor(b) }); m.start();
  const A = [new BasketballAI(a, 0, { seed }), new BasketballAI(b, 1, { seed: seed + 99 })], cm = {}, o = { a, b, bad: [], stuck: 0, poss: [], viol: {}, turn: 0, speed: 0, probs: 0 }, yaw = w.s.players.map((p) => p.yaw);
  let t = 0, still = 0, hold = -1, start = 0, wasLive = false;
  A.forEach((x) => { x.log = () => { for (let i = 0; i < x.nopt; i++) { const q = x.opts[i]; if (Math.abs(q.ps + q.pt + q.pr + q.pd - 1) > 1e-9 || Math.min(q.ps, q.pt, q.pr) < 0 || q.pd < -1e-9) o.probs++; } }; });
  for (; t < 60 * 60 * 25 && !m.done; t++) {
    for (const i of [0, 1]) { const c = A[i].think(w, m.info(i)), d = c.yaw - yaw[i]; cm[i] = c; if (wasLive && Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) / DT > A[i].profile.turn + 0.01) o.turn++; yaw[i] = c.yaw; }
    m.pre(cm); w.step(cm); const s0 = m.s.score.slice(), live0 = m.s.phase === 'live', p0 = m.s.poss; m.post(w.events); const live = m.s.phase === 'live'; wasLive = live;
    const B = w.s.balls[0], hd = B.owner >= 0 ? w.player(B.owner) : null; const [P, Q] = w.s.players, touch = Math.hypot(P.x - Q.x, P.z - Q.z) < 0.75; for (const p of w.s.players) if (p.grounded && !p.dk && !touch && Math.hypot(p.vx, p.vz) > 6.7 * p.speedK + 0.9) o.speed++; // a shove may add speed, legs may not
    if (live && hd && m.s.poss !== hd.team) o.bad.push('holder is not the side in possession @' + t);
    if (live0 && live && p0 !== m.s.poss) { if (!hd) o.bad.push('possession moved with nobody holding the ball @' + t); else if (!m.s.mustClear && shotValue(hd.x, hd.z) !== 3) o.bad.push('no clear demanded @' + t); }
    if (m.s.score[0] !== s0[0] || m.s.score[1] !== s0[1]) { const e = w.events.find((q) => q.type === 'score'), v = e && !e.loose && shotValue(e.x, e.z) === 3 ? 2 : 1; if (!e || m.s.score[0] + m.s.score[1] - s0[0] - s0[1] !== v || !e.loose && m.s.score[w.player(e.player).team] === s0[w.player(e.player).team]) o.bad.push('score without a matching basket @' + t); }
    still = B.owner < 0 && live0 ? still + 1 : 0; if (still > 60 * 8) { o.stuck++; still = 0; }
    if (live) { if (hold !== m.s.poss) { if (hold >= 0) o.poss.push((t - start) * DT); hold = m.s.poss; start = t; } } else if (hold >= 0) { o.poss.push((t - start) * DT); hold = -1; }
    for (const e of m.out) if (e.type === 'violation') o.viol[e.text] = (o.viol[e.text] || 0) + 1;
  }
  o.t = t; o.win = m.s.winner; o.st = [statOf(m.s.stats, 0), statOf(m.s.stats, 1)]; const S = m.s.score, hi = Math.max(...S), lo = Math.min(...S); if (m.done && (hi < 11 || hi - lo < 2)) o.bad.push('ended early ' + S); for (const i of [0, 1]) if (o.st[i].pts !== S[i]) o.bad.push('points do not add up ' + o.st[i].pts + ' vs ' + S[i]); return o;
}

async function main() {
  let fail = 0; const ok = (n, c, d = '') => { if (!c) fail++; console.log((c ? '  ok   ' : '  FAIL ') + n + (d !== '' ? '  [' + d + ']' : '')); };
  const N = Math.max(1, +process.argv[2] || 2), jobs = [], T0 = performance.now(); for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) for (let s = 0; s < N; s++) { const x = [LADDER[i], LADDER[j]]; if (!(s % 2)) x.reverse(); jobs.push([...x, 500 + s * 31 + i * 8 + j]); } for (let s = 0; s < 20; s++) jobs.push(s % 2 ? ['legend', 'fresher', 900 + s] : ['fresher', 'legend', 900 + s]);
  const K = Math.max(2, Math.min(12, cpus().length - 2)), res = []; let ms = 0; const ladder = Promise.all(Array.from({ length: K }, (_, k) => new Promise((yes, no) => { const wk = new Worker(new URL(import.meta.url), { workerData: jobs.filter((_, i) => i % K === k) }); wk.on('message', (m) => { res.push(...m.r); ms += m.ms; }); wk.on('error', no); wk.on('exit', yes); })));
  await solo(ok); await ladder;

  const P = {}, poss = [], viol = {}; let ticks = 0, up = 0, far = 0;
  for (const r of res) {
    ticks += r.t; poss.push(...r.poss); for (const k in r.viol) viol[k] = (viol[k] || 0) + r.viol[k]; [r.a, r.b].forEach((n, i) => { const o = (P[n] = P[n] || { g: 0, w: 0 }); o.g++; if (r.win === i) o.w++; for (const k in r.st[i]) o[k] = (o[k] || 0) + r.st[i][k]; });
    const d = LADDER.indexOf(r.a) - LADDER.indexOf(r.b); if (Math.abs(d) >= 3) { far++; if (r.win === (d > 0 ? 0 : 1)) up++; }
  }
  console.log('\nLADDER  ' + res.length + ' matches\n  profile        won     FG%   3P%   FGA  OREB  DREB   BLK   STL    TO  dunks');
  for (const n of LADDER) { const o = P[n], g = (k) => (o[k] / o.g).toFixed(1).padStart(5); console.log('  ' + n.padEnd(13), (o.w + '/' + o.g).padStart(5), (o.fgm / o.fga * 100).toFixed(0).padStart(6), (o.tpa ? (o.tpm / o.tpa * 100).toFixed(0) : '-').padStart(5), g('fga'), g('oreb'), g('dreb'), g('blk'), g('stl'), g('to'), g('dunks')); }
  const avg = poss.reduce((x, y) => x + y, 0) / poss.length, bad = res.flatMap((r) => r.bad), lf = res.filter((r) => [r.a, r.b].includes('legend') && [r.a, r.b].includes('fresher')), lw = lf.filter((r) => [r.a, r.b][r.win] === 'legend').length, sum = (k) => LADDER.reduce((x, n) => x + P[n][k], 0), fg = sum('fgm') / sum('fga'), rate = ticks / (ms / 1000);
  console.log('  possession ' + avg.toFixed(1) + ' s, game ' + (ticks / 3600 / res.length).toFixed(1) + ' min, whistles ' + JSON.stringify(viol) + ', ' + Math.round(rate) + ' ticks/s per core');
  ok('every match finishes', res.length === jobs.length && res.every((r) => r.win >= 0), res.filter((r) => r.win >= 0).length + '/' + jobs.length); ok('no invalid possession or score transition', !bad.length, bad.slice(0, 3).join('; ') || 0); ok('no stuck ball', res.every((r) => !r.stuck));
  ok('outcome probabilities sum to one', res.every((r) => !r.probs)); ok('turn rate stays human', res.every((r) => !r.turn)); ok('nobody outruns their body', res.every((r) => !r.speed), res.reduce((x, r) => x + r.speed, 0));
  ok('overall FG% is believable', fg > 0.38 && fg < 0.62, (fg * 100).toFixed(1) + '%'); ok('every profile between 25% and 72%', LADDER.every((n) => P[n].fgm / P[n].fga > 0.25 && P[n].fgm / P[n].fga < 0.72)); ok('possession lasts 4-12 s', avg >= 4 && avg <= 12, avg.toFixed(1));
  ok('legend beats fresher 85%+', lw / lf.length >= 0.85, lw + '/' + lf.length); ok('three or more rungs apart: the higher one wins 75%+', up / far >= 0.75, up + '/' + far); ok('at least 10x real time per core', rate > 600);
  console.log((fail ? '\n' + fail + ' FAILED' : '\nall passed') + ' in ' + ((performance.now() - T0) / 1000).toFixed(1) + ' s'); process.exit(fail ? 1 : 0);
}

// ---- scripted player ---------------------------------------------------------------------
const face = (p, x = h.x, y = h.y, z = h.z) => ({ yaw: Math.atan2(-(x - p.x), -(z - p.z)), pitch: Math.atan2(y - p.y - p.eye, Math.hypot(x - p.x, z - p.z)) });
/** Patient human with a chosen timing error: idle, walk(x, z) or shoot from here. */
function hand(w, pid = 0) {
  const c = { mx: 0, mz: 0, yaw: 0, pitch: 0, b: 0, a: 0 }, p = () => w.player(pid);
  const look = (bank) => { const q = p(); if (!bank) return face(q); const a = Math.abs(q.z - h.board), g = Math.abs(h.z - h.board); return face(q, h.x + (q.x - h.x) * (g / (g + a * 0.8)), 3.45, h.board); };
  return { c, idle() { c.mx = c.mz = c.b = c.a = 0; return Object.assign(c, look()); },
    walk(x, z, b = 0) { const q = p(), dx = x - q.x, dz = z - q.z, d = Math.hypot(dx, dz), k = Math.min(1, d / 0.6) / (d || 1); Object.assign(c, look()); c.b = b; c.a = 0; const s = Math.sin(c.yaw), e = Math.cos(c.yaw); c.mx = (dx * e - dz * s) * k; c.mz = (-dx * s - dz * e) * k; return d; },
    shoot(err = 0, bank = false) { const q = p(); c.mx = c.mz = c.a = 0; Object.assign(c, look(bank)); c.b = q.shot ? (q.shot.t + DT < q.shot.T + err ? BTN.SHOOT : 0) : q.pb & BTN.SHOOT ? 0 : BTN.SHOOT; return c; } };
}
function drive(m, w, f, max = 60 * 240) { const ev = [], out = []; for (let t = 0; t < max && !m.done; t++) { const c = f(t); m.pre(c); w.step(c); ev.push(...w.events); m.post(w.events); out.push(...m.out); m.hud(0); } return { ev, out }; }
const still = (p) => Math.hypot(p.vx, p.vz) < 0.4, deg = (a, r) => [Math.sin(a / 57.29578) * r, h.z + Math.cos(a / 57.29578) * r], STAND = [[-6.88, h.z + 0.35], deg(-46, 7.05), deg(0, 7.05), deg(46, 7.05), [6.88, h.z + 0.35]];

async function solo(ok) {
  console.log('SOLO MODES');
  const rackBot = (w, m, err, cut) => { const H = hand(w); let wait = 0; return () => { const s = m.s, p = w.player(0); if (cut) cut(p, s); if (s.phase !== 'live') return { 0: H.idle() }; if (p.shot) return { 0: H.shoot(err) }; if (p.ball < 0) { wait = 0; if (s.k > 4) return { 0: H.idle() }; const [x, z] = slotPos(RACKS[s.k], Math.min(4, s.i)); H.walk(x, z); return { 0: H.c }; } const q = s.pend[p.ball]; if (H.walk(...STAND[q ? q.k : s.k]) < 0.12 || wait++ > 50) return { 0: H.shoot(err) }; return { 0: H.c }; }; };
  for (const [name, err] of [['perfect', 0], ['late', 0.2]]) {
    const w = new World({ seed: 3 }), m = createMode('shootout', w, { player: { name: 'T' } }); m.start(); const skin = {}, f = rackBot(w, m, err), r = drive(m, w, () => { for (const b of w.s.balls) skin[b.id] = b.skin; return f(); }); let own = 0, foot = 0;
    for (const e of r.ev) if (e.type === 'score') { if (shotValue(e.x, e.z) === 3) own += skin[e.ball] === 'money' ? 2 : 1; else foot++; }
    ok('shootout, ' + name + ' release: ends, score equals the balls that dropped', m.done && own === m.s.score && m.s.score <= 30 && (err ? m.s.score < 12 : m.s.score >= 20), m.s.score + '/30, ' + r.ev.filter((e) => e.type === 'release').length + ' shots, ' + foot + ' on the line, ' + m.s.clock.toFixed(1) + ' s left, fastest rack ' + m.result(0).stats[2].value);
  }
  { const w = new World({ seed: 3 }), m = createMode('shootout', w, {}); m.start(); let cut = false; const r = drive(m, w, rackBot(w, m, 0, (p, s) => { if (s.phase === 'live' && !cut && p.shot && p.shot.t > p.shot.T - 0.05) { s.clock = 0.12; cut = true; } })); ok('shootout: released before the horn, dropped after it, counts', m.done && r.ev.filter((e) => e.type === 'release').length === 1 && m.s.clock === 0 && m.s.score === 1, 'score ' + m.s.score); }
  for (const elim of [false, true]) {
    const w = new World({ seed: 5 }), m = createMode('around', w, { elimination: elim }); m.start(); const H = hand(w); let wait = 0; drive(m, w, () => { const s = m.s, p = w.player(0), S = SPOTS[Math.min(s.k, 10)]; if (s.phase !== 'live') return { 0: H.idle() }; if (p.shot) return { 0: H.shoot(elim && s.k === 3 ? 0.3 : 0) }; const d = H.walk(S[0], S[1]); if (p.ball < 0) wait = 0; else if (d < 0.2 && still(p) || wait++ > 400) H.shoot(); return { 0: H.c }; });
    ok('around the world, ' + (elim ? 'elimination ends after the second chance' : 'casual reaches half court'), m.done && (elim ? m.s.k === 3 && m.s.tries[3] === 2 : m.s.k === 11), 'spot ' + m.s.k + ', tries ' + m.s.tries.join('') + ', ' + m.s.time.toFixed(0) + ' s');
  }
  { // sweep the start of one shot across the horn
    const inn = [0, 0], out = [0, 0]; let near = 99, bad = 0; for (let k = 36; k <= 60; k++) { const w = new World({ seed: 1 }), m = createMode('buzzer', w, { scenario: 'down2', seed: 7 }); m.start(); const H = hand(w); let live = 0, end = 0, rel = -1; drive(m, w, () => { if (m.s.phase === 'live') { live++; if (m.s.round === 1) end = m.s.end; } return { 0: live >= 240 - k && w.player(0).ball >= 0 ? H.shoot() : H.idle() }; }, 1500).ev.forEach((e) => { if (e.type === 'release' && rel < 0) rel = e.tick; }); if (rel < 0) { bad++; continue; } const won = m.s.streak > 0; if (rel <= end) { inn[won ? 0 : 1]++; near = Math.min(near, end - rel); } else { out[won ? 0 : 1]++; if (won) bad++; } }
    ok('buzzer: released in time counts, one tick late never does', !bad && inn[0] > 3 && !inn[1] && out[1] > 3 && !out[0] && near <= 1, 'in time ' + inn.join(' won / ') + ' lost, closest ' + near + ' ticks before the horn; too late ' + out[1] + ' tried, ' + out[0] + ' given');
  }
  { const seen = {}; for (const S of SCENARIOS) for (let sd = 1; sd < 6; sd++) { const w = new World({ seed: sd }), m = createMode('buzzer', w, { scenario: S.id, seed: sd }); m.start(); const me = new BasketballAI('legend', 0, { seed: sd }), g = new Map(); drive(m, w, () => { const c = { 0: me.think(w, m.info(0)) }; for (const b of m.bots) { const k = b.pid + b.profile; if (!g.has(k)) g.set(k, new BasketballAI(b.profile, b.pid, { seed: sd })); c[b.pid] = g.get(k).think(w, m.info(b.pid)); } return c; }, 60 * 90); const q = (seen[S.id] = seen[S.id] || [0, 0, 0]); q[0] += m.s.round; q[1] += m.s.streak; if (!m.done && m.s.round < 5) q[2]++; }
    ok('buzzer: all scenarios settle with the AI playing', Object.values(seen).every((q) => !q[2]) && Object.values(seen).reduce((x, q) => x + q[1], 0) > 5, Object.entries(seen).map(([k, q]) => k + ' ' + q[1] + '/' + q[0]).join(', ')); }
  { let threw = '', shots = 0; for (const id of LADDER) for (const z of [-11, -8, -5, -2, 2]) try { const w = new World({ seed: 3 }); w.addPlayer({ id: 0, team: 0, ...bodyFor(id), z }); const b = w.addBall({ x: 1, z }); if (z !== -5) w.giveBall(0, b.id); const ai = new BasketballAI(id, 0, { seed: z + 20 }); for (let t = 0; t < 900; t++) { w.step({ 0: ai.think(w, t % 300 < 20 ? { checking: true } : t % 300 < 40 ? { dead: true } : t % 2 ? undefined : { mustClear: t % 600 > 300, shotClock: 5 }) }); shots += w.events.filter((e) => e.type === 'release').length; } } catch (e) { threw = id + ' ' + e.message; } ok('AI alone on the court never throws and still shoots', !threw && shots > 20, threw || shots + ' shots'); }
  { // two on two through the real mode, and a saved opponent model
    let bad = 0, stuck = 0, fin = 0, pass = 0, caught = 0, ast = 0, fgm = 0, near = 0, live = 0; const G = 12; for (let g = 0; g < G; g++) { const w = new World({ seed: g + 1 }), m = createMode('twovtwo', w, { target: 7, rivals: ['captain', 'streetballer'], players: [{ id: 0, name: 'A' }, { id: 1, name: 'B' }] }); m.start(); const A = [[0, 'professor'], [1, 'captain'], ...m.bots.map((b) => [b.pid, b.profile])].map(([i, n]) => new BasketballAI(n, i, { seed: g + i })); let still = 0, air = -1; for (let t = 0; t < 60 * 60 * 15 && !m.done; t++) { const c = {}; for (const a of A) c[a.pid] = a.think(w, m.info(a.pid)); m.pre(c); w.step(c); m.post(w.events); const b = w.s.balls[0], hd = b.owner >= 0 ? w.player(b.owner) : null; if (m.s.phase === 'live') { if (hd && hd.team !== m.s.poss) bad++; still = hd ? 0 : still + 1; if (still === 480) stuck++; if (hd) { live++; const q = w.s.players.find((p) => p.team === hd.team && p !== hd); if (Math.hypot(q.x - hd.x, q.z - hd.z) < 1.5) near++; } } for (const e of w.events) if (e.type === 'pass') { pass++; air = w.player(e.player).team; } else if (['catch', 'steal', 'rebound', 'oob'].includes(e.type)) { if (e.type === 'catch' && air === w.player(e.player).team) caught++; air = -1; } } if (m.done) fin++; for (const p of w.s.players) { const a = statOf(m.s.stats, p.id); ast += a.ast; fgm += a.fgm; } }
    ok('two on two: finishes, passes, keeps its spacing', fin === G && !bad && !stuck && pass >= 3 * G && caught / pass > 0.45 && ast > 0 && near / live < 0.2, fin + '/' + G + ' done, ' + (pass / G).toFixed(0) + ' passes a game (' + caught + '/' + pass + ' caught), ' + ast + ' assists on ' + fgm + ' baskets, crowded ' + (near / live * 100).toFixed(0) + '% of the time');
    const run = (model) => { const w = new World({ seed: 8 }), m = createMode('onevone', w, { rival: 'legend', target: 5 }); m.start(); const a = new BasketballAI('streetballer', 0, { seed: 1 }), b = new BasketballAI('legend', 1, { seed: 2, model }), c = {}; for (let t = 0; t < 40000 && !m.done; t++) { c[0] = a.think(w, m.info(0)); c[1] = b.think(w, m.info(1)); m.pre(c); w.step(c); m.post(w.events); } return [JSON.stringify(b.model), m.s.score.join(), w.s.tick]; }, x = run(), y = run(), z = run(JSON.parse(x[0])); ok('same seed, same game; the opponent model survives JSON', x.join() === y.join() && z[0] !== x[0] && z[0].length >= x[0].length - 40, x[1] + ' in ' + x[2] + ' ticks, model ' + x[0].length + ' bytes'); }
  dunks(ok); rules(ok);
  for (const [id, drill] of [['free', 'free'], ['training', 'freethrow'], ['training', 'corner'], ['training', 'handles']]) {
    const w = new World({ seed: 2 }), m = createMode(id, w, { drill, balls: id === 'free' ? 3 : 1 }); m.start(); const H = hand(w), r = drive(m, w, (t) => { const p = w.player(0); if (drill !== 'handles') return { 0: p.ball >= 0 ? H.shoot() : H.idle() }; H.idle(); H.c.a = t % 80 === 40 ? [1, 2, 4, 5, 6, 8][Math.floor(t / 80) % 6] : 0; H.c.mz = t % 160 < 80 ? 0.3 : -0.3; return { 0: H.c }; }, 60 * 25), n = (k) => r.ev.filter((e) => e.type === k).length, L = m.s.last;
    ok(id + '/' + drill + ': counts match the world', drill === 'handles' ? m.s.moves === n('move') && m.s.moves > 8 : m.s.made === n('score') && m.s.att === n('release') && n('release') > 4 && L.window === true, drill === 'handles' ? m.s.moves + ' moves' : n('score') + '/' + n('release'));
  }
  relay(ok);
}
function dunks(ok) {
  const w = new World({ seed: 7 }), m = createMode('dunklab', w, { attempts: 4, seed: 2 }); m.start(); const H = hand(w), R = []; let prev = null, n = 0, st = 0;
  drive(m, w, () => {
    const s = m.s, p = w.player(0), b = w.s.balls[0], c = H.idle(), k = s.k, D = Math.hypot(p.x, p.z - h.z); if (s.last !== prev) { prev = s.last; R.push([s.last.id, s.last.total]); } if (s.phase !== 'live') { st = 0; n = 0; return { 0: c }; } n++; c.mz = D > 0.5 ? 1 : 0; c.b = BTN.SPRINT;
    if (k === 0 && s.n === 0) { if (D < 2.8) st = 1; if (st) c.b = p.shot ? (p.shot.t + DT < p.shot.T ? 1 : 0) : n % 2; return { 0: c }; } // a plain layup in the dunk lab
    if (k === 3 || k === 6) { // go and get it in the air
      if (k === 3 && !st) { if (D < 4.6) { st = 1; c.a = ACT.PASS; c.b |= BTN.LOB; } return { 0: c }; } const hit = b.shot && b.shot.rim, near = k === 3 ? b.st === 'pass' && b.v[1] < 0.5 && b.p[1] < 4.3 && b.p[1] > 3 : hit && b.v[1] < 1 && b.p[1] > 2.9 && b.p[1] < 4;
      H.walk(k === 3 ? 0 : hit ? b.p[0] : 0.2, k === 3 ? h.z + 0.75 : hit ? Math.min(b.p[2], h.z + 1.3) : h.z + 1.3, BTN.SPRINT); if (near || !p.grounded) c.b |= BTN.JUMP | BTN.SHOOT; return { 0: c }; }
    if (D < 4.4 && n > 20) st = 1; if (st) { c.b |= BTN.SHOOT | BTN.JUMP | (k === 1 ? BTN.PROTECT : 0); if (p.dk && p.dk.ph === 'air' && p.dk.t < 0.06) c.a = k === 4 ? ACT.LEGS : k === 2 ? ACT.BEHIND : 0; } return { 0: c };
  }, 60 * 400);
  { const won = {}; for (const [k, name] of [[3, 'glass'], [5, 'contest'], [6, 'putback']]) for (let v = 0; v < 160 && !won[name]; v++) { // try many approaches: each must be possible, none of them easy
    const W = new World({ seed: 1 + v % 3 }), M = createMode('dunklab', W, { attempts: 1, seed: v % 3 }); M.start(); M.s.k = k; M.next(); const G = hand(W), A = v % 10, B = Math.floor(v / 10); let go = 0; for (let t = 0; t < 900 && !M.s.last; t++) {
      const p = W.player(0), b = W.s.balls[0], D = Math.hypot(p.x, p.z - h.z), c = G.idle(), hit = b.shot && b.shot.rim, jump = BTN.JUMP | BTN.SHOOT; if (M.s.phase === 'live') {
        if (k === 3) { if (!go) { c.mz = 1; if (D < 4 + A * 0.2) { c.a = ACT.PASS; c.b = BTN.LOB; go = 1; } else c.b = BTN.SPRINT; } else { G.walk(0, h.z + 0.75, BTN.SPRINT); if (b.st === 'pass' && b.v[1] < 2 - B * 0.35 && b.p[1] > 2.8 && b.p[1] < 4.4 && D < 2.5 || !p.grounded) c.b |= jump; } }
        else if (k === 5) { if (D > 3.2 + A * 0.12 && !go) G.walk((B % 5 - 2) * 1.1, h.z + 2.2, BTN.SPRINT); else { go = 1; G.walk(0, h.z, BTN.SPRINT); c.b |= jump | (B > 7 ? BTN.PROTECT : 0); } }
        else { G.walk(hit ? b.p[0] + b.v[0] * 0.25 : 0.2, hit ? Math.max(h.z + 0.5, Math.min(b.p[2] + b.v[2] * 0.25, h.z + 1.6)) : h.z + 1.2, BTN.SPRINT); if (hit && b.v[1] < 2 - B * 0.2 && b.p[1] > 2.7 && b.p[1] < 4.3 && p.ball < 0 || !p.grounded) c.b |= jump; } }
      const cs = { 0: c }; M.pre(cs); W.step(cs); M.post(W.events); } if (M.s.last && M.s.last.total) won[name] = M.s.last.total + ' on try ' + (v + 1); }
    ok('dunk lab: glass, contested and putback can be landed', won.glass && won.contest && won.putback, JSON.stringify(won)); }
  const kinds = [...new Set(R.filter((q) => q[1]).map((q) => q[0]))]; ok('dunk lab reaches the end; a layup there scores zero', m.done && R[0] && R[0][1] === 0, R.map((q) => q.join(' ')).join(', ')); ok('dunk lab: running, two-hand and windmill can be landed', ['run', 'two', 'windmill'].every((k) => kinds.includes(k)), kinds.join(' ')); ok('dunk lab total equals the graded dunks', m.hud().score === m.s.best.reduce((a, b) => a + (b || 0), 0) && m.s.best.every((v) => v === null || v <= 100), m.hud().score + '/700');
}
function rules(ok) {
  const mk = (o) => { const w = new World({ seed: 4 }), m = createMode('onevone', w, { rival: 'fresher', shotClock: 14, ...o }); m.start(); return { w, m, H: hand(w), no: (id = 1) => ({ mx: 0, mz: 0, yaw: w.player(id).yaw, pitch: 0, b: 0, a: 0 }) }; }, run = (w, m, f, n) => { const out = []; for (let i = 0; i < n; i++) { const c = f(i); m.pre(c); w.step(c); m.post(w.events); for (const e of m.out) out.push({ ...e, tick: w.s.tick }); } return out; };
  { const { w, m, no } = mk({}), v = run(w, m, () => ({ 0: no(0), 1: no() }), 60 * 20).find((e) => e.type === 'violation'); ok('shot clock: 14 s without a shot turns it over', v && v.text === 'SHOT CLOCK VIOLATION' && Math.abs(v.tick / 60 - 17) < 0.1 && m.s.poss === 1, v ? (v.tick / 60 - 3).toFixed(2) + ' s' : 'none'); }
  { const { w, m, H, no } = mk({ shotClock: 6 }); let fire = false; const o = run(w, m, () => { w.place(1, 6, -3); if (m.s.phase === 'live' && m.s.shot < 0.75) fire = true; return { 0: fire && w.player(0).ball >= 0 ? H.shoot() : H.idle(), 1: no() }; }, 60 * 11); ok('shot clock: a shot released with it running stays live', m.s.score[0] === 2 && !o.some((e) => e.type === 'violation'), m.s.score.join('-')); }
  for (const clear of [false, true]) { // steal it back inside the arc, then shoot at once or clear first
    const { w, m, H, no } = mk({ shotClock: 0 }); let st = 0; const o = run(w, m, () => { const p = w.player(0), live = m.s.phase === 'live'; if (live && st < 2) w.place(0, 0, -8.5); if (live) w.place(1, 6.5, -1.2); if (live && st === 0) { w.giveBall(1, 0); st = 1; } else if (st === 1 && m.s.poss === 1) { w.giveBall(0, 0); st = 2; return { 0: H.idle(), 1: no() }; } if (st < 2 || !live) H.idle(); else if (p.shot) H.shoot(); else if (clear && m.s.mustClear && m.s.poss === 0) H.walk(0, -4.8); else if (p.ball >= 0) H.shoot(); else H.idle(); return { 0: H.c, 1: no() }; }, 60 * 9);
    const wiped = o.some((e) => e.type === 'violation' && e.text.startsWith('NO BASKET')), a = statOf(m.s.stats, 0); ok(clear ? 'cleared past the arc: the basket counts' : 'not cleared: basket wiped and announced', clear ? !wiped && m.s.score[0] === 2 && a.fgm === 1 : wiped && m.s.score[0] === 0 && a.fgm === 0, m.s.score.join('-')); }
  { const { w, m, H, no } = mk({}), v = run(w, m, () => { w.place(1, -6, -10); H.walk(9.5, -8); return { 0: H.c, 1: no() }; }, 60 * 9).find((e) => e.type === 'violation'); ok('stepping out of bounds gives the ball away', v && v.text === 'OUT OF BOUNDS' && m.s.poss === 1, v && v.text); }
  { const { w, m, no } = mk({ shotClock: 0 }), o = run(w, m, () => { if (m.s.phase === 'live') { const p = w.player(0), b = w.s.balls[0]; if (p.ball >= 0) w.drop(p); w.place(0, 6, -2); w.place(1, -6, -2); b.p = [0, 6, -9]; b.v = [0, 0, 0]; } return { 0: no(0), 1: no() }; }, 60 * 13); ok('a loose ball nobody can reach is reset', o.some((e) => e.type === 'whistle') && o.some((e) => e.type === 'checkball')); }
  { const res = [0.75, 0.3].map((t) => { const { w, m, H, no } = mk({ shotClock: 0, clock: 4 }); run(w, m, () => { w.place(1, 6, -2); return { 0: m.s.phase === 'live' && m.s.clock !== null && m.s.clock < t && w.player(0).ball >= 0 ? H.shoot() : H.idle(), 1: no() }; }, 60 * 9.5); return [m.done, m.s.score[0], m.s.sudden]; }); ok('game clock: in the air at the horn wins, still in the hands means next basket', res[0][0] && res[0][1] === 2 && !res[1][0] && res[1][1] === 0 && res[1][2], JSON.stringify(res)); }
  { const { w, m, H, no } = mk({ makeItTakeIt: true, shotClock: 0 }); run(w, m, () => { w.place(1, 6, -2); return { 0: m.s.phase === 'live' && w.player(0).ball >= 0 ? H.shoot() : H.idle(), 1: no() }; }, 60 * 60); ok('make it, take it; first to 11 by two', m.done && m.s.winner === 0 && m.s.score[0] >= 11 && m.s.score[1] === 0 && m.result(0).outcome === 'VICTORY' && m.result(1).outcome === 'DEFEAT', m.s.score.join('-')); }
}
function relay(ok) {
  { const w = new World({ seed: 11 }), m = createMode('king', w, { rival: 'fresher' }); m.start(); const me = new BasketballAI('legend', 0, { seed: 1 }), it = new BasketballAI(m.bots[0].profile, 1, { seed: 2 }), r = drive(m, w, () => ({ 0: me.think(w, m.info(0)), 1: it.think(w, m.info(1)) }), 60 * 60 * 20), R = m.result(0); ok('king: a win clears the rung and unlocks its reward', m.done && m.s.won && R.cleared === 'fresher' && r.out.some((e) => e.type === 'unlock'), R.outcome + ' ' + R.score); }
  // the duel and the last second are played by the AI against a weak double, the five by the scripted shooter
  const w = new World({ seed: 12 }), m = createMode('midnight', w, {}); m.start(); const first = m.out.map((e) => e.type), me = new BasketballAI('legend', 0, { seed: 5 }), H = hand(w), it = new BasketballAI('fresher', 1, { seed: 3, level: 0 }); let wait = 0, seq = 0;
  const r = drive(m, w, () => {
    const p = w.player(0), c = {}, q = m.sub.s; if (m.bots.length) c[1] = it.think(w, m.info(1)); if (m.s.stage !== 1) { c[0] = me.think(w, m.info(0)); return c; } const F = FIVE[Math.min(4, q.k)], bank = F.name.startsWith('BANK'), step = F.name.startsWith('STEP');
    if (q.phase !== 'live' || p.ball < 0) { H.idle(); wait = seq = 0; } else if (p.shot) H.shoot(0, bank); else if (step && w.s.tick - p.sep < 40) { if (w.s.tick - p.sep > 16) H.shoot(); else H.idle(); } else if (H.walk(F.x, F.z) < 0.25 && still(p) || wait++ > 300) { if (!step) H.shoot(0, bank); else { H.idle(); H.c.a = w.s.balls[0].st !== 'dribble' ? ACT.HESI : seq++ % 50 === 40 ? ACT.STEPBACK : 0; } } c[0] = H.c; return c;
  }, 60 * 60 * 12), R = m.result(0), st = r.out.filter((e) => e.type === 'stage').map((e) => e.n).join();
  ok('midnight: duel, five and last second run in order and settle', first.includes('stage') && m.done && st.startsWith('2') && m.s.won === (R.cleared === 'legend') && (!m.s.won || st === '2,3'), R.outcome + ' ' + R.score + ' | ' + m.s.sum.map((q) => q.stage + ' ' + q.score).join(', '));
}

if (!isMainThread) { const t0 = performance.now(), r = workerData.map(([a, b, s]) => play(a, b, s)); parentPort.postMessage({ r, ms: performance.now() - t0 }); } else await main();
