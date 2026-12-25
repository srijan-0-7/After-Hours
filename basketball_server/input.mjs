// One player's command stream: a small jitter buffer that gives the simulation exactly one command per tick.
import { BTN } from '../site/basketball/core/config.js';
import { MAX_BATCH, unpackCmd, validCmd } from '../site/basketball/net/protocol.js';

const REPEAT = 15, HOLD_SHOT = 30;       // starved ticks that repeat the last command / that freeze a shot timer
const DEEP = 8, CAP = 60;                // spare commands tolerated before stale movement is discarded; hard queue limit
const RATE = 63, BURST = 90;             // commands per second a client may add, and how many may arrive late at once

export class Input {
  constructor(now) { this.q = []; this.last = [0, 0, 0, 0, 0, 0]; this.seq = 0; this.ack = 0; this.starved = 0; this.tokens = BURST; this.at = now; this.low = this.depth = 0; this.win = 0; this.min = 99; this.carry = 0; this.gap = true;
    this.stats = { used: 0, starved: 0, dropped: 0, bad: 0 }; }
  /** Packet {s: seq of the last command, c: [commands]}. Returns false when it is not something our client sends. */
  push(s, c, now) {
    if (!Number.isInteger(s) || !Array.isArray(c) || !c.length || c.length > MAX_BATCH || s < c.length || !c.every(validCmd)) { this.stats.bad++; return false; }
    const first = s - c.length + 1;
    if (first > this.seq + 1 && this.gap && first < this.seq + 600) this.seq = first - 1;              // commands lost with a pause or a dropped line
    if (first > this.seq + 1) { this.stats.bad++; return false; }                       // commands cannot be skipped
    this.gap = false; this.tokens = Math.min(BURST, this.tokens + Math.max(0, now - this.at) * RATE / 1000); this.at = now;
    for (let i = Math.max(0, this.seq - first + 1); i < c.length; i++) {
      this.seq = first + i;
      if (this.tokens < 1 || this.q.length >= CAP) { this.stats.dropped++; continue; }   // faster than real time: acknowledged, never simulated
      this.tokens--; this.q.push(this.seq, c[i]);
    }
    return true;
  }
  get size() { return this.q.length >> 1; }
  /** The command for this tick. `busy`: a shot is being timed, so nothing may be discarded. */
  next(busy) {
    const q = this.q;
    if (++this.win >= 60) { this.low = this.min; this.min = 99; this.win = 0; }
    while (this.low > DEEP && this.size > 2 && !busy && q[3][4] === q[1][4]) { this.carry ||= q[1][5]; q.splice(0, 2); this.low--; this.stats.dropped++; }
    this.min = Math.min(this.min, this.size);
    if (q.length) {
      this.ack = q[0]; this.last = q[1]; q.splice(0, 2); this.starved = 0; this.stats.used++;
      const c = unpackCmd(this.last); if (this.carry) { c.a ||= this.carry; this.carry = 0; } return c;
    }
    this.starved++; this.stats.starved++;  this.ack = this.seq;
    const c = unpackCmd(this.last); c.a = 0; if (this.starved > REPEAT) { c.mx = c.mz = 0; c.b &= BTN.SHOOT; } return c;
  }
  get holdShot() { return this.starved > 0 && this.starved <= HOLD_SHOT; }
  /** Forget what is queued (pause, reconnect). */
  flush() { this.gap = true; this.q.length = 0; this.ack = this.seq; this.low = 0; this.min = 99; this.win = 0; this.starved = 0; this.carry = 0; this.last = [0, 0, this.last[2], this.last[3], 0, 0]; }
}
