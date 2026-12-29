// Shows a "back soon" page on every address of the game. The dashboard at /admin keeps working, and nothing stored is touched.
import game from '../worker.js';
export { Campus, Courts } from '../worker.js';

const PIC = '/look/winter.jpg', HEAD = '/cricket/assets/fonts/silkscreen-latin-700-normal.woff2', BODY = '/basketball/assets/fonts/instrument-sans-latin-500-normal.woff2';
const OPEN = new Set([PIC, HEAD, BODY, '/look/icon-192.png', '/look/icon-512.png']);
const PAGE = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="theme-color" content="#150d08"><title>NITA After Hours: back soon</title><link rel="icon" href="/look/icon-192.png">
<style>
@font-face{font-family:Px;src:url(${HEAD}) format('woff2');font-weight:700;font-display:swap}
@font-face{font-family:Instrument;src:url(${BODY}) format('woff2');font-weight:500;font-display:swap}
*{box-sizing:border-box;margin:0}
body{min-height:100vh;min-height:100svh;display:flex;flex-direction:column;align-items:center;justify-content:space-between;gap:32px;padding:max(8vh,24px) 24px;text-align:center;
 color:#f6e9da;font:500 17px/1.5 Instrument,"Segoe UI",sans-serif;background:linear-gradient(#0b102355,#0b102300 35%,#090c16e6 82%),url(${PIC}) center/cover no-repeat #150d08}
small{display:block;font:700 13px/1 Px,monospace;letter-spacing:.2em;margin-bottom:20px;text-shadow:0 2px 0 #000c}
h1{font:700 clamp(50px,15vw,128px)/.88 Px,monospace;letter-spacing:-.04em;color:#e9e7e1;text-shadow:0 .035em 0 #a9a7a2,0 .07em 0 #55534f,0 .1em 0 #16110d,0 .14em .2em #000a}
h1 b{display:block;color:#c6f22c;text-shadow:0 .035em 0 #79bf17,0 .07em 0 #3a6510,0 .1em 0 #16110d,0 .14em .2em #000a}
h2{font:700 clamp(20px,5.4vw,28px)/1.2 Px,monospace;color:#cafa46;margin-bottom:12px;text-shadow:0 2px 0 #000c}
main{max-width:34em}
</style></head><body><header><small>NIT AGARTALA</small><h1>AFTER <b>HOURS</b></h1></header>
<main role="status"><h2>Campus is closed for maintenance</h2><p>We are working on the game and will be back soon. Keep this page open: the game starts by itself when the gates open again.</p></main>
<script>setInterval(async()=>{if(document.hidden)return;try{const r=await fetch('/',{method:'HEAD',cache:'no-store'});if(r.ok)location.reload()}catch{}},15000)</script></body></html>`;

export default {
  fetch(req, env, ctx) {
    const at = new URL(req.url).pathname;
    if (at === '/admin' || at.startsWith('/admin/')) return game.fetch(req, env, ctx);
    if (OPEN.has(at)) return env.ASSETS.fetch(req);
    const page = at === '/' || at.endsWith('.html') || req.headers.get('Accept')?.includes('text/html');
    return new Response(req.method === 'HEAD' ? null : page ? PAGE : 'Closed for maintenance', { status: 503,
      headers: { 'Content-Type': (page ? 'text/html' : 'text/plain') + '; charset=utf-8', 'Cache-Control': 'no-store', 'Retry-After': '600' } });
  },
};
