"""Keep an emulator and its helpers off the slow cores. They have no window, so Windows treats them as background work."""
import ctypes as C, os
from ctypes import wintypes as W

class Entry(C.Structure):
    _fields_=[('size',W.DWORD),('used',W.DWORD),('pid',W.DWORD),('heap',C.c_size_t),('module',W.DWORD),
              ('threads',W.DWORD),('parent',W.DWORD),('base',W.LONG),('flags',W.DWORD),('name',C.c_char*260)]

def boost(pid):
    """The process and everything it started: no power throttling, precise timers, above normal priority."""
    if os.name!='nt':return
    k=C.WinDLL('kernel32')
    k.CreateToolhelp32Snapshot.restype=k.OpenProcess.restype=C.c_void_p
    snap=C.c_void_p(k.CreateToolhelp32Snapshot(2,0))
    e=Entry();e.size=C.sizeof(Entry)
    kids={}
    more=k.Process32First(snap,C.byref(e))
    while more:
        kids.setdefault(e.parent,[]).append(e.pid)
        more=k.Process32Next(snap,C.byref(e))
    k.CloseHandle(snap)
    todo,seen=[pid],set()
    while todo:
        p=todo.pop()
        if p in seen:continue
        seen.add(p)
        todo+=kids.get(p,[])
        h=k.OpenProcess(0x0200,False,p)
        if not h:continue
        h=C.c_void_p(h)
        k.SetPriorityClass(h,0x8000)
        k.SetProcessInformation(h,4,(C.c_ulong*3)(1,1|4,0),12)
        k.CloseHandle(h)
