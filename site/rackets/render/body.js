// Players in shorts and jerseys on the cricket skeleton: same heads and hands, own clothes.
import { Atlas, Build, rng, shade } from '../../cricket/render/gearTextures.js';
import { BN, BODY, buildModel, collar, hand, head, lookOf as wearOf, pixels } from '../../cricket/render/charTextures.js';
import { known } from '../../cricket/render/wear.js';
const D = BODY;
/** style and beard as in the cricket cast. trim = sleeve ends, fade = pixel fade at the hem. */
export const LOOKS = {
  you: { skin: '#ae764a', hair: '#1a1512', style: 'curly', shirt: '#7a1f35', fade: '#4d1322', trim: '#4d1322', short: '#17181b', shoe: '#eeeeea', sole: '#c9c9c6', band: '#7a1f35', num: '7', ink: '#e9e4d8' },
  fresher: { skin: '#c9824f', hair: '#2a1c14', style: 'flat', smile: true, shirt: '#e8e6dc', fade: '#b9c6d8', trim: '#24409a', short: '#24409a', shoe: '#eeeeea', sole: '#d8742c', num: '1', ink: '#24409a' },
  wall: { skin: '#a9683e', hair: '#17120f', style: 'short', beard: '#1b1411', shirt: '#3d5a34', fade: '#26391f', trim: '#e9d08a', short: '#1d2419', shoe: '#eeeeea', sole: '#3d5a34', band: '#e9d08a', num: '4', ink: '#e9d08a', h: 1.88 },
  spin: { skin: '#b9774a', hair: '#3a2216', style: 'messy', beard: '#3b2417', shirt: '#5b2a8c', fade: '#3a1a5c', trim: '#c79a3e', short: '#1d1526', shoe: '#b48b4b', sole: '#8a6a32', band: '#c79a3e', num: '45', ink: '#d3a944' },
  smash: { skin: '#c07a4a', hair: '#3b2417', style: 'tall', beard: '#3a2418', shirt: '#c4541f', fade: '#7a2f10', trim: '#1f2a40', short: '#1f2a40', shoe: '#273450', sole: '#e0733a', band: '#1f2a40', num: '99', ink: '#f6e6cf', h: 1.9 },
  ghost: { skin: '#d3a37a', hair: '#c9c4b8', style: 'flat', shirt: '#cfd4d8', fade: '#8f989f', trim: '#59626a', short: '#59626a', shoe: '#dfe2e4', sole: '#8f989f', num: '0', ink: '#59626a' },
  captain: { skin: '#bd7747', hair: '#38221a', style: 'short', beard: '#4a2c1c', shirt: '#1c2450', fade: '#0f1530', trim: '#d9a336', short: '#15193a', shoe: '#f0ede4', sole: '#d9a336', band: '#f0ede4', num: '10', ink: '#e3b550' },
  legend: { skin: '#8a5a3a', hair: '#d8d4c8', style: 'short', beard: '#d8d4c8', shirt: '#1b1b1d', fade: '#c99b35', trim: '#c99b35', short: '#1b1b1e', shoe: '#1d1d20', sole: '#c99b35', band: '#c99b35', num: '12', ink: '#d9ab3e' },
};
export const HOME = { tt: { shirt: '#7a1f35', fade: '#4d1322', trim: '#4d1322', short: '#17181b', band: '#7a1f35' }, bad: { shirt: '#1c2a56', fade: '#101a38', trim: '#e8e6e0', short: '#eceae4', band: '#f0eee8', ink: '#f0eee8' } };
/** Online guests: the second team's colours. */
export const AWAY = { shirt: '#1f6a5c', fade: '#0f3a33', trim: '#e9d08a', short: '#17211f', band: '#e9d08a', ink: '#e9d08a' };
/** id: a name from LOOKS, or the code of the clothes a player chose on the campus. */
export function lookOf(id, sport) { if (known(id)) return wearOf(id); if (id === 'you') return { ...LOOKS.you, ...HOME[sport] }; if (id === 'mate') return { ...LOOKS.fresher, ...HOME[sport], num: '11' }; if (id === 'guest') return { ...LOOKS.captain, ...AWAY, num: '8' }; if (id === 'guest2') return { ...LOOKS.spin, ...AWAY, num: '15' }; return LOOKS[id] || LOOKS.fresher; }

const cloth = (hex, fade, seed, back, L) => (c, w, h) => { const r = rng(seed); for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const k = (y / h - 0.45) / 0.55, f = r() < Math.pow(Math.max(0, k), 1.3) * 1.05; c.fillStyle = shade(f ? fade : hex, 1 + (r() - 0.5) * 0.07); c.fillRect(x, y, 2.02, 2.02); } if (L) { const n = back ? 2 : 4; for (let i = 0; i < n; i++) { c.fillStyle = shade(L.skin, 0.93); c.fillRect(12 + i * 1.8, i * 1.5, w - 24 - i * 3.6, 1.55); c.fillStyle = L.trim; c.fillRect(10.4 + i * 1.8, i * 1.5, 1.7, 2.4); c.fillRect(w - 12.1 - i * 1.8, i * 1.5, 1.7, 2.4); } c.fillStyle = L.trim; c.fillRect(12 + n * 1.8 - 1.8, n * 1.5, w - 24 - n * 3.6 + 3.6, 1.5); const ink = L.ink || '#e9e4d8'; if (back) { pixels(c, 'NITA', w / 2, 9, 1.15, ink); pixels(c, L.num, w / 2, 18, 3.1, ink); } else { c.fillStyle = ink; for (const [x, y] of [[28, 11], [30, 11], [29, 12.4], [31, 12.4], [28, 13.8], [30, 13.8]]) c.fillRect(x, y, 1.1, 1.1); } } };
export function build(L) {
  if (L.wear) return buildModel(L, {});
  const A = new Atlas(512, 1024, { nearest: true }), B = new Build(), t = BN.torso, sh = A.solid(L.shirt, 0.04), fd = A.solid(L.fade, 0.05), tr = A.solid(L.trim, 0.04), so = A.solid(L.short, 0.05), sk = A.patch(L.skin, 1, 0.07, 10, 18), sk2 = A.solid(L.skin, 0.035), white = A.solid('#efeee9', 0.03); const side = A.cell('ts', 14, 52, cloth(L.shirt, L.fade, 12));
  if (L.style === 'curly') { head(B, A, { ...L, style: 'messy' }, {}); const T = 0.0275, r = rng(4), h1 = A.solid(L.hair, 0.16), h2 = A.solid(shade2(L.hair), 0.2); for (let i = 0; i < 46; i++) { const a = r() * 6.283, q = 0.5 + r() * 0.5, x = Math.cos(a) * q * 7.6 * T, z = Math.sin(a) * q * 7.6 * T, y = (11.6 + (1 - q) * 3.4 + r()) * T, s = (1 + r() * 0.8) * T; B.box(BN.head, x - s, y - s * 0.6, z - s, x + s, y + s, z + s, i & 1 ? h1 : h2); } } else head(B, A, L, {});
  B.box(t, -0.218, 0, -0.118, 0.218, D.TORSO, 0.118, { all: sh, nz: A.cell('tf', 40, 52, cloth(L.shirt, L.fade, 3, false, L), 5), pz: A.cell('tb', 40, 52, cloth(L.shirt, L.fade, 8, true, L), 4), px: side, nx: side }); B.box(t, -0.226, D.TORSO - 0.05, -0.1, 0.226, D.TORSO + 0.006, 0.1, sh); collar(B, A, L); B.box(t, -0.224, -0.05, -0.124, 0.224, 0.03, 0.124, fd);
  B.box(BN.pelvis, -0.21, -0.1, -0.116, 0.21, 0.05, 0.116, so);
  for (const s of [-1, 1]) {
    const R = s > 0, th = R ? BN.thR : BN.thL, sn = R ? BN.shR : BN.shL, ft = R ? BN.ftR : BN.ftL; B.box(th, -0.103, -0.225, -0.112, 0.103, 0.05, 0.112, so); B.box(th, s > 0 ? 0.1 : -0.107, -0.225, -0.03, s > 0 ? 0.107 : -0.1, 0.04, 0.03, tr); B.box(th, -0.086, -D.THIGH - 0.012, -0.094, 0.086, -0.2, 0.094, sk); B.box(sn, -0.082, -D.SHIN + 0.05, -0.09, 0.082, 0.028, 0.088, sk); B.box(sn, -0.087, -D.SHIN - 0.03, -0.094, 0.087, -D.SHIN + 0.075, 0.092, white); B.box(sn, -0.088, -D.SHIN + 0.045, -0.095, 0.088, -D.SHIN + 0.06, 0.093, tr);
    const y = -D.ANKLE, m = A.solid(L.shoe, 0.035), q = A.solid(L.sole, 0.03); B.box(ft, -0.09, y, -0.195, 0.09, y + 0.026, 0.104, q); B.box(ft, -0.0885, y + 0.025, -0.192, 0.0885, y + 0.07, 0.1, m); B.box(ft, -0.086, y + 0.062, -0.135, 0.086, y + 0.105, 0.098, m); B.box(ft, s > 0 ? 0.088 : -0.091, y + 0.035, -0.09, s > 0 ? 0.091 : -0.088, y + 0.055, 0.05, q); B.box(ft, -0.045, y + 0.069, -0.165, 0.045, y + 0.08, -0.13, tr);
    const ua = R ? BN.uaR : BN.uaL, fa = R ? BN.faR : BN.faL, U = D.UPPER, F = D.FORE; B.box(ua, -0.075, -0.17, -0.082, 0.075, 0.07, 0.082, sh); B.box(ua, -0.077, -0.188, -0.084, 0.077, -0.162, 0.084, tr); B.box(ua, -0.062, -U - 0.03, -0.068, 0.062, -0.165, 0.068, sk); B.box(fa, -0.061, -F + 0.004, -0.066, 0.061, 0.032, 0.066, sk); if (L.band) B.box(fa, -0.066, -F + 0.035, -0.071, 0.066, -F + 0.1, 0.071, A.solid(L.band, 0.05)); hand(B, A, L, {}, s);
  } void sk2; return { geo: B.geometry(true, 1.9, 0.95), map: A.texture(), tris: B.triangles };
}
function shade2(h) { const n = parseInt(h.slice(1), 16), f = (s) => Math.min(255, (((n >> s) & 255) * 1.9 + 10) | 0); return '#' + ((f(16) << 16) | (f(8) << 8) | f(0)).toString(16).padStart(6, '0'); }
