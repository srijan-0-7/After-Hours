// Every dimension and physical constant of RNT Cricket. SI units. Never re-type these elsewhere.
// Axes: right-handed, origin = middle of the pitch on the ground, +x east, +y up, +z south. The striker's wicket is at +z and he faces -z.
export const TICK = 1 / 60, SUB = 4, DT = TICK / SUB;              // 60 Hz ticks, 240 Hz ball
export const G = 9.81, AIR = 1.225, MU_AIR = 1.81e-5;
export const PITCH = {
  L: 20.1168, W: 3.048, HALF: 10.0584, POP: 1.2192, RETURN: 1.3208, // stumps at z = +-HALF, popping crease POP in front of them, return creases at x = +-RETURN
  WIDE: 0.8890, END: 1.2192 + 0.4,                                  // off-side wide guideline from the middle stump
};
export const WICKET = { H: 0.7112, W: 0.2286, R: 0.0175, XS: [-0.0968, 0, 0.0968], BAIL_L: 0.1095, BAIL_R: 0.0065 };
// Bat frame: origin = middle of the toe, +y towards the handle, +z = out of the hitting face, +x = across the blade.
export const BAT = {
  LEN: 0.86, BLADE: 0.565, W: 0.108, HW: 0.054, EDGE: 0.024, SPINE: 0.052, CROWN: 0.004, HANDLE_R: 0.0165,
  FACE_Z: 0.020,                                                    // the crown of the face is at z = FACE_Z, its edges CROWN behind that; the spine ends at FACE_Z - SPINE; the handle axis is x = z = 0
  M: 1.2, COM: 0.33, ITRANS: 0.060, ILONG: 0.0011, GRIP_MASS: 0.18,
  SWEET: [0, 0.185], SIGMA: [0.030, 0.095], HAND_LOW: 0.635, HAND_TOP: 0.755,
};
export const BALLS = {
  red:    { name: 'Red leather',   m: 0.160, r: 0.0360, k: 0.37, cd: 0.44, e: 0.70, eBat: 0.54, mu: 0.36, swing: 1.00, seam: 1.0, roll: 1.00, soft: 0 },
  white:  { name: 'White leather', m: 0.160, r: 0.0360, k: 0.37, cd: 0.44, e: 0.70, eBat: 0.54, mu: 0.35, swing: 1.12, seam: 1.0, roll: 1.00, soft: 0 },
  pink:   { name: 'Pink leather',  m: 0.160, r: 0.0360, k: 0.37, cd: 0.44, e: 0.70, eBat: 0.54, mu: 0.35, swing: 1.06, seam: 1.0, roll: 1.00, soft: 0 },
  tennis: { name: 'Tennis',        m: 0.058, r: 0.0334, k: 0.60, cd: 0.60, e: 0.80, eBat: 0.62, mu: 0.55, swing: 0.10, seam: 0.0, roll: 1.35, soft: 1 },
  taped:  { name: 'Taped tennis',  m: 0.066, r: 0.0336, k: 0.60, cd: 0.50, e: 0.74, eBat: 0.58, mu: 0.42, swing: 0.95, seam: 0.1, roll: 1.25, soft: 1 },
  soft:   { name: 'Soft training', m: 0.100, r: 0.0360, k: 0.40, cd: 0.47, e: 0.60, eBat: 0.45, mu: 0.45, swing: 0.30, seam: 0.3, roll: 1.30, soft: 1 },
};
// e, mu and seam multiply the ball's own values; vary = size of the fixed, deterministic patch-to-patch differences
export const PITCHES = {
  balanced: { name: 'Balanced', e: 1.00, mu: 1.00, seam: 1.0, vary: 0.35 },
  green:    { name: 'Green',    e: 1.03, mu: 0.92, seam: 2.2, vary: 0.60 },
  hard:     { name: 'Hard',     e: 1.12, mu: 0.88, seam: 0.9, vary: 0.25 },
  dry:      { name: 'Dry',      e: 0.96, mu: 1.35, seam: 0.7, vary: 0.60 },
  dusty:    { name: 'Dusty',    e: 0.88, mu: 1.60, seam: 0.5, vary: 1.00 },
  worn:     { name: 'Worn',     e: 0.92, mu: 1.25, seam: 1.0, vary: 1.60 },
  campus:   { name: 'Campus concrete', e: 1.10, mu: 1.10, seam: 0.2, vary: 0.20 },
};
export const GRASS = { e: 0.38, mu: 0.45, roll: 4.6, drag: 0.12 };   // rolling deceleration m/s2 plus a speed term
// The real RNT Ground is long and narrow: the stand is 35 m west of the pitch, trees 40 m east, about 55 m of grass each way along it.
export const GROUND = { RX: 33, RZ: 52, ROPE_H: 0.09, ROPE_R: 0.07, NETS: 0.55 };
export const boundaryK = (x, z, g = GROUND) => (x * x) / (g.RX * g.RX) + (z * z) / (g.RZ * g.RZ);   // >= 1 is on or over the rope
export const CAMPUS_ORIGIN = [995.5, 81, 866.5];                      // where this frame's origin sits in the campus world
