// Wire format of the racket games, shared by the browser and the match server. State patches and room codes are the ones cricket and basketball use.
export { quant, diff, patch, share, PROTO, SNAP_EVERY, SEND_EVERY, REDUNDANT, MAX_BATCH, RESERVE_S } from '../../cricket/net/protocol.js';
const fin = (x, d = 0) => (Number.isFinite(x) ? x : d), cl = (x, a, b) => (x < a ? a : x > b ? b : x), R = Math.round;
const LO = [-100, -100, -1000, 0, -10, 0, 0], HI = [100, 100, 1000, 1000, 10, 31, 250];
/** [step right, step back, aim across, aim deep, sidespin, buttons, moment inside the tick]. Both sides simulate the rounded command. */
export const packCmd = (c) => [R(cl(fin(c.mx), -1, 1) * 100), R(cl(fin(c.mz), -1, 1) * 100), R(cl(fin(c.ax), -1, 1) * 1000), R(cl(fin(c.az, 0.7), 0, 1) * 1000), R(cl(fin(c.sx), -1, 1) * 10), fin(c.b) & 31, R(cl(fin(c.f, 1), 0, 1) * 250)];
export const unpackCmd = (a) => ({ mx: a[0] / 100, mz: a[1] / 100, ax: a[2] / 1000, az: a[3] / 1000, sx: a[4] / 10, b: a[5], f: a[6] / 250 });
export const validCmd = (a) => Array.isArray(a) && a.length === 7 && a.every((x, i) => Number.isInteger(x) && x >= LO[i] && x <= HI[i]);
/** An opponent's aim stays secret until the racket is on its way. From then on it is shown, so the other side can work out the stroke before the news of it arrives. */
export const secret = (p, id) => (p.id & 1) !== (id & 1) && !(p.sw?.k === 'swing' && !p.sw.done);
export const veil = (s, id) => ({ ...s, pl: s.pl.map((p) => (secret(p, id) ? { ...p, ax: 0, az: 0.7, sx: 0 } : p)) });
