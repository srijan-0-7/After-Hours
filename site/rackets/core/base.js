// Units, buttons and small helpers shared by both racket games. SI units, no DOM, no THREE, no clock, no Math.random: the match server runs the same files.
// Axes: right-handed, origin on the floor under the middle of the net, +x right for player 0, +y up. Player 0 plays from +z towards -z, player 1 from -z.
export * from '../../cricket/core/vec.js';
export const TICK = 1 / 60, G = 9.81, AIR = 1.2;
/** Command buttons. A = attack (topspin / smash), B = touch (backspin / drop), C = third stroke (block / clear), J = jump, N = next. */
export const BIT = { A: 1, B: 2, C: 4, J: 8, N: 16 };
export const STROKES = BIT.A | BIT.B | BIT.C;
/** A seeded random stream whose whole state is one number in s.rng. */
export const rand = (s) => { let t = (s.rng = (s.rng + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), 1 | t); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const gauss = (s) => { const a = Math.sqrt(-2 * Math.log(1 - rand(s) * 0.9999)), b = 6.283185 * rand(s); return Math.max(-2.6, Math.min(2.6, a * Math.cos(b))); };
/** +1 for the team that plays from +z, -1 for the other. */
export const sideOf = (id) => (id & 1 ? -1 : 1);
export const KMH = 3.6, RPM = 60 / (2 * Math.PI);
export const UPV = [0, 1, 0];
export const IDLEC = Object.freeze({ mx: 0, mz: 0, ax: 0, az: 0.7, sx: 0, b: 0, f: 1 });
