// Everything placed around the hall: benches, bags, bottles, bikes, banners, signage, scoreboards, racks, floor markers, shot guide, Christmas set.
import { BALL } from '../core/config.js';
import { voxelBall } from './balls.js';
import { lin, rng, canvas, toTexture, drawScoreboard, makeBannerAtlas, makeSign } from './textures.js';
import { Builder, HALL } from './arena.js';
const THREE = globalThis.THREE;
const MAXR = 8, MAXG = 220, MAXM = 24, ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

export class Props {
  constructor(scene, tiles) {
    this.scene = scene; this.tiles = tiles; this.group = new THREE.Group(); scene.add(this.group); this.tex = []; this.t = 0;
    this.lam = new THREE.MeshLambertMaterial({ vertexColors: true, map: tiles.metal }); this.wood = new THREE.MeshLambertMaterial({ vertexColors: true, map: tiles.wood });
    this.furniture(); this.signs(); this.scoreboards(); this.makeRacks(); this.makeMarkers(); this.makeGhost();
  }
  add(geo, mat, shadow = true, parent = this.group) { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = shadow; parent.add(m); return m; }

  furniture() {
    const w = new Builder(0.8), b = new Builder(1.2), r = rng(17);
    for (const s of [-1, 1]) for (const z of [2.2, 6.1, -4.9, -8.8]) {
      const x = s * 12.02; for (const o of [-0.135, 0.135]) w.box(x + o - 0.12, 0.4, z, x + o + 0.12, 0.47, z + 2.9, 0xb9824a, { ao: 0.7 });
      for (const e of [0.25, 1.45, 2.6]) { b.box(x - 0.2, 0, z + e, x - 0.14, 0.4, z + e + 0.07, 0x3a4046); b.box(x + 0.14, 0, z + e, x + 0.2, 0.4, z + e + 0.07, 0x3a4046); b.box(x - 0.2, 0.33, z + e, x + 0.2, 0.4, z + e + 0.07, 0x3a4046); }
    }
    const bag = (x, z, c, l = 0.6) => { b.box(x - 0.17, 0, z, x + 0.17, 0.3, z + l, c, { ao: 0.6 }); b.box(x - 0.14, 0.3, z + 0.03, x + 0.14, 0.34, z + l - 0.03, c); b.box(x - 0.175, 0.02, z + 0.14, x + 0.175, 0.345, z + 0.18, 0xe4e0d2); b.box(x - 0.175, 0.02, z + l - 0.18, x + 0.175, 0.345, z + l - 0.14, 0xe4e0d2); b.box(x - 0.03, 0.34, z + 0.14, x + 0.03, 0.44, z + 0.17, 0x20242a); b.box(x - 0.03, 0.34, z + l - 0.17, x + 0.03, 0.44, z + l - 0.14, 0x20242a); b.box(x - 0.03, 0.42, z + 0.14, x + 0.03, 0.45, z + l - 0.14, 0x20242a); };
    const bottle = (x, y, z, c) => { b.box(x - 0.035, y, z - 0.035, x + 0.035, y + 0.19, z + 0.035, c, { ao: 0.8 }); b.box(x - 0.022, y + 0.19, z - 0.022, x + 0.022, y + 0.235, z + 0.022, 0xf0f0ea); };
    const BC = [0x1f3f78, 0xb0362f, 0x2b2f36, 0x2f6b48, 0xd59a2c], WC = [0x58b4e0, 0xe4e4e0, 0x3f8fd0, 0xe07a30];
    for (const s of [-1, 1]) for (const z of [2.2, 6.1, -4.9, -8.8]) { bag(s * 11.62, z + 0.3 + r(), BC[(r() * 5) | 0]); if (r() < 0.6) bag(s * 11.66, z + 1.9, BC[(r() * 5) | 0], 0.45); for (let i = 0; i < 3; i++) bottle(s * 11.75, 0, z + r() * 2.9, WC[(r() * 4) | 0]); bottle(s * 12.1, 0.47, z + 0.2 + r() * 0.4, WC[(r() * 4) | 0]); if (r() < 0.7) b.box(s * 12.02 - 0.2, 0.465, z + 2.2, s * 12.02 + 0.2, 0.485, z + 2.6, 0xe9e5d8); }
    // bicycles leaning by the entrances
    const bike = (x, z, s, c) => {
      const T = (u, y) => [x + u, y, z + s * (y - 0.35) * 0.16]; const ring = (u) => { for (let i = 0; i < 14; i++) { const p = i / 14 * 6.2832, q = (i + 1) / 14 * 6.2832; b.beam(T(u + Math.cos(p) * 0.33, 0.35 + Math.sin(p) * 0.33), T(u + Math.cos(q) * 0.33, 0.35 + Math.sin(q) * 0.33), 0.04, 0.045, 0x1a1c1f); } for (let i = 0; i < 4; i++) { const p = i * 0.785; b.beam(T(u - Math.cos(p) * 0.32, 0.35 - Math.sin(p) * 0.32), T(u + Math.cos(p) * 0.32, 0.35 + Math.sin(p) * 0.32), 0.01, 0.01, 0xb8bcc0); } };
      ring(-0.52); ring(0.52); const L = (p, q, w = 0.04) => b.beam(T(...p), T(...q), w, w, c); L([-0.52, 0.35], [-0.05, 0.33]); L([-0.52, 0.35], [-0.18, 0.82]); L([-0.05, 0.33], [-0.18, 0.88]); L([-0.05, 0.33], [0.34, 0.8]); L([-0.18, 0.8], [0.34, 0.84]); L([0.52, 0.35], [0.33, 0.98]);
      const S = T(-0.2, 0.92); b.box(S[0] - 0.13, S[1], S[2] - 0.06, S[0] + 0.11, S[1] + 0.05, S[2] + 0.06, 0x17181a); const H = T(0.32, 1.0); b.box(H[0] - 0.02, H[1], H[2] - 0.26, H[0] + 0.03, H[1] + 0.035, H[2] + 0.26, 0x2a2c2f);
    };
    for (const [x, z, s, c] of [[13.1, -24.35, -1, 0x2f6fb0], [14.7, -24.35, -1, 0xb23a30], [16.3, -24.35, -1, 0x2f7a55], [-13.3, -24.35, -1, 0xd59a2c], [-14.9, -24.35, -1, 0x3a3f48], [13.4, 24.35, 1, 0x8f3a6a], [-13.4, 24.35, 1, 0x2f6fb0], [-15.2, 24.35, 1, 0xb23a30]]) bike(x, z, s, c);
    this.add(w.build(), this.wood); this.add(b.build(), this.lam);
  }

  signs() {
    // hanging banners: one merged mesh from a 4-design atlas
    const atlas = makeBannerAtlas(); this.tex.push(atlas); this.bannerMat = new THREE.MeshLambertMaterial({ map: atlas, alphaTest: 0.5, side: THREE.DoubleSide });
    const p = [], u = [], n = [], ix = []; const ban = (x, y, z, w, h, rot, d) => { const c = Math.cos(rot) * w / 2, s = -Math.sin(rot) * w / 2, k = p.length / 3; p.push(x - c, y - h, z - s, x + c, y - h, z + s, x + c, y, z + s, x - c, y, z - s); for (let i = 0; i < 4; i++) n.push(Math.sin(rot), 0, Math.cos(rot)); const a = d / 4 + 0.001, b = (d + 1) / 4 - 0.001; u.push(a, 0, b, 0, b, 1, a, 1); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    for (const s of [-1, 1]) for (let i = 0; i < 7; i++) ban(s * 20.98, 9.4, -18.75 + i * 6.25, 1.15, 2.5, -s * Math.PI / 2, (i + (s > 0 ? 1 : 0)) % 4);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) ban(s * 10, 10.9, -12.5 + i * 8.4, 1.0, 1.9, 0, (i + (s > 0 ? 2 : 0)) % 4);
    for (const x of [-13.08, -4.36, 4.36, 13.08]) { ban(x, 7.1, 24.3, 1.3, 2.7, Math.PI, Math.abs(x) > 5 ? 1 : 0); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); this.add(g, this.bannerMat, false).name = 'banners';
    this.sign('NIT AGARTALA', { fg: '#e9e7da', px: 8, pad: 0 }, 0.66, [0, 8.12, -24.82], 0); this.sign('INDOOR ARENA', { fg: '#e4ae3a', px: 8, pad: 0 }, 0.4, [0, 7.3, -24.97], 0);
    this.sign('NIT AGARTALA  -  INDOOR ARENA', { fg: '#e9e7da', px: 6, pad: 0 }, 0.62, [0, 8.3, 24.38], Math.PI);
    for (const s of [-1, 1]) for (const x of [-10.75, 10.75]) this.sign('EXIT', { bg: '#0e3b22', fg: '#7dffa8', px: 5, pad: 8 }, 0.34, [x, 2.98 + 0.2, s * 24.78], s < 0 ? 0 : Math.PI, true);
  }
  sign(text, o, h, pos, ry, glow = false, parent = this.group) {
    const t = makeSign(text, o); this.tex.push(t); const m = new THREE.Mesh(new THREE.PlaneGeometry(h * t.userData.aspect, h), glow ? new THREE.MeshBasicMaterial({ map: t }) : new THREE.MeshLambertMaterial({ map: t, transparent: !o.bg, alphaTest: o.bg ? 0 : 0.4, emissive: lin(0x3a362c) })); m.position.set(...pos); m.rotation.y = ry; parent.add(m); return m;
  }

  scoreboards() {
    this.sbC = canvas(1024, 480); this.sbG = this.sbC.getContext('2d'); this.sbT = toTexture(this.sbC, { pixel: false }); this.tex.push(this.sbT); this.sbKey = '';
    this.sbMat = new THREE.MeshBasicMaterial({ map: this.sbT, color: lin(0xffffff, 1.7) }); const b = new Builder(1);
    for (const [x, y, z, s, w] of [[-8.72, 5.75, -24.62, 1, 5.4], [0, 6.15, 24.5, -1, 6.6]]) {
      const h = w * 480 / 1024, m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.sbMat); m.position.set(x, y, z); m.rotation.y = s > 0 ? 0 : Math.PI; this.group.add(m); m.name = 'scoreboard';
      const e = 0.14; b.box(x - w / 2 - e, y - h / 2 - e, z - s * 0.32, x + w / 2 + e, y + h / 2 + e, z - s * 0.02, 0x1b1d20); // case, then guard frame
      for (const k of [-1, 1]) { b.box(x + k * (w / 2 + e) - 0.05, y - h / 2 - e, z - s * 0.02, x + k * (w / 2 + e) + 0.05, y + h / 2 + e, z + s * 0.06, 0x2c3035); b.box(x - w / 2 - e, y + k * (h / 2 + e) - 0.05, z - s * 0.02, x + w / 2 + e, y + k * (h / 2 + e) + 0.05, z + s * 0.06, 0x2c3035); }
    }
    this.add(b.build(), this.lam, false); this.setScoreboard({ home: 0, away: 0, homeName: 'HOME', awayName: 'AWAY', clock: null, label: 'NITA' });
  }
  setScoreboard(o) {
    const t = typeof o.clock === 'number' ? (o.clock < 60 ? Math.floor(o.clock * 10) : Math.floor(o.clock) * 10) : o.clock, k = `${o.home}|${o.away}|${o.homeName}|${o.awayName}|${t}|${o.label}`;
    if (k === this.sbKey) return; this.sbKey = k; drawScoreboard(this.sbG, 1024, 480, o); this.sbT.needsUpdate = true;
  }

  /* ---------- racks ---------- */
  makeRacks() {
    const b = new Builder(0.004), S = 0xa3a9ad, L = 0.68, D = 0.17, t = 0.022, Y = 0.88;
    for (const s of [-1, 1]) {
      b.box(-L, Y - t, s * D - t, L, Y + t, s * D + t, S); b.box(-L, 0.34 - t, s * D - t, L, 0.34 + t, s * D + t, S);
      for (const e of [-L, L]) { b.box(e - t * 1.2, 0.13, s * D - t * 1.2, e + t * 1.2, Y + 0.1, s * D + t * 1.2, S, { ao: 0.75 }); b.box(e - 0.03, 0.09, s * D - 0.03, e + 0.03, 0.14, s * D + 0.03, 0x7d8487); b.box(e - 0.045, 0, s * D - 0.022, e + 0.045, 0.09, s * D + 0.022, 0x17191b); }
    }
    for (const e of [-L, L]) { b.box(e - t, Y + 0.08, -D, e + t, Y + 0.12, D, S); b.box(e - t, 0.34 - t, -D, e + t, 0.34 + t, D, S); }
    for (let i = -6; i <= 6; i++) b.box(i * 0.1 - 0.004, 0.335, -D, i * 0.1 + 0.004, 0.345, D, 0x8e9599); for (let i = -1; i <= 1; i++) b.box(-L, 0.335, i * 0.085 - 0.004, L, 0.345, i * 0.085 + 0.004, 0x8e9599);
    const I = (g, m, n) => { const q = new THREE.InstancedMesh(g, m, n); q.count = 0; q.visible = false; q.castShadow = q.receiveShadow = true; q.frustumCulled = false; this.group.add(q); return q; };
    this.rack = I(b.build(), this.lam, MAXR);
    const bm = new THREE.MeshLambertMaterial({ vertexColors: true }); this.balls = { street: I(voxelBall('street', 18), bm, MAXR * 5), money: I(voxelBall('money', 18), bm, MAXR * 5) };
    this._m = new THREE.Matrix4(); this._l = new THREE.Matrix4(); this._e = new THREE.Euler(); this._c = new THREE.Color();
  }
  setRacks(list) {
    const n = Math.min(MAXR, list ? list.length : 0); let a = 0, b = 0;
    for (let i = 0; i < n; i++) {
      const r = list[i], M = this._m.makeRotationY(r.yaw || 0); M.setPosition(r.x, 0, r.z); this.rack.setMatrixAt(i, M);
      for (let k = 0; k < 5; k++) { const t = r.balls && r.balls[k]; if (!t) continue; const L = this._l.makeRotationFromEuler(this._e.set(0.5 + k * 1.3, k * 2.1 + i, 0.3 * k)); L.setPosition((k - 2) * 0.252, 0.985, 0); L.premultiply(M); if (t === 'money') this.balls.money.setMatrixAt(b++, L); else this.balls.street.setMatrixAt(a++, L); }
    }
    const fin = (m, c) => { m.count = c; m.visible = c > 0; m.instanceMatrix.needsUpdate = true; }; fin(this.rack, n); fin(this.balls.street, a); fin(this.balls.money, b);
  }

  /* ---------- floor rings and dotted shot guide ---------- */
  makeMarkers() {
    const g = new THREE.RingGeometry(0.86, 1, 40, 1).rotateX(-Math.PI / 2); this.markMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide });
    this.marks = new THREE.InstancedMesh(g, this.markMat, MAXM); for (let i = 0; i < MAXM; i++) this.marks.setColorAt(i, new THREE.Color(1, 1, 1)); this.marks.count = 0; this.marks.visible = false; this.marks.frustumCulled = false; this.marks.layers.set(1); this.group.add(this.marks);
  }
  setMarkers(list) {
    const n = Math.min(MAXM, list ? list.length : 0), c = this._c; for (let i = 0; i < n; i++) { const k = list[i], r = k.r || 0.5; this._m.makeScale(r, 1, r).setPosition(k.x, 0.012, k.z); this.marks.setMatrixAt(i, this._m); let h = k.color; if (typeof h === 'string') { h = parseInt(h.replace('#', ''), 16); if (Number.isNaN(h)) h = 0xf2a244; } lin(h ?? 0xf2a244, 1.5, c); this.marks.setColorAt(i, c); }
    this.marks.count = n; this.marks.visible = n > 0; this.marks.instanceMatrix.needsUpdate = true; this.marks.instanceColor.needsUpdate = true;
  }
  makeGhost() { this.ghost = new THREE.InstancedMesh(new THREE.BoxGeometry(0.055, 0.055, 0.055), new THREE.MeshBasicMaterial({ color: lin(0x3fe0ff, 1.8), transparent: true, opacity: 0.9, fog: false }), MAXG); this.ghost.count = 0; this.ghost.visible = false; this.ghost.frustumCulled = false; this.ghost.layers.set(1); this.group.add(this.ghost); }
  /** Accepts [{x,y,z}], [[x,y,z]] or a flat numeric array. */
  setGhostPath(p) {
    if (!p || !p.length) { this.ghost.visible = false; this.ghost.count = 0; return; }
    const flat = typeof p[0] === 'number', N = flat ? (p.length / 3) | 0 : p.length, n = Math.min(MAXG, N), m = this.ghost.instanceMatrix.array;
    for (let i = 0; i < n; i++) { const j = N <= MAXG ? i : Math.floor(i * N / n), q = p[j], o = i * 16, x = flat ? p[j * 3] : q.x ?? q[0], y = flat ? p[j * 3 + 1] : q.y ?? q[1], z = flat ? p[j * 3 + 2] : q.z ?? q[2], s = 0.75 + 0.35 * (1 - i / n); m.fill(0, o, o + 16); m[o] = m[o + 5] = m[o + 10] = s; m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1; }
    this.ghost.count = n; this.ghost.visible = true; this.ghost.instanceMatrix.needsUpdate = true;
  }

  /* ---------- Christmas dressing, built on first use ---------- */
  setXmas(on) { if (on && !this.xmas) this.buildXmas(); if (this.xmas) this.xmas.visible = on; }
  buildXmas() {
    const X = this.xmas = new THREE.Group(); this.group.add(X); const b = new Builder(1.4), L = [], r = rng(1225), R = 0xb8231d, GR = 0x24602f, GD = 0xe2ab35;
    const tx = 11.0, tz = -19.6; b.box(tx - 0.16, 0, tz - 0.16, tx + 0.16, 0.8, tz + 0.16, 0x5b3d25);
    for (let i = 0; i < 17; i++) { const y = 0.7 + i * 0.27, w = (1.85 - i * 0.105) * (i % 3 === 0 ? 1.08 : i % 3 === 1 ? 0.95 : 0.82); for (const [p, q] of [[1, 0.55], [0.8, 0.8], [0.55, 1]]) b.box(tx - w * p, y, tz - w * q, tx + w * p, y + 0.28, tz + w * q, [GR, 0x2c6e38, 0x1d5228][(i + (p * 10 | 0)) % 3], { ao: 0.5 }); for (let k = 0; k < 14; k++) { const a = r() * 6.283, x = tx + Math.cos(a) * w * 0.93, z = tz + Math.sin(a) * w * 0.93; if (k < 5) { const s = 0.11; b.box(x - s, y - s, z - s, x + s, y + s, z + s, k % 2 ? R : GD); } else L.push([x * 1.0 + Math.cos(a) * 0.05, y + r() * 0.2, z + Math.sin(a) * 0.05]); } }
    for (const [x, z, s, c, d] of [[-1.5, 1.4, 0.32, R, GD], [-0.8, 1.9, 0.24, 0xe8e2d0, R], [0.1, 1.8, 0.3, GR, R], [0.9, 1.6, 0.22, GD, R], [-2.0, 0.7, 0.26, 0x244f8f, 0xe8e2d0], [-1.1, 1.1, 0.2, 0xe8e2d0, GR]]) { b.box(tx + x - s, 0, tz + z - s, tx + x + s, s * 1.6, tz + z + s, c, { ao: 0.6 }); b.box(tx + x - 0.04, 0, tz + z - s - 0.01, tx + x + 0.04, s * 1.6 + 0.02, tz + z + s + 0.01, d); b.box(tx + x - s - 0.01, 0, tz + z - 0.04, tx + x + s + 0.01, s * 1.6 + 0.02, tz + z + 0.04, d); }
    const wreath = (P, k) => { for (let i = 0; i < 40; i++) { const a = i / 40 * 6.283, c = Math.cos(a) * k, s = Math.sin(a) * k, e = k * (0.17 + r() * 0.05), [x, y, z] = P(c, s); b.box(x - e, y - e, z - e * 0.7, x + e, y + e, z + e * 0.7, [GR, 0x2c6e38, 0x1a4a25][i % 3]); if (i % 4 === 0) { const [x2, y2, z2] = P(c * 1.03, s * 1.03, 0.2 * k); b.box(x2 - k * 0.06, y2 - k * 0.06, z2 - 0.05, x2 + k * 0.06, y2 + k * 0.06, z2 + 0.05, i % 8 ? R : GD); } } for (const [u, v, w, h] of [[-0.24, -0.9, 0.2, 0.14], [0.24, -0.9, 0.2, 0.14], [0, -0.9, 0.09, 0.1], [-0.16, -1.22, 0.08, 0.2], [0.16, -1.22, 0.08, 0.2]]) { const [x, y, z] = P(u * k, v * k, 0.24 * k); b.box(x - w * k, y - h * k, z - 0.07, x + w * k, y + h * k, z + 0.07, R); } };
    for (const s of [-1, 1]) wreath((u, v, o = 0) => [s * 17.44 * (s < 0 ? 1 : 1) + u, 2.2 + 6.1 + v, -s * 0 + -24.7 + o], 0.55); wreath((u, v, o = 0) => [-10.75 + u, 4.0 - 0.2 + v - 0.0, 24.6 - o], 0.6); wreath((u, v, o = 0) => [10.75 + u, 3.8 + v, 24.6 - o], 0.6); wreath((u, v, o = 0) => [0 + u, 5.2 + v, -24.65 + o], 1.0);
    const str = (a, c, sag, n) => { for (let i = 0; i <= n; i++) { const t = i / n; L.push([a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (c[2] - a[2]) * t]); } };
    for (const s of [-1, 1]) { for (let i = 0; i < 12; i++) str([s * 12.58, 0.82, -20 + i * 3.35], [s * 12.58, 0.82, -16.65 + i * 3.35], 0.3, 15); for (let i = 0; i < 8; i++) { str([s * 9.4, 10.9, -25 + i * 6.25], [s * 9.4, 10.9, -18.75 + i * 6.25], 1.1, 34); str([s * 20.75, 5.55, -25 + i * 6.25], [s * 20.75, 5.55, -18.75 + i * 6.25], 0.55, 26); } }
    for (const z of [-18.75, -6.25, 6.25, 18.75]) for (let i = -3; i < 3; i++) str([i * 3.2, 10.9, z], [(i + 1) * 3.2, 10.9, z], 0.8, 18);
    for (let i = 0; i < 5; i++) str([-21.4 + i * 8.7, 8.5, -24.6], [-12.7 + i * 8.7, 8.5, -24.6], 0.7, 34);
    this.add(b.build(), this.lam, true, X); this.xm = new THREE.MeshBasicMaterial({ color: lin(0xffffff, 1) });
    const q = new THREE.InstancedMesh(new THREE.BoxGeometry(0.075, 0.075, 0.075), this.xm, L.length), c = new THREE.Color(); L.forEach((p, i) => { this._m.makeTranslation(...p); q.setMatrixAt(i, this._m); q.setColorAt(i, lin(r() < 0.8 ? 0xffb84a : 0xffe0a0, 2.2 + r() * 2.2, c)); }); q.frustumCulled = false; X.add(q);
    const st = new Builder(1), sy = 5.55; for (const [x, y, w, h] of [[0, 0, 0.16, 0.16], [0, 0.22, 0.09, 0.12], [0, 0.38, 0.045, 0.08], [0.24, 0.04, 0.12, 0.08], [-0.24, 0.04, 0.12, 0.08], [0.15, -0.22, 0.08, 0.1], [-0.15, -0.22, 0.08, 0.1]]) st.box(tx + x - w, sy + y - h, tz - 0.07, tx + x + w, sy + y + h, tz + 0.07, 0xffcf52);
    this.add(st.build(), new THREE.MeshBasicMaterial({ vertexColors: true, color: lin(0xffffff, 3) }), false, X);
    this.sign('MERRY\nCHRISTMAS', { bg: '#a5231f', fg: '#f3ead2', px: 8, pad: 26, border: '#2f7a3c', holly: true }, 2.5, [20.6, 9.2, -9.4], -Math.PI / 2, false, X); this.sign('MERRY\nCHRISTMAS', { bg: '#a5231f', fg: '#f3ead2', px: 8, pad: 26, border: '#2f7a3c', holly: true }, 2.5, [-20.6, 9.2, 9.4], Math.PI / 2, false, X);
    const sp = new Float32Array(1800 * 3); for (let i = 0; i < 1800; i++) { const s = r(); sp[i * 3] = s < 0.4 ? -23 - r() * 14 : s < 0.8 ? 23 + r() * 14 : (r() - 0.5) * 60; sp[i * 3 + 1] = r() * 18; sp[i * 3 + 2] = s < 0.8 ? (r() - 0.5) * 70 : -26 - r() * 14; }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); this.snowU = { uT: { value: 0 } }; const s = new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: this.snowU, vertexShader: 'uniform float uT; void main(){ vec3 p=position; p.y=mod(p.y-uT*1.1,18.); p.x+=sin(uT*.6+position.z)*.4; vec4 v=modelViewMatrix*vec4(p,1.); gl_PointSize=max(1.5,70./-v.z); gl_Position=projectionMatrix*v; }', fragmentShader: 'void main(){ gl_FragColor=vec4(.75,.82,.95,1.); }', fog: false })); s.frustumCulled = false; X.add(s);
  }
  update(dt) { this.t += dt; if (this.marks.visible) this.markMat.opacity = 0.7 + 0.2 * Math.sin(this.t * 4); if (this.snowU && this.xmas.visible) { this.snowU.uT.value = this.t; const k = 0.9 + 0.12 * Math.sin(this.t * 2.2); this.xm.color.setRGB(k, k, k); } }
  dispose() { for (const t of this.tex) t.dispose(); }
}
