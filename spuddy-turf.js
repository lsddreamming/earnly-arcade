(()=>{'use strict';const E=SpuddyTurfEngine,$=id=>document.getElementById(id),renderer=SpuddyTurfRenderer.create($('turf')),HOME_DIRECTION={RIGHT:0,DOWN:1,LEFT:2,UP:3},DIRECTION_NAMES=['right','down','left','up'];let mode='classic',state=E.create({mode}),phase='ready',last=0,raf=0,toastUntil=0,pointer=null,countdown=0,audio=null,sound=false,lastHud=0;
const safeGet=k=>{try{return localStorage.getItem(k);}catch{return null;}},safeSet=(k,v)=>{try{localStorage.setItem(k,String(v));}catch{}};
sound=safeGet('spuddyTurfSound')==='1';
SpuddyTurfRenderer.banner($('islandArt'));
function soundUI(){$('sound').textContent=sound?'♫ On':'♫ Off';$('sound').setAttribute('aria-pressed',String(sound));$('sound').setAttribute('aria-label',sound?'Mute sound':'Enable sound');}soundUI();
function tone(type){if(!sound)return;try{audio=audio||new(window.AudioContext||window.webkitAudioContext)();audio.resume().catch(()=>{});const notes=type==='claim'?[440,660,880]:type==='cut'?[160,100]:[330];notes.forEach((f,i)=>{const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+i*.07;o.type='sine';o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.055,t+.01);g.gain.exponentialRampToValueAtTime(.001,t+.17);o.connect(g).connect(audio.destination);o.start(t);o.stop(t+.18);});}catch{}}
$('sound').onclick=()=>{sound=!sound;safeSet('spuddyTurfSound',sound?1:0);soundUI();if(sound)tone('start');else audio?.suspend().catch(()=>{});};
function hud(){const risk=E.trailStatus(state),edge=phase==='running'&&risk.edge;
const homeDirection=phase==='running'&&risk.exposed&&risk.home?HOME_DIRECTION[risk.homeDirection]:undefined;
document.querySelectorAll('[data-dir]').forEach(button=>{const direction=Number(button.dataset.dir),homeward=direction===homeDirection;button.classList.toggle('homeward',homeward);button.setAttribute('aria-label','Go '+DIRECTION_NAMES[direction]+(homeward?' · toward blue territory':''));});
$('status').classList.toggle('danger',edge||phase==='running'&&risk.nearbyRival);
$('status').classList.toggle('warning',phase==='running'&&risk.exposed&&!risk.nearbyRival);
$('arena').classList.toggle('trail-danger',phase==='running'&&risk.nearbyRival);
$('arena').classList.toggle('trail-exposed',phase==='running'&&risk.exposed);document.querySelector('.solo-tag').textContent=mode==='practice'?'PRACTICE · NO RIVALS':'SOLO · BOT RIVALS';const land=E.area(state,1);$('land').innerHTML=land.toFixed(1)+'<small>%</small>';$('goal').value=land;const t=Math.ceil(state.limit-state.time);$('time').textContent=Math.floor(t/60)+':'+String(t%60).padStart(2,'0');$('status').textContent=phase==='paused'?'Paused':phase==='countdown'?'Get ready':phase==='running'?(edge?'EDGE · TURN':risk.nearbyRival?'RIVAL NEAR TRAIL':risk.exposed?'TRAIL EXPOSED':'SAFE AT HOME'):phase==='ended'?'MATCH COMPLETE':'Ready to roam';$('hint').textContent=phase==='running'?(edge?'Turn before the border':risk.nearbyRival?'Rival near your trail!':risk.exposed?'Return to blue to claim!':'Head out. Claim more.'):'Swipe or use the pad';
$('trailGuide').textContent=phase==='running'&&risk.exposed?
 (risk.nearbyRival?'Protect your trail · return home':risk.home?'Blue land '+risk.homeDistance+' tiles '+risk.homeDirection:'Find your blue patch'):
 'Leave blue land, then loop back to claim it.';
$('trailGuide').classList.toggle('urgent',phase==='running'&&(edge||risk.nearbyRival));
const ranking=E.rank(state),playerRank=ranking.findIndex(r=>r.id===1)+1,ordered=mode==='practice'?ranking:[ranking.find(r=>r.id===1),...ranking.filter(r=>r.id!==1)];
$('ranks').replaceChildren(...ordered.filter(Boolean).map(r=>{const player=r.id===1,ordinal=ranking.findIndex(item=>item.id===r.id)+1,area=r.area.toFixed(1),el=document.createElement('div');el.className='rank'+(player?' player':'')+(!r.alive?' dead':'');el.style.setProperty('--c',SpuddyTurfRenderer.COLORS[r.id]);const dot=document.createElement('i'),name=document.createElement('span'),value=document.createElement('b');name.textContent=player&&mode!=='practice'?'#'+playerRank+' '+r.name:r.name;value.textContent=area+'%';el.setAttribute('aria-label',mode==='practice'?'You, '+area+' percent':r.name+', rank '+ordinal+' of '+ranking.length+', '+area+' percent');el.append(dot,name,value);return el;}));}
function toast(text, kind=''){const message=$('toast');message.textContent=text;message.dataset.kind=kind;message.classList.add('show');toastUntil=performance.now()+(kind?2200:1500);}
function matchFeedback(events){
 const messages=[];
 let kind='';
 for(const event of events){
   renderer.event(event);
   if(event.type==='claim'&&event.id===1){
     messages.push('Patch claimed · +'+event.gain.toFixed(1)+'%');
     kind='claim';
   }else if(event.type==='cut'&&event.killer===1&&event.id!==1){
     messages.push('You cut '+state.actors[event.id-1].name);
     kind=kind||'cut';
   }
 }
 if(messages.length){
   toast(messages.join(' · '),kind);
   tone('claim');
 }
}
function stopInput(){pointer=null;document.querySelectorAll('[data-dir]').forEach(b=>b.classList.remove('held'));}
function finish(){if(phase==='ended')return;phase='ended';stopInput();$('toast').classList.remove('show');$('pause').disabled=true;$('pausePanel').hidden=true;const coverage=state.peak,key='spuddyTurfBest:'+mode,best=Number(safeGet(key)||0),record=coverage>best+.001;safeSet(key,Math.max(best,coverage));$('resultKicker').textContent=record?'NEW PERSONAL BEST':mode==='practice'?'PRACTICE COMPLETE':'MATCH COMPLETE';$('resultTitle').textContent=coverage>=35?'Island royalty.':state.reason.startsWith('Time! You')?'Top of the turf.':'Another patch awaits.';$('reason').textContent=state.reason;$('resultLand').textContent=coverage.toFixed(1)+'%';const practiceResult=mode==='practice';$('resultCuts').textContent=practiceResult?state.captures:state.cuts;$('resultStatLabel').textContent=practiceResult?'Loops closed':'Rival trails you cut';$('best').textContent=(mode==='practice'?'Practice':'Battle')+' best: '+Math.max(best,coverage).toFixed(1)+'% · '+state.captures+(state.captures===1?' loop closed':' loops closed');$('result').hidden=false;tone('cut');hud();}
function frame(now){const animate=phase==='running'||phase==='countdown';const elapsed=Math.max(0,(now-last)/1000);let dt=Math.min(.05,elapsed);last=now;if(phase==='countdown'){countdown-=elapsed;const n=Math.ceil(countdown);$('toast').dataset.kind='';$('toast').textContent=n>0?String(n):'GO!';$('toast').classList.add('show');if(countdown<=0){phase='running';dt=0;toast('Close a loop. Claim your patch.');}}
 if(phase==='running'){E.tick(state,dt);matchFeedback(state.events);if(state.ended)finish();}if(animate)renderer.draw(state,phase==='running'?dt:0);if(phase!=='countdown'&&now>toastUntil)$('toast').classList.remove('show');if(animate&&now-lastHud>100){hud();lastHud=now;}raf=requestAnimationFrame(frame);}
function start(){cancelAnimationFrame(raf);state=E.create({mode});renderer.reset(state);phase='countdown';window.EarnlyPlayHistory?.mark('spuddyTurf');countdown=2;stopInput();$('intro').hidden=true;$('result').hidden=true;$('pausePanel').hidden=true;$('pause').disabled=false;document.body.classList.add('playing');tone('start');hud();last=performance.now();raf=requestAnimationFrame(frame);}
function pause(){if(phase!=='running'&&phase!=='countdown')return;const was=phase;phase='paused';$('pausePanel').dataset.from=was;$('pausePanel').hidden=false;stopInput();audio?.suspend().catch(()=>{});hud();$('resume').focus({preventScroll:true});}
function resume(){if(phase!=='paused')return;phase=$('pausePanel').dataset.from||'running';$('pausePanel').hidden=true;stopInput();last=performance.now();if(sound)audio?.resume().catch(()=>{});$('pause').focus({preventScroll:true});}
$('start').onclick=start;$('replay').onclick=start;$('pause').onclick=pause;$('resume').onclick=resume;$('quit').onclick=()=>{state.reason='Match ended. Your best coverage is saved.';finish();};$('modes').onclick=()=>{phase='ready';$('result').hidden=true;$('intro').hidden=false;document.body.classList.remove('playing');state=E.create({mode});renderer.reset(state);renderer.draw(state);hud();$('start').focus({preventScroll:true});};
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;document.querySelectorAll('[data-mode]').forEach(el=>{const selected=el===b;el.classList.toggle('selected',selected);el.setAttribute('aria-pressed',String(selected));});state=E.create({mode});renderer.reset(state);renderer.draw(state);hud();});
function steer(d){if(phase==='running'){E.turn(state,d);document.querySelectorAll('[data-dir]').forEach(b=>b.classList.toggle('held',Number(b.dataset.dir)===d));}}
document.querySelectorAll('[data-dir]').forEach(b=>{b.addEventListener('pointerdown',e=>{e.preventDefault();steer(Number(b.dataset.dir));});b.addEventListener('click',()=>steer(Number(b.dataset.dir)));});
$('turf').addEventListener('pointerdown',e=>{if(phase!=='running'||e.isPrimary===false||e.button>0)return;e.preventDefault();pointer={id:e.pointerId,x:e.clientX,y:e.clientY};$('turf').setPointerCapture(e.pointerId);});
$('turf').addEventListener('pointermove',e=>{if(!pointer||pointer.id!==e.pointerId)return;const dx=e.clientX-pointer.x,dy=e.clientY-pointer.y;if(Math.hypot(dx,dy)<12)return;steer(Math.abs(dx)>Math.abs(dy)?dx>0?0:2:dy>0?1:3);pointer.x=e.clientX;pointer.y=e.clientY;});
for(const type of ['pointerup','pointercancel','lostpointercapture'])document.addEventListener(type,stopInput);
document.addEventListener('keydown',e=>{if(e.target.closest('input,textarea,select'))return;const map={ArrowRight:0,d:0,ArrowDown:1,s:1,ArrowLeft:2,a:2,ArrowUp:3,w:3};if(map[e.key]!==undefined&&phase==='running'){e.preventDefault();steer(map[e.key]);}if((e.code==='Space'||e.key==='Escape')&&!e.repeat&&(phase==='running'||phase==='paused'||phase==='countdown')){e.preventDefault();phase==='paused'?resume():pause();}});
document.addEventListener('keyup',stopInput);document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});window.addEventListener('blur',pause);window.addEventListener('pagehide',()=>{pause();cancelAnimationFrame(raf);audio?.suspend().catch(()=>{});});window.addEventListener('pageshow',e=>{if(e.persisted){last=performance.now();cancelAnimationFrame(raf);raf=requestAnimationFrame(frame);}});
new ResizeObserver(()=>renderer.draw(state)).observe($('arena'));renderer.reset(state);renderer.draw(state);hud();last=performance.now();raf=requestAnimationFrame(frame);
})();
