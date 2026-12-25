// With the ball. Every candidate gets one value: U = Ps*Vshot + Pr*Vcont - Pt*Cto - energy - time, and Ps + Pr + Pt + Pdead = 1.
import { ACT, BTN, COURT, DT, HOOP, shotValue, region } from '../core/config.js';
import { clamp, wrap } from '../sim/util.js';
import { dunkPlan } from '../sim/shooting.js';
import { shotP, strain } from './model.js';

const E = { x: 0, z: 0 };
// Measured finishing rate of each plan divided by the raw estimate, from AI-v-AI games. See tests/ai.test.mjs.
export const CAL = { shoot: 0.9, drive: 1.6, move: 1.4, stepback: 0.92, fake: 1, layup: 1, floater: 1, dunk: 1, hook: 1.4 };
const REB = 0.24, CTO = 0.75;
export const HOUSE = [1, 2];

export function resetOffence(ai) { ai.plan = null; ai.sh = null; ai.poss0 = 0; ai.had = -9; ai.opts = ai.opts || []; ai.nopt = 0; ai.fakeCd = 0; ai.cutT = 0; ai.cutting = false; ai.spot = 0; ai.spotSet = false; ai.passCd = 0; ai.lastK = ''; ai.tempo = 2; }

function begin(ai, k, o) { ai.plan = { k, t0: ai.w.s.tick, t1: 0, stage: 0, dir: o ? o.dir : 0, act: o ? o.act : 0, to: o ? o.to : -1, slow: 0, until: 0, bank: false, done: false, sway: 1 }; return ai.plan; }

export function offence(ai, w, p, info) {
  const H = ai.hoop, dx = H.x - p.x, dz = H.z - p.z, D = Math.hypot(dx, dz) || 1e-6, tick = w.s.tick; if (ai.had < tick - 1) { ai.poss0 = tick; ai.plan = null; ai.tempo = 1.6 + ai.rand() * 2.8; } ai.had = tick;
  if (ai.fakeCd > 0) ai.fakeCd--;
  if (p.shot) return shooting(ai, w, p, D);
  if (p.dk) { ai.hold(BTN.SHOOT | BTN.JUMP | BTN.SPRINT); if (ai.profile.like.post > 0.2) ai.hold(BTN.PROTECT); ai.look(H.x, HOOP.Y, H.z); ai.moveTo(H.x, H.z, 1); return; }
  ai.sh = null;
  const lag = tick - ai.f.tick, q = ai.nearest(ai.f, p, w), d = E; let gap = 9, lat = 0, along = 9;
  const ux = dx / D, uz = dz / D, rx = -uz, rz = ux; // r = right when facing the hoop
  if (q) { ai.lead(q, lag, d); const ax = d.x - p.x, az = d.z - p.z; gap = Math.hypot(ax, az); along = ax * ux + az * uz; lat = ax * rx + az * rz; }
  const S = ai.S || (ai.S = {}); S.D = D; S.ux = ux; S.uz = uz; S.rx = rx; S.rz = rz; S.gap = gap; S.lat = lat; S.along = along; S.q = q; S.dx = d.x; S.dz = d.z; S.to = p.vx * ux + p.vz * uz; S.sp = Math.hypot(p.vx, p.vz);
  S.front = !!q && along > -0.15 && along < D + 0.4; S.lane = S.front && Math.abs(lat) < 0.75;
  if (!p.grounded) { ai.look(H.x, HOOP.Y, H.z); if (D < 2.2 && !info.mustClear) ai.press(BTN.SHOOT); return; }
  if (info.mustClear && shotValue(p.x, p.z, H.i) !== 3) return clear(ai, w, p, S);
  if (ai.plan && ai.plan.k === 'clear') ai.plan = null;
  const clk = info.shotClock > 0 ? info.shotClock : 99, age = (tick - ai.poss0) * DT;
  if (!ai.plan || ai.plan.done || ai.heavy && ai.plan.k === 'hold' && tick >= ai.plan.until) choose(ai, w, p, info, S, clk, age);
  run(ai, w, p, info, S, clk);
}

// ---- values ---------------------------------------------------------------
/** Contest (0..1) and block chance a defender now `gap` away will bring to a release `T` seconds from now. */
function pressure(ai, S, T, extra = 0) {
  if (!S.q || S.q.stun) return [0, 0]; const seen = Math.max(0, T - 0.24), dd = Math.max(0.62, S.gap + extra - seen * (S.front ? 2.6 : 1.6)), fr = S.front ? 1 : 0.62, c = clamp((2.1 - dd) / 1.35, 0, 1) * fr * 0.92;
  const tall = clamp((S.q.reach - ai.p.reach) * 1.1, -0.2, 0.3), b = clamp((1.32 - dd) / 0.7, 0, 1) * (S.front ? 0.42 : 0.16) * (1 + tall) + (S.gap < 1.1 && S.front ? 0.08 : 0); return [c, clamp(b, 0, 0.75)];
}
function add(ai, k, o) {
  const i = ai.nopt++, e = ai.opts[i] || (ai.opts[i] = {}), pt = clamp(o.pt || 0, 0, 1), ps = clamp(o.ps || 0, 0, 1 - pt), rest = Math.max(0, 1 - ps - pt);
  e.k = k; e.dir = o.dir || 0; e.act = o.act || 0; e.to = o.to ?? -1; e.bank = false; e.ps = ps; e.pt = pt; e.pr = rest * (o.keep ?? REB); e.pd = rest - e.pr; e.v = o.v; e.vc = o.vc; e.cost = (o.en || 0) + (o.tm || 0); e.like = o.like || 0;
  e.U = ps * o.v + e.pr * o.vc - pt * CTO - e.cost + e.like; return e;
}
export function evaluate(ai, w, p, info, S, clk, age) {
  const like = ai.profile.like, H = ai.hoop, D = S.D, st = p.stamina, urge = Math.min(clk - 0.9, 12.5 - age), late = clamp(urge / 4.5, 0, 1), val = info.values || HOUSE, v = shotValue(p.x, p.z, H.i) === 3 ? val[1] : val[0], v2 = val[0];
  const base = 0.31 * val[1], Vc = base * (0.12 + 0.88 * late), Vr = base * 0.95, tm = 0.05 * val[0]; ai.nopt = 0;
  const type = D > 10.2 ? 'deep' : D > 6.3 ? 'three' : S.gap > 2.6 ? 'set' : 'jumper', T = type === 'three' ? 0.68 : type === 'deep' ? 0.78 : 0.6;
  const [c0, b0] = pressure(ai, S, T + 0.1), wait = Math.abs(wrap(ai.yawTo(H.x, H.z) - p.yaw)) > 0.5 ? 0.02 : 0;
  const shot = add(ai, 'shoot', { ps: shotP(p, ai.skill, type, D, c0, 0.3) * (1 - b0) * CAL.shoot, pt: b0 * 0.45, v, vc: Vr, tm: wait, like: (v === val[1] ? like.three : like.mid) + (D > 9 ? -0.25 : 0) });
  if (D < 6.5 && Math.abs(p.x) > 1.2 && p.z - H.z > 0.8 && like.bank > 0) { shot.bank = true; shot.U += like.bank * 0.4; }
  const lay = (c, b) => shotP(p, ai.skill, 'layup', 1.2, c, 3) * (1 - b), openLay = lay(0.25, 0.08), badLay = lay(0.8, 0.42), handle = ai.profile.handle, tired = clamp(0.3 - st, 0, 0.3) * 0.8, far = Math.exp(-Math.max(0, D - 3) / 16);
  const vs = S.q ? Math.hypot(S.q.vx, S.q.vz) : 0;
  if (D > 1.6) for (let dir = -1; dir <= 1; dir += 2) { // attack one side of the defender
    let beat = 1; if (S.front && !S.q.stun) { const open = -S.lat * dir, mom = -(S.q.vx * S.rx + S.q.vz * S.rz) * dir * 0.22, close = S.gap < 1.5 ? 0.25 : -(S.gap - 1.5) * 0.3; beat = 1 / (1 + Math.exp(-(1.9 * (open + mom) + close + (p.speedK - 1) * 5 - 0.35 + (p.hand === dir ? 0.15 : -0.1)))); }
    const poke = S.gap < 1.3 && S.front ? 0.05 : 0.02, wall = Math.abs(p.x + S.rx * dir * 1.6) > 6.9 ? 0.25 : 0, mix = (b) => (b * openLay + (1 - b) * badLay) * far;
    add(ai, 'drive', { dir, ps: mix(beat) * CAL.drive, pt: poke + wall * 0.3, v: v2, vc: Vr, en: tired, tm, like: like.drive });
    if (S.q && S.front && p.moveCd <= 0 && p.chaos < 0.25 && st > 0.22 && S.gap < 2.6 && S.gap > 0.55) { // a move first, then the same lane
      const n = S.gap < 1.9 ? 1 : 0.55, sh = (k, gain, cost, a) => { const b2 = clamp(beat + gain * (0.35 + 0.65 * handle) * n * (1 - beat), 0, 0.97); add(ai, k, { dir, act: a, ps: mix(b2) * CAL.move, pt: poke + 0.02 + (1 - handle) * 0.05 + p.chaos * 0.2 + wall * 0.3, v: v2, vc: Vr, en: tired + cost, tm: tm * 1.3, like: like[k] + like.drive * 0.5 }); };
      if (p.hand !== dir) { sh('cross', 0.5, 0.01, dir > 0 ? ACT.RIGHT : ACT.LEFT); sh('behind', 0.45, 0.02, ACT.BEHIND); sh('legs', 0.35, 0.015, ACT.LEGS); if (S.gap < 1.4) sh('spin', 0.55, 0.025, ACT.SPIN); } else { sh('inout', 0.4, 0.012, ACT.INOUT); sh('hesi', vs > 1 ? 0.45 : 0.3, 0.01, ACT.HESI); }
    }
  }
  if (S.q && S.front && S.gap < 2.1 && p.moveCd <= 0 && st > 0.25 && D > 2.6 && D < 7.4 && w.ball(p.ball).st === 'dribble') { const D2 = D + 1.0, v3 = D2 > COURT.ARC ? val[1] : val[0], [c, b] = pressure(ai, S, 0.75, 1.15); add(ai, 'stepback', { act: ACT.STEPBACK, ps: shotP(p, ai.skill, 'stepback', D2, c, 1.6) * (1 - b) * CAL.stepback, pt: 0.03 + b * 0.3, v: v3, vc: Vr, en: 0.02 + tired, tm: 0.02, like: like.stepback }); }
  if (S.q && S.front && S.gap < 1.9 && ai.fakeCd <= 0 && D < 8.5 && !S.q.up) { const bite = 0.35; add(ai, 'fake', { ps: (bite * Math.max(shot.ps, openLay * far) + (1 - bite) * shot.ps * 0.9) * CAL.fake, pt: 0.03, v, vc: Vr, tm, like: like.fake - 0.1 }); }
  if (S.q && D < 5.2 && S.gap < 1.7 && st > 0.2) { const push = clamp(0.5 + (p.strength - 1) * 0.8, 0.2, 0.9); add(ai, 'protect', { ps: shotP(p, ai.skill, 'hook', Math.max(1.6, D - 1.2), 0.75 - push * 0.35, 0.6) * (1 - 0.18 * (1 - push)) * CAL.hook, pt: 0.04, v: v2, vc: Vr, en: 0.02, tm: tm * 1.6, like: like.post }); }
  if (D < 3.4 && S.to > 1.2) { const [c, b] = pressure(ai, S, 0.42); add(ai, 'layup', { ps: lay(c, b) * CAL.layup, pt: b * 0.5, v: v2, vc: Vr, like: 0.03 }); }
  if (D < 5 && D > 2.4 && S.lane && S.gap > 0.9) { const [c, b] = pressure(ai, S, 0.4, 0.2); add(ai, 'floater', { ps: shotP(p, ai.skill, 'floater', D, c, 2) * (1 - b * 0.6) * CAL.floater, pt: b * 0.3, v: v2, vc: Vr, like: like.floater }); }
  if (S.to > 2.3 && D < 4.9 && D > 1.7 && st > 0.15 && S.gap > 0.95 && dunkPlan(w, p, H.i).ok) { const block = S.front && S.gap < D && Math.abs(S.lat) < 0.8 ? (S.gap < 2.2 ? 0.4 : 0.22) : 0.06; add(ai, 'dunk', { ps: 0.96 * (1 - block) * CAL.dunk, pt: block * 0.5, v: v2, vc: Vr, en: 0.02, like: like.dunk }); }
  for (const m of w.s.players) if (m !== p && m.team === p.team) passes(ai, w, p, m, S, Vc, val);
  if (late > 0.02) add(ai, 'hold', { keep: 0.99, pt: S.gap < 1.0 ? 0.05 : 0.015, ps: 0, v: 0, vc: Vc, tm: 0.03 + age * 0.006, like: 0.3 * val[0] * clamp(1.15 - age / ai.tempo, 0, 1) }); // nobody attacks the instant they get it
  return ai.opts;
}

const MATE = { timing: 0.055, aim: 0.02, poise: 0.7 };
function passes(ai, w, p, m, S, Vc, val) {
  if (ai.passCd > w.s.tick) return; const H = ai.hoop, dx = m.x - p.x, dz = m.z - p.z, d = Math.hypot(dx, dz); if (d < 1.6 || d > 11 || m.stun > 0) return; let risk = 0.04 + d * 0.008, open = 9;
  for (let i = 0; i < ai.f.n; i++) { const q = ai.f.q[i], o = w.player(q.id); if (!o || o.team === p.team) continue; const t = clamp(((q.x - p.x) * dx + (q.z - p.z) * dz) / (d * d), 0, 1), l = Math.hypot(q.x - p.x - dx * t, q.z - p.z - dz * t); if (t > -0.5) { const dq = Math.hypot(q.x - p.x, q.z - p.z); if (dq < 1.8) { const al = Math.abs(wrap(Math.atan2(-(q.x - p.x), -(q.z - p.z)) - Math.atan2(-dx, -dz))); risk = Math.max(risk, clamp((1.35 - al) / 0.8, 0, 1) * 0.85); } const reach = 0.7 + t * d * 0.07; risk = Math.max(risk, clamp((reach + 0.35 - l) / reach, 0, 1) * 0.8); } open = Math.min(open, Math.hypot(q.x - m.x, q.z - m.z)); }
  const MD = Math.hypot(m.x - H.x, m.z - H.z), three = shotValue(m.x, m.z, H.i) === 3, c = clamp((2.4 + d * 0.12 - open) / 1.5, 0, 0.9), ps = shotP(m, MATE, three ? 'three' : MD < 2.4 ? 'layup' : 'jumper', MD, c, 1) * (1 - c * 0.25);
  const call = m.callT > 0 ? 0.25 : 0, ms = (m.vx * (H.x - m.x) + m.vz * (H.z - m.z)) / (MD || 1);
  add(ai, 'pass', { to: m.id, ps: ps * (1 - risk), pt: risk, v: three ? val[1] : val[0], vc: Vc, tm: 0.03, like: call + 0.32 + (S.gap < 1.3 ? 0.04 : -0.02) });
  const rise = m.reach + m.jumpV * m.jumpV / 19.6; if (MD < 5.2 && MD > 1.2 && (ms > 1.6 || m.callT > 0) && S.D > 3 && S.D < 9.5 && rise > 3.05) add(ai, 'lob', { to: m.id, ps: 0.3, pt: 0.4, v: val[0], vc: Vc, like: call + ai.profile.like.dunk * 0.3 });
}
function choose(ai, w, p, info, S, clk, age) {
  const L = evaluate(ai, w, p, info, S, clk, age); let best = L[0], bs = -1e9; const n = ai.profile.choice;
  for (let i = 0; i < ai.nopt; i++) { const o = L[i], u = o.U + ai.gauss() * n + (ai.lastK === o.k && o.act ? -0.06 : 0); if (u > bs) { bs = u; best = o; } }
  ai.lastK = best.k; const P = begin(ai, best.k, best); P.bank = best.bank; P.sway = ai.rand() < 0.5 ? -1 : 1; if (best.k === 'hold') P.until = w.s.tick + 14 + Math.floor(ai.rand() * 34);
  if (ai.log) ai.log({ k: best.k, ps: best.ps, pt: best.pt, D: S.D, gap: S.gap, tick: w.s.tick });
}

// ---- execution --------------------------------------------------------------
/** Start the shooting motion. Execution error is drawn once, before the ball leaves, from this player's own spread. */
function shootNow(ai, S, kind, bank) {
  if (!ai.press(BTN.SHOOT)) return false; const sk = ai.skill, close = kind === 'layup', c = S.q ? clamp((1.8 - S.gap) / 1.3, 0, 1) : 0; // nerves: a hand in the face widens the timing spread
  ai.sh = { err: ai.gauss() * sk.timing * strain(close ? 'layup' : 'jumper', c, sk.poise) + (close ? 0 : 0.004), ay: ai.gauss() * sk.aim * (close ? 0.5 : 1), ap: ai.gauss() * sk.aim * 0.8, bank: !!bank, kind }; return true;
}
function aimAt(ai, p, D) { // eyes on the rim, or on the square for a bank shot
  const H = ai.hoop, s = ai.sh; let x = H.x, y = H.y, z = H.z; if (s && s.bank && D < 8) { const a = Math.abs(p.z - H.board), g = Math.abs(H.z - H.board); x = H.x + (p.x - H.x) * (g / (g + a * 0.8)); y = 3.45; z = H.board; }
  const dx = x - p.x, dz = z - p.z; ai.lookYaw(Math.atan2(-dx, -dz) + (s ? s.ay : 0), Math.atan2(y - p.y - p.eye, Math.hypot(dx, dz) || 1e-3) + (s ? s.ap : 0));
}
function shooting(ai, w, p, D) {
  const s = ai.sh || (ai.sh = { err: ai.gauss() * ai.skill.timing, ay: ai.gauss() * ai.skill.aim, ap: 0, bank: false, kind: '' }), T = p.shot; aimAt(ai, p, D);
  if (s.kind === 'fake') { if (T.t < 0.1) ai.hold(BTN.SHOOT); return; }
  if (T.t + DT < T.T + s.err || T.t < T.T * 0.46) ai.hold(BTN.SHOOT); if (s.kind === 'hook') ai.hold(BTN.PROTECT);
  if (T.type === 'layup' || T.type === 'reverse' || T.type === 'floater') ai.moveTo(ai.hoop.x, ai.hoop.z, 0.6);
}
function clear(ai, w, p, S) { // bring it back past the arc on the open side
  if (!ai.plan || ai.plan.k !== 'clear') begin(ai, 'clear').dir = p.x > 0.4 ? 1 : p.x < -0.4 ? -1 : S.dx > p.x ? -1 : 1;
  const H = ai.hoop, a = Math.atan2(p.x - H.x, Math.max(0.2, p.z - H.z)), t = clamp(a + (S.gap < 1.6 ? -(Math.sign(S.dx - p.x) || ai.plan.dir) * 0.35 : 0), -0.95, 0.95), R = COURT.ARC + 0.75, x = H.x + Math.sin(t) * R, z = H.z + Math.cos(t) * R;
  ai.moveTo(x, z, 1, 0.3); ai.lookYaw(ai.yawTo(x, z), 0); if (S.gap < 1.1) ai.hold(BTN.PROTECT); else if (p.stamina > 0.3) ai.hold(BTN.SPRINT);
}
function run(ai, w, p, info, S, clk) {
  const P = ai.plan, H = ai.hoop, tick = w.s.tick, D = S.D; ai.look(H.x, HOOP.Y, H.z);
  const quick = clk < 1.35; if (quick && P.k !== 'shoot' && P.k !== 'layup' && P.k !== 'dunk' && D > 2.6) { P.k = 'shoot'; P.t0 = tick; } const t = tick - P.t0;
  switch (P.k) {
    case 'shoot': { const e = Math.abs(wrap(ai.yawTo(H.x, H.z) - p.yaw)); aimAt(ai, p, D); if (S.sp > 1.1) ai.moveVel(-p.vx * 0.5, -p.vz * 0.5, 4); if (e < 0.22 && S.sp < 1.5 || t > 40 || quick && e < 0.6) shootNow(ai, S, 'jump', P.bank); return; } // square up, settle, rise
    case 'layup': ai.moveTo(H.x + (p.x > H.x ? 0.4 : -0.4), H.z + 0.4, 1); shootNow(ai, S, 'layup'); if (t > 12) P.done = true; return;
    case 'floater': aimAt(ai, p, D); if (S.sp > 2.3 && t < 14) { ai.moveVel(S.ux * 1.6, S.uz * 1.6, 4.4); return; } ai.moveVel(S.ux * 1.9, S.uz * 1.9, 4.4); shootNow(ai, S, 'floater'); if (t > 30) P.done = true; return;
    case 'dunk': ai.moveTo(H.x, H.z, 1, 0.1); ai.hold(BTN.SPRINT); if (!(p.pb & (BTN.SHOOT | BTN.JUMP))) ai.hold(BTN.SHOOT | BTN.JUMP); if (t > 10) P.done = true; return;
    case 'stepback':
      if (P.stage === 0) { if (tick - p.sep < 6) { P.stage = 1; P.t1 = tick; } else { ai.cmd.a = t % 12 === 0 ? P.act : 0; ai.moveVel(S.ux * 1.5, S.uz * 1.5, 4.4); if (t > 50) P.done = true; } return; }
      aimAt(ai, p, D); if (tick - P.t1 > 15) shootNow(ai, S, 'jump'); if (tick - P.t1 > 42) P.done = true; return;
    case 'fake':
      if (P.stage === 0) { aimAt(ai, p, D); if (S.sp > 1 && t < 18) return; if (shootNow(ai, S, 'fake')) { P.stage = 1; P.t1 = tick; ai.fakeCd = 320; } return; }
      if (tick - P.t1 > 20) { const q = S.q; if (q && (q.up || q.k === 'block' || q.k === 'land')) begin(ai, 'drive').dir = S.lat > 0 ? -1 : 1; else P.done = true; } return;
    case 'protect': return post(ai, w, p, S, t);
    case 'pass': case 'lob': {
      if (P.sent) { if (t > P.sent + 32) P.done = true; return; } const m = w.player(P.to); if (!m || t > 40) { P.done = true; return; } const y = ai.yawTo(m.x + m.vx * 0.3, m.z + m.vz * 0.3); ai.lookYaw(y, 0.05); if (Math.abs(wrap(y - p.yaw)) > 0.45) return;
      if (P.k === 'pass') for (let i = 0; i < ai.f.n; i++) { const q = ai.f.q[i], o = w.player(q.id), lx = q.x + (q.vx || 0) * 0.2 - p.x, lz = q.z + (q.vz || 0) * 0.2 - p.z; if (o && o.team !== p.team && Math.hypot(lx, lz) < 1.9 && Math.abs(wrap(Math.atan2(-lx, -lz) - y)) < 0.95) { P.done = true; ai.passCd = tick + 14; return; } } // someone stepped into the lane: keep it
      ai.cmd.a = ACT.PASS; if (P.k === 'lob') ai.hold(BTN.LOB); else for (let i = 0; i < ai.f.n; i++) { const q = ai.f.q[i], o = w.player(q.id); if (o && o.team !== p.team && Math.hypot(q.x - p.x, q.z - p.z) < 1.5 && Math.hypot(m.x - p.x, m.z - p.z) < 4.6) ai.hold(BTN.STANCE); } // bounce it past a close defender
      ai.passCd = tick + 50; P.sent = t; return; }
    case 'hold': { // size up: stay alive, drift along the arc
      const a = Math.atan2(p.x - H.x, p.z - H.z), R = clamp(D, 4.5, COURT.ARC + 0.55) + (shotValue(p.x, p.z, H.i) !== 3 && D > 5 ? 0.6 : 0), b = clamp(a + P.sway * 0.16, -1.0, 1.0); ai.moveTo(H.x + Math.sin(b) * R, H.z + Math.cos(b) * R, 0.42, 0.8); if (S.gap < 1.3) { ai.hold(BTN.PROTECT); if (D < COURT.ARC + 1.2) ai.moveVel(-S.ux * 1.6 + S.rx * P.sway, -S.uz * 1.6 + S.rz * P.sway, 4.4); } return; }
    default: return drive(ai, w, p, info, S, t, clk);
  }
}
function drive(ai, w, p, info, S, t, clk) {
  const P = ai.plan, H = ai.hoop, D = S.D, tick = w.s.tick;
  if (P.act && P.stage === 0) { // the move itself: sell it, then go
    if (tick - p.lastMove < 8 && t > 1) { P.stage = 1; P.t1 = tick; } else { if (t % 14 === 1) ai.cmd.a = P.act; const f = P.k === 'hesi' || P.k === 'inout' ? 2.6 : 1.2, s = P.k === 'cross' ? 0.9 * P.dir : 0; ai.moveVel(S.ux * f - S.rx * s, S.uz * f - S.rz * s, 4.4); if (t > 48) P.done = true; return; }
  }
  if (P.stage === 1 && tick - P.t1 < 14) { ai.moveVel(S.rx * P.dir * 3.4 + S.ux * 2.4, S.rz * P.dir * 3.4 + S.uz * 2.4, 4.4); ai.lookYaw(ai.yawTo(p.x + S.rx * P.dir * 1.5 + S.ux * 2, p.z + S.rz * P.dir * 1.5 + S.uz * 2)); return; }
  // lane: round the shoulder of whoever is in front, straight once past
  let x = H.x, z = H.z; if (S.front && S.along > 0.1 && Math.abs(S.lat) < 1.15 && S.gap < 3.4) { const o = 1.05 + (S.gap < 1 ? 0.25 : 0), l = S.lat + P.dir * o; x = clamp(p.x + S.ux * (S.along + 0.35) + S.rx * l, -7, 7); z = Math.max(p.z + S.uz * (S.along + 0.35) + S.rz * l, H.z - 0.4); }
  const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz) || 1; ai.go[0] = dx / d; ai.go[1] = dz / d; ai.lookYaw(ai.yawTo(p.x + dx * 0.7 + S.ux * 0.6, p.z + dz * 0.7 + S.uz * 0.6), 0.1); if (p.stamina > 0.1) ai.hold(BTN.SPRINT);
  if (D < 5.2 && ai.heavy || D < 2.7) { // decision at the rim
    const like = ai.profile.like, clean = !S.front || S.gap > 1.5 || Math.abs(S.lat) > 0.85, plan = dunkPlan(w, p, H.i);
    if (S.to > 2.6 && D < 4.5 && D > 2 && plan.ok && p.stamina > 0.18 && clean && S.gap > (S.front ? 1.6 : 0.95) && like.dunk > -0.2 && plan.d <= plan.takeoff + 1.1) { begin(ai, 'dunk'); return run(ai, w, p, info, S, clk); }
    if (D < 3.05 && S.to > 1.4 && (D < 2.75 || !clean || !S.front)) { begin(ai, 'layup'); return run(ai, w, p, info, S, clk); }
    if (D < 4.8 && D > 2.9 && S.lane && S.gap < 1.9 && S.gap > 1.0 && ai.rand() < 0.16 + like.floater) { begin(ai, 'floater'); return; }
  }
  P.slow = S.to < 1 ? P.slow + 1 : Math.max(0, P.slow - 2); if (P.slow > 26 || t > 150 || D < 1.2 && S.to <= 1.4) P.done = true; // cut off: think again
}
function post(ai, w, p, S, t) { // back down with the body, turn into a hook
  const H = ai.hoop, D = S.D, P = ai.plan; ai.hold(BTN.PROTECT);
  if (P.stage === 0) { const side = S.lat > 0 ? -1 : 1; ai.lookYaw(ai.yawTo(p.x + S.ux + S.rx * side * 1.5, p.z + S.uz + S.rz * side * 1.5), 0); ai.moveVel(S.ux * 3, S.uz * 3, 3); if (D < 2.3 || t > 80 || t > 25 && S.to < 0.3 || S.gap > 1.7) { P.stage = 1; P.t1 = w.s.tick; } return; }
  aimAt(ai, p, D); if (Math.abs(wrap(ai.yawTo(H.x, H.z) - p.yaw)) < 0.25) shootNow(ai, S, 'hook'); if (w.s.tick - P.t1 > 45) P.done = true;
}

// ---- without the ball, team-mate has it -----------------------------------------
const SPOTS = [[-5.4, 3.9], [5.4, 3.9], [0, 7.5], [-6.9, 0.5], [6.9, 0.5]];
export function offBall(ai, w, p, info, ball) {
  const H = ai.hoop, tick = w.s.tick, h = ball.owner >= 0 ? w.player(ball.owner) : null, D = Math.hypot(p.x - H.x, p.z - H.z); ai.plan = null;
  if (ball.st === 'pass') { // go to the ball
    if (ball.kind === 'lob') { const d = ai.moveTo(H.x + clamp(p.x - H.x, -0.35, 0.35), H.z + 0.62, 1, 0.35); if (d > 1) ai.hold(BTN.SPRINT); ai.look(H.x, HOOP.Y + 0.2, H.z); if (ball.v[1] < 0 && ball.p[1] < p.reach + 1.75 && Math.hypot(ball.p[0] - p.x, ball.p[2] - p.z) < 1.8) ai.jumpNow(); if (!p.grounded) ai.hold(BTN.SHOOT); return; }
    const o = ai.intercept(w, p, ball, 0); ai.look(ball.p[0], ball.p[1], ball.p[2]); if (Math.hypot(o.x - p.x, o.z - p.z) > 0.5) ai.moveTo(o.x, o.z, 0.9, 0.4); return;
  }
  if (!h) return; if (tick >= ai.cutT) ai.cutting = false;
  const q = ai.nearest(ai.f, p, w), hd = Math.hypot(h.x - H.x, h.z - H.z), driving = (h.vx * (H.x - h.x) + h.vz * (H.z - h.z)) / (hd || 1) > 2.5;
  if (ai.heavy && !ai.cutting && tick > ai.cutT + 90 && D > 3.5 && !info.mustClear) { const beat = !q || Math.hypot(q.x - H.x, q.z - H.z) > D - 0.4 || Math.hypot(q.x - p.x, q.z - p.z) > 2.4; if (beat && hd > 4 && ai.rand() < 0.35 || ai.rand() < 0.012) { ai.cutting = true; ai.cutT = tick + 85; } }
  if (ai.cutting) { const d = ai.moveTo(H.x + (p.x > 0 ? 0.7 : -0.7), H.z + 1.0, 1, 0.4); ai.hold(BTN.SPRINT); if (d > 1.5) ai.lookYaw(ai.yawTo(H.x, H.z + 1), 0.1); else ai.look(ball.p[0], ball.p[1], ball.p[2]); if (d < 3 && (!q || Math.hypot(q.x - p.x, q.z - p.z) > 1) && tick % 30 === 0) ai.cmd.a = ACT.PASS; if (d < 0.6) { ai.cutting = false; ai.cutT = tick; } return; }
  if (ai.heavy || !ai.spotSet) {
    let b = 0, bs = -1e9; for (let i = 0; i < SPOTS.length; i++) {
      const x = SPOTS[i][0], z = H.z + SPOTS[i][1]; let s = -Math.hypot(x - p.x, z - p.z) * 0.22 - Math.abs(Math.hypot(x - h.x, z - h.z) - 5) * 0.4 + (i === ai.spot ? 0.7 : 0) - (region(x, z) === 'top' ? 0.2 : 0);
      for (const m of w.s.players) if (m !== p && m !== h && m.team === p.team && Math.hypot(m.x - x, m.z - z) < 2.5) s -= 2; if (driving && x * h.x > 0) s -= 0.6; if (s > bs) { bs = s; b = i; } } ai.spot = b; ai.spotSet = true; }
  const S = SPOTS[ai.spot], d = ai.moveTo(S[0], H.z + S[1], 0.85, 0.6); if (d > 3.5) ai.hold(BTN.SPRINT); ai.look(ball.p[0], 1.4, ball.p[2]);
}
