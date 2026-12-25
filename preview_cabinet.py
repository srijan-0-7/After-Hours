"""Local-only cabinet preview. The normal campus server never exposes the supplied ROM."""
from pathlib import Path
import os,asyncio,functools,server
from urllib.parse import urlsplit
from websockets.http11 import Response
from websockets.datastructures import Headers
BASE=Path(os.environ.get('NITA_HOME') or Path(__file__).parent)/'arcade-runtime'
ROM=BASE/'roms'/'randomgame.zip'
original=server.asset
PORT=int(os.environ.get('CABINET_PORT',8790))
PAC=ROM.with_name('pacman.zip')
FILES={'/kp/game.zip':(ROM,'application/zip'),'/kp/namcos12.wasm':(BASE/'mamenamcos12.wasm.gz','application/wasm'),'/kp/mame.js':(BASE/'mamenamcos12.js.gz','application/javascript'),'/kp/play':(BASE/'play.html','text/html'),'/duel.js':(BASE/'cabinet.js','application/javascript')}
# Smooth-pacing emulator copies (arcade-runtime/smooth.py makes them) and start-of-play snapshots. Everything works without them, just slower.
STATES=BASE/'states'
for _state in STATES.glob('*.sta'):FILES['/kp/state/'+_state.name]=(_state,'application/octet-stream')
def smooth(name):
    f=BASE/'smooth'/name
    return f if f.is_file() else BASE/name
FILES['/kp/namcos12.wasm']=(smooth('mamenamcos12.wasm.gz'),'application/wasm')
for _scr in ('tekken3.jpg','mslug2.jpg','mvsc2.jpg'):
    if (BASE/'screens'/_scr).is_file():FILES['/kp/screens/'+_scr]=(BASE/'screens'/_scr,'image/jpeg')
if PAC.is_file():
    server.CABINETS.add('pacman')
    server.PLAY.add('pacman')
    FILES.update({
        '/kp/pacman.zip':(PAC,'application/zip'),
        '/kp/pacman.wasm':(smooth('mamepacman.wasm.gz'),'application/wasm'),
        '/kp/pacman.js':(BASE/'mamepacman.js.gz','application/javascript'),
    })
SLUG=ROM.with_name('mslug2.zip')
if SLUG.is_file():
    server.CABINETS.add('mslug2')
    server.PLAY.add('mslug2')
    FILES.update({
        '/kp/mslug2.zip':(SLUG,'application/zip'),
        '/kp/neogeo.wasm':(smooth('mameneogeo.wasm.gz'),'application/wasm'),
        '/kp/neogeo.js':(BASE/'mameneogeo.js.gz','application/javascript'),
    })
MVC=ROM.with_name('mvsc2.zip')
if MVC.is_file() and (BASE/'flycast_libretro.dll').exists():
    server.CABINETS.add('mvsc2')
    server.PLAY.add('mvsc2')
    FILES['/kp/versus']=(BASE/'versus.html','text/html')
campus_connect=server.connect
sessions={}
class Line:
    """One viewer's feed. A slow viewer skips pictures, never sound, and never holds up the game or the other player."""
    def __init__(self,sock):
        self.sock=sock
        self.queue=[]
        self.wake=asyncio.Event()
        self.task=asyncio.create_task(self.run())
    def put(self,packet):
        if os.environ.get('CAB_COMPRESS'):
            if len(self.queue)>48:
                self.task.cancel()
                asyncio.create_task(self.sock.close(1013,'Slow connection'))
                return
            self.queue.append(packet)
            self.wake.set()
            return
        self.queue.append(packet)
        if len(self.queue)>3:
            import struct
            cut=[4+struct.unpack_from('<I',p)[0] for p in self.queue]
            sound=b''.join(p[4:n] for p,n in zip(self.queue,cut))[-70560:]
            self.queue=[struct.pack('<I',len(sound))+sound+self.queue[-1][cut[-1]:]]
        self.wake.set()
    async def run(self):
        try:
            while True:
                await self.wake.wait()
                self.wake.clear()
                while self.queue:await self.sock.send(self.queue.pop(0))
        except Exception:pass   # the viewer left; connect() cleans up
async def run_game(key,group,count):
    import tempfile,sys,struct,subprocess,mmap,secrets,time
    shared=None
    try:
        with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
            game=group['game']
            args=([sys.executable,'-B',str(BASE/'naomi.py'),tmp,str(count)] if game=='mvsc2'
                  else ['node',str(BASE/'stream.mjs'),game,str(count)])
            native=game=='duel' and os.environ.get('CAB_COMPRESS') and (BASE.parent/'.live/native/mame.exe').exists() and (STATES/'native-solo.sta').exists()
            if native:
                name='nita_frames_'+secrets.token_hex(16)
                shared=mmap.mmap(-1,4*(2**21),tagname=name)
                args=[sys.executable,'-B',str(BASE/'system12.py'),tmp,str(count),name]
            proc=await asyncio.create_subprocess_exec(*args,limit=2**21,
                stdin=asyncio.subprocess.PIPE,stdout=asyncio.subprocess.PIPE,creationflags=subprocess.CREATE_NO_WINDOW)
            group['proc']=proc
            starting=True
            tick=time.perf_counter(); frames=0; first_seq=0; seq=0
            lines={}
            feed=None
            if os.environ.get('CAB_COMPRESS'):
                from cabinet_feed import Feed
                feed=Feed()
            try:
                while True:
                    n=struct.unpack('<I',await asyncio.wait_for(proc.stdout.readexactly(4),35))[0]
                    if shared is not None:
                        # Discard stale notifications. Reject slots
                        # overwritten during a copy rather than presenting a torn frame.
                        seq=n
                        at=(seq%4)*(2**21)
                        check,size=struct.unpack_from('<II',shared,at)
                        if check!=seq or not 4<size<2000000:continue
                        buf=shared[at+8:at+8+size]
                        if struct.unpack_from('<I',shared,at)[0]!=seq:continue
                    else:
                        if not 4<n<2000000:break
                        buf=await proc.stdout.readexactly(n)
                    links=group.get('links',{})
                    if starting:
                        starting=False
                        if os.environ.get('NITA_FULL_SPEED')!='0':
                            from full_speed import boost
                            await asyncio.to_thread(boost,proc.pid)   # every helper is running by the first picture
                        # A brief grace period avoids sending a burst of fallback frames during ICE.
                        pending=[l.connected.wait() for l in links.values() if getattr(l,'connected',None) and l.task and not l.direct]
                        if pending:
                            try:await asyncio.wait_for(asyncio.gather(*pending),2.25)
                            except asyncio.TimeoutError:pass
                    frames+=1
                    now=time.perf_counter()
                    if frames==1 and first_seq==0:tick=now;first_seq=seq or 1
                    if now-tick>=5:
                        rates=','.join('rtc' if l.direct else 'ws-%dms'%round(1000*(l.base_rtt or 0)) for l in links.values())
                        print('Arcade',game,rates,'source',round((seq-first_seq)/(now-tick),1) if native else '-', 'read',round(frames/(now-tick),1),flush=True)
                        frames=0;tick=now;first_seq=seq or 1
                    media={w for w,l in links.items() if l.direct and l.media and l.channel.readyState=='open'}
                    for w in media:links[w].media.push(buf,links[w].channel)
                    if len(media)==len(group['peers']):continue
                    if feed:
                        if links:
                            if not any(w not in media and l.writable() for w,l in links.items()):
                                feed.buffer_audio(buf)
                                continue
                            if group.get('refresh') or any(l.skip and l.writable() for l in links.values()):
                                feed.refresh=True
                        buf=await asyncio.to_thread(feed.encode,buf,bool(links) and all(l.direct for l in links.values()))
                        if not buf:continue
                        group['refresh']=False
                    for sock in list(group['peers'].values()):
                        if sock in media:continue
                        data=buf
                        link=links.get(sock)
                        if link:
                            if not link.writable():
                                link.skip=True
                                continue
                            data=link.send(buf)
                            if not data:continue
                        line=lines.get(sock)
                        if not line:
                            line=lines[sock]=Line(sock)
                        line.put(data)
            finally:
                for line in lines.values():line.task.cancel()
                if native and proc.returncode is None:
                    proc.stdin.close()
                    try:await asyncio.wait_for(proc.wait(),1.5)
                    except asyncio.TimeoutError:pass
                if proc.returncode is None:proc.kill()
                await proc.wait()
    finally:
        if shared is not None:shared.close()
        if sessions.get(key) is group:sessions.pop(key,None)
        for other in group.get('links',{}).values():other.ended.set()
        for sock in list(group['peers'].values()):await sock.close()

async def connect(ws):
    if urlsplit(ws.request.path).path!='/naomi':return await campus_connect(ws)
    import json
    link=None
    try:
        d=json.loads(await asyncio.wait_for(ws.recv(),8))
        if not isinstance(d,dict):return
        if d.get('warm') and os.environ.get('CAB_COMPRESS'):
            from arcade_link import Seat
            link=Seat(ws,{},0)
            link.connected=asyncio.Event()
            # No game, slot, or input stream is allocated until a player chooses one.
            async with asyncio.timeout(50):
                async for event in ws:
                    if isinstance(event,str) and event.startswith('play:'):
                        d=json.loads(event[5:])
                        if not isinstance(d,dict) or d.get('protocol')!=2:return
                        break
                    if isinstance(event,str):link.receive(event)
                else:return
        await join_cabinet(ws,d,link)
    except (asyncio.TimeoutError,ValueError,server.ConnectionClosed):pass
    finally:
        if link:await link.close()

async def join_cabinet(ws,d,warm):
    game=d.get('game','mvsc2')
    if not isinstance(game,str) or game not in server.CABINETS:return
    seat=0
    key=ws
    count=1
    if d.get('mid'):
        for room in server.rooms.values():
            match=room.match(d.get('id'))
            if match and match['k']==game and match['id']==d['mid']:
                key=(room,match['id'])
                seat=match['ids'].index(d['id'])
                count=2
                break
        else:
            # A match made on the Cloudflare campus: its two players meet here by match number.
            if not server.guest_origin(ws.request.headers.get('Origin')) or not server.re.fullmatch('[0-9a-f]{8}',str(d['mid'])) or d.get('seat') not in (0,1):return
            key=('guest',d['mid'],game)
            seat=int(d['seat'])
            count=2
    if key not in sessions and len(sessions)>=4:return await ws.close(1013,'Cabinets busy')
    group=sessions.setdefault(key,{'peers':{},'game':game})
    peers=group['peers']
    if seat in peers:return
    peers[seat]=ws
    link=None
    if os.environ.get('CAB_COMPRESS') and d.get('protocol')==2:
        from arcade_link import Seat
        link=warm or Seat(ws,group,seat)
        link.group=group
        link.seat=seat
        group.setdefault('links',{})[ws]=link
    if len(peers)==count:group['task']=asyncio.create_task(run_game(key,group,count))
    try:
        try:
            async for event in ws:
                if link:
                    link.receive(event)
                    continue
                if not isinstance(event,bytes) or len(event)!=2 or event[0]>=12 or event[1]>1:continue
                proc=group.get('proc')
                if proc:
                    proc.stdin.write(bytes((seat*12+event[0],event[1])))
                    await proc.stdin.drain()
        except server.ConnectionClosed:
            # No goodbye from the player: the tunnel dropped, not the game.
            if link and ws.protocol.close_rcvd is None and ws.protocol.close_sent is None:await link.linger()
    finally:
        peers.pop(seat,None)
        if sessions.get(key) is group:
            sessions.pop(key,None)
            if 'task' in group:group['task'].cancel()
            for other in group.get('links',{}).values():other.ended.set()
            for other in list(peers.values()):await other.close()
        if link and not warm:await link.close()
def legacy_cart(data):
    import io,zipfile
    out=io.BytesIO()
    with zipfile.ZipFile(io.BytesIO(data)) as src,zipfile.ZipFile(out,'w') as dest:
        for name in src.namelist():
            chunk=src.read(name)
            if name=='000-lo.lo' and len(chunk)==65536:chunk*=2
            dest.writestr('sfix.sfix' if name=='sfix.sfx' else name,chunk)
        # Single-slot boot runs the cartridge sound program directly.
        if 'sm1.sm1' not in src.namelist():dest.writestr('sm1.sm1',src.read('241-m1.bin'))
    return out.getvalue()
@functools.lru_cache(maxsize=1)
def slug_cart(modified):return legacy_cart(SLUG.read_bytes())
def asset(ws,req):
    host=req.headers.get('Host','')
    if host not in (f'127.0.0.1:{PORT}',f'localhost:{PORT}'):return ws.respond(403,'Local only')
    path=urlsplit(req.path).path
    if path=='/naomi' and 'mvsc2' in server.CABINETS:
        if req.headers.get('Origin')!='http://'+host:return ws.respond(403,'Origin')
        return
    if path not in FILES:return original(ws,req)
    if req.headers.get('Sec-Fetch-Site','none') not in ('none','same-origin'):return ws.respond(403,'Local only')
    f,kind=FILES[path]
    if not f.is_file():return ws.respond(404,'Missing local file')
    # Big files never change between runs: let the browser keep them (and its compiled copy) and only ask whether they are current.
    keep=path.endswith(('.wasm','.zip','.sta')) or path in ('/kp/mame.js','/kp/pacman.js','/kp/neogeo.js')
    stat=f.stat()
    tag=f'"{stat.st_mtime_ns:x}-{stat.st_size:x}"'
    if keep and req.headers.get('If-None-Match')==tag:
        return Response(304,'Not Modified',Headers({'ETag':tag,'Cache-Control':'no-cache','Connection':'close','Cross-Origin-Resource-Policy':'same-origin'}),b'')
    data=slug_cart(stat.st_mtime_ns) if f==SLUG else f.read_bytes()
    if path=='/duel.js' and PAC.is_file():
        data=b'window.hasPacman=true;\n'+data
    if path=="/duel.js" and SLUG.is_file():data=b"window.hasSlug=true;"+data
    if path=="/duel.js" and "mvsc2" in server.CABINETS:data=b"window.hasMvc=true;"+data
    h=Headers({'Content-Type':kind,'Content-Length':str(len(data)),'Connection':'close','Cache-Control':'no-cache' if keep else 'no-store','Cross-Origin-Resource-Policy':'same-origin','X-Frame-Options':'SAMEORIGIN'})
    if keep:h['ETag']=tag
    if f.suffix=='.gz':h['Content-Encoding']='gzip'
    return Response(200,'OK',h,data)
class CabinetRoom(server.Room):
    """One emulator per match. Only the two matched sockets can exchange signals."""
    def duel_frames(self,now):
        # The emulator owns the clock. Keep the regular room timeout for missing clients.
        for mid in self.duels:
            m=self.matches[mid]
            if len(m['ready'])==2:m['at']=now

    def act(self,w,d):
        if d.get('t') in ('duelDone','duelInput'):return
        if d.get('t')!='cabinet':return super().act(w,d)
        i=self.p[w]['id']
        m=self.match(i)
        if not m or m['k'] not in server.CABINETS or m['id']!=d.get('mid'):return
        signal=d.get('signal')
        if not isinstance(signal,dict):return
        seat=m['ids'].index(i)
        if 'sdp' in signal:
            if signal.get('type')!=('answer' if seat else 'offer') or not isinstance(signal['sdp'],str):return
        elif 'turn' in signal:
            if seat or m['k']!='pacman' or signal['turn'] not in (0,1):return
            signal={'turn':int(signal['turn'])}
        elif 'key' in signal:
            if seat!=1 or type(signal['key'])!=int or not 0<=signal['key']<10:return
            signal={'key':signal['key'],'down':bool(signal.get('down'))}
        elif signal!={'online':True}:return
        peer=self.find(m['ids'][1-seat])
        if peer:server.send([peer],'duelFrame',mid=m['id'],signal=signal)

async def main():
    import sys,webbrowser
    if not ROM.is_file():raise SystemExit('Missing '+str(ROM))
    task=asyncio.create_task(server.run())
    await asyncio.sleep(.4)
    if task.done():return await task
    if '--open' in sys.argv:webbrowser.open(f'http://127.0.0.1:{PORT}/?arcade=1')
    await task

if __name__=='__main__':
    os.environ.update(HOST='127.0.0.1',PORT=str(PORT))
    server.connect=connect
    server.Room=CabinetRoom
    server.asset=asset
    try:asyncio.run(main())
    except KeyboardInterrupt:pass
