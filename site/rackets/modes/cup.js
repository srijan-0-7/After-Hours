// Inter-Hostel Cup: eight hostels, straight knockout. The matches you do not play are played by the same engine, stroke by stroke.
import { Session } from './session.js';
import { rand } from '../core/base.js';
export const HOSTELS = [['Aryabhatta', 'A', '#7a1c30'], ['Gargi', 'G', '#1c4f7a'], ['Rabindra', 'R', '#1f6b45'], ['Gomati', 'T', '#5b3a86'], ['Howrah', 'H', '#8a5a1f'], ['Manu', 'M', '#2f6f74'], ['Khowai', 'K', '#7a3f1f'], ['Jampui', 'J', '#4a5a2a']];
export const ROUNDS = ['QUARTERFINAL', 'SEMIFINAL', 'FINAL'];
export function newCup(me, sport) { const seed = Math.floor(Math.random() * 1e9), R = { rng: seed }, others = HOSTELS.map((_, i) => i).filter((i) => i !== me), power = {}; for (let i = others.length; i-- > 1;) { const j = Math.floor(rand(R) * (i + 1)); [others[i], others[j]] = [others[j], others[i]]; } others.forEach((i, k) => { power[i] = [0.2, 0.3, 0.36, 0.45, 0.55, 0.68, 0.82][k]; }); const o = others; return { sport, me, seed, power, round: 0, draw: [[me, o[0]], [o[1], o[3]], [o[2], o[5]], [o[4], o[6]]], res: [[], [], []], stage: 'on', champion: null }; }
export const format = (L) => (L.sport === 'tt' ? { to: 11, games: L.round === 2 ? 5 : 3 } : { to: 11, games: L.round === 2 ? 3 : 1 });
export const myMatch = (L) => (L.stage === 'on' ? L.draw.findIndex((m) => m.includes(L.me)) : -1);
export function record(L, k, win, games) { L.res[L.round][k] = { a: L.draw[k][0], b: L.draw[k][1], w: L.draw[k][win], g: games }; }
export function advance(L) { const r = L.res[L.round]; if (r.filter(Boolean).length < L.draw.length) return false; if (L.round === 2) { L.champion = r[0].w; L.stage = 'done'; return true; } const w = r.map((m) => m.w); L.draw = []; for (let i = 0; i < w.length; i += 2) L.draw.push([w[i], w[i + 1]]); L.round++; if (!L.draw.some((m) => m.includes(L.me)) && L.stage === 'on') L.out = true; return true; }
/** Plays match k in slices of a few milliseconds, so the picture keeps its rate. */
export async function simulate(L, k, live = () => true) {
  const [a, b] = L.draw[k], pw = (i) => (i === L.me ? 0.5 : L.power[i]), S = new Session('quick', { sport: L.sport, watch: true, seed: L.seed + L.round * 97 + k * 13, first: k & 1, ...format(L), names: [HOSTELS[a][0], HOSTELS[b][0]], strength: pw(b), mate: pw(a) }); let t = performance.now();
  for (let i = 0; i < 60 * 60 * 90 && !S.done; i++) { S.world.step(S.pre({})); S.post(S.world.events); if (performance.now() - t > 5) { await new Promise((r) => setTimeout(r)); if (!live()) return false; t = performance.now(); } } record(L, k, S.done ? S.s.win : 0, S.world.s.score.games.slice()); return true;
}
