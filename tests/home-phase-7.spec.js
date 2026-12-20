const {test, expect} = require('@playwright/test');
const {readFileSync} = require('node:fs');

test.beforeEach(async ({page}) => {
  await page.route('https://**/*', route => route.abort());
});

test('Phase 7 correction is mirrored, versioned and cached', () => {
  for (const file of ['index.html','home-compact.css','service-worker.js','coin-discovery.css']) {
    expect(readFileSync(file).equals(readFileSync('www/' + file)), file).toBe(true);
  }
  const home = readFileSync('index.html','utf8');
  const worker = readFileSync('service-worker.js','utf8');
  expect(home).toContain('home-compact.css?v=10');
  expect(worker).toContain("const CACHE_NAME = 'earnly-street-racing-beta-20261220'");
  expect(worker).toContain("'./home-compact.css?v=10'");
  expect(worker).toContain("'./coin-discovery.css'");
});

test('Phase 7 master checklist tracks every original row and the prompt limitation', () => {
  const checklist = readFileSync('docs/homepage-3-phase-1.md','utf8');
  const rows = checklist.split('\n').filter(line => /^\| [1-6] \|/.test(line));
  expect(rows).toHaveLength(271);
  for (const row of rows) expect(row.slice(2,-2).split(' | ')).toHaveLength(7);
  expect(checklist).toContain('The complete original Phase 2 prompt was not available');
  expect(readFileSync('docs/development-continuation.md','utf8')).toContain('| homepage-3-phase-7 |');
});

for (const prefix of ['/', '/www/']) {
  test(`Profile coin entry stylesheet is present on ${prefix}`, async ({page}) => {
    const response = await page.goto(prefix + 'coin-discovery.css');
    expect(response.status()).toBe(200);
    expect(await response.text()).toContain('.coin-shop-entry');
  });
}

for (const prefix of ['/', '/www/']) {
  test(`Spuddy Evolution artwork fills its premium landscape card on ${prefix}`, async ({page}) => {
    await page.addInitScript(() => {
      const games = ['bubblePop','crystalCommand','neonBreach','spuddyTurf','spuddyDefense','earnlyStreetRacing','spuddyEvolution','bigFishEnergy','metalMayhem','spudsKitchen','spudsEmpire'];
      localStorage.setItem('earnly.home.discovery.v1.adventure', JSON.stringify({
        signature:games.slice().sort().join('|'),
        remaining:['spuddyEvolution','spuddyDefense','earnlyStreetRacing'],
        previous:[]
      }));
    });
    await page.setViewportSize({width:390,height:844});
    await page.goto(prefix + 'index.html');
    const card = page.locator('[data-game="spuddyEvolution"]');
    await expect(card).toBeVisible();
    const image = card.locator('img');
    await expect.poll(() => image.evaluate(node => node.naturalWidth)).toBeGreaterThan(0);
    const presentation = await image.evaluate(node => {
      const style = getComputedStyle(node);
      const imageBox = node.getBoundingClientRect();
      const artBox = node.closest('.home-game-art').getBoundingClientRect();
      return {
        fit:style.objectFit,
        position:style.objectPosition,
        padding:style.padding,
        width:imageBox.width,
        height:imageBox.height,
        artWidth:artBox.width,
        artHeight:artBox.height
      };
    });
    expect(presentation.fit).toBe('cover');
    expect(presentation.position).toBe('50% 46%');
    expect(presentation.padding).toBe('0px');
    expect(presentation.width).toBeGreaterThanOrEqual(presentation.artWidth);
    expect(presentation.height).toBeGreaterThanOrEqual(presentation.artHeight);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  });
}
