// "Play with your body" for steering games: lean to steer, crouch, and jump. Used by Rainline Downhill and Tater Tide.
// The camera picture is read on the player's device to follow the face. It is never recorded, saved or sent.
import{makeTracker}from'./spud-slopes-track.js';
const CSS=`#lcUp{position:fixed;inset:0;z-index:20;display:flex;flex-direction:column;align-items:center;text-align:center;gap:10px;overflow-y:auto;touch-action:pan-y;background:var(--lc-bg);color:#fff;padding:calc(env(safe-area-inset-top,0px) + 14px) 18px calc(env(safe-area-inset-bottom,0px) + 16px);font:600 18px/1.3 var(--lc-f)}#lcUp>*{flex-shrink:0;width:min(420px,100%)}
#lcUp svg{fill:none;stroke:#fff;stroke-width:4;stroke-linecap:round;stroke-linejoin:round;max-height:25vh}#lcUp svg .y{stroke:var(--lc-a)}#lcUp svg .p{stroke-width:6}#lcUp svg text{fill:var(--lc-a);stroke:none;font:900 20px var(--lc-f);text-anchor:middle}
#lcUp h2{font:italic 900 42px/1 var(--lc-f);margin:0}#lcUp ol{text-align:left;margin:4px 0;padding-left:24px;font-size:19px;line-height:1.28}#lcUp li{margin-bottom:7px}#lcUp b{color:var(--lc-a)}#lcN{min-height:24px;margin:0}
.lcGo,.lcNo{appearance:none;border:0;border-radius:14px;min-height:50px;cursor:pointer;font:italic 900 27px/1 var(--lc-f);background:var(--lc-a);color:var(--lc-i);padding:13px}.lcGo{margin-top:auto}.lcNo{background:#ffffff24;color:#fff;font:700 18px/1 var(--lc-f)}
#lcT{font:italic 900 clamp(40px,14.5vw,66px)/.95 var(--lc-f);margin:auto 0 0}#lcS{font-size:clamp(21px,6.2vw,28px);line-height:1.12;min-height:2.24em;margin:0}#lcS.n{font-size:clamp(34px,11vw,48px);font-weight:900;color:var(--lc-a)}
#lcM{position:relative;height:14px;border-radius:7px;background:#ffffff2e;margin:4px 0 8px}#lcM:before{content:"";position:absolute;left:50%;top:-4px;width:3px;height:22px;margin-left:-1px;background:#fff9}#lcM i{position:absolute;inset:0}#lcM i:after{content:"";position:absolute;left:50%;top:-6px;width:26px;height:26px;margin-left:-13px;border-radius:50%;background:var(--lc-a)}
#lcC{position:fixed;overflow:hidden;background:#000;border:2px solid #fff;aspect-ratio:3/4}#lcC.wide{z-index:21;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 12px);height:42vh;border-radius:18px}#lcC.small{z-index:4;left:14px;bottom:calc(env(safe-area-inset-bottom,0px) + 16px);height:min(20vh,150px);border-radius:12px;pointer-events:none}#lcC.away{border-color:#ff4a2b}
#lcC video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transform:scaleX(-1)}#lcC i{position:absolute;aspect-ratio:1;transform:translate(-50%,-50%);border:3px solid #4dff9a;border-radius:50%}
#lcL{position:fixed;z-index:4;left:16px;right:16px;bottom:calc(env(safe-area-inset-bottom,0px) + 22px);padding-left:min(15vh,112px);text-align:center;font:italic 900 24px/1.1 var(--lc-f);color:#fff;text-shadow:0 1px 6px #000c,0 0 2px #000;pointer-events:none}
@media(max-height:640px){#lcC.wide{height:36vh}#lcUp h2{font-size:34px}#lcUp ol{font-size:17px}}@media(orientation:landscape){#lcC.wide{left:26%;height:70vh}#lcUp.live{padding-left:52vw}}`;
const ART='<svg viewBox="0 0 320 150" role="img" aria-label="Phone at chest height with a player about 3 feet away, leaning to the side"><path d="M20 140h284" opacity=".5"/><path d="M34 140V80h52v60M28 80h64" opacity=".5"/><rect class="y" x="58" y="38" width="12" height="42" rx="3"/><g class="p"><circle cx="262" cy="30" r="14"/><path d="M256 44 240 92M253 54l-28 14M253 54l22 20M240 92l-14 46M240 92l16 46"/></g><path class="y" d="M96 128h112M104 122l-8 6 8 6M200 122l8 6-8 6"/><text x="152" y="118">3 feet</text></svg>';
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
// Remembers a crouch until the player clearly stands up, so it never flickers on and off.
// A real jump, not just standing up out of a crouch: the head has to go above standing height.
export function makeHop(){let arm=0;return(r,dt)=>{arm=r.jump?.4:Math.max(0,arm-dt);if(arm&&r.y<-.3){arm=0;return true}return false}}
export function makeLatch(on=.36,off=.16){let v=false;return x=>v=v?x>off:x>on}
/* G: {colors:{bg,accent,ink}, font, crouch:'what a crouch does', jump:'what a jump does', tips:[..],
   cue, start(), menu(), pause(v), get state() 'menu'|'play'|'end'|'pause', input({steer,low,jump}), ding(hi)} */
export function makeLean(G){
 const mk=(t,p,o={})=>{const e=Object.assign(document.createElement(t),o);p?.append(e);return e};mk('style',document.head,{textContent:CSS});
 const R=document.documentElement.style;R.setProperty('--lc-bg',G.colors.bg);R.setProperty('--lc-a',G.colors.accent);R.setProperty('--lc-i',G.colors.ink);R.setProperty('--lc-f',G.font);
 let up=null,cam=null,dot,label=null,stream=null,tr=null,q=null,on=false,low=makeLatch(),hop=makeHop(),was='play',endT=0,awayT=0,backT=0,mine=false,tipT=0,tip=0;
 function drop(){stream?.getTracks().forEach(t=>t.stop());stream=null;tr?.stop();tr=null;for(const e of[cam,label,up])e?.remove();cam=label=up=q=null;on=mine=false;document.documentElement.classList.remove('leanOn');G.input(null)}
 const leave=()=>{drop();G.menu()};
 function open(){drop();up=mk('div',document.body,{id:'lcUp'});up.innerHTML=ART+'<h2>Set up your spot</h2><ol><li>Stand your phone up at <b>chest height</b>, screen facing you.</li><li>Stand <b>about 3 feet back</b>, one big step. It should see your head and chest.</li><li>Face the light, with <b>no bright window behind you</b>.</li></ol>';
  const go=mk('button',up,{className:'lcGo',textContent:'Turn on camera',type:'button'}),n=mk('p',up,{id:'lcN'});n.setAttribute('role','status');mk('button',up,{className:'lcNo',textContent:'Use touch instead',type:'button'}).onclick=leave;
  go.onclick=async()=>{G.ding(0);n.textContent='Asking for your camera\u2026';const me=up;let s;
   try{if(!navigator.mediaDevices?.getUserMedia)throw{name:'NotAllowedError'};s=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'user',width:{ideal:640},height:{ideal:480},frameRate:{ideal:30}}})}
   catch(e){n.textContent=e?.name==='NotFoundError'?'No camera found on this device.':"The camera isn't available here. Open this page in Safari or Chrome and tap Allow.";return}
   if(up!==me){s.getTracks().forEach(t=>t.stop());return}stream=s;cam=mk('div',document.body,{id:'lcC',className:'wide'});const v=mk('video',cam,{muted:true,playsInline:true,autoplay:true});v.setAttribute('playsinline','');v.srcObject=s;dot=mk('i',cam,{hidden:true});await v.play().catch(()=>{});if(up!==me)return;
   try{tr=makeTracker(v)}catch{s.getTracks().forEach(t=>t.stop());cam.remove();cam=null;n.textContent="Body control isn't supported on this browser. Touch works great.";return}
   tr.forget();up.className='live';up.replaceChildren();mk('p',up,{id:'lcT'}).setAttribute('role','status');mk('p',up,{id:'lcS'});mk('div',up,{id:'lcM'}).append(document.createElement('i'));mk('button',up,{className:'lcNo',textContent:'Use touch instead',type:'button'}).onclick=leave;q={s:'find',t:0,h:0,far:[0,0],say:'',nx:'',nt:0}}}
 function tell(a,b='',now){const m=a+'|'+b;if(m===q.say)return;if(m!==q.nx){q.nx=m;q.nt=performance.now()}if(!now&&q.say&&performance.now()-q.nt<300)return;q.say=m;up.querySelector('#lcT').textContent=a;const S=up.querySelector('#lcS');S.textContent=b;S.className=b.startsWith('Starting')?'n':''}
 const to=s=>{q.s=s;q.t=q.h=0;G.ding(1)};
 const fix=r=>r.fs>.185?['Step back','About 3 feet is best.']:r.fs<.06?['Come closer','About 3 feet is best.']:r.fx<.32?['Move to your right','Get in the middle of the picture.']:r.fx>.68?['Move to your left','Get in the middle of the picture.']:r.fy<.15?['Tilt the phone back','Leave room above your head for jumps.']:r.fy>.56?['Tilt the phone down','Your head should be in the top half.']:null;
 // the walk-through doubles as practice, and learns how far this player leans
 function coach(r,dt,jump){const L=tr.rider;q.t+=dt;const nag=q.t>5;
  if(q.s==='find'){if(!r.face){q.h=0;return tell('Stand about 3 feet back',q.t>7?"I can't find your face yet. If a bright window is behind you, turn so it is in front of you.":'Face the phone.')}const x=r.ok&&fix(r);if(x){q.h=0;return tell(...x)}if(!r.ok)return;q.h+=dt;tell('Perfect spot','Stand up straight and hold still.');if(q.h>1.2){L.full=1.25;L.center(r.face);to('left')}return}
  up.querySelector('#lcM i').style.transform=`translateX(${r.steer*46}%)`;if(r.lost>2&&q.s!=='jump'){q.s='find';q.t=q.h=0;return}
  if(q.s==='left'||q.s==='right'){const d=q.s==='left'?-1:1,k=d<0?0:1;q.far[k]=Math.max(q.far[k],L.lean*d);if(q.far[k]>.75){q.h+=dt;if(q.h>.4)to(d<0?'right':'low');return}return tell(d<0?'\u2190 Lean left':'Lean right \u2192',nag?'A little more. Bend at your waist and move your head sideways.':'Bend sideways to steer.',q.t<.1)}
  if(q.s==='low'){tell('Crouch down',G.crouch,q.t<.1);q.h=r.crouch>.36?q.h+dt:0;if(q.h>.3||q.t>10)to('jump');return}
  if(q.s==='jump'){tell('Now jump!',G.jump,q.t<.1);if((jump&&q.t>.6)||q.t>10)to('ready');return}
  if(q.s==='ready'){const still=(Math.abs(L.lean)<.45&&r.ok)||(q.t>9&&r.ok);q.h=still?q.h+dt:0;const n=3-Math.floor(q.h);tell('Stand up straight',still&&n>0?'Starting in '+n:'Come back to the middle.');if(still&&n!==q.k&&n>0){q.k=n;G.ding(0)}
   if(q.h>=3){L.full=Math.min(q.far[0],q.far[1])*.72;L.center(r.face);up.remove();up=q=null;on=true;cam.className='small';label=mk('div',document.body,{id:'lcL'});was='play';tip=0;tipT=5;document.documentElement.classList.add('leanOn');G.ding(1);G.start()}}}
 function frame(){if(!tr)return;if(tr.failed)return leave();const r=tr.update();if(!r)return;const dt=r.dt||.033,jump=hop(r,dt);
  dot.hidden=!r.face;if(r.face){dot.style.left=r.fx*100+'%';dot.style.top=r.fy*100+'%';dot.style.width=r.fs*190+'%';dot.style.borderColor=r.ok?'#4dff9a':'#fff8'}
  if(q)return coach(r,dt,jump);if(!on)return;const st=G.state,old=was;was=st;if(st==='menu')return drop();
  // a button was tapped, so the player is right at the phone: wait until they are back in place
  if(st==='play'&&old!=='play'&&r.fs>.185){G.pause(true);was=G.state;mine=was==='pause';backT=0;return}
  awayT=r.lost>.5?awayT+dt:0;cam.classList.toggle('away',awayT>.4);const say=t=>{if(label.textContent!==t)label.textContent=t};
  // out of the picture: pause, and carry on by itself when the player is back
  if(st==='play'&&awayT>2.4){G.pause(true);mine=true;backT=0}if(st==='pause'){if(!mine)return say('');say('Step back into the picture');backT=r.ok&&r.fs<.185?backT+dt:0;if(backT>1){mine=false;was='play';tr.rider.center(r.face);G.pause(false)}return}mine=false;
  if(st==='end'){G.input(null);endT+=dt;say(endT>1.6?'Jump to go again':'');if(endT>1.6&&jump){endT=0;tipT=0;was='play';G.start()}return}endT=0;
  G.input({steer:r.steer,low:low(r.crouch),jump,dt});
  tipT-=dt;if(tipT<=0&&tip<G.tips.length){tip++;tipT=4.5}say(awayT>.6?'Step back into the picture':G.cue||G.tips[tip]||'')}
 return{open,frame,stop:drop,get on(){return on}}}
