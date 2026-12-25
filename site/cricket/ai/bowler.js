// Chooses the next ball from what has really happened so far: a small model of the batter, the match situation, and a sequence plan.
import { PITCH } from '../core/config.js';
import { rnd } from '../core/vec.js';
import { DELIVERIES } from '../bowling/deliveries.js';

export const BOWLERS = {
  pacer:   { name: 'Fast', style: 'FAST', look: 'yorker', kit: ['seam', 'outswing', 'inswing', 'yorker', 'bouncer', 'slower', 'cross'] },
  death:   { name: 'Yorker King', style: 'FAST', look: 'yorker', kit: ['yorker', 'wideyorker', 'slower', 'seam', 'bouncer', 'reverse', 'offcutter'] },
  seamer:  { name: 'Seamer', style: 'MEDIUM', look: 'captain', kit: ['seam', 'offcutter', 'legcutter', 'outswing', 'inswing', 'slower', 'knuckle'], pace: 0.92 },
  offie:   { name: 'Off-spinner', style: 'OFF SPIN', look: 'spinner', kit: ['offbreak', 'arm', 'topspin', 'flighted', 'quicker'] },
  mystery: { name: 'Mystery Spinner', style: 'LEG SPIN', look: 'spinner', kit: ['legbreak', 'googly', 'slider', 'flipper', 'topspin', 'flighted'] },
};
const LEN = { full: [2.4, 4.2], good: [5.2, 7.2], short: [9.2, 10.8], yorker: [1.0, 2.0] };
export const lengthOf = (z) => { const d = PITCH.HALF - z; return d < 2.1 ? 'yorker' : d < 4.8 ? 'full' : d < 8 ? 'good' : 'short'; };
export const makeModel = () => ({ n: 0, by: {}, late: 0, side: 0, last: [], plan: null });
export function learn(M, e) { // e = result event
  M.n++; const k = `${e.ball.id}`, l = e.ball.pitched ? lengthOf(e.ball.pitched[1]) : 'yorker'; for (const q of [k, l]) { const a = M.by[q] ||= { n: 0, runs: 0, out: 0, bad: 0 }; a.n++; a.runs += e.runs; if (e.out && e.out !== 'run out') a.out++; const h = e.shot?.hit; if (!h ? e.shot?.live : h.q < 0.35) a.bad++; }
  if (e.shot?.late != null) M.late = M.late * 0.7 + e.shot.late * 0.3; if (e.shot?.hit) M.side = M.side * 0.7 + Math.sin(e.shot.hit.az) * 0.3; M.last = [...M.last.slice(-5), k];
}
// sit: {need, left, wickets}; level 0..1: judgement, variety and accuracy
export function chooseBall(w, M, who, sit, level) {
  const s = w.s, B = BOWLERS[who] || BOWLERS.pacer, urgent = sit.need != null && sit.left ? sit.need / sit.left : 1; let best = null;
  if (M.plan?.length) { const id = M.plan.shift(); if (B.kit.includes(id)) return make(w, id, B, level); }
  for (const id of B.kit) for (const l of ['full', 'good', 'short', 'yorker']) {
    const D = DELIVERIES[id]; if (D.type === 'spin' && (l === 'short' || l === 'yorker') || l === 'yorker' && !/yorker|reverse/.test(id) || /yorker/.test(id) && l !== 'yorker' || id === 'bouncer' !== (l === 'short')) continue;
    const a = M.by[id], b = M.by[l], seen = (x, k, d, n0) => ((x?.[k] || 0) + d * n0) / ((x?.n || 0) + n0), runs = (seen(a, 'runs', 1.2, 2) + seen(b, 'runs', 1.2, 2)) / 2, wk = (seen(a, 'out', 0.08, 3) + seen(b, 'out', 0.08, 3) + 0.5 * seen(a, 'bad', 0.2, 2)) / 2, same = M.last.slice(-2).filter((x) => x === id).length;
    const u = 6 * wk * (sit.wickets <= 1 ? 1.4 : 1) - runs * (0.6 + 0.35 * Math.min(2, urgent)) - (id === 'bouncer' ? 0.35 : 0) - (id === 'wideyorker' ? 0.3 : 0) + (l === 'yorker' ? 0.35 * urgent - 0.2 : 0) - same * 0.5 * level + (/slower|knuckle|flighted/.test(id) && M.late < -0.01 ? 0.5 : 0) + (rnd(s) - 0.5) * (2.4 - 1.5 * level); if (!best || u > best.u) best = { id, l, u };
  }
  if (level > 0.45 && !M.plan?.length && rnd(s) < 0.3) { const P = [['outswing', 'outswing', 'yorker'], ['bouncer', 'slower'], ['offbreak', 'offbreak', 'arm'], ['wideyorker', 'yorker'], ['legbreak', 'legbreak', 'googly'], ['seam', 'offcutter', 'bouncer']].filter((p) => p.every((q) => B.kit.includes(q))); if (P.length) { M.plan = P[Math.floor(rnd(s) * P.length)].slice(); return make(w, M.plan.shift(), B, level); } }
  return make(w, best.id, B, level, best.l);
}
function make(w, id, B, level, l) { const s = w.s, D = DELIVERIES[id], R = l && D.type === 'fast' ? LEN[l] : [D.len - 0.7, D.len + 0.7], k = D.kph[0] + (D.kph[1] - D.kph[0]) * (0.15 + 0.7 * rnd(s)), turn = /offbreak|flighted|offcutter|inswing/.test(id) ? 0.16 : /legbreak|outswing/.test(id) ? -0.04 : 0.02; return { id, len: R[0] + (R[1] - R[0]) * rnd(s), line: D.line ?? 0.06 + turn + rnd(s) * 0.26, kph: k * (B.pace || 1) * (0.93 + 0.07 * level) }; }
