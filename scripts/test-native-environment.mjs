import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {configureNativeEnvironment,nativeEnvironment} from './native-environment.mjs';

test('unknown environment fails closed instead of silently selecting production',()=>{
  assert.throws(()=>nativeEnvironment('sandboox'),/Unknown/);
});
test('sandbox isolates auth, purchases, avatars, plays and game networking together',async()=>{
  const dir=await mkdtemp(path.join(tmpdir(),'earnly-environment-'));
  try {
    const names=['cloud.js','coin-shop.js','paid-plays.js','avatar-config.js','cosmetic-ui.js','crystal-command-network.js'];
    for(const name of names) await writeFile(path.join(dir,name),await readFile(new URL('../'+name,import.meta.url)));
    await writeFile(path.join(dir,'index.html'),'<body class="app">App</body>');
    await configureNativeEnvironment(dir,'sandbox');
    for(const name of names){
      const source=await readFile(path.join(dir,name),'utf8');
      assert.ok(source.includes('wphqfogbnpdsfkquvdsu'),name);
      assert.ok(!source.includes('zdwziebtbpuolusztede'),name);
      assert.ok(!source.includes('sb_publishable_wnizO81RYGI9LRO2R0Exgg_53T55AxZ'),name);
    }
    assert.match(await readFile(path.join(dir,'index.html'),'utf8'),/SANDBOX/);
    assert.equal(JSON.parse(await readFile(path.join(dir,'native-build-environment.json'))).purchaseEnvironment,'Sandbox');
  } finally {await rm(dir,{recursive:true,force:true});}
});
test('production remains unchanged and has no sandbox banner',async()=>{
  const dir=await mkdtemp(path.join(tmpdir(),'earnly-production-'));
  try {
    const source='<body>https://zdwziebtbpuolusztede.supabase.co</body>';
    await writeFile(path.join(dir,'index.html'),source);
    await configureNativeEnvironment(dir,'production');
    assert.equal(await readFile(path.join(dir,'index.html'),'utf8'),source);
  } finally {await rm(dir,{recursive:true,force:true});}
});

test('Studio and Realms preview routes and assets are excluded from public release copies',async()=>{
  const {isPrivatePreviewAsset,removePrivatePreviewAssets} = await import('./private-preview-assets.mjs');
  const retired = [
    'earnly-studio.html','earnly-studio-admin.html','earnly-studio.js','earnly-studio.css',
    'earnly-studio-admin.js','earnly-studio-billing.js','studio-ready-notice.js',
    'studio-layout.css','studio-departments.webp','studio-reef-study.mp4',
    'earnly-realms.html','realms.js','realms-camera.js','realms-vision.js','realms-sofa.usdz'
  ];
  const keep = ['index.html','games.html','avatar-studio.js','empire-studio.js'];
  const dir = await mkdtemp(path.join(tmpdir(),'earnly-public-assets-'));
  try {
    for (const name of [...retired,...keep]) await writeFile(path.join(dir,name),name);
    for (const name of retired) assert.equal(isPrivatePreviewAsset(name),true,name);
    for (const name of keep) assert.equal(isPrivatePreviewAsset(name),false,name);
    await removePrivatePreviewAssets(dir);
    for (const name of retired) await assert.rejects(readFile(path.join(dir,name)),{code:'ENOENT'});
    for (const name of keep) assert.equal(await readFile(path.join(dir,name),'utf8'),name);
    for (const prefix of ['','www/']) {
      for (const page of ['index.html','games.html']) {
        const source = await readFile(new URL('../'+prefix+page,import.meta.url),'utf8');
        assert.doesNotMatch(source,/earnly-studio\.html|studioPreviewEntry|gamesStudioEntry|earnly-realms\.html/i);
      }
    }
  } finally {await rm(dir,{recursive:true,force:true});}
});
