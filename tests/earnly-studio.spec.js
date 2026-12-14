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

test('Studio privately shows eligible linked images and clears them when the Arcade account changes', async ({page}) => {
  const path = require('node:path');
  const {readFile} = require('node:fs/promises');
  const types = {html:'text/html',js:'text/javascript',css:'text/css'};
  await page.route('**/*',async route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'https://earnlyarcade.com') return route.abort();
    if (url.pathname === '/fixture-linked/expired') return route.fulfill({status:403});
    if (url.pathname === '/fixture-linked/fresh') {
      const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZioAAAAASUVORK5CYII=','base64');
      return route.fulfill({contentType:'image/png',body:png});
    }
    const name = path.basename(url.pathname);
    if (!/^(earnly-studio\.(html|js|css)|studio-layout\.css)$/.test(name)) return route.abort();
    return route.fulfill({contentType:types[name.split('.').at(-1)],body:await readFile(path.join(__dirname,'..',name))});
  });
  await page.addInitScript(() => {
    let owner = 'owner-fixture';
    let calls = 0;
    let pendingAccount;
    window.fixtureShares = [];
    window.linkedRequests = [];
    const baseLibrary = () => ({data:{credits:0,linkedGuestLibrary:true,jobs:[
      {id:'owned',kind:'image',state:'ready',prompt:'Existing creation'}
    ]}});
    window.switchLinkedAccount = () => {
      owner = 'other-fixture';
      pendingAccount = new Promise(resolve => {window.releaseLinkedAccount = resolve;});
      window.dispatchEvent(new Event('earnly-cloud-auth-change'));
    };
    Object.defineProperty(navigator,'canShare',{value:()=>true});
    Object.defineProperty(navigator,'share',{value:async ({files}) => {window.fixtureShares.push(files[0].name);}});
    window.EarnlyCloud = {
      user:async () => { await pendingAccount; return {id:owner}; },
      session:async () => ({user:{id:owner},access_token:owner+'.mock.token'}),
      client:{functions:{invoke:async (name,options) => {
        if (name === 'earnly-studio' && options.body?.action === 'library') return baseLibrary();
        if (name !== 'earnly-studio-link' || options.method !== 'GET') throw Error('Unexpected action');
        window.linkedRequests.push(options.headers.Authorization);
        if (owner !== 'owner-fixture') return {data:{images:[]}};
        calls++;
        if (calls === 3) await new Promise(resolve => {window.releaseLinkedRead = resolve;});
        const expires_at = new Date(Date.now()+86400000).toISOString();
        return {data:{images:[
          {id:'guest-image',title:'Guest image fixture',prompt:'A moonlit garden',expires_at,
            url:'https://earnlyarcade.com/fixture-linked/'+(calls === 1 ? 'expired' : 'fresh')},
          {id:'missing',title:'Missing preview fixture',prompt:'A quiet mountain',expires_at,url:null},
          {id:'old',title:'Expired fixture',prompt:'Old image',expires_at:'2000-01-01T00:00:00Z'}
        ]}};
      }}}
    };
    const pilotSession = {user:{id:'testing-fixture'}};
    window.supabase = {createClient: () => ({
      auth:{getUser:async()=>({data:pilotSession}),onAuthStateChange: fn => fn('INITIAL_SESSION',pilotSession)},
      functions:{invoke:async (name) => {
        if (name !== 'earnly-studio') window.linkedRequests.push('Unexpected Testing lookup');
        return baseLibrary();
      }}
    })};
  });
  await page.goto('https://earnlyarcade.com/earnly-studio.html#library');
  const linked = page.getByRole('region',{name:'Images from your guest session'});
  await expect(linked.getByRole('heading',{name:'Guest image fixture',exact:true})).toBeVisible();
  await expect(linked.getByText('Available until',{exact:false}).first()).toBeVisible();
  await expect(linked.getByText('Preview unavailable. Tap Refresh to try again.')).toBeVisible();
  await expect(linked.getByRole('heading',{name:'Expired fixture',exact:true})).toHaveCount(0);
  await expect(linked.getByRole('button',{name:/Delete|Rename|Publish|Frame/})).toHaveCount(0);
  await expect(page.locator('#jobs')).toContainText('Existing creation');
  await linked.getByRole('button',{name:'Save or share file'}).click();
  await expect.poll(()=>page.evaluate(()=>window.fixtureShares)).toEqual(['earnly-studio-guest-image.png']);
  expect(await page.evaluate(()=>window.linkedRequests)).toEqual(['Bearer owner-fixture.mock.token','Bearer owner-fixture.mock.token']);
  await page.getByRole('button',{name:'Refresh',exact:true}).click();
  await expect.poll(()=>page.evaluate(()=>typeof window.releaseLinkedRead)).toBe('function');
  await page.evaluate(()=>window.switchLinkedAccount());
  await expect(linked).toBeHidden();
  await page.evaluate(()=>{
    window.releaseLinkedRead();
    window.releaseLinkedAccount();
  });
  await expect.poll(()=>page.evaluate(()=>window.linkedRequests.at(-1))).toBe('Bearer other-fixture.mock.token');
  await expect(linked).toBeHidden();
  await expect(page.locator('#linkedGuestImages article')).toHaveCount(0);

  await page.goto('https://earnlyarcade.com/earnly-studio.html?pilot=testing#library');
  await expect(page.locator('#jobs')).toContainText('Existing creation');
  await expect(linked).toBeHidden();
  expect(await page.evaluate(()=>window.linkedRequests)).toEqual([]);
});

test('Studio links a guest after verified account sign-in and explicit confirmation', async ({page}) => {
  const path = require('node:path');
  const {readFile} = require('node:fs/promises');
  const types = {html:'text/html',js:'text/javascript',css:'text/css'};
  await page.route('**/*',async route => {
    const url = new URL(route.request().url());
    if (url.origin !== 'https://earnlyarcade.com') return route.abort();
    const name = path.basename(url.pathname);
    if (!/^(earnly-studio\.(html|js|css)|studio-layout\.css|cloud\.js)$/.test(name)) return route.abort();
    return route.fulfill({contentType:types[name.split('.').at(-1)],body:await readFile(path.join(__dirname,'..',name))});
  });
  await page.addInitScript(() => {
    const guest = {user:{id:'guest-fixture',is_anonymous:true},access_token:'guest.mock.token'};
    const destinationUser = {id:'arcade-fixture',is_anonymous:false,email:'arcade@example.test',
      email_confirmed_at:'2026-01-01T00:00:00Z'};
    const destination = {user:destinationUser,access_token:'arcade.mock.token',refresh_token:'fixture-refresh'};
    let active = guest;
    let callback;
    window.linkFixture = {enabled:true,posted:[],promoted:[],isolated:[],attempts:[],offers:0};
    const fixture = window.linkFixture;
    window.supabase = {createClient: (url,_publicKey,{auth:options}) => {
      if (options.persistSession === false) {
        fixture.isolated.push({url,...options});
        return {auth:{signInWithPassword:async ({email,password}) => {
          fixture.attempts.push(email);
          if (password !== 'fixture-password') return {error:Error('Fixture password')};
          return {data:{user:destinationUser,session:destination}};
        }}};
      }
      const testing = !url.includes('zdwziebtbpuolusztede');
      return {
        auth:{
          onAuthStateChange:fn=>{callback=fn; fn('INITIAL_SESSION',active);},
          getSession:async()=>({data:{session:active}}),
          getUser:async()=>({data:{user:active.user}}),
          setSession:async ({access_token,refresh_token})=>{
            fixture.promoted.push({access_token,refresh_token});
            active=destination; callback('SIGNED_IN',active);
            return {data:{user:destinationUser,session:destination}};
          }
        },
        functions:{invoke:async (name,options)=>{
          if (name==='earnly-studio-link?mode=guest') {
            fixture.offers++;
            if (testing || options.method !== 'GET' || options.headers.Authorization !== 'Bearer guest.mock.token')
              throw Error('Wrong fixture offer');
            return {data:{canLink:fixture.enabled}};
          }
          if (name==='earnly-studio-link' && options.body?.confirm) {
            fixture.posted.push({active:active.user.id,authorization:options.headers.Authorization,body:options.body});
            if (fixture.posted.length===1) return {error:{context:{status:503}}};
            return {data:{linked:true,alreadyLinked:true}};
          }
          if (name==='earnly-studio-link' && options.method==='GET') {
            return {data:{images:[{id:'mock-image',title:'Linked image fixture',prompt:'Example picture',
              expires_at:new Date(Date.now()+86400000).toISOString(),url:null}]}};
          }
          if (name==='earnly-studio' && options.body?.action==='library')
            return {data:{credits:0,jobs:[],linkedGuestLibrary:active===destination}};
          throw Error('Unexpected fixture call');
        }}
      };
    }};
  });
  await page.goto('https://earnlyarcade.com/earnly-studio.html#library');
  const panel = page.getByRole('complementary',{name:'Keep your guest images'});
  const check = async password => {
    await panel.getByLabel('Earnly Arcade email').fill('arcade@example.test');
    await panel.getByLabel('Earnly Arcade password').fill(password);
    await panel.getByRole('button',{name:'Check account'}).click();
  };
  await expect(panel).toBeVisible();
  await check('wrong-password');
  await expect(panel.getByRole('status')).toContainText('Couldn’t verify');
  await expect(panel.getByLabel('Earnly Arcade password')).toHaveValue('');
  await check('fixture-password');
  await expect(panel.getByText('Show these guest images in the private Library for arcade@example.test?')).toBeVisible();
  await panel.getByRole('button',{name:'Use a different account'}).click();
  await expect(panel.getByLabel('Earnly Arcade email')).toHaveValue('');
  expect(await page.evaluate(()=>[window.linkFixture.posted,window.linkFixture.promoted])).toEqual([[],[]]);
  await check('fixture-password');
  const confirm = panel.getByRole('button',{name:'Link to this account'});
  await confirm.click();
  await expect(panel.getByRole('status')).toContainText('Try this same account again');
  expect(await page.evaluate(()=>window.linkFixture.promoted)).toEqual([]);
  await confirm.click();
  await expect(page.getByRole('heading',{name:'Linked image fixture'})).toBeVisible();
  await expect(panel).toBeHidden();
  const {posted,promoted,isolated} = await page.evaluate(()=>window.linkFixture);
  expect(posted).toEqual(Array(2).fill({
    active:'guest-fixture',authorization:'Bearer arcade.mock.token',
    body:{guestAccessToken:'guest.mock.token',confirm:true}
  }));
  expect(promoted).toEqual([{access_token:'arcade.mock.token',refresh_token:'fixture-refresh'}]);
  expect(isolated).toHaveLength(3);
  expect(new Set(isolated.map(options=>options.storageKey)).size).toBe(3);
  for (const options of isolated) expect(options).toMatchObject({
    url:'https://zdwziebtbpuolusztede.supabase.co',
    persistSession:false,autoRefreshToken:false,detectSessionInUrl:false
  });

  await page.goto('https://earnlyarcade.com/earnly-studio.html?pilot=testing#library');
  await expect(page.getByRole('button',{name:'Switch testing account'})).toBeVisible();
  await expect(panel).toBeHidden();
  expect(await page.evaluate(()=>window.linkFixture.offers)).toBe(0);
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
        if (body.action === 'library') return {data:{credits:0,jobs:[],adOffer:true}};
        if (body.action === 'ad_ticket') return {data:{ticket:'fixture-ticket',credits:1}};
        throw Error('Unexpected fixture request');
      }
    }}};
  });
  await page.goto('https://earnlyarcade.com/earnly-studio.html#premium');
  const offer = page.getByRole('button',{name:'View optional ad reward'});
  const watch = page.getByRole('button',{name:'Watch ad'});
  const status = page.locator('#rewardStatus');
  await offer.click();
  await watch.click();
  await expect(status).toHaveText('Ad closed early. No reward was earned.');
  await offer.click();
  await watch.click();
  await expect(status).toHaveText('Your balance updates after Earnly verifies the completed ad.');
  await expect(page.locator('#balance')).toHaveText('Studio balance · 0 credits');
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
