// Keyboard + mouse to simulation commands. Remappable, pointer-lock aware, removes every listener on dispose.
import { ACT, BTN } from '../core/config.js';

export const DEFAULT_KEYS = Object.freeze({
  forward: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', jump: 'Space', sprint: 'ShiftLeft', dribbleLeft: 'KeyQ', dribbleRight: 'KeyE', pass: 'KeyF',
  behind: 'KeyR', legs: 'KeyC', stepback: 'KeyX', spin: 'KeyV', hesi: 'KeyZ', inout: 'KeyT', stance: 'ControlLeft', stanceAlt: 'KeyG', lob: 'AltLeft', scoreboard: 'Tab', replay: 'KeyB', heatmap: 'KeyM', reset: 'KeyN', pause: 'Escape', shoot: 'Mouse0', protect: 'Mouse2',
});
const ONE = { dribbleLeft: ACT.LEFT, dribbleRight: ACT.RIGHT, pass: ACT.PASS, behind: ACT.BEHIND, legs: ACT.LEGS, stepback: ACT.STEPBACK, spin: ACT.SPIN, hesi: ACT.HESI, inout: ACT.INOUT };

export class Input {
  constructor(el, settings, on) {
    this.el = el; this.s = settings; this.on = on; this.down = new Set(); this.yaw = 0; this.pitch = 0; this.act = 0; this.live = false; this.locked = false; this.tap = 0; this.lockT = 0; this.touch = false; this.stick = [0, 0, false];
    this.cmd = { mx: 0, mz: 0, yaw: 0, pitch: 0, b: 0, a: 0 }; this.L = [];
    const add = (t, e, f, o) => { t.addEventListener(e, f, o); this.L.push([t, e, f, o]); };
    add(window, 'keydown', (e) => this.key(e, true), true); add(window, 'keyup', (e) => this.key(e, false), true);
    add(el, 'mousedown', (e) => this.mouse(e, true)); add(window, 'mouseup', (e) => this.mouse(e, false), true);
    add(document, 'mousemove', (e) => { if (!this.live || !this.locked) return; const k = 0.0021 * this.s.sensitivity; if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return; this.yaw -= e.movementX * k; this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - e.movementY * k * (this.s.invertY ? -1 : 1))); });
    add(document, 'pointerlockchange', () => { const was = this.locked; this.locked = document.pointerLockElement === el; if (was && !this.locked) { this.clear(); if (this.mine) this.mine = false; else this.on('unlock'); } else if (this.locked) this.mine = false; });
    add(document, 'pointerlockerror', () => this.on('lockfail'));
    add(window, 'blur', () => { this.clear(); this.on('blur'); }); add(document, 'visibilitychange', () => { if (document.hidden) { this.clear(); this.on('blur'); } });
    add(el, 'contextmenu', (e) => e.preventDefault());
    add(window, 'beforeunload', (e) => { if (this.live && this.locked) { e.preventDefault(); e.returnValue = ''; } }); // Ctrl (stance) + W would close the tab
  }
  bind(name) { return this.s.keys[name] || DEFAULT_KEYS[name]; }
  has(name) { return this.down.has(this.bind(name)); }
  key(e, d) {
    if (!this.live) return; const t = e.target; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
    e.stopImmediatePropagation(); if (!/^F\d+$/.test(e.code)) e.preventDefault(); this.press(e.code, d, e.repeat);
  }
  mouse(e, d) { if (!this.live) return; if (d && !this.locked) { this.lock(); return; } if (this.locked) e.preventDefault(); this.press('Mouse' + e.button, d, false); }
  press(code, d, rep) {
    if (!d) { this.down.delete(code); return; } if (rep) return; this.down.add(code);
    for (const n in ONE) if (this.bind(n) === code) this.act = ONE[n];
    if (code === this.bind('shoot')) this.tap = 2; // a click shorter than one tick still counts
    if (code === this.bind('pause')) this.on('pause'); else if (code === this.bind('replay')) this.on('replay'); else this.on('key', code);
  }
  /** A finger on the picture. */
  turn(dx, dy) { if (!this.live) return; const k = 0.0021 * this.s.sensitivity; this.yaw -= dx * k; this.pitch = Math.max(-1.45, Math.min(1.45, this.pitch - dy * k * (this.s.invertY ? -1 : 1))); }
  lock() { if (this.locked || this.touch || globalThis.NitaPad?.device?.touch) return; try { const r = this.el.requestPointerLock({ unadjustedMovement: true }); if (r && r.catch) r.catch(() => { try { const q = this.el.requestPointerLock(); if (q && q.catch) q.catch(() => {}); } catch { /* denied */ } }); } catch { /* denied */ } }
  unlock() { if (document.pointerLockElement === this.el) { this.mine = true; document.exitPointerLock(); } } // our own release is not the player pressing Esc
  start(yaw, pitch = 0) { this.live = true; this.yaw = yaw; this.pitch = pitch; this.clear(); }
  /** Ignore input but keep the mouse, for a restart in place. */
  halt() { this.live = false; this.clear(); }
  stop() { this.live = false; this.clear(); this.unlock(); }
  clear() { this.down.clear(); this.act = 0; this.tap = 0; }
  /** One command per simulation tick. `hasBall` resolves the buttons that mean different things on offence and defence. */
  sample(hasBall) {
    const c = this.cmd; c.mx = (this.has('right') ? 1 : 0) - (this.has('left') ? 1 : 0); c.mz = (this.has('forward') ? 1 : 0) - (this.has('back') ? 1 : 0); if (this.stick[0] || this.stick[1]) { c.mx = this.stick[0]; c.mz = this.stick[1]; } c.yaw = this.yaw; c.pitch = this.pitch; let b = 0;
    if (this.has('shoot') || this.tap > 0) b |= BTN.SHOOT; if (this.tap > 0) this.tap--;
    if (this.has('protect')) b |= hasBall ? BTN.PROTECT : BTN.STANCE; if (this.has('jump')) b |= BTN.JUMP; if (this.has('sprint') || this.stick[2]) b |= BTN.SPRINT;
    if (this.has('stance') || this.has('stanceAlt')) b |= BTN.STANCE; if (this.has('lob')) b |= BTN.LOB; c.b = b; c.a = this.act; this.act = 0; return c;
  }
  dispose() { this.stop(); for (const [t, e, f, o] of this.L) t.removeEventListener(e, f, o); this.L.length = 0; }
}
