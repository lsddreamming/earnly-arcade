const {test,expect}=require('@playwright/test');
const E=require('../neonbreach-engine.js');
test('Expanded sector is connected and every spawn has a route to the player',()=>{
 const s=E.create();E.navigation(s);let floor=0;
 for(let y=0;y<E.MAP.length;y++)for(let x=0;x<E.MAP[y].length;x++)if(E.MAP[y][x]==='0'){floor++;expect(s.nav[y*E.MAP[0].length+x]).toBeGreaterThanOrEqual(0)}
 expect(floor).toBeGreaterThan(210);
 for(const wave of [1,4,7,10,16]){const run=E.create(()=>.37);run.wave=wave-1;E.spawn(run);expect(run.enemies).toHaveLength(E.difficulty(wave).count);for(const e of run.enemies){expect(E.clear(e.x,e.y)).toBe(true);expect(Math.hypot(e.x-run.player.x,e.y-run.player.y)).toBeGreaterThanOrEqual(E.SPAWN_DISTANCE)}}
});
test('Robots navigate around cover instead of getting trapped in the expanded map',()=>{
 for(const pos of [[2.5,2.5],[12.5,2.5],[14.5,8.5],[5.5,12.5],[15.5,15.5]]){
  const s=E.create();s.hurt=1000;s.wave=3;s.enemies=[{x:pos[0],y:pos[1],type:'rusher',hp:1,attack:1,phase:0}];
  let closest=Infinity;for(let i=0;i<1600;i++){E.tick(s,.05);const e=s.enemies[0];expect(E.clear(e.x,e.y)).toBe(true);closest=Math.min(closest,Math.hypot(e.x-s.player.x,e.y-s.player.y));if(closest<.7)break}
  expect(closest,`robot from ${pos} never reached player`).toBeLessThan(.7);
 }
});
test('Higher waves pursue faster, fire more often and leave less recovery time',()=>{
 const observed=[];
 for(const wave of [2,7,12]){
  const s=E.create();s.wave=wave;s.player={x:8.5,y:10.5,a:0,hp:100};s.hurt=1000;s.enemies=[{x:8.5,y:5.5,type:'rusher',hp:1,attack:1,phase:0}];
  for(let i=0;i<20;i++)E.tick(s,.05);const distance=10.5-s.enemies[0].y;
  s.enemies=[{x:6,y:10.5,type:'sentry',hp:2,attack:0,phase:0}];s.shots=[];E.tick(s,.01);const bolt=s.shots[0];
  observed.push({distance,delay:s.enemies[0].attack,bolt:Math.hypot(bolt.vx,bolt.vy),rest:E.difficulty(wave).rest,count:E.difficulty(wave).count});
 }
 for(let i=1;i<observed.length;i++){expect(observed[i].distance).toBeLessThan(observed[i-1].distance);expect(observed[i].delay).toBeLessThan(observed[i-1].delay);expect(observed[i].bolt).toBeGreaterThan(observed[i-1].bolt);expect(observed[i].rest).toBeLessThan(observed[i-1].rest);expect(observed[i].count).toBeGreaterThan(observed[i-1].count)}
 expect(E.difficulty(100).rusher*1.06).toBeLessThan(2.4);
});
test.beforeEach(async({page})=>{
 // Gameplay checks use isolated local profiles and never contact live account services.
 await page.route('**/*',route=>new URL(route.request().url()).hostname==='127.0.0.1'?route.continue():route.abort());
 await page.addInitScript(()=>localStorage.setItem('arcadeSound','off'));
});
test('Neon Breach shots respect cover, closest enemy, and cooldown',()=>{
 const s=E.create();s.player={x:5.5,y:5.5,a:0,hp:100};s.enemies=[{x:7,y:5.5,hp:1,type:'rusher'},{x:9,y:5.5,hp:1,type:'rusher'}];const before=JSON.stringify(s);expect(E.aim(s)).toBe(s.enemies[0]);expect(JSON.stringify(s)).toBe(before);expect(E.fire(s)).toBe(true);expect(s.kills).toBe(1);expect(E.fire(s)).toBe(false);expect(s.enemies).toHaveLength(1);
 s.player.a=Math.PI/2;expect(E.aim(s)).toBe(null);
 const covered=E.create();covered.player={x:2.5,y:3.5,a:0,hp:100};covered.enemies=[{x:5.5,y:3.5,hp:1,type:'rusher'}];expect(E.aim(covered)).toBe(null);expect(E.fire(covered)).toBe(false);expect(covered.kills).toBe(0);
});
test('Neon Breach collision, boosts, and end-state stay stable across 1000 seeded runs',()=>{
 for(let seed=1;seed<=1000;seed++){let n=seed;const random=()=>((n=(n*1664525+1013904223)>>>0)/4294967296);const s=E.create(random);E.spawn(s);expect(s.enemies.length).toBeGreaterThan(0);for(let i=0;i<200;i++){E.tick(s,.05,{forward:1,strafe:Math.sin(i),turn:2,fire:true});if(!E.clear(s.player.x,s.player.y)||!Number.isFinite(s.score))throw new Error('Unstable simulation seed '+seed)}const t=s.time;s.ended=true;E.tick(s,.05,{forward:1,fire:true});expect(s.time).toBe(t)}
 const s=E.create();s.player.hp=40;s.pickups=[{x:s.player.x,y:s.player.y,type:'health',life:3}];E.tick(s,.05);expect(s.player.hp).toBe(70);s.pickups=[{x:s.player.x,y:s.player.y,type:'shield',life:3}];E.tick(s,.05);expect(s.shield).toBe(8);s.time=179.99;E.tick(s,.05);expect(s.ended).toBe(true);
});
async function ready(page){await page.goto('/neonbreach.html');await page.locator('#startButton').click();await expect(page.locator('#gameStatus')).toHaveText('Running',{timeout:10000});}
test('Neon Breach starts, pauses, resumes from controls and confirms quit',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await ready(page);await expect(page.locator('#plays')).toHaveText('2');await page.locator('#earnlyPauseButton').click();await expect(page.locator('#gameStatus')).toHaveText('Paused');const hp=await page.locator('#health').textContent();await page.waitForTimeout(800);await expect(page.locator('#health')).toHaveText(hp);await page.locator('#fireButton').click();await expect(page.locator('#gameStatus')).toHaveText('Running');await page.locator('#earnlyQuitButton').click();await expect(page.locator('.earnly-quit-dialog')).toBeVisible();await page.getByRole('button',{name:'Keep Playing',exact:true}).click();await expect(page.locator('#gameStatus')).toHaveText('Running');await page.locator('#earnlyQuitButton').click();await page.getByRole('button',{name:'Quit Game',exact:true}).click();await expect(page).toHaveURL(/games.html/);expect(errors).toEqual([]);
});
test('Neon Breach mobile entry keeps the arena in view and offers both mission cards',async({page})=>{
 await page.setViewportSize({width:375,height:667});
 await page.goto('/neonbreach.html');
 const cards=page.locator('.breach-mode-card');
 await expect(cards).toHaveCount(2);
 const box=await cards.first().boundingBox();
 expect(box.height).toBeLessThanOrEqual(110);
 const arena=await page.locator('.breach-arena').boundingBox();
 expect(arena.y).toBeLessThan(667);
 await cards.last().click();
 await expect(cards.last()).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('#breachMode')).toHaveValue('sector');
});
test('Neon Breach controls fit the viewport and pointer cancellation releases the joystick',async({page})=>{
 await ready(page);const r=await page.locator('#fireButton').boundingBox();expect(r.y+r.height).toBeLessThan(await page.evaluate(()=>innerHeight));const b=await page.locator('#earnlyPauseButton').boundingBox();expect(b.y+b.height).toBeLessThan(await page.evaluate(()=>innerHeight));const pad=page.locator('#movePad');const pr=await pad.boundingBox();await page.mouse.move(pr.x+pr.width/2,pr.y+pr.height/2);await page.mouse.down();await page.mouse.move(pr.x+pr.width/2+20,pr.y+pr.height/2);await pad.dispatchEvent('pointercancel',{pointerId:1});await page.mouse.up();await expect(page.locator('#moveKnob')).toHaveAttribute('style','');await page.screenshot({path:`test-results/neonbreach-${test.info().project.name}.png`});
});
test('Neon Breach appears in catalog search and New filter',async({page})=>{
 await page.goto('/games.html');await page.locator('#gameSearch').fill('Neon Breach');await expect(page.locator('#games a[href="neonbreach.html"]')).toBeVisible();await page.locator('#gameSearch').fill('');await page.locator('#gameFilterToggle').click();await page.locator('[data-filter="new"]').click();await expect(page.locator('#games a[href="neonbreach.html"]')).toBeVisible();
});
test('Neon Breach awards once and replay consumes one new play',async({page})=>{
 await page.goto('/neonbreach.html');await page.evaluate(()=>{const original=NeonBreachEngine.create;NeonBreachEngine.create=()=>{const s=original();s.time=179.99;s.score=450;s.kills=6;NeonBreachEngine.create=original;return s}});await page.locator('#startButton').click();await expect(page.locator('#gameStatus')).toHaveText('Run Over',{timeout:10000});await expect(page.locator('#balance')).toHaveText('8');await page.waitForTimeout(300);await expect(page.locator('#balance')).toHaveText('8');await page.getByRole('button',{name:/Play Again/}).click();await expect(page.locator('#gameStatus')).toHaveText('Running',{timeout:10000});await expect(page.locator('#plays')).toHaveText('1');
});

test('Neon Breach emits one laser per accepted shot and preserves hit accuracy',()=>{
 const s=E.create();E.fire(s);E.fire(s);expect(s.events.filter(e=>e.type==='fire')).toHaveLength(1);expect(s.fired).toBe(1);expect(s.hits).toBe(0);
 s.cooldown=0;s.player={x:5.5,y:5.5,a:0,hp:100};s.enemies=[{x:7,y:5.5,hp:1,type:'rusher'}];E.fire(s);
 expect(s.fired).toBe(2);expect(s.hits).toBe(1);expect(s.events.find(e=>e.type==='impact')).toMatchObject({killed:true,points:75});
 for(let i=0;i<100;i++){s.cooldown=0;E.fire(s)}expect(s.events.length).toBeLessThanOrEqual(48);
});

test('Neon Breach renders audible lasers and robot voice with bounded levels',async({page})=>{
 await page.goto('/neonbreach.html');
 const result=await page.evaluate(async()=>{
  localStorage.setItem('arcadeSound','on');
  const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext;
  const offline=new Offline(1,48000,16000);
  const session={type:'auto'};Object.defineProperty(navigator,'audioSession',{value:session,configurable:true});
  window.AudioContext=function(){return {state:'running',sampleRate:16000,currentTime:0,destination:offline.destination,suspend:()=>Promise.resolve(),createGain:()=>offline.createGain(),createBuffer:(...a)=>offline.createBuffer(...a),createBufferSource:()=>offline.createBufferSource(),createOscillator:()=>offline.createOscillator(),createBiquadFilter:()=>offline.createBiquadFilter()}};
  NeonBreachAudio.unlock();NeonBreachAudio.effect('fire');const spoke=NeonBreachAudio.voice('acquired',true);const overlap=NeonBreachAudio.voice('heavy',true);
  const buffer=await offline.startRendering(),samples=buffer.getChannelData(0);let energy=0,peak=0;for(const n of samples){energy+=n*n;peak=Math.max(peak,Math.abs(n))}
  const activeType=session.type;NeonBreachAudio.suspend();localStorage.setItem('arcadeSound','off');NeonBreachAudio.unlock();
  return {spoke,overlap,peak,rms:Math.sqrt(energy/samples.length),clips:Object.keys(NeonBreachVoices.clips).length,activeType,mutedType:session.type};
 });
 expect(result.spoke).toBe(true);expect(result.overlap).toBe(false);expect(result.clips).toBe(10);expect(result.peak).toBeGreaterThan(.15);expect(result.peak).toBeLessThan(1);expect(result.rms).toBeGreaterThan(.015);
 expect(result.activeType).toBe('playback');expect(result.mutedType).toBe('auto');
});

test('Neon Breach never announces system failure just because kills hit a milestone',async({page})=>{
 await page.goto('/neonbreach.html');
 const source=await page.evaluate(()=>fetch('neonbreach.js').then(r=>r.text()));
 expect(source).not.toContain("say('failing')");
 expect(source).toContain("say('critical',true)");
});

test('Neon Breach sound and voice settings persist and stop playback on pause',async({page})=>{
 await page.goto('/neonbreach.html');
 await page.evaluate(()=>{
  window.audioChecks={effects:[],suspends:0,voices:0,stopped:0};
  const original=NeonBreachAudio.effect;NeonBreachAudio.effect=(...args)=>{audioChecks.effects.push(args[0]);return original(...args)};
  const originalSuspend=NeonBreachAudio.suspend;NeonBreachAudio.suspend=()=>{audioChecks.suspends++;originalSuspend()};
  const originalStop=NeonBreachAudio.stop;NeonBreachAudio.stop=()=>{audioChecks.stopped++;originalStop()};
 });
 await page.locator('#voiceButton').click();await expect(page.locator('#voiceButton')).toHaveAttribute('aria-pressed','false');
 await page.locator('#startButton').click();await expect(page.locator('#gameStatus')).toHaveText('Running',{timeout:10000});
 await page.keyboard.down(' ');await expect.poll(()=>page.evaluate(()=>audioChecks.effects.filter(x=>x==='fire').length)).toBeGreaterThan(1);await page.keyboard.up(' ');
 await page.locator('#earnlyPauseButton').click();const before=await page.evaluate(()=>audioChecks.effects.length);await page.waitForTimeout(350);
 expect(await page.evaluate(()=>audioChecks.effects.length)).toBe(before);expect(await page.evaluate(()=>audioChecks.suspends)).toBeGreaterThan(0);
 expect(await page.evaluate(()=>NeonBreachAudio.voice('acquired',true))).toBe(false);
 await page.locator('#voiceButton').focus();await page.keyboard.press(' ');await expect(page.locator('#voiceButton')).toHaveAttribute('aria-pressed','true');await expect(page.locator('#gameStatus')).toHaveText('Paused');
 await page.reload();await expect(page.locator('#voiceButton')).toHaveAttribute('aria-pressed','true');await expect(page.locator('#soundButton')).toHaveAttribute('aria-pressed','false');
});

test('Neon Breach phone controls never overlap and remain visible in landscape',async({page})=>{
 await page.setViewportSize({width:390,height:664});await ready(page);
 for(const viewport of [{width:390,height:664},{width:844,height:390}]){
  await page.setViewportSize(viewport);
  const bounds=await page.locator('#fireButton,#earnlyPauseButton,#earnlyQuitButton,#soundButton,#voiceButton').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {id:n.id,x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height}}));
  for(const r of bounds){expect(r.x,r.id).toBeGreaterThanOrEqual(0);expect(r.right,r.id).toBeLessThanOrEqual(viewport.width);expect(r.bottom,r.id).toBeLessThanOrEqual(viewport.height);expect(r.height,r.id).toBeGreaterThanOrEqual(32)}
  for(let i=0;i<bounds.length;i++)for(let j=i+1;j<bounds.length;j++){const a=bounds[i],b=bounds[j];expect(a.right<=b.x||b.right<=a.x||a.bottom<=b.y||b.bottom<=a.y,`${a.id} overlaps ${b.id}`).toBe(true)}
 }
});

test('Textured arena hides robots behind cover and rendering never changes combat state',async({page})=>{
 await page.goto('/neonbreach.html');
 const result=await page.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=400;canvas.height=440;
  const renderer=NeonBreachRenderer.create(canvas),ctx=canvas.getContext('2d');
  const s=NeonBreachEngine.create();s.player={x:2.5,y:3.5,a:0,hp:100};
  renderer.render(s);const empty=ctx.getImageData(90,100,220,200).data.slice();
  s.enemies=[{x:5.5,y:3.5,type:'tank',elite:true,hp:5,maxHp:5,phase:0}];
  const before=JSON.stringify(s);renderer.render(s,{dt:.016,running:true});
  const covered=ctx.getImageData(90,100,220,200).data;
  const same=empty.every((value,i)=>value===covered[i]);
  const unchanged=before===JSON.stringify(s);
  s.player={x:5.5,y:5.5,a:0,hp:100};s.enemies[0].x=7.5;s.enemies[0].y=5.5;
  renderer.render(s);const visible=ctx.getImageData(90,100,220,200).data.slice();
  s.enemies=[];renderer.render(s);const clear=ctx.getImageData(90,100,220,200).data;
  return {same,unchanged,visiblePixels:visible.reduce((n,value,i)=>n+(value!==clear[i]?1:0),0)};
 });
 expect(result.same).toBe(true);expect(result.unchanged).toBe(true);expect(result.visiblePixels).toBeGreaterThan(300);
});

test('High-density graphics remain bounded and preserve the canvas aspect ratio after rotation',async({page})=>{
 await ready(page);
 for(const viewport of [{width:430,height:932},{width:932,height:430},{width:320,height:568}]){
  await page.setViewportSize(viewport);
  await expect.poll(()=>page.locator('#game').evaluate(c=>{const r=c.getBoundingClientRect();return Math.abs(c.height/c.width-r.height/r.width)})).toBeLessThan(.003);
  const size=await page.locator('#game').evaluate(c=>({width:c.width,height:c.height}));
  expect(size.width).toBeGreaterThanOrEqual(400);expect(size.width).toBeLessThanOrEqual(800);expect(size.height).toBeGreaterThan(0);
 }
});

test('Laser effects terminate at the accepted robot or the front of cover',()=>{
 const covered=E.create();covered.player={x:2.5,y:3.5,a:0,hp:100};covered.enemies=[{x:5.5,y:3.5,type:'tank',hp:4}];
 expect(E.fire(covered)).toBe(false);
 const wall=covered.events.find(e=>e.type==='wall-impact');expect(wall.x).toBeGreaterThan(2.9);expect(wall.x).toBeLessThan(3);expect(E.wall(wall.x,wall.y)).toBe(false);
 expect(covered.events.find(e=>e.type==='fire')).toMatchObject({x:wall.x,y:wall.y,hit:false});
 const hit=E.create();hit.player={x:5.5,y:5.5,a:0,hp:100};hit.enemies=[{x:7,y:5.5,type:'sentry',hp:2,maxHp:2}];
 expect(E.fire(hit)).toBe(true);expect(hit.events.find(e=>e.type==='fire')).toMatchObject({x:7,y:5.5,hit:true});expect(hit.events.some(e=>e.type==='wall-impact')).toBe(false);
});

test('Robot animation tracks movement and charging without changing attack timing',()=>{
 const s=E.create();s.wave=7;s.player={x:8.5,y:10.5,a:0,hp:100};
 const sentry={x:6,y:10.5,type:'sentry',hp:2,maxHp:2,attack:.3};s.enemies=[sentry];
 E.tick(s,.01);expect(sentry.motion).toBe(0);expect(sentry.charge).toBeGreaterThan(.5);expect(s.shots).toHaveLength(0);
 sentry.attack=0;E.tick(s,.01);expect(s.shots).toHaveLength(1);expect(sentry.firing).toBeGreaterThan(0);expect(sentry.charge).toBe(0);expect(sentry.attack).toBe(E.difficulty(7).shotDelay);
 expect(s.events.filter(e=>e.type==='robot-fire')).toHaveLength(1);
 s.enemies=[{x:8.5,y:6.5,type:'rusher',hp:1,attack:1}];E.tick(s,.05);expect(s.enemies[0].motion).toBeGreaterThan(0);expect(s.enemies[0].stride).toBeGreaterThan(0);
});

test('Damage indicators retain the attacker direction and damage protection still applies',()=>{
 const s=E.create();s.wave=3;s.player={x:8.5,y:10.5,a:0,hp:100};s.enemies=[{x:8,y:10.5,type:'tank',hp:4,attack:0}];
 E.tick(s,.01);expect(s.player.hp).toBe(75);expect(s.events.find(e=>e.type==='damage')).toMatchObject({x:8,y:10.5,shield:false});
 s.enemies[0].attack=0;E.tick(s,.01);expect(s.player.hp).toBe(75);expect(s.events.filter(e=>e.type==='damage')).toHaveLength(1);
});

test('Combat effects expire and replay clears old impacts and directional warnings',async({page})=>{
 await page.goto('/neonbreach.html');
 const result=await page.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=400;canvas.height=440;
  const renderer=NeonBreachRenderer.create(canvas),ctx=canvas.getContext('2d'),s=NeonBreachEngine.create();
  s.player={x:2.5,y:3.5,a:0,hp:100};
  const pixels=()=>ctx.getImageData(0,0,400,440).data.slice();renderer.render(s);const clean=pixels();
  renderer.event({type:'wall-impact',x:2.96,y:3.5});renderer.event({type:'damage',x:2,y:3.5});renderer.render(s);const active=pixels();
  renderer.render(s,{dt:2});const expired=pixels();
  for(let i=0;i<80;i++)renderer.event({type:'wall-impact',x:2.96,y:3.5});renderer.event({type:'damage',x:2,y:3.5});renderer.reset();renderer.render(s);const replay=pixels();
  return {visible:clean.some((v,i)=>v!==active[i]),expired:clean.every((v,i)=>v===expired[i]),reset:clean.every((v,i)=>v===replay[i])};
 });
 expect(result).toEqual({visible:true,expired:true,reset:true});
});

test('Repair feedback reports actual recovered hull and boost pickups keep their duration',()=>{
 for(const [hp,amount] of [[40,30],[90,10],[100,0]]){
  const s=E.create();s.player.hp=hp;s.pickups=[{x:s.player.x,y:s.player.y,type:'health',life:3}];
  E.tick(s,.01);expect(s.events.find(e=>e.type==='pickup')).toMatchObject({kind:'health',amount});expect(s.player.hp).toBe(hp+amount);expect(s.pickups).toHaveLength(0);
 }
 for(const type of ['shield','overdrive']){
  const s=E.create();s.pickups=[{x:s.player.x,y:s.player.y,type,life:3}];E.tick(s,.01);
  expect(s.events.find(e=>e.type==='pickup')).toMatchObject({kind:type,amount:8});expect(s[type]).toBe(8);
 }
});

test('Target sight respects cover and pickup HUD clears on expiry and replay',async({page})=>{
 await page.goto('/neonbreach.html');
 const result=await page.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=400;canvas.height=440;
  const r=NeonBreachRenderer.create(canvas),c=canvas.getContext('2d'),s=NeonBreachEngine.create();
  const pixels=(x,y,w,h)=>c.getImageData(x,y,w,h).data.slice();
  const equal=(a,b)=>a.every((v,i)=>v===b[i]);
  const paint=dt=>r.render(s,{running:true,dt:dt||0});
  s.player={x:2.5,y:3.5,a:0,hp:100};paint();const empty=pixels(187,188,26,26);
  s.enemies=[{x:5.5,y:3.5,hp:4,maxHp:4,type:'tank'}];paint();const covered=pixels(187,188,26,26);
  const sameCover=equal(empty,covered);
  s.player={x:5.5,y:5.5,a:0,hp:100};s.enemies[0].x=7.5;s.enemies[0].y=5.5;
  // Sample the fully covered center, not the antialiased fractional edge.
  paint();const sight=[...pixels(199,202,1,1)];
  const clean=pixels(10,365,130,20);r.event({type:'pickup',kind:'health',amount:10});paint();const repair=pixels(10,365,130,20);
  paint(2);const expired=pixels(10,365,130,20);r.event({type:'pickup',kind:'shield',amount:8});r.reset();paint();const reset=pixels(10,365,130,20);
  const radar=pixels(328,40,63,63);s.pickups=[{x:2.5,y:2.5,type:'health',life:18}];paint();const marked=pixels(328,40,63,63);s.pickups=[];paint();const removed=pixels(328,40,63,63);
  return {sameCover,sight,notice:!equal(clean,repair),expired:equal(clean,expired),reset:equal(clean,reset),marker:!equal(radar,marked),removed:equal(radar,removed)};
 });
 expect(result).toEqual({sameCover:true,sight:[181,154,255,255],notice:true,expired:true,reset:true,marker:true,removed:true});
});

test('Opening view provides a clear runway and enough space to move',()=>{
 const s=E.create(),p=s.player;
 expect(E.ray(p.x,p.y,p.a)).toBeGreaterThan(8);
 for(let i=0;i<20;i++)E.tick(s,.05,{forward:1});
 expect(p.y).toBeLessThan(14);expect(E.clear(p.x,p.y)).toBe(true);
});

test('Shield visor expires cleanly and damaged robots honor reduced motion',async({page})=>{
 await page.goto('/neonbreach.html');
 const result=await page.evaluate(()=>{
  const canvas=document.createElement('canvas');canvas.width=400;canvas.height=440;
  const r=NeonBreachRenderer.create(canvas),c=canvas.getContext('2d'),s=NeonBreachEngine.create();
  // Inspect effect drawing directly, avoiding backend-specific pixel equality.
  // Keep real canvas drawing enabled while checking fade and motion behavior.
  let visor=[],ellipses=[];
  const stroke=c.stroke.bind(c),ellipse=c.ellipse.bind(c);
  c.stroke=(...args)=>{if(c.strokeStyle==='#76cfff'&&c.lineWidth===2)visor.push(c.globalAlpha);return stroke(...args)};
  c.ellipse=(...args)=>{ellipses.push(args);return ellipse(...args)};
  r.render(s);const clean=visor.length;
  s.shield=8;visor=[];r.render(s);const shield=visor.slice();
  s.shield=.375;visor=[];r.render(s);const fading=visor.slice();
  s.shield=0;visor=[];r.render(s);const expired=visor.length,restored=c.globalAlpha===1;
  s.player={x:5.5,y:5.5,a:0,hp:100};s.enemies=[{x:7.5,y:5.5,hp:1,maxHp:4,type:'tank',phase:0}];
  const original=Arcade.reducedMotionEnabled;
  const sample=time=>{s.time=time;ellipses=[];r.render(s);return ellipses.slice()};
  Arcade.reducedMotionEnabled=()=>false;const movingA=sample(0),movingB=sample(1);
  Arcade.reducedMotionEnabled=()=>true;const calmA=sample(0),calmB=sample(1);Arcade.reducedMotionEnabled=original;
  return {clean,shield:shield.length,fading:fading.length,dimmed:fading[0]<shield[0],expired,restored,
   animated:JSON.stringify(movingA)!==JSON.stringify(movingB),calm:JSON.stringify(calmA)===JSON.stringify(calmB),smokeRemoved:calmA.length===movingA.length-3};
 });
 expect(result).toEqual({clean:0,shield:10,fading:10,dimmed:true,expired:0,restored:true,animated:true,calm:true,smokeRemoved:true});
});

test('New waves stay far ahead of the player and spread robots apart',()=>{
 let checked=0;
 for(let y=1;y<17;y++)for(let x=1;x<17;x++)if(E.clear(x+.5,y+.5))for(let a=0;a<8;a++){
  const s=E.create(()=>.41);Object.assign(s.player,{x:x+.5,y:y+.5,a:a*Math.PI/4});E.spawn(s);
  for(let i=0;i<s.enemies.length;i++){
   const e=s.enemies[i],bearing=E.angle(Math.atan2(e.y-s.player.y,e.x-s.player.x)-s.player.a);
   expect(Math.hypot(e.x-s.player.x,e.y-s.player.y)).toBeGreaterThanOrEqual(E.SPAWN_DISTANCE);
   expect(Math.abs(bearing)).toBeLessThanOrEqual(E.SPAWN_ARC+.00001);
   expect(e.spawn).toBe(E.SPAWN_DELAY);
   for(let j=0;j<i;j++)expect(Math.hypot(e.x-s.enemies[j].x,e.y-s.enemies[j].y)).toBeGreaterThanOrEqual(E.SPAWN_SEPARATION);
   checked++;
  }
  if(!s.enemies.length){expect(s.wave).toBe(0);expect(s.score).toBe(0);expect(s.spawnBlocked).toBe(true)}
 }
 expect(checked).toBeGreaterThan(1000);
 const s=E.create();Object.assign(s.player,{x:1.5,y:1.5,a:-Math.PI*3/4});E.spawn(s);expect(s.spawnBlocked).toBe(true);s.player.a=Math.PI/4;E.spawn(s);expect(s.enemies.length).toBeGreaterThan(0);expect(s.wave).toBe(1);
});
test('Materializing robots stay harmless and extend warning time when the player approaches',()=>{
 const s=E.create();s.wave=2;const robot={x:6.5,y:10.5,type:'sentry',hp:2,attack:0,spawn:E.SPAWN_DELAY,phase:0};s.enemies=[robot];
 for(let i=0;i<Math.ceil(E.SPAWN_DELAY/.05)-1;i++)E.tick(s,.05);
 expect(robot.x).toBe(6.5);expect(robot.y).toBe(10.5);expect(s.shots).toHaveLength(0);expect(s.player.hp).toBe(100);
 Object.assign(s.player,{x:6.5,y:13.5});for(let i=0;i<60;i++)E.tick(s,.05);
 expect(Math.hypot(s.player.x-robot.x,s.player.y-robot.y)).toBeLessThan(E.SPAWN_PLAYER_BUFFER);
 expect(robot.spawn).toBeGreaterThan(0);expect(s.shots).toHaveLength(0);expect(s.player.hp).toBe(100);
 s.player.y=15.5;for(let i=0;i<30;i++)E.tick(s,.05);expect(robot.spawn).toBe(0);expect(s.events.some(e=>e.type==='robot-fire')).toBe(true);
});

test('Neon Breach keeps moving and aiming when pointer capture fails',async({page})=>{
 await page.goto('/neonbreach.html');
 await page.evaluate(()=>{
  Element.prototype.setPointerCapture=()=>{throw new DOMException('Pointer is no longer active','NotFoundError')};
  const tick=NeonBreachEngine.tick;
  NeonBreachEngine.tick=(s,dt,input)=>{window.breachObserved={input:{...input},angle:s.player.a};return tick(s,dt,input)};
 });
 await page.locator('#startButton').click();
 await expect(page.locator('#gameStatus')).toHaveText('Running',{timeout:10000});
 await expect.poll(()=>page.evaluate(()=>!!window.breachObserved)).toBe(true);
 const errors=[];page.on('pageerror',error=>errors.push(error.message));
 const pad=await page.locator('#movePad').boundingBox();
 await page.locator('#movePad').dispatchEvent('pointerdown',{pointerId:42,clientX:pad.x+pad.width/2+20,clientY:pad.y+pad.height/2});
 await expect.poll(()=>page.evaluate(()=>window.breachObserved.input.strafe)).toBeGreaterThan(.5);
 await page.locator('body').dispatchEvent('pointermove',{pointerId:42,clientX:pad.x,clientY:pad.y+pad.height/2});
 await expect.poll(()=>page.evaluate(()=>window.breachObserved.input.strafe)).toBeLessThan(-.5);
 await page.locator('#game').dispatchEvent('pointerdown',{pointerId:43,clientX:100});
 const before=await page.evaluate(()=>window.breachObserved.angle);
 await page.locator('body').dispatchEvent('pointermove',{pointerId:43,clientX:130});
 await expect.poll(()=>page.evaluate(()=>window.breachObserved.angle)).not.toBe(before);
 await page.locator('body').dispatchEvent('pointercancel',{pointerId:42});
 await expect.poll(()=>page.evaluate(()=>window.breachObserved.input.strafe)).toBe(0);
 expect(errors).toEqual([]);
});

test('Neon Breach native rewarded play restarts the same game once',async({page})=>{
 await page.goto('/neonbreach.html');
 await page.evaluate(()=>{
  // Seed an exhausted daily allowance; consume() locks until the next frame.
  Arcade.remaining('neonBreach');
  localStorage.setItem('neonBreachGamesPlayed',String(Arcade.FREE_PLAYS));
  window.adCalls=0;
  window.EarnlyNativeAds={isNative:true,testMode:true,showRewarded:async()=>{window.adCalls++;return {earned:true}}};
 });
 await page.locator('#startButton').click();
 await page.getByRole('button',{name:/Watch test ad.*Play Again/}).click();
 await expect(page.locator('#gameStatus')).toHaveText('Running',{timeout:10000});
 await expect(page).toHaveURL(/neonbreach.html$/);
 await expect(page.locator('#plays')).toHaveText('0');
 expect(await page.evaluate(()=>window.adCalls)).toBe(1);
});

test('Touch-only controls move the player, aim and fire together without pointer events',async({page})=>{
 await page.goto('/neonbreach.html');
 await page.evaluate(()=>{
  const tick=NeonBreachEngine.tick;
  NeonBreachEngine.tick=(s,dt,input)=>{tick(s,dt,input);window.touchObserved={input:{...input},x:s.player.x,y:s.player.y,angle:s.player.a,fired:s.fired}};
  // Some embedded views cancel the pointer stream while retaining touches.
  for(const type of ['pointerdown','pointermove','pointerup'])window.addEventListener(type,e=>{if(e.pointerType==='touch')e.stopImmediatePropagation()},{capture:true});
  window.sendBreachTouch=(selector,type,identifier,x,y)=>{
   const target=document.querySelector(selector),r=target.getBoundingClientRect();
   const point={identifier,target,clientX:r.left+r.width/2+x,clientY:r.top+r.height/2+y};
   const event=new Event(type,{bubbles:true,cancelable:true});
   Object.defineProperty(event,'changedTouches',{value:[point]});target.dispatchEvent(event);
  };
 });
 await page.locator('#startButton').click();await expect(page.locator('#gameStatus')).toHaveText('Running',{timeout:10000});
 await expect.poll(()=>page.evaluate(()=>!!window.touchObserved)).toBe(true);
 const start=await page.evaluate(()=>window.touchObserved);
 await page.evaluate(()=>{
  sendBreachTouch('#movePad','touchstart',7,0,-28);
  sendBreachTouch('#fireButton','touchstart',8,0,0);
  sendBreachTouch('#game','touchstart',9,0,0);
 });
 await expect.poll(()=>page.evaluate(()=>touchObserved.y)).toBeLessThan(start.y-.1);
 await expect.poll(()=>page.evaluate(()=>touchObserved.fired)).toBeGreaterThan(0);
 // Cross-control WebKit gestures may target the common ancestor, not the pad.
 expect(await page.evaluate(()=>['gesturestart','gesturechange','gestureend'].map(type=>{
  const event=new Event(type,{bubbles:true,cancelable:true});document.body.dispatchEvent(event);return event.defaultPrevented;
 }))).toEqual([true,true,true]);
 await expect.poll(()=>page.evaluate(()=>touchObserved.input)).toMatchObject({forward:.875,fire:true});

 await page.evaluate(()=>sendBreachTouch('#game','touchmove',9,30,0));
 await expect.poll(()=>page.evaluate(()=>touchObserved.angle)).not.toBe(start.angle);
 // Ending aim must not stop either of the other fingers.
 await page.evaluate(()=>sendBreachTouch('#game','touchend',9,30,0));
 await expect.poll(()=>page.evaluate(()=>touchObserved.input)).toMatchObject({forward:.875,fire:true});
 await page.evaluate(()=>sendBreachTouch('#movePad','touchcancel',7,0,-28));
 await expect.poll(()=>page.evaluate(()=>touchObserved.input)).toMatchObject({forward:0,strafe:0,fire:true});
 await page.evaluate(()=>sendBreachTouch('#fireButton','touchend',8,0,0));
 await expect.poll(()=>page.evaluate(()=>touchObserved.input.fire)).toBe(false);
 await expect(page.locator('#moveKnob')).toHaveAttribute('style','');
 // Reusing a touch identifier after cancellation must work, and pause clears it.
 await page.evaluate(()=>sendBreachTouch('#movePad','touchstart',7,25,0));
 await expect.poll(()=>page.evaluate(()=>touchObserved.input.strafe)).toBeGreaterThan(.5);
 await page.locator('#earnlyPauseButton').click();await expect(page.locator('#moveKnob')).toHaveAttribute('style','');
 await page.locator('#earnlyPauseButton').click();
 await expect.poll(()=>page.evaluate(()=>touchObserved.input)).toMatchObject({forward:0,strafe:0,fire:false});
 // A Safari history restore keeps the round paused and its touch listeners alive.
 await page.evaluate(()=>{
  window.dispatchEvent(new PageTransitionEvent('pagehide',{persisted:true}));
  window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true}));
 });
 await expect(page.locator('#gameStatus')).toHaveText('Paused');
 await page.evaluate(()=>{
  const r=document.querySelector('#movePad').getBoundingClientRect();
  const event=new Event('touchstart',{bubbles:true,cancelable:true});
  Object.defineProperty(event,'changedTouches',{value:[{identifier:7,clientX:r.left+r.width/2,clientY:r.top+r.height/2-28}]});
  document.body.dispatchEvent(event);
 });
 await expect(page.locator('#gameStatus')).toHaveText('Running');
 await expect.poll(()=>page.evaluate(()=>touchObserved.input.forward)).toBeGreaterThan(.5);
 await page.evaluate(()=>sendBreachTouch('#movePad','touchend',7,0,-28));
 await expect.poll(()=>page.evaluate(()=>touchObserved.input.forward)).toBe(0);

});


// Coordinate-based touches exercise hit testing, unlike dispatchEvent on a
// selected element. Run the bundled app assets as well as the website assets.
for (const root of ['', '/www']) {
  for (const viewport of [{ width: 390, height: 844 }, { width: 375, height: 667 }, { width: 844, height: 390 }]) {
    test(`Neon Breach touch targets ${root || '/'} ${viewport.width}x${viewport.height}`, async ({ browser }) => {
      const context = await browser.newContext({ viewport, hasTouch: true, isMobile: true });
      const page = await context.newPage();
      try {
        await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
        await page.addInitScript(() => localStorage.setItem('arcadeSound', 'off'));
        await page.goto(`http://127.0.0.1:4173${root}/neonbreach.html`);
        await page.locator('#startButton').tap();
        await expect(page.locator('#gameStatus')).toHaveText('Running', { timeout: 10000 });
        await page.evaluate(() => {
          window.controlTouches = [];
          document.addEventListener('touchstart', event => {
            window.controlTouches.push({
              target: event.target.closest('#movePad,#fireButton,#game')?.id || event.target.id || event.target.tagName,
              knob: document.getElementById('moveKnob').style.transform
            });
          });
        });
        for (const id of ['movePad', 'fireButton', 'game']) {
          const box = await page.locator('#' + id).boundingBox();
          expect(box).not.toBeNull();
          const x = box.x + box.width / 2, y = box.y + box.height / 4;
          expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(viewport.width);
          expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(viewport.height);
          // Do not let Locator.tap scroll or retry around an overlay.
          await page.touchscreen.tap(x, y);
          await expect.poll(() => page.evaluate(() => controlTouches.at(-1)?.target)).toBe(id);
          if (id === 'movePad') {
            expect(await page.evaluate(() => controlTouches.at(-1).knob)).toMatch(/translate/);
            await expect(page.locator('#moveKnob')).toHaveAttribute('style', '');
          }
        }
      } finally {
        await context.close();
      }
    });
  }
}


test('Opt-in control check shows input acceptance and real movement without covering controls',async({page})=>{
 await page.goto('/neonbreach.html');
 const panel=page.locator('#breachControlReadout');
 await expect(panel).toBeHidden();
 await page.locator('#breachHelp').click();await page.locator('#breachControlCheck').click();
 await expect(panel).toContainText('CONTROL CHECK v2');
 await expect(panel).toHaveCSS('pointer-events','none');
 await page.locator('#startButton').click();
 await expect(page.locator('#gameStatus')).toHaveText('Running',{timeout:10000});
 await page.evaluate(()=>{
  const target=document.getElementById('movePad'),r=target.getBoundingClientRect();
  const event=new Event('touchstart',{bubbles:true,cancelable:true});
  Object.defineProperty(event,'changedTouches',{value:[{identifier:21,target,clientX:r.left+r.width/2,clientY:r.top+r.height/2-28}]});
  target.dispatchEvent(event);
 });
 await expect(panel).toContainText('Accepted 1 · move');
 await expect(panel).toContainText('touchstart:movePad');
 await expect.poll(async()=>Number((await panel.textContent()).match(/moved ([\d.]+)/)[1])).toBeGreaterThan(.1);
 await page.evaluate(()=>{
  const event=new Event('touchend',{bubbles:true,cancelable:true});
  Object.defineProperty(event,'changedTouches',{value:[{identifier:21}]});document.dispatchEvent(event);
 });
 await expect(panel).toContainText('Move 0.00, 0.00');
 await expect(panel).toContainText('Accepted 1 · move');
 await page.locator('#breachHelp').click();await page.locator('#breachControlCheck').click();await expect(panel).toBeHidden();
 await page.locator('#breachHelp').click();await page.locator('#breachControlCheck').click();await expect(panel).toContainText('Accepted 0 · none');
});

test('Gameplay surfaces suppress browser zoom and drag gestures without blocking settings',async({page})=>{
 await page.goto('/neonbreach.html');
 const cancelled=await page.evaluate(()=>{
  const out={};
  for(const id of ['game','movePad','fireButton','breachControls','soundButton']){
   out[id]=['gesturestart','gesturechange','gestureend','dblclick','dragstart','contextmenu'].map(type=>{
    const e=new Event(type,{bubbles:true,cancelable:true});document.getElementById(id).dispatchEvent(e);return e.defaultPrevented;
   });
  }
  return out;
 });
 for(const id of ['game','movePad','fireButton','breachControls'])expect(cancelled[id]).toEqual([true,true,true,true,true,true]);
 expect(cancelled.soundButton).toEqual([false,false,false,false,false,false]);
});


test('Touch pointer fallback hands off to touch events without losing movement',async({page})=>{
 await ready(page);
 await page.evaluate(()=>{
  const tick=NeonBreachEngine.tick;
  NeonBreachEngine.tick=(s,dt,input)=>{tick(s,dt,input);window.hybrid={...input,x:s.player.x,y:s.player.y}};
 });
 const pad=page.locator('#movePad'),box=await pad.boundingBox();
 await pad.dispatchEvent('pointerdown',{pointerType:'touch',pointerId:31,button:0,clientX:box.x+box.width/2,clientY:box.y+box.height/2-28});
 await expect.poll(()=>page.evaluate(()=>window.hybrid?.forward)).toBeGreaterThan(.8);
 const y=await page.evaluate(()=>hybrid.y);
 await expect.poll(()=>page.evaluate(()=>hybrid.y)).toBeLessThan(y-.1);
 await page.evaluate(()=>{
  const target=document.getElementById('movePad'),r=target.getBoundingClientRect();
  const event=new Event('touchstart',{bubbles:true,cancelable:true});
  Object.defineProperty(event,'changedTouches',{value:[{identifier:41,target,clientX:r.left+r.width/2+28,clientY:r.top+r.height/2}]});target.dispatchEvent(event);
 });
 await pad.dispatchEvent('pointercancel',{pointerType:'touch',pointerId:31});
 await expect.poll(()=>page.evaluate(()=>hybrid.strafe)).toBeGreaterThan(.8);
 await page.evaluate(()=>{
  const e=new Event('touchend',{bubbles:true,cancelable:true});Object.defineProperty(e,'changedTouches',{value:[{identifier:41}]});document.dispatchEvent(e);
 });
 await expect.poll(()=>page.evaluate(()=>hybrid.strafe)).toBe(0);
 await pad.dispatchEvent('pointerdown',{pointerType:'touch',pointerId:32,button:0,clientX:box.x+box.width/2,clientY:box.y+box.height/2+28});
 await expect.poll(()=>page.evaluate(()=>hybrid.forward)).toBeLessThan(-.8);
 await pad.dispatchEvent('pointerup',{pointerType:'touch',pointerId:32});
 await expect.poll(()=>page.evaluate(()=>hybrid.forward)).toBe(0);
});

test('Help keeps optional control check reachable on short phones during a round',async({page})=>{
 await page.setViewportSize({width:375,height:667});await ready(page);
 await expect(page.locator('#breachControlCheck')).toBeHidden();
 const b=await page.locator('#breachHelp').boundingBox();
 expect(b.y).toBeGreaterThan(0);expect(b.y+b.height).toBeLessThan(667);
 await page.locator('#breachHelp').click();await page.locator('#breachControlCheck').click();await expect(page.locator('#breachControlReadout')).toBeVisible();
});

// Model an embedded view delivering a finger event to a neighbouring element.
// Hit testing must use each finger's position, not the event's shared target.
test('Finger coordinates route retargeted MOVE and FIRE independently',async({page})=>{
 await page.goto('/neonbreach.html');
 await page.evaluate(()=>{
  const tick=NeonBreachEngine.tick;
  NeonBreachEngine.tick=(s,dt,input)=>{tick(s,dt,input);window.hitObserved={...input,x:s.player.x,y:s.player.y,fired:s.fired}};
  window.hitTouch=(type,points,target='#game')=>{
   const e=new Event(type,{bubbles:true,cancelable:true});
   Object.defineProperty(e,'changedTouches',{value:points.map(([selector,identifier,dx=0,dy=0])=>{
    const el=document.querySelector(selector),r=el.getBoundingClientRect();
    return {identifier,target:document.querySelector(target),clientX:r.left+r.width/2+dx,clientY:r.top+r.height/2+dy};
   })});
   document.querySelector(target).dispatchEvent(e);
  };
 });
 await page.locator('#startButton').click();await expect(page.locator('#gameStatus')).toHaveText('Running',{timeout:10000});
 await expect.poll(()=>page.evaluate(()=>!!window.hitObserved)).toBe(true);
 const origin=await page.evaluate(()=>hitObserved.y);
 await page.evaluate(()=>hitTouch('touchstart',[['#movePad',71,0,-28],['#fireButton',72]]));
 await expect.poll(()=>page.evaluate(()=>hitObserved.forward)).toBeGreaterThan(.5);
 await expect.poll(()=>page.evaluate(()=>hitObserved.y)).toBeLessThan(origin-.1);
 await expect.poll(()=>page.evaluate(()=>hitObserved.fired)).toBeGreaterThan(0);
 // Leaving the pad must keep the same finger active until it ends.
 await page.evaluate(()=>hitTouch('touchmove',[['#movePad',71,0,-100]]));
 await expect.poll(()=>page.evaluate(()=>hitObserved.forward)).toBe(1);
 await page.evaluate(()=>hitTouch('touchend',[['#fireButton',72]]));
 await expect.poll(()=>page.evaluate(()=>hitObserved.fire)).toBe(false);
 await expect.poll(()=>page.evaluate(()=>hitObserved.forward)).toBe(1);
 await page.evaluate(()=>hitTouch('touchcancel',[['#movePad',71]]));
 await expect.poll(()=>page.evaluate(()=>hitObserved.forward)).toBe(0);
 // An overlay at the same coordinates must not drive the game underneath.
 await page.evaluate(()=>{
  const overlay=document.createElement('div');overlay.id='testTouchOverlay';overlay.style.cssText='position:fixed;inset:0;z-index:999999;background:#0008';document.body.append(overlay);
  hitTouch('touchstart',[['#movePad',73,0,-28]],'#testTouchOverlay');
 });
 await expect.poll(()=>page.evaluate(()=>hitObserved.forward)).toBe(0);
});

test('Wave introductions and incoming warnings stay on separate lines in short and tall arenas',async({page})=>{
 await page.goto('/neonbreach.html');
 const frames=await page.evaluate(()=>{
  const frames=[];
  for(const height of [240,440,600])for(const wave of [1,7]){
   const canvas=document.createElement('canvas');canvas.width=400;canvas.height=height;
   const renderer=NeonBreachRenderer.create(canvas),ctx=canvas.getContext('2d'),s=NeonBreachEngine.create(()=>.37);
   s.wave=wave-1;NeonBreachEngine.spawn(s);renderer.event({type:'wave',wave});
   const calls=[],fill=ctx.fillText.bind(ctx);
   ctx.fillText=(value,x,y,...rest)=>{const size=Number(ctx.font.match(/([\d.]+)px/)[1]);calls.push({value,x,y,size,width:ctx.measureText(value).width});fill(value,x,y,...rest)};
   const before=JSON.stringify(s);renderer.render(s,{running:true});
   const title=calls.find(c=>c.value.startsWith('WAVE ')&&c.size>=20);
   const subtitle=calls.find(c=>/PERIMETER|REINFORCEMENTS/.test(c.value));
   const incoming=calls.find(c=>c.value.includes('ROBOTS INCOMING'));
   frames.push({height,title,subtitle,incoming,unchanged:before===JSON.stringify(s)});
  }
  return frames;
 });
 for(const {height,title,subtitle,incoming,unchanged} of frames){
  expect(unchanged).toBe(true);
  expect(title).toBeTruthy();expect(subtitle).toBeTruthy();expect(incoming).toBeTruthy();
  expect(subtitle.y-subtitle.size).toBeGreaterThan(title.y+3);
  expect(incoming.y-incoming.size).toBeGreaterThan(subtitle.y+3);
  expect(incoming.y).toBeLessThan(height-60);
  expect(incoming.width).toBeLessThan(230);
 }
});

test('Help pauses an active round and hides technical diagnostics by default',async({page})=>{
 await page.setViewportSize({width:390,height:844});await ready(page);
 await expect(page.locator('#breachControlCheck')).toBeHidden();
 await page.locator('#breachHelp').click();
 await expect(page.locator('#breachHelpDialog')).toBeVisible();
 await expect(page.locator('body')).toHaveClass(/earnly-game-paused/);
 await expect(page.locator('#breachHelpDialog')).toContainText('Drag MOVE to walk');
 await page.getByRole('button',{name:'Back to game',exact:true}).click();
 await expect(page.locator('#breachHelpDialog')).toBeHidden();
 await expect(page.locator('body')).not.toHaveClass(/earnly-game-paused/);
 await expect(page.locator('#breachControlReadout')).toBeHidden();
});

test('First movement hints follow real MOVE, AIM and FIRE touches',async({page})=>{
 await page.setViewportSize({width:390,height:844});await ready(page);
 const hint=page.locator('.aim-tip small');
 await expect(hint).toHaveText('First: drag MOVE to walk');
 for(const [id,expected] of [['movePad','Next: drag the arena to aim'],['game','Now: hold FIRE to shoot'],['fireButton','Hold fire · keep moving']]){
  await page.evaluate(id=>{
   const target=document.getElementById(id),r=target.getBoundingClientRect();
   const touch={identifier:77,target,clientX:r.left+r.width/2,clientY:r.top+r.height/2};
   for(const name of ['touchstart','touchend']){
    const event=new Event(name,{bubbles:true,cancelable:true});
    Object.defineProperty(event,'changedTouches',{value:[touch]});target.dispatchEvent(event);
   }
  },id);
  await expect(hint).toHaveText(expected);
 }
 expect(await page.evaluate(()=>localStorage.getItem('earnlyBreachControlsLearned'))).toBe('1');
 await page.reload();
 await expect(hint).toHaveText('Hold fire · keep moving');
});

test('Neon Breach shows separate browser play and App Store paths', async ({ page }) => {
  const appStore = 'https://apps.apple.com/us/app/earnly-arcade/id6814277509';
  await page.setViewportSize({ width: 320, height: 780 });
  for (const prefix of ['', '/www']) {
    await page.goto(prefix + '/index.html');
    const promotion = page.getByRole('region', { name: 'Earnly Arcade for iPhone and Neon Breach' });
    await expect(promotion.getByRole('link', { name: /Download on the App Store/ })).toHaveAttribute('href', appStore);
    await expect(page.locator('#installCard')).toBeVisible();
    await promotion.getByRole('link', { name: /Discover Neon Breach/ }).click();
    await expect(page).toHaveURL(new RegExp(prefix + '/neon-breach[.]html$'));
    await expect(page.getByRole('heading', { name: 'Neon Breach', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: /Download on the App Store/ })).toHaveAttribute('href', appStore);
    await expect(page.locator('.neon-promo-art')).toHaveJSProperty('naturalWidth', 384);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
    await page.getByRole('link', { name: /Play in your browser/ }).click();
    await expect(page).toHaveURL(new RegExp(prefix + '/neonbreach[.]html$'));
    await expect(page.getByRole('button', { name: /Sector Run/ })).toBeVisible();
  }
});

test('Neon Breach shows no App Store promotion inside the native app', async ({ page }) => {
  await page.addInitScript(() => {
    window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'ios' };
  });
  await page.goto('/index.html');
  await expect(page.locator('#neonPromoCard')).toBeHidden();
  await expect(page.getByRole('heading', { name: 'Discover Games', exact: true })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Quick Games' }).getByRole('link')).toHaveCount(3);
  await expect(page.getByRole('group', { name: 'Big Adventure Games' }).getByRole('link')).toHaveCount(3);
});


// Coordinate-based touches exercise hit testing, unlike dispatchEvent on a
// selected element. Run the bundled app assets as well as the website assets.
for (const root of ['', '/www']) {
  for (const viewport of [{ width: 390, height: 844 }, { width: 375, height: 667 }, { width: 844, height: 390 }]) {
    test(`Neon Breach touch targets ${root || '/'} ${viewport.width}x${viewport.height}`, async ({ browser }) => {
      const context = await browser.newContext({ viewport, hasTouch: true, isMobile: true });
      const page = await context.newPage();
      try {
        await page.route('**/*', route => new URL(route.request().url()).hostname === '127.0.0.1' ? route.continue() : route.abort());
        await page.addInitScript(() => localStorage.setItem('arcadeSound', 'off'));
        await page.goto(`http://127.0.0.1:4173${root}/neonbreach.html`);
        await page.locator('#startButton').tap();
        await expect(page.locator('#gameStatus')).toHaveText('Running', { timeout: 10000 });
        await page.evaluate(() => {
          window.controlTouches = [];
          document.addEventListener('touchstart', event => {
            window.controlTouches.push({
              target: event.target.closest('#movePad,#fireButton,#game')?.id || event.target.id || event.target.tagName,
              knob: document.getElementById('moveKnob').style.transform
            });
          });
        });
        for (const id of ['movePad', 'fireButton', 'game']) {
          const box = await page.locator('#' + id).boundingBox();
          expect(box).not.toBeNull();
          const x = box.x + box.width / 2, y = box.y + box.height / 4;
          expect(x).toBeGreaterThan(0); expect(x).toBeLessThan(viewport.width);
          expect(y).toBeGreaterThan(0); expect(y).toBeLessThan(viewport.height);
          // Do not let Locator.tap scroll or retry around an overlay.
          await page.touchscreen.tap(x, y);
          await expect.poll(() => page.evaluate(() => controlTouches.at(-1)?.target)).toBe(id);
          if (id === 'movePad') {
            expect(await page.evaluate(() => controlTouches.at(-1).knob)).toMatch(/translate/);
            await expect(page.locator('#moveKnob')).toHaveAttribute('style', '');
          }
        }
      } finally {
        await context.close();
      }
    });
  }
}
