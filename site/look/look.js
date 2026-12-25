// The campus look: the same light, shadows, sky, grass and finish as RNT Cricket, on the blocks the campus already has.
// It only shades and adds light detail. Block positions, collisions and the map come from index.html and are never touched here.
// Everything is written to the picture gamma-encoded, so older parts that draw plain colours keep them; the finish turns it back to light.
window.NitaLook = function (host) {
  'use strict'; const { THREE, renderer, scene, camera, U, touch } = host;
  const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), C = () => new THREE.Color(), v = (value) => ({ value }), gl = renderer.getContext(), LAMPS = 12;
  const lin = (hex, k = 1, o = C()) => o.set(hex).convertSRGBToLinear().multiplyScalar(k);
  const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const hash2 = (x, y) => { let h = (x * 374761393 + y * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const vnoise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let a = x - i, b = y - j; a = a * a * (3 - 2 * a); b = b * b * (3 - 2 * b); const p = hash2(i, j), q = hash2(i + 1, j), r = hash2(i, j + 1), s = hash2(i + 1, j + 1); return p + (q - p) * a + (r - p) * b + (p - q - r + s) * a * b; };

  /* ---------- moods: cricket's afternoon, golden hour, night and Christmas, turned to the campus sun ---------- */
  const MOODS = {
    day: { ex: 0.74, dir: [0.35, 0.8, 0.45], disk: [0.35, 0.62, 0.45], sun: [0xfff0d2, 2.7], hemi: [0x9cc4f2, 0x5f7040, 0.78], sky: [0x1f6fd0, 0x58a6ea, 0xb4dcf5, 0xfff6e0], skyK: 1, glow: 0.35, diskK: 8, stars: 0, moon: 0, streak: [0xffffff, 0.05], cloud: [0xffffff, 0xa9bdd6], fog: 0.0008, haze: 0.4, lamp: 0, win: 0, bloom: [1.35, 0.16], rays: 0.06, sat: 1.08, lift: [0.002, 0.002, 0.002], gain: [1.01, 1.01, 0.99], vig: 0.16 },
    sunset: { ex: 0.95, dir: [-0.86, 0.34, 0.38], disk: [-0.88, 0.17, 0.32], sun: [0xffad6a, 3.0], hemi: [0xb79ab8, 0x6a5038, 0.7], sky: [0x8f86bf, 0xf29a8c, 0xffa04c, 0xff9038], skyK: 1, glow: 1.2, diskK: 16, stars: 0, moon: 0, streak: [0xff9f8a, 0.22], cloud: [0xffc2a4, 0xd98f92], fog: 0.0013, haze: 1.1, lamp: 0.7, win: 0.6, bloom: [1.25, 0.26], rays: 0.32, sat: 1.07, lift: [0.006, 0.002, 0.003], gain: [1.03, 1, 0.95], vig: 0.24 },
    night: { ex: 1.3, dir: [0.35, 0.75, -0.45], disk: [0.35, 0.5, -0.6], sun: [0xb9c8f4, 1.05], hemi: [0x5a70aa, 0x3a4638, 0.72], sky: [0x050a1c, 0x0a1430, 0x14213f, 0x1c2c50], skyK: 0.8, glow: 0, diskK: 0, stars: 1, moon: 1, streak: [0x18233f, 0.45], cloud: [0x34456f, 0x141e38], fog: 0.0019, haze: 0.2, lamp: 1, win: 1, bloom: [0.95, 0.42], rays: 0, sat: 1.14, lift: [0, 0.002, 0.007], gain: [0.98, 1, 1.03], vig: 0.34 },
    christmas: { ex: 1.3, dir: [0.35, 0.75, -0.45], disk: [0.35, 0.5, -0.6], sun: [0xc4cdf6, 1.05], hemi: [0x6a6fa6, 0x4c4038, 0.8], sky: [0x0c1230, 0x20264a, 0x6a4a50, 0xd07a48], skyK: 0.5, glow: 0.25, diskK: 0, stars: 0.9, moon: 1, streak: [0x1b2038, 0.8], cloud: [0x3a3f62, 0x181c30], fog: 0.0019, haze: 0.4, lamp: 1, win: 1, bloom: [0.85, 0.5], rays: 0, sat: 1.08, lift: [0.006, 0.003, 0.003], gain: [1.04, 1, 0.95], vig: 0.34 },
  };
  /* box = half width of the near shadow, map sizes, taps in the near shadow, grass and leaf reach in metres, share of loose leaves */
  const LEVELS = [
    { post: false, near: 0, far: 1024, reach: 120, samples: 0, lamps: 3, grass: 0, leaves: 0, land: true },
    { post: true, near: 1536, box: 30, far: 2048, reach: 150, samples: 2, lamps: 7, grass: 36, leaves: 56, land: true },
    { post: true, near: 2048, box: 34, far: 4096, reach: 190, samples: 4, lamps: LAMPS, grass: 52, leaves: 104, land: true },
  ];
  const texel = new Uint8Array(4), blank = new THREE.DataTexture(texel, 1, 1); blank.needsUpdate = true;
  Object.assign(U, { uSunDir: v(V3(0, 1, 0)), uSunCol: v(C()), uHemS: v(C()), uHemG: v(C()), uSkT: v(C()), uSkM: v(C()), uSkH: v(C()), uSkG: v(C()), uDisk: v(V3(0, 1, 0)), uSkyK: v(1), uGlow: v(1), uFogD: v(0.001), uHaze: v(0), uFlat: v(0), uLand: v(0), uEx: v(1), uPost: v(0), uNearOn: v(0), uFarOn: v(0), uWin: v(0), uNightK: v(0),
    tNear: v(null), tFar: v(null), uMNear: v(new THREE.Matrix4()), uMFar: v(new THREE.Matrix4()), uNearPx: v(1 / 2048), uFarPx: v(1 / 4096), uLampP: v(Array.from({ length: LAMPS }, () => new THREE.Vector4(0, -999, 0, 1))), uLampC: v(Array.from({ length: LAMPS }, C)), uLampN: v(0), tKind: v(blank), tLawn: v(null), tHave: v(blank), uGrassR: v(50), uLeafR: v(90), uCamP: v(V3()), uInn: v(1), uOwn: v(0), uDeep: v(0), uWet: v(0), uFrost: v(0) });

  const ENV = `
uniform vec3 uSunDir,uSunCol,uHemS,uHemG,uSkT,uSkM,uSkH,uSkG,uDisk,fogc; uniform float uInn,uDeep,uSkyK,uGlow,uFogD,uHaze,uFlat,uLand,uEx,uPost,uNearOn,uFarOn,uNearPx,uFarPx,uNightK,fogn,fogf,lamp;
uniform highp sampler2DShadow tNear,tFar; uniform mat4 uMNear,uMFar; uniform vec4 uLampP[${LAMPS}]; uniform vec3 uLampC[${LAMPS}]; uniform int uLampN;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float h31(vec3 p){ p=fract(p*vec3(.1031,.11369,.13787)); p+=dot(p,p.yzx+19.19); return fract((p.x+p.y)*p.z); }
vec3 skyBase(vec3 d){ float y=max(d.y,0.); vec3 c=mix(uSkH,uSkM,smoothstep(0.,.26,y)); c=mix(c,uSkT,smoothstep(.14,.75,y)); float g=max(dot(d,uDisk),0.); float g2=g*g,g4=g2*g2,g8=g4*g4,g16=g8*g8; c+=uSkG*(g4*g2*.35+g16*g16*g8*.75)*uGlow; return c*uSkyK; }
vec3 envFog(vec3 c,vec3 w){ vec3 q=w-cameraPosition; float l=length(q); vec3 d=q/max(l,1e-3);
  if(uFlat>.5)return mix(c,pow(max(fogc,0.),vec3(2.2)),smoothstep(fogn,fogf,l));
  float g=max(dot(d,uDisk),0.),g2=g*g,g4=g2*g2; g=g4*g4*g4*g2; float hz=length(d.xz); vec3 e=normalize(vec3(d.x/max(hz,1e-3),.03+max(d.y,0.)*.5,d.z/max(hz,1e-3))); vec3 fc=mix(uSkH*uSkyK*.85,skyBase(e),hz*hz);
  float f=1.-exp(-l*uFogD*(1.+g*uHaze)*exp(-max(max(cameraPosition.y,w.y)-76.,0.)*.010)); f=mix(max(f,smoothstep(fogn*1.25,fogf*.97,l)),f,uLand); return mix(c,fc,clamp(f,0.,1.)); }
float shNear(vec3 p){ float s=0.; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++)s+=texture(tNear,vec3(p.xy+vec2(float(i),float(j))*uNearPx,p.z)); return s/9.; }
float shFar(vec3 w,vec3 n){ if(uFarOn<.5)return 1.; vec3 p=(uMFar*vec4(w+n*.14,1.)).xyz; vec2 e=min(p.xy,1.-p.xy); float k=smoothstep(0.,.05,min(e.x,e.y)); if(k<=0.||p.z>=1.)return 1.; float z=p.z-.0007; vec2 o=vec2(uFarPx*.75,-uFarPx*.75); return mix(1.,(texture(tFar,vec3(p.xy+o.xx,z))+texture(tFar,vec3(p.xy+o.xy,z))+texture(tFar,vec3(p.xy+o.yx,z))+texture(tFar,vec3(p.xy+o.yy,z)))*.25,k); }
float sunShadow(vec3 w,vec3 n){ if(uNearOn>.5){ vec3 p=(uMNear*vec4(w+n*.045,1.)).xyz; vec2 e=min(p.xy,1.-p.xy); float k=smoothstep(.004,.07,min(e.x,e.y)); if(k>0.&&p.z<1.&&p.z>0.){ float a=shNear(vec3(p.xy,p.z-.0005)); return k<1.?mix(shFar(w,n),a,k):a; } } return shFar(w,n); }
float gSh=1.;
/* ao = corner and cover shading, tr = share of light that passes through leaves and grass */
vec3 envLight(vec3 w,vec3 n,float ao,float tr){ float nl=dot(n,uSunDir),s=gSh=(nl>-.02||tr>0.)?sunShadow(w,n):0.; vec3 L=mix(uHemG,uHemS,n.y*.5+.5)*ao; L+=uSunCol*s*mix(max(nl,0.),.5+.5*abs(nl),tr*.55); L+=uHemS*.22*max(dot(n,-uSunDir*vec3(1.,-.4,1.)),0.)*(.35+.65*ao);
  float inn=(1.-smoothstep(.40,.62,ao))*mix(1.,smoothstep(.055,.13,ao),uDeep); L+=uInn*inn*mix(vec3(.36,.345,.31),vec3(.46,.31,.19),lamp);
  vec3 LL=vec3(0.); for(int i=0;i<${LAMPS};i++){ if(i>=uLampN)break; vec3 q=uLampP[i].xyz-w; float d2=dot(q,q),r=uLampP[i].w; if(d2<r*r){ float d=sqrt(d2),a=1.-d/r; LL+=uLampC[i]*a*a*(.35+.65*max(dot(n,q/max(d,.05)),0.))*(.4+.6*ao); } } return L+LL/(1.+.55*max(LL.r,LL.g)); }
vec3 aces(vec3 c){ const mat3 A=mat3(vec3(0.59719,0.07600,0.02840),vec3(0.35458,0.90834,0.13383),vec3(0.04823,0.01566,0.83777)); const mat3 B=mat3(vec3(1.60475,-0.10208,-0.00327),vec3(-0.53108,1.10813,-0.07276),vec3(-0.07367,-0.00605,1.07602)); c=A*(c*uEx/.6); vec3 a=c*(c+0.0245786)-0.000090537,b=c*(0.983729*c+0.4329510)+0.238081; return clamp(B*(a/b),0.,1.); }
vec4 outc(vec3 c,float a){ c=max(c,0.); if(uPost<.5)c=aces(c)*1.06; return vec4(pow(min(c,vec3(40.)),vec3(1./2.2)),a); }
float edgeOut(vec3 w){ return uLand>.5?step(h21(floor(gl_FragCoord.xy)*.731)*.998+.001,smoothstep(fogf*.86,fogf*.98,length(w.xz-cameraPosition.xz))):0.; }
`;
  const TURF = `uniform sampler2D tLawn;
vec3 turf(vec2 p,float moss,out vec4 l){ l=texture2D(tLawn,p/32.); vec4 l2=texture2D(tLawn,p.yx/147.+.37); vec3 c=mix(vec3(.092,.215,.034),vec3(.125,.192,.031),moss*.7); c*=l.r*1.34*(.82+.42*l2.r); float dry=smoothstep(.60,.80,l2.r+l.a*.12); return mix(c,vec3(.23,.215,.07)*l.r*1.3,dry*.38); }`;

  /* ---------- the lawn picture (cricket's): R tone, GB tilt, A blade height ---------- */
  { const grid = {}, n = 512, d = new Uint8Array(n * n * 4), r = rng(7), big = (x, y, c) => { const m = n / c, i = Math.floor(x / c), j = Math.floor(y / c), a = x / c - i, b = y / c - j, T = grid[c] || (grid[c] = Float64Array.from({ length: m * m }, (_, k) => hash2(k % m + c * 91, (k / m) | 0))), h = (p, q) => T[(q % m) * m + p % m]; return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; }, L = [0.76, 0.86, 0.95, 1.03, 1.12, 1.2];
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = (y * n + x) * 4, a = big(x, y, 4) * 0.35 + big(x, y, 32) * 0.2 + r() * 0.45, q = r(), t = q < 0.05 ? 0.66 : L[Math.min(5, (a * 6) | 0)]; d[i] = t * 190; d[i + 1] = 128 + (r() - 0.5) * 180; d[i + 2] = 128 + (r() - 0.5) * 180; d[i + 3] = 90 + a * 160; }
    const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true; U.tLawn.value = t; }

  /* ---------- blocks ---------- */
  const HEAD = `${host.faceShader}${ENV}${TURF} uniform float tex,time,wl,blk,uWin,uWet,uFrost; uniform sampler2D tKind; uniform highp sampler2DArray atlas; varying vec4 vc; varying vec3 vt,vw; varying float vl,vd,vb;
varying vec3 vq; vec3 Nn(){ vec3 n=normalize(normalize(cross(dFdx(vq),dFdy(vq)))*mat3(viewMatrix)),a=abs(n); return a.x>.92?vec3(sign(n.x),0.,0.):a.y>.92?vec3(0.,sign(n.y),0.):a.z>.92?vec3(0.,0.,sign(n.z)):n; }
float shd(vec3 n){ return abs(n.x)>.95?.78:n.y>.95?1.:n.y<-.95?.5:abs(n.z)>.95?.88:.9; }
vec3 blkL(){ float b=vb*vb; return blk*b*mix(vec3(1.,.46,.17),vec3(1.,.70,.40),b)*mix(1.9,1.05,lamp); }`;
  const FO = `${HEAD}
void main(){ if(edgeOut(vw)>.5)discard; vec4 tx=readFace(atlas,vt); if(tex>.5&&tx.a<.5)discard; vec3 n=Nn(); float id=floor(vt.z/3.+.01),kd=floor(texelFetch(tKind,ivec2(int(id),0),0).r*255.+.5); float ao=clamp(vl/shd(n),0.,1.05);
 vec3 alb=pow(tex>.5?tx.rgb:vc.rgb/max(vl,.25),vec3(2.2)); vec3 c0=floor(vw-n*.01); float tr=0.,gloss=0.; alb=alb*.97+vec3(.014,.012,.011); alb*=.93+.14*h31(c0); vec3 sn=n;
 if(kd==1.||kd==7.){ if(n.y>.5&&tex>.5){ vec4 l; alb=turf(vw.xz,kd==7.?1.:0.,l); sn=normalize(n+vec3((l.g-.5)*.75,0.,(l.b-.5)*.75)); ao*=.72+.28*l.a; tr=.5; } }
 else if(kd==2.){ tr=1.; alb*=vec3(1.02,1.0,.84)*(.84+.4*h31(floor(c0/5.)+3.)); } else if(kd==8.){ tr=1.; alb*=1.05*(.86+.36*h31(floor(c0/5.)+3.)); } else if(kd==6.){ tr=.8; sn=vec3(0.,1.,0.); alb*=(.6+.55*(1.-fract(vt.y)))*vec3(.96,1.05,.86); } else if(kd==5.)gloss=1.; else if(kd==4.)gloss=.35;
 if(uWet+uFrost>.001&&n.y>.5&&ao>.7){ float o=smoothstep(.72,.96,ao),f=uFrost*o*smoothstep(0.,.3,uFrost*1.3-h31(floor(vw*4.))*.3); alb=mix(alb,vec3(.52,.58,.68),f*.9); tr*=1.-f; float p=uWet*o*(1.-f)*step(kd,0.5+8.6*step(3.,kd)); alb*=1.-.36*p; gloss=max(gloss*(1.-f),p*(.5+.5*step(.55,h31(floor(vec3(vw.xz*.5,3.)))))); }
  vec3 col; if(vc.a>.5){ col=alb*mix(vec3(1.05),vec3(3.4,2.5,1.5),lamp); } else { vec3 L=envLight(vw,sn,ao*ao,tr)+blkL(); col=alb*L; if(gloss>0.){ vec3 e=normalize(vw-cameraPosition),r=reflect(e,n); float fr=pow(1.-max(dot(-e,n),0.),4.); col+=skyBase(vec3(r.x,abs(r.y),r.z))*fr*gloss*.28*ao*ao+uSunCol*gSh*pow(max(dot(r,uSunDir),0.),40.)*gloss*.22; } }
 gl_FragColor=outc(envFog(col,vw),1.); }`;
  // blocks without holes, away from the edge of view: nothing is thrown away, so hidden sides are skipped before they are shaded
  const FS = FO.replace('if(edgeOut(vw)>.5)discard; ', '').replace(' if(tex>.5&&tx.a<.5)discard;', '');
  // the same light with cheaper arithmetic, for the lowest level
  const swap = (s, a, b) => { if (!s.includes(a)) console.warn('lite shading: missing', a.slice(0, 40)); return s.split(a).join(b); };
  const LIGHT = [
    ['float s=0.; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++)s+=texture(tNear,vec3(p.xy+vec2(float(i),float(j))*uNearPx,p.z)); return s/9.;', 'return 1.;'], ['if(uNearOn>.5){', 'if(false){'],
    ['vec2 o=vec2(uFarPx*.75,-uFarPx*.75); return mix(1.,(texture(tFar,vec3(p.xy+o.xx,z))+texture(tFar,vec3(p.xy+o.xy,z))+texture(tFar,vec3(p.xy+o.yx,z))+texture(tFar,vec3(p.xy+o.yy,z)))*.25,k);', 'return mix(1.,texture(tFar,vec3(p.xy,z)),k);'],
    ['vec4 outc(vec3 c,float a){', 'vec3 dec(vec3 c){ return c*c*(.76+.24*c); }\nvec4 outc(vec3 c,float a){'], ['return vec4(pow(min(c,vec3(40.)),vec3(1./2.2)),a);', 'c=sqrt(min(c,vec3(40.))); return vec4(mix(sqrt(c),c,.86),a);']];
  const swaps = (s, L) => L.reduce((q, [a, b]) => swap(q, a, b), s), liteEnv = swaps(ENV, LIGHT), extra = [], later = (m, g) => extra.push([m, g]);
  const lite = (s) => swaps(s, [...LIGHT, ['vec3 alb=pow(tex>.5?tx.rgb:vc.rgb/max(vl,.25),vec3(2.2));', 'vec3 alb=dec(tex>.5?tx.rgb:vc.rgb/max(vl,.25));'], ...(s.includes('gloss>0.') ? [['if(gloss>0.){', 'if(false){']] : [])]);
  const FT = `${HEAD}
uniform float uOwn; /* 1 while the Aquatic Centre draws its own water (look/pool.js) */
float wv(vec2 p){ return sin(p.x*1.3+time*1.1)*.5+sin(p.y*1.7-time*.93+p.x*.6)*.35+sin((p.x+p.y)*3.1+time*1.9)*.18+sin((p.x*.8-p.y)*5.3-time*2.3)*.1; }
void main(){ if(edgeOut(vw)>.5)discard; vec4 tx=readFace(atlas,vt); float a8=floor(vc.a*255.+.5); bool g=mod(a8,2.)>.5; if(uOwn>.5&&abs(vt.z-wl-1.)<1.6&&vw.y<75.&&abs(vw.x-1068.5)<12.6&&abs(vw.z-304.5)<26.6)discard; vec3 n=Nn(); float ao=clamp(vl/shd(n),0.,1.05); vec3 alb=pow(tex>.5?tx.rgb:vc.rgb/max(vl,.25),vec3(2.2)); float al=tex>.5?tx.a:vc.a; vec3 e=normalize(vw-cameraPosition); vec3 L,c;
 if(abs(vt.z-wl-1.)<1.6){ vec2 p=vw.xz; float k=(1.-smoothstep(30.,170.,vd))*.10; vec3 nn=n.y>.5?normalize(vec3((wv(p)-wv(p+vec2(.22,0.)))*k*4.,1.,(wv(p)-wv(p+vec2(0.,.22)))*k*4.)):n; L=envLight(vw,nn,ao*ao,.3)+blkL(); vec3 r=reflect(e,nn); r.y=abs(r.y); float fr=.04+.96*pow(1.-max(dot(-e,nn),0.),5.); vec3 deep=mix(vec3(.010,.075,.105),vec3(.02,.17,.19),.5+.5*wv(p*.35)); c=deep*(L*.9+.1)+alb*L*.10; c=mix(c,skyBase(r),clamp(fr*(.35+.65*ao),0.,.92)); c+=uSunCol*gSh*pow(max(dot(r,uSunDir),0.),260.)*5.*step(.5,n.y); c+=uSunCol*gSh*.10*smoothstep(.86,1.05,wv(p*1.6)); al=.88; }
 else if(g){ L=envLight(vw,n,ao*ao,.2); vec3 r=reflect(e,n); float fr=.10+.75*pow(1.-abs(dot(e,n)),3.); c=alb*L*.6; c=mix(c,skyBase(vec3(r.x,abs(r.y)+.05,r.z)),fr*ao); c+=uSunCol*gSh*pow(max(dot(r,uSunDir),0.),200.)*2.5; vec3 cell=floor((vw-n*.01)/vec3(3.,4.,3.)); float h=h31(cell+11.); float fm=tx.a>.8?.35:1.; c+=mix(vec3(1.,.50,.19),vec3(1.,.72,.42),h)*uWin*(.35+1.15*h)*fm*(.5+.5*min(1.,ao)); al=max(al,mix(.5+fr*.35,.86,uWin)); }
 else { L=envLight(vw,n,ao*ao,.3)+blkL(); c=alb*L; }
 if(al<.02)discard; gl_FragColor=outc(envFog(c,vw),al); }`;

  /* ---------- plain-coloured parts (halls, tree, snowmen, avatars, cabinets): give them the same light ---------- */
  const envU = {}; for (const k of ['uSunDir', 'uSunCol', 'uHemS', 'uHemG', 'uSkT', 'uSkM', 'uSkH', 'uSkG', 'uDisk', 'uSkyK', 'uGlow', 'uFogD', 'uHaze', 'uFlat', 'uLand', 'uEx', 'uPost', 'uNearOn', 'uFarOn', 'tNear', 'tFar', 'uMNear', 'uMFar', 'uNearPx', 'uFarPx', 'uLampP', 'uLampC', 'uLampN', 'uNightK', 'fogc', 'fogn', 'fogf', 'lamp', 'time', 'uCamP', 'uInn', 'uDeep']) envU[k] = U[k];
  function dress(m, o = {}) {
    if (m.userData.look) return m; m.userData.look = 1; m.fog = false; const boost = (o.boost || 1.16).toFixed(2), grain = o.grain === undefined ? (m.map ? 0 : 1) : o.grain, glow = (o.glow || 0).toFixed(2);
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, envU);
      s.uniforms.uTie = { value: o.tie || 0 }; s.vertexShader = 'varying vec3 vLw,vLo,vLq; uniform float uTie;\n#define isPersp(m) (m[2][3]==-1.)\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvec4 lkw=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nlkw=instanceMatrix*lkw;\n#endif\nvLo=position; vLw=(modelMatrix*lkw).xyz; vLq=mvPosition.xyz; if(isPersp(projectionMatrix))gl_Position.z+=projectionMatrix[3][2]*(fract(float(gl_VertexID/4)*.618034)*.0012+uTie);');
      s.fragmentShader = `varying vec3 vLw,vLo,vLq; uniform vec3 uCamP;\n#define cameraPosition uCamP\n${ENV}\n` + s.fragmentShader.replace('#include <output_fragment>', `
        vec3 lkN=normalize(normalize(cross(dFdx(vLq),dFdy(vLq)))*mat3(viewMatrix)); vec3 lkA=pow(max(diffuseColor.rgb*${boost},0.),vec3(2.2)); float lkS=smoothstep(.62,.80,min(lkA.r,min(lkA.g,lkA.b)));
        ${grain ? 'vec3 lkO=floor(vLo*16.+.01); float lkG=h31(lkO),lkF=1.-smoothstep(14.,46.,length(vLw-cameraPosition)); lkA*=1.+(lkG-.5)*mix(.24,.10,lkS)*lkF; lkN=normalize(lkN+(vec3(h31(lkO+3.),h31(lkO+7.),h31(lkO+13.))-.5)*lkS*.34*lkF);' : ''}
        lkA=lkA*.98+.010; lkA=mix(lkA,min(lkA,vec3(.53,.59,.67)),lkS); vec3 lkL=envLight(vLw,lkN,1.,lkS*.45); vec3 lkC=lkA*(lkL+lamp*${glow});
        ${grain ? 'lkC+=lkS*uSunCol*gSh*step(.985,h31(floor(vLo*34.)+floor(normalize(vLw-cameraPosition)*7.)))*.7*lkF;' : ''}
        gl_FragColor=outc(envFog(lkC,vLw),diffuseColor.a);`).replace('#include <fog_fragment>', '');
    }; m.extensions = { derivatives: true }; m.customProgramCacheKey = () => 'nita-look' + boost + grain + glow; m.needsUpdate = true; return m;
  }

  /* ---------- sky and clouds ---------- */
  const skyU = Object.assign(U, { uDiskK: v(1), uStC: v(C()), uStK: v(0), uC0: v(C()), uC1: v(C()) });
  const skyMat = new THREE.ShaderMaterial({ uniforms: skyU, side: THREE.BackSide, depthWrite: false, vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*viewMatrix*vec4(cameraPosition+position*50.,1.); gl_Position=vec4(p.xy,p.w*.99999,p.w); }',
    fragmentShader: `${ENV} uniform float uDiskK,stars,moon,uStK,time; uniform vec3 uStC; varying vec3 vD;
    float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1.,0.)),f.x),mix(h21(i+vec2(0.,1.)),h21(i+1.),f.x),f.y); }
    void main(){ vec3 d=normalize(vD); if(uFlat>.5){ gl_FragColor=outc(pow(max(fogc,0.),vec3(2.2)),1.); return; } vec3 c=skyBase(d); vec3 r=normalize(cross(uDisk,vec3(0.,1.,0.))),t=cross(r,uDisk); vec2 q=vec2(dot(d,r),dot(d,t)); float fr=step(0.,dot(d,uDisk));
      vec2 s=d.xz/max(d.y+.12,.05); float st=smoothstep(.48,.78,vn(s*vec2(.55,2.4)+time*.004)*.62+vn(s*vec2(1.6,6.5)+3.)*.38)*smoothstep(.0,.16,d.y)*(1.-smoothstep(.5,.95,d.y)); c=mix(c,uStC*(1.+2.*pow(max(dot(d,uDisk),0.),5.)*uGlow),st*uStK);
      if(stars>0.&&d.y>0.){ vec3 a=abs(d); vec2 p=a.y>a.x&&a.y>a.z?d.xz/a.y:a.x>a.z?d.yz/a.x+7.:d.xy/a.z+13.; vec2 g=p*70.,i=floor(g),f=fract(g)-.5; float k=h21(i); float sz=.06+.09*h21(i+4.); vec2 e=abs(f); float cr=max(step(max(e.x,e.y),sz),step(min(e.x,e.y),.028)*step(max(e.x,e.y),sz*2.6)*step(.9985,k)); c+=vec3(.85,.92,1.)*step(.988,k)*cr*(.4+.6*h21(i+9.))*(.75+.25*sin(time*2.+k*400.))*stars*smoothstep(.03,.25,d.y)*(1.-st*uStK); }
      float sq=max(abs(q.x),abs(q.y)); float di=(1.-smoothstep(.034,.040,sq))*fr; c+=uSkG*vec3(1.,1.35,1.3)*di*uDiskK*step(-.02,d.y); c+=uSkG*uDiskK*fr*exp(-sq*22.)*.075;
      if(moon>0.){ vec2 m=floor(q/.0042)*.0042+.0021; float a=step(length(m),.034)*fr; float cr=.78+.22*step(.35,vn(m*90.+4.)); float halo=exp(-length(q)*18.)*.07*fr; c+=vec3(1.5,1.62,1.75)*(a*cr+halo)*moon; }
      gl_FragColor=outc(c,1.); }` });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), skyMat); dome.frustumCulled = false; dome.renderOrder = 3; /* last of the solid things, so only open sky is painted */ scene.add(dome);
  const clouds = (() => {
    const r = rng(23), P = [], Nn = [], A = [], ix = [], S = 7, SY = 5, F = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
    for (let c = 0; c < 130; c++) { const nx = 7 + (r() * 12 | 0), nz = 5 + (r() * 9 | 0), ny = 4 + (r() * 4 | 0), X = r() * 2200, Z = r() * 2200, Y = 196 + r() * 60, sd = r() * 99, full = new Uint8Array(nx * ny * nz), on = (x, y, z) => x >= 0 && y >= 0 && z >= 0 && x < nx && y < ny && z < nz && full[(y * nz + z) * nx + x] === 1, fill = (x, y, z) => { const a = (x + 0.5) / nx * 2 - 1, b = (z + 0.5) / nz * 2 - 1; return vnoise(x * 0.42 + sd, z * 0.42 + y * 0.9) * 0.9 + 0.42 - (a * a + b * b) * 0.7 - Math.abs(y / ny - 0.42) * 0.75 > 0.12; };
      for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) full[(y * nz + z) * nx + x] = fill(x, y, z) ? 1 : 0;
      for (let y = 0; y < ny; y++) for (let z = 0; z < nz; z++) for (let x = 0; x < nx; x++) { if (!on(x, y, z)) continue; for (const f of F) { const open = (i, k) => on(i, y, k) && !on(i + f[0], y + f[1], k + f[2]), dx = f[0] ? 0 : 1, dz = 1 - dx; if (!open(x, z) || open(x - dx, z - dz)) continue; let run = 1; while (open(x + dx * run, z + dz * run)) run++; const b = P.length / 3, a = f[0] ? 0 : f[1] ? 1 : 2, uu = (a + 1) % 3, vv = (a + 2) % 3, sg = f[a]; for (const [i, j] of sg > 0 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [0, 1], [1, 1], [1, 0]]) { const q = [x, y, z]; q[a] += sg > 0 ? 1 : 0; const ln = dx ? 0 : 2; q[uu] += i * (uu === ln ? run : 1); q[vv] += j * (vv === ln ? run : 1); P.push((q[0] - nx / 2) * S, Y + q[1] * SY, (q[2] - nz / 2) * S); Nn.push(...f); A.push(q[1] / ny, X, Z); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(A, 3)); g.setIndex(ix);
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: skyU, transparent: true, vertexShader: 'attribute vec3 aC; varying vec3 vW,vN; varying float vH,vD; uniform float time; void main(){ vN=normal; vH=aC.x; vec2 a=mod(aC.yz+vec2(time*.9,0.)-cameraPosition.xz,2200.)-1100.; vD=length(a); vec3 p=position; p.xz+=a+cameraPosition.xz; vW=p; gl_Position=projectionMatrix*(viewMatrix*vec4(p,1.)); }',
      fragmentShader: `${ENV} uniform vec3 uC0,uC1; varying vec3 vW,vN; varying float vH,vD; void main(){ if(uFlat>.5)discard; vec3 d=normalize(vW-cameraPosition); float g=max(dot(d,uDisk),0.); float l=clamp(.42+.38*dot(vN,normalize(uDisk+vec3(0.,.35,0.)))+.3*vH+.12*vN.y,0.,1.); vec3 c=mix(uC1,uC0,l); c+=uSkG*pow(g,5.)*uGlow*.38; c=mix(c,skyBase(d),smoothstep(420.,1000.,vD)); float a=1.-smoothstep(820.,1080.,vD); if(a<.01)discard; gl_FragColor=outc(c,a); }` }));
    m.frustumCulled = false; m.renderOrder = -1; scene.add(m); return m;
  })();

  /* ---------- the far campus: real heights in 4 m cells under the map picture, wherever blocks are not loaded ---------- */
  const NCX = 58, NCZ = 62, have = new Uint8Array(NCX * NCZ), haveT = new THREE.DataTexture(have, NCX, NCZ, THREE.RedFormat, THREE.UnsignedByteType); haveT.magFilter = haveT.minFilter = THREE.NearestFilter; haveT.unpackAlignment = 1; haveT.needsUpdate = true; U.tHave.value = haveT;
  const land = new THREE.Group(); scene.add(land); land.visible = false; let landReady = false, landDone = false;
  function buildLand(W) {
    // The map image alone cannot distinguish tree crowns from solid hills.
    const heights = fetch('look/canopy.bin', {signal: AbortSignal.timeout(9000)})
      .then(r => r.ok ? r.arrayBuffer() : null).catch(() => null);
    const im = new Image(); im.onload = async () => {
      const bytes = await heights;
      const w = im.width, h = im.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0); const px = x.getImageData(0, 0, w, h).data, YT = Int16Array.from({ length: w * h }, (_, k) => Math.round(W.y0 + px[k * 4] - 0.6)), Y = (i, j) => YT[(j < 0 ? 0 : j < h ? j : h - 1) * w + (i < 0 ? 0 : i < w ? i : w - 1)];
      const crowns = new Int16Array(w*h);
      if (bytes && bytes.byteLength === 2*w*h) {
        const cells = new Uint8Array(bytes);
        for (let i=0; i<crowns.length; i++) if (cells[i*2+1]) {
          YT[i] = W.y0 + cells[i*2];
          crowns[i] = W.y0 + cells[i*2+1];
        }
      }
      const crown = (i,j) => i<0 || j<0 || i>=w || j>=h ? 0 : crowns[j*w+i];
      const high = (i,j) => Math.max(crown(i*2,j*2),crown(i*2+1,j*2),crown(i*2,j*2+1),crown(i*2+1,j*2+1));
      const tex = new THREE.TextureLoader().load('map.jpg'); tex.anisotropy = 4; const mat = new THREE.ShaderMaterial({ uniforms: Object.assign({}, U, { tMap: v(tex), uO: v(new THREE.Vector4(W.x0, W.z0, W.x1 - W.x0 + 1, W.z1 - W.z0 + 1)) }), vertexShader: 'varying vec3 vW,vq; void main(){ vec4 w=modelMatrix*vec4(position,1.),e=viewMatrix*w; vW=w.xyz; vq=e.xyz; gl_Position=projectionMatrix*e; }', side: THREE.DoubleSide, extensions: { derivatives: true },
        fragmentShader: `${ENV} uniform sampler2D tMap,tHave; uniform vec4 uO; uniform float uFrost; varying vec3 vW,vq; void main(){ vec3 n=normalize(normalize(cross(dFdx(vq),dFdy(vq)))*mat3(viewMatrix)); vec2 q=vW.xz-uO.xy-n.xz*.6; float hv=texelFetch(tHave,ivec2(clamp(floor(q/32.),vec2(0.),vec2(${NCX - 1}.,${NCZ - 1}.))),0).r; if(hv>.5&&edgeOut(vW)<.5)discard; if(length(vW.xz-cameraPosition.xz)<140.)discard; vec3 c=pow(texture2D(tMap,vec2(q.x/uO.z,1.-q.y/uO.w)).rgb,vec3(2.2))*.80; c=mix(c,vec3(.42,.47,.56),uFrost*.8*max(n.y,0.)); float g=.86+.28*h21(floor(q*.5)); vec3 L=mix(uHemG,uHemS,n.y*.5+.5)*.8+uSunCol*max(dot(n,uSunDir),0.)*.72; gl_FragColor=outc(envFog(c*g*L,vW),1.); }` });
      // square columns: a top for every cell and a wall wherever the next cell is lower
      const S = 32, jobs = []; for (let bz = 0; bz < h; bz += S) for (let bx = 0; bx < w; bx += S) jobs.push([bx, bz]);
      const Y8 = (i, j) => Math.max(Y(i * 2, j * 2), Y(i * 2 + 1, j * 2), Y(i * 2, j * 2 + 1), Y(i * 2 + 1, j * 2 + 1)), geo = (bx, bz, S, C, w, h, Y) => { const P = [], ix = [], q = (...c) => { const k = P.length / 3; P.push(...c); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); };
        for (let j = bz; j < Math.min(h, bz + S); j++) for (let i = bx; i < Math.min(w, bx + S); i++) { const y = (Y(i, j)), a = i * C, b = a + C, c = j * C, d = c + C; if (i === bx || (Y(i - 1, j)) !== y) { let e = i + 1; while (e < Math.min(w, bx + S) && (Y(e, j)) === y) e++; q(a, y, c, a, y, d, e * C, y, d, e * C, y, c); } let l; if ((l = (Y(i - 1, j))) < y) q(a, l, c, a, l, d, a, y, d, a, y, c); if ((l = (Y(i + 1, j))) < y) q(b, l, d, b, l, c, b, y, c, b, y, d); if ((l = (Y(i, j - 1))) < y) q(b, l, c, a, l, c, a, y, c, b, y, c); if ((l = (Y(i, j + 1))) < y) q(a, l, d, b, l, d, b, y, d, a, y, d); }
        // Expose only the outer faces of each crown. Leave open air between
        // the branches and the ground instead of stretching colours down a wall.
        const top = C === 4 ? crown : high;
        for (let j=bz; j<Math.min(h,bz+S); j++) for (let i=bx; i<Math.min(w,bx+S); i++) {
          const y=top(i,j), floor=Y(i,j);
          if (y<=floor) continue;
          const a=i*C,b=a+C,c=j*C,d=c+C,base=Math.max(floor,y-5);
          q(a,y,c,a,y,d,b,y,d,b,y,c);
          let l;
          if ((l=Math.max(base,top(i-1,j)))<y) q(a,l,c,a,l,d,a,y,d,a,y,c);
          if ((l=Math.max(base,top(i+1,j)))<y) q(b,l,d,b,l,c,b,y,c,b,y,d);
          if ((l=Math.max(base,top(i,j-1)))<y) q(b,l,c,a,l,c,a,y,c,b,y,c);
          if ((l=Math.max(base,top(i,j+1)))<y) q(a,l,d,b,l,d,b,y,d,a,y,d);
          if (base>floor && (C===8 || !(i%2 || j%2))) {
            const x=a+C/2,z=c+C/2;
            q(x-1,floor,z,x+1,floor,z,x+1,base,z,x-1,base,z);
            q(x,floor,z-1,x,floor,z+1,x,base,z+1,x,base,z-1);
          }
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Int16Array(P), 3)); g.setIndex(new THREE.BufferAttribute(P.length / 3 > 65535 ? new Uint32Array(ix) : new Uint16Array(ix), 1)); let lo = 1e9, hi = -1e9; for (let k = 1; k < P.length; k += 3) { if (P[k] < lo) lo = P[k]; if (P[k] > hi) hi = P[k]; } g.boundingSphere = new THREE.Sphere(V3((bx + S / 2) * C, (lo + hi) / 2, (bz + S / 2) * C), Math.hypot(S * C * 0.71, (hi - lo) / 2)); return g; };
      const tile = ([bx, bz]) => { const near = geo(bx, bz, S, 4, w, h, Y), far = geo(bx >> 1, bz >> 1, S >> 1, 8, w >> 1, h >> 1, Y8), m = new THREE.Mesh(near || far, mat); m.userData.g = [near || far, far]; m.position.set(W.x0, 0, W.z0); m.updateMatrix(); m.matrixAutoUpdate = false; m.renderOrder = 1; m.userData.at = [W.x0 + bx * 4, W.z0 + bz * 4, W.x0 + Math.min(w, bx + S) * 4, W.z0 + Math.min(h, bz + S) * 4, bx >> 3, bz >> 3]; land.add(m); };
      const next = () => { const t = performance.now(); while (jobs.length && performance.now() - t < 8) tile(jobs.shift()); if (jobs.length) setTimeout(next, 4); else { landDone = landReady = true; setLevel(level); } }; next();
    };
    im.onerror = () => { landDone = true; }; im.src = 'look/far.png';
  }

  /* ---------- grass blades and loose leaves on the blocks near the camera ---------- */
  const cross = (() => { const p = [], uv = [], ix = []; for (let k = 0; k < 2; k++) { const c = Math.cos(k * 1.571 + 0.4), s = Math.sin(k * 1.571 + 0.4), b = p.length / 3; for (const [a, h] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { p.push(a * c, h, a * s); uv.push(a > 0 ? 1 : 0, h); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); } return { p: new THREE.Float32BufferAttribute(p, 3), uv: new THREE.Float32BufferAttribute(uv, 2), ix: new THREE.Uint16BufferAttribute(ix, 1) }; })();
  const grassMat = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: `attribute vec4 aI; uniform float time,uGrassR; varying vec2 vU; varying vec3 vW; flat varying vec3 vB; flat varying float vM; float hh(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      void main(){ vec3 b=aI.xyz; float r=fract(aI.w),big=hh(floor(b.xz/3.)+.5); vM=step(1.,aI.w); float d=length(b.xz-cameraPosition.xz)/uGrassR,s=1.-smoothstep(.62+.3*r,1.,d); float h=(.07+.10*r+.16*r*r*step(.55,big)*(1.-vM))*s,w=(.09+.06*r)*step(.001,s); float a=r*6.283,c=cos(a),n=sin(a); vec3 q=vec3(position.x*c-position.z*n,position.y,position.x*n+position.z*c); vec3 p=vec3(b.x+q.x*w,b.y+q.y*h-.004,b.z+q.z*w); float g=sin(time*1.6+b.x*.5+b.z*.33)*.5+sin(time*3.1+b.z*1.7)*.25; p.xz+=q.y*h*(vec2(fract(r*17.)-.5,fract(r*31.)-.5)*.9+vec2(.28,.14)*g); vU=uv; vW=p; vB=vec3(b.xz,fract(r*53.)); gl_Position=projectionMatrix*(viewMatrix*vec4(p,1.)); }`,
    fragmentShader: `${ENV}${TURF} varying vec2 vU; varying vec3 vW; flat varying vec3 vB; flat varying float vM; void main(){ vec2 q=vec2(floor(vU.x*7.),floor(vU.y*5.)); float bl=h21(vec2(q.x,vB.z*91.)); if(vU.y>.25+bl*.8||h21(vec2(q.x+3.,vB.z*37.))<.24)discard; vec4 l; vec3 c=turf(vB.xy,vM,l)*(.80+.60*vU.y)*(.86+.3*bl); vec3 n=normalize(vec3((vB.z-.5)*.7,1.,(bl-.5)*.7)); gl_FragColor=outc(envFog(c*envLight(vW,n,.6+.4*vU.y,.8),vW),1.); }` });
  const leafMat = new THREE.ShaderMaterial({ uniforms: U, side: THREE.DoubleSide, vertexShader: `attribute vec4 aI,aL; uniform float time,uLeafR; varying vec2 vU; varying vec3 vW; flat varying vec3 vN,vB; flat varying float vI;
      void main(){ vec3 b=aI.xyz; float d=length(b-cameraPosition)/uLeafR,s=1.-smoothstep(.68+.25*fract(aI.w*7.),1.,d); float a=aI.w*6.283,r=(.80+.32*fract(aI.w*13.))*s,c=cos(a),n=sin(a); vec3 q=vec3(position.x*c-position.z*n,(position.y-.5)*1.5,position.x*n+position.z*c); q.xz+=q.y*(vec2(fract(aI.w*29.),fract(aI.w*41.))-.5)*.7; vec3 w=b+q*r; float p=time*1.1+w.x*.21+w.z*.17; w+=uv.y*vec3(sin(p)*.05+sin(p*2.7+w.y)*.018,sin(p*1.7+w.x)*.014,cos(p*.83+w.y*.3)*.045)*1.7; vU=uv; vW=w; vN=normalize(vec3(aL.x,1.1,aL.z)); vB=floor(b); vI=aL.w; gl_Position=projectionMatrix*(viewMatrix*vec4(w,1.)); }`,
    fragmentShader: `${host.faceShader}${ENV} uniform highp sampler2DArray atlas; uniform sampler2D tKind; varying vec2 vU; varying vec3 vW; flat varying vec3 vN,vB; flat varying float vI; void main(){ vec2 q=floor(vU*12.),r=(q+.5)/12.-.5; if(h21(q+vB.xz*3.1+vB.y)<.3+dot(r,r)*1.9)discard; vec3 c=pow(readFace(atlas,vec3(vU,vI*3.)).rgb,vec3(2.2)); float kd=floor(texelFetch(tKind,ivec2(int(vI),0),0).r*255.+.5); c*=(.86+.3*vU.y)*(kd==8.?vec3(1.05):vec3(1.02,1.0,.84))*(.84+.4*h31(floor(vB/5.)+3.)); gl_FragColor=outc(envFog(c*envLight(vW,vN,.86,1.),vW),1.); }` });
  function inst(mat, a, b, c) { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', cross.p); g.setAttribute('uv', cross.uv); g.setIndex(cross.ix); g.setAttribute('aI', new THREE.InstancedBufferAttribute(a, 4)); if (b) g.setAttribute('aL', new THREE.InstancedBufferAttribute(b, 4)); g.instanceCount = a.length / 4; g.boundingSphere = c; const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.updateMatrixWorld = () => {}; scene.add(m); return m; }
  const plots = new Map(); // chunk key -> {f: blades, l: leaves, ld: leaf directions, x, z, bs, gm, lm}
  function chunkOn(key, r, bs) { const [cx, cz] = key.split(',').map(Number); dropPlot(key); if (r.f && (r.f.length || r.l.length)) plots.set(key, { f: r.f, l: r.l, ld: r.ld, x: bs[0] + 16, z: bs[1] + 16, bs: new THREE.Sphere(V3(bs[0] + 16, 80, bs[1] + 16), 46) }); if (cx >= 0 && cz >= 0 && cx < NCX && cz < NCZ) { have[cz * NCX + cx] = 255; haveT.needsUpdate = true; } farDirty = true; }
  /** Hide the pieces of far campus that lie fully under real blocks. */
  function cullLand() {
    if (!land.visible) return; const c = camera.position, R = U.fogf.value * 0.84;
    for (const m of land.children) { const a = m.userData.at, dx = Math.max(Math.abs(a[0] - c.x), Math.abs(a[2] - c.x)), dz = Math.max(Math.abs(a[1] - c.z), Math.abs(a[3] - c.z)), d = dx * dx + dz * dz; let hid = d < R * R;
      if (hid && d > 19600) for (let j = 0; j < 4 && hid; j++) for (let i = 0; i < 4; i++) { const x = a[4] + i, z = a[5] + j; if (x < NCX && z < NCZ && !have[z * NCX + x]) { hid = false; break; } } m.visible = !hid; if (!hid) { const ex = Math.max(a[0] - c.x, 0, c.x - a[2]), ez = Math.max(a[1] - c.z, 0, c.z - a[3]); m.geometry = m.userData.g[ex * ex + ez * ez > 120000 ? 1 : 0]; } }
  }
  function chunkOff(key) { const [cx, cz] = key.split(',').map(Number); dropPlot(key); if (cx >= 0 && cz >= 0 && cx < NCX && cz < NCZ) { have[cz * NCX + cx] = 0; haveT.needsUpdate = true; } }
  const freeM = (p, k) => { if (p[k]) { scene.remove(p[k]); p[k].geometry.dispose(); p[k] = null; } };
  function dropPlot(key) { const p = plots.get(key); if (!p) return; freeM(p, 'gm'); freeM(p, 'lm'); plots.delete(key); }
  function stepPlots() { const q = LEVELS[level], c = camera.position; let made = 0; for (const p of plots.values()) { const d = Math.max(0, Math.hypot(p.x - c.x, p.z - c.z) - 23); if (d < q.grass && p.f.length) { if (!p.gm && made < 1) { p.gm = inst(grassMat, p.f, null, p.bs); made++; } } else if (p.gm && d > q.grass + 24) freeM(p, 'gm'); if (d < q.leaves && p.l.length) { if (!p.lm && made < 1) { p.lm = inst(leafMat, p.l, p.ld, p.bs); made++; } } else if (p.lm && d > q.leaves + 24) freeM(p, 'lm'); } }

  /* ---------- lamps: the nearest lanterns light the ground around them ---------- */
  const lampLists = new Map(), slots = Array.from({ length: LAMPS }, () => ({ s: null, k: 0 })); let lampAt = 0, fest = true;
  const WARM = [[1, 0.62, 0.3], [1, 0.7, 0.36]], FEST = [[1, 0.42, 0.26], [0.75, 0.86, 0.4], [1, 0.68, 0.28], [1, 0.72, 0.42], [0.72, 0.74, 0.95]];
  /** list: [x,y,z,r,g,b,radius,strength,festiveOnly] */
  function lamps(key, list) { if (list && list.length) lampLists.set(key, list); else lampLists.delete(key); lampAt = 0; }
  function emitters(key, e) { if (!e || !e.length) return lamps(key, null); const L = []; for (let i = 0; i < e.length; i += 3) { const h = Math.abs(Math.floor(e[i]) * 73856093 ^ Math.floor(e[i + 2]) * 19349663); L.push([e[i], e[i + 1], e[i + 2], 0, 0, 0, 15, 2.3, 0, h]); } lamps(key, L); }
  function stepLamps(dt, now) {
    const n = LEVELS[level].lamps, c = camera.position, K = U.lamp.value; if (now > lampAt) { lampAt = now + 220; const best = []; if (K > 0.02) { const fx = -Math.sin(camera.rotation.y) * 7, fz = -Math.cos(camera.rotation.y) * 7; for (const L of lampLists.values()) for (const s of L) { if (s[8] && !fest) continue; const dx = s[0] - c.x - fx, dy = s[1] - c.y, dz = s[2] - c.z - fz, d = Math.sqrt(dx * dx + dy * dy + dz * dz) - s[7] * 3; if (d < 62) best.push([d, s]); } best.sort((a, b) => a[0] - b[0]); }
      const want = []; for (const [, s] of best) { if (want.length >= n) break; if (want.some((q) => Math.abs(q[0] - s[0]) + Math.abs(q[1] - s[1]) + Math.abs(q[2] - s[2]) < 2.6)) continue; want.push(s); } for (const q of slots) q.on = q.s && want.includes(q.s); for (const s of want) if (!slots.some((q) => q.s === s)) { const q = slots.find((o) => !o.on && o.k < 0.02) || null; if (q) { q.s = s; q.k = 0; q.on = true; } } }
    let m = 0; for (let i = 0; i < LAMPS; i++) { const q = slots[i]; q.k += ((q.on && i < n ? 1 : 0) - q.k) * Math.min(1, dt * 5); if (q.k < 0.004 || !q.s) { if (!q.on) q.s = null; continue; } const s = q.s, p = s[9] === undefined ? [s[3], s[4], s[5]] : fest ? FEST[s[9] % 5] : WARM[s[9] % 2], k = s[7] * q.k * K * (0.95 + 0.05 * Math.sin(now * 0.004 + i * 2)); U.uLampP.value[m].set(s[0], s[1], s[2], s[6]); U.uLampC.value[m++].setRGB(p[0] * k, p[1] * k, p[2] * k); } U.uLampN.value = m;
  }

  /* ---------- sun shadows ---------- */
  // at.w is the stored block light (always above 100); parts without it are solid, blocks are cut out by their picture so plants and bars throw their own shape
  const casterMat = new THREE.ShaderMaterial({ colorWrite: false, side: THREE.DoubleSide, uniforms: { atlas: U.atlas }, vertexShader: 'attribute vec4 at; varying vec4 vA;\n#include <skinning_pars_vertex>\nvoid main(){ vA=vec4(at.x/16.,1.-at.y/16.,at.z,at.w);\n#include <begin_vertex>\n#include <skinbase_vertex>\n#include <skinning_vertex>\n#include <project_vertex>\n}', fragmentShader: host.faceShader+'uniform highp sampler2DArray atlas; varying vec4 vA; void main(){ if(vA.w>100.&&readFace(atlas,vA.xyz).a<.5)discard; gl_FragColor=vec4(1.); }' }), eye = V3(), foc = V3(), m4 = new THREE.Matrix4(), bias = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  const mkMap = (n) => { const t = new THREE.WebGLRenderTarget(n, n, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, stencilBuffer: false, format: THREE.RedFormat, type: THREE.UnsignedByteType }); t.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedShortType); t.depthTexture.magFilter = t.depthTexture.minFilter = THREE.LinearFilter; renderer.setRenderTarget(t); renderer.clear(); const h = renderer.properties.get(t.depthTexture).__webglTexture; renderer.state.bindTexture(gl.TEXTURE_2D, h); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); renderer.state.unbindTexture(); renderer.setRenderTarget(null); return t; };
  const mkCam = () => { const c = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 500); c.layers.set(1); c.matrixAutoUpdate = true; return c; }, nearC = mkCam(), farC = mkCam(); let nearT = null, farT = null, backT = null, strip = -1, farDirty = true, farAt = 0; const farPos = V3(1e9), farDir = V3(); let tick = 0;
  function aimCam(c, B, n, ahead) {
    const d = U.uSunDir.value, e = camera.matrixWorld.elements; foc.set(-e[8], 0, -e[10]); if (foc.lengthSq() > 1e-6) foc.normalize(); foc.multiplyScalar(B * ahead).add(camera.position); foc.y = Math.min(camera.position.y, 92); const vh = Math.min(B, B * d.y + 26); m4.lookAt(d, eye.set(0, 0, 0), c.up); const E = m4.elements, tx = 2 * B / n, ty = 2 * vh / n, px = foc.x * E[0] + foc.y * E[1] + foc.z * E[2], py = foc.x * E[4] + foc.y * E[5] + foc.z * E[6], sx = Math.round(px / tx) * tx - px, sy = Math.round(py / ty) * ty - py;
    foc.x += E[0] * sx + E[4] * sy; foc.y += E[1] * sx + E[5] * sy; foc.z += E[2] * sx + E[6] * sy; c.position.copy(d).multiplyScalar(B + 120).add(foc); c.lookAt(foc); if (c.right !== B || c.top !== vh) { c.left = -B; c.right = B; c.top = vh; c.bottom = -vh; c.near = 1; c.far = 2 * B + 240; c.updateProjectionMatrix(); } c.updateMatrixWorld();
  }
  const STRIPS = 8, stripM = { value: new THREE.Matrix4() };
  function drawMap(t, c, u) { const o = scene.overrideMaterial, a = renderer.autoClear; scene.overrideMaterial = casterMat; renderer.autoClear = true; renderer.setRenderTarget(t); renderer.render(scene, c); renderer.setRenderTarget(null); scene.overrideMaterial = o; renderer.autoClear = a; u.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse).premultiply(bias); }
  function shadows(now) {
    const q = LEVELS[level], d = U.uSunDir.value; if (d.y < 0.03 || U.uFlat.value > 0.5) { U.uNearOn.value = U.uFarOn.value = 0; return; }
    const high = camera.position.y > 92 + q.box * 0.9 + 4; /* too far up for the near map to touch the ground */ if (q.near && !high && (tick++ & 1) && U.uNearOn.value) {} else if (q.near && !high) { aimCam(nearC, q.box, q.near, 0.4); drawMap(nearT, nearC, U.uMNear); U.uNearOn.value = 1; } else U.uNearOn.value = 0;
    const moved = farPos.distanceToSquared(camera.position) > 144 || farDir.distanceToSquared(d) > 1e-5; const jump = farPos.distanceToSquared(camera.position) > 3600 || farDir.distanceToSquared(d) > 1e-3 || !U.uFarOn.value;
    if (jump) { strip = -1; farDirty = false; farAt = now + 700; farPos.copy(camera.position); farDir.copy(d); aimCam(farC, q.reach, q.far, 0); drawMap(farT, farC, U.uMFar); U.uFarOn.value = 1; return; }
    if (strip < 0 && (moved || farDirty) && now > farAt) { strip = 0; farDirty = false; farPos.copy(camera.position); farDir.copy(d); aimCam(farC, q.reach, q.far, 0); }
    if (strip >= 0 && (!q.near || !U.uNearOn.value || !(tick & 1))) { // the frames between two near maps carry one strip each
      const n = q.far, h = n / STRIPS; farC.setViewOffset(n, n, 0, strip * h, n, h); farC.updateMatrixWorld(); backT.viewport.set(0, n - (strip + 1) * h, n, h); backT.scissor.copy(backT.viewport); backT.scissorTest = true; drawMap(backT, farC, stripM);
      farC.clearViewOffset(); if (++strip === STRIPS) { strip = -1; farAt = now + 500; backT.scissorTest = false; backT.viewport.set(0, 0, n, n); U.uMFar.value.multiplyMatrices(farC.projectionMatrix, farC.matrixWorldInverse).premultiply(bias); const t = farT; farT = backT; backT = t; U.tFar.value = farT.depthTexture; } }
  }
  /** Solid parts of an object throw shade. */
  function cast(o) { o.traverse((c) => { if (!c.isMesh || !c.material || c.material.transparent || c.material.visible === false) return; if (!c.geometry.boundingSphere) c.geometry.computeBoundingSphere(); if (c.isInstancedMesh || c.geometry.boundingSphere.radius * Math.max(c.scale.x, c.scale.y, c.scale.z) > 0.3) c.layers.enable(1); }); farDirty = true; return o; }

  /* ---------- finish: bloom, sun shafts, tone, grade, vignette (cricket's) ---------- */
  const post = (() => {
    const r = renderer, cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), sc = new THREE.Scene(); quad.frustumCulled = false; sc.add(quad); const VS = 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', M = (u, f) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: f, depthTest: false, depthWrite: false, toneMapped: false }), LIN = 'vec3 L(vec3 c){ return min(pow(max(c,0.),vec3(2.2)),9.); }';
    const bright = M({ t: v(null), px: v(new THREE.Vector2()), th: v(1) }, `uniform sampler2D t; uniform vec2 px; uniform float th; varying vec2 vUv; ${LIN} void main(){ vec3 c=L(texture2D(t,vUv+px*vec2(-.5,-.5)).rgb)+L(texture2D(t,vUv+px*vec2(.5,-.5)).rgb)+L(texture2D(t,vUv+px*vec2(-.5,.5)).rgb)+L(texture2D(t,vUv+px*vec2(.5,.5)).rgb); c*=.25; float l=max(c.r,max(c.g,c.b)); gl_FragColor=vec4(c*smoothstep(th*.75,th*1.8,l),1.); }`);
    const blur = M({ t: v(null), d: v(new THREE.Vector2()) }, 'uniform sampler2D t; uniform vec2 d; varying vec2 vUv; void main(){ vec3 c=texture2D(t,vUv).rgb*.227; c+=(texture2D(t,vUv+d*1.385).rgb+texture2D(t,vUv-d*1.385).rgb)*.316; c+=(texture2D(t,vUv+d*3.231).rgb+texture2D(t,vUv-d*3.231).rgb)*.0703; gl_FragColor=vec4(c,1.); }');
    const ray = M({ t: v(null), s: v(new THREE.Vector2()), as: v(1) }, 'uniform sampler2D t; uniform vec2 s; uniform float as; varying vec2 vUv; void main(){ vec2 d=(s-vUv)/26.; float j=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453); vec2 u=vUv+d*j*.9; vec3 c=vec3(0.); float w=1.,W=0.; for(int i=0;i<24;i++){ vec2 o=(u-s)*vec2(as,1.); c+=min(texture2D(t,u).rgb,2.5)*w*exp(-dot(o,o)*26.); W+=w; w*=.965; u+=d; } gl_FragColor=vec4(c/W,1.); }');
    const comp = M({ t: v(null), b0: v(null), b1: v(null), b2: v(null), rt: v(null), rk: v(0), k: v(0.4), uEx: U.uEx, px: v(new THREE.Vector2()), sat: v(1), lift: v(V3()), gain: v(V3(1, 1, 1)), vig: v(0.3) }, `uniform sampler2D t,b0,b1,b2,rt; uniform float k,uEx,sat,vig,rk; uniform vec3 lift,gain; uniform vec2 px; varying vec2 vUv;
      vec3 fit(vec3 x){ vec3 a=x*(x+0.0245786)-0.000090537,b=x*(0.983729*x+0.4329510)+0.238081; return a/b; }
      vec3 aces(vec3 c){ const mat3 A=mat3(vec3(0.59719,0.07600,0.02840),vec3(0.35458,0.90834,0.13383),vec3(0.04823,0.01566,0.83777)); const mat3 B=mat3(vec3(1.60475,-0.10208,-0.00327),vec3(-0.53108,1.10813,-0.07276),vec3(-0.07367,-0.00605,1.07602)); return clamp(B*fit(A*(c*uEx/.6)),0.,1.); }
      float mx(vec3 c){ return max(c.r,max(c.g,c.b)); }
      void main(){ vec3 c=texture2D(t,vUv).rgb; { vec3 a=texture2D(t,vUv+vec2(px.x,0.)).rgb,b=texture2D(t,vUv-vec2(px.x,0.)).rgb,d=texture2D(t,vUv+vec2(0.,px.y)).rgb,e=texture2D(t,vUv-vec2(0.,px.y)).rgb; float m=max(max(mx(a),mx(b)),max(mx(d),mx(e))); if(mx(c)>m*1.22+.02)c=(a+b+d+e)*.25; } /* lone bright pixels are hairline gaps between block faces */
        c=pow(max(c,0.),vec3(2.2)); c+=(texture2D(b0,vUv).rgb*.35+texture2D(b1,vUv).rgb*.35+texture2D(b2,vUv).rgb*.45)*k; if(rk>0.)c+=texture2D(rt,vUv).rgb*rk; c=aces(c); c=mix(vec3(dot(c,vec3(.2126,.7152,.0722))),c,sat)*gain+lift; vec2 q=vUv-.5; c*=1.-vig*smoothstep(.12,.62,dot(q,q)*1.55);
        c=clamp(c,0.,1.); c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c)); c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; gl_FragColor=vec4(c,1.); }`);
    let main = null, oct = null, rayT = null, W = 0, H = 0, S = 0, rays = 0; const sv = V3(), ev = V3();
    const free = () => { if (main) { main.dispose(); rayT.dispose(); oct.flat().forEach((t) => t.dispose()); main = null; } }, pass = (m, t) => { quad.material = m; r.setRenderTarget(t); r.render(sc, cam); };
    return {
      size(w, h, s) { if (main && w === W && h === H && s === S) return; free(); W = w; H = h; S = s; const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false }, T = (k) => new THREE.WebGLRenderTarget(Math.max(4, (w / k) | 0), Math.max(4, (h / k) | 0), o); main = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, stencilBuffer: true, samples: s }); /* with a stencil the depth has 24 bits; without one it has 16, and flat things on walls flicker */ r.properties.get(main).__ignoreDepthValues = true; oct = [2, 4, 8].map((k) => [T(k), T(k)]); rayT = T(4); bright.uniforms.px.value.set(1 / w, 1 / h); comp.uniforms.px.value.set(1 / w, 1 / h); ray.uniforms.as.value = w / h; },
      prepare() { for (const m of [bright, blur, ray, comp]) { quad.material = m; r.compile(sc, cam); } },
      free, look(t) { const u = comp.uniforms; bright.uniforms.th.value = t.bloom[0]; u.k.value = t.bloom[1]; u.sat.value = t.sat; u.lift.value.set(...t.lift); u.gain.value.set(...t.gain); u.vig.value = t.vig; rays = t.rays; },
      draw() { r.setRenderTarget(main); r.clear(); r.render(scene, camera); const o = oct, u = comp.uniforms, B = blur.uniforms; bright.uniforms.t.value = main.texture; pass(bright, o[0][0]);
        const s = sv.copy(U.uDisk.value).multiplyScalar(500).add(ev.setFromMatrixPosition(camera.matrixWorld)).project(camera), on = rays > 0 && U.uFlat.value < 0.5 && s.z < 1 && Math.abs(s.x) < 1.5 && Math.abs(s.y) < 1.5; u.rk.value = on ? rays * Math.min(1, (1.5 - Math.max(Math.abs(s.x), Math.abs(s.y))) * 2.5) : 0; if (on) { ray.uniforms.s.value.set(s.x * 0.5 + 0.5, s.y * 0.5 + 0.5); ray.uniforms.t.value = o[0][0].texture; pass(ray, rayT); } u.rt.value = rayT.texture;
        for (let i = 0; i < 3; i++) { const a = o[i][0], b = o[i][1]; if (i) { B.t.value = o[i - 1][0].texture; B.d.value.set(0, 0); pass(blur, a); } for (let k = 0; k <= i; k++) { B.t.value = a.texture; B.d.value.set((1 + k) / a.width, 0); pass(blur, b); B.t.value = b.texture; B.d.value.set(0, (1 + k) / a.height); pass(blur, a); } }
        u.t.value = main.texture; u.b0.value = o[0][0].texture; u.b1.value = o[1][0].texture; u.b2.value = o[2][0].texture; pass(comp, null); },
    };
  })();

  /* ---------- order: blocks nearest first, so what they hide is never shaded ---------- */
  const zOf = (it) => { const o = it.object; if (!o.userData.chunk) return -1; const c = o.geometry.boundingSphere.center, p = sortCam; return (c.x - p.x) * (c.x - p.x) + (c.z - p.z) * (c.z - p.z); }, sortCam = V3();
  renderer.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || a.material.id - b.material.id || zOf(a) - zOf(b) || a.z - b.z || a.id - b.id);
  renderer.setTransparentSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || (a.object.userData.chunk && b.object.userData.chunk ? zOf(b) - zOf(a) : b.z - a.z) || a.id - b.id);

  /* ---------- levels, moods, one frame ---------- */
  let level = -1, survival = false, mood = MOODS.day; const size = new THREE.Vector2();
  function setLevel(n) { n = Math.max(0, Math.min(LEVELS.length - 1, n)); const q = LEVELS[n]; if (n !== level) { level = n; if (nearT) { nearT.depthTexture.dispose(); nearT.dispose(); nearT = null; } for (const t of [farT, backT]) if (t) { t.depthTexture.dispose(); t.dispose(); } strip = -1; U.uFarOn.value = 0; nearT = mkMap(q.near || 16); farT = mkMap(q.far); backT = mkMap(q.far); U.tNear.value = nearT.depthTexture; U.tFar.value = farT.depthTexture; U.uNearPx.value = 1 / (q.near || 16); U.uFarPx.value = 1 / q.far; U.uGrassR.value = q.grass || 1; U.uLeafR.value = q.leaves || 1; farDirty = true; farAt = 0; U.uPost.value = q.post ? 1 : 0; U.uNearOn.value = 0; if (!q.post) post.free(); resize(); }
    land.visible = q.land && landReady; U.uLand.value = land.visible ? 1 : 0; }
  function resize() { if (level < 0 || !LEVELS[level].post) return; renderer.getDrawingBufferSize(size); post.size(Math.max(2, size.x), Math.max(2, size.y), LEVELS[level].samples); }
  function setMood(name, festive) {
    fest = festive; mood = MOODS[name === 'night' && festive ? 'christmas' : name]; const t = mood; U.uSunDir.value.set(...t.dir).normalize(); U.uDisk.value.set(...t.disk).normalize(); lin(t.sun[0], t.sun[1], U.uSunCol.value); lin(t.hemi[0], t.hemi[2], U.uHemS.value); lin(t.hemi[1], t.hemi[2], U.uHemG.value); lin(t.sky[0], 1, U.uSkT.value); lin(t.sky[1], 1, U.uSkM.value); lin(t.sky[2], 1, U.uSkH.value); lin(t.sky[3], 1, U.uSkG.value);
    U.uSkyK.value = t.skyK; U.uGlow.value = t.glow; U.uDiskK.value = t.diskK; lin(t.streak[0], 1, U.uStC.value); U.uStK.value = t.streak[1]; lin(t.cloud[0], t.skyK, U.uC0.value); lin(t.cloud[1], t.skyK, U.uC1.value); U.uFogD.value = t.fog; U.uHaze.value = t.haze; U.uEx.value = t.ex; U.lamp.value = t.lamp; U.uWin.value = t.win; U.stars.value = t.stars; U.moon.value = t.moon; U.uNightK.value = t.lamp >= 1 ? 1 : 0; post.look(t); farDirty = true; farAt = 0; lampAt = 0;
  }
  /* Survival and Creative run a clock: the same moods, blended through the day, with rain, thunder and lightning on top */
  const COLS = ['uSunCol', 'uHemS', 'uHemG', 'uSkT', 'uSkM', 'uSkH', 'uSkG', 'uStC', 'uC0', 'uC1'], NUMS = ['ex', 'glow', 'diskK', 'fog', 'haze', 'lamp', 'win', 'rays', 'sat', 'vig'], mix3 = { bloom: [0, 0], lift: [0, 0, 0], gain: [0, 0, 0] };
  const LINM = Object.fromEntries(Object.entries(MOODS).map(([k, t]) => [k, { t, c: [lin(t.sun[0], t.sun[1]), lin(t.hemi[0], t.hemi[2]), lin(t.hemi[1], t.hemi[2]), lin(t.sky[0], t.skyK), lin(t.sky[1], t.skyK), lin(t.sky[2], t.skyK), lin(t.sky[3], t.skyK), lin(t.streak[0]), lin(t.cloud[0], t.skyK), lin(t.cloud[1], t.skyK)] }]));
  const step01 = (a, b, x) => { const q = Math.max(0, Math.min(1, (x - a) / (b - a))); return q * q * (3 - 2 * q); }, dirT = V3(), W3 = [0, 0, 0], M3 = [LINM.day, LINM.sunset, LINM.night];
  /** a = sun angle (0 sunrise, PI/2 noon), rain, thunder, flash and snow lying on the ground 0..1, bright = night vision */
  function setClock(a, rain, thunder, flash, frost, bright) {
    const sy = Math.sin(a), sx = Math.cos(a), day = step01(0.12, 0.46, sy), night = 1 - step01(-0.3, -0.05, sy), dry = 1 - rain; W3[0] = day; W3[2] = night; W3[1] = 1 - day - night; M3[2] = fest ? LINM.christmas : LINM.night;
    for (let i = 0; i < COLS.length; i++) { const o = U[COLS[i]].value.setRGB(0, 0, 0); for (let k = 0; k < 3; k++) { const c = M3[k].c[i], w = W3[k]; o.r += c.r * w; o.g += c.g * w; o.b += c.b * w; } }
    for (const n of NUMS) mix3[n] = M3[0].t[n] * W3[0] + M3[1].t[n] * W3[1] + M3[2].t[n] * W3[2]; for (const n of ['bloom', 'lift', 'gain']) for (let i = 0; i < mix3[n].length; i++) mix3[n][i] = M3[0].t[n][i] * W3[0] + M3[1].t[n][i] * W3[1] + M3[2].t[n][i] * W3[2];
    const g = (day * 0.40 + W3[1] * 0.17 + night * 0.012) * (1 - 0.45 * thunder), am = (day * 0.60 + W3[1] * 0.40 + night * 0.17) * (1 - 0.35 * thunder), to = (u, k, r, gg, b) => { const c = U[u].value; c.r += (r * k - c.r) * rain; c.g += (gg * k - c.g) * rain; c.b += (b * k - c.b) * rain; };
    to('uSkT', g, 0.60, 0.70, 0.84); to('uSkM', g, 0.86, 0.94, 1.04); to('uSkH', g, 1.06, 1.12, 1.2); to('uSkG', g, 1, 1, 1); to('uC0', g, 0.8, 0.86, 0.95); to('uC1', g, 0.42, 0.48, 0.58); to('uHemS', am, 0.84, 0.94, 1.1); to('uHemG', am, 0.42, 0.45, 0.46);
    const up = sy > 0, near = Math.min(1, Math.abs(sy) / 0.07); U.uSunCol.value.multiplyScalar(near * near * (1 - 0.86 * rain) * (up ? 1 : step01(-0.02, -0.22, sy) || 0)); dirT.set(up ? sx * 0.9 : -sx * 0.9, Math.max(Math.abs(sy), 0.12), up ? 0.32 : -0.32).normalize(); if (dirT.distanceToSquared(U.uSunDir.value) > 1.2e-5) U.uSunDir.value.copy(dirT);
    const moonUp = sy < -0.14; U.uDisk.value.set(moonUp ? -sx * 0.9 : sx * 0.9, moonUp ? -sy : sy, moonUp ? -0.32 : 0.32).normalize(); const mn = moonUp ? step01(0.14, 0.24, -sy) : 0; U.moon.value = mn * dry; U.stars.value = night * dry; U.uGlow.value = mix3.glow * dry * (moonUp ? mn : step01(-0.14, 0.02, sy)); U.uDiskK.value = moonUp ? 0 : Math.max(mix3.diskK, 7) * dry * dry;
    U.uStK.value = (M3[0].t.streak[1] * day + M3[1].t.streak[1] * W3[1] + M3[2].t.streak[1] * night) * dry; U.uSkyK.value = 1; U.uFogD.value = mix3.fog + (0.0042 - mix3.fog) * rain; U.uHaze.value = mix3.haze * dry; U.uEx.value = mix3.ex; U.lamp.value = Math.max(mix3.lamp, rain * 0.35, thunder * 0.6); U.uWin.value = Math.max(mix3.win, rain * 0.3, thunder * 0.5); U.uNightK.value = night; U.uInn.value = 1 - 0.66 * night; U.uWet.value = rain * (1 - Math.min(1, frost * 3)); U.uFrost.value = frost;
    if (flash > 0) for (const [n, k] of [['uHemS', 2.2], ['uSkT', 0.5], ['uSkM', 0.6], ['uSkH', 0.7], ['uC0', 0.9], ['uC1', 0.6]]) { const c = U[n].value, f = flash * k; c.r += f * 0.86; c.g += f * 0.93; c.b += f * 1.15; }
    if (bright) { const c = U.uHemS.value, d = U.uHemG.value; c.setRGB(Math.max(c.r, 0.5), Math.max(c.g, 0.55), Math.max(c.b, 0.62)); d.setRGB(Math.max(d.r, 0.4), Math.max(d.g, 0.42), Math.max(d.b, 0.42)); }
    mix3.rays *= dry; mix3.sat *= 1 - 0.16 * rain; post.look(mix3);
  }
  let last = 0, landTick = 0;
  function render(now) {
    const dt = Math.min(0.1, (now - last) / 1000) || 0.016; last = now; U.uCamP.value.copy(camera.position); sortCam.copy(camera.position); if (survival) U.uFlat.value = U.fogn.value === 0 ? 1 : 0; stepPlots(); if (!(landTick++ % 12)) cullLand(); stepLamps(dt, now); const au = scene.matrixWorldAutoUpdate; scene.updateMatrixWorld(); camera.updateMatrixWorld(); scene.matrixWorldAutoUpdate = false; shadows(now); clouds.visible = U.uFlat.value < 0.5; if (LEVELS[level].post) { resize(); post.draw(); renderer.setRenderTarget(null); } else { renderer.setRenderTarget(null); renderer.render(scene, camera); } scene.matrixWorldAutoUpdate = au;
  }
  function setSurvival(on) { if (on === survival) return; survival = on; U.uDeep.value = on ? 1 : 0; if (!on) { U.uFlat.value = U.uWet.value = U.uFrost.value = 0; U.uInn.value = 1; setMood(MOODS.sunset === mood ? 'sunset' : MOODS.day === mood ? 'day' : 'night', fest); } setLevel(level); }
  /** Ask for every program the campus will need, without waiting for any of them. renderer.programsPending() tells how many are left. */
  function prepare(mats) {
    const g = new THREE.Group(), box = new THREE.BoxGeometry(1, 1, 1), I = (c) => { const m = new THREE.InstancedMesh(box, casterMat, 1); if (c) m.setColorAt(0, C()); return m; };
    g.add(new THREE.Mesh(box, casterMat), I(false), I(true), new THREE.Mesh(box, grassMat), new THREE.Mesh(box, leafMat), ...mats.map((m) => new THREE.Mesh(box, m)), ...extra.map(([m, o]) => new THREE.Mesh(o, m))); scene.add(g);
    try { renderer.compile(scene, camera); post.prepare(); } finally { scene.remove(g); box.dispose(); }
  }
  /** Draw everything once, seen or not, so no shader is prepared in the middle of play. */
  function warm() {
    const back = []; scene.traverse((o) => { if (o.isMesh || o.isPoints || o.isLine || o.isSprite) { back.push([o, o.visible, o.frustumCulled]); o.frustumCulled = false; } else back.push([o, o.visible, null]); o.visible = true; });
    for (const m of new Set(back.map(([o]) => o.material).flat())) if (m && m.visible === false && m.opacity === 0) { m.visible = true; m.userData.hid = 1; }
    try { farAt = 0; U.uFarOn.value = 0; tick = 0; render(performance.now()); wait(); } finally { for (const [o, v0, f] of back) { o.visible = v0; if (f !== null) o.frustumCulled = f; const m = o.material; if (m && m.userData && m.userData.hid) { m.visible = false; delete m.userData.hid; } } }
    for (let i = 0; i < 3; i++) render(performance.now()); wait();
  }
  const one = new Uint8Array(4); function wait() { gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); renderer.state.reset(); }
  /** Milliseconds for one whole frame, processor and graphics together. */
  function time(n = 6) { render(performance.now()); wait(); const t = performance.now(); let k = 0; while (k < n) { render(performance.now()); wait(); k++; if (performance.now() - t > 400) break; } return (performance.now() - t) / k; }
  /** 1 lawn, 2 leaves, 3 bark, 4 polished, 5 metal, 6 plants, 7 moss lawn, 8 blossom, 9 built */
  const kindOf = ([n, s]) => n === 'grass_block' ? 1 : n === 'moss_block' ? 7 : /cherry_leaves|flowering_azalea_leaves/.test(n) ? 8 : /leaves|vine/.test(n) ? 2 : /_log$/.test(n) ? 3 : s === 7 || /lily_pad|wildflowers/.test(n) ? 6 : /iron|copper|gold/.test(n) && !/ore/.test(n) ? 5 : /polished|quartz|smooth_stone$|glass/.test(n) ? 4 : s && !/^(stone|water|gravel|andesite|granite|diorite|lava|dirt|mud|coarse_dirt|dirt_path|air)$|_ore$/.test(n) ? 9 : 0;
  function kinds(PAL) {
    const K = new Uint8Array(256), d = new Uint8Array(1024), t = new THREE.DataTexture(d, 256, 1, THREE.RGBAFormat); PAL.forEach((p, i) => { if (p) d[i * 4] = K[i] = kindOf(p); }); t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; U.tKind.value = t; return K;
  }
  /** A block type that joins the palette later (Survival and Creative). */
  function kind(K, i, p) { const k = p ? kindOf(p) : 0; if (K[i] === k) return; K[i] = k; U.tKind.value.image.data[i * 4] = k; U.tKind.value.needsUpdate = true; }
  window.NitaLook.now = { U, scene, clouds, dome, land, renderer, camera, setLevel, get level() { return level; } }; // for the picture tests
  setLevel(touch ? 0 : 2); setMood('sunset', true);
  return { ENV, FO, FS, FT, lite, liteEnv, later, envU, dress, cast, caster: casterMat, setLevel, setMood, setClock, setSurvival, buildLand, kinds, kind, chunkOn, chunkOff, lamps, emitters, resize, render, warm, wait, prepare, get landDone() { return landDone; }, time, rng, hash2, get level() { return level; }, shade() { farDirty = true; }, clear() { plots.forEach((_, k) => dropPlot(k)); } };
};
