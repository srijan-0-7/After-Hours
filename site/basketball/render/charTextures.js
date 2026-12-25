// Character looks, pixel-art atlases and the box builder shared by the player rig and the first-person arms.
import { known, lookFor, softSkin, widthOf } from '../../cricket/render/wear.js';
const THREE = window.THREE;

/** Colours and options for each look. Hex strings are sRGB. */
export const LOOK_DATA = Object.freeze({
  fresher: { h: 1.80, wide: 1, skin: '#c08158', hair: '#2a1b15', style: 'fringe', iris: '#2e1d17', lip: '#95604b',
    jersey: '#eeeeec', trim: '#b81523', ink: '#b81523', band: '#b81523', shorts: '#eeeeec', hem: null, stripe: null, num: '7',
    shoe: '#b51424', sole: '#f1f1ef', lace: '#f1f1ef', collar: '#b51424', tag: '#f1f1ef', sock: '#f1f1ef' },
  shooter: { h: 1.80, wide: 1, skin: '#945636', hair: '#2b1812', style: 'short', iris: '#24140f', lip: '#6f3b30',
    jersey: '#123c78', trim: '#f0711a', ink: '#f0711a', band: '#f0711a', shorts: '#123c78', hem: null, stripe: 'notch', num: '30', armSleeve: '#f0751c',
    shoe: '#153f7d', sole: '#f0711a', lace: '#f0711a', collar: '#153f7d', tag: '#f0711a', sock: '#f0711a' },
  wall: { h: 1.87, wide: 1.05, skin: '#836b45', hair: '#251e12', style: 'tall', iris: '#251a10', lip: '#5d4a32',
    jersey: '#16592c', trim: '#f3c715', ink: '#f3d21c', band: '#0f4120', shorts: '#16592c', hem: null, stripe: 'line', num: '4',
    shoe: '#17622b', sole: '#f3d21c', lace: '#f3d21c', collar: '#17622b', tag: '#f3d21c', sock: '#efe2b0' },
  professor: { h: 1.80, wide: 1, skin: '#ab6a43', hair: '#281813', style: 'short', iris: '#2b1a14', lip: '#7c4637', glasses: true,
    jersey: '#efe0b6', trim: '#7d2336', ink: '#7d2336', band: '#7d2336', shorts: '#ead9ab', hem: '#7d2336', stripe: null, num: '11',
    shoe: '#454547', sole: '#38383b', lace: '#2f2f33', collar: '#555557', tag: '#2f2f33', sock: '#ab6a43' },
  streetballer: { h: 1.80, wide: 1, skin: '#9d6853', hair: '#291a15', style: 'band', iris: '#6a26ad', lip: '#7b3a5c', headband: '#6d28b2',
    jersey: '#6323a6', trim: '#f3b81f', ink: '#f6c62b', band: '#f3b81f', shorts: '#6323a6', hem: null, stripe: 'line', num: '1',
    shoe: '#f1f1f1', sole: '#6323a6', lace: '#6323a6', collar: '#6323a6', tag: '#6323a6', sock: '#f1f1f1' },
  giant: { h: 2.08, wide: 1, skin: '#875037', hair: '#2a1914', style: 'short', iris: '#22130f', lip: '#673529', kneeSleeve: true, small: 0.9,
    jersey: '#7c1d2d', trim: '#f2b01e', ink: '#f2b01e', band: '#5d1421', shorts: '#7c1d2d', hem: null, stripe: null, num: '21',
    shoe: '#741b2d', sole: '#f1f1ef', lace: '#f1f1ef', collar: '#741b2d', tag: '#f1f1ef', sock: '#f1f1ef' },
  captain: { h: 1.83, wide: 1, skin: '#c08b55', hair: '#13274f', style: 'short', iris: '#182d5a', lip: '#93604a', captain: true,
    jersey: '#122a50', trim: '#f0b323', ink: '#f4c33a', band: '#f0b323', shorts: '#132c54', hem: '#f0b323', stripe: 'line', num: '10',
    shoe: '#dda62f', sole: '#17171a', lace: '#17171a', collar: '#14294d', tag: '#17171a', sock: '#14294d' },
  legend: { h: 1.84, wide: 1.02, skin: '#b27c48', hair: '#2a211b', style: 'fade', iris: '#241812', lip: '#8c5b3c', goatee: '#33261d',
    jersey: '#151516', trim: '#c79a4b', ink: '#d9ae52', band: '#c79a4b', shorts: '#151516', hem: '#c79a4b', stripe: 'check', num: '00', legend: true,
    shoe: '#18181a', sole: '#8f6f2f', lace: '#c39a41', collar: '#141415', tag: '#c39a41', sock: '#141415' },
  you: { h: 1.80, wide: 1, skin: '#dfa67c', hair: '#33221a', style: 'fringe', iris: '#33221a', lip: '#a96d55',
    jersey: '#152a56', trim: '#f0b323', ink: '#f4c33a', band: '#f0b323', shorts: '#152a56', hem: '#f0b323', stripe: 'line', num: '8',
    armSleeve: '#161d45', wrist: '#17181b', undershirt: true,
    shoe: '#f1f1ef', sole: '#152a56', lace: '#152a56', collar: '#152a56', tag: '#f0b323', sock: '#f1f1ef' },
});
/** A kit by name, or the player's own clothes by their code. */
export function lookOf(id) {
  if (LOOK_DATA[id] || !known(id)) return LOOK_DATA[id] || LOOK_DATA.you;
  const R = lookFor(id); return { wear: R, h: 1.8, wide: widthOf(R), skin: R.skin, shoe: R.shoe, sole: R.sole, lace: R.sole, collar: R.shoe, tag: R.trim };
}

/** Multiply an sRGB hex colour. */
export function shade(hex, m) {
  const n = parseInt(hex.slice(1), 16), c = v => Math.max(0, Math.min(255, Math.round(v * m)));
  return `rgb(${c(n >> 16)},${c((n >> 8) & 255)},${c(n & 255)})`;
}
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// ---- pixel fonts -------------------------------------------------------------------------------
const BIG = { N: ['10001', '11001', '11001', '10101', '10011', '10011', '10001'], I: ['111', '010', '010', '010', '010', '010', '111'],
  T: ['11111', '11111', '00100', '00100', '00100', '00100', '00100'], A: ['01110', '11011', '10001', '10001', '11111', '10001', '10001'],
  C: ['0111', '1001', '1000', '1000', '1000', '1001', '0111'] };
const SMALL = { M: ['10001', '11011', '10101', '10001', '10001'], I: ['1', '1', '1', '1', '1'], D: ['110', '101', '101', '101', '110'],
  N: ['1001', '1101', '1011', '1001', '1001'], G: ['111', '100', '101', '101', '111'], H: ['101', '101', '111', '101', '101'],
  T: ['111', '010', '010', '010', '010'], L: ['100', '100', '100', '100', '111'], E: ['111', '100', '110', '100', '111'],
  0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'], 2: ['111', '001', '111', '100', '111'], 3: ['111', '001', '111', '001', '111'],
  4: ['101', '101', '111', '001', '001'], 7: ['111', '001', '001', '010', '010'], 8: ['111', '101', '111', '101', '111'] };
function textW(font, s) { let w = -1; for (const ch of s) w += font[ch][0].length + 1; return w; }
function pixelText(c, font, s, cx, y, k, col) {
  let x = cx - textW(font, s) * k / 2;
  c.fillStyle = col;
  for (const ch of s) {
    const g = font[ch];
    for (let r = 0; r < g.length; r++) for (let i = 0; i < g[r].length; i++) if (g[r][i] === '1') c.fillRect(x + i * k, y + r * k, k, k);
    x += (g[0].length + 1) * k;
  }
}

// ---- atlas -------------------------------------------------------------------------------------
/** Shelf-packed atlas. Every cell is drawn in texel units and padded, so mipmaps do not bleed. */
export class Atlas {
  constructor(size = 512, high = size) {
    this.size = size; this.high = high; this.cv = document.createElement('canvas'); this.cv.width = size; this.cv.height = high;
    this.c = this.cv.getContext('2d'); this.x = 0; this.y = 0; this.row = 0; this.cells = new Map(); this.tex = null;
  }
  cell(key, w, h, paint, S = 4) {
    const hit = this.cells.get(key); if (hit) return hit;
    const P = 6, W = Math.round(w * S), H = Math.round(h * S), c = this.c;
    if (this.x + W + 2 * P > this.size) { this.x = 0; this.y += this.row; this.row = 0; }
    if (this.y + H + 2 * P > this.high) throw new Error('character atlas is full');
    const X = this.x + P, Y = this.y + P;
    const t = document.createElement('canvas'); t.width = W; t.height = H;
    const g = t.getContext('2d'); g.scale(S, S); paint(g, w, h);
    c.imageSmoothingEnabled = false;
    c.drawImage(t, 0, 0, 1, H, X - P, Y, P, H); c.drawImage(t, W - 1, 0, 1, H, X + W, Y, P, H);
    c.drawImage(t, 0, 0, W, 1, X, Y - P, W, P); c.drawImage(t, 0, H - 1, W, 1, X, Y + H, W, P);
    c.drawImage(t, 0, 0, 1, 1, X - P, Y - P, P, P); c.drawImage(t, W - 1, 0, 1, 1, X + W, Y - P, P, P);
    c.drawImage(t, 0, H - 1, 1, 1, X - P, Y + H, P, P); c.drawImage(t, W - 1, H - 1, 1, 1, X + W, Y + H, P, P);
    c.drawImage(t, X, Y);
    this.x += W + 2 * P; this.row = Math.max(this.row, H + 2 * P);
    const r = [X / this.size, 1 - (Y + H) / this.high, (X + W) / this.size, 1 - Y / this.high]; // u0 v0 u1 v1
    this.cells.set(key, r); return r;
  }
  /** Flat colour with a very faint voxel grain. */
  solid(hex, grain = 0.035) {
    return this.cell('s' + hex + grain, 8, 8, (c, w, h) => {
      const r = rng(parseInt(hex.slice(1), 16) + 7);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { c.fillStyle = shade(hex, 1 + (r() - 0.5) * 2 * grain); c.fillRect(x, y, 1, 1); }
    });
  }
  /** Skin with a few larger, slightly lighter or darker patches (first-person arms). */
  skin(hex, key = 0, w = 8, h = 20) {
    return this.cell('k' + hex + key, w, h, c => {
      const r = rng(parseInt(hex.slice(1), 16) + key * 977 + 3);
      c.fillStyle = hex; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 9; i++) {
        c.fillStyle = shade(hex, 0.945 + r() * 0.1);
        c.fillRect(Math.floor(r() * w), Math.floor(r() * h), 1 + Math.floor(r() * 3), 2 + Math.floor(r() * 5));
      }
    });
  }
  /** Knitted wristband. */
  knit(hex) {
    return this.cell('w' + hex, 14, 8, (c, w, h) => {
      const r = rng(91);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { c.fillStyle = shade(hex, 0.75 + ((x + y) % 2) * 0.35 + r() * 0.35); c.fillRect(x, y, 1, 1); }
    });
  }
  texture() {
    const t = this.tex = new THREE.CanvasTexture(this.cv);
    t.encoding = THREE.sRGBEncoding; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4;
    return t;
  }
}

// ---- painters ----------------------------------------------------------------------------------
/** Face, 20 x 24 half-voxels, drawn as seen from the front. */
export function paintFace(L) {
  return (c, w, h) => {
    c.fillStyle = L.skin; c.fillRect(0, 0, w, h);
    const Y = v => h - v, box = (x, y0, bw, bh, col) => { c.fillStyle = col; c.fillRect(x, Y(y0 + bh), bw, bh); };
    const brow = L.hair;
    box(2, 12.75, 5.25, 1.75, brow); box(12.75, 12.75, 5.25, 1.75, brow);
    box(2, 10, 4, 0.25, shade(L.skin, 0.9)); box(14, 10, 4, 0.25, shade(L.skin, 0.9));
    box(2.25, 10.1, 2, 2.4, '#f4f2ee'); box(4.25, 10.1, 2, 2.4, L.iris);
    box(13.75, 10.1, 2, 2.4, L.iris); box(15.75, 10.1, 2, 2.4, '#f4f2ee');
    box(8.75, 6, 2.6, 2.5, shade(L.skin, 0.93)); box(8.75, 6, 0.75, 2.5, shade(L.skin, 0.62)); box(8.75, 6, 2, 0.75, shade(L.skin, 0.62)); // nose shadow
    box(7.25, 3, 5.5, 1.75, L.lip);
    if (L.goatee) {
      box(7.5, 5, 5, 1, L.goatee); box(6, 0, 1.5, 5, L.goatee); box(12.5, 0, 1.5, 5, L.goatee); box(6, 0, 8, 1.5, L.goatee);
      box(7.5, 3.2, 5, 1.5, L.lip); box(7.5, 1.5, 5, 1.7, L.skin);
    }
  };
}
/** Jersey front/back, 30 x 45 pixels. */
export function paintTorso(L, back) {
  return (c, w, h) => {
    const r = rng(L.num.charCodeAt(0) + (back ? 5 : 1));
    for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) { c.fillStyle = shade(L.jersey, 1 + (r() - 0.5) * 0.045); c.fillRect(x, y, 3, 3); }
    c.fillStyle = L.trim; c.fillRect(0, 0, 2, 16); c.fillRect(w - 2, 0, 2, 16);
    const sk = shade(L.skin, 0.96), n = back ? 1 : 2;
    for (let i = 0; i <= n; i++) { // stepped neckline
      const x = 7 + i * 2, y = i * 2;
      c.fillStyle = sk; c.fillRect(x + 2, y, w - 2 * x - 4, 2.02);
      c.fillStyle = L.trim; c.fillRect(x, y, 2, 2.02); c.fillRect(w - x - 2, y, 2, 2.02);
      if (i === n) c.fillRect(x, y + 2, w - 2 * x, 2);
    }
    if (back) {
      if (L.legend) pixelText(c, SMALL, 'LEGEND', 15, 10, 0.8, L.ink); else pixelText(c, BIG, 'NITA', 15, 8, 0.75, L.ink);
      pixelText(c, SMALL, L.num, 15, 17, 3, L.ink);
    } else if (L.legend) {
      pixelText(c, SMALL, 'MIDNIGHT', 15, 14.5, 0.82, L.ink); pixelText(c, SMALL, 'LEGEND', 15, 20, 1, L.ink);
    } else pixelText(c, BIG, 'NITA', 15, 15, 1.08, L.ink);
    if (!back && L.captain) pixelText(c, BIG, 'C', 23.5, 6, 0.95, L.ink);
    c.fillStyle = L.band; c.fillRect(0, h - 2, w, 2);
  };
}
export function paintTorsoSide(L) { // 18 x 45
  return (c, w, h) => {
    c.fillStyle = shade(L.jersey, 0.98); c.fillRect(0, 0, w, h);
    c.fillStyle = L.trim; c.fillRect(1, 0, w - 2, 16);
    c.fillStyle = L.undershirt ? L.armSleeve : shade(L.skin, 0.95); c.fillRect(3, 0, w - 6, 14);
    stripe(c, L, w, 16, h); c.fillStyle = L.band; c.fillRect(0, h - 2, w, 2);
  };
}
function stripe(c, L, w, y0, y1) {
  if (L.stripe === 'line') { c.fillStyle = L.trim; c.fillRect(w / 2 - 1, y0, 2, y1 - y0); }
  else if (L.stripe === 'check') {
    for (let y = y0; y < y1; y += 1.5) for (let i = 0; i < 4; i++) { c.fillStyle = ((y - y0) / 1.5 + i) % 2 ? L.trim : L.jersey; c.fillRect(w / 2 - 3 + i * 1.5, y, 1.5, 1.5); }
  }
}
export function paintShorts(L, side) { // 16 x 26
  return (c, w, h) => {
    const r = rng(33);
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { c.fillStyle = shade(L.shorts, 1 + (r() - 0.5) * 0.04); c.fillRect(x, y, 2, 2); }
    if (side) {
      stripe(c, L, w, 0, h);
      if (L.stripe === 'line') { c.fillStyle = L.trim; c.fillRect(w / 2 - 2, h - 7, 4, 5); }
      if (L.stripe === 'notch') { c.fillStyle = L.trim; c.fillRect(w / 2 - 1, h - 8, 2, 8); c.fillRect(w / 2 - 2, h - 5, 4, 5); c.fillRect(w / 2 - 3, h - 2, 6, 2); }
    }
    if (L.hem) { c.fillStyle = L.hem; c.fillRect(0, h - 1.5, w, 1.5); }
  };
}

// ---- rigidly skinned box geometry --------------------------------------------------------------
const FACES = [ // key, normal, corners as (x,y,z selectors) in uv order (0,0)(1,0)(1,1)(0,1)
  ['px', [1, 0, 0], [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]]],
  ['nx', [-1, 0, 0], [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]]],
  ['py', [0, 1, 0], [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]]],
  ['ny', [0, -1, 0], [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]]],
  ['pz', [0, 0, 1], [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]]],
  ['nz', [0, 0, -1], [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]]],
];
export class BoxBuilder {
  constructor() { this.p = []; this.n = []; this.u = []; this.b = []; this.i = []; }
  /** Box in bone space. uv = one rect, or {px,nx,py,ny,pz,nz,all}. */
  box(bone, x0, y0, z0, x1, y1, z1, uv) {
    const X = [x0, x1], Y = [y0, y1], Z = [z0, z1], flat = Array.isArray(uv);
    for (const [k, n, cs] of FACES) {
      const r = flat ? uv : uv[k] === undefined ? uv.all : uv[k]; if (!r) continue;
      const o = this.p.length / 3;
      for (let j = 0; j < 4; j++) {
        const c = cs[j]; this.p.push(X[c[0]], Y[c[1]], Z[c[2]]); this.n.push(n[0], n[1], n[2]);
        this.u.push(j === 1 || j === 2 ? r[2] : r[0], j > 1 ? r[3] : r[1]); this.b.push(bone);
      }
      this.i.push(o, o + 1, o + 2, o, o + 2, o + 3);
    }
    return this;
  }
  geometry(radius, cy) {
    const g = new THREE.BufferGeometry(), N = this.b.length, si = new Uint16Array(N * 4), sw = new Float32Array(N * 4);
    for (let i = 0; i < N; i++) { si[i * 4] = this.b[i]; sw[i * 4] = 1; }
    softSkin(this.soft, si, sw);
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    g.setIndex(this.i);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, cy, 0), radius); // posed extent, used for culling
    g.boundingBox = new THREE.Box3(new THREE.Vector3(-radius, cy - radius, -radius), new THREE.Vector3(radius, cy + radius, radius));
    return g;
  }
}
/**
 * Blocky hand. Local frame: origin = palm centre on the palm SURFACE, fingers along -y, palm normal -z.
 * `bones` = {hand, f:[4], t:[4], th, th2} (indices may repeat). Joint offsets come from HAND.
 */
export const HAND = Object.freeze({ PALM: 0.05, W: 0.1, T: 0.034, WRIST: 0.062, S1: 0.05, S2: 0.043 });
export function addHand(B, bones, s, k, uv, grouped) {
  const H = HAND, w = H.W / 2 * k, t = H.T * k, p = H.PALM * k, e = 0.0006;
  B.box(bones.hand, -w, -p, 0, w, p, t, uv);
  B.box(bones.hand, -w * 0.82, p - 0.004, t * 0.06, w * 0.82, p + 0.02 * k, t * 0.96, uv);           // wrist root
  B.box(bones.hand, -w * 0.9, -p * 0.75, t - 0.002, w * 0.9, p * 0.7, t + 0.006 * k, uv);             // raised back of the hand
  B.box(bones.hand, s > 0 ? w * 0.35 : -w - 0.008 * k, -p * 0.1, -0.004 * k, s > 0 ? w + 0.008 * k : -w * 0.35, p * 0.9, t * 0.9, uv); // thumb mount
  const fw = H.W * k / 4;
  for (let i = 0; i < 4; i++) {
    const cx = grouped ? -w + fw * (i + 0.5) : 0, len = i === (s > 0 ? 0 : 3) ? 0.84 : i === 0 || i === 3 ? 0.95 : 1, q = fw * 0.46 + e * i;
    B.box(bones.f[i], cx - q, -H.S1 * k * len - 0.003, -t * 0.45, cx + q, 0.008 * k, t * 0.45, uv);
    B.box(bones.t[i], cx - q * 0.93, -H.S2 * k * len, -t * 0.4, cx + q * 0.93, 0.006 * k + H.S1 * k * (1 - len), t * 0.4, uv);
  }
  const tw = 0.0145 * k;
  B.box(bones.th, -tw, -0.046 * k, -tw, tw, 0.01 * k, tw, uv);
  B.box(bones.th2, -tw * 0.92, -0.038 * k, -tw * 0.92, tw * 0.92, 0.005 * k, tw * 0.92, uv);
}
