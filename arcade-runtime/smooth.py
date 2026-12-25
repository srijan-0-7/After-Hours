"""Make smooth-pacing copies of the bundled emulators. usage: patch.py <source dir> <output dir>
Two time constants change, in place and with the same length; everything else is identical to the original files:
 - main loop slice 1/60 s -> 1 ms, so the page can stop exactly when a game frame is finished
 - sound update 20 ms -> 4 ms, so sound leaves in small, even pieces"""
import gzip,sys
S=10**18;OLD,NEW=S//60,S//1000
def leb(v):
    o=[]
    while True:
        b=v&127;v>>=7
        if (v==0 and not b&64) or (v==-1 and b&64):o.append(b);return bytes(o)
        o.append(b|128)
def swap(d,old,new):
    assert len(old)==len(new) and d.count(old)==1,('expected exactly one match',d.count(old))
    return d.replace(old,new)
C=lambda v:b'\x42'+leb(v)
STORE=bytes.fromhex('37033020')
if __name__=='__main__':
    for n in ('mamenamcos12','mamepacman','mameneogeo'):
        src=gzip.open(f'{sys.argv[1]}/{n}.wasm.gz').read()
        i=src.index(C(OLD-S)+C(OLD))                       # step with carry, unique to the main loop
        a,loop,z=src[:i-90],src[i-90:i+30],src[i+30:]
        loop=swap(loop,C(OLD-S)+C(OLD),C(NEW-S)+C(NEW))
        loop=swap(loop,C(S-OLD-1),C(S-NEW-1))              # its overflow test
        d=a+loop+z
        d=swap(d,C(S//50)+STORE,C(S//250)+b'' + STORE) if len(C(S//50))==len(C(S//250)) else swap(d,C(S//50)+STORE,C(S//250)[:-1]+bytes([C(S//250)[-1]|128,0])+STORE)
        t=lambda v:v.to_bytes(8,'little').strip(b'\0')
        d=swap(d,t(S//50),t(S//250))
        assert len(d)==len(src)
        open(f'{sys.argv[2]}/{n}.wasm.gz','wb').write(gzip.compress(d,9,mtime=0))
        print(n,'ok, bytes changed:',sum(x!=y for x,y in zip(src,d)))
