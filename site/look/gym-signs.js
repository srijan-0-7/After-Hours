// Pictures for the gym: the grain of its materials, the painted floor, notices, posters and banners. All drawn here, none loaded.
import { makeTiles, pixelText, textWidth, rng, canvas } from '../basketball/render/textures.js';
const THREE = globalThis.THREE, css = (h) => '#' + h.toString(16).padStart(6, '0'), N = 256;
const mid = (g, s, cx, y, px, col) => { pixelText(g, s, cx - textWidth(s, px) / 2, y, px, col); };

function materials() {
  const t = makeTiles(1), r = rng(21), out = [], tile = (src, reps) => { const c = canvas(N, N), g = c.getContext('2d'), s = N / reps; g.imageSmoothingEnabled = false; for (let i = 0; i < reps; i++) for (let j = 0; j < reps; j++) g.drawImage(src, i * s, j * s, s, s); return c; };
  const grain = (base, amp, extra) => { const c = canvas(64, 64), g = c.getContext('2d'); for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const v = base + (r() - 0.5) * amp | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(x, y, 1, 1); } if (extra) extra(g); return tile(c, 1); };
  out.push(grain(246, 9), ...['concrete', 'plaster', 'brick', 'wood', 'metal', 'deck', 'pad'].map((k) => tile(t[k].image, 1)));
  out.push(grain(214, 34, (g) => { g.fillStyle = 'rgba(20,20,20,.38)'; for (let y = 0; y < 64; y += 4) g.fillRect(0, y, 64, 1); g.fillStyle = 'rgba(255,255,255,.12)'; for (let y = 1; y < 64; y += 4) g.fillRect(0, y, 64, 1); }));
  out.push(grain(232, 16, (g) => { for (let y = 0; y < 64; y += 2) for (let x = y % 4 ? 0 : 2; x < 64; x += 4) { g.fillStyle = 'rgba(60,50,40,.13)'; g.fillRect(x, y, 2, 1); } }));
  return out;
}
/** Sheets of 256 by 256 with several pictures each; S says where each one is: [layer, left, top, right, bottom]. */
function sheets(S, base) {
  const list = [], r = rng(5), spots = (g, x, y, w, h, n) => { for (let i = 0; i < n; i++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.06)' : 'rgba(255,255,255,.06)'; g.fillRect(x + ((r() * w / 2) | 0) * 2, y + ((r() * h / 2) | 0) * 2, 2, 2); } };
  const sheet = (f) => { const c = canvas(N, N), g = c.getContext('2d'); g.fillStyle = '#777'; g.fillRect(0, 0, N, N); const L = base + list.length; f(g, (name, x, y, w, h, d) => { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.translate(x, y); d(w, h); g.restore(); const e = 0.5; S[name] = [L, (x + e) / N, (y + e) / N, (x + w - e) / N, (y + h - e) / N]; }); list.push(c); };
  const paper = (g, w, h, bg = '#efe6d0') => { g.fillStyle = bg; g.fillRect(0, 0, w, h); spots(g, 0, 0, w, h, w * h / 60); }, lines = (g, L, x, y, px, gap, col) => L.forEach((s, i) => pixelText(g, s, x, y + i * gap, px, col));
  sheet((g, put) => {
    put('name', 0, 0, 256, 60, (w, h) => { g.fillStyle = '#5a3019'; g.fillRect(0, 0, w, h); spots(g, 0, 0, w, h, 300); g.fillStyle = '#e0a95c'; g.fillRect(4, 4, w - 8, 3); g.fillRect(4, h - 7, w - 8, 3); mid(g, 'ABV GYM', 129, 17, 4, '#2b150a'); mid(g, 'ABV GYM', 127, 15, 4, '#ffd890'); });
    put('weights', 0, 62, 256, 34, (w, h) => { g.fillStyle = '#24272c'; g.fillRect(0, 0, w, h); mid(g, 'FREE WEIGHTS', 128, 10, 2, '#f2ead8'); g.fillStyle = '#b5432c'; g.fillRect(0, h - 5, w, 5); });
    put('racks', 0, 98, 128, 34, (w, h) => { g.fillStyle = '#24272c'; g.fillRect(0, 0, w, h); mid(g, 'RACKS', 64, 10, 2, '#f2ead8'); g.fillStyle = '#b5432c'; g.fillRect(0, h - 5, w, 5); });
    put('running', 128, 98, 128, 34, (w, h) => { g.fillStyle = '#24272c'; g.fillRect(0, 0, w, h); mid(g, 'RUNNING', 64, 10, 2, '#f2ead8'); g.fillStyle = '#d99a32'; g.fillRect(0, h - 5, w, 5); });
    put('machines', 0, 134, 128, 34, (w, h) => { g.fillStyle = '#24272c'; g.fillRect(0, 0, w, h); mid(g, 'MACHINES', 64, 10, 2, '#f2ead8'); g.fillStyle = '#3f7aa0'; g.fillRect(0, h - 5, w, 5); });
    put('rowing', 128, 134, 128, 34, (w, h) => { g.fillStyle = '#24272c'; g.fillRect(0, 0, w, h); mid(g, 'ROWING', 64, 10, 2, '#f2ead8'); g.fillStyle = '#3f7aa0'; g.fillRect(0, h - 5, w, 5); });
    put('boxing', 0, 170, 128, 34, (w, h) => { g.fillStyle = '#24272c'; g.fillRect(0, 0, w, h); mid(g, 'BOXING', 64, 10, 2, '#f2ead8'); g.fillStyle = '#b5432c'; g.fillRect(0, h - 5, w, 5); });
    put('stretch', 128, 170, 128, 34, (w, h) => { g.fillStyle = '#24272c'; g.fillRect(0, 0, w, h); mid(g, 'STRETCHING', 64, 10, 2, '#f2ead8'); g.fillStyle = '#4d8a58'; g.fillRect(0, h - 5, w, 5); });
    put('exit', 0, 206, 90, 34, (w, h) => { g.fillStyle = '#1d6a3c'; g.fillRect(0, 0, w, h); mid(g, 'EXIT', 45, 10, 2, '#f3fff2'); });
    put('water', 92, 206, 90, 34, (w, h) => { g.fillStyle = '#2f6d93'; g.fillRect(0, 0, w, h); mid(g, 'WATER', 45, 10, 2, '#f3fbff'); });
    put('aid', 184, 206, 36, 36, (w, h) => { g.fillStyle = '#f0ece2'; g.fillRect(0, 0, w, h); g.fillStyle = '#c03a30'; g.fillRect(14, 6, 8, 24); g.fillRect(6, 14, 24, 8); });
    put('fire', 222, 206, 34, 36, (w, h) => { g.fillStyle = '#b8322a'; g.fillRect(0, 0, w, h); mid(g, 'FIRE', 17, 14, 1, '#fff3e6'); });
  });
  sheet((g, put) => { // notices
    put('rules', 0, 0, 128, 168, (w, h) => { paper(g, w, h); g.fillStyle = '#b5432c'; g.fillRect(0, 0, w, 26); mid(g, 'IN THE GYM', w / 2, 6, 2, '#fff1da'); lines(g, ['RACK YOUR WEIGHTS', 'WIPE THE BENCH', 'WEAR CLEAN SHOES', 'BRING A TOWEL', 'ASK FOR A SPOTTER', 'SHARE THE MACHINES', 'LIFT WITH CARE', 'WATER FIRST'], 16, 38, 1, 15, '#33281e'); g.fillStyle = '#b5432c'; for (let i = 0; i < 8; i++) g.fillRect(7, 39 + i * 15, 5, 5); });
    const man = (x, y, s, pose, c) => { g.fillStyle = c; const b = (a, d, e, f) => g.fillRect(x + a * s, y + d * s, e * s, f * s); b(-2, 0, 4, 4); if (pose === 'squat') { b(-3, 4, 6, 7); b(-8, 5, 16, 1); b(-10, 2, 2, 7); b(8, 2, 2, 7); b(-6, 10, 5, 3); b(1, 10, 5, 3); b(-6, 13, 2, 5); b(4, 13, 2, 5); } else if (pose === 'press') { b(-3, 4, 6, 8); b(-5, -4, 2, 9); b(3, -4, 2, 9); b(-9, -6, 18, 1); b(-11, -9, 2, 7); b(9, -9, 2, 7); b(-3, 12, 2, 7); b(1, 12, 2, 7); } else { b(-3, 4, 6, 8); b(-6, 5, 3, 2); b(3, 5, 3, 2); b(-6, 7, 2, 4); b(5, 1, 2, 4); b(-4, 12, 3, 4); b(-6, 15, 2, 5); b(1, 12, 3, 3); b(3, 14, 5, 2); } };
    const poster = (name, x, y, bg, fg, t, pose, tips) => put(name, x, y, 62, 84, (w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); spots(g, 0, 0, w, h, 70); mid(g, t, w / 2, 5, 1, fg); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(4, 16, w - 8, 44); man(w / 2, 30, 1.6, pose, fg); tips.forEach((s, i) => mid(g, s, w / 2, 64 + i * 9, 1, fg)); });
    poster('pSquat', 130, 0, '#1f3a5c', '#f2dfb4', 'SQUAT', 'squat', ['CHEST UP', 'SIT BACK']); poster('pPress', 194, 0, '#8a3324', '#f6e2bd', 'PRESS', 'press', ['BRACE', 'BREATHE']);
    poster('pRun', 130, 86, '#285540', '#f2dfb4', 'RUN', 'run', ['EASY PACE', 'TALL BACK']); poster('pLift', 194, 86, '#c08a2c', '#2b1c10', 'LIFT', 'press', ['FLAT BACK', 'PUSH FEET']);
    put('note1', 0, 170, 84, 60, (w, h) => { paper(g, w, h, '#f4e3a0'); lines(g, ['LOST A BOTTLE', 'ASK AT DESK'], 4, 8, 1, 14, '#3a3020'); g.fillStyle = '#c9b46a'; g.fillRect(4, 40, 60, 2); g.fillRect(4, 46, 44, 2); });
    put('note2', 86, 170, 84, 60, (w, h) => { paper(g, w, h, '#cfe0e6'); lines(g, ['TREADMILLS', 'ONE AT A TIME'], 4, 8, 1, 14, '#22323a'); g.fillStyle = '#8fa9b4'; g.fillRect(4, 40, 66, 2); g.fillRect(4, 46, 50, 2); });
    put('note3', 172, 172, 84, 60, (w, h) => { paper(g, w, h, '#f0ede2'); lines(g, ['CHRISTMAS WEEK', 'WARM UP WELL'], 1, 8, 1, 14, '#8a2a22'); g.fillStyle = '#2f7a3c'; for (let i = 0; i < 7; i++) g.fillRect(34 - i * 2, 34 + i * 3, 16 + i * 4 - 14, 3); });
  });
  sheet((g, put) => { // banners, clock, screens, stickers
    const ban = (name, x, bg, fg, word) => put(name, x, 0, 62, 150, (w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); spots(g, 0, 0, w, h, 260); g.fillStyle = fg; g.fillRect(4, 4, w - 8, 2); g.fillRect(4, 4, 2, 126); g.fillRect(w - 6, 4, 2, 126); mid(g, word, w / 2, 20, 2, fg); g.fillRect(12, 74, 38, 5); for (const s of [12, 43]) g.fillRect(s, 60, 7, 33); for (const s of [6, 52]) g.fillRect(s, 66, 4, 21); mid(g, 'GYM', w / 2, 106, 2, fg); });
    ban('ban1', 0, '#1d3c72', '#e4ae3a', 'NITA'); ban('ban2', 64, '#8f2f2b', '#e9e7da', 'NITA'); ban('ban3', 128, '#24563f', '#f0cf6a', 'NITA'); ban('ban4', 192, '#d9a035', '#1d3c72', 'NITA');
    put('clock', 0, 154, 48, 48, () => { g.fillStyle = '#20242a'; g.fillRect(0, 0, 48, 48); g.fillStyle = '#f2ecdc'; g.fillRect(4, 4, 40, 40); g.fillStyle = '#2a2a2a'; for (const [x, y] of [[23, 6], [23, 38], [7, 22], [39, 22]]) g.fillRect(x, y, 3, 4); });
    put('dash', 50, 154, 100, 50, (w, h) => { g.fillStyle = '#0b1013'; g.fillRect(0, 0, w, h); g.fillStyle = '#16323a'; g.fillRect(4, 4, w - 8, 22); g.fillStyle = '#3f9aa8'; for (let i = 0; i < 18; i++) g.fillRect(8 + i * 5, 22 - ((Math.sin(i * 0.7) * 5 + 8) | 0), 3, (Math.sin(i * 0.7) * 5 + 8) | 0); pixelText(g, '0.0', 8, 32, 1.6, '#ffb52e'); pixelText(g, '0:00', 56, 32, 1.6, '#ffb52e'); });
    put('mon', 152, 154, 60, 60, (w, h) => { g.fillStyle = '#8f9a86'; g.fillRect(0, 0, w, h); pixelText(g, '0:00', 6, 8, 2, '#20261c'); pixelText(g, '000 M', 6, 30, 1.6, '#20261c'); g.fillStyle = '#20261c'; g.fillRect(6, 48, 46, 2); });
    put('flake', 214, 154, 42, 42, () => { g.fillStyle = '#c9d8e2'; g.fillRect(0, 0, 42, 42); g.fillStyle = '#fbfdff'; g.fillRect(19, 3, 4, 36); g.fillRect(3, 19, 36, 4); for (const [x, y] of [[10, 10], [28, 10], [10, 28], [28, 28]]) g.fillRect(x, y, 4, 4); g.fillRect(14, 14, 14, 14); });
    put('screen', 0, 206, 120, 50, (w, h) => { g.fillStyle = '#12283a'; g.fillRect(0, 0, w, h); mid(g, 'WELCOME', w / 2, 10, 2, '#ffd890'); mid(g, 'PLEASE SIGN IN', w / 2, 32, 1, '#bcd4e4'); });
    put('level', 122, 216, 60, 40, (w, h) => { g.fillStyle = '#20242a'; g.fillRect(0, 0, w, h); for (let i = 0; i < 10; i++) { g.fillStyle = i < 5 ? '#c5402c' : '#d8d2c0'; g.fillRect(4 + i * 5, 26 - i * 2, 4, 10 + i * 2); } });
    put('drum', 184, 216, 72, 40, (w, h) => { g.fillStyle = '#d8342c'; g.fillRect(0, 0, w, h); mid(g, 'WET WIPES', w / 2, 16, 1, '#fff'); });
  });
  return list;
}
/** One array texture holding every picture, and where the signs are. */
export function pictures(aniso) {
  const S = {}, list = [...materials()]; list.push(...sheets(S, list.length)); const data = new Uint8Array(N * N * 4 * list.length); list.forEach((c, i) => data.set(c.getContext('2d').getImageData(0, 0, N, N).data, i * N * N * 4));
  const t = new THREE.DataArrayTexture(data, N, N, list.length); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true; return { t, S };
}

/* ---------- the floor, seen from above ---------- */
export function paintFloor(box, ppm, cells, solids, marks) {
  const [X0, Z0, X1, Z1] = box, W = Math.round((X1 - X0) * ppm), H = Math.round((Z1 - Z0) * ppm), c = canvas(W, H), g = c.getContext('2d'), r = rng(33), rect = (x0, z0, x1, z1) => g.fillRect(Math.round((x0 - X0) * ppm), Math.round((z0 - Z0) * ppm), Math.round((x1 - X0) * ppm) - Math.round((x0 - X0) * ppm), Math.round((z1 - Z0) * ppm) - Math.round((z0 - Z0) * ppm)), P = (x) => (x - X0) * ppm, Q = (z) => (z - Z0) * ppm;
  // black rubber with coloured crumbs, laid in one metre tiles
  g.fillStyle = '#33373b'; g.fillRect(0, 0, W, H); const s = canvas(256, 256), q = s.getContext('2d'); for (let i = 0; i < 5200; i++) { const k = r(); q.fillStyle = k < 0.45 ? 'rgba(12,13,15,.35)' : k < 0.8 ? 'rgba(120,124,128,.22)' : k < 0.93 ? 'rgba(196,102,66,.42)' : 'rgba(92,142,170,.42)'; const d = r() < 0.75 ? 1 : 2; q.fillRect((r() * 256) | 0, (r() * 256) | 0, d, d); } g.fillStyle = g.createPattern(s, 'repeat'); g.fillRect(0, 0, W, H);
  for (const [x, z] of cells) { const v = r(); g.fillStyle = v < 0.5 ? `rgba(0,0,0,${v * 0.13})` : `rgba(255,240,220,${(v - 0.5) * 0.06})`; rect(x, z, x + 1, z + 1); }
  const wood = (x0, z0, x1, z1) => { const n = Math.round((x1 - x0) / 0.14); for (let i = 0; i < n; i++) { const a = x0 + (x1 - x0) * i / n, b = x0 + (x1 - x0) * (i + 1) / n, v = r() * 18; g.fillStyle = `rgb(${166 + v | 0},${116 + v | 0},${66 + v * 0.7 | 0})`; rect(a, z0, b, z1); g.fillStyle = 'rgba(40,20,8,.45)'; rect(a, z0, a + 0.02, z1); for (let k = 0; k < 7; k++) { g.fillStyle = 'rgba(70,38,16,.18)'; const zz = z0 + r() * (z1 - z0 - 0.5); rect(a + r() * 0.1, zz, a + r() * 0.1 + 0.03, zz + 0.2 + r() * 0.4); } } g.strokeStyle = '#20242a'; g.lineWidth = 0.06 * ppm; g.strokeRect(P(x0), Q(z0), (x1 - x0) * ppm, (z1 - z0) * ppm); };
  const text = (t, x, z, size, col, turn = 0) => { const px = size / 7 * ppm; g.save(); g.translate(P(x), Q(z)); g.rotate(turn); g.globalAlpha = 0.86; pixelText(g, t, -textWidth(t, px) / 2, -px * 3.5, px, col); g.restore(); };
  marks({ g, rect, wood, text, r });
  g.fillStyle = 'rgba(8,9,11,.5)'; const e = Math.max(1, ppm * 0.022) / ppm; for (const [x, z] of cells) { rect(x, z, x + 1, z + e); rect(x, z, x + e, z + 1); g.fillStyle = 'rgba(255,255,255,.045)'; rect(x + e, z + e, x + 1, z + e * 2); g.fillStyle = 'rgba(8,9,11,.5)'; }
  for (let i = 0; i < 420; i++) { const [x, z] = cells[(r() * cells.length) | 0], a = r() * 6.3, l = 0.1 + r() * 0.5; g.strokeStyle = r() < 0.6 ? 'rgba(210,205,195,.07)' : 'rgba(0,0,0,.16)'; g.lineWidth = Math.max(1, 0.018 * ppm); g.beginPath(); g.moveTo(P(x + r()), Q(z + r())); g.lineTo(P(x + r() * 0.5) + Math.cos(a) * l * ppm, Q(z + r() * 0.5) + Math.sin(a) * l * ppm); g.stroke(); }
  // things standing on the floor and the foot of every wall keep the light away
  const set = new Set(cells.map(([x, z]) => x + ',' + z)); for (let k = 7; k > 0; k--) { const d = k * 0.05; g.fillStyle = 'rgba(4,5,8,.095)'; for (const [x0, , z0, x1, , z1, dark] of solids) if (dark > 0) { g.globalAlpha = dark / 0.55; rect(x0 - d, z0 - d, x1 + d, z1 + d); } g.globalAlpha = 1; for (const [x, z] of cells) { const w = d * 1.7; if (!set.has((x - 1) + ',' + z)) rect(x, z, x + w, z + 1); if (!set.has((x + 1) + ',' + z)) rect(x + 1 - w, z, x + 1, z + 1); if (!set.has(x + ',' + (z - 1))) rect(x, z, x + 1, z + w); if (!set.has(x + ',' + (z + 1))) rect(x, z + 1 - w, x + 1, z + 1); } }
  const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t;
}
