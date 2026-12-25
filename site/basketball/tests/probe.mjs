import { World } from '../sim/world.js'; import { BTN, HOOPS } from '../core/config.js';
const face=(p,x,y,z)=>({yaw:Math.atan2(-(x-p.x),-(z-p.z)),pitch:Math.atan2(y-(p.y+p.eye),Math.hypot(x-p.x,z-p.z))});
export function shoot(x,z,{err=0,dyaw=0,assist=.6,preset='simulation',vx=0,mx=0,mz=0,pre=0}={}){
 const w=new World({assist,preset});const p=w.addPlayer({x,z});const b=w.addBall();w.giveBall(0,b.id);let out=null,rel=null;let t0=-1;
 for(let i=0;i<360;i++){const a=face(p,0,3.05,HOOPS[0].z);let bt=0;const k=i-30-pre;
  if(k>=0&&!rel){const s=p.shot;const T=s?s.T:.7;if(!s||s.t+1/60<T+err)bt=BTN.SHOOT;}
  w.step({0:{mx:k<0?mx:mx,mz:k<0?mz:mz,yaw:a.yaw+dyaw,pitch:a.pitch,b:bt,a:0}});
  for(const e of w.events){if(e.type==='release')rel=e;if(e.type==='score'||e.type==='miss')out=out||e;}
  if(out)break;}
 return{out,rel,w}}
if(process.argv[1].endsWith('probe.mjs')){
 for(const [x,z] of [[0,-8.2],[0,-10],[3,-9],[0,-5.4],[4.8,-7.6],[6.8,-12.4],[0,-2],[0,0]]){
  const row=[];for(const e of[-.1,-.07,-.05,-.033,-.016,0,.016,.033,.05,.07,.1]){const r=shoot(x,z,{err:e});row.push(r.out?(r.out.type==='score'?(r.out.swish?'S':r.out.bank?'B':'r'):'.'):'?')}
  const r=shoot(x,z);console.log([x,z],r.rel?.shot,r.rel?.dist.toFixed(1),row.join(' '),r.rel&&[r.rel.label,(r.rel.angle*57.3).toFixed(0),r.rel.speed.toFixed(1)],'entry',r.out?.entryAngle?.toFixed(2))}
}
