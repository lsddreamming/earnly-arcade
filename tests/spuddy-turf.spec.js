const {test,expect}=require('@playwright/test');
async function frozenClock(page){
  // install() alone still follows real time between runFor calls and input/screenshot work.
  await page.clock.install({time:new Date('2026-01-01T00:00:00Z')});
  await page.clock.pauseAt(new Date('2026-01-01T00:00:01Z'));
}
async function expectSafeStart(page) {
  // Practice leaves home in about half a second. Observe the short window
  // during normal play without relying on the default one-second poll.
  await expect.poll(() => page.locator('#status').textContent(), {intervals: [50]}).toBe('SAFE AT HOME');
}
async function practice(page){await page.goto('/spuddy-turf.html');await page.locator('[data-mode="practice"]').click();await page.locator('#start').click();await expectSafeStart(page);}
test('phone onboarding fits and pad plus pause controls have 44px targets',async({page},info)=>{for(const width of [320,390,440]){await page.setViewportSize({width,height:844});await page.goto('/spuddy-turf.html');await expect(page.locator('#start')).toBeInViewport();expect(await page.locator('#intro').evaluate(el=>el.scrollHeight-el.clientHeight)).toBeLessThanOrEqual(1);expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);for(const button of await page.locator('[data-dir]').all()){const r=await button.boundingBox();expect(r.width).toBeGreaterThanOrEqual(44);expect(r.height).toBeGreaterThanOrEqual(44);}const pause=page.locator('#pause');await expect(pause).toHaveAttribute('aria-label','Pause match');await expect(pause.locator('.pause-icon')).toHaveAttribute('aria-hidden','true');await expect(pause.locator('.pause-icon > span')).toHaveCount(2);const pauseBox=await pause.boundingBox();expect(pauseBox.width).toBeGreaterThanOrEqual(44);expect(pauseBox.height).toBeGreaterThanOrEqual(44);await page.screenshot({path:info.outputPath('spuddy-turf-'+width+'.png')});}});
test('practice starts, pauses without advancing, resumes and offers one results screen',async({page},info)=>{const errors=[];page.on('pageerror',e=>errors.push(e.message));await practice(page);await expect(page.locator('#time')).not.toHaveText('3:00');await page.locator('#pause').click();await expect(page.locator('#pausePanel')).toBeVisible();const clock=await page.locator('#time').textContent();await page.waitForTimeout(500);await expect(page.locator('#time')).toHaveText(clock);await page.locator('#resume').click();await expect(page.locator('#pausePanel')).toBeHidden();await page.locator('[data-dir="1"]').click();await expect(page.locator('#time')).not.toHaveText(clock);await page.locator('#pause').click();await page.locator('#quit').click();await expect(page.locator('#result')).toBeVisible();await expect(page.locator('#pausePanel')).toBeHidden();await expect(page.locator('#reason')).toContainText('Match ended');await page.locator('#replay').click();await expect(page.locator('#result')).toBeHidden();await expectSafeStart(page);await page.locator('#pause').click();await page.screenshot({path:info.outputPath('spuddy-turf-paused.png')});expect(errors).toEqual([]);});
test('swipe input and background pause remain usable',async({page})=>{await practice(page);const box=await page.locator('#turf').boundingBox();await page.mouse.move(box.x+120,box.y+100);await page.mouse.down();await page.mouse.move(box.x+120,box.y+160);await page.mouse.up();await page.evaluate(()=>window.dispatchEvent(new Event('blur')));await expect(page.locator('#pausePanel')).toBeVisible();await page.locator('#resume').click();await expect(page.locator('#pausePanel')).toBeHidden();await expect(page.locator('#time')).not.toHaveText('3:00');});
test('landscape keeps canvas and pause controls accessible',async({page},info)=>{await page.setViewportSize({width:844,height:390});await practice(page);await expect(page.locator('#pause')).toBeInViewport();await expect(page.locator('#turf')).toBeInViewport();await page.locator('#pause').click();await expect(page.locator('#resume')).toBeInViewport();await page.screenshot({path:info.outputPath('spuddy-turf-landscape.png')});});
test('catalog search finds the free solo game',async({page})=>{await page.goto('/games.html');await page.locator('[data-filter=all]').click();const card=page.locator('[data-game="spuddyTurf"]');await expect(card).toBeVisible();await expect(card.locator('a[href="spuddy-turf.html"]')).toBeVisible();});
test('keyboard closes a real loop and banks coverage in the result',async({page},info)=>{await frozenClock(page);await page.goto('/spuddy-turf.html');await page.locator('[data-mode="practice"]').click();await page.locator('#start').click();await expect(page.locator('#status')).toHaveText('Get ready');await page.clock.fastForward(2100);await expect(page.locator('#status')).toHaveText('SAFE AT HOME');await page.clock.runFor(1440);await page.keyboard.press('ArrowDown');await page.clock.runFor(1260);await page.keyboard.press('ArrowLeft');await page.clock.runFor(1440);await page.keyboard.press('ArrowUp');await page.clock.runFor(1260);await expect(page.locator('#toast')).toHaveClass(/show/);await expect(page.locator('#toast')).toHaveText(/Patch claimed · \+[\d.]+%/);await page.screenshot({path:info.outputPath('spuddy-turf-active-capture.png')});await page.locator('#pause').click();const patch=parseFloat(await page.locator('#land').textContent());expect(patch).toBeGreaterThan(4);await page.screenshot({path:info.outputPath('spuddy-turf-claimed.png')});await page.locator('#quit').click();expect(parseFloat(await page.locator('#resultLand').textContent())).toBeGreaterThan(4);await expect(page.locator('#resultStatLabel')).toHaveText('Loops closed');await expect(page.locator('#resultCuts')).toHaveText('1');await expect(page.locator('#best')).toContainText('1 loop closed');});
test('sound preference persists and modes keep separate local bests',async({page})=>{await page.goto('/spuddy-turf.html');await page.locator('#sound').click();await expect(page.locator('#sound')).toHaveAttribute('aria-pressed','true');await page.reload();await expect(page.locator('#sound')).toHaveAttribute('aria-pressed','true');await practice(page);await page.locator('#pause').click();await page.locator('#quit').click();await expect(page.locator('#best')).toContainText('Practice best:');await page.locator('#modes').click();await page.locator('[data-mode="classic"]').click();await page.locator('#start').click();await page.locator('#pause').click();await page.locator('#quit').click();await expect(page.locator('#best')).toContainText('Battle best:');});

test('active controls fit completely in short desktop and phone viewports',async({page})=>{for(const [width,height]of [[1280,720],[390,667],[320,568]]){await page.setViewportSize({width,height});await practice(page);for(const selector of ['#pause','[data-dir=\"0\"]','[data-dir=\"1\"]','[data-dir=\"2\"]','[data-dir=\"3\"]']){const b=await page.locator(selector).boundingBox();expect(b.y).toBeGreaterThanOrEqual(0);expect(b.y+b.height).toBeLessThanOrEqual(height);}await page.locator('#pause').click();}});

test('countdown uses elapsed time after a delayed frame and preserves paused time',async({page})=>{
  await frozenClock(page);await page.goto('/spuddy-turf.html');
  await page.locator('[data-mode="practice"]').click();await page.locator('#start').click();
  await expect(page.locator('#status')).toHaveText('Get ready');
  await page.clock.fastForward(2100);
  await expect(page.locator('#status')).toHaveText('SAFE AT HOME');
  await expect(page.locator('#time')).toHaveText('3:00');
  await page.locator('#pause').click();await page.locator('#quit').click();await page.locator('#modes').click();
  await expect(page.locator('.public-footer')).toBeVisible();
  await page.locator('#start').click();await page.clock.runFor(500);await page.locator('#pause').click();
  await page.clock.fastForward(10000);await page.locator('#resume').click();
  await expect(page.locator('#pausePanel')).toBeHidden();
  await page.clock.runFor(500);await expect(page.locator('#status')).toHaveText('Get ready');
  await page.clock.fastForward(1100);await expect(page.locator('#status')).toHaveText('SAFE AT HOME');
  await expect(page.locator('.public-footer')).toBeHidden();
});


test('live Turf trail cues point toward owned land, pause safely and keep phone controls accessible',async({page},info)=>{
 await frozenClock(page);
 await page.setViewportSize({width:390,height:844});
 await page.goto('/spuddy-turf.html');
 await expect(page.locator('#trailGuide')).toContainText('Leave blue land');
 await page.locator('[data-mode="practice"]').click();
 await page.locator('#start').click();
 await expect(page.locator('#status')).toHaveText('Get ready');
 await page.clock.fastForward(2100);
 await expect(page.locator('#status')).toHaveText('SAFE AT HOME');
 await page.clock.runFor(1250);
 await expect(page.locator('#status')).toHaveText('TRAIL EXPOSED');
 await expect(page.locator('#trailGuide')).toContainText('Blue land');
 await expect(page.locator('#arena')).toHaveClass(/trail-exposed/);
 await page.screenshot({path:info.outputPath('spuddy-turf-trail-guide.png')});
 const pad=await page.locator('.dpad').boundingBox();
 const pause=await page.locator('#pause').boundingBox();
 expect(pad.y+pad.height).toBeLessThanOrEqual(844);
 expect(pause.y+pause.height).toBeLessThanOrEqual(844);
 await page.locator('#pause').click();
 await expect(page.locator('#status')).toHaveText('Paused');
 const frozen=await page.locator('#trailGuide').textContent();
 await page.clock.fastForward(5000);
 await expect(page.locator('#trailGuide')).toHaveText(frozen);
 await page.locator('#resume').click();
 await expect(page.locator('#pausePanel')).toBeHidden();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
});

test('island renderer draws a frozen match consistently with reduced motion', async ({page}, info) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.setViewportSize({width:390,height:844});
  await page.goto('/spuddy-turf.html');
  const comparison = await page.evaluate(() => {
    const engine = window.SpuddyTurfEngine;
    const state = engine.create({seed:123, mode:'classic'});
    const canvas = document.getElementById('turf');
    // Stage the coastline and two crews in one view for visual review.
    Object.assign(state.actors[0], {px:3,x:3,py:35,y:35});
    Object.assign(state.actors[1], {px:7,x:7,py:34,y:34});
    const renderer = window.SpuddyTurfRenderer.create(canvas);
    renderer.reset(state);
    const initialState = JSON.stringify(state);
    renderer.draw(state);
    const first = canvas.toDataURL();
    renderer.event({type:'cut',id:2,x:7,y:34});
    renderer.draw(state);
    return {stable:first===canvas.toDataURL(),unchanged:initialState===JSON.stringify(state)};
  });
  expect(comparison).toEqual({stable:true,unchanged:true});
  await page.locator('#intro').evaluate(el=>el.hidden=true);
  await page.locator('#turf').screenshot({path:info.outputPath('spuddy-turf-coast.png')});
});

test('new territory reveal stays still for reduced motion and then clears', async ({page}) => {
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.setViewportSize({width:390,height:844});
  await page.goto('/spuddy-turf.html');
  const comparison=await page.evaluate(() => {
    const engine=window.SpuddyTurfEngine;
    const state=engine.create({seed:123,mode:'practice'});
    const renderer=window.SpuddyTurfRenderer.create(document.getElementById('turf'));
    renderer.reset(state);renderer.draw(state);
    const baseline=document.getElementById('turf').toDataURL();
    renderer.event({type:'claim',id:1,x:10,y:20,cells:[engine.index(11,20),engine.index(12,20)]});
    renderer.draw(state);
    const visible=document.getElementById('turf').toDataURL();
    renderer.draw(state,.4);
    const stable=document.getElementById('turf').toDataURL();
    renderer.draw(state,.9);
    const cleared=document.getElementById('turf').toDataURL();
    return {visible:visible!==baseline,stable:stable===visible,cleared:cleared===baseline};
  });
  expect(comparison).toEqual({visible:true,stable:true,cleared:true});
});

test('cut feedback credits the player and stays quiet for a bot cut', async ({page}) => {
  await frozenClock(page);
  await page.addInitScript(() => {
    let engine;
    Object.defineProperty(window, 'SpuddyTurfEngine', {
      get: () => engine,
      set(api) {
        engine = api;
        const create = api.create;
        api.create = options => {
          const state = create({...options, seed: 2});
          const botCut = location.search === '?bot-cut';
          const victim = state.actors[1];
          const cutter = state.actors[2];
          if (botCut) {
            Object.assign(cutter, {x: 30, y: 30, dir: 0, plan: [0]});
            Object.assign(victim, {x: 28, dir: 2, plan: [2]});
          }
          const trail = botCut ? api.index(31, 30) : api.index(9, 20);
          victim.path = [trail];
          state.trails[trail] = victim.id;
          return state;
        };
      }
    });
  });
  for (const query of ['', '?bot-cut']) {
    await page.goto('/spuddy-turf.html'+query);
    await page.locator('#start').click();
    await page.clock.fastForward(2100);
    await page.clock.runFor(240);
    await expect(page.locator('.rank.dead')).toContainText('Mochi');
    const toast = page.locator('#toast');
    if (query) {
      await expect(toast).toHaveText('Close a loop. Claim your patch.');
    } else {
      await expect(toast).toHaveClass(/show/);
      await expect(toast).toHaveText('You cut Mochi');
      await expect(toast).toHaveAttribute('data-kind', 'cut');
    }
  }
});

test('exposed trail cues the matching home direction on phone controls', async ({page}, info) => {
  const directionIndex={RIGHT:'0',DOWN:'1',LEFT:'2',UP:'3'};
  await frozenClock(page);
  for (const width of [320,390,440]) {
    await page.setViewportSize({width,height:844});
    await page.goto('/spuddy-turf.html');
    await page.locator('[data-mode="practice"]').click();
    await page.locator('#start').click();
    await page.clock.fastForward(2100);
    await expect(page.locator('#status')).toHaveText('SAFE AT HOME');
    await page.clock.runFor(1250);
    await expect(page.locator('#status')).toHaveText('TRAIL EXPOSED');
    const guide=await page.locator('#trailGuide').textContent();
    const direction=Object.keys(directionIndex).find(name=>guide.endsWith(name));
    expect(direction).toBeTruthy();
    const homeward=page.locator('[data-dir].homeward');
    await expect(homeward).toHaveCount(1);
    await expect(homeward).toHaveAttribute('data-dir',directionIndex[direction]);
    await expect(homeward).toHaveAttribute('aria-label',new RegExp('^Go (up|right|down|left) · toward blue territory$'));
    await expect(page.locator('[data-dir]:not(.homeward)')).toHaveCount(3);
    for (const button of await page.locator('[data-dir]:not(.homeward)').all()) {
      await expect(button).toHaveAttribute('aria-label',/^Go (up|right|down|left)$/);
    }
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    if(width===390) await page.screenshot({path:info.outputPath('spuddy-turf-home-direction.png')});
    await page.locator('#pause').click();
    await expect(page.locator('[data-dir].homeward')).toHaveCount(0);
    await expect(page.locator('[data-dir][aria-label*="toward blue territory"]')).toHaveCount(0);
    await page.locator('#quit').click();
  }
});


test('result label distinguishes the player cut count on phone layouts', async ({page}, info) => {
  for (const route of ['/spuddy-turf.html','/www/spuddy-turf.html']) {
    for (const width of [320,390,440]) {
      await page.setViewportSize({width,height:844});
      await page.goto(route);
      await page.locator('#result').evaluate(panel=>{panel.hidden=false;});
      await page.locator('#reason').evaluate(node=>{node.textContent='A rival cut your exposed trail.';});
      await page.locator('#resultLand').evaluate(node=>{node.textContent='1.6%';});
      await page.locator('#resultCuts').evaluate(node=>{node.textContent='0';});
      const stats=page.locator('.result-stats > div');
      await expect(stats.nth(1)).toContainText('0');
      await expect(stats.nth(1)).toContainText('Rival trails you cut');await expect(page.locator('#resultStatLabel')).toHaveText('Rival trails you cut');
      await expect(page.locator('#reason')).toHaveText('A rival cut your exposed trail.');
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      if(route==='/spuddy-turf.html'&&width===390) {
        await page.screenshot({path:info.outputPath('spuddy-turf-result-cut-label.png')});
      }
    }
  }
});


test('battle standings anchor the player while preserving true live rank on phones', async ({page}, info) => {
  await page.addInitScript(() => {
    let engine;
    Object.defineProperty(window, 'SpuddyTurfEngine', {
      get: () => engine,
      set(api) {
        engine=api;
        const rank=api.rank;
        api.rank=state => {
          const ranked=rank(state);
          if (location.search!=='?rank-anchor'||state.mode==='practice') return ranked;
          const areas=window.__rankFixture==='second'
            ? {1:4,2:5,3:3,4:2}
            : {1:1.6,2:5.5,3:4.5,4:4.4};
          return ranked.map(entry=>({...entry,area:areas[entry.id]})).sort((a,b)=>b.area-a.area||a.id-b.id);
        };
      }
    });
  });
  for (const route of ['/spuddy-turf.html?rank-anchor','/www/spuddy-turf.html?rank-anchor']) {
    for (const width of [320,390,440]) {
      await page.setViewportSize({width,height:844});
      await page.goto(route);
      const ranks=page.locator('#ranks .rank');
      await expect(ranks).toHaveCount(4);
      await expect(ranks.first()).toHaveClass(/player/);
      await expect(ranks.first()).toContainText('#4 You');
      await expect(ranks.first()).toHaveAttribute('aria-label','You, rank 4 of 4, 1.6 percent');
      await expect(ranks.nth(1)).toContainText('Mochi');
      await expect(ranks.nth(1)).toHaveAttribute('aria-label','Mochi, rank 1 of 4, 5.5 percent');
      await expect(ranks.nth(2)).toContainText('Blitz');
      await expect(ranks.nth(3)).toContainText('Zippy');
      await page.locator('[data-mode="practice"]').click();
      await expect(ranks).toHaveCount(1);
      await expect(ranks.first()).toContainText('You');
      await expect(ranks.first()).not.toContainText('#1');
      await expect(ranks.first()).toHaveAttribute('aria-label','You, 1.6 percent');
      await page.evaluate(()=>{window.__rankFixture='second';});
      await page.locator('[data-mode="classic"]').click();
      await expect(ranks.first()).toContainText('#2 You');
      await expect(ranks.first()).toHaveAttribute('aria-label','You, rank 2 of 4, 4.0 percent');
      await expect(ranks.nth(1)).toContainText('Mochi');
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      if(route.startsWith('/spuddy-turf')&&width===390) await page.screenshot({path:info.outputPath('spuddy-turf-player-rank-anchor.png')});
    }
  }
});
