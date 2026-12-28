import { copyFile, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import {internalStudioRequested,internalBridge} from './studio-ios-internal-build.mjs';
const internalStudio = internalStudioRequested(process.env);

const plistPath = path.join(process.cwd(), 'ios', 'App', 'App', 'Info.plist');
const projectPath = path.join(process.cwd(), 'ios', 'App', 'App.xcodeproj', 'project.pbxproj');
const iconSource = path.join(process.cwd(), 'ios-icon-1024.png');
const iconDestination = path.join(process.cwd(), 'ios', 'App', 'App', 'Assets.xcassets', 'AppIcon.appiconset', 'AppIcon-512@2x.png');
const marketingVersion = process.env.EARNLY_IOS_MARKETING_VERSION || '1.1';
const buildNumber = process.env.EARNLY_IOS_BUILD_NUMBER || '2';
const testMode = process.env.EARNLY_ADMOB_TEST_MODE !== '0';
const appId = testMode
  ? 'ca-app-pub-3940256099942544~1458002511'
  : 'ca-app-pub-8864401806510610~7658950353';

// Google Mobile Ads SKAdNetwork buyer list. Refresh this list from Google's
// iOS privacy strategy documentation before major releases.
const skAdNetworkIds = [
  "cstr6suwn9.skadnetwork",
  "4fzdc2evr5.skadnetwork",
  "2fnua5tdw4.skadnetwork",
  "ydx93a7ass.skadnetwork",
  "p78axxw29g.skadnetwork",
  "v72qych5uu.skadnetwork",
  "ludvb6z3bs.skadnetwork",
  "cp8zw746q7.skadnetwork",
  "3sh42y64q3.skadnetwork",
  "c6k4g5qg8m.skadnetwork",
  "s39g8k73mm.skadnetwork",
  "wg4vff78zm.skadnetwork",
  "3qy4746246.skadnetwork",
  "f38h382jlk.skadnetwork",
  "hs6bdukanm.skadnetwork",
  "mlmmfzh3r3.skadnetwork",
  "v4nxqhlyqp.skadnetwork",
  "wzmmz9fp6w.skadnetwork",
  "su67r6k2v3.skadnetwork",
  "yclnxrl5pm.skadnetwork",
  "t38b2kh725.skadnetwork",
  "7ug5zh24hu.skadnetwork",
  "gta9lk7p23.skadnetwork",
  "vutu7akeur.skadnetwork",
  "y5ghdn5j9k.skadnetwork",
  "v9wttpbfk9.skadnetwork",
  "n38lu8286q.skadnetwork",
  "47vhws6wlr.skadnetwork",
  "kbd757ywx3.skadnetwork",
  "9t245vhmpl.skadnetwork",
  "a2p9lx4jpn.skadnetwork",
  "22mmun2rn5.skadnetwork",
  "44jx6755aq.skadnetwork",
  "k674qkevps.skadnetwork",
  "4468km3ulz.skadnetwork",
  "2u9pt9hc89.skadnetwork",
  "8s468mfl3y.skadnetwork",
  "klf5c3l5u5.skadnetwork",
  "ppxm28t8ap.skadnetwork",
  "kbmxgpxpgc.skadnetwork",
  "uw77j35x4d.skadnetwork",
  "578prtvx9j.skadnetwork",
  "4dzt52r2t5.skadnetwork",
  "tl55sbb4fm.skadnetwork",
  "c3frkrj4fj.skadnetwork",
  "e5fvkxwrpn.skadnetwork",
  "8c4e2ghe7u.skadnetwork",
  "3rd42ekr43.skadnetwork",
  "97r2b46745.skadnetwork",
  "3qcr597p9d.skadnetwork"
];

let plist = await readFile(plistPath, 'utf8');

// Current app uses platform HTTPS/WebCrypto and StoreKit, with no custom
// encryption. Keep the owner's exempt declaration through `cap add ios`.
// A changed declaration requires review, not an automatic overwrite.
plist = plist.replace(/\s*<key>ITSAppUsesNonExemptEncryption<\/key>\s*<false\s*\/>/g, '');
if (plist.includes('<key>ITSAppUsesNonExemptEncryption</key>')) {
  throw new Error('Review the changed iOS encryption declaration before building.');
}

const trackingUsageRegex = /\s*<key>NSUserTrackingUsageDescription<\/key>\s*<string>[^<]*<\/string>/g;
plist = plist.replace(trackingUsageRegex, '');

const gadApplicationRegex = /\s*<key>GADApplicationIdentifier<\/key>\s*<string>[^<]*<\/string>/g;
const skAdNetworkRegex = /\s*<key>SKAdNetworkItems<\/key>\s*<array>[\s\S]*?<\/array>/g;
plist = plist
  .replace(gadApplicationRegex, '')
  .replace(skAdNetworkRegex, '');

const skAdNetworkBlock = [
  '  <key>ITSAppUsesNonExemptEncryption</key>',
  '  <false/>',
  '  <key>NSUserTrackingUsageDescription</key>',
  '  <string>Your permission lets our advertising partner use your device identifier to measure advertising across apps and websites.</string>',
  '  <key>GADApplicationIdentifier</key>',
  '  <string>' + appId + '</string>',
  '  <key>SKAdNetworkItems</key>',
  '  <array>',
  ...skAdNetworkIds.flatMap(id => [
    '    <dict>',
    '      <key>SKAdNetworkIdentifier</key>',
    '      <string>' + id + '</string>',
    '    </dict>'
  ]),
  '  </array>'
].join('\n');

plist = plist.replace(
  /<\/dict>\s*<\/plist>\s*$/,
  '\n' + skAdNetworkBlock + '\n</dict>\n</plist>\n'
);

const realmsPreview = process.env.EARNLY_REALMS_PREVIEW === '1';
if (realmsPreview && (internalStudio || process.env.EARNLY_STUDIO_PREVIEW === '1' ||
    process.env.EARNLY_ALIEN_AR_PREVIEW === '1')) {
  throw new Error('Build the Realms preview separately from Studio and Alien AR.');
}
// Never carry preview-only permissions into a different build.
if (!realmsPreview && plist.includes('<key>EarnlyRealmsPreview</key>')) {
  throw new Error('Generate a clean iOS project before switching from the private Realms preview.');
}

plist = plist.replace(/\s*<key>EarnlyRealmsPreview<\/key>\s*<true\s*\/>/g, '');
if (realmsPreview) {
  const home = await readFile('ios/App/App/public/index.html','utf8');
  const apps = await readFile('ios/App/App/public/apps.html','utf8');
  const launch = await readFile('ios/App/App/public/realms-preview.js','utf8');
  // A stale Apps page would silently open the browser demo instead of native AR.
  const hasLauncher = page => page.split('src="realms-preview.js"').length === 2 &&
    page.split('id="meetMira"').length === 2;
  if (!hasLauncher(home) || !hasLauncher(apps) || apps.includes('href="mira.html"') ||
      !launch.includes('EarnlyRealms.companion()')) {
    throw new Error('Realms launch files missing. Enable EARNLY_REALMS_PREVIEW=1 for the entire native sync.');
  }
  for (const [key, purpose] of Object.entries({
    NSCameraUsageDescription: 'Place Mira in your room, find seating and optionally discuss what the camera sees.',
    NSMicrophoneUsageDescription: 'Talk to Mira by tapping Talk or enabling hands-free conversation.',
    NSSpeechRecognitionUsageDescription: 'Recognize spoken requests on this iPhone in Realms.'
  })) {
    const old = new RegExp('<key>'+key+'</key>\\s*<string>[^<]*</string>','g');
    plist = plist.replace(old,'').replace(/<\/dict>\s*<\/plist>\s*$/, '<key>'+key+'</key><string>'+purpose+'</string></dict></plist>');
    if (!plist.includes('<key>'+key+'</key><string>'+purpose+'</string>')) throw Error('Missing Realms usage description');
  }
  plist = plist.replace(/<\/dict>\s*<\/plist>\s*$/, '<key>EarnlyRealmsPreview</key><true/>\n</dict>\n</plist>\n');
} else if (!plist.includes('<key>NSCameraUsageDescription</key>')) {
  plist = plist.replace('</dict>\n</plist>', '<key>NSCameraUsageDescription</key>\n<string>Place realm surfaces and aquariums in your room.</string>\n</dict>\n</plist>');
}
// Only the regular Arcade app uses this permission for Sky Town Flyer's map.
// Keep the choice optional and foreground-only, including after a fresh cap sync.
if (!internalStudio && !realmsPreview && process.env.EARNLY_STUDIO_PREVIEW !== '1' &&
    process.env.EARNLY_ALIEN_AR_PREVIEW !== '1') {
  const key = '<key>NSLocationWhenInUseUsageDescription</key>';
  const purpose = 'Sky Town Flyer can use your location to start a flight over your area. You can also search for a town without sharing your location.';
  if (!plist.includes(key)) {
    plist = plist.replace(/<\/dict>\s*<\/plist>\s*$/, key + '\n<string>' + purpose + '</string>\n</dict>\n</plist>\n');
  }
  if (!plist.includes(key)) throw new Error('Missing Sky Town location purpose in iOS Info.plist');
  // The ordinary Arcade binary also links EarnlyRealms.swift, including its
  // optional voice conversation APIs, even without the private Realms launcher.
  // Apple validates linked API usage during processing (ITMS-90683). These
  // strings describe the existing opt-in features; they do not request access.
  for (const [name, description] of Object.entries({
    NSMicrophoneUsageDescription: 'When you use Realms voice features, microphone access lets you talk to Mira by tapping Talk or enabling hands-free conversation.',
    NSSpeechRecognitionUsageDescription: 'When you use Realms voice features, speech recognition converts your spoken requests to text on this iPhone.'
  })) {
    const tag = '<key>' + name + '</key>';
    const existing = new RegExp('\\s*' + tag + '\\s*<string>[^<]*</string>', 'g');
    plist = plist.replace(existing, '');
    if (plist.includes(tag)) throw new Error('Invalid iOS purpose string for ' + name);
    plist = plist.replace(/<\/dict>\s*<\/plist>\s*$/, tag + '\n<string>' + description + '</string>\n</dict>\n</plist>\n');
    if (!plist.includes(tag)) throw new Error('Missing iOS purpose string for ' + name);
  }
}
await writeFile(plistPath, plist);

let project = await readFile(projectPath, 'utf8');
project = project
  .replace(/MARKETING_VERSION = [^;]+;/g, 'MARKETING_VERSION = ' + marketingVersion + ';')
  .replace(/CURRENT_PROJECT_VERSION = [^;]+;/g, 'CURRENT_PROJECT_VERSION = ' + buildNumber + ';');
await writeFile(projectPath, project);

// `cap add ios` regenerates an Xcode placeholder icon. Install the branded
// opaque icon after generation for every simulator and signed archive build.
await copyFile(iconSource, iconDestination);

console.log(
  'Configured iOS ' + marketingVersion + ' build ' + buildNumber +
  ' · AdMob ' + (testMode ? 'TEST' : 'LIVE') +
  ' · ' + skAdNetworkIds.length + ' SKAdNetwork IDs'
);

// CI recreates ios/: install the StoreKit bridge after every generation.
const delegatePath = 'ios/App/App/AppDelegate.swift';
let delegate = await readFile(delegatePath, 'utf8');
delegate = delegate.split('// EARNLY STOREKIT BRIDGE')[0].trimEnd();
const scenePath = 'ios/App/App/SceneDelegate.swift';
const scene = await readFile(scenePath, 'utf8');
if (internalStudio) {
  if (!scene.includes('= CAPBridgeViewController()')) throw new Error('Cannot install isolated Studio internal controller');
  await writeFile(delegatePath, delegate + '\n\n// EARNLY STOREKIT BRIDGE\n' + internalBridge);
  await writeFile(scenePath, scene.replace('= CAPBridgeViewController()', '= EarnlyStudioInternalViewController()'));
} else {
  await writeFile(delegatePath, delegate + '\n\n// EARNLY STOREKIT BRIDGE\n' + (await readFile('native/ArcadePurchases.swift', 'utf8')).replace('bridge?.registerPluginInstance(ArcadePurchasesPlugin())', 'bridge?.registerPluginInstance(ArcadePurchasesPlugin()); bridge?.registerPluginInstance(EarnlyRealmsPlugin())') + '\n' + await readFile('native/EarnlyRealms.swift', 'utf8'));
  await writeFile(scenePath, scene.replace('= CAPBridgeViewController()', '= EarnlyBridgeViewController()'));
}

if (process.env.EARNLY_ALIEN_AR_PREVIEW === '1') {
  const {installAlienARPreview}=await import('./install-alien-ar-preview.mjs');
  await installAlienARPreview();
}
