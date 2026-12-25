from pathlib import Path
import urllib.request,socket,json
host=Path('campus-host.log').read_text().split('Checking https://')[-1].split()[0]
ip=json.load(urllib.request.urlopen('https://dns.google/resolve?name='+host+'&type=A'))['Answer'][0]['data']
print(host,ip)
orig=socket.getaddrinfo
socket.getaddrinfo=lambda name,*a,**kw:orig(ip if name==host else name,*a,**kw)
import sys
sys.argv.append('https://'+host)
import check_assets
import verify
