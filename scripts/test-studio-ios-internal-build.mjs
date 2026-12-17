import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import os from 'node:os';
import {internalStudioRequested,internalPreviewConfig,internalBridge,purchaseStub} from './studio-ios-internal-build.mjs';
import {nativeEnvironment} from './native-environment.mjs';

const env={...process.env,EARNLY_BACKEND_ENVIRONMENT:'sandbox',EARNLY_ADMOB_TEST_MODE:'1',EARNLY_STUDIO_PREVIEW:'1',EARNLY_STUDIO_INTERNAL_TESTFLIGHT:'1'};
assert.equal(internalStudioRequested({}),false);
assert.equal(internalStudioRequested({...env,EARNLY_STUDIO_INTERNAL_TESTFLIGHT:'0'}),false);
assert.equal(internalStudioRequested(env),true);
for(const [key,value] of Object.entries({
  EARNLY_BACKEND_ENVIRONMENT:'production',EARNLY_ADMOB_TEST_MODE:'0',
  EARNLY_STUDIO_PREVIEW:'0',EARNLY_STUDIO_INTERNAL_TESTFLIGHT:'true',EARNLY_ALIEN_AR_PREVIEW:'1'
})) assert.throws(()=>internalStudioRequested({...env,[key]:value}));
const source={appId:'com.earnly.arcade',appName:'Earnly Arcade',webDir:'www'};
const prepared=internalPreviewConfig(source);
assert.equal(prepared.appId,source.appId);
assert.equal(prepared.appName,'Earnly Studio QA');
assert.equal(source.appName,'Earnly Arcade');
assert.throws(()=>internalPreviewConfig({...source,appId:'wrong'}));
assert.throws(()=>internalPreviewConfig({...source,server:{url:'https://example.com'}}));
assert.match(internalBridge,/websiteDataStore = \.nonPersistent\(\)/);
assert.match(internalBridge,/isPersistent == false/);
assert.doesNotMatch(internalBridge,/registerPluginInstance|StoreKit/);
const folder=await mkdtemp(path.join(os.tmpdir(),'studio-same-app-qa-'));
const cli=fileURLToPath(new URL('./studio-ios-internal-build.mjs',import.meta.url));
const run=(command,e=env)=>spawnSync(process.execPath,[cli,command],{cwd:folder,env:e,encoding:'utf8'});
const write=async (p,c)=>{const dest=path.join(folder,p);await mkdir(path.dirname(dest),{recursive:true});await writeFile(dest,c);};
try {
  await write('capacitor.config.json',JSON.stringify(source));
  assert.notEqual(run('prepare',{...env,EARNLY_STUDIO_INTERNAL_TESTFLIGHT:'0'}).status,0);
  assert.deepEqual(JSON.parse(await readFile(path.join(folder,'capacitor.config.json'),'utf8')),source);
  const preparedResult=run('prepare');assert.equal(preparedResult.status,0,preparedResult.stderr);
  await write('ios/App/App/capacitor.config.json',JSON.stringify(prepared));
  await write('ios/App/App.xcodeproj/project.pbxproj','PRODUCT_BUNDLE_IDENTIFIER = com.earnly.arcade;');
  await write('ios/App/App/AppDelegate.swift',internalBridge);
  await write('ios/App/App/SceneDelegate.swift','let controller = EarnlyStudioInternalViewController()');
  await write('ios/App/App/Info.plist','<key>GADApplicationIdentifier</key><string>ca-app-pub-3940256099942544~1458002511</string>');
  const sandbox=nativeEnvironment('sandbox'),prod=nativeEnvironment('production');
  const assets={
    'index.html':'<aside id="studioNativeSandboxPreview">SANDBOX · Test account and test coins only</aside>',
    'native-build-environment.json':JSON.stringify({environment:'sandbox',project:sandbox.project,purchaseEnvironment:'Sandbox'}),
    'earnly-studio.html':'<div id="studioTestReward"></div>',
    'earnly-studio.js':'fixture',
    'native-ads.js':'showStudioTestReward;ca-app-pub-3940256099942544/1712485313',
    'cloud.js':sandbox.project,'native-purchases.js':purchaseStub
  };
  for(const [name,body] of Object.entries(assets)) {
    await write('www/'+name,body);await write('ios/App/App/public/'+name,body);
  }
  const good=run('verify');assert.equal(good.status,0,good.stderr);
  await write('ios/App/App/AppDelegate.swift',internalBridge.replace('.nonPersistent()','.default()'));
  assert.notEqual(run('verify').status,0);
  await write('ios/App/App/AppDelegate.swift',internalBridge+'\n// ArcadePurchasesPlugin');
  assert.notEqual(run('verify').status,0);
  await write('ios/App/App/AppDelegate.swift',internalBridge);
  await write('ios/App/App/SceneDelegate.swift','let controller = CAPBridgeViewController()');
  assert.notEqual(run('verify').status,0);
  await write('ios/App/App/SceneDelegate.swift','let controller = EarnlyStudioInternalViewController()');
  await write('www/native-purchases.js','window.EarnlyApplePurchases = registerPlugin("ArcadePurchases");');
  assert.notEqual(run('verify').status,0);
  await write('www/native-purchases.js',purchaseStub);
  await write('www/cloud.js',sandbox.project+' '+prod.project);
  assert.notEqual(run('verify').status,0);
  await write('www/cloud.js',sandbox.project);
  assert.equal(run('verify').status,0);
} finally {await rm(folder,{recursive:true,force:true});}
console.log('PASS: guarded same-app identity, ephemeral data store, disabled native commerce, sandbox-only assets and stale-copy rejection.');
