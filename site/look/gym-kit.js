// Shapes for the gym: boxes, beams, stepped discs and signs collected into one mesh. Every corner carries its colour, which picture
// it is painted with, how it takes light, and which moving part of which machine it belongs to.
const THREE = globalThis.THREE;
export const M = { plain: 0, concrete: 1, plaster: 2, brick: 3, wood: 4, metal: 5, deck: 6, pad: 7, rubber: 8, cloth: 9, sign: 10 }, K = { matte: 0, shine: 1, lamp: 2, screen: 3, belt: 4 };
const UV = [0.5, 0.5, 0.4, 0.62, 0.8, 0.7, 0.5, 0.5, 1.6, 1.2];
export const HIDDEN = 64;   // added to a part's number: not drawn while the machine is idle

export class Kit {
  constructor() { this.n = 0; this.ni = 0; this.room(4096); this.ix = new Uint32Array(8192); this.o = [0, 0, 0]; this.c = 1; this.s = 0; this.part = 0; this.machine = 0; this.kind = 0; this.solids = []; }
  room(v) { const grow = (T, a, n) => { const b = new T(n); if (a) b.set(a); return b; }; this.cap = v; this.p = grow(Float32Array, this.p, v * 3); this.nn = grow(Int8Array, this.nn, v * 4); this.uv = grow(Float32Array, this.uv, v * 2); this.col = grow(Uint8Array, this.col, v * 4); this.m = grow(Uint8Array, this.m, v * 4); }
  /** Everything after this stands at x, y, z, turned by yaw. */
  at(x, y, z, yaw = 0) { this.o = [x, y, z]; this.c = Math.cos(yaw); this.s = Math.sin(yaw); this.part = this.machine = this.kind = 0; return this; }
  quad(m, a, b, c, d, nx, ny, nz, uv, hex, s0, s1, s2, s3) {
    if (this.n + 4 > this.cap) this.room(this.cap * 2); if (this.ni + 6 > this.ix.length) { const q = new Uint32Array(this.ix.length * 2); q.set(this.ix); this.ix = q; }
    const k = this.n, C = this.c, S = this.s, o = this.o, sh = [s0, s1, s2, s3], v = [a, b, c, d], wx = nx * C + nz * S, wz = -nx * S + nz * C;
    for (let j = 0; j < 4; j++) { const q = v[j], i = k + j; this.p[i * 3] = o[0] + q[0] * C + q[2] * S; this.p[i * 3 + 1] = o[1] + q[1]; this.p[i * 3 + 2] = o[2] - q[0] * S + q[2] * C; this.nn[i * 4] = wx * 127; this.nn[i * 4 + 1] = ny * 127; this.nn[i * 4 + 2] = wz * 127; this.uv[i * 2] = uv[j * 2]; this.uv[i * 2 + 1] = uv[j * 2 + 1];
      this.col[i * 4] = hex >> 16; this.col[i * 4 + 1] = hex >> 8; this.col[i * 4 + 2] = hex; this.col[i * 4 + 3] = Math.max(0, Math.min(255, sh[j] * 255)); this.m[i * 4] = m; this.m[i * 4 + 1] = this.kind; this.m[i * 4 + 2] = this.part; this.m[i * 4 + 3] = this.machine; }
    const x = this.ix, i = this.ni; x[i] = k; x[i + 1] = k + 1; x[i + 2] = k + 2; x[i + 3] = k; x[i + 4] = k + 2; x[i + 5] = k + 3; this.n += 4; this.ni += 6;
  }
  /** Box between two corners; lo and hi are its brightness at the bottom and the top. */
  box(m, x0, y0, z0, x1, y1, z1, hex, lo = 1, hi = 1, skip = '') {
    if (x0 > x1) [x0, x1] = [x1, x0]; if (y0 > y1) [y0, y1] = [y1, y0]; if (z0 > z1) [z0, z1] = [z1, z0]; const u = UV[m] || 1, X0 = x0 * u, X1 = x1 * u, Y0 = y0 * u, Y1 = y1 * u, Z0 = z0 * u, Z1 = z1 * u, S = skip;
    if (!S.includes('R')) this.quad(m, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, [Z1, Y0, Z0, Y0, Z0, Y1, Z1, Y1], hex, lo, lo, hi, hi);
    if (!S.includes('L')) this.quad(m, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, [Z0, Y0, Z1, Y0, Z1, Y1, Z0, Y1], hex, lo, lo, hi, hi);
    if (!S.includes('T')) this.quad(m, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 0, 1, 0, [X0, Z1, X1, Z1, X1, Z0, X0, Z0], hex, hi, hi, hi, hi);
    if (y0 > 0.004 && !S.includes('B')) this.quad(m, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], 0, -1, 0, [X0, Z0, X1, Z0, X1, Z1, X0, Z1], hex, lo, lo, lo, lo);
    if (!S.includes('F')) this.quad(m, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, [X0, Y0, X1, Y0, X1, Y1, X0, Y1], hex, lo, lo, hi, hi);
    if (!S.includes('K')) this.quad(m, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, [X1, Y0, X0, Y0, X0, Y1, X1, Y1], hex, lo, lo, hi, hi);
    return this;
  }
  /** Square bar from a to b, w wide and h high. */
  beam(m, a, b, w, h, hex, lo = 1, hi = 1) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = Math.hypot(...d); d[0] /= L; d[1] /= L; d[2] /= L; const up = Math.abs(d[1]) > 0.99 ? [0, 0, 1] : [0, 1, 0], X = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], r = X(d, up), rl = Math.hypot(...r); r[0] /= rl; r[1] /= rl; r[2] /= rl; const t = X(r, d), u = UV[m] || 1;
    const P = (l, i, j) => [a[0] + d[0] * l + r[0] * i * w / 2 + t[0] * j * h / 2, a[1] + d[1] * l + r[1] * i * w / 2 + t[1] * j * h / 2, a[2] + d[2] * l + r[2] * i * w / 2 + t[2] * j * h / 2], side = (i0, j0, i1, j1, n, s) => this.quad(m, P(0, i1, j1), P(0, i0, j0), P(L, i0, j0), P(L, i1, j1), n[0] * s, n[1] * s, n[2] * s, [0, 0, w * u, 0, w * u, L * u, 0, L * u], hex, lo, lo, hi, hi);
    side(1, -1, 1, 1, r, 1); side(-1, 1, -1, -1, r, -1); side(1, 1, -1, 1, t, 1); side(-1, -1, 1, -1, t, -1);
    const uv = [0, 0, w * u, 0, w * u, h * u, 0, h * u]; this.quad(m, P(L, 1, -1), P(L, -1, -1), P(L, -1, 1), P(L, 1, 1), ...d, uv, hex, hi, hi, hi, hi); this.quad(m, P(0, -1, -1), P(0, 1, -1), P(0, 1, 1), P(0, -1, 1), -d[0], -d[1], -d[2], uv, hex, lo, lo, lo, lo);
    return this;
  }
  /** A round thing built from stepped boxes: its flat side looks along axis. */
  disc(m, axis, x, y, z, r, t, hex, rows = 5, lo = 0.8, hi = 1) {
    for (let i = 0; i < rows; i++) { const a = -r + 2 * r * i / rows, b = a + 2 * r / rows, c = (a + b) / 2, w = Math.sqrt(Math.max(0, r * r - c * c)), h = t / 2, s = lo + (hi - lo) * i / rows, e = lo + (hi - lo) * (i + 1) / rows, k = i && i < rows - 1 && 2 * i + 1 === rows ? 'TB' : '';
      if (axis === 'x') this.box(m, x - h, y + a, z - w, x + h, y + b, z + w, hex, s, e, k); else if (axis === 'z') this.box(m, x - w, y + a, z - h, x + w, y + b, z + h, hex, s, e, k); else this.box(m, x - w, y - h, z + a, x + w, y + h, z + b, hex, lo, hi); }
    return this;
  }
  ball(m, x, y, z, r, hex, lo = 0.62) { const a = r * 0.72, b = r * 0.88; this.box(m, x - a, y - r, z - a, x + a, y + r, z + a, hex, lo, 1.0); this.box(m, x - r, y - a, z - a, x + r, y + a, z + a, hex, lo + 0.1, 0.98); this.box(m, x - a, y - a, z - r, x + a, y + a, z + r, hex, lo + 0.1, 0.98); this.box(m, x - b, y - b * 0.72, z - b, x + b, y + b * 0.72, z + b, hex, lo + 0.05, 0.96); return this; }
  /** A picture w by h, standing in front of x, y, z and looking along +z of the current place. s = [layer, u0, v0, u1, v1] */
  sign(s, x, y, z, w, h, lit = 0, tint = 0xffffff) { const k = this.kind; if (lit) this.kind = K.screen; const [l, a, b, c, d] = s; this.quad(l, [x - w / 2, y - h / 2, z], [x + w / 2, y - h / 2, z], [x + w / 2, y + h / 2, z], [x - w / 2, y + h / 2, z], 0, 0, 1, [a, d, c, d, c, b, a, b], tint, 1, 1, 1, 1); this.kind = k; return this; }
  /** Ground this thing takes up: it stops people walking and darkens the floor under it. h = how high it blocks, 0 = shadow only. */
  solid(x0, z0, x1, z1, h = 1.2, dark = 0.55) { const c = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => [this.o[0] + x * this.c + z * this.s, this.o[2] - x * this.s + z * this.c]), X = c.map((q) => q[0]), Z = c.map((q) => q[1]); this.solids.push([Math.min(...X), this.o[1], Math.min(...Z), Math.max(...X), this.o[1] + h, Math.max(...Z), dark, h]); return this; }
  geometry() {
    const g = new THREE.BufferGeometry(), n = this.n, a = (T, s, norm) => new THREE.BufferAttribute(T, s, norm);
    g.setAttribute('position', a(this.p.slice(0, n * 3), 3)); g.setAttribute('normal', a(this.nn.slice(0, n * 4), 4, true)); g.setAttribute('uv', a(this.uv.slice(0, n * 2), 2)); g.setAttribute('aC', a(this.col.slice(0, n * 4), 4, true)); g.setAttribute('aM', a(this.m.slice(0, n * 4), 4));
    g.setIndex(a(n > 65535 ? this.ix.slice(0, this.ni) : Uint16Array.from(this.ix.subarray(0, this.ni)), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
  }
}
