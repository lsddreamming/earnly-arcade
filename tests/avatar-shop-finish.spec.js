const {selectShopSlot}=require('./shop-category-helper');
const {test,expect}=require('@playwright/test');
const fs=require('node:fs'),path=require('node:path');
test('avatar store polish is mirrored and preserves purchase bindings',()=>{
 const root=fs.readFileSync(path.join(__dirname,'../avatars.html'),'utf8');
 const mirror=fs.readFileSync(path.join(__dirname,'../www/avatars.html'),'utf8');
 const css=fs.readFileSync(path.join(__dirname,'../avatar-shop-finish.css'),'utf8');
 expect(mirror).toBe(root);
 expect(fs.readFileSync(path.join(__dirname,'../www/avatar-shop-finish.css'),'utf8')).toBe(css);
 expect(root).toContain('avatar-shop-finish.css?v=9');
 expect(root).toContain('avatar-shop-simple.css?v=2');
 expect(fs.readFileSync(path.join(__dirname,'../www/avatar-shop-simple.css'),'utf8')).toBe(fs.readFileSync(path.join(__dirname,'../avatar-shop-simple.css'),'utf8'));
 for(const selector of ['coin-balance','shop-grid','studio-category','free-only','owned-only','shop-sort','affordable-only','character-stage'])expect(root).toContain('id="'+selector+'"');
 expect(css).toContain('.shop-tabs[hidden]{display:none!important}');
 for(const name of ['silver-chain','gold-chain','spud-pendant']){
  const art=fs.readFileSync(path.join(__dirname,'../cosmetic-'+name+'.svg'),'utf8');
  const packed=fs.readFileSync(path.join(__dirname,'../www/cosmetic-'+name+'.svg'),'utf8');
  expect(packed).toBe(art);
  // Keep enlarged jewelry vector-sharp without rasterizing the whole chain.
  expect(art).not.toMatch(/<filter\b|\bfilter\s*=/);
  expect(art).toContain('viewBox="0 0 300 400"');
  expect(art).toContain('id="chain-metal"');
  expect((art.match(/<ellipse\b/g)||[]).length).toBeGreaterThanOrEqual(44);
  expect(art).toContain('id="edge-shine"');
 }
 expect(fs.readFileSync(path.join(__dirname,'../cosmetic-spud-pendant.svg'),'utf8')).toContain('id="gem-face"');
 for(const name of ['neon-jacket','aurora-armor','storm-coat','boardwalk-jacket']){
  const art=fs.readFileSync(path.join(__dirname,'../cosmetic-'+name+'.svg'),'utf8');
  const packed=fs.readFileSync(path.join(__dirname,'../www/cosmetic-'+name+'.svg'),'utf8');
  expect(packed).toBe(art);
  expect(art).toContain('id="outfit-polish"');
  expect(art).toContain('id="outfit-polish-sheen"');
 }
});
test('every file the shop loads survives the public release filter',async()=>{
 const {isPrivatePreviewAsset}=await import('../scripts/private-preview-assets.mjs');
 for(const dir of ['..','../www']){
  const read=name=>fs.readFileSync(path.join(__dirname,dir,name),'utf8');
  const clean=url=>url.replace(/^\.\//,'').replace(/[?#].*$/,'');
  const local=url=>url&&!/^(?:https?:|data:|#|mailto:)/.test(url)&&/\.(?:css|js|svg|webp|png)$/.test(clean(url));
  const assets=[...read('avatars.html').matchAll(/<(?:link|script|img)\b[^>]*?(?:href|src)="([^"]+)"/g)].map(m=>m[1]).filter(local).map(clean);
  for(const css of assets.filter(a=>a.endsWith('.css')))assets.push(...[...read(css).matchAll(/url\(["']?([^"')]+)["']?\)/g)].map(m=>m[1]).filter(local).map(clean));
  expect(assets).toContain('shop-layout.css');expect(assets).toContain('shop-departments.webp');
  for(const asset of assets){expect(isPrivatePreviewAsset(asset),asset).toBe(false);expect(fs.existsSync(path.join(__dirname,dir,asset)),dir+'/'+asset).toBe(true);}
 }
});
test('avatar shop remains two-column, navigable and free of horizontal overflow on iPhone',async({page})=>{
 // Isolate the layout check from live authentication and catalog responses.
 await page.route('**/cloud.js',r=>r.fulfill({contentType:'application/javascript',body:'window.EarnlyCloud={client:{auth:{getSession:async()=>({data:{session:null}}),onAuthStateChange:()=>({})}},session:async()=>null};'}));
 await page.route('**/avatars/api/**',r=>{
  const endpoint=new URL(r.request().url()).pathname.split('/api/')[1];
  if(endpoint==='config')return r.fulfill({json:{supabaseUrl:'https://zdwziebtbpuolusztede.supabase.co',publishableKey:'fixture',game:'snake'}});
  if(endpoint==='shop')return r.fulfill({json:{items:[{id:'cyber-starter',name:'Cyber Starter',slot:'avatar',coinPrice:0,rarity:'common',isStarter:true,imageUrl:'cosmetic-cyber-starter.svg'},{id:'starter-suit',name:'Pilot Suit',slot:'outfit',coinPrice:0,rarity:'common',isStarter:true,imageUrl:'cosmetic-starter-suit.svg'},{id:'trail-boots',name:'Trail Boots',slot:'shoes',coinPrice:0,rarity:'common',isStarter:true,imageUrl:'cosmetic-trail-boots.svg'},{id:'silver-chain',name:'Silver Chain',slot:'jewelry',coinPrice:200,rarity:'rare',imageUrl:'cosmetic-silver-chain.svg'}]}});
  if(endpoint==='leaderboard')return r.fulfill({json:{game:'snake',players:[]}});
  return r.fulfill({status:404,json:{error:{message:'Unexpected QA request'}}});
 });
 await page.goto('/avatars.html',{waitUntil:'domcontentloaded'});
 await page.getByRole('button',{name:'Style studio',exact:true}).click();
 for(const width of [320,375,390]){
  await page.setViewportSize({width,height:780});
  await expect(page.getByRole('group',{name:'Shop category',exact:true})).toBeVisible();
  await expect(page.locator('#character-stage')).toBeVisible();
  await expect(page.locator('#shop-grid')).toBeVisible();
  const result=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,view:innerWidth,columns:getComputedStyle(document.getElementById('shop-grid')).gridTemplateColumns.split(' ').length}));
  expect(result.scroll).toBeLessThanOrEqual(result.view);
  expect(result.columns).toBe(2);
  const stage=await page.locator('#character-stage').boundingBox();
  const categories=await page.locator('.shop-category-groups').boundingBox();
  expect(stage.y+stage.height).toBeLessThan(categories.y);
  await expect(page.locator('#collection .earn-coins-shop')).toBeVisible();
 }
 await page.screenshot({path:test.info().outputPath('studio-phone.png'),fullPage:true});
 await selectShopSlot(page,'jewelry');
 await expect(page.locator('[data-shop-group="Gear"]')).toHaveAttribute('aria-pressed','true');
 await expect(page.locator('#studio-category')).toHaveValue('jewelry');
 await expect(page.locator('#studio-category')).toBeHidden();
 await expect(page.locator('.studio-category-label')).toBeHidden();
 await expect(page.locator('[data-gear-view="detail"]')).toHaveAttribute('aria-pressed','true');
 const firstCard=page.locator('#shop-grid .item-card').first();
 await expect(firstCard).toBeVisible();
 await expect(firstCard.locator('.item-actions button')).toHaveCount(1);
 await expect(firstCard.locator('.item-art-trigger')).toBeVisible();
 const purchases=[];
 page.on('request',r=>{if(r.method()==='POST'&&/avatars\/api\/(purchase|equip)/.test(r.url()))purchases.push(r.url());});
 await firstCard.locator('.item-art-trigger').click();
 await expect(firstCard).toHaveClass(/is-trying-on/);
 await expect(firstCard.locator('.tryon-state')).toHaveText('Trying on');
 await expect(page.locator('#preview-note')).toContainText('Preview only');
 expect(purchases).toEqual([]);
 await expect(page.locator('#preview-note')).toHaveAttribute('role','status');
 await expect(firstCard.locator('.gear-piece')).toHaveCSS('filter','none');
 await page.locator('#compare-look').click();
 await expect(page.locator('#preview-note')).toContainText('Showing your saved look');
 await page.locator('#compare-look').click();
 await expect(page.locator('#preview-note')).toContainText('Preview only');
 await page.screenshot({path:test.info().outputPath('studio-tryon.png'),fullPage:true});
 await page.locator('#reset-preview').click();
 await expect(page.locator('#preview-note')).toHaveText('Your saved look');
 await expect(page.locator('#character-name')).toBeFocused();
 await expect(page.locator('#shop-grid .is-trying-on')).toHaveCount(0);
 expect(purchases).toEqual([]);
 await selectShopSlot(page,'building');
 await expect(page.locator('.gear-view')).toBeHidden();
 await expect(page.locator('.public-footer nav a:visible')).toHaveCount(3);
 await expect(page.locator('.public-footer nav a:visible')).toHaveText(['Help & Contact','Privacy','Terms']);
});
