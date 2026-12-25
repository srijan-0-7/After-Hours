// All rooms and connections, plus the fixed-step loop. Transport is injected: see host.mjs.
import { randomInt } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import { CODE_CHARS, CODE_LEN, DUO_IDS, PROTO, RESERVE_S, cleanCode, validCode } from '../site/basketball/net/protocol.js';
import { Room, cleanOpts } from './room.mjs';

const TICK_MS = 1000 / 60, CATCH_UP = 12, IDLE_MS = 15 * 60e3;
const MAX_ROOMS = 100, MAX_CONNS = 256, MAX_BYTES = 4096, RATE = 120, BURST = 240, MAX_STRIKES = 60;

export class Hub {
  constructor(io, { reserve = RESERVE_S, idle = IDLE_MS, maxRooms = MAX_ROOMS } = {}) { this.io = io; this.rooms = new Map(); this.conns = new Map(); this.reserve = reserve; this.idle = idle; this.maxRooms = maxRooms; this.t = 0; this.stop = false; this.perf = { n: 0, sum: 0, max: 0, late: 0, all: [] }; }
  send(conn, d) { if (conn) this.io.send(conn.id, d); }
  drop(conn) { this.conns.delete(conn.id); this.io.drop(conn.id); }
  record(rec) { this.io.record(rec); }
  log(m) { this.io.log(m); }
  close(room) { room.closed = true; this.rooms.delete(room.code); }
  open(id) { if (this.conns.size >= MAX_CONNS) { this.io.send(id, { t: 'error', code: 'full', text: 'Every court is busy. Try again soon.' }); return this.io.drop(id); } this.conns.set(id, { id, room: null, pid: -1, tokens: BURST, at: performance.now(), strikes: 0, joins: 0, joinAt: 0 }); }
  closed(id) { const c = this.conns.get(id); if (!c) return; this.conns.delete(id); if (c.room) c.room.lost(c, performance.now()); }
  code() { for (;;) { let s = ''; for (let i = 0; i < CODE_LEN; i++) s += CODE_CHARS[randomInt(CODE_CHARS.length)]; if (!this.rooms.has(s)) return s; } }

  message(id, d, bytes = 0) {
    const c = this.conns.get(id); if (!c) return; const now = performance.now();
    c.tokens = Math.min(BURST, c.tokens + (now - c.at) * RATE / 1000); c.at = now;
    let ok = false;
    if (c.tokens >= 1 && bytes <= MAX_BYTES && d && typeof d === 'object' && !Array.isArray(d) && typeof d.t === 'string') { c.tokens--; try { ok = this.route(c, d, now) !== false; } catch (e) { this.log(`message ${String(d.t).slice(0, 16)}: ${e.stack || e}`); } }
    if (!ok && ++c.strikes > MAX_STRIKES) { this.send(c, { t: 'error', code: 'protocol', text: 'This connection sent too many invalid messages.' }); this.drop(c); if (c.room) c.room.lost(c, now); }
  }
  route(c, d, now) {
    const err = (code, text) => this.send(c, { t: 'error', code, text });
    if (d.t === 'p') { if (typeof d.c !== 'number' || !Number.isFinite(d.c)) return false; this.send(c, { t: 'p', c: d.c, s: Math.round(now * 10) / 10 }); return c.room ? c.room.handle(c, d, now) : true; }
    if (d.t === 'create' || d.t === 'join' || d.t === 'resume') {
      if (c.room) return false; if (d.v !== PROTO) return err('version', 'Reload the page to update the game.');
      if (d.t === 'create') {
        if (this.rooms.size >= this.maxRooms) return err('full', 'Every court is busy. Try again soon.');
        const r = new Room(this, this.code(), now); if (DUO_IDS.includes(d.mode)) r.mode = d.mode; r.opts = cleanOpts(d.opts); this.rooms.set(r.code, r); r.seat(c, d.name, d.look, now, d.wear); return true;
      }
      if (now - c.joinAt > 60e3) { c.joinAt = now; c.joins = 0; } if (++c.joins > 12) return err('slow', 'Too many attempts. Wait a minute.');
      const code = cleanCode(d.code), r = validCode(code) && this.rooms.get(code); if (!r) return err('no-room', 'No room has that code.');
      if (d.t === 'resume') { if (typeof d.token !== 'string' || !Number.isInteger(d.eid) || !r.resume(c, d.token, d.eid, now)) return err('no-seat', 'That seat is no longer reserved.'); return true; }
      if (r.seats[0] && r.seats[1]) return err('room-full', 'That room already has two players.');
      r.seat(c, d.name, d.look, now, d.wear); return true;
    }
    if (!c.room) { if (d.t !== 'i' && d.t !== 'leave') err('no-room', 'You are not in a room.'); return d.t === 'i' || d.t === 'leave'; }
    return c.room.handle(c, d, now);
  }

  run() {
    this.t = performance.now(); let swept = this.t;
    const loop = () => {
      if (this.stop) return; const now = performance.now(); let n = Math.floor((now - this.t) / TICK_MS);
      if (n > CATCH_UP) { this.perf.late += n - CATCH_UP; this.t += (n - CATCH_UP) * TICK_MS; n = CATCH_UP; }     // after a stall time is lost, never replayed in a rush
      this.t += n * TICK_MS;
      if (n > 0) for (const r of this.rooms.values()) for (let i = 0; i < n && r.phase === 'running'; i++) {
        const a = performance.now(); try { r.step(now); } catch (e) { this.log(`room stopped: ${e.stack || e}`); r.all({ t: 'error', code: 'crash', text: 'The game stopped because of a server error.' }); r.toLobby(); }
        const ms = performance.now() - a, p = this.perf; p.n++; p.sum += ms; if (ms > p.max) p.max = ms; if (p.all.length < 20000) p.all.push(ms);
      }
      if (now - swept > 500) { swept = now; for (const r of [...this.rooms.values()]) r.sweep(now, this.idle); }
      setTimeout(loop, Math.max(1, this.t + TICK_MS - performance.now()));
    };
    loop();
  }
  stats() { const p = this.perf, a = p.all.sort((x, y) => x - y), q = (u) => +(a[Math.floor(a.length * u)] || 0).toFixed(3), i = []; for (const r of this.rooms.values()) for (const s of r.seats) if (s) i.push(s.input.stats); const o = { rooms: this.rooms.size, conns: this.conns.size, ticks: p.n, mean: +(p.sum / (p.n || 1)).toFixed(3), p50: q(0.5), p99: q(0.99), max: +p.max.toFixed(2), late: p.late, inputs: i }; p.all = []; return o; }
}
