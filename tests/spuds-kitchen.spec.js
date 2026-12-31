const { test, expect } = require('@playwright/test');

test('Kitchen teaches the first merges, saves, and never asks for coins from a guest', async ({ page, baseURL }) => {
  const errors = [], outside = []; page.on('pageerror', e => errors.push(e.message)); page.on('request', r => { if (!r.url().startsWith(baseURL) && !/^(data|blob):/.test(r.url())) outside.push(r.url()); });
  await page.goto('/spuds-kitchen.html'); await expect(page.locator('#coachText')).toContainText('Drag one bunch of berries');
  const drag = async (a, b) => { const r = await page.locator('#board').boundingBox(), c = r.width / 7, at = i => [r.x + (i % 7 + .5) * c, r.y + (Math.floor(i / 7) + .5) * c]; await page.mouse.move(...at(a)); await page.mouse.down(); await page.mouse.move(...at(b), {steps:6}); await page.mouse.up(); };
  await drag(36, 37); await expect(page.locator('#coachText')).toContainText('boxed beans'); await drag(37, 29); await expect(page.locator('#coachText')).toContainText('Tap Serve'); await page.locator('.order.go').click();
  await expect(page.locator('#coachText')).toContainText('its twin'); await page.waitForTimeout(400); await page.reload(); await expect(page.locator('#cN')).toHaveText('12');
  await page.locator('#energy').click(); await expect(page.getByRole('dialog')).toContainText('Free snack break'); expect(outside).toEqual([]); expect(errors).toEqual([]);
});

const LIBRARY = `window.CrystalSupabase={createClient(){const w=()=>JSON.parse(localStorage.fakeWallet||'{"balance":700,"seen":{}}');return{auth:{getSession:async()=>({data:{session:{user:{id:'u1'}}}})},
from:t=>{const q={select:()=>q,eq:(k,v)=>{q[k]=v;return q},maybeSingle:async()=>{const s=w();return t==='coin_wallets'?{data:{balance:s.balance}}:{data:s.seen[q.client_event_id]?{amount:s.seen[q.client_event_id]}:null}}};return q},
rpc:async(f,a)=>{const s=w(),p={full:150,big:500}[a.p_pack];if(!s.seen[a.p_event_id]){if(s.balance<p)return{error:{message:'Not enough Arcade Coins'}};s.balance-=p;s.seen[a.p_event_id]=p}localStorage.fakeWallet=JSON.stringify(s);if(localStorage.dropReply){localStorage.removeItem('dropReply');return{error:{message:'lost'}}}return{data:{energy:p===500?400:100,wallet:s}}}}}};`;
test('Arcade Coins buy energy once, even when the answer gets lost', async ({ page }) => {
  await page.route('**/crystal-command-vendor.js', r => r.fulfill({contentType:'text/javascript', body:LIBRARY}));
  await page.addInitScript(() => { localStorage['sb-test'] = '1'; }); await page.goto('/spuds-kitchen.html');
  await page.evaluate(async () => { const {kitchen} = await import('./spuds-kitchen.js?v=2'); kitchen.s.taught = 1; kitchen.s.energy = 0; kitchen.teach(); kitchen.after(); });
  await page.locator('#energy').click(); await page.getByRole('button', {name:'150'}).click(); await expect(page.locator('#eN')).toHaveText('100'); await expect(page.locator('#aN')).toHaveText('550');
  await page.evaluate(() => { localStorage.dropReply = '1'; }); await page.getByRole('button', {name:'500'}).click(); await expect(page.getByRole('dialog')).toContainText('won’t be charged twice'); await expect(page.locator('#eN')).toHaveText('100');
  await page.reload(); await expect(page.locator('#eN')).toHaveText('500'); await expect(page.locator('#aN')).toHaveText('50'); await page.reload(); await expect(page.locator('#eN')).toHaveText('500');
  await page.locator('#energy').click(); await page.getByRole('button', {name:'150'}).click(); await expect(page.getByRole('dialog')).toContainText('100 Arcade Coins short');
});
