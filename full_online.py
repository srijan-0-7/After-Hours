import asyncio, os, secrets, sys, threading, ctypes
from urllib.parse import urlsplit
import host, online

PORT=8816
HOME=host.HOME
LIVE=host.LIVE

async def serve():
    import preview_cabinet as cab
    import arcade_link,cabinet_media  # Import codecs before the first connection.
    server=cab.server
    assert server.CABINETS=={'mvsc2','duel','pacman','mslug2'}
    os.environ.update(HOST='127.0.0.1',PORT=str(PORT),CAB_COMPRESS='1',CAB_KEY=secrets.token_hex(24))
    def private(ws,req):
        if req.headers.get('X-Local-Key')!=os.environ['CAB_KEY'] or urlsplit(req.path).path not in cab.FILES:
            return ws.respond(403,'Private')
        res=cab.asset(ws,req)
        if urlsplit(req.path).path=='/kp/play':
            res.body=res.body.replace(b'if(!sound)openSound();',b'if(window.capturePCM)return window.capturePCM(ptr,count);if(!sound)openSound();')
            del res.headers['Content-Length']
            res.headers['Content-Length']=str(len(res.body))
        return res
    def public(ws,req):
        path=urlsplit(req.path).path
        if path.startswith('/admin'):return ws.respond(404,'Missing')
        if path=='/naomi':
            if urlsplit(req.headers.get('Origin','')).netloc!=req.headers.get('Host') and not server.guest_origin(req.headers.get('Origin')):return ws.respond(403,'Origin')
            return
        if path=='/arcade':
            return cab.Response(200,'OK',cab.Headers({'Content-Type':'text/html; charset=utf-8','Connection':'close','Cache-Control':'no-store','X-Frame-Options':'SAMEORIGIN'}),(cab.BASE/'quick.html').read_bytes())
        if path in ('/duel.js','/kp/versus') or path.startswith('/kp/screens/') and path in cab.FILES:
            f,mime=cab.FILES[path]
            data=f.read_bytes()
            if path=='/duel.js':data=b'window.streamCabinets=window.hasMvc=window.hasSlug=window.hasPacman=true;'+data
            if path=='/kp/versus':
                data=data.replace(b'<script>',b'<script>window.packed=true;',1)
            import gzip
            compressed='gzip' in req.headers.get('Accept-Encoding','') and not path.endswith('.jpg')
            if compressed:data=gzip.compress(data,compresslevel=3)
            return cab.Response(200,'OK',cab.Headers({**({'Content-Encoding':'gzip'} if compressed else {}),'Vary':'Accept-Encoding','Content-Type':mime,'Content-Length':str(len(data)),'Connection':'close','X-Frame-Options':'SAMEORIGIN','Cache-Control':'no-store'}),data)
        return cab.original(ws,req)
    async with server.serve(cab.connect,'127.0.0.1',0,process_request=private) as local:
        cab.PORT=local.sockets[0].getsockname()[1]
        os.environ['CAB_URL']=f'http://127.0.0.1:{cab.PORT}'
        server.asset=public
        server.Room=cab.CabinetRoom
        server.connect=cab.connect
        await server.run()

def main():
    LIVE.mkdir(exist_ok=True)
    if host.answers(PORT):raise SystemExit('Already running. See LINK.txt')
    (LIVE/'stop-full').unlink(missing_ok=True)
    online.PORT=PORT
    online.EMPTY.write_text('')
    ctypes.windll.kernel32.SetThreadExecutionState(0x80000001)
    started=False
    try:
        while True:
            with open(LIVE/'full.log','a',encoding='utf8') as log:
                proc=host.subprocess.Popen([sys.executable,'-B','-u',__file__,'serve'],stdout=log,stderr=log,creationflags=host.FLAGS)
            if host.wait_ready(proc,PORT,host.PATHS+('/kp/versus',)):
                if not started:
                    threading.Thread(target=online.tunnel,daemon=True).start()
                    started=True
                bad=0
                while proc.poll() is None and not (LIVE/'stop-full').exists() and bad<4:
                    host.time.sleep(2)
                    bad=0 if host.answers(PORT) else bad+1
            elif not started:raise SystemExit('Check .live/full.log')
            host.stop(proc)
            if (LIVE/'stop-full').exists():break
            host.time.sleep(2)
    finally:
        online.stopping.set()
        for p in (getattr(online.tunnel,'proc',None),locals().get('proc')):
            if p:host.stop(p)
        (LIVE/'stop-full').unlink(missing_ok=True)

if __name__=='__main__':
    if 'serve' in sys.argv:asyncio.run(serve())
    else:main()

