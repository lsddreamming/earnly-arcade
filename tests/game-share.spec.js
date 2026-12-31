const {test, expect} = require('@playwright/test');

const games = [
  ['snake.html', 'Snake', 'snake.html'],
  ['mini.html?game=mergeRush', 'Merge Rush', 'mini.html?game=mergeRush'],
  ['www/taprush.html', 'Tap Rush', 'taprush.html'],
  ['spud-launch.html', 'Spud Launch', 'spud-launch.html']
];
for (const [path, name, link] of games) test('Share opens the share sheet with the ' + name + ' link', async ({page}) => {
  await page.addInitScript(() => {
    window.__shared = [];
    Object.defineProperty(navigator, 'share', {configurable: true, value: async data => { window.__shared.push(data); }});
  });
  await page.goto('/' + path, {waitUntil: 'domcontentloaded'});
  const share = page.getByRole('button', {name: 'Share ' + name + ' with a friend'});
  await expect(share).toHaveCount(1);
  await share.click();
  await expect.poll(() => page.evaluate(() => window.__shared)).toEqual([
    {title: name + ' on EarnlyArcade', text: 'Check out ' + name + ' on EarnlyArcade!', url: 'https://earnlyarcade.com/' + link}
  ]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width + 1);
});

test('Share copies the link when the browser has no share sheet, and stays quiet when canceled', async ({page}) => {
  await page.addInitScript(() => {
    window.__copied = [];
    Object.defineProperty(navigator, 'share', {configurable: true, value: undefined});
    Object.defineProperty(navigator, 'clipboard', {configurable: true, value: {writeText: async text => { window.__copied.push(text); }}});
  });
  await page.goto('/snake.html', {waitUntil: 'domcontentloaded'});
  const share = page.getByRole('button', {name: 'Share Snake with a friend'});
  await share.click();
  await expect(page.locator('#earnlyShareTip')).toHaveText('Link copied. Paste it in a text.');
  expect(await page.evaluate(() => window.__copied)).toEqual(['Check out Snake on EarnlyArcade! https://earnlyarcade.com/snake.html']);
  await page.evaluate(() => { Object.defineProperty(navigator, 'share', {configurable: true, value: async () => { throw new DOMException('Share canceled', 'AbortError'); }}); });
  await share.click();
  expect(await page.evaluate(() => window.__copied.length)).toBe(1);
});
