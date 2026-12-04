const {test,expect} = require('@playwright/test');
const {readFileSync,statSync} = require('node:fs');

test.beforeEach(async ({page}) => {
  await page.route('https://**/*', route => route.abort());
});

test('Phase 6 assets, mirrors and public cache stay exact and lightweight', () => {
  const files = [
    'index.html','premium.css','home-phase-6.css','home-phase-6.js',
    'home-shop-icon.svg','home-ranks-icon.svg','home-chat-icon.svg','service-worker.js'
  ];
  for (const file of files) {
    expect(readFileSync(file).equals(readFileSync('www/' + file)), file).toBe(true);
  }
  const home = readFileSync('index.html','utf8');
  const worker = readFileSync('service-worker.js','utf8');
  for (const asset of ['home-phase-6.css?v=1','home-phase-6.js?v=1','home-shop-icon.svg','home-ranks-icon.svg','home-chat-icon.svg']) {
    expect(home + worker).toContain(asset);
    expect(worker).toContain("'./" + asset + "'");
  }
  expect(worker).toContain("const CACHE_NAME = 'earnly-home-phase-7-20261204'");
  expect(statSync('home-phase-6.css').size).toBeLessThan(24000);
  expect(statSync('home-phase-6.js').size).toBeLessThan(8000);
  expect(['home-shop-icon.svg','home-ranks-icon.svg','home-chat-icon.svg'].reduce((sum,file)=>sum+statSync(file).size,0)).toBeLessThan(6000);
  expect(home).not.toMatch(/studio|realms/i);
});

for (const prefix of ['/', '/www/']) {
  test(`premium Home keeps the Phase 1–5 surfaces and exact navigation on ${prefix}`, async ({page}) => {
    await page.setViewportSize({width:390,height:844});
    await page.goto(prefix + 'index.html');
    await expect(page.locator('.home-arcade-header')).toBeVisible();
    await expect(page.locator('#homeContinueTrack .home-continue-slide')).toBeVisible();
    await expect(page.getByRole('group',{name:'Quick Games'}).getByRole('link')).toHaveCount(3);
    await expect(page.getByRole('group',{name:'Big Adventure Games'}).getByRole('link')).toHaveCount(3);
    await expect(page.locator('#dailyGift')).toBeVisible();
    await expect(page.locator('.home-shortcuts a,#homeChatSlot button')).toHaveCount(3);
    await expect(page.locator('#arcadeBottomNav a')).toHaveCount(6);
    expect(await page.locator('#arcadeBottomNav a').evaluateAll(nodes => nodes.map(node => [node.textContent.trim(),node.getAttribute('href')]))).toEqual([
      ['Home','index.html'],['Games','games.html'],['World','world.html'],['Missions','stats.html'],['Rewards','rewards.html'],['Profile','profile.html']
    ]);
    await expect(page.locator('#arcadeBottomNav a.active')).toHaveAttribute('aria-current','page');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    const clearance = await page.evaluate(() => {
      const gift = document.getElementById('dailyGift').getBoundingClientRect();
      const nav = document.getElementById('arcadeBottomNav').getBoundingClientRect();
      return nav.top - gift.bottom;
    });
    expect(clearance).toBeGreaterThanOrEqual(0);
  });
}

test('small phones, large phones, landscape, tablet and desktop remain stable', async ({page}) => {
  for (const viewport of [
    {width:320,height:568},
    {width:390,height:844},
    {width:430,height:932},
    {width:844,height:390},
    {width:768,height:1024},
    {width:1440,height:900}
  ]) {
    await page.setViewportSize(viewport);
    await page.goto('/index.html');
    expect(await page.evaluate(() => document.documentElement.scrollWidth), JSON.stringify(viewport)).toBe(viewport.width);
    await expect(page.locator('.home-header-brand')).toBeVisible();
    await expect(page.locator('.home-continue-slide')).toBeVisible();
    const touchTargets = await page.locator('.home-shortcuts a,#homeChatSlot button,#arcadeBottomNav a').evaluateAll(nodes => nodes.filter(node => node.getClientRects().length).map(node => node.getBoundingClientRect().height));
    expect(touchTargets.every(height => height >= 44)).toBe(true);
  }
});

test('shortcuts keep their existing destinations and Chat action', async ({page}) => {
  await page.goto('/index.html');
  await expect(page.locator('#home-coin-shop')).toHaveAttribute('href','avatars.html');
  await expect(page.getByRole('link',{name:/Ranks/})).toHaveAttribute('href','leaderboards.html');
  await expect(page.locator('#arcadeChatButton')).toBeVisible();
  await page.locator('#arcadeChatButton').click();
  await expect(page.locator('#arcadeChat')).toHaveAttribute('open','');
  await expect(page.locator('#arcadeChat')).toContainText('Your arcade crew is here');
});

test('signed-in fixture keeps personalized header and authoritative balance', async ({page}) => {
  await page.route('**/cloud.js', route => route.fulfill({contentType:'text/javascript',body:`
    window.EarnlyCloud={
      session:async()=>({access_token:'fixture',user:{id:'fixture-player',is_anonymous:false}}),
      user:async()=>({id:'fixture-player',is_anonymous:false}),
      walletInfo:async()=>({balance:'12345'}),
      profile:async()=>({username:'DREAMER'}),
      dailyGiftStatus:async()=>({owner:'fixture-player',claimed:false,resetting:false,serverTime:Date.now(),sampledAt:performance.now()}),
      claimDailyGift:async()=>({owner:'fixture-player',claimed:true,amount:10,balance:'12355',resetsAt:Date.now()+86400000,serverTime:Date.now(),sampledAt:performance.now()})
    };
  `}));
  await page.goto('/index.html');
  await expect(page.locator('#homeHeaderGreeting')).toHaveText('Welcome back');
  await expect(page.locator('#homeHeaderName')).toHaveText('DREAMER');
  await expect(page.locator('#points')).toHaveText('12,345');
  await expect(page.locator('.home-coin-balance')).toHaveAttribute('aria-label','Arcade Coin balance: 12,345');
});

test('motion is finite, haptics are preference-aware and reduced motion is calm', async ({page}) => {
  await page.addInitScript(() => {
    localStorage.setItem('arcadeHaptics','on');
    window.__vibrations=[];
    Object.defineProperty(navigator,'vibrate',{configurable:true,value:pattern=>{window.__vibrations.push(pattern);return true;}});
  });
  await page.goto('/index.html');
  await page.locator('#arcadeChatButton').click();
  expect(await page.evaluate(() => window.__vibrations)).toContain(6);
  await page.locator('#points').evaluate(node => node.textContent='77');
  await expect(page.locator('.home-coin-balance')).toHaveClass(/is-updating/);
  await expect(page.locator('.home-coin-balance')).not.toHaveClass(/is-updating/,{timeout:1000});

  await page.emulateMedia({reducedMotion:'reduce'});
  await page.reload();
  expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(true);
  const styles = await page.evaluate(() => {
    const card = document.querySelector('.home-game-card');
    const icon = document.querySelector('.bottom-nav-item.active svg');
    return [getComputedStyle(card).transitionDuration,getComputedStyle(icon).animationName,getComputedStyle(document.querySelector('.home-continue-track')).scrollBehavior];
  });
  expect(styles[0]).toBe('0s');
  expect(styles[1]).toBe('none');
  expect(styles[2]).toBe('auto');
});

test('primary art is eager, offscreen covers stay lazy and layout is reserved', async ({page}) => {
  await page.goto('/index.html');
  const hero = page.locator('.home-continue-art img').first();
  await expect(hero).toHaveAttribute('fetchpriority','high');
  await expect.poll(() => hero.evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
  const covers = page.locator('.home-discovery-row img');
  expect(await covers.evaluateAll(images => images.every(image => image.loading === 'lazy'))).toBe(true);
  expect(await covers.evaluateAll(images => images.every(image => image.closest('.home-game-art').getBoundingClientRect().height > 60))).toBe(true);
});
