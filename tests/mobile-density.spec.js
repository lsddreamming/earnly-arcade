const { test, expect } = require('@playwright/test');

const auditPages = [
  ['index.html', '.home-continue-slide', 190],
  ['games.html', '.game-browser-tools', 300],
  ['rewards.html', '.rewards-balance-card', 240],
  ['profile.html', '.profile-key-stats', 320],
  ['account.html', '.cloud-account-card', 270],
  ['settings.html', '.card', 270],
  ['stats.html', '.missions-weekly-card', 330],
  ['leaderboards.html', '.leaderboard-toolbar', 300],
  ['support.html', '.card', 280],
  ['privacy.html', '.legal-card', 280],
  ['terms.html', '.legal-card', 280]
];

for (const width of [320, 390, 440]) {
  for (const [path, selector, maxTop] of auditPages) {
    test(`mobile density: ${path} ${width}px keeps primary content high and avoids horizontal scroll`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto('/' + path);

      const metrics = await page.evaluate((targetSelector) => {
        const target = document.querySelector(targetSelector);
        const h1 = document.querySelector('h1');
        return {
          innerWidth: window.innerWidth,
          scrollWidth: document.documentElement.scrollWidth,
          targetTop: target ? target.getBoundingClientRect().top : null,
          h1Bottom: h1 ? h1.getBoundingClientRect().bottom : null
        };
      }, selector);

      expect(metrics.scrollWidth, path + ' horizontal overflow').toBeLessThanOrEqual(metrics.innerWidth + 1);
      expect(metrics.targetTop, path + ' primary target missing').not.toBeNull();
      expect(metrics.targetTop, path + ' primary content too low').toBeLessThan(maxTop);
      expect(metrics.h1Bottom, path + ' heading too low').toBeLessThan(230);
      if (path === 'index.html') {
        // The banner is the first play action. Keep its CTA and the next game choices on screen.
        const cta = page.locator('.home-continue-slide .home-continue-cta').first();
        const catalog = page.getByRole('link', {name: 'View All Games'});
        await expect(cta).toBeInViewport({ratio: 1});
        await expect(catalog).toBeInViewport({ratio: 1});
        const firstCard = await page.locator('#homeFeaturedGames .home-game-card').first().boundingBox();
        expect(firstCard?.y, 'The first game card should begin in the top half of Home').toBeLessThan(422);
      }
    });
  }
}

test('mobile density styles stay scoped away from active game controls', async ({ page }) => {
  const css = await (await page.request.get('/premium.css')).text();
  expect(css).toContain('Mobile density pass');
  expect(css).toContain('body.account-dashboard .page-header');
  expect(css).toContain('body.leaderboards-dashboard .leaderboard-hero');
  expect(css).not.toContain('body.snake-page .page-header');
  expect(css).not.toContain('body.blockdrop-page .page-header');
  expect(css).not.toContain('body.brick-breaker-page .page-header');
});

test('Home starts with direct game choices; extras and progress stay secondary',async({page})=>{
 await page.route('https://**',r=>r.abort());await page.setViewportSize({width:390,height:844});await page.goto('/index.html');
 await expect(page.locator('.home-primary-play')).toBeInViewport();await expect(page.locator('.home-game-card')).toHaveCount(6);
 for(const row of await page.locator('.home-discovery-row').all()) await expect(row.locator('.home-game-card').first()).toBeInViewport();
 const firstPicks=await page.locator('.home-game-card').evaluateAll(cards=>cards.map(card=>card.getAttribute('href')));
 expect(new Set(firstPicks).size).toBe(6);
 const publishedHrefs=new Set(require('../home-featured.js').catalog.map(game=>game.href));
 expect(publishedHrefs.size).toBe(33);
 for(const href of firstPicks) expect(publishedHrefs.has(href)).toBe(true);
 await page.reload();
 await expect(page.locator('.home-game-card')).toHaveCount(6);
 const nextPicks=await page.locator('.home-game-card').evaluateAll(cards=>cards.map(card=>card.getAttribute('href')));
 expect(nextPicks.every(href=>!firstPicks.includes(href))).toBe(true);
 await page.evaluate(()=>window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
 const restoredPicks=await page.locator('.home-game-card').evaluateAll(cards=>cards.map(card=>card.getAttribute('href')));
 expect(restoredPicks.every(href=>!nextPicks.includes(href))).toBe(true);
 await expect(page.locator('#home-coin-shop')).toHaveAttribute('href','avatars.html');await expect(page.locator('dialog[open]')).toHaveCount(0);
 await expect(page.locator('#homeChatSlot #arcadeChatButton')).toBeVisible();
 await page.locator('#arcadeChatButton').click();await expect(page.locator('#arcadeChat')).toBeVisible();await page.getByRole('button',{name:'Close chat',exact:true}).click();
 await expect(page.locator('#daily-arcade, #dailyMissionsSection, #streakRewardCard, #profileXP, #homeAccountShortcut')).toHaveCount(0);
 await expect(page.locator('.home-coin-balance')).toHaveAttribute('href','rewards.html');
 await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:test.info().outputPath('home-iphone.png'),fullPage:true});
 await page.setViewportSize({width:320,height:844});
 const overflow=await page.locator('body *').evaluateAll(nodes=>nodes.filter(n=>!n.closest('.home-discovery-row .home-game-card')&&n.getBoundingClientRect().right>innerWidth+1&&n.getBoundingClientRect().width>0).map(n=>({tag:n.tagName,cls:n.className,width:n.getBoundingClientRect().width,right:n.getBoundingClientRect().right})));
 expect(overflow).toEqual([]);
 await page.goto('/index.html#dailyBonusButton');await expect(page.locator('#dailyBonusButton')).toBeVisible();
});

test('Home header shows the guest avatar and updates after claiming the existing daily bonus', async ({page}) => {
  await page.route('https://**', route => route.abort());
  await page.route('**/cloud.js', route => route.fulfill({contentType:'text/javascript', body:
    'window.EarnlyCloud={session:async()=>null};'}));
  await page.addInitScript(() => localStorage.setItem('points','2232'));
  await page.goto('/index.html');
  await expect(page.getByRole('heading',{name:'Earnly Arcade',exact:true})).toBeVisible();
  await expect(page.locator('#homeHeaderGreeting')).toHaveText('Welcome to the arcade');
  await expect(page.locator('#homeHeaderAvatar img')).toHaveAttribute('src','cosmetic-cream-potato.svg');
  await expect(page.locator('#points')).toHaveText('2,232');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await page.locator('#dailyBonusButton').click();
  await expect(page.locator('#points')).toHaveText('2,242');
  await expect(page.locator('#dailyBonusButton')).toBeDisabled();
  await expect(page.locator('footer #howEarnlyWorks')).toBeVisible();
});

test('Home header fits a long signed-in username and verified wallet and opens Profile and Rewards', async ({page}) => {
  await page.route('https://**', route => route.abort());
  await page.route('**/avatars/api/me', route => route.fulfill({json:{user:{equipped:{
    avatar:{id:'cream-potato',imageUrl:'cosmetic-cream-potato.svg'},
    head:{id:'arcade-cap',imageUrl:'cosmetic-arcade-cap.svg'}
  }}}}));
  await page.route('**/cloud.js', route => route.fulfill({contentType:'text/javascript',body:`
    window.headerFixtureUser={id:'fixture'};
    window.EarnlyCloud={
      session:async()=>window.headerFixtureUser && ({user:window.headerFixtureUser,access_token:'fixture'}),
      profile:async()=>({username:'LongestArcadeName18'}),
      walletInfo:async()=>({balance:'999999999999999'}),
      user:async()=>window.headerFixtureUser
    };
  `}));
  await page.addInitScript(() => {
    localStorage.setItem('points','33');
    localStorage.setItem('earnlyLocalProgressOwner','fixture');
  });
  await page.goto('/www/index.html');
  const profile = page.getByRole('link',{name:'Open Profile'});
  const balance = page.getByRole('link',{name:/Arcade Coin balance/});
  await expect(page.locator('#homeHeaderName')).toHaveText('LongestArcadeName18');
  await expect(page.locator('#homeHeaderAvatar img[src$="cosmetic-arcade-cap.svg"]')).toBeVisible();
  await expect(balance).toHaveAccessibleName('Arcade Coin balance: 999,999,999,999,999');
  await expect.poll(() => balance.locator('img').evaluate(img=>img.naturalWidth)).toBeGreaterThan(0);
  for(const width of [320, 390, 440]){
    await page.setViewportSize({width,height:844});
    expect(await page.locator('.home-arcade-header').evaluate(header => {
      const brand = header.querySelector('.home-header-brand').getBoundingClientRect();
      const coins = header.querySelector('.home-coin-balance').getBoundingClientRect();
      const welcome = header.querySelector('.home-header-welcome').getBoundingClientRect();
      return brand.right <= coins.left && brand.bottom <= welcome.top &&
        coins.bottom <= welcome.top && welcome.right <= innerWidth &&
        document.documentElement.scrollWidth <= innerWidth + 1;
    })).toBe(true);
    if (width >= 390) {
      expect(await page.locator('#homeHeaderName').evaluate(name => name.scrollWidth <= name.clientWidth + 1)).toBe(true);
    }
  }
  const headerHeight = await page.locator('.home-arcade-header').evaluate(el=>el.offsetHeight);
  await page.evaluate(() => Arcade.applyServerWallet({balance:1000042001}));
  await expect(page.locator('#points')).toHaveText('1,000,042,001');
  await page.evaluate(() => Arcade.applyServerWallet({balance:1000041981}));
  await expect(page.locator('#points')).toHaveText('1,000,041,981');
  expect(await page.locator('.home-arcade-header').evaluate(el=>el.offsetHeight)).toBe(headerHeight);
  await profile.click();
  await expect(page).toHaveURL(/\/profile\.html$/);
  await page.goBack();
  await balance.click();
  await expect(page).toHaveURL(/\/rewards\.html$/);
  await page.goBack();
  await expect(page.locator('#homeHeaderName')).toHaveText('LongestArcadeName18');
  await page.evaluate(() => {
    window.headerFixtureUser = null;
    window.dispatchEvent(new Event('earnly-cloud-auth-change'));
  });
  await expect(page.locator('#homeHeaderName')).toBeEmpty();
  await expect(page.locator('#homeHeaderAvatar img')).toHaveCount(1);
  await expect(page.locator('#points')).toHaveText('—');
});

for(const prefix of ['', 'www/']){
 for(const name of ['rewards','stats']){
  test('Progress hub '+prefix+name+' keeps mobile actions compact and chat in an opaque header',async({page})=>{
   await page.route('https://**',r=>r.abort());
   await page.route('**/cloud.js',r=>r.fulfill({contentType:'text/javascript',body:'window.EarnlyCloud={ready:true,session:async()=>null};window.dispatchEvent(new Event("earnly-cloud-ready"));'}));
   await page.addInitScript(()=>{localStorage.setItem('arcadeOnboardingSeen','1');localStorage.setItem('points','2232');localStorage.setItem('arcadeSound','off');});
   await page.setViewportSize({width:390,height:844});await page.goto('/'+prefix+name+'.html');
   const header=page.locator(name==='rewards'?'.rewards-topbar':'.missions-container>.topbar');
   await expect(header.locator('#arcadeChatButton')).toBeVisible();
   for(const width of [320,390,440]){
    await page.setViewportSize({width,height:844});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
    expect(await header.evaluate(e=>getComputedStyle(e).backgroundColor)).toBe('rgb(11, 32, 53)');
    expect((await header.boundingBox()).height).toBeLessThan(85);
    const navRows=await page.locator('.bottom-nav-item').evaluateAll(nodes=>nodes.map(n=>Math.round(n.getBoundingClientRect().top)));
    expect(new Set(navRows).size).toBe(1);
    if(name==='stats'){
     await expect(page.locator('.mission-card')).toHaveCount(4);
     for(const card of await page.locator('.mission-card').all())expect((await card.boundingBox()).height).toBeLessThan(150);
    }else{
     await expect(page.locator('#streakDetails')).not.toHaveAttribute('open','');
     await expect(page.locator('.rewards-wallet-actions a')).toHaveCount(3);
     await expect(page.getByRole('link',{name:'Style your avatar →',exact:true})).toBeInViewport();
     await expect(page.locator('.rewards-footnote').filter({hasText:'Coins, XP & plays explained'})).not.toHaveAttribute('open','');
     expect((await page.getByText('Coins, XP & plays explained',{exact:true}).boundingBox()).height).toBeGreaterThanOrEqual(44);
    }
   }
   await page.evaluate(()=>scrollTo(0,500));
   expect((await header.boundingBox()).y).toBeGreaterThanOrEqual(0);
   await header.locator('#arcadeChatButton').click();await expect(page.locator('#arcadeChat')).toBeVisible();
   await page.getByRole('button',{name:'Close chat',exact:true}).click();
   expect(await page.evaluate(()=>Arcade.number('points'))).toBe(2232);
   await page.evaluate(()=>scrollTo(0,0));await page.setViewportSize({width:390,height:844});
   await page.screenshot({path:test.info().outputPath(name+'-compact.png'),fullPage:true});
  });
 }
 test('Progress hub '+prefix+' preserves earnings expansion and weekly claim behavior',async({page})=>{
  await page.route('https://**',r=>r.abort());await page.route('**/cloud.js',r=>r.fulfill({contentType:'text/javascript',body:'window.EarnlyCloud={session:async()=>null};'}));
  await page.addInitScript(()=>{localStorage.setItem('arcadeOnboardingSeen','1');localStorage.setItem('arcadeSound','off');});
  await page.goto('/'+prefix+'rewards.html');
  await page.evaluate(()=>{for(let i=0;i<6;i++)Arcade.earn(2,'Fixture reward '+i,{kind:'test'});});
  await expect(page.locator('#history .history-item')).toHaveCount(3);await page.locator('#historyToggle').click();
  await expect(page.locator('#history .history-item')).toHaveCount(6);await page.locator('#historyToggle').click();await expect(page.locator('#history .history-item')).toHaveCount(3);
  await page.getByText('Coins, XP & plays explained',{exact:true}).click();await expect(page.locator('.rewards-footnote').filter({hasText:'Coins, XP & plays explained'})).toContainText('Purchased coins are never redeemable');
  await page.locator('#streakDetails>summary').click();await expect(page.locator('#streakRewardList')).toBeVisible();
  const balance=await page.evaluate(()=>Arcade.number('points'));
  await page.goto('/'+prefix+'stats.html');
  await page.evaluate(()=>{Arcade.weeklyStatus();localStorage.setItem('weeklyGamesCompleted','10');window.dispatchEvent(new Event('earnly-data-change'));});
  const mission=await page.evaluate(()=>Arcade.weeklyStatus().missions.find(m=>m.type==='games'));
  const xp=await page.evaluate(()=>Arcade.xpStatus().xp);
  await page.getByRole('button',{name:'Claim +'+mission.rewardXP+' XP',exact:true}).click();
  await expect(page.locator('.mission-card').filter({hasText:mission.title})).toContainText('Claimed ✓');
  expect(await page.evaluate(()=>Arcade.xpStatus().xp)).toBe(xp+mission.rewardXP);
  expect(await page.evaluate(()=>Arcade.number('points'))).toBe(balance);
  expect(await page.evaluate(id=>Arcade.claimWeeklyMission(id),mission.id)).toBe(false);

  await page.locator('#game-goals .mission-play-button').first().click();await expect(page).not.toHaveURL(/stats.html$/);
 });
}

test('Header coin balances consistently lead to coin packs without replacing the balance value',async({page})=>{
 await page.route('https://**',r=>r.abort());
 for(const prefix of ['', 'www/'])for(const name of ['profile.html','games.html','stats.html','turbo-kart.html','neondrift.html','avatars.html']){
  await page.goto('/'+prefix+name);
  const chip=page.locator(name==='avatars.html'?'.coin-chip':'.balance-chip').filter({has:page.locator(name==='avatars.html'?'#coin-balance':'#balance')});
  await expect(chip).toHaveAttribute('href',name==='avatars.html'?'#coin-shop':'avatars.html#coin-shop');
  expect(await chip.evaluate(el=>el.tagName)).toBe('A');
 }
});

for (const width of [320, 390, 440]) {
  for (const prefix of ['', 'www/']) {
    test(`catalog badges and Snake reward copy: ${prefix || 'root/'} ${width}px`, async ({ page, baseURL }, testInfo) => {
      await page.setViewportSize({ width, height: 956 });
      await page.goto(new URL('/' + prefix + 'games.html', process.env.EARNLY_CATALOG_BASE_URL || baseURL).href);
      // Four refreshed games lead into the complete 33-game catalog.
      await expect(page.locator('#games > .catalog-tile')).toHaveCount(4);
      const starters = await page.locator('#games > [data-game]').evaluateAll(cards => cards.map(card => card.dataset.game));
      expect(new Set(starters).size).toBe(4);
      await expect(page.locator('#games .game-preview')).toHaveCount(4);
      await page.locator('[data-filter=all]').click();
      await expect(page.locator('#games > .catalog-tile')).toHaveCount(33);
      await expect(page.getByRole('button', { name: 'Add Snake favorite', exact: true })).toBeVisible();
      await expect(page.locator('[data-game="snake"] .game-session-label')).toHaveText('⚡ Quick play');
      await expect(page.locator('[data-game="snake"] .game-reward-copy')).toHaveText('Grow the snake · up to 100 Arcade Coins per run');
      await expect(page.locator('#games .game-new-bubble')).toHaveCount(0);
      const order = await page.locator('#games > [data-game]').evaluateAll(cards => cards.map(card => card.dataset.game));
      expect(order.slice(-5)).toEqual(['crystalCommand', 'bubblePop', 'harborGetaway', 'spuddyEvolution', 'bigFishEnergy']);
      expect(order.slice(0, 2)).toEqual(['neonSlice', 'neonBreach']);
      await page.screenshot({ path: testInfo.outputPath('catalog.png'), fullPage: true });
    });
  }
}

for (const [width,height] of [[320,568],[390,844],[440,956]]) {
  test(`catalog puts a complete Play card on the first phone screen ${width}px`, async ({page,baseURL})=>{
    await page.setViewportSize({width,height});
    await page.goto(new URL('/games.html', process.env.EARNLY_CATALOG_BASE_URL || baseURL).href);
    await expect(page.locator('#games > .catalog-tile')).toHaveCount(4);
    const firstPlay=page.locator('#games > .catalog-tile').first().locator('.game-play-button');
    const bounds=await firstPlay.boundingBox();
    expect(bounds.y).toBeGreaterThan(0);
    expect(bounds.y+bounds.height).toBeLessThanOrEqual(height-64);
    const pageOrder=await page.evaluate(()=>{
      const games=document.getElementById('games');
      const follows=selector=>Boolean(games.compareDocumentPosition(document.querySelector(selector)) & Node.DOCUMENT_POSITION_FOLLOWING);
      return {playAgainBefore:!follows('#quickSections'),howItWorksAfter:follows('.games-simple-note'),leaderboardsAfter:follows('.rank-discovery')};
    });
    expect(pageOrder).toEqual({playAgainBefore:true,howItWorksAfter:true,leaderboardsAfter:true});
    const titleCollisions=await page.locator('#games > .catalog-tile').evaluateAll(cards=>cards.flatMap(card=>{
      const heading=card.querySelector('h2'),favorite=card.querySelector('.favorite-button');
      if(!heading||!favorite)return [];
      const range=document.createRange();range.selectNodeContents(heading);
      const f=favorite.getBoundingClientRect();
      return [...range.getClientRects()].some(r=>r.left<f.right&&r.right>f.left&&r.top<f.bottom&&r.bottom>f.top)?[heading.textContent]:[];
    }));
    expect(titleCollisions).toEqual([]);
    await page.getByRole('searchbox',{name:'Search games'}).fill('Snake');
    await expect(page.locator('#games > .catalog-tile:visible')).toHaveCount(1);
    await expect(page.locator('#games > .catalog-tile:visible')).toContainText('100 Arcade Coins');
  });
}


for(const prefix of ['', 'www/']){
  test('rotating Games starters form balanced, readable phone cards '+(prefix||'root/'),async({page,baseURL})=>{
    await page.setViewportSize({width:390,height:844});
    await page.goto(new URL('/'+prefix+'games.html', process.env.EARNLY_CATALOG_BASE_URL || baseURL).href);
    await expect(page.locator('#games.starter-grid > .catalog-tile')).toHaveCount(4);
    const layout=await page.locator('#games.starter-grid > .catalog-tile').evaluateAll(cards=>
      cards.map(card=>{
        const bounds=card.getBoundingClientRect();
        const image=card.querySelector('.game-preview')?.getBoundingClientRect();
        const play=card.querySelector('.game-play-button')?.getBoundingClientRect();
        const reward=card.querySelector('.reward-rule');
        return {x:bounds.x,y:bounds.y,width:bounds.width,height:bounds.height,
          imageWidth:image?.width,imageHeight:image?.height,
          playHeight:play?.height,playBottom:play?.bottom,
          cardBottom:bounds.bottom,noteFits:reward?.scrollHeight<=reward?.clientHeight+1};
      }));
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    for(let i=0;i<layout.length;i++){
      const c=layout[i];
      expect(Math.abs(c.x-layout[0].x)).toBeLessThan(2);
      expect(c.width).toBeGreaterThan(350);
      expect(c.imageWidth).toBeGreaterThanOrEqual(85);
      expect(c.imageHeight).toBeGreaterThanOrEqual(85);
      expect(c.playHeight).toBeGreaterThanOrEqual(44);
      expect(c.playBottom).toBeLessThanOrEqual(c.cardBottom+1);
      expect(c.noteFits).toBe(true);
      if(i)expect(c.y).toBeGreaterThanOrEqual(layout[i-1].cardBottom);
    }
    expect(Math.max(...layout.map(c=>c.height))-Math.min(...layout.map(c=>c.height))).toBeLessThan(85);
    await page.screenshot({path:test.info().outputPath('games-fresh-picks-390.png'),fullPage:true});
  });
}


for(const prefix of ['', 'www/']){
  test('rotating Games starters cover all 33 titles across refreshes '+(prefix||'root/'),async({page,baseURL})=>{
    await page.setViewportSize({width:390,height:844});
    await page.goto(new URL('/'+prefix+'games.html',process.env.EARNLY_CATALOG_BASE_URL||baseURL).href);
    const seen=new Set();
    for(let turn=0;turn<9;turn++){
      if(turn)await page.reload();
      await expect(page.locator('#games.starter-grid > .catalog-tile')).toHaveCount(4);
      const batch=await page.locator('#games.starter-grid > [data-game]').evaluateAll(cards=>cards.map(card=>card.dataset.game));
      expect(batch).toHaveLength(4);
      expect(new Set(batch).size).toBe(4);
      const overflowingNotes = await page.locator('#games > .catalog-tile').evaluateAll(cards => cards.flatMap(card => {
        const note = card.querySelector('.reward-rule');
        const badge = note.querySelector('.game-session-label');
        const noteBounds = note.getBoundingClientRect(), badgeBounds = badge.getBoundingClientRect();
        return note.scrollHeight > note.clientHeight + 1 || badgeBounds.top < noteBounds.top - 1 || badgeBounds.bottom > noteBounds.bottom + 1
          ? [{game:card.dataset.game, noteHeight:note.clientHeight, contentHeight:note.scrollHeight, badgeBottom:badgeBounds.bottom, noteBottom:noteBounds.bottom}] : [];
      }));
      expect(overflowingNotes).toEqual([]);
      for(const game of batch){
        if(seen.size<33)expect(seen.has(game),game+' repeated before all 33 titles appeared').toBe(false);
        seen.add(game);
      }
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    }
    expect(seen.size).toBe(33);
    await page.locator('[data-filter=all]').click();
    await expect(page.locator('#games > .catalog-tile')).toHaveCount(33);
  });
}
