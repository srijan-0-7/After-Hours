// Touch controls for the campus and every game: one floating thumb stick, one arc of buttons, one look area.
// Also the one place that knows what device this is, asks for the wide screen, and sizes everything (--pu).
(() => {
  'use strict';
  const doc = document.documentElement, body = document.body, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mq = (q) => matchMedia(q).matches, el = (tag, cls, html) => { const n = document.createElement(tag); if (cls) n.className = cls; if (html != null) n.innerHTML = html; return n; };

  // ---- pictures: 24 x 24, drawn with a 2 px line; class f is filled ----
  const I = {
    pause: '<path class="f" d="M7 5h3.4v14H7zM13.6 5H17v14h-3.4z"/>', menu: '<path d="M5 7h14M5 12h14M5 17h14"/>', close: '<path d="M6 6l12 12M18 6 6 18"/>', play: '<path class="f" d="M8 5l11 7-11 7z"/>', skip: '<path class="f" d="M5 6l7 6-7 6zM12 6l7 6-7 6z"/>', chat: '<path d="M4 5h16v11h-9l-4 4v-4H4z"/>',
    map: '<path d="M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14"/>', camera: '<path d="M4 8h4l2-3h4l2 3h4v11H4z"/><circle cx="12" cy="13" r="3.4"/>', reset: '<path d="M5 12a7 7 0 1 0 2.2-5.1"/><path class="f" d="M4 3.4v6h6z"/>', list: '<path d="M9 7h11M9 12h11M9 17h11M4.4 7h.2M4.4 12h.2M4.4 17h.2"/>',
    up: '<path d="M12 20V5M5.5 11.5 12 5l6.5 6.5"/>', down: '<path d="M12 4v15M5.5 12.5 12 19l6.5-6.5"/>', left: '<path d="M20 12H5M11.5 5.5 5 12l6.5 6.5"/>', right: '<path d="M4 12h15M12.5 5.5 19 12l-6.5 6.5"/>',
    jump: '<path d="M12 15V4M7 9l5-5 5 5M5 20h14"/>', fly: '<path d="M3 11.5 21 3.5 15.5 20.5 11 13.5zM21 3.5 11 13.5"/>', walk: '<circle class="f" cx="13" cy="4.3" r="2"/><path d="M12.6 8.5 11 14l-3 6M11 14l4 2.5.8 4M12.6 8.5 8 10.6v3M12.6 8.5l2.4 3 3.2.6"/>', run: '<circle class="f" cx="15.5" cy="4.2" r="2"/><path d="M13.6 8.2 10.5 13l4 2.6-.8 5M10.5 13 8.6 16.4H4M13.6 8.2 9 7.4 6.2 10M13.6 8.2l2.6 3.2 3.4-.6"/>', sneak: '<circle class="f" cx="15" cy="6.8" r="2"/><path d="M12.6 10.4 7 12.6l1.6 4H4.6M8.6 16.6 13 15l1.6 5M12.6 10.4l3.6 2.8 3-.6M4 20.4h16"/>',
    snow: '<circle cx="14" cy="12" r="5.6"/><path d="M2.4 8.6h4M2 12h3.4M2.4 15.4h4M12 10.2h.2M15.6 13.6h.2"/>', use: '<path d="M8 12V5.6a1.6 1.6 0 0 1 3.2 0V11V4.4a1.6 1.6 0 0 1 3.2 0V11V6a1.6 1.6 0 0 1 3.2 0v8c0 4-2.4 6.6-6 6.6-3 0-4.4-1.4-5.8-4L4 13.4a1.5 1.5 0 0 1 2.6-1.5L8 14"/>', talk: '<path d="M4 5h16v10h-8l-4 4v-4H4zM8.4 10h.2M12 10h.2M15.6 10h.2"/>',
    dig: '<path d="M4 20 14.5 9.5"/><path class="f" d="M8 4c5-1.6 9.6.4 12 6.4l-2.6.6C15.6 8 13 6.4 8.4 6.4z"/><path d="M20 10.4C21 13.6 20.6 15.6 20 17"/>', place: '<path d="M12 3.4 20 7.8v8.6l-8 4.4-8-4.4V7.8zM4 7.8l8 4.4 8-4.4M12 12.2v8.6"/>', bag: '<path d="M6 11a6 6 0 0 1 12 0v9.5H6zM9.5 5V3.4h5V5M9 20.5V15h6v5.5"/>', drop: '<path d="M8.5 3h7v6h-7zM12 12v8M8 16.4l4 4 4-4"/>', eat: '<path d="M7 3.5v6a2.5 2.5 0 0 0 5 0v-6M9.5 3.5V21M17 21v-7h-2.5V8c0-2.6 1-4 2.5-4.5z"/>', swap: '<path d="M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4"/>', eye: '<path d="M2.6 12C5 7.6 8.2 5.6 12 5.6s7 2 9.4 6.4c-2.4 4.4-5.6 6.4-9.4 6.4S5 16.4 2.6 12z"/><circle class="f" cx="12" cy="12" r="2.6"/>',
    ball: '<circle cx="12" cy="12" r="8.6"/><path d="M12 3.4v17.2M3.4 12h17.2M6 6c3 3.6 3 8.4 0 12M18 6c-3 3.6-3 8.4 0 12"/>', shoot: '<path d="M3.5 13h11M5 13l1.6 7h5.8L14 13M9.5 13v7M6 16.6h7"/><circle cx="16.6" cy="6" r="3.6"/>', pass: '<circle cx="5.6" cy="12" r="3"/><path d="M11 12h9M15.6 7.6 20 12l-4.4 4.4"/>', lob: '<circle class="f" cx="4.6" cy="17.6" r="2.4"/><path d="M6.6 13C8.4 6 15 5 19 14M20.6 8.6 19 14l-5-1.8"/>', steal: '<circle cx="17" cy="7" r="3.6"/><path d="M3.4 19.6 8 15M8 15l-.6-4.4M8 15l4.4-.4M8 15l3.6-3.8M8 15l3 3"/>', guard: '<path d="M12 3.4 19.4 6v5.6c0 4.4-2.8 7.4-7.4 9-4.6-1.6-7.4-4.6-7.4-9V6z"/>', block: '<path d="M7 20.5v-9M7 11.5V6M10.5 11V4M14 11V4.6M17.2 12.5V7.4M17.2 12.5c0 5-1.6 8-5.2 8H7"/>',
    move: '<path d="M4 6.5 9 18l3-7 3 7 5-11.5"/>', spin: '<path d="M19 12a7 7 0 1 1-2.6-5.4"/><path class="f" d="M20 3v6.4h-6.4z"/>', stepback: '<path d="M20 5v14M16 12H5M9.5 7.5 5 12l4.5 4.5"/>',
    drive: '<path d="M4.5 19.5 8 16M7 13.5l3.5 3.5L20 7.5 16.5 4z"/>', loft: '<path d="M3.5 19.5 9 14"/><path d="M8 12.5l3.5 3.5 4-4L12 8.5z"/><path d="M16 9c1-3 2-4 4.5-5.5M20.5 8V3.5H16"/>', defend: '<path d="M12 3v5.5"/><path class="f" d="M9.4 8.5h5.2V21H9.4z"/>', sweep: '<path d="M4 8.5 8 12M7.6 14.4 10 10.2l9.5 5.3-2.4 4.2z"/>', scoop: '<path d="M4 6c0 8 4 12 9 12M13 18c5 0 7-5 7-13M16.5 8 20 4.5 23 8"/>', foot: '<path d="M8 3.5v9L5 17v3.5h14V17l-6-2.5v-11z"/>', bowl: '<circle cx="16.5" cy="7" r="4"/><path d="M14.6 4.4c1.6 1.6 2.8 3.4 3.8 5.6M12 10.5l-8 8M4 13.5v5h5"/>', swingl: '<circle class="f" cx="17" cy="19" r="2.2"/><path d="M15 16C14 9 10 6 4.5 7M8 3.5 4.5 7 8 10.5"/>', swingr: '<circle class="f" cx="7" cy="19" r="2.2"/><path d="M9 16c1-7 5-10 10.5-9M16 3.5 19.5 7 16 10.5"/>', field: '<ellipse cx="12" cy="12" rx="9" ry="7.4"/><path d="M12 9v6M7 8.6h.1M17 8.6h.1M6.6 15h.1M17.4 15h.1"/>', arm: '<path d="M8 20.5v-7l-3-4 1.5-1.5L10 11V4.5h2.5V11l3-.5 3 2.5v4l-2 3.5z"/>', pace: '<path d="M4 17a8.5 8.5 0 1 1 16 0M12 15l4-5.5"/>', dive: '<circle class="f" cx="18.5" cy="10" r="2"/><path d="M16 12.5 9.5 14 4 11.5M9.5 14 5 18M16 12.5l5 3M3 21h18"/>',
    smash: '<path d="M4 4l9.5 9.5M13.5 6v7.5H6"/><path d="M15 18.5l4 2M17.6 14.5l3.4.5M13.6 21l.6-2.6"/>', netdrop: '<path d="M12 9v11.5M8.5 20.5h7M12 11.5h8M12 14.5h8M12 17.5h8M4 13c.6-6 3.6-8.5 7-8 2.6.4 4 2 4 3"/>', clear: '<path d="M3.5 18C6 7 14 4 19.5 13M20.5 7.5l-1 5.5-5.4-1.5"/>', topspin: '<circle cx="12" cy="13.5" r="5"/><path d="M4.5 11C6 6 13 3 18.5 7M19.5 2.8 18.6 7l-4.2-.6"/>', push: '<circle cx="12" cy="10" r="5"/><path d="M19.5 13c-1.5 5-8.5 8-14 4M4.5 21.2l1-4.2 4.2.6"/>', spinl: '<circle cx="14" cy="12" r="5"/><path d="M6.5 6v12M3 9l3.5-3.5L10 9"/>', spinr: '<circle cx="10" cy="12" r="5"/><path d="M17.5 6v12M14 9l3.5-3.5L21 9"/>',
    punch: '<path d="M4 9.5h9.5V7H18a2 2 0 0 1 2 2v6.5a2 2 0 0 1-2 2H10a3 3 0 0 1-3-3H4zM13.5 9.5v4H10M16.8 10v4"/>', kick: '<path d="M4 4l3.5 9 9 1.5L20 11v6l-4.5 2.5L5.5 18 2.5 9"/>', burst: '<path class="f" d="M13.5 2.5 5 14h6l-1.2 7.5L19 10h-6z"/>',
  };
  const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[k] || ''}</svg>`;

  // ---- what device is this ----
  const coarse = matchMedia('(pointer:coarse)'), subs = new Set(), device = { kind: 'desktop', touch: false, landscape: true, low: false };
  let playing = false, upright = false, using = null;   // what the player last used: null until they do something, then true for fingers and false for a mouse or keys
  function detect() {
    const small = Math.min(screen.width, screen.height) < 600, touch = using ?? (coarse.matches && navigator.maxTouchPoints > 0), was = device.kind + device.landscape;
    device.touch = touch; device.kind = !touch ? 'desktop' : small ? 'phone' : 'tablet'; device.landscape = innerWidth >= innerHeight; if (device.landscape) upright = false; device.low = touch && ((navigator.deviceMemory || 4) <= 3 || (navigator.hardwareConcurrency || 8) <= 4);
    for (const k of ['touch', 'phone', 'tablet']) body.classList.toggle(k, k === 'touch' ? touch : device.kind === k); size(); turn();
    if (was !== device.kind + device.landscape) for (const f of subs) f(device);
  }
  const use = (v) => { if (using === v || (using === null && v === device.touch)) return; using = v; detect(); };
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') use(true); else if (e.pointerType === 'mouse') use(false); }, true);
  addEventListener('pointermove', (e) => { if (device.touch && e.pointerType === 'mouse' && (e.movementX || e.movementY)) use(false); }, true);
  addEventListener('keydown', (e) => { if (device.touch && e.isTrusted && /^(Key[WASD]|Arrow|Space|Shift|Control)/.test(e.code) && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) use(false); }, true);
  coarse.addEventListener('change', () => { using = null; detect(); });

  // ---- sizes: --pu is a tenth of a normal round button. Safe areas are read once per change ----
  const probe = el('div'); probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)'; body.append(probe);
  let S = { t: 0, r: 0, b: 0, l: 0 }, PU = 5, pads = new Set();
  function size() {
    const c = getComputedStyle(probe), px = (k) => parseFloat(c[k]) || 0; S = { t: px('paddingTop'), r: px('paddingRight'), b: px('paddingBottom'), l: px('paddingLeft') };
    PU = clamp(Math.min(innerWidth - S.l - S.r, innerHeight - S.t - S.b) * (phoneWide(innerWidth, innerHeight) ? 0.155 : 0.142), 46, 74) / 10; const s = doc.style; s.setProperty('--pu', PU.toFixed(3) + 'px'); for (const k in S) s.setProperty('--s' + k, S[k] + 'px'); s.setProperty('--tr', (Math.max(22, PU * 4.3) * 2).toFixed(1) + 'px'); for (const p of pads) p.place();
  }
  let sizeT = 0; const resized = () => { cancelAnimationFrame(sizeT); sizeT = requestAnimationFrame(detect); }; for (const e of ['resize', 'orientationchange']) addEventListener(e, resized); document.addEventListener('fullscreenchange', resized);

  // ---- the wide screen ----
  async function enter() { if (!device.touch) return; try { if (!document.fullscreenElement && !mq('(display-mode:fullscreen),(display-mode:standalone)')) await doc.requestFullscreen?.({ navigationUI: 'hide' }); } catch { /* not allowed here */ } try { await screen.orientation?.lock?.('landscape'); } catch { /* iPhone: the cover asks instead */ } }
  const cover = el('div', '', '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="21" y="8" width="22" height="40" rx="3"/><path d="M29 43h6"/><path class="a" d="M10 40c2 9 9 15 18 16M28 50l1 6-6 2"/></svg><b>Turn your phone sideways</b><span>The game fills the wide screen.</span><button type="button">Keep it upright</button>'); cover.id = 'npTurn'; cover.hidden = true; body.append(cover);
  cover.lastChild.addEventListener('click', () => { upright = true; turn(); });
  function turn() { cover.hidden = !(playing && !upright && device.kind === 'phone' && innerHeight > innerWidth * 1.05); }
  const play = (on) => { if (playing !== !!on) { playing = !!on; turn(); } };

  // ---- the pad ----
  const SLOT = { big: [0, 0], a0: [15, 0], a1: [10.6, 10.6], a2: [0, 15], b0: [27, 0], b1: [23.4, 13.5], b2: [13.5, 23.4], b3: [0, 27] }, AUTO = ['a0', 'a1', 'a2', 'b0', 'b1', 'b2', 'b3'], buzz = (n) => { try { navigator.vibrate?.(n); } catch { /* fine */ } };
  class Pad {
    constructor(o) {
      this.o = o; this.b = {}; this.f = new Map(); this.stick = { x: 0, y: 0, run: false, on: false }; this.name = null; this.shown = true; const r = this.el = el('div', 'np'); this.st = o.stick && (typeof o.stick === 'function' ? { move: o.stick } : o.stick); this.lk = o.look && (typeof o.look === 'function' ? { move: o.look } : o.look);
      if (this.lk) r.append(this.nl = el('div', 'np-look')); if (this.st) { r.append(this.nz = el('div', 'np-zone'), this.ns = el('div', 'np-stick', '<i></i>' + (this.st.lock ? `<em>${svg('run')}</em>` : ''))); this.nk = this.ns.firstChild; }
      let auto = 0; for (const [list, top] of [[o.actions || [], false], [o.top || [], true]]) for (const a of list) {
        const n = el('button', 'np-b' + (a.big ? ' big' : '') + (top ? ' nt' : ''), `${top ? '' : '<svg class="np-ring" viewBox="0 0 100 100" aria-hidden="true"><circle r="47" cx="50" cy="50" class="z" pathLength="100"/><circle r="47" cx="50" cy="50" class="r" pathLength="100"/></svg>'}<span class="np-i"></span>${top ? '' : '<span class="np-t"></span>'}`);
        n.type = 'button'; n.tabIndex = -1; const at = top ? a.at || 'left' : a.at || (a.big ? 'big' : AUTO[auto++ % AUTO.length]); this.b[a.id] = { a, n, top, at, home: at, v: {} }; r.append(n); this.set(a.id, { icon: a.icon, label: a.label, hidden: !!a.hidden });
      }
      this.L = [[r, 'pointerdown', (e) => this.down(e)], [r, 'pointermove', (e) => this.move(e)], [r, 'pointerup', (e) => this.up(e)], [r, 'pointercancel', (e) => this.up(e, true)], [r, 'lostpointercapture', (e) => { if (e.target === r) this.up(e, true); }], [r, 'contextmenu', (e) => e.preventDefault()], [r, 'touchstart', (e) => e.preventDefault()], [window, 'blur', () => this.release()], [document, 'visibilitychange', () => this.release()]]; for (const [t, e, f] of this.L) t.addEventListener(e, f, { passive: false });
      (o.root || body).append(r); pads.add(this); this.place();
    }
    /** Work out where every button goes. Hit tests use these numbers, so a moving finger never reads the page. */
    place() {
      const w = innerWidth, h = innerHeight, m = Math.max(12, PU * 2.4), R = PU * 8, r = PU * 5, cx = w - S.r - m - R, cy = h - S.b - m - R, side = { left: 0, right: 0 }, tr = Math.max(22, PU * 4.3); this.w = w; this.h = h;
      const sx = S.l + m + PU * 13, sy = h - S.b - m - PU * 13; this.home = [sx, sy]; this.R = PU * 9; if (this.ns) { this.ns.style.left = sx + 'px'; this.ns.style.top = sy + 'px'; }
      for (const k in this.b) { const q = this.b[k], v = q.v; if (v.hidden) continue; if (q.top) { const n = side[q.at]++; q.r = tr; q.x = q.at === 'left' ? S.l + 10 + tr + n * (tr * 2 + 8) : w - S.r - 10 - tr - n * (tr * 2 + 8); q.y = S.t + 10 + tr; } else { const p = Array.isArray(q.at) ? q.at : SLOT[q.at], lf = typeof q.at === 'string' && q.at[0] === 'l'; q.r = q.at === 'big' ? R : r; if (lf) { q.x = sx + (+q.at[1] - 1) * PU * 8.5; q.y = sy - PU * 20.5; } else { q.x = cx - p[0] * PU; q.y = cy - p[1] * PU; } } q.n.classList.toggle('big', q.at === 'big'); const s = q.n.style; s.left = q.x - q.r + 'px'; s.top = q.y - q.r + 'px'; s.width = s.height = q.r * 2 + 'px'; }
    }
    /** {hidden,label,icon,disabled,on,cool:0..1 left,ring:0..1 or null,zone:[a,b],hot}. Only what changed touches the page, so this may be called every frame. */
    set(id, c) {
      const q = this.b[id]; if (!q) return this; const v = q.v, n = q.n; let move = false;
      for (const k in c) { const x = c[k]; if (k === 'zone' ? v.zone && x && v.zone[0] === x[0] && v.zone[1] === x[1] : v[k] === x) continue; v[k] = x;
        if (k === 'hidden') { n.hidden = !!x; if (x) this.drop(id); else move = true; } else if (k === 'label') { if (!q.top) n.lastChild.textContent = x || ''; n.classList.toggle('bare', !x); n.setAttribute('aria-label', x || id); } else if (k === 'icon') n.querySelector('.np-i').innerHTML = svg(x);
        else if (k === 'disabled') { n.classList.toggle('off', !!x); if (x) this.drop(id); } else if (k === 'on' || k === 'hot') n.classList.toggle(k, !!x); else if (k === 'cool') { n.style.setProperty('--c', x || 0); n.classList.toggle('cool', x > 0); }
        else if (k === 'ring') { n.classList.toggle('ring', x != null); if (x != null) n.querySelector('.r').style.strokeDashoffset = 100 - clamp(x, 0, 1) * 100; } else if (k === 'zone') { const z = n.querySelector('.z'); z.style.display = x ? '' : 'none'; if (x) { z.style.strokeDasharray = `${(x[1] - x[0]) * 100} 200`; z.style.strokeDashoffset = -x[0] * 100; } } }
      if (move) this.place(); return this;
    }
    /** One of o.layouts: {name:{id:slot}}. Buttons that are not in it are hidden; top buttons are left alone. */
    layout(name) { if (this.name === name) return this; this.name = name; const L = this.o.layouts[name] || {}; for (const k in this.b) { const q = this.b[k]; if (q.top) continue; const at = L[k]; if (at) q.at = at === true ? q.home : at; this.set(k, { hidden: !at }); } this.place(); return this; }
    show() { if (!this.shown) { this.shown = true; this.el.hidden = false; } return this; }
    hide() { if (this.shown) { this.release(); this.shown = false; this.el.hidden = true; } return this; }
    at(x, y) { let best = null, bd = 9; for (const k in this.b) { const q = this.b[k]; if (q.v.hidden || q.v.disabled) continue; const d = Math.hypot(x - q.x, y - q.y) - q.r; if (d < bd) { bd = d; best = k; } } return best; }
    press(p, id, t) { const q = this.b[id]; if (q.by != null) return false; q.by = p.id; p.b = id; q.n.classList.add('dn'); buzz(q.v.big ? 12 : 8); q.a.down?.(t); this.o.down?.(id, t); return true; }
    lift(id, t, cancel) { const q = this.b[id]; if (q.by == null) return; const p = this.f.get(q.by); q.by = null; q.n.classList.remove('dn'); if (p) p.b = null; q.a.up?.(t, !!cancel, p ? p.x - p.x0 : 0, p ? p.y - p.y0 : 0); this.o.up?.(id, t, !!cancel); }
    drop(id) { if (this.b[id].by != null) this.lift(id, performance.now(), true); }
    down(e) {
      e.preventDefault(); if (/INPUT|TEXTAREA/.test(document.activeElement?.tagName)) document.activeElement.blur(); if (this.f.has(e.pointerId)) this.up(e, true); const x = e.clientX, y = e.clientY, p = { id: e.pointerId, x0: x, y0: y, x, y, t: e.timeStamp, b: null, kind: null }; try { this.el.setPointerCapture(e.pointerId); } catch { /* implicit capture on older touch browsers */ }
      const id = this.at(x, y); if (id) { if (!this.press(p, id, e.timeStamp)) return; p.kind = 'b'; this.f.set(p.id, p); return; }
      if (e.target === this.nz && this.sid == null) { p.kind = 's'; this.sid = p.id; this.f.set(p.id, p); this.lockOff(); const k = this.R;
        // A press inside the visible stick uses its centre immediately.
        // A press elsewhere on the left starts a floating stick at the thumb.
        const anchored = Math.hypot(x-this.home[0],y-this.home[1]) <= k*1.35;
        p.ox = anchored ? this.home[0] : clamp(x, S.l + k * .7, this.w * .45);
        p.oy = anchored ? this.home[1] : clamp(y, k, this.h - S.b - k * .7); this.ns.classList.add('on'); this.ns.style.left = p.ox + 'px'; this.ns.style.top = p.oy + 'px'; this.push(p); return; }
      if (this.lk && ![...this.f.values()].some(v => v.kind === 'l') && (e.target === this.nl || e.target === this.nz)) { p.kind = 'l'; this.f.set(p.id, p); this.lk.down?.(x, y, e.timeStamp); }
    }
    move(e) {
      const p = this.f.get(e.pointerId); if (!p) return; const x = e.clientX, y = e.clientY, dx = x - p.x, dy = y - p.y; p.x = x; p.y = y; if (p.kind === 's') {
        const length = Math.hypot(x-p.ox,y-p.oy), max = this.R*1.35;
        if (length > max && this.st.run !== false && !this.st.mode) {
          p.ox = clamp(x-(x-p.ox)*max/length, S.l+this.R, this.w*.42);
          p.oy = clamp(y-(y-p.oy)*max/length, this.R, this.h-S.b-this.R);
          this.ns.style.left = p.ox+'px'; this.ns.style.top = p.oy+'px';
        }
        return this.push(p);
      }
      if (p.kind === 'l') { this.lk.move?.(dx * (this.lk.sens || 1), dy * (this.lk.sens || 1), x, y); return; } const q = p.b && this.b[p.b]; if (q?.a.drag) { if (q.a.drag === true) this.lk?.move?.(dx * (this.lk.sens || 1), dy * (this.lk.sens || 1), x, y); else q.a.drag(dx, dy, x - p.x0, y - p.y0); return; } if (q?.a.hold) return;
      const id = this.at(x, y); if (id && id !== p.b && !this.b[id].a.hold && !this.b[id].top) { if (p.b) this.lift(p.b, e.timeStamp, true); this.press(p, id, e.timeStamp); }   // a thumb may slide from one button to the next
    }
    up(e, cancel) {
      const p = this.f.get(e.pointerId); if (!p) return; const t = e.timeStamp || performance.now(); if (p.kind === 's') { this.sid = null; this.rest(!cancel && this.lockOn); } else if (p.kind === 'b') { if (p.b) this.lift(p.b, t, cancel); } else { this.lk.up?.(p.x, p.y, t, !!cancel); if (!cancel && t - p.t < 260 && Math.hypot(p.x - p.x0, p.y - p.y0) < 10) this.lk.tap?.(p.x, p.y); } this.f.delete(p.id);
    }
    push(p) {
      const s = this.stick, o = this.st, R = this.R; let x = (p.x - p.ox) / R, y = (p.oy - p.y) / R, l = Math.hypot(x, y); const far = l;
      if (o.mode === 'x') { y = 0; l = Math.abs(x); } else if ((o.mode === 4 || o.mode === 8) && l > 0) { const n = Math.PI * 2 / o.mode, a = Math.round(Math.atan2(y, x) / n) * n; x = Math.cos(a) * l; y = Math.sin(a) * l; } if (l > 1) { x /= l; y /= l; l = 1; }
      this.nk.style.transform = `translate(${(x * R * 0.78).toFixed(1)}px,${(-y * R * 0.78).toFixed(1)}px)`; const d = 0.12, k = l < d ? 0 : (l - d) / (1 - d) / l; s.x = Math.abs(x * k) < 1e-3 ? 0 : x * k; s.y = Math.abs(y * k) < 1e-3 ? 0 : y * k; s.on = k > 0; s.run = o.run !== false && far > 1.08; const lock = !!o.lock && far > 2 && y > 0.85; if (lock !== this.lockOn) { this.lockOn = lock; this.ns.classList.toggle('lock', lock); if (lock) buzz(14); } this.ns.classList.toggle('run', s.run); o.move?.(s);
    }
    lockOff() { if (this.lockOn) { this.lockOn = false; this.ns.classList.remove('lock'); } }
    rest(keep) { const s = this.stick; if (!this.ns) return; if (!keep) this.lockOff(); s.x = 0; s.y = keep ? 1 : 0; s.run = s.on = !!keep; this.ns.classList.remove('on'); this.ns.classList.toggle('run', !!keep); this.nk.style.transform = ''; this.ns.style.left = this.home[0] + 'px'; this.ns.style.top = this.home[1] + 'px'; this.st.move?.(s); }
    release() { const t = performance.now(); for (const k in this.b) this.drop(k); for (const p of this.f.values()) if (p.kind === 'l') this.lk.up?.(p.x, p.y, t, true); this.f.clear(); this.sid = null; this.rest(false); }
    dispose() { this.release(); for (const [t, e, f] of this.L) t.removeEventListener(e, f); pads.delete(this); this.el.remove(); }
  }
  // The same framing and pixel budget for every sports renderer. Keep the
  // original adaptive minimum available when a phone starts missing frames.
  const phoneWide = (w, h) => coarse.matches && navigator.maxTouchPoints > 0 && w > h && h <= 540 && Math.min(screen.width, screen.height) < 600;
  function sportsView(stage, w, h, base, scale) {
    const phone = phoneWide(w, h);
    stage.camera.zoom = 1;
    stage.phoneWide = phone;
    if (!phone) return base * scale;
    const cap = Math.min(devicePixelRatio || 1, Math.sqrt(1350000 / (w * h)), stage.phoneDensity || 1.65);
    return base * scale + Math.max(0, cap - base) * Math.max(0, 2 * scale - 1);
  }
  function tunePhone(stage, dt) {
    if (!stage.phoneWide || document.hidden || dt <= 0 || dt > .12) return;
    const d = stage.phoneDensity || 1.65;
    stage.phoneTime = (stage.phoneTime || 0) + dt;
    stage.phoneFrames = (stage.phoneFrames || 0) + 1;
    if (stage.phoneTime < 1.5) return;
    const fps = stage.phoneFrames / stage.phoneTime;
    stage.phoneFrames = stage.phoneTime = 0;
    if (fps < 55) {
      stage.phoneCalm = 0;
      stage.phoneDensity = Math.max(1, d - .35);
    } else if (fps >= 58 && (stage.resScale || stage.res || 1) === 1) {
      stage.phoneCalm = (stage.phoneCalm || 0) + 1;
      if (stage.phoneCalm >= 3) {
        stage.phoneCalm = 0;
        stage.phoneDensity = Math.min(2, d + .175);
      }
    } else stage.phoneCalm = 0;
    if ((stage.phoneDensity || 1.65) !== d) stage.resize();
  }
  /** Can this chip draw into the bright-light pictures the glow needs? Some phones say yes and then show black. */
  let hdrOk;
  function hdr() {
    if (hdrOk !== undefined) return hdrOk; hdrOk = false;
    try {
      const g = document.createElement('canvas').getContext('webgl2'); if (!g) return false;
      if (g.getExtension('EXT_color_buffer_float') || g.getExtension('EXT_color_buffer_half_float')) {
        const t = g.createTexture(), f = g.createFramebuffer(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA16F, 8, 8, 0, g.RGBA, g.HALF_FLOAT, null);
        g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); hdrOk = g.checkFramebufferStatus(g.FRAMEBUFFER) === g.FRAMEBUFFER_COMPLETE;
        const c = g.createRenderbuffer(), d = g.createRenderbuffer(); g.bindRenderbuffer(g.RENDERBUFFER, c); g.renderbufferStorageMultisample(g.RENDERBUFFER, 2, g.RGBA16F, 8, 8); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.RENDERBUFFER, c);
        g.bindRenderbuffer(g.RENDERBUFFER, d); g.renderbufferStorageMultisample(g.RENDERBUFFER, 2, g.DEPTH24_STENCIL8, 8, 8); g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_STENCIL_ATTACHMENT, g.RENDERBUFFER, d);
        hdrOk = hdrOk && g.checkFramebufferStatus(g.FRAMEBUFFER) === g.FRAMEBUFFER_COMPLETE && !g.getError();
      }
      g.getExtension('WEBGL_lose_context')?.loseContext();
    } catch { hdrOk = false; }
    return hdrOk;
  }
  globalThis.NitaPad = { device, hdr, phoneWide, sportsView, tunePhone, icon: svg, icons: Object.keys(I), enter, play, get turned() { return !cover.hidden; }, onchange(f) { subs.add(f); return () => subs.delete(f); }, create: (o) => new Pad(o), size };
  detect();
})();
