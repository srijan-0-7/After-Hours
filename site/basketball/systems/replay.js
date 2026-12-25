// Ring buffer of real simulation states (30 Hz, about 14 s) and a player that only ever shows what was recorded.
import { HOOPS } from '../core/config.js';
const HZ = 30, CAP = HZ * 14, MAXP = 4, MAXB = 6, PF = 18; // x y z vx vy vz yaw pitch h reach eye stamina hl3 hr3
const mkFrame = () => ({ t: 0, np: 0, nb: 0, P: new Float32Array(PF * MAXP), M: Array.from({ length: MAXP }, () => ({ id: 0, team: 0, look: '', name: '', grounded: true, hand: 1, ball: -1, stance: false, stun: 0, k: '', v: '', at: 0, mv: null, mt: 0, md: 0, mdir: 0, st: '', sT: 0, sTT: 1 })), B: new Float32Array(MAXB * 7), BM: Array.from({ length: MAXB }, () => ({ id: 0, skin: '', st: '', owner: -1 })) });

export class Recorder {
  constructor() { this.f = Array.from({ length: CAP }, mkFrame); this.n = 0; this.ev = []; this.k = 0; }
  reset() { this.n = 0; this.ev.length = 0; this.k = 0; }
  push(players, balls, tick, events) {
    for (const e of events) if (e.type === 'release' || e.type === 'score' || e.type === 'rim' || e.type === 'board' || e.type === 'dunk' || e.type === 'bounce' || e.type === 'net') this.ev.push({ ...e, t: tick / 60 });
    while (this.ev.length && this.ev[0].t < tick / 60 - 15) this.ev.shift();
    if (this.k++ & 1) return; const f = this.f[this.n++ % CAP]; f.t = tick / 60; f.np = Math.min(MAXP, players.length); f.nb = Math.min(MAXB, balls.length);
    for (let i = 0; i < f.np; i++) {
      const p = players[i], o = i * PF, P = f.P, m = f.M[i]; P[o] = p.x; P[o + 1] = p.y; P[o + 2] = p.z; P[o + 3] = p.vx; P[o + 4] = p.vy; P[o + 5] = p.vz; P[o + 6] = p.yaw; P[o + 7] = p.pitch; P[o + 8] = p.h; P[o + 9] = p.reach; P[o + 10] = p.eye; P[o + 11] = p.stamina;
      for (let c = 0; c < 3; c++) { P[o + 12 + c] = p.hl[c]; P[o + 15 + c] = p.hr[c]; }
      m.id = p.id; m.team = p.team; m.look = p.look; m.name = p.name; m.grounded = p.grounded; m.hand = p.hand; m.ball = p.ball; m.stance = p.stance; m.stun = p.stun; m.k = p.anim.k; m.v = p.anim.v; m.at = p.anim.t; m.mv = p.move ? p.move.k : null; if (p.move) { m.mt = p.move.t; m.md = p.move.dur; m.mdir = p.move.dir; } m.st = p.shot ? p.shot.type : ''; if (p.shot) { m.sT = p.shot.t; m.sTT = p.shot.T; }
    }
    for (let i = 0; i < f.nb; i++) { const b = balls[i], o = i * 7; f.B[o] = b.p[0]; f.B[o + 1] = b.p[1]; f.B[o + 2] = b.p[2]; for (let c = 0; c < 4; c++) f.B[o + 3 + c] = b.q[c]; const m = f.BM[i]; m.id = b.id; m.skin = b.skin; m.st = b.st; m.owner = b.owner; }
  }
  /** Copy the part of the buffer around one made shot. */
  clip(score, title, extra = {}) {
    const from = Math.max(score.releaseTick / 60 - 1.9, score.tick / 60 - 11), to = score.tick / 60 + 1.3, fr = [];
    for (let i = Math.max(0, this.n - CAP); i < this.n; i++) { const f = this.f[i % CAP]; if (f.t >= from && f.t <= to) fr.push(copy(f)); }
    return fr.length < 8 ? null : { frames: fr, t0: fr[0].t, t1: fr[fr.length - 1].t, release: score.releaseTick / 60, score: { ...score }, title, ball: score.ball, player: score.player, hoop: score.hoop, events: this.ev.filter((e) => e.t >= from && e.t <= to), ...extra };
  }
}
const copy = (f) => ({ t: f.t, np: f.np, nb: f.nb, P: f.P.slice(0, f.np * PF), M: f.M.slice(0, f.np).map((m) => ({ ...m })), B: f.B.slice(0, f.nb * 7), BM: f.BM.slice(0, f.nb).map((m) => ({ ...m })) });
const lerp = (a, b, u) => a + (b - a) * u, ang = (a, b, u) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * u; };

export const CAMS = ['rim', 'sideline', 'behind', 'track', 'fp'];
export class Playback {
  constructor(clip, cam = 'rim') {
    this.c = clip; this.t = clip.t0; this.cam = cam; this.speed = 1; this.players = []; this.balls = []; this.i = 0; this.done = false; this.ei = 0; this.path = [];
    for (const f of clip.frames) { const i = f.BM.findIndex((b) => b.id === clip.ball); if (i >= 0 && f.t >= clip.release && f.t <= clip.score.tick / 60) this.path.push([f.B[i * 7], f.B[i * 7 + 1], f.B[i * 7 + 2]]); }
    this.pos = [0, 0, 0]; this.look = [0, 0, 0]; this.seek(0);
  }
  seek(u) { this.t = lerp(this.c.t0, this.c.t1, u); this.i = 0; this.ei = 0; this.done = false; this.first = true; this.pose(); }
  get u() { return (this.t - this.c.t0) / (this.c.t1 - this.c.t0); }
  /** 0.25x around the rim, normal speed elsewhere. */
  rate() { const s = this.c.score.tick / 60, near = this.t > s - 0.55 && this.t < s + 0.35; return this.cam === 'track' ? (this.t > this.c.release - 0.3 && this.t < s + 0.4 ? 0.35 : 0.8) : near && this.cam !== 'fp' ? 0.25 : this.cam === 'rim' && this.t > this.c.release ? 0.6 : 1; }
  update(dt) { const r = this.rate() * this.speed; this.shown = r; this.t += dt * r; if (this.t >= this.c.t1) { this.t = this.c.t1; this.done = true; } this.pose(); const out = []; while (this.ei < this.c.events.length && this.c.events[this.ei].t <= this.t) out.push(this.c.events[this.ei++]); return out; }
  pose() {
    const F = this.c.frames; while (this.i < F.length - 2 && F[this.i + 1].t < this.t) this.i++; const a = F[this.i], b = F[Math.min(F.length - 1, this.i + 1)], u = b.t > a.t ? Math.min(1, Math.max(0, (this.t - a.t) / (b.t - a.t))) : 0;
    this.players.length = a.np; for (let i = 0; i < a.np; i++) {
      const p = this.players[i] || (this.players[i] = { hl: [0, 0, 0], hr: [0, 0, 0], anim: { k: '', t: 0, v: '' }, _s: { type: '', t: 0, T: 1, win: 0.05, dist: 0, contest: 0 }, _m: { k: '', t: 0, dur: 1, dir: 0 } }), o = i * PF, A = a.P, B = i < b.np ? b.P : a.P, m = a.M[i];
      p.x = lerp(A[o], B[o], u); p.y = lerp(A[o + 1], B[o + 1], u); p.z = lerp(A[o + 2], B[o + 2], u); p.vx = A[o + 3]; p.vy = A[o + 4]; p.vz = A[o + 5]; p.yaw = ang(A[o + 6], B[o + 6], u); p.pitch = lerp(A[o + 7], B[o + 7], u); p.h = A[o + 8]; p.reach = A[o + 9]; p.eye = lerp(A[o + 10], B[o + 10], u); p.stamina = A[o + 11];
      for (let c = 0; c < 3; c++) { p.hl[c] = lerp(A[o + 12 + c], B[o + 12 + c], u); p.hr[c] = lerp(A[o + 15 + c], B[o + 15 + c], u); }
      p.id = m.id; p.team = m.team; p.look = m.look; p.name = m.name; p.grounded = m.grounded; p.hand = m.hand; p.ball = m.ball; p.stance = m.stance; p.stun = m.stun; p.anim.k = m.k; p.anim.v = m.v; p.anim.t = m.at + (this.t - a.t); if (m.mv) { p._m.k = m.mv; p._m.t = m.mt; p._m.dur = m.md; p._m.dir = m.mdir; p.move = p._m; } else p.move = null; if (m.st) { p._s.type = m.st; p._s.t = m.sT; p._s.T = m.sTT; p.shot = p._s; } else p.shot = null;
    }
    this.balls.length = a.nb; for (let i = 0; i < a.nb; i++) { const q = this.balls[i] || (this.balls[i] = { p: [0, 0, 0], q: [0, 0, 0, 1], v: [0, 0, 0] }), o = i * 7, B = i < b.nb ? b.B : a.B; for (let c = 0; c < 3; c++) q.p[c] = lerp(a.B[o + c], B[o + c], u); let d = 0; for (let c = 3; c < 7; c++) d += a.B[o + c] * B[o + c]; let l = 0; for (let c = 0; c < 4; c++) { q.q[c] = lerp(a.B[o + 3 + c], B[o + 3 + c] * (d < 0 ? -1 : 1), u); l += q.q[c] ** 2; } l = 1 / Math.sqrt(l || 1); for (let c = 0; c < 4; c++) q.q[c] *= l; q.id = a.BM[i].id; q.skin = a.BM[i].skin; q.st = a.BM[i].st; q.owner = a.BM[i].owner; }
  }
  camera(cam, dt) {
    const h = HOOPS[this.c.hoop], b = this.balls.find((q) => q.id === this.c.ball), me = this.players.find((p) => p.id === this.c.player), B = b ? b.p : [0, 3, h.z], f = h.face; let P, L, fov = 50;
    if (this.cam === 'fp' && me) { const s = Math.sin(me.yaw), c = Math.cos(me.yaw); cam.position.set(me.x + s * 0.1, me.y + me.eye, me.z + c * 0.1); cam.rotation.set(me.pitch, me.yaw, 0); if (cam.fov !== 78) { cam.fov = 78; cam.updateProjectionMatrix(); } return; }
    if (this.cam === 'rim') { P = [2.05, 3.5, h.z + f * 1.75]; L = [lerp(-0.1, B[0], 0.1), lerp(2.95, Math.min(5, B[1]), 0.12), lerp(h.z, B[2], 0.05)]; fov = 58; }
    else if (this.cam === 'behind') { P = [0.7, 4.35, h.board - f * 1.1]; L = [B[0] * 0.6, B[1] * 0.7 + 0.5, lerp(h.z, B[2], 0.7)]; fov = 62; }
    else if (this.cam === 'track') { P = [B[0] + 2.3, Math.max(1.2, B[1] - 0.35), B[2] + f * 1.9]; L = B; fov = 46; }
    else { P = [10.2, 3.6, h.z + f * 6.5]; L = [B[0] * 0.5, 1.4 + B[1] * 0.25, lerp(h.z + f * 3, B[2], 0.6)]; fov = 44; }
    const k = this.first ? 1 : 1 - Math.exp(-dt * (this.cam === 'track' ? 9 : 6)); this.first = false; for (let i = 0; i < 3; i++) { this.pos[i] += (P[i] - this.pos[i]) * k; this.look[i] += (L[i] - this.look[i]) * k; }
    cam.position.set(...this.pos); cam.lookAt(...this.look); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
  }
}
