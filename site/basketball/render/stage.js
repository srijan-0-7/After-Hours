// The arena as one object: scene, camera, renderer, quality and time of day. API: see CONTRACT.md "Stage".
import { Arena } from './arena.js';
import { Hoops } from './hoop.js';
import { Props } from './props.js';
import { Crowd } from './crowd.js';
import { Lighting, TIMES } from './lighting.js';
import { PostFX } from './postfx.js';
import { buildShaders } from './fit.js';
const THREE = globalThis.THREE, HAND = globalThis.matchMedia?.('(pointer:coarse)').matches ? 1.6 : 1; // phones have small, dense screens

/* ppm = floor canvas pixels per metre; mirror = planar reflection height in pixels */
export const QUALITY = {
  low: { ratio: HAND, scale: 0.85, shadow: 1024, post: false, samples: 0, ppm: 48, mirror: 0, crowd: 220, shafts: false, aniso: 4 },
  medium: { ratio: 1, scale: 1, shadow: 2048, post: true, samples: 2, ppm: 64, mirror: 0, crowd: 600, shafts: true, aniso: 8 },
  high: { ratio: 1.5, scale: 1, shadow: 2048, post: true, samples: 4, ppm: 80, mirror: 384, crowd: 1100, shafts: true, aniso: 16 },
  ultra: { ratio: 2, scale: 1, shadow: 4096, post: true, samples: 4, ppm: 112, mirror: 640, crowd: 2200, shafts: true, aniso: 16 },
};

export class Stage {
  constructor({ container, quality = 'high', time = 'golden' } = {}) {
    if (!QUALITY[quality]) quality = 'high'; if (globalThis.NitaPad?.hdr?.() === false) quality = 'low';
    this.container = container || document.body; this.quality = quality; const q = this.q = QUALITY[quality];
    this.renderer = new THREE.WebGLRenderer({ antialias: quality === 'low', powerPreference: 'high-performance', stencil: false });
    const r = this.renderer; this.canvas = r.domElement; Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' }); this.container.appendChild(this.canvas);
    r.outputEncoding = THREE.sRGBEncoding; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.info.autoReset = false; r.setClearColor(0x000000, 1);
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(75, 1, 0.05, 320); this.camera.rotation.order = 'YXZ'; this.camera.position.set(0.4, 1.75, -4.6); this.camera.layers.enable(1); this.scene.add(this.camera);
    this.time0 = time; this.stats = { calls: 0, triangles: 0 };
  }
  /** Builds the hall in steps, so the loading screen keeps moving. */
  async init(progress = () => {}) {
    const q = this.q, step = async (k) => { progress(k); await new Promise((r) => setTimeout(r, 0)); if (this.dead) throw new Error('stage closed'); };
    await step(0.05); this.arena = new Arena(this.scene, q); await step(0.45); this.hoops = new Hoops(this.scene, this.arena.tiles); this.props = new Props(this.scene, this.arena.tiles); await step(0.6); this.crowd = new Crowd(this.scene, this.arena.seats, q); this.light = new Lighting(this.scene, this.arena, q);
    this.initMirror(); this.applyQuality(); this.setTime(this.time0); await step(0.7); this.ready = true; return this;
  }
  /** Every shader, for the hall and whoever stands in it by now. */
  shaders(tick) { return buildShaders(this, this.light.group, tick); }

  /* ---------- public API ---------- */
  setTime(name) { this.light.apply(name); this.time = this.light.name; const x = this.time === 'christmas'; this.props.setXmas(x); this.crowd.setXmas(x); this.crowd.setTint(this.arena.interior.concrete.color); this.renderer.toneMappingExposure = this.light.cur.exposure; if (this.post) this.post.look(this.light.cur); }
  setQuality(name) { if (globalThis.NitaPad?.hdr?.() === false) name = 'low'; if (!QUALITY[name] || name === this.quality) return; this.quality = name; this.q = QUALITY[name]; this.arena.setFloorQuality(this.q); this.crowd.setQuality(this.q); this.light.setQuality(this.q); this.applyQuality(); if (this.post) this.post.look(this.light.cur); }
  setCrowd(v) { this.crowd.set(v); }
  cheer(k = 1) { this.crowd.cheer(k); }
  setScoreboard(o) { this.props.setScoreboard(o || {}); }
  updateNet(i, sim) { this.hoops.updateNet(i, sim); }
  shake(i, amount = 1) { this.hoops.shake(i, amount); }
  setRacks(l) { this.props.setRacks(l); }
  setMarkers(l) { this.props.setMarkers(l); }
  setGhostPath(p) { this.props.setGhostPath(p); }
  update(dt) { this.hoops.update(dt); this.crowd.update(dt); this.props.update(dt); this.light.update(dt); }

  applyQuality() {
    const q = this.q, r = this.renderer; if (q.post && !this.post) this.post = new PostFX(r); if (!q.post && this.post) { this.post.dispose(); this.post = null; }
    r.toneMapping = q.post ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping; // with post, ACES runs in the composite pass
    if (!q.mirror && this.mirrorRT) { this.mirrorRT.dispose(); this.mirrorRT = null; } this.w = 0; this.resize();
  }
  resize() {
    const w = Math.max(2, this.container.clientWidth || window.innerWidth), h = Math.max(2, this.container.clientHeight || window.innerHeight), q = this.q, pr = globalThis.NitaPad?.sportsView?.(this, w, h, Math.min(window.devicePixelRatio || 1, q.ratio) * q.scale, this.res || 1) ?? Math.min(window.devicePixelRatio || 1, q.ratio) * q.scale * (this.res || 1);
    if (w === this.w && h === this.h && pr === this.pr) return; this.w = w; this.h = h; this.pr = pr;
    this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); const W = Math.round(w * pr), H = Math.round(h * pr);
    if (this.post) this.post.setSize(W, H, q.samples);
    if (q.mirror) { const mh = Math.min(q.mirror, H), mw = Math.max(2, Math.round(mh * w / h)); if (this.mirrorRT) this.mirrorRT.dispose(); this.mirrorRT = new THREE.WebGLRenderTarget(mw, mh, { type: THREE.HalfFloatType, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, stencilBuffer: true }); this.arena.mirrorU.tMirror.value = this.mirrorRT.texture; this.arena.mirrorU.uMirrorTexel.value.set(1 / mw, 1 / mh); }
  }

  /** 0.5..1, for adaptive resolution */
  setResolution(k) { this.res = Math.max(0.5, Math.min(1, k)); this.resize(); }

  /* ---------- planar reflection of y = 0 ---------- */
  initMirror() { this.mc = new THREE.PerspectiveCamera(); this.mc.layers.set(0); this._p = new THREE.Vector3(); this._t = new THREE.Vector3(); this._u = new THREE.Vector3(); this._pl = new THREE.Plane(); this._up = new THREE.Vector3(0, 1, 0); this._o = new THREE.Vector3(0, 0.002, 0); this._cp = new THREE.Vector4(); this._qv = new THREE.Vector4(); }
  renderMirror() {
    const c = this.camera, m = this.mc, p = this._p, t = this._t, u = this._u, e = c.matrixWorld.elements; p.setFromMatrixPosition(c.matrixWorld); if (p.y < 0.05) return;
    t.set(p.x - e[8], p.y - e[9], p.z - e[10]); u.set(e[4], -e[5], e[6]); // forward = -Z axis of the camera; both mirrored in y
    m.position.set(p.x, -p.y, p.z); m.up.copy(u); m.lookAt(t.x, -t.y, t.z); m.updateMatrixWorld(); m.matrixWorldInverse.copy(m.matrixWorld).invert(); m.projectionMatrix.copy(c.projectionMatrix);
    const M = this.arena.mirrorU.uMirrorM.value; M.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1); M.multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    const pl = this._pl.setFromNormalAndCoplanarPoint(this._up, this._o).applyMatrix4(m.matrixWorldInverse), cp = this._cp.set(pl.normal.x, pl.normal.y, pl.normal.z, pl.constant), P = m.projectionMatrix.elements, q = this._qv; // oblique near plane
    q.set((Math.sign(cp.x) + P[8]) / P[0], (Math.sign(cp.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); cp.multiplyScalar(2 / cp.dot(q)); P[2] = cp.x; P[6] = cp.y; P[10] = cp.z + 1; P[14] = cp.w; m.projectionMatrixInverse.copy(m.projectionMatrix).invert();
    const r = this.renderer; r.setRenderTarget(this.mirrorRT); r.clear(); r.render(this.scene, m);
  }
  render() {
    const r = this.renderer; r.info.reset(); if (!this.ready) return; r.shadowMap.needsUpdate = this.q.shadow > 0; if (!this.camera.parent) this.camera.updateMatrixWorld(); else this.scene.updateMatrixWorld();
    if (this.mirrorRT) this.renderMirror();
    if (this.post) { r.setRenderTarget(this.post.main); r.clear(); r.render(this.scene, this.camera); this.post.render(); r.setRenderTarget(null); } else { r.setRenderTarget(null); r.render(this.scene, this.camera); }
    this.stats.calls = r.info.render.calls; this.stats.triangles = r.info.render.triangles;
  }
  dispose() {
    if (this.dead) return; this.dead = true; const tex = new Set();
    const mat = (m) => { for (const k in m) if (m[k] && m[k].isTexture) tex.add(m[k]); if (m.uniforms) for (const k in m.uniforms) { const v = m.uniforms[k].value; if (v && v.isTexture) tex.add(v); } m.dispose(); };
    this.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(mat); if (o.isInstancedMesh) o.dispose(); });
    tex.forEach((t) => t.dispose()); this.arena?.dispose(); this.props?.dispose(); if (this.light) { this.light.sun.shadow.map?.dispose(); this.light.sun.dispose(); } if (this.mirrorRT) this.mirrorRT.dispose(); if (this.post) this.post.dispose();
    this.scene.clear(); this.leaks = { ...this.renderer.info.memory }; this.renderer.dispose(); this.renderer.forceContextLoss(); this.canvas.remove();
  }
}
export { TIMES };
