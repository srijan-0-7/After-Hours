// Fingers on the court: a floating stick to run, the rest of the picture to look, and an arc of buttons that changes with the ball. They press the same keys as the keyboard.
import { DUO_IDS } from '../net/protocol.js';
import { DECLARE } from '../modes/duo.js';
import { HOOPS } from '../core/config.js';
const NitaPad = globalThis.NitaPad, TEAM = new Set([...DUO_IDS, 'twovtwo']), AGAIN = new Set(['free', 'training', 'horse', 'rush']), FLICK = 20;
export const isTouch = () => NitaPad.device.touch;
const node = (tag, cls, text = '') => { const n = document.createElement(tag); n.className = cls; n.textContent = text; return n; };
export class Touch {
  constructor(G) {
    this.G = G; const I = G.input, press = (k, d) => { if (I.live || !d) I.press(I.bind(k), d, false); }, hold = (k) => ({ down: () => press(k, true), up: () => press(k, false) }); this.zone = [0, 0]; this.move = null; this.hand = 1;
    // Dribble: a tap crosses over to the other hand, a flick picks the move
    const dribble = (k) => { this.move = k; press(k, true); };
    this.pad = NitaPad.create({ root: G.root, stick: { move: (s) => { I.stick[0] = s.x; I.stick[1] = s.y; I.stick[2] = s.run; } }, look: { move: (dx, dy) => { const k = 390 / Math.max(320, Math.min(510, innerHeight)); I.turn(dx * 2.45 * k, dy * 1.94 * k); } }, actions: [
      { id: 'shoot', icon: 'shoot', label: 'Shoot', hold: true, ...hold('shoot') }, { id: 'jump', icon: 'jump', label: 'Jump', ...hold('jump') }, { id: 'guard', icon: 'guard', label: 'Guard', hold: true, drag: true, ...hold('protect') }, { id: 'pass', icon: 'pass', label: 'Pass', ...hold('pass') },
      { id: 'lob', icon: 'lob', label: 'Lob', down: () => { press('lob', true); press('pass', true); }, up: () => { press('pass', false); press('lob', false); } },
      { id: 'dribble', icon: 'move', label: 'Dribble', hold: true, down: () => { this.move = null; }, drag: (dx, dy, x, y) => { if (!this.move && Math.hypot(x, y) > FLICK) dribble(Math.abs(x) > Math.abs(y) ? (x < 0 ? 'dribbleLeft' : 'dribbleRight') : y > 0 ? 'stepback' : 'spin'); }, up: (t, off) => { if (!this.move && !off) dribble(this.hand > 0 ? 'dribbleLeft' : 'dribbleRight'); if (this.move) press(this.move, false); } }],
    top: [{ id: 'pause', icon: 'pause', label: 'Pause', down: () => { if (G.state === 'replay') G.endReplay(); else G.onInput('pause'); } }, { id: 'again', icon: 'reset', label: 'Reset ball', down: () => G.onInput('key', I.bind('reset')) }],
    layouts: { attack: { shoot: 'big', guard: 'a0', dribble: 'a1', jump: 'a2' }, teamAttack: { shoot: 'big', pass: 'a0', dribble: 'a1', jump: 'a2', lob: 'b0', guard: 'b1' }, defend: { shoot: 'big', guard: 'a0', jump: 'a2' }, none: {} } });
    this.el = node('div', 'tc'); const calls = this.calls = node('div', 'tc-c'); DECLARE.slice(0, 9).forEach((k, i) => { const b = node('button', 'tc-b', k); b.type = 'button'; b.addEventListener('pointerdown', (e) => { e.preventDefault(); G.declare(i); }); calls.append(b); });
    const t = this.turn = node('div', 'tc-turn'), out = node('button', 'tc-out', 'Return to Campus'); out.type = 'button'; out.addEventListener('click', () => G.exit()); t.append(node('b', '', 'Turn your phone'), node('span', '', 'The court needs the wide view.'), out); this.el.append(calls, t); G.root.append(this.el);
  }
  frame(me) {
    const G = this.G, P = this.pad, on = NitaPad.device.touch, play = on && G.state === 'play', replay = on && G.state === 'replay', ball = !!me && me.ball >= 0, team = TEAM.has(G.modeId); if (G.input.touch !== on) { G.input.touch = on; G.root.classList.toggle('touch', on); }
    if (me?.hand) this.hand = me.hand; if (play || replay) P.show(); else P.hide(); this.calls.hidden = !(play && G.modeId === 'trick');
    if (play || replay) {
      P.layout(replay ? 'none' : ball || me?.shot ? (team ? 'teamAttack' : 'attack') : 'defend').set('pause', { icon: replay ? 'skip' : 'pause', label: replay ? 'Skip' : 'Pause' }).set('again', { hidden: !(play && AGAIN.has(G.modeId)) });
      const s = ball ? me.shot : null, live = s && s.type !== 'dunk', w = live ? Math.max(0.03, Math.min(0.6, s.win / s.T)) : 0, u = live ? Math.min(1, s.t / s.T / 2) : null; if (live) { this.zone[0] = 0.5 - w / 2; this.zone[1] = 0.5 + w / 2; }
      // a thumb cannot aim like a mouse: while the shot is held the view turns smoothly to the rim, and the timing stays the player's own
      const now = performance.now(), h = play && s && G.input.live && HOOPS[s.hoop]; if (h) { const I = G.input, k = 1 - Math.exp(-Math.min(50, now - this.last) / 90), dx = h.x - me.x, dz = h.z - me.z, a = Math.atan2(-dx, -dz) - I.yaw; I.yaw += Math.atan2(Math.sin(a), Math.cos(a)) * k; I.pitch += (Math.atan2(h.y - me.y - me.eye, Math.hypot(dx, dz)) - I.pitch) * k; } this.last = now;
      const mine = ball || !!me?.shot; P.set('shoot', { icon: mine ? 'shoot' : 'steal', label: mine ? 'Shoot' : 'Steal', ring: u, zone: live ? this.zone : null, hot: live && u >= this.zone[0] && u <= this.zone[1] }).set('jump', { icon: mine ? 'jump' : 'block', label: mine ? 'Jump' : 'Block' }).set('guard', { label: mine ? 'Shield' : 'Guard' });
    }
    const up = on && NitaPad.device.kind === 'phone' && innerHeight > innerWidth * 1.05; this.turn.hidden = !up; if (up && play && !G.online) G.pause(); // held upright the court is covered, so the game waits
  }
  dispose() { this.pad.dispose(); this.el.remove(); this.G.root.classList.remove('touch'); }
}
