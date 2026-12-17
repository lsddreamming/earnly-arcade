import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import os from 'node:os';
import {runInNewContext} from 'node:vm';
import path from 'node:path';
import {studioNativePreviewRequested,installStudioNativePreview} from './native-studio-preview.mjs';
import {nativeEnvironment} from './native-environment.mjs';
import {isPrivatePreviewAsset} from './private-preview-assets.mjs';

assert.equal(studioNativePreviewRequested(undefined,'production',false),false);
assert.equal(studioNativePreviewRequested('0','sandbox',true),false);
assert.equal(studioNativePreviewRequested('1','sandbox',true),true);
assert.throws(()=>studioNativePreviewRequested('1','production',true),/sandbox/);
assert.throws(()=>studioNativePreviewRequested('1','sandbox',false),/test mode/);
assert.throws(()=>studioNativePreviewRequested('true','sandbox',true),/Invalid/);
for(const file of ['earnly-studio.html','earnly-studio.js','earnly-studio.css','earnly-studio-admin.html']) {
  assert.equal(isPrivatePreviewAsset(file),true);
}

const directory = await mkdtemp(path.join(os.tmpdir(),'studio-native-preview-'));
try {
  const index = '<html><body class="arcade"><main>Arcade</main></body></html>';
  await writeFile(path.join(directory,'index.html'),index);
  const manifest = path.join(directory,'native-build-environment.json');
  const setManifest = env => writeFile(manifest,JSON.stringify({environment:env,project:nativeEnvironment(env).project,purchaseEnvironment:env==='sandbox'?'Sandbox':'Production'}));
  await setManifest('production');
  await assert.rejects(installStudioNativePreview(directory),/sandbox bundle/);
  assert.equal(await readFile(path.join(directory,'index.html'),'utf8'),index);
  await setManifest('sandbox');
  await assert.rejects(installStudioNativePreview(directory),/ENOENT/);
  assert.equal(await readFile(path.join(directory,'index.html'),'utf8'),index);
  for (const file of ['earnly-studio.html','earnly-studio.js','earnly-studio.css','cloud.js','account.html','native-ads.js']) {
    await writeFile(path.join(directory,file),'fixture');
  }
  await installStudioNativePreview(directory);
  const result = await readFile(path.join(directory,'index.html'),'utf8');
  assert.match(result,/id="studioNativeSandboxPreview"/);
  assert.match(result,/href="earnly-studio\.html#library"/);
  assert.match(result,/class="arcade"/);
  await assert.rejects(installStudioNativePreview(directory),/Cannot safely install/);
  assert.equal(await readFile(path.join(directory,'index.html'),'utf8'),result);
} finally {
  await rm(directory,{recursive:true,force:true});
}
console.log('PASS: native Studio preview is opt-in, sandbox/test-only, requires full assets and cannot modify a production bundle.');

const nativeSource = (await readFile(new URL('../native-ads-entry.js',import.meta.url),'utf8')).replace(/^import .*;\r?\n/gm,'');
function demoFixture({test=true,preview=true,native=true,complete=true}={}) {
  const loads=[];
  let consentCalls=0;
  const events = {Rewarded:'rewarded',Dismissed:'dismissed',FailedToShow:'failed'};
  const listeners = new Map();
  const window = {dispatchEvent(){},EarnlyCloud:{adBonus(){throw Error('Unexpected server ticket');}}};
  runInNewContext(nativeSource,{
    window,CustomEvent:class {},__EARNLY_ADMOB_TEST_MODE__:test,__EARNLY_STUDIO_PREVIEW__:preview,
    Capacitor:{isNativePlatform:()=>native,getPlatform:()=> 'ios'},
    MaxAdContentRating:{ParentalGuidance:'PG'},AdmobConsentStatus:{REQUIRED:'required'},RewardAdPluginEvents:events,
    AdMob:{
      trackingAuthorizationStatus:async()=>({status:'denied'}),initialize:async()=>{},
      requestConsentInfo:async()=>{consentCalls++;return {canRequestAds:true};},
      prepareRewardVideoAd:async options=>{loads.push(options);return {adUnitId:options.adId};},
      addListener:async (event,handler)=>{listeners.set(event,handler);return {remove:()=>listeners.delete(event)};},
      showRewardVideoAd:()=>{if (complete) listeners.get(events.Rewarded)?.({amount:1,type:'demo'});listeners.get(events.Dismissed)?.();return new Promise(()=>{});}
    }
  });
  return {ads:window.EarnlyNativeAds,loads,consentCalls:()=>consentCalls};
}
for (const options of [{test:false},{preview:false},{native:false}]) {
  const f = demoFixture(options);
  assert.equal((await f.ads.showStudioTestReward()).presented,false);
  assert.equal(f.loads.length,0);
  assert.equal(f.consentCalls(),0);
}
for (const complete of [true,false]) {
  const f = demoFixture({complete});
  const result = await f.ads.showStudioTestReward();
  assert.equal(result.presented,true);
  assert.equal(result.completed,complete);
  assert.equal(result.testMode,true);
  assert.equal(f.loads.length,1);
  assert.equal(f.loads[0].adId,'ca-app-pub-3940256099942544/1712485313');
  assert.equal(f.loads[0].isTesting,true);
  assert.equal(f.loads[0].npa,true);
  assert.equal('ssv' in f.loads[0],false);
  assert.equal((await f.ads.showStudioReward({adUnit:'ca-app-pub-8864401806510610/1234567890',ticket:'00000000-0000-4000-8000-000000000001'})).presented,false);
  assert.equal(f.loads.length,1);
}
console.log('PASS: native Studio demo reward is preview/test/iOS-only, dismisses safely, and cannot request a signed reward or load live inventory.');
