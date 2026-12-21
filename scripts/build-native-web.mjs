import { cp, mkdir, readdir, rm, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { build } from 'esbuild';
import {configureNativeEnvironment, nativeEnvironment} from './native-environment.mjs';
import {isPrivatePreviewAsset} from './private-preview-assets.mjs';
import {studioNativePreviewRequested,installStudioNativePreview} from './native-studio-preview.mjs';
import {internalStudioRequested,purchaseStub} from './studio-ios-internal-build.mjs';

const internalStudio = internalStudioRequested(process.env);

const environment = nativeEnvironment(process.env.EARNLY_BACKEND_ENVIRONMENT);
const studioPreview = studioNativePreviewRequested(process.env.EARNLY_STUDIO_PREVIEW,environment.name,process.env.EARNLY_ADMOB_TEST_MODE !== '0');

if (process.env.EARNLY_REALMS_PREVIEW === '1' && (internalStudio || studioPreview || process.env.EARNLY_ALIEN_AR_PREVIEW === '1')) {
  throw new Error('Build the Realms preview separately from Studio and Alien AR.');
}
const root = process.cwd();
const outDir = path.join(root, 'www');
const allowedExtensions = new Set([
  '.html', '.css', '.js', '.svg', '.png', '.jpg', '.jpeg', '.webp', '.ico', '.webmanifest', '.woff2', '.usdz'
]);
const excluded = new Set([
  'coin-sandbox.html',
  'coin-sandbox.js',
  'native-ads-entry.js',
  'metal-mayhem-renderer-entry.js',
  'world-placement-entry.js',
  'native-purchases-entry.js',
  'native-share-entry.js',
  'native-alien-ar-entry.js',
  'alien-invasion-native.html',
  'crystal-command-client-entry.js',
  'playwright.config.js',
  'playwright.contract.config.js',
  'playwright.iphone-qa.config.js',
  'service-worker.js'
]);

await rm(outDir, { recursive:true, force:true });
await mkdir(outDir, { recursive:true });

const entries = await readdir(root, { withFileTypes:true });
for (const entry of entries) {
  if (!entry.isFile()) continue;
  if (excluded.has(entry.name)) continue;
  if (environment.name === 'production' && isPrivatePreviewAsset(entry.name)) continue;
  if (!allowedExtensions.has(path.extname(entry.name)) && !entry.name.endsWith('-LICENSE.txt')) continue;
  await cp(path.join(root, entry.name), path.join(outDir, entry.name));
}

await build({
  entryPoints:[path.join(root, 'native-ads-entry.js')],
  outfile:path.join(outDir, 'native-ads.js'),
  bundle:true,
  format:'iife',
  platform:'browser',
  target:['safari15'],
  minify:false,
  sourcemap:false,
  define:{
    __EARNLY_ADMOB_TEST_MODE__: JSON.stringify(process.env.EARNLY_ADMOB_TEST_MODE !== '0'),
    __EARNLY_STUDIO_PREVIEW__: JSON.stringify(studioPreview)
  }
});

console.log('Prepared Earnly native web bundle in www/');

if (internalStudio) await writeFile('www/native-purchases.js',purchaseStub);
else await build({entryPoints:['native-purchases-entry.js'],outfile:'www/native-purchases.js',bundle:true,format:'iife',platform:'browser',target:['safari15']});
await build({entryPoints:['native-share-entry.js'],outfile:'www/native-share.js',bundle:true,format:'iife',platform:'browser',target:['safari15'],minify:true});
await configureNativeEnvironment(outDir, environment.name);
if (studioPreview) await installStudioNativePreview(outDir);
console.log('Native backend: '+environment.name+' ('+environment.project+')');

if (process.env.EARNLY_ALIEN_AR_PREVIEW === '1') {
  await cp(path.join(root,'native/alien-invasion-native.html'),path.join(outDir,'alien-invasion-native.html'));
  await build({entryPoints:['native-alien-ar-entry.js'],outfile:'www/native-alien-ar.js',bundle:true,format:'iife',platform:'browser',target:['safari15'],minify:true});
  const indexPath=path.join(outDir,'index.html');
  let index=await readFile(indexPath,'utf8');
  const entry='<a id="alienARPreviewEntry" href="alien-invasion-native.html" style="position:fixed;z-index:100000;left:16px;right:16px;bottom:calc(env(safe-area-inset-bottom) + 80px);max-width:440px;margin:auto;padding:16px;border-radius:16px;background:#c4ff7a;color:#102719;font:800 16px system-ui;text-align:center;text-decoration:none;box-shadow:0 8px 40px #0008">Play Alien Invasion AR · Native test</a>';
  if(!index.includes('</body>'))throw new Error('Earnly home body missing; AR preview entry not installed.');
  index=index.replace('</body>',entry+'\n</body>');
  await writeFile(indexPath,index);
}

if (process.env.EARNLY_REALMS_PREVIEW === '1' && !internalStudio && !studioPreview) {
  const home = path.join(outDir,'index.html');
  const html = await readFile(home,'utf8');
  if (!html.includes('</body>')) throw Error('Missing native home');
  await writeFile(home,html.replace('</body>','<script defer src="realms-preview.js"></script></body>'));
  await writeFile(path.join(outDir,'realms-preview.js'),`
    const miraButton = document.createElement('button');
    miraButton.textContent = 'Meet Mira · Realms preview';
    miraButton.style.cssText = 'position:fixed;bottom:calc(90px + env(safe-area-inset-bottom));right:16px;background:#85ecff;color:#051b36;border:0;border-radius:24px;padding:16px;font: bold 16px system-ui;z-index:100000';
    miraButton.onclick = async () => {
      try { await window.Capacitor.Plugins.EarnlyRealms.companion(); }
      catch(error) { alert(error.message); }
    };
    document.body.appendChild(miraButton);
  `);
}
