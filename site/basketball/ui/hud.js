// In-game HUD. Nodes are created once per hud.kind; every update compares against the last written value and touches the DOM only on change.
import { h, s, icon, pad2, clock, keyName } from './dom.js';

const text = (n, v) => { if (n._t !== v) { n._t = v; n.textContent = v; } };
const vis = (n, on) => { if (n._v !== on) { n._v = on; n.hidden = !on; } };
const cls = (n, v) => { if (n._c !== v) { n._c = v; n.className = v; } };
/** clock text, formatted only when the shown digit changes */
function time(n, v, short, tenths) {
  const k = short ? Math.max(0, Math.floor(v * 10 + 1e-6)) : tenths || v < 60 ? Math.floor(v * 10 + 1e-6) : 1e6 + Math.ceil(v);
  if (n._k === k) return;
  n._k = k;
  text(n, short ? (k / 10).toFixed(1) : clock(v, tenths || v < 60));
}
const ARC = 'M 14 128 Q 34 70 14 12';
const TITLES = { shootout: 'THREE-POINT SHOOTOUT', world: 'AROUND THE WORLD', buzzer: 'BUZZER BEATER', dunk: 'DUNK LAB' };
const LABELS = { shootout: ['SCORE', 'TIME LEFT', 'RACK', 'COMBO'], world: ['SCORE', 'TIME', 'SPOT', 'STREAK'], buzzer: ['SCORE', 'CLOCK', 'ROUND', 'STREAK'], dunk: ['SCORE', 'TIME', 'ATTEMPT', 'COMBO'] };
const TELE = [['dist', 'Shot Distance', ' m'], ['angle', 'Release Angle', '°'], ['entry', 'Entry Angle', '°'], ['speed', 'Release Speed', ' m/s'], ['spin', 'Backspin', ' rev/s']];
const quad = (a, b, c, u) => (1 - u) * (1 - u) * a + 2 * u * (1 - u) * b + u * u * c;

export class Hud {
  constructor(on) {
    this.on = on; this.keys = {}; this.kind = null; this.hintKey = '';
    this.el = h('div', 'hud', { hidden: true });
    this.el._v = false;
    this.vig = h('div', 'vig');
    this.kindBox = h('div', '');
    this.arc = s('svg', { class: 'arc', 'aria-hidden': 'true' });
    this.arcLine = s('path', { fill: 'none', stroke: '#4ADE80', 'stroke-width': 3.8, 'stroke-dasharray': '11.400 9.500', 'stroke-opacity': .85 });
    this.arcEnd = s('circle', { r: 13.3, stroke: '#4ADE80', 'stroke-width': 2.85, fill: '#4ADE80', 'fill-opacity': .18 });
    this.arc.append(this.arcLine, this.arcEnd);
    this.lob = h('div', 'lob', { hidden: true }, this.lobT = h('b', 't-ls acc up nw'), h('i'));
    this.ret = h('div', 'ret');
    this.rel = h('div', 'rel t-ls up tn', { role: 'status' });
    this.msg = h('div', 'msg card blur t-hm', { hidden: true, role: 'status' });
    this.buildMeter();
    // bottom left
    this.dot = h('span', 'dot acc'); this.name = h('span', 't-ll k2 up txt cut'); this.poss = h('span', 't-ls acc up nw');
    this.fill = h('i'); this.stam = h('div', 'stam', this.fill);
    this.me = h('div', 'me card blur', h('div', 'btw g16', h('div', 'row g8 grow', this.dot, this.name), this.poss), this.stam);
    this.sdot = h('span', 'dot good'); this.status = h('span', 't-lm k2 up txt nw');
    this.statusBox = h('div', 'card blur row g16', { style: 'padding:8px 16px', hidden: true }, this.sdot, this.status);
    this.bl = h('section', 'bl col g8', this.statusBox, this.me);
    // bottom right
    this.bicon = icon('sports_basketball', 'i16 acc');
    this.title = h('span', 't-ll k2 up'); this.hints = h('span', 't-ls dim up k2 cut', { style: 'max-width:100%' });
    this.br = h('section', 'br card blur', h('div', 'row g8', this.bicon, this.title), this.hints);
    this.el.append(this.vig, this.arc, this.ret, this.lob, this.rel, this.msg, this.meterEl, this.kindBox, this.bl, this.br);
    this.arc.style.display = 'none';
  }

  buildMeter() {
    const p = (c, w, o) => s('path', { d: ARC, fill: 'none', stroke: c, 'stroke-width': w, 'stroke-linecap': 'round', ...(o || { pathLength: 1 }) });
    this.red = p('#F87171', 6); this.amb = p('#F2A244', 6); this.grn = p('#4ADE80', 7);
    this.mark = s('circle', { r: 5, fill: '#E9E7DA', stroke: '#101B32', 'stroke-width': 2 });
    this.meterEl = s('svg', { class: 'meter', width: 44, height: 140, style: 'display:none;position:absolute;width:44px;height:140px;max-height:36vh', viewBox: '0 0 44 140', 'aria-hidden': 'true' }, p('#101B32', 10, { 'stroke-opacity': .82 }), this.red, this.amb, this.grn, this.mark);
    this.mw = -1; this.mOn = false; this.mScale = 1;
  }

  build(kind) {
    this.kind = kind;
    const lab = (t, c = 'dim', k = ' k3') => h('span', 't-ls up ' + c + k, t);
    const num = (c = 'txt') => h('span', 't-ms ' + c);
    let top;
    this.n = {};
    const n = this.n;
    n.obj = h('div', 'card obj blur row g8', { hidden: true }, h('span', 'dot d8 acc'), n.objT = h('span', 't-lm acc up k3'));
    if (kind === 'horse') {
      top = h('header', 'top horse',
        h('div', 'card blur panel g32',
          h('div', 'row g16', n.yn = h('span', 't-lm acc up k2'), n.y = h('span', 't-ms txt k3')), h('div', 'vr'),
          h('div', 'row g16', n.rn = h('span', 't-lm dim up k2'), n.r = h('span', 't-ms txt k3'))),
        n.task = h('div', 'card blur panel g24', { hidden: true, style: 'background:rgb(16 27 50/.9);border-color:rgb(161 204 235/.5)' },
          h('div', 'col', n.taskK = h('span', 't-lm pri up k3'), n.taskT = h('span', 't-b txt tn')),
          n.ghost = this.button('btn sm t-ls hbtn', 'ghost', 'replay', 'Replay Ghost')));
      n.ghost.style.cssText = 'font:500 12px/14px var(--ins);letter-spacing:.6px';
      n.obj = null;
    } else if (kind === 'rush') {
      top = h('header', 'top',
        h('div', 'card blur panel g32',
          h('div', 'col', lab('DUO RUSH', 'acc'), n.team = h('span', 't-ls dim up')),
          h('div', 'row g24', { style: 'padding-inline:24px;border-inline:1px solid rgb(60 70 96/.6)' },
            h('div', 'cell', lab('SCORE', 'dim', ''), n.score = num()), h('div', 'cell', lab('COMBO', 'dim', ''), n.combo = num('acc'))),
          h('div', 'cell', lab('CLOCK', 'dim', ''), n.clock = num())), n.obj);
    } else if (LABELS[kind]) {
      const L = LABELS[kind];
      n.cells = [n.score = num('acc'), n.clock = num(), n.rack = num(), n.combo = num()].map((v, i) => { const c = h('div', 'cell', lab(L[i]), v); c._v = true; return c; });
      n.mask = -1;
      top = h('header', 'top', h('div', 'card blur panel g32', n.cells),
        n.strip = h('div', 'card blur strip row g8', { hidden: true }, n.dots = h('div', 'row g8'), n.note = h('span', 't-ls sun up', { style: 'margin-left:4px' })), n.obj);
    } else if (kind === 'practice') {
      n.rows = {};
      top = h('div', '',
        h('header', 'tl card blur col g4', n.pk = h('span', 't-ls acc up k3'), n.pt = h('h1', 't-hm txt')),
        h('div', 'tr', this.button('btn hbtn', 'heatmap', 'analytics', 'View Shot Heatmap')),
        n.tele = h('aside', 'tele card blur col g16', { hidden: true }, n.tt = h('span', 't-lm acc up k3'),
          h('div', 'col g8', TELE.map(([k, l]) => h('div', 'kv', h('span', 't-b dim', l), n.rows[k] = h('span', 't-mc ' + (k === 'entry' ? 'good' : 'txt')))),
            h('div', 'kv pt', h('span', 't-b dim', 'Optimal Timing'), n.win = h('span', 't-ls up')))),
        h('header', 'top', n.obj));
      top.querySelector('.btn').style.gap = '4px';
    } else {
      top = h('header', 'top',
        n.panel = h('div', 'card blur panel g24',
          h('div', 'row g8', n.yn = h('span', 't-lm acc up k2 cut'), n.y = num()),
          h('div', 'col first', { style: 'align-items:center' }, n.note = lab('')),
          h('div', 'row g8', n.r = num(), n.rn = h('span', 't-lm dim up k2 cut'))),
        h('div', 'row g8', n.tick = h('div', 'tick blur acc t-mc', { hidden: true, role: 'timer' }), n.game = h('div', 'tick blur t-mc', { hidden: true, role: 'timer' })), n.obj);
      n.yn.style.maxWidth = n.rn.style.maxWidth = '180px';
    }
    this.kindBox.replaceChildren(top);
    this.kindBox.className = 'k-' + kind;
    this.el.className = 'hud k-' + kind;
    this.hintKey = '';
  }

  // HUD buttons only matter when the pointer is free; they never take keyboard focus away from the game.
  button(c, action, ic, label) {
    return h('button', c, { tabindex: -1, 'data-act': action, onmousedown: e => e.preventDefault(), onclick: () => this.on(action, {}) }, icon(ic, 'i16'), h('span', '', label));
  }

  update(d, p) {
    if (!d) { vis(this.el, false); return; }
    if (d.kind !== this.kind) this.build(d.kind);
    vis(this.el, true);
    const n = this.n, k = this.kind;
    if (k === 'horse') {
      text(n.yn, d.youName || 'YOU'); text(n.rn, d.rivalName || 'RIVAL');
      this.letters(n.y, d.letters ? d.letters[0] : ''); this.letters(n.r, d.letters ? d.letters[1] : '');
      vis(n.task, !!d.objective);
      if (d.objective) { text(n.taskK, d.note || 'RECREATE THE SHOT'); text(n.taskT, d.objective); vis(n.ghost, d.ghost !== false); }
    } else if (k === 'rush') {
      text(n.team, d.note || '02 PLAYERS · 01 TEAM');
      this.score(n.score, d.score || 0, null, true); this.combo(n.combo, d.combo || 1);
      if (d.clock != null) this.sec(n.clock, d.clock);
    } else if (n.cells) {
      const m = 1 | (d.clock != null ? 2 : 0) | (d.rack != null ? 4 : 0) | (d.combo != null ? 8 : 0);
      if (m !== n.mask) {
        n.mask = m;
        const on = n.cells.filter((c, i) => { const v = !!(m >> i & 1); vis(c, v); return v; });
        on.forEach((c, i) => { c.className = 'cell' + (i === 0 ? '' : i === on.length - 1 ? (on.length === 2 ? ' e' : '') : ' m'); });
      }
      this.score(n.score, d.score || 0, d.max, false);
      if (m & 2) time(n.clock, d.clock, false, true);
      if (m & 4) this.score(n.rack, d.rack, d.racks, false);
      if (m & 8) this.combo(n.combo, d.combo);
      this.dots(d.dots, d.note);
    } else if (k === 'practice') {
      text(n.pk, d.note || 'TRAINING LAB · LIVE TELEMETRY'); text(n.pt, d.title || 'SHOT ANALYTICS');
      const t = d.telemetry; vis(n.tele, !!t);
      if (t) {
        text(n.tt, t.title || 'LAST SHOT');
        for (let i = 0; i < TELE.length; i++) { const q = TELE[i], v = t[q[0]], e = n.rows[q[0]], r = v == null ? null : Math.round(v * 10); if (e._r !== r) { e._r = r; text(e, r == null ? '—' : (r / 10).toFixed(1) + q[2]); } }
        cls(n.win, 't-ls up ' + (t.window == null ? 'dim' : t.window === true ? 'good' : 'acc'));
        text(n.win, t.window == null ? '—' : t.window === true ? 'IN WINDOW' : t.window === false ? 'OUTSIDE' : t.window);
      }
    } else {
      vis(n.panel, d.you != null || d.rival != null);      // free court has no score
      text(n.yn, d.youName || 'YOU'); text(n.rn, d.rivalName || 'RIVAL');
      if (n.ys !== d.you) { n.ys = d.you; text(n.y, pad2(d.you || 0)); }
      if (n.rs !== d.rival) { n.rs = d.rival; text(n.r, pad2(d.rival || 0)); }
      if (d.note) text(n.note, d.note); else if (n.tg !== d.target) { n.tg = d.target; text(n.note, d.target ? 'FIRST TO ' + d.target : 'VS'); }
      vis(n.tick, d.shotClock != null); vis(n.game, d.clock != null);
      if (d.shotClock != null) { time(n.tick, d.shotClock, true); cls(n.tick, d.shotClock <= 5 ? 'tick blur t-mc low' : 'tick blur t-mc acc'); }
      if (d.clock != null) time(n.game, d.clock);
    }
    if (n.obj) { vis(n.obj, !!d.objective); if (d.objective) text(n.objT, d.objective); }
    const mt = d.message && d.message.text;
    vis(this.msg, !!mt);
    if (mt) { text(this.msg, mt); cls(this.msg, 'msg card blur t-hm ' + (d.message.tone || 'txt')); }
    vis(this.ret, d.reticle !== false);
    this.player(d, p);
    this.path(d.path || null);
    vis(this.lob, !!d.lob);
    if (d.lob) {
      text(this.lobT, d.lob.text || `[${keyName(this.keys.lob)}] + [${keyName(this.keys.pass)}] LOB TO TEAMMATE`);
      const x = d.lob.x * 100, y = d.lob.y * 100;   // viewport fractions of the lob ring centre
      if (this.lx !== x || this.ly !== y) { this.lx = x; this.ly = y; this.lob.style.transform = `translate(${x.toFixed(2)}cqw,${y.toFixed(2)}cqh) translate(-50%,calc(-100% + 12px))`; }
    }
  }

  player(d, p) {
    vis(this.statusBox, !!d.status); if (d.status) text(this.status, d.status);
    vis(this.me, !!p && d.panel !== false);
    const has = !!p && p.ball >= 0;
    if (p) {
      text(this.name, p.name || 'YOU');
      cls(this.dot, has ? 'dot acc' : 'dot dim');
      text(this.poss, has ? 'POSSESSION' : p.anim && p.anim.k === 'stance' ? 'DEFENCE' : 'OFF BALL');
      const q = Math.round(Math.max(0, Math.min(1, p.stamina)) * 200);
      if (this.sq !== q) { this.sq = q; this.fill.style.transform = `scaleX(${q / 200})`; this.stam.className = q < 40 ? 'stam low' : 'stam'; }
    }
    const t = d.prompt || TITLES[this.kind] || '';
    const right = !p || p.hand >= 0;
    vis(this.br, !!p || !!t || !!d.hints);
    const title = t || (has ? (right ? 'RIGHT HAND' : 'LEFT HAND') : 'NO BALL');
    text(this.title, title);
    cls(this.title, 't-ll k2 up ' + (t ? 'acc' : 'txt'));
    if (this.bi !== !t) { this.bi = !t; this.bicon.style.display = t ? 'none' : ''; }
    if (d.hints) { this.hintKey = ''; text(this.hints, d.hints); }
    else {
      const key = this.kind + (has ? 'b' : 'n');
      if (key !== this.hintKey) { this.hintKey = key; text(this.hints, this.hintText(has)); }
    }
  }
  hintText(has) {
    const k = a => '[' + keyName(this.keys[a]) + ']';
    if (this.kind === 'horse') return `STEP INTO MARKED RING · ${k('replay')} REPLAY GHOST · ${k('shoot')} SHOOT`;
    if (this.kind === 'shootout') return `HOLD ${k('shoot')} SHOOT · RELEASE IN THE GREEN`;
    if (this.kind === 'dunk') return `${k('sprint')} RUN UP · HOLD ${k('shoot')} AT THE RIM TO DUNK`;
    if (has) return `HOLD ${k('shoot')} SHOOT · [${keyName(this.keys.dribbleLeft)} / ${keyName(this.keys.dribbleRight)}] CROSSOVER · ${k('sprint')} SPRINT`;
    if (this.kind === 'match') return `${k('shoot')} STEAL · ${k('jump')} BLOCK · HOLD ${k('protect')} STANCE`;
    return `WALK INTO THE BALL TO PICK IT UP · ${k('sprint')} SPRINT`;
  }

  score(n, v, max, big) {
    if (n._a === v && n._b === max) return;
    n._a = v; n._b = max;
    text(n, (big ? v.toLocaleString('en-US') : String(v)) + (max != null ? ' / ' + max : ''));
  }
  combo(n, v) { if (n._a !== v) { n._a = v; text(n, '×' + v); } }
  sec(n, v) { const k = Math.max(0, Math.ceil(v - 1e-6)); if (n._k !== k) { n._k = k; text(n, clock(k, false)); } }
  letters(n, v) {
    const c = typeof v === 'number' ? v : (v || '').length;
    if (n._a === c) return;
    n._a = c;
    text(n, [...'HORSE'].map((l, i) => i < c ? l : '–').join(' '));
  }
  dots(a, note) {
    const n = this.n, c = a ? a.length : 0;
    vis(n.strip, c > 0 || !!note);
    if (n.dots.childElementCount !== c) { n.dots.replaceChildren(...Array.from({ length: c }, () => h('span', 'ball'))); vis(n.dots, c > 0); }
    for (let i = 0; i < c; i++) cls(n.dots.children[i], 'ball ' + a[i]);
    vis(n.note, !!note); if (note) text(n.note, note);
  }
  /** pts: [[x,y],...] as viewport fractions, last point = rim. Pass a new array when it changes. */
  path(pts) {
    if (this.pts === pts) return;
    this.pts = pts;
    this.arc.style.display = pts ? '' : 'none';
    if (!pts) return;
    const w = this.vw || 1920, hh = this.vh || 1024;
    let q = '';
    for (let i = 0; i < pts.length; i++) q += (i ? 'L' : 'M') + (pts[i][0] * w).toFixed(1) + ' ' + (pts[i][1] * hh).toFixed(1);
    this.arcLine.setAttribute('d', q);
    const e = pts[pts.length - 1];
    this.arcEnd.setAttribute('cx', (e[0] * w).toFixed(1)); this.arcEnd.setAttribute('cy', (e[1] * hh).toFixed(1));
  }

  /** shot = {t, T, win}. The green band is centred on t/T = 1 and is exactly as wide as the real release window. */
  meter(shot) {
    if (!shot) { if (this.mOn) { this.mOn = false; this.meterEl.style.display = 'none'; this.meterEl.classList.remove('in'); } return; }
    if (!this.mOn) { this.mOn = true; this.meterEl.style.display = 'block'; this.meterEl.classList.add('in'); }
    const w = Math.max(.03, Math.min(.6, shot.win / shot.T));
    if (Math.abs(w - this.mw) > .002) {
      this.mw = w;
      const a = .5 - w / 2, b = .5 + w / 2, c = Math.min(.93, b + .24);
      const seg = (n, x, y) => { n.setAttribute('stroke-dasharray', `${(y - x).toFixed(4)} 3`); n.setAttribute('stroke-dashoffset', (-x).toFixed(4)); };
      seg(this.grn, a, b); seg(this.amb, b, c); seg(this.red, c, 1);
    }
    const u = Math.max(0, Math.min(1, shot.t / shot.T / 2));
    this.mark.setAttribute('transform', `translate(${quad(14, 34, 14, u).toFixed(2)} ${quad(128, 70, 12, u).toFixed(2)})`);
  }

  release(r) {
    clearTimeout(this.rt);
    if (!r) { this.rel.classList.remove('in'); return; }
    const l = String(r.label || '');
    const tone = /^excellent/i.test(l) ? 'good' : /^very|poor/i.test(l) ? 'bad' : 'acc';
    const c = typeof r.contest === 'number' ? (r.contest < .2 ? 'OPEN' : r.contest < .55 ? 'CONTESTED' : 'HEAVILY CONTESTED') : r.contest;
    const parts = [tone === 'good' ? 'EXCELLENT RELEASE' : l + (/early|late/i.test(l) ? '' : ' RELEASE')];
    if (r.dist != null) parts.push(r.dist.toFixed(1) + ' M');
    if (c) parts.push(c);
    if (r.result) parts.push(r.result);
    this.rel.textContent = parts.join(' · ');
    this.rel.className = 'rel t-ls up tn ' + tone;
    void this.rel.offsetWidth;               // restart the entry animation (once per shot, not per frame)
    this.rel.classList.add('in');
    if (r.hold !== true) this.rt = setTimeout(() => this.rel.classList.remove('in'), 1600);
  }
}

/** Live stats while the scoreboard key is held. Rows are rebuilt only when the set of labels changes; values update in place. */
export class Scoreboard {
  constructor() {
    this.sig = null;
    this.title = h('span', 't-lm acc up k3 cut'); this.score = h('span', 't-h txt tn nw');
    this.stats = h('div', 'stats'); this.notes = h('div', 'col g4');
    this.el = h('div', 'sb card blur p24 col g16', { hidden: true }, h('div', 'btw res-h g16', { style: 'align-items:center' }, this.title, this.score), this.stats, this.notes);
    this.el._v = false;
  }
  update(d) {
    vis(this.el, !!d);
    if (!d) return;
    const st = d.stats || [], no = d.notes || [];
    text(this.title, d.title || 'LIVE STATS'); text(this.score, d.score == null ? '' : String(d.score));
    const sig = st.map(x => x.label).join('|') + '#' + no.length;
    if (sig !== this.sig) {
      this.sig = sig;
      this.vals = st.map(() => h('span', 't-mc nw txt')); this.ns = no.map(() => h('span', 't-b dim'));
      this.stats.replaceChildren(...st.map((x, i) => h('div', 'kv soft', h('span', 't-b dim', x.label), this.vals[i])));
      this.notes.replaceChildren(...this.ns);
      this.stats.hidden = !st.length; this.notes.hidden = !no.length;
    }
    st.forEach((x, i) => { text(this.vals[i], x.value == null || x.value === '' ? '—' : String(x.value)); cls(this.vals[i], 't-mc nw ' + (x.accent ? 'acc' : 'txt')); });
    no.forEach((x, i) => text(this.ns[i], x));
  }
}

export class ReplayBar {
  constructor(on) {
    this.on = on; this.sig = '';
    const mc = c => h('span', 't-mc ' + c);
    this.speed = mc('acc up');
    this.stats = h('div', 'card blur tel row g24');
    this.a = mc('dim'); this.b = mc('dim'); this.fill = h('i');
    this.track = h('div', 'track', { tabindex: 0, role: 'slider', 'aria-label': 'Replay timeline', 'aria-valuemin': 0, 'data-k': 'track' }, this.fill);
    const seek = e => { const r = this.track.getBoundingClientRect(); this.on('replay.seek', { t: Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * (this.dur || 0) }); };
    this.track.addEventListener('pointerdown', e => { this.track.setPointerCapture(e.pointerId); this.drag = true; seek(e); });
    this.track.addEventListener('pointermove', e => { if (this.drag) seek(e); });
    this.track.addEventListener('pointerup', () => { this.drag = false; });
    this.track.addEventListener('pointercancel', () => { this.drag = false; });
    this.track.addEventListener('keydown', e => {
      const d = e.key === 'ArrowLeft' ? -.25 : e.key === 'ArrowRight' ? .25 : 0;
      if (d) { e.preventDefault(); e.stopPropagation(); this.on('replay.seek', { t: Math.max(0, Math.min(this.dur || 0, (this.t || 0) + d)) }); }
    });
    this.cams = h('div', 'row g4 wrap');
    this.el = h('div', 'rep', { hidden: true },
      h('header', 'hd btw', h('div', 'card blur live row g8', h('span', 'dot', { style: 'color:#D94B25' }), this.speed), this.stats),
      h('footer', 'bar card blur col g16', h('div', 'row g16', this.a, this.track, this.b),
        h('div', 'btw g16', this.cams, h('button', 'btn', { style: 'padding-block:4px;gap:4px', 'data-k': 'skip', 'data-act': 'replay.skip', onclick: () => this.on('replay.skip', {}) }, h('span', '', 'Skip Replay'), icon('skip_next', 'i16')))));
    this.el._v = false;
  }
  update(r) {
    vis(this.el, !!r);
    if (!r) { this.sig = ''; return; }
    this.dur = r.dur; this.t = r.t;
    const sp = r.speed == null ? 1 : r.speed;
    if (this.sp !== sp || this.pz !== r.paused) { this.sp = sp; this.pz = r.paused; text(this.speed, r.paused ? 'PAUSED · REPLAY' : sp < 1 ? sp + '× SLOW-MOTION · REPLAY' : 'REPLAY'); }
    const k = Math.floor(r.t * 10 + 1e-6);
    if (this.k !== k) { this.k = k; text(this.a, clock(r.t)); this.track.setAttribute('aria-valuenow', r.t.toFixed(1)); }
    if (this.d !== r.dur) { this.d = r.dur; text(this.b, clock(r.dur)); this.track.setAttribute('aria-valuemax', r.dur.toFixed(1)); }
    this.fill.style.transform = `scaleX(${r.dur ? Math.min(1, r.t / r.dur).toFixed(4) : 0})`;
    const sig = [r.cam, (r.cams || []).map(c => c.id).join(), r.dist, r.angle, r.ballSpeed].join('|');
    if (sig === this.sig) return;
    this.sig = sig;
    const st = [r.dist != null && 'DISTANCE ' + r.dist.toFixed(1) + ' m', r.angle != null && 'ANGLE ' + r.angle.toFixed(1) + '°', r.ballSpeed != null && 'SPEED ' + r.ballSpeed.toFixed(1) + ' m/s'].filter(Boolean);
    this.stats.replaceChildren(...st.flatMap((x, i) => i ? [h('span', 'sep', '|'), h('span', 't-mc txt', x)] : [h('span', 't-mc txt', x)]));
    this.stats.hidden = !st.length;
    const foc = document.activeElement && document.activeElement.dataset.k;
    this.cams.replaceChildren(...(r.cams || []).map(c => h('button', 'chip ls' + (c.id === r.cam ? ' on' : ''), { 'data-k': 'cam-' + c.id, 'data-act': 'replay.camera', 'aria-pressed': String(c.id === r.cam), onclick: () => this.on('replay.camera', { id: c.id }) }, c.label)));
    if (foc && foc.startsWith('cam-')) { const f = this.cams.querySelector(`[data-k="${CSS.escape(foc)}"]`); if (f) f.focus({ preventScroll: true }); }
  }
}
