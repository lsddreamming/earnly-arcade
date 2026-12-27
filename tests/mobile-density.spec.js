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
 expect(publishedHrefs.size).toBe(35);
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
  await expect(page.locator('#dailyGiftGuest')).toContainText('On this device');
  await expect(page.locator('#dailyGiftMessage')).toBeEmpty();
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
      // Four refreshed games lead into the complete 35-game catalog.
      await expect(page.locator('#games > .catalog-tile')).toHaveCount(4);
      const starters = await page.locator('#games > [data-game]').evaluateAll(cards => cards.map(card => card.dataset.game));
      expect(new Set(starters).size).toBe(4);
      await expect(page.locator('#games .game-preview')).toHaveCount(4);
      await page.locator('[data-filter=all]').click();
      await expect(page.locator('#games > .catalog-tile')).toHaveCount(35);
      await expect(page.getByRole('button', { name: 'Add Snake favorite', exact: true })).toBeVisible();
      await expect(page.locator('[data-game="snake"] .game-session-label')).toHaveText('⚡ Quick play');
      await expect(page.locator('[data-game="snake"] .game-reward-copy')).toHaveText('Grow the snake · up to 100 Arcade Coins per run');
      await expect(page.locator('#games .game-new-bubble')).toHaveCount(0);
      const order = await page.locator('#games > [data-game]').evaluateAll(cards => cards.map(card => card.dataset.game));
      expect(order.slice(-5)).toEqual(['crystalCommand', 'bubblePop', 'earnlyStreetRacing', 'spuddyEvolution', 'bigFishEnergy']);
      expect(order.slice(0, 2)).toEqual(['neonSlice', 'neonBreach']);
      // Keep visual evidence bounded to the assertions this test protects. A full-page
      // capture of all 33 cards can exceed WebKit's screenshot budget on the 440px
      // matrix even after every behavior assertion has passed.
      await page.locator('#games > .catalog-tile').first().screenshot({
        path: testInfo.outputPath('catalog-first-card.png'),
        animations: 'disabled'
      });
      await page.locator('[data-game="snake"]').screenshot({
        path: testInfo.outputPath('catalog-snake-card.png'),
        animations: 'disabled'
      });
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
  test('rotating Games starters cover all 35 titles across refreshes '+(prefix||'root/'),async({page,baseURL})=>{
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
        if(seen.size<35)expect(seen.has(game),game+' repeated before all 35 titles appeared').toBe(false);
        seen.add(game);
      }
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    }
    expect(seen.size).toBe(35);
    await page.locator('[data-filter=all]').click();
    await expect(page.locator('#games > .catalog-tile')).toHaveCount(35);
  });
}

async function mockDailyGiftServer(context, {start = '2026-12-03T22:34:20Z', failFirst = false, loseReceipt = false} = {}) {
  const state = { now:start, claims:[], balance:40, ledger:null };
  let releaseFirst;
  const secondRequest = new Promise(resolve => { releaseFirst = resolve; });
  await context.route('https://**', route => route.abort());
  await context.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', route => route.fulfill({
    contentType:'text/javascript',
    body:`window.supabase = { createClient() {
      const current = { user:{id:'daily-gift-test-user'}, access_token:'fixture-only' };
      return {
        auth:{ getSession:async()=>({ data:{session:current} }), onAuthStateChange(){} },
        from(table) {
          const builder = {
            select(){ return builder; }, eq(){ return builder; },
            async maybeSingle(){
              if (table !== 'coin_wallets') return {data:null};
              const response = await fetch('https://fixture.invalid/daily-gift-wallet');
              return { data:await response.json() };
            }
          };
          return builder;
        },
        rpc(name, body) {
          if (name !== 'claim_coin_reward') return Promise.resolve({data:null});
          return {
            async abortSignal(signal) {
              const response = await fetch('https://fixture.invalid/daily-gift-claim', {
                method:'POST', body:JSON.stringify(body), signal
              });
              return await response.json();
            }
          };
        }
      };
    }};`
  }));
  await context.route('**/rest/v1/coin_ledger?**', route => route.fulfill({
    headers:{ date:new Date(state.now).toUTCString(), 'access-control-expose-headers':'Date' }, json:state.ledger ? [{ created_at:state.ledger }] : []
  }));
  await context.route('https://fixture.invalid/daily-gift-wallet', route => route.fulfill({
    json:{ balance:state.balance, lifetime_earned:state.balance }
  }));
  await context.route('https://fixture.invalid/daily-gift-claim', async route => {
    const claim = route.request().postDataJSON();
    state.claims.push(claim);
    const attempt = state.claims.length;
    if (loseReceipt && attempt === 1) await secondRequest;
    else if (loseReceipt) releaseFirst();
    if (!loseReceipt) await new Promise(resolve => setTimeout(resolve, 650));
    if (failFirst && attempt === 1) {
      await route.fulfill({ json:{error:{message:'Temporary test failure'}} });
      return;
    }
    const day = state.now.slice(0, 10);
    const duplicate = state.ledger?.slice(0, 10) === day;
    if (!duplicate) {
      state.balance += 10;
      state.ledger = state.now;
    }
    if (loseReceipt && attempt === 1) {
      await route.abort();
      return;
    }
    await route.fulfill({
      json:{data:{ok:true, duplicate, amount:10, wallet:{balance:state.balance, lifetime_earned:state.balance}, server_day:day}}
    });
  });
  await context.addInitScript(() => {
    localStorage.setItem('earnlyLocalProgressOwner','daily-gift-test-user');
    localStorage.setItem('arcadeSound','off');
  });
  return state;
}

test('Home Daily Gift updates the signed-in wallet only after the receipt and uses the server reset', async ({page, context}) => {
  const server = await mockDailyGiftServer(context);
  await page.clock.setFixedTime(new Date('2030-01-01T10:00:00Z'));
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.goto('/www/index.html');
  const button = page.getByRole('button', {name:'Claim',exact:true});
  await expect(page.locator('#bonusText')).toHaveText('+10 Arcade Coins');
  await expect(page.locator('#points')).toHaveText('40');
  if (await page.evaluate(() => navigator.maxTouchPoints > 0)) await button.tap();
  else await button.click();
  await expect(page.locator('#dailyBonusButton')).toBeDisabled();
  await page.locator('#dailyBonusButton').evaluate(element => { element.click(); element.click(); });
  await expect(page.locator('#points')).toHaveText('40');
  await expect(page.locator('#dailyGiftMessage')).toBeEmpty();
  await expect(page.locator('#points')).toHaveText('50');
  await expect(page.locator('#dailyGiftMessage')).toHaveText('+10 Arcade Coins added');
  await page.waitForTimeout(2300);
  await expect(page.locator('#dailyGiftMessage')).toHaveText('+10 Arcade Coins added');
  await expect(page.locator('#dailyGift')).toHaveAttribute('data-state', 'claimed');
  await expect(page.locator('.daily-gift-coin')).toHaveCount(0);
  await expect(page.locator('#bonusText')).toHaveText(/Next gift in 01:25:/);
  expect(server.claims).toEqual([{p_event_id:'home-daily-gift:2026-12-03', p_kind:'daily_bonus', p_source:'Daily bonus'}]);
  await page.reload();
  await expect(page.locator('#dailyGift')).toHaveAttribute('data-state', 'claimed');
  await expect(page.locator('#dailyGiftMessage')).toBeEmpty();

  const rewards = page.locator('#dailyGift').getByRole('link', {name:'Rewards'});
  await rewards.click();
  await expect(page).toHaveURL(/\/www\/rewards\.html#earn-coins$/);
  await expect(page.getByRole('link', {name:/Daily Gift/})).toBeVisible();
  await page.getByRole('link', {name:/Streak Rewards and milestones/}).click();
  await expect(page.locator('#streakDetails')).toHaveAttribute('open', '');
  await expect(page.locator('#earn-coins')).toBeVisible();
});

test('Home Daily Gift recovers after an unsuccessful request and never reports a failed claim as a reward', async ({page, context}) => {
  const server = await mockDailyGiftServer(context, {failFirst:true});
  await page.goto('/index.html');
  const claim = page.locator('#dailyBonusButton');
  await claim.click();
  await expect(page.locator('#dailyGiftMessage')).toContainText('Couldn’t confirm');
  await expect(page.locator('#points')).toHaveText('40');
  await claim.click();
  await expect(claim).toHaveText('Claim');
  await claim.click();
  await expect(page.locator('#dailyGift')).toHaveClass(/is-opening/);
  await expect(page.locator('.daily-gift-coin')).toHaveCount(5);
  await expect(page.locator('#points')).toHaveText('50');
  await expect(page.locator('#dailyGift')).toHaveAttribute('data-state','claimed');
  await expect(page.locator('.daily-gift-coin')).toHaveCount(0);
  expect(server.claims.map(entry => entry.p_event_id)).toEqual(Array(2).fill('home-daily-gift:2026-12-03'));
});

test('Home Daily Gift uses a single server claim key across browser tabs and reconciles a lost receipt', async ({page, context}) => {
  const server = await mockDailyGiftServer(context, {loseReceipt:true});
  const second = await context.newPage();
  await Promise.all([page.goto('/index.html'), second.goto('/index.html')]);
  const button = page.locator('#dailyBonusButton');
  await button.click();
  await expect.poll(() => server.claims.length, {intervals:[20, 50, 100]}).toBe(1);
  const secondButton = second.locator('#dailyBonusButton');
  await expect(secondButton).toBeEnabled();
  await secondButton.evaluate(element => element.click());
  await expect(page.locator('#dailyGiftMessage')).toContainText('Couldn’t confirm');
  await expect(second.locator('#dailyGift')).toHaveAttribute('data-state','claimed');
  await expect(second.locator('#points')).toHaveText('50');
  await expect(second.locator('#dailyGiftMessage')).toHaveText('+10 Arcade Coins added');
  await second.waitForTimeout(2300);
  await expect(second.locator('#dailyGiftMessage')).toHaveText('+10 Arcade Coins added');
  expect(server.claims.map(entry => entry.p_event_id)).toEqual(Array(2).fill('home-daily-gift:2026-12-03'));
  expect(server.balance).toBe(50);
  await page.reload();
  await expect(page.locator('#dailyGift')).toHaveAttribute('data-state','claimed');
  await expect(page.locator('#dailyGiftMessage')).not.toContainText('Coins added');
  await expect(page.locator('#points')).toHaveText('50');
});

test('Home Daily Gift checks the server again at reset and returns without reloading', async ({page, context}) => {
  const server = await mockDailyGiftServer(context, {start:'2026-12-03T23:59:59Z'});
  server.ledger = '2026-12-03T08:00:00Z';
  await page.goto('/index.html');
  await expect(page.locator('#dailyGift')).toHaveAttribute('data-state','claimed');
  server.now = '2026-12-04T00:00:01Z';
  await expect(page.locator('#dailyBonusButton')).toBeEnabled();
  await expect(page.locator('#bonusText')).toHaveText('+10 Arcade Coins');
  expect(server.claims).toHaveLength(0);
});


// The Apps destination replaces only the old Missions bottom slot. Both
// rewards views preserve their URLs, claims, and local state.
for (const prefix of ['', 'www/']) {
  test('Apps navigation and Rewards sections '+(prefix||'root/'), async ({page}) => {
    await page.route('https://**', r=>r.abort());
    await page.route('**/cloud.js', r=>r.fulfill({contentType:'text/javascript',body:'window.EarnlyCloud={ready:true,session:async()=>null};'}));
    await page.addInitScript(()=>{localStorage.setItem('arcadeOnboardingSeen','1');localStorage.setItem('arcadeSound','off');});
    await page.setViewportSize({width:390,height:844});
    await page.goto('/'+prefix+'apps.html');
    const bottom=page.locator('#arcadeBottomNav');
    const desktop=page.locator('#arcadeDesktopNav');
    const expected=['Home','Games','World','Apps','Rewards','Profile'];
    await expect(bottom.locator('.bottom-nav-label')).toHaveText(expected);
    await expect(desktop.locator('a')).toHaveCount(6);
    await expect(bottom.locator('[aria-current=page]')).toHaveText('Apps');
    await expect(desktop.locator('[aria-current=page]')).toHaveAttribute('href','apps.html');
    await expect(bottom.locator('a[href="apps.html"] use')).toHaveAttribute('href','nav-icons.svg#apps');
    const available=page.getByRole('region',{name:'Available now'});
    await expect(available.getByRole('heading',{name:'Poop Clock'})).toBeVisible();
    await expect(available.getByRole('heading',{name:'Fieldline'})).toBeVisible();
    const appLinks=[
      ['Open Poop Clock on the web','https://poop-clock.differentreality.chatgpt.site/'],
      ['Poop Clock on the App Store','https://apps.apple.com/us/app/poop-clock/id6833960069'],
      ['Open Fieldline on the web','https://fieldline-path-drawer.differentreality.chatgpt.site/']
    ];
    for (const [name,href] of appLinks) {
      const link=available.getByRole('link',{name,exact:true});
      await expect(link).toHaveAttribute('href',href);
      await expect(link).toHaveAttribute('rel','external noreferrer');
      expect((await link.boundingBox()).height).toBeGreaterThanOrEqual(44);
    }
    await expect.poll(()=>available.locator('.apps-poop-clock-art img').evaluate(img=>img.complete && img.naturalWidth>0)).toBe(true);
    const comingSoon=page.getByRole('region',{name:'Coming soon'});
    const studio=comingSoon.locator('.apps-card').filter({has:page.getByRole('heading',{name:'Earnly Studio',exact:true})});
    await expect(studio.getByRole('heading',{name:'Earnly Studio'})).toBeVisible();
    await expect(studio.locator('.apps-status')).toHaveText('In development');
    const realms=comingSoon.locator('.apps-realms');
    await expect(realms).toHaveCount(1);
    await expect(realms.getByRole('heading',{name:'Earnly Realms'})).toBeVisible();
    await expect(realms.locator('.apps-status')).toBeVisible();
    await expect(realms.locator('.apps-status')).toHaveText('In development');
    await expect(realms.getByRole('link')).toHaveCount(0);
    await expect(page.locator('#meetMira,script[src*="realms-preview"],a[href*="mira.html"]')).toHaveCount(0);
    await expect(available.locator('.apps-realms')).toHaveCount(0);
    await expect(available.getByRole('link',{name:'Open Earnly Sleep preview'})).toHaveAttribute('href','earnly-sleep.html');
    await expect(page.locator('a[href*="studio"], a[href*="realms"]')).toHaveCount(0);
    for (const width of [320,390,440]) {
      await page.setViewportSize({width,height:844});
      expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
      for(const [name] of appLinks) {
        const box=await available.getByRole('link',{name,exact:true}).boundingBox();
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x+box.width).toBeLessThanOrEqual(width+1);
        expect(box.height).toBeGreaterThanOrEqual(44);
      }
      const rows=await bottom.locator('a').evaluateAll(nodes=>nodes.map(n=>Math.round(n.getBoundingClientRect().top)));
      expect(new Set(rows).size).toBe(1);
    }
    await bottom.getByRole('link',{name:'Rewards'}).click();
    await expect(page).toHaveURL(new RegExp('/'+prefix+'rewards.html$'));
    const switcher=page.getByRole('navigation',{name:'Rewards sections'});
    await expect(switcher.locator('[aria-current=page]')).toHaveText('Rewards');
    await switcher.getByRole('link',{name:'Missions'}).click();
    await expect(page).toHaveURL(new RegExp('/'+prefix+'stats.html$'));
    await expect(bottom.locator('[aria-current=page]')).toHaveText('Rewards');
    await expect(desktop.locator('[aria-current=page]')).toHaveAttribute('href','rewards.html');
    await expect(switcher.locator('[aria-current=page]')).toHaveText('Missions');
    await expect(page.locator('#dailyMissionsSection')).toBeVisible();
    await switcher.getByRole('link',{name:'Rewards'}).click();
    await expect(page).toHaveURL(new RegExp('/'+prefix+'rewards.html$'));
    await expect(page.locator('#balance')).toBeVisible();
    await bottom.getByRole('link',{name:'Apps'}).click();
    await expect(page).toHaveURL(new RegExp('/'+prefix+'apps.html$'));
  });
}


// Exercise the published web-app anchors against isolated destination responses,
// never invoking another application's data APIs or relying on third-party uptime.
// The App Store anchor is validated above by exact accessible name and href;
// iPhone WebKit hands that URL to the native App Store instead of page navigation.
for (const prefix of ['', 'www/']) {
  test('Apps launches published web destinations '+(prefix||'root/'), async ({page}) => {
    await page.route('https://**', r=>r.abort());
    await page.route('**/cloud.js', r=>r.fulfill({contentType:'text/javascript',body:'window.EarnlyCloud={ready:true,session:async()=>null};'}));
    await page.addInitScript(()=>localStorage.setItem('arcadeOnboardingSeen','1'));
    const targets=[
      ['Open Poop Clock on the web','https://poop-clock.differentreality.chatgpt.site/'],
      ['Open Fieldline on the web','https://fieldline-path-drawer.differentreality.chatgpt.site/']
    ];
    for (const [name,url] of targets) {
      await page.route(url,r=>r.fulfill({contentType:'text/html',body:'<h1>External app reached</h1>'}));
      await page.goto('/'+prefix+'apps.html');
      await page.getByRole('link',{name,exact:true}).click();
      await expect(page).toHaveURL(url);
      await expect(page.getByRole('heading',{name:'External app reached'})).toBeVisible();
    }
  });
}

// Run the browser preview checks in the standard mobile and desktop smoke matrix.
require('./earnly-sleep-web.cases.js');

test('Mira floor scan uses nearby texture through occlusion and returns to the original spot',async()=>{
  const source=require('fs').readFileSync(require('path').join(__dirname,'../mira.js'),'utf8');
  const body=source.slice(source.indexOf('function createMiraPin'),source.indexOf('let pin=null'));
  const create=Function('bound',body+';return createFloorLock')((x,a,b)=>Math.max(a,Math.min(x,b)));
  const w=102,h=220;
  let seed=23;
  const texture=Uint8Array.from({length:w*h},()=>255*(seed=seed*16807%2147483647)/2147483647);
  const view=(dx,dy,cover=false)=>Uint8Array.from(texture,(_,i)=>{
    const x=i%w-dx,y=Math.floor(i/w)-dy;
    if(x<0||x>=w||y<0||y>=h||(cover&&Math.abs(x-50)<11&&Math.abs(y-145)<11))return 0;
    return texture[y*w+x];
  });
  const flat=new Uint8Array(w*h);
  expect(create(flat,w,h,50,145)).toBeNull();
  const lock=create(texture,w,h,50,145);
  for(const [dx,dy] of [[0,0],[8,-3],[14,-2]]){
    const spot=lock(view(dx,dy,true));
    expect(spot.x).toBeCloseTo(50+dx,0);
    expect(spot.y).toBeCloseTo(145+dy,0);
  }
  expect(lock(flat)).toBeNull();
  expect(lock(view(-12,6)).x).toBeCloseTo(38,0);
  expect(lock(texture).y).toBeCloseTo(145,0);
});

// Exercises the pin tracker alone on a generated pattern, with no camera or page.
test('Mira camera pin holds its size and follows movement between pixels',async ()=>{
  const source=require('fs').readFileSync(require('path').join(__dirname,'../mira.js'),'utf8');
  const body=source.slice(source.indexOf('function createMiraPin'),source.indexOf('let pin=null'));
  const createPin=Function('bound',body+';return createMiraPin')((x,a,b)=>Math.max(a,Math.min(x,b)));
  let seed=1;
  const random=()=>(seed=seed*16807%2147483647)/2147483647;
  const cells=Array.from({length:64*64},()=>40+170*random());
  const texture=(x,y)=>{
    x=x/9+20;y=y/9+20;
    const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
    const at=(u,v)=>cells[v*64+u];
    return (at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b;
  };
  const view=(dx,zoom=1,noise=14)=>Uint8Array.from({length:102*220},(_,k)=>Math.max(0,Math.min(255,
    texture((k%102-50-dx)/zoom+50,(Math.floor(k/102)-150)/zoom+150)+(random()-.5)*noise)));
  const track=createPin(view(0),102,220,50,150);
  // A still view that sits between two sizes must not make her pulse.
  const sizes=new Set();
  for(let k=0;k<40;k++)sizes.add(track(view(0,1.05)).scale);
  expect(sizes.size).toBe(1);
  // A real change of distance must still resize her.
  expect(track(view(0,1.2)).scale).toBe(1.2);
  expect(track(view(0,1)).scale).toBe(1);
  // Slow movement is followed between whole sensor pixels.
  for(let k=1;k<=12;k++)expect(Math.abs(track(view(k*.25,1,0)).x-50-k*.25)).toBeLessThan(.2);
});

test('Mira stays on her spot as you step closer or back',async ()=>{
  const source=require('fs').readFileSync(require('path').join(__dirname,'../mira.js'),'utf8');
  const body=source.slice(source.indexOf('function createMiraPin'),source.indexOf('let pin=null'));
  const create=Function('bound',body+';return createFloorLock')((x,a,b)=>Math.max(a,Math.min(x,b)));
  const w=102,h=220;
  let seed=1;
  const random=()=>(seed=seed*16807%2147483647)/2147483647;
  const cells=Array.from({length:128*128},()=>30+200*random());
  const texture=(x,y)=>{
    x=x/6+40;y=y/6+40;
    const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
    const at=(u,v)=>cells[v*128+u];
    return (at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b;
  };
  // The floor seen from nearer (above 1) or farther away, around the pinned spot.
  const view=zoom=>Uint8Array.from({length:w*h},(_,k)=>texture((k%w-50)/zoom+50,(Math.floor(k/w)-150)/zoom+150));
  const elsewhere=Uint8Array.from({length:w*h},(_,k)=>texture(k%w+300,Math.floor(k/w)+200));
  for(const end of [1.6,.6]){
    const lock=create(view(1),w,h,50,150);
    for(let k=1;k<=30;k++){
      const spot=lock(view(1+(end-1)*k/30));
      expect(spot,'held at step '+k+' toward '+end).not.toBeNull();
      expect(Math.hypot(spot.x-50,spot.y-150)).toBeLessThan(1.5);
    }
    // Look away, then come back to where she was pinned from.
    for(let k=0;k<6;k++)expect(lock(elsewhere)).toBeNull();
    let found=null;
    for(let k=0;k<6&&!found;k++)found=lock(view(1));
    expect(found,'found again after '+end).not.toBeNull();
    expect(found.scale).toBeCloseTo(1,1);
  }
});

test('Mira stays on her spot when the phone tips sideways',async ()=>{
  const source=require('fs').readFileSync(require('path').join(__dirname,'../mira.js'),'utf8');
  const body=source.slice(source.indexOf('function createMiraPin'),source.indexOf('let pin=null'));
  const create=Function('bound',body+';return createFloorLock')((x,a,b)=>Math.max(a,Math.min(x,b)));
  const w=102,h=220;
  let seed=1;
  const random=()=>(seed=seed*16807%2147483647)/2147483647;
  const cells=Array.from({length:128*128},()=>30+200*random());
  const texture=(x,y)=>{
    x=x/6+40;y=y/6+40;
    const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
    const at=(u,v)=>cells[(v&127)*128+(u&127)];
    return (at(i,j)*(1-a)+at(i+1,j)*a)*(1-b)+(at(i,j+1)*(1-a)+at(i+1,j+1)*a)*b;
  };
  // The camera picture turned clockwise about its middle.
  const view=roll=>Uint8Array.from({length:w*h},(_,k)=>{
    const x=k%w-51,y=Math.floor(k/w)-110,c=Math.cos(roll),s=Math.sin(roll);
    return texture(c*x+s*y+51,c*y-s*x+110);
  });
  const elsewhere=Uint8Array.from({length:w*h},(_,k)=>texture(k%w+300,Math.floor(k/w)+200));
  for(const side of [1,-1]){
    const lock=create(view(0),w,h,50,150);
    let spot;
    for(let k=1;k<=25;k++){
      const roll=side*k*Math.PI/180,c=Math.cos(roll),s=Math.sin(roll);
      spot=lock(view(roll));
      expect(spot,'held at '+side*k+' degrees').not.toBeNull();
      expect(Math.hypot(spot.x-(51-c-40*s),spot.y-(110-s+40*c))).toBeLessThan(1.5);
      expect(Math.abs(spot.roll-roll)).toBeLessThan(.05);
    }
    // Look away while tilted, then come back holding the phone upright.
    for(let k=0;k<6;k++)expect(lock(elsewhere)).toBeNull();
    let found=null;
    for(let k=0;k<6&&!found;k++)found=lock(view(0));
    expect(found,'found again after tilting '+side).not.toBeNull();
    expect(found.roll).toBeCloseTo(0,1);
  }
});

// Stands in for the 3D model to record what the page asks it to draw.
test('Mira steps with the ground she covers, not with the clock',async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.route('**/mira-model.js*',route=>route.fulfill({contentType:'text/javascript',body:
    `window.steps=[];function createMira(canvas){return (time,sit,walk,yaw,speaking,stride)=>{
      steps.push({walk,stride,x:parseFloat(canvas.style.left),y:parseFloat(canvas.style.top),h:canvas.offsetHeight});};}`}));
  await page.goto('/mira.html');
  await page.locator('#walk').click();
  await expect.poll(()=>page.evaluate(()=>steps.some(s=>s.walk===1)&&steps.at(-1).walk===0),{timeout:15000}).toBe(true);
  const {ground,cycle}=await page.evaluate(()=>{
    const {clientWidth:w,clientHeight:h}=document.getElementById('stage');
    let ground=0,cycle=0;
    for(let k=1;k<steps.length;k++){
      const a=steps[k-1],b=steps[k];
      if(a.walk!==1||b.walk!==1)continue;
      ground+=Math.hypot((b.x-a.x)*w,(b.y-a.y)*h)/100/(b.h/1900);
      cycle+=b.stride-a.stride;
    }
    return {ground,cycle};
  });
  expect(ground).toBeGreaterThan(200);
  // A planted foot sweeps 3312*sin(.28) rig units in each full leg cycle.
  expect(ground/cycle*2*Math.PI/(3312*Math.sin(.28))).toBeCloseTo(1,1);
});

// Records the eyelid and mouth values the 3D model sends to its shader.
test('Mira blinks unevenly and closes her mouth between syllables', async ({ page }) => {
  await page.goto('/mira.html');
  const result = await page.evaluate(() => {
    const seen = [];
    // A fixed sequence, so the blink intervals repeat and one is a double.
    const random = Math.random, draws = [.5, .2, .05, .9, .7];
    let drawn = 0;
    Math.random = () => draws[drawn++ % draws.length];
    // A stand-in context, so this also runs on machines without WebGL.
    const gl = new Proxy({ uniform2f: (where, a, b) => seen.push([a, b]) },
      { get: (own, key) => own[key] || (() => ({})) });
    const render = createMira({ getContext: () => gl }, null);
    // Each frame sends the screen scale, then the face values.
    const face = (time, speaking) => { seen.length = 0; render(time, 0, 0, 0, speaking, 0); return seen[1]; };
    const starts = [], mouth = [];
    let shut = false, fullest = 0;
    try {
      for (let k = 1; k <= 1800; k++) { // One minute at 30 frames a second.
        const time = 100 + k / 30, [lid] = face(time, false);
        if (lid > 0 && !shut) starts.push(time);
        shut = lid > 0;
        fullest = Math.max(fullest, lid);
      }
    } finally { Math.random = random; }
    for (let k = 1; k <= 150; k++) mouth.push(face(200 + k / 30, true)[1]);
    for (let k = 1; k <= 10; k++) face(205 + k / 30, false);
    const rest = face(206, false)[1];
    face(206.1, true);
    const stopped = face(0, false);
    // Stop also runs when Safari hides the page. A fresh reply can play
    // with the body clock still at zero until the next movement command.
    const replay = [face(0, 0), face(0, .75), face(0, false)];
    // A loudness value from the clip sets how far the mouth opens.
    let loudness;
    for (let k = 1; k <= 10; k++) loudness = face(300 + k / 30, .4)[1];
    return { gaps: starts.slice(1).map((t, i) => t - starts[i]), fullest, mouth, rest, stopped, loudness, replay };
  });
  expect(result.gaps.length).toBeGreaterThan(5);
  expect(Math.max(...result.gaps) - Math.min(...result.gaps)).toBeGreaterThan(0.5);
  // The second blink of a pair starts right after the first.
  expect(Math.min(...result.gaps)).toBeLessThan(0.6);
  expect(result.fullest).toBe(1);
  expect(Math.min(...result.mouth)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...result.mouth)).toBeLessThanOrEqual(1);
  expect(Math.max(...result.mouth)).toBeGreaterThan(0.6);
  expect(result.mouth.slice(10).filter(v => v < 0.2).length).toBeGreaterThan(5);
  expect(result.rest).toBeLessThan(0.01);
  expect(result.stopped).toEqual([0, 0]);
  expect(result.replay).toEqual([[0, 0], [0, .75], [0, 0]]);
  expect(result.loudness).toBeCloseTo(.4, 2);
});

// Draws the real face, so this needs working WebGL.
for (const prefix of ['', 'www/']) {
  test('Mira opens her mouth instead of stretching her lips ' + (prefix || 'root/'), async ({ page }) => {
    await page.goto('/' + prefix + 'mira.html');
    const drawn = await page.evaluate(async () => {
      const portrait = document.querySelector('#portrait');
      await portrait.decode();
      const canvas = document.createElement('canvas');
      // A detached canvas is not sized to the screen. Use the rig's full size.
      canvas.width = 738;
      canvas.height = 1140;
      // Skip only where WebGL cannot compile even a trivial shader: CI WebKit
      // hands out a context that fails that. Mira's own errors fail the test.
      // createMira gets this same context back.
      const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });
      const probe = gl && gl.createShader(gl.VERTEX_SHADER);
      if (!probe) return null;
      gl.shaderSource(probe, 'void main(){gl_Position=vec4(0.);}');
      gl.compileShader(probe);
      if (!gl.getShaderParameter(probe, gl.COMPILE_STATUS)) return null;
      const render = createMira(canvas, portrait);
      const flat = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
      // Time zero holds her still, so only the mouth differs between frames.
      const shot = level => {
        render(0, 0, 0, 0, level, 0);
        flat.canvas.width = canvas.width;
        flat.canvas.height = canvas.height;
        flat.drawImage(canvas, 0, 0);
        return flat.getImageData(0, 0, canvas.width, canvas.height).data;
      };
      const shut = shot(0), open = shot(1);
      const dark = (data, i) => data[i + 3] > 250 && data[i] < 30 && data[i + 1] < 45;
      let inside = 0, left = canvas.width, right = 0;
      for (let i = 0; i < open.length; i += 4) {
        if (dark(open, i) && !dark(shut, i)) inside++;
        if (Math.abs(open[i + 1] - shut[i + 1]) > 8) {
          const x = i / 4 % canvas.width;
          left = Math.min(left, x);
          right = Math.max(right, x);
        }
      }
      return { inside, spread: right - left };
    });
    test.skip(!drawn, 'No working WebGL on this machine');
    // A shadowed opening appears, and nothing outside her mouth and chin moves.
    expect(drawn.inside).toBeGreaterThan(30);
    expect(drawn.spread).toBeLessThan(60);
  });
}

// Records the smile the 3D model sends to its shader.
for (const prefix of ['', 'www/']) {
  test('Mira smiles as she speaks and relaxes afterwards ' + (prefix || 'root/'), async ({ page }) => {
    await page.goto('/' + prefix + 'mira.html');
    const smiles = await page.evaluate(() => {
      let smile;
      const gl = new Proxy({ uniform1f: (where, value) => { smile = value; } },
        { get: (own, key) => own[key] || (() => ({})) });
      const render = createMira({ getContext: () => gl }, null);
      const run = (from, to, speaking) => {
        for (let time = from; time < to; time += 1 / 30) render(time, 0, 0, 0, speaking, 0);
        return smile;
      };
      const frozen = value => { render(0, 0, 0, 0, value, 0); return smile; };
      return {
        rest: run(100, 101, false),
        greeting: run(101, 102, .8),
        // A pause inside the clip is still speech.
        talking: run(102, 104, 0),
        after: run(104, 104.5, false),
        relaxed: run(104.5, 107, false),
        stopped: [frozen(false), frozen(.5), frozen(false)]
      };
    });
    expect(smiles.rest).toBe(0);
    expect(smiles.greeting).toBeGreaterThan(.9);
    expect(smiles.talking).toBeCloseTo(.45, 2);
    expect(smiles.after).toBeGreaterThan(.3);
    expect(smiles.relaxed).toBeLessThan(.01);
    expect(smiles.stopped).toEqual([0, .6, 0]);
  });
}

for (const prefix of ['', 'www/']) {
  for (const ratio of [1, 3]) {
    test(`Mira draws the pixels a ${ratio}x screen shows ` + (prefix || 'root/'), async ({ browser }) => {
      const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: ratio });
      const page = await context.newPage();
      // CI WebKit has no working WebGL. Only there, a stand-in context lets the
      // real canvas be sized; that checks the sizing, not WebGL drawing.
      await page.addInitScript(() => {
        const real = HTMLCanvasElement.prototype.getContext;
        const works = gl => {
          if (!gl) return false;
          const shader = gl.createShader(gl.VERTEX_SHADER);
          if (!shader) return false;
          gl.shaderSource(shader, 'void main(){gl_Position=vec4(0.);}');
          gl.compileShader(shader);
          return !!gl.getShaderParameter(shader, gl.COMPILE_STATUS);
        };
        HTMLCanvasElement.prototype.getContext = function (type, ...rest) {
          const context = real.call(this, type, ...rest);
          if (type !== 'webgl' || works(context)) return context;
          window.standInWebGL = context ? 'unusable context' : 'no context';
          return new Proxy({}, { get: () => () => ({}) });
        };
      });
      await page.goto('http://127.0.0.1:4173/' + prefix + 'mira.html');
      // If she fell back to 2D, say why the 3D model could not start.
      const why = await page.evaluate(() => {
        if (document.querySelector('#stage').dataset.view === '3d') return '';
        try {
          createMira(document.createElement('canvas'), document.querySelector('#portrait'));
          return 'model builds on a new canvas';
        } catch (error) { return `${window.standInWebGL || 'real WebGL'}: ${error.message}`; }
      });
      await expect(page.locator('#stage'), why).toHaveAttribute('data-view', '3d');
      const size = () => page.locator('#stage canvas').evaluate(c =>
        ({ width: c.width, height: c.height, shown: c.clientHeight * devicePixelRatio }));
      await expect.poll(async () => (await size()).height).toBe(Math.min(1140, Math.ceil((await size()).shown / 64) * 64));
      // Desktop Chromium must be drawing with real WebGL.
      if (browser.browserType().name() === 'chromium')
        expect(await page.evaluate(() => !!window.standInWebGL)).toBe(false);
      const { width, height } = await size();
      expect(width).toBe(Math.round(height * 738 / 1140));
      if (ratio === 3) expect(height).toBe(1140);
      else expect(height).toBeLessThan(700);
      await context.close();
    });
  }
}

for (const prefix of ['', 'www/']) {
  test('Mira grows back to full size after the 3D context is restored ' + (prefix || 'root/'), async ({ page }) => {
    await page.goto('/' + prefix + 'mira.html');
    const sizes = await page.evaluate(() => {
      const gl = new Proxy({}, { get: () => () => ({}) });
      const canvas = { width: 738, height: 1140, clientHeight: 574 / devicePixelRatio, getContext: () => gl };
      const draw = render => { render(1, 0, 0, 0, false, 0); return [canvas.width, canvas.height]; };
      const small = draw(createMira(canvas, null));
      // A restored context builds the renderer again on the same canvas.
      const render = createMira(canvas, null);
      canvas.clientHeight = 2000;
      return { small, restored: draw(render) };
    });
    expect(sizes.small).toEqual([373, 576]);
    expect(sizes.restored).toEqual([738, 1140]);
  });
}

// Reads the head joint the 3D model sends to its shader.
for (const prefix of ['', 'www/']) {
  test('Mira moves her head as she speaks ' + (prefix || 'root/'), async ({ page }) => {
    await page.goto('/' + prefix + 'mira.html');
    const poses = await page.evaluate(() => {
      let joints = [];
      const gl = new Proxy({ uniformMatrix4fv: (where, transpose, matrix) => joints.push([...matrix]) },
        { get: (own, key) => own[key] || (() => ({})) });
      // Two rigs see the same clock; only one of them hears speech.
      const rigs = [0, 1].map(() => createMira({ getContext: () => gl }, null));
      // The head is the third joint drawn, after the hips and torso.
      const head = (rig, time, speaking) => { joints = []; rigs[rig](time, 0, 0, 0, speaking, 0); return joints[3]; };
      const apart = (time, speaking) => {
        const quiet = head(0, time, false), spoken = head(1, time, speaking);
        return Math.max(...quiet.map((value, i) => i < 12 ? Math.abs(value - spoken[i]) : 0));
      };
      let talking = 0, last = 0;
      for (let time = 100; time < 103; time += 1 / 30) talking = Math.max(talking, apart(time, .8));
      for (let time = 103; time < 106; time += 1 / 30) last = apart(time, false);
      return { talking, settled: last, stopped: apart(0, .8) };
    });
    expect(poses.talking).toBeGreaterThan(.04);
    expect(poses.talking).toBeLessThan(.15);
    expect(poses.settled).toBeLessThan(.001);
    expect(poses.stopped).toBe(0);
  });
}

// Reads where the 3D model puts each wrist.
for (const prefix of ['', 'www/']) {
  test('Mira lifts a hand as she speaks, changing hands each line ' + (prefix || 'root/'), async ({ page }) => {
    await page.goto('/' + prefix + 'mira.html');
    const hands = await page.evaluate(() => {
      let joints = [];
      const gl = new Proxy({ uniformMatrix4fv: (where, transpose, matrix) => joints.push([...matrix]) },
        { get: (own, key) => own[key] || (() => ({})) });
      const rigs = [0, 1].map(() => createMira({ getContext: () => gl }, null));
      // How much higher each wrist is than on a rig that hears nothing.
      const rise = (time, speaking, sit = 0, walk = 0) => {
        const [quiet, spoken] = [false, speaking].map((value, rig) => {
          joints = []; rigs[rig](time, sit, walk, 0, value, 0);
          return [joints[9][13], joints[17][13]];
        });
        return spoken.map((height, i) => height - quiet[i]);
      };
      const run = (from, to, ...pose) => {
        let last;
        for (let time = from; time < to; time += 1 / 30) last = rise(time, ...pose);
        return last;
      };
      return {
        first: run(100, 102, .8), settled: run(102, 106, false),
        second: run(106, 108, .8),
        walking: run(108, 110, .8, 0, 1), sitting: run(110, 112, .8, 1),
        stopped: rise(0, .8)
      };
    });
    const [left, right] = hands.first;
    expect(left).toBeGreaterThan(80);
    expect(right).toBeGreaterThan(10);
    expect(right).toBeLessThan(left / 2);
    for (const height of hands.settled) expect(Math.abs(height)).toBeLessThan(1);
    expect(hands.second[1]).toBeGreaterThan(80);
    expect(hands.second[0]).toBeLessThan(hands.second[1] / 2);
    expect(hands.walking).toEqual([0, 0]);
    // Smaller over her lap.
    expect(Math.max(...hands.sitting)).toBeGreaterThan(10);
    expect(Math.max(...hands.sitting)).toBeLessThan(left);
    expect(hands.stopped).toEqual([0, 0]);
  });
}

// Reads how far the 3D model slides each iris, and how far it turns her head.
for (const prefix of ['', 'www/']) {
  test('Mira keeps looking at you as her head turns ' + (prefix || 'root/'), async ({ page }) => {
    await page.goto('/' + prefix + 'mira.html');
    const eyes = await page.evaluate(() => {
      let pairs = [], joints = [];
      const gl = new Proxy({
        uniform2f: (where, a, b) => pairs.push([a, b]),
        uniformMatrix4fv: (where, transpose, matrix) => joints.push([...matrix])
      }, { get: (own, key) => own[key] || (() => ({})) });
      const render = createMira({ getContext: () => gl }, null);
      const frame = (time, yaw, walk = 0) => {
        pairs = []; joints = [];
        render(time, 0, walk, yaw, false, 0);
        // Screen scale, face, then gaze; the head is the third joint drawn.
        return { gaze: pairs[2], head: joints[3][8] };
      };
      // Before the first glance the eyes only answer the head.
      const at = yaw => { let last; for (let k = 0; k < 30; k++) last = frame(1 + k / 60, yaw); return last; };
      const still = at(.6), other = at(-.6);
      let widest = 0;
      for (let time = 100; time < 160; time += 1 / 30) widest = Math.max(widest, Math.abs(frame(time, 0).gaze[0]));
      // Walking suppresses both head compensation and incidental glances.
      let walking = 0, resumed = 0;
      for (let time = 161; time < 181; time += 1 / 30) walking = Math.max(walking, ...frame(time, .6, 1).gaze.map(Math.abs));
      for (let time = 182; time < 192; time += 1 / 30) resumed = Math.max(resumed, Math.abs(frame(time, -.6).gaze[0]));
      return { still, other, widest, walking, resumed, stopped: frame(0, .6).gaze };
    });
    // The irises slide against the turn of the head.
    for (const { gaze, head } of [eyes.still, eyes.other]) expect(gaze[0] * head).toBeLessThan(0);
    expect(eyes.widest).toBeGreaterThan(.003);
    expect(eyes.widest).toBeLessThanOrEqual(.008);
    expect(eyes.walking).toBe(0);
    expect(eyes.resumed).toBeGreaterThan(.003);
    expect(eyes.stopped).toEqual([0, 0]);
  });
}

test('Mira opens her mouth with the sound of the clip and shuts it in pauses',async ({page})=>{
  await page.addInitScript(()=>{
    window.audio={time:5};
    // Half a second of speech, half a second of silence, then quieter speech.
    const rate=6000, samples=Float32Array.from({length:rate*1.5},(_,i)=>
      i<rate/2?.5*Math.sin(i):i<rate?0:.25*Math.sin(i));
    Object.defineProperty(window,'AudioContext',{configurable:true,value:class {
      state='running';
      get currentTime(){return window.audio.time;}
      decodeAudioData(){return Promise.resolve({sampleRate:rate,getChannelData:()=>samples});}
      createBufferSource(){return {connect(){},disconnect(){},start(){window.audio.started=true},stop(){}};}
    }});
  });
  await page.route('**/mira-model.js*',route=>route.fulfill({contentType:'text/javascript',body:
    `function createMira(canvas){return (time,sit,walk,yaw,speaking)=>{window.mouth=speaking;};}`}));
  await page.goto('/mira.html');
  await page.locator('#bubble').click();
  await page.waitForFunction(()=>window.audio.started);
  const at=async seconds=>{
    await page.evaluate(seconds=>{window.audio.time=5+seconds;window.mouth=null;},seconds);
    await page.waitForFunction(()=>window.mouth!==null);
    return page.evaluate(()=>window.mouth);
  };
  expect(await at(.25)).toBeGreaterThan(.9);
  expect(await at(.75)).toBe(0);
  const quieter=await at(1.25);
  expect(quieter).toBeGreaterThan(.2);
  expect(quieter).toBeLessThan(.7);
  expect(await at(3)).toBe(0);
});

// Stand-ins for audio and the camera. The feed is a pattern that shifts by dx.
function fakeMiraCamera(){
  window.fixture={plays:0,reads:0,dx:0,flat:false,ended:false};
  const state=window.fixture;
  Object.defineProperty(window,'AudioContext',{configurable:true,value:class {
    state='running';
    decodeAudioData(buf){state.bytes=buf.byteLength;return Promise.resolve({});}
    createBufferSource(){return {connect(){},disconnect(){},start(){state.plays++},stop(){state.stopped=true}};}
  }});
  const track={stop(){state.ended=true}};
  Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>({
    getTracks:()=>[track],getVideoTracks:()=>[track]
  })}});
  const proto=HTMLVideoElement.prototype;
  Object.defineProperties(proto,{
    srcObject:{set(){}},videoWidth:{get:()=>390},videoHeight:{get:()=>844},
    play:{value:()=>Promise.resolve()}
  });
  const ctx=CanvasRenderingContext2D.prototype;
  const draw=ctx.drawImage,read=ctx.getImageData;
  ctx.drawImage=function(src,...args){
    if(src.id==='feed'){this.isFeed=true;return;}
    return draw.call(this,src,...args);
  };
  ctx.getImageData=function(x,y,w,h){
    if(!this.isFeed)return read.call(this,x,y,w,h);
    state.reads++;
    const data=new Uint8ClampedArray(w*h*4);
    // `blur` spoils that many reads, like a moment of motion blur.
    if(!state.flat&&!(state.blur>0&&state.blur--))for(let i=0;i<w*h;i++){
      const a=i%w-state.dx,b=Math.floor(i/w);
      const v=50+((a*381+b*97+a*b*13)%151);
      data[4*i]=data[4*i+1]=data[4*i+2]=v;
    }
    return {data};
  };
}

test('Mira object worker runs the small detector and disposes each input even on error',async()=>{
  const source=require('fs').readFileSync(require('path').join(__dirname,'../mira-objects.js'),'utf8');
  const replies=[],assets=[];
  const self={postMessage:message=>replies.push(message)};
  let released=0,backend,model;
  const tf={async setBackend(name){backend=name;},async ready(){},
    tensor3d(data,shape,type){
      expect(data.length).toBe(270000);
      expect(shape).toEqual([300,300,3]);
      expect(type).toBe('int32');
      return {dispose(){released++;}};
    }};
  const cocoSsd={async load(options){
    model=options.base;
    return {async detect(){
      if(released)throw Error('inference failed');
      return [{class:'chair',score:.9,bbox:[10,20,50,60]}];
    }};
  }};
  Function('self','importScripts','tf','cocoSsd',source)(self,(...urls)=>assets.push(...urls),tf,cocoSsd);
  expect(assets).toEqual([]);
  await self.onmessage({data:'load'});
  expect(assets).toHaveLength(2);
  expect([backend,model]).toEqual(['cpu','lite_mobilenet_v2']);
  for(let i=0;i<2;i++)await self.onmessage({data:new Uint8Array(270000)});
  expect(replies).toEqual(['ready',[{name:'chair',score:.9}],'failed']);
  expect(released).toBe(2);
});

test('Mira scans only on request, protects a pin and clears room results on stop',async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(fakeMiraCamera);
  await page.addInitScript(()=>{
    window.workers=[];
    window.Worker=class {
      constructor(url){this.url=url;this.frames=0;window.workers.push(this);}
      postMessage(data){
        if(data==='load')return this.onmessage({data:'ready'});
        if(data.length!==270000)throw Error('Bad frame size');
        const objects=[{name:'chair',score:.8},{name:'person',score:.97},{name:'tv',score:.3}];
        if(++this.frames===1)objects.push({name:'bed',score:.88},{name:'bed',score:.88});
        this.onmessage({data:objects});
      }
      terminate(){this.closed=true;}
    };
  });
  await page.goto('/mira.html');
  const tap=id=>page.locator('#'+id).click();
  const result=page.locator('#roomSummary');
  await expect(page.locator('#room')).toBeHidden();
  await tap('camera');
  await tap('room');
  await tap('cancelRoom');
  expect(await page.evaluate(()=>[window.workers.length,window.fixture.reads])).toEqual([0,0]);
  await tap('pin');
  await tap('enablePin');
  await expect(page.locator('#floorGuide i').first()).toBeVisible();
  await page.locator('#stage').click({position:{x:195,y:530}});
  await tap('roam');
  await tap('walk');
  await expect(page.locator('#pin')).toHaveText('Unpin');
  await tap('room');
  await tap('scanRoom');
  await expect(result).toHaveText('I spotted chair',{timeout:15000});
  expect(await page.evaluate(()=>workers.map(w=>[w.frames,w.closed]))).toEqual([[5,true]]);
  await tap('room');
  await tap('scanRoom');
  await tap('stop');
  await expect(result).toBeHidden();
  await page.evaluate(()=>workers[1].onmessage({data:[{name:'bed',score:.99}]}));
  expect(await page.evaluate(()=>workers[1].closed)).toBe(true);
  await expect(result).toBeEmpty();
  await expect(page.locator('#floorGuide i')).toHaveCount(0);
});

test('Mira keeps the same facing while a pinned spot moves across the screen',async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(fakeMiraCamera);
  await page.route('**/mira-model.js*',route=>route.fulfill({contentType:'text/javascript',body:
    `window.drawn={};function createMira(canvas){return (time,sit,walk,yaw)=>{
      drawn={sit,walk,yaw,x:parseFloat(canvas.style.left)};};}`}));
  await page.goto('/mira.html');
  const drawn=()=>page.evaluate(()=>window.drawn);
  await page.locator('#camera').click();
  await page.locator('#sit').click();
  await page.locator('#pin').click();
  await page.locator('#enablePin').click();
  await page.locator('#stage').click({position:{x:250,y:410}});
  await expect(page.locator('#pin')).toHaveText('Unpin');
  await expect.poll(async()=>(await drawn()).sit).toBe(1);
  // Let her finish turning before comparing.
  await page.waitForTimeout(500);
  const before=await drawn();
  await page.evaluate(()=>{window.fixture.dx=-12});
  await expect.poll(async()=>(await drawn()).x).toBeLessThan(before.x-8);
  await page.waitForTimeout(500);
  expect((await drawn()).yaw).toBeCloseTo(before.yaw,3);
});

// The model and its shadow lean by the angle the tracker reports.
test('Mira leans with a tilted camera picture and stands upright after unpinning',async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(fakeMiraCamera);
  await page.route('**/mira-model.js*',route=>route.fulfill({contentType:'text/javascript',body:
    `function createMira(){return ()=>{};}`}));
  await page.route('**/mira.js*',async route=>{
    const response=await route.fetch();
    const body=await response.text();
    await route.fulfill({response,body:body.replace('lean+=(p.roll-lean)*.35;','lean+=((window.tilt??p.roll)-lean)*.35;')});
  });
  await page.goto('/mira.html');
  await page.locator('#camera').click();
  await page.locator('#pin').click();
  await page.locator('#enablePin').click();
  await page.locator('#stage').click({position:{x:250,y:600}});
  await expect(page.locator('#pin')).toHaveText('Unpin');
  // The turn and the point it turns about, which must stay at her feet.
  const lean=()=>page.locator('#stage canvas').evaluate(mira=>{
    const style=getComputedStyle(mira),m=new DOMMatrix(style.transform);
    const [ox,oy]=style.transformOrigin.split(' ').map(parseFloat);
    return {angle:Math.atan2(m.b,m.a),feet:[ox/mira.clientWidth,oy/mira.clientHeight]};
  });
  await page.evaluate(()=>{window.tilt=.3});
  await expect.poll(async()=>(await lean()).angle).toBeCloseTo(.3,2);
  expect((await lean()).feet[0]).toBeCloseTo(.5,2);
  expect((await lean()).feet[1]).toBeCloseTo(.9158,2);
  await page.locator('#pin').click();
  await expect.poll(async()=>(await lean()).angle).toBeCloseTo(0,3);
});

// The tracker's size is stood in for, to walk up to 1.5x and back to 0.7x.
for (const prefix of ['', 'www/']) {
  test('Mira and her shadow grow with a pinned spot as you step closer '+(prefix||'root/'),async ({page})=>{
    await page.setViewportSize({width:390,height:844});
    await page.addInitScript(fakeMiraCamera);
    await page.route('**/mira-model.js*',route=>route.fulfill({contentType:'text/javascript',body:
      `function createMira(){return ()=>{};}`}));
    await page.route('**/mira.js*',async route=>{
      const response=await route.fetch();
      const body=await response.text();
      // Tilt is held at zero: it changes the measured height of the wide,
      // shallow shadow. The lean test covers tilt and standing up again.
      await route.fulfill({response,body:body.replace('depth+=(p.scale-depth)*.35;','depth+=((window.near??p.scale)-depth)*.35;')
        .replace('lean+=(p.roll-lean)*.35;','lean=0;')});
    });
    await page.goto('/'+prefix+'mira.html');
    await page.locator('#camera').click();
    // The largest size setting already reaches the width limit before pinning.
    for(const size of ['100','125']){
      await page.locator('#size').evaluate((input,value)=>{input.value=value;},size);
      const drawn=()=>page.evaluate(()=>[document.querySelector('#stage canvas'),document.querySelector('#shadow')]
        .map(node=>node.getBoundingClientRect().height));
      // Wait for a frame to apply the setting, limited to the screen's width.
      await expect.poll(()=>page.locator('#stage canvas').evaluate(node=>parseFloat(node.style.height)))
        .toBeCloseTo(Math.min(size/100*.68,390*1.72/844)*100,3);
      const unpinned=await drawn();
      // Hold the pinned baseline at exactly 1x. The tracker's own reading
      // differs from it by a fraction, more in some browsers than others.
      await page.evaluate(()=>{window.near=1});
      await page.locator('#pin').click();
      await page.locator('#enablePin').click();
      await page.locator('#stage').click({position:{x:250,y:600}});
      await expect(page.locator('#pin')).toHaveText('Unpin');
      await page.waitForTimeout(200);
      const [tall,shadow]=await drawn();
      for(const near of [1.5,.7]){
        await page.evaluate(value=>{window.near=value},near);
        await expect.poll(async()=>(await drawn())[0]/tall).toBeCloseTo(near,2);
        await expect.poll(async()=>(await drawn())[1]/shadow).toBeCloseTo(near,2);
      }
      await page.evaluate(()=>{delete window.near});
      await page.locator('#pin').click();
      await expect.poll(async()=>(await drawn())[0]/unpinned[0]).toBeCloseTo(1,2);
      await expect.poll(async()=>(await drawn())[1]/unpinned[1]).toBeCloseTo(1,2);
    }
  });
}

// Safari's toolbar changes the stage height, which recentres and can rescale
// the video behind her. The pinned spot has to go with the picture.
for (const prefix of ['', 'www/']) {
  test('Mira stays on her pinned spot when the screen height changes '+(prefix||'root/'),async ({page})=>{
    await page.setViewportSize({width:390,height:844});
    await page.addInitScript(fakeMiraCamera);
    await page.route('**/mira-model.js*',route=>route.fulfill({contentType:'text/javascript',body:
      `function createMira(){return ()=>{};}`}));
    await page.goto('/'+prefix+'mira.html');
    await page.locator('#camera').click();
    await page.locator('#pin').click();
    await page.locator('#enablePin').click();
    await page.locator('#stage').click({position:{x:300,y:600}});
    await expect(page.locator('#pin')).toHaveText('Unpin');
    // Her feet and height in the camera picture, which is 390 by 844 here.
    const inPicture=()=>page.evaluate(()=>{
      const stage=document.querySelector('#stage'),mira=document.querySelector('canvas');
      const W=stage.clientWidth,H=stage.clientHeight,fit=Math.max(W/390,H/844);
      const at=(css,side,video)=>(parseFloat(css)/100*side-(side-video*fit)/2)/fit;
      return [at(mira.style.left,W,390),at(mira.style.top,H,844),parseFloat(mira.style.height)/100*H/fit];
    });
    await page.waitForTimeout(400);
    const [,,height]=await inPicture();
    // Toolbar shown, stage taller than at the tap, then as it was.
    for(const viewport of [780,900,844]){
      await page.setViewportSize({width:390,height:viewport});
      await expect.poll(async()=>{
        const [x,y,tall]=await inPicture();
        return Math.max(Math.abs(x-300),Math.abs(y-600),Math.abs(tall-height));
      },{message:'stage height '+viewport}).toBeLessThan(4);
      await expect(page.locator('#stage')).not.toHaveAttribute('data-lost','yes');
    }
  });
}

for (const prefix of ['', 'www/']) {
  test('Mira starts with the full voice download blocked '+(prefix||'root/'),async ({page})=>{
    await page.setViewportSize({width:390,height:844});
    let release;
    const wait=new Promise(resolve=>{release=resolve;});
    let requested=0;
    await page.route('**/mira-voice.js',async route=>{
      requested++;
      await wait;
      await route.continue();
    });
    await page.addInitScript(()=>{
      window.starts=0;
      window.audioTime=5;
      // Each decoded clip is quiet then loud, or loud then quiet, by turns,
      // so a mouth that follows the wrong clip is caught.
      let decoded=0;
      Object.defineProperty(window,'AudioContext',{configurable:true,value:class {
        state='running';
        get currentTime(){return window.audioTime;}
        decodeAudioData(buf){
          window.audioSize=buf.byteLength;
          const rate=6000, loudFirst=decoded++%2===0;
          const samples=Float32Array.from({length:rate},(_,i)=>(i<rate/2)===loudFirst?.5*Math.sin(i):0);
          return Promise.resolve({sampleRate:rate,getChannelData:()=>samples});
        }
        createBufferSource(){return {connect(){},disconnect(){},start(){window.starts++},stop(){}};}
      }});
    });
    await page.route('**/mira-model.js*',route=>route.fulfill({contentType:'text/javascript',body:
      `function createMira(canvas){return (time,sit,walk,yaw,speaking)=>{window.mouth=speaking;};}`}));
    const mouthAt=async seconds=>{
      await page.evaluate(seconds=>{window.audioTime=5+seconds;window.mouth=null;},seconds);
      await page.waitForFunction(()=>window.mouth!==null);
      return page.evaluate(()=>window.mouth);
    };
    try{
      await page.goto('/'+prefix+'mira.html',{waitUntil:'domcontentloaded'});
      await expect.poll(()=>requested).toBe(1);
      await expect(page.locator('#stage')).toHaveAttribute('data-view',/^(3d|frames)$/);
      await page.locator('#bubble').click();
      await expect.poll(()=>page.evaluate(()=>window.starts)).toBe(1);
      expect(await page.evaluate(()=>window.audioSize)).toBeGreaterThan(1000);
      expect(await mouthAt(.25)).toBeGreaterThan(.9);
      expect(await mouthAt(.75)).toBe(0);
      await page.evaluate(()=>{window.audioTime=5;});
      await page.locator('#message').fill('sit down');
      await page.locator('#send').click();
      await expect(page.locator('#sit')).toHaveText('Stand');
      await expect(page.locator('#reply')).toContainText('comfy');
      await page.locator('#stop').click();
    }finally{release();}
    await expect.poll(()=>page.evaluate(()=>!!window.miraLines)).toBe(true);
    expect(await page.evaluate(()=>window.starts)).toBe(1);
    // A reply from the pack that has just arrived drives the mouth with its own audio.
    await page.locator('#message').fill('tell me a joke');
    await page.locator('#send').click();
    await expect.poll(()=>page.evaluate(()=>window.starts)).toBe(2);
    expect(await mouthAt(.25)).toBe(0);
    expect(await mouthAt(.75)).toBeGreaterThan(.9);
    expect(await page.evaluate(()=>Object.entries(window.miraLines).every(([key,line])=>
      window.miraStart[key][0]===line[0] && (key!=='intro'||window.miraStart[key][1]===line[1])))).toBe(true);
    await page.locator('#options').click();
    await page.locator('#tone').selectOption({label:'Curious'});
    await page.locator('#size').press('ArrowLeft');
    await page.locator('#sound').uncheck();
    await page.locator('#done').click();
    await page.reload();
    await expect(page.locator('#tone')).toHaveValue('Curious');
    await expect(page.locator('#size')).toHaveValue('99');
    await expect(page.locator('#sound')).not.toBeChecked();
    for(const control of ['camera','talk','roam','pin'])
      await expect(page.locator('#'+control)).toHaveAttribute('aria-pressed','false');
    const manifest=await page.evaluate(async()=>await (await fetch(document.querySelector('link[rel=manifest]').href)).json());
    expect(manifest.start_url).toBe('./mira.html');
    expect(manifest.short_name).toBe('Mira');
    expect(requested).toBe(1);
  });
  test('Mira local voice and camera pin '+(prefix||'root/'),async ({page})=>{
    await page.setViewportSize({width:390,height:844});
    await page.addInitScript(fakeMiraCamera);
    await page.goto('/'+prefix+'mira.html');
    await expect(page.locator('#stage')).toHaveAttribute('data-view',/^(3d|frames)$/);
    await page.locator('#bubble').click();
    await expect.poll(()=>page.evaluate(()=>window.fixture.plays)).toBe(1);
    expect(await page.evaluate(()=>window.fixture.bytes)).toBeGreaterThan(1000);
    await page.locator('#camera').click();
    await expect(page.locator('#camera')).toHaveAttribute('aria-pressed','true');
    await page.locator('#sit').click();
    await page.locator('#pin').click();
    expect(await page.evaluate(()=>window.fixture.reads)).toBe(0);
    await page.locator('#enablePin').click();
    await page.locator('#stage').click({position:{x:195,y:410}});
    await expect(page.locator('#pin')).toHaveText('Unpin');
    const position=()=>page.locator('canvas').evaluate(el=>parseFloat(el.style.left));
    await expect.poll(position).toBeCloseTo(50,0);
    await page.evaluate(()=>{window.fixture.dx=9});
    await expect.poll(position).toBeGreaterThan(57);
    await page.locator('#stage').click({position:{x:110,y:390}});
    await expect(page.locator('#pin')).toHaveText('Unpin');
    expect(await position()).toBeGreaterThan(57);
    await page.evaluate(()=>{window.fixture.flat=true});
    await expect(page.locator('#stage')).toHaveAttribute('data-lost','yes');
    await page.evaluate(()=>{window.fixture.flat=false});
    await expect(page.locator('#stage')).not.toHaveAttribute('data-lost','yes');
    await page.locator('#stop').click();
    await expect(page.locator('#pin')).toHaveText('Pin');
    expect(await page.evaluate(()=>window.fixture.ended&&window.fixture.stopped)).toBe(true);
  });
  test('Public Mira preview with optional camera '+(prefix||'root/'),async ({page})=>{
    await page.setViewportSize({width:390,height:844});
    await page.addInitScript(()=>{
      window.cameraCalls=0;
      Object.defineProperty(navigator,'mediaDevices',{value:{getUserMedia:async()=>{
        window.cameraCalls++;
        throw new Error('permission denied');
      }}});
    });
    await page.goto('/'+prefix+'mira.html');
    await expect(page.locator('#camera')).toHaveAttribute('aria-pressed','false');
    await expect(page.locator('#stage')).toHaveAttribute('data-view',/^(3d|frames)$/);
    await page.locator('#sit').click();
    await expect(page.locator('#sit')).toHaveText('Stand');
    await page.locator('#walk').click();
    await expect(page.locator('#sit')).toHaveText('Sit');
    expect(await page.evaluate(()=>window.cameraCalls)).toBe(0);
    await page.locator('#camera').click();
    await expect(page.locator('#status')).toContainText('camera', {ignoreCase:true});
    await expect(page.locator('#camera')).toHaveAttribute('aria-pressed','false');
    expect(await page.evaluate(()=>window.cameraCalls)).toBe(1);
    await page.locator('#message').fill('sit down');
    await page.locator('#send').click();
    await expect(page.locator('#sit')).toHaveText('Stand');
    await expect(page.locator('a[href="apps.html"]')).toBeVisible();
  });
}

for (const prefix of ['', 'www/']) {
  test('Mira stays put and answers when tapped '+(prefix||'root/'),async ({page})=>{
    await page.setViewportSize({width:390,height:844});
    await page.route('**/mira-model.js*',route=>route.fulfill({contentType:'text/javascript',body:
      `window.drawn={};function createMira(canvas){return (time,sit,walk)=>{
        drawn={sit,walk,x:parseFloat(canvas.style.left),y:parseFloat(canvas.style.top),h:canvas.offsetHeight};};}`}));
    await page.goto('/'+prefix+'mira.html');
    await page.locator('#sound').evaluate(el=>{el.checked=false;});
    const drawn=()=>page.evaluate(()=>window.drawn);
    await expect.poll(async()=>(await drawn()).h).toBeGreaterThan(0);
    // Taps a point given in rig units up from her feet and across from her middle.
    const tap=async(up,across=0)=>{
      const her=await drawn(), stage=await page.locator('#stage').boundingBox();
      const unit=her.h/1900;
      await page.locator('#stage').click({position:{
        x:her.x/100*stage.width+across*unit, y:her.y/100*stage.height-up*unit}});
    };
    const reply=page.locator('#reply');
    const start=await drawn(), intro=await reply.textContent();
    await tap(1400,150); // Beside her nose, off centre.
    await expect(reply).not.toHaveText(intro);
    await page.waitForTimeout(300);
    expect(await drawn()).toEqual(start);
    // Seated, her face is lower and a tap on it does not stand her up.
    await page.locator('#sit').click();
    await expect.poll(async()=>(await drawn()).sit).toBe(1);
    const seated=await drawn(), greeting=await reply.textContent();
    await tap(1100);
    await expect(reply).not.toHaveText(greeting);
    await page.waitForTimeout(300);
    expect(await drawn()).toEqual(seated);
    await expect(page.locator('#sit')).toHaveText('Stand');
    // A tap on the floor beside her still walks her there.
    await page.locator('#stage').click({position:{x:80,y:600}});
    await expect.poll(async()=>(await drawn()).x).toBeLessThan(30);
  });
}

for (const prefix of ['', 'www/']) {
  test('Mira stays visible through a momentary camera blur '+(prefix||'root/'),async ({page})=>{
    await page.setViewportSize({width:390,height:844});
    await page.addInitScript(fakeMiraCamera);
    await page.route('**/mira-model.js*',route=>route.fulfill({contentType:'text/javascript',body:
      'function createMira(){return ()=>{};}'}));
    await page.goto('/'+prefix+'mira.html');
    await page.locator('#camera').click();
    await page.locator('#pin').click();
    await page.locator('#enablePin').click();
    await page.locator('#stage').click({position:{x:195,y:600}});
    await expect(page.locator('#pin')).toHaveText('Unpin');
    await page.evaluate(()=>{
      window.hid=0;
      const stage=document.getElementById('stage');
      new MutationObserver(()=>{if(stage.dataset.lost)window.hid++;})
        .observe(stage,{attributes:true,attributeFilter:['data-lost']});
      window.fixture.blur=2;
    });
    await expect.poll(()=>page.evaluate(()=>window.fixture.blur)).toBe(0);
    // The camera moves once the blur clears, and she follows.
    await page.evaluate(()=>{window.fixture.dx=9;});
    await expect.poll(()=>page.locator('canvas').evaluate(el=>parseFloat(el.style.left))).toBeGreaterThan(57);
    expect(await page.evaluate(()=>window.hid)).toBe(0);
    await page.locator('#stop').click();
  });
  test('Mira only greets taps on a visible pin '+(prefix||'root/'),async ({page})=>{
    await page.setViewportSize({width:390,height:844});
    await page.addInitScript(fakeMiraCamera);
    await page.route('**/mira-model.js*',route=>route.fulfill({contentType:'text/javascript',body:
      'function createMira(){return ()=>{};}'}));
    await page.goto('/'+prefix+'mira.html');
    await page.evaluate(()=>{
      document.getElementById('sound').checked=false;
      document.getElementById('size').value='55';
    });
    const stage=page.locator('#stage'), reply=page.locator('#reply'), pin=page.locator('#pin');
    const tap=y=>stage.click({position:{x:195,y}});
    const intro=await reply.textContent();
    await page.locator('#camera').click();
    await pin.click();
    await page.locator('#enablePin').click();
    // Her previous face position is a valid placement while choosing a pin.
    await tap(400);
    await expect(pin).toHaveText('Unpin');
    await expect(reply).toHaveText(intro);
    await tap(185);
    await expect(reply).not.toHaveText(intro);
    const greeting=await reply.textContent();
    await page.evaluate(()=>{window.fixture.flat=true;});
    await expect(stage).toHaveAttribute('data-lost','yes');
    await expect(stage.locator('canvas')).toBeHidden();
    const lost=await page.locator('#status').textContent();
    await tap(185);
    await expect(reply).toHaveText(greeting);
    await expect(page.locator('#status')).toHaveText(lost);
    await page.evaluate(()=>{window.fixture.flat=false;});
    await expect(stage).not.toHaveAttribute('data-lost','yes');
    await tap(185);
    await expect(reply).not.toHaveText(greeting);
    await expect(pin).toHaveText('Unpin');
    await page.locator('#stop').click();
  });
}

for (const prefix of ['', 'www/']) {
  test('Mira holds demo and armed scan until explicitly released '+(prefix||'root/'),async ({page})=>{
    await page.setViewportSize({width:390,height:844});
    await page.addInitScript(fakeMiraCamera);
    await page.route('**/mira-model.js*',route=>route.fulfill({contentType:'text/javascript',body:
      `window.drawn={};function createMira(canvas){return ()=>{
        drawn={x:parseFloat(canvas.style.left),y:parseFloat(canvas.style.top)};};}`}));
    await page.goto('/'+prefix+'mira.html');
    await page.locator('#sound').evaluate(el=>{el.checked=false;});
    const control=id=>page.locator('#'+id);
    const tap=id=>control(id).click();
    const command=async message=>{await control('message').fill(message);await tap('send');};
    const position=()=>page.evaluate(()=>window.drawn.x);
    await expect.poll(position).toBeCloseTo(50,0);
    const assertHeld=async label=>{
      for(const action of [()=>tap('walk'),()=>tap('roam'),()=>command('walk'),()=>command('roam'),()=>command('stay here')]){
        await action();
        await expect(control('pin')).toHaveText(label);
        await expect(control('pin')).toHaveAttribute('aria-pressed','true');
        await expect(control('roam')).toHaveAttribute('aria-pressed','false');
        await expect(control('pinNotice')).not.toBeVisible();
      }
      await expect.poll(position).toBeCloseTo(50,0);
    };
    await tap('pin');
    await assertHeld('Unpin');
    await tap('pin');
    await expect(control('pin')).toHaveText('Pin');
    await tap('walk');
    await expect.poll(position).toBeLessThan(40);
    await command('roam');
    await expect(control('roam')).toHaveAttribute('aria-pressed','true');
    await tap('roam');
    // Reset to the center on a fresh page, then check the armed camera scan.
    await page.reload();
    await control('sound').evaluate(el=>{el.checked=false;});
    await expect.poll(position).toBeCloseTo(50,0);
    await tap('camera');
    await tap('pin');
    await tap('enablePin');
    await expect(control('stage')).toHaveAttribute('data-scanning','yes');
    await assertHeld('Cancel');
    await expect(control('stage')).toHaveAttribute('data-scanning','yes');
    await tap('pin');
    await expect(control('pin')).toHaveText('Scan');
    await expect(control('stage')).not.toHaveAttribute('data-scanning','yes');
    await tap('walk');
    await expect.poll(position).toBeLessThan(40);
    await tap('stop');
  });
}
