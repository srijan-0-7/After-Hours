// The stroke library. Every stroke is a way of moving the bat, nothing more: where the ball goes is decided by the collision.
// plane v = upright bat, h = cross bat. V = speed of the sweet spot (m/s), el / up = launch angle aimed for along the ground / lofted (deg),
// z = contact point ahead of the body (m), y = heights the stroke can reach, reach = sideways reach from the body, T = downswing time,
// back / arm = size of the bat and arm swing before contact (rad), on = after it, hold = time before recovering, soft = loose hands
const S = (name, o) => ({ name, plane: 'v', V: 20, el: -3, up: 33, z: 0.72, y: [0.06, 0.85], reach: [-0.05, 0.95], T: 0.18, back: 2.2, arm: 1.0, on: 2.5, armOn: 1.5, hold: 0.22, foot: 'front', soft: 0, ...o });
export const STROKES = {
  fdef: S('Forward defence', { V: 1.4, el: -18, z: 0.62, T: 0.2, back: 0.5, arm: 0.35, on: 0.12, armOn: 0.1, soft: 0.45, hold: 0.3, y: [0.06, 0.8] }),
  bdef: S('Backward defence', { V: 1.0, el: -20, z: 0.16, T: 0.19, back: 0.45, arm: 0.3, on: 0.1, armOn: 0.08, soft: 0.45, hold: 0.3, foot: 'back', y: [0.3, 1.25] }),
  soft: S('Soft hands', { V: -1.0, el: -26, z: 0.42, T: 0.2, back: 0.35, arm: 0.2, on: -0.12, armOn: -0.12, soft: 1, hold: 0.3, y: [0.06, 1.2], foot: null }),
  straight: S('Straight drive', { V: 21 }),
  cover: S('Cover drive', { V: 21, on: 2.7 }),
  extracover: S('Extra-cover drive', { V: 21.5, on: 2.7 }),
  ondrive: S('On drive', { V: 20, reach: [-0.2, 0.6] }),
  lofted: S('Lofted drive', { V: 25, el: 33, on: 3.1, armOn: 1.9, T: 0.19 }),
  punch: S('Back-foot punch', { V: 16.5, z: 0.3, foot: 'back', back: 1.6, arm: 0.7, on: 1.0, armOn: 0.7, T: 0.165, y: [0.4, 1.2] }),
  cut: S('Square cut', { plane: 'h', V: 20, el: -5, up: 24, z: 0.1, foot: 'back', y: [0.28, 1.25], reach: [0.3, 1.25], T: 0.17 }),
  latecut: S('Late cut', { plane: 'h', V: 9, el: -9, up: 10, z: -0.22, foot: 'back', y: [0.15, 1.1], reach: [0.2, 1.1], back: 1.5, on: 1.3, armOn: 0.7, T: 0.165 }),
  pull: S('Pull', { plane: 'h', V: 22, el: 1, up: 29, z: 0.42, foot: 'back', y: [0.5, 1.4], reach: [0, 0.95], on: 2.9, armOn: 1.8, T: 0.185 }),
  hook: S('Hook', { plane: 'h', V: 20, el: 14, up: 34, z: 0.36, foot: 'back', y: [1.05, 1.95], reach: [-0.2, 0.8], on: 3, armOn: 1.9, T: 0.18 }),
  slog: S('Slog', { V: 26, el: 31, up: 31, z: 0.6, on: 3.2, armOn: 2.1, T: 0.19, y: [0.1, 0.95], tilt: 0.75 }),
  flick: S('Flick', { V: 15.5, el: -2, up: 28, z: 0.5, reach: [-0.25, 0.55], on: 2.0, armOn: 1.0, T: 0.165, y: [0.08, 1.0] }),
  glance: S('Leg glance', { V: 5, el: -5, up: 8, z: 0.36, reach: [-0.35, 0.45], back: 1.1, arm: 0.5, on: 1.0, armOn: 0.5, y: [0.08, 1.15], foot: null }),
  sweep: S('Sweep', { plane: 'h', V: 17, el: -5, up: 26, z: 0.72, y: [0.08, 0.72], reach: [-0.05, 0.95], on: 2.6, T: 0.2, knee: 1 }),
  slogsweep: S('Slog sweep', { plane: 'h', V: 24, el: 33, up: 33, z: 0.72, y: [0.1, 0.85], on: 3, armOn: 2, T: 0.2, knee: 1 }),
  revsweep: S('Reverse sweep', { plane: 'h', V: 15.5, el: -4, up: 22, z: 0.66, y: [0.08, 0.75], T: 0.215, knee: 1, reverse: 1 }),
  paddle: S('Paddle sweep', { plane: 'h', V: 6, el: 2, up: 14, z: 0.6, y: [0.08, 0.8], back: 1.0, on: 0.9, armOn: 0.5, T: 0.19, knee: 1 }),
  scoop: S('Scoop', { V: 5.5, el: 40, up: 46, z: 0.62, y: [0.08, 0.95], reach: [-0.25, 0.6], back: 0.7, arm: 0.4, on: 1.5, armOn: 0.9, T: 0.19, knee: 0.8, ramp: 1 }),
  ramp: S('Ramp', { V: 4, el: 34, up: 38, z: 0.3, foot: 'back', y: [0.7, 1.9], reach: [-0.3, 0.8], back: 0.5, arm: 0.3, on: 0.9, armOn: 0.5, T: 0.18, ramp: 1 }),
  switchhit: S('Switch hit', { plane: 'h', V: 21, el: 26, up: 32, z: 0.66, y: [0.12, 0.95], T: 0.215, knee: 0.4, reverse: 1 }),
  helicopter: S('Helicopter', { V: 24.5, el: 27, up: 30, z: 0.5, y: [0.05, 0.7], back: 2.0, on: 4.6, armOn: 1.9, T: 0.175 }),
  advance: S('Advancing drive', { V: 22.5, el: -2, z: 0.75 }),
  insideout: S('Inside-out drive', { V: 24.5, el: 31, up: 31, z: 0.72, reach: [0.1, 1.1], on: 3 }),
  walkscoop: S('Walking scoop', { V: 6, el: 40, up: 44, z: 0.6, y: [0.08, 0.95], back: 0.7, arm: 0.4, on: 1.4, armOn: 0.9, T: 0.19, knee: 0.8, ramp: 1 }),
};
// Which stroke a batter would play. az = aimed direction in degrees for a right-hander: 0 straight, + off side, - leg side. y = expected contact height.
export function choose({ az, y = 0.5, foot = 'front', loft, sweep, unorthodox, advance, defend }) {
  const a = Math.abs(az), back = foot === 'back';
  if (defend) return loft ? 'soft' : back ? 'bdef' : 'fdef';
  if (unorthodox) return a > 105 ? (advance ? 'walkscoop' : y > 0.95 ? 'ramp' : 'scoop') : az > 25 ? 'switchhit' : 'helicopter';
  if (sweep) return az > 20 ? 'revsweep' : a > 112 ? 'paddle' : loft ? 'slogsweep' : 'sweep';
  if (az > 100) return 'latecut';
  if (az > 58) return y > 0.3 ? 'cut' : 'cover';
  if (az < -82 && !(y > 0.8 && loft)) return y > 1.2 ? 'hook' : 'glance';
  if (az < -32 && y > 0.68) return y > 1.22 ? 'hook' : 'pull';
  if (loft) return az < -20 ? 'slog' : advance && az > 12 ? 'insideout' : 'lofted';
  if (advance) return 'advance';
  if (az < -42) return 'flick';
  if (back && y > 0.45) return 'punch';
  return az < -13 ? 'ondrive' : az > 38 ? 'cover' : az > 15 ? 'extracover' : 'straight';
}
