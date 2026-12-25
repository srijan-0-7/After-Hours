// Physical dribble. The ball is only ever pushed while the palm is on it; between pushes it is a free rigid body.
import { ACT, BALL, G, SURF } from '../core/config.js';
import { clamp, fwd, rgt, toWorld } from './util.js';

const R = BALL.R;
export const MOVES = {
  [ACT.LEFT]: { k: 'cross', hand: -1, dur: 0.42, side: 2.6, fwd: 0.4, low: 0.62, cost: 0.035 },
  [ACT.RIGHT]: { k: 'cross', hand: 1, dur: 0.42, side: 2.6, fwd: 0.4, low: 0.62, cost: 0.035 },
  [ACT.BEHIND]: { k: 'behind', hand: 0, dur: 0.55, side: 2.9, fwd: 0.7, low: 0.66, cost: 0.05, off: -0.34 },
  [ACT.LEGS]: { k: 'legs', hand: 0, dur: 0.5, side: 1.5, fwd: 0, low: 0.55, cost: 0.045, off: 0.02 },
  [ACT.STEPBACK]: { k: 'stepback', hand: 2, dur: 0.46, side: 0, fwd: -4.6, low: 0.78, cost: 0.06 },
  [ACT.SPIN]: { k: 'spin', hand: 0, dur: 0.62, side: 3.1, fwd: 1.6, low: 0.74, cost: 0.065 },
  [ACT.HESI]: { k: 'hesi', hand: 2, dur: 0.4, side: 0, fwd: -1.4, low: 1.0, cost: 0.02 },
  [ACT.INOUT]: { k: 'inout', hand: 2, dur: 0.4, side: 1.6, fwd: 0.5, low: 0.8, cost: 0.03 },
};
export const AIR_ACC = 9.5;       // how hard a handler can change direction while the ball is off the hand
const HOLD = 0.095;           // seconds of palm contact in a normal dribble
const REACH = 1.12;           // ball further than this from the chest is out of reach

export function homeHeight(p, cmd) {
  if (p.move) return p.move.low;
  const sp = Math.hypot(p.vx, p.vz);
  return (cmd.b & 2 ? 0.62 : cmd.b & 16 ? 0.7 : clamp(0.98 + sp * 0.02, 0.98, 1.1)) * p.h / 1.86;
}
export function startDribble(w, p, b) { p.dr = { ph: 'hand', t: 0, H: 0.9 }; b.st = 'dribble'; b.owner = p.id; }

/** Called once per tick for the ball handler. */
export function dribbleTick(w, p, b, cmd, dt) {
  const d = p.dr, H = homeHeight(p, cmd); d.t += dt;
  // buffered move: legal only from palm contact
  if (cmd.a && MOVES[cmd.a]) { p.buf = cmd.a; p.bufT = 0.5; }
  if (p.bufT > 0) p.bufT -= dt; else p.buf = 0;
  const ff0 = reachF(p, cmd); toWorld(p, p.hand * 0.3, H, ff0, HM);
  if (d.ph === 'hand') {
    if (p.buf && p.buf < 100 && !p.move && p.moveCd <= 0) beginMove(w, p, p.buf);
    // bounded spring pulls the ball to the hand's home while the palm rides it down
    const u = clamp(d.t / HOLD, 0, 1), ty = p.y + H - 0.05 - u * 0.07, m = Math.hypot(b.p[0] - p.x, b.p[2] - p.z);
    const k = 260, c = 26, lim = 95;
    let ax = (HM[0] - b.p[0]) * k + (p.vx - b.v[0]) * c, ay = (ty - b.p[1]) * k - b.v[1] * c, az = (HM[2] - b.p[2]) * k + (p.vz - b.v[2]) * c;
    const a = Math.hypot(ax, ay, az), s = a > lim ? lim / a : 1;
    b.v[0] += ax * s * dt; b.v[1] += ay * s * dt; b.v[2] += az * s * dt;
    for (let i = 0; i < 3; i++) b.p[i] += b.v[i] * dt;
    if (b.p[1] < R) { b.p[1] = R; b.v[1] = Math.abs(b.v[1]) * 0.6; }
    if (m > REACH + 0.25) return lose(w, p, b, 'reach');
    if (d.t >= HOLD) push(w, p, b, H, ff0);
  } else {
    // reception: the rising ball must come within the arm's reach near hand height
    const dx = b.p[0] - p.x, dz = b.p[2] - p.z, m = Math.hypot(dx, dz), r = rgt(p.yaw), side = (dx * r[0] + dz * r[1]);
    const tol = REACH * (1 - 0.28 * p.chaos);
    if (b.v[1] > -1.6 && d.up && b.p[1] > p.y + H - 0.17 || d.up && b.v[1] <= 0 && b.p[1] > p.y + 0.3) {
      if (m < tol) { d.ph = 'hand'; d.t = 0; p.hand = Math.abs(side) > 0.12 ? (side > 0 ? 1 : -1) : d.to; w.emit('dribble', { player: p.id, ball: b.id }); return; }
      if (b.v[1] <= 0) return lose(w, p, b, 'control');
    }
    if (d.up && b.v[1] < 0 && b.p[1] < p.y + 0.3 || d.t > 1.3 || m > 1.9) return lose(w, p, b, 'control');
  }
}
const HM = [0, 0, 0];

/** How far in front the ball is carried. Protecting tucks it beside the hip. */
const reachF = (p, cmd) => (cmd.b & 2 ? 0.3 : p.move ? 0.56 : 0.74);

function push(w, p, b, H, ff0) {
  const d = p.dr, mv = p.move && !p.move.used ? p.move : null;
  if (mv) mv.used = true;
  const to = mv ? mv.to : p.hand, hc = H; d.to = to; d.ph = 'air'; d.t = 0; d.up = false; d.H = H;
  const e = (s) => Math.max(0.2, SURF.floor.e - SURF.floor.eSlow * s), y0 = Math.max(0.05, b.p[1] - R);
  const sp = Math.hypot(p.vx, p.vz), apex = hc + (sp > 5 ? 0.07 : 0.12) - R, up = Math.sqrt(2 * G * apex) * 1.02; let dn = up / 0.77;
  for (let i = 0; i < 3; i++) dn = up / e(dn);
  const v0 = Math.sqrt(Math.max(1.2, dn * dn - 2 * G * y0)), t1 = (dn - v0) / G, rise = Math.max(0, up * up - 2 * G * (hc - 0.1 - R)), T = t1 + (up - Math.sqrt(rise)) / G;
  // aim for where the receiving hand will be, from the handler's current motion
  const r = rgt(p.yaw), f = fwd(p.yaw), off = 0.3 * to, ff = mv && mv.off !== undefined ? 0.34 : ff0;
  const dv = AIR_ACC * T, ex0 = p.wvx - p.vx, ez0 = p.wvz - p.vz, el = Math.hypot(ex0, ez0), kk = p.move ? 0.1 : el > dv ? dv / el : 1, tt = el > 1e-3 ? 1 - 0.5 * Math.min(1, el / dv) : 0; // mean velocity while the ball is down
  const mvx = p.vx + ex0 * kk * tt, mvz = p.vz + ez0 * kk * tt, px = p.x + mvx * T + r[0] * off + f[0] * ff, pz = p.z + mvz * T + r[1] * off + f[1] * ff;
  // mistimed chains and tired hands push the ball off line, always in the direction of travel
  const err = p.chaos * p.chaos * 0.55, ex = p.vx * err * 0.14 + r[0] * to * err, ez = p.vz * err * 0.14 + r[1] * to * err;
  b.v[0] = (px + ex - b.p[0]) / T; b.v[2] = (pz + ez - b.p[2]) / T; b.v[1] = -v0;
  b.w[0] = b.v[2] / R; b.w[2] = -b.v[0] / R; b.w[1] = 0; // rolling spin so the bounce keeps its pace
  if (mv && mv.k === 'spin') p.spinYaw = mv.to * -1;
}

export function beginMove(w, p, a) {
  const M = MOVES[a]; let to = M.hand === 0 ? -p.hand : M.hand === 2 ? p.hand : M.hand, k = M.k;
  if (k === 'cross' && to === p.hand) { k = 'inout'; } // pressing the side the ball is already on = in-and-out
  const since = w.s.tick - p.lastMove; p.chain = since < 100 ? p.chain + 1 : 1;
  // rhythm: a move started right on top of the last one is loose, a measured one is tight
  const rush = since < 34 ? (34 - since) / 34 : 0;
  p.chaos = clamp(p.chaos + rush * 0.7 + (p.chain > 3 ? 0.22 * (p.chain - 3) : 0) + (p.stamina < 0.2 ? 0.25 : 0), 0, 1);
  p.stamina = clamp(p.stamina - M.cost * (1 + 0.35 * (p.chain - 1)), 0, 1);
  const r = rgt(p.yaw), f = fwd(p.yaw), dir = k === 'inout' ? p.hand : k === 'stepback' ? 0 : to;
  p.move = { k, t: 0, dur: M.dur, dir, to, low: M.low, off: M.off, used: false, a };
  const q = (0.6 + 0.4 * p.stamina) * p.speedK, sv = M.side * dir * q, fv = M.fwd * q;
  if (k === 'stepback') { const lat = clamp((p.vx * r[0] + p.vz * r[1]) / 4, -1, 1); p.vx = f[0] * fv + r[0] * lat * 3.6; p.vz = f[1] * fv + r[1] * lat * 3.6; p.move.dir = Math.abs(lat) > 0.3 ? Math.sign(lat) : 0; p.sep = w.s.tick; }
  else if (k === 'hesi') { p.vx *= 0.35; p.vz *= 0.35; }
  else { p.vx = p.vx * 0.55 + r[0] * sv + f[0] * fv; p.vz = p.vz * 0.55 + r[1] * sv + f[1] * fv; }
  p.moveCd = M.dur * 0.75; p.lastMove = w.s.tick; p.buf = 0; p.hist[k] = (p.hist[k] || 0) + 1; p.hist.last = k + (dir > 0 ? 'R' : dir < 0 ? 'L' : '');
  w.emit('move', { player: p.id, k, dir }); w.emit('squeak', { player: p.id, x: p.x, z: p.z });
  // a defender leaning hard the wrong way loses balance; reading the move or staying in stance avoids it
  if (dir) for (const o of w.s.players) if (o.team !== p.team && o.grounded && o.stun <= 0) {
    const dx = o.x - p.x, dz = o.z - p.z, dd = Math.hypot(dx, dz); if (dd > 2.3 || dx * f[0] + dz * f[1] < 0.2) continue;
    const lean = -(o.vx * r[0] + o.vz * r[1]) * dir, lim = o.stance ? 3.1 : 2.1; // moving against the new direction
    if (lean > lim && rush < 0.3) { o.stun = 0.55; w.setAnim(o, 'stumble', ''); w.emit('ankle', { player: p.id, by: k, victim: o.id }); }
  }
}
/** While the ball is on the floor the handler runs to where it will come up. Bounded leg force, weaker when the handle is loose, the ball is never touched. */
export function followDribble(p, b, dt) {
  const up = p.y + p.dr.H - 0.15, vy = b.v[1]; let t, v0 = vy;
  if (vy < 0 && !p.dr.up) { const d = Math.max(0, b.p[1] - R), vi = Math.sqrt(vy * vy + 2 * G * d); t = (vi + vy) / G; v0 = vi * 0.77; const q = v0 * v0 - 2 * G * (up - R); t += (v0 - Math.sqrt(Math.max(0, q))) / G; } else { const q = v0 * v0 - 2 * G * Math.max(0, up - b.p[1]); t = Math.max(0, (v0 - Math.sqrt(Math.max(0, q))) / G); }
  t = Math.max(t, 0.05); const ex = b.p[0] - p.x + (b.v[0] - p.vx) * t, ez = b.p[2] - p.z + (b.v[2] - p.vz) * t, m = Math.hypot(ex, ez), over = m - 0.95; if (over <= 0) return;
  const a = Math.min(over / t, 30 * (1 - p.chaos) * dt) / m, top = Math.max(Math.hypot(p.vx, p.vz), 6.7 * p.speedK); p.vx += ex * a; p.vz += ez * a; const v = Math.hypot(p.vx, p.vz); if (v > top) { p.vx *= top / v; p.vz *= top / v; } // chasing the bounce never makes anyone faster than their sprint
}
export function lose(w, p, b, why) {
  b.st = 'free'; b.owner = -1; b.last = p.id; b.from = p.id; p.ball = -1; p.dr = null; p.move = null; p.shot = null; p.grabCd = 0.3;
  w.emit('lost', { player: p.id, ball: b.id, why });
}
