const { test, expect } = require('@playwright/test');

const auditPages = [
  ['index.html', '.hub-hero', 190],
  ['games.html', '.game-browser-tools', 300],
  ['rewards.html', '.coin-card', 240],
  ['profile.html', '.profile-style-actions', 500],
  ['account.html', '.cloud-account-card', 270],
  ['settings.html', '.card', 270],
  ['stats.html', '#challengeCard', 330],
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
      // Profile leads with the player's Spud, so the name sits under it.
      expect(metrics.h1Bottom, path + ' heading too low').toBeLessThan(path === 'profile.html' ? 410 : 230);
      if (path === 'index.html') {
        // A game to play right now, then more games, all before the first scroll.
        await expect(page.locator('.hub-play').first()).toBeInViewport({ratio: 1});
        await expect(page.locator('.hub-picks button').first()).toBeInViewport({ratio: 1});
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
 await expect(page.locator('.hub-play').first()).toBeInViewport();await expect(page.locator('.home-game-card')).toHaveCount(6);
 const firstPicks=await page.locator('.home-game-card').evaluateAll(cards=>cards.map(card=>card.getAttribute('href')));
 expect(new Set(firstPicks).size).toBe(6);
 const publishedHrefs=new Set(require('../home-featured.js').catalog.map(game=>game.href));
 expect(publishedHrefs.size).toBe(41);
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
 const overflow=await page.locator('body *').evaluateAll(nodes=>nodes.filter(n=>!n.closest('.hub-row')&&n.getBoundingClientRect().right>innerWidth+1&&n.getBoundingClientRect().width>0).map(n=>({tag:n.tagName,cls:n.className,width:n.getBoundingClientRect().width,right:n.getBoundingClientRect().right})));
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
  await expect(page.locator('#homeHeaderGreeting')).toHaveText('41 free browser arcade games, Spud skins, and social rooms. Play as a guest, no download needed.');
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
      return brand.right <= coins.left && coins.right <= welcome.left && welcome.right <= innerWidth &&
        document.documentElement.scrollWidth <= innerWidth + 1;
    })).toBe(true);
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
  test('Progress hub '+prefix+name+' keeps mobile actions compact and chat in the header',async({page})=>{
   await page.route('https://**',r=>r.abort());
   await page.route('**/cloud.js',r=>r.fulfill({contentType:'text/javascript',body:'window.EarnlyCloud={ready:true,session:async()=>null};window.dispatchEvent(new Event("earnly-cloud-ready"));'}));
   await page.addInitScript(()=>{localStorage.setItem('arcadeOnboardingSeen','1');localStorage.setItem('points','2232');localStorage.setItem('arcadeSound','off');});
   await page.setViewportSize({width:390,height:844});await page.goto('/'+prefix+name+'.html');
   const header=page.locator('.progress-page .topbar');
   await expect(header.locator('#arcadeChatButton')).toBeVisible();
   for(const width of [320,390,440]){
    await page.setViewportSize({width,height:844});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
    expect((await header.boundingBox()).height).toBeLessThan(85);
    const navRows=await page.locator('.bottom-nav-item').evaluateAll(nodes=>nodes.map(n=>Math.round(n.getBoundingClientRect().top)));
    expect(new Set(navRows).size).toBe(1);
    if(name==='stats'){
     await expect(page.locator('.weekly-mission-row')).toHaveCount(4);
     for(const card of await page.locator('.weekly-mission-row').all())expect((await card.boundingBox()).height).toBeLessThan(150);
    }else{
     await expect(page.locator('#streakDetails')).not.toHaveAttribute('open','');
     await expect(page.locator('.coin-actions a')).toHaveCount(2);
     await expect(page.getByRole('link',{name:'Style my Spud',exact:true})).toBeInViewport();
     await expect(page.locator('.rewards-footnote').filter({hasText:'Coins, XP & plays explained'})).not.toHaveAttribute('open','');
     expect((await page.locator('.rewards-footnote > summary').boundingBox()).height).toBeGreaterThanOrEqual(44);
    }
   }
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
  await expect(page.locator('.weekly-mission-row').filter({hasText:mission.title})).toContainText('Claimed ✓');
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
      await expect(page.locator('#games > .catalog-tile')).toHaveCount(41);
      await expect(page.locator('#games .hub-art')).toHaveCount(41);
      await expect(page.getByRole('button', { name: 'Add Snake favorite', exact: true })).toBeVisible();
      // Coins badges only on games that really pay, New only while a release is new.
      const {paysCoins} = require('../game-hub.js'), {isNewGame} = require('../home-featured.js');
      const badges = await page.locator('#games > [data-game]').evaluateAll(cards => cards.map(card =>
        [card.dataset.game, Boolean(card.querySelector('.hub-coins')), Boolean(card.querySelector('.hub-new'))]));
      for (const [key, coins, fresh] of badges) {
        expect(coins, key).toBe(paysCoins.has(key));
        expect(fresh, key).toBe(isNewGame(key));
      }
      // New games lead.
      const newest = badges.map(row => row[2]);
      expect(newest).toEqual(newest.slice().sort((a, b) => b - a));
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
    await expect(page.locator('#games > .catalog-tile')).toHaveCount(41);
    const bounds=await page.locator('#games > .catalog-tile').first().locator('.game-play-button').boundingBox();
    expect(bounds.y).toBeGreaterThan(0);
    expect(bounds.y+bounds.height).toBeLessThanOrEqual(height-64);
    await page.getByRole('searchbox',{name:'Search games'}).fill('Snake');
    await expect(page.locator('#games > .catalog-tile:visible')).toHaveCount(1);
    await expect(page.locator('#games > .catalog-tile:visible')).toContainText('Coins');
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
  await page.locator('#streakDetails > summary').click();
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
    await expect(comingSoon.locator('.apps-card')).toHaveCount(1);
    await expect(page.locator('main')).not.toContainText(/Mira|Realms/);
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
