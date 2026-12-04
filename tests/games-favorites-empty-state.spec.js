const {test,expect}=require('@playwright/test');

for(const prefix of ['/','/www/']){
 for(const width of [320,390,440]){
 test(`empty Favorites explains saving and restores Fresh picks ${prefix} ${width}px`,async({page,baseURL})=>{
  await page.setViewportSize({width,height:844});
  await page.addInitScript(()=>localStorage.clear());
  await page.goto(new URL(prefix+'games.html',baseURL).href);

  const favorites=page.getByRole('button',{name:'Favorites',exact:true});
  await favorites.click();
  await expect(favorites).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#gameBrowseCount')).toHaveText('0 games found');
  await expect(page.locator('.game-browser-empty strong')).toHaveText('No favorites yet');
  await expect(page.locator('.game-browser-empty span')).toHaveText('Tap the star on any game to save it here.');
  const recovery=page.getByRole('button',{name:'Browse fresh picks'});
  await expect(recovery).toBeVisible();
  await expect(page.locator('#surpriseGame')).toBeDisabled();

  await recovery.press('Enter');
  const fresh=page.getByRole('button',{name:'Fresh picks',exact:true});
  await expect(fresh).toHaveAttribute('aria-pressed','true');
  await expect(fresh).toBeFocused();
  await expect(page.locator('#gameBrowseCount')).toHaveText('4 fresh picks');
  await expect(page.locator('#games.starter-grid > .catalog-tile')).toHaveCount(4);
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

  await page.getByRole('button',{name:'Favorites',exact:true}).click();
  await expect(page.locator('#games > .catalog-tile')).toHaveCount(1);
  await expect(page.locator('#games > .catalog-tile')).toHaveAttribute('data-game','neonSlice');
  await expect(page.locator('.game-browser-empty')).toHaveCount(0);

  await page.locator('#gameSearch').fill('definitely no matching game');
  await expect(page.locator('.game-browser-empty strong')).toHaveText('No games found');
  await expect(page.locator('.game-browser-empty span')).toHaveText('Try another search or category.');
  await expect(page.getByRole('button',{name:'Browse fresh picks'})).toHaveCount(0);
 });
}
