"""/cricket WebSockets and the authoritative cricket processes (cricket_server/host.mjs). The relay itself is hoops_host.Host.

Rooms are spread over up to WORKERS processes, so one processor core is never the limit. A process starts when the ones before it are
filling up. The first letter of a room code names the process that has the room, so whoever has the code reaches the right one.
"""
import os
import hoops_host, cricket_records

CHARS = 'BCDFGHJKMNPQRSTVWXYZ23456789'                   # CODE_CHARS in site/basketball/net/protocol.js
WORKERS = max(1, min(8, int(os.environ.get('CRICKET_WORKERS') or min(4, max(1, (os.cpu_count() or 2) // 3)))))
FILL = 50                                               # players on one process before the next one is used


class Host(hoops_host.Host):
    tag, game, place = 'cricket', 'cricket', 'pitch'
    script_env, script = 'CRICKET_HOST', 'cricket_server/host.mjs'

    def __init__(self, n=0):
        super().__init__()
        self.env = {'CRICKET_WORKER': f'{n}/{WORKERS}'}

    def store(self):
        return cricket_records.get()


class Pool(Host):
    def __init__(self):
        super().__init__()
        self.hosts = [Host(n) for n in range(WORKERS)]

    def route(self, d, on):
        if d is None:
            return None                                  # the first message decides
        if d.get('t') in ('join', 'resume') and isinstance(d.get('code'), str):
            code = d['code'].strip().upper()[:1]
            if code and code in CHARS:
                return self.hosts[CHARS.index(code) % WORKERS]
        if on:
            return on
        return next((h for h in self.hosts if len(h.clients) < FILL), None) or min(self.hosts, key=lambda h: len(h.clients))


host = None


async def session(ws):
    global host
    if host is None:
        host = Pool()
    await host.session(ws)
