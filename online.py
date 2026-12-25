"""Puts the released game on a public Cloudflare link that runs from this PC, and keeps it there.

python -B online.py      (Go-Online.cmd does this)
The link works while this window is open and the PC is awake. It stays the same when the game restarts or a new version is published;
only closing this window or losing the tunnel gives a new one. The newest link is always in LINK.txt.
"""
import os, re, shutil, subprocess, sys, threading, time, urllib.request
import host

PORT = int(os.environ.get('PUBLIC_PORT', 8791))
HOME = host.HOME
stopping = threading.Event()


def say(*a):
    print(time.strftime('%H:%M:%S '), *a, flush=True)


def tunnel():
    """Cloudflare's quick tunnel. Started again when it ends."""
    exe = shutil.which('cloudflared') or str(HOME / '.bin' / 'cloudflared.exe')
    wait = 5
    while not stopping.is_set():
        began = time.monotonic()
        try:
            p = tunnel.proc = subprocess.Popen([exe, 'tunnel', '--no-autoupdate', '--config', os.devnull if os.name != 'nt' else str(EMPTY), '--protocol', 'http2', '--url', f'http://127.0.0.1:{PORT}'], stdin=subprocess.DEVNULL, stdout=subprocess.PIPE,
                                               stderr=subprocess.STDOUT, text=True, encoding='utf8', errors='replace', creationflags=host.FLAGS)
        except OSError as e:
            return say('cloudflared could not start:', e)
        with open(host.LIVE / 'tunnel.log', 'w', encoding='utf8') as log:
            for line in p.stdout:
                log.write(line)
                log.flush()
                m = re.search(r'https://(?!api\.)[a-z0-9-]+\.trycloudflare\.com\b', line)
                if m:
                    (HOME / 'LINK.txt').write_text(m[0] + '\n')
                    print(f'\n    {m[0]}\n\n    Share this link. Your private player page: {m[0]}/admin\n    Keep this window open.\n', flush=True)
        p.wait()
        if stopping.is_set():
            return
        wait = 5 if time.monotonic() - began > 60 else min(60, wait * 2)
        say('The link closed. Asking for a new one.')
        stopping.wait(wait)


EMPTY = host.LIVE / 'tunnel.yml'


def main():
    if host.answers(PORT):
        raise SystemExit(f'Something is already online on port {PORT}. The link is in LINK.txt.')
    if not host.current():
        host.publish()
    EMPTY.write_text('')
    if os.name == 'nt':                                  # no sleep while the game is online; ends with this program
        import ctypes
        ctypes.windll.kernel32.SetThreadExecutionState(0x80000001)
    proc, started = None, False
    try:
        while True:
            slot = host.current()
            proc = host.start(slot, PORT, public=True)
            if host.wait_ready(proc, PORT, host.PATHS):
                say('game online, version', slot)
                if not started:
                    started = True
                    threading.Thread(target=tunnel, daemon=True).start()
                bad = 0
                while proc.poll() is None and bad < 4 and host.current() == slot:
                    time.sleep(2)
                    bad = 0 if host.answers(PORT) else bad + 1
            say('restarting the game')
            host.stop(proc)
            time.sleep(1)
    finally:
        stopping.set()
        for p in (proc, getattr(tunnel, 'proc', None)):
            if p:
                host.stop(p)


if __name__ == '__main__':
    try:
        main()
    except KeyboardInterrupt:
        pass
