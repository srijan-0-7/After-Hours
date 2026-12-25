// Procedural canvases: pixel-art material tiles, the regulation floor, LED scoreboard, banners and signs.
import { COURT, HOOP, HOOPS, COLORS } from '../core/config.js';
const THREE = globalThis.THREE;

// Colours are converted by hand: the campus shares THREE.ColorManagement, so it is never touched or relied on.
const s2l = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
export function lin(hex, k = 1, out = new THREE.Color()) {
  out.r = s2l(((hex >> 16) & 255) / 255) * k; out.g = s2l(((hex >> 8) & 255) / 255) * k; out.b = s2l((hex & 255) / 255) * k;
  return out;
}
const css = (hex) => '#' + hex.toString(16).padStart(6, '0');
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function toTexture(c, { repeat = false, pixel = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = pixel ? THREE.NearestFilter : THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = aniso;
  return t;
}

/* ---------- 5x7 pixel font ---------- */
const F = { '0': '3E5149453E', '1': '00427F4000', '2': '4261514946', '3': '2141454B31', '4': '1814127F10', '5': '2745454539', '6': '3C4A494930', '7': '0171090503', '8': '3649494936', '9': '064949291E', ':': '0036360000', '.': '0060600000', '-': '0808080808', '/': '2010080402', '+': '08083E0808', '!': '00005F0000', "'": '0005030000', A: '7E1111117E', B: '7F49494936', C: '3E41414122', D: '7F4141221C', E: '7F49494941', F: '7F09090901', G: '3E4149497A', H: '7F0808087F', I: '00417F4100', J: '2040413F01', K: '7F08142241', L: '7F40404040', M: '7F020C027F', N: '7F0408107F', O: '3E4141413E', P: '7F09090906', Q: '3E4151215E', R: '7F09192946', S: '4649494931', T: '01017F0101', U: '3F4040403F', V: '1F2040201F', W: '3F4038403F', X: '6314081463', Y: '0708700807', Z: '6151494543' };
export const textWidth = (s, px) => s.length * 6 * px - px;
/** Draws text with square pixels. dot<1 leaves gaps (LED look). */
export function pixelText(g, s, x, y, px, color, dot = 1) {
  s = String(s).toUpperCase(); g.fillStyle = color; const d = px * dot;
  for (let i = 0; i < s.length; i++) {
    const f = F[s[i]]; if (!f) continue;
    for (let c = 0; c < 5; c++) { const bits = parseInt(f.substr(c * 2, 2), 16); for (let r = 0; r < 7; r++) if (bits & (1 << r)) g.fillRect(x + (i * 6 + c) * px, y + r * px, d, d); }
  }
}
const centred = (g, s, cx, y, px, color, dot) => pixelText(g, s, cx - textWidth(String(s), px) / 2, y, px, color, dot);

/* ---------- material tiles (near-white detail multiplied by vertex colours) ---------- */
function noiseTile(n, base, amp, seed, extra) {
  const c = canvas(n, n), g = c.getContext('2d'), im = g.createImageData(n, n), r = rng(seed);
  for (let i = 0; i < n * n; i++) { const v = base + (r() - 0.5) * amp; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v; im.data[i * 4 + 3] = 255; }
  g.putImageData(im, 0, 0); if (extra) extra(g, r, n); return c;
}
const grey = (v, a = 1) => `rgba(${v | 0},${v | 0},${v | 0},${a})`;
export function makeTiles(aniso) {
  const o = { repeat: true, aniso };
  const concrete = noiseTile(64, 226, 22, 3, (g, r, n) => {
    for (let i = 0; i < 60; i++) { g.fillStyle = grey(150 + r() * 60, 0.55); g.fillRect((r() * n) | 0, (r() * n) | 0, 1 + ((r() * 2) | 0), 1); }
    for (let i = 0; i < 7; i++) { g.fillStyle = grey(190, 0.25); g.fillRect((r() * n) | 0, (r() * n) | 0, 6 + r() * 12, 3 + r() * 6); }
  });
  const plaster = noiseTile(64, 234, 13, 5, (g, r, n) => {
    for (let i = 0; i < 26; i++) { g.fillStyle = grey(200 + r() * 55, 0.22); g.fillRect((r() * n) | 0, (r() * n) | 0, 3 + r() * 14, 2 + r() * 8); }
  });
  const brick = noiseTile(64, 205, 26, 7, (g, r, n) => {
    for (let row = 0; row < 8; row++) for (let i = -1; i < 4; i++) {
      const x = i * 16 + (row & 1 ? 8 : 0), v = 165 + r() * 90;
      g.fillStyle = grey(v, 0.75); g.fillRect(x, row * 8, 15, 7);
      g.fillStyle = grey(Math.min(255, v + 30), 0.6); g.fillRect(x, row * 8, 15, 1);
      g.fillStyle = grey(v - 60, 0.5); g.fillRect(x, row * 8 + 6, 15, 1);
      for (let k = 0; k < 8; k++) { g.fillStyle = grey(v - 40 + r() * 70, 0.6); g.fillRect(x + ((r() * 14) | 0), row * 8 + ((r() * 6) | 0), 2, 1); }
    }
    g.fillStyle = 'rgba(88,82,78,.85)';
    for (let row = 0; row < 8; row++) { g.fillRect(0, row * 8 + 7, n, 1); for (let i = 0; i < 4; i++) g.fillRect((i * 16 + (row & 1 ? 8 : 0) + 15) % n, row * 8, 1, 7); }
  });
  const wood = noiseTile(64, 215, 16, 9, (g, r, n) => {
    for (let p = 0; p < 4; p++) {
      const y = p * 16; g.fillStyle = grey(185 + r() * 60, 0.5); g.fillRect(0, y, n, 16);
      for (let i = 0; i < 26; i++) { g.fillStyle = grey(125 + r() * 80, 0.4); g.fillRect((r() * n) | 0, y + 1 + ((r() * 14) | 0), 8 + r() * 26, 1); }
      const kx = 8 + r() * 44; g.fillStyle = grey(110, 0.7); g.fillRect(kx, y + 6, 4, 3); g.fillStyle = grey(70, 0.8); g.fillRect(kx + 1, y + 7, 2, 1);
      g.fillStyle = grey(55, 0.9); g.fillRect(0, y + 15, n, 1); g.fillStyle = grey(255, 0.35); g.fillRect(0, y, n, 1);
    }
  });
  const metal = noiseTile(32, 222, 26, 11, (g, r, n) => {
    for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(150,92,66,${0.15 + r() * 0.4})`; g.fillRect((r() * n) | 0, (r() * n) | 0, 1 + r() * 4, 1 + r() * 2); }
  });
  const deck = noiseTile(32, 190, 14, 13, (g, r, n) => { for (let i = 0; i < 4; i++) { g.fillStyle = grey(110, 0.7); g.fillRect(i * 8, 0, 2, n); g.fillStyle = grey(245, 0.6); g.fillRect(i * 8 + 2, 0, 1, n); } });
  const pad = noiseTile(64, 238, 7, 15, (g, r, n) => {
    g.fillStyle = grey(90, 0.8); g.fillRect(0, 0, 1, n); g.fillStyle = grey(255, 0.55); g.fillRect(1, 0, 2, n); g.fillStyle = grey(150, 0.6); g.fillRect(n - 3, 0, 3, n);
    g.fillStyle = grey(255, 0.4); for (let i = 0; i < 7; i++) g.fillRect(8 + i, 16 - i, 2, 2);
  });
  return { concrete: toTexture(concrete, o), plaster: toTexture(plaster, o), brick: toTexture(brick, o), wood: toTexture(wood, o), metal: toTexture(metal, o), deck: toTexture(deck, o), pad: toTexture(pad, o) };
}

/* ---------- floor ---------- */
export const FLOOR = { X: 12.7, Z: 18 };       // half extents covered by the floor canvas
export const RUNOFF = 2.1;
const PAINT = '#94513f'; // COLORS.paint, pre-compensated for the red boost of the ACES curve
export function makeFloor(ppm, aniso) {
  const k = ppm, W = Math.round(FLOOR.X * 2 * k), H = Math.round(FLOOR.Z * 2 * k), c = canvas(W, H), g = c.getContext('2d'), r = rng(42);
  const X = (x) => (x + FLOOR.X) * k, Z = (z) => (z + FLOOR.Z) * k;
  const rect = (q, x0, z0, x1, z1) => q.fillRect(X(x0), Z(z0), (x1 - x0) * k, (z1 - z0) * k);
  const { HW, HL, LINE, KEY_W, FT, FT_R, CENTRE_R, ARC, CORNER, NOCHARGE_R } = COURT;
  g.fillStyle = '#2b4557'; g.fillRect(0, 0, W, H);
  g.fillStyle = PAINT; rect(g, -HW - RUNOFF, -HL - RUNOFF, HW + RUNOFF, HL + RUNOFF);
  g.fillStyle = css(COLORS.court); rect(g, -HW, -HL, HW, HL);
  // paints, discs with pixel-stepped edge
  const S = 0.1; // stair size of curved edges, metres
  const disc = (q, cx, cz, R) => { for (let z = -R; z < R - 1e-6; z += S) { const m = z + S / 2, w = Math.sqrt(Math.max(0, R * R - m * m)); rect(q, cx - w, cz + z, cx + w, cz + z + S); } };
  g.fillStyle = PAINT;
  for (const s of [-1, 1]) rect(g, -KEY_W / 2, s < 0 ? -HL : HL - FT, KEY_W / 2, s < 0 ? -HL + FT : HL);
  disc(g, 0, 0, CENTRE_R);
  // worn, blotchy surface under the lines
  const tileN = 192, spk = canvas(tileN, tileN), sg = spk.getContext('2d');
  for (let i = 0; i < 5200; i++) { const d = r() < 0.55; sg.fillStyle = d ? `rgba(8,18,30,${0.03 + r() * 0.08})` : `rgba(235,240,240,${0.02 + r() * 0.045})`; const s = r() < 0.7 ? 2 : 3; sg.fillRect((r() * tileN) | 0, (r() * tileN) | 0, s, s); }
  g.fillStyle = g.createPattern(spk, 'repeat'); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 46; i++) { const s = 0.05, bx = (r() * 2 - 1) * 11, bz = (r() * 2 - 1) * 16.5, n = 1 + r() * 4; g.fillStyle = r() < 0.5 ? 'rgba(10,20,30,.028)' : 'rgba(230,225,210,.024)'; for (let j = 0; j < n; j++) rect(g, bx + ((r() * 14) | 0) * s, bz + ((r() * 9) | 0) * s, bx + 1.1 + r(), bz + 0.75); }
  // scuffs around the key and centre
  g.strokeStyle = 'rgba(12,16,24,.10)'; g.lineWidth = 0.018 * k;
  for (let i = 0; i < 90; i++) { const s = r() < 0.5 ? -1 : 1, x = (r() - 0.5) * 8, z = s * (6 + r() * 7.5), a = r() * 6.3, l = 0.2 + r() * 0.6; g.beginPath(); g.moveTo(X(x), Z(z)); g.lineTo(X(x + Math.cos(a) * l), Z(z + Math.sin(a) * l)); g.stroke(); }

  // lines on their own layer so wear can eat into them
  const lc = canvas(W, H), l = lc.getContext('2d'); l.fillStyle = css(COLORS.line);
  const L = LINE, vx = 0.012; // stepped curves are a touch heavier so they read at distance
  rect(l, -HW, -HL, HW, -HL + L); rect(l, -HW, HL - L, HW, HL); rect(l, -HW, -HL, -HW + L, HL); rect(l, HW - L, -HL, HW, HL); rect(l, -HW - 0.15, -L / 2, HW + 0.15, L / 2);
  /** Arc of centre-line radius R, stepped. `keep(x,z)` filters segments (dashes, half circles). */
  const arc = (cx, cz, R, keep) => {
    const lim = R * Math.SQRT1_2, h = L / 2 + vx;
    const n = Math.ceil(lim / S);
    for (let i = -n; i < n; i++) {
      const a = i * S, m = a + S / 2; if (Math.abs(m) > lim + S * 0.5) continue;
      const w = Math.sqrt(R * R - m * m);
      for (const s of [-1, 1]) {
        if (!keep || keep(s * w, m)) rect(l, cx + s * w - h * 1.25, cz + a, cx + s * w + h * 1.25, cz + a + S);
        if (!keep || keep(m, s * w)) rect(l, cx + a, cz + s * w - h * 1.25, cx + a + S, cz + s * w + h * 1.25);
      }
    }
  };
  arc(0, 0, CENTRE_R - L / 2);
  for (const hp of HOOPS) {
    const f = hp.face, end = -f * HL, at = (d) => end + f * d;      // d = distance from the endline
    const zr = (x0, d0, x1, d1) => rect(l, x0, Math.min(at(d0), at(d1)), x1, Math.max(at(d0), at(d1)));
    const k2 = KEY_W / 2;
    zr(-k2, 0, -k2 + L, FT); zr(k2 - L, 0, k2, FT); zr(-k2, FT - L, k2, FT);
    // lane marks
    for (const d of [1.75, 2.95, 3.8, 4.65]) for (const s of [-1, 1]) { const w = d === 1.75 ? 0.4 : L * 1.6; zr(s > 0 ? k2 : -k2 - 0.32, d, s > 0 ? k2 + 0.32 : -k2, d + (d === 1.75 ? 0.12 : w)); }
    arc(0, at(FT - L / 2), FT_R - L / 2, (x, z) => { if (z * f > 0.02) return true; const a = Math.atan2(-z * f, x) / Math.PI * 7.5; return (a % 1) > 0.42; });
    const cx = HW - CORNER, R = ARC - L / 2, brk = Math.sqrt(ARC * ARC - cx * cx);
    zr(-cx, 0, -cx + L, HOOP.FROM_END + brk); zr(cx - L, 0, cx, HOOP.FROM_END + brk);
    arc(0, hp.z, R, (x, z) => z * f > brk - S * 0.6 && Math.abs(x) <= cx + 0.02);
    arc(0, hp.z, NOCHARGE_R + L / 2, (x, z) => z * f > 0); zr(-NOCHARGE_R - L, HOOP.FROM_END - 0.375, -NOCHARGE_R, HOOP.FROM_END + 0.05); zr(NOCHARGE_R, HOOP.FROM_END - 0.375, NOCHARGE_R + L, HOOP.FROM_END + 0.05);
    for (const s of [-1, 1]) rect(l, s > 0 ? HW : -HW - 0.35, at(8.325) - L / 2, s > 0 ? HW + 0.35 : -HW, at(8.325) + L / 2);
  }
  l.globalCompositeOperation = 'destination-out';
  const wear = canvas(256, 256), wg = wear.getContext('2d');
  for (let i = 0; i < 900; i++) { wg.fillStyle = `rgba(0,0,0,${0.08 + r() * 0.35})`; wg.fillRect((r() * 256) | 0, (r() * 256) | 0, 2 + r() * 3, 2 + r() * 2); }
  l.fillStyle = l.createPattern(wear, 'repeat'); l.fillRect(0, 0, W, H);
  for (let i = 0; i < 1500; i++) { // heavier wear: corners, blocks and baseline
    const s = r() < 0.5 ? -1 : 1, t = r(); let x, z;
    if (t < 0.4) { x = (r() < 0.5 ? -1 : 1) * (HW - r() * r() * 1.8); z = s * (HL - r() * r() * 2.2); } else if (t < 0.7) { x = (r() - 0.5) * 6; z = s * (HL - r() * 6.2); } else { x = (r() - 0.5) * 4; z = (r() - 0.5) * 4; }
    l.fillStyle = `rgba(0,0,0,${0.15 + r() * 0.5})`; const q = 0.03; l.fillRect(X(x), Z(z), q * k * (1 + r() * 2), q * k * (1 + r()));
  }
  g.drawImage(lc, 0, 0); lc.width = lc.height = 0;

  // baseline lettering in the run-off
  const px = 0.105 * k, word = 'NIT AGARTALA', w = textWidth(word, px);
  g.save(); g.globalAlpha = 0.85; g.translate(X(0), Z(-HL - 1.42)); pixelText(g, word, -w / 2, 0, px, css(COLORS.line)); g.restore();
  g.save(); g.globalAlpha = 0.85; g.translate(X(0), Z(HL + 1.42)); g.rotate(Math.PI); pixelText(g, word, -w / 2, 0, px, css(COLORS.line)); g.restore();

  // contact shading against pads, stands and the hoop bases
  const grad = (x0, y0, x1, y1, a) => { const q = g.createLinearGradient(x0, y0, x1, y1); q.addColorStop(0, `rgba(4,8,14,${a})`); q.addColorStop(0.35, `rgba(4,8,14,${a * 0.4})`); q.addColorStop(1, 'rgba(4,8,14,0)'); return q; };
  const m = 1.5 * k;
  g.fillStyle = grad(0, 0, m, 0, 0.62); g.fillRect(0, 0, m, H); g.fillStyle = grad(W, 0, W - m, 0, 0.62); g.fillRect(W - m, 0, m, H);
  g.fillStyle = grad(0, 0, 0, m, 0.6); g.fillRect(0, 0, W, m); g.fillStyle = grad(0, H, 0, H - m, 0.6); g.fillRect(0, H - m, W, m);
  for (const hp of HOOPS) {
    const z0 = hp.face > 0 ? -HL - HOOP.POST_Z - HOOP.POST_D : HL + HOOP.POST_Z;
    for (let i = 8; i > 0; i--) { const e = i * 0.055; g.fillStyle = 'rgba(4,8,14,.085)'; rect(g, -HOOP.POST_HW - e, z0 - e, HOOP.POST_HW + e, z0 + HOOP.POST_D + e); }
  }
  return toTexture(c, { aniso, pixel: false });
}

/* ---------- LED scoreboard ---------- */
export function clockText(v) {
  if (v == null) return '--:--';
  if (typeof v !== 'number') return String(v);
  v = Math.max(0, v);
  if (v < 60) return v.toFixed(1).padStart(4, '0');
  const t = Math.floor(v); return String((t / 60) | 0).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
}
export function drawScoreboard(g, W, H, o) {
  g.fillStyle = '#07080a'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#15171b'; g.fillRect(8, 8, W - 16, H - 16); g.fillStyle = '#050608'; g.fillRect(16, 16, W - 32, H - 32);
  const amber = '#ffb52e', red = '#ff3b30', white = '#f4f1e2';
  const box = (x, y, w, h) => { g.fillStyle = '#1d2026'; g.fillRect(x - 4, y - 4, w + 8, h + 8); g.fillStyle = '#060404'; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(255,150,40,.045)'; for (let yy = y + 4; yy < y + h - 3; yy += 8) for (let xx = x + 4; xx < x + w - 3; xx += 8) g.fillRect(xx, yy, 5, 5); };
  const fit = (s, max, px) => { while (px > 2 && textWidth(s, px) > max) px -= 1; return px; };
  const hn = String(o.homeName || 'HOME').slice(0, 10), an = String(o.awayName || 'AWAY').slice(0, 10), ck = clockText(o.clock), lb = String(o.label || 'NITA').slice(0, 18);
  centred(g, hn, 188, 40, fit(hn, 290, 9), white); centred(g, an, W - 188, 40, fit(an, 290, 9), white);
  box(48, 130, 280, 210); box(W - 328, 130, 280, 210); box(372, 112, W - 744, 150);
  const hs = String(o.home ?? 0), as = String(o.away ?? 0), sp = (s) => fit(s, 260, 24);
  centred(g, hs, 188, 235 - sp(hs) * 3.5, sp(hs), red, 0.84); centred(g, as, W - 188, 235 - sp(as) * 3.5, sp(as), red, 0.84);
  const cp = fit(ck, W - 770, 14); centred(g, ck, W / 2, 187 - cp * 3.5, cp, amber, 0.84);
  centred(g, lb, W / 2, 296, fit(lb, W - 760, 7), amber, 0.84);
  g.fillStyle = '#22262d'; g.fillRect(48, 376, W - 96, 4);
  centred(g, 'NITA INDOOR ARENA', W / 2, 412, 7, '#8fb6d6', 0.86);
  g.fillStyle = amber; for (let i = 0; i < 5; i++) { g.fillRect(60 + i * 26, 424, 14, 14); g.fillRect(W - 74 - i * 26, 424, 14, 14); }
}

/* ---------- banners and signs ---------- */
export function makeBannerAtlas() { // 4 designs, 128x256 each
  const c = canvas(512, 256), g = c.getContext('2d');
  const d = [['#1d3c72', '#e4ae3a', 'NITA'], ['#e4ae3a', '#1d3c72', 'N'], ['#8f2f2b', '#e9e7da', 'NITA'], ['#24563f', '#f0cf6a', 'NITA']];
  d.forEach(([bg, fg, t], i) => {
    const x = i * 128; g.fillStyle = bg; g.fillRect(x, 0, 128, 256); g.fillStyle = fg; g.fillRect(x + 6, 6, 116, 4); g.fillRect(x + 6, 6, 4, 210); g.fillRect(x + 118, 6, 4, 210);
    const px = t.length > 1 ? 4 : 13; pixelText(g, t, x + 64 - textWidth(t, px) / 2, t.length > 1 ? 44 : 50, px, fg);
    if (t.length > 1) { // voxel ball emblem
      for (let yy = -5; yy < 5; yy++) for (let xx = -5; xx < 5; xx++) if ((xx + 0.5) ** 2 + (yy + 0.5) ** 2 < 26) { g.fillStyle = xx === 0 || yy === 0 ? bg : fg; g.fillRect(x + 64 + xx * 7, 130 + yy * 7, 7, 7); }
    }
    for (let k = 0; k < 8; k++) { g.clearRect(x + k * 8, 256 - (8 - k) * 5 + 0, 8, 60); g.clearRect(x + 120 - k * 8, 256 - (8 - k) * 5, 8, 60); }
    const r = rng(i + 1); for (let k = 0; k < 500; k++) { g.fillStyle = r() < 0.5 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.06)'; g.globalCompositeOperation = 'source-atop'; g.fillRect(x + ((r() * 32) | 0) * 4, ((r() * 64) | 0) * 4, 4, 4); g.globalCompositeOperation = 'source-over'; }
  });
  return toTexture(c);
}
export function makeSign(text, { bg = null, fg = '#e9e7da', px = 8, pad = 10, border = null, holly = false } = {}) {
  const lines = text.split('\n'), w = Math.max(...lines.map((s) => textWidth(s, px))) + pad * 2, h = lines.length * 9 * px - 2 * px + pad * 2;
  const c = canvas(w, h), g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
  if (border) { g.strokeStyle = border; g.lineWidth = px * 0.8; g.strokeRect(px * 0.6, px * 0.6, w - px * 1.2, h - px * 1.2); }
  if (holly) { g.fillStyle = '#2f7a3c'; for (let i = 0; i < w; i += px * 3) { g.fillRect(i, 0, px * 2, px * 1.5); g.fillRect(i + px, h - px * 1.5, px * 2, px * 1.5); } }
  lines.forEach((s, i) => { if (bg) centred(g, s, w / 2 + px * 0.5, pad + i * 9 * px + px * 0.5, px, 'rgba(0,0,0,.45)'); centred(g, s, w / 2, pad + i * 9 * px, px, fg); });
  const t = toTexture(c); t.userData = { aspect: w / h }; return t;
}
export function makeBallTexture(base, seam, speck) {
  const c = canvas(64, 32), g = c.getContext('2d'), r = rng(8); g.fillStyle = base; g.fillRect(0, 0, 64, 32);
  for (let i = 0; i < 380; i++) { g.fillStyle = speck && r() < 0.35 ? speck : r() < 0.5 ? 'rgba(0,0,0,.13)' : 'rgba(255,255,255,.1)'; g.fillRect((r() * 64) | 0, (r() * 32) | 0, 1, 1); }
  g.fillStyle = seam; g.fillRect(0, 15, 64, 2); for (const x of [0, 16, 32, 48]) g.fillRect(x, 0, 2, 32);
  for (let y = 0; y < 32; y++) { const o = Math.round(5 * Math.sin((y / 31) * Math.PI)); g.fillRect(8 - o + 4, y, 1, 1); g.fillRect(24 + o - 4, y, 1, 1); g.fillRect(40 - o + 4, y, 1, 1); g.fillRect(56 + o - 4, y, 1, 1); }
  return toTexture(c);
}
