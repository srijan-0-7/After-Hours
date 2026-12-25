// One court, two or four players, one ball. Everything that changes lives in `s`, which is plain JSON: that is what the network sends and a replay keeps.
import { BIT, G, STROKES, TICK, clamp, lerp, sideOf } from '../core/base.js';
import { newScore, scorePoint, servers } from './score.js';
import { TT } from '../tt/sport.js';
import { BAD } from '../bad/sport.js';
export const SPORTS = { tt: TT, bad: BAD };
const S0 = (w) => w.S.id === 'tt';
export const IDLE = Object.freeze({ mx: 0, mz: 0, ax: 0, az: 0.7, sx: 0, b: 0, f: 1 });

export class World {
  /** o: sport 'tt'|'bad', n players, to (points), games (best of), seed, first (team that serves), assist[], foot[], free (no score), hands[] */
  constructor(o = {}) {
    const S = this.S = SPORTS[o.sport || 'tt'], n = o.n || 2; this.events = []; this.cfg = { sport: S.id, n, to: o.to || S.points, games: o.games || 1, free: !!o.free, hold: o.hold || 0 };
    this.s = { tick: 0, t: 0, rng: (o.seed ?? 1) | 0, phase: 'ready', pt: 0, ball: { ...S.phys.ball0(), on: true, hid: 0, at: 0 }, last: -1, shots: 0, bounced: 0, touched: 0, serveOk: 0, sv: 0, gap: 0, match: 0, srv: 0, rcv: 1, lastHit: null, score: newScore(S.id, n, o.first || 0, this.cfg), pl: [], let: 0, win: -1, why: '' };
    for (let i = 0; i < n; i++) { const [x, z] = S.home(this, i, n); this.s.pl.push({ id: i, x, z, vx: 0, vz: 0, y: 0, vy: 0, ax: 0, az: 0.7, sx: 0, hand: o.hands?.[i] === -1 ? -1 : 1, b: 0, sw: null, st: 1, assist: o.assist?.[i] ?? 0.6, foot: o.foot?.[i] ?? 0.6, sp: 1, pow: 1, err: 0, read: 0.8, stat: { hits: 0, best: 0, smash: 0, spin: 0, faults: 0, fw: 0, bw: 0, serves: 0, servesIn: 0, chances: 0, returns: 0, long: 0, dt: 0, dn: 0 } }); }
    this.place();
  }
  team(id) { return id & 1; }
  emit(type, d) { this.events.push({ type, tick: this.s.tick, ...d }); }
  /** Everyone to the place where the next serve is played from. */
  place() { const s = this.s, v = servers(this); s.srv = v.srv; s.rcv = v.rcv; for (const p of s.pl) p.to = this.S.serveSpot(this, p.id); }
  /** Future of the ball, one entry per tick, until it is dead. The flight has no chance in it, so this is exactly what will happen if nobody plays it. */
  path() {
    const s = this.s, B = s.ball, k = B.hid + ':' + B.at; if (this._k === k && this._p) return this._p; const b = this.S.phys.copy(B), L = [], T = s.t; let bn = s.bounced, dead = false, own = s.shots === 1 && !s.serveOk && !s.sv && S0(this);
    L.push({ t: T, p: b.p, v: b.v, w: b.w, n: bn }); for (let i = 1; i < 260 && !dead; i++) { const ev = []; this.S.phys.step(b, TICK, ev); for (const e of ev) { if (e.k === 'table') { if (e.side === sideOf(this.toSide())) bn++; else if (own) own = false; else bn += 10; } if (e.k === 'floor') dead = true; } L.push({ t: T + i * TICK, p: b.p.slice(), v: b.v, w: b.w, n: bn }); } this._k = k; this._p = L; return L;
  }
  toSide() { return this.s.last < 0 ? 0 : 1 - this.team(this.s.last); }
  /** Ball at time t on the path: {t, p, n}. */
  at(t) { const L = this.path(), x = clamp((t - L[0].t) / TICK, 0, L.length - 1), i = Math.min(L.length - 2, Math.floor(x)); if (i < 0) return L[0]; const a = L[i], b = L[i + 1], k = x - i; return { t, p: [lerp(a.p[0], b.p[0], k), lerp(a.p[1], b.p[1], k), lerp(a.p[2], b.p[2], k)], n: k < 0.5 ? a.n : b.n, v: a.v, w: a.w }; }
  canPlay(p) { const s = this.s; return s.phase === 'rally' && s.last >= 0 && this.team(s.last) !== this.team(p.id) && this.S.live(this); }
  /** Best moment for player p to meet the ball, seen from now: {t, p, cost} or null. */
  ideal(p, from = this.s.t + 0.001) { return this.canPlay(p) ? this.S.ideal(this, p, from) : null; }

  step(cmds = {}) {
    const s = this.s, S = this.S; this.events.length = 0; const t0 = s.t, t1 = t0 + TICK; let hit = null; s.tick++; s.pt += TICK;
    for (const p of s.pl) this.player(p, cmds[p.id] || IDLE, t0, t1);
    for (const p of s.pl) if (p.sw?.k === 'swing' && !p.sw.done && p.sw.tc <= t1 && p.sw.tc > t0 - TICK * 2 && (!hit || p.sw.tc < hit.sw.tc)) hit = p;
    s.t = t1; const ev = [], B = s.ball;
    if (hit) { const f = clamp(hit.sw.tc - t0, 0, TICK); hit.sw.done = 1; this.fly(f, ev); const ok = s.phase === 'serve' || s.phase === 'toss' || this.canPlay(hit); if (hit.sw.p && ok) this.contact(hit, t0 + f); this.fly(TICK - f, ev); B.at = s.tick; }
    else this.fly(TICK, ev);
    for (const e of ev) { const { k, ...d } = e; this.emit(k, d); if (s.phase === 'rally') { if (k === 'table' && s.last >= 0) { const mine = e.side === sideOf(this.toSide()); s.bounced += mine ? 1 : 10; } const r = S.judge(this, e); if (r) this.end(r); } }
    S.after?.(this); this.flow();
  }
  fly(dt, ev) { const s = this.s, B = s.ball; if (dt <= 1e-7 || !B.on) return; if (s.phase === 'ready' || s.phase === 'serve' || s.phase === 'over') { const h = this.S.held(this, s.pl[s.srv]); if (h && !this.cfg.free) { B.p = h; B.down = B.rest = 0; B.v = [0, 0, 0]; B.w = this.S.id === 'tt' ? [0, 0, 0] : 0; if (B.d) B.d = [0, -1, 0]; return; } } this.S.phys.step(B, dt, ev); }

  player(p, c, t0, t1) {
    const s = this.s, S = this.S, sd = sideOf(p.id); p.ax = clamp(c.ax, -1, 1); p.az = clamp(c.az, 0, 1); p.sx = clamp(c.sx || 0, -1, 1); let mx = c.mx || 0, mz = c.mz || 0; const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; } let wx = mx * sd, wz = mz * sd;
    const V = S.speed * p.sp * (0.82 + 0.18 * Math.min(1, p.st * 2)), own = s.phase === 'rally'; let help = 0, tx = 0, tz = 0;
    if (own && p.foot > 0) { const g = this.guide(p, t0); if (g) { tx = g[0] - p.x; tz = g[1] - p.z; help = p.foot * (1 - Math.min(1, l) * (p.foot > 0.9 ? 0.5 : 0.85)); } } else if (!own && p.to && !this.cfg.free) { tx = p.to[0] - p.x; tz = p.to[1] - p.z; help = 0.75; wx *= s.phase === 'point' ? 0.4 : 0; wz *= s.phase === 'point' ? 0.4 : 0; if (s.phase === 'point' && s.pt < 0.7) help = 0; }
    if (help) { const d = Math.hypot(tx, tz); if (d > 0.02) { const k = help * Math.min(1, d * 5) / d; wx += tx * k; wz += tz * k; const m = Math.hypot(wx, wz); if (m > 1) { wx /= m; wz /= m; } } }
    const air = p.y > 0.001, a = (air ? 2 : S.accel) * TICK, dx = wx * V - p.vx, dz = wz * V - p.vz, m = Math.hypot(dx, dz), k = m > a ? a / m : 1; p.vx += dx * k; p.vz += dz * k; p.x += p.vx * TICK; p.z += p.vz * TICK;
    const [X, Z0, Z1] = S.area; if (Math.abs(p.x) > X) { p.x = Math.sign(p.x) * X; p.vx = 0; } const oz = p.z * sd; if (oz < Z0) { p.z = Z0 * sd; p.vz = 0; } else if (oz > Z1) { p.z = Z1 * sd; p.vz = 0; }
    if (S.jump) { if ((c.b & BIT.J) && !(p.b & BIT.J) && !air && s.phase === 'rally' && p.st > 0.06) { p.vy = S.jump; p.st -= 0.045; this.emit('jump', { id: p.id }); p.y = 0.002; } if (p.y > 0) { p.y += p.vy * TICK; p.vy -= G * TICK; if (p.y <= 0) { p.y = p.vy = 0; this.emit('land', { id: p.id }); } } }
    p.st = clamp(p.st + ((own ? 0.012 : 0.09) - Math.hypot(p.vx, p.vz) / S.speed * (own ? 0.022 : 0)) * TICK, 0, 1);
    this.strokes(p, c, t0, t1); p.b = c.b;
  }
  guide(p, t) { const s = this.s; if (this.canPlay(p)) { if (this.cfg.n > 2 && !this.S.mine(this, p)) return this.S.base(this, p); const k = s.ball.hid + ':' + s.ball.at; let g = this._g?.[p.id]; if (!g || g.k !== k) { const q = this.S.intercept(this, p, t); g = { k, q }; (this._g ||= {})[p.id] = g; } return g.q ? g.q.stand : this.S.base(this, p); } return this.S.base(this, p); }

  // ---- strokes: press = take the racket back, release = swing. The racket meets the ball LEAD seconds after the release.
  strokes(p, c, t0, t1) {
    const s = this.s, S = this.S, now = c.b & STROKES, was = p.b & STROKES, f = c.f === undefined ? 1 : c.f, te = t0 + f * TICK; let w = p.sw;
    if (w && w.k === 'swing' && t0 > w.tc + (w.done && w.p ? S.recover : S.recover + 0.08)) w = p.sw = null;
    const srv = s.srv === p.id && !this.cfg.free;
    if (srv && (s.phase === 'serve' || s.phase === 'toss')) return S.serve(this, p, now, was, te, t0);
    if (now && !was && (!w || w.k !== 'load') && !(w && !w.done)) { if (s.phase === 'rally' || s.phase === 'idle') p.sw = w = { k: 'load', b: now & -now, t0: te, c: 0 }; }
    if (w && w.k === 'load') { w.c = clamp((t1 - w.t0) / S.charge, 0, 1); if (now) w.b = now & -now === w.b || !(now & w.b) ? now & -now : w.b; else this.swing(p, te); }
  }
  swing(p, te) {
    const s = this.s, S = this.S, w = p.sw, tc = te + S.lead, I = this.ideal(p, te), q = { k: 'swing', b: w.b, t0: te, tc, c: w.c, done: 0, p: null, e: null, side: 1 }; p.sw = q; if (!I) { q.why = 'none'; this.emit('swing', { id: p.id, air: 1 }); return; }
    const e = tc - I.t, at = this.at(tc), W = S.window; q.e = e; q.side = S.sideFor(this, p, at.p); q.show = at.p; const r = S.reach(this, p, at.p, tc); if (Math.abs(e) > W[3] || r > 1 || !S.legal(this, at)) { q.why = r > 1 ? 'reach' : e < 0 ? 'early' : 'late'; this.emit('swing', { id: p.id, air: 1, why: q.why, e }); return; }
    q.p = at.p; q.r = Math.max(0, r); this.emit('swing', { id: p.id, e });
  }
  contact(p, t) {
    const s = this.s, S = this.S, B = s.ball, w = p.sw, serve = s.phase !== 'rally'; const h = S.hit(this, p, w, serve); if (!h) { w.p = null; return; } w.p = B.p.slice(); w.n = h.n; w.V = h.V; w.name = h.name; B.hid++; B.at = s.tick; s.last = p.id; s.bounced = 0; s.touched = 0; s.shots = serve ? 1 : s.shots + 1; s.serveOk = serve ? 0 : 1; s.sv = 0; void t;
    const kmh = S.speedOf(B) * 3.6, rpm = S.spinOf(B), st = p.stat; st.hits++; if (kmh > st.best) st.best = kmh; if (kmh > st.smash && h.name.endsWith('Smash')) st.smash = kmh; if (rpm > st.spin) st.spin = rpm; if (serve) { st.serves++; s.phase = 'rally'; s.pt = 0; } else { st.returns++; if (w.e !== null) { st.dt += w.e; st.dn++; } } p.st = clamp(p.st - S.cost(w), 0, 1); s.lastHit = { id: p.id, name: h.name, side: w.side, kmh, rpm, spin: h.spin || 0, e: w.e, serve };
    this.emit('hit', { ...s.lastHit, p: B.p.slice(), c: w.c }); if (st.long < s.shots) for (const q of s.pl) q.stat.long = Math.max(q.stat.long, s.shots);
  }
  end(r) { // r = {win: team, why} or {let: 1}
    const s = this.s; if (s.phase !== 'rally') return; s.pt = 0; if (r.let) { s.phase = 'point'; s.win = -1; s.why = 'let'; s.let = 1; return this.emit('let', {}); }
    s.win = r.win; s.why = r.why; const L = s.pl[s.last]; if (this.team(s.last) === r.win) { if (s.shots > 1) L.stat[s.lastHit.side > 0 ? 'fw' : 'bw']++; } else if (s.shots > 1) L.stat.faults++;
    if (s.shots >= 1 && !(this.team(s.last) !== r.win && s.shots === 1)) s.pl[s.srv].stat.servesIn += s.shots >= 1 ? 1 : 0; for (const p of s.pl) if (this.team(p.id) !== this.team(s.last) && this.team(s.last) === r.win) p.stat.chances++;
    if (this.cfg.free) { s.phase = 'idle'; return this.emit('end', { win: r.win, why: r.why, shots: s.shots }); }
    s.phase = 'point'; const o = scorePoint(this, r.win); this.emit('point', { win: r.win, why: r.why, shots: s.shots, pts: s.score.pts.slice(), id: s.last }); if (o.game) { this.emit('game', { win: r.win, games: s.score.games.slice(), hist: s.score.hist.slice() }); s.gap = 1; } if (o.match) s.match = 1;
  }
  flow() {
    const s = this.s; if (this.cfg.free) return; if (s.phase === 'point' && s.pt > (s.gap ? 3.4 : s.let ? 1.1 : 1.7) + this.cfg.hold) { s.pt = 0; s.let = 0; s.gap = 0; if (s.match) { s.phase = 'over'; return this.emit('match', { win: s.win }); } s.phase = 'ready'; s.last = -1; s.bounced = 0; s.shots = 0; for (const p of s.pl) p.sw = null; this.place(); }
    else if (s.phase === 'ready' && s.pt > 0.55 && (s.pt > 1.5 || s.pl.every((p) => !p.to || Math.hypot(p.x - p.to[0], p.z - p.to[1]) < 0.12))) { s.phase = 'serve'; s.pt = 0; this.emit('ready', { id: s.srv }); }
  }
  /** Practice: put a ball in play from the far side. */
  feed(b) { const s = this.s; Object.assign(s.ball, this.S.phys.ball0(), b, { hid: s.ball.hid + 1, at: s.tick, down: 0, rest: 0 }); s.last = 1; s.phase = 'rally'; s.pt = 0; s.shots = 1; s.bounced = 0; s.serveOk = 1; this.emit('feed', { p: b.p.slice() }); }
}
