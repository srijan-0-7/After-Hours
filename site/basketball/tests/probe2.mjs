import { World } from '../sim/world.js'; import { ACT, BTN, HOOPS } from '../core/config.js';
const face=(p,x,y,z)=>({yaw:Math.atan2(-(x-p.x),-(z-p.z)),pitch:Math.atan2(y-(p.y+p.eye),Math.hypot(x-p.x,z-p.z))});
const mk=(o={})=>{const w=new World(o.w||{});const p=w.addPlayer({x:0,z:-2,...o.p});const b=w.addBall();w.giveBall(p.id,b.id);return{w,p,b}};
const run=(w,n,f)=>{const ev=[];for(let i=0;i<n;i++){w.step(f(i));ev.push(...w.events)}return ev};
const cnt=(ev)=>{const c={};for(const e of ev)c[e.type]=(c[e.type]||0)+1;return c};
{ // dribble in place, walk, sprint, zigzag
 for(const [n,f] of Object.entries({still:()=>({mx:0,mz:0,yaw:0,pitch:0,b:0,a:0}),walk:i=>({mx:Math.sin(i/70),mz:Math.cos(i/70),yaw:0,pitch:0,b:0,a:0}),sprint:i=>({mx:0,mz:1,yaw:i/70,pitch:0,b:BTN.SPRINT,a:0}),reverse:i=>({mx:(i/40|0)%2?1:-1,mz:0,yaw:0,pitch:0,b:0,a:0}),protect:i=>({mx:0,mz:.6,yaw:i/60,pitch:0,b:BTN.PROTECT,a:0})})){
  const{w}=mk({p:{z:0}});const ev=run(w,1200,i=>({0:f(i)}));const c=cnt(ev);console.log('dribble',n,'hands',c.dribble||0,'bounce',c.bounce||0,'lost',ev.filter(e=>e.type==='lost').map(e=>e.why+'@'+e.tick).slice(0,3).join(),'pos',w.s.players[0].x.toFixed(1),w.s.players[0].z.toFixed(1));}
 const a=[1,2,4,5,6,7,8,9];let r=[];for(const m of a){const{w}=mk({p:{z:0}});const ev=run(w,400,i=>({0:{mx:0,mz:.5,yaw:i/100,pitch:0,b:0,a:i%80===40?m:0}}));r.push(m+':'+(cnt(ev).move||0)+'/'+(cnt(ev).lost||0))}console.log('moves count/lost',r.join(' '));
 const{w}=mk({p:{z:0}});const ev=run(w,600,i=>({0:{mx:0,mz:.5,yaw:0,pitch:0,b:0,a:i%8===0?(i%16?1:2):0}}));console.log('spam',cnt(ev));
}
for(const preset of['simulation','arcade'])for(const [n,x0,z0,extra] of [['layup',1.5,-6,{b:BTN.SPRINT}],['layup0',0,-6,{b:BTN.SPRINT}],['layupL',-3.5,-9,{b:0}],['dunk',0,-5,{d:1}],['dunk2',2,-5,{d:1,two:1}],['base',5.5,-11.8,{d:1}],['wind',0,-4,{d:1,a:ACT.LEGS}]]){
 const{w,p}=mk({w:{preset},p:{x:x0,z:z0}});const h=HOOPS[0];let ev=[],minb=9,st=-1,top=0;
 for(let i=0;i<300;i++){const f=face(p,h.x,3.05,h.z),d=Math.hypot(p.x,p.z-h.z);let b=extra.d?BTN.SPRINT:extra.b||0;if(st<0&&i>40&&d<(extra.d?4.4:2.7)&&p.ball>=0)st=i;
  if(st>=0){if(extra.d){if(i-st<120)b|=BTN.SHOOT|BTN.JUMP|(extra.two?2:0)}else if(p.shot?p.shot.t+1/60<p.shot.T:i-st<3)b|=BTN.SHOOT;}
  w.step({0:{mx:0,mz:d>.7&&i<200?1:0,...f,b,a:extra.a&&p.dk&&p.dk.ph==='air'&&p.dk.t<.05?extra.a:0}});top=Math.max(top,p.hr[1]);ev.push(...w.events);if(ev.some(e=>e.type==='score'||e.type==='miss'))break}
 const r=ev.find(e=>e.type==='release'),s=ev.find(e=>e.type==='score'||e.type==='miss');console.log(preset,n,r&&r.shot,r&&r.dist.toFixed(2),r&&r.label,'->',s&&s.type,s&&(s.dunk||(s.bank?'bank':s.swish?'swish':'rim')),'topHand',top.toFixed(2),cnt(ev).lost||'');
}
{ // pass, steal, block, rebound
 const w=new World({});const p=w.addPlayer({id:0,team:0,x:-2,z:-6}),q=w.addPlayer({id:1,team:0,x:3,z:-6,yaw:Math.PI/2});const b=w.addBall();w.giveBall(0,b.id);
 for(const bt of[0,BTN.STANCE]){w.giveBall(0,b.id);const ev=run(w,90,i=>({0:{mx:0,mz:0,yaw:-Math.PI/2,pitch:0,b:bt,a:i===20?ACT.PASS:0},1:{mx:0,mz:0,yaw:Math.PI/2,pitch:0,b:0,a:0}}));console.log('pass',ev.filter(e=>e.type==='pass'||e.type==='catch').map(e=>e.type+':'+e.kind+':'+e.player).join(' '))}
 // oop
 w.place(0,2,-4,0);w.place(1,-2.4,-6.5,0);w.giveBall(0,b.id);let ev=[],j=0;for(let i=0;i<200;i++){const h=HOOPS[0],d=Math.hypot(q.x,q.z-h.z),th=Math.hypot(b.p[0]-h.x,b.p[2]-h.z);const near=b.st==='pass'&&b.v[1]<0&&b.p[1]<4.6;if(near)j=1;
  w.step({0:{mx:0,mz:0,yaw:.2,pitch:.3,b:BTN.LOB,a:i===20?ACT.PASS:0},1:{mx:0,mz:d>1.0?1:0,...face(q,h.x,3.05,h.z),b:BTN.SPRINT|(j?BTN.JUMP|BTN.SHOOT:0),a:0}});ev.push(...w.events)}
 console.log('oop',ev.filter(e=>!['step','squeak','bounce'].includes(e.type)).map(e=>e.type+(e.player??'')+(e.oop?'*':'')).join(' '));
}
{ const w=new World({});const p=w.addPlayer({id:0,team:0,x:0,z:-6}),q=w.addPlayer({id:1,team:1,x:0,z:-7.3,yaw:Math.PI});const b=w.addBall();
 for(const prot of[0,2]){w.place(0,0,-6,0);w.place(1,0,-7.25,Math.PI);w.giveBall(0,b.id);const ev=run(w,400,i=>({0:{mx:0,mz:0,yaw:prot?1.6:0,pitch:0,b:prot,a:0},1:{mx:0,mz:0,yaw:Math.PI,pitch:0,b:BTN.STANCE|(i%50===5?1:0),a:0}}));console.log('steal prot',prot,cnt(ev))}
 for(const jt of[10,18,22,26,30,34]){w.place(0,0,-6,0);w.place(1,0,-6.95,Math.PI);w.giveBall(0,b.id);let sh=0;const ev=run(w,200,i=>{const s=p.shot;if(s&&!sh)sh=i;return{0:{mx:0,mz:0,...face(p,0,3.05,HOOPS[0].z),b:(!s&&i>=20&&i<23||s&&s.t+1/60<s.T)?1:0,a:0},1:{mx:0,mz:0,yaw:Math.PI,pitch:.3,b:BTN.STANCE|(sh&&i-sh>=jt&&i-sh<jt+5?BTN.JUMP:0),a:0}}});const r=ev.find(e=>e.type==='release');console.log('block jump+',jt,ev.filter(e=>['block','score','miss','rebound','steal','catch'].includes(e.type)).map(e=>e.type+e.player).slice(0,5).join(' '),'contest',r?.contest.toFixed(2),r?.shot)}
}
