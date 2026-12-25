// Every physical dimension and tuning constant. SI units. No renderer, no DOM.
export const TICK = 60, DT = 1 / TICK, SUB = 4, H = DT / SUB; // 60 Hz logic, 240 Hz physics
export const G = 9.81;

export const COURT = Object.freeze({
  L: 28, W: 15, HL: 14, HW: 7.5,
  ARC: 6.75, CORNER: 0.9,            // corner three line is 0.9 m from the sideline
  KEY_W: 4.9, FT: 5.8, FT_R: 1.8, CENTRE_R: 1.8, NOCHARGE_R: 1.25,
  LINE: 0.05,
  WALL_X: 11.4, WALL_Z: 17.4,        // walkable limits (run-off up to the first row / padding)
});

export const HOOP = Object.freeze({
  Y: 3.05, R: 0.225, TUBE: 0.009,    // inner radius and half bar thickness
  RC: 0.234,                         // ring centre-line radius
  FROM_END: 1.575,                   // rim centre to endline
  BOARD_FROM_END: 1.2,               // front face to endline
  BOARD_W: 1.8, BOARD_H: 1.05, BOARD_Y0: 2.9, BOARD_T: 0.05,
  NET_H: 0.43,
  POST_Z: 1.55,                      // padded base: front face this far BEHIND the endline
  POST_HW: 0.42, POST_H: 2.1, POST_D: 1.4,
});
// hoops[i]: rim centre z and the direction its board faces
export const HOOPS = Object.freeze([
  Object.freeze({ i: 0, x: 0, y: HOOP.Y, z: -(COURT.HL - HOOP.FROM_END), face: 1, board: -(COURT.HL - HOOP.BOARD_FROM_END) }),
  Object.freeze({ i: 1, x: 0, y: HOOP.Y, z: COURT.HL - HOOP.FROM_END, face: -1, board: COURT.HL - HOOP.BOARD_FROM_END }),
]);

export const BALL = Object.freeze({
  R: 0.1194, M: 0.62,                // 0.75 m circumference
  I: (2 / 3) * 0.62 * 0.1194 * 0.1194, // thin shell
  RHO: 1.2, CD: 0.5, AREA: Math.PI * 0.1194 * 0.1194,
  SPIN_DAMP: 0.06,                   // 1/s in air
});
export const SURF = Object.freeze({  // restitution (falls with speed), friction
  floor: { e: 0.83, eSlow: 0.012, mu: 0.62 },
  board: { e: 0.72, eSlow: 0.010, mu: 0.42 },
  rim: { e: 0.58, eSlow: 0.012, mu: 0.45 },
  pad: { e: 0.45, eSlow: 0.01, mu: 0.6 },
  body: { e: 0.35, eSlow: 0.01, mu: 0.4 },
  hand: { e: 0.4, eSlow: 0.01, mu: 0.5 },
});

export const BTN = Object.freeze({ SHOOT: 1, PROTECT: 2, JUMP: 4, SPRINT: 8, STANCE: 16, LOB: 32 });
export const ACT = Object.freeze({ NONE: 0, LEFT: 1, RIGHT: 2, PASS: 3, BEHIND: 4, LEGS: 5, STEPBACK: 6, SPIN: 7, HESI: 8, INOUT: 9 });

export const PRESETS = Object.freeze({
  simulation: { jumpV: 3.95 },   // 0.80 m vertical: only a full running jump gets a 1.86 m player above the ring
  arcade: { jumpV: 4.65 },       // 1.10 m vertical, same gravity
});
// How much of a small aim error the shooting hand corrects BEFORE release. Never touches a ball in flight.
export const ASSISTS = Object.freeze({ casual: 0.8, normal: 0.6, pro: 0.25, off: 0 });

export const LOOKS = Object.freeze(['fresher', 'shooter', 'wall', 'professor', 'streetballer', 'giant', 'captain', 'legend', 'you']);
export const SKINS = Object.freeze(['street', 'classic', 'money', 'midnight', 'festive', 'campus']);

export const COLORS = Object.freeze({
  court: 0x315d78, paint: 0xa95342, line: 0xe9e7da, leather: 0xc76a2b, rim: 0xd94b25, pad: 0x203b52, fence: 0x315043,
  concrete: 0xa39f91, plaster: 0xd6c9a8, sunset: 0xffbd78, evening: 0x536a93, night: 0x101b32, accent: 0xf2a244,
  good: 0x4ade80, bad: 0xf87171,
});

/** 3 if (x,z) is behind the arc of `hoop`, else 2. House rules map these to 2 and 1. */
export function shotValue(x, z, hoop = 0) {
  const h = HOOPS[hoop], dz = (z - h.z) * h.face;           // dz grows away from the baseline
  const cornerX = COURT.HW - COURT.CORNER;
  const breakZ = Math.sqrt(COURT.ARC * COURT.ARC - cornerX * cornerX);
  if (dz < breakZ) return Math.abs(x - h.x) > cornerX ? 3 : 2;
  return Math.hypot(x - h.x, dz) > COURT.ARC ? 3 : 2;
}
/** Shooting region name used by analytics and the heatmap. */
export function region(x, z, hoop = 0) {
  const h = HOOPS[hoop], dz = (z - h.z) * h.face, d = Math.hypot(x, dz);
  if (shotValue(x, z, hoop) === 3) {
    if (d > 9) return 'deep';
    const breakZ = 1.45;
    if (dz < breakZ + 0.8 && Math.abs(x) > 5.5) return x * h.face < 0 ? 'cornerL' : 'cornerR';
    if (Math.abs(x) < 2.6) return 'top';
    return x * h.face < 0 ? 'wingL' : 'wingR';
  }
  if (d < COURT.NOCHARGE_R) return 'restricted';
  if (Math.abs(x) < COURT.KEY_W / 2 && dz < COURT.FT - HOOP.FROM_END) return 'paint';
  return 'mid';
}
export const inCourt = (x, z) => Math.abs(x) <= COURT.HW && Math.abs(z) <= COURT.HL;
