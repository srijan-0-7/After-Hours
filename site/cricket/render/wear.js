// The clothes a player chose on the campus (look/wear.js), built onto the skeletons of the sports. Basketball, cricket and the racket games
// have different proportions but the same bone names, so one builder serves all of them. Everything ends up in one mesh with one picture.
import { validWear } from '../../basketball/net/protocol.js';
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x), ss = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
const W = () => globalThis.NitaWear;

/** A code this page can draw, or ''. */
export const known = (s) => (W() && validWear(s) ? s : '');
/** The code of the person who plays here: from the campus, otherwise what this browser remembers. '' keeps the game's own old look. */
export const myWear = (profile) => known(profile?.wear) || known(W()?.mine());
export const lookFor = (code) => W().look(code);
/** Women are drawn a little narrower. */
export const widthOf = (R) => (R.female ? 0.9 : 1);

const GRID = { front: [16, 20], back: [16, 20], side: [8, 20], upper: [8, 10], fore: [8, 10], hip: [16, 6], thigh: [8, 12], shin: [8, 12] };
/** Painted cloth as an atlas cell, one texel block per painted block. */
export const cloth = (A, R, part, S = 8) => A.cell('wear-' + part, GRID[part][0], GRID[part][1], (c, w, h) => W().paint(c, part, 0, 0, w, h, R), S);
/** A part of a cell, in fractions from its upper left corner. */
export const cut = (r, x0, y0, x1, y1) => [mix(r[0], r[2], x0), mix(r[3], r[1], y1), mix(r[0], r[2], x1), mix(r[3], r[1], y0)];
const RIB = new Set(['sweater', 'sweatshirt', 'hoodie', 'varsity', 'fairisle', 'reindeer']), BELT = { santa: [14, 17], elf: [14, 16], regent: [13, 15], ash: [15, 17], nomad: [13, 15] }, CUFF = { sweater: 8, sweatshirt: 8, hoodie: 8, varsity: 8, fairisle: 8, reindeer: 8, shirt: 8, denim: 8, kurta: 8, santa: 7, elf: 8, nomad: 8 };
const neckOf = (R) => ({ jersey: R.trim, tee: W().shade(R.shirt, 0.78), sweater: R.trim, sweatshirt: W().shade(R.shirt, 0.78), varsity: R.trim, kurta: R.trim, fairisle: R.trim, reindeer: '#b3202c', elf: R.trim, regent: '#50575d', nomad: R.trim }[R.top]);

/** Extra bones for cloth that hangs over the hips, all in pelvis space: torso, thighs and shins once more, and a cape of its own. */
export const HANG = Object.freeze({ torso: 0, thL: 1, thR: 2, shL: 3, shR: 4, cape: 5, N: 6 });
const capeAt = (K) => [0, K.waist + 0.02, K.torso[1] * 1.16];
/** Adds them to the lists a skeleton is made from. K = body measures, see dress(). */
export function hangBones(THREE, bones, inverses, group, K) {
  const { BN, D } = K, hx = D.HIPX * K.wide, T = (x, y, z) => new THREE.Matrix4().makeTranslation(x, y, z), c = capeAt(K), cape = new THREE.Bone(); group.add(cape);
  bones.push(bones[BN.torso], bones[BN.thL], bones[BN.thR], bones[BN.shL], bones[BN.shR], cape); inverses.push(T(0, -K.waist, 0), T(hx, 0, 0), T(-hx, 0, 0), T(hx, D.THIGH, 0), T(-hx, D.THIGH, 0), T(-c[0], -c[1], -c[2])); return cape;
}
/** Hangs the cape for this frame: down from the belt, trailing with speed, never through a leg behind it. forward = metres a second. */
export function swingCape(THREE, cape, b, K, lean, forward, dt, first) {
  const { BN } = K, t = b[BN.torso], c = capeAt(K), u = cape.userData, P = u.p ||= new THREE.Vector3(), e = u.e ||= new THREE.Euler(0, 0, 0, 'YXZ'), len = K.torso[2] * 0.95; P.set(0, 0.02, c[2]).applyQuaternion(t.quaternion).add(t.position); cape.position.copy(P);
  let a = clamp(0.05 + forward * 0.085, 0.02, 0.75); if (lean > 0.6) a = Math.max(a, lean); for (const i of [BN.shL, BN.shR, BN.ftL, BN.ftR]) { const q = b[i].position, dy = P.y - q.y; if (dy > 0.04 && dy < len + 0.1) a = Math.max(a, Math.atan2(q.z + K.shin[1] + 0.03 - P.z, dy)); }
  a = Math.min(a, 1.5); u.a = first || u.a === undefined ? a : u.a + (a - u.a) * (1 - Math.exp(-(a > u.a ? 22 : 7) * dt)); e.setFromQuaternion(t.quaternion, 'YXZ'); const yaw = e.y; cape.quaternion.setFromEuler(e.set(-u.a, yaw * 0.8, 0, 'YXZ'));
}

/** One cloth box over the hips, cut into strips that bend with the legs. b in pelvis space; kind 'cape' or 'skirt'. */
function strips(B, K, b, rect, kind) {
  const { BN, D, base } = K, hx = D.HIPX * K.wide, [x0, y0, z0, x1, y1, z1] = b, X = kind === 'skirt' && x0 < -0.05 && x1 > 0.05 ? [x0, -0.022, 0.022, x1] : [x0, x1], n = Math.max(1, Math.ceil((y1 - y0) / 0.085)), Y = Array.from({ length: n + 1 }, (_, i) => y0 + (y1 - y0) * i / n);
  const weigh = (x, y) => {
    const L = [], put = (bone, w) => { if (w > 1e-3) L.push([bone, w]); }; const top = K.waist - y;
    if (kind === 'cape') { const k = ss(0, 0.16, top); put(base + HANG.torso, 1 - k); put(base + HANG.cape, k); }
    else { const h = ss(-0.01, 0.06, top), q = ss(-0.03, 0.075, -y), s = ss(D.THIGH - 0.07, D.THIGH + 0.14, -y) * 0.7, r = clamp(0.5 + x / 0.044, 0, 1); put(base + HANG.torso, 1 - h); put(BN.pelvis, h * (1 - q)); put(base + HANG.thL, h * q * (1 - r) * (1 - s)); put(base + HANG.thR, h * q * r * (1 - s)); put(base + HANG.shL, h * q * (1 - r) * s); put(base + HANG.shR, h * q * r * s); }
    L.sort((p, q) => q[1] - p[1]).length = Math.min(4, L.length); const t = L.reduce((a, q) => a + q[1], 0); return L.map(([i, w]) => [i, w / t]);
  };
  const quad = (P, N) => { const o = B.p.length / 3; P.forEach((q, j) => { B.p.push(...q); B.n.push(...N); B.u.push(j === 1 || j === 2 ? rect[2] : rect[0], j > 1 ? rect[3] : rect[1]); B.b.push(BN.pelvis); (B.soft ||= []).push([o + j, weigh(q[0], q[1])]); }); B.i.push(o, o + 1, o + 2, o, o + 2, o + 3); };
  for (let i = 0; i < X.length - 1; i++) { const a = X[i], c = X[i + 1]; for (let j = 0; j < n; j++) { const d = Y[j], e = Y[j + 1]; quad([[a, d, z1], [c, d, z1], [c, e, z1], [a, e, z1]], [0, 0, 1]); quad([[c, d, z0], [a, d, z0], [a, e, z0], [c, e, z0]], [0, 0, -1]); } quad([[a, y1, z1], [c, y1, z1], [c, y1, z0], [a, y1, z0]], [0, 1, 0]); quad([[a, y0, z0], [c, y0, z0], [c, y0, z1], [a, y0, z1]], [0, -1, 0]); }
  for (let j = 0; j < n; j++) { const d = Y[j], e = Y[j + 1]; quad([[x1, d, z1], [x1, d, z0], [x1, e, z0], [x1, e, z1]], [1, 0, 0]); quad([[x0, d, z0], [x0, d, z1], [x0, e, z1], [x0, e, z0]], [-1, 0, 0]); }
}
/** For the geometry() of both builders: replaces the single bone of the cloth vertices. */
export function softSkin(list, index, weight) { if (list) for (const [i, L] of list) for (let k = 0; k < 4; k++) { index[i * 4 + k] = L[k] ? L[k][0] : 0; weight[i * 4 + k] = L[k] ? L[k][1] : 0; } }

/** Box for a body seen from close by: bevelled edges in the plain colour of the cloth, not in its pattern. */
const soft = (B, e) => (b, x0, y0, z0, x1, y1, z1, u) => B.cbox(b, x0, y0, z0, x1, y1, z1, e, u.py && u.all ? { px: u.all, nx: u.all, pz: u.all, nz: u.all, ...u, all: u.py } : u);
/**
 * Measures K of a rig, metres: BN bones, D joint lengths {HIPX, THIGH, SHIN, ANKLE, UPPER, FORE}, base = index of the first hang bone, wide, waist = torso origin above the hips,
 * head [half width, height], torso [half width, half depth, height], hip/thigh/shin/upper/fore [half width, half depth], hip also [.., top, bottom].
 */
export function dress(B, A, R, K, { helmet = false, long = 9, fine = false, head = true, body = true, collar = body } = {}) {
  const { BN, D } = K, S = (c, g = 0.045) => A.solid(c, g), S2 = fine ? 10 : 8, box = fine ? soft(B, 0.006) : (...a) => B.box(...a), { shade } = W(), skin = S(R.skin, 0.025), skin2 = S(R.skin2, 0.02), T = R.top, [hw, hh] = K.head, [tx, tz, th] = K.torso, w = K.wide;
  if (head) {
    const b = BN.head, f = A.cell('wear-face', 20, 20, (c, x, y) => W().face(c, 0, 0, x, y, R), S2); B.box(b, -hw, 0, -hw, hw, hh, hw, { all: skin, nz: f, ny: skin2 }); B.box(b, -hw * 0.14, hh * 0.32, -hw * 1.17, hw * 0.14, hh * 0.5, -hw + 0.004, { all: skin, ny: skin2 });
    if (!R.hatFull || helmet) for (const s of [-1, 1]) B.box(b, s > 0 ? hw - 0.004 : -hw * 1.08, hh * 0.32, -hw * 0.2, s > 0 ? hw * 1.08 : -hw + 0.004, hh * 0.58, hw * 0.2, skin2);
  }
  let skirt = false; const under = helmet && R.hat === 'scarf', list = W().gear(R, { helmet: helmet && !under }); if (helmet && R.hat === 'turban') list.push({ on: 'head', b: [-0.55, 0.66, -0.555, 0.55, 1.02, 0.56], c: R.hatc });
  const cape0 = (q) => q[2] > 0.57 && q[5] > 0.69, deep = list.reduce((a, g) => (g.on === 'hip' && !cape0(g.b) ? Math.max(a, -g.b[1] * th) : a), 0.001), fit = Math.min(1, long / deep);
  for (const { on, b: q, c } of list) {
    if (on === 'head') { if (!head || under && q[4] > 1.05) continue; let [x0, y0, z0, x1, y1, z1] = q; if (R.style === 'braids' && y1 < 0.1 && Math.abs(x0 + x1) > 0.8) { const z = tz / hw / 2; z0 = -z - 0.19; z1 = -z + 0.02; } B.box(BN.head, x0 * 2 * hw, y0 * hh, z0 * 2 * hw, x1 * 2 * hw, y1 * hh, z1 * 2 * hw, S(c, 0.055)); }
    else if (on === 'torso') { if (body || collar && q[1] > 0.85) B.box(BN.torso, q[0] * 2 * tx, q[1] * th, q[2] * 2 * tz, q[3] * 2 * tx, q[4] * th, q[5] * 2 * tz, S(c)); }
    else if (body) { const cape = cape0(q), m = cape ? th : th * fit, y0 = q[1] * m, y1 = q[4] * m; skirt ||= !cape; strips(B, K, [q[0] * 2 * tx, y0 + K.waist, q[2] * 2 * tz, q[3] * 2 * tx, y1 + K.waist + (y1 > -0.01 && !cape ? 0.018 : 0), q[5] * 2 * tz], S(c), cape ? 'cape' : 'skirt'); }
  }
  if (collar) { const n = neckOf(R), a = hw * 0.47; B.box(BN.torso, -a, th - 0.02, -a, a, th + 0.05, a, skin2); if (n) { const o = a + 0.022, u = S(n), h = T === 'kurta' || T === 'regent' ? 0.034 : 0.018; B.box(BN.torso, -o, th - 0.004, -o, o, th + h, -a, u).box(BN.torso, -o, th - 0.004, a, o, th + h, o, u).box(BN.torso, -o, th - 0.004, -a, -a, th + h, a, u).box(BN.torso, a, th - 0.004, -a, o, th + h, a, u); } }
  if (!body) return;
  // trunk
  const F = cloth(A, R, 'front', S2), Bk = cloth(A, R, 'back', S2), Sd = cloth(A, R, 'side', S2), top = S(R.shirt), pants = S(R.pants), t = BN.torso;
  box(t, -tx, 0, -tz, tx, th, tz, { nz: F, pz: Bk, px: Sd, nx: Sd, py: top, ny: top, all: top });
  const ring = (j0, j1, o) => { const u = (r) => cut(r, 0, j0 / 20, 1, j1 / 20), c = u(Sd); B.box(t, -tx - o, th * (1 - j1 / 20), -tz - o, tx + o, th * (1 - j0 / 20), tz + o, { nz: u(F), pz: u(Bk), px: c, nx: c, py: cut(Sd, 0.1, (j0 + 0.2) / 20, 0.9, (j0 + 0.8) / 20), ny: cut(Sd, 0.1, (j1 - 0.8) / 20, 0.9, (j1 - 0.2) / 20) }); };
  const plate = (i0, j0, i1, j1, o) => { const X = (i) => tx - 2 * tx * i / 16, a = cut(F, i0 / 16, j0 / 20, i1 / 16, j1 / 20); B.box(t, X(i1), th * (1 - j1 / 20), -tz - o, X(i0), th * (1 - j0 / 20), -tz + 0.002, { nz: a, all: cut(a, 0, 0, 0.12, 0.12) }); };
  if (RIB.has(T)) ring(18, 20, 0.007); if (BELT[T]) ring(BELT[T][0], BELT[T][1], 0.009); if (T === 'hoodie') plate(3, 12, 13, 17, 0.012); if (T === 'regent') plate(4, 0, 12, 12, 0.014); if (T === 'denim') { plate(2, 6, 6, 8, 0.008); plate(10, 6, 14, 8, 0.008); } if (T === 'shirt') plate(10, 6, 14, 10, 0.006); if (T === 'ash') plate(2, 11, 6, 15, 0.016); if (T === 'sandsuit') { plate(3, 2, 7, 7, 0.01); plate(9, 2, 13, 7, 0.01); plate(4, 9, 12, 13, 0.012); }
  // hips and legs
  const H = cloth(A, R, 'hip', S2), id = R.bottom, [px, pd, p0, p1] = K.hip, pz = skirt ? pd * 0.88 : pd; box(BN.pelvis, -px * w, p0, -pz * w, px * w, p1, pz * w, { all: H, py: pants, ny: pants }); if (id === 'jeans' || id === 'cargo') { const l = S('#4a3220'), y = K.waist - 0.012; B.box(BN.pelvis, -px * w - 0.004, y - 0.03, -pz * w - 0.004, px * w + 0.004, y, pz * w + 0.004, l); B.box(BN.pelvis, -0.02, y - 0.032, -pz * w - 0.009, 0.02, y + 0.002, -pz * w - 0.003, S('#c9b27a')); }
  const Th = cloth(A, R, 'thigh', S2), Sh = cloth(A, R, 'shin', S2), lw = 0.5 + w / 2, bare = R.bare, boot = id === 'santa' || T === 'regent';
  for (const s of [-1, 1]) {
    const r = s > 0, a = r ? BN.thR : BN.thL, b = r ? BN.shR : BN.shL, f = r ? BN.ftR : BN.ftL, [ax, az] = K.thigh, [bx, bz] = K.shin, X = ax * lw, Z = az * lw, x = bx * lw, z = bz * lw, out = (bone, d, y0, z0, y1, z1, c, q) => B.box(bone, s > 0 ? q - 0.002 : -q - d, y0, z0, s > 0 ? q + d : -q + 0.002, y1, z1, c);
    if (bare) { const n = D.THIGH * 0.88, g = 0.012; box(a, -X - g, -n, -Z - g, X + g, 0.04, Z + g, { all: Th, py: pants, ny: S(R.pants2) }); B.box(a, -x * 0.95, -D.THIGH - 0.02, -z * 0.95, x * 0.95, -n + 0.02, z * 0.95, skin); }
    else box(a, -X, -D.THIGH - 0.02, -Z, X, 0.04, Z, { all: Th, py: pants, ny: pants });
    const yb = -D.SHIN - 0.02; if (bare) { const sock = yb + 0.115; box(b, -x * 0.93, yb, -z * 0.93, x * 0.93, 0.03, z * 0.93, skin); B.box(b, -x, yb, -z, x, sock, z, { all: cut(Sh, 0, 8 / 12, 1, 1), py: S(R.sock), ny: S(R.sock) }); } else box(b, -x, yb, -z, x, 0.03, z, { all: Sh, py: pants, ny: pants });
    if (id === 'cargo') { out(a, 0.016, -D.THIGH * 0.86, -Z * 0.55, -D.THIGH * 0.4, Z * 0.6, S(R.pants2), X); out(a, 0.02, -D.THIGH * 0.5, -Z * 0.6, -D.THIGH * 0.38, Z * 0.65, S(shade(R.pants, 0.66)), X); }
    if (id === 'jeans' || id === 'cargo' || id === 'track') B.box(b, -x - 0.005, yb + 0.004, -z - 0.005, x + 0.005, yb + 0.05, z + 0.005, { all: cut(Sh, 0, 10 / 12, 1, 1) });
    if (id === 'greaves') { B.box(b, -x * 0.62, -0.07, -z - 0.022, x * 0.62, 0.05, -z, S('#8d959b')); B.box(b, -x * 0.42, yb + 0.07, -z - 0.014, x * 0.42, -0.08, -z, S('#7d858c')); }
    if (id === 'wraps') for (const y of [-0.09, -0.17, -0.25]) B.box(b, -x - 0.004, y, -z - 0.004, x + 0.004, y + 0.022, z + 0.004, S('#8a7454'));
    if (boot) { const y = yb + 0.15; B.box(b, -x - 0.006, yb, -z - 0.006, x + 0.006, y, z + 0.006, S(T === 'regent' ? '#767e85' : R.shoe)); if (id === 'santa') B.box(b, -x - 0.013, y - 0.012, -z - 0.013, x + 0.013, y + 0.026, z + 0.013, S('#f4f1ea')); }
    if (K.shoe) K.shoe(f, s); else { const y = -D.ANKLE, m = S(R.shoe, 0.035), q = S(R.sole, 0.03), sx = Math.max(x + 0.002, 0.086 * lw); box(f, -sx - 0.002, y, -0.195, sx + 0.002, y + 0.026, 0.104, q); box(f, -sx, y + 0.025, -0.192, sx, y + 0.07, 0.1, m); box(f, -sx + 0.003, y + 0.062, -0.135, sx - 0.003, y + 0.108, 0.098, m); out(f, 0.003, y + 0.035, -0.09, y + 0.055, 0.05, S(R.trim), sx - 0.001); B.box(f, -0.045, y + 0.069, -0.165, 0.045, y + 0.08, -0.13, q); B.box(f, -0.05, y + 0.1, -0.128, 0.05, y + 0.112, -0.096, q); }
  }
}
/** Sleeves and forearms down to the wrist. bones {ua, fa}. The hands are the game's own, in glove or skin colour: see handColour. */
export function sleeve(B, A, R, K, s, { fine = false, cuffs = true, wrist = 0 } = {}) {
  const { BN, D } = K, r = s > 0, ua = r ? BN.uaR : BN.uaL, fa = r ? BN.faR : BN.faL, [ux, uz] = K.upper, [fx, fz] = K.fore, S2 = fine ? 10 : 8, box = fine ? soft(B, 0.007) : (...a) => B.box(...a), skin = A.solid(R.skin, 0.03), U = cloth(A, R, 'upper', S2), F = cloth(A, R, 'fore', S2), top = cut(R.long ? F : U, 0.02, 0.32, 0.1, 0.38), T = R.top, yt = K.shoulder;
  if (R.long) {
    box(ua, -ux, -D.UPPER - 0.03, -uz, ux, yt, uz, { all: U, py: top, ny: top }); box(fa, -fx, -D.FORE - 0.004 + wrist, -fz, fx, 0.036, fz, { all: F, py: top, ny: top });
    if (cuffs && CUFF[T]) { const g = 0.007, y0 = -D.FORE - 0.006 + wrist, y1 = y0 + (D.FORE - wrist) * (10 - CUFF[T]) / 10; B.box(fa, -fx - g, y0, -fz - g, fx + g, y1, fz + g, { all: cut(F, 0, CUFF[T] / 10, 1, 1) }); }
    if (T === 'regent') for (const y of [-0.05, -0.15, -0.25]) B.box(ua, -ux - 0.006, y - 0.045, -uz - 0.006, ux + 0.006, y, uz + 0.006, A.solid('#99a1a8', 0.06)); if (T === 'ash') B.box(ua, -ux - 0.004, -0.17, -uz - 0.004, ux + 0.004, -0.135, uz + 0.004, A.solid('#d3641e', 0.05));
  } else {
    const n = D.UPPER * 0.68; box(ua, -ux * 0.86, -D.UPPER - 0.03, -uz * 0.86, ux * 0.86, -n + 0.03, uz * 0.86, skin); box(ua, -ux, -n, -uz, ux, yt, uz, { all: cut(U, 0, 0, 1, 0.7), py: top, ny: top }); B.box(ua, -ux - 0.003, -n - 0.004, -uz - 0.003, ux + 0.003, -n + 0.022, uz + 0.003, A.solid(R.trim, 0.04)); box(fa, -fx * 0.94, -D.FORE - 0.004 + wrist, -fz * 0.94, fx * 0.94, 0.032, fz * 0.94, skin);
  }
}
/** An arm seen from the eye: B1 the forearm from the wrist down to the elbow, B2 the upper arm from the elbow down to the shoulder, each along -y and `len` long. */
export function eyeArm(B1, B2, A, R, len, hw) {
  const up = (r) => [r[0], r[3], r[2], r[1]], F = cloth(A, R, 'fore', 10), U = cloth(A, R, 'upper', 10), T = R.top, w = R.long ? hw * 1.16 : hw, z = w * 0.94, skin = A.patch(R.skin, 1, 0.05, 8, 14), end = cut(R.long ? F : U, 0.02, 0.32, 0.1, 0.38);
  soft(B1, 0.006)(0, -w, -len, -z, w, 0, z, R.long ? { all: up(F), py: end, ny: end } : skin);
  if (R.long && CUFF[T]) { const g = 0.006, c = cut(F, 0.1, 0.84, 0.4, 0.96); soft(B1, 0.004)(0, -w - g, -0.062, -z - g, w + g, 0.006, z + g, { all: up(cut(F, 0, CUFF[T] / 10, 1, 1)), py: c, ny: c }); }
  const x = hw * 1.4, d = x * 0.96, u = up(U); soft(B2, 0.007)(0, -x, -len, -d, x, 0, d, { all: R.long ? u : up(cut(U, 0, 0, 1, 0.7)), py: end, ny: end }); if (!R.long) B2.box(0, -x - 0.003, -0.022, -d - 0.003, x + 0.003, 0.004, d + 0.003, A.solid(R.trim, 0.04));
  if (T === 'regent') for (const y of [0.05, 0.15, 0.25]) B2.box(0, -x - 0.005, -len + y, -d - 0.005, x + 0.005, -len + y + 0.045, d + 0.005, A.solid('#99a1a8', 0.06));
}
export const handColour = (R) => R.glove || R.skin;
