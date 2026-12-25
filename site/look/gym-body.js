// The player's own figure (look/wear.js) with elbows, knees and a neck, for the exercises. Its boxes are sorted onto fifteen joints;
// arms and legs reach for whatever the machine puts in their way.
const THREE = globalThis.THREE, V = () => new THREE.Vector3(), HIP = 0.76, ARM = 0.295, FORE = 0.27, THIGH = 0.375, SHIN = 0.31, SOLE = 0.075;
const B = { pelvis: 0, torso: 1, head: 2, arm: 3, fore: 5, thigh: 7, shin: 9, foot: 11, n: 13 };   // arm to foot: left first, then right

/** Cuts the parts of a figure into one mesh per joint, each hung so that its joint is at its origin. */
export function jointed(fig) {
  const U = fig.userData, out = Array.from({ length: B.n }, () => []), w = Math.abs(U.legR.position.x), sx = Math.abs(U.arm.position.x);
  const take = (mesh, ox, oy, pick) => { const g = mesh.geometry, p = g.attributes.position.array, n = p.length / 72; for (let i = 0; i < n; i++) { let lo = 1e9, hi = -1e9; for (let k = 0; k < 24; k++) { const y = p[(i * 24 + k) * 3 + 1] + oy; if (y < lo) lo = y; if (y > hi) hi = y; } const [b, x, y] = pick((lo + hi) / 2, lo, hi); out[b].push([g, i * 24, ox - x, oy - y]); } };
  fig.children.forEach((m) => { if (m.isMesh && m !== U.arm && m !== U.armL) take(m, 0, 0, (c, lo) => (lo > 1.435 || c > 1.5 ? [B.head, 0, 1.43] : c < 0.775 && lo < 0.7 ? [B.pelvis, 0, HIP] : [B.torso, 0, HIP + 0.04])); });
  [[U.armL, 0], [U.arm, 1]].forEach(([m, i]) => take(m, 0, 0, (c) => (c > -0.27 ? [B.arm + i, 0, 0] : [B.fore + i, 0, -ARM]))); [[U.legL, 0], [U.legR, 1]].forEach(([m, i]) => take(m, 0, 0, (c) => (c > -0.3 ? [B.thigh + i, 0, 0] : c > -0.63 ? [B.shin + i, 0, -THIGH] : [B.foot + i, 0, -THIGH - SHIN])));
  const mat = U.arm.material, ix = [0, 1, 2, 0, 2, 3], parts = out.map((list) => { const n = list.length * 24, g = new THREE.BufferGeometry(), a = {}; for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3]]) { const t = a[k] = new Float32Array(n * s); list.forEach(([src, at, ox, oy], i) => { t.set(src.attributes[k].array.subarray(at * s, (at + 24) * s), i * 24 * s); if (s === 3 && k === 'position') for (let q = 0; q < 24; q++) { t[(i * 24 + q) * 3] += ox; t[(i * 24 + q) * 3 + 1] += oy; } }); g.setAttribute(k, new THREE.BufferAttribute(t, s)); }
    const I = []; for (let q = 0; q < n; q += 4) for (const v of ix) I.push(q + v); g.setIndex(I); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.frustumCulled = false; return m; });
  return { parts, hipX: w, shX: sx, free() { for (const m of parts) m.geometry.dispose(); U.free(); } };
}

/** Joints of one figure. All places are in the machine's own space; frame puts them on the campus. */
export class Rig {
  constructor(body, frame) { this.body = body; this.f = frame; for (const k of ['up', 'front', 'side', 'back', 'hip', 'waist', 'neck', 'a', 'b', 'c', 'x', 'y', 'z', 'q', 'pole', 'end', 'knee', 'eye']) this[k] = V(); this.sh = [V(), V()]; this.hp = [V(), V()]; }
  set(i, o, X, Y, Z) { const m = this.body.parts[i].matrix, e = m.elements; e[0] = X.x; e[1] = X.y; e[2] = X.z; e[3] = 0; e[4] = Y.x; e[5] = Y.y; e[6] = Y.z; e[7] = 0; e[8] = Z.x; e[9] = Z.y; e[10] = Z.z; e[11] = 0; e[12] = o.x; e[13] = o.y; e[14] = o.z; e[15] = 1; m.premultiply(this.f); this.body.parts[i].matrixWorldNeedsUpdate = true; }
  /** Hips at h; the back runs along u, the chest looks along f, the head nods by nod towards the front. */
  trunk(hx, hy, hz, ux, uy, uz, fx, fy, fz, nod = 0) {
    const { up, front, side, back, hip, waist, neck } = this; hip.set(hx, hy, hz); up.set(ux, uy, uz).normalize(); front.set(fx, fy, fz); front.addScaledVector(up, -front.dot(up)).normalize(); back.copy(front).negate(); side.crossVectors(up, back); this.set(B.pelvis, hip, side, up, back);
    waist.copy(hip).addScaledVector(up, 0.04); this.set(B.torso, waist, side, up, back); neck.copy(hip).addScaledVector(up, 1.43 - HIP); const s = Math.sin(nod), k = Math.cos(nod); this.x.copy(up).multiplyScalar(k).addScaledVector(front, s); this.y.copy(back).multiplyScalar(k).addScaledVector(up, s); this.set(B.head, neck, side, this.x, this.y); this.eye.copy(neck).addScaledVector(this.x, 0.17).addScaledVector(this.y, -0.05);
    for (let i = 0; i < 2; i++) { this.sh[i].copy(hip).addScaledVector(up, 1.38 - HIP).addScaledVector(side, (i ? 1 : -1) * this.body.shX); this.hp[i].copy(hip).addScaledVector(side, (i ? 1 : -1) * this.body.hipX); }
  }
  bone(i, from, to, hint) { const { x, y, z } = this; y.subVectors(from, to).normalize(); x.crossVectors(y, hint).normalize(); z.crossVectors(x, y); this.set(i, from, x, y, z); }
  /** Two joined bones from a towards t, the joint pushed to the side of the pole. */
  reach(a, t, l1, l2) { const { b, q, pole, knee, end } = this; b.subVectors(t, a); const D = b.length() || 1; b.multiplyScalar(1 / D); const d = Math.max(Math.min(D, (l1 + l2) * 0.998), Math.abs(l1 - l2) + 0.03), k = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - k * k)); q.copy(pole).addScaledVector(b, -pole.dot(b)).normalize(); knee.copy(a).addScaledVector(b, k).addScaledVector(q, h); end.copy(a).addScaledVector(b, d); return this; }
  arm(i, x, y, z, px, py, pz) { this.a.set(x, y, z); this.pole.set(px, py, pz).normalize(); this.reach(this.sh[i], this.a, ARM, FORE); this.c.copy(this.q); this.bone(B.arm + i, this.sh[i], this.knee, this.c); this.bone(B.fore + i, this.knee, this.end, this.c); }
  /** The sole of foot i at x, y, z with the toes turned down by toe. */
  leg(i, x, y, z, px, py, pz, toe = 0) { const c = Math.cos(toe), s = Math.sin(toe); this.a.set(x, y + SOLE * c, z); this.pole.set(px, py, pz).normalize(); this.reach(this.hp[i], this.a, THIGH, SHIN); this.c.copy(this.q).negate(); this.bone(B.thigh + i, this.hp[i], this.knee, this.c); this.bone(B.shin + i, this.knee, this.end, this.c); this.x.copy(this.side); this.y.set(0, c, -s); this.z.crossVectors(this.x, this.y); this.set(B.foot + i, this.end, this.x, this.y, this.z); }
}
export const HEAD = B.head;
