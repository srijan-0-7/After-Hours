import asyncio, secrets, json,sys
from websockets.asyncio.client import connect
from contextlib import AsyncExitStack
url=sys.argv[1]
async def main():
 async with AsyncExitStack() as stack:
  room=secrets.token_hex(5).upper()
  async def player():
   w=await stack.enter_async_context(connect(url.replace('http','ws',1)+'/live',origin=url))
   await send(w,'hello',room=room)
   return w,(await read(w,'hello'))['i']
  (a,ai),(b,bi),(c,ci)=[await player() for _ in range(3)]
  await send(a,'invite',k='party',to=bi)
  await send(b,'accept',key=(await read(b,'invite'))['key'])
  while not any(p['party'] for p in (await read(a,'roster'))['players']):pass
  await send(a,'chat',ch='Party',text='private')
  assert (await read(b,'chat'))['text']=='private'
  await send(b,'chat',ch='Room',text='public')
  assert (await read(c,'chat'))['text']=='public'
  print('Party isolated and room chat delivered')
  await send(a,'queue',k='bad')
  await read(a,'queued')
  await send(a,'cancel')
  await send(a,'ping')
  await read(a,'pong')
  await send(b,'queue',k='bad')
  await read(b,'queued')
  await send(c,'queue',k='bad')
  while not (ms:=(await read(c,'roster'))['matches']):pass
  assert set(ms[0]['ids'])=={bi,ci}
  await b.close()
  assert (await read(c,'end'))['mid']==ms[0]['id']
  print('Cancellation and disconnect passed')
async def read(w,t):
 async with asyncio.timeout(8):
  while True:
   d=json.loads(await w.recv())
   if d['t']==t:return d
async def send(w,t,**kw):await w.send(json.dumps(dict(t=t,**kw)))
asyncio.run(main())
