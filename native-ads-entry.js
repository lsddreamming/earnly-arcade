import { Capacitor } from '@capacitor/core';
import { AdMob, MaxAdContentRating, AdmobConsentStatus, RewardAdPluginEvents } from '@capacitor-community/admob';

const TEST_REWARDED_IOS = 'ca-app-pub-3940256099942544/1712485313';
const PRODUCTION_REWARDED = {
  extraPlays: 'ca-app-pub-8864401806510610/8249888009',
  bonusCoins: 'ca-app-pub-8864401806510610/1831908609'
};

const TEST_MODE = __EARNLY_ADMOB_TEST_MODE__;
const STUDIO_PREVIEW = TEST_MODE && typeof __EARNLY_STUDIO_PREVIEW__ !== 'undefined' && __EARNLY_STUDIO_PREVIEW__ === true;
const isNative = Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'ios';
let initializationPromise = null;
let sdkInitialized = false;

async function adStep(code, action) {
  try { return await action(); }
  catch (cause) {
    const error = new Error('Rewarded ad step failed: ' + code, { cause });
    error.code = code;
    throw error;
  }
}

async function ensureAdMobReady() {
  if (!isNative) return { ready:false, reason:'not-native' };

  if (!initializationPromise) {
    initializationPromise = (async () => {
      // Explicit ATT flow: do not configure a second IDFA explainer in UMP.
      // The first optional Watch Ad tap triggers this, never gameplay startup.
      let tracking = await adStep('EARNLY_AD_TRACKING', () => AdMob.trackingAuthorizationStatus());
      if (tracking.status === 'notDetermined') {
        await adStep('EARNLY_AD_TRACKING', () => AdMob.requestTrackingAuthorization());
        tracking = await adStep('EARNLY_AD_TRACKING', () => AdMob.trackingAuthorizationStatus());
      }
      if (!['authorized', 'denied', 'restricted'].includes(tracking.status)) {
        const error = new Error('Tracking permission is not resolved. Please try again.');
        error.code = 'EARNLY_AD_TRACKING';
        throw error;
      }
      // Denial/restriction is respected by iOS: no IDFA is available to the SDK.
      // SDK 8.1 requires initialization before it can present a UMP form.
      if (!sdkInitialized) {
        await adStep('EARNLY_AD_INITIALIZE', () => AdMob.initialize({maxAdContentRating: MaxAdContentRating.ParentalGuidance}));
        sdkInitialized = true;
      }

      let consentInfo = await adStep('EARNLY_AD_CONSENT', () => AdMob.requestConsentInfo());
      if (
        consentInfo?.isConsentFormAvailable &&
        consentInfo?.status === AdmobConsentStatus.REQUIRED
      ) {
        consentInfo = await adStep('EARNLY_AD_CONSENT', () => AdMob.showConsentForm());
      }

      return consentInfo;
    })().catch(error => {
      initializationPromise = null;
      throw error;
    });
  }

  const consentInfo = await initializationPromise;
  // Refresh consent for every new request, including a restored game page
  // after the player changed privacy choices elsewhere in the app.
  initializationPromise = null;
  return {
    ready: !!consentInfo?.canRequestAds,
    reason: consentInfo?.canRequestAds ? '' : 'consent-not-ready',
    privacyOptionsRequired: consentInfo?.privacyOptionsRequirementStatus === 'REQUIRED'
  };
}

async function showPrivacyOptions() {
  if (!isNative) return { shown:false, reason:'not-native' };
  const readiness = await ensureAdMobReady();
  if (!readiness.privacyOptionsRequired) return { shown:false, reason:'not-required' };
  try {
    await AdMob.showPrivacyOptionsForm();
    return { shown:true };
  } finally {
    // A changed or interrupted choice must never reuse cached ad permission.
    initializationPromise = null;
  }
}

// The iOS plugin's show promise resolves on reward, but can remain pending
// after an unrewarded dismissal. Settle from lifecycle events instead.
async function presentRewarded(options) {
  let reward = null;
  let settled = false;
  const listeners = [];
  let resolve, reject;
  const completion = new Promise((yes, no) => { resolve = yes; reject = no; });
  const finish = error => {
    if (settled) return;
    settled = true;
    for (const listener of listeners) Promise.resolve(listener.remove()).catch(() => {});
    if (error) reject(error); else resolve(reward);
  };
  try {
    listeners.push(await AdMob.addListener(RewardAdPluginEvents.Rewarded, value => {
      if (!settled) reward = value;
    }));
    listeners.push(await AdMob.addListener(RewardAdPluginEvents.Dismissed, () => finish()));
    listeners.push(await AdMob.addListener(RewardAdPluginEvents.FailedToShow, () => finish(new Error('Ad presentation failed'))));
    Promise.resolve(AdMob.showRewardVideoAd(options)).then(value => {
      if (!settled) reward = value;
    }, finish);
  } catch (error) { finish(error); }
  return completion;
}

async function showRewarded(kind = 'extraPlays') {
  const readiness = await ensureAdMobReady();
  if (!readiness.ready) return { earned:false, reason:readiness.reason };

  const productionId = PRODUCTION_REWARDED[kind];
  if (!productionId) throw new Error('Unknown Earnly rewarded-ad placement: ' + kind);

  let ticket;
  if (!TEST_MODE) {
    try { ticket = (await window.EarnlyCloud?.adBonus('ticket', kind))?.ticket; } catch {}
  }
  if (kind === 'bonusCoins' && !ticket) return { earned:false, reason:'bonus-unavailable' };

  const adId = TEST_MODE ? TEST_REWARDED_IOS : productionId;
  const loaded = await adStep('EARNLY_AD_LOAD', () => AdMob.prepareRewardVideoAd({
    adId,
    isTesting: TEST_MODE,
    // Non-personalized ads still require the ATT/consent flow above.
    npa: true,
    ...(ticket ? { ssv:{ customData:ticket } } : {})
  }));

  const reward = await adStep('EARNLY_AD_SHOW', () => presentRewarded(
    loaded?.adUnitId ? { adId:loaded.adUnitId } : undefined
  ));

  if (!reward) return { earned:false, reason:'dismissed' };
  return {
    earned:true,
    amount:Number(reward?.amount || 1),
    type:String(reward?.type || ''),
    placement:kind,
    testMode:TEST_MODE
  };
}

window.EarnlyNativeAds = Object.freeze({
  isNative,
  testMode:TEST_MODE,
  supportsDailyBonus:!TEST_MODE,
  studioPreview:STUDIO_PREVIEW,
  ensureReady:ensureAdMobReady,
  showPrivacyOptions,
  showRewarded,
  // Only an explicitly opted-in native sandbox build may show the Google demo.
  // There is no server ticket, SSV custom data, wallet change or live ad unit.
  async showStudioTestReward(){
    if(!isNative||!STUDIO_PREVIEW)return {presented:false};
    const readiness=await ensureAdMobReady();
    if(!readiness.ready)return {presented:false};
    const loaded=await adStep('EARNLY_AD_LOAD',()=>AdMob.prepareRewardVideoAd({adId:TEST_REWARDED_IOS,npa:true,isTesting:true}));
    const reward=await adStep('EARNLY_AD_SHOW',()=>presentRewarded(loaded?.adUnitId?{adId:loaded.adUnitId}:undefined));
    return {presented:true,completed:!!reward,testMode:true};
  },
  // The server issues the ticket and displayed credit amount before an opt-in tap.
  // Studio balances update only from Google's signed callback.
  async showStudioReward(ticket){
    if(TEST_MODE||!isNative||!ticket||!/^ca-app-pub-8864401806510610\/\d{10}$/.test(ticket.adUnit)||!/^[-a-f0-9]{36}$/i.test(ticket.ticket))return {presented:false};
    const readiness=await ensureAdMobReady();
    if(!readiness.ready)return {presented:false};
    const loaded=await AdMob.prepareRewardVideoAd({adId:ticket.adUnit,npa:true,isTesting:false,ssv:{customData:ticket.ticket}});
    const reward=await presentRewarded(loaded?.adUnitId?{adId:loaded.adUnitId}:undefined);
    return {presented:true,completed:!!reward};
  }
});

window.dispatchEvent(new CustomEvent('earnly-native-ads-ready', {
  detail:{ isNative, testMode:TEST_MODE }
}));
