// All table tennis and badminton rooms of one process. Connections, limits and the fixed-step loop are cricket's.
import { Hub as Base } from '../cricket_server/hub.mjs';
import { cleanCode, validCode } from '../site/cricket/net/protocol.js';
import { Room } from './room.mjs';
export class Hub extends Base {
  busy = 'Every court is busy. Try again soon.';
  make(d, now) { const r = new Room(this, this.code(), now, d.sport); if (r.modes().includes(d.mode)) r.mode = d.mode; r.opts = r.clean(d.opts); return r; }
  route(c, d, now) {
    if (d.t === 'create' || d.t === 'join') { if (d.sport !== 'tt' && d.sport !== 'bad') return false; const code = d.t === 'join' && !c.room ? cleanCode(d.code) : '', r = validCode(code) && this.rooms.get(code); if (r && r.sport !== d.sport && c.joins < 12) { c.joins++; this.send(c, { t: 'error', code: 'sport', text: `That room is for ${r.sport === 'tt' ? 'table tennis' : 'badminton'}. Open that game and use the code there.` }); return true; } }
    return super.route(c, d, now);
  }
}
