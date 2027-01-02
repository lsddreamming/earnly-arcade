const {test,expect}=require('@playwright/test');
const deep=['kaijolotl','goldenAcres','boltBrawl','taterTide','neonGetaway','rainline','spudLaunch','spudSlopes','skyTownFlyer','bubblePop','crystalCommand','neonBreach','spuddyTurf','spuddyDefense','earnlyStreetRacing','spuddyEvolution','bigFishEnergy','metalMayhem','spudsKitchen','spudsEmpire'];
for(const prefix of ['/','/www/']){
 for(const [width,height] of [[320,568],[390,844],[1024,844]]){
  test(`games paths and search ${prefix} ${width}px`,async({page,baseURL})=>{
   await page.setViewportSize({width,height});
   await page.route('**/functions/v1/**',route=>route.fulfill({status:503,contentType:'application/json',body:'{"error":"QA_OFFLINE"}'}));
   await page.route('**/rest/v1/**',route=>route.abort());
   await page.route('**/auth/v1/**',route=>route.abort());
   // A test machine that cannot reach this site would otherwise wait for it forever.
   await page.route('https://cdn.jsdelivr.net/**',route=>route.abort());
   await page.goto(new URL(prefix+'games.html',baseURL).href);
   // Every game is one tap away as soon as the page opens.
   await expect(page.locator('#games .catalog-tile')).toHaveCount(await page.evaluate(()=>gameInfo.length));
   const play=await page.locator('#games .catalog-tile').first().locator('.game-play-button').boundingBox();
   expect(play.height).toBeGreaterThanOrEqual(44);
   expect(play.y+play.height).toBeLessThanOrEqual(height-64);
   const keys=()=>page.locator('#games .catalog-tile').evaluateAll(cards=>cards.map(card=>card.dataset.game));
   await page.locator('[data-filter=big]').click();
   expect((await keys()).sort()).toEqual(deep.slice().sort());
   await page.locator('[data-filter=quick]').click();
   const quick=await keys();
   expect(quick).toContain('snake');expect(quick).toContain('neonSlice');
   expect(quick.every(key=>!deep.includes(key))).toBe(true);
   await page.locator('#gameSearch').fill('Bubble Pop');
   await expect(page.locator('[data-filter=all]')).toHaveAttribute('aria-pressed','true');
   await expect(page.locator('#games .catalog-tile')).toHaveCount(1);
   await expect(page.locator('#games .catalog-tile')).toHaveAttribute('data-game','bubblePop');
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  });
 }
}


for(const prefix of ['/','/www/']){
 test(`games paths keep search in reach and Chat clear of Play ${prefix}`,async({page,baseURL})=>{
  await page.setViewportSize({width:320,height:568});
  await page.goto(new URL(prefix+'games.html',baseURL).href);
  const chat=page.locator('#gamesChatSlot #arcadeChatButton');
  await chat.scrollIntoViewIfNeeded();
  await expect(page.locator('#gameSearch')).toBeInViewport({ratio:1});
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
  await page.locator('[data-filter=quick]').click();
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
  await card.click({position:{x:12,y:60}});
  await expect(page).toHaveURL(/snake\.html$/);
 });
}
