"""Campus chat: one channel for everyone connected to this server, in any mode and any room.

Kept in memory only: the last HISTORY lines are sent to whoever joins, and nothing is written to disk.
Room, Nearby and Party chat stay in server.py rooms; this is the open-world channel above them.
"""
import asyncio, json, re, secrets, time
import stats
from collections import deque
from websockets.exceptions import ConnectionClosed
from websockets.asyncio.server import broadcast

HISTORY = 40
GAP = 1.0            # seconds between lines from one connection
BURST = (5, 15.0)    # at most 5 lines in any 15 seconds


def clean_name(v):
    return re.sub(r'[^a-zA-Z0-9 _-]', '', str(v or ''))[:16].strip()


def clean_text(v):
    if not isinstance(v, str):
        raise ValueError('Expected text.')
    text = ' '.join(''.join(c for c in v if c.isprintable() or c.isspace()).split())[:180]
    if not text:
        raise ValueError('Say something first.')
    if re.search(r'https?://|www\.|(.)\1{11}', text, re.I):
        raise ValueError('Links and long repeats are not allowed in campus chat.')
    return text


class Campus:
    def __init__(self):
        self.peers = {}
        self.history = deque(maxlen=HISTORY)

    def send(self, socks, t, **data):
        broadcast(list(socks), json.dumps(dict(t=t, **data), separators=(',', ':')))

    def online(self):
        self.send(self.peers, 'online', n=len(self.peers))

    async def session(self, ws):
        me = dict(name='Guest ' + secrets.token_hex(2), sent=deque())
        self.peers[ws] = me
        try:
            self.send([ws], 'hist', lines=list(self.history), n=len(self.peers), name=me['name'])
            self.online()
            async for raw in ws:
                try:
                    d = json.loads(raw)
                except (ValueError, RecursionError):   # not JSON, or nested too deeply
                    continue
                if not isinstance(d, dict):
                    continue
                if d.get('op') == 'name':
                    me['name'] = clean_name(d.get('name')) or me['name']
                    self.send([ws], 'name', name=me['name'])
                elif d.get('op') == 'here':
                    stats.quietly('here', ws, me['name'], d)
                elif d.get('op') == 'say':
                    now = time.monotonic()
                    q = me['sent']
                    while q and now - q[0] > BURST[1]:
                        q.popleft()
                    if q and now - q[-1] < GAP or len(q) >= BURST[0]:
                        self.send([ws], 'err', text='Slow down a little.')
                        continue
                    try:
                        text = clean_text(d.get('text'))
                    except ValueError as e:
                        self.send([ws], 'err', text=str(e))
                        continue
                    q.append(now)
                    line = dict(name=me['name'], text=text, at=int(time.time()))
                    self.history.append(line)
                    self.send(self.peers, 'msg', **line)
        except ConnectionClosed:
            pass
        finally:
            self.peers.pop(ws, None)
            stats.quietly('gone', ws)
            self.online()
