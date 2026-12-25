// The laws, kept apart from the physics: facts of one ball in, a decision out. Pure functions; nothing here moves anything.
// facts: {bat, pad, pitched, caught, wickets:[{end, by, broke, t, who, short}], rope, touched (by a fielder), runs, noball, wide, shot, hand, lbw, keeper, stumped}
import { PITCH, WICKET } from '../core/config.js';

export function isWide(x, y, hand, bodyX) { return x * hand > PITCH.WIDE + 0.06 || x * hand < -0.55 && x * hand < bodyX * hand - 0.28 || y > 2.05; }
// Leg before: first contact on the pad, not pitched outside leg, hit in line (or outside off with no shot), and going on to hit the stumps
export function lbw(f, hits) {
  if (!f.pad || f.pad.afterBat || f.pad.part === 'helmet' || f.noball) return null; const h = f.hand, half = WICKET.W / 2 + 0.036, px = f.pad.p[0] * h, pit = f.pitched ? f.pitched[0] * h : null; const r = { pitching: pit == null ? 'full' : pit < -half ? 'outside leg' : pit > half ? 'outside off' : 'in line', impact: px > half ? 'outside off' : px < -half ? 'outside leg' : 'in line', hitting: !!hits }; r.out = r.hitting && r.pitching !== 'outside leg' && r.impact !== 'outside leg' && (r.impact === 'in line' || !f.shot); return r;
}
export function decide(f, opt = {}) {
  const o = { runs: 0, bat: 0, extras: null, legal: true, out: null, swap: false, lbw: null }, H = opt.house || {}, free = !!f.free; let ran = f.runs || 0;
  if (f.noball) { o.legal = false; } const first = f.wickets?.find((w) => w.broke), bowled = first && first.end === 0 && first.by === 'ball' && !f.handled && !f.runStarted;
  const safe = f.noball || free, can = (how) => !(safe && how !== 'run out');
  if (bowled && can('bowled')) o.out = { how: 'bowled', who: 0 };
  else if (f.caught && f.bat && can('caught')) o.out = { how: f.caught.id === 3 && !f.caught.far ? 'caught behind' : 'caught', who: 0, by: f.caught.id };
  else if (first && first.by === 'bat' && can('hit wicket')) o.out = { how: 'hit wicket', who: 0 };
  else if (f.stumped && can('stumped')) o.out = { how: 'stumped', who: 0, by: 3 };
  else if (opt.lbw !== false && f.lbw?.out && !f.bat && can('lbw')) o.out = { how: 'lbw', who: 0 };
  else { const ro = f.wickets?.find((w) => w.short != null); if (ro) o.out = { how: 'run out', who: ro.short, by: ro.by === 'ball' ? f.thrower : ro.id }; }
  if (H.straightSix && f.rope === 6 && f.straight) o.out = { how: 'straight six, house rule', who: 0 };
  if (H.object && f.object && !o.out) o.out = { how: 'hit the bin, house rule', who: 0 };
  if (f.oneBounce && f.bat && !o.out && can('caught')) o.out = { how: H.oneBounce ? 'one-bounce catch, house rule' : 'one tip, one hand, house rule', who: 0, by: f.oneBounce };
  if (o.out && o.out.how !== 'run out') { ran = 0; f.rope = 0; o.lbw = f.lbw || null; }
  let n = f.rope && !(o.out && o.out.how === 'run out') ? (f.rope === 6 ? 6 : f.thrown ? 4 + ran : Math.max(4, ran)) : ran; if (H.zone && f.zone) n *= 2;
  if (f.wide && !f.bat && !(o.out && o.out.how === 'bowled')) { o.legal = false; o.extras = { k: 'wide', n: 1 + n }; o.runs = 1 + n; }
  else if (f.noball) { o.extras = { k: 'no ball', n: 1 + (f.bat ? 0 : n) }; o.bat = f.bat ? n : 0; o.runs = 1 + n; }
  else if (f.bat) { o.bat = n; o.runs = n; } else if (n) { o.extras = { k: f.pad ? 'leg bye' : 'bye', n }; o.runs = n; }
  o.swap = (f.rope && !(o.out && o.out.how === 'run out') && !f.thrown ? 0 : ran) % 2 === 1; o.four = f.rope === 4 && !!f.bat && !o.out; o.six = f.rope === 6 && !!f.bat && !o.out; return o;
}
// One innings. Every ball is entered once, in order, in the ledger.
export const makeInnings = (o = {}) => ({ team: o.team || '', overs: o.overs ?? 1, wickets: o.wickets ?? 2, target: o.target ?? null, runs: 0, wk: 0, legal: 0, extras: { wide: 0, 'no ball': 0, bye: 0, 'leg bye': 0 }, bats: (o.bats || ['Player', 'Partner']).map((name, owner) => ({ name, owner, runs: 0, balls: 0, fours: 0, sixes: 0, out: null })), on: 0, off: 1, next: 2, again: !!o.again, bowl: { name: o.bowler || 'Bowler', legal: 0, runs: 0, wk: 0, dots: 0, best: 0 }, ledger: [], free: false, done: false, why: '', fow: [], partner: { runs: 0, balls: 0 }, lastBallId: -1 });
export function score(I, d, ballId, info = {}) {
  if (I.done || ballId <= I.lastBallId) return null; I.lastBallId = ballId; const s = I.bats[I.on], e = d.extras; I.runs += d.runs; if (e) I.extras[e.k] += e.n; s.runs += d.bat; if (!(e && e.k === 'wide')) s.balls++; if (d.four) s.fours++; if (d.six) s.sixes++; I.bowl.runs += d.runs - (e && (e.k === 'bye' || e.k === 'leg bye') ? e.n : 0); if (d.legal) { I.legal++; I.bowl.legal++; } if (d.legal && !d.runs) I.bowl.dots++; if (info.kph) I.bowl.best = Math.max(I.bowl.best, info.kph); I.partner.runs += d.runs; I.partner.balls += d.legal ? 1 : 0;
  I.free = !!(e && e.k === 'no ball') || (I.free && !d.legal); const reached = I.target != null && I.runs >= I.target;
  if (d.out) { const w = d.out.who === 0 ? I.on : I.off, b = I.bats[w]; b.out = { how: d.out.how, by: d.out.by ?? null }; I.wk++; I.fow.push({ wk: I.wk, runs: I.runs, legal: I.legal, name: b.name }); if (d.out.how !== 'run out') I.bowl.wk++; I.stand = Math.max(I.stand || 0, I.partner.runs); I.partner = { runs: 0, balls: 0 }; if (d.swap) [I.on, I.off] = [I.off, I.on]; if (I.again && I.wk < I.wickets) { I.bats.push({ name: b.name, owner: b.owner, runs: 0, balls: 0, fours: 0, sixes: 0, out: null, life: (b.life || 1) + 1 }); I.next = I.bats.length - 1; } if (I.wk < I.wickets && I.next < I.bats.length) { if (I.on === w) I.on = I.next++; else I.off = I.next++; } } else if (d.swap) [I.on, I.off] = [I.off, I.on];
  const over = d.legal && I.legal % 6 === 0; if (over) [I.on, I.off] = [I.off, I.on]; const mark = d.out ? 'W' : e && e.k === 'wide' ? 'wd' : e && e.k === 'no ball' ? 'nb' : d.runs ? String(d.runs) : '.'; I.ledger.push({ n: ballId, over: Math.floor((I.legal - (d.legal ? 1 : 0)) / 6), mark, runs: d.runs, bat: d.bat, extras: e, out: d.out, batter: s.name, ...info });
  if (reached) { I.done = true; I.why = 'target'; } else if (I.wk >= I.wickets) { I.done = true; I.why = 'wickets'; } else if (I.legal >= I.overs * 6) { I.done = true; I.why = 'overs'; } return { over, mark };
}
export const oversText = (n) => `${Math.floor(n / 6)}.${n % 6}`;
export function matchResult(a, b) { return b.runs >= b.target ? { winner: 1, by: `${b.wickets - b.wk} wicket${b.wickets - b.wk === 1 ? '' : 's'}`, balls: b.overs * 6 - b.legal } : b.runs === b.target - 1 ? { winner: -1, tie: true } : { winner: 0, by: `${b.target - 1 - b.runs} run${b.target - 1 - b.runs === 1 ? '' : 's'}` }; }
