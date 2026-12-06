const {test,expect}=require('@playwright/test');
async function open(page,path='/mini.html?game=spiralDrop'){
 const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.clock.install({time:new Date('2026-11-01T12:00:00Z')});
 await page.route('https://**',r=>r.abort());
 await page.addInitScript(()=>{localStorage.setItem('arcadeOnboardingSeen','1');localStorage.setItem('arcadeSound','off');localStorage.setItem('spiralDropBest','97');});
 await page.route('**/spiral-drop-engine.js*',async route=>{const r=await route.fetch();await route.fulfill({response:r,body:await r.text()+`;const originalSpiralCreate=SpiralDropEngine.create;SpiralDropEngine.create=(...args)=>{const game=originalSpiralCreate(...args);game.state.wait=1e9;window.testSpiral=game;return game;};`});});
 await page.goto(path);await page.clock.pauseAt(new Date('2026-11-01T12:02:00Z'));
 await page.evaluate(()=>{Arcade.countdown=fn=>fn();});
 await page.locator('#startButton').click();await page.clock.runFor(50);
 await expect(page.locator('#surface canvas')).toBeVisible();
 return errors;
}
for(const path of ['/mini.html?game=spiralDrop','/www/mini.html?game=spiralDrop']){
 test('Spiral Drop relative dragging never jumps, clamps accurately and releases '+path,async({page})=>{
  const errors=await open(page,path);
  const state=await page.evaluate(()=>{
   const c=document.querySelector('#surface canvas'),width=c.getBoundingClientRect().width,g=testSpiral;
   const send=(name,x,id=7,primary=true)=>c.dispatchEvent(new PointerEvent(name,{pointerId:id,isPrimary:primary,clientX:x,clientY:150,button:0,pointerType:'touch',bubbles:true,cancelable:true}));
   send('pointerdown',300);const first=g.state.x;send('pointermove',320);const moved=g.state.x;send('pointermove',5000);const edge=g.state.x;send('pointermove',4990);const reverse=g.state.x;send('pointercancel',4990);send('pointermove',4700);const released=g.state.x;send('pointerdown',200,8,false);send('pointermove',100,8,false);return {first,moved,edge,reverse,released,secondary:g.state.x,width};
  });
  expect(state.first).toBe(180);expect(state.moved).toBeCloseTo(180+20*360/state.width,2);expect(state.edge).toBe(336);expect(state.reverse).toBeCloseTo(336-10*360/state.width,2);expect(state.released).toBe(state.reverse);expect(state.secondary).toBe(state.reverse);
  await page.locator('#earnlyPauseButton').click();const before=await page.evaluate(()=>({x:testSpiral.state.x,ticks:testSpiral.state.ticks,y:testSpiral.state.y}));
  await page.clock.runFor(10000);await page.keyboard.down('ArrowLeft');await page.clock.runFor(300);await page.keyboard.up('ArrowLeft');
  expect(await page.evaluate(()=>({x:testSpiral.state.x,ticks:testSpiral.state.ticks,y:testSpiral.state.y}))).toEqual(before);
  await page.getByRole('button',{name:/Resume/}).click();await page.clock.runFor(50);expect(await page.evaluate(()=>testSpiral.state.x)).toBe(before.x);
  await page.keyboard.down('ArrowLeft');await page.clock.runFor(200);await page.keyboard.up('ArrowLeft');expect(await page.evaluate(()=>testSpiral.state.x)).toBeLessThan(before.x-50);
  expect(errors).toEqual([]);
 });
 test('Spiral Drop actual centered clears, Flow, settlement and historical best '+path,async({page})=>{
  const errors=await open(page,path);
  for(let i=0;i<3;i++){
   await page.evaluate(i=>{const s=testSpiral.state;s.wait=0;s.x=180;s.vy=88;const y=s.y+13;s.rows=[{id:i,y,gap:180,w:100,passed:false}];},i);
   await page.clock.runFor(600);
   await expect(page.getByRole('meter',{name:'Centered drops toward Flow'})).toHaveAttribute('aria-valuenow',String(i+1));
  }
  expect(await page.evaluate(()=>({score:testSpiral.state.score,centered:testSpiral.state.centered,bestStreak:testSpiral.state.bestStreak}))).toEqual({score:3,centered:3,bestStreak:3});
  await expect(page.locator('.spiral-feedback')).toContainText('FLOW');
  await expect(page.locator('.spiral-flow-label')).toHaveText('FLOW ACTIVE');
  await expect(page.locator('.spiral-flow .lit')).toHaveCount(3);
  await page.screenshot({path:test.info().outputPath('spiral-drop-flow.png')});
  await page.evaluate(()=>{window.spiralAwards=[];Arcade.earn=(amount,label,evidence)=>spiralAwards.push({amount,evidence});const s=testSpiral.state;s.score=19;s.x=30;s.wait=0;s.rows=[{id:20,y:s.y+13,gap:180,w:100,passed:false}];});
  await page.clock.runFor(500);
  const dialog=page.locator('dialog.game-result-dialog');await expect(dialog).toBeVisible();await expect(dialog.locator('.result-outcome')).toContainText('Next dive goal');
  expect(await page.evaluate(()=>spiralAwards)).toEqual([{amount:12,evidence:{kind:'game',game:'spiralDrop',metric:19}}]);expect(await page.evaluate(()=>Arcade.best('spiralDrop').value)).toBe(97);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('spiralDropMedals')))).toContain('Flow navigator');
  const ticks=await page.evaluate(()=>testSpiral.state.ticks);await page.clock.runFor(1000);await page.keyboard.press('ArrowRight');expect(await page.evaluate(()=>testSpiral.state.ticks)).toBe(ticks);
  await dialog.getByRole('button',{name:/Play Again/}).click();await expect.poll(async()=>{await page.clock.runFor(50);return page.evaluate(()=>({score:testSpiral.state.score,centered:testSpiral.state.centered,alive:testSpiral.state.alive}));}).toEqual({score:0,centered:0,alive:true});
  await expect(page.getByRole('meter',{name:'Centered drops toward Flow'})).toHaveAttribute('aria-valuenow','0');
  expect(errors).toEqual([]);
 });
}
test('Spiral Drop fills phone and desktop screens with visible controls and readable lookahead',async({page})=>{
 const errors=await open(page);
 for(const size of [{width:320,height:568},{width:390,height:844},{width:440,height:956},{width:667,height:375},{width:1363,height:936},{width:1024,height:600}]){
  await page.setViewportSize(size);await page.clock.runFor(50);await page.screenshot({path:test.info().outputPath('spiral-drop-'+size.width+'x'+size.height+'.png')});
  await expect(page.locator('.desktop-nav')).toBeHidden();expect((await page.locator('.page-header').boundingBox()).y).toBeLessThan(60);
  for(const selector of ['#surface canvas','.spiral-control-zone','#earnlyPauseButton','#earnlyQuitButton'])await expect(page.locator(selector)).toBeInViewport();
  expect(await page.locator('#earnlyQuitButton').count()).toBe(1);await expect(page.locator('#miniGameExit')).toBeHidden();
  const boxes=await page.evaluate(()=>{const selectors=['#surface canvas','.spiral-route','.spiral-control-zone','.spiral-session-controls'];return {width:innerWidth,scrollWidth:document.documentElement.scrollWidth,items:selectors.map(q=>{const r=document.querySelector(q).getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height};})};});
  expect(boxes.scrollWidth).toBeLessThanOrEqual(boxes.width+1);expect(boxes.items[0].h).toBeGreaterThan(140);expect(360*boxes.items[0].h/boxes.items[0].w).toBeGreaterThan(280);
  for(let i=1;i<boxes.items.length;i++){const a=boxes.items[i-1],b=boxes.items[i];expect(a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h-1&&a.y+a.h>b.y+1).toBe(false);}
 }
 await page.setViewportSize({width:390,height:844});await page.clock.runFor(50);await page.screenshot({path:test.info().outputPath('spiral-drop-phone.png')});
 await page.setViewportSize({width:667,height:375});await page.clock.runFor(50);await page.screenshot({path:test.info().outputPath('spiral-drop-landscape.png')});
 expect(errors).toEqual([]);
});
test('Spiral Drop orb genuinely descends and lets the camera follow it',async({page})=>{
 await open(page);const initial=await page.evaluate(()=>({y:testSpiral.state.y,vy:testSpiral.state.vy}));
 await page.evaluate(()=>{testSpiral.state.wait=0;testSpiral.state.rows=[];});await page.clock.runFor(1000);
 const fallen=await page.evaluate(()=>({y:testSpiral.state.y,vy:testSpiral.state.vy}));expect(fallen.y).toBeGreaterThan(initial.y+50);expect(fallen.vy).toBeGreaterThan(initial.vy+70);
 await page.clock.runFor(1000);expect(await page.evaluate(()=>testSpiral.state.y)).toBeGreaterThan(fallen.y+80);
});

test('Spiral Drop reduced motion keeps alignment, streak reset and thumb feedback usable',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 const errors=await open(page);
 await page.evaluate(()=>{
  const c=document.querySelector('.spiral-control-zone');
  c.dispatchEvent(new PointerEvent('pointerdown',{pointerId:4,isPrimary:true,clientX:100,pointerType:'touch',bubbles:true,cancelable:true}));
  c.dispatchEvent(new PointerEvent('pointermove',{pointerId:4,isPrimary:true,clientX:120,pointerType:'touch',bubbles:true,cancelable:true}));
 });
 await expect(page.locator('.spiral-control-zone')).toHaveClass(/steering/);
 await page.clock.runFor(50);
 expect(await page.locator('.spiral-control-zone').evaluate(el=>parseFloat(el.style.getPropertyValue('--steering')))).toBeGreaterThan(50);
 await page.evaluate(()=>document.querySelector('.spiral-control-zone').dispatchEvent(new PointerEvent('pointercancel',{pointerId:4})));
 await expect(page.locator('.spiral-control-zone')).not.toHaveClass(/steering/);
 await page.evaluate(()=>{const s=testSpiral.state;s.streak=2;s.wait=0;s.x=150;s.vy=88;s.rows=[{id:0,y:s.y+13,gap:180,w:100,passed:false}];});
 await page.clock.runFor(600);
 expect(await page.evaluate(()=>({alive:testSpiral.state.alive,score:testSpiral.state.score,streak:testSpiral.state.streak}))).toEqual({alive:true,score:1,streak:0});
 await expect(page.getByRole('meter')).toHaveAttribute('aria-valuenow','0');
 await expect(page.locator('.spiral-flow .lit')).toHaveCount(0);
 await page.screenshot({path:test.info().outputPath('spiral-drop-reduced-motion.png')});
 expect(errors).toEqual([]);
});


test('Spiral Drop dimensional art renders all four zones without changing gap geometry',async({page})=>{
 const errors=await open(page);
 const images=[];
 for(const [score,name] of [[0,'Prism Well'],[25,'Amethyst Vault'],[50,'Solar Core'],[75,'Aurora Deep']]){
  const before=await page.evaluate(score=>{const s=testSpiral.state;s.score=score;return {x:s.x,y:s.y,rows:s.rows.map(r=>({gap:r.gap,w:r.w,y:r.y}))};},score);
  await page.clock.runFor(50);
  await expect(page.locator('.spiral-zone')).toHaveText(name);
  const after=await page.evaluate(()=>{const s=testSpiral.state,c=document.querySelector('#surface canvas');return {x:s.x,y:s.y,rows:s.rows.map(r=>({gap:r.gap,w:r.w,y:r.y})),art:c.toDataURL()};});
  expect({x:after.x,y:after.y,rows:after.rows}).toEqual(before);
  images.push(after.art);
  await page.screenshot({path:test.info().outputPath('spiral-25d-'+score+'.png')});
 }
 expect(new Set(images).size).toBe(4);
 expect(errors).toEqual([]);
});


test('Reactor Dive rush and recovery change actual descent pace without extra score',async({page})=>{
 const errors=await open(page);
 const read=()=>page.evaluate(()=>({speed:SpiralDropEngine.speed(testSpiral.state.score),score:testSpiral.state.score,art:document.querySelector('#surface canvas').toDataURL()}));
 await page.evaluate(()=>{testSpiral.state.score=5;});await page.clock.runFor(50);const rush=await read();
 await page.evaluate(()=>{testSpiral.state.score=8;});await page.clock.runFor(50);const recovery=await read();
 expect(rush.speed).toBeGreaterThan(recovery.speed);expect(rush.score).toBe(5);expect(recovery.score).toBe(8);expect(rush.art).not.toBe(recovery.art);
 expect(errors).toEqual([]);
});


test('Spiral Drop next-gap aim stays current through clears and lifecycle changes',async({page})=>{
 const errors=await open(page);
 const aim=page.locator('.spiral-steering-track');
 const read=()=>aim.evaluate(el=>({hidden:el.getAttribute('aria-hidden'),label:el.getAttribute('aria-label'),target:parseFloat(el.parentElement.style.getPropertyValue('--gap-aim'))}));
 for(const [gap,direction,target] of [[72,'left',15.4],[180,'center',50],[288,'right',84.6]]){
  await page.evaluate(gap=>{const s=testSpiral.state;s.rows=[{id:0,y:s.y+180,gap,w:100,passed:false}];},gap);
  await page.clock.runFor(20);
  const cue=await read();expect(cue.hidden).toBe(null);expect(cue.label).toContain('Next gap '+direction);expect(cue.target).toBeCloseTo(target,1);
 }
 await page.evaluate(()=>{const s=testSpiral.state;s.wait=0;s.x=72;s.vy=88;s.rows=[{id:0,y:s.y+13,gap:72,w:100,passed:false},{id:1,y:s.y+193,gap:288,w:100,passed:false}];});
 await page.clock.runFor(600);
 await expect(page.locator('.spiral-feedback')).toContainText(/DROP|CENTERED/);
 const afterClear=await read();expect(afterClear.label).toContain('Next gap right');expect(afterClear.target).toBeCloseTo(84.6,1);
 await page.locator('#earnlyPauseButton').click();await expect(aim).toHaveAttribute('aria-hidden','true');await expect(page.locator('.spiral-control-zone')).toHaveAttribute('data-aim','false');
 await page.getByRole('button',{name:/Resume/}).click();await page.clock.runFor(20);await expect(aim).not.toHaveAttribute('aria-hidden','true');
 await page.evaluate(()=>{testSpiral.state.alive=false;});await page.clock.runFor(20);await expect(aim).toHaveAttribute('aria-hidden','true');
 expect(errors).toEqual([]);
});
