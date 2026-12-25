// Half-res threshold bloom (3 octaves, separable blur) + ACES, grade, vignette in one composite.
const THREE = globalThis.THREE;
const V = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
export class PostFX {
  constructor(renderer) {
    this.r = renderer; this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.sc = new THREE.Scene(); this.sc.add(this.quad);
    const M = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: V, fragmentShader: f, depthTest: false, depthWrite: false, toneMapped: false });
    this.bright = M({ t: { value: null }, px: { value: new THREE.Vector2() }, th: { value: 1 } }, `uniform sampler2D t; uniform vec2 px; uniform float th; varying vec2 vUv; void main(){ vec3 c=vec3(0.); c+=min(texture2D(t,vUv+px*vec2(-.5,-.5)).rgb,12.); c+=min(texture2D(t,vUv+px*vec2(.5,-.5)).rgb,12.); c+=min(texture2D(t,vUv+px*vec2(-.5,.5)).rgb,12.); c+=min(texture2D(t,vUv+px*vec2(.5,.5)).rgb,12.); c*=.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(th*.75,th*1.8,l),1.); }`);
    this.blur = M({ t: { value: null }, d: { value: new THREE.Vector2() } }, `uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main(){ vec3 c=texture2D(t,vUv).rgb*.227; c+=(texture2D(t,vUv+d*1.385).rgb+texture2D(t,vUv-d*1.385).rgb)*.316; c+=(texture2D(t,vUv+d*3.231).rgb+texture2D(t,vUv-d*3.231).rgb)*.0703; gl_FragColor=vec4(c,1.); }`);
    this.comp = M({ t: { value: null }, b0: { value: null }, b1: { value: null }, b2: { value: null }, k: { value: 0.4 }, ex: { value: 1 }, sat: { value: 1 }, lift: { value: new THREE.Vector3() }, gain: { value: new THREE.Vector3(1, 1, 1) }, vig: { value: 0.3 } }, `uniform sampler2D t,b0,b1,b2; uniform float k,ex,sat,vig; uniform vec3 lift,gain; varying vec2 vUv;
      vec3 fit(vec3 v){ vec3 a=v*(v+0.0245786)-0.000090537; vec3 b=v*(0.983729*v+0.4329510)+0.238081; return a/b; }
      vec3 aces(vec3 c){ const mat3 A=mat3(vec3(0.59719,0.07600,0.02840),vec3(0.35458,0.90834,0.13383),vec3(0.04823,0.01566,0.83777)); const mat3 B=mat3(vec3(1.60475,-0.10208,-0.00327),vec3(-0.53108,1.10813,-0.07276),vec3(-0.07367,-0.00605,1.07602)); return clamp(B*fit(A*(c*ex/0.6)),0.,1.); }
      void main(){ vec3 c=texture2D(t,vUv).rgb; vec3 b=texture2D(b0,vUv).rgb*.35+texture2D(b1,vUv).rgb*.35+texture2D(b2,vUv).rgb*.45; c+=b*k; c=aces(c);
        c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,sat)*gain+lift; vec2 q=vUv-.5; c*=1.-vig*smoothstep(.12,.62,dot(q,q)*1.55);
        c=clamp(c,0.,1.); c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; gl_FragColor=vec4(c,1.); }`);
  }
  setSize(w, h, samples) {
    this.free(); const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, stencilBuffer: true, samples }); this.main.texture.generateMipmaps = false;
    this.r.properties.get(this.main).__ignoreDepthValues = true; // skip the depth/stencil MSAA resolve: 13 ms per 1080p frame through ANGLE/D3D11, and nothing reads it
    this.oct = [2, 4, 8].map((k) => [0, 1].map(() => new THREE.WebGLRenderTarget(Math.max(4, (w / k) | 0), Math.max(4, (h / k) | 0), o))); this.bright.uniforms.px.value.set(1 / w, 1 / h);
  }
  free() { if (this.main) { this.main.dispose(); this.oct.flat().forEach((t) => t.dispose()); this.main = null; } }
  pass(m, target) { this.quad.material = m; this.r.setRenderTarget(target); this.r.render(this.sc, this.cam); }
  look(t) { const u = this.comp.uniforms, g = t.grade; this.bright.uniforms.th.value = t.bloom[0]; u.k.value = t.bloom[1]; u.ex.value = t.exposure; u.sat.value = g.sat; u.lift.value.set(...g.lift); u.gain.value.set(...g.gain); u.vig.value = g.vig; }
  render() {
    const o = this.oct; this.bright.uniforms.t.value = this.main.texture; this.pass(this.bright, o[0][0]);
    for (let i = 0; i < 3; i++) { const a = o[i][0], b = o[i][1], u = this.blur.uniforms; if (i) { u.t.value = o[i - 1][0].texture; u.d.value.set(0, 0); this.pass(this.blur, a); } for (let k = 0; k <= i; k++) { u.t.value = a.texture; u.d.value.set((1 + k) / a.width, 0); this.pass(this.blur, b); u.t.value = b.texture; u.d.value.set(0, (1 + k) / a.height); this.pass(this.blur, a); } }
    const u = this.comp.uniforms; u.t.value = this.main.texture; u.b0.value = o[0][0].texture; u.b1.value = o[1][0].texture; u.b2.value = o[2][0].texture; this.pass(this.comp, null);
  }
  dispose() { this.free(); this.quad.geometry.dispose(); this.bright.dispose(); this.blur.dispose(); this.comp.dispose(); }
}
