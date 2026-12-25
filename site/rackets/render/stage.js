// One hall as one object: scene, camera, renderer, quality and time of day.
import { Hall } from './hall.js';
import { Light, TIMES } from './light.js';
import { PostFX } from '../../basketball/render/postfx.js';
import { Crowd } from '../../cricket/render/crowd.js';
import { buildShaders } from '../../basketball/render/fit.js';
const THREE = globalThis.THREE, HAND = globalThis.matchMedia?.('(pointer:coarse)').matches ? 1.6 : 1; // phones have small, dense screens
export const QUALITY = {
  low: { ratio: HAND, scale: 0.85, shadow: 1024, post: false, samples: 0, ppm: 40, crowd: 0.45, shafts: false, aniso: 4 },
  medium: { ratio: 1, scale: 1, shadow: 2048, post: true, samples: 2, ppm: 64, crowd: 0.8, shafts: true, aniso: 8 },
  high: { ratio: 1.5, scale: 1, shadow: 2048, post: true, samples: 4, ppm: 90, crowd: 1, shafts: true, aniso: 16 },
  ultra: { ratio: 2, scale: 1, shadow: 4096, post: true, samples: 4, ppm: 118, crowd: 1, shafts: true, aniso: 16 },
};
const rest = () => new Promise((r) => setTimeout(r, 0));
export class Stage {
  constructor({ container, sport, quality = 'high', time = 'golden' }) {
    if (!QUALITY[quality]) quality = 'high'; if (globalThis.NitaPad?.hdr?.() === false) quality = 'low'; this.sport = sport; this.container = container; this.quality = quality; this.q = QUALITY[quality]; this.time = time; this.level = 0.7;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: quality === 'low', powerPreference: 'high-performance', stencil: false }); this.canvas = r.domElement; Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' }); container.appendChild(this.canvas);
    r.outputEncoding = THREE.sRGBEncoding; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.info.autoReset = false; r.setClearColor(0, 1);
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(66, 1, 0.04, 320); this.camera.rotation.order = 'YXZ'; this.camera.position.set(0, 1.6, 4); this.camera.layers.enable(1); this.scene.add(this.camera); this.stats = { calls: 0, triangles: 0 }; this.t = 0;
  }
  async init(progress = () => {}) {
    progress(0.08); await rest(); const q = { ...this.q, aniso: Math.min(this.q.aniso, this.renderer.capabilities.getMaxAnisotropy()) }; this.hall = new Hall(this.scene, this.sport, q); progress(0.5); await rest(); if (this.dead) throw new Error('stage closed');
    this.crowd = new Crowd(this, this.hall.seats); this.light = new Light(this.scene, this.hall, this.q); this.applyQuality(); this.setTime(this.time); progress(0.7); await rest(); if (this.dead) throw new Error('stage closed');
    this.ready = true; progress(0.75); return this;
  }
  /** Every shader, for the hall and whoever stands in it by now. */
  shaders(tick) { return buildShaders(this, this.light.group, tick); }
  setTime(name) { this.light.apply(name); this.time = this.light.name; this.renderer.toneMappingExposure = this.light.cur.exposure; if (this.post) this.post.look(this.light.cur); this.crowd.mat.color.copy(this.hall.interior.plaster.color).multiplyScalar(0.92); }
  setQuality(name) { if (globalThis.NitaPad?.hdr?.() === false) name = 'low'; if (!QUALITY[name] || name === this.quality) return; const p = this.q.ppm; this.quality = name; this.q = QUALITY[name]; this.light.setQuality(this.q); if (p !== this.q.ppm) this.hall.floor(this.q); this.applyQuality(); this.setTime(this.time); this.setCrowd(this.level); }
  setCrowd(v) { this.level = v; this.crowd.set(v * this.q.crowd); }
  cheer(k = 1) { this.crowd.cheer(k); }
  applyQuality() { const q = this.q, r = this.renderer; if (q.post && !this.post) this.post = new PostFX(r); if (!q.post && this.post) { this.post.dispose(); this.post = null; } r.toneMapping = q.post ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping; this.w = 0; this.resize(); }
  resize() { const w = Math.max(2, this.container.clientWidth || innerWidth), h = Math.max(2, this.container.clientHeight || innerHeight), q = this.q, pr = globalThis.NitaPad?.sportsView?.(this, w, h, Math.min(devicePixelRatio || 1, q.ratio) * q.scale, this.res || 1) ?? Math.min(devicePixelRatio || 1, q.ratio) * q.scale * (this.res || 1); if (w === this.w && h === this.h && pr === this.pr) return; this.w = w; this.h = h; this.pr = pr; this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); if (this.post) this.post.setSize(Math.round(w * pr), Math.round(h * pr), q.samples); }
  setResolution(k) { this.res = Math.max(0.5, Math.min(1, k)); this.resize(); }
  update(dt) { this.t += dt; this.crowd.update(dt); this.light.update(dt); this.hall.update(dt); }
  render() {
    const r = this.renderer; r.info.reset(); if (!this.ready) return; r.shadowMap.needsUpdate = true; this.scene.updateMatrixWorld();
    if (this.post) { r.setRenderTarget(this.post.main); r.clear(); r.render(this.scene, this.camera); this.post.render(); r.setRenderTarget(null); } else { r.setRenderTarget(null); r.render(this.scene, this.camera); } this.stats.calls = r.info.render.calls; this.stats.triangles = r.info.render.triangles;
  }
  dispose() {
    if (this.dead) return; this.dead = true; const tex = new Set(), mat = (m) => { for (const k in m) if (m[k]?.isTexture) tex.add(m[k]); if (m.uniforms) for (const k in m.uniforms) if (m.uniforms[k].value?.isTexture) tex.add(m.uniforms[k].value); m.dispose(); }; this.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(mat); if (o.isInstancedMesh) o.dispose(); }); tex.forEach((t) => t.dispose()); this.hall?.dispose(); if (this.light) { this.light.sun.shadow.map?.dispose(); this.light.sun.dispose(); } this.post?.dispose(); this.scene.clear(); this.leaks = { ...this.renderer.info.memory }; this.renderer.dispose(); this.renderer.forceContextLoss(); this.canvas.remove();
  }
}
export { TIMES };
