"""NITA After Hours. Single-process, in-memory social rooms and live courts."""
import game_gate, tree, campus, hoops_host, hoops_records, cricket_host, cricket_records, rackets_host, rackets_records, stats, gzip, functools
import asyncio, base64, hashlib, json, math, secrets, sqlite3, time, re, os, mimetypes, sys
from pathlib import Path
from urllib.parse import urlsplit, parse_qs
from websockets.asyncio.server import serve,broadcast
from websockets.exceptions import ConnectionClosed
from websockets.http11 import Response
from websockets.datastructures import Headers
ROOT=Path(__file__).parent/'site'
rooms={}
clock=lambda: int(time.monotonic()*1000)
LIVE={'bad','tt'}
LIMIT={'pens':30}
WORLDS={'survival','creative'}
CABINETS={'duel'}
PLAY=LIVE|set(LIMIT)|WORLDS|CABINETS
def send(socks,t,**data):
    broadcast(list(socks),json.dumps(dict(t=t,**data),separators=(',',':')))
# basketball/, cricket/ and rackets/ are trees of modules, styles, fonts and pictures. Their tests and notes stay private.
HOOPS_FILE=re.compile(r'(?:basketball|cricket|rackets|look)/(?!(?:[a-z0-9_-]+/)*tests/)(?:[a-z0-9_-]+/)*[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*\.(js|css|woff2|webp|jpg|png|bin|webmanifest)')
MIME={'js':'application/javascript','css':'text/css; charset=utf-8','woff2':'font/woff2','webp':'image/webp','jpg':'image/jpeg','png':'image/png','bin':'application/octet-stream','webmanifest':'application/manifest+json'}
@functools.lru_cache(maxsize=600)
def asset_tagged(name,modified,compress):
    raw=asset_bytes(name,modified,compress)
    return raw,'"'+hashlib.sha256(raw).hexdigest()[:20]+'"'
def asset_bytes(name,modified,compress):
    raw=(ROOT/name).read_bytes()
    if name=='index.html':
        raw=raw.replace(b'<!--duel-->',b'<script src="duel.js"></script>')
    if name.startswith('tiles/'):return base64.b64decode(raw)
    return gzip.compress(raw,compresslevel=5) if compress else raw

def asset(ws,req):
    path=urlsplit(req.path).path
    if path in ('/live','/tree','/campus','/hoops','/cricket','/rackets','/admin/live'):
        if urlsplit(req.headers.get('Origin','')).netloc!=req.headers.get('Host'):return ws.respond(403,'Origin')
        return
    if path in ('/hoops/records','/cricket/records','/rackets/records'):
        records={'/hoops':hoops_records,'/cricket':cricket_records,'/rackets':rackets_records}[path[:-8]]
        window=(parse_qs(urlsplit(req.path).query).get('window') or ['all'])[0]
        if window not in records.WINDOWS:return ws.respond(400,'Unknown window')
        try:raw=records.body(window)
        except sqlite3.Error:return ws.respond(503,'Records unavailable')
        return Response(200,'OK',Headers({'Connection':'close','Content-Type':'application/json; charset=utf-8','Content-Length':str(len(raw)),'Cache-Control':'no-store'}),raw)
    if path=='/admin':
        raw,h=stats.page()
        return Response(200,'OK',Headers({'Connection':'close','Content-Length':str(len(raw)),**h}),raw)
    name=path[1:] or 'index.html'
    if name=='favicon.ico':return Response(204,'No Content',Headers({'Connection':'close'}),b'')
    if not re.fullmatch(r'index\.html|duel\.js|three\.js|world\.json|map\.jpg|tiles/t_[0-7]_[0-7]\.txt',name) and not HOOPS_FILE.fullmatch(name):return ws.respond(404,'Missing')
    file=ROOT/name
    if not file.is_file():return ws.respond(404,'Missing')
    code=name.startswith(('basketball/','cricket/','rackets/','look/')) and name.endswith(('.js','.css','.bin'))
    encoding=','.join(req.headers.get_all('Accept-Encoding')).lower()
    compress=(name in ('index.html','world.json','three.js','duel.js') or code) and 'gzip' in encoding and 'gzip;q=0' not in encoding
    raw,tag=asset_tagged(name,file.stat().st_mtime_ns,compress)
    mime=mimetypes.guess_type(name)[0] or 'application/octet-stream'
    if name.endswith('.js'):mime='application/javascript'
    if name.startswith(('basketball/','cricket/','rackets/','look/')):mime=MIME[name.rsplit('.',1)[1]]
    if name.startswith('tiles/'):mime='application/octet-stream'
    h=Headers({'Connection':'close','Content-Type':mime,'Content-Length':str(len(raw)),'ETag':tag,
        # Code and its pictures are checked on every visit and answered with 304 when unchanged, so nobody plays a mix of two versions. The map itself does not change.
        'Cache-Control':'public, max-age=86400' if name.startswith('tiles/') or name in ('world.json','map.jpg') or name.endswith('.woff2') else 'no-cache'})
    h['Vary']='Accept-Encoding'
    if compress:h['Content-Encoding']='gzip'
    if tag in [t.strip().removeprefix('W/') for t in ','.join(req.headers.get_all('If-None-Match')).split(',')]:
        for k in ('Content-Length','Content-Encoding','Content-Type'):
            if k in h:del h[k]
        return Response(304,'Not Modified',h,b'')
    return Response(200,'OK',h,raw)
def clean(d,k,n):return re.sub(r'[^a-zA-Z0-9 _-]','',str(d.get(k,'')))[:n].strip()
def wear(s):return s if isinstance(s,str) and re.fullmatch('[0-9a-z]{16}',s) else '021000030a50a007'   # the character code of site/look/wear.js
class Room:
    def __init__(self):
        self.duels={};self.waiting={};self.p={};self.matches={};self.worlds={};self.cups={};self.week=time.strftime('%G-W%V',time.gmtime());self.rank={};self.inv={};self.party={};self.last={}
        self.keys={};self.away={}   # seat keys, and players whose line dropped a moment ago with the edits they missed
    def emit(self,t,**data):send(self.p,t,**data)
    def roster(self):
        ms=list(self.matches.values())+[self.world_info(w) for w in self.worlds.values() if w['ids']]
        self.emit('roster',players=list(self.p.values()),matches=ms,rank=self.rank)
    def find(self,i):return next((w for w,p in self.p.items() if p['id']==i),None)
    def match(self,i):return next((m for m in self.matches.values() if i in m['ids']),None)
    def world_of(self,i):return next((w for w in self.worlds.values() if i in w['ids']),None)
    def world_info(self,w):return dict(id=w['id'],k=w['k'],ids=list(w['ids']),stage='Room world',world=True)
    def world_time(self,w,now=None):
        if now is None:now=clock()
        total=1000+max(0,(now-w['began'])//50)
        return total%24000,total//24000
    def leave_world(self,i,emit_roster=True):
        w=self.world_of(i)
        if not w:return
        w['ids'].remove(i)
        sock=self.find(i)
        name=self.p[sock]['name'] if sock in self.p else 'Player'
        socks=[s for s in (self.find(j) for j in w['ids']) if s]
        if socks:send(socks,'svSys',mid=w['id'],kind='leave',name=name,text=name+' left the world')
        if emit_roster:self.roster()
    def stop(self,m,msg,winners=()):
        self.duels.pop(m['id'],None)
        self.matches.pop(m['id'],None)
        for i in winners:
            w=self.find(i)
            if not w:continue
            p=self.p[w]
            for key in [p['dept'],p['hostel']]:
                self.rank[key]=self.rank.get(key,0)+1
            p['streak']+=1;p['wins']+=1
        if winners:
            for w,p in self.p.items():
                if p['id'] in m['ids'] and p['id'] not in winners:p['streak']=0
        self.emit('end',mid=m['id'],text=msg,winners=winners)
        key=m['cup']
        if key and key in self.cups:
            cup=self.cups[key]
            if not winners or m['stage']=='Final':
                self.cups.pop(key)
                if winners:self.emit('note',text='Cup champion · '+self.p[self.find(winners[0])]['name'])
                else:self.emit('note',text='Cup cancelled · player left')
            else:
                cup.append(winners[0])
                if len(cup)==2:
                    if all(self.find(j) and not self.match(j) for j in cup):
                        self.start(m['k'],cup,key,'Final')
                    else:
                        del self.cups[key]
                        self.emit('note',text='Cup ended · finalist unavailable')
                else:self.emit('note',text='One finalist through · waiting for the second court')
        self.roster()
    def cancel(self,i):
        self.waiting.pop(i,None)
        for key,v in list(self.inv.items()):
            if i in v['ids'] and v['k'] in PLAY:
                del self.inv[key]
                send([w for w,p in self.p.items() if p['id'] in v['ids'] and p['id']!=i],'withdraw',key=key)
    def busy(self,i):
        return self.match(i) or self.world_of(i)
    def start(self,k,ids,cup='',stage='',opts=None):
        if any(not self.find(i) or self.busy(i) for i in ids):return
        for i in ids:self.cancel(i)
        m=dict(id=secrets.token_hex(4),k=k,ids=ids,s=[0,0],n=0,turn=0,at=clock()+4000,x=0,prev=0,short=False,results={},began=clock(),ready=[],cup=cup,stage=stage)
        if k in CABINETS:
            self.duels[m['id']]=dict(held=[0,0],pressed=[0,0],frames=0,results={})
        self.matches[m['id']]=m
        if k in WORLDS:
            seed=int(m['id'],16)%999999999+1
            send([s for s in (self.find(j) for j in ids) if s],'svSync',mid=m['id'],k=k,seed=seed,wtime=1000,day=0,began=m['began'])
        self.roster()
    def rally(self,m):
        self.emit('rally',m=m,now=clock())
    def duel_frames(self,now):
        # Send the same ordered input pairs to both simulations. Keep button
        # taps that began and ended between frames, even on a slow connection.
        for mid,state in list(self.duels.items()):
            m=self.matches[mid]
            if len(m['ready'])<2 or now<m['at']:continue
            due=1+(now-m['at'])*30//1000-state['frames']
            if due<=0:continue
            count=min(4,due)
            state['frames']+=count
            send([self.find(j) for j in m['ids']],'duelFrame',mid=mid,
                 held=state['held'],pressed=state['pressed'],count=count)
            state['pressed']=[0,0]
    def tick(self):
        now=clock()
        week=time.strftime('%G-W%V',time.gmtime())
        if self.week!=week:self.rank.clear();self.week=week;self.roster()
        for key,v in list(self.inv.items()):
            if now>v['expiry']:self.inv.pop(key)
        for w in list(self.worlds.values()):
            if w['ids'] and now-w.get('syncAt',0)>=30000:
                w['syncAt']=now
                wt,dy=self.world_time(w,now)
                socks=[s for s in (self.find(j) for j in w['ids']) if s]
                if socks:send(socks,'svSync',mid=w['id'],k=w['k'],seed=w['seed'],wtime=wt,day=dy,began=w['began'])
        for m in list(self.matches.values()):
            if m['k'] in WORLDS:continue
            if self.away and any(self.find(i) in self.away for i in m['ids']):
                m['at']+=80;m['began']+=80;continue   # nobody loses a point while a player's line is coming back
            if len(m['ready'])<len(m['ids']):
                if now-m['began']>45000:self.stop(m,'Court loading timed out. Try again.')
                continue
            if m['k'] in CABINETS:
                if now-m['at']>210000:self.stop(m,'Time limit')
                continue
            if m['k'] not in LIVE:
                if now-m['at']>240000:self.stop(m,'Challenge expired')
                continue
            if now<=m['at']+(8000 if not m['n'] else 300):continue
            side=1-m['turn']%2;m['s'][side]+=1
            if m['s'][side]>=7:
                self.stop(m,'Final  '+ ' – '.join(map(str,m['s'])),m['ids'][side::2]);continue
            m.update(turn=side+(2 if len(m['ids'])==4 and sum(m['s'])%2 else 0),n=0,at=now+1400,x=0,prev=0,short=False)
            self.rally(m)
    def act(self,w,d):
        a=self.p[w];i=a['id'];t=d.get('t');now=clock()
        if not isinstance(t,str):return
        if t in ('duelInput','duelDone'):
            m=self.match(i)
            if not m or m['k']!='duel' or m['id']!=d.get('mid'):return
            state=self.duels[m['id']]
            idx=m['ids'].index(i)
            if t=='duelInput':
                mask=d.get('mask')
                if type(mask)==int and 0<=mask<128:
                    state['pressed'][idx]|=mask & ~state['held'][idx]
                    state['held'][idx]=mask
            elif state['frames']>=30 and d.get('winner') in (0,1,-1):
                state['results'].setdefault(i,d['winner'])
                if len(state['results'])==2:
                    if len(set(state['results'].values()))!=1:return self.stop(m,'Match out of sync')
                    winner=d['winner']
                    return self.stop(m,'Final',[] if winner==-1 else [m['ids'][winner]])
            return
        if t=='cancel':return self.cancel(i)
        if t=='queue':
            k=d.get('k')
            if not isinstance(k,str) or k not in PLAY or self.busy(i):return
            self.cancel(i)
            pool=[j for j,g in self.waiting.items() if g==k and not self.busy(j)]
            if pool:return self.start(k,[secrets.choice(pool),i],opts=d.get('opts'))
            self.waiting[i]=k
            return send([w],'queued',k=k)
        if t=='decline':
            key=str(d.get('key'));v=self.inv.get(key)
            if v and i in v['ids'][1:]:
                del self.inv[key]
                send([s for s,p in self.p.items() if p['id'] in v['ids']],'withdraw',key=key)
            return
        if t=='worldJoin':
            k=d.get('k')
            if not isinstance(k,str) or k not in WORLDS or self.busy(i):return
            self.cancel(i)
            world=self.worlds.get(k)
            if not world:
                wid=secrets.token_hex(4)
                world=dict(id=wid,k=k,seed=secrets.randbelow(999999999)+1,began=now,ids=[],blocks={})
                self.worlds[k]=world
            if i not in world['ids']:world['ids'].append(i)
            self.roster()
            wt,dy=self.world_time(world,now)
            send([w],'svSync',mid=world['id'],k=k,seed=world['seed'],wtime=wt,day=dy,began=world['began'])
            rows=list(world['blocks'].values())
            for off in range(0,len(rows),256):
                send([w],'blocks',mid=world['id'],batch=rows[off:off+256])
            socks=[s for s in (self.find(j) for j in world['ids']) if s]
            send(socks,'svSys',mid=world['id'],kind='join',name=a['name'],text=a['name']+' joined the world')
            return
        if t=='leave_world':return self.leave_world(i)
        if t=='blocks':
            m=self.match(i) or self.world_of(i);batch=d.get('batch')
            if not m or m['k'] not in WORLDS or m['id']!=d.get('mid') or not isinstance(batch,list) or len(batch)>128:return
            if now-self.last.get((i,t),-1000)<20:return
            self.last[i,t]=now
            for row in batch:
                if not isinstance(row,list) or len(row)!=5:return
                x,y,z,n,h=row
                if not all(type(v)==int for v in (x,y,z,h)) or not (32<=x<=1887 and 46<y<126 and 64<=z<=2047 and 0<=h<=255 and isinstance(n,str) and re.fullmatch('[a-z0-9_]{1,64}',n)):return
            if m is self.worlds.get(m['k']):
                for x,y,z,n,h in batch:
                    if len(m['blocks'])<50000 or (x,y,z) in m['blocks']:m['blocks'][x,y,z]=[x,y,z,n,h]
            peers=[s for s in (self.find(j) for j in m['ids'] if j!=i) if s]
            for s in peers:
                if s in self.away and len(self.away[s])<400:self.away[s].append((m['id'],batch))
            if peers:send(peers,'blocks',mid=m['id'],batch=batch)
            return
        if now-self.last.get((i,t),-10000)<{'move':55,'chat':700,'invite':700,'hit':100,'snow':240,'snowhit':200,'svHit':140,'svSys':400}.get(t,180):return
        if t not in ('move','me','chat','invite','hit','accept','leave','emote','ready','result','quitparty','ping','snow','snowhit','svHit','svSys'):return
        self.last[i,t]=now
        m=self.match(i)
        if not m:m=self.world_of(i)
        if t=='ping':return send([w],'pong',now=now,stamp=d.get('stamp'))
        if t=='snow':
            o,v=d.get('o'),d.get('v')
            ok=lambda q,lim:isinstance(q,list) and len(q)==3 and all(type(x) in (int,float) and abs(x)<lim for x in q)
            if ok(o,5000) and ok(v,60) and math.dist(o,a['v'][:3])<8:
                send([b for b,p in self.p.items() if b!=w and math.dist(p['v'][:3],o)<90],'snow',i=i,o=o,v=v)
            return
        if t=='snowhit':
            b=self.find(d.get('to'))
            if b and b!=w and math.dist(self.p[b]['v'][:3],a['v'][:3])<60:send([b],'snowhit',by=a['name'])
            return
        if t=='move':
            v=d.get('v')
            if isinstance(v,list) and len(v)==4 and all(type(x) in (int,float) and abs(x)<5000 for x in v):a['v']=v
            sv=d.get('sv')
            if isinstance(sv,dict):
                held=sv.get('held')
                a['sv']={'sn':bool(sv.get('sn')),'sw':int(sv.get('sw',0))%10000 if type(sv.get('sw'))==int else 0,'held':held if isinstance(held,str) and re.fullmatch('[a-z0-9_]{1,40}',held) else ''}
            elif 'sv' in d and d['sv'] is None:
                a.pop('sv',None)
        if t=='chat':
            text=str(d.get('text','')).strip()[:180];ch=d.get('ch')
            if text:send([b for b,p in self.p.items() if ch=='Match' and m and p['id'] in m['ids'] or ch=='Room' or ch=='Nearby' and math.dist(p['v'][:3],a['v'][:3])<40 or ch=='Party' and a['party'] and p['party']==a['party']],'chat',name=a['name'],ch=ch,text=text)
        if t=='me':
            a.update(name=clean(d,'name',16) or a['name'],dept=clean(d,'dept',10) or 'Open',hostel='Hall '+(clean(d,'hostel',12) or 'Day'),wear=wear(d.get('wear')))
            return self.roster()
        if t=='emote' and d.get('e') in ['Wave','Dance','Sit','High five']:self.emit('emote',i=i,e=d['e'])
        if t=='quitparty':a['party']='';self.roster()
        if t=='invite':
            b=self.find(d.get('to'));k=d.get('k');size=d.get('size',2)
            if not b or b==w or not isinstance(k,str) or k not in PLAY|{'visit','party'}:return
            if k in PLAY:
                if self.busy(i) or self.busy(self.p[b]['id']):return send([w],'note',text='Player busy')
                self.cancel(i)
            cup=size==8 and k in LIVE
            if cup:size=4
            elif size!=4 or k!='bad':size=2
            ids=[i,self.p[b]['id']]
            if size==4:
                if not a['party'] or self.p[b]['party']!=a['party']:return send([w],'note',text='Invite a party member for doubles.')
                ids=[i]+[p['id'] for p in self.p.values() if p['party']==a['party'] and p!=a]
                if len(ids)!=4:return send([w],'note',text='Build a party of four first.')
            key=secrets.token_hex(5)
            self.inv[key]=dict(ids=ids,k=k,yes=[i],opts=d.get('opts'),cup=cup,expiry=now+30000)
            send([self.find(j) for j in ids[1:]],'invite',key=key,k=k,name=a['name'],size=size,cup=cup)
            send([w],'note',text='Invitation sent · expires in 30s')
        if t=='accept':
            key=str(d.get('key'));v=self.inv.get(key)
            if not v or i not in v['ids'] or i in v['yes'] or now>v['expiry']:return send([w],'note',text='Invitation expired')
            v['yes'].append(i)
            if len(v['yes'])!=len(v['ids']):return send([w],'note',text='Waiting for the other players')
            del self.inv[key]
            b=self.find(v['ids'][0])
            if not b:return
            p=self.p[b]
            if v['k']=='visit':
                if a['v'][1]<0:return send([w],'note',text=a['name']+' has not joined campus yet')
                send([b],'visit',v=a['v'])
            elif v['k']=='party':
                group=p['party'] or secrets.token_hex(3)
                if sum(q['party']==group for q in self.p.values())<4:a['party']=p['party']=group;self.roster()
            elif any(not self.find(j) or self.busy(j) for j in v['ids']):send([w],'note',text='A player is unavailable')
            elif v['cup']:
                self.cups[key]=[]
                self.start(v['k'],v['ids'][:2],key,'Semifinal A')
                self.start(v['k'],v['ids'][2:],key,'Semifinal B')
            else:self.start(v['k'],v['ids'],opts=v['opts'])
        if not m or m['id']!=d.get('mid'):return
        if t=='leave':
            if m is self.worlds.get(m['k']):return self.leave_world(i)
            return self.stop(m,a['name']+' left the match')
        if t=='svHit' and m['k']=='survival':
            to=d.get('to');b=self.find(to)
            dmg=d.get('dmg');kb=d.get('kb');fire=d.get('fire',0)
            if not b or b==w or to not in m['ids'] or type(dmg) not in (int,float) or not 0<dmg<=30:return
            if math.dist(a['v'][:3],self.p[b]['v'][:3])>8:return
            if not (isinstance(kb,list) and len(kb)==3 and all(type(x) in (int,float) and abs(x)<=5 for x in kb)):kb=[0,0.4,0]
            fire=int(fire) if type(fire)==int and 0<=fire<=20 else 0
            return send([b],'svHit',mid=m['id'],by=i,name=a['name'],dmg=dmg,kb=kb,crit=bool(d.get('crit')),fire=fire)
        if t=='svSys' and m['k'] in WORLDS:
            text=str(d.get('text','')).strip()[:160]
            kind=d.get('kind') if d.get('kind') in ('death','info') else 'info'
            if text:
                socks=[s for s in (self.find(j) for j in m['ids']) if s]
                if socks:send(socks,'svSys',mid=m['id'],kind=kind,name=a['name'],text=text)
            return
        if m['k'] in WORLDS:return
        if t=='ready' and i not in m['ready']:
            m['ready'].append(i)
            if len(m['ready'])==len(m['ids']):m['at']=now+(150 if m['k'] in CABINETS else 2500);self.rally(m)
        if len(m['ready'])!=len(m['ids']):return
        if t=='hit' and m['k'] in LIVE and m['ids'][m['turn']]==i:
            delta=now-m['at']
            if delta<(-275 if m['n'] else -60) or delta>(300 if m['n'] else 8000):return
            x=d.get('x',0)
            if x not in (-1,0,1):return
            side=m['turn']%2
            short=bool(d.get('short'))
            speed={'bad':1280,'tt':1070}[m['k']]
            # A well-timed wide shot forces a quicker return. Late contacts lose pace.
            accuracy=max(0,1-abs(delta)/300) if m['n'] else 0
            duration=max(760,speed-min(m['n']*35,285)-(100 if short else 0)-int(accuracy*(70+60*abs(x))))
            turn=1-side
            if len(m['ids'])==4:turn=(m['turn']+1)%4
            m.update(n=m['n']+1,turn=turn,prev=m['x'],x=x*(1 if not side else -1),short=short,at=now+duration,duration=duration,fromIdx=m['turn'],oldShort=m['short'])
            self.rally(m)
        if t=='result' and m['k'] in LIMIT and i not in m['results'] and now>m['at']:
            x=d.get('score')
            if type(x) not in (int,float) or not 0<=x<=LIMIT[m['k']]:return
            m['results'][i]=round(x,2)
            if len(m['results'])==len(m['ids']):
                r=m['results'];best=max(r.values())
                self.stop(m,'  ·  '.join(self.p[self.find(j)]['name']+' '+str(r[j]) for j in m['ids']),[j for j in r if r[j]==best])
            else:self.rally(m)

tree_store=None
campus_chat=campus.Campus()
def get_tree():
    global tree_store
    if tree_store is None:tree_store=tree.database()
    return tree_store

def guest_origin(origin):
    """The game's own Cloudflare address may use this PC's arcade."""
    return bool(origin) and (bool(re.fullmatch(r'https://nita-after-hours\.[a-z0-9-]+\.workers\.dev',origin)) or origin in os.environ.get('NITA_ARCADE_GUESTS','').split())

holding=set()
async def hold(room,code,ws):
    await asyncio.sleep(20)
    if ws in room.p:depart(room,code,ws)
def depart(room,code,ws):
    room.away.pop(ws,None)
    room.keys={k:w for k,w in room.keys.items() if w!=ws}
    room.cancel(room.p[ws]['id'])
    room.leave_world(room.p[ws]['id'],emit_roster=False)
    i=room.p.pop(ws)['id'];m=room.match(i)
    if m:room.stop(m,'Player disconnected')
    room.last={k:v for k,v in room.last.items() if k[0]!=i}
    room.roster()
    if not room.p and rooms.get(code) is room:rooms.pop(code,None)

async def connect(ws):
    if urlsplit(ws.request.path).path=='/tree':
        return await get_tree().session(ws)
    if urlsplit(ws.request.path).path=='/campus':
        return await campus_chat.session(ws)
    if urlsplit(ws.request.path).path=='/admin/live':
        return await stats.session(ws)
    if urlsplit(ws.request.path).path=='/hoops':
        return await hoops_host.session(ws)
    if urlsplit(ws.request.path).path=='/cricket':
        return await cricket_host.session(ws)
    if urlsplit(ws.request.path).path=='/rackets':
        return await rackets_host.session(ws)
    room=None
    try:
        d=json.loads(await asyncio.wait_for(ws.recv(),8))
        code=str(d['room']).upper()
        if not re.fullmatch('[A-Z0-9]{4,12}',code):return
        key=d.get('resume')
        if key:
            room=rooms.get(code)
            old=room.keys.get(key) if room and isinstance(key,str) else None
            if old not in (room.p if room else ()):return send([ws],'expired')
            room.p[ws]=room.p.pop(old);room.keys[key]=ws
            missed=room.away.pop(old,[])
            asyncio.create_task(old.close())
            send([ws],'resumed',now=clock());room.roster()
            for mid,batch in missed:send([ws],'blocks',mid=mid,batch=batch)
            m=room.match(room.p[ws]['id'])
            if m and m['k'] not in WORLDS|CABINETS and len(m['ready'])==len(m['ids']):send([ws],'rally',m=m,now=clock())
            async for raw in ws:
                d=json.loads(raw)
                if isinstance(d,dict):room.act(ws,d)
            return
        room=rooms.setdefault(code,Room())
        if len(room.p)>=(96 if code=='CAMPUS' else 24):return send([ws],'note',text='Room full')
        i=secrets.token_hex(4)
        room.p[ws]=dict(id=i,name=clean(d,'name',16) or 'Guest '+i[:3],dept=clean(d,'dept',10) or 'Open',hostel='Hall '+(clean(d,'hostel',12) or 'Day'),wear=wear(d.get('wear')),v=[571,-999,1340,0],party='',wins=0,streak=0)
        key=secrets.token_urlsafe(18);room.keys[key]=ws
        send([ws],'hello',i=i,room=code,now=clock(),key=key);room.roster()
        async for raw in ws:
            d=json.loads(raw)
            if isinstance(d,dict):room.act(ws,d)
    except (ValueError,KeyError,TypeError,TimeoutError,ConnectionClosed,OverflowError,RecursionError):pass
    finally:
        if room and ws in room.p:
            if ws.protocol.close_rcvd is None:   # no goodbye: the line dropped
                room.away[ws]=[]
                task=asyncio.create_task(hold(room,code,ws));holding.add(task);task.add_done_callback(holding.discard)
            else:depart(room,code,ws)
async def run():
    port=int(os.environ.get('PORT',8765))
    host=os.environ.get('HOST','127.0.0.1')
    listen=lambda h,p:serve(connect,h,p,process_request=asset,max_size=65536,compression=None,ping_interval=15,ping_timeout=25)
    async with listen('127.0.0.1',0) as back:           # the gate has the public port and passes pages and campus sockets on to this one
        gate=game_gate.Gate(host,port,back.sockets[0].getsockname()[1])
        async def direct():
            await gate.keep()
            print('Serving without the gate',flush=True)
            await listen(host,port)
        if await gate.start():guard=asyncio.create_task(direct())
        else:await listen(host,port)
        print('Campus running at http://127.0.0.1:'+str(port),flush=True)
        next_tick=clock()
        while True:
            if any(r.duels for r in rooms.values()):
                await asyncio.sleep(.01)
                now=clock()
                for room in list(rooms.values()):room.duel_frames(now)
                if now<next_tick:continue
            else:await asyncio.sleep(.08)
            next_tick=clock()+80
            if tree_store and tree_store.peers and tree_store.rev!=tree_store.version():
                tree_store.rev=tree_store.version()
                tree_store.refresh()
            for room in list(rooms.values()):
                room.tick()
                if len(room.p)>1:
                    sv={p['id']:p['sv'] for p in room.p.values() if 'sv' in p}
                    room.emit('positions',v={p['id']:p['v'] for p in room.p.values()},**({'sv':sv} if sv else {}))
if __name__=='__main__':asyncio.run(run())

