"""Keeps one complete game online, from a released copy that work in progress cannot touch.

python -B host.py             run and watch it (Keep-Hosted.cmd does this)
python -B host.py publish     copy the project as it is now into the spare slot, test it on another port, then switch to it
python -B host.py status      what is online

Two slots, .live/a and .live/b, hold the code. .live/current names the one in use. A new version that does not answer never goes online,
and one that stops answering soon after the switch is replaced by the previous version. Databases, ROMs and node_modules stay in the project.
"""
import json, os, shutil, socket, subprocess, sys, time, urllib.request
from pathlib import Path

HOME = Path(__file__).resolve().parent
LIVE = HOME / '.live'
PORT = int(os.environ.get('CABINET_PORT', 8790))
SPARE = PORT + 9
FOLDERS = ('site', 'websockets', 'cricket_server', 'basketball_server', 'rackets_server', 'gate')
PATHS = ('/', '/world.json', '/look/look.js', '/look/life.js', '/look/venues.js', '/look/venues.bin', '/basketball/render/fit.js', '/basketball/ui/touch.js', '/look/ui.css', '/cricket/assets/fonts/silkscreen-latin-700-normal.woff2', '/cricket/bridge.js', '/cricket/records', '/hoops/records', '/rackets/bridge.js', '/rackets/records', '/duel.js', '/three.js', '/cricket/render/wear.js', '/cricket/systems/audio-worker.js', '/look/wild.js', '/look/wear.js', '/look/who.js', '/look/who.css', '/look/pad.js', '/look/pad.css', '/look/pool.js', '/look/gym.js', '/look/gym-room.js', '/look/gym-kit.js', '/look/gym-signs.js', '/look/gym-body.js', '/look/gym-work.js', '/look/gym.css', '/look/app.webmanifest')
FLAGS = getattr(subprocess, 'CREATE_NO_WINDOW', 0)


def say(*a):
    line = time.strftime('%Y-%m-%d %H:%M:%S ') + ' '.join(map(str, a))
    print(line, flush=True)
    LIVE.mkdir(exist_ok=True)
    with open(LIVE / 'host.log', 'a', encoding='utf8') as f:
        f.write(line + '\n')


def current():
    try:
        name = (LIVE / 'current').read_text().strip()
        return name if name in ('a', 'b') and (LIVE / name / 'server.py').is_file() else None
    except OSError:
        return None


def choose(name):
    (LIVE / 'current.new').write_text(name)
    os.replace(LIVE / 'current.new', LIVE / 'current')


def answers(port, paths=('/',), limit=5):
    for p in paths:
        try:
            with urllib.request.urlopen(f'http://127.0.0.1:{port}{p}', timeout=limit) as r:
                if r.status != 200 or not r.read(1):
                    return False
        except (OSError, ValueError):
            return False
    return True


def start(slot, port, test=False, public=False):
    """`public` leaves the arcade games out: their files may not be handed to other people."""
    env = {**os.environ, 'CABINET_PORT': str(port), 'NITA_HOME': str(HOME), 'PYTHONIOENCODING': 'utf-8', **({'PORT': str(port), 'HOST': '127.0.0.1'} if public else {})}
    where = LIVE / 'test-data' if test else HOME       # a version under test never opens the real databases
    where.mkdir(exist_ok=True)
    for key, name in (('NITA_TREE_DB', 'tree'), ('NITA_HOOPS_DB', 'hoops'), ('NITA_CRICKET_DB', 'cricket'), ('NITA_RACKETS_DB', 'rackets'), ('NITA_STATS_DB', 'stats')):
        if test or key not in env:
            env[key] = str(where / (name + '.sqlite3'))
    log = open(LIVE / ('test.log' if test else 'public.log' if public else 'server.log'), 'a', encoding='utf8')
    try:
        return subprocess.Popen([sys.executable, '-B', '-u', 'server.py' if public else 'preview_cabinet.py'], cwd=LIVE / slot, env=env, stdin=subprocess.DEVNULL, stdout=log, stderr=log, creationflags=FLAGS)
    finally:
        log.close()


def stop(proc):
    if proc.poll() is None:
        proc.terminate()
        try:
            proc.wait(8)
        except subprocess.TimeoutExpired:
            proc.kill()
            proc.wait()


def wait_ready(proc, port, paths, seconds=25):
    end = time.monotonic() + seconds
    while time.monotonic() < end and proc.poll() is None:
        if answers(port, paths):
            return True
        time.sleep(.3)
    return False


def publish():
    LIVE.mkdir(exist_ok=True)
    slot = 'b' if current() == 'a' else 'a'
    to = LIVE / slot
    to.mkdir(exist_ok=True)
    for f in HOME.glob('*.py'):
        shutil.copy2(f, to / f.name)
    for d in FOLDERS:
        shutil.copytree(HOME / d, to / d, dirs_exist_ok=True, ignore=shutil.ignore_patterns('__pycache__', 'tests'))
    shutil.copy2(HOME / 'package.json', to / 'package.json')
    with socket.socket() as s:
        if s.connect_ex(('127.0.0.1', SPARE)) == 0:
            raise SystemExit(f'Port {SPARE} is in use, so the new version cannot be tested.')
    proc = start(slot, SPARE, test=True)
    try:
        ok = wait_ready(proc, SPARE, PATHS)
    finally:
        stop(proc)
    if not ok:
        raise SystemExit('The new version did not answer. The old one stays online. See .live/test.log')
    choose(slot)
    say('published', slot)


def watch():
    with socket.socket() as s:
        if s.connect_ex(('127.0.0.1', PORT)) == 0:
            raise SystemExit(f'Something is already online on port {PORT}.')
    if not current():
        publish()
    if os.name == 'nt':                                  # no sleep while the game is online; ends with this program
        import ctypes
        ctypes.windll.kernel32.SetThreadExecutionState(0x80000001)
    proc, last_good, wait = None, None, 1
    try:
        while True:
            slot = current()
            proc = start(slot, PORT)
            began = time.monotonic()
            if wait_ready(proc, PORT, PATHS):
                say('online:', slot, f'http://127.0.0.1:{PORT}')
                bad = 0
                while proc.poll() is None and bad < 4 and current() == slot:
                    time.sleep(2)
                    bad = 0 if answers(PORT) else bad + 1
                    if time.monotonic() - began > 60:
                        last_good, wait = slot, 1
                if current() != slot:
                    say('switching to', current())
                    stop(proc)
                    wait = 1
                    continue
                say('stopped answering' if proc.poll() is None else f'server ended with code {proc.returncode}')
            else:
                say('did not start:', slot)
            stop(proc)
            if last_good and last_good != slot and time.monotonic() - began < 60:
                say('going back to', last_good)
                choose(last_good)
            time.sleep(wait)
            wait = min(30, wait * 2)
    finally:
        if proc:
            stop(proc)


if __name__ == '__main__':
    what = sys.argv[1] if len(sys.argv) > 1 else 'watch'
    if what == 'publish':
        publish()
    elif what == 'status':
        print(json.dumps({'slot': current(), 'online': answers(PORT, PATHS)}))
    elif what == 'watch':
        try:
            watch()
        except KeyboardInterrupt:
            pass
    else:
        raise SystemExit(__doc__)
