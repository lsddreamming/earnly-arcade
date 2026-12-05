const {test,expect}=require('@playwright/test');

for(const prefix of ['/','/www/']){
  for(const width of [320,390,440]){
    test(`zero-match search clears back to All games ${prefix} ${width}px`,async({page,baseURL})=>{
      await page.setViewportSize({width,height:844});
      await page.addInitScript(()=>localStorage.clear());
      await page.goto(new URL(prefix+'games.html',baseURL).href);

      const search=page.getByRole('searchbox',{name:'Search games'});
      await search.fill('definitely no matching game');
      await expect(page.getByRole('button',{name:'All games',exact:true})).toHaveAttribute('aria-pressed','true');
      await expect(page.locator('#gameBrowseCount')).toHaveText('0 games found');
      await expect(page.locator('.game-browser-empty strong')).toHaveText('No games found');
      await expect(page.locator('.game-browser-empty span')).toHaveText('Try another search or category.');
      const recovery=page.getByRole('button',{name:'Clear search',exact:true});
      await expect(recovery).toBeVisible();
      await expect(page.locator('#surpriseGame')).toBeDisabled();

      await recovery.press('Enter');
      await expect(search).toHaveValue('');
      await expect(search).toBeFocused();
      await expect(page.getByRole('button',{name:'All games',exact:true})).toHaveAttribute('aria-pressed','true');
      await expect(page.locator('#gameBrowseCount')).toHaveText(/^[1-9]\d* games to explore$/);
      await expect(page.locator('#games > .catalog-tile').first()).toBeVisible();
      await expect(page.locator('#surpriseGame')).toBeEnabled();
      await expect(page.locator('.game-browser-empty')).toHaveCount(0);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    });
  }
}
