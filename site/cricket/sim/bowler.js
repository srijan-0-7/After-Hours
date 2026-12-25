// The bowler's body: walk back, run in, gather, delivery stride, release at a real hand position, follow-through.
import { PITCH, TICK } from '../core/config.js';
import { clamp, lerp, mix, smooth } from '../core/vec.js';
import { DELIVERIES, releasePoint } from '../bowling/deliveries.js';

export const underFrom = (arm = 1) => [0.42 * arm, 0.5, -PITCH.HALF + PITCH.POP + 0.1];
export const runTime = (id) => DELIVERIES[id].type === 'spin' ? 1.75 : 2.9;
export function stepBowler(w) {
  const s = w.s, o = s.people[2], d = s.next, arm = s.cfg.arm, spin = d ? DELIVERIES[d.id].type === 'spin' : false, R = d ? releasePoint(DELIVERIES[d.id].type, arm) : [0.4, 2.1, -8.6], far = spin ? 6.5 : 15.5, x0 = R[0] + 0.24 * arm, sho = [x0, 1.5, R[2] - 0.12], len = 0.68;
  const T = s.runT, t = s.phase === 'runup' ? s.pt : s.phase === 'ready' ? 0 : T + s.relT, u = t - T; let z, k, yaw = Math.PI, hand; // u = seconds from release
  if (s.phase === 'ready') { const g = smooth(s.pt / Math.max(0.1, s.readyT)); z = lerp(o.z, R[2] - far, clamp(g, 0, 1)); o.speed = Math.abs(z - o.z) / TICK; k = o.speed > 0.4 ? 'walk' : 'idle'; if (k === 'walk') yaw = 0; }
  else if (u < 0) { const v = spin ? 3.2 : 6.4, go = clamp(t / T, 0, 1), e = go * go * (spin ? 0.35 : 0.45) + go * (spin ? 0.65 : 0.55); z = R[2] - 0.12 - far * (1 - e); k = u > -0.2 ? 'deliver' : u > -0.5 ? 'gather' : 'runup'; o.speed = v * (0.5 + 0.7 * go); }
  else { z = R[2] - 0.12 + (spin ? 1.2 : 2.6) * (1 - Math.exp(-u * 2.6)); k = u < 0.9 ? 'follow' : 'ready'; o.speed = 5 * Math.exp(-u * 2.6); }
  const under = d && s.cfg.rules.underarm;
  const cx = s.phase === 'ready' ? lerp(o.x, x0 + (spin ? 0.5 : 0.25) * arm, 0.05) : lerp(x0 + (spin ? 0.5 : 0.25) * arm, x0, clamp(t / T, 0, 1)); o.x = cx; o.z = z; o.yaw = yaw;
  // the arm goes over the shoulder through the release point; the angle is 0 straight up, negative behind
  if (under && u > -0.5 && u < 0.4 && s.phase !== 'ready') { const a = u < 0 ? -1.9 * (1 - smooth((u + 0.5) / 0.5)) : 1.5 * smooth(u / 0.4), U = underFrom(arm); hand = [lerp(cx - 0.3 * arm, U[0], u < 0 ? smooth((u + 0.5) / 0.5) : 1), 1.35 - 0.85 * Math.cos(a), U[2] + (z - (R[2] - 0.12)) + 0.85 * Math.sin(a)]; if (Math.abs(u) < 1e-6) hand = U.slice(); }
  else if (u > -0.42 && u < 0.3 && s.phase !== 'ready') { const a = u < 0 ? -Math.PI * 1.25 * (1 - smooth((u + 0.42) / 0.42 * 0.999) ** 1.0) : smooth(u / 0.3) * 2.5, S = [cx - 0.2 * arm, 1.5 - 0.1 * smooth(u + 0.4), z], over = mix(S, R, 1), L = Math.hypot(over[1] - S[1], over[2] - S[2]) || len, dx = R[0] - S[0]; const a0 = Math.atan2(R[2] - S[2], R[1] - S[1]); hand = Math.abs(u) < 1e-6 ? R.slice() : [S[0] + dx * Math.max(0, Math.cos(a)), S[1] + Math.cos(a + a0) * L, S[2] + Math.sin(a + a0) * L]; }
  else { const c = Math.sin(o.anim.t * 11) * 0.22 * clamp(o.speed / 5, 0, 1); hand = [cx - 0.32 * arm, 1.02 + Math.abs(c) * 0.4, z + 0.16 + c]; }
  o.hr = arm > 0 ? hand : null; o.hl = arm > 0 ? null : hand; o.hand = arm; o.fl = o.fr = null; if (o.anim.k !== k) { o.anim.k = k; if (!['runup', 'gather', 'deliver'].includes(k)) o.anim.t = 0; } o.anim.t += TICK; o.anim.u = u; o.head = null; o.hip = null; return hand;
}
