// One private pitch: two seats, one authoritative World and Match. Every score, wicket and record comes from here.
import { randomBytes } from 'node:crypto';
import { DUO, HOUSE, Match, worldCfg } from '../site/cricket/modes/match.js';
import { World } from '../site/cricket/sim/world.js';
import { MODE_IDS, RESERVE_S, SNAP_EVERY, diff, matchView, packCmd, quant, share, validWear, veil } from '../site/cricket/net/protocol.js';
import { Input } from './input.mjs';
const EV_KEEP = 400, AFTER = 100, Q = 1e5, pick = (v, L, d) => (L.includes(v) ? v : d);
export function cleanOpts(o) { o = o && typeof o === 'object' && !Array.isArray(o) ? o : {}; const h = o.house && typeof o.house === 'object' ? o.house : { oneBounce: true, last: true }, house = {}; for (const k in HOUSE) if (h[k] === true) house[k] = true; return { overs: pick(o.overs, [1, 2, 5], 1), step: Number.isInteger(o.step) && DUO[o.step] ? o.step : 0, house, first: pick(o.first, ['toss', 'host', 'guest'], 'toss'), ball: pick(o.ball, ['red', 'white', 'pink'], 'red'), pitch: pick(o.pitch, ['balanced', 'green', 'hard', 'dry', 'dusty', 'worn'], 'balanced'), size: pick(o.size, [0.8, 1], 1), assist: pick(o.assist, [0, 0.6, 1], 0.6) }; }
export const cleanName = (s, d) => (typeof s === 'string' ? s.normalize('NFC').replace(/[^\p{L}\p{M}\p{N} ._'-]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 16) : '') || d;

export class Room {
  // what another game replaces
  input(now) { return new Input(now); }
  clean(o) { return cleanOpts(o); }
  modes() { return MODE_IDS; }
  constructor(hub, code, now) {this.slot = (hub.made = (hub.made || 0) + 1);  this.hub = hub; this.code = code; this.seats = [null, null]; this.host = 0; this.phase = 'lobby'; this.mode = 'super'; this.opts = this.clean(); this.touched = now; this.wins = [0, 0]; this.match = 0; this.g = null; }
  // ---- seats
  seat(conn, name, hand, now, d = {}) { const pid = this.seats[0] ? 1 : 0, o = this.seats[1 - pid]; name = cleanName(name, 'Player ' + (pid + 1)); if (o && o.name === name) name = name.slice(0, 14) + ' 2'; this.seats[pid] = { pid, conn, token: randomBytes(16).toString('hex'), name, hand: hand === -1 ? -1 : 1, wear: validWear(d.wear) ? d.wear : '', ready: false, again: false, ping: null, away: 0, input: this.input(now) }; if (!o) this.host = pid; conn.room = this; conn.pid = pid; this.touched = now; this.wins = [0, 0]; this.welcome(this.seats[pid]); this.sendRoom(); }
  welcome(s) { this.hub.send(s.conn, { t: 'joined', code: this.code, token: s.token, pid: s.pid, seq: s.input.seq, reserve: RESERVE_S }); }
  resume(conn, token, eid, now) {
    const s = this.seats.find((q) => q && q.token === token); if (!s) return false; if (s.conn && s.conn !== conn) { s.conn.room = null; this.hub.send(s.conn, { t: 'closed', reason: 'replaced' }); this.hub.drop(s.conn); }
    s.conn = conn; s.away = 0; conn.room = this; conn.pid = s.pid; s.input.flush(); s.input.at = now; this.touched = now; this.welcome(s); if (this.g) { this.sendStart(s, eid); if (this.phase === 'ended' || this.g.over) this.sendEnd(s); }
    if (this.phase === 'paused' && this.seats.every((q) => q && q.conn)) { this.phase = 'running'; for (const q of this.seats) q.input.flush(); this.all({ t: 'go' }); } this.sendRoom(); return true;
  }
  lost(conn, now) { const s = this.seats[conn.pid]; conn.room = null; if (!s || s.conn !== conn) return; s.conn = null; s.away = now; s.ready = false; s.ping = null; if (this.phase === 'running' && !this.g.over) { this.phase = 'paused'; this.all({ t: 'pause', pid: s.pid, left: RESERVE_S }); } this.sendRoom(); }
  leave(pid, now, why = 'left') { const s = this.seats[pid]; if (!s) return; this.seats[pid] = null; if (s.conn) { s.conn.room = null; this.hub.send(s.conn, { t: 'closed', reason: why }); } const o = this.seats[1 - pid]; this.wins = [0, 0]; if (!o) return this.hub.close(this); this.host = o.pid; this.touched = now; if (this.phase !== 'lobby') this.all({ t: 'left', pid, name: s.name, why }); this.toLobby(); }
  toLobby() { this.phase = 'lobby'; this.g = null; for (const s of this.seats) if (s) s.ready = s.again = false; this.sendRoom(); }
  // ---- messages
  handle(conn, d, now) {
    const s = this.seats[conn.pid]; if (!s) return; const bad = (code, text) => { this.hub.send(conn, { t: 'error', code, text }); return true; };
    if (d.t === 'i') { if (this.phase === 'running') return s.input.push(d.s, d.c, now); if (Number.isInteger(d.s) && d.s > s.input.seq && d.s < s.input.seq + 600) s.input.seq = s.input.ack = d.s; return true; }
    if (d.t === 'p') { if (typeof d.r === 'number' && d.r >= 0 && d.r < 1e4) s.ping = Math.round(d.r); return true; } this.touched = now;
    switch (d.t) {
      case 'ready': if (typeof d.v !== 'boolean') return false; if (this.phase !== 'lobby') return true; s.ready = d.v; this.sendRoom(); if (this.seats.every((q) => q && q.conn && q.ready)) this.start(); return true;
      case 'mode': if (!this.modes().includes(d.id)) return false; if (conn.pid !== this.host) return bad('not-host', 'Only the player who opened the room can change the game.'); if (this.phase === 'running' || this.phase === 'paused') return bad('playing', 'Finish the match first.'); if (d.id !== this.mode) this.wins = [0, 0]; this.mode = d.id; if (d.opts !== undefined) this.opts = this.clean(d.opts); this.toLobby(); return true;
      case 'lobby': if (conn.pid !== this.host) return bad('not-host', 'Only the player who opened the room can do that.'); if (this.phase !== 'lobby') this.toLobby(); return true;
      case 'rematch': if (this.phase !== 'ended') return true; s.again = true; this.sendRoom(); if (this.seats.every((q) => q && q.conn && q.again)) this.start(); return true;
      case 'leave': this.leave(conn.pid, now); return true; default: return false;
    }
  }
  // ---- match
  start() {
    const r = randomBytes(5), o = this.opts, names = this.seats.map((s) => s.name), seed = r.readUInt32LE(0) >>> 1, h = this.host, bat = o.first === 'toss' ? r[4] & 1 : o.first === 'host' ? h : 1 - h, cfg = { pitch: o.pitch, ball: this.mode === 'gully' ? 'taped' : o.ball, assist: o.assist, size: o.size, house: o.house, seed };
    const mo = { human: [true, true], names, first: bat ? 'bowl' : 'bat', step: o.step, level: 0.6, hands: this.seats.map((s) => s.hand), ...(this.mode === 'versus' ? { overs: o.overs, wickets: o.overs > 2 ? 3 : 2 } : {}) }, w = new World(worldCfg(this.mode, cfg)), m = new Match(w, this.mode, mo);
    this.g = { w, m, mo, cfg: { ...cfg, seed: 1 }, ev: [], eid: 0, sent: 0, over: 0, tick: 0, sh: [null, null], cmds: {}, best: [{}, {}] }; m.start(); this.phase = 'running'; this.match++; for (const s of this.seats) { s.ready = s.again = false; s.input.flush(); s.input.tokens = 90; } for (const s of this.seats) this.sendStart(s, 0); this.sendRoom();
  }
  view(pid, w, m) { const M = this.g.m, role = M.role(pid), secret = M.humanBowls(); return { w: veil(w, role, secret), m: matchView(m, role, secret) }; }
  shot() { const g = this.g, { log, model, ...m } = g.m.s; void log; void model; const { people, ...w } = g.w.s, q = g.qw = share({ ...w, ball0: w.ball0 && { ...w.ball0, path: undefined } }, g.qw, Q), P = g.qp = share(people, g.qp, 1000); g.qm = share(m, g.qm, 1000); return [{ ...q, people: P }, g.qm]; }
  /** The other player's held buttons, only where both can see each other act: running between the wickets. */
  other(pid) { const c = this.g.cmds[1 - pid]; return this.g.m.M.duo && c ? packCmd({ ...c, r: 0, plan: null }) : null; }
  sendStart(s, eid) { const g = this.g, [w, m] = this.shot(), v = this.view(s.pid, w, m); g.sh[s.pid] = v; this.hub.send(s.conn, { t: 'start', match: this.match, mode: this.mode, cfg: g.cfg, o: g.mo, k: w.tick, w: v.w, m: v.m, a: s.input.ack, e: g.ev.filter((e) => e[0] > eid && e[0] <= g.sent), paused: this.phase === 'paused' }); }
  step(now) {
    const g = this.g, P = {}; for (const s of this.seats) P[s.pid] = s.input.next(); g.cmds = P; g.w.step(g.m.pre(P)); for (const e of g.w.events) if (e.type === 'result') this.tally(e); for (const e of g.w.events) g.ev.push([++g.eid, quant(e, 1000)]); if (!g.over) g.m.post(g.w.events); if (g.ev.length > EV_KEEP) g.ev.splice(0, g.ev.length - EV_KEEP); g.tick++;
    if (!g.over && g.m.done) { g.over = 1; this.finish(); } else if (g.over && ++g.over > AFTER) { this.snap(); this.phase = 'ended'; this.touched = now; for (const s of this.seats) { s.input.flush(); this.sendEnd(s); } return this.sendRoom(); } if ((g.tick + this.slot) % SNAP_EVERY === 0) this.snap();
  }
  snap() { const g = this.g, [w, m] = this.shot(), e = []; for (let i = g.ev.length - 1; i >= 0 && g.ev[i][0] > g.sent; i--) e.unshift(g.ev[i]); g.sent = g.eid; for (const s of this.seats) { if (!s || !s.conn) continue; const v = this.view(s.pid, w, m), old = g.sh[s.pid]; g.sh[s.pid] = v; this.hub.send(s.conn, { t: 's', k: w.tick, w: diff(old.w, v.w), m: diff(old.m, v.m), a: s.input.ack, d: Math.min(s.input.low, 60), c: this.other(s.pid) || undefined, e: e.length ? e : undefined }); } }
  // ---- results. Only what this process measured is ever recorded.
  tally(e) { const g = this.g, m = g.m, up = (p, k, v) => { if (p >= 0 && v > (g.best[p][k] || 0)) g.best[p][k] = v; }, bat = [0, 1].find((p) => m.role(p) === 'striker') ?? -1, bowl = [0, 1].find((p) => m.role(p) === 'bowler') ?? -1; if (this.mode !== 'gully') { if (e.runs === 6) up(bat, 'longest_six', e.carry); up(bowl, 'fastest_ball', e.ball.kph); } }
  finish() {
    const g = this.g, s = g.m.s, r = s.result, rec = [], put = (pid, board, value, unit, detail = this.mode) => rec.push({ board, pid, value, unit, detail }); this.wins = this.wins.map((w, i) => w + (g.m.M.duo ? (r.win ? 1 : 0) : r.side === i ? 1 : 0));
    for (const p of [0, 1]) { const b = g.best[p]; if (b.longest_six) put(p, 'longest_six', b.longest_six, 'm'); if (b.fastest_ball) put(p, 'fastest_ball', b.fastest_ball, 'km/h'); if (this.mode === 'sixduel' && s.tally[p].sixes) put(p, 'derby', s.tally[p].sixes, 'sixes'); }
    if (!g.m.M.kind && this.mode !== 'gully') { if (g.m.M.duo) { put(0, 'partnership', Math.max(g.m.I.partner.runs, g.m.I.stand || 0), 'runs'); if (r.win) put(0, 'chase', g.m.I.target, 'runs'); } else for (const I of s.inn) { const p = s.names.indexOf(I.team), n = I.bats.reduce((a, b) => a + b.runs, 0), balls = I.bats.reduce((a, b) => a + b.balls, 0); if (n) put(p, 'most_runs', Math.max(...I.bats.map((b) => b.runs)), 'runs'); if (balls >= 6) put(p, 'strike_rate', n / balls * 100, ''); if (I.target != null && I.runs >= I.target) put(p, 'chase', I.target, 'runs'); } }
    for (const q of rec) if (q.value > 0) this.hub.record({ board: q.board, name: this.seats[q.pid].name, partner: this.seats[1 - q.pid].name, value: Math.round(q.value * 100) / 100, unit: q.unit, detail: q.detail });
  }
  sendEnd(s) { const m = this.g.m, r = m.s.result, N = m.s.names; let text; if (m.M.duo) text = r.win ? `Chased together: ${r.own[0]} and ${r.own[1]}` : `${Math.max(1, r.need)} short`; else if (r.side < 0) text = 'Nothing between you.'; else text = this.mode === 'sixduel' ? `${N[r.side]} won, ${m.s.tally[r.side].sixes} sixes to ${m.s.tally[1 - r.side].sixes}` : this.mode === 'trick' ? `${N[r.side]} won, ${m.s.tally[r.side].points} to ${m.s.tally[1 - r.side].points}` : `${N[r.side]} won by ${r.by}`; this.hub.send(s.conn, { t: 'end', match: this.match, result: { duo: !!m.M.duo, win: !!r.win, side: r.side ?? -1, text }, wins: this.wins }); }
  all(d) { for (const s of this.seats) if (s && s.conn) this.hub.send(s.conn, d); }
  sendRoom() { this.all({ t: 'room', code: this.code, phase: this.phase, mode: this.mode, opts: this.opts, host: this.host, wins: this.wins, players: this.seats.filter(Boolean).map((s) => ({ pid: s.pid, name: s.name, wear: s.wear, ready: s.ready, again: s.again, away: !s.conn, ping: s.ping })) }); }
  sweep(now, idle) { for (const s of this.seats) if (s && s.away && now - s.away > this.hub.reserve * 1000) { this.leave(s.pid, now, 'timeout'); if (this.closed) return; } if (this.phase !== 'running' && this.phase !== 'paused' && now - this.touched > idle) { this.all({ t: 'closed', reason: 'idle' }); for (const s of this.seats) if (s && s.conn) s.conn.room = null; this.hub.close(this); } }
}
