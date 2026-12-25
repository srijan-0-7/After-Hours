const {chromium}=require('playwright');
(async()=>{
const b=await chromium.launch({channel:'msedge',headless:true,args:['--enable-unsafe-swiftshader','--disable-background-timer-throttling']});
try{
const pages=await Promise.all([1,2].map(async i=>{
const p=await b.newPage({viewport:{width:840,height:570}});
p.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url())});p.on('pageerror',e=>console.log('ERR',e.stack?.slice(0,400)));
p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,130))});
const url=process.env.GAME_URL||'http://127.0.0.1:8765';
for(let attempt=0;attempt<3;attempt++){
 try{const resp=await p.goto(url+'/?room=TEST'+process.pid,{waitUntil:'domcontentloaded'});if(resp.ok())break;console.log(resp.status())}catch(e){console.log(e.message.slice(0,100))}
}
await p.waitForSelector('#go:enabled',{timeout:90000});console.log('ready',i);
await p.waitForSelector('#connected:not([hidden])',{state:'attached'});if(process.env.INVITE&&i===2){await p.click('#modeActions >> text=Accept',{timeout:60000});return p}await p.keyboard.press('KeyG');await p.click('[data-k=bad]');if(i===1)await p.screenshot({path:'picker.png'});await p.click('#modeActions >> text=Play with someone');if(process.env.INVITE){
 if(i===1){await p.click('text=Invite a friend');await p.locator('#modeActions button').filter({hasText:'Guest'}).first().click()}
 else await p.click('#modeActions >> text=Accept')
}else await p.click('text=Find someone to play');
return p}));
await Promise.all(pages.map(p=>p.waitForSelector('body.gaming',{timeout:30000})));
console.log('LIVE');await Promise.all(pages.map(p=>p.waitForFunction(()=>/Serve|SERVE|to play/.test(document.getElementById('gInfo').textContent),null,{timeout:60000})));
console.log('Courts ready');await pages[0].keyboard.press('Enter');await pages[0].fill('#ccIn','match hello');await pages[0].keyboard.press('Enter');await pages[1].waitForSelector('#ccLog >> text=match hello');console.log('Match chat delivered');
await Promise.all(pages.map(p=>p.waitForSelector('#homeShot',{state:'hidden'})));
const server=await Promise.any(pages.map(async p=>{await p.waitForFunction(()=>document.getElementById('gInfo').textContent==='SERVE NOW',null,{timeout:18000});return p}));
const opponent=pages.find(p=>p!==server);
await server.keyboard.press('Space');
await opponent.waitForFunction(()=>['Get ready','HIT NOW'].includes(document.getElementById('gInfo').textContent),null,{timeout:6000});
console.log('Serve received');await pages[0].screenshot({path:'live.png'});
}finally{await b.close()}
})()

