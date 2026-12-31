const { test, expect } = require('@playwright/test');
const path = require('node:path'), { pathToFileURL } = require('node:url');
// The match itself runs only on machines that can draw 3D (see playwright.yml).
test.describe.configure({timeout:480000});

test('Spuddy Defense can be won, lost, saved and resumed by its rules', async () => {
  const fs = require('node:fs'), code = fs.readFileSync(path.join(__dirname, '../spuddy-defense-rules.js'), 'utf8'), E = await import('data:text/javascript,' + encodeURIComponent(code));
  for (const m of E.MAPS) { expect(m.waves).toHaveLength(E.WAVES); expect(m.pads.length).toBeGreaterThan(14); const r = E.roadOf(m.id); for (const [x, y] of m.pads) expect(Math.min(...r.pts.map(p => Math.hypot(p[0] - x, p[1] - y)))).toBeGreaterThan(1.1); }
  const run = build => { const s = E.create('meadow'); for (let i = 0; i < 90000 && !s.over; i++) { if (build && i % 15 === 0) { const free = E.MAPS[0].pads.findIndex((_, k) => !s.towers.some(t => t.pad === k)), t = s.towers.filter(t => t.lvl < 4).sort((a, b) => E.price(s, a) - E.price(s, b))[0]; if (free >= 0 && (s.towers.length < 5 || !t || i % 45 === 0)) E.build(s, free, ['spray', 'cannon', 'frost', 'coil', 'mortar'][s.towers.length % 5]); else if (t) E.upgrade(s, t); } if (!s.on && i > 60) E.call(s); E.step(s); s.events.length = 0; } return s; };
  expect(run(true).over).toBe('won'); expect(run(false).over).toBe('lost');
  const s = E.create('frost'); E.build(s, 0, 'spray'); const back = E.unpack(E.pack(s)); expect(back.towers).toHaveLength(1); expect(back.cash).toBe(s.cash); expect(E.unpack('{"v":1}')).toBeNull(); expect(E.build(s, 0, 'spray')).toBeNull();
});

test('Spuddy Defense teaches the first towers, plays on Auto and keeps the match', async ({ page, baseURL }) => {
  const errors = [], outside = []; page.on('pageerror', e => errors.push(e.message)); page.on('request', r => { if (!r.url().startsWith(baseURL) && !/^(data|blob):/.test(r.url())) outside.push(r.url()); });
  await page.setViewportSize({width:320, height:568}); await page.goto('/spuddy-defense.html'); await page.getByRole('button', {name:'Play Sunny Meadow'}).click(); await expect(page.locator('#wait')).toBeHidden({timeout:120000});
  const pad = async i => { const q = await page.evaluate(async i => { const {debug:d} = await import('./spuddy-defense-main.js?v=3'); return d.V.where(...d.E.MAPS[0].pads[i], .1); }, i); await page.mouse.click(q.x, q.y); };
  await expect(page.locator('#coach')).toContainText('Tap a glowing spot', {timeout:60000}); await pad(0); await page.getByRole('button', {name:/^Sprayer/}).click({timeout:60000}); await expect(page.locator('#cash')).toHaveText('170', {timeout:60000});
  await expect(page.locator('#coach')).toContainText('Add one more', {timeout:60000}); await page.waitForTimeout(3000); await pad(1); await page.getByRole('button', {name:/^Sprayer/}).click({timeout:60000}); await page.locator('#go').click({force:true}); await expect(page.locator('#go')).toContainText('left', {timeout:60000});
  await page.locator('#speed').click(); await page.locator('#speed').click(); await expect(page.locator('#speed')).toHaveText('4×'); await page.locator('#auto').click(); await expect(page.locator('#auto')).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#pause').click(); await page.getByRole('button', {name:'Menu'}).click(); await page.reload(); await expect(page.locator('#continue')).toContainText('Sunny Meadow'); expect(errors).toEqual([]); expect(outside).toEqual([]);
});

test('Spuddy Defense menu fits small phones and links back to the arcade', async ({ page }) => {
  await page.setViewportSize({width:320, height:568}); await page.goto('/spuddy-defense.html'); await expect(page.locator('.map')).toHaveCount(3); await expect(page.locator('#back')).toHaveAttribute('href', 'games.html'); expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320); await expect(page.locator('.map.lock')).toHaveCount(2);
});
