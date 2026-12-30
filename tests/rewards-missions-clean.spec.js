const {test,expect}=require('@playwright/test');
// Rewards and Missions: one header, one tab bar, one kind of row. Local data only.
test.beforeEach(async({page})=>{
 await page.route('https://**',r=>r.abort());
 await page.addInitScript(()=>{localStorage.setItem('arcadeOnboardingSeen','1');localStorage.setItem('arcadeSound','off');});
});
for(const prefix of ['/','/www/'])for(const width of [320,390,1024]){
 test(`Rewards and Missions fit and keep big tap targets ${prefix} ${width}px`,async({page})=>{
  await page.setViewportSize({width,height:844});
  const tabs=[];
  for(const file of ['rewards.html','stats.html']){
   await page.goto(prefix+file);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
   for(const row of await page.locator('.p-row:visible').all())expect((await row.boundingBox()).height).toBeGreaterThanOrEqual(44);
   for(const button of await page.locator('.p-row button:visible').all())expect((await button.boundingBox()).height).toBeGreaterThanOrEqual(43.5);
   tabs.push(await page.locator('.progress-switch').boundingBox());
  }
  // Switching tabs never moves the tabs.
  expect(tabs[1].y).toBeCloseTo(tabs[0].y,0);
  expect(tabs[1].width).toBeCloseTo(tabs[0].width,0);
 });
}
test('Coin history shows spending as a minus',async({page})=>{
 await page.addInitScript(()=>localStorage.setItem('arcadeHistory',JSON.stringify([{source:'Brick Breaker',amount:12},{source:'Brick Breaker Continue',amount:-25}])));
 await page.goto('/rewards.html');
 await expect(page.locator('.history-value')).toHaveText(['+12','−25']);
 await expect(page.locator('.history-value').nth(1)).toHaveClass(/spent/);
});
test('Today puts the coin challenge first, and tapping a row plays it',async({page})=>{
 await page.goto('/stats.html');
 const challenge=page.locator('#challengeCard');
 await expect(challenge.locator('.p-pay.coins')).toHaveText(/^\+\d+ coins$/);
 await expect(challenge.locator('strong')).toHaveText(/^[\p{L}\p{N}]/u);
 const title=await challenge.locator('.p-text strong').boundingBox();await page.mouse.click(title.x+4,title.y+4);
 await expect(page).not.toHaveURL(/stats\.html/);
});
test('Best scores lists only played games and never a missing score',async({page})=>{
 await page.addInitScript(()=>{for(const [k,v] of Object.entries({gameRuns_snake:59,snakeBest:47,gameRuns_neonDrift:6,gameMetricTotal_neonDrift:900,gameRuns_memory:1,memoryBestMoves:18}))localStorage.setItem(k,v);});
 await page.goto('/stats.html');
 await page.getByText('Best scores',{exact:true}).click();
 const list=page.locator('#gameStatsList');
 await expect(list.locator('.p-row')).toHaveCount(3);
 await expect(list).toContainText('47 apples');await expect(list).toContainText('1 play');
 await expect(list).not.toContainText('1 plays');await expect(list).not.toContainText('No score');
});
test('Old mission links still open the right row',async({page})=>{
 await page.goto('/stats.html#challengeButton');
 await expect(page.locator('#challengeCard')).toBeInViewport();
 await page.goto('/stats.html#daily-arcade');
 await expect(page.locator('.daily-challenge-disclosure')).toHaveAttribute('open','');
});
test('Profile header scrolls away instead of covering the page',async({page})=>{
 await page.goto('/profile.html');
 expect(await page.locator('.topbar').evaluate(el=>getComputedStyle(el).position)).toBe('static');
});
