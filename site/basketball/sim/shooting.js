// Shot preparation, timing, launch and dunks. Every ball leaves the hand with a velocity and is then only physics.
import { ACT, BALL, BTN, COURT, G, HOOP, HOOPS } from '../core/config.js';
import { backspin, dirVel, flyTo, samplePath, solveBank, solveDirect } from './ballistics.js';
import { clamp, fwd, rgt, smooth, wrap } from './util.js';

// T: seconds to the ideal release, win: half window, th: launch angle, spin: rev/s, comp: share of body velocity the shooter corrects
export const SHOTS = {
  set: { T: 0.62, win: 0.058, th: 0.90, spin: 2.6, comp: 0.99, jump: 0 },
  free: { T: 0.80, win: 0.060, th: 0.92, spin: 2.6, comp: 1, jump: 0 },
  jumper: { T: 0.60, win: 0.052, th: 0.90, spin: 2.8, comp: 0.96, jump: 0.62 },
  three: { T: 0.68, win: 0.047, th: 0.89, spin: 2.9, comp: 0.96, jump: 0.55 },
  fadeaway: { T: 0.62, win: 0.040, th: 0.98, spin: 2.6, comp: 0.90, jump: 0.72 },
  stepback: { T: 0.60, win: 0.042, th: 0.93, spin: 2.8, comp: 0.92, jump: 0.60 },
  running: { T: 0.50, win: 0.036, th: 0.93, spin: 2.2, comp: 0.88, jump: 0.70 },
  floater: { T: 0.40, win: 0.050, th: 1.05, spin: 1.2, comp: 0.975, jump: 0.75 },
  layup: { T: 0.40, win: 0.080, th: 1.05, spin: 0.9, comp: 0.97, jump: 0.95 },
  reverse: { T: 0.46, win: 0.062, th: 1.12, spin: 1.2, comp: 0.95, jump: 0.95 },
  hook: { T: 0.55, win: 0.045, th: 1.02, spin: 1.8, comp: 0.95, jump: 0.55 },
  deep: { T: 0.78, win: 0.034, th: 0.84, spin: 2.6, comp: 0.95, jump: 0.55 },
  tip: { T: 0.10, win: 0.090, th: 1.05, spin: 0, comp: 0.97, jump: 0 },
  dunk: { T: 0.45, win: 0.120, th: -1.2, spin: 0, comp: 1, jump: 1 },
};
const LABELS = [[-3.2, 'Very early'], [-1.9, 'Early'], [-1, 'Slightly early'], [1, 'Excellent'], [1.9, 'Slightly late'], [3.2, 'Late'], [1e9, 'Very late']];
export const labelFor = (u) => { for (const [k, l] of LABELS) if (u <= k) return l; return 'Very late'; };

export function targetHoop(w, p) {
  if (w.s.half) return 0;
  let best = 0, bs = 1e9;
  for (const h of HOOPS) { const dx = h.x - p.x, dz = h.z - p.z, s = Math.abs(wrap(Math.atan2(-dx, -dz) - p.yaw)) + Math.hypot(dx, dz) * 0.02; if (s < bs) { bs = s; best = h.i; } }
  return best;
}
/** 0..1 from the nearest defender's distance, angle and raised hands. */
export function contestOn(w, p) {
  let best = 0; const f = fwd(p.yaw);
  for (const o of w.s.players) if (o.team !== p.team && o.stun <= 0) {
    const dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz); if (d > 2.6) continue;
    const front = 0.55 + 0.45 * ((dx * f[0] + dz * f[1]) / (d || 1)), up = Math.max(o.hl[1], o.hr[1]) - (p.y + p.h);
    best = Math.max(best, clamp((2.1 - d) / 1.35, 0, 1) * clamp(front, 0, 1) * clamp(0.55 + up * 0.8, 0.3, 1));
  }
  return best;
}
function classify(w, p, cmd, hoop) {
  const h = HOOPS[hoop], dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz) || 1e-6, sp = Math.hypot(p.vx, p.vz);
  const to = (p.vx * dx + p.vz * dz) / d, lat = Math.sqrt(Math.max(0, sp * sp - to * to)), behind = (p.z - h.z) * h.face < 0.15;
  if (w.s.shotOnly === 'free') return 'free';
  if (d < (to > 4.4 ? 4.3 : 3.3) && (to > 1.3 || !p.grounded || cmd.b & BTN.JUMP && d < 2.4)) return behind ? 'reverse' : 'layup';
  if (w.s.tick - p.sep < 46) return 'stepback';
  if (cmd.b & BTN.PROTECT && d < 5) return 'hook';
  if (d > 10.2) return 'deep';
  if (to < -1.1) return 'fadeaway';
  if (d < 5 && to > 1.6) return 'floater';
  if (sp > 3.1 && lat > 1.5 || to > 3) return 'running';
  const three = d > 6.3; if (sp < 0.7 && !(cmd.b & BTN.JUMP) && p.near > 2.6) return three ? 'three' : 'set';
  return three ? 'three' : 'jumper';
}
export function startShot(w, p, b, cmd, force) {
  const hoop = targetHoop(w, p), type = force || classify(w, p, cmd, hoop), S = SHOTS[type], h = HOOPS[hoop];
  p.shot = { type, t: 0, T: S.T, win: S.win, dist: Math.hypot(h.x - p.x, h.z - p.z), contest: 0, hoop, bank: false, jumped: !p.grounded, y0: p.y, moves: w.s.tick - p.lastMove < 110 ? p.hist.last || '' : '' };
  p.move = null; p.dr = null; b.st = 'held'; b.owner = p.id; w.setAnim(p, type === 'layup' || type === 'reverse' || type === 'floater' ? 'layup' : 'shoot', type);
}
export function shotTick(w, p, b, cmd, dt) {
  const s = p.shot, S = SHOTS[s.type], h = HOOPS[s.hoop]; s.t += dt;
  s.dist = Math.hypot(h.x - p.x, h.z - p.z); const c = contestOn(w, p); s.contest = Math.max(s.contest * 0.985, c);
  const sp = Math.hypot(p.vx, p.vz), hard = s.type === 'layup' || s.type === 'reverse' ? 1 : clamp(1.2 - s.dist * 0.045, 0.45, 1.05);
  s.win = S.win * p.winK * hard * (1 - 0.45 * s.contest) * (0.65 + 0.35 * Math.sqrt(p.stamina)) * (S.comp > 0.95 ? clamp(1.08 - sp * 0.07, 0.7, 1.05) : 1);
  const lift = s.type === 'layup' || s.type === 'reverse' || s.type === 'floater' ? 0.10 : S.T - 0.24;
  if (S.jump && !s.jumped && p.grounded && s.t >= lift) { s.jumped = true; w.jump(p, S.jump); }
  const held = cmd.b & BTN.SHOOT;
  if (!held || s.t > S.T * 1.75) {
    if (!held && s.t < S.T * 0.36 && !s.jumped) { // pump fake
      p.shot = null; p.fakeT = 0.3; p.hist.fakes = (p.hist.fakes || 0) + 1; w.setAnim(p, 'hold', 'fake'); w.emit('fake', { player: p.id }); return;
    }
    if (s.t < S.T * 0.45) return; // the hand is still under the ball: finish the lift first
    release(w, p, b, cmd);
  }
}
/** Aim picks rim or board from where the player is really looking. */
function aim(w, p, b, s) {
  const h = HOOPS[s.hoop], ey = p.y + p.eye, dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz) || 1e-6;
  const yR = Math.atan2(-dx, -dz), pR = Math.atan2(h.y - ey, d), out = { yaw: yR, pit: pR, bank: false };
  const side = Math.abs(Math.atan2(dx, Math.abs(dz))), front = (p.z - h.z) * h.face > 0.1;
  if (front && d < 8.5) { // where a bank from here would touch the glass
    const a = Math.abs(p.z - h.board), g = Math.abs(h.z - h.board), bx = h.x + (p.x - h.x) * (g / (g + a * 0.8)), by = 3.45;
    const bd = Math.hypot(bx - p.x, h.board - p.z), yB = Math.atan2(-(bx - p.x), -(h.board - p.z)), pB = Math.atan2(by - ey, bd);
    const eR = Math.hypot(wrap(p.yaw - yR), (p.pitch - pR) * 0.8), eB = Math.hypot(wrap(p.yaw - yB), (p.pitch - pB) * 0.8), lay = s.type === 'layup';
    if (lay ? side > 0.42 && side < 1.35 : eB < eR && eB < 0.13 && s.type !== 'reverse') { out.bank = true; out.yaw = yB; out.pit = pB; }
  }
  return out;
}
export function release(w, p, b, cmd) {
  const s = p.shot, S = SHOTS[s.type], h = HOOPS[s.hoop], A = aim(w, p, b, s), P = b.p.slice();
  let u = (s.t - S.T) / s.win; const lab = labelFor(u), err = s.t - S.T, close = s.type === 'layup' || s.type === 'reverse' || s.type === 'tip';
  let ey = wrap(p.yaw - A.yaw), ep = p.pitch - A.pit;
  // aim assistance fades out: a shot aimed clearly elsewhere goes elsewhere
  const lim0 = close ? 0.6 : 0.09, lim1 = close ? 1.3 : 0.26, k = p.assist * (1 - clamp((Math.abs(ey) - lim0) / (lim1 - lim0), 0, 1));
  const ay = close && Math.abs(ey) < 0.6 ? ey * 0.02 : ey * (1 - k);
  const dH = Math.hypot(h.x - P[0], h.z - P[2]); let th = S.th + clamp((3.8 - dH) * 0.11, 0, 0.24) + clamp(ep * 0.3, -0.12, 0.2) - clamp(u, -3, 3) * 0.006, spin = S.spin * 2 * Math.PI * clamp(1 - Math.abs(u) * 0.08, 0.5, 1);
  if (close) { const dy = h.y - P[1], dd = Math.hypot(h.x - P[0], h.z - P[2]); th = Math.max(S.th, Math.atan2(dy + 0.42, dd)); if (dd < 0.55) th = Math.max(th, 1.3); }
  const wantBank = A.bank && !(close && dH < 0.62); if (close && wantBank) th = clamp(Math.atan2(h.y - P[1] + 0.62, dH + 0.25), 0.7, 1.12); // off the top of the square
  let sol = wantBank ? solveBank(P, s.hoop, th, spin) : null; if (wantBank && !sol) sol = solveBank(P, s.hoop, th - 0.12, spin);
  if (!sol) sol = solveDirect(P, h.x, h.y, h.z, clamp(th, 0.6, 1.42), spin) || { s: 9, az: A.yaw, th: 0.9, bank: false };
  // timing: early is short and flat, late is long. Continuous, nothing random.
  const uc = clamp(u, -5, 5), body = 1 + s.contest * 0.5 + (1 - p.stamina) * 0.35;
  const depth = close ? 0.35 : 1, ds = (0.0042 * uc + 0.0052 * uc * Math.abs(uc)) * body * depth, side = (0.0016 * uc * Math.abs(uc) + 0.0012 * uc) * p.hand * body * depth;
  const wide = Math.max(0, Math.abs(ep) - 0.16) * Math.sign(ep) * 0.3; // looking far above or below the target changes the depth
  const V = dirVel(sol.az + ay + side, sol.th, sol.s * (1 + ds + (close ? 0 : wide + ep * 0.012 * (1 - k))));
  const miss = 1 - S.comp; V[0] += p.vx * miss; V[2] += p.vz * miss;
  launch(w, p, b, V, backspin(sol.az + ay, spin), s.type, { err, u, label: lab, bank: sol.bank, quality: clamp(1 - Math.abs(u) / 4, 0, 1), aim: Math.abs(ey) });
}
export function launch(w, p, b, V, W, type, x = {}) {
  const s = p.shot, hoop = s ? s.hoop : targetHoop(w, p), h = HOOPS[hoop], sp = Math.hypot(...V), id = ++w.s.shotId;
  b.st = 'shot'; b.owner = -1; b.last = p.id; b.from = p.id; b.v = V.slice(); b.w = W.slice(); b.thru = -1; b.rest = 0;
  const dist = Math.hypot(h.x - p.x, h.z - p.z), dir = Math.hypot(p.vx, p.vz);
  b.shot = { id, player: p.id, type, hoop, x: p.x, z: p.z, dist, tick: w.s.tick, rim: 0, board: 0, floor: 0, pad: 0, contest: s ? s.contest : 0, air: !p.grounded, jumpH: p.y, vx: p.vx, vz: p.vz, run: dir,
    dunk: type === 'dunk' ? (x.variant || 'one') : '', oop: !!p.oop, putback: !!p.putback, assist: p.recvFrom >= 0 && w.s.tick - p.recvT < 240 ? p.recvFrom : -1, bankCall: !!x.bank, label: x.label || '', quality: x.quality || 0, err: x.err || 0,
    behind: (p.z - h.z) * h.face < -0.35, moves: s ? s.moves || '' : '', angle: Math.atan2(V[1], Math.hypot(V[0], V[2])), speed: sp, backspin: Math.hypot(...W) / (2 * Math.PI), done: false, entry: 0 };
  p.ball = -1; p.shot = null; p.dr = null; p.move = null; p.grabCd = 0.42; p.oop = false; p.putback = false; p.follow = 0.42;
  if (type !== 'dunk') w.setAnim(p, 'follow', type);
  w.emit('release', { player: p.id, ball: b.id, shot: type, dist, label: x.label || '', err: x.err || 0, quality: x.quality || 0, contest: b.shot.contest, angle: b.shot.angle, speed: sp, backspin: b.shot.backspin, x: p.x, z: p.z, shotId: id, hoop, bank: !!x.bank });
}
/** Training overlay: where the ball goes if it is released right now with perfect timing at the current aim. */
export function predict(w, p) {
  const b = w.s.balls[p.ball]; if (!b) return null;
  const hoop = targetHoop(w, p), h = HOOPS[hoop], s = p.shot || { type: 'jumper', hoop, t: 0 }, S = SHOTS[s.type] || SHOTS.jumper, A = aim(w, p, b, s);
  const P = [p.x + fwd(p.yaw)[0] * 0.3, p.y + p.h * 1.18, p.z + fwd(p.yaw)[1] * 0.3], sol = (A.bank && solveBank(P, hoop, S.th, S.spin * 6.283)) || solveDirect(P, h.x, h.y, h.z, Math.max(0.6, S.th), S.spin * 6.283); if (!sol) return null;
  const ey = wrap(p.yaw - A.yaw), k = p.assist * (1 - clamp((Math.abs(ey) - 0.09) / 0.17, 0, 1)), az = sol.az + ey * (1 - k), V = dirVel(az, sol.th, sol.s), W = backspin(az, S.spin * 6.283), o = [0, 0, 0, 0];
  const land = flyTo(P, V, W, h.y, hoop, true, o);
  return { path: samplePath(P, V, W, hoop), dist: Math.hypot(h.x - p.x, h.z - p.z), angle: sol.th, entry: land ? o[3] : 0, speed: sol.s, backspin: S.spin, land: land ? [o[0], o[1]] : null, bank: sol.bank };
}

// ---- dunks ---------------------------------------------------------------
export const palmNeed = HOOP.Y + BALL.R + 0.035;
export function dunkPlan(w, p, hoop) {
  const h = HOOPS[hoop], dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz) || 1e-6, sp = Math.hypot(p.vx, p.vz), to = (p.vx * dx + p.vz * dz) / d;
  const jv = p.jumpV * (1 + clamp(sp - 3, 0, 3.4) * 0.03) * (0.88 + 0.12 * Math.sqrt(p.stamina)), top = p.reach + jv * jv / (2 * G);
  const tNeed = top > palmNeed ? (jv + Math.sqrt(Math.max(0, jv * jv - 2 * G * (palmNeed - p.reach)))) / G : 0; // last moment the hands are high enough
  const arm = p.reach - p.h * 0.82, slack = Math.sqrt(Math.max(0, arm * arm - Math.pow(clamp(palmNeed - (top - arm), 0, arm), 2)));
  const tm = jv / G; return { ok: top > palmNeed, top, jv, to, d, takeoff: to * tm + Math.min(0.5, slack), tNeed, sp };
}
const VAR = { [ACT.LEGS]: 'windmill', [ACT.BEHIND]: 'reverse', [ACT.STEPBACK]: 'tomahawk', [ACT.SPIN]: 'reverse' };
export function tryDunk(w, p, b, cmd) {
  const hoop = targetHoop(w, p), P = dunkPlan(w, p, hoop);
  if (!P.ok || P.d > 5.2 || P.to < 2.2 || p.stamina < 0.12) return false;
  p.dk = { ph: 'gather', t: 0, hoop, v: cmd.b & BTN.PROTECT ? 'two' : 'one', trick: 0 }; p.dr = null; p.move = null; p.shot = null; b.st = 'held'; b.owner = p.id;
  w.setAnim(p, 'gather', 'dunk'); return true;
}
/** Direct catch in the air: the alley-oop and putback route. */
export function airDunk(w, p, b) {
  const hoop = targetHoop(w, p), h = HOOPS[hoop]; if (p.grounded || Math.hypot(h.x - p.x, h.z - p.z) > 1.5) return false;
  p.dk = { ph: 'air', t: 0, hoop, v: 'two', trick: 0, oop: true, miss: false }; p.dr = null; b.st = 'held'; b.owner = p.id; w.setAnim(p, 'dunk', 'two'); return true;
}
export function dunkTick(w, p, b, cmd, dt) {
  const k = p.dk, h = HOOPS[k.hoop], dx = h.x - p.x, dz = h.z - p.z, d = Math.hypot(dx, dz) || 1e-6; k.t += dt;
  if (cmd.b & BTN.PROTECT && k.ph !== 'hang') k.v = 'two';
  if (cmd.a && VAR[cmd.a] && k.ph !== 'hang') { k.v = VAR[cmd.a]; k.trick = 1; p.anim.v = k.v; }
  if (k.ph === 'gather') {
    const P = dunkPlan(w, p, k.hoop);
    if (!(cmd.b & BTN.SHOOT) && k.t < 0.12) { p.dk = null; startShot(w, p, b, cmd, d < 3.4 ? 'layup' : 'floater'); return; }
    // bounded steering of the last two steps, the player keeps the momentum they brought
    const sp = Math.hypot(p.vx, p.vz), s = Math.max(sp, 3.2), gx = dx / d * s, gz = dz / d * s, a = 13 * dt, ex = gx - p.vx, ez = gz - p.vz, e = Math.hypot(ex, ez) || 1, m = Math.min(1, a / e); p.vx += ex * m; p.vz += ez * m;
    if (P.d <= P.takeoff + 0.04) {
      if (!P.ok) { p.dk = null; startShot(w, p, b, cmd, 'layup'); return; }
      k.ph = 'air'; k.t = 0; k.top = P.top; p.vy = P.jv; p.grounded = false; p.stamina = clamp(p.stamina - 0.07, 0, 1); w.setAnim(p, 'dunk', k.v); w.emit('jump', { player: p.id });
    } else if (k.t > 0.9) { p.dk = null; startShot(w, p, b, cmd, d < 3.4 ? 'layup' : 'running'); }
    return;
  }
  if (k.ph === 'air') {
    const hb = b.p, off = Math.hypot(hb[0] - h.x, hb[2] - h.z), high = hb[1] - BALL.R > HOOP.Y - 0.005, away = p.vx * dx + p.vz * dz < 0 && d > 0.2, want = !(cmd.b & BTN.SHOOT) || p.vy < -0.9 || away; // holding on slams at the last sensible moment
    const slow = k.v === 'windmill' ? 0.42 : k.v === 'tomahawk' || k.v === 'reverse' ? 0.3 : 0.12;
    if (high && off < 0.1 && want && k.t > slow) return slam(w, p, b, k, h, true);
    // never aligned: the ball still leaves the hand and meets the iron or the glass
    if (p.vy < 0 && (hb[1] < HOOP.Y + BALL.R - 0.03 && k.t > 0.2 || p.grounded)) return slam(w, p, b, k, h, false);
    return;
  }
}
function slam(w, p, b, k, h, clean) {
  const dx = h.x - b.p[0], dz = h.z - b.p[2]; p.shot = { hoop: k.hoop, contest: contestOn(w, p), moves: '' }; if (k.oop) p.oop = p.oop || false;
  launch(w, p, b, [dx * 5 + p.vx * 0.12, clean ? -5.6 : -1.5, dz * 5 + p.vz * 0.12], [0, 0, 0], 'dunk', { variant: k.v, label: clean ? 'Excellent' : 'Late', quality: clean ? 1 : 0.3 });
  k.ph = 'hang'; k.t = 0; k.clean = clean; k.ball = b.id; w.setAnim(p, clean ? 'hang' : 'dunk', k.v);
}
/** After the slam: optional rim hang, then natural fall. */
export function hangTick(w, p, cmd, dt) {
  const k = p.dk, h = HOOPS[k.hoop]; k.t += dt;
  if (!k.clean || k.t > 0.95 || k.t > 0.16 && !(cmd.b & BTN.JUMP)) { p.dk = null; return false; }
  const ty = HOOP.Y - p.reach + 0.02, q = 1 - Math.exp(-14 * dt); p.vy = (ty - p.y) * 9; p.vx *= 1 - q * 0.6; p.vz *= 1 - q * 0.6;
  p.vx += (h.x + h.face * 0 - p.x) * 1.5 * dt; return true;
}
export { smooth, rgt, COURT };
