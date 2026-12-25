// In-play display. Nodes are built once; every setter compares with the last value written and touches the DOM only on change.
// The root must be, or sit inside, the element with id "nita-cricket".
import { BAT } from '../core/config.js';
import { el, svg, text, show, cls, useCss } from './dom.js';

const TONES = { perfect: 'perfect', good: 'good', early: 'early', late: 'early', missed: 'missed', wicket: 'missed', out: 'missed', four: 'early', six: 'perfect' };
const tone = t => 'rc-t-' + (TONES[t] || 'good');
const INTENTS = ['defensive', 'grounded', 'lofted', 'advance'];
const CALLS = { YES: ' rc-t-perfect', NO: ' rc-t-missed', WAIT: ' rc-t-early', TWO: '' };
const FAST = ['Seam', 'Inswing', 'Outswing', 'Yorker', 'Bouncer', 'Slower Ball', 'Cutter'], SPIN = ['Off Break', 'Leg Break', 'Googly', 'Top Spin', 'Slider', 'Flipper', 'Arm Ball'];
const REGIONS = ['FULL TOSS', 'YORKER', 'FULL', 'GOOD', 'SHORT', 'BOUNCER'];
const up = v => String(v ?? '').toUpperCase();
const num = (v, d, unit) => (v == null || !isFinite(v) ? '-' : v.toFixed(d) + unit);
const deg = v => num(v == null ? null : v * 180 / Math.PI, 0, '°');
const figure = (b, star) => b.runs == null ? '' : `${b.runs} (${b.balls ?? 0})${star ? '*' : ''}`;

export class Hud {
  /** `on(action, value)` is optional; with it the intent, delivery, region and call chips become tappable for touch play. */
  constructor(root, on = null) {
    this.root = root; this.on = on; this.s = { mode: 'bat' }; this.css = useCss(); this.ready = this.css.ready; this.timers = {};
    const n = this.n = {}, sp = (c, t) => el('span', c, t);
    n.score = el('article', 'rc-plate rc-row', { hidden: true },
      el('div', 'rc-col', n.team = sp('rc-ls rc-c-pri rc-nm'), n.runs = sp('rc-ml')), n.ovR = el('i', 'rc-vr'),
      n.ov = el('div', 'rc-col', sp('rc-ls rc-c-mut', 'OVERS'), n.overs = sp('rc-mm')));
    n.bowling = el('article', 'rc-plate rc-row rc-g16', { hidden: true },
      el('div', 'rc-col', n.bwName = sp('rc-ls rc-c-pri'), n.bwFig = sp('rc-mm')), n.bwR = el('i', 'rc-vr'),
      n.bwBat = el('div', 'rc-col', sp('rc-ls rc-c-mut', 'BATSMAN'), n.bwBatT = sp('rc-mm')));
    n.obj = el('article', 'rc-plate rc-row rc-obj', { hidden: true },
      el('div', 'rc-col', n.note = sp('rc-ls rc-c-pri'), n.objT = sp('rc-hm')), n.objR = el('i', 'rc-vr'), n.objN = sp('rc-mm'));
    n.target = el('article', 'rc-plate rc-col rc-e', { hidden: true }, n.tgt = sp('rc-ls rc-c-pri'), n.need = sp('rc-mm'));
    n.over = el('article', 'rc-plate rc-col rc-e rc-g4', { hidden: true }, sp('rc-ls rc-c-mut', 'THIS OVER'), n.dots = el('div', 'rc-dots'));
    n.meter = el('article', 'rc-plate rc-col rc-meter', { hidden: true },
      el('div', 'rc-btw', sp('rc-ls rc-c-mut', 'RELEASE TIMING'), n.mKph = sp('rc-ms rc-c-perfect')),
      el('div', 'rc-bar', el('div', 'rc-zones', n.z = [el('i', '', { style: 'background:var(--rc-early)' }), el('i', '', { style: 'background:var(--rc-perfect)' }), el('i', '', { style: 'background:var(--rc-missed)' })]), n.needle = el('i', 'rc-needle', { hidden: true })),
      n.mFoot = el('div', 'rc-btw', n.seam = sp('rc-ls rc-c-mut'), n.line = sp('rc-ls rc-c-ter')));
    n.calls = el('div', 'rc-row rc-g4', { hidden: true });
    const man = () => { const r = el('div', 'rc-btw'); r.a = sp('rc-ll rc-nm'); r.b = sp('rc-mm'); r.append(r.a, r.b); return r; };
    n.batters = el('article', 'rc-plate rc-col rc-g4', { hidden: true }, n.m1 = man(), n.m2 = man());
    n.deliv = el('section', 'rc-plate rc-panel rc-deliv rc-col rc-g8', { hidden: true },
      el('div', 'rc-btw rc-g16', el('div', 'rc-tabs', n.tFast = this.chip('style', 'fast', 'FAST BOWLING'), n.tSpin = this.chip('style', 'spin', 'SPIN BOWLING')), n.sel = sp('rc-ms rc-c-pri')), n.opts = el('div', 'rc-opts'));
    n.hint = el('div', 'rc-plate rc-hint rc-ls', { hidden: true });
    n.intent = el('div', 'rc-plate rc-intent', { hidden: true }, n.ints = INTENTS.map(k => this.chip('intent', k, up(k))));
    n.speed = el('article', 'rc-plate rc-col rc-e rc-g4', { hidden: true }, n.style = sp('rc-ls rc-c-mut'), n.kph = sp('rc-ml rc-c-pri'));
    n.regs = el('aside', 'rc-plate rc-panel rc-col rc-g4', { hidden: true }, sp('rc-ls rc-c-pri', 'PITCHING REGIONS'), n.regG = el('div', 'rc-regs'));
    n.toast = el('div', 'rc-plate rc-toast', { role: 'status', 'aria-live': 'polite' }, n.badge = sp('rc-ls rc-badge'), n.shot = sp('rc-mm'), n.exit = sp('rc-ms rc-c-mut'));
    n.banner = el('div', 'rc-plate rc-banner', { role: 'status', 'aria-live': 'polite' }, n.bigT = el('b', 'rc-hl'), n.bigS = sp('rc-ms rc-c-mut'));
    n.mark = el('div', 'rc-mark', { hidden: true }, el('i'), n.markT = sp('rc-ls rc-c-ter'));
    this.buildAim(); this.buildAnalysis();
    this.el = el('div', 'rc-hud rc-m-bat', n.mark, n.an, n.toast, n.banner,
      el('div', 'rc-cor rc-tl', n.bowling, n.score, n.obj), el('div', 'rc-cor rc-tr', n.meter, n.target, n.over),
      el('div', 'rc-cor rc-bl', n.calls, n.batters, n.deliv), el('div', 'rc-cor rc-bc', n.aim, n.hint, n.intent), el('div', 'rc-cor rc-br', n.speed, n.regs));
    root.append(this.el);
  }

  chip(action, value, label, c = 'rc-chip rc-ls') {
    if (!this.on) return el('span', c, label);
    return el('button', c, { tabindex: -1, onpointerdown: e => { e.preventDefault(); e.stopPropagation(); this.on?.(action, value); } }, label);
  }

  /** Merges `o` into what is shown. A key set to null hides that part; keys left out keep their value. */
  set(o) {
    const s = Object.assign(this.s, o), n = this.n, bowl = s.mode === 'bowl', p = s.batter, q = s.partner, w = s.bowler;
    cls(this.el, 'rc-hud rc-m-' + (bowl ? 'bowl' : 'bat') + (this.off ? ' rc-clean' : ''));
    show(n.score, s.score != null); text(n.team, up(s.team)); text(n.runs, s.score);
    show(n.ov, s.overs != null); show(n.ovR, s.overs != null); text(n.overs, s.overs);
    show(n.obj, !!(s.objective || s.note)); show(n.note, !!s.note); text(n.note, up(s.note)); show(n.objT, !!s.objective); text(n.objT, up(s.objective));
    const side = !!s.objective && s.target == null && !!s.need;
    show(n.objR, side); show(n.objN, side); if (side) text(n.objN, up(s.need));
    show(n.target, s.target != null || (!!s.need && !side)); show(n.tgt, s.target != null); text(n.tgt, 'TARGET ' + s.target); show(n.need, !!s.need); text(n.need, up(s.need));
    show(n.over, !!s.dots); if (s.dots) this.dots(s.dots);
    show(n.batters, !bowl && !!p);
    if (p) this.man(n.m1, p, p.onStrike !== false, p.onStrike !== false);
    show(n.m2, !!q); if (q) this.man(n.m2, q, !!q.onStrike, false);
    show(n.speed, !bowl && (!!w?.style || s.kph != null)); show(n.style, !!w?.style); text(n.style, up(w?.style)); show(n.kph, s.kph != null); if (s.kph != null) text(n.kph, Math.round(s.kph) + ' km/h');
    show(n.bowling, bowl && !!w); if (w) { text(n.bwName, 'BOWLING' + (w.name ? ' · ' + up(w.name) : '')); text(n.bwFig, w.figures || up(w.style)); }
    show(n.bwBat, !!p); show(n.bwR, !!p); if (p) text(n.bwBatT, `${up(p.name)} ${figure(p, true)}`);
    show(n.intent, !bowl && !!s.intent);
    if (this.int !== s.intent) { this.int = s.intent; n.ints.forEach((c, i) => cls(c, 'rc-chip rc-ls' + (INTENTS[i] === s.intent ? ' rc-on' : ''))); }
    this.hint(s.hint);
  }

  man(r, b, star, strong) {
    cls(r.a, 'rc-ll rc-nm ' + (strong ? 'rc-c-pri' : 'rc-c-mut')); cls(r.b, 'rc-mm ' + (strong ? 'rc-c-txt' : 'rc-c-mut'));
    text(r.a, up(b.name)); text(r.b, figure(b, star));
  }

  dots(list) {
    const key = list.join();
    if (key === this.dk) return;
    this.dk = key;
    const legal = list.filter(d => !/^(wd|nb)/i.test(d)).length, a = list.slice(-9).map(d => { const v = up(d); return el('span', 'rc-dot rc-ms' + (v.includes('W') && !v.startsWith('WD') ? ' rc-wkt' : v === '6' ? ' rc-six' : v === '4' ? ' rc-four' : ' rc-run'), v === '.' || v === '0' ? '•' : v); });
    for (let i = legal; i < 6; i++) a.push(el('span', 'rc-dot rc-ms' + (i === legal ? ' rc-now' : ''), i + 1));
    this.n.dots.replaceChildren(...a);
  }

  hint(t) {
    if (t === this.hk) return;
    this.hk = t; show(this.n.hint, !!t);
    this.n.hint.replaceChildren(...String(t || '').split(/(\[[^\]]+\])/).filter(x => x.trim()).map(x => el('span', x[0] === '[' ? 'rc-key' : '', x[0] === '[' ? x.slice(1, -1) : x.trim())));
  }

  /** {timing, tone, text, kph, ms} or null to clear. `shot` and `runs` are accepted in place of text. */
  result(o) {
    const n = this.n;
    if (!o) return this.off1('toast', n.toast);
    cls(n.toast, 'rc-plate rc-toast rc-in ' + tone(o.tone));
    const line = o.text ?? [o.shot, o.runs === 4 ? 'FOUR' : o.runs === 6 ? 'SIX' : o.runs === 1 ? '1 RUN' : o.runs ? o.runs + ' RUNS' : ''].filter(Boolean).join(' · ');
    show(n.badge, !!o.timing); text(n.badge, up(o.timing)); show(n.shot, !!line); text(n.shot, up(line)); show(n.exit, o.kph != null); text(n.exit, o.kph == null ? '' : `OFF THE BAT ${Math.round(o.kph)} km/h`);
    this.later('toast', () => this.off1('toast', n.toast), o.ms || 2800);
  }

  banner(t, sub = '', tn = 'good', ms = 2200) {
    const n = this.n;
    if (!t) return this.off1('banner', n.banner);
    cls(n.banner, 'rc-plate rc-banner rc-in ' + tone(tn));
    text(n.bigT, up(t)); show(n.bigS, !!sub); text(n.bigS, up(sub));
    this.later('banner', () => this.off1('banner', n.banner), ms);
  }
  off1(k, n) { clearTimeout(this.timers[k]); cls(n, n.className.replace(' rc-in', '')); }
  later(k, f, ms) { clearTimeout(this.timers[k]); this.timers[k] = setTimeout(f, ms); }

  buildAnalysis() {
    const n = this.n, w = BAT.HW * 200, h = BAT.BLADE * 200, dl = el('dl');
    this.rows = [['CONTACT', 'q'], ['TIMING', 'timingMs'], ['EXIT', 'exitKph'], ['LAUNCH', 'launch'], ['CARRY', 'carry'], ['ANGLE', 'az'], ['FACE', 'faceDeg']].map(([t, k]) => { const a = el('dt', 'rc-ls rc-c-mut', t), b = el('dd', 'rc-ms'); dl.append(a, b); return { k, a, b }; });
    n.hit = svg('g', { fill: 'none', stroke: '#22C55E', 'stroke-width': 1.6 }, svg('circle', { r: 4.6 }), svg('circle', { r: 1.4, fill: '#22C55E', stroke: 'none' }));
    n.an = el('aside', 'rc-plate rc-an', { hidden: true }, svg('svg', { viewBox: `${-w - 2} -152 ${w * 2 + 4} 155`, width: 27, height: 155, 'aria-hidden': 'true' },
      svg('rect', { x: -3.4, y: -150, width: 6.8, height: 42, rx: 1.5, fill: '#3E332B' }), svg('path', { d: `M${-w} -3Q${-w} 0 ${-w + 3} 0H${w - 3}Q${w} 0 ${w} -3V${8 - h}L4 ${-h}H-4L${-w} ${8 - h}Z`, fill: '#D9B27C', stroke: '#82542C' }),
      svg('ellipse', { cx: 0, cy: -BAT.SWEET[1] * 200, rx: BAT.SIGMA[0] * 200, ry: BAT.SIGMA[1] * 200, fill: 'none', stroke: '#82542C', 'stroke-dasharray': '2 2', 'stroke-width': .8 }), n.hit), dl);
  }
  /** Measured values only: {contact:{bx,by,q}|null, timingMs, exitKph, launch, carry, az, faceDeg}. launch and az in radians. Missing rows are hidden. */
  analysis(o) {
    const n = this.n;
    show(n.an, !!o);
    if (!o) return;
    const c = o.contact, t = o.timingMs, v = { q: c && c.q != null ? Math.round(c.q * 100) + '%' : null, timingMs: t == null ? null : Math.abs(t) < 1 ? 'ON TIME' : `${Math.abs(t).toFixed(0)} ms ${t < 0 ? 'EARLY' : 'LATE'}`, exitKph: o.exitKph == null ? null : num(o.exitKph, 0, ' km/h'), launch: o.launch == null ? null : deg(o.launch), carry: o.carry == null ? null : num(o.carry, 1, ' m'), az: o.az == null ? null : deg(o.az), faceDeg: o.faceDeg == null ? null : num(o.faceDeg, 0, '°') };
    for (const r of this.rows) { const x = v[r.k]; show(r.a, x != null); show(r.b, x != null); if (x != null) text(r.b, x); }
    n.hit.style.display = c ? '' : 'none';
    if (c) { const col = c.q > .75 ? '#22C55E' : c.q > .4 ? '#F59E0B' : '#EF4444'; n.hit.setAttribute('transform', `translate(${c.bx * 200} ${-c.by * 200})`); n.hit.setAttribute('stroke', col); n.hit.lastChild.setAttribute('fill', col); }
  }

  buildAim() {
    const n = this.n;
    n.ray = svg('line', { x1: 0, y1: 0, 'stroke-width': 3, 'stroke-linecap': 'round' });
    n.tip = svg('circle', { r: 4 });
    n.aim = svg('svg', { class: 'rc-aim', viewBox: '-70 -26 140 52', width: 140, height: 52, 'aria-hidden': 'true' },
      svg('ellipse', { rx: 66, ry: 22, fill: '#150C06', 'fill-opacity': .55, stroke: '#DBC2B0', 'stroke-opacity': .7, 'stroke-width': 1.5 }),
      svg('ellipse', { rx: 34, ry: 11, fill: 'none', stroke: '#A38C7C', 'stroke-opacity': .6, 'stroke-dasharray': '4 4' }),
      svg('path', { d: 'M-2.500 -5H2.500L4 5H-4Z', fill: '#A9713F' }), n.ray, n.tip);
    n.aim.style.display = 'none';
  }
  /** az in radians: 0 = straight back past the bowler, positive to the right of the screen. power 0..1. */
  aim(o) {
    const n = this.n, on = !!o?.show;
    if (this.ao !== on) { this.ao = on; n.aim.style.display = on ? '' : 'none'; }
    if (!on) return;
    const k = .35 + .65 * Math.max(0, Math.min(1, o.power ?? 0)), x = Math.round(Math.sin(o.az || 0) * 66 * k), y = Math.round(-Math.cos(o.az || 0) * 22 * k * 2) / 2, c = o.ready ? '#22C55E' : '#FFB77D';
    if (x === this.ax && y === this.ay && c === this.ac) return;
    this.ax = x; this.ay = y;
    n.ray.setAttribute('x2', x); n.ray.setAttribute('y2', y); n.tip.setAttribute('cx', x); n.tip.setAttribute('cy', y);
    if (c !== this.ac) { this.ac = c; n.ray.setAttribute('stroke', c); n.tip.setAttribute('fill', c); }
  }

  /** ['YES','NO'] or [{k:'YES', key:'Y', on:true}]. With any `on`, the others are dimmed. */
  calls(list) {
    const a = (list || []).map(c => typeof c === 'string' ? { k: c } : c), key = JSON.stringify(a);
    if (key === this.ck) return;
    this.ck = key; show(this.n.calls, a.length > 0);
    const any = a.some(c => c.on);
    this.n.calls.replaceChildren(...a.map(c => { const k = up(c.k), b = this.chip('call', k, k + '!', 'rc-call' + (CALLS[k] ?? '') + (any && !c.on ? ' rc-off' : '')); if (c.key) b.prepend(el('span', 'rc-key', c.key)); return b; }));
  }

  /** {style:'fast'|'spin', options:[names], selected, regions, region, timing:{t:0..1|null, kph, good:[from,to]}, seam, line, mark:{x,y,text}}; mark is a fraction of the screen. */
  bowl(o) {
    const n = this.n;
    show(n.deliv, !!o); show(n.regs, !!o && o.regions !== null); show(n.meter, !!o && !!(o.timing || o.seam || o.line)); show(n.mark, !!o?.mark);
    if (!o) return;
    const spin = o.style === 'spin', opts = o.options || (spin ? SPIN : FAST), regs = o.regions || REGIONS;
    cls(n.tFast, 'rc-chip rc-ls' + (spin ? '' : ' rc-on')); cls(n.tSpin, 'rc-chip rc-ls' + (spin ? ' rc-on' : ''));
    show(n.sel, !!o.selected); text(n.sel, 'SELECTED: ' + up(o.selected));
    this.pick(n.opts, 'delivery', opts, o.selected, 'rc-chip rc-ls'); this.pick(n.regG, 'region', regs, o.region, 'rc-ms');
    const t = o.timing, g = t?.good || [1 / 3, 2 / 3], gk = g.join();
    if (gk !== this.gk) { this.gk = gk; [g[0], g[1] - g[0], 1 - g[1]].forEach((v, i) => { n.z[i].style.width = v * 100 + '%'; }); }
    show(n.needle, t?.t != null);
    if (t?.t != null) { const x = Math.round(Math.max(0, Math.min(1, t.t)) * 1000) / 10; if (x !== this.nx) { this.nx = x; n.needle.style.transform = `translateX(${x}%)`; } }
    show(n.mKph, t?.kph != null); if (t?.kph != null) text(n.mKph, Math.round(t.kph) + ' km/h');
    show(n.mFoot, !!(o.seam || o.line)); text(n.seam, o.seam ? 'SEAM: ' + up(o.seam) : ''); text(n.line, up(o.line));
    if (o.mark) { show(n.markT, !!o.mark.text); text(n.markT, up(o.mark.text)); const w = this.el.clientWidth, h = this.el.clientHeight; n.mark.style.transform = `translate(${(o.mark.x * w).toFixed(1)}px,${(o.mark.y * h - 12).toFixed(1)}px) translateX(-50%)`; }
  }
  pick(box, action, names, sel, base) {
    const key = names.join('|');
    if (box._k !== key) { box._k = key; box._s = undefined; box.replaceChildren(...names.map(v => this.chip(action, v, v, base))); }
    if (box._s !== sel) { box._s = sel; [...box.children].forEach((c, i) => cls(c, base + (up(names[i]) === up(sel) ? ' rc-on' : ''))); }
  }

  helmet(on) {
    if (on && !this.n.hel) this.el.prepend(this.n.hel = helmet());
    if (this.n.hel) this.n.hel.style.display = on ? '' : 'none';
  }
  clean(on) { this.off = !!on; this.el.classList.toggle('rc-clean', this.off); this.el._c = this.el.className; }

  dispose() {
    for (const k in this.timers) clearTimeout(this.timers[k]);
    this.el.remove(); this.css(); this.on = null;
  }
}

function helmet() {
  const bar = (d, w = 9) => [svg('path', { d, stroke: '#0B0E16', 'stroke-width': w + 3 }), svg('path', { d, stroke: '#343C4E', 'stroke-width': w * .45, transform: 'translate(0 -1.500)' })];
  return svg('svg', { class: 'rc-helmet', viewBox: '0 0 1600 900', preserveAspectRatio: 'none', 'aria-hidden': 'true' },
    svg('defs', {}, svg('linearGradient', { id: 'rc-hp', x1: 0, y1: 0, x2: 0, y2: 1 }, svg('stop', { offset: 0, 'stop-color': '#04060D' }), svg('stop', { offset: .75, 'stop-color': '#0B1328' }), svg('stop', { offset: 1, 'stop-color': '#1B2A4E' })),
      svg('linearGradient', { id: 'rc-hc', x1: 0, y1: 0, x2: 0, y2: 1 }, svg('stop', { offset: 0, 'stop-color': '#22345E' }), svg('stop', { offset: 1, 'stop-color': '#0A1124' }))),
    svg('g', { fill: 'none', 'stroke-linecap': 'round', opacity: .9 }, ...bar('M58 610Q800 668 1542 610'), ...bar('M30 700Q330 856 800 862T1570 700', 12), ...bar('M655 637L668 858', 7), ...bar('M945 637L932 858', 7), ...bar('M210 624L330 800', 7), ...bar('M1390 624L1270 800', 7)),
    svg('path', { d: 'M0 0H1600V210Q1560 118 1440 92Q1130 62 800 62T160 92Q40 118 0 210Z', fill: 'url(#rc-hp)' }), svg('path', { d: 'M22 176Q56 112 164 86Q480 55 800 55T1436 86Q1544 112 1578 176', fill: 'none', stroke: '#2B3E6C', 'stroke-width': 3, 'stroke-dasharray': '9 6', opacity: .6 }),
    svg('path', { d: 'M0 150Q46 178 52 300L64 560Q66 640 0 690Z', fill: 'url(#rc-hc)' }), svg('path', { d: 'M1600 150Q1554 178 1548 300L1536 560Q1534 640 1600 690Z', fill: 'url(#rc-hc)' }),
    svg('circle', { cx: 24, cy: 330, r: 11, fill: '#AEB7C8' }), svg('circle', { cx: 1576, cy: 330, r: 11, fill: '#AEB7C8' }),
    svg('path', { d: 'M430 836Q800 880 1170 836Q1200 832 1206 862L1212 900H388L394 862Q400 832 430 836Z', fill: 'url(#rc-hc)' }), svg('path', { d: 'M440 850Q800 894 1160 850', fill: 'none', stroke: '#3A4F82', 'stroke-width': 2, 'stroke-dasharray': '8 6', opacity: .7 }));
}
