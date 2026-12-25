// Wire format shared by the browser and the match server. Plain JSON, no DOM, no Node APIs. State patches are the ones basketball uses.
export { quant, diff, patch, cleanCode, validCode, validWear, CODE_CHARS, CODE_LEN } from '../../basketball/net/protocol.js';
import { DELIVERIES } from '../bowling/deliveries.js';
import { FIELDS } from '../fielding/fields.js';

export const PROTO = 1, SNAP_EVERY = 3, SEND_EVERY = 2, REDUNDANT = 2, MAX_BATCH = 24, RESERVE_S = 45;
export const MODE_IDS = ['super', 'versus', 'duo', 'sixduel', 'trick', 'gully'];
const IDS = Object.keys(DELIVERIES), FLD = Object.keys(FIELDS), fin = (x, d = 0) => (Number.isFinite(x) ? x : d), cl = (x, a, b) => (x < a ? a : x > b ? b : x), R = Math.round;
// [aim, buttons, moment inside the tick, running call, stroke power, release, field, plan or 0]. Both sides simulate the rounded command.
export function packCmd(c) {
  const p = c.plan, i = p ? IDS.indexOf(p.id) : -1;
  return [R(cl(fin(c.az), -3.15, 3.15) * 1e4), fin(c.b) & 4095, R(cl(fin(c.f, 1), 0, 1) * 250), cl(fin(c.r) | 0, 0, 3), R(cl(fin(c.p, 1), 0, 1) * 100), c.rel ? 1 : 0, Math.max(0, FLD.indexOf(c.field) + 1), i < 0 ? 0 : [i, R(cl(fin(p.len, 5), 0, 14) * 100), R(cl(fin(p.line), -1.5, 1.5) * 100), R(cl(fin(p.effort), 0, 1) * 100), R(cl(fin(p.swing, 1), 0, 1.3) * 10), p.arm === -1 ? 0 : 1]];
}
export function unpackCmd(a) { const c = { az: a[0] / 1e4, b: a[1], f: a[2] / 250, r: a[3], p: a[4] / 100, rel: !!a[5] }; if (a[6]) c.field = FLD[a[6] - 1]; const p = a[7]; if (p) c.plan = { id: IDS[p[0]], len: p[1] / 100, line: p[2] / 100, effort: p[3] / 100, swing: p[4] / 10, arm: p[5] ? 1 : -1 }; return c; }
const inside = (a, lo, hi) => a.every((x, i) => Number.isInteger(x) && x >= lo[i] && x <= hi[i]);
export function validCmd(a) { return Array.isArray(a) && a.length === 8 && inside(a.slice(0, 7), [-31500, 0, 0, 0, 0, 0, 0], [31500, 4095, 250, 3, 100, 1, FLD.length]) && (a[7] === 0 || Array.isArray(a[7]) && a[7].length === 6 && inside(a[7], [0, 0, -150, 0, 0, 0], [IDS.length - 1, 1400, 150, 100, 13, 1])); }

/** What one player may know. s = rounded world state (not changed). The batter never learns the coming ball, the bowler never learns the batter's aim. */
export function veil(s, role, secret) {
  const o = { ...s }; if (o.ball0) o.ball0 = { ...o.ball0, path: [] };
  if (secret && role !== 'bowler') { if (o.next && (s.phase === 'ready' || s.phase === 'runup')) { const spin = DELIVERIES[o.next.id].type === 'spin'; o.next = { id: spin ? 'offbreak' : 'seam', kph: 0, len: 6, line: 0, slip: 0, ball: o.next.ball, hand: o.next.hand, arm: o.next.arm, wear: 0, hidden: 1 }; } if (o.ball0 && s.phase === 'flight') o.ball0 = { ...o.ball0, id: DELIVERIES[o.ball0.id].type === 'spin' ? 'offbreak' : 'seam', name: '', target: [0, 6] }; }
  if (role === 'bowler' && o.batter && s.phase !== 'live' && s.phase !== 'dead') { o.batter = { ...o.batter, az: 0, shot: o.batter.plan ? o.batter.shot : null }; }
  return o;
}
/** Match state without the parts that only the server needs. */
export function matchView(m, role, secret) { const o = { ...m }; delete o.log; delete o.model; if (secret && role !== 'bowler') delete o.rel; return o; }
const SKIP = new Set(['near', '_l', '_idle']);
/** quant(o, q), but every part that has not changed since `p` (the previous result) is the same object again, so diff() passes over it at once. */
export function share(o, p, q = 1e4) {
  if (typeof o === 'number') return Number.isFinite(o) ? Math.round(o * q) / q || 0 : null;
  if (o === null || typeof o !== 'object') return o;
  if (Array.isArray(o)) {
    const n = o.length, was = Array.isArray(p) ? p : null, old = was && was.length === n ? was : null; let r = old ? null : new Array(n);
    for (let i = 0; i < n; i++) { let v = share(o[i], was ? was[i] : undefined, q); if (v === undefined) v = null; if (r) r[i] = v; else if (v !== old[i]) { r = old.slice(); r[i] = v; } }
    return r || old;
  }
  const old = p !== null && typeof p === 'object' && !Array.isArray(p) ? p : null; let r = old ? null : {}, n = 0, m = 0;
  for (const k in o) { if (SKIP.has(k)) continue; const was = old ? old[k] : undefined, v = share(o[k], was, k === 'balls' ? 1e5 : q); if (v === undefined || typeof v === 'function') continue; n++; if (r) r[k] = v; else if (v !== was || !(k in old)) { r = { ...old }; r[k] = v; } }
  if (old) { for (const k in r || old) { void k; m++; } if (m !== n) return share(o, undefined, q); } // a key went away: build it afresh
  return r || old;
}
