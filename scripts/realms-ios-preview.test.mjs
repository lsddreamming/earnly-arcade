import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {mkdtempSync, mkdirSync,readFileSync,rmSync,writeFileSync,cpSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {checkPreview} from './realms-ios-preview.mjs';

test('Realms sync requires matching preview assets and does not leak into a regular build', t => {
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
  assert.doesNotMatch(read('Info.plist'),/EarnlyRealmsPreview|NSMicrophoneUsageDescription/);
  assert.notEqual(configure('1').status,0);
  write('public/index.html','<script defer src="realms-preview.js"></script>');
  write('public/realms-preview.js','window.Capacitor.Plugins.EarnlyRealms.companion();');
  for(const key of ['EARNLY_STUDIO_PREVIEW','EARNLY_STUDIO_INTERNAL_TESTFLIGHT','EARNLY_ALIEN_AR_PREVIEW']) {
    assert.notEqual(configure('1',{[key]:'1'}).status,0);
  }
  for(let i=0;i<2;i++) {
    const result = configure('1');
    assert.equal(result.status,0,result.stderr);
    checkPreview(app);
  }
  assert.notEqual(configure('0').status,0);
  write('public/index.html','<html></html>');
  assert.throws(()=>checkPreview(app));
  assert.notEqual(configure('1').status,0);
});
