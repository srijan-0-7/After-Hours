// Half-court heatmap drawing (750 x 620, hoop at the top) and the mapping from court metres onto it.
import { h, s } from './dom.js';
import { COURT, HOOPS } from '../core/config.js';

const RX = 375, RY = 65, HALF = 310, CORNER_Y = 150, AR = 330;
const ACY = CORNER_Y - Math.sqrt(AR * AR - HALF * HALF);
const CX = COURT.HW - COURT.CORNER;
const BREAK = Math.sqrt(COURT.ARC * COURT.ARC - CX * CX);
const L = '#E9E7DA';

/** Distance from the rim to the three-point line along direction (c, q): real metres and drawn units. */
function edges(c, q) {
  const a = Math.abs(c);
  let real = a > 1e-6 ? CX / a : Infinity;
  if (real * q > BREAK) real = COURT.ARC;
  let draw = a > 1e-6 ? HALF / a : Infinity;
  if (RY + draw * q > CORNER_Y) { const b = q * (RY - ACY), k = (RY - ACY) ** 2 - AR * AR; draw = -b + Math.sqrt(b * b - k); }
  return [real, draw];
}
/** World (x, z) -> drawing (px, py). Scaled along each ray from the rim so a three is always drawn outside the arc and a two inside it. */
export function courtToSvg(x, z, hoop = 0) {
  const o = HOOPS[hoop], rx = x * o.face, dz = (z - o.z) * o.face, d = Math.hypot(rx, dz);
  if (d < 1e-6) return [RX, RY];
  const c = rx / d, q = dz / d, [r, w] = edges(c, q), k = w / r;
  return [Math.max(18, Math.min(732, RX + c * d * k)), Math.max(18, Math.min(602, RY + q * d * k))];
}
export function svgToCourt(px, py) {
  const dx = px - RX, dy = py - RY, d = Math.hypot(dx, dy) || 1e-6, [r, w] = edges(dx / d, dy / d), m = r / w;
  return [dx * m, HOOPS[0].z + dy * m];
}

const BADGES = [['cornerL', 65, 86], ['cornerR', 685, 86], ['wingL', 135, 356], ['top', 375, 436], ['wingR', 615, 356], ['paint', 375, 181]];
export const rate = r => r && r.att ? r.made / r.att : null;
export const tone = v => v == null ? 'dim' : v >= .6 ? 'good' : v >= .4 ? 'acc' : 'bad';
const HEX = { dim: '#BCC6E5', good: '#4ADE80', acc: '#F2A244', bad: '#F87171' };

export function drawCourt(shots, regions) {
  const g = s('svg', { viewBox: '0 0 750 620', class: 'court', role: 'img', 'aria-label': 'Half-court shot heatmap' },
    s('rect', { width: 750, height: 620, fill: '#315D78' }),
    s('rect', { x: 255, y: 0, width: 240, height: 290, fill: '#A95342' }),
    s('rect', { x: 10, y: 10, width: 730, height: 600, fill: 'none', stroke: L, 'stroke-width': 4 }),
    s('rect', { x: 255, y: 10, width: 240, height: 280, fill: 'none', stroke: L, 'stroke-width': 3 }),
    s('circle', { cx: 375, cy: 290, r: 90, fill: 'none', stroke: L, 'stroke-width': 3 }),
    s('path', { d: 'M 65 10 L 65 150 A 330 330 0 0 0 685 150 L 685 10', fill: 'none', stroke: L, 'stroke-width': 4 }),
    s('line', { x1: 330, y1: 45, x2: 420, y2: 45, stroke: L, 'stroke-width': 5 }),
    s('circle', { cx: 375, cy: 65, r: 14, fill: 'none', stroke: '#D94B25', 'stroke-width': 4 }));
  for (const [id, x, y] of BADGES) {
    const v = rate(regions[id]);
    const t = s('text', { x, y: y + 5, fill: HEX[tone(v)] }, v == null ? '—' : Math.round(v * 100) + '%');
    g.append(s('rect', { x: x - 45, y: y - 16, width: 90, height: 32, rx: 4, fill: '#101B32', 'fill-opacity': .85 }), t);
  }
  let miss = '';
  const best = [];
  for (const q of shots) {
    const [x, y] = courtToSvg(q.x, q.z, q.hoop || 0);
    if (!q.made) { const a = x - 6, b = y - 6; miss += `M${a.toFixed(1)} ${b.toFixed(1)}l12 12M${(a + 12).toFixed(1)} ${b.toFixed(1)}l-12 12`; }
    else if (q.longest) best.push(s('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: 8, fill: '#F2A244', stroke: L, 'stroke-width': 2 }));
    else g.append(s('circle', { cx: x.toFixed(1), cy: y.toFixed(1), r: 7, fill: '#4ADE80' }));
  }
  if (miss) g.append(s('path', { d: miss, fill: 'none', stroke: '#F87171', 'stroke-width': 3, 'stroke-linecap': 'round' }));
  g.append(...best);
  return h('div', 'courtwrap', g);
}
