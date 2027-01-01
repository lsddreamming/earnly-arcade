const {test, expect} = require('@playwright/test');

test('tapping Turn on camera again while it wakes up never leaves a second camera behind', async ({page}) => {
  await page.goto('/about.html');
  const got = await page.evaluate(async () => {
    const {startCamera} = await import('/body-camera.js'), wait = ms => new Promise(r => setTimeout(r, ms));
    // stand-in cameras: each hands back a stream the test can see, and a video that wakes up when told
    const asked = [], real = navigator.mediaDevices;
    Object.defineProperty(navigator, 'mediaDevices', {configurable: true, value: {getUserMedia: async () => { await wait(60); const s = {stopped: false, getTracks: () => [{stop() { s.stopped = true; }}]}; asked.push(s); return s; }}});
    const video = () => ({videoWidth: 0, readyState: 0, play: async () => {}}), go = document.createElement('button'), note = document.createElement('p');
    let open = true; const live = () => open;
    // normal start: the button is locked until a picture arrives
    const v1 = video(), first = startCamera({video: v1, go, note, live}), locked = go.disabled; await wait(200); const waiting = note.textContent, stillLocked = go.disabled; v1.videoWidth = 480; v1.readyState = 4; const a = await first;
    // a second start while the first is still waking up
    const v2 = video(), old = startCamera({video: v2, go, note, live}); await wait(150); const v3 = video(), next = startCamera({video: v3, go, note, live}); await wait(200); v2.videoWidth = v3.videoWidth = 480; v2.readyState = v3.readyState = 4; const b = await old, c = await next;
    // leaving the setup screen while it wakes up turns the camera off
    const gone = startCamera({video: video(), go, note, live}); await wait(150); open = false; const d = await gone;
    Object.defineProperty(navigator, 'mediaDevices', {configurable: true, value: real});
    return {locked, waiting, stillLocked, first: a === asked[0], old: b, next: c === asked[2], left: d, stopped: asked.map(s => s.stopped)};
  });
  expect(got).toMatchObject({locked: true, stillLocked: true, first: true, old: null, next: true, left: null, stopped: [false, true, false, true]});
  expect(got.waiting).toContain('Starting your camera');
});

for (const [game, screen, go, box] of [['bolt-brawl', '#bodyUp', '#bodyUp .go1', '#byC'], ['rainline', '#lcUp', '#lcUp .lcGo', '#lcC']]) test(`${game} shows one camera box however often the button is tapped`, async ({page}) => {
  test.setTimeout(120000);
  await page.addInitScript(() => {
    window.__asked = 0; const get = async () => { window.__asked++; while (!window.__wake) await new Promise(r => setTimeout(r, 50)); const c = document.createElement('canvas'); c.width = 480; c.height = 640; const x = c.getContext('2d'); setInterval(() => { x.fillStyle = Math.random() < .5 ? '#333' : '#343'; x.fillRect(0, 0, 480, 640); }, 50); return c.captureStream(20); };
    Object.defineProperty(navigator, 'mediaDevices', {value: {getUserMedia: get}});
  });
  await page.goto(`/${game}.html`, {waitUntil: 'domcontentloaded'});
  await expect.poll(() => page.evaluate(s => { const b = document.getElementById('bodyGo'); if (b?.onclick && !document.querySelector(s)) b.click(); return !!document.querySelector(s); }, screen), {timeout: 60000}).toBe(true);
  await page.evaluate(async s => { for (let i = 0; i < 4; i++) { document.querySelector(s)?.click(); await new Promise(r => setTimeout(r, 120)); } }, go);
  expect(await page.evaluate(b => [window.__asked, document.querySelectorAll(b).length, getComputedStyle(document.querySelector(b)).opacity], box)).toEqual([1, 1, '0']);
  await page.evaluate(() => { window.__wake = true; });
  await expect.poll(() => page.evaluate(([s, b]) => document.querySelector(s)?.className === 'live' && document.querySelectorAll(b).length === 1 && getComputedStyle(document.querySelector(b)).opacity, [screen, box]), {timeout: 60000}).not.toBe(false);
  await page.evaluate(s => [...document.querySelectorAll(s + ' button')].at(-1).click(), screen);
  expect(await page.evaluate(([s, b]) => [document.querySelectorAll(s).length, document.querySelectorAll(b).length], [screen, box])).toEqual([0, 0]);
});

test('Home and Games point players to the games they can play with their body', async ({page}) => {
  await page.addInitScript(() => { if (!navigator.mediaDevices?.getUserMedia) Object.defineProperty(navigator, 'mediaDevices', {value: {getUserMedia: async () => null}}); });
  await page.goto('/index.html');
  await expect(page.locator('#homeBodyGames .hub-card')).toHaveCount(4);
  await page.goto('/games.html#body');
  await expect(page.locator('#games .catalog-tile')).toHaveCount(4);
  await expect(page.locator('#games .hub-body')).toHaveCount(4);
  await expect(page.locator('#gameBrowseCount')).toHaveText('4 games that use your body');
  // every game offered there really has the button
  const links = await page.locator('#games .game-play-button').evaluateAll(all => all.map(a => a.getAttribute('href')));
  for (const link of links) expect(await (await page.request.get('/' + link)).text()).toMatch(/id="(bodyGo|camGo)"/);
});

test('the iPhone app does not offer body play yet', async ({page}) => {
  await page.addInitScript(() => { window.Capacitor = {isNativePlatform: () => true, getPlatform: () => 'ios', Plugins: {}}; });
  await page.goto('/games.html');
  await expect(page.locator('#games .catalog-tile').first()).toBeVisible();
  await expect(page.locator('[data-filter=body]')).toBeHidden(); await expect(page.locator('#games .hub-body')).toHaveCount(0);
  await page.goto('/index.html');
  await expect(page.locator('#homeNewGames .hub-card').first()).toBeAttached(); await expect(page.locator('#homeBodySection')).toBeHidden();
});
