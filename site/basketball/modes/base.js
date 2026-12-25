// Shared by every mode: measured statistics, set-up helpers and the object the runtime talks to. Mode state `s` is plain JSON.
import { BALL, DT, HOOPS, region, shotValue } from '../core/config.js';
import { stepBall } from '../physics/ball.js';
import { backspin, dirVel, solveDirect } from '../sim/ballistics.js';
import { applyLock, LOCK } from '../net/protocol.js';
import { bodyFor } from '../ai/profiles.js';

export { LOCK };
export const HOOP0 = HOOPS[0], ACCENT = 0xf2a244, GREEN = 0x4ade80;
export const yawTo = (x, z, tx = HOOP0.x, tz = HOOP0.z) => Math.atan2(-(tx - x), -(tz - z));
export const metres = (n) => n.toFixed(1) + ' m';
export const isThree = (x, z) => shotValue(x, z, 0) === 3;

// ---- statistics: counted from world events, nothing else ---------------------------
const blank = () => ({ pts: 0, fgm: 0, fga: 0, tpm: 0, tpa: 0, oreb: 0, dreb: 0, ast: 0, blk: 0, stl: 0, to: 0, dunks: 0, longest: 0, streak: 0, best: 0 });
export const newStats = () => ({ on: true, p: {}, shots: [], live: {}, inHand: {} });
export function statOf(st, pid) { return st.p[pid] || (st.p[pid] = blank()); }
const r2 = (x) => Math.round(x * 100) / 100;
function attempt(st, e, pid, blocked) {
  const a = statOf(st, pid); a.fga++; if (isThree(e.x, e.z)) a.tpa++;
  st.shots.push({ id: e.shotId ?? -1, pid, x: r2(e.x), z: r2(e.z), made: false, type: e.shot, region: region(e.x, e.z, 0), dist: r2(e.dist), quality: r2(e.quality || 0), contest: r2(e.contest || 0), label: e.label || '', blocked });
}
const find = (st, id) => { for (let i = st.shots.length - 1; i >= 0; i--) if (st.shots[i].id === id && id >= 0) return i; return -1; };
export function track(st, w, events) {
  for (const e of events) switch (e.type) {
    case 'release': if (st.on) { attempt(st, e, e.player, false); st.live[e.shotId] = 1; } break;
    case 'score': { if (!st.live[e.shotId]) break; delete st.live[e.shotId]; const s = st.shots[find(st, e.shotId)], a = statOf(st, e.player); s.made = true; a.fgm++; if (isThree(e.x, e.z)) a.tpm++; if (e.dunk) a.dunks++; if (e.dist > a.longest) a.longest = r2(e.dist); a.streak++; if (a.streak > a.best) a.best = a.streak; if (e.assist >= 0 && e.assist !== e.player) statOf(st, e.assist).ast++; break; }
    case 'miss': if (st.live[e.shotId]) statOf(st, e.player).streak = 0; break; // the entry stays open: a ball can still drop after the call
    case 'block': if (st.on) { statOf(st, e.player).blk++; if (e.inHand) { const v = w.player(e.victim); attempt(st, { x: v.x, z: v.z, shot: 'blocked', dist: Math.hypot(v.x - HOOP0.x, v.z - HOOP0.z), contest: 1 }, v.id, true); statOf(st, v.id).streak = 0; st.inHand[e.ball] = v.id; } } break;
    case 'rebound': if (st.on) { const a = statOf(st, e.player); if (e.offensive) a.oreb++; else a.dreb++; } break;
    case 'steal': case 'catch': { // picking up a blocked shot is a rebound, not a steal
      const v = st.inHand[e.ball]; if (v !== undefined) { delete st.inHand[e.ball]; if (st.on) { const a = statOf(st, e.player); if (w.player(v).team === w.player(e.player).team) a.oreb++; else a.dreb++; } } else if (st.on && e.type === 'steal') { statOf(st, e.player).stl++; statOf(st, e.victim).to++; } break; }
    default:
  }
}
/** Remove an attempt that the rules wiped out (no clear, after the horn). */
export function voidShot(st, id) {
  const k = find(st, id); if (k < 0) return; const s = st.shots[k], a = statOf(st, s.pid), three = isThree(s.x, s.z); st.shots.splice(k, 1); delete st.live[id]; a.fga--; if (three) a.tpa--;
  if (s.made) { a.fgm--; if (three) a.tpm--; if (s.type === 'dunk') a.dunks--; } a.longest = 0; a.best = a.streak = 0; for (const q of st.shots) if (q.pid === s.pid) { if (q.made) { a.longest = Math.max(a.longest, q.dist); a.best = Math.max(a.best, ++a.streak); } else a.streak = 0; }
}
export function regions(st, pid) { const r = {}; for (const s of st.shots) if (s.pid === pid) { const q = r[s.region] || (r[s.region] = { made: 0, att: 0 }); q.att++; if (s.made) q.made++; } return r; }
/** Rows for the results panel. */
export function statRows(st, pid, full = false) {
  const a = statOf(st, pid), r = [{ label: 'Field goals', value: a.fgm + '/' + a.fga }, { label: 'Three-pointers', value: a.tpm + '/' + a.tpa }];
  if (full) { r.push({ label: 'Rebounds', value: a.oreb + a.dreb }); if (a.ast) r.push({ label: 'Assists', value: a.ast }); r.push({ label: 'Steals', value: a.stl }, { label: 'Blocks', value: a.blk }, { label: 'Turnovers', value: a.to }); }
  if (a.dunks) r.push({ label: 'Dunks', value: a.dunks }); r.push({ label: 'Longest shot', value: a.longest ? metres(a.longest) : '–', accent: true }, { label: 'Best streak', value: a.best }); return r;
}

// ---- mode base ------------------------------------------------------------------
export class Mode {
  constructor(id, world, opts = {}) { this.id = id; this.w = world; this.opts = opts; this.bots = []; this.out = []; this.sceneObj = null; this.s = { phase: 'idle', t: 0, msg: null, stats: newStats(), done: false }; this.setup(); }
  setup() {}
  get done() { return this.s.done; }
  start() {}
  /** Add the human, or put them on the spot when they are already here (stage changes). */
  human(x, z, yaw = yawTo(x, z), pid = 0, team = 0) {
    const w = this.w, L = this.opts.players, o = (Array.isArray(L) && (L.find((q) => q && q.id === pid) || L[pid])) || this.opts.player || {};
    if (!w.player(pid)) w.addPlayer({ id: pid, team, name: o.name || 'You', look: o.look || 'you', attrs: o.attrs || {}, x, z, yaw }); w.place(pid, x, z, yaw); return w.player(pid);
  }
  bot(pid, id, x, z, yaw = yawTo(x, z), controlled = true, team = 1) {
    const w = this.w, old = w.player(pid); if (old && old.profile !== id) this.leave(pid);
    if (!w.player(pid)) { const b = bodyFor(id); w.addPlayer({ id: pid, team, name: b.name, look: b.look, attrs: b.attrs, x, z, yaw }).profile = id; } w.place(pid, x, z, yaw);
    const i = this.bots.findIndex((b) => b.pid === pid); if (!controlled) { if (i >= 0) this.bots.splice(i, 1); } else if (i < 0) this.bots.push({ pid, profile: id }); else if (this.bots[i].profile !== id) this.bots[i] = { pid, profile: id }; return w.player(pid);
  }
  leave(pid) { const w = this.w, p = w.player(pid); if (p) { if (p.ball >= 0) w.drop(p); w.s.players = w.s.players.filter((q) => q !== p); } this.bots = this.bots.filter((b) => b.pid !== pid); }
  noBalls() { for (const b of this.w.s.balls.slice()) this.w.removeBall(b.id); }
  ball(skin) { return this.w.addBall({ skin: skin || (this.opts.player && this.opts.player.skin) || 'street' }); }
  emit(type, d) { this.out.push({ type, ...d }); }
  say(text, tone = 'txt', sec = 1.6) { this.s.msg = { text, tone, t: sec }; }
  message() { const m = this.s.msg; return m ? { text: m.text, tone: m.tone } : null; }
  /** Whole-second countdown events while frozen. Returns true on the tick it reaches zero. */
  countdown() { const s = this.s, a = Math.ceil(s.t - 1e-6); s.t -= DT; const b = Math.ceil(s.t - 1e-6); if (b < a && b > 0) this.emit('countdown', { n: b }); return s.t <= 0; }
  locks() { return this.s.phase === 'ready' || this.s.phase === 'check' ? LOCK.ALL : 0; }
  pre(cmds) { for (const p of this.w.s.players) { const m = this.locks(p.id); if (m && cmds[p.id]) applyLock(cmds[p.id], m); } }
  post(events) { this.out = []; const m = this.s.msg; if (m && (m.t -= DT) <= 0) this.s.msg = null; if (this.s.done) return; track(this.s.stats, this.w, events); this.tick(events); }
  tick() {}
  info() { return { possession: -1, shotClock: 0, mustClear: false, checking: this.s.phase !== 'live', half: true }; }
  scene() { return this.sceneObj; }
  hud() { return null; }
  end(tone) { this.s.done = true; this.s.phase = 'over'; this.emit(tone === 'loss' ? 'lose' : 'win', {}); }
  resultBase(pid, r) {
    const st = this.s.stats, a = statOf(st, pid), rec = (r.records || []).slice(); if (a.longest) rec.push({ board: 'longest', value: a.longest, detail: r.title }); if (a.best) rec.push({ board: 'streak', value: a.best, detail: r.title });
    return { stats: statRows(st, pid, !!r.full), shots: st.shots.filter((q) => q.pid === pid), regions: regions(st, pid), notes: [], ...r, records: rec };
  }
}

/** Launch a real miss: a dead ball enters play as a shot that the physics itself sends off the iron, tested beforehand on a copy. */
export function feedMiss(w, pid, b, fx = 3.4, fz = HOOP0.z + 5.2, salt = 0) {
  const h = HOOP0, P = [fx, 2.35, fz];
  for (let i = 0; i < 40; i++) {
    const k = ((i * 7 + salt * 5) % 40) / 40, ds = 0.014 + k * 0.035, da = ((i * 3 + salt) % 9 - 4) * 0.006, s = solveDirect(P, h.x, h.y, h.z, 0.92, 15); if (!s) return false; const V = dirVel(s.az + da, s.th, s.s * (1 + (i % 3 ? ds : -ds * 0.7))), W = backspin(s.az, 15);
    const c = { p: P.slice(), v: V.slice(), w: W.slice(), q: [0, 0, 0, 1], rest: 0, thru: -1 }; let rim = 0, sc = 0, ok = false;
    for (let t = 0; t < 520 && !ok; t++) { stepBall(c, DT / 4, (y) => { if (y === 'rim') rim++; if (y === 'score') sc++; }); if (rim && c.v[1] < 0 && c.p[1] < 2.7) { ok = c.p[2] > h.z + 0.35 && Math.hypot(c.p[0], c.p[2] - h.z) < 3; if (!ok) break; } }
    if (!ok || sc) continue;
    b.p = P.slice(); b.v = V; b.w = W; b.st = 'shot'; b.owner = -1; b.last = b.from = -1; b.rest = 0; b.thru = -1;
    b.shot = { id: ++w.s.shotId, player: pid, type: 'set', hoop: 0, x: fx, z: fz, dist: Math.hypot(fx - h.x, fz - h.z), tick: w.s.tick, rim: 0, board: 0, floor: 0, pad: 0, contest: 0, dunk: '', oop: false, putback: false, assist: -1, label: '', quality: 0, done: false, entry: 0 }; return true;
  }
  return false;
}
/** True while a released shot can still legally drop. */
export const inFlight = (b) => !!b && b.st === 'shot' && !!b.shot && !b.shot.done;
export const onFloor = (b) => b.owner < 0 && (b.p[1] < BALL.R + 0.6 || b.rest > 0.1);
