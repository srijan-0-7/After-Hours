// Half-court game on hoop 0 for two sides of any size. Knows nothing about who controls the players.
// House rules: 1 point inside the arc, 2 behind it, clear past the arc after every change of possession.
import { BALL, COURT, DT } from '../core/config.js';
import { HOOP0, inFlight, isThree, LOCK, Mode, statOf, voidShot, yawTo } from './base.js';

const TOP_Z = HOOP0.z + COURT.ARC + 0.65, HALF_Z = 0.4, LOOSE_S = 7, CHECK_S = 1.6, DEAD_S = 1.5;
const other = (t) => (t ? 0 : 1);
// [x, distance from the rim line] for the 2nd and 3rd player of each side
const WINGS = [[-5.3, 4.4], [5.3, 4.4], [0, 2]];

export class OneVOne extends Mode {
  setup() {
    const o = this.opts; Object.assign(this.s, { target: o.target || 11, winBy2: o.winBy2 !== false, mitt: !!o.makeItTakeIt, shotMax: o.shotClock ?? 14, score: [0, 0], poss: o.first === 1 ? 1 : 0, mustClear: false, shot: 0, clock: o.clock > 0 ? o.clock : null, sudden: false, loose: 0, fly: null, next: 0, winner: -1, handler: [0, 0], log: [] });
  }
  /** Adds the human and one opponent when the world is empty; keeps the players it finds otherwise. */
  start() { const w = this.w; const P = this.opts.players; if (!w.s.players.length) { this.human(0, TOP_Z); if (Array.isArray(P) && P.length > 1) this.human(0, TOP_Z - 2, Math.PI, P[1].id ?? 1, 1); } if (w.s.players.length < 2) this.bot(1, this.opts.rival || 'fresher', 0, TOP_Z - 2); if (!w.s.balls.length) this.ball(); this.check(this.s.poss, true); }
  side(t) { return this.w.s.players.filter((p) => p.team === t); }
  points(e) { return e.loose || !isThree(e.x, e.z) ? 1 : 2; }

  check(team, first) {
    const s = this.s, w = this.w, b = w.s.balls[0], A = this.side(team), D = this.side(other(team)); s.phase = 'check'; s.t = first ? 3 : CHECK_S; s.poss = team; s.mustClear = false; s.shot = s.shotMax; s.fly = null; s.loose = 0; s.stats.on = true; s.stats.live = {}; s.stats.inHand = {};
    const n = s.handler[team]++ % A.length; for (const p of w.s.players) if (p.ball >= 0) w.drop(p);
    A.forEach((p, i) => { const k = (i - n + A.length) % A.length; if (!k) { w.place(p.id, 0, TOP_Z, 0); return; } const [x, z] = WINGS[(k - 1) % 3]; w.place(p.id, x, HOOP0.z + z, yawTo(x, HOOP0.z + z, 0, TOP_Z)); });
    D.forEach((p, i) => { const k = (i - n % D.length + D.length) % D.length; if (!k) { w.place(p.id, 0, TOP_Z - 1.9, Math.PI); return; } const [x, z] = WINGS[(k - 1) % 3], X = x * 0.78, Z = HOOP0.z + z * 0.8; w.place(p.id, X, Z, yawTo(X, Z, x, HOOP0.z + z)); });
    b.dead = false; b.oob = 0; w.giveBall(A[n].id, b.id); this.emit('checkball', { team, pid: A[n].id }); this.say('CHECK BALL', 'acc', s.t);
  }
  whistle(text, team) { this.emit('whistle', {}); this.emit('violation', { text }); this.say(text, 'bad', DEAD_S); this.dead(team); }
  dead(next) { const s = this.s; s.phase = 'dead'; s.t = DEAD_S; s.next = next; s.stats.on = false; }

  locks() { const s = this.s; return s.phase === 'check' ? LOCK.ALL : s.phase === 'dead' ? LOCK.NOBALL : 0; }
  info() { const s = this.s; return { possession: s.poss, shotClock: s.shotMax ? Math.max(0.01, s.shot) : 0, mustClear: s.mustClear, checking: s.phase !== 'live' && s.phase !== 'dead', dead: s.phase === 'dead', half: true, score: s.score }; }

  tick(events) {
    const s = this.s, w = this.w, b = w.s.balls[0];
    if (s.phase === 'check') { if (this.countdown()) s.phase = 'live'; return; }
    if (s.phase === 'dead') { if ((s.t -= DT) <= 0) this.check(s.next); return; }
    if (s.phase !== 'live') return;
    let line = null;
    for (const e of events) {
      if (e.type === 'release') { const t = w.player(e.player).team; s.fly = { id: e.shotId, legal: t === s.poss && !s.mustClear, inTime: s.clock === null || s.clock > 0 }; }
      else if (e.type === 'score') return this.basket(e);
      else if (e.type === 'rebound' && e.offensive && w.player(e.player).team === s.poss) s.shot = s.shotMax;
      else if (e.type === 'oob') line = e;
    }
    // the hands decide possession, once per tick
    const h = b.owner >= 0 ? w.player(b.owner) : null;
    if (h) { s.loose = 0; if (h.team !== s.poss) { s.poss = h.team; s.mustClear = true; s.shot = s.shotMax; } if (s.mustClear && h.grounded && isThree(h.x, h.z)) s.mustClear = false; } else s.loose += DT;
    const over = w.s.half && (h ? h.grounded && h.z > HALF_Z : b.p[1] < BALL.R + 0.02 && b.p[2] > HALF_Z);
    if (line || over) { const who = h || w.player(line ? line.player : b.last), t = who ? who.team : s.poss; if (h) statOf(s.stats, h.id).to++; return this.whistle(line ? 'OUT OF BOUNDS' : 'OVER THE HALF LINE', other(t)); }
    if (s.clock > 0) s.clock = Math.max(0, s.clock - DT);
    if (s.shotMax) { // a released shot stays live; it must touch iron or glass to save the possession
      s.shot = Math.max(0, s.shot - DT);
      if (s.shot <= 0 && !inFlight(b) && !(b.st === 'shot' && b.shot && (b.shot.rim || b.shot.board))) { statOf(s.stats, (h || this.side(s.poss)[0]).id).to++; return this.whistle('SHOT CLOCK VIOLATION', other(s.poss)); }
    }
    if (s.clock === 0 && !inFlight(b)) return this.horn(other(s.poss));
    if (s.loose > LOOSE_S) { this.emit('whistle', {}); this.say('HELD BALL', 'acc', DEAD_S); this.dead(s.poss); }
  }
  basket(e) {
    const s = this.s, p = this.w.player(e.player), f = s.fly && s.fly.id === e.shotId ? s.fly : null, t = e.loose || !p ? s.poss : p.team;
    if (!(f ? f.legal : t === s.poss && !s.mustClear)) { voidShot(s.stats, e.shotId); this.emit('whistle', {}); this.emit('violation', { text: 'NO BASKET · CLEAR THE BALL FIRST' }); this.say('NO BASKET · CLEAR THE BALL FIRST', 'bad', 2); return this.dead(other(t)); }
    if (f && !f.inTime) { voidShot(s.stats, e.shotId); this.say('AFTER THE BUZZER', 'bad', 2); return this.dead(other(t)); }
    const v = this.points(e); s.score[t] += v; if (p && p.team === t) statOf(s.stats, p.id).pts += v; s.log.push([e.tick, t, v]); this.emit('basket', { pid: e.player, team: t, points: v });
    this.say(e.dunk ? 'SLAM' : v === 2 ? '+2 FROM DEEP' : e.bank ? '+1 OFF THE GLASS' : '+1', 'good', 1.3);
    if (s.sudden || s.score[t] >= s.target && (!s.winBy2 || s.score[t] - s.score[other(t)] >= 2)) return this.finish(t);
    if (s.clock === 0) return this.horn(other(t)); this.dead(s.mitt ? t : other(t));
  }
  /** Time is up and nothing is in the air. */
  horn(next) { const s = this.s; this.emit('buzzer', {}); if (s.score[0] !== s.score[1]) return this.finish(s.score[0] > s.score[1] ? 0 : 1); s.clock = null; s.sudden = true; this.say('NEXT BASKET WINS', 'acc', 2); this.dead(next); }
  finish(t) { this.s.winner = t; this.end(this.teamOf(0) === t ? 'win' : 'loss'); }
  teamOf(pid) { const p = this.w.player(pid); return p ? p.team : 0; }
  names(t) { return this.side(t).map((p) => p.name).join(' & '); }

  hud(pid = 0) {
    const s = this.s, t = this.teamOf(pid);
    return { kind: 'match', you: s.score[t], rival: s.score[other(t)], youName: this.names(t), rivalName: this.names(other(t)), target: s.target, note: s.sudden ? 'NEXT BASKET WINS' : 'FIRST TO ' + s.target + (s.winBy2 ? ' · WIN BY 2' : ''), clock: s.clock, shotClock: s.shotMax && s.phase !== 'over' ? s.shot : null, objective: s.phase === 'live' && s.mustClear && s.poss === t ? 'CLEAR IT PAST THE ARC' : null, message: this.message() };
  }
  result(pid = 0) {
    const s = this.s, t = this.teamOf(pid), win = s.winner === t, a = statOf(s.stats, pid);
    return this.resultBase(pid, { title: this.opts.title || 'CAMPUS 1V1 · FINAL', outcome: s.winner < 0 ? 'UNFINISHED' : win ? 'VICTORY' : 'DEFEAT', tone: s.winner < 0 ? 'neutral' : win ? 'win' : 'loss', score: s.score[t] + ' – ' + s.score[other(t)], full: true, best: a.longest ? { label: 'LONGEST MAKE', text: 'Longest successful shot · ' + metres1(a.longest) } : null, notes: ['House rules: 1 point inside the arc, 2 behind it.'] });
  }
}
const metres1 = (x) => x.toFixed(1) + ' m';
