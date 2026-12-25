// The local player's own body: a detailed batter solved with the same skeleton as the cast, and the bowler's hand with the ball.
import { BALLS } from '../core/config.js';
import { Atlas, Build, clamp, mix, nearSafe, ss } from './gearTextures.js';
export { nearSafe };
import { BN, BODY, buildHead, glovePalette, lookOf, measures, trunk } from './charTextures.js';
import { cloth, cut, handColour, sleeve } from './wear.js';
import { gripGlove, gloveStyle, makeBall, makeBat } from './equipment.js';
import { Figure, gearOf } from './characters.js';
const THREE = window.THREE, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

function heroArm(B, A, L, s, style) {
  const R = s > 0, ua = R ? BN.uaR : BN.uaL, fa = R ? BN.faR : BN.faL, ha = R ? BN.haR : BN.haL, U = BODY.UPPER, F = BODY.FORE, W = L.wear, cl = A.patch(L.shirt, 1, 0.035, 16, 20), cl2 = A.patch(L.shirt, 2, 0.05, 16, 20), tr = A.patch(L.trim, 1, 0.12, 12, 6), sk = [0, 1, 2, 3].map((i) => A.patch(L.skin, i + 1, 0.075, 10, 16)), [c1, c2] = gloveStyle(style), n = A.patch(c1, 3, 0.12, 14, 6), m = A.solid(c2, 0.08);
  if (W) sleeve(B, A, W, measures(L), s, { fine: true, cuffs: false, wrist: 0.036 }); else {
  B.cbox(ua, -0.071, -0.15, -0.077, 0.071, 0.072, 0.077, 0.012, cl); B.cbox(ua, -0.076, -0.186, -0.083, 0.076, -0.03, 0.083, 0.01, cl2); B.cbox(ua, -0.05, -0.16, -0.087, 0.062, 0.02, 0.08, 0.006, cl); B.cbox(ua, s * 0.045, -0.17, -0.055, s * 0.081, 0.03, 0.06, 0.007, cl); // folds
  B.cbox(ua, -0.081, -0.212, -0.088, 0.081, -0.178, 0.088, 0.006, tr);
  }
  if (!W || !W.long) {
  B.cbox(ua, -0.059, -U - 0.03, -0.064, 0.059, -0.17, 0.064, 0.009, sk[0]); B.cbox(ua, -0.064, -U + 0.012, -0.045, 0.064, -0.19, 0.04, 0.007, sk[1]); B.cbox(ua, -0.038, -U - 0.012, -0.069, 0.044, -0.2, 0.069, 0.006, sk[2]);
  // forearm: stepped plates, thicker below the elbow and slimmer at the wrist
  B.cbox(fa, -0.056, -F * 0.62, -0.061, 0.056, 0.03, 0.061, 0.009, sk[1]); B.cbox(fa, -0.061, -F * 0.5, -0.042, 0.061, 0.004, 0.036, 0.007, sk[3]); B.cbox(fa, -0.034, -F * 0.56, -0.067, 0.042, 0.012, 0.066, 0.007, sk[0]);
  B.cbox(fa, -0.05, -F + 0.02, -0.054, 0.05, -F * 0.56, 0.054, 0.008, sk[2]); B.cbox(fa, -0.054, -F * 0.8, -0.03, 0.054, -F * 0.52, 0.034, 0.006, sk[0]); B.cbox(fa, -0.03, -F * 0.84, -0.058, 0.026, -F * 0.5, 0.058, 0.006, sk[1]);
  }
  // knitted cuff in the glove colours
  B.cbox(fa, -0.053, -F - 0.012, -0.057, 0.053, -F + 0.044, 0.057, 0.01, n); B.cbox(fa, -0.0555, -F + 0.004, -0.0595, 0.0555, -F + 0.012, 0.0595, 0.003, m); B.cbox(fa, -0.0555, -F + 0.018, -0.0595, 0.0555, -F + 0.026, 0.0595, 0.003, m); B.cbox(fa, -0.056, -F + 0.032, -0.06, 0.056, -F + 0.044, 0.06, 0.004, n);
  const g = glovePalette(A, style); g.white = A.patch('#eceae4', 5, 0.045, 12, 12); g.band = n; gripGlove(B, ha, s, g, 3);
}

export class BatterRig {
  /** opt: hand 1|-1, bat variant, gloves style, look, kit, pads colour, helmet (in the shadow). */
  constructor(stage, { hand = 1, bat = 'classic', gloves = 'navy', look = 'opener', kit = null, pads = true, helmet = true, skin = '#c78d68', view = 'shoulder' } = {}) {
    this.stage = stage; this.scene = stage.scene || stage; this.opt = { bat, gloves, look, kit, pads, helmet }; this.hand = hand; this.shown = true; this.view = view; this.own = []; this.in = view === 'eyes' ? 1 : 0;
    const W = lookOf(look, kit), L = W.wear ? W : { ...W, skin }, A = new Atlas(1024, 1024), B = new Build(); trunk(B, A, L, { pads }, true); for (const s of [-1, 1]) heroArm(B, A, L, s, gloves);
    const map = A.texture(), geo = B.geometry(true, 2, 0.9), mat = nearSafe(new THREE.MeshStandardMaterial({ map, roughness: 0.8 })), h = buildHead(L, gearOf({ role: 'striker', helmet }, L)), hm = nearSafe(new THREE.MeshStandardMaterial({ map: h.map, roughness: 0.84 }));
    this.fig = new Figure(true, L); this.look = look; this.fig.fp = true; this.fig.eye = V(); this.fig.group.name = 'batter-rig'; const body = this.fig.mesh(geo, mat), head = this.fig.mesh(h.geo, hm, h.map); body.frustumCulled = head.frustumCulled = false; head.receiveShadow = false; this.headMat = hm;
    this.bat = makeBat(bat); this.bat.children.forEach((c) => { c.frustumCulled = false; c.material = nearSafe(c.material.clone()); this.own.push(c.material); });
    this.own.push(map, geo, mat, h.geo, hm, h.map); this.root = new THREE.Group(); this.root.add(this.fig.group, this.bat); this.scene.add(this.root); this.stats = { triangles: B.triangles + this.bat.children[0].geometry.index.count / 3, calls: 3 }; this.me = {}; this.push = this.in;
  }
  /** 'shoulder' = camera behind and beside the head, whole body drawn; 'eyes' = camera in the head. Free to call every frame. */
  setView(v) { this.view = v === 'eyes' ? 'eyes' : 'shoulder'; }
  /** Call after the camera has been placed for this frame. */
  sync(s, dt, camera) {
    let p = null; for (let i = 0; i < s.people.length; i++) if (s.people[i].role === 'striker') { p = s.people[i]; break; } this.root.visible = this.shown && !!p && !!s.bat; if (!this.root.visible) return;
    this.in = clamp(this.in + (this.view === 'eyes' ? dt : -dt) / 0.12, 0, 1); const f = this.fig, k = (p.h || 1.8) / BODY.H, yaw = p.yaw || 0, e = f.eye; if (camera) e.setFromMatrixPosition(camera.matrixWorld); if (!camera || e.lengthSq() === 0) e.fromArray(s.eye ? s.eye.p : p.head);
    const c = Math.cos(yaw), q = Math.sin(yaw); if (!p.head) { const w = Object.assign(this.me, p), o = this.in; w.x = mix(p.x, e.x + q * 0.24 * k, o); w.z = mix(p.z, e.z + c * 0.24 * k, o); p = w; } // running: no given head, so the body hangs under the eye
    e.x -= p.x; e.z -= p.z; const x = (e.x * c - e.z * q) / k, z = (e.x * q + e.z * c) / k; e.set(x, e.y / k, z);
    // seen through the eyes, the trunk stays behind and below them, so looking down shows pads and shoes instead of the inside of a shirt
    let nz = f.neck; if (p.head) nz = ((p.head[0] - p.x) * q + (p.head[2] - p.z) * c) / k;
    const push = this.in * (1 - 0.8 * ss((Math.max(f.far[0], f.far[1]) - 0.95) / 0.5)); this.push += (push - this.push) * Math.min(1, dt * 12); f.back = this.push * clamp(z + 0.25 - nz, 0, 0.36); f.drop = this.push * 0.09; const out = this.in < 0.5; this.headMat.colorWrite = this.headMat.depthWrite = out; // otherwise the head only casts its shadow
    _look.set(0, 1.4, -9); if (s.ball && s.ball.live) _look.fromArray(s.ball.p); f.solve(p, dt, s.bat, _look); this.bat.position.fromArray(s.bat.p); this.bat.quaternion.fromArray(s.bat.q);
  }
  /** Largest distance between a wrist and where the grip needs it (0 = attached). */
  get slack() { return Math.max(this.fig.miss[0], this.fig.miss[1]); }
  setVisible(b) { this.shown = !!b; this.root.visible = this.shown; }
  dispose() { this.scene.remove(this.root); this.fig.dispose(); for (const o of this.own) o.dispose(); this.own.length = 0; }
}

// ---- bowler's hand -----------------------------------------------------------------------------
const R = BALLS.red.r, GRIPS = { seam: [0.1, 0.12, 0], outswing: [0.1, 0.42, 0], inswing: [0.1, -0.26, 0], cutter: [0.45, 0.2, 0], yorker: [0.1, 0.12, 0], bouncer: [0.1, 0.12, 0], slower: [0.1, 1.15, 0], offspin: [0.5, 0.95, 1], legspin: [-0.5, 0.95, 1], doosra: [0.9, 1.3, 1], googly: [-0.9, 1.2, 1], topspin: [0, 1.4, 1] };
function bowlerHand(L, spin) {
  const A = new Atlas(512, 512), B = new Build(), skins = (c) => [0, 1, 2, 3, 4].map((i) => A.patch(c, i + 11, 0.07, 12, 12)), W = L.wear, long = W && W.long, m = new THREE.Matrix4(), q = new THREE.Quaternion(), X = V(), Y = V(), Z = V(); let c = 0, sk = skins(W ? handColour(W) : L.skin);
  const seg = (a, b, w, t, up, e = 0.0022) => { const p = V(...a).multiplyScalar(R), r = V(...b).multiplyScalar(R), l = p.distanceTo(r); Y.subVectors(r, p).normalize(); Z.set(...up); Z.addScaledVector(Y, -Z.dot(Y)).normalize(); X.crossVectors(Y, Z); m.makeBasis(X, Y, Z); q.setFromRotationMatrix(m); m.compose(p.add(r).multiplyScalar(0.5), q, V(1, 1, 1)); B.at(m); w *= R; t *= R; const i = c++ % 5; B.cbox(0, -w / 2, -l / 2 - 0.0022, -t / 2, w / 2, l / 2 + 0.0022, t / 2, e, sk[i]); B.cbox(0, -w * 0.32, -l * 0.36, t * 0.3, w * 0.4, l * 0.3, t / 2 + 0.0016, 0.0015, sk[(i + 2) % 5]); B.at(null); };
  const chain = (P, w, t) => { for (let i = 0; i < P.length - 1; i++) { const a = P[i], b = P[i + 1], up = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.02]; seg(a, b, w * (1 - i * 0.05), t * (1 - i * 0.06), up); } };
  const o = spin ? 0.32 : 0; chain([[1.5, 0.42, 0.32 + o], [0.98, 1.08, 0.33 + o], [0.24, 1.3, 0.31 + o], [-0.42, 1.12, 0.27 + o]], 0.52, 0.46); chain([[1.54, 0.55, -0.3 - o], [1.02, 1.2, -0.3 - o], [0.2, 1.38, -0.3 - o], [-0.56, 1.1, -0.26 - o]], 0.54, 0.48);
  chain([[1.62, 0.2, -0.88 - o * 0.6], [1.36, 0.72, -1.1 - o], [0.72, 0.84, -1.24 - o], [0.24, 0.5, -1.24 - o]], 0.5, 0.46); chain([[1.68, -0.2, -1.36], [1.4, 0.26, -1.56], [0.8, 0.3, -1.6]], 0.44, 0.42);
  chain([[1.62, -1.36, 0.46], [0.86, -1.42, 0.48], [0.14, -1.3, 0.4], [-0.6, -1.06, 0.28]], 0.6, 0.48);
  seg([1.7, 0.62, -0.42], [1.82, -0.72, -0.4], 1.95, 0.78, [1, 0, 0], 0.004); seg([1.8, -0.55, -0.35], [2.0, -1.85, -0.28], 1.75, 0.9, [1, 0, 0], 0.004); seg([1.44, -0.62, 0.36], [1.58, -1.72, 0.42], 0.9, 0.8, [-0.4, 0, 1], 0.003); seg([2.08, -0.1, -0.42], [2.2, -1.2, -0.4], 1.2, 0.3, [1, 0, 0], 0.003);
  if (W) sk = skins(W.skin); if (long) { sk = skins(W.shirt); const f = cloth(A, W, 'fore', 10), cuff = cut(f, 0, 0.8, 1, 1), k = sk; sk = [cuff, cuff, cuff, cuff, cuff]; seg([2.2, -2.35, 0], [2.62, -3.3, 0.18], 2.45, 2.1, [1, 0.45, 0], 0.005); sk = k; }
  seg([1.94, -1.55, -0.24], [2.68, -3.4, 0.15], 1.75, 1.4, [1, 0.4, 0], 0.005); seg([2.48, -2.9, 0.05], [4.78, -7.8, 1.6], 2.05, 1.75, [1, 0.45, 0], 0.006); seg([2.88, -3.6, 0.5], [4.38, -6.8, 1.5], 1.2, 1.9, [1, 0.45, 0], 0.005); seg([4.58, -7.4, 1.5], [6.18, -10.8, 2.6], 2.5, 2.2, [1, 0.45, 0], 0.006); 
  return { geo: B.geometry(), map: A.texture(), tris: B.triangles };
}
export class BowlerHand {
  /** opt: hand 1|-1, look, kind of ball, pos = ball centre in camera space at rest, scale. */
  constructor(stage, { hand = 1, look = 'fresher', kit = null, kind = 'red', skin = '#c78d68', pos = [0.105, -0.022, -0.25], scale = 1 } = {}) {
    this.stage = stage; this.scene = stage.scene || stage; this.hand = hand; this.pos = pos; this.root = new THREE.Group(); this.root.name = 'bowler-hand'; this.inner = new THREE.Group(); this.inner.scale.set(hand * scale, scale, scale); this.root.add(this.inner); this.scene.add(this.root); const W = lookOf(look, kit), L = W.wear ? W : { ...W, skin };
    this.sets = [bowlerHand(L, false), bowlerHand(L, true)]; this.mats = this.sets.map((m) => nearSafe(new THREE.MeshStandardMaterial({ map: m.map, roughness: 0.78 }), 0.05, 0.11)); this.mesh = new THREE.Mesh(this.sets[0].geo, this.mats[0]); this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.inner.add(this.mesh); this.ball = null; this.kind = null; this.scale = scale; this.t = 0; this.lift = 0; this.g = [0.1, 0.12]; this.shown = true; this._ball(kind); this.sync({}, 0, stage.camera);
  }
  _ball(k) { if (k === this.kind) return; if (this.ball) this.root.remove(this.ball); this.kind = k; this.ball = makeBall(k); this.ball.scale.setScalar(this.scale * R / BALLS[k].r); this.ball.rotation.order = 'ZYX'; this.root.add(this.ball); }
  /** state: {kind, grip, lift 0..1 (arm coming over), run 0..1 (run-up sway), held, visible}. A world state is accepted too: its ball kind and `live` are used. */
  sync(state = {}, dt = 0, camera = this.stage.camera) {
    const st = state.bowl || state, kind = state.ball && state.ball.kind ? state.ball.kind : st.kind || this.kind, G = GRIPS[st.grip] || GRIPS.seam, held = st.held !== undefined ? st.held : !(state.ball && state.ball.live), k = dt ? 1 - Math.exp(-10 * dt) : 1; this._ball(BALLS[kind] ? kind : 'red'); this.t += dt; this.root.visible = this.shown && st.visible !== false && !!camera; if (!this.root.visible) return;
    this.ball.visible = held; this.mesh.geometry = this.sets[G[2]].geo; this.mesh.material = this.mats[G[2]]; this.g[0] += (G[0] - this.g[0]) * k; this.g[1] += (G[1] - this.g[1]) * k; this.lift += ((st.lift || 0) - this.lift) * (dt ? 1 - Math.exp(-22 * dt) : 1); const l = this.lift, r = st.run || 0, h = this.hand, w = this.t * mix(1.4, 11, r), a = 0.0016 + 0.01 * r;
    this.root.position.set(h * (this.pos[0] + Math.sin(w * 0.5) * a - 0.05 * Math.sin(l * Math.PI)), this.pos[1] + Math.abs(Math.sin(w)) * a - 0.5 * a + 0.24 * Math.sin(l * Math.PI * 0.75) - 0.3 * ss((l - 0.7) / 0.3), this.pos[2] - 0.13 * Math.sin(l * Math.PI)); this.root.quaternion.setFromEuler(_e.set(-l * 1.1, h * 0.1 * l, h * (0.02 * Math.sin(w) + 0.35 * l))); if (camera.updateMatrixWorld) camera.updateMatrixWorld(); this.root.position.applyMatrix4(camera.matrixWorld); _q.setFromRotationMatrix(camera.matrixWorld); this.root.quaternion.premultiply(_q);
    this.ball.rotation.set(0.05, h * (0.32 + this.g[0]), h * (-Math.PI / 2 + this.g[1])); // seam great circle towards the batter, tilted by the grip
  }
  setVisible(b) { this.shown = !!b; this.root.visible = this.shown; }
  dispose() { this.scene.remove(this.root); for (const m of this.sets) { m.geo.dispose(); m.map.dispose(); } for (const m of this.mats) m.dispose(); }
}
const _look = V(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _q = new THREE.Quaternion();
