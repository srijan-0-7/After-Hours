// Campus chat: one channel for everyone. The last lines are kept in memory only. Same as campus.py.
import { LINK, cleanName, hex, tell, tidy } from './text.js';
const HISTORY = 40, GAP = 1000, MANY = 5, SPAN = 15000;
export class Chat {
  constructor(stats) { this.stats = stats; this.peers = new Map(); this.history = []; }
  online() { tell(this.peers.keys(), 'online', { n: this.peers.size }); }
  open(ws) { const me = { name: 'Guest ' + hex(2), sent: [] }; this.peers.set(ws, me); tell([ws], 'hist', { lines: this.history, n: this.peers.size, name: me.name }); this.online(); }
  close(ws) { this.stats.gone(ws); if (this.peers.delete(ws)) this.online(); }
  message(ws, raw) {
    const me = this.peers.get(ws); let d; try { d = JSON.parse(raw); } catch { return; } if (!me || !d || typeof d !== 'object') return;
    if (d.op === 'name') { me.name = cleanName(d.name) || me.name; return tell([ws], 'name', { name: me.name }); }
    if (d.op === 'here') return this.stats.here(ws, me.name, d);
    if (d.op !== 'say') return; const now = Date.now(); me.sent = me.sent.filter((t) => now - t <= SPAN);
    if (me.sent.length && now - me.sent.at(-1) < GAP || me.sent.length >= MANY) return tell([ws], 'err', { text: 'Slow down a little.' });
    const text = typeof d.text === 'string' ? tidy(d.text, 180) : '', bad = typeof d.text !== 'string' ? 'Expected text.' : !text ? 'Say something first.' : LINK.test(text) ? 'Links and long repeats are not allowed in campus chat.' : '';
    if (bad) return tell([ws], 'err', { text: bad }); me.sent.push(now); const line = { name: me.name, text, at: Math.floor(now / 1000) }; this.history.push(line); if (this.history.length > HISTORY) this.history.shift(); tell(this.peers.keys(), 'msg', line);
  }
}
