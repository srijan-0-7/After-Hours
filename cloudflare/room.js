// One social room: players, invitations, parties, live courts, cups, shared worlds and duels. The same rules and messages as class Room in server.py.
import { below, hex, tell } from './text.js';
import { ARCADE } from './arcade.js';   // written by build.py: true when this copy has its own arcade PC
const LIVE = new Set(['bad', 'tt']), LIMIT = { pens: 30 }, WORLDS = new Set(['survival', 'creative']), CABINETS = new Set(ARCADE ? ['duel', 'mvsc2', 'pacman', 'mslug2'] : ['duel']);
const PLAY = new Set([...LIVE, ...Object.keys(LIMIT), ...WORLDS, ...CABINETS]), KNOWN = new Set(['move', 'me', 'chat', 'invite', 'hit', 'accept', 'leave', 'emote', 'ready', 'result', 'quitparty', 'ping', 'snow', 'snowhit', 'svHit', 'svSys']);
const WAIT = { move: 55, chat: 700, invite: 700, hit: 100, snow: 240, snowhit: 200, svHit: 140, svSys: 400 };
const clean = (d, k, n) => String(d[k] ?? '').replace(/[^a-zA-Z0-9 _-]/g, '').slice(0, n).trim(), wear = (s) => (typeof s === 'string' && /^[0-9a-z]{16}$/.test(s) ? s : '021000030a50a007');
const num = (x, lim) => typeof x === 'number' && Math.abs(x) < lim, int = Number.isInteger, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const week = () => Math.floor((Date.now() / 864e5 + 3) / 7);

export class Room {
  constructor() { this.p = new Map(); this.duels = new Map(); this.waiting = new Map(); this.matches = new Map(); this.worlds = new Map(); this.cups = new Map(); this.inv = new Map(); this.last = new Map(); this.rank = {}; this.week = week();
    this.keys = new Map(); this.away = new Map(); }   // seat keys, and players whose line dropped a moment ago with the edits they missed
  emit(t, data) { tell(this.p.keys(), t, data); }
  sockets(ids) { return ids.map((i) => this.find(i)).filter(Boolean); }
  roster() { this.emit('roster', { players: [...this.p.values()], matches: [...this.matches.values(), ...[...this.worlds.values()].filter((w) => w.ids.length).map((w) => ({ id: w.id, k: w.k, ids: w.ids, stage: 'Room world', world: true }))], rank: this.rank }); }
  find(i) { for (const [w, p] of this.p) if (p.id === i) return w; return null; }
  match(i) { for (const m of this.matches.values()) if (m.ids.includes(i)) return m; return null; }
  worldOf(i) { for (const w of this.worlds.values()) if (w.ids.includes(i)) return w; return null; }
  busy(i) { return this.match(i) || this.worldOf(i); }

  add(ws, d, code) {
    if (this.p.size >= (code === 'CAMPUS' ? 96 : 24)) { tell([ws], 'note', { text: 'Room full' }); return false; } const i = hex(4);
    this.p.set(ws, { id: i, name: clean(d, 'name', 16) || 'Guest ' + i.slice(0, 3), dept: clean(d, 'dept', 10) || 'Open', hostel: 'Hall ' + (clean(d, 'hostel', 12) || 'Day'), wear: wear(d.wear), v: [571, -999, 1340, 0], party: '', wins: 0, streak: 0 });
    const key = hex(18); this.keys.set(key, ws); tell([ws], 'hello', { i, room: code, now: Date.now(), key }); this.roster(); return true;
  }
  /** Gives a player who lost the connection their seat back. */
  resume(ws, key) {
    const old = this.keys.get(key), a = old && this.p.get(old); if (!a) return false; this.p.delete(old); this.p.set(ws, a); this.keys.set(key, ws); const missed = this.away.get(old) || []; this.away.delete(old);
    try { old.close(1000, 'Moved'); } catch { /* already closed */ } tell([ws], 'resumed', { now: Date.now() }); this.roster(); for (const d of missed) tell([ws], 'blocks', d);
    const m = this.match(a.id); if (m && !WORLDS.has(m.k) && !CABINETS.has(m.k) && m.ready.length === m.ids.length) tell([ws], 'rally', { m, now: Date.now() }); return true;
  }
  remove(ws) {
    const a = this.p.get(ws); this.away.delete(ws); for (const [k, w] of this.keys) if (w === ws) this.keys.delete(k); if (!a) return; this.cancel(a.id); this.leaveWorld(a.id, false); this.p.delete(ws); const m = this.match(a.id); if (m) this.stop(m, 'Player disconnected');
    for (const k of this.last.keys()) if (k.startsWith(a.id)) this.last.delete(k); this.roster();
  }
  worldTime(w, now) { const t = 1000 + Math.max(0, Math.floor((now - w.began) / 50)); return [t % 24000, Math.floor(t / 24000)]; }
  sync(w, socks, now) { const [wtime, day] = this.worldTime(w, now); tell(socks, 'svSync', { mid: w.id, k: w.k, seed: w.seed, wtime, day, began: w.began }); }
  leaveWorld(i, roster = true) {
    const w = this.worldOf(i); if (!w) return; const name = this.p.get(this.find(i))?.name || 'Player'; w.ids = w.ids.filter((j) => j !== i);
    tell(this.sockets(w.ids), 'svSys', { mid: w.id, kind: 'leave', name, text: name + ' left the world' }); if (roster) this.roster();
  }
  stop(m, msg, winners = []) {
    this.duels.delete(m.id); this.matches.delete(m.id);
    for (const i of winners) { const p = this.p.get(this.find(i)); if (!p) continue; for (const k of [p.dept, p.hostel]) this.rank[k] = (own(this.rank, k) ? this.rank[k] : 0) + 1; p.streak++; p.wins++; }
    if (winners.length) for (const p of this.p.values()) if (m.ids.includes(p.id) && !winners.includes(p.id)) p.streak = 0;
    this.emit('end', { mid: m.id, text: msg, winners }); const cup = m.cup && this.cups.get(m.cup);
    if (cup) {
      if (!winners.length || m.stage === 'Final') { this.cups.delete(m.cup); const w = this.p.get(this.find(winners[0])); this.emit('note', { text: w ? 'Cup champion · ' + w.name : 'Cup cancelled · player left' }); }
      else { cup.push(winners[0]); if (cup.length === 2) { if (cup.every((j) => this.find(j) && !this.match(j))) this.start(m.k, cup, m.cup, 'Final'); else { this.cups.delete(m.cup); this.emit('note', { text: 'Cup ended · finalist unavailable' }); } } else this.emit('note', { text: 'One finalist through · waiting for the second court' }); }
    }
    this.roster();
  }
  cancel(i) { this.waiting.delete(i); for (const [key, v] of [...this.inv]) if (v.ids.includes(i) && PLAY.has(v.k)) { this.inv.delete(key); tell(this.sockets(v.ids.filter((j) => j !== i)), 'withdraw', { key }); } }
  start(k, ids, cup = '', stage = '') {
    if (ids.some((i) => !this.find(i) || this.busy(i))) return; for (const i of ids) this.cancel(i); const now = Date.now();
    const m = { id: hex(4), k, ids, s: [0, 0], n: 0, turn: 0, at: now + 4000, x: 0, prev: 0, short: false, results: {}, began: now, ready: [], cup, stage };
    if (CABINETS.has(k)) this.duels.set(m.id, { held: [0, 0], pressed: [0, 0], frames: 0, results: {} }); this.matches.set(m.id, m);
    if (WORLDS.has(k)) tell(this.sockets(ids), 'svSync', { mid: m.id, k, seed: parseInt(m.id, 16) % 999999999 + 1, wtime: 1000, day: 0, began: now }); this.roster();
  }
  rally(m) { this.emit('rally', { m, now: Date.now() }); }
  duelFrames(now) {
    if (ARCADE) { for (const mid of this.duels.keys()) { const m = this.matches.get(mid); if (m && m.ready.length === 2) m.at = now; } return; }   // the arcade PC runs the game and its clock
    // Dusk Duel: the same ordered input pairs go to both players. A tap that began and ended between two frames is kept.
    for (const [mid, st] of [...this.duels]) {
      const m = this.matches.get(mid); if (!m || m.ready.length < 2 || now < m.at) continue; const due = 1 + Math.floor((now - m.at) * 30 / 1000) - st.frames; if (due <= 0) continue; const count = Math.min(4, due);
      st.frames += count; tell(this.sockets(m.ids), 'duelFrame', { mid, held: st.held, pressed: st.pressed, count }); st.pressed = [0, 0];
    }
  }
  positions() { if (this.p.size < 2) return; const v = {}, sv = {}; for (const p of this.p.values()) { v[p.id] = p.v; if (p.sv) sv[p.id] = p.sv; } this.emit('positions', Object.keys(sv).length ? { v, sv } : { v }); }
  tick(now) {
    const wk = week(); if (this.week !== wk) { this.rank = {}; this.week = wk; this.roster(); } for (const [key, v] of [...this.inv]) if (now > v.expiry) this.inv.delete(key);
    for (const w of this.worlds.values()) if (w.ids.length && now - (w.syncAt || 0) >= 30000) { w.syncAt = now; this.sync(w, this.sockets(w.ids), now); }
    for (const m of [...this.matches.values()]) {
      if (WORLDS.has(m.k)) continue; if (this.away.size && m.ids.some((i) => this.away.has(this.find(i)))) { m.at += 80; m.began += 80; continue; }   // nobody loses a point while a line is coming back
      if (m.ready.length < m.ids.length) { if (now - m.began > 45000) this.stop(m, 'Court loading timed out. Try again.'); continue; }
      if (CABINETS.has(m.k)) { if (now - m.at > 210000) this.stop(m, 'Time limit'); continue; } if (!LIVE.has(m.k)) { if (now - m.at > 240000) this.stop(m, 'Challenge expired'); continue; }
      if (now <= m.at + (m.n ? 300 : 8000)) continue; const side = 1 - m.turn % 2; m.s[side]++; if (m.s[side] >= 7) { this.stop(m, 'Final  ' + m.s.join(' – '), m.ids.filter((_, q) => q % 2 === side)); continue; }
      Object.assign(m, { turn: side + (m.ids.length === 4 && (m.s[0] + m.s[1]) % 2 ? 2 : 0), n: 0, at: now + 1400, x: 0, prev: 0, short: false }); this.rally(m);
    }
  }

  act(w, d) {
    const a = this.p.get(w); if (!a) return; const i = a.id, t = d.t, now = Date.now(); if (typeof t !== 'string') return; const note = (text) => tell([w], 'note', { text });
    if (!ARCADE && (t === 'duelInput' || t === 'duelDone')) {
      const m = this.match(i); if (!m || m.k !== 'duel' || m.id !== d.mid) return; const st = this.duels.get(m.id), q = m.ids.indexOf(i);
      if (t === 'duelInput') { const k = d.mask; if (int(k) && k >= 0 && k < 128) { st.pressed[q] |= k & ~st.held[q]; st.held[q] = k; } }
      else if (st.frames >= 30 && [0, 1, -1].includes(d.winner)) { if (!own(st.results, i)) st.results[i] = d.winner; const r = Object.values(st.results); if (r.length === 2) { if (r[0] !== r[1]) return this.stop(m, 'Match out of sync'); return this.stop(m, 'Final', d.winner === -1 ? [] : [m.ids[d.winner]]); } }
      return;
    }
    if (t === 'cancel') return this.cancel(i);
    if (t === 'queue') {
      const k = d.k; if (!PLAY.has(k) || this.busy(i)) return; this.cancel(i); const pool = [...this.waiting].filter(([j, g]) => g === k && !this.busy(j)).map(([j]) => j);
      if (pool.length) return this.start(k, [pool[below(pool.length)], i]); this.waiting.set(i, k); return tell([w], 'queued', { k });
    }
    if (t === 'decline') { const key = String(d.key), v = this.inv.get(key); if (v && v.ids.slice(1).includes(i)) { this.inv.delete(key); tell(this.sockets(v.ids), 'withdraw', { key }); } return; }
    if (t === 'worldJoin') {
      const k = d.k; if (!WORLDS.has(k) || this.busy(i)) return; this.cancel(i); let v = this.worlds.get(k); if (!v) this.worlds.set(k, v = { id: hex(4), k, seed: below(999999999) + 1, began: now, ids: [], blocks: new Map() });
      v.ids.push(i); this.roster(); this.sync(v, [w], now); const rows = [...v.blocks.values()]; for (let o = 0; o < rows.length; o += 256) tell([w], 'blocks', { mid: v.id, batch: rows.slice(o, o + 256) });
      return tell(this.sockets(v.ids), 'svSys', { mid: v.id, kind: 'join', name: a.name, text: a.name + ' joined the world' });
    }
    if (t === 'leave_world') return this.leaveWorld(i);
    if (t === 'blocks') {
      const m = this.busy(i), batch = d.batch; if (!m || !WORLDS.has(m.k) || m.id !== d.mid || !Array.isArray(batch) || batch.length > 128 || now - (this.last.get(i + t) ?? -1e9) < 20) return; this.last.set(i + t, now);
      for (const r of batch) { if (!Array.isArray(r) || r.length !== 5) return; const [x, y, z, n, h] = r; if (![x, y, z, h].every(int) || !(x >= 32 && x <= 1887 && y > 46 && y < 126 && z >= 64 && z <= 2047 && h >= 0 && h <= 255 && typeof n === 'string' && /^[a-z0-9_]{1,64}$/.test(n))) return; }
      if (m.blocks) for (const r of batch) { const key = r[0] + ',' + r[1] + ',' + r[2]; if (m.blocks.size < 50000 || m.blocks.has(key)) m.blocks.set(key, r); } for (const j of m.ids) { const q = j !== i && this.away.get(this.find(j)); if (q && q.length < 400) q.push({ mid: m.id, batch }); } return tell(this.sockets(m.ids.filter((j) => j !== i)), 'blocks', { mid: m.id, batch });
    }
    if (!KNOWN.has(t) || now - (this.last.get(i + t) ?? -1e9) < (WAIT[t] ?? 180)) return; this.last.set(i + t, now); const m = this.match(i) || this.worldOf(i);
    if (t === 'ping') return tell([w], 'pong', { now, stamp: d.stamp });
    if (t === 'snow') { const { o, v } = d, ok = (q, lim) => Array.isArray(q) && q.length === 3 && q.every((x) => num(x, lim)); if (ok(o, 5000) && ok(v, 60) && dist(o, a.v) < 8) tell([...this.p].filter(([b, p]) => b !== w && dist(p.v, o) < 90).map(([b]) => b), 'snow', { i, o, v }); return; }
    if (t === 'snowhit') { const b = this.find(d.to); if (b && b !== w && dist(this.p.get(b).v, a.v) < 60) tell([b], 'snowhit', { by: a.name }); return; }
    if (t === 'move') {
      const v = d.v; if (Array.isArray(v) && v.length === 4 && v.every((x) => num(x, 5000))) a.v = v; const s = d.sv;
      if (s && typeof s === 'object' && !Array.isArray(s)) a.sv = { sn: !!s.sn, sw: int(s.sw) ? (s.sw % 10000 + 10000) % 10000 : 0, held: typeof s.held === 'string' && /^[a-z0-9_]{1,40}$/.test(s.held) ? s.held : '' }; else if (s === null) delete a.sv;
    }
    if (t === 'chat') { const text = [...String(d.text ?? '').trim()].slice(0, 180).join(''), ch = d.ch; if (text) tell([...this.p].filter(([, p]) => ch === 'Match' && m && m.ids.includes(p.id) || ch === 'Room' || ch === 'Nearby' && dist(p.v, a.v) < 40 || ch === 'Party' && a.party && p.party === a.party).map(([b]) => b), 'chat', { name: a.name, ch, text }); }
    if (t === 'me') { Object.assign(a, { name: clean(d, 'name', 16) || a.name, dept: clean(d, 'dept', 10) || 'Open', hostel: 'Hall ' + (clean(d, 'hostel', 12) || 'Day'), wear: wear(d.wear) }); return this.roster(); }
    if (t === 'emote' && ['Wave', 'Dance', 'Sit', 'High five'].includes(d.e)) this.emit('emote', { i, e: d.e }); if (t === 'quitparty') { a.party = ''; this.roster(); }
    if (t === 'invite') this.invite(w, a, d, now, note); if (t === 'accept') this.accept(w, a, d, now, note); if (!m || m.id !== d.mid) return;
    if (t === 'leave') return m.blocks ? this.leaveWorld(i) : this.stop(m, a.name + ' left the match');
    if (t === 'svHit' && m.k === 'survival') {
      const b = this.find(d.to), { dmg } = d; if (!b || b === w || !m.ids.includes(d.to) || typeof dmg !== 'number' || !(dmg > 0 && dmg <= 30) || dist(a.v, this.p.get(b).v) > 8) return; const kb = Array.isArray(d.kb) && d.kb.length === 3 && d.kb.every((x) => typeof x === 'number' && Math.abs(x) <= 5) ? d.kb : [0, 0.4, 0];
      return tell([b], 'svHit', { mid: m.id, by: i, name: a.name, dmg, kb, crit: !!d.crit, fire: int(d.fire) && d.fire >= 0 && d.fire <= 20 ? d.fire : 0 });
    }
    if (WORLDS.has(m.k)) { if (t === 'svSys') { const text = [...String(d.text ?? '').trim()].slice(0, 160).join(''); if (text) tell(this.sockets(m.ids), 'svSys', { mid: m.id, kind: ['death', 'info'].includes(d.kind) ? d.kind : 'info', name: a.name, text }); } return; }
    if (t === 'ready' && !m.ready.includes(i)) { m.ready.push(i); if (m.ready.length === m.ids.length) { m.at = now + (CABINETS.has(m.k) ? 150 : 2500); this.rally(m); } } if (m.ready.length !== m.ids.length) return;
    if (t === 'hit' && LIVE.has(m.k) && m.ids[m.turn] === i) {
      const delta = now - m.at; if (delta < (m.n ? -275 : -60) || delta > (m.n ? 300 : 8000)) return; const x = d.x ?? 0; if (![-1, 0, 1].includes(x)) return; const side = m.turn % 2, short = !!d.short, sharp = m.n ? Math.max(0, 1 - Math.abs(delta) / 300) : 0;   // a well timed wide shot forces a quicker return
      const duration = Math.max(760, { bad: 1280, tt: 1070 }[m.k] - Math.min(m.n * 35, 285) - (short ? 100 : 0) - Math.trunc(sharp * (70 + 60 * Math.abs(x))));
      Object.assign(m, { n: m.n + 1, turn: m.ids.length === 4 ? (m.turn + 1) % 4 : 1 - side, prev: m.x, x: x * (side ? -1 : 1), short, at: now + duration, duration, fromIdx: m.turn, oldShort: m.short }); this.rally(m);
    }
    if (t === 'result' && own(LIMIT, m.k) && !own(m.results, i) && now > m.at) {
      const x = d.score; if (typeof x !== 'number' || !(x >= 0 && x <= LIMIT[m.k])) return; m.results[i] = Math.round(x * 100) / 100; const r = m.results;
      if (Object.keys(r).length === m.ids.length) { const best = Math.max(...Object.values(r)); this.stop(m, m.ids.map((j) => this.p.get(this.find(j)).name + ' ' + r[j]).join('  ·  '), m.ids.filter((j) => r[j] === best)); } else this.rally(m);
    }
  }
  invite(w, a, d, now, note) {
    const b = this.find(d.to), k = d.k, i = a.id; let size = d.size ?? 2; if (!b || b === w || !(PLAY.has(k) || k === 'visit' || k === 'party')) return; const o = this.p.get(b);
    if (PLAY.has(k)) { if (this.busy(i) || this.busy(o.id)) return note('Player busy'); this.cancel(i); } const cup = size === 8 && LIVE.has(k); if (cup) size = 4; else if (size !== 4 || k !== 'bad') size = 2; let ids = [i, o.id];
    if (size === 4) { if (!a.party || o.party !== a.party) return note('Invite a party member for doubles.'); ids = [i, ...[...this.p.values()].filter((p) => p.party === a.party && p !== a).map((p) => p.id)]; if (ids.length !== 4) return note('Build a party of four first.'); }
    const key = hex(5); this.inv.set(key, { ids, k, yes: [i], cup, expiry: now + 30000 }); tell(this.sockets(ids.slice(1)), 'invite', { key, k, name: a.name, size, cup }); note('Invitation sent · expires in 30s');
  }
  accept(w, a, d, now, note) {
    const key = String(d.key), v = this.inv.get(key), i = a.id; if (!v || !v.ids.includes(i) || v.yes.includes(i) || now > v.expiry) return note('Invitation expired'); v.yes.push(i); if (v.yes.length !== v.ids.length) return note('Waiting for the other players');
    this.inv.delete(key); const b = this.find(v.ids[0]); if (!b) return; const p = this.p.get(b);
    if (v.k === 'visit') { if (a.v[1] < 0) return note(a.name + ' has not joined campus yet'); tell([b], 'visit', { v: a.v }); }
    else if (v.k === 'party') { const g = p.party || hex(3); if ([...this.p.values()].filter((q) => q.party === g).length < 4) { a.party = p.party = g; this.roster(); } }
    else if (v.ids.some((j) => !this.find(j) || this.busy(j))) note('A player is unavailable');
    else if (v.cup) { this.cups.set(key, []); this.start(v.k, v.ids.slice(0, 2), key, 'Semifinal A'); this.start(v.k, v.ids.slice(2), key, 'Semifinal B'); } else this.start(v.k, v.ids);
  }
}
