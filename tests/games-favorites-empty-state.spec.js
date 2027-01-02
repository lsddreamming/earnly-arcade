const {test,expect}=require('@playwright/test');

for(const prefix of ['/','/www/']){
 for(const width of [320,390,440]){
 test(`empty Favorites explains saving and restores all games ${prefix} ${width}px`,async({page,baseURL})=>{
  await page.setViewportSize({width,height:844});
  await page.addInitScript(()=>localStorage.clear());
  await page.goto(new URL(prefix+'games.html',baseURL).href);

  const favorites=page.locator('[data-filter=favorites]');
  await favorites.click();
  await expect(favorites).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#gameBrowseCount')).toHaveText('0 games');
  await expect(page.locator('.game-browser-empty strong')).toHaveText('No favorites yet');
  await expect(page.locator('.game-browser-empty span')).toHaveText('Tap the star on any game to save it here.');
  const recovery=page.locator('.game-browser-empty').getByRole('button',{name:'See all games'});
  await expect(recovery).toBeVisible();
  await expect(page.locator('#surpriseGame')).toBeDisabled();

  await recovery.press('Enter');
  const all=page.locator('[data-filter=all]');
  await expect(all).toHaveAttribute('aria-pressed','true');
  await expect(all).toBeFocused();
  await expect(page.locator('#gameBrowseCount')).toHaveText('42 games');
  await expect(page.locator('#games > .catalog-tile')).toHaveCount(42);
  await expect(page.locator('#surpriseGame')).toBeEnabled();
  await expect(page.locator('.game-browser-empty')).toHaveCount(0);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
 });
 }

 test(`saved Favorites and generic search empty states stay distinct ${prefix}`,async({page,baseURL})=>{
  await page.setViewportSize({width:1024,height:844});
  await page.addInitScript(()=>{
   localStorage.clear();
   localStorage.setItem('neonSliceCatalogFavorite','1');
  });
  await page.goto(new URL(prefix+'games.html',baseURL).href);

  await page.locator('[data-filter=favorites]').click();
  await expect(page.locator('#games > .catalog-tile')).toHaveCount(1);
  await expect(page.locator('#games > .catalog-tile')).toHaveAttribute('data-game','neonSlice');
  await expect(page.locator('.game-browser-empty')).toHaveCount(0);

  await page.locator('#gameSearch').fill('definitely no matching game');
  await expect(page.locator('.game-browser-empty strong')).toHaveText('No games found');
  await expect(page.locator('.game-browser-empty span')).toHaveText('Try a word like robot, car or puzzle.');
  await expect(page.locator('.game-browser-empty').getByRole('button',{name:'See all games'})).toHaveCount(0);
 });
}
