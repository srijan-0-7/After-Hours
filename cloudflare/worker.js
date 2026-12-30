// NITA After Hours on Cloudflare Workers. The pages are static files; two Durable Objects hold everything that is shared:
//   Campus: rooms, live courts, shared worlds, campus chat and the Tree (server.py, campus.py, tree.py), and the player numbers behind /admin
//   Courts: online basketball, cricket, table tennis and badminton with their records (gate.mjs, *_records.py)
// Rules and messages are the same as in the Python server, so the game itself does not know which one it talks to.
import { DurableObject } from 'cloudflare:workers';
import { Room } from './room.js';
import { ARCADE } from './arcade.js';
import { Chat } from './chat.js';
import { Tree } from './tree.js';
import { Admin } from './admin.js';
import { Stats } from './stats.js';
import { Records, WINDOWS } from './records.js';
import { Hub as Hoops } from '../basketball_server/hub.mjs';
import { Hub as Cricket } from '../cricket_server/hub.mjs';
import { Hub as Rackets } from '../rackets_server/hub.mjs';

const CAMPUS = new Set(['/live', '/tree', '/campus']), COURTS = new Set(['/hoops', '/cricket', '/rackets']), RECORDS = /^\/(hoops|cricket|rackets)\/records$/;
const upgrade = (r) => r.headers.get('Upgrade')?.toLowerCase() === 'websocket';
const text = (s, status) => new Response(s, { status });
const LATE = 8000, BIG = 65536, PC = 'http://127.0.0.1:8816';

export default {
  async fetch(req, env) {
    const url = new URL(req.url), at = url.pathname, one = (ns) => ns.get(ns.idFromName('nita'), { locationHint: 'apac' });
    if (CAMPUS.has(at) || COURTS.has(at)) {
      if (!upgrade(req)) return text('This address is for the game itself.', 426);
      let from = ''; try { from = new URL(req.headers.get('Origin')).host; } catch { /* refused below */ } if (from !== url.host) return text('Origin', 403);
      return one(CAMPUS.has(at) ? env.CAMPUS : env.COURTS).fetch(req);
    }
    if (at === '/naomi') {   // the arcade PC, over a private tunnel (docs/ARCADE.md). Only this one address is passed on
      if (!upgrade(req)) return text('This address is for the game itself.', 426);
      let from = ''; try { from = new URL(req.headers.get('Origin')).host; } catch { /* refused below */ } if (from !== url.host) return text('Origin', 403);
      if (!env.ARCADE_PC) return text('The arcade is closed.', 503);
      const h = new Headers(req.headers); h.set('Origin', PC);
      try { return await env.ARCADE_PC.fetch(PC + '/naomi', { headers: h }); } catch { return text('The arcade is closed.', 503); }
    }
    if (RECORDS.test(at)) return WINDOWS.includes(url.searchParams.get('window') || 'all') ? one(env.COURTS).fetch(req) : text('Unknown window', 400);
    if (at === '/admin' || at.startsWith('/admin/')) return one(env.CAMPUS).fetch(req);
    return env.ASSETS.fetch(req);
  },
};

/** Accepts a socket. `on.message` gets the text; a message that is too big or binary ends the connection. */
function accept(on) {
  const [client, ws] = Object.values(new WebSocketPair()); ws.accept(); let over = false;
  const gone = (e) => { if (over) return; over = true; on.close(ws, e?.type === 'error' || e?.code === 1006); };   // true when the line dropped without a goodbye
  ws.addEventListener('message', (e) => { if (over) return; if (typeof e.data !== 'string' || e.data.length > BIG) { ws.close(1009, 'Too big'); return gone(); } on.message(ws, e.data); });
  ws.addEventListener('close', (e) => { try { ws.close(); } catch { /* already closed */ } gone(e); }); ws.addEventListener('error', gone); on.open?.(ws);
  return new Response(null, { status: 101, webSocket: client });
}

export class Campus extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.rooms = new Map(); this.stats = new Stats(ctx.storage); this.admin = new Admin(this.stats, env.ADMIN_KEY); this.chat = new Chat(this.stats); this.tree = new Tree(ctx.storage); this.beat = 0; this.next = 0; }
  fetch(req) {
    const url = new URL(req.url), at = url.pathname; if (at.startsWith('/admin')) return this.admin.fetch(req, url); if (at === '/campus') return accept(this.chat); if (at === '/tree') return accept(this.tree);
    let room = null, code = '', late = 0; const self = this;
    return accept({
      open(ws) { late = setTimeout(() => { if (!room) ws.close(1008, 'No hello'); }, LATE); },
      message(ws, raw) {
        try {
          const d = JSON.parse(raw); if (room) { if (d && typeof d === 'object' && !Array.isArray(d)) room.act(ws, d); return; }
          clearTimeout(late); code = String(d.room).toUpperCase(); if (!/^[A-Z0-9]{4,12}$/.test(code)) return ws.close(1008, 'Room code');
          if (d.resume) { const back = self.rooms.get(code); if (typeof d.resume !== 'string' || !back?.resume(ws, d.resume)) { ws.send('{"t":"expired"}'); return ws.close(1000, 'Expired'); } room = back; self.wake(); return; }
          let r = self.rooms.get(code); if (!r) self.rooms.set(code, r = new Room()); if (!r.add(ws, d, code)) return ws.close(1013, 'Room full'); room = r; self.wake();
        } catch (e) { if (!(e instanceof SyntaxError || e instanceof TypeError)) console.error(e.stack || e); drop(ws); ws.close(1008, 'Bad message'); }
      },
      close: (ws, lost) => drop(ws, lost),
    });
    function drop(ws, lost) {
      clearTimeout(late); const r = room; room = null; if (!r || !r.p.has(ws)) return; const end = () => { r.remove(ws); if (!r.p.size && self.rooms.get(code) === r) self.rooms.delete(code); };
      if (!lost) return end(); r.away.set(ws, []); setTimeout(() => { if (r.p.has(ws)) end(); }, 20000);   // hold the seat for a while
    }
  }
  /** Runs only while somebody is in a room, so an empty campus costs nothing. */
  wake() {
    if (this.beat) return;
    const run = () => {
      this.beat = 0; if (!this.rooms.size) return; const now = Date.now(); let duels = false;
      for (const r of [...this.rooms.values()]) try { if (r.duels.size) { duels = !ARCADE; r.duelFrames(now); } } catch (e) { console.error(e.stack || e); }
      if (now >= this.next) { this.next = now + 80; for (const r of [...this.rooms.values()]) try { r.tick(now); r.positions(); } catch (e) { console.error(e.stack || e); } }
      this.beat = setTimeout(run, duels ? 10 : Math.max(5, this.next - Date.now()));
    };
    this.beat = setTimeout(run, 20);
  }
}

const HUBS = { '/hoops': ['basketball', Hoops, 'court'], '/cricket': ['cricket', Cricket, 'pitch'], '/rackets': ['rackets', Rackets, 'court'] };
const MOST = 200, SMALL = 4096, RATE = 150, BURST = 300, STRIKES = 600;
export class Courts extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.records = new Records(ctx.storage); this.hubs = {}; this.ids = 0; this.sweeper = 0; }
  /** The matches of one game, started with the first player and dropped again when the last room has closed. */
  hub(at) {
    if (this.hubs[at]) return this.hubs[at]; const [game, Hub] = HUBS[at], socks = new Map();
    const hub = new Hub({
      send: (id, d) => { const s = socks.get(id); if (s) try { s.send(JSON.stringify(d)); } catch { /* it is closing */ } }, drop: (id) => { try { socks.get(id)?.close(1000, 'Left the ' + HUBS[at][2]); } catch { /* already closed */ } },
      record: (rec) => { try { this.records.add(game, rec); } catch (e) { console.error('record', e.message); } }, log: (m) => console.log(game, String(m).slice(0, 500)),
    });
    hub.run(); this.hubs[at] = { hub, socks }; this.sweeper ||= setInterval(() => this.sweep(), 5000); return this.hubs[at];
  }
  sweep() { for (const at in this.hubs) { const { hub, socks } = this.hubs[at]; if (hub.perf.all.length > 5000) hub.perf.all = []; if (!socks.size && !hub.rooms.size) { hub.stop = true; delete this.hubs[at]; } } if (!Object.keys(this.hubs).length) { clearInterval(this.sweeper); this.sweeper = 0; } }
  fetch(req) {
    const url = new URL(req.url), at = url.pathname, rec = at.match(RECORDS);
    if (rec) return Response.json(this.records.top(HUBS['/' + rec[1]][0], url.searchParams.get('window') || 'all'), { headers: { 'Cache-Control': 'no-store' } });
    const id = ++this.ids; let tokens = BURST, last = Date.now(), strikes = 0, h = null;
    return accept({
      open: (ws) => { const g = this.hub(at); if (g.socks.size >= MOST) { ws.send(JSON.stringify({ t: 'error', code: 'full', text: `Every ${HUBS[at][2]} is busy. Try again soon.` })); return ws.close(1013, 'full'); } h = g; h.socks.set(id, ws); h.hub.open(id); },
      message(ws, raw) {
        if (!h) return; const now = Date.now(); tokens = Math.min(BURST, tokens + (now - last) * RATE / 1000); last = now; let d = null;
        if (tokens >= 1 && raw.length <= SMALL) { tokens--; try { d = JSON.parse(raw); } catch { /* counted below */ } } if (!d || typeof d !== 'object' || Array.isArray(d)) { if (++strikes > STRIKES) ws.close(1008, 'Too many bad messages'); return; }
        h.hub.message(id, d, raw.length);
      },
      close: () => { if (!h) return; h.socks.delete(id); h.hub.closed(id); h = null; },
    });
  }
}
