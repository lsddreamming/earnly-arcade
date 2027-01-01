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
  await page.goto(prefix+'skytown-race.html',{waitUntil:'domcontentloaded'});
  await page.clock.runFor(150);
  await expect(page.locator('#race')).toBeEnabled();
}
async function center(page){return page.evaluate(()=>window.__skyMap.camera.center)}
async function touch(page,el,type,point,id=7) {
  // WebKit Playwright lacks a multi-touch drag API. Synthetic touch PointerEvents
  // exercise pointer handlers; its capture methods are shimmed only for this fixture.
  await page.locator(el).dispatchEvent(type,{pointerId:id,pointerType:'touch',isPrimary:true,bubbles:true,...point});
}
test('classic race static footer remains public, accessible and usable at narrow phone widths without map code',async({page})=>{
  await page.route('https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/**',r=>r.abort());
  for(const size of [{width:320,height:568},{width:390,height:844},{width:844,height:390}]){
    await page.setViewportSize(size);
    await page.goto('/skytown-race.html',{waitUntil:'domcontentloaded'});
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
    await page.locator('[data-filter=big]').click();
    await expect(page.locator('[data-game="skyTownFlyer"]')).toBeVisible();
    await page.locator('#gameSearch').fill('Sky Town Flyer');
    await expect(page.locator('#games .catalog-tile')).toHaveCount(1);
    await expect(page.locator('[data-game="skyTownFlyer"] a.game-play-button')).toHaveAttribute('href','skytown.html');
    await page.locator('[data-game="skyTownFlyer"] a.game-play-button').click();
    await expect(page.getByRole('heading',{name:/sky town flyer/i})).toBeVisible();
    await expect(page.locator('#takeoff')).toBeVisible();
    await expect(page.locator('#classic-race')).toHaveAttribute('href','skytown-race.html');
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
test('classic race live provider map and explicit town search (opt in, internet required)',async({page})=>{
  test.skip(process.env.SKYTOWN_LIVE_MAP!=='1','Separate live-provider check; deterministic suite never hits external services.');
  test.setTimeout(90000);
  await page.goto('/skytown-race.html',{waitUntil:'domcontentloaded'});
  await expect(page.locator('#free')).toBeEnabled({timeout:45000});
  await expect(page.locator('.maplibregl-canvas')).toBeVisible();
  await page.locator('#q').fill('Ponchatoula, Louisiana');
  await page.locator('#go').click();
  await expect(page.locator('#menustatus')).toContainText('Ponchatoula',{timeout:20000});
  await page.locator('#free').click();
  await expect(page.locator('#spd')).toHaveText('168');
});

// Corrected launch: the full, user-tested Claude photo cockpit is the canonical game.
// Original source: skytown-photo@f43a93a2ec01ed5a77252d58df656c34835c74fa.
// A deterministic map fixture isolates flight behavior from the external network.
// It leaves the original jet mesh, flight physics, effects and controls running.
const PHOTO_MAP = `
window.maplibregl = {
 Map: class {
  constructor(opts){
    this.camera={center:opts.center,bearing:0,zoom:opts.zoom}; this.layers=[{id:'base',type:'line',source:'openmaptiles','source-layer':'transportation',layout:{},paint:{}}]; this.sources={openmaptiles:{}};
    this.listeners=[];window.__photoMap=this;setTimeout(()=>{this.listeners.forEach(fn=>fn());},60);
  }
  on(name,fn){if(name==='load')this.listeners.push(fn);}
  addLayer(l){this.layers.push({...l,layout:{...l.layout},paint:{...l.paint}});}
  addSource(k,v){this.sources[k]={...v,setData(d){this.data=d;}};}
  getSource(k){return this.sources[k];} getLayer(id){return this.layers.find(l=>l.id===id);}
  getStyle(){return {layers:this.layers};}
  getLayoutProperty(id,k){return this.getLayer(id)?.layout[k];}
  setLayoutProperty(id,k,v){if(this.getLayer(id))this.getLayer(id).layout[k]=v;}
  setPaintProperty(id,k,v){if(this.getLayer(id))this.getLayer(id).paint[k]=v;}
  setPadding(){} addImage(){} updateImage(){} setLight(){} setPixelRatio(){} triggerRepaint(){}
  querySourceFeatures(){return [];}
  jumpTo(v){this.camera={...this.camera,...v};}
  unproject(){return {lat:30.4388041,lng:-90.4414762};}
 }
};
`;
async function photoSetup(page,prefix='/',query=''){
  await page.addInitScript(()=>{
    localStorage.setItem('skytown-quiet','1');
    Object.defineProperty(navigator,'geolocation',{value:{getCurrentPosition(_ok,fail){fail({code:1});}}});
  });
  await page.route('https://**/*',r=>r.abort());
  await page.route('https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.js',r=>r.fulfill({body:PHOTO_MAP,contentType:'application/javascript'}));
  await page.route('https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.css',r=>r.fulfill({body:'',contentType:'text/css'}));
  await page.route('https://nominatim.openstreetmap.org/search?**',r=>r.fulfill({json:[town],headers:{'access-control-allow-origin':'*'}}));
  await page.goto(prefix+'skytown.html'+query,{waitUntil:'domcontentloaded'});
  await expect(page.locator('#takeoff')).toBeEnabled();
}
test('upgraded photo cockpit and complete information nav survive unavailable map services',async({page})=>{
  await page.route('https://**/*',r=>r.abort());
  for(const prefix of ['/','/www/']){
    for(const size of [{width:320,height:568},{width:390,height:844},{width:844,height:390}]){
      await page.setViewportSize(size);
      await page.goto(prefix+'skytown.html',{waitUntil:'domcontentloaded'});
      await expect(page.getByRole('heading',{name:/sky town flyer/i})).toBeVisible();
      await expect(page.locator('#takeoff')).toBeDisabled();
      await expect(page.locator('meta[name=robots][content*=noindex]')).toHaveCount(0);
      await expect(page.locator('#classic-race')).toHaveAttribute('href','skytown-race.html');
      const nav=page.getByRole('navigation',{name:'Site information',exact:true});
      for(const target of ['index.html','games.html','about.html','game-guides.html','support.html','privacy.html','terms.html']){
        const link=nav.locator('a[href="'+target+'"]');
        await link.scrollIntoViewIfNeeded();
        await expect(link).toBeVisible();
        expect(await link.evaluate(el=>el.getBoundingClientRect().height)).toBeGreaterThanOrEqual(44);
        expect((await page.request.get(prefix+target)).ok()).toBeTruthy();
      }
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(size.width+1);
    }
  }
});
test('upgraded original satellite sources, 3D jet, throttle, braking and weather are retained',async({page})=>{
  test.setTimeout(60000);
  await photoSetup(page);
  const layers=await page.evaluate(()=>({sources:window.__photoMap.sources,layers:window.__photoMap.layers.map(l=>l.id)}));
  expect(layers.sources.globe.tiles[0]).toContain('s2cloudless');
  expect(layers.sources.photo.tiles[0]).toContain('USGSImageryOnly');
  expect(layers.layers).toEqual(expect.arrayContaining(['dome','marks','nm-famous','nm-pin-dot','glow-road']));
  await page.locator('#takeoff').click();
  await expect(page.locator('#start')).toHaveClass(/gone/);
  for(const id of ['jet','radar','lever','brake','roll','warp','time','orbit','places','stick'])await expect(page.locator('#'+id)).toBeVisible();
  expect(await page.locator('#jet').evaluate(c=>c instanceof HTMLCanvasElement)).toBe(true);
  await expect.poll(async()=>Number((await page.locator('#hud').textContent()).match(/([0-9,]+) MPH/)?.[1].replaceAll(',','')||0),{timeout:15000}).toBeGreaterThan(80);
  await page.locator('#lever').evaluate(e=>{e.setPointerCapture=()=>{};});
  const lever=await page.locator('#lever').boundingBox();
  await touch(page,'#lever','pointerdown',{clientX:lever.x+20,clientY:lever.y+25});
  await touch(page,'#lever','pointerup',{clientX:lever.x+20,clientY:lever.y+25});
  await expect(page.locator('#lever span.on')).toHaveText('HIGH');
  await expect.poll(async()=>Number((await page.locator('#hud').textContent()).match(/([0-9,]+) MPH/)?.[1].replaceAll(',','')||0),{timeout:18000}).toBeGreaterThan(300);
  await page.locator('#brake').dispatchEvent('pointerdown');
  await expect(page.locator('#brake')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#lever span.on')).toHaveText('OFF');
  await expect.poll(async()=>Number((await page.locator('#hud').textContent()).match(/([0-9,]+) MPH/)?.[1].replaceAll(',','')||0),{timeout:12000}).toBeLessThan(30);
  await page.locator('#roll').click();
  await page.locator('#time').click(); await expect(page.locator('#world')).toHaveClass(/dusk/);
  await page.locator('#time').click(); await expect(page.locator('#world')).toHaveClass(/night/);
  await page.locator('#places').click(); await expect(page.locator('#list')).toHaveClass(/open/);
  await expect(page.locator('#list').getByRole('button',{name:/Paris/})).toBeVisible();
  await page.locator('#places').click();
  await page.locator('#flight-menu').click(); await expect(page.locator('#start')).not.toHaveClass(/gone/);
  const camera=await page.evaluate(()=>window.__photoMap.camera.center);
  await page.waitForTimeout(500);expect(await page.evaluate(()=>window.__photoMap.camera.center)).toEqual(camera);
  await page.locator('#takeoff').click();await expect(page.locator('#start')).toHaveClass(/gone/);
});
test('upgraded hypersonic and orbit preserve pin diving and shareable town search',async({page})=>{
  test.setTimeout(150000);
  // Busy Mac runners can go many seconds between drawn frames. Count them, so a
  // failure says whether the page stopped drawing or the flight itself broke.
  const pageErrors=[];page.on('pageerror',e=>pageErrors.push(e.message));
  await page.addInitScript(()=>{window.__frames=0;const next=window.requestAnimationFrame.bind(window);window.requestAnimationFrame=fn=>next(t=>{window.__frames++;fn(t);});});
  await photoSetup(page,'/','?town=Ponchatoula%2C+Louisiana');
  await expect(page.locator('#start-status')).toContainText('Ponchatoula');
  await expect(page.locator('#q')).toHaveValue('Ponchatoula, Louisiana');
  await page.locator('#takeoff').click();
  await page.locator('#q').fill('Ponchatoula, Louisiana');
  await page.waitForTimeout(1150);
  await page.locator('#q').press('Enter');
  await expect(page.locator('#msg')).toContainText('Next stop: Ponchatoula');
  // Exercise the original destination trip, then a separate hypersonic and globe flight.
  await page.locator('#flight-menu').click();
  await expect(page.locator('#shareTown')).toBeVisible();
  await page.locator('#takeoff').click();
  // Give the existing trip time to settle; starting orbit also safely ends its trip.
  // The button must stay the same during a trip: replacing its icon every frame loses the tap in Safari.
  expect(await page.evaluate(async()=>{const icon=document.getElementById('orbit').firstChild,from=window.__frames;while(window.__frames<from+5)await new Promise(r=>setTimeout(r,20));return document.getElementById('orbit').firstChild===icon;})).toBe(true);
  const before=await page.evaluate(()=>window.__frames);
  await page.locator('#orbit').click();
  try{await expect(page.locator('body')).toHaveClass(/hyper/,{timeout:45000});}
  catch(error){
    const state=await page.evaluate(()=>({frames:window.__frames,visibility:document.visibilityState,hud:document.getElementById('hud').textContent,message:document.getElementById('msg').textContent,menuClosed:document.getElementById('start').classList.contains('gone')}));
    throw new Error('Orbit never took over: '+JSON.stringify({...state,framesSinceTap:state.frames-before,pageErrors})+'\n'+error.message);
  }
  await expect(page.locator('body')).toHaveClass(/planet/,{timeout:30000});
  await expect(page.locator('#dive')).toBeVisible();
  await expect(page.locator('#down')).toBeVisible();
  await page.locator('#dive').click();
  await expect(page.locator('#msg')).toContainText('Diving');
});
test('upgraded default game records play history without changing Arcade Coins',async({page})=>{
  await photoSetup(page,'/www/');
  await page.evaluate(()=>{localStorage.setItem('points','123');localStorage.setItem('arcadeRecentGames','["snake"]');});
  await page.locator('#takeoff').click();
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('arcadeRecentGames')))).toEqual(['skyTownFlyer','snake']);
  expect(await page.evaluate(()=>localStorage.getItem('points'))).toBe('123');
  await page.goto('/www/index.html');
  const banner=page.locator('#homeContinueTrack a').first();
  await expect(banner).toHaveAttribute('href','skytown.html');
});
