// Five times of day: sun + shadows, sky, fog, window shafts, flood strips and grading targets.
import { lin } from './textures.js';
import { HALL } from './arena.js';
const THREE = globalThis.THREE;

/* sun.dir points TOWARDS the light. inside=true hangs the shadow light under the trusses (flood lighting). */
export const TIMES = {
  morning: {
    exposure: 1.12, hemi: [0x9fbfe6, 0x4a5a70, 0.95], sun: { hex: 0xcfe4ff, k: 1.5, dir: [-1, 0.52, -0.42] }, fill: [0xa8c4e8, 0.22, [0.6, 0.5, 0.8]],
    p1: [0xa9cfff, 0.9, [-14, 7, -12], 34], p2: [0xffb066, 0.12, [8, 9, 0], 20],
    fog: [0x7f9cc4, 20, 120], sky: [0x5f9fe0, 0xa9d2f5, 0xe2f2ff, 0xffffff], skyK: 1.7, ext: [0xb9d3ee, 0.95], green: [0xa9c4c0, 0.8], lit: [0x31404f, 1],
    flood: [0xffb45e, 4, 9, 0.02], tint: [0x9fb0cc, 1.1], roof: [0xa4b8d8, 2.4], floor: [0xa4a8b8, 0.62], reflect: 0.55, shaft: [0xa8d0ff, 0.085], cone: 0, bloom: [1.05, 0.34], grade: { sat: 0.72, lift: [0.004, 0.007, 0.014], gain: [0.97, 1.0, 1.05], vig: 0.34 }, stars: 0,
  },
  golden: {
    exposure: 1.1, hemi: [0xd9d3dc, 0x77747c, 0.76], sun: { hex: 0xffaa5c, k: 2.2, dir: [-1, 0.43, -0.5] }, fill: [0xffc99a, 0.26, [0.5, 0.45, 0.9]],
    p1: [0xff8630, 3.6, [-17.5, 6, -20], 27], p2: [0xffc080, 0.3, [15, 6, -14], 26],
    fog: [0xb07f55, 14, 130], sky: [0x9db6cf, 0xf6d9ad, 0xffd08a, 0xffb055], skyK: 1.9, ext: [0xffd9a0, 1.15], green: [0xf0cf88, 1.05], lit: [0x7a5a3c, 0.8],
    flood: [0xfff0d8, 5, 5, 0.03], tint: [0xe6e2e2, 0.92], roof: [0xaeb8c8, 2.3], floor: [0xe4ecf4, 0.84], reflect: 0.42, shaft: [0xff8430, 0.34], cone: 0, bloom: [1.15, 0.36], grade: { sat: 0.93, lift: [0.006, 0.004, 0.003], gain: [1.02, 1.0, 0.97], vig: 0.36 }, stars: 0,
  },
  blue: {
    exposure: 1.06, hemi: [0xcfd6ff, 0x5a4c50, 0.72], sun: { hex: 0xfff1dc, k: 0.95, dir: [0.16, 1, 0.12], inside: true }, fill: [0x8f9cff, 0.3, [0.9, 0.3, 0.2]],
    p1: [0x7a7cff, 0.7, [14, 7, -14], 30], p2: [0xffc27a, 0.45, [-12, 5, 4], 26],
    fog: [0x3f4778, 24, 170], sky: [0x2f4a9c, 0x6d74c8, 0xb98ac4, 0xe09ac0], skyK: 0.95, ext: [0x8a7fa6, 0.5], green: [0x54608c, 0.34], lit: [0xffb63a, 2.1],
    flood: [0xfff4e2, 6.5, 1, 1], tint: [0xb8bfe0, 0.82], roof: [0xb4b8cc, 2.1], floor: [0xa4a6f4, 0.85], reflect: 0.45, shaft: [0x8890ff, 0], cone: 0.035, bloom: [1.15, 0.42], grade: { sat: 1.08, lift: [0.004, 0.004, 0.014], gain: [1.0, 0.99, 1.04], vig: 0.34 }, stars: 0.15,
  },
  night: {
    exposure: 1.12, hemi: [0xb9c6ee, 0x3a3230, 0.5], sun: { hex: 0xfff2dc, k: 1.25, dir: [0.1, 1, 0.08], inside: true }, fill: [0xffe2b8, 0.14, [0.2, 0.5, 0.9]],
    p1: [0xffc88a, 0.32, [-13, 2.2, -19], 14], p2: [0xffc88a, 0.32, [13, 2.2, -19], 14],
    fog: [0x0b0e18, 16, 80], sky: [0x0a1330, 0x142450, 0x1c2f60, 0x24386c], skyK: 0.85, ext: [0x3a4468, 0.3], green: [0x2b3858, 0.16], lit: [0xffb238, 1.7],
    flood: [0xfff3de, 8, 2, 0.05], tint: [0xa8a2a4, 0.5], roof: [0xc8a888, 1.9], floor: [0x8e92ee, 0.76], reflect: 0.55, shaft: [0x8890ff, 0], cone: 0.06, bloom: [1.1, 0.5], grade: { sat: 1.05, lift: [0.0, 0.001, 0.006], gain: [1.0, 1.0, 1.02], vig: 0.5 }, stars: 1,
  },
  christmas: {
    exposure: 1.0, hemi: [0xffe6c8, 0x66493c, 0.66], sun: { hex: 0xffe6c4, k: 0.9, dir: [-0.2, 1, 0.16], inside: true }, fill: [0xffc078, 0.32, [-0.5, 0.35, 0.9]],
    p1: [0xffa84a, 1.1, [11, 3.2, -16.8], 16], p2: [0xffb45a, 0.9, [-13, 5.5, 2], 28],
    fog: [0x3a2a26, 22, 150], sky: [0x0c1838, 0x1c3058, 0x2c4470, 0x34507c], skyK: 0.95, ext: [0x6a7698, 0.36], green: [0x8fa0c0, 0.24], lit: [0xffb23c, 2.2],
    flood: [0xffeccb, 6, 3, 0.05], tint: [0xffe4c8, 0.8], roof: [0xdcc0a0, 1.7], floor: [0xb2b8f6, 0.86], reflect: 0.85, shaft: [0xffb060, 0], cone: 0.03, bloom: [1.0, 0.55], grade: { sat: 1.0, lift: [0.006, 0.003, 0.002], gain: [1.03, 1.0, 0.96], vig: 0.42 }, stars: 0.6,
  },
};

const SHAFT_V = `attribute vec2 aUV; varying vec2 vU; varying vec3 vN; varying vec3 vV; void main(){ vU=aUV; vec4 w=modelMatrix*vec4(position,1.); vN=normal; vV=cameraPosition-w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`;
const SHAFT_F = `uniform vec3 uCol; uniform float uK,uT; varying vec2 vU; varying vec3 vN; varying vec3 vV;
void main(){ float d=length(vV); float f=abs(dot(vV/max(d,.01),normalize(vN+1e-5))); float ux=clamp(vU.x,0.,1.),uy=clamp(vU.y,0.,1.); float e=smoothstep(0.,.28,ux)*(1.-smoothstep(.72,1.,ux));
 float n=.8+.2*sin(vU.x*23.+uT*.12)*sin(vU.y*7.-uT*.2+vU.x*4.);
 float a=e*pow(1.-uy,1.5)*n*smoothstep(.02,.35,f)*smoothstep(2.,11.,d)*uK; gl_FragColor=vec4(uCol*a,1.);
 #include <tonemapping_fragment>
 #include <encodings_fragment>
}`;
const shaftMat = () => new THREE.ShaderMaterial({ uniforms: { uCol: { value: new THREE.Color() }, uK: { value: 0 }, uT: { value: 0 } }, vertexShader: SHAFT_V, fragmentShader: SHAFT_F, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });

export class Lighting {
  constructor(scene, arena, q) {
    this.scene = scene; this.arena = arena; this.t = 0; this.group = new THREE.Group(); scene.add(this.group);
    scene.fog = new THREE.Fog(0, 10, 100);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); this.sun = new THREE.DirectionalLight(0xffffff, 1); this.fill = new THREE.DirectionalLight(0xffffff, 0.2);
    this.p1 = new THREE.PointLight(0xffffff, 1, 30, 1.6); this.p2 = new THREE.PointLight(0xffffff, 1, 30, 1.6);
    this.sun.castShadow = true; this.sun.shadow.bias = -0.0004; this.sun.shadow.normalBias = 0.035; this.sun.shadow.radius = 1.6;
    this.group.add(this.hemi, this.sun, this.sun.target, this.fill, this.fill.target, this.p1, this.p2);
    this.skyU = { uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uStars: { value: 0 }, uGlowK: { value: 1 } };
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(200, 32, 20), new THREE.ShaderMaterial({
      uniforms: this.skyU, side: THREE.BackSide, depthWrite: false, fog: false,
      vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec3 uTop,uMid,uHor,uGlow,uSun; uniform float uStars,uGlowK; varying vec3 vD;
      float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
      void main(){ vec3 d=normalize(vD); float y=clamp(d.y,0.,1.); vec3 c=mix(uHor,uMid,smoothstep(0.,.22,y)); c=mix(c,uTop,smoothstep(.16,.7,y));
       vec2 p=floor(vec2(atan(d.x,d.z)*36.,d.y*60.))/6.; float cl=smoothstep(.55,.75,vn(p*vec2(.6,1.6))*.65+vn(p*vec2(1.4,3.))*.35)*smoothstep(.02,.2,y); c=mix(c,uGlow,cl*.4);
       float g=max(dot(normalize(vec3(d.x,d.y*.6,d.z)),normalize(vec3(uSun.x,uSun.y*.6,uSun.z))),0.); c+=uGlow*(pow(g,4.)*.55+pow(g,28.)*1.3)*uGlowK;
       vec2 q=floor(vec2(atan(d.x,d.z)*160.,d.y*170.)); c+=vec3(.9,.95,1.)*step(.9965,h(q))*uStars*smoothstep(.05,.3,y);
       gl_FragColor=vec4(c,1.);
       #include <tonemapping_fragment>
       #include <encodings_fragment>
      }` }));
    this.sky.name = 'sky'; this.group.add(this.sky);
    this.shafts = new THREE.Mesh(new THREE.BufferGeometry(), shaftMat()); this.cones = new THREE.Mesh(this.coneGeometry(), shaftMat());
    for (const m of [this.shafts, this.cones]) { m.layers.set(1); m.frustumCulled = false; m.renderOrder = 20; this.group.add(m); }
    this.setQuality(q);
  }
  setQuality(q) {
    this.shaftsOn = q.shafts; this.sun.castShadow = q.shadow > 0; const s = this.sun.shadow; const n = q.shadow || 512;
    if (s.mapSize.x !== n) { s.mapSize.set(n, n); if (s.map) { s.map.dispose(); s.map = null; } }
    if (this.name) this.apply(this.name);
  }
  quads(list) { // [a,b,c,d] with uv (0,0)(1,0)(1,1)(0,1)
    const p = [], n = [], u = [], ix = [], e = new THREE.Vector3(), f = new THREE.Vector3();
    list.forEach((q, i) => { e.set(q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]); f.set(q[3][0] - q[0][0], q[3][1] - q[0][1], q[3][2] - q[0][2]); e.cross(f).normalize(); for (const v of q) { p.push(...v); n.push(e.x, e.y, e.z); } u.push(0, 0, 1, 0, 1, 1, 0, 1); ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aUV', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g;
  }
  coneGeometry() {
    const l = []; for (const s of [-6.2, 6.2]) for (let i = 0; i < 9; i++) { const z = -20 + i * 5, y0 = 10.6, y1 = 2.6; l.push([[s - 1, y0, z], [s + 1, y0, z], [s + 3, y1, z], [s - 3, y1, z]]); if (i % 2 === 0) l.push([[s, y0, z - 2.2], [s, y0, z + 2.2], [s, y1, z + 4], [s, y1, z - 4]]); } return this.quads(l);
  }
  shaftGeometry(dir) {
    const T = new THREE.Vector3(...dir).normalize().negate(), l = [], L = 21;
    for (const w of this.arena.windows) {
      const s = w.side % 2 ? 1 : -1, bx = w.side < 2; if ((bx ? T.x : T.z) * s > -0.2) continue;
      const n = 3; for (let i = 0; i < n; i++) { const u = w.u0 + (w.u1 - w.u0) * (i + 0.5) / n, P = (y, k) => (bx ? [s * HALL.X + T.x * L * k, y + T.y * L * k, u + T.z * L * k] : [u + T.x * L * k, y + T.y * L * k, s * HALL.Z + T.z * L * k]); l.push([P(w.y0, 0), P(w.y1, 0), P(w.y1, 1), P(w.y0, 1)]); }
    }
    return this.quads(l);
  }
  apply(name) {
    const t = this.cur = TIMES[name] || TIMES.golden; this.name = TIMES[name] ? name : 'golden';
    lin(t.hemi[0], 1, this.hemi.color); lin(t.hemi[1], 1, this.hemi.groundColor); this.hemi.intensity = t.hemi[2];
    lin(t.sun.hex, 1, this.sun.color); this.sun.intensity = t.sun.k; lin(t.fill[0], 1, this.fill.color); this.fill.intensity = t.fill[1]; this.fill.position.set(...t.fill[2]);
    for (const k of ['p1', 'p2']) { const [h, i, p, d] = t[k]; lin(h, 1, this[k].color); this[k].intensity = i; this[k].position.set(...p); this[k].distance = d; }
    this.fitSun(t.sun); lin(t.fog[0], 1, this.scene.fog.color); this.scene.fog.near = t.fog[1]; this.scene.fog.far = t.fog[2];
    lin(t.sky[0], t.skyK, this.skyU.uTop.value); lin(t.sky[1], t.skyK, this.skyU.uMid.value); lin(t.sky[2], t.skyK, this.skyU.uHor.value); lin(t.sky[3], t.skyK, this.skyU.uGlow.value);
    this.skyU.uStars.value = t.stars; this.skyU.uGlowK.value = t.sun.inside ? 0.1 : 1; this.skyU.uSun.value.set(...t.sun.dir).normalize();
    const a = this.arena; lin(t.ext[0], t.ext[1], a.extMat.color); lin(t.green[0], t.green[1], a.greenMat.color); lin(t.lit[0], t.lit[1], a.litMat.color);
    for (const k in a.interior) lin(k === 'truss' || k === 'deck' ? t.roof[0] : t.tint[0], k === 'truss' ? t.roof[1] * 1.45 : k === 'deck' ? t.roof[1] : t.tint[1], a.interior[k].color);
    lin(t.floor[0], t.floor[1], a.floorMat.color); a.mirrorU.uReflect.value = t.reflect; a.setFloods(...t.flood);
    this.shafts.visible = this.shaftsOn && t.shaft[1] > 0; this.cones.visible = this.shaftsOn && t.cone > 0;
    if (this.shafts.visible) { this.shafts.geometry.dispose(); this.shafts.geometry = this.shaftGeometry(t.sun.dir); lin(t.shaft[0], 1, this.shafts.material.uniforms.uCol.value); this.shafts.material.uniforms.uK.value = t.shaft[1]; }
    lin(t.flood[0], 1, this.cones.material.uniforms.uCol.value); this.cones.material.uniforms.uK.value = t.cone;
  }
  /** Orthographic shadow box = the hall interior seen along the light, so nothing indoors is ever outside it. */
  fitSun(s) {
    const d = new THREE.Vector3(...s.dir).normalize(), cam = this.sun.shadow.camera, dist = s.inside ? 10.35 / d.y : 60;
    this.sun.target.position.set(0, 0, 0); this.sun.position.copy(d).multiplyScalar(dist); this.sun.updateMatrixWorld(); this.sun.target.updateMatrixWorld();
    const m = new THREE.Matrix4().lookAt(this.sun.position, this.sun.target.position, cam.up).setPosition(this.sun.position).invert(), v = new THREE.Vector3();
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z1 = 0; const X = s.inside ? 14 : HALL.X, Z = s.inside ? 19 : HALL.Z, Y = s.inside ? 4 : 8;
    for (const x of [-X, X]) for (const y of [0, Y]) for (const z of [-Z, Z]) { v.set(x, y, z).applyMatrix4(m); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); z1 = Math.max(z1, -v.z); }
    cam.left = x0; cam.right = x1; cam.bottom = y0; cam.top = y1; cam.near = 0.1; cam.far = z1 + 2; cam.updateProjectionMatrix(); this.sun.shadow.needsUpdate = true;
  }
  update(dt) { this.t += dt; this.shafts.material.uniforms.uT.value = this.t; }
}
