// The real campus: reads the blocks around the ground, meshes them (merged faces, baked occlusion) and shades them with the campus atlas.
import { atlasTexture, rest, hash2, rng } from './textures.js';
import { ENV, OUT } from './lighting.js';
const THREE = globalThis.THREE;
export const R = 112, N = 2 * R, YB = -9, H = 47;                      // near volume: cells -R..R around the pitch, y from YB
const FX0 = -196, FZ0 = -290, FW = 512, FH = 27;                       // far volume, 2 m cells
export const GND = 254, UNK = 255;
const BOX = { 2: [[0, 0, 0, 16, 8, 16]], 3: [[0, 8, 0, 16, 16, 16]], 4: [[0, 0, 0, 16, 1, 16]], 5: [[0, 0, 0, 16, 3, 16]], 6: [[0, 13, 0, 16, 16, 16]], 8: [[6, 0, 6, 10, 16, 10]], 9: [[0, 0, 7, 16, 16, 9]], 10: [[7, 0, 0, 9, 16, 16]], 11: [[0, 0, 7, 16, 16, 9], [7, 0, 0, 9, 16, 16]], 13: [[4, 0, 4, 12, 8, 12]], 14: [[0, 0, 0, 16, 16, 2]], 15: [[0, 0, 14, 16, 16, 16]], 16: [[0, 0, 0, 2, 16, 16]], 17: [[14, 0, 0, 16, 16, 16]], 18: [[0, 0, 0, 16, 14, 16]] };

/** What each block id is, from the palette. */
export function kinds(palette) {
  const K = { cube: new Uint8Array(256), solid: new Uint8Array(256), leaf: new Uint8Array(256), log: new Uint8Array(256), plant: new Uint8Array(256), earth: new Uint8Array(256), glass: new Uint8Array(256), built: new Uint8Array(256), shape: new Uint8Array(256), id: {}, moss: 0 };
  palette.forEach((p, i) => {
    if (!p || i > 253) return; const [n, s] = p; if (!(n in K.id)) K.id[n] = i; K.shape[i] = s; if (s === 1) K.cube[i] = K.solid[i] = 1;
    if (/leaves/.test(n)) K.leaf[i] = 1; else if (/_log$|_wood$/.test(n)) K.log[i] = 1; else if (s === 7 || /vine|lily_pad|wildflowers|carpet/.test(n)) K.plant[i] = 1; else if (/^(grass_block|moss_block|dirt|coarse_dirt|mud|dirt_path|rooted_dirt|podzol)$/.test(n)) K.earth[i] = 1; else if (s && !/^(stone|water|gravel|andesite|granite|diorite|lava)$|_ore$/.test(n)) K.built[i] = 1;
    if (/glass/.test(n)) K.glass[i] = 1; if (/^(moss_block)$/.test(n)) K.moss = i;
  });
  K.solid[GND] = K.solid[UNK] = 1; return K;
}

/** Near blocks into one array [(z*N+x)*H+y]; sliced so the page keeps running. */
export async function readNear(campus, tick) {
  const [ox, oy, oz] = campus.origin, V = new Uint8Array(N * N * H), x0 = Math.floor(ox) - R, z0 = Math.floor(oz) - R, y0 = oy + YB; let i = 0;
  for (let z = 0; z < N; z++) { for (let x = 0; x < N; x++) for (let y = 0; y < H; y++) V[i++] = campus.get(x0 + x, y0 + y, z0 + z); if (z % 12 === 0) await tick(z / N); }
  return V;
}

class Buf {
  constructor() { this.p = new Int16Array(1 << 14); this.d = new Uint8Array(1 << 14); this.n = new Int8Array(1 << 14); this.v = 0; }
  quad(P, n, id, ao, sky, flag) {
    if ((this.v + 4) * 4 > this.p.length) for (const k of ['p', 'd', 'n']) { const a = new this[k].constructor(this[k].length * 2); a.set(this[k]); this[k] = a; }
    const flip = ao && ao[0] + ao[2] < ao[1] + ao[3] ? 1 : 0;
    for (let k = 0; k < 4; k++) { const c = (k + flip) & 3, o = this.v++ * 4; this.p[o] = P[c * 3]; this.p[o + 1] = P[c * 3 + 1]; this.p[o + 2] = P[c * 3 + 2]; this.n[o] = n[0]; this.n[o + 1] = n[1]; this.n[o + 2] = n[2]; this.d[o] = id; this.d[o + 1] = ao ? ao[c] : 255; this.d[o + 2] = sky; this.d[o + 3] = flag >= 16 ? flag + c : flag; }
  }
  geometry() {
    const n = this.v, g = new THREE.BufferGeometry(), a = (A, T, norm) => new THREE.BufferAttribute(A.slice(0, n * 4), 4, norm); g.setAttribute('position', a(this.p)); g.setAttribute('normal', a(this.n, 0, true)); g.setAttribute('aD', a(this.d));
    const ix = n > 65535 ? new Uint32Array(n * 1.5) : new Uint16Array(n * 1.5); for (let q = 0, j = 0; q < n; q += 4) { ix[j++] = q; ix[j++] = q + 1; ix[j++] = q + 2; ix[j++] = q; ix[j++] = q + 2; ix[j++] = q + 3; } g.setIndex(new THREE.BufferAttribute(ix, 1));
    const m = [1e9, 1e9, 1e9], M = [-1e9, -1e9, -1e9]; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { const v = this.p[i * 4 + k]; if (v < m[k]) m[k] = v; if (v > M[k]) M[k] = v; }
    g.boundingBox = new THREE.Box3(new THREE.Vector3(...m), new THREE.Vector3(...M)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); return g;
  }
}

/** Greedy mesher over a volume {V,nx,nz,h,s,ox,oy,oz (cell 0 corner in 1/16 m)}. */
export class Mesher {
  constructor(vol, K) {
    this.vol = vol; this.K = K; const { V, nx, nz, h } = vol, T = this.top = new Int16Array(nx * nz).fill(-1); for (let c = 0; c < nx * nz; c++) for (let y = h - 1; y >= 0; y--) if (K.solid[V[c * h + y]]) { T[c] = y; break; }
  }
  sky(x, y, z) { const { nx, nz } = this.vol, T = this.top; let o = 0; for (let k = 0; k < 9; k++) { const u = x + ((k % 3) - 1) * 2, v = z + (((k / 3) | 0) - 1) * 2; if (u < 0 || v < 0 || u >= nx || v >= nz || T[v * nx + u] <= y) o++; } return o > 7 ? 3 : o > 4 ? 2 : o > 1 ? 1 : 0; }
  chunk(X0, Z0, X1, Z1, out, cut, opt) {
    const { V, nx, nz, h, s, ox, oy, oz } = this.vol; let ym = 0; for (let z = Z0; z < Z1; z++) for (let x = X0; x < X1; x++) if (this.top[z * nx + x] > ym) ym = this.top[z * nx + x]; const K = this.K, cube = K.cube, solid = K.solid, S = [h, 1, nx * h], D = [nx, h, nz], lo = [X0, 0, Z0], hi = [X1, Math.min(h, ym + 1), Z1], O = [ox, oy, oz], U = 16 * s, AOV = [110, 165, 212, 255], SKY = [96, 150, 208, 255], c = [0, 0, 0], P = new Array(12), n = [0, 0, 0], ao = [0, 0, 0, 0], CPOS = [0, 0, 1, 0, 1, 1, 0, 1], CNEG = [0, 0, 0, 1, 1, 1, 1, 0], dirt = K.id.dirt || 3;
    const occ = (id, me) => id === UNK || cube[id] || (id === GND && me === GND);
    for (let a = 0; a < 3; a++) for (let sg = -1; sg <= 1; sg += 2) {
      const u = (a + 1) % 3, v = (a + 2) % 3, nu = hi[u] - lo[u], nv = hi[v] - lo[v], M = new Int32Array(nu * nv), step = sg * S[a], C = sg > 0 ? CPOS : CNEG;
      for (let w = lo[a]; w < hi[a]; w++) {
        if (w + sg < 0 || w + sg >= D[a]) continue; let any = false; M.fill(0); c[a] = w;
        for (let j = 0; j < nv; j++) { c[v] = lo[v] + j; for (let i = 0; i < nu; i++) {
          c[u] = lo[u] + i; const q = (c[2] * nx + c[0]) * h + c[1]; let id = V[q]; if (!id) continue; const nb = V[q + step];
          if (id === UNK) { if (opt && opt.unk && !nb) id = opt.unk; else if (nb !== GND || c[1] < 6) continue; else id = dirt; } else if (!cube[id]) continue; if (occ(nb, id) || (nb === GND && c[1] < 6)) continue; if (opt && opt.skip && opt.skip(c[0], c[2])) continue;
          const qn = q + step, edge = c[u] < 1 || c[v] < 1 || c[u] >= D[u] - 1 || c[v] >= D[v] - 1; let A = 0;
          for (let k = 0; k < 4; k++) { let l = 3; if (!edge) { const p = C[k * 2] ? S[u] : -S[u], r = C[k * 2 + 1] ? S[v] : -S[v], s1 = solid[V[qn + p]], s2 = solid[V[qn + r]], cc = solid[V[qn + p + r]]; l = s1 && s2 ? 0 : 3 - s1 - s2 - cc; } A |= l << (k * 2); }
          c[a] += sg; const sk = this.sky(c[0], c[1], c[2]); c[a] = w; M[j * nu + i] = 1 | (id << 1) | (A << 9) | (sk << 17); any = true;
        } }
        if (!any) continue;
        for (let j = 0; j < nv; j++) for (let i = 0; i < nu;) {
          const m = M[j * nu + i]; if (!m) { i++; continue; } const A = (m >> 9) & 255, a0 = A & 3, a1 = (A >> 2) & 3, a2 = (A >> 4) & 3, a3 = A >> 6, flat = sg > 0 ? [a0 === a1 && a3 === a2, a0 === a3 && a1 === a2] : [a0 === a3 && a1 === a2, a0 === a1 && a3 === a2];
          let wd = 1, ht = 1; if (flat[0]) while (i + wd < nu && M[j * nu + i + wd] === m && wd < 32) wd++; if (flat[1]) grow: while (j + ht < nv && ht < 32) { for (let k = 0; k < wd; k++) if (M[(j + ht) * nu + i + k] !== m) break grow; ht++; }
          for (let y = 0; y < ht; y++) for (let x = 0; x < wd; x++) M[(j + y) * nu + i + x] = 0;
          for (let k = 0; k < 4; k++) { P[k * 3 + a] = O[a] + (w + (sg > 0 ? 1 : 0)) * U; P[k * 3 + u] = O[u] + (lo[u] + i + (C[k * 2] ? wd : 0)) * U; P[k * 3 + v] = O[v] + (lo[v] + j + (C[k * 2 + 1] ? ht : 0)) * U; ao[k] = AOV[(A >> (k * 2)) & 3]; }
          n[0] = n[1] = n[2] = 0; n[a] = sg * 127; const id = (m >> 1) & 255; out.quad(P, n, id, ao, SKY[m >> 17], K.leaf[id] ? 1 : K.glass[id] ? 2 : 0); i += wd;
        }
      }
    }
    if (cut) this.details(X0, Z0, X1, Z1, cut, opt);
  }
  /** Slabs, panes, plants, and loose leaf cards that give the crowns a ragged edge. */
  details(X0, Z0, X1, Z1, cut, opt) {
    const { V, nx, nz, h, ox, oy, oz } = this.vol, K = this.K, SKY = [96, 150, 208, 255], S = [h, 1, nx * h], P = new Array(12), UP = [0, 127, 0];
    for (let z = Z0; z < Z1; z++) for (let x = X0; x < X1; x++) { const cb = (z * nx + x) * h; for (let y = 1; y < h - 1; y++) {
      const id = V[cb + y]; if (!id || id >= GND) continue; const s = K.shape[id], X = ox + x * 16, Y = oy + y * 16, Z = oz + z * 16;
      if (K.leaf[id]) {
        if (!opt.cards || hash2(x * 7 + y, z * 3 + y * 5) > opt.cards || x < 1 || z < 1 || x >= nx - 1 || z >= nz - 1) continue; let fx = 0, fy = 0, fz = 0; if (!V[cb + y + 1]) fy = 1; if (!V[cb + y + S[0]]) fx++; if (!V[cb + y - S[0]]) fx--; if (!V[cb + y + S[2]]) fz++; if (!V[cb + y - S[2]]) fz--;
        if (!fx && !fz && !fy) continue; const a = hash2(x + y * 31, z) * 6.283, r = 13 + hash2(z, x + y) * 5, l = Math.hypot(fx, 1.1, fz), nn = [fx / l * 127, 1.1 / l * 127, fz / l * 127], k = SKY[this.sky(x, y, z)], cx = X + 8 + fx * 5, cy = Y + 8 + fy * 5, cz = Z + 8 + fz * 5;
        for (let q = 0; q < 2; q++) { const c = Math.cos(a + q * 1.57) * r, t = Math.sin(a + q * 1.57) * r, lean = (hash2(x + q, y + z) - 0.5) * 10; P[0] = cx - c; P[1] = cy - r * 0.8; P[2] = cz - t; P[3] = cx + c; P[4] = cy - r * 0.8; P[5] = cz + t; P[6] = cx + c + lean; P[7] = cy + r * 0.8; P[8] = cz + t - lean; P[9] = cx - c + lean; P[10] = cy + r * 0.8; P[11] = cz - t - lean; opt.leaves.quad(P, nn, id, null, k, 16); }
        continue;
      }
      if (s === 1 || !s) continue; const k = SKY[this.sky(x, y, z)];
      if (s === 7) { for (let q = 0; q < 2; q++) { const z0 = q ? 14 : 2, z1 = 16 - z0; P[0] = X + 2; P[1] = Y; P[2] = Z + z0; P[3] = X + 14; P[4] = Y; P[5] = Z + z1; P[6] = X + 14; P[7] = Y + 14; P[8] = Z + z1; P[9] = X + 2; P[10] = Y + 14; P[11] = Z + z0; cut.quad(P, UP, id, null, k, 32); } continue; }
      const bx = BOX[s]; if (!bx) continue; const fl = K.glass[id] ? 2 : 0;
      for (const b of bx) for (let a = 0; a < 3; a++) for (let sg = -1; sg <= 1; sg += 2) {
        const e = sg > 0 ? b[a + 3] : b[a]; if (e === (sg > 0 ? 16 : 0)) { const nb = V[cb + y + sg * S[a]]; if (K.cube[nb] || nb >= GND || (nb === id && s !== 18)) continue; } if (s === 18 && (a !== 1 || sg < 0)) continue;
        const u = (a + 1) % 3, v = (a + 2) % 3, C = sg > 0 ? [0, 0, 1, 0, 1, 1, 0, 1] : [0, 0, 0, 1, 1, 1, 1, 0], O = [X, Y, Z], n = [0, 0, 0]; n[a] = sg * 127; for (let k2 = 0; k2 < 4; k2++) { P[k2 * 3 + a] = O[a] + e; P[k2 * 3 + u] = O[u] + (C[k2 * 2] ? b[u + 3] : b[u]); P[k2 * 3 + v] = O[v] + (C[k2 * 2 + 1] ? b[v + 3] : b[v]); } cut.quad(P, n, id, null, k, fl);
      }
    } }
  }
}

export class Blocks {
  constructor(scene, env, campus, K, aniso) {
    this.group = new THREE.Group(); scene.add(this.group); this.K = K; this.campus = campus; this.solid = []; this.cut = []; this.cards = []; this.farParts = []; const atlas = this.atlas = atlasTexture(campus, Math.min(4, aniso));
    const mk = (cut) => new THREE.ShaderMaterial({ uniforms: { ...env, tA: { value: atlas } }, defines: cut ? { CUT: 1 } : {}, side: cut ? THREE.DoubleSide : THREE.FrontSide, vertexShader: `
      attribute vec4 aD; uniform float uTime; flat varying float vId; flat varying float vFl; varying float vAo; varying float vSky; varying vec3 vW; varying vec3 vN; varying vec2 vC;
      void main(){ vec3 w=(modelMatrix*vec4(position,1.)).xyz; vN=normalize(normal); vId=aD.x; vAo=aD.y/255.; vSky=aD.z/255.; vFl=floor(aD.w/16.+.01); float co=aD.w-vFl*16.; if(vFl<.5)vFl=-aD.w; vC=vec2(co==1.||co==2.?1.:0.,co>1.5?1.:0.); vW=w;
        float sw=(vFl==-1.||vFl==1.)?1.:(vFl==2.?vC.y:0.); if(sw>0.){ float p=uTime*1.1+w.x*.21+w.z*.17; w+=sw*vec3(sin(p)*.05+sin(p*2.7+w.y)*.018,sin(p*1.7+w.x)*.014,cos(p*.83+w.y*.3)*.045)*(vFl==1.?1.7:1.); }
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`, fragmentShader: `${ENV}
      ${campus.faceShader || '\n#define readFace texture\n'}uniform highp sampler2DArray tA; uniform float uWin,uXmas; flat varying float vId; flat varying float vFl; varying float vAo; varying float vSky; varying vec3 vW; varying vec3 vN; varying vec2 vC;
      void main(){ vec3 n=normalize(vN),c0=floor(vW-n*.01+vec3(.5,0.,.5)); vec2 uv; float k=0.; if(vFl>.5){ uv=vec2(vC.x,1.-vC.y); } else if(abs(n.y)>.5){ uv=vec2(vW.x+.5,vW.z+.5); k=n.y>0.?1.:2.; } else if(abs(n.x)>.5) uv=vec2(vW.z+.5,-vW.y); else uv=vec2(vW.x+.5,-vW.y);
        vec4 t=readFace(tA,vec3(uv,vId*3.+k)); vec3 c=t.rgb;
      #ifdef CUT
        if(vFl==1.){ vec2 q=floor(vC*12.),r=(q+.5)/12.-.5; if(h21(q+c0.xz*3.1+c0.y)<.3+dot(r,r)*1.9)discard; c*=.86+.3*vC.y; } else if(vFl!=-2.&&t.a<.4)discard; if(vFl==2.)c*=.6+.6*vC.y;
      #endif
        float leaf=abs(vFl)==1.?1.:vFl==2.?.8:0.; c*=.93+.14*h31(c0); if(leaf==1.){ c*=vec3(.94,1.06,.82)*(.84+.4*h31(floor(c0/5.)+3.)); }
        float ao=vAo*vSky; vec3 L=envLight(vW,n,ao*ao,leaf); vec3 col=c*L; float dist=length(cameraPosition-vW);
        if(vFl==-2.){ vec3 d=normalize(vW-cameraPosition),r=reflect(d,n); col=c*L*.35+skyBase(r)*.35*vSky; vec3 cell=vec3(floor(c0.x/3.),floor(c0.y/3.),floor(c0.z/3.)); float on=step(h31(cell+11.),.55); vec2 e=abs(fract(uv)-.5); col+=vec3(1.,.55,.2)*uWin*on*(.55+.5*h31(cell))*1.5*step(max(e.x,e.y),.46); }
        gl_FragColor=vec4(envFog(col,vW),1.); ${OUT} }` });
    this.mat = mk(false); this.cutMat = mk(true);
  }
  add(buf, cut, near, list) { if (!buf.v) return; const m = new THREE.Mesh(buf.geometry(), cut ? this.cutMat : this.mat); m.scale.setScalar(1 / 16); m.updateMatrixWorld(true); m.matrixAutoUpdate = false; this.group.add(m); (list || (cut ? this.cut : near ? this.solid : this.farParts)).push(m); }
  /** low drops the loose leaves and the most distant land */
  setQuality(q) { for (const m of this.cards) m.visible = q.cards > 0; for (const m of this.farParts) { const c = m.geometry.boundingSphere.center; m.visible = Math.hypot(c.x, c.z) / 16 < q.reach; } }
  async near(V, cards, tick) {
    const m = new Mesher({ V, nx: N, nz: N, h: H, s: 1, ox: -R * 16 - 8, oy: YB * 16, oz: -R * 16 - 8 }, this.K), S = 56; this.mesher = m;
    for (let z = 0; z < N; z += S) for (let x = 0; x < N; x += S) { const o = new Buf(), c = new Buf(), l = new Buf(); for (let zz = z; zz < z + S; zz += 28) for (let xx = x; xx < x + S; xx += 28) { m.chunk(xx, zz, xx + 28, zz + 28, o, c, { leaves: l, cards: Math.hypot(xx - R + 14, zz - R + 14) < 92 ? cards : 0 }); await tick((z * N + x * S) / (N * N)); } this.add(o, false, true); this.add(c, true, true); this.add(l, true, true, this.cards); }
  }
  /** Beyond the near square: trees and land in 2 m cells, buildings block by block. */
  async far(V, tick) {
    const K = this.K, g = this.campus.get, [ox, oy, oz] = this.campus.origin, bx = Math.floor(ox), bz = Math.floor(oz), n = FW / 2, y0 = -10, A = new Uint8Array(n * n * FH), mark = new Uint8Array(n * n), inN = (x, z) => x >= -R && x < R && z >= -R && z < R;
    for (let z = 0; z < n; z++) { for (let x = 0; x < n; x++) { const X = FX0 + x * 2, Z = FZ0 + z * 2, near = inN(X, Z); let b = 0; for (let y = 0; y < FH; y++) { const Y = y0 + y * 2; let id; if (near) { const yy = Y - YB; id = yy < 0 || yy >= H ? 0 : V[((Z + R) * N + X + R) * H + yy]; if (id === GND) id = UNK; } else { id = g(bx + X, oy + Y + 1, bz + Z) || g(bx + X, oy + Y, bz + Z); if (Y >= 2 && K.built[id]) b++; } A[(z * n + x) * FH + y] = K.cube[id] || id === UNK ? id : 0; } if (b > 1) mark[z * n + x] = 1; } if (z % 10 === 0) await tick(z / n * 0.4); }
    const mk2 = new Uint8Array(n * n); for (let z = 1; z < n - 1; z++) for (let x = 1; x < n - 1; x++) for (let k = 0; k < 9; k++) if (mark[(z + ((k / 3) | 0) - 1) * n + x + (k % 3) - 1]) { mk2[z * n + x] = 1; break; }
    for (let i = 0; i < n * n; i++) if (mk2[i]) for (let y = 0; y < FH; y++) { const id = A[i * FH + y]; if (id && y0 + y * 2 >= 0 && !K.leaf[id] && !K.log[id]) A[i * FH + y] = 0; }
    const m = new Mesher({ V: A, nx: n, nz: n, h: FH, s: 2, ox: FX0 * 16 - 8, oy: y0 * 16, oz: FZ0 * 16 - 8 }, K), S = 64, skip = (x, z) => inN(FX0 + x * 2, FZ0 + z * 2);
    for (let z = 0; z < n; z += S) for (let x = 0; x < n; x += S) { const o = new Buf(); m.chunk(Math.max(1, x), Math.max(1, z), Math.min(n - 1, x + S), Math.min(n - 1, z + S), o, null, { skip, unk: K.id.grass_block }); this.add(o); await tick(0.4 + z / n * 0.2); }
    // buildings
    const h2 = 48, C = 32; for (let z = 0; z < n; z += C) for (let x = 0; x < n; x += C) {
      let any = false; for (let j = 0; j < C && !any; j++) for (let i = 0; i < C; i++) if (mk2[(z + j) * n + x + i]) { any = true; break; } if (!any) continue; const w = C * 2 + 2, F = new Uint8Array(w * w * h2), at = (i, j) => mk2[((z * 2 + j) >> 1) * n + ((x * 2 + i) >> 1)];
      for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { if (!at(i - 1, j - 1)) continue; const X = FX0 + x * 2 + i - 1, Z = FZ0 + z * 2 + j - 1; if (inN(X, Z)) continue; for (let y = 0; y < h2; y++) { const id = g(bx + X, oy + y - 3, bz + Z); F[(j * w + i) * h2 + y] = K.leaf[id] || K.log[id] ? 0 : id; } }
      await tick(0.6 + z / n * 0.4); const o = new Buf(), mm = new Mesher({ V: F, nx: w, nz: w, h: h2, s: 1, ox: (FX0 + x * 2 - 1) * 16 - 8, oy: -48, oz: (FZ0 + z * 2 - 1) * 16 - 8 }, K); mm.chunk(1, 1, w - 1, w - 1, o, null, null); this.add(o); await tick(0.6 + z / n * 0.4);
    }
  }
  dispose() { this.atlas.dispose(); this.mat.dispose(); this.cutMat.dispose(); this.group.traverse((o) => o.geometry && o.geometry.dispose()); }
}
export { rng };
