// One private court: two seats, one authoritative World, one mode. Everything a client is told comes from here.
import { randomBytes } from 'node:crypto';
import { ASSISTS, DT, LOOKS } from '../site/basketball/core/config.js';
import { World } from '../site/basketball/sim/world.js';
import { DUO_IDS, LOCK, RESERVE_S, SNAP_EVERY, applyLock, diff, packCmd, quant, validWear } from '../site/basketball/net/protocol.js';
import { Input } from './input.mjs';
import { buildMode } from './modes.mjs';

const EV_KEEP = 600, AFTER = 90;         // events kept for a reconnecting client; ticks simulated after the final whistle
const LOCK_ALL = { mx: 0, mz: 0, b: 0, a: 0 };
const pick = (v, list, d) => (list.includes(v) ? v : d);
export function cleanOpts(o) {
  o = o && typeof o === 'object' && !Array.isArray(o) ? o : {};
  return { target: pick(o.target, [5, 7, 11, 15, 21], 11), winBy2: o.winBy2 !== false, makeItTakeIt: o.makeItTakeIt === true, shotClock: pick(o.shotClock, [0, 12, 14, 24], 24), preset: pick(o.preset, ['simulation', 'arcade'], 'simulation'),
    assist: pick(o.assist, Object.keys(ASSISTS), 'normal'), time: pick(o.time, ['morning', 'golden', 'blue', 'night', 'christmas'], 'golden'), rounds: pick(o.rounds, [1, 3, 5], 3), layout: pick(o.layout, ['split', 'turns'], 'split'),
    rivals: Array.isArray(o.rivals) ? o.rivals.slice(0, 2).filter((x) => LOOKS.includes(x)) : [] };
}
export const cleanName = (s, d) => (typeof s === 'string' ? s.normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ._'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16) : '') || d;

export class Room {
  constructor(hub, code, now) { this.hub = hub; this.code = code; this.seats = [null, null]; this.host = 0; this.phase = 'lobby'; this.mode = 'rivalry'; this.opts = cleanOpts(); this.touched = now; this.wins = [0, 0]; this.match = 0; this.g = null; this.pauseUntil = 0; }
  // ---- seats
  /** `wear` is the campus character and decides the look; `look` is a kit of the hall, for clients that send none. */
  seat(conn, name, look, now, wear) {
    const pid = this.seats[0] ? 1 : 0; const o = this.seats[1 - pid]; look = pick(look, LOOKS, pid ? 'captain' : 'you'); if (o && o.look === look) look = o.look === 'captain' ? 'shooter' : 'captain'; if (validWear(wear)) look = wear;   // never two players in the same hall kit
    this.seats[pid] = { pid, conn, token: randomBytes(16).toString('hex'), name: cleanName(name, 'Player ' + (pid + 1)), look, ready: false, again: false, ping: null, away: 0, input: new Input(now) };
    if (!this.seats[1 - pid]) this.host = pid; conn.room = this; conn.pid = pid; this.touched = now; this.wins = [0, 0]; this.welcome(this.seats[pid]); this.sendRoom(); return pid;
  }
  welcome(s) { this.hub.send(s.conn, { t: 'joined', code: this.code, token: s.token, pid: s.pid, seq: s.input.seq, reserve: RESERVE_S }); }
  resume(conn, token, eid, now) {
    const s = this.seats.find((q) => q && q.token === token); if (!s) return false;
    if (s.conn && s.conn !== conn) { s.conn.room = null; this.hub.send(s.conn, { t: 'closed', reason: 'replaced' }); this.hub.drop(s.conn); }
    s.conn = conn; s.away = 0; conn.room = this; conn.pid = s.pid; s.input.flush(); s.input.at = now; this.touched = now; this.welcome(s);
    if (this.g) { this.sendStart(s, eid); if (this.phase === 'ended' || this.g.over) this.sendEnd(s); }
    if (this.phase === 'paused' && this.seats.every((q) => q && q.conn)) { this.phase = 'running'; for (const q of this.seats) q.input.flush(); this.all({ t: 'go' }); }
    this.sendRoom(); return true;
  }
  lost(conn, now) {
    const s = this.seats[conn.pid]; conn.room = null; if (!s || s.conn !== conn) return; s.conn = null; s.away = now; s.ready = false; s.ping = null;
    if (this.phase === 'running' && !this.g.over) { this.phase = 'paused'; this.all({ t: 'pause', pid: s.pid, left: RESERVE_S }); }
    this.sendRoom();
  }
  leave(pid, now, why = 'left') {
    const s = this.seats[pid]; if (!s) return; this.seats[pid] = null; if (s.conn) { s.conn.room = null; this.hub.send(s.conn, { t: 'closed', reason: why }); }
    const o = this.seats[1 - pid]; this.wins = [0, 0]; if (!o) return this.hub.close(this);
    this.host = o.pid; o.ready = o.again = false; this.touched = now;
    if (this.phase !== 'lobby') this.all({ t: 'left', pid, name: s.name, why });
    this.toLobby();
  }
  toLobby() { this.phase = 'lobby'; this.g = null; for (const s of this.seats) if (s) { s.ready = s.again = false; } this.sendRoom(); }
  // ---- messages. Every field has been checked for type by the time it is used.
  handle(conn, d, now) {
    const s = this.seats[conn.pid]; if (!s) return; const bad = (code, text) => this.hub.send(conn, { t: 'error', code, text });
    if (d.t === 'i') { if (this.phase === 'running') return s.input.push(d.s, d.c, now); if (Number.isInteger(d.s) && d.s > s.input.seq && d.s < s.input.seq + 600) { s.input.seq = d.s; s.input.ack = d.s; } return true; }
    if (d.t === 'p') { if (typeof d.r === 'number' && d.r >= 0 && d.r < 1e4) s.ping = Math.round(d.r); return true; }
    this.touched = now;
    switch (d.t) {
      case 'ready': if (typeof d.v !== 'boolean') return false; if (this.phase !== 'lobby') return true; s.ready = d.v; this.sendRoom(); if (this.seats.every((q) => q && q.conn && q.ready)) this.start(); return true;
      case 'mode': if (!DUO_IDS.includes(d.id)) return false; if (conn.pid !== this.host) return bad('not-host', 'Only the player who opened the room can change the mode.'), true; if (this.phase === 'running' || this.phase === 'paused') return bad('playing', 'Finish the game or go back to the lobby first.'), true;
        if (d.id !== this.mode) this.wins = [0, 0]; this.mode = d.id; if (d.opts !== undefined) this.opts = cleanOpts(d.opts); this.toLobby(); return true;
      case 'lobby': if (conn.pid !== this.host) return bad('not-host', 'Only the player who opened the room can do that.'), true; if (this.phase !== 'lobby') this.toLobby(); return true;
      case 'rematch': if (this.phase !== 'ended') return true; s.again = true; this.sendRoom(); if (this.seats.every((q) => q && q.conn && q.again)) this.start(); return true;
      case 'act': if (typeof d.k !== 'string' || d.k.length > 16) return false; if (this.phase === 'running' && !this.g.over && this.g.mode.action) this.g.mode.action(conn.pid, d.k, d.v); return true;
      case 'name': s.name = cleanName(d.name, s.name); this.sendRoom(); return true;
      case 'leave': this.leave(conn.pid, now); return true;
      default: return false;
    }
  }
  // ---- match
  start() {
    const seed = randomBytes(4).readInt32LE(0), opts = { ...this.opts, players: this.seats.map((s) => ({ id: s.pid, name: s.name, look: s.look })) };
    try { this.g = buildMode(this.mode, opts, seed, World); } catch (e) { this.g = null; this.hub.log(`mode ${this.mode} failed: ${e.stack || e}`); for (const s of this.seats) s.ready = s.again = false; this.all({ t: 'error', code: 'mode', text: 'That mode could not start.' }); return this.sendRoom(); }
    const g = this.g; Object.assign(g, { ev: [], eid: 0, sent: 0, over: 0, tick: 0, shadow: null, hud: [null, null], scene: [null, null], locks: {}, best: [{ long: 0, streak: 0, run: 0 }, { long: 0, streak: 0, run: 0 }], cmds: {}, prev: {} });
    this.phase = 'running'; this.match++; for (const s of this.seats) { s.ready = s.again = false; s.input.flush(); s.input.tokens = 90; }
    g.shadow = quant(g.world.s); for (const s of this.seats) this.sendStart(s, 0); this.sendRoom();
  }
  view(pid) { const m = this.g.mode; return { h: quant(m.hud(pid), 100), x: quant(m.scene ? m.scene(pid) : null, 1000) }; }
  sendStart(s, eid) {
    const g = this.g, v = this.view(s.pid); g.hud[s.pid] = v.h; g.scene[s.pid] = v.x;
    this.hub.send(s.conn, { t: 'start', match: this.match, mode: this.mode, opts: this.opts, k: g.shadow.tick, w: g.shadow, h: v.h, x: v.x, l: this.lockOf(s.pid), a: s.input.ack, c: this.lastCmds(s.pid), e: g.ev.filter((e) => e[0] > eid && e[0] <= g.sent), paused: this.phase === 'paused' });
  }
  lockOf(pid) { return this.g.over ? LOCK.ALL : this.g.locks[pid] || 0; }
  lastCmds(not) { const o = {}; for (const id in this.g.cmds) if (+id !== not) { const c = packCmd(this.g.cmds[id]); c[5] = 0; o[id] = c; } return o; }
  step(now) {
    const g = this.g, w = g.world, cmds = {};
    for (const s of this.seats) { const p = w.player(s.pid); cmds[s.pid] = s.input.next(!!(p && (p.shot || p.dk))); }
    if (g.think) g.think(cmds);
    if (g.over) for (const id in cmds) applyLock(cmds[id], LOCK.ALL); else { const raw = g.mode.locks ? null : structuredClone(cmds); g.mode.pre(cmds); this.learnLocks(raw, cmds); }
    for (const s of this.seats) { const p = w.player(s.pid); if (p && p.shot && s.input.holdShot) p.shot.t -= DT; }   // a late packet must not move the release point
    g.cmds = cmds; w.step(cmds); let evs = w.events; if (!g.over) { g.mode.post(evs); if (g.mode.out && g.mode.out.length) evs = evs.concat(g.mode.out.map((e) => ({ tick: w.s.tick, ...e }))); if (g.mode.locks) for (const s of this.seats) g.locks[s.pid] = g.mode.locks(s.pid); }
    for (const e of evs) { g.ev.push([++g.eid, quant(e, 1000)]); this.tally(e); } if (g.ev.length > EV_KEEP) g.ev.splice(0, g.ev.length - EV_KEEP);
    g.tick++;
    if (!g.over && g.mode.done) { g.over = 1; for (const q of this.seats) g.locks[q.pid] = LOCK.ALL; this.finish(); } else if (g.over && ++g.over > AFTER) { this.snap(); this.phase = 'ended'; this.touched = now; for (const s of this.seats) s.input.flush(); this.sendRoom(); return; }
    if (g.tick % SNAP_EVERY === 0) this.snap();
  }
  /** Modes without locks(pid): what pre() removed from a command is locked until the same input passes again. */
  learnLocks(raw, cmds) {
    if (!raw) return;
    for (const id in raw) { const r = raw[id], c = cmds[id] || LOCK_ALL; let m = this.g.locks[id] || 0;
      if (r.mx || r.mz) m = c.mx || c.mz ? m & ~1 : m | 1; if (r.a) m = c.a ? m & ~2 : m | 2; m = (m | (r.b & ~c.b) << 2) & ~((c.b & 63) << 2); this.g.locks[id] = m; }
  }
  snap() {
    const g = this.g, next = quant(g.world.s), w = diff(g.shadow, next), e = []; g.shadow = next;
    for (let i = g.ev.length - 1; i >= 0 && g.ev[i][0] > g.sent; i--) e.unshift(g.ev[i]); g.sent = g.eid;
    for (const s of this.seats) { if (!s || !s.conn) continue; const v = this.view(s.pid), i = s.input;
      this.hub.send(s.conn, { t: 's', k: next.tick, w, h: diff(g.hud[s.pid], v.h), x: diff(g.scene[s.pid], v.x), l: this.lockOf(s.pid) || undefined, a: i.ack, d: Math.min(i.low, 60), c: this.lastCmds(s.pid), e: e.length ? e : undefined }); g.hud[s.pid] = v.h; g.scene[s.pid] = v.x; }
  }
  // ---- results. Only what the server measured is ever recorded.
  tally(e) {
    const b = this.g.best[e.player]; if (!b) return;
    if (e.type === 'score' && !e.loose && !e.late) { b.run++; b.streak = Math.max(b.streak, b.run); if (!e.dunk && !e.floorBounces && e.dist > b.long) b.long = e.dist; } else if (e.type === 'miss') b.run = 0;
  }
  finish() {
    const g = this.g, r = g.mode.result(0) || {}, rec = [], n = (i) => this.seats[i].name; this.snap();
    const winner = g.winner ? g.winner() : r.winner; if (winner === 0 || winner === 1) this.wins[winner]++;
    if (g.mode.records) rec.push(...g.mode.records());
    if (this.mode === 'rivalry' && (winner === 0 || winner === 1)) rec.push({ board: 'rivalry', pid: winner, value: this.wins[winner], unit: 'wins', detail: `vs ${n(1 - winner)}` });
    for (const i of [0, 1]) { const st = g.mode.s.stats && g.mode.s.stats.p[i], b = st ? { long: st.longest, streak: st.best } : g.best[i]; // the rules engine has already removed baskets it waved off
      if (b.long > 4) rec.push({ board: 'longest', pid: i, value: b.long, unit: 'm', detail: this.mode }); if (b.streak >= 3) rec.push({ board: 'streak', pid: i, value: b.streak, unit: 'makes', detail: this.mode }); }
    for (const q of rec) this.hub.record({ board: q.board, name: n(q.pid), partner: n(1 - q.pid), value: Math.round(q.value * 100) / 100, unit: q.unit, detail: q.detail || '' });
    for (const s of this.seats) this.sendEnd(s);
  }
  sendEnd(s) { this.hub.send(s.conn, { t: 'end', match: this.match, result: this.resultOf(s.pid), wins: this.wins }); }
  resultOf(pid) { const r = quant(this.g.mode.result(pid), 100); delete r.records; return r; }
  // ---- housekeeping
  all(d) { for (const s of this.seats) if (s && s.conn) this.hub.send(s.conn, d); }
  sendRoom() { this.all({ t: 'room', code: this.code, phase: this.phase, mode: this.mode, opts: this.opts, host: this.host, wins: this.wins, players: this.seats.filter(Boolean).map((s) => ({ pid: s.pid, name: s.name, look: s.look, ready: s.ready, again: s.again, away: !s.conn, ping: s.ping })) }); }
  sweep(now, idle) { // twice a second
    for (const s of this.seats) if (s && s.away && now - s.away > this.hub.reserve * 1000) { this.leave(s.pid, now, 'timeout'); if (this.closed) return; }
    if (this.phase !== 'running' && this.phase !== 'paused' && now - this.touched > idle) { this.all({ t: 'closed', reason: 'idle' }); for (const s of this.seats) if (s && s.conn) s.conn.room = null; this.hub.close(this); }
  }
}
