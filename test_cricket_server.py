"""Cricket rooms spread over several processes: right process for a code, moving between them, and a crash that only hurts its own rooms.
Run: python -B test_cricket_server.py"""
import asyncio, json, os, tempfile
os.environ['NITA_CRICKET_DB'] = os.path.join(tempfile.mkdtemp(), 'c.sqlite3')
os.environ['CRICKET_WORKERS'] = '3'
import cricket_host
from websockets.asyncio.client import connect
from websockets.asyncio.server import serve

cricket_host.FILL = 2                                   # two players a process, so three are needed quickly


async def until(ws, *kinds):
    while True:
        d = json.loads(await asyncio.wait_for(ws.recv(), 10))
        if d['t'] in kinds:
            return d


async def main():
    async with serve(cricket_host.session, '127.0.0.1', 0) as server:
        url = 'ws://127.0.0.1:%d' % server.sockets[0].getsockname()[1]
        say = lambda ws, **d: ws.send(json.dumps(d))
        owners, codes = [], []
        for _ in range(6):
            ws = await connect(url)
            await say(ws, t='create', v=1, name='Host')
            codes.append((await until(ws, 'joined', 'error'))['code'])
            owners.append(ws)
        used = [cricket_host.CHARS.index(c[0]) % 3 for c in codes]
        assert used == [0, 0, 1, 1, 2, 2], used
        guests = []
        for c in codes:                                  # a guest reaches the room whichever process has it, also with a sloppy code
            g = await connect(url)
            await say(g, t='join', v=1, code=' ' + c.lower(), name='Guest')
            d = await until(g, 'joined', 'error')
            assert d['t'] == 'joined' and d['code'] == c, d
            guests.append(g)
        await say(guests[0], t='leave')                  # the same connection moves to a room on another process
        await say(guests[5], t='leave')
        await asyncio.sleep(.2)
        await say(guests[0], t='join', v=1, code=codes[5], name='Mover')
        d = await until(guests[0], 'joined', 'error')
        assert d['t'] == 'joined' and d['code'] == codes[5], d
        await say(guests[5], t='join', v=1, code='B' * 6, name='x')
        assert (await until(guests[5], 'joined', 'error'))['code'] == 'no-room'
        for a, b in ((owners[1], guests[1]), (owners[2], guests[2])):
            await say(a, t='ready', v=True); await say(b, t='ready', v=True)
            await until(a, 'start'); await until(b, 'start')
        cricket_host.host.hosts[0].proc.kill()           # one process dies
        assert (await until(owners[1], 'error'))['code'] == 'host-lost'
        assert (await until(owners[2], 's'))['k'] >= 0   # the others play on
        again = await connect(url)
        await say(again, t='create', v=1, name='Again')
        assert (await until(again, 'joined'))['code']
        assert sum(len(h.clients) for h in cricket_host.host.hosts) == 9
        for ws in owners + guests + [again]:
            await ws.close()
        await asyncio.sleep(.3)
        assert not any(h.clients for h in cricket_host.host.hosts)
        for h in cricket_host.host.hosts:
            if h.proc:
                h.proc.kill()
    print('cricket server: 6 rooms on 3 processes, moving, a crash and a restart ok')

asyncio.run(main())
