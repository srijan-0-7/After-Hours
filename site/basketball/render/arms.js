// First-person arms: shoulders ride on the camera, palms land on the simulation's hand positions.
import { Atlas, BoxBuilder, addHand, HAND, lookOf } from './charTextures.js';
import { handColour, sleeve } from '../../cricket/render/wear.js';
import { solveLimb, aimBone, HandTrack, handPose, ballCentre, makeSkeleton } from './characters.js';
const THREE = window.THREE;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const mix = (a, b, t) => a + (b - a) * t, ss = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };

const UPPER = 0.36, FORE = 0.29, EXTRA = 0.42, PER = 13; // bones per arm: upper, fore, hand, 4 fingers, 4 tips, thumb, thumb tip
const SH = { x: 0.2, y: -0.27, z: 0.03 };                 // shoulder in camera space

/** The player's own sleeves and gloves. */
const WEAR = { BN: { uaL: 0, faL: 1, uaR: PER, faR: PER + 1 }, D: { UPPER, FORE }, upper: [0.062, 0.062], fore: [0.053, 0.053], shoulder: 0.05 };
function dressed(R) {
  const A = new Atlas(512), B = new BoxBuilder(), hand = A.solid(handColour(R), 0.018), s1 = A.skin(R.skin, 1), s2 = A.skin(R.skin, 2);
  for (let i = 0; i < 2; i++) { sleeve(B, A, R, WEAR, i ? 1 : -1); knuckles(B, i * PER, i ? 1 : -1, hand); if (!R.long) { const f = i * PER + 1; B.box(f, -0.052, -0.2, -0.026, 0.052, -0.02, 0.022, s1); B.box(f, -0.026, -0.21, -0.052, 0.03, -0.03, 0.052, s2); } }
  return { geo: B.geometry(2, 0), map: A.texture() };
}
const knuckles = (B, o, s, uv) => addHand(B, { hand: o + 2, f: [o + 3, o + 4, o + 5, o + 6], t: [o + 7, o + 8, o + 9, o + 10], th: o + 11, th2: o + 12 }, s, 1, uv, false);
function build(id) {
  const L = lookOf(id); if (L.wear) return dressed(L.wear); const A = new Atlas(512), B = new BoxBuilder();
  const slv = A.cell('slv', 12, 20, (c, w, h) => { // cloth with soft vertical folds
    const hex = L.armSleeve || L.jersey, n = parseInt(hex.slice(1), 16);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const m = 0.93 + 0.13 * ((x * 5 + (y >> 3)) % 7) / 7; c.fillStyle = `rgb(${(n >> 16) * m | 0},${((n >> 8) & 255) * m | 0},${(n & 255) * m | 0})`; c.fillRect(x, y, 1, 1); }
  }), hem = A.solid(L.armSleeve || L.jersey, 0.02), skin = A.skin(L.skin, 1), skin2 = A.skin(L.skin, 2), hand = A.solid(L.skin, 0.018), knit = A.knit('#1b1c1f');
  for (let i = 0; i < 2; i++) {
    const o = i * PER, s = i ? 1 : -1, ua = o, fa = o + 1;
    B.box(ua, -0.064, -UPPER - 0.03, -0.064, 0.064, 0.05, 0.064, slv);
    B.box(ua, -0.04, -UPPER - 0.02, -0.071, 0.045, 0.04, 0.071, slv);
    // sleeve to just past the elbow, in two stepped tiers with raised folds
    B.box(fa, -0.06, -0.095, -0.06, 0.06, 0.045, 0.06, slv);
    B.box(fa, -0.056, -0.128, -0.056, 0.056, -0.09, 0.056, slv);
    B.box(fa, -0.032, -0.12, -0.0645, 0.02, 0.04, 0.0645, slv); B.box(fa, -0.0645, -0.112, -0.02, 0.0645, 0.04, 0.034, slv);
    B.box(fa, -0.0585, -0.134, -0.0585, 0.0585, -0.122, 0.0585, hem);
    // forearm, tapering in voxel steps
    B.box(fa, -0.047, -0.19, -0.046, 0.047, -0.1, 0.046, skin); B.box(fa, -0.042, -FORE - 0.004, -0.04, 0.042, -0.18, 0.04, skin2);
    B.box(fa, -0.024, -0.21, -0.051, 0.03, -0.1, 0.051, skin2); B.box(fa, -0.052, -0.2, -0.026, 0.052, -0.1, 0.018, skin);
    // wristband
    B.box(fa, -0.051, -FORE + 0.002, -0.049, 0.051, -FORE + 0.056, 0.049, knit); B.box(fa, -0.054, -FORE + 0.01, -0.036, 0.054, -FORE + 0.048, 0.036, knit); B.box(fa, -0.036, -FORE + 0.01, -0.0525, 0.036, -FORE + 0.048, 0.0525, knit);
    knuckles(B, o, s, hand);
  }
  return { geo: B.geometry(2, 0), map: A.texture() };
}
const _inv = new THREE.Matrix4(), _fwd = new THREE.Matrix4(), _S = V(), _E = V(), _W = V(), _w = V(), _d = V(), _pole = V(), _hx = V(), _h = V(), _off = V(), _bc = V(), _q = new THREE.Quaternion(), _in = [V(), V()];

export class FirstPersonArms {
  constructor(lookId = 'you') {
    const m = build(lookId); this.geo = m.geo; this.map = m.map; this.mat = new THREE.MeshStandardMaterial({ map: m.map, roughness: 0.84 });
    this.group = new THREE.Group(); this.group.name = 'first-person-arms';
    this.skel = makeSkeleton(PER * 2, this.group, i => { const o = i >= PER ? PER : 0, j = i - o; return j < 3 ? -1 : j < 7 || j === 11 ? o + 2 : j < 11 ? i - 4 : o + 11; });
    this.b = this.skel.bones; this.mesh = new THREE.SkinnedMesh(m.geo, this.mat); this.mesh.bind(this.skel, new THREE.Matrix4());
    this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.group.add(this.mesh);
    this.track = [new HandTrack(), new HandTrack()]; this.fore = [V(), V()]; this.curl = [0.4, 0.4]; this.spread = [0, 0]; this.miss = [0, 0]; this.first = true; this.last = V(); this.time = 0;
  }
  _fingers(i, c, sp) {
    const o = i * PER, b = this.b, s = i ? 1 : -1, H = HAND, fw = H.W / 4;
    for (let j = 0; j < 4; j++) { // j = 0 is at -x: little finger on the right hand, index on the left
      const f = b[o + 3 + j], t = b[o + 7 + j], u = j - 1.5, idx = s > 0 ? 3 - j : j; // 0 = index
      f.position.set(-H.W / 2 + fw * (j + 0.5), -H.PALM, H.T * 0.5); f.rotation.set(c * (0.92 + idx * 0.05), 0, u * sp * 0.24); t.position.set(0, -H.S1, 0); t.rotation.x = c * 0.72;
    }
    const k = b[o + 11], q = b[o + 12];
    k.position.set(s * 0.05, 0.002, H.T * 0.38); k.rotation.set(c * 0.85, 0, s * (0.72 + sp * 0.2 - c * 0.2)); q.position.set(0, -0.043, 0); q.rotation.set(c * 0.45, 0, -s * 0.15);
  }
  /** `ball` (optional Vector3 or [x,y,z], world) makes the palms face the real ball. */
  update(p, camera, dt, ball) {
    dt = clamp(dt || 0, 0, 0.1); this.time += dt; const g = this.group, c = Math.cos(p.yaw), s = Math.sin(p.yaw), k = clamp((p.h || 1.8) / 1.8, 0.85, 1.25);
    const first = this.first || this.last.distanceToSquared(_w.set(p.x, p.y, p.z)) > 4; this.last.copy(_w);
    g.position.set(p.x, p.y, p.z); g.rotation.y = p.yaw; g.scale.setScalar(k);
    const e = _inv.identity().elements; e[0] = e[10] = c / k; e[5] = 1 / k; e[8] = -s / k; e[2] = s / k;
    e[12] = -(e[0] * p.x + e[8] * p.z); e[13] = -p.y / k; e[14] = -(e[2] * p.x + e[10] * p.z);
    camera.updateMatrixWorld(); // the shoulders follow this frame's camera, not the last one
    _in[0].set(p.hl[0], p.hl[1], p.hl[2]).applyMatrix4(_inv); _in[1].set(p.hr[0], p.hr[1], p.hr[2]).applyMatrix4(_inv);
    const bc = ballCentre(p, ball, _inv, _in[0], _in[1], _bc), kind = p.anim ? p.anim.k : 'idle';
    for (let i = 0; i < 2; i++) {
      const sd = i ? 1 : -1, H = this.b[i * PER + 2], fd = this.fore[i]; if (first) this.track[i].reset();
      const t = this.track[i].step(_in[i], dt);
      // hands above the head: the arms frame the view from the sides instead of crossing in front of the eyes
      _w.copy(t).applyMatrix4(_fwd.copy(_inv).invert()).applyMatrix4(camera.matrixWorldInverse); const up = ss((_w.y / k + 0.02) / 0.3);
      _S.set(sd * mix(SH.x, 0.5, up), mix(SH.y, -0.2, up), mix(SH.z, 0.1, up)).multiplyScalar(k).applyMatrix4(camera.matrixWorld).applyMatrix4(_inv);
      if (first) fd.subVectors(t, _S).normalize();
      for (let n = first ? 4 : 1; n > 0; n--) {
        const cu = handPose(sd, p, t, fd, bc, true, _q); if (first) H.quaternion.copy(_q); else H.quaternion.slerp(_q, 1 - Math.exp(-24 * dt));
        const a = first ? 1 : 1 - Math.exp(-20 * dt); this.curl[i] += (cu - this.curl[i]) * a; this.spread[i] += ((kind === 'block' || kind === 'stance' ? 1 : p.ball >= 0 ? 0.45 : 0.25) - this.spread[i]) * a;
        _off.set(0, HAND.WRIST, HAND.T * 0.5).applyQuaternion(H.quaternion); _W.copy(t).add(_off); _w.copy(_W);
        _d.subVectors(_W, _S); const d = _d.length() || 1, ra = ss((_d.y / d - 0.1) / 0.8); _pole.set(sd * mix(mix(0.45, 0.9, ra), 2.2, up), -1, mix(mix(0.1, -0.1, ra), 0.5, up));
        solveLimb(_S, _W, _pole, UPPER, FORE, EXTRA, 0.8, _E); fd.subVectors(_W, _E).normalize(); H.position.subVectors(_W, _off); this.miss[i] = _w.distanceTo(_W) * k;
      }
      _hx.crossVectors(_pole, _d); if (_hx.x < 0) _hx.negate(); aimBone(this.b[i * PER], _S, _E, UPPER, _hx);
      _h.set(1, 0, 0).applyQuaternion(H.quaternion); _hx.normalize(); if (_h.dot(_hx) < 0) _hx.negate(); _hx.lerp(_h, 0.85); aimBone(this.b[i * PER + 1], _E, _W, FORE, _hx);
      this._fingers(i, this.curl[i] + (p.ball < 0 ? Math.sin(this.time * 1.6 + i) * 0.02 : 0), this.spread[i]);
    }
    this.first = false;
  }
  palm(side, out) { this.group.updateMatrixWorld(true); return out.setFromMatrixPosition(this.b[(side > 0 ? PER : 0) + 2].matrixWorld); }
  dispose() { if (this.dead) return; this.dead = true; if (this.group.parent) this.group.parent.remove(this.group); this.geo.dispose(); this.map.dispose(); this.mat.dispose(); this.skel.dispose(); }
}
