const {test, expect} = require('@playwright/test');

test('Bolt Brawl reads each fist: left jab, right hook, high uppercut, both up, and a guard', async ({page}) => {
  await page.goto('/about.html');
  const got = await page.evaluate(async () => {
    const {makeBoxer} = await import('/bolt-brawl-hands.js'), S = 40, FX = 144, FY = 126;
    // moves: [start, side, how far across, how far down] in face widths; each punch lasts a third of a second
    const run = (moves, guard, frozen) => {
      const box = makeBoxer(), seen = [];
      for (let i = 0; i < 90; i++) {
        const t = i / 30, hand = side => { let x = side ? .9 : -.9, y = 1.2; if (guard && t > 1) { x = side ? .3 : -.3; y = .3; } for (const [at, s, dx, dy] of moves) { const u = (t - at) / .33; if (s === side && u > 0 && u < 1) { x += dx * Math.sin(u * Math.PI); y += dy * Math.sin(u * Math.PI); } } return {x: FX + x * S, y: FY + y * S, seen: true}; };
        const busy = side => !frozen && moves.some(([at, s]) => s === side && t > at && t < at + .33) ? .6 : 0;
        const o = box.step({face: {x: FX, y: FY, s: S}, h: {hands: [hand(0), hand(1)], left: busy(0), right: busy(1), upL: 0, upR: 0}, lost: 0, lean: 0, crouch: 0, steer: 0}, 1 / 30);
        if (o.punch) seen.push(o.punch); if (o.over) seen.push('both'); if (o.block && seen.at(-1) !== 'guard') seen.push('guard');
      }
      return seen;
    };
    return {still: run([]), left: run([[1, 0, .8, .5]]), right: run([[1, 1, -.8, .5]]), up: run([[1, 1, 0, -2.6]]), both: run([[1, 0, 0, -2.6], [1, 1, 0, -2.6]]), combo: run([[1, 0, .8, .5], [1.5, 0, .8, .5], [2, 1, -.8, .5]]), guard: run([], true), drift: run([[1, 1, 0, -2.6], [2, 0, .8, .5]], false, true)};
  });
  expect(got).toMatchObject({still: [], drift: [], left: ['j'], right: ['h'], up: ['u'], combo: ['j', 'j', 'h']});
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

test('Bolt Brawl sees both arms thrown up even when the fists move too fast to follow', async ({page}) => {
  await page.goto('/about.html');
  const got = await page.evaluate(async () => {
    const {makeHands, makeBoxer} = await import('/bolt-brawl-hands.js'), W = 288, H = 384, S = 58, FX = 146, FY = 200;
    const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d', {willReadFrequently: true});
    const dot = (X, Y, r, col) => { x.fillStyle = col; x.beginPath(); x.arc(FX + X * S, FY + Y * S, r * S, 0, 7); x.fill(); };
    // the arms jump straight to the top: none, one, or both
    const run = (arms, lean) => {
      const P = makeHands(W, H), B = makeBoxer(); let over = 0;
      for (let i = 0; i < 75; i++) {
        x.fillStyle = 'rgb(134,129,109)'; x.fillRect(0, 0, W, H); x.fillStyle = 'rgb(30,30,32)'; x.fillRect(FX - S * 1.3, FY + S, S * 2.6, 200); dot(0, 0, .55, 'rgb(125,89,73)');
        for (const k of [-1, 1]) { const up = i > 45 && arms.includes(k); dot(up ? k * .5 : k * .8, up ? -2 : 1.2, .3, 'rgb(125,92,78)'); }
        const face = {x: FX, y: FY, s: S, seen: true}, h = P.step(x.getImageData(0, 0, W, H).data, face, [.435, .311], 1 / 30);
        if (B.step({face, h, lost: 0, lean, crouch: 0, steer: 0}, 1 / 30).over) over++;
      }
      return over;
    };
    return {none: run([], 0), left: run([-1], 0), right: run([1], 0), both: run([-1, 1], 0)};
  });
  expect(got).toEqual({none: 0, left: 0, right: 0, both: 1});
});
