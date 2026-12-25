const {chromium}=require('playwright');
(async()=>{
const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']});
try{
const pages=await Promise.all([1,2].map(async i=>{
const p=await b.newPage({viewport:{width:840,height:570}});
p.on('pageerror',e=>console.log('ERR',e.stack?.slice(0,400)));
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,130))});
await p.addInitScript(n=>{localStorage['campus-nick']='Tester '+n;localStorage['campus-department']='CSE';localStorage['campus-wear']='021000030a50a007'},i);
await p.goto('http://127.0.0.1:8779/');
await p.waitForSelector('#go:enabled',{timeout:90000});console.log('ready',i);
await p.click('#svCreative');await p.click('#modeActions >> text=Play with someone');await p.click('#modeActions >> text=Find someone to play');
return p}));
await Promise.all(pages.map(p=>p.waitForSelector('body.sv',{timeout:30000})));
await Promise.all(pages.map(p=>p.waitForSelector('#svLoading.show',{state:'hidden',timeout:90000})));
console.log('Shared creative loaded');const pos=await pages[0].evaluate(()=>{
 const {setBlock,getB,player,IDEF}=window.testBlocks;
 const p=player.p,pt=[Math.floor(p.x),Math.floor(p.y)+5,Math.floor(p.z)];
 if(!setBlock(...pt,'stone'))throw Error('placement failed');
 return pt
});
await pages[1].waitForFunction(pt=>{const {IDEF,getB}=window.testBlocks;return IDEF[getB(...pt)]?.name==='stone'},pos);
console.log('Placement replicated',pos);
await pages[1].evaluate(pt=>window.testBlocks.setBlock(...pt,0),pos);
await pages[0].waitForFunction(pt=>window.testBlocks.getB(...pt)===0,pos);
console.log('Removal replicated');
}finally{await b.close()}
})()

