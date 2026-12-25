// The ladder and the hidden finale. Both are built from the ordinary modes; no special rules for the opponent.
import { DT } from '../core/config.js';
import { ACCENT, HOOP0, inFlight, isThree, Mode, regions, statOf } from './base.js';
import { OneVOne } from './onevone.js';
import { Buzzer } from './solo.js';
import { LADDER, profile } from '../ai/profiles.js';

/** Wraps one mode at a time and passes everything through. */
class Relay extends Mode {
  use(sub) { this.sub = sub; this.s.sub = sub.s; this.s.phase = 'live'; sub.start(); }
  locks(pid) { return this.sub ? this.sub.locks(pid) : 0; }
  info(pid) { return this.sub ? this.sub.info(pid) : super.info(pid); }
  pre(cmds) { if (this.sub) this.sub.pre(cmds); }
  scene(pid) { return this.sub ? this.sub.scene(pid) : null; }
  post(events) { this.out = []; const m = this.s.msg; if (m && (m.t -= DT) <= 0) this.s.msg = null; if (this.s.done || !this.sub) return; this.sub.post(events); this.bots = this.sub.bots; for (const e of this.sub.out) if (e.type !== 'win' && e.type !== 'lose') this.out.push(e); if (this.sub.done) this.closed(); }
}

export class King extends Relay {
  setup() { const o = this.opts, r = LADDER.includes(o.rival) ? o.rival : LADDER[0]; Object.assign(this.s, { rival: r, rung: LADDER.indexOf(r) + 1 }); }
  start() { const o = this.opts, r = this.s.rival; this.use(new OneVOne('onevone', this.w, { ...o, rival: r, title: 'KING OF THE COURT · RUNG ' + this.s.rung })); this.bots = this.sub.bots; this.out = this.sub.out; }
  closed() { const s = this.s; s.won = this.sub.s.winner === 0; if (s.won) this.emit('unlock', { id: s.rival, reward: profile(s.rival).reward }); this.end(s.won ? 'win' : 'loss'); }
  hud(pid) { const h = this.sub.hud(pid); h.note = 'RUNG ' + this.s.rung + ' OF 8 · ' + h.note; return h; }
  result(pid = 0) { const s = this.s, r = this.sub.result(pid), next = LADDER[s.rung] || null; r.outcome = s.won ? s.rung === 8 ? 'KING OF THE COURT' : 'RUNG CLEARED' : r.outcome; if (s.won) { r.cleared = s.rival; r.next = next; r.notes = [next ? 'Next up: ' + profile(next).name : 'Nobody left on the ladder.']; r.records.push({ board: 'king', value: s.rung, detail: 'Beat ' + profile(s.rival).name + ' ' + r.score }); } return r; }
}

const deg = (a, d) => [Math.sin(a / 57.29578) * d, HOOP0.z + Math.cos(a / 57.29578) * d];
export const FIVE = [
  { name: 'THE LONG THREE', x: deg(0, 9)[0], z: deg(0, 9)[1], need: () => true }, { name: 'BANK IT FROM THE WING', x: deg(-52, 5)[0], z: deg(-52, 5)[1], need: (e) => e.bank },
  { name: 'STEP-BACK THREE', x: deg(35, 6.3)[0], z: deg(35, 6.3)[1], r: 1.7, need: (e) => e.shot === 'stepback' && isThree(e.x, e.z) }, { name: 'CORNER, NOTHING BUT NET', x: 6.88, z: HOOP0.z + 0.35, need: (e) => e.swish }, { name: 'HALF COURT', x: 0, z: -0.35, need: () => true },
];
/** Five shots, a shared pocket of balls. */
export class ImpossibleFive extends Mode {
  setup() { Object.assign(this.s, { k: 0, balls: this.opts.balls || 20, used: 0, shot: -1, wait: 0, won: false }); this.draw(); }
  start() { this.noBalls(); this.leave(1); this.human(FIVE[0].x, FIVE[0].z); this.w.giveBall(0, this.ball('midnight').id); this.s.phase = 'ready'; this.s.t = 2; this.say(FIVE[0].name, 'acc', 2); }
  draw() { const F = FIVE[Math.min(4, this.s.k)]; this.sceneObj = { racks: [], markers: [{ x: F.x, z: F.z, r: F.r ? F.r - 0.4 : 0.7, color: ACCENT }], path: null, ghost: null }; }
  tick(events) {
    const s = this.s, w = this.w, p = w.player(0), b = w.s.balls[0], F = FIVE[s.k]; if (s.phase === 'ready') { if (this.countdown()) s.phase = 'live'; return; }
    for (const e of events) {
      if (e.type === 'release') { s.used++; s.shot = Math.hypot(e.x - F.x, e.z - F.z) < (F.r || 1) ? e.shotId : -1; if (s.shot < 0) this.say('FROM THE RING ONLY', 'bad', 1.2); }
      else if (e.type === 'score' && e.shotId === s.shot) { s.shot = -1; if (!F.need(e)) { this.say('IT DROPPED, BUT NOT LIKE THAT', 'bad', 1.6); continue; } this.emit('basket', { pid: 0, points: 1 }); if (++s.k >= 5) { s.won = true; return this.end('win'); } this.say(FIVE[s.k].name, 'good', 2); this.draw(); }
    }
    const loose = b.owner < 0 && !inFlight(b) && !(b.st === 'shot' && b.p[1] > 2.6); s.wait = loose ? s.wait + DT : 0; if (s.wait > 0.6 && p.ball < 0 && p.grounded) { if (s.used >= s.balls) return this.end('loss'); s.shot = -1; w.giveBall(0, b.id); s.wait = 0; }
  }
  hud() { const s = this.s, k = Math.min(4, s.k); return { kind: 'world', score: s.k, max: 5, rack: s.balls - s.used, racks: s.balls, dots: FIVE.map((_, i) => (i < s.k ? 'made' : i === s.k ? 'next' : 'todo')), note: 'THE IMPOSSIBLE FIVE', objective: FIVE[k].name, message: this.message() }; }
  result() { const s = this.s; return this.resultBase(0, { title: 'THE IMPOSSIBLE FIVE', outcome: s.k + ' OF 5', tone: s.won ? 'win' : 'loss', score: s.k + ' / 5' }); }
}

const STAGES = ['THE DUEL', 'THE IMPOSSIBLE FIVE', 'THE LAST SECOND'];
export class Midnight extends Relay {
  setup() { Object.assign(this.s, { stage: Math.max(0, Math.min(2, (this.opts.stage || 1) - 1)), hold: 0, duel: '', five: 0, won: false, sum: [] }); }
  start() { this.out = []; this.enter(this.s.stage); }
  enter(n) {
    const s = this.s, o = this.opts, w = this.w; s.stage = n; if (n === 0) { this.use(new OneVOne('onevone', w, { ...o, rival: 'legend', target: 11, first: 0 })); }
    else if (n === 1) this.use(new ImpossibleFive('five', w, o)); else this.use(new Buzzer('buzzer', w, { ...o, guard: 'legend', scenario: 'down1', goal: 1, tries: 3 }));
    this.bots = this.sub.bots; this.out.push(...this.sub.out); this.emit('stage', { n: n + 1, title: STAGES[n] }); this.sub.say(STAGES[n], 'acc', 2.5);
  }
  closed() { const s = this.s, q = this.sub, won = s.stage === 0 ? q.s.winner === 0 : s.stage === 1 ? q.s.won : q.s.streak >= 1; s.sum.push({ stage: STAGES[s.stage], won, score: String(q.result(0).score), st: q.s.stats }); if (!won) return this.end('loss'); if (s.stage === 2) { s.won = true; this.emit('unlock', { id: 'legend', reward: profile('legend').reward }); return this.end('win'); } this.enter(s.stage + 1); }
  hud(pid) { const h = this.sub.hud(pid); if (h.kind === 'match') h.note = 'STAGE 1 OF 3 · FIRST TO 11'; return h; }
  result() {
    const s = this.s, all = s.sum.map((q) => q.st), shots = all.flatMap((t) => t.shots.filter((q) => q.pid === 0)), made = shots.filter((q) => q.made), reg = {}; for (const t of all) { const r = regions(t, 0); for (const k in r) { const g = reg[k] || (reg[k] = { made: 0, att: 0 }); g.made += r[k].made; g.att += r[k].att; } } const long = made.reduce((m, q) => Math.max(m, q.dist), 0), n = s.sum.filter((q) => q.won).length;
    return { title: 'MIDNIGHT LEGEND', outcome: s.won ? 'A CAMPUS LEGEND' : 'THE LIGHTS GO OUT', tone: s.won ? 'win' : 'loss', score: n + ' / 3', stats: [...s.sum.map((q) => ({ label: q.stage[0] + q.stage.slice(1).toLowerCase(), value: q.score, accent: q.won })), { label: 'Field goals', value: made.length + '/' + shots.length }, { label: 'Best streak', value: Math.max(0, ...all.map((t) => statOf(t, 0).best)) }], notes: s.won ? [] : ['Reached stage ' + (s.stage + 1) + ' of 3.'], shots, regions: reg, ...(s.won ? { cleared: 'legend' } : {}), records: [...(long ? [{ board: 'longest', value: long, detail: 'Midnight Legend' }] : []), ...(s.won ? [{ board: 'king', value: 8, detail: 'Beat the Midnight Legend' }] : [])] };
  }
}
