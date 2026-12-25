// Sky dome (gradient, square sun, moon, stars, high streaks) and a drifting field of chunky voxel clouds.
import { lin, rng, vnoise } from './textures.js';
import { ENV, OUT } from './lighting.js';
const THREE = globalThis.THREE;
export class Sky {
  constructor(scene, env) {
    this.group = new THREE.Group(); scene.add(this.group); const u = this.u = { ...env, uDiskK: { value: 1 }, uStars: { value: 0 }, uMoon: { value: 0 }, uStC: { value: new THREE.Color() }, uStK: { value: 0 }, uC0: { value: new THREE.Color() }, uC1: { value: new THREE.Color() }, uAmt: { value: 1 } };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, depthWrite: false, depthTest: true, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*viewMatrix*vec4(cameraPosition+position*50.,1.); gl_Position=vec4(p.xy,p.w*.99999,p.w); }',
      fragmentShader: `${ENV} uniform float uDiskK,uStars,uMoon,uStK,uTime; uniform vec3 uStC; varying vec3 vD;
      float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+1.),f.x),f.y); }
      void main(){ vec3 d=normalize(vD),c=skyBase(d); vec3 r=normalize(cross(uDisk,vec3(0.,1.,0.))),t=cross(r,uDisk); vec2 q=vec2(dot(d,r),dot(d,t)); float fr=step(0.,dot(d,uDisk));
        vec2 s=d.xz/max(d.y+.12,.05); float st=smoothstep(.48,.78,vn(s*vec2(.55,2.4)+uTime*.004)*.62+vn(s*vec2(1.6,6.5)+3.)*.38)*smoothstep(.0,.16,d.y)*(1.-smoothstep(.5,.95,d.y)); c=mix(c,uStC*(1.+2.*pow(max(dot(d,uDisk),0.),5.)*uGlow),st*uStK);
        if(uStars>0.&&d.y>0.){ vec3 a=abs(d); vec2 p=a.y>a.x&&a.y>a.z?d.xz/a.y:a.x>a.z?d.yz/a.x+7.:d.xy/a.z+13.; vec2 g=p*70.,i=floor(g),f=fract(g)-.5; float k=h21(i); float sz=.06+.09*h21(i+4.); vec2 e=abs(f); float cr=max(step(max(e.x,e.y),sz),step(min(e.x,e.y),.028)*step(max(e.x,e.y),sz*2.6)*step(.9985,k)); c+=vec3(.85,.92,1.)*step(.988,k)*cr*(.4+.6*h21(i+9.))*uStars*smoothstep(.03,.25,d.y)*(1.-st*uStK); }
        float sq=max(abs(q.x),abs(q.y)); float di=(1.-smoothstep(.034,.040,sq))*fr; c+=uSkG*vec3(1.,1.35,1.3)*di*uDiskK*step(-.02,d.y); c+=uSkG*uDiskK*fr*exp(-sq*22.)*.075;
        if(uMoon>0.){ vec2 m=floor(q/.0042)*.0042+.0021; float a=step(length(m),.032)*step(.030,length(m-vec2(.017,.009)))*fr; float halo=exp(-length(q)*18.)*.05*fr; c+=vec3(1.5,1.62,1.75)*(a*.9+halo)*uMoon; }
        gl_FragColor=vec4(c,1.); ${OUT} }` })); this.dome.frustumCulled = false; this.dome.renderOrder = 5; this.group.add(this.dome);
    this.clouds = new THREE.Mesh(this.cloudGeometry(), new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'attribute vec2 aC; varying vec3 vW; varying vec3 vN; varying vec2 vC; uniform float uTime; void main(){ vN=normal; vC=aC; vec3 p=position; p.x+=mod(aC.y+uTime*.4+1000.,2000.)-1000.-aC.y; vW=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }',
      fragmentShader: `${ENV} uniform vec3 uC0,uC1; varying vec3 vW; varying vec3 vN; varying vec2 vC; void main(){ vec3 d=normalize(vW-cameraPosition); float g=max(dot(d,uDisk),0.); float l=clamp(.42+.38*dot(vN,normalize(uDisk+vec3(0.,.35,0.)))+.3*vC.x+.12*vN.y,0.,1.); vec3 c=mix(uC1,uC0,l); c+=uSkG*pow(g,5.)*uGlow*.38; float D=length(vW.xz-cameraPosition.xz); c=mix(c,skyBase(d),smoothstep(480.,1050.,D)); gl_FragColor=vec4(c,1.); ${OUT} }` }));
    this.clouds.frustumCulled = false; this.clouds.renderOrder = 4; this.group.add(this.clouds);
  }
  cloudGeometry() {
    const r = rng(23), P = [], Nn = [], C = [], ix = [], S = 7, SY = 5, F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (let c = 0; c < 150; c++) {
      const nx = 7 + (r() * 12 | 0), nz = 5 + (r() * 9 | 0), ny = 4 + (r() * 4 | 0), X = r() * 2000 - 1000, Z = r() * 1900 - 1050, Y = 100 + r() * 50, sd = r() * 99, az = Math.atan2(X + 40, -Z) * 57.3, on = (x, y, z) => { if (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz) return false; const u = (x + 0.5) / nx * 2 - 1, v = (z + 0.5) / nz * 2 - 1; return vnoise(x * 0.42 + sd, z * 0.42 + y * 0.9) * 0.9 + 0.42 - (u * u + v * v) * 0.7 - Math.abs(y / ny - 0.42) * 0.75 > 0.12; };
      if (az > -42 && az < 8 && Math.hypot(X, Z) > 340) continue; if (Math.hypot(X, Z) < 190) continue;
      for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) { if (!on(x, y, z)) continue; for (const f of F) { if (on(x + f[0], y + f[1], z + f[2])) continue; const b = P.length / 3, a = f[0] ? 0 : f[1] ? 1 : 2, u = (a + 1) % 3, v = (a + 2) % 3, sg = f[a]; for (const [i, j] of sg > 0 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [0, 1], [1, 1], [1, 0]]) { const q = [x, y, z]; q[a] += sg > 0 ? 1 : 0; q[u] += i; q[v] += j; P.push(X + q[0] * S, Y + q[1] * SY, Z + q[2] * S); Nn.push(...f); C.push(q[1] / ny, X); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); } }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 2)); g.setIndex(ix); return g;
  }
  apply(t) { const u = this.u; u.uDiskK.value = t.diskK; u.uStars.value = t.stars; u.uMoon.value = t.moon; lin(t.streak[0], 1, u.uStC.value); u.uStK.value = t.streak[1]; lin(t.cloud[0], t.skyK, u.uC0.value); lin(t.cloud[1], t.skyK, u.uC1.value); this.clouds.visible = t.cloud[2] > 0.5; }
  dispose() { for (const m of [this.dome, this.clouds]) { m.geometry.dispose(); m.material.dispose(); } }
}
