import {readFile,writeFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {nativeEnvironment} from './native-environment.mjs';

const entryId = 'studioNativeSandboxPreview';
const entry = '<aside id="'+entryId+'" aria-label="Internal Studio testing" style="margin:12px;padding:12px;border:1px solid #8ba9ff;border-radius:12px;background:#182541;color:#fff;font:600 14px system-ui"><a href="earnly-studio.html#library" style="color:#d1e0ff">Open Earnly Studio (sandbox)</a><p style="margin:6px 0 0">Internal test only · no live Studio ads or public generation.</p></aside>';

// Validate before the native builder deletes or writes its output folder.
export function studioNativePreviewRequested(value,backend,testMode) {
  if (value === undefined || value === '0' || value === '') return false;
  if (value !== '1') throw new Error('Invalid EARNLY_STUDIO_PREVIEW value');
  if (backend !== 'sandbox' || testMode !== true) {
    throw new Error('Studio native preview requires the sandbox backend and AdMob test mode');
  }
  return true;
}

export async function installStudioNativePreview(directory) {
  const manifest = JSON.parse(await readFile(path.join(directory,'native-build-environment.json'),'utf8'));
  if (manifest.environment !== 'sandbox' || manifest.project !== nativeEnvironment('sandbox').project ||
      manifest.purchaseEnvironment !== 'Sandbox') throw new Error('Studio preview requires a sandbox bundle');
  for (const file of ['earnly-studio.html','earnly-studio.js','earnly-studio.css','cloud.js','account.html','native-ads.js']) {
    if (!(await stat(path.join(directory,file))).isFile()) throw new Error('Missing Studio preview asset: '+file);
  }
  const indexPath = path.join(directory,'index.html');
  const index = await readFile(indexPath,'utf8');
  if (!/<body(?:\s[^>]*)?>/i.test(index) || index.includes(entryId)) throw new Error('Cannot safely install Studio preview entry');
  await writeFile(indexPath,index.replace(/<body(?:\s[^>]*)?>/i,body=>body+entry));
}
