// An opponent that plays through the same command a human sends. It sees other players late, turns at a human rate and mistimes shots.
import { BALL, BTN, COURT, DT, HOOPS } from '../core/config.js';
import { flight } from '../physics/ball.js';
import { clamp, wrap } from '../sim/util.js';
import { profile } from './profiles.js';
import { blankModel, observe } from './model.js';
import { offBall, offence, resetOffence } from './offence.js';
import { defend, resetDefence } from './defence.js';

const RING = 32;
const newView = () => ({ id: -1, x: 0, z: 0, y: 0, vx: 0, vz: 0, yaw: 0, h: 1.86, reach: 2.4, hand: 1, has: false, k: 'idle', v: '', t: 0, up: false, stun: false });
const newBall = () => ({ id: -1, p: [0, 0, 0], v: [0, 0, 0], w: [0, 0, 0], st: 'free', owner: -1, from: -1, last: -1, kind: '', shooter: -1, touched: false });

/** What can be seen, stored for a moment and read back late. Only public body and ball state goes in, never commands, buffers or timers. */
class Eyes {
  constructor(delay) { this.delay = delay; this.f = Array.from({ length: RING }, () => ({ tick: -1, n: 0, q: [], b: newBall() })); }
  store(w, pid, ball) {
    const f = this.f[w.s.tick % RING]; f.tick = w.s.tick; f.n = 0;
    for (const p of w.s.players) {
      if (p.id === pid) continue; const q = f.q[f.n] || (f.q[f.n] = newView()); f.n++;
      q.id = p.id; q.x = p.x; q.y = p.y; q.z = p.z; q.vx = p.vx; q.vz = p.vz; q.yaw = p.yaw; q.h = p.h; q.reach = p.reach; q.hand = p.hand; q.has = p.ball >= 0; q.k = p.anim.k; q.v = p.anim.v; q.t = p.anim.t; q.up = !p.grounded; q.stun = p.stun > 0;
    }
    if (ball) copyBall(f.b, ball); else f.b.id = -1;
  }
  frame(tick, delay = this.delay) { for (let d = delay; d >= 0; d--) { const f = this.f[(((tick - d) % RING) + RING) % RING]; if (f.tick === tick - d) return f; } return this.f[tick % RING]; }
}
function copyBall(o, b) {
  o.id = b.id; for (let i = 0; i < 3; i++) { o.p[i] = b.p[i]; o.v[i] = b.v[i]; o.w[i] = b.w[i]; } o.st = b.st; o.owner = b.owner; o.from = b.from; o.last = b.last; o.kind = b.kind || '';
  const s = b.shot; o.shooter = s ? s.player : -1; o.touched = !!s && (s.rim > 0 || s.board > 0 || s.floor > 0 || s.pad > 0 || s.blocked !== undefined);
}

export class BasketballAI {
  constructor(profileId, pid, { seed = 1, level = 1, model } = {}) {
    this.profile = profile(profileId); this.pid = pid; this.level = level; this.rng = (seed * 7919 + pid * 104729 + 17) | 0; this.model = model || blankModel();
    const p = this.profile, n = clamp(1.35 - 0.35 * level, 0.6, 1.6); this.skill = { timing: p.timing * n, aim: p.aim * n, poise: p.poise }; this.react = clamp(Math.round(p.react * n), 6, 28);
    this.eyes = new Eyes(this.react); this.cmd = { mx: 0, mz: 0, yaw: 0, pitch: 0, b: 0, a: 0 };
    this.yawV = 0; this.pitV = 0; this.lookT = [0, 1.5, HOOPS[0].z]; this.lookY = null; this.lookP = 0; this.go = [0, 0]; this.path = { t: 0, x: 0, z: 0, y: 0, ok: false }; this.lastTick = -1;
    this.reset();
  }
  reset() { this.plan = null; this.sh = null; this.next = 0; this.pathTick = -99; this.jumpCd = 0; resetOffence(this); resetDefence(this); }
  rand() { this.rng = (this.rng + 0x6d2b79f5) | 0; let t = Math.imul(this.rng ^ (this.rng >>> 15), 1 | this.rng); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  gauss() { return Math.sqrt(-2 * Math.log(1 - this.rand() * 0.999999)) * Math.cos(2 * Math.PI * this.rand()); }

  /** Called every tick, before world.step. Returns the same command object each time. */
  think(w, info) {
    const c = this.cmd, p = w.player(this.pid); info = info || {}; c.a = 0; c.b = 0; c.mx = c.mz = 0; if (!p) return c;
    if (this.lastTick < 0) { c.yaw = p.yaw; c.pitch = p.pitch; }
    if (w.s.tick !== this.lastTick) { observe(this.model, w, p.team); this.lastTick = w.s.tick; }
    const ball = this.pickBall(w, p); this.eyes.store(w, this.pid, ball); this.p = p; this.w = w; this.info = info; this.hoop = HOOPS[info.hoop || 0];
    this.heavy = w.s.tick >= this.next; if (this.heavy) this.next = w.s.tick + 6;
    if (this.jumpCd > 0) this.jumpCd--;
    this.go[0] = this.go[1] = 0; this.look(this.hoop.x, 1.8, this.hoop.z);
    if (info.checking) { this.reset(); const o = ball && ball.owner >= 0 && ball.owner !== p.id ? w.player(ball.owner) : null; if (o) this.look(o.x, 1.3, o.z); return this.finish(p, c); }
    if (!ball) return this.finish(p, c);
    if (info.dead) { this.reset(); if (p.ball >= 0) this.moveTo(p.x * 0.5, this.hoop.z + 6.5, 0.45, 1); else { this.look(ball.p[0], ball.p[1], ball.p[2]); this.moveTo(p.x * 0.6, this.hoop.z + 5, 0.4, 1); } return this.finish(p, c); } // whistle: walk it back
    const mine = p.ball >= 0, f = this.f = this.eyes.frame(w.s.tick), mate = !mine && ball.owner >= 0 && w.player(ball.owner)?.team === p.team;
    const from = ball.from >= 0 ? w.player(ball.from) : null;
    if (mine) offence(this, w, p, info);
    else if (mate || ball.st === 'pass' && from && from.team === p.team && from !== p && (ball.kind === 'lob' || Math.hypot(ball.v[0], ball.v[2]) > 3.6)) offBall(this, w, p, info, ball);
    else {
      const o = f.b.owner >= 0 ? w.player(f.b.owner) : null; // who I believe has it
      if (o && o.team !== p.team) defend(this, w, p, info, ball); else this.loose(w, p, info, ball, f.b);
    }
    this.edges(p, mine);
    return this.finish(p, c);
  }
  pickBall(w, p) { if (p.ball >= 0) return w.ball(p.ball); let best = null, bs = 1e9; for (const b of w.s.balls) { if (b.dead) continue; const d = Math.hypot(b.p[0] - p.x, b.p[2] - p.z) - (b.owner >= 0 ? 3 : 0); if (d < bs) { bs = d; best = b; } } return best; }

  // ---- motor ------------------------------------------------------------
  look(x, y, z) { const t = this.lookT; t[0] = x; t[1] = y; t[2] = z; this.lookY = null; }
  lookYaw(yaw, pitch = 0) { this.lookY = yaw; this.lookP = pitch; }
  /** Run toward a point. effort 0..1, arrive = metres over which to slow down. */
  moveTo(x, z, effort = 1, arrive = 0.5) { const p = this.p, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz); if (d < 0.05) return 0; const k = Math.min(1, d / arrive) * effort / d; this.go[0] = dx * k; this.go[1] = dz * k; return d; }
  /** Match a velocity (m/s) given the top speed of the current gait. */
  moveVel(vx, vz, top) { const s = Math.hypot(vx, vz), k = s > top ? 1 / s : 1 / top; this.go[0] = vx * k; this.go[1] = vz * k; }
  press(bit) { if (!(this.p.pb & bit)) { this.cmd.b |= bit; return true; } return false; }
  hold(bit) { this.cmd.b |= bit; }
  jumpNow(over = 0.7) { const p = this.p; if (p.z + p.vz * 0.7 < -COURT.HL - over || Math.abs(p.x + p.vx * 0.7) > COURT.HW + over) return false; // would land out
    if (this.p.grounded && this.jumpCd <= 0 && this.press(BTN.JUMP)) { this.jumpCd = 24; return true; } return false; }
  /** Lines are real: brake before momentum carries the feet over one. */
  edges(p, mine) {
    const t = mine ? 0.55 : 0.24, m = mine ? 0.3 : 0.1, g = this.go; let hit = 0;
    if (Math.abs(p.x + p.vx * t) > COURT.HW - m && p.vx * p.x > 0 && (mine || Math.abs(p.x) < COURT.HW)) { g[0] = -Math.sign(p.x); g[1] *= 0.4; hit = 1; }
    if (p.z + p.vz * t < -COURT.HL + m && p.vz < 0 && (mine || p.z > -COURT.HL)) { g[1] = 1; if (!hit) g[0] *= 0.4; hit = 1; } if (hit) this.cmd.b &= ~BTN.SPRINT;
  }
  yawTo(x, z) { return Math.atan2(-(x - this.p.x), -(z - this.p.z)); }
  finish(p, c) {
    let ty, tp; if (this.lookY !== null) { ty = this.lookY; tp = this.lookP; } else { const t = this.lookT, dx = t[0] - p.x, dz = t[2] - p.z, d = Math.hypot(dx, dz); ty = d < 0.12 ? c.yaw : Math.atan2(-dx, -dz); tp = Math.atan2(t[1] - p.y - p.eye, Math.max(0.4, d)); }
    // a wrist: limited speed and limited acceleration, never a snap
    const max = this.profile.turn, ac = max * 9 * DT, want = clamp(wrap(ty - c.yaw) * 13, -max, max); this.yawV += clamp(want - this.yawV, -ac, ac); c.yaw = wrap(c.yaw + this.yawV * DT);
    const wp = clamp((tp - c.pitch) * 12, -max * 0.7, max * 0.7); this.pitV += clamp(wp - this.pitV, -ac, ac); c.pitch = clamp(c.pitch + this.pitV * DT, -1.4, 1.4);
    const s = Math.sin(c.yaw), k = Math.cos(c.yaw), gx = this.go[0], gz = this.go[1]; c.mx = gx * k - gz * s; c.mz = -gx * s - gz * k; return c;
  }

  // ---- loose balls ------------------------------------------------------
  /** First point on the believed flight that this body can reach in time. Works from the late image, so a rim bounce is only known after it is seen. */
  intercept(w, p, seen, lag) {
    if (w.s.tick - this.pathTick < 6) return this.path; this.pathTick = w.s.tick; const o = this.path, b = SIM; for (let i = 0; i < 3; i++) { b.p[i] = seen.p[i]; b.v[i] = seen.v[i]; b.w[i] = seen.w[i]; }
    const v = 5.4 * p.speedK, dt = 1 / 40; let t = -lag * DT; o.ok = false; o.t = 9;
    for (let i = 0; i < 150; i++) {
      flight(b, dt); t += dt; if (b.p[1] < BALL.R && b.v[1] < 0) { b.p[1] = BALL.R; b.v[1] = b.v[1] < -0.8 ? -b.v[1] * 0.76 : 0; b.v[0] *= 0.86; b.v[2] *= 0.86; }
      if (t < 0) continue; const d = Math.hypot(b.p[0] - p.x, b.p[2] - p.z), up = b.p[1] > p.reach ? 0.3 : 0; o.x = b.p[0]; o.z = b.p[2]; o.y = b.p[1];
      if (b.p[1] < p.reach + 0.35 && (d - 0.45) / v + 0.1 + up <= t) { o.ok = true; o.t = t; break; }
      if (Math.abs(b.v[0]) + Math.abs(b.v[2]) < 0.1 && b.p[1] < 0.2) { o.ok = true; o.t = d / v; break; }
    }
    return o;
  }
  loose(w, p, info, ball, seen) {
    this.plan = null; const H = this.hoop, sh = seen.st === 'shot' && !seen.touched && seen.shooter >= 0 ? w.player(seen.shooter) : null;
    if (sh) { // nobody can know the rebound yet: take the good ground
      const own = sh.team === p.team, dx = sh.x - H.x, dz = sh.z - H.z, d = Math.hypot(dx, dz) || 1, r = clamp(1.3 + d * 0.13, 1.4, 2.4), opp = this.nearest(this.f, p, w);
      let x = own ? H.x - dx / d * r * 0.35 : H.x + dx / d * r, z = own ? H.z + r : H.z + Math.max(0.5, dz / d * r); // own shot: weak side in front of the rim. theirs: seal the lane
      if (!own && opp) { const ox = opp.x - H.x, oz = opp.z - H.z, od = Math.hypot(ox, oz) || 1; if (od < 5.5) { const m = Math.max(1.2, od - 0.85); x = H.x + ox / od * m; z = H.z + oz / od * m; if (this.profile.def.box > 0.7) this.hold(BTN.STANCE); } }
      if (own && sh === p && d > 6 && this.profile.def.box < 0.6) { x = p.x * 0.6 + x * 0.4; z = p.z * 0.6 + z * 0.4; }
      this.moveTo(x, z, 0.9, 0.6); this.look(ball.p[0], ball.p[1], ball.p[2]); return;
    }
    const o = this.intercept(w, p, seen, w.s.tick - this.f.tick), me = Math.hypot(o.x - p.x, o.z - p.z); let md = 1e9; for (const q of w.s.players) if (q !== p && q.team === p.team) md = Math.min(md, Math.hypot(o.x - q.x, o.z - q.z));
    if (md + 0.3 < me && o.t > 0.3) { this.moveTo((o.x + H.x) / 2 + (p.x > 0 ? 2 : -2), (o.z + H.z) / 2 + 2, 0.7); this.look(ball.p[0], ball.p[1], ball.p[2]); return; }
    const d = this.moveTo(clamp(o.x, -7.05, 7.05), Math.max(o.z, -13.45), 1, 0.25); if (d > 1.4 && p.stamina > 0.12) this.hold(BTN.SPRINT);
    if (d > 2.6) this.lookYaw(this.yawTo(o.x, o.z), 0.1); else this.look(ball.p[0], ball.p[1], ball.p[2]);
    const hx = Math.hypot(ball.p[0] - p.x, ball.p[2] - p.z); // the leap itself is hand-eye work on the visible ball
    if (hx < 0.95 && ball.v[1] < 0.8 && ball.p[1] > p.reach + 0.02 && ball.p[1] < p.reach + 0.95 + this.profile.def.box * 0.2 && ball.st !== 'pass') this.jumpNow(-0.05);
    if (!p.grounded && Math.hypot(H.x - p.x, H.z - p.z) < 1.5 && ball.from >= 0 && w.player(ball.from)?.team === p.team && !info.mustClear && Math.hypot(p.vx, p.vz) < 2) this.hold(BTN.SHOOT); // go straight back up
  }
  /** Nearest opponent as remembered. */
  nearest(f, p, w, x = p.x, z = p.z) { let best = null, bs = 1e9; for (let i = 0; i < f.n; i++) { const q = f.q[i], o = w.player(q.id); if (!o || o.team === p.team) continue; const d = Math.hypot(q.x - x, q.z - z); if (d < bs) { bs = d; best = q; } } return best; }
  /** Remembered opponent moved on by the part of the delay this profile can extrapolate. */
  lead(q, lag, out) { const k = this.profile.def.lead * lag * DT; out.x = q.x + q.vx * k; out.z = q.z + q.vz * k; return out; }
}
const SIM = { p: [0, 0, 0], v: [0, 0, 0], w: [0, 0, 0] };
