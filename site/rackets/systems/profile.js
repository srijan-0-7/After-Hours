// The player's own bests, stroke history, ladder and cup, kept in this browser. Every number comes from the engine.
const DEF = { best: {}, shots: [], ladder: 0, unlocked: [], cup: null, cups: 0, wins: 0, played: 0, balls: 0 };
export const BESTS = {
  tt: { rally: ['Longest rally', 'shots'], speed: ['Fastest shot', 'km/h'], spin: ['Most spin', 'rpm'], coop: ['Endless Rally', 'shots'], target: ['Target 60', 'pts'], smash: ['Smash Rush', 'pts'], survival: ['Last One Standing', 'balls'], serve: ['Serve targets in 24', ''], run: ['Points in a row', ''] },
  bad: { rally: ['Longest rally', 'shots'], speed: ['Fastest smash', 'km/h'], coop: ['Endless Rally', 'shots'], target: ['Target 60', 'pts'], smash: ['Smash Rush', 'pts'], survival: ['Last One Standing', 'shuttles'], serve: ['Serve targets in 24', ''], run: ['Points in a row', ''] },
};
export class Profile {
  constructor(sport, name) { this.sport = sport; this.key = `nita-${sport}-profile`; this.name = (name || '').trim().slice(0, 16) || 'You'; this.d = structuredClone(DEF); try { const o = JSON.parse(localStorage.getItem(this.key) || '{}'); for (const k in DEF) if (o[k] != null && (typeof o[k] === typeof DEF[k] || DEF[k] === null) && Array.isArray(o[k]) === Array.isArray(DEF[k])) this.d[k] = o[k]; } catch { /* a broken store starts again */ } }
  save() { try { localStorage.setItem(this.key, JSON.stringify(this.d)); } catch { /* storage may be blocked */ } }
  best(k, v) { if (!(v > 0) || v <= (this.d.best[k]?.v || 0)) return false; this.d.best[k] = { v: Math.round(v), at: Date.now() }; return true; }
  unlock(k) { if (this.d.unlocked.includes(k)) return false; this.d.unlocked.push(k); this.save(); return true; }
  /** One stroke: name, side, timing error in ms, speed, and what became of it (filled in later). */
  shot(h) { const q = { n: h.name, s: h.side, e: h.e == null ? null : Math.round(h.e * 1000), v: Math.round(h.kmh), r: 'in' }; this.d.balls++; this.d.shots.push(q); if (this.d.shots.length > 240) this.d.shots.splice(0, this.d.shots.length - 240); return q; }
}
/** One sentence that follows from the last strokes. */
export function advice(shots, sport) {
  const L = shots.slice(-50), t = L.filter((s) => s.e != null); if (t.length < 8) return 'Hit a few more balls and advice based on your own strokes appears here.'; const avg = t.reduce((a, s) => a + s.e, 0) / t.length, net = L.filter((s) => s.r === 'net').length / L.length, out = L.filter((s) => s.r === 'out').length / L.length, bh = L.filter((s) => s.s < 0), bad = (a) => a.filter((s) => s.r !== 'in').length / (a.length || 1);
  if (avg > 22) return `You let go ${Math.round(avg)} ms late on average. Start the swing a little sooner.`; if (avg < -22) return `You let go ${Math.round(-avg)} ms early on average. Let the ${sport === 'tt' ? 'ball' : 'shuttle'} come to you.`; if (bh.length > 8 && bad(bh) > 0.4 && bad(bh) > bad(L.filter((s) => s.s > 0)) + 0.15) return 'Most of your mistakes are on the backhand. Step across earlier so you meet the ball on your forehand.';
  if (net > 0.22) return sport === 'tt' ? 'Many balls go into the net. Lift backspin with the push (right button) or a full loop.' : 'Many shuttles go into the net. Take them earlier, or lift with the clear.'; if (out > 0.22) return 'Many balls fly long. Aim shorter or charge less.'; return 'Your timing is centred. Try a harder opponent, or turn the help down in Settings.';
}
