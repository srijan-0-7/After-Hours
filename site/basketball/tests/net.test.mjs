// Runs the real host process and plays it with independent clients over simulated networks. node tests/net.test.mjs [name]
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createInterface } from 'node:readline';
import { NetClient } from '../net/client.js';
import { validCode } from '../net/protocol.js';
import { BTN, HOOPS } from '../core/config.js';
import { ACT, chase, go, idle, rimAim, shoot, shootFrom } from './bots.mjs';

const HOST = fileURLToPath(new URL('../../../basketball_server/host.mjs', import.meta.url)), sleep = (ms) => new Promise((r) => setTimeout(r, ms)), kids = new Set();
process.on('exit', () => { for (const k of kids) k.kill(); });
async function until(f, ms, what) { const t = performance.now(); for (;;) { const v = f(); if (v) return v; if (performance.now() - t > ms) throw new Error('timed out: ' + what); await sleep(5); } }

/** The relay's half of the protocol, plus latency. Order is kept, as TCP keeps it. */
class Relay {
  constructor(env = {}) {
    this.n = 0; this.socks = new Map(); this.records = []; this.logs = []; this.p = spawn(process.execPath, [HOST], { env: { ...process.env, ...env }, stdio: ['pipe', 'pipe', 'inherit'] }); kids.add(this.p);
    createInterface({ input: this.p.stdout }).on('line', (l) => { const o = JSON.parse(l); if (o.t === 'send') { for (const c of [].concat(o.c)) this.socks.get(c)?.down(JSON.stringify(o.d)); } else if (o.t === 'drop') this.socks.get(o.c)?.end(); else if (o.t === 'record') this.records.push(o.rec); else if (o.t === 'log') { this.logs.push(o.m); if (!/^stats/.test(o.m)) console.log('  host:', o.m); } });
  }
  put(o) { this.p.stdin.write(JSON.stringify(o) + '\n'); }
  async stats() { const n = this.logs.length; this.put({ t: 'stats' }); const m = await until(() => this.logs.slice(n).find((x) => x.startsWith('stats')), 3000, 'stats'); return JSON.parse(m.slice(6)); }
  stop() { this.p.stdin.end(); }
  /** WebSocket look-alike. rtt and jit in ms, burst = every so often everything stands still for that long. */
  net({ rtt = 0, jit = 0, burst = 0 } = {}) {
    const R = this; return class Sock {
      constructor() { this.readyState = 0; this.id = ++R.n; this.tu = this.td = 0; this.qu = []; this.qd = []; this.hold = 0; this.next = performance.now() + 1500; R.socks.set(this.id, this); setTimeout(() => this.up(() => { R.put({ t: 'open', c: this.id }); this.later('d', () => { if (this.readyState === 0) { this.readyState = 1; this.onopen?.(); } }); }), 0); }
      later(k, f) { const n = performance.now(); if (burst && n > this.next) { this.hold = n + burst; this.next = n + 1200 + Math.random() * 1200; } const at = Math.max(this['t' + k], this.hold, n + rtt / 2 + Math.random() * jit); this['t' + k] = at; const q = this['q' + k]; if (at - n < 1 && !q.length) return f(); q.push(at, f); setTimeout(() => this.drain(q), at - n); }
      drain(q) { const n = performance.now() + 1; while (q.length && q[0] <= n) { q.shift(); q.shift()(); } if (q.length) setTimeout(() => this.drain(q), Math.max(1, q[0] - n)); }
      up(f) { this.later('u', f); }
      send(s) { this.up(() => { if (R.socks.has(this.id)) R.put({ t: 'msg', c: this.id, d: JSON.parse(s) }); }); }
      down(s) { this.later('d', () => { if (this.readyState === 1) this.onmessage?.({ data: s }); }); }
      end() { R.socks.delete(this.id); if (this.readyState === 3) return; this.later('d', () => { this.readyState = 3; this.onclose?.({}); }); }
      close() { this.cut(); }
      cut() { if (this.readyState === 3) return; R.socks.delete(this.id); R.put({ t: 'close', c: this.id }); this.readyState = 3; setTimeout(() => this.onclose?.({}), 0); }
    };
  }
}
/** A client with its own 60 Hz loop and a brain that only sees its own predicted world. */
function player(relay, net, brain = null) {
  const c = new NetClient({ WebSocket: relay.net(net) }), L = { c, ev: [], sound: [], err: [], ends: [], left: [], brain, closed: [], owners: new Map(), bad: 0 }; c.stats.list = [];
  c.on('event', (e) => L.ev.push(e)); c.on('sound', (e) => L.sound.push(e)); c.on('error', (e) => L.err.push(e.code)); c.on('end', (e) => L.ends.push(e)); c.on('closed', (e) => L.closed.push(e.reason)); c.on('start', () => { L.bodies = 0; });
  c.on('snapshot', (d) => { const s = c.shadow; for (const b of s.balls) { const h = s.players.filter((p) => p.ball === b.id); if (h.length > 1 || (h[0]?.id ?? -1) !== b.owner) L.bad++; } L.owners.set(d.k, s.balls.map((b) => b.owner).join()); });
  L.timer = setInterval(() => { const n = performance.now(); c.advance(n, () => { const p = c.world.player(c.pid); return p ? (L.brain ? L.brain(p, c) : idle(p)) : {}; }); c.update(n); if (c.view.me && ![c.view.me.x, c.view.me.hr[1], c.view.balls[0]?.p[1] ?? 0].every(Number.isFinite)) L.bad++; }, 4); c.connect('test'); L.stop = () => { clearInterval(L.timer); c.close(); }; return L;
}
async function pair(relay, net = {}, mode = 'rivalry', opts = {}) {
  const a = player(relay, net), b = player(relay, net); a.c.create('Asha', { mode, opts }); await until(() => a.c.code, 5000, 'room code'); assert.ok(validCode(a.c.code)); b.c.join(a.c.code.toLowerCase(), 'Rohan'); await until(() => a.c.room?.players.length === 2 && b.c.room, 5000, 'second seat'); return [a, b];
}
const begin = async (a, b) => { a.c.ready(true); b.c.ready(true); await until(() => a.c.state === 'playing' && b.c.state === 'playing', 5000, 'start'); };
const same = (a, b) => { const n = Math.min(a.ev.length, b.ev.length); assert.deepEqual(a.ev.slice(0, n), b.ev.slice(0, n)); return n; };
const pct = (l, q) => { const s = [...l].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * q))] : 0; };

/** Attack, shoot, chase, jump, steal. Aggressive enough to make every kind of contested ball. */
function brawler(seed) {
  let t = 0; return (p, c) => {
    t++; const w = c.world, b = w.s.balls[0], o = w.s.players.find((q) => q.id !== p.id), h = HOOPS[0]; if (!b) return idle(p); if (p.shot) return shoot(p, rimAim(p));
    if (p.ball === b.id) { if (c.hud.objective) return go(p, 0, -4.6, null, true); const d = Math.hypot(p.x, p.z - h.z); if ((t + seed) % 700 > 640) return { ...idle(p), yaw: seed ? 0.9 : -0.9, pitch: 0.4, a: ACT.PASS }; return d > 6.2 ? go(p, p.x * 0.5, h.z + 5, null, true) : shootFrom(p, p.x, p.z, { eps: 2, off: seed }); }
    if (b.owner === o.id) { const k = go(p, b.p[0], b.p[2], rimAim(p, { x: b.p[0], y: b.p[1], z: b.p[2] }), false, 0.7); if (o.shot && Math.hypot(o.x - p.x, o.z - p.z) < 1.8) k.b |= BTN.JUMP; else if (t % 42 === seed && t % 900 < 260) k.b |= BTN.PROTECT; else if (t % 900 > 260) return go(p, b.p[0] * 0.5, (b.p[2] + h.z) / 2, rimAim(p, { x: b.p[0], y: b.p[1], z: b.p[2] })); return k; }
    const k = chase(p, b); if (b.p[1] > 2.4 && b.p[1] < 3.2 && b.v[1] < 0 && Math.hypot(b.p[0] - p.x, b.p[2] - p.z) < 1.1) k.b |= BTN.JUMP; if (t % 42 === 0) k.b |= BTN.PROTECT; return k;
  };
}
async function latency(rtt, jit, burst, secs = 24) {
  const r = new Relay(), [a, b] = await pair(r, { rtt, jit, burst }, 'rivalry', { target: 21, shotClock: 14 }); a.brain = brawler(0); b.brain = brawler(1); await begin(a, b); const t0 = performance.now(), rx = a.c.stats.rx, tx = a.c.stats.tx; await sleep(secs * 1000);
  const sec = (performance.now() - t0) / 1000, st = await r.stats(); await sleep(300); const n = same(a, b); assert.ok(Math.abs(a.ev.length - b.ev.length) < 40); assert.equal(a.bad + b.bad, 0, 'two owners');
  let common = 0; for (const [k, v] of a.owners) if (b.owners.has(k)) { common++; assert.equal(b.owners.get(k), v, 'different owner at tick ' + k); } assert.ok(common > secs * 15, 'snapshots ' + common);
  assert.deepEqual([a.c.hud.you, a.c.hud.rival], [b.c.hud.rival, b.c.hud.you]); const base = a.ev.filter((e) => e.type === 'basket').reduce((s, e) => { s[e.team] += e.points; return s; }, [0, 0]); assert.deepEqual(base, [a.c.hud.you, a.c.hud.rival]);
  // the release the player felt is the release the server judged
  let rel = 0, off = 0; const end = a.c.shadow.tick; for (const L of [a, b]) for (const e of L.ev) if (e.type === 'release' && e.player === L.c.pid && e.shot !== 'tip' && e.tick < end - 150) { rel++; const p = L.sound.filter((s) => s.type === 'release' && Math.abs(s.tick - e.tick) < 60).map((s) => Math.abs(s.err - e.err)); const g = p.length ? Math.min(...p) : 9; if (g > 0.02) console.log('   release', rtt, burst, e.tick, e.shot, e.err.toFixed(4), 'predicted', L.sound.filter((s) => s.type === 'release').map((s) => s.tick + ':' + s.shot + ':' + s.err.toFixed(4)).join(' ')); off = Math.max(off, g); }
  const vd = a.c.delay, pg = a.c.ping, cnt = {}; for (const e of a.ev) cnt[e.type] = (cnt[e.type] || 0) + 1; assert.ok(rel >= 1, 'no shots'); assert.ok(off < 0.02, `release differs by ${off}`); const list = [...a.c.stats.list, ...b.c.stats.list].filter((d) => d < 1.6); a.stop(); b.stop(); r.stop();
  return `${n} events identical, ${cnt.score || 0} scores, ${cnt.steal || 0} steals, ${cnt.rebound || 0} rebounds, ${cnt.catch || 0} catches, ${rel} releases (worst timing gap ${(off * 1000).toFixed(1)} ms) · correction mean ${(list.reduce((x, y) => x + y, 0) / list.length * 100).toFixed(1)} cm, p95 ${(pct(list, 0.95) * 100).toFixed(1)} cm, p99 ${(pct(list, 0.99) * 100).toFixed(0)} cm · down ${((a.c.stats.rx - rx) / sec / 1024).toFixed(1)} KB/s, up ${((a.c.stats.tx - tx) / sec / 1024).toFixed(1)} KB/s · view delay ${vd.toFixed(0)} ms, ping ${pg.toFixed(0)} ms · tick mean ${st.mean} ms p99 ${st.p99} ms max ${st.max} ms, starved ${st.inputs.map((q) => (q.starved / (q.used + q.starved) * 100).toFixed(1) + '%').join(' ')}`;
}

const T = {
  async lobby() {
    const r = new Relay(), a = player(r), x = player(r), y = player(r); x.c.join('ZZZZZZ', 'x'); await until(() => x.err.includes('no-room'), 3000, 'wrong code'); x.c.join('0O1I', 'x'); await until(() => x.err.length === 2, 3000, 'impossible code');
    a.c.create('  As<b>ha\u0000 the very long name indeed  ', { mode: 'horse' }); await until(() => a.c.room, 3000, 'room'); assert.match(a.c.code, /^[B-DF-HJKMNP-TV-Z2-9]{6}$/); assert.ok(a.c.room.players[0].name.length <= 16 && !/[<>\u0000]/.test(a.c.room.players[0].name)); assert.equal(a.c.room.mode, 'horse');
    x.c.join(a.c.code, 'Rohan', { look: 'you' }); await until(() => a.c.room.players.length === 2, 3000, 'join'); assert.notEqual(a.c.room.players[0].look, a.c.room.players[1].look); y.c.join(a.c.code, 'Third'); await until(() => y.err.includes('room-full'), 3000, 'full room'); x.c.setMode('rush'); await until(() => x.err.includes('not-host'), 3000, 'guest cannot change mode'); a.c.setMode('rush', { preset: 'arcade' }); await until(() => x.c.room.mode === 'rush' && x.c.room.opts.preset === 'arcade', 3000, 'mode');
    a.c.ready(true); await until(() => x.c.room.players[0].ready, 3000, 'ready'); a.c.ready(false); await until(() => !x.c.room.players[0].ready, 3000, 'not ready'); assert.equal(a.c.state, 'room'); await until(() => a.c.ping !== null, 3000, 'ping'); await begin(a, x); assert.equal(a.c.world.s.players.length, 2); assert.equal(a.c.mode, 'rush'); assert.ok(a.c.scene === null || Array.isArray(a.c.scene.racks));
    a.c.leave(); await until(() => x.c.state === 'room' && x.left !== undefined && x.c.room.players.length === 1, 3000, 'other left'); assert.equal(x.c.room.host, x.c.pid); x.c.leave(); await until(() => x.c.state === 'online', 2000, 'left'); await sleep(100); const st = await r.stats(); assert.equal(st.rooms, 0); for (const q of [a, x, y]) q.stop(); r.stop(); return 'codes, seats, host rights, start, leave, empty room gone';
  },
  async wear() { // the clothes of the campus travel with the seat; anything that is not a code falls back to a kit of the hall
    const r = new Relay({ HOOPS_RESERVE: '4' }), a = player(r), b = player(r), A = '021000030a50a007', B = '13200004zz90b01z'; a.c.create('A', { mode: 'rivalry', wear: A }); await until(() => a.c.room, 3000, 'room'); b.c.join(a.c.code, 'B', { wear: B }); await until(() => a.c.room.players.length === 2 && b.c.room, 3000, 'join'); const looks = (p) => p.c.room.players.map((q) => q.look); assert.deepEqual(looks(a), [A, B]); assert.deepEqual(looks(b), [A, B]);
    await begin(a, b); assert.deepEqual(a.c.world.s.players.map((p) => p.look), [A, B]); b.c.ws.cut(); await until(() => a.c.state === 'paused', 2000, 'pause'); await until(() => a.c.state === 'playing' && b.c.state === 'playing', 5000, 'resume'); assert.deepEqual(b.c.world.s.players.map((p) => p.look), [A, B]); a.stop(); b.stop();
    for (const bad of ['<b>', 'ABCDEFGHIJKLMNOP', A + '0', 5, { a: 1 }, null]) { const x = player(r); x.c.create('X', { wear: bad }); await until(() => x.c.room, 3000, 'bad code'); assert.match(x.c.room.players[0].look, /^[a-z]{2,12}$/); x.stop(); } r.stop(); return 'both sides, after a cut, bad codes refused';
  },
  allModes: async () => { const r = new Relay(), done = await Promise.all(['rivalry', 'horse', 'duel3', 'knockout', 'trick', 'rush', 'ooplab', 'twovtwo'].map(async (m) => { const [a, b] = await pair(r, {}, m); await begin(a, b); a.brain = brawler(0); b.brain = brawler(1); await sleep(7000); assert.equal(a.c.state, 'playing', m); assert.ok(a.c.hud.kind && b.c.hud.kind, m); assert.equal(a.ev.filter((e) => e.type === 'countdown').length >= 2, true, m + ' countdown'); same(a, b); assert.equal(a.bad + b.bad, 0); const kb = a.c.stats.rx / 7 / 1024; a.stop(); b.stop(); return `${m} ${kb.toFixed(0)}`; })); const st = await r.stats(); r.stop(); return `KB/s down: ${done.join(', ')} · 8 rooms, tick p99 ${st.p99} ms, late ${st.late}`; },
  async knockoutRematch() {
    const r = new Relay(), [a, b] = await pair(r, { rtt: 40, jit: 10 }, 'knockout', { rounds: 1 }); const front = (p, c) => { const A = rimAim(p); A.yaw += 0.4; return /SHOOT FROM/.test(c.hud.objective || '') || p.shot ? shoot(p, A) : idle(p); }, back = (p, c) => (p.shot || /SHOOT FROM/.test(c.hud.objective || '') ? shoot(p, rimAim(p)) : p.ball < 0 ? chase(p, c.world.s.balls[1]) : /GET BEHIND/.test(c.hud.objective || '') ? go(p, 0.5, -7.2, rimAim(p)) : c.hud.objective && /KNOCK/.test(c.hud.objective) ? shootFrom(p, 0.4, -9.8) : idle(p));
    a.brain = front; b.brain = back; await begin(a, b); await until(() => a.ends.length && b.ends.length, 40000, 'result'); assert.equal(a.ends[0].result.tone, 'loss'); assert.equal(b.ends[0].result.tone, 'win'); assert.deepEqual(a.ends[0].wins, [0, 1]); assert.equal(a.ends[0].result.records, undefined); await until(() => a.c.state === 'ended' && b.c.state === 'ended', 4000, 'ended');
    a.c.rematch(); await until(() => b.c.room.players[0].again, 2000, 'rematch offer'); assert.equal(a.c.state, 'ended'); b.c.rematch(); await until(() => a.c.state === 'playing' && b.c.state === 'playing' && a.c.match === 2, 3000, 'rematch'); assert.equal(a.c.result, null); await sleep(600); a.c.toLobby(); await until(() => b.c.state === 'room' && b.c.room.phase === 'lobby', 3000, 'lobby'); assert.equal(a.ends.length, 1); assert.equal(b.ends.length, 1); a.stop(); b.stop(); r.stop(); return `result ${b.ends[0].result.score}, one end message each, rematch started, records ${r.records.map((q) => q.board).join() || 'none'}`;
  },
  async reconnect() {
    const r = new Relay({ HOOPS_RESERVE: '4' }), [a, b] = await pair(r, { rtt: 60, jit: 15 }); a.brain = brawler(0); b.brain = brawler(1); let paused = 0; a.c.on('pause', () => paused++); await begin(a, b); await sleep(5000); const token = b.c.token; b.c.ws.cut(); await until(() => a.c.state === 'paused', 2000, 'pause'); const k = a.c.shadow.tick; assert.ok(a.c.paused.until > performance.now()); await until(() => b.c.state === 'playing' && a.c.state === 'playing', 4000, 'resume'); assert.equal(paused, 1); await sleep(3000); assert.ok(a.c.shadow.tick > k + 100); same(a, b); await sleep(100);
    // all events after the reconnect arrived once and none were lost
    const n = Math.min(a.ev.length, b.ev.length); assert.ok(n > 40); const who = b.c.pid; b.c.quit = true; b.c.ws.cut(); await until(() => a.left.length || a.c.state === 'room', 9000, 'seat expires'); assert.equal(a.c.room.players.length, 1);
    const z = player(r); z.c.code = a.c.code; z.c.token = token; z.c.pid = who; await until(() => z.c.state !== 'connecting', 2000, 'open'); z.c.raw({ t: 'resume', v: 1, code: a.c.code, token, eid: 0 }); await until(() => z.err.includes('no-seat'), 2000, 'expired token'); a.stop(); z.stop(); b.stop(); await sleep(4800); const st = await r.stats(); assert.equal(st.rooms, 0, 'room not cleaned up'); r.stop(); return `${n} events exactly once across the cut, seat released after the reserve time, room removed`;
  },
  async hostile() {
    const r = new Relay(), [a, b] = await pair(r, {}); await begin(a, b); a.brain = (p) => ({ ...go(p, 0, 5, null, true) }); const W = r.net(), raw = new W(); let got = []; raw.onmessage = (m) => got.push(JSON.parse(m.data)); await until(() => raw.readyState === 1, 2000, 'raw');
    for (const d of [null, 5, 'x', [], {}, { t: 7 }, { t: '__proto__' }, { t: 'constructor' }, { t: 'create' }, { t: 'create', v: 1, name: { a: 1 }, opts: { __proto__: null, target: 1e9, rivals: [{}] }, mode: 'free' }, { t: 'join', v: 1, code: { x: 1 } }, { t: 'ready', v: 'yes' }, { t: 'mode', id: 'toString' }, { t: 'mode', id: 'horse', opts: [1] }, { t: 'act', k: 'declare', v: { length: 1e9 } }, { t: 'i' }, { t: 'i', s: 1e9, c: [[0, 0, 0, 0, 0, 0]] }, { t: 'i', s: 1, c: [[1e9, 0, 0, 0, 0, 0]] }, { t: 'i', s: 1, c: 'x' }, { t: 'p', c: 'x' }, { t: 'p', c: 1, r: -5 }, { t: 'score', v: 99 }, { t: 's', w: {} }, { t: 'end', result: {} }]) raw.send(JSON.stringify(d)); r.p.stdin.write('garbage\n{"t":"msg"}\n{"t":"msg","c":99999,"d":{}}\n{"t":"open"}\n'); raw.send(JSON.stringify({ t: 'create', v: 1, name: 'x'.repeat(5000) }));
    // a playing client that claims results, jumps its sequence, and floods commands five times too fast
    await sleep(3200); const seq = a.c.seq; a.c.raw({ t: 'i', s: seq + 500, c: [[100, 100, 0, 0, 8, 0]] }); a.c.raw({ t: 'score', points: 50 }); a.c.raw({ t: 'end', result: {} }); await sleep(100); let top = 0, last = null; b.c.on('snapshot', (d) => { const p = b.c.shadow.players[0], q = { k: d.k, x: p.x, z: p.z }; if (last && q.k > last.k) { const v = Math.hypot(q.x - last.x, q.z - last.z) * 60 / (q.k - last.k); if (v < 30) top = Math.max(top, v); } last = q; });
    clearInterval(a.timer); let s = a.c.seq; const k0 = b.c.shadow.tick, t0 = performance.now(); while (performance.now() - t0 < 2500) { const c = []; for (let i = 0; i < 20; i++) { s++; c.push([0, 100, Math.round(Math.sin(s / 200) * 3e4), 0, 8, 0]); } a.c.raw({ t: 'i', s, c }); await sleep(16); }
    const el = (performance.now() - t0) / 1000, ticks = b.c.shadow.tick - k0; assert.ok(ticks / el < 66 && ticks / el > 50, 'tick rate ' + ticks / el); assert.ok(top > 1 && top < 8.5, 'speed ' + top); assert.equal(b.c.hud.you + b.c.hud.rival, 0); assert.equal(b.c.state, 'playing'); const st = await r.stats(); assert.ok(st.inputs.some((q) => q.dropped > 500)); 
    for (let i = 0; i < 80; i++) raw.send('{"t":"nope"}'); await until(() => raw.readyState === 3, 3000, 'abuser dropped'); assert.ok(got.some((d) => d.code === 'protocol')); assert.equal(b.c.state, 'playing'); a.stop(); b.stop(); r.stop(); return `top speed under flood ${top.toFixed(2)} m/s, ${(ticks / el).toFixed(1)} ticks/s, ${Math.max(...st.inputs.map((q) => q.dropped))} surplus commands dropped, abuser disconnected`;
  },
  async contested() { // missed shots and loose throws: both players go for the same ball with the same inputs, both swipe on the same tick
    const r = new Relay(), [a, b] = await pair(r, { rtt: 60, jit: 20 }, 'rivalry', { target: 21, shotClock: 0 }); let close = 0; const brain = (p, c) => { const w = c.world, q = w.s.balls[0], o = w.s.players.find((z) => z.id !== p.id), t = w.s.tick, A = rimAim(p); A.yaw += 0.03; if (p.shot) return shoot(p, A, -4); if (p.ball === q.id) return (w.s.shotId + 1) % 3 === 0 ? { ...idle(p), yaw: 0.4, pitch: 0.7, a: ACT.PASS } : shoot(p, A, -4); if (q.owner === o.id) return go(p, q.p[0], q.p[2], rimAim(p, { x: q.p[0], y: q.p[1], z: q.p[2] }), false, 1.7); const k = chase(p, q), d = Math.hypot(q.p[0] - p.x, q.p[2] - p.z); if (d < 1.6 && Math.hypot(q.p[0] - o.x, q.p[2] - o.z) < 1.6) close++; if (q.p[1] > 2.3 && q.p[1] < 3.2 && q.v[1] < 0 && d < 1) k.b |= BTN.JUMP; if (t % 45 < 3) k.b |= BTN.PROTECT; return k; };
    a.brain = b.brain = brain; await begin(a, b); await sleep(24000); await sleep(200); same(a, b); assert.equal(a.bad + b.bad, 0, 'two owners'); for (const [k, v] of a.owners) if (b.owners.has(k)) assert.equal(b.owners.get(k), v); const n = (t) => a.ev.filter((e) => e.type === t).length, got = [0, 1].map((i) => a.ev.filter((e) => e.player === i && /catch|rebound|steal/.test(e.type)).length); a.stop(); b.stop(); r.stop(); assert.ok(n('rebound') >= 1, 'no rebound'); assert.ok(close > 60, 'never contested'); return `${n('rebound')} rebounds, ${n('catch')} catches, ${n('steal')} steals, taken by ${got.join(' / ')}, both within reach for ${close} client ticks, one owner in every snapshot`;
  },
  async idleRoom() { const r = new Relay({ HOOPS_IDLE: '1' }), a = player(r); a.c.create('A'); await until(() => a.c.room, 3000, 'room'); await until(() => a.closed.includes('idle'), 5000, 'idle close'); const st = await r.stats(); assert.equal(st.rooms, 0); a.stop(); r.stop(); return 'closed'; },
  lan: () => latency(0, 0, 0), wifi: () => latency(80, 30, 0), far: () => latency(200, 30, 0), bursts: () => latency(80, 30, 180),
};
const names = process.argv[2] ? process.argv[2].split(',') : Object.keys(T), t0 = performance.now(); let bad = 0;
await Promise.all(names.map(async (n) => { const t = performance.now(); try { const s = await T[n](); console.log(`ok   ${n} (${((performance.now() - t) / 1000).toFixed(1)} s) ${s}`); } catch (e) { bad++; console.log(`FAIL ${n} (${((performance.now() - t) / 1000).toFixed(1)} s) ${e.stack}`); } }));
console.log(`${names.length - bad}/${names.length} passed in ${((performance.now() - t0) / 1000).toFixed(1)} s`); process.exit(bad ? 1 : 0);
