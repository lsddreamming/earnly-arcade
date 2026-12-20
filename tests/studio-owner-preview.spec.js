const {test,expect}=require('@playwright/test');
const fs=require('node:fs');
const origin='https://earnlyarcade.com',url=origin+'/studio-owner-preview/';
const key='sb-zdwziebtbpuolusztede-auth-token';
const user={id:'fixture-owner',is_anonymous:false,email_confirmed_at:'2026-01-01T00:00:00Z',app_metadata:{studio_admin:true}};
async function setup(page,{signedIn=true,serverUser=user,reviewResponse={config:{enabled:false,public_enabled:false,community_enabled:false,quote_expires:null},models:[],totals:{},jobs:[]},reviewStatus=200}={}){
  const calls=[];
  await page.addInitScript(({key,signedIn})=>{if(signedIn)localStorage.setItem(key,JSON.stringify({access_token:'fixture-token',user:{app_metadata:{studio_admin:true}}}));},{key,signedIn});
  await page.route('**/*',async route=>{
    const req=route.request(),target=new URL(req.url());
    if(target.origin===origin){
      const mapping={'/studio-owner-preview/':['index.html','text/html'],'/studio-owner-preview/preview.css':['preview.css','text/css'],'/studio-owner-preview/preview.js':['preview.js','text/javascript'],'/studio-owner-preview/auth.mjs':['auth.mjs','text/javascript']};
      const asset=mapping[target.pathname];
      if(asset)return route.fulfill({status:200,contentType:asset[1],body:fs.readFileSync('studio-owner-preview/'+asset[0])});
      if(target.pathname==='/game-preview-big-fish-energy.webp')return route.fulfill({status:200,contentType:'image/webp',body:fs.readFileSync('game-preview-big-fish-energy.webp')});
    }
    if(target.origin==='https://zdwziebtbpuolusztede.supabase.co'&&target.pathname==='/auth/v1/user'){
      if(req.method()==='OPTIONS')return route.fulfill({status:200,headers:{'access-control-allow-origin':origin,'access-control-allow-methods':'GET','access-control-allow-headers':'apikey,authorization'}});
      calls.push({method:req.method(),auth:req.headers().authorization});
      return route.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':origin},body:JSON.stringify(serverUser)});
    }
    if(target.origin==='https://zdwziebtbpuolusztede.supabase.co'&&target.pathname==='/functions/v1/earnly-studio'){
      if(req.method()==='OPTIONS')return route.fulfill({status:200,headers:{'access-control-allow-origin':origin,'access-control-allow-methods':'POST','access-control-allow-headers':'apikey,authorization,content-type'}});
      calls.push({method:req.method(),auth:req.headers().authorization,body:req.postDataJSON()});
      return route.fulfill({status:reviewStatus,contentType:'application/json',headers:{'access-control-allow-origin':origin},body:JSON.stringify(reviewResponse)});
    }
    calls.push({unexpected:target.pathname,method:req.method()});return route.abort();
  });
  await page.goto(url);
  return calls;
}
test('owner preview denies a forged cached admin and signed out visitors',async({page})=>{
  const calls=await setup(page,{serverUser:{...user,app_metadata:{}}});
  await expect(page.getByRole('status')).toContainText('restricted');
  await expect(page.locator('#studio')).toBeHidden();
  expect(calls).toEqual([{method:'GET',auth:'Bearer fixture-token'}]);
});
test('signed out owner preview requires sign-in without a request',async({page})=>{
  const calls=await setup(page,{signedIn:false});
  await expect(page.getByRole('status')).toContainText('Sign in');
  await expect(page.locator('#studio')).toBeHidden();
  expect(calls).toEqual([]);
});
test('verified owner composes a video draft without any paid action',async({page})=>{
  const calls=await setup(page);
  await expect(page.getByRole('heading',{name:'Create a scene'})).toBeVisible();
  await page.getByText('Video',{exact:true}).click();
  await page.getByLabel('Your prompt').fill('A fictional paper sailboat');
  await page.getByLabel('Aspect ratio').selectOption('16:9');
  await page.getByRole('button',{name:'Preview my draft'}).click();
  await expect(page.getByText('Video · 16:9 · Original')).toBeVisible();
  await expect(page.getByText('A fictional paper sailboat',{exact:true})).toBeVisible();
  await expect(page.getByRole('button',{name:'Generate — disabled'})).toBeDisabled();
  await expect(page.getByRole('button',{name:'Earn credits — disabled'})).toBeDisabled();
  expect(calls).toEqual([{method:'GET',auth:'Bearer fixture-token'}]);
  await page.evaluate(k=>{localStorage.removeItem(k);window.dispatchEvent(new StorageEvent('storage',{key:k}));},key);
  await expect(page.locator('#studio')).toBeHidden();
  await expect(page.getByRole('status')).toContainText('Sign in');
  await expect(page.locator('#prompt')).toHaveValue('');
});

test('owner explicitly requests only the fixed read-only moderator check', async({page})=>{
  const calls=await setup(page);
  await expect(page.getByRole('button',{name:'Check moderator access'})).toBeVisible();
  expect(calls).toEqual([{method:'GET',auth:'Bearer fixture-token'}]);
  await page.getByRole('button',{name:'Check moderator access'}).click();
  await expect(page.locator('#review-status')).toContainText('Verified: Studio server accepted moderator access');
  expect(calls).toEqual([{method:'GET',auth:'Bearer fixture-token'},{method:'GET',auth:'Bearer fixture-token'},{method:'POST',auth:'Bearer fixture-token',body:{action:'admin'}}]);
  await expect(page.getByRole('button',{name:'Generate — disabled'})).toBeDisabled();
  await expect(page.getByRole('button',{name:'Earn credits — disabled'})).toBeDisabled();
  await page.evaluate(k=>{localStorage.removeItem(k);window.dispatchEvent(new StorageEvent('storage',{key:k}));},key);
  await expect(page.locator('#studio')).toBeHidden();
  await expect(page.locator('#review-status')).toHaveText('Not checked.');
});
test('review check does not expose private queue contents',async({page})=>{
  const calls=await setup(page,{reviewResponse:{config:{enabled:false,public_enabled:false,community_enabled:false,quote_expires:null},models:[],totals:{},jobs:[{prompt:'PRIVATE FIXTURE',url:'https://example.invalid/private'}]}});
  await page.getByRole('button',{name:'Check moderator access'}).click();
  await expect(page.locator('#review-status')).toContainText('queue is not empty');
  await expect(page.getByText('PRIVATE FIXTURE')).toHaveCount(0);
  expect(calls).toEqual([{method:'GET',auth:'Bearer fixture-token'},{method:'GET',auth:'Bearer fixture-token'},{method:'POST',auth:'Bearer fixture-token',body:{action:'admin'}}]);
});
test('server rejects moderator access and preview relocks',async({page})=>{
  const calls=await setup(page,{reviewStatus:403,reviewResponse:{error:'Unavailable action'}});
  await page.getByRole('button',{name:'Check moderator access'}).click();
  await expect(page.locator('#studio')).toBeHidden();
  await expect(page.locator('#gate-status')).toContainText('restricted');
  expect(calls).toEqual([{method:'GET',auth:'Bearer fixture-token'},{method:'GET',auth:'Bearer fixture-token'},{method:'POST',auth:'Bearer fixture-token',body:{action:'admin'}}]);
});
