// Two-player modes. State is plain JSON in `s`, everything shown or scored is measured from the World's own events.
import { ACT, BTN, COURT, DT, HOOP, HOOPS, shotValue } from '../core/config.js';
import { LOCK, applyLock } from '../net/protocol.js';
import { OneVOne } from './onevone.js';
import { clamp, lerp, rand, wrap } from '../sim/util.js';

const H0 = HOOPS[0], SEC = 60, BENCH = [6.7, -1.0], TOP = [0, H0.z + 5.6], AMBER = 0xf2a244;
const FAMILY = { set: 'jump', free: 'jump', jumper: 'jump', three: 'jump', deep: 'jump', fadeaway: 'fade', stepback: 'stepback', running: 'run', floater: 'floater', layup: 'layup', reverse: 'reverse', hook: 'hook', tip: 'tip', dunk: 'dunk', throw: 'throw' };
const LABEL = { jump: 'Jump Shot', fade: 'Fadeaway', stepback: 'Step-Back', run: 'Running Shot', floater: 'Floater', layup: 'Layup', reverse: 'Reverse Layup', hook: 'Hook Shot', tip: 'Tip-In', dunk: 'Dunk', throw: 'Thrown Ball' };
const MOVE = { cross: 'Crossover', behind: 'Behind the Back', legs: 'Between the Legs', stepback: 'Step-Back', spin: 'Spin', hesi: 'Hesitation', inout: 'In and Out' };
const cap = (s) => (s ? s[0].toUpperCase() + s.slice(1) : ''), m1 = (x) => x.toFixed(1), faceTo = (x, z, h) => Math.atan2(-(h.x - x), -(h.z - z)), moveOf = (m) => (m || '').replace(/[LR]$/, '');
const POSE = ['id', 'look', 'x', 'y', 'z', 'vx', 'vy', 'vz', 'yaw', 'pitch', 'grounded', 'h', 'reach', 'eye', 'stamina', 'hand', 'ball', 'stepD', 'stance', 'stun', 'landT', 'follow'], SMOOTH = ['x', 'y', 'z', 'pitch', 'eye', 'stepD'];
const pose = (p) => { const o = {}; for (const k of POSE) o[k] = p[k]; o.hl = p.hl.slice(); o.hr = p.hr.slice(); o.anim = { ...p.anim }; o.shot = p.shot ? { type: p.shot.type, t: p.shot.t, T: p.shot.T } : null; o.dk = p.dk ? { ph: p.dk.ph, v: p.dk.v, t: p.dk.t } : null; o.move = null; return o; };
/** Pose of a recording {dt, poses} at time t. */
export function poseAt(rec, t) {
  const L = rec.poses, f = clamp(t / rec.dt, 0, L.length - 1), i = Math.floor(f), a = L[i], b = L[Math.min(L.length - 1, i + 1)], u = f - i, o = { ...a, hl: [0, 0, 0], hr: [0, 0, 0], anim: { ...a.anim, t: a.anim.t + u * rec.dt } };
  for (const k of SMOOTH) o[k] = lerp(a[k], b[k], u); o.yaw = a.yaw + wrap(b.yaw - a.yaw) * u; for (let k = 0; k < 3; k++) { o.hl[k] = lerp(a.hl[k], b.hl[k], u); o.hr[k] = lerp(a.hr[k], b.hr[k], u); } return o;
}

class Duo {
  constructor(id, w, opts = {}, teams = [0, 1]) {
    this.id = id; this.w = w; this.o = opts; this.local = !!opts.local; this.out = []; const P = opts.players || [{ id: 0, name: 'Player 1' }, { id: 1, name: 'Player 2' }];
    if (!w.s.players.length) P.slice(0, 2).forEach((q, i) => w.addPlayer({ id: q.id ?? i, team: teams[i], name: q.name || 'Player ' + (i + 1), look: q.look || (i ? 'captain' : 'you'), attrs: q.attrs, x: i ? 1.5 : -1.5, z: -5 })); else w.s.players.slice(0, 2).forEach((p, i) => { p.team = teams[i]; });
    this.ids = w.s.players.slice(0, 2).map((p) => p.id); this.names = w.s.players.slice(0, 2).map((p) => p.name);
    this.s = { phase: 'ready', t: 0, ticks: 0, turn: 0, msg: null, done: false, winner: -1, reason: '', tr: {}, rec: null, made: [0, 0], shots: [0, 0], long: [0, 0], bestRun: [0, 0], run: [0, 0], idle: 0, ball: -1 }; this.sc = null;
  }
  get done() { return this.s.done; }
  /** Player id whose turn it is: the seat a single local player controls right now. */
  get turn() { return this.ids[this.s.turn]; }
  ix(pid) { return this.ids.indexOf(pid); }
  P(i) { return this.w.player(this.ids[i]); }
  start() { this.s.phase = 'ready'; this.s.t = 0; this.setup(); }
  setup() {}
  phase(k) { this.s.phase = k; this.s.t = 0; }
  sig(type, d = {}) { this.out.push({ type, tick: this.w.s.tick, ...d }); }
  say(text, tone = 'txt', s = 1.6) { this.s.msg = { text, tone, until: this.s.ticks + s * SEC }; }
  foul(text, s) { this.say(text, 'bad', s); this.sig('violation', { text }); }
  pre(cmds) {
    if (this.local) { const a = this.turn, c = cmds[a] || cmds[this.ids[0]] || Object.values(cmds)[0]; for (const id of this.ids) if (id !== a) delete cmds[id]; if (c) cmds[a] = c; }
    for (const id of this.ids) if (cmds[id]) applyLock(cmds[id], this.locks(id));
  }
  locks(pid) { return this.s.phase === 'ready' || this.s.done ? LOCK.ALL : this.lock(this.ix(pid)); }
  lock() { return 0; }
  post(ev) {
    const s = this.s; this.out = []; if (s.done) return; s.ticks++; const t0 = s.t; s.t += DT; if (s.msg && s.ticks > s.msg.until) s.msg = null; this.record();
    if (s.phase === 'ready') { const n = Math.ceil(3 - t0 - 1e-6); if (t0 === 0 || n !== Math.ceil(3 - t0 + DT - 1e-6)) if (n > 0) this.sig('countdown', { n }); if (s.t >= 3) { this.phase('play'); this.sig('whistle'); this.begin(); } return; }
    for (const a of this.track(ev)) { const i = this.ix(a.player); if (i < 0) continue; s.shots[i]++; if (a.made) { s.made[i]++; s.run[i]++; s.bestRun[i] = Math.max(s.bestRun[i], s.run[i]); if (a.type !== 'dunk') s.long[i] = Math.max(s.long[i], a.dist); } else s.run[i] = 0; this.attempt(a, i); if (s.done) return; }
    this.tick(ev);
  }
  begin() {} attempt() {} tick() {} action() { return false; }
  finish(winner, reason = '') { this.s.winner = winner; this.s.reason = reason; this.s.done = true; this.s.msg = null; this.sig('buzzer'); }
  winner() { return this.s.winner; }
  // ---- what every shot really did, thrown balls included
  track(ev) {
    const T = this.s.tr, w = this.w, out = [];
    for (const e of ev) {
      if (e.type === 'release') { const p = w.player(e.player), q = w.ball(e.ball)?.shot; T[e.ball] = { player: e.player, ball: e.ball, type: e.shot, x: e.x, z: e.z, dist: e.dist, tick: e.tick, hoop: e.hoop, air: !!q?.air, vx: q ? q.vx : p.vx, vz: q ? q.vz : p.vz, run: q ? q.run : 0, moves: q?.moves || '', behind: !!q?.behind, contest: e.contest, label: e.label, floor: 0, board: 0, rim: 0, near: true, shotId: e.shotId, variant: q?.dunk || '' }; }
      else if (e.type === 'pass') { const p = w.player(e.player), h = H0; if (e.kind === 'throw' || e.kind === 'lob' && e.to < 0) T[e.ball] = { player: e.player, ball: e.ball, type: 'throw', x: p.x, z: p.z, dist: Math.hypot(p.x - h.x, p.z - h.z), tick: e.tick, hoop: 0, air: !p.grounded, vx: p.vx, vz: p.vz, run: Math.hypot(p.vx, p.vz), moves: w.s.tick - p.lastMove < 110 ? p.hist.last || '' : '', behind: (p.z - h.z) * h.face < -0.35, contest: 0, label: '', floor: 0, board: 0, rim: 0, near: false, shotId: -1, variant: '' }; else delete T[e.ball]; }
      const t = e.ball !== undefined && T[e.ball]; if (!t) continue;
      if (e.type === 'bounce') t.floor++; else if (e.type === 'board') t.board++; else if (e.type === 'rim') t.rim++;
      else if (e.type === 'score') { delete T[e.ball]; out.push({ ...t, made: true, swish: !t.rim && !t.board, oop: !!e.oop, putback: !!e.putback, assist: e.assist ?? -1, entry: e.entryAngle, end: e.tick }); }
      else if (e.type === 'miss') { delete T[e.ball]; out.push({ ...t, made: false }); }
      else if (e.type === 'catch' || e.type === 'steal' || e.type === 'rebound') { delete T[e.ball]; if (t.type === 'throw' && t.near && e.player !== t.player) out.push({ ...t, made: false }); }
    }
    for (const id in T) { const t = T[id], b = w.ball(+id); if (!b) { delete T[id]; continue; } if (t.type !== 'throw') continue; if (Math.hypot(b.p[0] - H0.x, b.p[2] - H0.z) < 1.3 && b.p[1] > 2.7) t.near = true; if (t.floor > 3 || w.s.tick - t.tick > 360 || b.rest > 0.2) { delete T[id]; if (t.near) out.push({ ...t, made: false }); } }
    return out;
  }
  flying() { for (const k in this.s.tr) return true; return false; }
  // ---- 20 Hz recording of the shooter and the ball, for ghosts and replays
  record() {
    const s = this.s, w = this.w; if (!this.rec3d) return; const p = this.P(s.turn), R = s.rec;
    if ((p.shot || p.dk && p.dk.ph !== 'hang') && (!R || R.rel >= 0 || R.player !== p.id)) s.rec = { player: p.id, look: p.look, dt: 0.05, rel: -1, n: 0, poses: [], path: [], ball: -1, end: false };
    const q = s.rec; if (!q || q.end) return; if (q.rel < 0 && !p.shot && !p.dk && p.ball >= 0) { s.rec = null; return; }
    if (q.rel < 0 && p.ball < 0) { q.rel = q.poses.length; q.ball = s.ball; const b = w.ball(s.ball); if (b) q.path.push(b.p.slice()); }
    if (q.n++ % 3) return; if (q.rel < 0 || q.poses.length < q.rel + 12) q.poses.push(pose(p)); if (q.rel >= 0) { const b = w.ball(q.ball); if (b && q.path.length < 90) q.path.push(b.p.slice()); }
  }
  /** Close the recording of the shot that just dropped. */
  take() { const r = this.s.rec; this.s.rec = null; if (!r || !r.path.length || !r.poses.length) return null; r.end = true; delete r.n; return r; }
  // ---- dead-ball housekeeping
  fresh(skin = 'street') { const w = this.w, old = w.ball(this.s.ball); if (old) w.removeBall(old.id); delete this.s.tr[this.s.ball]; const b = w.addBall({ skin }); this.s.ball = b.id; return b; }
  bench(i) { const [x, z] = BENCH, p = this.P(i); if (p.ball >= 0) this.w.drop(p); this.w.place(this.ids[i], x, z, faceTo(x, z, H0)); }
  /** A ball that rolled away while nobody was shooting comes back to its player. */
  ballBoy(i, id = this.s.ball) { const s = this.s, b = this.w.ball(id), p = this.P(i); if (!b || b.owner >= 0 || s.tr[id]) { s.idle = 0; return; } if (++s.idle > (b.oob ? 45 : 240) && p.grounded) { s.idle = 0; this.w.giveBall(p.id, id); } }
  // ---- views
  me(pid) { const i = pid === undefined || this.local ? this.s.turn : this.ix(pid); return i < 0 ? 0 : i; }
  message() { const s = this.s; if (s.phase === 'ready') return { text: String(Math.max(1, Math.ceil(3 - s.t))), tone: 'acc' }; return s.msg ? { text: s.msg.text, tone: s.msg.tone } : null; }
  base(pid, kind) { const i = this.me(pid), o = 1 - i; return { kind, youName: this.names[i], rivalName: this.names[o], message: this.message() }; }
  /** {racks, markers, path, ghost} or null */
  scene() { return this.sc; }
  setScene(sc) { this.sc = sc ? { racks: [], markers: [], path: null, ghost: null, ...sc } : null; }
  stat(i) { const s = this.s; return [{ label: 'Shots Made', value: `${s.made[i]} / ${s.shots[i]}` }, { label: 'Longest Make', value: s.long[i] ? m1(s.long[i]) + ' m' : null }, { label: 'Best Streak', value: s.bestRun[i] || null }]; }
  outcome(i) { const w = this.s.winner; return w < 0 ? { outcome: 'DRAW', tone: 'neutral' } : this.local ? { outcome: this.names[w].toUpperCase() + ' WINS', tone: 'win' } : w === i ? { outcome: 'YOU WIN', tone: 'win' } : { outcome: this.names[w].toUpperCase() + ' WINS', tone: 'loss' }; }
  result(pid) { const i = this.local ? Math.max(0, this.s.winner) : this.me(pid); return { mode: this.id, winner: this.s.winner, reason: this.s.reason, best: null, notes: [], ...this.outcome(i), ...this.summary(i) }; }
  summary() { return {}; }
  records() { return []; }
}

// ======================================================================== HORSE
export const TOL = { pos: 0.9, dir: 0.9, run: 1.6 };
export function signature(a) {
  const h = HOOPS[a.hoop || 0], to = Math.atan2(h.x - a.x, h.z - a.z), dir = a.run > TOL.run ? wrap(Math.atan2(a.vx, a.vz) - to) : null;
  return { x: a.x, z: a.z, dist: a.dist, fam: FAMILY[a.type] || a.type, variant: a.type === 'dunk' ? a.variant : '', air: a.air, dir, run: a.run, move: moveOf(a.moves), board: a.board > 0, floor: a.type === 'throw' ? a.floor : 0, behind: a.behind };
}
export function describe(g) {
  const L = [m1(g.dist) + ' m', g.fam === 'dunk' ? `${cap(g.variant === 'one' || g.variant === 'two' ? g.variant + '-Hand' : g.variant)} Dunk` : LABEL[g.fam]]; if (g.move && g.move !== 'stepback') L.push('off a ' + MOVE[g.move]); if (g.dir !== null && g.fam !== 'layup' && g.fam !== 'dunk') L.push(Math.abs(g.dir) < 0.8 ? 'Moving In' : Math.abs(g.dir) > 2.3 ? 'Moving Away' : g.dir > 0 ? 'Drifting Left' : 'Drifting Right');
  if (g.board && g.fam !== 'dunk') L.push('Bank Shot'); if (g.floor) L.push(g.floor + (g.floor > 1 ? ' Floor Bounces' : ' Floor Bounce')); if (g.behind) L.push('Behind the Board'); return L.join(' · ');
}
/** '' when attempt `a` reproduces signature `g`, otherwise what was different. */
export function compare(g, a) {
  const q = signature(a), loose = g.fam === 'layup' || g.fam === 'dunk' || g.fam === 'reverse'; if (Math.hypot(q.x - g.x, q.z - g.z) > TOL.pos + (loose ? 0.5 : 0)) return 'WRONG SPOT'; if (q.fam !== g.fam) return 'NEEDS A ' + LABEL[g.fam].toUpperCase(); if (g.variant && g.variant !== 'one' && g.variant !== 'two' && q.variant !== g.variant) return 'NEEDS A ' + g.variant.toUpperCase();
  if (g.move && q.move !== g.move) return 'NEEDS THE ' + MOVE[g.move].toUpperCase(); if (g.air && !q.air) return 'FEET WERE ON THE FLOOR'; if (g.dir !== null && (q.dir === null || Math.abs(wrap(q.dir - g.dir)) > TOL.dir)) return 'WRONG APPROACH';
  if (g.board && !loose && !q.board) return 'NO BACKBOARD'; if (g.floor && q.floor !== g.floor) return `NEEDS ${g.floor} FLOOR BOUNCE${g.floor > 1 ? 'S' : ''}`; return '';
}
const TURN_S = 24;
class Horse extends Duo {
  constructor(id, w, o) { super(id, w, o); this.rec3d = true; Object.assign(this.s, { letters: [0, 0], setter: 0, sig: null, ghost: null, used: [], outs: [1, 1], clock: TURN_S, sets: [0, 0], copies: [0, 0], next: null }); }
  setup() { this.setTurn(0); }
  begin() { this.phase('set'); }
  lock(i) { const s = this.s; if (i !== s.turn) return LOCK.ALL; return s.phase === 'gap' ? LOCK.NOBALL | LOCK.PASS : 0; }
  setTurn(i) { // the setter picks any shot
    const s = this.s; s.setter = s.turn = i; s.sig = null; s.ghost = null; s.clock = TURN_S; s.rec = null; if (s.phase !== 'ready') this.phase('set'); this.setScene(null); this.bench(1 - i); this.w.place(this.ids[i], TOP[0], TOP[1], faceTo(TOP[0], TOP[1], H0)); this.w.giveBall(this.ids[i], this.fresh().id);
  }
  copyTurn() {
    const s = this.s, g = s.sig, i = 1 - s.setter; s.turn = i; s.clock = TURN_S; s.rec = null; this.phase('match'); this.bench(s.setter); const dx = g.x - H0.x, dz = g.z - H0.z, d = Math.hypot(dx, dz) || 1, b = 1.4;
    const x = clamp(g.x + dx / d * b, -7, 7), z = clamp(g.z + dz / d * b, -13.4, 6); this.w.place(this.ids[i], x, z, faceTo(x, z, H0)); this.w.giveBall(this.ids[i], this.fresh().id);
    this.setScene({ markers: [{ x: g.x, z: g.z, r: TOL.pos, color: AMBER }], path: s.ghost ? s.ghost.path : null });
  }
  /** The ghost replays the setter's recorded body in a loop while the shot is being copied. */
  scene() { const s = this.s, g = s.ghost; if (!this.sc || !g) return this.sc; const L = (g.poses.length - 1) * g.dt; return { ...this.sc, ghost: { ...poseAt(g, s.t % (L + 0.8)), look: g.look } }; }
  attempt(a, i) {
    const s = this.s; if (i !== s.turn || s.phase !== 'set' && s.phase !== 'match') return;
    if (s.phase === 'set') {
      if (!a.made) { this.say('MISSED · ' + this.names[1 - i].toUpperCase() + ' SETS', 'acc'); return this.gap('set', 1 - i); }
      const g = signature(a); if (s.used.some((u) => u.by === i && u.fam === g.fam && Math.hypot(u.x - g.x, u.z - g.z) < 0.8 && u.move === g.move)) { this.foul('ALREADY USED · PICK A NEW SHOT'); return this.gap('set', 1 - i); }
      s.sig = g; s.ghost = this.take(); s.sets[i]++; s.used.push({ by: i, fam: g.fam, x: g.x, z: g.z, move: g.move }); this.say('SET · ' + describe(g), 'good', 2); return this.gap('match', 1 - i);
    }
    const why = compare(s.sig, a); if (a.made && !why) { s.copies[i]++; this.say('MATCHED', 'good'); return this.gap('set', s.setter); } this.letter(i, a.made ? why : 'MISSED');
  }
  letter(i, why) { const s = this.s; s.letters[i]++; const l = 'HORSE'[s.letters[i] - 1]; this.foul(`${why} · ${this.names[i].toUpperCase()} GETS AN ${l}`, 2); if (s.letters[i] >= 5) return this.finish(1 - i, 'HORSE'); this.gap('set', s.setter); }
  gap(kind, i) { this.s.next = { kind, i }; this.phase('gap'); }
  action(pid, k) {
    const s = this.s, i = this.local ? s.turn : this.ix(pid); if (i !== s.turn || s.phase !== 'set' && s.phase !== 'match' || this.flying()) return false;
    if (k === 'timeout') { if (!s.outs[i]) return false; s.outs[i]--; s.clock += 30; this.say('TIMEOUT · +30 SECONDS', 'acc'); this.sig('whistle'); return true; }
    if (k === 'skip') { if (s.phase === 'set') { this.say('TURN PASSED', 'acc'); this.gap('set', 1 - i); } else this.letter(i, 'SKIPPED'); return true; } return false;
  }
  tick() {
    const s = this.s; if (s.phase === 'gap') { if (s.t < 1.9) return; const n = s.next; return n.kind === 'match' ? this.copyTurn() : (this.phase('set'), this.setTurn(n.i)); }
    if (this.flying() || this.P(s.turn).shot || this.P(s.turn).dk) return; this.ballBoy(s.turn); s.clock -= DT; if (s.clock <= 0) { if (s.phase === 'set') { this.foul('SHOT CLOCK'); this.gap('set', 1 - s.turn); } else this.letter(s.turn, 'SHOT CLOCK'); }
  }
  hud(pid) {
    const s = this.s, i = this.me(pid), o = 1 - i, mine = s.turn === i, copy = s.sig && s.phase !== 'set', left = Math.ceil(Math.max(0, s.clock)), who = this.names[s.turn].toUpperCase();
    return { ...this.base(pid, 'horse'), letters: [s.letters[i], s.letters[o]], clock: Math.max(0, s.clock), objective: s.sig ? describe(s.sig) : null, note: s.sig ? (mine || !copy ? 'RECREATE THE SHOT' : this.names[1 - s.setter].toUpperCase() + ' MUST COPY') : null, ghost: !!s.ghost, turn: this.turn, timeouts: s.outs[i], canSkip: mine && (s.phase === 'set' || s.phase === 'match'),
      prompt: s.phase === 'ready' || s.phase === 'gap' ? '' : s.phase === 'set' ? (mine ? `YOUR SHOT TO SET · ${left}` : `${who} IS SETTING · ${left}`) : mine ? `YOUR TURN TO MATCH · ${left}` : `${who} IS MATCHING · ${left}` };
  }
  summary(i) { const s = this.s; return { title: 'HORSE', score: `${s.letters[1 - i]} – ${s.letters[i]}`, stats: [{ label: 'Letters Taken', value: s.letters[i] ? 'HORSE'.slice(0, s.letters[i]) : 'None', accent: true }, { label: 'Shots Set', value: s.sets[i] }, { label: 'Shots Matched', value: s.copies[i] }, ...this.stat(i)] }; }
}

// ======================================================================== THREE-POINT DUEL
const RACK_T = 60, RACKS = 5, PER = 5;
const SPOTS = [[-6.98, 0.35], [-5.08, 5.08], [0, 7.18], [5.08, 5.08], [6.98, 0.35]];
class Duel3 extends Duo {
  constructor(id, w, o) { super(id, w, o); this.split = !this.local && o.layout !== 'turns'; this.need = Math.floor((o.rounds || 3) / 2) + 1; this.time = o.seconds || RACK_T; w.s.half = !this.split; w.s.shotOnly = 'three';
    Object.assign(this.s, { round: 1, sets: [0, 0], best: [0, 0], total: [0, 0], sudden: false, pairs: 0, lanes: [0, 1].map((i) => this.lane(i)), old: [], log: [], next: '' }); }
  lane(i) { return { hoop: this.split ? i : 0, rack: 0, idx: 0, score: 0, dots: [], clock: this.time, live: 0, wait: 0, on: false, over: false, combo: 0 }; }
  spot(i, k) { const L = this.s.lanes[i], h = HOOPS[L.hoop], q = SPOTS[k]; return [h.x + q[0] * h.face, h.z + q[1] * h.face]; }
  setup() { this.round(false); }
  round(sudden) {
    const s = this.s; s.sudden = sudden; s.turn = 0; s.log = []; this.clearBalls(true); s.lanes = [0, 1].map((i) => { const L = this.lane(i); if (sudden) { L.rack = 2; L.clock = 12; } L.on = this.split || i === 0; return L; });
    for (const i of [0, 1]) if (s.lanes[i].on) this.stand(i); else this.bench(i); this.draw();
  }
  stand(i) { const L = this.s.lanes[i], [x, z] = this.spot(i, L.rack); this.w.place(this.ids[i], x, z, faceTo(x, z, HOOPS[L.hoop])); }
  clearBalls(all) { const s = this.s, w = this.w, t = w.s.tick; if (all) { for (const b of w.s.balls.slice()) w.removeBall(b.id); s.old = []; s.tr = {}; return; } if (s.old.length && t - s.old[0][1] > 200 && !s.tr[s.old[0][0]]) w.removeBall(s.old.shift()[0]); }
  lock(i) { const s = this.s, L = s.lanes[i], live = s.phase === 'play' && L.on && !L.over; return live ? LOCK.ACT : L.on ? LOCK.NOBALL | LOCK.PASS : LOCK.ALL; }
  draw() { // racks as they really stand, rebuilt only when a ball leaves
    const s = this.s, racks = [], markers = [], n = s.sudden ? 1 : PER;
    for (const i of [0, 1]) { const L = s.lanes[i]; if (!L.on) continue; const h = HOOPS[L.hoop];
      for (let k = s.sudden ? 2 : 0; k < (s.sudden ? 3 : RACKS); k++) { const [x, z] = this.spot(i, k), dx = (x - h.x) * h.face, dz = (z - h.z) * h.face, d = Math.hypot(dx, dz), corner = k === 0 || k === 4, side = k > 2 ? -1 : 1, ox = corner ? 0 : dz / d * 0.85 * side, oz = corner ? 0.95 : -dx / d * 0.85 * side;
        racks.push({ x: x + ox * h.face, z: z + oz * h.face, yaw: faceTo(x, z, h), balls: Array.from({ length: PER }, (_, j) => (j >= n || k < L.rack || k === L.rack && j < L.idx ? null : s.sudden ? 'classic' : j === PER - 1 ? 'money' : 'street')) }); }
      if (!L.over && L.rack < RACKS) { const [x, z] = this.spot(i, L.rack); markers.push({ x, z, r: 0.7, color: AMBER }); } }
    this.setScene({ racks, markers });
  }
  attempt(a, i) { const s = this.s, L = s.lanes[i], n = s.log.findIndex((q) => q.ball === a.ball); if (n < 0) return; const q = s.log.splice(n, 1)[0]; L.live = Math.max(0, L.live - 1); const ok = a.made && q.ok; L.dots[q.dot] = ok ? 'made' : 'miss'; if (ok) { L.score += q.pts; L.combo++; if (q.pts > 1) this.say('MONEY BALL', 'good', 1); } else L.combo = 0; }
  tick(ev) {
    const s = this.s, w = this.w;
    for (const e of ev) if (e.type === 'release') { const i = this.ix(e.player), L = s.lanes[i], b = w.ball(e.ball); if (!L || !b) continue; b.dead = true; const [x, z] = this.spot(i, Math.min(L.rack, RACKS - 1)), legal = shotValue(e.x, e.z, L.hoop) === 3 && Math.hypot(e.x - x, e.z - z) < 2.4 && e.hoop === L.hoop; if (!legal) this.foul('FOOT ON THE LINE', 1.2);
      s.log.push({ ball: e.ball, pts: b.skin === 'money' ? 2 : 1, ok: legal, dot: L.dots.length }); L.dots.push('todo'); L.live++; s.old.push([e.ball, e.tick]); }
    this.clearBalls(false);
    if (s.phase === 'gap') { if (s.t > 2.6) { if (s.next === 'end') return this.finish(s.sets[0] > s.sets[1] ? 0 : 1, 'rounds'); if (s.next === 'draw') return this.finish(-1, 'draw'); this.phase('ready'); this.round(s.next === 'sudden'); } return; }
    if (s.phase !== 'play') return; let busy = false;
    for (const i of [0, 1]) {
      const L = s.lanes[i], p = this.P(i); if (!L.on) continue; if (L.over) { if (L.live) busy = true; continue; } busy = true; L.clock = Math.max(0, L.clock - DT);
      if (p.ball < 0 && L.idx >= (s.sudden ? 1 : PER)) { L.idx = 0; L.rack++; if (s.sudden || L.rack >= RACKS) L.over = true; this.draw(); if (L.over) continue; }
      if (L.clock <= 0) { L.over = true; this.sig('buzzer'); if (p.ball >= 0) { const id = p.ball; w.drop(p); w.ball(id).dead = true; s.old.push([id, w.s.tick]); } this.draw(); continue; }
      if (p.ball < 0 && p.grounded && p.follow <= 0) { const [x, z] = this.spot(i, L.rack); if (Math.hypot(p.x - x, p.z - z) < 1.0 && ++L.wait > 8) { L.wait = 0; const b = w.addBall({ skin: s.sudden ? 'classic' : L.idx === PER - 1 ? 'money' : 'street' }); w.giveBall(p.id, b.id); L.idx++; this.draw(); } }
    }
    if (busy) return; if (!this.split && s.turn === 0) { s.turn = 1; s.lanes[1].on = true; s.lanes[0].on = false; this.bench(0); this.stand(1); this.draw(); this.say(this.names[1].toUpperCase() + ' IS UP', 'acc'); this.sig('whistle'); return; }
    this.endRound();
  }
  endRound() {
    const s = this.s, a = s.lanes[0].score, b = s.lanes[1].score; if (!s.sudden) { s.total[0] += a; s.total[1] += b; s.best[0] = Math.max(s.best[0], a); s.best[1] = Math.max(s.best[1], b); } this.phase('gap');
    if (a === b) { if (s.sudden && ++s.pairs >= 10) { s.next = 'draw'; return; } s.next = 'sudden'; this.say(`${a} – ${b} · SUDDEN DEATH`, 'acc', 2.4); return; }
    const w = a > b ? 0 : 1; s.sets[w]++; s.round++; s.next = s.sets[w] >= this.need ? 'end' : 'round'; this.say(`${this.names[w].toUpperCase()} TAKES THE ROUND · ${Math.max(a, b)} – ${Math.min(a, b)}`, 'good', 2.4);
  }
  hud(pid) {
    const s = this.s, i = this.me(pid), L = s.lanes[i], R = s.lanes[1 - i], n = s.sudden ? 1 : PER, hand = this.P(i).ball >= 0, from = s.sudden ? 0 : Math.min(RACKS - 1, L.rack) * PER, at = L.idx - (hand ? 1 : 0), dots = Array.from({ length: n }, (_, j) => { const d = L.dots[from + j]; return d === 'made' || d === 'miss' ? d : j === at && !L.over ? 'next' : j === PER - 1 ? 'money' : 'todo'; });
    return { ...this.base(pid, 'shootout'), you: L.score, rival: R.score, score: L.score, max: s.sudden ? 1 : 30, clock: L.clock, rack: s.sudden ? null : Math.min(RACKS, L.rack + 1), racks: RACKS, combo: L.combo, dots, note: `${this.names[1 - i].toUpperCase()} ${R.score} · ROUNDS ${s.sets[i]} – ${s.sets[1 - i]}`, prompt: s.phase === 'play' && !L.on ? `${this.names[1 - i].toUpperCase()} IS SHOOTING` : s.sudden ? 'SUDDEN DEATH · ONE BALL' : '', turn: this.turn };
  }
  summary(i) { const s = this.s; return { title: 'THREE-POINT DUEL', score: `${s.sets[i]} – ${s.sets[1 - i]}`, stats: [{ label: 'Best Round', value: `${s.best[i]} / 30`, accent: true }, { label: 'Total Points', value: s.total[i] }, { label: 'Rounds Won', value: s.sets[i] }, ...this.stat(i)] }; }
  records() { return this.time === RACK_T ? [0, 1].filter((i) => this.s.best[i] > 0).map((i) => ({ board: 'shootout', pid: this.ids[i], value: this.s.best[i], unit: 'pts', detail: 'Three-Point Duel' })) : []; }
}

// ======================================================================== KNOCKOUT
const LINE_Z = H0.z + COURT.FT - HOOP.FROM_END;
class Knockout extends Duo {
  constructor(id, w, o) { super(id, w, o, [0, 0]); this.target = o.rounds === 1 ? 1 : o.rounds === 5 ? 5 : 3; Object.assign(this.s, { front: 0, first: [true, true], shot: [false, false], balls: [-1, -1], wins: [0, 0], round: 1, saves: [0, 0], idles: [0, 0], next: 0 }); }
  setup() { this.line(0); }
  line(front) {
    const s = this.s, w = this.w; s.front = s.turn = front; s.first = [true, true]; s.shot = [false, false]; s.tr = {}; for (const b of w.s.balls.slice()) w.removeBall(b.id);
    for (const i of [front, 1 - front]) { w.place(this.ids[i], 0, LINE_Z + (i === front ? 0.25 : 1.7), 0); const b = w.addBall({ skin: i ? 'classic' : 'street' }); s.balls[i] = b.id; w.giveBall(this.ids[i], b.id); } this.setScene({ markers: [{ x: 0, z: LINE_Z + 0.35, r: 0.8, color: AMBER }] });
  }
  atLine(i) { const p = this.P(i); return Math.abs(p.x) < COURT.KEY_W / 2 + 0.3 && p.z > LINE_Z - 0.05 && p.z < LINE_Z + 4; }
  lock(i) { const s = this.s; if (s.phase === 'gap') return LOCK.NOBALL | LOCK.PASS; let m = LOCK.PASS; if (s.first[i] && !this.P(i).shot && (!this.atLine(i) || s.front !== i && !s.shot[s.front])) m |= LOCK.SHOOT; return m; }
  pre(cmds) { super.pre(cmds); const s = this.s; for (const i of [0, 1]) { const b = this.w.ball(s.balls[i]); if (!b) continue; const p = this.P(i), q = this.P(1 - i), d = Math.hypot(p.x - b.p[0], p.z - b.p[2]), e = Math.hypot(q.x - b.p[0], q.z - b.p[2]); b.dead = b.owner < 0 && e < 2.4 && (e < d || d > 2.4); } } // only its owner may pick a ball up
  attempt(a, i) {
    const s = this.s; if (s.phase !== 'play' || a.ball !== s.balls[i] || !a.made || a.type === 'throw') return; if (a.dist < 4) s.saves[i]++;
    if (i === s.front) { s.front = s.turn = 1 - i; s.first[i] = true; s.shot[i] = false; this.say(this.names[i].toUpperCase() + ' SURVIVES', 'good', 1.1); return; }
    s.wins[i]++; this.say(this.names[1 - i].toUpperCase() + ' IS KNOCKED OUT', 'bad', 2); this.sig('whistle'); if (s.wins[i] >= this.target) return this.finish(i, 'knockout'); s.next = 1 - i; this.phase('gap');
  }
  tick(ev) {
    const s = this.s, w = this.w; for (const e of ev) if (e.type === 'release') { const i = this.ix(e.player); if (i >= 0) { s.first[i] = false; s.shot[i] = true; } }
    if (s.phase === 'gap') { if (s.t > 2.2) { s.round++; this.phase('ready'); this.line(s.next); } return; }
    for (const i of [0, 1]) { const p = this.P(i), b = w.ball(s.balls[i]); if (p.ball >= 0 && p.ball !== s.balls[i]) w.drop(p); if (b && b.owner < 0 && b.oob && !s.tr[b.id]) { if (++s.idles[i] > 50 && p.grounded) { s.idles[i] = 0; w.giveBall(p.id, b.id); } } else s.idles[i] = 0; }
  }
  hud(pid) { const s = this.s, i = this.me(pid), front = s.front === i, o = this.names[1 - i].toUpperCase(); return { ...this.base(pid, 'match'), you: s.wins[i], rival: s.wins[1 - i], target: this.target, note: 'ROUND ' + s.round, objective: s.phase !== 'play' ? null : s.first[i] ? (front || s.shot[s.front] ? (this.atLine(i) ? 'SHOOT FROM THE LINE' : 'GET BEHIND THE LINE') : 'WAIT FOR THE FIRST SHOT') : front ? 'SCORE BEFORE ' + o : `SCORE TO KNOCK ${o} OUT`, prompt: front ? 'YOU ARE UP FIRST' : 'YOU ARE CHASING', turn: this.turn }; }
  summary(i) { const s = this.s; return { title: 'KNOCKOUT', score: `${s.wins[i]} – ${s.wins[1 - i]}`, stats: [{ label: 'Knockouts', value: s.wins[i], accent: true }, { label: 'Close-Range Saves', value: s.saves[i] }, ...this.stat(i)] }; }
}

// ======================================================================== TRICK SHOT DUEL
export const DECLARE = ['bank', 'bounce', 'behind', 'deep', 'moving', 'move'];
const PREP = 10, TRY = 22;
/** Points for a made shot from what the shot measurably did. Dribbles and rim contacts are worth nothing. */
export function trickScore(a, declared = []) {
  const f = [], add = (k, v) => { if (v > 0) f.push([k, Math.round(v)]); }, h = HOOPS[a.hoop || 0], fam = FAMILY[a.type], side = Math.abs(Math.atan2(a.x - h.x, (a.z - h.z) * h.face)), met = { bank: a.board > 0 && a.type !== 'dunk', bounce: a.type === 'throw' && a.floor > 0, behind: a.behind, deep: a.dist >= 9, moving: a.run > 2.5, move: !!moveOf(a.moves) };
  add(`${m1(a.dist)} m`, Math.max(0, a.dist - 3) * 6); if (a.type !== 'dunk') { add('Hard Angle', side > 1.2 && !a.behind ? 12 : 0); add('Bank', met.bank ? 15 : 0); add('Clean', a.swish && a.dist > 4 ? 8 : 0); }
  add('Floor Bounce', met.bounce ? 40 * Math.min(2, a.floor) : 0); add('Behind the Board', met.behind ? 40 : 0); add('On the Run', met.moving ? 12 : 0); add(LABEL[fam], { fade: 12, stepback: 12, run: 10, hook: 12, floater: 8, reverse: 12, throw: 10 }[fam] || 0); add('Off a ' + (MOVE[moveOf(a.moves)] || ''), met.move ? 8 : 0);
  if (a.type === 'dunk') add(cap(a.variant) + ' Dunk', { windmill: 38, tomahawk: 32, reverse: 32, two: 20 }[a.variant] || 18);
  const ok = declared.every((k) => met[k]), sum = f.reduce((n, q) => n + q[1], 0); return { ok, points: ok ? Math.round(sum * (1 + 0.25 * declared.length)) : 0, parts: f };
}
class Trick extends Duo {
  constructor(id, w, o) { super(id, w, o); this.rec3d = true; this.turns = o.rounds || 3; Object.assign(this.s, { pts: [0, 0], n: 0, clock: PREP, declared: [], past: [], best: null, bestPts: [0, 0], last: null }); }
  setup() { this.give(0); }
  give(i) { const s = this.s; s.turn = i; s.declared = []; s.rec = null; s.clock = PREP; this.bench(1 - i); this.w.place(this.ids[i], TOP[0], TOP[1], 0); this.w.giveBall(this.ids[i], this.fresh('campus').id); }
  begin() { this.phase('prep'); }
  lock(i) { const s = this.s; if (i !== s.turn) return LOCK.ALL; return s.phase === 'prep' || s.phase === 'gap' ? LOCK.SHOOT | LOCK.PASS : 0; }
  action(pid, k, v) {
    const s = this.s, i = this.local ? s.turn : this.ix(pid); if (i !== s.turn || s.phase !== 'prep') return false; if (k === 'skip') { this.go(); return true; }
    if (k !== 'declare' || !Array.isArray(v) || v.length > 3 || !v.every((q) => DECLARE.includes(q)) || new Set(v).size !== v.length) return false; s.declared = v.slice(); return true;
  }
  go() { this.phase('play'); this.s.clock = TRY; this.say('GO', 'good', 0.8); this.sig('whistle'); }
  attempt(a, i) {
    const s = this.s; if (i !== s.turn || s.phase !== 'play') return; let pts = 0, q = null;
    if (a.made) { q = trickScore(a, s.declared); pts = q.points; const fam = FAMILY[a.type], bank = a.board > 0, same = s.past.some((u) => u.by === i && u.fam === fam && Math.hypot(u.x - a.x, u.z - a.z) < 1.5 && u.bank === bank); if (same) pts = Math.round(pts / 2); s.past.push({ by: i, fam, x: a.x, z: a.z, bank }); const rec = this.take(); if (pts > s.bestPts[i]) s.bestPts[i] = pts; if (pts && (!s.best || pts > s.best.points)) s.best = { by: i, points: pts, parts: q.parts, text: describe(signature(a)), replay: rec };
      this.say(!q.ok ? 'NOT THE SHOT YOU CALLED · 0' : `+${pts}${same ? ' · REPEATED SHOT' : ''}`, q.ok ? 'good' : 'bad', 2.2); } else this.say('MISSED · 0', 'bad', 1.8);
    s.pts[i] += pts; s.last = { by: i, points: pts, parts: q ? q.parts : [] }; this.phase('gap');
  }
  tick() {
    const s = this.s; if (s.phase === 'gap') { if (s.t < 2.4) return; s.n++; if (s.n >= this.turns * 2 && s.n % 2 === 0 && (s.pts[0] !== s.pts[1] || s.n >= this.turns * 2 + 6)) return this.finish(s.pts[0] === s.pts[1] ? -1 : s.pts[0] > s.pts[1] ? 0 : 1, 'points'); this.phase('prep'); return this.give(s.n % 2); }
    if (this.flying() || this.P(s.turn).shot || this.P(s.turn).dk) return; this.ballBoy(s.turn); s.clock -= DT; if (s.clock > 0) return; if (s.phase === 'prep') this.go(); else { this.foul('TIME · 0'); this.phase('gap'); }
  }
  hud(pid) { const s = this.s, i = this.me(pid), mine = i === s.turn, who = this.names[s.turn].toUpperCase(); return { ...this.base(pid, 'match'), you: s.pts[i], rival: s.pts[1 - i], target: 0, note: `ATTEMPT ${(s.n >> 1) + 1} / ${Math.max(this.turns, (s.n >> 1) + 1)}`, clock: Math.max(0, s.clock), turn: this.turn, declared: s.declared, parts: s.last ? s.last.parts : [], canDeclare: mine && s.phase === 'prep', objective: s.declared.length ? 'CALLED: ' + s.declared.join(' + ').toUpperCase() : null, prompt: s.phase === 'prep' ? (mine ? 'PLAN YOUR SHOT' : who + ' IS PLANNING') : s.phase === 'play' ? (mine ? 'ONE SHOT' : who + ' IS UP') : '' }; }
  summary(i) { const s = this.s, b = s.best; return { title: 'TRICK SHOT DUEL', score: `${s.pts[i]} – ${s.pts[1 - i]}`, best: b ? { label: 'SHOT OF THE GAME · ' + this.names[b.by].toUpperCase(), text: `${b.text} · ${b.points} pts` } : null, replay: b ? b.replay : null, stats: [{ label: 'Best Shot', value: s.bestPts[i] ? s.bestPts[i] + ' pts' : null, accent: true }, ...this.stat(i)] }; }
  records() { return [0, 1].filter((i) => this.s.bestPts[i] > 0).map((i) => ({ board: 'trick', pid: this.ids[i], value: this.s.bestPts[i], unit: 'pts', detail: this.s.best.by === i ? this.s.best.text : 'Trick Shot Duel' })); }
}

// ======================================================================== DUO RUSH (co-op)
const RUSH_T = 90, SWIFT = 15;
export const OBJECTIVES = {
  passes: { text: 'Five passes in a row', pts: 100, n: 5 }, bounce: { text: 'Score off a bounce pass', pts: 200, n: 1 }, oop: { text: 'Finish an alley-oop', pts: 300, n: 1 }, threes: { text: 'A three from each of you', pts: 300, n: 2 },
  bank: { text: 'Bank one in off a pass', pts: 200, n: 1 }, givego: { text: 'Give and go: pass, get it back, score', pts: 250, n: 1 }, swap: { text: 'Both swap sides, then score', pts: 200, n: 1 },
};
class Rush extends Duo {
  constructor(id, w, o) { super(id, w, o, [0, 0]); this.time = o.seconds || RUSH_T; Object.assign(this.s, { clock: this.time, score: 0, combo: 1, bestCombo: 1, deck: [], cur: '', at: 0, n: 0, chain: [], last: -1, side: [0, 0], crossed: [false, false], by: [0, 0], hits: [], passes: 0, oops: 0, buzz: false }); }
  setup() { const w = this.w; w.place(this.ids[0], -2.6, -5.6, faceTo(-2.6, -5.6, H0)); w.place(this.ids[1], 2.6, -5.6, faceTo(2.6, -5.6, H0)); w.giveBall(this.ids[0], this.fresh().id); this.deal(); }
  shuffle() { const s = this.s, D = Object.keys(OBJECTIVES), p = s.cur; for (let i = D.length - 1; i > 0; i--) { const j = Math.floor(rand(this.w.s) * (i + 1)); [D[i], D[j]] = [D[j], D[i]]; } if (D[0] === p) D.push(D.shift()); s.deck = D; }
  deal() { const s = this.s; if (!s.deck.length) this.shuffle(); s.cur = this.o.order?.[s.hits.length] || s.deck.shift(); s.at = s.clock; s.n = 0; s.last = -1; s.chain = []; s.side = [0, 1].map((i) => Math.sign(this.P(i).x) || 1); s.crossed = [false, false]; }
  hit(i) { const s = this.s, O = OBJECTIVES[s.cur]; s.combo = s.hits.length && s.at - s.clock < SWIFT ? Math.min(5, s.combo + 1) : 1; const v = O.pts * s.combo; s.bestCombo = Math.max(s.bestCombo, s.combo); s.score += v; s.hits.push(s.cur); if (i >= 0) s.by[i] += v; else { s.by[0] += v / 2; s.by[1] += v / 2; } this.sig('objective', { id: s.cur, points: v, combo: s.combo }); this.say(`+${v}${s.combo > 1 ? ' · ×' + s.combo : ''}`, 'good', 1.2); this.deal(); }
  action(pid, k) { if (k !== 'skip' || this.s.phase !== 'play') return false; this.s.combo = 1; this.say('SKIPPED', 'acc', 0.8); this.deal(); return true; }
  attempt(a, i) {
    const s = this.s, k = s.cur, c = s.chain; s.chain = []; if (!a.made) { if (k === 'threes') { s.n = 0; s.last = -1; } return; } if (a.oop) s.oops++; const from = c[c.length - 1], passed = from && from.to === i && from.from !== i, fresh = passed && a.tick - from.tick < 360, three = a.type !== 'throw' && shotValue(a.x, a.z, 0) === 3; s.score += 10;
    if (k === 'bounce' && fresh && from.kind === 'bounce' || k === 'oop' && a.oop && passed || k === 'bank' && a.board && fresh || k === 'swap' && s.crossed[0] && s.crossed[1]) this.hit(i);
    else if (k === 'givego') { const p = c[c.length - 2]; if (fresh && p && p.from === i && p.to === 1 - i && from.tick - p.tick < 300) this.hit(i); }
    else if (k === 'threes') { if (!three) { s.n = 0; s.last = -1; } else if (s.last !== i) { s.last = i; if (++s.n >= 2) this.hit(i); } }
  }
  tick(ev) {
    const s = this.s; for (const e of ev) {
      if (e.type === 'catch' && e.from !== e.player && this.ix(e.from) >= 0 && (e.kind === 'chest' || e.kind === 'bounce' || e.kind === 'lob')) { s.chain.push({ from: this.ix(e.from), to: this.ix(e.player), kind: e.kind, tick: e.tick }); if (s.chain.length > 6) s.chain.shift(); s.passes++; if (s.cur === 'passes' && ++s.n >= 5) this.hit(-1); }
      else if (e.type === 'lost' || e.type === 'oob' || e.type === 'rebound' || e.type === 'catch') { s.chain = []; if (s.cur === 'passes') s.n = 0; }
    }
    if (s.cur === 'swap') for (const i of [0, 1]) if (Math.sign(this.P(i).x) === -s.side[i] && Math.abs(this.P(i).x) > 0.8) s.crossed[i] = true;
    const b = this.w.ball(s.ball); if (b && b.owner < 0 && b.oob) { if (++s.idle > 36) { const to = b.last === this.ids[0] ? 1 : 0; if (this.P(to).grounded) { s.idle = 0; this.w.giveBall(this.ids[to], b.id); s.tr = {}; } } } else s.idle = 0;
    s.clock = Math.max(0, s.clock - DT); if (s.clock > 0) return; if (!s.buzz) { s.buzz = true; if (this.flying()) this.sig('buzzer'); } if (!this.flying()) this.finish(-2, 'time');
  }
  lock() { return this.s.clock <= 0 ? LOCK.NOBALL | LOCK.PASS : 0; }
  hud(pid) { const s = this.s, O = OBJECTIVES[s.cur], left = s.cur === 'swap' ? `${s.crossed.filter(Boolean).length} / 2 swapped` : O.n > 1 ? `${s.n} / ${O.n}` : '', w = Math.ceil(SWIFT - (s.at - s.clock)); return { ...this.base(pid, 'rush'), score: s.score, combo: s.combo, clock: s.clock, objective: O.text + (left ? ' · ' + left : ''), note: this.names.join(' + ').toUpperCase(), prompt: s.hits.length && w > 0 ? `${w} S FOR ×${Math.min(5, s.combo + 1)}` : '' }; }
  outcome() { return { outcome: 'TIME', tone: 'neutral' }; }
  summary(i) { const s = this.s; return { title: 'DUO RUSH', score: s.score, team: true, stats: [{ label: 'Objectives', value: s.hits.length, accent: true }, { label: 'Best Combo', value: '×' + s.bestCombo }, { label: 'Passes Caught', value: s.passes }, { label: 'Alley-Oops', value: s.oops }, ...this.stat(i)] }; }
  records() { const s = this.s; return s.hits.length && s.passes && this.time === RUSH_T ? [{ board: 'rush', pid: this.ids[0], value: s.score, unit: 'pts', detail: `${s.hits.length} objectives, best combo ×${s.bestCombo}` }] : []; }
}

// ======================================================================== ALLEY-OOP LAB (co-op)
class OopLab extends Duo {
  constructor(id, w, o) { super(id, w, o, [0, 0]); this.max = o.attempts || 10; Object.assign(this.s, { n: 0, score: 0, combo: 0, best: 0, dots: [], clock: 18, thrown: false, caught: false, oops: [0, 0], dimes: [0, 0], dunks: 0 }); }
  setup() { this.round(0); }
  round(passer) { const s = this.s, w = this.w, side = s.n % 4 < 2 ? 1 : -1; s.turn = passer; s.thrown = s.caught = false; s.clock = 18; s.tr = {}; w.place(this.ids[passer], 3.4 * side, -7.2, faceTo(3.4 * side, -7.2, H0)); w.place(this.ids[1 - passer], -2.6 * side, -6.0, faceTo(-2.6 * side, -6, H0)); w.giveBall(this.ids[passer], this.fresh('campus').id); this.setScene({ markers: [{ x: H0.x, z: H0.z + 0.9, r: 0.6, color: 0x4ade80 }] }); }
  lock(i) { const s = this.s; if (s.phase === 'gap') return LOCK.NOBALL | LOCK.PASS; if (i === s.turn) return LOCK.SHOOT | (s.thrown ? LOCK.PASS : 0); return s.thrown ? 0 : LOCK.btn(BTN.JUMP | BTN.SHOOT); }
  pre(cmds) { super.pre(cmds); const c = cmds[this.ids[this.s.turn]]; if (c && c.a === ACT.PASS) c.b |= BTN.LOB; }
  end(pts, text) { const s = this.s; s.dots.push(pts ? 'made' : 'miss'); s.n++; if (pts) { s.combo++; s.best = Math.max(s.best, s.combo); const v = pts * Math.min(3, s.combo); s.score += v; this.say(`${text} · +${v}`, 'good', 1.6); } else { s.combo = 0; this.say(text, 'bad', 1.6); } this.phase('gap'); }
  attempt(a, i) { const s = this.s; if (s.phase !== 'play' || i === s.turn) return; if (a.made && a.oop && s.caught) { s.oops[i]++; s.dimes[s.turn]++; if (a.type === 'dunk') s.dunks++; this.end(a.type === 'dunk' ? 100 : 60, a.type === 'dunk' ? 'ALLEY-OOP' : 'TIPPED IN'); } else this.end(0, a.made ? 'CATCH IT IN THE AIR' : 'NO FINISH'); }
  tick(ev) {
    const s = this.s; if (s.phase === 'gap') { if (s.t < 1.8) return; if (s.n >= this.max) return this.finish(-2, 'attempts'); this.round(1 - s.turn); return this.phase('play'); } if (s.phase !== 'play') return; const f = this.ids[1 - s.turn];
    for (const e of ev) {
      if (e.type === 'pass') { s.thrown = true; s.clock = Math.min(s.clock, 6); }
      else if (e.type === 'catch' && s.thrown) { if (e.player === f && e.air && e.kind === 'lob') s.caught = true; else return this.end(0, e.player === f ? 'CATCH IT IN THE AIR' : 'PASSER CAUGHT IT'); }
      else if (e.type === 'land' && e.player === f && s.caught && this.P(1 - s.turn).ball >= 0) return this.end(0, 'LANDED WITH THE BALL'); else if (e.type === 'bounce' && s.thrown && !s.caught) return this.end(0, 'TOO LATE');
    }
    if (this.flying()) return; if (!s.thrown) this.ballBoy(s.turn); s.clock -= DT; if (s.clock <= 0) this.end(0, 'TOO SLOW');
  }
  hud(pid) { const s = this.s, i = this.me(pid), pass = i === s.turn; return { ...this.base(pid, 'dunk'), score: s.score, clock: Math.max(0, s.clock), rack: Math.min(this.max, s.n + 1), racks: this.max, combo: Math.max(1, Math.min(3, s.combo + 1)), dots: Array.from({ length: this.max }, (_, k) => s.dots[k] || (k === s.dots.length ? 'next' : 'todo')), note: null, role: pass ? 'passer' : 'finisher', objective: s.phase !== 'play' ? null : pass ? (s.thrown ? 'WATCH THE FINISH' : 'LOB IT TO THE RIM') : s.thrown ? 'JUMP AND SLAM IT' : 'RUN TO THE RIM', prompt: pass ? 'YOU PASS' : 'YOU FINISH', turn: this.turn }; }
  outcome() { const k = this.s.dots.filter((d) => d === 'made').length; return { outcome: `${k} / ${this.max}`, tone: k * 2 >= this.max ? 'win' : 'neutral' }; }
  summary(i) { const s = this.s; return { title: 'ALLEY-OOP LAB', score: s.score, team: true, stats: [{ label: 'Finished', value: s.oops[i], accent: true }, { label: 'Lobs That Counted', value: s.dimes[i] }, { label: 'Team Dunks', value: s.dunks }, { label: 'Best Streak', value: s.best || null }] }; }
}

// ======================================================================== TWO STUDENTS VS THE CAMPUS
/** The one-on-one rules with two on each side. The runtime drives `bots` with BasketballAI. */
export class TwoVTwo extends OneVOne {
  start() { const o = this.opts, R = o.rivals || [], P = o.players || []; for (const i of [0, 1]) this.human(i ? 3 : -3, -5, undefined, P[i]?.id ?? i, 0); this.bot(2, R[0] || 'captain', -2, -8); this.bot(3, R[1] || 'streetballer', 2, -8); super.start(); }
  result(pid) { return { ...super.result(pid), title: 'TWO STUDENTS VS THE CAMPUS', team: true }; }
}

export const DUO = { horse: Horse, duel3: Duel3, knockout: Knockout, trick: Trick, rush: Rush, ooplab: OopLab };
export const DUO_IDS = Object.keys(DUO);
/** createMode for these ids. rivalry and twovtwo run on the one-on-one rules engine. */
export function createDuo(id, world, opts = {}) { const M = DUO[id]; if (!M) throw new Error('unknown duo mode ' + id); return new M(id, world, opts); }
/** Called by modes/index.js so every id is available from createMode. */
export function registerAll(register) { for (const id of DUO_IDS) register(id, (i, w, o) => createDuo(id, w, o)); register('twovtwo', (i, w, o) => new TwoVTwo('twovtwo', w, o)); }
