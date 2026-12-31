const {test, expect} = require('@playwright/test');

test('Spud Slopes turns a lean, a crouch and a jump into the right moves at any distance', async ({page}) => {
  await page.goto('/about.html');
  const moves = await page.evaluate(async () => {
    const {makeRider} = await import('/spud-slopes-track.js'), out = {};
    // near and far players: the same body move must steer the same way
    for (const size of [26, 50]) {
      const run = (path, frames = 20) => {
        const rider = makeRider(); rider.center({x: 140, y: 130, s: size, seen: true, quiet: 0});
        let last, jumped = false;
        for (let i = 0; i < 20 + frames; i++) { const [x, y] = path(i < 20 ? 0 : (i - 20) / frames); last = rider.step({x: 140 + x * size, y: 130 + y * size, s: size, seen: true, quiet: 0}, 1 / 30); jumped ||= last.jump; }
        return {steer: +last.steer.toFixed(2), crouch: +last.crouch.toFixed(2), jumped};
      };
      out[size] = {still: run(() => [0, 0]), right: run(k => [k * 1.6, k * .28]), left: run(k => [-k * 1.6, k * .28]), crouch: run(k => [0, k * 1.6]), jump: run(k => [0, -Math.sin(k * Math.PI) * 1.2], 12)};
    }
    const rider = makeRider(); rider.center({x: 140, y: 130, s: 30, seen: true, quiet: 0});
    for (let i = 0; i < 20; i++) rider.step({x: 200, y: 130, s: 30, seen: true, quiet: 0}, 1 / 30);
    let gone; for (let i = 0; i < 60; i++) gone = rider.step(null, 1 / 30);
    out.gone = gone.steer; return out;
  });
  for (const size of [26, 50]) {
    expect(moves[size].still).toEqual({steer: 0, crouch: 0, jumped: false});
    expect(moves[size].right.steer).toBeGreaterThan(.9); expect(moves[size].left.steer).toBeLessThan(-.9);
    expect(moves[size].right).toMatchObject({crouch: 0, jumped: false}); expect(moves[size].left).toMatchObject({crouch: 0, jumped: false});
    expect(moves[size].crouch.crouch).toBeGreaterThan(.8); expect(moves[size].crouch.jumped).toBe(false);
    expect(moves[size].jump.jumped).toBe(true);
  }
  expect(moves.gone).toBe(0); // out of the picture: ride straight
});

test('Spud Slopes shows how to stand before it asks for the camera, and touch still works', async ({page}) => {
  test.setTimeout(120000);
  await page.addInitScript(() => { window.__asked = 0; if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = async () => { window.__asked++; throw new DOMException('no', 'NotAllowedError'); }; });
  await page.goto('/spud-slopes.html', {waitUntil: 'domcontentloaded'});
  // Press through the page itself: runners without a graphics chip draw this game too slowly for timed taps.
  const press = id => page.evaluate(i => document.getElementById(i).click(), id);
  await expect.poll(async () => { await press('camGo'); return page.evaluate(() => document.getElementById('camGo').disabled || !document.getElementById('calib').hidden); }, {timeout: 60000}).toBe(true);
  test.skip(await page.evaluate(() => document.getElementById('camGo').disabled), 'This runner has no 3D graphics.');
  expect(await page.evaluate(() => [document.getElementById('spot').hidden, document.getElementById('spot').textContent.includes('about 3 feet back'), window.__asked])).toEqual([false, true, 0]);
  await press('calGo');
  await expect.poll(() => page.evaluate(() => document.getElementById('calNote').textContent), {timeout: 30000}).toContain('tap Allow');
  await press('calX');
  expect(await page.evaluate(() => [document.getElementById('calib').hidden, document.getElementById('start').hidden])).toEqual([true, false]);
});

test('Body control finds nobody in an empty room and stays quick', async ({page}) => {
  await page.goto('/about.html');
  const empty = await page.evaluate(async () => {
    const {makeFollower} = await import('/spud-slopes-track.js'), W = 288, H = 384, f = makeFollower(W, H), blank = new Uint8Array(W * H).fill(120), t0 = performance.now();
    for (let i = 0; i < 30; i++) f.step(blank, 1 / 30);
    return {face: f.face, slow: (performance.now() - t0) / 30};
  });
  expect(empty.face).toBeNull(); // an empty room is not a player
  expect(empty.slow).toBeLessThan(250);
});
