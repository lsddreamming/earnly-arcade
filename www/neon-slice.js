(() => {
  'use strict';
  const $=id=>document.getElementById(id),canvas=$('sliceCanvas'),ctx=canvas.getContext('2d'),game=new NeonSliceEngine.Game(Math.random,3);
  const presentation=window.NeonSlicePresentation;
  const challenge=window.EarnlyScoreChallenge,targetScore=challenge.target(location.search);
  if(targetScore!==null){$('sliceHeading').textContent='Beat '+targetScore.toLocaleString()+' points';$('sliceMessage').textContent='A friend sent you a personal score to beat. Swipe food, avoid bombs. Free play—no account needed.';}
  let shareScore=0,cardUrl=null;
  function trackGrowth(type,extra={}){
    try{
      if(typeof Arcade==='undefined')return;
      const touch=Arcade.acquisitionContext?.().latest||{};
      Arcade.trackEvent(type,{game:'neonSlice',source:touch.source,campaign:touch.campaign,content:touch.content,creator:touch.creator,challenge:targetScore===null?null:String(targetScore),...extra});
    }catch{} // Optional analytics must never interrupt free play.
  }
  if(targetScore!==null)trackGrowth('score_challenge_opened');

  function hideShare(){$('sliceShare').hidden=true;}
  function showShare(){
    shareScore=game.score;$('sliceShare').hidden=false;$('sliceShareStatus').textContent='';$('sliceCopyLabel').hidden=true;
    $('sliceChallengeResult').textContent=targetScore===null?'Free browser play. No download needed.':game.score>targetScore?'Challenge beaten! Your friend’s target was '+targetScore.toLocaleString()+'.':game.score===targetScore?'A tie! Play again to beat '+targetScore.toLocaleString()+'.':'Your target: '+targetScore.toLocaleString()+' points. Try another round!';
    $('sliceCopyLink').value=challenge.link(shareScore);
    if(cardUrl){URL.revokeObjectURL(cardUrl);cardUrl=null;}
    const save=$('sliceSaveCard');save.hidden=true;save.removeAttribute('href');
    const serial=runSerial;
    try{challenge.card(shareScore,game.bestCombo).toBlob(blob=>{if(!blob||serial!==runSerial||$('sliceShare').hidden)return;cardUrl=URL.createObjectURL(blob);save.href=cardUrl;save.hidden=false;},'image/png');}catch{}
  }
  $('sliceShareButton').onclick=async()=>{
    const button=$('sliceShareButton'),url=challenge.link(shareScore),data={title:'Beat my Neon Slice score',text:'I scored '+shareScore.toLocaleString()+' in Neon Slice. Can you beat it? Play free:',url};
    button.disabled=true;
    try{
      if(window.EarnlyRoomShare?.available()){await window.EarnlyRoomShare.share(data);trackGrowth('score_challenge_shared',{stage:'share_sheet',metric:shareScore});}
      else if(navigator.share){await navigator.share(data);trackGrowth('score_challenge_shared',{stage:'share_sheet',metric:shareScore});}
      else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(url);trackGrowth('score_challenge_shared',{stage:'copied',metric:shareScore});$('sliceShareStatus').textContent='Challenge link copied. Paste it to a friend.';}
      else throw Error('Copy manually');
    }catch(error){if(error?.name!=='AbortError'){$('sliceCopyLabel').hidden=false;$('sliceCopyLink').focus();$('sliceCopyLink').select();$('sliceShareStatus').textContent='Copy the link below to challenge a friend.';}}
    finally{button.disabled=false;}
  };

  let lastDrawState=null;
  let soundOn=false,utensil=null,utensilAngle=0;const warnedBombs=new Set();
  try{soundOn=localStorage.getItem('neonSliceSound')==='1';}catch{}
  function soundLabel(){$('sliceSound').textContent=soundOn?'Sound on':'Sound off';$('sliceSound').setAttribute('aria-pressed',String(soundOn));}
  soundLabel();$('sliceSound').onclick=()=>{soundOn=!soundOn;if(soundOn)presentation.unlock();try{localStorage.setItem('neonSliceSound',soundOn?'1':'0');}catch{}soundLabel();};
  const colors=['#83dc65','#ff705b','#d9a3ff','#79bd59','#ffd45b','#ed6251','#ffd964','#ffc56c','#ef87b4','#e8b978','#f5cf59','#bf7041'];
  let ticket=null,events=[],ticks=0,accumulator=0,starting=false,settled=false,rewardMessage='Sign in to earn · unlimited practice',runSerial=0;
  const rewardText=text=>{$('sliceReward').textContent=text;};
  const record=e=>{if(ticket&&!settled){if(events.length>=18000){ticket=null;rewardMessage='Input limit reached · practice score saved';rewardText(rewardMessage);}else events.push(e);}};
  function endStroke(){if(game.state==='running'&&game.strokeStart!==null)record([ticks]);return game.endStroke();}
  let best=0,pointer=null,lastPoint=null,trail=[],comboUntil=0,lastFrame=0,offered=false,keys=new Set(),blade={x:180,y:300};
  let firstSliceCoached=false,coachAnnounceTimer=null;
  function hideCoach(){
    clearTimeout(coachAnnounceTimer);coachAnnounceTimer=null;
    const coach=$('sliceCoach');coach.hidden=true;coach.setAttribute('aria-live','off');
  }
  function beginCoach(){
    firstSliceCoached=false;
    const coach=$('sliceCoach');coach.hidden=false;coach.setAttribute('aria-live','polite');
    clearTimeout(coachAnnounceTimer);
    coachAnnounceTimer=setTimeout(()=>coach.setAttribute('aria-live','off'),1600);
  }
  function completeCoach(){
    if(firstSliceCoached)return;
    firstSliceCoached=true;hideCoach();
    $('sliceComboHint').textContent='Nice slice · chain 3 food';
  }
  try{best=Math.max(0,Number(localStorage.getItem('neonSlicePreviewBest'))||0);}catch{}
  $('sliceBest').textContent=best;
  const motionQuery=matchMedia('(prefers-reduced-motion: reduce)');
  const reduced=()=>window.Arcade?.reducedMotionEnabled?.()||motionQuery.matches;
  let lastMisses=0,noticeUntil=0,lastMilestone=0;
  function hud(){
    const score=String(game.score),misses=Math.min(3,game.misses)+' / 3';
    if($('sliceScore').textContent!==score)$('sliceScore').textContent=score;
    const milestone=Math.floor(game.score/250),target=(milestone+1)*250;
    const goal='Next score milestone · '+target.toLocaleString();
    if($('sliceGoal').textContent!==goal)$('sliceGoal').textContent=goal;
    if($('sliceProgress').value!==game.score%250)$('sliceProgress').value=game.score%250;
    if($('sliceMisses').textContent!==misses)$('sliceMisses').textContent=misses;
    $('sliceMisses').classList.toggle('slice-last-chance',game.misses===2);
    if(game.misses>lastMisses&&game.state==='running'){
      $('sliceNotice').textContent=game.misses===2?'Last chance · keep food off the counter':'Ingredient missed · '+(3-game.misses)+' chances left';
      noticeUntil=performance.now()+1800;
    }else if(milestone>lastMilestone&&game.state==='running'){
      $('sliceNotice').textContent=(milestone*250).toLocaleString()+' points · nicely served';
      noticeUntil=performance.now()+1600;
    }
    lastMisses=game.misses;lastMilestone=milestone;
    const phase=game.time<12?'Opening prep':game.time<60?'Dinner service':game.time<120?'Rush hour':'Last orders';
    if($('sliceServiceLabel').textContent!==phase)$('sliceServiceLabel').textContent=phase;
    const hint=game.strokeHits>0?game.strokeHits+' sliced · '+(game.strokeHits>=3?'combo ready':'keep swiping'):'3 food · one swipe';
    if($('sliceComboHint').textContent!==hint)$('sliceComboHint').textContent=hint;
  }

  function overlay(title,message,label){hideShare();$('sliceNotice').textContent='';$('sliceStats').hidden=true;$('sliceHeading').textContent=title;$('sliceMessage').textContent=message;$('sliceStart').textContent=label;$('sliceOverlay').hidden=false;}
  function resetInput(){pointer=null;lastPoint=null;keys.clear();trail=[];utensil=null;endStroke();}
  async function showRank(serial){
    const target=$('sliceRank');
    target.hidden=false;target.textContent='Checking world rank…';
    try{
      let timeout;const data=await Promise.race([window.EarnlyCloud?.leaderboard('neonSlice',50),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('timeout')),8000);})]).finally(()=>clearTimeout(timeout));
      if(serial!==runSerial)return;
      if(!data)throw Error('unavailable');
      const username=(window.Arcade?.leaderboardUsername?.()||(typeof Arcade!=='undefined'&&Arcade.leaderboardUsername?.())||'').toLowerCase();
      const entry=data.entries.find(e=>username&&e.username.toLowerCase()===username);
      target.textContent=entry?`${entry.rank===1?'🏆 World #1!':'Your world rank: #'+entry.rank} · Verified best: ${entry.score.toLocaleString()} points`:username?'Your score is outside the world top 50':'Sign in and choose a username to join world rankings';
      if(!ticket||game.continued)target.textContent+=' · This practice/continued score is device-only';
    }catch{if(serial===runSerial)target.textContent='World rank unavailable · View leaderboard';}
  }
  async function settle(){
    if(settled)return;settled=true;const serial=runSerial;
    if(!ticket){rewardText(rewardMessage);showRank(serial);return;}
    rewardText('Verifying your run…');
    try{const r=await NeonSliceRewards.claim(ticket,events,ticks);if(serial!==runSerial)return;rewardMessage=r.duplicate?'Reward already saved to your wallet':r.amount>0?`+${r.amount} Arcade Coins · ${r.remaining} rewarded runs left today`:r.remaining===0?'Run verified · daily coin rewards complete':'Reach 50 points to earn your first Coin';rewardText(rewardMessage);$('sliceRetry').hidden=!window.NeonSliceRewards?.hasPending?.();showRank(serial);}
    catch{if(serial===runSerial){$('sliceRank').hidden=false;$('sliceRank').textContent='World rank pending verification · Retry reward';rewardMessage='Reward pending · reconnect and tap Retry';rewardText(rewardMessage);$('sliceRetry').hidden=false;}}
  }
  $('sliceRetry').hidden=!window.NeonSliceRewards?.hasPending?.();
  $('sliceRetry').onclick=async()=>{$('sliceRetry').disabled=true;try{const results=await NeonSliceRewards.retry();rewardText(results.length?'Pending rewards saved · wallet updated':'No pending rewards for this account');$('sliceRetry').hidden=true;showRank(runSerial);}catch{rewardText('Still pending · please reconnect and retry');}finally{$('sliceRetry').disabled=false;}};
  function result(){hideCoach();settle();document.body.classList.remove("slice-running");if(offered)return;offered=true;if(!game.continued){trackGrowth('game_result',{metric:game.score,reason:game.reason});if(targetScore!==null)trackGrowth('score_challenge_completed',{metric:game.score,stage:game.score>targetScore?'beaten':game.score===targetScore?'tied':'below'});}resetInput();game.items=[];game.effects=[];$('sliceCombo').textContent='';const newBest=game.score>best;if(newBest){best=game.score;try{localStorage.setItem('neonSlicePreviewBest',String(best));}catch{}}$('sliceBest').textContent=best;overlay(newBest?'New personal best!':game.reason,game.reason==='Bomb hit'?'You hit a bomb. Watch for the glowing fuse.':game.reason==='Cookout complete'?'Three-minute cookout complete. Ready for another round?':'You missed three ingredients. Aim for short, precise swipes.','Play again');$('sliceResultBest').textContent=(newBest?'New best · ':'')+best.toLocaleString();$('sliceResultScore').textContent=game.score;$('sliceResultCombo').textContent=game.bestCombo+'×';$('sliceResultFood').textContent=game.sliced;$('sliceResultBurgers').textContent=game.burgers;$('sliceStats').hidden=false;showShare();$('sliceRetry').hidden=!window.NeonSliceRewards?.hasPending?.();if(game.continued)showRank(runSerial);$('slicePause').disabled=true;$('sliceQuit').disabled=false;$('sliceContinue').hidden=game.continued||!(window.EarnlyNativeAds?.isNative||window.EarnlyWebAds?.enabled);}
  async function start(){
    if(starting)return;hideShare();warnedBombs.clear();if(soundOn)presentation.unlock();starting=true;$('sliceStart').disabled=true;rewardText('Connecting rewards…');
    try{ticket=await window.NeonSliceRewards?.start();rewardMessage=ticket?.id?(ticket.remaining>0?`Earn up to 30 Arcade Coins per game · ${ticket.remaining} rewarded games left`:'Ranked play · daily coin rewards complete'):ticket?.practice?'Daily rewards complete · unlimited practice':'Sign in to earn · unlimited practice';if(!ticket?.id)ticket=null;}
    catch{ticket=null;rewardMessage='Offline practice · reconnect before starting to earn';}
    finally{starting=false;$('sliceStart').disabled=false;}
    runSerial++;$('sliceRank').hidden=true;lastFrame=performance.now();resetInput();events=[];ticks=0;accumulator=0;settled=false;game.random=ticket?NeonSliceEngine.seededRandom(ticket.seed):Math.random;game.start();beginCoach();lastMisses=0;lastMilestone=0;noticeUntil=0;$('sliceNotice').textContent='';trackGrowth('play_started');
    window.EarnlyPlayHistory?.mark('neonSlice');
    document.body.classList.remove('slice-idle');document.body.classList.add('slice-running');offered=false;$('sliceRetry').hidden=true;rewardText(rewardMessage);$('sliceContinue').hidden=true;$('sliceOverlay').hidden=true;$('slicePause').disabled=false;$('slicePause').textContent='Pause';$('sliceQuit').disabled=false;$('sliceCombo').textContent='';hud();canvas.focus();
  }
  function pause(){if(game.state!=='running')return;resetInput();game.pause();overlay('Paused','Your ingredients and score are waiting.','Resume');$('sliceContinue').hidden=true;$('slicePause').textContent='Resume';}
  function resume(){lastFrame=performance.now();game.resume();$('sliceOverlay').hidden=true;$('slicePause').textContent='Pause';canvas.focus();}
  $('sliceStart').onclick=()=>game.state==='paused'?resume():start();
  $('slicePause').onclick=()=>game.state==='paused'?resume():pause();
  $('sliceQuit').onclick=()=>{if(game.state==='over'){location.href='games.html';return;}pause();if(confirm('Quit this run? Your current score will not be saved.')){game.reset();hideCoach();document.body.classList.remove("slice-running");resetInput();document.body.classList.add('slice-idle');overlay('Ready to slice?','Swipe to slice food. Avoid bombs. Miss 3 ingredients and the round ends.','Play');rewardText('Earn up to 30 Arcade Coins per game. 3 rewarded games daily.');$('slicePause').textContent='Pause';$('slicePause').disabled=true;$('sliceQuit').disabled=true;hud();}};
  $('sliceContinue').onclick=()=>{if(game.state!=='over'||game.continued)return;$('sliceContinue').disabled=true;const finish=()=>{$('sliceContinue').disabled=false;};const opened=Arcade.offerAdContinue({message:'Keep your score and clear the arena. One bonus chance per run.',onFinish:finish,onContinue:()=>{if(game.continue()){hideShare();ticks=0;accumulator=0;rewardText(rewardMessage+' · bonus chance is score-only');document.body.classList.add("slice-running");offered=false;$('sliceOverlay').hidden=true;$('sliceContinue').hidden=true;$('slicePause').disabled=false;$('sliceQuit').disabled=false;hud();canvas.focus();}finish();}});if(!opened){finish();$('sliceMessage').textContent='Ads are unavailable right now. You can start another free run.';}};
  function point(e){const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)*360/r.width,y:(e.clientY-r.top)*540/r.height};}
  function cut(a,b){a={x:Math.round(Math.max(0,Math.min(360,a.x))),y:Math.round(Math.max(0,Math.min(540,a.y)))};b={x:Math.round(Math.max(0,Math.min(360,b.x))),y:Math.round(Math.max(0,Math.min(540,b.y)))};const hits=game.slice(a,b);if(hits.some(x=>!x.bomb))completeCoach();record([ticks,a.x,a.y,b.x,b.y]);utensil={...b};if(Math.hypot(b.x-a.x,b.y-a.y)>2)utensilAngle=Math.atan2(b.y-a.y,b.x-a.x);if(soundOn&&(hits.length||Math.hypot(b.x-a.x,b.y-a.y)>4))presentation.sound(hits.some(x=>!x.bomb));trail.push({...b,life:.16});trail=trail.slice(-22);hud();if(hits.some(x=>x.type===7&&!x.bomb)){$('sliceCombo').textContent='Bonus burger! +50';comboUntil=performance.now()+1100;}if(hits.some(x=>x.bomb))result();}
  function showCombo(combo){if(combo){if(soundOn)presentation.combo(combo.hits);$('sliceCombo').classList.remove('slice-pop');void $('sliceCombo').offsetWidth;$('sliceCombo').classList.add('slice-pop');$('sliceCombo').textContent=`${combo.hits} food combo · +${combo.bonus}`;comboUntil=performance.now()+900;hud();}}
  function finishStroke(){showCombo(endStroke());pointer=null;lastPoint=null;}
  canvas.addEventListener('pointerdown',e=>{if(game.state!=='running'||pointer!==null||e.button>0)return;e.preventDefault();pointer=e.pointerId;canvas.setPointerCapture(e.pointerId);lastPoint=point(e);cut(lastPoint,lastPoint);});
  canvas.addEventListener('pointermove',e=>{if(e.pointerId!==pointer||game.state!=='running')return;e.preventDefault();for(const sample of e.getCoalescedEvents?.()||[e]){const p=point(sample);cut(lastPoint,p);lastPoint=p;if(game.state!=='running')break;}});
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{if(e.pointerId===pointer)finishStroke();});
  canvas.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown',' '].includes(e.key)){e.preventDefault();keys.add(e.key);}if(e.key==='Escape')pause();});
  canvas.addEventListener('keyup',e=>{keys.delete(e.key);if(e.key===' ')finishStroke();});
  canvas.addEventListener('blur',()=>{if(keys.size)pause();keys.clear();});
  document.querySelectorAll('a[href]').forEach(link=>link.addEventListener('click',e=>{if(game.state==='running'||game.state==='paused'){pause();if(!confirm('Leave this run? Your current score will not be saved.'))e.preventDefault();}}));
  // Mobile browser chrome can blur the window during a swipe without hiding the game.
  // Pause for actual backgrounding, not transient focus changes.
  document.addEventListener('visibilitychange',()=>{if(document.hidden)pause();});
  window.addEventListener('pagehide',pause);
  // Original diner artwork, drawn in logical coordinates so split halves match whole snacks.
  function paintSnack(ctx,o){
    ctx.save();ctx.translate(o.x,o.y);ctx.rotate(o.angle||0);const r=o.r||25;
    ctx.scale(r/25,r/25);
    const oval=(x,y,rx,ry,color)=>{let fill=color;if(typeof color==='string'&&/^#[0-9a-f]{6}$/i.test(color)&&rx>7){const g=ctx.createLinearGradient(x,y-ry,x,y+ry);g.addColorStop(0,color);const n=parseInt(color.slice(1),16);g.addColorStop(1,'rgb('+[(n>>16)&255,(n>>8)&255,n&255].map(v=>Math.round(v*.78)).join(',')+')');fill=g;}ctx.fillStyle=fill;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill();};
    const bar=(x,y,w,h,color)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h);};
    if(o.bomb){
      ctx.strokeStyle='#ffb65d';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,29,0,Math.PI*2);ctx.stroke();
      const spark=0;
      ctx.strokeStyle='#ffe5a3';ctx.lineWidth=1.5;
      for(let i=0;i<5;i++){const a=i*Math.PI*2/5;ctx.beginPath();ctx.moveTo(15+Math.cos(a)*5,-37+Math.sin(a)*5);ctx.lineTo(15+Math.cos(a)*(9+spark),-37+Math.sin(a)*(9+spark));ctx.stroke();}
      const g=ctx.createRadialGradient(-8,-10,2,0,0,25);g.addColorStop(0,'#738395');g.addColorStop(1,'#182638');
      oval(0,0,25,25,g);ctx.strokeStyle='#f58c80';ctx.lineWidth=2;ctx.stroke();
      ctx.strokeStyle='#ffc16e';ctx.beginPath();ctx.moveTo(0,-25);ctx.quadraticCurveTo(6,-42,15,-37);ctx.stroke();oval(15,-37,3,3,'#ffd38c');
      ctx.strokeStyle='#ffbaae';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(-7,-7);ctx.lineTo(7,7);ctx.moveTo(7,-7);ctx.lineTo(-7,7);ctx.stroke();
    }else if(o.type===7){
      // Rare whole burger: golden halo and +50 badge distinguish it from ingredients.
      ctx.shadowColor='#ffd56b';ctx.shadowBlur=12;oval(0,0,25,25,'#ffc45430');ctx.shadowBlur=0;
      oval(0,14,24,8,'#b9692c');bar(-24,8,48,7,'#e9a249');
      oval(0,7,24,6,'#693722');bar(-23,1,46,5,'#ffd35b');
      for(let x=-18;x<=18;x+=9)oval(x,-2,8,4,'#79c954');
      bar(-22,-7,44,4,'#ef6d52');oval(0,-13,24,13,'#edb666');bar(-24,-13,48,8,'#edb666');
      for(const [x,y] of [[-13,-17],[-3,-21],[9,-18],[16,-12],[-7,-11]]){ctx.save();ctx.translate(x,y);ctx.rotate(-.4);oval(0,0,2,1,'#fff0b1');ctx.restore();}
    }else if(o.type===0){
      // Ruffled lettuce leaf.
      for(let i=0;i<7;i++){const a=i*Math.PI*2/7;oval(Math.cos(a)*13,Math.sin(a)*13,11,11,'#65bc52');}
      oval(0,0,17,19,'#8bdd6b');ctx.strokeStyle='#d1f8a2';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,20);ctx.lineTo(0,-17);
      for(const y of [-9,0,9]){ctx.moveTo(0,y+5);ctx.lineTo(-11,y-3);ctx.moveTo(0,y+5);ctx.lineTo(11,y-3);}ctx.stroke();
    }else if(o.type===1){
      // Tomato cross-section.
      oval(0,0,24,24,'#d94a39');oval(0,0,20,20,'#ff8060');oval(0,0,5,5,'#ffb482');
      for(let i=0;i<5;i++){const a=i*Math.PI*2/5;oval(Math.cos(a)*13,Math.sin(a)*13,5,6,'#d9533e');oval(Math.cos(a)*12,Math.sin(a)*12,1.7,3,'#ffe1a0');}
    }else if(o.type===2){
      // Purple onion rings.
      for(const [r,c] of [[24,'#ac68c2'],[21,'#f9e6ff'],[17,'#cf8ce0'],[14,'#f9e6ff'],[10,'#cf8ce0'],[7,'#f9e6ff'],[3,'#cf8ce0']])oval(0,0,r,r,c);
    }else if(o.type===3){
      // Ridged pickle chip.
      oval(0,0,21,24,'#477b3c');oval(0,0,17,21,'#a4cb68');
      ctx.strokeStyle='#71a44e';ctx.lineWidth=2;for(let x=-10;x<=10;x+=5){ctx.beginPath();ctx.moveTo(x,-15);ctx.lineTo(x,15);ctx.stroke();}
      for(const y of [-10,0,10])oval(0,y,2,3,'#e2e8a0');
    }else if(o.type===4){
      // Cheese square with small holes.
      bar(-21,-21,42,42,'#d99932');bar(-21,-23,42,40,'#ffdb60');
      for(const [x,y,r] of [[-11,-12,4],[10,-5,5],[-4,9,3]])oval(x,y,r,r,'#eab242');
    }else if(o.type===8){
      oval(0,2,24,22,'#b76e35');oval(0,-1,24,21,'#efb774');oval(0,-4,22,18,'#ef87b4');
      oval(0,-2,8,8,'#98542d');oval(0,-4,6,6,'#0c1d2c');
      for(const [x,y,c] of [[-14,-8,'#fff1ba'],[13,-10,'#a7ffef'],[2,-17,'#fff1ba'],[-12,8,'#a7ffef'],[13,7,'#fff1ba']]){ctx.save();ctx.translate(x,y);ctx.rotate(.6);bar(-3,-1,6,2,c);ctx.restore();}
    }else if(o.type===9){
      oval(0,2,24,23,'#ad6831');oval(0,-2,24,22,'#e8b978');
      for(const [x,y] of [[-12,-12],[5,-15],[15,-2],[-15,3],[0,0],[5,13],[-9,14]])oval(x,y,3.5,3,'#66402d');
    }else if(o.type===10){
      // Grilled corn with individual golden kernels and green husks.
      oval(0,0,14,25,'#c99935');
      for(let y=-18;y<=18;y+=7)for(let x=-8;x<=8;x+=8)oval(x,y,3.5,3,'#ffe27c');
      ctx.fillStyle='#79b65a';ctx.beginPath();ctx.moveTo(-3,25);ctx.quadraticCurveTo(-27,11,-19,-10);ctx.quadraticCurveTo(-11,10,-3,25);ctx.fill();
      ctx.beginPath();ctx.moveTo(3,25);ctx.quadraticCurveTo(27,11,19,-10);ctx.quadraticCurveTo(11,10,3,25);ctx.fill();
    }else if(o.type===11){
      // Hot dog in a toasted bun with a mustard zigzag.
      oval(0,0,16,25,'#ce8a43');oval(-5,0,9,23,'#f0c078');oval(5,0,9,23,'#f0c078');oval(0,0,8,23,'#b95037');
      ctx.strokeStyle='#ffd75a';ctx.lineWidth=3;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-3,-17);for(let y=-11,i=0;y<=18;y+=6,i++)ctx.lineTo(i%2?-3:3,y);ctx.stroke();
    }else{
      // Unbranded ketchup and mustard squeeze bottles.
      const color=o.type===5?'#ed6251':'#ffd964';
      bar(-5,-29,10,10,'#f2e2c5');bar(-9,-20,18,6,color);bar(-14,-14,28,32,color);oval(0,18,14,5,color);
      bar(-14,-12,4,27,'#ffffff30');bar(-11,-2,22,14,'#fff0ce');
      ctx.fillStyle=o.type===5?'#bd4034':'#ae7d21';ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.fillText(o.type===5?'K':'M',0,9);
    }
    if(!o.bomb){ctx.globalAlpha*=.42;ctx.strokeStyle='#fff6dc';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(-2,-2,18,3.5,4.8);ctx.stroke();ctx.globalAlpha=.24;ctx.strokeStyle='#120d18';ctx.lineWidth=2.2;ctx.beginPath();ctx.arc(2,3,20,.35,2.55);ctx.stroke();ctx.globalAlpha=1;}
    ctx.restore();
  }
  // Bake every ingredient before Play is available. No first-use gradients, text,
  // or shadow rasterization in the gameplay loop, including split fragments.
  const sprites=Array.from({length:13},(_,type)=>{
    const sprite=document.createElement('canvas');sprite.width=sprite.height=192;
    const c=sprite.getContext('2d');c.translate(96,96);c.scale(2,2);
    paintSnack(c,{x:0,y:0,r:25,type,bomb:type===12});return sprite;
  });
  function snack(o,half){
    ctx.save();ctx.translate(o.x,o.y);ctx.rotate(o.angle||0);const r=o.r||25;
    if(half){ctx.rotate(o.localCutAngle||0);ctx.beginPath();ctx.rect(-r*2,half<0?-r*2:0,r*4,r*2);ctx.clip();ctx.rotate(-(o.localCutAngle||0));}
    ctx.scale(r/25,r/25);ctx.drawImage(sprites[o.bomb?12:o.type],-48,-48,96,96);
    if(half){ctx.rotate(o.localCutAngle||0);ctx.strokeStyle='#fff1c9';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-24,0);ctx.lineTo(24,0);ctx.stroke();}
    else if(o.type===7&&!o.bomb){ctx.rotate(-(o.angle||0));ctx.fillStyle='#ffe6a0';ctx.font='bold 12px system-ui';ctx.textAlign='center';ctx.fillText('+50',0,-34);}
    ctx.restore();
  }
  // Resize only when layout changes, not after HUD writes on every frame.
  function resizeCanvas(){lastDrawState=null;const r=canvas.getBoundingClientRect(),scale=Math.min(devicePixelRatio||1,2,720/Math.max(1,r.width));const width=Math.max(1,Math.round(r.width*scale)),height=Math.max(1,Math.round(r.height*scale));if(canvas.width!==width)canvas.width=width;if(canvas.height!==height)canvas.height=height;}
  new ResizeObserver(resizeCanvas).observe(canvas);window.addEventListener('resize',resizeCanvas);resizeCanvas();
  function draw(dt,now){ctx.setTransform(canvas.width/360,0,0,canvas.height/540,0,0);presentation.background(ctx);const calm=reduced();for(const e of game.effects){
      // Reduced motion keeps essential hit feedback, with steady orientation as fragments fall.
      ctx.globalAlpha=Math.min(1,Math.max(0,e.life/.3));
      if(e.half)snack(calm?{...e,x:e.stillX,y:e.stillY,angle:e.stillAngle}:e,e.half);
      else presentation.fragment(ctx,e,calm,colors[e.type]);
    }ctx.globalAlpha=1;for(const o of game.items){presentation.shadow(ctx,o);snack(o);}trail=trail.filter(p=>(p.life-=dt)>0);if(trail.length){ctx.lineCap='round';ctx.lineJoin='round';for(let i=1;i<trail.length;i++){const p=trail[i],a=trail[i-1],fade=Math.max(0,p.life/.16);ctx.globalAlpha=fade*.36;ctx.strokeStyle='#061521';ctx.lineWidth=8+10*fade;ctx.beginPath();ctx.moveTo(a.x+3,a.y+5);ctx.lineTo(p.x+3,p.y+5);ctx.stroke();ctx.globalAlpha=fade;ctx.strokeStyle='#54e8ed';ctx.lineWidth=2+8*fade;ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(p.x,p.y);ctx.stroke();ctx.strokeStyle='#ffffff';ctx.lineWidth=1+2.4*fade;ctx.stroke();}ctx.globalAlpha=1;if(utensil)presentation.spatula(ctx,utensil,utensilAngle);}if(keys.size){ctx.strokeStyle='#ffffff';ctx.beginPath();ctx.arc(blade.x,blade.y,10,0,7);ctx.stroke();}const bombs=game.state==='running'?game.items.filter(o=>o.bomb&&o.y-o.r<540&&o.y+o.r>0):[];
    const hideWarning=bombs.length===0;if($('sliceWarning').hidden!==hideWarning)$('sliceWarning').hidden=hideWarning;
    for(const bomb of bombs)if(!warnedBombs.has(bomb.id)){warnedBombs.add(bomb.id);if(soundOn)presentation.warning();}
    if(now>noticeUntil&&$('sliceNotice').textContent)$('sliceNotice').textContent='';
    if(now>comboUntil&&$('sliceCombo').textContent)$('sliceCombo').textContent='';}
  
  function frame(now){const dt=Math.min(.04,(now-lastFrame)/1000||0);lastFrame=now;if(game.state==='running'){const before={...blade};blade.x=Math.max(0,Math.min(360,blade.x+((keys.has('ArrowRight')?1:0)-(keys.has('ArrowLeft')?1:0))*360*dt));blade.y=Math.max(0,Math.min(540,blade.y+((keys.has('ArrowDown')?1:0)-(keys.has('ArrowUp')?1:0))*360*dt));if(keys.has(' '))cut(before,blade);accumulator+=dt;while(accumulator>=1/60&&game.state==='running'){game.step(1/60);ticks++;accumulator-=1/60;if(ticks>=10800)game.end('Cookout complete');}for(const combo of game.completedCombos.splice(0))showCombo(combo);hud();if(game.state==='over')result();}if(game.state==='running'||lastDrawState!==game.state){draw(dt,now);lastDrawState=game.state;}requestAnimationFrame(frame);}requestAnimationFrame(frame);
})();
