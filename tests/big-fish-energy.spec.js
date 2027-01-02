const {test,expect}=require('@playwright/test');

// The game exposes its controls only when a test asks for them before it loads.
// Some test Macs have no 3D at all, or offer it and drop it at once. There the game must say so and offer a way back, and that is
// all that can be checked; the full game is checked on the machines that can draw it.
async function no3D(page){
  if(await page.evaluate(()=>{const g=document.createElement('canvas').getContext('webgl2');return !!g&&!g.isContextLost()&&!!g.getShaderPrecisionFormat(g.VERTEX_SHADER,g.HIGH_FLOAT);}))return false;
  await expect(page.locator('#err')).toBeVisible();
  await expect(page.locator('#err a[href="games.html"]')).toBeVisible();
  return true;
}
test.beforeEach(()=>test.setTimeout(120000));
// A pretend account stands in for sign-in; nothing here reaches the real server.
async function open(page,{user=null,calls=[],reply}={}){
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/cdn.jsdelivr.net/**',route=>route.fulfill({contentType:'text/javascript',body:''}));
  await page.route('**/cloud.js',route=>route.fulfill({contentType:'text/javascript',body:`window.EarnlyCloud={
    client:{auth:{getSession:async()=>({data:{session:${user?`{user:{id:'${user}'}}`:'null'}}})},functions:{invoke:async(name,o)=>({data:await window.fishServer(o.body)})}},
    leaderboard:async game=>({entries:game==='bigFishDaily'?[{rank:1,username:'PlayerOne',score:12000}]:[]})};`}));
  await page.exposeFunction('fishServer',body=>{calls.push(body);return reply?reply(body):body.action==='start3d'?{id:'11111111-1111-4111-8111-111111111111'}:{ok:true,mode:'story',amount:10,earned:10,score:0,rank:null};});
  await page.addInitScript(()=>{window.BFE_TEST=1;window.BFE_DPR=.25;});
  await page.goto('/big-fish-energy.html');test.skip(await no3D(page),'this machine has no 3D; the no-3D message was checked');
  await page.waitForFunction(()=>window.BFE);
  await page.evaluate(()=>{BFE.hold=1;BFE.quick=true;});
  return errors;
}

test('Big Fish Energy menus fit narrow iPhones and have a way back to the arcade',async({page})=>{
  const errors=await open(page);
  for(const [width,height] of [[320,568],[390,844],[440,956]]){
    await page.setViewportSize({width,height});
    await expect(page.locator('#play')).toBeInViewport();
    await expect(page.locator('#menu a.ext')).toBeVisible();
    for(const id of ['#play','#dly','#levels','#ups0','#ranks0'])expect((await page.locator(id).boundingBox()).height).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await expect(page.locator('body')).not.toContainText('Tester');
  // the site's own tab bar stays out of the game
  await expect(page.locator('#arcadeBottomNav')).toBeHidden();
  expect(errors).toEqual([]);
});

test('Big Fish Energy pays once per cleared level through the server and saves progress to the account',async({page})=>{
  const calls=[];const errors=await open(page,{user:'u1',calls});
  await page.locator('#play').click();await expect(page.locator('#hud')).toBeVisible();
  await page.evaluate(()=>BFE.win());
  await expect(page.locator('#coins')).toContainText('+10 Arcade Coins');
  expect(calls.map(c=>c.action)).toEqual(['start3d','finish3d']);
  expect(calls[0]).toMatchObject({mode:'story',level:1});expect(calls[1]).toMatchObject({final:true});
  // The browser never names an amount.
  expect(JSON.stringify(calls)).not.toContain('amount');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('arcadeBigFish')).open)).toBe(2);
  expect(errors).toEqual([]);
});

test('Big Fish Energy invites signed-out players to sign in and never calls the reward server',async({page})=>{
  const calls=[];await open(page,{calls});await page.locator('#play').click();await page.evaluate(()=>BFE.win());
  await expect(page.locator('#coins a')).toHaveAttribute('href','account.html');expect(calls).toEqual([]);
});

test('Big Fish Energy keeps a finished run that lost its connection and sends it next time',async({page})=>{
  let down=true;const calls=[];
  await open(page,{user:'u1',calls,reply:b=>b.action==='start3d'?{id:'11111111-1111-4111-8111-111111111111'}:{ok:true,mode:'story',amount:10,earned:10}});
  await page.evaluate(()=>{const c=EarnlyCloud.client.functions,real=c.invoke;window.netDown=true;c.invoke=(n,o)=>window.netDown&&o.body.action==='finish3d'?Promise.resolve({error:{}}):real(n,o);});
  await page.locator('#play').click();await page.waitForTimeout(300);await page.evaluate(()=>BFE.win());
  await expect(page.locator('#coins')).toContainText('next time you open the game');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('bigFishCoinsWaiting')).length)).toBe(1);
  await page.reload();await expect.poll(()=>calls.filter(c=>c.action==='finish3d').length,{timeout:8000}).toBe(1);
  await expect.poll(()=>page.evaluate(()=>JSON.parse(localStorage.getItem('bigFishCoinsWaiting')).length)).toBe(0);
});

test('Big Fish Energy shows today and Endless rankings',async({page})=>{
  await open(page);await page.locator('#ranks0').click();
  await expect(page.locator('#brows li')).toContainText('@PlayerOne');
  await page.locator('#bd2').click();await expect(page.locator('#bmsg')).toContainText('Nobody is on the board yet');
  await page.locator('#bx').click();await expect(page.locator('#menu')).toBeVisible();
});

test('Big Fish Energy pause stops the ocean and resume continues it',async({page})=>{
  await open(page);await page.locator('#play').click();await page.waitForTimeout(600);
  await page.locator('#pz').click();await expect(page.locator('#pause')).toBeVisible();
  const at=await page.evaluate(()=>BFE.s.time);await page.waitForTimeout(500);expect(await page.evaluate(()=>BFE.s.time)).toBe(at);
  await page.locator('#res').click();await expect.poll(()=>page.evaluate(()=>BFE.s.time)).toBeGreaterThan(at);
});

test('Big Fish Energy shows the whole game prize and marks levels beaten before signing in',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('arcadeBigFish',JSON.stringify({v:1,open:4,stars:{1:7,2:1,3:1}})));
  await open(page,{user:'u1',reply:b=>b.action==='progress3d'?{levels:[1]}:{id:'11111111-1111-4111-8111-111111111111'}});
  await page.locator('#levels').click();await expect(page.locator('.prize')).toContainText('5,000 Arcade Coins');
  await expect(page.locator('#seas .owe')).toHaveCount(2);await expect(page.locator('#lhint')).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(()=>innerWidth));
});
test('Big Fish Energy tries again when the first 3D picture is dropped, and says so only when both fail',async({page,context})=>{
  // Stands in for a phone short on memory: the first picture (or every one) comes back already lost.
  const drop=times=>{const real=HTMLCanvasElement.prototype.getContext;let n=0;HTMLCanvasElement.prototype.getContext=function(kind,...a){const g=real.call(this,kind,...a);if(g&&kind==='webgl2'&&this.id==='c'&&n++<times)g.getShaderPrecisionFormat=()=>null;return g;};};
  await page.addInitScript(drop,1);await open(page);await expect(page.locator('#err')).toBeHidden();
  const other=await context.newPage();await other.addInitScript(drop,99);await other.goto('/big-fish-energy.html');
  await expect(other.locator('#err')).toBeVisible();await expect(other.locator('#err a[href="games.html"]')).toBeVisible();
});
