// Points, games and who serves. Table tennis: two serves each, one each from deuce. Badminton: the winner of the rally serves, and the score decides the service court.
export function newScore(sport, n, first, cfg) { return { sport, pts: [0, 0], games: [0, 0], hist: [], first, gfirst: first, serve: first, to: cfg.to, best: cfg.games, swap: [0, 0], sv: [0, 0], n }; }
export const cap = (S) => (S.sport === 'bad' ? S.to + (S.to >= 21 ? 9 : S.to >= 15 ? 6 : 4) : 1e9);
const wins = (S, a, b) => (a >= S.to && a - b >= 2) || a >= cap(S);
/** Somebody is one point from the game / match: {team, match} or null. */
export function pressure(S) { for (const t of [0, 1]) if (wins(S, S.pts[t] + 1, S.pts[1 - t])) return { team: t, match: S.games[t] + 1 > S.best / 2 }; return null; }
export function scorePoint(w, t) {
  const S = w.s.score, was = S.serve; S.pts[t]++; const over = wins(S, S.pts[t], S.pts[1 - t]);
  if (S.sport === 'tt') { const n = S.pts[0] + S.pts[1], deuce = S.pts[0] >= S.to - 1 && S.pts[1] >= S.to - 1; S.serve = (S.gfirst + (deuce ? n : n >> 1)) & 1; }
  else { if (was === t) S.swap[t] ^= 1; S.serve = t; }
  if (!over) return {}; S.hist.push(S.pts.slice()); S.games[t]++; const match = S.games[t] > S.best / 2; if (!match) { S.pts = [0, 0]; S.gfirst = S.sport === 'tt' ? 1 - S.gfirst : t; S.serve = S.gfirst; S.swap = [0, 0]; } return { game: true, match };
}
/** Server and receiver. In doubles the player who stands in the court of the score's parity serves; the one diagonally opposite receives. */
export function servers(w) {
  const S = w.s.score, t = S.serve; if (S.n === 2) return { srv: t, rcv: 1 - t }; const odd = S.pts[t] & 1; const who = (T, court) => T + 2 * (court ^ S.swap[T]); return { srv: who(t, odd), rcv: who(1 - t, odd) };
}
/** Service court of player id: 0 = right, 1 = left. */
export function courtOf(w, id) { const S = w.s.score, t = id & 1; if (S.n === 2) return S.pts[S.serve] & 1; return ((id >> 1) ^ S.swap[t]) & 1; }
