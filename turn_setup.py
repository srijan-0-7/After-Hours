"""Local Windows setup. Credentials never enter the public game tree or client JS."""
import ctypes as c,os,json,sys,re,getpass
from pathlib import Path
file=Path(os.environ['LOCALAPPDATA'])/'NITA After Hours'/'turn.dpapi'
class Blob(c.Structure):
    _fields_=[('size',c.c_uint32),('data',c.c_void_p)]
def protect(data,decode=False):
    data=c.create_string_buffer(data)
    src=Blob(len(data)-1,c.addressof(data))
    dst=Blob()
    call=c.windll.crypt32.CryptUnprotectData if decode else c.windll.crypt32.CryptProtectData
    if not call(c.byref(src),None,None,None,None,1,c.byref(dst)):raise c.WinError()
    try:return c.string_at(dst.data,dst.size)
    finally:c.windll.kernel32.LocalFree(c.c_void_p(dst.data))
def load():
    if not file.exists():return '',''
    return json.loads(protect(file.read_bytes(),True))
if __name__=='__main__':
    print('Optional Cloudflare Realtime TURN relay for restricted networks.')
    print('The first 1,000 GB per month is shared with other Realtime usage.')
    print('Cloudflare bills overages. Only continue if that fits your account.')
    print('Enter REMOVE to disable saved credentials, or leave empty to cancel.')
    key=input('TURN key ID > ').strip()
    if not key:sys.exit()
    if key=='REMOVE':
        file.unlink(missing_ok=True)
        sys.exit('Saved relay credentials removed.')
    if not re.fullmatch('[a-zA-Z0-9_-]+',key):sys.exit('Invalid key ID.')
    token=getpass.getpass('TURN key secret (hidden) > ').strip()
    if not token:sys.exit()
    os.environ.update(NITA_TURN_ID=key,NITA_TURN_SECRET=token)
    import arcade_link,cabinet_media
    if len(cabinet_media.ice())<2:sys.exit('Cloudflare did not issue credentials. No changes made.')
    file.parent.mkdir(exist_ok=True,parents=True)
    encoded=protect(json.dumps([key,token]).encode())
    temp=file.with_suffix('.new')
    temp.write_bytes(encoded)
    os.replace(temp,file)
    print('Verified and saved for this Windows user. Reopen the cabinet to reconnect.')
