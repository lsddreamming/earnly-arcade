import assert from 'node:assert/strict';
import {readFile,writeFile,readdir} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {nativeEnvironment} from './native-environment.mjs';

const ID = 'com.earnly.arcade.studiopreview';
const NAME = 'Earnly Studio Preview';
const LIVE_ID = 'com.earnly.arcade';
const sandbox = nativeEnvironment('sandbox');
const production = nativeEnvironment('production');

export function assertPreviewEnv(env) {
  assert.equal(env.EARNLY_BACKEND_ENVIRONMENT,'sandbox','Sandbox backend required');
  assert.equal(env.EARNLY_ADMOB_TEST_MODE,'1','Explicit demo ads required');
  assert.equal(env.EARNLY_STUDIO_PREVIEW,'1','Explicit Studio preview required');
}
export function previewConfig(config) {
  assert.equal(config.appId,LIVE_ID,'Unexpected source bundle identifier');
  assert.equal(config.webDir,'www','Unexpected web directory');
  return {...config,appId:ID,appName:NAME};
}
export async function verifyBundle(directory) {
  const manifest = JSON.parse(await readFile(path.join(directory,'native-build-environment.json'),'utf8'));
  assert.equal(manifest.environment,'sandbox');
  assert.equal(manifest.project,sandbox.project);
  assert.equal(manifest.purchaseEnvironment,'Sandbox');
  const index = await readFile(path.join(directory,'index.html'),'utf8');
  assert.match(index,/id="studioNativeSandboxPreview"/);
  assert.match(index,/SANDBOX · Test account and test coins only/);
  const studio = await readFile(path.join(directory,'earnly-studio.html'),'utf8');
  assert.match(studio,/id="studioTestReward"/);
  const ads = await readFile(path.join(directory,'native-ads.js'),'utf8');
  assert.match(ads,/showStudioTestReward/);
  assert.ok(ads.includes('ca-app-pub-3940256099942544/1712485313'));
  const cloud = await readFile(path.join(directory,'cloud.js'),'utf8');
  assert.ok(cloud.includes(sandbox.project),'Sandbox cloud project required');
  for (const file of (await readdir(directory)).filter(name=>/\.(js|html|json|webmanifest)$/.test(name))) {
    const source = await readFile(path.join(directory,file),'utf8');
    assert.ok(!source.includes(production.project)&&!source.includes(production.key),'Production backend reference: '+file);
  }
}
async function verify() {
  const config = JSON.parse(await readFile('capacitor.config.json','utf8'));
  assert.equal(config.appId,ID); assert.equal(config.appName,NAME);
  const copiedConfig = JSON.parse(await readFile('ios/App/App/capacitor.config.json','utf8'));
  assert.equal(copiedConfig.appId,ID);
  const project = await readFile('ios/App/App.xcodeproj/project.pbxproj','utf8');
  const ids = [...project.matchAll(/PRODUCT_BUNDLE_IDENTIFIER\s*=\s*"?([^";\s]+)"?\s*;/g)].map(match=>match[1]);
  assert.ok(ids.length>0&&ids.every(value=>value===ID),'iOS project must use only the preview bundle ID');
  const plist = await readFile('ios/App/App/Info.plist','utf8');
  assert.match(plist,/<key>GADApplicationIdentifier<\/key>\s*<string>ca-app-pub-3940256099942544~1458002511<\/string>/);
  const nativeDir = 'ios/App/App/public';
  await verifyBundle('www'); await verifyBundle(nativeDir);
  for (const file of ['index.html','native-build-environment.json','earnly-studio.html','earnly-studio.js','native-ads.js','cloud.js']) {
    assert.ok((await readFile(path.join('www',file))).equals(await readFile(path.join(nativeDir,file))), 'Copied native asset differs: '+file);
  }
  console.log('PASS: isolated sandbox iOS preview identity, demo ad and exact native copies verified.');
}
const command = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url) ? process.argv[2] : undefined;
if (command === 'prepare' || command === 'verify') {
  assertPreviewEnv(process.env);
  if (command === 'prepare') {
    const config = JSON.parse(await readFile('capacitor.config.json','utf8'));
    await writeFile('capacitor.config.json',JSON.stringify(previewConfig(config),null,2)+'\n');
    console.log('Set isolated preview identity in this QA checkout. Do not commit the generated config.');
  } else await verify();
} else if (command) throw new Error('Unknown private iOS QA command');
