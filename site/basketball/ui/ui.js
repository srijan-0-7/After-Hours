import { loadStyle } from '../../look/stylesheet.js';
/* NITA After Hours basketball UI.

   const ui = new BasketballUI(root, { on(action, payload) {} })
   ui.show(screen, data)   null = no menu. Calling show() again with the same screen updates it in place: focus, typed text and
                           the selected tab or card survive, so it is safe to call on every lobby or ping update.
   ui.hud(hudObj|null, player)  ui.meter(shot|null)  ui.release(r)  ui.replay(state|null)  ui.toast(text)  ui.dispose()
   ui.scoreboard(data|null)    live stat card while Tab is held: {title, score, stats:[{label, value, accent?}], notes:[text]}. Call every frame if you like
   ui.config({keys, hudScale, meterSize, reducedMotion, blur})   call once with saved settings; the settings screen calls it itself afterwards.
   ui.ready                promise: stylesheet and fonts loaded.     ui.screen   name of the open screen or null.

ACTIONS  handlers.on(action, payload)
   nav               {screen}                        menu, training, duo, pause, king card. The game answers with ui.show(screen, data)
   back              {from}                          Back button or Esc. From 'menu' Esc sends exit; from 'pause' Esc sends resume
   exit              {}                              Return to Campus (menu, results, pause)
   start             {mode, rival?, drill?, opts?}   mode ids as in the contract. onevone: opts = setup values; training: drill + opts; king: rival
   solo.select       {id, locked}                    a solo card was highlighted
   king.select       {id, state}                     state 'cleared' | 'next' | 'locked'
   duo.select        {mode}                          open the lobby with that mode chosen
   lobby.create      {mode, name}      lobby.join {code, name}      lobby.name {name}       lobby.mode {mode}
   lobby.ready       {ready}           lobby.leave {}  (also Cancel while connecting; Esc in a room)      lobby.retry {}
   lobby.copy        {code}            copy the invite, then show the lobby again with copied:true
   lobby.joinOpen    {open}            lobby.changeMode {}          informational, the UI already reacted
   lobby.local       {mode}            same-device play: 'horse' | 'duel3'
   records.tab       {tab, category}   records.category {tab, category}      records.retry {}
   training.drill    {drill}           training.option {key, value}  keys: defender 'none'|'passive'|'active', trajectory, telemetry, autoReturn
   setup.change      {key, value}      keys: rival, target 11|21, winBy2, makeItTakeIt, shotClock 0|14|24, preset, assist, time
   setting           {key, value}      keys: fov, sensitivity, invertY, quality, volume 0..1, hudScale, meterSize, largeWindow, trajectory, assist, reducedMotion,
                                       keys {actionId: KeyboardEvent.code | 'Mouse0'..} (always the full map; ids and defaults: systems/input.js; pause stays Escape),
                                       look, skin (kit)
   settings.reset    {values}          all defaults, including keys
   resume {}   restart {}   changeMode {}   rematch {}   replay.watch {}   legend.accept {}   legend.decline {}
   replay.camera     {id}              replay.seek {t seconds}      replay.skip {} (also Esc)
   ghost {}          heatmap {}        HUD buttons, only reachable with a free pointer. Bind keys 'replay' and 'heatmap' to the same thing

DATA  every field is optional; anything missing shows an empty state, never a made-up value
   menu      {time:'5:47 PM'}
   solo      {best:{shootout:'BEST 22 / 30', around:'BEST 01:14.2', ...}, cleared:[rivalId], legendUnlocked, selected}
   king      {cleared:[rivalId], legendUnlocked, target}
   lobby     {phase:'idle'|'connecting'|'room'|'error', name, error, status, mode, modes:[id], joinCode,
              code, copied, host:false (guest cannot change mode), players:[{name, you, ready, ping (measured ms), away}]}
   records   {tab, category, updated, loading, error, lists:{all|daily|weekly|personal|duo:{three|longest|streak|king|trick|duo|ooplab|twovtwo:
              [{name, value:'28 / 30', source:'online'|'device', rank?, detail?}]}}}      rows are drawn in the order given
   training  {drills:[{id,name,desc,meta}], drill, opts}
   heatmap   {name, shots:[{x, z, made, hoop?, longest?}] in world metres, regions:{restricted|paint|mid|cornerL|cornerR|wingL|wingR|top|deep:{made, att}},
              longest (m), streak, quality 0..1, three:{made, att}?, recs:[{text, drill?}]}      region names = region() in core/config.js
   results   {title:'CAMPUS 1V1 · FINAL', outcome:'VICTORY', tone:'win'|'loss'|'neutral', score:'11 – 8', best:{label?, text}, stats:[{label, value, accent?}],
              notes:[text], canReplay, rematchLabel}
   settings  {values, skins:[id]} (unlocked balls only; current choice in values.skin)      setup {values, rivals:[id]}      duo {best:{mode:text}}      pause {mode, score, online, canRestart, heatmap}      legend {name, line}

HUD  contract fields plus optional: hints (second line bottom right), status (bottom-left team line), panel:false (hide player card), reticle:false,
   title, telemetry {title, dist, angle, entry, speed, spin rev/s, window:true|false|text}, path [[x,y]..] viewport fractions ending at the rim (new array
   per change), lob {x, y, text} viewport fractions, ghost:false (hide the ghost button). message.tone: 'good'|'acc'|'bad'.
   horse: letters = [count or string, ...], objective = the shot to copy, note = card heading. dots draw the rack strip, note its caption.
RELEASE  {label, dist, contest 0..1 or text, result? text}
REPLAY   {t, dur, speed, paused, cam, cams:[{id, label}], dist, angle, ballSpeed}
*/
import { h } from './dom.js';
import * as screens from './screens.js';
import { Hud, ReplayBar, Scoreboard } from './hud.js';
import { DEFAULT_KEYS } from './data.js';

export { KEYS, DEFAULT_KEYS, SETTING_DEFAULTS, SETUP_DEFAULTS, RIVALS, SOLO, DUO_MODES, DRILLS } from './data.js';
export const SCREENS = Object.keys(screens);
const RESERVED = /^(Escape|F\d+|Meta.*|ContextMenu)$/;

export class BasketballUI {
  constructor(root, handlers) {
    this.handlers = handlers;
    this.root = root.id === 'bb-root' ? root : root.appendChild(h('div', '', { id: 'bb-root' }));
    this.own = this.root !== root;
    this.screen = null; this.data = {}; this.st = {}; this.keyHook = null; this.cap = null;
    this.cfg = { hudScale: 1, meterSize: 1, reducedMotion: false, blur: true, keys: { ...DEFAULT_KEYS } };
    this.on = (a, p) => this.handlers.on(a, p || {});
    this.hudv = new Hud(this.on); this.hudv.keys = this.cfg.keys;
    this.rep = new ReplayBar(this.on); this.sb = new Scoreboard();
    this.layer = h('div', '', { style: 'position:absolute;inset:0' });
    this.toasts = h('div', 'toasts', { role: 'status' });
    this.root.append(this.hudv.el, this.sb.el, this.rep.el, this.layer, this.toasts);
    const href = new URL('./ui.css', import.meta.url).href;
    this.link = [...document.styleSheets].some(x => x.href === href) ? null : h('link', '', { rel: 'stylesheet', href });
    const css = this.link ? loadStyle(this.link) : Promise.resolve();
    this.ready = css.then(() => Promise.all(['600 24px "BB Pixelify"', '700 36px "BB Pixelify"', '400 14px "BB Instrument"', '500 12px "BB Instrument"', '600 16px "BB Instrument"', '600 14px "BB Fira"', '700 24px "BB Fira"'].map(f => document.fonts.load(f).catch(() => 0))));
    this.onKey = e => this.key(e);
    this.onSize = () => this.size();
    this.onMenu = e => { if (this.screen || this.cap) e.preventDefault(); };
    addEventListener('keydown', this.onKey, true); addEventListener('resize', this.onSize);
    this.root.addEventListener('contextmenu', this.onMenu); this.root.addEventListener('pointerdown', () => { this.kbd = false; }, true);
    this.size();
  }

  /** 1920x1024 is 1:1. Smaller windows zoom down to 0.85 so 12 px labels stay readable, then CSS tightens the layout; larger ones zoom up. */
  size() {
    const W = innerWidth, H = innerHeight;
    const z = Math.max(.85, Math.min(2, Math.min(W / 1920, H / 1024)));
    this.z = z;
    this.layer.style.zoom = this.sb.el.style.zoom = this.rep.el.style.zoom = this.toasts.style.zoom = z;
    const hz = (globalThis.NitaPad?.phoneWide?.(W, H) ? (H >= 370 ? 1 : .94) : z) * this.cfg.hudScale;
    this.hudv.el.style.zoom = hz; this.hudv.vw = W / hz; this.hudv.vh = H / hz; this.hudv.path(null);
    this.hudv.meterEl.style.transform = this.cfg.meterSize === 1 ? '' : `scale(${this.cfg.meterSize})`;
    const c = this.root.classList;
    c.toggle('short', H / z < 1000); c.toggle('tiny', H / z < 900); c.toggle('narrow', W / z < 1560);
  }
  config(o) {
    for (const k in o) if (k in this.cfg) this.cfg[k] = k === 'keys' ? { ...DEFAULT_KEYS, ...o.keys } : o[k];
    this.hudv.keys = this.cfg.keys; this.hudv.hintKey = '';
    this.root.classList.toggle('reduced', !!this.cfg.reducedMotion);
    this.root.classList.toggle('no-blur', this.cfg.blur === false);
    this.size();
  }

  show(screen, data) {
    if (screen && !screens[screen]) throw new Error('Unknown basketball screen: ' + screen);
    const same = screen === this.screen;
    if (!same) { this.st = {}; this.cap = null; }
    if (screen) this.sb.update(null);
    this.screen = screen || null; this.data = data || {}; this.toasts.classList.toggle('side', screen === 'results');
    if (!screen) { this.keyHook = null; if (this.layer.contains(document.activeElement)) document.activeElement.blur(); this.layer.replaceChildren(); return; }
    if (this.cap) { this.stale = true; return; }          // do not redraw under a pending key capture
    this.render(same);
  }
  refresh() { if (this.screen) this.render(true); }
  render(keep) {
    const a = document.activeElement, live = keep && this.layer.contains(a) ? a : null;
    const k = live && live.dataset.k, vis = live && live.matches(':focus-visible'), v = live && live.tagName === 'INPUT' && live.type !== 'range' ? [live.value, live.selectionStart, live.selectionEnd] : null;
    const old = this.layer.firstElementChild, top = keep && old ? old.scrollTop : 0;
    this.keyHook = null;
    const el = screens[this.screen](this, this.data, this.st);
    this.layer.replaceChildren(el);
    el.scrollTop = top;
    if (k) { const n = this.focus(k, vis); if (n && v) { n.value = v[0]; n.setSelectionRange(v[1], v[2]); } }
    else if (!keep) { const n = el.querySelector('[data-focus]') || el.querySelector('button:not(:disabled)'); if (n) n.focus({ preventScroll: true, focusVisible: this.kbd === true }); }
  }
  focus(k, visible) {
    const n = this.layer.querySelector(`[data-k="${CSS.escape(k)}"]`);
    if (n) n.focus(visible === undefined ? { preventScroll: true } : { preventScroll: true, focusVisible: visible });
    return n;
  }

  /** next key or mouse button goes to fn(code), Esc gives fn(null) */
  capture(fn) {
    this.cap = null;
    const eat = e => { e.preventDefault(); e.stopImmediatePropagation(); };
    const md = e => { eat(e); done('Mouse' + e.button); };
    const click = e => eat(e);
    const done = code => {
      removeEventListener('mousedown', md, true); this.cap = null;
      if (code && code.startsWith('Mouse')) { addEventListener('click', click, true); setTimeout(() => removeEventListener('click', click, true), 250); }
      fn(code); if (this.stale) { this.stale = false; this.refresh(); }
    };
    this.cap = e => { eat(e); if (e.repeat) return; if (e.code === 'Escape') done(null); else if (!RESERVED.test(e.code)) done(e.code); };
    addEventListener('mousedown', md, true);
    this.uncap = () => removeEventListener('mousedown', md, true);
  }

  key(e) {
    this.kbd = /^(Arrow|Enter|Tab)/.test(e.key);        // show the focus ring on open only to people already steering with the keyboard
    if (this.cap) { this.cap(e); return; }
    const rep = !this.rep.el.hidden && !this.screen;
    if (!this.screen && !rep) return;
    if (e.key === 'Escape') {
      e.preventDefault(); e.stopPropagation();
      const s = this.screen;
      if (rep) this.on('replay.skip', {}); else if (s === 'pause') this.on('resume', {}); else if (s === 'menu') this.on('exit', {});
      else if (s === 'legend') this.on('legend.decline', {}); else if (s === 'results') this.on('changeMode', {});
      else if (s === 'lobby' && (this.data.phase === 'room' || this.data.phase === 'connecting')) this.on('lobby.leave', {});
      else this.on('back', { from: s });
      return;
    }
    const a = document.activeElement, typing = a && a.tagName === 'INPUT' && a.type !== 'range';
    if (typing && e.key !== 'ArrowUp' && e.key !== 'ArrowDown') { e.stopPropagation(); if (e.key === 'Enter' && a.dataset.k === 'code') { const j = this.layer.querySelector('[data-k=join]'); if (j && !j.disabled) { e.preventDefault(); j.click(); } } return; }
    if (this.keyHook && !e.ctrlKey && !e.metaKey && !e.altKey && this.keyHook(e)) { e.preventDefault(); e.stopPropagation(); return; }
    if (a && a.type === 'range' && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return;
    if (a === this.rep.track && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return;
    const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[e.key];
    if (!dir) return;
    e.preventDefault(); e.stopPropagation();
    this.move(dir[0], dir[1]);
  }
  /** nearest focusable control in that direction */
  move(dx, dy) {
    const box = this.screen ? this.layer : this.rep.el;
    const all = [...box.querySelectorAll('button:not(:disabled),input,.track')].filter(n => n.offsetParent);
    const a = document.activeElement;
    if (!box.contains(a)) { const f = box.querySelector('[data-focus]') || all[0]; if (f) f.focus({ focusVisible: true }); return; }
    const r = a.getBoundingClientRect(), cx = (r.left + r.right) / 2, cy = (r.top + r.bottom) / 2;
    let best = null, bs = 1e9;
    for (const n of all) {
      if (n === a) continue;
      const q = n.getBoundingClientRect(), x = (q.left + q.right) / 2 - cx, y = (q.top + q.bottom) / 2 - cy;
      const fwd = dx ? (dx > 0 ? q.left - r.right : r.left - q.right) : (dy > 0 ? q.top - r.bottom : r.top - q.bottom);
      if (fwd < -4 || (dx ? x * dx : y * dy) <= 0) continue;
      const gap = dx ? Math.max(0, q.top - r.bottom, r.top - q.bottom) : Math.max(0, q.left - r.right, r.left - q.right);
      const sc = Math.max(0, fwd) + gap * 3 + Math.abs(dx ? y : x) * .15;
      if (sc < bs) { bs = sc; best = n; }
    }
    if (best) { best.focus({ focusVisible: true }); best.scrollIntoView({ block: 'nearest' }); }
  }

  hud(d, player) { this.hudv.update(this.rep.el.hidden ? d : null, player); }
  meter(shot) { this.hudv.meter(shot); }
  release(r) { this.hudv.release(r); }
  replay(state) { if (state && !this.hudv.el.hidden) this.hudv.update(null); this.rep.update(state); }
  scoreboard(d) { this.sb.update(this.screen ? null : d); }
  toast(text) {
    const n = h('div', 'toast card blur t-tm txt', text);
    this.toasts.append(n);
    while (this.toasts.childElementCount > 3) this.toasts.firstElementChild.remove();
    setTimeout(() => n.remove(), 2600);
  }
  dispose() {
    removeEventListener('keydown', this.onKey, true); removeEventListener('resize', this.onSize); this.root.removeEventListener('contextmenu', this.onMenu);
    if (this.uncap) this.uncap();
    this.cap = null; this.screen = null; clearTimeout(this.hudv.rt);
    this.root.replaceChildren(); this.root.classList.remove('short', 'tiny', 'narrow', 'reduced', 'no-blur');
    if (this.link) this.link.remove();
    if (this.own) this.root.remove();
  }
}
