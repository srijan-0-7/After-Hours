// GPU-animated voxel spectators: one InstancedMesh for the stands, one for the students near the benches.
import { lin, rng } from './textures.js';
const THREE = globalThis.THREE;
const SKIN = [0xc09070, 0xa0745a, 0x835a44, 0xd0a488, 0xb08262, 0x6b4836], HAIR = [0x1c1512, 0x2a1c14, 0x3a2618, 0x120f10, 0x4a2f1a, 0x7a5528];
const SHIRT = [0x2f6da8, 0x1d3c72, 0xa93a34, 0x3f7d4c, 0xb98f3a, 0xe4e0d2, 0x4a4f58, 0x2f9a9a, 0x7a3f6d, 0xa85a34, 0x20242c, 0x6b8f4a], PANTS = [0x2a3550, 0x1e222b, 0x4b4038, 0x5b6470, 0x32425f], XMAS = [0xb3261f, 0x1f6b35, 0xc23028, 0x2a7a40, 0xe6e0d0, 0x8e1c1a];

/* aPart: 0 skin 1 shirt 2 pants 3 hair 4 dark 5 hat 6 hat trim ; aArm: shoulder side */
function figure(standing) {
  const p = [], n = [], a = [], ix = [];
  const box = (x0, y0, z0, x1, y1, z1, part, arm = 0) => {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), k = p.length / 3;
    p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array); for (let i = 0; i < 24; i++) a.push(part, arm); for (const i of g.index.array) ix.push(i + k); g.dispose();
  };
  const y = standing ? 0.78 : 0;
  if (standing) { box(-0.19, 0.08, -0.1, -0.01, 0.78, 0.1, 2); box(0.01, 0.08, -0.1, 0.19, 0.78, 0.1, 2); box(-0.19, 0, -0.1, -0.01, 0.09, 0.16, 4); box(0.01, 0, -0.1, 0.19, 0.09, 0.16, 4); } else {
    for (const s of [-1, 1]) { box(s * 0.11 - 0.095, 0, -0.1, s * 0.11 + 0.095, 0.17, 0.42, 2); box(s * 0.11 - 0.09, -0.36, 0.25, s * 0.11 + 0.09, 0.02, 0.42, 2); box(s * 0.11 - 0.095, -0.43, 0.23, s * 0.11 + 0.095, -0.34, 0.5, 4); }
  }
  box(-0.22, y, -0.13, 0.22, y + 0.56, 0.13, 1); box(-0.17, y + 0.58, -0.17, 0.17, y + 0.92, 0.17, 0);
  box(-0.185, y + 0.82, -0.185, 0.185, y + 0.97, 0.185, 3); box(-0.185, y + 0.62, -0.185, 0.185, y + 0.84, -0.09, 3); box(-0.185, y + 0.74, -0.1, -0.165, y + 0.84, 0.06, 3); box(0.165, y + 0.74, -0.1, 0.185, y + 0.84, 0.06, 3);
  for (const s of [-1, 1]) { box(s * 0.08 - 0.028, y + 0.72, 0.165, s * 0.08 + 0.028, y + 0.765, 0.176, 4); box(s * 0.295 - 0.07, y + 0.3, -0.08, s * 0.295 + 0.07, y + 0.54, 0.08, 1, s); box(s * 0.295 - 0.065, y + 0.02, -0.075, s * 0.295 + 0.065, y + 0.3, 0.075, 0, s); }
  box(-0.05, y + 0.635, 0.165, 0.05, y + 0.655, 0.174, 4);
  box(-0.2, y + 0.84, -0.2, 0.2, y + 0.93, 0.2, 6); box(-0.185, y + 0.93, -0.185, 0.185, y + 1.03, 0.185, 5); box(-0.1, y + 1.03, -0.1, 0.1, y + 1.1, 0.1, 5); box(-0.045, y + 1.1, -0.045, 0.045, y + 1.18, 0.045, 6);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aPart', new THREE.Float32BufferAttribute(a, 2)); g.setIndex(ix); return g;
}

export class Crowd {
  constructor(scene, seats, q) {
    this.scene = scene; this.u = { uT: { value: 0 }, uCheer: { value: 0 }, uXmas: { value: 0 } }; this.level = 0.35; this.level0 = 0;
    this.mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec2 aPart; attribute vec3 iShirt,iSkin,iHair,iPants,iHat; attribute vec4 iRnd; uniform float uT,uCheer,uXmas; varying vec3 vCr;`)
        .replace('#include <begin_vertex>', `vec3 transformed = position; float pt = aPart.x; float hatOn = uXmas*step(iRnd.z,.72);
          vCr = pt<.5?iSkin: pt<1.5?mix(iShirt,iHat,uXmas*step(.3,iRnd.w)): pt<2.5?iPants: pt<3.5?iHair: pt<4.5?vec3(.018): pt<5.5?iHat: vec3(.8,.78,.7);
          vCr *= .62 + .38*smoothstep(-.45,.75,position.y);
          if (pt>4.5) transformed = mix(vec3(0.,.4,0.), transformed, hatOn);
          float ex = clamp(uCheer*1.5 - iRnd.y*.5, 0., 1.); float ph = iRnd.x*6.283; float beat = uT*(7.+iRnd.y*3.)+ph;
          if (abs(aPart.y)>.5) { float an = -ex*(2.5+.35*sin(beat*1.3)) - (1.-ex)*(.55+.1*sin(uT*.9+ph)); vec3 sh = vec3(0., SHOULDER, 0.); vec3 q = transformed - sh; float c=cos(an), s2=sin(an); transformed = sh + vec3(q.x + aPart.y*ex*.05, c*q.y - s2*q.z, s2*q.y + c*q.z); }
          transformed.y += abs(sin(beat))*.24*ex*step(-.3, position.y) + sin(uT*1.6+ph)*.007;
          transformed.x += sin(uT*.7+ph*2.)*.02*max(position.y,0.);`.replace('SHOULDER', '(iRnd.w>1.5 ? 1.3 : .52)'));
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCr;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb *= vCr;');
    };
    const r = rng(2025), order = seats.slice(); for (let i = order.length - 1; i > 0; i--) { const j = (r() * (i + 1)) | 0;[order[i], order[j]] = [order[j], order[i]]; }
    this.stand = this.make(figure(false), order, r, 0); this.stand.name = 'crowd'; scene.add(this.stand);
    const P = [], h = Math.PI / 2; for (const s of [-1, 1]) for (const z of [3, 4.3, 6.9, 8.2, -3.7, -7.4]) if (s > 0 || r() < 0.7) P.push([s * 12.02, 0.47, z + r() * 0.4, -s * h]); this.bench = this.make(figure(false), P, r, 0); scene.add(this.bench);
    const S = [[-12.0, 0, -9.6, 1.9], [11.9, 0, -9.3, -1.6], [12.0, 0, -10.1, -2.2], [-10.2, 0, -19.6, 0.4], [-9.6, 0, -20.3, 1.2], [10.1, 0, 20.4, 3.4], [-11.9, 0, 10.2, 1.4], [12, 0, 9.9, -1.7]]; this.upright = this.make(figure(true), S, r, 2); scene.add(this.upright);
    this.setQuality(q);
  }
  make(g, P, r, kind) {
    const n = P.length, m = new THREE.InstancedMesh(g, this.mat, n), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), S = new THREE.Vector3(), V = new THREE.Vector3(), c = new THREE.Color();
    const at = {}; for (const k of ['iShirt', 'iSkin', 'iHair', 'iPants', 'iHat']) at[k] = new Float32Array(n * 3); const rnd = new Float32Array(n * 4), pick = (a) => a[(r() * a.length) | 0];
    P.forEach((p, i) => { const s = 0.92 + r() * 0.14; m.setMatrixAt(i, M.compose(V.set(p[0], p[1], p[2]), Q.setFromAxisAngle(Y, p[3] + (r() - 0.5) * 0.35), S.set(s, s, s))); lin(pick(SHIRT), 0.55 + r() * 0.3, c).toArray(at.iShirt, i * 3); lin(pick(SKIN), 0.85, c).toArray(at.iSkin, i * 3); lin(pick(HAIR), 1, c).toArray(at.iHair, i * 3); lin(pick(PANTS), 1, c).toArray(at.iPants, i * 3); lin(pick(XMAS), 0.8, c).toArray(at.iHat, i * 3); rnd.set([r(), r(), r(), kind ? 2 : r()], i * 4); });
    for (const k in at) g.setAttribute(k, new THREE.InstancedBufferAttribute(at[k], 3)); g.setAttribute('iRnd', new THREE.InstancedBufferAttribute(rnd, 4)); m.frustumCulled = false; m.receiveShadow = false; m.castShadow = kind > 0; return m;
  }
  setQuality(q) { this.max = q.crowd; this.set(this.level); }
  set(v) { this.level = Math.max(0, Math.min(1, v)); this.stand.count = Math.min(this.stand.instanceMatrix.count, Math.round(this.max * this.level)); this.stand.visible = this.stand.count > 0; this.bench.visible = this.upright.visible = this.level > 0.02; }
  cheer(k) { this.u.uCheer.value = Math.max(this.u.uCheer.value, Math.min(1.4, k * 1.2)); }
  /** Follow the stand lighting so spectators never glow in a dark hall. */
  setTint(c) { this.mat.color.setRGB(1, 1, 1).lerp(c, 0.7); }
  setXmas(on) { this.u.uXmas.value = on ? 1 : 0; }
  update(dt) { this.u.uT.value += dt; const c = this.u.uCheer; if (c.value > 0) c.value = Math.max(0, c.value - dt * (c.value > 0.6 ? 0.28 : 0.45)); }
  dispose() { for (const m of [this.stand, this.bench, this.upright]) m.dispose(); }
}
