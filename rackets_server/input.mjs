// One player's command stream: cricket's buffer, with the racket games' commands.
import { Input as Base } from '../cricket_server/input.mjs';
import { MAX_BATCH, unpackCmd, validCmd } from '../site/rackets/net/protocol.js';
const REPEAT = 30, DEEP = 8, CAP = 60, RATE = 63, BURST = 90, REST = [0, 0, 0, 700, 0, 0, 250];
export class Input extends Base {
  constructor(now) { super(now); this.last = REST; }
  push(s, c, now) {
    if (!Number.isInteger(s) || !Array.isArray(c) || !c.length || c.length > MAX_BATCH || s < c.length || !c.every(validCmd)) { this.stats.bad++; return false; } const first = s - c.length + 1; if (first > this.seq + 1 && this.gap && first < this.seq + 600) this.seq = first - 1;
    if (first > this.seq + 1) { this.stats.bad++; return false; } this.gap = false; this.tokens = Math.min(BURST, this.tokens + Math.max(0, now - this.at) * RATE / 1000); this.at = now;
    for (let i = Math.max(0, this.seq - first + 1); i < c.length; i++) { this.seq = first + i; if (this.tokens < 1 || this.q.length >= CAP * 2) { this.stats.dropped++; continue; } this.tokens--; this.q.push(this.seq, c[i]); } return true;
  }
  next() {
    const q = this.q; if (++this.win >= 60) { this.low = this.min; this.min = 99; this.win = 0; } while (this.low > DEEP && q.length > 4 && q[1][5] === q[3][5]) { q.splice(0, 2); this.low--; this.stats.dropped++; }   // stale commands go only while the buttons stay the same
    this.min = Math.min(this.min, q.length >> 1); if (q.length) { this.ack = q[0]; this.last = q[1]; q.splice(0, 2); this.starved = 0; this.stats.used++; return unpackCmd(this.last); }
    this.starved++; this.stats.starved++; const c = unpackCmd(this.last); c.f = 1; if (this.starved > REPEAT) { c.b = 0; c.mx = c.mz = 0; } return c;
  }
  flush() { super.flush(); this.last = REST; }
}
