import sys,gzip,urllib.request,base64,concurrent.futures
from pathlib import Path
u=sys.argv[1] if len(sys.argv)>1 else Path('LINK.txt').read_text().strip()
def check(f):
 try:
  with urllib.request.urlopen(urllib.request.Request(u+'/'+f,headers={'Accept-Encoding':'gzip'}),timeout=18) as res:
   data=res.read()
   if res.headers.get('Content-Encoding')=='gzip':data=gzip.decompress(data)
   expected=Path('site',f).read_bytes()
   if f.startswith('tiles'):expected=base64.b64decode(expected)
   print(f,len(data),data==expected)
 except Exception as e:print(f,e)
with concurrent.futures.ThreadPoolExecutor(3) as pool:list(pool.map(check,['index.html','world.json','three.js','tiles/t_2_4.txt','tiles/t_2_5.txt']*2))

