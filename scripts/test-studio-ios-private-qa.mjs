import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,rm} from 'node:fs/promises';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import os from 'node:os';
import {assertPreviewEnv,previewConfig} from './studio-ios-private-qa.mjs';
import {nativeEnvironment} from './native-environment.mjs';

const env={...process.env,EARNLY_BACKEND_ENVIRONMENT:'sandbox',EARNLY_ADMOB_TEST_MODE:'1',EARNLY_STUDIO_PREVIEW:'1'};
assert.doesNotThrow(()=>assertPreviewEnv(env));
for (const [key,value] of Object.entries({EARNLY_BACKEND_ENVIRONMENT:'production',EARNLY_ADMOB_TEST_MODE:'0',EARNLY_STUDIO_PREVIEW:'0'})) {
  assert.throws(()=>assertPreviewEnv({...env,[key]:value}));
}
const source={appId:'com.earnly.arcade',appName:'Earnly Arcade',webDir:'www'};
assert.equal(previewConfig(source).appId,'com.earnly.arcade.studiopreview');
assert.equal(source.appId,'com.earnly.arcade');
assert.throws(()=>previewConfig({...source,appId:'other'}));
const dir=await mkdtemp(path.join(os.tmpdir(),'studio-private-ios-qa-'));
const cli=fileURLToPath(new URL('./studio-ios-private-qa.mjs',import.meta.url));
const run=(command,e=env)=>spawnSync(process.execPath,[cli,command],{cwd:dir,env:e,encoding:'utf8'});
const write=async (p,c)=>{const dest=path.join(dir,p);await mkdir(path.dirname(dest),{recursive:true});await writeFile(dest,c);};
try {
  await write('capacitor.config.json',JSON.stringify(source));
  assert.notEqual(run('prepare',{...env,EARNLY_ADMOB_TEST_MODE:'0'}).status,0);
  assert.deepEqual(JSON.parse(await readFile(path.join(dir,'capacitor.config.json'),'utf8')),source);
  assert.equal(run('prepare').status,0);
  await write('ios/App/App/capacitor.config.json',JSON.stringify(previewConfig(source)));
  await write('ios/App/App.xcodeproj/project.pbxproj','PRODUCT_BUNDLE_IDENTIFIER = com.earnly.arcade.studiopreview;');
  await write('ios/App/App/Info.plist','<key>GADApplicationIdentifier</key><string>ca-app-pub-3940256099942544~1458002511</string>');
  const sandbox=nativeEnvironment('sandbox'),prod=nativeEnvironment('production');
  const assets={
    'index.html':'<aside id="studioNativeSandboxPreview">SANDBOX · Test account and test coins only</aside>',
    'native-build-environment.json':JSON.stringify({environment:'sandbox',project:sandbox.project,purchaseEnvironment:'Sandbox'}),
    'earnly-studio.html':'<div id="studioTestReward"></div>',
    'earnly-studio.js':'// fixture',
    'native-ads.js':'showStudioTestReward;ca-app-pub-3940256099942544/1712485313',
    'cloud.js':sandbox.project
  };
  for (const [name,body] of Object.entries(assets)) {
    await write('www/'+name,body);await write('ios/App/App/public/'+name,body);
  }
  const valid=run('verify');assert.equal(valid.status,0,valid.stderr);
  await write('ios/App/App/public/earnly-studio.js','// stale copy');
  assert.notEqual(run('verify').status,0);
  await write('ios/App/App/public/earnly-studio.js',assets['earnly-studio.js']);
  await write('www/cloud.js',sandbox.project+' '+prod.project);
  assert.notEqual(run('verify').status,0);
  await write('www/cloud.js',assets['cloud.js']);
  await write('ios/App/App.xcodeproj/project.pbxproj','PRODUCT_BUNDLE_IDENTIFIER = com.earnly.arcade;');
  assert.notEqual(run('verify').status,0);
} finally {await rm(dir,{recursive:true,force:true});}
console.log('PASS: isolated private device QA guards, exact copied assets and production contamination detection.');
