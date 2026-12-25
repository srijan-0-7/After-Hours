"""Run locally or opt in to a temporary public game server."""
import asyncio,hashlib,os,re,shutil,sys,webbrowser,urllib.request
from pathlib import Path
import server
from http.client import HTTPException
async def launch():
    job=asyncio.create_task(server.run())
    await asyncio.sleep(.5)
    if job.done():return await job
    port=int(os.environ.get('PORT',8765))
    addr=f'http://127.0.0.1:{port}'
    if '--headless' not in sys.argv:webbrowser.open(addr)
    if '--share' not in sys.argv:return await job
    exe=shutil.which('cloudflared')
    if not exe:
        candidate=Path(__file__).parent/'.bin'/'cloudflared.exe'
        if not candidate.is_file():candidate=Path.home()/'Downloads'/'Campus-Share'/'cloudflared-windows-amd64.exe'
        if candidate.is_file() and hashlib.sha256(candidate.read_bytes()).hexdigest()=='d0e5ea55d46d0d28e5b55029f5a960b08751594634eb75e43652aeeb0082bcba':
            exe=str(candidate)
    if not exe:
        print('Local only. Install cloudflared on PATH and restart to share.')
        return await job
    print('Opening temporary public access. Anyone with the URL can join. Ctrl+C stops the server.')
    link=Path(__file__).with_name('LINK.txt')
    def verify(url):
        try:
            with urllib.request.urlopen(url+'/world.json',timeout=10) as response:
                return response.read()==(server.ROOT/'world.json').read_bytes()
        except (OSError,HTTPException):
            return False

    async def drain(stream):
        while line:=await stream.readline():
            msg=line.decode(errors='replace')
            if 'ERR' in msg or 'Registered tunnel' in msg:print(msg.strip(),flush=True)

    while not job.done():
        proc=await asyncio.create_subprocess_exec(exe,'tunnel','--no-autoupdate','--protocol','auto','--url',addr,
            stdout=asyncio.subprocess.PIPE,stderr=asyncio.subprocess.STDOUT,stdin=asyncio.subprocess.DEVNULL)
        reader=None
        url=None
        try:
            async with asyncio.timeout(70):
                while line:=await proc.stdout.readline():
                    msg=line.decode(errors='replace')
                    match=re.search(r'https://(?!api\.)[a-z0-9-]+\.trycloudflare\.com\b',msg)
                    if match:
                        url=match.group()
                        print('Checking',url,flush=True)
                        break
                    if 'ERR' in msg or 'failed' in msg:print(msg.strip())
            if url:
                reader=asyncio.create_task(drain(proc.stdout))
                failures=0
                live=False
                while proc.returncode is None and not job.done():
                    if await asyncio.to_thread(verify,url):
                        failures=0
                        if not live:
                            link.write_text(url+'\n')
                            print('Verified public link',url,flush=True)
                            live=True
                    else:
                        failures+=1
                        if failures>=(6 if live else 48):break
                    await asyncio.sleep(20 if live and not failures else 6)
        except (TimeoutError,OSError) as err:
            print('Tunnel check failed',err)
        finally:
            if reader:reader.cancel()
            if proc.returncode is None:proc.terminate()
            await proc.wait()
            if url and link.exists() and link.read_text().strip()==url:
                link.write_text('Tunnel offline. Reconnecting.\n')
        print('Reconnecting in 10 seconds',flush=True)
        await asyncio.sleep(10)
    await job
if __name__=='__main__':
    try:asyncio.run(launch())
    except KeyboardInterrupt:pass

