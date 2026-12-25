// One player's command stream: a small buffer that gives the simulation exactly one command per tick.
import { MAX_BATCH, unpackCmd, validCmd } from '../site/cricket/net/protocol.js';
const REPEAT = 30, DEEP = 8, CAP = 60, RATE = 63, BURST = 90;   // starved ticks that repeat the held buttons; spare commands tolerated; queue limit; commands per second
const REST = [0, 0, 250, 0, 100, 0, 0, 0];
export class Input {
  constructor(now) { this.q = []; this.last = REST; this.seq = this.ack = 0; this.starved = 0; this.tokens = BURST; this.at = now; this.low = 0; this.min = 99; this.win = 0; this.gap = true; this.stats = { used: 0, starved: 0, dropped: 0, bad: 0 }; }
  /** Packet {s: number of the last command, c: [commands]}. False when our client could not have sent it. */
  push(s, c, now) {
    if (!Number.isInteger(s) || !Array.isArray(c) || !c.length || c.length > MAX_BATCH || s < c.length || !c.every(validCmd)) { this.stats.bad++; return false; } const first = s - c.length + 1; if (first > this.seq + 1 && this.gap && first < this.seq + 600) this.seq = first - 1;   // commands lost with a pause or a dropped line
    if (first > this.seq + 1) { this.stats.bad++; return false; }
    this.gap = false; this.tokens = Math.min(BURST, this.tokens + Math.max(0, now - this.at) * RATE / 1000); this.at = now;
    for (let i = Math.max(0, this.seq - first + 1); i < c.length; i++) { this.seq = first + i; if (this.tokens < 1 || this.q.length >= CAP * 2) { this.stats.dropped++; continue; } this.tokens--; this.q.push(this.seq, c[i]); } return true;
  }
  next() {
    const q = this.q; if (++this.win >= 60) { this.low = this.min; this.min = 99; this.win = 0; }
    // stale commands go only when nothing would be lost: same buttons, no call, no plan
    while (this.low > DEEP && q.length > 4 && q[1][1] === q[3][1] && !q[1][3] && !q[1][7] && q[1][5] === q[3][5]) { q.splice(0, 2); this.low--; this.stats.dropped++; }
    this.min = Math.min(this.min, q.length >> 1); if (q.length) { this.ack = q[0]; this.last = q[1]; q.splice(0, 2); this.starved = 0; this.stats.used++; return unpackCmd(this.last); }
    this.starved++; this.stats.starved++; const c = unpackCmd(this.last); c.f = 1; c.r = 0; delete c.plan; if (this.starved > REPEAT) { c.b = 0; c.rel = false; } return c;
  }
  flush() { this.gap = true; this.q.length = 0; this.ack = this.seq; this.low = 0; this.min = 99; this.win = 0; this.starved = 0; this.last = REST; }
}
