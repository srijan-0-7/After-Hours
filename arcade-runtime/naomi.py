"""One local Flycast instance per host. Binary frame pipe, two joypads.
naomi.py <work dir> <players>          play; starts from a snapshot when one fits, otherwise boots the board
naomi.py <work dir> <players> --snap   boot once, press coin and start, and store that snapshot"""
import sys,os,io,ctypes as C,time,threading,queue,struct,zipfile,tempfile,zlib
from pathlib import Path
base=Path(__file__).resolve().parent
def full_speed():
 """This process has no window of its own, so Windows would treat it as background work and move it to slow cores."""
 k=C.WinDLL('kernel32');k.GetCurrentProcess.restype=C.c_void_p;me=C.c_void_p(k.GetCurrentProcess())
 k.SetPriorityClass(me,0x8000)                                   # above normal
 k.SetProcessInformation(me,4,(C.c_ulong*3)(1,1|4,0),12)         # no power throttling, honour precise timers
try:full_speed()
except (OSError,AttributeError):pass
sys.path.insert(0,str(base/'deps'))
import glfw
from PIL import Image
probe='--probe' in sys.argv
snap='--snap' in sys.argv
pipe=os.fdopen(os.dup(1),'wb',0)
os.dup2(2,1)
rom=base/'roms'/'mvsc2.zip'
work=Path(sys.argv[1]) if not probe else base/'testdc'
dc=work/'dc'
dc.mkdir(exist_ok=True,parents=True)
duo=not probe and sys.argv[2]=='2'
SELECT=1470 if duo else 1410   # frame at which everyone has joined and character select is open
snapfile=base/'states'/f'mvsc2-{"duo" if duo else "solo"}.state'
tag=f'KP1 {(base/"flycast_libretro.dll").stat().st_size} {rom.stat().st_size}\n'.encode()   # a new core or game voids it
with zipfile.ZipFile(rom) as z, zipfile.ZipFile(dc/'naomi.zip','w') as dest:
 for n in z.namelist():
  if n.startswith(('epr-215','main_eeprom','sflash','315-')):dest.writestr(n,z.read(n))
os.chdir(work)
assert glfw.init()
glfw.window_hint(glfw.VISIBLE,0)
win=glfw.create_window(640,480,'Arcade',None,None)
assert win
glfw.make_context_current(win)
glfw.swap_interval(0)
gl=C.windll.opengl32
core=C.CDLL(str(base/'flycast_libretro.dll'))
P,U,B,S,Z=C.c_void_p,C.c_uint,C.c_bool,C.c_char_p,C.c_size_t
cb=C.CFUNCTYPE
refs=[]
def register(name,*types):
 def wrap(fn):
  val=cb(*types)(fn)
  refs.append(val)
  getattr(core,'retro_set_'+name)(val)
  return fn
 return wrap
@cb(P,S)
def proc(name):return glfw.get_proc_address(name.decode())
@cb(Z)
def framebuffer():return 0
directory=str(work).encode()
reset=None
@register('environment',B,U,P)
def env(cmd,d):
 global reset
 if cmd in (9,31):S.from_address(d).value=directory;return True
 if cmd==10:return True
 if cmd==56:U.from_address(d).value=3;return True
 if cmd==14:
  if U.from_address(d).value not in (1,3):return False
  hw=(P*4).from_address(d)
  reset=cb(None)(hw[1]);hw[2]=C.cast(framebuffer,P).value;hw[3]=C.cast(proc,P).value
  return True
 if cmd==15:
  var=(S*2).from_address(d)
  if var[0].endswith(b'_threaded_rendering'):var[1]=b'disabled';return True
  if var[0].endswith(b'_region'):var[1]=b'Export';return True
 if cmd==17:B.from_address(d).value=False;return True
 if cmd==27:
  P.from_address(d).value=C.cast(log,P).value;return True
 return False
@cb(None,U,S)
def log(level,fmt):
 if probe and level>=2:print(fmt[:150],file=sys.stderr)
audio=bytearray()
@register('audio_sample_batch',Z,P,Z)
def samples(p,n):
 audio.extend(C.string_at(p,n*4));return n
@register('audio_sample',None,C.c_short,C.c_short)
def sample(l,r):audio.extend(struct.pack('<hh',l,r))
@register('input_poll',None)
def poll():pass
buttons=[set(),set()]
@register('input_state',C.c_short,U,U,U,U)
def state(port,device,index,key):
 return int(port<2 and device==1 and key in buttons[port])
# NAOMI mvsc2 (epr-23085a). Only read the two local roster IDs from
# the emulated system RAM. Each team's three player records alternate.
def fighters():
 result=[]
 for side in (0,1):
  first=0x2d7088+side*0x5a4
  current=255
  for table in (0x2fb2c8,0x282f9c):
   offset=C.c_uint32.from_address(ram+table+4*side).value-0x0c000000
   if offset not in (first,first+0xb48,first+0x1690):continue
   if not C.c_ubyte.from_address(ram+offset).value:continue
   current=C.c_ubyte.from_address(ram+offset+1).value
   break
  result.append(current)
 return bytes(result)
pixels=C.create_string_buffer(640*480*3)
frames=queue.Queue(4)
def encoder():
 """Compress and send off the game thread, so a slow picture never delays the game or its sound."""
 while True:
  sound,raw,ids=frames.get()
  while not frames.empty():   # fell behind: keep all the sound, show only the newest picture
   more,raw,ids=frames.get();sound+=more
  out=io.BytesIO()
  Image.frombytes('RGB',(640,480),raw,'raw','RGB',0,-1).save(out,'JPEG',quality=85,subsampling=0)
  packet=b''.join((struct.pack('<I',len(sound)),sound,out.getvalue(),b'M2',ids))
  try:pipe.write(struct.pack('<I',len(packet))+packet)
  except OSError:os._exit(0)
live=False
@register('video_refresh',None,P,U,U,Z)
def video(data,w,h,pitch):
 if len(audio)>44100:audio.clear()
 if not data or w!=640 or h!=480 or not (probe or live or snap and tick>=SELECT):return
 gl.glReadPixels(0,0,640,480,0x1907,0x1401,pixels)
 if probe or snap:
  if snap or tick%60==0:Image.frombytes('RGB',(640,480),pixels.raw,'raw','RGB',0,-1).save(work/f'frame{tick}.jpg')
 else:
  try:frames.put_nowait((bytes(audio),pixels.raw,fighters()))
  except queue.Full:return   # sound stays queued for the next picture
 audio.clear()
core.retro_init()
game=(S*4)(str(rom).encode(),None,None,None)
core.retro_load_game.restype=B
assert core.retro_load_game(game)
assert reset
reset()
core.retro_get_memory_data.restype=P
ram=core.retro_get_memory_data(2)
assert ram and core.retro_get_memory_size(2)>=0x300000
events=queue.SimpleQueue()
def reader():
 while True:
  data=sys.stdin.buffer.read(2)
  if len(data)!=2:os._exit(0)
  events.put(tuple(data))
if not probe and not snap:threading.Thread(target=reader,daemon=True).start()
if not probe and not snap:threading.Thread(target=encoder,daemon=True).start()
mapping=[6,7,4,5,0,8,9,11,2,3,1,10]
pending={}
tick=0
core.retro_serialize_size.restype=Z
core.retro_serialize.argtypes=core.retro_unserialize.argtypes=(P,Z)
core.retro_serialize.restype=core.retro_unserialize.restype=B
def resume():
 """Jump straight to character select. False means boot normally."""
 try:
  head,body=snapfile.read_bytes().split(b'\n',1)
  if head+b'\n'!=tag:return False
  body=zlib.decompress(body)
  for _ in range(3):core.retro_run()
  return bool(core.retro_unserialize(body,len(body)))
 except (OSError,ValueError,zlib.error):return False
if not probe and not snap and resume():tick=SELECT
live=tick>0
FRAME=1/59.94
deadline=time.perf_counter()
while True:
 if not probe:
  for start,button in [(1200,8),(1320,9)]+([(1260,20),(1380,21)] if duo else []):
   if tick==start:events.put((button,1))
   if tick==start+10:events.put((button,0))
  if tick>=1130:live=not snap
 if probe:
  if tick in (1200,1260,1320,1380,1500):events.put(({1200:8,1260:20,1320:9,1380:21,1500:4}[tick],1))
  if tick%60==12:buttons[0].clear();buttons[1].clear()
  if tick>1800:os._exit(0)
 while not events.empty():
  k,v=events.get()
  pending.setdefault(k,[]).append(v)
 for k,q in list(pending.items()):
  p,key=divmod(k,12)
  if q:
   (buttons[p].add if q.pop(0) else buttons[p].discard)(mapping[key])
  if not q:del pending[k]
 core.retro_run()
 tick+=1
 if snap and tick==SELECT:
  size=core.retro_serialize_size();buf=C.create_string_buffer(size)
  assert size and core.retro_serialize(buf,size)
  snapfile.parent.mkdir(exist_ok=True);snapfile.write_bytes(tag+zlib.compress(buf.raw,1))
  print('snapshot',snapfile.name,size,snapfile.stat().st_size,file=sys.stderr)
 if snap and tick>SELECT+1:os._exit(0)
 if live:
  # Hold an even 59.94 Hz. Sleep most of the wait, then spin the last moment: Windows wakes sleepers late.
  deadline=max(deadline+FRAME,time.perf_counter()-.05)
  while (left:=deadline-time.perf_counter())>0:time.sleep(left-.0015 if left>.003 else 0)
