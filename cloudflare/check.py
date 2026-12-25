"""Checks a running Cloudflare copy: pages, refusals, chat, the Tree, shared worlds, an arcade match and online rooms.
Run: python -B cloudflare/check.py http://127.0.0.1:8795          Writes one test message to the Tree and removes it again, so use it on a local copy."""
import asyncio, json, secrets, sys, urllib.error, urllib.request
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from websockets.asyncio.client import connect
from websockets.exceptions import ConnectionClosed, InvalidStatus
URL = sys.argv[1].rstrip('/')


def get(path, **h):
    try:
        with urllib.request.urlopen(urllib.request.Request(URL + path, headers={'User-Agent': 'check', **h})) as r: return r.status, dict(r.headers), r.read()
    except urllib.error.HTTPError as e: return e.code, dict(e.headers), b''


open_ = lambda path, origin=URL: connect(URL.replace('http', 'ws', 1) + path, origin=origin, max_size=2 ** 22)
say = lambda w, **d: w.send(json.dumps(d))


async def until(w, test, wait=10):
    async with asyncio.timeout(wait):
        while True:
            d = json.loads(await w.recv())
            if test(d): return d
kind = lambda t: lambda d: d.get('t') == t


async def pages():
    s, h, b = await asyncio.to_thread(get, '/'); assert s == 200 and b'duel.js"></script>' in b and b'<!--duel-->' not in b
    for p in ('/look/look.js', '/cricket/net/client.js', '/tiles/t_0_0.txt', '/look/venues.bin', '/look/app.webmanifest'): assert (await asyncio.to_thread(get, p))[0] == 200, p
    assert (await asyncio.to_thread(get, '/tiles/t_0_0.txt'))[2][:2] == b'\x1f\x8b'
    for p in ('/server.py', '/tree.sqlite3', '/basketball/tests/ai.test.mjs', '/nothing'): assert (await asyncio.to_thread(get, p))[0] == 404, p
    for g in ('hoops', 'cricket', 'rackets'):
        for w in ('all', 'day', 'week'): d = json.loads((await asyncio.to_thread(get, f'/{g}/records?window={w}'))[2]); assert d['window'] == w and d['boards']
        assert (await asyncio.to_thread(get, f'/{g}/records?window=x'))[0] == 400
    for p in ('/live', '/hoops'):
        try:
            async with open_(p, 'https://elsewhere.example'): raise AssertionError('foreign page was let in')
        except InvalidStatus as e: assert e.response.status_code == 403
    return 'pages, private files, records and foreign pages'


async def chat():
    async with open_('/campus') as a, open_('/campus') as b:
        await until(a, kind('hist')); await until(b, kind('hist')); await say(a, op='name', name='Asha <b>'); assert (await until(a, kind('name')))['name'] == 'Asha b'
        await say(a, op='say', text='  hello   there '); assert (await until(b, kind('msg')))['text'] == 'hello there'
        await say(a, op='say', text='again'); assert 'Slow' in (await until(a, kind('err')))['text']; await asyncio.sleep(1.1)
        await say(a, op='say', text='see www.x.y'); assert 'Links' in (await until(a, kind('err')))['text']
    return 'campus chat'


async def tree():
    async with open_('/tree') as a, open_('/tree') as b:
        for w in (a, b): await say(w, key=secrets.token_hex(24)); await until(w, lambda d: 'notes' in d)
        body = 'Check ' + secrets.token_hex(4); await say(a, op='add', kind=2, body=body, anon=False, author='Asha', branch='CSE')
        i = (await until(a, lambda d: d.get('ok') == 'add'))['new']; n = next(n for n in (await until(b, lambda d: any(n['id'] == i for n in d.get('notes', []))))['notes'] if n['id'] == i)
        assert n['body'] == body and n['author'] == 'Asha' and not n['mine']
        await say(b, op='vote', id=i, vote=1); await until(a, lambda d: any(n['id'] == i and n['votes'] == [0, 1, 0] for n in d.get('notes', [])))
        await asyncio.sleep(.3); await say(b, op='remove', id=i); assert (await until(b, lambda d: 'error' in d))['error'] == 'That action is unavailable.'
        await say(a, op='add', kind=2, body='Second', anon=True, branch='CSE'); assert 'Wait 30' in (await until(a, lambda d: 'error' in d))['error']
        await asyncio.sleep(.3); await say(a, op='remove', id=i); await until(b, lambda d: 'notes' in d and all(n['id'] != i for n in d['notes']))
    return 'the Tree'


async def join(w, room, **k): await say(w, t='hello', room=room, **k); return (await until(w, kind('hello')))['i']


async def duel():
    async with open_('/live') as a, open_('/live') as b:
        room = secrets.token_hex(5).upper(); ids = [await join(a, room), await join(b, room)]; await say(a, t='queue', k='duel'); await say(b, t='queue', k='duel'); m = (await until(a, lambda d: d.get('matches')))['matches'][0]
        for w in (a, b): await say(w, t='ready', mid=m['id'])
        if b'streamCabinets=' in (await asyncio.to_thread(get, '/duel.js'))[2][:200]:
            await until(a, kind('rally')); await say(b, t='leave', mid=m['id']); await until(a, kind('end')); return 'an arcade match'
        await until(a, kind('rally')); await say(a, t='duelInput', mid=m['id'], mask=5); q = m['ids'].index(ids[0]); n = 0; t0 = None; loop = asyncio.get_running_loop()
        seen = False
        while n < 90:
            d = await until(b, kind('duelFrame')); t0 = t0 or loop.time(); n += d['count']; seen |= d['held'][q] == 5
        fps = n / (loop.time() - t0); assert seen and 26 < fps < 36, fps
        await say(a, t='duelDone', mid=m['id'], winner=0); await say(b, t='duelDone', mid=m['id'], winner=0); assert (await until(a, kind('end')))['winners'] == [m['ids'][0]]
    return f'a duel, {fps:.1f} frames a second'


async def back():
    room = secrets.token_hex(5).upper(); a = await open_('/live'); b = await open_('/live')
    await say(a, t='hello', room=room); h = await until(a, kind('hello')); await join(b, room); await say(a, t='queue', k='tt'); await say(b, t='queue', k='tt'); m = (await until(b, lambda d: d.get('matches')))['matches'][0]
    a.transport.abort(); await asyncio.sleep(1)                                 # the line drops without a goodbye
    async with open_('/live') as c:
        await say(c, t='hello', room=room, resume=h['key']); await until(c, kind('resumed')); r = await until(c, kind('roster')); assert r['matches'][0]['id'] == m['id'] and h['i'] in [p['id'] for p in r['players']], r
        async with open_('/live') as x: await say(x, t='hello', room=room, resume='wrong'); await until(x, kind('expired'))
    await until(b, kind('end')); await b.close()                                # a real goodbye still ends the match
    return 'a seat kept through a dropped line'


async def world():
    async with open_('/live') as a, open_('/live') as b:
        room = secrets.token_hex(5).upper(); await join(a, room); await join(b, room); await say(a, t='worldJoin', k='creative'); s = await until(a, kind('svSync')); rows = [[571, 80, 1200, 'stone', 1]]
        await say(a, t='blocks', mid=s['mid'], batch=rows); await asyncio.sleep(.3); await say(b, t='worldJoin', k='creative'); assert (await until(b, kind('blocks')))['batch'] == rows
        await say(a, t='move', v=[1, 2, 3, 4]); await until(b, lambda d: d.get('t') == 'positions' and [1, 2, 3, 4] in d['v'].values())
    return 'a shared world and positions'


async def online(path, **more):
    async with open_(path) as a, open_(path) as b:
        await say(a, t='create', v=1, name='A', mode=more.pop('mode'), **more); j = await until(a, lambda d: d.get('t') in ('joined', 'error')); assert j['t'] == 'joined', j
        await say(b, t='join', v=1, name='B', code=j['code'], **more); k = await until(b, lambda d: d.get('t') in ('joined', 'error')); assert k['t'] == 'joined', k
        for w in (a, b): await say(w, t='ready', v=True)
        first = await until(b, lambda d: d.get('t') not in ('joined', 'room')); assert first['t'] != 'error', first; n = 0; t0 = None; loop = asyncio.get_running_loop(); late = 0; was = 0; seen = {}
        async with asyncio.timeout(20):
            while not t0 or loop.time() - t0 < 5:
                d = json.loads(await b.recv()); now = loop.time(); seen[d['t']] = seen.get(d['t'], 0) + 1
                if d['t'] == 's': t0 = t0 or now; n += 1; late = max(late, now - was if was else 0); was = now
        assert n > 80, seen
    return f'{path} {more.get("sport", "")} {n / 5:.1f} updates a second, longest gap {late * 1000:.0f} ms'


async def main():
    jobs = [pages(), chat(), tree(), duel(), back(), world(), online('/hoops', mode='rivalry'), online('/cricket', mode='duel'), online('/rackets', mode='match', sport='tt'), online('/rackets', mode='match', sport='bad')]
    bad = 0
    for r in await asyncio.gather(*jobs, return_exceptions=True): bad += isinstance(r, BaseException); print('OK  ' if not isinstance(r, BaseException) else 'BAD ', repr(r) if isinstance(r, BaseException) else r)
    raise SystemExit(bad > 0)
asyncio.run(main())
