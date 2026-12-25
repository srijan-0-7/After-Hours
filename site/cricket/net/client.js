// Two-player client. The server runs the match; this side runs the same engine a little ahead with the commands it has sent, and corrects itself
// with every snapshot. No DOM; WebSocket and clock can be injected, so the same class runs in the Node tests.
import { TICK } from '../core/config.js';
import { World } from '../sim/world.js';
import { Match, worldCfg } from '../modes/match.js';
import { MAX_BATCH, PROTO, REDUNDANT, RESERVE_S, SEND_EVERY, packCmd, patch, unpackCmd } from './protocol.js';
const MS = TICK * 1000, MAX_PENDING = 90, TAU = 70, TOLD = new Set(['result', 'drop', 'runout', 'caught', 'ends']);
const clone = (o) => JSON.parse(JSON.stringify(o));
export class NetClient {
  constructor({ WebSocket: WS = globalThis.WebSocket, now = () => performance.now() } = {}) { this.WS = WS; this.now = now; this.fns = {}; this.ws = null; this.state = 'idle'; this.room = null; this.pid = -1; this.code = ''; this.token = ''; this.eid = 0; this.seq = 0; this.ping = null; this.queue = []; this.tries = 0; this.reserve = RESERVE_S; this.quit = false; this.stats = { rx: 0, tx: 0, fixes: 0, sum: 0, max: 0, snaps: 0, jumps: 0 }; this.clear(); }
  clear() { this.world = null; this.mode = null; this.shadow = null; this.ms = null; this.pending = []; this.acc = 0; this.rate = 1; this.sinceSend = 0; this.heard = new Map(); this.off = {}; this.match = null; this.log = []; this.remote = null; }
  on(ev, fn) { (this.fns[ev] ||= []).push(fn); }
  emit(ev, d) { for (const f of this.fns[ev] || []) f(d); }
  set(s) { if (this.state !== s) { this.state = s; this.emit('state', s); } }

  // ---- connection
  connect(url) { this.url = url; this.quit = false; this.open(); return this; }
  open() {
    clearTimeout(this.timer); const again = !!this.token; this.set(again ? 'reconnecting' : 'connecting'); let ws; try { ws = new this.WS(this.url); } catch { return this.down(); } this.ws = ws; this.heardAt = this.now();
    ws.onopen = () => { if (ws !== this.ws) return; this.heardAt = this.now(); if (again) this.raw({ t: 'resume', v: PROTO, code: this.code, token: this.token, eid: this.eid }); else { this.tries = 0; this.set('online'); } for (const d of this.queue.splice(0)) this.raw(d); this.sendPing(); };
    ws.onmessage = (m) => { if (ws !== this.ws) return; this.heardAt = this.now(); const s = String(m.data); this.stats.rx += s.length; let d; try { d = JSON.parse(s); } catch { return; } this.receive(d); }; ws.onerror = () => {}; ws.onclose = () => { if (ws === this.ws) this.down(); };
    if (!this.beat) { this.beat = setInterval(() => { if (!this.ws) return; if (this.ws.readyState === 1) this.sendPing(); if (this.now() - this.heardAt > 6000) { const w = this.ws; this.ws = null; try { w.close(); } catch { /* gone */ } this.down(); } }, 1000); this.beat.unref?.(); }
  }
  down() { this.ws = null; if (this.quit) return; this.ping = null; if (!this.token) { this.set('offline'); return this.emit('error', { code: 'offline', text: 'The room server did not answer.' }); } if (!this.lostAt) { this.lostAt = this.now(); this.emit('lost'); } if (this.now() - this.lostAt > this.reserve * 1000) return this.gone('expired'); this.pending.length = 0; this.set('reconnecting'); this.timer = setTimeout(() => this.open(), Math.min(4000, 250 * 2 ** this.tries++)); }
  gone(reason) { this.token = this.code = ''; this.room = null; this.pid = -1; this.lostAt = 0; this.eid = 0; this.clear(); this.set(this.ws ? 'online' : 'offline'); this.emit('closed', { reason }); }
  raw(d) { if (!this.ws || this.ws.readyState !== 1) return false; const s = JSON.stringify(d); this.stats.tx += s.length; this.ws.send(s); return true; }
  ask(d) { if (!this.raw(d)) this.queue.push(d); }
  sendPing() { this.raw({ t: 'p', c: Math.round(this.now() * 10) / 10, ...(this.ping === null ? {} : { r: Math.round(this.ping) }) }); }
  close() { this.quit = true; clearTimeout(this.timer); clearInterval(this.beat); this.beat = null; const w = this.ws; this.ws = null; if (w) try { w.close(); } catch { /* gone */ } this.token = ''; this.fns = {}; this.set('idle'); }
  // ---- room
  create(name, { mode, opts, hand, wear } = {}) { this.ask({ t: 'create', v: PROTO, name, mode, opts, hand, wear }); }
  join(code, name, { hand, wear } = {}) { this.ask({ t: 'join', v: PROTO, code, name, hand, wear }); }
  ready(v) { this.ask({ t: 'ready', v: !!v }); }
  setMode(id, opts) { this.ask({ t: 'mode', id, opts }); }
  rematch() { this.ask({ t: 'rematch' }); }
  lobby() { this.ask({ t: 'lobby' }); }
  leave() { this.queue.length = 0; if (this.token) this.raw({ t: 'leave' }); this.token = ''; }

  receive(d) {
    switch (d.t) {
      case 's': return this.snapshot(d);
      case 'p': { const r = this.now() - d.c; if (r >= 0 && r < 1e4) this.ping = this.ping === null ? r : this.ping + (r - this.ping) * 0.25; return; }
      case 'joined': this.code = d.code; this.token = d.token; this.pid = d.pid; this.seq = d.seq; this.reserve = d.reserve || RESERVE_S; this.tries = 0; this.lostAt = 0; this.pending.length = 0; this.set('room'); return;
      case 'room': this.room = d; if (d.phase === 'lobby') { this.clear(); this.eid = 0; this.set('room'); } else if (d.phase === 'ended') this.set('ended'); return this.emit('room', d);
      case 'start': return this.start(d);
      case 'pause': this.pending.length = this.sinceSend = 0; this.set('paused'); return this.emit('pause', d);
      case 'go': this.pending.length = this.sinceSend = 0; this.at = null; this.set('playing'); return this.emit('resume', d);
      case 'end': return this.emit('end', d); case 'left': return this.emit('left', d); case 'closed': return this.gone(d.reason);
      case 'error': if ((d.code === 'no-seat' || d.code === 'no-room') && this.state === 'reconnecting') return this.gone('expired'); return this.emit('error', d);
    }
  }
  start(d) {
    const same = this.match === d.match && this.world; if (!same) { this.clear(); this.eid = 0; } this.match = d.match; this.shadow = d.w; this.ms = d.m; this.pending.length = 0; this.off = {}; this.at = null; if (d.a !== undefined) this.seq = Math.max(this.seq, d.a);
    if (!same) { this.world = new World(worldCfg(d.mode, d.cfg)); this.mode = new Match(this.world, d.mode, d.o); } this.load(); this.set(d.paused ? 'paused' : 'playing'); this.emit(same ? 'again' : 'start', d); this.events(d.e);
  }
  load() { this.world.s = clone(this.shadow); this.mode.s = Object.assign(clone(this.ms), { log: this.log, model: this.mode.s.model }); }
  events(L) { if (L) for (const [id, e] of L) { if (id <= this.eid) continue; this.eid = id; if (e.type === 'result') this.mode.note(e); this.emit('event', e); } }
  snapshot(d) { if (!this.shadow) return; this.stats.snaps++; this.shadow = patch(this.shadow, d.w); this.ms = patch(this.ms, d.m); this.remote = d.c || null; this.rate = d.d > 6 ? 0.95 : d.d > 2 ? 0.98 : d.d < 1 ? 1.01 : 1; this.reconcile(d.a); this.events(d.e); }

  // ---- prediction
  step(q) { const P = { [this.pid]: unpackCmd(q) }; if (this.remote) P[1 - this.pid] = this.rc?.src === this.remote ? this.rc.c : (this.rc = { src: this.remote, c: unpackCmd(this.remote) }).c; this.world.step(this.mode.pre(P)); }
  send(cmd) {
    if (this.state !== 'playing' || !this.world || this.pending.length >= MAX_PENDING * 2) return; const q = packCmd(cmd), w = this.world; this.seq++; this.pending.push(this.seq, q); this.onBefore?.(w.s); this.step(q);
    for (const e of w.events) if (!TOLD.has(e.type)) { this.heard.set(e.type, w.s.tick); this.emit('sound', e); } this.onTick?.(); if (++this.sinceSend >= SEND_EVERY) this.flush();
  }
  flush() { const P = this.pending, n = Math.min(P.length >> 1, this.sinceSend + REDUNDANT, MAX_BATCH), c = []; for (let i = P.length - n * 2 + 1; i < P.length; i += 2) c.push(P[i]); if (c.length) this.raw({ t: 'i', s: this.seq, c }); this.sinceSend = 0; }
  /** Runs the ticks that are due. sample(t) gives the command for the tick that ends at clock time t. */
  advance(now, sample) { if (this.state !== 'playing') { this.at = now; return; } this.acc += Math.min(250, now - (this.at ?? now)) * this.rate; this.at = now; let n = 0; while (this.acc >= MS && n++ < 15) { this.acc -= MS; this.send(sample(now - this.acc)); } if (n >= 15) this.acc = 0; }
  alpha() { return this.state === 'playing' ? Math.min(1, this.acc / MS) : 1; }
  /** True when prediction already made this sound (event ticks are the same on both sides). */
  heardIt(e) { const t = this.heard.get(e.type); return t !== undefined && Math.abs(t - e.tick) < 8; }
  spots(s) { const o = { ball: s.ball.p.slice(), eye: s.eye.p.slice(), bat: s.bat.p.slice() }; for (const p of s.people) o[p.id] = [p.x, 0, p.z]; return o; }
  reconcile(ack) {
    const P = this.pending, a = this.spots(this.world.s), had = P.length > 0; let n = 0; while (n < P.length && P[n] <= ack) n += 2; P.splice(0, n); this.load(); for (let i = 1; i < P.length; i += 2) this.step(P[i]);
    const b = this.spots(this.world.s), fix = {}; let d0 = 0; for (const k in b) { const d = [0, 1, 2].map((i) => a[k][i] - b[k][i]), l = Math.hypot(...d); if (k === '0') d0 = l; if (l < 1e-6) continue; const snap = l > (k === 'ball' ? 9 : 2); if (snap) { delete this.off[k]; this.stats.jumps++; } else { const o = this.off[k] ||= [0, 0, 0]; for (let i = 0; i < 3; i++) o[i] += d[i]; } fix[k] = d; } if (had) { this.stats.fixes++; this.stats.sum += d0; this.stats.max = Math.max(this.stats.max, d0); } this.onFix?.(fix);
  }
  /** What is left of old corrections, fading out. */
  fade(dt) { const m = Math.exp(-dt * 1000 / TAU); for (const k in this.off) { const o = this.off[k]; let l = 0; for (let i = 0; i < 3; i++) { o[i] *= m; l += Math.abs(o[i]); } if (l < 1e-4) delete this.off[k]; } return this.off; }
}
