"""One low-latency input/video path per seat. A bounded relay stays available when ICE fails."""
import asyncio, json, time, struct, sys, re
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent/'.live'/'rtc'))

class Seat:
    def __init__(self,ws,group,seat):
        self.ws,self.group,self.seat=ws,group,seat
        self.media=None
        self.peer=self.channel=self.task=None
        self.skip=False
        self.sent=self.ack=0
        self.direct=False
        self.lastping=0
        self.window=9
        self.inflight={}
        self.base_rtt=None
        self.remote_ready=asyncio.Event()
        self.ended=asyncio.Event()
        self.heard=time.perf_counter()
        self.probe=None

    def receive(self,data):
        self.heard=time.perf_counter()
        if isinstance(data,bytes):
            if len(data)==2 and data[0]<12 and data[1]<2:
                proc=self.group.get('proc')
                if proc:proc.stdin.write(bytes((self.seat*12+data[0],data[1])))
            elif len(data)==5 and data[0]==254:
                self.ack=max(self.ack,min(self.sent,struct.unpack_from('<I',data,1)[0]))
                sent=self.inflight.pop(self.ack,None)
                if sent is not None and not self.direct:
                    # Enough in flight for the best round trip measured plus about
                    # 100 ms of jitter. Never grow the window on a queue spike.
                    rtt=time.perf_counter()-sent
                    self.base_rtt=min(self.base_rtt or rtt,rtt)
                    self.window=max(6,min(40,int(self.base_rtt*66)+7))
            elif len(data)==1 and data[0]==253:
                self.group['refresh']=True
            return
        if data.startswith('ping:') and len(data)<36:
            if time.perf_counter()-self.lastping<.45:return
            self.lastping=time.perf_counter()
            if self.direct:self.channel.send(data)
            else:asyncio.create_task(self.ws.send(data))
        elif data.startswith('port:') and self.task and not self.probe:
            # Accept only the public endpoint of this authenticated transport, never an arbitrary address.
            import ipaddress
            ip,_,port=data[5:].partition('|')
            if ip==self.ws.request.headers.get('CF-Connecting-IP') and ipaddress.ip_address(ip).is_global and re.fullmatch('[0-9]{4,5}',port) and 1024<=int(port)<=65535:
                self.probe=asyncio.create_task(self.remote(ip,int(port)))
        elif data.startswith('offer:') and not self.task and len(data)<12000:
            self.task=asyncio.create_task(self.negotiate(data[6:]))

    async def remote(self,ip,port):
        try:
            await asyncio.wait_for(self.remote_ready.wait(),10)
            from aiortc import RTCIceCandidate
            await self.peer.addIceCandidate(RTCIceCandidate(component=1, foundation='1',ip=ip,port=port,
                priority=1694498815,protocol='udp',type='srflx',sdpMid=None,sdpMLineIndex=0))
        except Exception:pass

    async def negotiate(self,sdp):
        try:
            from aiortc import RTCPeerConnection, RTCSessionDescription, RTCConfiguration, RTCIceServer
            media=sdp.count('m=')==3 and 'm=video ' in sdp and 'm=audio ' in sdp
            if (not media and sdp.count('m=')!=1) or 'm=application ' not in sdp:return
            # Do not dial addresses supplied in an offer. Respond to authenticated ICE checks.
            sdp='\r\n'.join(line for line in sdp.splitlines() if not line.startswith(('a=candidate:', 'a=end-of-candidates')))+'\r\n'
            from cabinet_media import Output,ice
            from aiortc import RTCBundlePolicy
            pc=self.peer=RTCPeerConnection(RTCConfiguration(iceServers=await asyncio.to_thread(ice),bundlePolicy=RTCBundlePolicy.MAX_BUNDLE))
            @pc.on('datachannel')
            def accept(ch):
                if ch.label!='play' or self.channel:return ch.close()
                self.channel=ch
                self.switch(True)
                @ch.on('message')
                def on_message(data):self.receive(data)
                @ch.on('close')
                def on_close():self.switch(False)
            @pc.on('connectionstatechange')
            def on_state():
                if pc.connectionState in ('failed','closed'):self.ended.set()
            await pc.setRemoteDescription(RTCSessionDescription(sdp=sdp,type='offer'))
            # A disconnected virtual adapter can hold back every usable candidate
            # for five seconds. Bound STUN gathering on this bundled peer only.
            # Keep the full allocation timeout for configured TURN relays.
            gatherer=pc.sctp.transport.transport.iceGatherer
            conn=getattr(gatherer,'_connection',None)
            if getattr(conn,'get_component_candidates',None) and not conn.turn_server:
                from functools import partial
                conn.get_component_candidates=partial(conn.get_component_candidates,timeout=1.5)
            if media:
                self.media=Output(pc)
                from aiortc import RTCRtpSender
                for tr in pc.getTransceivers():
                    if tr.kind=='video':tr.setCodecPreferences([c for c in RTCRtpSender.getCapabilities('video').codecs if c.mimeType in ('video/VP8','video/rtx')])
            self.remote_ready.set()
            await pc.setLocalDescription(await pc.createAnswer())
            answer=pc.localDescription.sdp
            # Private network candidates are useful only for a player on this network.
            remote=self.ws.request.headers.get('CF-Connecting-IP')
            if remote and not any(line.startswith('a=candidate:') and line.split()[4]==remote for line in answer.splitlines()):
                import ipaddress
                out=[]
                for line in answer.splitlines():
                    if line.startswith('a=candidate:'):
                        if not ipaddress.ip_address(line.split()[4]).is_global:continue
                        line=re.sub(r' raddr [^ ]+ rport [0-9]+',' raddr 0.0.0.0 rport 0',line)
                    if line.startswith('c=IN '):line='c=IN IP4 0.0.0.0'
                    out.append(line)
                answer='\r\n'.join(out)+'\r\n'
            # Browsers hold sound back to line it up with pictures of the same stream. Give it its own.
            at=answer.find('m=audio')
            if at>=0:answer=answer[:at]+re.sub(r'(a=msid:)(\S+)',r'\1\2-sound',answer[at:],count=1)
            await self.ws.send('answer:'+answer)
        except Exception as error:
            print('Using relay:',type(error).__name__,flush=True)

    def switch(self,direct):
        self.direct=direct
        if direct and hasattr(self,'connected'):self.connected.set()
        self.ack=self.sent
        self.skip=True
        self.group['refresh']=True

    def writable(self):
        if self.direct and self.channel.readyState!='open':self.switch(False)
        if self.direct and self.media:return True
        ok=self.sent-self.ack<(5 if self.direct else self.window)
        if self.direct and self.channel.bufferedAmount>18000:ok=False
        return ok

    def send(self,packet):
        if self.skip and not packet[4]:return
        self.skip=False
        self.sent+=1
        data=struct.pack('<I',self.sent)+packet
        if self.direct:
            try:self.channel.send(data)
            except Exception:self.switch(False)
        else:
            self.inflight[self.sent]=time.perf_counter()
            self.inflight.pop(self.sent-64,None)
            return data

    async def linger(self):
        """The campus socket broke but the game's own connection still works: keep playing on it."""
        while self.direct and self.channel.readyState=='open' and time.perf_counter()-self.heard<10:
            try:await asyncio.wait_for(self.ended.wait(),1)
            except asyncio.TimeoutError:continue
            return

    async def close(self):
        if self.media:self.media.close()
        if self.probe:self.probe.cancel()
        if self.task:self.task.cancel()
        if self.peer:await self.peer.close()
