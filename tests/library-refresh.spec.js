const { test, expect } = require('@playwright/test');
const path = require('node:path');

test('a failed refresh keeps private creations only within the same testing session', async ({ page }) => {
  await page.route('**/*', route => {
    const name = new URL(route.request().url()).pathname.slice(1);
    if (['earnly-studio.html', 'earnly-studio.js'].includes(name)) {
      return route.fulfill({ path: path.join(__dirname, '..', name) });
    }
    return route.abort();
  });
  await page.addInitScript(() => {
    let user = { id: 'first', email: 'first@example.test' };
    window.supabase = { createClient: () => ({
      auth: {
        getUser: async () => ({ data: { user } }),
        onAuthStateChange(callback) {
          callback('INITIAL_SESSION', { user });
          window.switchFixture = () => {
            user = { id: 'second', email: 'second@example.test' };
            callback('SIGNED_IN', { user });
            return document.querySelector('#jobs').textContent;
          };
        }
      },
      functions: { async invoke(name, { body }) {
        if (body.action !== 'library') throw Error('Unexpected action');
        const jobs = [{ id: user.id, kind: 'image', state: 'ready', prompt: user.id + ' private image' }];
        if (user.id === 'first' && window.fixtureFailure) throw Error('Offline');
        if (user.id === 'first' && window.fixtureDelay) await new Promise(resolve => { window.releaseFirst = resolve; });
        return { data: { jobs, credits: 1, enabled: false } };
      } }
    }) };
  });
  await page.goto('https://earnlyarcade.com/earnly-studio.html#testing-library');
  const jobs = page.locator('#jobs');
  await expect(jobs).toContainText('first private image');
  await page.evaluate(() => { window.fixtureFailure = true; });
  await page.locator('#refresh').click();
  await expect(page.locator('#refreshStatus')).toHaveText('Couldn’t refresh. Try again.');
  await expect(jobs).toContainText('first private image');
  await expect(page.locator('#generate')).toBeDisabled();
  await page.evaluate(() => { window.fixtureFailure = false; window.fixtureDelay = true; });
  await page.locator('#refresh').click();
  await page.waitForFunction(() => !!window.releaseFirst);
  expect(await page.evaluate(() => window.switchFixture())).not.toContain('first private image');
  await expect(jobs).toContainText('second private image');
  await page.evaluate(() => window.releaseFirst());
  await expect(jobs).not.toContainText('first private image');
});
