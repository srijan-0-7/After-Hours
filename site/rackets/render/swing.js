// Where the racket is at any moment: ready, back, contact, follow through. Plain numbers, shared by the people on court and the first-person arm.
// Local frame of a player: [right, up, forward]; forward looks at the net. d = grip to head, n = normal of the red forehand face.
import { clamp, cross, dot, lerp, mad, mix, mul, norm, sideOf, smooth, sub } from '../core/base.js';
export const toWorld = (p, a, y = p.y) => { const k = sideOf(p.id); return [p.x + a[0] * k, a[1] + y, p.z - a[2] * k]; }, dirW = (p, a) => { const k = sideOf(p.id); return [a[0] * k, a[1], -a[2] * k]; };
export const toLocal = (p, q, y = p.y) => { const k = sideOf(p.id); return [(q[0] - p.x) * k, q[1] - y, -(q[2] - p.z) * k]; }, dirL = (p, a) => { const k = sideOf(p.id); return [a[0] * k, a[1], -a[2] * k]; };
const POSE = (c, d, n) => ({ c, d, n });
const T = {
  ready: POSE([0.2, 1.0, 0.44], [-0.3, 0.55, 0.62], [-0.35, 0.35, 0.6]), fh: { b: POSE([0.62, 0.84, -0.1], [0.82, -0.3, -0.25], [0.2, 0.15, 0.95]), f: POSE([-0.1, 1.44, 0.44], [-0.35, 0.8, 0.35], [-0.75, 0.1, 0.55]) }, bh: { b: POSE([-0.1, 0.9, 0.14], [-0.85, 0.05, 0.1], [-0.1, -0.2, -0.95]), f: POSE([0.34, 1.26, 0.6], [0.4, 0.6, 0.6], [0.45, 0.1, -0.85]) },
  smash: { b: POSE([0.5, 1.5, -0.24], [0.35, 0.9, -0.25], [0.1, -0.1, 0.98]), f: POSE([-0.24, 0.84, 0.52], [-0.6, -0.3, 0.65], [-0.5, -0.6, 0.5]) }, push: { b: POSE([0.34, 1.12, 0.12], [0.6, 0.35, 0.5], [0, 0.55, 0.8]), f: POSE([0.2, 0.9, 0.66], [0.3, 0.1, 0.9], [0, 0.8, 0.5]) }, pushb: { b: POSE([-0.04, 1.12, 0.2], [-0.7, 0.35, 0.4], [0, -0.55, -0.8]), f: POSE([0.02, 0.9, 0.68], [-0.3, 0.15, 0.9], [0, -0.8, -0.5]) },
  serve: { b: POSE([0.56, 1.16, -0.28], [0.75, 0.35, -0.4], [0.3, 0.3, 0.9]), f: POSE([0.0, 0.88, 0.5], [-0.5, 0.1, 0.8], [-0.4, 0.4, 0.8]) },
};
const B = {
  ready: POSE([0.12, 1.36, 0.62], [-0.15, 0.72, 0.6], [-0.5, 0.3, 0.6]), over: { b: POSE([0.34, 1.62, -0.52], [0.05, -0.35, -0.85], [0.3, 0.85, -0.3]), f: POSE([-0.34, 0.72, 0.62], [-0.45, -0.7, 0.5], [-0.4, -0.5, -0.7]) }, overs: { b: POSE([0.34, 1.7, -0.4], [0.1, 0.1, -0.9], [0.2, 0.9, 0.1]), f: POSE([0.0, 1.5, 0.95], [-0.1, 0.0, 0.98], [0, -0.98, 0]) },
  fh: { b: POSE([0.84, 1.0, -0.4], [0.75, 0.2, -0.6], [0.3, 0.3, 0.85]), f: POSE([-0.3, 1.95, 0.35], [-0.4, 0.85, 0.15], [-0.6, -0.1, 0.7]) }, fhs: { b: POSE([0.7, 0.95, 0.2], [0.65, 0.1, 0.7], [0, 0.6, 0.75]), f: POSE([0.5, 1.02, 1.1], [0.35, 0.15, 0.9], [0, 0.85, 0.5]) }, bh: { b: POSE([-0.42, 1.12, 0.1], [-0.8, 0.3, -0.3], [-0.3, -0.3, -0.85]), f: POSE([0.5, 1.85, 0.5], [0.5, 0.8, 0.2], [0.6, 0.1, -0.7]) }, bhs: { b: POSE([-0.45, 0.95, 0.4], [-0.6, 0.1, 0.75], [0, -0.6, -0.75]), f: POSE([-0.35, 1.02, 1.1], [-0.3, 0.15, 0.9], [0, -0.85, -0.5]) },
  serve: { b: POSE([0.42, 0.72, -0.2], [0.35, -0.7, -0.5], [0, 0.5, 0.85]), f: POSE([-0.1, 1.55, 0.7], [-0.25, 0.75, 0.55], [-0.3, -0.3, 0.9]) }, serves: { b: POSE([-0.1, 0.86, 0.2], [-0.5, -0.6, 0.45], [0, -0.3, -0.95]), f: POSE([0.0, 1.08, 0.72], [-0.3, -0.1, 0.9], [0, -0.7, -0.7]) },
};
export const TABLES = { tt: T, bad: B };
const blend = (a, b, t) => ({ c: mix(a.c, b.c, t), d: norm(mix(a.d, b.d, t)), n: norm(mix(a.n, b.n, t)) });
const flip = (q, h) => (h < 0 ? { c: [-q.c[0], q.c[1], q.c[2]], d: [-q.d[0], q.d[1], q.d[2]], n: [-q.n[0], q.n[1], q.n[2]] } : q);
/** Which family a stroke belongs to, from the button, the side and the contact height. */
export function family(sport, w, y, name) {
  if (w.serve) return sport === 'bad' && w.b === 2 ? 'serves' : 'serve'; const s = w.side; if (sport === 'tt') return /Smash/.test(name || '') ? 'smash' : w.b === 1 ? (s > 0 ? 'fh' : 'bh') : s > 0 ? 'push' : 'pushb'; return y > 1.72 ? (w.b === 2 ? 'overs' : 'over') : w.b === 2 ? (s > 0 ? 'fhs' : 'bhs') : s > 0 ? 'fh' : 'bh';
}
/** Racket pose of player p at time t in the local frame. table: own numbers for the first person. guess = where the ball will probably be met. */
export function swingPose(sport, p, t, guess, table = TABLES[sport]) {
  const h = p.hand, w = p.sw, R = flip(table.ready, h); if (!w) return { ...R, k: 'ready', u: 0 };
  if (w.k === 'load' || w.k === 'toss') { const g = guess ? toLocal(p, guess) : [0.4, 1.4, 0.5], side = w.serve || w.k === 'toss' ? 1 : g[0] * h > (sport === 'tt' ? -0.02 : g[1] + p.y > 1.75 ? -0.55 : -0.05) ? 1 : -1, f = family(sport, { b: w.b, side, serve: w.serve || w.k === 'toss' }, g[1] + p.y, sport === 'tt' && g[1] > 1.09 && w.b === 1 ? 'Smash' : ''); const b = flip(table[f].b, h), u = smooth(clamp((t - w.t0) / (w.k === 'toss' ? 0.3 : 0.2), 0, 1)); return { ...blend(R, b, u), k: 'load', u, f, side }; }
  const at = w.p || w.show, C = at ? toLocal(p, at) : [0.35 * h, sport === 'tt' ? 1.0 : 1.7, 0.6], f = family(sport, w, C[1] + p.y, w.name), F = table[f], bk = flip(F.b, h), fo = flip(F.f, h), pre = clamp((w.c || 0) * (sport === 'tt' ? 0.42 : 0.5) / 0.2 + 0.25, 0, 1), start = blend(R, bk, smooth(w.serve ? 1 : pre));
  const n0 = w.n ? dirL(p, w.n) : norm([0, sport === 'bad' && C[1] > 1.72 ? -0.15 : 0.08, 1]), nn = /b|bh/.test(f) && (f === 'bh' || f === 'bhs' || f === 'pushb' || f === 'serves') ? mul(n0, -1) : n0; let d = sport === 'tt' ? (f === 'smash' ? [0.5 * h, 0.75, 0.2] : w.side > 0 ? [0.8 * h, -0.12, 0.35] : [-0.75 * h, 0.3, 0.35]) : f === 'over' || f === 'overs' ? norm(sub(C, [0.24 * h, 1.4, 0])) : f === 'serve' ? [0.25 * h, -0.72, 0.6] : f === 'serves' ? [-0.5 * h, -0.5, 0.6] : norm(sub(C, [0.12 * h, 1.15, -0.1])); d = norm(mad(d, n0, -dot(d, n0))); const hit = { c: C, d, n: nn };
  if (t < w.tc) { const u = Math.pow(clamp((t - w.t0) / Math.max(0.01, w.tc - w.t0), 0, 1), 1.7), q = blend(start, hit, u); q.c = mad(q.c, [0.3 * h * (w.side || 1), 0, 0], Math.sin(u * Math.PI) * 0.35); return { ...q, k: 'swing', u, f, side: w.side }; }
  const v = clamp((t - w.tc) / 0.17, 0, 1), e = 1 - (1 - v) ** 2, q = blend(hit, fo, e), r = smooth(clamp((t - w.tc - 0.15) / 0.3, 0, 1)); return { ...blend(q, R, r), k: 'follow', u: v, f, side: w.side };
}
/** Right-handed basis x, y = d, z = n (made square). */
export function basis(d, n) { const y = norm(d), z = norm(mad(n, y, -dot(n, y)), [0, 0, 1]); return [cross(y, z), y, z]; }
export { clamp, lerp, mad, mix, mul, norm, smooth, sub };
