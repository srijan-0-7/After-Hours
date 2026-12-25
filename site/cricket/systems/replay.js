// Records what was really shown, tick by tick, and plays it back. Nothing is simulated again.
import { clamp, lerp, qslerp } from '../core/vec.js';
const LIMB = ['head', 'hip', 'hl', 'hr', 'fl', 'fr'], PF = 7 + 18 + 2, HEAD = 18 + 70, KEEP = 900;
const put = (a, o, v) => { for (let i = 0; i < v.length; i++) a[o + i] = v[i]; return o + v.length; };
export class Recorder {
  constructor() { this.ring = []; this.at = 0; this.n = 0; this.clips = []; }
  clear() { this.n = 0; this.at = 0; }
  /** who: clothes of the striker, the non-striker and the bowler. */
  push(s, mark = 0, who = null) {
    const N = s.people.length, size = HEAD + N * PF; let f = this.ring[this.at]; if (!f || f.a.length !== size) f = this.ring[this.at] = { a: new Float32Array(size), k: new Array(N), t: 0, phase: '', kind: 'red' }; const a = f.a; f.t = s.t; f.phase = s.phase; f.kind = s.ball.kind; f.mark = mark; f.who = who;
    let o = put(a, 0, s.ball.p); o = put(a, o, s.ball.q); a[o++] = s.ball.live ? 1 : 0; o = put(a, o, s.bat.p); o = put(a, o, s.bat.q); put(a, o, s.eye.p); o = 18; for (const w of [s.wk, s.wk2]) for (const L of [w.stumps, w.bails]) for (const q of L) { o = put(a, o, q.p); o = put(a, o, q.q); }
    for (let i = 0; i < N; i++) { const p = s.people[i]; let m = 0; o = HEAD + i * PF; a[o] = p.x; a[o + 1] = p.z; a[o + 2] = p.yaw; a[o + 3] = p.speed || 0; a[o + 4] = p.crouch || 0; a[o + 5] = p.lean || 0; for (let j = 0; j < 6; j++) { const v = p[LIMB[j]]; if (v) { m |= 1 << j; put(a, o + 7 + j * 3, v); } } a[o + 6] = m; a[o + 25] = p.anim.t; a[o + 26] = p.anim.u ?? 9; f.k[i] = p.anim.k; }
    this.at = (this.at + 1) % KEEP; this.n = Math.min(KEEP, this.n + 1);
  }
  /** Copy the last `ticks` frames. */
  clip(ticks, info) { const n = Math.min(ticks, this.n), f = []; for (let i = n; i > 0; i--) { const q = this.ring[(this.at - i + KEEP) % KEEP]; f.push({ a: q.a.slice(), k: q.k.slice(), t: q.t, phase: q.phase, kind: q.kind, mark: q.mark, who: q.who }); } return { ...info, frames: f }; }
  keep(c, max = 8) { this.clips.push(c); if (this.clips.length > max) { let w = 0; this.clips.forEach((q, i) => { if (q.score < this.clips[w].score) w = i; }); this.clips.splice(w, 1); } }
}
/** Writes frame position x (fractional) of a clip into the view object v (shape: World.snapshot()). */
export function show(clip, x, v) {
  const F = clip.frames, i = clamp(Math.floor(x), 0, F.length - 1), A = F[i], B = F[Math.min(F.length - 1, i + 1)], k = clamp(x - i, 0, 1), a = A.a, b = B.a, L = (o, d) => { for (let j = 0; j < 3; j++) d[j] = lerp(a[o + j], b[o + j], k); }, Q = (o) => qslerp([a[o], a[o + 1], a[o + 2], a[o + 3]], [b[o], b[o + 1], b[o + 2], b[o + 3]], k);
  L(0, v.ball.p); v.ball.q = Q(3); v.ball.live = a[7] > 0; v.ball.kind = A.kind; L(8, v.bat.p); v.bat.q = Q(11); L(15, v.eye.p); v.phase = A.phase; v.who = A.who; v.t = lerp(A.t, B.t, k); let o = 18; for (const w of [v.wk, v.wk2]) for (const S of [w.stumps, w.bails]) for (const q of S) { L(o, q.p); q.q = Q(o + 3); o += 7; }
  for (let n = 0; n < v.people.length; n++) { const p = v.people[n], h = HEAD + n * PF, far = Math.hypot(a[h] - b[h], a[h + 1] - b[h + 1]) > 1.2, u = far ? 0 : k; p.x = lerp(a[h], b[h], u); p.z = lerp(a[h + 1], b[h + 1], u); p.yaw = a[h + 2] + Math.atan2(Math.sin(b[h + 2] - a[h + 2]), Math.cos(b[h + 2] - a[h + 2])) * u; p.speed = a[h + 3]; p.crouch = a[h + 4]; p.lean = a[h + 5]; for (let j = 0; j < 6; j++) if (a[h + 6] & 1 << j) { const d = p[LIMB[j]] || [0, 0, 0]; const q = h + 7 + j * 3; for (let m = 0; m < 3; m++) d[m] = b[h + 6] & 1 << j ? lerp(a[q + m], b[q + m], u) : a[q + m]; p[LIMB[j]] = d; } else p[LIMB[j]] = null; p.anim = { k: A.k[n], t: a[h + 25], u: a[h + 26], v: '' }; } return v;
}
export const CAMS = [['broadcast', 'Broadcast'], ['bowler', 'Behind the bowler'], ['stump', 'Stump cam'], ['boundary', 'Boundary cam'], ['side', 'Side on'], ['first', 'First person'], ['follow', 'Ball follow']];
/** [position, look-at, field of view] of a replay camera for view v. m keeps smoothed values between frames. */
export function camera(name, v, m, dt) {
  const b = v.ball.p, s = 1 - Math.exp(-dt * 5), T = (m.t ||= b.slice()), hot = v.phase === 'flight' || v.phase === 'live' || v.phase === 'dead', aim = hot ? b : [0, 1, 4]; for (let i = 0; i < 3; i++) T[i] += (aim[i] - T[i]) * s; const d = (p) => Math.hypot(T[0] - p[0], T[1] - p[1], T[2] - p[2]), z = (p, w, lo, hi) => clamp(w / d(p) * 57, lo, hi);
  if (name === 'bowler') return [[0.9, 2.6, -17.5], [T[0] * 0.6, Math.max(0.6, T[1] * 0.7), Math.max(4, T[2])], 32];
  if (name === 'stump') return [[0, 0.78, 10.35], [T[0], Math.max(0.3, T[1]), Math.min(T[2], 6)], 62];
  if (name === 'side') { const p = [9.5, 1.5, 8.2]; return [p, [T[0] * 0.5, 0.9, clamp(T[2], 4, 12)], 34]; }
  if (name === 'boundary') { const x = T[0] >= 0 ? 1 : -1; m.x ??= x; const p = [31 * m.x, 2.1, -20]; return [p, T, z(p, 9, 14, 48)]; }
  if (name === 'follow') { const p = (m.p ||= [b[0] + 2.4, 2.2, b[2] + 5]); const q = [b[0] * 0.8 + 1.4, clamp(b[1] * 0.75 + 1.3, 1.2, 26), b[2] + 6]; for (let i = 0; i < 3; i++) p[i] += (q[i] - p[i]) * (1 - Math.exp(-dt * 3.2)); return [p, b, 46]; }
  const p = [3.5, 13, -47]; return [p, [T[0] * 0.85, Math.max(0.6, T[1] * 0.8), hot && v.phase !== 'flight' ? T[2] : 0.5], z(p, hot && v.phase !== 'flight' ? 17 : 13, 15, 34)];
}
