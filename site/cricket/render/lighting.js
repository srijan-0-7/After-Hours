// Moods, the lights others use, the shared environment shading library and the sun shadows (static far map + moving near map).
import { lin } from './textures.js';
const THREE = globalThis.THREE;

/* az/el in degrees (az 0 = -z, positive to the right); disk = where the sun or moon is drawn, sun = where light comes from (a little higher, so the trees do not black out the pitch) */
export const TIMES = {
  morning: {
    exposure: 1.0, sun: [0xffe9cc, 1.5, 62, 24], disk: [62, 17], hemi: [0xb9cfe4, 0x66745c, 0.95], fills: [[0xbcd4ee, 0.25, -120, 40], [0xffffff, 0, 0, 40]],
    sky: [0x6f9cc9, 0xaccbe2, 0xdbe7ee, 0xffeccf], skyK: 1.0, glow: 0.5, diskK: 5, stars: 0, moon: 0, streak: [0xffffff, 0.12], cloud: [0xffffff, 0xb4c6d8, 0.25],
    fog: 0.0105, haze: 0.75, mow: 0.35, lamp: 0.25, windows: 0.12, flood: 0, pool: 0, motes: 0, bloom: [1.05, 0.22], rays: 0.12, grade: { sat: 0.86, lift: [0.008, 0.012, 0.018], gain: [0.98, 1.0, 1.03], vig: 0.16 },
  },
  afternoon: {
    exposure: 0.8, sun: [0xfff0d2, 2.7, 48, 50], disk: [48, 40], hemi: [0x9cc4f2, 0x5f7040, 0.7], fills: [[0xbfdcff, 0.18, -140, 40], [0xffffff, 0, 0, 40]],
    sky: [0x1f6fd0, 0x58a6ea, 0xb4dcf5, 0xfff6e0], skyK: 1.0, glow: 0.35, diskK: 8, stars: 0, moon: 0, streak: [0xffffff, 0.05], cloud: [0xffffff, 0xa9bdd6, 1],
    fog: 0.0016, haze: 0.4, mow: 1, lamp: 0, windows: 0, flood: 0, pool: 0, bloom: [1.35, 0.16], rays: 0.06, grade: { sat: 1.24, lift: [0, 0, 0.004], gain: [1.01, 1.01, 0.99], vig: 0.16 },
  },
  golden: {
    exposure: 0.92, sun: [0xffad6a, 3.0, -17, 19], disk: [-15, 9.0], hemi: [0xb79ab8, 0x6a5038, 0.62], fills: [[0xffb98a, 0.42, 150, 35], [0xffffff, 0, 0, 40]],
    sky: [0x8f86bf, 0xf29a8c, 0xffa04c, 0xff9038], skyK: 1.0, glow: 1.2, diskK: 16, stars: 0, moon: 0, streak: [0xff9f8a, 0.22], cloud: [0xffc2a4, 0xd98f92, 1],
    fog: 0.0019, haze: 1.6, mow: 0.6, lamp: 0.6, windows: 0.55, flood: 0, pool: 0, bloom: [1.25, 0.26], rays: 0.42, grade: { sat: 1.07, lift: [0.006, 0.002, 0.003], gain: [1.03, 1.0, 0.95], vig: 0.24 },
  },
  blue: {
    exposure: 1.2, sun: [0xb4bbe8, 0.42, -30, 40], disk: [-24, -3], hemi: [0x5e6a9c, 0x33343c, 0.55], fills: [[0xffa070, 0.10, -20, 14], [0x7f8cff, 0.12, 140, 40]],
    sky: [0x1b2458, 0x41467f, 0x8a5f7c, 0xf0805a], skyK: 0.5, glow: 0.6, diskK: 0, stars: 0.25, moon: 0, streak: [0x25264e, 0.6], cloud: [0x5a4a7a, 0x2b2c56, 0],
    fog: 0.0026, haze: 0.3, mow: 0.3, lamp: 1, windows: 1, flood: 0.35, pool: 0, bloom: [0.9, 0.42], rays: 0, grade: { sat: 1.04, lift: [0.003, 0.004, 0.014], gain: [1.0, 1.0, 1.04], vig: 0.3 },
  },
  night: {
    exposure: 0.92, sun: [0xf4f4ea, 1.5, 33, 44], disk: [24, 27], hemi: [0x4c5f92, 0x2a3324, 0.22], fills: [[0xf0f4ff, 0.42, -42, 32], [0xf0f4ff, 0.4, 170, 34]],
    sky: [0x050a1c, 0x0a1430, 0x14213f, 0x1c2c50], skyK: 0.7, glow: 0, diskK: 0, stars: 1, moon: 1, streak: [0x18233f, 0.45], cloud: [0x26345a, 0x121b33, 0],
    fog: 0.0030, haze: 0.2, mow: 0.45, lamp: 1, windows: 1, flood: 1, pool: 1, bloom: [1.0, 0.4], rays: 0, grade: { sat: 1.16, lift: [0, 0.002, 0.007], gain: [0.98, 1.0, 1.03], vig: 0.36 },
  },
  christmas: {
    exposure: 1.05, sun: [0xffe2c0, 0.75, 28, 46], disk: [-20, 24], hemi: [0x65618c, 0x4a3524, 0.46], fills: [[0xffc48c, 0.24, -60, 26], [0xffd0a4, 0.22, 160, 30]],
    sky: [0x0c1230, 0x20264a, 0x6a4a50, 0xd07a48], skyK: 0.5, glow: 0.45, diskK: 0, stars: 0.9, moon: 0, streak: [0x1b2038, 0.8], cloud: [0x3a3850, 0x181c30, 0.0],
    fog: 0.0026, haze: 0.4, mow: 0.25, lamp: 1, windows: 1, flood: 0.3, pool: 0.85, xmas: 1, bloom: [0.85, 0.55], rays: 0, grade: { sat: 1.08, lift: [0.006, 0.003, 0.003], gain: [1.04, 1.0, 0.95], vig: 0.34 },
  },
};
export const dirOf = (az, el, o = new THREE.Vector3()) => { const a = az * Math.PI / 180, e = el * Math.PI / 180; return o.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); };
export const LAMPS = 6;

/** Shared by every environment material: envLight(), envFog(), skyBase(). */
export const ENV = `
#include <packing>
uniform vec3 uSunDir,uSunCol,uHemS,uHemG,uF1d,uF1c,uF2d,uF2c,uSkT,uSkM,uSkH,uSkG,uDisk; uniform float uSkyK,uGlow,uFogD,uHaze,uPool,uNearOn;
uniform sampler2D tNear,tFar; uniform mat4 uMNear,uMFar; uniform vec2 uNearPx,uFarPx; uniform vec4 uLampP[${LAMPS}]; uniform vec3 uLampC[${LAMPS}]; uniform float uLampOn;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float h31(vec3 p){ p=fract(p*vec3(.1031,.11369,.13787)); p+=dot(p,p.yzx+19.19); return fract((p.x+p.y)*p.z); }
vec3 skyBase(vec3 d){ float y=max(d.y,0.); vec3 c=mix(uSkH,uSkM,smoothstep(0.,.26,y)); c=mix(c,uSkT,smoothstep(.14,.75,y));
  float g=max(dot(d,uDisk),0.); float g2=g*g,g4=g2*g2,g8=g4*g4,g16=g8*g8; c+=uSkG*(g4*g2*.35+g16*g16*g8*.75)*uGlow; return c*uSkyK; }
vec3 envFog(vec3 c,vec3 w){ vec3 v=w-cameraPosition; float l=length(v); vec3 d=v/l; float g=max(dot(d,uDisk),0.),g2=g*g,g4=g2*g2; g=g4*g4*g4*g2; float f=1.-exp(-l*uFogD*(1.+g*uHaze)*exp(-max(cameraPosition.y,max(w.y,0.))*.018)); float hz=length(d.xz); vec3 fc=mix(uSkH*uSkyK*.8,skyBase(normalize(vec3(d.x/max(hz,1e-3),.03+max(d.y,0.)*.5,d.z/max(hz,1e-3)))),hz*hz); return mix(c,fc,clamp(f,0.,.97)); }
float cmpN(vec2 u,float z){ return step(z,unpackRGBAToDepth(texture2D(tNear,u))); }
float cmpF(vec2 u,float z){ return step(z,texture2D(tFar,u).r); }
float farShadow(vec3 w){ vec3 p=(uMFar*vec4(w,1.)).xyz; if(p.x<.002||p.y<.002||p.x>.998||p.y>.998||p.z>1.)return 1.;
#ifdef CHEAP
  return cmpF(p.xy,p.z);
#endif
  vec2 t=p.xy/uFarPx-.5,f=fract(t),b=(floor(t)+.5)*uFarPx;
  float a0=cmpF(b,p.z),a1=cmpF(b+vec2(uFarPx.x,0.),p.z),a2=cmpF(b+vec2(0.,uFarPx.y),p.z),a3=cmpF(b+uFarPx,p.z); return mix(mix(a0,a1,f.x),mix(a2,a3,f.x),f.y); }
float sunShadow(vec3 w,vec3 n){ float nl=dot(n,uSunDir);
#ifdef NEAR_SHADOW
  vec3 p=(uMNear*vec4(w+n*.02,1.)).xyz; vec2 e=min(p.xy,1.-p.xy); if(uNearOn>.5&&min(e.x,e.y)>.004&&p.z<1.&&p.z>0.){ float z=p.z-.0006; vec2 t=p.xy/uNearPx-.5,f=fract(t),b=(floor(t)+.5)*uNearPx; float s=0.;
#ifdef CHEAP
    return mix(mix(cmpN(b,z),cmpN(b+vec2(uNearPx.x,0.),z),f.x),mix(cmpN(b+vec2(0.,uNearPx.y),z),cmpN(b+uNearPx,z),f.x),f.y);
#endif
    for(int j=-1;j<=2;j++){ float wy=j==-1?1.-f.y:j==2?f.y:1.; for(int i=-1;i<=2;i++){ float wx=i==-1?1.-f.x:i==2?f.x:1.; s+=wx*wy*cmpN(b+vec2(float(i),float(j))*uNearPx,z); } } return s/9.; }
#endif
  return farShadow(w+n*.14); }
float pool(vec3 w){ return mix(1.,.04+.96*(1.-smoothstep(.45,1.65,length(vec2(w.x/40.,w.z/60.)))),uPool); }
/* ao darkens the sky light, tr = share of light that passes through leaves and grass */
float gSh=1.;
vec3 envLight(vec3 w,vec3 n,float ao,float tr){ float s=gSh=sunShadow(w,n),nl=dot(n,uSunDir),pl=pool(w);
  vec3 L=mix(uHemG,uHemS,n.y*.5+.5)*ao; L+=uSunCol*s*pl*mix(max(nl,0.),.5+.5*abs(nl),tr*.55); L+=(uF1c*max(dot(n,uF1d),0.)+uF2c*max(dot(n,uF2d),0.))*(.35+.65*ao)*pl;
  if(uLampOn>0.)for(int i=0;i<${LAMPS};i++){ vec3 v=uLampP[i].xyz-w; float d2=dot(v,v),r=uLampP[i].w; if(d2<r*r){ float d=sqrt(d2),a=1.-d/r; L+=uLampC[i]*a*a*(.35+.65*max(dot(n,v/d),0.))*(.4+.6*ao); } } return L; }
`;
export const OUT = `
#include <tonemapping_fragment>
#include <encodings_fragment>
`;

export class Lighting {
  constructor(scene, renderer, q) {
    this.scene = scene; this.r = renderer; const V3 = () => new THREE.Vector3(), C = () => new THREE.Color();
    this.group = new THREE.Group(); scene.add(this.group); scene.fog = new THREE.FogExp2(0, 0.003);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); this.sun = new THREE.DirectionalLight(0xffffff, 1); this.f1 = new THREE.DirectionalLight(0xffffff, 0); this.f2 = new THREE.DirectionalLight(0xffffff, 0);
    this.sun.castShadow = true; Object.assign(this.sun.shadow, { bias: -0.0005, normalBias: 0.02, radius: 1.4 }); this.group.add(this.hemi, this.sun, this.sun.target, this.f1, this.f2);
    this.U = { uSunDir: { value: V3() }, uSunCol: { value: C() }, uHemS: { value: C() }, uHemG: { value: C() }, uF1d: { value: V3() }, uF1c: { value: C() }, uF2d: { value: V3() }, uF2c: { value: C() }, uSkT: { value: C() }, uSkM: { value: C() }, uSkH: { value: C() }, uSkG: { value: C() }, uDisk: { value: V3() },
      uSkyK: { value: 1 }, uGlow: { value: 1 }, uFogD: { value: 0 }, uHaze: { value: 0 }, uPool: { value: 0 }, uNearOn: { value: 0 }, tNear: { value: null }, tFar: { value: null }, uMNear: { value: new THREE.Matrix4() }, uMFar: { value: new THREE.Matrix4() }, uNearPx: { value: new THREE.Vector2() }, uFarPx: { value: new THREE.Vector2() },
      uLampP: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4(0, -999, 0, 1)) }, uLampC: { value: Array.from({ length: LAMPS }, C) }, uTime: { value: 0 }, uFlood: { value: 0 }, uLampK: { value: 0 }, uWin: { value: 0 }, uMow: { value: 0 }, uXmas: { value: 0 }, uLampOn: { value: 0 } };
    this.lampBase = []; this.casters = []; this.focus = V3(); this._v = V3(); this._w = V3(); this._m = new THREE.Matrix4();
    this.farCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.5, 420); this.farScene = new THREE.Scene(); this.farScene.matrixAutoUpdate = false;
    this.bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
    this.depthMat = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, fog: false });
    // a full-screen "caster" that copies the static depth into three's own shadow map, so every material in the scene receives the shade of the trees and buildings
    this.copyU = { t: { value: null }, uS: { value: V3() }, uT: { value: V3() } };
    this.copyMat = new THREE.ShaderMaterial({ uniforms: this.copyU, side: THREE.DoubleSide, vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `#include <packing>
      uniform sampler2D t; uniform vec3 uS,uT; varying vec2 vP; void main(){ vec2 u=(vP*uS.xy+uT.xy)*.5+.5; if(u.x<0.||u.y<0.||u.x>1.||u.y>1.)discard; float d=texture2D(t,u).r; if(d>.9999)discard; float z=clamp(((d*2.-1.)-uT.z)/uS.z*.5+.5,0.,1.); gl_FragDepth=z; gl_FragColor=packDepthToRGBA(z); }` });
    this.hideMat = new THREE.ShaderMaterial({ vertexShader: 'void main(){ gl_Position=vec4(2.,2.,2.,1.); }', fragmentShader: 'void main(){ discard; }', depthWrite: false, colorWrite: false, side: THREE.DoubleSide });
    this.copy = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.hideMat); this.copy.castShadow = true; this.copy.frustumCulled = false; this.copy.customDepthMaterial = this.copyMat; this.group.add(this.copy);
    this.setQuality(q);
  }
  setQuality(q) {
    this.q = q; const s = this.sun.shadow; if (s.mapSize.x !== q.shadow) { s.mapSize.set(q.shadow, q.shadow); if (s.map) { s.map.dispose(); s.map = null; } } this.U.uNearPx.value.set(1 / q.shadow, 1 / q.shadow);
    if (!this.far || this.far.width !== q.far) { this.freeFar(); this.far = new THREE.WebGLRenderTarget(q.far, q.far, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.far.depthTexture = new THREE.DepthTexture(q.far, q.far, THREE.UnsignedIntType); this.U.tFar.value = this.copyU.t.value = this.far.depthTexture; this.U.uFarPx.value.set(1 / q.far, 1 / q.far); }
    if (this.name) this.apply(this.name);
  }
  freeFar() { if (this.far) { this.far.depthTexture.dispose(); this.far.dispose(); this.far = null; } }
  /** lamps = [[x,y,z,radius,hex,strength]...], lit in the evening moods */
  setLamps(list) { this.lampBase = list; }
  apply(name) {
    const t = this.cur = TIMES[name] || TIMES.golden, U = this.U; this.name = TIMES[name] ? name : 'golden';
    const s = t.sun; dirOf(s[2], s[3], U.uSunDir.value); lin(s[0], s[1], U.uSunCol.value); lin(s[0], 1, this.sun.color); this.sun.intensity = s[1];
    lin(t.hemi[0], t.hemi[2], U.uHemS.value); lin(t.hemi[1], t.hemi[2], U.uHemG.value); lin(t.hemi[0], 1, this.hemi.color); lin(t.hemi[1], 1, this.hemi.groundColor); this.hemi.intensity = t.hemi[2];
    [[this.f1, U.uF1c, U.uF1d], [this.f2, U.uF2c, U.uF2d]].forEach(([l, c, d], i) => { const f = t.fills[i]; lin(f[0], f[1], c.value); lin(f[0], 1, l.color); l.intensity = f[1]; dirOf(f[2], f[3], d.value); l.position.copy(d.value).multiplyScalar(50); });
    lin(t.sky[0], 1, U.uSkT.value); lin(t.sky[1], 1, U.uSkM.value); lin(t.sky[2], 1, U.uSkH.value); lin(t.sky[3], 1, U.uSkG.value); U.uSkyK.value = t.skyK; U.uGlow.value = t.glow; dirOf(t.disk[0], t.disk[1], U.uDisk.value);
    U.uFogD.value = t.fog; U.uHaze.value = t.haze; U.uPool.value = t.pool; U.uFlood.value = t.flood; U.uLampK.value = t.lamp; U.uWin.value = t.windows; U.uMow.value = t.mow; U.uXmas.value = t.xmas || 0;
    this.scene.fog.density = t.fog * 0.8; lin(t.sky[2], t.skyK * 0.9, this.scene.fog.color);
    U.uLampOn.value = t.lamp > 0 && this.lampBase.some(Boolean) ? 1 : 0; for (let i = 0; i < LAMPS; i++) { const l = this.lampBase[i]; if (l) { U.uLampP.value[i].set(l[0], l[1], l[2], l[3]); lin(l[4], l[5] * t.lamp, U.uLampC.value[i]); } else U.uLampP.value[i].set(0, -999, 0, 1); }
    this.renderFar();
  }
  /** Everything static that throws shade, drawn once per mood into one depth map. */
  renderFar() {
    if (!this.casters.length) return; const c = this.farCam, d = this.U.uSunDir.value, r = this.r, R = 112; c.position.copy(d).multiplyScalar(210); c.lookAt(0, 0, 0); c.left = -R; c.right = R; const v = Math.min(R, R * d.y + 24 * Math.sqrt(1 - d.y * d.y) + 6); c.top = v; c.bottom = -v; c.updateProjectionMatrix(); c.updateMatrixWorld();
    const keep = this.casters.map((m) => [m.material, m.parent, m.visible]); this.farScene.overrideMaterial = this.depthMat; for (const m of this.casters) { m.updateWorldMatrix(true, false); m.matrixAutoUpdate = false; this.farScene.children.push(m); }
    const au = this.farScene.matrixWorldAutoUpdate; this.farScene.matrixWorldAutoUpdate = false; const sh = r.shadowMap.autoUpdate, sn = r.shadowMap.needsUpdate; r.shadowMap.autoUpdate = r.shadowMap.needsUpdate = false; r.setRenderTarget(this.far); r.clear(); r.render(this.farScene, c); r.setRenderTarget(null); r.shadowMap.autoUpdate = sh; r.shadowMap.needsUpdate = sn; this.farScene.matrixWorldAutoUpdate = au;
    this.farScene.children.length = 0; keep.forEach(([, , vis], i) => { this.casters[i].visible = vis; });
    this.farVP = new THREE.Matrix4().multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); this.U.uMFar.value.copy(this.bias).multiply(this.farVP);
  }
  /** The moving shadow box: snapped to whole texels, so edges never crawl. */
  follow(camera) {
    const q = this.q, cam = this.sun.shadow.camera, d = this.U.uSunDir.value, B = q.box, e = camera.matrixWorld.elements, f = this._v.set(-e[8], 0, -e[10]); if (f.lengthSq() > 1e-6) f.normalize(); const p = this.focus.set(e[12], 0, e[14]).addScaledVector(f, B * 0.36);
    const vh = Math.min(B, B * d.y + 5), m = this._m.lookAt(d, this._w.set(0, 0, 0), cam.up), E = m.elements, tx = (2 * B) / q.shadow, ty = (2 * vh) / q.shadow;
    const px = p.x * E[0] + p.y * E[1] + p.z * E[2], py = p.x * E[4] + p.y * E[5] + p.z * E[6], sx = Math.round(px / tx) * tx - px, sy = Math.round(py / ty) * ty - py; p.x += E[0] * sx + E[4] * sy; p.y += E[1] * sx + E[5] * sy; p.z += E[2] * sx + E[6] * sy;
    this.sun.target.position.copy(p); this.sun.position.copy(d).multiplyScalar(150).add(p); this.sun.updateMatrixWorld(); this.sun.target.updateMatrixWorld();
    if (cam.right !== B || cam.top !== vh) { cam.left = -B; cam.right = B; cam.top = vh; cam.bottom = -vh; cam.near = 1; cam.far = 300; cam.updateProjectionMatrix(); }
    if (!this.farVP) return; cam.position.copy(this.sun.position); cam.lookAt(p); cam.updateMatrixWorld(); // the same light axes for both maps, so one scale and offset maps near to far
    const c = this.farCam, S = this.copyU.uS.value, T = this.copyU.uT.value; S.set(B / c.right, vh / c.top, (cam.far - cam.near) / (c.far - c.near)); T.copy(this.sun.position).applyMatrix4(this.farVP); const nz = -(cam.far + cam.near) / (cam.far - cam.near); T.z -= S.z * nz;
  }
  /** After three has drawn its shadow map. */
  bind() { const s = this.sun.shadow; if (s.map) { this.U.tNear.value = s.map.texture; this.U.uMNear.value.copy(s.matrix); this.U.uNearOn.value = 1; } }
  dispose() { this.freeFar(); if (this.sun.shadow.map) this.sun.shadow.map.dispose(); this.sun.dispose(); this.depthMat.dispose(); this.copyMat.dispose(); this.hideMat.dispose(); this.copy.geometry.dispose(); }
}
