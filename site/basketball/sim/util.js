export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const wrap = (a) => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; };
export const smooth = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const fwd = (yaw) => [-Math.sin(yaw), -Math.cos(yaw)];
export const rgt = (yaw) => [Math.cos(yaw), -Math.sin(yaw)];
/** body-local (right, up, forward) to world */
export function toWorld(p, r, u, f, out) { const s = Math.sin(p.yaw), c = Math.cos(p.yaw); out[0] = p.x + r * c - f * s; out[1] = p.y + u; out[2] = p.z - r * s - f * c; return out; }
export const dist3 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** small deterministic PRNG kept in plain state */
export function rand(s) { s.rng = (s.rng + 0x6d2b79f5) | 0; let t = Math.imul(s.rng ^ (s.rng >>> 15), 1 | s.rng); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
