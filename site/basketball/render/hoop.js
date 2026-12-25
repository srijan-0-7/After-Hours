// Backboard, rim, support tower and the rope net drawn from physics/net.js node positions.
import { HOOP, HOOPS, COLORS } from '../core/config.js';
import { lin } from './textures.js';
import { Builder } from './arena.js';
const THREE = globalThis.THREE;
const ROPE = 0.0125;

/** A net at rest, same layout idea as NetSim. Used until the first updateNet() call. */
export function restNet(hoop) {
  const h = HOOPS[hoop], N = 12, R = 8, nodes = new Float32Array(N * R * 3), links = [];
  for (let r = 0; r < R; r++) for (let i = 0; i < N; i++) { const t = r / (R - 1), a = (i + (r & 1) * 0.5) / N * Math.PI * 2, q = (HOOP.RC - 0.004) * (1 - 0.42 * Math.pow(t, 0.75)), k = (r * N + i) * 3; nodes[k] = h.x + Math.cos(a) * q; nodes[k + 1] = h.y - 0.012 - t * HOOP.NET_H; nodes[k + 2] = h.z + Math.sin(a) * q; if (r) { const up = (r - 1) * N; links.push(up + i, r * N + i, up + (r & 1 ? (i + 1) % N : (i + N - 1) % N), r * N + i); } }
  return { nodes, links: new Uint16Array(links) };
}

export class Hoops {
  constructor(scene, tiles) {
    this.scene = scene; this.steel = new THREE.MeshLambertMaterial({ vertexColors: true, map: tiles.metal }); this.padMat = new THREE.MeshLambertMaterial({ vertexColors: true, map: tiles.pad });
    this.rimMat = new THREE.MeshStandardMaterial({ color: lin(COLORS.rim, 1.25), roughness: 0.42, metalness: 0.15, emissive: lin(COLORS.rim, 0.3) });
    this.glassMat = new THREE.MeshStandardMaterial({ color: lin(0xa9c9d2), roughness: 0.08, metalness: 0, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide });
    this.netMat = new THREE.MeshLambertMaterial({ color: lin(0xf2efe4), emissive: lin(0xf2efe4, 0.10) }); this.ropeGeo = new THREE.BoxGeometry(1, 1, 1);
    this.glassGeo = new THREE.BoxGeometry(HOOP.BOARD_W - 0.08, HOOP.BOARD_H - 0.08, 0.018); this.rimGeo = new THREE.TorusGeometry(HOOP.RC, HOOP.TUBE, 10, 48).rotateX(Math.PI / 2);
    const tower = this.buildTower(), board = this.buildBoard(), pads = this.buildPads(), bracket = this.buildBracket();
    this.h = HOOPS.map((hp) => {
      const g = new THREE.Group(); g.position.set(hp.x, 0, hp.z); g.rotation.y = hp.face > 0 ? 0 : Math.PI;
      const mk = (geo, mat, parent) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
      mk(tower, this.steel, g); mk(pads.base, this.padMat, g);
      const b = new THREE.Group(); b.position.set(0, 3.2, -0.45); g.add(b);                 // board flexes about its mount
      const inner = new THREE.Group(); inner.position.set(0, -3.2, 0.45); b.add(inner); mk(board, this.steel, inner); mk(pads.board, this.padMat, inner);
      const gl = mk(this.glassGeo, this.glassMat, inner); gl.position.set(0, HOOP.BOARD_Y0 + HOOP.BOARD_H / 2, -(HOOP.BOARD_FROM_END * 0 + (HOOP.FROM_END - HOOP.BOARD_FROM_END)) - HOOP.BOARD_T / 2); gl.castShadow = false; gl.renderOrder = 5;
      const rp = new THREE.Group(); rp.position.set(0, HOOP.Y, -0.36); inner.add(rp);        // rim flexes about its hinge
      const ri = new THREE.Group(); ri.position.set(0, -HOOP.Y, 0.36); rp.add(ri); mk(bracket, this.rimMat, ri); const rim = mk(this.rimGeo, this.rimMat, ri); rim.position.y = HOOP.Y;
      scene.add(g); return { g, b, rp, net: null, links: 0, a: 0, v: 0, ba: 0, bv: 0 };
    });
    this.updateNet(0, restNet(0)); this.updateNet(1, restNet(1));
  }
  /* local space: rim centre above the origin, board towards -z */
  buildBoard() {
    const b = new Builder(0.004), F = -(HOOP.FROM_END - HOOP.BOARD_FROM_END), K = F - HOOP.BOARD_T, w = HOOP.BOARD_W / 2, y0 = HOOP.BOARD_Y0, y1 = y0 + HOOP.BOARD_H, W = 0xf4f3ea, t = 0.05, wh = { shade: () => 1.55 };
    b.box(-w, y0, K, w, y0 + t, F, W, wh); b.box(-w, y1 - t, K, w, y1, F, W, wh); b.box(-w, y0 + t, K, -w + t, y1 - t, F, W, wh); b.box(w - t, y0 + t, K, w, y1 - t, F, W, wh);
    const iw = 0.295, i0 = HOOP.Y, i1 = HOOP.Y + 0.45, q0 = F - 0.022, q1 = F - 0.002; // inner square: 0.59 x 0.45
    b.box(-iw, i0, q0, iw, i0 + t, q1, W, wh); b.box(-iw, i1 - t, q0, iw, i1, q1, W, wh); b.box(-iw, i0 + t, q0, -iw + t, i1 - t, q1, W, wh); b.box(iw - t, i0 + t, q0, iw, i1 - t, q1, W, wh);
    const G = 0xb9bdbc; b.box(-0.28, 2.96, K - 0.09, 0.28, 3.3, K, G); b.box(-0.8, 3.06, K - 0.05, 0.8, 3.12, K, G); b.box(-0.05, 3.3, K - 0.06, 0.05, 3.72, K, G);
    return b.build();
  }
  buildPads() {
    const F = -(HOOP.FROM_END - HOOP.BOARD_FROM_END), K = F - HOOP.BOARD_T, w = HOOP.BOARD_W / 2, y0 = HOOP.BOARD_Y0, P = 0x24528f, b = new Builder(0.5);
    b.box(-w - 0.02, y0 - 0.02, K - 0.012, w + 0.02, y0 + 0.035, F + 0.004, P); for (const s of [-1, 1]) b.box(s * (w - 0.025), y0 + 0.035, K - 0.012, s * (w + 0.02), y0 + 0.36, F + 0.004, P);
    const base = new Builder(0.5), z1 = -HOOP.FROM_END - HOOP.POST_Z, z0 = z1 - HOOP.POST_D, h = HOOP.POST_HW, H = HOOP.POST_H;
    base.box(-h, 0.07, z0, h, 1.05, z1, 0x24508a, { ao: 0.5 }); base.box(-h + 0.012, 1.05, z0, h - 0.012, 1.09, z1 - 0.012, 0x142c4c); base.box(-h, 1.09, z0 + 0.3, h, H, z1, 0x2a5a9a, { ao: 0.85 });
    base.box(-0.17, H, z1 - 0.62, 0.17, 2.86, z1 - 0.22, 0x2d5f9f); return { board: b.build(), base: base.build() };
  }
  buildTower() {
    const b = new Builder(0.05), W = 0xe6e6df, G = 0x9ba1a3, z1 = -HOOP.FROM_END - HOOP.POST_Z, z0 = z1 - HOOP.POST_D, h = HOOP.POST_HW, zb = -0.375 - HOOP.BOARD_T - 0.09;
    b.box(-h - 0.05, 0.02, z0 - 0.35, h + 0.05, 0.09, z1, 0x3a4249); for (const x of [-h + 0.05, h - 0.15]) for (const z of [z0 - 0.3, z1 - 0.2]) b.box(x, 0, z, x + 0.1, 0.05, z + 0.12, 0x15181b);
    b.box(-0.12, 2.0, z1 - 0.54, 0.12, 3.62, z1 - 0.3, W);                                    // mast
    b.box(-0.35, 0.09, z0 - 0.3, 0.35, 0.75, z0, 0x4f585f, { ao: 0.6 });                        // counterweight
    const m = z1 - 0.36; b.beam([0, 3.02, m], [0, 3.12, zb], 0.2, 0.22, W); b.beam([0, 2.5, m], [0, 3.0, zb - 0.5], 0.1, 0.1, G);
    const lat = (a, c, n, s) => { for (let i = 0; i <= n; i++) { const t = i / n, x = a[0] + (c[0] - a[0]) * t, y = a[1] + (c[1] - a[1]) * t, z = a[2] + (c[2] - a[2]) * t, e = s / 2; b.box(x - e, y - e, z - e, x + e, y + e, z + e, i % 2 ? W : 0xcfcfc7); } }; // voxel-stepped struts
    lat([-0.08, 3.5, m], [-0.74, 3.84, zb], 34, 0.09); lat([0.08, 3.5, m], [0.74, 3.84, zb], 34, 0.09);
    b.box(-0.74, 3.8, zb - 0.02, 0.74, 3.87, zb + 0.05, W); return b.build();
  }
  buildBracket() {
    const b = new Builder(1), F = -(HOOP.FROM_END - HOOP.BOARD_FROM_END), y = HOOP.Y, W = 0xffffff; // tinted by rimMat
    b.box(-0.09, y - 0.13, F, 0.09, y + 0.035, F + 0.022, W); b.box(-0.055, y - 0.012, F + 0.02, 0.055, y + 0.014, -HOOP.RC + 0.006, W);
    b.beam([0, y - 0.11, F + 0.02], [0, y - 0.015, -HOOP.RC - 0.012], 0.075, 0.02, W);
    for (let k = 0; k < 5; k++) b.box(-0.028, y - 0.085 + k * 0.014, F + 0.035, 0.028, y - 0.078 + k * 0.014, F + 0.085, W); // spring coil
    for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, x = Math.cos(a) * HOOP.RC, z = Math.sin(a) * HOOP.RC; b.box(x - 0.005, y - 0.021, z - 0.005, x + 0.005, y - 0.006, z + 0.005, W); }
    return b.build();
  }
  updateNet(i, sim) {
    const h = this.h[i], L = sim.links, N = sim.nodes, n = L.length >> 1;
    if (h.links !== n) { if (h.net) { this.scene.remove(h.net); h.net.dispose(); } h.net = new THREE.InstancedMesh(this.ropeGeo, this.netMat, n); h.net.instanceMatrix.setUsage(THREE.DynamicDrawUsage); h.net.frustumCulled = false; h.net.castShadow = true; h.net.name = 'net'; h.links = n; this.scene.add(h.net); }
    const m = h.net.instanceMatrix.array;
    for (let k = 0; k < n; k++) {
      const a = L[k * 2] * 3, b = L[k * 2 + 1] * 3, o = k * 16; let zx = N[b] - N[a], zy = N[b + 1] - N[a + 1], zz = N[b + 2] - N[a + 2]; const len = Math.hypot(zx, zy, zz) || 1e-5; zx /= len; zy /= len; zz /= len;
      let xx, xy, xz; if (Math.abs(zy) > 0.98) { xx = 0; xy = zz; xz = -zy; } else { xx = zz; xy = 0; xz = -zx; } const q = Math.hypot(xx, xy, xz) || 1; xx /= q; xy /= q; xz /= q;
      const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx, e = len + ROPE * 0.6;
      m[o] = xx * ROPE; m[o + 1] = xy * ROPE; m[o + 2] = xz * ROPE; m[o + 3] = 0; m[o + 4] = yx * ROPE; m[o + 5] = yy * ROPE; m[o + 6] = yz * ROPE; m[o + 7] = 0; m[o + 8] = zx * e; m[o + 9] = zy * e; m[o + 10] = zz * e; m[o + 11] = 0;
      m[o + 12] = (N[a] + N[b]) / 2; m[o + 13] = (N[a + 1] + N[b + 1]) / 2; m[o + 14] = (N[a + 2] + N[b + 2]) / 2; m[o + 15] = 1;
    }
    h.net.instanceMatrix.needsUpdate = true;
  }
  shake(i, amount) { const h = this.h[i]; if (!h) return; const k = Math.max(0, Math.min(2, amount)); h.v += 3.4 * k; h.bv += 0.55 * k; }
  update(dt) {
    dt = Math.min(dt, 0.05);
    for (const h of this.h) {
      if (h.a === 0 && h.v === 0 && h.ba === 0 && h.bv === 0) continue;
      for (let s = 0; s < 4; s++) { const d = dt / 4; h.v += (-1700 * h.a - 11 * h.v) * d; h.a += h.v * d; h.bv += (-900 * h.ba - 7 * h.bv) * d; h.ba += h.bv * d; }
      if (Math.abs(h.a) + Math.abs(h.v) * 0.02 + Math.abs(h.ba) + Math.abs(h.bv) * 0.02 < 2e-5) h.a = h.v = h.ba = h.bv = 0;
      h.rp.rotation.x = h.a; h.b.rotation.x = h.ba; h.net.position.y = -(h.a + h.ba) * 0.36;
    }
  }
}
