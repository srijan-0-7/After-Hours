window.cabinetTitle='Tekken 3';
window.createDuel=function(host){
 const el=id=>document.getElementById(id),root=document.createElement('div');
 root.id='cab';root.tabIndex=-1;root.hidden=true;
 const snowSvg=`url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" shape-rendering="crispEdges"><rect width="64" height="64" fill="#eef6fc"/><rect x="0" y="0" width="16" height="16" fill="#dcebf6"/><rect x="32" y="0" width="16" height="16" fill="#e5f1fa"/><rect x="16" y="16" width="16" height="16" fill="#f7fbff"/><rect x="48" y="16" width="16" height="16" fill="#d8e8f4"/><rect x="0" y="32" width="32" height="16" fill="#e3eff9"/><rect x="32" y="48" width="16" height="16" fill="#d6e7f4"/><rect x="16" y="48" width="16" height="16" fill="#f5faff"/></svg>')}")`;
 const stoneSvg=`url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="32" shape-rendering="crispEdges"><rect width="64" height="32" fill="#52565c"/><rect x="1" y="1" width="30" height="14" fill="#7d8289"/><rect x="1" y="1" width="30" height="2" fill="#9ba0a7"/><rect x="1" y="13" width="30" height="2" fill="#63676e"/><rect x="33" y="1" width="30" height="14" fill="#747980"/><rect x="33" y="1" width="30" height="2" fill="#91969d"/><rect x="33" y="13" width="30" height="2" fill="#5c6066"/><rect x="17" y="17" width="30" height="14" fill="#787d84"/><rect x="17" y="17" width="30" height="2" fill="#979ca3"/><rect x="17" y="29" width="30" height="2" fill="#5f6369"/><rect x="0" y="17" width="15" height="14" fill="#71767d"/><rect x="0" y="17" width="15" height="2" fill="#8f949b"/><rect x="49" y="17" width="15" height="14" fill="#80858c"/><rect x="49" y="17" width="15" height="2" fill="#9da2a9"/></svg>')}")`;
 const oakSvg=`url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="32" shape-rendering="crispEdges"><rect width="64" height="32" fill="#4f331c"/><rect x="0" y="1" width="64" height="6" fill="#8f6338"/><rect x="0" y="9" width="64" height="6" fill="#7d552f"/><rect x="0" y="17" width="64" height="6" fill="#95693d"/><rect x="0" y="25" width="64" height="6" fill="#724d29"/><rect x="20" y="0" width="2" height="8" fill="#4f331c"/><rect x="44" y="8" width="2" height="8" fill="#4f331c"/><rect x="10" y="16" width="2" height="8" fill="#4f331c"/><rect x="52" y="24" width="2" height="8" fill="#4f331c"/></svg>')}")`;
 const hollySvg=(flip=false)=>`<svg viewBox="0 0 36 28" width="30" height="23" shape-rendering="crispEdges" style="${flip?'transform:scaleX(-1)':''}"><path d="M5 17L2 12l5-1 1-5 6 3 4-3 2 6 5 1-3 6-6-1-5 4-4-5z" fill="#182714"/><path d="M6 16L4 13l4-1 1-4 5 2 3-2 2 5 4 1-2 4-5-1-4 3-3-4z" fill="#319a38"/><path d="M8 13l5-2 4 3" stroke="#7de05e" stroke-width="2" fill="none"/><rect x="15" y="10" width="7" height="7" rx="2" fill="#1b0c0c"/><rect x="16" y="11" width="5" height="5" rx="1.5" fill="#d9202a"/><rect x="17" y="12" width="2" height="2" fill="#ff8e8e"/><rect x="20" y="15" width="7" height="7" rx="2" fill="#1b0c0c"/><rect x="21" y="16" width="5" height="5" rx="1.5" fill="#e62b33"/><rect x="22" y="17" width="2" height="2" fill="#ff9e9e"/><rect x="13" y="17" width="7" height="7" rx="2" fill="#1b0c0c"/><rect x="14" y="18" width="5" height="5" rx="1.5" fill="#c61b24"/><rect x="15" y="19" width="2" height="2" fill="#ff8787"/></svg>`;
 const bulbRow=Array.from({length:16},(_,i)=>`<i style="--c:${['#ff3f4b','#ffd94a','#3ee864','#42c8ff','#c768ff','#ff8f33'][i%6]};--d:${(i*0.18).toFixed(2)}s"></i>`).join('');
 root.innerHTML=`
 <style>
 #cab{
  position:fixed;inset:0;z-index:9999;isolation:isolate;
  background:#1c140f;
  color:#fff;display:grid;grid-template-rows:auto minmax(0,1fr) auto;
  font:600 14px system-ui;user-select:none;touch-action:none;outline:none;
  border-left:10px solid transparent;border-right:10px solid transparent;
  background-image:
   linear-gradient(180deg,#1a120d,#241811 20%,#1b120c 80%,#130d09),
   repeating-linear-gradient(-45deg,#d91f2a 0 9px,#f7f9fc 9px 18px);
  background-origin:padding-box,border-box;
  background-clip:padding-box,border-box;
  box-shadow:inset 0 0 0 2px #100b08;
 }
 #cab [hidden],#cab[hidden],#duelPrompt[hidden]{display:none!important}
 #cab *{box-sizing:border-box}
 /* ---- Glowing Snow Cap + Backlit MERRY CRAFT Marquee Header ---- */
 #cab header{
  position:relative;display:flex;align-items:center;justify-content:space-between;
  padding:13px 14px 12px;gap:10px;min-height:54px;
  background:
   radial-gradient(circle at 12% 35%,#ffffffaa 0 2px,transparent 2.5px),
   radial-gradient(circle at 24% 72%,#ffffffaa 0 2px,transparent 2.5px),
   radial-gradient(circle at 78% 28%,#ffffffaa 0 2px,transparent 2.5px),
   radial-gradient(circle at 89% 68%,#ffffffaa 0 2px,transparent 2.5px),
   linear-gradient(180deg,#d8f1ff 0%,#9ed2f2 48%,#c6e8fb 100%);
  border-top:5px solid #e9f5ff;
  border-bottom:4px solid #16181f;
  box-shadow:inset 0 5px 10px #ffffff,inset 0 -3px 0 #262933,0 4px 12px #000a;
  overflow:hidden;
 }
 #cab header::before{
  content:'';position:absolute;top:0;left:0;right:0;height:6px;
  background:linear-gradient(90deg,#f5fbff,#d9efff 25%,#ffffff 50%,#d9efff 75%,#f5fbff);
  box-shadow:0 0 12px #bfe8ffcc;pointer-events:none;
 }
 #cab header .cabLights{
  position:absolute;left:0;right:0;height:7px;display:flex;justify-content:space-around;align-items:center;
  background:#181b22;pointer-events:none;z-index:2;
 }
 #cab header .cabLights.top{top:0}
 #cab header .cabLights.bot{bottom:0}
 #cab header .cabLights i{
  width:5px;height:5px;border-radius:50%;background:var(--c);
  box-shadow:0 0 5px var(--c),0 0 9px var(--c);
  animation:cabBlink 2.2s var(--d) infinite ease-in-out alternate;
 }
 @keyframes cabBlink{0%{opacity:.55;transform:scale(.85)}100%{opacity:1;transform:scale(1.18)}}
 #cab header .cabBrand{
  display:flex;align-items:center;gap:8px;min-width:0;z-index:1;
 }
 #cab header .cabLogo{
  display:inline-flex;align-items:center;gap:5px;padding:2px 8px;
  font:1000 16px/1 'Arial Black',Impact,sans-serif;letter-spacing:-.03em;
  color:#79e048;text-shadow:0 2px 0 #2a5f19,-1px -1px 0 #111,1px -1px 0 #111,-1px 1px 0 #111,1px 1px 0 #111;
  white-space:nowrap;
 }
 #cab header .cabLogo span{
  color:#eef2f5;text-shadow:0 2px 0 #5b636b,-1px -1px 0 #111,1px -1px 0 #111,-1px 1px 0 #111,1px 1px 0 #111;
 }
 #cab header b{
  background:#121722e8;color:#ffd95e;border:2px solid #2b3346;border-radius:5px;
  padding:4px 9px;font:800 12px/1.1 system-ui;letter-spacing:.08em;white-space:nowrap;
  box-shadow:0 2px 0 #0006;
 }
 #cab header .cabActions{display:flex;align-items:center;gap:6px;z-index:1}
 #cab button,:is(#duelGo,#pacmanGo,#mslug2Go,#mvsc2Go),#duelPrompt{
  font:800 13px system-ui;cursor:pointer;color:#fff;
  border:2px solid #161820;padding:7px 12px;border-radius:5px;
  background:#222836;box-shadow:inset 0 1px 0 #ffffff33,0 2px 0 #0d0f15;
  touch-action:none;transition:background .12s,transform .08s,color .12s;
 }
 #cab header button{background:#181e2bf0;color:#f4f7ff;border-color:#232c3d}
 #cab button:hover,#cab button:focus-visible,#cab button.on{color:#141213;background:#ffd04e;border-color:#1c1509}
 #cab button:active{transform:translateY(1px)}
 #cab b{color:#ffd465;font-weight:800}#cab kbd{color:#fff;font:bold 12px monospace}
 /* ---- Recessed Stone-Brick CRT Bezel + Speaker Overhang ---- */
 #cab #cabBody{
  min-height:0;display:grid;grid-template-rows:auto minmax(0,1fr);
  background:${oakSvg};background-size:96px 48px;image-rendering:pixelated;
  border-bottom:4px solid #17120e;
 }
 #cab #cabSpeakers{
  height:14px;display:flex;align-items:center;justify-content:space-around;padding:0 10%;
  background:linear-gradient(180deg,#0006,transparent 40%),${oakSvg};background-size:64px 32px;
  border-bottom:2px solid #1b120b;
 }
 #cab #cabSpeakers span{
  width:min(130px,22vw);height:7px;border-radius:2px;
  background:repeating-linear-gradient(180deg,#0f0a06 0 2px,#6b4827 2px 3.5px);
  box-shadow:inset 0 1px 2px #000a;
 }
 #cab #cabBezel{
  min-height:0;padding:clamp(6px,1.5vmin,16px) clamp(8px,2.5vmin,28px);
  background:${stoneSvg};background-size:64px 32px;
  display:grid;place-items:stretch;
  box-shadow:inset 0 6px 14px #000a,inset 0 -4px 10px #0008;
 }
 #cab section{
  container-type:size;position:relative;overflow:hidden;display:grid;place-items:center;
  background:#04060b;border:clamp(4px,0.9vmin,8px) solid #11131a;border-radius:16px;
  box-shadow:inset 0 0 24px #000e,0 0 0 2px #3c4048,0 4px 18px #000c;
 }
 #cab section::after{
  content:'';position:absolute;inset:0;pointer-events:none;z-index:4;border-radius:10px;
  background:
   linear-gradient(135deg,#ffffff16 0%,#ffffff05 18%,transparent 34%),
   repeating-linear-gradient(180deg,transparent 0 2px,#00000018 2px 3px),
   radial-gradient(ellipse at 50% 50%,transparent 68%,#0000004d 100%);
 }
 #cab iframe,#cab video{
  position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);
  width:min(100cqw,133.333cqh);height:min(75cqw,100cqh);
  border:none;object-fit:contain;pointer-events:none;background:#000;z-index:1;
 }
 #cab.booting iframe{opacity:0}
 #cab #cabCurtain{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;background:#080810;z-index:2;opacity:0;pointer-events:none;transition:opacity .15s ease-out}
 #cab.starting #cabCurtain{opacity:1;transition:none}
 #cab.starting #cabState{bottom:8%;border:0;background:#0a0b14ee;color:#edffd3;padding:10px 18px}
 #cab.starting #cabState::before{content:'';display:inline-block;width:8px;height:8px;background:#c6fa5b;margin-right:10px;animation:cabPulse .75s alternate infinite}
 @keyframes cabPulse{to{opacity:.3}}
 @media(prefers-reduced-motion:reduce){#cab.starting #cabState::before{animation:none}#cab #cabCurtain{transition:none}}
 #cab video{object-fit:fill}
 /* ---- Game-Matched Attract CRT Menu ---- */
 #cab #cabMenu{
  position:absolute;inset:0;display:grid;justify-items:center;align-content:center;gap:10px;z-index:3;
  background-color:#04060d;background-size:cover;background-position:center;background-repeat:no-repeat;
  image-rendering:auto;
 }
 #cab.pac #cabMenu{background-size:contain}
 #cab #cabMenu::before{
  content:'';position:absolute;inset:0;z-index:0;
  background:radial-gradient(ellipse at 50% 48%,#0609134d 0%,#050710a6 58%,#03040ad9 100%);
  backdrop-filter:blur(1.5px);
 }
 #cab #cabMenu>*{position:relative;z-index:1}
 #cabMenu small{
  letter-spacing:.26em;color:#d6efff;font-weight:900;font-size:12px;
  background:#111b2ecc;border:1px solid #8bd4ff66;padding:3px 12px;border-radius:999px;
  text-shadow:0 1px 2px #000;
 }
 #cabMenu h1{
  margin:0 0 2vh;color:#fff4d1;
  font:1000 italic clamp(42px,9.2vw,122px)/1.06 'Arial Black',Arial,sans-serif;
  text-shadow:0 .06em #c92f22,0 .11em #0c0610;letter-spacing:-.06em;transform:skew(-7deg);text-align:center;
 }
 #cabMenu h1 i{color:#ffd043}
 #cabMenu button{width:min(290px,70vw);font-size:17px;padding:12px 16px;border-radius:6px;letter-spacing:.03em}
 #cabMenu #cabSolo,#cab #cabStart{
  color:#fff;background:linear-gradient(180deg,#ff564a,#d32622);border:2px solid #2b0706;
  box-shadow:inset 0 2px 0 #ffaba3,0 4px 0 #6e100d,0 8px 18px #0008;
 }
 #cab #cabSolo:hover,#cab #cabStart:hover{background:linear-gradient(180deg,#ff7469,#e6322d);color:#fff}
 #cabMenu #cabMulti{
  color:#fff;background:linear-gradient(180deg,#44d65e,#239b3d);border:2px solid #092b12;
  box-shadow:inset 0 2px 0 #a1f5ad,0 4px 0 #135a22,0 8px 18px #0008;
 }
 #cabMenu #cabMulti:hover{background:linear-gradient(180deg,#5ce874,#2cb549);color:#fff}
 #cab #cabState{
  position:absolute;bottom:10px;left:50%;transform:translateX(-50%);z-index:5;
  background:#111726ee;border:2px solid #8bd2ff66;color:#f4f9ff;
  border-radius:6px;padding:6px 14px;white-space:nowrap;font-size:13px;
  box-shadow:0 4px 12px #000a;
 }
 /* ---- Snow-Covered Control Deck Footer + Live Reactive Sticks/Buttons ---- */
 #cab footer{
  position:relative;display:flex;align-items:center;justify-content:center;flex-wrap:wrap;
  padding:8px 14px 10px;gap:6px 14px;color:#1e2631;font-size:12px;font-weight:800;
  background:${snowSvg};background-size:64px 64px;
  border-top:4px solid #ffffff;
  border-bottom:10px solid #676c74;
  box-shadow:inset 0 -3px 0 #4d5159,inset 0 4px 8px #d7e8f7,0 -3px 10px #0008;
 }
 #cab footer::after{
  content:'';position:absolute;left:0;right:0;bottom:-10px;height:10px;pointer-events:none;
  background:${stoneSvg};background-size:64px 32px;background-position:0 -16px;
  border-top:2px solid #88a4be55;
 }
 #cab footer span{
  background:#1b2330ee;color:#dbe4f2;border:1px solid #354155;border-radius:5px;
  padding:3px 8px;display:inline-flex;align-items:center;gap:4px;box-shadow:0 1px 0 #ffffffaa;
 }
 #cab footer kbd{
  background:#0f141d;color:#ffd95e;border:1px solid #49566d;border-radius:3px;
  padding:1px 5px;font:700 11px monospace;
 }
 #cabDeckBar{
  display:flex;align-items:center;gap:10px;margin-left:auto;
  padding:2px 8px;border-radius:8px;background:#e4f0faaa;border:1px solid #b5cce0;
 }
 .cabStick{
  position:relative;width:22px;height:22px;border-radius:50%;
  background:radial-gradient(circle at 50% 50%,#1f232b 0 45%,#3c424d 50% 100%);
  box-shadow:inset 0 1px 3px #000;
 }
 .cabStick i{
  position:absolute;left:5px;top:5px;width:12px;height:12px;border-radius:50%;
  background:radial-gradient(circle at 35% 30%,#ff9898,#e3222b 58%,#8d0d13);
  transition:transform .06s;box-shadow:0 2px 3px #0008;
 }
 .cabStick.p2 i{background:radial-gradient(circle at 35% 30%,#a9ffab,#28c745 58%,#136d24)}
 .cabBtns{display:grid;grid-template-columns:repeat(3,10px);gap:3px}
 .cabBtns i{
  width:10px;height:10px;border-radius:50%;
  background:radial-gradient(circle at 35% 30%,#ff8c8c,#dd2229 70%,#861014);
  box-shadow:0 2px 0 #7a0c10;transition:transform .05s,filter .08s;
 }
 .cabBtns.p2 i{
  background:radial-gradient(circle at 35% 30%,#9effa3,#29c846 70%,#156f26);
  box-shadow:0 2px 0 #11581e;
 }
 .cabBtns i.on{transform:translateY(2px);filter:brightness(1.45);box-shadow:0 0 8px #ffd44e}
 .cabMiniStart{display:flex;gap:4px;align-items:center;font:900 9px monospace;color:#1b2330}
 .cabMiniStart i{
  width:11px;height:11px;border-radius:50%;background:#f5f8fc;border:1.5px solid #4d5866;
  display:grid;place-items:center;font-style:normal;box-shadow:0 1.5px 0 #727c88;
 }
 .cabMiniStart i.on{background:#ffd74d;transform:translateY(1px)}
 #duelPrompt{
  position:fixed;left:50%;bottom:20%;transform:translateX(-50%);z-index:11;
  background:linear-gradient(180deg,#1a2638,#0f1622);border:2px solid #ffd457;
  box-shadow:0 0 0 2px #d91f2a,0 8px 24px #000b;white-space:nowrap;font-size:15px;color:#fff6d6;
 }
 :is(#duelGo,#pacmanGo,#mslug2Go,#mvsc2Go){width:100%;margin:6px 0;text-align:left}
 :is(#duelGo,#pacmanGo,#mslug2Go,#mvsc2Go) small{float:right;color:#ffcc56}
 body:has(#duelPrompt:not([hidden])) :is(#kpPrompt,#snowHud,#bar){display:none!important}
 body.dueling :is(#cc,#snowHud,#ticker,#homeShot,#bar){display:none!important}
 @media(max-width:960px){#cab header .cabHolly,#cab header .cabLogo,#cabDeckBar{display:none}}
 @media(pointer:coarse),(max-width:760px){
  #cab{border-left-width:5px;border-right-width:5px}
  #cab #cabBody{grid-template-rows:minmax(0,1fr)}
  #cab #cabSpeakers{display:none}
  #cab #cabBezel{padding:5px}
  #cab section{border-width:4px;border-radius:10px}
  #cab footer{padding:6px 6px 8px;border-bottom-width:6px}
  #cab footer span{display:none}
  #cab header{padding:9px 6px 10px;min-height:46px}
  #cab header button{font-size:11px;padding:6px 7px}
  #cab header b{display:none}
  #cabMenu h1{font-size:min(14vw,19dvh)}
 }
 #cab.pac iframe,#cab.pac video{width:min(100cqw,77.778cqh);height:min(128.571cqw,100cqh);image-rendering:pixelated}
 #cab.pac h1{font-style:normal;letter-spacing:-.05em;color:#ffe038;transform:none;text-shadow:0 .05em #fa4a41,0 .09em #1f3dff;font-size:min(10.5vw,15dvh)}
 #cab.pac #cabKeys span:nth-child(2),#cab.pac #cabKeys span:nth-child(3){display:none}
 #cab.pac #cabName{display:block;color:#ffe13f;font-size:clamp(10px,1.4vw,13px)}
 @media(max-height:460px){#cab.pac #cabMenu{gap:6px}#cab.pac #cabMenu button{padding:7px}#cab.pac #cabMenu h1{margin:0}#cab.pac #cabMenu small{display:none}}
 #cab.slug h1{font:italic 1000 min(9.5vw,15dvh) Impact,system-ui;color:#f7e6bf;text-shadow:0 .055em #8d3614,0 .1em #140804;letter-spacing:-.045em}
 #cab.slug h1 i{color:#ff962c}
 #cab.mvc h1{font:italic 1000 min(7.8vw,14dvh) Impact,system-ui;letter-spacing:-.04em;text-shadow:0 .06em #071032,0 .11em #030612;color:white}
 #cab.mvc h1 i{color:#ffde53}
 /* fingers: the pad of look/pad.js lies over the wooden sides, so the deck is not drawn */
 @media (pointer:coarse) and (orientation:landscape) and (max-height:540px){
  .phone #cab{grid-template-rows:auto minmax(0,1fr)}
  .phone #cab header{padding:0 max(6px,env(safe-area-inset-right)) 0 max(6px,env(safe-area-inset-left));min-height:44px;border:0}
  .phone #cab #cabBezel{padding:0}
  .phone #cab section{border:0;border-radius:0}
  .phone #cab section::after{display:none}
 }
 .touch #cab footer{display:none}.touch #cab{border-width:0;border-style:solid}
 .touch #cab header button{min-height:44px;min-width:44px;font-size:13px}.touch #cab #cabGuide button{min-height:44px}
 #cab #cabHelp{color:#ffd96b}
 #cab #cabHelp:hover{color:#161622}
 #cab #cabGuide{
  box-sizing:border-box;width:min(760px,96vw);max-height:94dvh;overflow:auto;overscroll-behavior:contain;
  background:#141a25;color:#f7f8ff;border:3px solid #636b78;border-radius:12px;padding:0;margin:auto;
  text-align:left;font:500 14px/1.4 system-ui;touch-action:pan-y;box-shadow:0 0 0 3px #15100c,0 20px 60px #000c;
 }
 #cabGuide::backdrop{background:#050610bc}
 #cab #cabGuide header{
  position:sticky;top:0;padding:12px 18px;border:0;border-bottom:2px solid #303848;gap:10px;
  background:#1a2232;box-shadow:none;min-height:0;
 }
 #cab #cabGuide header::before{display:none}
 #cabGuide h2{font:800 20px/1.15 system-ui;margin:0;color:white}
 #cabGuide h3,#cabGuide small{display:block;color:#ffcf51;text-transform:uppercase;font:800 11px system-ui;letter-spacing:.12em;margin:0 0 7px}
 #cabGuideGrid{display:grid;grid-template-columns:1fr 1fr;gap:20px 30px;padding:18px 20px}
 #cabGuideGrid article{min-width:0}
 #cabGuideGrid article div{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 0;border-bottom:1px solid #ffffff12}
 #cab #cabGuide kbd{border:1px solid #52586d;border-bottom-width:3px;background:#292e40;padding:3px 7px;border-radius:5px;font:700 13px system-ui;text-align:center;white-space:nowrap}
 #cabGuide p{margin:8px 0 0;color:#b9c3dc}
 #cabGuide #cabGuideNote{margin:0;padding:12px 20px;background:#1a1e2c}
 @media(min-width:641px){
  #cabGuideGrid article div{padding:3px 0}
  #cabGuideGrid{gap:14px 30px;padding:14px 20px}
  #cab #cabGuide kbd{padding:2px 7px}
  #cabGuide p{font-size:13px}
 }
 @media(max-width:640px){#cabGuideGrid{grid-template-columns:1fr;padding:14px}#cab #cabGuide header{padding:10px 14px}#cabGuide h2{font-size:17px}#cab>header button{padding:6px 5px;font-size:11px}#cab>header{gap:2px}}
 #cabMoves{padding:14px 20px 16px;background:#191e30;border-bottom:1px solid #394052}
 #cabMoves h4{font:800 20px system-ui;margin:0 0 10px;color:#fff}
 #cabMoves h4 small{display:inline;margin-left:10px;color:#93dbff}
 #cabMoves>div{display:grid;grid-template-columns:1fr 1fr;gap:20px}
 #cabMoves article div{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:6px 0;border-top:1px solid #ffffff14;font-size:13px}
 #cab #cabMoves kbd{background:none;border:0;color:#abe2ff;white-space:normal;overflow-wrap:anywhere;text-align:right;max-width:58%;padding:0;font-size:14px}
 #cabMoves p{font-size:13px;line-height:1.45}
 @media(max-width:690px){#cabMoves{padding:12px 14px}#cabMoves>div{grid-template-columns:1fr;gap:12px}}
 </style>
 <dialog id="cabGuide" aria-labelledby="cabGuideTitle"><header><div><small>Controls</small><h2 id="cabGuideTitle"></h2></div><button id="cabGuideClose" autofocus>Close</button></header><div id="cabMoves" hidden></div><div id="cabGuideGrid"></div><p id="cabGuideNote"></p></dialog>
 <header>
  <div class="cabLights top">${bulbRow}</div>
  <div class="cabBrand"><button id="cabLeave">← Campus</button><span class="cabHolly">${hollySvg(false)}</span><span class="cabLogo">MERRY <span>CRAFT</span></span><span class="cabHolly">${hollySvg(true)}</span><b id="cabName">KP ARCADE</b></div>
  <div class="cabActions">
   <button id="cabHelp" aria-haspopup="dialog" aria-keyshortcuts="H" title="Controls (H)">Controls</button>
   <button id="cabCoin" hidden>Coin</button>
   <button id="cabStart" hidden>Start</button>
   <button id="cabSize" aria-label="Fullscreen">⛶</button>
  </div>
  <div class="cabLights bot">${bulbRow}</div>
 </header>
 <div id="cabBody">
  <div id="cabSpeakers"><span></span><span></span></div>
  <div id="cabBezel">
   <section id="cabSurface">
    <video playsinline autoplay id="cabVideo" hidden></video>
    <div id="cabMenu"><small>KNOWLEDGE PARK</small><h1>TEKKEN <i>3</i></h1><button id="cabSolo">Singleplayer</button><button id="cabMulti">Multiplayer</button></div>
    <div id="cabState" role="status" hidden></div>
   </section>
  </div>
 </div>
 <footer id="cabKeys">
  <span><kbd>W A S D</kbd> Move</span>
  <span><kbd>J</kbd> Left punch · <kbd>K</kbd> Right punch</span>
  <span><kbd>U</kbd> Left kick · <kbd>I</kbd> Right kick</span>
  <span><kbd>5</kbd> Coin</span>
  <span><kbd>Enter</kbd> Start</span>
  <div id="cabDeckBar" aria-hidden="true">
   <div class="cabStick p1"><i id="cabStk1"></i></div>
   <div class="cabBtns p1"><i data-b="4"></i><i data-b="5"></i><i data-b="10"></i><i data-b="6"></i><i data-b="7"></i><i data-b="11"></i></div>
   <div class="cabMiniStart"><i data-b="8">1</i><i data-b="9">2</i></div>
   <div class="cabStick p2"><i></i></div>
   <div class="cabBtns p2"><i></i><i></i><i></i><i></i><i></i><i></i></div>
  </div>
 </footer>`;
 document.body.append(root);
 const menu=el('cabMenu'),video=el('cabVideo'),status=el('cabState'),surface=el('cabSurface');

 // ---- 1:1 Stitch-Matched Attract CRT Screens ----
 const mkCv=(w=640,h=480)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
 const art=mkCv(1024,768),g=art.getContext('2d');
 const pacScreen=mkCv(640,480),maze=pacScreen.getContext('2d');
 const slugScreen=mkCv(1024,768),sg=slugScreen.getContext('2d');
 const mvcScreen=mkCv(1024,768),mc=mvcScreen.getContext('2d');
 const hdImgs={tek:null,slug:null,mvc:null};
 let screensDirty=false;

 // Helper: crisp rounded rect fill + stroke
 const rrect=(ctx,x,y,w,h,r,fill,stroke,lw=2)=>{
  ctx.beginPath();ctx.roundRect(x,y,w,h,r);
  if(fill){ctx.fillStyle=fill;ctx.fill()}
  if(stroke){ctx.lineWidth=lw;ctx.strokeStyle=stroke;ctx.stroke()}
 };

 // 1) TEKKEN 3 — Dojo Courtyard + Cherry Blossoms + Jin vs Kazuya + HUD
 function drawTekken(t=0){
  if(hdImgs.tek){g.drawImage(hdImgs.tek,0,0,1024,768);return}
  g.save();g.scale(1.6,1.6);
  const sky=g.createLinearGradient(0,0,0,260);
  sky.addColorStop(0,'#4f8cd9');sky.addColorStop(.65,'#98c4f4');sky.addColorStop(1,'#dbeaff');
  g.fillStyle=sky;g.fillRect(0,0,640,260);
  // Puffy sunlit clouds
  g.fillStyle='#f4f8ff';
  for(const [cx,cy,r] of [[180,96,38],[225,88,48],[275,98,34],[420,90,42],[468,104,30],[310,126,28]]){
   g.beginPath();g.arc(cx,cy,r,0,Math.PI*2);g.fill();
  }
  // Distant misty hills
  g.fillStyle='#7896b8';
  g.beginPath();g.moveTo(0,225);g.quadraticCurveTo(150,155,320,210);g.quadraticCurveTo(480,150,640,205);g.lineTo(640,260);g.lineTo(0,260);g.fill();
  // Stone courtyard ground with perspective flagstones
  const flr=g.createLinearGradient(0,265,0,480);
  flr.addColorStop(0,'#b5aba0');flr.addColorStop(.5,'#c9c2b8');flr.addColorStop(1,'#969087');
  g.fillStyle=flr;g.fillRect(0,265,640,215);
  g.strokeStyle='#6b655e';g.lineWidth=2;
  for(let r=0;r<7;r++){
   const y=268+r*r*5.4;
   g.beginPath();g.moveTo(0,y);g.lineTo(640,y);g.stroke();
  }
  for(let i=-7;i<=7;i++){
   g.beginPath();g.moveTo(320+i*42,265);g.lineTo(320+i*145,480);g.stroke();
  }
  // Back stone wall + balustrade
  g.fillStyle='#8c877c';g.fillRect(0,225,640,42);
  g.fillStyle='#6d685e';g.fillRect(0,220,640,8);
  for(let x=12;x<640;x+=54){
   g.fillStyle='#9b9588';g.fillRect(x,232,46,28);
   g.fillStyle='#625e56';g.fillRect(x,256,46,4);
  }
  // Left dojo wing
  g.fillStyle='#4f2c1a';g.fillRect(-10,126,158,125);
  g.fillStyle='#e8dfc8';
  for(let i=0;i<3;i++)g.fillRect(14+i*40,148,28,68);
  g.strokeStyle='#3d2315';g.lineWidth=3;
  for(let i=0;i<3;i++){g.strokeRect(14+i*40,148,28,68);g.beginPath();g.moveTo(14+i*40,170);g.lineTo(42+i*40,170);g.moveTo(14+i*40,192);g.lineTo(42+i*40,192);g.stroke()}
  // Left temple swept roof
  g.fillStyle='#3c424c';
  g.beginPath();g.moveTo(-25,132);g.lineTo(140,126);g.lineTo(192,158);g.lineTo(-25,158);g.fill();
  g.fillStyle='#2a2f38';
  g.beginPath();g.moveTo(-25,120);g.lineTo(105,100);g.lineTo(188,144);g.lineTo(-25,134);g.fill();
  // Center wooden temple pavilion + steps
  g.fillStyle='#593420';g.fillRect(216,142,208,118);
  g.fillStyle='#241812';g.fillRect(272,172,96,86);
  g.fillStyle='#968e82';
  for(let s=0;s<4;s++)g.fillRect(262-s*12,248+s*5,116+s*24,6);
  // Temple pillars
  g.fillStyle='#78361c';
  for(const px of [224,264,364,404])g.fillRect(px,146,12,102);
  // Center swept pavilion roof
  g.fillStyle='#323842';
  g.beginPath();g.moveTo(182,150);g.quadraticCurveTo(320,104,458,150);g.lineTo(436,158);g.lineTo(204,158);g.fill();
  g.fillStyle='#484f5c';
  g.beginPath();g.moveTo(206,140);g.lineTo(320,96);g.lineTo(434,140);g.closePath();g.fill();
  g.fillStyle='#d4ad58';g.fillRect(298,152,44,18);
  g.strokeStyle='#301b0f';g.lineWidth=2;g.strokeRect(298,152,44,18);
  // Cherry blossom tree (right side)
  g.strokeStyle='#4e3020';g.lineWidth=16;g.lineCap='round';
  g.beginPath();g.moveTo(575,260);g.quadraticCurveTo(560,200,525,156);g.stroke();
  g.lineWidth=10;
  g.beginPath();g.moveTo(540,192);g.quadraticCurveTo(492,162,448,144);g.stroke();
  g.beginPath();g.moveTo(558,180);g.quadraticCurveTo(605,152,630,136);g.stroke();
  const bls=[[460,132,36,'#f7a8c4'],[500,118,46,'#fbc4d8'],[548,128,44,'#f496b8'],[592,118,52,'#fdd1e2'],[628,144,40,'#f5a4c2'],[522,152,32,'#fde2ec'],[472,154,28,'#f393b6'],[576,152,34,'#fcc6da']];
  for(const [bx,by,br,bc] of bls){g.fillStyle=bc;g.beginPath();g.arc(bx,by,br,0,Math.PI*2);g.fill()}
  // Drifting petals
  g.fillStyle='#ffd6e6';
  for(let i=0;i<14;i++){
   const px=(420+i*19+Math.sin(t*1.1+i)*22+t*14)%620,py=(160+(i*29+t*18)%240);
   g.beginPath();g.ellipse(px,py,4,2.2,i+t,0,Math.PI*2);g.fill();
  }
  // Helper: Draw muscular martial arts fighter (side fighting stance)
  const bob=Math.sin(t*4)*3;
  const drawFighter=(cx,flip,pants,flame,hair,glove)=>{
   g.save();g.translate(cx,406);g.scale(flip?-1:1,1);
   // Contact shadow
   g.fillStyle='#00000055';g.beginPath();g.ellipse(0,2,66,13,0,0,Math.PI*2);g.fill();
   // Back leg & front leg
   g.lineCap='round';g.lineJoin='round';
   g.strokeStyle='#151218';g.lineWidth=34;
   g.beginPath();g.moveTo(-16,-92);g.lineTo(-42,-42);g.lineTo(-56,-4);g.stroke();
   g.beginPath();g.moveTo(14,-92);g.lineTo(36,-46);g.lineTo(28,-4);g.stroke();
   g.strokeStyle=pants;g.lineWidth=28;
   g.beginPath();g.moveTo(-16,-92);g.lineTo(-42,-42);g.lineTo(-56,-4);g.stroke();
   g.beginPath();g.moveTo(14,-92);g.lineTo(36,-46);g.lineTo(28,-4);g.stroke();
   // Flame trim on cuffs
   g.fillStyle=flame;
   g.beginPath();g.moveTo(-70,-12);g.lineTo(-58,-34);g.lineTo(-50,-16);g.lineTo(-44,-36);g.lineTo(-40,-8);g.closePath();g.fill();
   g.beginPath();g.moveTo(14,-12);g.lineTo(24,-38);g.lineTo(30,-18);g.lineTo(38,-34);g.lineTo(42,-8);g.closePath();g.fill();
   // Bare feet
   g.fillStyle='#d8a07a';g.beginPath();g.ellipse(-58,0,15,7,0,0,Math.PI*2);g.ellipse(34,0,16,7,0,0,Math.PI*2);g.fill();
   // Torso (shifted slightly with idle breath)
   g.translate(0,bob);
   g.fillStyle='#191414';
   g.beginPath();g.moveTo(-26,-92);g.lineTo(24,-92);g.lineTo(32,-176);g.lineTo(-30,-176);g.closePath();g.fill();
   const skin=g.createLinearGradient(-30,-180,30,-100);
   skin.addColorStop(0,'#e2aa82');skin.addColorStop(.5,'#cc8d64');skin.addColorStop(1,'#a96e4a');
   g.fillStyle=skin;
   g.beginPath();g.moveTo(-24,-94);g.lineTo(22,-94);g.lineTo(29,-174);g.lineTo(-27,-174);g.closePath();g.fill();
   // Abs & pec definition
   g.strokeStyle='#8e5838';g.lineWidth=2.5;
   g.beginPath();g.moveTo(-18,-146);g.quadraticCurveTo(0,-140,18,-146);g.moveTo(0,-144);g.lineTo(0,-100);g.stroke();
   // Black karate belt / sash
   g.fillStyle='#1f1919';g.fillRect(-26,-98,52,14);
   g.fillStyle=flame;g.fillRect(-26,-98,52,4);
   g.fillStyle='#1f1919';g.beginPath();g.moveTo(8,-90);g.lineTo(20,-52);g.lineTo(8,-48);g.lineTo(-2,-86);g.fill();
   // Arms + fighting gloves
   g.strokeStyle='#c98a62';g.lineWidth=18;
   g.beginPath();g.moveTo(-18,-166);g.lineTo(-8,-132);g.lineTo(38,-142);g.stroke();
   g.beginPath();g.moveTo(22,-164);g.lineTo(44,-138);g.lineTo(68,-154);g.stroke();
   g.fillStyle=glove;g.beginPath();g.arc(42,-142,12,0,Math.PI*2);g.arc(70,-154,13,0,Math.PI*2);g.fill();
   g.strokeStyle='#150c0c';g.lineWidth=2;g.stroke();
   // Head
   g.fillStyle='#dca27a';g.beginPath();g.ellipse(4,-204,20,24,0.08,0,Math.PI*2);g.fill();
   g.strokeStyle='#181110';g.lineWidth=2;g.stroke();
   // Eye + stern brow
   g.fillStyle='#181110';g.fillRect(10,-208,8,3.5);g.fillRect(12,-203,5,3);
   // Spiky iconic Tekken hair
   g.fillStyle=hair;
   g.beginPath();g.moveTo(-16,-208);g.lineTo(-26,-230);g.lineTo(-8,-228);g.lineTo(-4,-248);g.lineTo(10,-230);g.lineTo(28,-242);g.lineTo(22,-220);g.lineTo(32,-214);g.lineTo(16,-212);g.lineTo(-2,-218);g.closePath();g.fill();
   g.strokeStyle='#111';g.lineWidth=2;g.stroke();
   g.restore();
  };
  drawFighter(198,false,'#1d2229','#d92a2a','#17181d','#cf2724');
  drawFighter(444,true,'#a91e23','#ffcb2e','#5a281c','#b81e24');
  // ---- Crisp Arcade Health Bars + Timer ----
  rrect(g,36,48,236,20,3,'#241418','#140c0f',3);
  const hp1=g.createLinearGradient(39,51,269,51);
  hp1.addColorStop(0,'#e83226');hp1.addColorStop(.5,'#ffba26');hp1.addColorStop(1,'#fff24d');
  g.fillStyle=hp1;g.fillRect(39,51,230,14);
  rrect(g,368,48,236,20,3,'#241418','#140c0f',3);
  const hp2=g.createLinearGradient(371,51,601,51);
  hp2.addColorStop(0,'#fff24d');hp2.addColorStop(.5,'#ffba26');hp2.addColorStop(1,'#e83226');
  g.fillStyle=hp2;g.fillRect(371,51,230,14);
  // Center timer "99"
  g.textAlign='center';g.textBaseline='middle';
  g.font='italic 1000 54px Impact,Arial Black,sans-serif';
  g.lineWidth=7;g.strokeStyle='#171012';g.strokeText('99',320,56);
  const tgrad=g.createLinearGradient(0,28,0,82);
  tgrad.addColorStop(0,'#fff7a8');tgrad.addColorStop(.55,'#ffd024');tgrad.addColorStop(1,'#df8c0c');
  g.fillStyle=tgrad;g.fillText('99',320,56);
  // Round indicator orbs
  for(const [ox,oc] of [[248,'#ffd93d'],[228,'#41393e'],[392,'#f2382f'],[412,'#41393e']]){
   g.fillStyle=oc;g.beginPath();g.arc(ox,82,8,0,Math.PI*2);g.fill();
   g.strokeStyle='#140e12';g.lineWidth=2.5;g.stroke();
  }
  // Fighter & round captions (clean real typography)
  g.font='italic 900 18px Arial Black,sans-serif';g.textAlign='left';
  g.lineWidth=4;g.strokeStyle='#0d0e14';g.strokeText('ROUND 1',116,32);g.fillStyle='#fff6cc';g.fillText('ROUND 1',116,32);
  g.font='italic 900 16px Arial,sans-serif';
  g.strokeText('JIN',42,84);g.fillStyle='#fff';g.fillText('JIN',42,84);
  g.textAlign='right';g.strokeText('KAZUYA',598,84);g.fillText('KAZUYA',598,84);
  g.textAlign='center';g.font='900 14px monospace';
  if(Math.floor(t*2)%2===0){g.strokeText('TEKKEN 3  ·  INSERT COIN',320,452);g.fillStyle='#ffe88a';g.fillText('TEKKEN 3  ·  INSERT COIN',320,452)}
  g.restore();
 }

 // 2) PAC-MAN — Classic Glowing Neon Blue Maze + Dots + Ghosts + Cherries
 function drawPac(t=0){
  maze.fillStyle='#02030c';maze.fillRect(0,0,640,480);
  const mx=118,my=48,cw=14.4,ch=12.6,cols=28,rows=31;
  // Classic-inspired arcade maze walls (symmetric double-line neon blue)
  maze.strokeStyle='#224aff';maze.lineWidth=5;maze.lineJoin='round';
  const box=(c0,r0,c1,r1)=>{
   const x=mx+c0*cw,y=my+r0*ch,w=(c1-c0)*cw,h=(r1-r0)*ch;
   maze.beginPath();maze.roundRect(x,y,w,h,5);maze.stroke();
  };
  // Outer border with side tunnels
  maze.lineWidth=4.5;maze.strokeStyle='#1d40ff';
  maze.beginPath();
  maze.roundRect(mx,my,cols*cw,rows*ch,10);maze.stroke();
  maze.strokeStyle='#4c7bff';maze.lineWidth=1.5;
  maze.beginPath();maze.roundRect(mx+5,my+5,cols*cw-10,rows*ch-10,7);maze.stroke();
  // Carve tunnel openings
  maze.fillStyle='#02030c';
  maze.fillRect(mx-4,my+13.2*ch,16,3.4*ch);maze.fillRect(mx+cols*cw-12,my+13.2*ch,16,3.4*ch);
  // Inner obstacles (classic symmetry)
  maze.strokeStyle='#2452ff';maze.lineWidth=3.5;
  for(const s of [0,1]){
   const fx=c=>s?cols-c:c;
   const rbox=(a,r0,b,r1)=>box(Math.min(fx(a),fx(b)),r0,Math.max(fx(a),fx(b)),r1);
   rbox(2,2,5.6,4.5);rbox(7.3,2,12,4.5);rbox(2,6.5,5.6,8);rbox(7.3,6.5,9,13.2);
   rbox(9,9.3,12,10.8);rbox(0,9.8,5.6,13.1);rbox(0,15.6,5.6,18.9);rbox(7.3,15.6,9,19.1);
   rbox(2,20.8,5.6,22.3);rbox(4,22.3,5.6,25.5);rbox(7.3,20.8,12,22.3);
   rbox(2,27.2,11.6,28.8);rbox(7.3,24.2,9,27.2);
  }
  box(13.1,0,14.9,4.5);box(10.8,6.5,17.2,8);box(13.1,8,14.9,10.8);
  box(10.8,18.9,17.2,20.4);box(13.1,20.4,14.9,23.2);
  box(10.8,24.2,17.2,25.6);box(13.1,25.6,14.9,28.8);
  // Central ghost house + pink gate
  maze.strokeStyle='#2a5cff';maze.lineWidth=4;
  maze.beginPath();maze.roundRect(mx+10.5*cw,my+12.4*ch,7*cw,4.3*ch,4);maze.stroke();
  maze.fillStyle='#02030c';maze.fillRect(mx+12.8*cw,my+12.1*ch,2.4*cw,0.9*ch);
  maze.fillStyle='#ffb8f5';maze.fillRect(mx+12.8*cw,my+12.35*ch,2.4*cw,0.35*ch);
  // Crisp corridor dots (pellets)
  maze.fillStyle='#ffdcb8';
  const dot=(c,r)=>{maze.beginPath();maze.arc(mx+c*cw,my+r*ch,2.5,0,Math.PI*2);maze.fill()};
  for(let c=1;c<=26;c++){
   if(c!==13&&c!==14)dot(c,1.15);
   dot(c,5.45);
   if(c<=5||c>=22)dot(c,20);
   dot(c,26.35);dot(c,29.85);
  }
  for(let r=2;r<=29;r++){
   if(r<10||r>18)dot(1.15,r),dot(26.85,r);
   dot(6.4,r);dot(21.6,r);
  }
  for(let c=7;c<=21;c+=1)if(Math.abs(c-14)>0)dot(c,19.8),dot(c,23.2);
  // 4 Blinking power pellets
  const pOn=Math.floor(t*4)%2===0;
  if(pOn){
   maze.fillStyle='#ffdfc2';
   for(const [c,r] of [[1.15,3.2],[26.85,3.2],[1.15,23.2],[26.85,23.2]]){
    maze.beginPath();maze.arc(mx+c*cw,my+r*ch,6.2,0,Math.PI*2);maze.fill();
   }
  }
  // Helper: classic crisp arcade ghost
  const ghost=(cx,cy,col,scared=false)=>{
   const w=14,h=15,gx=cx,gy=cy+Math.sin(t*6+cx*.05)*1.5;
   maze.fillStyle=col;
   maze.beginPath();maze.arc(gx,gy-2,w/2,Math.PI,0);
   maze.lineTo(gx+w/2,gy+h/2);
   for(let k=0;k<3;k++){maze.lineTo(gx+w/2-(k+.5)*w/3,gy+h/2-4);maze.lineTo(gx+w/2-(k+1)*w/3,gy+h/2)}
   maze.closePath();maze.fill();
   if(scared){
    maze.fillStyle='#ffdfc0';maze.fillRect(gx-4,gy-4,2.5,2.5);maze.fillRect(gx+1.5,gy-4,2.5,2.5);
    maze.strokeStyle='#ffdfc0';maze.lineWidth=1.5;maze.beginPath();maze.moveTo(gx-4.5,gy+2);maze.lineTo(gx-2,gy);maze.lineTo(gx,gy+2);maze.lineTo(gx+2,gy);maze.lineTo(gx+4.5,gy+2);maze.stroke();
   }else{
    for(const ex of [-3.2,3.2]){
     maze.fillStyle='#fff';maze.beginPath();maze.ellipse(gx+ex,gy-2.5,2.8,3.6,0,0,Math.PI*2);maze.fill();
     maze.fillStyle='#1948ff';maze.beginPath();maze.arc(gx+ex+1,gy-2.2,1.6,0,Math.PI*2);maze.fill();
    }
   }
  };
  ghost(mx+14*cw,my+11.2*ch,'#ff1d1d'); // Blinky red above box
  ghost(mx+12.3*cw,my+14.7*ch,'#1ef0ff'); // Inky cyan inside
  ghost(mx+15.7*cw,my+14.7*ch,'#ffae33'); // Clyde orange inside
  ghost(mx+20.2*cw,my+14.7*ch,'#ff9ed4'); // Pinky pink right corridor
  ghost(mx+7.4*cw,my+21.4*ch,'#2b38ff',true); // Frightened blue ghost lower left
  // Helper: Pac-Man
  const pac=(px,py,r,ang,dir=0)=>{
   maze.fillStyle='#ffe21c';maze.beginPath();maze.moveTo(px,py);
   maze.arc(px,py,r,dir+ang,dir+Math.PI*2-ang);maze.closePath();maze.fill();
  };
  const chomp=0.18+Math.abs(Math.sin(t*9))*0.42;
  pac(mx+14*cw,my+23.2*ch,9.2,chomp,Math.PI);
  pac(mx+19.3*cw,my+5.45*ch,8.2,0.45,0);
  // Header scores
  maze.font='900 18px monospace';maze.textBaseline='top';
  maze.fillStyle='#fff';maze.textAlign='center';
  if(Math.floor(t*3)%2===0)maze.fillText('1UP',176,10);
  maze.fillText('00',176,28);
  maze.fillText('HIGH SCORE',320,10);maze.fillText('20000',320,28);
  // Bottom lives (Pac-Man icons) & bonus cherries
  pac(142,458,9,0.5,0);pac(168,458,9,0.5,0);
  const cherry=(cx,cy)=>{
   maze.strokeStyle='#4cc93e';maze.lineWidth=2.5;
   maze.beginPath();maze.moveTo(cx-6,cy+2);maze.quadraticCurveTo(cx-2,cy-10,cx+6,cy-10);maze.moveTo(cx+6,cy+4);maze.lineTo(cx+6,cy-10);maze.stroke();
   maze.fillStyle='#ff222c';
   maze.beginPath();maze.arc(cx-6,cy+5,5.5,0,Math.PI*2);maze.arc(cx+6,cy+7,5.5,0,Math.PI*2);maze.fill();
   maze.fillStyle='#fff';maze.fillRect(cx-8,cy+3,2,2);maze.fillRect(cx+4,cy+5,2,2);
  };
  cherry(472,454);cherry(498,454);
 }

 // 3) METAL SLUG 2 — Desert Town + SV-001 Tank Explosion + Marco + HUD
 function drawSlug(t=0){
  if(hdImgs.slug){sg.drawImage(hdImgs.slug,0,0,1024,768);return}
  sg.save();sg.scale(1.6,1.6);
  const sky=sg.createLinearGradient(0,0,0,260);
  sky.addColorStop(0,'#76aad4');sky.addColorStop(.6,'#c6d8cf');sky.addColorStop(1,'#f2dfb5');
  sg.fillStyle=sky;sg.fillRect(0,0,640,260);
  // Distant sandstone mesas
  sg.fillStyle='#dfc391';
  sg.beginPath();sg.moveTo(0,220);sg.lineTo(90,150);sg.lineTo(260,150);sg.lineTo(310,195);sg.lineTo(430,145);sg.lineTo(640,145);sg.lineTo(640,270);sg.lineTo(0,270);sg.fill();
  // Palm tree
  sg.strokeStyle='#6d5232';sg.lineWidth=13;
  sg.beginPath();sg.moveTo(222,250);sg.quadraticCurveTo(212,175,232,118);sg.stroke();
  sg.fillStyle='#4e6e3a';
  for(const a of [-2.6,-1.9,-1.2,-.5,.2,.9,2.8]){
   sg.save();sg.translate(232,118);sg.rotate(a);
   sg.beginPath();sg.moveTo(0,0);sg.quadraticCurveTo(32,-16,62,8);sg.quadraticCurveTo(30,-2,0,4);sg.fill();sg.restore();
  }
  // Adobe desert buildings (left + back + right)
  const bldg=(x,y,w,h,c1,c2)=>{
   sg.fillStyle=c1;sg.fillRect(x,y,w,h);
   sg.fillStyle=c2;sg.fillRect(x,y,w,9);sg.fillRect(x+w-10,y,10,h);
   sg.strokeStyle='#5a4128';sg.lineWidth=2;sg.strokeRect(x,y,w,h);
  };
  bldg(-6,120,148,195,'#c8a06a','#9f7644');
  bldg(280,152,126,130,'#d4b07a','#aa844f');
  bldg(402,126,130,165,'#c29863','#936d3e');
  bldg(520,96,126,220,'#cfa66d','#a07943');
  // Dark wooden doorways & shuttered windows
  sg.fillStyle='#3b2718';
  sg.fillRect(28,154,34,54);sg.fillRect(24,238,56,74);
  sg.fillRect(310,180,26,38);sg.fillRect(354,180,26,38);
  sg.fillRect(430,152,32,48);sg.fillRect(474,152,30,44);
  sg.fillRect(554,132,38,56);sg.fillRect(558,224,52,72);
  // Cloth awnings
  sg.fillStyle='#ede0c4';sg.beginPath();sg.moveTo(0,226);sg.lineTo(148,214);sg.lineTo(132,240);sg.lineTo(0,248);sg.fill();
  sg.fillStyle='#bd6b34';sg.beginPath();sg.moveTo(494,218);sg.lineTo(640,206);sg.lineTo(640,236);sg.lineTo(506,238);sg.fill();
  // Golden sandy ground with dunes
  const sand=sg.createLinearGradient(0,275,0,480);
  sand.addColorStop(0,'#e8c682');sand.addColorStop(.5,'#dfb368');sand.addColorStop(1,'#bd8a41');
  sg.fillStyle=sand;sg.fillRect(0,280,640,200);
  sg.fillStyle='#c4954c';
  for(let y=300;y<465;y+=22){sg.fillRect(0,y,640,4)}
  // Helper: Rebel soldier
  const rebel=(rx,ry,sc=1)=>{
   sg.save();sg.translate(rx,ry);sg.scale(sc,sc);
   sg.fillStyle='#00000044';sg.beginPath();sg.ellipse(0,0,18,5,0,0,Math.PI*2);sg.fill();
   sg.fillStyle='#3b4a2b';sg.fillRect(-10,-32,9,30);sg.fillRect(2,-30,9,28);
   sg.fillStyle='#5c6e3b';sg.fillRect(-13,-64,26,34);
   sg.fillStyle='#24261c';sg.fillRect(-14,-36,28,6);
   sg.fillStyle='#e2b48a';sg.beginPath();sg.arc(0,-76,10,0,Math.PI*2);sg.fill();
   sg.fillStyle='#4f6132';sg.beginPath();sg.arc(0,-80,12,Math.PI,0);sg.fill();sg.fillRect(-14,-82,28,5);
   // Rifle
   sg.fillStyle='#2c2d2e';sg.fillRect(4,-56,30,6);sg.fillStyle='#6e4b2b';sg.fillRect(-2,-55,10,8);
   sg.restore();
  };
  rebel(64,344,1.0);rebel(220,318,.88);rebel(278,314,.84);
  // Friendly POW bearded hostage wave near doorway
  sg.fillStyle='#e8dfc8';sg.fillRect(160,264,16,38);
  sg.fillStyle='#e2b48a';sg.beginPath();sg.arc(168,256,8,0,Math.PI*2);sg.fill();
  sg.fillStyle='#e8e0cc';sg.fillRect(163,258,10,8);
  // Hero soldier Marco firing heavy machine gun
  const mx=174,my=388;
  sg.fillStyle='#00000055';sg.beginPath();sg.ellipse(mx,my,26,7,0,0,Math.PI*2);sg.fill();
  sg.fillStyle='#473c2e';sg.fillRect(mx-16,my-28,13,26);sg.fillRect(mx+5,my-26,13,24);
  sg.fillStyle='#8c744c';sg.fillRect(mx-16,my-52,32,26);
  sg.fillStyle='#e8e3d6';sg.fillRect(mx-16,my-86,32,36);
  sg.fillStyle='#91653c';sg.fillRect(mx-14,my-84,12,32);sg.fillRect(mx+2,my-84,12,32);
  sg.fillStyle='#e2b48a';sg.beginPath();sg.arc(mx,my-98,12,0,Math.PI*2);sg.fill();
  sg.fillStyle='#d92929';sg.fillRect(mx-13,my-106,26,6);sg.fillRect(mx-24,my-102,12,5);
  // Heavy Machine Gun
  sg.fillStyle='#2a2c30';sg.fillRect(mx-4,my-68,58,12);sg.fillRect(mx+50,my-65,24,6);
  sg.fillStyle='#5c5f63';sg.fillRect(mx+10,my-58,14,14);
  // Muzzle flash + tumbling brass shells
  const flash=0.8+Math.sin(t*18)*0.25;
  sg.fillStyle='#fff7b2';sg.beginPath();sg.ellipse(mx+98,my-62,30*flash,10*flash,0,0,Math.PI*2);sg.fill();
  sg.fillStyle='#ff9a26';sg.beginPath();sg.ellipse(mx+90,my-62,18*flash,16*flash,0,0,Math.PI*2);sg.fill();
  sg.fillStyle='#ffd65a';
  for(let i=0;i<5;i++){sg.save();sg.translate(mx-32+i*18,my-20-i*9);sg.rotate(i+t*4);sg.fillRect(-4,-2,8,4);sg.restore()}
  // SV-001 Metal Slug Tank ("S1" stencil)
  const tx=468,ty=342;
  sg.fillStyle='#00000066';sg.beginPath();sg.ellipse(tx,ty+18,92,16,0,0,Math.PI*2);sg.fill();
  // Treads + armored wheels
  rrect(sg,tx-86,ty-22,172,42,18,'#2e3328','#141711',3);
  sg.fillStyle='#576149';
  for(let i=-3;i<=3;i++){sg.beginPath();sg.arc(tx+i*22,ty,11,0,Math.PI*2);sg.fill();sg.strokeStyle='#1b1f16';sg.lineWidth=2;sg.stroke()}
  // Lower hull + rounded turret
  rrect(sg,tx-70,ty-76,140,56,12,'#6a7554','#1d2218',3);
  sg.fillStyle='#8b9672';sg.beginPath();sg.arc(tx,ty-78,52,Math.PI,0);sg.fill();sg.strokeStyle='#1d2218';sg.lineWidth=3;sg.stroke();
  sg.fillStyle='#4a5439';sg.fillRect(tx-44,ty-66,88,16);
  // Stencil "S1"
  sg.fillStyle='#ffe89c';sg.font='900 22px Impact,sans-serif';sg.textAlign='center';sg.fillText('S1',tx+10,ty-52);
  // Side stub cannon firing left into massive explosion
  sg.fillStyle='#3d4533';sg.fillRect(tx-102,ty-108,58,22);sg.strokeRect(tx-102,ty-108,58,22);
  // Billowing pixel-art explosion cloud
  const ex=tx-112,ey=ty-118;
  for(const [ox,oy,r,col] of [[-18,-10,36,'#2b2624'],[10,-32,42,'#362f2c'],[26,-8,32,'#262220'],[-24,-40,28,'#453c38'],[0,4,34,'#d9461a'],[-14,-18,28,'#ff7f1f'],[8,-24,24,'#ffbe2e'],[-10,-8,18,'#fff8a8']]){
   sg.fillStyle=col;sg.beginPath();sg.arc(ex+ox,ey+oy,r*(0.94+Math.sin(t*12+ox)*0.06),0,Math.PI*2);sg.fill();
  }
  // Tank cannon jet flame
  sg.fillStyle='#ff9a22';sg.beginPath();sg.moveTo(tx-100,ty-97);sg.lineTo(tx-170,ty-116);sg.lineTo(tx-150,ty-92);sg.lineTo(tx-176,ty-84);sg.closePath();sg.fill();
  sg.fillStyle='#fff6b8';sg.beginPath();sg.moveTo(tx-100,ty-97);sg.lineTo(tx-146,ty-102);sg.lineTo(tx-140,ty-92);sg.closePath();sg.fill();
  // ---- Authentic Metal Slug Arcade HUD ----
  sg.textBaseline='top';sg.textAlign='left';
  sg.font='900 18px monospace';sg.lineWidth=4;sg.strokeStyle='#14100d';
  sg.strokeText('PLAYER 1',20,16);sg.fillStyle='#fff';sg.fillText('PLAYER 1',20,16);
  rrect(sg,20,38,142,16,3,'#1a2538','#fff',2);
  const bar=sg.createLinearGradient(22,40,160,40);bar.addColorStop(0,'#279aff');bar.addColorStop(1,'#8ee4ff');
  sg.fillStyle=bar;sg.fillRect(22,40,138,12);
  sg.font='900 14px monospace';sg.strokeText('1UP  LIVE 2',20,60);sg.fillStyle='#ffe266';sg.fillText('1UP  LIVE 2',20,60);
  // ARMS / BOMB box
  rrect(sg,192,16,118,38,4,'#141b24cc','#fff2b8',2);
  sg.font='900 12px monospace';sg.textAlign='center';
  sg.fillStyle='#ffcf4a';sg.fillText('ARMS',222,20);sg.fillText('BOMB',278,20);
  sg.fillStyle='#fff';sg.font='900 15px monospace';sg.fillText('∞',222,35);sg.fillText('10',278,35);
  // Huge yellow countdown "58"
  sg.font='italic 1000 50px Impact,Arial Black,sans-serif';sg.textAlign='center';
  sg.lineWidth=6;sg.strokeStyle='#1f0f05';sg.strokeText('58',348,10);
  sg.fillStyle='#ffd028';sg.fillText('58',348,10);
  // Top-right INSERT COIN
  sg.textAlign='right';sg.font='900 22px Impact,sans-serif';
  if(Math.floor(t*2.4)%2===0){sg.lineWidth=4;sg.strokeStyle='#0d0e14';sg.strokeText('INSERT COIN',618,18);sg.fillStyle='#fff';sg.fillText('INSERT COIN',618,18)}
  // Bottom lives + credits
  sg.textAlign='left';sg.font='900 18px monospace';
  sg.strokeText('★★★★★',20,428);sg.fillStyle='#ffda4d';sg.fillText('★★★★★',20,428);
  sg.strokeText('LIVES  3',20,450);sg.fillStyle='#fff';sg.fillText('LIVES  3',20,450);
  sg.textAlign='right';sg.strokeText('CREDIT 0',618,450);sg.fillStyle='#fff';sg.fillText('CREDIT 0',618,450);
  sg.restore();
 }

 // 4) MARVEL VS. CAPCOM 2 — Iconic Diagonal Comic Panel Collage + Bold Logo
 function drawMvc(t=0){
  if(hdImgs.mvc){mc.drawImage(hdImgs.mvc,0,0,1024,768);return}
  mc.save();mc.scale(1.6,1.6);
  mc.fillStyle='#0d0e14';mc.fillRect(0,0,640,480);
  const clipPoly=(pts,fn)=>{
   mc.save();mc.beginPath();pts.forEach(([x,y],i)=>i?mc.lineTo(x,y):mc.moveTo(x,y));mc.closePath();
   mc.save();mc.clip();fn();mc.restore();
   mc.lineWidth=6;mc.strokeStyle='#0b0c12';mc.stroke();
   mc.lineWidth=2;mc.strokeStyle='#f5d84e';mc.stroke();mc.restore();
  };
  const rays=(cx,cy,c1,c2)=>{
   mc.fillStyle=c1;mc.fillRect(0,0,640,480);mc.fillStyle=c2;
   for(let i=0;i<16;i++){
    const a=i*Math.PI/8+t*0.08;
    mc.beginPath();mc.moveTo(cx,cy);mc.arc(cx,cy,420,a,a+Math.PI/16);mc.closePath();mc.fill();
   }
  };
  // Top row — 4 dramatic hero panels
  clipPoly([[0,0],[135,0],[162,190],[0,190]],()=>{ // Captain America
   rays(80,95,'#1949a8','#3676e8');
   mc.fillStyle='#1b4ec4';mc.beginPath();mc.arc(76,105,62,0,Math.PI*2);mc.fill();
   mc.fillStyle='#f0b98e';mc.beginPath();mc.ellipse(76,120,30,34,0,0,Math.PI*2);mc.fill();
   mc.fillStyle='#fff';mc.font='900 28px Arial Black';mc.textAlign='center';mc.fillText('A',76,86);
   mc.fillStyle='#8c1218';mc.fillRect(58,124,36,16);mc.fillStyle='#fff';mc.fillRect(62,126,28,6);
   mc.fillStyle='#d9292b';mc.beginPath();mc.arc(16,158,34,0,Math.PI*2);mc.fill();
   mc.fillStyle='#fff';mc.beginPath();mc.arc(16,158,24,0,Math.PI*2);mc.fill();
   mc.fillStyle='#d9292b';mc.beginPath();mc.arc(16,158,14,0,Math.PI*2);mc.fill();
  });
  clipPoly([[135,0],[295,0],[300,190],[162,190]],()=>{ // Venom
   rays(220,90,'#131e3d','#253a7a');
   mc.fillStyle='#0e1424';mc.beginPath();mc.ellipse(216,108,68,78,0.18,0,Math.PI*2);mc.fill();
   mc.fillStyle='#fff';
   mc.beginPath();mc.moveTo(166,76);mc.lineTo(206,96);mc.lineTo(176,108);mc.closePath();mc.fill();
   mc.beginPath();mc.moveTo(222,74);mc.lineTo(256,88);mc.lineTo(232,102);mc.closePath();mc.fill();
   mc.fillStyle='#b81a30';mc.beginPath();mc.ellipse(222,140,34,18,-0.1,0,Math.PI*2);mc.fill();
   mc.fillStyle='#fff';for(let i=-3;i<=3;i++)mc.fillRect(218+i*8,126,4,10);
  });
  clipPoly([[295,0],[475,0],[455,190],[300,190]],()=>{ // Zangief
   rays(385,95,'#e0621e','#ffad38');
   mc.fillStyle='#dca078';mc.beginPath();mc.ellipse(382,120,66,76,0,0,Math.PI*2);mc.fill();
   mc.fillStyle='#4a2818';mc.fillRect(368,36,28,34);mc.beginPath();mc.ellipse(382,130,36,22,0,0,Math.PI);mc.fill();
   mc.fillStyle='#8c1a1c';mc.fillRect(366,102,32,14);mc.fillStyle='#fff';mc.fillRect(368,104,28,5);
   mc.fillStyle='#181414';mc.fillRect(352,78,20,7);mc.fillRect(392,78,20,7);
  });
  clipPoly([[475,0],[640,0],[640,190],[455,190]],()=>{ // Chun-Li
   rays(558,95,'#2576b8','#63c2f5');
   mc.fillStyle='#241818';mc.beginPath();mc.arc(542,60,24,0,Math.PI*2);mc.arc(592,66,22,0,Math.PI*2);mc.fill();
   mc.fillStyle='#fff';mc.fillRect(520,66,26,9);mc.fillRect(584,72,26,8);
   mc.fillStyle='#f4c29a';mc.beginPath();mc.ellipse(558,104,34,42,-0.1,0,Math.PI*2);mc.fill();
   mc.fillStyle='#1d5fd6';mc.fillRect(520,136,80,58);
   mc.fillStyle='#f4c29a';mc.beginPath();mc.arc(522,128,16,0,Math.PI*2);mc.fill();
  });
  // Middle flanking panels
  clipPoly([[0,190],[170,190],[162,318],[0,318]],()=>{ // Wolverine
   rays(85,250,'#17284a','#f7961e');
   mc.fillStyle='#f5c71a';mc.beginPath();mc.ellipse(90,264,54,52,0,0,Math.PI*2);mc.fill();
   mc.fillStyle='#141824';
   mc.beginPath();mc.moveTo(46,258);mc.lineTo(24,200);mc.lineTo(74,242);mc.closePath();mc.fill();
   mc.beginPath();mc.moveTo(132,258);mc.lineTo(154,200);mc.lineTo(106,242);mc.closePath();mc.fill();
   mc.fillStyle='#fff';mc.fillRect(62,254,22,8);mc.fillRect(96,254,22,8);
   mc.fillStyle='#e8a97e';mc.fillRect(66,272,48,26);mc.fillStyle='#fff';mc.fillRect(72,280,36,8);
  });
  clipPoly([[455,190],[640,190],[640,318],[468,318]],()=>{ // Ryu
   rays(550,254,'#b8241d','#ff7630');
   mc.fillStyle='#f2ece4';mc.fillRect(512,280,90,46);
   mc.fillStyle='#e2aa80';mc.beginPath();mc.ellipse(544,252,32,36,0,0,Math.PI*2);mc.fill();
   mc.fillStyle='#d91d24';mc.fillRect(512,226,64,12);
   mc.fillStyle='#1f1614';mc.fillRect(520,242,16,5);mc.fillRect(546,242,16,5);
   mc.fillStyle='#fff';mc.fillRect(532,262,22,8);
  });
  // Bottom row — 4 dramatic hero panels
  clipPoly([[0,318],[185,318],[200,480],[0,480]],()=>{ // Hulk
   rays(92,400,'#1b451f','#4cc93a');
   mc.fillStyle='#3eb838';mc.beginPath();mc.ellipse(86,408,68,78,0,0,Math.PI*2);mc.fill();
   mc.fillStyle='#1a2414';mc.beginPath();mc.ellipse(86,346,56,24,0,0,Math.PI*2);mc.fill();
   mc.fillStyle='#1b2b14';mc.fillRect(54,380,26,8);mc.fillRect(96,380,26,8);
   mc.fillStyle='#243b1d';mc.fillRect(66,418,44,12);
   mc.fillStyle='#56dc4a';mc.beginPath();mc.arc(166,434,42,0,Math.PI*2);mc.fill();
  });
  clipPoly([[185,318],[345,318],[345,480],[200,480]],()=>{ // Gambit / Jin
   rays(270,400,'#a14612','#ffb638');
   mc.fillStyle='#c48d46';mc.fillRect(216,422,120,66);
   mc.fillStyle='#e8b288';mc.beginPath();mc.ellipse(268,396,34,40,0,0,Math.PI*2);mc.fill();
   mc.fillStyle='#592c14';mc.beginPath();mc.moveTo(222,380);mc.lineTo(256,326);mc.lineTo(298,342);mc.lineTo(318,386);mc.lineTo(270,374);mc.closePath();mc.fill();
   mc.fillStyle='#161214';mc.fillRect(242,390,18,6);mc.fillRect(274,390,18,6);
  });
  clipPoly([[345,318],[482,318],[472,480],[345,480]],()=>{ // Captain Commando
   rays(412,400,'#1e4ca1','#6cb4ff');
   mc.fillStyle='#f4f6fa';mc.beginPath();mc.moveTo(352,480);mc.lineTo(412,418);mc.lineTo(476,480);mc.fill();
   mc.fillStyle='#ffd236';mc.beginPath();mc.arc(412,448,14,0,Math.PI*2);mc.fill();
   mc.fillStyle='#efc19a';mc.beginPath();mc.ellipse(414,386,28,34,0,0,Math.PI*2);mc.fill();
   mc.fillStyle='#e6b21e';mc.fillRect(386,344,56,28);
   mc.fillStyle='#162848';mc.fillRect(388,376,52,14);
  });
  clipPoly([[482,318],[640,318],[640,480],[472,480]],()=>{ // Mega Man
   rays(560,400,'#0d4e9c','#29aaff');
   mc.fillStyle='#136fe3';mc.beginPath();mc.arc(562,404,64,0,Math.PI*2);mc.fill();
   mc.fillStyle='#62d2ff';mc.fillRect(546,344,24,42);
   mc.fillStyle='#f5c9a0';mc.beginPath();mc.ellipse(558,412,38,34,0,0,Math.PI*2);mc.fill();
   mc.fillStyle='#fff';mc.beginPath();mc.ellipse(544,404,10,14,0,0,Math.PI*2);mc.ellipse(574,404,10,14,0,0,Math.PI*2);mc.fill();
   mc.fillStyle='#0c3078';mc.beginPath();mc.ellipse(546,406,6,9,0,0,Math.PI*2);mc.ellipse(572,406,6,9,0,0,Math.PI*2);mc.fill();
  });
  // Central blazing starburst backing behind title logo
  mc.save();mc.translate(320,248);
  mc.fillStyle='#0a0b10';
  mc.beginPath();
  for(let i=0;i<20;i++){
   const r=i%2?134:172,a=i*Math.PI/10+t*0.1;
   i?mc.lineTo(Math.cos(a)*r*1.25,Math.sin(a)*r*0.64):mc.moveTo(Math.cos(a)*r*1.25,Math.sin(a)*r*0.64);
  }
  mc.closePath();mc.fill();mc.restore();
  // Clean bold MARVEL / VS. / CAPCOM 2 logo lockup
  mc.textAlign='center';mc.textBaseline='middle';
  mc.fillStyle='#d91b22';mc.fillRect(184,174,272,62);
  mc.strokeStyle='#fff';mc.lineWidth=4;mc.strokeRect(184,174,272,62);
  mc.font='1000 58px Impact,Arial Black,sans-serif';
  mc.fillStyle='#fff';mc.fillText('MARVEL',320,206,258);
  // VS. emblem with lightning streaks
  mc.strokeStyle='#5de2ff';mc.lineWidth=5;
  mc.beginPath();mc.moveTo(205,252);mc.lineTo(270,244);mc.moveTo(370,244);mc.lineTo(435,252);mc.stroke();
  mc.font='italic 1000 36px Impact,sans-serif';
  mc.lineWidth=7;mc.strokeStyle='#0d2252';mc.strokeText('VS.',320,250);
  mc.fillStyle='#ffdc38';mc.fillText('VS.',320,250);
  // CAPCOM bold blue/gold block
  mc.font='1000 58px Impact,Arial Black,sans-serif';
  mc.lineWidth=11;mc.strokeStyle='#0b2b7a';mc.strokeText('CAPCOM',320,294,300);
  mc.lineWidth=5;mc.strokeStyle='#fff';mc.strokeText('CAPCOM',320,294,300);
  const cgrad=mc.createLinearGradient(0,266,0,322);
  cgrad.addColorStop(0,'#fff482');cgrad.addColorStop(.5,'#ffcb1c');cgrad.addColorStop(1,'#f2840c');
  mc.fillStyle=cgrad;mc.fillText('CAPCOM',320,294,300);
  // Clean subtitle ribbon
  rrect(mc,196,324,248,24,4,'#101936f0','#ffdc38',2.5);
  mc.font='900 13px Arial Black,sans-serif';
  mc.fillStyle='#ffdf58';mc.fillText('NEW AGE OF HEROES  ·  2',320,336);
  mc.restore();
 }

 drawTekken(0);drawPac(0);drawSlug(0);drawMvc(0);
 const posterFiles={duel:['tek','tekken3',drawTekken],mslug2:['slug','mslug2',drawSlug],mvsc2:['mvc','mvsc2',drawMvc]};
 const requested=new Set();
 function poster(game,large=false,retry=0){
  const spec=posterFiles[game];if(!spec)return;
  const [key,file,paint]=spec;
  const url=window.streamCabinets?'/look/'+file+(large?'-poster':'-thumb')+'.webp':'/kp/screens/'+file+'.jpg';
  if(requested.has(url))return;
  requested.add(url);
  const img=new Image();img.decoding='async';img.fetchPriority='low';
  img.onload=()=>{
   if((hdImgs[key]?.naturalWidth||0)>=img.naturalWidth)return;
   hdImgs[key]=img;paint(0);screensDirty=true;
   if(kind===game&&active&&!playing)menuBg();
   root.dispatchEvent(new CustomEvent('poster',{detail:game}))
  };
  img.onerror=()=>{
   requested.delete(url);
   if(retry<3&&(!hdImgs[key]||large))
    setTimeout(()=>poster(game,large,retry+1),1000*3**retry)
  };
  img.src=url
 }
 function posters(){for(const game of Object.keys(posterFiles))poster(game)}
 if(location.pathname==='/arcade'||!window.streamCabinets)posters();
 else if(document.body.classList.contains('booting')){
  const observer=new MutationObserver(()=>{
   if(!document.body.classList.contains('booting')){observer.disconnect();setTimeout(posters,350)}
  });
  observer.observe(document.body,{attributeFilter:['class']})
 }else posters();
   let lastAnim=0;
 function animateScreens(sec){
  if(sec-lastAnim<0.14)return false;
  lastAnim=sec;
  if(!hdImgs.tek)drawTekken(sec);
  drawPac(sec);
  if(!hdImgs.slug)drawSlug(sec);
  if(!hdImgs.mvc)drawMvc(sec);
  return true;
 }

 const menuBg=()=>{
  const src=mvc?mvcScreen:slug?slugScreen:pac?pacScreen:art;
  // Encoded off the main thread: this used to freeze the page while a game was loading.
  try{src.toBlob(b=>{
   if(!b)return;
   const old=menu.dataset.bg,url=menu.dataset.bg=URL.createObjectURL(b);
   menu.style.backgroundImage=`url("${url}")`;if(old)setTimeout(()=>URL.revokeObjectURL(old),3000)
  },'image/jpeg',0.86)}catch{}
 };

 let frame=null,active=false,playing=false,m=null,seat=0,pc=null,stream=null,boot=false,peerReady=false,offered=false,autoTimer=null,bootTimer=null,ownsFull=false;
 const hints=el('cabKeys').querySelectorAll('span'),original=Array.from(hints,h=>h.innerHTML);
 let mvc=false,slug=false;
 let kind='duel',pac=false,turn=0,turnTimer;
 const titles={mvsc2:'Marvel vs. Capcom 2',mslug2:'Metal Slug 2',duel:'Tekken 3',pacman:'Pac-Man'};
 const held=new Map(),axes=[];
 function syncDeckVisuals(){
  const vals=[...held.values()];
  const dx=(vals.includes(1)?1:0)-(vals.includes(0)?1:0);
  const dy=(vals.includes(3)?1:0)-(vals.includes(2)?1:0);
  const stk=el('cabStk1');
  if(stk)stk.style.transform=`translate(${dx*4}px,${dy*4}px)`;
  el('cabDeckBar')?.querySelectorAll('[data-b]').forEach(n=>{
   n.classList.toggle('on',vals.includes(Number(n.dataset.b)));
  });
 }
 function select(game){
  if(game!==kind&&!window.streamCabinets)unload();
  kind=game;mvc=game==='mvsc2';root.classList.toggle('mvc',mvc);slug=game==='mslug2';
  root.classList.toggle('slug',slug);
  hints[1].innerHTML=mvc?'<kbd>J K</kbd> Punch · <kbd>U I</kbd> Kick':slug?'<kbd>J</kbd> Hold to fire · <kbd>K</kbd> Jump':original[1];
  hints[2].innerHTML=mvc?'<kbd>L O</kbd> Assists':slug?'<kbd>U</kbd> Grenade':original[2];
  pac=kind==='pacman';turn=0;
  root.classList.toggle('pac',pac);
  menu.querySelector('h1').innerHTML=mvc?'MARVEL <i>VS</i> CAPCOM 2':slug?'METAL SLUG <i>2</i>':pac?'PAC-MAN':'TEKKEN <i>3</i>';
  el('cabKeys').querySelector('span').innerHTML=pac?'<kbd>W A S D</kbd> or <kbd>← ↑ ↓ →</kbd> Move':'<kbd>W A S D</kbd> Move';
  menuBg();
 }
 function say(message){status.hidden=!message;status.textContent=message}
 const cabGuide=el('cabGuide');
 const tekRoster=[["Ling Xiaoyu", [["M", "\u2199 J", 0], ["M", "\u2198! J", 0], ["M", "\u2198 J", 0], ["M", "\u2193 J", 0], ["M", "\u2193! J", 0], ["M", "\u2190 J", 0], ["M", "\u2191! J", 0], ["H/H", "J K", 1], ["H/M", "J \u2193 K", 1], ["H/M", "K J", 1], ["H/M", "K \u2198! J", 1], ["M/M", "\u2192 \u2192! J+K J+K", 1], ["M/M", "\u2191 J+K", 1], ["M/M/M", "\u2191 J+K K", 1]]], ["Yoshimitsu", [["H", "\u2192 K", 0], ["M", "\u2198 K", 0], ["L", "\u2193 N \u2199 U", 0], ["M", "I U", 0], ["M", "\u2192 \u2192 I", 0], ["M", "\u2192 \u2192 J+K", 0], ["M", "\u2192 \u2192 U+I", 0], ["M/H/H/M", "\u2198 J J J J", 1], ["M/H", "\u2198 J K", 1], ["H/H", "K U", 1], ["H/L", "K \u2193! U", 1], ["H/M", "U I", 1], ["L/L/L/L/L", "\u2199! U U U U U", 1], ["H/H/H", "I I I", 1]]], ["Nina Williams", [["H", "\u2192 \u2192! J", 0], ["M", "\u2199 J", 0], ["H", "\u2190! J", 0], ["H", "\u2192 \u2192 K", 0], ["H", "\u2192 \u2192! K", 0], ["M", "\u2199 K", 0], ["H", "\u2190! K", 0], ["H/H", "K U", 1], ["H/L", "K \u2193! U", 1], ["H/L/M", "K \u2193! U K", 1], ["H/L/H", "K \u2193! U I", 1], ["H/H", "K I", 1], ["H/H", "\u2190 K K", 1], ["H/L/M", "U U K", 1]]], ["Forest Law", [["H", "\u2193 \u2198 \u2192 J", 0], ["M", "\u2192 K J", 0], ["M", "\u2192 \u2192 \u2192 U", 0], ["M", "\u2198 U", 0], ["L", "\u2199 I", 0], ["M", "U+I", 0], ["H/H/H/H/H", "J J J J J", 1], ["H/H", "J K", 1], ["M/M/M", "\u2190 J K J", 1], ["H/H", "K K", 1], ["H/M/H", "\u2192! K K K", 1], ["M/L/M", "\u2190 K U I", 1], ["H/H/H", "U U U", 1]]], ["Hwoarang", [["M", "\u2192 N \u2193 \u2198 U U", 0], ["H", "\u2191! U", 0], ["M", "\u2192 N \u2193 \u2198 I", 0], ["L", "\u2199 I", 0], ["M", "\u2199 I I", 0], ["M", "\u2198 J+K", 0], ["M", "\u2192 K", 0], ["M/M", "\u2198 U I", 1], ["M/M/H", "\u2197 U I U", 1], ["L/H", "\u2193 I I", 1], ["H/H", "J J", 1], ["H/H/L", "J J U", 1], ["H/H/L/H", "J J U U", 1], ["H/H", "J K", 1]]], ["Eddy Gordo", [["M", "\u2198 K", 0], ["M", "\u2192 U", 0], ["M", "\u2192 \u2192! U", 0], ["M", "\u2192 \u2192! U \u2193!", 0], ["M", "\u2192 \u2192! U \u2190!", 0], ["M", "\u2198 U", 0], ["L", "\u2199 U \u2190!", 0], ["H/H", "J K", 1], ["H/H/M", "\u2192 K J I", 1], ["L/L", "U I", 1], ["L/L", "U I \u2190!", 1], ["L/L/L/L", "U I I I", 1], ["L/L/L/M", "U I I J+K", 1], ["L/M", "\u2199 U U", 1]]], ["Paul Phoenix", [["M", "\u2192 \u2192! K", 0], ["M", "\u2193 \u2198 \u2192 K", 0], ["L", "\u2199 U", 0], ["M", "\u2192 \u2192 I", 0], ["M", "\u2192 J+K", 0], ["M", "\u2192 J+I", 0], ["M", "\u2193 \u2199 \u2190 N K", 0], ["H/H", "J K", 1], ["H/H", "J U", 1], ["H/L", "J I", 1], ["H/L", "K \u2193! U", 1], ["M/M/H", "\u2192 \u2192 U I I", 1], ["M/M", "\u2197 U I", 1], ["L/M", "\u2193 \u2199 \u2190 N U K", 1]]], ["King", [["L", "\u2193! \u2198 J", 0], ["M", "\u2198 J", 0], ["M", "\u2192 \u2192! K", 0], ["L", "\u2192 \u2192 N K", 0], ["M", "\u2198 K", 0], ["M", "\u2193! \u2198! K", 0], ["M", "\u2198 U", 0], ["H/H", "J K", 1], ["H/H/M", "J K J", 1], ["H/M", "K J", 1], ["M/M", "J+K J", 1]]], ["Lei Wulong", [["M", "\u2192 \u2192 \u2192 U", 0], ["M", "I U", 0], ["M", "\u2190 J+K", 0], ["H/H/M/M", "\u2192 N K J K J", 1], ["H/L", "U U", 1], ["H/M", "\u2192 N U I", 1], ["H/L", "\u2192 N U \u2193! I", 1], ["L/L/M", "I I U U", 1], ["H/M/M/M/M", "\u2192! I K J K I", 1], ["H/M/M/M/L", "\u2192! I K J K U", 1]]], ["Jin Kazama", [["M", "\u2192 N \u2193 \u2198! J", 0], ["M", "\u2192 K", 0], ["M", "\u2192 \u2192! K", 0], ["M", "\u2190 \u2192 K", 0], ["H", "\u2192! U", 0], ["M", "\u2192 \u2192 U", 0], ["M", "\u2192 \u2192 \u2192 U", 0], ["H/H", "J K", 1], ["H/H/H", "J K K", 1], ["H/H/M", "J J K", 1], ["H/H/M/M", "J K U I", 1], ["H/H/M/M", "J K U \u2192 I", 1], ["H/H/M", "J K I", 1], ["M/M", "\u2192 N \u2193 \u2198! J U", 1]]]];
 let tekId=-1,faceChannel=null,keyChannel=null,guest=null,voice=null;
 function track(id){
  if(!Number.isInteger(id)||!tekRoster[id])return;
  tekId=id;if(cabGuide.open)showMoves()
 }
 function showMoves(){
  const box=el('cabMoves');
  const tek=kind==='duel';
  box.hidden=(!mvc&&!tek)||!playing;
  if(box.hidden)return;
  const game=frame?.contentWindow;
  const id=tek?tekId:game?.fighters?.[seat],fighter=tek?tekRoster[id]:game?.roster?.[id];
  if(!fighter&&box.dataset.current)return; // Preserve the last pick across loading frames.
  if(fighter&&box.dataset.current===String(id))return;
  box.replaceChildren();
  const add=(parent,tag,text)=>{
   const node=document.createElement(tag);node.textContent=text;parent.append(node);return node
  };
  if(!fighter){add(box,'p','Your fighter’s moves will appear here at character select.');return}
  box.dataset.current=String(id);
  const title=add(box,'h4',fighter[0]);
  title.setAttribute('aria-live','polite');
  add(title,'small','P'+(seat+1)+' · Move list');
  const cols=add(box,'div','');
  for(const hyper of [false,true]){
   const group=add(cols,'article','');
   add(group,'h3',tek?(hyper?'Combos · hit order':'Moves · hit height'):hyper?'Hyper combos · use meter':'Special moves');
   for(const [name,command,level] of fighter[1]){
    if(Boolean(level)!==hyper)continue;
    const line=add(group,'div','');
    add(line,'span',(tek?name.split('/').map(c=>({H:'High',M:'Mid',L:'Low'})[c]).join(' · '):name)+(level===3?' · Lv. 3':''));
    add(line,'kbd',command.replace(/([↓→↘←↙↑↗])\+/g,'$1 + ').replaceAll('punch','J or K').replaceAll('kick','U or I').replaceAll('any','attack'))
   }
  }
  if(tek){
   add(box,'p','Facing right. Mirror the arrows when facing left. Press keys in order, + together. Hold directions marked ! and release the stick for N. Diagonals use two directions together.');
   return
  }
  add(box,'p','Facing right. Reverse left and right when facing left. Roll through the arrows in order. For ↓↘→, hold S, add D, then release S. Press the attack on the last direction.');
  add(box,'p','Press keys linked by + together. A comma means next. “Air” also works midair. For charge moves, hold the first direction before switching.')
 }
 function controlsGuide(){
  if(cabGuide.open){cabGuide.close();return}
  release();
  const grid=el('cabGuideGrid');grid.replaceChildren();
  el('cabGuideTitle').textContent=titles[kind];
  function group(title,rows,note){
   const box=document.createElement('article');
   const heading=document.createElement('h3');heading.textContent=title;box.append(heading);
   for(const [label,key] of rows){
    const row=document.createElement('div'),cap=document.createElement('kbd');
    cap.textContent=key;row.append(label,cap);box.append(row)
   }
   if(note){const p=document.createElement('p');p.textContent=note;box.append(p)}
   grid.append(box)
  }
  const move=['Move','W A S D / arrows'];
  if(mvc){
   group('Attack', [['Light punch · LP','J'],['Heavy punch · HP','K'],['Light kick · LK','U'],['Heavy kick · HK','I'],['Assist 1 · A1','L'],['Assist 2 · A2','O']], 'Choose three fighters. Use the arrows to highlight a choice and J to confirm each fighter and assist type.');
   group('Movement & defense',[move,['Jump','↑'],['Crouch','↓'],['Block','Hold away'],['Low block','↓ + away'],['Dash','Tap toward twice'],['Super jump','↓ then ↑']], 'Away means left when your opponent is on the right. Reverse it when you switch sides.');
   group('Team & combos',[['Tag in partner 1','J + U'],['Tag in partner 2','K + I'],['Team hyper · needs meter','L + O'],['Push away while blocking','J + K'],['Medium punch on hit','J then J'],['Medium kick on hit','U then U']], 'An assist attacks and leaves. A tag switches who you control. Special moves vary by fighter.');
  }else if(slug){
   group('On foot',[move,['Shoot · hold for repeat','J'],['Jump','K or Space'],['Grenade','U'],['Aim up and fire','↑ + J'],['Crouch and fire','↓ + J']], 'Choose a soldier with the arrows and press J. Use a close-range shot for a melee attack.');
   group('Tank',[['Drive','← / →'],['Aim','↑ / ↓'],['Machine gun','J'],['Jump','K'],['Cannon','U'],['Get out','↓ + K']]);
  }else if(pac){
   group('Turn',[['Left','A or ←'],['Right','D or →'],['Up','W or ↑'],['Down','S or ↓']], 'Hold the next direction just before a corner. Movement continues on its own. In multiplayer, check the turn indicator before steering.');
  }else{
   group('Attack',[['Left punch','J'],['Right punch','K'],['Left kick','U'],['Right kick','I'],['Left throw · close','J + U'],['Right throw · close','K + I']], 'Choose a fighter with the arrows and press J to confirm.');
   group('Movement & defense',[move,['Jump','Hold ↑'],['Crouch','Hold ↓'],['Sidestep','Tap ↑ or ↓'],['Block','Hold away'],['Low block','↓ + away'],['Dash','Tap toward twice']], 'Hold away from the opponent to guard. Change direction when you switch sides.');
  }
  group('Cabinet',[['Insert coin','5'],[pac?'Start':'Start / continue','Enter or 1'],['Controls','H'],['Close controls / leave','Esc'],['Fullscreen','⛶ button']], pac?'The first game starts automatically. After Game Over, insert a coin for each player and press Start.':'Coin and Start run automatically at launch. To continue, add a coin and press Start during the countdown.');
  el('cabGuideNote').textContent=(playing?'Game still running. ':'')+'Press keys joined by + together. On touchscreens, use the matching buttons.';
  showMoves();cabGuide.showModal();cabGuide.scrollTop=0
 }
 el('cabHelp').onclick=controlsGuide;
 el('cabGuideClose').onclick=()=>cabGuide.close();
 cabGuide.oncancel=e=>{e.preventDefault();cabGuide.close()};
 function full(){
  if(document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  else document.documentElement.requestFullscreen?.().then(()=>ownsFull=true).catch(()=>{})
 }
 const curtain=document.createElement('canvas');curtain.id='cabCurtain';surface.append(curtain);
 function load(){
  if(frame){frame.title=titles[kind];return}
  boot=false;frame=document.createElement('iframe');frame.title=titles[kind];frame.allow='autoplay';frame.tabIndex=-1;
  frame.src=(mvc||window.streamCabinets)?'/kp/versus':slug?'/kp/play?mslug2':pac?'/kp/play?pacman':'/kp/play';surface.prepend(frame);
  if(mvc||window.streamCabinets)return;
  bootTimer=setTimeout(()=>{if(frame&&!boot)say('Could not load '+titles[kind])},20000)
 }
 function unload(){
  root.classList.remove('starting');
  clearTimeout(bootTimer);clearInterval(autoTimer);clearInterval(turnTimer);boot=false;root.classList.remove('booting');frame?.remove();frame=null
 }
 function open(fullscreen=true,game=kind){
  select(game);
  if(location.pathname!=='/arcade')poster(game,true);
  if(!active){active=true;root.hidden=false;document.body.classList.add('dueling');host.enter()}
  if(fullscreen&&!document.fullscreenElement)full();
  menu.hidden=false;playing=false;seat=0;dressDeck();el('cabStart').hidden=el('cabCoin').hidden=true;
  el('cabLeave').textContent=location.pathname==='/arcade'?'← Arcade':'← Campus';el('cabName').textContent='KP ARCADE';say('');load();root.focus()
 }
 // SDL scancodes in order: left, right, up, down, LP, RP, LK, RK, coin, start.
 // Tekken 3 uses buttons 1, 2, 4, 5 on System 12. Button 3 is unused.
 const controls=[
  [80,79,82,81,224,226,225,29,34,30], // P1: Ctrl, Alt, Shift, Z
  [7,10,21,9,4,22,26,8,35,31]         // P2: A, S, W, E
 ];
 function press(player,key,down){
  if(pac){
   // Upright Pac-Man uses one stick. Only the currently active seat can drive it.
   if(key<4&&player!==turn||key>=4&&key<8)return;
   player=key===9&&m?1:0
  }
  if(slug&&key===7)return;
  if(slug&&key===8)player=0;
  const code=slug&&key===6?(player?20:44):controls[player][key];
  frame?.contentWindow?.cabKey?.(code,down)
 }
 function setTurn(next){
  if(next!==turn){
   if(!seat)for(let k=0;k<4;k++)press(turn,k,false);
   turn=next;
   if(!seat)send({turn})
  }
  el('cabName').textContent='P'+(seat+1)+' · '+(seat===turn?'Your turn':'P'+(turn+1)+' playing')
 }
 function headings(){
  const probe=document.createElement('canvas');probe.width=224;probe.height=18;
  const c=probe.getContext('2d',{willReadFrequently:true}),current=frame;
  function heading(){
   let data=current.contentWindow?.cabStrip?.();
   if(!data){
    const src=current.contentDocument.getElementById('canvas');
    c.drawImage(src,0,0,src.width,src.height/16,0,0,224,18);
    data=c.getImageData(0,0,224,18).data
   }
   function white(x,end){
    let count=0;
    for(let y=0;y<7;y++)for(let j=x;j<end;j++){
     const i=(y*224+j)*4;
     if(data[i]>125&&data[i+1]>125&&data[i+2]>125)count++
    }
    return count
   }
   return [white(24,58),white(176,201),white(72,153),white(0,20)+white(58,71)+white(154,175)+white(204,224)]
  }
  return {heading,current}
 }
 function watchTurn(){
  const {heading}=headings();
  setTurn(0);clearInterval(turnTimer);
  // In the original game only the active player's 1UP/2UP heading flashes.
  turnTimer=setInterval(()=>{
   const [l,r,s]=heading();
   if(s>50&&l<4&&r>15)setTurn(0);
   if(s>50&&r<4&&l>15)setTurn(1)
  },115)
 }
 function startPac(){
  const {heading,current}=headings();
  clearInterval(autoTimer);
  autoTimer=setInterval(()=>{
   const [left,right,score,edge]=heading();
   // The self-test draws random tiles and a grid. Wait for the actual
   // HIGH SCORE header with blank gutters before inserting credits.
   if(left<20||right<20||score<110||edge>2)return;
   clearInterval(autoTimer);
   const tap=(key,delay)=>setTimeout(()=>{
    if(!playing||frame!==current)return;
    press(0,key,true);setTimeout(()=>{if(frame===current)press(0,key,false)},140)
   },delay);
   tap(8,200);if(m)tap(8,600);tap(9,m?1100:620);say('');
   if(m)watchTurn()
  },180)
 }
 const send=signal=>{if(m)host.send('cabinet',{mid:m.id,signal})};
 function input(key,down,source){
  if(!playing)return;
  // Multiple devices or aliases can hold the same button at once.
  if(down){
   if(held.has(source))return;
   const already=[...held.values()].includes(key);
   held.set(source,key);syncDeckVisuals();if(already)return
  }else{
   if(!held.delete(source))return;
   syncDeckVisuals();
   if([...held.values()].includes(key))return
  }
  const emit=(k,d)=>(mvc||window.streamCabinets)?frame?.contentWindow?.pad?.(k,d):seat?(keyChannel?.readyState==='open'?keyChannel.send(k+(d?'+':'-')):send({key:k,down:d})):press(0,k,d);
  if((mvc||slug)&&key<4){
   // Last direction wins on each axis. Resume the other if still held.
   const axis=key>>1,old=axes[axis];
   const next=[...held.values()].reverse().find(k=>(k>>1)===axis);
   if(old===next)return;
   if(old!==undefined)emit(old,false);
   if(next!==undefined)emit(next,true);
   axes[axis]=next
  }else emit(key,down)
 }
 // fingers: one stick with eight ways and the buttons this game has
 const DECK={duel:[[4,'Left punch','punch','a1'],[5,'Right punch','punch','a2'],[6,'Left kick','kick','a0'],[7,'Right kick','kick','big']],mslug2:[[4,'Fire','ball','big'],[5,'Jump','jump','a2'],[6,'Grenade','lob','a0']],
  mvsc2:[[4,'Punch','punch','a1'],[5,'Strong punch','punch','b1'],[6,'Kick','kick','a0'],[7,'Strong kick','kick','big'],[10,'Assist 1','use','a2'],[11,'Assist 2','use','b2']],pacman:[]};
 let deck=null,deckKind='';
 function dressDeck(){
  if(!active||!playing||!NitaPad.device.touch){deck?.hide();return}
  if(deckKind!==kind){
   deck?.dispose();deckKind=kind;const way=(k,on)=>input(k,on,'way'+k);
   deck=NitaPad.create({stick:{mode:pac?4:8,run:false,move:s=>{way(0,s.x<-.3);way(1,s.x>.3);way(2,s.y>.3);way(3,s.y<-.3)}},
    actions:DECK[kind].map(([k,label,icon,at])=>({id:'b'+k,icon,label:label.replace(/^(Left|Right|Strong) (.)/,(_,a,b)=>a[0]+' '+b),at,big:at==='big',down:()=>input(k,true,'pad'+k),up:()=>input(k,false,'pad'+k)}))})
  }
  deck.el.style.zIndex=9999;deck.show()
 }
 NitaPad.onchange(dressDeck);
 function release(){for(const [source,key] of [...held].reverse())input(key,false,source);syncDeckVisuals()}
 function pulse(key){const source=Symbol();input(key,true,source);setTimeout(()=>input(key,false,source),160)}
 async function readyStart(){
  if(!boot||!playing||seat)return;
  const game=frame;
  if(m){
   // Nobody's game runs before both players can see and steer it.
   say('Waiting for Player 2…');await Promise.race([guest?.ready,new Promise(r=>setTimeout(r,15000))]);
   if(frame!==game||!playing)return
  }
  if(await game.contentWindow?.cabBegin?.(m?'duo':'solo')){
   if(frame!==game||!playing)return;
   root.classList.remove('booting');say('');if(pac&&m)watchTurn();
   return
  }
  if(frame!==game||!playing)return;
  if(pac){root.classList.remove('booting');return startPac();}
  const probe=document.createElement('canvas');probe.width=48;probe.height=36;
  const c=probe.getContext('2d',{willReadFrequently:true});
  clearInterval(autoTimer);
  autoTimer=setInterval(()=>{
   if(!playing||!frame)return;
   const canvas=frame.contentDocument.getElementById('canvas');
   c.drawImage(canvas,0,0,48,36);
   const pixels=c.getImageData(0,0,48,36).data;
   // Ignore the test bars and monochrome hardware checks.
   const colors=new Set();let color=0;
   for(let i=0;i<pixels.length;i+=4){
    if(Math.abs(pixels[i]-pixels[i+1])>16){
     color++;colors.add((pixels[i]<<16)|(pixels[i+1]<<8)|pixels[i+2])
    }
   }
   if(slug){
    // Wait for the CREDIT counter. The hardware test also shows colored bars.
    c.drawImage(canvas,canvas.width*.67,canvas.height*.965,canvas.width*.15,canvas.height*.035,0,0,48,10);
    const strip=c.getImageData(0,0,48,10).data;
    let white=0;
    for(let j=0;j<strip.length;j+=4)if(Math.min(strip[j],strip[j+1],strip[j+2])>170)white++;
    if(white<24||white>300||colors.size<12)return
   }else if(color<45||colors.size<32)return;
   clearInterval(autoTimer);root.classList.remove('booting');say('');
   const current=frame;
   const tap=(who,key,ms)=>setTimeout(()=>{
    if(frame!==current||!playing)return;
    press(who,key,true);setTimeout(()=>{if(frame===current)press(who,key,false)},220)
   },ms);
   tap(0,8,300);tap(0,9,1150);
   if(m){tap(slug?0:1,8,700);tap(1,9,2000)}
  },350)
 }
 window.addEventListener('message',e=>{
  if(e.origin!==location.origin||!frame||e.source!==frame.contentWindow )return;
  if(kind==='duel'&&e.data?.tek!==undefined){
   if(e.data.tek===(window.streamCabinets?seat:0))track(e.data.id);
   else if(faceChannel?.readyState==='open')faceChannel.send(String(e.data.id));
   return
  }
  if(mvc&&e.data?.fighters){if(cabGuide.open)showMoves();return}
  if(mvc||window.streamCabinets){if(e.data?.lost||e.data?.booted)root.classList.remove('starting');if(e.data?.lost)say(e.data.closed?'The arcade is closed right now · Everything else is open':'Session ended · Leave to retry');else if(e.data?.booted){boot=true;say('')}return}
  if(!e.data?.booted)return;
  boot=true;clearTimeout(bootTimer);readyStart();offer()
 });
 function start(match=null){
  cabGuide.close();
  if(!active||match&&match.k!==kind)open(false,match?.k||kind);
  if(kind==='duel')tekId=frame?.contentWindow?.fighters?.[0]??-1;
  m=match;seat=m?m.ids.indexOf(host.id()):0;playing=true;menu.hidden=true;dressDeck();
  el('cabLeave').textContent='← Leave';el('cabName').textContent=titles[kind].toUpperCase()+'  /  '+(m?'P'+(seat+1):'SOLO');
  el('cabCoin').hidden=el('cabStart').hidden=false;root.focus();
  if(mvc||window.streamCabinets){
   if(window.streamCabinets){
    root.classList.add('starting');
    const src=mvc?mvcScreen:slug?slugScreen:pac?pacScreen:art;
    curtain.width=640;curtain.height=480;curtain.getContext('2d').drawImage(src,0,0,640,480)
   }
   if(m)host.send('ready',{mid:m.id});
   say('Starting arcade…');
   const current=frame;
   const run=()=>{if(frame===current&&playing)current.contentWindow?.begin?.(host.id(),m?.id,kind,seat)};
   current.onload=run;if(current.contentWindow.begin)run();
   return
  }
  if(seat){unload();video.hidden=false;say('Connecting to Player 1…')}
  else {load();root.classList.add('booting');frame.contentWindow.cabSound?.();say('Starting arcade…');if(m){guest={};guest.ready=new Promise(r=>guest.here=r)}readyStart()}
  if(m){
   if(pac)setTurn(0);
   host.send('ready',{mid:m.id});
   pc=new RTCPeerConnection({iceServers:[]});
   if(seat)pc.ondatachannel=e=>{
    if(e.channel.label==='keys'){keyChannel=e.channel;return}
    faceChannel=e.channel;faceChannel.onmessage=msg=>track(Number(msg.data))
   };
   else{
    // Direct and in order: no round trip through the campus server for every key.
    const line=keyChannel=pc.createDataChannel('keys',{priority:'high'});
    line.onopen=()=>guest?.here();
    line.onmessage=msg=>{const k=/^(\d)([+-])$/.exec(msg.data);if(k&&keyChannel===line)press(1,Number(k[1]),k[2]==='+')};
   }
   if(kind==='duel'){
    if(!seat){
     faceChannel=pc.createDataChannel('selection');
     faceChannel.onopen=()=>{const id=frame?.contentWindow?.fighters?.[1];if(id>=0)faceChannel.send(String(id))}
    }
   }
   pc.ontrack=e=>{
    // Show each picture the moment it arrives. Sound plays on its own, so neither waits for the other.
    try{e.receiver.jitterBufferTarget=e.track.kind==='video'?0:20}catch{}
    if('playoutDelayHint' in e.receiver)e.receiver.playoutDelayHint=e.track.kind==='video'?0:.02;
    const only=new MediaStream([e.track]);
    if(e.track.kind==='audio'){voice=new Audio();voice.srcObject=only;voice.play().catch(()=>{});return}
    video.srcObject=only;video.play().catch(()=>{video.muted=true;video.play()});say('')
   };
   pc.onconnectionstatechange=()=>{if(pc?.connectionState==='failed')say('Player connection lost')};
   if(seat)send({online:true})
  }
 }
 async function describe(conn,description){
  await conn.setLocalDescription(description);
  if(conn.iceGatheringState!=='complete')await new Promise(resolve=>{
   const done=()=>{if(conn.iceGatheringState==='complete')resolve()};
   conn.addEventListener('icegatheringstatechange',done);done();setTimeout(resolve,2000)
  });
  if(conn===pc)send(conn.localDescription.toJSON())
 }
 async function offer(){
  if(!pc||seat||!peerReady||!boot||offered)return;
  offered=true;
  try{stream=frame.contentWindow.cabStream();for(const track of stream.getTracks()){
    track.contentHint=track.kind==='video'?'motion':'music';
    const sender=pc.addTrack(track,new MediaStream([track]));
    if(track.kind!=='video')continue;
    const p=sender.getParameters();p.degradationPreference='maintain-framerate';
    if(p.encodings?.length)Object.assign(p.encodings[0],{maxBitrate:12e6,maxFramerate:60,priority:'high',networkPriority:'high'});
    await sender.setParameters(p).catch(()=>{})
   }
   await describe(pc,await pc.createOffer())
  }catch(e){console.error(e);say('Video connection failed')}
 }
 async function net(d){
  if(!pc||m?.id!==d.mid||!d.signal)return;
  const s=d.signal,conn=pc;
  if(pac&&seat&&'turn' in s){setTurn(s.turn);return}
  if(s.online){peerReady=true;return offer()}
  if('key' in s){if(keyChannel?.readyState!=='open')press(1,s.key,s.down);return}
  // Start at full quality instead of ramping up from a blurry picture, and keep game music in stereo.
  if(s.sdp&&!seat)s.sdp=s.sdp.replace(/^(a=fmtp:\d+ )(.*)$/gm,(line,head,rest)=>/minptime|useinbandfec/.test(rest)?line+';stereo=1;maxaveragebitrate=192000':/apt=/.test(rest)?line:line+';x-google-start-bitrate=6000')
   .replace(/^a=rtpmap:(\d+) VP8\/90000$/gm,(line,id)=>line+'\r\na=fmtp:'+id+' x-google-start-bitrate=6000');
  if(s.sdp&&seat)s.sdp=s.sdp.replace(/^(a=fmtp:\d+ .*useinbandfec.*)$/gm,'$1;stereo=1');
  try{await conn.setRemoteDescription(s);if(seat)await describe(conn,await conn.createAnswer())}
  catch(e){console.error(e);say('Video connection failed')}
 }
 function stop(){
  tekId=-1;faceChannel?.close();keyChannel?.close();faceChannel=keyChannel=guest=null;voice?.pause();voice=null;
  delete el("cabMoves").dataset.current;el("cabMoves").replaceChildren();
  cabGuide.close();
  release();playing=false;dressDeck();pc?.close();pc=null;
  stream?.getTracks().forEach(t=>t.stop());stream=null;video.srcObject=null;video.hidden=true;
  peerReady=offered=false;m=null;unload()
 }
 function end(reason){if(m){stop();open(false);say(reason)}}
 function leave(){
  if(m)host.send('leave',{mid:m.id});
  const back=playing;stop();
  if(back){open(false);return}
  active=false;root.hidden=true;document.body.classList.remove('dueling');
  if(ownsFull&&document.fullscreenElement)document.exitFullscreen().catch(()=>{});
  ownsFull=false;host.exit()
 }
 const keys={KeyA:0,ArrowLeft:0,KeyD:1,ArrowRight:1,KeyW:2,ArrowUp:2,KeyS:3,ArrowDown:3,KeyJ:4,KeyK:5,KeyU:6,KeyI:7,KeyL:10,KeyO:11,Digit5:8,Enter:9,Digit1:9};
 for(const evt of ['keydown','keyup'])window.addEventListener(evt,e=>{
  if(!active||host.modal())return;
  if(e.code==='KeyH'){
   e.preventDefault();e.stopImmediatePropagation();if(evt==='keydown'&&!e.repeat)controlsGuide();return
  }
  if(cabGuide.open){
   e.stopImmediatePropagation();
   if(e.code==='Escape'){e.preventDefault();if(evt==='keydown')cabGuide.close()}
   return
  }
  if(e.code==='Escape'){e.stopImmediatePropagation();if(evt==='keydown'&&!e.repeat)leave();return}
  if(slug&&playing&&e.code==='Space'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)input(5,evt==='keydown',e.code);return}
  if(!playing||!(e.code in keys)||(!mvc&&keys[e.code]>=10)){e.stopImmediatePropagation();return}
  e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)input(keys[e.code],evt==='keydown',e.code)
 },true);
 window.addEventListener('blur',release);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)release()});
 el('cabCoin').onclick=()=>pulse(8);el('cabStart').onclick=()=>pulse(9);
 el('cabLeave').onclick=leave;el('cabSize').onclick=full;
 el('cabSolo').onclick=()=>start();el('cabMulti').onclick=()=>host.multi(kind);
 return {prepare:()=>{if(window.streamCabinets&&!playing)load()},onPoster:fn=>root.addEventListener('poster',e=>fn(e.detail)),open,start,net,end,mvcScreen,slugScreen,pacScreen,screen:art,animateScreens,get _screensDirty(){return screensDirty},set _screensDirty(v){screensDirty=v},get active(){return active},get mid(){return m?.id},get playing(){return playing}}
}
