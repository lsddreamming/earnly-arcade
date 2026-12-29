const {test,expect}=require('@playwright/test');
const {catalog}=require('../home-featured.js');
const deep=['boltBrawl','taterTide','neonGetaway','rainline','spudLaunch','spudSlopes','skyTownFlyer','bubblePop','crystalCommand','neonBreach','spuddyTurf','spuddyDefense','earnlyStreetRacing','spuddyEvolution','bigFishEnergy','metalMayhem','spudsKitchen','spudsEmpire'];
for(const prefix of ['/','/www/']){
 for(const [width,height] of [[320,568],[390,844],[1024,844]]){
  test(`games paths and search ${prefix} ${width}px`,async({page,baseURL})=>{
   await page.setViewportSize({width,height});
   await page.route('**/functions/v1/**',route=>route.fulfill({status:503,contentType:'application/json',body:'{"error":"QA_OFFLINE"}'}));
   await page.route('**/rest/v1/**',route=>route.abort());
   await page.route('**/auth/v1/**',route=>route.abort());
   await page.goto(new URL(prefix+'games.html',baseURL).href);
   const quick=page.locator('[data-path="short-session"]'),big=page.locator('[data-path="deep-session"]');
   await expect(quick).toBeVisible();await expect(big).toBeVisible();
   await expect(page.locator('#games.starter-grid .catalog-tile')).toHaveCount(4);
   await page.screenshot({path:test.info().outputPath('games-discovery-'+width+'.png')});
   if(width<600){
    const play=page.locator('#games .catalog-tile').first().locator('.game-play-button');
    const bounds=await play.boundingBox();
    expect(bounds.height).toBeGreaterThanOrEqual(44);
    expect(bounds.y+bounds.height).toBeLessThanOrEqual(height-64);
    const choices=await page.locator('#gamePlayPaths button').evaluateAll(buttons=>buttons.map(button=>{
     const rect=button.getBoundingClientRect();return {top:rect.top,bottom:rect.bottom,height:rect.height};
    }));
    expect(choices[0].top).toBe(choices[1].top);
    expect(choices.every(choice=>choice.height>=44&&choice.bottom<height-64)).toBe(true);
   }
   await big.click();
   await expect(big).toHaveAttribute('aria-pressed','true');
   let keys=await page.locator('#games .catalog-tile').evaluateAll(cards=>cards.map(card=>card.dataset.game));
   expect(keys.slice().sort()).toEqual(deep.slice().sort());
   await expect(page.locator('#gameBrowseCount')).toContainText('big adventures');
   await expect(page.locator('#games [data-game="bubblePop"] .game-session-label')).toContainText('Big adventure');
   await quick.click();
   await expect(quick).toHaveAttribute('aria-pressed','true');
   keys=await page.locator('#games .catalog-tile').evaluateAll(cards=>cards.map(card=>card.dataset.game));
   expect(keys).toContain('snake');expect(keys).toContain('neonSlice');expect(keys).not.toContain('bigFishEnergy');
   expect(keys.every(key=>!deep.includes(key))).toBe(true);
   await expect(page.locator('#gameBrowseCount')).toContainText('2–5 minute sessions');
   await page.locator('#gameSearch').fill('Bubble Pop');
   await expect(quick).toHaveAttribute('aria-pressed','false');
   await expect(page.locator('[data-filter=all]')).toHaveAttribute('aria-pressed','true');
   await expect(page.locator('#games .catalog-tile')).toHaveCount(1);
   await expect(page.locator('#games .catalog-tile')).toHaveAttribute('data-game','bubblePop');
   await page.locator('[data-filter=all]').click();
   await expect(page.locator('#games .catalog-tile')).toHaveCount(await page.evaluate(()=>gameInfo.length));
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
 }
}


for(const prefix of ['/','/www/']){
 test(`games paths keep filters reachable and Chat clear of Play ${prefix}`,async({page,baseURL})=>{
  await page.setViewportSize({width:320,height:568});
  await page.addInitScript(ids=>{
   localStorage.setItem('earnly.games.starter.queue.v1',JSON.stringify({
    signature:ids.slice().sort().join('|'),
    remaining:['spudsKitchen',...ids.filter(key=>key!=='spudsKitchen')],previous:[]
   }));
  },catalog.map(game=>game.key));
  await page.goto(new URL(prefix+'games.html',baseURL).href);

  const firstCard=page.locator('#games.starter-grid > .catalog-tile').first();
  await expect(firstCard).toHaveAttribute('data-game','spudsKitchen');
  await expect(firstCard.locator('.game-description')).toContainText('hundreds of recipes');
  await expect(firstCard.locator('.game-reward-copy')).toHaveCount(0);
  const play=await firstCard.locator('.game-play-button').boundingBox();
  expect(play.y+play.height).toBeLessThanOrEqual(504);

  const toggle=page.locator('#gameFilterToggle');
  const action=page.getByRole('button',{name:'Action',exact:true});
  await expect(toggle).toBeInViewport({ratio:1});
  await expect(action).toBeHidden();
  await toggle.press('Enter');
  await expect(toggle).toHaveAttribute('aria-expanded','true');
  await expect(action).toBeVisible();
  await action.click();
  await expect(action).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#games > .catalog-tile').first()).toBeVisible();
  await action.press('Escape');
  await expect(toggle).toBeFocused();
  await expect(toggle).toHaveAttribute('aria-expanded','false');
  await expect(action).toBeHidden();

  const chat=page.locator('#gamesChatSlot #arcadeChatButton');
  await expect(chat).toBeVisible();
  expect(await chat.evaluate(button=>getComputedStyle(button).position)).toBe('static');
  await chat.click();
  const dialog=page.getByRole('dialog',{name:'Arcade Chat'});
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button',{name:'Close chat'}).click();
  await expect(chat).toBeFocused();
 });

 test(`catalog cards keep one clear keyboard play action ${prefix}`,async({page,baseURL})=>{
  await page.setViewportSize({width:390,height:844});
  await page.route('**/functions/v1/**',route=>route.fulfill({status:503,contentType:'application/json',body:'{"error":"QA_OFFLINE"}'}));
  await page.route('**/rest/v1/**',route=>route.abort());
  await page.route('**/auth/v1/**',route=>route.abort());
  await page.goto(new URL(prefix+'games.html',baseURL).href);
  await page.locator('[data-path="short-session"]').click();
  const card=page.locator('#games [data-game="snake"]');
  await expect(card).toBeVisible();
  await expect(card).not.toHaveAttribute('role','link');
  await expect(card).not.toHaveAttribute('tabindex');
  await expect(card.locator('.favorite-button')).toHaveAttribute('aria-label','Add Snake favorite');
  await expect(card.locator('.game-play-button')).toHaveAttribute('aria-label','Play Snake');
  await expect(card.locator('.game-play-button')).toHaveAttribute('href','snake.html');
  await expect(card.locator('button,a,[tabindex]')).toHaveCount(2);
  await card.locator('.favorite-button').click();
  await expect(page).toHaveURL(/games\.html$/);
  await expect(card.locator('.favorite-button')).toHaveAttribute('aria-label','Remove Snake favorite');
  await card.click({position:{x:8,y:8}});
  await expect(page).toHaveURL(/snake\.html$/);
 });
}
