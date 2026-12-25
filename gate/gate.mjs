// The public port. Game sockets (/cricket, /hoops, /rackets) are handled here and go to the match processes; every other connection is passed to Python untouched.
// Started by game_gate.py. Settings: GATE_HOST, GATE_PORT, GATE_BACK (Python's own port). Writes JSON lines to stdout: ready, record, log. Ends with its stdin.
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';

const HOST = process.env.GATE_HOST || '127.0.0.1', PORT = +process.env.GATE_PORT, BACK = +process.env.GATE_BACK;
const MAX_MESSAGE = 4096, RATE = 150, BURST = 300, STRIKES = 600, SLOW = 256 * 1024, STUCK = 4 * 1024 * 1024, RESPAWNS = 5, HEAD = 16384;
const CHARS = 'BCDFGHJKMNPQRSTVWXYZ23456789', FILL = 25;             // CODE_CHARS in site/cricket/net/protocol.js; rooms on one process before the next is used
const WORKERS = Math.max(1, Math.min(8, +(process.env.CRICKET_WORKERS || Math.min(4, Math.max(1, Math.floor(os.cpus().length / 3))))));
const say = (o) => process.stdout.write(JSON.stringify(o) + '\n'), log = (m) => say({ t: 'log', m: String(m).slice(0, 500) });

/** One match process and the players on it. Lines: see hoops_host.py. */
class Host {
  constructor(game, place, script, env = {}, most = 140, other = '') { Object.assign(this, { game, place, env, most, proc: null, out: '', clients: new Map(), rooms: 0, starts: [], script: other || fileURLToPath(new URL(script, import.meta.url)) }); }
  ensure() {
    if (this.proc) return true; const now = Date.now(); this.starts = this.starts.filter((t) => now - t < 30000); if (this.starts.length >= RESPAWNS) return false; this.starts.push(now);
    const p = this.proc = spawn(process.execPath, [this.script], { env: { ...process.env, ...this.env }, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true }); let rest = '';
    p.stdout.setEncoding('utf8'); p.stdout.on('data', (s) => { const L = (rest + s).split('\n'); rest = L.pop(); for (const l of L) try { this.line(l); } catch (e) { log(`${this.game}: bad line ${e.message}`); } });
    p.stderr.setEncoding('utf8'); p.stderr.on('data', (s) => log(`${this.game}: ${s.trim()}`)); p.stdin.on('error', () => {});
    const gone = () => { if (this.proc !== p) return; this.proc = null; this.out = ''; this.rooms = 0; for (const [id, c] of [...this.clients]) { this.clients.delete(id); c.on = null; refuse(c.ws, 'host-lost', `The ${this.game} server restarted. Join again to keep playing.`, 1012); } }; p.on('exit', gone); p.on('error', gone); return true;
  }
  line(l) {
    if (l.startsWith('{"t":"send","c":')) { const i = l.indexOf(',"d":', 16), id = l.slice(16, i); if (i > 0 && i < 40 && /^\d+$/.test(id)) { const c = this.clients.get(+id); if (c) deliver(c.ws, l.slice(i + 5, -1)); return; } }
    const d = JSON.parse(l);
    if (d.t === 'send') { const s = JSON.stringify(d.d); for (const id of [].concat(d.c)) { const c = this.clients.get(id); if (c) deliver(c.ws, s); } } else if (d.t === 'drop') this.clients.get(d.c)?.ws.close(1000, 'Left the ' + this.place);
    else if (d.t === 'record') say({ t: 'record', game: this.game, rec: d.rec }); else if (d.t === 'log') log(`${this.game}: ${d.m}`);
  }
  write(s) { const p = this.proc; if (!p) return; if (p.stdin.writableLength > STUCK) { log(`${this.game}: process stopped reading, restarting it`); return p.kill(); } if (!this.out) { this.out = ''; setImmediate(() => { const o = this.out; this.out = ''; if (this.proc === p) p.stdin.write(o); }); } this.out += s + '\n'; }
  enter(c) {
    if (this.clients.size >= this.most) return refuse(c.ws, 'full', `Every ${this.place} is busy. Try again soon.`, 1013); if (!this.ensure()) return refuse(c.ws, 'host-down', `The ${this.game} server keeps stopping. Try again in a minute.`, 1011);
    c.on = this; this.clients.set(c.id, c); this.write(`{"t":"open","c":${c.id}}`); return true;
  }
  leave(c) { if (c.on !== this) return; c.on = null; if (c.made) { c.made = false; this.rooms = Math.max(0, this.rooms - 1); } if (this.clients.delete(c.id)) this.write(`{"t":"close","c":${c.id}}`); }
}
const deliver = (ws, s) => { if (ws.readyState !== 1) return; if (ws.bufferedAmount > SLOW) return ws.terminate(); ws.send(s); };
const refuse = (ws, code, text, close) => { deliver(ws, JSON.stringify({ t: 'error', code, text })); ws.close(close, code); return false; };

const hoops = new Host('basketball', 'court', '../basketball_server/host.mjs', {}, 140, process.env.HOOPS_HOST), pitches = Array.from({ length: WORKERS }, (_, n) => new Host('cricket', 'pitch', '../cricket_server/host.mjs', { CRICKET_WORKER: `${n}/${WORKERS}` }, 140, process.env.CRICKET_HOST)), courts = Array.from({ length: WORKERS }, (_, n) => new Host('rackets', 'court', '../rackets_server/host.mjs', { RACKETS_WORKER: `${n}/${WORKERS}` }, 140, process.env.RACKETS_HOST));
const POOLS = { '/cricket': pitches, '/rackets': courts };
/** The process of a pool for a message: a code names its process by its first letter, a new room goes where there is space. */
function pick(pool, d, on) {
  if ((d.t === 'join' || d.t === 'resume') && typeof d.code === 'string') { const k = CHARS.indexOf(d.code.trim().toUpperCase()[0] || ' '); if (k >= 0) return pool[k % WORKERS]; }
  if (d.t === 'create') return pool.find((h) => h.rooms < FILL) || pool.reduce((a, b) => (b.rooms < a.rooms ? b : a)); return on || pool[0];
}

let ids = 0; const wss = new WebSocketServer({ noServer: true, maxPayload: 65536, perMessageDeflate: false });
function session(ws, game) {
  const c = { id: ++ids, ws, on: null, made: false }; let tokens = BURST, last = performance.now(), strikes = 0; ws.alive = true; ws.on('pong', () => { ws.alive = true; }); ws.on('error', () => {}); ws.on('close', () => c.on?.leave(c)); if (game === '/hoops' && !hoops.enter(c)) return;
  ws.on('message', (raw, binary) => {
    if (ws.readyState !== 1) return; const now = performance.now(); tokens = Math.min(BURST, tokens + (now - last) * RATE / 1000); last = now; let d = null;
    if (tokens >= 1 && !binary && raw.length <= MAX_MESSAGE) { tokens--; try { d = JSON.parse(raw); } catch { /* counted below */ } } if (!d || typeof d !== 'object' || Array.isArray(d)) { if (++strikes > STRIKES) ws.close(1008, 'Too many bad messages'); return; }
    if (POOLS[game]) { const to = pick(POOLS[game], d, c.on); if (to !== c.on) { c.on?.leave(c); if (!to.enter(c)) return; } if (d.t === 'create' && !c.made) { c.made = true; to.rooms++; } else if (d.t === 'leave' && c.made) { c.made = false; to.rooms = Math.max(0, to.rooms - 1); } }
    c.on?.write(`{"t":"msg","c":${c.id},"d":${JSON.stringify(d)}}`);                       // written again, so nothing a client sends can end the line or name another player
  });
}
setInterval(() => { for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); } }, 15000).unref();

const games = http.createServer((q, r) => { r.writeHead(426, { Connection: 'close' }); r.end(); });
games.on('upgrade', (q, socket, head) => {
  let from = ''; try { from = new URL(q.headers.origin).host; } catch { /* refused below */ } if (!from || from !== q.headers.host) return socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\nContent-Length: 0\r\n\r\n');
  wss.handleUpgrade(q, socket, head, (ws) => session(ws, q.url.split('?')[0]));
});

/** The first line decides where a connection goes. */
const front = net.createServer({ noDelay: true, pauseOnConnect: false }, (s) => {
  let got = []; const wait = setTimeout(() => s.destroy(), 15000), fail = () => s.destroy(); s.on('error', fail); s.on('close', () => clearTimeout(wait));
  const see = (b) => {
    got.push(b); const all = got.length > 1 ? Buffer.concat(got) : b, end = all.indexOf(10); if (end < 0) { if (all.length > HEAD) s.destroy(); return; }
    const game = /^GET \/(cricket|hoops|rackets)(\?\S*)? HTTP/.test(all.toString('latin1', 0, end)); let send = all, bare = false;
    if (!game) {                                                       // cloudflared sometimes marks a plain GET as chunked. Python refuses those, so the mark and the empty body are taken off here
      const stop = all.indexOf('\r\n\r\n'); if (stop < 0) { if (all.length > HEAD) s.destroy(); return; } const head = all.toString('latin1', 0, stop);
      if (/^GET /.test(head) && /\r\ntransfer-encoding:/i.test(head)) { bare = true; send = Buffer.from(head.replace(/\r\ntransfer-encoding:[^\r]*/gi, '') + '\r\n\r\n', 'latin1'); }
    }
    clearTimeout(wait); s.off('data', see); s.pause(); got = null;
    if (game) { s.off('error', fail); s.unshift(all); games.emit('connection', s); return s.resume(); }
    const open = (left) => { if (s.destroyed) return; const b2 = net.connect({ host: '127.0.0.1', port: BACK, noDelay: true }), early = (e) => { if (e.code === 'ECONNREFUSED' && left) setTimeout(open, 20 + Math.random() * 80, left - 1); else fail(); };
      b2.once('error', early); b2.once('connect', () => { b2.off('error', early); b2.on('error', fail); b2.on('close', () => { if (bare) { s.end(); setTimeout(fail, 1500).unref(); } else if (s.destroySoon) s.destroySoon(); else s.end(); }); s.on('close', () => b2.destroy()); b2.write(send); if (bare) s.resume(); else s.pipe(b2); b2.pipe(s); }); }; open(100);
  }; s.on('data', see);
});
front.on('error', (e) => { log('gate: ' + e.message); process.exit(3); }); front.listen(PORT, HOST, () => say({ t: 'ready', port: PORT }));
process.on('uncaughtException', (e) => log('gate: ' + (e.stack || e)));
process.stdout.on('error', () => process.exit(0)); process.stdin.resume(); process.stdin.on('end', () => process.exit(0)); process.stdin.on('error', () => process.exit(0));
