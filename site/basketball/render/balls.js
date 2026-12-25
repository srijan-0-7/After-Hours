// Basketballs: cube-built spheres, one cached geometry and material per skin.
import { BALL } from '../core/config.js';
import { rng } from './charTextures.js';
const THREE = window.THREE;

// zone() returns a colour index for (cap: above/below the curved seam, upper: north half, right: +x half)
const SKINS = {
  classic: { cols: ['#b8511f'], seam: '#17110f', rough: 0.5 },
  street: { cols: ['#c4622c'], seam: '#25211f', rough: 0.72, scuff: 0.62 },
  campus: { cols: ['#e9dfc6', '#1f3357'], zone: cap => cap ? 1 : 0, seam: '#16244c', rough: 0.55 },
  midnight: { cols: ['#1c1c1e'], seam: '#c79a3c', rough: 0.42 },
  festive: { cols: ['#7d1e28', '#ecd9a4'], zone: (cap, up, right) => cap ? (up || !right ? 0 : 1) : up ? 1 : 0, seam: '#1f4a2c', rough: 0.5 },
  money: { cols: ['#efe6cf'], seam: '#b98524', rough: 0.52, scuff: 0.16 },
};
const seamLat = lon => 0.225 + 0.57 * Math.pow(Math.sin(lon) ** 2, 1.1); // curved seam; lon 0 = the +z face


const VOX = 30; // cubes across the ball, like the asset sheet
/** Angular distance from a direction to the nearest seam, and its panel. */
function seamAt(x, y, z) {
  const lat = Math.asin(Math.max(-1, Math.min(1, y))), lon = Math.atan2(x, z), a = Math.abs(lat), b = Math.asin(Math.min(1, Math.abs(x))), e = 0.02, s0 = seamLat(lon), g = (seamLat(lon + e) - s0) / e / Math.max(0.2, Math.cos(s0));
  return { d: Math.min(a, b, Math.abs(a - s0) / Math.sqrt(1 + g * g)), cap: a > s0, up: lat > 0, right: Math.sin(lon) > 0 };
}
const rgb = s => new THREE.Color(s).convertSRGBToLinear();
/** Sphere made of cubes with one colour per cube, coloured from the real seam pattern. `n` cubes across. */
export function voxelBall(skin, n = VOX) {
  const S = SKINS[skin] || SKINS.street, cols = S.cols.map(rgb), seam = rgb(S.seam), r = rng(17), h = 2 / n, lim = 1 - h * 0.35, w = Math.max(0.062, h * 0.62), P = [], N = [], C = [], I = [];
  const solid = (i, j, k) => { const x = (i + 0.5) * h - 1, y = (j + 0.5) * h - 1, z = (k + 0.5) * h - 1; return x * x + y * y + z * z <= lim * lim; };
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) {
    if (!solid(i, j, k)) continue; let c = null;
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
      const d = [0, 0, 0]; d[ax] = s; if (solid(i + d[0], j + d[1], k + d[2])) continue;
      const m = [(i + 0.5) * h - 1, (j + 0.5) * h - 1, (k + 0.5) * h - 1], l = Math.hypot(...m), u = m.map(v => v / l);
      if (!c) { const q = seamAt(u[0], u[1], u[2]), base = q.d < w ? seam : cols[S.zone ? S.zone(q.cap, q.up, q.right) : 0], v = 0.93 + r() * 0.14 - (S.scuff && q.d >= w ? S.scuff * 0.12 * r() : 0); c = [base.r * v, base.g * v, base.b * v]; }
      const a = (ax + 1) % 3, b = (ax + 2) % 3, o = P.length / 3, nn = d.map((v, t) => v * 0.55 + u[t] * 0.45), nl = Math.hypot(...nn);
      for (const [e, f] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const v = m.slice(); v[ax] += s * h / 2; v[a] += e * h / 2; v[b] += f * h / 2; P.push(v[0] * BALL.R, v[1] * BALL.R, v[2] * BALL.R); N.push(nn[0] / nl, nn[1] / nl, nn[2] / nl); C.push(c[0], c[1], c[2]); }
      if (s > 0) I.push(o, o + 1, o + 2, o, o + 2, o + 3); else I.push(o, o + 2, o + 1, o, o + 3, o + 2);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g;
}
const cache = new Map();
function build(skin) { const S = SKINS[skin]; return { geo: voxelBall(skin), mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: S.rough, metalness: S.metal ? 0.12 : 0 }) }; }
export function createBallMesh(skin) {
  const id = SKINS[skin] ? skin : 'street'; if (!cache.has(id)) cache.set(id, build(id)); const e = cache.get(id);
  const m = new THREE.Mesh(e.geo, e.mat); m.castShadow = m.receiveShadow = true; m.name = 'ball-' + id; m.userData.skin = id; return m;
}
/** Removes one ball. Its geometry and material are shared: disposeAllShared() frees those. */
export function disposeBall(ball) { if (ball && ball.parent) ball.parent.remove(ball); }
export function disposeAllShared() { for (const e of cache.values()) { e.geo.dispose(); e.mat.dispose(); } cache.clear(); }
