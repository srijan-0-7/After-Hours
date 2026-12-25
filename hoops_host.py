"""Relay between /hoops WebSockets and the one authoritative basketball process (Node), over newline-delimited JSON.

Python -> node  {"t":"open","c":id}  {"t":"msg","c":id,"d":{...}}  {"t":"close","c":id}
node -> Python  {"t":"send","c":id|[ids],"d":{...}}  {"t":"drop","c":id}  {"t":"record","rec":{...}}  {"t":"log","m":"..."}

The process starts with the first player and is started again after a crash. HOOPS_HOST overrides the script path.
"""
import asyncio, atexit, itertools, json, os, shutil, sqlite3, subprocess, time
from collections import deque
from pathlib import Path
from websockets.asyncio.server import broadcast
from websockets.exceptions import ConnectionClosed
import hoops_records

HERE = Path(__file__).parent
MAX_MESSAGE = 4096
RATE, BURST = 150, 300           # messages a second from one client, and how many may arrive at once
MAX_CLIENTS = 128
SLOW = 256 * 1024                # unsent bytes before a client is too slow to keep
SEND = b'{"t":"send","c":'
STUCK = 4 * 1024 * 1024          # unread bytes before the host process counts as hung
RESPAWNS = 5                     # starts allowed in any 30 seconds


def dumps(d):
    return json.dumps(d, separators=(',', ':'), allow_nan=False)


def parse(raw):
    """One client message: a small, finite JSON object. Raises ValueError otherwise."""
    if not isinstance(raw, str) or len(raw) > MAX_MESSAGE or len(raw.encode('utf-8', 'surrogatepass')) > MAX_MESSAGE:
        raise ValueError('size')
    if raw.count('[') + raw.count('{') > 400:      # Python's own depth limit differs between systems
        raise ValueError('depth')
    try:
        d = json.loads(raw)
        if not isinstance(d, dict):
            raise ValueError('object')
        return d, dumps(d)       # allow_nan=False also refuses NaN and 1e999, which Node could not read
    except RecursionError:
        raise ValueError('depth') from None


class Host:
    """One game's relay. The class values are basketball's; cricket_host.py overrides them."""
    tag, game, place = 'hoops', 'basketball', 'court'
    script_env, script = 'HOOPS_HOST', 'basketball_server/host.mjs'

    env = None                   # extra environment for the process

    def store(self):
        return hoops_records.get()

    def __init__(self):
        self.clients = {}        # id -> (socket, the process it is playing on)
        self.ids = itertools.count(1)
        self.proc = None
        self.starts = deque()
        self.lock = asyncio.Lock()
        self.tasks = set()

    def task(self, coro):
        t = asyncio.create_task(coro)
        self.tasks.add(t)
        t.add_done_callback(self.tasks.discard)

    async def ensure(self):
        """Start the process if it is not running. Returns None, or an (code, text) error for the player."""
        async with self.lock:
            if self.proc and self.proc.returncode is None:
                return
            node = shutil.which('node')
            script = Path(os.environ.get(self.script_env) or HERE / self.script)
            if not node:
                return 'no-node', f'Online {self.game} needs Node.js on the computer that runs the server. Solo play works without it.'
            if not script.is_file():
                return 'no-host', f'The {self.game} server files are missing. Solo play works without them.'
            now = time.monotonic()
            while self.starts and now - self.starts[0] > 30:
                self.starts.popleft()
            if len(self.starts) >= RESPAWNS:
                return 'host-down', f'The {self.game} server keeps stopping. Try again in a minute.'
            self.starts.append(now)
            try:
                proc = await asyncio.create_subprocess_exec(node, str(script), cwd=HERE, limit=4 * 1024 * 1024,
                    stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.PIPE,
                    env={**os.environ, **(self.env or {})}, creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
            except OSError as e:
                print(self.tag + ': could not start', e, flush=True)
                return 'no-node', f'The {self.game} server could not start on this computer. Solo play still works.'
            popen = proc._transport.get_extra_info('subprocess')
            atexit.register(popen.kill)
            self.proc = proc
            self.task(self.read(proc, popen))
            self.task(self.errors(proc))

    def write(self, line):
        proc = self.proc
        if not proc or proc.returncode is not None or proc.stdin.is_closing():
            return
        if proc.stdin.transport.get_write_buffer_size() > STUCK:
            print(self.tag + ': host stopped reading, restarting it', flush=True)
            proc.kill()
            return
        proc.stdin.write(line.encode() + b'\n')

    async def errors(self, proc):
        while chunk := await proc.stderr.read(4096):
            print(self.tag + ':', chunk.decode(errors='replace').rstrip(), flush=True)

    async def read(self, proc, popen):
        n = 0
        try:
            while True:
                try:
                    line = await proc.stdout.readline()
                except ValueError:                       # a line over the limit was discarded
                    continue
                if not line:
                    break
                try:
                    if not self.forward(line):
                        self.handle(json.loads(line))
                except (ValueError, TypeError, KeyError, sqlite3.Error) as e:
                    print(self.tag + ': bad line from host:', repr(e), line[:120], flush=True)
                n += 1
                if n % 32 == 0:
                    await asyncio.sleep(0)               # readline does not yield while lines are buffered
        finally:
            if proc.returncode is None:
                popen.kill()
            await proc.wait()
            atexit.unregister(popen.kill)
            if self.proc is proc:
                self.proc = None
            for c, (ws, on) in list(self.clients.items()):
                if on is not proc:
                    continue
                del self.clients[c]
                self.task(self.refuse(ws, 'host-lost', f'The {self.game} server restarted. Join again to keep playing.', 1012))

    def forward(self, line):
        """The common case, a message for one client: passed on as it is, without decoding it."""
        if not line.startswith(SEND):
            return False
        i = line.find(b',"d":', len(SEND), len(SEND) + 24)
        if i < 0 or not line[len(SEND):i].isdigit():
            return False
        on = self.clients.get(int(line[len(SEND):i]))
        if on:
            self.deliver([on[0]], line[i + 5:line.rindex(b'}')].decode())
        return True

    def deliver(self, sockets, text):
        out = []
        for ws in sockets:
            if ws.transport.get_write_buffer_size() > SLOW:
                ws.transport.abort()                     # its session ends and tells the host
            else:
                out.append(ws)
        if out:
            broadcast(out, text)

    def handle(self, d):
        t = d['t']
        if t == 'send':
            ids = d['c'] if isinstance(d['c'], list) else [d['c']]
            self.deliver([self.clients[i][0] for i in ids if i in self.clients], dumps(d['d']))
        elif t == 'drop':
            if d['c'] in self.clients:
                self.task(self.clients[d['c']][0].close(1000, 'Left the ' + self.place))
        elif t == 'record':
            self.store().add(d['rec'])
        elif t == 'log':
            print(self.tag + ':', str(d.get('m'))[:500], flush=True)

    async def refuse(self, ws, code, text, close=1011):
        try:
            await ws.send(dumps(dict(t='error', code=code, text=text)))
            await ws.close(close, code)
        except ConnectionClosed:
            pass

    async def enter(self, ws):
        """Tell the process about a client. Returns its id, or None after telling the client what is wrong."""
        if len(self.clients) >= MAX_CLIENTS:
            return await self.refuse(ws, 'full', f'Every {self.place} is busy. Try again soon.', 1013)
        problem = await self.ensure()
        if problem:
            return await self.refuse(ws, *problem)
        c = next(self.ids)
        self.clients[c] = ws, self.proc
        self.write('{"t":"open","c":%d}' % c)
        return c

    def leave(self, c):
        if self.clients.pop(c, None):
            self.write('{"t":"close","c":%d}' % c)

    def route(self, d, on):
        """The Host that should take this message, given the one the client is on (or None)."""
        return self

    async def session(self, ws):
        on = self.route(None, None)
        c = await on.enter(ws) if on else None
        if on and c is None:
            return
        tokens, last, strikes = BURST, time.monotonic(), 0
        try:
            async for raw in ws:
                if on and c not in on.clients:
                    break
                now = time.monotonic()
                tokens, last = min(BURST, tokens + (now - last) * RATE), now
                try:
                    if tokens < 1:
                        raise ValueError('rate')
                    tokens -= 1
                    d, text = parse(raw)
                except ValueError:
                    strikes += 1
                    if strikes > 600:
                        await ws.close(1008, 'Too many bad messages')
                        break
                    continue
                to = self.route(d, on)
                if to is not on:
                    if on:
                        on.leave(c)
                    on, c = to, await to.enter(ws)
                    if c is None:
                        break
                on.write('{"t":"msg","c":%d,"d":%s}' % (c, text))
        except ConnectionClosed:
            pass
        finally:
            if on and c is not None:
                on.leave(c)


host = None


async def session(ws):
    global host
    if host is None:
        host = Host()
    await host.session(ws)
