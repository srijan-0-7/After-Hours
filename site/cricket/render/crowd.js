// Spectating students, animated on the GPU: one instanced draw for the seated, one for the standing, one voxel figure each.
import { rng } from './gearTextures.js';
const THREE = window.THREE;
const SKIN = ['#c98f63', '#a9713f', '#8a5a3a', '#d3a37a', '#b87a4c', '#6f4a30'], HAIR = ['#1c1512', '#2a1c14', '#120f10', '#3a2618', '#4a2f1a'], SHIRT = ['#2f6da8', '#1d3c72', '#a93a34', '#3f7d4c', '#c99a3a', '#e8e4d8', '#4a4f58', '#2f9a9a', '#7a3f6d', '#b8602f', '#20242c', '#6b8f4a', '#d9d9dc', '#7a1c30'], PANTS = ['#2a3550', '#1e222b', '#4b4038', '#5b6470', '#32425f', '#8a7a5c'];

/* aPart: x 0 skin 1 shirt 2 trousers 3 hair 4 dark 5 cap 6 long hair ; y arm side */
function figure(standing) {
  const p = [], n = [], a = [], ix = []; const box = (x0, y0, z0, x1, y1, z1, part, arm = 0) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), k = p.length / 3; p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); for (let i = 0; i < 24; i++) a.push(part, arm); for (const i of g.index.array) ix.push(i + k); g.dispose(); };
  const y = standing ? 0.79 : 0;
  for (const s of [-1, 1]) { const c = s * 0.105; if (standing) { box(c - 0.092, 0.09, -0.1, c + 0.092, 0.8, 0.1, 2); box(c - 0.09, 0, -0.1, c + 0.09, 0.1, 0.17, 4); } else { box(c - 0.092, -0.02, -0.1, c + 0.092, 0.16, 0.4, 2); box(c - 0.088, -0.36, 0.23, c + 0.088, 0.02, 0.4, 2); box(c - 0.09, -0.44, 0.21, c + 0.09, -0.35, 0.48, 4); } }
  box(-0.215, y, -0.118, 0.215, y + 0.575, 0.118, 1); box(-0.19, y + 0.585, -0.19, 0.19, y + 0.94, 0.19, 0); box(-0.206, y + 0.86, -0.206, 0.206, y + 0.99, 0.206, 3); box(-0.206, y + 0.64, -0.206, 0.206, y + 0.88, -0.07, 3); for (const s of [-1, 1]) { box(s > 0 ? 0.188 : -0.206, y + 0.76, -0.08, s > 0 ? 0.206 : -0.188, y + 0.88, 0.1, 3); box(s * 0.09 - 0.032, y + 0.755, 0.186, s * 0.09 + 0.032, y + 0.8, 0.196, 4); }
  box(-0.06, y + 0.655, 0.186, 0.06, y + 0.68, 0.195, 4); box(-0.215, y + 0.875, -0.215, 0.215, y + 1.01, 0.215, 5); box(-0.19, y + 0.87, 0.2, 0.19, y + 0.9, 0.33, 5); box(-0.212, y + 0.38, -0.214, 0.212, y + 0.7, -0.1, 6);
  for (const s of [-1, 1]) { box(s * 0.285 - 0.066, y + 0.31, -0.075, s * 0.285 + 0.066, y + 0.565, 0.075, 1, s); box(s * 0.285 - 0.058, y - 0.02, -0.065, s * 0.285 + 0.058, y + 0.32, 0.065, 0, s); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(a, 2)); g.setIndex(ix); return g;
}

export class Crowd {
  /** seats: [[x, y, z, yaw, standing?]...]; yaw 0 looks along -z, y = seat height (or the ground for the standing; without the flag, y below 0.3 m stands). */
  constructor(stage, seats) {
    this.stage = stage; this.scene = stage.scene || stage; this.u = { uT: { value: 0 }, uCheer: { value: 0 } }; this.mat = new THREE.MeshLambertMaterial({ color: 0xffffff }); this.level = 0.6; this.root = new THREE.Group(); this.root.name = 'crowd'; this.scene.add(this.root);
    this.mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aPart; attribute vec3 iShirt, iSkin, iHair, iPants, iCap; attribute vec4 iRnd; uniform float uT, uCheer; varying vec3 vCr;')
        .replace('#include <begin_vertex>', `vec3 transformed = position; float pt = aPart.x, ph = iRnd.x * 6.283, up = iRnd.w;
          vCr = pt < .5 ? iSkin : pt < 1.5 ? iShirt : pt < 2.5 ? iPants : pt < 3.5 ? iHair : pt < 4.5 ? vec3(.02) : pt < 5.5 ? iCap : iHair; vCr *= .68 + .32 * smoothstep(-.45, .7, position.y - up * .8);
          if (pt > 5.5) { if (iRnd.z < .68) transformed = vec3(0., .4 + up * .79, 0.); } else if (pt > 4.5 && iRnd.z > .24) transformed = vec3(0., .7 + up * .79, 0.);
          float ex = clamp(uCheer * 1.6 - iRnd.y * .6, 0., 1.), beat = uT * (7. + iRnd.y * 3.) + ph, sh = .52 + up * .79;
          if (abs(aPart.y) > .5) { float clap = step(.55, iRnd.z) * ex, an = -mix((up > .5 ? .08 : .75) + .08 * sin(uT * .9 + ph), mix(2.7 + .3 * sin(beat * 1.3), 1.5, clap), ex); vec3 q = transformed - vec3(aPart.y * .285, sh, 0.); float c = cos(an), d = sin(an); q = vec3(q.x, c * q.y - d * q.z, d * q.y + c * q.z); q.x -= aPart.y * clap * .22 * (.6 + .4 * sin(beat * 2.)) * smoothstep(.1, .5, abs(q.z)); transformed = q + vec3(aPart.y * .285, sh, 0.); }
          transformed.y += abs(sin(beat)) * .22 * ex * step(.35, iRnd.y + ex * .5) * step(-.3, position.y); transformed.x += sin(uT * .7 + ph * 2.) * .015 * max(position.y, 0.); transformed.xz *= -1.;`)
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal.xz *= -1.;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCr;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vCr;');
    }; this.mat.customProgramCacheKey = () => 'cricket-crowd';
    const r = rng(2026), o = seats.slice(), up = (s) => s[4] === undefined ? s[1] < 0.3 : !!s[4]; for (let i = o.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0; [o[i], o[j]] = [o[j], o[i]]; } this.sets = [this._make(figure(false), o.filter((s) => !up(s)), r, 0), this._make(figure(true), o.filter(up), r, 1)].filter(Boolean); this.set(this.level);
  }
  _make(g, P, r, up) {
    const n = P.length; if (!n) { g.dispose(); return null; } const m = new THREE.InstancedMesh(g, this.mat, n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(), X = new THREE.Vector3(), c = new THREE.Color(), at = { iShirt: SHIRT, iSkin: SKIN, iHair: HAIR, iPants: PANTS, iCap: SHIRT }, R = new Float32Array(n * 4);
    P.forEach((s, i) => { const k = 0.93 + r() * 0.12; m.setMatrixAt(i, M.compose(X.set(s[0], s[1], s[2]), Q.setFromAxisAngle(Y, (s[3] || 0) + (r() - 0.5) * 0.35), S.set(k, k, k))); R.set([r(), r(), r(), up], i * 4); });
    for (const k in at) { const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.set(at[k][(r() * at[k].length) | 0]).multiplyScalar(0.85 + r() * 0.25).toArray(a, i * 3); g.setAttribute(k, new THREE.InstancedBufferAttribute(a, 3)); } g.setAttribute('iRnd', new THREE.InstancedBufferAttribute(R, 4)); m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; m.name = up ? 'crowd-standing' : 'crowd-seated'; this.root.add(m); return m;
  }
  /** Share of the seats that are taken, 0..1. */
  set(v) { this.level = Math.max(0, Math.min(1, v)); for (const m of this.sets) { m.count = Math.round(m.instanceMatrix.count * this.level); m.visible = m.count > 0; } }
  /** Jump up and clap; k 0..1, fades out by itself. */
  cheer(k = 1) { this.u.uCheer.value = Math.max(this.u.uCheer.value, Math.min(1.4, k * 1.3)); }
  update(dt) { this.u.uT.value += dt; const c = this.u.uCheer; if (c.value > 0) c.value = Math.max(0, c.value - dt * (c.value > 0.6 ? 0.28 : 0.45)); }
  dispose() { this.scene.remove(this.root); for (const m of this.sets) { m.geometry.dispose(); m.dispose(); } this.mat.dispose(); }
}
