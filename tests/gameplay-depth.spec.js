const {test,expect}=require('@playwright/test');

async function open(page,path,{countdown=false,beforeStart=null}={}){
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.clock.install({time:new Date('2026-11-13T12:00:00Z')});
  await page.route('https://**',r=>r.abort());
  await page.route('**/cloud.js',r=>r.fulfill({contentType:'text/javascript',body:'window.EarnlyCloud={ready:true,session:async()=>null};'}));
  await page.addInitScript(()=>{localStorage.setItem('arcadeOnboardingSeen','1');localStorage.setItem('arcadeSound','off');});
  await page.goto(path);
  await page.clock.pauseAt(new Date('2026-11-13T12:02:00Z'));
  if(!countdown)await page.evaluate(()=>{Arcade.countdown=fn=>fn();});
  if(beforeStart)await page.evaluate(beforeStart);
  // The phone entry screen starts from the visible board; desktop has a button.
  if(await page.locator('#startButton').isVisible())await page.locator('#startButton').click();
  else await page.locator('#surface, #game').first().click({position:{x:120,y:120}});
  if(!countdown)await page.clock.runFor(50);
  return errors;
}
async function checkFits(page,selectors){
  const result=await page.evaluate(selectors=>({width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,boxes:selectors.flatMap(q=>[...document.querySelectorAll(q)].map(el=>{const r=el.getBoundingClientRect();return {q,x:r.x,y:r.y,w:r.width,h:r.height};}))}),selectors);
  expect(result.scrollWidth).toBeLessThanOrEqual(result.width+1);
  for(const r of result.boxes){expect(r.w,r.q).toBeGreaterThan(0);expect(r.x,r.q).toBeGreaterThanOrEqual(-1);expect(r.y,r.q).toBeGreaterThanOrEqual(-1);expect(r.x+r.w,r.q).toBeLessThanOrEqual(result.width+1);expect(r.y+r.h,r.q).toBeLessThanOrEqual(result.height+1);}
  return result.boxes;
}

for(const prefix of ['/','/www/']){
  test('Shape Fit 3D pauses on background, counts three collisions and replays '+prefix,async({page})=>{
    test.setTimeout(90000);
    await page.addInitScript(()=>{Math.random=()=>.999999;});
    const errors=await open(page,prefix+'mini.html?game=shapeFit');
    await expect(page.locator('.gate-canvas')).toBeVisible();
    await expect(page.locator('.gate-lives')).toHaveAttribute('aria-label','3 lives left');
    await page.locator('#earnlyPauseButton').click();
    const before=await page.locator('.gate-game').getAttribute('data-round');
    await page.clock.runFor(12000);
    await expect(page.locator('.gate-game')).toHaveAttribute('data-round',before);
    await page.getByRole('button',{name:/Resume/}).click();
    await page.evaluate(()=>document.dispatchEvent(new Event('pause')));
    await expect(page.locator('body')).toHaveClass(/earnly-game-paused/);
    await page.getByRole('button',{name:/Resume/}).click();
    await page.evaluate(()=>{window.shapeAwards=[];Arcade.earn=(amount,label,evidence)=>shapeAwards.push({amount,evidence});});
    await page.clock.runFor(21500);
    await expect(page.locator('dialog.game-result-dialog')).toBeVisible();
    await expect(page.locator('#score')).toHaveText('0');
    await expect(page.locator('#plays')).toHaveText('2');
    expect(await page.evaluate(()=>shapeAwards)).toEqual([{amount:0,evidence:{kind:'game',game:'shapeFit',metric:0}}]);
    await page.locator('dialog.game-result-dialog').getByRole('button',{name:/Play Again/}).click();
    await expect.poll(async()=>{await page.clock.runFor(50);return page.locator('.gate-lives').getAttribute('aria-label');}).toBe('3 lives left');
    expect(errors).toEqual([]);
  });
  test('Lane Runner steering, interrupted gestures and play time survive pause '+prefix,async({page})=>{
    const errors=await open(page,prefix+'lanerunner.html');
    await page.getByRole('button',{name:'Move left',exact:true}).click();await expect(page.locator('#lanePosition')).toHaveText('LEFT LANE');
    await page.keyboard.press('ArrowRight');await expect(page.locator('#lanePosition')).toHaveText('CENTER LANE');
    await page.evaluate(()=>document.querySelector('#game').dispatchEvent(new PointerEvent('pointerdown',{pointerId:7,isPrimary:true,clientX:100,clientY:100,pointerType:'touch',button:0,bubbles:true,cancelable:true})));
    await page.evaluate(()=>document.dispatchEvent(new Event('pause')));
    const before=await page.locator('#time').textContent();await page.clock.runFor(30000);
    await page.getByRole('button',{name:'Move right',exact:true}).evaluate(el=>el.click());
    await page.keyboard.press('ArrowRight');await expect(page.locator('#lanePosition')).toHaveText('CENTER LANE');await expect(page.locator('#time')).toHaveText(before);
    await page.getByRole('button',{name:/Resume/}).click();
    await page.evaluate(()=>document.dispatchEvent(new PointerEvent('pointermove',{pointerId:7,clientX:200,clientY:100,bubbles:true,cancelable:true})));
    await expect(page.locator('#lanePosition')).toHaveText('CENTER LANE');await page.clock.runFor(1000);
    expect(Number(await page.locator('#time').textContent())).toBe(Number(before)+1);
    await expect(page.locator('#plays')).toHaveText('2');expect(errors).toEqual([]);
  });
  test('Lane Runner destination cue stays bounded to nearby active traffic '+prefix,async({page})=>{
    const errors=await open(page,prefix+'lanerunner.html');
    const left=page.locator('#laneLeft'),right=page.locator('#laneRight');
    await page.evaluate(()=>{cancelAnimationFrame(animation);animation=null;obstacles=[{lane:0,y:laneDangerStartY-1,speed:4,variant:1}];syncLaneControls();});
    await expect(left).toHaveAttribute('data-danger','false');
    await page.evaluate(()=>{obstacles[0].y=laneDangerStartY;syncLaneControls();});
    await expect(left).toHaveAttribute('data-danger','true');await expect(left).toHaveAttribute('aria-label','Move left, traffic approaching');
    await expect(right).toHaveAttribute('data-danger','false');await expect(right).toHaveAttribute('aria-label','Move right');
    await page.evaluate(()=>{lane=0;targetLane=0;obstacles=[{lane:0,y:laneDangerStartY,speed:4,variant:1}];syncLaneControls();});
    await expect(left).toBeDisabled();await expect(left).toHaveAttribute('data-danger','false');
    await page.evaluate(()=>{lane=1;targetLane=1;obstacles=[{lane:0,y:laneDangerStartY,speed:4,variant:1}];syncLaneControls();document.dispatchEvent(new Event('pause'));});
    await expect(left).toHaveAttribute('data-danger','false');
    await page.evaluate(()=>{running=false;pauseStartedAt=0;document.body.classList.remove('earnly-game-paused');syncLaneControls();});
    await expect(left).toHaveAttribute('data-danger','false');expect(errors).toEqual([]);
  });
  for(const game of ['lanerunner.html','mini.html?game=shapeFit'])test('Countdown interruption starts paused without a second play '+prefix+game,async({page})=>{
    const errors=await open(page,prefix+game,{countdown:true});
    await page.evaluate(()=>document.dispatchEvent(new Event('pause')));await page.clock.runFor(3500);
    await expect(page.locator('body')).toHaveClass(/earnly-game-paused/);await expect(page.locator('#plays')).toHaveText('2');
    await page.getByRole('button',{name:/Resume/}).click();await page.clock.runFor(100);await expect(page.locator('body')).not.toHaveClass(/earnly-game-paused/);expect(errors).toEqual([]);
  });
}

test('Shape Fit 3D fits phones and landscape, advances stages and exposes controls',async({page})=>{
  test.setTimeout(180000);
  await page.addInitScript(()=>{Math.random=()=>0;});
  const errors=await open(page,'/mini.html?game=shapeFit');
  await expect(page.locator('.gate-game')).toHaveAttribute('data-stage','0');
  await expect(page.locator('.fit-answer')).toHaveCount(0);
  const course=await page.locator('.gate-canvas').boundingBox();
  const controls=await page.locator('.gate-bottom').boundingBox();
  expect(controls.y).toBeGreaterThan(course.y+course.height*.7);
  const swipe=async(x1,x2)=>{
    await page.locator('.gate-canvas').evaluate((canvas,[from,to])=>{
      for(const [event,x] of [['pointerdown',from],['pointerup',to]])canvas.dispatchEvent(new PointerEvent(event,{pointerId:1,isPrimary:true,clientX:x,clientY:320,bubbles:true,cancelable:true}));
    },[x1,x2]);
    // The canvas fallback publishes alignment on its next animation frame.
    await page.clock.runFor(50);
  };
  await swipe(40,260);
  await expect(page.locator('.gate-game')).toHaveAttribute('data-aligned','false');
  await expect(page.locator('.gate-fit')).toHaveText('ADJUST');
  await expect(page.locator('.gate-lane')).toHaveText('RIGHT');
  await swipe(260,40);
  await expect(page.locator('.gate-game')).toHaveAttribute('data-aligned','true');
  await expect(page.locator('.gate-fit')).toHaveText('READY');
  await expect(page.locator('.gate-lane')).toHaveText('CENTER');
  await expect(page.locator('.gate-goal')).toHaveText('5');
  await page.locator('#earnlyPauseButton').click();
  for(const size of [{width:320,height:568},{width:390,height:844},{width:440,height:956},{width:844,height:390}]){
    await page.setViewportSize(size);await page.clock.runFor(50);
    const boxes=await checkFits(page,['.gate-canvas','.gate-bottom button:not([hidden])','#earnlyPauseButton','#earnlyQuitButton']);
    for(const b of boxes.filter(x=>x.q.includes('button'))){expect(b.w).toBeGreaterThanOrEqual(44);expect(b.h).toBeGreaterThanOrEqual(44);}
    const callout=await page.locator('.gate-callout').boundingBox(),screen=await page.locator('.gate-canvas').boundingBox();
    expect(callout.x).toBeGreaterThanOrEqual(screen.x);
    expect(callout.x+callout.width).toBeLessThanOrEqual(screen.x+screen.width);
    await page.screenshot({path:test.info().outputPath('gameplay-depth-shape-'+size.width+'.png')});
  }
  await page.setViewportSize({width:390,height:844});
  await page.getByRole('button',{name:/Resume/}).click();
  await page.clock.runFor(3200);
  await page.screenshot({path:test.info().outputPath('gameplay-depth-shape-active.png')});
  await page.clock.runFor(10200);
  await page.screenshot({path:test.info().outputPath('gameplay-depth-shape-star.png')});
  await page.clock.runFor(20600);
  await expect(page.locator('.gate-game')).toHaveAttribute('data-stage','1');
  await page.screenshot({path:test.info().outputPath('gameplay-depth-shape-flow.png')});
  await page.locator('#earnlyPauseButton').click();
  expect(errors).toEqual([]);
});
test('Shape Fit 3D uses actual rotation and shape geometry rather than answer choices',async({page})=>{
  test.setTimeout(90000);
  await page.addInitScript(()=>{Math.random=()=>.5;});
  const errors=await open(page,'/mini.html?game=shapeFit');
  await expect(page.locator('.gate-game')).toHaveAttribute('data-shape','Corner');
  await page.getByRole('button',{name:'Rotate clockwise'}).click();
  await page.clock.runFor(5250);
  await expect(page.locator('.gate-celebration')).toHaveClass(/gate-celebrate/);
  await expect(page.locator('.gate-celebration-title')).toContainText(/FIT|BEST/);
  await page.clock.runFor(350);
  await expect(page.locator('#score')).toHaveText('1');
  await expect(page.locator('.gate-combo')).toHaveText('1');
  await expect(page.locator('.gate-goal')).toHaveText('4');
  await expect(page.locator('.gate-lives')).toHaveAttribute('aria-label','3 lives left');
  const canvas=page.locator('.gate-canvas'),box=await canvas.boundingBox();
  await page.mouse.move(box.x+box.width*.3,box.y+box.height*.65);
  await page.mouse.down();await page.mouse.move(box.x+box.width*.3,box.y+box.height*.3,{steps:4});await page.mouse.up();
  await page.clock.runFor(5600);
  await expect(page.locator('#score')).toHaveText('2');
  await page.evaluate(()=>document.activeElement?.blur());
  await page.keyboard.press('Space');
  await expect(page.locator('.gate-game')).not.toHaveAttribute('data-shape','Corner');
  // The tutorial Star has a forgiving opening: a centered Bar also fits.
  // Its horizontal projection at the rightmost lane exceeds the star cutout.
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await page.clock.runFor(5600);
  await expect(page.locator('.gate-lives')).toHaveAttribute('aria-label','2 lives left');
  expect(errors).toEqual([]);
});
test('Shape Fit remains playable and settles its run when WebGL creation fails',async({page})=>{
  test.setTimeout(90000);
  await page.addInitScript(()=>{
    Math.random=()=>.999999;
    const getContext=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(kind,...args){
      if(kind==='webgl'||kind==='webgl2'||kind==='experimental-webgl')return null;
      return getContext.call(this,kind,...args);
    };
  });
  const errors=await open(page,'/www/mini.html?game=shapeFit');
  await expect(page.locator('.gate-fallback')).toBeVisible();
  await expect(page.locator('.gate-canvas')).toHaveAttribute('aria-label','Low graphics gate course');
  const pixel=await page.locator('.gate-canvas').evaluate(el=>[...el.getContext('2d').getImageData(10,10,1,1).data]);
  expect(pixel[3]).toBe(255);
  await page.screenshot({path:test.info().outputPath('gameplay-depth-shape-fallback.png')});
  // Verify low-graphics painting does not run at full animation-frame rate,
  // while the unchanged full-length flight still resolves all three misses.
  await page.locator('.gate-canvas').evaluate(el=>{
    const ctx=el.getContext('2d'),setTransform=ctx.setTransform.bind(ctx);
    window.shapeFallbackPaints=0;
    window.shapeFallbackBlurDraws=0;
    ctx.setTransform=(...args)=>{window.shapeFallbackPaints++;return setTransform(...args);};
    // Software Canvas2D blur can allocate large temporary surfaces in WebKit.
    // Count actual blurred fill/stroke operations, not just property assignments.
    for(const method of ['fill','stroke','fillRect','strokeRect','fillText']){
      const draw=ctx[method].bind(ctx);
      ctx[method]=(...args)=>{if(ctx.shadowBlur>0)window.shapeFallbackBlurDraws++;return draw(...args);};
    }
  });
  await page.clock.runFor(21500);
  await expect(page.locator('dialog.game-result-dialog')).toBeVisible();
  await expect(page.locator('#score')).toHaveText('0');
  const paints=await page.evaluate(()=>window.shapeFallbackPaints);
  expect(paints).toBeGreaterThan(100);
  expect(paints).toBeLessThanOrEqual(680);
  expect(await page.evaluate(()=>window.shapeFallbackBlurDraws)).toBe(0);
  await page.locator('dialog.game-result-dialog').getByRole('button',{name:/Play Again/}).click();
  await expect(page.locator('.gate-fallback')).toBeVisible();
  expect(errors).toEqual([]);
});
test('Shape Fit 3D renders Overdrive after repeated real fits in an accelerated visual fixture',async({page})=>{
  test.setTimeout(180000);
  const errors=await open(page,'/mini.html?game=shapeFit',{beforeStart:()=>{
    const original=ShapeFitRules.gate;
    ShapeFitRules.gate=(score,random,previous)=>{
      const g=original(score,()=>0,previous);
      return {...g,shapeIndex:0,rotation:[0,0,0],offset:0,opening:['-1,0','0,0','1,0'],moving:false,rotating:false,pair:false,distance:8,speed:5.8};
    };
  }});
  for(let score=0;score<25;score++){
    if(score>=5&&score%3===0){
      let current=await page.locator('.gate-game').getAttribute('data-shape');
      for(let wait=0;current!=='Star'&&wait<20;wait++){
        await page.clock.runFor(50);
        current=await page.locator('.gate-game').getAttribute('data-shape');
      }
      expect(current,'the next gate is active before switching').toBe('Star');
      await page.getByRole('button',{name:/Switch shape/}).click();
      await expect(page.locator('.gate-game')).toHaveAttribute('data-shape','Bar');
    }
    let observed=Number(await page.locator('#score').textContent());
    for(let wait=0;observed===score&&wait<19;wait++){
      await page.clock.runFor(wait===0?900:100);
      observed=Number(await page.locator('#score').textContent());
    }
    expect(observed,'one real gate fit per obstacle, including stage milestones').toBe(score+1);
  }
  await expect(page.locator('.gate-game')).toHaveAttribute('data-stage','3');
  await page.setViewportSize({width:390,height:844});
  await page.screenshot({path:test.info().outputPath('gameplay-depth-shape-overdrive.png')});
  await page.locator('#earnlyPauseButton').click();
  expect(errors).toEqual([]);
});
test('Lane Runner perspective road and steering fit phones and landscape',async({page})=>{
  const errors=await open(page,'/lanerunner.html');
  await page.evaluate(()=>{obstacles=[{lane:0,y:180,speed:4,variant:2},{lane:2,y:300,speed:4,variant:3}];draw();});
  await page.locator('#earnlyPauseButton').click();
  for(const size of [{width:320,height:568},{width:390,height:844},{width:440,height:956},{width:844,height:390}]){
    await page.setViewportSize(size);await page.clock.runFor(50);
    const boxes=await checkFits(page,['#game','#laneLeft','#laneRight','#earnlyPauseButton','#earnlyQuitButton']);
    expect(boxes[0].h).toBeGreaterThan(250);for(const b of boxes.slice(1)){expect(b.w).toBeGreaterThanOrEqual(44);expect(b.h).toBeGreaterThanOrEqual(44);}
    const labels=await page.locator('.game-meta .meta-pill, #gameStatus').evaluateAll(nodes=>nodes.map(el=>({text:el.textContent,font:parseFloat(getComputedStyle(el).fontSize),width:el.clientWidth,scroll:el.scrollWidth})));
    for(const label of labels){expect(label.font,label.text).toBeGreaterThanOrEqual(11);expect(label.scroll,label.text).toBeLessThanOrEqual(label.width+1);}
    await page.screenshot({path:test.info().outputPath('gameplay-depth-lane-'+size.width+'.png')});
  }
  expect(errors).toEqual([]);
});
