// Looks, kits, pixel painters and the voxel body builder shared by the cast and the first-person body.
import { Atlas, Build, rng, shade, mix } from './gearTextures.js';
import { rbox, padParts, gripGlove, gloveStyle } from './equipment.js';
import { dress, handColour, known, lookFor, sleeve, widthOf } from './wear.js';
const THREE = window.THREE, M4 = (x, y, z, rx = 0, ry = 0, rz = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(1, 1, 1));

export const LOOKS = Object.freeze({
  fresher: { skin: '#c9824f', hair: '#1c1816', style: 'flat', smile: true, shirt: '#eeeeec', trim: '#eeeeec', ink: null, num: '', pants: '#1d1d20', stripe: '#f0f0ee', shoe: '#f0f0ee', sole: '#d5d5d3', cord: true },
  opener: { skin: '#b9723f', hair: '#1a1512', style: 'short', helmet: '#1f2c5c', shirt: '#f2f2ef', trim: '#1f2c55', ink: '#1f2c55', num: '11', hash: true, pants: '#f0f0ed', stripe: '#1f2c55', shoe: '#eeeeec', sole: '#1f3a6a', crest: '#c9a24a' },
  yorker: { skin: '#b46f45', hair: '#17120f', style: 'short', beard: '#1b1411', shirt: '#1b1b1d', trim: '#c5262c', ink: '#f2f2f0', num: '7', pants: '#1c1c1f', stripe: null, shoe: '#c9252b', sole: '#f0f0ee', panel: '#c5262c' },
  spinner: { skin: '#b9774a', hair: '#3a2216', style: 'messy', beard: '#3b2417', shirt: '#5b2a8c', trim: '#c79a3e', ink: '#d3a944', num: '45', pants: '#56288a', stripe: null, shoe: '#b48b4b', sole: '#a17a3e', band: '#2a2a9c', crest: '#b9a27a' },
  slogger: { skin: '#c07a4a', hair: '#3b2417', style: 'tall', beard: '#3a2418', bare: true, shirt: '#1f2a40', trim: '#cf6a2c', ink: '#dda544', num: '99', hash: true, pants: '#1f2a40', stripe: '#cf6a2c', shoe: '#273450', sole: '#e0733a', h: 1.06, crest: '#cf6a2c' },
  keeper: { skin: '#b9723f', hair: '#1a1512', style: 'short', helmet: '#1f2c5c', shirt: '#2f78d0', trim: '#e07b34', ink: '#ea7f35', num: '18', pants: '#2a6cc0', stripe: '#e07b34', shoe: '#eeeeec', sole: '#c9c9c6', crest: '#22365f' },
  captain: { skin: '#bd7747', hair: '#38221a', style: 'short', beard: '#4a2c1c', shirt: '#1c2450', trim: '#d9a336', ink: '#f2f2f0', num: '1', letter: 'C', pants: '#1b2146', stripe: '#d9a336', shoe: '#f0ede4', sole: '#d9a336', panel: '#d9a336' },
  legend: { skin: '#c27b49', hair: '#3a241a', style: 'short', smile: true, shirt: '#1b1b1d', trim: '#c99b35', ink: '#d9ab3e', num: '10', hash: true, pants: '#1b1b1e', stripe: null, shoe: '#1d1d20', sole: '#c99b35', crest: '#c99b35', legNum: true },
  umpire: { skin: '#a2643d', hair: '#201713', style: 'short', beard: '#2c1c14', shirt: '#f0f0ee', trim: '#dcdcd9', ink: null, num: '', pants: '#2a1c1a', stripe: null, shoe: '#ececea', sole: '#bdbdba', coat: true, hat: true },
});
/** Team colours: person.kit = one of these names, or an object with the same fields. */
export const KITS = Object.freeze({
  white: { shirt: '#f1f0ea', trim: '#1c2748', ink: '#1c2748', pants: '#efeee8', stripe: '#1c2748', panel: null },
  cream: { shirt: '#ebe5d3', trim: '#7a1c30', ink: '#7a1c30', pants: '#e8e2d0', stripe: null, panel: null },
  blue: { shirt: '#2566bd', trim: '#e07b34', ink: '#f0883c', pants: '#235fae', stripe: '#e07b34', panel: null },
  navy: { shirt: '#1c2450', trim: '#d9a336', ink: '#e3b550', pants: '#1b2146', stripe: '#d9a336', panel: '#d9a336' },
  maroon: { shirt: '#7a1c30', trim: '#e0b04a', ink: '#f1e6cf', pants: '#6f1a2c', stripe: '#e0b04a', panel: null },
  green: { shirt: '#1e6a3c', trim: '#e9c645', ink: '#e9c645', pants: '#1b5d35', stripe: '#e9c645', panel: null },
  black: { shirt: '#1b1b1d', trim: '#c99b35', ink: '#d9ab3e', pants: '#1b1b1e', stripe: null, panel: null },
  red: { shirt: '#b3232c', trim: '#f0f0ee', ink: '#f0f0ee', pants: '#1d1d20', stripe: '#b3232c', panel: null },
});
/** A name from LOOKS with a team's colours, or a player's own clothes by their code (never recoloured). */
export function lookOf(look, kit) {
  if (!LOOKS[look] && known(look)) { const R = lookFor(look); return { id: look, wear: R, skin: R.skin, shirt: R.shirt, trim: R.trim, pants: R.pants, shoe: R.shoe }; }
  const [id, k] = String(look || 'fresher').split(/[:/]/), L = LOOKS[id] || LOOKS.fresher, K = typeof kit === 'object' && kit ? kit : KITS[kit || k]; return K && !L.coat ? { ...L, ...K, id, bare: false } : { ...L, id: LOOKS[id] ? id : 'fresher' };
}

const PX = { 0: '757', 1: '262', 2: 0, '#': 0 }, D35 = { 0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'], 2: ['111', '001', '111', '100', '111'], 3: ['111', '001', '111', '001', '111'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '111', '001', '111'], 6: ['111', '100', '111', '101', '111'], 7: ['111', '001', '001', '010', '010'], 8: ['111', '101', '111', '101', '111'], 9: ['111', '101', '111', '001', '111'], '#': ['01010', '11111', '01010', '11111', '01010'], C: ['111', '100', '100', '100', '111'], N: ['1001', '1101', '1011', '1001', '1001'], I: ['1', '1', '1', '1', '1'], T: ['111', '010', '010', '010', '010'], A: ['010', '101', '111', '101', '101'], R: ['110', '101', '110', '101', '101'] }; void PX;
export function pixels(c, s, cx, y, k, col) { let w = -1; for (const ch of s) w += D35[ch][0].length + 1; let x = cx - w * k / 2; c.fillStyle = col; for (const ch of s) { const g = D35[ch]; g.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '1') c.fillRect(x + i * k, y + j * k, k + 0.02, k + 0.02); }); x += (g[0].length + 1) * k; } }
const weave = (c, hex, w, h, seed, a = 0.03) => { const r = rng(seed); for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { c.fillStyle = shade(hex, 1 + (r() - 0.5) * 2 * a); c.fillRect(x, y, 2.02, 2.02); } };

const face = (L) => (c, w, h) => { // 28 x 26 half voxels
  const sk = L.skin, dk = shade(sk, 0.8), b = (x, y, a, d, col) => { c.fillStyle = col; c.fillRect(x, y, a, d); }; weave(c, sk, w, h, 5, 0.022);
  for (const s of [0, 1]) { const m = (x, a) => s ? w - x - a : x; b(m(3.5, 7), 9, 7, 2, L.hair); b(m(4.5, 2.6), 12.4, 2.6, 3.2, '#f3f0ea'); b(m(7, 2.4), 12.4, 2.4, 3.2, '#2b1a14'); b(m(4.5, 5), 15.6, 5, 0.7, dk); }
  b(12, 13, 4, 5, shade(sk, 1.05)); b(11.4, 17.2, 5.2, 1.2, shade(sk, 0.7)); b(15.4, 13.5, 0.9, 4.6, shade(sk, 0.84));
  if (L.smile) { b(9, 20.2, 10, 1.5, '#f6f3ee'); b(10.5, 21.7, 7, 1.1, '#f6f3ee'); b(10.5, 22.8, 7, 0.6, shade(sk, 0.66)); b(9, 21.7, 1.5, 0.6, shade(sk, 0.66)); b(17.5, 21.7, 1.5, 0.6, shade(sk, 0.66)); b(8.2, 19.6, 1, 1.4, shade(sk, 0.66)); b(18.8, 19.6, 1, 1.4, shade(sk, 0.66)); } else b(9.5, 20.6, 9, 2, L.beard ? '#8a4a3a' : shade(sk, 0.68));
};
const torso = (L, back) => (c, w, h) => { // 40 x 52 pixels of 11 mm
  weave(c, L.shirt, w, h, back ? 8 : 3); const T = L.trim, R = (x, y, a, b, k) => { c.fillStyle = k; c.fillRect(x, y, a, b); };
  if (L.coat) { if (back) { R(w / 2 - 0.5, 34, 1, 18, '#d2d2cf'); return; } for (let i = 0; i < 9; i++) { R(14 + i * 0.7, i * 2, 12 - i * 1.4, 2.05, i < 2 ? shade(L.skin, 0.94) : '#fafafa'); } R(18.6, 3, 2.8, 15, '#b3232c'); for (let i = 0; i < 9; i++) { R(12.5 + i * 0.7, i * 2, 1.4, 2.05, '#cfcfcc'); R(26.1 - i * 0.7, i * 2, 1.4, 2.05, '#cfcfcc'); } R(19.6, 19, 0.8, 33, '#cbcbc8'); for (const y of [22, 30, 38, 46]) R(21.5, y, 1.5, 1.5, '#a9a9a6'); R(28, 15, 5, 1, '#cfcfcc'); R(29.5, 12.5, 1, 3, '#b3232c'); return; }
  if (L.panel) for (const s of [0, 1]) for (let y = 8; y < h; y += 2) { const a = y > 30 ? 4 : y > 24 ? 3 : 2; R(s ? w - a : 0, y, a, 2.05, L.panel); }
  if (L.bare) for (const s of [0, 1]) { R(s ? w - 2 : 0, 0, 2, 26, T); R(s ? w - 1.2 : 0, 26, 1.2, 26, T); }
  const n = back ? 2 : 5; for (let i = 0; i < n; i++) { R(11 + i * 1.6, i * 1.5, w - 22 - i * 3.2, 1.55, shade(L.skin, 0.93)); R(9.4 + i * 1.6, i * 1.5, 1.7, 2.6, T); R(w - 11.1 - i * 1.6, i * 1.5, 1.7, 2.6, T); } R(11 + n * 1.6 - 1.6, n * 1.5, w - 22 - n * 3.2 + 3.2, 1.6, T);
  if (back) { pixels(c, 'NITA', w / 2, 9, 1.15, L.ink || shade(L.shirt, 0.8)); if (L.num) pixels(c, L.num, w / 2, 18, 3.2, L.ink); }
  else if (L.ink) { const d = L.num.length; if (L.letter) pixels(c, L.letter, 30.5, 9, 1.5, T); if (!L.letter && L.num) pixels(c, L.num, 9.5, 10.5, 0.95, L.ink); if (L.crest) { R(28, 9.5, 5, 5, L.crest); R(29, 8.7, 3, 6.8, L.crest); R(29.6, 11, 1.8, 1.8, shade(L.crest, 0.6)); } pixels(c, (L.hash ? '#' : '') + L.num, w / 2, 19.5, L.hash ? 1.5 : d > 1 ? 2 : 2.2, L.ink); }
  R(0, h - 1.4, w, 1.4, shade(L.shirt, 0.86));
};
const legs = (L, part) => (c, w, h) => { weave(c, L.pants, w, h, 21 + part); const r = rng(part + 3); for (let i = 0; i < 5; i++) { c.fillStyle = shade(L.pants, 0.93); c.fillRect(r() * w, r() * h, 1, 4 + r() * 8); } if (L.stripe) { c.fillStyle = L.stripe; c.fillRect(part & 2 ? w / 2 - 1.4 : w - 2, 0, part & 2 ? 2.8 : 2, h); } if (L.legNum && part === 0) pixels(c, L.num, w - 5.5, 4, 1, L.ink); if (part & 1) { c.fillStyle = shade(L.pants, 0.84); c.fillRect(0, h - 1.4, w, 1.4); } };

export const BN = Object.freeze({ pelvis: 0, torso: 1, head: 2, uaL: 3, uaR: 4, faL: 5, faR: 6, haL: 7, haR: 8, fiL: 9, fiR: 10, thL: 11, thR: 12, shL: 13, shR: 14, ftL: 15, ftR: 16, N: 17 });
/** Reference body, 1.80 m tall; a person is this scaled by h / 1.80. */
export const BODY = Object.freeze({ H: 1.8, HIPX: 0.1, HIPY: 0.79, THIGH: 0.345, SHIN: 0.345, ANKLE: 0.1, TORSO: 0.575, NECK: 0.585, SHX: 0.285, SHY: 0.505, UPPER: 0.3, FORE: 0.275, STRETCH: 0.34, HEADC: 0.18 });
const T = 0.0275;
/** Measures of this body for the shared clothes builder. */
const WEAR = { BN, D: BODY, base: BN.N, waist: 0, head: [7 * T, 13 * T], torso: [0.218, 0.118, BODY.TORSO], hip: [0.207, 0.113, -0.085, 0.05], thigh: [0.0925, 0.1], shin: [0.082, 0.09], upper: [0.07, 0.077], fore: [0.062, 0.067], shoulder: 0.066 };
export const measures = (L) => { const w = widthOf(L.wear); return (L.K ||= { ...WEAR, wide: w, torso: [WEAR.torso[0] * w, WEAR.torso[1] * w, WEAR.torso[2]] }); };

function head(B, A, L, g) {
  if (L.wear) { dress(B, A, L.wear, measures(L), { helmet: !!g.helmet, body: false }); if (g.helmet) helmet(B, A, L); return; }
  const b = BN.head, W = 7 * T, skin = A.solid(L.skin, 0.025), dk = A.solid(L.skin, 0.02), hair = A.solid(L.hair, 0.1), hair2 = A.patch(L.hair, 2, 0.22, 8, 8), f = A.cell('face', 28, 26, face(L), 5);
  B.box(b, -W, 0, -W, W, 13 * T, W, { all: skin, nz: f }); B.box(b, -0.026, 4.4 * T, -W - 0.014, 0.026, 6.6 * T, -W, { all: skin }); for (const s of [-1, 1]) B.box(b, s > 0 ? W : -W - 0.016, 4.6 * T, -0.5 * T, s > 0 ? W + 0.016 : -W, 7.4 * T, 1.7 * T, dk);
  if (L.beard) { const d = A.solid(L.beard, 0.12), e = 0.012, Z = -W - e; B.box(b, -W - e, -0.012, Z, W + e, 2.3 * T, -W + 6 * T, d); for (const s of [-1, 1]) { B.box(b, s * W + (s > 0 ? -0.001 : -e), 2.2 * T, Z, s * W + (s > 0 ? e : 0.001), 6 * T, -W + 4.5 * T, d); B.box(b, s > 0 ? W - 2 * T : -W, 2.2 * T, Z, s > 0 ? W : -W + 2 * T, 3.6 * T, -W, d); B.box(b, s > 0 ? W - T : -W, 3.6 * T, Z, s > 0 ? W : -W + T, 5 * T, -W, d); } B.box(b, -3.6 * T, 3.5 * T, Z, 3.6 * T, 4.5 * T, -W, d); }
  const hat = g.helmet || g.cap || L.hat, st = L.style, up = hat ? 0 : st === 'tall' ? 4 : st === 'messy' ? 3 : 2, r = rng(L.hair.charCodeAt(2) + st.length), bump = []; for (let i = 0; i < 256; i++) bump.push(r());
  const flat = st === 'flat', o = [-8 * T, 3 * T, -8 * T];
  B.vox(b, o, T, 16, 10 + up, 16, (x, y, z) => { // shell of cubes round the skull; y = 10 is the crown
    const X = Math.min(x, 15 - x), Z = Math.min(z, 15 - z), n = bump[(x >> 1) * 16 + (z >> 1) + (y > 10 ? 97 : 0) & 255];
    if (y >= 10) { const l = y - 10; if (hat) return null; const c = st === 'messy' ? 1 + l * 1.4 + (n > 0.55 ? 1 : 0) - (n < 0.2 ? 1 : 0) : flat ? (l ? 1 : 0) : 1 + l * (st === 'tall' ? 0.8 : 1.6); return Math.min(X, Z) >= c - (l === 0 ? 1 : 0) && !(X + Z < 1 + l) ? (n > 0.72 ? hair2 : hair) : null; }
    if (X > 0 && Z > 0) return null; if (X === 0 && Z === 0 && !flat) return null;
    if (z === 0) return y >= 9 - (flat ? 1 : 0) - (X < 3 && y >= 8 - (n > 0.5 ? 1 : 0) ? 1 : 0) - (st === 'messy' && n > 0.6 ? 1 : 0) ? hair : null;
    if (z === 15) return y >= 1 ? (n > 0.8 ? hair2 : hair) : null; const low = z < 3 ? (flat ? 5 : 6) : z < 6 ? 4 : z < 10 ? 5 : 2; return y >= low ? hair : null;
  });
  if (g.helmet) helmet(B, A, L); else if (L.hat) {
    const N = A.solid('#f0efea', 0.025), D = A.solid('#8d8f93'); B.vox(b, [-12 * T, 10 * T, -12 * T], T, 24, 1, 24, (x, y, z) => { const a = Math.abs(x - 11.5), c = Math.abs(z - 11.5); return a + c < 20 ? N : null; }); B.box(b, -7.9 * T, 11 * T, -7.9 * T, 7.9 * T, 12.2 * T, 7.9 * T, D); B.box(b, -7.7 * T, 12.2 * T, -7.7 * T, 7.7 * T, 14.6 * T, 7.7 * T, N); B.box(b, -6.4 * T, 14.6 * T, -6.4 * T, 6.4 * T, 15.6 * T, 6.4 * T, N);
  } else if (g.cap) { const N = A.solid(g.cap, 0.05), D = A.solid(L.trim, 0.04); B.box(b, -8.2 * T, 9.6 * T, -8.2 * T, 8.2 * T, 13.6 * T, 8.2 * T, N); B.box(b, -7 * T, 13.6 * T, -7 * T, 7 * T, 14.7 * T, 7 * T, N); B.box(b, -5 * T, 14.7 * T, -5 * T, 5 * T, 15.3 * T, 5 * T, N); B.box(b, -6.6 * T, 9.6 * T, -12.6 * T, 6.6 * T, 10.4 * T, -8 * T, N); B.box(b, -1.6 * T, 11 * T, -8.5 * T, 1.6 * T, 13 * T, -8.2 * T, D); }
}
function helmet(B, A, L) {
  const b = BN.head, N = A.solid(L.helmet || '#1f2c5c', 0.07), S = A.solid('#9da1a6', 0.05), K = A.solid('#15171c'), R = [9, 9, 9, 9, 8, 8, 7, 6, 4], cr = A.cell('hc', 8, 9, (c) => { c.fillStyle = '#d9c795'; c.fillRect(1, 0, 6, 7); c.fillRect(2, 7, 4, 1.4); c.fillStyle = L.helmet || '#1f2c5c'; c.fillRect(2, 1, 1.3, 4); c.fillRect(4.7, 1, 1.3, 4); c.fillRect(2.6, 4.6, 2.8, 1.2); });
  B.vox(b, [-9 * T, 9 * T, -9 * T], T, 18, 9, 18, (x, y, z) => { const a = Math.abs(x - 8.5) + 0.5, c = Math.abs(z - 8.5) + 0.5, q = R[y]; if (a > q || c > q || a + c > q * 2 - (y < 4 ? 2 : 2.6)) return null; return y < 4 && a < 8 && c < 8 && !(R[y + 1] < 9) ? null : N; });
  B.box(b, -8 * T, 9 * T, -11 * T, 8 * T, 10 * T, -8.8 * T, N); B.box(b, -6 * T, 9 * T, -12.2 * T, 6 * T, 9.9 * T, -11 * T, N); B.box(b, -0.036, 11 * T, -9 * T - 0.006, 0.036, 14 * T, -9 * T, { all: N, nz: cr });
  for (const s of [-1, 1]) { const x0 = s > 0 ? 8 * T : -9 * T, x1 = x0 + T; B.box(b, x0, 4 * T, -3 * T, x1, 9 * T, 5 * T, N); B.box(b, s > 0 ? 9 * T : -9 * T - 0.012, 5.4 * T, -4.4 * T, s > 0 ? 9 * T + 0.012 : -9 * T, 8.6 * T, 1.5 * T, S); }
  B.box(b, -8 * T, 3 * T, 7 * T, 8 * T, 9 * T, 9 * T, N); const Z = -10.6 * T, w = 0.013, X = 8.9 * T, bar = (y, z, x) => { B.box(b, -x, y, z, x, y + w, z + w, S); for (const s of [-1, 1]) B.box(b, s > 0 ? x : -x - w, y, z, s > 0 ? x + w : -x, y + w, -2 * T, S); };
  bar(5.9 * T, Z, X); bar(3.7 * T, Z, X); bar(1.5 * T, Z + 0.004, X - 0.01); bar(-0.5 * T, Z + 0.02, X - 0.03); for (const x of [-5.6, -1.9, 1.9, 5.6]) B.box(b, x * T - w / 2, -0.5 * T, Z - 0.004, x * T + w / 2, 9 * T, Z + w - 0.004, S); void K;
}
function collar(B, A, L) { if (L.wear) return dress(B, A, L.wear, measures(L), { head: false, body: false, collar: true }); const t = BN.torso, y = BODY.TORSO, tr = A.solid(L.trim, 0.03); B.box(t, -0.098, y - 0.02, -0.085, 0.098, y + 0.03, 0.09, A.solid(L.skin)); B.box(t, -0.12, y, 0.045, 0.12, y + 0.022, 0.1, tr); for (const s of [-1, 1]) B.box(t, s > 0 ? 0.095 : -0.122, y, -0.1, s > 0 ? 0.122 : -0.095, y + 0.018, 0.05, tr); }
/** Torso, trousers, pads and shoes. `fine` = chamfers and rounded pads for the first-person body. */
export function trunk(B, A, L, g, fine) {
  if (L.wear) dress(B, A, L.wear, measures(L), { head: false, collar: !fine, fine, long: g.pads ? 0.3 : 9 }); else clothes(B, A, L, fine);
  if (g.pads) for (const s of [-1, 1]) { const P = g.pads === true ? '#eae7df' : g.pads, dk = L.shirt === '#f2f2ef' || g.pads === true ? '#1c2748' : L.trim; padParts(B, s > 0 ? BN.shR : BN.shL, { pad: fine ? A.patch(P, 4, 0.05, 14, 30) : A.solid(P, 0.04), pipe: A.solid(dk), strap: A.solid('#cfc9bc'), metal: A.solid('#1c2748') }, M4(0, -BODY.SHIN - 0.045, -0.03, 0, Math.PI, 0), { seg: fine ? 3 : 1, w: 0.108, h: 0.6, d: 0.085, knee: 0.36, side: -s }); }
}
function clothes(B, A, L, fine) {
  const e = fine ? 0.006 : 0, box = (...a) => { const uv = a.pop(); if (fine) B.cbox(...a, e, uv); else B.box(...a, uv); }, sh = A.solid(L.shirt, 0.03), pn = A.solid(L.pants, 0.03), t = BN.torso, D = BODY;
  const tf = A.cell('tf', 40, 52, torso(L, false), fine ? 7 : 5), tb = A.cell('tb', 40, 52, torso(L, true), 4), side = L.panel ? A.solid(L.panel) : L.bare ? A.cell('tsb', 12, 40, (c, w, h) => { weave(c, L.shirt, w, h, 2); c.fillStyle = L.trim; c.fillRect(0, 0, w, 15); c.fillStyle = shade(L.skin, 0.94); c.fillRect(2, 0, w - 4, 13); c.fillRect(0, 0, 0, 0); }) : sh;
  box(t, -0.218, 0, -0.118, 0.218, D.TORSO, 0.118, { all: sh, nz: tf, pz: tb, px: side, nx: side }); if (!L.bare) box(t, -0.226, D.TORSO - 0.05, -0.1, 0.226, D.TORSO + (fine ? 0 : 0.006), 0.1, { all: sh }); if (!fine) collar(B, A, L);
  box(BN.pelvis, -0.205, -0.075, -0.112, 0.205, 0.05, 0.112, L.coat ? sh : pn); B.box(BN.pelvis, -0.208, 0.0, -0.115, 0.208, 0.026, 0.115, L.coat ? sh : A.solid(L.stripe || L.pants)); if (L.cord) for (const s of [-1, 1]) B.box(BN.pelvis, s * 0.02 - 0.006, -0.07, -0.124, s * 0.02 + 0.006, 0.01, -0.114, sh);
  const up = [A.cell('l0', 17, 34, legs(L, 0), 3), A.cell('l2', 17, 34, legs(L, 2), 3)], lo = [A.cell('l1', 17, 34, legs(L, 1), 3), A.cell('l3', 17, 34, legs(L, 3), 3)], flip = (r) => [r[2], r[1], r[0], r[3]];
  for (const s of [-1, 1]) {
    const R = s > 0, th = R ? BN.thR : BN.thL, sn = R ? BN.shR : BN.shL, ft = R ? BN.ftR : BN.ftL, uv = (q) => ({ all: pn, nz: R ? flip(q[0]) : q[0], pz: R ? q[0] : flip(q[0]), px: R ? q[1] : pn, nx: R ? pn : q[1] });
    box(th, -0.0925, -D.THIGH - 0.012, -0.1, 0.0925, 0.04, 0.1, uv(up)); box(sn, -0.089, -D.SHIN - 0.038, -0.097, 0.089, 0.028, 0.095, uv(lo)); if (L.coat) { box(th, s > 0 ? -0.103 : -0.108, -0.27, -0.114, s > 0 ? 0.108 : 0.103, 0.05, 0.114, sh); B.box(th, -s * 0.103 - 0.003, -0.27, -0.1145, -s * 0.103 + 0.003, 0.03, -0.112, A.solid('#cbcbc8')); }
    const m = A.solid(L.shoe, 0.03), so = A.solid(L.sole), y = -D.ANKLE; box(ft, -0.088, y, -0.19, 0.088, y + 0.026, 0.1, so); box(ft, -0.0885, y + 0.025, -0.192, 0.0885, y + 0.066, 0.1, m); box(ft, -0.084, y + 0.06, -0.135, 0.084, y + 0.1, 0.098, m); B.box(ft, -0.046, y + 0.066, -0.16, 0.046, y + 0.078, -0.13, so); B.box(ft, -0.05, y + 0.098, -0.128, 0.05, y + 0.108, -0.096, so);
  }
}
/** Upper arm, sleeve and forearm. */
export function arm(B, A, L, g, s) {
  const R = s > 0, ua = R ? BN.uaR : BN.uaL, fa = R ? BN.faR : BN.faL, sh = A.solid(L.shirt, 0.03), tr = A.solid(L.trim, 0.03), sk = A.solid(L.skin, 0.03), D = BODY, U = D.UPPER, F = D.FORE;
  if (L.wear) sleeve(B, A, L.wear, measures(L), s, { cuffs: !g.gloves }); else if (L.bare) { B.box(ua, -0.064, -U - 0.03, -0.068, 0.064, 0.055, 0.068, sk); B.box(ua, -0.066, 0.02, -0.07, 0.066, 0.058, 0.07, tr); } else if (L.coat) { B.box(ua, -0.073, -U - 0.03, -0.078, 0.073, 0.07, 0.078, sh); B.box(fa, -0.069, -F + 0.02, -0.073, 0.069, 0.03, 0.073, sh); } else { B.box(ua, -0.073, -0.185, -0.08, 0.073, 0.07, 0.08, sh); B.box(ua, -0.076, -0.205, -0.083, 0.076, -0.178, 0.083, tr); B.box(ua, -0.062, -U - 0.03, -0.068, 0.062, -0.18, 0.068, sk); }
  if (!L.wear) B.box(fa, -0.061, -F + 0.004, -0.066, 0.061, 0.032, 0.066, sk); if (L.band && !g.gloves) B.box(fa, -0.066, -F + 0.05, -0.071, 0.066, -F + 0.12, 0.071, A.solid(L.band)); if (g.gloves) { const [a, b] = gloveStyle(g.style), n = A.solid(a), m = A.solid(b); B.box(fa, -0.066, -F - 0.004, -0.07, 0.066, -F + 0.056, 0.07, n); B.box(fa, -0.068, -F + 0.018, -0.072, 0.068, -F + 0.036, 0.072, m); }
}
export function glovePalette(A, style) { const [a, b] = gloveStyle(style); return { white: A.solid('#eceae4', 0.035), band: A.solid(a, 0.05), trim: A.solid(b, 0.05), palm: A.solid('#d3cfc4', 0.04), badge: A.cell('gb' + style, 13, 13, (c, w, h) => { c.fillStyle = '#eceae4'; c.fillRect(0, 0, w, h); c.fillStyle = a; c.fillRect(2, 1, 9, 8); c.fillRect(4, 9, 5, 2); c.fillStyle = '#eceae4'; c.fillRect(4, 3, 1.6, 4); c.fillRect(7.4, 3, 1.6, 4); c.fillRect(4.6, 6, 3.8, 1.6); }) }; }
/** Bare hand: origin at the palm centre, fingers -y, palm -z. */
function hand(B, A, L, g, s) {
  const R = s > 0, h = R ? BN.haR : BN.haL, f = R ? BN.fiR : BN.fiL, sk = A.solid(L.skin, 0.03), dk = A.patch(L.skin, 9, 0.1, 8, 8);
  if (g.gloves === 'keep') { const W = A.solid('#eceae4', 0.03), P = A.solid('#2f63c9', 0.05), Q = A.solid('#b3262e', 0.06); B.box(h, -0.078, -0.055, -0.004, 0.078, 0.07, 0.052, { all: W, nz: Q }); B.box(h, -0.08, 0.034, -0.008, 0.08, 0.078, 0.056, P); for (let i = 0; i < 4; i++) B.box(f, -0.076 + i * 0.039, -0.094 + (i === 0 || i === 3 ? 0.012 : 0), -0.02, -0.041 + i * 0.039, 0.006, 0.02, { all: W, nz: Q }); B.box(h, s > 0 ? -0.118 : 0.074, -0.075, -0.012, s > 0 ? -0.074 : 0.118, 0.03, 0.036, { all: W, nz: Q }); return; }
  if (g.gloves) { gripGlove(B, h, s, glovePalette(A, g.style), 1); return; }
  B.box(h, -0.058, -0.045, 0, 0.058, 0.062, 0.058, sk); for (let i = 0; i < 4; i++) B.box(f, -0.057 + i * 0.0288, -0.062 + (i === (R ? 3 : 0) ? 0.012 : 0), -0.018, -0.0295 + i * 0.0288, 0.004, 0.02, i & 1 ? sk : dk); B.box(h, s > 0 ? -0.078 : 0.054, -0.052, -0.026, s > 0 ? -0.054 : 0.078, 0.022, 0.012, dk);
}
/** Complete body geometry + texture. gear: {helmet, cap, pads, gloves: 'bat'|'keep'|null, style}. */
export function buildModel(L, g) {
  const A = new Atlas(512, 1024, { nearest: true }), B = new Build(); head(B, A, L, g); trunk(B, A, L, g, false); for (const s of [-1, 1]) { arm(B, A, L, g, s); hand(B, A, L.wear ? { skin: handColour(L.wear) } : L, g, s); }
  return { geo: B.geometry(true, 1.9, 0.95), map: A.texture(), tris: B.triangles };
}
export function buildHead(L, g) { const A = new Atlas(512, 256, { nearest: true }), B = new Build(); head(B, A, L, g); collar(B, A, L); return { geo: B.geometry(true, 1.9, 0.95), map: A.texture(), tris: B.triangles }; }
export { rbox, mix, M4, head, hand, collar, face };
