// Puts one moment of a match on the screen: people, ball, first-person arm, camera. Used by play, replay and the menus.
import { Arm, Ball, FP, People } from './players.js';
import { clamp, lerp, mix, sideOf } from '../core/base.js';
import { TABLE } from '../tt/physics.js';
import { LINES } from '../bad/physics.js';
const THREE = globalThis.THREE, PI = Math.PI, ang = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export class View {
  constructor(stage, sport, looks, o = {}) { this.stage = stage; this.sport = sport; this.people = new People(stage.scene, sport, looks); this.ball = new Ball(stage.scene, sport, o.orange); this.arm = new Arm(stage.scene, sport, o.look || 'you'); this.yaw = 0; this.pit = -0.1; this.kick = 0; this.fov = 66; this.t = 0; this.first = true; this.pos = null; }
  aimPoint(p, ax = p.ax, az = p.az, wide) { const k = sideOf(p.id); return this.sport === 'tt' ? [ax * (TABLE.HW - 0.1) * k, TABLE.H, -lerp(0.32, TABLE.HL - 0.27, az) * k] : [ax * ((wide ? LINES.HWD : LINES.HW) - 0.2) * k, 0.012, -lerp(0.5, LINES.HL - 0.35, az) * k]; }
  /** First person camera of player p: looks across the net, leans towards the aim, follows the ball softly. */
  eye(p, ball, dt, { track = 1, live, coming }) {
    const cam = this.stage.camera, e = FP[this.sport].eye, k = sideOf(p.id), tt = this.sport === 'tt', run = Math.hypot(p.vx, p.vz); this.t += dt; this.step = (this.step || 0) + dt * run * 2.4; const P = [p.x + e[0] * k, e[1] + p.y * 0.85 + Math.abs(Math.sin(this.step)) * (this.calm ? 0 : 0.018) * Math.min(1, run), p.z - e[2] * k]; this.pos = this.pos && !this.first ? mix(this.pos, P, 1 - Math.exp(-dt * 30)) : P; cam.position.fromArray(this.pos);
    const tx = p.ax * (tt ? 0.45 : 1.3) * k, tz = (tt ? -0.9 : -3.2) * k, base = [tx - P[0], (tt ? 0.78 : 1.35) - P[1], tz - P[2]]; let y = Math.atan2(-base[0] * k, -base[2] * k), x = Math.atan2(base[1], Math.hypot(base[0], base[2])); y += p.ax * -0.03;
    if (live) { const b = [ball[0] - P[0], ball[1] - P[1], ball[2] - P[2]], h = Math.hypot(b[0], b[2]), by = Math.atan2(-b[0] * k, -b[2] * k), bx = Math.atan2(b[1], Math.max(0.35, h)), w = track * (coming ? (tt ? 0.6 : 0.72) : tt ? 0.25 : 0.42); y += clamp(ang(by - y) * w, -0.6, 0.6); x += clamp((bx - x) * w, tt ? -0.42 : -0.5, tt ? 0.25 : 0.5); }
    const f = this.first ? 1 : 1 - Math.exp(-dt * (tt ? 9 : 8)); this.yaw += (y - this.yaw) * f; this.pit += (x - this.pit) * f; this.kick *= Math.exp(-dt * 9); this.roll = (this.roll || 0) + (clamp((p.vx * k) * -0.006, -0.02, 0.02) - (this.roll || 0)) * f; cam.rotation.set(clamp(this.pit + this.kick, -1.2, 1.2), this.yaw + (k < 0 ? PI : 0), this.roll); const fv = (tt ? 64 : 68) + (this.wide || 0) + (this.calm ? 0 : run * 0.5); if (Math.abs(cam.fov - fv) > 0.02) { cam.fov += (fv - cam.fov) * f; cam.updateProjectionMatrix(); } this.first = false;
  }
  look(pos, at, fov = 50) { const c = this.stage.camera; c.position.fromArray(pos); c.up.set(0, 1, 0); c.lookAt(at[0], at[1], at[2]); if (c.fov !== fov) { c.fov = fov; c.updateProjectionMatrix(); } this.first = true; }
  project(q) { const v = new THREE.Vector3(...q).project(this.stage.camera); return [(v.x + 1) / 2 * this.stage.w, (1 - v.y) / 2 * this.stage.h, v.z < 1]; }
  setBall(orange) { const o = this.ball; o.g.parent?.remove(o.g); o.g.traverse((m) => { m.geometry?.dispose(); m.material?.dispose(); }); this.ball = new Ball(this.stage.scene, this.sport, orange); }
  dispose() { this.people.dispose(); this.arm.dispose(); }
}
