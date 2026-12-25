// Two-player client: predicts its own player on a local World, reconciles with the server, interpolates everybody else.
// No DOM. WebSocket and clock are injectable, so the same class runs in Node tests.
import { DT, G, BALL } from '../core/config.js';
import { World } from '../sim/world.js';
import { MAX_BATCH, PROTO, REDUNDANT, RESERVE_S, SEND_EVERY, applyLock, packCmd, patch, unpackCmd } from './protocol.js';

const TICK_MS = DT * 1000, MAX_PENDING = 180, KEEP = 40;                      // two entries per unacknowledged tick (1.5 s) before prediction waits
const TAU_FIX = 34, TAU_SWAP = 80, SNAP_P = 1.6, SNAP_B = 6;                  // ms decay (95% in about 100 ms), metres that count as a teleport
const OWN_SOUND = new Set(['step', 'squeak', 'jump', 'land', 'dribble', 'move', 'release', 'fake', 'pass']), BALL_SOUND = new Set(['bounce', 'rim', 'board', 'net']);
const mix = (a, b, t) => a + (b - a) * t, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const nowMs = () => performance.now();
const byId = (L, id) => { for (let i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; };

export class NetClient {
  constructor({ WebSocket: WS = globalThis.WebSocket, now = nowMs } = {}) {
    this.WS = WS; this.now = now; this.fns = {}; this.url = ''; this.ws = null; this.state = 'idle'; this.room = null; this.pid = -1; this.code = ''; this.token = ''; this.eid = 0; this.ping = null; this.queue = []; this.tries = 0; this.reserve = RESERVE_S;
    this.timer = null; this.beat = null; this.quit = false; this.stats = { rx: 0, tx: 0, rxMsgs: 0, txMsgs: 0, fixes: 0, fixSum: 0, fixMax: 0, fixLast: 0, big: 0, snaps: 0, starvedView: 0 };
    this.clearMatch();
  }
  clearMatch() {
    this.world = null; this.shadow = null; this.hud = null; this.scene = null; this.lock = 0; this.remote = {}; this.pending = []; this.sinceSend = 0; this.rate = 1; this.acc = 0; this.lastTick = 0; this.prevP = null; this.prevB = new Map(); this.buf = []; this.line = null; this.jit = 8; this.delay = 100;
    this.off = new Map(); this.src = new Map(); this.late = []; this.heard = new Map(); this.view = { tick: 0, me: null, players: [], balls: [] }; this.shown = 0; this.viewAt = 0; this.mode = null; this.opts = null; this.result = null; this.paused = null;
  }
  on(ev, fn) { (this.fns[ev] ||= []).push(fn); return () => { this.fns[ev] = this.fns[ev].filter((f) => f !== fn); }; }
  emit(ev, d) { const L = this.fns[ev]; if (L) for (const f of L.slice()) f(d); }
  setState(s) { if (this.state !== s) { this.state = s; this.emit('state', s); } }

  // ---- connection
  connect(url) { this.url = url; this.quit = false; this.open(); return this; }
  open() {
    clearTimeout(this.timer); this.timer = null; const again = !!this.token; this.setState(again ? 'reconnecting' : 'connecting');
    let ws; try { ws = new this.WS(this.url); } catch (e) { return this.down(e); }
    this.ws = ws; this.heardAt = this.now();
    ws.onopen = () => { if (ws !== this.ws) return; this.heardAt = this.now(); if (again) this.raw({ t: 'resume', v: PROTO, code: this.code, token: this.token, eid: this.eid }); else { this.tries = 0; this.setState('online'); } const q = this.queue; this.queue = []; for (const d of q) this.raw(d); this.sendPing(); };
    ws.onmessage = (m) => { if (ws !== this.ws) return; this.heardAt = this.now(); const s = typeof m.data === 'string' ? m.data : String(m.data); this.stats.rx += s.length; this.stats.rxMsgs++; let d; try { d = JSON.parse(s); } catch { return; } this.receive(d); };
    ws.onerror = () => {}; ws.onclose = () => { if (ws === this.ws) this.down(); };
    if (!this.beat) { this.beat = setInterval(() => { if (!this.ws) return; if (this.ws.readyState === 1) this.sendPing(); if (this.now() - this.heardAt > 6000) { const w = this.ws; this.ws = null; try { w.close(); } catch { /* already gone */ } this.down(); } }, 1000); this.beat.unref?.(); }
  }
  down() {
    this.ws = null; if (this.quit) return; this.ping = null;
    if (!this.token) { this.setState('offline'); this.emit('error', { code: 'offline', text: 'The room server did not answer.' }); return; }
    if (!this.lostAt) this.lostAt = this.now(); if (this.now() - this.lostAt > this.reserve * 1000) return this.gone('expired');
    this.pending.length = 0; this.setState('reconnecting'); this.timer = setTimeout(() => this.open(), Math.min(4000, 250 * 2 ** this.tries++));
  }
  gone(reason) { this.token = ''; this.code = ''; this.room = null; this.pid = -1; this.lostAt = 0; this.eid = 0; this.clearMatch(); this.setState(this.ws ? 'online' : 'offline'); this.emit('closed', { reason }); }
  raw(d) { const s = JSON.stringify(d); if (!this.ws || this.ws.readyState !== 1) return false; this.stats.tx += s.length; this.stats.txMsgs++; this.ws.send(s); return true; }
  ask(d) { if (!this.raw(d) && d.t !== 'leave') this.queue.push(d); }
  sendPing() { this.raw({ t: 'p', c: Math.round(this.now() * 10) / 10, ...(this.ping === null ? {} : { r: Math.round(this.ping) }) }); }
  close() { this.quit = true; clearTimeout(this.timer); clearInterval(this.beat); this.beat = null; const w = this.ws; this.ws = null; if (w) try { w.close(); } catch { /* already gone */ } this.token = ''; this.clearMatch(); this.setState('idle'); }

  // ---- room actions
  create(name, { mode, opts, wear } = {}) { this.ask({ t: 'create', v: PROTO, name, mode, opts, wear }); }
  join(code, name, { wear } = {}) { this.ask({ t: 'join', v: PROTO, code, name, wear }); }
  ready(v = true) { this.ask({ t: 'ready', v: !!v }); }
  setMode(id, opts) { this.ask({ t: 'mode', id, opts }); }
  /** Mode-specific request: 'timeout' | 'skip' (horse, rush, trick), 'declare' with a list (trick). */
  action(k, v) { this.ask({ t: 'act', k, v }); }
  rematch() { this.ask({ t: 'rematch' }); }
  toLobby() { this.ask({ t: 'lobby' }); }
  setName(name) { this.ask({ t: 'name', name }); }
  leave() { this.queue.length = 0; if (this.token) { this.raw({ t: 'leave' }); this.gone('left'); } }

  // ---- messages
  receive(d) {
    switch (d.t) {
      case 's': return this.snapshot(d);
      case 'p': { const r = this.now() - d.c; if (r >= 0 && r < 1e4) { this.ping = this.ping === null ? r : mix(this.ping, r, r < this.ping ? 0.5 : 0.2); const o = d.s + r / 2 - this.now(); if (this.bestR === undefined || r <= this.bestR + 2) { this.clock = o; this.bestR = r; } else this.bestR += 1; this.emit('ping', this.ping); } return; }
      case 'joined': this.code = d.code; this.token = d.token; this.pid = d.pid; this.seq = d.seq; this.reserve = d.reserve || RESERVE_S; this.tries = 0; this.lostAt = 0; this.pending.length = 0; this.setState('room'); return this.emit('joined', d);
      case 'room': this.room = d; if (d.phase === 'lobby' && this.world) { this.clearMatch(); } if (d.phase === 'lobby') { this.eid = 0; this.setState('room'); } else if (d.phase === 'ended') this.setState('ended'); return this.emit('room', d);
      case 'start': return this.start(d);
      case 'pause': this.pending.length = this.sinceSend = 0; this.paused = { pid: d.pid, until: this.now() + d.left * 1000 }; this.setState('paused'); return this.emit('pause', d);
      case 'go': this.paused = null; this.pending.length = this.sinceSend = 0; this.line = null; this.lastTick = this.now(); this.setState('playing'); return this.emit('resume', d);
      case 'end': this.result = d.result; return this.emit('end', d);
      case 'left': return this.emit('left', d);
      case 'closed': return this.gone(d.reason);
      case 'error': if ((d.code === 'no-seat' || d.code === 'no-room') && this.state === 'reconnecting') this.gone('expired'); return this.emit('error', d);
    }
  }
  start(d) {
    const same = this.match === d.match && this.world; if (!same) { this.clearMatch(); if (this.match !== d.match) this.eid = 0; } this.match = d.match; this.mode = d.mode; this.opts = d.opts; this.hud = d.h; this.scene = d.x; this.lock = d.l || 0; this.remote = d.c || {};
    this.shadow = d.w; this.world = new World({ seed: 1 }); this.world.restore(d.w); this.pending.length = 0; this.buf.length = 0; this.line = null; this.lastTick = this.now(); this.off.clear(); this.src.clear(); this.prevP = null; this.prevB.clear();
    this.keep(d.k); if (d.a !== undefined) this.seq = Math.max(this.seq, d.a); this.setState(d.paused ? 'paused' : 'playing'); this.emit('start', d); this.events(d.e); this.update(this.now());
  }
  snapshot(d) {
    if (!this.shadow) return; this.stats.snaps++; this.shadow = patch(this.shadow, d.w); this.hud = patch(this.hud, d.h); this.scene = patch(this.scene, d.x); this.lock = d.l || 0; this.remote = d.c || this.remote;
    this.rate = d.d > 6 ? 0.95 : d.d > 2 ? 0.98 : d.d < 1 ? 1.01 : 1; this.keep(d.k); this.reconcile(d.a); this.events(d.e); this.emit('snapshot', d);
  }
  keep(k) { // interpolation buffer and arrival-time line
    this.buf.push({ k, s: JSON.parse(JSON.stringify({ players: this.shadow.players, balls: this.shadow.balls })) }); if (this.buf.length > KEEP) this.buf.shift();
    const o = this.now() - k * TICK_MS; if (this.line === null || Math.abs(o - this.line) > 1500) { this.line = o; this.shown = 0; } else { const e = o - this.line; this.line += e * (e < 0 ? 0.15 : 0.05); this.jit += (Math.abs(e) - this.jit) * 0.08; }
  }
  events(list) { if (list) for (const [id, e] of list) { if (id <= this.eid) continue; this.eid = id; this.emit('event', e); this.late.push(e); } if (this.late.length > 300) this.late.splice(0, this.late.length - 300); }

  // ---- prediction
  cmds(c) { const o = this._c ||= {}; for (const k in o) delete o[k]; for (const id in this.remote) o[id] = this._r?.[id]?.src === this.remote[id] ? this._r[id].c : (((this._r ||= {})[id] = { src: this.remote[id], c: unpackCmd(this.remote[id]) }).c); o[this.pid] = c; return o; }
  /** One local 60 Hz tick. Returns the command as simulated, or null when nothing is being played. */
  send(cmd) {
    if (this.state !== 'playing' || !this.world || this.pending.length >= MAX_PENDING) return null;
    const q = packCmd(cmd), c = applyLock(unpackCmd(q), this.lock), w = this.world, me = w.player(this.pid); this.seq++; this.pending.push(this.seq, q);
    if (me) this.prevP = { x: me.x, y: me.y, z: me.z, hl: me.hl.slice(), hr: me.hr.slice(), eye: me.eye }; for (const b of w.s.balls) { const o = this.prevB.get(b.id); if (o) { o[0] = b.p[0]; o[1] = b.p[1]; o[2] = b.p[2]; } else this.prevB.set(b.id, b.p.slice()); }
    w.step(this.cmds(c)); this.lastTick = this.now();
    for (const e of w.events) if (OWN_SOUND.has(e.type) ? e.player === this.pid : BALL_SOUND.has(e.type) && this.src.get(e.ball) !== 'buf') { if (e.ball !== undefined) this.heard.set(e.type + e.ball, w.s.tick); this.emit('sound', e); }
    if (++this.sinceSend >= SEND_EVERY) this.flushInput(); return c;
  }
  flushInput() { const P = this.pending, n = Math.min(P.length >> 1, this.sinceSend + REDUNDANT, MAX_BATCH), c = []; for (let i = P.length - n * 2 + 1; i < P.length; i += 2) c.push(P[i]); if (c.length) this.raw({ t: 'i', s: this.seq, c }); this.sinceSend = 0; }
  /** Convenience driver: calls sample() once per due tick, at the rate that keeps the server's buffer short. */
  advance(now, sample) {
    if (this.state !== 'playing') { this.at = now; return 0; } this.acc += Math.min(250, now - (this.at ?? now)) * this.rate; this.at = now; let n = 0;
    while (this.acc >= TICK_MS && n < 15) { this.acc -= TICK_MS; this.send(sample()); n++; } if (n === 15) this.acc = 0; return n;
  }
  reconcile(ack) {
    const w = this.world, P = this.pending, me = w.player(this.pid), had = P.length > 0, x = me?.x, y = me?.y, z = me?.z, old = this._o ||= new Map(); old.clear(); for (const b of w.s.balls) old.set(b.id, b.p);
    let n = 0; while (n < P.length && P[n] <= ack) n += 2; if (n) P.splice(0, n);
    const px = this.prevP && me ? [me.x - this.prevP.x, me.y - this.prevP.y, me.z - this.prevP.z] : null; w.restore(this.shadow); for (let i = 1; i < P.length; i += 2) w.step(this.cmds(applyLock(unpackCmd(P[i]), this.lock)));
    const q = w.player(this.pid); if (!q || !me) return;
    const dx = x - q.x, dy = y - q.y, dz = z - q.z, d = Math.hypot(dx, dy, dz), S = this.stats; if (had) { S.fixes++; S.fixSum += d; S.fixLast = d; if (d < SNAP_P) S.fixMax = Math.max(S.fixMax, d); else S.big++; if (S.list) S.list.push(d); }
    this.shift('p' + this.pid, dx, dy, dz, d > SNAP_P, TAU_FIX);
    if (px && d <= SNAP_P) { const o = this.prevP; o.x -= dx; o.y -= dy; o.z -= dz; for (const h of [o.hl, o.hr]) { h[0] -= dx; h[1] -= dy; h[2] -= dz; } } else this.prevP = null;
    for (const b of w.s.balls) { const p = old.get(b.id), v = this.prevB.get(b.id); if (!p) continue; const bx = p[0] - b.p[0], by = p[1] - b.p[1], bz = p[2] - b.p[2], bd = Math.hypot(bx, by, bz); if (v) { v[0] -= bx; v[1] -= by; v[2] -= bz; } if (this.src.get(b.id) !== 'buf') this.shift('b' + b.id, bx, by, bz, bd > SNAP_B, TAU_FIX); }
  }
  shift(k, x, y, z, snap, tau) { let o = this.off.get(k); if (!o) this.off.set(k, o = { x: 0, y: 0, z: 0, tau }); if (snap) { o.x = o.y = o.z = 0; return; } o.x += x; o.y += y; o.z += z; if (tau > o.tau || Math.hypot(o.x, o.y, o.z) < 0.02) o.tau = tau; }
  /** Authoritative clock of the simulation, in server ticks, for the instant being drawn. */
  get renderTick() { return this.shown; }
  serverNow() { return this.now() + (this.clock || 0); }

  // ---- presentation
  /** Build this.view for one rendered frame. */
  update(now = this.now()) {
    const w = this.world, V = this.view; if (!w) return V; const dt = Math.min(100, Math.max(0, now - (this.viewAt || now))); this.viewAt = now;
    const want = Math.max(60, Math.min(260, 60 + this.jit * 2.6)); this.delay += (want - this.delay) * (1 - Math.exp(-dt / 600));
    const live = this.state === 'playing' || this.state === 'ended'; if (live && this.line !== null) { const t = (now - this.line - this.delay) / TICK_MS; this.shown = Math.min(this.buf[this.buf.length - 1].k + 3, Math.max(this.shown, t)); }
    let A = this.buf[0], B = A; for (let i = this.buf.length - 1; i >= 0; i--) if (this.buf[i].k <= this.shown) { A = this.buf[i]; B = this.buf[i + 1] || A; break; }
    if (A === B && live && this.buf.length > 3) this.stats.starvedView++;
    const u = B.k > A.k ? Math.min(1, Math.max(0, (this.shown - A.k) / (B.k - A.k))) : 0, sec = Math.max(0, Math.min(0.06, (this.shown - A.k) * DT)), T = (B.k - A.k) * DT, al = this.state === 'playing' && this.prevP ? Math.min(1, Math.max(0, (now - this.lastTick) / TICK_MS)) : 1;
    V.tick = this.shown; V.me = null; const S = w.s;
    for (let i = 0; i < S.players.length; i++) {
      const p = S.players[i], o = V.players[i] ||= { hl: [0, 0, 0], hr: [0, 0, 0] }, hl = o.hl, hr = o.hr;
      if (p.id === this.pid) {
        const q = this.prevP, f = this.fade('p' + p.id, dt); Object.assign(o, p); o.hl = hl; o.hr = hr; const ox = f ? f.x : 0, oy = f ? f.y : 0, oz = f ? f.z : 0;
        if (q) { o.x = mix(q.x, p.x, al); o.y = mix(q.y, p.y, al); o.z = mix(q.z, p.z, al); o.eye = mix(q.eye, p.eye, al); for (let k = 0; k < 3; k++) { hl[k] = mix(q.hl[k], p.hl[k], al); hr[k] = mix(q.hr[k], p.hr[k], al); } } else for (let k = 0; k < 3; k++) { hl[k] = p.hl[k]; hr[k] = p.hr[k]; }
        o.x += ox; o.y += oy; o.z += oz; hl[0] += ox; hl[1] += oy; hl[2] += oz; hr[0] += ox; hr[1] += oy; hr[2] += oz; V.me = o;
      } else {
        const a = byId(A.s.players, p.id) || p, b = byId(B.s.players, p.id) || a, tele = Math.hypot(b.x - a.x, b.z - a.z) > 1.4, t = tele ? 0 : u; Object.assign(o, a); o.hl = hl; o.hr = hr;
        o.x = mix(a.x, b.x, t); o.y = mix(a.y, b.y, t); o.z = mix(a.z, b.z, t); o.yaw = a.yaw + wrap(b.yaw - a.yaw) * t; o.pitch = mix(a.pitch, b.pitch, t); o.eye = mix(a.eye, b.eye, t); o.stepD = b.stepD >= a.stepD ? mix(a.stepD, b.stepD, t) : a.stepD;
        for (let k = 0; k < 3; k++) { hl[k] = mix(a.hl[k], b.hl[k], t); hr[k] = mix(a.hr[k], b.hr[k], t); }
        const n = o._an ||= { k: '', t: 0, v: '' }; n.k = a.anim.k; n.v = a.anim.v; n.t = a.anim.t + sec; o.anim = n;
      }
    }
    V.players.length = S.players.length;
    for (let i = 0; i < S.balls.length; i++) {
      const b = S.balls[i], a = byId(A.s.balls, b.id), o = V.balls[i] ||= { p: [0, 0, 0], q: [0, 0, 0, 1] }, p = o.p, q = o.q, had = o.id === b.id, ox = p[0], oy = p[1], oz = p[2];
      const src = b.owner >= 0 && b.owner !== this.pid && a ? 'buf' : 'own', was = this.src.get(b.id);
      if (src === 'own') { const r = this.prevB.get(b.id), t = r && Math.hypot(r[0] - b.p[0], r[2] - b.p[2]) < 1 ? al : 1; Object.assign(o, b); o.p = p; o.q = q; for (let k = 0; k < 3; k++) p[k] = t < 1 ? mix(r[k], b.p[k], t) : b.p[k]; for (let k = 0; k < 4; k++) q[k] = b.q[k]; }
      else {
        const c = byId(B.s.balls, b.id) || a, tele = Math.hypot(c.p[0] - a.p[0], c.p[2] - a.p[2]) > 1.6, t = tele ? 0 : u; Object.assign(o, a); o.p = p; o.q = q; o.owner = b.owner; p[0] = mix(a.p[0], c.p[0], t); p[2] = mix(a.p[2], c.p[2], t);
        const s = u * T, r = T - s; p[1] = t && (a.st !== 'held' || c.st !== 'held') && T > 0 ? Math.max(BALL.R, Math.min(Math.max(a.p[1], c.p[1]) + 0.05, a.v[1] < 0 && c.v[1] > 0 ? Math.max(a.p[1] + a.v[1] * s - G * s * s / 2, c.p[1] - c.v[1] * r - G * r * r / 2) : mix(a.p[1], c.p[1], t))) : mix(a.p[1], c.p[1], t); // a bounce between two samples still touches the floor
        let d = 0; for (let k = 0; k < 4; k++) d += a.q[k] * c.q[k]; const sg = d < 0 ? -1 : 1; let l = 0; for (let k = 0; k < 4; k++) { q[k] = mix(a.q[k], c.q[k] * sg, t); l += q[k] * q[k]; } l = 1 / Math.sqrt(l || 1); for (let k = 0; k < 4; k++) q[k] *= l;
      }
      if (was !== src) { this.src.set(b.id, src); const k = 'b' + b.id; if (was && had) { const f = this.off.get(k); if (f) f.x = f.y = f.z = 0; const dx = ox - p[0], dy = oy - p[1], dz = oz - p[2]; this.shift(k, dx, dy, dz, Math.hypot(dx, dy, dz) > SNAP_B, TAU_SWAP); } }
      const f = this.fade('b' + b.id, was !== src ? 0 : dt); if (f) { p[0] += f.x; p[1] = Math.max(BALL.R, p[1] + f.y); p[2] += f.z; }
    }
    V.balls.length = S.balls.length;
    while (this.late.length && this.late[0].tick <= this.shown) { const e = this.late.shift(); if (OWN_SOUND.has(e.type) ? e.player !== this.pid : BALL_SOUND.has(e.type) && Math.abs((this.heard.get(e.type + e.ball) ?? -99) - e.tick) > 10) this.emit('sound', e); }
    return V;
  }
  fade(k, dt) { const o = this.off.get(k); if (!o) return null; const m = Math.exp(-dt / o.tau); o.x *= m; o.y *= m; o.z *= m; return o; }
}
export { unpackCmd };
