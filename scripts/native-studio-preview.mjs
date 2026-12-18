import {readFile,writeFile,stat} from 'node:fs/promises';
import path from 'node:path';
import {nativeEnvironment} from './native-environment.mjs';

const entryId = 'studioNativeSandboxPreview';
const entry = '<aside id="'+entryId+'" aria-label="Internal Studio testing" style="margin:0 0 12px;padding:12px;border:1px solid #8ba9ff;border-radius:12px;background:#182541;color:#fff;font:600 14px system-ui"><a href="earnly-studio.html#library" style="display:flex;align-items:center;justify-content:center;min-height:48px;padding:0 12px;border-radius:8px;background:#d1e0ff;color:#182541;font:700 16px system-ui;text-align:center;text-decoration:none">Open Earnly Studio (sandbox)</a><p style="margin:8px 0 0">Internal test only · no live Studio ads or public generation.</p></aside>';

// Place the CTA inside the dashboard, after its visible header, rather than
// directly under <body> where viewport-fit=cover can put it under the iOS status bar.
const dashboardHeader = /<main class="container home-container">\s*<header class="home-arcade-header">[\s\S]*?<\/header>/g;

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
  if (index.includes(entryId) || [...index.matchAll(dashboardHeader)].length !== 1) throw new Error('Cannot safely install Studio preview entry');
  await writeFile(indexPath,index.replace(dashboardHeader,header=>header+'\n    '+entry));
}
