const {test,expect}=require('@playwright/test');
// Play, earn coins, dress up your Spud. Local fixtures only: no real wallet or purchase calls.
const item=(id,name,slot,coinPrice,extra={})=>({id,name,slot,coinPrice,rarity:coinPrice?'rare':'common',imageUrl:'cosmetic-'+id+'.svg',isStarter:!coinPrice,...extra});
const items=[item('cyber-starter','Cyber Starter','avatar',0),item('starter-suit','Pilot Suit','outfit',0),item('trail-boots','Trail Boots','shoes',0),
 item('amber-goggles','Amber Goggles','face',300),item('neon-phantom','Neon Phantom','avatar',250),item('storm-coat','Storm Coat','outfit',450),
 item('vip-effect','Aurora','effect',1,{vipOnly:true}),item('ion-army','Ion Army','army',10),item('radiant-boots','Radiant Boots','shoes',5,{availableUntil:'2020-01-01T00:00:00Z'})];
async function setup(page,{coins='260',signedIn=true}={}){
 const user={username:'SpudTester',coins,lifetimeEarned:coins,inventory:items.filter(i=>!i.coinPrice).map(i=>i.id),equipped:Object.fromEntries(items.filter(i=>i.isStarter).map(i=>[i.slot,i])),totalSkinsUnlocked:1},writes=[];
 await page.route('https://**/*',r=>r.abort());
 const session=signedIn?"{access_token:'t',user:{id:'qa'}}":'null';
 await page.route('**/cloud.js*',r=>r.fulfill({contentType:'text/javascript',body:`window.EarnlyCloud={ready:true,client:{auth:{getSession:async()=>({data:{session:${session}}}),onAuthStateChange:()=>({})}},session:async()=>(${session}),user:async()=>null,profile:async()=>null,walletInfo:async()=>null,syncServerRewards:async()=>{}};setTimeout(()=>dispatchEvent(new Event('earnly-cloud-ready')),0);`}));
 await page.route('**/avatars/api/**',r=>{
  const req=r.request(),path=new URL(req.url()).pathname.split('/api')[1],headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type,idempotency-key'};
  if(req.method()==='OPTIONS')return r.fulfill({status:204,headers});
  if(req.method()==='POST'){const bought=items.find(i=>i.id===req.postDataJSON().itemId);writes.push(bought.id);user.coins=String(user.coins-bought.coinPrice);user.inventory.push(bought.id);user.equipped[bought.slot]=bought;return r.fulfill({headers,json:{user}});}
  const json={'/config':{supabaseUrl:'https://x.co',publishableKey:'x',game:'snake'},'/shop':{items},'/me':{user},'/leaderboard':{game:'snake',players:[]}}[path];
  return r.fulfill({headers,status:json?200:404,json:json||{}});
 });
 await page.addInitScript(([coins,signedIn])=>{localStorage.setItem('arcadeOnboardingSeen','1');localStorage.setItem('points',coins);if(signedIn)localStorage.setItem('earnlyLocalProgressOwner','qa');},[coins,signedIn]);
 return {user,writes};
}
for(const prefix of ['/','/www/']){
 test('Home shows the Spud, the next piece and how many coins are left '+prefix,async({page})=>{
  await setup(page);
  for(const width of [320,390,1280]){
   await page.setViewportSize({width,height:844});await page.goto(prefix+'index.html');
   const card=page.locator('.spud-card');
   await expect(card.locator('.spud-goal strong')).toHaveText('Amber Goggles');
   await expect(card.locator('.spud-goal')).toContainText('40 to go');
   await expect(card.getByRole('link',{name:'Style my Spud'})).toHaveAttribute('href','avatars.html');
   for(const link of await card.locator('a:visible').all())expect(Math.round((await link.boundingBox()).height)).toBeGreaterThanOrEqual(44);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await page.locator('.spud-card').getByRole('link',{name:'Earn coins'}).click();
  await expect(page.locator('[data-filter=coins]')).toHaveAttribute('aria-pressed','true');
  await expect(page.locator('#gamesSpudGoal')).toContainText('Amber Goggles');
 });
 test('The shop opens on what these coins buy, then what to save up for '+prefix,async({page})=>{
  const f=await setup(page);await page.setViewportSize({width:390,height:844});await page.goto(prefix+'avatars.html');
  await expect(page.locator('.shop-shelf')).toHaveText(['You can get these now','Save up for these']);
  // VIP, strategy-game and expired pieces stay out of the suggestions.
  await expect(page.locator('#shop-grid .item-card h3')).toHaveText(['Neon Phantom','Amber Goggles','Storm Coat']);
  await expect(page.locator('[data-item-id="storm-coat"] .item-left')).toHaveText('190 more to go');
  await page.getByRole('button',{name:'Buy Storm Coat',exact:true}).click();
  await expect(page.locator('#purchase-remaining')).toContainText('190 more coins');
  await expect(page.locator('#confirm-purchase')).toBeHidden();
  await page.getByRole('link',{name:/^Save up for Storm Coat/}).click();
  await expect(page).toHaveURL(/games\.html#coins$/);
  // The piece the player picked stays the goal everywhere.
  await expect(page.locator('#gamesSpudGoal')).toContainText('Storm Coat');
  expect(f.writes).toEqual([]);
  await page.goto(prefix+'avatars.html');await page.locator('[data-shop-view=mine]').click();
  await expect(page.locator('#shop-grid .item-card h3')).toHaveText(['Cyber Starter','Pilot Suit','Trail Boots']);
 });
 test('Results show progress to the goal and link to the piece '+prefix,async({page})=>{
  await setup(page,{coins:'300'});
  await page.addInitScript(()=>localStorage.setItem('earnlySpudGoal',JSON.stringify({id:'amber-goggles',name:'Amber Goggles',price:300,image:'cosmetic-amber-goggles.svg',picked:true})));
  await page.goto(prefix+'snake.html');
  await page.evaluate(()=>Arcade.gameResult({game:'snake',title:'Run complete',score:5,coins:20,playsLeft:2}));
  const goal=page.locator('.result-spud-goal');
  await expect(goal).toHaveText('You can get Amber Goggles now!');
  await goal.click();
  await expect(page).toHaveURL(/avatars\.html#item-amber-goggles$/);
  await expect(page.locator('#character-name')).toHaveText('Amber Goggles');
  await expect(page.locator('#tryon-action')).toContainText('Buy');
 });
 test('Guests see how to get an account, never a coin count that an account may not have '+prefix,async({page})=>{
  await setup(page,{signedIn:false,coins:'60'});await page.setViewportSize({width:320,height:700});
  const catalogReads=[];page.on('request',r=>{if(r.url().includes('/avatars/api/shop')&&!page.url().includes('avatars.html'))catalogReads.push(page.url());});
  for(const file of ['index.html','avatars.html','profile.html']){
   await page.goto(prefix+file);
   const goal=page.locator('[data-spud-goal]').first();
   await expect(goal).toContainText('Make a free account');await expect(goal).toHaveAttribute('href','account.html#create-account');
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  }
  await expect(page.locator('#profileAvatar img').first()).toBeVisible();
  expect(catalogReads).toEqual([]);
 });
}
test('A broken saved goal never breaks a page',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));await setup(page);
 await page.addInitScript(()=>localStorage.setItem('earnlySpudGoal','{"id":"<img>","price":"x"}'));
 await page.goto('/index.html');await expect(page.locator('.spud-card .spud-goal strong')).toHaveText('Amber Goggles');
 await page.goto('/snake.html');await page.evaluate(()=>Arcade.gameResult({game:'snake',score:1}));
 await expect(page.locator('dialog[open]')).toBeVisible();expect(errors).toEqual([]);
});
