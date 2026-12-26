// Who lives on campus when nobody is online: students who walk between places, sit, chat and can be challenged; dogs and cats to pet;
// and Santa's sleigh, which crosses the campus every few minutes and drops gifts. All of it is drawn and moved in this browser only.
// Nothing is sent anywhere, nobody here counts as a player, and because every walk follows from the clock, everyone sees the same ones.
window.NitaCampusLife = function (host) {
  'use strict'; const { THREE, LOOK, U, scene, camera, player, W, getB, boxesNear, MB, litMat, textPlane, disposeObj, fairyPoints, glowMat, sfx } = host;
  const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), near = (a, b, c, d) => Math.hypot(a - c, b - d);
  const random = NitaRoster.random;
  const clock = () => Date.now() / 1000 + (host.skew || 0);

  /* ---------- who lives where: look/roster.js ---------- */
  const homes = NitaRoster(W), bots = [], pets = [];
  for (const h of homes) {
    h.who = h.who.map((q) => {
      const r = random(q.id * 19 + 7), L = NitaWear.look(NitaWear.dressUp(r, q.woman)), rgb = (c) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; }, cold = r(), b = { ...q, kind: 'bot', wear: L.code, home: h, skill: 0.25 + r() * 0.5, run: r() < 0.06, seed: r(), shift: 0, hold: 0, yaw: r() * TAU, walk: 0, step: r() * TAU, sit: 0, act: 0, x: 0, y: 0, z: 0, seen: false, met: -1e9 };
      b.look = { shirt: rgb(L.shirt), pants: rgb(L.pants), shoe: rgb(L.shoe), skin: rgb(L.skin), extra: [L.hat === 'cap' ? 1 : 0, q.woman ? 1 : 0, r() < 0.4 ? 1 : 0, cold < 0.16 ? 1 : cold < 0.4 ? 2 : 0], seed: r() }; bots.push(b); return b;
    });
    for (const q of h.pets) { const b = { ...q, home: h, seed: random(q.id)(), shift: 0, hold: 0, yaw: 0, x: 0, y: 0, z: 0, seen: false, pet: true, obj: null }; h.who.push(b); pets.push(b); }
  }

  /* ---------- where feet can go: the floor cells around a home, found once when somebody comes near ---------- */
  const lo = { x: 0, y: 0, z: 0 }, hi = { x: 0, y: 0, z: 0 }, tmp = [];
  /** Height of the floor somebody would stand on in this cell, or null. */
  function floor(x, y, z) {
    const S = host.solid(), H = host.shape(); if (S[getB(x, y + 1, z)] || H[getB(x, y, z)] === 18 || H[getB(x, y - 1, z)] === 18) return null; const here = getB(x, y, z);
    if (!S[getB(x, y - 1, z)] && !S[here]) return null; if (S[getB(x, y + 2, z)] && S[here]) return null;
    lo.x = x + 0.25; hi.x = x + 0.75; lo.z = z + 0.25; hi.z = z + 0.75; lo.y = y - 1; hi.y = y + 0.95; let top = -1; for (const b of boxesNear(lo, hi, tmp)) if (b[0] < hi.x && b[3] > lo.x && b[2] < hi.z && b[5] > lo.z && b[1] < y + 0.95 && b[4] > top) top = b[4];
    return top > y - 0.7 && top <= y + 0.63 ? top : null;
  }
  const DIR = [[1, 0], [0, 1], [-1, 0], [0, -1]], key = (x, y, z) => (x * 4096 + z) * 128 + (y & 127);
  function* area(h) {
    const R = h.named ? 24 : 15, r = random(h.i * 97 + 3); let start = null;
    for (let d = 0; d <= 7 && !start; d++) for (let a = -d; a <= d && !start; a++) for (let b = -d; b <= d && !start; b++) if (Math.max(Math.abs(a), Math.abs(b)) === d) for (const e of [0, 1, -1, 2, -2, 3]) { const x = Math.floor(h.x) + a, y = Math.floor(h.y + 0.3) + e, z = Math.floor(h.z) + b, t = floor(x, y, z); if (t != null) { start = [x, y, z, t]; break; } }
    if (!start) for (let d = 0; d < 60 && !start; d++) { const x = Math.floor(h.x + Math.cos(d * 2.4) * d * 0.3), z = Math.floor(h.z + Math.sin(d * 2.4) * d * 0.3), y = host.top(x, z), t = y === undefined ? null : floor(x, y, z); if (t != null) start = [x, y, z, t]; }
    const C = [], at = new Map(); if (!start) return null; C.push(start); at.set(key(start[0], start[1], start[2]), 0); const nb = [];
    for (let i = 0; i < C.length; i++) {
      const [x, y, z, t] = C[i], N = [];
      for (const [a, b] of DIR) { const X = x + a, Z = z + b; if (Math.abs(X - h.x) > R || Math.abs(Z - h.z) > R) continue; for (const e of [0, 1, -1]) { const k = key(X, y + e, Z); let q = at.get(k); if (q === undefined) { const f = floor(X, y + e, Z); if (f == null || Math.abs(f - t) > 1.05) continue; if (C.length > 1500) continue; q = C.length; C.push([X, y + e, Z, f]); at.set(k, q); } else if (Math.abs(C[q][3] - t) > 1.05) continue; N.push(q); break; } }
      nb.push(N); if (i % 120 === 119) yield;
    }
    yield; const A = h.area = { C, at, nb, hang: [], seats: [], sky: [] };
    // places to stand together: open floor, apart from each other
    for (let tries = 0; tries < 90 && A.hang.length < (h.named ? 7 : 4); tries++) { const i = Math.floor(r() * C.length), c = C[i]; if (nb[i].length < 4 || nb[i].some((q) => nb[q].length < 3 && tries < 60)) continue; if (A.hang.some((q) => near(C[q.i][0], C[q.i][2], c[0], c[2]) < 5)) continue; A.hang.push({ i, to: null }); }
    if (!A.hang.length) A.hang.push({ i: 0, to: null });
    for (const q of A.hang) { q.to = tree(A, q.i); yield; }
    for (const p of h.seats) { let b = -1, d = 2.3; for (let a = -2; a <= 2; a++) for (let c = -2; c <= 2; c++) for (const e of [0, 1, -1]) { const x = Math.floor(p[0]) + a, z = Math.floor(p[2]) + c, i = at.get(key(x, Math.floor(p[1] + 0.3) + e, z)); if (i === undefined) continue; const q = near(x + 0.5, z + 0.5, p[0], p[2]) + Math.abs(C[i][3] - p[1]) * 0.3; if (q < d) { d = q; b = i; } } if (b >= 0) A.seats.push({ i: b, x: p[0], y: p[1], z: p[2], yaw: -p[3] * Math.PI / 180 }); }
    for (let i = A.seats.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [A.seats[i], A.seats[j]] = [A.seats[j], A.seats[i]]; }
    for (let t = 0; t < 80 && A.sky.length < 6; t++) { const i = Math.floor(r() * C.length), c = C[i]; if (nb[i].length === 4 && host.top(c[0], c[2]) === c[1]) A.sky.push(i); }
    return A;
  }
  /** For every cell, the next cell on the way to this one. */
  function tree(A, to) { const P = new Int16Array(A.C.length).fill(-1), Q = [to]; P[to] = to; for (let k = 0; k < Q.length; k++) for (const n of A.nb[Q[k]]) if (P[n] < 0) { P[n] = Q[k]; Q.push(n); } return P; }
  /** Cells along the way, then only the corners that matter: people cut across open floor instead of walking in squares. */
  function way(A, from, T) {
    const L = [from]; for (let i = from, n = 0; T[i] !== i && T[i] >= 0 && n < 400; n++) L.push(i = T[i]);
    const C = A.C, flat = (a, b) => { const p = C[a], q = C[b]; if (p[1] !== q[1] || Math.abs(p[3] - q[3]) > 0.05) return false; const dx = q[0] - p[0], dz = q[2] - p[2], d = Math.hypot(dx, dz), ux = -dz / d * 0.35, uz = dx / d * 0.35; for (let s = 0; s <= d; s += 0.4) for (const e of [-1, 1]) { const i = A.at.get(key(Math.floor(p[0] + 0.5 + dx * s / d + ux * e), p[1], Math.floor(p[2] + 0.5 + dz * s / d + uz * e))); if (i === undefined || Math.abs(C[i][3] - p[3]) > 0.05) return false; } return true; };
    const O = [L[0]]; for (let i = 0; i < L.length - 1;) { let j = i + 1; for (let k = Math.min(L.length - 1, i + 14); k > i + 1; k--) if (flat(L[i], L[k])) { j = k; break; } O.push(L[j]); i = j; } return O.map((i) => [C[i][0] + 0.5, C[i][3], C[i][2] + 0.5]);
  }
  /** A round trip of a few minutes: legs [start time, seconds, from, to] and stops [start time, seconds, spot, null, yaw, what they do, sitting]. */
  function route(q) {
    const A = q.home.area, r = random(q.id * 53 + 11), H = A.hang, n = Math.min(H.length, 2 + Math.floor(r() * 3)), a0 = Math.floor(r() * H.length), stops = [], pet = q.pet, own = A.seats.filter((_, i) => i % q.home.n === q.j);
    for (let k = 0; k < n; k++) { stops.push({ h: H[(a0 + k) % H.length] }); if (!pet && own.length && !q.run && r() < 0.62) stops.push({ s: own[Math.floor(r() * own.length)] }); }
    const spot = (h) => { const c = A.C[h.i], a = q.j * 2.4 + h.i, x = c[0] + 0.5 + Math.cos(a) * 0.95, z = c[2] + 0.5 + Math.sin(a) * 0.95, i = A.at.get(key(Math.floor(x), c[1], Math.floor(z))); return i !== undefined && Math.abs(A.C[i][3] - c[3]) < 0.05 ? [x, c[3], z, Math.atan2(c[0] + 0.5 - x, c[2] + 0.5 - z)] : [c[0] + 0.5, c[3], c[2] + 0.5, a]; };
    const speed = pet ? 0.9 + r() * 0.7 : q.run ? 3 : 1.15 + r() * 0.45, S = []; let t = 0;
    for (let k = 0; k < stops.length; k++) {
      const s = stops[k], e = stops[(k + 1) % stops.length];
      if (s.s) { const d = 40 + r() * 80; S.push([t, d, [s.s.x, s.s.y, s.s.z], null, s.s.yaw, r() < 0.35 ? 2 : r() < 0.4 ? 3 : 0, 1]); t += d; }
      else { const p = spot(s.h), d = q.run ? 2 + r() * 4 : pet ? 6 + r() * 22 : 8 + r() * 26, u = r(); S.push([t, d, p, null, p[3], pet ? (u < 0.6 ? 1 : 0) : u < 0.5 ? 3 : u < 0.72 ? 2 : u < 0.8 ? 1 : 0, 0]); t += d; }
      if (e === s) break; const P = [];
      if (s.s) { P.push([s.s.x, s.s.y, s.s.z], ...way(A, s.s.i, e.h.to)); P[P.length - 1] = spot(e.h); } else if (e.s) { P.push([e.s.x, e.s.y, e.s.z], ...way(A, e.s.i, s.h.to)); P[P.length - 1] = spot(s.h); P.reverse(); } else { P.push(...way(A, s.h.i, e.h.to)); P[0] = spot(s.h); P.push(spot(e.h)); }
      for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1], P[i][2] - P[i - 1][2]); if (d < 0.02) continue; S.push([t, d / speed, P[i - 1], P[i], Math.atan2(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2])]); t += d / speed; }
    }
    q.route = S; q.period = Math.max(t, 1); q.speed = speed; q.phase = r() * q.period; q.fresh = true;
  }
  /** Puts somebody where the clock says they are. */
  function place(q, T) {
    let t = (T + q.phase - q.shift) % q.period; if (t < 0) t += q.period; const S = q.route; let a = 0, b = S.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (S[m][0] <= t) a = m; else b = m - 1; }
    const s = S[a], k = s[3] ? clamp((t - s[0]) / s[1], 0, 1) : 0, p = s[2], e = s[3] || p; q.x = p[0] + (e[0] - p[0]) * k; q.y = p[1] + (e[1] - p[1]) * k; q.z = p[2] + (e[2] - p[2]) * k; q.moving = !!s[3]; q.act = s[3] ? 0 : s[5]; q.down = s[3] ? 0 : s[6]; q.to = s[4];
    if (q.fresh) { q.yaw = q.to; q.sit = q.down; q.fresh = false; }
  }

  /* ---------- the frame ---------- */
  const crowd = host.crowd ? host.crowd(host.touch() ? 44 : 80) : null, shown = [], labels = new Map(); let job = null, jobHome = null, tick = 0, close = [], target = null, on = false;
  const far = () => [70, 100, 130][LOOK ? LOOK.level : 0] * (host.touch() ? 0.8 : 1);
  function build(h) { return (function* () { if (!(yield* area(h))) { h.dead = true; return; } for (const q of h.who) { route(q); yield; } h.ready = true; })(); }
  function plan() {
    const R = far() + 30, p = camera.position; close = homes.filter((h) => near(h.x, h.z, p.x, p.z) < R + 24);
    if (!job) { let b = null, d = 1e9; for (const h of close) if (!h.ready && !h.dead) { const e = near(h.x, h.z, p.x, p.z); if (e < d && [[-26, -26], [26, -26], [-26, 26], [26, 26]].every(([a, c]) => host.loaded(h.x + a, h.z + c))) { d = e; b = h; } } if (b) { jobHome = b; job = build(b); } }
  }
  const dir = new THREE.Vector3(), busy = () => host.busy();
  function label(q, d) {
    let m = labels.get(q); if (d > 15 || target && target.q === q) { if (m) m.visible = false; return; }
    if (!m) { if (label.made === tick || labels.size > 24) return; label.made = tick; m = textPlane(q.pet ? [q.name] : [q.name, q.dept], q.pet ? { w: 1.1, h: 0.3, px: 256, font: '600 40px Instrument, sans-serif' } : { w: 1.7, h: 0.56, px: 320, font: '600 34px Instrument, sans-serif' }); scene.add(m); labels.set(q, m); }
    m.visible = true; m.position.set(q.x, q.y + (q.pet ? 1.15 : q.sit > 0.5 ? 2.2 : 2.3), q.z); m.lookAt(camera.position); m.scale.setScalar(clamp(d / 7, 0.42, 1)); m.userData.at = tick;
  }
  function tidy() { for (const [q, m] of labels) if (!on || tick - (m.userData.at || 0) > 240) { scene.remove(m); disposeObj(m); labels.delete(q); } }

  const P0 = { speed: 0, arms: false, bow: false, flutter: false, spider: false, two: false, look: 0, tail: 0 };
  function animal(q, dt, d) {
    if (d > (host.touch() ? 34 : 52)) { if (q.obj) q.obj.visible = false; return; }
    if (!q.obj) { if (!host.wild()) return; const c = host.wild().creature(q.kind, { coat: q.coat, collar: q.kind === 'dog' ? q.collar : undefined }), s = q.kind === 'dog' ? 0.95 : 0.8; q.obj = c.obj; q.m = { obj: c.obj, parts: c.parts, walk: 0, age: q.seed * 40, ground: true, swing: 0, sit: false, head: 0, hw: q.seed, maxHp: 0, tame: q.kind === 'dog' }; q.obj.scale.setScalar(s); scene.add(q.obj); let sky = true; const S = host.solid(); for (let y = Math.floor(q.y) + 2; y < 126 && sky; y++) if (S[getB(Math.floor(q.x), y, Math.floor(q.z))]) sky = false; c.lt.s = sky ? 1 : 0.55; }
    const m = q.m, held = q.hold > performance.now(); q.obj.visible = true; m.age += dt; m.walk += (q.moving && !held ? q.speed : 0) * dt * 6; m.sit = held || !q.moving && q.act === 1; m.head += ((q.look || 0) - m.head) * Math.min(1, dt * 6); m.tame = q.kind === 'dog' || held;
    P0.speed = q.moving && !held ? q.speed : 0; P0.look = held ? 0.5 : 0; P0.tail = q.kind === 'dog' ? 0.5 : -0.45; host.wild().pose(m, dt, P0); q.obj.position.set(q.x, q.y, q.z); q.obj.rotation.y = q.yaw + Math.PI;
  }

  function frame(now, dt) {
    tick++; const was = on; on = !host.hidden(); if (!on) { if (was) { if (crowd) { crowd.start(); crowd.done(); } for (const q of pets) if (q.obj) q.obj.visible = false; for (const m of labels.values()) m.visible = false; sleigh.hide(); target = null; } return; }
    if (tick % 20 === 1 || !was) plan(); if (job) { const t = performance.now(); do { if (job.next().done) { job = jobHome = null; plan(); break; } } while (performance.now() - t < 1.2); }
    const T = clock(), R = far(), c = camera.position, live = performance.now(); camera.getWorldDirection(dir); shown.length = 0;
    for (const h of close) if (h.ready) for (const q of h.who) {
      if (q.hold > live) { q.shift += dt; } else place(q, T);
      const dx = q.x - c.x, dz = q.z - c.z, d = Math.hypot(dx, dz); q.d = d; q.seen = d < R && (d < 9 || dx * dir.x + dz * dir.z > -4);
      const face = q.hold > live ? Math.atan2(c.x - q.x, c.z - q.z) : q.to, fixed = q.sit > 0.5 && q.down; if (!fixed || q.hold <= live) q.yaw = wrap(q.yaw + wrap(face - q.yaw) * Math.min(1, dt * (q.pet ? 6 : 7)));
      if (q.pet) { if (q.seen) { animal(q, dt, d); if (q.hold > live) label(q, d); else if (labels.has(q)) labels.get(q).visible = false; } else if (q.obj) q.obj.visible = false; continue; }
      const moving = q.moving && q.hold <= live; q.walk += ((moving ? Math.min(1, 0.45 + q.speed * 0.3) : 0) - q.walk) * Math.min(1, dt * 8); q.sit += ((q.down && !q.moving ? 1 : 0) - q.sit) * Math.min(1, dt * 6); if (moving) q.step = (q.step + dt * q.speed * 4.3) % TAU;
      if (q.seen) shown.push(q); else if (labels.has(q)) labels.get(q).visible = false;
    }
    if (crowd) { if (shown.length > crowd.max) shown.sort((a, b) => a.d - b.d); crowd.start(); for (let i = 0; i < shown.length && i < crowd.max; i++) { const q = shown[i], held = q.hold > live; crowd.add(q.look, q.x, q.y, q.z, q.yaw, q.walk, q.step, q.hit > live ? 4 : held ? (q.wave > live ? 1 : 0) : q.act, q.sit); label(q, q.d); } crowd.done(); }
    if (tick % 5 === 0) aim(live); if (tick % 60 === 0) tidy(); sleigh.frame(T, dt); bits.frame(dt);
  }

  /* ---------- what is in front of you ---------- */
  function clear(q) { const S = host.solid(), c = camera.position; for (const k of [0.3, 0.6]) if (S[getB(Math.floor(c.x + (q.x - c.x) * k), Math.floor(c.y + (q.y + 0.9 - c.y) * k), Math.floor(c.z + (q.z - c.z) * k))]) return false; return true; }
  function aim(live) {
    const c = camera.position, was = target; target = null; if (busy() || player.fly) return; let best = 0; const y = c.y - 1.6;
    const see = (q, reach, bonus) => { const dx = q.x - c.x, dz = q.z - c.z, d = Math.hypot(dx, dz); if (d > reach || Math.abs(q.y - y) > 2.2) return; const f = d < 0.5 ? 1 : (dx * dir.x + dz * dir.z) / (d * (Math.hypot(dir.x, dir.z) || 1)); if (f < (d < 1.4 ? 0.2 : 0.72)) return; const s = bonus + f + (reach - d) * 0.3 + (was && was.q === q ? 0.35 : 0); if (s > best && clear(q)) { best = s; target = { q }; } };
    for (const g of sleigh.gifts) if (g.landed && !g.open) see(g, 3.4, 2); for (const q of pets) if (q.obj && q.obj.visible) see(q, 2.7, 0.6); for (const q of shown) see(q, 3.2, 0);
    if (!target) return; const q = target.q; target.text = q.kind === 'gift' ? 'Open the gift' : q.pet ? 'Pet ' + q.name : 'Challenge ' + q.name;
    if (q.kind === 'bot') { q.hold = Math.max(q.hold, live + 700); if (live - q.met > 20000) q.wave = live + 1500; q.met = live; }
  }
  function use() {
    if (!target) return; const q = target.q, live = performance.now(); if (q.kind === 'gift') return sleigh.open(q); if (q.kind === 'bot') { q.hold = live + 4000; return host.meet(q); }
    q.hold = live + 5200; bits.hearts(q.x, q.y + 0.9, q.z); host.voice(q.kind); host.petted(q);
  }

  /* ---------- hearts and confetti ---------- */
  const bits = (() => {
    const cv = document.createElement('canvas'); cv.width = 9; cv.height = 8; const x = cv.getContext('2d'); ['.##...##.', '####.####', '#########', '#########', '.#######.', '..#####..', '...###...', '....#....'].forEach((r, j) => [...r].forEach((c, i) => { if (c === '#') { x.fillStyle = j < 3 && i > 0 && i < 3 ? '#ffb3bd' : '#e5384f'; x.fillRect(i, j, 1, 1); } }));
    const tex = new THREE.CanvasTexture(cv); tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; const L = [], H = []; const N = 60, geo = new THREE.BoxGeometry(0.09, 0.09, 0.03), m = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial(), N), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color(), pal = [0xffb566, 0xe5384f, 0x4eae3b, 0x3f8fd6, 0xffe9c4]; for (let i = 0; i < N; i++) m.setColorAt(i, C.set(pal[i % 5])); m.count = 0; m.visible = false; m.frustumCulled = false; scene.add(m);
    for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false })); s.visible = false; scene.add(s); H.push({ s, t: 9 }); }
    return {
      hearts(x, y, z) { H.forEach((h, i) => { h.t = -i * 0.16; h.p = [x + (Math.random() - 0.5) * 0.7, y, z + (Math.random() - 0.5) * 0.7]; }); },
      burst(x, y, z) { L.length = 0; for (let i = 0; i < N; i++) { const a = Math.random() * TAU, r = 1 + Math.random() * 2.6; L.push({ p: [x, y, z], v: [Math.cos(a) * r, 4 + Math.random() * 4.5, Math.sin(a) * r], a, t: 0 }); } m.visible = true; m.count = N; },
      frame(dt) {
        for (const h of H) if (h.t < 1.5) { h.t += dt; h.s.visible = h.t > 0 && h.t < 1.5; if (h.s.visible) { h.s.position.set(h.p[0] + Math.sin(h.t * 5 + h.p[0]) * 0.08, h.p[1] + h.t * 0.75, h.p[2]); const k = 0.17 * Math.min(1, h.t * 6) * Math.min(1, (1.5 - h.t) * 3); h.s.scale.set(k, k * 0.89, 1); } }
        if (!m.visible) return; let live = false; L.forEach((q, i) => { q.t += dt; q.v[1] -= 9 * dt; q.v[0] *= 1 - dt; q.v[2] *= 1 - dt; if (q.v[1] < -1.8) q.v[1] = -1.8; for (let k = 0; k < 3; k++) q.p[k] += q.v[k] * dt; const s = q.t < 3 ? 1 : Math.max(0, 1 - (q.t - 3) * 2); if (s) live = true; M.compose(V.set(...q.p), Q.setFromEuler(E.set(q.t * 7 + i, q.a, q.t * 5)), S.set(s, s, s)); m.setMatrixAt(i, M); }); m.instanceMatrix.needsUpdate = true; if (!live) { m.visible = false; m.count = 0; }
      },
    };
  })();

  /* ---------- Santa: the same flight for everybody, by the clock ---------- */
  const EVERY = 300, START = 15, FLY = 26, HIGH = 121, STOPS = ['Knowledge Park', 'Food court', 'Central Library', 'ECE Building', 'Round garden', 'Medical Centre', 'RNT Ground', 'RNT Hostel', 'ABV Stadium', 'ABV Sports Complex', 'Campus lake', 'Gargi Girls Hostel'];
  const sleigh = (() => {
    let g = null, legs = [], path = null, slot = -1, bell = 0, told = -1; const gifts = [], at = new THREE.Vector3(), nx = new THREE.Vector3();
    function model() {
      g = new THREE.Group(); const b = MB(), w = MB(), R = 0xb3121b, R2 = 0x7a0d15, G = 0xd8b14a, W1 = 0xf4f1ea, D = 0x8b5a2b, D2 = 0x5c3a1c;
      b.box(-1, 0.45, -1.4, 1, 1.15, 1.5, R); b.box(-1, 1.15, 0.7, 1, 2, 1.5, R); b.box(-1.04, 1.95, 0.64, 1.04, 2.1, 1.56, G); b.box(-1.04, 1.1, -1.46, 1.04, 1.22, 1.54, G); b.box(-0.9, 0.7, -1.9, 0.9, 1.5, -1.4, R); b.box(-0.94, 1.45, -1.95, 0.94, 1.6, -1.35, G); b.box(-0.8, 1.18, -0.2, 0.8, 1.35, 0.7, R2);
      for (const s of [-1, 1]) { b.box(s * 0.85 - 0.07, 0, -2.2, s * 0.85 + 0.07, 0.14, 1.9, G); b.box(s * 0.85 - 0.07, 0.14, -2.35, s * 0.85 + 0.07, 0.6, -2.2, G); for (const z of [-1, 0.9]) b.box(s * 0.85 - 0.05, 0.14, z - 0.05, s * 0.85 + 0.05, 0.5, z + 0.05, G); }
      // the sack and Santa
      b.box(-0.8, 1.2, 0.75, 0.8, 2.7, 2.1, 0x7b5a36); b.box(-0.55, 2.7, 0.95, 0.55, 3.05, 1.9, 0x8d6a42); b.box(-0.3, 3, 1.1, 0.35, 3.4, 1.7, 0x2a6fd6); b.box(-0.75, 2.65, 1.2, -0.3, 3.1, 1.7, 0x1f9e55); b.box(0.3, 2.65, 1, 0.8, 3.1, 1.5, 0xe9b43a);
      b.box(-0.42, 1.3, -0.35, 0.42, 2.15, 0.3, R); b.box(-0.44, 1.3, -0.4, 0.44, 1.42, 0.32, W1); b.box(-0.44, 1.62, -0.38, 0.44, 1.74, 0.33, 0x16130f); b.box(-0.26, 2.15, -0.28, 0.26, 2.6, 0.24, 0xe3b088); b.box(-0.29, 1.95, -0.42, 0.29, 2.34, -0.2, W1); b.box(-0.17, 2.42, -0.3, -0.07, 2.5, -0.27, 0x15110f); b.box(0.07, 2.42, -0.3, 0.17, 2.5, -0.27, 0x15110f); b.box(-0.31, 2.56, -0.33, 0.31, 2.7, 0.3, W1); b.box(-0.26, 2.7, -0.28, 0.26, 2.92, 0.26, R); b.box(-0.12, 2.92, -0.1, 0.24, 3.1, 0.3, R); b.box(0.08, 2.86, 0.3, 0.26, 3.04, 0.48, W1);
      for (const s of [-1, 1]) { b.box(s * 0.52 - 0.12, 1.75, -0.9, s * 0.52 + 0.12, 2, 0.1, R); b.box(s * 0.52 - 0.13, 1.74, -1.05, s * 0.52 + 0.13, 2.01, -0.88, W1); }
      const lm = litMat(), leg = MB(); leg.box(-0.29, -0.95, -0.08, -0.13, 0.05, 0.1, D2); leg.box(0.13, -0.95, -0.08, 0.29, 0.05, 0.1, D2); leg.box(-0.3, -1.05, -0.12, -0.12, -0.93, 0.1, 0x211712); leg.box(0.12, -1.05, -0.12, 0.3, -0.93, 0.1, 0x211712);
      for (let r = 0; r < 4; r++) for (const s of r === 3 ? [0] : [-1, 1]) {
        const x = s * 0.85, z = -4.2 - r * 2.5; b.box(x - 0.36, 0.95, z - 0.85, x + 0.36, 1.65, z + 0.85, D); b.box(x - 0.3, 0.9, z - 0.7, x + 0.3, 1, z + 0.7, 0xcaa777); b.box(x - 0.16, 1.5, z + 0.8, x + 0.16, 1.8, z + 1, W1); b.box(x - 0.17, 1.4, z - 1.15, x + 0.17, 2.15, z - 0.75, D); b.box(x - 0.22, 1.95, z - 1.6, x + 0.22, 2.35, z - 0.95, 0x9c6a3a); b.box(x - 0.16, 1.95, z - 1.85, x + 0.16, 2.2, z - 1.55, 0xcaa777); b.box(x - 0.23, 2.12, z - 1.42, x - 0.21, 2.22, z - 1.3, 0x15110f); b.box(x + 0.21, 2.12, z - 1.42, x + 0.23, 2.22, z - 1.3, 0x15110f);
        if (s === 0) w.box(x - 0.1, 2.02, z - 1.98, x + 0.1, 2.2, z - 1.84, 0xff2a22); else b.box(x - 0.08, 2.05, z - 1.92, x + 0.08, 2.17, z - 1.84, 0x15110f);
        for (const e of [-1, 1]) { b.box(x + e * 0.13 - 0.04, 2.35, z - 1.15, x + e * 0.13 + 0.04, 2.95, z - 1.07, 0xd9c29a); b.box(x + e * 0.28 - 0.18, 2.6, z - 1.15, x + e * 0.28 + 0.18, 2.68, z - 1.07, 0xd9c29a); b.box(x + e * 0.42 - 0.04, 2.6, z - 1.15, x + e * 0.42 + 0.04, 2.95, z - 1.07, 0xd9c29a); b.box(x + e * 0.32 - 0.1, 2.22, z - 1.12, x + e * 0.32 + 0.1, 2.32, z - 1.04, D); }
        b.box(x - 0.39, 1, z - 0.42, x + 0.39, 1.69, z - 0.28, 0xc62828); b.box(x - 0.18, 1.42, z - 1.12, x + 0.18, 1.56, z - 0.76, G);
        for (const [dz, k] of [[-0.62, 0], [0.62, 1]]) { const m = leg.mesh(lm); m.position.set(x, 1.05, z + dz); m.userData.k = k * 2.4 + r * 0.8; legs.push(m); g.add(m); }
      }
      for (const s of [-1, 1]) { b.box(s * 0.42 - 0.025, 1.3, -11.4, s * 0.42 + 0.025, 1.35, -1.9, 0x5a1515); }
      g.add(b.mesh(lm), w.mesh(glowMat)); const L = [], TR = []; for (let z = -11; z < -2; z += 0.55) for (const s of [-1, 1]) L.push([s * 0.42, 1.42, z]); for (let z = -1.4; z < 1.6; z += 0.4) for (const s of [-1, 1]) L.push([s * 1.08, 1.3, z]);
      const r = random(99); for (let i = 0; i < 90; i++) { const z = 2 + r() * r() * 34; TR.push([(r() - 0.5) * (1.6 + z * 0.09), 0.6 + (r() - 0.5) * (1 + z * 0.07), z]); }
      for (const f of [fairyPoints(L, [[1, 0.72, 0.36], [1, 0.3, 0.2], [0.4, 0.85, 0.4]]), fairyPoints(TR, [[1, 0.85, 0.5], [1, 0.95, 0.8], [0.7, 0.85, 1]])]) { f.frustumCulled = false; g.add(f); }
      if (LOOK) LOOK.cast(g); g.visible = false; scene.add(g);
    }
    const silk = new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xb8b8b8, side: THREE.DoubleSide }), COL = [[0xb8242c, 0xf2efe8], [0x1d6b3a, 0xe9b43a], [0x1f3c7a, 0xf2efe8], [0xe9b43a, 0xb8242c]];
    function crate(i) {
      const [c, r] = COL[i % 4], o = new THREE.Group(), b = MB(), h = MB(), beam = MB(); b.box(-0.55, 0, -0.55, 0.55, 0.85, 0.55, c); b.box(-0.6, 0.8, -0.6, 0.6, 1, 0.6, c); for (const [a, d] of [[0.12, 0.57], [0.57, 0.12]]) b.box(-a, 0, -d, a, 0.82, d, r); b.box(-0.12, 0.98, -0.61, 0.12, 1.02, 0.61, r); b.box(-0.61, 0.98, -0.12, 0.61, 1.02, 0.12, r); for (const s of [-1, 1]) { b.box(s * 0.24 - 0.2, 1.02, -0.09, s * 0.24 + 0.2, 1.3, 0.09, r); } b.box(-0.09, 1.02, -0.11, 0.09, 1.2, 0.11, r);
      // a stepped canopy, red and white
      for (let a = -3; a <= 3; a++) { const x = a * 0.62, y = 4.6 - a * a * 0.11, k = a & 1; for (let d = -2; d <= 2; d++) { const y2 = y - d * d * 0.13; h.box(x - 0.31, y2, d * 0.72 - 0.36, x + 0.31, y2 + 0.1, d * 0.72 + 0.36, k ? 0xf2efe8 : 0xc8202c); } } for (const [x, z] of [[-1.8, -1.3], [1.8, -1.3], [-1.8, 1.3], [1.8, 1.3]]) for (let k = 0; k < 9; k++) { const t = k / 9, u = (k + 1) / 9, X = 0.4 * Math.sign(x) + (x - 0.4 * Math.sign(x)) * (t + u) / 2, Z = 0.4 * Math.sign(z) + (z - 0.4 * Math.sign(z)) * (t + u) / 2, y0 = 1 + 2.6 * t, y1 = 1 + 2.6 * u; h.box(X - 0.03, y0, Z - 0.03, X + 0.03, y1 + 0.1, Z + 0.03, 0xe9e2d0); }
      beam.box(-0.16, 0, -0.16, 0.16, 34, 0.16, 0xffb566); const lm = litMat(), chute = h.mesh(silk), ray = beam.mesh(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); o.add(b.mesh(lm), chute, ray); if (LOOK) { LOOK.cast(o.children[0]); LOOK.cast(chute); } ray.renderOrder = 6; o.visible = false; scene.add(o); return { o, chute, ray };
    }
    function schedule(n) {
      slot = n; const r = random(n * 17 + 1); let S = STOPS.map((k) => homes.find((h) => h.name === k)).filter(Boolean); if (n % 2) S = S.reverse(); const a = S[0], b = S[1], y = S[S.length - 1], z = S[S.length - 2], out = (p, q) => new THREE.Vector3(p.x + (p.x - q.x) * 260 / near(p.x, p.z, q.x, q.z), HIGH + 25, p.z + (p.z - q.z) * 260 / near(p.x, p.z, q.x, q.z));
      path = new THREE.CatmullRomCurve3([out(a, b), ...S.map((h) => new THREE.Vector3(h.x, HIGH, h.z)), out(y, z)], false, 'centripetal'); path.arcLengthDivisions = 400; const len = path.getLength(); path.time = len / FLY; for (const q of gifts) if (q.o) { q.o.visible = false; } const old = gifts.splice(0);
      // when it is nearest to each stop, two gifts go over the side
      S.forEach((h, i) => { let best = 0, d = 1e9; for (let k = 0; k <= 400; k++) { path.getPointAt(k / 400, at); const e = near(at.x, at.z, h.x, h.z); if (e < d) { d = e; best = k / 400; } } for (let k = 0; k < 2; k++) { const spare = old[gifts.length] || {}; gifts.push({ kind: 'gift', n: `${n}-${i}-${k}`, i: gifts.length, home: h, k, t: START + best * path.time + k * 1.4, r: r(), landed: false, open: false, x: 0, y: -99, z: 0, spot: null, o: spare.o || null, chute: spare.chute, ray: spare.ray }); } });
    }
    function gift(q, T, t) {
      const h = q.home, p = camera.position; if (near(h.x, h.z, p.x, p.z) > 190 || t < q.t || !h.ready) { if (q.o) q.o.visible = false; return; }
      if (!q.spot) { const A = h.area, L = A.sky; if (!L.length) return; const c = A.C[L[(Math.floor(q.r * 97) + q.k * 2 + slot) % L.length]]; q.spot = [c[0] + 0.5, c[3], c[2] + 0.5]; q.x = q.spot[0]; q.y = q.spot[1]; q.z = q.spot[2]; if (host.opened(q.n)) q.open = true; }
      if (q.open && q.gone === undefined) { if (q.o) q.o.visible = false; return; }
      if (!q.o) Object.assign(q, crate(q.i)); const fall = HIGH - q.spot[1], s = t - q.t, y = Math.max(0, fall - s * 5.2), was = q.landed; q.landed = y <= 0; q.o.visible = true; const w = q.landed ? 0 : Math.sin(s * 1.3 + q.i) * 0.09; q.o.position.set(q.spot[0] + w * 6 * Math.min(1, y / 8), q.spot[1] + y, q.spot[2]); q.o.rotation.set(w, q.i, w * 0.6);
      q.chute.visible = y > 0 || s * 5.2 - fall < 6; const flat = q.landed ? Math.min(1, (s * 5.2 - fall) / 6) : 0; q.chute.scale.set(1 + flat * 0.3, 1 - flat * 0.9, 1 + flat * 0.3); q.ray.visible = q.landed; q.ray.material.opacity = 0.2 + 0.1 * Math.sin(T * 2.2 + q.i); q.ray.rotation.y = -q.i;
      if (q.landed && !was && s * 5.2 - fall < 3 && near(q.x, q.z, p.x, p.z) < 95) { sfx('thud'); host.say('A gift landed near ' + h.name + '. Look for the light.'); }
    }
    function sound(d) { const A = host.audio(); if (!A || A.state !== 'running') return; const t = A.currentTime, v = 0.05 * clamp(1 - d / 190, 0, 1); if (v < 0.002) return; for (const [f, k] of [[2093, 1], [2637, 0.6], [4186, 0.25]]) { const o = A.createOscillator(), e = A.createGain(); o.type = 'sine'; o.frequency.value = f * (1 + (Math.random() - 0.5) * 0.012); e.gain.setValueAtTime(v * k, t); e.gain.exponentialRampToValueAtTime(0.0001, t + 0.16); o.connect(e).connect(A.destination); o.start(t); o.stop(t + 0.17); o.onended = () => e.disconnect(); } }
    return {
      gifts, get flying() { return !!g && g.visible; }, get path() { return path; },
      hide() { if (g) g.visible = false; for (const q of gifts) if (q.o) q.o.visible = false; },
      frame(T, dt) {
        if (!host.festive()) { this.hide(); return; } const n = Math.floor(T / EVERY), t = T - n * EVERY; if (n !== slot) schedule(n); if (!g) model();
        const u = (t - START) / path.time, fly = u > 0 && u < 1; g.visible = false;
        if (fly) {
          path.getPointAt(u, at); path.getPointAt(Math.min(1, u + 0.004), nx); const p = camera.position, d = near(at.x, at.z, p.x, p.z);
          if (d < U.fogf.value + 60) { g.visible = true; const bob = Math.sin(T * 1.7) * 0.6, yaw = Math.atan2(at.x - nx.x, at.z - nx.z), turn = wrap(yaw - (g.userData.yaw ?? yaw)); g.userData.yaw = yaw; g.userData.bank = (g.userData.bank || 0) + (clamp(turn / Math.max(dt, 0.008) * 0.5, -0.4, 0.4) - (g.userData.bank || 0)) * Math.min(1, dt * 2); g.position.set(at.x, at.y + bob, at.z); g.rotation.set(Math.sin(T * 1.7 + 1) * 0.03, yaw, g.userData.bank, 'YXZ'); g.scale.setScalar(1.7); for (const m of legs) m.rotation.x = Math.sin(T * 9 + m.userData.k) * 0.7; if ((bell -= dt) < 0) { bell = 0.23; sound(Math.hypot(d, at.y - p.y)); } }
          if (d < 150 && told !== n && !busy()) { told = n; host.say('Santa is overhead. He is dropping gifts.'); }
        }
        for (const q of gifts) gift(q, T, t);
      },
      open(q) { if (q.open) return; q.open = true; q.o.visible = false; bits.burst(q.x, q.y + 0.6, q.z); sfx('win'); host.unwrap(q); target = null; },
    };
  })();

  return {
    frame, use, bots, pets, homes, sleigh, get target() { return target; }, get shown() { return shown; },
    /** A snowball at this point: does it hit somebody? */
    hit(p) { for (const q of shown) if (Math.hypot(p.x - q.x, p.z - q.z) < 0.65 && p.y > q.y && p.y < q.y + (q.sit > 0.5 ? 1.7 : 2)) { q.hit = performance.now() + 900; q.hold = performance.now() + 1600; return q; } return null; },
    /** Somebody free for a game: people close by first, then anyone. */
    free(n = 1, not = []) { const p = player.p, L = bots.filter((b) => !not.includes(b)).map((b) => [near(b.x || b.home.x, b.z || b.home.z, p.x, p.z) * (0.6 + Math.random() * 0.8), b]).sort((a, b) => a[0] - b[0]).slice(0, Math.max(n * 4, 12)).map((q) => q[1]); for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; } return L.slice(0, n); },
  };
};
