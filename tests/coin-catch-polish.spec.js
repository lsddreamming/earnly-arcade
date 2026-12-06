const {test,expect}=require('@playwright/test');
for(const path of ['/coincatch.html','/www/coincatch.html']){
 test('Coin Catch Sky Vault relative drag, pause and device medals '+path,async({page})=>{
  await page.route('https://**',r=>r.abort());
  await page.addInitScript(()=>localStorage.setItem('arcadeOnboardingSeen','1'));
  await page.goto(path);
  await expect(page.locator('#catchGoalName')).toHaveText('First Spark');
  const state=await page.evaluate(()=>{
   reset();running=true;setStatus('Running','running');
   const rect=canvas.getBoundingClientRect(),before=basket.x;
   const pointer=(type,x)=>canvas.dispatchEvent(new PointerEvent(type,{pointerId:111,pointerType:'touch',isPrimary:true,bubbles:true,cancelable:true,clientX:x,clientY:rect.top+100}));
   pointer('pointerdown',rect.right-8);const touched=basket.x;
   pointer('pointermove',rect.right-48);const moved=basket.x;
   pointer('pointerup',rect.right-48);
   document.body.classList.add('earnly-game-paused');
   document.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));const paused=basket.x;
   document.body.classList.remove('earnly-game-paused');
   return {before,touched,moved,paused,expected:before-40*canvas.width/rect.width};
  });
  expect(state.touched).toBe(state.before);expect(state.moved).toBeCloseTo(state.expected,3);expect(state.paused).toBe(state.moved);
  const medals=await page.evaluate(()=>{
   let earned=0;Arcade.earn=()=>earned++;Arcade.gameResult=()=>{};
   runOwner=medalOwner();score=10;bestStreak=5;finish();
   const p=Rules.load(localStorage,medalOwner());refreshJourney();return {p,earned};
  });
  expect(medals.p).toEqual({score:10,streak:5,runs:1});expect(medals.earned).toBe(1);
  await expect(page.locator('#catchGoalName')).toHaveText('Gold Gatherer');
  await page.reload();await expect(page.locator('#catchGoalName')).toHaveText('Gold Gatherer');
  await page.evaluate(()=>{localStorage.setItem('earnlyLocalProgressOwner','another-account');refreshJourney();});
  await expect(page.locator('#catchGoalName')).toHaveText('First Spark');
 });
 test('Coin Catch Sky Vault launch and live phone preview '+path,async({page})=>{
  await page.route('https://**',r=>r.abort());await page.setViewportSize({width:390,height:844});
  await page.addInitScript(()=>localStorage.setItem('arcadeOnboardingSeen','1'));await page.goto(path);
  for(const width of [320,390,440]){
   await page.setViewportSize({width,height:844});
   await expect(page.locator('#startButton')).toBeVisible();
   expect((await page.locator('#startButton').boundingBox()).y).toBeLessThan(340);
  }
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:test.info().outputPath('coin-catch-sky-vault-launch.png')});
  await page.evaluate(()=>{
   reset();running=true;score=28;streak=12;bestStreak=12;level=3;misses=1;
   scoreEl.textContent=score;levelEl.textContent=level;missesEl.textContent=misses;refreshReward();refreshChase();setStatus('Running','running');
   drops=[{x:62,y:90,r:12,speed:4,bomb:false},{x:270,y:160,r:13,speed:4,bomb:true},{x:145,y:265,r:12,speed:4,bomb:false}];rimBurst(180);draw();showLiveTip('Swipe anywhere · Catch coins · Avoid bombs',60000);
  });
  await expect(page.locator('#catchChase')).toBeVisible();await expect(page.locator('#catchCombo')).toHaveText('Streak 12 / 15');
  await expect(page.locator('#coinCatchExit')).toBeInViewport();
  await page.screenshot({path:test.info().outputPath('coin-catch-sky-vault-live.png')});
 });
 test('Coin Catch groups same-frame missed-coin feedback '+path,async({page})=>{
  await page.route('https://**',r=>r.abort());
  await page.addInitScript(()=>localStorage.setItem('arcadeOnboardingSeen','1'));
  await page.goto(path);
  const state=await page.evaluate(()=>{
   const feedback=[];
   Arcade.feedback=kind=>feedback.push(kind);
   Arcade.gameResult=()=>{};
   const settle=(startingMisses,count)=>{
    reset();running=true;misses=startingMisses;missesEl.textContent=String(misses);feedback.length=0;
    const now=performance.now();lastFrame=now;lastSpawn=now;
    drops=Array.from({length:count},(_,i)=>({x:65+i*70,y:canvas.height+30,r:12,speed:0,bomb:false}));
    loop(now);cancelAnimationFrame(animation);animation=null;
    return {misses,running,tip:catchLiveTip.textContent,cue:catchEffects[0]?.text,feedback:[...feedback]};
   };
   const single=settle(0,1);
   const cluster=settle(0,3);
   const terminal=settle(4,2);
   reset();running=true;feedback.length=0;
   const bombEnded=addMiss(2,'💣 Bomb caught','bomb');
   const bomb={misses,running,tip:catchLiveTip.textContent,feedback:[...feedback],ended:bombEnded};
   running=false;
   return {single,cluster,terminal,bomb};
  });
  expect(state.single).toMatchObject({misses:1,running:true,tip:'🪙 Missed coin · 1/5 strikes',cue:'Miss · +1 strike',feedback:['catch-miss']});
  expect(state.cluster).toMatchObject({misses:3,running:true,tip:'🪙 3 coins missed · 3/5 strikes',cue:'3 missed · 3/5 strikes',feedback:['catch-miss']});
  expect(state.terminal).toMatchObject({misses:5,running:false,tip:'🪙 2 coins missed · 5/5 strikes',cue:'2 missed · 5/5 strikes',feedback:['catch-miss','fail']});
  expect(state.bomb).toMatchObject({misses:2,running:true,tip:'💣 Bomb caught · 2/5 strikes',feedback:['catch-bomb'],ended:false});
 });
}

test('Coin Catch desktop keeps Pause and Quit visible and resumes a locked session',async({page})=>{
 await page.route('https://**',r=>r.abort());
 await page.addInitScript(()=>localStorage.setItem('arcadeOnboardingSeen','1'));
 await page.goto('/coincatch.html');
 for(const viewport of [{width:1363,height:936},{width:1280,height:720},{width:1024,height:600}]){
  await page.setViewportSize(viewport);
  await page.evaluate(()=>{reset();running=true;levelEndsAt=performance.now()+LEVEL_SECONDS*1000;setStatus('Running','running');pauseStartedAt=0;});
  await expect(page.locator('#earnlyPauseButton')).toBeInViewport();
  await expect(page.locator('#coinCatchExit')).toBeInViewport();
  const board=await page.locator('#game').boundingBox(),pause=await page.locator('#earnlyPauseButton').boundingBox();
  expect(board.height).toBeGreaterThan(200);expect(board.y+board.height).toBeLessThan(pause.y);
  await page.locator('#earnlyPauseButton').click();await expect(page.locator('#gameStatus')).toHaveText('Paused');
  await page.locator('#earnlyPauseButton').click();await expect(page.locator('#gameStatus')).toHaveText('Running');
  await page.evaluate(()=>{cancelAnimationFrame(animation);clearInterval(timer);running=false;});
 }
});
