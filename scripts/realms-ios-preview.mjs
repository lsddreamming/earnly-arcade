// Local device preparation only. No signing, archiving, distribution or uploads.
// Run from a dedicated clean checkout after npm ci: node scripts/realms-ios-preview.mjs
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {existsSync,readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {assertRealmsLaunchers} from './realms-launch.mjs';

export function checkPreview(directory='ios/App/App') {
  const read = file => readFileSync(resolve(directory,file),'utf8');
  const plist = read('Info.plist');
  for (const key of ['NSCameraUsageDescription','NSMicrophoneUsageDescription','NSSpeechRecognitionUsageDescription']) {
    assert.equal(plist.split('<key>'+key+'</key>').length,2,'Missing or duplicate '+key);
    assert.match(plist,new RegExp('<key>'+key+'</key>\\s*<string>[^<]*(Mira|Realms)'));
  }
  assert.match(plist,/<key>EarnlyRealmsPreview<\/key>\s*<true\s*\/>/);
  assert.match(plist,/<key>ITSAppUsesNonExemptEncryption<\/key>\s*<false\s*\/>/);
  const portrait = readFileSync(resolve(directory,'public/realms-mira-face.jpg'));
  assert.ok(portrait.equals(readFileSync(new URL('../native/MiraFace.jpg',import.meta.url))),
    'Unexpected Mira portrait in iPhone preview');
  const home = read('public/index.html');
  const apps = read('public/apps.html');
  assertRealmsLaunchers(home, apps, read('public/realms-preview.js'));
  assert.match(apps,/<h3>Earnly Realms<\/h3>/);
  const companion = read('public/mira.html');
  const resources = [...companion.matchAll(/<(?:link|script)\b[^>]*?\b(?:src|href)="(mira-[\w-]+\.(?:js|css))(?:\?[^"]*)?"/g)]
    .map(match => match[1]);
  for (const required of ['mira-home.js','mira-mind.js','mira-room.js','mira-calls.js','mira-dialogue.js','mira-state.js']) {
    assert.ok(resources.includes(required),'Stale companion page missing '+required);
  }
  for (const name of resources) assert.ok(read('public/'+name).trim(),'Empty companion asset: '+name);
  assert.match(read('SceneDelegate.swift'),/= EarnlyBridgeViewController\(\)/);
  const source = read('AppDelegate.swift');
  assert.equal(source.split('registerPluginInstance(EarnlyRealmsPlugin())').length,2);
  assert.doesNotMatch(source,/EarnlyStudioInternalViewController/);
  for (const feature of ['RoomCaptureSession(arSession:', 'LanguageModelSession(instructions:',
    'session.respond(to:', 'req.requiresOnDeviceRecognition = true', 'cameraContext(', 'func wander(',
    'func localReply(', 'func reminders(']) {
    assert.ok(source.includes(feature),'Missing '+feature);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  assert.equal(process.platform,'darwin','Requires macOS with Xcode and iOS 26 SDK');
  const env = {...process.env,EARNLY_REALMS_PREVIEW:'1',EARNLY_ADMOB_TEST_MODE:'1'};
  for (const key of ['EARNLY_STUDIO_PREVIEW','EARNLY_STUDIO_INTERNAL_TESTFLIGHT','EARNLY_ALIEN_AR_PREVIEW']) {
    assert.ok(!env[key] || env[key]==='0','Conflicting preview: '+key);
  }
  const sdk = execFileSync('xcrun',['--sdk','iphoneos','--show-sdk-version'],{encoding:'utf8'}).trim();
  assert.ok(Number.parseInt(sdk,10)>=26,'Need iOS 26 SDK for FoundationModels');
  const run = (program,args) => execFileSync(program,args,{env,stdio:'inherit'});
  run('xcodebuild',['-version']);
  run(process.execPath,['--test','scripts/realms-ios-preview.test.mjs','scripts/realms-route.test.mjs','scripts/realms-activity.test.mjs','tests/mira-native.test.cjs']);
  run('npm',['run',existsSync('ios/App/App.xcodeproj')?'native:ios:sync':'native:ios:generate']);
  checkPreview();
  run('plutil',['-lint','ios/App/App/Info.plist']);
  run('xcodebuild',['-project','ios/App/App.xcodeproj','-scheme','App','-configuration','Debug',
    '-sdk','iphoneos','-destination','generic/platform=iOS','CODE_SIGNING_ALLOWED=NO','build']);
  console.log('Unsigned preview built. Physical iPhone checks remain required.');
}
