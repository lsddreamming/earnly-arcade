const {test,expect}=require('@playwright/test');
test.beforeEach(async({page})=>{
 await page.route('https://**',route=>route.abort());
 await page.addInitScript(()=>{localStorage.setItem('arcadeOnboardingSeen','1');localStorage.setItem('arcadeSound','off');});
});
for(const path of ['/safecracker.html','/www/safecracker.html']){
 test('Safe Cracker uses an alternating mechanical combination and opens the vault '+path,async({page})=>{
  await page.goto(path);await page.clock.install();
  const result=await page.evaluate(()=>{
   reset();running=true;score=11;completedLocks=9;newTarget(performance.now());
   const setup={vault:roundConfig.vault,tumblers:roundConfig.tumblers,directions:[...roundConfig.directions],combination:[...roundConfig.combination]};
   const stages=[];
   for(let index=0;index<setup.tumblers;index++){
    dialNumber=roundConfig.combination[tumblerStep];rotationDir=roundConfig.directions[tumblerStep];lastAttemptAt=-Infinity;attempt();
    stages.push({index,tumblerStep,pendingStep,locked:roundLocked,cue:feedbackText});
    if(pendingStep){holdUntil=performance.now();loop(performance.now());cancelAnimationFrame(animation);animation=null;}
   }
   return {setup,stages,score,completedLocks,tumblerStep,perfectPins,cue:feedbackText,reward33:rewardFor(33),reward200:rewardFor(200)};
  });
  expect(result.setup.vault).toBe(true);expect(result.setup.tumblers).toBe(4);
  expect(result.setup.directions).toEqual(result.setup.directions[0]===1?[1,-1,1,-1]:[-1,1,-1,1]);
  expect(result.setup.combination).toHaveLength(4);expect(result.stages).toHaveLength(4);
  expect(result).toMatchObject({score:12,completedLocks:10,tumblerStep:3,perfectPins:4,cue:'HIGH-SECURITY VAULT OPEN!',reward33:14,reward200:100});
 });
 test('Safe Cracker timeout, locked feedback, duplicate input and settlement stay guarded '+path,async({page})=>{
  await page.goto(path);
  const timeout=await page.evaluate(()=>{
   localStorage.setItem('safeCrackerBest','80');reset();running=true;newTarget(performance.now());roundStartedAt=performance.now()-roundLimit;dialNumber=roundConfig.combination[0];rotationDir=roundConfig.directions[0];attempt();
   safeTapZone.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,isPrimary:true,pointerId:1,pointerType:'touch'}));
   safeTapZone.dispatchEvent(new KeyboardEvent('keydown',{bubbles:true,key:'Enter',code:'Enter'}));
   return {score,lives,locked:roundLocked,hold:holdUntil-performance.now()};
  });
  expect(timeout.score).toBe(0);expect(timeout.lives).toBe(2);expect(timeout.locked).toBe(true);expect(timeout.hold).toBeGreaterThanOrEqual(890);
  const guarded=await page.evaluate(()=>{attempt();loop(holdUntil-1);cancelAnimationFrame(animation);animation=null;return {score,lives,locked:roundLocked};});
  expect(guarded).toEqual({score:0,lives:2,locked:true});
  const resumed=await page.evaluate(()=>{
   loop(holdUntil);cancelAnimationFrame(animation);animation=null;dialNumber=roundConfig.combination[0];rotationDir=roundConfig.directions[0];lastAttemptAt=-Infinity;attempt();const firstLocked=roundLocked;attempt();
   score=33;let awards=[],screens=[];Arcade.earn=(amount,label,evidence)=>awards.push({amount,evidence});Arcade.gameResult=value=>screens.push(value);finish();finish();
   return {firstLocked,awards,best:Arcade.best('safeCracker').value,result:{score:screens[0].score,coins:screens[0].coins},settlements:screens.length};
  });
  expect(resumed.firstLocked).toBe(true);
  expect(resumed.awards).toEqual([{amount:14,evidence:{kind:'game',game:'safeCracker',metric:33}}]);expect(resumed.best).toBe(80);expect(resumed.result).toEqual({score:33,coins:14});expect(resumed.settlements).toBe(1);
 });
}
test('Safe Cracker dial supports pointer rotation, keyboard rotation and explicit setting',async({page})=>{
 await page.goto('/safecracker.html');await page.setViewportSize({width:390,height:844});
 await page.evaluate(()=>{
  reset();running=true;newTarget(performance.now());roundConfig.combination[0]=25;roundConfig.directions[0]=1;roundConfig.directions[1]=-1;roundConfig.tolerance=6;setStatus('Running','running');draw();
 });
 const board=await page.locator('#game').boundingBox(),center={x:board.x+board.width/2,y:board.y+board.height/2};
 await page.mouse.move(center.x+board.width*.2,center.y);await page.mouse.down();await page.mouse.move(center.x,center.y+board.height*.2,{steps:8});await page.mouse.up();
 const pointerState=await page.evaluate(()=>({dial:Math.round(dialNumber),direction:rotationDir,pendingStep,locked:roundLocked,cue:feedbackText}));
 expect(pointerState.dial).toBeGreaterThanOrEqual(23);expect(pointerState.dial).toBeLessThanOrEqual(27);expect(pointerState.direction).toBe(1);expect(pointerState.pendingStep).toBe(true);expect(pointerState.cue).toContain('TUMBLER SET');
 await page.evaluate(()=>{holdUntil=performance.now();loop(performance.now());cancelAnimationFrame(animation);animation=null;});
 await page.locator('#game').focus();const before=await page.evaluate(()=>dialNumber);await page.keyboard.press('ArrowLeft');
 const keyboard=await page.evaluate(()=>({dial:dialNumber,direction:rotationDir,expected:roundConfig.directions[tumblerStep]}));
 expect(keyboard.dial).not.toBe(before);expect(keyboard.direction).toBe(-1);expect(keyboard.expected).toBe(-1);
 await page.evaluate(()=>{dialNumber=roundConfig.combination[tumblerStep];rotationDir=roundConfig.directions[tumblerStep];lastAttemptAt=-Infinity;});
 await page.locator('#safeTapZone').click();expect(await page.evaluate(()=>pendingStep)).toBe(true);
});
test('Safe Cracker countdown starts fresh and pause freezes the mechanical lock clock',async({page})=>{
 await page.clock.install({time:new Date('2026-11-01T10:00:00Z')});await page.goto('/safecracker.html');await page.clock.pauseAt(new Date('2026-11-01T10:02:00Z'));
 await page.locator('#startButton').click();await page.clock.runFor(2300);await expect(page.locator('#gameStatus')).toHaveText('Running');expect(await page.evaluate(()=>performance.now()-roundStartedAt)).toBeLessThan(100);
 const before=await page.evaluate(()=>{document.getElementById('earnlyPauseButton').click();return {elapsed:performance.now()-roundStartedAt,lives,score};});
 await page.clock.runFor(10000);
 const after=await page.evaluate(()=>{const lifeBefore=lives;attempt();document.getElementById('earnlyPauseButton').click();return {elapsed:performance.now()-roundStartedAt,lives,score,lifeBefore,paused:document.body.classList.contains('earnly-game-paused')};});
 expect(after.elapsed).toBeCloseTo(before.elapsed,1);expect(after.lives).toBe(before.lives);expect(after.score).toBe(before.score);expect(after.paused).toBe(false);
});
test('Safe Cracker gives clear four-step instructions and advances the live guide',async({page})=>{
 await page.goto('/safecracker.html');await expect(page.locator('#safeHowTo')).toContainText('Crack it in four moves');
 await expect(page.locator('#safeHowTo')).toContainText('Turn');await expect(page.locator('#safeHowTo')).toContainText('Feel contact');await expect(page.locator('#safeHowTo')).toContainText('Set');await expect(page.locator('#safeHowTo')).toContainText('Reverse');
 await page.evaluate(()=>{reset();running=true;newTarget(performance.now());roundConfig.combination[0]=50;updateContact();setStatus('Running','running');});
 await expect(page.locator('.safe-live-step.is-active')).toContainText('Turn');
 await page.evaluate(()=>{dialNumber=roundConfig.combination[tumblerStep];rotationDir=roundConfig.directions[tumblerStep];updateContact();});
 await expect(page.locator('.safe-live-step.is-active')).toContainText('Set');await expect(page.locator('#safeLiveCommand')).toContainText('Contact found');
});
test('Safe Cracker 3D door, contact feedback and controls fit phones, landscape and desktop',async({page})=>{
 await page.goto('/safecracker.html');
 for(const viewport of [{width:320,height:568},{width:390,height:844},{width:440,height:956},{width:667,height:375},{width:1363,height:936},{width:1024,height:600}]){
  await page.setViewportSize(viewport);await expect(page.locator('#startButton')).toBeVisible();expect((await page.locator('#startButton').boundingBox()).y).toBeLessThan(340);
  await page.evaluate(()=>{
   reset();running=true;score=11;completedLocks=9;newTarget(performance.now());dialNumber=roundConfig.combination[0];rotationDir=roundConfig.directions[0];scoreEl.textContent=score;refreshReward();safeRoundTimer.textContent='12.4s to crack this safe';safeTimerTrack.value=.75;updateContact();setStatus('Running','running');draw();
  });
  await expect(page.locator('#earnlyPauseButton')).toBeInViewport();await expect(page.locator('#safeCrackerExit')).toBeInViewport();await expect(page.locator('#safeTapZone')).toBeInViewport();await expect(page.locator('#safeDirection')).toContainText(/TURN (RIGHT|LEFT)/);await expect(page.locator('#safeContactReadout')).toContainText('Contact point');
  expect(await page.locator('#earnlyQuitButton').count()).toBe(0);expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  const board=await page.locator('#game').boundingBox(),setButton=await page.locator('#safeTapZone').boundingBox();expect(board.width).toBeGreaterThan(130);expect(board.height).toBeGreaterThan(130);
  const overlap=board.x<setButton.x+setButton.width&&board.x+board.width>setButton.x&&board.y<setButton.y+setButton.height&&board.y+board.height>setButton.y;expect(overlap).toBe(false);
  await page.locator('#earnlyPauseButton').click();await expect(page.locator('#gameStatus')).toHaveText('Paused');await page.locator('#earnlyPauseButton').click();await expect(page.locator('#gameStatus')).toHaveText('Running');
  await page.evaluate(()=>{cancelAnimationFrame(animation);animation=null;running=false;setStatus('Ready');});
 }
 await page.setViewportSize({width:390,height:844});await page.evaluate(()=>reset());await page.screenshot({path:test.info().outputPath('safe-cracker-3d-launch.png')});
 await page.evaluate(()=>{reset();running=true;completedLocks=9;score=23;newTarget(performance.now());dialNumber=roundConfig.combination[0];rotationDir=roundConfig.directions[0];scoreEl.textContent=score;refreshReward();updateContact();setStatus('Running','running');draw();});
 await page.screenshot({path:test.info().outputPath('safe-cracker-3d-vault.png')});
});


for(const path of ['/safecracker.html','/www/safecracker.html']){
 test('Safe Cracker mechanical panel shows private contact, wheel gates and bolt withdrawal '+path,async({page})=>{
  await page.goto(path);
  await page.evaluate(()=>{
   reset();running=true;newTarget(performance.now());
   // Start away from contact: the random first combination can otherwise put
   // the zero-position dial inside the listening/contact range.
   roundConfig.combination=[25,50,75];updateContact();setStatus('Running','running');
  });
  const panel=page.locator('#safeMechanics');
  await expect(panel).toHaveAttribute('data-state','turn');
  await expect(page.locator('#safeWheelPack i')).toHaveCount(3);
  await expect(page.locator('#safeWheelPack')).toHaveAttribute('aria-label','Three tumbler wheels; none set');
  await expect(page.locator('#safeSignalLabel')).toHaveText('QUIET');

  // A near-contact dial is legitimately listening even before rotation.
  await page.evaluate(()=>{dialNumber=roundConfig.combination[0]-5;updateContact();});
  await expect(panel).toHaveAttribute('data-state','listening');
  await expect(page.locator('#safeSignalLabel')).toHaveText('SIGNAL RISING');

  const contact=await page.evaluate(()=>{
   dialNumber=roundConfig.combination[0];rotationDir=roundConfig.directions[0];updateContact();
   return {state:safeMechanics.dataset.state,signal:safeSignalLabel.textContent,needle:safeContactNeedle.style.getPropertyValue('--needle-angle'),publicText:safeMechanics.textContent,target:String(roundConfig.combination[0])};
  });
  expect(contact.state).toBe('contact');expect(contact.signal).toBe('CONTACT');expect(contact.needle).not.toBe('-58deg');
  expect(contact.publicText).not.toContain(contact.target);
  await page.evaluate(()=>{lastAttemptAt=-Infinity;attempt();});
  await expect(page.locator('#safeMechanics')).toHaveAttribute('data-state','set');
  await expect(page.locator('#safeWheelPack i').first()).toHaveClass(/is-set/);
  await expect(page.locator('#safeWheelPack')).toHaveAttribute('aria-label','Three tumbler wheels; 1 set');
  await page.evaluate(()=>{holdUntil=performance.now();loop(performance.now());cancelAnimationFrame(animation);animation=null;});

  const opened=await page.evaluate(()=>{
   while(tumblerStep<roundConfig.tumblers-1){
    dialNumber=roundConfig.combination[tumblerStep];rotationDir=roundConfig.directions[tumblerStep];lastAttemptAt=-Infinity;attempt();
    holdUntil=performance.now();loop(performance.now());cancelAnimationFrame(animation);animation=null;
   }
   dialNumber=roundConfig.combination[tumblerStep];rotationDir=roundConfig.directions[tumblerStep];lastAttemptAt=-Infinity;attempt();
   return {state:safeMechanics.dataset.state,bolts:safeBoltBank.getAttribute('aria-label'),wheels:safeWheelPack.getAttribute('aria-label')};
  });
  expect(opened).toEqual({state:'open',bolts:'Vault bolts withdrawing',wheels:'Three tumbler wheels; 3 set'});
 });
}
test('Safe Cracker detents use bounded shared feedback and errors reset the listener',async({page})=>{
 await page.goto('/safecracker.html');
 const state=await page.evaluate(()=>{
  reset();running=true;newTarget(performance.now());setStatus('Running','running');
  const calls=[];const original=Arcade.feedback;Arcade.feedback=kind=>calls.push(kind);
  turnDial(5.2);turnDial(.1);lastDetentAt=-Infinity;turnDial(5.1);
  rotationDir=-roundConfig.directions[tumblerStep];updateContact();
  const result={calls,state:safeMechanics.dataset.state,signal:safeSignalLabel.textContent,bolts:safeBoltBank.getAttribute('aria-label')};
  Arcade.feedback=original;return result;
 });
 expect(state.calls).toEqual(['move','move']);expect(state.state).toBe('error');expect(state.signal).toBe('RESET');expect(state.bolts).toBe('Vault bolts engaged');
});


for(const path of ['/safecracker.html','/www/safecracker.html']){
 test('Safe Cracker integrates the mechanism into the vault face without clipped canvas text'+ ' '+path,async({page})=>{
  await page.setViewportSize({width:390,height:844});await page.goto(path);
  const canvasCopy=await page.evaluate(()=>{
   const labels=[];const original=CanvasRenderingContext2D.prototype.fillText;
   CanvasRenderingContext2D.prototype.fillText=function(...args){labels.push(args);return original.apply(this,args);};
   reset();running=true;newTarget(performance.now());setStatus('Running','running');draw();
   CanvasRenderingContext2D.prototype.fillText=original;
   return labels.map(([text,x,y,maxWidth])=>({text:String(text),x,y,maxWidth:maxWidth??null}));
  });
  expect(canvasCopy.some(item=>item.text==='INTERNAL MECHANISM')).toBe(true);
  expect(canvasCopy.some(item=>item.text==='TUMBLERS')).toBe(true);
  expect(canvasCopy.some(item=>item.text==='BOLT RACK')).toBe(true);
  expect(canvasCopy.some(item=>item.text.includes('TURN ')&&item.text.includes(' · 1/'))).toBe(true);
  expect(canvasCopy.some(item=>item.text==='DRAG THE DIAL · RELEASE AT CONTACT')).toBe(false);
  const instruction=canvasCopy.find(item=>item.text==='DIAL TO CONTACT · SET THE TUMBLER');
  expect(instruction).toBeTruthy();expect(instruction.maxWidth).toBeLessThanOrEqual(294);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1)).toBe(true);
  await expect(page.locator('#game')).toBeInViewport();await expect(page.locator('#safeTapZone')).toBeInViewport();
 });
}
test('Safe Cracker vault-face state remains clear with reduced motion',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/safecracker.html');
 const state=await page.evaluate(()=>{
  reset();running=true;newTarget(performance.now());setStatus('Running','running');
  dialNumber=roundConfig.combination[0];rotationDir=roundConfig.directions[0];updateContact();draw();
  return {calm:calm(),mechanics:safeMechanics.dataset.state,signal:safeSignalLabel.textContent};
 });
 expect(state).toEqual({calm:true,mechanics:'contact',signal:'CONTACT'});
});


for(const path of ['/safecracker.html','/www/safecracker.html']){
 test('Safe Cracker keeps the required turn direction on the vault face '+path,async({page})=>{
  await page.setViewportSize({width:320,height:568});await page.goto(path);
  const state=await page.evaluate(()=>{
   reset();running=true;newTarget(performance.now());setStatus('Running','running');
   const first={direction:Engine.directionLabel(roundConfig.directions[0]),text:safeDirectionBeaconText.textContent,arrow:safeDirectionBeaconArrow.textContent,label:safeDirectionBeacon.getAttribute('aria-label')};
   tumblerStep=1;updateStage();
   const second={direction:Engine.directionLabel(roundConfig.directions[1]),text:safeDirectionBeaconText.textContent,arrow:safeDirectionBeaconArrow.textContent,label:safeDirectionBeacon.getAttribute('aria-label')};
   return {first,second,pointer:getComputedStyle(safeDirectionBeacon).pointerEvents};
  });
  expect(state.first.text).toBe('TURN '+state.first.direction);
  expect(state.first.arrow).toBe(state.first.direction==='LEFT'?'↺':'↻');
  expect(state.first.label).toBe('Turn '+state.first.direction.toLowerCase()+' for tumbler 1');
  expect(state.second.direction).not.toBe(state.first.direction);
  expect(state.second.text).toBe('TURN '+state.second.direction);
  expect(state.second.arrow).toBe(state.second.direction==='LEFT'?'↺':'↻');
  expect(state.second.label).toBe('Turn '+state.second.direction.toLowerCase()+' for tumbler 2');
  expect(state.pointer).toBe('none');
  await expect(page.locator('#safeDirectionBeacon')).toBeInViewport();
  const geometry=await page.evaluate(()=>{
   const beacon=safeDirectionBeacon.getBoundingClientRect(),stage=document.querySelector('.game-guide-surface-wrap').getBoundingClientRect(),board=canvas.getBoundingClientRect(),setButton=safeTapZone.getBoundingClientRect();
   return {
    insideStage:beacon.left>=stage.left&&beacon.right<=stage.right&&beacon.top>=stage.top&&beacon.bottom<=stage.bottom,
    aboveDial:beacon.bottom<=board.top+board.height*.28,
    avoidsSet:beacon.bottom<=setButton.top||beacon.top>=setButton.bottom,
    fits:document.documentElement.scrollWidth<=innerWidth+1
   };
  });
  expect(geometry).toEqual({insideStage:true,aboveDial:true,avoidsSet:true,fits:true});
 });
}
