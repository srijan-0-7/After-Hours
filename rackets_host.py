"""/rackets WebSockets and the authoritative table tennis and badminton processes (rackets_server/host.mjs).

Rooms are spread over processes exactly as in cricket_host.py: the first letter of a room code names the process that has the room.
"""
import cricket_host, rackets_records
from cricket_host import WORKERS


class Host(cricket_host.Host):
    tag, game, place = 'rackets', 'racket', 'court'
    script_env, script = 'RACKETS_HOST', 'rackets_server/host.mjs'

    def __init__(self, n=0):
        super().__init__(n)
        self.env = {'RACKETS_WORKER': f'{n}/{WORKERS}'}

    def store(self):
        return rackets_records.get()


class Pool(cricket_host.Pool):
    def __init__(self):
        super().__init__()
        self.hosts = [Host(n) for n in range(WORKERS)]


host = None


async def session(ws):
    global host
    if host is None:
        host = Pool()
    await host.session(ws)
