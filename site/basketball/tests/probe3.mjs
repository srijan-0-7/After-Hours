// finishing success over many approach angles, and dunks
import { World } from '../sim/world.js'; import { BTN, HOOPS } from '../core/config.js';
const h=HOOPS[0];
function go(preset,kind,ang,err,trig,speedBtn){const r=6.5,x=Math.sin(ang)*r,z=h.z+Math.cos(ang)*r;if(z<-13.9||Math.abs(x)>7.4)return null;const w=new World({preset});const p=w.addPlayer({x,z});const b=w.addBall();w.giveBall(0,b.id);let st=-1;
 for(let i=0;i<300;i++){const d=Math.hypot(p.x,p.z-h.z),yaw=Math.atan2(-(h.x-p.x),-(h.z-p.z));if(st<0&&d<trig&&p.ball>=0)st=i;let bt=speedBtn;if(st>=0)bt|=kind==='dunk'?5:(p.shot?p.shot.t+1/60<p.shot.T+err:i-st<3)?1:0;
 w.step({0:{mx:0,mz:d>.6?1:0,yaw,pitch:.35,b:bt,a:0}});for(const e of w.events)if(e.type==='score')return 1;else if(e.type==='miss'||e.type==='lost')return 0}return 0}
for(const preset of['simulation','arcade'])for(const kind of['layup','dunk'])for(const err of kind==='layup'?[-.1,-.05,0,.05,.1]:[0]){let s='',n=0,t=0;for(let a=-80;a<=80;a+=10)for(const tr of kind==='dunk'?[3.4,3.9,4.4]:[2.4,3.0,3.8]){const r=go(preset,kind,a/57.3,err,tr,8);if(r===null)continue;n++;t+=r;s+=r?'O':'.'}console.log(preset,kind,err,t+'/'+n,s)}
