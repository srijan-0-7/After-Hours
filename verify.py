import asyncio,json,secrets,sys
from websockets.asyncio.client import connect
url=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8765'
async def read(w,t):
 async with asyncio.timeout(10):
  while True:
   d=json.loads(await w.recv())
   if d['t']==t:return d
async def send(w,t,**kw):await w.send(json.dumps(dict(t=t,**kw)))
async def run():
 for k in 'bad tt pens survival creative'.split():
  def client():return connect(url.replace('http','ws',1)+'/live',origin=url)
  async with client() as a,client() as b:
   room=secrets.token_hex(5).upper()
   for w in (a,b):
    await send(w,'hello',room=room)
    i=(await read(w,'hello'))['i']
   await send(a,'queue',k=k)
   await read(a,'queued')
   await send(a,'cancel')
   await send(a,'invite',k=k,to=i)
   invite=await read(b,'invite')
   await send(b,'accept',key=invite['key'])
   if True:
    for w in (a,b):
     while not (matches:=(await read(w,'roster'))['matches']):pass
     assert matches[0]['k']==k
     mid=matches[0]['id']
     await send(w,'ready',mid=mid)
    if k in ['creative','survival']:
     batch=[[571,80,1200,'stone',1]]
     await send(a,'blocks',mid=mid,batch=batch)
     assert (await read(b,'blocks'))['batch']==batch
    else:await read(a,'rally')
    await send(b,'leave',mid=mid)
    await read(a,'end')
   print(k,'OK')
asyncio.run(run())
