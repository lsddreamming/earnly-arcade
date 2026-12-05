const {test,expect}=require('@playwright/test');

for(const prefix of ['/','/www/']){
  for(const width of [320,390,440]){
    test(`advanced filter status and reset ${prefix} ${width}px`,async({page,baseURL})=>{
      await page.setViewportSize({width,height:844});
      await page.addInitScript(()=>localStorage.clear());
      await page.goto(new URL(prefix+'games.html',baseURL).href);

      const toggle=page.locator('#gameFilterToggle');
      await expect(toggle).toHaveText('Filters');
      await expect(toggle).toHaveAttribute('aria-label','Filters');
      await toggle.click();

      await page.getByRole('button',{name:'Quick',exact:true}).click();
      await expect(toggle).toHaveText('Filters (1)');
      await expect(toggle).toHaveAttribute('aria-label','Filters, 1 active');
      await expect(page.getByRole('button',{name:'Quick',exact:true})).toHaveAttribute('aria-pressed','true');
      await expect(page.locator('#gameBrowseCount')).toHaveText(/^[1-9]\d* games found$/);
      const quickCount=await page.locator('#games > .catalog-tile').count();
      expect(quickCount).toBeGreaterThan(0);

      await toggle.click();
      await expect(page.locator('#gameMoreFilters')).toBeHidden();
      await expect(toggle).toHaveText('Filters (1)');
      await expect(toggle).toHaveAccessibleName('Filters, 1 active');

      await toggle.click();
      const reset=page.getByRole('button',{name:'Clear filters',exact:true});
      await expect(reset).toBeVisible();
      await reset.press('Enter');

      await expect(page.getByRole('button',{name:'All games',exact:true})).toHaveAttribute('aria-pressed','true');
      await expect(toggle).toHaveText('Filters');
      await expect(toggle).toHaveAttribute('aria-label','Filters');
      await expect(toggle).toBeFocused();
      await expect(reset).toBeHidden();
      await expect(page.locator('#gameBrowseCount')).toHaveText(/^[1-9]\d* games to explore$/);
      await expect(page.locator('#games > .catalog-tile')).toHaveCount(33);
      await expect(page.locator('#surpriseGame')).toBeEnabled();

      await page.getByRole('button',{name:'Fresh picks',exact:true}).click();
      await toggle.click();
      await expect(reset).toBeHidden();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    });
  }
}
