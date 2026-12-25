// Facing overs in the middle: six real deliveries at a time, each a different question. Nothing here touches the ball after release.
import { rnd } from '../core/vec.js';
import { DELIVERIES } from '../bowling/deliveries.js';
// [delivery, pitching distance from the stumps (m), line outside middle stump (m, + = off side)]
const OVERS = [
  [['seam', 5.2, 0.32], ['outswing', 4.6, 0.12], ['inswing', 4.4, 0.24], ['bouncer', 10.0, 0.1], ['slower', 5.0, 0.2], ['yorker', 1.6, 0.04]],
  [['outswing', 5.2, 0.2], ['seam', 7.4, 0.45], ['offcutter', 5.8, 0.2], ['inswing', 3.4, 0.05], ['seam', 4.0, 0.1], ['wideyorker', 1.6, 0.55]],
  [['offbreak', 4.2, 0.32], ['flighted', 3.4, 0.3], ['arm', 4.2, 0.1], ['offbreak', 5.0, 0.35], ['topspin', 4.6, 0.15], ['quicker', 3.8, 0.08]],
];
export class Practice {
  constructor(world) { this.w = world; this.id = 'practice'; this.s = { runs: 0, wk: 0, balls: 0, dots: [], over: 0, faced: 0 }; }
  start() { this.queue(2.2); }
  queue(wait) { const s = this.s, w = this.w, [id, len, line] = OVERS[s.over % OVERS.length][s.balls % 6]; w.bowl({ id, len: len + (rnd(w.s) - 0.5) * 0.5, line: line + (rnd(w.s) - 0.5) * 0.08 }, wait); }
  next() { const s = this.w.s; if (s.phase === 'dead' && s.pt > 0.4) this.queue(1.0); else if (s.phase === 'ready') s.pt = Math.max(s.pt, s.readyT - 0.2); }
  role() { return 'striker'; }
  pre(P) { const s = this.w.s; if (s.phase === 'dead' && s.pt > 1.9) this.queue(1.7); return { 0: P?.[0] }; }
  post(events) {
    for (const e of events) if (e.type === 'result') {
      const s = this.s; if (s.balls === 6) { s.balls = 0; s.dots = []; }
      s.balls++; s.faced++; s.runs += e.runs; if (e.out) s.wk++; s.dots = [...s.dots, e.out ? 'W' : e.runs ? String(e.runs) : '.']; if (s.balls === 6) s.over++;
    }
  }
  hud() { const s = this.s, n = this.w.s.next, arm = this.w.s.cfg.arm > 0 ? 'RIGHT' : 'LEFT'; return { team: 'PRACTICE', score: `${s.runs}/${s.wk}`, overs: `${Math.floor(s.faced / 6)}.${s.faced % 6}`, batter: { name: 'YOU', runs: s.runs, balls: s.faced, onStrike: true }, bowler: { style: `${arm} ARM ${n && DELIVERIES[n.id].type === 'spin' ? 'SPIN' : 'FAST'}` }, dots: s.dots }; }
}
