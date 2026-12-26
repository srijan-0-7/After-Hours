// The private page at /admin. Nothing in the game links to it. It opens with the password stored as the Worker secret ADMIN_KEY; without that secret it stays closed.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { hex } from './text.js';
const WEEK = 7 * 86400, TRIES = 8, SPAN = 10 * 60e3, SHORT = 10;
const same = (a, b) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());
const sign = (key, till) => createHmac('sha256', key).update('nita-admin ' + till).digest('hex');
const json = (d, status = 200, h = {}) => Response.json(d, { status, headers: { 'Cache-Control': 'no-store', ...h } });
const cookie = (v, age) => ({ 'Set-Cookie': `nita_admin=${v}; Path=/admin; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict` });
export class Admin {
  constructor(stats, key) { this.stats = stats; this.key = typeof key === 'string' && key.length >= SHORT ? key : ''; this.tries = new Map(); }
  known(req) { const m = /(?:^|;\s*)nita_admin=(\d{10})\.([0-9a-f]{64})(?:;|$)/.exec(req.headers.get('Cookie') || ''); return !!m && +m[1] > Date.now() / 1000 && same(m[2], sign(this.key, m[1])); }
  async fetch(req, url) {
    const at = url.pathname; if (!this.key) return new Response(`The admin page is closed. Set a password of at least ${SHORT} characters with Put-On-Cloudflare.cmd.`, { status: 404 });
    if (at === '/admin' && req.method === 'GET') return page();
    if (at === '/admin/data' && req.method === 'GET') return this.known(req) ? json(this.stats.report()) : json({ error: 'Sign in first.' }, 401);
    if (req.method === 'POST' && req.headers.get('Origin') !== url.origin) return json({ error: 'Origin' }, 403);
    if (at === '/admin/out' && req.method === 'POST') return json({}, 200, cookie('', 0));
    if (at !== '/admin/in' || req.method !== 'POST') return json({ error: 'Missing' }, 404);
    const who = req.headers.get('CF-Connecting-IP') || '', now = Date.now(); for (const [k, v] of this.tries) if (now - v.at > SPAN) this.tries.delete(k);
    const t = this.tries.get(who) || { n: 0, at: now }; if (t.n >= TRIES) return json({ error: 'Too many wrong passwords. Try again in ten minutes.' }, 429);
    t.n++; this.tries.set(who, t); const said = (await req.text()).slice(0, 400);                     // counted before the check, so tries sent together cannot slip through
    if (!same(said, this.key)) return json({ error: 'That password is not right.' }, 401);
    this.tries.delete(who); const till = String(Math.floor(now / 1000) + WEEK); return json({}, 200, cookie(till + '.' + sign(this.key, till), WEEK));
  }
}
function page() {
  const n = hex(12); return new Response(HTML.replaceAll('NONCE', n), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'same-origin', 'X-Content-Type-Options': 'nosniff',
    'Content-Security-Policy': `default-src 'none'; style-src 'nonce-${n}'; script-src 'nonce-${n}'; font-src 'self'; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'` } });
}
const HTML = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>NITA After Hours: players</title>
<style nonce="NONCE">
@font-face{font-family:Instrument;src:url(/basketball/assets/fonts/instrument-sans-latin-400-normal.woff2) format('woff2');font-weight:400}@font-face{font-family:Instrument;src:url(/basketball/assets/fonts/instrument-sans-latin-600-normal.woff2) format('woff2');font-weight:600}
*{box-sizing:border-box}[hidden]{display:none!important}body{margin:0;background:#150d08;color:#f6e9da;font:400 15px/1.45 Instrument,"Segoe UI",sans-serif}main{max-width:1080px;margin:0 auto;padding:24px 18px 60px}
header{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}h1{font-size:22px;font-weight:600;margin:0}h2{font-size:17px;font-weight:600;margin:34px 0 10px}p{color:#cfb8a1;margin:4px 0}
button,input{font:600 15px Instrument,"Segoe UI",sans-serif;min-height:42px;padding:8px 14px;border-radius:4px;border:1px solid #5a4330;background:#2b1e14;color:#f6e9da}button{cursor:pointer}button:hover{border-color:#ffb566}button.go{background:#ffb566;color:#331a02;border-color:#ffb566}:focus-visible{outline:2px solid #ffd09a;outline-offset:2px}
#gate{max-width:340px;margin:16vh auto 0;display:grid;gap:12px}#gate label{display:grid;gap:6px;color:#cfb8a1}#bad{color:#ff9c86;min-height:22px}
dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:1px;background:#5a4330;border:1px solid #5a4330;border-radius:4px;overflow:hidden;margin:18px 0 0}dl div{background:#1f150e;padding:14px 16px}dt{color:#cfb8a1;font-size:14px}dd{margin:2px 0 0;font-size:26px;font-weight:600;font-variant-numeric:tabular-nums}
.wide{overflow-x:auto;border:1px solid #5a4330;border-radius:4px;background:#1f150e}table{border-collapse:collapse;width:100%}th,td{text-align:left;padding:9px 14px;white-space:nowrap}th{color:#cfb8a1;font-weight:400;font-size:14px}tbody tr{border-top:1px solid #3a2a1d}.n{text-align:right;font-variant-numeric:tabular-nums}td.none{color:#cfb8a1}.head{display:flex;justify-content:space-between;align-items:end;gap:12px;flex-wrap:wrap}.tall{max-height:460px;overflow:auto}.tall th{position:sticky;top:0;background:#1f150e}.head p{margin:-6px 0 10px}.head>div{flex:1 1 420px}.head input{width:220px;margin-bottom:10px;font-weight:400}
</style></head><body><main>
<form id="gate" hidden><h1>NITA After Hours</h1><label>Admin password<input id="key" type="password" autocomplete="current-password" required></label><button class="go">Open</button><p id="bad" role="alert"></p></form>
<div id="all" hidden><header><div><h1>Players</h1><p id="when"></p></div><button id="out">Sign out</button></header><dl id="top"></dl>
<h2>Playing now</h2><div class="wide"><table><thead><tr><th>Name<th>Branch<th>Doing<th class="n">Played this visit<th class="n">Here since</tr></thead><tbody id="live"></tbody></table></div>
<h2>Last 30 days</h2><div class="wide"><table><thead><tr><th>Day<th class="n">Opened the game<th class="n">Played<th class="n">Time played<th class="n">Most at once</tr></thead><tbody id="days"></tbody></table></div>
<h2>What they play, last 30 days</h2><div class="wide"><table><thead><tr><th>Game<th class="n">Time played</tr></thead><tbody id="games"></tbody></table></div>
<div class="head"><div><h2>Bots</h2><p id="botsum">Students played by the computer. They are not counted in any number above.</p></div><input id="findbot" type="search" placeholder="Find a bot, branch or place" aria-label="Find a bot, branch or place"></div><div class="wide tall"><table><thead><tr><th>Name<th>Branch<th>Around<th>Playing now<th class="n">Games today<th class="n">Games in total<th>Last game</tr></thead><tbody id="bots"></tbody></table></div>
<div class="head"><h2>Players by time</h2><input id="find" type="search" placeholder="Find a name or branch" aria-label="Find a name or branch"></div><div class="wide"><table><thead><tr><th>Name<th>Branch<th class="n">Time played<th class="n">Visits<th>First seen<th>Last seen</tr></thead><tbody id="people"></tbody></table></div></div>
</main><script nonce="NONCE" src="/look/roster.js"></script><script nonce="NONCE">
const $=i=>document.getElementById(i),GAME={title:'Title screen',away:'Away from the tab',campus:'Exploring campus',hoops:'Basketball',cricket:'Cricket',legend:'Cricket story',tt:'Table tennis',bad:'Badminton',pens:'Penalties',gym:'Gym',survival:'Survival',creative:'Creative',duel:'Dusk Duel',arcade:'Arcade'};
const Z={timeZone:'Asia/Kolkata'},day=t=>new Date(t).toLocaleDateString('en-IN',{...Z,weekday:'short',day:'numeric',month:'short'}),hour=t=>new Date(t).toLocaleTimeString('en-IN',{...Z,hour:'numeric',minute:'2-digit'}),both=t=>day(t)+', '+hour(t);
const time=s=>s<60?s+' s':s<3600?Math.floor(s/60)+' min':Math.floor(s/3600)+' h '+Math.floor(s%3600/60)+' min';
function rows(id,list,none,right){const b=$(id);b.replaceChildren(...list.map(r=>{const tr=document.createElement('tr');r.forEach((v,i)=>{const td=document.createElement('td');td.textContent=v;if(right.includes(i))td.className='n';tr.append(td)});return tr}));if(!list.length){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=8;td.className='none';td.textContent=none;tr.append(td);b.append(tr)}}
let D=null,timer=0;const NO='No name yet';
function people(){const q=$('find').value.trim().toLowerCase();rows('people',D.people.filter(p=>(p.name+' '+p.branch).toLowerCase().includes(q)).map(p=>[p.name||NO,p.branch,time(p.secs),p.visits,both(p.first),both(p.last)]),q?'Nobody matches.':'Nobody has played yet.',[2,3])}
let BOTS=[];fetch('/world.json').then(r=>r.json()).then(W=>{BOTS=NitaRoster(W).flatMap(h=>h.who.map(b=>[b.name,b.dept,h.near]));if(D)bots()}).catch(()=>{});
function bots(){const q=$('findbot').value.trim().toLowerCase(),G=new Map((D.bots||[]).map(b=>[b.name,b])),on=new Map(D.live.filter(p=>p.vs).map(p=>[p.vs,(GAME[p.at]||p.at)+' with '+(p.name||NO)])),list=BOTS.map(b=>[...b,on.get(b[0])||'',G.get(b[0])]).sort((a,b)=>!!b[3]-!!a[3]||(b[4]?.games||0)-(a[4]?.games||0)),sum=k=>list.reduce((n,b)=>n+(b[4]?.[k]||0),0);
 $('botsum').textContent=BOTS.length?BOTS.length+' students played by the computer. '+on.size+' in a game now, '+sum('today')+' played today, '+sum('games')+' in total. They are not counted in any number above.':'Loading the list…';
 rows('bots',list.filter(b=>(b[0]+' '+b[1]+' '+b[2]).toLowerCase().includes(q)).map(b=>[b[0],b[1],b[2],b[3],b[4]?.today||0,b[4]?.games||0,b[4]?(day(b[4].last)===day(D.now)?hour:day)(b[4].last):'']),'Nobody matches.',[4,5])}
function draw(){const t=D.days[0]&&day(D.days[0].day)===day(D.now)?D.days[0]:{seen:0,players:0,secs:0,peak:0},on=D.live.filter(p=>p.at!=='away');
 $('when').textContent=D.total.since?'Counting since '+both(D.total.since)+'. Totals update every minute.':'Counting starts with the first visitor.';
 $('top').replaceChildren(...[['Here now',on.length],['Played today',t.players],['Time played today',time(t.secs)],['Most at once today',Math.max(t.peak,D.live.length)],['Players in total',D.total.players],['Time played in total',time(D.total.secs)]].map(([a,b])=>{const d=document.createElement('div'),x=document.createElement('dt'),y=document.createElement('dd');x.textContent=a;y.textContent=b;d.append(x,y);return d}));
 rows('live',D.live.map(p=>[p.name||NO,p.branch,(GAME[p.at]||p.at)+(p.vs?' with '+p.vs+' (bot)':''),time(p.secs),hour(p.came)]),'Nobody is here right now.',[3,4]);rows('days',D.days.map(d=>[day(d.day),d.seen,d.players,time(d.secs),d.peak]),'Nothing yet.',[1,2,3,4]);rows('games',D.games.map(g=>[GAME[g.game]||g.game,time(g.secs)]),'Nothing yet.',[1]);people();bots()}
async function load(){clearTimeout(timer);if(document.hidden)return;try{const r=await fetch('/admin/data');if(r.status===401){$('all').hidden=true;$('gate').hidden=false;$('key').focus();return}if(!r.ok)throw 0;D=await r.json();$('gate').hidden=true;$('all').hidden=false;draw()}catch{$('when').textContent='The server did not answer. Trying again.'}timer=setTimeout(load,10000)}
$('gate').onsubmit=async e=>{e.preventDefault();$('bad').textContent='';const r=await fetch('/admin/in',{method:'POST',body:$('key').value}).catch(()=>null);if(r&&r.ok){$('key').value='';return load()}$('bad').textContent=r?(await r.json().catch(()=>({}))).error||'That did not work.':'The server did not answer.'};
$('out').onclick=async()=>{await fetch('/admin/out',{method:'POST'});location.reload()};$('find').oninput=()=>D&&people();$('findbot').oninput=()=>D&&bots();document.addEventListener('visibilitychange',load);load();
</script></body></html>`;
