"""The whole server behind the gate: pages, campus sockets, rooms, refusals, and what happens when a process dies.
Run: python -B test_gate.py"""
import asyncio, hashlib, json, os, socket, subprocess, sys, tempfile, urllib.error, urllib.request
from pathlib import Path
from websockets.asyncio.client import connect
from websockets.exceptions import ConnectionClosed, InvalidStatus

HERE = Path(__file__).parent


async def until(ws, *kinds):
    while True:
        d = json.loads(await asyncio.wait_for(ws.recv(), 10))
        if d['t'] in kinds:
            return d


def children(pid):
    if os.name != 'nt':
        rows = [l.split(None, 2) for l in subprocess.run(['ps', '-eo', 'pid=,ppid=,args='], capture_output=True, text=True).stdout.splitlines()]
        return [(int(r[0]), r[2]) for r in rows if len(r) == 3 and int(r[1]) == pid]
    out = subprocess.run(['powershell', '-NoProfile', '-Command', f'Get-CimInstance Win32_Process -Filter "ParentProcessId={pid}" | % {{ "$($_.ProcessId) $($_.CommandLine)" }}'], capture_output=True, text=True).stdout
    return [(int(l.split()[0]), l) for l in out.splitlines() if l.strip()]


async def main():
    tmp = tempfile.mkdtemp()
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        port = s.getsockname()[1]
    env = {**os.environ, 'PORT': str(port), 'HOST': '127.0.0.1', 'CRICKET_WORKERS': '2', **{f'NITA_{k}_DB': os.path.join(tmp, k + '.sqlite3') for k in ('TREE', 'HOOPS', 'CRICKET', 'RACKETS')}}
    server = subprocess.Popen([sys.executable, '-B', '-u', 'server.py'], cwd=HERE, env=env, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    web, ws, me = f'http://127.0.0.1:{port}', f'ws://127.0.0.1:{port}', {'Origin': f'http://127.0.0.1:{port}'}
    get = lambda p: asyncio.to_thread(lambda: urllib.request.urlopen(web + p, timeout=10).read())
    say = lambda s, **d: s.send(json.dumps(d))
    try:
        for _ in range(60):
            try:
                await get('/')
                break
            except OSError:
                await asyncio.sleep(.2)
        for name in ('world.json', 'three.js'):          # passed through whole, many at once
            got = await asyncio.gather(*[get('/' + name) for _ in range(12)])
            assert {hashlib.sha256(g).digest() for g in got} == {hashlib.sha256((HERE / 'site' / name).read_bytes()).digest()}, name
        for bad in ('/server.py', '/../server.py', '/cricket/tests/physics.test.mjs', '/rackets/tests/lib.mjs'):
            try:
                await get(bad)
                raise AssertionError(bad)
            except urllib.error.HTTPError as e:
                assert e.code == 404
        assert json.loads(await get('/rackets/records?window=week'))['boards']['tt_rally'] == []
        assert b'CampusRackets' in await get('/rackets/bridge.js')
        for path in ('/cricket', '/hoops', '/rackets', '/live'):     # another site's page may not connect
            try:
                await connect(ws + path, additional_headers={'Origin': 'http://example.com'})
                raise AssertionError(path)
            except InvalidStatus as e:
                assert e.response.status_code == 403
        live = await connect(ws + '/live', additional_headers=me)
        await say(live, room='TEST', name='Walker')
        assert (await until(live, 'hello'))['room'] == 'TEST'
        chat = await connect(ws + '/campus', additional_headers=me)
        await chat.send('[' * 60000)                     # nested too deeply: ignored, the chat stays open
        await say(chat, op='name', name='Talker')
        assert (await until(chat, 'name'))['name'] == 'Talker'
        for path in ('/cricket', '/hoops', '/rackets'):
            a, b, x = [await connect(ws + path, additional_headers=me) for _ in range(3)]
            await say(a, t='create', v=1, name='Host', sport='bad')
            code = (await until(a, 'joined', 'error'))['code']
            await say(b, t='join', v=1, code=code.lower(), name='Guest', sport='bad')
            assert (await until(b, 'joined', 'error')).get('code') == code
            await x.send('{"t":"p","c":1},"c":1,"d":{"t":"leave"}')   # not JSON: must not reach the process as somebody else
            await x.send('not json\n{"t":"close","c":1}')
            await say(a, t='ready', v=True)
            await say(b, t='ready', v=True)
            await until(a, 'start')
            await until(b, 'start')
            await until(a, 's')
            if path == '/cricket':
                gate = next(p for p, l in children(server.pid) if 'gate.mjs' in l)
                for p, l in children(gate):
                    if 'cricket_server' in l:
                        os.kill(p, 9)
                assert (await until(a, 'error'))['code'] == 'host-lost'
                again = await connect(ws + path, additional_headers=me)
                await say(again, t='create', v=1, name='Again')
                assert (await until(again, 'joined', 'error'))['t'] == 'joined'
        os.kill(gate, 9)                                 # the gate itself dies: back within seconds
        for _ in range(50):
            try:
                await get('/')
                break
            except OSError:
                await asyncio.sleep(.2)
        else:
            raise AssertionError('the gate did not come back')
        again = await connect(ws + '/cricket', additional_headers=me)
        await say(again, t='create', v=1, name='Again')
        assert (await until(again, 'joined', 'error'))['t'] == 'joined'
    finally:
        server.kill()
        out = server.communicate()[0].decode(errors='replace')
        print(out[-1500:])
    await asyncio.sleep(1.5)
    with socket.socket() as s:
        assert s.connect_ex(('127.0.0.1', port)), 'the gate outlived the server'
    print('gate: pages, sockets, refusals, a dead match process and a dead gate ok')

asyncio.run(main())
