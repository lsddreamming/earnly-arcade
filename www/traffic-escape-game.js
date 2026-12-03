(function(){
 'use strict';
 const E=TrafficEscapeEngine;
 function goal(score){return [6,13,21,30,39,49,59].find(n=>n>score)||59;}
 function vehicle(c,prefix='road'){
  const w=c.len*52,v=c.len===3;
  const color=['#46abf5','#eca641','#a489ef','#53cfa5','#ef7893','#87d3e5'][c.id%6];
  const id=prefix+'-body-'+c.id;
  const turn=c.h?'':`translate(52 0) rotate(90)`;
  const flip=c.dir<0?`translate(${w} 52) rotate(180)`:'';
  const rear=v?10:14,front=w-(v?32:39);
  return `<svg viewBox="0 0 ${c.h?w:52} ${c.h?52:w}" aria-hidden="true">
   <defs><linearGradient id="${id}" x2="0" y2="100%">
    <stop stop-color="#fff" stop-opacity=".55"/><stop offset=".23" stop-color="#fff" stop-opacity=".12"/>
    <stop offset=".58" stop-color="#102338" stop-opacity=".03"/><stop offset="1" stop-color="#102338" stop-opacity=".62"/>
   </linearGradient></defs>
   <g transform="${turn}"><g transform="${flip}">
    <rect x="13" y="4" width="17" height="45" rx="4" fill="#07121c"/>
    <rect x="${w-31}" y="4" width="17" height="45" rx="4" fill="#07121c"/>
    <rect x="3" y="9" width="${w-6}" height="38" rx="${v?7:12}" fill="#101a28" stroke="${color}" stroke-opacity=".45"/>
    <rect x="3" y="6" width="${w-6}" height="37" rx="${v?7:12}" fill="${color}"/>
    <rect x="3" y="6" width="${w-6}" height="37" rx="${v?7:12}" fill="url(#${id})" stroke="#fff8"/>
    <path d="M${rear+2} 13H${front}l11 6v12l-11 6H${rear+2}l-4-5V18z" fill="#15364b" stroke="#acd5e477"/>
    <path d="M${rear+9} 16H${front-4}v18H${rear+9}z" fill="${color}"/>
    <path d="M${rear+12} 18H${front-6}M${front+2} 15l9 5" stroke="#ffffff7a" stroke-width="2" stroke-linecap="round"/>
    <path d="M${w-15} 11v27M9 12v25" stroke="#0c243256" stroke-width="1.5"/>
    <path d="M8 13v6m0 11v6" stroke="#ff7081" stroke-width="3" stroke-linecap="round"/>
    <path d="M${w-7} 13v6m0 11v6" stroke="#fff3c3" stroke-width="4" stroke-linecap="round"/>
    <circle cx="${w/2}" cy="25" r="15" fill="#092639" fill-opacity=".87" stroke="#effaff66"/>
    <path d="M${w/2-8} 25h16m-6-6 6 6-6 6" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
   </g></g></svg>`;
 }
 function idle(){return '<div class="traffic-idle"><div class="traffic-idle-city" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div><div class="traffic-idle-road" aria-hidden="true">'+vehicle({id:0,h:true,len:2,dir:1},'preview')+vehicle({id:1,h:true,len:3,dir:-1},'preview')+'</div><div class="traffic-idle-copy"><span>CITY ESCAPE</span><strong>Untangle the rush.</strong><p>Read the arrows. Find the exit.<br>Seven districts. Three chances.</p><small>Tap a car when its entire path is clear</small></div></div>';}
 function create({surface,ui,finish,isPaused}){
  const game=E.create(),s=game.state,oldBest=Number(Arcade.best('trafficEscape')?.value)||0;
  const wrap=document.createElement('div');wrap.className='traffic-wrap';
  wrap.innerHTML='<div class="traffic-district"><span class="traffic-district-name"></span><span class="traffic-lives" aria-label="Lives remaining"></span></div><div class="traffic-route" aria-label="Seven city districts"></div><div class="traffic-clock-row"><strong class="traffic-clock-label"></strong><span class="traffic-remaining"></span></div><progress class="traffic-clock" aria-label="Road time remaining" max="1" value="1"></progress><div class="traffic-board-frame"><div class="traffic-road-edge traffic-north" aria-hidden="true">↑</div><div class="traffic-road-edge traffic-west" aria-hidden="true">←</div><div class="traffic-road-edge traffic-east" aria-hidden="true">→</div><div class="traffic-grid" role="group" aria-label="Traffic puzzle"></div><div class="traffic-road-edge traffic-south" aria-hidden="true">↓</div><div class="traffic-level-card" hidden><span>DISTRICT CLEAR</span><strong></strong><small></small></div></div><div class="traffic-level-line" role="status" aria-live="polite">Follow the arrows. Clear the whole path.</div><div class="traffic-goals"><span class="traffic-chain"></span><span class="traffic-best"></span></div>';
  surface.replaceChildren(wrap);
  const grid=wrap.querySelector('.traffic-grid'),name=wrap.querySelector('.traffic-district-name'),lives=wrap.querySelector('.traffic-lives'),route=wrap.querySelector('.traffic-route'),clock=wrap.querySelector('progress'),time=wrap.querySelector('.traffic-clock-label'),left=wrap.querySelector('.traffic-remaining'),line=wrap.querySelector('.traffic-level-line'),card=wrap.querySelector('.traffic-level-card'),chain=wrap.querySelector('.traffic-chain'),best=wrap.querySelector('.traffic-best');
  const dock=document.createElement('div');dock.className='traffic-session-controls';surface.after(dock);const parked=[];
  for(const id of ['earnlyPauseButton','earnlyQuitButton']){const button=document.getElementById(id);if(button){const marker=document.createComment('traffic control home');button.before(marker);parked.push({button,marker});dock.append(button);}}
  let alive=false,ended=false,raf=null,last=null,lastHud='',lastTime='',cueUntil=0,pbShown=false;
  function cue(text,seconds=1){line.textContent=text;cueUntil=s.time+seconds;}
  function renderBoard(){
   grid.replaceChildren();
   wrap.style.setProperty('--traffic-district-light',E.colors[s.level-1]);
   for(const c of s.cars){
    const b=document.createElement('button');b.className='traffic-car';b.type='button';b.dataset.car=String(c.id);
    const start=c.h?c.x:c.y;
    const exitDistance=(c.dir>0?E.SIZE-start:-start-c.len)/(c.len-.072)*100;
    b.style.cssText=`left:${c.x/6*100+.6}%;top:${c.y/6*100+.6}%;width:${(c.h?c.len:1)/6*100-1.2}%;height:${(c.h?1:c.len)/6*100-1.2}%;--exit-x:${c.h?exitDistance:0}%;--exit-y:${c.h?0:exitDistance}%;`;
    b.addEventListener('keydown',e=>{if(e.repeat&&(e.key==='Enter'||e.code==='Space'))e.preventDefault();});
    b.innerHTML=vehicle(c);b.setAttribute('aria-label','Car '+(c.id+1)+' pointing '+(c.h?(c.dir>0?'right':'left'):(c.dir>0?'down':'up')));
    // Keep geometry readable to assistive technology without advertising which
    // car is safe. Neither styling nor labels reveal the solver's answer.
    b.addEventListener('click',e=>{if(!alive||isPaused()||e.button>0)return;sync(performance.now());if(!alive)return;game.tap(c.id);events(game.takeEvents());update();});
    grid.append(b);
   }
  }
  function update(){
   const hud=[s.cleared,s.level,s.strikes,s.phase,s.streak].join(':');
   if(hud!==lastHud){lastHud=hud;ui(s.cleared,s.level);name.textContent=E.districts[s.level-1];surface.style.setProperty('--traffic-accent',E.colors[s.level-1]);lives.textContent='♥ '.repeat(3-s.strikes)+'♡ '.repeat(s.strikes);lives.setAttribute('aria-label',(3-s.strikes)+' lives remaining');route.innerHTML=E.districts.map((d,i)=>'<span class="'+(i<s.roads?'done':i===s.level-1?'current':'')+'" aria-label="'+d+(i<s.roads?' cleared':i===s.level-1?' current':' upcoming')+'">'+(i<s.roads?'✓':i+1)+'</span>').join('');left.textContent=s.cars.length+' CARS LEFT';chain.textContent='CLEAN CHAIN · '+s.streak;best.textContent=s.roads===E.districts.length?'CITY CLEARED':oldBest>s.cleared?'BEST · '+oldBest+' / GOAL · '+goal(s.cleared):'NEXT GOAL · '+goal(s.cleared);wrap.dataset.phase=s.phase;wrap.dataset.level=String(s.level);wrap.classList.toggle('traffic-rush',s.streak>=5);}
   if(s.phase!=='blocked')grid.querySelector('.traffic-car.path-blocker')?.classList.remove('path-blocker');
   const text=s.remaining.toFixed(1)+'s';if(text!==lastTime){lastTime=text;time.textContent=text;clock.value=s.remaining/E.LIMITS[s.level-1];wrap.classList.toggle('traffic-urgent',s.remaining<=4&&s.phase!=='transition');}
   if(s.time>=cueUntil&&s.phase==='play'){const text='Follow the arrows. Clear the whole path.';if(line.textContent!==text)line.textContent=text;}
  }
  function complete(){
   if(ended)return;ended=true;
   const medals=[];if(s.roads>=1)medals.push('First district');if(s.bestStreak>=15)medals.push('Clean chain 15');if(s.cleanRoads>=3)medals.push('Three clean roads');if(s.roads===7)medals.push('City master');
   finish(s.cleared,s.level,['🚦 Districts cleared: '+s.roads+'/7','✨ Clean roads: '+s.cleanRoads,'🔥 Best clean chain: '+s.bestStreak,'⚡ Fast roads: '+s.fastClears,'🏁 Best road: '+(s.bestRoadTime===null?'—':s.bestRoadTime.toFixed(1)+'s'),'💥 Blocked taps: '+s.strikes+'/3',...(medals.length?['🏅 Run medals: '+medals.join(' · ')]:[])],s.reason==='complete'?'Traffic Master':s.reason==='timeout'?'Traffic Escape — Time Up':'Traffic Escape',s.reason==='complete'?'CITY MASTER':s.reason==='timeout'?'TIME EXPIRED':'3 CRASHES — RUN OVER');
  }
  function events(list){
   for(const e of list){
    if(e.type==='road'){card.hidden=true;renderBoard();cue('DISTRICT '+s.level+' · '+E.districts[s.level-1],1.2);}
    if(e.type==='exit'){const b=grid.querySelector('[data-car="'+e.id+'"]');b?.classList.add('escaping');Arcade.feedback('score');}
    if(e.type==='blocked'){
     const b=grid.querySelector('[data-car="'+e.id+'"]');
     grid.querySelector('.traffic-car.path-blocker')?.classList.remove('path-blocker');
     grid.querySelector('[data-car="'+e.blockerId+'"]')?.classList.add('path-blocker');
     if(b){b.classList.remove('blocked');void b.offsetWidth;b.classList.add('blocked');}
     cue('CAR IN THE WAY · '+(3-s.strikes)+' chances left',1.1);
     Arcade.feedback('fail');
    }
    if(e.type==='score'){
     const departed=grid.querySelector('[data-car="'+e.id+'"]');
     if(departed&&document.activeElement===departed){
      (departed.nextElementSibling||departed.previousElementSibling)?.focus({preventScroll:true});
     }
     departed?.remove();if(s.streak>0&&s.streak%5===0){cue('CLEAN CHAIN · '+s.streak,1.2);Arcade.feedback('perfect');}if(oldBest>0&&s.cleared>oldBest&&!pbShown){pbShown=true;cue('NEW PERSONAL BEST!',1.5);}}
    if(e.type==='clear'){card.hidden=false;card.querySelector('strong').textContent=e.clean?'CLEAN SWEEP!':'ROAD CLEARED!';card.querySelector('small').textContent=e.seconds.toFixed(1)+'s · '+(e.quick?'Fast road · ':'')+(e.level<7?'District '+(e.level+1)+' next':'Every district cleared');cue('DISTRICT '+e.level+' CLEARED',1);Arcade.feedback('perfect');}
    if(e.type==='over'){complete();return;}
   }
  }
  function sync(t){const dt=last===null?0:Math.max(0,(t-last)/1000);last=t;if(!isPaused())events(game.advance(dt));}
  function loop(t){if(!alive)return;sync(t);if(!alive)return;update();raf=requestAnimationFrame(loop);}
  return {start(){alive=true;events(game.start());last=performance.now();update();raf=requestAnimationFrame(loop);},adjustPauseTime(){last=performance.now();},stop(){alive=false;cancelAnimationFrame(raf);for(const {button,marker} of parked)marker.replaceWith(button);dock.remove();}};
 }
 window.TrafficEscapeGame={create,idle,goal};
})();
