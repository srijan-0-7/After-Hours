// Without the ball. Works only from the late picture in ai.f: positions, posture and the ball, never the other player's command or timers.
import { BTN, DT, shotValue, region } from '../core/config.js';
import { clamp } from '../sim/util.js';
import { habits, nextMove, read, spotHeat } from './model.js';

const L = { x: 0, z: 0 }, N = { k: '', p: 0 }, SHOTK = { shoot: 1, layup: 1, dunk: 1, gather: 1 };
export function resetDefence(ai) { ai.shotSeen = -1; ai.bite = 0; ai.pokeT = 0; ai.man = -1; ai.beaten = 0; ai.lastPosture = ''; }

const seenAt = (ai, o) => { for (let i = 0; i < ai.f.n; i++) if (ai.f.q[i].id === o.id) return ai.f.q[i]; return o; };
/** Stable match-ups: each defender keeps the opponent they started with, unless a switch is clearly shorter. */
function assign(ai, w, p) {
  let n = 0, only = -1; for (const q of w.s.players) if (q.team !== p.team) { n++; only = q.id; } if (n === 1) return only; if (ai.man >= 0 && !ai.heavy && w.player(ai.man)) return ai.man;
  const T = [], O = []; for (const q of w.s.players) (q.team === p.team ? T : O).push(q); T.sort((a, b) => a.id - b.id); O.sort((a, b) => a.id - b.id);
  const i = T.indexOf(p), cost = (a, o) => { const q = seenAt(ai, o); return Math.hypot(q.x - a.x, q.z - a.z); };
  if (T.length === 2 && O.length === 2) { const s = cost(T[0], O[0]) + cost(T[1], O[1]), x = cost(T[0], O[1]) + cost(T[1], O[0]), was = ai.man >= 0 ? (O[i].id === ai.man ? -1 : 1) : 0; return O[s + was * 1.6 <= x ? i : 1 - i].id; }
  let b = O[0]; for (const o of O) if (cost(p, o) < cost(p, b)) b = o; return b ? b.id : -1;
}

export function defend(ai, w, p, info) {
  ai.plan = null; ai.man = assign(ai, w, p); const f = ai.f, def = ai.profile.def, H = ai.hoop; let q = null, handler = null;
  for (let i = 0; i < f.n; i++) { const v = f.q[i]; if (v.id === ai.man) q = v; if (v.id === f.b.owner) handler = v; } if (!q) return; if (!handler) handler = q;
  const lag = w.s.tick - f.tick; ai.lead(q, lag, L); const qx = L.x, qz = L.z; // where I think my man is now
  const dx = H.x - qx, dz = H.z - qz, D = Math.hypot(dx, dz) || 1e-6, ux = dx / D, uz = dz / D, rx = -uz, rz = ux;
  if (handler !== q) return help(ai, w, p, handler, q, qx, qz, D, ux, uz);
  const o = habits(ai.model, q.id), B = read(o), ad = ai.profile.adapt, me = Math.hypot(H.x - p.x, H.z - p.z), gapNow = Math.hypot(qx - p.x, qz - p.z), toRim = q.vx * ux + q.vz * uz;

  // ---- the shot is up, or looks like it
  const posture = SHOTK[q.k] ? q.k + q.v : q.k === 'hold' && q.v === 'fake' ? 'fake' : ''; if (posture && !ai.lastPosture) { ai.shotSeen = w.s.tick; ai.bite = q.k === 'dunk' || q.k === 'layup' ? 1 : biteOn(ai, B, ad, D, gapNow); } if (!posture) ai.shotSeen = -1; ai.lastPosture = posture;
  if (posture && posture !== 'fake' && !info.mustClear) {
    const close = q.k !== 'shoot', t = close ? 0.5 : 0.78, x = qx + ux * t, z = qz + uz * t; ai.moveTo(x, z, 1, 0.3); ai.look(qx, close ? 2.7 : 2.3, qz); ai.hold(Math.hypot(x - p.x, z - p.z) > 1.6 ? BTN.SPRINT : BTN.STANCE);
    if ((close ? gapNow : Math.hypot(q.x - p.x, q.z - p.z)) < 1.55 && (me < D + 0.35 || close) && ai.shotSeen >= 0 && ai.jumpCd <= 0 && (ai.bite === 1 || q.up && q.k === 'shoot' && gapNow < 1.2 && def.block > 0.3 && ai.bite !== 2)) { // a committed jump now, or wait until their feet leave the floor
      if (ai.rand() < def.block * (close ? 1.25 : 1)) { ai.cmd.b &= ~BTN.STANCE; ai.jumpNow(); } else ai.jumpCd = 40; ai.bite = 2;
    }
    return;
  }
  // ---- stay in front
  const out = shotValue(qx, qz, H.i) === 3, heat = spotHeat(o, region(qx, qz, H.i)) * ad, threat = clamp(0.5 + (B.three - 0.4) * ad * 1.2 * (out ? 1 : -0.4) + heat, 0, 1.2); // learned respect for the jump shot
  let gap = def.gap - threat * 0.35 + clamp(toRim, 0, 5) * 0.10; if (D < 3.4) gap = Math.min(gap, 0.75 + D * 0.08); if (D > 8.6) gap += (D - 8.6) * 0.45; if (info.mustClear) gap = Math.max(gap, 1.5); gap = clamp(gap, 0.68, Math.max(0.68, D - 0.75));
  nextMove(o, N); const guess = N.p > 0.45 ? (N.k.endsWith('R') ? 1 : N.k.endsWith('L') ? -1 : 0) * N.p : 0, shade = (B.side * 0.28 + guess * 0.18) * ad + q.hand * 0.06; // their right when facing the hoop
  const x = qx + ux * gap + rx * shade, z = Math.max(qz + uz * gap + rz * shade, H.z - 0.6), ex = x - p.x, ez = z - p.z, vx = q.vx * 0.85 + ex * 4.2, vz = q.vz * 0.85 + ez * 4.2, need = Math.hypot(vx, vz), past = me > D + 0.25 && D < 9; // they are closer to the rim than I am
  const race = toRim > 3.4 && D < 8.5 && me > D - 0.75; // a full sprint cannot be slid with
  if (past || race || Math.hypot(ex, ez) > 2.2 && need > 4.2) { // beaten: turn and run to cut the lane off at the rim side
    const lead = clamp(D * 0.45, 0.6, 2.6), tx = qx + ux * lead, tz = qz + uz * lead; ai.moveTo(tx, tz, 1, 0.3); ai.lookYaw(ai.yawTo(tx, tz), 0); if (p.stamina > 0.06) ai.hold(BTN.SPRINT); if (++ai.beaten > 4 && Math.hypot(tx - p.x, tz - p.z) < 1) ai.look(qx, 1.4, qz);
  } else {
    ai.beaten = 0; const slide = 3.45 * p.speedK, top = 4.4 * p.speedK; ai.look(qx, 1.3, qz);
    if (need < slide * 1.12 && gapNow < 3.4) { ai.hold(BTN.STANCE); ai.moveVel(vx, vz, slide); } else if (need <= top * 1.02) ai.moveVel(vx, vz, top); else { ai.hold(BTN.SPRINT); ai.moveVel(vx, vz, 6.7 * p.speedK); ai.lookYaw(Math.atan2(-vx, -vz), 0); }
  }
  poke(ai, w, p, q, f, gapNow);
}
/** A pump fake works on people. It works less once the opponent has been seen doing it. */
function biteOn(ai, B, ad, D, gap) { const d = ai.profile.def; return ai.rand() < d.bite * (gap < 1.5 ? 1 : 0.6) * (D > 8.5 ? 0.6 : 1) * (1 - ad * clamp(B.fake * 1.6, 0, 0.8)) + 0.12 * d.block ? 1 : 0; }

function poke(ai, w, p, q, f, gap) {
  const b = f.b, def = ai.profile.def; if (b.owner !== q.id || p.stealCd > 0 || w.s.tick < ai.pokeT || gap > 1.45 || q.k === 'hold') return;
  const lag = (w.s.tick - f.tick) * DT * def.lead, d = Math.hypot(b.p[0] + b.v[0] * lag - p.x, b.p[2] + b.v[2] * lag - p.z), dq = Math.hypot(b.p[0] - q.x, b.p[2] - q.z), side = (b.p[0] - q.x) * (p.x - q.x) + (b.p[2] - q.z) * (p.z - q.z);
  if (d > 1.12 || side < 0.12 || dq < 0.3 || p.stamina < 0.2) return; // not exposed
  if (ai.rand() < def.steal * DT * (q.k === 'move' ? 0.6 : 1.6) && ai.press(BTN.SHOOT)) ai.pokeT = w.s.tick + 70 + Math.floor(ai.rand() * 60);
}

/** Off the ball: between my man and the rim, a step toward the ball, and across when a team-mate is beaten. */
function help(ai, w, p, h, q, qx, qz, D, ux, uz) {
  const H = ai.hoop, def = ai.profile.def, hD = Math.hypot(h.x - H.x, h.z - H.z) || 1e-6, drive = (h.vx * (H.x - h.x) + h.vz * (H.z - h.z)) / hD > 2.2; let covered = false;
  for (const m of w.s.players) if (m !== p && m.team === p.team && Math.hypot(m.x - H.x, m.z - H.z) < hD + 0.1 && Math.hypot(m.x - h.x, m.z - h.z) < 2.2) covered = true;
  if (!covered && hD < 7 && (drive || hD < 3.6) && def.help > 0.35) {
    const t = clamp(hD * 0.45, 0.7, 2), d = ai.moveTo(h.x + (H.x - h.x) / hD * t, h.z + (H.z - h.z) / hD * t, 1, 0.3); ai.hold(d > 1.2 ? BTN.SPRINT : BTN.STANCE); ai.look(h.x, 2, h.z);
    if (SHOTK[h.k] && Math.hypot(h.x - p.x, h.z - p.z) < 1.5 && ai.jumpCd <= 0) { if (ai.rand() < def.block) ai.jumpNow(); else ai.jumpCd = 40; } return;
  }
  const bx = h.x - qx, bz = h.z - qz, bd = Math.hypot(bx, bz) || 1, g = Math.min(clamp(1.1 + (bd - 3) * 0.18 * def.help, 0.9, 2.1), Math.max(0.6, D - 0.8)), x = qx + ux * g + bx / bd * 0.5, z = qz + uz * g + bz / bd * 0.5;
  ai.moveVel(q.vx * 0.8 + (x - p.x) * 3.5, q.vz * 0.8 + (z - p.z) * 3.5, 4.4 * p.speedK); if (Math.hypot(x - p.x, z - p.z) > 2) ai.hold(BTN.SPRINT); ai.look((h.x + qx) / 2, 1.3, (h.z + qz) / 2);
}
