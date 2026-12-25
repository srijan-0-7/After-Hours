// Rigid-body basketball: free flight (gravity, drag, Magnus), contacts with Coulomb friction, scoring detector.
import { BALL, G, HOOP, HOOPS, SURF, COURT } from '../core/config.js';

const R = BALL.R, M = BALL.M, I = BALL.I;
const DRAG = 0.5 * BALL.RHO * BALL.CD * BALL.AREA / M;
const LIFT = 0.5 * BALL.RHO * BALL.AREA / M;
const TMASS = 1 / (1 / M + R * R / I);          // effective mass for tangential impulse at the contact point

export function makeBall(id, x = 0, y = R, z = 0, skin = 'street') {
  return { id, p: [x, y, z], v: [0, 0, 0], w: [0, 0, 0], q: [0, 0, 0, 1], st: 'free', owner: -1, last: -1, skin, dead: false,
    cd: [], thru: -1, shot: null, rest: 0, stuck: 0, from: -1, kind: '' };
}

/** Gravity + drag + Magnus, semi-implicit midpoint. */
export function flight(b, dt) {
  const v = b.v, w = b.w, p = b.p;
  const s = Math.hypot(v[0], v[1], v[2]);
  let ax = 0, ay = -G, az = 0;
  if (s > 1e-6) {
    const k = DRAG * s; ax -= k * v[0]; ay -= k * v[1]; az -= k * v[2];
    // F = 1/2 rho A CL v^2 (w x v)/|w x v|, CL rises with the spin ratio and saturates
    const cx = w[1] * v[2] - w[2] * v[1], cy = w[2] * v[0] - w[0] * v[2], cz = w[0] * v[1] - w[1] * v[0];
    const c = Math.hypot(cx, cy, cz);
    if (c > 1e-6) {
      const sr = R * Math.hypot(w[0], w[1], w[2]) / s, cl = Math.min(0.22, 0.55 * sr), f = LIFT * cl * s * s / c;
      ax += f * cx; ay += f * cy; az += f * cz;
    }
  }
  const h = 0.5 * dt * dt;
  p[0] += v[0] * dt + ax * h; p[1] += v[1] * dt + ay * h; p[2] += v[2] * dt + az * h;
  v[0] += ax * dt; v[1] += ay * dt; v[2] += az * dt;
  const d = 1 - BALL.SPIN_DAMP * dt; w[0] *= d; w[1] *= d; w[2] *= d;
}

export function spinQuat(b, dt) {
  const q = b.q, w = b.w, x = q[0], y = q[1], z = q[2], s = q[3], h = 0.5 * dt;
  q[0] += h * (w[0] * s + w[1] * z - w[2] * y); q[1] += h * (w[1] * s + w[2] * x - w[0] * z);
  q[2] += h * (w[2] * s + w[0] * y - w[1] * x); q[3] += h * (-w[0] * x - w[1] * y - w[2] * z);
  const l = 1 / Math.hypot(q[0], q[1], q[2], q[3]); q[0] *= l; q[1] *= l; q[2] *= l; q[3] *= l;
}

/** Impulse contact. n points from the surface into the ball. Returns the closing speed (0 = separating). */
export function contact(b, nx, ny, nz, s, vx = 0, vy = 0, vz = 0) {
  const v = b.v, w = b.w;
  // velocity of the contact point: v + w x (-R n)
  let ux = v[0] - vx - R * (w[1] * nz - w[2] * ny), uy = v[1] - vy - R * (w[2] * nx - w[0] * nz), uz = v[2] - vz - R * (w[0] * ny - w[1] * nx);
  const un = ux * nx + uy * ny + uz * nz;
  if (un >= 0) return 0;
  const sp = -un, e = sp < 0.28 ? 0 : Math.max(0.2, s.e - s.eSlow * sp), jn = (1 + e) * sp * M;
  v[0] += nx * jn / M; v[1] += ny * jn / M; v[2] += nz * jn / M;
  ux -= un * nx; uy -= un * ny; uz -= un * nz;
  const ut = Math.hypot(ux, uy, uz);
  if (ut > 1e-6) {
    const jt = Math.min(s.mu * jn, TMASS * ut), jx = -ux / ut * jt, jy = -uy / ut * jt, jz = -uz / ut * jt;
    v[0] += jx / M; v[1] += jy / M; v[2] += jz / M;
    const k = -R / I; // torque arm = -R n
    w[0] += k * (ny * jz - nz * jy); w[1] += k * (nz * jx - nx * jz); w[2] += k * (nx * jy - ny * jx);
  }
  return sp;
}

/** Sphere against an axis-aligned box. Continuous on edges and corners. */
export function boxContact(b, x0, y0, z0, x1, y1, z1, s) {
  const p = b.p;
  if (p[0] < x0 - R || p[0] > x1 + R || p[1] < y0 - R || p[1] > y1 + R || p[2] < z0 - R || p[2] > z1 + R) return 0;
  const cx = Math.max(x0, Math.min(x1, p[0])), cy = Math.max(y0, Math.min(y1, p[1])), cz = Math.max(z0, Math.min(z1, p[2]));
  let dx = p[0] - cx, dy = p[1] - cy, dz = p[2] - cz, d = Math.hypot(dx, dy, dz);
  if (d >= R) return 0;
  if (d > 1e-7) { dx /= d; dy /= d; dz /= d; p[0] = cx + dx * R; p[1] = cy + dy * R; p[2] = cz + dz * R; return contact(b, dx, dy, dz, s) || 1e-6; }
  const g = [p[0] - x0, x1 - p[0], p[1] - y0, y1 - p[1], p[2] - z0, z1 - p[2]]; let k = 0;
  for (let i = 1; i < 6; i++) if (g[i] < g[k]) k = i;
  const n = [0, 0, 0]; n[k >> 1] = k & 1 ? 1 : -1; p[k >> 1] += n[k >> 1] * (g[k] + R);
  return contact(b, n[0], n[1], n[2], s) || 1e-6;
}

/** Rim as an exact torus: nearest point on the ring circle, so normals are smooth everywhere. */
export function rimContact(b, h) {
  const p = b.p, dx = p[0] - h.x, dy = p[1] - h.y, dz = p[2] - h.z;
  if (Math.abs(dy) > R + HOOP.TUBE) return 0;
  const rho = Math.hypot(dx, dz);
  if (rho > HOOP.RC + R + HOOP.TUBE) return 0;
  const ux = rho > 1e-7 ? dx / rho : 1, uz = rho > 1e-7 ? dz / rho : 0;
  const ex = dx - ux * HOOP.RC, ez = dz - uz * HOOP.RC, d = Math.hypot(ex, dy, ez), lim = R + HOOP.TUBE;
  if (d >= lim || d < 1e-7) return 0;
  const nx = ex / d, ny = dy / d, nz = ez / d, push = lim - d;
  p[0] += nx * push; p[1] += ny * push; p[2] += nz * push;
  return contact(b, nx, ny, nz, SURF.rim) || 1e-6;
}

/** Static boxes behind each board: [x0,y0,z0,x1,y1,z1,surf] */
export const FIXTURES = HOOPS.map((h) => {
  const f = h.face, B = (z0, z1, x, y0, y1, s) => [-x, y0, Math.min(z0, z1), x, y1, Math.max(z0, z1), s];
  const end = h.z - f * HOOP.FROM_END; // endline
  return [
    B(h.board, h.board - f * HOOP.BOARD_T, HOOP.BOARD_W / 2, HOOP.BOARD_Y0, HOOP.BOARD_Y0 + HOOP.BOARD_H, SURF.board),
    B(h.board, h.z - f * HOOP.RC, 0.05, HOOP.Y - 0.05, HOOP.Y + 0.004, SURF.rim),          // flange
    B(end - f * HOOP.POST_Z, end - f * (HOOP.POST_Z + HOOP.POST_D), HOOP.POST_HW, 0, HOOP.POST_H, SURF.pad),
    B(h.board - f * 0.06, end - f * (HOOP.POST_Z + 0.5), 0.12, 3.05, 3.4, SURF.pad),       // arm
    B(end - f * (HOOP.POST_Z + 0.25), end - f * (HOOP.POST_Z + 0.75), 0.16, HOOP.POST_H, 3.4, SURF.pad), // mast
  ];
});
const WX = COURT.WALL_X + 1.2, WZ = COURT.WALL_Z + 1.0, TOP = 11.5;

/**
 * Advance one ball by dt with collision. `on(type, speed, hoop)` receives contacts. Splits the step when the ball
 * would move more than 40% of its radius, so nothing tunnels at any speed the game can produce.
 */
export function stepBall(b, dt, on) {
  const s = Math.hypot(b.v[0], b.v[1], b.v[2]), n = Math.max(1, Math.min(12, Math.ceil(s * dt / (R * 0.4)))), h = dt / n;
  for (let i = 0; i < n; i++) sub(b, h, on);
  spinQuat(b, dt);
}
function sub(b, dt, on) {
  const p = b.p, v = b.v, y0 = p[1], x0 = p[0], z0 = p[2];
  flight(b, dt);
  let c;
  if (p[1] < R) {
    p[1] = R; c = contact(b, 0, 1, 0, SURF.floor);
    if (c > 0.28) { b.rest = 0; on && on('bounce', c, -1); }
    else { // rolling: friction already removed slip, add rolling resistance
      const sp = Math.hypot(v[0], v[2]), k = sp > 1e-4 ? Math.max(0, 1 - 0.32 * dt / sp) : 0;
      v[0] *= k; v[2] *= k; b.w[0] *= k; b.w[2] *= k; b.w[1] *= 1 - 2 * dt; b.rest += dt;
    }
  }
  const near = p[2] < 0 ? 0 : 1, hp = HOOPS[near];
  if (Math.abs(p[2] - hp.z) < 5) {
    const F = FIXTURES[near];
    if (p[1] > 2.6) {
      if ((c = rimContact(b, hp)) > 0.05) on && on('rim', c, near);
      if ((c = boxContact(b, ...F[0])) > 0.05) on && on('board', c, near);
      if ((c = boxContact(b, ...F[1])) > 0.05) on && on('rim', c, near);
      if ((c = boxContact(b, ...F[3])) > 0.2) on && on('pad', c, near);
    }
    if ((c = boxContact(b, ...F[2])) > 0.2) on && on('pad', c, near);
    if (p[1] > 1.9 && (c = boxContact(b, ...F[4])) > 0.2) on && on('pad', c, near);
    net(b, hp, dt);
    detect(b, hp, near, x0, y0, z0, on);
  }
  if (p[0] < -WX + R) { p[0] = -WX + R; wall(b, 1, 0, 0, on); } else if (p[0] > WX - R) { p[0] = WX - R; wall(b, -1, 0, 0, on); }
  if (p[2] < -WZ + R) { p[2] = -WZ + R; wall(b, 0, 0, 1, on); } else if (p[2] > WZ - R) { p[2] = WZ - R; wall(b, 0, 0, -1, on); }
  if (p[1] > TOP) { p[1] = TOP; wall(b, 0, -1, 0, on); }
}
function wall(b, x, y, z, on) { const c = contact(b, x, y, z, SURF.pad); if (c > 0.3) on && on('pad', c, -1); }

/** Soft drag inside the net. It slows and centres the ball, it can never stop, trap or score it. */
function net(b, h, dt) {
  const p = b.p, dy = h.y - p[1];
  if (dy < 0.03 || dy > HOOP.NET_H + R) return;
  const dx = p[0] - h.x, dz = p[2] - h.z, rho = Math.hypot(dx, dz);
  if (rho > HOOP.R + 0.03) return;
  const v = b.v, kh = Math.exp(-7 * dt), kv = Math.exp(-(Math.abs(v[1]) > 1.6 ? 3.6 : 0) * dt);
  v[0] = v[0] * kh - dx * 14 * dt; v[2] = v[2] * kh - dz * 14 * dt; v[1] *= kv;
}

/** Downward swept crossing of the rim plane, then full-ball clearance below it. One score per entry. */
function detect(b, h, i, x0, y0, z0, on) {
  const p = b.p;
  if (p[1] >= h.y) { b.thru = -1; return; }
  if (y0 >= h.y) {
    const t = (y0 - h.y) / Math.max(1e-9, y0 - p[1]), x = x0 + (p[0] - x0) * t, z = z0 + (p[2] - z0) * t;
    b.thru = Math.hypot(x - h.x, z - h.z) < HOOP.R ? i : -1;
    if (b.thru === i) on && on('enter', Math.hypot(b.v[0], b.v[1], b.v[2]), i);
  }
  if (b.thru === i && p[1] < h.y - R - HOOP.TUBE) {
    b.thru = -1;
    if (Math.hypot(p[0] - h.x, p[2] - h.z) < HOOP.R + 0.03) on && on('score', Math.hypot(b.v[0], b.v[1], b.v[2]), i);
  }
}
