// Scripted players for tests. They play only through commands, like a person with perfect timing.
import { ACT, BTN, DT, HOOPS } from '../core/config.js';
import { clamp, wrap } from '../sim/util.js';
export const idle = (p) => ({ mx: 0, mz: 0, yaw: p.yaw, pitch: p.pitch, b: 0, a: 0 });
export const aim = (p, x, y, z) => ({ yaw: Math.atan2(-(x - p.x), -(z - p.z)), pitch: Math.atan2(y - (p.y + p.eye), Math.hypot(x - p.x, z - p.z)) });
export const rimAim = (p, h = HOOPS[0]) => aim(p, h.x, h.y, h.z);
/** Where a bank shot from here meets the glass, as the simulator's own aim() defines it. */
export function bankAim(p, h = HOOPS[0]) { const a = Math.abs(p.z - h.board), g = Math.abs(h.z - h.board); return aim(p, h.x + (p.x - h.x) * (g / (g + a * 0.8)), 3.45, h.board); }
export function go(p, x, z, look = null, sprint = false, eps = 0.15) { // walk to a point while looking at `look`
  const c = idle(p), dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz), A = look || (d > eps ? { yaw: Math.atan2(-dx, -dz), pitch: 0 } : { yaw: p.yaw, pitch: 0 }); c.yaw = A.yaw; c.pitch = A.pitch; if (d < eps) return c;
  const k = Math.min(1, d / 0.7), s = Math.sin(c.yaw), q = Math.cos(c.yaw), gx = dx / d * k, gz = dz / d * k; c.mx = gx * q - gz * s; c.mz = -gx * s - gz * q; if (sprint) c.b |= BTN.SPRINT; return c;
}
/** Hold and let go of a shot. off = timing error in ticks. */
export function shoot(p, A, off = 0) { const c = idle(p); c.yaw = A.yaw; c.pitch = A.pitch; if (p.ball < 0) return c; if (!p.shot) { if (!(p.pb & BTN.SHOOT)) c.b = BTN.SHOOT; return c; } if (p.shot.t + DT * (0.5 - off) < p.shot.T) c.b = BTN.SHOOT; return c; }
export const still = (p) => Math.hypot(p.vx, p.vz) < 0.25;
/** Walk to a spot, settle, shoot. */
export function shootFrom(p, x, z, o = {}) { const A = o.bank ? bankAim(p, o.hoop) : rimAim(p, o.hoop); if (o.miss) { A.yaw += 0.35; } if (p.shot) return shoot(p, A, o.off); if (Math.hypot(p.x - x, p.z - z) > (o.eps || 0.25) || !still(p)) return go(p, x, z, A, false, (o.eps || 0.25) * 0.6); return p.ball >= 0 ? shoot(p, A, o.off) : go(p, x, z, A); }
export const chase = (p, b) => go(p, b.p[0], b.p[2], null, true, 0.3);
export { ACT, BTN, clamp, wrap };
