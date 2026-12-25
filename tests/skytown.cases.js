const { test, expect } = require('@playwright/test');

// Deterministic replacement for third-party network services. This validates
// flight logic and browser UI, not live tiles; the opt-in live check below is separate.
const MAP_JS = `
window.maplibregl = {
  Map: class {
    constructor(opts) {
      this.camera={center:opts.center,bearing:0,zoom:opts.zoom};
      this.layers=[];this.sources={};this.events={};
      window.__skyMap=this;
      setTimeout(()=>this.events.load?.(),100);
    }
    on(name,fn){this.events[name]=fn}
    addControl(){} setPadding(){} setSky(){}
    getStyle(){return {layers:this.layers}}
    addLayer(l){this.layers.push(l)}
    addSource(k,v){this.sources[k]={data:v.data,setData(d){this.data=d}}}
    getSource(k){return this.sources[k]}
    jumpTo(camera){this.camera={...this.camera,...camera}}
  }, AttributionControl:class{}
};
`;
const town = {lon:'-90.4414762',lat:'30.4388041',display_name:'Ponchatoula, Tangipahoa Parish, Louisiana, United States'};
async function setup(page, {searchResult=[town],prefix='/'}={}) {
  await page.addInitScript(()=>{Math.random=()=>0.5;localStorage.setItem('skytown-muted','1');});
  await page.clock.install();
  await page.route('https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.js',r=>r.fulfill({body:MAP_JS,contentType:'application/javascript'}));
  await page.route('https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.css',r=>r.fulfill({body:'',contentType:'text/css'}));
  await page.route('https://nominatim.openstreetmap.org/search?**',r=>r.fulfill({json:searchResult,headers:{'access-control-allow-origin':'*'}}));
  await page.goto(prefix+'skytown.html',{waitUntil:'domcontentloaded'});
  await page.clock.runFor(150);
  await expect(page.locator('#race')).toBeEnabled();
}
async function center(page){return page.evaluate(()=>window.__skyMap.camera.center)}
async function touch(page,el,type,point,id=7) {
  // WebKit Playwright lacks a multi-touch drag API. Synthetic touch PointerEvents
  // exercise pointer handlers; its capture methods are shimmed only for this fixture.
  await page.locator(el).dispatchEvent(type,{pointerId:id,pointerType:'touch',isPrimary:true,bubbles:true,...point});
}
test('static footer remains public, accessible and usable at narrow phone widths without map code',async({page})=>{
  await page.route('https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/**',r=>r.abort());
  for(const size of [{width:320,height:568},{width:390,height:844},{width:844,height:390}]){
    await page.setViewportSize(size);
    await page.goto('/skytown.html',{waitUntil:'domcontentloaded'});
    await expect(page.locator('meta[name=robots][content*=noindex]')).toHaveCount(0);
    await expect(page.locator('#race')).toBeDisabled();
    const nav=page.getByRole('navigation',{name:'Site information',exact:true});
    for(const target of ['index.html','games.html','about.html','game-guides.html','support.html','privacy.html','terms.html']){
      const link=nav.locator('a[href="'+target+'"]');
      await link.scrollIntoViewIfNeeded();
      await expect(link).toBeVisible();
      expect(await link.evaluate(el=>el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
      expect((await page.request.get('/'+target)).ok()).toBeTruthy();
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width+1);
  }
  for(const prefix of ['/','/www/']){
    const html=await (await page.request.get(prefix+'games.html')).text();
    expect(html).toMatch(/href=["'][^"']*skytown\.html/i);
    await page.goto(prefix+'games.html');
    await page.locator('[data-path="deep-session"]').click();
    await expect(page.locator('[data-game="skyTownFlyer"]')).toBeVisible();
    await page.locator('#gameSearch').fill('Sky Town Flyer');
    await expect(page.locator('#games .catalog-tile')).toHaveCount(1);
    await expect(page.locator('[data-game="skyTownFlyer"] a.game-play-button')).toHaveAttribute('href','skytown.html');
    await page.locator('[data-game="skyTownFlyer"] a.game-play-button').click();
    await expect(page.getByRole('heading',{name:'Sky Town Flyer'})).toBeVisible();
  }
});
test('town search moves the stationary menu camera and preserves the selected query',async({page})=>{
  await setup(page);
  const initial=await center(page);await page.clock.runFor(2000);expect(await center(page)).toEqual(initial);
  await page.locator('#q').evaluate(el=>{el.value='Ponchatoula, Louisiana';});
  await page.getByRole('button',{name:'Fly',exact:true}).click();
  await expect(page.locator('#menustatus')).toContainText('Ponchatoula');
  expect(await center(page)).toEqual([-90.4414762,30.4388041]);
  expect(new URL(page.url()).searchParams.get('town')).toBe('Ponchatoula, Louisiana');
  await page.locator('#free').click();await page.clock.runFor(400);
  expect((await center(page))[1]).toBeGreaterThan(30.4388041);
  await expect(page.locator('#spd')).toHaveText('168');
});
test('mobile WebKit accepts town text and submits with the keyboard',async({page,browserName})=>{
  test.skip(browserName!=='webkit','Mobile Safari keyboard regression.');
  await setup(page);
  await page.locator('#q').fill('Ponchatoula, Louisiana');
  await expect(page.locator('#q')).toHaveValue('Ponchatoula, Louisiana');
  await page.locator('#q').press('Enter');
  await expect(page.locator('#menustatus')).toContainText('Ponchatoula');
});
test('no-result search keeps the current map position',async({page})=>{
  await setup(page,{searchResult:[]});const initial=await center(page);
  await page.locator('#q').evaluate(el=>{el.value='No Town Found';});await page.locator('#go').click();
  await expect(page.locator('#menustatus')).toContainText('No match');
  expect(await center(page)).toEqual(initial);
});
test('touch steering, climb, simultaneous boost, cancellation and pause work',async({page})=>{
  await setup(page);
  await page.locator('#free').click();await page.clock.runFor(250);
  await page.evaluate(()=>{for(const id of ['stick','boost']){const e=document.getElementById(id);e.setPointerCapture=()=>{};e.hasPointerCapture=()=>false;}});
  const stick=await page.locator('#stick').boundingBox(), boost=await page.locator('#boost').boundingBox();
  const p={clientX:stick.x+100,clientY:stick.y+20};
  await touch(page,'#stick','pointerdown',p);
  await touch(page,'#boost','pointerdown',{clientX:boost.x+44,clientY:boost.y+44},8);
  await page.clock.runFor(1000);
  await expect(page.locator('#spd')).toHaveText('470');
  expect(Number(await page.locator('#alt').textContent())).toBeGreaterThan(492);
  expect(await page.evaluate(()=>window.__skyMap.camera.bearing)).toBeGreaterThan(10);
  expect(await page.locator('#fuelbar').evaluate(e=>parseFloat(e.style.width))).toBeLessThan(100);
  await touch(page,'#stick','lostpointercapture',p);
  await touch(page,'#boost','pointercancel',{},8);
  await page.clock.runFor(500);await expect(page.locator('#spd')).toHaveText('168');
  expect(await page.locator('#knob').evaluate(e=>e.style.transform)).toBe('');
  await page.locator('#pause').click();const before=await center(page);
  await page.clock.runFor(1500);expect(await center(page)).toEqual(before);
  await expect(page.getByRole('navigation',{name:'Site information',exact:true})).toBeVisible();
  await page.locator('#resume').click();await page.clock.runFor(500);
  expect(await center(page)).not.toEqual(before);
});
test('ring race scores a beam, awards time, pauses the clock and ends with a saved best',async({page})=>{
  test.setTimeout(180000);
  await setup(page);
  // 50ms simulation frames match the game's capped delta; speed up fake-clock replay.
  await page.evaluate(()=>{window.requestAnimationFrame=cb=>setTimeout(()=>cb(performance.now()),50);});
  await page.locator('#race').click();
  await expect(page.locator('#rings')).toHaveText('0');
  await page.clock.runFor(7500); // fixed random produces a beam 550m straight ahead
  await expect(page.locator('#rings')).toHaveText('1');
  expect(Number(await page.locator('#time').textContent())).toBeGreaterThan(60);
  await page.locator('#pause').click();const pausedTime=await page.locator('#time').textContent();
  await page.clock.runFor(3000);await expect(page.locator('#time')).toHaveText(pausedTime);
  await page.locator('#resume').click();
  // Climb above the beam, so further rings do not keep extending the race.
  await page.evaluate(()=>document.body.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowUp',bubbles:true})));
  await page.clock.runFor(6000);
  await page.evaluate(()=>document.body.dispatchEvent(new KeyboardEvent('keyup',{key:'ArrowUp',bubbles:true})));
  await page.clock.runFor(70000);
  await expect(page.locator('#menutext')).toContainText("Time's up");
  expect(Number(await page.evaluate(()=>localStorage.getItem('skytown-best')))).toBeGreaterThanOrEqual(1);
});
// Keep standalone flight history independent from rewarded games and play limits.
for(const [prefix,mode] of [['/','free'],['/www/','race']]){
  test(`starting Sky Town Flyer ${mode} on ${prefix} appears in Continue Playing without spending Coins`,async({page})=>{
    await page.route('https://**/*',r=>r.abort());
    await setup(page,{prefix});
    expect(await page.evaluate(()=>localStorage.getItem('arcadeRecentGames'))).toBeNull();
    await page.evaluate(()=>{localStorage.setItem('points','123');localStorage.setItem('arcadeRecentGames','["snake"]');});
    await page.locator('#'+mode).click();
    expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('arcadeRecentGames')))).toEqual(['skyTownFlyer','snake']);
    expect(await page.evaluate(()=>localStorage.getItem('points'))).toBe('123');
    await page.goto(prefix+'index.html');
    expect(await page.evaluate(()=>Arcade.playedGames())).toEqual(['skyTownFlyer','snake']);
    expect(await page.evaluate(()=>Object.hasOwn(Arcade.names,'skyTownFlyer'))).toBe(false);
    const banner=page.locator('#homeContinueTrack a').first();
    await expect(banner).toHaveAttribute('href','skytown.html');
    await expect(banner).toContainText('Continue Playing');
    await expect(banner).not.toHaveAttribute('data-unlock','');
  });
}
test('live provider map and explicit town search (opt in, internet required)',async({page})=>{
  test.skip(process.env.SKYTOWN_LIVE_MAP!=='1','Separate live-provider check; deterministic suite never hits external services.');
  test.setTimeout(90000);
  await page.goto('/skytown.html',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#free')).toBeEnabled({timeout:45000});
  await expect(page.locator('.maplibregl-canvas')).toBeVisible();
  await page.locator('#q').fill('Ponchatoula, Louisiana');
  await page.locator('#go').click();
  await expect(page.locator('#menustatus')).toContainText('Ponchatoula',{timeout:20000});
  await page.locator('#free').click();
  await expect(page.locator('#spd')).toHaveText('168');
});
