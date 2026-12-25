const {test,expect}=require('@playwright/test');
for(const prefix of ['/', '/www/']){
 test(prefix+'Sky Town Flyer is listed in Games and its page opens with clear start choices',async({page,baseURL})=>{
  await page.setViewportSize({width:390,height:844});
  await page.route('**/functions/v1/**',route=>route.fulfill({status:503,contentType:'application/json',body:'{"error":"QA_OFFLINE"}'}));
  await page.route('**/rest/v1/**',route=>route.abort());
  await page.route('**/auth/v1/**',route=>route.abort());
  await page.goto(new URL(prefix+'games.html',baseURL).href);
  await page.locator('[data-filter=all]').click();
  const card=page.locator('#games [data-game=skyTownFlyer]');
  await expect(card).toHaveCount(1);
  await expect(card.locator('.game-play-button')).toHaveAttribute('href','skytown.html');
  // The live map and town search come from outside services; QA stays offline.
  await page.route('https://**',route=>route.abort());
  await page.goto(new URL(prefix+'skytown.html',baseURL).href);
  await expect(page).toHaveTitle('Sky Town Flyer · Earnly Arcade');
  await expect(page.locator('#menu')).toBeVisible();
  await expect(page.locator('#race')).toBeInViewport();
  await expect(page.locator('#free')).toBeInViewport();
  await expect(page.locator('#q')).toBeVisible();
  await expect(page.locator('#menu a.back')).toHaveAttribute('href','games.html');
  await expect(page.locator('meta[name=robots]')).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
 });
}
