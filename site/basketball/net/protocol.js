// Wire format shared by the browser client and the authoritative host. Plain JSON, no DOM, no Node APIs.
import { BTN } from '../core/config.js';

export const PROTO = 1;
export const SNAP_EVERY = 3;              // server ticks between snapshots: 20 Hz
export const SEND_EVERY = 2;              // client ticks between input packets: 30 Hz
export const REDUNDANT = 2;               // already sent commands repeated in each packet
export const MAX_BATCH = 24;              // most commands accepted in one packet
export const RESERVE_S = 45;              // seconds a dropped player's seat is kept
export const CODE_CHARS = 'BCDFGHJKMNPQRSTVWXYZ23456789', CODE_LEN = 6; // no 0 O 1 I L, no vowels
export const DUO_IDS = ['rivalry', 'horse', 'duel3', 'knockout', 'trick', 'rush', 'ooplab', 'twovtwo'];
const isCode = new RegExp(`^[${CODE_CHARS}]{${CODE_LEN}}$`);
export const cleanCode = (s) => (typeof s === 'string' ? s.trim().toUpperCase() : '');
export const validCode = (s) => isCode.test(s);
/** A character code from the campus (look/wear.js). */
export const validWear = (s) => typeof s === 'string' && /^[0-9a-z]{16}$/.test(s);

// ---- commands. The client simulates the QUANTISED command, so both sides run the same numbers.
const cl = (x, a, b) => (x < a ? a : x > b ? b : x), fin = (x) => (Number.isFinite(x) ? x : 0), TAU = Math.PI * 2;
export function packCmd(c) {
  let y = fin(c.yaw) % TAU; if (y > Math.PI) y -= TAU; else if (y < -Math.PI) y += TAU;
  return [Math.round(cl(fin(c.mx), -1, 1) * 100), Math.round(cl(fin(c.mz), -1, 1) * 100), Math.round(y * 1e4), Math.round(cl(fin(c.pitch), -1.5, 1.5) * 1e4), fin(c.b) & 63, cl(fin(c.a) | 0, 0, 9)];
}
export const unpackCmd = (a) => ({ mx: a[0] / 100, mz: a[1] / 100, yaw: a[2] / 1e4, pitch: a[3] / 1e4, b: a[4], a: a[5] });
const LIM = [100, 100, 31416, 15000, 63, 9];
/** Strict check of one packed command from the network. */
export function validCmd(a) {
  if (!Array.isArray(a) || a.length !== 6) return false;
  for (let i = 0; i < 6; i++) if (!Number.isInteger(a[i]) || a[i] > LIM[i] || a[i] < (i < 4 ? -LIM[i] : 0)) return false;
  return true;
}

// ---- locks: what a mode forbids a player right now. Applied by the server and, identically, by the client's prediction.
export const LOCK = Object.freeze({ NONE: 0, MOVE: 1, ACT: 2, BTN: 252, ALL: 255, btn: (bits) => (bits & 63) << 2, SHOOT: BTN.SHOOT << 2, NOBALL: 2 | (BTN.SHOOT | BTN.JUMP) << 2, PASS: 256 });
export function applyLock(c, m) {
  if (!m || !c) return c;
  if (m & 1) c.mx = c.mz = 0; if (m & 2 || m & 256 && c.a === 3) c.a = 0; c.b &= ~(m >> 2) & 63; return c;
}

// ---- state patches. Primitives are sent as they are, a new object or array is wrapped in [ ], an object is a set of nested patches,
// '-' lists removed keys. WebSocket delivery is ordered and reliable, so each patch builds on the previous one.
const SKIP = new Set(['near', '_l', '_idle']);
/** Deep copy with rounded numbers. */
export function quant(o, q = 1e4) {
  if (typeof o === 'number') return Number.isFinite(o) ? Math.round(o * q) / q || 0 : null;
  if (o === null || typeof o !== 'object') return o;
  if (Array.isArray(o)) { const r = new Array(o.length); for (let i = 0; i < o.length; i++) { const v = quant(o[i], q); r[i] = v === undefined ? null : v; } return r; }
  const r = {}; for (const k in o) { if (SKIP.has(k)) continue; const v = quant(o[k], k === 'balls' ? 1e5 : q); if (v !== undefined && typeof v !== 'function') r[k] = v; } return r;
}
export function diff(a, b) {
  if (a === b) return undefined;
  if (b === null || typeof b !== 'object') return b;
  const arr = Array.isArray(b);
  if (a === null || typeof a !== 'object' || Array.isArray(a) !== arr || arr && a.length !== b.length) return [b];
  const r = {}; let n = 0, m = 0;
  for (const k in b) { m++; const d = k in a ? diff(a[k], b[k]) : b[k] !== null && typeof b[k] === 'object' ? [b[k]] : b[k]; if (d !== undefined) { r[k] = d; n++; } }
  if (!arr) { let gone = null; for (const k in a) if (!(k in b)) (gone ||= []).push(k); if (gone) { r['-'] = gone; n++; } }
  if (!n) return undefined;
  return arr && typeof b[0] !== 'object' && n * 2 > m ? [b] : r;
}
/** Apply a patch, return the new value (objects are changed in place). */
export function patch(a, d) {
  if (d === undefined) return a;
  if (d === null || typeof d !== 'object') return d;
  if (Array.isArray(d)) return d[0];
  if (a === null || typeof a !== 'object') a = {};
  for (const k in d) { if (k === '-') { for (const g of d[k]) delete a[g]; } else a[k] = patch(a[k], d[k]); }
  return a;
}
