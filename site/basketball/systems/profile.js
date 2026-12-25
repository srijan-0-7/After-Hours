// Local profile: settings, unlocks, achievements and records earned on THIS device. Online records live on the server.
import { DEFAULT_KEYS } from './input.js';
import { region } from '../core/config.js';
const KEY = 'nita-hoops-v1';
export const DEFAULT_SETTINGS = Object.freeze({ fov: 78, sensitivity: 1, invertY: false, quality: 'high', volume: 0.8, reducedMotion: false, meterSize: 1, largeWindow: false, hudScale: 1, trajectory: false, telemetry: true, assist: 'normal', preset: 'simulation', time: 'auto', skin: 'street' });
export const ACHIEVEMENTS = Object.freeze({
  first: ['First Bucket', 'Score your first basket.'], swish: ['Nothing But Net', 'Score without touching rim or board.'], downtown: ['Downtown', 'Make a shot from beyond the arc.'], ankle: ['Ankle Breaker', 'Make a defender stumble with a dribble move.'],
  poster: ['Poster Material', 'Dunk with a defender within reach.'], board: ['Board Certified', 'Aim at the board and bank one in from outside the paint.'], five: ['Five in a Row', 'Make five shots in a row.'], half: ['Half-Court Hero', 'Score from half court or further.'],
  champion: ['Campus Champion', 'Clear the King of the Court ladder.'], legend: ['Midnight Legend', 'Finish all three midnight stages.'], duo: ['Telepathic Duo', 'Finish an alley-oop with another player.'], miracle: ['Last Second Miracle', 'Score a shot released in the last second.'],
});
/** What the ladder gives: balls, all cosmetic. Clothes come from the campus character. */
export const REWARDS = Object.freeze({ shooter: { skin: 'classic', label: 'Classic ball' }, giant: { skin: 'festive', label: 'Festive ball' }, streetballer: { skin: 'campus', label: 'Campus ball' }, captain: { skin: 'money', label: 'Money ball' }, legend: { skin: 'midnight', label: 'Midnight ball' } });

export class Profile {
  constructor(name = 'You') {
    let d = {}; try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { d = {}; }
    this.d = { settings: {}, king: [], midnight: 0, ach: {}, skins: ['street'], records: {}, shots: [], ai: {}, life: { fgm: 0, fga: 0, tpm: 0, tpa: 0, oops: 0, wins: 0, games: 0 }, streak: 0, ...d };
    this.name = name; this.settings = { ...DEFAULT_SETTINGS, ...this.d.settings, keys: { ...DEFAULT_KEYS, ...(this.d.settings.keys || {}) } }; this.fresh = []; this.dirty = false; for (const who of this.d.king) this.unlock(who);
  }
  save() { try { this.d.settings = { ...this.settings }; localStorage.setItem(KEY, JSON.stringify(this.d)); } catch { /* private window or full storage */ } this.dirty = false; }
  set(k, v) { if (k.startsWith('key:')) this.settings.keys[k.slice(4)] = v; else if (k === 'resetKeys') this.settings.keys = { ...DEFAULT_KEYS }; else this.settings[k] = v; this.save(); }
  award(id) { if (this.d.ach[id] || !ACHIEVEMENTS[id]) return false; this.d.ach[id] = Date.now(); this.fresh.push(id); this.dirty = true; return true; }
  unlock(who) { const r = REWARDS[who]; if (r && !this.d.skins.includes(r.skin)) this.d.skins.push(r.skin); this.dirty = true; }
  /** Local record. `low` = smaller is better. Returns true on a new best. */
  record(board, value, detail = '', low = false) { if (!Number.isFinite(value) || value <= 0) return false; const r = this.d.records[board], now = Date.now(), better = !r || (low ? value < r.value : value > r.value); const day = new Date().toDateString(), H = this.d.recent || (this.d.recent = []); H.push({ board, value, detail, at: now, day }); if (H.length > 300) H.splice(0, H.length - 300); if (better) this.d.records[board] = { value, detail, at: now }; this.dirty = true; return better; }
  best(board, since = 0, low = false) { if (!since) return this.d.records[board] || null; let b = null; for (const r of this.d.recent || []) if (r.board === board && r.at >= since && (!b || (low ? r.value < b.value : r.value > b.value))) b = r; return b; }
  shot(s) { const L = this.d.shots, f = this.d.life; L.push({ x: +s.x.toFixed(2), z: +s.z.toFixed(2), m: s.made ? 1 : 0, q: +(s.quality || 0).toFixed(2), e: +(s.err || 0).toFixed(3), t: s.type, c: +(s.contest || 0).toFixed(2), v: s.value === 3 ? 3 : 2 }); if (L.length > 600) L.splice(0, L.length - 600); f.fga++; if (s.made) f.fgm++; if (s.value === 3) { f.tpa++; if (s.made) f.tpm++; } this.d.streak = s.made ? this.d.streak + 1 : 0; if (this.d.streak >= 5) this.award('five'); this.dirty = true; }
}

export const REGIONS = { restricted: 'Restricted area', paint: 'Paint', mid: 'Mid-range', cornerL: 'Left corner three', cornerR: 'Right corner three', wingL: 'Left wing three', wingR: 'Right wing three', top: 'Top of the key three', deep: 'Deep range' };
/** Real percentages from recorded shots, plus advice that quotes them. shots: {x,z,m,q,e,c,v} on hoop 0 */
export function analyse(shots) {
  const R = {}; for (const k in REGIONS) R[k] = { made: 0, att: 0, label: REGIONS[k] }; let m = 0, a = 0, tm = 0, ta = 0, q = 0, late = 0, early = 0, cm = 0, ca = 0, longest = 0, run = 0, best = 0;
  for (const s of shots) { const r = R[region(s.x, s.z)]; r.att++; a++; q += s.q; if (s.m) { r.made++; m++; run++; best = Math.max(best, run); longest = Math.max(longest, Math.hypot(s.x, s.z + 12.425)); } else run = 0; if (s.v === 3) { ta++; if (s.m) tm++; } if (s.e > 0.03) late++; if (s.e < -0.03) early++; if (s.c > 0.35) { ca++; if (s.m) cm++; } }
  const pct = (x, y) => (y ? (100 * x) / y : null), tips = [];
  if (a < 10) tips.push(`Take at least 10 shots for advice. ${a} recorded so far.`);
  else {
    if (early / a > 0.3) tips.push(`You release early on ${Math.round((100 * early) / a)}% of shots. Hold a touch longer: early shots fall short.`); if (late / a > 0.3) tips.push(`You release late on ${Math.round((100 * late) / a)}% of shots. Let go at the top of the jump.`);
    const L = Object.values(R).filter((r) => r.att >= 5).sort((x, y) => x.made / x.att - y.made / y.att); if (L.length > 1) { const w = L[0], b = L[L.length - 1]; tips.push(`Weakest zone: ${w.label.toLowerCase()}, ${w.made} of ${w.att}. Best: ${b.label.toLowerCase()}, ${b.made} of ${b.att}.`); }
    if (ca >= 5 && pct(m - cm, a - ca) - pct(cm, ca) > 15) tips.push(`Contested shots drop at ${Math.round(pct(cm, ca))}% against ${Math.round(pct(m - cm, a - ca))}% open. Create space with a step-back first.`); if (!tips.length) tips.push('Timing and shot choice are balanced. Move one step further out.');
  }
  return { regions: R, fgm: m, fga: a, tpm: tm, tpa: ta, fg: pct(m, a), tp: pct(tm, ta), efg: a ? (100 * (m + 0.5 * tm)) / a : null, quality: a ? (100 * q) / a : null, longest, streak: run, bestStreak: best, tips };
}
