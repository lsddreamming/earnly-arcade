const {test, expect} = require('@playwright/test');
const {readFileSync} = require('node:fs');
const {catalog, deepPlayKeys, nextDiscovery, isNewGame, previewImages} = require('../home-featured.js');

test('discovery uses canonical categories, destinations and expiring release badges', () => {
  for (const prefix of ['', 'www/']) {
    const source = readFileSync(prefix + 'games.html', 'utf8');
    const keys = source.match(/const deepPlayKeys = new Set\(\[([^\]]+)\]\)/)[1].match(/[\w]+/g);
    expect([...deepPlayKeys].sort()).toEqual(keys.sort());
    for (const {key, href} of catalog) {
      expect(readFileSync(prefix + href.split('?')[0]).length).toBeGreaterThan(0);
      expect(readFileSync(prefix + 'game-preview-' + previewImages[key]).subarray(8,12).toString()).toBe('WEBP');
    }
  }
  const releases = {
    kaijolotl: '2027-01-02',
    goldenAcres: '2027-01-01',
    boltBrawl: '2026-12-29',
    taterTide: '2026-12-29',
    neonGetaway: '2026-12-29',
    rainline: '2026-12-28',
    spudLaunch: '2026-12-28',
    spudSlopes: '2026-12-26',
    skyTownFlyer: '2026-12-25',
    earnlyStreetRacing: '2026-12-20', spuddyTurf: '2026-11-10', spuddyEvolution: '2026-11-10',
    metalMayhem: '2026-11-17', spudsKitchen: '2026-11-24', spudsEmpire: '2026-11-25'
  };
  for (const [key, date] of Object.entries(releases)) {
    const start = Date.parse(date);
    expect(isNewGame(key, start - 1)).toBe(false);
    expect(isNewGame(key, start)).toBe(true);
    expect(isNewGame(key, start + 30 * 86400000 - 1)).toBe(true);
    expect(isNewGame(key, start + 30 * 86400000)).toBe(false);
  }
  expect(isNewGame('spuddyDefense', Date.parse('2026-11-25'))).toBe(false);
  expect(isNewGame('spuddyDefense', Date.parse('2026-12-03'))).toBe(true);
  expect(isNewGame('spuddyDefense', Date.parse('2026-12-26'))).toBe(false);
  expect(isNewGame('snake', Date.parse('2026-12-03'))).toBe(false);
  const now = Date.parse('2026-12-03');
  for (const deep of [true, false]) {
    const pool = catalog.filter(({key}) => deepPlayKeys.has(key) === deep);
    const played = pool.filter(({key}) => !isNewGame(key, now)).slice(0,5).map(({key}) => key);
    let saved;
    let previous = [];
    const seen = [];
    for (let visit = 0; visit < pool.length; visit++) {
      const batch = nextDiscovery(pool, saved, played, now, () => .5);
      if (!visit) expect(batch.selected.every(key => !played.includes(key))).toBe(true);
      expect(new Set(batch.selected).size).toBe(3);
      expect(batch.selected.every(key => !previous.includes(key))).toBe(true);
      seen.push(...batch.selected);
      saved = batch.state;
      previous = batch.selected;
    }
    for (let start = 0; start < seen.length; start += pool.length) {
      expect(new Set(seen.slice(start, start + pool.length)).size).toBe(pool.length);
    }
  }
});

for (const prefix of ['/', '/www/']) {
  test(`discovery mobile scrollers keep game launches deliberate on ${prefix}`, async ({page}) => {
    await page.route('https://**/*', route => route.abort());
    await page.addInitScript(() => localStorage.setItem('arcadeRecentGames', JSON.stringify(['neonDrift','snake','tapRush'])));
    await page.setViewportSize({width:390,height:844});
    await page.goto(prefix + 'index.html');
    const quick = page.getByRole('group', {name:'Quick games'});
    const adventure = page.getByRole('group', {name:'Big adventures'});
    for (const [row, deep] of [[quick,false],[adventure,true]]) {
      const cards = row.getByRole('link');
      await expect(cards).toHaveCount(3);
      const keys = await cards.evaluateAll(nodes => nodes.map(node => node.dataset.game));
      expect(keys.every(key => deepPlayKeys.has(key) === deep)).toBe(true);
      expect(keys.some(key => ['neonDrift','snake','tapRush'].includes(key))).toBe(false);
      const peek = await row.evaluate(el => {
        const row = el.getBoundingClientRect();
        return [...el.children].some(item => item.getBoundingClientRect().left < row.right && item.getBoundingClientRect().right > row.right);
      });
      expect(peek).toBe(true);
      await expect.poll(() => cards.first().locator('img').evaluate(img => img.naturalWidth)).toBeGreaterThan(0);
    }
    const originalUrl = page.url();
    const launch = quick.getByRole('link').first();
    await launch.evaluate(card => {
      card.dispatchEvent(new PointerEvent('pointerdown', {bubbles:true,pointerId:1,clientX:100}));
      card.dispatchEvent(new PointerEvent('pointermove', {bubbles:true,pointerId:1,clientX:60}));
      card.dispatchEvent(new PointerEvent('pointerup', {bubbles:true,pointerId:1,clientX:60}));
      card.dispatchEvent(new MouseEvent('click', {bubbles:true,cancelable:true,detail:1}));
    });
    await expect(page).toHaveURL(originalUrl);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    const href = await launch.getAttribute('href');
    await launch.click();
    await expect(page).toHaveURL(new URL(href, originalUrl).href);
  });
}

test('all discovery covers decode and their launch pages respond on both packages', async ({page,request}) => {
  await page.route('https://**/*', route => route.abort());
  await page.goto('/');
  for (const prefix of ['/', '/www/']) {
    const covers = catalog.map(({key}) => prefix + 'game-preview-' + previewImages[key]);
    const decoded = await page.evaluate(async urls => Promise.all(urls.map(async url => {
      const img = new Image();
      img.src = url;
      await img.decode();
      return [img.naturalWidth,img.naturalHeight];
    })), covers);
    expect(decoded.every(([width,height]) => width >= 384 && height >= 350)).toBe(true);
    for (const game of catalog) {
      const response = await request.get(prefix + game.href);
      expect(response.ok(), game.name).toBe(true);
      expect(response.headers()['content-type']).toContain('text/html');
    }
  }
});
