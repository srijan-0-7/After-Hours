// Procedural texture sources: campus atlas, lawn, clay pitch, nets, canvases. Nothing is loaded from files.
import { PITCH } from '../core/config.js';
const THREE = globalThis.THREE;
export const lin = (hex, k = 1, out = new THREE.Color()) => out.set(hex).convertSRGBToLinear().multiplyScalar(k);
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const hash2 = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
export const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export function vnoise(x, y) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const a = hash2(i, j), b = hash2(i + 1, j), c = hash2(i, j + 1), d = hash2(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }
export const rest = () => new Promise((r) => setTimeout(r, 0));

export function atlasTexture(campus, aniso) {
  let data = campus.atlas;
  if (!data) { data = new Uint8Array(1024 * 768); campus.palette.forEach((p, id) => { if (p) for (let i = 0; i < 768; i++) { const j = id * 3072 + i * 4, f = 0.85 + hash2(i, id) * 0.25; for (let k = 0; k < 3; k++) data[j + k] = Math.min(255, p[2][k] * f); data[j + 3] = 255; } }); }
  const rows = campus.faceRows || 1, t = new THREE.DataArrayTexture(data, 16, 16 * rows, 768 / rows); t.format = THREE.RGBAFormat; t.encoding = THREE.sRGBEncoding; t.magFilter = THREE.NearestFilter; t.minFilter = rows > 1 ? THREE.NearestMipmapLinearFilter : THREE.LinearMipmapLinearFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.anisotropy = rows > 1 ? 1 : aniso; t.needsUpdate = true; return t;
}

/* R tone, GB normal tilt, A blade height; 512 px = 32 m, i.e. 16 pixels a metre like every campus block */
export function lawnTexture(aniso) {
  const n = 512, d = new Uint8Array(n * n * 4), r = rng(7), W = (v) => ((v % n) + n) % n;
  const big = (x, y, c) => { const m = n / c, i = Math.floor(x / c), j = Math.floor(y / c), u = x / c - i, v = y / c - j, h = (a, b) => hash2(((a % m) + m) % m + c * 91, ((b % m) + m) % m); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
  const L = [0.76, 0.86, 0.95, 1.03, 1.12, 1.2];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, v = big(x, y, 4) * 0.35 + big(x, y, 32) * 0.2 + r() * 0.45, q = r(), t = q < 0.05 ? 0.66 : L[Math.min(5, (v * 6) | 0)]; d[i] = t * 190; d[i + 1] = 128 + (r() - 0.5) * 180; d[i + 2] = 128 + (r() - 0.5) * 180; d[i + 3] = 90 + v * 160; }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t;
}

/* clay = base sRGB, grass = turf left on the strip, crack / foot / dust strengths */
export const CLAY = {
  balanced: { clay: [172, 121, 86], grass: 0.05, crack: 0.62, foot: 0.6 }, green: { clay: [160, 116, 74], grass: 0.55, crack: 0.12, foot: 0.4 }, hard: { clay: [198, 142, 98], grass: 0, crack: 0.3, foot: 0.35 },
  dry: { clay: [204, 146, 98], grass: 0, crack: 1, foot: 0.7 }, dusty: { clay: [208, 158, 112], grass: 0, crack: 0.75, foot: 0.9 }, worn: { clay: [178, 112, 74], grass: 0.03, crack: 1.1, foot: 1.2 }, campus: { clay: [150, 148, 142], grass: 0, crack: 0.25, foot: 0.25, slab: 1 },
};
export const CLAY_X = 2.8, CLAY_Z = 13.4;
/** Fills albedo+coverage and normal+height for the strip in slices. */
export async function clayTextures(kind, ppm, aniso) {
  const P = CLAY[kind] || CLAY.balanced, w = Math.round(CLAY_X * 2 * ppm), h = Math.round(CLAY_Z * 2 * ppm), A = new Uint8Array(w * h * 4), N = new Uint8Array(w * h * 4), H = new Float32Array(w * h), hw = PITCH.W / 2, end = PITCH.HALF + PITCH.END + 0.35;
  const cell = (x, y, s, seed) => { const gx = x / s, gy = y / s, i = Math.floor(gx), j = Math.floor(gy); let a = 9, b = 9; for (let v = j - 1; v <= j + 1; v++) for (let u = i - 1; u <= i + 1; u++) { const ex = u + 0.12 + hash2(u + seed, v) * 0.76 - gx, ey = v + 0.12 + hash2(u, v + seed) * 0.76 - gy, e = ex * ex + ey * ey; if (e < a) { b = a; a = e; } else if (e < b) b = e; } return (Math.sqrt(b) - Math.sqrt(a)) * s; };
  const cw = Math.ceil(CLAY_X * 32) + 2, Q = new Float32Array(cw * 7), lowRow = (qz) => { const z = (qz + 0.5) / 16, az = Math.abs(z), ez = az - PITCH.HALF; for (let c = 0; c < cw; c++) { const qx = c - (cw >> 1), X = (qx + 0.5) / 16, ax = Math.abs(X), o = c * 7, h1 = hash2(qx, qz), worn = vnoise(qx * 0.12 + 9, qz * 0.12); Q[o] = h1; Q[o + 1] = vnoise(qx * 0.35 + 40, qz * 0.22) * 0.34 + h1 * 0.12 - 0.16; Q[o + 2] = worn; Q[o + 3] = Math.exp(-((ax / 2.1) ** 4) - ((ez + 0.9) / 1.9) ** 2) * 1.05 + worn * 0.5 + h1 * 0.22; Q[o + 4] = (vnoise(X * 0.9 + 5, z * 0.7) - 0.5) * 0.26 + (h1 - 0.5) * 0.14; Q[o + 5] = (vnoise(X * 0.55 + 31, z * 0.45 + 7) - 0.80 + P.crack * 0.3) * 3.2; Q[o + 6] = smooth(0.45, 0.8, vnoise(X * 1.6 + 60, z * 0.8)) * 0.16; } };
  let stamp = performance.now(), rowQ = 1e9;
  for (let y = 0; y < h; y++) {
    const z = (y + 0.5) / ppm - CLAY_Z, az = Math.abs(z), qz = Math.floor(z * 16), pz = Math.floor(z * 32), ez = az - PITCH.HALF, grassK = P.grass * (0.35 + 0.65 * smooth(0, 1.5, 10 - az)); if (qz !== rowQ) { rowQ = qz; lowRow(qz); }
    for (let x = 0; x < w; x++) {
      const X = (x + 0.5) / ppm - CLAY_X, ax = Math.abs(X), qx = Math.floor(X * 16), px = Math.floor(X * 32), i = y * w + x, o7 = (qx + (cw >> 1)) * 7, h1 = Q[o7], h2 = hash2(px + 999, pz);
      const edge = Q[o7 + 1], worn = Q[o7 + 2];
      const inside = Math.min(hw + 0.05 - ax, end - az) + edge; let cov = inside > 0 ? 1 : 0;
      const scuff = Q[o7 + 3]; if (!cov && scuff > 0.98 && !P.slab) cov = 0.82;
      if (cov && inside < 0.12 && h2 < 0.3) cov = 0.45; if (P.grass && h1 * 0.6 + worn * 0.6 < grassK) cov = Math.min(cov, 0.25);
      let t = 1 + (hash2(Math.floor(X * 8) + 77, Math.floor(z * 5)) - 0.5) * 0.14 + (h2 - 0.5) * 0.08 + Q[o7 + 4], hgt = (h1 - 0.5) * 0.3 + (h2 - 0.5) * 0.25;
      const fine = hash2(x, y); t += (fine - 0.5) * 0.05; if (h2 > 0.993) { t *= 0.78; hgt += 0.5; } else if (h2 < 0.012) { t *= 1.16; hgt += 0.4; }
      const mask = Q[o7 + 5];
      if (mask > 0 && P.crack) { const wx = X + (vnoise(X * 5, z * 5) - 0.5) * 0.16, wz = z + (vnoise(X * 5 + 50, z * 5) - 0.5) * 0.16, m = Math.min(1, mask); let c = 1 - smooth(0.004 * m, 0.012 + 0.010 * m, cell(wx, wz * 0.85, 0.58, 3)); if (mask > 0.7) c = Math.max(c, 0.5 * (1 - smooth(0.002, 0.012, cell(wx + 9, wz, 0.21, 11)))); c *= m; t *= 1 - 0.5 * c; hgt -= 1.3 * c; }
      if (P.slab) { const sx = Math.abs(((X + 9) % 1.524) - 0.762), sz = Math.abs(((z + 30) % 2) - 1), j = Math.max(sx > 0.752 ? 1 : 0, sz > 0.99 ? 1 : 0); t *= 1 - 0.35 * j; hgt -= 1.5 * j; }
      const f = ez > 2 || ez < -4 ? 0 : P.foot * Math.exp(-(((ax - 0.35) / 0.55) ** 2) - ((ez + 1.15) / 0.85) ** 2); if (f > 0.05) { const s = vnoise(X * 9 + 3, z * 2.6), s2 = vnoise(X * 15, z * 5 + 20); t *= 1 + f * ((s - 0.5) * 0.5 - 0.1); hgt += f * (s2 - 0.55) * 2.4; }
      const dust = Q[o7 + 6]; H[i] = hgt; const c = P.clay, o = i * 4;
      A[o] = clamp(c[0] * t + 28 * dust, 0, 255); A[o + 1] = clamp(c[1] * t * (0.985 + h2 * 0.03) + 34 * dust, 0, 255); A[o + 2] = clamp(c[2] * t + 40 * dust, 0, 255); A[o + 3] = cov * 255;
    }
    if (performance.now() - stamp > 24) { await rest(); stamp = performance.now(); }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, o = i * 4, dx = H[y * w + Math.min(w - 1, x + 1)] - H[y * w + Math.max(0, x - 1)], dz = H[Math.min(h - 1, y + 1) * w + x] - H[Math.max(0, y - 1) * w + x]; N[o] = clamp(128 - dx * 62, 0, 255); N[o + 1] = clamp(128 - dz * 62, 0, 255); N[o + 2] = clamp(150 + H[i] * 45, 0, 255); N[o + 3] = 255; }
  const mk = (d, enc) => { const t = new THREE.DataTexture(d, w, h, THREE.RGBAFormat); t.encoding = enc; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return t; };
  return { map: mk(A, THREE.sRGBEncoding), norm: mk(N, THREE.LinearEncoding) };
}

export function canvasTexture(w, h, draw, aniso = 8) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = aniso; t.g = g; return t;
}
export const netTexture = (aniso) => canvasTexture(64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.fillStyle = '#fff'; for (let i = 0; i < 64; i += 16) { g.fillRect(i, 0, 2, 64); g.fillRect(0, i, 64, 2); g.fillRect(i - 1, i - 1, 4, 4); } for (let y = 0; y < 64; y += 16) for (let x = 0; x < 64; x += 16) g.fillRect(x - 1, y - 1, 4, 4); }, aniso);

/** Blocky 5x7 lettering drawn as pixels, so signs look like the campus. */
export function pixelText(g, text, cx, cy, size, color, max = 1e9) {
  const s = document.createElement('canvas'), k = 16, x = s.getContext('2d'), font = `700 ${k}px "Consolas","Courier New",monospace`; x.font = font; const w = Math.ceil(x.measureText(text).width) + 2; s.width = w; s.height = k + 6; x.font = font; x.textBaseline = 'middle'; x.fillStyle = '#fff'; x.fillText(text, 1, s.height / 2 + 1);
  const im = x.getImageData(0, 0, w, s.height), d = im.data, c = new THREE.Color(color); for (let i = 0; i < d.length; i += 4) { const on = d[i + 3] > 110; d[i] = c.r * 255; d[i + 1] = c.g * 255; d[i + 2] = c.b * 255; d[i + 3] = on ? 255 : 0; } x.putImageData(im, 0, 0);
  let sc = size / k; if (w * sc > max) sc = max / w; g.imageSmoothingEnabled = false; g.drawImage(s, cx - (w * sc) / 2, cy - (s.height * sc) / 2, w * sc, s.height * sc);
}
