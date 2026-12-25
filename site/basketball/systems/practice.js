// A student shooting around alone: menu backdrop and the unmarked figure under the night lights. Plays through commands like everyone else.
import { BTN, HOOPS } from '../core/config.js';
const SPOTS = [[0, 4.4], [2.6, 3.8], [-3.2, 4.6], [4.6, 5.2], [-5.4, 4.2], [0.6, 7.1], [-2.2, 6.8], [5.8, 2.4]];
export class Practice {
  constructor(pid, hoop = 0, skill = 0.02) { this.id = pid; this.h = HOOPS[hoop]; this.n = 0; this.err = 0; this.skill = skill; this.c = { mx: 0, mz: 0, yaw: 0, pitch: 0, b: 0, a: 0 }; this.yaw = hoop ? Math.PI : 0; this.pitch = 0; this.wait = 40; this.r = 7; this.stuck = 0; }
  rnd() { this.r = (this.r * 16807) % 2147483647; return this.r / 2147483647; }
  think(w, watch) {
    const p = w.player(this.id), c = this.c, h = this.h; c.b = 0; c.a = 0; c.mx = 0; c.mz = 0; let tx, ty = 1.4, tz, go = 0; const b = p.ball >= 0 ? w.ball(p.ball) : nearest(w, p);
    if (p.ball >= 0) {
      const s = SPOTS[this.n % SPOTS.length], sx = s[0], sz = h.z + h.face * s[1], d = Math.hypot(sx - p.x, sz - p.z);
      if (!p.shot && d > 0.55 && this.wait > 0) { tx = sx; tz = sz; go = d > 3 ? 1 : 0.6; if (++this.stuck > 420) { this.n++; this.stuck = 0; } if (d > 3 && this.stuck % 97 === 50) c.a = this.rnd() < 0.5 ? 1 : 2; }
      else { tx = h.x; ty = 3.05; tz = h.z; const aim = Math.abs(wrap(Math.atan2(-(tx - p.x), -(tz - p.z)) - this.yaw)); if (p.shot) { if (p.shot.t + 1 / 60 < p.shot.T + this.err) c.b = BTN.SHOOT; } else if (this.wait-- <= 0 && aim < 0.02) { this.err = (this.rnd() + this.rnd() - 1) * this.skill * 2.4; c.b = BTN.SHOOT; this.wait = 45 + this.rnd() * 70; this.n++; this.stuck = 0; } }
    } else if (b) { const t = 0.25; tx = b.p[0] + b.v[0] * t; tz = b.p[2] + b.v[2] * t; ty = Math.min(3, b.p[1]); const d = Math.hypot(tx - p.x, tz - p.z); go = d > 0.45 && (b.st !== 'shot' || b.shot && (b.shot.rim || b.shot.done)) ? Math.min(1, d / 2.5 + 0.35) : 0; if (b.p[1] > 1.4 && b.p[1] < 2.6 && d < 1 && b.v[1] < 0) c.b |= 0; }
    if (watch && !p.shot && p.ball >= 0 && watch.d < 4) { tx = watch.x; tz = watch.z; ty = 1.6; go = 0; }
    if (tx !== undefined) { const wy = Math.atan2(-(tx - p.x), -(tz - p.z)), wp = Math.atan2(ty - p.y - p.eye, Math.max(0.5, Math.hypot(tx - p.x, tz - p.z))); const e = wrap(wy - this.yaw); this.yaw += Math.max(-0.11, Math.min(0.11, e * 0.16)); this.pitch += (wp - this.pitch) * 0.14; if (go && Math.abs(e) < 1) c.mz = go * Math.cos(e); }
    c.yaw = this.yaw; c.pitch = this.pitch; return c;
  }
}
const nearest = (w, p) => { let q = null, d = 1e9; for (const b of w.s.balls) if (b.owner < 0) { const e = Math.hypot(b.p[0] - p.x, b.p[2] - p.z); if (e < d) { d = e; q = b; } } return q; };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
