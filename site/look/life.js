// People and lantern decorations for the campus look. crowd() draws every student on campus in one go: look/campus-life.js says where they
// are and what they do. Garlands go on the lanterns that are already on the map. Nothing here is solid.
window.NitaLife = function (host) {
  'use strict'; const { THREE, LOOK, U, scene, MB, litMat, fairyPoints, sag, xmas, getB, isFestive } = host;
  /* part colours: 0 skin 1 hair 2 shirt 3 trousers 4 shoes 5 dark 6 white 7 lips 8 light shirt 9 dark shirt 10 red 11 accent 12 fur */
  const mat = new THREE.ShaderMaterial({ uniforms: Object.assign(U, { uFest: { value: 1 } }), extensions: { derivatives: true },
    vertexShader: `attribute vec3 aP; attribute vec3 iShirt,iPants,iShoe,iSkin; attribute vec4 iFl,iAn; attribute float iSeed; uniform float time,uFest; varying vec3 vcol,vw,vo,vq;
    vec2 turn(vec2 q,vec2 p,float a){ q-=p; return p+vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a)); }
    void main(){ float p=aP.x,v=aP.z; float on=v<.5?1.:v<1.5?iFl.x*(1.-uFest*step(.5,iFl.w)):v<2.5?iFl.y:v<3.5?iFl.z:v<4.5?step(.5,iFl.w)*step(iFl.w,1.5)*uFest:step(1.5,iFl.w)*uFest;
      vec3 hair=mix(vec3(.10,.075,.06),vec3(.17,.10,.06),fract(iSkin.x*37.)); vcol=p<.5?iSkin:p<1.5?hair:p<2.5?iShirt:p<3.5?iPants:p<4.5?iShoe:p<5.5?vec3(.07):p<6.5?vec3(.93):p<7.5?iSkin*vec3(.72,.5,.47):p<8.5?min(iShirt*1.25+.05,1.):p<9.5?iShirt*.72:p<10.5?vec3(.74,.08,.10):p<11.5?mix(iPants,vec3(.75,.42,.16),.55):vec3(.95,.95,.97);
      // iAn: how much they walk, the step they are in, what the hands do (1 wave 2 phone 3 talk 4 cheer), how far they sit. aP.y: 1 2 arms 3 head 4 body 5 6 thighs 7 8 shins
      vec3 q=position*on; vo=position; float ph=iSeed*6.283,b=sin(time*1.5+ph)*.5+.5,L=aP.y,act=iAn.z;
      if(L>4.5){ float s=mod(L,2.)<.5?1.:-1.,st=iAn.y+(s>0.?3.1416:0.),hip=-iAn.w*1.5-iAn.x*.62*sin(st),knee=iAn.w*1.5+iAn.x*(.12+.85*max(0.,cos(st))),k=1.+iAn.w*.6; vec2 H=vec2(.75-iAn.w*.125,0.),K=H-vec2(.36*k,0.);
        if(L>6.5){ q.yz=K+(q.yz-vec2(.39,0.))*vec2(k,1.); q.yz=turn(q.yz,K,knee); } else q.yz=H+(q.yz-vec2(.75,0.))*vec2(k,1.); q.yz=turn(q.yz,H,hip); }
      else if(L>.5&&L<2.5){ float s=L<1.5?-1.:1.,a=sin(time*.9+ph+s)*.05+.03+iAn.x*.5*sin(iAn.y+(s>0.?0.:3.1416))-iAn.w*.55;
        if(act>3.5)a=-2.75+sin(time*8.+ph+s)*.2; else if(act>2.5)a-=max(0.,.35+.4*sin(time*1.7+ph*3.+s*1.3)); else if(act>1.5)a=s>0.?-1.3:a; else if(act>.5)a=s>0.?-2.7+sin(time*9.)*.28:a;
        q.yz=turn(q.yz,vec2(1.44,0.),a); q.y+=b*.012; }
      else if(L>2.5&&L<3.5){ float a=sin(time*.37+ph)*.32*smoothstep(-.2,.6,sin(time*.21+ph*1.3))*(1.-iAn.x); q.xz=vec2(q.x*cos(a)+q.z*sin(a),-q.x*sin(a)+q.z*cos(a)); if(act>1.5&&act<2.5)q.yz=turn(q.yz,vec2(1.5,0.),.34); q.y+=b*.014; }
      else q.y+=b*.010*smoothstep(.75,1.5,q.y);
      q.y+=iAn.x*abs(cos(iAn.y))*.035;
      vec4 w=modelMatrix*instanceMatrix*vec4(q,1.); vw=w.xyz; vec4 mv=viewMatrix*w; vq=mv.xyz; gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `${LOOK.ENV} varying vec3 vcol,vw,vo,vq; void main(){ vec3 n=normalize(normalize(cross(dFdx(vq),dFdy(vq)))*mat3(viewMatrix)); vec3 c=pow(vcol,vec3(2.2))*.97+.012; float f=1.-smoothstep(12.,40.,length(vw-cameraPosition)); c*=1.+(h31(floor(vo*16.+.01))-.5)*.20*f; float ao=.72+.28*smoothstep(0.,.8,vo.y); gl_FragColor=outc(envFog(c*envLight(vw,n,ao,.08),vw),1.); }` });
  function figure() {
    const B = [ // x0 y0 z0 x1 y1 z1 colour limb variant (sixteenths of a metre)
      [-4, 24, -4, 4, 32, 4, 0, 3, 0], [-4.4, 29.6, -4.4, 4.4, 32.5, 4.35, 1, 3, 0], [-4.4, 24.6, -4.4, 4.4, 32.4, -2.6, 1, 3, 0], [-4.4, 27.4, -3, -3.9, 30, 1.6, 1, 3, 0], [3.9, 27.4, -3, 4.4, 30, 1.6, 1, 3, 0], [-4.35, 29, 3.4, -1, 29.8, 4.4, 1, 3, 0],
      [-3, 27, 4, -1, 28.4, 4.12, 6, 3, 0], [1, 27, 4, 3, 28.4, 4.12, 6, 3, 0], [-2.2, 27, 4.1, -1, 28.3, 4.2, 5, 3, 0], [1, 27, 4.1, 2.2, 28.3, 4.2, 5, 3, 0], [-3.1, 28.8, 4, -0.9, 29.2, 4.2, 1, 3, 0], [0.9, 28.8, 4, 3.1, 29.2, 4.2, 1, 3, 0], [-0.5, 26, 4, 0.5, 27, 4.5, 0, 3, 0], [-1.3, 24.9, 4, 1.3, 25.4, 4.12, 7, 3, 0],
      [-4, 12, -2, 4, 24, 2, 2, 4, 0], [-2.7, 23.3, -2.3, 2.7, 24.3, 2.35, 8, 4, 0], [-0.3, 13.5, 2, 0.3, 23.3, 2.12, 9, 4, 0], [1.4, 19, 2, 3.2, 21, 2.14, 9, 4, 0], [-4.12, 12, -2.12, 4.12, 13.1, 2.12, 5, 4, 0], [-0.7, 12.1, 2.1, 0.7, 13, 2.3, 11, 4, 0],
      [-8, 14, -2, -4, 24, 2, 2, 1, 0], [4, 14, -2, 8, 24, 2, 2, 2, 0], [-8.15, 14, -2.15, -3.9, 15, 2.15, 9, 1, 0], [3.9, 14, -2.15, 8.15, 15, 2.15, 9, 2, 0], [-7.8, 12, -1.8, -4.2, 14, 1.8, 0, 1, 0], [4.2, 12, -1.8, 7.8, 14, 1.8, 0, 2, 0],
      [-4.8, 30.6, -4.8, 4.8, 33.6, 4.8, 11, 3, 1], [-3.9, 30.6, 4.6, 3.9, 31.3, 8, 11, 3, 1], [-0.6, 33.5, -0.6, 0.6, 34, 0.6, 5, 3, 1],
      [-4.6, 19.6, -4.9, 4.6, 31, -3.4, 1, 3, 2], [-4.7, 22, -3.6, -3.9, 29.5, -0.4, 1, 3, 2], [3.9, 22, -3.6, 4.7, 29.5, -0.4, 1, 3, 2],
      [-3.4, 13.6, -6, 3.4, 23, -2, 11, 4, 3], [-2.6, 14.2, -7, 2.6, 18.2, -6, 9, 4, 3], [-3.3, 13.8, 2, -2.3, 24.2, 2.3, 11, 4, 3], [2.3, 13.8, 2, 3.3, 24.2, 2.3, 11, 4, 3], [-3.3, 24, -2.4, -2.3, 24.5, 2.3, 11, 4, 3], [2.3, 24, -2.4, 3.3, 24.5, 2.3, 11, 4, 3],
      [-5, 30.4, -5, 5, 32.4, 5, 12, 3, 4], [-4.3, 32.4, -4.3, 4.3, 34.6, 4.3, 10, 3, 4], [-2.8, 34.6, -3.6, 3.6, 36.6, 2.8, 10, 3, 4], [-0.6, 36.4, -3, 4.6, 38, 1.4, 10, 3, 4], [3.8, 34.8, -1.8, 6.2, 37.2, 0.6, 12, 3, 4],
      [-3.7, 22.4, -3, 3.7, 24.8, 3, 10, 4, 5], [1, 15.6, 2.1, 3, 22.8, 3.1, 10, 4, 5], [1, 15.4, 2.05, 3, 16.6, 3.15, 12, 4, 5], [1, 18.6, 2.05, 3, 19.5, 3.15, 12, 4, 5]];
    for (const s of [-1, 1]) { const a = s < 0 ? -4 : 0.12, b = s < 0 ? -0.12 : 4, t = s < 0 ? 5 : 6; B.push([a, 6, -2, b, 12.2, 2, 3, t, 0], [a + 0.02, 2.4, -1.98, b - 0.02, 6.6, 1.98, 3, t + 2, 0], [a - 0.05, 2.4, -2.1, b + 0.05, 3.2, 2.1, 5, t + 2, 0], [a, 0.6, -2.1, b, 2.6, 3, 4, t + 2, 0], [a, 0, -2.2, b, 0.6, 3.1, 6, t + 2, 0]); }
    const P = [], A = [], I = [];
    for (const b of B) { const [x0, y0, z0, x1, y1, z1] = b.slice(0, 6).map((q) => q / 16), F = [[[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]]]; for (const f of F) { const k = P.length / 3; for (const p of f) { P.push(...p); A.push(b[6], b[7], b[8]); } I.push(k, k + 1, k + 2, k, k + 2, k + 3); } }
    return { position: new THREE.Float32BufferAttribute(P, 3), aP: new THREE.Float32BufferAttribute(A, 3), index: new THREE.Uint16BufferAttribute(I, 1) };
  }
  /** Up to max students in one draw call, filled again every frame: start(), add() for each one in view, done(). */
  function crowd(max) {
    const f = figure(), g = new THREE.BufferGeometry(), A = {}, m = new THREE.InstancedMesh(g, mat, max), M = m.instanceMatrix.array; let n = 0;
    g.setAttribute('position', f.position); g.setAttribute('aP', f.aP); g.setIndex(f.index);
    for (const [k, w] of [['iShirt', 3], ['iPants', 3], ['iShoe', 3], ['iSkin', 3], ['iFl', 4], ['iAn', 4], ['iSeed', 1]]) { A[k] = new THREE.InstancedBufferAttribute(new Float32Array(max * w), w); A[k].setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, A[k]); }
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.frustumCulled = false; m.matrixAutoUpdate = false; m.layers.enable(1); scene.add(m);
    return {
      max, start() { n = 0; },
      /** c: { shirt, pants, shoe, skin (0..1 colours), extra: [cap, long hair, backpack, winter hat], seed } */
      add(c, x, y, z, yaw, walk, step, act, sit) {
        if (n >= max) return; const k = n++, i = k * 16, s = 0.94, q = Math.sin(yaw) * s, r = Math.cos(yaw) * s;
        M[i] = r; M[i + 1] = 0; M[i + 2] = -q; M[i + 4] = 0; M[i + 5] = s; M[i + 6] = 0; M[i + 8] = q; M[i + 9] = 0; M[i + 10] = r; M[i + 12] = x; M[i + 13] = y; M[i + 14] = z; M[i + 15] = 1;
        A.iShirt.array.set(c.shirt, k * 3); A.iPants.array.set(c.pants, k * 3); A.iShoe.array.set(c.shoe, k * 3); A.iSkin.array.set(c.skin, k * 3); A.iFl.array.set(c.extra, k * 4); A.iSeed.array[k] = c.seed;
        const a = A.iAn.array, j = k * 4; a[j] = walk; a[j + 1] = step; a[j + 2] = act; a[j + 3] = sit;
      },
      done() { m.count = n; m.visible = n > 0; if (n) { m.instanceMatrix.needsUpdate = true; for (const k in A) A[k].needsUpdate = true; } },
    };
  }
  /** Hide lantern groups past the haze. */
  function cull() { const c = host.camera.position; U.uFest.value = isFestive() ? 1 : 0; const far = [80, 150, 235][LOOK.level]; for (const o of host.lights()) { const m = o.children.length ? o.children[0] : o, s = m.geometry.boundingSphere; o.visible = !!s && Math.hypot(s.center.x - c.x, s.center.z - c.z) - 20 < far; } }

  /* ---------- lanterns on the map: a bow and a green ring on the post, sagging lights to the next lantern ---------- */
  let shared = null; const PAL = [[1, 0.66, 0.3], [1, 0.76, 0.42], [1, 0.3, 0.2], [1, 0.84, 0.58], [0.4, 0.85, 0.4]];
  const solid = (x, y, z) => host.solid()[getB(Math.floor(x), Math.floor(y), Math.floor(z))], open = (x, y, z) => !getB(Math.floor(x), Math.floor(y), Math.floor(z));
  function lanterns(e) {
    const L = []; for (let i = 0; i < e.length && L.length < 26; i += 3) { const [x, y, z] = [e[i], e[i + 1], e[i + 2]]; let ok = true; for (let h = 2; h < 26 && ok; h += 1) ok = !solid(x, y + h, z); if (!ok || L.some((q) => Math.abs(q[0] - x) + Math.abs(q[2] - z) < 2.5)) continue; L.push([x, y, z]); }
    if (!L.length) return null; const b = MB(), pts = [];
    for (const [x, y, z] of L) { let post = true; for (const d of [2, 3]) { if (open(x, y - d, z)) post = false; for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!open(x + a, y - d, z + c)) post = false; } if (!post) continue; const h = y - 1.9; for (let k = 0; k < 8; k++) { const t = k / 8 * 6.283, u = 0.1 + (k % 2) * 0.03, X = x + Math.cos(t) * 0.33, Z = z + Math.sin(t) * 0.33; b.box(X - u, h - u, Z - u, X + u, h + u, Z + u, k % 2 ? 0x1f6b3a : 0x2a8048); } b.box(x - 0.09, h - 0.12, z + 0.34, x + 0.09, h + 0.1, z + 0.5, 0xc8102e); for (const s of [-1, 1]) { b.box(x + s * 0.2 - 0.13, h - 0.06, z + 0.36, x + s * 0.2 + 0.13, h + 0.18, z + 0.47, 0xd21f36); b.box(x + s * 0.11 - 0.05, h - 0.42, z + 0.38, x + s * 0.11 + 0.05, h - 0.08, z + 0.45, 0x9e0b22); } }
    let n = 0; const used = new Set(); for (let i = 0; i < L.length && n < 14; i++) { const p = L[i], near = L.map((q, j) => [Math.hypot(q[0] - p[0], q[2] - p[2]), j]).filter(([d, j]) => j !== i && d > 4 && d < 15 && Math.abs(L[j][1] - p[1]) < 2.2).sort((a, c) => a[0] - c[0]).slice(0, 2); for (const [d, j] of near) { const key = Math.min(i, j) + ',' + Math.max(i, j); if (used.has(key)) continue; used.add(key); const q = L[j], S = sag([p[0], p[1] + 0.35, p[2]], [q[0], q[1] + 0.35, q[2]], Math.round(d * 1.7), 0.35 + d * 0.03); if (S.slice(2, -2).some((s) => !open(...s))) continue; n++; pts.push(...S); for (let k = 0; k < S.length - 1; k++) { const s = S[k], t = S[k + 1], w = 0.012, y0 = s[1], y1 = t[1], P = [[s[0], y0 - w, s[2]], [t[0], y1 - w, t[2]], [t[0], y1 + w, t[2]], [s[0], y0 + w, s[2]]]; b.quad(...P, new THREE.Color(0x14181a), 1); } } }
    if (b.empty && !pts.length) return null; const g = new THREE.Group(); if (!b.empty) { const m = b.mesh(shared || (shared = litMat())); m.geometry.computeBoundingSphere(); g.add(m); } if (pts.length) { const f = fairyPoints(pts, PAL); f.geometry.computeBoundingSphere(); f.frustumCulled = true; g.add(f); } for (const m of g.children) m.matrixAutoUpdate = false; g.matrixAutoUpdate = false; xmas.add(g); return g;
  }
  return { crowd, cull, lanterns };
};
