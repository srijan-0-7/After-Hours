"""Checks the basketball relay, crash recovery, validation, static files and records against a stand-in game process.

Run: python -B test_hoops_server.py
Uses a private port and temporary databases. The real tree and records are never opened.
"""
import asyncio, json, os, sys, tempfile, time, urllib.error, urllib.request
from pathlib import Path

PORT = int(os.environ.get('PORT', 8814))
TMP = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
HOST = Path(TMP.name) / 'host.mjs'
HOST.write_text(r"""
import readline from 'node:readline';
const out=o=>process.stdout.write(JSON.stringify(o)+'\n'),here=new Set();
out({t:'log',m:'stand-in host up'});
readline.createInterface({input:process.stdin}).on('line',l=>{const m=JSON.parse(l);
 if(m.t==='open'){here.add(m.c);out({t:'send',c:m.c,d:{t:'hi',c:m.c,pid:process.pid}})}
 if(m.t==='close'){here.delete(m.c);out({t:'send',c:[...here],d:{t:'gone',c:m.c}})}
 if(m.t==='msg'){const d=m.d;
  if(d.t==='all')out({t:'send',c:[...here],d});
  else if(d.t==='crash')process.exit(3);
  else if(d.t==='drop')out({t:'drop',c:m.c});
  else if(d.t==='junk'){process.stdout.write('not json\n');out({t:'nope'});out({t:'send',c:m.c,d:{t:'ok'}})}
  else if(d.t==='win'){out({t:'record',rec:{board:'longest',name:'Host <b>Made',value:14.3,unit:'m',detail:'bank',at:Date.now()}});out({t:'send',c:m.c,d:{t:'ok'}})}
  else if(d.t==='flood'){const pad='x'.repeat(60000);for(let i=0;i<400;i++)out({t:'send',c:m.c,d:{pad}})}
  else out({t:'send',c:m.c,d})}
}).on('close',()=>process.exit(0));
""")
GATE = '--gate' in sys.argv          # the same checks through gate/gate.mjs; without it, the relay in hoops_host.py that takes over when the gate cannot run
os.environ.update(NITA_GATE='1' if GATE else '0', PORT=str(PORT), HOST='127.0.0.1', HOOPS_HOST=str(HOST),
                  NITA_HOOPS_DB=str(Path(TMP.name) / 'hoops.sqlite3'), NITA_TREE_DB=str(Path(TMP.name) / 'tree.sqlite3'))
import hoops_host, hoops_records, server
from websockets.asyncio.client import connect
from websockets.exceptions import ConnectionClosed, InvalidStatus

BASE = f'http://127.0.0.1:{PORT}'


def court(origin=BASE):
    return connect(BASE.replace('http', 'ws') + '/hoops', origin=origin)


async def read(ws, t, limit=6):
    async with asyncio.timeout(limit):
        while True:
            d = json.loads(await ws.recv())
            if d.get('t') == t:
                return d


async def say(ws, t, **kw):
    await ws.send(json.dumps(dict(t=t, **kw)))


async def get(path):
    """Raw request, so that '..' reaches the server unchanged. Returns (status, headers, body)."""
    r, w = await asyncio.open_connection('127.0.0.1', PORT)
    w.write(f'GET {path} HTTP/1.1\r\nHost: 127.0.0.1:{PORT}\r\nAccept-Encoding: gzip\r\n\r\n'.encode())
    async with asyncio.timeout(6):
        raw = await r.read()
    w.close()
    head, _, body = raw.partition(b'\r\n\r\n')
    lines = head.decode().split('\r\n')
    return int(lines[0].split()[1]), dict(l.lower().split(': ', 1) for l in lines[1:]), body


async def relay():
    async with court() as a, court() as b:
        ca, cb = (await read(a, 'hi')), (await read(b, 'hi'))
        assert ca['pid'] == cb['pid'] and ca['c'] != cb['c'], 'one process, separate ids'
        await say(a, 'echo', n=1, text='línea\n2')
        assert (await read(a, 'echo'))['text'] == 'línea\n2'
        await say(b, 'all', n=7)
        assert (await read(a, 'all'))['n'] == (await read(b, 'all'))['n'] == 7
        await say(a, 'junk')
        await read(a, 'ok')
        await b.close()
        assert (await read(a, 'gone'))['c'] == cb['c']
        await say(a, 'drop')
        try:
            await read(a, 'never')
        except ConnectionClosed as e:
            assert e.rcvd.code == 1000
    try:
        async with court('http://evil.example'):
            raise AssertionError('foreign origin accepted')
    except InvalidStatus as e:
        assert e.response.status_code == 403


async def validation():
    for bad in ('[]', '3', 'x', '{"a":NaN}', '{"a":1e999}', '{"a":"' + 'x' * 4096 + '"}', '{"a":' + '[' * 2000 + ']' * 2000 + '}', b'{}'):
        try:
            hoops_host.parse(bad)
        except ValueError:
            continue
        raise AssertionError('accepted ' + str(bad)[:40])
    async with court() as a:
        await read(a, 'hi')
        for bad in ('[]', 'x', '{"t":"echo","a":NaN}', '{"t":"echo","p":"' + 'x' * 5000 + '"}', b'{"t":"echo"}'):
            await a.send(bad)
        await say(a, 'echo', n='good')
        assert (await read(a, 'echo'))['n'] == 'good', 'bad messages are skipped, the next good one passes'
        start = time.monotonic()
        for i in range(800):
            await say(a, 'echo', n=i)
        got = 0
        try:
            async with asyncio.timeout(1.5):
                while True:
                    got += json.loads(await a.recv())['t'] == 'echo'
        except TimeoutError:
            pass
        most = hoops_host.BURST + hoops_host.RATE * (time.monotonic() - start)
        assert 290 <= got <= most, (got, most)
        return got


async def slow():
    async with connect(BASE.replace('http', 'ws') + '/hoops', origin=BASE, max_queue=1, close_timeout=.5) as lazy, court() as b:
        await read(b, 'hi')
        await say(lazy, 'flood')                 # 24 MB towards a client that does not read
        if GATE:
            await read(b, 'gone')                # the process is told that the slow client was dropped
        else:
            for _ in range(60):
                await asyncio.sleep(.1)
                if len(hoops_host.host.clients) == 1:
                    break
            assert len(hoops_host.host.clients) == 1, 'the slow client is dropped'
        await say(b, 'echo', n=2)
        assert (await read(b, 'echo'))['n'] == 2, 'others keep playing'


async def crash():
    async with court() as a, court() as b:
        old = (await read(a, 'hi'))['pid']
        await say(a, 'crash')
        for ws in (a, b):
            assert (await read(ws, 'error'))['code'] == 'host-lost'
            try:
                await ws.recv()
            except ConnectionClosed as e:
                assert e.rcvd.code == 1012
    async with court() as c:
        assert (await read(c, 'hi'))['pid'] != old, 'a new process serves the next player'


async def missing():
    async def code():
        async with court() as a:
            return (await read(a, 'error'))['code']
    host = hoops_host.host
    hoops_host.host = None
    which = hoops_host.shutil.which
    try:
        hoops_host.shutil.which = lambda name: None
        assert await code() == 'no-node'
        hoops_host.shutil.which = which
        os.environ['HOOPS_HOST'] = str(HOST) + '.gone'
        assert await code() == 'no-host'
    finally:
        hoops_host.shutil.which, os.environ['HOOPS_HOST'], hoops_host.host = which, str(HOST), host


async def records():
    s, h, raw = await get('/hoops/records?window=all')
    assert s == 200 and h['cache-control'] == 'no-store' and not any(json.loads(raw)['boards'].values()), 'starts empty'
    async with court() as a:
        await read(a, 'hi')
        await say(a, 'record', rec=dict(board='longest', name='Cheat', value=99))
        await read(a, 'record')                  # the host just echoes it: a client cannot write
        await say(a, 'win')
        await read(a, 'ok')
    for w in hoops_records.WINDOWS:
        rows = json.loads((await get('/hoops/records?window=' + w))[2])['boards']['longest']
        assert [(r['name'], r['value'], r['unit'], r['detail']) for r in rows] == [('Host bMade', 14.3, 'm', 'bank')], rows
    assert (await get('/hoops/records?window=year'))[0] == 400
    r = hoops_records.Records(':memory:')
    now = 1766500000                             # Tuesday 23 December 2025, 19:56 in India
    put = lambda name, value, ago=0, **kw: r.add(dict(board='rush', name=name, value=value, **kw), now - ago)
    assert put('Asha', 20, 9 * 86400) and put('asha', 12, 86400) and put('Asha', 9) and put('Ravi', 10, partner='Asha')
    assert not put('ASHA', 8), 'a worse result on the same day is not kept'
    view = lambda w: [(x['name'], x['value']) for x in r.top(w, now)['boards']['rush']]
    assert view('all') == [('Asha', 20), ('Ravi', 10)] and view('week') == [('asha', 12), ('Ravi', 10)] and view('day') == [('Ravi', 10), ('Asha', 9)], (view('all'), view('week'), view('day'))
    for bad in (None, [], dict(board='x', name='A', value=1), dict(board='rush', name='', value=1), dict(board='rush', name='A', value='9'),
                dict(board='rush', name='A', value=True), dict(board='rush', name='A', value=float('nan')), dict(board='rush', name='A', value=-1), dict(board=[], name='A', value=1)):
        assert not r.add(bad, now), bad
    r.add(dict(board='trick', name="x'); DROP TABLE records;--", value=1, detail="'\n;"), now)
    assert r.top('all', now)['boards']['trick'][0]['name'] == 'x DROP TABLE rec'


async def files():
    for p in ('/basketball/../server.py', '/basketball/../../server.py', '/basketball/%2e%2e/%2e%2e/server.py', '/basketball/..%5c..%5cserver.py',
              '/basketball/..\\..\\server.py', '/basketball//core/config.js', '/basketball/./core/config.js', '/basketball/core/config.js/', '/basketball/core/config.js%00.png',
              '/basketball/CONTRACT.md', '/basketball/tests/run.js', '/basketball/a/tests/run.js', '/basketball/', '/basketball', '/hoops.sqlite3', '/basketball/../cricket/game.js',
              '/basketball_server/host.mjs', '/hoops_host.py'):
        assert (await get(p))[0] == 404, p
    s, h, raw = await get('/basketball/core/config.js')
    assert s == 200 and h['content-type'] == 'application/javascript' and h['cache-control'] == 'no-cache' and h['content-encoding'] == 'gzip'
    for p in ('/', '/cricket/game.js', '/rackets/game.js', '/map.jpg'):
        assert (await get(p))[0] == 200, p


async def run():
    app = asyncio.create_task(server.run())
    await asyncio.sleep(.4)
    if app.done():
        return await app
    for test in (records, relay, validation, slow, crash, files) if GATE else (records, relay, validation, slow, crash, missing, files):
        t = time.monotonic()
        note = await test()
        print(f'{test.__name__} OK {time.monotonic() - t:.2f} s', '' if note is None else f'({note} of 800 burst messages passed)', flush=True)
    if not GATE:
        proc = hoops_host.host.proc
        proc.stdin.close()
        await asyncio.wait_for(proc.wait(), 5)
    app.cancel()
    await asyncio.gather(app, return_exceptions=True)

asyncio.run(run())
if hoops_records.store:
    hoops_records.store.db.close()
TMP.cleanup()
