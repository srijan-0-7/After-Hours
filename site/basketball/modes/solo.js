// Solo modes. Everything on the scoreboard comes from world events.
import { ACT, BALL, BTN, COURT, DT } from '../core/config.js';
import { ACCENT, feedMiss, GREEN, HOOP0, inFlight, isThree, LOCK, metres, Mode, onFloor, regions, statOf, yawTo } from './base.js';

const HZ = HOOP0.z, FT_Z = -(COURT.HL - COURT.FT), at = (deg, r) => [Math.sin(deg / 57.29578) * r, HZ + Math.cos(deg / 57.29578) * r];
const R3 = COURT.ARC + 0.3, CX = COURT.HW - 0.62; // stand just behind the arc; corner spots stay inside the sideline

// ---- free court and training -------------------------------------------------------
export const DRILLS = {
  free: { name: 'FREE SHOOTING', spots: [] }, freethrow: { name: 'FREE THROWS', only: 'free', spots: [[0, FT_Z]], r: 0.8 }, mid: { name: 'MID-RANGE', spots: [[-2.45, FT_Z], [2.45, FT_Z], [-3.6, HZ + 0.3], [3.6, HZ + 0.3]], r: 0.8 },
  corner: { name: 'CORNER THREES', spots: [[-CX, HZ + 0.2], [CX, HZ + 0.2]], r: 0.6 }, wing: { name: 'WING THREES', spots: [at(-48, R3), at(48, R3)], r: 0.8 }, bank: { name: 'BANK SHOTS', spots: [at(-50, 3.2), at(50, 3.2)], r: 0.9, need: 'bank' },
  layup: { name: 'LAYUPS', spots: [[-3, FT_Z + 1.5], [3, FT_Z + 1.5]], r: 0.8, need: 'layup' }, handles: { name: 'BALL HANDLING', spots: [], need: 'moves' },
};
export class Practice extends Mode {
  setup() { const o = this.opts, d = DRILLS[o.drill] ? o.drill : 'free'; Object.assign(this.s, { drill: d, tele: this.id === 'training' && o.telemetry !== false, auto: o.autoReturn !== false, last: null, home: {}, wait: {}, made: 0, att: 0, moves: 0, combo: 0, bestCombo: 0, lastMove: -999, time: 0 }); this.D = DRILLS[d]; this.sceneObj = this.D.spots.length ? { racks: [], markers: this.D.spots.map(([x, z]) => ({ x, z, r: this.D.r, color: ACCENT })), path: null, ghost: null } : null; }
  start() {
    const s = this.s, w = this.w, [x, z] = this.D.spots[0] || [0, HZ + 5]; this.human(x, z); w.s.shotOnly = this.D.only || ''; const n = Math.max(1, Math.min(8, this.opts.balls || 1)); let first = null;
    for (let i = 0; i < n; i++) { const b = this.ball(); if (!first) first = b; else { b.p[0] = x + 1.2 + i * 0.4; b.p[2] = z + 1; } s.home[b.id] = 0; } w.giveBall(0, first.id);
    if (this.opts.defender === 'passive' || this.opts.defender === 'active') this.bot(1, this.opts.rival || 'wall', 0, z - 1.6, Math.PI, this.opts.defender === 'active'); s.phase = 'live';
  }
  info(pid) { const p = this.w.player(pid); return { possession: 0, shotClock: 0, mustClear: !!p && p.team === 1, checking: false, half: true }; } // a practice defender only defends
  pre(cmds) { if (this.opts.defender === 'passive' && this.w.player(1)) cmds[1] = guard(this.w, 1, 0); super.pre(cmds); }
  addBall() { if (this.w.s.balls.length < 12) { const b = this.ball(); this.s.home[b.id] = 0; const p = this.w.player(0); b.p = [p.x + 0.6, 1.2, p.z]; } }
  resetBall(pid = 0) { const w = this.w, p = w.player(pid); if (!p || p.shot || p.dk) return; const free = w.s.balls.filter((b) => b.owner < 0).sort((a, b) => Math.hypot(a.p[0] - p.x, a.p[2] - p.z) - Math.hypot(b.p[0] - p.x, b.p[2] - p.z)); if (p.ball < 0 && free.length) w.giveBall(pid, free[0].id); }
  tick(events) {
    const s = this.s, w = this.w, p = w.player(0), D = this.D; s.time += DT;
    for (const e of events) {
      if (e.type === 'release' && e.player === 0) { s.last = { title: 'LAST SHOT', dist: e.dist, angle: e.angle * 57.29578, entry: null, speed: e.speed, spin: e.backspin, window: e.label === 'Excellent' }; if (this.counts(e)) s.att++; s.live = e.shotId; }
      else if (e.type === 'score' && e.player === 0) { if (s.last && e.shotId === s.live) s.last = { ...s.last, entry: e.entryAngle * 57.29578 }; if (this.counts(e)) { s.made++; this.emit('basket', { pid: 0, points: 1 }); } }
      else if (e.type === 'move' && e.player === 0) { s.moves++; s.combo = e.tick - s.lastMove < 110 ? s.combo + 1 : 1; s.bestCombo = Math.max(s.bestCombo, s.combo); s.lastMove = e.tick; } else if (e.type === 'lost' && e.player === 0) s.combo = 0;
    }
    const held = w.player(1); if (held && held.ball >= 0) w.giveBall(0, held.ball);
    if (s.auto) for (const b of w.s.balls) { const k = b.id, loose = b.owner < 0 && !inFlight(b) && b.st !== 'pass'; s.wait[k] = loose ? (s.wait[k] || 0) + DT : 0; if (s.wait[k] > 1.1 && p.ball < 0 && p.grounded) { w.giveBall(0, b.id); s.wait[k] = 0; } }
  }
  counts(e) { const D = this.D, on = !D.spots.length || D.need === 'layup' || D.spots.some(([x, z]) => Math.hypot(e.x - x, e.z - z) < D.r + 0.25); return on && (D.need === 'bank' ? e.bankCall ?? e.bank : D.need === 'layup' ? e.shot === 'layup' || e.shot === 'reverse' : true); }
  hud() { const s = this.s, a = statOf(s.stats, 0), h = s.drill === 'handles'; return { kind: 'practice', note: this.id === 'training' ? 'TRAINING LAB · ' + this.D.name : 'OPEN COURT', title: h ? s.moves + ' MOVES · COMBO ' + s.combo : s.made + ' / ' + s.att + (a.streak > 1 ? ' · STREAK ' + a.streak : ''), telemetry: s.tele ? s.last : null, message: this.message() }; }
  result() { const s = this.s, r = this.resultBase(0, { title: this.id === 'training' ? 'TRAINING · ' + this.D.name : 'OPEN COURT', outcome: 'SESSION', tone: 'neutral', score: s.drill === 'handles' ? s.moves + ' moves' : s.made + ' / ' + s.att }); if (s.drill === 'handles') r.stats.unshift({ label: 'Moves', value: s.moves }, { label: 'Longest combo', value: s.bestCombo, accent: true }); return r; }
}
/** A practice partner that stands in front with the hands up. Not an opponent, just a body. */
export function guard(w, pid, target, jump = false) { const p = w.player(pid), q = w.player(target), dx = HOOP0.x - q.x, dz = HZ - q.z, d = Math.hypot(dx, dz) || 1, g = Math.min(1.2, d * 0.5), tx = q.x + dx / d * g - p.x, tz = q.z + dz / d * g - p.z, m = Math.hypot(tx, tz), k = m > 0.15 ? Math.min(1, m) / m : 0, yaw = Math.atan2(p.x - q.x, p.z - q.z), s = Math.sin(yaw), c = Math.cos(yaw); return { mx: (tx * c - tz * s) * k, mz: (-tx * s - tz * c) * k, yaw, pitch: 0.2, b: BTN.STANCE | (jump ? BTN.JUMP : 0), a: 0 }; }

// ---- three-point shootout -----------------------------------------------------------
const STATIONS = [[-CX, HZ + 0.35, 'LEFT CORNER'], [...at(-46, R3), 'LEFT WING'], [...at(0, R3), 'TOP'], [...at(46, R3), 'RIGHT WING'], [CX, HZ + 0.35, 'RIGHT CORNER']];
/** The rack stands beside the shooter, its long side pointing at the rim, five balls at hand height. */
export const RACKS = STATIONS.map(([x, z], i) => { const a = Math.atan2(x, z - HZ), s = i < 3 ? 1 : -1, corner = i === 0 || i === 4, tx = corner ? 0 : Math.cos(a) * s, tz = corner ? 1 : -Math.sin(a) * s, rx = Math.sin(a), rz = Math.cos(a); return { x: x + tx * 1.15 + rx * 0.05, z: z + tz * 1.15 + rz * 0.05, yaw: Math.atan2(-rz, rx) }; });
export const slotPos = (r, k) => [r.x + Math.cos(r.yaw) * (k - 2) * 0.252, r.z - Math.sin(r.yaw) * (k - 2) * 0.252];
const RACK_Y = 0.985, WALK_REACH = 1.0, HAND_REACH = 1.6;
export class Shootout extends Mode {
  setup() { Object.assign(this.s, { clock: 60, k: 0, i: 0, score: 0, res: STATIONS.map(() => ['todo', 'todo', 'todo', 'todo', 'todo']), pend: {}, started: 0, rackTimes: [], combo: 0, best: 0, money: 0, cool: 0, over: false }); this.draw(); }
  start() { this.human(STATIONS[0][0], STATIONS[0][1]); this.s.phase = 'ready'; this.s.t = 3; this.say('PICK UP THE FIRST BALL', 'acc', 3); this.emit('countdown', { n: 3 }); }
  draw() { const s = this.s; this.sceneObj = { racks: RACKS.map((r, k) => ({ ...r, balls: [0, 1, 2, 3, 4].map((i) => (k < s.k || k === s.k && i < s.i ? null : i === 4 ? 'money' : 'street')) })), markers: s.k < 5 ? [{ x: STATIONS[s.k][0], z: STATIONS[s.k][1], r: 0.6, color: ACCENT }] : [], path: null, ghost: null }; }
  take(p) { // the ball is dead on its rack until a hand reaches it
    const s = this.s, w = this.w, [x, z] = slotPos(RACKS[s.k], s.i), b = this.ball(s.i === 4 ? 'money' : 'street'); b.p = [x, RACK_Y, z]; w.giveBall(p.id, b.id); b.p = [x, RACK_Y, z]; // it travels from the rack to the chest at hand speed
    s.pend[b.id] = { k: s.k, i: s.i, shot: -1, idle: 0 }; s.cur = b.id; if (s.i === 0) s.started = w.s.tick; if (s.i === 4) this.emit('money', {}); s.i++; this.draw();
  }
  pre(cmds) { this.use = !!cmds[0] && (cmds[0].a === ACT.RIGHT); if (this.use && this.w.player(0).ball < 0) cmds[0].a = 0; super.pre(cmds); }
  close(id, made, e) { const s = this.s, q = s.pend[id]; if (!q || q.done) return; q.done = true; s.res[q.k][q.i] = made ? 'made' : 'miss'; if (made) { const v = q.i === 4 ? 2 : 1; s.score += v; if (q.i === 4) s.money++; statOf(s.stats, 0).pts += v; s.combo++; s.best = Math.max(s.best, s.combo); this.emit('basket', { pid: 0, points: v }); this.say(q.i === 4 ? 'MONEY BALL +2' : '+1', 'good', 0.9); } else s.combo = 0; }
  tick(events) {
    const s = this.s, w = this.w, p = w.player(0); if (s.phase === 'ready') { if (this.countdown()) { s.phase = 'live'; this.say('GO', 'good', 0.8); } return; }
    if (s.clock > 0) { s.clock = Math.max(0, s.clock - DT); if (s.clock === 0) { this.emit('buzzer', {}); s.over = true; if (p.ball >= 0) { const id = p.ball; w.drop(p); this.close(id, false); } } }
    for (const e of events) {
      const q = s.pend[e.ball];
      if (e.type === 'release' && q && q.shot < 0) { q.shot = e.shotId; q.foot = !isThree(e.x, e.z); s.cool = 0.35; if (q.i === 4) this.nextRack(q.k); }
      else if (e.type === 'score' && q && q.shot === e.shotId) { if (q.foot) { this.close(e.ball, false); this.say('FOOT ON THE LINE', 'bad', 1.2); } else this.close(e.ball, true, e); }
      else if (e.type === 'miss' && q && q.shot === e.shotId) this.close(e.ball, false);
    }
    if (s.cool > 0) s.cool -= DT;
    for (const b of w.s.balls.slice()) { const q = s.pend[b.id]; if (!q) continue; if (b.owner >= 0) { if (q.shot >= 0) { w.drop(p); b.dead = true; } q.idle = 0; continue; } if (q.shot < 0 && (q.idle += DT) > 3) { this.close(b.id, false); q.shot = 0; if (q.i === 4) this.nextRack(q.k); } if (q.shot >= 0) b.dead = true; if (q.done && (q.idle += DT) > 2.5) { w.removeBall(b.id); delete s.pend[b.id]; } }
    const left = Object.values(s.pend).some((q) => !q.done);
    if ((s.over || s.k >= 5) && !left) return this.end('win');
    if (!s.over && s.k < 5 && s.i < 5 && p.ball < 0 && s.cool <= 0 && !Object.values(s.pend).some((q) => q.shot < 0)) { const [x, z] = slotPos(RACKS[s.k], s.i), d = Math.hypot(p.x - x, p.z - z); s.near = d < HAND_REACH; if (d < WALK_REACH || this.use && d < HAND_REACH) this.take(p); } else s.near = false;
  }
  nextRack(k) { const s = this.s; if (s.k !== k) return; s.rackTimes.push(Math.round((this.w.s.tick - s.started) * DT * 100) / 100); s.k++; s.i = 0; this.draw(); if (s.k < 5) this.say('NEXT RACK · ' + STATIONS[s.k][2], 'acc', 1.4); }
  locks() { return this.s.phase === 'ready' ? LOCK.ALL : 0; }
  hud() { const s = this.s, k = Math.min(4, s.k), dots = s.res[k].map((v, i) => (v !== 'todo' ? v : i === s.i ? 'next' : i === 4 ? 'money' : 'todo')); return { kind: 'shootout', score: s.score, max: 30, clock: s.clock, rack: k + 1, racks: 5, combo: s.combo, dots, note: s.k < 5 && s.i === 4 ? 'NEXT: MONEY BALL (2 PTS)' : null, prompt: s.near ? 'GRAB THE BALL' : null, message: this.message() }; }
  result() { const s = this.s, f = s.rackTimes.length ? Math.min(...s.rackTimes) : null, shot = s.res.flat().filter((v) => v === 'made').length, r = this.resultBase(0, { title: 'THREE-POINT SHOOTOUT', outcome: s.score >= 20 ? 'ON FIRE' : s.score >= 12 ? 'SOLID ROUND' : 'FULL TIME', tone: s.score >= 12 ? 'win' : 'neutral', score: s.score + ' / 30', records: [{ board: 'three', value: s.score, detail: 'Three-Point Shootout' }] }); r.stats = [{ label: 'Shots made', value: shot + '/25' }, { label: 'Money balls', value: s.money + '/5', accent: true }, { label: 'Fastest rack', value: f === null ? '–' : f.toFixed(1) + ' s' }, { label: 'Best streak', value: s.best }, { label: 'Time left', value: s.clock.toFixed(1) + ' s' }, ...STATIONS.map((q, k) => ({ label: q[2][0] + q[2].slice(1).toLowerCase(), value: s.res[k].filter((v) => v === 'made').length + '/5' }))]; r.regions = regions(s.stats, 0); return r; }
}

// ---- around the world -----------------------------------------------------------------
export const SPOTS = [[-4.6, HZ + 0.25, 'LEFT BASELINE'], [-2.45, FT_Z, 'LEFT ELBOW'], [0, FT_Z, 'FREE THROW'], [2.45, FT_Z, 'RIGHT ELBOW'], [4.6, HZ + 0.25, 'RIGHT BASELINE'], [CX, HZ + 0.35, 'RIGHT CORNER THREE'], [-CX, HZ + 0.35, 'LEFT CORNER THREE'], [...at(-46, R3), 'LEFT WING THREE'], [...at(46, R3), 'RIGHT WING THREE'], [0, HZ + 8.9, 'DEEP THREE'], [0, -0.35, 'HALF COURT']];
export class Around extends Mode {
  setup() { Object.assign(this.s, { k: 0, time: 0, elim: !!(this.opts.elimination || this.opts.variant === 'elimination'), chance: 0, tries: SPOTS.map(() => 0), shot: -1, wait: 0, combo: 0, best: 0, first: 0 }); this.draw(); }
  start() { this.human(SPOTS[0][0], SPOTS[0][1]); const b = this.ball(); this.w.giveBall(0, b.id); this.s.phase = 'ready'; this.s.t = 2; }
  draw() { const k = this.s.k; this.sceneObj = { racks: [], markers: SPOTS.slice(0, k + 1).filter((_, i) => i === k || i > k - 3).map(([x, z]) => ({ x, z, r: 0.65, color: x === SPOTS[Math.min(k, 10)][0] && z === SPOTS[Math.min(k, 10)][1] ? ACCENT : GREEN })), path: null, ghost: null }; }
  tick(events) {
    const s = this.s, w = this.w, p = w.player(0), b = w.s.balls[0]; if (s.phase === 'ready') { if (this.countdown()) s.phase = 'live'; return; } s.time += DT; const S = SPOTS[s.k];
    for (const e of events) {
      if (e.type === 'release') { if (Math.hypot(e.x - S[0], e.z - S[1]) < 0.95) { s.shot = e.shotId; s.tries[s.k]++; } else { s.shot = -1; this.say('SHOOT FROM INSIDE THE RING', 'bad', 1.4); } }
      else if (e.type === 'score' && e.shotId === s.shot) { s.shot = -1; if (s.tries[s.k] === 1) s.first++; s.combo++; s.best = Math.max(s.best, s.combo); s.chance = 0; this.emit('basket', { pid: 0, points: 1 }); s.k++; if (s.k >= SPOTS.length) { this.say('ALL THE WAY AROUND', 'good', 3); return this.end('win'); } this.say('NEXT · ' + SPOTS[s.k][2], 'good', 1.6); this.draw(); return; }
      else if (e.type === 'miss' && e.shotId === s.shot) { s.combo = 0; s.missed = e.shotId; }
    }
    if (s.missed && b.p[1] < 2.4 && b.owner < 0 || s.missed && b.owner >= 0) { s.missed = 0; s.shot = -1; if (s.elim) { if (s.chance) { this.say('OUT AT THE ' + S[2], 'bad', 3); return this.end('loss'); } s.chance = 1; this.say('ONE MORE CHANCE', 'bad', 1.6); } }
    const loose = b.owner < 0 && !inFlight(b) && s.shot < 0; s.wait = loose ? s.wait + DT : 0; if (s.wait > 0.7 && p.ball < 0 && p.grounded) { w.giveBall(0, b.id); s.wait = 0; } // the rebounder passes it back
  }
  hud() { const s = this.s, k = Math.min(s.k, SPOTS.length - 1); return { kind: 'world', score: s.k, max: SPOTS.length, clock: s.time, rack: k + 1, racks: SPOTS.length, combo: s.combo, objective: s.done ? null : SPOTS[k][2] + (s.elim ? s.chance ? ' · LAST CHANCE' : ' · ELIMINATION' : ''), message: this.message() }; }
  result() { const s = this.s, all = s.k >= SPOTS.length, tot = s.tries.reduce((a, b) => a + b, 0), r = this.resultBase(0, { title: 'AROUND THE WORLD' + (s.elim ? ' · ELIMINATION' : ''), outcome: all ? 'COMPLETE' : s.done ? 'ELIMINATED' : 'UNFINISHED', tone: all ? 'win' : s.done ? 'loss' : 'neutral', score: s.k + ' / ' + SPOTS.length, records: all ? [{ board: 'around', value: Math.round(s.time * 10) / 10, detail: tot + ' shots', low: true }] : [] }); r.stats.unshift({ label: 'Time', value: Math.floor(s.time / 60) + ':' + (s.time % 60).toFixed(1).padStart(4, '0'), accent: true }, { label: 'Shots taken', value: tot }, { label: 'First-try spots', value: s.first + '/' + SPOTS.length }); return r; }
}

// ---- buzzer beater -----------------------------------------------------------------------
// margin = your score minus theirs. need = points that win it. Real scoring here: 2 inside, 3 behind the arc.
export const SCENARIOS = [
  { id: 'down2', text: 'DOWN 2 · 4 SECONDS · A THREE WINS IT', clock: 4, need: 3, x: [-3, 3], z: [HZ + 8, HZ + 9.2] },
  { id: 'tie', text: 'TIE GAME · 5 SECONDS · ANY BASKET WINS', clock: 5, need: 1, x: [-4, 4], z: [HZ + 7.4, HZ + 8.4], guard: true },
  { id: 'down1', text: 'DOWN 1 · 6 SECONDS · BEAT YOUR MAN', clock: 6, need: 2, x: [-3, 3], z: [HZ + 7.2, HZ + 8.2], guard: true },
  { id: 'half', text: 'DOWN 2 · 2 SECONDS · FROM HALF COURT', clock: 2, need: 3, x: [-2, 2], z: [-1.6, -0.6] },
  { id: 'putback', text: 'DOWN 1 · 3 SECONDS · CLEAN UP THE MISS', clock: 3, need: 2, x: [-1.2, 1.2], z: [HZ + 2.4, HZ + 3], miss: true },
];
const GUARDS = ['fresher', 'shooter', 'wall', 'professor', 'giant', 'streetballer', 'captain', 'legend'];
export class Buzzer extends Mode {
  setup() { const o = this.opts; Object.assign(this.s, { round: 0, streak: 0, tries: 0, max: o.tries || 1, fixed: o.scenario || '', goal: o.goal || 0, sc: null, dead: 0, end: 0, fly: null, bench: true, rng: (o.seed || 1) | 0, lastScore: '' }); }
  rnd() { const s = this.s; s.rng = (Math.imul(s.rng, 1664525) + 1013904223) | 0; return ((s.rng >>> 8) & 0xffff) / 65536; }
  start() { this.human(0, HZ + 7); this.next(); }
  next() {
    const s = this.s, w = this.w, id = s.fixed || (s.round < SCENARIOS.length ? SCENARIOS[s.round].id : SCENARIOS[Math.floor(this.rnd() * SCENARIOS.length) % SCENARIOS.length].id), S = SCENARIOS.find((q) => q.id === id), x = S.x[0] + (S.x[1] - S.x[0]) * this.rnd(), z = S.z[0] + (S.z[1] - S.z[0]) * this.rnd(); s.round++; this.noBalls(); s.sc = S.id; s.clock = S.clock; s.fly = null; s.pts = 0; this.human(x, z);
    if (S.guard) { const d = Math.hypot(x, z - HZ), g = 1.9; this.bot(1, this.opts.guard || GUARDS[Math.min(7, Math.floor(s.streak / 2))], x - x / d * g, z - (z - HZ) / d * g, yawTo(x - x / d * g, z - (z - HZ) / d * g, x, z)); s.bench = false; } else { this.leave(1); s.bench = true; }
    const b = this.ball(); if (S.miss) { b.p = [3.4, 2.35, HZ + 5.2]; b.dead = true; } else w.giveBall(0, b.id); s.phase = 'ready'; s.t = 3; s.miss = !!S.miss; this.say(S.text, 'acc', 3); this.emit('countdown', { n: 3 });
  }
  get cur() { return SCENARIOS.find((q) => q.id === this.s.sc); }
  pre(cmds) { if (this.s.phase === 'ready' && this.s.miss) { const b = this.w.s.balls[0]; b.p = [3.4, 2.35, HZ + 5.2]; b.v = [0, 0, 0]; } super.pre(cmds); }
  info() { const s = this.s; return { possession: 0, shotClock: Math.max(0.01, s.clock || 0), mustClear: false, checking: s.phase !== 'live', half: true, values: [2, 3] }; }
  tick(events) {
    const s = this.s, w = this.w, b = w.s.balls[0], S = this.cur;
    if (s.phase === 'ready') { if (this.countdown()) { s.phase = 'live'; s.end = w.s.tick + Math.round(S.clock * 60); if (S.miss) { b.dead = false; feedMiss(w, 0, b, 3.4, HZ + 5.2, s.round + s.rng); } } return; }
    if (s.phase === 'between') { if ((s.t -= DT) <= 0) { if (s.next === 'end') return this.end(s.won ? 'win' : 'loss'); this.next(); } return; }
    if (s.phase !== 'live') return; s.clock = Math.max(0, (s.end - w.s.tick) * DT);
    for (const e of events) { // the release tick decides, the ball decides the rest
      if (e.type === 'release' && e.player === 0) s.fly = { id: e.shotId, ok: e.tick <= s.end, tick: e.tick };
      else if (e.type === 'score') { const v = e.loose ? 2 : isThree(e.x, e.z) ? 3 : 2, ok = e.player === 0 && (e.releaseTick <= s.end); if (!ok) return this.settle(false, e.player === 0 ? 'TOO LATE · RELEASED AFTER THE HORN' : 'NO GOOD'); s.lastScore = metres(e.dist); return v >= S.need ? this.settle(true, e.dunk ? 'SLAMMED AT THE HORN' : v === 3 ? 'THREE AT THE BUZZER' : 'GAME WINNER', v) : this.settle(false, v === 2 && S.need === 3 ? 'TWO IS NOT ENOUGH' : 'NO GOOD'); }
      else if (e.type === 'steal' && e.player !== 0) return this.settle(false, 'STOLEN'); else if (e.type === 'oob') return this.settle(false, 'OUT OF BOUNDS');
    }
    if (b.owner > 0) return this.settle(false, 'THEY HAVE THE BALL');
    if (w.s.tick === s.end) this.emit('buzzer', {}); if (w.s.tick >= s.end && !(inFlight(b) && s.fly && s.fly.ok && b.shot.id === s.fly.id) && !(b.st === 'shot' && b.p[1] > 2.4 && s.fly && s.fly.ok && b.shot && b.shot.id === s.fly.id)) this.settle(false, s.fly && s.fly.ok ? 'NO GOOD' : 'THE CLOCK RAN OUT');
  }
  settle(won, text, v = 0) {
    const s = this.s; if (won) { s.streak++; statOf(s.stats, 0).pts += v; this.emit('basket', { pid: 0, points: v }); } else s.tries++; this.say(text, won ? 'good' : 'bad', 2.2); s.phase = 'between'; s.t = 2.2; s.won = !!s.goal && s.streak >= s.goal; s.next = won ? (s.won ? 'end' : '') : s.tries >= s.max ? 'end' : '';
  }
  hud() { const s = this.s, S = this.cur; return { kind: 'buzzer', score: s.streak, clock: s.clock, rack: s.round, combo: null, objective: S && !s.done ? S.text : null, message: this.message() }; }
  result() { const s = this.s, win = s.goal ? s.streak >= s.goal : s.streak >= 3, r = this.resultBase(0, { title: 'BUZZER BEATER', outcome: s.streak ? s.streak + ' IN A ROW' : 'NO GOOD', tone: win ? 'win' : s.streak ? 'neutral' : 'loss', score: String(s.streak), records: s.goal ? [] : [{ board: 'buzzer', value: s.streak, detail: 'Buzzer Beater streak' }] }); r.stats.unshift({ label: 'Game winners', value: s.streak, accent: true }, { label: 'Situations faced', value: s.round }); return r; }
}

// ---- dunk lab ------------------------------------------------------------------------------
export const DUNKS = [
  { id: 'run', name: 'RUNNING DUNK', hint: 'Sprint in and hold shoot with jump', diff: 0.4, x: 0, z: HZ + 7.5, ok: () => true },
  { id: 'two', name: 'TWO-HAND SLAM', hint: 'Hold protect as well', diff: 0.45, x: 1.6, z: HZ + 7, ok: (e) => e.dunk === 'two' },
  { id: 'reverse', name: 'BASELINE REVERSE', hint: 'Come along the baseline, then behind the back', diff: 0.75, x: 6.2, z: HZ + 0.7, ok: (e, s) => e.dunk === 'reverse' && Math.abs(s.takeZ - HZ) < 1.9 },
  { id: 'glass', name: 'SELF ALLEY-OOP', hint: 'Lob it off the glass and go get it', diff: 0.95, x: 0, z: HZ + 5.5, ok: (e) => !!e.oop },
  { id: 'windmill', name: 'WINDMILL', hint: 'Between the legs input in the air', diff: 0.85, x: 0, z: HZ + 8, ok: (e) => e.dunk === 'windmill' },
  { id: 'contest', name: 'OVER A DEFENDER', hint: 'Someone is waiting at the rim', diff: 0.8, x: 0, z: HZ + 7.5, guard: true, ok: (e, s) => s.minGap < 1.7 },
  { id: 'putback', name: 'PUTBACK SLAM', hint: 'Catch the miss in the air', diff: 1, x: 0.4, z: HZ + 3.2, miss: true, ok: (e) => !!(e.putback || e.oop) },
];
const clamp01 = (x) => Math.max(0, Math.min(1, x));
export class DunkLab extends Mode {
  setup() { Object.assign(this.s, { k: 0, n: 0, max: this.opts.attempts || 3, best: DUNKS.map(() => null), clock: 0, a: null, last: null }); this.w.s.preset = 'arcade'; } // the lab floor is sprung: windmills need the higher jump, gravity stays
  start() { this.human(0, HZ + 7); this.next(); }
  next() {
    const s = this.s, w = this.w, D = DUNKS[s.k]; this.noBalls(); this.human(D.x, D.z); if (D.guard) this.bot(1, 'shooter', 0.35, HZ + 1.75, Math.PI, false); else this.leave(1); const b = this.ball(); if (D.miss) { b.dead = true; b.p = [3.4, 2.35, HZ + 5.2]; } else w.giveBall(0, b.id);
    s.phase = 'ready'; s.t = 1.5; s.clock = 12; s.a = { top: 0, speed: 0, chaos: 0, takeZ: 0, takeD: 0, gap: 9, land: -1, score: null, peak: 0 }; this.sceneObj = { racks: [], markers: [{ x: D.x, z: D.z, r: 0.6, color: ACCENT }], path: null, ghost: null }; this.say(D.name + ' · ' + D.hint.toUpperCase(), 'acc', 3);
  }
  pre(cmds) { const w = this.w, q = w.player(1), p = w.player(0), b = w.s.balls[0]; if (this.s.phase === 'ready' && DUNKS[this.s.k].miss) { b.p = [3.4, 2.35, HZ + 5.2]; b.v = [0, 0, 0]; } if (q) { const y = Math.atan2(q.x - p.x, q.z - p.z); cmds[1] = { mx: 0, mz: 0, yaw: y, pitch: 0.4, b: BTN.STANCE | (p.y > 0.3 && Math.hypot(p.x - q.x, p.z - q.z) < 1.4 ? BTN.JUMP : 0), a: 0 }; } super.pre(cmds); }
  tick(events) {
    const s = this.s, w = this.w, p = w.player(0), b = w.s.balls[0], a = s.a, D = DUNKS[s.k];
    if (s.phase === 'ready') { if (this.countdown()) { s.phase = 'live'; if (D.miss) { b.dead = false; feedMiss(w, 0, b, 3.4, HZ + 5.2, s.n * 3 + (this.opts.seed || 0)); } } return; }
    if (s.phase === 'between') { if ((s.t -= DT) <= 0) { s.n++; if (s.n >= s.max || s.best[s.k] !== null && s.best[s.k] >= 85) { s.k++; s.n = 0; } if (s.k >= DUNKS.length) { s.k = DUNKS.length - 1; return this.end('win'); } this.next(); } return; }
    if (s.phase !== 'live') return; s.clock = Math.max(0, s.clock - DT); const q = w.player(1); if (q && !p.grounded) a.gap = Math.min(a.gap, Math.hypot(p.x - q.x, p.z - q.z));
    if (p.grounded) { a.run = Math.hypot(p.vx, p.vz); a.chaos = Math.max(a.chaos * 0.99, p.chaos); } else a.peak = Math.max(a.peak, p.y); if (q && q.ball >= 0) return this.grade(null, 'BLOCKED');
    for (const e of events) {
      if (e.type === 'jump' && e.player === 0) { a.speed = a.run || 0; a.takeZ = p.z; a.takeD = Math.hypot(p.x - HOOP0.x, p.z - HZ); a.peak = 0; }
      else if (e.type === 'release' && e.player === 0) { a.relY = p.y; a.relTop = p.y + Math.max(0, p.vy) * Math.max(0, p.vy) / 19.62; a.off = Math.hypot(b.p[0] - HOOP0.x, b.p[2] - HZ); a.q = e.quality; }
      else if (e.type === 'score' && e.player === 0) { a.score = { dunk: e.dunk, oop: e.oop, putback: e.putback, run: e.run }; a.wait = 0; }
      else if (e.type === 'land' && e.player === 0) a.land = e.speed; else if (e.type === 'block') return this.grade(null, 'BLOCKED');
    }
    if (a.score) { a.wait += DT; if (p.grounded || a.wait > 1.6) this.grade(a.score); return; }
    if (s.clock <= 0) return this.grade(null, 'TIME'); if (a.relTop !== undefined && onFloor(b) && !inFlight(b)) this.grade(null, 'NO BASKET'); if (b.owner < 0 && b.p[1] < BALL.R + 0.02 && Math.abs(b.p[0]) > COURT.HW) this.grade(null, 'OUT OF BOUNDS');
  }
  /** 0 unless a dunk of the right kind physically went through the hoop. */
  grade(e, why) {
    const s = this.s, a = s.a, D = DUNKS[s.k], ok = !!e && !!e.dunk && D.ok(e, { takeZ: a.takeZ, minGap: a.gap }), P = { completion: 0, approach: 0, timing: 0, control: 0, difficulty: 0, landing: 0 };
    if (ok) { const p = this.w.player(0); P.completion = 40; P.approach = Math.round(15 * clamp01((a.speed - 1.5) / 4.5)); P.timing = Math.round(15 * clamp01(1 - (a.peak - a.relY) / 0.45)); P.control = Math.round(10 * clamp01(1 - a.chaos) * clamp01(1.2 - (a.off || 0) * 4)); P.difficulty = Math.round(15 * clamp01(D.diff * 0.8 + a.takeD * 0.06)); P.landing = p.grounded && Math.abs(p.x) < COURT.HW && Math.abs(p.z) < COURT.HL ? Math.round(5 * clamp01(1.5 - (a.land < 0 ? 5 : a.land) / 8)) : 0; }
    const total = Object.values(P).reduce((x, y) => x + y, 0); s.last = { id: D.id, total, parts: P }; if (total > (s.best[s.k] ?? -1)) s.best[s.k] = total; this.say(ok ? D.name + ' · ' + total + ' / 100' : why || (e && e.dunk ? 'GOOD DUNK, WRONG CHALLENGE' : e ? 'NOT A DUNK' : 'NO BASKET'), ok ? 'good' : 'bad', 2.2); if (ok) this.emit('basket', { pid: 0, points: total }); s.phase = 'between'; s.t = 2.2;
  }
  locks() { return this.s.phase === 'ready' ? LOCK.ALL : 0; }
  hud() { const s = this.s, D = DUNKS[s.k]; return { kind: 'dunk', score: s.best.reduce((a, b) => a + (b || 0), 0), max: 700, clock: s.phase === 'live' ? s.clock : null, rack: Math.min(s.n + 1, s.max), racks: s.max, dots: DUNKS.map((_, i) => (s.best[i] ? 'made' : i < s.k ? 'miss' : i === s.k ? 'next' : 'todo')), objective: s.done ? null : D.name + ' · ' + D.hint.toUpperCase(), message: this.message() }; }
  result() { const s = this.s, tot = s.best.reduce((a, b) => a + (b || 0), 0), n = s.best.filter((v) => v > 0).length, r = this.resultBase(0, { title: 'DUNK LAB', outcome: n === 7 ? 'ALL SEVEN' : n + ' OF 7 LANDED', tone: n >= 4 ? 'win' : 'neutral', score: tot + ' / 700', records: [{ board: 'dunklab', value: tot, detail: n + ' of 7 dunks' }] }); r.stats = DUNKS.map((D, i) => ({ label: D.name[0] + D.name.slice(1).toLowerCase(), value: s.best[i] === null ? '–' : s.best[i], accent: s.best[i] >= 85 })); return r; }
}
