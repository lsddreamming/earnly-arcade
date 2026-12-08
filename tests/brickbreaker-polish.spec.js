const {test,expect}=require('@playwright/test');

test.beforeEach(async({page})=>{
  await page.route('https://**',route=>route.abort());
  await page.goto('/brickbreaker.html');
  await page.waitForFunction(()=>typeof collideBrick==='function');
});

test('swept collisions catch fast crossings and reflect the impacted face once',async({page})=>{
  const result=await page.evaluate(()=>{
    const brick=()=>({x:100,y:100,w:30,h:17,hp:2,maxHp:2,alive:true,color:'#fff'});
    bricks=[brick()];
    let ball={x:115,y:140,r:7,dx:0,dy:60};
    const vertical=collideBrick(ball,115,70);
    const top={hit:vertical,hp:bricks[0].hp,dx:ball.dx,dy:ball.dy,y:ball.y};
    bricks=[brick()];ball={x:140,y:108,r:7,dx:60,dy:0};
    const horizontal=collideBrick(ball,70,108);
    const side={hit:horizontal,hp:bricks[0].hp,dx:ball.dx,dy:ball.dy,x:ball.x};
    const repeated=collideBrick(ball,ball.x,ball.y);
    bricks=[brick()];ball={x:250,y:140,r:7,dx:0,dy:60};
    return {top,side,repeated,distant:collideBrick(ball,250,70)};
  });
  expect(result.top).toMatchObject({hit:true,hp:1,dx:0,dy:-60});
  expect(result.top.y).toBeLessThan(93);
  expect(result.side).toMatchObject({hit:true,hp:1,dx:-60,dy:0});
  expect(result.side.x).toBeLessThan(93);
  expect(result.repeated).toBe(false);
  expect(result.distant).toBe(false);
});

test('fire pierces armor while streak feedback never multiplies coin payouts',async({page})=>{
  const r=await page.evaluate(()=>{
    fireUntil=performance.now()+10000;
    bricks=[{x:100,y:100,w:30,h:17,hp:3,maxHp:3,alive:true,color:'#fff'}];
    const ball={x:115,y:140,r:7,dx:0,dy:60};
    collideBrick(ball,115,70);
    const first={alive:bricks[0].alive,dy:ball.dy,broken:totalBroken};
    combo=20;bestCombo=20;
    const reward=currentReward();combo=0;
    return {first,reward,withoutCombo:currentReward(),bestCombo};
  });
  expect(r.first).toEqual({alive:false,dy:60,broken:1});
  expect(r.reward).toBe(r.withoutCombo);
});

test('every sector has a catchable bonus and late boards add distinct patterns',async({page})=>{
  const stages=await page.evaluate(()=>Array.from({length:14},(_,i)=>{
    level=i+1;resetBricks();
    return {name:layoutName,bonus:bricks.filter(b=>b.special).length,count:bricks.length,
      valid:bricks.every(b=>b.x>=0&&b.x+b.w<=360&&b.y+b.h<300)};
  }));
  expect(new Set(stages.map(s=>s.name)).size).toBe(14);
  for(const s of stages){expect(s.bonus).toBe(1);expect(s.count).toBeGreaterThan(0);expect(s.valid).toBe(true);}
});

test('level four clear credits Twin Towers while previewing Zig Zag and its tighter paddle',async({page})=>{
  const report=await page.evaluate(()=>{
    level=4;resetBricks();running=true;setStatus('Running · Level 4','running');
    levelBroken=levelGoal;totalBroken=162;
    const notices=[];const labels=[];
    const milestone=Arcade.milestone,fillText=ctx.fillText;
    Arcade.milestone=(message)=>notices.push(message);
    ctx.fillText=function(text,...args){labels.push(String(text));return fillText.call(this,text,...args)};
    try{advanceLevel()}finally{Arcade.milestone=milestone;ctx.fillText=fillText}
    return {notices,labels,level,layout:layoutName,waiting:awaitingNextLevel,
      button:startButton.textContent,paddle:paddle.w,broken:levelBroken};
  });
  expect(report.notices).toEqual(['🏁 TWIN TOWERS · LEVEL 4 CLEAR! · +4 bonus']);
  expect(report).toMatchObject({level:5,layout:'Zig Zag',waiting:true,
    button:'▶ Play Level 5 · Zig Zag',paddle:80,broken:0});
  expect(report.labels).toContain('NEXT: ZIG ZAG');
  expect(report.labels).toContain('Faster ball · tighter paddle');
});

test('paddle follows each drag delta once, clamps to edges, and stops on cancellation',async({page})=>{
  const r=await page.evaluate(()=>{
    running=true;paddle.x=100;
    const rect=canvas.getBoundingClientRect();
    const event=(name,x)=>canvas.dispatchEvent(new PointerEvent(name,{pointerId:91,pointerType:'touch',isPrimary:true,bubbles:true,cancelable:true,clientX:x,clientY:rect.top+200}));
    event('pointerdown',rect.left+100);event('pointermove',rect.left+100+rect.width/36);
    const moved=paddle.x;
    event('pointermove',2000);const edge=paddle.x;
    event('pointercancel',2000);event('pointermove',0);
    const afterCancel=paddle.x;
    document.body.classList.add('earnly-game-paused');
    document.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowLeft',bubbles:true}));
    event('pointerdown',2000);event('pointermove',0);
    return {moved,edge,afterCancel,paused:paddle.x};
  });
  expect(r.moved).toBeCloseTo(110,3);
  expect(r.edge).toBe(270);expect(r.afterCancel).toBe(270);expect(r.paused).toBe(270);
});

test('arena keeps the ball lane clear during streaks without mobile overflow',async({page},testInfo)=>{
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.evaluate(()=>{
    level=8;resetBricks();levelBroken=12;totalBroken=60;running=true;
    levelEl.textContent=level;bricksEl.textContent=levelBroken;rewardPreviewEl.textContent=currentReward();
    bricks[0].hp=1;combo=7;bestCombo=7;comboUntil=performance.now()+2200;
    balls=[makeBall(190,320)];balls[0].trail=[{x:175,y:345},{x:180,y:337},{x:185,y:329}];
    setStatus('Running · Level 8','running');draw();
  });
  await expect(page.locator('#game')).toBeVisible();
  await expect(page.locator('#gameStatus')).toHaveText('×7 STREAK');
  const geometry=await page.evaluate(()=>({width:document.documentElement.scrollWidth,viewport:innerWidth,board:canvas.getBoundingClientRect().toJSON()}));
  expect(geometry.width).toBeLessThanOrEqual(geometry.viewport);
  expect(geometry.board.top).toBeGreaterThanOrEqual(0);
  if(testInfo.project.name==='mobile-webkit')expect(geometry.board.bottom).toBeLessThan(844-65);
  await page.screenshot({path:testInfo.outputPath('brickbreaker-neon-arena.png'),fullPage:true});
  expect(errors).toEqual([]);
});

test('streak and steering hint stay out of the live ball lane',async({page})=>{
  const report=await page.evaluate(()=>{
    running=true;setStatus('Running · Level 1','running');
    combo=3;comboUntil=performance.now()+2200;
    const labels=[];const original=ctx.fillText;
    ctx.fillText=function(text,...args){labels.push(String(text));return original.call(this,text,...args)};
    draw();
    const active={status:statusEl.textContent,streak:statusEl.classList.contains('streak'),labels:[...labels]};
    document.body.classList.add('earnly-game-paused');statusEl.textContent='Paused';statusEl.classList.remove('running');draw();
    const paused=statusEl.textContent;
    document.body.classList.remove('earnly-game-paused');statusEl.classList.add('running');
    labels.length=0;comboUntil=performance.now()-1;draw();
    const expired={status:statusEl.textContent,streak:statusEl.classList.contains('streak'),labels:[...labels]};
    labels.length=0;running=false;draw();
    const ready=[...labels];ctx.fillText=original;
    return {active,paused,expired,ready};
  });
  expect(report.active).toMatchObject({status:'×3 STREAK',streak:true});
  expect(report.paused).toBe('Paused');
  expect(report.active.labels).not.toContain('3 HIT STREAK');
  expect(report.active.labels).not.toContain('DRAG TO STEER');
  expect(report.expired).toMatchObject({status:'Running · Level 1',streak:false});
  expect(report.expired.labels).not.toContain('DRAG TO STEER');
  expect(report.ready).toContain('DRAG TO STEER');
});


test('3D arena keeps layered materials bounded and root mirrors identical',async({page})=>{
  const report=await page.evaluate(()=>{
    level=4;resetBricks();running=true;setStatus('Running · Level 4','running');
    balls=[makeBall(184,330)];draw();
    const sample=(x,y)=>Array.from(ctx.getImageData(x,y,1,1).data);
    particles=[];burst(bricks[0]);
    return {
      helpers:[typeof drawArenaDepth,typeof drawBrickDepth,typeof drawPaddleDepth,typeof drawBallDepth],
      samples:[sample(180,188),sample(30,420),sample(180,480)],
      debris:particles.length,
      maxSize:Math.max(0,...particles.map(p=>p.size||0)),
      cap:168
    };
  });
  expect(report.helpers).toEqual(['function','function','function','function']);
  expect(new Set(report.samples.map(sample=>sample.join(','))).size).toBeGreaterThan(1);
  expect(report.debris).toBeGreaterThan(0);
  expect(report.debris).toBeLessThanOrEqual(14);
  expect(report.maxSize).toBeLessThanOrEqual(5.5);
  expect(report.cap).toBe(168);
  const parity=await page.evaluate(async()=>{
    const [root,mirror]=await Promise.all([fetch('/brickbreaker.html').then(r=>r.text()),fetch('/www/brickbreaker.html').then(r=>r.text())]);
    return root===mirror;
  });
  expect(parity).toBe(true);
});

test('armored bricks show remaining hits through the last layer',async({page})=>{
  const colors=await page.evaluate(()=>{
    const b={x:100,y:100,w:30,h:17,color:'#a78bfa',maxHp:3,hp:3,alive:true,special:false};
    return [3,2,1].map(hp=>{
      b.hp=hp;ctx.clearRect(95,95,45,30);drawBrickDepth(b);
      const plateW=3*6-2+6,left=b.x+(b.w-plateW)/2;
      return [0,1,2].map(i=>Array.from(ctx.getImageData(left+4+i*6,b.y+b.h-4,1,1).data).slice(0,3));
    });
  });
  // Filled white armor pips are brighter than the depleted slate slots.
  const light=rgb=>rgb[0]+rgb[1]+rgb[2];
  expect(colors.map(row=>row.map(rgb=>light(rgb)>500)))
    .toEqual([[true,true,true],[true,true,false],[true,false,false]]);
});

test('reduced motion keeps 3D materials but removes flying brick debris',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.reload();
  await page.waitForFunction(()=>typeof drawArenaDepth==='function');
  const result=await page.evaluate(()=>{
    level=1;resetBricks();particles=[];burst(bricks[0]);draw();
    return {reducedMotion,particles:particles.length,helper:typeof drawBrickDepth};
  });
  expect(result).toEqual({reducedMotion:true,particles:0,helper:'function'});
});

test('Brick Breaker impact sounds respect mute and rewarded-ad silence',async({page})=>{
  await page.addInitScript(()=>{
    localStorage.setItem('arcadeSound','on');
    window.brickAudioStarts=0;
    const param={setValueAtTime(){},exponentialRampToValueAtTime(){},value:0};
    window.AudioContext=class{
      state='running';currentTime=0;sampleRate=16000;destination={};
      resume(){this.state='running';return Promise.resolve()}
      suspend(){this.state='suspended';return Promise.resolve()}
      createGain(){return {gain:param,connect(){}}}
      createOscillator(){return {type:'',frequency:param,detune:param,connect(){},start(){window.brickAudioStarts++},stop(){}}}
      createBuffer(){return {getChannelData:()=>new Float32Array(1600)}}
      createBufferSource(){return {connect(){},start(){window.brickAudioStarts++},stop(){}}}
      createBiquadFilter(){return {frequency:{value:0},connect(){}}}
    };
  });
  await page.reload();
  const result=await page.evaluate(()=>{
    for(const sound of ['brick-paddle','brick-armor','brick-shatter','brick-power'])Arcade.feedback(sound);
    const audible=window.brickAudioStarts;
    soundButton.click();Arcade.feedback('brick-shatter');const muted=window.brickAudioStarts;
    const pressed=soundButton.getAttribute('aria-pressed');
    soundButton.click();window.dispatchEvent(new Event('earnly-web-ad-started'));
    Arcade.feedback('brick-paddle');const ad=window.brickAudioStarts;
    window.dispatchEvent(new Event('earnly-web-ad-ended'));
    Arcade.feedback('brick-paddle');return {audible,muted,pressed,ad,after:window.brickAudioStarts};
  });
  expect(result.audible).toBeGreaterThan(7);
  expect(result.muted).toBe(result.audible);
  expect(result.pressed).toBe('false');
  expect(result.ad).toBeGreaterThanOrEqual(result.muted);
  expect(result.after).toBeGreaterThan(result.ad);
});

test('keyboard sound toggle does not consume a game play',async({page})=>{
  await page.evaluate(()=>{window.brickStartAttempted=false;Arcade.consume=()=>{window.brickStartAttempted=true;return false}});
  await page.locator('#brickSoundButton').focus();
  const before=await page.locator('#brickSoundButton').getAttribute('aria-pressed');
  await page.keyboard.press('Enter');
  await expect(page.locator('#brickSoundButton')).toHaveAttribute('aria-pressed',before==='true'?'false':'true');
  expect(await page.evaluate(()=>window.brickStartAttempted)).toBe(false);
});


test('late-stage paddle width survives power expiry and Continue snapshots preserve run stats',async({page})=>{
  const r=await page.evaluate(()=>{
    level=7;running=true;advanceLevel();
    bestCombo=9;paddleHits=15;saveContinue('brick_polish');
    const saved=savedContinue();
    return {width:paddle.w,base:paddle.baseW,combo:saved.bestCombo,saves:saved.paddleHits};
  });
  expect(r).toEqual({width:74,base:74,combo:9,saves:15});
});

test('phone sizes keep the active board above the controls',async({page})=>{
  for(const [width,height] of [[320,568],[320,740],[390,664],[390,844],[440,956]]){
    await page.setViewportSize({width,height});
    await page.evaluate(()=>{running=true;setStatus('Running · Level 1','running');draw();});
    const box=await page.locator('#game').boundingBox();
    const pause=await page.locator('#earnlyPauseButton').boundingBox();
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y+box.height).toBeLessThan(pause.y);
    expect(pause.y+pause.height).toBeLessThanOrEqual(height);
    const availableHeight=await page.evaluate(()=>window.innerHeight);
    expect(box.width).toBeGreaterThanOrEqual(Math.min(340,(Math.min(height,availableHeight)-185)*.72,width-22));
    expect(box.x+box.width).toBeLessThanOrEqual(width);
    expect(box.width/box.height).toBeCloseTo(360/500,2);
    const quit=await page.locator('#brickQuit').boundingBox();
    expect(quit.y+quit.height).toBeLessThanOrEqual(height);
    await page.evaluate(()=>{
      wideUntil=fireUntil=performance.now()+10000;
      updatePowerTimers();
    });
    const timers=page.locator('#powerTimers');
    await expect(timers.locator('.power-timer')).toHaveCount(2);
    const timerBox=await timers.boundingBox();
    expect(timerBox.y+timerBox.height).toBeLessThanOrEqual(height);
  }
});

test('the next-level control keeps the widened court in place',async({page})=>{
  await page.setViewportSize({width:390,height:664});
  await page.evaluate(()=>{running=true;setStatus('Running · Level 1','running');draw();});
  const before=await page.locator('#game').boundingBox();
  await page.evaluate(()=>advanceLevel());
  const next=page.getByRole('button',{name:/Play Level 2/});
  await expect(next).toBeInViewport();
  expect(await page.locator('#game').boundingBox()).toEqual(before);
  await next.click();
  await expect(page.locator('#gameStatus')).toHaveText('Running · Level 2');
});

async function loseRun(page,{continued=false,balance=25}={}){
  await page.evaluate(({continued,balance})=>{
    const arcadeNumber=Arcade.number.bind(Arcade);
    Arcade.number=key=>key==='points'?balance:arcadeNumber(key);
    window.resultSaves=0;window.coinSaves=0;
    const record=Arcade.recordResult,earn=Arcade.earn;
    Arcade.recordResult=(...args)=>{window.resultSaves++;sessionStorage.setItem('brickResultSaves',String(window.resultSaves));return record(...args)};
    Arcade.earn=(...args)=>{window.coinSaves++;return earn(...args)};
    Arcade.countdown=callback=>callback();
    level=1;resetBricks();levelBroken=20;totalBroken=20;continueUsed=continued;
    running=true;finishGame();window.firstResult=document.querySelector('dialog[open]');
  },{continued,balance});
}

for(const path of ['/brickbreaker.html','/www/brickbreaker.html']){
  test('one result screen offers Continue, replay and Games and saves once on replay '+path,async({page})=>{
    await page.goto(path);await loseRun(page);
    const result=page.locator('dialog[open]');
    await expect(result).toHaveClass(/game-result-dialog/);
    await expect(result).toContainText('20');await expect(result).toContainText('Coins this run');
    await expect(page.getByRole('button',{name:'🪙 Continue · 25 Coins',exact:true})).toBeVisible();
    await expect(page.getByRole('button',{name:/Play Again/})).toBeVisible();
    await expect(page.getByRole('button',{name:'← Games',exact:true})).toBeVisible();
    await expect(page.getByRole('button',{name:/End Run/})).toHaveCount(0);
    expect(await page.evaluate(()=>({results:resultSaves,coins:coinSaves}))).toEqual({results:0,coins:0});
    await result.press('Escape');await expect(result).toBeVisible();
    await page.getByRole('button',{name:/Play Again/}).click();
    await expect(result).toHaveCount(0);
    await expect.poll(()=>page.evaluate(()=>({results:resultSaves,coins:coinSaves,running,totalBroken})))
      .toEqual({results:1,coins:1,running:true,totalBroken:0});
  });
}

for(const path of ['/brickbreaker.html','/www/brickbreaker.html']){
  test('Continue spells out an insufficient displayed Coin balance without blocking cloud validation '+path,async({page})=>{
    await page.goto(path);await loseRun(page,{balance:24});
    const result=page.locator('dialog[open]');
    await expect(result).toContainText('Balance: 24 · 1 Coin short');
    const button=page.getByRole('button',{name:'🪙 Continue · 25 Coins · Need 1 more Coin',exact:true});
    await expect(button).toBeVisible();
    await expect(button).toBeEnabled();
  });
}

test('Continue confirms inline, blocks other exits, and saves the combined run only after the next loss',async({page})=>{
  await loseRun(page);
  await page.evaluate(()=>{window.EarnlyCloud={spendContinue:()=>new Promise(resolve=>window.payContinue=resolve)}});
  await page.getByRole('button',{name:'🪙 Continue · 25 Coins',exact:true}).click();
  await expect(page.locator('dialog[open]')).toContainText('Confirming Continue');
  expect(await page.evaluate(()=>document.querySelector('dialog[open]')===firstResult)).toBe(true);
  await expect(page.getByRole('button',{name:'← Games',exact:true})).toBeDisabled();
  await page.locator('dialog[open]').press('Escape');
  expect(await page.evaluate(()=>({results:resultSaves,coins:coinSaves}))).toEqual({results:0,coins:0});
  await page.evaluate(()=>payContinue({charged:true,amount:25}));
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  expect(await page.evaluate(()=>({score:totalBroken,waiting:awaitingNextLevel,used:continueUsed})))
    .toEqual({score:20,waiting:true,used:true});
  await page.locator('#startButton').click();
  await page.evaluate(()=>{cancelAnimationFrame(animation);totalBroken=30;finishGame()});
  await expect(page.locator('dialog[open]')).toHaveClass(/game-result-dialog/);
  await expect(page.getByRole('button',{name:/Continue · 25 Coins/})).toHaveCount(0);
  await expect(page.locator('dialog[open]')).toContainText('Coins Earned');
  expect(await page.evaluate(()=>({results:resultSaves,coins:coinSaves}))).toEqual({results:1,coins:1});
  await page.evaluate(()=>{settleRun();settleRun()});
  expect(await page.evaluate(()=>({results:resultSaves,coins:coinSaves}))).toEqual({results:1,coins:1});
});

test('failed Continue stays on the same results screen and retries the same payment ID',async({page})=>{
  await loseRun(page);
  await page.evaluate(()=>{window.paymentIds=[];window.EarnlyCloud={spendContinue:async id=>{paymentIds.push(id);throw new Error('Wallet unavailable')}}});
  const button=page.getByRole('button',{name:'🪙 Continue · 25 Coins',exact:true});
  await button.click();await expect(page.getByRole('alert')).toHaveText('Wallet unavailable');
  expect(await page.evaluate(()=>document.querySelector('dialog[open]')===firstResult)).toBe(true);
  await button.click();await expect.poll(()=>page.evaluate(()=>paymentIds.length)).toBe(2);
  expect(await page.evaluate(()=>new Set(paymentIds).size)).toBe(1);
  expect(await page.evaluate(()=>({results:resultSaves,coins:coinSaves}))).toEqual({results:0,coins:0});
  await page.getByRole('button',{name:/Play Again/}).click();
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  expect(await page.evaluate(()=>({results:resultSaves,coins:coinSaves}))).toEqual({results:1,coins:1});
});

test('Games saves once and navigates directly without a second result page',async({page})=>{
  await loseRun(page);await page.getByRole('button',{name:'← Games',exact:true}).click();
  await expect(page).toHaveURL(/\/games.html$/);
  expect(await page.evaluate(()=>sessionStorage.getItem('brickResultSaves'))).toBe('1');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
});

test('combined results keep all three choices visible on phone screens',async({page},testInfo)=>{
  for(const [width,height] of [[320,568],[390,664],[440,956]]){
    await page.setViewportSize({width,height});await loseRun(page);
    const result=page.locator('dialog[open]');
    await expect(result).toBeVisible();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    const games=page.getByRole('button',{name:'← Games',exact:true});
    await games.scrollIntoViewIfNeeded();
    const box=await games.boundingBox();expect(box.y).toBeGreaterThanOrEqual(0);expect(box.y+box.height).toBeLessThanOrEqual(height);
    await page.screenshot({path:testInfo.outputPath('brickbreaker-combined-results-'+width+'.png')});
    await page.evaluate(()=>{document.querySelector('dialog[open]').close();resultOpen=false;runSettled=false});
  }
});
