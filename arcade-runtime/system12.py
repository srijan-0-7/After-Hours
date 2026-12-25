"""Run the supplied System 12 game in a private, windowless MAME process."""
import ctypes as C, os, sys, time, struct, threading, subprocess, shutil, msvcrt, secrets
from pathlib import Path
base=Path(__file__).resolve().parent
exe=base.parent/'.live/native/mame.exe'
work=Path(sys.argv[1]).resolve()
work.mkdir(exist_ok=True,parents=True)
mode='duo' if sys.argv[2]=='2' else 'solo'
probe='--probe' in sys.argv
snap='--snap' in sys.argv
live=not probe and not snap
game='tekken3je1'
state=base/'states'/('native-'+mode+'.sta')
rom=work/(game+'.zip')
if not rom.exists():
 try:os.link(base/'roms/randomgame.zip',rom)
 except OSError:shutil.copyfile(base/'roms/randomgame.zip',rom)
pipe=r'\\.\pipe\nita-'+secrets.token_hex(12)
if live:
 k=C.WinDLL('kernel32',use_last_error=True)
 k.CreateNamedPipeW.restype=C.c_void_p
 handle=k.CreateNamedPipeW(pipe,1,8,1,0,2**21,0,None)
 if handle==C.c_void_p(-1).value:raise C.WinError(C.get_last_error())
 k.ConnectNamedPipe.argtypes=(C.c_void_p,C.c_void_p)
 ready=work/'sta'/game/'ready.sta'
 ready.parent.mkdir(exist_ok=True,parents=True)
 shutil.copyfile(state,ready)
env={**os.environ,'NITA_SESSION':str(work),'NITA_DUO':str(int(mode=='duo')),'NITA_PROBE':str(int(probe)),'NITA_SNAP':str(int(snap)),'NITA_PIPE':pipe}
args=[str(exe),game,'-rompath',str(work),'-noreadconfig','-video','none','-window','-sound','none','-wavwrite','mix.wav','-samplerate','44100','-skip_gameinfo','-autoboot_script',str(base/'system12.lua'),'-noautosave','-nofilter','-nojoystick','-nomouse','-keyboardprovider','none','-pluginspath',str(exe.parent/'plugins')] 

args+=['-state','ready','-lowlatency','-autoframeskip','-frameskip','6','-numprocessors','2'] if live else ['-nothrottle','-seconds_to_run','55']
start=time.monotonic()
with (work/'mame.log').open('w') as log:
 proc=subprocess.Popen(args,env=env,cwd=work,stdout=log,stderr=log,stdin=subprocess.DEVNULL,creationflags=subprocess.CREATE_NO_WINDOW)
 try:
  if not live:
   result=proc.wait(timeout=125)
   print('Exit',result,'seconds',round(time.monotonic()-start,2))
   print((work/'mame.log').read_text(errors='replace')[-650:])
   if snap and result==0:
    ready=work/'sta'/game/'ready.sta'
    shutil.copyfile(ready,state)
   sys.exit(result)
  def controls():
   mask=0
   with (work/'pad').open('wb',buffering=0) as pad:
    while True:
     b=sys.stdin.buffer.read(2)
     if len(b)!=2:
      proc.kill()
      return
     key,down=b
     mask=(mask|(1<<key)) if down else (mask&~(1<<key))
     pad.seek(0);pad.write(struct.pack('<I',mask))
  threading.Thread(target=controls,daemon=True).start()
  def guard():
   proc.wait()
   os._exit(proc.returncode)
  threading.Thread(target=guard,daemon=True).start()
  if not k.ConnectNamedPipe(handle,None) and C.get_last_error()!=535:raise C.WinError(C.get_last_error())
  fd=msvcrt.open_osfhandle(handle,os.O_BINARY)
  with os.fdopen(fd,'rb',0) as channel:
   if len(sys.argv)>3 and sys.argv[3].startswith('nita_frames_'):
    # The emulator writes ~59 MB/s per game. Keep pixels out of the
    # asyncio subprocess pipe. Only one small notification crosses per frame.
    import mmap
    slot=2**21
    with mmap.mmap(-1,4*slot,tagname=sys.argv[3]) as shared:
     def fill(view):
      while view:
       n=channel.readinto(view)
       if not n:sys.exit(0)
       view=view[n:]
     header=bytearray(4)
     seq=0
     while True:
      fill(memoryview(header))
      n=struct.unpack('<I',header)[0]
      if not 4<n<2000000:break
      seq+=1
      at=(seq%4)*slot
      struct.pack_into('<I',shared,at,0)
      fill(memoryview(shared)[at+8:at+8+n])
      struct.pack_into('<II',shared,at,seq,n)
      sys.stdout.buffer.write(struct.pack('<I',seq));sys.stdout.buffer.flush()
   else:
    while data:=channel.read(2**20):
     sys.stdout.buffer.write(data);sys.stdout.buffer.flush()
 finally:
  if proc.poll() is None:proc.kill()




