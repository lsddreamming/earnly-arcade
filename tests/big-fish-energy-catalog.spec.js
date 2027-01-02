const {test,expect}=require('@playwright/test');
for(const prefix of ['/', '/www/']){
 test(prefix+'BIG FISH ENERGY has original cover, catalog link and playable phone route',async({page,baseURL})=>{
  test.setTimeout(120000);
  await page.addInitScript(()=>{window.BFE_DPR=.25;});
  await page.setViewportSize({width:390,height:844});
  // Live publication checks never authenticate, write wallets or submit scores.
  await page.route('**/functions/v1/**',route=>route.fulfill({status:503,contentType:'application/json',body:'{"error":"QA_OFFLINE"}'}));
  await page.route('**/rest/v1/**',route=>route.abort());
  await page.route('**/auth/v1/**',route=>route.abort());
  await page.goto(new URL(prefix+'games.html',process.env.EARNLY_CATALOG_BASE_URL||baseURL).href);
  await page.locator('[data-filter=all]').click();
  const featured=page.locator('#games [data-game=bigFishEnergy]');
  await expect(featured.locator('.game-play-button')).toHaveAttribute('href','big-fish-energy.html');
  await featured.scrollIntoViewIfNeeded();
  const cover=featured.locator('.hub-art img').first();
  await expect(cover).toHaveAttribute('src','game-preview-big-fish-energy.webp');
  await expect.poll(()=>cover.evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
  await featured.locator('.game-play-button').click();
  await expect(page).toHaveTitle('Big Fish Energy');
  // Test Macs without 3D get the game's own message and a way back instead.
  if(!await page.evaluate(()=>{const g=document.createElement('canvas').getContext('webgl2');return !!g&&!g.isContextLost()&&!!g.getShaderPrecisionFormat(g.VERTEX_SHADER,g.HIGH_FLOAT);})){
   await expect(page.locator('#err')).toBeVisible();await expect(page.locator('#err a[href="games.html"]')).toBeVisible();return;
  }
  await expect(page.locator('#play')).toBeInViewport();
  await page.locator('#play').click();
  await expect(page.locator('#hud')).toBeVisible();
  await expect(page.locator('#pz')).toBeInViewport();
  await expect(page.locator('#dash')).toBeInViewport();
  await page.locator('#pz').click();
  await expect(page.locator('#pause')).toBeVisible();
  await page.locator('#res').click();
  await expect(page.locator('#pause')).toBeHidden();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 });
}
