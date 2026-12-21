const {test, expect} = require('@playwright/test');
test.use({serviceWorkers:'block',storageState:{cookies:[],origins:[]}});

// The two helpers below are injected only into the localhost practice module.
// No hooks or recorded poses are included in the deployed game.
// Paste into the isolated practice page's module. Keep the entire loop synchronous.
function driveLoop(mobile, sample, routeName) {
  if (menu.open || stopped || careerMode || careerStorage || game.workshop || game.state.mission)
    throw Error('Expected unpaused free practice');
  const road = world.roads.find(r => r.id === 'HB-4/DT-2');
  if (road?.width !== 18 || world.quayFixtures.filter(f => f.kind === 'causeway-rail').length !== 24)
    throw Error('Missing second crossing or rails');

  const buttons = ['throttle', 'brake', 'left', 'right'].map((name, i) => {
    const code = ['KeyW', 'KeyS', 'KeyA', 'KeyD'][i];
    if (!mobile) return down => window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup',
      {code, key: code.slice(-1).toLowerCase(), bubbles: true, cancelable: true}));
    const pad = document.querySelector('[data-hold="' + name + '"]');
    const box = pad?.getBoundingClientRect();
    if (!box?.width || !box.height) throw Error('Missing visible touch control ' + name);
    return down => pad.dispatchEvent(new PointerEvent(down ? 'pointerdown' : 'pointerup', {
      pointerType: 'touch', pointerId: 101 + i, button: 0, buttons: +down, bubbles: true, cancelable: true,
      clientX: box.left + box.width / 2, clientY: box.top + box.height / 2,
    }));
  });
  const active = new Set();
  let events = 0, ticks = 0;
  function press(throttle, brake, steer) {
    const wanted = [throttle, brake, steer < 0, steer > 0];
    for (const i of active) if (!wanted[i]) {
      buttons[i](false);
      active.delete(i);
      events++;
    }
    for (let i = 0; i < buttons.length; i++) if (wanted[i] && !active.has(i)) {
      active.add(i);
      buttons[i](true);
      events++;
    }
    const input = controls();
    if (input.throttle !== +throttle || input.brake !== +brake || input.steer !== steer || input.handbrake !== 0)
      throw Error('Driving controls mismatch at tick ' + ticks + ' ' + JSON.stringify(input));
    return input;
  }

  const crossings = [];
  const route = {
    crossings: ['HB-2','HB-3','HB-4','DT-2','DT-1','HB-5','HB-2','HB-5','DT-1','DT-2','HB-4','HB-3','HB-2'],
    skybridge: ['HB-2','HB-5','DT-1','DT-2','DT-3','HB-4'],
    neon: ['HB-2','HB-5','DT-1','DT-4','DT-3','DT-4'],
  }[routeName];
  let prev;
  press(false, false, 0);
  try {
    for (const id of route) {
      const cp = world.nodes.find(n => n.id === id);
      const crossing = [prev, id].sort().join('/') === 'DT-2/HB-4';
      const east = prev === 'HB-4';
      let samples = 0;
      for (let t = 0; ; t++) {
        const s = game.state, d = Math.hypot(cp.x - s.x, cp.z - s.z);
        if (s.mission || t > 3900 || !Number.isFinite(d) || !Number.isFinite(s.speed + s.heading))
          throw Error('Invalid practice drive to ' + id);
        if (d < 1 && s.speed === 0) {
          if (s.district !== cp.district || (crossing && samples !== 2))
            throw Error('Missed crossing or district at ' + id);
          break;
        }
        const e = Math.atan2(cp.x - s.x, cp.z - s.z) - s.heading;
        const a = Math.atan2(Math.sin(e), Math.cos(e));
        const v = Math.min(Math.abs(a) > .3 ? 5 : 19, Math.sqrt(Math.max(0, d - .2) * 17));
        const input = d < .85 ? press(false, s.speed > 0, 0)
          : press(v > s.speed + .2, s.speed > v + .5, Math.abs(a) < .035 ? 0 : Math.sign(a));
        // As in the route driver, hold each command for four 120 Hz ticks.
        for (let i = 0; i < 4; i++) {
          const step = game.step(1 / 120, input);
          ticks++;
          if (step.collision || step.offroad) throw Error('Collision or off-road on approach to ' + id);
          // ESR-DRIVE-003. Westbound from Skybridge, capture the last clear
          // tick before the original palm impact, then the exit past the lamp.
          if (prev === 'DT-3' && id === 'HB-4' && samples < 2) {
            const target = samples ? 615 : 624.25;
            if (step.x > target) continue;
            if (target - step.x > .25 || Math.abs(step.z - 351.5) > .5 || Math.sin(step.heading) > -.95)
              throw Error('Missed westbound turn at Skybridge');
            sample(samples ? 'skybridge-exit' : 'skybridge-last-clear');
            samples++;
          }
          // Southbound return to Neon Avenue. Capture the Scout one tick
          // before the original palm collision and again past both posts.
          if (prev === 'DT-3' && id === 'DT-4' && samples < 2) {
            const target = samples ? 338 : 347.11;
            if (step.z > target) continue;
            if (target - step.z > .25 || Math.abs(step.x - 627.5) > .5 || Math.cos(step.heading) > -.95)
              throw Error('Missed southbound turn toward Neon Avenue');
            sample(samples ? 'neon-exit' : 'neon-last-clear');
            samples++;
          }
          if (!crossing || samples === 2) continue;
          const target = samples ? 318 : east ? 255 : 381;
          if (east ? step.x < target : step.x > target) continue;
          if (Math.abs(step.x - target) >= 1 || Math.abs(step.z - 360) >= 9)
            throw Error('Missed capture on approach to ' + id);
          if (samples) crossings.push({from: prev, to: id, x: step.x, z: step.z});
          sample(prev + '-to-' + id + (samples ? '-midpoint' : '-approach'));
          samples++;
        }
      }
      prev = id;
    }
  } finally {
    press(false, false, 0);
  }
  if (routeName !== 'crossings') {
    const {carId,x,z,speed,district} = game.state;
    return {carId,ticks,events,finish:{x,z,speed,district}};
  }
  if (crossings.length !== 2) throw Error('Expected both crossings');
  return {crossings, ticks, events};
}

// Read the blue channel immediately before and after the final rain draw.
// A tilted drop should line up better one pixel to the right six rows up
// than directly above. WebGL pixel rows start at the bottom.
function measureRain(before, after, width, height) {
  let lit = 0, tilted = 0, straight = 0;
  const bright = i => after[i] - before[i] >= 8;
  for (let y=0; y<height-6; y++) for (let x=0; x<width-1; x++) {
    const i = 4*(y*width+x)+2;
    if (!bright(i)) continue;
    lit++;
    const j = i + 24*width;
    if (bright(j)) straight++;
    if (bright(j+4)) tilted++;
  }
  return {lit, straight, tilted};
}

function checkRain() {
  const gl = scene.getContext('webgl');
  function pixels() {
    const rgba = new Uint8Array(scene.width * scene.height * 4);
    gl.readPixels(0,0,scene.width,scene.height,gl.RGBA,gl.UNSIGNED_BYTE,rgba);
    return rgba;
  }
  const samples = [];
  try {
    for (const time of ['day','night']) {
      let before;
      window.beforeRain = () => { before = pixels(); };
      renderer.render(game.state, {...drivingSettings(), time, weather:'rain'});
      if (!before || gl.isContextLost()) throw Error('Missing rain pass');
      samples.push({time, ...measureRain(before, pixels(), scene.width, scene.height)});
    }
  } finally {
    delete window.beforeRain;
    renderer.render(game.state, drivingSettings());
  }
  return samples;
}

function runCrossing({mobile, forced, routeName}) {
  const frames = [];
  function checkMode() {
    if (stopped || compatibilityMode !== forced) throw Error('Unexpected graphics mode');
    if (!forced) {
      const gl = scene.getContext('webgl');
      if (!gl || gl.isContextLost()) throw Error('Live WebGL required throughout the crossing');
    }
  }
  // Compare identical poses and lens with just the rail fixtures removed.
  // The wide control also checks the midpoint, where portrait crops the edges.
  function railPixels(viewport) {
    const draw = map => {
      const canvas = document.createElement('canvas');
      if (viewport) {
        canvas.style.cssText = 'position:fixed;left:-200vw;top:0;pointer-events:none';
        canvas.style.width = scene.clientWidth + 'px';
        canvas.style.height = scene.clientHeight + 'px';
        document.body.appendChild(canvas);
      }
      const view = testFallback(canvas, map);
      try {
        if (viewport && (canvas.width !== scene.width || canvas.height !== scene.height))
          throw Error('Mismatched rail viewport');
        view.render(game.state, drivingSettings());
        return new Uint32Array(canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data.buffer);
      } finally { view.dispose(); canvas.remove(); }
    };
    const pixels = draw(world);
    const control = draw({...world,quayFixtures:world.quayFixtures.filter(f=>f.kind!=='causeway-rail')});
    let changed = 0;
    for (let i=0; i<pixels.length; i++) if (pixels[i] !== control[i]) changed++;
    return changed;
  }
  checkMode();
  // Keep the real controls and physics. Advance fixed ticks synchronously so
  // normal animation frames cannot interleave with deterministic steering.
  const result = driveLoop(mobile, name => {
    checkMode();
    renderer.render(game.state, drivingSettings());
    updateHud();
    checkMode();
    const copy = document.createElement('canvas');
    const scale = Math.min(1, 720/Math.max(scene.width,scene.height));
    copy.width = Math.round(scene.width*scale);
    copy.height = Math.round(scene.height*scale);
    const ctx = copy.getContext('2d');
    ctx.drawImage(scene,0,0,copy.width,copy.height);
    const rgba = ctx.getImageData(0,0,copy.width,copy.height).data;
    if (new Set(new Uint32Array(rgba.buffer)).size < 32) throw Error('Blank canvas ' + name);
    const {x,z,speed,district} = game.state;
    frames.push({name,x,z,speed,district,width:copy.width,height:copy.height,png:copy.toDataURL(),
      widePixels:forced && routeName === 'crossings' ? railPixels(false) : null,
      approachPixels:forced && name.endsWith('approach') ? railPixels(true) : null});
  }, routeName);
  checkMode();
  return {...result,frames,mode:compatibilityMode ? 'compatibility' : renderer.mode};
}

for (const prefix of ['/', '/www/']) for (const forced of [false,true]) {
  test('Street Racing canal loop ' + prefix + (forced?' compatibility':' WebGL'), async ({page,context,baseURL,isMobile}, info) => {
    test.setTimeout(90000);
    expect(baseURL).toBe('http://127.0.0.1:4173');
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    const documentURL = baseURL + prefix + 'street-racing.html?practice=1';
    await context.route('**/*', async route => {
      const req = route.request(), url = new URL(req.url()), asset = url.pathname.slice(prefix.length);
      const allowed = req.isNavigationRequest() ? url.href === documentURL :
        !url.search && /^(?:street-racing\.css|street-racing-[a-z-]+\.js|public-info\.css|home-play-history\.js|earnly-icon\.svg)$/.test(asset);
      if (!allowed || url.origin !== baseURL || !url.pathname.startsWith(prefix) || req.method() !== 'GET') {
        errors.push(req.method()+' '+url.pathname);
        return route.abort();
      }
      const response = await route.fetch({maxRedirects:0});
      if (response.status() !== 200) {
        errors.push(asset+' '+response.status());
        return route.abort();
      }
      if (asset === 'street-racing-renderer.js' && !forced && isMobile) {
        const source = await response.text();
        const body = source.replace('pass(3);screen()', 'pass(3);window.beforeRain?.();screen()');
        return route.fulfill({status:200,body,contentType:'text/javascript; charset=utf-8'});
      }
      if (asset !== 'street-racing-main.js') return route.fulfill({response});
      const body = await response.text() +
        "\nimport {createFallbackRenderer as testFallback} from './street-racing-fallback.js';\n" +
        measureRain.toString() + '\nwindow.checkRain = ' + checkRain.toString() + ';\n' +
        driveLoop.toString() + '\nwindow.runCrossing = ' + runCrossing.toString() + ';\n';
      // The patched module has a different byte length from the original response.
      return route.fulfill({status:200,body,contentType:'text/javascript; charset=utf-8'});
    });
    if (forced) await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type,...args) {
        if (/webgl/i.test(type)) { window.deniedWebGL = true; return null; }
        return original.call(this,type,...args);
      };
    });
    await page.goto(documentURL,{waitUntil:'commit'});
    const menu = page.locator('#menu[open]'), gas = page.locator('[data-hold="throttle"]');
    const press = selector => isMobile ? page.locator(selector).tap() : page.locator(selector).click();
    const speed = async () => Number(await page.locator('#speed').textContent());
    const graphics = page.locator('#graphics-status');
    await expect(menu).toBeVisible({timeout:45000});
    await expect(page.locator('#resume')).toHaveText('Start driving');
    await expect(page.locator('#career-panel')).toBeHidden();
    await expect(graphics).toHaveText(forced ? /^Compatibility view/ : /^(WebGL|Software) graphics/);
    if (forced) expect(await page.evaluate(()=>window.deniedWebGL)).toBe(true);
    if (isMobile) {
      await press('#drive-options > summary');
      await page.locator('#settings select[name="steering"]').selectOption('buttons');
      await press('#drive-options > summary');
    }
    // Prove actual unpaused, animated driving before the synchronous loop.
    await press('#resume');
    await expect(menu).toHaveCount(0);
    const pointer = {pointerId:27,pointerType:'touch',button:0,isPrimary:true};
    if (isMobile) {
      await expect(gas).toBeVisible();
      // Check hit targets before synthetic holds so an overlay cannot hide a broken pad.
      for (const action of ['throttle','brake','left','right']) {
        const button = page.locator('[data-hold="' + action + '"]');
        await expect(button).toBeVisible();
        await button.tap({trial:true});
      }
      await gas.dispatchEvent('pointerdown',pointer);
    } else await page.keyboard.down('w');
    try { await expect.poll(speed,{timeout:15000}).toBeGreaterThan(1); }
    finally {
      if (isMobile) await gas.dispatchEvent('pointerup',pointer);
      else await page.keyboard.up('w');
    }
    await info.attach('driving.png',{body:await page.screenshot(),contentType:'image/png'});
    await press('#pause');
    await expect(page.locator('#menu-title')).toHaveText('Paused');
    async function captureRoute(routeName = 'crossings') {
      await press('#reset');
      await expect(menu).toHaveCount(0);
      await expect.poll(speed).toBe(0);
      const result = await page.evaluate(options=>window.runCrossing(options),{mobile:isMobile,forced,routeName});
      const {frames,...summary} = result;
      for (const f of frames) await info.attach(f.name+'.png',{
        body:Buffer.from(f.png.split(',')[1],'base64'),contentType:'image/png'});
      await info.attach(routeName+'.json',{body:JSON.stringify({...summary,frames:frames.map(({png,...data})=>data)}),
        contentType:'application/json'});
      return result;
    }
    const result = await captureRoute();
    const {frames} = result;
    expect(result.crossings.map(c=>[c.from,c.to])).toEqual([['HB-4','DT-2'],['DT-2','HB-4']]);
    expect(frames.map(f=>f.name)).toEqual(['HB-4-to-DT-2-approach','HB-4-to-DT-2-midpoint',
      'DT-2-to-HB-4-approach','DT-2-to-HB-4-midpoint']);
    expect(frames.map(f=>f.district)).toEqual(['HB','DT','DT','HB']);
    expect(new Set(frames.map(f=>f.png)).size).toBe(4);
    expect(forced ? ['compatibility'] : ['webgl','software']).toContain(result.mode);
    for (const frame of frames) {
      if (isMobile) expect(frame.height).toBeGreaterThan(frame.width);
      else expect(frame.width).toBeGreaterThan(frame.height);
      expect(frame.speed).toBeGreaterThan(0);
      if (forced) {
        expect(frame.widePixels,frame.name).toBeGreaterThan(0);
        if (frame.name.endsWith('approach')) expect(frame.approachPixels,frame.name).toBeGreaterThan(0);
      }
    }
    await press('#pause');
    await expect(menu).toBeVisible();
    await expect(graphics).toHaveText(forced ? /^Compatibility view/ : /^(WebGL|Software) graphics/);
    await expect(page.locator('#reload')).toBeHidden();
    // Start each turn from Dock Gate via Recover and keep the reports independent.
    const turn = await captureRoute('skybridge');
    expect(turn.carId).toBe('CAR-001');
    expect(turn.mode).toBe(result.mode);
    expect(turn.frames.map(f=>f.name)).toEqual(['skybridge-last-clear','skybridge-exit']);
    expect(new Set(turn.frames.map(f=>f.png)).size).toBe(2);
    for (const f of turn.frames) {
      expect(f.district).toBe('DT');
      expect(f.speed).toBeGreaterThan(0);
      expect(f.height > f.width).toBe(isMobile);
    }
    expect(turn.finish).toMatchObject({district:'HB',speed:0});
    await press('#pause');
    await expect(menu).toBeVisible();
    const neon = await captureRoute('neon');
    expect(neon.carId).toBe('CAR-001');
    expect(neon.mode).toBe(result.mode);
    expect(neon.frames.map(f=>f.name)).toEqual(['neon-last-clear','neon-exit']);
    expect(new Set(neon.frames.map(f=>f.png)).size).toBe(2);
    for (const f of neon.frames) {
      expect(f.district).toBe('DT');
      expect(f.speed).toBeGreaterThan(0);
      expect(f.height > f.width).toBe(isMobile);
    }
    expect(neon.finish).toMatchObject({district:'DT',speed:0});
    expect(Math.hypot(neon.finish.x-636,neon.finish.z-180)).toBeLessThan(1);
    await press('#pause');
    await expect(menu).toBeVisible();
    await expect(graphics).toHaveText(forced ? /^Compatibility view/ : /^(WebGL|Software) graphics/);
    await expect(page.locator('#reload')).toBeHidden();
    expect(await page.evaluate(()=>localStorage.getItem('earnly-street-racing:early-access:local-career:v1'))).toBeNull();
    if (isMobile && !forced) {
      const samples = await page.evaluate(()=>window.checkRain());
      expect(samples).toHaveLength(2);
      for (const sample of samples) {
        expect(sample.lit, sample.time).toBeGreaterThan(100);
        expect(sample.tilted, sample.time).toBeGreaterThan(sample.straight);
      }
    }
    expect(errors).toEqual([]);
  });
}

// Read the real pinned-contact HUD direction while returning from a junction.
// Instrument only the localhost module, as for the crossing loops above.
function contactTurn(mobile, returning, left) {
  if (menu.open || !careerMode || careerStorage || stopped || game.state.mission)
    throw Error('Expected unsaved career free drive');
  const gl = scene.getContext('webgl');
  if (compatibilityMode || !gl || gl.isContextLost()) throw Error('Live WebGL required for contact guidance');
  const before = game.exportCareerSave();
  const order = ['throttle','brake','left','right'];
  const codes = ['KeyW','KeyS','KeyA','KeyD'];
  const active = new Set();
  let events = 0, ticks = 0;
  const send = (i, down) => {
    if (mobile) {
      const pad = document.querySelector('[data-hold="'+order[i]+'"]');
      const box = pad.getBoundingClientRect();
      if (!box.width || !box.height) throw Error('Hidden control');
      pad.dispatchEvent(new PointerEvent(down?'pointerdown':'pointerup',{
        pointerType:'touch',pointerId:151+i,button:0,buttons:+down,bubbles:true,cancelable:true,
        clientX:box.left+box.width/2,clientY:box.top+box.height/2
      }));
    } else window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{
      code:codes[i],key:codes[i].slice(-1).toLowerCase(),bubbles:true,cancelable:true
    }));
    events++;
  };
  function press(gas, brake, steer) {
    const want = [gas,brake,steer<0,steer>0];
    for (const i of active) if (!want[i]) {send(i,false); active.delete(i);}
    for (let i=0;i<4;i++) if (want[i]&&!active.has(i)) {send(i,true);active.add(i);}
    const input=controls();
    if(input.throttle!==+gas || input.brake!==+brake || input.steer!==steer || input.handbrake!==0)
      throw Error('Unexpected steering input');
    return input;
  }
  const cp = returning ? world.nodes.find(n=>n.id==='HB-1') :
    left ? {x:228,z:-1} : {x:-1,z:180};
  const cues=[];
  let bearing;
  try {
    for (let t=0;t<3900;t++) {
      const s=game.state,d=Math.hypot(cp.x-s.x,cp.z-s.z);
      if(d<1 && s.speed===0) break;
      if (returning && (t%3===0 || bearing===undefined)) {
        updateHud();
        const text=$('instruction').textContent;
        if(cues.at(-1)!==text) cues.push(text);
        bearing=Number.parseFloat($('bearing').style.transform.slice(7));
      }
      const e=returning?bearing:Math.atan2(cp.x-s.x,cp.z-s.z)-s.heading;
      const a=Math.atan2(Math.sin(e),Math.cos(e));
      const v=Math.min(Math.abs(a)>.3?5:19,Math.sqrt(Math.max(0,d-.2)*17));
      const input=d<.85?press(false,s.speed>0,0):
        press(v>s.speed+.2,s.speed>v+.5,Math.abs(a)<.035?0:Math.sign(a));
      for(let i=0;i<4;i++) {
        const step=game.step(1/120,input); ticks++;
        if(step.collision||step.offroad||game.state.mission) throw Error('Contact drive hit an obstacle, left pavement, or started a mission');
      }
    }
  } finally {press(false,false,0);}
  const {x,z,speed}=game.state;
  if(Math.hypot(cp.x-x,cp.z-z)>=1||speed!==0) throw Error('Contact drive did not stop');
  if(game.exportCareerSave()!==before) throw Error('Career state changed during contact drive');
  updateHud();
  renderer.render(game.state,drivingSettings());
  if (stopped || compatibilityMode || gl.isContextLost()) throw Error('Lost graphics during contact drive');
  return {x,z,speed,ticks,events,cues};
}

for(const prefix of ['/','/www/']) {
  test('Street Racing pinned junction return '+prefix, async ({page,context,baseURL,isMobile},info)=>{
    test.setTimeout(90000);
    expect(baseURL).toBe('http://127.0.0.1:4173');
    const documentURL=baseURL+prefix+'street-racing.html';
    const errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await context.route('**/*',async route=>{
      const req=route.request(),url=new URL(req.url()),asset=url.pathname.slice(prefix.length);
      const allowed=req.isNavigationRequest()?url.href===documentURL:
        !url.search&&/^(?:street-racing\.css|street-racing-[a-z-]+\.js|public-info\.css|home-play-history\.js|earnly-icon\.svg)$/.test(asset);
      if(!allowed||url.origin!==baseURL||!url.pathname.startsWith(prefix)||req.method()!=='GET'){
        errors.push(req.method()+' '+url.pathname); return route.abort();
      }
      const response=await route.fetch({maxRedirects:0});
      if(response.status()!==200){errors.push(asset+' '+response.status());return route.abort();}
      if(asset!=='street-racing-main.js')return route.fulfill({response});
      const body=await response.text()+'\nwindow.contactTurn = '+contactTurn.toString()+';\n';
      return route.fulfill({status:200,body,contentType:'text/javascript; charset=utf-8'});
    });
    await page.goto(documentURL,{waitUntil:'commit'});
    const menu=page.locator('#menu[open]');
    const click=selector=>isMobile?page.locator(selector).tap():page.locator(selector).click();
    await expect(menu).toBeVisible({timeout:45000});
    await expect(page.locator('#resume')).toHaveText('Just drive');
    await expect(page.locator('#graphics-status')).toHaveText(/^(WebGL|Software) graphics/);
    if(isMobile){
      await click('#drive-options > summary');
      await page.locator('#settings select[name="steering"]').selectOption('buttons');
      await click('#drive-options > summary');
    }
    await click('#resume');
    await expect(menu).toHaveCount(0);
    const left=prefix==='/www/';
    const out=await page.evaluate(options=>window.contactTurn(options.mobile,false,options.left),{mobile:isMobile,left});
    expect(out.speed).toBe(0);
    expect(out.events).toBeGreaterThan(2);
    await click('#pause');
    await expect(menu).toBeVisible();
    if(!(await page.locator('#mission-list').evaluate(el=>el.open))) await click('#mission-list > summary');
    await click('#contract-MIS-HB-01');
    await expect(menu).toHaveCount(0);
    const direction=left?'left':'right';
    const expected='Slow U-turn '+direction;
    await expect(page.locator('#instruction')).toHaveText(expected);
    await expect(page.locator('#bearing')).toBeVisible();
    const angle=await page.locator('#bearing').evaluate(el=>{
      const r=Number.parseFloat(el.style.transform.slice(7));
      return Math.atan2(Math.sin(r),Math.cos(r));
    });
    expect(Math.sign(angle)).toBe(left?-1:1);
    await info.attach('pinned-uturn.png',{body:await page.screenshot(),contentType:'image/png'});
    const back=await page.evaluate(options=>window.contactTurn(options.mobile,true,options.left),{mobile:isMobile,left});
    expect(back.speed).toBe(0);
    expect(Math.hypot(back.x,back.z)).toBeLessThan(1);
    expect(back.events).toBeGreaterThan(2);
    expect(back.cues[0]).toBe(expected);
    expect(back.cues).toContain('Turn '+direction+' now');
    expect(back.cues).not.toContain('Return to the road');
    await expect(page.locator('#instruction')).toHaveText(isMobile?'Tap here to start':'Click or press M to start');
    await expect(page.locator('#session-tag')).toHaveText('0 Street Cash');
    await click('#pause');
    await expect(menu).toBeVisible();
    expect(await page.evaluate(()=>localStorage.getItem('earnly-street-racing:early-access:local-career:v1'))).toBeNull();
    expect(errors).toEqual([]);
    await info.attach('pinned-turn.json',{body:JSON.stringify({direction,out,back}),contentType:'application/json'});
  });
}
