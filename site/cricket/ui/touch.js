// Fingers in the middle: the stick points where the shot goes, and there is one button for every kind of stroke: hold it, let go as the ball arrives.
// Bowling: a drag places the ball, Bowl is held through the run-up. They make the same time-stamped edges and calls as the mouse and keys.
import { el, show, text } from './dom.js';
import { BIT } from '../sim/batter.js';
const NitaPad = globalThis.NitaPad, STROKE = 0.155, SPARE = 0, READ = 0.9, LATE = [0.88, 1]; // seconds a stroke takes, how much later the ring closes (0: green lights up early enough for a thumb to react), seconds the ring needs to close, its green part
export const isTouch = () => NitaPad.device.touch;
/** Full screen and sideways where the phone allows it. Must be called from a tap. */
export const wide = () => NitaPad.enter();
export class Touch {
  constructor(game) {
    const G = this.G = game, I = G.input, key = (k) => () => G.key(k, true), k = () => 1.9 * Math.min(1.6, 900 / innerWidth); this.fast = false; this.foot = 0; this.held = null;
    // a stroke is the hit button together with what kind of hit it is; the kind is let go a moment later, so it still counts when the bat comes down
    const stroke = (id, icon, label, bit = 0) => ({ id, icon, label, hold: true, drag: true, down: (t) => { this.held = id; if (bit) I.edge(bit, true, t); I.edge(BIT.HOLD, true, t); }, up: (t) => { this.held = null; I.edge(BIT.HOLD, false, t); if (bit) I.edge(bit, false, t + 50); } });
    this.pad = NitaPad.create({ root: G.root, stick: { run: false, move: () => {} }, look: { move: (dx, dy) => { const q = k(); I.dx += dx * q; I.dy += dy * q; } }, actions: [
      stroke('hit', 'drive', 'Hit'), stroke('loft', 'loft', 'Loft', BIT.LOFT), stroke('sweep', 'sweep', 'Sweep', BIT.SWEEP), stroke('scoop', 'scoop', 'Scoop', BIT.UNORTH),
      { id: 'block', icon: 'defend', label: 'Defend', down: (t) => I.edge(BIT.DEFEND, true, t), up: (t) => I.edge(BIT.DEFEND, false, t) },
      { id: 'back', icon: 'foot', label: 'Back', down: () => this.setFoot(2) }, { id: 'front', icon: 'foot', label: 'Front', down: () => this.setFoot(1) },
      { id: 'run', icon: 'run', label: 'Run', down: key('run') }, { id: 'return', icon: 'left', label: 'Go back', down: key('cancel') }, { id: 'dive', icon: 'dive', label: 'Dive', down: key('advance') }],
    top: [{ id: 'pause', icon: 'pause', label: 'Pause', at: 'right', down: () => G.pause(true) }],
    layouts: { bat: { hit: 'big', block: 'a0', sweep: 'a1', loft: 'a2', scoop: 'b1', back: 'l0', front: 'l2' }, run: { run: 'big', return: 'a0', dive: 'a2' }, none: {} } });
    this.ball = NitaPad.create({ root: G.root, look: this.pad.lk, actions: [
      { id: 'bowl', icon: 'bowl', label: 'Bowl', hold: true, drag: true, down: (t) => I.edge(BIT.HOLD, true, t), up: (t) => I.edge(BIT.HOLD, false, t) }, { id: 'less', icon: 'swingl', label: 'Swing −', down: key('sweep') }, { id: 'more', icon: 'swingr', label: 'Swing +', down: key('unorthodox') },
      { id: 'effort', icon: 'pace', label: 'Pace', down: (t) => { this.fast = !this.fast; I.edge(BIT.LOFT, this.fast, t); } }, { id: 'arm', icon: 'arm', label: 'Arm', down: () => G.key(G.bowl.arm > 0 ? 'left' : 'right', true) }, { id: 'field', icon: 'field', label: 'Field', down: key('leave') }],
    top: [{ id: 'pause', icon: 'pause', label: 'Pause', at: 'right', down: () => G.pause(true) }],
    layouts: { pick: { bowl: 'big', less: 'a0', more: 'a1', effort: 'a2', arm: 'b0', field: 'b3' }, go: { bowl: 'big' } } });
    this.tip = el('div', 'rc-tb-tip rc-ls'); this.turn = el('div', 'rc-tb-turn', el('b', 'rc-hm rc-c-pri', 'TURN YOUR PHONE'), el('span', '', 'Cricket needs the wide view.'), el('button', 'rc-b', { type: 'button', onclick: () => G.exit() }, 'Return to Campus')); this.el = el('div', 'rc-tch', this.tip, this.turn); G.root.append(this.el);
  }
  setFoot(f) { const I = this.G.input, t = performance.now(); this.foot = this.foot === f ? 0 : f; I.edge(BIT.FRONT, this.foot === 1, t); I.edge(BIT.BACK, this.foot === 2, t); }
  /** The input was cleared (new ball, pause): the toggles go up with it. */
  reset() { this.fast = false; this.foot = 0; this.held = null; }
  /** Hints written for keys, in the words on the buttons. */
  words(t) { return t.replace('· Q, ', '· Sweep, ').replace('· E, ', '· Scoop, ').replace('· S, Shift, ', '· Back, Loft, ').replace('· Shift, ', '· Loft, '); }
  /** What the HUD chips do. */
  act(a, v) {
    const G = this.G; if (G.state !== 'play') return; if (a === 'call') { const k = String(v).toUpperCase(); return G.key(/NO|BACK|WAIT/.test(k) ? 'cancel' : 'run', true); } if (G.role !== 'bowler' || !G.mode.s?.picking) return; if (a === 'style') G.style(v); else G.pick(a, v);
  }
  /** How far the ring has closed: 1 is the moment to let go. Only with the batting help on, like the help itself. */
  arrival(s) { const b = s.ball, p = s.batter; if (s.phase !== 'flight' || !b.live || b.v[2] < 3 || !(s.cfg.assist >= 0.35)) return null; const left = (p.z - 0.5 - b.p[2]) / b.v[2] - STROKE; return left > READ || left < -0.12 ? null : Math.min(1, 1 - (left + SPARE) / READ); }
  frame() {
    const G = this.G, P = this.pad, B = this.ball, on = NitaPad.device.touch, play = on && G.state === 'play', bat = play && G.role === 'striker', bowl = play && G.role === 'bowler', s = G.world?.s, live = s?.phase === 'live' && !s.ball0.dead, run = play && live && (bat || G.role === 'nonstriker'), pick = !!(bowl && G.mode.s?.picking);
    if (G.input.touch !== on || !this.seen) { this.seen = true; G.input.touch = on; G.root.classList.toggle('rc-touch', on); }
    if (bowl) { B.show().layout(pick ? 'pick' : 'go'); const t = G.release ?? null; B.set('bowl', { disabled: live, ring: s.phase === 'runup' ? t : null, zone: s.phase === 'runup' && G.good || null, hot: s.phase === 'runup' && G.good && t >= G.good[0] && t <= G.good[1] }).set('effort', { on: this.fast }).set('arm', { label: G.bowl.arm > 0 ? 'Right arm' : 'Left arm' }); } else B.hide();
    if (play && !bowl) {
      P.show().layout(run ? 'run' : bat && !live ? 'bat' : 'none').set('dive', { disabled: !s.run.on }).set('return', { disabled: bat && !s.run.on });
      if (bat) { P.set('back', { on: this.foot === 2 }).set('front', { on: this.foot === 1 }); const q = P.stick, r = this.arrival(s), h = this.held || 'hit'; if (q.on) { const to = Math.max(-2.95, Math.min(2.95, Math.atan2(q.x, q.y))); G.look.az += (to - G.look.az) * 0.3; } for (const id of HITS) P.set(id, { ring: id === h ? r : null, zone: id === h && r != null ? LATE : null, hot: id === h && r >= LATE[0] }); }
    } else P.hide();
    P.ns.hidden = P.nz.hidden = !bat || live; const up = on && NitaPad.device.kind === 'phone' && innerHeight > innerWidth * 1.05; show(this.turn, up); this.el.classList.toggle('rc-up', up); G.root.classList.toggle('rc-bowled', bowl && !pick); if (up && play && !G.online) G.pause(true);
    const few = play && (G.mode.s?.balls ?? 0) < 3; show(this.tip, few); this.tip.classList.toggle('rc-low', bowl); if (few) text(this.tip, bowl ? 'Drag to place the ball. Hold Bowl, let go in the green.' : G.role === 'nonstriker' ? 'Run, or Go back to return.' : 'The stick aims. Hold Hit, let go in the green.');
  }
  dispose() { this.pad.dispose(); this.ball.dispose(); this.el.remove(); this.G.root.classList.remove('rc-touch', 'rc-bowled'); }
}
const HITS = ['hit', 'loft', 'sweep', 'scoop'];
