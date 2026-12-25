-- Drive only the controls of the private machine created for this match.
local machine=manager.machine
local screen=machine.screens[":screen"]
if not screen then for _,s in pairs(machine.screens) do screen=s; break end end
local work=os.getenv("NITA_SESSION")
local probe=os.getenv("NITA_PROBE")=="1"
local duo=os.getenv("NITA_DUO")=="1"
local make=os.getenv("NITA_SNAP")=="1"
local live=not (probe or make)
local log=assert(io.open(work.."/machine.log","w"))
log:setvbuf("no")
local inputs={}
local function use(name,field)
 local keys={["Left"]=0,["Right"]=1,["Up"]=2,["Down"]=3,["Button 1"]=4,["Button 2"]=5,["Button 3"]=6,["Button 4"]=7}
 for p=1,2 do
  local player="P"..p.." "
  local k=keys[name:sub(#player+1)]
  if name:sub(1,#player)==player and k then inputs[(p-1)*12+k]=field end
  if name=="Coin "..p then inputs[(p-1)*12+8]=field end
  if name==p.." Player Start" or name==p.." Players Start" or name=="Start "..p then inputs[(p-1)*12+9]=field end
 end
end
for tag,port in pairs(machine.ioport.ports) do
 for name,field in pairs(port.fields) do
  log:write(tag," ",name," ",field.name,"\n")
  use(name,field)
 end
end
local pipe=live and assert(io.open(os.getenv("NITA_PIPE"),"wb"))
if pipe then pipe:setvbuf("no") end
local frame=0
local audioAt=44
local wave=nil
local pad=nil
local function mix()
 wave=wave or io.open(work.."/mix.wav","rb")
 local file=wave
 if not file then return "" end
 local size=file:seek("end")
 file:seek("set",math.max(audioAt,size-16384))
 local b=file:read(16384) or ""
 audioAt=math.max(size,audioAt)
 return b
end
local function drive(mask)
 for key,field in pairs(inputs) do field:set_value((mask>>key)&1) end
end
local first=tonumber(os.getenv("NITA_COIN")) or 1400
local at=first+100
local function run()
 frame=frame+1
 if not live then
  local mask=0
  if frame>=first and frame<first+6 then mask=1<<8 end
  if duo and frame>=first+15 and frame<first+21 then mask=1<<20 end
  if frame>=first+44 and frame<first+52 then mask=1<<9 end
  if duo and frame>=first+66 and frame<first+74 then mask=1<<21 end
  drive(mask)
  if make and frame==at then machine:save("ready") end
  if frame%120==0 or frame==at then
   local pix,w,h=screen:pixels()
   log:write(frame," ",w," ",h," ",#pix," ",machine.video.speed_percent,"\n")
   local f=assert(io.open(work.."/"..frame..".raw","wb"));f:write(string.pack("<I2I2",w,h),pix);f:close()
  end
  if frame>at+10 then machine:exit() end
  return
 end
 pad=pad or io.open(work.."/pad","rb")
 local file=pad
 if file then file:seek("set",0);local val=file:read(4);if val and #val==4 then drive(string.unpack("<I4",val)) end end
 local pix,w,h=screen:pixels()
 local sound=mix()
 if frame%3600==0 and wave and machine.sound.stop_recording and machine.sound.start_recording then
  wave:close();wave=nil
  machine.sound:stop_recording()
  machine.sound:start_recording("mix.wav")
  audioAt=44
 end
 if frame%120==1 then log:write(frame," ",w," ",h," ",#sound," ",machine.video.speed_percent,"\n") end
 local ok=pipe:write(string.pack("<I4I4",12+#sound+#pix,#sound),sound,"BGRX",string.pack("<I2I2",w,h),pix)
 if not ok then machine:exit() end
end
_G.kp_handler=emu.add_machine_frame_notifier(run)



