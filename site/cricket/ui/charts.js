// Canvas drawings of measured data for the replay and result screens. Each helper fills the canvas it is given and draws nothing it was not told.
// All views look down on the ground with the bowler's end (-z) at the top; batHeat looks at the hitting face from the front.
import { BAT, GROUND, PITCH } from '../core/config.js';

const C = { low: '#231A13', dim: '#150C06', line: '#554336', clay: '#82542C', txt: '#F2DFD3', mut: '#DBC2B0', pri: '#FFB77D', perfect: '#22C55E', good: '#38BDF8', early: '#F59E0B', missed: '#EF4444', willow: '#D9B27C' };
const TAU = Math.PI * 2;
const face = (ctx, name, fallback) => getComputedStyle(ctx.canvas).getPropertyValue(name).trim() || fallback;
const ui = (ctx, s = 12) => `600 ${s}px ${face(ctx, '--rc-ui', 'sans-serif')}`, mono = (ctx, s = 12) => `600 ${s}px ${face(ctx, '--rc-mono', 'monospace')}`;

/** Sizes a canvas to its CSS box for sharp lines and returns a context in CSS pixels. */
export function fit(canvas, dpr = Math.min(2, globalThis.devicePixelRatio || 1)) {
  canvas.width = Math.round(canvas.clientWidth * dpr); canvas.height = Math.round(canvas.clientHeight * dpr);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}
function begin(ctx) { const k = ctx.getTransform().a || 1, W = ctx.canvas.width / k, H = ctx.canvas.height / k; ctx.clearRect(0, 0, W, H); ctx.lineCap = 'butt'; ctx.setLineDash([]); return [W, H]; }
function say(ctx, t, x, y, { font = ui(ctx), color = C.mut, align = 'left' } = {}) { ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(t, x, y); }
function empty(ctx, x, y, w, t) { ctx.font = ui(ctx); const k = ctx.measureText(t).width + 24; ctx.fillStyle = 'rgba(21,12,6,.9)'; ctx.fillRect(x - k / 2, y - 14, k, 28); ctx.strokeStyle = C.line; ctx.lineWidth = 1; ctx.strokeRect(x - k / 2 + .5, y - 13.5, k - 1, 27); say(ctx, t, x, y + .5, { align: 'center' }); }
function legend(ctx, W, y, items) {
  ctx.font = ui(ctx);
  const w = items.map(([t]) => ctx.measureText(t).width + 22);
  let x = Math.max(0, (W - w.reduce((a, b) => a + b, 0) + 10) / 2);
  items.forEach(([t, c], i) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x + 4, y, 3.5, 0, TAU); ctx.fill(); say(ctx, t, x + 12, y + .5, { color: c }); x += w[i]; });
}
const runStyle = r => (r >= 6 ? [C.pri, 3] : r >= 4 ? [C.early, 2.5] : r >= 2 ? [C.good, 2] : r === 1 ? [C.perfect, 2] : [C.txt, 1.5]);

/** shots: [{path:[[x,z],...] | x,z (where the ball ended), runs, out}] in metres. */
export function wagonWheel(ctx, shots = [], ground = GROUND) {
  const [W, H] = begin(ctx), foot = H > 170 ? 26 : 0, k = Math.min((W - 8) / (2 * ground.RX), (H - foot - 8) / (2 * ground.RZ)), X = x => W / 2 + x * k, Y = z => (H - foot) / 2 + z * k;
  ctx.beginPath(); ctx.ellipse(X(0), Y(0), ground.RX * k, ground.RZ * k, 0, 0, TAU); ctx.fillStyle = C.dim; ctx.fill(); ctx.strokeStyle = C.line; ctx.lineWidth = 2; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(X(0), Y(0), ground.RX * k * .52, ground.RZ * k * .52, 0, 0, TAU); ctx.setLineDash([4, 4]); ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = C.clay; ctx.fillRect(X(-PITCH.W / 2), Y(-PITCH.HALF), PITCH.W * k, PITCH.L * k);
  const z0 = PITCH.HALF - PITCH.POP, list = shots.filter(s => (s.path && s.path.length) || (isFinite(s.x) && isFinite(s.z))).sort((a, b) => (a.runs || 0) - (b.runs || 0));
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  for (const s of list) {
    const [c, w] = s.out ? [C.missed, 2] : runStyle(s.runs || 0), p = s.path && s.path.length ? s.path : [[s.x, s.z]];
    ctx.strokeStyle = ctx.fillStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(X(0), Y(z0));
    for (const q of p) ctx.lineTo(X(q[0]), Y(q[q.length - 1]));
    ctx.stroke();
    const e = p[p.length - 1];
    if (s.out || s.runs >= 6) { ctx.beginPath(); ctx.arc(X(e[0]), Y(e[e.length - 1]), 3.5, 0, TAU); ctx.fill(); }
  }
  if (!list.length) empty(ctx, X(0), Y(0), W, 'NO SHOTS YET');
  if (foot) legend(ctx, W, H - 10, [['Dot', C.txt], ['1s', C.perfect], ['2s/3s', C.good], ['4s', C.early], ['6s', C.pri], ['Out', C.missed]]);
}

/** Length bands by distance in metres from the striker's stumps. */
export const LENGTHS = [['YORKER', 0, 2], ['FULL', 2, 6], ['GOOD', 6, 8], ['SHORT', 8, 14]];
/** balls: [{x, z, runs, out}] = where each ball pitched. Balls that never pitched (no z) are left out of the map. */
export function pitchMap(ctx, balls = [], lengths = LENGTHS) {
  const [W, H] = begin(ctx), far = lengths[lengths.length - 1][2], table = W > 300, pw = table ? Math.min(W * .42, H * .5) : W, k = Math.min((pw - 8) / (PITCH.W + .3), (H - 8) / (far + 1.4)), cx = pw / 2, bot = H - 4 - 1.2 * k, X = x => cx + x * k, Y = d => bot - d * k;
  const list = balls.filter(b => b.z != null && isFinite(b.x) && isFinite(b.z)), hw = PITCH.W / 2 * k;
  ctx.fillStyle = C.clay; ctx.fillRect(cx - hw, Y(far), hw * 2, (far + 1.2) * k);
  lengths.forEach(([name, a, b], i) => {
    ctx.fillStyle = i % 2 ? 'rgba(21,12,6,.18)' : 'rgba(21,12,6,.34)'; ctx.fillRect(cx - hw, Y(b), hw * 2, (b - a) * k);
    if (!table) say(ctx, name, cx - hw + 6, Y((a + b) / 2), { font: mono(ctx, 10), color: 'rgba(242,223,211,.75)' });
  });
  ctx.strokeStyle = C.txt; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx - hw, Y(PITCH.POP)); ctx.lineTo(cx + hw, Y(PITCH.POP)); ctx.moveTo(X(-PITCH.RETURN), Y(0)); ctx.lineTo(X(PITCH.RETURN), Y(0)); ctx.stroke();
  ctx.fillStyle = C.txt; for (const x of [-.0968, 0, .0968]) { ctx.beginPath(); ctx.arc(X(x), Y(0), Math.max(1.6, .03 * k), 0, TAU); ctx.fill(); }
  for (const b of list) { const d = PITCH.HALF - b.z; if (d > far || d < -1) continue; ctx.beginPath(); ctx.arc(X(Math.max(-1.6, Math.min(1.6, b.x))), Y(d), Math.max(3.5, .09 * k), 0, TAU); ctx.fillStyle = b.out ? C.missed : runStyle(b.runs || 0)[0]; ctx.fill(); ctx.strokeStyle = C.dim; ctx.lineWidth = 1; ctx.stroke(); }
  if (!list.length) empty(ctx, table ? cx : W / 2, Y(far / 2), W, 'NO BALLS YET');
  if (!table) return;
  const x0 = pw + 12, x1 = W - 4, rh = Math.min(33, (H - 12) / lengths.length), y0 = (H - rh * lengths.length) / 2, col = [C.missed, C.early, C.perfect, C.good];
  lengths.forEach(([name, a, b], i) => {
    const y = y0 + rh * (i + .5), g = list.filter(q => { const d = PITCH.HALF - q.z; return (i ? d >= a : true) && (i === lengths.length - 1 || d < b); }), out = g.filter(q => q.out).length, runs = g.reduce((s, q) => s + (q.runs || 0), 0);
    say(ctx, name, x0, y, { font: mono(ctx) });
    say(ctx, g.length ? `${g.length} · ${out ? out + ' WKT' : runs + (runs === 1 ? ' RUN' : ' RUNS')}` : '-', x1, y, { font: mono(ctx), color: g.length ? col[i % 4] : C.mut, align: 'right' });
    if (i < lengths.length - 1) { ctx.fillStyle = 'rgba(85,67,54,.5)'; ctx.fillRect(x0, y + rh / 2, x1 - x0, 1); }
  });
}

/** contacts: [{bx, by, q, part, hand}] in bat-frame metres. bx > 0 is the inside edge for a right-hander (hand 1), the outside edge for a left-hander (-1). */
export function batHeat(ctx, contacts = []) {
  const [W, H] = begin(ctx), table = W > 220, k = (H - 12) / BAT.LEN, cx = table ? Math.max(BAT.HW * k + 14, W * .26) : W / 2, bot = H - 6, X = x => cx + x * k, Y = y => bot - y * k, w = BAT.HW * k, b = BAT.BLADE * k;
  ctx.fillStyle = '#3E332B'; ctx.fillRect(cx - BAT.HANDLE_R * k, Y(BAT.LEN), BAT.HANDLE_R * 2 * k, (BAT.LEN - BAT.BLADE + .02) * k);
  ctx.strokeStyle = C.line; ctx.lineWidth = 1; for (let y = BAT.BLADE + .03; y < BAT.LEN; y += .022) { ctx.beginPath(); ctx.moveTo(cx - BAT.HANDLE_R * k, Y(y)); ctx.lineTo(cx + BAT.HANDLE_R * k, Y(y + .008)); ctx.stroke(); }
  const blade = new Path2D(`M${cx - w} ${bot - 5}Q${cx - w} ${bot} ${cx - w + 5} ${bot}H${cx + w - 5}Q${cx + w} ${bot} ${cx + w} ${bot - 5}V${bot - b + .045 * k}L${cx + .02 * k} ${bot - b}H${cx - .02 * k}L${cx - w} ${bot - b + .045 * k}Z`);
  ctx.fillStyle = C.willow; ctx.fill(blade); ctx.save(); ctx.clip(blade);
  ctx.strokeStyle = 'rgba(130,84,44,.35)'; for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(cx + i * w * .23, bot); ctx.lineTo(cx + i * w * .22, bot - b); ctx.stroke(); }
  const list = contacts.filter(c => isFinite(c.bx) && isFinite(c.by)), R = .036 * k;
  for (const c of list) { const x = X(c.bx), y = Y(c.by), g = ctx.createRadialGradient(x, y, 0, x, y, R); g.addColorStop(0, 'rgba(239,68,68,.5)'); g.addColorStop(.5, 'rgba(245,158,11,.28)'); g.addColorStop(1, 'rgba(245,158,11,0)'); ctx.fillStyle = g; ctx.fillRect(x - R, y - R, R * 2, R * 2); }
  ctx.restore(); ctx.strokeStyle = C.clay; ctx.stroke(blade);
  ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.ellipse(X(BAT.SWEET[0]), Y(BAT.SWEET[1]), BAT.SIGMA[0] * k, BAT.SIGMA[1] * k, 0, 0, TAU); ctx.strokeStyle = C.dim; ctx.stroke(); ctx.setLineDash([]);
  for (const c of list) { ctx.beginPath(); ctx.arc(X(c.bx), Y(c.by), 3, 0, TAU); ctx.fillStyle = c.q > .75 ? C.perfect : c.q > .4 ? C.early : C.missed; ctx.fill(); ctx.strokeStyle = C.dim; ctx.stroke(); }
  if (!list.length) empty(ctx, table ? W * .66 : cx, H / 2, W, 'NO CONTACT YET');
  if (!table || !list.length) return;
  const n = { mid: 0, toe: 0, in: 0, out: 0, rest: 0 };
  for (const c of list) {
    const u = (c.bx - BAT.SWEET[0]) / BAT.SIGMA[0], v = (c.by - BAT.SWEET[1]) / BAT.SIGMA[1];
    if (c.part === 'edge' || Math.abs(c.bx) > BAT.HW * .8) n[c.bx * (c.hand || 1) > 0 ? 'in' : 'out']++; else if (u * u + v * v <= 1) n.mid++; else if (c.by < .07) n.toe++; else n.rest++;
  }
  [['SWEET SPOT', n.mid, C.perfect], ['TOE', n.toe, C.early], ['INSIDE EDGE', n.in, C.missed], ['OUTSIDE EDGE', n.out, C.missed], ['ELSEWHERE', n.rest, C.mut]].forEach(([t, v, c], i) => {
    const x0 = cx + w + 24, y = H / 2 + (i - 2) * Math.min(28, H / 6);
    say(ctx, t, x0, y, { font: mono(ctx) }); say(ctx, `${v} · ${Math.round(v / list.length * 100)}%`, W - 4, y, { font: mono(ctx), color: c, align: 'right' });
  });
}
