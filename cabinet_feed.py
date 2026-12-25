"""Compress each public cabinet feed once for all seats."""
import audioop, struct
from fractions import Fraction
import av
from av.video.reformatter import VideoReformatter

class Feed:
    def __init__(self):
        self.decoder=av.CodecContext.create('mjpeg','r')
        self.decoder.thread_count=1
        self.convert=VideoReformatter()
        self.encoder=None
        self.pcm=bytearray()
        
        self.index=0
        self.refresh=False

    def start(self,w,h):
        self.encoder=c=av.CodecContext.create('libvpx','w')
        c.width,c.height=w,h
        c.pix_fmt='yuv420p'
        c.time_base=Fraction(1,60)
        c.framerate=Fraction(60,1)
        c.bit_rate=620000
        c.thread_count=2
        c.gop_size=600  # the socket loses nothing; players ask for a full picture when they need one
        c.options={'deadline':'realtime','cpu-used':'7','lag-in-frames':'0','auto-alt-ref':'0','crf':'34','maxrate':'800000','bufsize':'400000'}
        c.open()

    def buffer_audio(self,p):
        n=struct.unpack_from('<I',p)[0]
        self.pcm.extend(p[4:4+n])
        if len(self.pcm)>14112:del self.pcm[:-14112]

    def encode(self,p,direct=False):
        n=struct.unpack_from('<I',p)[0]
        self.pcm.extend(p[4:4+n])


        tag=p[-4:] if p[-4:-2]==b'M2' else b''
        jpg=memoryview(p)[4+n:len(p)-len(tag)]
        if jpg[:4]==b'BGRX':
            w,h=struct.unpack_from('<HH',jpg,4)
            frame=av.VideoFrame(w,h,'bgra')
            frame.planes[0].update(jpg[8:])
        else:frame=self.decoder.decode(av.Packet(jpg))[0]
        if not self.encoder:self.start(frame.width,frame.height)
        frame=self.convert.reformat(frame,format='yuv420p',threads=1)
        frame.pict_type=1 if self.refresh else 0
        self.refresh=False
        frame.pts=self.index
        self.index+=1
        vp=self.encoder.encode(frame)[0]
        mono=audioop.tomono(bytes(self.pcm[-35280:]),2,.5,.5)
        self.pcm.clear()
        sound=audioop.lin2ulaw(audioop.ratecv(mono,2,1,44100,11025,None)[0],2)
        return struct.pack('<IBB',len(sound),vp.is_keyframe,len(tag))+tag+sound+bytes(vp)
