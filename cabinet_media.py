"""WebRTC output for the PC-hosted cabinets. Drop stale pictures before encoding."""
import asyncio, audioop, time, struct, os, json, re, urllib.request
from fractions import Fraction
from pathlib import Path
from aiortc import MediaStreamTrack, RTCIceServer
from aiortc.codecs import vpx
import av
from av.video.reformatter import VideoReformatter

# The encoder otherwise assumes a webcam at 30 Hz. Keep REMB congestion feedback.
vpx.MAX_FRAME_RATE=60
# All players share one uplink. A stream that fills it delays every other player,
# campus sockets included, so the total is capped and split between the streams.
UPLINK=int(os.environ.get('NITA_ARCADE_KBPS') or 2200)*1000
active=set()
def share():
    vpx.MAX_BITRATE=max(350000,min(1500000,UPLINK//max(1,len(active))))
    vpx.DEFAULT_BITRATE=min(1000000,vpx.MAX_BITRATE)
share()

def encode(self,frame,*,config,force_keyframe=False):
    """One converter and one encoder for the whole stream.
    The library makes a 16-thread converter per picture, and restarts the encoder
    with a full picture whenever the bandwidth estimate moves by a tenth."""
    if getattr(self,'convert',None) is None:
        self.convert=VideoReformatter()
        self.opened=0
    if frame.format.name!='yuv420p':frame=self.convert.reformat(frame,format='yuv420p',threads=1)
    target=vpx.clamp_bitrate(config.target_bitrate)
    c=self.codec
    now=time.perf_counter()
    if c and (frame.width!=c.width or frame.height!=c.height
              or target<c.bit_rate*.75 and now-self.opened>1
              or target>c.bit_rate*1.4 and now-self.opened>5):
        c=self.codec=None
    if c is None:
        c=self.codec=av.CodecContext.create('libvpx','w')
        c.width,c.height=frame.width,frame.height
        c.pix_fmt='yuv420p'
        c.bit_rate=target
        c.gop_size=3000
        c.qmin,c.qmax=4,56
        c.thread_count=1
        c.options={'bufsize':str(target//2),'minrate':str(target),'maxrate':str(target),
            'cpu-used':'-8','deadline':'realtime','lag-in-frames':'0','static-thresh':'1',
            'overshoot-pct':'15','undershoot-pct':'100','max-intra-rate':'400'}
        self.opened=now
    frame.pict_type=1 if force_keyframe else 0
    data=b''.join(bytes(p) for p in c.encode(frame))
    payloads=self._packetize(data,max_payload_size=config.max_payload_size,picture_id=self.picture_id)
    self.picture_id=(self.picture_id+1)%(1<<15)
    return payloads,vpx.convert_timebase(frame.pts,frame.time_base,vpx.VIDEO_TIME_BASE)
vpx.Vp8Encoder.encode=encode

class Track(MediaStreamTrack):
    def __init__(self,kind):
        super().__init__()
        self.kind=kind
        self.queue=asyncio.Queue(1 if kind=='video' else 6)
        self.contentHint='motion' if kind=='video' else 'music'

    def offer(self,item):
        if self.queue.full():self.queue.get_nowait()
        self.queue.put_nowait(item)

    async def recv(self):
        item=await self.queue.get()
        if self.kind=='audio':return item
        # Unpack off the event loop, and only pictures that will be sent.
        return await asyncio.get_running_loop().run_in_executor(None,self.picture,*item)

class Output:
    def __init__(self,peer):
        self.video=Track('video')
        self.audio=Track('audio')
        peer.addTrack(self.video)
        peer.addTrack(self.audio)
        self.clock=time.perf_counter()
        self.samples=0
        self.stamp=None
        self.pcm=bytearray()
        self.rate=None
        self.start=None
        self.lead=0
        self.tag=None
        self.video.picture=self.picture
        self.decoder=av.CodecContext.create('mjpeg','r')
        self.decoder.thread_count=1
        active.add(self)
        share()

    def close(self):
        active.discard(self)
        share()

    def picture(self,raw,pts):
        if raw[:4]==b'BGRX':
            w,h=struct.unpack_from('<HH',raw,4)
            frame=av.VideoFrame(w,h,'bgra')
            frame.planes[0].update(raw[8:])
        else:
            frame=self.decoder.decode(av.Packet(raw))[0]
        frame.pts=pts
        frame.time_base=Fraction(1,90000)
        return frame

    def push(self,p,channel):
        n=struct.unpack_from('<I',p)[0]
        tag=p[-4:] if p[-4:-2]==b'M2' else b''
        if tag and self.tag!=tag and channel.readyState=='open':
            self.tag=tag
            channel.send('faces:'+str(tag[2])+','+str(tag[3]))
        raw=memoryview(p)[4+n:len(p)-len(tag)]
        # Even time stamps: small delays on this side must not look like uneven motion.
        now=time.perf_counter()-self.clock
        self.stamp=now if self.stamp is None or abs(now-self.stamp-1/60)>.06 else self.stamp+1/60+(now-self.stamp-1/60)*.05
        self.video.offer((raw,int(self.stamp*90000)))
        self.hear(p[4:4+n])

    def hear(self,data):
        """The games run up to 2% fast, so their sound is longer than the time it is played in and the
        player's delay grows by the second. Stretch it to the real clock and send even 20 ms packets."""
        if len(data)>17640:data=data[-7056:]   # a backlog from starting up: keep the last 40 ms
        now=time.perf_counter()
        if data:
            if self.start is None:self.start=now
            lead=self.samples/48000+len(self.pcm)/192000-(now-self.start)
            if lead<-.12:                       # the game paused: carry on from here
                self.start=now-self.samples/48000-len(self.pcm)/192000
                self.lead=lead=0
            elif lead>.12:return                # far ahead: skip a moment instead of adding delay
            self.lead+=(lead-self.lead)*.05
            out=int(48000*(1-max(-.04,min(.04,self.lead))))
            data,self.rate=audioop.ratecv(data,2,2,44100,out,self.rate)
            self.pcm+=data
        while len(self.pcm)>=3840:
            sound=av.AudioFrame(format='s16',layout='stereo',samples=960)
            sound.planes[0].update(bytes(self.pcm[:3840]))
            del self.pcm[:3840]
            sound.sample_rate=48000
            sound.time_base=Fraction(1,48000)
            sound.pts=self.samples
            self.samples+=960
            self.audio.offer(sound)

def ice():
    servers=[RTCIceServer('stun:stun.cloudflare.com:3478')]
    key=os.environ.get('NITA_TURN_ID','')
    token=os.environ.get('NITA_TURN_SECRET','')
    if not (key and token):
        try:
            from turn_setup import load
            key,token=load()
        except (OSError,ValueError):return servers
    if not key or not token or not re.fullmatch('[a-zA-Z0-9_-]+',key):return servers
    try:
        req=urllib.request.Request('https://rtc.live.cloudflare.com/v1/turn/keys/'+key+'/credentials/generate-ice-servers',
            data=b'{"ttl":3600}',headers={'Authorization':'Bearer '+token,'Content-Type':'application/json'})
        with urllib.request.urlopen(req,timeout=4) as r:items=json.load(r)['iceServers']
        for item in items:
            urls=item['urls']
            for url in ([urls] if isinstance(urls,str) else urls):
                if url.startswith('turn:turn.cloudflare.com:3478') and 'tcp' not in url:
                    servers.append(RTCIceServer(url,item['username'],item['credential']))
                    return servers
    except Exception as e:print('TURN unavailable',type(e).__name__,flush=True)
    return servers
