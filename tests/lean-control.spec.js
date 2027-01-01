const {test, expect} = require('@playwright/test');

test('Body control tells a jump from standing up, and leaning from crouching', async ({page}) => {
  await page.goto('/about.html');
  const got = await page.evaluate(async () => {
    const {makeRider} = await import('/spud-slopes-track.js'), {makeHop, makeLatch} = await import('/lean-control.js'), S = 40;
    // a path gives the head position in face widths (across, down) at each moment
    const run = path => {
      const R = makeRider(), hop = makeHop(), low = makeLatch(), out = {jumps: 0, crouches: 0, left: 0, right: 0}; let was = false;
      R.center({x: 144, y: 126, s: S});
      for (let i = 0; i < 90; i++) {
        const [x, y] = path(i / 30), r = R.step({x: 144 + x * S, y: 126 + y * S, s: S, seen: true, quiet: 0}, 1 / 30), d = low(r.crouch);
        if (hop(r, 1 / 30)) out.jumps++; if (d && !was) out.crouches++; was = d;
        out.left = Math.min(out.left, r.steer); out.right = Math.max(out.right, r.steer);
      }
      return out;
    };
    const ramp = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
    return {
      still: run(() => [0, 0]),
      crouch: run(t => [0, 1.2 * (ramp(t, .8, 1) - ramp(t, 1.8, 1.95))]),
      jump: run(t => [0, t > 1 && t < 1.4 ? -1.1 * Math.sin((t - 1) / .4 * Math.PI) : 0]),
      left: run(t => [-1.5 * ramp(t, .8, 1.2), .25 * ramp(t, .8, 1.2)]),
      right: run(t => [1.5 * ramp(t, .8, 1.2), .25 * ramp(t, .8, 1.2)])
    };
  });
  expect(got.still).toEqual({jumps: 0, crouches: 0, left: 0, right: 0});
  expect(got.crouch).toMatchObject({jumps: 0, crouches: 1});
  expect(got.jump).toMatchObject({jumps: 1, crouches: 0});
  expect(got.left.left).toBeLessThan(-.9); expect(got.left).toMatchObject({jumps: 0, crouches: 0, right: 0});
  expect(got.right.right).toBeGreaterThan(.9); expect(got.right).toMatchObject({jumps: 0, crouches: 0, left: 0});
});

for (const game of ['rainline', 'tater-tide']) test(`${game} explains where to stand before it asks for the camera, and touch still works`, async ({page}) => {
  test.setTimeout(120000);
  await page.addInitScript(() => { window.__asked = 0; const get = async () => { window.__asked++; throw new DOMException('no', 'NotAllowedError'); }; if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = get; else Object.defineProperty(navigator, 'mediaDevices', {value: {getUserMedia: get}}); });
  await page.goto(`/${game}.html`, {waitUntil: 'domcontentloaded'});
  await expect.poll(() => page.evaluate(() => { const b = document.getElementById('bodyGo'); if (b?.onclick && !document.getElementById('lcUp')) b.click(); return document.getElementById('lcUp')?.textContent || ''; }), {timeout: 60000}).toContain('about 3 feet back');
  expect(await page.evaluate(() => window.__asked)).toBe(0);
  await page.evaluate(() => document.querySelector('#lcUp .lcGo').click());
  await expect.poll(() => page.evaluate(() => document.getElementById('lcN').textContent), {timeout: 30000}).toContain('tap Allow');
  await page.evaluate(() => document.querySelector('#lcUp .lcNo').click());
  expect(await page.evaluate(() => [!document.getElementById('lcUp'), getComputedStyle(document.getElementById('menu')).display !== 'none'])).toEqual([true, true]);
});
