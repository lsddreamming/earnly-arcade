const {test, expect} = require('@playwright/test');

test('Bolt Brawl reads each fist: left jab, right hook, high uppercut, both up, and a guard', async ({page}) => {
  await page.goto('/about.html');
  const got = await page.evaluate(async () => {
    const {makeBoxer} = await import('/bolt-brawl-hands.js'), S = 40, FX = 144, FY = 126;
    // moves: [start, side, how far across, how far down] in face widths; each punch lasts a third of a second
    const run = (moves, guard) => {
      const box = makeBoxer(), seen = [];
      for (let i = 0; i < 90; i++) {
        const t = i / 30, hand = side => { let x = side ? .9 : -.9, y = 1.2; if (guard && t > 1) { x = side ? .3 : -.3; y = .3; } for (const [at, s, dx, dy] of moves) { const u = (t - at) / .33; if (s === side && u > 0 && u < 1) { x += dx * Math.sin(u * Math.PI); y += dy * Math.sin(u * Math.PI); } } return {x: FX + x * S, y: FY + y * S, seen: true}; };
        const o = box.step({face: {x: FX, y: FY, s: S}, h: {hands: [hand(0), hand(1)], left: 0, right: 0, upL: 0, upR: 0}, lost: 0, lean: 0, crouch: 0, steer: 0}, 1 / 30);
        if (o.punch) seen.push(o.punch); if (o.over) seen.push('both'); if (o.block && seen.at(-1) !== 'guard') seen.push('guard');
      }
      return seen;
    };
    return {still: run([]), left: run([[1, 0, .8, .5]]), right: run([[1, 1, -.8, .5]]), up: run([[1, 1, 0, -2.6]]), both: run([[1, 0, 0, -2.6], [1, 1, 0, -2.6]]), combo: run([[1, 0, .8, .5], [1.5, 0, .8, .5], [2, 1, -.8, .5]]), guard: run([], true)};
  });
  expect(got).toMatchObject({still: [], left: ['j'], right: ['h'], up: ['u'], combo: ['j', 'j', 'h']});
  expect(got.both).toContain('both'); expect(got.guard.at(-1)).toBe('guard'); expect(got.guard.length).toBeLessThanOrEqual(2);
});

test('Bolt Brawl explains where to stand before it asks for the camera, and the buttons still work', async ({page}) => {
  test.setTimeout(120000);
  await page.addInitScript(() => { window.__asked = 0; const get = async () => { window.__asked++; throw new DOMException('no', 'NotAllowedError'); }; if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = get; else Object.defineProperty(navigator, 'mediaDevices', {value: {getUserMedia: get}}); });
  await page.goto('/bolt-brawl.html', {waitUntil: 'domcontentloaded'});
  await expect.poll(() => page.evaluate(() => { const b = document.getElementById('bodyGo'); if (b?.onclick && !document.getElementById('bodyUp')) b.click(); return document.getElementById('bodyUp')?.textContent || ''; }), {timeout: 60000}).toContain('about 3 feet back');
  expect(await page.evaluate(() => window.__asked)).toBe(0);
  await page.evaluate(() => document.querySelector('#bodyUp .go1').click());
  await expect.poll(() => page.evaluate(() => document.getElementById('byN').textContent), {timeout: 30000}).toContain('tap Allow');
  await page.evaluate(() => document.querySelector('#bodyUp .alt').click());
  expect(await page.evaluate(() => [!document.getElementById('bodyUp'), document.getElementById('menu').hidden])).toEqual([true, false]);
});
