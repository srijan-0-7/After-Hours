// The hall: floor, stands, walls with real window openings, steel roof, exterior campus. Static geometry is merged per material.
import { lin, rng, makeTiles, makeFloor, FLOOR } from './textures.js';
const THREE = globalThis.THREE;

export const HALL = { X: 21.8, Z: 25, EAVE: 11.7, RIDGE: 14.6, PX: FLOOR.X, PZ: FLOOR.Z, BAY: 6.25, ROW_D: 0.8, ROW_H: 0.42, PAD_H: 0.75 };

/* ---------- merged box builder ---------- */
export class Builder {
  constructor(uvScale = 0.5) { this.s = uvScale; this.p = []; this.n = []; this.u = []; this.c = []; this.i = []; this.col = new THREE.Color(); }
  quad(a, b, c, d, n, uv, hex, shade) {
    const k = this.p.length / 3, col = lin(hex, 1, this.col), v = [a, b, c, d];
    for (let j = 0; j < 4; j++) { const q = v[j], m = shade ? shade(q[0], q[1], q[2], n) : 1; this.p.push(q[0], q[1], q[2]); this.n.push(n[0], n[1], n[2]); this.u.push(uv[j][0], uv[j][1]); this.c.push(col.r * m, col.g * m, col.b * m); }
    this.i.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  /** Axis aligned box between two corners. ao = brightness at the bottom, top = at the top. */
  box(x0, y0, z0, x1, y1, z1, hex, { ao = 1, top = 1, shade = null, skip = '' } = {}) {
    if (x0 > x1) [x0, x1] = [x1, x0]; if (y0 > y1) [y0, y1] = [y1, y0]; if (z0 > z1) [z0, z1] = [z1, z0];
    const s = this.s, f = shade || ((x, y) => (y1 - y0 < 1e-6 ? top : ao + (top - ao) * (y - y0) / (y1 - y0)));
    const X = (z, y) => [z * s, y * s];
    if (!skip.includes('R')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], [X(z1, y0), X(z0, y0), X(z0, y1), X(z1, y1)], hex, f);
    if (!skip.includes('L')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], [X(z0, y0), X(z1, y0), X(z1, y1), X(z0, y1)], hex, f);
    if (!skip.includes('T')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], [X(x0, z1), X(x1, z1), X(x1, z0), X(x0, z0)], hex, f);
    if (!skip.includes('B')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], [X(x0, z0), X(x1, z0), X(x1, z1), X(x0, z1)], hex, f);
    if (!skip.includes('F')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], [X(x0, y0), X(x1, y0), X(x1, y1), X(x0, y1)], hex, f);
    if (!skip.includes('K')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], [X(x1, y0), X(x0, y0), X(x0, y1), X(x1, y1)], hex, f);
  }
  /** Box running from a to b with cross-section w (sideways) x h (up). */
  beam(a, b, w, h, hex, shade = null) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length(); d.normalize();
    const up = Math.abs(d.y) > 0.99 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0), r = d.clone().cross(up).normalize(), t = r.clone().cross(d).normalize();
    const P = (l, i, j) => { const q = A.clone().addScaledVector(d, l).addScaledVector(r, i * w / 2).addScaledVector(t, j * h / 2); return [q.x, q.y, q.z]; }, s = this.s;
    const face = (i0, j0, i1, j1, n) => this.quad(P(0, i1, j1), P(0, i0, j0), P(len, i0, j0), P(len, i1, j1), [n.x, n.y, n.z], [[0, 0], [w * s, 0], [w * s, len * s], [0, len * s]], hex, shade);
    face(1, -1, 1, 1, r); face(-1, 1, -1, -1, r.clone().negate()); face(1, 1, -1, 1, t); face(-1, -1, 1, -1, t.clone().negate());
    const cap = (l, n, f) => { const q = [P(l, -1, -1), P(l, 1, -1), P(l, 1, 1), P(l, -1, 1)]; if (f) q.reverse(); this.quad(q[0], q[1], q[2], q[3], [n.x, n.y, n.z], [[0, 0], [w * s, 0], [w * s, h * s], [0, h * s]], hex, shade); };
    cap(0, d.clone().negate(), false); cap(len, d, true);
  }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setIndex(this.i); g.computeBoundingSphere(); this.p = this.n = this.u = this.c = this.i = null; return g;
  }
}
/** Collects unit-box transforms for one InstancedMesh. */
export class Boxes {
  constructor() { this.m = []; this.c = []; }
  add(a, b, w, h, hex) {
    const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), len = d.length(); const z = d.clone().normalize();
    const up = Math.abs(z.y) > 0.99 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), x = up.clone().cross(z).normalize(), y = z.clone().cross(x);
    this.m.push(new THREE.Matrix4().makeBasis(x.multiplyScalar(w), y.multiplyScalar(h), z.multiplyScalar(len)).setPosition(A.addScaledVector(d, 0.5))); this.c.push(lin(hex)); return this;
  }
  mesh(mat) { const g = new THREE.BoxGeometry(1, 1, 1), q = new THREE.InstancedMesh(g, mat, this.m.length); this.m.forEach((m, i) => { q.setMatrixAt(i, m); q.setColorAt(i, this.c[i]); }); q.frustumCulled = false; return q; }
}

const C = { slate: 0x59636b, column: 0x7a7d7c, plaster: 0xa39a74, plasterHi: 0xc9bd98, brick: 0xa8543f, tier: 0x5d7486, tierEdge: 0x8b98a0, bench: 0x3c6484, step: 0x9a9b94, rail: 0xb4b8b6, pad: 0x23508c, steel: 0x565d64, deck: 0x4b5157, frame: 0x3d464e, door: 0x6b4a2c };

export class Arena {
  constructor(scene, q) {
    this.scene = scene; this.group = new THREE.Group(); scene.add(this.group);
    this.tiles = makeTiles(q.aniso); this.seats = []; this.windows = [];
    this.interior = {}; // material name -> material, tinted per time of day
    const B = this.B = { concrete: new Builder(0.5), plaster: new Builder(0.4), brick: new Builder(0.62), wood: new Builder(0.8), metal: new Builder(0.7), deck: new Builder(0.5), pad: new Builder(0.5) };
    this.buildStands(); this.buildWalls(); this.buildRoof();
    for (const k in B) {
      const mat = this.interior[k] = new THREE.MeshLambertMaterial({ map: this.tiles[k], vertexColors: true });
      const m = new THREE.Mesh(B[k].build(), mat); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'arena-' + k; this.group.add(m);
    }
    this.B = null;
    this.buildTruss(); this.buildFloods(); this.buildFloor(q); this.buildExterior();
  }

  /* side: 0 = -x, 1 = +x, 2 = -z, 3 = +z. (u along the wall, d outwards from the pad line) -> world box */
  put(b, side, u0, u1, d0, d1, y0, y1, hex, o) {
    const bx = side < 2, s = side % 2 ? 1 : -1, base = bx ? HALL.PX : HALL.PZ, a = s * (base + d0), c = s * (base + d1);
    if (bx) b.box(a, y0, u0, c, y1, u1, hex, o); else b.box(u0, y0, a, u1, y1, c, hex, o);
  }
  buildStands() {
    const { ROW_D, ROW_H, PAD_H } = HALL, B = this.B, r = rng(77);
    const stand = (side, half, rows, aisles, aw = 1.3) => {
      const segs = []; let u = -half; for (const a of aisles) { segs.push([u, a - aw / 2]); u = a + aw / 2; } segs.push([u, half]);
      const s = side % 2 ? 1 : -1, bx = side < 2, base = bx ? HALL.PX : HALL.PZ;
      const dOf = bx ? (x) => Math.abs(x) - base : (x, y, z) => Math.abs(z) - base;
      for (let i = 0; i < rows; i++) {
        const h = PAD_H + i * ROW_H, d0 = i * ROW_D, d1 = d0 + ROW_D;
        // tread dark at its back, riser dark at its foot
        const shade = (x, y, z, n) => { const d = dOf(x, y, z); if (n[1] > 0) return d > d0 + 0.4 ? 0.5 : 1; return y > h - 0.01 ? 0.95 : 0.72; };
        for (const [a, b] of segs) {
          this.put(B.concrete, side, a, b, d0, d1, i ? h - ROW_H - 0.05 : 0, h, C.tier, { shade, skip: 'B' });
          this.put(B.concrete, side, a, b, d0 - 0.015, d0 + 0.07, h - 0.05, h + 0.012, C.tierEdge, { skip: 'B' });
          if (i) { this.put(B.concrete, side, a, a + 0.06, d0, d1, 0, h, C.tier, { ao: 0.45, skip: 'B' }); this.put(B.concrete, side, b - 0.06, b, d0, d1, 0, h, C.tier, { ao: 0.45, skip: 'B' }); }
          const tone = r() < 0.5 ? C.bench : 0x355a78;
          this.put(B.wood, side, a + 0.08, b - 0.08, d0 + 0.36, d0 + 0.7, h + 0.36, h + 0.43, tone, { ao: 0.6 });
          for (let x = a + 0.5; x < b - 0.2; x += 2.4) this.put(B.metal, side, x, x + 0.08, d0 + 0.42, d0 + 0.64, h, h + 0.36, 0x39424a, { ao: 0.5, skip: 'BT' });
          for (let x = a + 0.45; x < b - 0.3; x += 0.62) { const w = s * (base + d0 + 0.53), px = x + (r() - 0.5) * 0.14; this.seats.push(bx ? [w, h + 0.43, px, -s * Math.PI / 2] : [px, h + 0.43, w, s < 0 ? 0 : Math.PI]); }
        }
        for (const a of aisles) for (let k = 0; k < 2; k++) this.put(B.concrete, side, a - aw / 2, a + aw / 2, d0 + k * ROW_D / 2, d1, i ? h - ROW_H : 0, h - ROW_H / 2 + k * ROW_H / 2, k ? 0xa6a79f : C.step, { shade: (x, y, z, n) => (n[1] > 0 ? 1 : y > h - 0.25 ? 0.9 : 0.55), skip: 'B' });
        // stepped handrails either side of each aisle
        for (const a of aisles) for (const e of [-1, 1]) {
          const x = a + e * (aw / 2 + 0.04), top = h + 0.92;
          this.put(B.metal, side, x - 0.035, x + 0.035, d0 + 0.05, d0 + 0.12, h, top, C.rail, { ao: 0.6 });
          this.put(B.metal, side, x - 0.035, x + 0.035, d0 + 0.05, d0 + ROW_D + 0.12, top - 0.07, top, C.rail);
          this.put(B.metal, side, x - 0.035, x + 0.035, d0 + ROW_D + 0.05, d0 + ROW_D + 0.12, top - 0.07, top + ROW_H, C.rail);
        }
      }
      const D = rows * ROW_D, topH = PAD_H + (rows - 1) * ROW_H;
      // padded front, floor steps in the aisle mouths
      for (const [a, b] of segs) this.put(B.pad, side, a, b, -0.1, 0, 0, PAD_H - 0.06, C.pad, { ao: 0.55, skip: 'B' });
      for (const a of aisles) for (let k = 0; k < 2; k++) this.put(B.concrete, side, a - aw / 2, a + aw / 2, -0.7 + k * 0.35, 0, 0, 0.25 + k * 0.25, C.step, { ao: 0.6, skip: 'B' });
      // concourse behind the last row with a railing
      const wall = (bx ? HALL.X : HALL.Z) - base;
      if (bx) this.put(B.concrete, side, -half, half, D, wall, 0, topH, C.tier, { ao: 0.5, skip: 'B' });
      const ry = topH, rd = D + 0.05;
      for (let x = -half; x <= half + 0.01; x += half / Math.round(half / 1.5)) this.put(B.metal, side, x - 0.03, x + 0.03, rd, rd + 0.06, ry, ry + 1.0, C.rail);
      this.put(B.metal, side, -half, half, rd, rd + 0.06, ry + 0.94, ry + 1.0, C.rail); this.put(B.metal, side, -half, half, rd, rd + 0.06, ry + 0.48, ry + 0.52, C.rail);
      if (!bx) this.put(B.concrete, side, -half, half, D, D + 0.12, 0, topH, C.tier, { ao: 0.5 });
      // end rails of the block
      for (const e of [-half, half]) for (let i = 0; i < rows; i++) { const h = PAD_H + i * ROW_H; this.put(B.metal, side, e - 0.03, e + 0.03, i * ROW_D, i * ROW_D + 0.06, h, h + 0.9, C.rail); this.put(B.metal, side, e - 0.03, e + 0.03, i * ROW_D, (i + 1) * ROW_D + 0.06, h + 0.84, h + 0.9, C.rail); this.put(B.metal, side, e - 0.03, e + 0.03, (i + 1) * ROW_D, (i + 1) * ROW_D + 0.06, h + 0.84, h + 0.9 + ROW_H, C.rail); }
    };
    stand(0, 20.6, 10, [-12.2, 0, 12.2]); stand(1, 20.6, 10, [-12.2, 0, 12.2]);
    stand(2, 9, 6, [-4.4, 4.4]); stand(3, 9, 6, [-4.4, 4.4]);
  }

  buildWalls() {
    const B = this.B, { X, Z, EAVE, RIDGE } = HALL, T = 0.45;
    const bx = (side, b, u0, u1, y0, y1, d0, d1, hex, o) => { // d = inwards from the wall face
      const s = side % 2 ? 1 : -1;
      if (side < 2) b.box(s * (X - d0), y0, u0, s * (X - d1), y1, u1, hex, o); else b.box(u0, y0, s * (Z - d0), u1, y1, s * (Z - d1), hex, o);
    };
    const bay = (side, u0, u1, opens, lowMat, lowHex, lowTop) => {
      const pier = 0.42, a = u0 + pier, b = u1 - pier;
      const solid = (p, q, y0, y1) => {
        if (y1 - y0 < 0.01) return; const cut = lowTop > y0 && lowTop < y1 ? lowTop : y1;
        const low = y0 < lowTop;
        bx(side, low ? B[lowMat] : B.plaster, p, q, y0, cut, -T, 0, low ? lowHex : C.plaster, { ao: y0 < 0.1 ? 0.6 : 0.86, top: cut > 10 ? 0.8 : 1 });
        if (cut < y1) bx(side, B.plaster, p, q, cut, y1, -T, 0, C.plaster, { ao: 0.86, top: 0.95 });
      };
      if (!opens.length) solid(u0, u1, 0, EAVE); else { solid(u0, a, 0, EAVE); solid(b, u1, 0, EAVE); let y = 0; for (const [y0, y1] of opens) { solid(a, b, y, y0); y = y1; } solid(a, b, y, EAVE); }
      for (const [y0, y1, mull = 4, bars = 0] of opens) {
        const f = 0.07; bx(side, B.metal, a, b, y0, y0 + f, -0.26, -0.08, C.frame); bx(side, B.metal, a, b, y1 - f, y1, -0.26, -0.08, C.frame);
        for (let i = 0; i <= mull; i++) { const u = a + (b - a) * i / mull; bx(side, B.metal, u - f / 2, u + f / 2, y0, y1, -0.26, -0.08, C.frame); }
        for (let i = 1; i <= bars; i++) { const y = y0 + (y1 - y0) * i / (bars + 1); bx(side, B.metal, a, b, y - 0.03, y + 0.03, -0.24, -0.1, C.frame); }
        bx(side, B.concrete, a - 0.12, b + 0.12, y0 - 0.14, y0, -0.05, 0.2, 0xa8a593); // sill
        this.windows.push({ side, u0: a, u1: b, y0, y1, mull });
      }
      if (opens.length > 1) bx(side, B.concrete, u0, u1, opens[1][0] - 0.62, opens[1][0] - 0.2, 0, 0.16, 0x6f7473, { ao: 0.75 });
    };
    for (const side of [0, 1]) {
      for (let i = 0; i < 8; i++) bay(side, -25 + i * 6.25, -18.75 + i * 6.25, [[5.35, 7.95, 3], [8.85, 10.95, 4]], 'plaster', C.plaster, 0);
      for (let i = 0; i <= 8; i++) { const u = Math.max(-24.7, Math.min(24.7, -25 + i * 6.25)); bx(side, B.concrete, u - 0.32, u + 0.32, 0, EAVE, 0, 0.62, C.column, { ao: 0.7, top: 0.8 }); }
      bx(side, B.concrete, -25, 25, EAVE - 0.45, EAVE, 0, 0.5, C.slate, { ao: 0.8, top: 0.7 });
    }
    const w = 43.6 / 5, edges = [0, 1, 2, 3, 4, 5].map((i) => -21.8 + i * w), cl = [8.85, 10.95, 6], tall = [3.6, 7.6, 3];
    for (const side of [2, 3]) {
      for (let i = 0; i < 5; i++) {
        const n = side === 2, opens = n && (i === 0 || i > 2) ? [tall, cl] : [cl];
        bay(side, edges[i], edges[i + 1], opens, 'brick', C.brick, n ? 2.9 : i === 2 ? 8.2 : 4.4);
      }
      for (let i = 0; i <= 5; i++) { const u = Math.max(-21.4, Math.min(21.4, edges[i])); bx(side, B.concrete, u - 0.36, u + 0.36, 0, EAVE, 0, 0.55, C.column, { ao: 0.7, top: 0.8 }); }
      bx(side, B.concrete, -X, X, 2.85, 3.05, 0, 0.12, 0x8d8b80);
      for (const e of [-1, 1]) { // entrances: doors, frame, pads and exit sign
        const c = e * 10.75, h = 2.5;
        bx(side, B.metal, c - 1.25, c + 1.25, 0, h + 0.12, 0, 0.1, 0x2a2f35);
        for (const k of [-1, 1]) { const a = c + (k < 0 ? -1.12 : 0.03), b = c + (k < 0 ? -0.03 : 1.12); bx(side, B.wood, a, b, 0.02, h, 0.08, 0.16, C.door, { ao: 0.75 }); bx(side, B.metal, a + 0.22, b - 0.22, 1.35, 2.2, 0.15, 0.18, 0x20262c); bx(side, B.metal, k < 0 ? b - 0.12 : a + 0.04, k < 0 ? b - 0.04 : a + 0.12, 0.95, 1.25, 0.16, 0.22, 0xc8c4b4); }
        for (let u = 13.6; u < 21; u += 1.2) bx(side, B.pad, e * u, e * (u + 1.16), 0.15, 1.9, 0, 0.12, C.pad, { ao: 0.65 });
      }
      bx(side, B.deck, -X, X, EAVE, RIDGE + 0.3, -T, 0, C.deck, { top: 0.6 });
    }
  }

  buildRoof() {
    const { X, Z, EAVE, RIDGE } = HALL, B = this.B.deck, y0 = EAVE + 0.35;
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { // voxel-stepped roof deck
      const a = X * i / 6, b = X * (i + 1) / 6 + (i === 5 ? 0.6 : 0), y = RIDGE - (RIDGE - y0) * (i / 6);
      B.box(s * a, y - 0.4, -Z - 0.6, s * b, y + 0.25, Z + 0.6, C.deck, { ao: 0.8 });
    }
    this.B.concrete.box(-X - 0.6, EAVE - 0.05, -Z - 0.5, -X, y0 + 0.4, Z + 0.5, C.slate); this.B.concrete.box(X, EAVE - 0.05, -Z - 0.5, X + 0.6, y0 + 0.4, Z + 0.5, C.slate);
  }
  buildTruss() {
    const { X, Z } = HALL, b = new Boxes(), yb = 11.15, st = C.steel, dk = 0x474e55;
    const topY = (x) => 14.05 - 2.05 * Math.abs(x) / X;
    for (let k = 1; k < 8; k++) { // transverse trusses, two planes each
      const z = -Z + k * HALL.BAY, n = 18;
      for (const o of [-0.3, 0.3]) {
        b.add([-X, yb, z + o], [X, yb, z + o], 0.18, 0.24, st); b.add([-X, topY(X), z + o], [0, topY(0), z + o], 0.18, 0.22, st); b.add([0, topY(0), z + o], [X, topY(X), z + o], 0.18, 0.22, st);
        for (let i = 0; i <= n; i++) { const x = -X + 2 * X * i / n; if (i && i < n) b.add([x, yb, z + o], [x, topY(x), z + o], 0.13, 0.13, dk); if (i < n) { const x2 = -X + 2 * X * (i + 1) / n; if (i % 2) b.add([x, topY(x), z + o], [x2, yb, z + o], 0.13, 0.13, dk); else b.add([x, yb, z + o], [x2, topY(x2), z + o], 0.13, 0.13, dk); } }
      }
      for (let i = 0; i < n * 2; i++) { const x = -X + X * i / n; b.add([x, yb, z - 0.3], [x + X / n, yb, z + 0.3], 0.05, 0.05, dk); }
    }
    for (const x of [-13.5, -6.2, 6.2, 13.5]) { // longitudinal trusses carry the lights
      const n = 32, y0 = yb - 0.12, y1 = yb + 1.05;
      for (const o of [-0.28, 0.28]) { b.add([x + o, y0, -Z], [x + o, y0, Z], 0.14, 0.16, st); b.add([x + o, y1, -Z], [x + o, y1, Z], 0.14, 0.16, st); for (let i = 0; i < n; i++) { const z = -Z + 2 * Z * i / n, z2 = z + 2 * Z / n; b.add([x + o, i % 2 ? y1 : y0, z], [x + o, i % 2 ? y0 : y1, z2], 0.1, 0.1, dk); } }
    }
    for (let i = 0; i < 13; i++) { const x = -X + 1 + i * (2 * X - 2) / 12; b.add([x, topY(x) + 0.14, -Z], [x, topY(x) + 0.14, Z], 0.14, 0.2, dk); }
    // folded practice hoops slung from the trusses
    for (const s of [-1, 1]) for (const z of [-9.4, 9.4]) {
      const x = s * 15.2, bl = 0x24272c; for (const o of [-0.8, 0.8]) { b.add([x, 11, z + o], [x - s * 2.6, 9.1, z + o * 0.8], 0.09, 0.09, bl); b.add([x - s * 3.4, 11, z + o], [x - s * 2.6, 9.1, z + o * 0.8], 0.07, 0.07, bl); b.add([x, 10.3, z + o], [x - s * 3, 10.3, z + o * 0.8], 0.06, 0.06, bl); }
      b.add([x - s * 2.6, 9.1, z - 0.9], [x - s * 2.6, 9.1, z + 0.9], 0.08, 0.08, bl); b.add([x - s * 1.5, 9.55, z - 0.9], [x - s * 3.3, 9.05, z - 0.9], 0.06, 0.08, bl); b.add([x - s * 1.5, 9.55, z + 0.9], [x - s * 3.3, 9.05, z + 0.9], 0.06, 0.08, bl); b.add([x - s * 3.3, 9.05, z - 0.9], [x - s * 3.3, 9.05, z + 0.9], 0.06, 0.08, bl); b.add([x - s * 3.4, 8.95, z - 0.22], [x - s * 3.4, 8.95, z + 0.22], 0.44, 0.03, 0xb8431f);
    }
    this.interior.truss = new THREE.MeshLambertMaterial({ map: this.tiles.metal });
    const m = this.truss = b.mesh(this.interior.truss); m.receiveShadow = false; m.castShadow = false; m.name = 'truss'; this.group.add(m);
  }

  buildFloods() {
    const N = 26, g = new THREE.BoxGeometry(0.72, 0.07, 1.02), body = new THREE.BoxGeometry(0.86, 0.22, 1.16);
    this.floodMat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }); this.floodBody = new THREE.MeshLambertMaterial({ color: lin(0x23272c) });
    this.flood = new THREE.InstancedMesh(g, this.floodMat, N * 2); this.floodBox = new THREE.InstancedMesh(body, this.floodBody, N * 2);
    const m = new THREE.Matrix4(); this.floodPos = [];
    for (let i = 0; i < N; i++) for (let s = 0; s < 2; s++) { const x = s ? 6.2 : -6.2, z = -21.5 + i * 43 / (N - 1), k = i * 2 + s; m.makeTranslation(x, 10.68, z); this.flood.setMatrixAt(k, m); m.makeTranslation(x, 10.81, z); this.floodBox.setMatrixAt(k, m); this.flood.setColorAt(k, new THREE.Color(1, 1, 1)); this.floodPos.push([x, z, i]); }
    this.flood.frustumCulled = this.floodBox.frustumCulled = false; this.flood.name = 'floods'; this.group.add(this.flood, this.floodBox);
  }
  /** every = light one fixture in n; col/k = emitted radiance. */
  setFloods(hex, k, every, dim) { const c = new THREE.Color(); this.floodPos.forEach(([, , i], j) => { lin(hex, i % every === (every >> 1) ? k : dim, c); this.flood.setColorAt(j, c); }); this.flood.instanceColor.needsUpdate = true; }

  buildFloor(q) {
    this.mirrorU = { tMirror: { value: null }, uMirrorM: { value: new THREE.Matrix4() }, uReflect: { value: 0.4 }, uMirrorTexel: { value: new THREE.Vector2(1 / 512, 1 / 512) } };
    const g = new THREE.BufferGeometry(), { X, Z } = FLOOR;
    g.setAttribute('position', new THREE.Float32BufferAttribute([-X, 0, Z, X, 0, Z, X, 0, -Z, -X, 0, -Z], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const mat = this.floorMat = new THREE.MeshStandardMaterial({ roughness: 0.68, metalness: 0 });
    mat.defines = { ...mat.defines };
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.mirrorU);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform mat4 uMirrorM; varying vec4 vMir; varying vec3 vWP;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wp0 = modelMatrix * vec4(transformed,1.0); vWP = wp0.xyz; vMir = uMirrorM * wp0;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D tMirror; uniform float uReflect; uniform vec2 uMirrorTexel; varying vec4 vMir; varying vec3 vWP;')
        .replace('#include <roughnessmap_fragment>', 'float lum = dot(diffuseColor.rgb, vec3(.33)); float roughnessFactor = roughness + smoothstep(.25,.7,lum)*.25;')
        .replace('#include <tonemapping_fragment>', `
        #ifdef USE_MIRROR
          vec3 vd = normalize(cameraPosition - vWP); float fr = 0.022 + 0.98*pow(1.0 - clamp(vd.y,0.,1.), 4.0);
          vec2 mu = vMir.xy / vMir.w; vec2 h = fract(sin(vec2(dot(floor(vWP.xz*28.),vec2(12.99,78.2)),dot(floor(vWP.xz*28.),vec2(39.3,11.1))))*43758.5)-.5;
          mu += h * uMirrorTexel * 2.0; vec3 rf = vec3(0.); float ws = 0.;
          for (int i=-3;i<=3;i++) { float w = 1.0 - abs(float(i))*.22; vec3 c = textureLod(tMirror, mu + vec2(float(i&1)*1.5, float(i)*5.0)*uMirrorTexel, 2.2).rgb; rf += min(c, vec3(2.0))*w; ws += w; }
          gl_FragColor.rgb += rf/ws * fr * uReflect * (1.0 - smoothstep(.25,.7,lum)*.5);
        #endif
        #include <tonemapping_fragment>`);
    };
    const m = this.floor = new THREE.Mesh(g, mat); m.receiveShadow = true; m.name = 'floor'; m.layers.set(1); this.group.add(m);
    const b = new Builder(0.5); b.quad([-HALL.X, -0.02, HALL.Z], [HALL.X, -0.02, HALL.Z], [HALL.X, -0.02, -HALL.Z], [-HALL.X, -0.02, -HALL.Z], [0, 1, 0], [[0, 0], [21, 0], [21, 25], [0, 25]], 0x33495a);
    this.interior.outer = new THREE.MeshLambertMaterial({ map: this.tiles.concrete, vertexColors: true });
    const o = new THREE.Mesh(b.build(), this.interior.outer); o.receiveShadow = true; o.layers.set(1); this.group.add(o);
    this.setFloorQuality(q);
  }
  setFloorQuality(q) {
    if (this.floorPpm !== q.ppm) { if (this.floorMat.map) this.floorMat.map.dispose(); this.floorMat.map = makeFloor(q.ppm, q.aniso); this.floorPpm = q.ppm; }
    if (q.mirror) this.floorMat.defines.USE_MIRROR = 1; else delete this.floorMat.defines.USE_MIRROR;
    this.floorMat.needsUpdate = true;
  }

  /* ---------- campus outside the glass: unlit, tinted per time ---------- */
  buildExterior() {
    const wall = new Builder(0.3), win = new Builder(1), green = new Builder(0.5), r = rng(91);
    const f = (nx, nz) => (x, y, z, n) => (n[1] > 0 ? 1.15 : n[0] * nx + n[2] * nz > 0.5 ? 1 : 0.62) * (0.82 + 0.18 * Math.min(1, y / 6));
    const hostel = (cx, cz, w, d, h, face) => { // face: 0 +x, 1 -x, 2 +z
      const sh = f(face === 0 ? 1 : face === 1 ? -1 : 0, face === 2 ? 1 : 0), x0 = cx - w / 2, x1 = cx + w / 2, z0 = cz - d / 2, z1 = cz + d / 2;
      wall.box(x0, 0, z0, x1, h, z1, 0xd6c9a8, { shade: sh, skip: 'B' }); wall.box(x0 - 0.5, h, z0 - 0.5, x1 + 0.5, h + 0.5, z1 + 0.5, 0xa65a41, { shade: sh }); wall.box(x0 + 0.6, h + 0.5, z0 + 0.6, x1 - 0.6, h + 1.3, z1 - 0.6, 0x9c5039, { shade: sh });
      const along = face === 2 ? w : d, n = Math.floor(along / 3.1);
      for (let y = 1.4; y < h - 1.6; y += 3.2) {
        const band = (b, u0, u1, y0, y1, o, hex) => { if (face === 2) b.box(u0, y0, z1, u1, y1, z1 + o, hex, { shade: sh }); else { const X = face === 0 ? x1 : x0, s = face === 0 ? 1 : -1; b.box(X, y0, u0, X + s * o, y1, u1, hex, { shade: sh }); } };
        const s0 = (face === 2 ? x0 : z0); band(wall, s0, s0 + along, y - 0.75, y - 0.5, 0.35, 0xbfae88);
        for (let i = 0; i < n; i++) { const u = s0 + (i + 0.5) * along / n; band(wall, u - 0.95, u + 0.95, y - 0.12, y + 1.72, 0.1, 0xeadfc2); band(win, u - 0.75, u + 0.75, y, y + 1.6, 0.16, r() < 0.62 ? 0xffffff : 0x202020); band(wall, u - 0.05, u + 0.05, y, y + 1.6, 0.2, 0x6b6253); band(wall, u - 1.1, u + 1.1, y + 1.72, y + 1.86, 0.55, 0xc9b98f); }
      }
    };
    for (const s of [-1, 1]) { hostel(s * 56, -34, 14, 30, 16.6, s < 0 ? 0 : 1); hostel(s * 60, 2, 14, 32, 19.8, s < 0 ? 0 : 1); hostel(s * 55, 36, 14, 26, 16.6, s < 0 ? 0 : 1); }
    hostel(-30, -66, 34, 14, 13.4, 2); hostel(8, -72, 32, 14, 16.6, 2); hostel(42, -68, 28, 14, 13.4, 2);
    const palm = (x, z, h, s) => {
      for (let i = 0; i < 8; i++) { const y = h * i / 8, o = Math.sin(i * 0.5 + x) * 0.16; green.box(x - 0.24 + o, y, z - 0.24, x + 0.24 + o, y + h / 8 + 0.05, z + 0.24, i % 2 ? 0x7a5c3e : 0x8b6a47); }
      const cx = x + Math.sin(3.6 + x) * 0.16;
      for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283 + x, L = 2.7 * s; let px = cx, py = h, pz = z; for (let j = 1; j <= 4; j++) { const t = j / 4, nx = cx + Math.cos(a) * L * t, nz = z + Math.sin(a) * L * t, ny = h + 0.7 * Math.sin(t * 2.6) - t * t * 1.5; green.beam([px, py, pz], [nx, ny, nz], 0.62 * (1.15 - t * 0.6), 0.1, [0x5f7f35, 0x6f8e3c, 0x4d6d2e][k % 3], (x, y, z, n) => (n[1] > 0.3 ? 1.1 : 0.6)); px = nx; py = ny; pz = nz; } }
      green.box(cx - 0.4, h - 0.4, z - 0.4, cx + 0.4, h + 0.2, z + 0.4, 0x5b6b2e);
    };
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) palm(s * (33 + r() * 9), -36 + i * 9 + r() * 4, 9.6 + r() * 4, 1.15 + r() * 0.3);
    for (let i = 0; i < 9; i++) palm(-31 + i * 8 + r() * 3, -38 - r() * 12, 7.4 + r() * 4, 1.2);
    for (let i = 0; i < 26; i++) { const s = i % 3, a = r(), x = s === 2 ? -35 + a * 74 : (s ? 1 : -1) * (43 + r() * 5), z = s === 2 ? -54 - r() * 3 : -40 + a * 84, h = 5 + r() * 5; for (let k = 0; k < 6; k++) { const w = 1.4 + r() * 1.6, ox = (r() - 0.5) * 3, oy = (r() - 0.5) * 2.4, oz = (r() - 0.5) * 3; green.box(x + ox - w, h + oy - w * 0.8, z + oz - w, x + ox + w, h + oy + w * 0.8, z + oz + w, [0x55722f, 0x65843a, 0x486428][k % 3], { ao: 0.6 }); } green.box(x - 0.3, 0, z - 0.3, x + 0.3, h, z + 0.3, 0x6b4f35); }
    this.extMat = new THREE.MeshBasicMaterial({ vertexColors: true, map: this.tiles.plaster, fog: false }); this.greenMat = new THREE.MeshBasicMaterial({ vertexColors: true, map: this.tiles.concrete, fog: false }); this.litMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
    const gnd = new Builder(0.1); gnd.box(-140, -1, -140, 140, -0.2, 140, 0x6d7a48);
    for (const [b, m] of [[wall, this.extMat], [win, this.litMat], [green, this.greenMat], [gnd, this.greenMat]]) { const q = new THREE.Mesh(b.build(), m); q.matrixAutoUpdate = false; q.name = 'exterior'; this.group.add(q); }
  }
  dispose() { for (const k in this.tiles) this.tiles[k].dispose(); this.floorMat.map.dispose(); }
}
