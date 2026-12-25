// The whole basketball world as plain data. Same file in the browser and on the authoritative server.
import { ACT, BALL, BTN, COURT, DT, G, H, HOOP, HOOPS, PRESETS, SUB, SURF } from '../core/config.js';
import { contact, FIXTURES, makeBall, spinQuat, stepBall } from '../physics/ball.js';
import { AIR_ACC, dribbleTick, followDribble, lose, startDribble } from './dribble.js';
import { airDunk, contestOn, dunkTick, hangTick, launch, shotTick, startShot, targetHoop, tryDunk } from './shooting.js';
import { solveDirect } from './ballistics.js';
import { clamp, dist3, fwd, rgt, smooth, toWorld, wrap } from './util.js';

const R = BALL.R, HAND = 0.09, IDLE = Object.freeze({ mx: 0, mz: 0, yaw: null, pitch: null, b: 0, a: 0 });
const T0 = [0, 0, 0], T1 = [0, 0, 0], T2 = [0, 0, 0];
const num = (x, d = 0) => (Number.isFinite(x) ? x : d);

export class World {
  constructor({ preset = 'simulation', assist = 0.6, seed = 1, half = true } = {}) {
    this.s = { tick: 0, rng: seed | 0, preset, assist, half, players: [], balls: [], shotId: 0, poss: -1, shotOnly: '' };
    this.events = []; this.cmds = {};
  }
  emit(type, d) { this.events.push({ type, tick: this.s.tick, ...d }); }
  setAnim(p, k, v = '') { if (p.anim.k !== k || p.anim.v !== v) { p.anim.k = k; p.anim.v = v; p.anim.t = 0; } }
  player(id) { const P = this.s.players; for (let i = 0; i < P.length; i++) if (P[i].id === id) return P[i]; return null; }
  ball(id) { const B = this.s.balls; for (let i = 0; i < B.length; i++) if (B[i].id === id) return B[i]; return null; }
  addPlayer({ id = this.s.players.length, team = 0, name = 'Player', look = 'you', attrs = {}, x = 0, z = -5, yaw = 0 } = {}) {
    const h = attrs.h || 1.86, j = PRESETS[this.s.preset].jumpV * (attrs.jump || 1);
    const p = { id, team, name, look, x, y: 0, z, vx: 0, vy: 0, vz: 0, yaw, pitch: 0, grounded: true, h, reach: h * 1.28, jumpV: j, speedK: attrs.speed || 1, strength: attrs.strength || 1, hands: attrs.hands || 1,
      winK: attrs.window || 1, assist: attrs.assist ?? this.s.assist, stamina: 1, hand: 1, ball: -1, eye: h * 0.93, hl: [x - 0.2, 1, z], hr: [x + 0.2, 1, z], vl: [0, 0, 0], vr: [0, 0, 0],
      anim: { k: 'idle', t: 0, v: '' }, shot: null, move: null, dr: null, dk: null, stance: false, stun: 0, grabCd: 0, stealT: -1, stealCd: 0, moveCd: 0, buf: 0, bufT: 0, chain: 0, chaos: 0, lastMove: -999, sep: -999,
      follow: 0, fakeT: 0, hold: 0, jumpBuf: 0, pb: 0, stepD: 0, near: 9, oop: false, putback: false, recvFrom: -1, recvT: -999, callT: 0, landT: 0, hist: {}, spinYaw: 0, wvx: 0, wvz: 0 };
    this.s.players.push(p); return p;
  }
  addBall({ skin = 'street', x = 0, y = R, z = -6 } = {}) { const b = makeBall(this.s.balls.reduce((m, q) => Math.max(m, q.id + 1), 0), x, y, z, skin); this.s.balls.push(b); return b; }
  removeBall(id) { const b = this.ball(id); if (!b) return; if (b.owner >= 0) { const p = this.player(b.owner); if (p && p.ball === id) this.clearHands(p); } this.s.balls = this.s.balls.filter((q) => q !== b); }
  clearHands(p) { p.ball = -1; p.shot = p.dr = p.dk = p.move = null; }
  /** Dead-ball handover: checks, racks, restarts. Never called while a ball is in play. */
  giveBall(pid, bid) {
    const p = this.player(pid), b = this.ball(bid); if (!p || !b) return;
    if (p.ball >= 0 && p.ball !== bid) this.drop(p); const o = b.owner >= 0 && this.player(b.owner); if (o && o !== p) this.clearHands(o);
    this.clearHands(p); p.ball = bid; b.owner = pid; b.last = pid; b.from = pid; b.st = 'held'; b.shot = null; b.thru = -1; b.kind = ''; p.hold = 0; p.grabCd = 0; p.recvFrom = -1; this.s.poss = pid; this.setAnim(p, 'hold');
    this.holdPoint(p, IDLE, T0); b.p = [T0[0], T0[1], T0[2]]; b.v = [0, 0, 0]; b.w = [0, 0, 0];
  }
  place(pid, x, z, yaw) { const p = this.player(pid); p.x = x; p.z = z; p.y = 0; p.vx = p.vy = p.vz = 0; p.grounded = true; if (yaw !== undefined) p.yaw = yaw; p.pitch = 0; p.stun = 0; p.dk = p.move = p.shot = null; toWorld(p, -0.2, 1.2, 0.3, p.hl); toWorld(p, 0.2, 1.2, 0.3, p.hr); if (p.ball >= 0) this.giveBall(pid, p.ball); }
  drop(p) { const b = this.ball(p.ball); this.clearHands(p); if (b) { b.st = 'free'; b.owner = -1; b.last = p.id; } }
  jump(p, k = 1) { if (!p.grounded) return; p.vy = p.jumpV * Math.sqrt(k) * (0.86 + 0.14 * Math.sqrt(p.stamina)); p.grounded = false; p.stamina = clamp(p.stamina - 0.03, 0, 1); this.emit('jump', { player: p.id }); }
  snapshot() { return JSON.parse(JSON.stringify(this.s)); }
  restore(o) { this.s = JSON.parse(JSON.stringify(o)); }

  step(cmds = {}) {
    const s = this.s; s.tick++; this.events = []; this.cmds = cmds;
    for (const p of s.players) this.control(p, this.clean(cmds[p.id], p));
    this.separate();
    for (const p of s.players) this.hands(p, this.clean(cmds[p.id], p));
    this.grabs();
    for (let k = 0; k < SUB; k++) for (const b of s.balls) this.ballStep(b);
    for (const b of s.balls) this.settle(b);
    for (const p of s.players) p.pb = this.clean(cmds[p.id], p).b;
  }
  /** Commands may come from a network: never trust ranges. */
  clean(c, p) {
    if (!c) return p._idle || Object.assign({}, IDLE, { yaw: p.yaw, pitch: p.pitch });
    let mx = clamp(num(c.mx), -1, 1), mz = clamp(num(c.mz), -1, 1); const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
    return { mx, mz, yaw: wrap(num(c.yaw, p.yaw)), pitch: clamp(num(c.pitch, p.pitch), -1.5, 1.5), b: num(c.b) & 63, a: num(c.a) | 0 };
  }

  control(p, c) {
    const s = this.s, dt = DT, b = p.ball >= 0 ? this.ball(p.ball) : null, press = c.b & ~p.pb, f0 = p.grounded;
    p.anim.t += dt; p.yaw = c.yaw; p.pitch = c.pitch;
    for (const k of ['stun', 'grabCd', 'stealCd', 'moveCd', 'follow', 'fakeT', 'callT', 'landT', 'jumpBuf']) if (p[k] > 0) p[k] = Math.max(0, p[k] - dt);
    p.chaos = Math.max(0, p.chaos - 0.55 * dt); p.near = 9;
    for (const o of s.players) if (o.team !== p.team) p.near = Math.min(p.near, Math.hypot(o.x - p.x, o.z - p.z));
    if (p.move) { p.move.t += dt; if (p.move.t >= p.move.dur) p.move = null; }
    p.stance = !!(c.b & BTN.STANCE) && !b && p.grounded;

    // ---- ball actions
    if (b) {
      if (p.dk) { if (p.dk.ph !== 'hang') dunkTick(this, p, b, c, dt); }
      else if (p.shot) {
        if (p.shot.t < 0.14 && !p.shot.jumped && c.b & BTN.JUMP && c.b & BTN.SPRINT) { const sh = p.shot; if (!tryDunk(this, p, b, c)) { p.shot = sh; shotTick(this, p, b, c, dt); } }
        else shotTick(this, p, b, c, dt);
      } else if (p.stun <= 0 && press & BTN.SHOOT || p.jumpBuf > 0 && c.b & BTN.SHOOT) {
        const wantDunk = (c.b & BTN.JUMP || p.jumpBuf > 0) && Math.hypot(p.vx, p.vz) > 2.4;
        p.jumpBuf = 0; if (!(wantDunk && p.grounded && tryDunk(this, p, b, c)) && !(!p.grounded && b.p[1] > HOOP.Y - 0.2 && airDunk(this, p, b))) startShot(this, p, b, c);
      } else if (c.a === ACT.PASS && !(b.st === 'dribble' && p.grounded && b.p[1] < 0.7)) this.pass(p, b, c);
      else if (c.a === ACT.PASS) { p.buf = 100 + (c.b & (BTN.LOB | BTN.STANCE)); p.bufT = 0.5; dribbleTick(this, p, b, { ...c, a: 0 }, dt); } // the ball is on the floor: throw it when it comes back up
      else if (p.buf >= 100 && !c.a && (b.st !== 'dribble' || b.p[1] >= 0.7)) { const k = p.buf - 100; p.buf = 0; this.pass(p, b, { ...c, b: c.b & ~(BTN.LOB | BTN.STANCE) | k }); }
      else if (b.st === 'dribble') {
        if (press & BTN.JUMP && p.grounded) { const h = HOOPS[targetHoop(this, p)]; if (c.b & BTN.SPRINT && Math.hypot(h.x - p.x, h.z - p.z) < 5.2) p.jumpBuf = 0.15; else { b.st = 'held'; p.dr = null; p.hold = 0; this.jump(p); this.setAnim(p, 'hold'); } }
        else dribbleTick(this, p, b, c, dt);
      } else { // held: triple threat
        p.hold += dt;
        if (press & BTN.JUMP && p.grounded) this.jump(p);
        else if (p.grounded && p.fakeT <= 0 && (Math.hypot(c.mx, c.mz) > 0.2 || c.a && c.a !== ACT.PASS || p.hold > 0.7 && !(c.b & BTN.PROTECT)) && !s.shotOnly) { startDribble(this, p, b); if (c.a) dribbleTick(this, p, b, c, dt); }
      }
    } else {
      if (p.dk && p.dk.ph === 'hang') { if (!hangTick(this, p, c, dt)) this.setAnim(p, 'idle'); }
      if (c.a === ACT.PASS) p.callT = 0.8;
      if (press & BTN.JUMP && p.grounded && p.stun <= 0) { this.jump(p); this.setAnim(p, 'block'); }
      if (press & (BTN.SHOOT | BTN.PROTECT) && p.stealCd <= 0 && p.stun <= 0 && p.grounded) { p.stealT = 0; p.stealCd = 0.62; p.stamina = clamp(p.stamina - 0.03, 0, 1); this.setAnim(p, 'steal'); }
    }
    if (p.stealT >= 0) { p.stealT += dt; if (p.stealT > 0.34) p.stealT = -1; }
    if (p.jumpBuf > 0 && p.jumpBuf <= dt * 1.5 && b) { p.jumpBuf = 0; b.st = 'held'; p.dr = null; this.jump(p); this.setAnim(p, 'hold'); }

    // ---- locomotion
    const F = fwd(p.yaw), Q = rgt(p.yaw), wx = Q[0] * c.mx + F[0] * c.mz, wz = Q[1] * c.mx + F[1] * c.mz, mv = Math.hypot(c.mx, c.mz);
    const sprint = c.b & BTN.SPRINT && p.stamina > 0.04 && c.mz > -0.3 && !p.stance && !(b && c.b & BTN.PROTECT);
    let top = (p.stance ? 3.5 : sprint ? 6.7 : 4.4) * p.speedK * (p.ball >= 0 ? (c.b & BTN.PROTECT ? 0.62 : 0.93) : 1) * (0.82 + 0.18 * Math.min(1, p.stamina * 2.5));
    if (c.mz < 0 && !p.stance) top *= 0.82; if (p.stun > 0) top *= 0.18; if (p.stealT >= 0) top *= 0.75;
    let acc = p.stance ? 30 : p.ball >= 0 ? 19 : 24;
    if (!p.grounded) acc = 1.4; else if (p.dk) acc = p.dk.ph === 'gather' ? 0 : 1; else if (p.shot) { acc = p.shot.type === 'layup' || p.shot.type === 'reverse' || p.shot.type === 'floater' || p.shot.type === 'running' ? 5 : 11; top *= 0.4; if (acc === 5) top = 7; } else if (p.move) acc *= 0.34; else if (p.dr) acc = p.dr.ph === 'air' ? AIR_ACC : 34; else if (p.landT > 0) acc *= 0.6;
    p.wvx = wx * top; p.wvz = wz * top;
    if (p.shot && p.grounded && !p.shot.jumped && (p.shot.type === 'layup' || p.shot.type === 'reverse')) { // gather steps: brake or stride so the take-off lands beside the rim
      const h = HOOPS[p.shot.hoop], hx = h.x + (p.x > h.x ? 0.45 : -0.45) - p.x, hz = h.z + h.face * 0.45 - p.z, hd = Math.hypot(hx, hz) || 1, v = clamp(hd / Math.max(0.12, p.shot.T - p.shot.t + 0.06), 0.4, 6.4), ex = hx / hd * v - p.vx, ez = hz / hd * v - p.vz, e = Math.hypot(ex, ez) || 1, k = Math.min(1, 26 * dt / e); p.vx += ex * k; p.vz += ez * k;
    } else if (p.grounded || mv > 0.1) {
      const ex = wx * top - p.vx, ez = wz * top - p.vz, e = Math.hypot(ex, ez), lim = acc * dt, k = e > lim ? lim / e : 1;
      if (p.grounded && e > 6.5 && s.tick % 9 === 0) this.emit('squeak', { player: p.id, x: p.x, z: p.z });
      if (p.grounded || p.vx * wx + p.vz * wz < 3) { p.vx += ex * k; p.vz += ez * k; }
    }
    if (p.dr && p.dr.ph === 'air' && b && p.grounded) followDribble(p, b, dt);
    p.x += p.vx * dt; p.z += p.vz * dt;
    if (!p.grounded) {
      if (!(p.dk && p.dk.ph === 'hang' && p.dk.clean)) p.vy -= G * dt; p.y += p.vy * dt;
      if (p.y <= 0 && p.vy <= 0) { this.emit('land', { player: p.id, speed: -p.vy }); p.y = 0; p.vy = 0; p.grounded = true; p.landT = 0.18; p.oop = p.putback = false; if (p.dk && p.dk.ph === 'hang') p.dk = null; const k = p.vx * p.vx + p.vz * p.vz > 9 ? 0.75 : 0.5; p.vx *= k; p.vz *= k; }
    }
    // hoop base, walls
    p.x = clamp(p.x, -COURT.WALL_X + 0.3, COURT.WALL_X - 0.3); p.z = clamp(p.z, -COURT.WALL_Z + 0.3, COURT.WALL_Z - 0.3);
    const B = FIXTURES[p.z < 0 ? 0 : 1][2], cx = clamp(p.x, B[0], B[3]), cz = clamp(p.z, B[2], B[5]); let dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz);
    if (d < 0.3) { if (d < 1e-6) { dx = 0; dz = p.z < 0 ? 1 : -1; d = 1; p.z = cz; } p.x = cx + dx / d * 0.3; p.z = cz + dz / d * 0.3; const vn = (p.vx * dx + p.vz * dz) / d; if (vn < 0) { p.vx -= vn * dx / d; p.vz -= vn * dz / d; } }
    // stamina, steps, pose bookkeeping
    const sp = Math.hypot(p.vx, p.vz); p.stamina = clamp(p.stamina + (sprint && sp > 4 ? -0.05 : sp < 1 ? 0.12 : 0.055) * dt, 0, 1);
    if (p.grounded) { p.stepD += sp * dt; const L = sp > 5 ? 1.25 : 0.85; if (p.stepD > L) { p.stepD -= L; this.emit('step', { player: p.id, sprint: sp > 5, x: p.x, z: p.z }); } }
    const eye = p.h * 0.93 - (p.stance ? 0.17 : p.ball >= 0 && !p.shot && !p.dk ? 0.1 : 0) - (p.landT > 0 ? 0.08 : 0) - (p.shot && !p.shot.jumped ? 0.07 : 0) - (p.stun > 0 ? 0.14 : 0); p.eye += (eye - p.eye) * (1 - Math.exp(-12 * dt));
    if (!p.shot && !p.dk && p.follow <= 0 && p.stealT < 0) {
      if (p.stun > 0) this.setAnim(p, 'stumble'); else if (p.ball >= 0) { if (p.move) this.setAnim(p, 'move', p.move.k); else if (p.fakeT <= 0) this.setAnim(p, b && b.st === 'dribble' ? 'dribble' : 'hold'); }
      else if (!p.grounded) { if (p.anim.k !== 'hang') this.setAnim(p, 'block'); } else if (p.stance) this.setAnim(p, 'stance'); else this.setAnim(p, f0 && p.landT > 0 ? 'land' : 'idle');
    }
  }
  separate() {
    const P = this.s.players;
    for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
      const a = P[i], b = P[j]; if (Math.abs(a.y - b.y) > 1.1) continue; let dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz); const m = 0.62;
      if (d >= m) continue; if (d < 1e-5) { dx = 1; dz = 0; d = 1; }
      dx /= d; dz /= d; const ma = a.strength * (a.stance ? 1.7 : 1) * a.h, mb = b.strength * (b.stance ? 1.7 : 1) * b.h, k = mb / (ma + mb), o = m - d;
      a.x -= dx * o * k; a.z -= dz * o * k; b.x += dx * o * (1 - k); b.z += dz * o * (1 - k);
      const rv = (b.vx - a.vx) * dx + (b.vz - a.vz) * dz; if (rv < 0) { a.vx += dx * rv * k; a.vz += dz * rv * k; b.vx -= dx * rv * (1 - k); b.vz -= dz * rv * (1 - k); if (rv < -3.2 && (a.ball >= 0 || b.ball >= 0)) { const h = a.ball >= 0 ? a : b; h.chaos = clamp(h.chaos + 0.22, 0, 1); } }
    }
  }

  holdPoint(p, c, out) {
    const h = p.h, s = p.shot, k = p.dk, hd = p.hand; let r = 0.17 * hd, u = 0.75 * h, f = 0.5; // chest-high and in front: the shooter can see the ball in their own hands
    if (k && k.ph !== 'hang') {
      if (k.ph === 'gather') { r = 0.12 * hd; u = (0.6 + 0.12 * smooth(k.t / 0.3)) * h; f = 0.3; return toWorld(p, r, u, f, out); }
      const hp = HOOPS[k.hoop], t = k.t; let q = smooth((t - 0.03) / 0.2);
      if (k.v === 'windmill') { const a = clamp(t / 0.4, 0, 1) * Math.PI * 1.9 - 0.9; toWorld(p, 0.28 * hd, 0.86 * h + Math.sin(a) * 0.62, 0.12 + Math.cos(a) * 0.55, out); q = smooth((t - 0.34) / 0.12); }
      else if (k.v === 'tomahawk') { toWorld(p, 0.16 * hd, 1.12 * h, -0.22, out); q = smooth((t - 0.22) / 0.13); }
      else if (k.v === 'reverse') { toWorld(p, -0.2 * hd, 1.1 * h, -0.1, out); q = smooth((t - 0.2) / 0.14); }
      else toWorld(p, 0.12 * hd, 0.98 * h, 0.22, out);
      const y = Math.max(HOOP.Y + R + 0.05, 0); out[0] += (hp.x - out[0]) * q; out[1] += (y - out[1]) * q; out[2] += (hp.z - out[2]) * q;
      this.armLimit(p, out);
      if (out[1] < HOOP.Y + R - 0.01 && out[1] > HOOP.Y - R) { // not high enough to clear the iron: the ring is in the way
        const ex = out[0] - hp.x, ez = out[2] - hp.z, e = Math.hypot(ex, ez), m = HOOP.RC + R; if (e < m) { const px = p.x - hp.x, pz = p.z - hp.z, l = Math.hypot(px, pz) || 1; out[0] = hp.x + px / l * m; out[2] = hp.z + pz / l * m; } }
      return out;
    }
    if (s) {
      const q = s.t / s.T, lay = s.type === 'layup' || s.type === 'reverse' || s.type === 'floater' || s.type === 'tip', A = [0.17 * hd, 0.75 * h, 0.5];
      const B = lay ? [0.22 * hd, 0.95 * h, 0.42] : s.type === 'hook' ? [0.42 * hd, 1.0 * h, 0.05] : [0.17 * hd, 0.95 * h, 0.4], C = lay ? [0.14 * hd, p.reach - 0.03, 0.4] : s.type === 'hook' ? [0.3 * hd, p.reach - 0.02, 0.1] : [0.13 * hd, p.reach - 0.05, 0.34];
      const m = lay ? 0.4 : 0.62, k1 = smooth(q / m), k2 = smooth((q - m) / (1 - m)); r = A[0] + (B[0] - A[0]) * k1 + (C[0] - B[0]) * k2; u = A[1] + (B[1] - A[1]) * k1 + (C[1] - B[1]) * k2; f = A[2] + (B[2] - A[2]) * k1 + (C[2] - B[2]) * k2;
      if (q > 1) u -= Math.min(0.12, (q - 1) * 0.2);
    } else if (p.fakeT > 0) { const q = Math.sin(Math.PI * (1 - p.fakeT / 0.3)); u = (0.75 + 0.21 * q) * h; r = 0.17 * hd; f = 0.46; }
    else if (c.b & BTN.PROTECT) { u = 0.56 * h; f = 0.22; r = 0.26 * hd; }
    else if (!p.grounded) u = 0.95 * h;
    return toWorld(p, r, u, f, out);
  }
  armLimit(p, o) { const sy = p.y + p.h * 0.82, L = p.reach - p.h * 0.82 + 0.08, dx = o[0] - p.x, dy = o[1] - sy, dz = o[2] - p.z, d = Math.hypot(dx, dy, dz); if (d > L) { const k = L / d; o[0] = p.x + dx * k; o[1] = sy + dy * k; o[2] = p.z + dz * k; } return o; }

  hands(p, c) {
    const b = p.ball >= 0 ? this.ball(p.ball) : null, L = T1, Q = T2; let vmax = 9; const Rr = rgt(p.yaw), F = fwd(p.yaw);
    if (b && b.st === 'held') {
      this.holdPoint(p, c, T0); // ball follows the hands with a speed limit relative to the body
      const lim = (p.dk ? 11 : 8.5) * DT, bx = b.p[0] + p.vx * DT, by = b.p[1] + (p.grounded ? 0 : p.vy * DT), bz = b.p[2] + p.vz * DT, dx = T0[0] - bx, dy = T0[1] - by, dz = T0[2] - bz, d = Math.hypot(dx, dy, dz), k = d > lim ? lim / d : 1;
      const nx = bx + dx * k, ny = Math.max(R, by + dy * k), nz = bz + dz * k; b.v[0] = (nx - b.p[0]) / DT; b.v[1] = (ny - b.p[1]) / DT; b.v[2] = (nz - b.p[2]) / DT; b.p[0] = nx; b.p[1] = ny; b.p[2] = nz; b.w[0] *= 0.8; b.w[1] *= 0.8; b.w[2] *= 0.8;
      const one = p.dk && p.dk.ph === 'air' && p.dk.v !== 'two' || p.shot && (p.shot.type === 'layup' || p.shot.type === 'hook' || p.shot.type === 'reverse') && p.shot.t > p.shot.T * 0.45, g = R + 0.012;
      const main = p.hand > 0 ? Q : L, off = p.hand > 0 ? L : Q, sh = p.shot || p.dk;
      if (sh) { main[0] = b.p[0] - F[0] * g * 0.55 + Rr[0] * p.hand * g * 0.45; main[1] = b.p[1] - g * 0.68; main[2] = b.p[2] - F[1] * g * 0.55 + Rr[1] * p.hand * g * 0.45; if (p.dk && p.dk.ph === 'air') { main[0] = b.p[0] - F[0] * g * 0.5; main[1] = b.p[1] + g * 0.4; main[2] = b.p[2] - F[1] * g * 0.5; } }
      else { main[0] = b.p[0] + Rr[0] * p.hand * g; main[1] = b.p[1]; main[2] = b.p[2] + Rr[1] * p.hand * g; }
      if (one) toWorld(p, -0.32 * p.hand, 0.78 * p.h, 0.3, off); else { off[0] = b.p[0] - Rr[0] * p.hand * g; off[1] = b.p[1] - 0.01; off[2] = b.p[2] - Rr[1] * p.hand * g; }
      vmax = 14;
    } else if (b) { // dribbling: main hand rides the ball, off hand guards
      const d = p.dr, to = d && d.ph === 'air' ? d.to : p.hand, m2 = to > 0 ? Q : L, o2 = to > 0 ? L : Q, H0 = d ? d.H : 0.9;
      const up = d && d.ph === 'hand' || b.v[1] > 0 && b.p[1] > p.y + H0 - 0.35;
      if (up) { m2[0] = b.p[0]; m2[1] = b.p[1] + R + 0.012; m2[2] = b.p[2]; vmax = 14; } else { toWorld(p, 0.3 * to, H0 + 0.06, 0.7, m2); m2[0] = m2[0] * 0.5 + b.p[0] * 0.5; m2[2] = m2[2] * 0.5 + b.p[2] * 0.5; }
      toWorld(p, -0.36 * to, 0.66 * p.h, 0.5, o2);
    } else {
      const f = p.follow; let near = null, nd = 1.75;
      for (const q of this.s.balls) if (q.st !== 'held' && q.st !== 'dribble' && !q.dead && p.grabCd <= 0 && !(q.from === p.id && q.st === 'pass')) { T0[0] = p.x; T0[1] = p.y + p.h * 0.7; T0[2] = p.z; const d = dist3(q.p, T0); if (d < nd) { nd = d; near = q; } }
      const thr = this.threat(p);
      if (f > 0) { toWorld(p, 0.15 * p.hand, p.reach - 0.03, 0.46, p.hand > 0 ? Q : L); toWorld(p, -0.2 * p.hand, p.h * 0.98, 0.42, p.hand > 0 ? L : Q); }
      else if (p.dk && p.dk.ph === 'hang') { const h = HOOPS[p.dk.hoop]; for (const [o, sg] of [[L, -1], [Q, 1]]) { o[0] = h.x + Rr[0] * sg * 0.14 - F[0] * 0.18; o[1] = HOOP.Y + 0.03; o[2] = h.z + Rr[1] * sg * 0.14 - F[1] * 0.18; } vmax = 14; }
      else if (p.stealT >= 0 && p.stealT < 0.2 && thr && thr.d < 2.1) { const t = thr.b.p, lh = dist3(p.hl, t) < dist3(p.hr, t), a = lh ? L : Q, o = lh ? Q : L; a[0] = t[0]; a[1] = t[1]; a[2] = t[2]; toWorld(p, lh ? 0.4 : -0.4, 0.75 * p.h, 0.3, o); vmax = 8.5; }
      else if (near) { const t = near.p, l = 0.06; for (const [o, sg] of [[L, -1], [Q, 1]]) { o[0] = t[0] + near.v[0] * l + Rr[0] * sg * R; o[1] = t[1] + near.v[1] * l; o[2] = t[2] + near.v[2] * l + Rr[1] * sg * R; } vmax = 9.5 * p.hands; }
      else if (!p.grounded) { let t = thr && thr.d < 3.2 ? thr.b.p : null; toWorld(p, -0.16, p.reach, 0.3, L); toWorld(p, 0.16, p.reach, 0.3, Q); if (t && t[1] > p.y + p.h * 0.9) for (const [o, sg] of [[L, -1], [Q, 1]]) { o[0] = t[0] + Rr[0] * sg * 0.1; o[1] = t[1] + 0.05; o[2] = t[2] + Rr[1] * sg * 0.1; } }
      else if (p.stance) { const up = thr && thr.d < 2.6 && thr.p.shot; if (up) { toWorld(p, -0.2, 1.2 * p.h, 0.4, L); toWorld(p, 0.2, 1.2 * p.h, 0.4, Q); } else { toWorld(p, -0.52, 0.66 * p.h, 0.36, L); toWorld(p, 0.52, 0.66 * p.h, 0.36, Q); } }
      else { const sp = Math.hypot(p.vx, p.vz), sw = Math.sin(p.stepD / (sp > 5 ? 1.25 : 0.85) * Math.PI) * Math.min(1, sp / 5) * 0.16; toWorld(p, -0.24, 0.72 * p.h + sw * 0.5, 0.4 + sw, L); toWorld(p, 0.24, 0.72 * p.h - sw * 0.5, 0.4 - sw, Q); }
    }
    this.moveHand(p, p.hl, L, vmax, p.vl, -1); this.moveHand(p, p.hr, Q, vmax, p.vr, 1);
    // stealing and in-hand blocks need real contact between hand and ball
    if (p.ball < 0 && p.stun <= 0) for (const q of this.s.balls) if (q.owner >= 0) this.poke(p, q);
  }
  threat(p) { let best = null, bd = 6; for (const o of this.s.players) if (o.team !== p.team && o.ball >= 0) { const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < bd) { bd = d; best = { p: o, b: this.ball(o.ball), d }; } } return best; }
  moveHand(p, h, t, vmax, v, sg) {
    const sx = p.x + Math.cos(p.yaw) * 0.2 * sg, sz = p.z - Math.sin(p.yaw) * 0.2 * sg, sy = p.y + p.h * 0.82, L = p.reach - p.h * 0.82; // clamp the target to the arm
    let dx = t[0] - sx, dy = t[1] - sy, dz = t[2] - sz, d = Math.hypot(dx, dy, dz), k = d > L ? L / d : 1; const tx = sx + dx * k, ty = Math.max(0.08, sy + dy * k), tz = sz + dz * k;
    const bx = h[0] + p.vx * DT, by = h[1] + (p.grounded ? 0 : p.vy * DT), bz = h[2] + p.vz * DT; dx = tx - bx; dy = ty - by; dz = tz - bz; d = Math.hypot(dx, dy, dz); const lim = vmax * DT; k = d > lim ? lim / d : 1;
    const nx = bx + dx * k, ny = by + dy * k, nz = bz + dz * k; v[0] = (nx - h[0]) / DT; v[1] = (ny - h[1]) / DT; v[2] = (nz - h[2]) / DT; h[0] = nx; h[1] = ny; h[2] = nz;
  }
  poke(p, b) {
    const o = this.player(b.owner); if (!o || o.team === p.team) return; const air = o.dk && o.dk.ph === 'air' || o.shot && o.shot.t > o.shot.T * 0.5, active = p.stealT >= 0 && p.stealT < 0.2;
    if (!air && !active || air && p.grounded && !active) return; const dl = dist3(p.hl, b.p), dr = dist3(p.hr, b.p), d = Math.min(dl, dr); if (d > R + HAND) return;
    if (air && !active) { if (d > R + 0.045 || o.shot && b.p[1] < o.y + o.h * 0.97) return; }
    if (!air) { // body between the hand and the ball protects it
      const ax = b.p[0] - o.x, az = b.p[2] - o.z, bx = p.x - o.x, bz = p.z - o.z, cs = (ax * bx + az * bz) / ((Math.hypot(ax, az) * Math.hypot(bx, bz)) || 1), prot = this.cmds[o.id] && this.cmds[o.id].b & BTN.PROTECT;
      if (cs < (prot ? 0.35 : -0.2)) return; if (b.st === 'held' && d > R + 0.02) return; if (b.st === 'dribble' && o.dr && o.dr.ph === 'hand' && d > R + 0.05) return;
    }
    const v = dl < dr ? p.vl : p.vr, wasShot = air; this.clearHands(o); o.grabCd = 0.45; b.st = 'free'; b.owner = -1; b.last = p.id; b.from = o.id; b.poke = p.id; b.kind = 'poke'; b.shot = null;
    b.v[0] = b.v[0] * 0.3 + v[0] * 0.38; b.v[1] = wasShot ? Math.max(-3, v[1] * 0.2) : 1.4; b.v[2] = b.v[2] * 0.3 + v[2] * 0.38; p.grabCd = 0.05; p.stealT = -1;
    if (wasShot) { this.setAnim(o, 'stumble'); this.emit('block', { player: p.id, victim: o.id, ball: b.id, inHand: true }); } else this.emit('lost', { player: o.id, ball: b.id, why: 'poked', by: p.id });
  }

  /** Possession of loose balls: decided by hand distance and relative speed, for all players at once. */
  grabs() {
    for (const b of this.s.balls) {
      if (b.owner >= 0 || b.dead) continue; let win = null, bs = 1e9; const up = b.st === 'shot' && b.shot && !b.shot.rim && !b.shot.board && !b.shot.floor && !b.shot.pad;
      for (const p of this.s.players) {
        if (p.ball >= 0 || p.stun > 0 || p.dk || p.grabCd > 0 && b.from === p.id || p.grabCd > 0.3) continue;
        const shooter = b.shot && this.player(b.shot.player); if (up && (!shooter || shooter.team !== p.team || b.v[1] > 0 && b.shot.type !== 'pass')) continue; // shots in flight can only be blocked
        const dl = dist3(p.hl, b.p), dr = dist3(p.hr, b.p), left = dl < dr, d = Math.min(dl, dr); if (d > R + 0.13) continue;
        const v = left ? p.vl : p.vr, rv = Math.hypot(b.v[0] - v[0], b.v[1] - v[1], b.v[2] - v[2]), lim = (b.st === 'pass' ? 16 : 11.5) * p.hands; if (rv > lim) continue;
        const sc = d + rv * 0.012 + (1 - p.stamina) * 0.02 + ((this.s.tick + p.id) % 2) * 1e-4; if (sc < bs) { bs = sc; win = p; win._l = left; }
      }
      if (win) this.gain(win, b);
    }
  }
  gain(p, b) {
    const s = b.shot, was = b.st, prev = this.player(was === 'pass' ? b.from : b.last), air = !p.grounded; delete p._l;
    if (s && !s.done) { this.missed(b); }
    const reb = s && !s.scored && (s.rim || s.board), pr = s && this.player(s.player);
    if (reb && pr) this.emit('rebound', { player: p.id, ball: b.id, offensive: pr.team === p.team });
    else if (was === 'pass' && prev && prev.team === p.team) { if (prev !== p) { p.recvFrom = prev.id; p.recvT = this.s.tick; } this.emit('catch', { player: p.id, ball: b.id, from: b.from, air, kind: b.kind }); }
    else { const vic = this.player(b.from); if (vic && vic.team !== p.team && !s && (b.kind === 'poke' || was === 'pass' || b.last !== p.id)) this.emit('steal', { player: p.id, victim: vic.id, ball: b.id }); else this.emit('catch', { player: p.id, ball: b.id, from: b.from, air, kind: b.kind }); }
    if (!(was === 'pass')) p.recvFrom = -1;
    p.oop = air && was === 'pass' && b.kind === 'lob'; p.putback = !!(air && reb && pr && pr.team === p.team); b.floorSince = 0;
    b.owner = p.id; b.last = p.id; b.from = p.id; b.st = 'held'; b.shot = null; b.kind = ''; b.poke = -1; b.rest = 0; b.stuck = 0; p.ball = b.id; p.hold = 0; p.dr = p.move = p.shot = null; p.hand = dist3(p.hr, b.p) <= dist3(p.hl, b.p) ? 1 : -1; this.s.poss = p.id; this.setAnim(p, 'hold');
    const c = this.cmds[p.id]; if (air && c && c.b & BTN.SHOOT) { if (!(b.p[1] > HOOP.Y - 0.12 && airDunk(this, p, b))) startShot(this, p, b, c, 'tip'); }
  }
  pass(p, b, c) {
    const f = fwd(p.yaw); let mate = null, bs = 1e9; for (const o of this.s.players) if (o !== p && o.team === p.team) { const dx = o.x - p.x, dz = o.z - p.z, s = Math.abs(wrap(Math.atan2(-dx, -dz) - p.yaw)) + Math.hypot(dx, dz) * 0.03; if (s < bs) { bs = s; mate = o; } }
    const P = b.p, lob = c.b & BTN.LOB, h = HOOPS[targetHoop(this, p)]; let kind = 'chest', V;
    if (lob) { // a real lob: to the front of the rim for a team-mate, off the glass for yourself
      kind = 'lob'; const S = mate ? solveDirect(P, h.x, HOOP.Y + 0.34, h.z + h.face * 0.42, 1.02, 6) : solveDirect(P, h.x, 3.72, h.board + h.face * R, 1.0, 4);
      V = S ? [-Math.sin(S.az) * Math.cos(S.th) * S.s, Math.sin(S.th) * S.s, -Math.cos(S.az) * Math.cos(S.th) * S.s] : [f[0] * 5, 7, f[1] * 5];
    } else if (mate) {
      const d = Math.hypot(mate.x - p.x, mate.z - p.z), sp = clamp(7.5 + d * 0.45, 8, 13), t = d / sp, tx = mate.x + mate.vx * t, tz = mate.z + mate.vz * t, ty = mate.y + mate.h * 0.74;
      if (c.b & BTN.STANCE) { kind = 'bounce'; const u = 0.62, t1 = t * u * 1.1; V = [(tx - P[0]) * u / t1, (R - P[1]) / t1 + 0.5 * G * t1, (tz - P[2]) * u / t1]; } else V = [(tx - P[0]) / t, (ty - P[1]) / t + 0.5 * G * t, (tz - P[2]) / t];
      const e = clamp(bs - 0.6, 0, 1.5) * 0.12; V[0] += f[0] * e * 6; V[2] += f[1] * e * 6; // no-look passes drift toward where you look
    } else { kind = 'throw'; const cp = Math.cos(p.pitch + 0.1), S = c.b & BTN.SPRINT ? 13.5 : 9.5; V = [f[0] * cp * S, Math.sin(p.pitch + 0.1) * S + 0.8, f[1] * cp * S]; }
    this.clearHands(p); b.st = 'pass'; b.owner = -1; b.last = b.from = p.id; b.v = V; b.w = [Math.cos(p.yaw) * 9, 0, -Math.sin(p.yaw) * 9]; b.shot = null; b.kind = kind; b.thru = -1; p.grabCd = kind === 'chest' || kind === 'bounce' ? 0.6 : 0.28; p.follow = 0.25; this.setAnim(p, 'pass', kind); this.emit('pass', { player: p.id, ball: b.id, kind, to: mate ? mate.id : -1 });
  }

  ballStep(b) {
    if (b.st === 'held') { spinQuat(b, H); return; }
    if (b.st === 'dribble') { const o = this.player(b.owner); if (o && o.dr && o.dr.ph === 'hand') { spinQuat(b, H); return; } }
    stepBall(b, H, (type, sp, hoop) => this.touch(b, type, sp, hoop));
    for (const p of this.s.players) {
      if (b.owner === p.id || b.from === p.id && (p.grabCd > 0 || p.dk)) continue; const same = b.last === p.id && p.grabCd > 0; if (same) continue;
      const dx = b.p[0] - p.x, dz = b.p[2] - p.z; if (dx * dx + dz * dz > 1.7) continue;
      // hands: this is what a block physically is. A shooter's side leaves its own clean shot alone.
      const own = b.shot && this.player(b.shot.player)?.team === p.team && !b.shot.rim && !b.shot.board && !b.shot.floor && !b.shot.blocked; if (own) continue;
      if (b.st === 'shot' || b.st === 'pass' && this.player(b.from)?.team !== p.team) for (const [h, v] of [[p.hl, p.vl], [p.hr, p.vr]]) {
        const hx = b.p[0] - h[0], hy = b.p[1] - h[1], hz = b.p[2] - h[2], d = Math.hypot(hx, hy, hz); if (d > R + HAND || d < 1e-6) continue;
        const sh = b.shot, sp = contact(b, hx / d, hy / d, hz / d, SURF.hand, v[0] * 0.7, v[1] * 0.7, v[2] * 0.7);
        if (sp > 0.4 && sh && !sh.blocked && !sh.rim && !sh.board && this.player(sh.player).team !== p.team) { sh.blocked = p.id; b.last = p.id; this.emit('block', { player: p.id, victim: sh.player, ball: b.id, inHand: false }); }
      }
      if (b.p[1] > p.y + p.h + R || b.p[1] < p.y) continue; const d = Math.hypot(dx, dz), r = 0.2 + R; if (d >= r || d < 1e-6) continue;
      b.p[0] = p.x + dx / d * r; b.p[2] = p.z + dz / d * r; const c = contact(b, dx / d, 0, dz / d, SURF.body, p.vx, 0, p.vz); if (c > 1) b.last = p.id;
    }
  }
  touch(b, type, sp, hoop) {
    const s = b.shot, P = b.p; if (b.owner >= 0) { const p = this.player(b.owner); if (type === 'bounce' && p && p.dr) { p.dr.up = true; } }
    if (type === 'enter') return;
    if (type === 'score') return this.scored(b, hoop, sp);
    if (sp > 0.35) this.emit(type, { ball: b.id, hoop, speed: sp, x: P[0], y: P[1], z: P[2] });
    if (!s) return;
    if (type === 'rim') { if (sp > 0.15) s.rim++; } else if (type === 'board') s.board++; else if (type === 'pad') s.pad++;
    else if (type === 'bounce') { s.floor++; if (!s.done && (s.rim || s.board && P[1] < 1 || b.v[1] < 7.2)) this.missed(b); } // cannot climb back to the rim
  }
  scored(b, hoop, sp) {
    const s = b.shot, live = s && !s.scored; this.emit('net', { ball: b.id, hoop, speed: sp }); if (b.scoredTick && this.s.tick - b.scoredTick < 20) return; b.scoredTick = this.s.tick;
    const entry = Math.atan2(-b.v[1], Math.hypot(b.v[0], b.v[2]));
    if (!live) { this.emit('score', { player: b.last, ball: b.id, hoop, shot: 'tip', dist: 0, swish: false, bank: false, rimHits: 0, floorBounces: 0, entryAngle: entry, flight: 0, releaseTick: this.s.tick, x: 0, z: 0, contest: 0, dunk: '', oop: false, putback: false, assist: -1, shotId: -1, loose: true }); return; }
    s.scored = true; const late = s.done; s.done = true;
    this.emit('score', { player: s.player, ball: b.id, hoop, shot: s.type, dist: s.dist, swish: !s.rim && !s.board, bank: s.board > 0, rimHits: s.rim, floorBounces: s.floor, entryAngle: entry, flight: (this.s.tick - s.tick) * DT, releaseTick: s.tick, x: s.x, z: s.z, contest: s.contest, dunk: s.dunk, oop: s.oop, putback: s.putback, assist: s.assist, shotId: s.id, late,
      air: s.air, vx: s.vx, vz: s.vz, run: s.run, behind: s.behind, moves: s.moves, angle: s.angle, speed: s.speed, backspin: s.backspin, bankCall: s.bankCall, label: s.label, quality: s.quality });
    if (s.dunk) { this.emit('dunk', { player: s.player, variant: s.dunk, made: true, oop: s.oop, putback: s.putback }); }
  }
  missed(b) { const s = b.shot; if (!s || s.done) return; s.done = true; this.emit('miss', { player: s.player, ball: b.id, shot: s.type, dist: s.dist, x: s.x, z: s.z, shotId: s.id, label: s.label, contest: s.contest, blocked: s.blocked ?? -1, quality: s.quality, dunk: s.dunk }); if (s.dunk) this.emit('dunk', { player: s.player, variant: s.dunk, made: false }); }
  /** Lines, wedged balls, resting balls. */
  settle(b) {
    if (b.owner >= 0) { const p = this.player(b.owner); if (p && p.grounded && (Math.abs(p.x) > COURT.HW || Math.abs(p.z) > COURT.HL)) { if (!b.oob) { b.oob = 1; this.emit('oob', { ball: b.id, player: p.id, x: p.x, z: p.z }); } } else b.oob = 0; b.stuck = 0; return; }
    if (b.p[1] < R + 0.02 && (Math.abs(b.p[0]) > COURT.HW || Math.abs(b.p[2]) > COURT.HL)) { if (!b.oob) { b.oob = 1; this.emit('oob', { ball: b.id, player: b.last, x: b.p[0], z: b.p[2] }); } } else if (b.p[1] < R + 0.02) b.oob = 0;
    const slow = Math.hypot(b.v[0], b.v[1], b.v[2]) < 0.25; if (slow && b.p[1] > 1.5) { if (++b.stuck > 75) { b.stuck = 0; b.v[2] += (b.p[2] < 0 ? 1 : -1) * 1.6; b.v[0] += 0.5; b.v[1] += 1.4; } } else b.stuck = 0; // wedge between ring and glass: a nudge, as a referee would
    if (b.rest > 0.4 && b.shot && !b.shot.done) this.missed(b); if (b.rest > 0.4 && b.st !== 'free') { b.st = 'free'; b.shot = null; }
  }
}
export { contestOn, launch, lose };
