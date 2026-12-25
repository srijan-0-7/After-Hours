// Fingers in the hall: a floating stick for the feet, a drag anywhere else to aim, and one button for every stroke. They make the same time-stamped edges as the mouse and keys.
import { el } from './dom.js';
import { BIT } from '../core/base.js';
const NitaPad = globalThis.NitaPad, SWEET = [0.7, 0.9]; export const isTouch = () => NitaPad.device.touch; export { wide } from '../../cricket/ui/touch.js';
const WORDS = { tt: { rally: { a: ['topspin', 'Topspin'], b: ['push', 'Push'], c: ['block', 'Block'] }, serve: { a: ['topspin', 'Top serve'], b: ['push', 'Back serve'], c: ['ball', 'Float serve'] } }, bad: { rally: { a: ['smash', 'Smash'], b: ['netdrop', 'Drop'], c: ['clear', 'Clear'] }, serve: { a: ['clear', 'High serve'], b: ['netdrop', 'Low serve'] } } };
export class Touch {
  constructor(G) {
    this.G = G; const I = G.input, tt = this.tt = G.sport === 'tt', hold = (id, bit, more) => ({ id, icon: 'ball', label: id, hold: true, drag: true, down: (t) => I.edge(bit, true, t), up: (t) => I.edge(bit, false, t), ...more }), k = () => 1.7 * Math.min(1.7, 900 / innerWidth);
    this.pad = NitaPad.create({ root: G.root, stick: { run: false, move: (s) => { I.stick[0] = s.x; I.stick[1] = -s.y; } }, look: { move: (dx, dy) => { const q = k(); I.dx += dx * q; I.dy += dy * q; } },
      actions: [hold('a', BIT.A), hold('b', BIT.B), hold('c', BIT.C), tt ? { id: 's', icon: 'spin', label: 'Side spin', down: () => { I.spin = I.spin === -1 ? 0 : I.spin === 1 ? -1 : 1; } } : hold('j', BIT.J, { icon: 'jump', label: 'Jump' })],
      top: [{ id: 'pause', icon: 'pause', label: 'Pause', down: () => G.pause(true) }, { id: 'set', icon: 'list', label: 'Drill', down: () => { G.hud.n.tl.classList.toggle('open'); } }],
      layouts: { rally: { a: 'big', b: 'a0', c: 'a1', [tt ? 's' : 'j']: 'a2' }, serve: tt ? { a: 'big', b: 'a0', c: 'a1', s: 'a2' } : { b: 'big', a: 'a0' } } });
    this.turn = el('div', 'rk-turn', el('b', 'hm pri', 'TURN YOUR PHONE'), el('span', '', 'The court needs the wide view.'), el('button', 'rk-b c', { type: 'button', onclick: () => G.exit() }, 'Return to Campus')); this.turn.hidden = true; G.root.append(this.turn);
  }
  frame() {
    const G = this.G, P = this.pad, I = G.input, on = NitaPad.device.touch, play = on && G.state === 'play', drill = play && G.session?.id === 'practice'; if (I.touch !== on || !this.seen) { this.seen = true; I.touch = on; G.root.classList.toggle('touch', on); }
    if (play) {
      const s = G.world.s, me = s.pl[G.me], q = me?.sw, srv = s.srv === G.me && !G.world.cfg.free && (s.phase === 'serve' || s.phase === 'toss' || s.phase === 'ready'), W = WORDS[this.tt ? 'tt' : 'bad'][srv ? 'serve' : 'rally'], load = q && (q.k === 'load' || q.k === 'toss') ? q : null, R = G.ringAt;
      P.show().layout(srv ? 'serve' : 'rally').set('set', { hidden: !drill, on: G.hud.n.tl.classList.contains('open') });
      // the ring round a button closes as the ball arrives, and fills with the power of a serve
      for (const k in W) { const mine = load && load.b === BIT[k.toUpperCase()], ring = srv && !this.tt ? (mine && load.c != null ? load.c : null) : R && (!srv || mine) ? 1 - Math.min(1, Math.max(0, (R.k - 1) / 2.1)) : null; P.set(k, { icon: W[k][0], label: W[k][1], ring, zone: srv && !this.tt && ring != null ? SWEET : null, hot: srv && !this.tt ? ring > SWEET[0] && ring < SWEET[1] : !!R?.now }); }
      if (this.tt) { const v = I.spin || 0; P.set('s', { on: !!v, icon: v ? (v > 0 ? 'spinr' : 'spinl') : 'spin', label: v ? (v > 0 ? 'Spin right' : 'Spin left') : 'Side spin' }); }
    } else P.hide();
    const up = on && NitaPad.device.kind === 'phone' && innerHeight > innerWidth * 1.05; this.turn.hidden = !up; if (up && play && !G.online) G.pause(true);
  }
  dispose() { this.pad.dispose(); this.turn.remove(); this.G.root.classList.remove('touch'); }
}
