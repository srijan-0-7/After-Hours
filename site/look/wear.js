// What a player looks like. One short code describes skin, hair, face and clothes; the campus, the gym, Survival and the four sports
// all read it from here, so a character is the same everywhere. Sent between players as text: ^[0-9a-z]{16}$.
(() => {
  const SKINS = ['#f1c9a5', '#e3b088', '#cf9468', '#b97a50', '#9c6240', '#7f4d31', '#623a26', '#472a1d'];
  const HAIRS = ['#17110f', '#2f1d14', '#4d2f1c', '#7a4826', '#a8743c', '#d3ab62', '#8d2f1d', '#8b8f96', '#ececec', '#2c4f8f', '#7d3f8c', '#2f7a55'];
  const CLOTH = ['#f2efe8', '#1d1f24', '#6d737c', '#b3202c', '#e2662a', '#e9b43a', '#2f7d3b', '#16553c', '#2a9d9a', '#3f8fd6', '#1f3c7a', '#5b3a94', '#d06a93', '#7a1f38', '#8a623c', '#d8c39a'];
  const CLOTH_NAMES = ['White', 'Black', 'Grey', 'Red', 'Orange', 'Yellow', 'Green', 'Pine', 'Teal', 'Sky', 'Navy', 'Purple', 'Rose', 'Maroon', 'Brown', 'Sand'];
  // l: sleeve length 0 short, 1 long; fix: keeps its own colours; hood, cape and long are drawn by gear()
  const TOPS = [
    { id: 'jersey', n: 'Jersey', l: 0 }, { id: 'tee', n: 'T-shirt', l: 0 }, { id: 'shirt', n: 'Checked shirt', l: 1 }, { id: 'sweater', n: 'Knit sweater', l: 1 },
    { id: 'sweatshirt', n: 'Sweatshirt', l: 1 }, { id: 'hoodie', n: 'Hoodie', l: 1 }, { id: 'varsity', n: 'Varsity jacket', l: 1 }, { id: 'denim', n: 'Denim jacket', l: 1, fix: 1 }, { id: 'kurta', n: 'Kurta', l: 1, skirt: 1 },
    { id: 'fairisle', n: 'Snowflake sweater', l: 1, set: 'xmas' }, { id: 'reindeer', n: 'Reindeer sweater', l: 1, set: 'xmas' }, { id: 'santa', n: 'Santa coat', l: 1, fix: 1, skirt: 1, set: 'xmas' }, { id: 'elf', n: 'Elf tunic', l: 1, fix: 1, skirt: 1, set: 'xmas' },
    { id: 'regent', n: 'Iron regent armour', l: 1, fix: 1, skirt: 1, set: 'doom' }, { id: 'ash', n: 'Ash runner coat', l: 1, fix: 1, skirt: 1, set: 'doom' },
    { id: 'sandsuit', n: 'Desert water suit', l: 1, fix: 1, set: 'dune' }, { id: 'nomad', n: 'Nomad robe', l: 1, fix: 1, skirt: 1, set: 'dune' }];
  const BOTTOMS = [{ id: 'shorts', n: 'Shorts', s: 1 }, { id: 'track', n: 'Track pants' }, { id: 'jeans', n: 'Jeans' }, { id: 'cargo', n: 'Cargo trousers' }, { id: 'skirt', n: 'Skirt and leggings' }, { id: 'leggings', n: 'Leggings' },
    { id: 'santa', n: 'Santa trousers', fix: 1, set: 'xmas' }, { id: 'candy', n: 'Striped tights', set: 'xmas' }, { id: 'greaves', n: 'Iron greaves', fix: 1, set: 'doom' }, { id: 'wraps', n: 'Desert wraps', fix: 1, set: 'dune' }];
  const HATS = [{ id: 'none', n: 'None' }, { id: 'cap', n: 'Cap' }, { id: 'beanie', n: 'Beanie' }, { id: 'band', n: 'Headband' }, { id: 'turban', n: 'Turban', full: 1 }, { id: 'scarf', n: 'Headscarf', full: 1 },
    { id: 'santa', n: 'Santa hat', fix: 1, set: 'xmas' }, { id: 'antlers', n: 'Antlers', fix: 1, set: 'xmas' }, { id: 'elf', n: 'Elf hat', fix: 1, set: 'xmas' },
    { id: 'mask', n: 'Iron mask and hood', fix: 1, full: 1, face: 1, set: 'doom' }, { id: 'filter', n: 'Ash hood and filter', fix: 1, full: 1, set: 'doom' }, { id: 'sand', n: 'Desert hood', fix: 1, full: 1, set: 'dune' }];
  const STYLES = [{ id: 'short', n: 'Short' }, { id: 'fringe', n: 'Fringe' }, { id: 'curly', n: 'Curls' }, { id: 'quiff', n: 'Quiff' }, { id: 'buzz', n: 'Buzz cut' }, { id: 'bob', n: 'Bob' }, { id: 'long', n: 'Long' }, { id: 'tail', n: 'Ponytail' }, { id: 'bun', n: 'Bun' }, { id: 'braids', n: 'Braids' }];
  const GLASSES = [{ id: 'none', n: 'None' }, { id: 'round', n: 'Round' }, { id: 'square', n: 'Square' }, { id: 'sun', n: 'Sunglasses' }, { id: 'goggles', n: 'Goggles' }];
  const BEARDS = [{ id: 'none', n: 'None' }, { id: 'stubble', n: 'Stubble' }, { id: 'moustache', n: 'Moustache' }, { id: 'beard', n: 'Beard' }];
  const BODIES = [{ id: 'm', n: 'Man' }, { id: 'f', n: 'Woman' }];
  const FIELDS = [['body', BODIES], ['skin', SKINS], ['style', STYLES], ['hairc', HAIRS], ['glasses', GLASSES], ['beard', BEARDS], ['hat', HATS], ['hatc', CLOTH], ['top', TOPS], ['topc', CLOTH], ['trim', CLOTH], ['bottom', BOTTOMS], ['botc', CLOTH], ['shoe', CLOTH], ['n1', 10], ['n2', 10]];
  const size = (l) => (typeof l === 'number' ? l : l.length), idx = (list, id) => Math.max(0, list.findIndex((x) => x.id === id));
  const DEFAULT = { body: 0, skin: 2, style: 1, hairc: 0, glasses: 0, beard: 0, hat: 0, hatc: 3, top: 0, topc: 10, trim: 5, bottom: 0, botc: 10, shoe: 0, n1: 0, n2: 7 };
  const encode = (o) => FIELDS.map(([k, l]) => Math.max(0, Math.min(size(l) - 1, o[k] | 0)).toString(36)).join('');
  function decode(s) { const o = { ...DEFAULT }; if (typeof s === 'string' && /^[0-9a-z]{16}$/.test(s)) FIELDS.forEach(([k, l], i) => { const v = parseInt(s[i], 36); if (v < size(l)) o[k] = v; }); return o; }
  const make = (o) => { const r = { ...DEFAULT, ...o }; for (const [k, l] of [['top', TOPS], ['bottom', BOTTOMS], ['hat', HATS], ['style', STYLES], ['glasses', GLASSES], ['beard', BEARDS]]) if (typeof r[k] === 'string') r[k] = idx(l, r[k]); return r; };
  // whole outfits: they change clothes only and leave skin, hair and body alone
  const outfit = (o) => { const r = make(o), q = {}; for (const k of ['hat', 'hatc', 'top', 'topc', 'trim', 'bottom', 'botc', 'shoe', ...('glasses' in o ? ['glasses'] : [])]) q[k] = r[k]; return q; };
  const SETS = [
    { g: 'Everyday', n: 'Match day', o: outfit({ top: 'jersey', topc: 10, trim: 5, bottom: 'shorts', botc: 10, shoe: 0 }) }, { g: 'Everyday', n: 'Morning class', o: outfit({ top: 'shirt', topc: 13, trim: 15, bottom: 'jeans', botc: 10, shoe: 14 }) },
    { g: 'Everyday', n: 'Late lab', o: outfit({ top: 'hoodie', topc: 1, trim: 8, bottom: 'cargo', botc: 2, shoe: 0 }) }, { g: 'Everyday', n: 'Winter walk', o: outfit({ top: 'sweater', topc: 7, trim: 15, bottom: 'jeans', botc: 1, shoe: 14, hat: 'beanie', hatc: 3 }) },
    { g: 'Everyday', n: 'Fest night', o: outfit({ top: 'kurta', topc: 13, trim: 5, bottom: 'leggings', botc: 0, shoe: 14 }) }, { g: 'Everyday', n: 'Team jacket', o: outfit({ top: 'varsity', topc: 13, trim: 0, bottom: 'track', botc: 1, shoe: 0 }) },
    { g: 'Christmas', n: 'Santa', o: outfit({ top: 'santa', topc: 3, trim: 0, bottom: 'santa', shoe: 1, hat: 'santa' }) }, { g: 'Christmas', n: 'Workshop elf', o: outfit({ top: 'elf', topc: 6, trim: 3, bottom: 'candy', botc: 3, shoe: 6, hat: 'elf' }) },
    { g: 'Christmas', n: 'Reindeer', o: outfit({ top: 'reindeer', topc: 14, trim: 0, bottom: 'track', botc: 14, shoe: 1, hat: 'antlers' }) }, { g: 'Christmas', n: 'Snowflake', o: outfit({ top: 'fairisle', topc: 10, trim: 0, bottom: 'jeans', botc: 1, shoe: 0, hat: 'beanie', hatc: 10 }) },
    { g: 'Doomsday', n: 'Iron regent', o: outfit({ top: 'regent', topc: 7, trim: 5, bottom: 'greaves', shoe: 2, hat: 'mask' }) }, { g: 'Doomsday', n: 'Ash runner', o: outfit({ top: 'ash', topc: 2, trim: 4, bottom: 'cargo', botc: 1, shoe: 1, hat: 'filter', glasses: 'goggles' }) },
    { g: 'Dune', n: 'Deep desert', o: outfit({ top: 'sandsuit', topc: 1, trim: 14, bottom: 'wraps', shoe: 1, hat: 'sand' }) }, { g: 'Dune', n: 'Sand nomad', o: outfit({ top: 'nomad', topc: 15, trim: 14, bottom: 'wraps', shoe: 14, hat: 'scarf', hatc: 15 }) }];
  const roll = (n) => Math.floor(Math.random() * n);
  function random() { const o = { ...DEFAULT, body: roll(2), skin: roll(SKINS.length), hairc: roll(4), glasses: Math.random() < 0.3 ? 1 + roll(2) : 0, n1: roll(10), n2: roll(10), ...SETS[roll(6)].o }; o.style = o.body ? 5 + roll(5) : roll(5); o.beard = o.body ? 0 : Math.random() < 0.4 ? 1 + roll(3) : 0; if (![1, 6].includes(o.top)) o.topc = roll(CLOTH.length); return o; }

  /** Everyday clothes for a student of the campus, from a seeded r(). */
  function dressUp(r, woman) {
    const n = (k) => Math.floor(r() * k), id = (l, k) => idx(l, k), o = { ...DEFAULT, body: woman ? 1 : 0, skin: 1 + n(5), hairc: n(3), glasses: r() < 0.3 ? 1 + n(2) : 0, beard: !woman && r() < 0.35 ? 1 + n(3) : 0, style: woman ? 5 + n(5) : n(5), n1: n(10), n2: n(10) };
    o.top = id(TOPS, ['jersey', 'tee', 'shirt', 'sweater', 'sweatshirt', 'hoodie', 'varsity', 'denim', 'kurta', 'fairisle', 'reindeer'][n(11)]); o.topc = n(CLOTH.length); o.trim = n(CLOTH.length); o.bottom = id(BOTTOMS, ['track', 'jeans', 'jeans', 'cargo'][n(4)]); o.botc = [1, 2, 10, 14, 7][n(5)]; o.shoe = [0, 1, 14, 3, 10][n(5)];
    if (r() < 0.24) { o.hat = id(HATS, ['cap', 'beanie', 'santa'][n(3)]); o.hatc = n(CLOTH.length); } return o;
  }

  /* ---------- colours ---------- */
  const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }, hex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const shade = (h, k) => hex(rgb(h).map((v) => v * k)), mix = (a, b, t) => { const p = rgb(a), q = rgb(b); return hex(p.map((v, i) => v + (q[i] - v) * t)); };
  const lum = (h) => { const c = rgb(h); return (c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11) / 255; };
  const FIXED = { denim: ['#4c6f9d', '#d9b46a'], santa: ['#b51d25', '#f4f1ea'], elf: ['#2d7a3a', '#c4262e'], regent: ['#2b2f3b', '#b8452a'], ash: ['#4b463f', '#d3641e'], sandsuit: ['#39332c', '#8a6a48'], nomad: ['#cfb185', '#8b6238'] };
  const looks = new Map();
  /** Everything a renderer needs to know, from a code or an outfit object. Colours are sRGB hex strings. */
  function look(v) {
    const o = typeof v === 'string' || !v ? decode(v) : make(v), code = encode(o); let R = looks.get(code); if (R) return R;
    const top = TOPS[o.top], bot = BOTTOMS[o.bottom], hat = HATS[o.hat], skin = SKINS[o.skin], fx = FIXED[top.id], shirt = fx ? fx[0] : CLOTH[o.topc], trim = fx ? fx[1] : CLOTH[o.trim];
    const pants = bot.id === 'santa' ? '#a81a22' : bot.id === 'greaves' ? '#5f676e' : bot.id === 'wraps' ? '#6d5a42' : bot.id === 'jeans' ? mix(CLOTH[o.botc], '#46618c', 0.55) : CLOTH[o.botc];
    const num = String(o.n1 * 10 + o.n2), shoe = CLOTH[o.shoe];
    R = Object.freeze({ code, o, female: o.body === 1, skin, skin2: shade(skin, 0.84), hair: HAIRS[o.hairc], style: STYLES[o.style].id, iris: '#2c1c15', lip: mix(shade(skin, 0.72), '#a5484a', 0.3), glasses: GLASSES[o.glasses].id, beard: BEARDS[o.beard].id,
      hat: hat.id, hatc: CLOTH[o.hatc], hatFull: !!hat.full, face: !hat.face, top: top.id, shirt, trim, ink: lum(shirt) > 0.55 && lum(trim) > 0.55 ? '#1d1f24' : lum(shirt) < 0.3 && lum(trim) < 0.3 ? '#f2efe8' : trim, long: !!top.l, skirt: !!top.skirt || bot.id === 'skirt',
      glove: { regent: '#767e85', ash: '#2a2826', sandsuit: '#2b2722', santa: '#23262b' }[top.id] || null, bottom: bot.id, bare: !!bot.s, pants, pants2: shade(pants, 0.8), shoe, sole: lum(shoe) > 0.6 ? '#c9c5bc' : '#e9e6de', sock: bot.id === 'candy' ? '#f4f1ea' : '#eceae4', num });
    looks.set(code, R); if (looks.size > 400) looks.delete(looks.keys().next().value); return R;
  }

  /* ---------- cloth, painted in blocks: the same picture on every renderer's boxes ---------- */

  const FONT = ['111101101101111', '010110010010111', '111001111100111', '111001111001111', '101101111001001', '111100111001111', '111100111101111', '111001010010010', '111101111101111', '111101111001111'];
  const GRID = { front: [16, 20], back: [16, 20], side: [8, 20], upper: [8, 10], fore: [8, 10], hip: [16, 6], thigh: [8, 12], shin: [8, 12] };
  const noise = (i, j, k) => { const s = Math.sin(i * 12.99 + j * 78.23 + k * 37.7) * 43758.5; return s - Math.floor(s); };
  /** Paints one side of a body part into (x,y,w,h). part: front back side upper fore hip thigh shin. Top edge of the picture is the upper end of the part. */
  function paint(ctx, part, x, y, w, h, v) {
    const R = v && v.shirt ? v : look(v), [W, H] = GRID[part], T = R.top, leg = part === 'thigh' || part === 'shin' || part === 'hip', arm = part === 'upper' || part === 'fore', body = !leg && !arm;
    const px = (i, j, a, b, c) => { const x0 = Math.round(x + i / W * w), y0 = Math.round(y + j / H * h); ctx.fillStyle = c; ctx.fillRect(x0, y0, Math.round(x + (i + a) / W * w) - x0, Math.round(y + (j + b) / H * h) - y0); };
    const grain = (c, k, amt = 0.07) => { for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) px(i, j, 1, 1, shade(c, 1 - amt / 2 + noise(i, j, k) * amt)); };
    const digits = (s, i0, j0, z, c) => [...s].forEach((d, k) => { const m = FONT[+d]; for (let q = 0; q < 15; q++) if (m[q] === '1') px(i0 + k * 4 * z + (q % 3) * z, j0 + Math.floor(q / 3) * z, z, z, c); });
    const S = R.shirt, D = shade(S, 0.78), L = mix(S, '#ffffff', 0.16), I = R.trim, F = part === 'front', B = part === 'back', M = Math.floor(W / 2);
    if (leg) {
      const P = R.pants, d = R.pants2, id = R.bottom;
      if (part === 'shin' && R.bare) { grain(R.skin, 5, 0.04); px(0, 8, W, 4, R.sock); px(0, 9, W, 1, I); return; }
      grain(P, 6, id === 'jeans' ? 0.13 : 0.06);
      if (part === 'hip') { px(0, 0, W, 1, id === 'jeans' || id === 'cargo' ? '#4a3220' : d); if (id === 'jeans' || id === 'cargo') px(M - 1, 0, 2, 1, '#c9b27a'); }
      if (id === 'shorts') { if (part === 'thigh') { px(W - 2, 0, 1, H, I); px(0, H - 2, W, 1, d); } } else if (id === 'track') { px(W - 2, 0, 1, H, R.trim); if (part === 'shin') px(0, H - 2, W, 2, d); }
      else if (id === 'jeans') { px(0, 0, 1, H, shade(P, 0.72)); if (part === 'thigh') { for (let j = 3; j < 9; j++) px(3, j, 2, 1, mix(P, '#ffffff', 0.12)); } else px(0, H - 2, W, 2, mix(P, '#ffffff', 0.22)); }
      else if (id === 'cargo') { if (part === 'thigh') { px(4, 5, 4, 5, d); px(4, 5, 4, 1, shade(P, 0.62)); } else px(0, H - 2, W, 2, d); } else if (id === 'skirt') { if (part !== 'hip') grain('#24262c', 7, 0.05); }
      else if (id === 'santa') { px(0, 0, W, part === 'hip' ? 1 : 0, '#1c1d20'); if (part === 'shin') { px(0, 7, W, 2, '#f4f1ea'); px(0, 9, W, 3, '#1c1d20'); } } else if (id === 'candy') { if (part !== 'hip') for (let j = 0; j < H; j += 4) px(0, j, W, 2, '#f4f1ea'); }
      else if (id === 'greaves') { for (let j = 0; j < H; j += 3) px(0, j, W, 1, '#3d4348'); if (part === 'shin') { px(2, 0, 4, 3, '#8d959b'); px(3, 3, 2, 8, '#7d858c'); } } else if (id === 'wraps') { for (let j = 0; j < H; j += 2) px(j % 4 ? 0 : 1, j, W - 1, 1, j % 4 ? '#8a7454' : '#574632'); }
      return;
    }
    if (part === 'fore' && !R.long) { grain(R.skin, 4, 0.04); return; }
    if (part === 'upper' && !R.long) { grain(S, 3); for (let j = 7; j < 10; j++) for (let i = 0; i < W; i++) px(i, j, 1, 1, R.skin); px(0, 6, W, 1, I); if (T === 'jersey') px(3, 0, 2, 6, I); return; }
    grain(S, 2, ['sweater', 'fairisle', 'reindeer'].includes(T) ? 0.12 : 0.06);
    const rib = (c = D) => { if (body) { px(0, H - 2, W, 2, c); for (let i = 0; i < W; i += 2) px(i, H - 2, 1, 2, shade(c, 0.86)); } if (part === 'fore') { px(0, H - 2, W, 2, c); for (let i = 0; i < W; i += 2) px(i, H - 2, 1, 2, shade(c, 0.86)); } if (F || B) px(M - 3, 0, 6, 1, c); };
    const buttons = (c, a = 2, step = 3) => { if (F) for (let j = a; j < H - 2; j += step) px(M, j, 1, 1, c); };
    if (T === 'jersey') { if (body) { px(0, H - 1, W, 1, I); if (part === 'side') px(3, 0, 2, H, I); if (F || B) { px(M - 3, 0, 6, 1, I); if (F) { px(M - 2, 1, 4, 1, I); px(M - 1, 2, 2, 1, I); } const s = R.num, z = F ? 1 : 2, w2 = (s.length * 4 - 1) * z; digits(s, Math.round((W - w2) / 2), F ? 6 : 5, z, R.ink); } } }
    else if (T === 'tee') { if (F || B) px(M - 3, 0, 6, 1, D); if (F) { px(3, 6, 10, 1, I); px(3, 8, 10, 1, I); } }
    else if (T === 'shirt') { for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = i % 4 === 1, b = j % 4 === 1; if (a || b) px(i, j, 1, 1, a && b ? I : mix(S, I, 0.45)); } if (F) { px(M, 0, 1, H, D); px(M - 3, 0, 2, 2, L); px(M + 2, 0, 2, 2, L); buttons('#f2efe8'); px(10, 6, 4, 4, mix(S, I, 0.25)); px(10, 6, 4, 1, D); } if (part === 'fore') px(0, H - 2, W, 2, D); }
    else if (T === 'sweater') { for (let i = 1; i < W; i += 5) for (let j = 0; j < H - 2; j++) { px(i + (j % 4 < 2 ? 0 : 1), j, 1, 1, L); px(i + (j % 4 < 2 ? 2 : 1), j, 1, 1, D); } rib(I); }
    else if (T === 'sweatshirt') { rib(); if (F) { px(3, 6, 10, 5, mix(S, I, 0.15)); digits('26', 5, 6, 1, I); } if (F || B) px(M - 1, 1, 2, 1, D); }
    else if (T === 'hoodie') { rib(); if (F) { px(3, 12, 10, 5, D); px(4, 12, 8, 1, shade(S, 0.62)); px(M - 2, 1, 1, 5, I); px(M + 1, 1, 1, 4, I); } }
    else if (T === 'varsity') { if (arm) { grain(I, 9, 0.05); if (part === 'fore') { px(0, 8, W, 2, S); px(0, 9, W, 1, I); } return; } px(0, H - 2, W, 2, I); px(0, H - 1, W, 1, S); if (F) { px(M, 0, 1, H, D); px(M - 3, 0, 6, 1, I); buttons(I, 3, 4); digits('9', 3, 5, 1, I); } if (B) { px(M - 3, 0, 6, 1, I); digits(R.num, Math.round((W - (R.num.length * 4 - 1) * 2) / 2), 5, 2, I); } }
    else if (T === 'denim') { for (let j = 0; j < H; j += 5) px(0, j, W, 1, shade(S, 0.8)); if (F) { px(M, 0, 1, H, shade(S, 0.62)); px(M - 3, 0, 2, 2, L); px(M + 2, 0, 2, 2, L); for (const i of [2, 10]) { px(i, 6, 4, 1, shade(S, 0.62)); px(i, 7, 4, 4, L); px(i + 2, 7, 1, 1, I); } buttons(I, 2, 3); } if (part === 'fore') px(0, H - 2, W, 2, L); }
    else if (T === 'kurta') { if (F) { px(M - 1, 0, 3, 11, D); px(M - 2, 0, 1, 11, I); px(M + 2, 0, 1, 11, I); buttons(I, 1, 3); } if (F || B) px(M - 3, 0, 6, 1, I); if (part === 'fore') { px(0, 8, W, 1, I); px(0, 9, W, 1, D); } if (body) for (let i = 1; i < W; i += 4) px(i, 14, 1, 1, mix(S, I, 0.6)); }
    else if (T === 'fairisle') { const row = (j, s, c) => { for (let i = 0; i < W; i++) if (s[i % s.length] === '#') px(i, j, 1, 1, c); }; if (body) { row(3, '#.', I); row(5, '..#...', I); row(6, '#.#.#.', I); row(7, '..#...', I); row(9, '#.', '#b3202c'); row(11, '#...', I); row(12, '.#.#', I); row(13, '#...', I); row(15, '#.', '#b3202c'); } else { row(3, '#.', I); row(5, '#...', I); row(6, '.#.#', I); row(7, '#...', I); } rib(I); }
    else if (T === 'reindeer') { const row = (j, s, c) => { for (let i = 0; i < W; i++) if (s[i % s.length] === '#') px(i, j, 1, 1, c); }; if (body) { row(2, '#.', I); row(16, '#.', I); } if (F) { const art = ['.#..#..#..#.', '.##.#..#.##.', '..###..###..', '....####....', '...######...', '...#e##e#...', '...######...', '....#rr#....', '....####....']; art.forEach((s, j) => [...s].forEach((c, i) => { if (c !== '.') px(i + 2, j + 5, 1, 1, c === '#' ? I : c === 'r' ? '#d4202c' : '#1b1512'); })); } else if (body) { row(8, '#...', I); row(9, '.#.#', I); row(10, '#...', I); } else row(4, '#.', I); rib('#b3202c'); }
    else if (T === 'santa') { if (F) { px(M - 1, 0, 3, H, I); px(M, 0, 1, H, shade(I, 0.92)); } if (F || B) px(M - 4, 0, 8, 2, I); if (body) { px(0, 14, W, 3, '#1c1d20'); if (F) { px(M - 2, 14, 4, 3, '#d9ad3c'); px(M - 1, 15, 2, 1, '#1c1d20'); } } if (part === 'fore') px(0, 7, W, 3, I); }
    else if (T === 'elf') { if (F || B) for (let i = 0; i < W; i++) px(i, 0, 1, 2 + (i % 4 === 1 || i % 4 === 2 ? 2 : 0), I); if (F) buttons('#d9ad3c', 5, 3); if (body) { px(0, 14, W, 2, '#3a2415'); if (F) px(M - 1, 14, 3, 2, '#d9ad3c'); } if (part === 'fore') { px(0, 8, W, 2, I); } }
    else if (T === 'regent') { const st = '#8b939a', dk = '#50575d'; if (arm) { grain(st, 8, 0.1); for (let j = 0; j < H; j += 3) px(0, j, W, 1, dk); px(0, 1, 1, 1, '#c9d0d5'); return; } if (F) { px(4, 0, 8, 12, st); px(4, 5, 8, 1, dk); px(4, 9, 8, 1, dk); px(M, 1, 1, 11, dk); px(3, 1, 2, 2, I); px(11, 1, 2, 2, I); } px(0, 13, W, 2, '#3a2617'); if (F) px(M - 2, 13, 4, 2, I); }
    else if (T === 'ash') { for (let k = 0; k < 9; k++) px(Math.floor(noise(k, 1, 3) * W), Math.floor(noise(k, 2, 3) * H), 2, 1, D); if (F) { px(M, 0, 1, H, '#24211e'); for (let q = 0; q < 14; q++) px(Math.min(W - 2, 1 + q), q, 2, 1, '#2a2521'); px(2, 11, 4, 4, '#393530'); px(2, 11, 4, 1, I); } if (body) px(0, 15, W, 2, '#2a2521'); if (part === 'upper') px(0, 4, W, 1, I); if (part === 'fore') for (let j = 4; j < 10; j += 2) px(0, j, W, 1, '#8b8377'); }
    else if (T === 'sandsuit') { for (let j = 1; j < H; j += 3) px(0, j, W, 1, shade(S, 0.7)); if (F) { px(3, 2, 4, 5, '#514739'); px(9, 2, 4, 5, '#514739'); px(M - 1, 0, 2, H, I); px(4, 9, 8, 4, '#4a4032'); px(5, 10, 6, 1, I); px(2, 7, 1, 8, '#a98a5e'); px(13, 5, 1, 9, '#a98a5e'); } if (B) { px(4, 3, 8, 9, '#514739'); px(6, 4, 1, 7, I); px(9, 4, 1, 7, I); } if (arm) px(W - 2, 0, 1, H, '#a98a5e'); if (body) px(0, 15, W, 1, I); }
    else if (T === 'nomad') { for (let j = 0; j < H; j++) if (j % 3 === 0) for (let i = 0; i < W; i += 2) px((i + j) % W, j, 1, 1, shade(S, 0.9)); if (F) { for (let j = 0; j < 14; j++) px(Math.max(0, M + 3 - Math.floor(j * 0.7)), j, 3, 1, mix(S, I, 0.45)); } if (body) { px(0, 13, W, 2, I); px(0, 14, W, 1, shade(I, 0.8)); } if (part === 'fore') px(0, 8, W, 2, I); }
  }

  /* ---------- hair, glasses, hats, hoods, capes: plain boxes hung on the head and the torso ---------- */
  /** Boxes {on, b:[x0,y0,z0,x1,y1,z1], c}. Head units: the head is x and z -0.5..0.5, y 0 (chin) .. 1 (crown). Torso units: x and z -0.5..0.5, y 0 (hip) .. 1 (neck).
   *  'hip' boxes use torso units below 0 and hang down over the thighs. The person looks towards -z. helmet: leave out hats and tall hair. */
  function gear(v, { helmet = false, cape = true } = {}) {
    const R = v && v.shirt ? v : look(v), out = [], add = (on, a, b, c, d, e, f, col) => out.push({ on, b: [Math.min(a, d), Math.min(b, e), Math.min(c, f), Math.max(a, d), Math.max(b, e), Math.max(c, f)], c: col });
    const h = (...a) => add('head', ...a), t = (...a) => add('torso', ...a), p = (...a) => add('hip', ...a), H = R.hair, H2 = shade(H, 1.25), H3 = shade(H, 0.8), hat = helmet ? 'none' : R.hat, C = R.hatc, C2 = shade(C, 0.78), covered = helmet || !['none', 'antlers', 'band'].includes(hat), st = R.style;
    if (!(R.hatFull && !helmet)) { // hair
      const lo = { buzz: 0.62, short: 0.5, fringe: 0.48, curly: 0.42, quiff: 0.55, bob: 0.1, long: -0.35, tail: 0.45, bun: 0.45, braids: 0.4 }[st], g = st === 'buzz' ? 0.012 : 0.045;
      if (!covered) h(-0.5 - g, 0.94, -0.5 - g, 0.5 + g, 1 + (st === 'buzz' ? 0.012 : 0.08), 0.5 + g, H); h(-0.5 - g, lo, 0.18, 0.5 + g, covered ? 0.72 : 0.97, 0.5 + g + 0.02, H);
      for (const s of [-1, 1]) { h(s * 0.485, Math.max(lo, 0.36), -0.12, s * (0.5 + g), covered ? 0.72 : 0.97, 0.2, H); if (!covered) h(s * 0.485, 0.72, -0.5 - g, s * (0.5 + g), 0.97, -0.1, H3); }
      if (!covered) {
        if (st === 'fringe') { h(-0.52, 0.78, -0.56, 0.52, 1.02, -0.48, H); h(-0.4, 0.7, -0.56, -0.12, 0.8, -0.49, H2); h(0.08, 0.72, -0.56, 0.34, 0.8, -0.49, H3); } else if (st === 'short') h(-0.52, 0.86, -0.55, 0.52, 1.02, -0.48, H);
        else if (st === 'curly') for (let i = 0; i < 26; i++) { const a = noise(i, 1, 1) - 0.5, b = noise(i, 2, 1) - 0.5, q = i % 3; if (q) h(a - 0.1, 1.02, b - 0.1, a + 0.12, 1.14 + noise(i, 3, 1) * 0.08, b + 0.12, q === 1 ? H : H2); else h(a - 0.1, 0.8 + noise(i, 3, 1) * 0.14, -0.6, a + 0.1, 1.05, -0.48, H3); }
        else if (st === 'quiff') { h(-0.44, 1, -0.56, 0.46, 1.24, -0.12, H); h(-0.4, 1.16, -0.6, 0.36, 1.3, -0.3, H2); h(-0.5, 0.86, -0.55, 0.5, 1.02, -0.47, H); } else if (st !== 'buzz') { h(-0.52, 0.84, -0.55, 0.06, 1.03, -0.48, H); h(0.1, 0.76, -0.55, 0.52, 1.03, -0.48, H3); }
      }
      if (st === 'bob' || st === 'long') for (const s of [-1, 1]) h(s * 0.47, lo, -0.34, s * 0.57, 0.8, 0.52, H); if (st === 'long') h(-0.5, -0.5, 0.42, 0.5, 0.3, 0.6, H3);
      if (st === 'tail') { h(-0.12, 0.72, 0.5, 0.12, 0.92, 0.66, '#b3202c'); h(-0.15, 0.02, 0.6, 0.15, 0.84, 0.82, H); h(-0.09, -0.22, 0.62, 0.09, 0.06, 0.76, H3); } if (st === 'bun' && !covered) h(-0.24, 1.04, 0.06, 0.24, 1.36, 0.5, H2); if (st === 'bun' && covered) h(-0.2, 0.4, 0.52, 0.2, 0.72, 0.76, H2);
      if (st === 'braids') for (const s of [-1, 1]) for (let i = 0; i < 6; i++) h(s * (0.42 + (i % 2) * 0.03), 0.42 - i * 0.17, 0.1, s * (0.6 + (i % 2) * 0.03), 0.57 - i * 0.17, 0.3, i === 5 ? '#e9b43a' : i % 2 ? H : H2);
    }
    if (R.face) { // beard and glasses
      const k = mix(R.skin, H, 0.4); if (R.beard === 'stubble') { h(-0.47, 0.0, -0.512, 0.47, 0.13, -0.49, k); } if (R.beard === 'moustache') h(-0.2, 0.25, -0.55, 0.2, 0.32, -0.49, H);
      if (R.beard === 'beard') { h(-0.5, -0.09, -0.55, 0.5, 0.12, -0.3, H); for (const s of [-1, 1]) { h(s * 0.3, 0.1, -0.545, s * 0.515, 0.34, -0.46, H); h(s * 0.49, 0.0, -0.5, s * 0.53, 0.5, -0.12, H3); } h(-0.22, 0.27, -0.545, 0.22, 0.33, -0.49, H); }
      if (R.glasses !== 'none') { const G = R.glasses, fr = G === 'round' ? '#b08b3e' : G === 'goggles' ? '#2a2826' : '#17181b', gl = G === 'sun' ? '#0e1013' : G === 'goggles' ? '#c98a35' : '', z = G === 'goggles' ? -0.64 : -0.57, y0 = G === 'round' ? 0.41 : 0.4, y1 = 0.66;
        for (const s of [-1, 1]) { const a = s * 0.08, b = s * 0.42, th = G === 'goggles' ? 0.07 : 0.045; h(a, y1 - th, z, b, y1, z + 0.05, fr); h(a, y0, z, b, y0 + th, z + 0.05, fr); h(a, y0, z, a + s * th, y1, z + 0.05, fr); h(b - s * th, y0, z, b, y1, z + 0.05, fr); if (gl) h(a, y0, z + 0.02, b, y1, z + 0.06, gl); h(s * 0.44, 0.55, z + 0.03, s * 0.535, 0.61, G === 'goggles' ? 0.5 : 0.1, fr); } h(-0.09, 0.55, z, 0.09, 0.6, z + 0.04, fr); if (G === 'goggles') h(-0.53, 0.53, 0.48, 0.53, 0.63, 0.57, fr); }
    }
    const brim = (y, d, c) => h(-0.42, y, -0.5 - d, 0.42, y + 0.06, -0.48, c), dome = (y0, y1, c, g = 0.07) => { h(-0.5 - g, y0, -0.5 - g, 0.5 + g, y1, 0.5 + g, c); };
    if (hat === 'cap') { dome(0.76, 1.1, C); h(-0.4, 1.1, -0.4, 0.4, 1.17, 0.4, C); brim(0.76, 0.46, C2); h(-0.05, 1.17, -0.05, 0.05, 1.2, 0.05, C2); h(-0.14, 0.86, -0.59, 0.14, 1.04, -0.56, R.trim); }
    else if (hat === 'beanie') { dome(0.7, 0.9, C2, 0.09); dome(0.9, 1.14, C, 0.06); h(-0.4, 1.14, -0.4, 0.4, 1.24, 0.4, C); for (let i = -4; i < 5; i += 2) h(i * 0.125 - 0.03, 0.7, -0.605, i * 0.125 + 0.03, 0.9, -0.59, C); h(-0.14, 1.24, -0.14, 0.14, 1.48, 0.14, '#f2efe8'); }
    else if (hat === 'band') dome(0.72, 0.86, C, 0.065);
    else if (hat === 'turban') { for (let i = 0; i < 5; i++) h(-0.56 - (i === 1 || i === 2 ? 0.06 : 0), 0.7 + i * 0.12, -0.58 + i * 0.05, 0.56 + (i === 1 || i === 2 ? 0.06 : 0), 0.82 + i * 0.12, 0.6, i % 2 ? C2 : C); h(-0.36, 1.3, -0.3, 0.36, 1.38, 0.4, C); h(-0.1, 0.72, -0.63, 0.1, 1.16, -0.52, shade(C, 1.15)); }
    else if (hat === 'scarf') { h(-0.57, 0.84, -0.57, 0.57, 1.1, 0.58, C); h(-0.57, -0.2, 0.3, 0.57, 0.86, 0.62, C2); for (const s of [-1, 1]) h(s * 0.46, -0.2, -0.57, s * 0.59, 0.86, 0.4, C); h(-0.57, -0.26, -0.57, 0.57, -0.04, 0.4, C); t(-0.46, 0.9, -0.62, 0.46, 1.04, 0.62, C2); }
    else if (hat === 'santa') { dome(0.7, 0.9, '#f7f4ee', 0.1); dome(0.9, 1.12, '#b51d25', 0.04); h(-0.4, 1.12, -0.36, 0.44, 1.3, 0.46, '#b51d25'); h(-0.12, 1.3, -0.16, 0.5, 1.46, 0.44, '#a31820'); h(0.26, 1.2, 0.1, 0.68, 1.4, 0.4, '#a31820'); h(0.56, 0.92, 0.1, 0.72, 1.24, 0.34, '#a31820'); h(0.53, 0.72, 0.08, 0.77, 0.95, 0.36, '#ffffff'); }
    else if (hat === 'elf') { dome(0.72, 0.86, '#c4262e', 0.08); h(-0.52, 0.86, -0.52, 0.52, 1.1, 0.52, '#2d7a3a'); h(-0.38, 1.1, -0.34, 0.38, 1.32, 0.44, '#2d7a3a'); h(-0.22, 1.32, -0.14, 0.22, 1.54, 0.44, '#348a43'); h(-0.1, 1.5, 0.2, 0.1, 1.64, 0.62, '#348a43'); h(-0.09, 1.38, 0.58, 0.09, 1.56, 0.76, '#e6b93c'); for (const s of [-1, 1]) h(s * 0.5, 0.4, -0.06, s * 0.74, 0.6, 0.06, R.skin); }
    else if (hat === 'antlers') { h(-0.53, 0.98, -0.08, 0.53, 1.13, 0.04, '#7a1f22'); for (const s of [-1, 1]) { h(s * 0.24, 1.1, -0.06, s * 0.34, 1.62, 0.04, '#8b5e34'); h(s * 0.3, 1.34, -0.06, s * 0.6, 1.44, 0.04, '#8b5e34'); h(s * 0.52, 1.42, -0.06, s * 0.62, 1.74, 0.04, '#9c6d40'); h(s * 0.12, 1.5, -0.06, s * 0.28, 1.6, 0.04, '#9c6d40'); h(s * 0.44, 0.86, -0.02, s * 0.72, 1.02, 0.08, '#8b5e34'); } h(-0.09, 0.32, -0.67, 0.09, 0.48, -0.5, '#d4202c'); }
    else if (hat === 'mask') { const m = '#8e969c', d = '#4d5459', g = '#2b2f3b', g2 = '#1d202a'; h(-0.46, -0.02, -0.58, 0.46, 0.92, -0.5, m); h(-0.4, 0.5, -0.6, -0.08, 0.62, -0.57, '#0d0f10'); h(0.08, 0.5, -0.6, 0.4, 0.62, -0.57, '#0d0f10'); h(-0.42, 0.63, -0.61, 0.42, 0.7, -0.57, d); h(-0.07, 0.3, -0.64, 0.07, 0.62, -0.57, '#a7aeb3'); for (let i = -2; i < 3; i++) h(i * 0.11 - 0.035, 0.1, -0.6, i * 0.11 + 0.035, 0.24, -0.575, d); for (const s of [-1, 1]) for (const y of [0.1, 0.8]) h(s * 0.36, y, -0.605, s * 0.42, y + 0.06, -0.575, d);
      h(-0.62, 0.92, -0.62, 0.62, 1.14, 0.66, g); for (const s of [-1, 1]) h(s * 0.5, -0.12, -0.56, s * 0.64, 0.94, 0.62, g); h(-0.6, -0.12, 0.48, 0.6, 0.94, 0.68, g2); h(-0.4, 1.14, -0.36, 0.4, 1.22, 0.56, g2); }
    else if (hat === 'filter') { const g = '#4b463f', g2 = '#37332e'; h(-0.6, 0.9, -0.56, 0.6, 1.1, 0.62, g); for (const s of [-1, 1]) { h(s * 0.49, -0.12, -0.42, s * 0.61, 0.92, 0.58, g); h(s * 0.18, 0.02, -0.72, s * 0.4, 0.24, -0.54, '#24211e'); h(s * 0.22, 0.06, -0.75, s * 0.36, 0.2, -0.71, '#d3641e'); } h(-0.57, -0.12, 0.46, 0.57, 0.92, 0.64, g2); h(-0.46, -0.04, -0.6, 0.46, 0.34, -0.49, '#2f2c29'); h(-0.12, 0.08, -0.66, 0.12, 0.28, -0.58, '#5d574f'); }
    else if (hat === 'sand') { const g = '#b3946a', g2 = '#927550'; h(-0.6, 0.86, -0.58, 0.6, 1.1, 0.62, g); for (const s of [-1, 1]) h(s * 0.48, -0.16, -0.5, s * 0.62, 0.88, 0.58, g); h(-0.58, -0.16, 0.46, 0.58, 0.88, 0.66, g2); h(-0.49, -0.06, -0.57, 0.49, 0.26, -0.47, g2); h(-0.18, 0.26, -0.6, -0.12, 0.44, -0.5, '#2b2722'); h(-0.18, 0.4, -0.6, 0.18, 0.45, -0.5, '#2b2722'); }
    // clothes that stand off the body
    const T = R.top; if (T === 'hoodie') { t(-0.44, 0.9, 0.2, 0.44, 1.12, 0.86, R.shirt); t(-0.34, 0.98, 0.3, 0.34, 1.13, 0.7, shade(R.shirt, 0.6)); } if (T === 'shirt' || T === 'denim') for (const s of [-1, 1]) t(s * 0.05, 0.96, -0.6, s * 0.36, 1.06, 0.5, shade(R.shirt, 1.1));
    if (T === 'santa') { t(-0.46, 0.94, -0.62, 0.46, 1.06, 0.62, '#f7f4ee'); p(-0.54, -0.3, -0.58, 0.54, 0.02, 0.58, R.shirt); p(-0.56, -0.38, -0.62, 0.56, -0.3, 0.62, '#f7f4ee'); }
    if (T === 'elf') for (let i = -2; i < 3; i++) for (const z of [-1, 1]) p(i * 0.21 - 0.1, i % 2 ? -0.2 : -0.28, z * 0.5, i * 0.21 + 0.1, 0.02, z * 0.58, i % 2 ? shade(R.shirt, 0.85) : R.shirt);
    if (T === 'kurta') { for (const z of [-1, 1]) { p(-0.52, -0.5, z * 0.46, 0.52, 0.02, z * 0.56, R.shirt); p(-0.52, -0.55, z * 0.46, 0.52, -0.5, z * 0.565, R.trim); } }
    if (T === 'regent') { for (const s of [-1, 1]) { t(s * 0.38, 0.84, -0.6, s * 0.74, 1.04, 0.6, '#8b939a'); t(s * 0.4, 0.8, -0.62, s * 0.78, 0.86, 0.62, '#50575d'); } p(-0.54, -0.42, -0.56, 0.54, 0.02, 0.56, R.shirt); p(-0.55, -0.47, -0.58, 0.55, -0.42, 0.58, '#b8452a'); if (cape) { t(-0.62, 0.0, 0.56, 0.62, 1.02, 0.72, '#2b2f3b'); p(-0.7, -0.95, 0.58, 0.7, 0.04, 0.78, '#1d202a'); } }
    if (T === 'ash') { t(-0.5, 0.92, -0.64, 0.5, 1.08, 0.64, '#6b5f4e'); p(-0.54, -0.6, -0.1, 0.54, 0.02, 0.58, R.shirt); for (const s of [-1, 1]) p(s * 0.2, -0.55, -0.56, s * 0.54, 0.02, -0.08, shade(R.shirt, 0.88)); t(-0.3, 0.22, 0.52, 0.3, 0.8, 0.92, '#5d4a33'); t(-0.34, 0.74, 0.5, 0.34, 0.86, 0.96, '#3b3024'); }
    if (T === 'sandsuit') { t(-0.44, 0.92, -0.6, 0.44, 1.05, 0.62, '#b3946a'); if (cape) { t(-0.56, 0.1, 0.56, 0.56, 1.02, 0.68, '#b3946a'); p(-0.6, -0.7, 0.58, 0.6, 0.12, 0.7, '#a08259'); } } if (T === 'nomad') { p(-0.56, -0.85, -0.6, 0.56, 0.02, 0.6, R.shirt); p(-0.57, -0.9, -0.62, 0.57, -0.85, 0.62, R.trim); }
    if (R.bottom === 'skirt') { p(-0.56, -0.36, -0.62, 0.56, 0.03, 0.62, R.pants); p(-0.6, -0.44, -0.68, 0.6, -0.34, 0.68, R.pants2); }
    return out;
  }

  /* ---------- the campus figure: five small meshes and one picture ---------- */
  function face(ctx, x, y, w, h, R) { // looks out of the picture, 10 x 10 blocks
    const px = (i, j, a, b, c) => { ctx.fillStyle = c; const x0 = Math.round(x + i * w / 20), y0 = Math.round(y + j * h / 20); ctx.fillRect(x0, y0, Math.round(x + (i + a) * w / 20) - x0, Math.round(y + (j + b) * h / 20) - y0); }, br = R.o.hairc > 6 ? shade(R.hair, 0.6) : shade(R.hair, 0.9);
    for (let j = 0; j < 20; j++) for (let i = 0; i < 20; i++) px(i, j, 1, 1, shade(R.skin, (j > 16 ? 0.93 : 1) - 0.02 + noise(i, j, 4) * 0.04)); for (const s of [0, 1]) { const m = (i, a) => (s ? 20 - i - a : i); px(m(3, 5), 8, 5, 3, '#f7f5f0'); px(m(s ? 4 : 5, 3), 8, 3, 3, R.iris); px(m(s ? 5 : 5, 1), 8, 1, 1, '#ffffff'); px(m(3, 5), 7, 5, 1, R.female ? '#1a1210' : R.skin2); px(m(3, 5), 5, 5, 1, br); if (R.female) px(m(2, 1), 7, 1, 2, '#1a1210'); px(m(2, 3), 12, 3, 2, mix(R.skin, '#d4695a', 0.18)); }
    px(9, 10, 2, 3, R.skin2); px(7, 15, 6, R.female ? 2 : 1, R.lip); px(8, 15, 4, 1, shade(R.lip, 0.75));
  }
  const pics = new Map(), S = 256, CELL = { front: [0, 0, 64, 80], back: [64, 0, 64, 80], side: [128, 0, 32, 80], upper: [160, 0, 32, 40], fore: [160, 40, 32, 40], hip: [192, 0, 64, 24], thigh: [192, 24, 32, 48], shin: [224, 24, 32, 48], face: [0, 88, 80, 80], white: [250, 250, 6, 6] };
  /** A person about 1.8 m tall, feet at the origin, looking to -z. material(texture) gives the material. userData: arm (right), armL, legs, legR, legL, free(). */
  function figure(THREE, code, material) {
    const R = look(code); let e = pics.get(R.code);
    if (!e) { const cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, S, S); for (const k in CELL) if (k !== 'white') k === 'face' ? face(x, ...CELL[k], R) : paint(x, k, ...CELL[k], R); const t = new THREE.CanvasTexture(cv); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; e = { t, m: material(t), n: 0 }; pics.set(R.code, e); }
    e.n++; const g = new THREE.Group(), wd = R.female ? 0.2 : 0.23, dp = R.female ? 0.115 : 0.13, col = new THREE.Color();
    const B = () => { const P = [], N = [], U = [], C = [], I = []; const quad = (a, b, c, d, n, cell, k) => { const [u, v, w, h] = CELL[cell], i = P.length / 3, e2 = 0.5; P.push(...a, ...b, ...c, ...d); for (let q = 0; q < 4; q++) { N.push(...n); C.push(...k); } U.push((u + e2) / S, 1 - (v + h - e2) / S, (u + w - e2) / S, 1 - (v + h - e2) / S, (u + w - e2) / S, 1 - (v + e2) / S, (u + e2) / S, 1 - (v + e2) / S); I.push(i, i + 1, i + 2, i, i + 2, i + 3); };
      const box = (x0, y0, z0, x1, y1, z1, o = {}) => { const c = o.c ? col.set(o.c).toArray() : [1, 1, 1], f = (k, d = 'white') => (o.c ? 'white' : o[k] || o.all || d), s = (m) => c.map((v) => v * m);
        quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], f('nz'), s(0.96)); quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], f('pz'), s(0.9)); quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], f('px'), s(0.86)); quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], f('nx'), s(0.86));
        const tc = o.c ? c : o.cap ? col.set(o.cap).toArray() : [1, 1, 1]; quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], 'white', tc); quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0], 'white', tc.map((v) => v * 0.6)); };
      const mesh = () => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); q.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); q.setIndex(I); return new THREE.Mesh(q, e.m); }; return { box, mesh }; };
    const b = B(), HD = 0.155, HY = 1.44, HH = 0.31, TY = 0.8, TH = 0.62; b.box(-wd, TY, -dp, wd, TY + TH, dp, { nz: 'front', pz: 'back', px: 'side', nx: 'side', cap: R.shirt }); b.box(-wd + 0.01, 0.68, -dp + 0.01, wd - 0.01, TY + 0.005, dp - 0.01, { all: 'hip', cap: R.pants });
    b.box(-0.07, 1.4, -0.07, 0.07, 1.46, 0.07, { c: R.skin2 }); b.box(-HD, HY, -HD, HD, HY + HH, HD, { c: R.skin }); b.box(-HD, HY, -HD - 0.002, HD, HY + HH, -HD + 0.001, { nz: 'face', cap: R.skin }); b.box(-0.022, HY + 0.1, -HD - 0.03, 0.022, HY + 0.155, -HD, { c: R.skin }); for (const s of [-1, 1]) if (!R.hatFull) b.box(s * HD - 0.012, HY + 0.1, -0.03, s * HD + 0.012, HY + 0.18, 0.03, { c: R.skin2 });
    for (const { on, b: q, c } of gear(R)) { const hd = on === 'head', sx = hd ? HD * 2 : wd * 2, sz = hd ? HD * 2 : dp * 2, sy = hd ? HH : TH, oy = hd ? HY : TY; b.box(q[0] * sx, oy + q[1] * sy, q[2] * sz, q[3] * sx, oy + q[4] * sy, q[5] * sz, { c }); }
    const trunk = b.mesh(), U = g.userData; g.add(trunk);
    const arm = (s) => { const a = B(), w = 0.056; a.box(-w, -0.3, -w - 0.006, w, 0.02, w + 0.006, { all: 'upper', cap: R.shirt }); a.box(-w + 0.004, -0.52, -w - 0.002, w - 0.004, -0.29, w + 0.002, { all: 'fore', cap: R.skin }); a.box(-w + 0.006, -0.62, -w, w - 0.006, -0.515, w, { c: R.glove || R.skin }); a.box(s * -0.05, -0.59, -w - 0.012, s * -0.02, -0.53, -w + 0.01, { c: R.glove || R.skin2 }); const m = a.mesh(); m.position.set(s * (wd + 0.06), 1.38, 0); m.rotation.order = 'YXZ'; g.add(m); return m; };
    const legs = new THREE.Group(), leg = (s) => { const a = B(), w = R.female ? 0.078 : 0.085, m0 = s * (w + 0.012), hem = R.bare ? 0.016 : 0; a.box(-w - hem, -0.38, -w - hem, w + hem, 0.02, w + hem, { all: 'thigh', cap: R.pants }); a.box(-w + 0.008, -0.66, -w + 0.006, w - 0.008, -0.37, w - 0.006, { all: 'shin', cap: R.skin }); const bt = R.bottom === 'santa' || R.top === 'regent'; a.box(-w, -0.745, -w - 0.055, w, bt ? -0.6 : -0.655, w, { c: R.shoe }); a.box(-w - 0.004, -0.76, -w - 0.06, w + 0.004, -0.735, w + 0.004, { c: R.sole }); a.box(-w * 0.5, -0.668, -w - 0.04, w * 0.5, -0.652, -w + 0.01, { c: R.sole }); const m = a.mesh(); m.position.set(m0, 0.76, 0); legs.add(m); return m; };
    U.arm = arm(1); U.armL = arm(-1); U.legR = leg(1); U.legL = leg(-1); U.legs = legs; U.code = R.code; g.add(legs);
    U.free = () => { g.traverse((o) => o.geometry && o.geometry.dispose()); if (!--e.n) { e.t.dispose(); e.m.dispose(); pics.delete(R.code); } }; return g;
  }

  globalThis.NitaWear = { SKINS, HAIRS, CLOTH, CLOTH_NAMES, TOPS, BOTTOMS, HATS, STYLES, GLASSES, BEARDS, BODIES, SETS, FIELDS, DEFAULT, encode, decode, random, dressUp, look, paint, gear, face, figure, shade, mix, valid: (s) => typeof s === 'string' && /^[0-9a-z]{16}$/.test(s), mine: () => { try { const s = localStorage.getItem('campus-wear'); return /^[0-9a-z]{16}$/.test(s || '') ? s : encode(DEFAULT); } catch { return encode(DEFAULT); } } };
})();
