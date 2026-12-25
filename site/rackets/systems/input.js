// Mouse and keyboard as time-stamped edges, so a stroke starts at the moment of the click and not at the next frame.
import { BIT, STROKES } from '../core/base.js';
export const KEYS = { tt: { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', third: 'Space', alt: 'ShiftLeft', spinL: 'KeyQ', spinR: 'KeyE', guide: 'KeyT', card: 'Tab', next: 'Enter' }, bad: { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', third: 'KeyF', alt: 'ShiftLeft', guide: 'KeyT', card: 'Tab', next: 'Enter' } };
export const KEYNAMES = { up: 'Forward', down: 'Back', left: 'Left', right: 'Right', third: 'Third stroke', alt: 'Third stroke with the left button', jump: 'Jump', spinL: 'Sidespin left', spinR: 'Sidespin right', guide: 'Guide on or off', card: 'Match numbers', next: 'Skip' };
const EDGE = { third: BIT.C, jump: BIT.J };
export class Input {
  constructor(el, sport, { keys = {}, onKey, onLock } = {}) {
    this.el = el; this.sport = sport; this.keys = { ...KEYS[sport], ...keys }; this.bits = 0; this.q = []; this.dx = this.dy = 0; this.on = false; this.onKey = onKey; this.onLock = onLock; this.L = []; this.held = new Set(); this.stick = [0, 0]; this.left = BIT.A;
    const l = (t, e, f, o) => { t.addEventListener(e, f, o); this.L.push([t, e, f, o]); };
    l(el, 'pointerdown', (e) => { if (!this.on || e.pointerType === 'touch') return; if (e.button === 0) { this.left = this.held.has('alt') ? BIT.C : BIT.A; this.edge(this.left, true, e.timeStamp); } else if (e.button === 2) this.edge(BIT.B, true, e.timeStamp); if (!this.locked) this.lock(); });
    l(window, 'pointerup', (e) => { if (e.pointerType === 'touch') return; if (e.button === 0) this.edge(this.left, false, e.timeStamp); else if (e.button === 2) this.edge(BIT.B, false, e.timeStamp); });
    l(window, 'pointermove', (e) => { if (e.pointerType === 'touch' || !this.on || !(this.locked || this.free)) return; this.dx += e.movementX; this.dy += e.movementY; });
    l(el, 'contextmenu', (e) => e.preventDefault()); l(document, 'pointerlockchange', () => { this.locked = document.pointerLockElement === el; this.onLock?.(this.locked); });
    l(window, 'keydown', (e) => { if (this.capture) { e.preventDefault(); e.stopPropagation(); const f = this.capture; this.capture = null; f(e.code); return; } const k = this.name(e.code); if (e.code === 'Escape' || (k && this.on)) { e.preventDefault(); e.stopPropagation(); if (e.repeat) return; if (k) this.held.add(k); if (EDGE[k]) this.edge(EDGE[k], true, e.timeStamp); this.onKey?.(e.code === 'Escape' ? 'pause' : k, true); } }, true);
    l(window, 'keyup', (e) => { const k = this.name(e.code); if (!k) return; this.held.delete(k); if (EDGE[k]) this.edge(EDGE[k], false, e.timeStamp); this.onKey?.(k, false); }, true); l(window, 'blur', () => this.clear());
  }
  name(code) { const c = code === 'ShiftRight' ? 'ShiftLeft' : code === 'ArrowUp' ? this.keys.up : code === 'ArrowDown' ? this.keys.down : code === 'ArrowLeft' ? this.keys.left : code === 'ArrowRight' ? this.keys.right : code; for (const k in this.keys) if (this.keys[k] === c) return k; }
  edge(bit, down, t) { if (this.on || !down) this.q.push({ bit, down, t }); }
  /** Movement: [right, back], from the keys or the thumb stick. */
  move() { const h = this.held, x = (h.has('right') ? 1 : 0) - (h.has('left') ? 1 : 0), z = (h.has('down') ? 1 : 0) - (h.has('up') ? 1 : 0); return x || z ? [x, z] : this.stick; }
  side() { return (this.held.has('spinR') ? 1 : 0) - (this.held.has('spinL') ? 1 : 0) || this.spin || 0; }
  lock() { if (this.touch || globalThis.NitaPad?.device?.touch) { this.free = true; return; } try { const r = this.el.requestPointerLock?.({ unadjustedMovement: true }); r?.catch?.(() => { try { this.el.requestPointerLock()?.catch?.(() => { this.free = true; }); } catch { this.free = true; } }); } catch { this.free = true; } }
  unlock() { if (document.pointerLockElement === this.el) document.exitPointerLock(); }
  clear() { this.onClear?.(); this.bits = 0; this.q.length = 0; this.dx = this.dy = 0; this.held.clear(); this.stick = [0, 0]; }
  /** Buttons for the tick that ends at real time `end`; f = where in the tick the last stroke button changed (0..1). */
  take(end, ms) { let f = 1, n = 0; while (n < this.q.length && this.q[n].t <= end + 0.01) { const e = this.q[n], held = this.bits & e.bit; if (n > 0 && this.q[n - 1].bit === e.bit) break; if (e.down) this.bits |= e.bit; else this.bits &= ~e.bit; if ((e.bit & STROKES) && !!held !== e.down) f = Math.min(1, Math.max(0, 1 - (end - e.t) / ms)); n++; } if (n) this.q.splice(0, n); return { b: this.bits, f }; }
  dispose() { this.unlock(); for (const [t, e, f, o] of this.L) t.removeEventListener(e, f, o); this.L.length = 0; }
}
