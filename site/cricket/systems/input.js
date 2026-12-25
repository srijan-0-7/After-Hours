// Mouse and keyboard as time-stamped edges, so a stroke starts at the moment of the click and not at the next frame.
import { BIT } from '../sim/batter.js';
export const KEYS = { front: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', loft: 'ShiftLeft', advance: 'Space', sweep: 'KeyQ', unorthodox: 'KeyE', duck: 'ControlLeft', leave: 'KeyF', run: 'KeyR', cancel: 'KeyX', look: 'KeyV', card: 'Tab', next: 'Enter' };
const HELD = { front: BIT.FRONT, back: BIT.BACK, left: BIT.LEFT, right: BIT.RIGHT, loft: BIT.LOFT, advance: BIT.ADVANCE, sweep: BIT.SWEEP, unorthodox: BIT.UNORTH, duck: BIT.DUCK, leave: BIT.LEAVE };
export class Input {
  constructor(el, { keys = {}, onKey, onLock } = {}) {
    this.el = el; this.keys = { ...KEYS, ...keys }; this.bits = 0; this.q = []; this.dx = this.dy = 0; this.on = false; this.onKey = onKey; this.onLock = onLock; this.L = [];
    const l = (t, e, f, o) => { t.addEventListener(e, f, o); this.L.push([t, e, f, o]); }, edge = (bit, down, t) => this.edge(bit, down, t);
    l(el, 'pointerdown', (e) => { if (!this.on || e.pointerType === 'touch' || e.target !== el && !e.target.dataset?.play) return; if (e.button === 0) edge(BIT.HOLD, true, e.timeStamp); else if (e.button === 2) edge(BIT.DEFEND, true, e.timeStamp); if (!this.locked) this.lock(); });
    l(window, 'pointerup', (e) => { if (e.pointerType === 'touch') return; if (e.button === 0) edge(BIT.HOLD, false, e.timeStamp); else if (e.button === 2) edge(BIT.DEFEND, false, e.timeStamp); });
    l(window, 'pointermove', (e) => { if (e.pointerType === 'touch' || !this.on || !(this.locked || this.free)) return; const m = e.getCoalescedEvents?.() || []; if (m.length > 1) for (const c of m) { this.dx += c.movementX; this.dy += c.movementY; } else { this.dx += e.movementX; this.dy += e.movementY; } });
    l(window, 'wheel', (e) => { if (this.on) { e.preventDefault(); this.onWheel?.(Math.sign(e.deltaY)); } }, { passive: false });
    l(el, 'contextmenu', (e) => e.preventDefault()); l(document, 'pointerlockchange', () => { this.locked = document.pointerLockElement === el; this.onLock?.(this.locked); });
    l(window, 'keydown', (e) => { if (this.capture) { e.preventDefault(); e.stopPropagation(); const f = this.capture; this.capture = null; f(e.code); return; } const k = this.name(e.code); if (e.code === 'Escape' || (k && this.on)) { e.preventDefault(); e.stopPropagation(); if (e.repeat) return; if (HELD[k]) edge(HELD[k], true, e.timeStamp); this.onKey?.(e.code === 'Escape' ? 'pause' : k, true); } }, true);
    l(window, 'keyup', (e) => { const k = this.name(e.code); if (!k) return; if (HELD[k]) edge(HELD[k], false, e.timeStamp); this.onKey?.(k, false); }, true); l(window, 'blur', () => this.clear());
  }
  name(code) { for (const k in this.keys) if (this.keys[k] === code || (this.keys[k] === 'ShiftLeft' && code === 'ShiftRight') || (this.keys[k] === 'ControlLeft' && code === 'ControlRight')) return k; }
  edge(bit, down, t) { if (this.on || !down) this.q.push({ bit, down, t }); }
  lock() { if (this.touch || globalThis.NitaPad?.device?.touch) { this.free = true; return; } try { const r = this.el.requestPointerLock?.({ unadjustedMovement: true }); r?.catch?.(() => { try { this.el.requestPointerLock()?.catch?.(() => { this.free = true; }); } catch { this.free = true; } }); } catch { this.free = true; } }
  unlock() { if (document.pointerLockElement === this.el) document.exitPointerLock(); }
  /** A button edge made by the game itself (mouse swipes). */
  press(bit, down) { this.q.push({ bit, down, t: performance.now() }); }
  clear() { this.onClear?.(); this.bits = 0; this.q.length = 0; this.dx = this.dy = 0; }
  // Buttons for the tick that ends at real time `end`; f = where in the tick the last bat button changed (0..1).
  take(end, ms) { let f = 1, n = 0; while (n < this.q.length && this.q[n].t <= end + 0.01) { const e = this.q[n]; const held = this.bits & e.bit; if (n > 0 && (e.bit === BIT.HOLD || e.bit === BIT.DEFEND) && this.q[n - 1].bit === e.bit) break; if (e.down) this.bits |= e.bit; else this.bits &= ~e.bit; if (e.bit === BIT.HOLD || e.bit === BIT.DEFEND) if (!!held !== e.down) f = Math.min(1, Math.max(0, 1 - (end - e.t) / ms)); n++; } if (n) this.q.splice(0, n); return { b: this.bits, f }; }
  dispose() { this.unlock(); for (const [t, e, f, o] of this.L) t.removeEventListener(e, f, o); this.L.length = 0; }
}
