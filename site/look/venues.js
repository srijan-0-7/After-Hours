// The insides of the ABV dome and the ABV indoor hall as they look on the campus. Their shapes and pictures are made once, by
// tools/bake-venues.mjs from venues-make.js, and loaded here ready to draw, so no device has to build them at start-up.
// Pictures only: blocks, collisions and the places to play stay where index.html has them.
const THREE = globalThis.THREE, PI = Math.PI;
export const BAD = { cx: 1121.5, cz: 292.5, X: 22.1, Z: 20, BAY: 6.5 }, TT = { cx: 1157.55, cz: 294, X: 13.95, Z: 20.6, BAY: 6.5 }, SILL = 6.6, HEAD = 9.2, HY = 75;
export const DX = 1212.5, DZ = 330.5, DY = 74, DR = 26.7, BAYS = 24, W1 = [4.9, 7.3], W2 = [8.1, 10.1], EAVE = 11.2;

/* ---------- light in the rooms ---------- */
const f1 = (v) => v.toFixed(3);
/* win(p, d) = how much window a ray from p along d meets: carries the sun onto floors and walls, and the sky into polished floors */
const WIN_HALL = `
float win(vec3 p,vec3 d){ d.x+=abs(d.x)<1e-4?1e-4:0.; d.z+=abs(d.z)<1e-4?1e-4:0.; float X=d.x>0.?${f1(TT.cx + TT.X)}:${f1(BAD.cx - BAD.X)},tx=(X-p.x)/d.x,Z=d.z>0.?${f1(BAD.cz + BAD.Z)}:${f1(BAD.cz - BAD.Z)},tz=(Z-p.z)/d.z; if(p.x+d.x*tz>${f1(TT.cx - TT.X)}){ Z=d.z>0.?${f1(TT.cz + TT.Z)}:${f1(TT.cz - TT.Z)}; tz=(Z-p.z)/d.z; }
  float t=min(tx,tz),y=p.y+d.y*t-${f1(HY)}; if(t<0.||y<${f1(SILL + 0.1)}||y>${f1(HEAD)})return 0.; float u,b; if(tx<tz){ u=p.z+d.z*t; if(d.x<0.){ b=${f1(BAD.Z * 2 / 6)}; u-=${f1(BAD.cz - BAD.Z)}; } else { b=${f1(TT.Z * 2 / 6)}; u-=${f1(TT.cz - TT.Z)}; } } else { u=p.x+d.x*t; if(u<${f1(TT.cx - TT.X)}){ b=${f1(BAD.X * 2 / 7)}; u-=${f1(BAD.cx - BAD.X)}; if(mod(floor(u/b),2.)>.5)return 0.; } else { b=${f1(TT.X * 2 / 4)}; u-=${f1(TT.cx - TT.X)}; } }
  float q=mod(u,b)-.6,w=b-1.2; if(q<0.||q>w)return 0.; float n=floor(w/.9+.5),g=fract(q/w*n),h=fract((y-${f1(SILL + 0.1)})/${f1((HEAD - SILL - 0.1) / 3)}); return step(.05,g)*step(g,.95)*step(.04,h)*step(h,.96); }`;
const WIN_DOME = `
float win(vec3 p,vec3 d){ vec2 o=p.xz-vec2(${f1(DX)},${f1(DZ)}); float a=max(dot(d.xz,d.xz),1e-6),b=dot(o,d.xz),c=dot(o,o)-${f1(DR * DR)},k=b*b-a*c; if(k<0.)return 0.; float t=(-b+sqrt(k))/a,y=p.y+d.y*t-${f1(DY)}; bool lo=y>${f1(W1[0])}&&y<${f1(W1[1])},hi=y>${f1(W2[0])}&&y<${f1(W2[1])}; if(!lo&&!hi)return 0.; vec2 q=o+d.xz*t; float g=fract((atan(q.y,q.x)-1.570796)/${f1(2 * PI / BAYS)}+.5); if(g<.07||g>.93)return 0.; float m=fract((g-.07)/.86*(lo?4.:5.)),h=fract(lo?(y-${f1(W1[0])})/1.2:(y-${f1(W2[0])})/1.0); return step(.04,m)*step(m,.96)*step(.04,h)*step(h,.96); }`;
/* uLift settles ties: of two surfaces in one place the one with more lift is in front, seen from anywhere. It is a share of the distance, changes only the depth and moves nothing on the picture. Blocks have none, and every face has a rank of its own for ties inside one piece. */
const VS = 'uniform float uLift; varying vec3 vW,vN; varying vec2 vU; varying vec3 vK; void main(){ vW=position; vN=normal; vU=uv; vK=color.rgb*4.; gl_Position=projectionMatrix*(viewMatrix*vec4(position,1.)); gl_Position.z+=projectionMatrix[3][2]*(uLift+fract(float(gl_VertexID/4)*.618034)*.0005); }';
const FS = (o) => `varying vec3 vW,vN; varying vec2 vU; varying vec3 vK; uniform sampler2D map,uPool; uniform vec4 uArea; uniform vec3 uCamP; uniform float uLampY,uFest; uniform sampler2D tCut; uniform vec4 uCut;
/* a wall or floor block that was dug out takes its facing with it */
bool gone(vec3 p){ ivec3 q=ivec3(floor(p-uCut.xyz)); ivec2 s=textureSize(tCut,0); int d=int(uCut.w); return q.x>=0&&q.x<s.x&&q.z>=0&&q.z<d&&q.y>=0&&q.y*d<s.y&&texelFetch(tCut,ivec2(q.x,q.z+q.y*d),0).r>.5; }
#define cameraPosition uCamP
${o.env}${o.dome ? WIN_DOME : WIN_HALL}
void main(){ vec4 tx=texture2D(map,vU); ${o.cut ? `if(tx.a<${f1(o.cut)})discard;` : ''} vec3 alb=tx.rgb*vK,n=normalize(gl_FrontFacing?vN:-vN),e=normalize(vW-cameraPosition),c; if(uCut.w>.5&&(gone(vW-n*.55)||gone(vW-n*1.3)))discard; float al=${o.net ? 'tx.a' : o.clear ? '.20' : '1.'};
 float on=mix(.35,1.,smoothstep(0.,.8,lamp)); vec3 lampC=mix(vec3(1.,.94,.84),vec3(1.,.80,.56),smoothstep(.2,1.,lamp));
 ${o.lit ? 'c=(vK.r>.99&&vK.g>.99&&vK.b>.99?lampC*mix(2.2,3.4,on):vK*2.6)/uEx;' : `
 vec2 pu=(vW.xz-uArea.xy)/uArea.zw; vec4 pool=texture2D(uPool,pu); float up=n.y,sd=abs(n.x)*.10+abs(n.z)*.0,low=clamp((uLampY-vW.y)*.6,0.,1.);
 vec3 hemi=mix(vec3(.40,.34,.29),vec3(.70,.69,.68),up*.5+.5)*(1.-sd); hemi*=mix(vec3(1.,.985,.95),vec3(1.12,.95,.76),smoothstep(0.,.7,lamp)); hemi*=mix(1.,.78,uNightK);
 vec3 L=hemi*.60+lampC*pool.r*on*low*(.30+.70*max(up,0.)+.22*(1.-abs(up)))*.92;
 float s=win(vW+n*.04,uSunDir)*(1.-uNightK*.8); ${o.dome ? 's=max(s,step(vW.y,90.)*sunShadow(vW,n)*(1.-uNightK*.88));' : ''} vec3 sun=uSunCol*vec3(1.,.94,.86)*s*uEx; L+=sun*max(dot(n,uSunDir),0.)*1.7; L+=uSunCol*uEx*.055*(1.-uNightK)*(.6+.4*dot(n,vec3(uSunDir.x,-.35,uSunDir.z)));
 c=alb*L/uEx; ${o.gloss ? `
 vec3 r=reflect(e,n); vec2 cell=floor(vW.xz*36.); float j0=h21(cell),d0=clamp(1.-length(vW-cameraPosition)/70.,.3,1.),fr=(.022+.98*pow(1.-max(-e.y,0.),4.))*${f1(o.gloss)}; vec3 rf=vec3(.13,.12,.11)/uEx,sk=mix(skyBase(normalize(vec3(r.x,.16,r.z)))*1.25,vec3(.05,.07,.12)/uEx,uNightK);
 float wv=0.,lv=0.; for(int k=0;k<6;k++){ float a=(float(k)+j0)/6.-.5; vec3 q3=normalize(vec3(r.x+a*.035*r.z+(j0-.5)*.012,r.y*(1.+a*.75)+a*.035,r.z-a*.035*r.x)); wv+=win(vW,q3); vec2 q=(vW.xz+q3.xz*((uLampY-vW.y)/max(q3.y,.03))-uArea.xy)/uArea.zw; if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.)lv+=texture2D(uPool,q).g; } rf+=sk*wv/6.+lampC*lv/6.*2.4*on/uEx; float dk=1.-smoothstep(.25,.7,dot(alb,vec3(.33)))*.5; c+=rf*fr*dk*d0;` : ''}
 ${o.clear ? 'c=c*.4+skyBase(vec3(e.x,abs(e.y),e.z))*.25;' : ''}`}
 gl_FragColor=outc(envFog(c,vW),al); }`;
const PANE = (env) => `varying vec3 vW; uniform vec3 uCamP;
#define cameraPosition uCamP
${env}
void main(){ vec3 d=normalize(vW-cameraPosition); d.y=abs(d.y)*.6+.05; vec3 c=skyBase(normalize(d))*mix(1.12,.9,uNightK); float t=h21(floor(vW.xz*1.3)+floor(vW.y*1.6)); c*=.92+.16*t; gl_FragColor=outc(envFog(c,vW),1.); }`;
/* beams of light under the windows: every window drawn out along the sun */
const BEAM_V = 'attribute float aE; uniform vec3 uSunDir; varying float vE; varying vec3 vW; void main(){ vE=aE; vec3 w=position-uSunDir*aE*17.; vW=w; gl_Position=projectionMatrix*(viewMatrix*vec4(w,1.)); }', BEAM_F = 'varying float vE; varying vec3 vW; uniform vec3 uSunCol,uSunDir,uCamP; uniform float uK,uNightK,uFloor; void main(){ float f=(1.-vE)*smoothstep(0.,.06,vE)*smoothstep(0.,1.5,vW.y-uFloor)*smoothstep(.6,3.,length(vW-uCamP)); vec3 c=pow(max(uSunCol*uK*f*f*(1.-uNightK),0.),vec3(1./1.6)); gl_FragColor=vec4(c,1.); }';

/* ---------- putting it into the campus ---------- */
/** One picture as a texture, decoded away from the main thread. */
async function picture(m, aniso, small) {
  const file = small && m.small || m.file;
  for (let attempt = 0; attempt < 3; attempt++) {
    const im = new Image(), url = new URL('venues/' + file, import.meta.url);
    if (attempt) url.searchParams.set('retry', attempt);
    im.src = url.href;
    try {
      await im.decode();
      const t = new THREE.Texture(im);
      t.encoding = THREE.sRGBEncoding;
      if (m.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.magFilter = m.pixel ? THREE.NearestFilter : THREE.LinearFilter;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.anisotropy = aniso;
      t.needsUpdate = true;
      return t;
    } catch (e) {
      if (attempt === 2) throw e;
      await new Promise(resolve => setTimeout(resolve, 400 * (attempt + 1)));
    }
  }
}
export async function build({ scene, camera, LOOK, U, touch, aniso = 8 }) {
  const res = await fetch(new URL('venues.bin', import.meta.url)); if (!res.ok) throw new Error('venues.bin ' + res.status);
  let raw = await res.arrayBuffer(); const h0 = new Uint8Array(raw, 0, 2); if (h0[0] === 31 && h0[1] === 139) raw = await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();   // packed on hosts that do not shrink it themselves
  const n0 = new DataView(raw).getUint32(0, true), data = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, n0))), base0 = 4 + n0 + (4 - n0 % 4) % 4;
  const white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.encoding = THREE.sRGBEncoding; white.needsUpdate = true;
  const maps = await Promise.all(data.images.map((m) => picture(m, aniso, touch))), rooms = [], canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }; if (!LOOK) return null;
  const finish = (name, box, list, fest, lamps, panes, dome, lampY) => {
    const g = new THREE.Group(); g.name = 'inside-' + name; const area = [box[0], box[2], box[1] - box[0], box[3] - box[2]], n = 256, pc = canvas(n, n), pg = pc.getContext('2d'); pg.fillStyle = '#000'; pg.fillRect(0, 0, n, n); pg.globalCompositeOperation = 'lighter'; const sx = n / area[2], sz = n / area[3];
    for (const [x, , z, w, d, big] of lamps) { const cx = (x - area[0]) * sx, cz = (z - area[1]) * sz, R = (big ? 5.2 : 6.2) * sx, f = pg.createRadialGradient(0, 0, 0, 0, 0, R), k = dome ? 78 : big ? 118 : 74; f.addColorStop(0, `rgb(${k},0,0)`); f.addColorStop(0.45, `rgb(${(k * 0.5) | 0},0,0)`); f.addColorStop(1, 'rgb(0,0,0)'); pg.save(); pg.translate(cx, cz); pg.scale(1, sz / sx); pg.fillStyle = f; pg.fillRect(-R, -R, R * 2, R * 2); pg.restore(); pg.fillStyle = 'rgb(0,235,0)'; pg.fillRect(cx - w * sx / 2, cz - d * sz / 2, Math.max(1, w * sx), Math.max(1, d * sz)); }
    const pool = new THREE.CanvasTexture(pc); pool.flipY = false; pool.minFilter = pool.magFilter = THREE.LinearFilter; pool.generateMipmaps = false; const env = LOOK.ENV, base = { ...LOOK.envU, uPool: { value: pool }, uArea: { value: new THREE.Vector4(...area) }, uLampY: { value: lampY }, tCut: { value: null }, uCut: { value: new THREE.Vector4() } };
    const at = (T, o, n) => new T(raw, base0 + o, n), attr = (T, o, n, s, norm) => new THREE.BufferAttribute(at(T, o, n * s), s, norm);
    const mesh = (d, i, l, up = 0) => { const G = new THREE.BufferGeometry(), n = d.nv; G.setAttribute('position', attr(Float32Array, d.p, n, 3)); G.setAttribute('normal', attr(Int8Array, d.n, n, 4, true)); G.setAttribute('uv', attr(Float32Array, d.u, n, 2)); G.setAttribute('color', attr(Uint16Array, d.c, n, 4, true)); G.setIndex(new THREE.BufferAttribute(n > 65535 ? at(Uint32Array, d.i, d.ni) : at(Uint16Array, d.i, d.ni), 1)); G.computeBoundingSphere(); const see = d.net || d.clear; const make = (env, gloss) => new THREE.ShaderMaterial({ uniforms: { ...base, uLift: { value: 0.0008 + (i + up) * 0.0001 + (d.img === 7 || d.img === 10 || d.cut ? 0.0008 : 0) }, map: { value: d.img < 0 ? white : maps[d.img] } }, vertexShader: VS, fragmentShader: FS({ env, dome, lit: d.lit, gloss, cut: d.net ? 0.02 : d.cut, net: d.net, clear: d.clear }), vertexColors: true, transparent: see, depthWrite: !see, side: d.two || d.net ? THREE.DoubleSide : THREE.FrontSide, extensions: { derivatives: true } }), m = new THREE.Mesh(G, make(env, d.gloss)), lo = make(LOOK.liteEnv, 0); m.userData.lv = [lo, m.material]; LOOK.later(lo, G); if (see) m.renderOrder = 3; return m; };
    list.forEach((d, i) => g.add(mesh(d, i))); let fg = null; if (fest.length) { fg = new THREE.Group(); fest.forEach((d, i) => fg.add(mesh(d, i, fest, list.length))); g.add(fg); }
    const pp = [], pi = [], bp = [], be = [], bi = []; for (const [a, b, c, d, nn] of panes) { const k = pp.length / 3; pp.push(...a, ...b, ...c, ...d); pi.push(k, k + 1, k + 2, k, k + 2, k + 3); for (const t of [0.2, 0.5, 0.8]) { const j = bp.length / 3, mix = (u, v) => u.map((w, i) => w + (v[i] - w) * t), lo = mix(a, b), hi = mix(d, c); for (const [v, e] of [[lo, 0], [hi, 0], [hi, 1], [lo, 1]]) { bp.push(...v); be.push(e); } bi.push(j, j + 1, j + 2, j, j + 2, j + 3); } void nn; }
    const PG = new THREE.BufferGeometry(); PG.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); PG.setIndex(pi); g.add(new THREE.Mesh(PG, new THREE.ShaderMaterial({ uniforms: LOOK.envU, vertexShader: 'varying vec3 vW; void main(){ vW=position; gl_Position=projectionMatrix*(viewMatrix*vec4(position,1.)); }', fragmentShader: PANE(env), side: THREE.DoubleSide, extensions: { derivatives: true } })));
    const BG = new THREE.BufferGeometry(); BG.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); BG.setAttribute('aE', new THREE.Float32BufferAttribute(be, 1)); BG.setIndex(bi); const beam = new THREE.Mesh(BG, new THREE.ShaderMaterial({ uniforms: { uSunCol: U.uSunCol, uSunDir: U.uSunDir, uCamP: U.uCamP, uNightK: U.uNightK, uK: { value: dome ? 0.012 : 0.016 }, uFloor: { value: dome ? DY : HY } }, vertexShader: BEAM_V, fragmentShader: BEAM_F, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); beam.frustumCulled = false; beam.renderOrder = 6; g.add(beam);
    g.traverse((o) => { o.matrixAutoUpdate = false; }); scene.add(g); rooms.push({ name, g, fg, beam, box, cutT: base.tCut, cutO: base.uCut }); return g;
  };
  for (const r of data.rooms) finish(r.name, r.box, r.list, r.fest, r.lamps, r.panes, r.dome, r.lampY);
  /** Survival and Creative: the block at x,y,z of a hall was taken out (on) or put back. */
  function cut(x, y, z, on) { for (const r of rooms) { const [x0, x1, z0, z1] = r.box, X = Math.floor(x0) - 2, Z = Math.floor(z0) - 2, w = Math.ceil(x1) + 2 - X, d = Math.ceil(z1) + 2 - Z, Y = 68, h = 32; if (x < X || x >= X + w || z < Z || z >= Z + d || y < Y || y >= Y + h) continue; let t = r.cutT.value; if (!t) { if (!on) return; t = r.cutT.value = new THREE.DataTexture(new Uint8Array(w * d * h), w, d * h, THREE.RedFormat); t.unpackAlignment = 1; t.magFilter = t.minFilter = THREE.NearestFilter; r.cutO.value.set(X, Y, Z, d); } t.image.data[((y - Y) * d + z - Z) * w + x - X] = on ? 255 : 0; t.needsUpdate = true; return; } }
  return { rooms, cut, /** Rooms are drawn only from inside or close by, once their ground is there. */ cull(festive, loaded) { const c = camera.position; for (const r of rooms) { const [x0, x1, z0, z1] = r.box, dx = Math.max(x0 - c.x, 0, c.x - x1), dz = Math.max(z0 - c.z, 0, c.z - z1), d = Math.hypot(dx, dz); r.g.visible = d < 34 && c.y < 96 && loaded((x0 + x1) / 2, (z0 + z1) / 2); if (r.fg) r.fg.visible = festive; r.beam.visible = LOOK.level > 0 && d < 1; const lv = LOOK.level ? 1 : 0; if (r.lv !== lv) { r.lv = lv; r.g.traverse((o) => { if (o.userData.lv) o.material = o.userData.lv[lv]; }); } } } };
}
