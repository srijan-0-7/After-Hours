// Records what was really shown, tick by tick, and plays it back. Nothing is simulated again.
import { clamp, lerp, sideOf } from '../core/base.js';
const KEEP = 1500, P = ['id', 'x', 'z', 'y', 'vx', 'vz', 'ax', 'az', 'hand', 'sw'];
const pick = (p) => { const o = {}; for (const k of P) o[k] = p[k]; if (o.sw) o.sw = { ...o.sw }; return o; };
export class Recorder {
  constructor() { this.F = []; this.clips = []; }
  clear() { this.F.length = 0; }
  push(s, G, ev) { const B = s.ball, e = []; for (const x of ev) if (x.type === 'hit') e.push({ k: 'hit', p: x.p, id: x.id, kmh: x.kmh, rpm: x.rpm, spin: x.spin, name: x.name }); else if (x.type === 'table' || x.type === 'floor') e.push({ k: 'bounce', p: x.p }); this.F.push({ t: s.t, phase: s.phase, srv: s.srv, shots: s.shots, B: { p: B.p.slice(), v: B.v, w: Array.isArray(B.w) ? B.w.slice() : B.w, d: B.d }, pl: s.pl.map(pick), g: G.slice(), e }); if (this.F.length > KEEP) this.F.splice(0, this.F.length - KEEP); }
  /** Everything since the last serve, at most `max` ticks. */
  clip(info, max = 900) { const F = this.F, n = F.length; let i = n - 1; while (i > 0 && n - i < max && !(F[i].phase === 'rally' && F[i - 1].phase !== 'rally')) i--; return { ...info, frames: F.slice(Math.max(0, i - 24)) }; }
  keep(c, max = 6) { this.clips.push(c); if (this.clips.length > max) { let w = 0; this.clips.forEach((q, i) => { if (q.score < this.clips[w].score) w = i; }); this.clips.splice(w, 1); } }
}
/** Frame position x (fractional) of a clip as {t, pl, ball, B, guess, srv, phase}. */
export function show(c, x) {
  const F = c.frames, i = clamp(Math.floor(x), 0, F.length - 1), a = F[i], b = F[Math.min(F.length - 1, i + 1)], k = clamp(x - i, 0, 1), far = Math.hypot(a.B.p[0] - b.B.p[0], a.B.p[1] - b.B.p[1], a.B.p[2] - b.B.p[2]) > 2, L = (u, v) => lerp(u, v, far ? 0 : k);
  return { t: lerp(a.t, b.t, k), phase: a.phase, srv: a.srv, shots: a.shots, B: a.B, ball: [0, 1, 2].map((j) => L(a.B.p[j], b.B.p[j])), g: a.g, pl: a.pl.map((p, n) => { const q = b.pl[n]; return { ...p, x: lerp(p.x, q.x, k), z: lerp(p.z, q.z, k), y: lerp(p.y, q.y, k) }; }) };
}
export const CAMS = { tt: [['side', 'Side'], ['table', 'Table'], ['behind', 'Behind'], ['foe', 'Opponent'], ['top', 'Above'], ['first', 'First person']], bad: [['side', 'Side'], ['net', 'Net'], ['behind', 'Behind'], ['foe', 'Opponent'], ['top', 'Above'], ['first', 'First person']] };
/** [position, look-at, field of view] of a replay camera; m keeps smoothed values. */
export function camera(sport, name, v, m, dt) {
  const tt = sport === 'tt', b = v.ball, s = 1 - Math.exp(-dt * 6), T = (m.t ||= b.slice()); for (let i = 0; i < 3; i++) T[i] += (b[i] - T[i]) * s;
  if (name === 'table') return [[1.5, 1.02, 0.55], [T[0] * 0.6 - 0.2, 0.86, T[2] * 0.55 - 0.15], 50]; if (name === 'net') return [[4.1, 1.75, 0.4], [T[0] * 0.5, clamp(T[1] * 0.55 + 0.7, 0.9, 3.2), T[2] * 0.55], 54];
  if (name === 'behind') return tt ? [[0.75, 1.95, 4.5], [T[0] * 0.4, 0.85, T[2] * 0.3 - 0.7], 40] : [[1.1, 3.1, 9.2], [T[0] * 0.4, clamp(T[1] * 0.5, 0.7, 3), -2], 46];
  if (name === 'foe') return tt ? [[-0.75, 1.95, -4.5], [T[0] * 0.4, 0.85, T[2] * 0.3 + 0.7], 40] : [[-1.1, 3.1, -9.2], [T[0] * 0.4, clamp(T[1] * 0.5, 0.7, 3), 2], 46]; if (name === 'top') return tt ? [[0.01, 5.2, 0.9], [0, 0.76, 0], 42] : [[0.01, 9.6, 3.4], [0, 0, 0], 62];
  return tt ? [[3.35, 1.62, 1.35], [T[0] * 0.35, 0.95 + (T[1] - 0.95) * 0.25, T[2] * 0.45], 46] : [[7.6, 2.3, 1.6], [T[0] * 0.3, clamp(0.8 + T[1] * 0.3, 1, 2.6), T[2] * 0.5], 50];
}
export { sideOf };
