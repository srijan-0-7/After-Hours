// Canvas-made textures for the equipment, the atlas shared by gear and bodies, and the geometry builder that merges everything into few draws.
import { softSkin } from './wear.js';
const THREE = window.THREE;
export const FONT = '"Segoe UI Black","Arial Black",Montserrat,Arial,sans-serif', SANS = '"Segoe UI Semibold","Helvetica Neue",Arial,sans-serif';
export const clamp = (x, a, b) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, ss = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export function shade(hex, m) { const n = parseInt(hex.slice(1), 16), c = (v) => clamp(Math.round(v * m), 0, 255); return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`; }
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export function texture(cv, { srgb = true, nearest = false, repeat = false, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(cv); if (srgb) t.encoding = THREE.sRGBEncoding; if (nearest) t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = aniso; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

/** Shelf-packed atlas; cells are drawn in their own units and padded so mipmaps do not bleed. A rect is [u0, v0, u1, v1]. */
export class Atlas {
  constructor(size = 512, high = size, opt = {}) { this.size = size; this.high = high; this.opt = opt; this.cv = canvas(size, high); this.c = this.cv.getContext('2d'); this.x = this.y = this.row = 0; this.cells = new Map(); }
  cell(key, w, h, paint, S = 4) {
    const hit = this.cells.get(key); if (hit) return hit;
    const P = 5, W = Math.round(w * S), H = Math.round(h * S), c = this.c;
    if (this.x + W + 2 * P > this.size) { this.x = 0; this.y += this.row; this.row = 0; }
    if (this.y + H + 2 * P > this.high) throw new Error('atlas is full: ' + key);
    const X = this.x + P, Y = this.y + P, t = canvas(W, H), g = t.getContext('2d'); g.scale(S, S); paint(g, w, h); c.imageSmoothingEnabled = false;
    c.drawImage(t, 0, 0, 1, H, X - P, Y, P, H); c.drawImage(t, W - 1, 0, 1, H, X + W, Y, P, H); c.drawImage(t, 0, 0, W, 1, X - 0, Y - P, W, P); c.drawImage(t, 0, H - 1, W, 1, X, Y + H, W, P);
    c.drawImage(t, 0, 0, 1, 1, X - P, Y - P, P, P); c.drawImage(t, W - 1, 0, 1, 1, X + W, Y - P, P, P); c.drawImage(t, 0, H - 1, 1, 1, X - P, Y + H, P, P); c.drawImage(t, W - 1, H - 1, 1, 1, X + W, Y + H, P, P);
    c.drawImage(t, X, Y); this.x += W + 2 * P; this.row = Math.max(this.row, H + 2 * P);
    const r = [X / this.size, 1 - (Y + H) / this.high, (X + W) / this.size, 1 - Y / this.high]; this.cells.set(key, r); return r;
  }
  solid(hex, grain = 0.03) {
    return this.cell('s' + hex + grain, 6, 6, (c, w, h) => { const r = rng(parseInt(hex.slice(1), 16) + 7); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { c.fillStyle = shade(hex, 1 + (r() - 0.5) * 2 * grain); c.fillRect(x, y, 1, 1); } });
  }
  /** Larger soft patches: skin and cloth seen close up. */
  patch(hex, key = 0, amount = 0.07, w = 12, h = 18) {
    return this.cell('p' + hex + key + amount, w, h, (c) => { const r = rng(parseInt(hex.slice(1), 16) + key * 977 + 3); c.fillStyle = hex; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 16; i++) { c.fillStyle = shade(hex, 1 + (r() - 0.55) * 2 * amount); c.fillRect((r() * w) | 0, (r() * h) | 0, 1 + ((r() * 4) | 0), 2 + ((r() * 5) | 0)); } });
  }
  texture() { return this.tex = texture(this.cv, { aniso: 4, ...this.opt }); }
}

const FACES = [['px', [1, 0, 0], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]]], ['nx', [-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]], ['py', [0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]],
  ['ny', [0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]], ['pz', [0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]], ['nz', [0, 0, -1], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]]];
const _v = new THREE.Vector3(), _n = new THREE.Vector3(), _nm = new THREE.Matrix3(), _I = new THREE.Matrix4();
/** Merges boxes and arbitrary geometries, each vertex tied to one bone. `uv` is one rect or {px,nx,py,ny,pz,nz,all}; a missing face is not drawn. */
export class Build {
  constructor() { this.p = []; this.n = []; this.u = []; this.b = []; this.i = []; this.m = null; }
  /** Every following part is transformed by this matrix (null = none). */
  at(m) { this.m = m; return this; }
  _out(o) {
    const m = this.m; if (!m) return; _nm.getNormalMatrix(m); const flip = m.determinant() < 0;
    for (let i = o; i < this.p.length; i += 3) { _v.fromArray(this.p, i).applyMatrix4(m).toArray(this.p, i); _n.fromArray(this.n, i).applyMatrix3(_nm).normalize().toArray(this.n, i); }
    if (flip) for (let i = this._i0; i < this.i.length; i += 3) { const t = this.i[i]; this.i[i] = this.i[i + 1]; this.i[i + 1] = t; }
  }
  box(bone, x0, y0, z0, x1, y1, z1, uv) {
    const X = [x0, x1], Y = [y0, y1], Z = [z0, z1], flat = Array.isArray(uv), s = this.p.length; this._i0 = this.i.length;
    for (const [k, n, cs] of FACES) {
      const r = flat ? uv : uv[k] === undefined ? uv.all : uv[k]; if (!r) continue; const o = this.p.length / 3;
      for (let j = 0; j < 4; j++) { const c = cs[j]; this.p.push(X[c[0]], Y[c[1]], Z[c[2]]); this.n.push(n[0], n[1], n[2]); this.u.push(j === 1 || j === 2 ? r[2] : r[0], j > 1 ? r[3] : r[1]); this.b.push(bone); }
      this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
    } this._out(s); return this;
  }
  /** Box with a bevel of width e on all edges (44 triangles). */
  cbox(bone, x0, y0, z0, x1, y1, z1, e, uv) {
    const lo = [Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)], hi = [Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)], flat = Array.isArray(uv), any = flat ? uv : uv.all || uv.nz || uv.pz, s = this.p.length; this._i0 = this.i.length;
    e = Math.min(e, (hi[0] - lo[0]) * 0.45, (hi[1] - lo[1]) * 0.45, (hi[2] - lo[2]) * 0.45);
    const corner = (sx, sy, sz, axis) => { const g = [sx, sy, sz], q = []; for (let a = 0; a < 3; a++) q.push((g[a] ? hi[a] : lo[a]) + (a === axis ? 0 : g[a] ? -e : e)); return q; };
    const quad = (P, n, r) => { const o = this.p.length / 3; P.forEach((q, j) => { this.p.push(q[0], q[1], q[2]); this.n.push(n[0], n[1], n[2]); this.u.push(j === 1 || j === 2 ? r[2] : r[0], j > 1 ? r[3] : r[1]); this.b.push(bone); });
      const a = P[0], b = P[1], c = P[2], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], ok = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] > 0;
      if (ok) this.i.push(o, o + 1, o + 2); else this.i.push(o, o + 2, o + 1); if (P.length > 3) { if (ok) this.i.push(o, o + 2, o + 3); else this.i.push(o, o + 3, o + 2); } };
    for (const [k, n, cs] of FACES) { const r = flat ? uv : uv[k] === undefined ? uv.all : uv[k], ax = n[0] ? 0 : n[1] ? 1 : 2; if (r) quad(cs.map((c) => corner(c[0], c[1], c[2], ax)), n, r); }
    const H = Math.SQRT1_2, K = 1 / Math.sqrt(3);
    for (let a = 0; a < 3; a++) { const b = (a + 1) % 3, c = (a + 2) % 3; for (const sb of [0, 1]) for (const sc of [0, 1]) { const g = (t, ax) => { const q = [0, 0, 0]; q[a] = t; q[b] = sb; q[c] = sc; return corner(q[0], q[1], q[2], ax); }, n = [0, 0, 0]; n[b] = sb ? H : -H; n[c] = sc ? H : -H; quad([g(0, b), g(1, b), g(1, c), g(0, c)], n, any); } }
    for (let i = 0; i < 8; i++) { const x = i & 1, y = (i >> 1) & 1, z = i >> 2; quad([corner(x, y, z, 0), corner(x, y, z, 1), corner(x, y, z, 2)], [x ? K : -K, y ? K : -K, z ? K : -K], any); }
    this._out(s); return this;
  }
  /** Any indexed or plain BufferGeometry; it is consumed. Its 0..1 uv is mapped into the rect. */
  geo(bone, g, rect, matrix) {
    const s = this.p.length, o = s / 3, P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, keep = this.m; this._i0 = this.i.length;
    for (let i = 0; i < P.count; i++) { this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i)); const u = U ? clamp(U.getX(i), 0, 1) : 0.5, v = U ? clamp(U.getY(i), 0, 1) : 0.5; this.u.push(mix(rect[0], rect[2], u), mix(rect[1], rect[3], v)); this.b.push(bone); }
    if (g.index) for (let i = 0; i < g.index.count; i++) this.i.push(o + g.index.getX(i)); else for (let i = 0; i < P.count; i++) this.i.push(o + i);
    if (matrix) this.m = keep ? _I.multiplyMatrices(keep, matrix).clone() : matrix; this._out(s); this.m = keep; g.dispose(); return this;
  }
  /** Voxel grid nx*ny*nz of cubes t from origin o; f(x,y,z) -> rect or null. Hidden faces are skipped, equal neighbours along x merged. */
  vox(bone, o, t, nx, ny, nz, f) {
    const at = (x, y, z) => x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz ? null : f(x, y, z), T = Array.isArray(t) ? t : [t, t, t];
    const D = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], names = ['px', 'nx', 'py', 'ny', 'pz', 'nz'];
    for (let k = 0; k < 6; k++) for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
      const r = at(x, y, z), d = D[k]; if (!r || at(x + d[0], y + d[1], z + d[2])) continue; let e = x + 1;
      if (k > 1) while (e < nx && at(e, y, z) === r && !at(e + d[0], y + d[1], z + d[2])) e++;
      this.box(bone, o[0] + x * T[0], o[1] + y * T[1], o[2] + z * T[2], o[0] + e * T[0], o[1] + (y + 1) * T[1], o[2] + (z + 1) * T[2], { [names[k]]: r }); if (k > 1) x = e - 1;
    } return this;
  }
  get triangles() { return this.i.length / 3; }
  geometry(skinned = false, radius = 0, cy = 0) {
    const g = new THREE.BufferGeometry(), N = this.b.length;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i);
    if (skinned) { const si = new Uint16Array(N * 4), sw = new Float32Array(N * 4); for (let i = 0; i < N; i++) { si[i * 4] = this.b[i]; sw[i * 4] = 1; } softSkin(this.soft, si, sw); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); }
    if (radius) { g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, cy, 0), radius); g.boundingBox = new THREE.Box3(new THREE.Vector3(-radius, cy - radius, -radius), new THREE.Vector3(radius, cy + radius, radius)); } else { g.computeBoundingSphere(); g.computeBoundingBox(); } return g;
  }
}

// ---- bat ---------------------------------------------------------------------------------------
export const BAT_UV = { face: [8, 8, 348, 1788], back: [360, 8, 770, 1788], el: [782, 8, 858, 1788], er: [870, 8, 946, 1788], end: [958, 8, 1016, 120], grip: [8, 1800, 1016, 2040], W: 1024, H: 2048, MM: 3.15 };
const BATS = {
  classic: { base: '#ecdcbd', coat: null, ink: '#1b2a55', ink2: '#1b2a55', grip: [['#22325f', 0.05], ['#eef0f2', 0.11], ['#22325f', 0.2], ['#eef0f2', 0.36], ['chev', 0.93], ['#22325f', 1]] },
  power: { base: '#e6d3b0', coat: '#19191b', ink: '#e5202b', ink2: '#e5202b', grip: [['#17181a', 0.05], ['#e0222c', 0.12], ['#17181a', 0.31], ['#e0222c', 0.45], ['#17181a', 0.73], ['#e0222c', 1]] },
  captain: { base: '#e6d3b0', coat: '#1a2650', ink: '#d3b16a', ink2: '#d3b16a', grip: [['#1c2850', 0.06], ['#cdae6d', 0.11], ['#1c2850', 0.31], ['#cdae6d', 0.45], ['#1c2850', 1]] },
  worn: { base: '#dcc39a', coat: null, ink: '#17233f', ink2: '#17233f', grip: [['#8f7c56', 0.03], ['#28345c', 1]] },
  xmas: { base: '#efe3c6', coat: null, ink: '#ecd6a0', ink2: '#b0202a', grip: [['#a9222c', 0.05], ['#eceae4', 0.17], ['#a9222c', 0.55], ['#eceae4', 1]] },
  midnight: { base: '#d9b36a', coat: '#111113', ink: '#d9ad4d', ink2: '#d9ad4d', grip: [['#c49a42', 0.04], ['#131315', 0.3], ['#c49a42', 0.36], ['#131315', 0.93], ['#c49a42', 1]] },
};
export const BAT_VARIANTS = Object.keys(BATS);
function willow(c, w, h, hex, seed, worn) { // straight grain along the blade, in millimetres
  const r = rng(seed); c.fillStyle = hex; c.fillRect(0, 0, w, h);
  for (let i = 0; i < w * 5; i++) { const x = r() * w, a = r(); c.fillStyle = a > 0.45 ? `rgba(150,108,58,${0.03 + r() * 0.08})` : `rgba(255,246,222,${0.05 + r() * 0.12})`; c.fillRect(x, r() * h * 0.5 - 40, 0.12 + r() * 0.5, h * (0.35 + r())); }
  for (let x = 4 + r() * 5; x < w; x += 8 + r() * 6) { c.strokeStyle = `rgba(139,94,48,${0.24 + r() * 0.16})`; c.lineWidth = 0.35 + r() * 0.35; c.beginPath(); c.moveTo(x, 0); const k = (r() - 0.5) * 3; c.bezierCurveTo(x + k, h * 0.3, x - k, h * 0.7, x + k * 0.5, h); c.stroke(); }
  for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(150,104,60,${0.08 + r() * 0.12})`; c.beginPath(); c.ellipse(r() * w, r() * h, 0.4 + r() * 0.5, 1 + r() * 3, 0, 0, 7); c.fill(); }
  if (worn) for (let i = 0; i < 60; i++) { const g = r(); c.fillStyle = g < 0.35 ? `rgba(80,52,30,${0.05 + r() * 0.12})` : g < 0.6 ? `rgba(150,40,30,${0.06 + r() * 0.16})` : `rgba(120,84,48,${0.05 + r() * 0.13})`; c.save(); c.translate(r() * w, h * (0.2 + r() * 0.75)); c.rotate(r() * 6); c.scale(1, 0.3 + r() * 0.7); c.beginPath(); c.arc(0, 0, 3 + r() * 13, 0, 7); c.fill(); c.restore(); }
}
export function text(c, s, x, y, size, col, { rot = 0, font = FONT, align = 'center', weight = 900, width = 0 } = {}) { c.save(); c.translate(x, y); c.rotate(rot); c.fillStyle = col; c.font = `${weight} 100px ${font}`; c.textAlign = align; c.textBaseline = 'middle'; let k = size / 100; if (width) { const m = c.measureText(s).width; c.scale(width / m, k); } else c.scale(k, k); c.fillText(s, 0, 0); c.restore(); }
export function crest(c, x, y, s, line, fill, letter = 'U') { c.save(); c.translate(x, y); c.scale(s, s); c.beginPath(); c.moveTo(-1, -1); c.lineTo(1, -1); c.lineTo(1, 0.15); c.quadraticCurveTo(0.9, 0.95, 0, 1.3); c.quadraticCurveTo(-0.9, 0.95, -1, 0.15); c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } c.strokeStyle = line; c.lineWidth = 0.2; c.stroke(); c.restore(); text(c, letter, x, y + s * 0.08, s * 1.35, line); }
const line = (c, col, w, pts, close) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); if (close) c.closePath(); c.stroke(); };
const fill = (c, col, pts) => { c.fillStyle = col; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fill(); };
function batArt(c, k, V, back) { // 108 x 565 mm, y down from the shoulder
  const R = -Math.PI / 2, I = V.ink;
  const word = (x, y, len, h) => { text(c, 'NITA', x, y, h, I, { rot: R, width: len }); text(c, 'SPORTS', x + h * 0.72, y - len * 0.14, h * 0.4, V.ink, { rot: R, width: len * 0.62 }); };
  if (k === 'classic') { word(46, 98, 152, 56); crest(c, 23, 22, 5.5, I); text(c, 'CLASSIC', 54, 196, 8, I, { font: SANS }); text(c, 'NATURAL', 54, 205, 8, I, { font: SANS }); }
  if (k === 'power' || k === 'captain' || k === 'midnight') {
    const p = [[9, 4], [9, 156], [54, 188], [99, 156], [99, 4]]; if (k === 'captain') fill(c, '#202e5e', p); line(c, I, k === 'power' ? 2.2 : 1.6, p); word(47, 88, 142, 52); crest(c, 22, 20, 5, I);
    const band = [[4, 166], [54, 202], [104, 166], [104, 182], [54, 219], [4, 182]]; fill(c, I, band); for (const s of [-1, 1]) for (const q of [20, 27]) line(c, V.coat, 1.6, [[54 + s * q, 207 - q * 0.72], [54 + s * q, 197 - q * 0.72 + 14]]);
    if (k === 'power') text(c, 'POWER', 82, 222, 9, I, { rot: -0.62 });
    if (k !== 'power') { text(c, k === 'captain' ? 'CAPTAIN' : 'RNT LEGEND', 54, 236, 9, I, { font: SANS }); text(c, 'EDITION', 54, 246, 8, I, { font: SANS }); for (const s of [-1, 1]) { c.strokeStyle = I; c.lineWidth = 2; c.beginPath(); c.moveTo(54 + s * 50, 226); c.quadraticCurveTo(54 + s * 34, 350, 54 + s * 46, 498); c.stroke(); } text(c, k === 'captain' ? 'ENGLISH WILLOW' : 'AFTER HOURS', 54, 530, 8, I, { font: SANS }); fill(c, I, [[0, 556], [54, 561], [108, 556], [108, 565], [0, 565]]); }
    if (k === 'midnight') line(c, I, 1.1, [[70, 330], [62, 352], [68, 366], [55, 390], [60, 410], [49, 436]]);
  }
  if (k === 'worn') { text(c, 'NITA', 54, 46, 33, I, { width: 92 }); text(c, 'SPORTS', 54, 70, 15, I, { width: 64 }); crest(c, 100, 30, 4, I); c.globalAlpha = 0.55; text(c, 'ENGLISH WILLOW', 52, 144, 7, I, { font: SANS }); text(c, 'PRACTICE', 54, 176, 7, I, { font: SANS }); c.globalAlpha = 1; c.fillStyle = '#1b1b1d'; c.fillRect(0, 497, 108, 39); c.fillStyle = 'rgba(255,255,255,.05)'; for (let y = 500; y < 535; y += 3) c.fillRect(0, y, 108, 1); }
  if (k === 'xmas') {
    fill(c, '#a81f2b', [[4, 2], [104, 2], [104, 190], [54, 222], [4, 190]]); line(c, V.ink, 1.8, [[10, 6], [10, 158], [54, 186], [98, 158], [98, 6]]); word(50, 92, 136, 50); line(c, V.ink, 3, [[4, 178], [54, 210], [104, 178]]);
    for (const [x, y, a] of [[43, 238, 2.7], [65, 238, 0.45], [54, 252, 1.57], [20, 16, 2.6], [30, 12, 0.5], [82, 14, 2.6], [92, 18, 0.5]]) { c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = y > 100 ? '#1f6b3a' : V.ink; c.beginPath(); c.moveTo(-10, 0); for (let i = 0; i <= 4; i++) c.quadraticCurveTo(-8 + i * 4.4, -2, -6 + i * 4, -5.2 + Math.abs(i - 2)); c.lineTo(12, 0); for (let i = 4; i >= 0; i--) c.quadraticCurveTo(-4 + i * 4, 2, -6 + i * 4, 5.2 - Math.abs(i - 2)); c.fill(); c.restore(); }
    c.fillStyle = '#c0202b'; for (const p of [[54, 234], [49, 241], [59, 241]]) { c.beginPath(); c.arc(p[0], p[1], 4, 0, 7); c.fill(); }
    ['LIMITED', 'CHRISTMAS', 'EDITION'].forEach((s, i) => text(c, s, 54, 348 + i * 15, 12, V.ink2)); for (const s of [-1, 1]) { c.strokeStyle = '#a8202b'; c.lineWidth = 3; c.beginPath(); c.moveTo(54 + s * 51, 250); c.quadraticCurveTo(54 + s * 38, 380, 54 + s * 50, 500); c.stroke(); }
    fill(c, '#a81f2b', [[0, 514], [54, 500], [108, 514], [108, 565], [0, 565]]); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; line(c, V.ink, 2, [[54 - Math.cos(a) * 14, 536 - Math.sin(a) * 14], [54 + Math.cos(a) * 14, 536 + Math.sin(a) * 14]]); }
  }
  if (back && !V.coat && k !== 'xmas') { fill(c, 'rgba(120,80,40,.16)', [[36, 0], [54, 128], [72, 0]]); line(c, 'rgba(96,60,28,.55)', 0.7, [[36, 0], [54, 128], [72, 0]]); }
}
export function batTextures(k) {
  const V = BATS[k] || BATS.classic, U = BAT_UV, cv = canvas(U.W, U.H), c = cv.getContext('2d'), r = rng(k.length * 131 + 5), worn = k === 'worn', M = U.MM;
  const region = (q, seed, f) => { const w = (q[2] - q[0]) / M, h = (q[3] - q[1]) / M; c.save(); c.beginPath(); c.rect(q[0] - 4, q[1] - 4, q[2] - q[0] + 8, q[3] - q[1] + 8); c.clip(); c.translate(q[0], q[1]); c.scale(M, M); c.save(); c.translate(-2, -2); willow(c, w + 4, h + 4, V.base, seed, worn); c.restore(); if (V.coat) { c.globalAlpha = 0.965; c.fillStyle = V.coat; c.fillRect(-2, -2, w + 4, h + 4); c.globalAlpha = 1; } f(w, h); c.restore(); };
  const marks = (w, h, n) => { for (let i = 0; i < n; i++) { const x = w * (0.18 + 0.64 * r()), y = h * (0.45 + 0.42 * r()), s = 3 + r() * 5; c.save(); c.translate(x, y); c.rotate(r() * 3); c.globalAlpha = 0.16 + r() * 0.2; c.strokeStyle = '#a5322c'; c.lineWidth = 0.6 + r(); c.beginPath(); c.ellipse(0, 0, s, s * 0.8, 0, r() * 6, 3 + r() * 3); c.stroke(); c.globalAlpha *= 0.35; c.fillStyle = '#8c3a2c'; c.fill(); c.restore(); } };
  region(U.face, 11, (w, h) => { batArt(c, k, V, false); marks(w, h, worn ? 22 : V.coat ? 5 : 9); c.fillStyle = 'rgba(92,62,34,.22)'; c.fillRect(-2, h - 3, w + 4, 5); });
  region(U.back, 23, (w, h) => { c.save(); c.translate(w / 2 - 54, 0); if (k === 'xmas') { c.fillStyle = '#a81f2b'; c.fillRect(-14, 0, w + 4, 190); } batArt(c, k, V, true); c.restore(); const g = c.createLinearGradient(0, 0, w, 0); g.addColorStop(0, 'rgba(60,40,20,.10)'); g.addColorStop(0.42, 'rgba(255,255,255,.05)'); g.addColorStop(0.5, 'rgba(255,255,255,.14)'); g.addColorStop(0.58, 'rgba(40,24,10,.10)'); g.addColorStop(1, 'rgba(60,40,20,.10)'); c.fillStyle = g; c.fillRect(0, 0, w, h); });
  for (const q of [U.el, U.er]) region(q, 31 + q[0], (w, h) => { if (worn) { c.fillStyle = '#1b1b1d'; c.fillRect(-2, 497, w + 4, 39); } fill(c, V.coat || k === 'xmas' ? V.ink : '#22242b', [[w * 0.24, 4], [w * 0.76, 4], [w * 0.7, 120], [w * 0.35, 150]]); });
  region(U.end, 41, () => {}); c.fillStyle = 'rgba(90,60,30,.25)'; for (let i = 0; i < 9; i++) c.fillRect(U.end[0], U.end[1] + i * 13, 58, 2);
  const G = U.grip, gw = G[2] - G[0], gh = G[3] - G[1]; let a = 0;
  for (const [col, e] of V.grip) { const x0 = G[0] + a * gw, x1 = G[0] + e * gw; if (col === 'chev') { c.fillStyle = '#22325f'; c.fillRect(x0, G[1] - 6, x1 - x0, gh + 12); const n = 4, st = (x1 - x0) / n; c.fillStyle = '#eef0f2'; for (let i = 0; i < n; i++) { const x = x0 + st * (i + 0.05); fill(c, '#eef0f2', [[x, G[1] - 6], [x + st * 0.5, G[1] - 6], [x + st, G[1] + gh / 2], [x + st * 0.5, G[3] + 6], [x, G[3] + 6], [x + st * 0.5, G[1] + gh / 2]]); } } else { c.fillStyle = col; c.fillRect(x0 - (a ? 0 : 7), G[1] - 6, x1 - x0 + 14, gh + 12); } a = e; } c.fillStyle = '#15161a'; c.fillRect(G[2] - 34, G[1] - 6, 42, gh + 12);
  c.fillStyle = 'rgba(0,0,0,.13)'; for (let i = -40; i < gw / 7; i++) { c.save(); c.beginPath(); c.rect(G[0] - 7, G[1] - 6, gw + 14, gh + 12); c.clip(); for (const s of [1, -1]) { c.beginPath(); const x = G[0] + i * 7; c.moveTo(x, s > 0 ? G[1] - 6 : G[3] + 6); c.lineTo(x + 252, s > 0 ? G[3] + 6 : G[1] - 6); c.lineTo(x + 254, s > 0 ? G[3] + 6 : G[1] - 6); c.lineTo(x + 2, s > 0 ? G[1] - 6 : G[3] + 6); c.fill(); } c.restore(); }
  if (worn) for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(${170 + r() * 40},${140 + r() * 30},90,.55)`; c.fillRect(G[0] + r() * gw, G[1] + r() * gh, 3 + r() * 18, 2 + r() * 8); }
  // red = height, green = roughness, blue = metalness
  const h = canvas(U.W / 2, U.H / 2), g = h.getContext('2d'); g.scale(0.5, 0.5); g.fillStyle = `rgb(128,${V.coat ? 105 : 150},0)`; g.fillRect(0, 0, U.W, U.H); g.fillStyle = 'rgb(128,215,0)'; g.fillRect(0, G[1] - 8, U.W, U.H);
  if (worn) { g.fillStyle = 'rgb(150,200,0)'; for (const q of [U.face, U.back, U.el, U.er]) g.fillRect(q[0] - 4, 8 + 497 * M, q[2] - q[0] + 8, 39 * M); }
  for (let i = 0; i < 900; i++) { const v = 118 + r() * 18; g.fillStyle = `rgba(${v},${V.coat ? 105 : 150},0,.5)`; g.fillRect(r() * U.W, r() * 1500, 1 + r() * 2, 150 + r() * 200); }
  for (let y = 0; y < gh; y += 8) for (let x = 0; x < gw; x += 8) { g.fillStyle = 'rgb(200,205,0)'; g.beginPath(); const X = G[0] + x + ((y / 8) & 1) * 4, Y = G[1] + y; g.moveTo(X, Y - 3.4); g.lineTo(X + 3.4, Y); g.lineTo(X, Y + 3.4); g.lineTo(X - 3.4, Y); g.fill(); }
  return { map: texture(cv), orm: texture(h, { srgb: false, aniso: 4 }) };
}

// ---- balls: u = longitude round the seam axis, v = latitude, 1024 x 512 ---------------------------
export function ballTextures(kind) {
  const W = 1024, H = 512, cv = canvas(W, H), c = cv.getContext('2d'), hc = canvas(W, H), g = hc.getContext('2d'), r = rng(kind.length * 77 + 3), Y = (lat) => H / 2 - lat / Math.PI * H;
  const blob = (x, n, fn) => { for (let i = 0; i < n; i++) { const lat = Math.asin(2 * r() - 1) * 0.92, s = 2 + r() * x, k = 1 / Math.max(0.15, Math.cos(lat)); fn(r() * W, Y(lat), s * k, s); } }, ell = (q, x, y, a, b) => { for (const o of [-W, 0, W]) { q.beginPath(); q.ellipse(x + o, y, a, b, 0, 0, 7); q.fill(); } };
  if (kind === 'tennis' || kind === 'taped') {
    const im = c.createImageData(W / 2, H / 2), hm = g.createImageData(W / 2, H / 2), P = []; for (let i = 0; i < 160; i++) { const t = i / 160 * Math.PI * 2; P.push(0.75 * Math.cos(t) + 0.25 * Math.cos(3 * t), 0.75 * Math.sin(t) - 0.25 * Math.sin(3 * t), 0.866 * Math.sin(2 * t)); }
    for (let y = 0; y < H / 2; y++) for (let x = 0; x < W / 2; x++) {
      const la = (0.5 - (y + 0.5) / (H / 2)) * Math.PI, lo = x / (W / 2) * 6.28319, X = Math.cos(la) * Math.cos(lo), Yy = Math.sin(la), Z = Math.cos(la) * Math.sin(lo); let d = -1; for (let i = 0; i < P.length; i += 3) { const q = P[i] * X + P[i + 1] * Yy + P[i + 2] * Z; if (q > d) d = q; }
      const a = Math.acos(Math.min(1, d)), s = 1 - ss((a - 0.055) / 0.03), n = r(), n2 = 0.5 + 0.5 * Math.sin(X * 9 + Yy * 7) * Math.sin(Z * 8 - Yy * 5), j = (y * (W / 2) + x) * 4, taped = kind === 'taped';
      const m = 0.8 + n * 0.3 + n2 * 0.12, B = taped ? [232, 232, 226] : [128, 168, 62], sm = taped ? 0 : s; for (let q = 0; q < 3; q++) im.data[j + q] = mix(B[q] * (taped ? 0.94 + n * 0.06 : m), [232, 235, 222][q], sm); im.data[j + 3] = 255;
      hm.data[j] = taped ? 128 + s * 24 : 120 + n * 90 - s * 90; hm.data[j + 1] = taped ? 110 : 245; hm.data[j + 2] = 0; hm.data[j + 3] = 255;
    }
    const t = canvas(W / 2, H / 2); t.getContext('2d').putImageData(im, 0, 0); c.drawImage(t, 0, 0, W, H); t.getContext('2d').putImageData(hm, 0, 0); g.drawImage(t, 0, 0, W, H);
    if (kind === 'taped') { for (let i = 0; i < 7; i++) { const x = i / 7 * W; c.strokeStyle = 'rgba(90,90,96,.28)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, 0); c.quadraticCurveTo(x + 90, H / 2, x + 20, H); c.stroke(); g.strokeStyle = 'rgb(70,120,0)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + 90, H / 2, x + 20, H); g.stroke(); } c.fillStyle = '#c3212c'; c.fillRect(0, Y(0.16), W, Y(-0.16) - Y(0.16)); g.fillStyle = 'rgb(180,100,0)'; g.fillRect(0, Y(0.16), W, Y(-0.16) - Y(0.16)); c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(0, Y(0.02), W, 2); }
    return { map: texture(cv, { repeat: false }), orm: texture(hc, { srgb: false }) };
  }
  const K = { red: ['#9c0f1a', '#f0e6d2', '#e6d5bd'], white: ['#e9e8e2', '#22242a', '#c9c8c2'], pink: ['#e2447f', '#17181c', '#26262b'], soft: ['#d9531e', '#f4e7cf', '#e3a27a'] }[kind] || ['#9c0f1a', '#f0e6d2', '#e6d5bd'];
  c.fillStyle = K[0]; c.fillRect(0, 0, W, H); g.fillStyle = 'rgb(128,58,0)'; g.fillRect(0, 0, W, H / 2); g.fillStyle = 'rgb(128,128,0)'; g.fillRect(0, H / 2, W, H / 2); // polished above the seam, rough below
  blob(20, 160, (x, y, a, b) => { c.fillStyle = kind === 'white' ? `rgba(120,112,96,${r() * 0.035})` : r() < 0.6 ? `rgba(60,0,6,${r() * 0.10})` : `rgba(255,120,100,${r() * 0.05})`; ell(c, x, y, a, b); });
  blob(3, 420, (x, y, a, b) => { if (y < H / 2 && r() < 0.6) return; c.fillStyle = kind === 'white' ? `rgba(90,80,64,${r() * 0.3})` : `rgba(30,2,6,${r() * 0.4})`; ell(c, x, y, a * 0.5, b * 0.5); g.fillStyle = `rgba(80,190,0,${0.2 + r() * 0.4})`; ell(g, x, y, a * 0.5, b * 0.5); });
  for (let i = 0; i < 9000; i++) { const v = 122 + r() * 12, y = r() * H; g.fillStyle = `rgba(${v},${y < H / 2 ? 58 : 128},0,.7)`; g.fillRect(r() * W, y, 2, 1.5); }
  for (const s of [1, -1]) { const x = s > 0 ? W * 0.12 : W * 0.37; for (const o of [0, W / 2]) { c.fillStyle = 'rgba(30,0,4,.35)'; g.fillStyle = 'rgb(84,140,0)'; const y0 = s > 0 ? 0 : Y(-0.3), y1 = s > 0 ? Y(0.3) : H; c.fillRect(x + o, y0, 2, y1 - y0); g.fillRect(x + o, y0, 3, y1 - y0); } }
  c.fillStyle = 'rgba(20,0,4,.55)'; if (kind === 'white') c.fillStyle = 'rgba(90,86,78,.5)'; c.fillRect(0, Y(0) - 1.5, W, 3); g.fillStyle = 'rgb(40,150,0)'; g.fillRect(0, Y(0) - 2, W, 4);
  const rows = kind === 'soft' ? [0.1] : [0.075, 0.165, 0.27], n = kind === 'soft' ? 60 : 84;
  for (const s of [1, -1]) rows.forEach((lat, q) => { const y = Y(lat * s), outer = q === rows.length - 1, st = W / n; for (let i = -1; i <= n; i++) { const x = i * st, k = (outer ? 4.4 : 3) * (i & 1 ? 1 : outer ? -1 : 0.55); for (const [cx, col, lw] of [[c, 'rgba(20,4,6,.35)', outer ? 6.4 : 5], [c, q === 1 ? K[2] : K[1], outer ? 4.3 : 3], [g, 'rgb(235,170,0)', outer ? 5 : 3.8]]) { cx.strokeStyle = col; cx.lineWidth = lw; cx.lineCap = 'round'; cx.beginPath(); cx.moveTo(x + 1.6, y + k * (outer ? 1 : 0.3)); cx.lineTo(x + st - (outer ? -1 : 2.6), y - k * (outer ? 1 : 0.3)); cx.stroke(); } } });
  text(c, 'NITA', W * 0.62, Y(0.78), 34, kind === 'white' ? 'rgba(60,60,70,.55)' : 'rgba(214,170,90,.6)', { width: 150 }); text(c, 'SPORTS', W * 0.62, Y(0.62), 16, kind === 'white' ? 'rgba(60,60,70,.55)' : 'rgba(214,170,90,.6)', { width: 104 });
  return { map: texture(cv), orm: texture(hc, { srgb: false }) };
}
export function timberTexture() { // stumps and bails: u around, v along
  const cv = canvas(128, 512), c = cv.getContext('2d'), r = rng(9); c.fillStyle = '#d6b57f'; c.fillRect(0, 0, 128, 512);
  for (let i = 0; i < 420; i++) { c.fillStyle = r() < 0.6 ? `rgba(140,94,46,${0.04 + r() * 0.12})` : `rgba(255,232,190,${r() * 0.16})`; c.fillRect(r() * 128, r() * 512 - 60, 0.6 + r() * 1.6, 60 + r() * 260); } return texture(cv, { repeat: true });
}

/** Dissolves a material (screen-door, no sorting) between `b` and `a` metres from the eye, so nothing close can fill the picture. With `depth` it is also never cut by the near plane. */
export function nearSafe(mat, a = 0.2, b = 0.3, depth = true) {
  mat.onBeforeCompile = (s) => {
    if (depth) { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vZW;').replace('#include <project_vertex>', '#include <project_vertex>\nvZW = gl_Position.zw; gl_Position.z = 0.0;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vZW;'); }
    s.fragmentShader = s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
      ${depth ? 'gl_FragDepth = clamp(vZW.x / vZW.y * 0.5 + 0.5, 0.0, 1.0);' : ''}
      { float nf = smoothstep(${a.toFixed(3)}, ${b.toFixed(3)}, length(vViewPosition)); if (nf < 1.0) { vec2 q = floor(mod(gl_FragCoord.xy, 4.0)), a = mod(q, 2.0), b = floor(q * 0.5); if (nf <= (4.0 * mod(2.0 * a.x + 3.0 * a.y, 4.0) + mod(2.0 * b.x + 3.0 * b.y, 4.0) + 0.5) / 16.0) discard; } }`);
  }; mat.customProgramCacheKey = () => `cricket-near-${a}-${b}-${depth}`; return mat;
}
