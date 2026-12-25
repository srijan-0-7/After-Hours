// Modelled cricket equipment. Geometry, textures and materials are cached and shared by every copy; disposeEquipment() frees them.
import { BALLS, BAT, WICKET } from '../core/config.js';
import { Atlas, Build, BAT_UV, batTextures, ballTextures, timberTexture, text, crest, rng, shade, clamp, mix, ss } from './gearTextures.js';
const THREE = window.THREE, PI = Math.PI;
const V = (x, y, z) => new THREE.Vector3(x, y, z), M4 = (px, py, pz, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new THREE.Matrix4().compose(V(px, py, pz), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(sx, sy, sz));
const cache = new Map(); // key -> {parts: [[geometry, material]...], own: [disposables]}
const keep = (k, f) => { let r = cache.get(k); if (!r) cache.set(k, r = f()); return r; };
function instance(r, name, cast = true) { const g = new THREE.Group(); g.name = name; for (const [geo, mat] of r.parts) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; g.add(m); } return g; }
export function disposeEquipment() { for (const r of cache.values()) for (const o of r.own) o.dispose(); cache.clear(); atlas = null; }

// ---- geometry helpers --------------------------------------------------------------------------
export function rbox(w, h, d, r, s = 3) {
  if (s === 1) return new THREE.BoxGeometry(w, h, d);
  const g = new THREE.BoxGeometry(w, h, d, s, s, s), P = g.attributes.position, N = g.attributes.normal, H = [w / 2, h / 2, d / 2]; r = Math.min(r, H[0], H[1], H[2]); const n = V(0, 0, 0);
  const lat = (v, a) => { const t = Math.abs(v) / H[a], k = Math.round(t * s) / s; return (k > 0.99 ? H[a] : k * H[a]) * Math.sign(v); };
  for (let i = 0; i < P.count; i++) { const q = [lat(P.getX(i), 0), lat(P.getY(i), 1), lat(P.getZ(i), 2)], c = q.map((v, a) => clamp(v, -(H[a] - r), H[a] - r)); n.set(q[0] - c[0], q[1] - c[1], q[2] - c[2]);
    if (s > 2) { // spread the inner rows so that the bevel gets its own ring
      for (let a = 0; a < 3; a++) if (Math.abs(q[a]) < H[a] * 0.99 && Math.abs(q[a]) > 1e-6) { q[a] = Math.sign(q[a]) * (H[a] - r * 0.4); c[a] = clamp(q[a], -(H[a] - r), H[a] - r); } n.set(q[0] - c[0], q[1] - c[1], q[2] - c[2]); }
    if (n.lengthSq() < 1e-14) n.fromBufferAttribute(N, i); n.normalize(); P.setXYZ(i, c[0] + n.x * r, c[1] + n.y * r, c[2] + n.z * r); N.setXYZ(i, n.x, n.y, n.z); }
  return g;
}
export const tube = (pts, r, seg = 24, rad = 8, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => p.isVector3 ? p : V(p[0], p[1], p[2])), closed, 'centripetal'), seg, r, rad, closed);
const cyl = (r0, r1, h, n = 16, open = false) => new THREE.CylinderGeometry(r0, r1, h, n, 1, open), lathe = (pts, n = 20) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(p[0], p[1])), n);
const link = (a, b) => { const A = V(...a), B = V(...b), d = B.clone().sub(A), l = d.length(); return [l, new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize()), V(1, 1, 1))]; };

// ---- shared gear atlas --------------------------------------------------------------------------
export const C = { white: '#eceae4', cream: '#ded8c9', navy: '#1c2748', maroon: '#7a1c30', red: '#c0222c', steel: '#9a9ea4', dark: '#2b2d31', grey: '#7b7e82', yellow: '#e3b52a', black: '#17181a', bag: '#1f2f57' };
let atlas = null;
function gear() {
  if (atlas) return atlas; const A = new Atlas(1024, 1024), own = []; atlas = { A, own };
  const cloth = (key, hex, w, h, f) => A.cell(key, w, h, (c) => { const r = rng(key.length * 31 + 7); c.fillStyle = hex; c.fillRect(0, 0, w, h); for (let i = 0; i < w * h * 0.8; i++) { c.fillStyle = shade(hex, 0.94 + r() * 0.12); c.fillRect((r() * w * 2 | 0) / 2, (r() * h * 2 | 0) / 2, 0.5, 0.5 + r()); } if (f) f(c, r, w, h); });
  atlas.crest = cloth('crest', C.navy, 30, 34, (c) => { crest(c, 15, 14, 10.5, '#d9c795', '#22372f'); c.fillStyle = '#d9c795'; c.fillRect(5, 27.5, 20, 4.5); text(c, 'NITA', 15, 30, 3.8, '#22301f'); });
  atlas.badge = cloth('badge', C.white, 30, 30, (c) => { crest(c, 15, 13, 8.6, C.maroon, C.navy); });
  atlas.mark = cloth('mark', C.white, 40, 24, (c) => { text(c, 'NITA', 20, 9, 12, C.navy, { width: 30 }); text(c, 'SPORTS', 20, 18, 6, C.maroon, { width: 24 }); });
  atlas.pips = cloth('pips', C.white, 20, 26, (c) => { c.fillStyle = '#8d93a3'; for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) c.fillRect(3 + x * 2.5 + (y & 1), 12 + y * 2.2, 1.1, 0.7); crest(c, 10, 6, 2.6, C.navy, null); });
  atlas.cuff = cloth('cuff', C.navy, 48, 26, (c) => { for (const [y, h, k] of [[7, 3, C.maroon], [10, 1.6, C.white], [15, 1.6, C.white], [16.6, 3, C.maroon]]) { c.fillStyle = k; c.fillRect(0, y, 48, h); } c.fillStyle = C.navy; c.beginPath(); c.moveTo(12, 0); c.lineTo(34, 0); c.lineTo(28, 26); c.lineTo(18, 26); c.fill(); text(c, 'NITA', 23, 13, 7, C.white, { width: 11 }); });
  atlas.pad = cloth('pad', '#e9e6de', 30, 90, (c, r) => { for (let i = 0; i < 9; i++) { c.fillStyle = `rgba(178,112,58,${0.06 + r() * 0.12})`; for (let k = 0; k < 9; k++) c.fillRect(r() * 5 + 24 * r(), 14 + r() * 74, 1 + r() * 5, 1 + r() * 6); } });
  atlas.palm = cloth('palm', '#a8262b', 24, 30, (c) => { c.fillStyle = '#74161c'; for (let y = 0; y < 30; y += 2) for (let x = (y & 2) / 2; x < 24; x += 2) c.fillRect(x, y, 0.9, 0.9); });
  atlas.shell = cloth('shell', '#1d2a52', 32, 32, (c) => { c.fillStyle = 'rgba(8,12,32,.35)'; for (let x = 0; x < 32; x += 1.5) c.fillRect(x, 0, 0.5, 32); });
  atlas.lcd = A.cell('lcd', 34, 22, (c, w, h) => { c.fillStyle = '#101416'; c.fillRect(0, 0, w, h); ['SPEED', 'SWING', 'READY'].forEach((s, i) => text(c, s, 3, 5 + i * 6, 5, '#59e0d2', { align: 'left', font: 'Consolas,monospace' })); c.fillStyle = '#59e0d2'; for (let i = 0; i < 6; i++) c.fillRect(21 + i * 1.8, 3.4, 1.1, 3); c.fillRect(21, 10, 8, 1.6); });
  atlas.only = A.cell('only', 60, 8, (c, w, h) => { c.fillStyle = '#e6c321'; c.fillRect(0, 0, w, h); text(c, 'CRICKET BALLS ONLY', w / 2, 4.3, 5.6, '#1b1b1b', { width: 54 }); });
  atlas.unit = cloth('unit', '#3a3c40', 40, 44, (c) => { text(c, 'NITA', 20, 14, 12, C.white, { width: 30 }); text(c, 'SPORTS', 20, 23, 6.5, C.white, { width: 27 }); text(c, 'BOWLER', 20, 31, 6, '#d8d13b', { width: 22 }); });
  atlas.bagFront = cloth('bagFront', C.bag, 60, 34, (c) => { text(c, 'RNT', 42, 11, 10, C.white, { width: 20 }); text(c, 'CRICKET CLUB', 42, 18, 4, C.white, { width: 22, font: 'Arial' }); text(c, 'NITA', 9, 11, 6, C.white, { width: 11 }); text(c, '12', 24, 25, 15, C.white); c.fillStyle = C.white; c.fillRect(24, 0, 4, 9); });
  atlas.bagCrest = cloth('bagCrest', C.bag, 34, 40, (c) => { crest(c, 17, 14, 10, C.white, null); text(c, 'NITA', 17, 34, 9, C.white, { width: 22 }); });
  atlas.mesh = cloth('mesh', '#18244a', 30, 16, (c) => { c.fillStyle = '#34457a'; for (let y = 0; y < 16; y += 1.6) for (let x = 0; x < 30; x += 1.6) c.fillRect(x, y, 0.7, 0.7); });
  for (const k of Object.values(C)) A.solid(k); for (const k of ['#c9c4b8', '#e8902e', '#4e5156', '#8ea5b8', '#d8c7a2', '#64161f']) A.solid(k);
  const map = A.texture(); atlas.soft = new THREE.MeshStandardMaterial({ map, roughness: 0.82 }); atlas.gloss = new THREE.MeshStandardMaterial({ map, roughness: 0.38 }); atlas.metal = new THREE.MeshStandardMaterial({ map, roughness: 0.42, metalness: 0.55 }); atlas.glass = new THREE.MeshStandardMaterial({ map, roughness: 0.15, transparent: true, opacity: 0.45, depthWrite: false });
  own.push(map, atlas.soft, atlas.gloss, atlas.metal, atlas.glass); cache.set('#gear', { parts: [], own }); return atlas;
}
const model = (key, f) => keep(key, () => { const A = gear(), B = { soft: new Build(), gloss: new Build(), metal: new Build(), glass: new Build() }; f(B, A, (h) => A.A.solid(h)); const parts = []; for (const k in B) if (B[k].triangles) parts.push([B[k].geometry(), A[k]]); return { parts, own: parts.map((p) => p[0]) }; });

// ---- bat ---------------------------------------------------------------------------------------
const F = BAT.FACE_Z, Z0 = F - BAT.CROWN, HW = BAT.HW;
function batGeometry(lod) {
  const hi = !lod, p = [], n = [], u = [], ix = [], U = BAT_UV, H = BAT.BLADE, uvx = (x) => x / U.W, uvy = (y) => 1 - y / U.H;
  const strip = (pts, ys, q, prof, flip) => { // pts: cross-section points of one smooth panel, left to right in its uv region
    const o = p.length / 3, m = pts.length; let L = [0]; for (let i = 1; i < m; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const tot = L[m - 1];
    const at = (i, y) => prof(pts[i][0], pts[i][1], y);
    for (const y of ys) for (let i = 0; i < m; i++) {
      const a = at(i, y), i0 = Math.max(0, i - 1), i1 = Math.min(m - 1, i + 1), b0 = at(i0, y), b1 = at(i1, y), e = 0.004, c0 = at(i, Math.max(0, y - e)), c1 = at(i, Math.min(H, y + e)), y0 = Math.max(0, y - e), y1 = Math.min(H, y + e);
      const tx = [b1[0] - b0[0], 0, b1[1] - b0[1]], ty = [c1[0] - c0[0], y1 - y0, c1[1] - c0[1]]; let nx = tx[1] * ty[2] - tx[2] * ty[1], ny = tx[2] * ty[0] - tx[0] * ty[2], nz = tx[0] * ty[1] - tx[1] * ty[0]; const l = Math.hypot(nx, ny, nz) || 1, s = flip ? -1 : 1;
      p.push(a[0], y, a[1]); n.push(s * nx / l, s * ny / l, s * nz / l); u.push(uvx(mix(q[0], q[2], L[i] / tot)), uvy(mix(q[3], q[1], y / H)));
    }
    for (let j = 0; j < ys.length - 1; j++) for (let i = 0; i < m - 1; i++) { const a = o + j * m + i, b = a + 1, c = a + m, d = c + 1; if (flip) ix.push(a, d, b, a, c, d); else ix.push(a, b, d, a, d, c); }
  };
  const round = (y, r, k) => y < r ? r - Math.sqrt(Math.max(0, r * r - (r - y) ** 2)) : H - y < k ? k - Math.sqrt(Math.max(0, k * k - (k - H + y) ** 2)) : 0;
  const prof = (x, z, y) => { const f = 1 - round(y, 0.007, 0.0075) / HW, e = Math.min(0.004, round(y, 0.004, 0.005)); let q = z; if (z < Z0 - BAT.EDGE - 1e-6) { const deep = Z0 - BAT.EDGE - z; q = z + deep * (0.55 * ss((y - H + 0.1) / 0.1) + 0.22 * ss((0.07 - y) / 0.07)); } return [x * f, q > 0 ? q - e : q + e]; };
  const ys = hi ? [0, 0.0012, 0.003, 0.006, 0.009, 0.02, 0.045, 0.07, 0.12, 0.2, 0.3, 0.4, 0.465, 0.49, 0.515, 0.54, 0.552, 0.557, 0.561, 0.5638, H] : [0, 0.009, 0.07, 0.465, 0.52, 0.552, H];
  const face = [], back = [], N = hi ? 12 : 4; for (let i = 0; i <= N; i++) { const x = mix(-HW, HW, i / N), t = Math.abs(x) / HW; face.push([x, Z0 + BAT.CROWN * (1 - ss((t - 0.35) / 0.65) * (t < 1 ? 0.96 : 1))]); }
  const zb = (t) => { const a = Z0 - BAT.EDGE, b = F - BAT.SPINE * 0.86, c = F - BAT.SPINE; if (t < 0.3) return mix(c, b, (t / 0.3) ** 1.35); const k = (t - 0.3) / 0.7; return mix(b, a, k) + 0.0018 * Math.sin(PI * k); };
  const K = hi ? [-1, -0.9, -0.78, -0.64, -0.5, -0.38, -0.27, -0.17, -0.08, 0, 0.08, 0.17, 0.27, 0.38, 0.5, 0.64, 0.78, 0.9, 1] : [-1, -0.65, -0.3, 0, 0.3, 0.65, 1]; for (const k of K) back.push([k * HW, zb(Math.abs(k))]);
  const edge = (s) => { const E = [], m = hi ? 6 : 2; for (let i = 0; i <= m; i++) { const t = i / m; E.push([s * (HW - 0.0016 * (2 * t - 1) ** 4), Z0 - BAT.EDGE * t]); } return E; };
  strip(face, ys, U.face, prof, false); strip(back.slice().reverse(), ys, U.back, prof, false); strip(edge(1), ys, U.er, prof, false); strip(edge(-1).reverse(), ys, U.el, prof, false);
  const ring = [...face, ...edge(1).slice(1), ...back.slice(0, -1).reverse(), ...edge(-1).reverse().slice(1, -1)];
  for (const y of [0, H]) { const o = p.length / 3, s = y ? 1 : -1; p.push(0, y, -0.004); n.push(0, s, 0); u.push(uvx(987), uvy(60)); for (const q of ring) { const a = prof(q[0], q[1], y); p.push(a[0], y, a[1]); n.push(0, s, 0); u.push(uvx(987 + a[0] * 480), uvy(60 + a[1] * 900)); } for (let i = 0; i < ring.length; i++) { const a = o + 1 + i, b = o + 1 + (i + 1) % ring.length; if (s > 0) ix.push(o, a, b); else ix.push(o, b, a); } }
  const y0 = H - 0.002, y1 = BAT.LEN, rn = hi ? 72 : 6, cn = hi ? 20 : 8, R = BAT.HANDLE_R, o = p.length / 3, G = U.grip; // handle: flared collar, spiral rubber, capped end
  const rad = (y) => { const c = ss((H + 0.035 - y) / 0.035) * 0.0048, cap = ss((y - (y1 - 0.028)) / 0.006) * 0.0016, e = y1 - y < 0.007 ? 0.007 - Math.sqrt(Math.max(0, 0.007 ** 2 - (0.007 - (y1 - y)) ** 2)) : 0; return R + c + cap - e; };
  const Yh = []; for (let j = 0; j <= rn; j++) Yh.push(mix(y0, y1 - 0.007, j / rn)); if (hi) Yh.push(y1 - 0.0045, y1 - 0.002, y1 - 0.0006); Yh.push(y1);
  Yh.forEach((y, j) => { for (let i = 0; i <= cn; i++) { const a = i / cn * PI * 2, sp = hi && y > H + 0.02 && y < y1 - 0.03 ? 0.00055 * Math.max(0, Math.sin(a + (y - H) / 0.0125 * PI * 2)) : 0, r = (y === y1 ? 0.004 : rad(y)) + sp, oval = 1 + 0.1 * ss((H + 0.06 - y) / 0.06), nx = Math.sin(a), nz = Math.cos(a), sl = (rad(Math.min(y1, y + 0.002)) - rad(y - 0.002)) / 0.004, l = Math.hypot(1, sl); p.push(nx * r * oval, y, nz * r); n.push(nx / l, -sl / l, nz / l); u.push(uvx(mix(G[2], G[0], (y - H) / (y1 - H) < 0 ? 0 : (y - H) / (y1 - H))), uvy(mix(G[1], G[3], (i / cn + 0.5) % 1.0001))); } });
  // the uv seam sits at the back of the handle: shift the start angle by half a turn
  for (let j = 0; j < Yh.length; j++) for (let i = 0; i <= cn; i++) { const k = (o + j * (cn + 1) + i) * 3, a = i / cn * PI * 2 + PI, r = Math.hypot(p[k], p[k + 2]), nr = Math.hypot(n[k], n[k + 2]); p[k] = Math.sin(a) * r; p[k + 2] = Math.cos(a) * r; n[k] = Math.sin(a) * nr; n[k + 2] = Math.cos(a) * nr; u[(o + j * (cn + 1) + i) * 2 + 1] = uvy(mix(G[1], G[3], i / cn)); }
  for (let j = 0; j < Yh.length - 1; j++) for (let i = 0; i < cn; i++) { const a = o + j * (cn + 1) + i, b = a + 1, c = a + cn + 1, d = c + 1; ix.push(a, b, d, a, d, c); }
  const oc = p.length / 3; p.push(0, y1, 0); n.push(0, 1, 0); u.push(uvx(G[0] + 4), uvy(1900)); for (let i = 0; i <= cn; i++) { const a = i / cn * PI * 2; p.push(Math.sin(a) * 0.0045, y1, Math.cos(a) * 0.0045); n.push(0, 1, 0); u.push(uvx(G[0] + 4), uvy(1900)); } for (let i = 0; i < cn; i++) ix.push(oc, oc + 1 + i, oc + 2 + i);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
/** One draw call. Options: lod 1 = light geometry for distant players. */
export function makeBat(variant = 'classic', { lod = 0 } = {}) {
  const geo = keep('batgeo' + lod, () => { const g = batGeometry(lod); return { g, parts: [], own: [g] }; }).g;
  const m = keep('batmat' + variant, () => { const t = batTextures(variant), coat = /power|captain|midnight/.test(variant), mat = new THREE.MeshStandardMaterial({ map: t.map, bumpMap: t.orm, bumpScale: 0.0009, roughnessMap: t.orm, roughness: 1, metalness: 0 }); if (coat) mat.envMapIntensity = 1.2; return { mat, parts: [], own: [mat, t.map, t.orm] }; }).mat;
  return instance({ parts: [[geo, m]] }, 'bat-' + variant);
}

// ---- balls, stumps, bails ----------------------------------------------------------------------
function ballGeometry(kind) {
  const R = BALLS[kind].r, seam = BALLS[kind].seam > 0.5 || kind === 'soft', nx = 48, lat = [0]; if (seam) lat.push(0.02, 0.05, 0.075, 0.1, 0.135, 0.165, 0.2, 0.235, 0.27, 0.3, 0.33); else lat.push(0.12, 0.25);
  const s = lat[lat.length - 1], more = seam ? 11 : 12; for (let i = 1; i <= more; i++) lat.push(mix(s, PI / 2, i / more)); const L = lat.slice(1).reverse().map((x) => -x).concat(lat), p = [], n = [], u = [], ix = [];
  const up = (a) => { if (!seam) return 0; a = Math.abs(a); const k = 0.00075; return kind === 'soft' ? k * (1 - ss((a - 0.05) / 0.06)) : k * (1 - ss((a - 0.1) / 0.05)) + 0.0006 * Math.exp(-(((a - 0.27) / 0.024) ** 2)) + 0.0003 * Math.exp(-(((a - 0.165) / 0.02) ** 2)) - 0.0007 * Math.exp(-((a / 0.018) ** 2)); };
  for (const a of L) for (let i = 0; i <= nx; i++) { const t = i / nx * PI * 2, r = R + up(a), d = (up(a + 0.01) - up(a - 0.01)) / 0.02 / R, c = Math.cos(a), q = Math.sin(a), l = Math.hypot(1, d), nr = (c + d * q) / l, ny = (q - d * c) / l; p.push(c * Math.cos(t) * r, q * r, -c * Math.sin(t) * r); n.push(nr * Math.cos(t), ny, -nr * Math.sin(t)); u.push(i / nx, 0.5 + a / PI); }
  for (let j = 0; j < L.length - 1; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; if (j) ix.push(a, b, d); if (j < L.length - 2) ix.push(a, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeBoundingSphere(); return g;
}
export function makeBall(kind = 'red') {
  if (!BALLS[kind]) kind = 'red';
  return instance(keep('ball' + kind, () => { const t = ballTextures(kind), g = ballGeometry(kind), mat = new THREE.MeshStandardMaterial({ map: t.map, bumpMap: t.orm, bumpScale: kind === 'tennis' ? 0.0012 : 0.0007, roughnessMap: t.orm, roughness: 1 }); return { parts: [[g, mat]], own: [g, mat, t.map, t.orm] }; }), 'ball-' + kind);
}
const timber = () => keep('timber', () => { const map = timberTexture(), mat = new THREE.MeshStandardMaterial({ map, roughness: 0.58 }); return { mat, parts: [], own: [map, mat] }; }).mat;
/** Foot at the origin on the ground, top at WICKET.H; the steel-tipped spike is below y = 0. */
export function makeStump() { return instance(keep('stump', () => { const r = WICKET.R, h = WICKET.H, g = lathe([[0, -0.1], [0.004, -0.092], [r * 0.82, -0.034], [r * 0.86, -0.03], [r, -0.028], [r, 0.004], [r, h * 0.33], [r, h * 0.66], [r, h - 0.022], [r - 0.0014, h - 0.0205], [r - 0.0014, h - 0.0165], [r, h - 0.015], [r, h - 0.002], [r - 0.002, h], [0.0052, h], [0.005, h - 0.005], [0, h - 0.005]], 20), P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setY(i, P.getY(i) / h); return { parts: [[g, timber()]], own: [g] }; }), 'stump'); }
/** Turned bail, its long axis on local x, origin in the middle. */
export function makeBail() { return instance(keep('bail', () => { const l = WICKET.BAIL_L / 2, a = WICKET.BAIL_R, pts = [[0, -l], [0.0034, -l], [0.0042, -l + 0.002], [0.0042, -0.031]]; for (const c of [-0.022, -0.0075, 0.0075, 0.022]) pts.push([a * 0.72, c - 0.0072], [a * 1.22, c - 0.0045], [a * 1.42, c], [a * 1.22, c + 0.0045], [a * 0.72, c + 0.0072]); pts.push([0.0042, 0.031], [0.0042, l - 0.002], [0.0034, l], [0, l]); const g = lathe(pts, 14); g.rotateZ(-PI / 2); return { parts: [[g, timber()]], own: [g] }; }), 'bail'); }

// ---- gloves ------------------------------------------------------------------------------------
const STYLES = { navy: ['#1c2748', '#7a1c30'], red: ['#a81f2b', '#1c2748'], blue: ['#1d55c4', '#123070'], black: ['#1a1b1e', '#1a1b1e'], gold: ['#c79a3e', '#17181a'] };
export const gloveStyle = (s) => STYLES[s] || STYLES.navy;
/** Open batting glove as on the sheet: fingers +y, back of the hand +z, origin in the palm. */
export function makeGlove(side = 1, style = 'navy') {
  const s = side === 'left' || side < 0 ? -1 : 1;
  return instance(model('glove' + s + style, (B, A, S) => {
    const [k1, k2] = gloveStyle(style), W = S(C.white), N = S(k1), R = S(k2), G = B.soft, put = (w, h, d, r, m, c, seg = 3) => G.geo(0, rbox(w, h, d, r, seg), c, m); G.at(M4(0, 0, 0, 0, 0, 0, s, 1, 1));
    put(0.092, 0.1, 0.03, 0.012, M4(0, -0.005, 0), W); put(0.088, 0.03, 0.014, 0.006, M4(0, -0.034, 0.018), W);
    const len = [0.078, 0.092, 0.098, 0.082]; for (let i = 0; i < 4; i++) { const x = -0.036 + i * 0.024, a = (1.5 - i) * -0.055, navy = i === 3; let y = 0.036; for (let j = 0; j < 3; j++) { const h = len[i] * [0.4, 0.33, 0.33][j]; put(0.0235, h + 0.002, 0.03 - j * 0.002, 0.0095, M4(x - Math.sin(a) * (y + h / 2 - 0.036), y + h / 2, 0.004 - j * 0.002, 0.08 * j, 0, a), navy ? N : W); if (!navy && j === 0) G.geo(0, new THREE.PlaneGeometry(0.017, 0.022), A.pips, M4(x, y + h * 0.5, 0.0197, 0, 0, a)); y += h; } }
    for (const q of [-1, 1]) { put(0.047, 0.016, 0.016, 0.006, M4(q * 0.0215, 0.019, 0.017, 0, 0, -q * 0.2), N); put(0.047, 0.004, 0.018, 0.002, M4(q * 0.0215, 0.0292, 0.0165, 0, 0, -q * 0.2), R, 2); put(0.047, 0.004, 0.018, 0.002, M4(q * 0.0215, 0.0088, 0.0165, 0, 0, -q * 0.2), R, 2); }
    G.geo(0, rbox(0.04, 0.03, 0.01, 0.004, 3), W, M4(-0.018, -0.012, 0.02)); G.geo(0, new THREE.PlaneGeometry(0.026, 0.026), A.badge, M4(-0.018, -0.012, 0.0256)); G.geo(0, rbox(0.036, 0.03, 0.01, 0.004, 3), W, M4(0.022, -0.012, 0.02)); G.geo(0, new THREE.PlaneGeometry(0.034, 0.02), A.mark, s > 0 ? M4(0.022, -0.012, 0.0256) : M4(0.022, -0.012, 0.0256, 0, 0, 0, -1, 1, 1));
    put(0.03, 0.05, 0.026, 0.01, M4(0.052, -0.012, -0.004, 0, 0, -0.42), W); put(0.025, 0.03, 0.026, 0.01, M4(0.069, 0.026, -0.006, 0, 0, -0.25), N); put(0.024, 0.027, 0.024, 0.01, M4(0.074, 0.05, -0.007, 0, 0, -0.12), N); put(0.026, 0.004, 0.027, 0.002, M4(0.0655, 0.0115, -0.006, 0, 0, -0.3), R, 2);
    put(0.076, 0.052, 0.042, 0.012, M4(0, -0.082, 0), S('#c9c4b8')); G.geo(0, rbox(0.08, 0.046, 0.046, 0.012, 3), N, M4(0, -0.074, 0)); G.geo(0, new THREE.PlaneGeometry(0.066, 0.04), A.cuff, M4(0, -0.074, 0.0235, 0, 0, 0, s, 1, 1)); G.at(null);
  }), 'glove');
}
/** Glove closed round a bat handle. Local frame: handle axis = y through the origin (little finger +y, index -y), wrist +z, back of the hand -x for a right hand. */
export const GRIP = Object.freeze({ WRIST: [0.02, 0.004, 0.078] });
export function gripGlove(B, bone, s, rect, seg = 3) { // rect: {white, band, trim, palm, badge}
  const R = BAT.HANDLE_R, x = -s, put = (w, h, d, r, m, c, k = seg) => B.geo(bone, rbox(w, h, d, r, k), c, m), lens = [0.0235, 0.0245, 0.0245, 0.0225];
  const wrap = (y, a, rad, len, th, hgt, c) => put(th, hgt, len, 0.0062, M4(x * Math.cos(a) * rad, y, -Math.sin(a) * rad, 0, x > 0 ? a : -a, 0), c);
  let y = -0.0505; for (let i = 0; i < 4; i++) { const h = lens[i] + 0.0015, c = y + h / 2; y += h; const band = i < 2; wrap(c, 0.4, R + 0.0215, 0.039, 0.032, h, rect.white); wrap(c, 1.1, R + 0.0205, 0.037, 0.031, h - 0.0008, band ? rect.band : rect.white); if (band) wrap(c, 0.735, R + 0.0225, 0.0045, 0.031, h + 0.0006, rect.trim); wrap(c, 1.88, R + 0.0165, 0.034, 0.027, h - 0.0012, rect.white); wrap(c, 2.68, R + 0.0125, 0.03, 0.021, h - 0.002, rect.palm); wrap(c, 3.38, R + 0.01, 0.022, 0.017, h - 0.003, rect.white); wrap(c, 3.98, R + 0.0095, 0.018, 0.015, h - 0.004, rect.white); }
  put(0.036, 0.1, 0.076, 0.011, M4(x * (R + 0.0195), 0, 0.027), rect.white);                      // back of the hand
  put(0.014, 0.096, 0.018, 0.006, M4(x * (R + 0.0385), 0, 0.003), rect.band); put(0.0135, 0.097, 0.005, 0.002, M4(x * (R + 0.0383), 0, 0.0145), rect.trim, 2); put(0.0135, 0.097, 0.005, 0.002, M4(x * (R + 0.0383), 0, -0.0085), rect.trim, 2);
  put(0.012, 0.047, 0.038, 0.005, M4(x * (R + 0.0372), 0.024, 0.037), rect.white); put(0.012, 0.045, 0.038, 0.005, M4(x * (R + 0.0372), -0.0238, 0.037), rect.white);
  B.geo(bone, new THREE.PlaneGeometry(0.03, 0.03), rect.badge, M4(x * (R + 0.0436), 0.024, 0.037, 0, x * PI / 2, 0));
  put(0.064, 0.094, 0.034, 0.012, M4(x * 0.014, 0, 0.064), rect.white); put(0.046, 0.09, 0.026, 0.01, M4(-x * 0.004, 0.002, 0.036), rect.palm); // heel over the wrist, palm behind the handle
  put(0.03, 0.046, 0.04, 0.011, M4(-x * 0.02, -0.024, 0.04, 0.25), rect.white); wrap(-0.036, -1.9, R + 0.021, 0.036, 0.027, 0.028, rect.band); wrap(-0.0405, -2.72, R + 0.0235, 0.034, 0.0245, 0.0255, rect.white); wrap(-0.038, -2.32, R + 0.0225, 0.005, 0.0275, 0.0275, rect.trim); // thumb
}
/** Keeper glove: fingers +y, palm +z. */
export function makeKeeperGlove(side = 1) {
  const s = side === 'left' || side < 0 ? -1 : 1;
  return instance(model('keeper' + s, (B, A, S) => {
    const W = S(C.white), N = S(C.navy), G = B.soft, put = (w, h, d, r, m, c, k = 3) => G.geo(0, rbox(w, h, d, r, k), c, m); G.at(M4(0, 0, 0, 0, 0, 0, s, 1, 1));
    put(0.108, 0.112, 0.034, 0.015, M4(0, 0, 0), W); G.geo(0, rbox(0.088, 0.088, 0.012, 0.0055, 3), A.palm, M4(-0.006, 0.004, 0.015));
    for (let i = 0; i < 4; i++) { const a = (1.5 - i) * -0.12, x = -0.041 + i * 0.027, l = [0.074, 0.086, 0.088, 0.078][i], P = (q, z) => M4(x - Math.sin(a) * -q * -1, 0.05 + q, z, -0.1, 0, a); put(0.028, l, 0.03, 0.011, P(l * 0.42, 0), i === 3 ? N : W); G.geo(0, rbox(0.02, l * 0.8, 0.01, 0.0045, 3), i > 1 ? N : A.palm, P(l * 0.44, 0.0125)); }
    put(0.034, 0.066, 0.034, 0.013, M4(0.064, 0.008, 0.006, 0, 0, -0.62), W); put(0.03, 0.05, 0.032, 0.012, M4(0.091, 0.048, 0.01, 0, 0, -0.2), N); G.geo(0, rbox(0.02, 0.038, 0.01, 0.0045, 3), A.palm, M4(0.09, 0.048, 0.022, 0, 0, -0.2));
    put(0.05, 0.075, 0.009, 0.004, M4(0.062, 0.05, 0.002, 0, 0, -0.38), N); for (let i = 0; i < 4; i++) put(0.05, 0.003, 0.011, 0.0014, M4(0.064, 0.028 + i * 0.014, 0.002, 0, 0, -0.38), W, 1); // webbing
    put(0.112, 0.062, 0.05, 0.014, M4(0, -0.078, 0), W); for (const e of [-1, 1]) { put(0.004, 0.062, 0.052, 0.002, M4(e * 0.0555, -0.078, 0), N, 2); } put(0.112, 0.006, 0.053, 0.0025, M4(0, -0.107, 0), N, 2); const tri = new THREE.Shape(); tri.moveTo(-0.048, -0.024); tri.lineTo(-0.004, -0.024); tri.lineTo(-0.048, 0.022); G.geo(0, new THREE.ExtrudeGeometry(tri, { depth: 0.002, bevelEnabled: false }), N, M4(0, -0.078, 0.0245)); G.at(null);
  }), 'keeper-glove');
}

// ---- pads --------------------------------------------------------------------------------------
/** Leg guard shape shared by the studio piece, the first-person legs and the cast. Front = +z, y = 0 at the instep, w = half width. */
export function padParts(B, bone, c, m, { w = 0.105, h = 0.62, d = 0.075, seg = 3, straps = true, knee = 0.36, side = 1 } = {}) { // c: {pad, pipe, strap, metal, dark}
  const old = B.m; B.at(old && m ? old.clone().multiply(m) : m || old); const put = (a, b, e, r, q, k, g = seg) => B.geo(bone, rbox(a, b, e, r, g), k, q), n = 5, cw = w * 2 / n, arc = (x) => d - (x / w) ** 2 * 0.032, tilt = (x) => x / w * 0.42, arch = (x) => h - 0.095 * (1 - Math.sqrt(Math.max(0, 1 - Math.abs(x / w) ** 2.3)));
  for (let i = 0; i < n; i++) { const x = (i - 2) * cw * 0.98, lo = i === 2 ? 0.085 : i === 1 || i === 3 ? 0.062 : 0.012, y1 = knee - 0.02; put(cw * 1.04, y1 - lo, 0.04, 0.0135, M4(x, (y1 + lo) / 2, arc(x) - 0.018, 0, tilt(x)), c.pad); const t = Math.abs(x) / w, top = arch(x) - 0.007, y0 = knee + 0.095; put(cw * 1.04, top - y0, 0.038, 0.0135, M4(x, (top + y0) / 2, arc(x) - 0.016, -0.1, tilt(x)), c.pad); }
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const x = (i - 1) * w * 0.7; put(w * 0.76, 0.041, 0.052, 0.017, M4(x, knee + j * 0.0395, arc(x) - 0.01 + (j === 1 ? 0.004 : 0), 0, tilt(x) * 0.95), c.pad); }
  put(w * 0.95, 0.075, 0.03, 0.013, M4(0, 0.098, arc(0) - 0.006), c.pad); for (const s of [-1, 1]) { put(0.014, h * 0.74, d + 0.05, 0.006, M4(s * w * 0.985, h * 0.43, d * 0.1, 0, s * 0.08), c.pad, 2); put(0.017, 0.007, d + 0.05, 0.003, M4(s * w * 0.985, 0.012, d * 0.1, 0, s * 0.08), c.pipe, 1); }
  const P = []; for (let i = 0; i <= 10; i++) { const a = i / 10 * 2 - 1, x = a * w * 1.0; P.push([x, arch(x) - 0.001, arc(x) - 0.034]); } P.unshift([-w, knee + 0.11, arc(w) - 0.02]); P.push([w, knee + 0.11, arc(w) - 0.02]); B.geo(bone, tube(P, 0.0052, seg > 2 ? 26 : 10, seg > 2 ? 6 : 4), c.pipe);
  B.geo(bone, tube([[-w * 0.96, 0.014, arc(w) - 0.012], [-w * 0.72, 0.012, arc(w * 0.7) - 0.008], [-w * 0.45, 0.05, arc(w * 0.4) - 0.008], [0, 0.068, arc(0) - 0.004], [w * 0.45, 0.05, arc(w * 0.4) - 0.008], [w * 0.72, 0.012, arc(w * 0.7) - 0.008], [w * 0.96, 0.014, arc(w) - 0.012]], 0.0048, seg > 2 ? 24 : 9, seg > 2 ? 6 : 4), c.pipe);
  const sh = new THREE.Shape(); sh.moveTo(-w, 0.012); sh.lineTo(-w * 0.72, 0.014); sh.quadraticCurveTo(-w * 0.4, 0.068, 0, 0.068); sh.quadraticCurveTo(w * 0.4, 0.068, w * 0.72, 0.014); sh.lineTo(w, 0.012); for (let i = 10; i >= 0; i--) sh.lineTo((i / 5 - 1) * w, arch((i / 5 - 1) * w)); sh.closePath();
  const bk = new THREE.ShapeGeometry(sh, 6), bp = bk.attributes.position; for (let i = 0; i < bp.count; i++) bp.setZ(i, arc(bp.getX(i)) - 0.03); const bu = bk.attributes.uv; for (let i = 0; i < bu.count; i++) bu.setXY(i, bp.getX(i) / w / 2 + 0.5, bp.getY(i) / h); B.geo(bone, bk, c.pad);
  if (straps) for (const y of [0.14, 0.27, 0.45]) { put(w * 1.9, 0.026, 0.006, 0.002, M4(0, y, -d * 0.86), c.strap, 1); for (const s of [-1, 1]) put(0.006, 0.026, d * 0.6, 0.002, M4(s * w * 0.95, y, -d * 0.6), c.strap, 1); put(0.012, 0.034, 0.03, 0.003, M4(side * w * 1.04, y, -d * 0.2), c.metal, 2); }
  B.at(old);
}
export function makePad(side = 1, { compact = false } = {}) { const s = side === 'left' || side < 0 ? -1 : 1; return instance(model('pad' + s + compact, (B, A, S) => padParts(B.soft, 0, { pad: A.pad, pipe: S(compact ? C.navy : C.maroon), strap: S(C.cream), metal: S(C.navy) }, null, { side: s, h: compact ? 0.52 : 0.62, w: compact ? 0.088 : 0.105, knee: compact ? 0.33 : 0.38 })), 'pad'); }

// ---- helmet ------------------------------------------------------------------------------------
/** Origin = centre of the head, front +z. */
export function makeHelmet() {
  return instance(model('helmet', (B, A, S) => {
    const N = S(C.navy), D = S('#17181a'), g = new THREE.SphereGeometry(1, 40, 20, 0, PI * 2, 0, PI * 0.56), P = g.attributes.position, nrm = V(0, 0, 0), shape = (x, y, z) => { const f = z > 0 ? 0.135 : 0.148, side = Math.abs(x) > 0.7 && y < 0.1 ? 0.004 : 0; return [x * (0.122 + side), y * 0.145 + 0.012, z * f]; };
    for (let i = 0; i < P.count; i++) { const q = shape(P.getX(i), P.getY(i), P.getZ(i)); P.setXYZ(i, q[0], q[1], q[2]); } g.computeVertexNormals(); void nrm; B.gloss.geo(0, g, A.shell);
    const inner = new THREE.SphereGeometry(1, 24, 10, 0, PI * 2, 0, PI * 0.56); inner.scale(-0.113, 0.136, 0.13); inner.translate(0, 0.008, 0); B.soft.geo(0, inner, D);
    B.gloss.geo(0, tube([[0, 0.05, -0.143], [0, 0.12, -0.09], [0, 0.158, 0], [0, 0.118, 0.085], [0, 0.03, 0.134]], 0.0045, 30, 6), N); for (const s of [-1, 1]) B.gloss.geo(0, tube([[s * 0.05, 0.04, -0.137], [s * 0.056, 0.11, -0.085], [s * 0.06, 0.14, 0], [s * 0.056, 0.105, 0.08], [s * 0.05, 0.03, 0.127]], 0.003, 24, 5), N);
    B.gloss.geo(0, lathe([[0, 0.165], [0.008, 0.164], [0.01, 0.158], [0.012, 0.154]], 12), N);
    const pk = new THREE.BufferGeometry(), pp = [], pn = [], pu = [], pi = [], K = 18; for (let i = 0; i <= K; i++) for (const e of [0, 1]) for (const l of [0, 1]) { const a = mix(-1.32, 1.32, i / K), out = e * 0.052 * Math.cos(a * 1.1) ** 0.6 || 0, x = Math.sin(a) * (0.121 + out * 0.6), z = Math.cos(a) * 0.133 + out; pp.push(x, 0.008 - e * 0.013 * Math.cos(a) - l * 0.007, z); pn.push(0, l ? -1 : 1, 0.25); pu.push(i / K, e); }
    for (let i = 0; i < K; i++) { const o = i * 4; pi.push(o, o + 2, o + 4, o + 2, o + 6, o + 4, o + 1, o + 5, o + 3, o + 3, o + 5, o + 7, o + 2, o + 3, o + 6, o + 3, o + 7, o + 6); } pk.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); pk.setAttribute('normal', new THREE.Float32BufferAttribute(pn, 3)); pk.setAttribute('uv', new THREE.Float32BufferAttribute(pu, 2)); pk.setIndex(pi); pk.computeVertexNormals(); B.gloss.geo(0, pk, A.shell);
    B.gloss.geo(0, tube([[-0.126, 0.004, 0.02], [-0.1, 0.002, 0.092], [0, -0.0, 0.1375], [0.1, 0.002, 0.092], [0.126, 0.004, 0.02]], 0.005, 30, 6), N);
    for (const s of [-1, 1]) { B.gloss.geo(0, rbox(0.016, 0.105, 0.09, 0.008, 3), A.shell, M4(s * 0.12, -0.045, -0.02)); B.soft.geo(0, rbox(0.012, 0.09, 0.075, 0.006, 3), D, M4(s * 0.109, -0.048, -0.018)); B.metal.geo(0, cyl(0.007, 0.007, 0.012, 12), S(C.steel), M4(s * 0.13, -0.02, 0.012, 0, 0, PI / 2)); B.metal.geo(0, cyl(0.007, 0.007, 0.012, 12), S(C.steel), M4(s * 0.13, -0.05, 0.012, 0, 0, PI / 2)); }
    const st = S(C.steel), bar = (y, w, z, r = 0.0026) => B.metal.geo(0, tube([[-0.13, y + 0.004, 0.004], [-w, y, z * 0.62], [-w * 0.55, y - 0.001, z * 0.93], [0, y - 0.002, z], [w * 0.55, y - 0.001, z * 0.93], [w, y, z * 0.62], [0.13, y + 0.004, 0.004]], r, 30, 6), st);
    bar(-0.045, 0.118, 0.172); bar(-0.093, 0.112, 0.17); B.metal.geo(0, tube([[-0.13, -0.05, 0.004], [-0.116, -0.1, 0.075], [-0.07, -0.142, 0.125], [0, -0.152, 0.138], [0.07, -0.142, 0.125], [0.116, -0.1, 0.075], [0.13, -0.05, 0.004]], 0.0032, 34, 6), st);
    for (const x of [-0.092, -0.034, 0.034, 0.092]) { const k = 1 - Math.abs(x) * 2.4; B.metal.geo(0, tube([[x, -0.043, 0.172 * (0.55 + 0.45 * k) + 0.012], [x * 0.97, -0.093, 0.17 * (0.55 + 0.45 * k) + 0.012], [x * 0.85, -0.146 + Math.abs(x) * 0.16, 0.136 * (0.7 + 0.3 * k)]], 0.0023, 10, 6), st); }
    B.soft.geo(0, tube([[-0.112, -0.07, 0.0], [-0.09, -0.115, 0.05], [0, -0.135, 0.088], [0.09, -0.115, 0.05], [0.112, -0.07, 0.0]], 0.0105, 26, 8), N); B.gloss.geo(0, rbox(0.044, 0.05, 0.004, 0.0018, 2), A.crest, M4(0, 0.062, 0.1262, -0.5));
  }), 'helmet');
}

// ---- bowling machine: front (delivery side) +z, origin on the ground --------------------------------
export function makeBowlingMachine() {
  return instance(model('machine', (B, A, S) => {
    const G = S(C.grey), D = S(C.dark), Y = S(C.yellow), K = S(C.black), st = S(C.steel), m = B.metal, q = B.gloss, bar = (a, b, r, c, n = 12, bd = m) => { const [l, M] = link(a, b); bd.geo(0, cyl(r, r, l, n), c, M); };
    for (const [x, z] of [[-0.46, 0.2], [0.46, 0.2], [0, -0.5]]) { bar([x * 0.12, 0.61, z * 0.12], [x, 0.03, z], 0.019, D); bar([x * 0.9, 0.09, z * 0.9], [x * 1.02, 0.002, z * 1.02], 0.027, K, 14, q); m.geo(0, rbox(0.05, 0.07, 0.05, 0.008, 3), D, M4(x * 0.15, 0.6, z * 0.15)); }
    m.geo(0, rbox(0.17, 0.05, 0.17, 0.012), D, M4(0, 0.625, 0)); bar([0, 0.42, 0], [0, 0.6, 0], 0.024, st); m.geo(0, rbox(0.075, 0.03, 0.075, 0.006), st, M4(0, 0.43, 0)); m.geo(0, rbox(0.085, 0.42, 0.085, 0.008), D, M4(0, 0.8, -0.03)); m.geo(0, rbox(0.066, 0.56, 0.066, 0.004), st, M4(0, 1.26, -0.03)); for (let i = 0; i < 9; i++) { m.geo(0, cyl(0.006, 0.006, 0.0672, 8), K, M4(0, 1.03 + i * 0.022, -0.03, PI / 2)); m.geo(0, cyl(0.006, 0.006, 0.0672, 8), K, M4(0, 1.03 + i * 0.022, -0.03, 0, 0, PI / 2)); }
    q.geo(0, rbox(0.2, 0.27, 0.16, 0.03, 3), D, M4(0, 0.79, 0.07)); q.geo(0, new THREE.PlaneGeometry(0.16, 0.18), A.unit, M4(0, 0.79, 0.1505)); q.geo(0, cyl(0.085, 0.085, 0.27, 24), D, M4(0, 0.77, 0.0, 0, 0, PI / 2)); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; q.geo(0, rbox(0.09, 0.009, 0.022, 0.003, 1), G, M4(0.125, 0.77 + Math.cos(a) * 0.088, Math.sin(a) * 0.088, a)); } q.geo(0, cyl(0.07, 0.06, 0.03, 20), K, M4(0.185, 0.77, 0, 0, 0, -PI / 2)); q.geo(0, cyl(0.035, 0.035, 0.003, 20), Y, M4(0, 0.9, 0.15, PI / 2, 0, 0, 1, 1, 0.55));
    bar([-0.1, 0.69, 0.03], [-0.2, 0.69, 0.03], 0.008, st); bar([-0.2, 0.69, 0.03], [-0.3, 0.69, 0.03], 0.014, K, 10, q);
    // head: two wheels, frame, two barrels, tilted a little down the pitch
    m.geo(0, rbox(0.13, 0.05, 0.15, 0.008), D, M4(0, 1.2, 0.03)); m.geo(0, rbox(0.12, 0.2, 0.2, 0.014), G, M4(0, 1.3, 0.09, 0.5)); m.geo(0, rbox(0.1, 0.14, 0.12, 0.012), G, M4(0, 1.47, 0.03, 0.55)); bar([-0.2, 1.21, 0.14], [0.2, 1.21, 0.14], 0.017, st); m.geo(0, rbox(0.05, 0.022, 0.2, 0.006), Y, M4(0, 1.08, 0.17)); m.geo(0, rbox(0.028, 0.1, 0.02, 0.005), Y, M4(0, 1.13, 0.2)); for (const y of [1.445, 1.405]) m.geo(0, rbox(0.13, 0.02, 0.05, 0.006), Y, M4(0, y, 0.12, 0.5));
    for (const s of [-1, 1]) { q.geo(0, lathe([[0.088, -0.045], [0.128, -0.048], [0.141, -0.04], [0.146, -0.026], [0.142, -0.022], [0.147, -0.016], [0.147, -0.003], [0.143, 0], [0.147, 0.003], [0.147, 0.016], [0.142, 0.022], [0.146, 0.026], [0.141, 0.04], [0.128, 0.048], [0.088, 0.045]], 36), Y, M4(s * 0.165, 1.21, 0.14, 0, 0, PI / 2)); m.geo(0, lathe([[0, 0.02], [0.03, 0.02], [0.034, 0.008], [0.074, 0.01], [0.09, 0.034], [0.09, -0.034], [0.074, -0.01], [0, -0.01]].reverse(), 28), G, M4(s * 0.165, 1.21, 0.14, 0, 0, -s * PI / 2)); m.geo(0, cyl(0.02, 0.02, 0.06, 14), st, M4(s * 0.19, 1.21, 0.14, 0, 0, PI / 2)); m.geo(0, rbox(0.014, 0.03, 0.17, 0.005), st, M4(s * 0.224, 1.22, 0.07, -0.1)); }
    const cup = (r0, r1, l, M) => { m.geo(0, lathe([[r0 * 0.5, 0], [r0, 0.004], [mix(r0, r1, 0.4), l * 0.42], [r1 * 0.98, l * 0.56], [r1, l], [r1 - 0.006, l], [r1 * 0.94 - 0.005, l * 0.56], [r0 * 0.62, l * 0.12], [0, l * 0.1]], 28), G, M); q.geo(0, new THREE.CircleGeometry(r0 * 0.62, 18), K, M.clone().multiply(M4(0, l * 0.13, 0, -PI / 2))); };
    cup(0.05, 0.088, 0.17, M4(0, 1.33, 0.18, PI / 2 - 0.1)); cup(0.05, 0.088, 0.18, M4(0, 1.53, 0.09, 1.02));
    const hop = (w0, d0, w1, d1, y0, y1, t, c) => { const a = [[-w0, -d0], [w0, -d0], [w0, d0], [-w0, d0]], b = [[-w1, -d1], [w1, -d1], [w1, d1], [-w1, d1]], p = [], nn = [], ix = []; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, o = p.length / 3, v = [[a[i][0], y0, a[i][1]], [a[j][0], y0, a[j][1]], [b[j][0], y1, b[j][1]], [b[i][0], y1, b[i][1]]]; const e = V(...v[1]).sub(V(...v[0])), f = V(...v[3]).sub(V(...v[0])), k = f.cross(e).normalize().multiplyScalar(t); v.forEach((x) => { p.push(...x); nn.push(k.x, k.y, k.z); }); if (t > 0) ix.push(o, o + 2, o + 1, o, o + 3, o + 2); else ix.push(o, o + 1, o + 2, o, o + 2, o + 3); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setIndex(ix); m.geo(0, g, c, M4(0, 0, -0.05)); };
    hop(0.13, 0.1, 0.215, 0.215, 1.575, 1.84, 1, G); hop(0.124, 0.094, 0.205, 0.205, 1.58, 1.84, -1, S('#4e5156')); m.geo(0, rbox(0.25, 0.012, 0.19, 0.004), G, M4(0, 1.575, -0.05)); for (const s of [-1, 1]) { m.geo(0, rbox(0.46, 0.014, 0.026, 0.006), G, M4(0, 1.845, -0.05 + s * 0.218)); m.geo(0, rbox(0.026, 0.014, 0.46, 0.006), G, M4(s * 0.218, 1.845, -0.05)); } m.geo(0, rbox(0.15, 0.035, 0.1, 0.006), D, M4(0, 1.55, -0.04)); q.geo(0, new THREE.PlaneGeometry(0.27, 0.036), A.only, M4(0, 1.8, -0.262, 0, PI, 0).multiply(M4(0, 0, 0, 0.3)));
    q.geo(0, rbox(0.23, 0.22, 0.07, 0.01), G, M4(0, 1.31, -0.14)); q.geo(0, new THREE.PlaneGeometry(0.15, 0.09), A.lcd, M4(0, 1.355, -0.1757, 0, PI, 0)); q.geo(0, cyl(0.022, 0.024, 0.022, 18), K, M4(0, 1.255, -0.185, PI / 2)); q.geo(0, rbox(0.026, 0.034, 0.014, 0.003, 2), S(C.red), M4(-0.075, 1.257, -0.178)); q.geo(0, rbox(0.026, 0.034, 0.014, 0.003, 2), K, M4(0.075, 1.257, -0.178));
    const coil = []; for (let i = 0; i <= 70; i++) { const a = i / 14 * PI * 2; coil.push([-0.09 - (i % 14) * 0.0009 - Math.floor(i / 14) * 0.008, 0.76 - 0.13 * Math.cos(a) * (1 - i * 0.0012), -0.12 + 0.075 * Math.sin(a)]); } coil.push([-0.12, 0.6, -0.12], [-0.12, 0.55, -0.12]); q.geo(0, tube(coil, 0.0062, 150, 6), K); q.geo(0, cyl(0.018, 0.024, 0.05, 12), K, M4(-0.12, 0.53, -0.12)); bar([-0.05, 0.9, -0.08], [-0.13, 0.9, -0.12], 0.008, st);
    q.geo(0, tube([[0.09, 1.21, -0.15], [0.13, 0.95, -0.17], [0.2, 0.7, -0.12], [0.1, 0.5, -0.06], [0.03, 0.62, -0.05]], 0.0065, 40, 6), K);
  }), 'bowling-machine');
}

// ---- kit bag: standing upright, front +z, origin on the ground ---------------------------------------
export function makeKitBag() {
  const g = instance(model('bag', (B, A, S) => {
    const N = S(C.bag), W = S(C.white), K = S(C.black), D = S('#17181a'), c = B.soft, put = (w, h, d, r, m, k, b = c, s = 3) => b.geo(0, rbox(w, h, d, r, s), k, m), pipe = (pts, cl = true) => c.geo(0, tube(pts, 0.0045, 60, 5, cl), W), frame = (w, h, z, y, x = 0, r = 0.03) => { const P = [], a = w / 2 - r, b = h / 2 - r; for (let i = 0; i < 20; i++) { const t = i / 20 * PI * 2 + PI / 4, q = Math.floor(i / 5), cx = [a, -a, -a, a][q], cy = [b, b, -b, -b][q], s = q * PI / 2 + (i % 5) / 4 * PI / 2; void t; P.push([x + cx + Math.cos(s) * r, y + cy + Math.sin(s) * r, z]); } pipe(P); };
    put(0.44, 0.09, 0.34, 0.02, M4(0, 0.07, 0), K, B.gloss); put(0.44, 0.82, 0.34, 0.035, M4(0, 0.5, 0), N); frame(0.43, 0.81, 0.171, 0.5); frame(0.43, 0.81, -0.171, 0.5); for (const s of [-1, 1]) { c.geo(0, cyl(0.045, 0.045, 0.03, 20), K, M4(s * 0.215, 0.05, -0.13, 0, 0, PI / 2)); B.metal.geo(0, cyl(0.02, 0.02, 0.034, 12), S(C.steel), M4(s * 0.215, 0.05, -0.13, 0, 0, PI / 2)); } put(0.06, 0.05, 0.03, 0.008, M4(-0.13, 0.025, 0.16), K, B.gloss); put(0.06, 0.05, 0.03, 0.008, M4(0.13, 0.025, 0.16), K, B.gloss);
    put(0.38, 0.22, 0.04, 0.016, M4(0, 0.77, 0.172), N); c.geo(0, new THREE.PlaneGeometry(0.36, 0.2), A.bagFront, M4(0, 0.77, 0.1925)); frame(0.38, 0.22, 0.188, 0.77); for (const s of [-1, 1]) put(0.09, 0.045, 0.03, 0.01, M4(s * 0.045, 0.885, 0.178, 0.25, 0, -s * 0.42), N);
    put(0.33, 0.44, 0.07, 0.025, M4(-0.035, 0.38, 0.19), N); frame(0.32, 0.43, 0.2255, 0.38, -0.035); put(0.31, 0.27, 0.05, 0.02, M4(-0.04, 0.265, 0.235, 0.12), N); { const P = []; for (const [x, y] of [[-0.19, 0.39], [-0.06, 0.375], [0.11, 0.385], [0.11, 0.15], [-0.19, 0.15]]) P.push([x, y, 0.262 + (y - 0.265) * 0.12]); pipe(P); } c.geo(0, new THREE.PlaneGeometry(0.105, 0.124), A.bagCrest, M4(-0.05, 0.27, 0.2615, 0.12));
    for (let i = 0; i < 4; i++) put(0.034, 0.12 - Math.abs(i - 1.6) * 0.012, 0.034, 0.014, M4(-0.12 + i * 0.036, 0.45 + (i === 1 || i === 2 ? 0.01 : 0), 0.236, -0.1, 0, (1.5 - i) * 0.09), S(C.cream));
    c.geo(0, new THREE.PlaneGeometry(0.15, 0.176), A.bagCrest, M4(0.2215, 0.52, 0.02, 0, PI / 2)); put(0.02, 0.2, 0.3, 0.008, M4(0.222, 0.24, 0), A.mesh); put(0.024, 0.012, 0.31, 0.005, M4(0.223, 0.34, 0), N); put(0.026, 0.035, 0.27, 0.01, M4(0.221, 0.68, -0.005), W);
    for (const [y, z] of [[0.82, 0.07], [0.79, -0.06]]) put(0.075, 0.3, 0.12, 0.03, M4(0.205, y - 0.02, z, 0.04), A.pad); B.glass.geo(0, lathe([[0, 0], [0.034, 0.002], [0.036, 0.02], [0.036, 0.15], [0.03, 0.17], [0.018, 0.182], [0, 0.182]], 20), S('#8ea5b8'), M4(0.262, 0.12, 0.09)); c.geo(0, cyl(0.02, 0.024, 0.035, 16), K, M4(0.262, 0.318, 0.09));
    c.geo(0, tube([[-0.07, 0.9, 0], [-0.055, 0.955, 0], [0.055, 0.955, 0], [0.07, 0.9, 0]], 0.013, 24, 8), N); for (const s of [-1, 1]) c.geo(0, tube([[s * 0.11, 0.86, -0.17], [s * 0.13, 0.84, -0.25], [s * 0.13, 0.6, -0.275], [s * 0.13, 0.36, -0.22], [s * 0.12, 0.3, -0.17]], 0.02, 30, 6), N); void D;
  }), 'kit-bag'), bat = makeBat('classic'); bat.position.set(0.2, 0.34, 0.0); bat.rotation.set(0.12, 1.3, -0.1); g.add(bat);
  for (const z of [0.005, -0.075]) { const b = makeBall('red'); b.position.set(0.262, 0.16, z); b.rotation.set(0.6, z * 9, 1); g.add(b); } return g;
}
