// The batter's body and bat: stance, footwork, backlift, swing, recovery. State is plain JSON; positions are for a right-hander and mirrored at the end.
import { BAT, DT, PITCH, TICK } from '../core/config.js';
import { clamp, DEG, lerp, mad, mix, qrot, smooth } from '../core/vec.js';
import { cloneBall, trace } from '../physics/ball.js';
import { choose, STROKES } from '../batting/strokes.js';
import { blend, lifted, mirror, peak, plan, pose, present, stance } from '../batting/swing.js';

export const BIT = { HOLD: 1, DEFEND: 2, LOFT: 4, FRONT: 8, BACK: 16, LEFT: 32, RIGHT: 64, SWEEP: 128, UNORTH: 256, ADVANCE: 512, DUCK: 1024, LEAVE: 2048 };
export const CREASE = PITCH.HALF - PITCH.POP, HOME = { x: -0.32, z: CREASE + 0.16 };
export const makeBatter = (hand = 1) => ({ hand, x: HOME.x, z: HOME.z, adv: 0, foot: null, lean: 0, knee: 0, lift: 0, plan: null, from: null, rec: null, recT: 0, held: false, prev: 0, tapT: 1.2, show: 0, duck: 0, eye: [HOME.x + 0.07, 1.55, HOME.z], az: 0, speed: 0, shot: null, played: false });
const flip = (b, p) => b.hand < 0 ? [-p[0], p[1], p[2]] : p, body = (b) => ({ x: b.x, z: b.z - b.adv });

// The ball as this batter reads it: with help from the assist the real flight, without it a straight ball on an even pitch.
function read(ball, env, hand, assist, z) {
  const c = cloneBall(ball); if (assist < 0.35 && !c.bounces) c.w = [0, 0, 0]; const e = assist < 0.35 ? { ...env, flat: true } : env;
  const r = trace(c, e, 1.6, (q) => q.p[2] >= z || q.v[2] < 0.5, null, DT), k = r.ok && r.b.p[2] >= z ? clamp((z - r.prev[2]) / Math.max(1e-6, r.b.p[2] - r.prev[2]), 0, 1) : 1; const p = mix(r.prev, r.b.p, k);
  return { ok: r.ok && r.b.p[2] >= z - 0.05, t: r.t - DT * (1 - k), p: [p[0] * hand, p[1], p[2]], v: [r.b.v[0] * hand, r.b.v[1], r.b.v[2]] };
}
export function bounceZ(ball, env) { if (ball.bounces) return null; let z = null; trace(ball, env, 1.2, (c, t, p, h) => { if (h) z = h.p[2]; return !!h || c.p[2] > PITCH.HALF; }, null, DT * 2); return z; }

function commit(w, b, cmd, defend, f) {
  const s = w.s, assist = b.ai ? (b.ai.read ? 0.5 : 0) : s.cfg.assist, aid = b.ai ? b.ai.help : assist ** 1.6, hand = b.hand, now = s.t - TICK, t0 = now + TICK * f, ball = s.ball, live = ball.live && ball.v[2] > 3 && ball.p[2] < CREASE + 0.4;
  const az = cmd.az * hand / DEG, flags = { az, loft: !!(cmd.b & BIT.LOFT), sweep: !!(cmd.b & BIT.SWEEP), unorthodox: !!(cmd.b & BIT.UNORTH), advance: b.adv > 0.25, defend };
  let foot = b.foot; if (!foot) { const bz = live && assist >= 0.35 ? b.seenBounce : null; foot = bz != null && bz < PITCH.HALF - 6.9 ? 'back' : 'front'; }
  const B0 = body(b); let g = live ? read(ball, w.env, hand, assist, B0.z - 0.55) : null, id = choose({ ...flags, foot, y: g?.ok ? g.p[1] : 0.5 }); const st = STROKES[id], ft = st.foot || foot;
  const target = { x: B0.x, z: B0.z + (ft === 'front' ? -0.38 : 0.14) }, zc = target.z - st.z + 0.0; g = live ? read(ball, w.env, hand, assist, zc) : null; const ok = !!g?.ok;
  let P = ok ? g.p.slice() : [target.x + 0.4, clamp(0.45, st.y[0], st.y[1]), zc]; const vin = ok ? g.v : [0, -1, 30];
  target.x = clamp(P[0] - (st.plane === 'h' && st.z < 0.3 ? 0.62 : 0.38), B0.x - 0.26, B0.x + 0.34);           // the stride also takes the body towards the line
  P = [clamp(P[0], target.x + st.reach[0], target.x + st.reach[1]), clamp(P[1], st.y[0], st.y[1]), P[2]];
  const ta = ok ? now + g.t : t0 + st.T, late = t0 + st.T - ta, win = [0.012 + 0.085 * aid, 0.012 + (defend ? 0.3 : 0.12) * aid], keep = 0.22 + 0.5 * (1 - aid); // late > 0: the press came too late
  const help = clamp(late, -win[1], win[0]), T = Math.max(0.085, st.T - help * (1 - keep)), power = defend ? 1 : clamp((0.35 + b.lift * 0.65) * (cmd.p ?? 1), 0.35, 1), at = body(b);
  b.from = currentPose(b, s.t); b.plan = { ...plan(st, { P, vin, az, loft: flags.loft, body: target, power, kind: ball.kind, t0, tc: t0 + T }), st: undefined, id }; b.plan.soft = st.soft; b.plan.hold = st.hold; b.plan.peak = peak(b.plan);
  b.stride = { x0: at.x, z0: b.z, x1: target.x, z1: target.z + b.adv, knee: st.knee || 0, foot: ft, t0, T: Math.min(T, 0.2) }; b.rec = null; b.lift = 0; b.played = b.played || live;
  b.shot = { id, name: st.name, az, foot: ft, late: ok ? late : null, live, ideal: P, tc: t0 + T, hit: null }; w.emit({ type: 'swing', stroke: id, live }); 
}
export function currentPose(b, t) {
  const bd = body(b); if (b.plan) return pose(b.plan, t, b.from); const low = stance(bd, b.lift > 0 ? 0 : b.tap || 0), base = b.show > 0 ? blend(low, present(bd), smooth(b.show)) : low, rest = b.lift > 0 ? blend(base, lifted(bd, b.lift), smooth(b.lift)) : base;
  return b.rec ? blend(b.rec, rest, smooth(b.recT / 0.42)) : rest;
}
export const poseFn = (b, t) => (h) => b.hand < 0 ? mirror(currentPose(b, t + h)) : currentPose(b, t + h);

export function stepBatter(w, b, cmd) {
  const s = w.s, on = cmd.b & ~b.prev, off = b.prev & ~cmd.b, dt = TICK; b.az = cmd.az;
  if (cmd.b & BIT.FRONT) b.foot = 'front'; else if (cmd.b & BIT.BACK) b.foot = 'back'; else if (on === 0 && !b.held && !b.plan) b.foot = null;
  const free = !b.plan, leave = !!(cmd.b & BIT.LEAVE), duck = !!(cmd.b & BIT.DUCK);
  if (free) {
    const m = ((cmd.b & BIT.RIGHT ? 1 : 0) - (cmd.b & BIT.LEFT ? 1 : 0)) * b.hand, want = s.phase === 'dead' && !m ? HOME.x : b.x; b.speed = m * 1.15; b.x = clamp(m ? b.x + m * 1.15 * dt : lerp(b.x, want, 0.06), HOME.x - 0.55, HOME.x + 0.6); b.z = lerp(b.z, HOME.z, 0.08);
    const go = cmd.b & BIT.ADVANCE && (s.phase === 'flight' || s.phase === 'runup' && s.pt > s.runT - 0.35); b.adv = clamp(b.adv + (go ? 4.2 : s.phase === 'dead' || s.phase === 'ready' ? -3 : 0) * dt, 0, 1.7);
    if (on & BIT.HOLD && !leave) b.held = true;
    const auto = !b.ai && s.cfg.assist > 0.35 && (s.phase === 'flight' && !b.played || s.phase === 'runup' && s.pt > s.runT - 0.3) ? 0.62 : 0, up = leave ? 0.7 : b.held ? 1 : auto; b.lift += clamp(up - b.lift, -dt * 3, dt * 4.2);
    // the ball state the batter sees here is the one at the start of this tick
    if (off & BIT.HOLD && b.held) { b.held = false; if (!leave && !duck) commit(w, b, cmd, false, clamp(cmd.f ?? 1, 0, 1)); } else if (on & BIT.DEFEND && !leave) { b.held = false; commit(w, b, cmd, true, clamp(cmd.f ?? 1, 0, 1)); }
  } else if (!(cmd.b & BIT.HOLD)) b.held = false; else if (on & BIT.HOLD) b.held = true;
  b.prev = cmd.b;
  if (b.plan) {
    const k = smooth((s.t - b.stride.t0) / b.stride.T); b.x = lerp(b.stride.x0, b.stride.x1, k); b.z = lerp(b.stride.z0, b.stride.z1, k); b.knee = b.stride.knee * k; b.lean = k;
    if (s.t > b.plan.tc + b.plan.Tf + b.plan.hold) { b.rec = pose(b.plan, s.t, b.from); b.recT = 0; b.plan = null; b.stride = null; }
  } else { b.lean = Math.max(0, b.lean - dt * 2.6); b.knee = Math.max(0, b.knee - dt * 2.4); if (b.rec) { b.recT += dt; if (b.recT > 0.42) b.rec = null; } }
  // tapping the bat while the bowler walks back and runs in
  b.show = clamp((b.show || 0) + (s.phase === 'runup' && !b.ai && !b.rec ? 2.6 : -6) * dt, 0, 1);
  b.tap = 0; if (!b.plan && !b.rec && b.lift < 0.02 && s.phase === 'ready' && !(b.show > 0)) { b.tapT -= dt; if (b.tapT < 0.24) { const u = 1 - b.tapT / 0.24; b.tap = Math.sin(Math.PI * clamp(u, 0, 1)) * 0.09; } if (b.tapT <= 0) { b.tapT = 0.75 + 0.9 * (Math.abs(Math.sin(s.t * 7.1))); w.emit({ type: 'tap', p: flip(b, [b.x + 0.34, 0.02, b.z + 0.1]) }); } }
  b.duck += clamp((duck ? 1 : 0) - b.duck, -dt * 4, dt * 6); figure(w, b);
}
// Joint targets for the renderer, and the eye. Hands are read off the bat, so they are always on the handle.
function figure(w, b) {
  const s = w.s, P = currentPose(b, s.t), bd = body(b), fr = b.stride?.foot === 'front' || (!b.stride && b.lean > 0 && b.lastFoot === 'front'), k = b.lean, low = 0.40 * b.knee * k + 0.62 * b.duck; if (b.stride) b.lastFoot = b.stride.foot;
  const breathe = Math.sin(s.t * 1.7) * 0.006, eye = [bd.x + 0.07 + (fr ? 0.09 : 0.03) * k, 1.55 + breathe - low - (fr ? 0.13 : -0.02) * k, bd.z - (fr ? 0.16 : -0.02) * k + 0.25 * b.duck]; for (let i = 0; i < 3; i++) b.eye[i] = lerp(b.eye[i], eye[i], 0.22);
  const hip = [bd.x - 0.06, 0.92 - low * 0.9 - 0.12 * k * (fr ? 1 : 0), bd.z + 0.05], step = fr ? 0.42 * k : 0, M = b.hand < 0;
  const front = [bd.x + 0.02 + (fr ? 0.10 * k : 0), 0.09 + Math.sin(Math.PI * clamp(b.stride ? (s.t - b.stride.t0) / b.stride.T : 0, 0, 1)) * 0.07, bd.z - 0.2 - step], rear = [bd.x - 0.02, 0.09, bd.z + 0.22 + step * 0.55 + (!fr ? 0.08 * k : 0)];
  const top = mad(P.p, qrot(P.q, [0, BAT.HAND_TOP, 0]), 1), bot = mad(P.p, qrot(P.q, [0, BAT.HAND_LOW, 0]), 1), o = s.people[0], f = (p) => flip(b, p.slice());
  o.x = f([bd.x, 0, 0])[0]; o.z = bd.z; o.yaw = -Math.PI / 2 * b.hand * (1 - 0.35 * k); o.head = f([b.eye[0] - 0.02, b.eye[1] + 0.03, b.eye[2] + 0.02]); o.hip = f(hip); o.lean = 0.28 + 0.2 * k + 0.5 * b.duck; o.crouch = clamp(0.15 + low, 0, 1);
  o.hl = f(M ? bot : top); o.hr = f(M ? top : bot); o.fl = f(M ? rear : front); o.fr = f(M ? front : rear); o.anim.k = b.plan ? 'swing' : 'stance'; o.anim.v = b.plan?.id || ''; o.anim.t = b.plan ? s.t - b.plan.t0 : o.anim.t + TICK; o.speed = Math.abs(b.speed);
  const W = M ? mirror(P) : P; s.bat.p = W.p; s.bat.q = W.q; s.eye.p = f(b.eye);
}
// Legs and body as capsules the ball can hit: [from, to, radius, part]
export function bodyCaps(p) { const chest = [p.head[0], p.head[1] - 0.28, p.head[2]]; return [[p.fl, [p.hip[0], p.hip[1] - 0.05, p.hip[2]], 0.095, 'pad'], [p.fr, [p.hip[0], p.hip[1] - 0.05, p.hip[2]], 0.095, 'pad'], [p.hip, chest, 0.17, 'body'], [p.head, mad(p.head, [0, 0.06, 0], 1), 0.15, 'helmet']]; }
