// Fielders: forecast the real ball, send the one who gets there first, cover the rest, catch or gather by hand position, throw a real ball.
import { BALLS, DT, GROUND, PITCH, TICK } from '../core/config.js';
import { clamp, gauss, len, lerp, mad, mul, norm, sub } from '../core/vec.js';
import { impulse, trace } from '../physics/ball.js';

const VMAX = 6.6, ACC = 7.5, REACT = 0.27, REACH = 0.85, STEP = 1 / 30, END = PITCH.HALF;
const reachTime = (d) => { const run = Math.max(0, d - REACH), da = VMAX * VMAX / (2 * ACC); return REACT + (run < da ? Math.sqrt(2 * run / ACC) : VMAX / ACC + (run - da) / VMAX); };
export function forecast(w, tMax = 8) { // path samples [t, x, y, z, air]
  const s = w.s, out = []; let n = 0, air = true, next = 0; trace(s.ball, w.env, tMax, (c) => len(c.v) < 0.3 && c.rolling || w.bk(c.p[0], c.p[2]) > 1.02, (c, t, h) => { if (h) air = false; if (t >= next) { out.push([t, c.p[0], c.p[1], c.p[2], air && !s.ball.bounces0 ? 1 : 0]); next += STEP; } }, DT); return out;
}
export function assign(w, first) {
  const s = w.s, F = s.field, path = forecast(w), who = s.people.filter((p) => p.role === 'fielder' || p.role === 'bowler' || p.role === 'keeper'), best = [], grounded = s.ball0.touched || s.ball.bounces !== s.ball0.bouncesAtBat || s.ball.rolling; F.t0 = s.t; F.rope = path.length ? w.bk(path[path.length - 1][1], path[path.length - 1][3]) >= 1 : false;
  for (const p of who) { let r = null; for (const q of path) { if (q[2] > 2.45 || w.bk(q[1], q[3]) > 0.985) continue; const need = reachTime(Math.hypot(q[1] - p.x, q[3] - p.z)) - (first ? 0 : REACT * 0.7); if (need <= q[0]) { r = { id: p.id, t: q[0], x: q[1], y: q[2], z: q[3], air: q[4] && !grounded }; break; } } if (!r && path.length) { const q = path[path.length - 1], d = Math.hypot(q[1] - p.x, q[3] - p.z), k = Math.sqrt(w.bk(q[1], q[3])), c = k > 0.97 ? 0.97 / k : 1; r = { id: p.id, t: reachTime(d) + 3 * (F.rope ? 1 : 0), x: q[1] * c, y: 0.04, z: q[3] * c, air: 0 }; } if (r) { r.cost = r.t + (p.role === 'keeper' ? 0.9 : p.role === 'bowler' ? 0.35 : 0); best.push(r); } }
  best.sort((a, b) => a.cost - b.cost); F.main = best[0] || null; F.jobs = {}; if (!F.main) return; const m = F.main; F.jobs[m.id] = { k: 'ball', x: m.x, z: m.z, y: m.y, t: s.t + m.t, air: m.air };
  const back = best.find((b) => b.id !== m.id && b.id > 4); if (back) { const d = norm([s.ball.v[0], 0, s.ball.v[2]]); let x = m.x + d[0] * 9, z = m.z + d[2] * 9; const k = Math.sqrt(w.bk(x, z)); if (k > 0.96) { x *= 0.96 / k; z *= 0.96 / k; } F.jobs[back.id] = { k: 'back', x, z }; }
  if (m.id !== 3) F.jobs[3] = { k: 'wk', x: 0.02, z: END + 0.55 }; else { const c = near(w, 0, END, [m.id, back?.id, 2]); if (c) F.jobs[c.id] = { k: 'wk', x: 0, z: END + 0.55 }; } const far = m.id === 2 ? near(w, 0, -END, [2, back?.id]) : s.people[2]; if (far) F.jobs[far.id] = { k: 'wk', x: 0.02, z: -END - 0.55 }; F.path = null;
}
const near = (w, x, z, not) => { let b = null, bd = 1e9; for (const p of w.s.people) if (p.role === 'fielder' && !not.includes(p.id)) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; b = p; } } return b; };
export const makeField = () => ({ main: null, jobs: {}, holder: -1, holdT: 0, plan: null, t0: 0, thrown: 0, err: null, tried: 0, rope: false, lastThrow: -9 });

// Nobody runs through a batter or a set of stumps: a fielder is pushed round them.
function apart(s, p) { for (const q of s.people) { if (q === p || q.role !== 'striker' && q.role !== 'nonstriker') continue; push(p, q.x, q.z, 0.75); } for (const z of [END, -END]) push(p, 0, z, 0.34); }
function push(p, x, z, R) { let dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d >= R) return; if (d < 1e-3) { dx = 1; dz = 0; d = 1; } p.x = x + dx / d * R; p.z = z + dz / d * R; if (p.speed > 0.5) { p.x += -dz / d * 0.02; p.z += dx / d * 0.02; } }
function moveTo(p, x, z, v, dt) { const dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), want = Math.min(v, Math.sqrt(2 * 5.5 * Math.max(0, d - 0.02))); p.speed = p.speed + clamp(want - p.speed, -ACC * 1.6 * dt, ACC * dt); if (d < 1e-3) { p.speed = 0; return d; } const st = Math.min(d, p.speed * dt); p.x += dx / d * st; p.z += dz / d * st; if (p.speed > 0.6) turn(p, Math.atan2(-dx, -dz), dt, 9); return d; }
const turn = (p, yaw, dt, k = 7) => { const e = Math.atan2(Math.sin(yaw - p.yaw), Math.cos(yaw - p.yaw)); p.yaw += e * Math.min(1, k * dt); };
const act = (p, k, dt) => { if (p.anim.k !== k) { p.anim.k = k; p.anim.t = 0; } p.anim.t += dt; };
export const handsOf = (p) => p.hands || [p.x, 0.9, p.z];

function hands(p, want, dt, v = 6.5) { const sh = [p.x, 1.1, p.z], d = sub(want, sh), l = len(d), R = p.anim.k === 'dive' ? 1.45 : 1.05, H = l > R ? mad(sh, d, R / l) : want; H[1] = Math.max(0.04, H[1]); const c = p.hands || [p.x, 0.9, p.z]; p.hands = c.map((q, i) => q + clamp(H[i] - q, -v * dt, v * dt)); const s = [Math.cos(p.yaw) * 0.07, 0, -Math.sin(p.yaw) * 0.07]; p.hl = [p.hands[0] - s[0], p.hands[1], p.hands[2] - s[2]]; p.hr = [p.hands[0] + s[0], p.hands[1], p.hands[2] + s[2]]; }

export function stepField(w) {
  const s = w.s, F = s.field, b = s.ball, B = s.ball0, dt = TICK, live = s.phase === 'live';
  for (const p of s.people) {
    if (p.role === 'umpire' || p.role === 'striker' || p.role === 'nonstriker') continue; const j = F.jobs[p.id];
    if (!live || !j) { if (p.role === 'fielder') { const H = s.homes[p.id], d = Math.hypot(H[0] - p.x, H[1] - p.z); if (s.phase !== 'live' && d > 0.15) { moveTo(p, H[0], H[1], d > 9 ? 5.6 : 2.6, dt); act(p, p.speed > 3 ? 'run' : 'walk', dt); } else { p.speed *= 0.8; act(p, 'ready', dt); const t = s.phase === 'live' ? b.p : [0, 0, 6]; turn(p, Math.atan2(p.x - t[0], p.z - t[2]), dt); } const c = s.phase === 'flight' || s.phase === 'live' ? 0.5 : 0.08; p.crouch += (c - p.crouch) * 0.06; p.hands = null; p.hl = p.hr = null; } continue; }
    if (live) apart(s, p);
    if (F.holder === p.id) { hold(w, p, dt); continue; }
    if (s.t - F.t0 < REACT * (0.8 + 0.4 * ((p.id * 7 % 5) / 5)) && !F.quick) { act(p, 'ready', dt); continue; }
    if (j.k === 'ball' && F.holder < 0) {
      const bd = Math.hypot(b.p[0] - p.x, b.p[2] - p.z), left = j.t - s.t, tx = bd < 3.2 && !j.air ? b.p[0] + b.v[0] * Math.min(0.25, Math.max(0, bd / 9)) : j.x, tz = bd < 3.2 && !j.air ? b.p[2] + b.v[2] * Math.min(0.25, Math.max(0, bd / 9)) : j.z, off = Math.hypot(tx - p.x, tz - p.z); moveTo(p, tx, tz, VMAX, dt); p.crouch += ((b.p[1] < 0.5 && bd < 4 ? 0.8 : 0.1) - p.crouch) * 0.15; const lunge = left > 0 && left < 0.32 && off > REACH && off < 2.2 || (!j.air && bd < 2.1 && bd > 1.1 && len(b.v) > 11); if (lunge) { p.anim.k !== 'dive' && (p.anim.t = 0); p.anim.k = 'dive'; p.x += (tx - p.x) * Math.min(1, dt * 4.4); p.z += (tz - p.z) * Math.min(1, dt * 4.4); } else if (p.anim.k !== 'dive' || p.anim.t > 0.7) act(p, bd < 1.8 ? (j.air ? 'catch' : 'pickup') : 'run', dt); else p.anim.t += dt;
      if (bd < 3.4 || left < 0.5) { if (!F.err || F.errId !== p.id) { const sp = Math.max(6, len(b.v)), k = (0.010 + sp * 0.0011) * (1.25 - s.cfg.fieldSkill * 0.75) * (p.anim.k === 'dive' ? 1.7 : 1); F.err = [gauss(s) * k, gauss(s) * k, gauss(s) * k]; F.errId = p.id; } hands(p, [b.p[0] + b.v[0] * dt + F.err[0], b.p[1] + b.v[1] * dt + F.err[1], b.p[2] + b.v[2] * dt + F.err[2]], dt, 8.5); } else { p.hands = null; p.hl = p.hr = null; }
      if (b.live && p.hands) contact(w, p, j);
      if (F.holder < 0 && (left < -0.4 || !j.air && s.tick % 12 === 0 && left > 0.4)) { F.quick = true; assign(w, false); }
    } else { const d = moveTo(p, j.x, j.z, j.k === 'wk' ? VMAX : VMAX * 0.85, dt); act(p, d > 0.4 ? 'run' : 'ready', dt); if (d < 0.6) turn(p, Math.atan2(p.x - b.p[0], p.z - b.p[2]), dt); p.crouch += (0.2 - p.crouch) * 0.1; if (j.k === 'wk' && F.lastThrow > 0 && b.live) { const bd = Math.hypot(b.p[0] - p.x, b.p[2] - p.z); if (bd < 6) hands(p, [b.p[0], b.p[1], b.p[2]], dt, 8); if (bd < 2.4 && p.hands) contact(w, p, j); } else { p.hands = null; p.hl = p.hr = null; } }
  }
}
function contact(w, p, j) { // the ball sticks only if it really reaches the hands
  const s = w.s, F = s.field, b = s.ball, B = s.ball0, H = p.hands, rel = Math.min(1, TICK), v = b.v, d0 = sub(b.p, H), vv = len(v), t = clamp(-(d0[0] * v[0] + d0[1] * v[1] + d0[2] * v[2]) / (vv * vv || 1), -rel, rel), d = len(mad(d0, v, t)), gate = 0.078 + BALLS[b.kind].r + (p.role === 'keeper' ? 0.05 : 0) + (vv < 9 ? 0.1 : 0); if (Math.abs(t) > rel * 0.999 && len(d0) > gate) return;
  if (d < gate) { const air = !B.touched && B.bat && !b.rolling && b.bounces === B.bouncesAtBat, inside = w.bk(p.x, p.z) < 1, tip = !air && !B.touched && B.bat && !b.rolling && b.bounces === B.bouncesAtBat + 1 && inside && b.p[1] > 0.12; if (tip) B.oneBounce ||= { id: p.id, clean: d < gate * 0.72 }; F.holder = p.id; F.holdT = 0; F.err = null; b.live = false; b.v = [0, 0, 0]; b.w = [0, 0, 0]; if (air && inside) { B.caught = { id: p.id, t: s.t, speed: vv, dive: p.anim.k === 'dive' }; w.emit({ type: 'catch', id: p.id, p: b.p.slice(), speed: vv, dive: p.anim.k === 'dive' }); } else w.emit({ type: 'glove', id: p.id, speed: vv, p: b.p.slice(), keeper: p.role === 'keeper' }); B.touched = true; }
  else if (d < gate + 0.045 && s.t - (F.fumble || -9) > 0.6) { const air = !B.touched && B.bat && b.bounces === B.bouncesAtBat; F.fumble = s.t; const n = norm(d0, [0, 1, 0]); impulse(b, n, 0.25, 0.4); b.v = mul(b.v, 0.35); b.v[1] += 1.2; b.rolling = false; F.err = null; B.touched = true; w.emit({ type: air ? 'drop' : 'fumble', id: p.id, p: b.p.slice(), speed: vv }); }
}
export function throwVel(w, from, to, speed) { let el = 0.08; const d = [to[0] - from[0], 0, to[2] - from[2]], D = Math.hypot(d[0], d[2]) || 1, u = [d[0] / D, 0, d[2] / D]; for (let i = 0; i < 6; i++) { const v = [u[0] * Math.cos(el) * speed, Math.sin(el) * speed, u[2] * Math.cos(el) * speed], r = trace({ ...w.s.ball, p: from.slice(), v, w: [0, 0, 0], rolling: false }, w.env, 5, (c) => Math.hypot(c.p[0] - from[0], c.p[2] - from[2]) >= D, null, DT * 2); const e = to[1] - r.b.p[1] + (r.ok ? 0 : 3); if (Math.abs(e) < 0.05) break; el = clamp(el + e / D, -0.6, 0.9); } return [u[0] * Math.cos(el) * speed, Math.sin(el) * speed, u[2] * Math.cos(el) * speed]; }
function hold(w, p, dt) {
  const s = w.s, F = s.field, b = s.ball, B = s.ball0; F.holdT += dt; hands(p, [p.x - Math.sin(p.yaw) * 0.35, F.holdT > 0.15 ? 1.25 : 0.6, p.z - Math.cos(p.yaw) * 0.35], dt, 5); b.p = p.hands.slice(); p.crouch *= 0.88; p.speed *= 0.82;
  if (B.caught || B.dead || w.tipOut()) { act(p, B.caught ? 'celebrate' : 'ready', dt); return; } const R = s.run, end = Math.abs(p.x) < 1.7 ? (Math.abs(p.z - END) < 1.8 ? 0 : Math.abs(p.z + END) < 1.8 ? 1 : -1) : -1;
  if (end >= 0) { if (w.shortAt(end)) { if (F.holdT > 0.12) w.breakWicket(end, p.id); } else if (w.shortAt(1 - end) && F.holdT > 0.3 && R.legs[0].on) toss(w, p, 1 - end, 23); act(p, 'ready', dt); return; }
  const tgt = w.danger(), z = tgt === 0 ? END : -END; turn(p, Math.atan2(p.x, p.z - z), dt, 11); act(p, F.holdT > 0.2 ? 'throw' : 'pickup', dt); if (F.holdT > (R.on ? 0.42 : 0.7)) { const D = Math.hypot(p.x, p.z - z); toss(w, p, tgt, R.on ? clamp(17 + D * 0.32, 19, 31) : clamp(11 + D * 0.3, 12, 22)); }
}
function toss(w, p, end, speed) {
  const s = w.s, F = s.field, b = s.ball, z = end === 0 ? END : -END, from = [p.x - Math.sin(p.yaw) * 0.3, 1.75, p.z - Math.cos(p.yaw) * 0.3], to = [0, 0.55, z], v = throwVel(w, from, to, speed), k = (1.2 - s.cfg.fieldSkill * 0.8) * 0.018; b.p = from; b.v = [v[0] + gauss(s) * speed * k, v[1] + gauss(s) * speed * k * 0.7, v[2] + gauss(s) * speed * k]; b.w = [0, 0, 0]; b.live = true; b.rolling = false; F.holder = -1; F.holdT = 0; F.lastThrow = s.t; F.thrown++; F.thrower = p.id; s.ball0.touched = true; act(p, 'throw', TICK); p.anim.t = 0.25; w.emit({ type: 'throw', id: p.id, p: from, end, speed });
  F.jobs[p.id] = null; const cover = Object.entries(F.jobs).some(([, j]) => j && j.k === 'wk' && Math.sign(j.z) === Math.sign(z)); if (!cover) { const c = near(w, 0, z, [p.id]); if (c) F.jobs[c.id] = { k: 'wk', x: 0, z: z + Math.sign(z) * 0.55 }; } F.missT = s.t + Math.hypot(from[0], from[2] - z) / speed + 0.7;
}
// a throw nobody gathered: play on
export function loose(w) { const s = w.s, F = s.field; if (F.holder < 0 && F.lastThrow > 0 && s.t > F.missT && s.ball.live) { F.missT = s.t + 1.2; F.quick = true; assign(w, false); F.lastThrow = -9; } }
