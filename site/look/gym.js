// The ABV gym: draws the room (gym-room.js) with its own light, keeps people from walking through the machines, and runs the five
// exercises right where the machines stand. No scores, nothing saved: one walks in, trains, and walks out.
import { make, STATIONS, MIRROR, BOX, Y } from './gym-room.js';
import { jointed, Rig, HEAD } from './gym-body.js';
import { Work, WORK } from './gym-work.js';
const THREE = globalThis.THREE, f1 = (v) => v.toFixed(3), PARTS = 16;

/* ---------- drawing ---------- */
const VS = (o) => `${o.floor ? '' : 'attribute vec4 aC,aM; uniform float uAct,uBelt; uniform mat4 uPart[' + PARTS + '];'} varying vec3 vW,vN,vK; varying vec2 vU; flat varying vec2 vL; varying float vS;
vec3 dc(vec3 c){ return pow(c,vec3(2.2)); }
void main(){ vec3 p=position,n=normal; ${o.floor ? 'vK=vec3(1.); vS=1.; vL=vec2(0.); vU=uv;' : `float pt=aM.z,hid=step(63.5,pt); pt-=64.*hid; vU=uv; vL=vec2(aM.x,aM.y); vK=dc(aC.rgb); vS=aC.a;
 if(abs(aM.w-uAct)<.5&&uAct>.5){ if(pt>.5){ mat4 m=uPart[int(pt+.5)]; p=(m*vec4(p,1.)).xyz; n=normalize(mat3(m)*n); } if(aM.y>3.5)vU.y-=uBelt; } else if(hid>.5) p=vec3(0.,-900.,0.);`}
 vW=p; vN=n; ${o.mirror ? `p.z=${f1(MIRROR.z * 2)}-p.z;` : ''} gl_Position=projectionMatrix*(viewMatrix*vec4(p,1.)); ${o.mirror ? '' : `gl_Position.z+=projectionMatrix[3][2]*(${o.floor ? '.0004' : '.0008+fract(float(gl_VertexID/4)*.618034)*.0005'});`} }`; // the lift settles ties, as in venues.js
// L: hemisphere light, lamplight from the room picture, daylight near the windows, and the real sun through the real glass
const FS = (o) => `varying vec3 vW,vN,vK; varying vec2 vU; flat varying vec2 vL; varying float vS; uniform highp sampler2DArray map; uniform sampler2D uRoom,uFloorT; uniform vec3 uCamP;
${o.mirror ? `vec3 mCam(){ return vec3(uCamP.xy,${f1(MIRROR.z * 2)}-uCamP.z); }\n#define cameraPosition mCam()` : '#define cameraPosition uCamP'}
${o.env}
vec4 room(vec2 q){ return texture2D(uRoom,(q-vec2(${f1(BOX[0])},${f1(BOX[1])}))/vec2(${f1(BOX[2] - BOX[0])},${f1(BOX[3] - BOX[1])})); }
void main(){ ${o.mirror ? `if(vW.z>${f1(MIRROR.z)})discard; vec3 c0=cameraPosition,dr=vW-c0; vec2 at=c0.xy+dr.xy*((${f1(MIRROR.z)}-c0.z)/dr.z); if(at.x<${f1(MIRROR.x0)}||at.x>${f1(MIRROR.x1)}||at.y<${f1(MIRROR.y0)}||at.y>${f1(MIRROR.y1)})discard;` : ''}
 vec3 n=normalize(vN),e=normalize(vW-cameraPosition),c; ${o.floor ? 'vec3 alb=texture2D(uFloorT,vU).rgb;' : 'vec4 tx=texture(map,vec3(vU,vL.x)); vec3 alb=tx.rgb*tx.rgb*(.76+.24*tx.rgb)*vK;'}
 float on=mix(.45,1.,smoothstep(0.,.8,lamp)); vec3 lampC=mix(vec3(1.,.93,.82),vec3(1.,.79,.55),smoothstep(.2,1.,lamp)); vec4 rm=room(vW.xz+n.xz*.35);
 ${o.floor ? '' : 'if(vL.y>1.5&&vL.y<2.5){ c=vK*lampC*mix(2.2,3.4,on)/uEx; } else if(vL.y>2.5&&vL.y<3.5){ c=alb*1.5/uEx; } else'} {
 float up=n.y,ao=mix(.42,1.,rm.b)*vS,low=clamp((${f1(Y + 2.72)}-vW.y)*2.5,0.,1.);
 vec3 L=mix(vec3(.40,.34,.29),vec3(.74,.71,.68),up*.5+.5)*(1.-abs(n.x)*.10); L*=mix(vec3(1.,.985,.95),vec3(1.10,.93,.74),smoothstep(0.,.7,lamp)); L*=mix(.60,.50,uNightK)*ao;
 L+=lampC*rm.r*on*vS*(low*(.34+.62*max(up,0.)+.26*(1.-abs(up)))+(1.-low)*.16)*.95; L+=(uHemS*.55+uSunCol*vec3(1.,.9,.78)*.10)*uEx*rm.a*(1.-uNightK*.8)*(.55+.45*(1.-abs(up)))*ao;
 float s=sunShadow(vW,n)*(1.-uNightK*.9); L+=uSunCol*vec3(1.,.94,.86)*uEx*s*max(dot(n,uSunDir),0.)*1.35;
 alb=mix(vec3(dot(alb,vec3(.3,.59,.11))),alb,.84); c=alb*L*1.16/uEx; ${o.floor && o.gloss ? `
 vec3 r=reflect(e,n); float fr=.018+.62*pow(1.-max(-e.y,0.),4.),lv=0.,dv=0.; for(int k=0;k<6;k++){ float a=float(k)/5.-.5; vec3 q=normalize(vec3(r.x+a*.05*r.z,r.y*(1.+a*.8)+a*.03,r.z-a*.05*r.x)); vec4 t=room(vW.xz+q.xz*min((${f1(Y + 2.69)}-vW.y)/max(q.y,.03),24.)); lv+=t.g; dv+=t.a; }
 c+=(lampC*lv/6.*2.0*on/uEx+(skyBase(vec3(r.x,.16,r.z))*(1.-uNightK*.8)*.55)*dv/6.*(1.-smoothstep(.25,.8,r.y))+vec3(.10,.09,.08)/uEx)*fr*rm.b;` : ''}
 ${o.floor ? '' : `if(vL.y>.5&&vL.y<1.5){ vec3 r=reflect(e,n); float t=r.y>0.?(${f1(Y + 2.69)}-vW.y)/max(r.y,.05):0.; vec4 q=room(vW.xz+r.xz*min(t,12.)); float fr=.25+.75*pow(1.-max(dot(-e,n),0.),4.); c=c*.75+vK*(lampC*(q.g*2.2*step(.0,r.y)+q.r*.22)*on+vec3(.10,.10,.10)+uHemS*uEx*q.a*.8*(1.-uNightK*.8))*fr/uEx; }`} }
 ${o.mirror ? 'c*=vec3(.80,.87,.86);' : ''} gl_FragColor=outc(envFog(c,vW),1.); }`;
// what the mirror shows where nothing nearer is reflected; on small devices this is all it shows
const GLASS = (env) => `varying vec3 vW; uniform sampler2D uRoom,uFloorT; uniform vec3 uCamP;
#define cameraPosition uCamP
${env}
vec4 room(vec2 q){ return texture2D(uRoom,(q-vec2(${f1(BOX[0])},${f1(BOX[1])}))/vec2(${f1(BOX[2] - BOX[0])},${f1(BOX[3] - BOX[1])})); }
void main(){ vec3 d=normalize(vW-cameraPosition); d.z=-d.z; vec3 c; float on=mix(.45,1.,smoothstep(0.,.8,lamp)); vec3 lampC=mix(vec3(1.,.93,.82),vec3(1.,.79,.55),smoothstep(.2,1.,lamp));
 float tz=(vW.z-347.)/max(-d.z,.02),ty=d.y>0.?(${f1(Y + 2.95)}-vW.y)/max(d.y,1e-4):(vW.y-${f1(Y)})/max(-d.y,1e-4); vec3 p=vW+d*min(tz,ty); vec4 m=room(p.xz); vec3 L=mix(vec3(.5,.46,.40),vec3(.42,.32,.22),lamp)+lampC*m.r*on*.8;
 if(ty<tz){ if(d.y<0.)c=texture2D(uFloorT,(p.xz-vec2(${f1(BOX[0])},${f1(BOX[1])}))/vec2(${f1(BOX[2] - BOX[0])},${f1(BOX[3] - BOX[1])})).rgb*L/uEx; else c=(vec3(.24,.21,.17)*L+lampC*m.g*2.4*on)/uEx; } else { float door=step(1114.,p.x)*step(p.x,1119.); float y=p.y-${f1(Y)}; vec3 w=y<1.04?vec3(.37,.18,.06):vec3(.58,.48,.30); w*=.8+.2*step(.08,fract(p.x)); c=mix(w*L*.8/uEx,skyBase(normalize(vec3(d.x,.12,d.z)))*(.75-.3*step(y,1.1)),door*step(y,2.6)); }
 float st=smoothstep(.0,.5,sin((vW.x*.8+vW.y)*2.1)); c*=vec3(.80,.87,.86); c+=st*.012/uEx; gl_FragColor=outc(envFog(c,vW),1.); }`;

export function build({ scene, camera, LOOK, U, touch, aniso = 8, fairyPoints, figure, wear, sfx, audio, canvas, onLeave }) {
  const D = make({ touch, aniso }), rooms = new THREE.Group(), fest = new THREE.Group(), mirror = new THREE.Group(); rooms.name = 'inside-gym'; rooms.add(fest, mirror); scene.add(rooms);
  const uni = { map: { value: D.map }, uRoom: { value: D.room }, uFloorT: { value: D.floor }, uAct: { value: 0 }, uBelt: { value: 0 }, uPart: { value: Array.from({ length: PARTS }, () => new THREE.Matrix4()) } }, idle = { ...uni, uAct: { value: 0 } };
  const mat = (o, u) => new THREE.ShaderMaterial({ uniforms: { ...LOOK.envU, ...u }, vertexShader: VS(o), fragmentShader: FS(o), side: o.mirror ? THREE.BackSide : THREE.FrontSide, extensions: { derivatives: true } });
  const add = (g, to, o = {}, u = uni) => { const hi = mat({ ...o, env: LOOK.ENV, gloss: true }, u), m = new THREE.Mesh(g, hi); if (!o.mirror) { const lo = mat({ ...o, env: LOOK.liteEnv, gloss: false }, u); m.userData.lv = [lo, hi]; LOOK.later(lo, g); LOOK.cast(m); } m.matrixAutoUpdate = false; to.add(m); return m; };
  const [x0, z0, x1, z1] = BOX, floorG = new THREE.BufferGeometry(), fp = [], fu = []; for (const [x, z] of D.cells) for (const [a, b] of [[0, 1], [1, 1], [1, 0], [0, 1], [1, 0], [0, 0]]) { fp.push(x + a, Y + 0.012, z + b); fu.push((x + a - x0) / (x1 - x0), (z + b - z0) / (z1 - z0)); }
  floorG.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); floorG.setAttribute('uv', new THREE.Float32BufferAttribute(fu, 2)); floorG.setAttribute('normal', new THREE.Float32BufferAttribute(fp.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); floorG.computeBoundingSphere();
  D.floor.anisotropy = aniso; add(D.solid, rooms); const floor = add(floorG, rooms, { floor: true }); floor.layers.disable(1); add(D.fest, fest, {}, idle); if (D.points.length) fest.add(fairyPoints(D.points, [[1, 0.72, 0.36], [1, 0.86, 0.55], [1, 0.45, 0.3]]));
  // the mirror: first its glass, then the room turned about it (cut to the glass), then its depth, so everything else is drawn in front
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.Float32BufferAttribute([[1, 0], [0, 0], [0, 1], [1, 1]].flatMap(([a, b]) => [a ? MIRROR.x1 : MIRROR.x0, b ? MIRROR.y1 : MIRROR.y0, MIRROR.z]), 3)); mg.setIndex([0, 1, 2, 0, 2, 3]);
  const gv = 'varying vec3 vW; void main(){ vW=position; gl_Position=projectionMatrix*(viewMatrix*vec4(position,1.)); }', pane = new THREE.Mesh(mg, new THREE.ShaderMaterial({ uniforms: { ...LOOK.envU, ...uni }, vertexShader: gv, fragmentShader: GLASS(LOOK.liteEnv), depthWrite: false, stencilWrite: true, stencilRef: 1, stencilZPass: THREE.ReplaceStencilOp, extensions: { derivatives: true } })); pane.renderOrder = -12;
  const back = [add(D.solid, mirror, { mirror: true }), add(floorG, mirror, { mirror: true, floor: true })]; for (const m of back) { m.renderOrder = -11; m.layers.set(0); }
  const seal = new THREE.Mesh(mg, new THREE.ShaderMaterial({ vertexShader: gv, fragmentShader: 'void main(){ gl_FragColor=vec4(0.); }', colorWrite: false, depthFunc: THREE.AlwaysDepth })); seal.renderOrder = -9; mirror.add(pane, seal); for (const m of [pane, seal]) m.matrixAutoUpdate = false;
  const turned = new THREE.Matrix4().makeScale(1, 1, -1).setPosition(0, 0, MIRROR.z * 2);

  /* ---------- people in the mirror ---------- */
  // Their own meshes once more, turned about the glass. The glass marks its pixels, and these are drawn on marked pixels only.
  const seen = new THREE.Group(), shown = new Map(); mirror.add(seen); let me = null, meCode = '', walk = 0, amp = 0;
  const clip = (m) => { m.matrixAutoUpdate = false; m.frustumCulled = false; m.renderOrder = -10; m.onBeforeRender = (r, s, c, g, t) => { t.stencilWrite = true; t.stencilFunc = THREE.EqualStencilFunc; t.stencilRef = 1; t.stencilWriteMask = 0; }; m.onAfterRender = (r, s, c, g, t) => { t.stencilWrite = false; }; return m; };
  function reflect(o) { let r = shown.get(o); if (!r) { const mat = o.userData.arm.material; r = { on: 0, list: [] }; o.traverse((m) => { if (m.isMesh && m.material === mat) { const t = clip(new THREE.Mesh(m.geometry, mat)); seen.add(t); r.list.push([m, t]); } }); shown.set(o, r); } r.on = 1; for (const [m, t] of r.list) { t.matrix.multiplyMatrices(turned, m.matrixWorld); t.matrixWorldNeedsUpdate = true; } }
  const crowds = []; let looked = false;
  /** The students who stand in the room; read again when the map loses one. */
  function crowd() {
    if (!looked) { scene.traverse((o) => { if (o.isInstancedMesh && o.geometry.attributes.iShirt) { const s = o.geometry.boundingSphere; if (s && s.center.x + s.radius > x0 && s.center.x - s.radius < x1 && s.center.z + s.radius > z0 && s.center.z - s.radius < z1) crowds.push({ o, v: -1, m: null }); looked = true; } }); }
    for (const c of crowds) { if (c.v === c.o.instanceMatrix.version) continue; c.v = c.o.instanceMatrix.version; if (c.m) { seen.remove(c.m); c.m.dispose(); c.m = null; }
      const a = c.o.instanceMatrix.array, L = []; for (let i = 0; i < c.o.count; i++) { const q = i * 16; if (a[q + 5] && a[q + 12] > x0 && a[q + 12] < x1 && a[q + 14] > z0 && a[q + 14] < MIRROR.z && a[q + 13] > Y - 1 && a[q + 13] < Y + 2) L.push(i); } if (!L.length) continue;
      const g = new THREE.BufferGeometry(), from = c.o.geometry; g.setIndex(from.index); for (const k in from.attributes) { const t = from.attributes[k]; if (!t.isInstancedBufferAttribute) { g.setAttribute(k, t); continue; } const n = t.itemSize, d = new Float32Array(L.length * n); L.forEach((i, j) => d.set(t.array.subarray(i * n, i * n + n), j * n)); g.setAttribute(k, new THREE.InstancedBufferAttribute(d, n)); }
      const m = c.m = clip(new THREE.InstancedMesh(g, c.o.material, L.length)); L.forEach((i, j) => m.instanceMatrix.array.set(a.subarray(i * 16, i * 16 + 16), j * 16)); m.matrix.copy(turned); m.matrixWorldNeedsUpdate = true; seen.add(m); }
  }
  /** Each frame: the player (unless training) and the other players near by. feet is the height of the player's soles. */
  function look(player, feet, busy, dt, others) {
    if (!mirror.visible) return; for (const r of shown.values()) r.on = 0; crowd();
    if (!busy) { const w = wear(); if (!me || meCode !== w) { if (me) { drop(me); me.userData.free(); } meCode = w; me = figure(w); scene.remove(me); } const u = me.userData, sp = Math.hypot(player.v.x, player.v.z); walk += sp * dt * 2.4; amp += (Math.min(0.75, sp * 0.16) - amp) * Math.min(1, dt * 10); const s = Math.sin(walk) * amp; u.arm.rotation.x = -s * 0.8; u.armL.rotation.x = s * 0.8; u.legR.rotation.x = s; u.legL.rotation.x = -s; me.position.set(player.p.x, feet, player.p.z); me.rotation.y = player.yaw; me.updateMatrixWorld(true); if (player.p.z < MIRROR.z) reflect(me); }
    for (const o of others) if (o.visible && o.position.z < MIRROR.z && o.position.z > z0 && o.position.x > x0 && o.position.x < x1) { o.updateMatrixWorld(true); reflect(o); }
    for (const [o, r] of shown) { if (!r.on && o !== me) drop(o); else for (const [, t] of r.list) t.visible = !!r.on; }
  }
  function drop(o) { const r = shown.get(o); if (!r) return; for (const [, t] of r.list) seen.remove(t); shown.delete(o); }

  /* ---------- walking among the machines ---------- */
  const grid = new Map(); for (const s of D.solids) if (s[7] > 0) for (let i = Math.floor(s[0] / 4); i <= Math.floor(s[3] / 4); i++) { if (!grid.has(i)) grid.set(i, []); grid.get(i).push(s); }
  function boxes(min, max, out) { if (max.x < x0 || min.x > x1 || max.z < z0 || min.z > z1 || max.y < Y || min.y > Y + 3) return; const a = Math.floor(min.x / 4), b = Math.floor(max.x / 4); for (let i = a; i <= b; i++) { const L = grid.get(i); if (L) for (const s of L) if (min.x < s[3] && max.x > s[0] && min.z < s[5] && max.z > s[2]) out.push(s); } }
  const spots = STATIONS.map((s) => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw), [a, b] = s.out; return { k: 'gym', verb: WORK[s.k].name, s, x: s.x + a * c + b * n, z: s.z - a * n + b * c }; });
  /** The machine a person at p could use. */
  function near(p) { if (p.y < Y - 0.5 || p.y > Y + 1.5 || p.x < x0 || p.x > x1 || p.z < z0 || p.z > z1) return null; let best = null, bd = 1.75; for (const q of spots) { const d = Math.min(Math.hypot(q.s.x - p.x, q.s.z - p.z), Math.hypot(q.x - p.x, q.z - p.z) + 0.35); if (d < bd) { bd = d; best = q; } } return best; }

  /* ---------- training ---------- */
  let body = null, code = '', rig = null; const frame = new THREE.Matrix4(), inv = new THREE.Matrix4(), group = new THREE.Group(), twin = new THREE.Group(); group.name = 'gym-person'; twin.matrixAutoUpdate = false; twin.matrix.copy(turned);
  function person() { const w = wear(); if (body && code === w) return; if (body) { group.clear(); twin.clear(); body.free(); } code = w; const f = figure(w); scene.remove(f); body = jointed(f); group.add(...body.parts); for (const m of body.parts) { m.layers.enable(1); const t = clip(new THREE.Mesh(m.geometry, m.material)); t.matrix = m.matrix; twin.add(t); } rig = new Rig(body, frame); }
  // the small screen in front of the runner or rower shows their own numbers
  const shows = {}; for (const [k, w, h, sw, sh, at] of [['tread', 160, 64, 0.6, 0.24, [0, 1.335, -1.16]], ['row', 96, 96, 0.17, 0.17, [0, 1.08, -0.776]]]) { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const t = new THREE.CanvasTexture(cv), m = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), new THREE.ShaderMaterial({ uniforms: { ...LOOK.envU, map: { value: t } }, vertexShader: 'varying vec2 vU; varying vec3 vW; void main(){ vU=uv; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*(viewMatrix*vec4(vW,1.)); }', fragmentShader: `varying vec2 vU; varying vec3 vW; uniform sampler2D map; uniform vec3 uCamP;\n#define cameraPosition uCamP\n${LOOK.liteEnv}\nvoid main(){ vec3 c=texture2D(map,vU).rgb; gl_FragColor=outc(c*c*1.5/uEx,1.); }`, extensions: { derivatives: true } })); m.visible = false; m.matrixAutoUpdate = false; rooms.add(m); shows[k] = { g: cv.getContext('2d'), w, h, t, m, at: new THREE.Matrix4().makeTranslation(...at), next: 0 }; }
  function screen(k, lines, t) { const s = shows[k]; if (t < s.next) return; s.next = t + 0.25; const { g, w, h } = s; g.fillStyle = '#0b1013'; g.fillRect(0, 0, w, h); g.textBaseline = 'middle'; const wide = w > h; g.fillStyle = '#ffc27a'; g.font = `700 ${wide ? 22 : 25}px Instrument, sans-serif`; g.fillText(lines[0], 7, wide ? 20 : 20); g.fillStyle = '#d9e6e3'; g.font = `600 ${wide ? 17 : 19}px Instrument, sans-serif`; if (wide) { g.fillText(lines[1], 7, 47); g.textAlign = 'right'; g.fillText(lines[2], w - 7, 47); g.textAlign = 'left'; } else { g.fillText(lines[1], 7, 49); g.fillText(lines[2], 7, 76); } s.t.needsUpdate = true; }
  const work = new Work({ camera, canvas, sfx, audio, uni, frame, inv, screen });
  /** A session at one machine, in the shape the campus loop runs its games in. */
  function start(spot, player) {
    person(); const s = spot.s; frame.makeRotationY(s.yaw).setPosition(s.x, Y, s.z); inv.copy(frame).invert(); scene.add(group); if (s.z < MIRROR.z) scene.add(twin); uni.uAct.value = s.id; const show = shows[s.k]; if (show) { show.next = 0; show.m.matrix.multiplyMatrices(frame, show.at); show.m.matrixWorldNeedsUpdate = show.m.visible = true; }
    player.p.set(spot.x, Y + 0.02, spot.z); player.v.set(0, 0, 0); player.yaw = Math.atan2(spot.x - s.x, spot.z - s.z) || s.yaw; player.pitch = -0.12;
    const run = work.begin(s, rig, player, onLeave);
    return { gym: true, v: { k: 'gym', n: WORK[s.k].name }, objs: [], btns: [], noTapHit: true, state: 'play', t: 0, hud: () => ['', ''], run, step(dt) { run.step(dt); body.parts[HEAD].visible = !run.inside; group.matrixWorldNeedsUpdate = twin.matrixWorldNeedsUpdate = true; }, onKey: (e, down) => run.key(e, down), end() { run.end(); scene.remove(group, twin); uni.uAct.value = 0; if (show) show.m.visible = false; } };
  }
  const box = [x0, x1, z0, z1]; let lv = -1;
  return { near, boxes, start, look,
    cull(festive, loaded, hidden) { const c = camera.position, d = Math.hypot(Math.max(box[0] - c.x, 0, c.x - box[1]), Math.max(box[2] - c.z, 0, c.z - box[3])); rooms.visible = !hidden && d < 44 && c.y < 92 && loaded(1118, 348); fest.visible = festive; const l = LOOK.level ? 1 : 0; if (l !== lv) { lv = l; rooms.traverse((o) => { if (o.userData.lv) o.material = o.userData.lv[l]; }); }
      const dx = Math.max(MIRROR.x0 - c.x, 0, c.x - MIRROR.x1); mirror.visible = c.z < MIRROR.z && dx < 16 && c.z > 326 && c.y < Y + 8; for (const m of back) m.visible = l > 0; } };
}
