import {chromium} from 'playwright';
import {globSync} from 'node:fs';
const [, ,game, count]=process.argv;
const executablePath=globSync(process.env.LOCALAPPDATA.replaceAll('\\','/')+'/ms-playwright/chromium_headless_shell-*/**/chrome-headless-shell.exe').at(-1);
const browser=await chromium.launch({executablePath,args:['--disable-background-timer-throttling','--disable-backgrounding-occluded-windows','--disable-renderer-backgrounding','--autoplay-policy=no-user-gesture-required','--enable-unsafe-swiftshader']});
process.stdin.on('end',()=>browser.close());
const page=await browser.newPage({extraHTTPHeaders:{'X-Local-Key':process.env.CAB_KEY}});
page.on('pageerror',e=>console.error(e.message));
page.on('crash',()=>process.exit(1));
await page.exposeFunction('deliver',(jpeg,pcm,faces)=>new Promise(resolve=>{
 const a=Buffer.from(pcm,'base64'),j=Buffer.from(jpeg,'base64'),h=Buffer.alloc(8);
 h.writeUInt32LE(4+a.length+j.length+faces.length);h.writeUInt32LE(a.length,4);
 process.stdout.write(Buffer.concat([h,a,j,Buffer.from(faces)]),resolve);
}));
await page.goto(process.env.CAB_URL+'/kp/play'+(game==='duel'?'':'?'+game));
await page.waitForFunction(()=>window.cabLoaded==='solo');
await page.evaluate(async duo=>{
 // MAME hands us the software framebuffer. The headless browser never needs to upload or display it.
 for(const G of [window.WebGLRenderingContext,window.WebGL2RenderingContext])if(G){
   G.prototype.texSubImage2D=function(...a){
     if(a[4]===WIDE&&a[5]===HIGH&&a[8]?.byteLength===WIDE*HIGH*4){shot=a[8];onPicture?.(shot)}
   };
   for(const f of ['drawArrays','drawElements'])G.prototype[f]=function(){drawn++}
 }
 const cv=document.createElement('canvas');cv.width=WIDE;cv.height=HIGH;
 const ctx=cv.getContext('2d',{alpha:false}),im=ctx.createImageData(WIDE,HIGH);
 const rgb=new Uint32Array(im.data.buffer);
 let busy=0,last=0,audio=[],turn=0;
 window.capturePCM=(p,n)=>{if(!quiet&&!pace.fast){audio.push(HEAPU8.slice(p,p+n*4));if(audio.length>12)audio.shift()}};
 const controls=[[80,79,82,81,224,226,225,29,34,30],[7,10,21,9,4,22,26,8,35,31]];
 window.button=(b,d)=>{
  let who=Math.floor(b/12),k=b%12;
  if(k>9)return;
  if(pac){if(k<4&&who!==turn||k>=4&&k<8)return;who=k===9&&duo?1:0}
  if(slug&&k===7)return;
  if(slug&&k===8)who=0;
  cabKey(slug&&k===6?(who?20:44):controls[who][k],!!d)
 };
 if(pac&&duo)setInterval(()=>{
  const data=cabStrip();if(!data)return;
  function white(x,end){let n=0;for(let y=0;y<7;y++)for(let j=x;j<end;j++){
    const i=(y*224+j)*4;if(data[i]>125&&data[i+1]>125&&data[i+2]>125)n++
  }return n}
  let l=white(24,58),r=white(176,201),next=turn;
  if(white(72,153)>50){if(l<4&&r>15)next=0;if(r<4&&l>15)next=1}
  if(next!==turn){for(let i=0;i<4;i++)button(turn*12+i,0);turn=next}
 },115);
 onPicture=px=>{
  const t=performance.now();if(busy>=2||quiet)return;last=t;
  const src=new Uint32Array(px.buffer,px.byteOffset,rgb.length);
  for(let i=0;i<rgb.length;i++){let v=src[i];rgb[i]=0xff000000|(v&65280)|((v&255)<<16)|((v>>16)&255)}
  ctx.putImageData(im,0,0);
  const pcm=btoa(audio.map(a=>String.fromCharCode(...a)).join(''));audio=[];
  busy++;deliver(cv.toDataURL('image/jpeg',.9).split(',')[1],pcm,window.fighters?[77,50,...fighters]:[]).finally(()=>busy--)
 };
 if(!await cabBegin(duo?'duo':'solo'))throw Error('Snapshot unavailable');
},count==='2');
let carry=Buffer.alloc(0);
process.stdin.on('data',b=>{
 const data=Buffer.concat([carry,b]);carry=data.subarray(data.length&~1);
 if(data.length>=2)page.evaluate(a=>{for(let i=1;i<a.length;i+=2)button(a[i-1],a[i])},Array.from(data)).catch(()=>process.exit(1));
});


