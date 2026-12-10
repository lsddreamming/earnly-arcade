(function(){
 'use strict';
 const goals=[5,10,20,30,40,60,80,100];
 function goal(hits,best=0){const n=goals.find(n=>n>hits)||Math.ceil((hits+1)/25)*25;return best>hits&&best<n?best+1:n;}
 function idle(){return '<div class="perfect-idle"><div class="perfect-idle-ring" aria-hidden="true"></div><div class="perfect-idle-orb" aria-hidden="true"></div><div class="perfect-idle-copy"><span>SKYFORGE OVERDRIVE</span><strong>Survive the shifting rhythm.</strong><p>Green catches the orb.<br>Gold makes it perfect.</p><small>Patterns surge from the first drop · Three lives</small></div></div>';}
 function create({surface,ui,finish,isPaused}){
  const E=PerfectDropEngine,game=E.create(),s=game.state,reduced=Arcade.reducedMotionEnabled?.()||false,oldBest=Number(Arcade.best('perfectDrop')?.value)||0;
  const canvas=document.createElement('canvas');canvas.className='mini-canvas perfect-canvas';canvas.setAttribute('aria-label','Perfect Drop overdrive rail and green landing pad');const ctx=canvas.getContext('2d');
  const panel=document.createElement('div');panel.className='perfect-console';panel.innerHTML='<div><strong class="perfect-zone">Sky Dock</strong><span class="perfect-lives" aria-label="Lives remaining">♥ ♥ ♥</span></div><div><span class="perfect-cue" role="status">Line up with green</span><span class="perfect-pattern">STEADY</span></div><progress class="perfect-clock" aria-label="Time left to release" value="1" max="1"></progress><div><span class="perfect-time"></span><span class="perfect-goal"></span></div><div class="perfect-charge"><span>GOLD CENTER → PERFECT</span><strong>SKYFIRE ○ ○ ○</strong></div>';
  surface.replaceChildren(canvas,panel);
  const action=document.createElement('button');action.type='button';action.className='perfect-drop-action';action.textContent='↓ DROP';action.setAttribute('aria-label','Drop the orb');surface.after(action);
  const dock=document.createElement('div');dock.className='perfect-session-controls';action.after(dock);const parked=[];
  for(const id of ['earnlyPauseButton','earnlyQuitButton']){const button=document.getElementById(id);if(button){const marker=document.createComment('perfect control home');button.before(marker);parked.push({button,marker});dock.append(button);}}
  const zoneEl=panel.querySelector('.perfect-zone'),livesEl=panel.querySelector('.perfect-lives'),cueEl=panel.querySelector('.perfect-cue'),patternEl=panel.querySelector('.perfect-pattern'),clock=panel.querySelector('progress'),timeEl=panel.querySelector('.perfect-time'),goalEl=panel.querySelector('.perfect-goal'),charge=panel.querySelector('.perfect-charge strong');
  let H=480,alive=false,raf=null,last=0,pointer=null,cueUntil=0,lastHud='',lastTick=-1,lastZone='',pbShown=false,ended=false,particles=[],trail=[],lastImpact=-10;
  const rail=()=>Math.max(35,H*.19),pad=()=>Math.min(H*.78,H-38);
  function cue(text,duration=1){cueEl.textContent=text;cueUntil=s.time+duration;}
  function resize(){const r=canvas.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);H=Math.max(1,360*r.height/Math.max(1,r.width));trail=[];particles=[];canvas.width=Math.round(360*d);canvas.height=Math.round(H*d);ctx.setTransform(d,0,0,d,0,0);draw();}
  const observer=new ResizeObserver(resize);observer.observe(canvas);
  function update(){
   const hud=s.hits+':'+s.lives+':'+s.phase+':'+s.perfectChain+':'+s.round.type;
   const hudChanged=hud!==lastHud;
   if(hudChanged){lastHud=hud;ui(s.hits,Math.min(9,1+Math.floor(s.hits/5)));livesEl.textContent='♥ '.repeat(s.lives)+'♡ '.repeat(3-s.lives);livesEl.setAttribute('aria-label',s.lives+' lives remaining');patternEl.textContent=s.round.type==='OVERDRIVE'?'⚡ OVERDRIVE':s.round.type;panel.classList.toggle('perfect-overdrive',s.round.type==='OVERDRIVE');surface.classList.toggle('perfect-overdrive',s.round.type==='OVERDRIVE');goalEl.textContent='GOAL · '+goal(s.hits,oldBest)+' HITS';charge.textContent='SKYFIRE '+Array.from({length:3},(_,i)=>i<s.perfectChain?'●':'○').join(' ');action.setAttribute('aria-disabled',String(s.phase!=='aim'));action.textContent=s.phase==='aim'?'↓ DROP':s.phase==='flight'?'DROPPING…':s.lastOutcome;}
   const tick=Math.floor(s.time*10);
   if(hudChanged||tick!==lastTick){lastTick=tick;const remaining=Math.max(0,s.round.limit-s.aimTime);clock.value=s.phase==='aim'?remaining/s.round.limit:0;timeEl.textContent=s.phase==='aim'?'RELEASE IN '+remaining.toFixed(1)+'s':s.phase==='flight'?'POSITION LOCKED':'NEXT DROP IN A MOMENT';panel.classList.toggle('perfect-urgent',s.phase==='aim'&&remaining<1.2);}
   const z=E.zone(s.hits);if(z.name!==lastZone){lastZone=z.name;zoneEl.textContent=z.name;surface.style.setProperty('--perfect-color',z.color);}
   if(s.phase==='flight'||s.time>=cueUntil){
    const text=s.phase==='flight'?'Watch it land':s.phase==='aim'?(s.round.type==='OVERDRIVE'?'Overdrive surges · Gold is perfect':s.round.type==='PULSE'?'Pulse speed · Read the rhythm':'Green catches · Gold is perfect'):s.lastOutcome;
    if(cueEl.textContent!==text)cueEl.textContent=text;
   }
  }
  function burst(perfect,miss){if(reduced)return;for(let i=0;i<(perfect?24:12);i++){const a=i*2.399;particles.push({x:s.dropX,y:pad(),dx:Math.cos(a)*(20+i*2.5),dy:-35-Math.abs(Math.sin(a))*75,at:s.time,color:miss?'#ff9d97':perfect?'#ffe39a':'#8bffcf'});}if(particles.length>80)particles.splice(0,particles.length-80);}
  // Fixed 3D projection. The front edge (z=0) preserves the engine’s
  // horizontal coordinates for the rail, landing guide, and clearance marks.
  const project=([x,y,z])=>[x+z*.38,y-z*.29];
  function face(vertices,fill){
   ctx.beginPath();
   vertices.forEach((vertex,i)=>{
    const [x,y]=project(vertex);
    if(i===0)ctx.moveTo(x,y);else ctx.lineTo(x,y);
   });
   ctx.closePath();ctx.fillStyle=fill;ctx.fill();
  }
  function block(left,right,y,depth,height,colors){
   const a=[left,y,0],b=[right,y,0],c=[right,y,depth],d=[left,y,depth];
   face([b,c,[right,y+height,depth],[right,y+height,0]],colors[2]);
   face([a,b,[right,y+height,0],[left,y+height,0]],colors[1]);
   face([a,b,c,d],colors[0]);
  }
  function chamber(y0,ty,color){
   const horizon=H*.42;
   const glow=ctx.createRadialGradient(180,horizon,5,180,horizon,Math.max(100,H*.55));
   glow.addColorStop(0,color+'23');glow.addColorStop(1,color+'00');
   ctx.fillStyle=glow;ctx.fillRect(0,0,360,H);
   for(const [x,width,depth] of [[48,16,22],[74,10,14],[267,14,20],[292,22,27]]){
    const top=horizon-Math.min(H*.16,52),height=Math.min(H*.26,105);
    block(x,x+width,top,depth,height,['#274c6b','#132d48','#193d5a']);
    ctx.fillStyle=color+'44';ctx.fillRect(x+4,top+5,2,Math.max(3,height-12));
   }
   ctx.strokeStyle='#86c4ea21';ctx.lineWidth=1;
   ctx.beginPath();
   for(let x=-120;x<=480;x+=40){ctx.moveTo(180+(x-180)*.13,horizon);ctx.lineTo(x,H);}
   for(const t of [.1,.24,.43,.68,.96]){const y=horizon+(H-horizon)*t;ctx.moveTo(0,y);ctx.lineTo(360,y);}
   ctx.stroke();
   for(const x of [14,338]){
    block(x-5,x+5,y0-17,12,Math.max(30,ty-y0+37),['#5b8499','#153752','#235574']);
    ctx.fillStyle=color;ctx.fillRect(x-2,y0+8,3,Math.max(16,(ty-y0)*.45));
   }
  }
  function drawOrb(x,y,rotation,charged){
   const radius=E.RADIUS;
   ctx.save();ctx.translate(x,y);
   if(charged){ctx.strokeStyle='#ffdf8d';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,radius+5,0,2*Math.PI);ctx.stroke();}
   const light=ctx.createRadialGradient(-4,-6,1,2,3,radius+3);
   light.addColorStop(0,'#fffef4');light.addColorStop(.32,'#ffe4a0');light.addColorStop(.7,'#bb733d');light.addColorStop(1,'#573349');
   ctx.beginPath();ctx.arc(0,0,radius,0,2*Math.PI);ctx.fillStyle=light;ctx.fill();
   // Project visible meridian arcs onto the sphere. Back-facing arcs are omitted.
   ctx.strokeStyle='#6e3c3e99';ctx.lineWidth=1.2;
   for(let i=0;i<6;i++){
    const longitude=rotation+i*Math.PI/3;
    if(Math.cos(longitude)<0)continue;
    ctx.beginPath();
    for(let j=0;j<=12;j++){
     const latitude=-Math.PI/2+j*Math.PI/12;
     const sx=radius*Math.sin(longitude)*Math.cos(latitude);
     const sy=radius*Math.sin(latitude);
     if(j===0)ctx.moveTo(sx,sy);else ctx.lineTo(sx,sy);
    }
    ctx.stroke();
   }
   ctx.strokeStyle='#ffedc1';ctx.lineWidth=.9;ctx.beginPath();ctx.arc(0,0,radius,0,Math.PI*2);ctx.stroke();
   ctx.restore();
  }
  function draw(){
   if(!canvas.width)return;const r=s.round,z=E.zone(s.hits),y0=rail(),targetY=pad(),f=s.phase==='flight'?s.fall:s.phase==='feedback'?1:0,x=s.phase==='aim'?s.x:s.dropX,y=y0+(targetY-y0-12)*f;
   const bg=ctx.createLinearGradient(0,0,360,H);bg.addColorStop(0,z.dark);bg.addColorStop(.6,'#0a233e');bg.addColorStop(1,'#06172d');ctx.fillStyle=bg;ctx.fillRect(0,0,360,H);
   chamber(y0,targetY,z.color);
   if(!reduced&&r.type!=='STEADY'){
    ctx.save();ctx.lineWidth=r.type==='OVERDRIVE'?1.4:1;ctx.strokeStyle=r.type==='OVERDRIVE'?'#ffe29455':'#8feaff38';
    const pace=r.type==='OVERDRIVE'?1.15:.72;
    for(let i=0;i<9;i++){const sy=((s.time*r.speed*pace+i*67)%Math.max(1,H+80))-40;ctx.beginPath();ctx.moveTo(24,sy);ctx.lineTo(86,sy+18);ctx.moveTo(336,sy);ctx.lineTo(274,sy+18);ctx.stroke();}
    ctx.restore();
   }
   ctx.fillStyle='#b5edff66';for(let i=0;i<20;i++){const px=18+(i*83%320),py=15+(i*59%Math.max(20,H-35));ctx.fillRect(px,py,i%3===0?2:1,1);}
   block(18,336,y0+6,23,9,['#83bdcb','#264962','#143b58']);
   block(22,332,y0+5,10,3,['#c5e9eb','#557c96','#315c75']);
   ctx.fillStyle='#133950';
   for(let notch=32;notch<332;notch+=16)ctx.fillRect(notch,y0+7,5,2);
   const aligned=E.landing(r,x).hit;
   ctx.setLineDash([3,6]);ctx.strokeStyle=aligned?'#a5ffdbbb':'#9ac8e45e';ctx.lineWidth=1.5;
   ctx.beginPath();ctx.moveTo(x,y0+15);ctx.lineTo(x,targetY-5);ctx.stroke();ctx.setLineDash([]);
   const ty=targetY+(!reduced&&s.phase==='feedback'?Math.sin(Math.min(1,s.phaseTime/.25)*Math.PI)*4:0);
   const left=r.center-r.w/2,right=r.center+r.w/2;
   ctx.fillStyle='#010b1b88';ctx.beginPath();ctx.ellipse(r.center+5,ty+30,r.w*.64,10,0,0,Math.PI*2);ctx.fill();
   block(left,right,ty,25,15,['#4cf0b2','#125752','#0d403d']);
   block(left+4,right-4,ty+15,14,6,['#368588','#173e58','#153244']);
   ctx.fillStyle='#9affd6';
   for(let light=left+8;light<right-6;light+=12)ctx.fillRect(light,ty+10,4,2);
   const gold=Math.max(8,r.w*.12);
   face([[r.center-gold,ty,0],[r.center+gold,ty,0],[r.center+gold,ty,25],[r.center-gold,ty,25]],'#ffe29a');
   const safeLeft=left+E.RADIUS,safeRight=right-E.RADIUS;
   ctx.strokeStyle='#edfff3';ctx.lineWidth=2;ctx.beginPath();
   for(const edge of [safeLeft,safeRight]){ctx.moveTo(edge,ty-5);ctx.lineTo(edge,ty+8);}
   ctx.stroke();
   ctx.textAlign='center';ctx.fillStyle='#b9ebdd';ctx.font='800 9px system-ui';ctx.fillText('GOLD = PERFECT',r.center,Math.min(H-8,ty+50));
   if(!reduced){for(let i=0;i<trail.length;i++){const p=trail[i];ctx.globalAlpha=.2*i/trail.length;ctx.fillStyle=s.flareUntil>s.time?'#ffe09c':'#92edf3';ctx.beginPath();ctx.arc(p.x,p.y,3+i/trail.length*6,0,Math.PI*2);ctx.fill();}ctx.globalAlpha=1;}
   for(const p of particles){const age=s.time-p.at;if(age>.65)continue;ctx.globalAlpha=1-age/.65;ctx.fillStyle=p.color;ctx.fillRect(p.x+p.dx*age,p.y+p.dy*age+120*age*age,3,3);}ctx.globalAlpha=1;
   if(!reduced&&s.time-lastImpact<.4){const age=(s.time-lastImpact)/.4;ctx.strokeStyle=s.lastOutcome==='PERFECT'?'#ffe3a0':s.lastOutcome==='CLEAN LANDING'?'#8bffcf':'#ff9d97';ctx.globalAlpha=1-age;ctx.beginPath();ctx.ellipse(s.dropX,targetY,12+age*25,4+age*8,0,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1;}
   if(s.phase!=='feedback'&&s.phase!=='over')drawOrb(x,y,reduced?0:x/36+f*2,s.flareUntil>s.time);
   ctx.textAlign='center';ctx.fillStyle='#c8e7ef';ctx.font='800 9px system-ui';ctx.fillText(s.phase==='flight'?'COMMITTED':s.phase==='feedback'?s.lastOutcome:r.type==='OVERDRIVE'?'OVERDRIVE · TAP TO RELEASE':r.type==='PULSE'?'PULSE · READ THE SURGE':'LINE UP · TAP TO RELEASE',180,Math.max(17,y0-38));
  }
  function complete(){
   if(ended)return;ended=true;const medals=[10,20,40,60].filter(n=>s.hits>=n).map(n=>n+'-hit pilot');if(s.bestPerfectChain>=3)medals.push('Skyfire pilot');
   try{const old=JSON.parse(localStorage.getItem('perfectDropMedals')||'[]');localStorage.setItem('perfectDropMedals',JSON.stringify([...new Set([...(Array.isArray(old)?old:[]),...medals])]));}catch{}
   finish(s.hits,Math.min(9,1+Math.floor(s.hits/5)),['✨ Perfect drops: '+s.perfects,'🔥 Best perfect chain: '+s.bestPerfectChain,'🎯 Accuracy: '+(s.attempts?Math.round(s.hits/s.attempts*100):0)+'%','💫 Best hit streak: '+s.bestStreak,'🌤️ Zone: '+E.zone(s.hits).name,'⚡ Peak drive: '+(s.hits>=8?'Overdrive':s.hits>=4?'Pulse':'Steady'),...(medals.length?['🏅 Medals: '+medals.join(' · ')]:[])],'Perfect Drop',s.bestPerfectChain>=3?'SKYFIRE PILOT':s.hits>=10?Math.floor(s.hits/10)*10+'-HIT PILOT':'FLIGHT COMPLETE');
  }
  function loop(t){
   if(!alive)return;const dt=Math.max(0,Math.min(.05,(t-(last||t))/1000));last=t;
   if(!isPaused()){
    const events=game.advance(dt);
    for(const e of events){if(e.type==='release'){trail=[];Arcade.feedback('move');}else if(e.type==='hit'||e.type==='miss'){lastImpact=e.timeout?-10:s.time;if(!e.timeout)burst(e.perfect,e.type==='miss');cue(e.type==='miss'?(e.timeout?'TOO LATE · ONE LIFE LOST':'MISS · LINE UP THE NEXT DROP'):e.chain>=3?'SKYFIRE ×'+e.chain:e.perfect?'PERFECT! · +1 HIT':'CLEAN LANDING · +1 HIT');Arcade.feedback(e.type==='miss'?'fail':e.perfect?'perfect':'score');if(e.type==='hit'&&s.hits>oldBest&&oldBest>0&&!pbShown){pbShown=true;cue('NEW PERSONAL BEST!',1.4);}else if(e.type==='hit'&&s.hits===8)cue('OVERDRIVE UNLOCKED!',1.4);else if(e.type==='hit'&&[10,20,40,60].includes(s.hits))cue(s.hits+'-HIT MEDAL!',1.4);}else if(e.type==='over'){complete();return;}}
    if(!reduced){if(s.phase==='aim'||s.phase==='flight'){trail.push({x:s.phase==='aim'?s.x:s.dropX,y:rail()+(pad()-rail()-12)*(s.phase==='flight'?s.fall:0)});if(trail.length>12)trail.shift();}else trail=[];}
    particles=particles.filter(p=>s.time-p.at<.7);update();draw();
   }
   raf=requestAnimationFrame(loop);
  }
  function act(){if(!alive||isPaused())return;game.commit();update();}
  function down(e){if(!alive||isPaused()||pointer!==null||e.isPrimary===false||(e.pointerType==='mouse'&&e.button!==0))return;e.preventDefault();pointer=e.pointerId;act();}
  function up(e){if(pointer===e.pointerId)pointer=null;}
  for(const el of [canvas,action])el.addEventListener('pointerdown',down,{passive:false});
  for(const name of ['pointerup','pointercancel'])document.addEventListener(name,up);
  const activation=e=>e.code==='Space'||e.code==='Enter'||e.key===' '||e.key==='Enter';
  const otherControl=e=>e.target!==action&&e.target?.closest?.('a,button,input,textarea,select,dialog');
  function key(e){if(!alive||!activation(e)||otherControl(e))return;e.preventDefault();if(!e.repeat)act();}
  function keyUp(e){if(alive&&activation(e)&&!otherControl(e))e.preventDefault();}
  function accessibleClick(e){if(e.detail===0)act();}action.addEventListener('click',accessibleClick);document.addEventListener('keydown',key);document.addEventListener('keyup',keyUp);
  return {start(){alive=true;resize();update();draw();raf=requestAnimationFrame(loop);},adjustPauseTime(){pointer=null;last=0;},stop(){alive=false;cancelAnimationFrame(raf);observer.disconnect();pointer=null;document.removeEventListener('keydown',key);document.removeEventListener('keyup',keyUp);for(const name of ['pointerup','pointercancel'])document.removeEventListener(name,up);for(const {button,marker} of parked)marker.replaceWith(button);action.remove();dock.remove();}};
 }
 window.PerfectDropGame={create,idle,goal};
})();
