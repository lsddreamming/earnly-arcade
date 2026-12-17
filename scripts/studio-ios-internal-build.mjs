import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {assertPreviewEnv,verifyBundle} from './studio-ios-private-qa.mjs';

export const internalBundleID = 'com.earnly.arcade';
export const internalAppName = 'Earnly Studio QA';
export const purchaseStub = '// Internal Studio ad QA: native purchases intentionally unavailable.\nwindow.EarnlyApplePurchases = undefined;\n';

// Same App ID lets the owner use their existing TestFlight app record. The
// nonpersistent web view prevents the beta from accessing the installed
// Arcade web view's local progress, session, IndexedDB and cookie data.
export const internalBridge = `import WebKit

class EarnlyStudioInternalViewController: CAPBridgeViewController {
    override func webViewConfiguration(for instanceConfiguration: InstanceConfiguration) -> WKWebViewConfiguration {
        let configuration = WKWebViewConfiguration()
        configuration.websiteDataStore = .nonPersistent()
        configuration.allowsInlineMediaPlayback = true
        configuration.mediaTypesRequiringUserActionForPlayback = []
        return configuration
    }
    override func capacitorDidLoad() {
        precondition(webView?.configuration.websiteDataStore.isPersistent == false,
                     "Studio QA must never access the existing Arcade web data store")
    }
}
`;

export function internalStudioRequested(env) {
    const flag = env.EARNLY_STUDIO_INTERNAL_TESTFLIGHT;
    if (flag === undefined || flag === '0') return false;
    assert.equal(flag,'1','Invalid internal TestFlight flag');
    assertPreviewEnv(env);
    assert.notEqual(env.EARNLY_ALIEN_AR_PREVIEW,'1','Internal Studio QA cannot include optional AR preview');
    return true;
}

export function internalPreviewConfig(config) {
    assert.equal(config.appId,internalBundleID,'Unexpected source bundle identifier');
    assert.equal(config.appName,'Earnly Arcade','Unexpected source app name');
    assert.equal(config.webDir,'www','Unexpected web directory');
    assert.ok(config.server === undefined,'Unexpected server override in source');
    return {...config,appName:internalAppName,server:{hostname:'localhost',iosScheme:'capacitor'}};
}

async function verify() {
    const config = JSON.parse(await readFile('capacitor.config.json','utf8'));
    const copied = JSON.parse(await readFile('ios/App/App/capacitor.config.json','utf8'));
    for (const value of [config,copied]) {
        assert.equal(value.appId,internalBundleID);
        assert.equal(value.appName,internalAppName);
        assert.deepEqual(value.server,{hostname:'localhost',iosScheme:'capacitor'});
    }
    const project = await readFile('ios/App/App.xcodeproj/project.pbxproj','utf8');
    const ids = [...project.matchAll(/PRODUCT_BUNDLE_IDENTIFIER\s*=\s*"?([^";\s]+)"?\s*;/g)].map(match=>match[1]);
    assert.ok(ids.length>0&&ids.every(value=>value===internalBundleID),'Unexpected Xcode bundle identity');
    const delegate = await readFile('ios/App/App/AppDelegate.swift','utf8');
    assert.ok(delegate.includes(internalBridge),'Nonpersistent internal web view guard missing');
    assert.doesNotMatch(delegate,/ArcadePurchasesPlugin|import StoreKit|EarnlyRealmsPlugin/,'Commerce/AR bridge must not be present');
    const scene = await readFile('ios/App/App/SceneDelegate.swift','utf8');
    assert.ok(scene.includes('= EarnlyStudioInternalViewController()'),'Internal view controller must be active');
    const plist = await readFile('ios/App/App/Info.plist','utf8');
    assert.match(plist,/<key>GADApplicationIdentifier<\/key>\s*<string>ca-app-pub-3940256099942544~1458002511<\/string>/);
    for (const directory of ['www','ios/App/App/public']) {
        await verifyBundle(directory);
        assert.equal(await readFile(path.join(directory,'native-purchases.js'),'utf8'),purchaseStub);
    }
    for (const file of ['index.html','native-build-environment.json','earnly-studio.html','earnly-studio.js','native-ads.js','cloud.js','native-purchases.js']) {
        assert.ok((await readFile(path.join('www',file))).equals(await readFile(path.join('ios/App/App/public',file))), 'Copied native asset differs: '+file);
    }
    console.log('PASS: same-app internal preview, ephemeral web data, sandbox assets, demo ads, no commerce bridge.');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    assert.ok(internalStudioRequested(process.env),'Explicit internal test mode required');
    if (process.argv[2] === 'prepare') {
        const config = JSON.parse(await readFile('capacitor.config.json','utf8'));
        await writeFile('capacitor.config.json',JSON.stringify(internalPreviewConfig(config),null,2)+'\n');
    } else if (process.argv[2] === 'verify') await verify();
    else throw new Error('Unknown internal preview command');
}
