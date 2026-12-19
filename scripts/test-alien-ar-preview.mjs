import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,mkdir,writeFile,readFile,cp,symlink,rm,access,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {installAlienARPreview} from './install-alien-ar-preview.mjs';

const repo=fileURLToPath(new URL('../',import.meta.url));
async function fixture(t){
  const root=await mkdtemp(path.join(tmpdir(),'earnly-ar-'));
  t.after(()=>rm(root,{recursive:true,force:true}));
  await mkdir(path.join(root,'ios/App/App'),{recursive:true});
  await cp(path.join(repo,'native'),path.join(root,'native'),{recursive:true,filter:source=>!/(DerivedData|\.build|\.xcodeproj|__pycache__|\.wav$)/.test(source)});
  await writeFile(path.join(root,'ios/App/App/AppDelegate.swift'),'import UIKit\n@main class AppDelegate {}\n'+await readFile(path.join(repo,'native/ArcadePurchases.swift'),'utf8'));
  await writeFile(path.join(root,'ios/App/App/Info.plist'),'<plist version="1.0"><dict><key>CFBundleIdentifier</key><string>com.earnly.arcade</string><key>ITSAppUsesNonExemptEncryption</key><false/><key>Unrelated</key><dict><key>keep</key><true/></dict></dict></plist>');
  return {root,read:p=>readFile(path.join(root,p),'utf8')};
}

test('native portal editor always exposes a start-game action after placement',async()=>{
  const source=await readFile(path.join(repo,'native/AlienInvasionAR/Sources/GameViewController.swift'),'utf8');
  assert.match(source,/style\(startButton,"START GAME · 3 WAVES",#selector\(startGameFromPlacement\)\)/);
  assert.match(source,/\[setup,combat,editControls,depthControls,startButton\]/,'start is in the persistent bottom controls, not only the popup');
  assert.match(source,/startButton\.isHidden = phase != "scan" \|\| world\.entrances\.isEmpty/);
  assert.match(source,/startButton\.isEnabled = canStart/);
  assert.match(source,/portalPlacements\.count == world\.entrances\.count && portalPlacements\.values\.allSatisfy/);
  assert.match(source,/private func refreshPortalEditor\(\) \{\s*refreshStartButton\(\)/);
  assert.match(source,/private func showReady\(\) \{\s*refreshStartButton\(\)/);
  assert.match(source,/@objc private func startGameFromPlacement\(\) \{\s*guard phase == "scan" else \{ return \}\s*startCombat\(test:false\)/);
  assert.match(source,/editControls\.isHidden=true; depthControls\.isHidden=true; startButton\.isHidden=true/,'start disappears during combat');
});

test('embedding is repeatable and preserves the existing app, StoreKit and plist',async t=>{
  const f=await fixture(t);
  await installAlienARPreview(f.root);
  const first=await f.read('ios/App/App/AppDelegate.swift');
  await installAlienARPreview(f.root);
  assert.equal(await f.read('ios/App/App/AppDelegate.swift'),first);
  assert.equal(first.match(/@main/g).length,1,'do not embed a second application');
  assert.ok(first.includes(await f.read('native/AlienInvasionAR/Sources/AlienVisuals.swift')), 'package the complete alien and weapon renderer');
  assert.ok(first.includes(await f.read('native/AlienInvasionAR/Sources/AlienAudio.swift')), 'package the native sound lifecycle');
  assert.equal(first.match(/registerPluginInstance\(ArcadePurchasesPlugin\(\)\)/g).length,1);
  assert.equal(first.match(/registerPluginInstance\(AlienInvasionPlugin\(\)\)/g).length,1);
  const parsed=spawnSync('python3',['-c','import plistlib,json,sys; print(json.dumps(plistlib.load(open(sys.argv[1],"rb"))))',path.join(f.root,'ios/App/App/Info.plist')],{encoding:'utf8'});
  assert.equal(parsed.status,0,parsed.stderr);
  const plist=JSON.parse(parsed.stdout);
  assert.equal(plist.CFBundleIdentifier,'com.earnly.arcade');
  assert.equal(plist.ITSAppUsesNonExemptEncryption,false);
  assert.deepEqual(plist.Unrelated,{keep:true});
  assert.match(plist.NSCameraUsageDescription,/stays on your device/);
  const wav=await readFile(path.join(f.root,'ios/App/App/public/alien-ar-zap.wav'));
  assert.equal(wav.toString('ascii',0,4),'RIFF');
  assert.equal(wav.readUInt32LE(4),wav.length-8);
  const signatures=new Set();
  for(const name of ['plasma','zapper','charge','breach','wave','reload']) {
    const cue=await readFile(path.join(f.root,`ios/App/App/public/alien-ar-${name}.wav`));
    assert.equal(cue.toString('ascii',0,4),'RIFF');
    assert.equal(cue.readUInt32LE(4),cue.length-8);
    assert.equal(cue.readUInt16LE(22),1,'mono positional audio');
    assert.equal(cue.readUInt32LE(24),22050);
    assert.ok(cue.length>4000 && cue.length<60000,'short, bounded PCM cue');
    signatures.add(cue.toString('base64'));
  }
  assert.equal(signatures.size,6,'weapons, charge, breach, wave and reload are distinct');
});

test('missing bridge or invalid plist fails before changing generated source',async t=>{
  const f=await fixture(t);
  await writeFile(path.join(f.root,'ios/App/App/AppDelegate.swift'),'import UIKit\n');
  await assert.rejects(installAlienARPreview(f.root),/registration point missing/);
  assert.equal(await f.read('ios/App/App/AppDelegate.swift'),'import UIKit\n');
  await writeFile(path.join(f.root,'ios/App/App/AppDelegate.swift'),'bridge?.registerPluginInstance(ArcadePurchasesPlugin())');
  await writeFile(path.join(f.root,'ios/App/App/Info.plist'),'invalid');
  await assert.rejects(installAlienARPreview(f.root),/Invalid application plist/);
  assert.equal(await f.read('ios/App/App/AppDelegate.swift'),'bridge?.registerPluginInstance(ArcadePurchasesPlugin())');
});

test('both iPhone packages contain the same bounded, distinct mono sound bank',async t=>{
  const f=await fixture(t);
  await installAlienARPreview(f.root);
  const standalone=path.join(f.root,'native/AlienInvasionAR');
  const run=spawnSync('python3',[path.join(standalone,'generate-project.py')],{encoding:'utf8'});
  assert.equal(run.status,0,run.stderr);
  const names=['plasma','zapper','charge','breach','zap','laser','hit','pop','portal','reload','ready','switch','wave','win','lose','runner','armor','brute','flyer','hurt','empty'];
  const bundled=await readdir(path.join(f.root,'ios/App/App/public'));
  assert.deepEqual(bundled.sort(),names.map(n=>`alien-ar-${n}.wav`).sort());
  const project=await readFile(path.join(standalone,'AlienInvasionAR.xcodeproj/project.pbxproj'),'utf8');
  const unique=new Set(); let total=0;
  for(const name of names){
    const wav=await readFile(path.join(f.root,`ios/App/App/public/alien-ar-${name}.wav`));
    assert.deepEqual(wav,await readFile(path.join(standalone,`${name}.wav`)),`${name}: packages differ`);
    assert.ok(project.includes(`path = "${name}.wav"`),`${name}: absent from standalone resources`);
    assert.equal(wav.toString('ascii',0,4),'RIFF');
    assert.equal(wav.readUInt32LE(4),wav.length-8);
    assert.equal(wav.readUInt16LE(22),1,'mono positional audio');
    assert.equal(wav.readUInt32LE(24),22050);
    assert.equal(wav.readUInt16LE(34),16);
    assert.equal(wav.readUInt32LE(40),wav.length-44);
    assert.ok(wav.length>2000 && wav.length<=44144,'each cue under one second');
    let peak=0,energy=0;
    for(let i=44;i<wav.length;i+=2){const sample=wav.readInt16LE(i);peak=Math.max(peak,Math.abs(sample));energy+=sample*sample;}
    assert.ok(peak<16000 && peak>1000,`${name}: clipping or silence`);
    assert.ok(Math.sqrt(energy/((wav.length-44)/2))>200,`${name}: inaudible signal`);
    assert.equal(wav.readInt16LE(44),0,'soft attack');
    assert.equal(wav.readInt16LE(wav.length-2),0,'soft release');
    unique.add(wav.toString('base64'));total+=wav.length;
  }
  assert.equal(unique.size,names.length,'events must have distinct sounds');
  assert.ok(total<400000,'keep the entire sound bank below 400 KB');
});

test('only a selected preview packages the launcher; rebuilding normally removes it',async t=>{
  const f=await fixture(t);
  await symlink(path.join(repo,'node_modules'),path.join(f.root,'node_modules'),'dir');
  const original='<html><body><a href="games.html">Existing games</a></body></html>';
  await writeFile(path.join(f.root,'index.html'),original);
  for(const file of ['native-ads-entry.js','native-purchases-entry.js','native-share-entry.js'])await writeFile(path.join(f.root,file),'window.existingEarnlyFeature=true;');
  await cp(path.join(repo,'native-alien-ar-entry.js'),path.join(f.root,'native-alien-ar-entry.js'));
  await cp(path.join(repo,'native-sleep-entry.js'),path.join(f.root,'native-sleep-entry.js'));
  for(const flag of ['0','1','0']){
    const run=spawnSync(process.execPath,[path.join(repo,'scripts/build-native-web.mjs')],{cwd:f.root,encoding:'utf8',env:{...process.env,EARNLY_ALIEN_AR_PREVIEW:flag,EARNLY_BACKEND_ENVIRONMENT:'production'}});
    assert.equal(run.status,0,run.stderr);
    assert.equal(await f.read('index.html'),original);
    assert.match(await f.read('www/native-sleep.js'),/EarnlySleep/,'Sleep bridge remains in normal and AR preview builds');
    const built=await f.read('www/index.html');
    if(flag==='1'){
      assert.match(built,/alienARPreviewEntry/);
      assert.match(built,/Existing games/);
      assert.match(await f.read('www/alien-invasion-native.html'),/native-alien-ar.js/);
      assert.match(await f.read('www/native-alien-ar.js'),/AlienInvasion/);
    }else{
      assert.equal(built,original);
      await assert.rejects(access(path.join(f.root,'www/alien-invasion-native.html')));
      await assert.rejects(access(path.join(f.root,'www/native-alien-ar.js')));
    }
  }
});

test('AR upload gate requires a successful integrated app build on the approved main commit',async()=>{
  const workflow=await readFile(path.join(repo,'.github/workflows/ios-v1-13-testflight.yml'),'utf8');
  const section=workflow.split('\n  preview-gate:')[1].split('\n  archive:')[0];
  const script=section.split('          script: |\n')[1].trimEnd().split('\n').map(line=>line.slice(12)).join('\n');
  const execute=new (Object.getPrototypeOf(async function(){}).constructor)('github','context',script);
  async function run({ref='refs/heads/main',event='push',runConclusion='success',jobs=[{name:'earnly-integrated-game',conclusion:'success'}]}={}){
    const github={rest:{actions:{
      listWorkflowRunsForRepo:async args=>{assert.equal(args.head_sha,'candidate');return {data:{workflow_runs:[{id:1,path:'.github/workflows/alien-invasion-ar.yml',head_branch:'main',event,status:'completed',conclusion:runConclusion}]}};},
      listJobsForWorkflowRun:async()=>({data:{jobs}})
    }}};
    await execute(github,{ref,sha:'candidate',repo:{owner:'owner',repo:'repo'}});
  }
  await run();
  await assert.rejects(run({ref:'refs/heads/feature'}),/approved main/);
  await assert.rejects(run({event:'pull_request'}),/before uploading/);
  await assert.rejects(run({runConclusion:'failure'}),/before uploading/);
  await assert.rejects(run({jobs:[{name:'earnly-integrated-game',conclusion:'skipped'}]}),/has not compiled/);
  await assert.rejects(run({jobs:[]}),/has not compiled/);
});
