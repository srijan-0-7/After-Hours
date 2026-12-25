const {chromium}=require('playwright'),fs=require('fs');
(async()=>{
const url=process.env.BASE||fs.readFileSync('LINK.txt','utf8').trim();
const b=await chromium.launch({channel:'msedge',args:['--enable-unsafe-swiftshader']});
try{
const p=await b.newPage();
p.on('pageerror',e=>console.log('error',e.message.slice(0,160)));
p.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url())});
p.on('websocket',s=>console.log(s.url()));
await p.goto(url+'/?arcade=2',{waitUntil:'domcontentloaded',timeout:210000});
await p.waitForSelector('#cabSolo',{timeout:210000});
console.log(await p.locator('#cabMenu').innerText());
await p.click('#cabSolo');
await p.waitForFunction(()=>document.querySelector('#cab iframe')?.contentWindow?.pictureStats?.shown>15,null,{timeout:60000});
console.log('playing',await p.evaluate(()=>document.querySelector('#cab iframe').contentWindow.pictureStats));
await p.keyboard.press('ArrowLeft');
}finally{await b.close()}
})();
