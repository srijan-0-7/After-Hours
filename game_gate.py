"""Runs gate/gate.mjs, the fast front door, and stores the records its matches report. Without Node, server.py serves everything itself.

NITA_GATE=0 switches it off."""
import asyncio, atexit, json, os, shutil, sqlite3, subprocess, time
from pathlib import Path
import cricket_records, hoops_records, rackets_records

SCRIPT = Path(__file__).parent / 'gate' / 'gate.mjs'
STORES = {'cricket': cricket_records, 'basketball': hoops_records, 'rackets': rackets_records}


class Gate:
    def __init__(self, host, port, back):
        self.env = {**os.environ, 'GATE_HOST': host, 'GATE_PORT': str(port), 'GATE_BACK': str(back)}
        self.proc = self.ready = None

    async def start(self):
        """True once the public port is open."""
        node = shutil.which('node')
        if os.environ.get('NITA_GATE') == '0' or not node or not SCRIPT.is_file():
            return False
        try:
            proc = self.proc = await asyncio.create_subprocess_exec(node, str(SCRIPT), env=self.env, limit=4 * 1024 * 1024,
                stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.PIPE, creationflags=getattr(subprocess, 'CREATE_NO_WINDOW', 0))
        except OSError:
            return False
        popen = proc._transport.get_extra_info('subprocess')
        atexit.register(popen.kill)
        self.ready = asyncio.get_running_loop().create_future()
        self.reader = asyncio.create_task(self.read(proc, popen))
        try:
            return await asyncio.wait_for(asyncio.shield(self.ready), 10)
        except TimeoutError:
            proc.kill()
            return False

    async def read(self, proc, popen):
        while line := await proc.stdout.readline():
            try:
                d = json.loads(line)
                if d['t'] == 'ready':
                    self.ready.done() or self.ready.set_result(True)
                elif d['t'] == 'record':
                    STORES[d['game']].get().add(d['rec'])
                elif d['t'] == 'log':
                    print(d['m'], flush=True)
            except (ValueError, TypeError, KeyError, sqlite3.Error) as e:
                print('gate: bad line', repr(e), line[:120], flush=True)
        await proc.wait()
        atexit.unregister(popen.kill)
        self.ready.done() or self.ready.set_result(False)

    async def keep(self):
        """Start it again after a crash. Returns when it cannot be kept running."""
        starts = []
        while True:
            await self.reader
            print('gate: ended, starting again', flush=True)
            now = time.monotonic()
            starts = [t for t in starts if now - t < 30] + [now]
            if len(starts) > 5 or not await self.start():
                return
