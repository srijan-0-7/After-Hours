// One engine for every way of playing: innings, who bats, targets, challenges. Scores come only from result events of the world.
import { PITCH, TICK } from '../core/config.js';
import { clamp, rnd } from '../core/vec.js';
import { DELIVERIES } from '../bowling/deliveries.js';
import { BOWLERS, chooseBall, learn, makeModel } from '../ai/bowler.js';
import { batCmd, makeBat } from '../ai/batsman.js';
import { FIELDS, pickField, plug } from '../fielding/fields.js';
import { makeInnings, matchResult, oversText, score } from '../rules/rules.js';

export const LADDER = [['Beginner', 6], ['Easy', 10], ['Intermediate', 14], ['Advanced', 18], ['Expert', 24], ['Legendary', 30], ['Impossible Six', 36]];
export const ZONES = [{ id: 'straight', name: 'Straight drive', az: 0, half: 11 }, { id: 'cover', name: 'Through the covers', az: 42, half: 15 }, { id: 'point', name: 'Past point', az: 82, half: 15 }, { id: 'midwicket', name: 'Through midwicket', az: -55, half: 16 }, { id: 'fine', name: 'Fine leg', az: -140, half: 20 }, { id: 'longoff', name: 'Boundary over long-off', az: 18, half: 12, four: true }];
export const DUO = [['Freshers', 20, 18, 3], ['Roommates', 36, 18, 3], ['Hostel Rivals', 48, 18, 3], ['Campus Heroes', 60, 24, 4], ['Last Men Standing', 24, 12, 1], ['Perfect Partnership', 40, 24, 3]];
// Trick shots. ok(e, h) judges the measured result; h = the bat contact (az in degrees, + = off side of the batter)
export const TRICKS = [
  { id: 'reverse', name: 'Reverse sweep for four', ball: ['offbreak', 3.8, 0.24], hint: 'Q, aim behind point', ok: (e) => e.shot?.id === 'revsweep' && e.runs >= 4 },
  { id: 'scoop', name: 'Scoop over the keeper', ball: ['seam', 4.4, 0.05], hint: 'E, aim straight behind', ok: (e, az) => Math.abs(az) > 140 && e.runs >= 4 },
  { id: 'straight', name: 'Straight six', ball: ['slower', 4.6, 0.12], hint: 'Shift, aim at the bowler', ok: (e, az) => e.runs === 6 && Math.abs(az) < 14 },
  { id: 'gap', name: 'Cover drive through the gap', ball: ['outswing', 4.6, 0.34], hint: 'Along the ground, 35 to 55 degrees', ok: (e, az) => e.runs === 4 && az > 33 && az < 57 },
  { id: 'pull', name: 'Pull over midwicket', ball: ['seam', 8.8, 0.1], hint: 'S, Shift, aim at midwicket', ok: (e, az) => e.runs >= 4 && az < -48 && az > -112 },
  { id: 'yorker', name: 'Boundary off a yorker', ball: ['yorker', 1.6, 0.06], hint: 'Early, straight bat', ok: (e) => e.runs >= 4 },
];
export const HOUSE = { // Gully house rules. Precedence: one-bounce catches replace one-tip-one-hand; the bin beats a boundary; straight sixes are out before zones count.
  oneBounce: { name: 'One bounce catch', text: 'A clean catch after one bounce is out.' }, oneTip: { name: 'One tip, one hand', text: 'After one bounce only a clean one-handed take is out.' }, straightSix: { name: 'Straight six out', text: 'Hit a six straight back over the bowler and you are out.' },
  bin: { name: 'Hit the bin, you are out', text: 'The dustbin at short midwicket gets you out.' }, last: { name: 'Last man batting', text: 'The last batter carries on alone, so every wicket counts.' }, underarm: { name: 'Underarm bowling', text: 'No run-up heroics. Underarm only.' }, zone: { name: 'Double runs at cover', text: 'Runs through the covers count twice.' },
};
export function houseOf(on = {}) { const r = {}; if (on.oneBounce) r.oneBounce = true; else if (on.oneTip) r.oneTip = true; if (on.straightSix) r.straightSix = true; if (on.bin) r.object = [-7, -7]; if (on.last) r.last = true; if (on.underarm) r.underarm = true; if (on.zone) r.zone = [42, 17]; return r; }
/** World settings that belong to a mode. The same on the player's computer and on the server. */
export function worldCfg(id, o = {}) {
  const c = { pitch: o.pitch || 'balanced', ball: o.ball || 'red', hand: o.hand || 1, assist: o.assist ?? 0.6, autoRun: !!o.autoRun, size: o.size || 1, seed: o.seed || 1 }; if (id === 'gully') Object.assign(c, { ball: o.ball || 'taped', pitch: 'campus', size: 0.62, rules: houseOf(o.house) }); if (id === 'nets') Object.assign(c, { nets: true, arm: o.arm || 1 }); if (id === 'duo') c.duo = true; if (id === 'midnight') c.ball = 'white'; return c;
}
export const MODES = {
  quick:    { name: 'Quick Match', overs: 2, wickets: 3, innings: 2 },
  super:    { name: 'Super Over', overs: 1, wickets: 2, innings: 2 },
  lastover: { name: 'Last Over Thriller', overs: 1, wickets: 3, innings: 1, chase: true, who: 'death' },
  derby:    { name: 'Six Hitting Derby', balls: 12, kind: 'derby' },
  target:   { name: 'Target Cricket', balls: 12, kind: 'target' },
  survival: { name: 'Survival', kind: 'survival' },
  bowling:  { name: 'Bowling Practice', kind: 'bowl' },
  midnight: { name: 'The Last Over at RNT', kind: 'midnight', overs: 1, wickets: 1 },
  league:   { name: 'Hostel Premier League', overs: 2, wickets: 3, innings: 2 },
  nets:     { name: 'Net Practice', kind: 'nets' },
  versus:   { name: 'Bat vs Ball', overs: 1, wickets: 2, innings: 2 },
  sixduel:  { name: 'Six Hitting Duel', kind: 'sixduel', each: 6 },
  trick:    { name: 'Trick Shot Cricket', kind: 'trick' },
  duo:      { name: 'Duo Partnership', innings: 1, duo: true, kind: '' },
  gully:    { name: 'Gully Cricket', overs: 1, wickets: 3, innings: 2, gully: true },
};
const MID = [['outswing', 5.0, 0.12], ['inswing', 4.6, 0.26], ['offcutter', 5.6, 0.2], ['bouncer', 10, 0.05], ['slower', 4.6, 0.12], ['yorker', 1.5, 0.03]];
const SURV = [['seamer', ['seam', 'offcutter']], ['pacer', ['seam', 'cross']], ['pacer', ['outswing', 'inswing']], ['seamer', ['offcutter', 'legcutter', 'knuckle']], ['pacer', ['bouncer', 'seam']], ['death', ['yorker', 'reverse']], ['mystery', ['legbreak', 'googly', 'flipper']], ['death', null]];

// seats: {bat: 'human'|'ai', bowl: 'human'|'ai'} for the first innings; they swap after it
export class Match {
  constructor(world, id, o = {}) {
    const M = MODES[id] || MODES.quick; this.w = world; this.id = id; this.M = M; const seats = o.first === 'bowl' ? { bat: 1, bowl: 0 } : { bat: 0, bowl: 1 };
    this.s = { id, level: o.level ?? 0.5, step: o.step || 0, human: o.human || [true, false], names: o.names || ['You', 'Campus XI'], partner: o.partner || 'Partner', seats, inn: [], cur: 0, phase: 'play', t: 0, wait: 0, need: null, model: makeModel(), bat: makeBat(0.35 + 0.6 * (o.level ?? 0.5), 0.55), who: o.who || M.who || null, result: null, balls: 0, sixes: 0, carry: 0, longest: 0, fastest: 0, streak: 0, bestStreak: 0, points: 0, turn: 0, tally: [0, 1].map(() => ({ sixes: 0, carry: 0, best: 0, clean: 0, points: 0, runs: 0, balls: 0 })), tries: [], zone: 0, mult: 1, survived: 0, clean: 0, hits: 0, attack: 0, stage: 0, log: [], overs: o.overs || M.overs || 0, limit: o.wickets || M.wickets || 0, net: o.net || null, seed: world.s.cfg.seed, tie: 0, toss: o.toss ?? null, hands: o.hands || null, lives: 3, picking: false, extra: 0, freeHit: false };
    if (M.duo) { const d = DUO[clamp(o.step || 0, 0, DUO.length - 1)]; this.s.overs = d[2] / 6; this.s.limit = d[3]; }
    if (!M.kind || M.kind === 'midnight') this.open();
  }
  get I() { return this.s.inn[this.s.inn.length - 1]; }
  /** What a player does right now: striker, nonstriker, bowler or watch. */
  role(pid = 0) { const s = this.s, k = this.M.kind; if (this.M.duo) { const I = this.I; return I.bats[I.on]?.owner === pid && !I.done ? 'striker' : 'nonstriker'; } if (k === 'sixduel' || k === 'trick') return s.turn === pid ? 'striker' : 'watch'; if (k && pid) return 'watch'; if (k === 'bowl') return 'bowler'; if (k) return 'striker'; return s.seats.bat === pid ? 'striker' : s.seats.bowl === pid && s.human[pid] ? 'bowler' : 'watch'; }
  humanBats() { return !!this.s.human[this.s.seats.bat]; } humanBowls() { return this.M.kind === 'bowl' || !this.M.kind && !this.M.duo && !!this.s.human[this.s.seats.bowl]; }
  open(target = null) {
    const s = this.s, M = this.M, n = s.names[s.seats.bat], solo = s.human[s.seats.bat], bats = M.duo ? s.names.slice(0, 2) : solo ? [n, s.partner, ...['No. 3', 'No. 4', 'No. 5']] : [n, 'No. 2', 'No. 3', 'No. 4', 'No. 5']; if (M.chase) target = LADDER[clamp(s.step, 0, 6)][1]; if (M.kind === 'midnight') target = 8; if (M.duo) target = DUO[clamp(s.step, 0, DUO.length - 1)][1];
    s.inn.push(makeInnings({ team: s.names[s.seats.bat], overs: s.overs, wickets: s.limit, target, bats, bowler: M.duo || M.chase || M.kind ? 'Campus XI' : s.names[s.seats.bowl], again: !!M.duo })); s.model = makeModel(); s.gaps = []; const kinds = Object.keys(BOWLERS); s.who = this.M.who || (this.M.kind === 'midnight' ? 'death' : kinds[Math.floor(rnd(this.w.s) * kinds.length)]);
  }
  start() { this.queue(2.4); }
  sit() { const I = this.I; return I ? { need: I.target != null ? I.target - I.runs : null, left: I.overs * 6 - I.legal, wickets: I.wickets - I.wk } : { need: 12, left: 6, wickets: 2 }; }
  queue(wait = 1.7) {
    const s = this.s, w = this.w, k = this.M.kind, L = s.level; if (s.hands) w.setHand(s.hands[[0, 1].find((p) => this.role(p) === 'striker') ?? 0]); w.s.cfg.bowlerSkill = 0.6 + 0.35 * L; w.s.cfg.free = !!this.I?.free; if (this.humanBowls()) { s.picking = true; w.s.phase = 'ready'; w.s.pt = 0; w.s.readyT = 1e9; w.idle?.(); return; } let d;
    if (k === 'midnight') { const [id, len, line] = MID[Math.min(5, this.I.legal)]; d = { id, len, line, kph: DELIVERIES[id].kph[1] }; w.s.cfg.bowlerSkill = 0.96; }
    else if (k === 'nets') d = this.netBall();
    else if (k === 'sixduel') { const n = s.tally[s.turn].balls, id = ['seam', 'slower', 'offbreak', 'inswing', 'flighted', 'seam'][n % 6]; w.s.rng = (s.seed * 7919 + n * 104729) | 0; d = { id, len: 4.4 + rnd(w.s) * 0.8, line: 0.06 + 0.16 * rnd(w.s) }; w.s.cfg.bowlerSkill = 0.9; }
    else if (k === 'trick') { const T = TRICKS[s.zone % TRICKS.length], [id, len, line] = T.ball; w.s.rng = (s.seed * 7919 + s.zone * 104729) | 0; d = { id, len, line }; w.s.cfg.bowlerSkill = 0.95; }
    else if (k === 'derby') { const id = ['seam', 'slower', 'offbreak', 'seam', 'flighted', 'inswing'][s.balls % 6]; d = { id, len: [4.6, 4.8, 3.6, 5, 3.3, 4.2][s.balls % 6], line: 0.06 + 0.16 * rnd(w.s) }; w.s.cfg.bowlerSkill = 0.9; }
    else if (k === 'target') { const z = ZONES[s.zone % ZONES.length], id = Math.abs(z.az) > 60 ? 'seam' : ['seam', 'slower', 'offbreak'][s.balls % 3]; d = { id, len: z.id === 'point' ? 7.4 : z.id === 'fine' ? 5.6 : 4.5, line: z.az > 25 ? 0.38 : z.az < -30 ? 0 : 0.14 }; }
    else if (k === 'survival') { const S = SURV[Math.min(SURV.length - 1, s.stage)], ids = S[1] || BOWLERS.death.kit; if (S[1]) { const id = ids[Math.floor(rnd(w.s) * ids.length)]; d = { id, line: rnd(w.s) * 0.26 }; d.len = DELIVERIES[id].len + (rnd(w.s) - 0.5); d.kph = DELIVERIES[id].kph[0] + (DELIVERIES[id].kph[1] - DELIVERIES[id].kph[0]) * clamp(0.2 + s.stage * 0.12, 0, 1); } else d = chooseBall(w, s.model, S[0], this.sit(), 0.9); }
    else { d = chooseBall(w, s.model, s.who, this.sit(), L); const q = this.sit(), rate = q.need != null ? q.need / Math.max(1, q.left) : 1.6; this.setField(pickField(q, DELIVERIES[d.id].type === 'spin', rate), s.gaps, L < 0.3 ? 1 : 2); } w.bowl(d, wait);
  }
  setField(id, gaps, most) { if (!FIELDS[id]) return; const f = gaps?.length ? plug(FIELDS[id].f, gaps, most) : FIELDS[id].f, now = this.w.s.cfg.field; if (this.s.field === id && now && f.every((p, i) => p[1] === now[i]?.[1] && p[2] === now[i]?.[2])) return; this.s.field = id; this.w.setField(f); }
  netBall() { const c = this.s.net || {}, w = this.w, ids = c.ids?.length ? c.ids : ['seam'], id = c.random ? ids[Math.floor(rnd(w.s) * ids.length)] : ids[this.s.balls % ids.length], D = DELIVERIES[id] || DELIVERIES.seam, j = c.random ? 1 : 0.25; w.s.cfg.bowlerSkill = c.random ? 0.8 : 0.95; return { id: DELIVERIES[id] ? id : 'seam', kph: c.kph ? clamp(c.kph, 50, 155) : undefined, len: clamp((c.len ?? D.len) + (rnd(w.s) - 0.5) * 1.6 * j, 0.6, 12), line: clamp((c.line ?? 0.15) + (rnd(w.s) - 0.5) * 0.3 * j, -0.8, 0.9), swing: c.swing, rev: c.spin ? D.rev * c.spin : undefined }; }
  /** P = commands by player number. Returns the world's commands: 0 the striker, 1 the non-striker. */
  pre(P) {
    const s = this.s, w = this.w, cmds = {}; let b = null; for (const pid of [0, 1]) { const r = this.role(pid); if (r === 'striker') cmds[0] = P[pid]; else if (r === 'nonstriker' && this.M.duo) cmds[1] = P[pid]; else if (r === 'bowler') b = P[pid]; } this.think(cmds, b); return cmds;
  }
  think(cmds, b) {
    const s = this.s, w = this.w; s.t += TICK; if (s.phase !== 'play') { s.wait -= TICK; if (s.phase === 'swap' && s.wait <= 0) { s.phase = 'play'; this.queue(2.0); } if (s.phase === 'tie' && s.wait <= 0) { s.phase = 'play'; this.open(); this.queue(2.4); } else if (s.phase === 'break' && s.wait <= 0) { const t = this.I.runs + 1; s.seats = { bat: s.seats.bowl, bowl: s.seats.bat }; s.phase = 'play'; this.open(t); this.queue(2.4); } return; }
    if (this.M.kind === 'bowl' || !this.M.kind && !this.M.duo && !this.humanBats()) { w.s.batter.ai ||= { read: true, help: 0 }; cmds[0] = batCmd(w, s.bat, this.sit()); } else w.s.batter.ai = null;
    if (s.picking && b?.field) this.setField(b.field);
    if (s.picking && b?.plan && DELIVERIES[b.plan.id]) { const p = b.plan, D = DELIVERIES[p.id]; s.picking = false; w.s.cfg.bowlerSkill = 0.93; w.s.cfg.arm = p.arm === -1 ? -1 : 1; w.bowl({ id: p.id, len: clamp(+p.len || D.len, 0.3, 13), line: clamp(+p.line || 0, -1.3, 1.3), kph: D.kph[0] + (D.kph[1] - D.kph[0]) * clamp(+p.effort || 0.5, 0, 1), slip: 0.75, swing: clamp(p.swing ?? 1, 0, 1.3) }, 0.7); s.rel = null; }
    if (this.humanBowls() && w.s.phase === 'runup' && b?.rel && s.rel == null) { s.rel = clamp((w.s.pt - (w.s.runT - 0.13)) / 0.17, -1, 1); w.s.next.slip = Math.abs(s.rel) < 0.12 ? 0 : s.rel; }
    if (w.s.phase === 'dead' && w.s.pt > (this.M.kind === 'nets' ? 0.9 : 2.0) && !s.picking) this.queue();
  }
  post(events) { for (const e of events) if (e.type === 'result') this.take(e); }
  /** Keeps one ball for the scorecard and the charts. */
  note(e) { const s = this.s, h = e.shot?.hit; s.log.push({ id: e.id, runs: e.runs, total: e.total, out: e.out, x: e.decision.extras?.k || null, ball: e.ball, shot: e.shot ? { id: e.shot.id, name: e.shot.name, late: e.shot.late, hit: h ? { bx: h.bx, by: h.by, q: h.q, exitKph: h.exitKph, launch: h.launch, az: h.az, part: h.part, batSpeed: h.batSpeed } : null } : null, carry: e.carry, path: h ? thin(e.path, h.p) : null, inn: s.inn.length }); }
  take(e) {
    const s = this.s, k = this.M.kind, h = e.shot?.hit; s.balls++; this.note(e); s.fastest = Math.max(s.fastest, e.ball.kph); learn(s.model, e); if (h) { s.hits++; if (h.q > 0.6) s.clean++; }
    if (e.runs === 4 && s.gaps) { const b = this.w.s.ball.p; s.gaps.push(+Math.atan2(b[0] * this.w.s.cfg.hand, 9 - b[2]).toFixed(2)); if (s.gaps.length > 8) s.gaps.shift(); }
    if (e.runs === 6) { s.sixes++; s.streak++; s.bestStreak = Math.max(s.bestStreak, s.streak); s.longest = Math.max(s.longest, e.carry); s.carry += e.carry; } else s.streak = 0;
    if (k === 'derby') { if (s.balls >= this.M.balls) this.end(); return; }
    if (k === 'target') { const z = ZONES[s.zone % ZONES.length], az = h ? h.az * 57.29578 * this.w.s.cfg.hand : 999, ok = h && !e.out && Math.abs(az - z.az) <= z.half && (!z.four || e.runs >= 4) && e.far > 12; if (ok) { s.points += Math.round((e.runs >= 4 ? 20 : 10) * s.mult); s.mult = Math.min(3, s.mult + 0.5); } else s.mult = 1; if (ok || s.balls % 2 === 0) s.zone++; if (s.balls >= this.M.balls) this.end(); return; }
    if (k === 'survival') { if (e.decision.legal) s.survived++; s.points += e.runs; s.attack += e.runs; if (e.out) return this.end(); if (s.survived % 4 === 0 && e.decision.legal) { if (s.attack < 4) return this.end('No runs in four balls: the captain wants intent.'); s.attack = 0; s.stage++; } return; }
    const T = s.tally[s.turn]; if (k === 'nets') { if (s.net?.balls && s.balls >= s.net.balls) this.end(); return; }
    if (k === 'sixduel') { T.balls++; T.runs += e.runs; if (e.runs === 6) { T.sixes++; T.carry += e.carry; T.best = Math.max(T.best, e.carry); } if (h && h.q > 0.6) T.clean++; if (T.balls >= this.M.each) { if (s.turn === 0 && s.human[1]) { s.turn = 1; s.phase = 'swap'; s.wait = 3.5; } else this.end(); } return; }
    if (k === 'trick') { const q = TRICKS[s.zone % TRICKS.length], ok = !!h && !e.out && q.ok(e, h.az * 57.29578 * this.w.s.cfg.hand); T.balls++; if (ok) T.points++; s.tries.push({ trick: q.id, pid: s.turn, ok, runs: e.runs, shot: e.shot?.name || '', kph: Math.round(e.ball.kph), path: thin(e.path, h ? h.p : [0, 0, 9]) }); if (s.human[1] && s.turn === 0) s.turn = 1; else { s.turn = 0; s.zone++; if (s.zone >= TRICKS.length) return this.end(); } s.phase = 'swap'; s.wait = 2.6; return; }
    if (k === 'bowl') return; const I = this.I, r = score(I, e.decision, e.id, { kph: e.ball.kph }); if (!r) return; this.w.s.cfg.free = I.free;
    if (I.done) { if (k === 'midnight' || this.M.chase || this.M.duo) return this.end(); if (s.inn.length === 2 && I.runs === I.target - 1 && s.tie < 2 && this.id === 'super') { s.tie++; s.old = [...(s.old || []), ...s.inn]; s.inn = []; s.seats = { bat: s.seats.bat, bowl: s.seats.bowl }; s.phase = 'tie'; s.wait = 4; return; } if (s.inn.length >= this.M.innings) return this.end(); s.phase = 'break'; s.wait = 4; }
  }
  end(why = '') { const s = this.s; s.phase = 'done'; s.why = why; const I = this.I; if (this.M.duo) { const own = [0, 1].map((p) => I.bats.filter((b) => b.owner === p).reduce((n, b) => n + b.runs, 0)); s.result = { win: I.runs >= I.target && (s.step !== 5 || own.every((r) => r >= 20)), need: I.target - I.runs, own }; } else if (this.M.kind === 'sixduel') { const [a, b] = s.tally, v = (x) => x.sixes * 1e6 + x.carry; s.result = s.human[1] ? { winner: v(a) === v(b) ? -1 : v(a) > v(b) ? 0 : 1, side: v(a) === v(b) ? -1 : v(a) > v(b) ? 0 : 1, by: '' } : {}; } else if (this.M.kind === 'trick') { const [a, b] = s.tally; s.result = s.human[1] ? { side: a.points === b.points ? -1 : a.points > b.points ? 0 : 1, by: `${a.points} to ${b.points}` } : { points: a.points }; } else if (this.M.kind === 'midnight' || this.M.chase) s.result = { win: I.runs >= I.target, need: I.target - I.runs, why }; else if (!this.M.kind) { const r = matchResult(s.inn[0], s.inn[1]); r.side = r.winner < 0 ? -1 : (r.winner === 0 ? s.seats.bowl : s.seats.bat); s.result = r; } else s.result = { why }; }
  get done() { return this.s.phase === 'done'; }
  next() { const s = this.w.s; if (s.phase === 'dead' && s.pt > 0.5 && this.s.phase === 'play' && !this.s.picking) this.queue(1.1); }
  hud() {
    const s = this.s, k = this.M.kind, I = this.I, n = this.w.s.next, arm = this.w.s.cfg.arm > 0 ? 'RIGHT' : 'LEFT', style = `${arm} ARM ${n && DELIVERIES[n.id].type === 'spin' ? 'SPIN' : 'FAST'}`, cells = (a) => a.slice(-6).map((q) => q.mark);
    const o = { team: null, score: null, overs: null, target: null, need: null, batter: null, partner: null, bowler: { style }, dots: null, objective: null, note: null };
    if (I) { const a = I.bats[I.on], b = I.bats[I.off]; Object.assign(o, { team: I.team.toUpperCase(), score: `${I.runs}/${I.wk}`, overs: oversText(I.legal), batter: { name: a.name, runs: a.runs, balls: a.balls, onStrike: true }, partner: { name: b.name, runs: b.runs, balls: b.balls }, dots: I.ledger.filter((q) => q.over === Math.floor(Math.max(0, I.legal - (I.legal % 6 === 0 && I.legal && !I.done ? 1 : 0)) / 6)).map((q) => q.mark), note: I.free ? 'FREE HIT' : null }); if (I.target != null) { o.target = String(I.target - (k === 'midnight' || this.M.chase ? 0 : 0)); o.need = `${Math.max(0, I.target - I.runs)} FROM ${I.overs * 6 - I.legal}`; } }
    else if (k === 'derby') Object.assign(o, { objective: `${s.balls}/12 BALLS · ${s.sixes} SIX${s.sixes === 1 ? '' : 'ES'}`, note: s.longest ? `LONGEST ${s.longest.toFixed(1)} m` : null }); else if (k === 'target') Object.assign(o, { objective: ZONES[s.zone % ZONES.length].name.toUpperCase(), note: `${s.points} POINTS · x${s.mult} · ${12 - s.balls} LEFT` }); else if (k === 'survival') Object.assign(o, { objective: `${s.survived} SURVIVED`, note: `${Math.max(0, 4 - s.attack)} MORE RUN${4 - s.attack === 1 ? '' : 'S'} IN ${4 - s.survived % 4} BALLS`, score: `${s.points}` }); else if (k === 'nets') Object.assign(o, { objective: 'NET PRACTICE', note: `${s.balls}${s.net?.balls ? ' OF ' + s.net.balls : ''} BALLS · ${s.hits ? Math.round(s.clean / s.hits * 100) : 0}% CLEAN` }); else if (k === 'sixduel') { const T = s.tally; Object.assign(o, { objective: `${s.names[s.turn].toUpperCase()} · ${T[s.turn].balls}/6`, note: s.human[1] ? `${s.names[0]} ${T[0].sixes} SIXES · ${s.names[1]} ${T[1].sixes}` : `${T[0].sixes} SIXES` }); } else if (k === 'trick') { const T = TRICKS[s.zone % TRICKS.length]; Object.assign(o, { objective: T.name.toUpperCase(), note: `${s.names[s.turn].toUpperCase()} TO PLAY · ${T.hint}` }); } else if (k === 'bowl') Object.assign(o, { objective: 'BOWLING PRACTICE', note: `${s.balls} BALLS · ${s.log.filter((x) => x.out).length} WICKETS` }); return o;
  }
}
const thin = (p, from) => { const out = [], n = Math.max(1, Math.ceil(p.length / 40)); let on = false; for (let i = 0; i < p.length; i++) { if (!on && Math.hypot(p[i][0] - from[0], p[i][2] - from[2]) < 0.6) on = true; if (on && (i % n === 0 || i === p.length - 1)) out.push([+p[i][0].toFixed(1), +p[i][2].toFixed(1)]); } return out; };
