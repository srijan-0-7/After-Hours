// Authoritative process of table tennis and badminton. Normal use: newline-delimited JSON on stdin/stdout, driven by rackets_host.py.
// Development: `node host.mjs --ws 8099` listens for WebSockets itself (needs the `ws` package).
import { createInterface } from 'node:readline';
import { Hub } from './hub.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const cfg = { reserve: +(process.env.HOOPS_RESERVE || 45), idle: +(process.env.HOOPS_IDLE || 900) * 1000 };
const wsPort = +arg('--ws', 0);
let hub;

if (wsPort) {
  const { WebSocketServer } = await import('ws'); const socks = new Map(); let n = 0;
  hub = new Hub({ send: (id, d) => { const s = socks.get(id); if (s && s.readyState === 1) s.send(JSON.stringify(d)); }, drop: (id) => { const s = socks.get(id); if (s) s.close(1000); }, record: (r) => console.log('record', JSON.stringify(r)), log: (m) => console.log(m) }, cfg);
  new WebSocketServer({ port: wsPort, host: '127.0.0.1', maxPayload: 4096, perMessageDeflate: false }).on('connection', (s) => {
    const id = ++n; socks.set(id, s); hub.open(id); s.on('error', () => {});
    s.on('message', (raw) => { let d; try { d = JSON.parse(raw); } catch { d = null; } hub.message(id, d, raw.length); }); s.on('close', () => { socks.delete(id); hub.closed(id); });
  }).on('listening', () => console.log('listening ' + wsPort));
} else {
  let out = ''; const flush = () => { const o = out; out = ''; process.stdout.write(o); }, put = (o) => { if (!out) setImmediate(flush); out += JSON.stringify(o) + '\n'; };   // everything said in one turn goes out in one write
  hub = new Hub({ send: (c, d) => put({ t: 'send', c, d }), drop: (c) => put({ t: 'drop', c }), record: (rec) => put({ t: 'record', rec }), log: (m) => put({ t: 'log', m: String(m).slice(0, 2000) }) }, cfg);
  createInterface({ input: process.stdin, crlfDelay: Infinity }).on('line', (line) => {
    let o; try { o = JSON.parse(line); } catch { return; } if (!o || typeof o !== 'object') return;
    if (o.t === 'open') hub.open(o.c); else if (o.t === 'msg') hub.message(o.c, o.d, line.length - 24); else if (o.t === 'close') hub.closed(o.c); else if (o.t === 'stats') put({ t: 'log', m: 'stats ' + JSON.stringify(hub.stats()) });
  }).on('close', () => process.exit(0));   // the relay is gone
  process.stdout.on('error', () => process.exit(0));
}
process.on('uncaughtException', (e) => { hub ? hub.log('uncaught: ' + (e.stack || e)) : console.error(e); });
hub.run();
