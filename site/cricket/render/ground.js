// The playing field: level inside the rope, eased into the real terrain outside; turf, clay, chalk, tufts, rope and footmarks.
import { PITCH, GROUND } from '../core/config.js';
import { lawnTexture, clayTextures, CLAY, CLAY_X, CLAY_Z, canvasTexture, lin, smooth, rng, hash2 } from './textures.js';
import { ENV, OUT } from './lighting.js';
import { N, R, H, YB, GND, UNK } from './blocks.js';
const THREE = globalThis.THREE;
export const EASE = 17;                                               // how far outside the rope the land is smoothed
/** Metres outside the rope (negative inside). */
export const ropeDist = (x, z) => { const a = GROUND.RX, b = GROUND.RZ, k0 = Math.hypot(x / a, z / b), k1 = Math.hypot(x / (a * a), z / (b * b)); return k0 < 1e-4 ? -a : k0 * (k0 - 1) / k1; };

export class Ground {
  constructor(scene, env, q, aniso) {
    this.group = new THREE.Group(); scene.add(this.group); this.env = env; this.q = q; this.aniso = aniso; this.kind = 'balanced'; this.lawn = lawnTexture(aniso); this.u = { ...env, tLawn: { value: this.lawn }, tClay: { value: null }, tClayN: { value: null }, tSpot: { value: null }, uGreen: { value: new THREE.Vector3(1, 1, 1) } };
  }
  /** Clears the field in the block volume, hides the land that the smooth mesh replaces and works out its heights. */
  carve(V, K) {
    const G = this.g = new Int8Array(N * N).fill(99), inF = this.inF = new Uint8Array(N * N), moss = this.moss = new Uint8Array(N * N * 4), at = (i, y) => V[i * H + y - YB]; let i = 0;
    for (let z = 0; z < N; z++) for (let x = 0; x < N; x++, i++) {
      const d = ropeDist(x - R, z - R); let top = 99, trunk = false, low = 0, high = 0; for (let y = H + YB - 1; y >= -6; y--) { const id = at(i, y); if (!id) continue; if (K.leaf[id]) { if (y < 3) low = 1; else high = 1; continue; } if (K.log[id]) { trunk = true; continue; } if (K.plant[id] || id === UNK) continue; top = y; break; }
      if (d < 1.6) { const tid = top === 99 ? 0 : at(i, top); for (let y = YB; y < 0; y++) V[i * H + y - YB] = GND; for (let y = 0; y < (d < 0 ? H + YB : 4); y++) V[i * H + y - YB] = 0; G[i] = d < 0.4 ? 0 : K.earth[tid] ? top + 1 : 99; inF[i] = 1; const fb = (Math.floor((x - R + 2) / 4) + Math.floor((z - R + 2) / 4)) & 1; moss[i * 4] = K.earth[tid] ? (tid === K.moss ? 255 : 0) : fb * 255; continue; }
      const id = top === 99 ? 0 : at(i, top), earth = top !== 99 && top < 5 && K.earth[id]; if (earth) { G[i] = top + 1; moss[i * 4] = id === K.moss ? 255 : 0; }
      if (x > R + 35 && x < R + 49 && z > R - 25 && z < R + 1) for (let y = 0; y < 5; y++) if (K.plant[at(i, y)]) V[i * H + y - YB] = 0;
      if (d < 7 && low && !high && !trunk) for (let y = -4; y < 4; y++) if (K.leaf[at(i, y)]) V[i * H + y - YB] = 0;
      if (d < EASE && (earth || top === 99)) inF[i] = trunk && top === 99 ? 2 : 1;
    }
    for (let pass = 0; pass < 24; pass++) { let left = 0; const s = G.slice(); for (let z = 1; z < N - 1; z++) for (let x = 1; x < N - 1; x++) { const c = z * N + x; if (s[c] !== 99) continue; let a = 0, n = 0; for (const o of [1, -1, N, -N]) if (s[c + o] !== 99) { a += s[c + o]; n++; } if (n) G[c] = Math.round(a / n); else left++; } if (!left) break; }
    for (let c = 0; c < N * N; c++) { if (G[c] === 99) G[c] = 0; if (!inF[c]) continue; const d = ropeDist((c % N) - R, ((c / N) | 0) - R); if (d < 1.6) continue; const trunk = inF[c] === 2; let log = 0; if (trunk) for (let y = -3; y < 8 && !log; y++) if (K.log[at(c, y)]) log = at(c, y); for (let y = YB; y < G[c]; y++) { const id = at(c, y); if (id === UNK || K.earth[id] || K.cube[id] && !K.log[id] && !K.leaf[id]) V[c * H + y - YB] = log && y >= -3 ? log : GND; } }
    const B = new Float32Array(N * N); for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { let a = 0, n = 0; for (let j = -2; j <= 2; j++) for (let k = -2; k <= 2; k++) { const X = x + k, Z = z + j; if (X < 0 || Z < 0 || X >= N || Z >= N) continue; a += G[Z * N + X]; n++; } B[z * N + x] = a / n; }
    const Y = this.h = new Float32Array((N + 1) * (N + 1)); for (let z = 1; z < N; z++) for (let x = 1; x < N; x++) { const X = x - R - 0.5, Z = z - R - 0.5, d = ropeDist(X, Z), c = z * N + x, t = smooth(1.2, 10, d), a = (B[c] + B[c - 1] + B[c - N] + B[c - N - 1]) / 4, r = (G[c] + G[c - 1] + G[c - N] + G[c - N - 1]) / 4; Y[z * (N + 1) + x] = t * (a + (r - a) * smooth(8, 15, d)); }
  }
  /** Ground height in the cricket frame. */
  height(x, z) { const X = x + R + 0.5, Z = z + R + 0.5, i = Math.floor(X), j = Math.floor(Z); if (i < 1 || j < 1 || i >= N - 1 || j >= N - 1) return 0; if (!this.inF[j * N + i]) return this.g[j * N + i]; const u = X - i, v = Z - j, w = N + 1, a = this.h[j * w + i], b = this.h[j * w + i + 1], c = this.h[j * w + w + i], d = this.h[j * w + w + i + 1]; return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v; }
  shader() {
    return `${ENV}
      uniform sampler2D tLawn,tClay,tClayN,tMoss; uniform float uMow; uniform vec3 uGreen;
      float line(float d,float w){ float a=fwidth(d)*.75+.0015; return 1.-smoothstep(w*.5-a,w*.5+a,abs(d)); }
      float box1(float v,float a,float b){ float f=fwidth(v)*.75+.0015; return smoothstep(a-f,a+f,v)*(1.-smoothstep(b-f,b+f,v)); }
      vec3 turf(vec2 p,out vec4 l){ l=texture2D(tLawn,p/32.); vec4 l2=texture2D(tLawn,p.yx/147.+.37); float m=texture2D(tMoss,(p+${(R + 0.5).toFixed(1)})/${N}.).r; float d=length(p/vec2(${GROUND.RX}.,${GROUND.RZ}.)); float ins=1.-smoothstep(.985,1.0,d);
        float st=smoothstep(-.08,.08,sin((p.x+2.)*0.7854)); vec3 c=vec3(.092,.215,.034); c=mix(c,vec3(.125,.192,.031),m*.5); c*=mix(1.,mix(.72,1.3,st),uMow*ins); c*=l.r*1.34*(.82+.42*l2.r); float dry=smoothstep(.60,.80,l2.r+l.a*.12); c=mix(c,vec3(.23,.215,.07)*l.r*1.3,dry*.38); return c*uGreen; }
      float chalk(vec2 p){ vec2 q=vec2(abs(p.x),abs(p.y)); float s=${PITCH.HALF.toFixed(4)}; float c=0.; c=max(c,line(q.y-s,.05)*box1(q.x,-1.,${(PITCH.RETURN + 0.025).toFixed(4)})); c=max(c,line(q.y-${(PITCH.HALF - PITCH.POP).toFixed(4)},.05)*box1(q.x,-1.,1.83)); c=max(c,line(q.x-${PITCH.RETURN.toFixed(4)},.05)*box1(q.y,${(PITCH.HALF - PITCH.POP - 0.025).toFixed(4)},${(PITCH.HALF + 1.22).toFixed(4)})); return c; }`;
  }
  build() {
    const w = N + 1, id = new Int32Array(w * w).fill(-1), P = [], ix = [], V = (x, z) => { const k = z * w + x; if (id[k] < 0) { id[k] = P.length / 3; P.push(x - R - 0.5, this.h[k], z - R - 0.5); } return id[k]; };
    for (let z = 1; z < N - 1; z++) for (let x = 1; x < N - 1; x++) { if (!this.inF[z * N + x]) continue; const a = V(x, z), b = V(x + 1, z), c = V(x + 1, z + 1), d = V(x, z + 1); if ((x + z) & 1) ix.push(a, d, c, a, c, b); else ix.push(a, d, b, d, c, b);
      for (const [o, p, q] of [[1, b, c], [-1, d, a], [N, c, d], [-N, a, b]]) if (!this.inF[z * N + x + o]) { const n = P.length / 3; for (const k of [p, q]) P.push(P[k * 3], P[k * 3 + 1] - 1.6, P[k * 3 + 2]); ix.push(p, q, n + 1, p, n + 1, n, p, n + 1, q, p, n, n + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals();
    const m = this.mossTex = new THREE.DataTexture(this.moss, N, N, THREE.RGBAFormat); m.magFilter = m.minFilter = THREE.NearestFilter; m.needsUpdate = true; this.u.tMoss = { value: m };
    this.mat = new THREE.ShaderMaterial({ uniforms: this.u, defines: { NEAR_SHADOW: 1 }, extensions: { derivatives: true }, vertexShader: 'varying vec3 vW; varying vec3 vN; void main(){ vN=normal; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: `${this.shader()}
      varying vec3 vW; varying vec3 vN; void main(){ vec2 p=vW.xz; vec4 l; vec3 c=turf(p,l); vec3 n=normalize(normalize(vN)+vec3((l.g-.5)*.75,0.,(l.b-.5)*.75)); float ao=.72+.28*l.a, tr=.5, spec=0.; float dist=length(cameraPosition-vW);
        vec2 q=abs(p); if(q.x<${CLAY_X.toFixed(2)}&&q.y<${CLAY_Z.toFixed(2)}){ vec2 uv=p/vec2(${(CLAY_X * 2).toFixed(2)},${(CLAY_Z * 2).toFixed(2)})+.5; vec4 k=texture2D(tClay,uv); vec3 nn=texture2D(tClayN,uv).rgb; float cv=k.a; vec3 cn=normalize(vec3((nn.r*255.-128.)/62.*.55,1.,(nn.g*255.-128.)/62.*.55)); c=mix(c,k.rgb,cv); n=normalize(mix(n,cn,cv)); ao=mix(ao,clamp(.45+.95*nn.b,0.,1.1),cv); tr=mix(tr,.30,cv); spec=cv; }
        float ch=chalk(p); if(ch>0.){ float wear=l.r*.5+texture2D(tLawn,p*1.7).r*.55; float w=ch*smoothstep(.36,.62,wear+.1); c=mix(c,vec3(.80,.79,.75),w*.93); n=normalize(mix(n,vec3(0.,1.,0.),w*.6)); ao=mix(ao,1.,w); }
        vec3 L=envLight(vW,n,ao,tr); vec3 col=c*L; if(spec>0.){ vec3 v=normalize(cameraPosition-vW),h=normalize(v+uSunDir); col+=uSunCol*pow(max(dot(n,h),0.),22.)*.05*spec*gSh*pool(vW); }
        gl_FragColor=vec4(envFog(col,vW),1.); ${OUT} }` });
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.name = 'field'; this.group.add(this.mesh);
    const o = new THREE.Mesh(new THREE.RingGeometry(150, 1100, 64, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: 'varying vec3 vW; void main(){ vW=position-vec3(0.,7.,0.); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }', fragmentShader: `${ENV} varying vec3 vW; void main(){ vec3 d=normalize(vW-cameraPosition); vec3 c=envFog(vec3(.05,.10,.03)*(uHemS+uSunCol*.3*(1.-uPool)),vW); gl_FragColor=vec4(mix(c,skyBase(normalize(vec3(d.x,.02,d.z))),smoothstep(260.,950.,length(vW.xz-cameraPosition.xz))),1.); ${OUT} }` })); this.group.add(o);
    this.rope(); this.marks(); this.tufts();
  }
  async setPitch(kind, tick) { this.kind = CLAY[kind] ? kind : 'balanced'; const job = this.job = {}, t = await clayTextures(this.kind, this.q.clay, this.aniso); if (tick) await tick(1); if (this.dead || this.job !== job) { t.map.dispose(); t.norm.dispose(); return; } this.freeClay(); this.u.tClay.value = t.map; this.u.tClayN.value = t.norm; }
  freeClay() { for (const k of ['tClay', 'tClayN']) if (this.u[k].value) { this.u[k].value.dispose(); this.u[k].value = null; } }
  rope() {
    const n = 220, r = GROUND.ROPE_R, P = [], C = [], ix = [], M = 6; // short thick lengths with a dark joint, as in the top-down picture
    const pt = (t) => [Math.cos(t) * GROUND.RX, Math.sin(t) * GROUND.RZ]; let acc = 0; const T = [0]; for (let i = 1; i <= 4000; i++) { const a = pt((i - 1) / 4000 * Math.PI * 2), b = pt(i / 4000 * Math.PI * 2); acc += Math.hypot(a[0] - b[0], a[1] - b[1]); T.push(acc); } const inv = (s) => { let a = 0, b = 4000; while (b - a > 1) { const m = (a + b) >> 1; if (T[m] < s) a = m; else b = m; } return (a + (s - T[a]) / (T[b] - T[a] || 1)) / 4000 * Math.PI * 2; };
    for (let i = 0; i < n; i++) for (const [s, k, c] of [[0.012, 0.8, 0.5], [0.06, 1, 1], [0.94, 1, 1], [0.988, 0.8, 0.5]]) { const t = inv((i + s) / n * acc), [x, z] = pt(t), nx = Math.cos(t) / GROUND.RX, nz = Math.sin(t) / GROUND.RZ, l = Math.hypot(nx, nz), b = P.length / 3; for (let j = 0; j < M; j++) { const a = j / M * 6.283 + 0.52, e = Math.cos(a) * r * 1.15 * k; P.push(x + nx / l * e, GROUND.ROPE_H / 2 + Math.sin(a) * r * k * 0.95 + 0.012, z + nz / l * e); C.push(c); } if (s > 0.02) for (let j = 0; j < M; j++) { const a = b + j, d = b + (j + 1) % M; ix.push(a, d, d - M, a, d - M, a - M); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 1)); g.setIndex(ix); g.computeVertexNormals();
    this.ropeMesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, side: THREE.DoubleSide, vertexShader: 'attribute float aC; varying float vC; varying vec3 vW; varying vec3 vN; void main(){ vC=aC; vN=normal; vW=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }', fragmentShader: `${ENV} varying float vC; varying vec3 vW; varying vec3 vN; void main(){ vec3 c=vec3(.84,.83,.80)*mix(.35,1.,vC)*(.9+.14*h31(floor(vW*22.))); gl_FragColor=vec4(envFog(c*envLight(vW,normalize(vN),.6+.4*clamp(vW.y*12.,0.,1.),.35),vW),1.); ${OUT} }` })); this.group.add(this.ropeMesh);
  }
  marks() {
    const t = this.markTex = canvasTexture(64, 128, (g) => { const r = rng(5); for (let y = 0; y < 32; y++) for (let x = 0; x < 16; x++) { const u = (x - 7.5) / (y < 13 ? 5 : 6.4), v = (y - 15.5) / 15, d = u * u + v * v; if (d < 1 && r() > d * 0.75 && !(y > 18 && y < 21)) { g.fillStyle = `rgba(52,28,16,${0.35 + r() * 0.5})`; g.fillRect(x * 4, y * 4, 4, 4); } } }, 4);
    const g = new THREE.PlaneGeometry(0.13, 0.31).rotateX(-Math.PI / 2), m = new THREE.ShaderMaterial({ uniforms: { ...this.u, t: { value: t } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: 'varying vec2 vU; varying vec3 vW; void main(){ vU=uv; vW=(instanceMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }', fragmentShader: `${ENV} uniform sampler2D t; varying vec2 vU; varying vec3 vW; void main(){ vec4 c=texture2D(t,vU); gl_FragColor=vec4(c.rgb*envLight(vW,vec3(0.,1.,0.),1.,.3),c.a*.7); ${OUT} }` });
    this.mark = new THREE.InstancedMesh(g, m, 96); this.mark.count = 0; this.mark.frustumCulled = false; this.group.add(this.mark); this.markN = 0; this._o = new THREE.Object3D();
  }
  addFootmark(x, z, size = 1) { const o = this._o, i = this.markN++ % 96; o.position.set(x, 0.004, z); o.rotation.y = (hash2(i, 5) - 0.5) * 0.9; o.scale.setScalar(size); o.updateMatrix(); this.mark.setMatrixAt(i, o.matrix); this.mark.count = Math.min(96, this.markN); this.mark.instanceMatrix.needsUpdate = true; }
  tufts() {
    if (this.tuft) { this.group.remove(this.tuft); this.tuft.geometry.dispose(); this.tuft.material.dispose(); this.tuft = null; } const [n, L] = this.q.tufts; if (!n) return; const r = rng(3), g = new THREE.InstancedBufferGeometry(), p = [], ix = [];
    for (let k = 0; k < 2; k++) { const c = Math.cos(k * 1.571 + 0.4), s = Math.sin(k * 1.571 + 0.4), b = p.length / 3; for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) p.push(u * c, v, u * s); ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); const a = new Float32Array(n * 4); for (let i = 0; i < n; i++) { a[i * 4] = r() * L; a[i * 4 + 1] = r() * L; a[i * 4 + 2] = r(); a[i * 4 + 3] = r(); } g.setAttribute('aI', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = n;
    const ht = this.hTex || (this.hTex = new THREE.DataTexture(this.h, N + 1, N + 1, THREE.RedFormat, THREE.FloatType)); ht.magFilter = ht.minFilter = THREE.NearestFilter; ht.needsUpdate = true;
    const m = new THREE.ShaderMaterial({ uniforms: { ...this.u, tH: { value: ht }, uL: { value: L } }, defines: { NEAR_SHADOW: 1 }, side: THREE.DoubleSide, extensions: { derivatives: true }, vertexShader: `
      attribute vec4 aI; uniform float uL,uTime; uniform sampler2D tH; varying vec2 vU; varying vec3 vW; flat varying vec3 vB; float hh(vec2 p){ return texelFetch(tH,ivec2(p),0).r; }
      void main(){ vec3 f=-vec3(viewMatrix[0].z,0.,viewMatrix[2].z); vec2 c=cameraPosition.xz+normalize(f.xz+1e-4)*uL*.34; vec2 b=mod(aI.xy-c,uL)-uL*.5+c; vec2 q=b+${(R + 0.5).toFixed(1)},i=floor(q),t=q-i; float y=mix(mix(hh(i),hh(i+vec2(1.,0.)),t.x),mix(hh(i+vec2(0.,1.)),hh(i+1.),t.x),t.y);
        float d=length(b-c)/(uL*.5), ro=length(b/vec2(${GROUND.RX}.,${GROUND.RZ}.)), out1=smoothstep(1.005,1.05,ro), s=(1.-smoothstep(.6,1.,d)); vec2 a=abs(b); if(a.x<${(PITCH.W / 2 + 0.03).toFixed(2)}&&a.y<${(PITCH.HALF + 2).toFixed(2)})s=0.; if(ro>1.28||(b.x>36.4&&b.x<47.9&&b.y>-23.6&&b.y<-.4))s=0.; if(a.x<2.3&&a.y>8.&&a.y<11.8)s*=step(.6,aI.z); if(abs(ro-1.)<.006)s=0.;
        float h=mix(.034+.034*aI.z,.09+.16*aI.z*aI.z,out1)*s, w=mix(.085,.14,out1)*step(.001,s); vec3 p=vec3(b.x+position.x*w,y+position.y*h-.004,b.y+position.z*w); float g=sin(uTime*1.6+b.x*.5+b.y*.33)*.5+sin(uTime*3.1+b.y*1.7)*.25; p.xz+=position.y*h*(vec2(aI.w-.5,aI.z-.5)*.9+vec2(.28,.14)*g);
        vU=vec2(position.x+position.z>0.?1.:0.,position.y); vW=p; vB=vec3(b,aI.w); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, fragmentShader: `${this.shader()}
      varying vec2 vU; varying vec3 vW; flat varying vec3 vB; void main(){ vec2 q=vec2(floor(vU.x*7.),floor(vU.y*5.)); float bl=h21(vec2(q.x,vB.z*91.)); if(vU.y>.25+bl*.8||h21(vec2(q.x+3.,vB.z*37.))<.24)discard; vec4 l; vec3 c=turf(vB.xy,l)*(.80+.60*vU.y)*(.86+.3*bl); vec3 n=normalize(vec3((vB.z-.5)*.7,1.,(bl-.5)*.7)); gl_FragColor=vec4(envFog(c*envLight(vW,n,.6+.4*vU.y,.8),vW),1.); ${OUT} }` });
    this.tuft = new THREE.Mesh(g, m); this.tuft.frustumCulled = false; this.group.add(this.tuft);
  }
  setQuality(q) { const c = q.clay !== this.q.clay; this.q = q; if (this.mat) this.tufts(); return c ? this.setPitch(this.kind) : null; }
  dispose() { this.dead = true; this.freeClay(); this.lawn.dispose(); for (const t of [this.mossTex, this.markTex, this.hTex]) if (t) t.dispose(); this.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); if (o.isInstancedMesh) o.dispose(); }); }
}
