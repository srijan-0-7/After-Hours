// Text rules shared by the chat, the Tree and the records. Same results as the Python versions.
const shown = (c) => c === ' ' || !/[\p{C}\p{Z}]/u.test(c), blank = (c) => /\s/u.test(c);
/** Printable characters only, one space between words, at most n characters. */
export const tidy = (s, n = Infinity) => { const t = [...s].filter((c) => shown(c) || blank(c)).join('').split(/\s+/u).filter(Boolean).join(' '); return n === Infinity ? t : [...t].slice(0, n).join(''); };
export const cleanName = (v) => String(v || '').replace(/[^a-zA-Z0-9 _-]/g, '').slice(0, 16).trim();
export const LINK = /https?:\/\/|www\.|(.)\1{11}/iu;
export const hex = (n) => [...crypto.getRandomValues(new Uint8Array(n))].map((b) => b.toString(16).padStart(2, '0')).join('');
export const below = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
export const tell = (socks, t, data) => { const s = JSON.stringify({ t, ...data }); for (const w of socks) if (w) try { w.send(s); } catch { /* it is closing */ } };
export const DAY_MS = 86400e3;
/** The day number in India. */
export const dayOf = (ms) => Math.floor((ms + 19800e3) / DAY_MS);
