(() => {
  'use strict';

  const SUPABASE_URL = 'https://zdwziebtbpuolusztede.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_wnizO81RYGI9LRO2R0Exgg_53T55AxZ';

  // Capture recovery intent before Supabase consumes and removes the URL fragment.
  const recoveryKey = 'earnlyPasswordRecovery';
  let passwordRecovery = new URLSearchParams(location.search).has('recovery') ||
    new URLSearchParams(location.hash.slice(1)).get('type') === 'recovery' ||
    sessionStorage.getItem(recoveryKey) === '1';
  function isPasswordRecovery(){ return passwordRecovery; }
  function cancelPasswordRecovery(){
    passwordRecovery = false;
    sessionStorage.removeItem(recoveryKey);
  }
  function showPasswordRecovery(){
    passwordRecovery = true;
    sessionStorage.setItem(recoveryKey, '1');
    if (!/\/account\.html$/.test(location.pathname)) {
      setTimeout(() => location.replace(new URL('account.html?recovery=1', location.href).href), 0);
    }
  }

  const client = window.supabase?.createClient
    ? window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
        auth:{
          persistSession:true,
          autoRefreshToken:true,
          detectSessionInUrl:true
        }
      })
    : null;

  function requireClient(){
    if (!client) throw new Error('Earnly Cloud could not load. Check your connection and try again.');
    return client;
  }

  async function session(){
    const { data, error } = await requireClient().auth.getSession();
    if (error) throw error;
    return data.session || null;
  }

  async function user(){
    const current = await session();
    return current?.user || null;
  }

  let testerState = Object.freeze({
    loaded:sessionStorage.getItem('earnlyUnlimitedPlays') === '1',
    isTester:sessionStorage.getItem('earnlyUnlimitedPlays') === '1',
    unlimitedPlays:sessionStorage.getItem('earnlyUnlimitedPlays') === '1',
    snakeUnlimited:sessionStorage.getItem('earnlyUnlimitedPlays') === '1'
  });

  function testerAccess(){
    return { ...testerState };
  }

  function cacheUnlimitedPlayAccess(enabled){
    if (enabled) sessionStorage.setItem('earnlyUnlimitedPlays', '1');
    else sessionStorage.removeItem('earnlyUnlimitedPlays');
  }

  async function refreshTesterAccess(){
    const current = await session();
    if (!current?.user) {
      cacheUnlimitedPlayAccess(false);
      testerState = Object.freeze({ loaded:true, isTester:false, unlimitedPlays:false, snakeUnlimited:false });
      window.dispatchEvent(new CustomEvent('earnly-tester-access', { detail:testerAccess() }));
      return testerAccess();
    }

    const { data, error } = await requireClient().rpc('my_tester_entitlements');
    if (error) {
      cacheUnlimitedPlayAccess(false);
      testerState = Object.freeze({ loaded:true, isTester:false, unlimitedPlays:false, snakeUnlimited:false });
      window.dispatchEvent(new CustomEvent('earnly-tester-access', { detail:testerAccess() }));
      return testerAccess();
    }

    const unlimited = data?.unlimitedPlays === true;
    cacheUnlimitedPlayAccess(unlimited);
    testerState = Object.freeze({
      loaded:true,
      isTester:data?.isTester === true,
      unlimitedPlays:unlimited,
      snakeUnlimited:data?.snakeUnlimited === true || unlimited
    });
    window.dispatchEvent(new CustomEvent('earnly-tester-access', { detail:testerAccess() }));
    return testerAccess();
  }

  async function signUp(email, password, username){
    const emailRedirectTo = new URL('account.html', window.location.href).href.split('#')[0];
    const result = await requireClient().auth.signUp({
      email:String(email || '').trim(),
      password:String(password || ''),
      options:{ emailRedirectTo, data:{
        arcade_username: username || undefined
      } }
    });
    if (result.error) throw result.error;
    sessionStorage.removeItem('earnlySignupUsername');
    return result.data;
  }

  async function passwordSignIn(auth, email, password){
    const result = await auth.signInWithPassword({
      email:String(email || '').trim(),
      password:String(password || '')
    });
    if (result.error) throw result.error;
    return result.data;
  }

  async function signIn(email, password){
    return passwordSignIn(requireClient().auth, email, password);
  }

  async function signInForStudioLink(email, password){
    const isolated = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth:{
        storageKey:'earnly-studio-link-' + crypto.randomUUID(),
        persistSession:false,
        autoRefreshToken:false,
        detectSessionInUrl:false
      }
    });
    return passwordSignIn(isolated.auth, email, password);
  }

  function adoptStudioLinkedSession(guestId, destination){
    const adopt = async () => {
      const current = await session();
      if (current?.user?.id !== guestId || current.user.is_anonymous !== true) throw new Error('Guest session changed.');
      const {data,error} = await requireClient().auth.setSession({
        access_token:destination.access_token,
        refresh_token:destination.refresh_token
      });
      if (error) throw error;
      return data;
    };
    return typeof Arcade === 'undefined' ? adopt() : restoreSignedInAccount(adopt);
  }

  async function signInAndRestore(email, password){
    return restoreSignedInAccount(() => signIn(email,password));
  }

  async function restoreSignedInAccount(signInAccount){
    accountTransition = true;
    try {
      const auth = await signInAccount();
      // Progress lives in shared browser storage. Keep the previous player's
      // data on this device before looking at the newly signed-in account.
      switchLocalProgress(auth.user.id);
      const remote = await cloudSaveInfo();
      const localDeviceId = Arcade.deviceId();
      let restore;

      // A manual sign-in on a different browser/device means the player is
      // trying to bring their established Earnly progress with them. Restore
      // that cloud save before any automatic save can write this device's
      // partial local state back to the account.
      if (remote && remote.device_id !== localDeviceId) {
        const restored = await restoreProgress();
        let rewardSync = null;
        try {
          rewardSync = await syncServerRewards();
        } catch {
          // The profile restore is still successful if wallet reconciliation
          // needs to retry when the connection improves.
        }
        restore = { ...restored, auto:true, crossDevice:true, rewardSync };
      } else {
        restore = await maybeRestoreFreshDevice();
      }

      if (!restore?.auto) {
        scheduleAutoSync('manual-signin', 600);
      }

      return { auth, restore };
    } finally {
      accountTransition = false;
    }
  }

  async function sendPasswordReset(email){
    const redirectTo = 'https://earnlyarcade.com/account.html?recovery=1';
    const { data, error } = await requireClient().auth.resetPasswordForEmail(
      String(email || '').trim(),
      { redirectTo }
    );
    if (error) throw error;
    return data;
  }

  async function updatePassword(password){
    const cleaned = String(password || '');
    if (cleaned.length < 6) throw new Error('Use a password with at least 6 characters.');
    const { data, error } = await requireClient().auth.updateUser({ password:cleaned });
    if (error) throw error;
    cancelPasswordRecovery();
    return data;
  }

  async function signOut(){
    accountTransition = true;
    try {
      const current = await user();
      if (current && localStorage.getItem(LOCAL_OWNER_KEY) === current.id) {
        saveLocalProgress(current.id);
      }
      const { error } = await requireClient().auth.signOut();
      if (error) throw error;
      if (localStorage.getItem(LOCAL_OWNER_KEY) === current?.id) {
        loadLocalProgress(null);
      }
      return true;
    } finally {
      accountTransition = false;
    }
  }

  async function deleteAccount(){
    accountTransition = true;
    try {
      const current = await user();
      if (!current) throw new Error('Sign in before deleting your account.');

      const { data, error } = await requireClient().functions.invoke('delete-account', {
        body:{ confirm:true }
      });
      if (error) throw error;
      if (!data?.ok) throw new Error(data?.error || 'Account deletion failed.');

      // The server account and all cloud rows are deleted via ON DELETE CASCADE.
      // Keep this device's game progress as guest progress, but remove all
      // account-specific sync state so it can never leak into another account.
      try { await requireClient().auth.signOut({ scope:'local' }); } catch {}
      try { Arcade.clearSyncEvents?.(); } catch {}

      [
        'arcadeLastCloudSave',
        'arcadeLastCloudRestore',
        'arcadeLastCloudHash',
        'arcadeCloudConflict',
        'arcadeCloudSyncError',
        'arcadeCloudOfflinePending',
        'arcadeServerRewardError',
        'arcadeFreshDeviceRestoreDone'
      ].forEach(key => localStorage.removeItem(key));

      window.dispatchEvent(new CustomEvent('earnly-account-deleted'));
      return true;
    } finally {
      accountTransition = false;
    }
  }

  async function cloudSaveInfo(){
    const current = await user();
    if (!current) return null;

    const { data, error } = await requireClient()
      .from('player_saves')
      .select('updated_at,app_version,device_id')
      .eq('user_id', current.id)
      .maybeSingle();

    if (error) throw error;
    return data || null;
  }

  let freshRestorePromise = null;
  let accountTransition = false;
  let rewardSyncPromise = null;

  const LOCAL_OWNER_KEY = 'earnlyLocalProgressOwner';
  const LOCAL_PROGRESS_PREFIX = 'earnlyLocalProgress:';
  function saveLocalProgress(owner){
    localStorage.setItem(LOCAL_PROGRESS_PREFIX + (owner || 'guest'), JSON.stringify(Arcade.snapshotData()));
  }
  function loadLocalProgress(owner){
    const raw = localStorage.getItem(LOCAL_PROGRESS_PREFIX + (owner || 'guest'));
    const snapshot = raw ? JSON.parse(raw) : {
      app:'Earnly Arcade', schemaVersion:1, data:{}
    };
    Arcade.restoreSnapshot(snapshot);
    Arcade.clearSyncEvents?.();
    for (const key of ['arcadeLastCloudSave','arcadeLastCloudRestore','arcadeLastCloudHash',
      'arcadeCloudConflict','arcadeCloudSyncError','arcadeFreshDeviceRestoreDone']) {
      localStorage.removeItem(key);
    }
    if (owner) localStorage.setItem(LOCAL_OWNER_KEY, owner);
    else localStorage.removeItem(LOCAL_OWNER_KEY);
  }
  function switchLocalProgress(nextOwner){
    const previousOwner = localStorage.getItem(LOCAL_OWNER_KEY);
    if (previousOwner === nextOwner) return;
    saveLocalProgress(previousOwner);
    loadLocalProgress(nextOwner);
  }

  async function prepareSessionProgress(nextOwner){
    const previousOwner = localStorage.getItem(LOCAL_OWNER_KEY);
    if (previousOwner === nextOwner) return;
    if (previousOwner) {
      switchLocalProgress(nextOwner);
      return;
    }

    // Existing players predate account-scoped local storage. Recognize their
    // established cloud profile before moving any progress. A newly confirmed
    // account has no matching profile/save and must not inherit this browser's
    // old username, wallet, or game history.
    const localUsername = (localStorage.getItem('arcadeUsername') || '').trim().toLowerCase();
    const remoteProfile = await profile();
    const remoteSave = await cloudSaveInfo();
    if ((localUsername && remoteProfile?.username?.toLowerCase() === localUsername) ||
        (!localUsername && remoteSave && remoteSave.device_id === Arcade.deviceId())) {
      localStorage.setItem(LOCAL_OWNER_KEY, nextOwner);
      return;
    }
    switchLocalProgress(nextOwner);
  }

  async function maybeRestoreFreshDevice(){
    if (passwordRecovery) return { skipped:'password-recovery' };
    if (freshRestorePromise) return freshRestorePromise;

    freshRestorePromise = (async () => {
      const current = await user();
      if (!current) return { skipped:'signed-out' };
      if (Arcade.hasMeaningfulProgress()) return { skipped:'local-progress' };

      const { data, error } = await requireClient()
        .from('player_saves')
        .select('payload,updated_at,app_version,device_id')
        .eq('user_id', current.id)
        .maybeSingle();

      if (error) throw error;
      if (!data?.payload) return { skipped:'no-cloud-save' };

      const marker = current.id + ':' + (data.updated_at || data.app_version || 'save');
      if (localStorage.getItem('arcadeFreshDeviceRestoreDone') === marker) {
        return { skipped:'already-restored', save:data };
      }

      const result = Arcade.restoreSnapshot(data.payload);
      Arcade.repairLifetimeCounters?.();
      Arcade.repairGameStats?.();

      if (data.updated_at) localStorage.setItem('arcadeLastCloudSave', data.updated_at);
      localStorage.setItem('arcadeLastCloudRestore', new Date().toISOString());
      localStorage.setItem('arcadeLastCloudHash', snapshotSignature(data.payload));
      localStorage.setItem('arcadeFreshDeviceRestoreDone', marker);
      localStorage.removeItem('arcadeCloudConflict');
      localStorage.removeItem('arcadeCloudSyncError');
      clearSnapshotSyncedEvents();

      let rewardSync = null;
      try {
        rewardSync = await syncServerRewards();
      } catch {
        // Snapshot restore should still succeed if wallet reconciliation is temporarily unavailable.
      }

      const detail = {
        restored:result.restored,
        updatedAt:data.updated_at || null,
        sourceDeviceId:data.device_id || null
      };
      window.dispatchEvent(new CustomEvent('earnly-cloud-auto-restored', { detail }));
      return { restored:result.restored, save:data, auto:true, rewardSync };
    })();

    try {
      return await freshRestorePromise;
    } finally {
      freshRestorePromise = null;
    }
  }

  async function arcadeChallenge(){
    if (!await user()) return null;
    const { data, error } = await requireClient().functions.invoke('activity', { body:{ action:'arcade_challenge' } });
    if (error) throw error;
    return data;
  }

  async function adBonus(action='status', placement){
    const { data, error } = await requireClient().functions.invoke('ad-bonus', { body:{ action, placement } });
    if (error) throw error;
    return data;
  }

  async function walletInfo(){
    const current = await user();
    if (!current) return null;

    const { data, error } = await requireClient()
      .from('coin_wallets')
      .select('balance,lifetime_earned,updated_at,legacy_seeded')
      .eq('user_id', current.id)
      .maybeSingle();

    if (error) throw error;
    return data || null;
  }

  async function dailyGiftStatus({refreshWallet = false} = {}){
    // An unavailable client must not turn a cached member session into a guest.
    if (!client && !localStorage.getItem('sb-' + new URL(SUPABASE_URL).hostname.split('.')[0] + '-auth-token')) {
      return { guest:true };
    }
    const current = await session();
    if (!current?.user || current.user.is_anonymous) return { guest:true };

    // The wallet ledger already exposes only the signed-in reader's rows.
    const url = new URL('/rest/v1/coin_ledger', SUPABASE_URL);
    url.search = new URLSearchParams({
      select:'created_at', user_id:'eq.' + current.user.id,
      source_type:'eq.daily_bonus', order:'created_at.desc', limit:'1'
    });
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    let serverTime, sampledAt, lastClaim;
    try {
      const response = await fetch(url, {
        headers:{ apikey:SUPABASE_PUBLISHABLE_KEY, Authorization:'Bearer ' + current.access_token },
        cache:'no-store',
        signal:controller.signal
      });
      sampledAt = performance.now();
      serverTime = Date.parse(response.headers.get('date'));
      if (!response.ok || !Number.isFinite(serverTime)) throw new Error('Could not check your Daily Gift.');
      [lastClaim] = await response.json();
    } finally {
      clearTimeout(timeout);
    }
    // claim_coin_reward enforces a calendar day in UTC. Elapsed time is
    // measured from this authenticated server response in the UI.
    const day = new Date(serverTime).toISOString().slice(0,10);
    const start = Date.parse(day + 'T00:00:00Z');
    const status = { guest:false, owner:current.user.id, day, serverTime, sampledAt, resetsAt:start + 86400000,
      claimed:Date.parse(lastClaim?.created_at) >= start };
    if ((await user())?.id !== status.owner) throw new Error('Your account changed. Check your Daily Gift again.');
    return refreshWallet && status.claimed ? reconcileDailyGift(status, status.owner) : status;
  }

  async function claimDailyGift(owner, signal){
    if ((await user())?.id !== owner) throw new Error('Your account changed. Check your Daily Gift again.');
    if (Arcade.pendingSyncEvents().some(event => event.payload?.server?.kind === 'daily_bonus')) {
      await syncServerRewards();
    }
    const status = await dailyGiftStatus();
    if (signal.aborted) throw signal.reason;
    if (status.owner !== owner) throw new Error('Your account changed. Check your Daily Gift again.');
    if (status.claimed) return reconcileDailyGift(status, owner);

    // Use the same ID in every tab and on every device, including after
    // an interrupted request. Wait for a new server day close to reset.
    if (status.resetsAt - status.serverTime < 30000) return { ...status, resetting:true };
    const { data, error } = await requireClient().rpc('claim_coin_reward', {
      p_event_id:'home-daily-gift:' + status.day, p_kind:'daily_bonus', p_source:'Daily bonus'
    }).abortSignal(signal);
    if (signal.aborted) throw signal.reason;
    if ((await user())?.id !== owner) throw new Error('Your account changed. Check your Daily Gift again.');
    if (error) {
      if (!/Daily bonus already recorded/i.test(error.message)) throw error;
      return reconcileDailyGift(await dailyGiftStatus(), owner);
    }
    if (!data?.ok || !Number.isFinite(data.amount) || !Number.isFinite(data.wallet?.balance)) {
      throw new Error('Could not confirm your Daily Gift.');
    }
    Arcade.applyServerWallet(data.wallet);
    Arcade.recordConfirmedDailyBonus(data.amount, !data.duplicate);
    const confirmedDay = data.server_day || status.day;
    if (confirmedDay !== status.day) {
      return { ...(await dailyGiftStatus()), amount:data.duplicate ? 0 : data.amount };
    }
    return { ...status, claimed:true, amount:data.duplicate ? 0 : data.amount };
  }

  async function reconcileDailyGift(status, owner){
    if (status.owner !== owner || !status.claimed) throw new Error('Could not confirm your Daily Gift.');
    const wallet = await walletInfo();
    if ((await user())?.id !== owner) throw new Error('Your account changed. Check your Daily Gift again.');
    if (wallet) Arcade.applyServerWallet(wallet);
    Arcade.recordConfirmedDailyBonus(0, false);
    return status;
  }

  async function spendContinue(eventId, game){
    const current = await user();
    if (!current) throw new Error('Sign in to spend Coins and continue.');
    // Apply pending awards first, then let the database check the real balance.
    await syncServerRewards();
    const { data, error } = await requireClient().rpc('spend_game_continue', {
      p_event_id:eventId,
      p_game:game
    });
    if (error) throw new Error(error.message || 'Could not spend Coins.');
    if (!data?.wallet) throw new Error('Could not confirm your Coin balance.');
    Arcade.applyServerWallet?.(data.wallet);
    if (data.charged) Arcade.recordCoinSpend?.(data.amount, 'Brick Breaker Continue');
    return data;
  }

  async function continueReceipt(eventId, game){
    const current = await user();
    if (!current) throw new Error('Sign in to restore your Continue.');
    const { data, error } = await requireClient().from('coin_spends')
      .select('client_event_id,game,amount')
      .eq('user_id',current.id).eq('client_event_id',eventId).eq('game',game)
      .maybeSingle();
    if (error) throw error;
    return data?.amount === 25 ? data : null;
  }

  async function syncServerRewards(){
    if (rewardSyncPromise) return rewardSyncPromise;

    rewardSyncPromise = (async () => {
    const current = await user();
    if (!current) return { skipped:'signed-out', synced:0 };

    const rewardEvents = Arcade.pendingSyncEvents()
      .filter(event =>
        event?.type === 'coin_award' &&
        event?.payload?.server &&
        typeof event.payload.server === 'object'
      )
      .slice(0, 30);

    if (!rewardEvents.length) {
      const wallet = await walletInfo();
      if (wallet) Arcade.applyServerWallet?.(wallet);
      localStorage.removeItem('arcadeServerRewardError');
      return { synced:0, wallet };
    }

    let synced = 0;
    let wallet = null;
    const mismatches = [];

    for (const event of rewardEvents) {
      const server = event.payload.server || {};
      const body = {
        eventId:event.id,
        kind:server.kind || '',
        game:server.game || null,
        metric:server.metric ?? null,
        aux:server.aux ?? null,
        challengeId:server.challengeId || null,
        source:event.payload.source || 'Arcade reward'
      };

      const { data, error } = await requireClient().rpc('claim_coin_reward', {
        p_event_id: body.eventId,
        p_kind: body.kind,
        p_game: body.game,
        p_metric: body.metric,
        p_aux: body.aux,
        p_challenge_id: body.challengeId,
        p_source: body.source
      });

      if (error || !data?.ok) {
        const message = String(error?.message || data?.error || 'Server reward rejected');
        const permanent = /Unknown game|Unsupported reward type|Invalid reward event|Invalid memory result|Daily bonus already recorded|Daily challenge already recorded|Daily server reward limit reached|not today'?s server challenge/i.test(message);

        if (permanent) {
          Arcade.clearSyncEvents(event.id);
          const rejected = (() => {
            try {
              const existing = JSON.parse(localStorage.getItem('arcadeRejectedRewardEvents') || '[]');
              return Array.isArray(existing) ? existing : [];
            } catch {
              return [];
            }
          })();
          rejected.push({
            eventId:event.id,
            game:body.game,
            kind:body.kind,
            message,
            clearedAt:new Date().toISOString()
          });
          localStorage.setItem('arcadeRejectedRewardEvents', JSON.stringify(rejected.slice(-25)));
          continue;
        }

        localStorage.setItem('arcadeServerRewardError', message);
        window.dispatchEvent(new CustomEvent('earnly-server-reward-error', {
          detail:{ eventId:event.id, message }
        }));
        break;
      }

      const localAmount = Math.max(0, Math.floor(Number(event.payload.amount) || 0));
      const serverAmount = Math.max(0, Math.floor(Number(data.amount) || 0));
      if (localAmount !== serverAmount) {
        mismatches.push({
          eventId:event.id,
          source:event.payload.source || '',
          localAmount,
          serverAmount
        });
      }

      if (data.wallet) wallet = data.wallet;
      Arcade.clearSyncEvents(event.id);
      synced += 1;
    }

    if (wallet) {
      Arcade.applyServerWallet?.(wallet);
      localStorage.setItem('arcadeShadowWallet', JSON.stringify({
        balance:Number(wallet.balance || 0),
        lifetime:Number(wallet.lifetime_earned || 0),
        checkedAt:new Date().toISOString()
      }));
    }

    if (mismatches.length) {
      localStorage.setItem('arcadeServerRewardMismatches', JSON.stringify(mismatches.slice(-20)));
    }

    const remainingRewardEvents = Arcade.pendingSyncEvents().filter(event =>
      event?.type === 'coin_award' &&
      event?.payload?.server &&
      typeof event.payload.server === 'object'
    );

    if (!remainingRewardEvents.length || synced) {
      localStorage.removeItem('arcadeServerRewardError');
    }

    if (synced) {
      window.dispatchEvent(new CustomEvent('earnly-server-rewards-synced', {
        detail:{ synced, wallet, mismatches }
      }));
    }

    return { synced, wallet, mismatches };
    })();

    try {
      return await rewardSyncPromise;
    } finally {
      rewardSyncPromise = null;
    }
  }

  const GROWTH_EVENT_TYPES = new Set([
    'acquisition_attributed',
    'score_challenge_shared',
    'score_challenge_opened',
    'score_challenge_completed',
    'onboarding_shown',
    'onboarding_completed',
    'onboarding_dismissed',
    'play_started',
    'game_result',
    'one_more_run_shown',
    'rewarded_ad_started',
    'rewarded_play_unlock',
    'leaderboard_viewed',
    'profile_identity_saved',
    'signup_page_viewed',
    'signup_submitted',
    'signup_email_sent',
    'signup_completed',
    'signup_error'
  ]);

  function isGrowthEvent(event){
    return !!event?.id && GROWTH_EVENT_TYPES.has(String(event.type || ''));
  }

  function growthEventBody(event){
    const attribution = Arcade.acquisitionContext?.() || {};
    const touch = attribution.first || attribution.latest || {};
    const payload = event?.payload && typeof event.payload === 'object' ? event.payload : {};
    const propertyKeys = [
      'metric','best','newBest','xpAward','performanceXP','level',
      'playsUsed','bonusPlays','unlockNumber','dailyLimit','playsGranted',
      'unlocksLeft','firstTouch','rank','hasUsername','avatarKey',
      'stage','reason'
    ];
    const properties = {};
    propertyKeys.forEach(key => {
      const value = payload[key];
      if (value === null || typeof value === 'boolean' || typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value))) {
        properties[key] = value;
      }
    });

    return {
      eventId:event.id,
      deviceId:event.deviceId || Arcade.deviceId(),
      eventType:event.type,
      creator:payload.creator || touch.creator || null,
      source:payload.source || touch.source || null,
      campaign:payload.campaign || touch.campaign || null,
      content:payload.content || touch.content || null,
      challenge:payload.challenge || touch.challenge || null,
      game:payload.game || null,
      landingPath:payload.landingPath || touch.path || (location.pathname.split('/').pop() || 'index.html'),
      clientCreatedAt:event.createdAt || null,
      properties
    };
  }

  let growthSyncPromise = null;

  function growthSyncEnabled(){
    return !['localhost','127.0.0.1','::1'].includes(location.hostname);
  }

  async function syncGrowthEvents(){
    if (growthSyncPromise) return growthSyncPromise;
    if (!growthSyncEnabled()) return { skipped:'local-test', synced:0 };
    if (!navigator.onLine) return { skipped:'offline', synced:0 };

    growthSyncPromise = (async () => {
      const events = Arcade.pendingSyncEvents().filter(isGrowthEvent).slice(0, 25);
      if (!events.length) return { synced:0 };

      let synced = 0;
      for (const event of events) {
        let response;
        try {
          response = await fetch(SUPABASE_URL + '/functions/v1/track-growth', {
            method:'POST',
            headers:{
              'Content-Type':'application/json',
              'apikey':SUPABASE_PUBLISHABLE_KEY
            },
            body:JSON.stringify(growthEventBody(event))
          });
        } catch {
          break;
        }

        if (!response.ok) break;
        const data = await response.json().catch(() => null);
        if (!data?.ok) break;

        Arcade.clearSyncEvents(event.id);
        synced += 1;
      }

      return { synced, pending:Arcade.pendingSyncEvents().filter(isGrowthEvent).length };
    })();

    try {
      return await growthSyncPromise;
    } finally {
      growthSyncPromise = null;
    }
  }

  function snapshotSignature(snapshot){
    const data = snapshot?.data && typeof snapshot.data === 'object' ? snapshot.data : {};
    const ordered = Object.keys(data).sort().map(key => [key, data[key]]);
    const text = JSON.stringify(ordered);
    let hash = 2166136261;
    for (let i = 0; i < text.length; i++) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return 'v1-' + (hash >>> 0).toString(16).padStart(8, '0');
  }

  function clearSnapshotSyncedEvents(){
    const ids = Arcade.pendingSyncEvents()
      .filter(event => {
        const serverReward = (
          event?.type === 'coin_award' &&
          event?.payload?.server &&
          typeof event.payload.server === 'object'
        );
        return !serverReward && !isGrowthEvent(event);
      })
      .map(event => event.id)
      .filter(Boolean);

    if (ids.length) Arcade.clearSyncEvents(ids);
    return ids.length;
  }

  function cloudRevisionMatches(remote, status = Arcade.appStatus()){
    const lastKnownRaw = localStorage.getItem('arcadeLastCloudSave');
    const lastKnown = lastKnownRaw ? new Date(lastKnownRaw).getTime() : 0;
    const remoteTime = remote?.updated_at ? new Date(remote.updated_at).getTime() : 0;
    const differentDevice = !!(remote?.device_id && remote.device_id !== status.deviceId);
    return !(remote && differentDevice && (!lastKnown || remoteTime > lastKnown + 1000));
  }

  function markCloudConflict(remote, status = Arcade.appStatus()){
    const existing = cloudConflict();
    if (existing?.remoteUpdatedAt === (remote?.updated_at || null) &&
        existing?.remoteDeviceId === (remote?.device_id || null) &&
        existing?.localDeviceId === status.deviceId) return existing;
    const conflict = {
      reason:'newer-cloud-save',
      remoteUpdatedAt:remote?.updated_at || null,
      remoteDeviceId:remote?.device_id || null,
      localDeviceId:status.deviceId,
      detectedAt:new Date().toISOString()
    };
    localStorage.setItem('arcadeCloudConflict', JSON.stringify(conflict));
    window.dispatchEvent(new CustomEvent('earnly-cloud-conflict', { detail:conflict }));
    return conflict;
  }

  // Browser IDs can differ after a restore or between Safari storage contexts.
  // Only ask the player when an unknown revision actually contains different data.
  async function checkSaveConflict(){
    const current = await user();
    if (!current || localStorage.getItem(LOCAL_OWNER_KEY) !== current.id) {
      throw new Error('Sign in to check your saved progress.');
    }
    let remote = await cloudSaveInfo();
    if (!cloudRevisionMatches(remote)) {
      const { data, error } = await requireClient().from('player_saves')
        .select('payload,updated_at,app_version,device_id')
        .eq('user_id', current.id).maybeSingle();
      if (error) throw error;
      remote = data;
      if (localStorage.getItem(LOCAL_OWNER_KEY) !== current.id || (await user())?.id !== current.id) {
        throw new Error('Your account changed. Please try again.');
      }
      if (!cloudRevisionMatches(remote)) {
        const local = Arcade.snapshotData().data;
        const saved = remote?.payload?.data;
        const keys = Object.keys(local);
        const identical = remote?.payload?.app === 'Earnly Arcade' && saved &&
          !Array.isArray(saved) && keys.length === Object.keys(saved).length &&
          keys.every(key => Object.prototype.hasOwnProperty.call(saved, key) && saved[key] === local[key]);
        if (!identical) return markCloudConflict(remote);
        if (remote.updated_at) localStorage.setItem('arcadeLastCloudSave', remote.updated_at);
        localStorage.setItem('arcadeLastCloudHash', snapshotSignature(remote.payload));
      }
    }
    if (localStorage.getItem(LOCAL_OWNER_KEY) !== current.id || (await user())?.id !== current.id) {
      throw new Error('Your account changed. Please try again.');
    }
    const hadConflict = !!cloudConflict();
    localStorage.removeItem('arcadeCloudConflict');
    if (hadConflict) window.dispatchEvent(new CustomEvent('earnly-cloud-conflict-cleared'));
    return null;
  }

  async function saveProgress(options = {}){
    const current = await user();
    if (!current) throw new Error('Sign in before saving to Earnly Cloud.');
    if (localStorage.getItem(LOCAL_OWNER_KEY) !== current.id) {
      throw new Error('Your account is still being matched with this device. Reopen Account & Data before syncing.');
    }

    if (!options.skipRewardSync) {
      await syncServerRewards();
    }

    const snapshot = options.snapshot || Arcade.snapshotData();
    const signature = snapshotSignature(snapshot);
    const status = Arcade.appStatus();

    // Manual saves can still arrive from a stale browser tab/device. Before
    // writing, compare the current cloud revision with the revision this
    // device last saw. Automatic saves already perform this check earlier.
    if (!options.skipConflictCheck) {
      if (await checkSaveConflict()) {
        const error = new Error('There are two different saves. Review them before changing your backup.');
        error.code = 'EARNLY_CLOUD_CONFLICT';
        throw error;
      }
    }
    const displayName = (localStorage.getItem('arcadeProfileName') || 'Player').trim().slice(0,32) || 'Player';
    const source = options.source || 'manual';

    if (options.skipIfUnchanged && localStorage.getItem('arcadeLastCloudHash') === signature) {
      const clearedEvents = clearSnapshotSyncedEvents();
      localStorage.removeItem('arcadeCloudSyncError');
      return {
        skipped:'unchanged',
        snapshot,
        source,
        signature,
        clearedEvents,
        pending:Arcade.syncStatus().pending
      };
    }

    const profilePayload = {
      user_id:current.id,
      display_name:displayName
    };
    const savedAvatar = localStorage.getItem('arcadeProfileIcon');
    if (savedAvatar && Arcade.profileAvatars?.[savedAvatar]) profilePayload.avatar_key = savedAvatar;
    // Only the identity editor or first-time claim may change a public handle.

    const { error:profileError } = await requireClient()
      .from('profiles')
      .upsert(profilePayload, { onConflict:'user_id' });
    if (profileError) throw profileError;

    const { data, error } = await requireClient()
      .from('player_saves')
      .upsert({
        user_id:current.id,
        payload:snapshot,
        app_version:status.version,
        device_id:status.deviceId
      }, { onConflict:'user_id' })
      .select('updated_at,app_version,device_id')
      .single();

    if (error) throw error;

    const savedAt = data.updated_at || new Date().toISOString();
    localStorage.setItem('arcadeLastCloudSave', savedAt);
    localStorage.setItem('arcadeLastCloudHash', signature);
    localStorage.removeItem('arcadeCloudConflict');
    localStorage.removeItem('arcadeCloudSyncError');
    const clearedEvents = clearSnapshotSyncedEvents();
    window.dispatchEvent(new CustomEvent('earnly-cloud-synced', {
      detail:{
        source,
        updatedAt:savedAt,
        deviceId:data.device_id || status.deviceId,
        clearedEvents,
        pending:Arcade.syncStatus().pending
      }
    }));
    return { snapshot, save:data, source, signature, clearedEvents };
  }

  function autoSyncEnabled(){
    return localStorage.getItem('arcadeCloudAutoSync') !== 'off';
  }

  function setAutoSyncEnabled(enabled){
    localStorage.setItem('arcadeCloudAutoSync', enabled ? 'on' : 'off');
    window.dispatchEvent(new CustomEvent('earnly-cloud-auto-change', {
      detail:{ enabled:!!enabled }
    }));
    if (enabled) scheduleAutoSync('auto-enabled', 250);
    return autoSyncEnabled();
  }

  function cloudConflict(){
    try {
      const value = JSON.parse(localStorage.getItem('arcadeCloudConflict') || 'null');
      return value && typeof value === 'object' ? value : null;
    } catch {
      return null;
    }
  }

  let syncTimer = null;
  let syncRunning = false;
  let syncAgain = false;
  let retryAttempt = 0;
  const MAX_RETRY_DELAY = 60000;

  function scheduleAutoSync(reason = 'change', delay = 1400){
    if (passwordRecovery || !autoSyncEnabled()) return false;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => {
      autoSaveProgress(reason).catch(() => {});
    }, Math.max(0, Number(delay) || 0));
    return true;
  }

  function scheduleRetry(reason = 'retry'){
    if (!autoSyncEnabled() || !navigator.onLine || cloudConflict()) return false;
    retryAttempt += 1;
    const delay = Math.min(MAX_RETRY_DELAY, 1500 * Math.pow(2, Math.min(retryAttempt - 1, 5)));
    return scheduleAutoSync(reason, delay);
  }

  async function autoSaveProgress(reason = 'change'){
    if (passwordRecovery) return { skipped:'password-recovery' };
    if (accountTransition) return { skipped:'account-transition' };
    if (!autoSyncEnabled()) return { skipped:'disabled' };
    if (!navigator.onLine) {
      localStorage.setItem('arcadeCloudOfflinePending', new Date().toISOString());
      window.dispatchEvent(new CustomEvent('earnly-cloud-offline-pending', { detail:{ reason } }));
      return { skipped:'offline' };
    }

    if (syncRunning) {
      syncAgain = true;
      return { skipped:'busy' };
    }

    syncRunning = true;
    window.dispatchEvent(new CustomEvent('earnly-cloud-syncing', { detail:{ reason } }));
    try {
      const current = await user();
      if (!current) return { skipped:'signed-out' };
      if (localStorage.getItem(LOCAL_OWNER_KEY) !== current.id) return { skipped:'account-unverified' };

      const rewardSync = await syncServerRewards();
      const conflict = await checkSaveConflict();
      if (conflict) return { skipped:'newer-cloud-save', conflict };
      const localDevice = Arcade.deviceId();

      // Re-check immediately before the write. Another device may have
      // saved after our first cloud read while reward reconciliation was running.
      const latestRemote = await cloudSaveInfo();
      if (!cloudRevisionMatches(latestRemote, { deviceId:localDevice })) {
        const conflict = markCloudConflict(latestRemote, { deviceId:localDevice });
        return { skipped:'newer-cloud-save-before-write', conflict };
      }

      const result = await saveProgress({
        source:'auto:' + reason,
        skipRewardSync:true,
        skipIfUnchanged:true,
        skipConflictCheck:true
      });
      result.rewardSync = rewardSync;
      retryAttempt = 0;
      const recoveredOffline = !!localStorage.getItem('arcadeCloudOfflinePending');
      localStorage.removeItem('arcadeCloudOfflinePending');
      if (recoveredOffline) {
        window.dispatchEvent(new CustomEvent('earnly-cloud-recovered', {
          detail:{ reason, updatedAt:result?.save?.updated_at || localStorage.getItem('arcadeLastCloudSave') || null }
        }));
      }
      return result;
    } catch (error) {
      localStorage.setItem('arcadeCloudSyncError', String(error?.message || error));
      window.dispatchEvent(new CustomEvent('earnly-cloud-sync-error', {
        detail:{ reason, message:String(error?.message || error) }
      }));
      scheduleRetry('retry:' + reason);
      throw error;
    } finally {
      syncRunning = false;
      window.dispatchEvent(new CustomEvent('earnly-cloud-sync-idle'));
      if (syncAgain) {
        syncAgain = false;
        scheduleAutoSync('queued-change', 500);
      }
    }
  }

  async function restoreProgress(){
    const current = await user();
    if (!current) throw new Error('Sign in before restoring from Earnly Cloud.');

    const { data, error } = await requireClient()
      .from('player_saves')
      .select('payload,updated_at,app_version,device_id')
      .eq('user_id', current.id)
      .maybeSingle();

    if (error) throw error;
    if (!data?.payload) throw new Error('No cloud save exists for this account yet.');

    const result = Arcade.restoreSnapshot(data.payload);
    Arcade.repairLifetimeCounters?.();
    Arcade.repairGameStats?.();
    localStorage.setItem('arcadeLastCloudRestore', new Date().toISOString());
    if (data.updated_at) localStorage.setItem('arcadeLastCloudSave', data.updated_at);
    localStorage.setItem('arcadeLastCloudHash', snapshotSignature(data.payload));
    localStorage.removeItem('arcadeCloudConflict');
    localStorage.removeItem('arcadeCloudSyncError');
    clearSnapshotSyncedEvents();
    // Pull server-authoritative reward events immediately after a restore so
    // another device cannot briefly show stale Coins before startup sync runs.
    try { await syncServerRewards(); } catch {}
    window.dispatchEvent(new CustomEvent('earnly-cloud-restored', {
      detail:{ restored:result.restored, updatedAt:data.updated_at || null }
    }));

    return { restored:result.restored, save:data };
  }

  async function profile(){
    const current = await user();
    if (!current) return null;

    const { data, error } = await requireClient()
      .from('profiles')
      .select('display_name,username,avatar_key,updated_at')
      .eq('user_id', current.id)
      .maybeSingle();

    if (error) throw error;
    return data || null;
  }


  function usernameForm(action, onSaved) {
    const form = document.createElement('form');
    form.className = 'arcade-username-form';
    const label = document.createElement('label');
    label.textContent = 'Your public Arcade username';
    const input = document.createElement('input');
    Object.assign(input, { required:true, minLength:3, maxLength:18, pattern:'[A-Za-z0-9_]{3,18}',
      autocomplete:'username', autocapitalize:'none', spellcheck:false, placeholder:'e.g. SpudRunner' });
    const name = localStorage.getItem('arcadeProfileName');
    if (name && name !== 'Player') input.value = name;
    label.append(input);
    const submit = document.createElement('button');
    submit.type = 'submit';
    submit.textContent = action;
    const status = document.createElement('span');
    status.setAttribute('role', 'status');
    status.textContent = '3–18 letters, numbers, or underscores. Used on leaderboards and in World.';
    form.append(label, status, submit);
    form.onsubmit = async event => {
      event.preventDefault();
      submit.disabled = true;
      try {
        await window.EarnlyCloud.updatePublicProfile({ username:input.value.trim() });
        await onSaved();
      } catch (error) {
        status.textContent = error.message || 'Could not save. Try again.';
      } finally { submit.disabled = false; }
    };
    return form;
  }

  async function ensurePlayerUsername(current) {
    if (!current) return null;
    const db = requireClient();
    const read = () => db.from('profiles').select('username,display_name,avatar_key')
      .eq('user_id', current.id).maybeSingle();
    let { data, error } = await read();
    if (error) throw error;
    let claimed = false;
    if (!data?.username) {
      const owned = localStorage.getItem(LOCAL_OWNER_KEY) === current.id;
      const candidate = [data?.display_name, owned && localStorage.getItem('arcadeProfileName'), current.user_metadata?.arcade_username].find(name =>
        typeof name === 'string' && name !== 'Player' && /^[A-Za-z0-9_]{3,18}$/.test(name));
      if (!candidate) return null;
      const fields = { username:candidate, display_name:candidate };
      // A second device may already have chosen a name since our read.
      const claim = data
        ? db.from('profiles').update(fields).eq('user_id', current.id).is('username', null)
        : db.from('profiles').insert({ user_id:current.id, ...fields });
      const result = await claim;
      claimed = !result.error;
      if (result.error && !['23505','23514'].includes(result.error.code)) throw result.error;
      ({ data, error } = await read());
      if (error) throw error;
    }
    if (!data?.username || (await session())?.user?.id !== current.id) return null;
    localStorage.setItem('arcadeUsername', data.username);
    localStorage.setItem('arcadeProfileName', data.username);
    if (data.avatar_key) localStorage.setItem('arcadeProfileIcon', data.avatar_key);
    if (claimed) syncSavedBests(current.id).catch(() => {});
    return data.username;
  }

  async function syncSavedBests(owner) {
    if (typeof Arcade === 'undefined') return;
    for (const game of Object.keys(Arcade.names)) {
      if (localStorage.getItem(LOCAL_OWNER_KEY) !== owner) return;
      const score = Arcade.best(game).value;
      // Tap Rush publishes finished runs only. A cached test best may predate a board correction.
      if (!score || game === 'neonSlice' || game === 'tapRush') continue;
      try {
        const active = await session();
        if (active?.user?.id !== owner) return;
        await sendLeaderboardScore(active, game, score);
      } catch { /* The game and its board retry the saved best on next visit. */ }
    }
  }

  async function updatePublicProfile({ username, avatarKey } = {}){
    const current = await user();
    if (!current) throw new Error('Sign in to create a global player profile.');

    const cleanDisplay = String(username || '').trim();
    const cleanUsername = String(username || '').trim();
    const cleanAvatar = typeof Arcade === 'undefined' ? undefined : Arcade.profileAvatars?.[avatarKey] ? avatarKey : Arcade.profileIconKey();

    if (!/^[A-Za-z0-9_]{3,18}$/.test(cleanUsername)) {
      throw new Error('Username must be 3–18 letters, numbers, or underscores.');
    }

    const { data, error } = await requireClient()
      .from('profiles')
      .upsert({
        user_id:current.id,
        display_name:cleanDisplay,
        username:cleanUsername,
        ...(cleanAvatar ? { avatar_key:cleanAvatar } : {}),
        updated_at:new Date().toISOString()
      }, { onConflict:'user_id' })
      .select('display_name,username,avatar_key,updated_at')
      .single();

    if (error) {
      if (error.code === '23505') throw new Error('That username is already taken.');
      if (error.code === '23514') throw new Error('That username is not allowed. Try another.');
      throw error;
    }

    localStorage.setItem('arcadeProfileName', data.display_name || cleanDisplay);
    localStorage.setItem('arcadeUsername', data.username || cleanUsername);
    if (data.avatar_key) localStorage.setItem('arcadeProfileIcon', data.avatar_key);
    window.dispatchEvent(new CustomEvent('earnly-public-profile-updated', { detail:data }));
    sessionStorage.removeItem('earnlySignupUsername');
    syncSavedBests(current.id).catch(() => {});
    scheduleAutoSync('public-profile', 250);
    return data;
  }

  async function leaderboard(game, limit = 25){
    const { data, error } = await requireClient().functions.invoke('leaderboard', {
      body:{ action:'list', game:String(game || ''), limit:Math.max(1, Math.min(50, Number(limit) || 25)) }
    });
    if (error) throw error;
    if (data?.error) throw new Error(data.error);
    return data;
  }

  async function submitLeaderboardScore(game, score, { expectedUserId } = {}){
    if (game === 'tapRush' && !expectedUserId) return { skipped:'fresh-run-required' };
    const currentSession = await session();
    if (!currentSession?.user) return { skipped:'signed-out' };
    if (expectedUserId && currentSession.user.id !== expectedUserId) return { skipped:'account-changed' };

    const username = await ensurePlayerUsername(currentSession.user);
    if (!username) return { skipped:'username-required' };
    return sendLeaderboardScore(currentSession, game, score);
  }

  async function sendLeaderboardScore(currentSession, game, score){

    const { data, error } = await requireClient().functions.invoke('leaderboard', {
      headers:{ Authorization:'Bearer ' + currentSession.access_token },
      body:{ action:'submit', game:String(game || ''), score:Math.floor(Number(score) || 0) }
    });
    if (error) throw error;
    if (data?.error) throw new Error(data.error);

    window.dispatchEvent(new CustomEvent('earnly-leaderboard-updated', { detail:data }));
    return data;
  }

  async function reportLeaderboardPlayer(username, game){
    const currentSession = await session();
    if (!currentSession?.user) throw new Error('Sign in to report a player.');

    const { data, error } = await requireClient().functions.invoke('leaderboard-report', {
      headers:{ Authorization:'Bearer ' + currentSession.access_token },
      body:{ username:String(username || '').trim(), game:String(game || '').trim() }
    });
    if (error) throw error;
    if (data?.error) throw new Error(data.error);
    return data;
  }

  if (client) {
    client.auth.onAuthStateChange((event, currentSession) => {
      if (event === 'PASSWORD_RECOVERY' || (passwordRecovery && currentSession?.user)) showPasswordRecovery();
      window.dispatchEvent(new CustomEvent('earnly-cloud-auth-change', {
        detail:{ event, session:currentSession }
      }));
      if (event === 'PASSWORD_RECOVERY') {
        window.dispatchEvent(new CustomEvent('earnly-cloud-password-recovery', {
          detail:{ session:currentSession }
        }));
      }

      if (event === 'SIGNED_OUT' || !currentSession?.user) {
        cacheUnlimitedPlayAccess(false);
        testerState = Object.freeze({ loaded:true, isTester:false, unlimitedPlays:false, snakeUnlimited:false });
        window.dispatchEvent(new CustomEvent('earnly-tester-access', { detail:testerAccess() }));
      } else {
        refreshTesterAccess().catch(() => {});
      }

      if (currentSession?.user && event !== 'SIGNED_OUT') {
        if (passwordRecovery || accountTransition || typeof Arcade === 'undefined') return;
        accountTransition = true;
        setTimeout(() => prepareSessionProgress(currentSession.user.id)
          .then(() => maybeRestoreFreshDevice())
          .then(result => {
            accountTransition = false;
            if (result?.auto) {
              const onAccountPage = /\/account\.html$/.test(location.pathname);
              if (!onAccountPage) setTimeout(() => location.reload(), 300);
              return;
            }
            if (typeof Arcade !== 'undefined' && !Arcade.leaderboardUsername()) ensurePlayerUsername(currentSession.user).catch(() => {});
            scheduleAutoSync('auth-' + String(event || 'change').toLowerCase(), 900);
          })
          .catch(error => {
            accountTransition = false;
            localStorage.setItem('arcadeCloudSyncError', 'Account switch needs attention: ' + String(error?.message || error));
          }), 0);
      }
    });

    window.addEventListener('earnly-data-change', event => {
      if (!navigator.onLine) {
        localStorage.setItem('arcadeCloudOfflinePending', new Date().toISOString());
      }
      scheduleAutoSync(event.detail?.type || 'data-change', 650);
      if (GROWTH_EVENT_TYPES.has(String(event.detail?.type || ''))) {
        syncGrowthEvents().catch(() => {});
      }

      if (event.detail?.type === 'game_result' && event.detail?.payload?.newBest &&
          event.detail.payload.publishBest !== false) {
        const payload = event.detail.payload;
        submitLeaderboardScore(payload.game, payload.best)
          .then(result => {
            if (result?.saved && result.rank && result.rank <= 25) {
              Arcade.toast('🌎 World rank #' + result.rank + ' in ' + (Arcade.names[payload.game] || 'this game') + '!');
            }
          })
          .catch(() => {});
      }
    });
    window.addEventListener('online', () => {
      retryAttempt = 0;
      scheduleAutoSync('online', 300);
      syncGrowthEvents().catch(() => {});
    });
    window.addEventListener('pageshow', () => {
      scheduleAutoSync('pageshow', 850);
      syncGrowthEvents().catch(() => {});
    });
    window.addEventListener('focus', () => {
      scheduleAutoSync('focus', 1000);
      syncGrowthEvents().catch(() => {});
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        scheduleAutoSync('foreground', 650);
      } else if (autoSyncEnabled()) {
        autoSaveProgress('background').catch(() => {});
      }
    });

    setTimeout(() => {
      scheduleAutoSync('cloud-ready', 200);
      syncGrowthEvents().catch(() => {});
      refreshTesterAccess().catch(() => {});
    }, 0);
  }

  window.EarnlyCloud = {
    ready:!!client,
    client,
    session,
    user,
    testerAccess,
    refreshTesterAccess,
    profile,
    updatePublicProfile,
    ensurePlayerUsername,
    usernameForm,
    leaderboard,
    submitLeaderboardScore,
    reportLeaderboardPlayer,
    signUp,
    signIn,
    signInAndRestore,
    signInForStudioLink,
    adoptStudioLinkedSession,
    sendPasswordReset,
    updatePassword,
    isPasswordRecovery,
    cancelPasswordRecovery,
    signOut,
    deleteAccount,
    cloudSaveInfo,
    walletInfo,
    dailyGiftStatus,
    claimDailyGift,
    adBonus,
    arcadeChallenge,
    spendContinue,
    continueReceipt,
    syncServerRewards,
    syncGrowthEvents,
    growthSyncEnabled,
    maybeRestoreFreshDevice,
    saveProgress,
    autoSaveProgress,
    scheduleAutoSync,
    autoSyncEnabled,
    setAutoSyncEnabled,
    cloudConflict,
    checkSaveConflict,
    restoreProgress
  };
  if (client) window.dispatchEvent(new CustomEvent('earnly-cloud-ready'));
})();
