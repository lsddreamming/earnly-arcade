const {test,expect}=require('@playwright/test');
const {types,paysCoins}=require('../game-hub.js');
const {catalog,deepPlayKeys,isNewGame}=require('../home-featured.js');

const expected={
  new:key=>isNewGame(key), coins:key=>paysCoins.has(key), quick:key=>!deepPlayKeys.has(key), big:key=>deepPlayKeys.has(key),
  racing:key=>types[key]==='racing', action:key=>types[key]==='action', puzzle:key=>types[key]==='puzzle', strategy:key=>types[key]==='strategy'
};

for(const prefix of ['/','/www/']){
  for(const width of [320,390,1024]){
    test(`each category shows its own games and All brings every game back ${prefix} ${width}px`,async({page,baseURL})=>{
      await page.setViewportSize({width,height:844});
      await page.addInitScript(()=>localStorage.clear());
      await page.goto(new URL(prefix+'games.html',baseURL).href);
      const keys=()=>page.locator('#games > .catalog-tile').evaluateAll(tiles=>tiles.map(tile=>tile.dataset.game).sort());
      for(const [filter,wanted] of Object.entries(expected)){
        const chip=page.locator(`[data-filter=${filter}]`);
        await chip.click();
        await expect(chip).toHaveAttribute('aria-pressed','true');
        await expect(page.locator('#gameFilters [aria-pressed=true]')).toHaveCount(1);
        expect(await keys(),filter).toEqual(catalog.map(game=>game.key).filter(wanted).sort());
      }
      await page.locator('[data-filter=all]').click();
      await expect(page.locator('#gameBrowseCount')).toHaveText('42 games');
      await expect(page.locator('#games > .catalog-tile')).toHaveCount(42);
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    });
  }
  test(`a Home mood link opens its category ${prefix}`,async({page,baseURL})=>{
    await page.goto(new URL(prefix+'index.html',baseURL).href);
    await page.locator('.hub-moods a[href="games.html#puzzle"]').click();
    await expect(page.locator('[data-filter=puzzle]')).toHaveAttribute('aria-pressed','true');
    expect(await page.locator('#games > .catalog-tile').count()).toBe(Object.values(types).filter(type=>type==='puzzle').length);
  });
}
