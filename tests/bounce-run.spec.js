const {test,expect}=require('@playwright/test');
async function open(page,path='/mini.html?game=bounceRun'){
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{localStorage.setItem('arcadeOnboardingSeen','1');});
  await page.route('https://**',route=>route.abort());
  await page.route('**/bounce-run-engine.js*',async route=>{
    const response=await route.fetch();
    await route.fulfill({response,body:await response.text()+`;const originalBounceCreate=BounceRunEngine.create;BounceRunEngine.create=(...args)=>{
      const engine=originalBounceCreate(...args);
      // Isolate controls/rewards from random waves before the first frame.
      // Actual generated-wave reachability is covered by test-bounce-run.cjs.
      engine.state.wait=Number.MAX_SAFE_INTEGER;
      window.testBounce=engine;
      return engine;
    };`});
  });
  await page.goto(path);
  await page.evaluate(()=>{Arcade.countdown=fn=>fn();});
  const start=page.locator('#startButton');
  if(await start.isVisible())await start.click();
  else await page.locator('#surface').tap({position:{x:120,y:120}});
  await expect(page.locator('#surface canvas')).toBeVisible();
  await expect.poll(()=>page.evaluate(()=>window.testBounce?.state.ticks||0)).toBeGreaterThan(0);
  return errors;
}
for(const path of ['/mini.html?game=bounceRun','/www/mini.html?game=bounceRun']){
 test('Bounce Run opens with a fast, immediately visible course '+path,async({page})=>{
  const errors=await open(page,path);
  const start=await page.evaluate(()=>({
    speed:testBounce.state.speed,
    wait:testBounce.state.wait,
    initial:BounceRunEngine.speedFor(0),
    afterFive:BounceRunEngine.speedFor(5),
    afterTen:BounceRunEngine.speedFor(10)
  }));
  expect(start.speed).toBe(3.25);
  expect(start.initial).toBe(3.25);
  expect(start.wait).toBeGreaterThan(0);
  expect(start.afterFive).toBeGreaterThan(start.initial);
  expect(start.afterTen).toBeGreaterThan(start.afterFive);
  // The Playwright fixture holds hazards back for controls tests; briefly
  // permit a real physics wave and assert that it uses the launch pace.
  await page.evaluate(()=>{testBounce.state.wait=1;});
  await expect.poll(()=>page.evaluate(()=>testBounce.state.obstacles.length)).toBeGreaterThan(0);
  const waveSpeed=await page.evaluate(()=>testBounce.state.obstacles[0].speed);
  expect(waveSpeed).toBe(3.25);
  expect(errors).toEqual([]);
 });
}
test('Bounce Run HUD and motion preferences avoid frame-by-frame DOM and storage work',async({page})=>{
 const errors=await open(page);
 await page.evaluate(()=>{
   window.hudMutations=0;window.motionReads=0;
   const observer=new MutationObserver(records=>window.hudMutations+=records.length);
   for(const id of ['score','secondary','rewardPreview'])observer.observe(document.getElementById(id),{childList:true,characterData:true,subtree:true});
   const read=Arcade.reducedMotionEnabled;
   Arcade.reducedMotionEnabled=()=>{motionReads++;return read();};
 });
 const before=await page.evaluate(()=>testBounce.state.distance);
 await page.waitForTimeout(1000);
 const result=await page.evaluate(()=>({mutations:hudMutations,reads:motionReads,distance:testBounce.state.distance}));
 expect(result.distance).toBeGreaterThan(before);
 expect(result.mutations).toBeGreaterThan(0);expect(result.mutations).toBeLessThan(35);
 expect(result.reads).toBeGreaterThan(0);expect(result.reads).toBeLessThanOrEqual(6);
 expect(errors).toEqual([]);
});
for(const setting of ['off','on'])test('Bounce Run honors explicit motion setting '+setting+' over the system preference',async({page})=>{
 await page.emulateMedia({reducedMotion:setting==='off'?'reduce':'no-preference'});
 await page.addInitScript(value=>localStorage.setItem('arcadeReducedMotion',value),setting);
 const errors=await open(page);
 await page.evaluate(()=>{testBounce.step=()=>{};Object.assign(testBounce.state,{travel:0,y:349,vy:0});});
 await page.waitForTimeout(100);
 const sample=()=>page.evaluate(()=>Array.from(document.querySelector('#surface canvas').getContext('2d').getImageData(60,320,80,35).data));
 const before=await sample();
 await page.evaluate(()=>{testBounce.state.travel=20;});await page.waitForTimeout(100);
 if(setting==='off')expect(await sample()).not.toEqual(before);
 else expect(await sample()).toEqual(before);
 expect(errors).toEqual([]);
});
for(const path of ['/mini.html?game=bounceRun','/www/mini.html?game=bounceRun']){
 test('Bounce Run one tap jumps, pauses safely, and preserves result rewards '+path,async({page})=>{
  const errors=await open(page,path);
  expect(await page.evaluate(()=>testBounce.state.alive)).toBe(true);
  expect(await page.evaluate(()=>testBounce.state.jumps)).toBe(0);
  if(test.info().project.name==='mobile-webkit')await page.locator('#surface canvas').tap();
  else await page.locator('#surface canvas').click();
  await expect.poll(()=>page.evaluate(()=>testBounce.state.jumps)).toBe(1);
  await expect.poll(()=>page.evaluate(()=>testBounce.state.lands)).toBe(1);
  await page.keyboard.press('ArrowUp');
  await expect.poll(()=>page.evaluate(()=>testBounce.state.jumps)).toBe(2);
  await page.locator('#earnlyPauseButton').click();
  const ticks=await page.evaluate(()=>testBounce.state.ticks);
  const travel=await page.evaluate(()=>testBounce.state.travel);
  await page.waitForTimeout(300);
  expect(await page.evaluate(()=>testBounce.state.ticks)).toBe(ticks);
  expect(await page.evaluate(()=>testBounce.state.travel)).toBe(travel);
  await page.getByRole('button',{name:/Resume/}).click();
  await expect.poll(()=>page.evaluate(()=>testBounce.state.ticks)).toBeGreaterThan(ticks);
  await expect(page.locator('dialog.game-result-dialog')).toBeHidden();
  expect(await page.evaluate(()=>testBounce.state.alive)).toBe(true);
  await page.evaluate(()=>{
    window.bounceAward=null;Arcade.earn=(amount,label,evidence)=>window.bounceAward={amount,label,evidence};
    Object.assign(testBounce.state,{y:349,vy:0,buffer:0,distance:430,obstacles:[{x:80,w:20,speed:1}]});
  });
  const dialog=page.locator('dialog.game-result-dialog');await expect(dialog).toBeVisible();
  await expect(dialog.locator('.result-tip')).toContainText('A close pair takes one jump');
  await expect(dialog.locator('.result-outcome')).not.toBeEmpty();
  expect(await page.evaluate(()=>bounceAward)).toEqual({amount:20,label:'Bounce Run',evidence:{kind:'game',game:'bounceRun',metric:430}});
  const stopped=await page.evaluate(()=>testBounce.state.ticks);await page.waitForTimeout(150);
  expect(await page.evaluate(()=>testBounce.state.ticks)).toBe(stopped);
  await dialog.getByRole('button',{name:/Play Again/}).click();
  await expect.poll(()=>page.evaluate(()=>testBounce.state.alive)).toBe(true);
  expect(await page.evaluate(()=>testBounce.state.cleared)).toBe(0);
  expect(await page.evaluate(()=>testBounce.state.travel)).toBeLessThan(10);
  await page.locator('#earnlyQuitButton').click();
  await page.locator('.earnly-quit-dialog [data-quit]').click();
  await expect(page).toHaveURL(/games.html/);
  expect(errors).toEqual([]);
 });
}
for(const path of ['/mini.html?game=bounceRun','/www/mini.html?game=bounceRun']){
 test('Bounce Run cleared crystal remains drawn behind the ball '+path,async({page})=>{
  const errors=await open(page,path);
  await page.evaluate(()=>{
    Object.assign(testBounce.state,{y:250,vy:0,obstacles:[{x:51,w:20,speed:2}],wait:10000});
    const step=testBounce.step;let cleared=false;
    testBounce.step=()=>{if(!cleared){step();cleared=testBounce.state.cleared===1;}};
  });
  await expect.poll(()=>page.evaluate(()=>testBounce.state.cleared)).toBe(1);
  expect(await page.evaluate(()=>{
    const o=testBounce.state.obstacles[0];
    if(!o?.passed)return false;
    const pixels=document.querySelector('#surface canvas').getContext('2d').getImageData(0,340,150,1).data;
    let red=0;for(let i=0;i<pixels.length;i+=4)if(pixels[i]>pixels[i+1]*1.5&&pixels[i]>pixels[i+2])red++;
    return o.x+o.w<70&&red>=o.w*.6;
  })).toBe(true);
  await page.screenshot({path:test.info().outputPath('bounce-run-passed-crystal.png')});
  expect(errors).toEqual([]);
 });
}
for(const motion of ['reduce','no-preference'])test('Bounce Run rolling and track follow course travel '+motion,async({page})=>{
 await page.emulateMedia({reducedMotion:motion});
 const errors=await open(page);
 await page.evaluate(()=>{testBounce.step=()=>{};Object.assign(testBounce.state,{travel:0,y:349,vy:0});});
 await page.waitForTimeout(100);
 const sample=()=>page.evaluate(()=>{
   const ctx=document.querySelector('#surface canvas').getContext('2d');
   return {track:Array.from(ctx.getImageData(0,360,360,16).data),ball:Array.from(ctx.getImageData(70,335,8,8).data)};
 });
 const before=await sample();
 await page.evaluate(()=>{testBounce.state.travel=11;});await page.waitForTimeout(100);
 const after=await sample();
 if(motion==='reduce')expect(after).toEqual(before);
 else{expect(after.track).not.toEqual(before.track);expect(after.ball).not.toEqual(before.ball);}
 await page.screenshot({path:test.info().outputPath('bounce-run-rolling-'+motion+'.png')});
 expect(errors).toEqual([]);
});
for(const motion of ['reduce','no-preference'])test('Bounce Run leap travels forward while course HUD stays steady '+motion,async({page})=>{
 await page.emulateMedia({reducedMotion:motion});
 const errors=await open(page);
 await page.evaluate(()=>{testBounce.step=()=>{};Object.assign(testBounce.state,{travel:0,y:349,vy:0,obstacles:[]});});
 await page.waitForTimeout(100);
 const sample=()=>page.evaluate(()=>{
   const ctx=document.querySelector('#surface canvas').getContext('2d'),pixels=ctx.getImageData(40,190,120,165).data;
   let total=0,x=0,y=0;
   for(let i=0;i<pixels.length;i+=4){
     const [r,g,b]=pixels.slice(i,i+3);
     if(r>210&&g>100&&g<200&&b<120){total++;x+=40+(i/4)%120;y+=190+Math.floor(i/4/120);}
   }
   return {x:x/total,y:y/total,total,hud:Array.from(ctx.getImageData(14,14,182,60).data)};
 });
 const grounded=await sample();expect(grounded.total).toBeGreaterThan(15);
 await page.screenshot({path:test.info().outputPath('bounce-run-camera-ground-'+motion+'.png')});
 await page.evaluate(()=>{testBounce.state.y=259;});await page.waitForTimeout(100);
 const airborne=await sample();expect(airborne.total).toBeGreaterThan(15);
 expect(grounded.y-airborne.y).toBeGreaterThan(80);
 if(motion==='reduce')expect(Math.abs(airborne.x-grounded.x)).toBeLessThan(2);
 else expect(airborne.x-grounded.x).toBeGreaterThan(15);
 expect(airborne.hud).toEqual(grounded.hud);
 await page.screenshot({path:test.info().outputPath('bounce-run-camera-leap-'+motion+'.png')});
 expect(errors).toEqual([]);
});
for(const motion of ['reduce','no-preference'])test('Bounce Run landscape and reachable double preview '+motion,async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.emulateMedia({reducedMotion:motion});
 const errors=await open(page);
 await page.evaluate(()=>{
  Object.assign(testBounce.state,{cleared:12,distance:200,wait:10000});
  const w=BounceRunEngine.wave(12,()=>.1);testBounce.state.obstacles=w.obstacles.map(o=>({...o,x:o.x-140}));
 });
 await page.waitForTimeout(100);
 const canvas=page.locator('#surface canvas'),box=await canvas.boundingBox();
 expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(391);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 await page.screenshot({path:test.info().outputPath('bounce-run-'+motion+'.png')});
 expect(errors).toEqual([]);
});

for(const height of [640,740])test('Bounce Run phone controls stay below the jump area at '+height,async({page})=>{
 await page.setViewportSize({width:390,height});
 const errors=await open(page);
 const jump=page.locator('.bounce-tap-zone');
 const pause=page.locator('.bounce-session-controls #earnlyPauseButton');
 const quit=page.locator('.bounce-session-controls #earnlyQuitButton');
 await expect(jump).toBeVisible();await expect(pause).toBeVisible();await expect(quit).toBeVisible();
 expect(await jump.evaluate(el=>getComputedStyle(el).webkitUserSelect||getComputedStyle(el).userSelect)).toBe('none');
 // macOS WebKit emulates an iPhone viewport but has no iOS callout API.
 if(await page.evaluate(()=>CSS.supports('-webkit-touch-callout','none'))){
   expect(await jump.locator('small').evaluate(el=>getComputedStyle(el).getPropertyValue('-webkit-touch-callout'))).toBe('none');
 }
 expect(await jump.evaluate(el=>{
   const menu=new Event('contextmenu',{bubbles:true,cancelable:true});el.dispatchEvent(menu);return menu.defaultPrevented;
 })).toBe(true);
 const j=await jump.boundingBox(),p=await pause.boundingBox(),q=await quit.boundingBox();
 expect(p.y).toBeGreaterThanOrEqual(j.y+j.height+4);
 expect(q.y).toBeGreaterThanOrEqual(j.y+j.height+4);
 expect(p.y+p.height).toBeLessThanOrEqual(height);
 expect(q.x).toBeGreaterThanOrEqual(p.x+p.width+4);
 const leaderboard=page.locator('#earnlyCompactLeaderboard');
 await expect(leaderboard).toBeVisible();
 const board=await leaderboard.boundingBox();
 expect(board.y).toBeGreaterThanOrEqual(p.y+p.height+4);
 await pause.click();await page.getByRole('button',{name:/Resume/}).click();
 await page.screenshot({path:test.info().outputPath('bounce-run-phone-'+height+'.png')});
 expect(errors).toEqual([]);
});


for(const path of ['/mini.html?game=bounceRun','/www/mini.html?game=bounceRun']){
 test('Bounce Run scrolls 10 real-format scores beneath its controls without jumping '+path,async({page})=>{
  await page.setViewportSize({width:390,height:844});
  const errors=await open(page,path);
  await page.evaluate(()=>{
   window.EarnlyCloud={
    ...(window.EarnlyCloud||{}),
    leaderboard:async(game,limit)=>({
     ok:true,game,label:'distance',
     entries:Array.from({length:10},(_,index)=>({
      rank:index+1,username:'test_runner_'+(index+1),
      score:1000-index*75,avatar:'⚪'
     })).slice(0,limit)
    })
   };
   window.dispatchEvent(new Event('earnly-leaderboard-updated'));
  });
  const card=page.locator('#earnlyCompactLeaderboard');
  const list=card.locator('.compact-leaderboard-list');
  await expect(card).toBeVisible();
  await expect(card.locator('.compact-leaderboard-row')).toHaveCount(10);
  await expect(card.locator('.compact-leaderboard-target')).toContainText('Beat #10');
  const controls=await page.locator('.bounce-session-controls').boundingBox();
  const cardBounds=await card.boundingBox();
  expect(cardBounds.y).toBeGreaterThanOrEqual(controls.y+controls.height+4);
  const before=await page.evaluate(()=>testBounce.state.jumps);
  await card.locator('.compact-leaderboard-target').click();
  expect(await page.evaluate(()=>testBounce.state.jumps)).toBe(before);
  const scroll=await list.evaluate(el=>{
   const scrollable=el.scrollHeight>el.clientHeight;
   el.scrollTop=el.scrollHeight;
   return {scrollable,scrollTop:el.scrollTop,touchAction:getComputedStyle(el).touchAction};
  });
  expect(scroll.scrollable).toBe(true);
  expect(scroll.scrollTop).toBeGreaterThan(0);
  expect(scroll.touchAction).toBe('pan-y');
  expect(errors).toEqual([]);
 });
}

for(const path of ['/mini.html?game=bounceRun','/www/mini.html?game=bounceRun']){
 test('Bounce Run previews an approaching hazard and hides the cue while paused '+path,async({page})=>{
  await page.setViewportSize({width:390,height:844});
  const errors=await open(page,path);
  await page.evaluate(()=>{
    testBounce.step=()=>{};
    Object.assign(testBounce.state,{y:349,vy:0,travel:0,wait:10000,obstacles:[{x:390,w:20,speed:3.25}]});
  });
  const cuePixels=()=>page.evaluate(()=>{
    const pixels=document.querySelector('#surface canvas').getContext('2d').getImageData(300,276,55,44).data;
    let red=0;
    for(let i=0;i<pixels.length;i+=4)if(pixels[i]>110&&pixels[i]>pixels[i+1]*1.35&&pixels[i]>pixels[i+2]*1.15)red++;
    return red;
  });
  await expect.poll(cuePixels).toBeGreaterThan(70);
  await page.locator('#earnlyPauseButton').click();
  await expect.poll(cuePixels).toBeLessThan(20);
  await page.getByRole('button',{name:/Resume/}).click();
  await expect.poll(cuePixels).toBeGreaterThan(70);
  await page.evaluate(()=>{testBounce.state.obstacles[0].x=260;});
  await expect.poll(cuePixels).toBeLessThan(20);
  expect(errors).toEqual([]);
 });
}
