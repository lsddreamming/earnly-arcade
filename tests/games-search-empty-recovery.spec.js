const {test,expect}=require('@playwright/test');

for(const prefix of ['/','/www/']){
  for(const width of [320,390,440]){
    test(`zero-match search clears back to All games ${prefix} ${width}px`,async({page,baseURL})=>{
      await page.setViewportSize({width,height:844});
      await page.addInitScript(()=>localStorage.clear());
      await page.goto(new URL(prefix+'games.html',baseURL).href);

      const search=page.getByRole('searchbox',{name:'Search games'});
      await search.fill('definitely no matching game');
      const all=page.locator('[data-filter=all]');
      await expect(all).toHaveAttribute('aria-pressed','true');
      await expect(page.locator('#gameBrowseCount')).toHaveText('0 games found');
      await expect(page.locator('.game-browser-empty strong')).toHaveText('No games found');
      const recovery=page.getByRole('button',{name:'Clear search',exact:true});
      await expect(recovery).toBeVisible();
      await expect(page.locator('#surpriseGame')).toBeDisabled();

      await recovery.press('Enter');
      await expect(search).toHaveValue('');
      await expect(search).toBeFocused();
      await expect(all).toHaveAttribute('aria-pressed','true');
      await expect(page.locator('#gameBrowseCount')).toHaveText('40 games');
      await expect(page.locator('#games > .catalog-tile').first()).toBeVisible();
      await expect(page.locator('#surpriseGame')).toBeEnabled();
      await expect(page.locator('.game-browser-empty')).toHaveCount(0);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    });
  }
}

test('plain words find games',async({page})=>{
  await page.goto('/games.html');
  for(const [words,key] of [['robot','boltBrawl'],['jet ski','taterTide'],['fish','bigFishEnergy'],['spuds kitchen','spudsKitchen']]){
    await page.locator('#gameSearch').fill(words);
    await expect(page.locator(`#games [data-game="${key}"]`),words).toBeVisible();
  }
});
