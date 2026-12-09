const { test, expect } = require('@playwright/test');

async function openGuestGamePage(page, path) {
  // Guest UI checks exercise the local app and must not wait on the external SDK.
  await page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', route => route.abort());
  await page.goto(path);
}

async function startGame(page) {
  const boardStart = page.locator('#blockDropBoardStart');
  if (await boardStart.isVisible().catch(() => false)) {
    await boardStart.click();
    return;
  }
  const startButton = page.locator('#startButton');
  if (await startButton.isVisible().catch(() => false)) {
    await startButton.click();
    return;
  }

  const candidates = ['#surface', '#game', 'canvas.touch-surface', '.game-guide-surface'];
  for (const selector of candidates) {
    const target = page.locator(selector).first();
    if (await target.isVisible().catch(() => false)) {
      await target.click({ position:{ x:120, y:120 } });
      return;
    }
  }

  throw new Error('No visible game start control or touch surface found');
}

test('iOS release command forces live ads and v1.1 build metadata', async ({ page }) => {
  const pkg = JSON.parse(await (await page.request.get('/package.json')).text());
  const release = pkg.scripts?.['native:ios:release'] || '';
  expect(release).toContain('EARNLY_ADMOB_TEST_MODE=0');
  expect(release).toContain('EARNLY_IOS_MARKETING_VERSION=1.1');
  expect(release).toContain('EARNLY_IOS_BUILD_NUMBER=2');

  const configure = await (await page.request.get('/scripts/configure-ios.mjs')).text();
  expect(configure).toContain("ca-app-pub-8864401806510610~7658950353");
  expect(configure).toContain("marketingVersion = process.env.EARNLY_IOS_MARKETING_VERSION || '1.1'");
  expect(configure).toContain("buildNumber = process.env.EARNLY_IOS_BUILD_NUMBER || '2'");

  const ads = await (await page.request.get('/native-ads-entry.js')).text();
  expect(ads).toContain("ca-app-pub-8864401806510610/8249888009");
  expect(ads).toContain("const TEST_MODE = __EARNLY_ADMOB_TEST_MODE__");
});

test('release legal pages are present linked and bundled for iOS', async ({ page }) => {
  for (const path of ['privacy.html','support.html','terms.html']) {
    const response=await page.request.get('/'+path);
    expect(response.ok(), path).toBeTruthy();
    const ios=await page.request.get('/www/'+path);
    expect(ios.ok(), 'iOS '+path).toBeTruthy();
  }
  const privacy=await (await page.request.get('/privacy.html')).text();
  const support=await (await page.request.get('/support.html')).text();
  const terms=await (await page.request.get('/terms.html')).text();
  expect(privacy).toContain('terms.html');
  expect(support).toContain('terms.html');
  expect(terms).toContain('privacy.html');
  expect(terms).toContain('Account &amp; Data → Delete Account');
  const sw=await (await page.request.get('/service-worker.js')).text();
  expect(sw).toContain("'./terms.html'");
});

test('Account sign-in shows validation beside the button on mobile', async ({ page }) => {
  await page.goto('/account.html');
  await page.locator('#cloudEmail').fill('review@example.com');
  await page.locator('#cloudPassword').fill('short');
  await page.locator('#cloudSignInButton').click();
  const feedback=page.locator('#cloudAuthFeedback');
  await expect(feedback).toBeVisible();
  await expect(feedback).toContainText('at least 6 characters');
  const positions=await page.evaluate(()=>({
    button:document.querySelector('#cloudSignInButton').getBoundingClientRect().bottom,
    feedback:document.querySelector('#cloudAuthFeedback').getBoundingClientRect().top
  }));
  expect(positions.feedback-positions.button).toBeLessThan(20);
});

test('account signup is unmistakable and exposes measurable funnel events', async ({ page }) => {
  await page.goto('/account.html');
  const create = page.locator('#cloudCreateButton');
  const signIn = page.locator('#cloudSignInButton');
  await expect(create).toHaveText('Create Free Account');
  await expect(create).toHaveClass(/green/);
  await expect(signIn).toHaveText('Sign In');
  await expect(signIn).toHaveClass(/green/);
  await expect(create).toBeHidden();
  await page.locator('#createMode').click();
  await expect(create).toBeVisible();
  await expect(signIn).toBeHidden();
  await expect(page.locator('#cloudPassword')).toHaveAttribute('autocomplete','new-password');
  await expect(page.locator('#authTerms')).toBeVisible();
  await page.locator('#signInMode').click();
  await expect(signIn).toBeVisible();
  await expect(page.locator('#cloudPassword')).toHaveAttribute('autocomplete','current-password');

  const account = await (await page.request.get('/account.html')).text();
  const cloud = await (await page.request.get('/cloud.js')).text();
  for (const type of ['signup_page_viewed','signup_submitted','signup_email_sent','signup_completed','signup_error']) {
    expect(account).toContain(type);
    expect(cloud).toContain(type);
  }

  await page.goto('/index.html#homeAccountShortcut');
  await expect(page).toHaveURL(/profile\.html#profileAccountShortcut$/);
  await expect(page.locator('#profileAccountTitle')).toHaveText(/Create or Sign In|Earnly account connected/);
  await expect(page.locator('#profileAccountShortcut')).toHaveAttribute('href', 'account.html');
});

test('launch gate exposes account deletion clearly on web and iOS', async ({ page }) => {
  const web = await (await page.request.get('/account.html')).text();
  const ios = await (await page.request.get('/www/account.html')).text();
  expect(ios).toBe(web);
  expect(web).toContain('id="delete-account"');
  expect(web).toContain('id="cloudDeleteButton"');
  expect(web).toContain('Delete My Account');
  expect(web).toContain('EarnlyCloud.deleteAccount()');

  await page.goto('/profile.html');
  const accountLink = page.locator('a[href="account.html"]').filter({hasText:'Account & Data'});
  await expect(accountLink).toBeVisible();
  await expect(accountLink).toContainText('Cloud, backup & delete');

  // Exercise signed-in rendering instead of manually revealing one DOM section.
  await page.route('**/cloud.js', route => route.fulfill({
    contentType:'text/javascript',
    body:`window.EarnlyCloud={ready:true,session:async()=>({user:{email:'player@example.com'}}),
      autoSyncEnabled:()=>true,checkSaveConflict:async()=>null,cloudConflict:()=>null,
      cloudSaveInfo:async()=>null};`
  }));
  await page.goto('/account.html#delete-account');
  await expect(page.locator('#delete-account')).toBeVisible();
  await expect(page.locator('#delete-account')).toHaveAttribute('open', '');
  expect(await page.locator('#delete-account').evaluate(el => !!el.closest('.cloud-account-card'))).toBe(false);
  await expect(page.locator('#cloudDeleteButton')).toBeVisible();
});

test('rewarded play flow returns directly into the same game', async ({ page }) => {
  await page.addInitScript(() => { window.EarnlyNativeAds = { isNative:true, showRewarded:async () => ({earned:true}) }; });
  await page.goto('/mini.html?game=shapeFit');
  await page.evaluate(() => {
    const d=new Date();
    const day=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    localStorage.setItem('arcadePlayDay', day);
    localStorage.setItem('shapeFitGamesPlayed','3');
    localStorage.setItem('shapeFitBonusPlays','0');
    localStorage.setItem('shapeFitPlayAdUnlocks','0');
    localStorage.setItem('arcadeOnboardingSeen','1');
  });
  await page.reload();

  await startGame(page);
  const gate=page.locator('dialog');
  await expect(gate).toContainText('One more run?');
  await gate.getByRole('button',{name:/Watch ad.*Play Again/i}).click();
  await page.waitForTimeout(3900);

  await expect(page.locator('#gameStatus')).toHaveText('Running',{timeout:5000});
  await expect(page).toHaveURL(/mini\.html\?game=shapeFit/);
  expect(await page.evaluate(() => Arcade.playAdStatus('shapeFit').used)).toBe(1);
});

test('profile global identity save stays wired to world rankings', async ({ page }) => {
  const profile = await (await page.request.get('/profile.html')).text();
  const cloud = await (await page.request.get('/cloud.js')).text();
  expect(profile).toContain('id="saveProfileButton">Save Profile');
  expect(profile).toContain('await saveGlobalProfile(username)');
  expect(profile).toContain('class="profile-icon-options"');
  expect(profile).toContain('id="xpBar"');
  expect(profile).toContain('EarnlyCloud.updatePublicProfile');
  expect(profile).toContain("profile_identity_saved");
  expect(profile).toContain('leaderboards.html');
  expect(cloud).toContain('updatePublicProfile');
  expect(cloud).toContain('leaderboard');
});

test('creator attribution records sanitized first and latest touch', async ({ page }) => {
  await page.goto('/index.html?ref=creator_42&utm_source=tiktok&utm_campaign=launch-wave&utm_content=snake-hook&challenge=beat-me');
  const attribution = await page.evaluate(() => Arcade.acquisitionContext());

  expect(attribution.first.creator).toBe('creator_42');
  expect(attribution.first.source).toBe('tiktok');
  expect(attribution.first.campaign).toBe('launch-wave');
  expect(attribution.first.content).toBe('snake-hook');
  expect(attribution.first.challenge).toBe('beat-me');
  expect(attribution.latest.creator).toBe('creator_42');

  const event = await page.evaluate(() => Arcade.pendingSyncEvents().find(item => item.type === 'acquisition_attributed'));
  expect(event.payload.creator).toBe('creator_42');
  expect(event.payload.firstTouch).toBeTruthy();
  expect(await page.evaluate(() => EarnlyCloud.growthSyncEnabled())).toBeFalsy();
});

test('growth events are routed to the locked server ingestion function', async ({ page }) => {
  await page.goto('/index.html');
  const cloud = await (await page.request.get('/cloud.js')).text();

  expect(cloud).toContain("'/functions/v1/track-growth'");
  expect(cloud).toContain("'apikey':SUPABASE_PUBLISHABLE_KEY");
  expect(cloud).toContain("GROWTH_EVENT_TYPES");
  expect(cloud).toContain("return !serverReward && !isGrowthEvent(event)");
  expect(cloud).toContain("syncGrowthEvents().catch(() => {})");
});

test('optional onboarding records shown and completion funnel events', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();

  await page.evaluate(() => Arcade.showOnboarding());
  const dialog = page.locator('dialog.onboarding-dialog');
  await expect(dialog).toBeVisible();

  let types = await page.evaluate(() => Arcade.pendingSyncEvents().map(item => item.type));
  expect(types).toContain('onboarding_shown');

  await dialog.getByRole('button', { name:'Play Tap Rush →' }).click();
  await expect(page).toHaveURL(/taprush\.html$/);
  const funnel = await page.evaluate(() => ({
    seen:localStorage.getItem('arcadeOnboardingSeen'),
    events:Arcade.pendingSyncEvents().filter(item => item.type === 'onboarding_completed')
  }));
  expect(funnel.seen).toBe('1');
  expect(funnel.events.length).toBeGreaterThan(0);
  expect(funnel.events.at(-1)?.payload?.starterGame).toBe('tapRush');
});

test('leaderboard and profile pages expose growth engagement tracking', async ({ page }) => {
  const leaderboard = await (await page.request.get('/leaderboards.html')).text();
  const profile = await (await page.request.get('/profile.html')).text();

  expect(leaderboard).toContain("Arcade.trackEvent?.('leaderboard_viewed'");
  expect(leaderboard).toContain("'arcadeLeaderboardViewed:' + game");
  expect(profile).toContain("Arcade.trackEvent?.('profile_identity_saved'");
});

const pages = [
  'index.html','games.html','rewards.html','profile.html','account.html','settings.html','stats.html','privacy.html','support.html','terms.html',
  'snake.html','blockdrop.html','brickbreaker.html','coincatch.html',
  'colormatch.html','junglehopper.html','lanerunner.html',
  'memory.html','paddlerally.html','safecracker.html','taprush.html','towerstack.html'
];

for (const path of pages) {
  test(path + ' loads without page errors', async ({ page }) => {
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await page.goto('/' + path);
    await expect(page.locator('body')).toBeVisible();
    expect(errors).toEqual([]);
  });
}

const miniGames = ['mergeRush','perfectDrop','spiralDrop','shapeFit','bounceRun','trafficEscape'];

for (const game of miniGames) {
  test('mini game ' + game + ' renders and can start', async ({ page }) => {
    const errors = [];
    page.on('pageerror', err => errors.push(err.message));
    await openGuestGamePage(page, '/mini.html?game=' + game);
    await expect(page.locator('#gameTitle')).toBeVisible();
    await expect(page.locator('#surface')).toBeVisible();

    // Start through the same control a real player uses on this device.
    const surface = page.locator('#surface');
    await startGame(page);
    await page.waitForTimeout(250);
    await expect(surface).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test('Spiral Drop uses Rows everywhere visible', async ({ page }) => {
  await openGuestGamePage(page, '/mini.html?game=spiralDrop');
  await expect(page.locator('#scoreLabel')).toHaveText('Rows');
  await expect(page.locator('body')).not.toContainText('Rings:');
});

test('games page links into playable games', async ({ page }) => {
  await openGuestGamePage(page, '/games.html');
  await expect(page.locator('body')).toBeVisible();
  const links = page.locator('a[href*=".html"]');
  expect(await links.count()).toBeGreaterThan(0);
});

for (const prefix of ['', 'www/']) {
test('games catalog keeps Play readable, disabled actions readable, and avoids duplicate mobile Home control '+(prefix||'root/'), async ({ page }) => {
  await openGuestGamePage(page, '/'+prefix+'games.html');
  await expect(page.locator('#games .game-play-button')).toHaveCount(4);

  // The quieter buttons use light accent lettering on a dark tint. Test
  // contrast across every accent instead of locking in the retired dark text.
  for (const catalog of ['starter', 'all']) {
    if (catalog === 'all') await page.locator('[data-filter=all]').click();
    await expect(page.locator('#games .game-play-button')).toHaveCount(catalog === 'all' ? 33 : 4);
    const colors = await page.locator('#games .game-play-button:not(:disabled)').evaluateAll(buttons => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 1;
      const context = canvas.getContext('2d');
      function rgba(color) {
        context.clearRect(0, 0, 1, 1);
        context.fillStyle = color;
        context.fillRect(0, 0, 1, 1);
        return Array.from(context.getImageData(0, 0, 1, 1).data);
      }
      function luminance(rgb) {
        const linear = rgb.slice(0, 3).map(value => {
          const channel = value / 255;
          return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
        });
        return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
      }
      return buttons.map(button => {
        const style = getComputedStyle(button);
        const foreground = rgba(style.color), background = rgba(style.backgroundColor);
        const textLight = luminance(foreground), backgroundLight = luminance(background);
        return {
          game: button.closest('[data-game]').dataset.game,
          contrast: (Math.max(textLight, backgroundLight) + 0.05) / (Math.min(textLight, backgroundLight) + 0.05),
          foreground, fill: rgba(style.webkitTextFillColor || style.color), background,
          backgroundLight, backgroundImage: style.backgroundImage, opacity: style.opacity
        };
      });
    });
    expect(colors).toHaveLength(catalog === 'all' ? 33 : 4);
    for (const color of colors) {
      expect(color.contrast, color.game+' Play contrast').toBeGreaterThanOrEqual(4.5);
      expect(color.backgroundLight, color.game+' quiet Play background').toBeLessThan(0.1);
      expect(color.background[3]).toBe(255);
      expect(color.backgroundImage).toBe('none');
      expect(color.fill).toEqual(color.foreground);
      expect(color.opacity).toBe('1');
    }
    await expect(page.locator('#games .reward-rule').first()).toHaveCSS('color', 'rgb(214, 226, 240)');
  }

  await page.locator('#games .game-card-footer').first().evaluate(footer => {
    const button = document.createElement('button');
    button.className = 'wide game-play-button qa-disabled-play';
    button.disabled = true;
    button.textContent = 'Come Back Tomorrow';
    footer.append(button);
  });
  const disabledPlay = page.locator('#games .qa-disabled-play');
  await expect(disabledPlay).toHaveCSS('opacity', '1');
  await expect(disabledPlay).toHaveCSS('color', 'rgb(203, 213, 225)');

  const backHome = page.locator('.games-back-home');
  const width = page.viewportSize()?.width || 1280;
  if (width < 700) await expect(backHome).toBeHidden();
  else await expect(backHome).toBeVisible();
});
}

test('mobile catalog shows regular two-column game cards', async ({ page }) => {
  test.skip((page.viewportSize()?.width || 1280) >= 700, 'Phone layout only');
  await page.goto('/games.html');
  const cards = page.locator('#games .catalog-tile');
  await page.locator('[data-filter=all]').click();
  await expect(cards).toHaveCount(33);
  const featured = cards.first();
  await expect(featured).toHaveAttribute('data-game', 'neonSlice');
  const feature = await featured.boundingBox();
  const arcade = cards.filter({ hasNot: page.locator('a[href="neon-slice.html"]') });
  const first = await arcade.nth(0).boundingBox();
  const second = await arcade.nth(1).boundingBox();
  expect(feature).toBeTruthy();
  expect(first).toBeTruthy();
  expect(second).toBeTruthy();
  expect(Math.abs(feature.y - first.y)).toBeLessThan(2);
  expect(first.x).toBeGreaterThan(feature.x + feature.width - 2);
  expect(first.height).toBeLessThanOrEqual(150);
  expect(Math.abs(feature.width - first.width)).toBeLessThan(2);
  expect(Math.abs(feature.height - first.height)).toBeLessThan(2);
  expect(Math.abs(second.x - feature.x)).toBeLessThan(2);
  expect(second.y).toBeGreaterThanOrEqual(feature.y + feature.height);
  await expect(featured.locator('.game-play-button')).toHaveText('Play');
  const featurePlay = await featured.locator('.game-play-button').boundingBox();
  expect(featurePlay.height).toBeGreaterThanOrEqual(44);
  const favorite = await arcade.first().locator('.favorite-button').boundingBox();
  const play = await arcade.first().locator('.game-play-button').boundingBox();
  expect(favorite).toBeTruthy();
  expect(favorite.y - first.y).toBeLessThan(22);
  expect(play.height).toBeGreaterThanOrEqual(44);
  await expect(arcade.first().locator('.reward-rule')).toBeVisible();
  await expect(arcade.first()).toHaveAttribute('data-game','neonBreach');
  await expect(arcade.first().locator('.game-play-button')).toContainText('Play');
});

test('Pick for me opens a playable game without searching', async ({ page }) => {
  await page.goto('/games.html');
  const selected = await page.locator('#games .game-play-button[href]').evaluateAll(links=>links.map(link=>link.href));
  await page.evaluate(() => { Math.random = () => 0; });
  await page.locator('#surpriseGame').click();
  expect(selected).toContain(page.url());
});

test('core navigation never points to a missing internal page', async ({ page }) => {
  const entryPages = ['/index.html','/games.html','/rewards.html','/profile.html','/account.html','/settings.html','/stats.html'];
  const hrefs = new Set();

  for (const entry of entryPages) {
    await page.goto(entry);
    const found = await page.locator('a[href]').evaluateAll(nodes =>
      nodes.map(node => node.getAttribute('href')).filter(Boolean)
    );
    found.forEach(href => {
      if (!href.startsWith('http') && !href.startsWith('mailto:') && !href.startsWith('#')) hrefs.add(href);
    });
  }

  for (const href of hrefs) {
    const path = href.startsWith('/') ? href : '/' + href;
    const response = await page.request.get(path);
    expect(response.status(), 'Broken internal link: ' + href).toBeLessThan(400);
  }
});

test('Settings and Stats reflect the current app/game catalog', async ({ page }) => {
  await page.goto('/settings.html');
  const expectedVersion = await page.evaluate(() => Arcade.appStatus().version);
  await expect(page.locator('#versionStatus')).toHaveText('v' + expectedVersion);

  await page.goto('/stats.html');
  const gameCount = await page.evaluate(() => Object.keys(Arcade.names).length);
  await expect(page.locator('#differentGames')).toContainText('/' + gameCount);
});

test('Settings keeps diagnostics private and player actions compact', async ({ page }) => {
  await page.setViewportSize({ width:390, height:844 });
  await page.goto('/settings.html');

  await expect(page.locator('#ownerToolsCard')).toBeHidden();
  await expect(page.locator('.app-status-card')).toHaveCount(3);
  await expect(page.locator('.settings-menu-row')).toHaveCount(3);
  await expect(page.getByText('Replay App Walkthrough')).toBeVisible();
  await expect(page.getByText('Help & Support', { exact:true })).toBeVisible();
  await expect(page.getByText('Account settings', { exact:true })).toBeVisible();

  const metrics = await page.evaluate(() => ({
    width:window.innerWidth,
    scrollWidth:document.documentElement.scrollWidth,
    firstMenuHeight:document.querySelector('.settings-menu-row')?.getBoundingClientRect().height || 0
  }));
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.width + 1);
  expect(metrics.firstMenuHeight).toBeGreaterThanOrEqual(44);
  expect(metrics.firstMenuHeight).toBeLessThanOrEqual(72);
});

test('Rewards balance and history update immediately after a local earning event', async ({ page }) => {
  await page.goto('/rewards.html');
  const before = await page.evaluate(() => Arcade.number('points'));

  await page.evaluate(() => {
    Arcade.earn(3, 'QA Reward', { kind:'test' });
  });

  await expect(page.locator('#balance')).toHaveText((before + 3).toLocaleString());
  await expect(page.locator('#history')).toContainText('QA Reward');
  await expect(page.locator('#history')).toContainText('+3');
});


test('Spiral Drop supports desktop arrow-key controls', async ({ page }) => {
  await openGuestGamePage(page, '/mini.html?game=spiralDrop');
  await startGame(page);
  await page.waitForTimeout(3400);
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#surface')).toBeVisible();
  await expect(page.locator('body')).not.toContainText('Rings:');
});


test('run results stay visible even when zero plays remain', async ({ page }) => {
  await openGuestGamePage(page, '/mini.html?game=spiralDrop');
  await page.evaluate(() => {
    Arcade.gameResult({
      icon:'🌀', title:'Spiral Drop', scoreLabel:'Rows', score:42,
      best:'42 rows', coins:12, result:{newBest:true,xpAward:5},
      playsLeft:0, game:'spiralDrop', extra:['🌀 Rows passed: 42']
    });
  });
  const dialog = page.locator('dialog.game-result-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Rows');
  await expect(dialog).toContainText('42');
  await expect(dialog).toContainText('+12');
  await expect(dialog).toContainText('0');
  await expect(dialog).not.toContainText('bonus-play limit');
});


test('every mini game starts without runtime errors', async ({ page }) => {
  for (const game of miniGames) {
    const errors = [];
    const onError = err => errors.push(err.message);
    page.on('pageerror', onError);
    await page.goto('/mini.html?game=' + game);
    await startGame(page);
    await page.waitForTimeout(120);
    expect(errors, game + ' produced a runtime error').toEqual([]);
    await expect(page.locator('#gameStatus')).not.toHaveText('Ready');
    page.off('pageerror', onError);
  }
});


test('Spiral Drop removes desktop key handlers when a run ends', async ({ page }) => {
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.goto('/mini.html?game=spiralDrop');
  await startGame(page);
  await page.waitForTimeout(3300);
  await page.keyboard.down('ArrowLeft');
  await page.waitForTimeout(80);
  await page.keyboard.up('ArrowLeft');
  await page.keyboard.down('ArrowRight');
  await page.waitForTimeout(80);
  await page.keyboard.up('ArrowRight');
  expect(errors).toEqual([]);
});

test('Bounce Run advertises and accepts keyboard jump controls', async ({ page }) => {
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.goto('/mini.html?game=bounceRun');
  await startGame(page);
  await page.waitForTimeout(3300);
  await expect(page.locator('#surface')).toContainText('');
  await page.keyboard.press('Space');
  await page.keyboard.press('ArrowUp');
  expect(errors).toEqual([]);
});


test('result popup clearly shows rewards, time, and replay state', async ({ page }) => {
  await page.goto('/mini.html?game=shapeFit');
  await page.evaluate(() => {
    Arcade.gameResult({
      icon:'🔷', title:'Shape Fit', scoreLabel:'Score', score:18,
      best:'18 points', coins:4, result:{newBest:true,xpAward:10},
      playsLeft:2, game:'shapeFit', extra:['⏱️ Time played: 33s']
    });
  });
  const dialog = page.locator('dialog.game-result-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('NEW BEST');
  await expect(dialog.locator('.result-best')).toHaveText('Previous best beaten!');
  await expect(dialog).not.toContainText('New best:');
  await expect(dialog).toContainText('Coins Earned');
  await expect(dialog).toContainText('XP Earned');
  await expect(dialog).toContainText('Level');
  await expect(dialog.locator('.result-stat').filter({ hasText:'Plays Left' })).toContainText('3');
  await expect(dialog).toContainText('Time played: 33s');
  await expect(dialog.getByRole('button', { name:/Play Again · 3 Left/ })).toBeVisible();
});

test('rewarded plays cannot be unlocked while plays remain', async ({ page }) => {
  await page.goto('/mini.html?game=shapeFit');
  await page.evaluate(() => {
    localStorage.setItem('shapeFitGamesPlayed', '0');
    localStorage.setItem('shapeFitBonusPlays', '0');
    localStorage.setItem('shapeFitPlayAdUnlocks', '0');
    Arcade.playAd('shapeFit');
  });
  await expect(page.locator('dialog.reward-ad-dialog')).not.toBeVisible();
  await expect(page.locator('#arcadeToast')).toContainText('play');
  expect(await page.evaluate(() => Arcade.remaining('shapeFit'))).toBe(3);
});

test('all arcade games expose a consistent play balance', async ({ page }) => {
  await page.goto('/games.html');
  const balances = await page.evaluate(() => {
    localStorage.removeItem('arcadePlayDay');
    return Object.keys(Arcade.names).map(game => [game, Arcade.remaining(game)]);
  });
  expect(balances.length).toBe(23);
  for (const [game, plays] of balances) {
    expect(plays, game + ' should begin with three daily plays').toBe(3);
  }
});


test('result popup replaces an existing result instead of stacking dialogs', async ({ page }) => {
  await page.goto('/mini.html?game=mergeRush');
  await page.evaluate(() => {
    const base = {icon:'🧩', title:'Block Grid', scoreLabel:'Score', best:'10 points', coins:1, result:{xpAward:10}, playsLeft:2, game:'blockGrid'};
    Arcade.gameResult({...base, score:9, extra:['⏱️ Time played: 10s']});
    Arcade.gameResult({...base, score:10, extra:['⏱️ Time played: 11s']});
  });
  await expect(page.locator('dialog.game-result-dialog')).toHaveCount(1);
  await expect(page.locator('dialog.game-result-dialog')).toBeVisible();
  await expect(page.locator('dialog.game-result-dialog')).toContainText('11s');
});

test('gameplay scroll lock releases when run status stops', async ({ page }) => {
  await page.goto('/mini.html?game=perfectDrop');
  await page.evaluate(() => {
    const status = document.querySelector('#gameStatus');
    status.classList.add('running');
  });
  await page.waitForTimeout(50);
  await expect(page.locator('body')).toHaveClass(/earnly-gameplay-locked/);
  await page.evaluate(() => document.querySelector('#gameStatus').classList.remove('running'));
  await page.waitForTimeout(50);
  await expect(page.locator('body')).not.toHaveClass(/earnly-gameplay-locked/);
});

test('result popup blocks clicks from reaching the game surface', async ({ page }) => {
  await page.goto('/mini.html?game=mergeRush');
  await page.evaluate(() => {
    window.__surfaceClicks = 0;
    document.querySelector('#surface').addEventListener('click', () => window.__surfaceClicks++);
    Arcade.gameResult({
      icon:'🔢', title:'Merge Rush', scoreLabel:'Score', score:32,
      best:'32 points', coins:2, result:{xpAward:10}, playsLeft:1,
      game:'mergeRush', extra:['⏱️ Time played: 12s']
    });
  });
  await page.locator('dialog.game-result-dialog').click({position:{x:20,y:20}});
  expect(await page.evaluate(() => window.__surfaceClicks)).toBe(0);
});

test('closing a result popup leaves no running gameplay lock behind', async ({ page }) => {
  await page.goto('/mini.html?game=shapeFit');
  await page.evaluate(() => {
    Arcade.gameResult({
      icon:'🔷', title:'Shape Fit', scoreLabel:'Score', score:5,
      best:'5 points', coins:1, result:{xpAward:10}, playsLeft:0,
      game:'shapeFit', extra:['⏱️ Time played: 8s']
    });
  });
  const dialog = page.locator('dialog.game-result-dialog');
  await expect(dialog).toBeVisible();
  await page.evaluate(() => document.querySelector('dialog.game-result-dialog').close());
  await expect(dialog).not.toBeVisible();
  await expect(page.locator('body')).not.toHaveClass(/earnly-gameplay-locked/);
});



test('Star Defender keeps the legacy intro overlay hidden', async ({ page }) => {
  await page.goto('/stardefender.html');
  await expect(page.locator('#starStartOverlay')).toBeHidden();
});

test('Star Defender keeps the physical TAP TO START button visible on iPhone', async ({ page }, testInfo) => {
  await page.goto('/stardefender.html');
  const start = page.locator('#startButton');
  await expect(start).toBeVisible();
  await expect(start).toHaveText(/TAP TO START/i);
  const display = await start.evaluate(el => getComputedStyle(el).display);
  expect(display).not.toBe('none');
  if (testInfo.project.use.hasTouch) await start.tap();
  else await start.click();
  await expect(page.locator('#gameStatus')).toHaveText('Running', { timeout:5000 });
});

test('Star Defender collapses nonessential chrome during live mobile play', async ({ page }, testInfo) => {
  await page.goto('/stardefender.html');
  const start = page.locator('#startButton');
  if (testInfo.project.use.hasTouch) await start.tap();
  else await start.click();
  await expect(page.locator('#gameStatus')).toHaveText('Running', { timeout:5000 });
  await expect(page.locator('#earnlyCompactLeaderboard')).toBeHidden();
  await expect(page.locator('.game-guide-strip')).toBeHidden();
  const layout = await page.evaluate(() => {
    const board = document.querySelector('#game').getBoundingClientRect();
    const header = document.querySelector('.page-header').getBoundingClientRect();
    return { boardTop:board.top, headerBottom:header.bottom, headerHeight:header.height };
  });
  expect(layout.boardTop).toBeLessThan(250);
  expect(layout.headerHeight).toBeLessThan(100);
});

test('pause control appears and toggles on mini games', async ({ page }) => {
  for (const game of ['spiralDrop','bounceRun','perfectDrop','trafficEscape']) {
    await openGuestGamePage(page, '/mini.html?game=' + game);
    await startGame(page);
    await page.waitForTimeout(3300);
    const pause = page.locator('#earnlyPauseButton');
    await expect(pause, game + ' pause button').toBeVisible();
    // WebKit can occasionally spend the full actionability timeout on this
    // compact moving game layout even though the button is visible. Invoke the
    // same real click handler directly; separate mobile interaction tests cover
    // pointer hit-testing on gameplay controls.
    await page.evaluate(() => document.querySelector('#earnlyPauseButton')?.click());
    await expect(pause).toHaveText(/Resume/);
    await expect(page.locator('#gameStatus')).toHaveText('Paused');
    await page.waitForTimeout(250);
    await page.evaluate(() => document.querySelector('#earnlyPauseButton')?.click());
    await expect(pause).toHaveText(/Pause/);
    await expect(page.locator('#gameStatus')).toHaveText('Running');
  }
});

test('shared bottom Quit exits a paused mini-game without showing results', async ({ page }) => {
  await page.goto('/mini.html?game=mergeRush');
  await startGame(page);
  const quit = page.locator('#earnlyQuitButton');
  await expect(quit).toBeVisible({ timeout:5000 });
  await page.locator('#earnlyPauseButton').click();
  await expect(page.locator('#gameStatus')).toHaveText('Paused');
  await quit.click();
  await page.locator('.earnly-quit-dialog [data-quit]').click();
  await expect(page).toHaveURL(/\/games\.html$/);
  await expect(page.locator('dialog.game-result-dialog')).toHaveCount(0);
});

test('pause control is visible during Snake gameplay', async ({ page }) => {
  await page.goto('/snake.html');
  await startGame(page);
  await expect(page.locator('#gameStatus')).toHaveClass(/running/, { timeout:5000 });
  const pause = page.locator('#earnlyPauseButton');
  await expect(pause).toBeVisible();
  await page.evaluate(() => document.querySelector('#earnlyPauseButton')?.click());
  await expect(pause).toHaveText(/Resume/);
  await expect(page.locator('#gameStatus')).toHaveText('Paused');
  await page.evaluate(() => document.querySelector('#earnlyPauseButton')?.click());
  await expect(page.locator('#gameStatus')).toHaveText('Running');
});


test('pausing Snake keeps the live board instead of showing out-of-plays guide', async ({ page }) => {
  await page.goto('/snake.html');
  await page.evaluate(() => {
    localStorage.setItem('snakeGamesPlayed', '2');
    localStorage.setItem('snakeBonusPlays', '0');
  });
  await page.reload();
  await startGame(page);
  await expect(page.locator('#gameStatus')).toHaveClass(/running/, { timeout:5000 });
  await page.evaluate(() => document.querySelector('#earnlyPauseButton')?.click());
  await expect(page.locator('#gameStatus')).toHaveText('Paused');
  await expect(page.locator('.game-guide-overlay')).toHaveClass(/hidden/);
  await expect(page.locator('.game-guide-overlay')).not.toContainText('Out of Plays');
  await expect(page.locator('#game')).toBeVisible();
});


test('paused Snake resumes from a direction key', async ({ page }) => {
  await page.goto('/snake.html');
  await startGame(page);
  await expect(page.locator('#gameStatus')).toHaveClass(/running/, { timeout:5000 });
  await page.evaluate(() => { clearInterval(game); game=setInterval(()=>{},10000); });
  await page.evaluate(() => document.querySelector('#earnlyPauseButton')?.click());
  await expect(page.locator('#gameStatus')).toHaveText('Paused');

  const before = await page.locator('#score').textContent();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#gameStatus')).toHaveText('Running');
  await expect(page.locator('#score')).toHaveText(before || '0');
});


test('rapid Snake game-over calls only award and show results once', async ({ page }) => {
  await page.goto('/snake.html');
  await page.evaluate(() => {
    localStorage.setItem('snakeGamesPlayed','0');
    localStorage.setItem('snakeBonusPlays','0');
  });
  await page.reload();
  await startGame(page);
  await page.waitForTimeout(3300);
  const before = await page.locator('#balance').textContent();
  await page.evaluate(() => { gameOver(); gameOver(); gameOver(); });
  await expect(page.locator('dialog.game-result-dialog')).toHaveCount(1);
  await expect(page.locator('#gameStatus')).toHaveText('Game Over');
  const after = await page.locator('#balance').textContent();
  expect(Number(after)).toBeGreaterThanOrEqual(Number(before));
});

test('Brick Breaker starts fair and accepts bottom-screen paddle drags', async ({ page }) => {
  await page.goto('/brickbreaker.html');
  const speeds = await page.evaluate(() => {
    level = 1;
    const opening = levelSpeed();
    level = 8;
    const late = levelSpeed();
    return { opening, late };
  });
  expect(speeds.opening).toBeCloseTo(6, 3);
  expect(speeds.late).toBeGreaterThan(13);

  await startGame(page);
  await page.waitForTimeout(3300);
  const result = await page.evaluate(() => {
    const before = paddle.x;
    const y = window.innerHeight - 8;
    const base = { pointerId:91, pointerType:'touch', isPrimary:true, bubbles:true, cancelable:true, clientY:y };
    document.body.dispatchEvent(new PointerEvent('pointerdown', { ...base, clientX:120 }));
    document.body.dispatchEvent(new PointerEvent('pointermove', { ...base, clientX:220 }));
    document.body.dispatchEvent(new PointerEvent('pointerup', { ...base, clientX:220 }));
    const nav = document.getElementById('arcadeBottomNav');
    return { before, after:paddle.x, navDisplay:nav ? getComputedStyle(nav).display : 'missing' };
  });
  expect(result.after).toBeGreaterThan(result.before);
  expect(result.navDisplay).toBe('none');
});

test('Brick Breaker first and returning starts keep the board clear of mobile navigation', async ({ page }) => {
  await page.goto('/brickbreaker.html');
  const mobile = (page.viewportSize()?.width || 1280) < 700;
  if (mobile) {
    await expect(page.locator('.game-guide-strip')).toBeHidden();
    await expect(page.locator('.game-start-summary')).toBeHidden();
    for (const [width, height] of [[320,740], [390,664], [390,844], [440,956]]) {
      await page.setViewportSize({width, height});
      const layout = await page.evaluate(() => {
        const board = document.getElementById('game');
        const rect = board.getBoundingClientRect();
        const nav = document.getElementById('arcadeBottomNav').getBoundingClientRect();
        const hit = document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2);
        return {bottom:rect.bottom, navTop:nav.top, boardReceivesTap:!!hit?.closest('.game-guide-surface-wrap')};
      });
      expect(layout.bottom, width + 'px board overlaps navigation').toBeLessThanOrEqual(layout.navTop);
      expect(layout.boardReceivesTap, width + 'px board-center tap').toBe(true);
    }
  } else {
    await expect(page.locator('.game-guide-strip')).toBeVisible();
  }
  await expect(page.locator('#earnlyCompactLeaderboard')).toBeVisible();
  await expect(page.locator('.compact-leaderboard-record-chip')).toBeHidden();

  await page.evaluate(() => localStorage.setItem('earnlyGameGuideSeen:brickBreaker', '1'));
  await page.reload();
  await expect(page.locator('.game-guide-strip')).toBeHidden();
  await expect(page.locator('.game-start-summary')).toBeHidden();
  await expect(page.locator('.compact-leaderboard-record-chip')).toBeHidden();
  await expect(page.locator('#game')).toBeVisible();
});

test('Brick Breaker waits for Play between levels without using another play', async ({ page }) => {
  await page.goto('/brickbreaker.html');
  await startGame(page);
  await page.waitForTimeout(3300);
  const playsBefore = await page.locator('#plays').textContent();
  await page.evaluate(() => advanceLevel());
  await expect(page.locator('#startButton')).toHaveText('▶ Play Level 2 · Pyramid');
  await expect(page.locator('#startButton')).toBeVisible();
  await expect(page.locator('#gameStatus')).toContainText('Ready when you are');
  await page.waitForTimeout(1200);
  const waiting = await page.evaluate(() => ({ running, awaitingNextLevel }));
  expect(waiting).toEqual({ running:false, awaitingNextLevel:true });
  await page.locator('#startButton').click();
  await expect(page.locator('#gameStatus')).toHaveText('Running · Level 2');
  expect(await page.locator('#plays').textContent()).toBe(playsBefore);
});

test('Brick Breaker end state clears pending level transition', async ({ page }) => {
  await page.goto('/brickbreaker.html');
  await startGame(page);
  await page.waitForTimeout(3300);
  await page.evaluate(() => {
    starting = true;
    running = false;
    levelTimer = setTimeout(() => { document.body.dataset.lateLevelRestart='yes'; }, 80);
    finishGame();
  });
  await page.waitForTimeout(180);
  await expect(page.locator('body')).not.toHaveAttribute('data-late-level-restart','yes');
  await expect(page.locator('dialog[open]')).toContainText('Continue · 25 Coins');
  await expect(page.locator('dialog[open]')).toHaveClass(/brick-result-dialog/);
  await expect(page.getByRole('button',{name:/Play Again/})).toBeVisible();
  await expect(page.getByRole('button',{name:'← Games',exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:/End Run/})).toHaveCount(0);
});

test('Brick Breaker Continue keeps the wall and score and waits for Play', async ({ page }) => {
  await page.goto('/brickbreaker.html');
  await startGame(page);
  await page.waitForTimeout(3300);
  await page.evaluate(() => {
    window.EarnlyCloud = { spendContinue:() => new Promise(resolve => { window.completeContinue = resolve; }) };
    running = false;
    level = 2;
    resetBricks();
    bricks[0].alive = false;
    levelBroken = 1;
    totalBroken = 46;
    levelsCleared = 1;
    levelEl.textContent = '2';
    bricksEl.textContent = '1';
    running = true;
    finishGame();
  });
  const plays = await page.locator('#plays').textContent();
  await page.getByRole('button', { name:'🪙 Continue · 25 Coins' }).click();
  await expect(page.locator('dialog[open]')).toContainText('Confirming Continue');
  await expect(page.locator('.game-guide-overlay')).toHaveClass(/hidden/);
  await page.evaluate(() => startGame());
  expect(await page.locator('#plays').textContent()).toBe(plays);
  expect(await page.evaluate(() => ({ running, waiting:awaitingNextLevel, pending:continuePending })))
    .toEqual({ running:false, waiting:false, pending:true });
  await page.evaluate(() => window.completeContinue({ charged:true, amount:25 }));
  await expect(page.locator('#startButton')).toHaveText('▶ Play · Level 2');
  await expect(page.locator('.game-guide-overlay')).toHaveClass(/hidden/);
  const restored = await page.evaluate(() => ({
    level, levelBroken, totalBroken, levelsCleared,
    firstBrickAlive:bricks[0].alive, waiting:awaitingNextLevel,
    running, balls:balls.length
  }));
  expect(restored).toEqual({ level:2, levelBroken:1, totalBroken:46,
    levelsCleared:1, firstBrickAlive:false, waiting:true, running:false, balls:1 });
  expect(await page.locator('#plays').textContent()).toBe(plays);
  await page.locator('#startButton').click();
  await expect(page.locator('#gameStatus')).toHaveText('Running · Level 2');
});

test('Brick Breaker restores a paid Continue after reload without spending a Play or Coins', async ({ page }) => {
  await page.goto('/brickbreaker.html');
  await startGame(page);
  await page.waitForTimeout(3300);
  await page.evaluate(() => {
    window.EarnlyCloud={ spendContinue:async()=>({ charged:true, amount:25 }) };
    level=2;resetBricks();bricks[0].alive=false;
    levelBroken=1;totalBroken=46;levelsCleared=1;
    running=true;finishGame();
  });
  await page.getByRole('button',{name:'🪙 Continue · 25 Coins'}).click();
  await expect(page.locator('#startButton')).toHaveText('▶ Play · Level 2');
  const plays=await page.locator('#plays').textContent();
  await page.route('**/cloud.js',route=>route.fulfill({contentType:'application/javascript',body:`
    window.EarnlyCloud={continueReceipt:async()=>({amount:25})};
    window.dispatchEvent(new CustomEvent('earnly-cloud-ready'));
  `}));
  await page.reload();
  await expect(page.locator('dialog[open]')).toContainText('Restore paid Continue');
  // Both the wallet-ready event and the startup timer may request recovery.
  await page.evaluate(()=>recoverContinue());
  await page.getByRole('button',{name:'Restore board'}).click();
  await expect.poll(()=>page.evaluate(()=>({level,levelBroken,totalBroken,levelsCleared,
    firstBrickAlive:bricks[0].alive,waiting:awaitingNextLevel,spent:continueUsed})))
    .toEqual({level:2,levelBroken:1,totalBroken:46,levelsCleared:1,
      firstBrickAlive:false,waiting:true,spent:true});
  expect(await page.locator('#plays').textContent()).toBe(plays);
  await page.locator('#startButton').click();
  await expect(page.locator('#gameStatus')).toHaveText('Running · Level 2');
  expect(await page.evaluate(()=>localStorage.getItem('earnlyBrickPaidContinueV1'))).toBeNull();
});

test('Brick Breaker can quit from the bottom control while paused', async ({ page }) => {
  await page.goto('/brickbreaker.html');
  await startGame(page);
  await expect(page.locator('#brickQuit')).toBeVisible();
  await page.locator('#earnlyPauseButton').click();
  await expect(page.locator('#gameStatus')).toHaveText('Paused');
  await page.locator('#brickQuit').click();
  await page.locator('.earnly-quit-dialog [data-quit]').click();
  await expect(page).toHaveURL(/\/games\.html$/);
  await expect(page.locator('dialog.game-result-dialog')).toHaveCount(0);
});


test('Block Drop held controls cannot survive pause or game over', async ({ page }) => {
  await page.goto('/blockdrop.html');
  await startGame(page);
  await page.waitForTimeout(3300);

  const left = page.locator('#leftButton');
  await left.dispatchEvent('pointerdown', { pointerId:1 });
  await page.waitForTimeout(280);
  await page.locator('#earnlyPauseButton').click();
  await expect(page.locator('#gameStatus')).toHaveText('Paused');
  await page.waitForTimeout(180);
  await page.locator('#earnlyPauseButton').click();
  await expect(page.locator('#gameStatus')).toHaveText('Running');

  await page.evaluate(() => { gameOver(); gameOver(); gameOver(); });
  await expect(page.locator('#gameStatus')).toHaveText('Game Over');
  await expect(page.locator('dialog.game-result-dialog')).toHaveCount(1);
  await page.waitForTimeout(220);
  await expect(page.locator('dialog.game-result-dialog')).toHaveCount(1);
});

test('Safe Cracker awards a bonus lock every fourth clean hit', async ({ page }) => {
  await page.goto('/safecracker.html');
  await startGame(page);
  await page.waitForTimeout(3300);

  const result = await page.evaluate(() => {
    score=3;
    hitStreak=3;
    bestStreak=3;
    newTarget(performance.now());
    for (let step=0; step<roundConfig.tumblers; step++) {
      dialNumber=roundConfig.combination[tumblerStep];
      rotationDir=roundConfig.directions[tumblerStep];
      lastAttemptAt=-Infinity;
      attempt();
      if (pendingStep) {
        loop(holdUntil);
        cancelAnimationFrame(animation);
        animation=null;
      }
    }
    return {
      score,
      hitStreak,
      bestStreak,
      combo:document.getElementById('safeComboLine').textContent
    };
  });

  expect(result.score).toBe(5);
  expect(result.hitStreak).toBe(4);
  expect(result.bestStreak).toBe(4);
  expect(result.combo).toContain('+1 BONUS LOCK');
  await expect(page.locator('#safeCrackerExit')).toBeVisible();
  await expect(page.locator('#earnlyPauseButton')).toBeVisible();
});

test('Coin Catch uses five persistent strikes instead of instant bomb death', async ({ page }) => {
  await page.goto('/coincatch.html');
  await startGame(page);
  await page.waitForTimeout(3300);

  const state = await page.evaluate(() => {
    addMiss(1,'test miss');
    const afterOne=misses;
    addMiss(2,'test bomb');
    const afterBomb=misses;
    return { afterOne, afterBomb, max:MAX_MISSES, running };
  });
  expect(state.max).toBe(5);
  expect(state.afterOne).toBe(1);
  expect(state.afterBomb).toBe(3);
  expect(state.running).toBeTruthy();
  await expect(page.locator('#catchMissHud')).toContainText('3');
  await expect(page.locator('#coinCatchExit')).toBeVisible();

  const source = await (await page.request.get('/coincatch.html')).text();
  expect(source).toContain('let missedCoins=0,missedX=0');
  expect(source).toContain('if(!d.bomb){missedCoins++;missedX+=Math.max(55,Math.min(305,d.x));}');
  expect(source).toContain('if(addMiss(missedCoins,reason))return');
  expect(source).toContain("if(d.bomb){if(addMiss(2,'💣 Bomb caught','bomb'))return;continue}");
  expect(source).not.toContain("if(d.bomb){finish(true);return}");
});

test('Memory Match gives two free mismatches then removes four seconds', async ({ page }) => {
  await page.goto('/memory.html');
  await startGame(page);
  await page.waitForTimeout(3300);

  const state = await page.evaluate(() => {
    mistakes=2;
    timeLeft=50;
    first=null;
    second=null;
    lock=false;
    const a=0;
    const b=cards.findIndex((card,index)=>index!==a && card.icon!==cards[a].icon);
    flip(a);
    flip(b);
    return {
      mistakes,
      timeLeft,
      message:document.getElementById('memoryPenaltyLine').textContent
    };
  });

  expect(state.mistakes).toBe(3);
  expect(state.timeLeft).toBe(46);
  expect(state.message).toContain('−4s');
  await expect(page.locator('#memoryExit')).toBeVisible();
  await expect(page.locator('#earnlyPauseButton')).toBeVisible();
});

test('recent polish stays identical between web and iOS bundles', async ({ page }) => {
  for (const path of ['safecracker.html','coincatch.html','memory.html']) {
    const web = await (await page.request.get('/'+path)).text();
    const ios = await (await page.request.get('/www/'+path)).text();
    expect(ios, path+' iOS copy').toBe(web);
  }
  const webMini = await (await page.request.get('/mini-games.js')).text();
  const iosMini = await (await page.request.get('/www/mini-games.js')).text();
  expect(iosMini).toBe(webMini);
});

test('Merge Rush shows combos danger pressure and reachable controls', async ({ page }) => {
  await page.goto('/mini.html?game=mergeRush');
  await startGame(page);
  await page.waitForTimeout(2500);

  await expect(page.locator('#gameStatus')).toHaveText('Running');
  await expect(page.locator('.merge-callout')).toBeVisible();
  await expect(page.locator('.merge-goal i b')).toHaveCount(1);
  await expect(page.locator('#miniGameExit')).not.toBeVisible();
  await expect(page.locator('#earnlyPauseButton')).toBeVisible();

  const source = await (await page.request.get('/mini-games.js')).text();
  expect(source).toContain("state=game.move(dir)");
  expect(source).toContain("Only targets score");
  expect(source).toContain("Board almost full — make space!");
  expect(source).toContain("Targets cleared:");
});

test('Merge Rush web and iOS copies stay in sync', async ({ page }) => {
  const webJs = await (await page.request.get('/mini-games.js')).text();
  const iosJs = await (await page.request.get('/www/mini-games.js')).text();
  const webHtml = await (await page.request.get('/mini.html')).text();
  const iosHtml = await (await page.request.get('/www/mini.html')).text();
  expect(iosJs).toBe(webJs);
  expect(iosHtml).toBe(webHtml);
  expect(webHtml).toContain('.merge-callout.danger');
  expect(webHtml).toContain('body.mini-mergeRush.game-active #miniGameExit');
});

test('retired Block Grid links redirect to Neon Drift without consuming a play', async ({ page }) => {
  await page.goto('/mini.html?game=blockGrid');
  await expect(page).toHaveURL(/neondrift.html/);
  await expect(page.locator('#plays')).toHaveText('3');
  await expect(page.locator('#gameStatus')).toHaveText('Ready');
});

test('Color Match teaches the rule and scores the actual ink color', async ({ page }) => {
  await page.goto('/colormatch.html');
  await expect(page.locator('.color-example')).toContainText('RED');
  await expect(page.locator('.color-example')).toContainText('tap BLUE');
  await expect(page.locator('.color-rule')).toContainText('COLOR YOU SEE');

  await startGame(page);
  await page.waitForTimeout(3300);
  await expect(page.locator('#gameStatus')).toHaveText('Running');
  await expect(page.locator('.color-example')).toBeHidden();

  const correctAnswer = await page.evaluate(() => answer);
  await page.locator('.color-choice[data-color="' + correctAnswer + '"]').click();
  await expect(page.locator('#score')).toHaveText('1');
  await expect(page.locator('#colorFeedback')).toContainText('Correct');

  await page.waitForFunction(()=>!answerLocked);
  const nextAnswer = await page.evaluate(() => answer);
  const wrongChoice = await page.locator('.color-choice').evaluateAll((buttons, expected) => {
    const match = buttons.find(button => button.dataset.color !== expected);
    return match?.dataset.color || '';
  }, nextAnswer);
  expect(wrongChoice).toBeTruthy();
  await page.locator('.color-choice[data-color="' + wrongChoice + '"]').click();
  await expect(page.locator('#streak')).toHaveText('0');
  await expect(page.locator('#colorFeedback')).toContainText('Ink was ' + nextAnswer);
});

test('Color Match keeps quit pause and iOS interaction parity', async ({ page }) => {
  const web = await (await page.request.get('/colormatch.html')).text();
  const ios = await (await page.request.get('/www/colormatch.html')).text();
  expect(ios).toBe(web);
  expect(web).toContain('id="colorMatchExit"');
  expect(web).toContain('id="colorFeedback"');
  expect(web).toContain("b.dataset.color=name");
  expect(web).toContain("Arcade.isProtectedGameControlTarget(e.target)");

  await page.goto('/colormatch.html');
  await startGame(page);
  await page.waitForTimeout(3300);
  await expect(page.locator('#colorMatchExit')).toBeVisible();
  await expect(page.locator('#colorMatchExit')).toHaveAttribute('href','games.html');
  await expect(page.locator('#earnlyPauseButton')).toBeVisible();
  await expect(page.locator('body')).toHaveClass(/earnly-gameplay-locked/);

  await page.locator('#earnlyPauseButton').click();
  await expect(page.locator('#gameStatus')).toHaveText('Paused');
  await expect(page.locator('#colorMatchExit')).toBeVisible();
  await page.locator('#earnlyPauseButton').click();
  await expect(page.locator('#gameStatus')).toHaveText('Running');
});

test('Block Drop ready screen stays compact and board-forward on iPhone', async ({ page }, testInfo) => {
  await page.goto('/blockdrop.html');
  if (!testInfo.project.use.hasTouch) return;

  await expect(page.locator('#blockDropBoardStart')).toBeVisible();
  await expect(page.locator('.blockdrop-quick-tip')).toBeVisible();
  await expect(page.locator('#startButton')).toBeHidden();
  await expect(page.locator('.game-start-summary')).toBeHidden();
  await expect(page.locator('.game-guide-strip')).toBeHidden();
  await expect(page.locator('.game-guide-more summary')).toBeVisible();
  await expect(page.locator('.game-guide-more')).not.toHaveAttribute('open', '');
  await expect(page.locator('.game-guide-overlay')).toBeHidden();
  await expect(page.locator('#blockDropExit')).toBeHidden();
  await expect(page.locator('#earnlyCompactLeaderboard')).toBeVisible();

  const layout = await page.evaluate(() => {
    const card = document.querySelector('#earnlyCompactLeaderboard')?.getBoundingClientRect();
    const board = document.querySelector('#game')?.getBoundingClientRect();
    const tickerStyle = getComputedStyle(document.querySelector('#earnlyCompactLeaderboard .compact-leaderboard-ticker'));
    return {
      cardHeight: card?.height || 0,
      boardTop: board?.top || Infinity,
      viewportHeight: innerHeight,
      ticker: tickerStyle.display
    };
  });
  expect(layout.cardHeight).toBeLessThan(50);
  expect(layout.boardTop).toBeLessThan(layout.viewportHeight * 0.75);
  expect(layout.ticker).toBe('block');
});

test('Block Drop wall and floor kicks keep rotations playable at edges', async ({ page }) => {
  await page.goto('/blockdrop.html');
  await startGame(page);
  await page.waitForTimeout(3300);

  const result = await page.evaluate(() => {
    createBoard();

    currentPiece = [[1],[1],[1],[1]];
    pieceX = 9;
    pieceY = 4;
    const rightOk = rotatePiece();
    const right = { ok:rightOk, x:pieceX, y:pieceY, width:currentPiece[0].length, height:currentPiece.length };

    currentPiece = [[1,1,1,1]];
    pieceX = 3;
    pieceY = 19;
    const floorOk = rotatePiece();
    const floor = { ok:floorOk, x:pieceX, y:pieceY, width:currentPiece[0].length, height:currentPiece.length };

    return { right, floor };
  });

  expect(result.right.ok).toBeTruthy();
  expect(result.right.width).toBe(4);
  expect(result.right.x).toBeLessThanOrEqual(6);
  expect(result.floor.ok).toBeTruthy();
  expect(result.floor.height).toBe(4);
  expect(result.floor.y).toBeLessThanOrEqual(16);
});

test('Block Drop keeps quit pause previews and scroll lock usable on iPhone', async ({ page }, testInfo) => {
  await page.goto('/blockdrop.html');
  await expect(page.locator('#nextPiece')).toBeVisible();
  await expect(page.locator('#thenPiece')).toBeVisible();
  await expect(page.locator('.blockdrop-preview').nth(1)).toContainText('After');
  await startGame(page);
  await page.waitForTimeout(3300);

  await expect(page.locator('#gameStatus')).toHaveText('Running');
  await expect(page.locator('#blockDropExit')).toBeVisible();
  await expect(page.locator('#blockDropExit')).toHaveAttribute('href','games.html');
  await expect(page.locator('#earnlyPauseButton')).toBeVisible();
  await expect(page.locator('body')).toHaveClass(/earnly-gameplay-locked/);

  if(testInfo.project.use.hasTouch){
  const layout=await page.evaluate(()=>{
    const controls=document.querySelector('.blockdrop-controls').getBoundingClientRect();
    const pause=document.querySelector('#earnlyPauseButton').getBoundingClientRect();
    const quit=document.querySelector('#blockDropExit').getBoundingClientRect();
    return {controlsBottom:controls.bottom,pauseTop:pause.top,quitTop:quit.top,
      pauseBottom:pause.bottom,quitBottom:quit.bottom,viewport:innerHeight};
  });
  expect(layout.pauseTop).toBeGreaterThanOrEqual(layout.controlsBottom-2);
  expect(Math.abs(layout.pauseTop-layout.quitTop)).toBeLessThan(3);
  expect(layout.pauseBottom).toBeLessThanOrEqual(layout.viewport+2);
  expect(layout.quitBottom).toBeLessThanOrEqual(layout.viewport+2);
  }

  await page.locator('#earnlyPauseButton').click();
  await expect(page.locator('#gameStatus')).toHaveText('Paused');
  await expect(page.locator('#blockDropExit')).toBeVisible();
  await expect(page.locator('body')).toHaveClass(/earnly-gameplay-locked/);

  await page.locator('#earnlyPauseButton').click();
  await expect(page.locator('#gameStatus')).toHaveText('Running');
});

test('Block Drop web and iOS copies keep the same interaction contract', async ({ page }) => {
  const web = await (await page.request.get('/blockdrop.html')).text();
  const ios = await (await page.request.get('/www/blockdrop.html')).text();
  for (const source of [web, ios]) {
    expect(source).toContain('blockdrop-exit');
    expect(source).toContain('drawGhostBlock');
    expect(source).toContain('const kickYs = [0,-1,-2,-3]');
    expect(source).toContain('Tap to Start Block Drop');
    expect(source).toContain('Arcade.isProtectedGameControlTarget(event.target)');
  }
});

test('Traffic Escape and Brick Breaker hide live rankings during phone play', async ({ page }) => {
  for (const url of ['/brickbreaker.html', '/mini.html?game=trafficEscape']) {
    await page.goto(url);
    const podium = page.locator('#earnlyCompactLeaderboard');
    await expect(podium).toBeVisible();
    await expect(page.locator('.compact-leaderboard-record-chip')).toBeHidden();
    await page.evaluate(() => document.body.classList.add('game-active'));
    await expect(podium).toHaveClass(/during-game-compact/);
    if (url.includes('trafficEscape')) {
      await expect(podium).toBeHidden();
      await page.evaluate(() => document.body.classList.remove('game-active'));
      await expect(podium).toBeVisible();
      continue;
    }
    const compactPhone = await page.evaluate(() => matchMedia('(max-width:600px) and (orientation:portrait)').matches);
    if (compactPhone) await expect(podium).toBeHidden();
    else {
      await expect(podium).toBeVisible();
      await expect(podium.locator('.compact-leaderboard-ticker')).toBeVisible();
    }
    await page.evaluate(() => document.body.classList.remove('game-active'));
    await expect(podium).toBeVisible();
    await expect(page.locator('.compact-leaderboard-record-chip')).toBeHidden();
    const layout = await page.evaluate(() => {
      const card = document.querySelector('#earnlyCompactLeaderboard').getBoundingClientRect();
      const board = document.querySelector('canvas#game, #surface')?.getBoundingClientRect();
      return { cardBottom:card.bottom, boardTop:board?.top ?? Infinity };
    });
    expect(layout.cardBottom).toBeLessThanOrEqual(layout.boardTop);
  }
});


test('result popup supports accurate failure badges', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => {
    localStorage.setItem('arcadeOnboardingSeen','1');
    Arcade.gameResult({
      icon:'💰',
      title:'Boom! Run Over',
      badgeText:'💥 BOMB HIT',
      scoreLabel:'Coins Caught',
      score:11,
      coins:1,
      result:{xpAward:10,newBest:false},
      playsLeft:0,
      game:null
    });
  });
  await expect(page.locator('.result-badge')).toHaveText('💥 BOMB HIT');
});

test('disabled result actions stay readable on mobile', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => {
    localStorage.setItem('arcadeOnboardingSeen','1');
    Arcade.gameResult({
      icon:'🎮',
      title:'Test Run Over',
      scoreLabel:'Score',
      score:1,
      coins:0,
      result:{xpAward:10},
      playsLeft:0,
      game:null
    });
  });
  const disabled = page.locator('.game-result-dialog .result-actions button:disabled');
  await expect(disabled).toBeVisible();
  await expect(disabled).toHaveCSS('opacity','1');
  await expect(disabled).toHaveCSS('color','rgb(203, 213, 225)');
});

test('driving games hide mobile navigation during live play', async ({ page }) => {
  const width = page.viewportSize()?.width || 1280;
  test.skip(width >= 700, 'Mobile-only gameplay chrome check');

  const time=new Date('2026-10-05T12:00:00Z');await page.clock.install({time});await page.clock.pauseAt(time);
  await page.goto('/lanerunner.html');
  await startGame(page);
  await page.clock.runFor(3300);
  await expect(page.locator('#gameStatus')).toHaveClass(/running/);
  await expect(page.locator('#laneControlZone')).toBeVisible();
  await expect(page.locator('#arcadeBottomNav')).toBeHidden();

  await page.goto('/neondrift.html');
  await startGame(page);
  await page.clock.runFor(3300);
  await expect(page.locator('#gameStatus')).toHaveClass(/running/);
  await expect(page.locator('#game')).toBeVisible();
  await expect(page.locator('#arcadeBottomNav')).toBeHidden();
});


test('arcade gameplay still loads when the cloud CDN is unavailable', async ({ page }) => {
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.route('https://cdn.jsdelivr.net/**', route => route.abort());

  await page.goto('/lanerunner.html');
  await expect(page.locator('#game')).toBeVisible();
  await expect(page.locator('#startButton')).toHaveCount(1);

  await startGame(page);
  await page.waitForTimeout(3300);

  await expect(page.locator('#gameStatus')).toHaveText('Running');
  await expect(page.locator('#game')).toBeVisible();
  expect(errors).toEqual([]);
});

const resultPopupGames = [
    ['snake.html','Snake'],
    ['blockdrop.html','Block Drop'],
    ['brickbreaker.html','Brick Breaker'],

    ['junglehopper.html','Jungle Hopper'],
    ['towerstack.html','Tower Stack'],
    ['safecracker.html','Safe Cracker'],
    ['taprush.html','Tap Rush'],
    ['memory.html','Memory Match'],
    ['coincatch.html','Coin Catch'],
    ['colormatch.html','Color Match'],
    ['lanerunner.html','Lane Runner'],
    ['paddlerally.html','Paddle Rally']
  ];
for (const [path,name] of resultPopupGames) {
  test(name + ' exposes a result popup contract', async ({ page }) => {
    await page.goto('/'+path);
    const start = page.locator('#startButton');
    await expect(start, name+' start control').toHaveCount(1);
    if (path === 'taprush.html') {
      await expect(start).toBeVisible();
      await start.click();
      await expect(page.locator('#gameStatus')).toHaveText('Running');
    }
    await expect(page.locator('#gameStatus'), name+' status').toBeVisible();
    const source = await page.locator('body').evaluate(async () => (await Promise.all(
      [...document.scripts].map(s => s.getAttribute('src')?.startsWith('taprush-page.js?')
        ? fetch(s.src).then(response => response.text())
        : s.textContent || '')
    )).join('\n'));
    expect(source, name+' must use shared result popup').toContain('Arcade.gameResult');
    expect(source, name+' must record a result').toContain('Arcade.recordResult');
    expect(source, name+' must award through Arcade').toContain('Arcade.earn');
    expect(source, name+' must show time played').toContain('Time played:');
  });
}


test('game catalog search filters cleanly and recovers', async ({ page }) => {
  await page.goto('/games.html');
  const search = page.locator('#gameSearch');
  await expect(search).toBeVisible();

  await page.locator('#gameFilterToggle').click();
  await page.locator('#gameFilters [data-filter="quick"]').click();
  await expect(page.locator('#games')).not.toContainText('Snake');
  await search.fill('snake');
  await expect(page.locator('#gameFilters [data-filter="all"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#games .game-card')).toHaveCount(1);
  await expect(page.locator('#games .game-card')).toContainText('Snake');

  await search.fill('definitely-not-a-game');
  await expect(page.locator('#games .game-card')).toHaveCount(0);
  await expect(page.locator('#games .game-browser-empty')).toContainText('No games found');

  await search.fill('');
  await expect(page.locator('#games .game-card').first()).toBeVisible();
});


test('game start screen explains plays reward and controls before play', async ({ page }) => {
  await page.goto('/snake.html');
  const summary = page.locator('.game-start-summary');
  if (await page.evaluate(() => matchMedia('(max-width:699px)').matches)) {
    await expect(summary).toBeHidden();
    await expect(page.locator('.snake-stats')).toContainText('Plays');
    await expect(page.locator('.snake-quick-tip')).toContainText('Swipe anywhere');
    await page.locator('.game-guide-more summary').click();
    await expect(page.locator('.game-guide-more')).toContainText('Up to 100 Coins per run');
  } else {
    await expect(summary).toBeVisible();
    await expect(summary.locator('.game-start-plays')).toContainText('play');
    await expect(summary.locator('.game-start-reward')).toContainText('Coin');
    await expect(summary.locator('.game-start-control')).toContainText('Steer');
  }
  await expect(page.locator('#startButton')).toHaveCount(1);
});

test('Memory Match shows the current clear reward', async ({ page }) => {
  await page.goto('/memory.html');
  await expect(page.locator('#memoryRewardHud')).toBeVisible();
  await expect(page.locator('#memoryRewardHud')).toContainText('Clear Reward');
  await expect(page.locator('#rewardPreview')).toHaveText(String(await page.evaluate(()=>Arcade.gameReward('memory',8))));
});

test('mini games surface the live run reward clearly', async ({ page }) => {
  await page.goto('/mini.html?game=shapeFit');
  const pill = page.locator('#runRewardPill');
  await expect(pill).toBeVisible();
  await expect(pill).toContainText('Run Reward');
  await expect(page.locator('#rewardPreview')).toHaveText('0');
});

test('pre-game summary gets out of the way once gameplay starts', async ({ page }) => {
  await page.goto('/coincatch.html');
  const summary = page.locator('.game-start-summary');
  await expect(summary).toBeVisible();

  await startGame(page);
  await page.waitForTimeout(3300);

  await expect(page.locator('body')).toHaveClass(/game-active/);
  await expect(summary).toBeHidden();
  await expect(page.locator('.catch-board-wrap')).toBeVisible();
});

test('Block Drop speeds up and deep runs keep earning XP', async ({ page }) => {
  await page.goto('/blockdrop.html');
  const timing = await page.evaluate(() => {
    lines = 0;
    const start = dropDelayMs();
    lines = 6;
    const mid = dropDelayMs();
    lines = 20;
    const late = dropDelayMs();
    return { start, mid, late };
  });
  expect(timing.start).toBe(600);
  expect(timing.mid).toBeLessThan(timing.start);
  expect(timing.late).toBeLessThan(timing.mid);
  expect(timing.late).toBeGreaterThanOrEqual(220);

  const xp = await page.evaluate(() => {
    localStorage.clear();
    const strong = Arcade.recordResult('blockDrop', 6);
    const elite = Arcade.recordResult('blockDrop', 16);
    return { strong:strong.performanceXP, elite:elite.performanceXP };
  });
  expect(xp.strong).toBe(10);
  expect(xp.elite).toBe(30);
});

test('Block Drop and Color Match expose live run rewards', async ({ page }) => {
  await page.goto('/blockdrop.html');
  await expect(page.locator('#runRewardPill')).toBeVisible();
  await expect(page.locator('#rewardPreview')).toHaveText('0');
  expect(await page.evaluate(() => rewardForLines(3))).toBe(9);
  expect(await page.evaluate(() => rewardForLines(9))).toBe(32);

  await page.goto('/colormatch.html');
  await expect(page.locator('#runRewardPill')).toContainText('Run Reward');
  await expect(page.locator('#rewardPreview')).toHaveText('0');
  expect(await page.evaluate(() => rewardFor(4))).toBe(4);
  expect(await page.evaluate(() => rewardFor(15))).toBe(20);
});

test('Coin Catch reward curve lasts into deep runs and awards performance XP', async ({ page }) => {
  await page.goto('/coincatch.html');
  expect(await page.evaluate(() => rewardFor(5))).toBe(0);
  expect(await page.evaluate(() => rewardFor(6))).toBe(4);
  expect(await page.evaluate(() => rewardFor(11))).toBe(4);
  expect(await page.evaluate(() => rewardFor(75))).toBe(28);
  expect(await page.evaluate(() => rewardFor(150))).toBe(60);
  expect(await page.evaluate(() => rewardFor(227))).toBe(88);
  expect(await page.evaluate(() => rewardFor(264))).toBe(100);

  const xp = await page.evaluate(() => {
    localStorage.clear();
    const strong = Arcade.recordResult('coinCatch', 227);
    const elite = Arcade.recordResult('coinCatch', 350);
    return { strong:strong.performanceXP, elite:elite.performanceXP };
  });
  expect(xp.strong).toBe(20);
  expect(xp.elite).toBe(30);
});

test('Coin Catch keeps live instructions visible long enough to read', async ({ page }) => {
  await page.goto('/coincatch.html');
  await page.evaluate(() => localStorage.setItem('arcadeOnboardingSeen', '1'));
  await page.reload();
  await startGame(page);
  await expect(page.locator('#gameStatus')).toHaveText('Running', { timeout: 5000 });

  const tip = page.locator('#catchLiveTip');
  await expect(tip).toBeVisible();
  await expect(tip).toContainText('Swipe anywhere');
  await expect(tip).toContainText('Catch coins');
  await expect(tip).toContainText('Avoid bombs');

  const pause = page.locator('.earnly-pause-button');
  if (await pause.isVisible()) {
    const pauseBox = await pause.boundingBox();
    const tipBox = await tip.boundingBox();
    expect(pauseBox).not.toBeNull();
    expect(tipBox).not.toBeNull();
    // The phone pause control is docked at the bottom; on wider screens it
    // can still sit in the header. Either way, instructions must not cover it.
    const separated = tipBox.y + tipBox.height + 6 <= pauseBox.y ||
      pauseBox.y + pauseBox.height + 6 <= tipBox.y ||
      tipBox.x + tipBox.width + 6 <= pauseBox.x ||
      pauseBox.x + pauseBox.width + 6 <= tipBox.x;
    expect(separated).toBe(true);
  }
});

test('Coin Catch accepts drag input at the very bottom of the screen', async ({ page }) => {
  await page.goto('/coincatch.html');
  await page.evaluate(() => localStorage.setItem('arcadeOnboardingSeen', '1'));
  await page.reload();
  await startGame(page);
  await page.waitForTimeout(3300);

  const result = await page.evaluate(() => {
    const before = basket.x;
    const y = window.innerHeight - 8;
    const base = { pointerId:77, pointerType:'touch', isPrimary:true, bubbles:true, cancelable:true, clientY:y };
    document.body.dispatchEvent(new PointerEvent('pointerdown', { ...base, clientX:120 }));
    document.body.dispatchEvent(new PointerEvent('pointermove', { ...base, clientX:240 }));
    document.body.dispatchEvent(new PointerEvent('pointerup', { ...base, clientX:240 }));
    const nav = document.getElementById('arcadeBottomNav');
    return {
      before,
      after:basket.x,
      navDisplay:nav ? getComputedStyle(nav).display : 'missing'
    };
  });

  expect(result.after).toBeGreaterThan(result.before);
  expect(result.navDisplay).toBe('none');
});

test('Coin Catch HUD stays inside the board and shows live run rewards', async ({ page }) => {
  await page.goto('/coincatch.html');
  await startGame(page);
  await page.waitForTimeout(3300);

  const board = await page.locator('.catch-board-wrap').boundingBox();
  expect(board).not.toBeNull();

  for (const selector of ['.catch-hud-left','.catch-hud-center','.catch-hud-right','#earnedHud']) {
    const box = await page.locator(selector).boundingBox();
    expect(box, selector + ' should render').not.toBeNull();
    expect(box.x, selector + ' left edge').toBeGreaterThanOrEqual(board.x - 1);
    expect(box.x + box.width, selector + ' right edge').toBeLessThanOrEqual(board.x + board.width + 1);
    expect(box.y, selector + ' top edge').toBeGreaterThanOrEqual(board.y - 1);
    expect(box.y + box.height, selector + ' bottom edge').toBeLessThanOrEqual(board.y + board.height + 1);
  }

  await expect(page.locator('#earnedHud')).toContainText('Arcade Coins');
  const viewportWidth = page.viewportSize()?.width || 1280;
  if (viewportWidth < 700) {
    const hudBoxes = await page.locator('.catch-hud').evaluateAll(nodes =>
      nodes.map(node => {
        const r = node.getBoundingClientRect();
        return { left:r.left, right:r.right };
      }).sort((a,b) => a.left - b.left)
    );
    expect(hudBoxes).toHaveLength(3);
    for (let i = 1; i < hudBoxes.length; i++) {
      expect(hudBoxes[i].left, 'mobile Coin Catch HUD cards should not overlap').toBeGreaterThanOrEqual(hudBoxes[i - 1].right + 2);
    }
  }

  const levelBannerInsideBoard = await page.locator('#levelBanner').evaluate(
    node => node.parentElement?.classList.contains('catch-board-wrap')
  );
  expect(levelBannerInsideBoard).toBeTruthy();
});


test('account page exposes clear cloud sync status', async ({ page }) => {
  await page.goto('/account.html');
  await expect(page.locator('#cloudLiveStatus')).toHaveCount(1);
  await page.evaluate(() => {
    localStorage.setItem('arcadeLastCloudSave', new Date().toISOString());
    localStorage.removeItem('arcadeCloudSyncError');
    localStorage.removeItem('arcadeCloudConflict');
  });
  await page.reload();
  await expect(page.locator('#cloudLiveStatus')).toHaveCount(1);
});


test('cloud reward sync uses a shared in-flight request', async ({ page }) => {
  const response = await page.request.get('/cloud.js');
  expect(response.ok()).toBeTruthy();
  const source = await response.text();
  expect(source).toContain('if (rewardSyncPromise) return rewardSyncPromise');
  expect(source).toContain('rewardSyncPromise = (async () =>');
  expect(source).toContain('rewardSyncPromise = null');
});


test('manual cloud saves guard newer remote revisions', async ({ page }) => {
  const cloudResponse = await page.request.get('/cloud.js');
  const cloudSource = await cloudResponse.text();
  expect(cloudSource).toContain("error.code = 'EARNLY_CLOUD_CONFLICT'");
  expect(cloudSource).toContain('if (!options.skipConflictCheck)');
  expect(cloudSource).toContain('skipConflictCheck:true');

  const accountResponse = await page.request.get('/account.html');
  const accountSource = await accountResponse.text();
  expect(accountSource).toContain('saveThisDeviceToCloud(forceReplace = false)');
  expect(accountSource).toContain('skipConflictCheck:forceReplace');
  expect(accountSource).toContain('saveThisDeviceToCloud(true)');
});


test('cloud sync retains offline changes and retries transient failures', async ({ page }) => {
  const response = await page.request.get('/cloud.js');
  expect(response.ok()).toBeTruthy();
  const source = await response.text();
  expect(source).toContain("localStorage.setItem('arcadeCloudOfflinePending'");
  expect(source).toContain("localStorage.removeItem('arcadeCloudOfflinePending')");
  expect(source).toContain("function scheduleRetry(reason = 'retry')");
  expect(source).toContain('MAX_RETRY_DELAY = 60000');
  expect(source).toContain("scheduleAutoSync('online', 300)");
});


test('Bounce Run exposes progressive run feedback', async ({ page }) => {
  const response = await page.request.get('/mini-games.js');
  expect(response.ok()).toBeTruthy();
  const source = await response.text();
  expect(source).toContain("CLEAR STREAK");
  expect(source).toContain("Best clear combo:");
  expect(source).toContain("5 clears = level up");
  expect(source).toContain("Math.ceil((readyUntil-performance.now())/650)");
});


test('Bounce Run keeps level-up feedback', async ({ request }) => {
  const response = await request.get('/mini-games.js');
  expect(response.ok()).toBeTruthy();
  const source = await response.text();
  expect(source).toContain("levelFlashText='LEVEL '");
  expect(source).toContain("ctx.fillText('NEW STRETCH · KEEP ROLLING'");
  // Actual rolling, track motion and reduced motion are exercised in
  // bounce-run.spec.js rather than locking this copy check to old math.
});


test('Shape Fit always renders exactly one valid matching choice', async ({ page }) => {
  await page.goto('/mini.html?game=shapeFit');
  await page.evaluate(() => localStorage.setItem('arcadeOnboardingSeen','1'));
  await page.reload();
  await startGame(page);
  await page.waitForTimeout(2500);

  const targetBase = await page.locator('.fit-shape').getAttribute('data-base');
  expect(targetBase).toBeTruthy();
  await expect(page.locator('.fit-answer[data-base="' + targetBase + '"]')).toHaveCount(1);
});

test('Shape Fit exposes urgency and stage feedback', async ({ page }) => {
  const jsResponse = await page.request.get('/mini-games.js');
  const source = await jsResponse.text();
  expect(source).toContain("title.classList.toggle('urgent',timeLeft<=1800)");
  expect(source).toContain("if(lastStage&&current.stage!==lastStage)Arcade.feedback('perfect')");
  expect(source).toContain("wrap.classList.add('fit-success')");
  expect(source).toContain("wrap.classList.add('fit-miss')");

  const htmlResponse = await page.request.get('/mini.html');
  const html = await htmlResponse.text();
  expect(html).toContain('.fit-clock');
  expect(html).toContain('.fit-title.urgent');
});


test('Traffic Escape keeps fast-road feedback without revealing the safe car', async ({ page }) => {
  const source = await (await page.request.get('/traffic-escape-game.js')).text();
  expect(source).toContain('Fast road');
  expect(source).toContain("'⚡ Fast roads: '+s.fastClears");
  expect(source).toContain("'🏁 Best road: '");
  expect(source).not.toContain('clear-path');
  const engine = await (await page.request.get('/traffic-escape-engine.js')).text();
  expect(engine).toContain('LIMITS=[16,14,12,10,9,8,7]');
  expect(engine).toContain('dependencyDepth(board)<MIN_DEPTH[district]');
  expect(engine).toContain('maxOpen=district>=4?1:2');
});


test('arcade-wide reliability cleanup stays guarded', async ({ page }) => {
  const arcade = await (await page.request.get('/arcade.js')).text();
  expect(arcade).not.toContain("if (!paused) return;\n      if (event.target === button");
  expect(arcade).toContain("window.addEventListener('earnly-data-change', syncStartSummary)");

  const memory = await (await page.request.get('/memory.html')).text();
  expect(memory).toContain("function finishGame(){\n      if(!running)return;");

  const css = await (await page.request.get('/arcade.css')).text();
  expect(css).toContain(".game-search-wrap input{width:100%;min-width:0;border:0;outline:0;background:transparent;color:#f8fafc;font:inherit;font-size:16px");
});


test('new player flow keeps plays and results consistent', async ({ page }) => {
  await page.goto('/games.html');
  await page.evaluate(() => {
    localStorage.clear();
    const d=new Date();
    const day=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    localStorage.setItem('arcadePlayDay', day);
  });
  await page.reload();

  await expect(page.locator('#games')).toBeVisible();
  await page.goto('/mini.html?game=shapeFit');
  await expect(page.locator('#plays')).toHaveText('3');

  await startGame(page);
  await page.waitForTimeout(120);
  expect(await page.evaluate(() => Arcade.remaining('shapeFit'))).toBe(2);
  await expect(page.locator('#plays')).toHaveText('2');

  await page.evaluate(() => {
    Arcade.gameResult({
      icon:'🔷', title:'Shape Fit', scoreLabel:'Score', score:4,
      best:'4 points', coins:1, result:{xpAward:10}, playsLeft:Arcade.remaining('shapeFit'),
      game:'shapeFit', extra:['⏱️ Time played: 5s']
    });
  });
  const result = page.locator('dialog.game-result-dialog');
  await expect(result).toBeVisible();
  await expect(result).toContainText('Coins Earned');
  await expect(result).toContainText('XP Earned');
  await expect(result).toContainText('Time played: 5s');

  await page.reload();
  expect(await page.evaluate(() => Arcade.remaining('shapeFit'))).toBe(2);
  await expect(page.locator('#plays')).toHaveText('2');
});

test('out-of-plays flow offers rewarded plays without spending coins', async ({ page }) => {
  await page.goto('/mini.html?game=shapeFit');
  await page.evaluate(() => {
    const d=new Date();
    const day=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    localStorage.setItem('arcadePlayDay', day);
    localStorage.setItem('shapeFitGamesPlayed', '3');
    localStorage.setItem('shapeFitBonusPlays', '0');
    localStorage.setItem('shapeFitPlayAdUnlocks', '0');
  });
  await page.reload();
  expect(await page.evaluate(() => Arcade.remaining('shapeFit'))).toBe(0);
  await startGame(page);
  const outDialog=page.locator('dialog');
  await expect(outDialog).toContainText('One more run?');
  await expect(outDialog).toContainText('Website video ads aren’t available yet');
  await expect(outDialog.getByRole('button', { name:'▶ Neon Slice · Unlimited free play' })).toBeVisible();
  await expect(outDialog.getByRole('button', { name:/Watch ad.*Play Again/i })).toHaveCount(0);
  await expect(outDialog.getByRole('button', { name:'Choose Another Game' })).toBeVisible();
  await expect(outDialog).not.toContainText(/spend .*coin/i);
});


test('first visit starts with games and optional help without a blocking walkthrough', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await page.waitForTimeout(650);
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page.locator('.home-primary-play')).toBeVisible();
  await page.locator('#howEarnlyWorks').click();
  await expect(page.locator('dialog.onboarding-dialog')).toContainText('How Earnly Works');
  await page.locator('dialog').getByRole('button', {name:'Close',exact:true}).click();
  await page.locator('.home-primary-play').click();
  await expect(page).toHaveURL(/games\.html$/);
});

test('first completed run explains Coins and XP once', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('arcadeOnboardingSeen','1');
  });
  await page.reload();

  await page.evaluate(() => {
    const result = Arcade.recordResult('tapRush', 7);
    Arcade.gameResult({
      icon:'🎯',
      title:'Tap Rush Complete',
      scoreLabel:'Hits',
      score:7,
      coins:3,
      result,
      playsLeft:2,
      game:'tapRush'
    });
  });

  const dialog = page.locator('dialog.game-result-dialog');
  await expect(dialog).toBeVisible();
  await expect(dialog.locator('.result-first-run')).toContainText('First run complete');
  await expect(dialog.locator('.result-first-run')).toContainText('🪙 +3 Coins = game rewards');
  await expect(dialog.locator('.result-first-run')).toContainText('XP = level progress');
  expect(await page.evaluate(() => localStorage.getItem('arcadeFirstRunExplained'))).toBe('1');

  await page.evaluate(() => {
    document.querySelector('dialog')?.close();
    const result = Arcade.recordResult('tapRush', 8);
    Arcade.gameResult({
      icon:'🎯',
      title:'Tap Rush Complete',
      scoreLabel:'Hits',
      score:8,
      coins:3,
      result,
      playsLeft:1,
      game:'tapRush'
    });
  });
  await expect(page.locator('dialog.game-result-dialog')).toBeVisible();
  await expect(page.locator('.result-first-run')).toHaveCount(0);
});

test('one-more-run gate grants exactly one play then returns control', async ({ page }) => {
  await page.addInitScript(() => { window.EarnlyNativeAds = { isNative:true, showRewarded:async () => ({earned:true}) }; });
  await page.goto('/mini.html?game=shapeFit');
  await page.evaluate(() => {
    const d = new Date();
    const day = d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    localStorage.setItem('arcadePlayDay', day);
    localStorage.setItem('shapeFitGamesPlayed', '3');
    localStorage.setItem('shapeFitBonusPlays', '0');
    localStorage.setItem('shapeFitPlayAdUnlocks', '0');
  });
  await page.reload();

  await startGame(page);
  const gate = page.locator('dialog');
  await expect(gate).toContainText('One more run?');
  await gate.getByRole('button', { name:/Watch ad.*Play Again/i }).click();
  await expect.poll(
    () => page.evaluate(() => Arcade.playAdStatus('shapeFit').used),
    { timeout: 8000 }
  ).toBe(1);
  expect(await page.evaluate(() => Number(localStorage.getItem('shapeFitBonusPlays') || 0))).toBe(1);
  await expect(page.locator('dialog.reward-ad-dialog')).toBeHidden({ timeout: 8000 });
  await expect.poll(
    () => page.evaluate(() => Number(localStorage.getItem('shapeFitGamesPlayed') || 0)),
    { timeout: 5000 }
  ).toBe(4);
  expect(await page.evaluate(() => Arcade.remaining('shapeFit'))).toBe(0);
});

test('account cloud flow exposes offline and restore safeguards', async ({ page }) => {
  const cloud = await (await page.request.get('/cloud.js')).text();
  expect(cloud).toContain("new CustomEvent('earnly-cloud-syncing'");
  expect(cloud).toContain("try { await syncServerRewards(); } catch {}");
  expect(cloud).toContain("localStorage.setItem('arcadeCloudOfflinePending'");

  const account = await (await page.request.get('/account.html')).text();
  expect(account).toContain("localStorage.getItem('arcadeServerRewardError')");
  expect(account).toContain("localStorage.getItem('arcadeCloudOfflinePending')");
  expect(account).toContain("if (navigator.onLine) {");
  expect(account).toContain("Your progress is safe on this device and will sync automatically when you reconnect.");
  expect(account).toContain("earnly-cloud-syncing");
});


test('multi-device saves recheck cloud revision before writes', async ({ page }) => {
  const cloud = await (await page.request.get('/cloud.js')).text();
  expect(cloud).toContain('function cloudRevisionMatches(remote');
  expect(cloud).toContain('function markCloudConflict(remote');
  expect(cloud).toContain('const latestRemote = await cloudSaveInfo();');
  expect(cloud).toContain("skipped:'newer-cloud-save-before-write'");
  expect(cloud).toContain("error.code = 'EARNLY_CLOUD_CONFLICT'");
});


test('offline cloud progress has an explicit recovery lifecycle', async ({ page }) => {
  const cloud = await (await page.request.get('/cloud.js')).text();
  expect(cloud).toContain("new CustomEvent('earnly-cloud-offline-pending'");
  expect(cloud).toContain("const recoveredOffline = !!localStorage.getItem('arcadeCloudOfflinePending')");
  expect(cloud).toContain("new CustomEvent('earnly-cloud-recovered'");
  expect(cloud).toContain("localStorage.removeItem('arcadeCloudOfflinePending')");

  const account = await (await page.request.get('/account.html')).text();
  expect(account).toContain("earnly-cloud-offline-pending");
  expect(account).toContain("📴 Offline · progress waiting to sync");
  expect(account).toContain("earnly-cloud-recovered");
  expect(account).toContain("☁️ Offline progress synced");
});


test('Home resets restored scroll and clears the fixed bottom nav', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => localStorage.setItem('arcadeOnboardingSeen', '1'));
  await page.reload();

  await page.evaluate(() => {
    window.scrollTo(0, 600);
    window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted:true }));
  });
  await page.waitForTimeout(80);
  expect(await page.evaluate(() => Math.round(window.scrollY))).toBeLessThanOrEqual(1);

  const nav = page.locator('#arcadeBottomNav');
  if (await nav.isVisible()) {
    const spacing = await page.evaluate(() => {
      const nav = document.querySelector('#arcadeBottomNav');
      const container = document.querySelector('.home-container');
      return {
        navHeight:nav?.getBoundingClientRect().height || 0,
        paddingBottom:parseFloat(getComputedStyle(container).paddingBottom) || 0
      };
    });
    expect(spacing.navHeight).toBeGreaterThan(0);
    expect(spacing.paddingBottom).toBeGreaterThanOrEqual(spacing.navHeight + 40);
  }
});

test('daily missions track games, variety, and coins', async ({ page }) => {
  await page.goto('/stats.html');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('arcadeOnboardingSeen', '1');
  });
  await page.reload();

  await page.locator('#dailyMissionsSection > summary').click();
  await expect(page.locator('#dailyMissionsSection')).toBeVisible();
  await expect(page.locator('#dailyMissionList .daily-mission-row')).toHaveCount(3);

  const initial = await page.evaluate(() => Arcade.dailyMissionStatus());
  expect(initial.total).toBe(3);
  expect(initial.missions.find(m => m.id === 'play3').progress).toBe(0);

  await page.evaluate(() => {
    Arcade.recordResult('snake', 1);
    Arcade.recordResult('shapeFit', 1);
    Arcade.recordResult('snake', 2);
    Arcade.earn(15, 'Mission test');
  });

  const status = await page.evaluate(() => Arcade.dailyMissionStatus());
  expect(status.missions.find(m => m.id === 'play3').complete).toBeTruthy();
  expect(status.missions.find(m => m.id === 'variety2').complete).toBeTruthy();
  expect(status.missions.find(m => m.id === 'coins15').complete).toBeTruthy();

  const claimed = await page.evaluate(() => Arcade.claimDailyMission('play3'));
  expect(claimed.xp).toBe(20);
  const after = await page.evaluate(() => Arcade.dailyMissionStatus());
  expect(after.missions.find(m => m.id === 'play3').claimed).toBeTruthy();
});


test('mission claims and rewarded plays emit polished feedback events', async ({ page }) => {
  const arcade = await (await page.request.get('/arcade.js')).text();
  expect(arcade).toContain("new CustomEvent('earnly-mission-claimed'");
  expect(arcade).toContain("new CustomEvent('earnly-bonus-plays-unlocked'");
  expect(arcade).toContain("playsGranted:PLAY_AD_BONUS");
  expect(arcade).toContain("unlocksLeft:Math.max(0, latestStatus.remaining - 1)");

  const home = await (await page.request.get('/index.html')).text();
  const missions = await (await page.request.get('/stats.html')).text();
  expect(missions).toContain("earnly-mission-claimed");
  expect(arcade).toContain("Daily mission complete · +");
  expect(home).toContain("earnly-bonus-plays-unlocked");
});


test('game results show daily mission progress and auto-apply completed rewards', async ({ page }) => {
  await page.goto('/mini.html?game=shapeFit');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('arcadeOnboardingSeen', '1');
    Arcade.recordResult('shapeFit', 2);
    Arcade.gameResult({
      icon:'🔷', title:'Shape Fit', scoreLabel:'Score', score:2,
      coins:1, result:{xpAward:10}, playsLeft:2, game:'shapeFit'
    });
  });

  const result = page.locator('dialog.game-result-dialog');
  await expect(result).toBeVisible();
  await expect(result.locator('.result-mission-update')).toHaveCount(1);
  await expect(result).toContainText('Mix It Up · 1/2');
  await expect(result).not.toContainText('Warm Up · 1/3');

  await page.evaluate(() => {
    document.querySelector('dialog.game-result-dialog')?.close();
    Arcade.recordResult('snake', 1);
    Arcade.recordResult('shapeFit', 3);
    Arcade.earn(15, 'Mission result test');
    Arcade.gameResult({
      icon:'🔷', title:'Shape Fit', scoreLabel:'Score', score:3,
      coins:1, result:{xpAward:10}, playsLeft:1, game:'shapeFit'
    });
  });
  await expect(result.locator('.result-mission-update')).toHaveCount(1);
  await expect(result).toContainText('3 Daily Missions complete · +70 XP added');
  await expect(result.locator('.result-stat').nth(1)).toContainText('+80');
  const claimed = await page.evaluate(() => Arcade.dailyMissionStatus().missions.filter(m => m.claimed).length);
  expect(claimed).toBe(3);
});


test('games page shows live daily mission progress', async ({ page }) => {
  await page.goto('/games.html');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('arcadeOnboardingSeen', '1');
    Arcade.recordResult('snake', 2);
    Arcade.earn(5, 'Mission games page test');
  });
  await page.reload();

  await expect(page.locator('#gamesMissionStrip')).toBeVisible();
  await expect(page.locator('#gamesMissionStrip')).toContainText('Missions');
  await expect(page.locator('#gamesMissionSummary')).toContainText('0/3 complete');

  await page.evaluate(() => {
    Arcade.recordResult('shapeFit', 1);
    Arcade.recordResult('snake', 3);
    Arcade.earn(10, 'Mission games page completion test');
  });
  await page.reload();
  await expect(page.locator('#gamesMissionCount')).toHaveText('3/3');
  await expect(page.locator('#gamesMissionSummary')).toContainText('3 rewards ready to claim');
});


test('full player journey preserves rewards missions and bonus plays', async ({ page }) => {
  await page.addInitScript(() => { window.EarnlyNativeAds = { isNative:true, showRewarded:async () => ({earned:true}) }; });
  await page.goto('/games.html');
  await page.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('arcadeOnboardingSeen', '1');
  });
  await page.reload();

  expect(await page.evaluate(() => Arcade.remaining('shapeFit'))).toBe(3);
  await expect(page.locator('#gamesMissionSummary')).toContainText('0/3 complete');

  await page.goto('/mini.html?game=shapeFit');
  await page.evaluate(() => {
    Arcade.consume('shapeFit');
    const result = Arcade.recordResult('shapeFit', 4);
    Arcade.earn(5, 'Shape Fit');
    Arcade.gameResult({
      icon:'🔷', title:'Shape Fit', scoreLabel:'Score', score:4,
      best:'4 points', coins:5, result, playsLeft:Arcade.remaining('shapeFit'),
      game:'shapeFit', extra:['⏱️ Time played: 5s']
    });
  });
  await expect(page.locator('dialog.game-result-dialog .result-mission-update')).toHaveCount(1);
  await expect(page.locator('dialog.game-result-dialog')).toContainText('Mix It Up · 1/2');
  expect(await page.evaluate(() => Arcade.remaining('shapeFit'))).toBe(2);

  await page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))
  ));

  const secondConsumed = await page.evaluate(() => {
    document.querySelector('dialog.game-result-dialog')?.close();
    const consumed = Arcade.consume('shapeFit');
    Arcade.recordResult('shapeFit', 5);
    Arcade.earn(5, 'Shape Fit');
    return consumed;
  });
  expect(secondConsumed).toBeTruthy();
  await page.evaluate(() => new Promise(resolve =>
    requestAnimationFrame(() => requestAnimationFrame(resolve))
  ));

  const thirdConsumed = await page.evaluate(() => {
    const consumed = Arcade.consume('shapeFit');
    Arcade.recordResult('shapeFit', 6);
    Arcade.earn(5, 'Shape Fit');
    return consumed;
  });
  expect(thirdConsumed).toBeTruthy();
  expect(await page.evaluate(() => Arcade.remaining('shapeFit'))).toBe(0);

  const missions = await page.evaluate(() => Arcade.dailyMissionStatus());
  expect(missions.missions.find(m => m.id === 'play3').complete).toBeTruthy();
  expect(missions.missions.find(m => m.id === 'coins15').complete).toBeTruthy();

  await page.evaluate(() => Arcade.out('shapeFit'));
  await expect(page.locator('dialog')).toContainText('One more run?');
  await page.getByRole('button', { name:/Watch ad.*Play Again/i }).click();
  await expect.poll(
    () => page.evaluate(() => Arcade.playAdStatus('shapeFit').used),
    { timeout: 8000 }
  ).toBe(1);
  expect(await page.evaluate(() => Number(localStorage.getItem('shapeFitBonusPlays') || 0))).toBe(1);
  await expect(page.locator('dialog.reward-ad-dialog')).toBeHidden({ timeout: 8000 });
  await expect.poll(
    () => page.evaluate(() => Number(localStorage.getItem('shapeFitGamesPlayed') || 0)),
    { timeout: 5000 }
  ).toBe(4);
  expect(await page.evaluate(() => Arcade.remaining('shapeFit'))).toBe(0);

  await page.reload();
  expect(await page.evaluate(() => Arcade.remaining('shapeFit'))).toBe(0);
  expect(await page.evaluate(() => Arcade.dailyMissionStatus().missions.find(m => m.id === 'play3').complete)).toBeTruthy();
  expect(await page.evaluate(() => Arcade.dailyCoinStatus().earned)).toBe(15);
});

test('player journey cloud contract includes mission and bonus-play state', async ({ page }) => {
  await page.goto('/index.html');
  const snapshot = await page.evaluate(() => {
    localStorage.setItem('arcadeDailyGames', '3');
    localStorage.setItem('arcadeDailyGamesList', JSON.stringify(['shapeFit','snake']));
    localStorage.setItem('arcadeDailyMissionClaims', JSON.stringify(['play3']));
    localStorage.setItem('shapeFitBonusPlays', '3');
    localStorage.setItem('shapeFitPlayAdUnlocks', '1');
    return Arcade.snapshotData();
  });
  const serialized = JSON.stringify(snapshot);
  expect(serialized).toContain('arcadeDailyGames');
  expect(serialized).toContain('arcadeDailyMissionClaims');
  expect(serialized).toContain('shapeFitBonusPlays');
  expect(serialized).toContain('shapeFitPlayAdUnlocks');
});


test('paused gameplay keeps mobile scroll lock', async ({ page }) => {
  await page.goto('/mini.html?game=perfectDrop');
  await startGame(page);
  await expect(page.locator('#gameStatus')).toHaveText('Running', { timeout:5000 });
  await expect(page.locator('body')).toHaveClass(/earnly-gameplay-locked/);

  const pause=page.locator('#earnlyPauseButton');
  await pause.click();
  await expect(page.locator('#gameStatus')).toHaveText('Paused');
  await expect(page.locator('body')).toHaveClass(/earnly-gameplay-locked/);

  await pause.click();
  await expect(page.locator('#gameStatus')).toHaveText('Running');
  await expect(page.locator('body')).toHaveClass(/earnly-gameplay-locked/);
});


test('repairs impossible daily coin counters and uses live catalog total', async ({ page }) => {
  await page.goto('/rewards.html');
  const repaired = await page.evaluate(() => {
    localStorage.setItem('points', '617');
    localStorage.setItem('lifetimePoints', '617');
    localStorage.setItem('arcadeCoinEarnDay', new Date().toLocaleDateString('en-CA'));
    localStorage.setItem('arcadeCoinsEarnedToday', '992');
    localStorage.setItem('arcadeHistory', '[]');
    return Arcade.dailyCoinStatus();
  });
  expect(repaired.earned).toBeLessThanOrEqual(repaired.lifetime);

  await page.goto('/profile.html');
  const totalGames = await page.evaluate(() => Object.keys(Arcade.names).length);
  expect(totalGames).toBe(23);
  await expect(page.locator('#differentGames')).toContainText('/23');
});


test('global leaderboards expose all games and editable player identity', async ({ page }) => {
  await page.goto('/leaderboards.html');
  await expect(page.locator('#gameSelect option')).toHaveCount(23);
  await expect(page.locator('#gameSelect option[value="neonSlice"]')).toHaveText('🔪 Neon Slice');
  await expect(page.locator('#boardTitle')).toContainText('World Top 25');
  await expect(page.getByRole('link', { name:'Edit username & icon' })).toBeVisible();

  await page.goto('/profile.html');
  await page.locator('details.profile-edit-card > summary').click();
  await expect(page.locator('#usernameInput')).toBeVisible();
  await expect(page.locator('#avatarPicker .avatar-choice')).toHaveCount(16);
  await expect(page.locator('a[href="leaderboards.html"]')).toContainText('Leaderboards');
});

test('leaderboard sync is server-routed and new bests submit automatically', async ({ page }) => {
  const cloud = await (await page.request.get('/cloud.js')).text();
  expect(cloud).toContain("functions.invoke('leaderboard'");
  expect(cloud).toContain("functions.invoke('leaderboard-report'");
  expect(cloud).toContain("action:'submit'");
  expect(cloud).toContain("action:'list'");
  expect(cloud).toContain("event.detail?.type === 'game_result' && event.detail?.payload?.newBest");

  const arcade = await (await page.request.get('/arcade.js')).text();
  expect(arcade).toContain("arcadeProfileIcon");
  expect(arcade).toContain("arcadeUsername");
  expect(arcade).toContain("profileAvatars");
});

test('leaderboards include report-and-hide moderation controls', async ({ page }) => {
  const html = await (await page.request.get('/leaderboards.html')).text();
  expect(html).toContain('Report & Hide');
  expect(html).toContain('reportLeaderboardPlayer');
  expect(html).toContain('arcadeBlockedLeaderboardUsers');
  expect(html).toContain('support.html');
});


test('result leaderboard loads after a run when cloud leaderboard is available', async ({ page }) => {
  await page.goto('/index.html');
  await page.evaluate(() => {
    window.EarnlyCloud = {
      leaderboard: async () => ({ entries:[{ rank:1, username:'tester', avatar:'🎮', score:225 }], label:'points', lowerIsBetter:false }),
      submitLeaderboardScore: async () => ({ ok:true })
    };
    Arcade.gameResult({
      icon:'👾', title:'Star Defender Run Over', scoreLabel:'POINTS', score:30,
      best:'30 points', coins:0, result:{newBest:true,xpAward:35}, playsLeft:2,
      game:'starDefender'
    });
  });
  await expect(page.locator('.result-leaderboard')).toContainText('WORLD TOP 3');
  await expect(page.locator('.result-leaderboard')).toContainText('@tester');
  await expect(page.locator('.result-leaderboard')).not.toContainText('Could not load');
});

test('result does not claim a new personal best below the confirmed global best', async ({ page }) => {
  // Keep background cloud initialization from replacing the mocked leaderboard
  // while WebKit is loading the home page. Test the result dialog on a stable
  // lightweight game page instead of the dynamic dashboard.
  await page.goto('/snake.html');
  await page.evaluate(() => {
    localStorage.setItem('arcadeUsername','DREAMER');
    window.EarnlyCloud = {
      leaderboard:async()=>({entries:[{rank:1,username:'DREAMER',score:14}],label:'lines',lowerIsBetter:false}),
      submitLeaderboardScore:async()=>({ok:true})
    };
    Arcade.gameResult({icon:'🧱',title:'Block Drop Over',scoreLabel:'Lines Cleared',
      score:8,best:'8 lines',coins:5,result:{newBest:true,xpAward:45},
      playsLeft:3,game:'blockDrop'});
  });
  const dialog=page.locator('dialog.game-result-dialog');
  await expect(dialog.locator('.result-leaderboard')).toContainText('Your global best: 14 lines');
  await expect(dialog.locator('.result-badge')).toHaveText('✓ RUN COMPLETE');
  await expect(dialog.locator('.result-best')).toHaveText('🏆 Personal best: 14 lines');
});

test('Neon Maze shows a real iPhone start button and compacts live play', async ({ page }, testInfo) => {
  await page.goto('/neonmaze.html');
  const start = page.locator('#startButton');
  await expect(start).toBeVisible();
  await expect(start).toHaveText(/TAP TO START/i);
  if (testInfo.project.use.hasTouch) await start.tap();
  else await start.click();
  await expect(page.locator('#gameStatus')).toHaveText('Running', {timeout:5000});
  await expect(page.locator('#earnlyCompactLeaderboard')).toBeVisible();
  await expect(page.locator('.game-guide-strip')).toBeHidden();
});


test('Neon Maze supports continuous swipe steering and extendable sector runs', async ({ page }, testInfo) => {
  await page.goto('/neonmaze.html');
  const start = page.locator('#startButton');
  if (testInfo.project.use.hasTouch) await start.tap();
  else await start.click();
  await expect(page.locator('#gameStatus')).toHaveText('Running', {timeout:5000});

  const initialTime = Number(await page.locator('#time').textContent());
  expect(initialTime).toBeGreaterThanOrEqual(88);
  expect(initialTime).toBeLessThanOrEqual(90);

  await page.evaluate(() => {
    const canvas = document.getElementById('game');
    const fire = (type, x, y) => canvas.dispatchEvent(new PointerEvent(type, {
      bubbles:true, cancelable:true, pointerId:42, pointerType:'touch', clientX:x, clientY:y
    }));
    fire('pointerdown', 80, 120);
    fire('pointermove', 260, 120);
    fire('pointerup', 260, 120);
  });
  await page.waitForTimeout(520);
  const cells = Number(await page.locator('#chips').textContent());
  expect(cells).toBeGreaterThan(1);
  expect(cells).toBeLessThanOrEqual(6);

  const html = await (await page.request.get('/neonmaze.html')).text();
  expect(html).toContain('START_TIME=90,SECTOR_BONUS=35,MAX_TIME=120');
  expect(html).toContain('const dt=Math.max(0,Math.min(.05,(now-last)/1000||0));');
  expect(html).toContain('timeLeft=Math.min(MAX_TIME,timeLeft+SECTOR_BONUS)');
  expect(html).toContain('const initialSteps=Math.min(2,Math.max(1,Math.floor(distance/70)))');
  expect(html).toContain("if(steer!==dir){held='';steer=dir;for(let step=0;step<initialSteps;step++)move(dir);moveClock=0}");
  expect(html).toContain('const travel=held||steer');
  expect(html).toContain('moveClock>.16');
  expect(html).toContain('-webkit-touch-callout:none');
  expect(html).toContain('Sentries are getting smarter');
  expect(html).not.toContain('touch.moved=true');
  expect(html).not.toContain('elapsed>=60');
});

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

    const right=page.getByRole('button',{name:'Right',exact:true});
    await right.dispatchEvent('pointerdown',{pointerId:13,pointerType:'touch',isPrimary:true,button:0});
    await expect(page.locator('#chips')).toHaveText('1');
    await page.locator('body').dispatchEvent('pointerup',{pointerId:13,pointerType:'touch',isPrimary:true,button:0});
    await expect(page.locator('#mazePulse')).toContainText('Sector 1');
    await expect(page.locator('#mazeWallAnnounce')).toBeEmpty();

    await up.dispatchEvent('pointerdown',{pointerId:14,pointerType:'touch',isPrimary:true,button:0});
    await expect(page.locator('#mazePulse')).toHaveText('WALL AHEAD · SWIPE TO TURN');
    await page.getByRole('button',{name:/Pause/}).click();
    await expect(page.locator('#mazePulse')).toContainText('Sector 1');
    await expect(page.locator('#mazeWallAnnounce')).toBeEmpty();
  });
}

test('Neon Maze uses original energy-core and sentry visual language', async ({ page }) => {
  const html = await (await page.request.get('/neonmaze.html')).text();
  expect(html).toContain('collect energy cells');
  expect(html).toContain('sentry drones');
  expect(html).toContain('ENERGY CELLS');
  expect(html).toContain('drawSentinel');
  expect(html).toContain('drawCore');
  expect(html).not.toContain('avoid ghosts');
  expect(html).not.toContain('ghost hits');
});


// Guard the actual entry layout at narrow and large iPhone sizes.
require('./compact-game-entry.cases.js');

require('./snake-mobile.cases');


test('Tap Rush scores aimed hits and subtracts time for background misses', async ({ page }) => {
  await page.goto('/taprush.html');await startGame(page);
  await expect(page.locator('#gameStatus')).toHaveText('Running');
  const state=await page.evaluate(()=>{
    const deadline=roundEndsAt;
    for(let i=0;i<12;i++){
      const r=target.getBoundingClientRect();
      board.dispatchEvent(new PointerEvent('pointerdown',{clientX:r.x+r.width/2,clientY:r.y+r.height/2,pointerType:'touch',bubbles:true,cancelable:true}));
    }
    const r=board.getBoundingClientRect();
    board.dispatchEvent(new PointerEvent('pointerdown',{clientX:r.x+8,clientY:r.y+r.height/2,pointerType:'touch',bubbles:true,cancelable:true}));
    return {hits,misses,penalty:deadline-roundEndsAt};
  });
  expect(state).toEqual({hits:12,misses:1,penalty:750});
  const web=await (await page.request.get('/taprush.html')).text();
  expect(await (await page.request.get('/www/taprush.html')).text()).toBe(web);
});

test('Tap Rush zero-tap result gives accurate first-run feedback', async ({ page }) => {
  await page.goto('/taprush.html');
  await startGame(page);
  await expect(page.locator('#gameStatus')).toHaveText('Running');
  await page.evaluate(() => finishGame());
  const result = page.locator('dialog.game-result-dialog');
  await expect(result).toContainText('No targets hit yet. Tap the green circle to score next run.');
  await expect(result).not.toContainText('Perfect accuracy');
});

test('Quit confirmation keeps a live run and preserves an already paused run', async ({page}) => {
  await page.goto('/mini.html?game=mergeRush');
  await startGame(page);
  const quit=page.locator('#earnlyQuitButton');
  const pause=page.locator('#earnlyPauseButton');
  await expect(quit).toBeVisible();
  await quit.click();
  await expect(page.locator('.earnly-quit-dialog')).toBeVisible();
  await expect(page.locator('#gameStatus')).toHaveText('Paused');
  await page.locator('[data-keep]').click();
  await expect(page.locator('#gameStatus')).toHaveText('Running');
  await pause.click();
  await quit.click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.earnly-quit-dialog')).toHaveCount(0);
  await expect(page.locator('#gameStatus')).toHaveText('Paused');
  await quit.click();
  await page.locator('[data-quit]').click();
  await expect(page).toHaveURL(/games\.html$/);
});

for (const prefix of ['', '/www']) {
  test('native app hides browser installation and transfer prompts ' + prefix, async ({ page }) => {
    await page.addInitScript(() => {
      window.Capacitor = { isNativePlatform: () => true };
      localStorage.setItem('arcadeOnboardingSeen', '1');
    });
    await page.route('**/native-ads.js', route => route.fulfill({ body: '' }));
    await page.goto(prefix + '/index.html');
    await expect(page.locator('#installCard')).toBeHidden();
    await expect(page.locator('#transferCard')).toBeHidden();
    expect(await page.evaluate(() => Arcade.installStatus())).toMatchObject({ native:true, installed:true, canPrompt:false });
    expect(await page.evaluate(() => Arcade.requestInstall())).toEqual({ installed:true, method:'native' });
    await expect(page.locator('dialog[open]')).toHaveCount(0);
    await page.goto(prefix + '/settings.html');
    await expect(page.locator('#installButton')).toBeHidden();
    await expect(page.locator('#installStatus')).toHaveText('iOS app');
  });
}

test('ordinary browser keeps the option to install Earnly', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('arcadeOnboardingSeen', '1'));
  await page.goto('/index.html');
  await expect(page.locator('#installCard')).toBeVisible();
  expect(await page.evaluate(() => Arcade.installStatus())).toMatchObject({ native:false, installed:false });
  await page.goto('/settings.html');
  await expect(page.locator('#installButton')).toBeVisible();
  await expect(page.locator('#installStatus')).toHaveText('Browser');
});

for (const rejects of [false, true]) {
  test('fresh sign-in button ' + (rejects ? 'shows an authentication error' : 'connects and returns Home'), async ({ page }) => {
    let finishSignIn;
    const pendingSignIn = new Promise(resolve => { finishSignIn = resolve; });
    await page.exposeFunction('waitForTestSignIn', () => pendingSignIn);
    await page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', route => route.fulfill({
      contentType:'application/javascript',
      body:`window.supabase={createClient:()=>{
        let current=null;
        const empty={select(){return this},eq(){return this},maybeSingle:async()=>({data:null,error:null})};
        return {auth:{
          getSession:async()=>({data:{session:current},error:null}),
          signInWithPassword:async({email})=>{
            await window.waitForTestSignIn();
            if (${rejects}) return {data:null,error:{message:'Invalid login credentials'}};
            current={user:{id:email,email},access_token:'test'};
            return {data:current,error:null};
          },
          onAuthStateChange:()=>({data:{subscription:{unsubscribe(){}}}})
        },from:()=>empty,rpc:async()=>({data:{},error:null})};
      }};`
    }));
    await page.addInitScript(() => localStorage.setItem('arcadeOnboardingSeen', '1'));
    await page.goto('/account.html');
    await page.locator('#cloudEmail').fill('review@example.com');
    await page.locator('#cloudPassword').fill('testpass');
    await page.locator('#cloudSignInButton').click();
    await expect(page.locator('#cloudSignInButton')).toHaveText('Connecting…');
    await expect(page.locator('#cloudSignInButton')).toBeDisabled();
    finishSignIn();
    if (rejects) {
      await expect(page.locator('#cloudAuthFeedback')).toContainText('Invalid login credentials');
      await expect(page.locator('#cloudSignInButton')).toBeEnabled();
      await expect(page.locator('#cloudSignedOut')).toBeVisible();
    } else {
      await expect(page.locator('#cloudBadge')).toHaveText('Signed in');
      await expect(page).toHaveURL(/\/index.html$/);
      expect(await page.evaluate(() => localStorage.getItem('earnlyLocalProgressOwner'))).toBe('review@example.com');
    }
  });
}






test('Profile keeps primary progress scannable and secondary data collapsed', async ({ page }) => {
  await page.goto('/profile.html');
  await expect(page.locator('.profile-key-stats > div')).toHaveCount(4);
  await expect(page.locator('.profile-more-stats')).toBeVisible();
  await expect(page.locator('.profile-more-stats')).not.toHaveAttribute('open', '');
  await expect(page.locator('.profile-progress-menu .profile-progress-row')).toHaveCount(2);
  await expect(page.locator('.profile-shortcuts-essential > a')).toHaveCount(1);
  await expect(page.locator('.profile-shortcuts-essential a[href="leaderboards.html"]')).toBeVisible();
  const accountShortcut = page.locator('#profileAccountShortcut');
  await expect(accountShortcut).toBeVisible();
  await expect(accountShortcut).toHaveAttribute('href', 'account.html');
  await expect(page.locator('main a[href="account.html"]')).toHaveCount(1);
  await expect(page.locator('.profile-shortcuts-essential a[href="games.html"]')).toHaveCount(0);
  await expect(page.locator('.profile-shortcuts-essential a[href="stats.html"]')).toHaveCount(0);
  await expect(page.locator('.profile-shortcuts-essential a[href="settings.html"]')).toHaveCount(0);

  await page.locator('.profile-more-stats > summary').click();
  await expect(page.locator('#differentGames')).toBeVisible();
  await expect(page.locator('#trackedRuns')).toBeVisible();
  for(const width of [320,390,440]){
    await page.setViewportSize({width,height:844});
    const layout=await page.locator('.profile-bests-row').evaluate(row=>{
      const bounds=el=>{const r=el.getBoundingClientRect();return{left:r.left,right:r.right,width:r.width}};
      return{row:bounds(row),summary:bounds(row.querySelector('summary')),icon:bounds(row.querySelector('.profile-progress-icon')),copy:bounds(row.querySelector('.profile-progress-copy')),action:bounds(row.querySelector('.profile-progress-action'))};
    });
    expect(layout.summary.width).toBeGreaterThanOrEqual(layout.row.width-2);
    expect(layout.copy.left).toBeGreaterThanOrEqual(layout.icon.right);
    expect(layout.copy.width).toBeGreaterThan(100);
    expect(layout.action.left).toBeGreaterThanOrEqual(layout.copy.right-1);
    expect(layout.action.right).toBeLessThanOrEqual(layout.row.right);
    await page.locator('.profile-bests-row > summary').click();
    await expect(page.locator('.profile-bests-row')).toHaveAttribute('open','');
    const grid=await page.locator('#bestGrid').boundingBox();expect(grid.width).toBeGreaterThan(layout.row.width-2);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width+1);
    await page.locator('.profile-bests-row > summary').click();
  }
});

test('Crystal Command belongs to the 33-game catalog as a free searchable strategy beta', async ({page}) => {
  await page.goto('/games.html');
  await page.locator('[data-filter=all]').click();
  await expect(page.locator('#games .catalog-tile')).toHaveCount(33);
  await expect(page.locator('#gameBrowseCount')).toHaveText('33 games to explore');
  await page.locator('#gameFilterToggle').click();
  await page.locator('[data-filter=strategy]').click();
  const card=page.locator('#games [data-game=crystalCommand]');
  const strategy = page.locator('#games .catalog-tile');
  await expect.poll(() => strategy.evaluateAll(cards => cards.map(card => card.dataset.game).sort())).toEqual([
    'crystalCommand', 'spuddyDefense', 'spuddyTurf', 'spudsEmpire', 'spudsKitchen'
  ]);
  await expect(page.locator('#games [data-game=spuddyTurf] a')).toHaveAttribute('href','spuddy-turf.html');
  await expect(card.locator('.game-play-button')).toHaveText('Play');
  await expect(card.locator('.game-play-button')).toHaveAttribute('href','crystal-command.html');
  const before=await page.evaluate(()=>({coins:Arcade.number('points'),plays:Arcade.remaining('snake')}));
  await card.locator('.favorite-button').click();
  await page.reload();await page.locator('[data-filter=favorites]').click();
  await expect(card).toBeVisible();
  await page.locator('#surpriseGame').click();
  await expect(page).toHaveURL(/crystal-command\.html$/);
  await page.goto('/games.html');
  expect(await page.evaluate(()=>({coins:Arcade.number('points'),plays:Arcade.remaining('snake')}))).toEqual(before);
  await page.locator('#gameSearch').fill('crystal');
  await expect(page.locator('#games .catalog-tile')).toHaveCount(1);
  await expect(card).toBeVisible();
});


test('leaderboard challenge uses real rank targets and opens the selected game', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('arcadeUsername', 'tester'));
  await page.route('**/cloud.js', route => route.fulfill({ contentType:'application/javascript', body:`
    window.EarnlyCloud = {
      submitLeaderboardScore: async () => ({}),
      leaderboard: async game => ({ entries: game === 'memory'
        ? [{rank:1,username:'champ',score:12},{rank:2,username:'tester',score:18}]
        : [{rank:1,username:'champ',score:100},{rank:2,username:'tester',score:80}] })
    };
    window.dispatchEvent(new Event('earnly-cloud-ready'));
  ` }));
  await page.goto('/leaderboards.html?game=snake');
  await expect(page.locator('#rankStanding')).toContainText('#2');
  await expect(page.locator('#rankTarget')).toContainText('100');
  await expect(page.locator('#rankPlay')).toHaveAttribute('href','snake.html');
  await page.locator('#gameSelect').selectOption('memory');
  await expect(page.locator('#rankTarget')).toContainText('12');
  await expect(page.locator('#rankTarget')).toContainText('Fewer moves wins');
  await expect(page.locator('#rankPlay')).toHaveAttribute('href','memory.html');
});

test('profile draft survives refresh and saves the typed username', async ({ page }) => {
  await page.route('**/cloud.js', route => route.fulfill({contentType:'text/javascript', body:`window.EarnlyCloud={profile:async()=>null,updatePublicProfile:async(data)=>{window.savedProfile=data;localStorage.setItem('arcadeUsername',data.username);return {username:data.username};}};`}));
  await page.goto('/profile.html');
  await page.locator('details.profile-edit-card > summary').click();
  await expect(page.locator('.profile-edit-card input')).toHaveCount(1);
  await page.locator('#usernameInput').fill('Shrimp92');
  await page.locator('#usernameInput').blur();
  await page.evaluate(()=>window.dispatchEvent(new Event('earnly-cloud-synced')));
  await expect(page.locator('#usernameInput')).toHaveValue('Shrimp92');
  await page.locator('#saveProfileButton').click();
  await expect(page.locator('#globalProfileStatus')).toContainText('@Shrimp92 · global profile saved');
  expect(await page.evaluate(()=>window.savedProfile.username)).toBe('Shrimp92');
  expect(await page.locator('#usernameInput').evaluate(el=>parseFloat(getComputedStyle(el).fontSize))).toBeGreaterThanOrEqual(16);
});


test('password recovery arriving on Home opens the new-password form before cloud restoration', async ({ page }) => {
  await page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', route => route.fulfill({contentType:'text/javascript',body:`
    window.supabase={createClient:()=>({
      auth:{getSession:async()=>({data:{session:{user:{id:'recovery-user'},access_token:'test-only'}}}),
        onAuthStateChange:callback=>{setTimeout(()=>callback(location.pathname.endsWith('account.html')?'INITIAL_SESSION':'PASSWORD_RECOVERY',{user:{id:'recovery-user'}}),0);return {data:{subscription:{unsubscribe(){}}}};},
        updateUser:async()=>({error:{message:'Expired test recovery session'}})},
      rpc:async()=>({data:{}}),from:()=>{window.unexpectedRecoveryRestore=true;throw new Error('Recovery must not restore progress');}
    })};` }));
  await page.goto('/index.html#type=recovery');
  await expect(page).toHaveURL(/account\.html\?recovery=1$/);
  await expect(page.locator('#cloudRecovery')).toBeVisible();
  await expect(page.locator('#cloudNewPassword')).toBeVisible();
  await expect(page.locator('#cloudSignedIn')).toBeHidden();
  expect(await page.evaluate(()=>window.EarnlyCloud.isPasswordRecovery())).toBe(true);
  expect(await page.evaluate(()=>window.EarnlyCloud.scheduleAutoSync('test',0))).toBe(false);
  await page.reload();
  await expect(page.locator('#cloudRecovery')).toBeVisible();
});

test('native password-reset email uses the HTTPS recovery destination', async ({ page }) => {
  await page.addInitScript(()=>{window.Capacitor={isNativePlatform:()=>true};});
  await page.route('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2', route => route.fulfill({contentType:'text/javascript',body:`
    window.supabase={createClient:()=>({auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>({}),resetPasswordForEmail:async(email,options)=>{window.resetRequest={email,options};return {data:{}};}},rpc:async()=>({data:{}})})};` }));
  await page.goto('/account.html');
  await page.evaluate(()=>window.EarnlyCloud.sendPasswordReset('test@example.com'));
  expect(await page.evaluate(()=>window.resetRequest)).toEqual({email:'test@example.com',options:{redirectTo:'https://earnlyarcade.com/account.html?recovery=1'}});
});

test('ad privacy choices are native-only and opening them never requests a reward', async ({page})=>{
  await page.goto('/privacy.html');
  await expect(page.locator('#adPrivacyOptions')).toBeHidden();
  await page.addInitScript(()=>{
    window.Capacitor={isNativePlatform:()=>true,getPlatform:()=> 'ios'};
    window.privacyCalls=0; window.rewardCalls=0;
    window.EarnlyNativeAds={showPrivacyOptions:async()=>{window.privacyCalls++;return {shown:true};},showRewarded:async()=>{window.rewardCalls++;}};
  });
  await page.reload();
  await expect(page.locator('#adPrivacyOptions')).toBeVisible();
  await page.locator('#adPrivacyButton').click();
  await expect(page.locator('#adPrivacyStatus')).toHaveText('Your privacy choices have been updated.');
  expect(await page.evaluate(()=>({privacy:window.privacyCalls,rewards:window.rewardCalls}))).toEqual({privacy:1,rewards:0});
  await page.evaluate(()=>{window.EarnlyNativeAds.showPrivacyOptions=async()=>{throw Error('offline');};});
  await page.locator('#adPrivacyButton').click();
  await expect(page.locator('#adPrivacyStatus')).toContainText('Check your connection');
  await expect(page.locator('#adPrivacyButton')).toBeEnabled();
});

test('Coin Catch shows the next payout and uses varied full-width random drops', async ({page,isMobile}) => {
  await page.goto('/coincatch.html');
  await expect(page.locator('#nextCoinReward')).toHaveText('6 catches to +4 Arcade Coins');
  const pattern=await page.evaluate(()=>{
    const random=Math.random;let seed=74;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
    try{level=15;drops=[];const xs=[];
      for(let i=0;i<200;i++){drops=[];spawn(i+1);xs.push(drops[0].x);}
      score=50;refreshReward();return {xs,width:canvas.width,seconds:LEVEL_SECONDS};
    }finally{Math.random=random;}
  });
  expect(pattern.seconds).toBe(15);
  expect(Math.min(...pattern.xs)).toBeLessThan(45);expect(Math.max(...pattern.xs)).toBeGreaterThan(315);
  expect(pattern.xs.every(x=>x>=18&&x<=pattern.width-18)).toBe(true);
  expect(new Set(pattern.xs.map(x=>Math.round(x))).size).toBeGreaterThan(80);
  expect(pattern.xs.slice(4).some((x,i)=>Math.abs(x-pattern.xs[i])>70)).toBe(true);
  await expect(page.locator('#earnedCoins')).toHaveText('+16');
  await expect(page.locator('#nextCoinReward')).toHaveText('4 catches to +4 Arcade Coins');
  if(isMobile){
    await page.evaluate(()=>{running=true;setStatus('Running','running');});
    await expect(page.locator('#coinCatchExit')).toBeVisible();
    const quit=await page.locator('#coinCatchExit').boundingBox(),board=await page.locator('canvas').boundingBox();
    expect(quit.y).toBeGreaterThanOrEqual(board.y+board.height);
  }
});

for (const scenario of [
  {name:'coin entering the mouth',offset:0,bottom:-2,bomb:false,caught:true},
  {name:'coin overlapping the left rim',offset:-42,bottom:-2,bomb:false,caught:true},
  {name:'coin overlapping the right rim',offset:42,bottom:-2,bomb:false,caught:true},
  {name:'coin fully outside the rim',offset:60,bottom:-2,bomb:false,caught:false},
  {name:'bomb overlapping the rim',offset:42,bottom:-2,bomb:true,caught:true},
  {name:'coin below the rim',offset:0,bottom:10,bomb:false,caught:false},
  {name:'fast coin crossing the rim',offset:0,bottom:-30,bomb:false,caught:true},
  {name:'bomb entering the mouth',offset:0,bottom:-2,bomb:true,caught:true}
]) {
  test('Coin Catch rim accuracy: '+scenario.name,async({page})=>{
    await page.goto('/coincatch.html');
    const state=await page.evaluate(s=>{
      running=true;transitioning=false;score=0;misses=0;
      const now=performance.now();lastFrame=now-16.67;lastSpawn=now;
      drops=[{x:basket.x+basket.w/2+s.offset,y:basket.y-7+s.bottom-14,r:14,speed:40,bomb:s.bomb}];
      loop(now);cancelAnimationFrame(animation);running=false;
      return {score,misses,remaining:drops.length};
    },scenario);
    expect(state.remaining).toBe(scenario.caught?0:1);
    expect(state.score).toBe(scenario.caught&&!scenario.bomb?1:0);
    expect(state.misses).toBe(scenario.caught&&scenario.bomb?2:0);
  });
}
test('Coin Catch feedback distinguishes catches and strikes without changing rewards',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto('/coincatch.html');
 const result=await page.evaluate(()=>{
  const samples=[];for(const kind of ['coin','bomb','miss']){
   reset();running=true;transitioning=false;const now=performance.now();lastFrame=now-16.67;lastSpawn=now;
   drops=[{x:basket.x+basket.w/2,y:kind==='miss'?530:basket.y-7-16,r:14,speed:4,bomb:kind==='bomb'}];
   loop(now);cancelAnimationFrame(animation);running=false;
   samples.push({kind,score,misses,text:catchEffects[0]?.text,reward:rewardFor(score)});
  }
  reset();for(let i=0;i<30;i++)catchFeedback(180,350,'+1 catch','#ffe58e');const bounded=catchEffects.length;reset();return {samples,bounded,remaining:catchEffects.length};
 });
 expect(result.samples).toEqual([{kind:'coin',score:1,misses:0,text:'+1 catch',reward:0},{kind:'bomb',score:0,misses:2,text:'+2 strikes',reward:0},{kind:'miss',score:0,misses:1,text:'Miss · +1 strike',reward:0}]);expect(result.bounded).toBe(1);expect(result.remaining).toBe(0);
 await page.evaluate(()=>{running=true;setStatus('Running','running');drops=[{x:100,y:200,bomb:false},{x:255,y:270,bomb:true}];catchFeedback(180,410,'+1 catch','#ffe58e');draw();});
 await page.screenshot({path:test.info().outputPath('coin-catch-polish.png')});
});

test('Coin Catch fits the phone without overlapping stats, instructions or session controls',async({page})=>{
  await page.route('https://**',route=>route.abort());
  await page.addInitScript(()=>localStorage.setItem('arcadeOnboardingSeen','1'));
  await page.goto('/coincatch.html');
  // Freeze a representative late run, including the longest reward label.
  await page.evaluate(()=>{
    running=true;score=300;level=24;misses=4;
    scoreEl.textContent='300';levelEl.textContent='24';missesEl.textContent='4';
    refreshReward();setStatus('Running','running');
    showLiveTip('Swipe anywhere · Catch coins · Avoid bombs',60000);
    drops=[{x:76,y:120,bomb:false},{x:265,y:195,bomb:true},{x:194,y:320,bomb:false}];draw();
  });
  for(const viewport of [{width:320,height:568},{width:390,height:844},{width:430,height:932},{width:601,height:740},{width:667,height:375}]){
    await page.setViewportSize(viewport);
    await expect(page.locator('#earnlyPauseButton')).toBeInViewport();
    await expect(page.locator('#coinCatchExit')).toBeInViewport();
    await expect.poll(()=>page.locator('#game').evaluate(c=>{
      const b=c.getBoundingClientRect();return Math.abs(b.width/b.height-.72);
    })).toBeLessThan(.005);
    const layout=await page.evaluate(()=>{
      const box=selector=>{const r=document.querySelector(selector).getBoundingClientRect();return {x:r.x,y:r.y,right:r.right,bottom:r.bottom,width:r.width,height:r.height};};
      return {
        board:box('#game'),stats:box('.catch-scoreboard'),details:box('.catch-run-details'),
        control:box('#catchControlZone'),tip:box('#catchLiveTip'),dock:box('.catch-session-dock'),
        reward:box('#earnedHud'),strikes:box('#catchMissHud'),
        overflow:document.documentElement.scrollWidth>innerWidth+1
      };
    });
    expect(layout.overflow).toBe(false);
    expect(layout.stats.y).toBeLessThan(50);
    expect(layout.stats.bottom).toBeLessThanOrEqual(layout.details.y+1);
    expect(layout.details.bottom).toBeLessThanOrEqual(layout.board.y+1);
    expect(layout.reward.right+4).toBeLessThanOrEqual(layout.strikes.x);
    expect(layout.board.bottom).toBeLessThanOrEqual(layout.control.y+1);
    expect(layout.tip.bottom+6).toBeLessThanOrEqual(layout.dock.y);
    expect(layout.dock.bottom).toBeLessThanOrEqual(viewport.height);
    expect(viewport.height-layout.dock.bottom).toBeLessThan(18);
    if(viewport.height>=800)expect(layout.board.width).toBeGreaterThan(viewport.width*.9);
    if(viewport.width===390)await page.screenshot({path:test.info().outputPath('coin-catch-phone.png')});
  }
  await page.setViewportSize({width:390,height:844});
  await page.locator('#earnlyPauseButton').click();
  await expect(page.locator('#gameStatus')).toHaveText('Paused');
  await page.locator('#coinCatchExit').click();
  await expect(page.locator('.earnly-quit-dialog')).toBeVisible();
  await page.locator('[data-keep]').click();
  await expect(page.locator('#gameStatus')).toHaveText('Paused');
});

for(const motion of ['reduce','no-preference'])test('Coin Catch rapid feedback clears without overlapping in '+motion,async({page})=>{
 await page.emulateMedia({reducedMotion:motion});await page.goto('/coincatch.html');
 await page.clock.install();
 const burst=await page.evaluate(()=>{
  reset();for(let i=0;i<20;i++)catchFeedback(i%2?355:5,468,i%2?'Miss · +1 strike':'+1 catch','#ffe58e');
  draw();return catchEffects.map(e=>({text:e.text,x:e.x,y:e.y}));
 });
 expect(burst).toEqual([{text:'Miss · +1 strike',x:180,y:410}]);
 await page.clock.runFor(701);
 expect(await page.evaluate(()=>{draw();return catchEffects.length;})).toBe(0);
 await page.evaluate(()=>{catchFeedback(5,468,'+1 catch','#ffe58e');draw();});
 expect(await page.evaluate(()=>catchEffects.length)).toBe(1);
 await page.evaluate(()=>reset());expect(await page.evaluate(()=>catchEffects.length)).toBe(0);
});

test('Coin Catch streaks celebrate five catches, survive level changes, and reset on strikes',async({page})=>{
 await page.route('https://**',route=>route.abort());
 await page.goto('/coincatch.html');
 const state=await page.evaluate(()=>{
  localStorage.setItem('coinCatchBest','100');reset();running=true;const sounds=[];Arcade.feedback=kind=>sounds.push(kind);
  function drop(bomb=false,miss=false){const now=performance.now();lastFrame=now-16.67;lastSpawn=now;drops=[{x:basket.x+basket.w/2,y:miss?530:basket.y-23,r:14,speed:4,bomb}];loop(now);cancelAnimationFrame(animation);}
  for(let i=0;i<5;i++)drop();
  const five={score,streak,bestStreak,cue:catchEffects[0].text,reward:rewardFor(score),basket:{...basket}};
  nextLevel();clearTimeout(levelBannerTimer);levelBannerTimer=null;transitioning=false;
  const carried=streak;
  for(let i=5;i<40;i++)drop();
  const burst={sparks:catchSparks.length,cues:catchEffects.length,streak};
  drop(false,true);const missed={streak,bestStreak,misses};drop();drop(true);
  const bombed={streak,bestStreak,misses,score};
  reset();return {five,carried,burst,missed,bombed,sounds,cleared:catchSparks.length===0&&catchEffects.length===0&&basketPulse===null&&streak===0};
 });
 expect(state.five).toEqual({score:5,streak:5,bestStreak:5,cue:'5 IN A ROW!',reward:0,basket:{x:137,y:448,w:86,h:24}});
 expect(state.carried).toBe(5);expect(state.burst.sparks).toBeLessThanOrEqual(40);expect(state.burst.cues).toBe(1);expect(state.burst.streak).toBe(40);
 expect(state.missed).toEqual({streak:0,bestStreak:40,misses:1});expect(state.bombed).toEqual({streak:0,bestStreak:40,misses:3,score:41});
 expect(state.sounds).toContain('catch-streak');expect(state.sounds).toContain('catch-miss');expect(state.sounds).toContain('catch-bomb');expect(state.cleared).toBe(true);
});

test('Coin Catch celebrates a saved personal best once and still awards the normal result',async({page})=>{
 await page.route('https://**',route=>route.abort());await page.setViewportSize({width:390,height:844});await page.goto('/coincatch.html');
 const live=await page.evaluate(()=>{
  localStorage.setItem('coinCatchBest','4');reset();running=true;setStatus('Running','running');window.catchSounds=[];Arcade.feedback=kind=>window.catchSounds.push(kind);
  for(let i=0;i<6;i++){const now=performance.now();lastFrame=now-16.67;lastSpawn=now;drops=[{x:180,y:basket.y-23,r:14,speed:4,bomb:false}];loop(now);cancelAnimationFrame(animation);}
  drops=[{x:74,y:120,bomb:false},{x:265,y:230,bomb:true}];draw();
  return {score,streak,cue:catchEffects[0].text,savedBest:Arcade.best('coinCatch').value,newBestSounds:window.catchSounds.filter(s=>s==='newBest').length};
 });
 expect(live).toEqual({score:6,streak:6,cue:'NEW BEST · 5 catches',savedBest:4,newBestSounds:1});
 await page.screenshot({path:test.info().outputPath('coin-catch-new-best.png')});
 const result=await page.evaluate(()=>{
  let award,screen;Arcade.earn=(amount,label,evidence)=>{award={amount,evidence};};Arcade.gameResult=options=>{screen=options;};finish();
  return {award,title:screen.title,extra:screen.extra,best:Arcade.best('coinCatch').value,score:screen.score,coins:screen.coins};
 });
 expect(result.award).toEqual({amount:4,evidence:{kind:'game',game:'coinCatch',metric:6}});expect(result.title).toBe('Coin Catch — New Best!');expect(result.extra).toContain('🔥 Best streak: 6 in a row');expect(result.best).toBe(6);expect(result.score).toBe(6);expect(result.coins).toBe(4);
});

for(const motion of ['reduce','no-preference'])test('Coin Catch rim effects respect '+motion+' without consuming spawn randomness',async({page})=>{
 await page.route('https://**',route=>route.abort());await page.emulateMedia({reducedMotion:motion});await page.goto('/coincatch.html');await page.clock.install();
 const state=await page.evaluate(()=>{
  reset();let randomCalls=0;const random=Math.random;Math.random=()=>{randomCalls++;return .5;};
  try{for(let i=0;i<100;i++)rimBurst(180);draw();return {sparks:catchSparks.length,randomCalls,basket:{...basket}};}finally{Math.random=random;}
 });
 expect(state.randomCalls).toBe(0);expect(state.sparks).toBe(motion==='reduce'?0:40);expect(state.basket).toEqual({x:137,y:448,w:86,h:24});
 await page.clock.runFor(381);expect(await page.evaluate(()=>{draw();return catchSparks.length;})).toBe(0);
});

test('Coin Catch sounds share the sound toggle and advertisement mute',async({page})=>{
 await page.route('https://**',route=>route.abort());
 await page.addInitScript(()=>{
  localStorage.setItem('arcadeSound','off');window.catchAudioNotes=[];
  const param={setValueAtTime(){},exponentialRampToValueAtTime(){}};
  window.AudioContext=class{state='running';currentTime=0;destination={};resume(){return Promise.resolve();}suspend(){this.state='suspended';return Promise.resolve();}createGain(){return {gain:param,connect(){}};}createOscillator(){return {frequency:param,detune:param,connect(){},start(){window.catchAudioNotes.push('start');},stop(){window.catchAudioNotes.push('stop');}};}};
 });
 await page.goto('/coincatch.html');
 const sound=await page.evaluate(()=>{
  const play=()=>{for(const kind of ['catch-coin','catch-streak','catch-miss','catch-bomb'])Arcade.feedback(kind);};
  play();const off=window.catchAudioNotes.length;
  localStorage.setItem('arcadeSound','on');window.dispatchEvent(new Event('earnly-web-ad-started'));play();const ad=window.catchAudioNotes.length;
  window.dispatchEvent(new Event('earnly-web-ad-ended'));play();const enabled=window.catchAudioNotes.length;
  localStorage.setItem('arcadeSound','off');play();return {off,ad,enabled,afterOff:window.catchAudioNotes.length};
 });
 expect(sound).toEqual({off:0,ad:0,enabled:16,afterOff:16});
});


for (const prefix of ['/', '/www/']) {
  test(prefix + 'starter discovery previews four games and opens the full catalog', async ({ page }) => {
    await page.goto(prefix + 'games.html');
    const cards = page.locator('#games .catalog-tile');
    await expect(cards).toHaveCount(4);
    await expect(page.locator('[data-filter=starter]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#games .game-preview')).toHaveCount(4);
    await expect(page.locator('#games .game-preview-symbol')).toHaveCount(4);
    await expect(page.locator('#games .game-description')).toHaveCount(4);
    const selected = await cards.evaluateAll(items=>items.map(item=>item.dataset.game));
    expect(new Set(selected).size).toBe(4);
    await expect(page.locator('#gameBrowseCount')).toContainText('fresh picks');
    const before = await page.evaluate(() => ({coins:Arcade.number('points'), plays:Arcade.remaining('snake')}));
    await page.locator('#browseAllGames').click();
    await expect(cards).toHaveCount(33);
    await expect(page.locator('#games [data-game=spuddyEvolution] .reward-rule')).toContainText('no Arcade Coin rewards');
    await expect(page.locator('[data-filter=all]')).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('#browseAllGames')).toBeHidden();
    await page.locator('[data-filter=starter]').click();
    await page.locator('#gameSearch').fill('Neon Breach');
    await expect(cards).toHaveCount(1);
    await expect(cards.first()).toHaveAttribute('data-game','neonBreach');
    await page.locator('[data-filter=starter]').click();
    await expect(page.locator('#gameSearch')).toHaveValue('');
    await expect(cards).toHaveCount(4);
    expect(await page.evaluate(() => ({coins:Arcade.number('points'), plays:Arcade.remaining('snake')}))).toEqual(before);
    for (const width of [320,390,768,1280]) {
      await page.setViewportSize({width,height:844});
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      for (const card of await cards.all()) {
        const play = await card.locator('.game-play-button').boundingBox();
        // DOM rectangles can report 43.999969px for a rendered 44px button.
        // Ignore only sub-hundredth-pixel rounding; retain the 44px target.
        expect(Math.round(play.height * 100) / 100).toBeGreaterThanOrEqual(44);
      }
    }
    const destination = await cards.first().locator('.game-play-button[href]').getAttribute('href');
    await cards.first().locator('.game-preview').click();
    await expect(page).toHaveURL(new URL(prefix+destination,'http://127.0.0.1:4173/').href);
  });
}

for (const prefix of ['/', '/www/']) {
  test(prefix + 'Games starter picks rotate all 33 titles over refreshes',async({page})=>{
    await page.route('https://**',r=>r.abort());
    const keys=()=>page.locator('#games > .catalog-tile').evaluateAll(items=>items.map(item=>item.dataset.game));
    const seen=[],groups=[];
    for(let visit=0;visit<9;visit++){
      if(visit===0)await page.goto(prefix+'games.html');
      else await page.reload();
      await expect(page.locator('#games > .catalog-tile')).toHaveCount(4);
      const selected=await keys();
      expect(new Set(selected).size).toBe(4);
      if(groups.length)expect(selected.some(id=>groups.at(-1).includes(id))).toBe(false);
      groups.push(selected);seen.push(...selected);
    }
    expect(new Set(seen).size).toBe(33);
    await page.reload();
    const next=await keys();
    expect(next.some(id=>groups.at(-1).includes(id))).toBe(false);
    const unchanged=await keys();
    await page.locator('[data-filter=all]').click();
    await expect(page.locator('#games > .catalog-tile')).toHaveCount(33);
    await page.locator('[data-filter=starter]').click();
    expect(await keys()).toEqual(unchanged);
  });

  test(prefix+' Games fall back to illustrated cards when photos cannot load',async({page})=>{
    const ids=require('../home-featured.js').catalog.map(game=>game.key);
    await page.addInitScript(catalog=>{
      localStorage.setItem('earnly.games.starter.queue.v1',JSON.stringify({
        signature:catalog.slice().sort().join('|'),
        remaining:['neonSlice','snake','bubblePop','spuddyEvolution'],
        previous:[]
      }));
    },ids);
    await page.route('**/game-preview-*',r=>r.abort());
    await page.goto(prefix+'games.html');
    await expect(page.locator('#games .catalog-tile')).toHaveCount(4);
    await expect(page.locator('#games .game-preview-symbol')).toHaveCount(4);
    await expect(page.locator('#games .game-preview-photo')).toHaveCount(0);
    for(const card of await page.locator('#games .catalog-tile').all()){
      await expect(card.locator('.game-preview')).toBeVisible();
      await expect(card.locator('.game-play-button')).toBeVisible();
    }
  });
}

for (const prefix of ['/', '/www/']) {
  test(prefix + 'Home offers every game, advances on return, and leaves picks stable while browsing', async ({page}) => {
    await page.goto(prefix + 'index.html');
    const cards = page.locator('#homeFeaturedGames .home-game-card');
    const keys = () => cards.evaluateAll(items => items.map(item => item.dataset.game));
    await expect(cards).toHaveCount(6);
    await expect(cards.first()).toHaveAttribute('data-game', /.+/);
    const seen = await keys();
    for(let i=1;i<8;i++){
      await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
      const picks=await keys();expect(new Set(picks).size).toBe(6);seen.push(...picks);
    }
    expect(new Set(seen).size).toBe(33);
    const last=await keys();await page.reload();
    await expect(cards.first()).toHaveAttribute('data-game', /.+/);
    const next=await keys();expect(next.some(key=>last.includes(key))).toBe(false);
    await page.waitForTimeout(500);expect(await keys()).toEqual(next);
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
    expect((await keys()).some(key=>next.includes(key))).toBe(false);
    const href=await cards.first().getAttribute('href');
    await cards.first().click();await expect(page).toHaveURL(new URL(prefix + href, 'http://127.0.0.1:4173/').href);
  });
  test(prefix + 'Home keeps rotation working when browser storage is unavailable', async ({page}) => {
    await page.addInitScript(() => {Object.defineProperty(window,'localStorage',{get(){throw new Error('Storage unavailable');}});});
    await page.goto(prefix + 'index.html');
    const cards=page.locator('#homeFeaturedGames .home-game-card');
    await expect(cards.first()).toHaveAttribute('data-game', /.+/);
    const before=await cards.evaluateAll(items=>items.map(item=>item.dataset.game));
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow',{persisted:true})));
    const after=await cards.evaluateAll(items=>items.map(item=>item.dataset.game));
    expect(after).toHaveLength(6);expect(after.some(key=>before.includes(key))).toBe(false);
  });
}
require('./empire-floor.cases.js');
