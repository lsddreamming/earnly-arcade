const {test,expect}=require('@playwright/test');
const {catalog}=require('../home-featured.js');

test.beforeEach(async ({page})=>{
  await page.route('https://**/*',route=>route.abort());
  await page.emulateMedia({reducedMotion:'reduce'});
});

test('guest sees a featured game and Home updates after actual guest gameplay',async ({page})=>{
  await page.goto('/index.html');
  const banner=page.locator('.home-continue-slide');
  const first=await banner.getAttribute('href');
  await expect(banner).toContainText('Play Now');
  await expect(banner.locator('img')).toBeVisible();
  expect(catalog.some(game=>game.href===first)).toBe(true);
  await page.reload();
  expect(await banner.getAttribute('href')).not.toBe(first);
  await page.goto('/snake.html');
  await page.locator('#startButton').click();
  await page.goto('/index.html');
  await expect(banner).toHaveCount(1);
  await expect(banner).toContainText('Continue Playing');
  await expect(banner).toHaveAttribute('href','snake.html');
  await expect(page.locator('#homeContinueDots')).toBeHidden();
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
    localStorage.setItem('earnly-spuddy-defense-v1:guest',JSON.stringify({version:1,profile:{best:{practice:{wave:11}}}}));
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
  await expect(banners.nth(2)).toContainText('Best round · 11');
  await expect(banners.nth(3)).toContainText('Best size · 2.45 m');
  await expect(banners.nth(4)).toContainText('Venue 4');
  for (const [,href] of rows) expect((await page.request.get(href)).ok()).toBe(true);

  await banners.first().evaluate(link=>{
    link.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,clientX:240,clientY:90}));
    link.dispatchEvent(new PointerEvent('pointermove',{bubbles:true,clientX:80,clientY:95}));
    link.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,detail:1}));
  });
  await expect(page).toHaveURL(/index\.html$/);
  await track.evaluate(element=>element.scrollLeft=element.clientWidth);
  await expect(page.getByRole('button',{name:'Show Bubble Pop'})).toHaveAttribute('aria-current','true');
  await page.getByRole('button',{name:'Show BIG FISH ENERGY',exact:true}).click();
  await expect(page.getByRole('button',{name:'Show BIG FISH ENERGY',exact:true})).toHaveAttribute('aria-current','true');
  await banners.nth(3).click();
  await expect(page).toHaveURL(/big-fish-energy\.html$/);
});

test('keeps account-scoped defense progress separate and fits small and large phone widths',async ({page})=>{
  await page.addInitScript(()=>{
    localStorage.setItem('arcadeRecentGames','["spuddyDefense"]');
    for (const [id,wave] of [['guest',11],['fixture-user',24]]) {
      localStorage.setItem('earnly-spuddy-defense-v1:'+id,JSON.stringify({version:1,profile:{best:{practice:{wave}}}}));
    }
  });
  await page.route('**/cloud.js',route=>route.fulfill({contentType:'text/javascript',body:`
    window.EarnlyCloud={user:async()=>({id:'fixture-user',is_anonymous:false})};
  `}));
  for (const width of [320,390,440]) {
    await page.setViewportSize({width,height:844});
    await page.goto('/index.html');
    const banner=page.locator('.home-continue-slide');
    await expect(banner).toContainText('Best round · 24');
    await expect(banner).not.toContainText('Best round · 11');
    await expect(page.locator('#homeGamesHeading')).toBeInViewport();
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(width);
    expect(await page.locator('#continueCard').evaluate(el=>el.previousElementSibling.matches('.home-arcade-header'))).toBe(true);
    await expect(banner.locator('img')).toHaveJSProperty('complete',true);
  }
});

const independentStarts = [
  ['neonSlice', '#sliceStart'],
  ['crystalCommand', '#practice'],
  ['spuddyTurf', '#start'],
  ['harborGetaway', '#free-roam'],
  ['spuddyEvolution', '#start'],
  ['spudsKitchen', '#stations button:first-child'],
  ['metalMayhem', '#start']
];

function verifyIndependentStart([key, control]) {
  test(`starting ${key} makes it the next Continue Playing destination`, async ({page}) => {
    const game = catalog.find(entry => entry.key === key);
    await page.goto('/' + game.href);
    expect(await page.evaluate(() => localStorage.getItem('arcadeRecentGames'))).toBeNull();
    const launch = page.locator(control).first();
    await expect(launch).toBeVisible({timeout: 25000});
    await expect(launch).toBeEnabled({timeout: 25000});
    await launch.click();
    await expect.poll(() => page.evaluate(() =>
      JSON.parse(localStorage.getItem('arcadeRecentGames') || '[]')[0])).toBe(key);
    if (key === 'spuddyEvolution') {
      await page.locator('#pause').click();
      await page.locator('#saveExit').click();
      await expect(page).toHaveURL(/games\.html$/);
    }
    await page.goto('/index.html');
    const banner = page.locator('#homeContinueTrack a').first();
    await expect(banner).toHaveAttribute('href', game.href);
    await expect(banner).toContainText('Continue Playing');
    await expect(banner).not.toHaveAttribute('data-unlock', '');
    if (key === 'spuddyEvolution') {
      const checkpoint = await page.evaluate(() => JSON.parse(localStorage.getItem('earnly.spuddyEvolution.v1')).session);
      await banner.click();
      await expect(page.locator('#start')).toContainText('Resume saved adventure');
      expect(await page.evaluate(() => JSON.parse(localStorage.getItem('earnly.spuddyEvolution.v1')).session)).toEqual(checkpoint);
      await page.locator('#start').click();
      await expect(page.locator('#intro')).not.toBeVisible();
    }
  });
}

const threeDimensionalStarts = new Set(['spuddyEvolution', 'metalMayhem']);
for (const entry of independentStarts.filter(([key]) => !threeDimensionalStarts.has(key))) {
  verifyIndependentStart(entry);
}
test.describe('3D Continue Playing launch history', () => {
  // Fully parallel CI can exhaust hosted WebKit graphics contexts when both
  // heavyweight arenas initialize together. Keep the real launch paths, but
  // give each renderer its own turn and release its page before starting the next.
  test.describe.configure({mode: 'serial', timeout: 120000});
  for (const entry of independentStarts.filter(([key]) => threeDimensionalStarts.has(key))) {
    verifyIndependentStart(entry);
  }
});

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
