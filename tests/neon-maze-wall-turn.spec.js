const {test,expect}=require('@playwright/test');

for(const route of ['/neonmaze.html','/www/neonmaze.html']){
  test(`Neon Maze explains a blocked turn and clears it on movement or pause ${route}`,async({page})=>{
    await page.goto(route);
    const start=page.locator('#startButton');
    await start.click();
    await expect(page.locator('#gameStatus')).toHaveText('Running',{timeout:5000});

    // The starting cell has a wall immediately above it. A blocked move should
    // explain why steering stopped without taking a life, cell, or extra play.
    const up=page.getByRole('button',{name:'Up',exact:true});
    await up.dispatchEvent('pointerdown',{pointerId:11,pointerType:'touch',isPrimary:true,button:0});
    await expect(page.locator('#mazePulse')).toHaveText('WALL AHEAD · SWIPE TO TURN');
    await expect(page.locator('#mazeWallAnnounce')).toContainText('Wall ahead. Swipe or press another direction to turn.');
    await expect(page.locator('#chips')).toHaveText('0');
    await expect(page.locator('#lives')).toHaveText('3');
    await expect(page.locator('#plays')).toHaveText('2');

    await page.locator('body').dispatchEvent('pointerup',{pointerId:11,pointerType:'touch',isPrimary:true,button:0});
    await expect(page.locator('#mazeWallAnnounce')).toBeEmpty();
    await up.dispatchEvent('pointerdown',{pointerId:12,pointerType:'touch',isPrimary:true,button:0});
    await expect(page.locator('#mazeWallAnnounce')).toContainText('Wall ahead. Swipe or press another direction to turn.');
    await page.locator('body').dispatchEvent('pointerup',{pointerId:12,pointerType:'touch',isPrimary:true,button:0});

    await page.getByRole('button',{name:'Right',exact:true}).click();
    await expect(page.locator('#chips')).toHaveText('1');
    await expect(page.locator('#mazePulse')).toContainText('Sector 1');
    await expect(page.locator('#mazeWallAnnounce')).toBeEmpty();

    await page.getByRole('button',{name:'Up',exact:true}).click();
    await expect(page.locator('#mazePulse')).toHaveText('WALL AHEAD · SWIPE TO TURN');
    await page.getByRole('button',{name:/Pause/}).click();
    await expect(page.locator('#mazePulse')).toContainText('Sector 1');
    await expect(page.locator('#mazeWallAnnounce')).toBeEmpty();
  });
}
