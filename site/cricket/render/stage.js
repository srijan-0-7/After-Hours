// RNT Ground as one object: scene, camera, renderer, quality and mood. API: see CONTRACT.md "render/stage.js".
import { rest, lin, rng } from './textures.js';
import { Lighting, TIMES, ENV, OUT } from './lighting.js';
import { Blocks, readNear, kinds } from './blocks.js';
import { Ground, ropeDist } from './ground.js';
import { Sky } from './sky.js';
import { Props, NETS, SCREENS, SCREEN_W, SCREEN_H, BOARD } from './props.js';
import { PostFX } from './postfx.js';
import { buildShaders } from '../../basketball/render/fit.js';
const THREE = globalThis.THREE, HAND = globalThis.matchMedia?.('(pointer:coarse)').matches ? 1.6 : 1; // phones have small, dense screens

/* shadow/box = moving sun map pixels and half width in metres, far = static sun map, clay = pitch pixels per metre, tufts = [count, field width m], cards = loose leaves on or off, reach = how far land is drawn */
export const QUALITY = {
  low: { cheap: true, ratio: HAND, scale: 0.8, shadow: 1024, box: 22, far: 1024, post: false, samples: 0, clay: 48, tufts: [0, 1], cards: 0, reach: 150, aniso: 4 },
  medium: { ratio: 1, scale: 1, shadow: 1536, box: 28, far: 2048, post: true, samples: 2, clay: 72, tufts: [9000, 20], cards: 1, reach: 260, aniso: 8 },
  high: { ratio: 1.25, scale: 1, shadow: 2048, box: 34, far: 4096, post: true, samples: 4, clay: 104, tufts: [26000, 28], cards: 1, reach: 999, aniso: 16 },
  ultra: { ratio: 2, scale: 1, shadow: 4096, box: 44, far: 4096, post: true, samples: 4, clay: 144, tufts: [52000, 36], cards: 1, reach: 999, aniso: 16 },
};
const DUST = 140;

export class Stage {
  constructor({ container, campus, quality = 'high', time = 'golden', festive = false } = {}) {
    if (!QUALITY[quality]) quality = 'high'; if (globalThis.NitaPad?.hdr?.() === false) quality = 'low'; this.container = container || document.body; this.campus = campus; this.quality = quality; const q = this.q = QUALITY[quality]; this.time = festive ? 'christmas' : time;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', stencil: false }); this.canvas = r.domElement; Object.assign(this.canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' }); this.container.appendChild(this.canvas);
    r.outputEncoding = THREE.sRGBEncoding; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.shadowMap.autoUpdate = false; r.info.autoReset = false; r.setClearColor(0, 1);
    this.scene = new THREE.Scene(); this.camera = new THREE.PerspectiveCamera(65, 1, 0.05, 1500); this.camera.rotation.order = 'YXZ'; this.camera.position.set(-0.25, 1.55, 9); this.scene.add(this.camera); this.seats = []; this.stats = { calls: 0, triangles: 0 }; this.t = 0;
    this.light = new Lighting(this.scene, r, q); this.applyQuality();
  }
  async init(onProgress = () => {}) {
    let last = performance.now(), base = 0, span = 0.3; const aniso = Math.min(this.q.aniso, this.renderer.capabilities.getMaxAnisotropy()), tick = async (f) => { if (performance.now() - last < 26) return; onProgress(Math.min(1, base + span * f)); await rest(); if (this.dead) throw new Error('stage closed'); last = performance.now(); }, part = (b, s) => { base = b; span = s; };
    const K = this.K = kinds(this.campus.palette), env = this.light.U; this.sky = new Sky(this.scene, env); this.ground = new Ground(this.scene, env, this.q, aniso); const T = this.times = [], mark = (n) => T.push([n, performance.now() | 0]); mark('0'); const V = await readNear(this.campus, tick); mark('read'); part(0.3, 0.35);
    this.ground.carve(V, K); await tick(0); this.blocks = new Blocks(this.scene, env, this.campus, K, aniso); mark('carve'); await this.blocks.near(V, 0.6, tick); mark('near'); part(0.65, 0.2); await this.blocks.far(V, tick); mark('far'); part(0.85, 0.1);
    this.ground.build(); mark('ground'); await tick(0); await this.ground.setPitch(this.pitch || 'balanced', tick); mark('clay'); this.props = new Props(this.scene, env, this.ground, V, K, aniso); await tick(1); this.seats = this.props.seats; this.poles = this.props.poles; this.lanes = this.props.lanes;
    this.light.casters = [...this.blocks.solid, ...this.props.casters]; this.light.setLamps([[-40, 7.6, -22, 17, 0xffb05c, 1.6], [-40, 7.6, -5, 17, 0xffb05c, 1.6], [42, 3.7, -5, 15, 0xffb464, 1.7], [42, 3.7, -17, 15, 0xffb464, 1.7], [-45.5, 3.4, 18, 16, 0xffa850, 1.6], [-54, 3.4, -7, 13, 0xffa850, 1.6]]);
    mark('props'); this.makeDust(); this.ready = true; this.setQualityParts(); this.setTime(this.time); this.setNets(!!this.nets); if (this.board) this.setScoreboard(this.board); this.camera.updateMatrixWorld(); mark('far shadow'); mark('compile'); onProgress(1); return this;
  }

  /** Every shader, for the ground and whoever stands on it by now. */
  shaders(tick) { return buildShaders(this, this.light.group, tick); }

  /* ---------- public API ---------- */
  setTime(name) { this.time = TIMES[name] ? name : 'golden'; if (!this.ready) return; this.light.apply(this.time); const t = this.light.cur; this.sky.apply(t); this.props.apply(t); this.renderer.toneMappingExposure = t.exposure; if (this.post) this.post.look(t); }
  setQuality(name) { if (globalThis.NitaPad?.hdr?.() === false) name = 'low'; if (!QUALITY[name] || name === this.quality) return; this.quality = name; this.q = QUALITY[name]; this.light.setQuality(this.q); this.applyQuality(); if (this.ready) { this.ground.setQuality(this.q); this.setQualityParts(); this.setTime(this.time); } }
  setQualityParts() {
    this.blocks.setQuality(this.q); const on = !!this.q.cheap; // Low takes fewer shadow samples per pixel (CHEAP in lighting.js)
    this.scene.traverse((o) => { const m = o.material; if (m && m.isShaderMaterial && !!m.defines?.CHEAP !== on) { m.defines = { ...m.defines }; if (on) m.defines.CHEAP = 1; else delete m.defines.CHEAP; m.needsUpdate = true; } });
  }
  /** @returns a promise that settles when the new strip is on the ground */
  setPitch(id) { this.pitch = id; return this.ready ? this.ground.setPitch(id) : Promise.resolve(); }
  setNets(on) { this.nets = on; if (this.ready) this.props.setNets(on); }
  setScoreboard(o) { this.board = o; if (this.ready) this.props.setScoreboard(o || {}); }
  addFootmark(x, z, size = 1) { if (this.ready) this.ground.addFootmark(x, z, size); }
  groundY(x, z) { return this.ready ? this.ground.height(x, z) : 0; }

  /* ---------- dust: a fixed pool of small clay cubes ---------- */
  makeDust() {
    const c = this.dustC = new THREE.Color(), m = this.dustM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.ShaderMaterial({ uniforms: this.light.U, vertexShader: 'varying vec3 vW; varying vec3 vC; void main(){ vC=instanceColor; vW=(instanceMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }', fragmentShader: `${ENV} varying vec3 vW; varying vec3 vC; void main(){ gl_FragColor=vec4(envFog(vC*envLight(vW,vec3(0.,1.,0.),1.,1.)*1.15,vW),1.); ${OUT} }` }), DUST); m.frustumCulled = false; m.count = 0; this.scene.add(m); for (let i = 0; i < DUST; i++) m.setColorAt(i, lin(0xb98a5c, 1, c)); this.dp = new Float32Array(DUST * 8); this.dn = 0; this.dr = rng(77); this.do = new THREE.Object3D(); this.live = 0;
  }
  dust(p, strength = 1, color = 0xc09060) {
    if (!this.ready) return; const n = Math.min(40, Math.round(5 + strength * 14)), r = this.dr, d = this.dp, x = p.x === undefined ? p[0] : p.x, y = p.y === undefined ? p[1] : p.y, z = p.z === undefined ? p[2] : p.z; lin(color, 1, this.dustC);
    for (let i = 0; i < n; i++) { const k = this.dn++ % DUST, o = k * 8, a = r() * 6.283, s = (0.25 + r()) * (0.5 + strength * 0.8); d[o] = x + (r() - 0.5) * 0.06; d[o + 1] = Math.max(0.01, y); d[o + 2] = z + (r() - 0.5) * 0.06; d[o + 3] = Math.cos(a) * s; d[o + 4] = 0.5 + r() * 1.5 * (0.6 + strength * 0.5); d[o + 5] = Math.sin(a) * s; d[o + 6] = 0.35 + r() * 0.5; d[o + 7] = 0.008 + r() * 0.02; this.dustM.setColorAt(k, this.dustC); } this.dustM.instanceColor.needsUpdate = true; this.live = 1.2;
  }
  stepDust(dt) {
    if (this.live <= 0) { this.dustM.count = 0; return; } this.live -= dt; const d = this.dp, o = this.do, m = this.dustM; m.count = DUST;
    for (let i = 0; i < DUST; i++) { const k = i * 8; d[k + 6] -= dt; if (d[k + 6] > 0) { d[k + 4] -= 6.5 * dt; const f = 1 - 2.4 * dt; d[k + 3] *= f; d[k + 5] *= f; d[k] += d[k + 3] * dt; d[k + 1] = Math.max(0.006, d[k + 1] + d[k + 4] * dt); d[k + 2] += d[k + 5] * dt; o.position.set(d[k], d[k + 1], d[k + 2]); o.rotation.set(i + d[k + 6] * 6, i, 0); o.scale.setScalar(d[k + 7] * Math.min(1, d[k + 6] * 4)); } else o.scale.setScalar(0); o.updateMatrix(); m.setMatrixAt(i, o.matrix); } m.instanceMatrix.needsUpdate = true;
  }

  update(dt, t) { this.t = t === undefined ? this.t + dt : t; this.light.U.uTime.value = this.t % 3600; if (this.ready) this.stepDust(dt); }
  applyQuality() {
    const q = this.q, r = this.renderer; if (q.post && !this.post) this.post = new PostFX(r); if (!q.post && this.post) { this.post.dispose(); this.post = null; } r.toneMapping = q.post ? THREE.NoToneMapping : THREE.ACESFilmicToneMapping; if (this.post && this.light.cur) this.post.look(this.light.cur); this.w = 0; this.resize();
  }
  resize() {
    const w = Math.max(2, this.container.clientWidth || window.innerWidth), h = Math.max(2, this.container.clientHeight || window.innerHeight), q = this.q, pr = globalThis.NitaPad?.sportsView?.(this, w, h, Math.min(window.devicePixelRatio || 1, q.ratio) * q.scale, this.resScale || 1) ?? Math.min(window.devicePixelRatio || 1, q.ratio) * q.scale * (this.resScale || 1);
    if (w === this.w && h === this.h && pr === this.pr) return; this.w = w; this.h = h; this.pr = pr; this.renderer.setPixelRatio(pr); this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); if (this.post) this.post.setSize(Math.round(w * pr), Math.round(h * pr), q.samples);
  }
  /** 0.5..1, for adaptive resolution */
  setResolution(k) { this.resScale = Math.max(0.5, Math.min(1, k)); this.resize(); }
  render() {
    const r = this.renderer; r.info.reset(); if (!this.ready) { r.setRenderTarget(null); r.clear(); return; } this.camera.updateWorldMatrix(true, false); this.light.follow(this.camera); r.shadowMap.needsUpdate = true;
    if (this.post) { r.setRenderTarget(this.post.main); r.clear(); r.render(this.scene, this.camera); this.light.bind(); this.post.render(this.camera, this.light.U.uDisk.value); r.setRenderTarget(null); } else { r.setRenderTarget(null); r.render(this.scene, this.camera); this.light.bind(); }
    this.stats.calls = r.info.render.calls; this.stats.triangles = r.info.render.triangles;
  }
  dispose() {
    if (this.dead) return; this.dead = true; for (const k of ['sky', 'blocks', 'ground', 'props', 'light', 'post']) if (this[k]) this[k].dispose(); if (this.dustM) this.dustM.dispose();
    const tex = new Set(), mat = (m) => { for (const k in m) if (m[k] && m[k].isTexture) tex.add(m[k]); m.dispose(); }; this.scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(mat); }); tex.forEach((t) => t.dispose());
    this.scene.clear(); this.leaks = { ...this.renderer.info.memory }; this.renderer.dispose(); this.renderer.forceContextLoss(); this.canvas.remove();
  }
}
export { TIMES, NETS, SCREENS, SCREEN_W, SCREEN_H, BOARD, ropeDist };
