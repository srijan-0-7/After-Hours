// Voxel player: one rigidly skinned mesh (one draw call), procedural legs and torso, arms solved to the simulation's palm positions.
import { BALL } from '../core/config.js';
import { dress, handColour, hangBones, sleeve, swingCape } from '../../cricket/render/wear.js';
import { Atlas, BoxBuilder, addHand, HAND, lookOf, shade, paintFace, paintTorso, paintTorsoSide, paintShorts } from './charTextures.js';
const THREE = window.THREE;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const ss = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;
const wrap = a => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; };

// Reference body, 1.80 m tall. The whole rig is scaled by p.h / 1.80.
export const BODY = Object.freeze({ H: 1.8, HIPX: 0.097, HIPY: 0.74, THIGH: 0.325, SHIN: 0.33, ANKLE: 0.085, WAIST: 0.80, TORSO: 0.565,
  SHX: 0.238, SHY: 0.522, UPPER: 0.33, FORE: 0.29, SHRUG: 0.075, STRETCH: 0.42, HEADY: 0.6 });
const BN = { pelvis: 0, torso: 1, head: 2, uaL: 3, uaR: 4, faL: 5, faR: 6, haL: 7, haR: 8, thL: 9, thR: 10, shL: 11, shR: 12, ftL: 13, ftR: 14,
  fL: 15, tL: 16, kL: 17, qL: 18, fR: 19, tR: 20, kR: 21, qR: 22 };
const NB = 23, HS = 0.86;

// ---- shared maths ------------------------------------------------------------------------------
const _x = V(), _y = V(), _z = V(), _d = V(), _p = V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
/**
 * Two-bone IK. Moves T onto the reachable sphere when it is too far (straight limb, never detached).
 * `extra` is how much longer the limb may become at full reach; `share` is the first bone's part of it.
 */
export function solveLimb(S, T, pole, a, b, extra, share, E) {
  _d.subVectors(T, S); let d = _d.length(); if (d < 1e-5) { _d.set(0, -1, 0); d = 1e-5; } else _d.multiplyScalar(1 / d);
  const over = clamp(d - (a + b) * 0.995, 0, extra); a += over * share; b += over * (1 - share);
  const L = a + b, lo = Math.abs(a - b) + 0.02;
  if (d > L || d < lo) { d = clamp(d, lo, L); T.copy(S).addScaledVector(_d, d); }
  const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x));
  _p.copy(pole).addScaledVector(_d, -pole.dot(_d)); if (_p.lengthSq() < 1e-8) _p.set(1, 0, 0); _p.normalize();
  E.copy(S).addScaledVector(_d, x).addScaledVector(_p, h);
}
/** Put a bone at `from` with its local -y pointing at `to`; `hint` is the wanted local +x. */
export function aimBone(bone, from, to, len, hint) {
  _y.subVectors(from, to); const d = _y.length(); _y.multiplyScalar(1 / (d || 1));
  _x.copy(hint).addScaledVector(_y, -hint.dot(_y)); if (_x.lengthSq() < 1e-6) _x.set(_y.y, -_y.x, 0.01); _x.normalize();
  _z.crossVectors(_x, _y); _m.makeBasis(_x, _y, _z);
  bone.position.copy(from); bone.quaternion.setFromRotationMatrix(_m); bone.scale.y = d / len;
}
/** Bodies dissolve (screen-door, no sorting) in the last metre before the eye: a first-person player is never blinded by a chest or a head. */
function nearFade(mat) {
  mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
  { float nf = smoothstep(0.45, 1.05, length(vViewPosition)); if (nf < 1.0) { vec2 q = floor(mod(gl_FragCoord.xy, 4.0)); vec2 a = mod(q, 2.0), b = floor(q * 0.5);
    float d = (4.0 * mod(2.0 * a.x + 3.0 * a.y, 4.0) + mod(2.0 * b.x + 3.0 * b.y, 4.0) + 0.5) / 16.0; if (nf <= d) discard; } }`); };
  mat.customProgramCacheKey = () => 'hoops-near-fade'; return mat;
}
/** Tracks a target exactly, except for sudden jumps, which are absorbed by a critically damped offset (40 ms). */
export class HandTrack {
  constructor() { this.prev = V(); this.v = V(); this.e = V(); this.ev = V(); this.out = V(); this.ok = false; }
  reset() { this.ok = false; }
  step(t, dt) {
    if (!this.ok) { this.ok = true; this.prev.copy(t); this.v.set(0, 0, 0); this.e.set(0, 0, 0); this.ev.set(0, 0, 0); return this.out.copy(t); }
    if (dt <= 0) return this.out.copy(t).add(this.e);
    _d.subVectors(t, this.prev); _p.copy(_d).addScaledVector(this.v, -dt);
    if (_p.lengthSq() > (0.05 + 4 * dt) ** 2) { this.e.addScaledVector(_p, -1); this.v.multiplyScalar(0.2); } else this.v.copy(_d).multiplyScalar(1 / dt);
    this.prev.copy(t);
    const w = 55, k = Math.exp(-w * dt);
    _d.copy(this.ev).addScaledVector(this.e, w);
    this.e.addScaledVector(_d, dt).multiplyScalar(k); this.ev.addScaledVector(_d, -w * dt).multiplyScalar(k);
    return this.out.copy(t).add(this.e);
  }
}
const _n = V(), _f = V(), _b = V(), _u = V();
/**
 * Orientation of a hand in the body frame (-z forward). Returns finger curl, writes the wanted quaternion to `q`.
 * n = palm normal, f = finger direction. `ball` is the ball centre or null.
 */
export function handPose(s, p, target, fore, ball, fp, q) {
  const k = p.anim ? p.anim.k : 'idle', main = (p.hand || 1) === s, held = p.ball >= 0;
  let curl = 0.35, near = 0;
  _f.copy(fore);
  if (held && ball) { _b.subVectors(ball, target); const d = _b.length(); near = 1 - ss((d - 0.17) / 0.22); if (d > 1e-4) _b.multiplyScalar(1 / d); }
  if (k === 'follow' && main) { _n.set(-s * 0.1, -1, 0.12); _f.set(-s * 0.1, -0.12, -1); curl = 0.5; }
  else if (k === 'follow' || k === 'shoot' || k === 'gather') { _n.set(-s, 0.1, -0.35); _f.y += 0.6; curl = 0.25; }
  else if (k === 'dribble' || k === 'move') { if (main) { _n.set(0, -1, 0); _f.set(-s * 0.15, 0, -1); curl = 0.22; } else { _n.set(-s * 0.7, -0.7, -0.1); } }
  else if (k === 'stance') { _n.set(-s * 0.15, 0.35, -1); curl = 0.08; }
  else if (k === 'block' || k === 'hang') { _n.set(-s * 0.08, k === 'hang' ? -0.3 : 0.1, -1); _f.y += 0.5; curl = k === 'hang' ? 1.2 : 0; }
  else if (k === 'steal' || k === 'reach') { _n.set(-s * 0.6, 0.35, -0.6); curl = 0.12; }
  else if (k === 'pass') { _n.set(s * 0.45, -0.45, -0.8); _f.z -= 0.5; curl = 0.1; }
  else if (k === 'layup' || k === 'dunk') { _n.set(-s * 0.5, k === 'dunk' ? -0.4 : 0.5, -0.5); curl = 0.3; }
  else if (fp) { _n.set(-s * 0.55, -0.8, -0.1); _f.x -= s * 0.35; _f.z -= 0.3; curl = 0.42; }
  else { _n.set(-s, 0, -0.12); curl = 0.16; }
  if (near > 0) {
    _n.normalize().lerp(_b, near); if (_n.lengthSq() < 0.04) _n.copy(_b); curl = mix(curl, 0.62, near);
    if (k !== 'dribble' && k !== 'move') { _f.lerp(fore, near); _f.y += (fp ? 1.15 : 0.45) * near; }
  }
  _n.normalize(); _f.normalize();
  _u.copy(_f).addScaledVector(_n, -_f.dot(_n)); let l = _u.length();
  if (l < 0.4) { const back = _n.y > 0.3 && (k === 'shoot' || k === 'gather') ? 1 : -1; _u.z += back * (0.4 - l) * 2; _u.addScaledVector(_n, -_u.dot(_n)); }
  _f.copy(_u).normalize();
  _y.copy(_f).negate(); _z.copy(_n).negate(); _x.crossVectors(_y, _z); q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
  return curl;
}
/** Ball centre in the body frame: the real one when given, otherwise inferred from two hands on the ball. */
export function ballCentre(p, given, inv, L, R, out) {
  if (p.ball < 0) return null;
  if (given) { if (given.isVector3) out.copy(given); else out.set(given[0], given[1], given[2]); return out.applyMatrix4(inv); }
  const d = L.distanceTo(R); if (d > 0.12 && d < 0.3) return out.addVectors(L, R).multiplyScalar(0.5);
  return null;
}

// ---- model -------------------------------------------------------------------------------------
const models = new Map();
function hair(B, A, L) {
  const T = 0.0305, h = A.solid(L.hair, 0.09), b = BN.head, st = L.style, top = st === 'tall' ? 0.03 : 0;
  const W = 5 * T, o = 0.011, y0 = 9 * T; // hairline
  if (st === 'fade') {
    B.box(b, -W - 0.004, y0, -W - 0.004, W + 0.004, 0.345, W + 0.004, h);
    const f = A.solid(shade2(L.hair, L.skin, 0.62)); B.box(b, -W - 0.003, y0 - T, -W + 0.004, W + 0.003, y0, W + 0.003, f);
    const lt = A.solid(shade2(L.hair, '#6a5648', 0.6)); let i = 0; // tight curls, a checker of low cubes
    for (let x = -4; x < 4; x++) for (let z = -5; z < 5; z++) { i++; if ((x + z) & 1) B.box(b, x * T, 0.34, z * T, (x + 1) * T, 0.366 + (i * 7 % 3) * 0.006, (z + 1) * T, i % 3 ? h : lt); }
    for (let x = -3; x < 5; x += 2) for (let y = 0; y < 2; y++) B.box(b, (x + y) * T, 0.29 + y * T, -W - 0.01, (x + y + 1) * T, 0.29 + (y + 1) * T, -W, lt);
    B.box(b, -4 * T, 0.335, -4.5 * T, 4 * T, 0.36, 4.5 * T, h);
    return;
  }
  const band = st === 'band', yT = 0.345 + top;
  B.box(b, -W - o, y0, -W - o, W + o, yT - 0.012, W + o, h);                      // crown
  B.box(b, -W + 0.004, yT - 0.02, -W + 0.004, W - 0.004, yT + 0.014, W - 0.004, h);
  B.box(b, -W + 1.2 * T, yT, -W + 1.2 * T, W - 1.2 * T, yT + 0.036, W - 1.2 * T, h);
  if (!band) { // fringe corners step down over the forehead
    B.box(b, W - 1.1 * T, y0 - T, -W - o, W + o, y0 + 0.01, -W + T, h); B.box(b, -W - o, y0 - T, -W - o, -W + 0.8 * T, y0 + 0.01, -W + T, h);
    if (st === 'fringe') { B.box(b, W - 2.2 * T, y0 - 0.9 * T, -W - o - 0.004, W + o + 0.002, y0 + 0.02, -W + T, h); B.box(b, -W - o - 0.002, y0 - 1.8 * T, -W - o - 0.002, -W + 0.4 * T, y0, -W + T, h); }
  }
  const side = band ? [9, 8, 7.4, 6.4, 5.8, 5.8, 3, 2.2, 1.6, 1.6] : [8, 8, 7, 6.6, 5.8, 5.8, 3.4, 2.6, 1.8, 1.8]; // hair bottom by depth, front to back
  for (const s of [-1, 1]) for (let i = 0; i < 10; i++) {
    const z = -W + i * T, a = s > 0 ? W - 0.02 : -W - o, c = s > 0 ? W + o : -W + 0.02;
    B.box(b, a, side[i] * T, z, c, y0 + 0.01, z + T + (i === 9 ? o : 0), h);
  }
  B.box(b, -W, 1.8 * T, W - 0.02, W, y0 + 0.01, W + o, h);
  if (band) {
    const hb = A.solid(L.headband, 0.02), g = o + 0.014;
    B.box(b, -W - g, y0 - 0.55 * T, -W - g, W + g, y0 + 1.55 * T, W + g, hb);
  }
}
function shade2(a, b, t) { const f = i => Math.round(mix(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), t)).toString(16).padStart(2, '0'); return '#' + f(1) + f(3) + f(5); }
const hexShade = (h, m) => shade2(h, m > 1 ? '#ffffff' : '#000000', Math.abs(m - 1));

/** Measures for the shared clothes builder (cricket/render/wear.js). */
const WEAR = { BN, D: { HIPX: BODY.HIPX, THIGH: BODY.THIGH, SHIN: BODY.SHIN, ANKLE: BODY.ANKLE, UPPER: BODY.UPPER, FORE: BODY.FORE }, base: NB, waist: BODY.WAIST - BODY.HIPY - 0.002, head: [0.1525, 0.32],
  torso: [0.186, 0.108, BODY.TORSO], hip: [0.187, 0.112, -0.085, 0.064], thigh: [0.08, 0.088], shin: [0.064, 0.07], upper: [0.056, 0.066], fore: [0.054, 0.063], shoulder: 0.036 };
const measures = (L) => (L.K ||= { ...WEAR, wide: L.wide, torso: [WEAR.torso[0] * L.wide, WEAR.torso[1] * L.wide, WEAR.torso[2]] });
function dressedModel(L) {
  const A = new Atlas(512, 1024), B = new BoxBuilder(), R = L.wear, K = { ...measures(L), shoe: (b, s) => shoe(B, A, L, b, s) }, hand = A.solid(handColour(R), 0.025);
  dress(B, A, R, K, { long: 0.42 });
  for (const s of [-1, 1]) { const r = s > 0, f = r ? BN.fR : BN.fL, t = r ? BN.tR : BN.tL; sleeve(B, A, R, K, s); addHand(B, { hand: r ? BN.haR : BN.haL, f: [f, f, f, f], t: [t, t, t, t], th: r ? BN.kR : BN.kL, th2: r ? BN.qR : BN.qL }, s, HS, hand, true); }
  return modelOf(L, A, B);
}
function modelOf(L, A, B) { const map = A.texture(); return { L, geo: B.geometry(1.7, 0.95), map, mat: nearFade(new THREE.MeshStandardMaterial({ map, roughness: 0.82, metalness: 0 })), refs: 0 }; }
function buildModel(id) {
  const L = lookOf(id); if (L.wear) return dressedModel(L); const A = new Atlas(512, 1024), B = new BoxBuilder(), w = L.wide, D = BODY;
  const skin = A.solid(L.skin, 0.025), dark = A.solid(hexShade(L.skin, 0.86), 0.02), shorts = A.solid(L.shorts), jersey = A.solid(L.jersey), trim = A.solid(L.trim);
  // head: origin at the chin line, face towards -z
  const T = 0.0305, W = 5 * T, k = 1 / (L.small || 1); void k;
  const face = A.cell('face', 20, 24, paintFace(L), 8);
  B.box(BN.head, -W, 0.5 * T, -W, W, 10.5 * T, W, { all: skin, nz: [face[0], face[1] + (face[3] - face[1]) / 24, face[2], face[1] + (face[3] - face[1]) * 10.5 / 12] });
  B.box(BN.head, -W + 0.5 * T, 0, -W + 0.0005, W - 0.5 * T, 0.6 * T, W - 0.5 * T, L.goatee ? { all: dark, nz: [mix(face[0], face[2], 0.05), face[1], mix(face[0], face[2], 0.95), mix(face[1], face[3], 1.2 / 24)] } : { all: dark, nz: skin });
  B.box(BN.head, 0.1 * T - 0.02, 6.1 * T * 0.5, -W - 0.008, 0.02, 4.2 * T, -W + 0.01, skin); // nose
  for (const s of [-1, 1]) B.box(BN.head, s > 0 ? W - 0.01 : -W - 0.012, 3.4 * T, -0.3 * T, s > 0 ? W + 0.012 : -W + 0.01, 6 * T, 0.9 * T, dark); // ears
  hair(B, A, L);
  if (L.glasses) {
    const g = A.solid('#3d4149', 0.06), z0 = -W - 0.03, z1 = -W - 0.012;
    for (const s of [-1, 1]) {
      const c = s * 0.092, o = 0.047, i = 0.031, y = 5.6 * T;
      B.box(BN.head, c - o, y + i, z0, c + o, y + o, z1, g).box(BN.head, c - o, y - o, z0, c + o, y - i, z1, g);
      B.box(BN.head, c - o - 0.006, y - i, z0, c - i, y + i, z1, g).box(BN.head, c + i, y - i, z0, c + o + 0.006, y + i, z1, g);
      B.box(BN.head, s > 0 ? W + 0.012 : -W - 0.022, y + 0.004, z0, s > 0 ? W + 0.022 : -W - 0.012, y + 0.022, 0.02, g);
      B.box(BN.head, s > 0 ? c + o : -W - 0.022, y + 0.004, z0, s > 0 ? W + 0.022 : c - o, y + 0.022, z1, g);
    }
    B.box(BN.head, -0.05, 5.6 * T + 0.004, z0, 0.05, 5.6 * T + 0.02, z1, g);
  }
  // torso: origin at the waist
  const tw = 0.186 * w, td = 0.108, tf = A.cell('tf', 30, 45, paintTorso(L, false), 6), tb = A.cell('tb', 30, 45, paintTorso(L, true), 6), ts = A.cell('ts', 18, 45, paintTorsoSide(L));
  B.box(BN.torso, -tw, 0, -td, tw, D.TORSO, td, { px: ts, nx: ts, py: jersey, ny: shorts, pz: tb, nz: tf });
  B.box(BN.torso, -0.072, D.TORSO - 0.02, -0.07, 0.072, D.TORSO + 0.07, 0.075, dark);
  for (const s of [-1, 1]) B.box(BN.torso, s > 0 ? tw - 0.026 : -tw, D.TORSO - 0.001, -td, s > 0 ? tw : -tw + 0.026, D.TORSO + 0.0015, td, trim);
  // shorts
  const sf = A.cell('sf', 16, 26, paintShorts(L, false)), sd = A.cell('sd', 16, 26, paintShorts(L, true));
  B.box(BN.pelvis, -0.19 * w, -0.085, -0.116, 0.19 * w, 0.064, 0.116, shorts);
  for (const s of [-1, 1]) {
    const R = s > 0, th = R ? BN.thR : BN.thL, sh = R ? BN.shR : BN.shL, ft = R ? BN.ftR : BN.ftL, x = w - 1;
    const xi = -s * 0.083, xo = s * (0.093 + 0.19 * x), a = Math.min(xi, xo), b = Math.max(xi, xo);
    B.box(th, a, -0.285, -0.109, b, 0.03, 0.109, { all: shorts, nz: sf, pz: sf, px: R ? sd : sf, nx: R ? sf : sd });
    B.box(th, -0.054, -D.THIGH - 0.03, -0.054, 0.054, -0.27, 0.054, skin);
    if (L.kneeSleeve && R) { const kn = A.solid('#17171a', 0.08); B.box(th, -0.063, -D.THIGH - 0.034, -0.063, 0.063, -0.262, 0.063, kn); B.box(sh, -0.063, -0.1, -0.063, 0.063, 0.034, 0.063, kn); B.box(sh, -0.045, -0.07, -0.07, 0.045, 0.02, -0.06, kn); }
    B.box(sh, -0.052, -D.SHIN, -0.052, 0.052, 0.03, 0.052, skin);
    const so = A.solid(L.sock); B.box(sh, -0.056, -D.SHIN - 0.02, -0.056, 0.056, -D.SHIN + 0.115, 0.056, so);
    shoe(B, A, L, ft, s);
    // arms
    const ua = R ? BN.uaR : BN.uaL, fa = R ? BN.faR : BN.faL, ha = R ? BN.haR : BN.haL, slv = L.armSleeve && A.solid(L.armSleeve, 0.06);
    B.box(ua, -0.05, -D.UPPER - 0.03, -0.06, 0.05, 0.036, 0.06, skin);
    if (L.undershirt) B.box(ua, -0.055, -D.UPPER - 0.034, -0.065, 0.055, 0.0385, 0.065, slv);
    else if (slv) B.box(ua, -0.055, -D.UPPER - 0.034, -0.065, 0.055, -0.13, 0.065, slv);
    B.box(fa, -0.054, -D.FORE * 0.55, -0.064, 0.054, 0.034, 0.064, slv && !L.undershirt ? slv : skin);
    B.box(fa, -0.049, -D.FORE - 0.008, -0.056, 0.049, -D.FORE * 0.5, 0.056, skin);
    if (L.undershirt) B.box(fa, -0.059, -0.09, -0.069, 0.059, 0.038, 0.069, slv);
    else if (slv) B.box(fa, -0.0545, -D.FORE * 0.72, -0.0645, 0.0545, -D.FORE * 0.5, 0.0645, slv);
    if (L.wrist) B.box(fa, -0.056, -D.FORE - 0.004, -0.062, 0.056, -D.FORE + 0.055, 0.062, A.knit(L.wrist));
    const f = R ? BN.fR : BN.fL, t = R ? BN.tR : BN.tL;
    addHand(B, { hand: ha, f: [f, f, f, f], t: [t, t, t, t], th: R ? BN.kR : BN.kL, th2: R ? BN.qR : BN.qL }, s, HS, skin, true);
  }
  return modelOf(L, A, B);
}
function shoe(B, A, L, b, s) {
  const m = A.solid(L.shoe, 0.03), so = A.solid(L.sole), la = A.solid(L.lace), co = A.solid(L.collar), tg = A.solid(L.tag), y = -BODY.ANKLE;
  B.box(b, -0.073, y, -0.186, 0.073, y + 0.024, 0.088, so);
  B.box(b, -0.074, y + 0.0235, -0.19, 0.074, y + 0.07, 0.086, m);
  B.box(b, -0.065, y + 0.06, -0.142, 0.065, y + 0.093, 0.084, m);
  B.box(b, -0.067, y + 0.085, -0.104, 0.067, y + 0.12, 0.085, m);
  B.box(b, -0.065, y + 0.115, -0.05, 0.065, y + 0.147, 0.087, co);
  B.box(b, -0.034, y + 0.115, -0.082, 0.034, y + 0.172, -0.045, m); // tongue
  B.box(b, -0.041, y + 0.069, -0.148, 0.041, y + 0.086, -0.12, la); B.box(b, -0.041, y + 0.092, -0.11, 0.041, y + 0.11, -0.08, la); B.box(b, -0.037, y + 0.119, -0.087, 0.037, y + 0.134, -0.06, la);
  const x0 = s > 0 ? 0.064 : -0.0755, x1 = s > 0 ? 0.0755 : -0.064; // flash on the outside of the heel
  B.box(b, x0, y + 0.045, 0.03, x1, y + 0.105, 0.052, tg); B.box(b, x0, y + 0.03, 0.045, x1, y + 0.06, 0.07, tg);
}
function acquire(id) { let m = models.get(id); if (!m) models.set(id, m = buildModel(id)); m.refs++; return m; }
function release(id) { const m = models.get(id); if (m && --m.refs <= 0) { m.geo.dispose(); m.map.dispose(); m.mat.dispose(); models.delete(id); } }
/** Builds a player's look ahead of time and keeps it until the returned function is called. */
export function keepLook(id) { acquire(id); return () => release(id); }

const GHOST_VS = `#include <common>
#include <skinning_pars_vertex>
varying vec3 vN; varying vec3 vP;
void main(){
#include <beginnormal_vertex>
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <begin_vertex>
#include <skinning_vertex>
#include <project_vertex>
vN = normalize(normalMatrix * objectNormal); vP = -mvPosition.xyz; }`;
const GHOST_FS = `varying vec3 vN; varying vec3 vP; uniform float time;
void main(){ float f = 1.0 - abs(dot(normalize(vN), normalize(vP)));
float s = 0.93 + 0.07 * sin(gl_FragCoord.y * 0.9 + time * 5.0);
gl_FragColor = vec4(mix(vec3(0.27,0.76,0.88), vec3(0.72,1.0,1.0), f) * s, 0.64 + 0.3 * f);
#include <encodings_fragment>
}`;

/** Skeleton whose bind pose is the identity, because every box is stored in its bone's own space. */
export function makeSkeleton(n, group, parentOf, more) {
  const bones = [], inv = [];
  for (let i = 0; i < n; i++) { bones.push(new THREE.Bone()); inv.push(new THREE.Matrix4()); }
  for (let i = 0; i < n; i++) { const q = parentOf(i); (q < 0 ? group : bones[q]).add(bones[i]); }
  more?.(bones, inv);
  return new THREE.Skeleton(bones, inv);
}

// ---- pose targets ------------------------------------------------------------------------------
// crouch, lean (forward), roll (right), twist (left), width, air-foot lift L/R, air-foot back L/R, toe point, stagger
const K = { crouch: 0, lean: 1, roll: 2, twist: 3, width: 4, upL: 5, upR: 6, bkL: 7, bkR: 8, toe: 9, stag: 10 }, NP = 11;
const _t = new Float64Array(NP);
function poseTargets(p, sp) {
  const a = p.anim || { k: 'idle', t: 0, v: '' }, k = a.k, v = a.v || '', h = p.hand || 1, P = _t;
  P.fill(0); P[K.width] = 0.1; P[K.crouch] = 0.012; P[K.lean] = 0.03;
  P[K.upL] = 0.09; P[K.upR] = 0.12; P[K.bkL] = 0.08; P[K.bkR] = 0.13; P[K.toe] = 0.55;
  switch (k) {
    case 'dribble': P[K.crouch] = 0.085; P[K.lean] = 0.24; P[K.twist] = 0.16 * h; P[K.width] = 0.17; P[K.stag] = 0.09 * h; break;
    case 'hold': P[K.crouch] = 0.05; P[K.lean] = 0.14; P[K.width] = 0.14; P[K.stag] = 0.03 * h; break;
    case 'gather': P[K.crouch] = 0.17; P[K.lean] = 0.26; P[K.width] = 0.125; break;
    case 'shoot': {
      const s = p.shot ? ss(p.shot.t / Math.max(0.05, p.shot.T)) : ss(a.t / 0.3);
      P[K.crouch] = 0.17 * (1 - s); P[K.lean] = 0.2 * (1 - s) - 0.03; P[K.upL] = 0.03; P[K.upR] = 0.05; P[K.bkL] = 0.06; P[K.bkR] = 0.09; P[K.width] = 0.12; break;
    }
    case 'follow': P[K.crouch] = 0; P[K.lean] = -0.04; P[K.upL] = 0.05; P[K.upR] = 0.09; P[K.bkL] = 0.09; P[K.bkR] = 0.16; P[K.width] = 0.12; break;
    case 'layup': P[K.lean] = 0.05; P[K.roll] = -0.1 * h; P[K.twist] = 0.2 * h; P[K.crouch] = 0.04;
      P[h > 0 ? K.upR : K.upL] = 0.33; P[h > 0 ? K.bkR : K.bkL] = -0.1; P[h > 0 ? K.upL : K.upR] = 0.0; P[h > 0 ? K.bkL : K.bkR] = 0.16; break;
    case 'dunk': P[K.lean] = 0.12; P[K.upL] = 0.26; P[K.upR] = 0.2; P[K.bkL] = 0.27; P[K.bkR] = 0.2; P[K.crouch] = 0.05; P[K.twist] = /one|tom|wind/i.test(v) ? 0.25 * h : 0; break;
    case 'hang': P[K.lean] = -0.12; P[K.upL] = 0.24; P[K.upR] = 0.2; P[K.bkL] = -0.08; P[K.bkR] = 0.06; break;
    case 'land': P[K.crouch] = 0.15 * Math.exp(-5 * a.t); P[K.lean] = 0.22 * Math.exp(-4 * a.t) + 0.03; P[K.width] = 0.14; break;
    case 'stance': P[K.crouch] = 0.2; P[K.lean] = 0.36; P[K.width] = 0.29; break;
    case 'block': P[K.lean] = -0.02; P[K.crouch] = p.grounded ? 0.05 : 0; P[K.upL] = 0.08; P[K.upR] = 0.2; P[K.bkL] = 0.1; P[K.bkR] = 0.2; break;
    case 'steal': case 'reach': P[K.crouch] = 0.16; P[K.lean] = 0.46; P[K.width] = 0.24; P[K.stag] = 0.1 * h; P[K.twist] = 0.24 * h; break;
    case 'pass': P[K.crouch] = 0.08; P[K.lean] = 0.24; P[K.width] = 0.13; P[K.stag] = 0.1; break;
    case 'stumble': P[K.crouch] = 0.13; P[K.lean] = -0.2 + 0.12 * Math.sin(a.t * 7); P[K.roll] = 0.26 * Math.sin(a.t * 9) * Math.exp(-a.t); P[K.width] = 0.2; break;
    case 'move': P[K.crouch] = 0.13; P[K.lean] = 0.28; P[K.width] = 0.2; break;
  }
  if (/fade|step/i.test(v) && (k === 'shoot' || k === 'follow')) { P[K.lean] -= 0.3; P[K.bkL] -= 0.12; P[K.bkR] -= 0.02; P[K.upR] += 0.08; }
  const m = p.move;
  if (m && m.dur > 0) {
    const w = Math.sin(Math.PI * clamp(m.t / m.dur, 0, 1)), d = m.dir || h;
    P[K.crouch] += 0.05 * w; P[K.roll] += 0.2 * d * w; P[K.twist] -= (/spin/i.test(m.k) ? 0.75 : 0.28) * d * w;
    if (/step/i.test(m.k)) P[K.lean] -= 0.35 * w; if (/hesi/i.test(m.k)) { P[K.lean] -= 0.18 * w; P[K.crouch] -= 0.06 * w; }
  }
  if (sp > 0.5 && p.grounded) { const r = clamp(sp / 6, 0, 1); P[K.lean] += 0.05 * r; P[K.width] = mix(P[K.width], k === 'stance' ? 0.24 : 0.075, k === 'stance' ? r : Math.min(1, sp / 2.5)); P[K.crouch] = P[K.crouch] * (k === 'stance' ? 1 : 1 - 0.6 * r) + 0.02 * r; if (k !== 'stance') P[K.lean] *= 1 - 0.4 * r; P[K.stag] *= 1 - r; }
  return P;
}

const _S = V(), _T = V(), _E = V(), _W = V(), _pole = V(), _hx = V(), _h = V(), _l = V(), _r = V(), _bc = V(), _inv = new THREE.Matrix4(), _tq = new THREE.Quaternion(), _hq = new THREE.Quaternion();
const _handIn = [V(), V()], UP = V(0, 1, 0), RIGHT = V(1, 0, 0);

export class PlayerRig {
  constructor(lookId, { ghost = false } = {}) {
    this.id = lookId; this.ghost = ghost; const m = this.model = acquire(lookId);
    this.group = new THREE.Group(); this.group.name = 'player-' + lookId; this.group.rotation.order = 'YXZ';
    const own = i => i === BN.fL || i === BN.kL ? BN.haL : i === BN.fR || i === BN.kR ? BN.haR : i === BN.tL ? BN.fL : i === BN.tR ? BN.fR : i === BN.qL ? BN.kL : i === BN.qR ? BN.kR : -1;
    this.skel = makeSkeleton(NB, this.group, own, m.L.wear && ((b, inv) => { this.cape = hangBones(THREE, b, inv, this.group, measures(m.L)); })); this.b = this.skel.bones;
    this.mats = [];
    const add = (mat, order) => { const o = new THREE.SkinnedMesh(m.geo, mat); o.bind(this.skel, new THREE.Matrix4()); o.renderOrder = order; this.group.add(o); return o; };
    if (ghost) { // depth first, so only the outer shell is blended
      const z = new THREE.MeshBasicMaterial({ colorWrite: false });
      const g = new THREE.ShaderMaterial({ vertexShader: GHOST_VS, fragmentShader: GHOST_FS, uniforms: { time: { value: 0 } }, transparent: true, depthWrite: false, depthFunc: THREE.LessEqualDepth, toneMapped: false });
      this.mats.push(z, g); this.mesh = add(z, 9); add(g, 10);
    } else { this.mesh = add(m.mat, 0); this.mesh.castShadow = this.mesh.receiveShadow = true; }
    for (const s of [0, 1]) this._fingers(s, 0.4, 1);
    this.P = new Float64Array(NP); this.PV = new Float64Array(NP); this.first = true;
    this.phase = 0; this.duty = 0.6; this.freq = 1; this.air = 0; this.comp = 0; this.compV = 0; this.hip = 0; this.vy = 0; this.wasUp = false; this.pelvisY = BODY.HIPY; this.time = 0;
    this.vl = V(); this.al = V(); this.lp = V(); this.track = [new HandTrack(), new HandTrack()]; this.curl = [0.4, 0.4];
    this.fore = [V(0, -1, 0), V(0, -1, 0)]; this.feet = [0, 1].map(() => ({ w: V(), yaw: 0, sw: false, u: 0, u0: 0, y: 0, pit0: 0, hx: 0, hz: 0, px: 0, pz: 0, pyaw: 0, tx: 0, ty: 0, tz: 0, tyaw: 0, s: V(), syaw: 0, loc: V(), ly: 0, pit: 0 })); this.miss = [0, 0];
  }
  _fingers(i, c, w) {
    const b = this.b, s = i ? 1 : -1, f = b[i ? BN.fR : BN.fL], t = b[i ? BN.tR : BN.tL], k = b[i ? BN.kR : BN.kL], q = b[i ? BN.qR : BN.qL], T = HAND.T * HS;
    f.position.set(0, -HAND.PALM * HS, T * 0.5); f.rotation.x = c * 0.95; t.position.set(0, -HAND.S1 * HS, 0); t.rotation.x = c * 0.7;
    k.position.set(s * 0.047 * HS, -0.004, T * 0.35); k.rotation.set(c * 0.8, 0, s * (0.75 - c * 0.35)); q.position.set(0, -0.042 * HS, 0); q.rotation.x = c * 0.5; void w;
  }
  /** `ball` (optional Vector3 or [x,y,z], world) makes the palms face the real ball instead of an inferred one. */
  update(p, dt, ball) {
    dt = clamp(dt || 0, 0, 0.1); this.time += dt;
    const g = this.group, D = BODY, k = (p.h || 1.8) / D.H, b = this.b, first = this.first || this.lp.distanceToSquared(_W.set(p.x, p.y, p.z)) > 4;
    g.position.set(p.x, p.y, p.z); g.rotation.y = p.yaw; g.scale.setScalar(k); this.lp.set(p.x, p.y, p.z);
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw), vr = (p.vx * c - p.vz * s) / k, vb = (p.vx * s + p.vz * c) / k; // right, back
    _inv.makeRotationY(-p.yaw); // local = R^-1 (w - p) / k
    const e = _inv.elements, ik = 1 / k;
    for (let i = 0; i < 12; i++) if (i % 4 !== 3) e[i] *= ik;
    e[12] = -(e[0] * p.x + e[4] * p.y + e[8] * p.z); e[13] = -(e[1] * p.x + e[5] * p.y + e[9] * p.z); e[14] = -(e[2] * p.x + e[6] * p.y + e[10] * p.z);
    // velocity, acceleration lean
    const ax = dt > 0 ? (vr - this.vl.x) / dt : 0, az = dt > 0 ? (vb - this.vl.z) / dt : 0, ka = first ? 0 : 1 - Math.exp(-7 * dt);
    this.al.x += (clamp(ax, -12, 12) - this.al.x) * ka; this.al.z += (clamp(az, -12, 12) - this.al.z) * ka; this.vl.set(vr, 0, vb);
    const sp = Math.hypot(vr, vb), up = !p.grounded;
    // pose springs (critically damped)
    const Q = poseTargets(p, sp), P = this.P, PV = this.PV, w = 17, ex = Math.exp(-w * dt);
    for (let i = 0; i < NP; i++) {
      if (first) { P[i] = Q[i]; PV[i] = 0; continue; }
      const d = P[i] - Q[i], q = (PV[i] + w * d) * dt; PV[i] = (PV[i] - w * q) * ex; P[i] = Q[i] + (d + q) * ex;
    }
    // landing compression: an impulse from the measured fall speed into a damped spring
    if (this.wasUp && !up && !first) this.compV += clamp(-this.vy, 0, 6) * 0.55;
    this.vy = p.vy; { const wc = 14; this.compV += (-wc * wc * this.comp - 1.7 * wc * this.compV) * dt; this.comp = clamp(this.comp + this.compV * dt, -0.03, 0.2); }
    this.air = first ? +up : clamp(this.air + (up ? dt / 0.17 : -dt / 0.09), 0, 1);
    // hips turn part of the way into the direction of travel
    const st = p.anim && p.anim.k === 'stance'; let hw = 0;
    if (sp > 0.6 && !up && !st) { hw = Math.atan2(-vr, -vb); if (Math.abs(hw) > 1.75) hw = wrap(hw + Math.PI); hw = clamp(hw, -0.75, 0.75) * ss((sp - 0.6) / 2); }
    this.hip += (hw + P[K.twist] * -0.25 - this.hip) * (first ? 1 : 1 - Math.exp(-9 * dt));
    this._legs(p, dt, k, sp, st, up, first);
    // pelvis
    const run = ss((sp - 1) / 4) * (1 - this.air), bob = Math.sin(this.phase * 4 * Math.PI + 0.6) * (0.012 + 0.02 * run) * clamp(sp, 0, 1) * (1 - this.air);
    let hy = D.HIPY + 0.004 - P[K.crouch] - Math.max(0, this.comp) + bob, reach2 = (D.THIGH + D.SHIN - 0.004) ** 2;
    const lean = P[K.lean] + clamp(-vb * 0.022 - this.al.z * 0.012, -0.22, 0.26) * (1 - this.air), roll = P[K.roll] + clamp(vr * 0.02 + this.al.x * 0.012, -0.2, 0.2) * (1 - this.air);
    const pz = clamp(lean, -0.3, 0.6) * 0.2, px = 0;
    for (const f of this.feet) if (!f.sw) { const dx = f.loc.x - (f === this.feet[1] ? 1 : -1) * D.HIPX, dz = f.loc.z - pz, r = reach2 - dx * dx - dz * dz; hy = Math.min(hy, f.loc.y + Math.sqrt(Math.max(0.09, r)) + (1 - 0) * 0.02); }
    this.pelvisY += (hy - this.pelvisY) * (first ? 1 : 1 - Math.exp(-28 * dt)); hy = this.pelvisY;
    const pel = b[BN.pelvis]; pel.position.set(px, hy, pz); pel.quaternion.setFromEuler(_e.set(-lean * 0.45, this.hip, -roll * 0.4)); _hq.copy(pel.quaternion);
    // torso and head
    const tor = b[BN.torso], br = Math.sin(this.time * 1.7) * 0.008 * (1 - run), sway = Math.sin(this.phase * 2 * Math.PI) * 0.1 * run;
    tor.position.set(0, D.WAIST - D.HIPY - 0.002, 0).applyQuaternion(_hq).add(pel.position);
    tor.quaternion.setFromEuler(_e.set(-lean - br, P[K.twist] + this.hip * 0.35 + sway, -roll)); _tq.copy(tor.quaternion);
    const head = b[BN.head]; head.position.set(0, D.HEADY, 0.004).applyQuaternion(_tq).add(tor.position);
    head.quaternion.setFromEuler(_e.set(clamp((p.pitch || 0) * 0.7 - lean * 0.22, -0.7, 0.75), P[K.twist] * 0.2, -roll * 0.35)); head.scale.setScalar(this.model.L.small || 1);
    // legs
    for (let i = 0; i < 2; i++) {
      const f = this.feet[i], sd = i ? 1 : -1, sw = sd * Math.max(0, P[K.width] - 0.12);
      _S.set(sd * D.HIPX * this.model.L.wide, 0, 0).applyQuaternion(_hq).add(pel.position); _T.copy(f.loc);
      const ky = (this.hip + f.ly) * 0.5; _pole.set(-Math.sin(ky) + sd * 0.12 + sw * 2.4, 0, -Math.cos(ky));
      solveLimb(_S, _T, _pole, D.THIGH, D.SHIN, 0, 0.5, _E);
      _hx.set(Math.cos(ky), 0, -Math.sin(ky));
      aimBone(b[i ? BN.thR : BN.thL], _S, _E, D.THIGH, _hx); aimBone(b[i ? BN.shR : BN.shL], _E, _T, D.SHIN, _hx);
      const ft = b[i ? BN.ftR : BN.ftL]; ft.position.copy(_T); ft.quaternion.setFromEuler(_e.set(f.pit, f.ly, 0));
    }
    // arms
    const IN = _handIn; IN[0].set(p.hl[0], p.hl[1], p.hl[2]).applyMatrix4(_inv); IN[1].set(p.hr[0], p.hr[1], p.hr[2]).applyMatrix4(_inv);
    const bc = ballCentre(p, ball, _inv, IN[0], IN[1], _bc);
    for (let i = 0; i < 2; i++) {
      const sd = i ? 1 : -1; if (first) this.track[i].reset();
      const t = this.track[i].step(IN[i], dt), H = b[i ? BN.haR : BN.haL], fd = this.fore[i];
      _S.set(sd * (D.SHX + 0.186 * (this.model.L.wide - 1)), D.SHY, 0).applyQuaternion(_tq).add(tor.position);
      const it = first ? 4 : 1; if (first) fd.subVectors(t, _S).normalize();
      for (let n = 0; n < it; n++) {
        const cu = handPose(sd, p, t, fd, bc, false, _q); if (first) H.quaternion.copy(_q); else H.quaternion.slerp(_q, 1 - Math.exp(-24 * dt));
        this.curl[i] += (cu - this.curl[i]) * (first ? 1 : 1 - Math.exp(-20 * dt));
        _W.set(0, HAND.WRIST * HS, HAND.T * HS * 0.5).applyQuaternion(H.quaternion); H.position.copy(_W); _W.add(t); _l.copy(_W);
        // the shoulder rises towards a far target before the arm itself lengthens
        _h.subVectors(_W, _S); const d = _h.length(), sh = clamp(d - (D.UPPER + D.FORE) * 0.97, 0, D.SHRUG); _r.copy(_S).addScaledVector(_h, sh / (d || 1));
        const ra = ss((_h.y / (d || 1) + 0.1) / 0.9); const hg = ss((-_h.y / (d || 1) - 0.6) / 0.35); _pole.set(sd * mix(mix(0.6, 0.2, hg), 0.9, ra), -1, mix(mix(0.55, 1.4, hg), -0.5, ra));
        solveLimb(_r, _W, _pole, D.UPPER, D.FORE, D.STRETCH, 0.55, _E);
        fd.subVectors(_W, _E).normalize();
        H.position.subVectors(_W, H.position); this.miss[i] = _l.distanceTo(_W) * k;
      }
      _hx.crossVectors(_pole, _h); if (_hx.x < 0) _hx.negate(); aimBone(b[i ? BN.uaR : BN.uaL], _r, _E, D.UPPER, _hx);
      _h.set(1, 0, 0).applyQuaternion(H.quaternion); if (_h.dot(_hx) < 0) _h.negate(); _hx.normalize().lerp(_h, 0.5); aimBone(b[i ? BN.faR : BN.faL], _E, _W, D.FORE, _hx);
      this._fingers(i, this.curl[i], 1);
    }
    if (this.cape) swingCape(THREE, this.cape, b, measures(this.model.L), lean, -vb, dt, first);
    if (this.ghost) this.mats[1].uniforms.time.value = this.time;
    this.wasUp = up; this.first = false;
  }
  _legs(p, dt, k, sp, st, up, first) {
    const P = this.P, c = Math.cos(p.yaw), s = Math.sin(p.yaw), vx = this.vl.x, vz = this.vl.z, hc = Math.cos(this.hip), hs = Math.sin(this.hip);
    const dq = st ? 0.6 : mix(0.6, 0.34, ss((sp - 1.2) / 4)), fq = st ? 1.5 + 0.55 * sp : 0.9 + 0.34 * sp, ga = first ? 1 : 1 - Math.exp(-8 * dt);
    this.duty += (dq - this.duty) * ga; this.freq += (fq - this.freq) * ga; const duty = this.duty, freq = this.freq, tS = duty / freq;
    let need = false;
    for (let i = 0; i < 2; i++) { // home position, and whether an idle foot has to step
      const f = this.feet[i], sd = i ? 1 : -1, hx = sd * P[K.width], hz = -sd * P[K.stag];
      _l.set(hx * hc + hz * hs, 0, -hx * hs + hz * hc); f.hx = _l.x; f.hz = _l.z;
      if (up && !this.wasUp && !first) { f.tx = f.loc.x; f.tz = f.loc.z; f.ty = f.y; f.tyaw = f.ly; } // leave the floor from where the foot is
      if (first) { f.tx = f.hx; f.tz = f.hz; f.ty = 0; f.tyaw = this.hip; }
      if (first || (!up && this.wasUp)) this._plant(f, p, k, c, s, f.hx, f.hz, this.hip - sd * 0.12);
      const dx = f.w.x - p.x, dz = f.w.z - p.z; f.px = (dx * c - dz * s) / k; f.pz = (dx * s + dz * c) / k; f.pyaw = wrap(f.yaw - p.yaw);
      if (!f.sw && (Math.hypot(f.px - f.hx, f.pz - f.hz) > 0.07 || Math.abs(wrap(f.pyaw - this.hip + sd * 0.12)) > 0.5)) need = true;
    }
    if (!up && (sp > 0.15 || need || this.feet[0].sw || this.feet[1].sw)) this.phase = (this.phase + dt * Math.max(freq, sp > 0.15 ? 0 : 1.7)) % 1;
    for (let i = 0; i < 2; i++) {
      const f = this.feet[i], sd = i ? 1 : -1, ph = (this.phase + (i ? 0.5 : 0)) % 1, sw = ph >= duty && !up;
      const lx = f.hx + vx * tS * 0.5, lz = f.hz + vz * tS * 0.5, ly = this.hip - sd * 0.12;
      let x, z, y = 0, yaw, pit = 0;
      if (sw) {
        if (!f.sw) { f.s.set(f.px, 0, f.pz); f.syaw = f.pyaw; f.u0 = Math.min(0.9, (ph - duty) / (1 - duty)); f.u = 0; }
        const u = f.u = clamp(((ph - duty) / (1 - duty) - f.u0) / (1 - f.u0), 0, 1), q = ss(u), r = clamp(sp / 5, 0, 1);
        x = mix(f.s.x, lx, q); z = mix(f.s.z, lz, q); yaw = f.syaw + wrap(ly - f.syaw) * q;
        y = Math.sin(Math.PI * Math.pow(u, 0.8)) * mix(st ? 0.035 : 0.05, 0.22, r); const back = vz > 0.5 ? 0.3 : 1;
        pit = (-1.0 * (1 - u) * Math.sin(Math.PI * Math.min(1, u + 0.35)) + 0.35 * u * Math.sin(Math.PI * u)) * r * back;
      } else {
        if (f.sw && !up) { const e = f.u < 0.8; this._plant(f, p, k, c, s, e ? f.loc.x : lx, e ? f.loc.z : lz, e ? f.ly : ly, true); } // cut short: land where the foot is
        x = f.px; z = f.pz; yaw = f.pyaw; const u = ph / duty, r = clamp((sp - 0.8) / 4, 0, 1);
        if (vz < 0) pit = -0.75 * r * ss((u - 0.55) / 0.45);
      }
      if (sw || !up) f.sw = sw;
      if (this.air > 0) {
        const a = ss(this.air), ax = f.hx * 0.85, az = P[i ? K.bkR : K.bkL], ay = P[i ? K.upR : K.upL];
        if (up) { x = f.tx; z = f.tz; y = f.ty; yaw = f.tyaw; }
        x = mix(x, ax, a); z = mix(z, az, a); y = mix(y, ay, a); yaw += wrap(this.hip - yaw) * a; pit = mix(pit, -P[K.toe], a);
      }
      if (!first && !up && y < f.y) y = Math.max(y, f.y - 3.2 * dt); f.y = y; f.pit0 = first ? pit : f.pit0 + (pit - f.pit0) * (1 - Math.exp(-40 * dt)); pit = f.pit0;
      // rotating the shoe about the ankle must not push the toe through the floor
      f.loc.set(x, y + BODY.ANKLE + (up ? 0 : Math.max(0, Math.sin(-pit)) * 0.17 * (y < 0.12 ? 1 - y / 0.12 * 0.5 : 0.5)), z); f.ly = yaw; f.pit = pit;
    }
  }
  _plant(f, p, k, c, s, lx, lz, ly, keep) {
    f.w.set(p.x + (lx * c + lz * s) * k, 0, p.z + (-lx * s + lz * c) * k); f.yaw = p.yaw + ly; f.px = lx; f.pz = lz; f.pyaw = wrap(ly); if (!keep) f.sw = false;
  }
  /** World position of the palm centre (side -1 left, +1 right). For tests and attachments. */
  palm(side, out) { this.group.updateMatrixWorld(true); return out.setFromMatrixPosition(this.b[side > 0 ? BN.haR : BN.haL].matrixWorld); }
  /** World position of an ankle, for tests. */
  ankle(side, out) { this.group.updateMatrixWorld(true); return out.setFromMatrixPosition(this.b[side > 0 ? BN.ftR : BN.ftL].matrixWorld); }
  dispose() {
    if (this.dead) return; this.dead = true;
    if (this.group.parent) this.group.parent.remove(this.group);
    for (const m of this.mats) m.dispose(); this.skel.dispose(); release(this.id);
  }
}
export { BALL };
