import asyncio,sys,struct,json
from websockets.asyncio.client import connect
from pathlib import Path
base=Path("LINK.txt").read_text().strip() if "public" in sys.argv else "http://127.0.0.1:8816"
async def test(k):
 try:
  async with connect(base.replace("http","ws",1)+"/naomi",origin=base,close_timeout=2,open_timeout=35) as ws:
   await ws.send(json.dumps(dict(game=k)))
   packets=[await asyncio.wait_for(ws.recv(),42) for _ in range(12)]
   import av
   decoder=av.CodecContext.create("vp8","r")
   frames=[decoder.decode(av.Packet(p[6+p[5]+struct.unpack_from("<I",p)[0]:]))[0] for p in packets]
   print(k,len(frames),frames[0].width,sum(struct.unpack_from("<I",p)[0] for p in packets),flush=True)
 except Exception as e:print(k,repr(e))
async def main():
 for k in ('pacman','mslug2','duel','mvsc2'):await test(k)
asyncio.run(main())
