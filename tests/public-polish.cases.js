const {test, expect} = require('@playwright/test');
const fs=require('node:fs');
const pitch='35+ free browser arcade games, Spud skins, and social rooms. Play as a guest, no download needed.';
const read=file=>fs.readFileSync(file,'utf8');

test('homepage previews, support trust copy, account metadata and canonical game route',()=>{
 const home=read('index.html'), support=read('support.html'), about=read('about.html'), account=read('account.html');
 expect(home).toContain(pitch);
 for(const key of ['type','site_name','url','title','description','image','image:width','image:height'])expect(home).toContain('property="og:'+key+'"');
 for(const key of ['card','title','description','image'])expect(home).toContain('name="twitter:'+key+'"');
 expect(home).toContain('https://earnlyarcade.com/assets/og-preview.png');
 expect(home).toContain('href="neonbreach.html"');
 expect(home).not.toContain('href="neon-breach.html"');
 expect(support).toContain('mailto:support@earnlyarcade.com');
 expect(support).not.toMatch(/Jusfreed92@yahoo\.com/i);
 expect(support).toContain('Age rating: 18+');
 for(const html of [support,about]){
  expect(html).toContain('Most games include three free plays with a daily refill. Bubble Pop has unlimited plays (no daily limit).');
  expect(html).toContain('furniture and avatar items');
  expect(html).toContain('eligible Continue');
  expect(html).toContain('no cash value or real-world redemption');
 }
 expect(account).toContain('name="description"');
 expect(account).toContain('rel="canonical" href="https://earnlyarcade.com/account.html"');
 expect(read('neon-breach.html')).toContain('http-equiv="refresh" content="0;url=neonbreach.html"');
 expect(read('sitemap.xml')).not.toContain('/neon-breach.html');
 expect(read('sitemap.xml')).toContain('/neonbreach.html');
 for(const file of ['index.html','account.html','support.html','about.html','games.html','games-pathways.css','home-compact.css','home-header.js','home-phase-6.css','arcade-chat.css','arcade-chat.js','arcade.js','neonbreach.html','neonbreach.css','neon-breach.html','sitemap.xml']){
  expect(read('www/'+file),file).toBe(read(file));
 }
});

test('Shop SVG and adventure badge are aligned and remain usable',async({page})=>{
 await page.route('https://**/*',route=>route.abort());
 await page.addInitScript(()=>localStorage.setItem('arcadeOnboardingSeen','1'));
 await page.goto('/games.html');
 await expect(page.locator('.topbar').getByRole('link',{name:'Shop',exact:true}).locator('svg')).toBeVisible();
 await page.locator('[data-path="deep-session"]').click();
 const metal=page.locator('[data-game="metalMayhem"]');
 await expect(metal.locator('.game-session-label')).toContainText('Big adventure');
 const inset=card=>card.evaluate(el=>el.querySelector('.game-session-label').getBoundingClientRect().left-el.getBoundingClientRect().left);
 const peer=page.locator('[data-game="bubblePop"]');
 await expect(peer.locator('.game-session-label')).toBeVisible();
 expect(Math.abs(await inset(metal)-await inset(peer))).toBeLessThanOrEqual(2);
 await expect(metal.getByRole('link',{name:'Play Metal Mayhem'})).toHaveAttribute('href','metal-mayhem.html');
});
