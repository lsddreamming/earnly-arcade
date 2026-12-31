const {test,expect}=require('@playwright/test');
const {catalog}=require('../home-featured.js');

test.beforeEach(async ({page})=>{
  await page.route('https://**/*',route=>route.abort());
  await page.emulateMedia({reducedMotion:'reduce'});
});

test('Keep playing appears after actual guest gameplay',async ({page})=>{
  await page.goto('/index.html');
  const row=page.locator('#continueCard'), banner=page.locator('.home-continue-slide');
  await expect(page.locator('#homeQuickGames .home-game-card').first()).toHaveAttribute('data-game',/.+/);
  await expect(row).toBeHidden();
  await page.goto('/snake.html');
  await page.locator('#startButton').click();
  await page.goto('/index.html');
  await expect(row).toBeVisible();
  await expect(banner).toHaveCount(1);
  await expect(banner).toHaveAttribute('href','snake.html');
  await banner.locator('strong').click();
  await expect(page).toHaveURL(/snake\.html$/);
});

test('tracks five unique games, shows saved stats and leaves launch to a tap',async ({page})=>{
  await page.route('**/cloud.js',route=>route.fulfill({contentType:'text/javascript',body:'window.EarnlyCloud={user:async()=>null};'}));
  await page.addInitScript(()=>{
    if (sessionStorage.getItem('continue-fixture')) return;
    sessionStorage.setItem('continue-fixture','1');
    localStorage.setItem('arcadeRecentGames',JSON.stringify(['dodger','neonDrift','bubblePop','spuddyDefense','bigFishEnergy','spudsEmpire']));
    localStorage.setItem('neonDriftBest','725');
    localStorage.setItem('earnlyBubblePopUnlocked','8');
    localStorage.setItem('spuddydefense3.stars',JSON.stringify({meadow:3,frost:2}));
    localStorage.setItem('earnly-big-fish-energy-best-v1',JSON.stringify({size:2.45}));
    localStorage.setItem('earnly.empire.guest.v1',JSON.stringify({venue:3}));
  });
  await page.goto('/index.html');
  const track=page.locator('#homeContinueTrack');
  const banners=track.locator('a');
  await expect(banners).toHaveCount(5);
  const rows=await banners.evaluateAll(links=>links.map(link=>[link.dataset.game,link.getAttribute('href')]));
  expect(rows).toEqual(['neonDrift','bubblePop','spuddyDefense','bigFishEnergy','spudsEmpire'].map(key=>[key,catalog.find(game=>game.key===key).href]));
  await expect(banners.nth(0)).toContainText('Personal best · 725 points');
  await expect(banners.nth(1)).toContainText('Unlocked level 9');
  await expect(banners.nth(2)).toContainText('5 stars earned');
  await expect(banners.nth(3)).toContainText('Best size · 2.45 m');
  await expect(banners.nth(4)).toContainText('Venue 4');
  for (const [,href] of rows) expect((await page.request.get(href)).ok()).toBe(true);

  await banners.first().evaluate(link=>{
    link.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:240,clientY:90}));
    link.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:80,clientY:95}));
    link.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,detail:1}));
  });
  await expect(page).toHaveURL(/index\.html$/);
  await banners.nth(3).click();
  await expect(page).toHaveURL(/big-fish-energy\.html$/);
});

test('shows saved defense and kitchen progress and fits small and large phone widths',async ({page})=>{
  await page.addInitScript(()=>{
    localStorage.setItem('arcadeRecentGames','["spuddyDefense","spudsKitchen"]');
    localStorage.setItem('spuddydefense3.match',JSON.stringify(JSON.stringify({v:2,wave:6})));
    localStorage.setItem('spudkitchen.v3',JSON.stringify({v:2,level:4}));
  });
  await page.route('**/cloud.js',route=>route.fulfill({contentType:'text/javascript',body:'window.EarnlyCloud={user:async()=>null};'}));
  for (const width of [320,390,440]) {
    await page.setViewportSize({width,height:844});
    await page.goto('/index.html');
    const banners=page.locator('.home-continue-slide');
    await expect(banners.nth(0)).toContainText('Saved · wave 7');
    await expect(banners.nth(1)).toContainText('Chef level 4');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    await banners.nth(0).scrollIntoViewIfNeeded();
    await expect(banners.nth(0).locator('img')).toHaveJSProperty('complete',true);
  }
});

const independentStarts = [
  ['neonSlice', '#sliceStart'],
  ['crystalCommand', '#practice'],
  ['spuddyTurf', '#start'],
  ['spudsKitchen', '#board .tile.gen']
];

for (const [key, control] of independentStarts) {
  test(`starting ${key} makes it the next Keep playing game`, async ({page}) => {
    const game = catalog.find(entry => entry.key === key);
    await page.goto('/' + game.href);
    expect(await page.evaluate(() => localStorage.getItem('arcadeRecentGames'))).toBeNull();
    const launch = page.locator(control).first();
    await expect(launch).toBeVisible({timeout: 25000});
    await expect(launch).toBeEnabled({timeout: 25000});
    await launch.click();
    await expect.poll(() => page.evaluate(() =>
      JSON.parse(localStorage.getItem('arcadeRecentGames') || '[]')[0])).toBe(key);
    await page.goto('/index.html');
    const banner = page.locator('#homeContinueTrack a').first();
    await expect(banner).toHaveAttribute('href', game.href);
    await expect(banner).not.toHaveAttribute('data-unlock', '');
  });
}

for (const prefix of ['/', '/www/']) {
  test(`all public games survive history reads and the banner is limited to five on ${prefix}`, async ({page}) => {
    const keys = catalog.map(game => game.key);
    await page.addInitScript(ids => localStorage.setItem('arcadeRecentGames', JSON.stringify(ids)), keys);
    await page.goto(prefix + 'index.html');
    expect(await page.evaluate(() => Arcade.playedGames())).toEqual(keys);
    expect(await page.evaluate(() => Arcade.markRecent('snake'))).toHaveLength(5);
    expect(await page.evaluate(() => Arcade.playedGames())).toHaveLength(keys.length);
    await expect(page.locator('#homeContinueTrack a')).toHaveCount(5);
  });
}
