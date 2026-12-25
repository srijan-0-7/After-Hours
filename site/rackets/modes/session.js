// One sitting: a World, who plays in it, and the rules of the chosen mode. Plain logic without screen or network, so the match server runs exactly this file.
import { World, IDLE } from '../sim/world.js';
import { AI, LEGEND, RIVALS, profile, strength } from '../sim/ai.js';
import { BIT, clamp, rand, sideOf } from '../core/base.js';
import { DRILL0, NOZZLE, SERVE_ZONES, ZONES, feed, inZone } from './drills.js';
/** kind: match = scored, coop = keep it alive, feed = ball machine, serve = serves only. */
export const MODES = {
  quick: { name: 'Quick Match', kind: 'match' }, cup: { name: 'Inter-Hostel Cup', kind: 'match' }, ladder: { name: 'Rival Ladder', kind: 'match' }, legend: { name: 'After Hours', kind: 'match' }, doubles: { name: 'Doubles', kind: 'match', n: 4 },
  rally: { name: 'Endless Rally', kind: 'coop', board: 'rally' }, target: { name: 'Target 60', kind: 'feed', time: 60, board: 'target' }, smash: { name: 'Smash Rush', kind: 'feed', time: 60, board: 'smash' }, survival: { name: 'Last One Standing', kind: 'feed', lives: 3, board: 'survival' },
  practice: { name: 'Free Practice', kind: 'feed' }, serve: { name: 'Serve Training', kind: 'serve' },
  versus: { name: 'One on One', kind: 'match', net: 1 }, together: { name: 'Keep It Alive', kind: 'coop', net: 1 }, duo: { name: 'Doubles Together', kind: 'match', n: 4, net: 1 },
};
export const NET_MODES = { tt: ['versus', 'together'], bad: ['versus', 'together', 'duo'] };
const soft = { agg: 0, place: 0.28, soft: 0.25, side: 0, err: 0.008, tim: 0.012, react: 0.14, speed: 1.05, read: 1, pow: 0.8 };
const best0 = () => ({ kmh: 0, rpm: 0 });
export class Session {
  /** o: sport, seed, names[2], level | rival, strength, to, games, first, hands[], assist[], foot[], drill */
  constructor(id, o = {}) {
    const M = this.M = MODES[id], n = M.n || 2; this.id = id; this.o = o; this.sport = o.sport || 'tt'; const free = M.kind === 'feed', endless = M.kind !== 'match', fill = (v, d) => Array.from({ length: n }, (_, i) => v?.[i] ?? d);
    this.humans = M.net ? (n > 2 ? [0, 2] : [0, 1]) : o.watch ? [] : [0]; this.world = new World({ sport: this.sport, n, seed: o.seed ?? 1, first: o.first || 0, to: endless ? 9999 : o.to, games: endless ? 1 : o.games || 1, free, hands: o.hands, assist: fill(o.assist, 0.6), foot: fill(o.foot, 0.6), hold: o.hold || 0 });
    this.names = o.names || ['Player', 'Opponent']; this.s = { id, tick: 0, over: 0, lives: M.lives || (M.kind === 'coop' ? 3 : 0), time: M.time || 0, points: 0, n: 0, landed: 0, struck: 0, returns: 0, streak: 0, top: 0, zone: 0, wait: 1.2, fed: 0, hits: 0, last: null, best: [best0(), best0()], run: [0, 0], runTop: [0, 0], rally: 0, rallies: [], log: [], rng: (o.seed ?? 1) | 0, win: -1, spot: null, dt: 0, dn: 0, shot: null };
    this.drill = { ...DRILL0[this.sport], ...o.drill }; this.ais = []; if (M.kind === 'match' || M.kind === 'coop') for (let i = 0; i < n; i++) if (!this.humans.includes(i)) this.ais.push(this.opponent(i)); if (M.kind === 'serve') this.world.s.pl[1].foot = 0;
    if (id === 'smash') this.drill = this.sport === 'tt' ? { kind: 'random', speed: 20, spin: 0, freq: 30, type: 'none' } : { kind: 'over', speed: 40, spin: 0, freq: 20, type: 'none' }; if (id === 'target') this.drill = this.sport === 'tt' ? { kind: 'random', speed: 27, spin: 1100, freq: 30, type: 'top' } : { kind: 'random', speed: 55, spin: 0, freq: 18, type: 'none' }; if (id === 'survival') this.drill = this.sport === 'tt' ? { kind: 'random', speed: 24, spin: 600, freq: 28, type: 'any' } : { kind: 'random', speed: 46, spin: 0, freq: 14, type: 'none' };
    if (free) this.world.s.phase = 'idle'; for (const a of this.ais) a.dress(this.world.s.pl[a.id]);
  }
  opponent(i) { const o = this.o, team = i & 1; let f = this.M.kind === 'coop' ? soft : i === 2 || (!team && !this.humans.includes(i)) ? (o.mate != null ? strength(o.mate) : profile('professional')) : o.legend ? profile(LEGEND) : o.rival != null ? profile(RIVALS[o.rival]) : o.strength != null ? strength(o.strength) : profile(o.level || 'intermediate'); return new AI(i, f, (o.seed ?? 5) + i * 17); }
  get done() { return this.s.over > 0; }
  /** Zones that count now: [[id, name, x, z, w, d, hot]]. */
  zones() { const s = this.s, w = this.world; if (this.id === 'serve') { const c = this.sport === 'bad' && w.s.score.pts[0] & 1 ? -1 : 1; return SERVE_ZONES[this.sport](c).map((z, i) => [...z, i === s.zone]); } if (this.id === 'target') return ZONES[this.sport].map((z, i) => [...z, i === s.zone]); if (this.id === 'practice' && this.drill.target) return ZONES[this.sport].slice(0, 2).map((z, i) => [...z, i === s.zone]); return []; }

  /** Commands of the people in, commands of everybody out. */
  pre(cmds) {
    const s = this.s, w = this.world, C = { ...cmds }; for (const a of this.ais) C[a.id] = a.cmd(w); if (this.M.kind === 'feed' && !s.over) this.machine(); if (this.M.kind === 'serve') C[1] = IDLE; s.tick++; return C;
  }
  machine() {
    const s = this.s, w = this.world, W = w.s; if (s.time && s.tick % 60 === 59) { s.time = Math.max(0, s.time - 1); if (!s.time) s.closing = 1; } if (s.closing) { if (W.phase === 'idle' || ++s.closing > 180) s.over = 1; return; }
    s.wait -= 1 / 60; if (s.wait > 0 || W.phase === 'rally' && s.wait > -8) return;
    const d = this.drill; if (this.id === 'survival') { const k = Math.min(1, s.returns / 40); d.freq = this.sport === 'tt' ? 28 + 26 * k : 14 + 9 * k; d.speed = this.sport === 'tt' ? 24 + 30 * k : 46 + 50 * k; if (this.sport === 'tt') d.spin = 600 + 2600 * k; }
    const f = feed(this.sport, d, s); s.last = { to: f.to, type: f.type, kmh: Math.round(f.kmh), rpm: Math.round(f.rpm) }; s.wait = 60 / d.freq; s.n++; s.fed = 1; w.feed(f.ball); if (f.serve) { W.serveOk = 0; W.sv = 0; } if (this.sport === 'tt') for (const p of W.pl) if (p.id) p.x = 0;
  }
  /** Reads what happened in the tick. */
  post(ev) {
    const s = this.s, w = this.world, W = w.s, K = this.M.kind; if (this.sport === 'tt' && K === 'feed') this.net();
    for (const e of ev) {
      if (e.type === 'hit') { const t = e.id & 1, b = s.best[t]; if (!e.serve || this.id === 'serve') { if (e.kmh > b.kmh) b.kmh = e.kmh; if (e.rpm > b.rpm) b.rpm = e.rpm; } if (K === 'feed' && e.id === 0) { s.struck++; s.spot = null; s.shot = { kmh: e.kmh, name: e.name, e: e.e }; if (e.e != null) { s.dt += e.e; s.dn++; } } if (K === 'serve') { s.struck++; s.spot = null; s.shot = { kmh: e.kmh, rpm: e.rpm, name: e.name }; } if (K === 'coop') s.rally = W.shots; }
      if ((e.type === 'table' || e.type === 'floor') && !s.spot && W.last === 0 && e.side === -1 && (K === 'feed' || K === 'serve') && W.shots) s.spot = e.p.slice();
      if (e.type === 'end' && K === 'feed' && s.fed) this.fed(e); if (e.type === 'point') { if (K === 'serve') this.served(e); else if (K === 'coop') this.dropped(e); else this.point(e); } if (e.type === 'match') { s.over = 1; s.win = e.win; }
    }
  }
  /** The catch net behind the robot. */
  net() { const B = this.world.s.ball; if (B.p[2] < -1.42 && B.p[2] > -1.75 && Math.abs(B.p[0]) < 0.8 && B.p[1] < 1.25 && B.p[1] > 0.7 && B.v[2] < -0.5) { B.v = [B.v[0] * 0.1, B.v[1] * 0.2, 0.25]; B.w = [0, 0, 0]; B.hid++; } }
  fed(e) {
    const s = this.s, ok = e.win === 0 && !!s.spot && this.world.s.last === 0, mine = this.world.s.last === 0; s.fed = 0; let got = 0, tone = ok ? 'in' : mine ? 'out' : 'miss'; if (ok) { s.landed++; s.returns++; s.streak++; s.top = Math.max(s.top, s.streak); } else s.streak = 0; const Z = this.zones(), hot = ok ? Z.findIndex((z) => inZone(z, s.spot, this.sport === 'tt' ? 0.02 : 0.06)) : -1;
    if (this.id === 'target') { if (hot >= 0 && hot === s.zone) { s.hits++; s.combo = Math.min(5, (s.combo || 0) + 1); got = 10 * s.combo; tone = 'target'; } else { s.combo = 0; got = ok ? 1 : 0; } s.points += got; if (tone === 'target') s.zone = (s.zone + 1 + Math.floor(rand(s) * 3)) % 4; }
    if (this.id === 'smash') { const v = s.shot?.kmh || 0, big = ok && (this.sport === 'tt' ? v > 45 : /Smash/.test(s.shot?.name)); got = big ? Math.round(this.sport === 'tt' ? v / 4 : v / 10) : 0; s.points += got; if (big) { s.hits++; tone = 'target'; } }
    if (this.id === 'practice') { if (hot >= 0) { s.hits++; tone = 'target'; s.zone = hot; } } if (this.id === 'survival') { s.points = s.returns; if (!ok) { s.lives--; if (s.lives <= 0) s.over = 1; } }
    s.log.push({ ok, tone, e: s.shot && mine ? s.shot.e : null, v: mine ? s.shot?.kmh : 0, x: s.spot?.[0] ?? null, z: s.spot?.[2] ?? null }); if (s.log.length > 40) s.log.shift(); this.told = { tone, got, combo: s.combo || 0, why: e.why };
  }
  served(e) {
    const s = this.s, S = this.world.s.score, ok = e.win === 0 && !!s.spot, Z = this.zones(), hit = ok && inZone(Z[s.zone], s.spot, this.sport === 'tt' ? 0.02 : 0.06); s.n++; if (ok) { s.landed++; s.streak++; s.top = Math.max(s.top, s.streak); } else s.streak = 0; if (hit) { s.hits++; s.points += 10; } s.log.push({ ok, tone: hit ? 'target' : ok ? 'in' : 'out', e: null, v: s.shot?.kmh, x: s.spot?.[0] ?? null, z: s.spot?.[2] ?? null }); if (s.log.length > 40) s.log.shift(); this.told = { tone: hit ? 'target' : ok ? 'in' : 'out', got: hit ? 10 : 0, why: e.why }; if (hit) s.zone = (s.zone + 1) % 4;
    S.serve = 0; S.gfirst = 0; S.swap = [0, 0]; S.pts = [this.sport === 'bad' ? s.n & 1 : 0, 0]; if (s.n >= 24 && !this.o.endless) s.over = 1;
  }
  dropped(e) { const s = this.s; s.rallies.push(e.shots); s.points = Math.max(s.points, e.shots); s.n++; s.rally = 0; if (--s.lives <= 0) s.over = 1; }
  point(e) { const s = this.s; s.n++; s.points = Math.max(s.points, e.shots); s.run[e.win]++; s.run[1 - e.win] = 0; s.runTop[e.win] = Math.max(s.runTop[e.win], s.run[e.win]); s.log.push([e.win, e.shots, e.why]); if (s.log.length > 160) s.log.shift(); }
  /** Someone gives up. */
  forfeit(team) { this.s.over = 1; this.s.win = 1 - team; }

  /** Match numbers of player id, all counted by the engine. */
  static stats(p) { const t = p.stat, tried = t.returns + t.chances; return { hits: t.hits, fast: t.best, smash: t.smash, spin: t.spin, long: t.long, ret: tried ? clamp((t.returns - t.faults) / tried, 0, 1) : null, acc: t.hits ? clamp((t.hits - t.faults) / t.hits, 0, 1) : null, fw: t.fw, bw: t.bw, faults: t.faults, serve: t.serves ? clamp(t.servesIn / t.serves, 0, 1) : null, timing: t.dn ? t.dt / t.dn : null }; }
}
export { BIT, NOZZLE, RIVALS, LEGEND, sideOf };
