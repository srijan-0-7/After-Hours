// Two-player client of the racket games: cricket's connection, seats and prediction loop around this engine. The server runs the match and is always right.
import { NetClient as Base } from '../../cricket/net/client.js';
import { Session } from '../modes/session.js';
import { PROTO, SEND_EVERY, packCmd, patch, unpackCmd } from './protocol.js';
const TOLD = new Set(['point', 'game', 'match', 'end', 'let']), clone = (o) => JSON.parse(JSON.stringify(o)), key = (e) => e.type + (e.id ?? e.side ?? '');
export class NetClient extends Base {
  constructor(sport, o) { super(o); this.sport = sport; }
  /** Which player of the world is ours: the two friends of a doubles pair are 0 and 2. */
  get id() { return this.session?.M.n > 2 ? this.pid * 2 : this.pid; }
  clear() { super.clear(); this.session = null; }
  create(name, o = {}) { this.ask({ t: 'create', v: PROTO, name, sport: this.sport, ...o }); }
  join(code, name, o = {}) { this.ask({ t: 'join', v: PROTO, code, name, sport: this.sport, ...o }); }
  start(d) {
    const same = this.match === d.match && this.world; if (!same) { this.clear(); this.eid = 0; } this.match = d.match; this.shadow = d.w; this.ms = d.m; this.pending.length = 0; this.off = {}; this.at = null; this.remote = null; if (d.a !== undefined) this.seq = Math.max(this.seq, d.a);
    if (!same) { this.session = new Session(d.mode, d.o); this.session.ais = []; this.world = this.session.world; } this.load(); this.set(d.paused ? 'paused' : 'playing'); this.emit(same ? 'again' : 'start', d); this.events(d.e);
  }
  load() { const w = this.world; w.s = clone(this.shadow); w._k = w._p = w._g = null; Object.assign(this.session.s, clone(this.ms)); }
  events(L) { if (L) for (const [id, e] of L) { if (id <= this.eid) continue; this.eid = id; this.emit('event', e); } }
  snapshot(d) { if (!this.shadow) return; this.stats.snaps++; this.shadow = patch(this.shadow, d.w); this.ms = patch(this.ms, d.m); if (d.c) this.remote = d.c.map(([id, q]) => [id, unpackCmd(q)]); this.rate = d.d > 6 ? 0.95 : d.d > 2 ? 0.98 : d.d < 1 ? 1.01 : 1; this.reconcile(d.a); this.events(d.e); }
  step(q) { const P = { [this.id]: unpackCmd(q) }; if (this.remote) for (const [id, c] of this.remote) P[id] = c; this.world.step(P); }
  send(cmd) {
    if (this.state !== 'playing' || !this.world || this.pending.length >= 180) return; const q = packCmd(cmd), w = this.world; this.seq++; this.pending.push(this.seq, q); this.onBefore?.(w.s); this.step(q);
    for (const e of w.events) if (!TOLD.has(e.type)) { const t = this.heard.get(key(e)); if (t !== undefined && Math.abs(t - e.tick) < 8) continue; this.heard.set(key(e), e.tick); this.emit('sound', e); } this.onTick?.(); if (++this.sinceSend >= SEND_EVERY) this.flush();
  }
  heardIt(e) { const t = this.heard.get(key(e)); return t !== undefined && Math.abs(t - e.tick) < 8; }
  spots(s) { const o = { ball: s.ball.p.slice() }; for (const p of s.pl) o[p.id] = [p.x, p.y, p.z]; return o; }
}
