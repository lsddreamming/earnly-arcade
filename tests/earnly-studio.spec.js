const {test,expect} = require('@playwright/test');

test('Studio preview saves device drafts, restores and remixes them without sending a generation',async ({page}) => {
  const requests = [];
  page.on('request',req => {
    if (req.method() === 'POST') requests.push(req.url());
  });
  await page.goto('/earnly-studio.html');
  await page.getByRole('button',{name:'Remix Mooncake mishap'}).click();
  await expect(page.getByLabel('Style')).toHaveValue('Comedy');
  await expect(page.getByRole('button',{name:'Generate',exact:true})).toBeDisabled();
  const prompt = page.getByRole('textbox',{name:'Your prompt'});
  await prompt.fill('Spuddy flips a moon pancake.');
  await page.getByRole('button',{name:'Save draft'}).click();
  await expect(page.getByRole('heading',{name:'Device drafts'})).toBeVisible();
  const accountOptions = page.getByRole('complementary', {name:'Optional Earnly account'});
  await expect(accountOptions.getByRole('link',{name:'Sign in',exact:true})).toHaveAttribute('href','account.html');
  await expect(accountOptions.getByRole('link',{name:'Create a free account'})).toHaveAttribute('href','account.html#create-account');
  await expect(accountOptions.getByRole('link',{name:'Forgot password?'})).toHaveAttribute('href','account.html#reset-password');
  await page.reload();
  const draft = page.locator('#drafts article');
  await expect(draft).toHaveCount(1);
  await draft.getByRole('button',{name:'Edit'}).click();
  await expect(prompt).toHaveValue('Spuddy flips a moon pancake.');
  await prompt.fill('Spuddy flips two moon pancakes.');
  await page.getByRole('button',{name:'Save changes'}).click();
  await expect(draft).toHaveCount(1);
  await expect(draft.locator('p')).toHaveText('Spuddy flips two moon pancakes.');
  await draft.getByRole('button',{name:'Remix'}).click();
  await prompt.fill('A tiny moon rolls into a diner.');
  await page.getByRole('button',{name:'Save draft'}).click();
  await expect(draft).toHaveCount(2);
  page.once('dialog',dialog => dialog.accept('Lunar diner'));
  await draft.first().getByRole('button',{name:'Rename'}).click();
  await expect(draft.first().getByRole('heading')).toHaveText('Lunar diner');
  page.once('dialog',dialog => dialog.accept());
  await draft.first().getByRole('button',{name:'Delete'}).click();
  await expect(draft).toHaveCount(1);
  expect(requests).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test('Studio Library offers the testing route and keeps same-account creations after a server error', async ({page}) => {
  const path = require('node:path');
  const {readFile} = require('node:fs/promises');
  await page.route('https://earnlyarcade.com/**', async route => {
    const name = path.basename(new URL(route.request().url()).pathname);
    if (!/^earnly-studio\.(html|js|css)$/.test(name)) return route.abort();
    const type = {html:'text/html', js:'application/javascript', css:'text/css'}[name.split('.').at(-1)];
    await route.fulfill({contentType:type, body:await readFile(path.join(__dirname,'..',name))});
  });
  await page.addInitScript(() => {
    window.libraryStatus = 500;
    window.supabase = {createClient: () => ({auth:{
      getUser: async () => ({data:{user:null}}),
      onAuthStateChange: callback => { callback('INITIAL_SESSION',null); }
    }})};
    window.EarnlyCloud = {
      user: async () => ({id:'fixture-owner'}),
      client: {functions:{invoke: async (_name,{body}) => {
        if (body.action !== 'library') throw Error('Unexpected fixture action');
        if (window.libraryStatus !== 200) return {error:{context:{status:window.libraryStatus}}};
        return {data:{credits:1,enabled:false,jobs:[
          {id:'private-fixture',kind:'image',ratio:'9:16',state:'ready',title:'Private fixture creation'}
        ]}};
      }}}
    };
  });
  await page.goto('https://earnlyarcade.com/earnly-studio.html#library');
  const recovery = page.getByRole('complementary',{name:'Library recovery'});
  const refresh = page.getByRole('button',{name:'Refresh',exact:true});
  const creation = page.getByRole('heading',{name:'Private fixture creation'});
  await expect(page.locator('#refreshStatus')).toHaveText('Couldn’t load your creations. Tap Refresh to try again.');
  const testingLibrary = recovery.getByRole('link',{name:'Open Testing Library'});
  await expect(testingLibrary).toHaveAttribute('href','earnly-studio.html?pilot=testing#library');
  await expect(recovery.getByRole('link',{name:'Sign in to Earnly Arcade'})).toBeHidden();
  await expect(page.getByRole('heading',{name:'Device drafts'})).toBeVisible();
  await page.evaluate(() => { window.libraryStatus = 200; });
  await refresh.click();
  await expect(creation).toBeVisible();
  await expect(recovery).toBeHidden();
  await page.evaluate(() => { window.libraryStatus = 500; });
  await refresh.click();
  await expect(recovery).toBeVisible();
  await expect(creation).toBeVisible();
  await page.evaluate(() => { window.libraryStatus = 401; });
  await refresh.click();
  await expect(creation).toBeHidden();
  await expect(recovery.getByRole('link',{name:'Sign in to Earnly Arcade'})).toHaveAttribute('href','account.html');
  await testingLibrary.click();
  await expect(page).toHaveURL(/\?pilot=testing#library$/);
  await expect(page.getByRole('button',{name:'Sign in to Studio'})).toBeVisible();
});

test('authenticated Studio fixture reuses the same reservation after an ambiguous response',async ({page})=>{
  // Serve only the local checkout under its integrated origin. No live RPCs.
  const path=require('node:path');
  const {readFile}=require('node:fs/promises');
  await page.route('https://earnlyarcade.com/**',async route=>{
    const name=path.basename(new URL(route.request().url()).pathname);
    if(!/^(earnly-studio\.(html|js|css)|game-preview-[\w-]+\.webp)$/.test(name))return route.abort();
    const type={html:'text/html',js:'application/javascript',css:'text/css',webp:'image/webp'}[name.split('.').at(-1)];
    return route.fulfill({contentType:type,body:await readFile(path.join(__dirname,'..',name))});
  });
  await page.addInitScript(()=>{
    const calls=[],jobs=[];
    window.studioFixtureRequests=calls;
    window.EarnlyCloud={user:async()=>({id:'test-user'}),client:{functions:{invoke:async(_name,{body})=>{
      if(body.action==='library')return {data:{prices:{video:10,image:1},credits:20,enabled:true,jobs}};
      if(body.action==='generate'){
        calls.push(body);
        if(calls.length===1)return {error:new Error('Connection lost after send')};
        jobs.push({id:'fixture-job',prompt:body.prompt,kind:body.kind,ratio:body.ratio,state:'review'});
        return {data:{id:'fixture-job'}};
      }
      throw Error('Unexpected fixture call');
    }}}};
  });
  await page.goto('https://earnlyarcade.com/earnly-studio.html#create');
  await page.locator('input[name=kind][value=video]').check();
  await expect(page.locator('#cost')).toHaveText('10 Studio Credits');
  await page.locator('#prompt').fill('A tiny potato pilots a toy helicopter.');
  await expect(page.locator('#generate')).toBeDisabled();
  await page.locator('#consent').check();
  await page.locator('#generate').click();
  await expect(page.locator('#requestHelp a')).toHaveAttribute('href','#library');
  await expect(page.locator('#requestHelp')).toBeVisible();
  await page.locator('#generate').click();
  await expect(page.locator('#jobs article')).toHaveCount(1);
  await expect(page.locator('#studioAccountOptions')).toBeHidden();
  await expect(page.locator('#jobs article')).toContainText('Waiting for a moderator to approve your prompt');
  await expect(page.locator('#jobs article')).toContainText('No ad or game is required.');
  const calls=await page.evaluate(()=>window.studioFixtureRequests);
  expect(calls.length).toBe(2);
  expect(calls[0].request_id).toBe(calls[1].request_id);
  expect(calls[1].consent_version).toBe('2026-11-27');
  expect(calls[1].expected_credits).toBe(10);
});

test('Studio can use equipped Spuddy artwork for a private animation draft',async({page})=>{
  const path=require('node:path');
  const {readFile}=require('node:fs/promises');
  await page.route('https://earnlyarcade.com/**',async route=>{
    const name=path.basename(new URL(route.request().url()).pathname);
    if(!/^(earnly-studio\.(html|js|css)|potato-rig\.js|cosmetic-cyber-starter\.svg|game-preview-[\w-]+\.webp)$/.test(name))return route.abort();
    const type={html:'text/html',js:'text/javascript',css:'text/css',webp:'image/webp',svg:'image/svg+xml'}[name.split('.').at(-1)];
    return route.fulfill({contentType:type,body:await readFile(path.join(__dirname,'..',name))});
  });
  await page.addInitScript(()=>{
    window.EarnlyCloud={user:async()=>({id:'fixture-owner'}),client:{functions:{invoke:async(name,{body})=>{
      if(name==='avatars/api/me')return {data:{user:{equipped:{avatar:{id:'cyber-starter',imageUrl:'cosmetic-cyber-starter.svg'}}}}};
      if(body.action==='library')return {data:{enabled:true,credits:80,prices:{image:1,video:10,animation:60},jobs:[]}};
      throw Error('Unexpected submission');
    }}}};
  });
  await page.goto('https://earnlyarcade.com/earnly-studio.html#create');
  await page.locator('#animationChoice').click();
  await page.locator('#useSpuddy').click();
  await expect(page.locator('#sourcePreview')).toBeVisible();
  await expect(page.locator('#prompt')).toHaveValue(/superhero/);
  await expect(page.locator('#cost')).toHaveText('60 Studio Credits');
  await expect(page.locator('#generate')).toBeDisabled();
  await page.locator('#save').click();
  const draft=await page.evaluate(()=>localStorage.getItem('earnlyStudioDrafts:fixture-owner'));
  expect(draft).toContain('superhero');
  expect(draft).not.toContain('base64');
});

test('Discover offers the still reef artwork and remixes it as an image', async ({page}) => {
  await page.goto('/earnly-studio.html');
  const reef = page.locator('#starters article').filter({has: page.getByRole('heading', {name:'Drift reef'})});
  await expect(reef.getByRole('img', {name:/Drift reef/})).toBeVisible();
  await expect(reef.locator('video')).toHaveCount(0);
  await expect(reef.getByRole('button')).toHaveCount(1);
  await reef.getByRole('button', {name:'Remix Drift reef'}).click();
  await expect(page.getByRole('textbox', {name:'Your prompt'})).toHaveValue(/A tiny reef fish/);
  await expect(page.locator('input[name=kind][value=image]')).toBeChecked();
  await expect(page.getByRole('button', {name:'Generate', exact:true})).toBeDisabled();
});

test('Studio renews an expired private file link only for the active owner', async ({page}) => {
  const path = require('node:path');
  const {readFile} = require('node:fs/promises');
  const types = {html:'text/html',js:'text/javascript',css:'text/css'};
  await page.route('**/*',async route=>{
    const url = new URL(route.request().url());
    if (url.origin !== 'https://earnlyarcade.com') return route.abort();
    if (url.pathname === '/fixture-private/expired') return route.fulfill({status:403});
    if (url.pathname === '/fixture-private/fresh') {
      const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZioAAAAASUVORK5CYII=','base64');
      return route.fulfill({contentType:'image/png',body:png});
    }
    const name = path.basename(url.pathname);
    if (!/^(earnly-studio\.(html|js|css)|studio-layout\.css)$/.test(name)) return route.abort();
    return route.fulfill({contentType:types[name.split('.').at(-1)],body:await readFile(path.join(__dirname,'..',name))});
  });
  await page.addInitScript(()=>{
    let owner = 'fixture-owner';
    let calls = 0;
    let pendingAccount;
    window.fixtureShares = [];
    window.fixtureFreshRequests = 0;
    const fetchFile = window.fetch.bind(window);
    window.fetch = (url, options) => {
      if (new URL(url).pathname === '/fixture-private/fresh') window.fixtureFreshRequests++;
      return fetchFile(url,options);
    };
    window.switchFixtureAccount = () => {
      owner = 'other-account';
      pendingAccount = new Promise(resolve => {window.releaseFixtureAccount = resolve;});
      window.dispatchEvent(new Event('earnly-cloud-auth-change'));
    };
    Object.defineProperty(navigator,'canShare',{value:()=>true});
    Object.defineProperty(navigator,'share',{value:async ({files}) => {window.fixtureShares.push(files[0].name);}});
    window.EarnlyCloud = {user:async()=>{
      await pendingAccount;
      return {id:owner};
    },client:{functions:{
      invoke:async (_name,{body})=>{
        if (body.action !== 'library') throw Error('Unexpected fixture request');
        if (owner !== 'fixture-owner') return {data:{credits:0,jobs:[]}};
        calls++;
        if (calls === 3) await new Promise(resolve => {window.releaseFixtureRenewal = resolve;});
        const version = calls === 1 ? 'expired' : 'fresh';
        return {data:{credits:0,jobs:[{
          id:'fixture-image', kind:'image', state:'ready', prompt:'Private Studio fixture',
          url:'https://earnlyarcade.com/fixture-private/'+version
        }]}};
      }
    }}};
  });
  await page.goto('https://earnlyarcade.com/earnly-studio.html#library');
  const save = page.getByRole('button',{name:'Save or share file'});
  await save.click();
  await expect.poll(()=>page.evaluate(()=>window.fixtureShares)).toEqual(['earnly-studio-fixture-image.png']);
  expect(await page.evaluate(()=>window.fixtureFreshRequests)).toBe(1);

  // The visible card still holds the original link. Switch accounts while its second renewal is pending.
  await save.click();
  await expect.poll(()=>page.evaluate(()=>typeof window.releaseFixtureRenewal)).toBe('function');
  await page.evaluate(()=>window.switchFixtureAccount());
  await page.evaluate(async ()=>{
    window.releaseFixtureRenewal();
    await new Promise(resolve=>setTimeout(resolve,0));
  });
  expect(await page.evaluate(()=>window.fixtureFreshRequests)).toBe(1);
  await page.evaluate(()=>window.releaseFixtureAccount());
  await expect(save).toHaveCount(0);
  expect(await page.evaluate(()=>window.fixtureShares)).toEqual(['earnly-studio-fixture-image.png']);
});

test('Studio explains an early ad dismissal and waits for the server after completion', async ({page}) => {
  const path = require('node:path');
  const {readFile} = require('node:fs/promises');
  const types = {html:'text/html',js:'text/javascript',css:'text/css'};
  await page.route('**/*',async route=>{
    const url = new URL(route.request().url());
    const file = path.basename(url.pathname);
    if (url.origin !== 'https://earnlyarcade.com' || !/^(earnly-studio\.(html|js|css)|studio-layout\.css)$/.test(file)) return route.abort();
    return route.fulfill({contentType:types[file.split('.').at(-1)],body:await readFile(path.join(__dirname,'..',file))});
  });
  await page.addInitScript(()=>{
    let presentations = 0;
    window.EarnlyNativeAds = {
      isNative:true, testMode:false,
      showStudioReward:async()=>({presented:true,completed:presentations++ > 0})
    };
    window.EarnlyCloud = {user:async()=>({id:'fixture-owner'}),client:{functions:{
      invoke:async (_name,{body})=>{
        if (body.action === 'library') return {data:{credits:0,jobs:[],adOffer:true,prices:{image:1,video:10},enabled:true}};
        if (body.action === 'ad_ticket') return {data:{ticket:'fixture-ticket',credits:1}};
        throw Error('Unexpected fixture request');
      }
    }}};
  });
  await page.goto('https://earnlyarcade.com/earnly-studio.html#premium');
  const offer = page.getByRole('button',{name:'Earn Studio Credits'});
  const watch = page.getByRole('button',{name:'Watch ad'});
  const status = page.locator('#rewardStatus');
  await expect(page.locator('#rewardProgress')).toContainText('Image: 1 · Video: 10');
  await offer.click();
  await expect(page.locator('#rewardDescription')).toContainText('Save credits toward an image or video');
  await watch.click();
  await expect(status).toHaveText('Ad closed early. No reward was earned.');
  await offer.click();
  await watch.click();
  await expect(status).toHaveText('Your balance updates after Earnly verifies the completed ad.');
  await expect(page.locator('#balance')).toHaveText('Studio balance · 0 credits');
});


test('Studio discards stale ad offers and completion messages after account changes', async ({page}) => {
  const path = require('node:path');
  const {readFile} = require('node:fs/promises');
  const types = {html:'text/html',js:'text/javascript',css:'text/css'};
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    const file=path.basename(url.pathname);
    if(url.origin!=='https://earnlyarcade.com'||!/^(earnly-studio\.(html|js|css)|studio-layout\.css)$/.test(file))return route.abort();
    return route.fulfill({contentType:types[file.split('.').at(-1)],body:await readFile(path.join(__dirname,'..',file))});
  });
  await page.addInitScript(()=>{
    let owner='fixture-owner';
    window.fixturePresentations=[];
    window.fixtureActions=[];
    window.switchFixtureOwner=id=>{owner=id;window.dispatchEvent(new Event('earnly-cloud-auth-change'));};
    window.EarnlyNativeAds={isNative:true,testMode:false,
      showStudioReward:ticket=>new Promise(resolve=>{
        window.fixturePresentations.push(ticket.ticket);
        window.finishFixtureAd=()=>resolve({presented:true,completed:true});
      })};
    window.EarnlyCloud={user:async()=>({id:owner}),client:{functions:{
      invoke:async (_name,{body})=>{
        window.fixtureActions.push(body.action);
        if(body.action==='library')return {data:{jobs:[],credits:owner==='fixture-owner'?0:7,adOffer:true,prices:{image:1,video:10},enabled:true}};
        if(body.action==='ad_ticket'){
          const ticket=owner+'-ticket';
          return new Promise(resolve=>{window.finishFixtureOffer=()=>resolve({data:{ticket,credits:1}});});
        }
        throw Error('Unexpected fixture request');
      }
    }}};
  });
  await page.goto('https://earnlyarcade.com/earnly-studio.html#premium');
  const offer=page.getByRole('button',{name:'Earn Studio Credits'});
  const watch=page.getByRole('button',{name:'Watch ad'});
  const status=page.locator('#rewardStatus');
  const balance=page.locator('#balance');
  await offer.click();
  await expect.poll(()=>page.evaluate(()=>typeof window.finishFixtureOffer)).toBe('function');
  // Switching away and back to the same ID must not restore a stale ticket.
  await page.evaluate(()=>window.switchFixtureOwner('other-owner'));
  await expect(balance).toHaveText('Studio balance · 7 credits');
  await page.evaluate(()=>window.switchFixtureOwner('fixture-owner'));
  await expect(balance).toHaveText('Studio balance · 0 credits');
  await page.evaluate(()=>window.finishFixtureOffer());
  await expect(offer).toBeEnabled();
  await expect(watch).toBeHidden();
  await expect(status).toHaveText('');

  await offer.click();
  await page.evaluate(()=>window.finishFixtureOffer());
  await expect(watch).toBeEnabled();
  await watch.click();
  await expect.poll(()=>page.evaluate(()=>typeof window.finishFixtureAd)).toBe('function');
  await page.evaluate(()=>window.switchFixtureOwner('other-owner'));
  await expect(balance).toHaveText('Studio balance · 7 credits');
  await page.evaluate(()=>window.finishFixtureAd());
  await expect(offer).toBeEnabled();
  await expect(watch).toBeHidden();
  await expect(status).toHaveText('');
  await expect(balance).toHaveText('Studio balance · 7 credits');
  expect(await page.evaluate(()=>window.fixturePresentations)).toEqual(['fixture-owner-ticket']);
  expect(await page.evaluate(()=>window.fixtureActions.every(action=>['library','ad_ticket'].includes(action)))).toBe(true);
});

test('Studio sandbox demo ad never requests a credit ticket or updates the wallet', async ({page}) => {
  const path = require('node:path');
  const {readFile} = require('node:fs/promises');
  const types = {html:'text/html',js:'text/javascript',css:'text/css'};
  await page.route('**/*',async route=>{
    const url = new URL(route.request().url());
    const file = path.basename(url.pathname);
    if (url.origin !== 'https://earnlyarcade.com' || !/^(earnly-studio\.(html|js|css)|studio-layout\.css)$/.test(file)) return route.abort();
    return route.fulfill({contentType:types[file.split('.').at(-1)],body:await readFile(path.join(__dirname,'..',file))});
  });
  await page.addInitScript(()=>{
    let presentations = 0;
    window.fixtureStudioActions = [];
    window.EarnlyNativeAds = {
      isNative:true,testMode:true,studioPreview:true,
      showStudioTestReward:async()=>({presented:true,testMode:true,completed:presentations++ > 0}),
      showStudioReward:async()=>{window.fixtureStudioActions.push('live_ad');throw Error('Live ads are forbidden');}
    };
    window.EarnlyCloud = {user:async()=>({id:'fixture-owner'}),client:{functions:{
      invoke:async (_name,{body})=>{
        window.fixtureStudioActions.push(body.action);
        if(body.action === 'library') return {data:{credits:0,jobs:[],adOffer:false,prices:{image:1,video:10},enabled:false}};
        throw Error('Unexpected fixture request');
      }
    }}};
  });
  await page.goto('https://earnlyarcade.com/earnly-studio.html#premium');
  const watch = page.getByRole('button',{name:'Watch test ad'});
  await expect(watch).toBeVisible();
  await expect(page.locator('#reward')).toBeHidden();
  await watch.click();
  await expect(page.locator('#studioTestStatus')).toHaveText('Test ad closed early. No Studio Credits were issued.');
  await watch.click();
  await expect(page.locator('#studioTestStatus')).toHaveText('Test ad completed. No Studio Credits were issued.');
  await expect(page.locator('#balance')).toHaveText('Studio balance · 0 credits');
  expect(await page.evaluate(()=>window.fixtureStudioActions.every(action=>action==='library'))).toBe(true);
  await page.evaluate(()=>{window.EarnlyNativeAds.studioPreview=false;});
  await page.locator('nav a[href="#library"]').click();
  await page.locator('nav a[href="#premium"]').click();
  await expect(watch).toBeHidden();
});

test('Arcade opens the specific completed creation only for its owner', async ({page}) => {
  const fs = require('node:fs/promises');
  const job = '10000000-0000-4000-8000-000000000001';
  const files = new Set(['arcade.js','studio-ready-notice.js']);
  await page.route('**/*', route => route.abort());
  await page.route('https://earnlyarcade.com/**', async route => {
    const file = new URL(route.request().url()).pathname.slice(1);
    if (file === 'games.html') {
      return route.fulfill({contentType:'text/html', body:'<!doctype html><title>Arcade fixture</title><script defer src="arcade.js"></script><button>Play fixture</button>'});
    }
    if (files.has(file)) {
      return route.fulfill({contentType:'text/javascript', body:await fs.readFile(file)});
    }
    if (/^(earnly-studio\.(html|js|css)|studio-layout\.css)$/.test(file)) {
      const types = {html:'text/html',js:'text/javascript',css:'text/css'};
      return route.fulfill({contentType:types[file.split('.').at(-1)],body:await fs.readFile(file)});
    }
    return route.abort();
  });
  await page.addInitScript(id => {
    window.studioNoticeCalls = [];
    const owner = 'fixture-owner';
    const getUser = () => ({id:sessionStorage.getItem('fixture-account') || owner});
    sessionStorage.setItem('earnlyStudioWatchedCreation', JSON.stringify({
      userId:owner, jobId:id, expires:Date.now()+60000
    }));
    window.EarnlyCloud = {
      user:async () => getUser(),
      client:{functions:{invoke:async (_name, options) => {
        window.studioNoticeCalls.push(options.body);
        if (options.body.action === 'job_status') return {data:{state:'ready'}};
        const other = {id:'10000000-0000-4000-8000-000000000002',kind:'image',state:'ready',prompt:'Other creation'};
        const completed = {...other, id, title:'The completed creation',prompt:'A space potato'};
        return {data:{credits:0,jobs:getUser().id === owner ? [other, completed] : [other]}};
      }}}
    };
  }, job);
  await page.goto('https://earnlyarcade.com/games.html');
  const notice = page.getByRole('status').filter({hasText:'Your Studio creation is ready.'});
  await expect(notice).toBeVisible();
  await page.evaluate(() => document.body.classList.add('game-active'));
  await expect(notice).toBeHidden();
  await page.evaluate(() => document.body.classList.replace('game-active','earnly-game-paused'));
  await expect(notice).toBeHidden();
  await page.evaluate(() => document.body.classList.remove('earnly-game-paused'));
  await expect(notice).toBeVisible();
  const open = page.getByRole('link', {name:'Open creation'});
  const target = 'https://earnlyarcade.com/earnly-studio.html#library/' + job;
  await expect(open).toHaveAttribute('href',target);
  await expect(page.getByRole('button', {name:'Play fixture'})).toBeEnabled();
  expect(await page.evaluate(() => window.studioNoticeCalls)).toEqual([{action:'job_status', id:job}]);
  await open.click();
  await expect(page).toHaveURL(target);
  await expect(page.getByRole('article', {name:'The completed creation'})).toBeFocused();
  await page.evaluate(() => sessionStorage.setItem('fixture-account','another-account'));
  await page.reload();
  await expect(page.getByText('Other creation')).toBeVisible();
  await expect(page.getByText('A space potato')).toHaveCount(0);
});

// Use the actual moderator page under an intercepted origin. All media and
// function responses are synthetic; no live services or paid requests.
async function studioModeratorMediaFixture(page,video=false) {
  const {readFile}=require('node:fs/promises');
  const path=require('node:path');
  const origin='https://studio-moderator-fixture.invalid';
  let releaseMedia;
  const mediaGate=new Promise(resolve=>{releaseMedia=resolve;});
  const healthyPath=video?'/healthy.webm':'/healthy.png';
  const fixtureMedia=video
    ? Buffer.from('GkXfo59ChoEBQveBAULygQRC84EIQoKEd2VibUKHgQJChYECGFOAZwEAAAAAAALYEU2bdLpNu4tTq4QVSalmU6yBoU27i1OrhBZUrmtTrIHWTbuMU6uEElTDZ1OsggEjTbuMU6uEHFO7a1OsggLC7AEAAAAAAABZAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAVSalmsCrXsYMPQkBNgIxMYXZmNjEuNy4xMDNXQYxMYXZmNjEuNy4xMDNEiYhAj0AAAAAAABZUrmvIrgEAAAAAAAA/14EBc8WIoJbrt8xZzqOcgQAitZyDdW5kiIEAhoVWX1ZQOIOBASPjg4QHc1lA4JCwgaC6gXiagQJVsIRVuYEBElTDZ/tzc59jwIBnyJlFo4dFTkNPREVSRIeMTGF2ZjYxLjcuMTAzc3PWY8CLY8WIoJbrt8xZzqNnyKFFo4dFTkNPREVSRIeUTGF2YzYxLjE5LjEwMSBsaWJ2cHhnyKFFo4hEVVJBVElPTkSHkzAwOjAwOjAxLjAwMDAwMDAwMAAfQ7Z1QRnngQCj3oEAAIDwBgCdASqgAHgAAEcIhYWIhYSIAgICdaoD+AIGk48FEJxS0qE4paVCcUtKhOKWlQnFLSoTilpUJxS0qE4paVCbAP7/TRL//FhX8WFfxYV/8WFf/PzO7cX85gCjmIEAfQARAgAFEKwAGAAYWC/0AAiAgQywAKOYgQD6ABECAAUQrAAYABhYL/QACICBDLAAo5iBAXcAEQIABRCsABgAGFgv9AAIgIEMsACjmIEB9AARAgAFEKwAGAAYWC/0AAiAgQywAKOYgQJxABECAAUQrAAYABhYL/QACICBDLAAo5iBAu4AEQIABRCsABgAGFgv9AAIgIEMsACjmIEDawARAgAFEBAUYABhYL/QACICBDLAABxTu2uRu4+zgQC3iveBAfGCAaPwgQM=','base64')
    : Buffer.from('iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAIAAAD8GO2jAAAAKklEQVR4nGNQCl1FU8QwasGoBaMWjFowasGoBaMWjFowasGoBaMWDBULAMaxhD29WUbOAAAAAElFTkSuQmCC','base64');
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url());
    if(url.origin!==origin)return route.abort();
    const names={'/earnly-studio-admin.html':'text/html','/earnly-studio-admin.js':'application/javascript',
      '/earnly-studio.css':'text/css','/public-info.css':'text/css'};
    if(names[url.pathname])return route.fulfill({contentType:names[url.pathname],
      body:await readFile(path.join(__dirname,'..',url.pathname.slice(1)))});
    if(url.pathname===healthyPath){await mediaGate;return route.fulfill({contentType:video?'video/webm':'image/png',body:fixtureMedia});}
    return route.abort();
  });
  await page.addInitScript(({video,origin,healthyPath})=>{
    const jobs=[
      {id:'healthy',kind:video?'video':'image',state:'output_review',prompt:'Healthy synthetic creation',
        release_ready:true,url:origin+healthyPath},
      {id:'broken-image',kind:'image',state:'output_review',prompt:'Unavailable synthetic image',
        release_ready:true,url:origin+'/broken.png'},
      {id:'broken-video',kind:'video',state:'output_review',prompt:'Unavailable synthetic video',
        release_ready:true,url:origin+'/broken.webm'}
    ];
    const calls=[];
    window.studioReviewCalls=calls;
    window.EarnlyCloud={client:{auth:{onAuthStateChange(callback){
      window.studioFixtureSignOut=()=>callback('SIGNED_OUT',null);
      callback('INITIAL_SESSION',{user:{id:'fixture-moderator'},access_token:'fixture-only'});
    }},functions:{async invoke(name,{body,headers}){
      if(name!=='earnly-studio'||headers.Authorization!=='Bearer fixture-only')throw Error('Unexpected fixture call');
      calls.push(body);
      if(body.action==='admin')return {data:{config:{enabled:false,daily_limit:500000,monthly_limit:3000000},totals:{
        day_micro:0,month_micro:0,lifetime_micro:0,unreconciled:0,images:0,videos:0,failed:0,uncertain:0},models:[],jobs,next_cursor:null}};
      if(body.action==='community_queue')return {data:{posts:[],comments:[],reports:[]}};
      if(body.action==='approve'&&body.id==='healthy'&&body.stage==='output_review')return {data:{ok:true}};
      throw Error('Unexpected fixture action: '+body.action);
    }}}};
  },{video,origin,healthyPath});
  await page.goto(origin+'/earnly-studio-admin.html',{waitUntil:'domcontentloaded'});
  return releaseMedia;
}

test('Studio moderator must decode and acknowledge a private image before output approval',async({page})=>{
  const release=await studioModeratorMediaFixture(page);
  const healthy=page.locator('#queue article').filter({hasText:'Healthy synthetic creation'});
  const ack=healthy.getByLabel('I reviewed the entire generated output.');
  const approve=healthy.getByRole('button',{name:'Approve reviewed output'});
  try {
    await expect(approve).toBeDisabled();
    await expect(ack).toBeDisabled();
  } finally {release();}
  await healthy.scrollIntoViewIfNeeded();
  await expect(ack).toBeEnabled();
  await expect(approve).toBeDisabled();
  await ack.check();
  await expect(approve).toBeEnabled();
  for(const prompt of ['Unavailable synthetic image','Unavailable synthetic video']){
    const card=page.locator('#queue article').filter({hasText:prompt});
    await card.scrollIntoViewIfNeeded();
    await expect(card.getByRole('button',{name:'Approve reviewed output'})).toBeDisabled();
    await expect(card.getByLabel('I reviewed the entire generated output.')).toBeDisabled();
    await expect(card.getByRole('button',{name:'Reject and refund'})).toBeEnabled();
  }
  expect(await page.evaluate(()=>window.studioReviewCalls.filter(x=>x.action==='approve'))).toHaveLength(0);
  await approve.click();
  await expect.poll(()=>page.evaluate(()=>window.studioReviewCalls.filter(x=>x.action==='approve'))).toEqual([
    {action:'approve',id:'healthy',stage:'output_review'}
  ]);
  await page.evaluate(()=>window.studioFixtureSignOut());
  await expect(page.locator('#panel')).toBeHidden();
  await expect(page.locator('#queue img,#queue video')).toHaveCount(0);
});

test('Studio moderator video decode and media loss relock the approval (Chromium VP8 fixture)',async({page,browserName})=>{
  test.skip(browserName!=='chromium','VP8 decoding varies across Linux WebKit distributions; shared broken-media checks run there.');
  const release=await studioModeratorMediaFixture(page,true);
  const healthy=page.locator('#queue article').filter({hasText:'Healthy synthetic creation'});
  const video=healthy.locator('video');
  const ack=healthy.getByLabel('I reviewed the entire generated output.');
  const approve=healthy.getByRole('button',{name:'Approve reviewed output'});
  try {
    await expect(approve).toBeDisabled();
    await expect(ack).toBeDisabled();
  } finally {release();}
  await video.evaluate(node=>{node.preload='auto';node.load();});
  await expect.poll(()=>video.evaluate(node=>node.readyState>=2&&node.videoWidth>0)).toBe(true);
  await expect(ack).toBeEnabled();
  await ack.check();
  await expect(approve).toBeEnabled();
  await video.evaluate(node=>{node.src='https://studio-moderator-fixture.invalid/broken.webm';node.load();});
  await expect(approve).toBeDisabled();
  await expect(ack).not.toBeChecked();
  await expect(ack).toBeDisabled();
  expect(await page.evaluate(()=>window.studioReviewCalls.filter(x=>x.action==='approve'))).toHaveLength(0);
});
