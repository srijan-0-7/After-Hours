// Deformable net: position-based Verlet mesh. Visual only. It reads balls and never writes to them.
import { BALL, HOOP, HOOPS } from '../core/config.js';
const N = 12, ROWS = 7; // strands around the ring, rows down (row 0 is pinned to the rim)

export class NetSim {
  constructor(hoop = 0) {
    this.h = HOOPS[hoop]; const n = N * ROWS;
    this.nodes = new Float32Array(n * 3); this.prev = new Float32Array(n * 3); this.home = new Float32Array(n * 3);
    const L = [], len = [];
    for (let r = 0; r < ROWS; r++) for (let i = 0; i < N; i++) {
      const u = r / (ROWS - 1), rad = HOOP.RC * (1 - 0.42 * Math.pow(u, 0.75)), a = (i + (r & 1) * 0.5) / N * Math.PI * 2, k = (r * N + i) * 3;
      this.home[k] = this.h.x + Math.cos(a) * rad; this.home[k + 1] = HOOP.Y - 0.012 - u * HOOP.NET_H; this.home[k + 2] = this.h.z + Math.sin(a) * rad;
      if (r) { // diamond links to the row above
        const o = r & 1 ? [0, 1] : [0, N - 1];
        for (const d of o) L.push((r - 1) * N + (i + d) % N, r * N + i);
      }
    }
    this.nodes.set(this.home); this.prev.set(this.home); this.links = new Uint16Array(L);
    for (let k = 0; k < L.length; k += 2) { const a = L[k] * 3, b = L[k + 1] * 3, H = this.home; len.push(Math.hypot(H[a] - H[b], H[a + 1] - H[b + 1], H[a + 2] - H[b + 2]) * 1.02); }
    this.len = new Float32Array(len); this.acc = 0; this.energy = 0;
  }
  step(dt, balls = []) {
    this.acc = Math.min(this.acc + dt, 0.05);
    while (this.acc >= 1 / 120) { this.acc -= 1 / 120; this.sub(1 / 120, balls); }
  }
  sub(dt, balls) {
    const P = this.nodes, Q = this.prev, H = this.home, h = this.h; let hit = null;
    for (const b of balls) if (Math.abs(b.p[1] - (h.y - 0.25)) < 0.55 && Math.hypot(b.p[0] - h.x, b.p[2] - h.z) < 0.5) hit = b;
    if (!hit && this.energy < 1e-7) return; // asleep
    let en = 0;
    for (let k = N * 3; k < P.length; k += 3) for (let c = 0; c < 3; c++) {
      const x = P[k + c], v = (x - Q[k + c]) * 0.982; en += v * v; Q[k + c] = x;
      P[k + c] = x + v - (c === 1 ? 9.81 * dt * dt : 0) + (H[k + c] - x) * (c === 1 ? 0.004 : 0.012); // weak shape memory
    }
    this.energy = hit ? 1 : en;
    const R = BALL.R + 0.012;
    for (let it = 0; it < 5; it++) {
      for (let l = 0, j = 0; l < this.links.length; l += 2, j++) {
        const a = this.links[l] * 3, b = this.links[l + 1] * 3, dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], d = Math.hypot(dx, dy, dz) || 1e-6;
        const s = d > this.len[j] ? 1 : 0.12, f = (d - this.len[j]) / d * s, pin = a < N * 3; // rope: strong in tension, weak in compression
        const wa = pin ? 0 : 0.5, wb = pin ? 1 : 0.5;
        P[a] += dx * f * wa; P[a + 1] += dy * f * wa; P[a + 2] += dz * f * wa; P[b] -= dx * f * wb; P[b + 1] -= dy * f * wb; P[b + 2] -= dz * f * wb;
      }
      if (hit) for (let k = N * 3; k < P.length; k += 3) {
        const dx = P[k] - hit.p[0], dy = P[k + 1] - hit.p[1], dz = P[k + 2] - hit.p[2], d = Math.hypot(dx, dy, dz);
        if (d < R && d > 1e-6) { const f = (R - d) / d; P[k] += dx * f; P[k + 1] += dy * f * 0.6; P[k + 2] += dz * f; }
      }
    }
  }
}
