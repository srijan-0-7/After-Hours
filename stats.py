"""Who is playing and for how long, and the private page at /admin that shows it. Nothing in the game links to that page.

Kept in stats.sqlite3 (NITA_STATS_DB moves it): a random number made by the browser, the name and branch the player chose, and times. No addresses, no messages.
python -B stats.py            choose the admin password (only a hash of it is stored, in admin.json)
"""
import asyncio, hashlib, hmac, json, os, re, secrets, sqlite3, time
from pathlib import Path
from websockets.exceptions import ConnectionClosed

HOME = Path(os.environ.get('NITA_HOME') or Path(__file__).parent)
LOCK = Path(os.environ.get('NITA_ADMIN_FILE') or HOME / 'admin.json')
GAMES = {'title', 'away', 'campus', 'hoops', 'cricket', 'legend', 'tt', 'bad', 'pens', 'gym', 'survival', 'creative', 'duel', 'arcade'}
REST = {'title', 'away'}
DAY, IST, NEW_VISIT, FRESH, SHORT = 86400, 19800, 1800, 30, 10
TRIES, SPAN, WEEK = 8, 600, 7 * 86400
day_of = lambda t: int((t + IST) // DAY)


class Stats:
    def __init__(self, path=None):
        self.db = sqlite3.connect(path or os.environ.get('NITA_STATS_DB', str(HOME / 'stats.sqlite3')), timeout=1)
        self.db.row_factory = sqlite3.Row
        self.db.executescript("""PRAGMA journal_mode=WAL; PRAGMA synchronous=NORMAL;
        CREATE TABLE IF NOT EXISTS people(id TEXT PRIMARY KEY,name TEXT,branch TEXT,first INTEGER,last INTEGER,secs INTEGER DEFAULT 0,visits INTEGER DEFAULT 0) WITHOUT ROWID;
        CREATE TABLE IF NOT EXISTS played(day INTEGER,id TEXT,secs INTEGER,PRIMARY KEY(day,id)) WITHOUT ROWID;
        CREATE TABLE IF NOT EXISTS games(day INTEGER,game TEXT,secs INTEGER,PRIMARY KEY(day,game)) WITHOUT ROWID;
        CREATE TABLE IF NOT EXISTS peaks(day INTEGER PRIMARY KEY,n INTEGER);
        CREATE TABLE IF NOT EXISTS bots(day INTEGER,name TEXT,games INTEGER,last INTEGER,PRIMARY KEY(day,name)) WITHOUT ROWID;""")
        self.live, self.sums, self.sums_at = {}, None, 0

    def here(self, ws, name, d, now=None):
        """One report from a browser: s seconds of one game. More time than has really passed is never counted."""
        now = time.time() if now is None else now
        i, at, s = d.get('id'), d.get('at'), d.get('s')
        if not isinstance(i, str) or not re.fullmatch('[0-9a-f]{24}', i) or not isinstance(at, str) or at not in GAMES:
            return
        p, first = self.live.get(ws), ws not in self.live
        if first:
            p = self.live[ws] = dict(id=i, came=now, last=now, at=at, since=now, secs=0, wrote=0)
        elif p['id'] != i:
            return
        s = max(0, min(s, int(now - p['last']) + 5, 300)) if not first and at not in REST and type(s) is int else 0
        if s:
            p['last'] = now
        # vs: the student of the campus (a bot, site/look/roster.js) this browser is playing against. Bots are counted by themselves and never as players.
        vs = d.get('vs') if at not in REST and isinstance(d.get('vs'), str) and len(d['vs']) <= 16 and re.fullmatch('[A-Z][a-z]+ [A-Z][a-z]+', d['vs']) else ''
        match = bool(vs) and (vs != p.get('vs') or at != p['at']) and now - p.get('met', 0) > 5
        p['vs'] = vs
        if match:
            p['met'] = now
        if p['at'] != at:
            p.update(at=at, since=now)
        p.update(name='' if re.fullmatch('Guest [0-9a-f]{4}', name) else name, branch=re.sub('[^A-Za-z]', '', str(d.get('branch') or ''))[:10], secs=p['secs'] + s)
        if not first and not s and not match and now - p['wrote'] < 20:
            return
        p['wrote'], day, t = now, day_of(now), int(now)
        with self.db:
            old = self.db.execute('SELECT last FROM people WHERE id=?', (i,)).fetchone()
            visit = int(first and (not old or now - old[0] > NEW_VISIT))
            self.db.execute("""INSERT INTO people VALUES(?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=CASE WHEN excluded.name='' THEN name ELSE excluded.name END,
                branch=CASE WHEN excluded.branch='' THEN branch ELSE excluded.branch END,last=excluded.last,secs=secs+excluded.secs,visits=visits+excluded.visits""", (i, p['name'], p['branch'], t, t, s, visit))
            self.db.execute('INSERT INTO played VALUES(?,?,?) ON CONFLICT(day,id) DO UPDATE SET secs=secs+excluded.secs', (day, i, s))
            if s:
                self.db.execute('INSERT INTO games VALUES(?,?,?) ON CONFLICT(day,game) DO UPDATE SET secs=secs+excluded.secs', (day, at, s))
            if match and self.db.execute('SELECT count(*) FROM bots WHERE day=?', (day,)).fetchone()[0] < 1000:
                self.db.execute('INSERT INTO bots VALUES(?,?,1,?) ON CONFLICT(day,name) DO UPDATE SET games=games+1,last=excluded.last', (day, vs, t))
            if first:
                self.db.execute('INSERT INTO peaks VALUES(?,?) ON CONFLICT(day) DO UPDATE SET n=max(n,excluded.n)', (day, len({q['id'] for q in self.live.values()})))

    def gone(self, ws):
        p = self.live.pop(ws, None)
        if p:
            with self.db:
                self.db.execute('UPDATE people SET last=? WHERE id=?', (int(time.time()), p['id']))

    def report(self):
        now, q = time.time(), lambda s, *a: [dict(r) for r in self.db.execute(s, a)]
        if not self.sums or now - self.sums_at > FRESH:
            month, self.sums_at = day_of(now) - 30, now
            self.sums = dict(total=q('SELECT count(*) AS seen,coalesce(sum(secs>0),0) AS players,coalesce(sum(secs),0) AS secs,min(first)*1000 AS since FROM people')[0],
                days=q("""SELECT p.day*86400000 AS day,count(*) AS seen,sum(p.secs>0) AS players,sum(p.secs) AS secs,coalesce((SELECT n FROM peaks k WHERE k.day=p.day),0) AS peak
                    FROM played p WHERE p.day>? GROUP BY p.day ORDER BY p.day DESC""", month),
                games=q('SELECT game,sum(secs) AS secs FROM games WHERE day>? GROUP BY game ORDER BY secs DESC', month),
                people=q('SELECT name,branch,first*1000 AS first,last*1000 AS last,secs,visits FROM people WHERE secs>0 ORDER BY secs DESC LIMIT 300'),
                bots=q('SELECT name,sum(games) AS games,sum(CASE WHEN day=? THEN games ELSE 0 END) AS today,max(last)*1000 AS last FROM bots GROUP BY name ORDER BY games DESC LIMIT 1000', day_of(now)))
        seen = {}
        for p in self.live.values():
            if p['id'] not in seen or seen[p['id']]['at'] == 'away':
                seen[p['id']] = p
        return dict(now=int(now * 1000), live=[dict(name=p['name'], branch=p['branch'], at=p['at'], vs=p.get('vs', ''), came=int(p['came'] * 1000), secs=p['secs']) for p in sorted(seen.values(), key=lambda p: p['came'])], **self.sums)


store = None
def get():
    global store
    if store is None:
        store = Stats()
    return store


def quietly(name, *a):
    """The game goes on when the numbers cannot be written."""
    try:
        getattr(get(), name)(*a)
    except sqlite3.Error as e:
        print('stats:', e, flush=True)


# ---------- the password ----------
def scrypt(word, salt):
    return hashlib.scrypt(word.encode(), salt=salt, n=2 ** 14, r=8, p=1)


def lock():
    try:
        d = json.loads(LOCK.read_text())
        return bytes.fromhex(d['salt']), bytes.fromhex(d['hash'])
    except (OSError, ValueError, KeyError, TypeError):
        return None


def ticket(have, till):
    return f"{till}.{hmac.new(have[1], b'nita-admin %d' % till, 'sha256').hexdigest()}"


def valid(have, t):
    m = re.fullmatch(r'(\d{10})\.[0-9a-f]{64}', t) if isinstance(t, str) else None
    return bool(m) and int(m[1]) > time.time() and hmac.compare_digest(t, ticket(have, int(m[1])))


tries = {}
async def session(ws):
    """The admin page's connection: password or ticket first, then fresh numbers every five seconds."""
    async def bad(text):
        await ws.send(json.dumps(dict(error=text)))
    try:
        d = json.loads(await asyncio.wait_for(ws.recv(), 8))
        have = lock()
        if not have:
            return await bad('No admin password has been set on the server yet.')
        if not isinstance(d, dict):
            return
        if not valid(have, d.get('ticket')):
            word, who, now = d.get('key'), ws.request.headers.get('CF-Connecting-IP') or 'here', time.time()
            if not isinstance(word, str):
                return await bad('')
            for k in [k for k, v in tries.items() if now - v[1] > SPAN]:
                del tries[k]
            t = tries.setdefault(who, [0, now])
            if t[0] >= TRIES:
                return await bad('Too many wrong passwords. Try again in ten minutes.')
            t[0] += 1                                        # counted before the check, so tries sent together cannot slip through
            if not hmac.compare_digest(await asyncio.to_thread(scrypt, word[:200], have[0]), have[1]):
                return await bad('That password is not right.')
            tries.pop(who, None)
            await ws.send(json.dumps(dict(ticket=ticket(have, int(now) + WEEK))))
        while lock() == have:                                # a new password signs everybody out
            await ws.send(json.dumps(get().report(), ensure_ascii=False))
            await asyncio.sleep(5)
    except (ConnectionClosed, ValueError, TimeoutError, RecursionError):
        pass


def page():
    n = secrets.token_hex(12)
    return PAGE.replace('NONCE', n).encode(), {'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
        'Content-Security-Policy': f"default-src 'none'; style-src 'nonce-{n}'; script-src 'nonce-{n}'; font-src 'self'; connect-src 'self'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'"}


PAGE = r'''<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>NITA After Hours: players</title>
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
 $('when').textContent=D.total.since?'Counting since '+both(D.total.since)+'. Totals update every half minute.':'Counting starts with the first visitor.';
 $('top').replaceChildren(...[['Here now',on.length],['Played today',t.players],['Time played today',time(t.secs)],['Most at once today',Math.max(t.peak,D.live.length)],['Players in total',D.total.players],['Time played in total',time(D.total.secs)]].map(([a,b])=>{const d=document.createElement('div'),x=document.createElement('dt'),y=document.createElement('dd');x.textContent=a;y.textContent=b;d.append(x,y);return d}));
 rows('live',D.live.map(p=>[p.name||NO,p.branch,(GAME[p.at]||p.at)+(p.vs?' with '+p.vs+' (bot)':''),time(p.secs),hour(p.came)]),'Nobody is here right now.',[3,4]);rows('days',D.days.map(d=>[day(d.day),d.seen,d.players,time(d.secs),d.peak]),'Nothing yet.',[1,2,3,4]);rows('games',D.games.map(g=>[GAME[g.game]||g.game,time(g.secs)]),'Nothing yet.',[1]);people();bots()}
let ws=null,word='';const kept=()=>sessionStorage.getItem('ticket')||'';
function gate(text){$('all').hidden=true;$('gate').hidden=false;$('bad').textContent=text||'';$('key').focus()}
function load(){clearTimeout(timer);if(document.hidden||ws)return;if(!word&&!kept())return gate();const s=ws=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/admin/live');let refused=false;
 s.onopen=()=>{s.send(JSON.stringify(word?{key:word}:{ticket:kept()}));word=''};
 s.onmessage=e=>{const d=JSON.parse(e.data);if('error' in d){refused=true;sessionStorage.removeItem('ticket');return gate(d.error)}if(d.ticket){sessionStorage.setItem('ticket',d.ticket);$('key').value='';return}D=d;$('gate').hidden=true;$('all').hidden=false;draw()};
 s.onclose=()=>{ws=null;word='';if(refused||document.hidden)return;if($('all').hidden)$('bad').textContent='The server did not answer. Try again.';else $('when').textContent='The server did not answer. Trying again.';if(kept())timer=setTimeout(load,4000)}}
$('gate').onsubmit=e=>{e.preventDefault();word=$('key').value;ws?.close();ws=null;load()};
$('out').onclick=()=>{sessionStorage.removeItem('ticket');location.reload()};$('find').oninput=()=>D&&people();$('findbot').oninput=()=>D&&bots();document.addEventListener('visibilitychange',()=>document.hidden?ws?.close():load());load();
</script></body></html>'''

if __name__ == '__main__':
    import getpass
    print('Choose the admin password for the private player page. Nothing shows while you type.')
    while True:
        a = getpass.getpass('Password (10 characters or more): ')
        if len(a) < SHORT:
            print('Too short.')
        elif a != getpass.getpass('The same again: '):
            print('Those were different.')
        else:
            break
    salt = secrets.token_bytes(16)
    new = LOCK.with_suffix('.new')
    new.write_text(json.dumps(dict(salt=salt.hex(), hash=scrypt(a, salt).hex())))
    os.replace(new, LOCK)
    print('Saved. Open your link with /admin at the end.')
