// Share button for every game: opens the phone's share sheet with the game's public link.
(()=>{
 const SITE='https://earnlyarcade.com/';
 // Where the button goes. `bar` is a small pill in the top bar; `menu` sits in the start menu.
 const PLACE={
  'taprush':['bar tight','.rush-balance','before'],
  'neon-slice':['bar','.slice-shell header a','after'],
  'bubble-pop':['bar','header .leave','after'],
  'crystal-command':['bar tight','#sound','before'],
  'spuddy-turf':['bar tight','#sound','before'],
  'spuds-arcade-empire':['bar','#sound','before'],
  'kaijolotl':['bar','#kx .out','after'],
  'golden-acres':['menu','#how','after-row'],
  'bolt-brawl':['menu','#bdA','after-row'],
  'tater-tide':['menu','#bdA','after-row'],
  'neon-getaway':['menu','#bdA','after-row'],
  'rainline':['menu','#bdA','after-row'],
  'spud-launch':['menu','#boardBtn','after-row'],
  'spud-slopes':['menu','#boardBtn','after-row'],
  'skytown':['menu','#classic-race','after'],
  'street-racing':['menu','a.exit','after'],
  'spuddy-evolution':['menu','#start','after'],
  'metal-mayhem':['menu','#start','after'],
  'spuddy-defense':['menu','.mini','after'],
  'big-fish-energy':['menu','.r2','after']
 };
 const MINI={mergeRush:'Merge Rush',perfectDrop:'Perfect Drop',spiralDrop:'Spiral Drop',shapeFit:'Shape Fit 3D',bounceRun:'Bounce Run',trafficEscape:'Traffic Escape'};
 const page=(location.pathname.split('/').pop()||'').replace(/\.html$/,'');
 const mini=page==='mini'?new URLSearchParams(location.search).get('game'):null;
 const name=MINI[mini]||document.querySelector('meta[property="og:title"]')?.content||document.title.split(/ [·|–-] /)[0];
 const url=SITE+page+'.html'+(MINI[mini]?'?game='+mini:'');
 let button,busy=false,timer;
 function say(text){
  let tip=document.getElementById('earnlyShareTip');
  if(!tip){tip=document.createElement('div');tip.id='earnlyShareTip';tip.setAttribute('role','status');document.body.append(tip);}
  tip.textContent=text;tip.classList.add('on');clearTimeout(timer);timer=setTimeout(()=>tip.classList.remove('on'),3200);
 }
 async function share(){
  if(busy)return;busy=true;
  const data={title:name+' on EarnlyArcade',text:'Check out '+name+' on EarnlyArcade!',url};
  try{
   if(window.EarnlyRoomShare?.available())await window.EarnlyRoomShare.share(data);
   else if(navigator.share)await navigator.share(data);
   else throw new Error('no share sheet');
  }catch(e){
   if(e?.name!=='AbortError'&&!/cancel/i.test(e?.message||'')){
    try{await navigator.clipboard.writeText(data.text+' '+url);say('Link copied. Paste it in a text.');}
    catch{window.prompt('Copy this link to share:',url);}
   }
  }finally{busy=false;}
 }
 window.EarnlyGameShare={share,url,name};
 function build(kind){
  button=document.createElement('button');button.type='button';button.className='earnly-share '+kind;button.setAttribute('aria-label','Share '+name+' with a friend');
  button.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 15V3m0 0L8 7m4-4 4 4M7 11H5v10h14V11h-2"/></svg><span></span>';
  button.lastChild.textContent=kind.startsWith('bar')?'Share':'Share this game';
  // Many games start or steer on any touch or key, so keep this button's events to itself.
  for(const type of['pointerdown','pointerup','mousedown','mouseup','touchstart','touchend','keydown','keyup'])button.addEventListener(type,e=>e.stopPropagation(),{passive:true});
  button.addEventListener('click',e=>{e.stopPropagation();share();});
 }
 function place(){
  if(button?.isConnected)return;
  const [kind,selector,where]=PLACE[page]||['bar','.balance-chip','before'];
  const at=document.querySelector(selector);if(!at)return;
  if(!button)build(kind);
  if(where==='before')at.before(button);else(where==='after-row'?at.parentElement:at).after(button);
 }
 const style=document.createElement('style');
 style.textContent=`button.earnly-share{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:7px;flex:none;min-height:44px;padding:0 14px;border-radius:22px;border:1.5px solid color-mix(in srgb,currentColor 45%,transparent);color:inherit;font:700 15px/1 system-ui,-apple-system,sans-serif;letter-spacing:0;text-transform:none;white-space:nowrap;cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent;-webkit-user-select:none;user-select:none}
button.earnly-share span{all:unset}button.earnly-share svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}
button.earnly-share.bar{margin:0 8px 0 auto;padding:0 12px}
@media(max-width:560px){button.earnly-share.tight{width:44px;padding:0;margin:0 8px}button.earnly-share.tight span{display:none}}
.rush-top:has(.earnly-share){grid-template-columns:minmax(0,1fr) auto auto auto!important}
button.earnly-share.menu{display:flex;width:fit-content;margin:8px auto;font-size:16px;padding:0 20px}
button.earnly-share:active{opacity:.7}button.earnly-share:focus-visible{outline:3px solid #80d2ff;outline-offset:2px}
#earnlyShareTip{position:fixed;left:50%;bottom:calc(env(safe-area-inset-bottom) + 90px);transform:translateX(-50%);z-index:99999;padding:12px 18px;border-radius:14px;background:#0c1f3d;color:#fff;font:700 16px/1.3 system-ui,sans-serif;opacity:0;pointer-events:none;transition:opacity .2s}#earnlyShareTip.on{opacity:1}`;
 document.head.append(style);
 place();
 // Some games rebuild their menu, which would drop the button.
 setInterval(place,700);
})();
