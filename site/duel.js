/* Dusk Duel. Inputs only cross the wire. Both players advance the same
   integer simulation twice per server frame. All decoration uses a separate clock. */
window.createDuel=function(host){
const root=document.createElement('div');
root.id='duel';
root.hidden=true;
root.innerHTML=`
<style>
#duel{position:fixed;inset:0;z-index:9998;background:#150d08;color:#f6e9da;display:grid;place-items:center;touch-action:none;user-select:none;font:600 14px var(--body);isolation:isolate}
#duel[hidden],#duel [hidden],#duelPrompt[hidden]{display:none!important}
#duel canvas{display:block;position:static;width:100%;height:100%;image-rendering:pixelated}
#dStage{position:relative;width:min(100vw,177.778dvh);aspect-ratio:16/9;container-type:inline-size;overflow:hidden}
#duel button{cursor:pointer;color:inherit;font:inherit;letter-spacing:.04em;touch-action:none}
#dTools{position:absolute;display:flex;align-items:center;justify-content:space-between;left:2%;right:2%;top:2.8%;pointer-events:none}
#dTools button{pointer-events:auto;padding:.52em .9em;color:var(--tx);background:var(--w1);border:1px solid var(--edge);font:600 clamp(12px,1.25cqw,17px) var(--body);border-radius:4px}
#dTools button:hover{background:var(--w3);border-color:var(--am)}
#dStage:has(#dMenu[hidden]) #dTools{top:17%}
#dMenu{position:absolute;top:58%;left:50%;transform:translateX(-50%);width:26%;display:grid;gap:1.15cqw}
#dMenu button{background:var(--w1);color:var(--tx);border:1px solid var(--edge);border-radius:4px;padding:.85cqw 0;font:700 1.5cqw var(--head)}
#dMenu button:first-child{background:var(--am);color:var(--dk);border-color:var(--am)}
#dMenu button:hover,#dMenu button:focus-visible{background:var(--am2);color:var(--dk);outline:2px solid var(--am2);outline-offset:2px}
#dMenu button:active{translate:0 .35cqw}
#dKeys{position:absolute;bottom:2.8%;left:0;right:0;display:flex;justify-content:center;align-items:center;gap:1.9cqw;font:600 1.2cqw var(--body);text-shadow:0 1px 3px #000}
#dKeys kbd{display:inline-block;padding:.2em .45em;background:var(--w0);color:var(--tx);border:1px solid var(--edge);border-radius:3px}
body.dueling #homeShot,body.dueling #snowHud,body.dueling #cc,body.dueling #ticker,body.dueling #bar{display:none!important}
.touch #dKeys{display:none}.touch #dMenu{width:max(240px,34%);top:52%;gap:8px}.touch #dMenu button{min-height:46px;font-size:15px;padding:0 10px}.touch #dTools button{min-width:44px;min-height:44px;font-size:13px}
@media(orientation:portrait){
 #dStage{overflow:visible}#dTools{top:-17vw}#dMenu{width:62%;top:110%;gap:12px}
 #dMenu button{font-size:4vw;padding:3vw}
}
</style>
<div id="dStage">
 <canvas id="dScreen" width="640" height="360" aria-label="Dusk Duel rooftop fighting game"></canvas>
 <div id="dTools"><button id="dExit">Back to campus</button><div><button id="dSound">Sound on</button> <button id="dFull" aria-label="Toggle fullscreen">⛶</button></div></div>
 <div id="dMenu"><button id="dSolo">Play solo</button><button id="dMulti">Play with someone</button></div>
 <div id="dKeys"><span><kbd>A</kbd> <kbd>D</kbd> Move</span><span><kbd>W</kbd> Jump</span><span><kbd>J</kbd> Punch</span><span><kbd>K</kbd> Kick</span><span><kbd>L</kbd> Guard</span><span><kbd>Space</kbd> Burst</span></div>
</div>`;
document.body.append(root);
const el=id=>document.getElementById(id),cv=el('dScreen'),menu=el('dMenu');
let ctx=cv.getContext('2d',{alpha:false});
const ink='#170f2a',cream='#fff3cc',gold='#ffce53',red='#ff5334',blue='#42eee2';
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h))};
function poly(c,...v){
 ctx.fillStyle=c;ctx.beginPath();
 for(let i=0;i<v.length;i+=2)ctx.lineTo(Math.round(v[i]),Math.round(v[i+1]));
 ctx.closePath();ctx.fill()
}
function line(c,w,...v){
 ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();
 for(let i=0;i<v.length;i+=2)ctx.lineTo(Math.round(v[i]),Math.round(v[i+1]));
 ctx.stroke()
}
function disk(x,y,r,c){ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()}
function text(s,x,y,size,c=cream,align='center',face='monospace'){
 ctx.font='900 '+size+'px '+face;ctx.fillStyle=c;ctx.textAlign=align;ctx.fillText(s,x,y)
}
function wash(y,h,colors){
 const g=ctx.createLinearGradient(0,y,0,y+h);
 colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c));rect(0,y,640,h,g)
}
function backdrop(){
 const prev=ctx,layer=document.createElement('canvas');layer.width=640;layer.height=360;ctx=layer.getContext('2d');
 let seed=717;
 const rnd=n=>{seed=seed*16807%2147483647;return Math.floor(seed/2147483647*n)};
 wash(0,213,['#342153','#9e4677','#f26061','#ffad64','#ffe09a']);
 const halo=ctx.createRadialGradient(320,140,23,320,140,170);halo.addColorStop(0,'#ffdc6ccc');halo.addColorStop(1,'#ff652900');rect(0,0,640,235,halo);
 disk(320,136,56,'#ffe395');disk(320,136,53,'#fff8bb');
 for(let i=0;i<40;i++){
  const x=rnd(740)-100,y=12+rnd(140),w=20+rnd(95);
  for(let j=0;j<6;j++)rect(x+rnd(w),y+rnd(8),rnd(w),1+rnd(3),y<80?'#e6708155':'#ffab6c77')
 }
 for(let j=0;j<3;j++){
  for(let x=0;x<640;x+=3){
   const y=159+j*16+Math.sin(x/34+j)*11+Math.sin(x/13)*4+rnd(4);
   rect(x,y,3,236-y,['#d35860','#a04362','#74355a'][j])
  }
 }
 for(let j=0;j<3;j++)for(let x=-6;x<640;){
  const w=12+rnd(38),y=170+20*j-rnd(34),c=['#7e3656','#50274c','#302044'][j];
  rect(x,y,w,255-y,c);rect(x,y,w,2,'#ff8956');rect(x+3,y-5,7,5,c);
  if(rnd(3)===0){rect(x+6,y-19,1,17,c);rect(x+3,y-16,9,1,c)}
  for(let a=x+4;a<x+w-3;a+=6)for(let b=y+6;b<246;b+=7)if(rnd(4)===0)rect(a,b,3,3,rnd(2)?'#ffae58':'#dd666a');
  x+=w+1
 }
 // Campus water tower and rooftop relay masts.
 for(const x of [82,572]){
  for(let y=112;y<225;y+=20){line(ink,2,x-12,y,x+12,y+20,x+12,y,x-12,y+20,x-12,y)}
  rect(x-15,110,3,132,ink);rect(x+12,110,3,132,ink)
 }
 rect(59,89,46,32,ink);rect(56,90,52,4,'#292044');poly(ink,55,90,82,76,109,90);
 rect(62,94,37,23,'#44203b');rect(97,94,5,23,'#cc5751');text('NITA',81,109,11,'#f39e71');
 for(const x of [23,515,605]){
  rect(x,44,4,199,ink);rect(x-11,61,26,3,ink);rect(x-7,49,19,2,ink);
  for(let k=0;k<3;k++){
   ctx.beginPath();ctx.moveTo(x+2,63+k*4);ctx.quadraticCurveTo(x-70,130+k*4,x-181,48+k*9);ctx.strokeStyle=ink;ctx.lineWidth=1.3;ctx.stroke()
  }
 }
 for(const x of [0,411]){
  rect(x,192,229,2,ink);
  for(let i=0;i<=228;i+=38)rect(x+i,192,3,62,ink);
  for(let i=0;i<225;i+=9)for(let j=0;j<6;j++)line('#30204088',1,x+i,194+j*9,x+i+5,199+j*9,x+i+9,194+j*9)
 }
 rect(0,244,640,16,'#221730');rect(0,245,640,2,'#d66357');
 wash(260,100,['#984459','#582847','#23182f','#120f21']);
 for(let x=-240;x<900;x+=50)line('#281834',2,x,360,320+(x-320)*.49,260);
 for(const y of [263,271,285,308,342]){rect(0,y,640,2,'#28162f');rect(0,y+2,640,1,'#ed796344')}
 for(let i=0;i<210;i++)rect(320+rnd(140)-70,260+rnd(52),rnd(24),1,'#ffae6744');
 ctx=prev;return layer
}
const city=backdrop();
function scene(t){
 ctx.drawImage(city,0,0);
 for(let i=0;i<38;i++){
  const x=(i*137+t*(11+i%8))%660-10,y=(i*71+t*12)%310;
  rect(x,y,1+i%3,1,i%2?cream:'#ffc08f')
 }
 for(let i=0;i<5;i++){
  const x=(t*10+106+i*16)%720-30,y=79+Math.sin(i*3)*7+Math.sin(t+i)*2;
  line('#562840',1,x-4,y-Math.sin(t*5+i)*3,x,y,x+4,y-Math.sin(t*5+i)*3)
 }
 for(const x of [23,515,605])disk(x+2,43,2,Math.sin(t*3)>0?'#ff342b':'#9a2a42')
}
// Segments are drawn in joint space, with separate shadow, midtone and rim.
function limb(a,b,w,v,c,s,r){
 const dx=b[0]-a[0],dy=b[1]-a[1],n=Math.hypot(dx,dy);
 ctx.save();ctx.translate(...a);ctx.rotate(Math.atan2(dy,dx));
 poly(ink,-3,-w,n,-v-2,n+3,0,n,v+2,-3,w+1,-5,0);
 poly(s,-2,-w+2,n,-v,n,v,0,w-1,-3,0);
 poly(c,0,-w+2,n,-v,n*.83,0,n*.46,-2,n*.25,w-2,0,1);
 line(r,1,0,-w+1,n*.72,-v);ctx.restore()
}
function fighter(p,i,t,scale=1){
 const main=i?blue:red,mid=i?'#118c9e':'#bd2236',dark=i?'#214668':'#721c3b',hair=i?'#362044':'#19152e',skin=i?'#f5ad74':'#cd7455',shade=i?'#bc574f':'#8d4043';
 const punch=p.move===1,kick=p.move===2,burst=p.move===3;
 const wind=p.move?Math.min(1,p.age/[0,5,11,16][p.move]):0;
 const a=p.move?wind*clamp((p.end-p.age)/9,0,1):0;
 const swing=Math.sin(t*13)*p.walk,hop=p.y>0?1:0,guard=p.guard?1:0;
 const bob=Math.round(Math.sin(t*4+i)*1.5+Math.abs(swing)*3)+guard*4;
 const hit=p.stun>0?1:0,lean=8*a-9*hit+guard*2;
 const x=p.x,y=288-p.y;
 ctx.save();ctx.translate(x,288);ctx.scale(scale,scale);
 ctx.fillStyle='#140d29ab';ctx.beginPath();ctx.ellipse(0,1,46-p.y*.1,5,0,0,Math.PI*2);ctx.fill();ctx.restore();
 ctx.save();ctx.translate(Math.round(x),Math.round(y));ctx.scale(p.dir*scale,scale);
 if(p.hp<=0){ctx.rotate(-1.48);ctx.translate(12,-7)}
 const hip=[-3,-43+bob],chest=[lean,-74+bob],head=[lean+6,-93+bob+hit*4];
 const boot=(q,lift)=>{
  ctx.save();ctx.translate(...q);ctx.rotate(-lift);
  poly(ink,-6,-10,5,-11,7,-6,15,-2,15,2,-7,2);
  poly(main,-5,-9,4,-9,7,-4,13,-2,13,0,-5,0);rect(-5,-3,7,2,dark);rect(-6,0,20,2,cream);rect(2,-7,4,2,cream);ctx.restore()
 };
 const leg=(knee,ankle,front,lift)=>{
  limb(hip,knee,12,9,front?'#46416c':'#312c52','#231d40',front?'#887097':mid);
  limb(knee,ankle,10,5,front?'#38375b':'#292443','#1b1834',front?main:dark);
  line(mid,3,hip[0]-3,hip[1]+3,knee[0]-3,knee[1]);boot(ankle,lift)
 };
 leg([-18+swing*11,-24+bob],[-32+swing*16,-2-hop*12],false,0);
 const reach=kick?a:0;
 leg([22-swing*9+9*reach,-30+bob-31*reach-12*hop],[26-swing*15+39*reach,-2-67*reach-22*hop],true,reach*.95);
 const arm=(from,elbow,fist,front)=>{
  limb(from,elbow,9,7,front?main:mid,dark,cream);
  limb(elbow,fist,7,5,front?skin:shade,shade,'#ffdf99');
  const [fx,fy]=fist;
  ctx.save();ctx.translate(fx,fy);
  poly(ink,-8,-5,-4,-9,5,-9,9,-5,8,3,3,7,-6,6);
  poly(front?main:mid,-6,-4,-3,-7,4,-7,7,-4,6,2,0,4,-5,3);
  rect(-5,2,9,3,mid);rect(-3,-7,7,2,'#ffebbb');rect(-7,4,8,3,cream);ctx.restore()
 };
 arm([lean+6,chest[1]], [lean+18+13*a,-53+bob-11*a], [lean+28+((burst||punch)?26:0)*a-guard*10,-73+bob-guard*19],false);
 // Jacket, undershirt and belt.
 ctx.save();ctx.translate(...chest);
 poly(ink,-17,-5,4,-11,16,-5,16,8,8,24,9,35,-19,35,-15,19,-20,5);
 poly(main,-15,-3,1,-9,13,-4,14,8,6,23,7,30,-17,31,-14,16);
 poly(dark,-14,2,-4,9,1,22,-5,18,-2,29,-17,30,-13,16);
 poly(ink,2,-8,11,-5,12,9,6,24,2,28,5,9);
 poly(cream,-5,-7,1,-10,6,6,5,13);rect(-17,27,25,5,ink);rect(-3,27,7,4,gold);
 poly(mid,-16,25,-24,41,-12,36,-5,27);
 ctx.restore();
 ctx.save();ctx.translate(...head);
 const flutter=Math.sin(t*7)*3;
 poly(ink,-7,-7,-20,-6,-36,-13+flutter,-52,-9+flutter,-36,-6+flutter,-20,-1,-7,-1);
 poly(main,-7,-6,-21,-5,-36,-12+flutter,-48,-9+flutter,-35,-8+flutter,-19,-2,-8,-2);
 if(i){
  disk(-11,-10,10,ink);disk(-11,-11,7,hair);rect(-14,-17,7,2,'#925875');
  poly(hair,-12,-7,-25,1,-24,14,-37,25+flutter,-24,21,-17,11,-18,2)
 }
 poly(ink,-12,-10,0,-16,12,-10,12,0,15,5,11,6,9,13,1,14,-8,9,-12,0);
 poly(skin,-7,-7,10,-7,10,0,13,4,10,5,8,11,2,12,-6,5);
 poly(shade,-7,-4,1,-2,4,5,1,9,8,11,2,12,-8,6);
 poly(hair,-12,4,-16,-4,-12,-7,-17,-13,-8,-12,-8,-19,0,-15,6,-20,7,-14,16,-14,10,-7,8,-3,1,-6,-2,-2,-5,3);
 poly(i?'#744262':'#514061',-11,-11,-6,-10,-6,-15,1,-12,7,-15,4,-10,-1,-8);
 poly(main,-13,-6,10,-8,10,-5,-13,-2);rect(-11,-5,10,1,cream);
 line(ink,2,2,-3,10,0);rect(5,0,5,2,cream);rect(8,0,2,2,ink);rect(7,7,4,1,ink);
 if(i){poly(dark,-5,5,11,4,9,12,1,14,-5,10);rect(1,6,9,2,main)}
 ctx.restore();
 const extension=(punch||burst)?a:0;
 arm([lean-11,chest[1]+2],[lean-16+41*extension,-52+bob-20*extension-guard*9],[lean+4+48*extension+guard*3,-68+bob-9*extension-guard*18],true);
 if(p.guard){line('#acfbff',2,31,-94,37,-78,31,-61)}
 if(burst&&a>.4){disk(lean+56,-75,14*a,main);disk(lean+56,-75,9*a,cream)}
 ctx.restore()
}
function newPlayer(i){
 return {x:i?438:202,y:0,vy:0,hp:100,dir:i?-1:1,move:0,age:0,end:0,walk:0,stun:0,guard:false,charge:0,push:0,buffer:0,prev:0}
}
let ps=[],wins,round,clock,delay,freeze,phase='menu',match=null,seat=0,mask=0,taps=0,fx=[],winner=-1,roundWin=-1,soloAI=0,seed=0;
const moves=[null,{wind:5,end:18,damage:8,range:84},{wind:11,end:29,damage:15,range:95},{wind:16,end:39,damage:26,range:112}];
let audio,muted=false;
function tone(hz,end,length=.09,vol=.045,type='square'){
 if(muted||!audio||audio.state!=='running')return;
 const osc=audio.createOscillator(),gain=audio.createGain(),now=audio.currentTime;
 osc.type=type;osc.frequency.value=hz;osc.frequency.exponentialRampToValueAtTime(end,now+length);
 gain.gain.value=vol;gain.gain.exponentialRampToValueAtTime(.0001,now+length);
 osc.connect(gain).connect(audio.destination);osc.start();osc.stop(now+length)
}
function sound(){
 try{audio??=new AudioContext();audio.resume().catch(()=>{})}catch{}
}
function resetRound(){
 ps=[newPlayer(0),newPlayer(1)];clock=60*45;freeze=0;fx=[];delay=99;phase='intro';round++;soloAI=0
}
function random(n){seed=seed*16807%2147483647;return seed%n}
function brain(){
 const [a,b]=ps,d=Math.abs(a.x-b.x),toward=b.x>a.x?1:2;
 if(clock%11===0){
  soloAI=d>82?toward:0;
  if(d<105&&a.move&&random(5)<2)soloAI=32;
  else if(d<96&&random(10)<6)soloAI=b.charge>=100?64:random(2)?8:16;
  else if(d<70&&random(4)===0)soloAI=toward===1?2:1;
  else if(d>130&&random(12)===1)soloAI|=4
 }
 return soloAI
}
function move(p,other,keys){
 const edge=keys&~p.prev;p.prev=keys;
 p.dir=p.x<=other.x?1:-1;p.guard=false;p.walk=0;
 p.y+=p.vy;p.vy-=.62;if(p.y<=0){p.y=0;p.vy=0}
 p.x+=p.push;p.push*=.72;
 if(p.stun>0){p.stun--;return}
 if(p.move&&++p.age>=p.end)p.move=0;
 if(edge&88){p.buffer=edge&88;p.ttl=7}
 if(p.ttl>0)p.ttl--;else p.buffer=0;
 if(p.move){
  if(p.move===3&&p.age>8&&p.age<=16)p.x+=p.dir*4;
  return
 }
 p.guard=!!(keys&32)&&p.y===0;
 if(p.guard)return;
 if(edge&4&&p.y===0){p.vy=10;tone(160,480)}
 const v=Number(!!(keys&2))-Number(!!(keys&1));
 p.walk=v;p.x+=v*(p.y?3:3.45);
 if(p.buffer){
  const m=p.buffer&64?3:p.buffer&16?2:1;p.buffer=0;
  if(m===3&&p.charge<100)return;
  if(m===3)p.charge=0;
  p.move=m;p.age=0;p.end=moves[m].end;tone(m===3?720:220,66,.14,.023,'sawtooth')
 }
}
function hit(attacker,target){
 const m=moves[attacker.move];
 if(!m||attacker.age!==m.wind||Math.abs(attacker.x-target.x)>m.range||Math.abs(attacker.y-target.y)>51)return null;
 return {attacker,target,m,blocked:target.guard}
}
function impact({attacker:a,target:b,m,blocked}){
 const damage=blocked?Math.floor(m.damage*.14):m.damage;
 b.hp=Math.max(0,b.hp-damage);b.push=a.dir*(blocked?3:m.damage*.53);
 b.charge=Math.min(100,b.charge+damage*1.6);a.charge=Math.min(100,a.charge+(blocked?3:14));
 if(!blocked){b.stun=m.damage>10?16:10;b.move=0;b.buffer=0}
 freeze=blocked?2:5;
 fx.push({x:b.x-a.dir*15,y:215-b.y,age:0,color:blocked?blue:gold});
 tone(blocked?630:145,blocked?240:30,.21,.12,'triangle');tone(150,42,.12,.07,'sawtooth')
}
function tick(a,b){
 if(phase==='intro'){if(!--delay)phase='play';if(delay===28)tone(330,880,.25);return}
 if(phase==='between'){
  if(!--delay){
   if(Math.max(...wins)>=2||round>=3){
    winner=Math.sign(wins[0]-wins[1])===1?0:wins[1]>wins[0]?1:-1;
    phase='over';
    if(match)host.send('duelDone',{mid:match.id,winner});else result()
   }else resetRound()
  }
  return
 }
 if(phase!=='play')return;
 if(freeze){freeze--;return}
 clock--;
 if(!match)b=brain();
 const [p,q]=ps;
 move(p,q,a);move(q,p,b);
 if(Math.abs(p.x-q.x)<43&&Math.abs(p.y-q.y)<58){
  const center=clamp((p.x+q.x)/2,59,581),sign=p.x<=q.x?1:-1;
  p.x=center-22*sign;q.x=center+22*sign
 }
 for(const player of ps)player.x=clamp(player.x,36,604);
 const blows=[hit(p,q),hit(q,p)].filter(Boolean);blows.forEach(impact);
 if(!clock||!p.hp||!q.hp){
  roundWin=p.hp===q.hp?-1:p.hp>q.hp?0:1;if(roundWin!==-1)wins[roundWin]++;
  phase='between';delay=108;tone(280,42,.6,.1)
 }
}
function banner(word,y,size,c){
 ctx.save();ctx.translate(320,y);ctx.transform(1,0,-.16,1,0,0);
 ctx.textAlign='center';ctx.font='1000 '+size+'px Arial Black,Arial,sans-serif';
 ctx.lineJoin='round';ctx.lineWidth=8;ctx.strokeStyle=ink;ctx.strokeText(word,0,4);
 ctx.fillStyle='#b02840';ctx.fillText(word,0,5);ctx.lineWidth=4;ctx.strokeText(word,0,0);
 ctx.fillStyle=c;ctx.fillText(word,0,0);ctx.restore()
}
function title(t){
 const a=newPlayer(0),b=newPlayer(1);a.x=105;b.x=535;
 fighter(a,0,t,1.88);fighter(b,1,t+.3,1.88);
 rect(242,43,156,15,ink);text('K P   /   A R C A D E',320,54,9,gold);
 banner('DUSK',124,69,cream);banner('DUEL',179,69,gold);
 for(const [x,n,c] of [[107,'KIRAN',red],[535,'TARA',blue]]){
  poly(ink,x-45,295,x+49,295,x+41,312,x-53,312);
  rect(x-32,294,68,2,c);text(n,x,308,13,cream)
 }
}
function draw(t){
 scene(t);
 if(phase==='menu'){title(t);return}
 if(!ps.length)return;
 ctx.save();
 if(freeze>2)ctx.translate(freeze%2?3:-3,2);
 ps.forEach((p,i)=>fighter(p,i,t,1.13));
 fx=fx.filter(f=>f.age<12);
 for(const f of fx){
  for(let i=0;i<10;i++){
   const u=i*.628,r=6+f.age*3;
   line(i%2?cream:f.color,3,f.x+Math.cos(u)*r,f.y+Math.sin(u)*r,f.x+Math.cos(u)*(r+12-f.age),f.y+Math.sin(u)*(r+12-f.age))
  }
  f.age++
 }
 ctx.restore();
 rect(0,0,640,47,'#130e24b0');
 for(let i=0;i<2;i++){
  const p=ps[i],x=i?354:32,c=i?blue:red;
  rect(x-2,35,258,18,ink);rect(x,37,254,14,'#672a43');
  const w=Math.round(254*p.hp/100);
  rect(i?x+254-w:x,37,w,14,c);rect(i?x+254-w:x,37,w,3,cream);
  for(let j=1;j<10;j++)rect(x+j*25.4,37,1,14,'#190f2533');
  const n=i?'TARA':'KIRAN',label=i===seat?'YOU':match?host.name(match.ids[i]):'CPU';
  text(n,x+(i?254:0),31,14,cream,i?'right':'left','Arial Black,Arial');
  text(label.slice(0,14),x+(i?199:62),30,10,c,i?'right':'left');
  for(let j=0;j<2;j++)disk(x+(i?6+j*12:247-j*12),26,4,wins[i]>j?gold:ink);
  const power=Math.round(96*p.charge/100);
  rect(x+(i?156:-2),54,100,8,ink);rect(x+(i?254-power:0),56,power,4,gold);
  if(p.charge>=100)text('BURST',i?x+207:x+48,73,10,cream)
 }
 poly(ink,286,13,354,13,346,56,294,56);text(String(Math.ceil(clock/60)).padStart(2,'0'),320,45,30,cream);
 text('R'+round,320,68,11,ink);
 if(phase==='intro')banner(delay>28?'ROUND '+round:'FIGHT',161,42,delay>28?cream:gold);
 if(phase==='between')banner(!clock?'TIME':roundWin<0?'DRAW':'K.O.',158,57,gold);
 if(phase==='over'){
  rect(0,0,640,360,'#10092180');banner(endText||'FINAL',162,endText.length>12?25:42,cream);
  text(wins.join('  –  '),320,191,20,gold)
 }
}
let last=0,acc=0,lastNet=0,endText='',held=new Map(),active=false;
const bindings={KeyA:1,ArrowLeft:1,KeyD:2,ArrowRight:2,KeyW:4,ArrowUp:4,KeyJ:8,KeyK:16,KeyL:32,Space:64};
function update(){
 let v=0;for(const bit of held.values())v|=bit;
 if(v===mask)return;
 taps|=v&~mask;mask=v;
 if(match)host.send('duelInput',{mid:match.id,mask});
}
// fingers: the stick walks and jumps, the four moves lie on the arc
let pad=null;
const hold=(id,bit,on)=>{if(on)held.set(id,bit);else held.delete(id);update()};
function dress(){
 if(!active||!NitaPad.device.touch||phase==='menu'||phase==='over'){pad?.hide();return}
 pad??=NitaPad.create({stick:{run:false,move:s=>{hold('left',1,s.x<-.35);hold('right',2,s.x>.35);hold('up',4,s.y>.55)}},
  actions:[['punch','Punch',8],['kick','Kick',16],['guard','Guard',32],['burst','Burst',64]].map(([id,label,bit],i)=>({id,icon:id,label,big:!i,down:()=>hold(id,bit,true),up:()=>hold(id,bit,false)}))});
 pad.el.style.zIndex=9998;pad.show()
}
NitaPad.onchange(dress);
function clear(){held.clear();update();taps=0}
function frame(now){
 if(!active)return;
 if(!match&&phase!=='menu'&&!NitaPad.turned){
  acc+=Math.min(80,now-last);
  while(acc>=1000/60){tick(mask|taps,0);taps=0;acc-=1000/60}
 }
 last=now;draw(now/1000);
 if(match&&performance.now()-lastNet>4500)banner('Waiting for connection',200,18,gold);
 requestAnimationFrame(frame)
}
function activate(){
 if(!active){active=true;root.hidden=false;document.body.classList.add('dueling');host.enter();last=performance.now();requestAnimationFrame(frame)}
}
function toggleFull(){
 if(document.fullscreenElement)document.exitFullscreen()?.catch(()=>{});
 else document.documentElement.requestFullscreen?.()?.catch(()=>{})
}
function open(full=true){
 activate();if(full&&!document.fullscreenElement)toggleFull();
 sound();clear();phase='menu';menu.hidden=false;dress();
 el('dSolo').textContent='Play solo';el('dMulti').textContent='Play with someone';el('dExit').textContent='Back to campus'
}
function start(m=null){
 activate();sound();clear();match=m;seat=m?m.ids.indexOf(host.id()):0;
 lastNet=performance.now();menu.hidden=true;el('dExit').textContent='Leave';
 seed=1+Math.floor(Math.random()*1000000);round=0;wins=[0,0];acc=0;resetRound();dress();
 if(match)host.send('ready',{mid:m.id})
}
function result(msg){
 endText=msg||(winner===-1?'DRAW':winner===seat?'VICTORY':'DEFEAT');
 phase='over';menu.hidden=false;dress();el('dSolo').textContent='Play solo';el('dMulti').textContent='Play with someone';el('dExit').textContent='Back to campus'
}
function end(msg){
 if(!match)return;
 match=null;clear();result(msg==='Final'?'':msg.slice(0,30))
}
function leave(){
 if(match){host.send('leave',{mid:match.id});match=null}
 clear();
 if(phase!=='menu'&&phase!=='over'){open(false);return}
 active=false;dress();root.hidden=true;document.body.classList.remove('dueling');
 if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
 host.exit()
}
function net(d){
 if(match?.id!==d.mid)return;
 lastNet=performance.now();
 for(let n=0;n<d.count;n++){
  tick(d.held[0]|(n?0:d.pressed[0]),d.held[1]|(n?0:d.pressed[1]));
  tick(...d.held)
 }
}
el('dSolo').onclick=()=>start();
el('dMulti').onclick=()=>{sound();host.multi()};
el('dExit').onclick=leave;el('dFull').onclick=toggleFull;
el('dSound').onclick=()=>{sound();muted=!muted;el('dSound').textContent=muted?'Sound off':'Sound on';tone(420,540)};
for(const event of ['keydown','keyup'])window.addEventListener(event,e=>{
 if(!active||host.modal())return;
 if(e.code==='Escape'&&event==='keydown'&&!e.repeat){e.stopImmediatePropagation();leave();return}
 const bit=bindings[e.code];
 if(!bit||phase==='menu'||phase==='over'){e.stopImmediatePropagation();return}
 e.preventDefault();e.stopImmediatePropagation();
 if(event==='keydown')held.set(e.code,bit);else held.delete(e.code);
 update()
},true);
addEventListener('blur',clear);
document.addEventListener('visibilitychange',clear);
draw(0);
return {open,start,net,end,screen:cv,get active(){return active},get mid(){return match?.id},get playing(){return active&&!['menu','over'].includes(phase)}}
}
