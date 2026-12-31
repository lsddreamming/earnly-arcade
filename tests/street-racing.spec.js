const {test, expect} = require('@playwright/test');
// Runs only on machines that can draw 3D (see playwright.yml), so every check here is against the real game.
test.describe.configure({timeout:480000});

test('Street Racing starts a race, pauses and leaves', async ({page, baseURL}) => {
  const errors = [], outside = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => { if (!request.url().startsWith(baseURL)) outside.push(request.url()); });
  // Small, because test machines without a graphics card draw very slowly. The app copy is byte-identical (contract test).
  await page.setViewportSize({width:320, height:480});
  // The game it replaced still sends old links here.
  await page.goto('/harbor-getaway.html');
  await expect(page).toHaveURL(/street-racing\.html$/);
  await expect(page.locator('#en')).toHaveText('Pier Loop', {timeout:60000});
  await expect(page.locator('#cn')).toHaveText('Bayline Scout');
  expect(await page.evaluate(() => localStorage.getItem('arcadeRecentGames'))).toBeNull();
  await page.locator('#play').click();
  await expect(page.locator('#hud')).toBeVisible();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('arcadeRecentGames'))[0])).toBe('earnlyStreetRacing');
  // The car drives itself once the lights go. The countdown runs in game time, so a slow test machine needs minutes.
  await expect.poll(async () => Number(await page.locator('#kv').textContent()), {timeout:300000}).toBeGreaterThan(20);
  await page.keyboard.press('Escape');
  await expect(page.locator('#pause')).toBeVisible();
  await page.locator('#res').click();
  await expect(page.locator('#pause')).toBeHidden();
  await page.keyboard.press('Escape');
  expect(errors).toEqual([]);
  expect(outside).toEqual([]);
  await page.locator('#pause .exit').click();
  await expect(page).toHaveURL(/games\.html$/);
});

test('Street Racing garage fits small phones and sells upgrades', async ({page}) => {
  await page.setViewportSize({width:320, height:568});
  await page.addInitScript(() => localStorage.setItem('earnlystreet.cash', '600'));
  await page.goto('/street-racing.html');
  await expect(page.locator('#play')).toBeInViewport({ratio:.9, timeout:60000});
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole('button', {name:/^Engine/}).click();
  await expect(page.locator('#cash')).toHaveText('$350');
  await expect(page.getByRole('button', {name:/^Engine/})).toHaveAccessibleName(/level 1 of 5/);
  await page.getByRole('button', {name:'Next car'}).click();
  await expect(page.locator('#cn')).toHaveText('Dockhand 440');
  await expect(page.locator('#how')).toHaveText('Or beat Mack to win it');
  await expect(page.locator('#play')).toHaveText('Race in Bayline Scout');
});

test('Street Racing explains itself and offers a way out without 3D graphics', async ({page}) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return /webgl/.test(kind) ? null : real.call(this, kind, ...rest); };
  });
  await page.goto('/street-racing.html');
  await expect(page.locator('#note')).toContainText('needs WebGL 2');
  await expect(page.locator('#play')).toBeHidden();
  await page.locator('#menu .exit').click();
  await expect(page).toHaveURL(/games\.html$/);
});
