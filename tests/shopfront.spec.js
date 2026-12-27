const {selectShopSlot,openShopFilter}=require('./shop-category-helper');
const { test, expect } = require('@playwright/test');
// Deterministic test-only catalog and wallet. No calls reach real purchase APIs.
const data = [
 ['cyber-starter','Cyber Starter','avatar',0],['neon-phantom','Neon Phantom','avatar',250],['astra-prime','Astra Prime','avatar',1000],
 ['starter-suit','Pilot Suit','outfit',0],['neon-jacket','Neon Jacket','outfit',300],['storm-coat','Storm Coat','outfit',450],['aurora-armor','Aurora Armor','outfit',750],['solar-jacket','Solar Jacket','outfit',600],
 ['starter-blaster','Training Blaster','weapon',0],['orb-scepter','Orb Scepter','weapon',650],['solar-cannon','Solar Cannon','weapon',850],
 ['trail-boots','Trail Boots','shoes',0],['high-tops','Rose High-Tops','shoes',0],['radiant-boots','Radiant Boots','shoes',400],['neon-kicks','Neon Kicks','shoes',300],
 ['no-backpack','No Backpack','backpack',0],['adventure-pack','Adventure Pack','backpack',350],['aurora-pack','Aurora Pack','backpack',550],
 ['no-beard','Clean Shaven','beard',0],['explorer-beard','Explorer Beard','beard',0],['no-facewear','No Facewear','face',0],['round-glasses','Round Glasses','face',0],['star-goggles','Star Goggles','face',250],['amber-goggles','Amber Goggles','face',350],
 ['no-headwear','No Headwear','head',0],['ribbed-beanie','Ribbed Beanie','head',0],['comms-headset','Comms Headset','head',350],['sun-crown','Sun Crown','head',500],
 ['silver-chain','Silver Chain','jewelry',200],
];
const starters=['cyber-starter','starter-suit','starter-blaster','trail-boots','no-backpack','no-beard','no-facewear','no-headwear'];
// Production also includes transparent strategy-game defaults. They must not hide full avatar previews.
for(const slot of ['army','commander','building','battlefx']){data.push(['default-'+slot,'Default '+slot,slot,0]);starters.push('default-'+slot);}
const items=data.map(([id,name,slot,coinPrice])=>({id,name,slot,coinPrice,rarity:coinPrice===0?'common':coinPrice>=600?'legendary':'rare',imageUrl:'cosmetic-'+id+'.svg',isStarter:starters.includes(id)}));
const packs=[{id:'starter',coins:500,priceCents:199},{id:'plus',coins:1500,priceCents:499},{id:'vault',coins:4000,priceCents:999}];
async function setup(page,{coins='1250',signedIn=true,native=false}={}) {
 const user={username:'ShopTester',coins,lifetimeEarned:coins,inventory:items.filter(i=>i.coinPrice===0).map(i=>i.id),equipped:Object.fromEntries(items.filter(i=>i.isStarter).map(i=>[i.slot,i])),totalSkinsUnlocked:1};
 const writes=[],passReads=[];
 if(native)await page.addInitScript(()=>{window.Capacitor={isNativePlatform:()=>true};});
 await page.route('https://cdn.jsdelivr.net/**',r=>r.abort());
 await page.route('**/cloud.js',r=>r.fulfill({contentType:'text/javascript',body:`(()=>{let session=${signedIn?"{access_token:'test',user:{id:'qa'}}":"null"};const listeners=[];const auth={getSession:async()=>({data:{session}}),onAuthStateChange:fn=>{listeners.push(fn);return{};},signOut:async()=>{session=null;listeners.forEach(fn=>fn('SIGNED_OUT'));return{};}};window.EarnlyCloud={client:{auth},session:async()=>session,syncServerRewards:async()=>({}),profile:async()=>null,walletInfo:async()=>null};window.dispatchEvent(new CustomEvent('earnly-cloud-ready'));})();`}));
 await page.route('**/coin-shop/**',r=>r.fulfill({contentType:'application/json',body:JSON.stringify({available:false,packs})}));
 await page.route('**/avatars/api/**',async r=>{
  const req=r.request(),path=req.url().split('/api')[1];
  const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type,idempotency-key','Access-Control-Allow-Methods':'GET,POST'};
  const respond=(body,status=200)=>r.fulfill({status,headers,contentType:'application/json',body:JSON.stringify(body)});
  if(req.method()==='OPTIONS')return r.fulfill({status:204,headers});
  if(path==='/config')return respond({supabaseUrl:'https://zdwziebtbpuolusztede.supabase.co',publishableKey:'fixture',game:'snake'});
  if(path==='/shop')return respond({items});
  if(path==='/me')return respond({user});
  if(path==='/leaderboard')return respond({game:'snake',players:[]});
  if(path==='/shop/buy'||path==='/user/equip'){
   const i=items.find(i=>i.id===req.postDataJSON().itemId);writes.push({path,itemId:i.id,key:req.headers()['idempotency-key']});
   if(path==='/shop/buy'&&!user.inventory.includes(i.id)){
    if(BigInt(user.coins)<BigInt(i.coinPrice))return respond({error:{code:'INSUFFICIENT_COINS',message:'Not enough Arcade Coins.'}},409);
    user.coins=String(BigInt(user.coins)-BigInt(i.coinPrice));user.inventory.push(i.id);
   }
   user.equipped[i.slot]=i;return respond({user});
  }
  return respond({error:{message:'Unknown mock route'}},404);
 });
 // Keep VIP discovery local too; never contact a live subscription endpoint.
 await page.route('**/arcade-pass/**',r=>{
  const req=r.request(),path=new URL(req.url()).pathname.split('/arcade-pass')[1];
  const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization,content-type,idempotency-key','Access-Control-Allow-Methods':'GET,POST,OPTIONS'};
  if(req.method()==='OPTIONS')return r.fulfill({status:204,headers});
  if(req.method()!=='GET'){writes.push({path,method:req.method()});return r.fulfill({status:409,headers,json:{error:{message:'Purchases disabled in preview fixture'}}});}
  passReads.push(path);
  return r.fulfill({headers,json:path==='/config'?{webAvailable:false,appleAvailable:false,productId:'com.earnly.arcade.vip.monthly'}:{active:false}});
 });
 await page.goto('/avatars.html');
 await expect(page.locator('#coin-balance')).toHaveText(signedIn?Number(coins).toLocaleString('en-US'):'—');
 return {user,writes,passReads};
}
test('Lookbook is upfront and prices only the pieces still to unlock',async({page})=>{
 await setup(page);await expect(page.locator('.look-card')).toHaveCount(3);
 await expect(page.locator('.look-card').nth(1).locator('.look-price')).toContainText('3,200');
 expect(await page.locator('#collection').evaluate(e=>!!(e.compareDocumentPosition(document.querySelector('#signature-looks'))&Node.DOCUMENT_POSITION_FOLLOWING))).toBeTruthy();
 await expect(page.locator('#get-coins-link')).toHaveAttribute('href','#coin-shop');
});
test('Complete look preview matches its card and never buys or equips anything',async({page})=>{
 const f=await setup(page);const layers=await page.locator('.look-card').nth(1).locator('.character img').evaluateAll(imgs=>imgs.map(i=>i.src));
 await page.getByRole('button',{name:'Featured & rooms',exact:true}).click();await page.getByRole('button',{name:'Preview Aurora Vanguard',exact:true}).click();
 expect(await page.locator('#character-stage img').evaluateAll(imgs=>imgs.map(i=>i.src))).toEqual(layers);
 await expect(page.locator('#tryon-total')).toHaveText('3,200 coins to unlock');
 expect(f.writes).toHaveLength(0);expect(f.user.equipped.avatar.id).toBe('cyber-starter');
});
test('Compare saved look toggles back to try-on without changing the wallet',async({page})=>{
 const f=await setup(page);await page.getByRole('button',{name:'Featured & rooms',exact:true}).click();await page.getByRole('button',{name:'Preview Aurora Vanguard',exact:true}).click();
 await page.locator('#compare-look').click();await expect(page.locator('#character-stage img[alt="Pilot Suit"]')).toBeVisible();
 await page.locator('#compare-look').click();await expect(page.locator('#character-stage img[alt="Aurora Armor"]')).toBeVisible();
 await expect(page.locator('#coin-balance')).toHaveText('1,250');expect(f.writes).toHaveLength(0);
});
test('Buying one preview item updates remaining look cost and preserves other previews',async({page})=>{
 const f=await setup(page);await page.getByRole('button',{name:'Featured & rooms',exact:true}).click();await page.getByRole('button',{name:'Preview Aurora Vanguard',exact:true}).click();
 await page.locator('#tryon-all').click();await page.getByRole('button',{name:'Unlock preview Neon Phantom',exact:true}).click();await page.locator('#confirm-purchase').click();
 await expect(page.locator('#coin-balance')).toHaveText('1,000');await expect(page.locator('#tryon-total')).toHaveText('2,950 coins to unlock');
 await expect(page.locator('.look-card').nth(1).locator('.look-price')).toContainText('2,950');
 await expect(page.locator('#character-stage img[alt="Aurora Armor"]')).toBeVisible();
 expect(f.writes).toHaveLength(1);expect(f.writes[0].itemId).toBe('neon-phantom');
 await page.getByRole('button',{name:'Featured & rooms',exact:true}).click();await expect(page.getByRole('button',{name:'Preview Aurora Vanguard',exact:true})).toBeEnabled();
});
test('Search spans categories, sorting is deterministic and empty filters can reset',async({page})=>{
 await setup(page);await page.getByLabel('Find your next piece').fill('jacket');await expect(page.locator('.item-card')).toHaveCount(2);
 await expect(page.locator('#shop-result-count')).toContainText('across all categories');await page.locator('.shop-refine').evaluate(el => { el.open = true; });await page.locator('#shop-sort').selectOption('price');
 await expect(page.locator('.item-card h3')).toHaveText(['Neon Jacket','Solar Jacket']);
 await page.getByLabel('Find your next piece').fill('not-an-item');await page.getByRole('button',{name:'Clear search & filters',exact:true}).click();
 await expect(page.locator('.item-card')).toHaveCount(3);await expect(page.locator('#shop-search')).toBeFocused();
});
test('Within my balance uses server funds and retains owned items',async({page})=>{
 const f=await setup(page,{coins:'100'});await page.locator('.shop-refine summary').click();await page.getByLabel('Within my balance').check();await expect(page.locator('.item-card h3')).toHaveText(['Cyber Starter']);
 f.user.inventory.push('astra-prime');await page.locator('.shop-leaderboard > summary').click();await page.locator('#refresh-button').click();await expect(page.locator('.item-card h3')).toHaveText(['Cyber Starter','Astra Prime']);
 expect(f.writes).toHaveLength(0);
});
test('Insufficient funds offers next steps, never charges, and preserves the preview',async({page})=>{
 const f=await setup(page,{coins:'100'});await page.getByRole('button',{name:'Try on Neon Phantom',exact:true}).click();
 await page.locator('#tryon-action').click();await expect(page.locator('#confirm-purchase')).toBeDisabled();
 await expect(page.locator('#purchase-remaining')).toContainText('150 more coins');await page.getByRole('link',{name:'See coin options',exact:true}).click();
 await expect(page.locator('#purchase-modal')).not.toBeVisible();await expect(page.locator('#character-stage img[alt="Neon Phantom"]')).toHaveCount(1);
 await expect(page).toHaveURL(/#coin-shop$/);expect(f.writes).toHaveLength(0);
});
test('Native shortfall links to the unified shop and free earning',async({page})=>{
 await setup(page,{coins:'100',native:true});await page.getByRole('button',{name:'Buy Neon Phantom',exact:true}).click();
 await expect(page.getByRole('link',{name:'See coin options',exact:true})).toBeVisible();
 await expect(page.getByRole('link',{name:'Play & earn free coins →',exact:true})).toBeVisible();await page.getByRole('link',{name:'See coin options',exact:true}).click();await expect(page.locator('#coin-shop')).toBeVisible();
});
test('Guests can compare looks but must sign in before any purchase',async({page})=>{
 const f=await setup(page,{signedIn:false});await page.getByRole('button',{name:'Featured & rooms',exact:true}).click();await page.getByRole('button',{name:'Preview Aurora Vanguard',exact:true}).click();
 await expect(page.locator('#auth-modal')).not.toBeVisible();await expect(page.locator('#affordable-only')).toBeDisabled();
 await page.locator('#tryon-all').click();await page.getByRole('button',{name:'Unlock preview Neon Phantom',exact:true}).click();await expect(page.locator('#auth-modal')).toBeVisible();expect(f.writes).toHaveLength(0);
});
test('Signing out clears preview totals and comparison state',async({page})=>{
 await setup(page);await page.getByRole('button',{name:'Featured & rooms',exact:true}).click();await page.getByRole('button',{name:'Preview Aurora Vanguard',exact:true}).click();await page.locator('#compare-look').click();await page.locator('#auth-button').click();
 await expect(page.locator('#nav-name')).toHaveText('Guest');await expect(page.locator('#tryon-summary')).toBeHidden();await expect(page.locator('#compare-look')).toBeHidden();
});
test('Lookbook stays contained at seven phone, tablet and desktop widths with motion reduced',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await setup(page);
 for(const width of [320,390,440,680,768,1024,1280]){
  await page.setViewportSize({width,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`page overflow at ${width}px`).toBeTruthy();
  const targets=await page.locator('.shop-category-group,.shop-tabs button:visible,.look-card button:visible').evaluateAll(bs=>bs.map(b=>b.getBoundingClientRect().height));for(const height of targets)expect(height).toBeGreaterThanOrEqual(44);
 }
 await page.getByRole('button',{name:'Coin packs',exact:true}).click();
 await expect(page.locator('#coin-packs button')).toHaveCount(3);for(const button of await page.locator('#coin-packs button').all())await expect(button).toBeDisabled();
});
test('Shop styling preserves hidden extra-play controls for guests and after sign-out',async({page})=>{
 const f=await setup(page);
 await page.getByRole('button',{name:'Coin packs',exact:true}).click();await expect(page.locator('#extra-plays')).toBeVisible();
 await page.locator('#auth-button').click();
 await expect(page.locator('#nav-name')).toHaveText('Guest');
 await expect(page.locator('#extra-plays')).toBeHidden();
 await expect(page.locator('#buy-plays')).toBeHidden();
 expect(f.writes).toHaveLength(0);
});
test('Narrow category rail reaches the last category and returns without spending coins',async({page})=>{
 await page.setViewportSize({width:320,height:844});
 const f=await setup(page);
 await selectShopSlot(page,'weapon');
 await expect(page.locator('.item-card h3')).toHaveText(['Training Blaster','Orb Scepter','Solar Cannon']);
 await selectShopSlot(page,'avatar');
 await expect(page.locator('.item-card h3')).toHaveText(['Cyber Starter','Neon Phantom','Astra Prime']);
 await expect(page.locator('#coin-balance')).toHaveText('1,250');
 expect(f.writes).toHaveLength(0);
});
test('Phone coin rail reveals its last pack without decorative layers blocking buttons',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.emulateMedia({reducedMotion:'reduce'});const f=await setup(page);
 await page.getByRole('button',{name:'Coin packs',exact:true}).click();
 await expect(page.locator('#coin-packs button')).toHaveCount(3);
 expect(await page.locator('#coin-packs').evaluate(e=>e.scrollWidth<=e.clientWidth+1)).toBeTruthy();
 const last=page.locator('#coin-packs button').last();
 await last.evaluate(e=>e.scrollIntoView({block:'center',inline:'center',behavior:'instant'}));
 await expect.poll(()=>last.evaluate(e=>{const r=e.getBoundingClientRect();return e.contains(document.elementFromPoint(r.x+r.width/2,r.y+r.height/2));})).toBeTruthy();
 await expect(last).toBeDisabled();expect(f.writes).toHaveLength(0);
 await expect(page.locator('.header')).toHaveCSS('position','relative');
});
test('Trying on a searched item keeps your place without changing the wallet',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});
 const f=await setup(page);
 await page.locator('#shop-search').fill('Neon');
 await page.locator('.shop-refine').evaluate(el => { el.open = true; });await page.locator('#shop-sort').selectOption('price');
 const preview=page.getByRole('button',{name:'Try on Neon Jacket',exact:true});
 await preview.click();
 await expect(page.locator('#character-stage img[alt="Neon Jacket"]')).toHaveCount(1);
 await expect(preview).toBeFocused();
 await expect(page.locator('#character-stage')).toBeInViewport();
 await expect(preview).toBeInViewport();
 await expect(page.locator('#shop-search')).toHaveValue('Neon');
 await expect(page.locator('#shop-sort')).toHaveValue('price');
 await expect(page.locator('#character-stage img[alt="Neon Jacket"]')).toHaveCount(1);
 await expect(page.locator('#coin-balance')).toHaveText('1,250');
 expect(f.writes).toHaveLength(0);
});
test('Lookbook try-on lands on the pinned Spuddy with a keyboard destination',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await setup(page);
 await page.getByRole('button',{name:'Featured & rooms',exact:true}).click();await page.getByRole('button',{name:'Preview Aurora Vanguard',exact:true}).click();
 await expect(page.locator('#character-name')).toBeFocused();
 await expect(page.locator('#character-stage')).toBeInViewport();
});

test('Coin comparisons follow current prices and the collection stays one tap away',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 const f=await setup(page);
 await expect(page.locator('.pack-rate')).toHaveText(['$0.40 per 100 coins','$0.33 per 100 coins','$0.25 per 100 coins']);
 await expect(page.locator('.coin-pack.best-value h3')).toHaveText('Arcade vault');
 await page.getByRole('button',{name:'Coin packs',exact:true}).click();await page.locator('#coin-shop').scrollIntoViewIfNeeded();
 await page.screenshot({path:test.info().outputPath('shop-wallet.png')});
 await page.getByRole('link',{name:'Explore what you can unlock'}).click();
 await expect(page.locator('.shop-category-groups')).toBeInViewport();
 await page.screenshot({path:test.info().outputPath('shop-collection.png')});
 expect(f.writes).toHaveLength(0);
 await page.route('**/coin-shop/**',r=>r.fulfill({contentType:'application/json',body:JSON.stringify({available:false,packs:[{id:'starter',coins:500,priceCents:99},{id:'vault',coins:4000,priceCents:999}]})}));
 await page.reload();
 await expect(page.locator('.coin-pack.best-value h3')).toHaveText('Starter stash');
 await expect(page.locator('.pack-rate').first()).toHaveText('$0.20 per 100 coins');
});

test('Premium departments preserve the wallet, show all packs and never invent fallback value claims',async({page})=>{
 const f=await setup(page);await page.getByRole('button',{name:'Coin packs',exact:true}).click();
 for(const width of [320,390,440,768]){
  await page.setViewportSize({width,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  const cards=await page.locator('.coin-pack').evaluateAll(nodes=>nodes.map(n=>{const r=n.getBoundingClientRect();return {left:r.left,right:r.right};}));
  for(const card of cards){expect(card.left).toBeGreaterThanOrEqual(0);expect(card.right).toBeLessThanOrEqual(width);}
 }
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:test.info().outputPath('premium-coins-iphone.png')});
 await expect(page.locator('.store-balance')).toContainText('1,250');
 await page.getByRole('button',{name:'Featured & rooms',exact:true}).click();await expect(page.locator('#room-collections')).toBeVisible();
 await page.getByRole('button',{name:'Style studio',exact:true}).click();await expect(page.locator('#shop-grid')).toBeVisible();expect(f.writes).toHaveLength(0);
 await page.route('**/coin-shop/config',r=>r.fulfill({status:503,contentType:'application/json',body:JSON.stringify({error:{message:'Unavailable'}})}));
 await page.reload();await page.getByRole('button',{name:'Coin packs',exact:true}).click();
 await expect(page.locator('#coin-status')).toContainText('coming soon');await expect(page.locator('.pack-value')).toHaveCount(0);
 for(const button of await page.locator('#coin-packs button').all())await expect(button).toBeDisabled();
});

test('Furnished room ideas and VIP previews stay compact and never initiate purchases',async({page})=>{
 const errors=[];page.on('pageerror',e=>errors.push(e.message));const f=await setup(page);
 await page.getByRole('button',{name:'Featured & rooms',exact:true}).click();
 for(const width of [320,390,440]){
  await page.setViewportSize({width,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  const previews=page.locator('[data-room-preview]');await expect(previews).toHaveCount(2);
  expect(await previews.evaluateAll(nodes=>nodes.every(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some((v,i)=>i%4===3&&v>0)))).toBe(true);
  expect((await page.locator('.room-editions').boundingBox()).height).toBeLessThan(360);
 }
 await page.locator('#room-collections').scrollIntoViewIfNeeded();await page.screenshot({path:test.info().outputPath('real-furniture-iphone.png')});
 await page.getByRole('button',{name:'VIP Pass',exact:true}).click();
 await expect(page.locator('#vip-pass > summary')).toBeHidden();
 await expect(page.locator('.vip-avatar-preview img')).toHaveCount(5);
 for(const image of await page.locator('.vip-avatar-preview img').all())expect(await image.evaluate(i=>i.complete&&i.naturalWidth>0)).toBe(true);
 await expect(page.locator('#pass-restore')).toBeVisible();await expect(page.locator('#pass-disclosure')).toContainText(/auto-renew/i);
 await page.screenshot({path:test.info().outputPath('vip-preview-iphone.png')});
 await expect.poll(()=>f.passReads).toContain('/me');
 await expect(page.locator('#pass-buy')).toBeDisabled();
 expect(f.writes).toHaveLength(0);expect(errors).toEqual([]);
});

test('Shop departments survive reload and browser history, with World furniture one tap away',async({page})=>{
 const f=await setup(page);await page.setViewportSize({width:390,height:844});
 await page.getByRole('button',{name:'Coin packs',exact:true}).click();await expect(page).toHaveURL(/#coin-shop$/);
 await page.reload();await expect(page.getByRole('button',{name:'Coin packs',exact:true})).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('#coin-shop')).toBeVisible();
 const furniture=page.getByRole('link',{name:'Furnish your World Preview furniture before you buy →',exact:true});
 await expect(furniture).toHaveAttribute('href','world.html?catalog=All');
 expect(await furniture.locator('canvas').evaluate(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v!==0))).toBe(true);
 for(const width of [320,390]){await page.setViewportSize({width,height:844});await expect(furniture).toBeVisible();expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);}
 await page.locator('.coin-use-links').scrollIntoViewIfNeeded();await page.screenshot({path:test.info().outputPath('coin-shop-world-links.png')});
 await page.getByRole('button',{name:'VIP Pass',exact:true}).click();await expect(page).toHaveURL(/#vip-pass$/);
 await page.goBack();await expect(page.getByRole('button',{name:'Coin packs',exact:true})).toHaveAttribute('aria-pressed','true');await expect(page.locator('#coin-shop')).toBeVisible();
 await page.goForward();await expect(page.getByRole('button',{name:'VIP Pass',exact:true})).toHaveAttribute('aria-pressed','true');
 expect(f.writes).toHaveLength(0);
});

test('Close-up isolates pieces, resets by category and never changes ownership',async({page})=>{
 if(test.info().project.name==='desktop-chromium')await page.setViewportSize({width:390,height:844});
 const f=await setup(page);const saved=JSON.stringify(f.user.equipped);await openShopFilter(page);
 for(const slot of ['outfit','shoes','backpack','face','head']){
  await selectShopSlot(page,slot);
  await expect(page.getByRole('button',{name:'On avatar',exact:true})).toHaveAttribute('aria-pressed','true');
  await page.getByRole('button',{name:'Close-up',exact:true}).click();
  await expect(page.getByRole('button',{name:'Close-up',exact:true})).toHaveAttribute('aria-pressed','true');
  const cards=page.locator('.item-art[data-detail="true"]');await expect(cards).not.toHaveCount(0);
  for(const card of await cards.all()){
   const images=card.locator('img');expect(await images.count()).toBeLessThanOrEqual(1);
   for(const img of await images.all())await expect.poll(()=>img.evaluate(i=>i.complete&&i.naturalWidth>0)).toBe(true);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  await page.locator('#shop-grid').screenshot({path:test.info().outputPath('atelier-'+slot+'.png')});
 }
 await selectShopSlot(page,'jewelry');
 await expect(page.getByRole('button',{name:'Close-up',exact:true})).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('.item-art[data-detail="true"]')).not.toHaveCount(0);
 await selectShopSlot(page,'outfit');
 await expect(page.getByRole('button',{name:'On avatar',exact:true})).toHaveAttribute('aria-pressed','true');
 await page.getByRole('button',{name:'Try on Aurora Armor',exact:true}).click();
 await expect(page.locator('#character-stage img[alt="Aurora Armor"]')).toBeVisible();expect(await page.locator('#character-stage img').count()).toBeGreaterThan(1);
 expect(await page.locator('.item-art').first().locator('img').count()).toBeGreaterThan(1);
 await page.locator('#shop-grid').screenshot({path:test.info().outputPath('atelier-outfits-on-avatar.png')});
 await selectShopSlot(page,'avatar');await page.locator('#shop-grid').screenshot({path:test.info().outputPath('atelier-skins.png')});
 for(const button of await page.locator('.item-card button:visible').all())expect(await button.evaluate(b=>{const box=b.getBoundingClientRect(),card=b.closest('.item-card').getBoundingClientRect();return box.left>=card.left&&box.right<=card.right&&b.scrollWidth<=b.clientWidth;})).toBe(true);
 expect(JSON.stringify(f.user.equipped)).toBe(saved);expect(f.writes).toHaveLength(0);await expect(page.locator('#coin-balance')).toHaveText('1,250');
});

test('Compact shop cards keep readable controls and one price at phone widths',async({page})=>{
 await setup(page);
 for(const width of [320,390]){
  await page.setViewportSize({width,height:844});
  await selectShopSlot(page,'outfit');
  await expect(page.locator('#shop-grid .item-ownership')).toHaveCount(0);
  const card=page.locator('.item-card').filter({has:page.getByRole('heading',{name:'Neon Jacket',exact:true})});
  await expect(card).toContainText('300 · Buy');
  expect((await card.boundingBox()).height).toBeLessThan(width===320?340:310);
  for(const button of await card.locator('button:visible').all()){
   const b=await button.boundingBox();expect(b.height).toBeGreaterThanOrEqual(44);
   expect(await button.evaluate(e=>e.scrollWidth<=e.clientWidth)).toBe(true);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 }
 await page.locator('#shop-grid').screenshot({path:test.info().outputPath('compact-outfits.png')});
});

 test('shop artwork opens a free try-on and filters stay optional', async ({page}) => {
 const {writes}=await setup(page);
 await expect(page.locator('.shop-refine')).not.toHaveAttribute('open','');
 await page.getByRole('button',{name:'Try on Neon Phantom',exact:true}).click();
 await expect(page.locator('#shop-grid .is-trying-on .tryon-state')).toHaveText('Trying on');
 await expect(page.locator('#character-name')).toHaveText('Neon Phantom');
 await expect(page.locator('#tryon-action')).toContainText('250');
 expect(writes).toHaveLength(0);
 await expect(page.getByRole('button',{name:'Try on Neon Phantom',exact:true})).toBeFocused();
 await page.locator('.shop-refine summary').click();
 await page.locator('#owned-only').check();
 await expect(page.getByRole('button',{name:'Try on Neon Phantom',exact:true})).toHaveCount(0);
 });

test('Every item type is two taps away and nothing scrolls sideways',async({page})=>{
 const f=await setup(page);const groups=page.locator('[data-shop-group]');
 await expect(groups).toHaveCount(8);
 const slots=await page.locator('.shop-tabs [data-slot]').evaluateAll(tabs=>tabs.map(t=>t.dataset.slot));
 expect(new Set(slots).size).toBe(26);
 for(const width of [320,390,440]){
  await page.setViewportSize({width,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  for(const group of await groups.all())expect((await group.boundingBox()).height).toBeGreaterThanOrEqual(44);
 }
 for(const slot of slots){
  await selectShopSlot(page,slot);
  await expect(page.locator('#studio-category')).toHaveValue(slot);
  await expect(page.locator('[data-shop-group][aria-pressed="true"]')).toHaveCount(1);
  await expect(page.locator('.shop-tabs [aria-pressed="true"]:visible')).toHaveCount(1);
 }
 await selectShopSlot(page,'building');await expect(page.locator('.gear-view')).toBeHidden();
 await page.locator('[data-shop-group="Themes"]').click();
 await expect(page.locator('.shop-collections')).toBeVisible();await expect(page.locator('.shop-tabs')).toBeHidden();
 await selectShopSlot(page,'eyes');await expect(page.locator('.shop-collections')).toBeHidden();
 expect(f.writes).toHaveLength(0);
});
test('Spuddy stays pinned while browsing and snow gear goes on the player\'s own Spuddy',async({page})=>{
 await page.setViewportSize({width:390,height:844});const f=await setup(page);
 await selectShopSlot(page,'outfit');
 await page.locator('.item-card').last().scrollIntoViewIfNeeded();
 const stage=await page.locator('#character-stage').boundingBox();expect(stage.y).toBeGreaterThanOrEqual(0);expect(stage.y).toBeLessThan(60);
 const before=await page.evaluate(()=>scrollY);
 await page.locator('.item-art-trigger').last().evaluate(b=>b.click());
 expect(Math.abs(await page.evaluate(()=>scrollY)-before)).toBeLessThan(3);
 await expect(page.locator('#tryon-action')).toBeInViewport();
 await selectShopSlot(page,'snowjacket');
 const layers=await page.locator('#character-stage img').evaluateAll(imgs=>imgs.map(i=>i.dataset.slot));
 expect(layers).toContain('avatar');expect(layers.at(-1)).toBe('snowjacket');
 for(const slot of ['outfit','weapon','backpack','jewelry','hair'])expect(layers).not.toContain(slot);
 await selectShopSlot(page,'outfit');
 expect(await page.locator('#character-stage img').evaluateAll(imgs=>imgs.map(i=>i.dataset.slot))).toContain('outfit');
 expect(f.writes).toHaveLength(0);
});
