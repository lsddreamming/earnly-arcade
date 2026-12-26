import {runInNewContext} from 'node:vm';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, mkdirSync,readFileSync,rmSync,writeFileSync,cpSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {installRealmsLaunchers} from './realms-launch.mjs';
import {checkPreview} from './realms-ios-preview.mjs';

test('Realms sync requires matching preview assets and does not leak into a regular build', async t => {
  const root = mkdtempSync(join(tmpdir(),'mira-qa-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const app = join(root,'ios/App/App');
  const write = (name,text) => writeFileSync(join(app,name),text);
  const read = name => readFileSync(join(app,name),'utf8');
  mkdirSync(join(app,'public'),{recursive:true});
  mkdirSync(join(app,'Assets.xcassets/AppIcon.appiconset'),{recursive:true});
  mkdirSync(join(root,'ios/App/App.xcodeproj'),{recursive:true});
  mkdirSync(join(root,'native'));
  for(const name of ['ArcadePurchases.swift','EarnlyRealms.swift']) {
    cpSync(new URL('../native/'+name,import.meta.url),join(root,'native',name));
  }
  writeFileSync(join(root,'ios-icon-1024.png'),'fixture');
  write('../App.xcodeproj/project.pbxproj','MARKETING_VERSION = 1; CURRENT_PROJECT_VERSION = 1;');
  write('AppDelegate.swift','import UIKit');
  write('SceneDelegate.swift','let root = CAPBridgeViewController()');
  write('Info.plist','<plist>\n<dict>\n</dict>\n</plist>');
  const configure = (flag,other={}) => spawnSync(process.execPath,[fileURLToPath(new URL('./configure-ios.mjs',import.meta.url))],{
    cwd:root,encoding:'utf8',env:{PATH:process.env.PATH,EARNLY_REALMS_PREVIEW:flag,...other}
  });
  assert.equal(configure('0').status,0);
  const regularPlist = read('Info.plist');
  // Apple validates linked voice APIs even when the private preview is disabled.
  // Usage descriptions are required metadata, not a grant of permissions.
  assert.doesNotMatch(regularPlist,/EarnlyRealmsPreview/);
  for (const key of ['NSMicrophoneUsageDescription','NSSpeechRecognitionUsageDescription']) {
    assert.equal(regularPlist.split('<key>'+key+'</key>').length,2,'Missing or duplicate '+key);
    assert.match(regularPlist,new RegExp('<key>'+key+'</key>\\s*<string>[^<]*Realms voice features[^<]*</string>'));
  }
  for (const asset of ['realms-preview.js','realms-mira-face.jpg']) {
    assert.equal(existsSync(join(app,'public',asset)),false,'Private preview asset leaked: '+asset);
  }
  // The native bridge must reject a regular app before asking for camera access,
  // even though the required voice purpose strings are now present.
  const regularDelegate = read('AppDelegate.swift');
  assert.match(regularDelegate,/func companion\(_ call: CAPPluginCall\)[\s\S]*?guard Bundle\.main\.object\(forInfoDictionaryKey: "EarnlyRealmsPreview"\) as\? Bool == true,[\s\S]*?else \{\s*call\.reject\("Realms preview unavailable\."\); return\s*\}[\s\S]*?AVCaptureDevice\.requestAccess/);
  assert.notEqual(configure('1').status,0);
  const catalog = readFileSync(new URL('../apps.html',import.meta.url),'utf8');
  assert.doesNotMatch(catalog,/meetMira|realms-preview\.js|EarnlyRealms/);
  assert.match(catalog,/id="available-apps-title"[\s\S]*?<h3>Earnly Realms<\/h3>[\s\S]*?href="mira\.html"/);
  write('public/index.html','<body></body>');
  write('public/apps.html',catalog);
  const directory = join(app,'public');
  await installRealmsLaunchers(directory);
  await assert.rejects(installRealmsLaunchers(directory),/ambiguous/);
  const apps = read('public/apps.html');
  assert.match(apps,/id="available-apps-title"[^>]*>[^<]*<\/h2>\s*<article class="apps-card apps-realms">/);
  assert.equal(apps.split('<h3>Earnly Realms</h3>').length,2);
  assert.doesNotMatch(apps,/href="mira\.html"/);
  const withoutCard = page => page.replace(/<article class="apps-card apps-realms">[\s\S]*?<\/article>/,'').replace(/>\s+</g,'><');
  assert.equal(withoutCard(apps.replace('<script defer src="realms-preview.js"></script>','')),withoutCard(catalog));
  for(const key of ['EARNLY_STUDIO_PREVIEW','EARNLY_STUDIO_INTERNAL_TESTFLIGHT','EARNLY_ALIEN_AR_PREVIEW']) {
    assert.notEqual(configure('1',{[key]:'1'}).status,0);
  }
  for(let i=0;i<2;i++) {
    const result = configure('1');
    assert.equal(result.status,0,result.stderr);
    checkPreview(app);
  }
  assert.notEqual(configure('0').status,0);
  write('public/realms-mira-face.jpg','substitution');
  assert.throws(()=>checkPreview(app),/Unexpected Mira portrait/);
  rmSync(join(app,'public/realms-mira-face.jpg'));
  assert.throws(()=>checkPreview(app),/ENOENT/);
  write('public/realms-mira-face.jpg',readFileSync(new URL('../native/MiraFace.jpg',import.meta.url)));
  checkPreview(app);
  write('public/apps.html',catalog);
  assert.throws(()=>checkPreview(app));
  write('public/apps.html',apps);
  write('public/index.html','<html></html>');
  assert.throws(()=>checkPreview(app));
  assert.notEqual(configure('1').status,0);
});

test('Meet Mira opens only on tap, ignores repeat taps and recovers after denial', async t => {
  const root = mkdtempSync(join(tmpdir(),'mira-launch-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  for (const name of ['index.html','apps.html']) {
    cpSync(new URL('../'+name,import.meta.url),join(root,name));
  }
  await installRealmsLaunchers(root);
  let tap, failure, finish, calls = 0;
  const button = {addEventListener(event,listener) {
    assert.equal(event,'click');
    tap = listener;
  }};
  const window = {};
  runInNewContext(readFileSync(join(root,'realms-preview.js'),'utf8'),{
    document:{getElementById(id) {assert.equal(id,'meetMira'); return button;}},
    window, alert: message => {failure = message;}
  });
  assert.equal(failure,undefined);
  await tap();
  assert.match(failure,/iPhone preview/);
  const plugin = {companion: async () => {throw new Error('Check camera access in Settings.');}};
  window.Capacitor = {Plugins:{EarnlyRealms:plugin}};
  await tap();
  assert.equal(failure,'Check camera access in Settings.');
  assert.equal(button.disabled,false);
  plugin.companion = () => new Promise(resolve => {calls++; finish = resolve;});
  const opened = tap();
  assert.equal(button.disabled,true);
  await tap();
  assert.equal(calls,1);
  finish();
  await opened;
  assert.equal(button.disabled,false);
});
