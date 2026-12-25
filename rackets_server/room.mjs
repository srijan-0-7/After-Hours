// One private court: cricket's seats, readiness, pauses and rematches around an authoritative racket Session. Every point and record comes from here.
import { randomBytes } from 'node:crypto';
import { Room as Base } from '../cricket_server/room.mjs';
import { NET_MODES, Session } from '../site/rackets/modes/session.js';
import { LEVELS } from '../site/rackets/sim/ai.js';
import { SNAP_EVERY, diff, packCmd, quant, secret, share, veil } from '../site/rackets/net/protocol.js';
import { Input } from './input.mjs';
const EV_KEEP = 400, AFTER = 90, Q = 1e5, pick = (v, L, d) => (L.includes(v) ? v : d);
export class Room extends Base {
  constructor(hub, code, now, sport) { super(hub, code, now); this.sport = sport; this.mode = 'versus'; this.opts = this.clean(); }
  input(now) { return new Input(now); }
  modes() { return NET_MODES[this.sport]; }
  clean(o) { o = o && typeof o === 'object' && !Array.isArray(o) ? o : {}; const tt = this.sport === 'tt'; return { to: pick(o.to, tt ? [11, 21] : [11, 15, 21], 11), games: pick(o.games, tt ? [1, 3, 5] : [1, 3], 3), level: Object.hasOwn(LEVELS, o.level) ? o.level : 'intermediate' }; }
  seat(conn, name, hand, now, d = {}) { super.seat(conn, name, hand, now, d); Object.assign(this.seats[conn.pid], { assist: pick(d.assist, [0, 0.6, 1], 0.6), foot: pick(d.foot, [0, 0.6, 1], 0.6) }); }
  start() {
    const seed = randomBytes(4).readUInt32LE(0) >>> 1, duo = this.mode === 'duo', S = this.seats, each = (k, d) => (duo ? [S[0][k], d, S[1][k], d] : [S[0][k], S[1][k]]), o = this.opts, so = { sport: this.sport, names: duo ? [`${S[0].name.slice(0, 6)} & ${S[1].name.slice(0, 6)}`, 'House pair'] : S.map((s) => s.name), to: o.to, games: o.games, level: o.level, first: seed & 1, hands: each('hand', 1), assist: each('assist', 0), foot: each('foot', 0) }, m = new Session(this.mode, { ...so, seed });
    this.g = { m, w: m.world, o: so, ev: [], eid: 0, sent: 0, over: 0, tick: 0, sh: [null, null], C: {} }; this.phase = 'running'; this.match++; for (const s of S) { s.ready = s.again = false; s.input.flush(); s.input.tokens = 90; } for (const s of S) this.sendStart(s, 0); this.sendRoom();
  }
  id(pid) { return this.mode === 'duo' ? pid * 2 : pid; }
  shot() { const g = this.g, { log, ...m } = g.m.s; void log; g.qw = share(g.w.s, g.qw, Q); g.qm = share(m, g.qm, 1000); return [g.qw, g.qm]; }
  /** Last commands of everybody else, for the other side's prediction. */
  others(pid) { const me = this.id(pid), L = []; for (const p of this.g.w.s.pl) { const c = this.g.C[p.id]; if (p.id !== me && c) L.push([p.id, packCmd(secret(p, me) ? { ...c, ax: 0, az: 0.7, sx: 0 } : c)]); } return L; }
  sendStart(s, eid) { const g = this.g, [w, m] = this.shot(), v = g.sh[s.pid] = { w: veil(w, this.id(s.pid)), m }; this.hub.send(s.conn, { t: 'start', match: this.match, mode: this.mode, o: g.o, k: w.tick, w: v.w, m, a: s.input.ack, e: g.ev.filter((e) => e[0] > eid && e[0] <= g.sent), paused: this.phase === 'paused' }); }
  step(now) {
    const g = this.g, P = {}; for (const s of this.seats) P[this.id(s.pid)] = s.input.next(); g.C = g.m.pre(P); g.w.step(g.C); for (const e of g.w.events) g.ev.push([++g.eid, quant(e, 1000)]); if (!g.over) g.m.post(g.w.events); if (g.ev.length > EV_KEEP) g.ev.splice(0, g.ev.length - EV_KEEP); g.tick++;
    if (!g.over && g.m.done) { g.over = 1; this.finish(); } else if (g.over && ++g.over > AFTER) { this.snap(); this.phase = 'ended'; this.touched = now; for (const s of this.seats) { s.input.flush(); this.sendEnd(s); } return this.sendRoom(); } if ((g.tick + this.slot) % SNAP_EVERY === 0) this.snap();
  }
  snap() { const g = this.g, [w, m] = this.shot(), e = []; for (let i = g.ev.length - 1; i >= 0 && g.ev[i][0] > g.sent; i--) e.unshift(g.ev[i]); g.sent = g.eid; for (const s of this.seats) { if (!s || !s.conn) continue; const v = { w: veil(w, this.id(s.pid)), m }, old = g.sh[s.pid]; g.sh[s.pid] = v; this.hub.send(s.conn, { t: 's', k: w.tick, w: diff(old.w, v.w), m: diff(old.m, v.m), a: s.input.ack, d: Math.min(s.input.low, 60), c: this.others(s.pid), e: e.length ? e : undefined }); } }
  // ---- results: only what this process counted is ever recorded
  finish() {
    const g = this.g, s = g.m.s, W = g.w.s, sp = this.sport, tt = sp === 'tt', K = g.m.M.kind, duo = this.mode === 'duo', put = (pid, b, value, unit) => { if (value > 0) this.hub.record({ board: `${sp}_${b}`, name: this.seats[pid].name, partner: this.seats[1 - pid].name, value: Math.round(value * 10) / 10, unit, detail: this.mode }); };
    if (K === 'coop') { this.wins = this.wins.map((x) => x + 1); put(0, 'rally', s.points, 'shots'); } else if (duo) { if (s.win === 0) this.wins = this.wins.map((x) => x + 1); } else this.wins[s.win]++;
    for (const p of [0, 1]) { const t = W.pl[this.id(p)].stat; put(p, 'speed', tt ? t.best : t.smash, 'km/h'); if (tt) put(p, 'spin', t.spin, 'rpm'); if (K === 'match' && !duo) put(p, 'run', s.runTop[p], ''); } if (duo && s.win === 0) put(0, 'duo', W.score.hist.reduce((a, h) => a + h[0] - h[1], 0), '');
  }
  sendEnd(s) { const g = this.g, m = g.m, r = m.s, G = g.w.s.score.games, coop = m.M.kind === 'coop', duo = this.mode === 'duo', text = coop ? `Your longest rally: ${r.points} shots.` : duo ? (r.win === 0 ? `You beat the house pair ${G[0]} – ${G[1]}.` : `The house pair won ${G[1]} – ${G[0]}.`) : `${m.names[r.win]} won ${Math.max(...G)} – ${Math.min(...G)}.`; this.hub.send(s.conn, { t: 'end', match: this.match, result: { duo: coop || duo, win: r.win === 0, side: coop ? -1 : r.win, text }, wins: this.wins }); }
  sendRoom() { this.all({ t: 'room', sport: this.sport, code: this.code, phase: this.phase, mode: this.mode, opts: this.opts, host: this.host, wins: this.wins, players: this.seats.filter(Boolean).map((s) => ({ pid: s.pid, name: s.name, wear: s.wear, ready: s.ready, again: s.again, away: !s.conn, ping: s.ping })) }); }
}
