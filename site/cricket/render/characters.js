// Everyone on the field: one skinned mesh each, limbs solved to the simulation's hands and feet, or animated here when it gives none.
import { BAT } from '../core/config.js';
import { clamp, mix, nearSafe, ss } from './gearTextures.js';
import { BN, BODY, buildModel, lookOf, measures } from './charTextures.js';
import { GRIP, makeBat } from './equipment.js';
import { hangBones, known, swingCape } from './wear.js';
const THREE = window.THREE, PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), D = BODY;
const wrap = (a) => { a = (a + PI) % (2 * PI); return (a < 0 ? a + 2 * PI : a) - PI; };
const _x = V(), _y = V(), _z = V(), _d = V(), _p = V(), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');

/** Two-bone IK with the pole vector in body space; a limb that is too short stretches by up to `extra`, then T is pulled in. */
export function solveLimb(S, T, pole, a, b, extra, E) {
  _d.subVectors(T, S); let d = _d.length(); if (d < 1e-5) { _d.set(0, -1, 0); d = 1e-5; } else _d.multiplyScalar(1 / d);
  const over = clamp(d - (a + b) * 0.985, 0, extra); a += over * 0.52; b += over * 0.48; const L = a + b, lo = Math.abs(a - b) + 0.03; if (d > L || d < lo) { d = clamp(d, lo, L); T.copy(S).addScaledVector(_d, d); }
  const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x)); _p.copy(pole).addScaledVector(_d, -pole.dot(_d)); if (_p.lengthSq() < 1e-8) _p.set(1, 0, 0); _p.normalize(); E.copy(S).addScaledVector(_d, x).addScaledVector(_p, h);
}
/** Bone at `from`, local -y towards `to`, local +x near `hint`, stretched to fit. */
export function aimBone(bone, from, to, len, hint) {
  _y.subVectors(from, to); const d = _y.length(); _y.multiplyScalar(1 / (d || 1)); _x.copy(hint).addScaledVector(_y, -hint.dot(_y)); if (_x.lengthSq() < 1e-6) _x.set(_y.y, -_y.x, 0.01); _x.normalize(); _z.crossVectors(_x, _y);
  bone.position.copy(from); bone.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); bone.scale.y = d / len;
}
/** K: measures of a player in their own clothes, whose skirts and capes hang on extra bones. */
export function skeleton(group, K) { const b = [], inv = []; for (let i = 0; i < BN.N; i++) { b.push(new THREE.Bone()); inv.push(new THREE.Matrix4()); } b.forEach((o, i) => (i === BN.fiL ? b[BN.haL] : i === BN.fiR ? b[BN.haR] : group).add(o)); const cape = K && hangBones(THREE, b, inv, group, K), s = new THREE.Skeleton(b, inv); s.cape = cape; return s; }

// ---- procedural poses: hands in the 1.80 m body frame (x outwards for each side, -z forward) -----------------
const P = { lean: 0, crouch: 0, roll: 0, twist: 0, width: 0.115, stag: 0, pitch: 0, curl: 0.5, palm: 0, swing: 0, free: 0, H: [V(), V()], rate: 14 };
const put = (side, x, y, z) => P.H[side > 0 ? 1 : 0].set(side * x, y, z), both = (x, y, z) => { put(-1, x, y, z); put(1, x, y, z); };
function pose(p, sp, time, ph) {
  const k = p.anim ? p.anim.k : 'idle', u0 = p.anim ? p.anim.u : undefined, t = u0 !== undefined && k === 'gather' ? u0 + 0.5 : u0 !== undefined && k === 'deliver' ? (u0 + 0.2) * 1.1 : p.anim ? p.anim.t || 0 : 0, h = p.hand < 0 ? -1 : 1, B = h, F = -h, br = Math.sin(time * 1.7 + p.id * 1.3);
  P.lean = 0.03; P.crouch = 0.006; P.roll = P.twist = P.stag = P.pitch = P.palm = P.free = 0; P.width = 0.115; P.curl = 0.5; P.rate = 14; P.swing = 0;
  if (sp > 0.4 && (k === 'idle' || k === 'run' || k === 'walk' || k === 'runup' || k === 'ready')) {
    const r = ss((sp - 0.8) / 4), c = Math.cos(ph * 2 * PI), A = mix(0.13, 0.33, r); P.lean = mix(0.05, 0.2, r); P.twist = c * 0.13 * r; P.rate = 40; P.curl = 0.9; P.crouch = 0.02 * r; P.swing = 1;
    for (const s of [-1, 1]) { const q = c * s * -A; put(s, mix(0.31, 0.27 - Math.max(0, -q) * 0.3, r), mix(0.72, 0.97, r) + Math.abs(q) * 0.3 * r - q * 0.25 * r, q - 0.09 * r); } return;
  }
  switch (k) {
    case 'ready': P.crouch = 0.15; P.lean = 0.5; P.width = 0.23; both(0.17, 0.66 + br * 0.006, -0.4); P.palm = 1; P.pitch = 0.3; break;
    case 'crouch': P.crouch = 0.36; P.lean = 0.42; P.width = 0.25; both(0.085, 0.42 + br * 0.006, -0.5); P.palm = 1; P.pitch = 0.25; P.curl = 0.2; break;
    case 'gather': { const u = ss(t / 0.28); P.lean = -0.14 * u; P.twist = -h * 0.75 * u; P.crouch = 0.03; put(B, 0.13, mix(1.0, 1.25, u), -0.24); put(F, 0.14, mix(1.0, 1.72, u), -0.3); P.rate = 26; P.curl = 0.8; break; }
    case 'deliver': { const u = clamp(t / 0.3, 0, 1), a = mix(0.9, 5.0, u), q = ss(u * 1.2); P.lean = mix(-0.16, 0.42, q); P.twist = -h * mix(0.8, -0.35, q); P.roll = -h * 0.18 * Math.sin(PI * u); put(B, 0.27 + 0.08 * Math.sin(a) ** 2, 1.31 - 0.57 * Math.cos(a), 0.57 * Math.sin(a)); put(F, 0.26, mix(1.7, 0.92, q), mix(-0.32, 0.12, q)); P.rate = 70; P.curl = 0.7; P.stag = 0.32 * F; P.free = 1; break; }
    case 'follow': { const u = ss(t / 0.25), o = 1 - ss((t - 0.45) / 0.6); P.lean = mix(0.1, 0.62, o); P.twist = h * 0.5 * o; P.crouch = 0.07 * o; put(B, mix(0.3, -0.18 * u, o), mix(0.74, 0.72, o), mix(0, -0.22, o)); put(F, 0.36, mix(0.74, 0.98, o), 0.28 * o); P.rate = 24; P.stag = -0.1 * h * o; break; }
    case 'dive': { const u = ss(t / 0.22); P.lean = mix(0.5, 1.42, u); P.crouch = mix(0.1, 0.56, u); both(0.1, mix(0.9, 0.24, u), mix(-0.5, -1.2, u)); P.palm = 1; P.rate = 30; P.free = 2; P.pitch = 0.9; P.curl = 0.2; break; }
    case 'catch': { const lo = /low/.test(p.anim.v || ''); P.crouch = lo ? 0.2 : 0.04; P.lean = lo ? 0.55 : 0.02; P.width = 0.18; both(0.07, lo ? 0.42 : 1.42, lo ? -0.5 : -0.4); P.palm = 1; P.curl = 0.35; P.pitch = lo ? 0.2 : -0.25; break; }
    case 'throw': { const w = ss(t / 0.18), u = ss((t - 0.2) / 0.16); P.twist = -h * mix(0.75 * w, -0.5, u); P.lean = mix(-0.12, 0.34, u); P.stag = 0.2 * F; P.width = 0.14; put(B, mix(0.42, -0.02, u), mix(1.5, 1.0, u) + 0.25 * Math.sin(PI * u), mix(0.24, -0.5, u)); put(F, 0.24, mix(1.32, 0.85, u), mix(-0.5, 0.15, u)); P.rate = 45; P.curl = 0.7; break; }
    case 'pickup': { const u = Math.sin(PI * clamp(t / 0.5, 0, 1)); P.crouch = 0.04 + 0.27 * u; P.lean = 0.1 + 0.8 * u; P.stag = 0.18 * F; P.width = 0.15; put(B, 0.08, mix(0.8, 0.14, u), -0.42); put(F, mix(0.3, 0.2, u), mix(0.8, 0.4, u), -0.3); P.palm = 1; P.rate = 22; break; }
    case 'celebrate': { const b = Math.abs(Math.sin(time * 5.2 + p.id)); P.lean = -0.08; P.crouch = 0.03 * (1 - b); put(-1, 0.4, 1.74 + 0.1 * b, -0.08); put(1, 0.4, 1.74 + 0.1 * b, -0.08); P.curl = 1.2; P.pitch = -0.25; P.width = 0.15; break; }
    case 'appeal': P.crouch = 0.1; P.lean = -0.16; P.width = 0.22; put(-1, 0.34, 1.66, -0.32); put(1, 0.34, 1.66 + br * 0.02, -0.32); P.palm = 1; P.pitch = -0.1; P.curl = 0.1; break;
    case 'dejected': P.lean = 0.16; P.pitch = 0.62; both(0.25, 0.86, -0.03); P.curl = 0.9; break;
    case 'sit': P.crouch = 0.42; P.lean = 0.05; both(0.14, 0.55, -0.3); P.free = 3; break;
    default: both(0.3, 0.705 + br * 0.003, -0.01); if (lookOf(p.look).coat && k === 'idle') both(0.05, 0.84, -0.17); if (k === 'stance') { P.crouch = 0.05; P.lean = 0.25; P.width = 0.2; }
  }
}

const _inv = new THREE.Matrix4(), _S = V(), _T = V(), _E = V(), _W = V(), _pole = V(), _hx = V(), _h = V(), _a = V(), _r = V(), _dd = V(), _f = V(), _t = V(), _up = V(), _hc = V(), _hp = V(), _c = V(), _n = V(), _tq = new THREE.Quaternion(), _hq = new THREE.Quaternion(), _bq = new THREE.Quaternion(), _yq = new THREE.Quaternion(), _hand = [V(), V()], UP = V(0, 1, 0);
const lerpAng = (a, b, k) => a + wrap(b - a) * k;

/** Skeleton + solver used by the cast and by the first-person body. */
export class Figure {
  constructor(grips, L) {
    this.K = L && L.wear ? measures(L) : null;
    this.group = new THREE.Group(); this.group.rotation.order = 'YXZ'; this.skel = skeleton(this.group, this.K); this.b = this.skel.bones; this.grips = grips; this.fp = false; this.first = true; this.time = 0; this.phase = 0; this.sp = 0; this.v = V(); this.lp = V(); this.lean = 0; this.roll = 0; this.twist = 0; this.crouch = 0; this.hy = 0; this.hyaw = 0; this.hpit = 0;
    this.H = [V(), V()]; this.fore = [V(0, -1, 0), V(0, -1, 0)]; this.phi = [0, 0]; this.alp = [0.4, 0.4]; this.curl = [0.5, 0.5]; this.feet = [0, 1].map(() => ({ x: 0, y: 0, z: 0, yaw: 0, pit: 0 })); this.S = [V(), V()]; this.E = [V(), V()]; this.miss = [0, 0]; this.far = [0, 0]; this.batP = V(); this.batQ = new THREE.Quaternion(); this.eye = null; this.back = this.drop = this.neck = 0;
  }
  mesh(geo, mat) { const m = new THREE.SkinnedMesh(geo, mat); m.bind(this.skel, new THREE.Matrix4()); m.castShadow = m.receiveShadow = true; this.group.add(m); return m; }
  /** bat: {p,q} in the world held with both hands ('two'), 'carry' = one hand (pose written to batP/batQ), or null. look: world point or null. */
  solve(p, dt, bat, look) {
    dt = clamp(dt || 0, 0, 0.1); this.time += dt; const k = (p.h || 1.8) / D.H, g = this.group, b = this.b, yaw = p.yaw || 0, first = this.first || Math.hypot(p.x - this.lp.x, p.z - this.lp.z) > 3, c = Math.cos(yaw), s = Math.sin(yaw), A = p.anim || (p.anim = { k: 'idle', t: 0, v: '' }), h = p.hand < 0 ? -1 : 1;
    g.position.set(p.x, 0, p.z); g.rotation.y = yaw; g.scale.setScalar(k); _yq.setFromAxisAngle(UP, -yaw); _inv.makeRotationY(-yaw).scale(_t.set(1, 1, 1)); const e = _inv.elements, ik = 1 / k; for (let i = 0; i < 12; i++) if (i % 4 !== 3) e[i] *= ik; e[12] = -(e[0] * p.x + e[8] * p.z); e[13] = 0; e[14] = -(e[2] * p.x + e[10] * p.z);
    if (dt > 0) { const f = first ? 0 : 1 / dt / k, dx = (p.x - this.lp.x) * f, dz = (p.z - this.lp.z) * f, w = first ? 1 : 1 - Math.exp(-14 * dt); this.v.x += (dx * c - dz * s - this.v.x) * w; this.v.z += (dx * s + dz * c - this.v.z) * w; if (first && p.speed) this.v.set(0, 0, -p.speed / k); this.lp.set(p.x, 0, p.z); }
    const sp = Math.hypot(this.v.x, this.v.z), run = ss((sp - 1) / 4), kf = (r) => first ? 1 : 1 - Math.exp(-r * dt); this.sp = sp; const freq = 0.95 + 0.33 * sp, duty = mix(0.62, 0.34, run); if (sp > 0.25) this.phase = (this.phase + dt * freq) % 1; pose(p, sp, this.time, this.phase);
    // trunk
    const has = p.head && p.hip && !(p.role === 'fielder' && !p.hl); let lean = P.lean, roll = P.roll; if (typeof p.lean === 'number' && has) lean = p.lean; const r15 = kf(15);
    this.crouch += (P.crouch - this.crouch) * r15; let px = 0, pz = 0, py;
    if (has) { _hc.fromArray(p.head).applyMatrix4(_inv); _hp.fromArray(p.hip).applyMatrix4(_inv); _up.subVectors(_hc, _hp); if (_up.lengthSq() > 0.01) { _up.normalize(); lean = Math.atan2(-_up.z, Math.max(0.05, _up.y)); roll = Math.atan2(_up.x, Math.hypot(_up.y, _up.z)); } }
    this.lean += (lean - this.lean) * (has ? kf(40) : r15); this.roll += (roll - this.roll) * (has ? kf(40) : r15); lean = this.lean; roll = this.roll;
    const two = bat && bat !== 'carry', IN = _hand; let tw = P.twist;
    if (two) { _bq.fromArray(bat.q); this.batQ.copy(_yq).multiply(_bq); this.batP.fromArray(bat.p).applyMatrix4(_inv); for (let i = 0; i < 2; i++) IN[i].set(0, (i ? 1 : -1) === h ? BAT.HAND_LOW : BAT.HAND_TOP, 0).multiplyScalar(ik).applyQuaternion(this.batQ).add(this.batP); _c.addVectors(IN[0], IN[1]).multiplyScalar(0.5); tw = clamp(Math.atan2(-_c.x, Math.max(0.12, -_c.z)) * 0.5, -0.75, 0.75); }
    else for (let i = 0; i < 2; i++) { const q = i ? p.hr : p.hl; if (q) IN[i].fromArray(q).applyMatrix4(_inv); else { if (first) this.H[i].copy(P.H[i]); else this.H[i].lerp(P.H[i], kf(P.rate)); IN[i].copy(this.H[i]); } if (q) this.H[i].copy(IN[i]); }
    if (!two && p.hl && p.hr && A.k !== 'run') tw = clamp((IN[0].z - IN[1].z) * -0.8, -0.8, 0.8); this.twist += (tw - this.twist) * kf(two ? 22 : P.rate); tw = this.twist;
    _tq.setFromEuler(_e.set(-lean, tw, -roll)); _up.set(0, 1, 0).applyQuaternion(_tq);
    this._feet(p, k, sp, run, duty, freq, first, dt);
    if (has) { _hp.copy(_hc); _hp.y -= D.HEADC + 0.012; _hp.addScaledVector(_up, -D.NECK); px = _hp.x; pz = _hp.z; py = _hp.y; }
    else { const bob = sp > 0.4 ? Math.sin(this.phase * 4 * PI + 0.7) * (0.012 + 0.022 * run) : 0; py = D.HIPY - this.crouch + bob; pz = P.free === 3 ? 0 : clamp(lean, 0, 1.2) * 0.2; }
    this.neck = pz - Math.sin(lean) * D.NECK; if (this.fp) { pz += this.back; py -= this.drop; } let lim = 9; const reach = (D.THIGH + D.SHIN + 0.012) ** 2; for (let i = 0; i < 2; i++) { const f = this.feet[i], dx = f.x - px - (i ? 1 : -1) * D.HIPX, dz = f.z - pz; if (f.y < 0.2) lim = Math.min(lim, f.y + Math.sqrt(Math.max(0.02, reach - dx * dx - dz * dz))); }
    const y0 = py; if (py > lim) py = mix(py, lim, has ? 0.8 : 1); if (!has) { this.hy = first ? py : this.hy + (py - this.hy) * kf(30); py = this.hy; } const hipDrop = has ? y0 - py : 0;
    const pel = b[BN.pelvis], tor = b[BN.torso]; tor.position.set(px, has ? y0 : py, pz); tor.quaternion.copy(_tq); if (this.fp && this.drop) { const u = this.drop / 0.09; tor.scale.set(1 - 0.16 * u, 1 - 0.15 * u, 1 - 0.26 * u); } else tor.scale.set(1, 1, 1); pel.position.set(px, py, pz); pel.quaternion.setFromEuler(_e.set(-lean * 0.4, tw * 0.45, -roll * 0.35)); _hq.copy(pel.quaternion); tor.scale.y *= 1 + hipDrop * 0.4;
    // head
    const hd = b[BN.head]; hd.position.set(0, D.NECK, -0.004).applyQuaternion(_tq).add(tor.position); if (has) hd.position.set(_hc.x, _hc.y - D.HEADC, _hc.z + this.back); let hy = tw * 0.4, hp = -P.pitch;
    if (look) { _t.copy(look).applyMatrix4(_inv).sub(hd.position); _t.y -= D.HEADC; const L = Math.hypot(_t.x, _t.z); if (L > 0.3) { hy = clamp(wrap(Math.atan2(-_t.x, -_t.z)), -1.45, 1.45); hp = A.k === 'dejected' ? -P.pitch : clamp(Math.atan2(_t.y, L), -0.7, 0.6) * 0.85; } }
    this.hyaw = lerpAng(this.hyaw, hy, kf(10)); this.hpit += (hp - this.hpit) * kf(10); hd.quaternion.setFromEuler(_e.set(this.hpit, this.hyaw, -roll * 0.3));
    // legs
    for (let i = 0; i < 2; i++) {
      const f = this.feet[i], sd = i ? 1 : -1; _S.set(sd * D.HIPX, 0, 0).applyQuaternion(_hq).add(pel.position); _T.set(f.x, f.y, f.z); const ky = f.yaw * 0.7 + tw * 0.15; _pole.set(-Math.sin(ky) + sd * (0.14 + this.crouch * 1.3 + Math.max(0, Math.abs(f.x) - 0.2)), P.free === 2 ? -0.5 : 0, -Math.cos(ky)); solveLimb(_S, _T, _pole, D.THIGH, D.SHIN, 0.12, _E);
      _hx.set(Math.cos(ky), 0, -Math.sin(ky)); aimBone(b[i ? BN.thR : BN.thL], _S, _E, D.THIGH, _hx); aimBone(b[i ? BN.shR : BN.shL], _E, _T, D.SHIN, _hx); const ft = b[i ? BN.ftR : BN.ftL]; ft.position.copy(_T); ft.quaternion.setFromEuler(_e.set(f.pit, f.yaw, 0));
    }
    if (bat === 'carry') { const r = ss((sp - 0.6) / 2), i = h > 0 ? 1 : 0; _t.set(h * mix(0.1, 0.12, r), mix(-1, -0.5, r), mix(-0.17, -0.85, r)).normalize(); const H = IN[i]; if (!(i ? p.hr : p.hl)) { H.x = h * 0.33; if (r < 0.5) { H.z = -0.05; H.y = (0.012 - _t.y * (BAT.HAND_TOP - 0.02)) * ik; } } _y.copy(_t).negate(); _z.set(-h * 0.25, 0, -1); _x.crossVectors(_y, _z).normalize(); _z.crossVectors(_x, _y); this.batQ.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); this.batP.copy(H).addScaledVector(_y, -(BAT.HAND_TOP - 0.02) * ik); }
    // arms
    for (let i = 0; i < 2; i++) {
      const sd = i ? 1 : -1, ha = b[i ? BN.haR : BN.haL], on = two || (bat === 'carry' && sd === h), t = IN[i], S = this.S[i], E = this.E[i]; _S.set(sd * D.SHX, D.SHY, 0).applyQuaternion(_tq).add(tor.position);
      _h.subVectors(t, _S); const far = _h.length(), sh = clamp(far - (D.UPPER + D.FORE), 0, two ? 0.17 : 0.07); this.far[i] = far * k; S.copy(_S).addScaledVector(_h, sh / (far || 1)); if (first) this.fore[i].copy(_h).normalize();
      for (let n = first ? 6 : 3; n > 0; n--) {
        _a.copy(this.fore[i]).negate(); if (on) this._grip(i, sd, t, first ? 1 : dt, n, h, ik, ha); else this._free(sd, A.k, ha, first ? 1 : 1 - Math.exp(-22 * dt), t);
        if (this.grips) _W.set(-sd * GRIP.WRIST[0], GRIP.WRIST[1], GRIP.WRIST[2]); else _W.set(0, 0.058, 0.028); _W.applyQuaternion(ha.quaternion).add(t); _h.subVectors(_W, S); const L = _h.length() || 1, ra = ss((_h.y / L + 0.15) / 0.8), hg = ss((-_h.y / L - 0.6) / 0.35);
        if (two) { if (sd === h) _pole.set(sd * 0.75, -0.8, 0.55); else _pole.set(sd * 1.0, -0.25 + ra * 0.2, -0.15); } else _pole.set(sd * mix(mix(0.6, 0.06, hg), 0.9, ra), -1 + ra * 0.6, mix(mix(0.6, 1.5, hg), P.swing ? 0.4 : -0.2, ra));
        _t.copy(_W); solveLimb(S, _W, _pole, D.UPPER, D.FORE, on ? 1.2 : D.STRETCH, E);
        if (this.eye) for (let q = 0; q < 3; q++) { const d1 = this._near(S, E), d2 = this._near(E, _W), d = Math.min(d1, d2); if (d > 0.2) break; this._near(d1 < d2 ? S : E, d1 < d2 ? E : _W); _pole.normalize().addScaledVector(_c.sub(this.eye).normalize(), 1.4); solveLimb(S, _W, _pole, D.UPPER, D.FORE, on ? 1.2 : D.STRETCH, E); }
        this.fore[i].subVectors(_W, E).normalize(); this.miss[i] = _t.distanceTo(_W) * k;
      }
      ha.position.copy(t); if (!on && this.miss[i] > 0) ha.position.sub(_t).add(_W); _hx.crossVectors(_pole, _h.subVectors(_W, S)); if (_hx.dot(_x.set(1, 0, 0).applyQuaternion(_tq)) < 0) _hx.negate(); if (_hx.lengthSq() < 1e-6) _hx.set(1, 0, 0); aimBone(b[i ? BN.uaR : BN.uaL], S, E, D.UPPER, _hx.normalize());
      _h.set(1, 0, 0).applyQuaternion(ha.quaternion); if (this.grips) { _x.set(0, 1, 0).applyQuaternion(ha.quaternion); _y.subVectors(E, _W).normalize(); _h.addScaledVector(_y, -_h.dot(_y)); if (_h.lengthSq() < 0.15) _h.copy(_x); } if (_h.dot(_hx) < 0) _h.negate(); _hx.lerp(_h.normalize(), on ? 0.75 : 0.5); aimBone(b[i ? BN.faR : BN.faL], E, _W, D.FORE, _hx);
      const fi = b[i ? BN.fiR : BN.fiL]; this.curl[i] += (P.curl - this.curl[i]) * kf(16); fi.position.set(0, -0.045, 0.026); fi.rotation.x = this.curl[i];
    }
    if (this.K) swingCape(THREE, this.skel.cape, b, this.K, lean, -this.v.z, dt, first);
    this.first = false;
  }
  _near(A, B) { _c.subVectors(B, A); const l = _c.lengthSq(), u = l > 0 ? clamp(_n.subVectors(this.eye, A).dot(_c) / l, 0, 1) : 0; _c.multiplyScalar(u).add(A); return _c.distanceTo(this.eye); }
  /** Hand closed on the bat: rolls round the handle and tilts so that the wrist lines up with the forearm, always centred on the handle axis. */
  _grip(i, sd, t, dt, n, h, ik, ha) {
    _r.set(0, 1, 0).applyQuaternion(this.batQ); _dd.crossVectors(_a, _r).multiplyScalar(sd); const m = _dd.length(), k = this.first ? 1 : 1 - Math.exp(-16 * dt / 3); _bq.copy(this.batQ).conjugate(); _dd.applyQuaternion(_bq);
    if (this.first && n > 5) this.phi[i] = m > 0.05 ? Math.atan2(_dd.x, _dd.z) : 0; else this.phi[i] = lerpAng(this.phi[i], Math.atan2(_dd.x, _dd.z), k * ss((m - 0.12) / 0.35));
    _dd.set(Math.sin(this.phi[i]), 0, Math.cos(this.phi[i])).applyQuaternion(this.batQ); _t.copy(_r).negate(); _f.crossVectors(_t, _dd).multiplyScalar(sd); const al = clamp(Math.atan2(-_a.dot(_t), Math.max(0.05, -_a.dot(_f))), -0.35, 0.95); this.alp[i] += (al - this.alp[i]) * k;
    _f.multiplyScalar(Math.cos(this.alp[i])).addScaledVector(_t, Math.sin(this.alp[i])); this._basis(sd, ha, 1); void h; void ik;
  }
  _basis(sd, ha, w) { if (this.grips) { _z.copy(_f).negate(); _x.copy(_dd).multiplyScalar(-sd); _y.crossVectors(_z, _x); } else { _y.copy(_f).negate(); _z.copy(_dd); _x.crossVectors(_y, _z); } _q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z)); if (w >= 1) ha.quaternion.copy(_q); else ha.quaternion.slerp(_q, w); }
  _free(sd, k, ha, w, t) {
    _f.copy(_a).negate(); if (P.palm) { _dd.set(-sd * 0.15, t.y > 1.1 ? 0.1 : -0.35, 1); _f.y += t.y > 1.1 ? 1.3 : k === 'dive' ? 0.2 : -0.7; if (k === 'dive') _dd.set(0, -0.6, 0.6).negate(); } else _dd.set(sd, 0.05, P.swing ? -0.1 : 0.15);
    _f.normalize(); _dd.addScaledVector(_f, -_dd.dot(_f)); if (_dd.lengthSq() < 1e-4) _dd.set(0, 0, 1).addScaledVector(_f, -_f.z); _dd.normalize(); this._basis(sd, ha, w);
  }
  _feet(p, k, sp, run, duty, freq, first, dt) {
    const A = p.anim.k, tS = duty / freq, w = ss((sp - 0.12) / 0.6), v = this.v, air = A === 'dive' ? 1 : 0;
    for (let i = 0; i < 2; i++) {
      const f = this.feet[i], sd = i ? 1 : -1, G = i ? p.fr : p.fl; if (G) { _t.fromArray(G).applyMatrix4(_inv); f.x = _t.x; f.z = _t.z; f.y = _t.y + D.ANKLE - 0.09 / k; const lift = clamp((f.y - D.ANKLE) * 4, 0, 1); f.yaw = mix(-sd * 0.1, 0, run); f.pit = -lift * mix(0.25, 1.0, run) * (f.z > 0 ? 1 : -0.3); f.y = Math.max(f.y, D.ANKLE + Math.max(0, Math.sin(-f.pit)) * 0.1); continue; }
      const hx = sd * mix(P.width, 0.07, run), hz = -sd * P.stag; let x = hx, z = hz, y = 0, pit = 0, yw = -sd * mix(0.13, 0.02, run);
      if (sp > 0.12) { const ph = (this.phase + (i ? 0.5 : 0)) % 1; let u; if (ph < duty) { u = ph / duty; x = hx + v.x * tS * (0.5 - u) * -1 * -1; z = hz + v.z * tS * (0.5 - u); if (v.z < 0) pit = -0.7 * run * ss((u - 0.55) / 0.45); } else { u = (ph - duty) / (1 - duty); const q = ss(u) - 0.5; x = hx + v.x * tS * q; z = hz + v.z * tS * q + (v.z < 0 ? 0.12 * run * Math.sin(PI * u) * (1 - u) : 0); y = Math.sin(PI * Math.pow(u, 0.75)) * mix(0.05, 0.27, run); pit = (-1.15 * (1 - u) * Math.sin(PI * Math.min(1, u + 0.3)) + 0.3 * Math.sin(PI * u) * u) * run; } x = mix(hx, x, w); z = mix(hz, z, w); y *= w; pit *= w; }
      if (air) { x = sd * 0.12; z = 0.62 + (i ? 0.08 : 0); y = 0.14 + (i ? 0.1 : 0); pit = -1.35; } if (P.free === 3) { z = -0.4; } if (A === 'celebrate') y = Math.max(0, Math.sin(this.time * 5.2 + p.id) * Math.sin(this.time * 5.2 + p.id) * 0.12); if (P.free === 1) pit = sd === (p.hand < 0 ? -1 : 1) ? -0.6 : 0;
      const q = sp > 0.12 || first ? 1 : 1 - Math.exp(-16 * dt); f.x = mix(f.x, x, q); f.z = mix(f.z, z, q); f.yaw = mix(f.yaw, yw, q); f.pit = mix(f.pit, pit, first ? 1 : 1 - Math.exp(-45 * dt)); f.y = mix(f.y, y + D.ANKLE + Math.max(0, Math.sin(-f.pit)) * 0.15 * (air ? 0 : 1), q);
    }
  }
  dispose() { if (this.group.parent) this.group.parent.remove(this.group); this.skel.dispose(); }
}

/** What a person wears in each role. */
export function gearOf(p, L) { const bat = p.role === 'striker' || p.role === 'nonstriker', keep = p.role === 'keeper'; return { helmet: !L.coat && (p.helmet !== undefined ? !!p.helmet : bat || (keep && !!L.helmet)), cap: L.wear ? null : p.cap || (!bat && !keep && L.helmet ? L.helmet : null), pads: (p.pads === undefined ? bat || keep : p.pads) ? p.padColor || true : null, gloves: p.gloves === false ? null : bat ? 'bat' : keep ? 'keep' : null, style: typeof p.gloves === 'string' ? p.gloves : 'navy' }; }
const _look = V(), _ball = V(), _bow = V(), _str = V();

export class Cast {
  constructor(stage) { this.stage = stage; this.scene = stage.scene || stage; this.root = new THREE.Group(); this.root.name = 'cast'; this.scene.add(this.root); this.rigs = new Map(); this.models = new Map(); this.frame = 0; this.kept = []; this.stats = { people: 0, triangles: 0 }; }
  /** The players' own clothes: built now with and without pads, and kept until other players come. */
  keep(codes) { this.kept = codes.filter(known); for (const look of this.kept) for (const role of ['striker', 'bowler']) this._model({ role, look }); for (const m of [...this.models.values()]) if (!m.refs) this._free(m); }
  _free(m) { if (m.L.wear && this.kept.includes(m.L.id)) return; m.geo.dispose(); m.map.dispose(); m.mat.dispose(); this.models.delete(m.key); }
  _model(p) { const L = lookOf(p.wear || p.look, p.kit), G = gearOf(p, L), key = [L.id, L.shirt, L.trim, L.pants, G.helmet, G.cap, G.pads, G.gloves, G.style].join('|'); let m = this.models.get(key); if (!m) { m = buildModel(L, G); m.mat = nearSafe(new THREE.MeshStandardMaterial({ map: m.map, roughness: 0.84 }), 0.6, 0.95, false); m.key = key; m.L = L; m.gear = G; m.refs = 0; this.models.set(key, m); } return m; }
  _drop(r) { r.fig.dispose(); if (r.bat) this.root.remove(r.bat); if (--r.model.refs <= 0) this._free(r.model); }
  _make(p) { const model = this._model(p), fig = new Figure(model.gear.gloves === 'bat', model.L); model.refs++; fig.group.name = 'person-' + p.id; const mesh = fig.mesh(model.geo, model.mat); mesh.frustumCulled = true; this.root.add(fig.group); let bat = null; if (p.role === 'striker' || p.role === 'nonstriker') { bat = makeBat(p.bat || (p.look === 'captain' ? 'captain' : p.look === 'legend' ? 'midnight' : 'classic'), { lod: 1 }); this.root.add(bat); } return { fig, model, bat, role: p.role, look: p.wear || p.look, kit: p.kit, helmet: p.helmet, cap: p.cap, gloves: p.gloves, pads: p.pads, pad: p.padColor, bv: p.bat, wait: 0, seen: 0 }; }
  /** Draw the people of state s. opt.hide = ids not drawn (their bat neither). */
  sync(s, dt, opt) {
    const N = s.people, hide = opt && opt.hide, cam = this.stage.camera; this.frame++; let tri = 0, n = 0; const live = s.ball && s.ball.live; if (s.ball) _ball.fromArray(s.ball.p); _bow.set(0, 1.4, -9); _str.set(0, 1.2, 9);
    for (let i = 0; i < N.length; i++) { const p = N[i]; if (p.role === 'bowler') _bow.set(p.x, 1.5 * (p.h || 1.8) / 1.8, p.z); else if (p.role === 'striker') _str.set(p.x, 1.2, p.z); }
    for (let i = 0; i < N.length; i++) {
      const p = N[i]; let r = this.rigs.get(p.id);
      if (r && (r.role !== p.role || r.look !== (p.wear || p.look) || r.kit !== p.kit || r.helmet !== p.helmet || r.cap !== p.cap || r.gloves !== p.gloves || r.pad !== p.padColor || r.pads !== p.pads || r.bv !== p.bat)) { this._drop(r); this.rigs.delete(p.id); r = null; }
      const off = !!hide && hide.includes(p.id); if (off && !r) continue; if (!r) this.rigs.set(p.id, r = this._make(p)); r.seen = this.frame; r.fig.group.visible = !off; if (r.bat) r.bat.visible = !off; if (off) { r.fig.first = true; continue; }
      r.wait += dt; n++; tri += r.model.tris; const d2 = cam ? (cam.position.x - p.x) ** 2 + (cam.position.z - p.z) ** 2 : 0, every = p.role === 'bowler' || p.role === 'striker' || d2 < 500 ? 1 : d2 < 1500 ? 2 : 3; if (!r.fig.first && (this.frame + i) % every) continue;
      _look.copy(live ? _ball : p.role === 'striker' || p.role === 'keeper' ? _bow : _str); r.fig.solve(p, r.wait, p.role === 'striker' && s.bat ? s.bat : r.bat ? 'carry' : null, _look); r.wait = 0;
      if (r.bat) { if (p.role === 'striker' && s.bat) { r.bat.position.fromArray(s.bat.p); r.bat.quaternion.fromArray(s.bat.q); } else { const g = r.fig.group; g.updateMatrix(); r.bat.position.copy(r.fig.batP).applyMatrix4(g.matrix); r.bat.quaternion.copy(g.quaternion).multiply(r.fig.batQ); } }
    }
    for (const [id, r] of this.rigs) if (r.seen !== this.frame) { this._drop(r); this.rigs.delete(id); } this.stats.people = n; this.stats.triangles = tri;
  }
  /** World palm (or handle) centre of a person's hand, side -1 left / +1 right; null if not drawn. */
  palm(id, side, out) { const r = this.rigs.get(id); if (!r) return null; r.fig.group.updateMatrixWorld(true); return out.setFromMatrixPosition(r.fig.b[side > 0 ? BN.haR : BN.haL].matrixWorld); }
  dispose() { this.kept = []; for (const r of this.rigs.values()) this._drop(r); this.rigs.clear(); for (const m of [...this.models.values()]) this._free(m); this.scene.remove(this.root); }
}
