import assert from 'node:assert/strict';
import {mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import os from 'node:os';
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
