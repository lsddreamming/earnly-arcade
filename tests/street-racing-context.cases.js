const {test, expect} = require('@playwright/test');

// Only probe after a required WebGL assertion has already failed. Never
// substitute a fresh context for the game's canvas or change its settings.
async function reportGraphicsFailure(page, startup) {
  const probes = await page.evaluate(() => {
    const options = {alpha:false, antialias:false, failIfMajorPerformanceCaveat:true};
    const probe = (type, attributes) => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 8;
      try {
        const gl = canvas.getContext(type, attributes);
        if (!gl) return 'unavailable';
        if (gl.isContextLost()) return 'lost';
        const ext = gl.getExtension('WEBGL_lose_context');
        if (!ext) return 'missing loss extension';
        ext.loseContext();
        return 'available';
      } catch (error) { return error.name; }
    };
    return {
      gameOptions: probe('webgl', {...options, powerPreference:'high-performance'}),
      defaultPower: probe('webgl', options),
      lowPower: probe('webgl', {...options, powerPreference:'low-power'}),
      defaults: probe('webgl', {}),
      webgl2Defaults: probe('webgl2', {})
    };
  });
  console.log('Street Racing WebGL diagnostics', JSON.stringify({startup, probes}));
}

test.describe('Street Racing graphics', () => {
  test.use({serviceWorkers:'block'});
  for (const prefix of ['/', '/www/']) {
    for (const mode of ['normal', 'no WebGL', 'loss at welcome', 'loss while driving', 'legacy redirect']) {
      test(prefix + ' ' + mode, async ({page, context, isMobile, baseURL}) => {
        // Match the startup and driving budgets in home-continue.spec.js.
        test.setTimeout(60000);
        expect(baseURL).toBe('http://127.0.0.1:4173');
        const startup = [];
        page.on('console', message => {
          if (message.type() === 'warning' && /^(WebGL initialization unsuccessful|Street Racing context event:)/.test(message.text())) {
            startup.push(message.text().slice(0, 500));
          }
        });
        await page.addInitScript(() => {
          for (const type of ['webglcontextcreationerror', 'webglcontextlost']) {
            document.addEventListener(type, event => {
              if (event.target.id === 'scene') console.warn('Street Racing context event:', type, event.statusMessage);
            }, {capture:true, passive:true});
          }
        });
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        let games = false;
        const documents = [];
        await context.route('**/*', async route => {
          const req = route.request(), url = new URL(req.url());
          const asset = url.pathname.slice(prefix.length);
          const local = url.origin === baseURL && url.pathname.startsWith(prefix) && !url.search && req.method() === 'GET';
          if (local && req.isNavigationRequest()) documents.push(asset);
          if (local && games && req.isNavigationRequest() && asset === 'games.html') {
            // Navigate to the actual static catalog. Block its scripts and subresources.
            const response = await route.fetch({maxRedirects:0});
            if (response.status() !== 200) errors.push('catalog ' + response.status());
            return route.fulfill({response, headers:{...response.headers(),
              'content-security-policy':"default-src 'none'; base-uri 'none'; form-action 'none'"}});
          }
          if (local && /^(?:harbor-getaway\.html|street-racing\.(?:html|css)|street-racing-[a-z-]+\.js|public-info\.css|home-play-history\.js|earnly-icon\.svg)$/.test(asset)) {
            const response = await route.fetch({maxRedirects:0});
            if (response.status() !== 200) {
              errors.push(asset + ' ' + response.status());
              return route.abort();
            }
            return route.fulfill({response});
          }
          errors.push(req.method() + ' ' + url.pathname);
          return route.abort();
        });
        if (mode === 'no WebGL') await page.addInitScript(() => {
          const original = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function(type, ...rest) {
            if (/^(experimental-)?webgl2?$/i.test(type)) return null;
            return original.call(this, type, ...rest);
          };
        });
        const legacy = mode === 'legacy redirect';
        await page.goto(prefix + (legacy ? 'harbor-getaway.html' : 'street-racing.html'), {waitUntil:'commit'});
        await expect(page).toHaveURL(baseURL + prefix + 'street-racing.html');
        const scene = page.locator('#scene'), status = page.locator('#graphics-status');
        const menu = page.locator('#menu[open]'), gas = page.locator('[data-hold="throttle"]');
        const speed = async () => Number(await page.locator('#speed').textContent());
        await expect(menu).toBeVisible({timeout:45000});
        await expect(page.locator('#menu-title')).toHaveText('Ready to drive?');
        await expect(page.locator('#resume')).toHaveText('Just drive');
        await expect(page.locator('#quick-mission')).toHaveText('Start first mission');
        await expect(page.locator('#career-save-status')).toContainText('Saving is off');
        await expect(scene).toBeVisible();
        if (mode === 'no WebGL') await expect(status).toContainText('Compatibility view');
        else {
          try {
            await expect(status).toHaveText(/^(WebGL|Software) graphics/);
            expect(await scene.evaluate(c => c.getContext('webgl')?.isContextLost())).toBe(false);
          } catch (error) {
            await reportGraphicsFailure(page, startup).catch(() => console.log('Street Racing WebGL probe failed', startup));
            throw error;
          }
        }

        async function lose(driving) {
          const old = await scene.elementHandle();
          await old.evaluate(c => {
            const ext = c.getContext('webgl')?.getExtension('WEBGL_lose_context');
            if (!ext) throw Error('WEBGL_lose_context required for real context loss');
            ext.loseContext();
          });
          await expect(status).toContainText('Compatibility view');
          expect(await old.evaluate(c => !c.isConnected)).toBe(true);
          await expect(scene).toHaveCount(1);
          await expect(menu).toHaveCount(driving ? 0 : 1);
          if (driving) {
            const heldSpeed = await speed();
            expect(heldSpeed).toBeGreaterThan(0);
            await expect.poll(speed,{timeout:15000}).toBeGreaterThan(heldSpeed);
          } else {
            await expect(page.locator('#menu-title')).toHaveText('Ready to drive?');
            expect(await speed()).toBe(0);
          }
        }
        async function painted() {
          await expect.poll(() => scene.evaluate(c => {
            const ctx = c.getContext('2d');
            if (!ctx) return 0;
            const colors = new Set();
            for (let i=1; i<20; i++) {
              const pixel = ctx.getImageData(Math.floor(c.width/2), Math.floor(c.height*i/20), 1, 1);
              colors.add(pixel.data.join(','));
            }
            return colors.size;
          })).toBeGreaterThan(2);
        }
        if (mode === 'loss at welcome') await lose(false);
        if (mode === 'loss at welcome' || mode === 'no WebGL') await painted();
        const press = id => isMobile ? page.locator(id).tap() : page.locator(id).click();
        await press('#resume');
        await expect(menu).toHaveCount(0);
        const pointer = {pointerId:27, pointerType:'touch', button:0, isPrimary:true};
        if (isMobile) {
          await expect(gas).toBeVisible();
          await gas.dispatchEvent('pointerdown', pointer);
          await expect(gas).toHaveClass(/held/);
        } else await page.keyboard.down('w');
        await expect.poll(speed,{timeout:15000}).toBeGreaterThan(1);
        if (mode === 'loss while driving') await lose(true);
        if (isMobile) {
          await gas.dispatchEvent('pointerup', pointer);
          await expect(gas).not.toHaveClass(/held/);
        } else await page.keyboard.up('w');
        await press('#pause');
        await expect(menu).toBeVisible();
        await expect(page.locator('#menu-title')).toHaveText('Paused');
        await expect(page.locator('#resume')).toHaveText('Resume');
        if (mode !== 'normal' && !legacy) {
          await painted();
          const initial = await scene.evaluate(c => [c.width, c.height]);
          const {width, height} = page.viewportSize();
          await page.setViewportSize({width:height, height:width});
          await expect.poll(() => scene.evaluate(c => [c.width, c.height])).not.toEqual(initial);
          await painted();
          await expect(menu).toBeVisible();
        } else await expect(status).toHaveText(/^(WebGL|Software) graphics/);
        await expect(page.locator('#reload')).toBeHidden();
        await expect(page.locator('#loading')).toBeHidden();
        const disclosure = page.locator('#session-disclaimer');
        await expect(disclosure).toBeHidden();
        await press('#play-options > summary');
        await expect(disclosure).toBeVisible();
        await expect(disclosure).toHaveText('Street Cash is play money. This drive won’t save to your account.');
        await press('#play-options > summary');
        await press('#career-garage > summary');
        await expect(page.locator('#career-garage').getByText('Street Cash is play money. Use it here to buy cars.', {exact:true})).toBeVisible();
        await press('#career-garage > summary');
        expect(await page.evaluate(() => localStorage.getItem('earnly-street-racing:early-access:local-career:v1'))).toBeNull();
        await expect(page.locator('#quit-game')).toHaveAttribute('href','games.html');
        games = true;
        await press('#quit-game');
        await expect(page).toHaveURL(baseURL + prefix + 'games.html');
        await expect(page.locator('[data-game="earnlyStreetRacing"] a[href="street-racing.html"]')).toHaveCount(1);
        expect(documents).toEqual([...(legacy ? ['harbor-getaway.html'] : []), 'street-racing.html', 'games.html']);
        expect(errors).toEqual([]);
      });
    }
  }
});

test('Street Racing starts sound on a mission and remembers mute across reload',async({page,isMobile})=>{
  test.setTimeout(60000);
  // Use deterministic audio nodes on headless runners without speakers.
  await page.addInitScript(()=>{
    window.soundProbe={created:0,volume:0};
    const param=()=>({value:0,setValueAtTime(v){this.value=v},setTargetAtTime(v){this.value=v},cancelScheduledValues(){}});
    class Audio {
      constructor(){window.soundProbe.created++;this.currentTime=0;this.state='running';this.destination={};}
      createGain(){
        const gain=param();
        const destination=this.destination;
        return {gain,disconnect(){},connect(out){
          if(out===destination) Object.defineProperty(window.soundProbe,'volume',{get:()=>gain.value});
        }};
      }
      createBuffer(_,n){return {getChannelData:()=>new Float32Array(n)};}
      createBufferSource(){return {playbackRate:param(),start(){},stop(){},connect(){},disconnect(){}};}
      resume(){return Promise.resolve();}
      close(){return Promise.resolve();}
    }
    Object.defineProperty(window,'AudioContext',{value:Audio});
    const original=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...args){
      return /webgl/i.test(type) ? null : original.call(this,type,...args);
    };
  });
  const press=selector=>isMobile?page.locator(selector).tap():page.locator(selector).click();
  const volume=()=>page.evaluate(()=>window.soundProbe.volume);
  await page.goto('/street-racing.html');
  await expect(page.locator('#quick-mission')).toBeVisible({timeout:20000});
  expect(await page.evaluate(()=>window.soundProbe.created)).toBe(0);
  await press('#quick-mission');
  await expect.poll(volume).toBeGreaterThan(0);
  await press('#pause');
  await expect.poll(volume).toBe(0);
  await press('#drive-options > summary');
  await press('#sound-toggle');
  await expect(page.locator('#sound-toggle')).toHaveText('Turn sound on');
  await page.reload();
  await expect(page.locator('#resume')).toBeVisible({timeout:20000});
  await expect(page.locator('#sound-toggle')).toHaveText('Turn sound on');
  await press('#resume');
  await expect(page.locator('#pause')).toBeVisible();
  expect(await page.evaluate(()=>window.soundProbe.created)).toBe(0);
  await press('#pause');
  await page.locator('#drive-options').evaluate(el=>{el.open=true});
  await press('#sound-toggle');
  await press('#resume');
  await expect.poll(volume).toBeGreaterThan(0);
});
