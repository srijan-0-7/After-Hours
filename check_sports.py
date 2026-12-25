import asyncio,json
from pathlib import Path
from websockets.asyncio.client import connect
async def until(ws,*kinds):
 async with asyncio.timeout(25):
  while True:
   d=json.loads(await ws.recv())
   if d['t'] in kinds:return d
url=Path('LINK.txt').read_text().strip()
async def test(path,sport):
 def client():return connect(url.replace('https','wss')+path,origin=url,open_timeout=25)
 async with client() as a,client() as b:
  await a.send(json.dumps(dict(t='create',v=1,name='Host',sport=sport)))
  code=(await until(a,'joined','error'))['code']
  await b.send(json.dumps(dict(t='join',v=1,name='Guest',sport=sport,code=code)))
  assert (await until(b,'joined','error'))['code']==code
  for w in (a,b):await w.send('{"t":"ready","v":true}')
  await until(a,'start')
  print(path,sport,'started')
async def main():
 await asyncio.gather(*(test(p,s) for p,s in [('/cricket','bad'),('/hoops','bad'),('/rackets','bad'),('/rackets','tt')]))
asyncio.run(main())

