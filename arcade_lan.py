"""Private-network streaming for cabinet four. No cartridge downloads."""
import asyncio,ipaddress,os,secrets,socket,webbrowser
from urllib.parse import parse_qs,urlsplit
import preview_cabinet as cab
from websockets.http11 import Response
from websockets.datastructures import Headers

def launch(host,open_browser=True):
    if 'mvsc2' not in cab.server.CABINETS:raise SystemExit('Missing mvsc2.zip or Flycast')
    port=8794
    token=secrets.token_urlsafe(18)
    url=f'http://{host}:{port}/?arcade=4&join={token}'
    def asset(ws,req):
        if req.headers.get('Host')!=f'{host}:{port}':return ws.respond(403,'Host')
        u=urlsplit(req.path)
        if u.path=='/' and parse_qs(u.query).get('join')==[token]:
            return Response(302,'Found',Headers({'Location':'/?arcade=4','Set-Cookie':f'kp4={token}; HttpOnly; SameSite=Strict; Path=/','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Content-Length':'0','Connection':'close'}),b'')
        if f'kp4={token}' not in req.headers.get('Cookie','').split('; '):return ws.respond(403,'Use the invite link')
        if u.path=='/naomi':
            if req.headers.get('Origin')!='http://'+req.headers['Host']:return ws.respond(403,'Origin')
            return
        if u.path in ('/duel.js','/kp/versus','/kp/screens/mvsc2.jpg') and u.path in cab.FILES:
            path,mime=cab.FILES[u.path]
            data=path.read_bytes()
            if u.path=='/duel.js':data=b'window.hasMvc=window.mvcOnly=true;'+data
            return Response(200,'OK',Headers({'Content-Type':mime,'Content-Length':str(len(data)),'Connection':'close','Cache-Control':'no-store','X-Frame-Options':'SAMEORIGIN'}),data)
        return cab.original(ws,req)
    os.environ.update(HOST=host,PORT=str(port))
    cab.server.asset=asset
    cab.server.Room=cab.CabinetRoom
    cab.server.connect=cab.connect
    cab.server.PLAY.difference_update({'pacman','mslug2','duel'})
    async def serve():
        task=asyncio.create_task(cab.server.run())
        await asyncio.sleep(.6)
        if task.done():return await task
        print('Share this link on the same network',url,flush=True)
        if open_browser:webbrowser.open(url)
        await task
    try:asyncio.run(serve())
    except KeyboardInterrupt:pass

if __name__=='__main__':
    addresses=[a for a in socket.gethostbyname_ex(socket.gethostname())[2] if any(ipaddress.ip_address(a) in ipaddress.ip_network(net) for net in ['10.0.0.0/8','172.16.0.0/12','192.168.0.0/16'])]
    if not addresses:raise SystemExit('Connect to a private network first')
    for i,a in enumerate(addresses,1):print(i,a)
    choice=int(input('Choose the network number to share on > ')) if len(addresses)>1 else 1
    if not 1<=choice<=len(addresses):raise SystemExit('Unknown network')
    launch(addresses[choice-1])
