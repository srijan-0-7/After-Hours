// The ball machine and the target zones. Every feed is solved by the flight model, so the ball that leaves the machine really gets there.
import { KMH, RPM, UPV, clamp, cross, lerp, mul, norm, rand } from '../core/base.js';
import * as T from '../tt/physics.js';
import * as B from '../bad/physics.js';
export const SPINS = { top: 'Topspin', back: 'Backspin', left: 'Left Side', right: 'Right Side', none: 'No Spin', mix: 'Combined' };
export const DRILLS = {
  tt: { fh: 'Forehand Practice', bh: 'Backhand Practice', serve: 'Serve Return', random: 'Random Placement' },
  bad: { over: 'Overhead Practice', bh: 'Backhand Practice', net: 'Net Play', random: 'Random Placement' },
};
export const DRILL0 = { tt: { kind: 'fh', speed: 34, spin: 1800, freq: 32, type: 'top', target: true }, bad: { kind: 'over', speed: 60, spin: 0, freq: 16, type: 'none', target: true } };
/** Slider limits: km/h, rpm, balls per minute. */
export const LIMITS = { tt: { speed: [18, 70], spin: [0, 5000], freq: [12, 60] }, bad: { speed: [40, 110], spin: [0, 0], freq: [8, 26] } };
export const PLACES = { tt: { fh: 'DEEP FOREHAND', bh: 'DEEP BACKHAND', serve: 'SHORT AND LONG', random: 'WHOLE TABLE' }, bad: { over: 'HIGH TO MID COURT', bh: 'BACKHAND SIDE', net: 'TIGHT TO THE NET', random: 'WHOLE COURT' } };
export const NOZZLE = { tt: [0, T.TABLE.H + 0.56, -0.86], bad: [0, 1.32, -4.05] };
/** Zones on the far half: id, name, x, z, width, depth. Left and right as player 0 sees them. */
export const ZONES = {
  tt: [['a', 'A · BH', -0.5, -1.02, 0.46, 0.6], ['b', 'B · FH', 0.5, -1.02, 0.46, 0.6], ['c', 'C · SHORT', -0.42, -0.34, 0.56, 0.42], ['d', 'D · SHORT', 0.42, -0.34, 0.56, 0.42]],
  bad: [['a', 'A · DEEP BH', -1.7, -5.75, 1.5, 1.6], ['b', 'B · DEEP FH', 1.7, -5.75, 1.5, 1.6], ['c', 'C · NET', -1.6, -1.15, 1.6, 1.5], ['d', 'D · NET', 1.6, -1.15, 1.6, 1.5]],
};
/** Serve targets: table tennis anywhere on the far half, badminton inside the diagonal service court (c = +1 when serving from the right). */
export const SERVE_ZONES = {
  tt: () => [['a', 'SHORT', -0.4, -0.36, 0.6, 0.44], ['b', 'SHORT', 0.4, -0.36, 0.6, 0.44], ['c', 'LONG BH', -0.5, -1.08, 0.46, 0.5], ['d', 'LONG FH', 0.5, -1.08, 0.46, 0.5]],
  bad: (c) => [['a', 'SHORT T', -0.55 * c, -2.45, 0.9, 0.9], ['b', 'SHORT WIDE', -2.0 * c, -2.5, 0.95, 1.0], ['c', 'LONG T', -0.6 * c, -5.95, 1.0, 1.2], ['d', 'LONG WIDE', -2.0 * c, -5.95, 0.95, 1.2]],
};
export const inZone = (z, p, m = 0) => Math.abs(p[0] - z[2]) <= z[4] / 2 + m && Math.abs(p[2] - z[3]) <= z[5] / 2 + m;

export function spinVector(type, dir, w) { const top = cross(UPV, dir), a = { top: mul(top, w), back: mul(top, -w), left: mul(UPV, -w), right: mul(UPV, w), none: [0, 0, 0] }; if (type === 'mix') { const t = mul(top, w * 0.75); return [t[0], w * 0.66, t[2]]; } return a[type] || a.none; }
/** One ball from the machine. d = drill settings, R = {rng}. Returns {ball, serve, to, kmh, rpm}. */
export function feed(sport, d, R) {
  const from = NOZZLE[sport], j = (a) => (rand(R) * 2 - 1) * a;
  if (sport === 'tt') {
    const x = d.kind === 'fh' ? 0.4 + j(0.1) : d.kind === 'bh' ? -0.42 + j(0.1) : j(0.58), short = d.kind === 'serve' && rand(R) < 0.5, z = d.kind === 'random' ? lerp(0.62, 1.14, rand(R)) : short ? 0.5 + j(0.08) : 1.0 + j(0.09), to = [x, T.TOP, z], dir = norm([x - from[0], 0, z - from[2]]), w0 = d.spin / RPM; let type = d.type; if (type === 'any') type = ['top', 'back', 'left', 'right', 'none', 'mix'][Math.floor(rand(R) * 6)];
    const w = spinVector(type, dir, w0); if (d.kind === 'serve') { for (const k of [1, 0.6, 0.25, 0]) { const s = T.solveServe(from, to, mul(w, k), clamp(d.speed / KMH, 3, 8)); if (s) return { ball: { p: from.slice(), v: s.v, w: s.w || mul(w, k) }, serve: 1, to, type, kmh: Math.hypot(...s.v) * KMH, rpm: Math.hypot(...mul(w, k)) * RPM }; } }
    const s = T.solveShot(from, to, w, d.speed / KMH, 0.05); return { ball: { p: from.slice(), v: s.v, w: s.w || w }, serve: 0, to, type, kmh: Math.hypot(...s.v) * KMH, rpm: Math.hypot(...(s.w || w)) * RPM };
  }
  const k = d.kind === 'random' ? ['over', 'bh', 'net', 'drive', 'fh'][Math.floor(rand(R) * 5)] : d.kind, u = clamp((d.speed - 40) / 70, 0, 1); let to, s;
  if (k === 'net') { to = [j(1.7), 0.03, lerp(1.0, 1.9, rand(R))]; let th = 0.45; do { s = B.byAngle(from, to, th); th += 0.06; } while (s.r.net < 0.12 && th < 1.2); }
  else if (k === 'drive') { to = [j(1.5), 0.03, lerp(4.2, 5.6, rand(R))]; s = B.bySpeed(from, to, 16 + 14 * u, 0.15); }
  else { to = [k === 'bh' ? -1.5 + j(0.4) : k === 'fh' ? 1.5 + j(0.4) : j(1.2), 0.03, k === 'over' ? 4.9 + j(0.5) : 4.3 + j(0.5)]; s = B.byAngle(from, to, k === 'over' ? lerp(1.12, 0.92, u) : lerp(0.95, 0.6, u)); }
  return { ball: { p: from.slice(), v: s.v, d: norm(s.v), w: 0.1 }, serve: 0, to, type: 'none', kmh: Math.hypot(...s.v) * KMH, rpm: 0 };
}
