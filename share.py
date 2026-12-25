"""Start the game server and a Cloudflare quick tunnel; print the public link as soon as Cloudflare assigns it.

Unlike launch.py --share, the tunnel is never closed because this PC cannot reach the link yet
(home DNS often takes minutes to see new trycloudflare.com names, even when friends already can).
Run through share.ps1 / share.sh, which put cloudflared on PATH and choose a free PORT.
"""
import asyncio, os, re, shutil, subprocess, sys, urllib.request, webbrowser
from pathlib import Path
import server

def check(url):
    req = urllib.request.Request(url + '/world.json', headers={'User-Agent': 'Mozilla/5.0'})
    with urllib.request.urlopen(req, timeout=8) as resp:
        return resp.status == 200

def to_clipboard(text):
    try:
        if sys.platform == 'win32': subprocess.run('clip', input=text.encode('utf-16le'), check=True)
        elif sys.platform == 'darwin': subprocess.run('pbcopy', input=text.encode(), check=True)
        else: return False
        return True
    except Exception: return False

async def main():
    port = int(os.environ.get('PORT', 8765))
    addr = f'http://127.0.0.1:{port}'
    game = asyncio.create_task(server.run())
    await asyncio.sleep(.5)
    if game.done(): return await game
    webbrowser.open(addr)
    if '--backup' in sys.argv:
        # localhost.run: no download, uses the ssh client built into Windows 10/11 and macOS.
        exe, name, pattern = shutil.which('ssh'), 'localhost.run', r'https://(?!admin\.)[a-z0-9-]+\.lhr\.life\b'
        cmd = ['-o', 'StrictHostKeyChecking=no', '-o', 'ServerAliveInterval=30', '-R', f'80:127.0.0.1:{port}', 'nokey@localhost.run']
    else:
        exe, name, pattern = shutil.which('cloudflared'), 'Cloudflare', r'https://(?!api\.)[a-z0-9-]+\.trycloudflare\.com\b'
        cmd = ['tunnel', '--no-autoupdate', '--protocol', 'http2', '--url', addr]
    if not exe:
        print(f'No {name} client found; the game is only running locally at', addr)
        return await game
    print(f'Asking {name} for a public link...', flush=True)
    proc = await asyncio.create_subprocess_exec(exe, *cmd, stdin=asyncio.subprocess.DEVNULL,
                                                stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT)
    url = None
    while line := await proc.stdout.readline():
        msg = line.decode(errors='replace')
        m = re.search(pattern, msg)
        if m and not url:
            url = m.group()
            Path('LINK.txt').write_text(url + '\n')
            copied = to_clipboard(url)
            bar = '=' * (len(url) + 8)
            print(f'\n{bar}\n    {url}\n{bar}')
            print('This is your public link' + (' (copied to clipboard, also saved in LINK.txt).' if copied else ' (also saved in LINK.txt).'))
            print('Keep this window open; closing it turns the link off.\n', flush=True)
            break
        if 'ERR' in msg or 'failed' in msg or 'denied' in msg.lower(): print(msg.strip())
    if not url:
        print(f'{name} did not give a link (check your internet). The game still runs locally at', addr)
        return await game

    async def drain():
        while await proc.stdout.readline(): pass
        print(f'\nThe {name} link closed. Run this again for a new link; the local game still runs.', flush=True)
    asyncio.create_task(drain())

    for _ in range(36):  # up to 3 minutes
        await asyncio.sleep(5)
        try:
            if await asyncio.to_thread(check, url):
                print('Link checked: it is live. Send it to your friends.', flush=True)
                break
        except Exception: pass
    else:
        print('This PC cannot open the link yet (usually slow DNS on home internet); it often already works for others.')
        print('Test it on your phone using mobile data. The link stays open while this window is open.', flush=True)
    await game

if __name__ == '__main__':
    os.chdir(Path(__file__).parent)
    try: asyncio.run(main())
    except KeyboardInterrupt: pass
