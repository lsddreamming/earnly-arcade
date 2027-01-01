// Retired driving game: keep old bookmarks useful without consuming a play.
if (/\/dodger\.html$/i.test(location.pathname)) location.replace('neondrift.html');
// Earnly web game engine. Native builds can attach rewarded ads through Capacitor.
// Force a unique Star Defender URL so iPhone Safari/WebKit cannot reuse a stale
// pre-fix document from history or an older service-worker cache.
(function forceFreshStarDefenderDocument(){
  try {
    if (!/\/stardefender\.html$/i.test(location.pathname)) return;
    const build = '20260925d';
    const url = new URL(location.href);
    if (url.searchParams.get('sd') === build) return;
    url.searchParams.set('sd', build);
    location.replace(url.href);
  } catch {}
})();

(function loadEarnlyNativeBridge(){
  try {
    if (!window.Capacitor?.isNativePlatform?.()) return;
    document.documentElement.classList.add('earnly-native');
    if (document.querySelector('script[data-earnly-native-ads]')) return;

    const script = document.createElement('script');
    script.src = 'native-ads.js';
    script.async = false;
    script.dataset.earnlyNativeAds = '1';
    script.addEventListener('error', () => {
      console.warn('Earnly native ad bridge failed to load.');
    }, { once:true });
    document.head.append(script);
  } catch {}
})();

// Web provider is independently gated; the iOS bridge remains separate.
if (!window.Capacitor?.isNativePlatform?.() && /^https?:$/.test(location.protocol)) {
  const webAds = document.createElement('script');
  webAds.src = 'web-ads.js?v=h5prep1';
  document.head.append(webAds);
}

const Arcade = (() => {
  const names = {
    snake: 'Snake',
    blockDrop: 'Block Drop',
    tapRush: 'Tap Rush',
    memory: 'Memory Match',
    brickBreaker: 'Brick Breaker',
    jungleHopper: 'Jungle Hopper',
    towerStack: 'Tower Stack',
    coinCatch: 'Coin Catch',
    colorMatch: 'Color Match',
    paddleRally: 'Paddle Rally',
    laneRunner: 'Lane Runner',
    safeCracker: 'Safe Cracker',
    neonDrift: 'Neon Drift',
    turboKart: 'Turbo Kart',
    mergeRush: 'Merge Rush',
    perfectDrop: 'Perfect Drop',
    spiralDrop: 'Spiral Drop',
    shapeFit: 'Shape Fit 3D',
    bounceRun: 'Bounce Run',
    trafficEscape: 'Traffic Escape',
    starDefender: 'Star Defender',
    neonBreach: 'Neon Breach',
    neonMaze: 'Neon Maze'
  };

  const profileAvatars = {
    gamepad:'🎮',
    rocket:'🚀',
    bolt:'⚡',
    fire:'🔥',
    alien:'👾',
    frog:'🐸',
    brain:'🧠',
    trophy:'🏆',
    gem:'💎',
    fox:'🦊',
    cat:'🐱',
    dog:'🐶',
    robot:'🤖',
    snake:'🐍',
    star:'⭐',
    crown:'👑'
  };

  const bestConfig = {
    snake: { key: 'snakeBest', label: 'apples', lower: false },
    blockDrop: { key: 'blockDropBestLines', label: 'lines', lower: false },
    tapRush: { key: 'tapRushBest', label: 'hits', lower: false },
    memory: { key: 'memoryBestMoves', label: 'moves', lower: true },
    dodger: { key: 'dodgerBest', label: 'seconds', lower: false },
    brickBreaker: { key: 'brickBreakerBest', label: 'bricks', lower: false },
    jungleHopper: { key: 'jungleHopperBest', label: 'vines', lower: false },
    towerStack: { key: 'towerStackBest', label: 'floors', lower: false },
    coinCatch: { key: 'coinCatchBest', label: 'catches', lower: false },
    colorMatch: { key: 'colorMatchBest', label: 'matches', lower: false },
    paddleRally: { key: 'paddleRallyBest', label: 'rallies', lower: false },
    laneRunner: { key: 'laneRunnerBest', label: 'seconds', lower: false },
    safeCracker: { key: 'safeCrackerBest', label: 'locks', lower: false },
    turboKart: { key: 'turboKartBest', label: 'points', lower: false },
    neonDrift: { key: 'neonDriftBest', label: 'points', lower: false },
    mergeRush: { key: 'mergeRushBest', label: 'points', lower: false },
    perfectDrop: { key: 'perfectDropBest', label: 'hits', lower: false },
    spiralDrop: { key: 'spiralDropBest', label: 'rows', lower: false },
    shapeFit: { key: 'shapeFitBest', label: 'correct', lower: false },
    bounceRun: { key: 'bounceRunBest', label: 'distance', lower: false },
    trafficEscape: { key: 'trafficEscapeBest', label: 'cars', lower: false },
    starDefender: { key: 'starDefenderBest', label: 'points', lower: false },
    neonBreach: { key: 'neonBreachBest', label: 'points', lower: false },
    neonMaze: { key: 'neonMazeBest', label: 'cells', lower: false }
  };

  const FREE_PLAYS = 3;
  const PLAY_AD_BONUS = 1;
  const PLAY_AD_DAILY_LIMIT = 2;
  const DAILY_BONUS = 10;
  const DAILY_MISSION_VERSION = '1';
  const CHALLENGE_VERSION = '6';
  const BASE_GAME_XP = 10;
  const ACHIEVEMENT_XP = 25;
  const WEEKLY_ALL_CLEAR_XP = 100;
  const DATA_SCHEMA_VERSION = 1;
  const APP_VERSION = '1.1.0';

  const streakRewardDefinitions = [
    { days:3, icon:'🔥', title:'3-Day Streak', rewardXP:25 },
    { days:7, icon:'📅', title:'7-Day Streak', rewardXP:50 },
    { days:14, icon:'⚡', title:'14-Day Streak', rewardXP:100 }
  ];

  const weeklyMissionDefinitions = [
    { id:'games10', icon:'🎮', title:'Arcade Regular', description:'Finish 10 games this week', goal:10, rewardXP:40, type:'games' },
    { id:'variety4', icon:'🗺️', title:'Mix It Up', description:'Finish 4 different games this week', goal:4, rewardXP:50, type:'variety' },
    { id:'jungle20', icon:'🐸', title:'Jungle Trek', description:'Pass 20 total vines in Jungle Hopper', goal:20, rewardXP:50, type:'metric', game:'jungleHopper' },
    { id:'tower25', icon:'🏗️', title:'Sky Builder', description:'Stack 25 total Tower Stack floors', goal:25, rewardXP:50, type:'metric', game:'towerStack' }
  ];

  const dailyMissionDefinitions = [
    { id:'play3', icon:'🎮', title:'Warm Up', description:'Finish 3 games today', goal:3, rewardXP:20, type:'games' },
    { id:'variety2', icon:'🗺️', title:'Mix It Up', description:'Finish 2 different games today', goal:2, rewardXP:25, type:'variety' },
    { id:'coins15', icon:'🪙', title:'Coin Hunt', description:'Earn 15 Arcade Coins today', goal:15, rewardXP:25, type:'coins' }
  ];

  const challengeDefinitions = [
    { id:'variety', title:'🎮 Arcade Explorer', description:'Finish 2 different games today', goal:2, reward:8, type:'variety' },
    { id:'snake10', title:'🐍 Snake Run', description:'Eat 10 apples in one Snake run', goal:10, reward:10, type:'score', game:'snake' },
    { id:'block3', title:'🧱 Line Clearer', description:'Clear 3 lines in one Block Drop game', goal:3, reward:8, type:'score', game:'blockDrop' },
    { id:'tap20', title:'🎯 Quick Fingers', description:'Hit 20 targets in one Tap Rush game', goal:20, reward:8, type:'score', game:'tapRush' },
    { id:'brick15', title:'💥 Brick Smasher', description:'Break 15 bricks in one Brick Breaker run', goal:15, reward:8, type:'score', game:'brickBreaker' },
    { id:'jungle8', title:'🐸 Vine Hopper', description:'Pass 8 vines in Jungle Hopper', goal:8, reward:10, type:'score', game:'jungleHopper' },
    { id:'tower10', title:'🏗️ High Rise', description:'Stack 10 floors in Tower Stack', goal:10, reward:10, type:'score', game:'towerStack' },
    { id:'memory', title:'🧠 Memory Master', description:'Finish one Memory Match board today', goal:1, reward:8, type:'complete', game:'memory' },
    { id:'coinCatch15', title:'💰 Coin Magnet', description:'Catch 15 coins in one Coin Catch run', goal:15, reward:10, type:'score', game:'coinCatch' },
    { id:'colorMatch18', title:'🎨 Color Brain', description:'Get 18 correct matches in Color Match', goal:18, reward:10, type:'score', game:'colorMatch' },
    { id:'paddleRally12', title:'🏓 Rally Time', description:'Return 12 balls in one Paddle Rally run', goal:12, reward:10, type:'score', game:'paddleRally' },
    { id:'laneRunner20', title:'🏎️ Highway Run', description:'Survive 20 seconds in Lane Runner', goal:20, reward:10, type:'score', game:'laneRunner' },
    { id:'safeCracker8', title:'🔐 Crack the Safe', description:'Crack 8 locks in one Safe Cracker run', goal:8, reward:10, type:'score', game:'safeCracker' },
    { id:'neonDrift750', title:'🏁 Midnight Driver', description:'Score 750 points in Neon Drift', goal:750, reward:10, type:'score', game:'neonDrift' },
    { id:'mergeRush800', title:'🔢 Merge Machine', description:'Score 800 points in Merge Rush', goal:800, reward:10, type:'score', game:'mergeRush' },
    { id:'perfectDrop10', title:'🎯 Drop Zone', description:'Land 10 hits in Perfect Drop', goal:10, reward:10, type:'score', game:'perfectDrop' },
    { id:'spiralDrop10', title:'🌀 Spiral Dive', description:'Pass 10 rows in Spiral Drop', goal:10, reward:10, type:'score', game:'spiralDrop' },
    { id:'shapeFit10', title:'🧠 Shape Solver', description:'Get 10 correct in Shape Fit', goal:10, reward:10, type:'score', game:'shapeFit' },
    { id:'bounceRun100', title:'⚪ Bounce Distance', description:'Reach 100 distance in Bounce Run', goal:100, reward:10, type:'score', game:'bounceRun' },
    { id:'trafficEscape10', title:'🚦 Traffic Clear', description:'Clear 10 cars in Traffic Escape', goal:10, reward:10, type:'score', game:'trafficEscape' }
  ];

  function dateKey(date = new Date()) {
    return date.getFullYear() + '-' +
      String(date.getMonth() + 1).padStart(2, '0') + '-' +
      String(date.getDate()).padStart(2, '0');
  }

  function yesterdayKey() {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    return dateKey(d);
  }

  function number(key) {
    const n = Number(localStorage.getItem(key));
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
  }

  function setNumber(key, value) {
    localStorage.setItem(key, String(Math.max(0, Math.floor(Number(value) || 0))));
  }

  function applyServerWallet(wallet) {
    if (!wallet || typeof wallet !== 'object') return null;

    const balance = Math.max(0, Math.floor(Number(wallet.balance) || 0));
    const before = {
      balance:number('points'),
      lifetime:number('lifetimePoints')
    };
    // Purchased/granted Coins can make balance larger than lifetime earnings.
    // Only an explicit cumulative-earned value may replace this counter.
    const lifetime = wallet.lifetime_earned == null
      ? before.lifetime
      : Math.max(0, Math.floor(Number(wallet.lifetime_earned) || 0));

    setNumber('points', balance);
    setNumber('lifetimePoints', lifetime);

    const detail = {
      balance,
      lifetime,
      previousBalance:before.balance,
      previousLifetime:before.lifetime
    };
    window.dispatchEvent(new CustomEvent('earnly-wallet-change', { detail }));
    return detail;
  }

  const textScaleOptions = {
    compact:100,
    comfortable:110,
    large:120,
    xlarge:130
  };

  function textScale() {
    const saved = localStorage.getItem('arcadeTextScale');
    return Object.prototype.hasOwnProperty.call(textScaleOptions, saved) ? saved : 'comfortable';
  }

  function textScalePercent() {
    return textScaleOptions[textScale()];
  }

  function applyTextScale() {
    const scale = textScale();
    const percent = textScaleOptions[scale];
    document.documentElement.style.setProperty('-webkit-text-size-adjust', percent + '%');
    document.documentElement.style.setProperty('text-size-adjust', percent + '%');
    document.documentElement.dataset.textScale = scale;
    return { scale, percent };
  }

  function setTextScale(scale) {
    if (!Object.prototype.hasOwnProperty.call(textScaleOptions, scale)) return applyTextScale();
    localStorage.setItem('arcadeTextScale', scale);
    const result = applyTextScale();
    queueEvent('text_scale_changed', result);
    window.dispatchEvent(new CustomEvent('earnly-text-scale-change', { detail:result }));
    return result;
  }

  function readArray(key) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || '[]');
      return Array.isArray(value) ? value : [];
    } catch {
      return [];
    }
  }

  function writeArray(key, value) {
    localStorage.setItem(key, JSON.stringify(Array.from(new Set(value))));
  }

  function randomId(prefix = 'evt') {
    if (crypto && typeof crypto.randomUUID === 'function') {
      return prefix + '_' + crypto.randomUUID();
    }
    return prefix + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 10);
  }

  function deviceId() {
    let id = localStorage.getItem('arcadeDeviceId');
    if (!id) {
      id = randomId('device');
      localStorage.setItem('arcadeDeviceId', id);
    }
    return id;
  }

  function pendingSyncEvents() {
    try {
      const events = JSON.parse(localStorage.getItem('arcadeSyncQueue') || '[]');
      return Array.isArray(events) ? events : [];
    } catch {
      return [];
    }
  }

  function cleanAttributionToken(value, max = 64) {
    return String(value || '')
      .trim()
      .slice(0, max)
      .replace(/[^A-Za-z0-9._-]/g, '');
  }

  function readAttribution(key) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || 'null');
      return value && typeof value === 'object' ? value : null;
    } catch {
      return null;
    }
  }

  function acquisitionContext() {
    return {
      first:readAttribution('arcadeAcquisitionFirst'),
      latest:readAttribution('arcadeAcquisitionLatest')
    };
  }

  function captureAcquisition() {
    const params = new URLSearchParams(location.search || '');
    const incoming = {
      creator:cleanAttributionToken(params.get('ref') || params.get('creator'), 40),
      source:cleanAttributionToken(params.get('utm_source') || params.get('source'), 40),
      campaign:cleanAttributionToken(params.get('utm_campaign') || params.get('campaign'), 64),
      content:cleanAttributionToken(params.get('utm_content') || params.get('content'), 64),
      challenge:cleanAttributionToken(params.get('challenge'), 64)
    };
    const meaningful = Object.values(incoming).some(Boolean);
    if (!meaningful) return acquisitionContext();

    const touch = {
      ...incoming,
      path:(location.pathname.split('/').pop() || 'index.html').slice(0, 80),
      capturedAt:new Date().toISOString()
    };

    const existingFirst = readAttribution('arcadeAcquisitionFirst');
    if (!existingFirst) localStorage.setItem('arcadeAcquisitionFirst', JSON.stringify(touch));
    localStorage.setItem('arcadeAcquisitionLatest', JSON.stringify(touch));

    const signature = JSON.stringify(incoming);
    if (sessionStorage.getItem('arcadeAcquisitionSession') !== signature) {
      sessionStorage.setItem('arcadeAcquisitionSession', signature);
      queueEvent('acquisition_attributed', {
        ...incoming,
        firstTouch:!existingFirst,
        landingPath:touch.path
      });
    }

    return acquisitionContext();
  }

  function queueEvent(type, payload = {}) {
    const events = pendingSyncEvents();
    events.push({
      id:randomId('event'),
      type:String(type || 'activity'),
      deviceId:deviceId(),
      createdAt:new Date().toISOString(),
      schemaVersion:DATA_SCHEMA_VERSION,
      payload
    });
    localStorage.setItem('arcadeSyncQueue', JSON.stringify(events.slice(-250)));
    const queued = events[events.length - 1];
    window.dispatchEvent(new CustomEvent('earnly-data-change', {
      detail:{ type:queued.type, payload:queued.payload, eventId:queued.id }
    }));
    return queued;
  }

  function trackEvent(type, payload = {}) {
    return queueEvent(type, payload);
  }

  function syncStatus() {
    const events = pendingSyncEvents();
    return {
      deviceId:deviceId(),
      pending:events.length,
      oldest:events.length ? events[0].createdAt : null,
      backendConnected:false
    };
  }

  function clearSyncEvents(ids = null) {
    if (!ids) {
      localStorage.setItem('arcadeSyncQueue', '[]');
      return 0;
    }
    const remove = new Set(Array.isArray(ids) ? ids : [ids]);
    const remainingEvents = pendingSyncEvents().filter(event => !remove.has(event.id));
    localStorage.setItem('arcadeSyncQueue', JSON.stringify(remainingEvents));
    return remainingEvents.length;
  }

  function isEarnlyDataKey(key) {
    if (!key) return false;
    if (['points','lifetimePoints','gamesCompletedEver','dailyStreak','lastDailyBonusDate','streakRewardClaims'].includes(key)) return true;
    if (key.startsWith('arcade')) return true;
    if (key.startsWith('weekly')) return true;
    if (key.startsWith('gameRuns_') || key.startsWith('gameMetricTotal_')) return true;

    // Retired games remain transferable without joining the active catalog.
    return [...Object.keys(names), 'blockGrid', 'dodger'].some(game =>
      key === game + 'Best' ||
      key === game + 'BestLines' ||
      key === game + 'BestMoves' ||
      key === game + 'GamesPlayed' ||
      key === game + 'BonusPlays' ||
      key === game + 'PlayAdUnlocks'
    );
  }

  const deviceOnlyKeys = new Set([
    'arcadeDeviceId',
    'arcadeSyncQueue',
    'arcadeInstalled',
    'arcadeOnboardingSeen',
    'arcadeTransferDismissed',
    'arcadeTransferRestored',
    'arcadeLastCloudSave',
    'arcadeLastCloudRestore',
    'arcadeLastCloudHash',
    'arcadeCloudConflict',
    'arcadeCloudSyncError',
    'arcadeFreshDeviceRestoreDone'
  ]);

  function snapshotData() {
    const data = {};
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!isEarnlyDataKey(key) || deviceOnlyKeys.has(key)) continue;
      data[key] = localStorage.getItem(key);
    }

    return {
      app:'Earnly Arcade',
      schemaVersion:DATA_SCHEMA_VERSION,
      exportedAt:new Date().toISOString(),
      deviceId:deviceId(),
      data
    };
  }

  const TRANSFER_PREFIX = 'EARNLY1.';

  function hasMeaningfulProgress() {
    if (
      number('points') > 0 ||
      number('lifetimePoints') > 0 ||
      number('arcadeXP') > 0 ||
      number('gamesCompletedEver') > 0 ||
      number('dailyStreak') > 0
    ) return true;

    const customName = (localStorage.getItem('arcadeProfileName') || '').trim();
    if (customName && customName !== 'Player') return true;
    if (readArray('arcadeRecentGames').length || readArray('arcadeHistory').length) return true;

    return Object.values(bestConfig).some(config => number(config.key) > 0);
  }

  function encodeTransferPayload(value) {
    const bytes = new TextEncoder().encode(value);
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  function decodeTransferPayload(value) {
    let base64 = String(value || '').replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4) base64 += '=';
    const binary = atob(base64);
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  function transferCode() {
    return TRANSFER_PREFIX + encodeTransferPayload(JSON.stringify(snapshotData()));
  }

  async function copyTransferCode() {
    const code = transferCode();
    if (!navigator.clipboard || typeof navigator.clipboard.writeText !== 'function') {
      return { copied:false, code, saved:Object.keys(snapshotData().data).length };
    }
    await navigator.clipboard.writeText(code);
    const snapshot = snapshotData();
    logActivity('backup', 'Progress transfer code copied', Object.keys(snapshot.data).length + ' saved data items');
    return { copied:true, code, saved:Object.keys(snapshot.data).length };
  }

  function restoreTransferCode(code) {
    const cleaned = String(code || '').trim();
    if (!cleaned.startsWith(TRANSFER_PREFIX)) {
      throw new Error('That is not a valid Earnly progress code.');
    }

    let snapshot;
    try {
      snapshot = JSON.parse(decodeTransferPayload(cleaned.slice(TRANSFER_PREFIX.length)));
    } catch {
      throw new Error('That Earnly progress code could not be read.');
    }

    const result = restoreSnapshot(snapshot);
    localStorage.setItem('arcadeTransferRestored', '1');
    localStorage.removeItem('arcadeTransferDismissed');
    return result;
  }

  async function restoreTransferFromClipboard() {
    if (!navigator.clipboard || typeof navigator.clipboard.readText !== 'function') {
      throw new Error('Clipboard access is not available here. Paste the code on Account & Data instead.');
    }
    const code = await navigator.clipboard.readText();
    if (!code) throw new Error('No Earnly progress code was found on the clipboard.');
    return restoreTransferCode(code);
  }

  function downloadBackup() {
    const snapshot = snapshotData();
    const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type:'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'earnly-backup-' + dateKey() + '.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1200);
    logActivity('backup', 'Progress backup created', Object.keys(snapshot.data).length + ' saved data items');
    return snapshot;
  }

  function restoreSnapshot(snapshot) {
    if (!snapshot || snapshot.app !== 'Earnly Arcade' || !snapshot.data || typeof snapshot.data !== 'object') {
      throw new Error('That file is not a valid Earnly backup.');
    }

    if (Number(snapshot.schemaVersion) > DATA_SCHEMA_VERSION) {
      throw new Error('This backup was created by a newer Earnly version.');
    }

    const keepDeviceId = deviceId();
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (isEarnlyDataKey(key) && !deviceOnlyKeys.has(key)) keysToRemove.push(key);
    }
    keysToRemove.forEach(key => localStorage.removeItem(key));

    let restored = 0;
    Object.entries(snapshot.data).forEach(([key, value]) => {
      if (!isEarnlyDataKey(key) || deviceOnlyKeys.has(key)) return;
      if (typeof value !== 'string') return;
      localStorage.setItem(key, value);
      restored += 1;
    });

    localStorage.setItem('arcadeDeviceId', keepDeviceId);
    queueEvent('backup_restored', {
      sourceExportedAt:snapshot.exportedAt || null,
      restoredKeys:restored
    });
    logActivity('backup', 'Progress backup restored', restored + ' data items restored');

    return { restored, deviceId:keepDeviceId };
  }

  async function restoreBackupFile(file) {
    if (!file || typeof file.text !== 'function') throw new Error('Choose an Earnly backup file first.');
    const text = await file.text();
    let snapshot;
    try {
      snapshot = JSON.parse(text);
    } catch {
      throw new Error('That backup file could not be read.');
    }
    return restoreSnapshot(snapshot);
  }

  function weekKey(date = new Date()) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const day = d.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    return dateKey(d);
  }

  function nextWeekDate() {
    const d = new Date();
    const day = d.getDay();
    const daysUntilMonday = day === 0 ? 1 : 8 - day;
    d.setDate(d.getDate() + daysUntilMonday);
    d.setHours(0,0,0,0);
    return d;
  }

  function refreshWeekly() {
    const key = weekKey();
    if (localStorage.getItem('arcadeWeekKey') === key) return;

    localStorage.setItem('arcadeWeekKey', key);
    setNumber('weeklyGamesCompleted', 0);
    localStorage.setItem('weeklyDistinctGames', '[]');
    localStorage.setItem('weeklyClaimedMissions', '[]');
    localStorage.setItem('weeklyAllClearClaimed', '0');

    Object.keys(names).forEach(game => {
      setNumber('weeklyMetric_' + game, 0);
    });
  }

  function logActivity(type, title, detail = '') {
    let items = [];
    try {
      items = JSON.parse(localStorage.getItem('arcadeActivity') || '[]');
      if (!Array.isArray(items)) items = [];
    } catch {
      items = [];
    }

    items.unshift({
      type:String(type || 'activity'),
      title:String(title || 'Arcade activity'),
      detail:String(detail || ''),
      time:new Date().toISOString()
    });

    localStorage.setItem('arcadeActivity', JSON.stringify(items.slice(0, 40)));
  }

  function activity() {
    try {
      const items = JSON.parse(localStorage.getItem('arcadeActivity') || '[]');
      return Array.isArray(items) ? items : [];
    } catch {
      return [];
    }
  }

  function updateWeekly(game, metric) {
    refreshWeekly();

    setNumber('weeklyGamesCompleted', number('weeklyGamesCompleted') + 1);

    const distinct = readArray('weeklyDistinctGames');
    if (!distinct.includes(game)) {
      distinct.push(game);
      writeArray('weeklyDistinctGames', distinct);
    }

    const amount = Math.max(0, Math.floor(Number(metric) || 0));
    if (amount) {
      setNumber('weeklyMetric_' + game, number('weeklyMetric_' + game) + amount);
    }
  }

  function weeklyProgressFor(mission) {
    refreshWeekly();

    if (mission.type === 'games') return number('weeklyGamesCompleted');
    if (mission.type === 'variety') return readArray('weeklyDistinctGames').length;
    if (mission.type === 'metric') return number('weeklyMetric_' + mission.game);
    return 0;
  }

  function weeklyStatus() {
    refreshWeekly();
    const claimed = new Set(readArray('weeklyClaimedMissions'));
    const missions = weeklyMissionDefinitions.map(mission => {
      const rawProgress = weeklyProgressFor(mission);
      const progress = Math.min(mission.goal, rawProgress);
      return {
        ...mission,
        progress,
        complete:progress >= mission.goal,
        claimed:claimed.has(mission.id)
      };
    });

    const completed = missions.filter(mission => mission.complete).length;
    const claimedCount = missions.filter(mission => mission.claimed).length;

    return {
      weekKey:weekKey(),
      missions,
      completed,
      claimedCount,
      total:missions.length,
      allComplete:completed === missions.length,
      allClaimed:claimedCount === missions.length,
      allClearClaimed:localStorage.getItem('weeklyAllClearClaimed') === '1',
      allClearRewardXP:WEEKLY_ALL_CLEAR_XP,
      nextReset:nextWeekDate().toISOString()
    };
  }

  function claimWeeklyMission(id) {
    const status = weeklyStatus();
    const mission = status.missions.find(item => item.id === id);
    if (!mission || !mission.complete || mission.claimed) return false;

    const claimed = readArray('weeklyClaimedMissions');
    claimed.push(id);
    writeArray('weeklyClaimedMissions', claimed);

    const xpResult = addXP(mission.rewardXP);
    logActivity('weekly', mission.title + ' claimed', '+' + mission.rewardXP + ' XP');

    const after = weeklyStatus();
    let allClearXP = 0;
    let weeklyBadgeUnlocked = false;

    if (after.allClaimed && !after.allClearClaimed) {
      localStorage.setItem('weeklyAllClearClaimed', '1');
      setNumber('weeklyClearsEver', number('weeklyClearsEver') + 1);
      const bonus = addXP(WEEKLY_ALL_CLEAR_XP);
      allClearXP = WEEKLY_ALL_CLEAR_XP;
      weeklyBadgeUnlocked = number('weeklyClearsEver') === 1;
      logActivity('weekly', '🏅 Weekly Sweep completed', '+' + WEEKLY_ALL_CLEAR_XP + ' bonus XP');
      feedback(weeklyBadgeUnlocked ? 'achievement' : 'level');
      toast('🏅 Weekly Sweep! +' + WEEKLY_ALL_CLEAR_XP + ' bonus XP');
      return {
        mission,
        xp:mission.rewardXP,
        leveledUp:xpResult.leveledUp || bonus.leveledUp,
        level:bonus.status.level,
        allClearXP,
        weeklyBadgeUnlocked
      };
    }

    feedback(xpResult.leveledUp ? 'level' : 'success');
    toast(mission.icon + ' Mission claimed · +' + mission.rewardXP + ' XP');

    return {
      mission,
      xp:mission.rewardXP,
      leveledUp:xpResult.leveledUp,
      level:xpResult.status.level,
      allClearXP,
      weeklyBadgeUnlocked
    };
  }

  function profileName() {
    const value = (localStorage.getItem('arcadeProfileName') || 'Player').trim();
    return value || 'Player';
  }

  function profileIconKey() {
    const saved = localStorage.getItem('arcadeProfileIcon') || 'gamepad';
    return Object.prototype.hasOwnProperty.call(profileAvatars, saved) ? saved : 'gamepad';
  }

  function profileIcon() {
    return profileAvatars[profileIconKey()] || profileAvatars.gamepad;
  }

  function setProfileIcon(value) {
    const key = Object.prototype.hasOwnProperty.call(profileAvatars, value) ? value : 'gamepad';
    localStorage.setItem('arcadeProfileIcon', key);
    queueEvent('profile_icon_changed', { avatarKey:key });
    return { key, emoji:profileAvatars[key] };
  }

  function leaderboardUsername() {
    return (localStorage.getItem('arcadeUsername') || '').trim();
  }


  function setProfileName(value) {
    const cleaned = String(value || '')
      .replace(/[<>]/g, '')
      .trim()
      .slice(0, 18);
    localStorage.setItem('arcadeProfileName', cleaned || 'Player');
    queueEvent('profile_name_changed', { name:profileName() });
    return profileName();
  }

  function ensureXPMigration() {
    if (localStorage.getItem('arcadeXPMigrated') === '1') return;

    if (localStorage.getItem('arcadeXP') === null) {
      const legacyAchievements = achievementDefinitions().filter(item => item.unlocked).length;
      const legacyXP =
        number('gamesCompletedEver') * BASE_GAME_XP +
        legacyAchievements * ACHIEVEMENT_XP;
      setNumber('arcadeXP', legacyXP);
    }

    localStorage.setItem('arcadeXPMigrated', '1');
  }

  function xpStatus() {
    ensureXPMigration();
    const xp = number('arcadeXP');
    let level = 1;
    let spent = 0;
    let needed = 100;

    while (xp >= spent + needed) {
      spent += needed;
      level += 1;
      needed = 100 + (level - 1) * 50;
    }

    const current = xp - spent;
    return {
      xp,
      level,
      current,
      needed,
      progress: needed ? Math.min(100, current / needed * 100) : 100
    };
  }

  function addXP(amount) {
    amount = Math.max(0, Math.floor(Number(amount) || 0));
    const before = xpStatus();
    if (amount) setNumber('arcadeXP', before.xp + amount);
    const after = xpStatus();
    if (amount) {
      queueEvent('xp_award', {
        amount,
        beforeLevel:before.level,
        afterLevel:after.level,
        totalXP:after.xp
      });
    }
    return {
      amount,
      beforeLevel: before.level,
      afterLevel: after.level,
      leveledUp: after.level > before.level,
      status: after
    };
  }

  function favorites() {
    return readArray('arcadeFavorites').filter(game => names[game]);
  }

  function isFavorite(game) {
    return favorites().includes(game);
  }

  function toggleFavorite(game) {
    if (!names[game]) return favorites();
    const list = favorites();
    const index = list.indexOf(game);
    if (index >= 0) list.splice(index, 1);
    else list.unshift(game);
    writeArray('arcadeFavorites', list.slice(0, 8));
    const updated = favorites();
    queueEvent('favorite_changed', { game, favorite:updated.includes(game) });
    return updated;
  }

  const standaloneRecentGames = new Set([
    'bubblePop', 'bigFishEnergy', 'spuddyDefense', 'spudsEmpire', 'neonSlice',
    'crystalCommand', 'spuddyTurf', 'harborGetaway', 'earnlyStreetRacing', 'spuddyEvolution', 'spudsKitchen', 'metalMayhem', 'skyTownFlyer', 'spudSlopes', 'spudLaunch', 'rainline', 'neonGetaway', 'taterTide', 'boltBrawl', 'goldenAcres'
  ]);

  function playedGames() {
    const games = readArray('arcadeRecentGames').map(game => game === 'dodger' ? 'neonDrift' : game);
    return [...new Set(games)].filter(game => Object.hasOwn(names, game) || standaloneRecentGames.has(game));
  }

  function recentGames() {
    return playedGames().slice(0, 5);
  }

  function markRecent(game) {
    if (!Object.hasOwn(names, game)) return recentGames();
    const updated = [game, ...playedGames().filter(item => item !== game)];
    try { localStorage.setItem('arcadeRecentGames', JSON.stringify(updated)); } catch { /* Gameplay remains available. */ }
    return updated.slice(0, 5);
  }

  function repairGameStats() {
    const repairKey = 'arcadeGameStatsRepairV1';
    if (localStorage.getItem(repairKey) === '1') return { repaired:false, reason:'already-done' };

    const trackedRuns = Object.keys(names).reduce(
      (sum, game) => sum + number('gameRuns_' + game),
      0
    );

    // v0.15.9 and earlier recorded completed games in Activity but did not
    // increment the per-game run counters used by Profile/Stats.
    if (trackedRuns > 0) {
      localStorage.setItem(repairKey, '1');
      return { repaired:false, reason:'already-tracked', trackedRuns };
    }

    const gameItems = activity().filter(item =>
      item &&
      item.type === 'game' &&
      / finished$/i.test(String(item.title || '').trim())
    );

    if (!gameItems.length) {
      localStorage.setItem(repairKey, '1');
      return { repaired:false, reason:'no-history' };
    }

    const nameToGame = Object.fromEntries(
      Object.entries(names).map(([game, name]) => [name, game])
    );
    const rebuilt = {};

    Object.keys(names).forEach(game => {
      rebuilt[game] = { runs:0, metricTotal:0 };
    });

    gameItems.forEach(item => {
      const title = String(item.title || '').replace(/ finished$/i, '').trim();
      const game = nameToGame[title];
      if (!game) return;

      const metricMatch = String(item.detail || '').trim().match(/^(\d+)/);
      const metric = metricMatch ? Math.max(0, Math.floor(Number(metricMatch[1]) || 0)) : 0;

      rebuilt[game].runs += 1;
      rebuilt[game].metricTotal += metric;
    });

    let rebuiltRuns = 0;
    Object.entries(rebuilt).forEach(([game, stats]) => {
      setNumber('gameRuns_' + game, stats.runs);
      setNumber('gameMetricTotal_' + game, stats.metricTotal);
      rebuiltRuns += stats.runs;
    });

    localStorage.setItem(repairKey, '1');
    queueEvent('game_stats_repaired', {
      rebuiltRuns,
      completedGames:number('gamesCompletedEver')
    });

    return { repaired:true, rebuiltRuns, rebuilt };
  }

  function gameStats(game) {
    if (!names[game]) {
      return { game, name:'Game', runs:0, metricTotal:0, average:0, best:{ value:0, display:'No score yet' } };
    }

    const runs = number('gameRuns_' + game);
    const metricTotal = number('gameMetricTotal_' + game);
    const average = runs ? Math.round(metricTotal / runs * 10) / 10 : 0;

    return {
      game,
      name:names[game],
      runs,
      metricTotal,
      average,
      best:best(game)
    };
  }

  function allGameStats() {
    return Object.keys(names).map(gameStats);
  }

  function mostPlayedGame() {
    const sorted = allGameStats()
      .filter(item => item.runs > 0)
      .sort((a,b) => b.runs - a.runs || b.best.value - a.best.value);
    return sorted[0] || null;
  }

  function streakRewardStatus() {
    const streak = number('dailyStreak');
    const claimed = new Set(readArray('streakRewardClaims').map(String));

    const rewards = streakRewardDefinitions.map(item => ({
      ...item,
      reached:streak >= item.days,
      claimed:claimed.has(String(item.days))
    }));

    return {
      streak,
      rewards,
      ready:rewards.filter(item => item.reached && !item.claimed).length,
      claimed:rewards.filter(item => item.claimed).length,
      total:rewards.length
    };
  }

  function claimStreakReward(days) {
    const status = streakRewardStatus();
    const reward = status.rewards.find(item => item.days === Number(days));
    if (!reward || !reward.reached || reward.claimed) return false;

    const claims = readArray('streakRewardClaims').map(String);
    claims.push(String(reward.days));
    writeArray('streakRewardClaims', claims);

    const xpResult = addXP(reward.rewardXP);
    logActivity('streak', reward.title + ' reward claimed', '+' + reward.rewardXP + ' XP');
    feedback(xpResult.leveledUp ? 'level' : 'success');
    toast(reward.icon + ' ' + reward.title + ' · +' + reward.rewardXP + ' XP');

    return {
      reward,
      xp:reward.rewardXP,
      leveledUp:xpResult.leveledUp,
      level:xpResult.status.level
    };
  }

  function repairLifetimeCounters() {
    // Balance and lifetime earned are independent: purchases increase balance,
    // and spending reduces it. Neither operation changes cumulative earnings.

    // Compatibility repair for saves/transfers created before gamesCompletedEver
    // was included in the transferable data set.
    if (number('gamesCompletedEver') > 0) return number('gamesCompletedEver');

    let activityCount = 0;
    try {
      const items = JSON.parse(localStorage.getItem('arcadeActivity') || '[]');
      if (Array.isArray(items)) {
        activityCount = items.filter(item =>
          item && (
            item.type === 'game' ||
            / finished$/i.test(String(item.title || '').trim())
          )
        ).length;
      }
    } catch {}

    const weeklyCount = number('weeklyGamesCompleted');
    const recovered = Math.max(activityCount, weeklyCount);
    if (recovered > 0) {
      setNumber('gamesCompletedEver', recovered);
      queueEvent('lifetime_counter_repaired', { gamesCompletedEver:recovered });
    }
    return recovered;
  }

  function stats() {
    const achievement = achievementSummary();
    const xp = xpStatus();
    return {
      name: profileName(),
      avatar: profileIcon(),
      avatarKey: profileIconKey(),
      username: leaderboardUsername(),
      level: xp.level,
      xp: xp.xp,
      gamesCompleted: number('gamesCompletedEver'),
      differentGames: readArray('arcadeGamesEver').filter(game => names[game]).length,
      lifetimeCoins: number('lifetimePoints'),
      currentCoins: number('points'),
      achievements: achievement.unlocked,
      totalAchievements: achievement.total,
      streak: number('dailyStreak'),
      favorites: favorites().length,
      favoriteGame: favorites()[0] || '',
      weeklyMissionsCompleted: weeklyStatus().completed,
      weeklyMissionsTotal: weeklyStatus().total,
      weeklyClears: number('weeklyClearsEver'),
      mostPlayedGame: mostPlayedGame()
    };
  }

  function dailyChallengeDefinition() {
    const seed = dateKey().split('-').join('').split('').reduce((sum, digit) => sum + Number(digit), 0);
    const challengeDay = localStorage.getItem('arcadeChallengeDay');
    const version = localStorage.getItem('arcadeChallengeVersion');

    // Keep today's challenge stable when the catalog expands.
    let poolSize = challengeDefinitions.length;
    if (challengeDay === dateKey() && version === '3') poolSize = Math.min(9, challengeDefinitions.length);
    else if (challengeDay === dateKey() && version === '4') poolSize = Math.min(14, challengeDefinitions.length);

    return challengeDefinitions[seed % poolSize];
  }

  function refreshDailyMissions() {
    const today = dateKey();
    if (localStorage.getItem('arcadeDailyMissionDay') === today &&
        localStorage.getItem('arcadeDailyMissionVersion') === DAILY_MISSION_VERSION) return;

    localStorage.setItem('arcadeDailyMissionDay', today);
    localStorage.setItem('arcadeDailyMissionVersion', DAILY_MISSION_VERSION);
    setNumber('arcadeDailyGames', 0);
    localStorage.setItem('arcadeDailyGamesList', '[]');
    localStorage.setItem('arcadeDailyMissionClaims', '[]');
  }

  function dailyMissionStatus() {
    refreshDailyMissions();
    refreshCoinEarnDay();
    const claimed = new Set(readArray('arcadeDailyMissionClaims'));
    const games = readArray('arcadeDailyGamesList');
    const completedGames = number('arcadeDailyGames');
    const earnedCoins = number('arcadeCoinsEarnedToday');

    const missions = dailyMissionDefinitions.map(mission => {
      let progress = 0;
      if (mission.type === 'games') progress = completedGames;
      else if (mission.type === 'variety') progress = games.length;
      else if (mission.type === 'coins') progress = earnedCoins;
      progress = Math.min(mission.goal, progress);
      return { ...mission, progress, complete:progress >= mission.goal, claimed:claimed.has(mission.id) };
    });
    return {
      missions,
      completed:missions.filter(item => item.complete).length,
      claimed:missions.filter(item => item.claimed).length,
      total:missions.length
    };
  }

  function updateDailyMissions(game) {
    refreshDailyMissions();
    setNumber('arcadeDailyGames', number('arcadeDailyGames') + 1);
    const games = readArray('arcadeDailyGamesList');
    if (game && !games.includes(game)) {
      games.push(game);
      writeArray('arcadeDailyGamesList', games);
    }
  }

  function claimDailyMission(id, options = {}) {
    const status = dailyMissionStatus();
    const mission = status.missions.find(item => item.id === id);
    if (!mission || !mission.complete || mission.claimed) return false;

    const claims = readArray('arcadeDailyMissionClaims');
    claims.push(mission.id);
    writeArray('arcadeDailyMissionClaims', claims);
    const xpResult = addXP(mission.rewardXP);
    logActivity('mission', mission.title + ' completed', '+' + mission.rewardXP + ' XP');
    if (!options.silent) {
      feedback(xpResult.leveledUp ? 'level' : 'success');
      toast(mission.icon + ' Daily mission complete · +' + mission.rewardXP + ' XP');
    }
    queueEvent('daily_mission_claimed', { id:mission.id, rewardXP:mission.rewardXP });
    window.dispatchEvent(new CustomEvent('earnly-mission-claimed', {
      detail:{ id:mission.id, title:mission.title, icon:mission.icon, rewardXP:mission.rewardXP }
    }));
    return { mission, xp:mission.rewardXP, leveledUp:xpResult.leveledUp, level:xpResult.status.level };
  }

  function refreshDaily() {
    const today = dateKey();

    if (localStorage.getItem('arcadePlayDay') !== today) {
      Object.keys(names).forEach(g => {
        setNumber(g + 'GamesPlayed', 0);
        setNumber(g + 'BonusPlays', 0);
        setNumber(g + 'PlayAdUnlocks', 0);
      });
      localStorage.setItem('arcadePlayDay', today);
    }

    const challengeDay = localStorage.getItem('arcadeChallengeDay');
    const challengeNeedsReset = challengeDay !== today;

    if (challengeNeedsReset) {
      localStorage.setItem('arcadeChallengeDay', today);
      localStorage.setItem('arcadeChallengeVersion', CHALLENGE_VERSION);
      setNumber('arcadeChallengeProgress', 0);
      localStorage.setItem('arcadeChallengeClaimed', '0');
      localStorage.setItem('arcadeChallengeGames', '[]');
    } else if (!localStorage.getItem('arcadeChallengeVersion')) {
      // Older installs without a version marker use the legacy pool for today.
      localStorage.setItem('arcadeChallengeVersion', '3');
    }

  }

  function hasUnlimitedPlays() {
    const cloudState = window.EarnlyCloud?.testerAccess?.();
    if (cloudState?.loaded === true) return cloudState.unlimitedPlays === true;
    return sessionStorage.getItem('earnlyUnlimitedPlays') === '1';
  }

  function remaining(g) {
    refreshDaily();
    if (hasUnlimitedPlays()) return FREE_PLAYS;
    return Math.max(0, FREE_PLAYS + number(g + 'BonusPlays') - number(g + 'GamesPlayed')) + (window.EarnlyPaidPlays?.remaining(g) || 0);
  }

  function resetPrototypePlays() {
    refreshDaily();
    Object.keys(names).forEach(g => {
      setNumber(g + 'GamesPlayed', 0);
      setNumber(g + 'BonusPlays', 0);
      setNumber(g + 'PlayAdUnlocks', 0);
    });
    localStorage.setItem('arcadePlayDay', dateKey());
    queueEvent('prototype_plays_reset', { games:Object.keys(names), freePlays:FREE_PLAYS });
    toast('🧪 Test plays reset · 3 free plays per game');
    window.dispatchEvent(new CustomEvent('earnly-prototype-plays-reset'));
    return Object.fromEntries(Object.keys(names).map(g => [g, remaining(g)]));
  }

  function playAdStatus(g) {
    refreshDaily();

    let used = number(g + 'PlayAdUnlocks');
    const legacyBonusPacks = Math.floor(number(g + 'BonusPlays') / PLAY_AD_BONUS);

    // Count bonus packs already earned today before this daily cap existed.
    if (legacyBonusPacks > used) {
      used = Math.min(PLAY_AD_DAILY_LIMIT, legacyBonusPacks);
      setNumber(g + 'PlayAdUnlocks', used);
    }

    return {
      used,
      limit: PLAY_AD_DAILY_LIMIT,
      remaining: Math.max(0, PLAY_AD_DAILY_LIMIT - used),
      bonus: PLAY_AD_BONUS,
      maxDailyPlays: FREE_PLAYS + PLAY_AD_BONUS * PLAY_AD_DAILY_LIMIT
    };
  }

  let consumeLocks = new Set();

  function consume(g) {
    // Treat consuming a play like a tiny transaction. A fast double-tap,
    // Enter+tap, or duplicate mobile event must never spend two plays before
    // the game has had a chance to enter its starting state.
    if (!g || consumeLocks.has(g) || !remaining(g)) return false;
    consumeLocks.add(g);

    try {
      const unlimited = hasUnlimitedPlays();
      if (!unlimited) {
        const dailyLeft=Math.max(0,FREE_PLAYS+number(g+'BonusPlays')-number(g+'GamesPlayed'));
        if (!dailyLeft) {
          if (!window.EarnlyPaidPlays?.tryConsume(g)) return false;
        } else setNumber(g + 'GamesPlayed', number(g + 'GamesPlayed') + 1);
      }
      markRecent(g);
      queueEvent('play_started', {
        game:g,
        playsUsed:number(g + 'GamesPlayed'),
        bonusPlays:number(g + 'BonusPlays'),
        unlimitedPlays:unlimited
      });
      return true;
    } finally {
      // Keep the lock through the rest of this event/frame, then allow the
      // next legitimate run to consume normally.
      requestAnimationFrame(() => consumeLocks.delete(g));
    }
  }

  function best(game) {
    const config = bestConfig[game];
    if (!config) return { value:0, label:'', display:'No score yet' };
    const value = number(config.key);
    return {
      value,
      label: config.label,
      display: value ? value + ' ' + config.label : 'No score yet'
    };
  }

  function setBest(game, value) {
    const config = bestConfig[game];
    value = Math.max(0, Math.floor(Number(value) || 0));
    if (!config || !value) return best(game);

    const current = number(config.key);
    const isBetter = !current || (config.lower ? value < current : value > current);
    if (isBetter) setNumber(config.key, value);
    return best(game);
  }

  function achievementDefinitions() {
    const memoryBest = number('memoryBestMoves');
    const lifetimeGames = readArray('arcadeGamesEver').length;

    return [
      { id:'first', icon:'🎮', title:'First Run', description:'Finish your first Earnly game', unlocked:number('gamesCompletedEver') >= 1 },
      { id:'explorer', icon:'🗺️', title:'Arcade Explorer', description:'Finish 4 different games', unlocked:lifetimeGames >= 4 },
      { id:'marathon25', icon:'🎮', title:'Arcade Marathon', description:'Complete 25 games', unlocked:number('gamesCompletedEver') >= 25 },
      { id:'collector', icon:'🪙', title:'Coin Collector', description:'Earn 100 lifetime Arcade Coins', unlocked:number('lifetimePoints') >= 100 },
      { id:'streak3', icon:'🔥', title:'Heating Up', description:'Reach a 3-day streak', unlocked:number('dailyStreak') >= 3 },
      { id:'streak7', icon:'📅', title:'Week Warrior', description:'Reach a 7-day streak', unlocked:number('dailyStreak') >= 7 },
      { id:'streak14', icon:'⚡', title:'Locked In', description:'Reach a 14-day streak', unlocked:number('dailyStreak') >= 14 },
      { id:'weeklySweep', icon:'🏅', title:'Weekly Sweep', description:'Claim every weekly mission in one week', unlocked:number('weeklyClearsEver') >= 1 },
      { id:'snake10', icon:'🐍', title:'Growing Fast', description:'Eat 10 apples in Snake', unlocked:number('snakeBest') >= 10 },
      { id:'snake25', icon:'🔥', title:'Snake Master', description:'Eat 25 apples in Snake', unlocked:number('snakeBest') >= 25 },
      { id:'block3', icon:'🧱', title:'Line Clearer', description:'Clear 3 lines in Block Drop', unlocked:number('blockDropBestLines') >= 3 },
      { id:'tap20', icon:'🎯', title:'Quick Fingers', description:'Hit 20 targets in Tap Rush', unlocked:number('tapRushBest') >= 20 },
      { id:'memory24', icon:'🧠', title:'Sharp Memory', description:'Clear Memory Match in 24 moves or fewer', unlocked:memoryBest > 0 && memoryBest <= 24 },
      { id:'brick20', icon:'💥', title:'Brick Smasher', description:'Break 20 bricks in Brick Breaker', unlocked:number('brickBreakerBest') >= 20 },
      { id:'jungle10', icon:'🐸', title:'Jungle Pro', description:'Pass 10 vines in Jungle Hopper', unlocked:number('jungleHopperBest') >= 10 },
      { id:'jungle25', icon:'🌿', title:'Deep Jungle', description:'Pass 25 vines in Jungle Hopper', unlocked:number('jungleHopperBest') >= 25 },
      { id:'jungle50', icon:'👑', title:'Vine Master', description:'Pass 50 vines in Jungle Hopper', unlocked:number('jungleHopperBest') >= 50 },
      { id:'jungle100', icon:'🏆', title:'Jungle Legend', description:'Pass 100 vines in Jungle Hopper', unlocked:number('jungleHopperBest') >= 100 },
      { id:'tower10', icon:'🏗️', title:'High Rise', description:'Stack 10 floors in Tower Stack', unlocked:number('towerStackBest') >= 10 },
      { id:'tower20', icon:'🏙️', title:'Skyline Builder', description:'Stack 20 floors in Tower Stack', unlocked:number('towerStackBest') >= 20 },
      { id:'coinCatch20', icon:'🪙', title:'Coin Magnet', description:'Catch 20 coins in Coin Catch', unlocked:number('coinCatchBest') >= 20 },
      { id:'colorMatch20', icon:'🎨', title:'Color Brain', description:'Get 20 matches in Color Match', unlocked:number('colorMatchBest') >= 20 },
      { id:'paddleRally15', icon:'🏓', title:'Rally Pro', description:'Return the ball 15 times in Paddle Rally', unlocked:number('paddleRallyBest') >= 15 },
      { id:'laneRunner25', icon:'🏎️', title:'Road Runner', description:'Survive 25 seconds in Lane Runner', unlocked:number('laneRunnerBest') >= 25 },
      { id:'safeCracker10', icon:'🔐', title:'Safe Cracker', description:'Crack 10 locks in Safe Cracker', unlocked:number('safeCrackerBest') >= 10 },
      ...(number('blockGridBest') >= 300 ? [{ id:'blockGrid300', icon:'🧩', title:'Grid Master', description:'Legacy Block Grid achievement', unlocked:true }] : []),
      { id:'neonDrift1500', icon:'🏁', title:'Midnight Ace', description:'Score 1,500 points in Neon Drift', unlocked:number('neonDriftBest') >= 1500 },
      { id:'mergeRush1024', icon:'🔢', title:'Merge Master', description:'Score 1,024 points in Merge Rush', unlocked:number('mergeRushBest') >= 1024 },
      { id:'perfectDrop12', icon:'🎯', title:'Dead Center', description:'Land 12 hits in Perfect Drop', unlocked:number('perfectDropBest') >= 12 },
      { id:'spiralDrop15', icon:'🌀', title:'Spiral Pro', description:'Pass 15 rings in Spiral Drop', unlocked:number('spiralDropBest') >= 15 },
      { id:'shapeFit12', icon:'🧠', title:'Shape Genius', description:'Get 12 correct in Shape Fit', unlocked:number('shapeFitBest') >= 12 },
      { id:'bounceRun150', icon:'⚪', title:'Bounce Runner', description:'Reach 150 distance in Bounce Run', unlocked:number('bounceRunBest') >= 150 },
      { id:'trafficEscape15', icon:'🚦', title:'Traffic Boss', description:'Clear 15 cars in Traffic Escape', unlocked:number('trafficEscapeBest') >= 15 }
    ];
  }

  function achievements() {
    return achievementDefinitions();
  }

  function achievementSummary() {
    const all = achievements();
    const unlocked = all.filter(item => item.unlocked);
    return { unlocked:unlocked.length, total:all.length, all };
  }

  function updateChallenge(game, metric) {
    refreshDaily();
    const challenge = dailyChallengeDefinition();
    const games = readArray('arcadeChallengeGames');

    if (!games.includes(game)) {
      games.push(game);
      writeArray('arcadeChallengeGames', games);
    }

    if (challenge.type === 'variety') {
      setNumber('arcadeChallengeProgress', Math.min(challenge.goal, games.length));
      return;
    }

    if (challenge.game !== game) return;

    if (challenge.type === 'complete') {
      setNumber('arcadeChallengeProgress', 1);
      return;
    }

    setNumber('arcadeChallengeProgress', Math.max(number('arcadeChallengeProgress'), Math.floor(Number(metric) || 0)));
  }

  function recordResult(game, metric, { publishBest = true, announceBest = true } = {}) {
    refreshDaily();

    const previousBest = best(game).value;
    const before = new Set(achievementDefinitions().filter(item => item.unlocked).map(item => item.id));
    const currentBest = setBest(game, metric);
    const config = bestConfig[game];
    const cleanMetric = Math.max(0, Math.floor(Number(metric) || 0));
    const newBest = !!config && cleanMetric > 0 && (
      !previousBest ||
      (config.lower ? cleanMetric < previousBest : cleanMetric > previousBest)
    );

    setNumber('gamesCompletedEver', number('gamesCompletedEver') + 1);
    setNumber('gameRuns_' + game, number('gameRuns_' + game) + 1);
    setNumber('gameMetricTotal_' + game, number('gameMetricTotal_' + game) + cleanMetric);

    const gamesEver = readArray('arcadeGamesEver');
    if (!gamesEver.includes(game)) {
      gamesEver.push(game);
      writeArray('arcadeGamesEver', gamesEver);
    }

    updateChallenge(game, metric);
    updateDailyMissions(game);
    updateWeekly(game, cleanMetric);

    const runLabel = config ? cleanMetric + ' ' + config.label : String(cleanMetric);
    logActivity(
      'game',
      (names[game] || 'Game') + ' finished',
      runLabel + (newBest ? ' · New best' : '')
    );

    const after = achievementDefinitions().filter(item => item.unlocked);
    const newlyUnlocked = after.filter(item => !before.has(item.id));

    let performanceXP = 0;
    if (game === 'jungleHopper') {
      if (cleanMetric >= 100) performanceXP = 30;
      else if (cleanMetric >= 50) performanceXP = 20;
      else if (cleanMetric >= 25) performanceXP = 10;
    } else if (game === 'coinCatch') {
      if (cleanMetric >= 400) performanceXP = 40;
      else if (cleanMetric >= 300) performanceXP = 30;
      else if (cleanMetric >= 200) performanceXP = 20;
      else if (cleanMetric >= 100) performanceXP = 10;
    } else if (game === 'blockDrop') {
      if (cleanMetric >= 20) performanceXP = 40;
      else if (cleanMetric >= 15) performanceXP = 30;
      else if (cleanMetric >= 10) performanceXP = 20;
      else if (cleanMetric >= 6) performanceXP = 10;
    } else if (game === 'neonBreach') {
      // Sustained combat earns progression after the first coin tiers.
      if (cleanMetric >= 10000) performanceXP = 40;
      else if (cleanMetric >= 7500) performanceXP = 30;
      else if (cleanMetric >= 5000) performanceXP = 20;
      else if (cleanMetric >= 2500) performanceXP = 10;
    }

    const xpAward = BASE_GAME_XP + performanceXP + newlyUnlocked.length * ACHIEVEMENT_XP;
    const xpResult = addXP(xpAward);

    queueEvent('game_result', {
      game,
      metric:cleanMetric,
      best:currentBest.value,
      newBest,
      ...(!publishBest ? { publishBest:false } : {}),
      xpAward,
      performanceXP,
      level:xpResult.status.level,
      achievements:newlyUnlocked.map(item => item.id)
    });

    if (newlyUnlocked.length) {
      feedback('achievement');
      toast('🏆 Achievement unlocked: ' + newlyUnlocked[0].title);
    } else if (xpResult.leveledUp) {
      feedback('level');
      toast('⬆️ Level up! You reached Level ' + xpResult.afterLevel);
    } else if (newBest && announceBest) {
      feedback('newBest');
      toast('🏆 New best! ' + currentBest.display);
    }

    return {
      best:currentBest,
      newBest,
      previousBest,
      newAchievements:newlyUnlocked,
      xpAward,
      performanceXP,
      level:xpResult.status.level,
      leveledUp:xpResult.leveledUp
    };
  }

  function logTransaction(amount, source) {
    let items = [];
    try {
      items = JSON.parse(localStorage.getItem('arcadeHistory') || '[]');
      if (!Array.isArray(items)) items = [];
    } catch {
      items = [];
    }
    items.unshift({
      amount: Math.floor(amount),
      source: source || 'Arcade reward',
      time: new Date().toISOString()
    });
    localStorage.setItem('arcadeHistory', JSON.stringify(items.slice(0, 20)));
  }

  function recordCoinSpend(amount, source) {
    const spent = Math.max(0, Math.floor(Number(amount) || 0));
    if (spent) logTransaction(-spent, source || 'Game continue');
  }

  function history() {
    try {
      const items = JSON.parse(localStorage.getItem('arcadeHistory') || '[]');
      return Array.isArray(items) ? items : [];
    } catch {
      return [];
    }
  }

  function refreshCoinEarnDay() {
    const today = dateKey();
    if (localStorage.getItem('arcadeCoinEarnDay') === today) return;

    const migrated = history().reduce((sum, item) => {
      if (!item || !item.time) return sum;
      const when = new Date(item.time);
      return !Number.isNaN(when.getTime()) && dateKey(when) === today
        ? sum + Math.max(0, Math.floor(Number(item.amount) || 0))
        : sum;
    }, 0);

    localStorage.setItem('arcadeCoinEarnDay', today);
    setNumber('arcadeCoinsEarnedToday', migrated);
  }

  function dailyCoinStatus() {
    refreshCoinEarnDay();
    const balance = number('points');
    const lifetime = number('lifetimePoints');
    let earned = number('arcadeCoinsEarnedToday');

    // Prototype/cloud migrations could leave the daily counter above the
    // lifetime total. That cannot represent real earnings, so repair it from
    // today's transaction history before showing mission/reward progress.
    if (earned > lifetime) {
      const today = dateKey();
      const historyEarned = history().reduce((sum, item) => {
        if (!item || !item.time) return sum;
        const when = new Date(item.time);
        return !Number.isNaN(when.getTime()) && dateKey(when) === today
          ? sum + Math.max(0, Math.floor(Number(item.amount) || 0))
          : sum;
      }, 0);
      earned = Math.min(lifetime, historyEarned);
      setNumber('arcadeCoinsEarnedToday', earned);
      queueEvent('daily_coin_counter_repaired', { earned, lifetime });
    }

    return { earned, balance, lifetime };
  }

  // BEGIN BALANCED GAME REWARDS: keep browser/server parity tests green.
  function gameReward(game,metric,aux=0) {
    const m=Math.max(0,Math.min(10000,Math.floor(Number(metric)||0)));
    const a=Math.max(0,Math.min(10000,Math.floor(Number(aux)||0)));
    const {floor,ceil,min,max}=Math,b=(at,coins)=>m>=at?coins:0;
    if(game==='memory'&&m<1)return 0;
    if(game==='crystalCommand'&&(m<1||a<60))return 0;
    switch(game){
      case 'snake':return min(100,(floor(m/3)+b(10,2)+b(25,3)+b(50,4))*3);
      case 'blockDrop':return min(100,(m*3+b(5,5)+b(10,10)+b(20,15))*1);
      case 'tapRush':return min(60,(floor(m/5)+b(20,2)+b(35,3)+b(50,5)+min(a,m))*3);
      case 'memory':return min(60,(8+(m<=16?7:m<=20?5:m<=24?3:m<=30?1:0))*4);
      case 'dodger':return min(80,(floor(m/6)+floor(a/12)+b(20,1)+b(40,2)+b(60,3))*4);
      case 'jungleHopper':return min(50,floor(m/2)+b(10,2)+b(20,3)+b(30,5)+min(a,floor((m+1)/2)+floor((m+1)/6),10));
      case 'towerStack':return min(100,floor(m/3)+floor(min(a,m)/10)+b(20,2)+b(50,3)+b(100,5));
      case 'coinCatch':return min(100,((m>=6?1+floor((m-6)/12):0)+b(75,1)+b(150,1)+b(225,1))*4);
      case 'colorMatch':return min(88,(floor(m/4)+b(15,2)+b(25,3)+b(35,4))*4);
      case 'paddleRally':return min(100,(floor(m/3)+b(10,2)+b(20,3)+b(35,5))*4);
      case 'laneRunner':return min(100,(floor(m/8)+floor(a/14)+b(30,2)+b(60,3)+b(90,4))*3);
      case 'safeCracker':return min(100,floor(m/5)*2+b(25,2)+b(50,4)+b(75,6)+b(100,8));
      case 'blockGrid':return min(100,(floor(m/40)+b(250,3)+b(500,5))*4);
      case 'mergeRush':return min(100,((m>=50?max(1,floor(m/100)):0)+b(500,2)+b(1000,3)+b(2500,5))*4);
      case 'perfectDrop':return min(100,(ceil(m/3)+b(5,1)+b(10,2)+b(15,3)+b(20,5))*4);
      case 'spiralDrop':return min(100,(b(5,1)+b(10,1)+b(15,1)+b(20,2)+b(30,2)+b(40,3)+b(50,3)+b(60,3)+b(70,3)+b(85,3)+b(100,3))*4);
      case 'shapeFit':return min(100,(floor(m/3)+b(15,3)+b(30,5)+b(50,5))*4);
      case 'bounceRun':return min(100,(floor(m/80)+b(500,2)+b(900,3)+b(1400,4)+b(1900,5))*4);
      case 'trafficEscape':return min(100,(floor(m/9)+b(30,1)+b(60,2)+b(100,3)+b(150,4)+b(210,5))*3);
      case 'neonMaze':return min(100,(floor(m/6))*4);
      case 'starDefender':return min(60,(floor(m/80))*4);
      case 'neonBreach':return min(200,floor(m/200)*4);
      case 'neonDrift':return min(90,(min(floor(m/100),25)+min(a,20))*2);
      case 'crystalCommand':return min(100,(10+min(15,floor(m/3)))*4);
      case 'brickBreaker': {
        let coins=floor(m/12)+b(50,1)+b(100,1);
        const clears=[0,2,3,3,4,4,5,5,6,6,7,7,8];
        for(let i=1;i<=min(a,100);i++)coins+=clears[min(i,12)];
        return min(100,coins);
      }
      default:return 0;
    }
  }
  // END BALANCED GAME REWARDS

  function earn(n, source = 'Arcade reward', server = null) {
    n = Math.max(0, Math.floor(Number(n) || 0));
    if (!n && !server) return number('points');

    refreshCoinEarnDay();
    if (n) {
      setNumber('points', number('points') + n);
      setNumber('lifetimePoints', number('lifetimePoints') + n);
      setNumber('arcadeCoinsEarnedToday', number('arcadeCoinsEarnedToday') + n);
      logTransaction(n, source);
    }
    queueEvent('coin_award', {
      amount:n,
      source,
      balance:number('points'),
      lifetime:number('lifetimePoints'),
      earnedToday:number('arcadeCoinsEarnedToday'),
      server:server && typeof server === 'object' ? server : null
    });
    return number('points');
  }

  function claimDailyBonus({silent = false} = {}) {
    const today = dateKey();
    const last = localStorage.getItem('lastDailyBonusDate');
    if (last === today) return { claimed:false, streak:number('dailyStreak') };

    const streak = last === yesterdayKey() ? number('dailyStreak') + 1 : 1;
    setNumber('dailyStreak', streak);
    localStorage.setItem('lastDailyBonusDate', today);
    earn(DAILY_BONUS, 'Daily bonus', { kind:'daily_bonus' });
    logActivity('reward', 'Daily bonus claimed', '+' + DAILY_BONUS + ' Arcade Coins · ' + streak + ' day streak');
    const ready = streakRewardStatus().rewards.find(item => item.days === streak && !item.claimed);
    if (ready && !silent) toast(ready.icon + ' ' + ready.title + ' reward ready!');
    return { claimed:true, streak, streakRewardReady:ready || null };
  }

  function recordConfirmedDailyBonus(amount, newlyApplied) {
    const today = dateKey();
    const last = localStorage.getItem('lastDailyBonusDate');
    if (last !== today) {
      const streak = last === yesterdayKey() ? number('dailyStreak') + 1 : 1;
      setNumber('dailyStreak', streak);
      localStorage.setItem('lastDailyBonusDate', today);
    }
    if (newlyApplied) {
      refreshCoinEarnDay();
      setNumber('arcadeCoinsEarnedToday', number('arcadeCoinsEarnedToday') + amount);
      logTransaction(amount, 'Daily bonus');
      logActivity('reward', 'Daily bonus claimed', '+' + amount + ' Arcade Coins');
    }
  }

  function dailyBonusStatus() {
    const claimedToday = localStorage.getItem('lastDailyBonusDate') === dateKey();
    let streak = number('dailyStreak');

    // Repair legacy prototype data from versions where a claimed bonus
    // could exist without a matching streak value.
    if (claimedToday && streak < 1) {
      streak = 1;
      setNumber('dailyStreak', streak);
    }

    return {
      claimed: claimedToday,
      streak,
      reward: DAILY_BONUS
    };
  }

  function challengeStatus() {
    refreshDaily();
    const challenge = dailyChallengeDefinition();
    const progress = Math.min(challenge.goal, number('arcadeChallengeProgress'));
    return {
      ...challenge,
      progress,
      claimed: localStorage.getItem('arcadeChallengeClaimed') === '1',
      complete: progress >= challenge.goal
    };
  }

  function claimChallenge() {
    const s = challengeStatus();
    if (!s.complete || s.claimed) return false;
    localStorage.setItem('arcadeChallengeClaimed', '1');
    earn(s.reward, 'Daily challenge', { kind:'daily_challenge', challengeId:s.id });
    logActivity('challenge', 'Daily challenge claimed', '+' + s.reward + ' Arcade Coins');
    return s;
  }

  const modal = document.createElement('dialog');
  modal.setAttribute('aria-modal', 'true');
  document.body.append(modal);

  let busy = false;

  function closeModalThen(fn) {
    const next = typeof fn === 'function' ? fn : () => {};

    if (!modal.open) {
      next();
      return;
    }

    modal.addEventListener('close', () => {
      requestAnimationFrame(() => next());
    }, { once:true });

    modal.close();
  }

  function panel(title, message, actions, options = {}) {
    if (modal.open) {
      closeModalThen(() => panel(title, message, actions, options));
      return;
    }

    modal.className = '';
    modal.oncancel = null;
    modal.replaceChildren();

    const h = document.createElement('h2');
    h.textContent = title;

    const p = document.createElement('p');
    p.className = 'modal-message';
    p.textContent = message;

    const actionBox = document.createElement('div');
    actionBox.className = 'modal-actions';

    (actions || [['Close', () => {}]]).forEach(([label, fn, className]) => {
      const b = document.createElement('button');
      b.className = 'wide' + (className ? ' ' + className : '');
      b.textContent = label;
      b.addEventListener('click', () => closeModalThen(fn));
      actionBox.append(b);
    });

    modal.className = options.className || '';
    modal.append(h, p, actionBox);
    if (typeof options.render === 'function') options.render(modal, p);
    modal.showModal();
  }

  function milestone(message, kind = 'score') {
    let pop = document.getElementById('arcadeMilestone');
    if (!pop) {
      pop = document.createElement('div');
      pop.id = 'arcadeMilestone';
      pop.className = 'milestone-pop';
      pop.setAttribute('role', 'status');
      document.body.append(pop);
    }

    pop.textContent = message;
    pop.className = 'milestone-pop show ' + (kind || 'score');
    clearTimeout(milestone.timer);
    feedback(kind === 'perfect' ? 'perfect' : 'score');

    milestone.timer = setTimeout(() => {
      pop.classList.remove('show');
    }, 1200);
  }

  function gameResult(options = {}) {
    const {
      icon = '🎮',
      title = 'Run Complete',
      scoreLabel = 'Score',
      score = 0,
      best: bestDisplay = '',
      extra = [],
      outcome = '',
      tip = '',
      coins = 0,
      result = null,
      playsLeft = 0,
      game = '',
      badgeText = '',
      showLeaderboard = true,
      onReplay = null,
      onMorePlays = null,
      pendingRun = false,
      onFinalize = null,
      render = null
    } = options;

    if (modal.open) modal.close();
    modal.replaceChildren();
    modal.oncancel = pendingRun ? event => event.preventDefault() : null;
    let finalized = false;
    const finalize = () => {
      if (finalized) return;
      finalized = true;
      if (typeof onFinalize === 'function') onFinalize();
      if (pendingRun && game) claimResultMissions();
    };
    modal.className = 'game-result-dialog compact-result' + (['spiralDrop','jungleHopper'].includes(game) ? ' spiral-result' : '');

    const hero = document.createElement('div');
    hero.className = 'result-hero';

    const iconEl = document.createElement('div');
    iconEl.className = 'result-icon';
    iconEl.textContent = icon;

    const heading = document.createElement('div');
    heading.className = 'result-heading';

    const h = document.createElement('h2');
    h.textContent = title;

    const badge = document.createElement('div');
    badge.className = 'result-badge';
    badge.textContent = result?.newBest ? '🏆 NEW BEST' : (badgeText || (score > 0 ? '✓ RUN COMPLETE' : 'RUN OVER'));
    if (result?.newBest) badge.classList.add('best');

    heading.append(h, badge);
    hero.append(iconEl, heading);

    const main = document.createElement('div');
    main.className = 'result-main';

    const label = document.createElement('span');
    label.textContent = scoreLabel;

    const value = document.createElement('strong');
    value.textContent = String(score);

    main.append(label, value);
    if (outcome || tip) {
      const feedback = document.createElement('div');
      feedback.className = 'result-run-feedback';
      feedback.style.cssText = 'margin-top:8px;font-size:13px;line-height:1.4';
      if (outcome) {
        const summary = document.createElement('div');
        summary.className = 'result-outcome';
        summary.style.fontWeight = '750';
        summary.textContent = outcome;
        feedback.append(summary);
      }
      if (tip) {
        const nextTip = document.createElement('div');
        nextTip.className = 'result-tip';
        nextTip.textContent = tip;
        feedback.append(nextTip);
      }
      main.append(feedback);
    }

    let bestLine = null;
    if (bestDisplay) {
      bestLine = document.createElement('div');
      bestLine.className = 'result-best';
      bestLine.textContent = bestDisplay.endsWith(' saved on this device')
        ? '🏆 ' + (result?.newBest ? 'New best' : 'Best') + ' on this device: ' + bestDisplay.slice(0, -' saved on this device'.length)
        : result?.newBest ? 'Previous best beaten!' : '🏆 Best: ' + bestDisplay;
      main.append(bestLine);
    }

    const bestTarget = document.createElement('div');
    bestTarget.className = 'result-best-target';
    bestTarget.setAttribute('aria-live', 'polite');
    function renderBestTarget(record, newBest) {
      const config = bestConfig[game];
      const runScore = Number(score);
      if (!config || !Number.isFinite(runScore) || runScore <= 0 || !record) {
        bestTarget.textContent = '';
        return;
      }
      const gap = config.lower ? runScore - record : record - runScore;
      bestTarget.textContent = newBest
        ? '✨ Personal best set — can you beat it again?'
        : gap > 0
          ? (config.lower ? '🎯 Use ' : '🎯 Just ') + gap.toLocaleString() + ' ' +
            leaderboardUnitLabel(config.label, gap) + (config.lower ? ' fewer to match your best' : ' to match your best')
          : '🎯 You matched your best — go for a new record!';
    }
    if (game) {
      renderBestTarget(best(game).value, result?.newBest);
      main.append(bestTarget);
    }

    const rankDetails = game && showLeaderboard ? document.createElement('details') : null;
    const rankSummary = rankDetails ? document.createElement('summary') : null;
    if (rankDetails) {
      rankDetails.className = 'result-run-details';
      rankSummary.textContent = 'World ranking · checking…';
      rankDetails.append(rankSummary);
    }
    const leaderboardBox = document.createElement('div');
    leaderboardBox.className = 'result-leaderboard';
    leaderboardBox.setAttribute('aria-live', 'polite');
    if (rankDetails) {
      leaderboardBox.innerHTML =
        '<div class="result-leaderboard-head"><strong>🏆 WORLD TOP 3</strong><span>Checking rank…</span></div>' +
        '<div class="result-leaderboard-loading">Loading global scores…</div>';

      const loadResultLeaderboard = async () => {
        let attempts = 0;
        while (!window.EarnlyCloud?.leaderboard && attempts < 24) {
          attempts += 1;
          await new Promise(resolve => setTimeout(resolve, 250));
        }
        if (!window.EarnlyCloud?.leaderboard) {
          if (rankSummary) rankSummary.textContent = 'World ranking · unavailable';
          leaderboardBox.innerHTML = '<div class="result-leaderboard-empty">World rankings are unavailable right now.</div>';
          return;
        }

        try {
          const localBest = best(game).value;
          let submission = null, submissionFailed = false;
          if (localBest > 0) {
            try { submission = await window.EarnlyCloud.submitLeaderboardScore(game, localBest); }
            catch { submissionFailed = true; }
          }

          const data = await window.EarnlyCloud.leaderboard(game, 25);
          const entries = Array.isArray(data?.entries) ? data.entries : [];
          const topThree = entries.slice(0, 3);
          const myName = String(submission?.username || leaderboardUsername() || '').toLowerCase();
          const myEntry = myName
            ? entries.find(entry => String(entry.username || '').toLowerCase() === myName)
            : null;

          // A fresh browser can have a lower device best than the player's
          // existing cloud record. Correct the initial local-only celebration
          // once the signed-in leaderboard result confirms the older best.
          const globalBest = Number(myEntry?.score);
          const olderGlobalBest = myEntry && Number.isFinite(globalBest) &&
            (bestConfig[game]?.lower ? globalBest < score : globalBest > score);
          if (result?.newBest && olderGlobalBest) {
            badge.textContent = score > 0 ? '✓ RUN COMPLETE' : 'RUN OVER';
            badge.classList.remove('best');
          }
          if (olderGlobalBest) {
            if (bestLine) bestLine.textContent = '🏆 Personal best: ' + compactLeaderboardScore(myEntry, data);
            renderBestTarget(globalBest, false);
          }

          leaderboardBox.replaceChildren();
          const head = document.createElement('div');
          head.className = 'result-leaderboard-head';
          const headTitle = document.createElement('strong');
          headTitle.textContent = '🏆 WORLD TOP 3';
          const rank = document.createElement('span');
          const needsSync = submissionFailed || !!submission?.skipped;
          rank.textContent = needsSync ? (submission?.skipped === 'signed-out' ? 'Sign in to save your score' : submission?.skipped === 'username-required' ? 'Choose a username to rank' : 'Score sync pending')
            : submission?.rank ? 'You: #' + submission.rank : myEntry ? 'You: #' + myEntry.rank : (myName ? 'Rank not confirmed' : 'Set a username to rank');
          if (rankSummary) rankSummary.textContent = 'World ranking · ' + rank.textContent;
          head.append(headTitle, rank);
          leaderboardBox.append(head);

          if (!topThree.length) {
            const empty = document.createElement('div');
            empty.className = 'result-leaderboard-empty';
            empty.textContent = 'No global scores yet — your best could take #1.';
            leaderboardBox.append(empty);
          } else {
            topThree.forEach((entry, index) => {
              const row = document.createElement('div');
              row.className = 'result-leaderboard-mini-row' +
                (myName && String(entry.username || '').toLowerCase() === myName ? ' you' : '');
              const medal = document.createElement('span');
              medal.textContent = index === 0 ? '🥇' : index === 1 ? '🥈' : '🥉';
              const player = document.createElement('span');
              player.textContent = (entry.avatar || '🎮') + ' @' + (entry.username || 'player');
              const scoreEl = document.createElement('strong');
              scoreEl.textContent = compactLeaderboardScore(entry, data);
              row.append(medal, player, scoreEl);
              leaderboardBox.append(row);
            });
          }

          const footer = document.createElement('a');
          footer.className = 'result-leaderboard-footer';
          footer.href = 'leaderboards.html?game=' + encodeURIComponent(game);
          const third = topThree[2] ? Number(topThree[2].score || 0) : 0;
          const mine = myEntry ? Number(myEntry.score || localBest || 0) : Number(localBest || 0);
          if (myEntry) {
            footer.textContent = '🌎 Your global best: ' + compactLeaderboardScore(myEntry, data) + ' · Rank #' + myEntry.rank + ' →';
          } else if (third > mine && mine > 0) {
            const gap = third - mine;
            footer.textContent = '🔥 ' + gap.toLocaleString() + ' ' + leaderboardUnitLabel(data?.label || scoreLabel, gap) + ' away from Top 3 · View leaderboard →';
          } else {
            footer.textContent = '🌎 View full world leaderboard →';
          }
          leaderboardBox.append(footer);
          if (submission?.skipped === 'username-required') {
            rankDetails.open = true;
            leaderboardBox.append(window.EarnlyCloud.usernameForm('Save username & rank my best', loadResultLeaderboard));
          } else if (needsSync) {
            const retry = document.createElement('button');
            retry.type = 'button'; retry.className = 'button'; retry.textContent = 'Retry score sync';
            retry.addEventListener('click', () => { retry.disabled = true; retry.textContent = 'Syncing…'; loadResultLeaderboard(); });
            leaderboardBox.append(retry);
            if (submission?.skipped) {
              const account = document.createElement('a'); account.href = 'account.html';
              account.textContent = submission.skipped === 'signed-out' ? 'Sign in' : 'Open Profile';
              leaderboardBox.append(account);
            }
          }
        } catch {
          if (rankSummary) rankSummary.textContent = 'World ranking · unavailable';
          leaderboardBox.innerHTML = '<div class="result-leaderboard-empty">Could not load world rankings right now.</div>';
        }
      };
      loadResultLeaderboard();
    }

    function claimResultMissions() {
      const claims = dailyMissionStatus().missions.filter(mission =>
        (mission.type === 'games' || mission.type === 'variety' || mission.type === 'coins') &&
        mission.complete && !mission.claimed
      ).map(mission => claimDailyMission(mission.id, { silent:true })).filter(Boolean);
      if (claims.length) feedback(claims.some(claim => claim.leveledUp) ? 'level' : 'success');
      return claims;
    }
    const autoMissionClaims = game && !pendingRun ? claimResultMissions() : [];
    const autoMissionXP = autoMissionClaims.reduce((sum, claim) => sum + Math.max(0, Number(claim.xp) || 0), 0);

    const statsBox = document.createElement('div');
    statsBox.className = 'result-stats';

    // Plays can change between finishing a run and rendering this shared
    // result panel (daily refresh, another tab, rewarded-play completion).
    // Always display the same live balance the replay action will use.
    const resultPlaysLeft = game ? remaining(game) : Math.max(0, Number(playsLeft) || 0);
    const statData = [
      ['🪙', '+' + coins, pendingRun ? 'Coins this run' : 'Coins Earned'],
      ...(!pendingRun ? [['⭐', '+' + ((result?.xpAward || 0) + autoMissionXP), 'XP Earned']] : []),
      ['🎟️', String(resultPlaysLeft), resultPlaysLeft === 1 ? 'Play Left' : 'Plays Left']
    ];

    statData.forEach(([statIcon, statValue, statLabel], index) => {
      const stat = document.createElement('div');
      stat.className = 'result-stat';
      const icon = document.createElement('span');
      icon.setAttribute('aria-hidden', 'true');
      const isCoin = index === 0, isXP = !pendingRun && index === 1;
      icon.textContent = isCoin ? 'E' : isXP ? '' : statIcon;
      if (isCoin || isXP) icon.className = isCoin ? 'result-coin-icon' : 'result-xp-icon';
      const value = document.createElement('strong');
      value.textContent = statValue;
      const label = document.createElement('small');
      label.textContent = statLabel;
      stat.append(icon, value, label);
      statsBox.append(stat);
    });

    const levelState = xpStatus();
    const levelProgress = document.createElement('div');
    levelProgress.className = 'result-level-progress';
    levelProgress.innerHTML =
      '<div><strong>⭐ Level ' + levelState.level + '</strong><span>' +
      levelState.current + ' / ' + levelState.needed + ' XP</span></div>' +
      '<i aria-label="Level progress"><b style="width:' + levelState.progress.toFixed(1) + '%"></b></i>';

    // What the coins are for: the avatar piece this player is saving up for.
    let spudGoal = null;
    try {
      const saved = JSON.parse(localStorage.getItem('earnlySpudGoal'));
      if (game && localStorage.getItem('earnlyLocalProgressOwner') && saved && /^[a-z0-9-]{1,64}$/.test(saved.id) && Number.isSafeInteger(saved.price) && saved.price > 0 && /^cosmetic-[a-z0-9-]+\.svg$/.test(saved.image)) {
        const have = Math.max(0, Number(number('points')) || 0), left = Math.max(0, saved.price - have);
        spudGoal = document.createElement('a');
        spudGoal.className = 'result-spud-goal';
        spudGoal.href = 'avatars.html#item-' + saved.id;
        const picture = document.createElement('img');
        picture.src = /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(saved.thumb) ? saved.thumb : saved.image;
        picture.alt = '';
        const copy = document.createElement('span'), title = document.createElement('strong'), bar = document.createElement('i'), fill = document.createElement('b');
        title.textContent = left ? left.toLocaleString() + ' more coins for ' + saved.name : 'You can get ' + saved.name + ' now!';
        fill.style.width = Math.min(100, have / saved.price * 100).toFixed(1) + '%';
        bar.append(fill);
        copy.append(title, bar);
        spudGoal.append(picture, copy);
      }
    } catch {}

    const notes = document.createElement('div');
    notes.className = 'result-notes';

    if (
      game &&
      number('gamesCompletedEver') === 1 &&
      localStorage.getItem('arcadeFirstRunExplained') !== '1'
    ) {
      const firstRun = document.createElement('div');
      firstRun.className = 'result-highlight result-first-run';

      const firstRunTitle = document.createElement('strong');
      firstRunTitle.textContent = '🎉 First run complete';

      const firstRunCopy = document.createElement('span');
      const firstRunXP = (result?.xpAward || 0) + autoMissionXP;
      firstRunCopy.textContent =
        '🪙 +' + Math.max(0, Number(coins) || 0) + ' Coins = game rewards · ⭐ +' +
        Math.max(0, Number(firstRunXP) || 0) + ' XP = level progress';

      firstRun.append(firstRunTitle, firstRunCopy);
      notes.append(firstRun);
      localStorage.setItem('arcadeFirstRunExplained', '1');
    }

    (Array.isArray(extra) ? extra : [extra]).filter(Boolean).forEach(text => {
      const line = document.createElement('div');
      line.textContent = text;
      notes.append(line);
    });

    if (result?.leveledUp) {
      const line = document.createElement('div');
      line.className = 'result-highlight';
      line.textContent = '⬆️ Level ' + result.level + ' reached!';
      notes.append(line);
    }

    if (result?.newAchievements?.length) {
      result.newAchievements.forEach(item => {
        const line = document.createElement('div');
        line.className = 'result-highlight';
        line.textContent = '🏅 ' + item.title + ' unlocked';
        notes.append(line);
      });
    }

    if (game) {
      const daily = dailyMissionStatus();
      const relevantMissions = daily.missions.filter(mission =>
        mission.type === 'games' || mission.type === 'variety' || mission.type === 'coins'
      );

      if (autoMissionClaims.length) {
        const line = document.createElement('div');
        line.className = 'result-highlight result-mission-update';
        line.textContent = autoMissionClaims.length === 1
          ? '✅ ' + autoMissionClaims[0].mission.title + ' complete · +' + autoMissionXP + ' XP added'
          : '✅ ' + autoMissionClaims.length + ' Daily Missions complete · +' + autoMissionXP + ' XP added';
        notes.append(line);
      } else {
        const readyMissions = relevantMissions.filter(mission => mission.complete && !mission.claimed);
        if (readyMissions.length) {
          const line = document.createElement('div');
          const readyXP = readyMissions.reduce((sum, mission) => sum + Math.max(0, Number(mission.rewardXP) || 0), 0);
          line.className = 'result-highlight result-mission-update';
          line.textContent = readyMissions.length === 1
            ? '✅ ' + readyMissions[0].title + ' complete · +' + readyXP + ' XP ready'
            : '✅ ' + readyMissions.length + ' Daily Missions complete · +' + readyXP + ' XP ready';
          notes.append(line);
        } else {
          const nextMission = relevantMissions
            .filter(mission => !mission.claimed && !mission.complete)
            .sort((a,b) => {
              const aRatio = Math.max(0, Number(a.progress) || 0) / Math.max(1, Number(a.goal) || 1);
              const bRatio = Math.max(0, Number(b.progress) || 0) / Math.max(1, Number(b.goal) || 1);
              return bRatio - aRatio;
            })[0];

          if (nextMission) {
            const line = document.createElement('div');
            line.className = 'result-highlight result-mission-update';
            line.textContent = nextMission.icon + ' ' + nextMission.title + ' · ' + nextMission.progress + '/' + nextMission.goal;
            notes.append(line);
          }
        }
      }
    }

    const goalParams = new URLSearchParams(location.search);
    let goalSource = goalParams.get('goal');
    let activeGoal = null;

    try {
      activeGoal = JSON.parse(sessionStorage.getItem('earnlyActiveGoal') || 'null');
    } catch {}

    if (
      !goalSource &&
      activeGoal?.game === game &&
      Date.now() - Number(activeGoal.startedAt || 0) < 60 * 60 * 1000
    ) {
      goalSource = activeGoal.source;
    }
    let goalReturn = null;

    if (goalSource === 'daily') {
      const challenge = challengeStatus();
      goalReturn = {
        href:'stats.html#challengeCard',
        label:challenge.complete && !challenge.claimed ? '🔥 Claim Daily Challenge →' : '← Daily Challenge',
        note:challenge.complete
          ? (challenge.claimed
              ? '🔥 Daily challenge complete and claimed.'
              : '🔥 Daily challenge complete — return to Missions to claim +' + challenge.reward + ' Coins.')
          : '🔥 Daily challenge progress: ' + challenge.progress + '/' + challenge.goal
      };
    } else if (goalSource === 'weekly') {
      const missionId = goalParams.get('mission') || activeGoal?.mission || '';
      const mission = weeklyStatus().missions.find(item => item.id === missionId);
      if (mission) {
        goalReturn = {
          href:'stats.html',
          label:mission.complete && !mission.claimed ? '📅 Claim Weekly Mission →' : '← Weekly Mission',
          note:mission.complete
            ? (mission.claimed
                ? '📅 Weekly mission complete and claimed.'
                : '📅 Weekly mission complete — return to Missions to claim +' + mission.rewardXP + ' XP.')
            : '📅 Weekly mission progress: ' + mission.progress + '/' + mission.goal
        };
      }
    }

    if (goalReturn) {
      const line = document.createElement('div');
      line.className = 'result-highlight result-goal-update';
      line.textContent = goalReturn.note;
      notes.append(line);
    }

    const actions = document.createElement('div');
    actions.className = 'modal-actions result-actions';

    const primary = document.createElement('button');
    primary.className = 'wide green';
    const resultAdStatus = game ? playAdStatus(game) : { remaining:0, bonus:PLAY_AD_BONUS };
    if (resultPlaysLeft > 0) {
      primary.textContent = '▶ Play Again · ' + resultPlaysLeft + ' Left';
    } else if (resultAdStatus.remaining > 0 && rewardedProvider()) {
      primary.textContent = '📺 Watch Ad · +1 Play & Replay';
    } else {
      primary.textContent = '🎟️ Plays Refill Tomorrow';
      primary.disabled = true;
    }

    let resultActionBusy = false;
    primary.addEventListener('click', () => {
      if (primary.disabled || resultActionBusy) return;

      // Re-check the live balance instead of trusting the playsLeft snapshot
      // captured when the result screen opened. This keeps replay/ad behavior
      // correct if another tab or a reward event changed the balance.
      const livePlays = game ? remaining(game) : resultPlaysLeft;
      resultActionBusy = true;
      primary.disabled = true;
      finalize();

      closeModalThen(() => {
        modal.className = '';
        if (livePlays > 0) {
          if (typeof onReplay === 'function') onReplay();
        } else if (game && typeof onReplay === 'function') {
          playAd(game, onReplay);
        } else if (typeof onMorePlays === 'function') {
          onMorePlays();
        } else if (game) {
          out(game, () => {});
        }
      });
    });

    const back = document.createElement('button');
    back.className = 'wide secondary' + (goalReturn ? ' goal-return-button' : '');
    back.textContent = goalReturn ? goalReturn.label : '← Games';
    back.addEventListener('click', () => {
      if (resultActionBusy) return;
      resultActionBusy = true;
      finalize();
      closeModalThen(() => {
        modal.className = '';
        if (goalReturn) sessionStorage.removeItem('earnlyActiveGoal');
        location.href = goalReturn ? goalReturn.href : 'games.html';
      });
    });

    if (resultPlaysLeft <= 0 && !rewardedProvider()) {
      const freeGame = document.createElement('button');
      freeGame.type = 'button';
      freeGame.addEventListener('click', () => { finalize(); location.href = 'neon-slice.html'; });
      freeGame.className = 'wide green result-free-game';
      freeGame.style.gridColumn = '1/-1';
      freeGame.textContent = '▶ Neon Slice · Unlimited free play';
      const availability = document.createElement('p');
      availability.className = 'result-web-ad-note';
      availability.style.cssText = 'grid-column:1/-1;margin:0;font-size:12px;line-height:1.4';
      availability.textContent = 'Website video ads aren’t available yet. Keep playing free — no Coins or daily plays needed.';
      primary.className = 'wide secondary';
      actions.append(freeGame, availability);
    }
    actions.append(primary, back);
    const roomLink = document.createElement('a');
    roomLink.href = 'world.html?catalog=All';
    roomLink.className = 'result-shop-link result-room-link';
    roomLink.textContent = '◇ Decorate your room →';
    const roomHint = document.createElement('span');
    roomHint.className = 'result-room-hint';
    roomHint.textContent = 'Play to earn coins. Decorate your room.';
    roomLink.append(roomHint);
    actions.append(roomLink);
    const shopLink=document.createElement('a');shopLink.href='avatars.html';shopLink.textContent='✦ Customize your avatar';shopLink.className='result-shop-link';actions.append(shopLink);
    let buy;
    if(game&&window.EarnlyPaidPlays&&!pendingRun){
      buy=document.createElement('button');buy.className='wide secondary';buy.textContent='3 extra plays · 5,000 Arcade Coins';
      buy.onclick=async()=>{buy.disabled=true;try{await window.EarnlyPaidPlays.buy(game);buy.textContent='Extra plays ready · return to Games to play';}catch(error){toast(error.message);buy.disabled=false;}};
      actions.append(buy);
    }
    // Keep the result and next action visible; secondary information stays available on demand.
    modal.append(hero, main, actions);
    if (spudGoal) modal.append(spudGoal);
    modal.append(statsBox);
    if (rankDetails) {
      rankDetails.append(leaderboardBox);
      modal.append(rankDetails);
    }
    const details = document.createElement('details');
    details.className = 'result-run-details';
    const summary = document.createElement('summary');
    summary.textContent = 'Run details';
    details.append(summary, notes, levelProgress);
    const explore = document.createElement('details');
    explore.className = 'result-run-details';
    const exploreLabel = document.createElement('summary');
    exploreLabel.textContent = 'Use your coins';
    explore.append(exploreLabel, roomLink, shopLink);
    if (buy && resultPlaysLeft > 0) explore.append(buy);
    modal.append(details, explore);
    window.EarnlyShopAppearance?.decorate(hero);
    if (typeof render === 'function') render(modal);
    // Links also finish a deferred run before leaving the result screen.
    if (pendingRun) modal.addEventListener('click', event => {
      if (event.target.closest('a[href]')) finalize();
    }, { signal: (() => {
      const controller = new AbortController();
      modal.addEventListener('close', () => controller.abort(), { once:true });
      return controller.signal;
    })() });
    modal.showModal();
  }

  function toast(message) {
    let t = document.getElementById('arcadeToast');
    if (!t) {
      t = document.createElement('div');
      t.id = 'arcadeToast';
      t.className = 'toast';
      t.setAttribute('role', 'status');
      t.setAttribute('aria-live', 'polite');
      document.body.append(t);
    }
    t.textContent = message;
    t.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => t.classList.remove('show'), 2600);
  }

  let audioContext = null;
  let webAdMuted = false;
  window.addEventListener('earnly-web-ad-started', () => {
    webAdMuted = true;
    if (audioContext?.state === 'running') audioContext.suspend().catch(() => {});
  });
  window.addEventListener('earnly-web-ad-ended', () => { webAdMuted = false; });

  function soundEnabled() {
    return localStorage.getItem('arcadeSound') !== 'off';
  }

  function hapticsEnabled() {
    return localStorage.getItem('arcadeHaptics') !== 'off';
  }

  function setHapticsEnabled(enabled) {
    localStorage.setItem('arcadeHaptics', enabled ? 'on' : 'off');
    if (enabled) vibrate(18);
    queueEvent('setting_changed', { setting:'haptics', enabled:hapticsEnabled() });
    return hapticsEnabled();
  }

  function reducedMotionEnabled() {
    const setting = localStorage.getItem('arcadeReducedMotion');
    if (setting === 'on') return true;
    if (setting === 'off') return false;
    return !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  }

  function setReducedMotionEnabled(enabled) {
    localStorage.setItem('arcadeReducedMotion', enabled ? 'on' : 'off');
    applyMotionPreference();
    queueEvent('setting_changed', { setting:'reducedMotion', enabled:reducedMotionEnabled() });
    return reducedMotionEnabled();
  }

  function applyMotionPreference() {
    document.documentElement.classList.toggle('reduce-motion', reducedMotionEnabled());
  }

  function setSoundEnabled(enabled) {
    localStorage.setItem('arcadeSound', enabled ? 'on' : 'off');
    if (enabled) feedback('go');
    queueEvent('setting_changed', { setting:'sound', enabled:soundEnabled() });
    return soundEnabled();
  }

  function audio() {
    if (webAdMuted || !soundEnabled()) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    try {
      if (!audioContext) audioContext = new AudioCtx();
      if (audioContext.state === 'suspended') Promise.resolve(audioContext.resume()).catch(() => {});
      return audioContext;
    } catch {
      return null;
    }
  }

  function tone(frequency, duration = 0.06, volume = 0.035, type = 'sine', delay = 0, endFrequency = null, detune = 0) {
    if (!soundEnabled()) return;
    const ctx = audio();
    if (!ctx) return;

    const start = ctx.currentTime + Math.max(0, delay);
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(Math.max(30, frequency), start);
    if (Number.isFinite(endFrequency) && endFrequency > 0) {
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, endFrequency), start + duration);
    }
    oscillator.detune.setValueAtTime(detune, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), start + Math.min(0.012, duration * 0.22));
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + duration + 0.03);
  }

  function noise(duration = 0.04, volume = 0.018, delay = 0, cutoff = 900) {
    if (!soundEnabled()) return;
    const ctx = audio();
    if (!ctx) return;

    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    for (let i = 0; i < length; i++) {
      const envelope = 1 - i / length;
      data[i] = (Math.random() * 2 - 1) * envelope;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = cutoff;

    const gain = ctx.createGain();
    const start = ctx.currentTime + Math.max(0, delay);
    gain.gain.setValueAtTime(Math.max(0.0002, volume), start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(start);
    source.stop(start + duration + 0.02);
  }

  function chord(frequencies, duration = 0.12, volume = 0.02, type = 'sine', delay = 0) {
    frequencies.forEach((frequency, index) => {
      tone(frequency, duration, volume, type, delay, null, (index - (frequencies.length - 1) / 2) * 2);
    });
  }

  function vibrate(pattern) {
    if (!hapticsEnabled()) return;
    try {
      if (navigator.vibrate) navigator.vibrate(pattern);
    } catch {}
  }

  function feedback(kind = 'tap') {
    if (kind === 'tap' || kind === 'flip') {
      tone(780, 0.035, 0.014, 'triangle', 0, 620);
      noise(0.018, 0.006, 0, 1800);
      vibrate(6);
    } else if (kind === 'move') {
      tone(330, 0.025, 0.01, 'triangle', 0, 300);
    } else if (kind === 'hit') {
      tone(760, 0.045, 0.02, 'square', 0, 560);
      noise(0.022, 0.008, 0, 2200);
      vibrate(7);
    } else if (kind === 'hop') {
      tone(390, 0.075, 0.025, 'triangle', 0, 760);
      tone(780, 0.035, 0.012, 'sine', 0.045, 900);
      vibrate(8);
    } else if (kind === 'catch-coin') {
      tone(1160, 0.045, 0.014, 'sine', 0, 1460);
      tone(1740, 0.06, 0.008, 'sine', 0.025);
    } else if (kind === 'catch-streak') {
      tone(880, 0.06, 0.017, 'sine');
      tone(1175, 0.07, 0.015, 'sine', 0.045);
      tone(1568, 0.1, 0.013, 'sine', 0.09);
      vibrate(10);
    } else if (kind === 'catch-miss') {
      tone(260, 0.08, 0.014, 'triangle', 0, 180);
      vibrate(12);
    } else if (kind === 'catch-bomb') {
      tone(140, 0.13, 0.022, 'triangle', 0, 55);
      tone(70, 0.09, 0.012, 'sine', 0.035);
      vibrate(24);
    } else if (kind === 'score') {
      tone(880, 0.07, 0.026, 'sine');
      tone(1320, 0.09, 0.024, 'sine', 0.045);
      tone(1760, 0.055, 0.012, 'sine', 0.09);
      vibrate(10);
    } else if (kind === 'line') {
      tone(240, 0.09, 0.018, 'triangle', 0, 420);
      chord([523, 659, 784], 0.11, 0.016, 'sine', 0.045);
      noise(0.045, 0.01, 0, 1200);
      vibrate([8, 18, 8]);
    } else if (kind === 'match') {
      tone(660, 0.06, 0.022, 'sine');
      tone(990, 0.09, 0.024, 'sine', 0.045);
      tone(1320, 0.05, 0.012, 'sine', 0.11);
      vibrate(10);
    } else if (kind === 'brick') {
      tone(310, 0.045, 0.018, 'square', 0, 190);
      noise(0.028, 0.012, 0, 1100);
      vibrate(7);
    } else if (kind === 'brick-paddle') {
      tone(310, 0.07, 0.019, 'triangle', 0, 520);
      tone(760, 0.055, 0.009, 'sine', 0.025, 980);
      vibrate(6);
    } else if (kind === 'brick-armor') {
      tone(460, 0.085, 0.018, 'triangle', 0, 245);
      tone(215, 0.08, 0.009, 'sine', 0.015, 145);
      noise(0.035, 0.005, 0, 1450);
      vibrate(10);
    } else if (kind === 'brick-shatter') {
      tone(420, 0.07, 0.017, 'triangle', 0, 750);
      tone(1020, 0.085, 0.009, 'sine', 0.02, 1330);
      noise(0.065, 0.008, 0, 1250);
      vibrate(8);
    } else if (kind === 'brick-power') {
      tone(523, 0.075, 0.015, 'sine');
      tone(784, 0.075, 0.015, 'sine', 0.06);
      tone(1175, 0.14, 0.018, 'sine', 0.12);
      vibrate([8, 30, 8]);
    } else if (kind === 'stack') {
      tone(170, 0.065, 0.024, 'triangle', 0, 105);
      noise(0.038, 0.009, 0, 700);
      vibrate(9);
    } else if (kind === 'success') {
      chord([523, 659, 784], 0.14, 0.02, 'sine');
      tone(1047, 0.13, 0.026, 'sine', 0.11);
      vibrate([10, 22, 10]);
    } else if (kind === 'perfect') {
      tone(659, 0.055, 0.022, 'sine');
      tone(831, 0.07, 0.023, 'sine', 0.04);
      tone(988, 0.09, 0.024, 'sine', 0.08);
      tone(1319, 0.12, 0.02, 'sine', 0.14);
      noise(0.025, 0.006, 0.14, 2600);
      vibrate([10, 24, 10]);
    } else if (kind === 'fail') {
      tone(290, 0.18, 0.026, 'sawtooth', 0, 105);
      tone(190, 0.16, 0.015, 'triangle', 0.07, 80);
      noise(0.05, 0.008, 0.02, 500);
      vibrate(32);
    } else if (kind === 'countdown') {
      tone(430, 0.07, 0.022, 'triangle', 0, 390);
      noise(0.018, 0.005, 0, 1700);
    } else if (kind === 'go') {
      tone(520, 0.12, 0.024, 'triangle', 0, 1040);
      chord([659, 831, 988], 0.13, 0.018, 'sine', 0.07);
      vibrate(11);
    } else if (kind === 'newBest') {
      tone(659, 0.08, 0.024, 'sine');
      tone(831, 0.08, 0.024, 'sine', 0.07);
      tone(988, 0.1, 0.025, 'sine', 0.14);
      chord([1047, 1319, 1568], 0.16, 0.018, 'sine', 0.22);
      noise(0.03, 0.006, 0.23, 2500);
      vibrate([12, 28, 12]);
    } else if (kind === 'achievement') {
      tone(523, 0.07, 0.022, 'sine');
      tone(659, 0.07, 0.022, 'sine', 0.065);
      tone(784, 0.08, 0.023, 'sine', 0.13);
      tone(1047, 0.14, 0.028, 'sine', 0.2);
      vibrate([10, 24, 10, 24, 16]);
    } else if (kind === 'level') {
      tone(440, 0.065, 0.022, 'triangle');
      tone(554, 0.065, 0.022, 'triangle', 0.055);
      tone(659, 0.075, 0.023, 'triangle', 0.11);
      tone(880, 0.09, 0.025, 'sine', 0.175);
      tone(1109, 0.16, 0.025, 'sine', 0.25);
      vibrate([12, 24, 12, 24, 18]);
    }
  }

  function countdown(done, options = {}) {
    const seconds = Math.max(1, Math.min(5, Math.floor(Number(options.seconds) || 3)));
    let overlay = document.getElementById('arcadeCountdown');

    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'arcadeCountdown';
      overlay.className = 'countdown-overlay';
      overlay.setAttribute('role', 'status');
      overlay.setAttribute('aria-live', 'assertive');

      const value = document.createElement('div');
      value.className = 'countdown-value';
      overlay.append(value);
      document.body.append(overlay);
    }

    const value = overlay.querySelector('.countdown-value');
    let remaining = seconds;

    // Countdown is a transition, not gameplay. Swallow taps/swipes/keys here
    // so a start tap or impatient extra press cannot carry into the fresh run.
    overlay.style.pointerEvents = 'auto';
    const blockCountdownInput = event => {
      if (!overlay.classList.contains('show')) return;
      if (event.type === 'keydown' && (event.key === 'Tab' || event.key === 'Escape')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    ['pointerdown','pointermove','pointerup','touchstart','touchmove','touchend','click'].forEach(type => {
      overlay.addEventListener(type, blockCountdownInput, {capture:true, passive:false});
    });
    window.addEventListener('keydown', blockCountdownInput, {capture:true, passive:false});

    const cleanupCountdownInput = () => {
      ['pointerdown','pointermove','pointerup','touchstart','touchmove','touchend','click'].forEach(type => {
        overlay.removeEventListener(type, blockCountdownInput, {capture:true});
      });
      window.removeEventListener('keydown', blockCountdownInput, {capture:true});
      overlay.style.pointerEvents = '';
    };

    overlay.classList.add('show');

    const tick = () => {
      if (remaining > 0) {
        value.textContent = String(remaining);
        value.classList.remove('pop');
        void value.offsetWidth;
        value.classList.add('pop');
        feedback('countdown');
        remaining -= 1;
        setTimeout(tick, 620);
      } else {
        value.textContent = 'GO!';
        value.classList.remove('pop');
        void value.offsetWidth;
        value.classList.add('pop');
        feedback('go');
        setTimeout(() => {
          overlay.classList.remove('show');
          cleanupCountdownInput();
          if (typeof done === 'function') done();
        }, 430);
      }
    };

    tick();
  }

  function resultText(result) {
    if (!result) return '';
    let text = '\n+' + result.xpAward + ' XP';
    if (result.newBest) text += '\n🏆 NEW BEST!';
    if (result.leveledUp) text += '\n⬆️ LEVEL ' + result.level + '!';
    if (result.newAchievements && result.newAchievements.length) {
      text += '\n🏅 ' + result.newAchievements[0].title + ' unlocked';
    }
    return text;
  }

  function grantPlays(g, n) {
    refreshDaily();
    setNumber(g + 'BonusPlays', number(g + 'BonusPlays') + n);
  }

  function grantRewardedPlayUnlock(g) {
    const latestStatus = playAdStatus(g);

    // Re-check at the exact moment the reward is earned. This protects
    // against double callbacks, stale dialogs, and another tab/device
    // changing the play balance while the ad is open.
    if (latestStatus.remaining <= 0 || remaining(g) > 0) return null;

    setNumber(g + 'PlayAdUnlocks', latestStatus.used + 1);
    grantPlays(g, PLAY_AD_BONUS);
    queueEvent('rewarded_play_unlock', {
      game:g,
      unlockNumber:latestStatus.used + 1,
      dailyLimit:PLAY_AD_DAILY_LIMIT,
      playsGranted:PLAY_AD_BONUS
    });

    const detail = {
      game:g,
      gameName:names[g] || 'game',
      playsGranted:PLAY_AD_BONUS,
      playsLeft:remaining(g),
      unlocksLeft:Math.max(0, latestStatus.remaining - 1)
    };
    window.dispatchEvent(new CustomEvent('earnly-bonus-plays-unlocked', { detail }));
    return detail;
  }

  function rewardedProvider() {
    return window.EarnlyNativeAds?.isNative ? window.EarnlyNativeAds :
      window.EarnlyWebAds?.enabled ? window.EarnlyWebAds : null;
  }

  // This rewards the current run, never the daily play balance.
  function offerAdContinue({ message, onContinue, onFinish }) {
    const provider = rewardedProvider();
    if (!provider || busy) return false;
    let settled = false;
    const finish = () => { if (!settled) { settled = true; onFinish(); } };
    const offer = (error = '') => {
      panel('One more chance?', message + (error ? '\n\n' + error : ''), [
        ['📺 Watch Ad · Continue', async () => {
          if (settled || busy) return;
          busy = true;
          toast('📺 Loading bonus-life ad…');
          try {
            const reward = await provider.showRewarded(provider.isNative ? 'extraPlays' : 'continue');
            busy = false;
            if (!reward?.earned) {
              offer('Ad closed without a reward. Your run is still here.');
              return;
            }
            settled = true;
            onContinue();
          } catch (error) {
            busy = false;
            offer('The ad is unavailable right now. Retry or finish your run.');
          }
        }, 'green'],
        ['Finish run', finish, 'secondary']
      ], { render: dialog => { dialog.oncancel = event => event.preventDefault(); } });
    };
    offer();
    return true;
  }

  function playAd(g, done = () => {}) {
    const adStatus = playAdStatus(g);
    if (busy) return;
    // Rewarded-play unlocks are only for a genuinely empty play balance.
    // Re-check here so a stale popup or double tap can never grant an extra pack.
    if (remaining(g) > 0) {
      toast('🎟️ You still have ' + remaining(g) + ' ' + (names[g] || 'game') + ' play' + (remaining(g) === 1 ? '' : 's') + ' left');
      return;
    }

    if (adStatus.remaining <= 0) {
      panel(
        'Bonus plays used for today',
        'You’ve used both rewarded-play unlocks for ' + (names[g] || 'this game') + ' today. Free plays refill tomorrow.',
        [['Back to Arcade', () => location.href = 'games.html', 'secondary']]
      );
      return;
    }

    queueEvent('rewarded_ad_started', {
      game:g,
      unlockNumber:adStatus.used + 1,
      dailyLimit:adStatus.limit,
      unlocksLeft:adStatus.remaining
    });

    busy = true;

    const gameName = names[g] || 'game';
    const nativeAds = rewardedProvider();

    if (nativeAds) {
      busy = true;
      toast(nativeAds.testMode ? '📺 Loading rewarded test ad…' : '📺 Loading rewarded ad…');

      Promise.resolve(nativeAds.showRewarded('extraPlays'))
        .then(result => {
          if (!result?.earned) {
            busy = false;
            toast(result?.reason === 'consent-not-ready' ? 'Ad privacy setup is not ready. Please try again later.' : 'Ad closed before a reward was earned.');
            return;
          }

          const detail = grantRewardedPlayUnlock(g);
          busy = false;

          if (!detail) {
            if (typeof done === 'function') done();
            return;
          }

          toast('🎟️ +1 ' + gameName + ' play');
          if (typeof done === 'function') done();
        })
        .catch(error => {
          console.warn('Earnly rewarded ad failed', error);
          busy = false;
          panel(
            'Rewarded ad unavailable',
            (error?.code === 'EARNLY_AD_CONSENT'
              ? 'The ad privacy check could not finish. Check your connection and try again. (A02)'
              : error?.code === 'EARNLY_AD_TRACKING'
                ? 'The iPhone privacy prompt could not finish. Return to the app and try again. (A01)'
                : 'The ad could not load right now. Please try again later.') + ' Your play balance was not changed.',
            [
              ['Try Again', () => playAd(g, done), 'green'],
              ['Back to Arcade', () => location.href = 'games.html', 'secondary']
            ]
          );
        });
      return;
    }

    busy = false;
    out(g, done);
  }

  function resumeGameAfterRewardedPlay(g, done) {
    if (typeof done === 'function') {
      try { done(); } catch (error) { console.error('Earnly rewarded return callback failed', error); }
    }

    // Some games historically passed only a HUD-refresh callback to Arcade.out.
    // After the reward is granted, verify that the next run actually began.
    // If the game is still idle, press its normal Start control so every game
    // honors the promised "Watch ad → Play Again" flow without bypassing its
    // own consume/countdown/start logic.
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (remaining(g) <= 0) return;

      const status = document.getElementById('gameStatus');
      const text = String(status?.textContent || '').trim().toLowerCase();
      const active =
        status?.classList.contains('running') ||
        text.includes('running') ||
        text.includes('get ready') ||
        text.includes('starting') ||
        text.includes('paused');

      if (active) return;

      const candidates = [
        document.getElementById('startButton'),
        document.getElementById('blockDropBoardStart')
      ].filter(Boolean);

      const start = candidates.find(button => !button.disabled && button.offsetParent !== null) ||
        candidates.find(button => !button.disabled);

      if (start) start.click();
    }));
  }

  function out(g, done) {
    const playsNow = remaining(g);
    if (playsNow > 0) {
      toast('🎟️ ' + playsNow + ' ' + (names[g] || 'game') + ' play' + (playsNow === 1 ? '' : 's') + ' ready');
      if (typeof done === 'function') done();
      return;
    }
    const status = playAdStatus(g);
    const gameName = names[g] || 'this game';
    let buyingPlays=false;
    const paidOption=window.EarnlyPaidPlays ? [['3 extra plays · 5,000 Arcade Coins',async()=>{
      if(buyingPlays)return;buyingPlays=true;
      try{
        await window.EarnlyPaidPlays.buy(g);
        panel('3 extra plays ready','Added to '+gameName+'. Your existing plays are preserved.',[
          ['Return to game',()=>{if(typeof done==='function')done();},'green'],
          ['Games',()=>location.href='games.html','secondary']
        ]);
      }catch(error){toast(error.message);out(g,done);}finally{buyingPlays=false;}
    },'secondary']] : [];

    if (status.remaining <= 0) {
      panel(
        'Free plays refill tomorrow',
        'You’ve used both optional rewarded-play unlocks for ' + gameName + ' today. Your 3 free plays refill tomorrow.',
        [
          ['▶ Neon Slice · Unlimited free play', () => location.href = 'neon-slice.html', 'green'],
          ...paidOption,
        ['Choose Another Game', () => location.href = 'games.html', 'secondary']
        ]
      );
      return;
    }

    const provider = rewardedProvider();
    const rewardedLabel = provider
      ? (provider.testMode ? 'Watch test ad' : 'Watch ad')
      : '';

    queueEvent('one_more_run_shown', {
      game:g,
      unlocksLeft:status.remaining,
      dailyLimit:status.limit
    });

    panel(
      'One more run?',
      provider
        ? 'You used today’s free plays for ' + gameName + '. Watch one optional rewarded ad to unlock +1 play and jump straight back in. ' +
          status.remaining + ' of ' + status.limit + ' ad unlock' + (status.remaining === 1 ? '' : 's') + ' left today.'
        : 'Today’s free plays for ' + gameName + ' are used. Website video ads aren’t available yet. Play Neon Slice free with no daily limit and no Coins needed, or choose another game.',
      [
        ...(!provider ? [['▶ Neon Slice · Unlimited free play', () => location.href = 'neon-slice.html', 'green']] : []),
        ...(provider ? [[rewardedLabel + ' → Play Again', () => playAd(g, () => resumeGameAfterRewardedPlay(g, done)), 'green']] : []),
        ...paidOption,
        ['Choose Another Game', () => location.href = 'games.html', 'secondary']
      ]
    );
  }


  function gameGuide(options = {}) {
    const game = options.game;
    const surface = typeof options.surface === 'string'
      ? document.querySelector(options.surface)
      : options.surface;

    if (!game || !surface) return null;

    document.body.classList.add('game-guide-page');
    // Returning players have already learned the controls. Keep their board
    // and Start button near the top, even if they reopen the game tomorrow.
    const guideSeenKey = 'earnlyGameGuideSeen:' + game;
    try {
      if (localStorage.getItem(guideSeenKey) === '1' || best(game).value > 0) {
        document.body.classList.add('game-guide-returning');
      }
    } catch {}

    const surfaceRect = surface.getBoundingClientRect();
    const surfaceRadius = getComputedStyle(surface).borderRadius;

    const wrapper = document.createElement('div');
    wrapper.className = 'game-guide-surface-wrap';
    if (surfaceRect.width > 0) wrapper.style.width = Math.ceil(surfaceRect.width) + 'px';
    if (surfaceRadius) wrapper.style.borderRadius = surfaceRadius;

    surface.parentNode.insertBefore(wrapper, surface);
    wrapper.append(surface);
    surface.classList.add('game-guide-surface');

    // iPhone Safari can interpret fast repeated taps as a page-zoom gesture.
    // Keep zoom/gesture prevention scoped to the actual game area so the rest
    // of Earnly remains normally zoomable and accessible.
    let lastTouchEnd = 0;
    const preventGameGesture = event => {
      event.preventDefault();
    };

    wrapper.addEventListener('dblclick', preventGameGesture, { passive:false });
    wrapper.addEventListener('gesturestart', preventGameGesture, { passive:false });
    wrapper.addEventListener('gesturechange', preventGameGesture, { passive:false });
    wrapper.addEventListener('gestureend', preventGameGesture, { passive:false });

    wrapper.addEventListener('touchmove', event => {
      if (event.touches && event.touches.length > 1) event.preventDefault();
    }, { passive:false });

    wrapper.addEventListener('touchend', event => {
      const now = Date.now();
      if (now - lastTouchEnd <= 350) event.preventDefault();
      lastTouchEnd = now;
    }, { passive:false });

    const strip = document.createElement('section');
    strip.className = 'game-guide-strip';
    strip.setAttribute('aria-label', (names[game] || 'Game') + ' quick instructions');

    (options.steps || []).slice(0, 3).forEach(step => {
      const item = document.createElement('div');
      item.className = 'game-guide-step';

      const icon = document.createElement('span');
      icon.className = 'game-guide-step-icon';
      icon.textContent = step.icon || '•';

      const copy = document.createElement('div');
      const title = document.createElement('strong');
      title.textContent = step.title || '';
      const text = document.createElement('small');
      text.textContent = step.text || '';

      copy.append(title, text);
      item.append(icon, copy);
      strip.append(item);
    });

    wrapper.before(strip);

    const goalParams = new URLSearchParams(location.search);
    const goalSource = goalParams.get('goal');
    let goal = null;

    if (goalSource === 'daily' || goalSource === 'weekly') {
      sessionStorage.setItem('earnlyActiveGoal', JSON.stringify({
        source:goalSource,
        mission:goalParams.get('mission') || '',
        game,
        startedAt:Date.now()
      }));
    }

    if (goalSource === 'daily') {
      const challenge = challengeStatus();
      if (challenge.game === game && !challenge.claimed) {
        goal = {
          eyebrow:'TODAY’S CHALLENGE',
          icon:'🔥',
          title:challenge.title.replace(/^\S+\s*/, ''),
          description:challenge.description,
          progress:challenge.progress,
          target:challenge.goal,
          reward:'+' + challenge.reward + ' Coins',
          href:'stats.html#challengeCard',
          returnLabel:'Missions'
        };
      }
    } else if (goalSource === 'weekly') {
      const missionId = goalParams.get('mission');
      const mission = weeklyStatus().missions.find(item => item.id === missionId);
      if (mission && mission.game === game && !mission.claimed) {
        goal = {
          eyebrow:'WEEKLY MISSION',
          icon:mission.icon,
          title:mission.title,
          description:mission.description,
          progress:mission.progress,
          target:mission.goal,
          reward:'+' + mission.rewardXP + ' XP',
          href:'stats.html',
          returnLabel:'Missions'
        };
      }
    }

    if (goal) {
      const card = document.createElement('section');
      card.className = 'game-goal-card';

      const copy = document.createElement('div');
      copy.className = 'game-goal-copy';

      const eyebrow = document.createElement('span');
      eyebrow.className = 'game-goal-eyebrow';
      eyebrow.textContent = goal.eyebrow;

      const title = document.createElement('strong');
      title.textContent = goal.icon + ' ' + goal.title;

      const detail = document.createElement('small');
      detail.textContent = goal.description + ' · ' + goal.progress + '/' + goal.target;

      copy.append(eyebrow, title, detail);

      const side = document.createElement('div');
      side.className = 'game-goal-side';

      const reward = document.createElement('b');
      reward.textContent = goal.reward;

      const back = document.createElement('a');
      back.href = goal.href;
      back.textContent = '← ' + goal.returnLabel;

      side.append(reward, back);
      card.append(copy, side);
      strip.before(card);
    }

    const overlay = document.createElement('div');
    overlay.className = 'game-guide-overlay';
    overlay.setAttribute('aria-hidden', 'true');

    const overlayIcon = document.createElement('div');
    overlayIcon.className = 'game-guide-overlay-icon';
    overlayIcon.textContent = options.overlayIcon || '👆';

    const overlayTitle = document.createElement('strong');
    overlayTitle.className = 'game-guide-overlay-title';

    const overlayText = document.createElement('span');
    overlayText.className = 'game-guide-overlay-text';

    overlay.append(overlayIcon, overlayTitle, overlayText);
    wrapper.append(overlay);

    const tips = Array.isArray(options.tips) ? options.tips.filter(Boolean) : [];
    if (options.reward) tips.push(options.reward);

    if (tips.length) {
      const details = document.createElement('details');
      details.className = 'game-guide-more';

      const summary = document.createElement('summary');
      summary.textContent = 'More tips & rewards';
      details.append(summary);

      tips.forEach(tip => {
        const p = document.createElement('p');
        p.textContent = tip;
        details.append(p);
      });

      const afterTarget = options.detailsAfter
        ? (typeof options.detailsAfter === 'string'
            ? document.querySelector(options.detailsAfter)
            : options.detailsAfter)
        : wrapper;

      (afterTarget || wrapper).insertAdjacentElement('afterend', details);
    }

    const statusEl = document.querySelector(options.status || '#gameStatus');

    // Give every game the same compact pre-run summary so a first-time player
    // can see the cost, reward idea, and controls without opening extra help.
    const startButton = document.querySelector(options.startButton || '#startButton');
    if (startButton && !document.querySelector('.game-start-summary')) {
      const summary = document.createElement('section');
      summary.className = 'game-start-summary';
      summary.setAttribute('aria-label', (names[game] || 'Game') + ' start information');

      const plays = document.createElement('span');
      plays.className = 'game-start-summary-item game-start-plays';

      const reward = document.createElement('span');
      reward.className = 'game-start-summary-item game-start-reward';
      reward.textContent = options.reward ? '🪙 ' + options.reward : '🪙 Score-based reward';

      const control = document.createElement('span');
      control.className = 'game-start-summary-item game-start-control';
      const controlStep = (options.steps || []).find(step => String(step.title || '').toLowerCase() === 'control');
      control.textContent = controlStep ? '🎮 ' + controlStep.text : '🎮 Controls shown below';

      const syncStartSummary = () => {
        const left = remaining(game);
        plays.textContent = '🎟️ ' + left + ' play' + (left === 1 ? '' : 's') + ' left';
        summary.classList.toggle('out-of-plays', left <= 0);
      };

      summary.append(plays, reward, control);
      startButton.insertAdjacentElement('beforebegin', summary);
      syncStartSummary();
      window.addEventListener('pageshow', syncStartSummary);
      window.addEventListener('focus', syncStartSummary);
      window.addEventListener('storage', syncStartSummary);
      window.addEventListener('earnly-data-change', syncStartSummary);
    }

    // Keep game state (Ready / Running / Game Over) visually tied to the title
    // on every game page instead of leaving it floating below the stat row.
    if (statusEl && !statusEl.closest('.game-title-status-row')) {
      const header = statusEl.closest('.page-header') || document.querySelector('.page-header');
      const heading = header?.querySelector('h1');

      if (header && heading) {
        const row = document.createElement('div');
        row.className = 'game-title-status-row';
        heading.insertAdjacentElement('beforebegin', row);
        row.append(heading, statusEl);
        statusEl.classList.add('title-status');
      }
    }

    const refresh = () => {
      const statusText = (statusEl?.textContent || '').trim().toLowerCase();
      const active =
        statusEl?.classList.contains('running') ||
        statusText.includes('running') ||
        statusText.includes('get ready') ||
        statusText.includes('starting') ||
        statusText.includes('paused');

      // Paused is still an active run. Keep the real game board visible and
      // frozen instead of replacing it with the Ready/Out-of-Plays guide.
      if (active) {
        document.body.classList.add('game-guide-returning');
        try { localStorage.setItem(guideSeenKey, '1'); } catch {}
        overlay.classList.add('hidden');
        return;
      }

      overlay.classList.remove('hidden');

      const playsLeft = remaining(game);
      if (playsLeft <= 0) {
        overlayIcon.textContent = '🎟️';
        overlayTitle.textContent = 'Out of Plays';
        const adStatus = playAdStatus(game);
        overlayText.textContent = adStatus.remaining > 0
          ? 'Tap here to watch a rewarded ad and unlock +' + PLAY_AD_BONUS + ' plays'
          : 'Today’s rewarded-play limit is reached';
        return;
      }

      const replay =
        statusText.includes('over') ||
        statusText.includes('complete') ||
        statusText.includes('clear') ||
        statusText.includes('survived') ||
        statusText.includes('finished');

      overlayIcon.textContent = replay ? (options.replayIcon || '↻') : (options.overlayIcon || '👆');
      overlayTitle.textContent = replay
        ? (options.replayTitle || 'Tap to Play Again')
        : (options.overlayTitle || 'Tap to Start');
      overlayText.textContent = replay
        ? (options.replayText || options.overlayText || '')
        : (options.overlayText || '');
    };

    if (statusEl) {
      new MutationObserver(refresh).observe(statusEl, {
        childList:true,
        characterData:true,
        subtree:true,
        attributes:true
      });
    }

    window.addEventListener('pageshow', refresh);
    window.addEventListener('focus', refresh);
    window.addEventListener('storage', refresh);

    requestAnimationFrame(refresh);

    return {
      wrapper,
      overlay,
      refresh
    };
  }

  function showOnboarding(force = false) {
    const file = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
    if (!force) {
      if (file !== 'index.html' && file !== '') return;
      if (localStorage.getItem('arcadeOnboardingSeen') === '1') return;
      if (number('gamesCompletedEver') > 0) {
        localStorage.setItem('arcadeOnboardingSeen', '1');
        return;
      }
    }

    if (modal.open) {
      closeModalThen(() => showOnboarding(force));
      return;
    }

    modal.className = 'onboarding-dialog' + (force ? ' onboarding-info-dialog' : ' onboarding-first-visit');
    modal.replaceChildren();

    const head = document.createElement('div');
    head.className = 'onboarding-head';

    const icon = document.createElement('div');
    icon.className = 'onboarding-app-icon';
    icon.textContent = '🎮';

    const headCopy = document.createElement('div');
    const title = document.createElement('h2');
    title.textContent = force ? 'How Earnly Works' : 'Welcome to Earnly Arcade';
    const subtitle = document.createElement('p');
    subtitle.textContent = force ? 'The quick version.' : 'Three things. Then you’re playing.';
    headCopy.append(title, subtitle);
    head.append(icon, headCopy);

    const content = document.createElement('div');
    content.className = 'onboarding-content';

    if (force) {
      const list = document.createElement('div');
      list.className = 'onboarding-list';

      [
        ['🎟️','Plays','Most games have 3 free plays a day. Bubble Pop does not use daily plays.'],
        ['🪙','Coins + XP','Earn coins and XP by playing. Spend coins on avatar items and furniture.'],
        ['🔥','More plays','When offered, an optional ad unlocks +1 play, up to twice per game each day.']
      ].forEach(([itemIcon,itemTitle,itemText]) => {
        const row = document.createElement('div');
        row.className = 'onboarding-row';

        const badge = document.createElement('span');
        badge.className = 'onboarding-row-icon';
        badge.textContent = itemIcon;

        const copy = document.createElement('div');
        const strong = document.createElement('strong');
        strong.textContent = itemTitle;
        const text = document.createElement('span');
        text.textContent = itemText;
        copy.append(strong,text);

        row.append(badge,copy);
        list.append(row);
      });

      content.append(list);
    } else {
      const flow = document.createElement('div');
      flow.className = 'onboarding-flow';
      [
        ['🎟️','3 plays','Pick a game'],
        ['🎮','Play','Chase a score'],
        ['🪙 ⭐','Earn','Coins + XP']
      ].forEach(([itemIcon,itemTitle,itemText], index) => {
        const step = document.createElement('div');
        step.className = 'onboarding-flow-step';

        const stepIcon = document.createElement('span');
        stepIcon.className = 'onboarding-flow-icon';
        stepIcon.textContent = itemIcon;

        const strong = document.createElement('strong');
        strong.textContent = itemTitle;

        const small = document.createElement('small');
        small.textContent = itemText;

        step.append(stepIcon,strong,small);
        flow.append(step);

        if (index < 2) {
          const arrow = document.createElement('span');
          arrow.className = 'onboarding-flow-arrow';
          arrow.textContent = '→';
          flow.append(arrow);
        }
      });

      const starter = document.createElement('div');
      starter.className = 'onboarding-starter';
      starter.innerHTML =
        '<span class="onboarding-starter-icon">🎯</span>' +
        '<div><small>START HERE</small><strong>Tap Rush</strong><span>20 seconds · just tap the targets</span></div>';

      content.append(flow,starter);
    }

    const actions = document.createElement('div');
    actions.className = 'onboarding-actions';

    const secondary = document.createElement('button');
    secondary.className = 'onboarding-secondary';
    secondary.textContent = force ? 'Close' : 'Browse Games';
    secondary.addEventListener('click', () => {
      if (force) {
        closeModalThen(() => {});
        return;
      }
      localStorage.setItem('arcadeOnboardingSeen', '1');
      queueEvent('onboarding_completed', { destination:'games.html', path:'browse' });
      closeModalThen(() => { location.href = 'games.html'; });
    });

    const play = document.createElement('button');
    play.className = 'onboarding-primary';
    play.textContent = force ? 'Browse Games →' : 'Play Tap Rush →';
    play.addEventListener('click', () => {
      const destination = force ? 'games.html' : 'taprush.html';
      if (!force) {
        localStorage.setItem('arcadeOnboardingSeen', '1');
        queueEvent('onboarding_completed', { destination, starterGame:'tapRush', path:'starter' });
      }
      closeModalThen(() => { location.href = destination; });
    });

    actions.append(secondary,play);
    modal.append(head,content,actions);
    modal.showModal();
    if (!force) queueEvent('onboarding_shown', { landingPath:(location.pathname.split('/').pop() || 'index.html') });
  }

    let installPromptEvent = null;

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    installPromptEvent = event;
    window.dispatchEvent(new CustomEvent('earnly-install-available'));
  });

  window.addEventListener('appinstalled', () => {
    installPromptEvent = null;
    localStorage.setItem('arcadeInstalled', '1');
    toast('📱 Earnly Arcade installed!');
    window.dispatchEvent(new CustomEvent('earnly-install-changed'));
  });

  function installStatus() {
    const native = window.Capacitor?.isNativePlatform?.() === true;
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;

    const ua = navigator.userAgent || '';
    const isIOS = /iPad|iPhone|iPod/.test(ua) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

    return {
      standalone,
      native,
      isIOS,
      canPrompt:!native && !!installPromptEvent,
      installed:native || standalone || localStorage.getItem('arcadeInstalled') === '1'
    };
  }

  async function requestInstall() {
    const status = installStatus();

    if (status.native) {
      return { installed:true, method:'native' };
    }

    if (status.standalone) {
      toast('📱 Earnly is already running like an installed app');
      return { installed:true, method:'standalone' };
    }

    if (installPromptEvent) {
      const prompt = installPromptEvent;
      installPromptEvent = null;
      await prompt.prompt();
      const choice = await prompt.userChoice;
      return {
        installed:choice && choice.outcome === 'accepted',
        method:'prompt',
        outcome:choice?.outcome || 'dismissed'
      };
    }

    if (status.isIOS) {
      let transferCopied = false;
      if (hasMeaningfulProgress()) {
        try {
          const transfer = await copyTransferCode();
          transferCopied = transfer.copied;
        } catch {}
      }

      panel(
        '📱 Add Earnly to your iPhone',
        'In Safari:\n\n1. Tap the Share button.\n2. Choose “Add to Home Screen”.\n3. Tap Add.\n\n' +
        (transferCopied
          ? '✅ Your current Earnly progress was copied too. When the Home Screen app opens, tap “Restore Safari Progress.”'
          : 'If your Home Screen app starts fresh, open Account & Data to move your Safari progress over.'),
        [['Got It', () => {}, 'green']]
      );
      return { installed:false, method:'ios-help', transferCopied };
    }

    panel(
      '📱 Install Earnly Arcade',
      'Open this page in a browser that supports installing web apps, then use its Install or Add to Home Screen option.',
      [['Got It', () => {}, 'green']]
    );
    return { installed:false, method:'help' };
  }

  function mountConnectionBanner() {
    if (!document.body || document.getElementById('connectionBanner')) return;

    const banner = document.createElement('div');
    banner.id = 'connectionBanner';
    banner.className = 'connection-banner';
    banner.setAttribute('role', 'status');
    banner.hidden = true;
    document.body.append(banner);

    const render = () => {
      const offline = navigator.onLine === false;
      banner.hidden = !offline;
      banner.textContent = offline ? '📴 Offline mode · cached games are still available' : '';
      banner.classList.toggle('show', offline);
      document.body.classList.toggle('is-offline', offline);
    };

    window.addEventListener('online', () => {
      render();
      toast('🌐 Back online');
    });
    window.addEventListener('offline', render);
    render();
  }

  function mountLaunchSplash() {
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      window.navigator.standalone === true;

    if (!standalone || sessionStorage.getItem('arcadeSplashSeen') === '1') return;
    sessionStorage.setItem('arcadeSplashSeen', '1');

    const splash = document.createElement('div');
    splash.className = 'launch-splash';

    const icon = document.createElement('img');
    icon.src = 'earnly-icon.svg';
    icon.alt = '';

    const title = document.createElement('strong');
    title.textContent = 'Earnly Arcade';

    const subtitle = document.createElement('span');
    subtitle.textContent = 'Play. Earn. Level Up.';

    splash.append(icon, title, subtitle);
    document.body.append(splash);

    requestAnimationFrame(() => splash.classList.add('show'));
    setTimeout(() => {
      splash.classList.remove('show');
      setTimeout(() => splash.remove(), 260);
    }, reducedMotionEnabled() ? 250 : 800);
  }

  function appStatus() {
    return {
      version:APP_VERSION,
      online:navigator.onLine !== false,
      sound:soundEnabled(),
      haptics:hapticsEnabled(),
      reducedMotion:reducedMotionEnabled(),
      textScale:textScale(),
      textScalePercent:textScalePercent(),
      install:installStatus(),
      deviceId:deviceId(),
      sync:syncStatus()
    };
  }

    function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol !== 'https:' && location.hostname !== 'localhost') return;

    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./service-worker.js', { scope:'./', updateViaCache:'none' })
        .then(registration => {
          registration.update().catch(() => {});
        })
        .catch(() => {});
    }, { once:true });
  }


  // One shared catalogue keeps the phone and desktop navigation in sync.
  function appNavigation() {
    const file = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
    const gameFiles = new Set([
      'games.html','leaderboards.html','snake.html','blockdrop.html','taprush.html','memory.html',
      'dodger.html','brickbreaker.html','junglehopper.html','towerstack.html',
      'coincatch.html','colormatch.html','paddlerally.html','lanerunner.html','safecracker.html','stardefender.html','neonbreach.html','neondrift.html','turbo-kart.html','neonmaze.html','mini.html'
    ]);

    let active = file === 'index.html' ? 'home' : '';
    if (gameFiles.has(file)) active = 'games';
    else if (file === 'world.html') active = 'world';
    else if (file === 'apps.html' || file === 'earnly-sleep.html') active = 'apps';
    else if (file === 'stats.html' || file === 'rewards.html') active = 'rewards';
    else if (file === 'profile.html' || file === 'account.html' || file === 'settings.html') active = 'profile';

    const items = [
      ['home','🏠','Home','index.html'],
      ['games','🕹️','Games','games.html'],
      ['world','🌐','World','world.html'],
      ['apps','▦','Apps','apps.html'],
      ['rewards','🎁','Rewards','rewards.html'],
      ['profile','👤','Profile','profile.html']
    ];

    return {active,items};
  }

  function mountDesktopNav() {
    if (!document.body || document.getElementById('arcadeDesktopNav')) return;

    const container = document.querySelector('.container');
    if (!container) return;

    const {active,items} = appNavigation();

    const nav = document.createElement('nav');
    nav.id = 'arcadeDesktopNav';
    nav.className = 'desktop-nav';
    nav.setAttribute('aria-label', 'Earnly desktop navigation');

    items.forEach(([key, icon, label, href]) => {
      const link = document.createElement('a');
      link.className = 'desktop-nav-item' + (key === active ? ' active' : '');
      link.href = href;
      if (key === active) link.setAttribute('aria-current', 'page');
      link.textContent = icon + ' ' + label;
      nav.append(link);
    });

    const topbar = container.querySelector('.topbar');
    if (topbar) topbar.insertAdjacentElement('afterend', nav);
    else container.prepend(nav);
  }

  function mountBottomNav() {
    if (!document.body || document.getElementById('arcadeBottomNav')) return;

    const {active,items} = appNavigation();

    const nav = document.createElement('nav');
    nav.id = 'arcadeBottomNav';
    nav.className = 'bottom-nav';
    nav.setAttribute('aria-label', 'Earnly navigation');

    items.forEach(([key, icon, label, href]) => {
      const link = document.createElement('a');
      link.className = 'bottom-nav-item' + (key === active ? ' active' : '');
      link.href = href;
      if (key === active) link.setAttribute('aria-current', 'page');

      const iconSpan = document.createElement('span');
      iconSpan.className = 'bottom-nav-icon';
      iconSpan.innerHTML = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><use href="nav-icons.svg#${key}"></use></svg>`;
      iconSpan.setAttribute('aria-hidden', 'true');

      const labelSpan = document.createElement('span');
      labelSpan.className = 'bottom-nav-label';
      labelSpan.textContent = label;

      link.append(iconSpan, labelSpan);
      nav.append(link);
    });

    document.body.append(nav);
    document.body.classList.add('has-app-nav');
  }

  function bootCloudClient() {
    const file = location.pathname.split('/').pop() || 'index.html';
    if (file === 'account.html') return;

    const loadCloud = () => {
      if (window.EarnlyCloud || document.querySelector('script[data-earnly-cloud]')) return;
      const script = document.createElement('script');
      script.src = 'cloud.js';
      script.dataset.earnlyCloud = '1';
      script.async = true;
      document.head.append(script);
    };

    if (window.supabase?.createClient) {
      loadCloud();
      return;
    }

    if (document.querySelector('script[data-earnly-supabase]')) return;

    const sdk = document.createElement('script');
    sdk.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
    sdk.dataset.earnlySupabase = '1';
    sdk.async = true;
    sdk.addEventListener('load', loadCloud, { once:true });
    sdk.addEventListener('error', () => {
      window.addEventListener('online', bootCloudClient, { once:true });
    }, { once:true });
    document.head.append(sdk);
  }


  const compactLeaderboardGames = {
    'snake.html':'snake',
    'blockdrop.html':'blockDrop',
    'taprush.html':'tapRush',
    'memory.html':'memory',
    'dodger.html':'dodger',
    'brickbreaker.html':'brickBreaker',
    'junglehopper.html':'jungleHopper',
    'towerstack.html':'towerStack',
    'coincatch.html':'coinCatch',
    'colormatch.html':'colorMatch',
    'paddlerally.html':'paddleRally',
    'lanerunner.html':'laneRunner',
    'safecracker.html':'safeCracker',
    'stardefender.html':'starDefender',
    'neonbreach.html':'neonBreach',
    'neondrift.html':'neonDrift',
    'turbo-kart.html':'turboKart',
    'neonmaze.html':'neonMaze'
  };

  function currentCompactLeaderboardGame() {
    const file = (location.pathname.split('/').pop() || '').toLowerCase();
    if (compactLeaderboardGames[file]) return compactLeaderboardGames[file];
    if (file !== 'mini.html') return '';

    const requested = new URLSearchParams(location.search).get('game') || '';
    const allowed = new Set(['mergeRush','perfectDrop','spiralDrop','shapeFit','bounceRun','trafficEscape']);
    return allowed.has(requested) ? requested : '';
  }

  function compactLeaderboardScore(entry, data) {
    const value = Math.max(0, Math.floor(Number(entry?.score) || 0));
    return value.toLocaleString() + (data?.label ? ' ' + data.label : '');
  }

  function leaderboardUnitLabel(label, value) {
    const raw = String(label || 'points').trim().toLowerCase() || 'points';
    const plural = raw === 'score' ? 'points' : raw;
    if (Number(value) !== 1) return plural;

    const singular = {
      points:'point',
      apples:'apple',
      rows:'row',
      cars:'car',
      coins:'coin',
      moves:'move',
      blocks:'block',
      seconds:'second',
      matches:'match',
      passes:'pass',
      waves:'wave',
      bricks:'brick',
      dodges:'dodge'
    };
    if (singular[plural]) return singular[plural];
    if (plural.endsWith('ies')) return plural.slice(0, -3) + 'y';
    if (plural.endsWith('s') && !plural.endsWith('ss')) return plural.slice(0, -1);
    return plural;
  }

  function compactLeaderboardGap(myBest, thirdScore, label) {
    const mine = Math.max(0, Math.floor(Number(myBest) || 0));
    const target = Math.max(0, Math.floor(Number(thirdScore) || 0));
    if (!target) return '';
    if (mine >= target) return '🏆 You are in Top 3 range!';
    const gap = target - mine;
    return '🔥 ' + gap.toLocaleString() + ' ' + leaderboardUnitLabel(label, gap) + ' away from Top 3';
  }

  function mountCompactLeaderboard() {
    if (!document.body || document.getElementById('earnlyCompactLeaderboard')) return;
    const game = currentCompactLeaderboardGame();
    if (!game) return;
    const isBounceRun = game === 'bounceRun';

    const container = document.querySelector('.container');
    if (!container) return;

    const backLink = [...container.querySelectorAll('a.button.wide.secondary')]
      .find(link => /back to games|quit game/i.test(link.textContent || ''));
    const header = container.querySelector('.page-header, .snake-header');
    const playfield = container.querySelector('.blockdrop-playfield, canvas.touch-surface, canvas#game');
    const host = header?.parentElement || container;

    const card = document.createElement('section');
    card.id = 'earnlyCompactLeaderboard';
    card.className = 'compact-leaderboard-card';
    card.setAttribute('aria-label', isBounceRun ? 'Bounce Run global top ten high scores' : 'Top three global players');

    const top = document.createElement('div');
    top.className = 'compact-leaderboard-head';

    const titleWrap = document.createElement('div');
    const eyebrow = document.createElement('span');
    eyebrow.className = 'compact-leaderboard-eyebrow';
    eyebrow.textContent = isBounceRun ? 'DISTANCE CHALLENGE' : 'GLOBAL CHALLENGE';
    const title = document.createElement('strong');
    title.textContent = isBounceRun ? '🏆 Scores to Beat · Top 10' : '🏆 Top 3 to Beat';
    titleWrap.append(eyebrow, title);

    const fullLink = document.createElement('a');
    fullLink.className = 'compact-leaderboard-link';
    fullLink.href = 'leaderboards.html?game=' + encodeURIComponent(game);
    fullLink.textContent = 'View all →';
    top.append(titleWrap, fullLink);

    const list = document.createElement('div');
    list.className = 'compact-leaderboard-list';
    if (isBounceRun) {
      list.tabIndex = 0;
      list.setAttribute('aria-label', 'Scroll to see the top ten Bounce Run distances');
    }
    list.innerHTML = '<div class="compact-leaderboard-loading">Loading world scores…</div>';
    const ticker = document.createElement('div');
    ticker.className = 'compact-leaderboard-ticker';
    ticker.setAttribute('aria-label', 'Top players');
    const tickerTrack = document.createElement('span');
    tickerTrack.className = 'compact-leaderboard-ticker-track';
    ticker.append(tickerTrack);
    const updateTicker = (message) => {
      ticker.setAttribute('aria-label', game === 'neonBreach' ? message.split('     ✦     ').join(' · ') : message);
      tickerTrack.replaceChildren();
      for (let i = 0; i < 2; i++) {
        const segment = document.createElement('span');
        if (game === 'neonBreach') {
          // Inline SVG avoids missing decorative star glyphs; score text remains text.
          const sparkle = () => {
            const ns = 'http://www.w3.org/2000/svg';
            const icon = document.createElementNS(ns, 'svg');
            for (const [name, value] of Object.entries({width:'12',height:'12',viewBox:'0 0 24 24',fill:'currentColor','aria-hidden':'true',focusable:'false'})) icon.setAttribute(name,value);
            icon.style.verticalAlign = '-2px';
            const path = document.createElementNS(ns, 'path');
            path.setAttribute('d','M12 1.5 14.7 9.3 22.5 12 14.7 14.7 12 22.5 9.3 14.7 1.5 12 9.3 9.3Z');
            icon.append(path);
            return icon;
          };
          segment.append(sparkle());
          for (const part of message.split('     ✦     ')) segment.append(document.createTextNode('  '+part+'  '),sparkle());
        } else segment.textContent = '✦  ' + message + '  ✦';
        segment.setAttribute('aria-hidden', 'true');
        tickerTrack.append(segment);
      }
    };
    updateTicker('WORLD TOP PLAYERS · Loading scores…');

    const target = document.createElement('div');
    target.className = 'compact-leaderboard-target';
    target.textContent = isBounceRun ? 'Your personal best and next distance to beat will appear here.' : 'Set a personal best and chase the podium.';

    card.append(top, list, target, ticker);
    // Keep all three leaders visible before and during play. The active layout
    // shrinks the rows without covering the board or controls.
    // Bounce Run creates its jump and Pause/Quit controls after #surface.
    // Mount here first: those controls insert ahead of the rankings when play begins.
    if (isBounceRun && document.getElementById('surface')) document.getElementById('surface').insertAdjacentElement('afterend', card);
    else if (header) header.insertAdjacentElement('afterend', card);
    else if (playfield) playfield.insertAdjacentElement('beforebegin', card);
    else if (backLink) host.insertBefore(card, backLink);
    else host.append(card);

    const recordChip = document.createElement('a');
    recordChip.className = 'compact-leaderboard-record-chip';
    recordChip.href = fullLink.href;
    recordChip.textContent = '🏆 Top score';
    card.insertAdjacentElement('afterend', recordChip);

    const syncVisibility = () => {
      const active = document.body.classList.contains('game-active') ||
        !!document.querySelector('.game-status.running');
      if (card.classList.contains('during-game-compact') !== active) {
        card.classList.toggle('during-game-compact', active);
      }
    };
    syncVisibility();
    const visibilityObserver = new MutationObserver(syncVisibility);
    visibilityObserver.observe(document.body, {attributes:true, attributeFilter:['class']});
    const gameStatus = document.querySelector('.game-status');
    if (gameStatus) visibilityObserver.observe(gameStatus, {attributes:true, attributeFilter:['class']});
    window.addEventListener('pagehide', () => visibilityObserver.disconnect(), {once:true});

    const render = async () => {
      if (!window.EarnlyCloud?.leaderboard) return false;

      try {
        const localBest = best(game).value;
        const data = await window.EarnlyCloud.leaderboard(game, isBounceRun ? 10 : 3);
        const entries = (data?.entries || []).slice(0, isBounceRun ? 10 : 3);
        updateTicker(entries.length ? entries.map((entry, index) =>
          '#' + (index + 1) + ' @' + (entry.username || 'player') + ' ' + compactLeaderboardScore(entry, data)
        ).join('     ✦     ') : 'Be the first player on the world board');
        list.replaceChildren();
        if (entries[0]) {
          recordChip.textContent = '🏆 #1 ' + compactLeaderboardScore(entries[0], data);
          recordChip.setAttribute('aria-label', 'Top global score: ' + compactLeaderboardScore(entries[0], data));
        } else {
          recordChip.textContent = '🏆 Be #1';
        }

        if (!entries.length) {
          const empty = document.createElement('div');
          empty.className = 'compact-leaderboard-empty';
          empty.textContent = 'No world score yet — your run could be #1.';
          list.append(empty);
          target.textContent = localBest > 0
            ? 'Your best: ' + localBest.toLocaleString() + (isBounceRun ? ' distance · Be the first on this board!' : '')
            : 'Play now and claim the first spot.';
          return true;
        }

        entries.forEach((entry, index) => {
          const row = document.createElement('div');
          row.className = 'compact-leaderboard-row';

          const rank = document.createElement('span');
          rank.className = 'compact-leaderboard-rank';
          rank.textContent = index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : '#' + (index + 1);

          const avatar = document.createElement('span');
          avatar.className = 'compact-leaderboard-avatar';
          avatar.textContent = entry.avatar || '🎮';

          const player = document.createElement('span');
          player.className = 'compact-leaderboard-player';
          player.textContent = '@' + (entry.username || 'player');

          const score = document.createElement('strong');
          score.className = 'compact-leaderboard-score';
          score.textContent = compactLeaderboardScore(entry, data);

          row.append(rank, avatar, player, score);
          list.append(row);
        });

        const thirdScore = entries.length >= 3 ? Number(entries[2].score || 0) : 0;
        const gap = compactLeaderboardGap(localBest, thirdScore, data?.label);
        const mine = localBest > 0 ? 'Your best: ' + localBest.toLocaleString() : 'No personal best yet';
        if (isBounceRun) {
          // Choose the lowest displayed score the player has not yet beaten,
          // instead of demanding that a new runner immediately beat #1.
          const nextIndex = entries.findIndex(entry => Number(entry.score || 0) <= localBest);
          const chaseIndex = nextIndex < 0 ? entries.length - 1 : nextIndex - 1;
          if (chaseIndex >= 0) {
            const next = entries[chaseIndex];
            const scoreToBeat = Math.max(0, Math.floor(Number(next.score) || 0)) + 1;
            const remaining = Math.max(0, scoreToBeat - localBest);
            target.textContent = '🎯 ' + mine + ' distance · Beat #' + (chaseIndex + 1) + ': ' + scoreToBeat.toLocaleString() + ' (' + remaining.toLocaleString() + ' to go)';
          } else {
            target.textContent = '🏆 ' + mine + ' distance · Your best tops these scores. Keep defending it!';
          }
        } else {
          target.textContent = gap ? mine + ' · ' + gap : mine + ' · Beat a score above to climb the board';
        }
        return true;
      } catch {
        updateTicker('World scores unavailable right now');
        list.innerHTML = '<div class="compact-leaderboard-empty">World scores unavailable right now.</div>';
        target.textContent = 'Your best: ' + Math.max(0, Number(best(game).value) || 0).toLocaleString();
        return true;
      }
    };

    let attempts = 0;
    const loadWhenReady = () => {
      attempts += 1;
      render().then(done => {
        if (!done && attempts < 30) setTimeout(loadWhenReady, 250);
      });
    };
    loadWhenReady();

    window.addEventListener('earnly-leaderboard-updated', () => render(), { passive:true });
    window.addEventListener('earnly-run-recorded', () => render(), { passive:true });
  }

  captureAcquisition();
  repairLifetimeCounters();
  mountCompactLeaderboard();
  repairGameStats();
  applyTextScale();
  applyMotionPreference();
  mountBottomNav();
  mountDesktopNav();
  mountConnectionBanner();
  mountLaunchSplash();
  registerServiceWorker();
  bootCloudClient();

  let gameplayLockedScrollY = 0;

  function setGameplayScrollLock(enabled) {
    const html = document.documentElement;
    const body = document.body;
    if (!body) return;

    const locked = body.classList.contains('earnly-gameplay-locked');
    if (enabled && !locked) {
      gameplayLockedScrollY = window.scrollY || window.pageYOffset || 0;
      html.classList.add('earnly-gameplay-locked');
      body.classList.add('earnly-gameplay-locked');
      body.style.top = '-' + gameplayLockedScrollY + 'px';
      return;
    }

    if (!enabled && locked) {
      html.classList.remove('earnly-gameplay-locked');
      body.classList.remove('earnly-gameplay-locked');
      body.style.top = '';
      const restoreY = gameplayLockedScrollY;
      requestAnimationFrame(() => window.scrollTo(0, restoreY));
    }
  }

  function setupGameplayScrollLock() {
    const sync = () => {
      const running = !!document.querySelector('.game-status.running');
      const paused = document.body?.classList.contains('earnly-game-paused');
      // Traffic Escape has useful controls/help below its board. Keeping the
      // whole body position:fixed while running clips that lower content on
      // iPhone, so let this tap-only game keep normal vertical scrolling.
      // Bounce Run has a touch-scrollable leaderboard beneath its controls.
      const allowGameScroll = document.body?.classList.contains('mini-traffic') ||
        document.body?.classList.contains('mini-bounceRun');
      setGameplayScrollLock((running || paused) && !allowGameScroll);
    };

    const start = () => {
      sync();

      const observer = new MutationObserver(sync);
      observer.observe(document.body, {
        subtree:true,
        attributes:true,
        attributeFilter:['class']
      });

      window.addEventListener('pagehide', () => {
        observer.disconnect();
        setGameplayScrollLock(false);
      }, { once:true });
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', start, { once:true });
    } else {
      start();
    }
  }

  // Activate the shared gameplay scroll lock on every arcade page. The helper
  // waits for DOMContentLoaded when necessary, so calling it here is safe even
  // when arcade.js is loaded in the document head.
  setupGameplayScrollLock();

  // Intercept before individual games clean up their run or navigate away.
  const markGameExits = () => document.querySelectorAll('a[href="games.html"]').forEach(link => {
    if (/quit|back to games/i.test(link.textContent || '')) link.classList.add('earnly-game-exit');
  });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', markGameExits, {once:true});
  else markGameExits();
  let confirmedQuit = null;
  let quitPrompt = null;
  window.addEventListener('click', event => {
    const publicExit = event.target instanceof Element && event.target.closest('.public-footer a,.game-guide-link');
    const activeGame = document.querySelector('#gameStatus.running') || document.body.classList.contains('earnly-game-paused');
    const exit = (publicExit && activeGame ? publicExit : null) || (event.target instanceof Element && event.target.closest(
      '#snakeQuit,#blockDropExit,#brickQuit,#coinCatchExit,#earnlyQuitButton,#miniGameExit,.back-games,.earnly-game-exit'
    ));
    if (!exit || exit === confirmedQuit) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (quitPrompt) return;
    const pauseButton = document.getElementById('earnlyPauseButton') || document.getElementById('pauseButton');
    const alreadyPaused = document.body.classList.contains('earnly-game-paused');
    if (pauseButton && !pauseButton.hidden && !alreadyPaused) pauseButton.click();
    const pausedForPrompt = !alreadyPaused && document.body.classList.contains('earnly-game-paused');
    const dialog = document.createElement('dialog');
    dialog.className = 'earnly-quit-dialog modal-backdrop';
    dialog.setAttribute('aria-labelledby', 'earnlyQuitTitle');
    dialog.innerHTML = '<h2 id="earnlyQuitTitle">Quit this game?</h2><p>Are you sure you want to quit this game?</p><div class="earnly-quit-actions"><button type="button" data-keep>Keep Playing</button><button type="button" class="secondary" data-quit>Quit Game</button></div>';
    document.body.append(dialog);
    quitPrompt = dialog;
    const close = keep => {
      dialog.close();
      dialog.remove();
      quitPrompt = null;
      if (keep) {
        if (pausedForPrompt) pauseButton.click();
        exit.focus();
      } else {
        confirmedQuit = exit;
        exit.click();
        confirmedQuit = null;
      }
    };
    dialog.querySelector('[data-keep]').addEventListener('click', () => close(true));
    dialog.querySelector('[data-quit]').addEventListener('click', () => close(false));
    dialog.addEventListener('cancel', event => { event.preventDefault(); close(true); });
    dialog.showModal();
    dialog.querySelector('[data-keep]').focus();
  }, {capture:true});

  function installPauseControl(options = {}) {
    const status = document.getElementById('gameStatus');
    if (!status || document.getElementById('earnlyPauseButton')) return null;
    const isRunning = options.isRunning || (() => status.classList.contains('running'));
    const pause = options.pause || (() => {});
    const resume = options.resume || (() => {});
    let paused = false;
    const button = document.createElement('button');
    button.id = 'earnlyPauseButton';
    button.type = 'button';
    button.className = 'secondary earnly-pause-button';
    button.textContent = '⏸ Pause';
    button.hidden = true;
    // Pages with a tailored exit already place it beside their own controls.
    const hasGameExit = ['snakeQuit','blockDropExit','brickQuit','coinCatchExit','safeCrackerExit']
      .some(id => document.getElementById(id));
    const quit = hasGameExit ? null : document.createElement('a');
    if (quit) {
      quit.id = 'earnlyQuitButton';
      quit.className = 'earnly-quit-button';
      quit.href = 'games.html';
      quit.textContent = '× Quit';
      quit.setAttribute('aria-label', 'Quit game and return to Games');
      quit.hidden = true;
      document.body.append(quit);
    }

    // Keep pause beside the status when there is room, but never bury it
    // inside a title row where a long game name can squeeze it off-screen.
    const titleRow = status.closest('.game-title-status-row');
    const host = titleRow?.parentElement || status.parentElement || status;
    if (titleRow) titleRow.insertAdjacentElement('afterend', button);
    else host.append(button);
    // Some game headers use transforms, which would anchor a fixed button to
    // the header instead of the viewport. Put the mobile dock on the body.
    if (window.matchMedia('(max-width:600px)').matches) document.body.append(button);

    // Keep the session actions immediately below the board on compact screens.
    // Snake and Block Drop have their own tailored control docks.
    if (window.matchMedia('(max-width:600px)').matches &&
        !document.body.classList.contains('snake-page') &&
        !document.body.classList.contains('blockdrop-page')) {
      const board = document.querySelector('canvas#game, .blockdrop-playfield, canvas.touch-surface');
      if (board) {
        const dock = document.createElement('div');
        dock.className = 'earnly-session-dock';
        const tailoredQuit = ['brickQuit','coinCatchExit','safeCrackerExit'].map(id => document.getElementById(id)).find(Boolean);
        const surface = board.closest('.game-guide-surface-wrap') || board;
        surface.insertAdjacentElement('afterend', dock);
        dock.append(button);
        if (tailoredQuit || quit) dock.append(tailoredQuit || quit);
      }
    }

    const sync = () => {
      const active = !!isRunning();

      // A run can end while paused (navigation, result modal, game cleanup).
      // Never carry that paused state into the next replay.
      if (!active && paused) {
        paused = false;
        try { resume(); } catch {}
        button.textContent = '⏸ Pause';
        document.body.classList.remove('earnly-game-paused');
      }

      if (!active) {
        button.textContent = '⏸ Pause';
        button.hidden = true;
        if (quit) quit.hidden = true;
        document.body.classList.remove('earnly-game-paused');
        return;
      }
      button.hidden = false;
      if (quit) quit.hidden = false;
    };

    // While paused, game input must be inert. Keep normal page/navigation
    // controls usable, but block taps, swipes and gameplay keys from reaching
    // the board until Resume is pressed.
    const resumePaused = () => {
      if (!paused) return;
      paused = false;
      resume();
      button.textContent = '⏸ Pause';
      status.textContent = 'Running';
      status.classList.add('running');
      document.body.classList.remove('earnly-game-paused');
      sync();
    };
    const blockPausedGameInput = event => {
      if (!paused) return;
      const target = event.target instanceof Element ? event.target : null;
      if (event.type !== 'keydown' && (target === button || button.contains(target))) return;
      if (target?.closest('a,.bottom-nav,.desktop-nav,.modal-backdrop,.game-result-dialog')) return;
      if (event.type === 'keydown' && (event.key === 'Tab' || event.key === 'Escape')) return;
      if (options.allowWhilePaused?.(event)) return;
      if (options.resumeOnInput?.(event)) {
        resumePaused();
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
    };
    ['pointerdown','pointermove','pointerup','touchstart','touchmove','touchend','click','keydown'].forEach(type => {
      window.addEventListener(type, blockPausedGameInput, {capture:true, passive:false});
    });

    button.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      if (!isRunning() && !paused) return;
      if (!paused) {
        paused = true;
        pause();
        button.textContent = '▶ Resume';
        status.textContent = 'Paused';
        status.classList.remove('running');
        document.body.classList.add('earnly-game-paused');
      } else {
        resumePaused();
      }
      sync();
    });

    // Games change status text/class and some keep their own running flag.
    // Observe both, then do a tiny polling fallback so the control stays
    // correct even when a game starts without mutating the status class.
    const observer = new MutationObserver(sync);
    observer.observe(status, {attributes:true, childList:true, characterData:true, subtree:true});
    const syncTimer = setInterval(sync, 250);
    const cleanupPauseControl = event => {
      if (event.persisted && options.preserveOnHistoryRestore) return;
      window.removeEventListener('pagehide', cleanupPauseControl);
      if (paused) {
        paused = false;
        try { resume(); } catch {}
        document.body.classList.remove('earnly-game-paused');
      }
      observer.disconnect();
      clearInterval(syncTimer);
      ['pointerdown','pointermove','pointerup','touchstart','touchmove','touchend','click','keydown'].forEach(type => {
        window.removeEventListener(type, blockPausedGameInput, {capture:true});
      });
    };
    window.addEventListener('pagehide', cleanupPauseControl);
    sync();
    return { button, isPaused:() => paused, resume:resumePaused, sync };
  }

  function isProtectedGameControlTarget(target) {
    const element = target instanceof Element ? target : null;
    if (!element) return false;
    return !!element.closest(
      'a,button,input,textarea,select,summary,[role="button"],' +
      '.bottom-nav,.desktop-nav,.modal-backdrop,.game-result-dialog,.toast'
    );
  }

  function inExpandedGameZone(event, surface, padding = 110) {
    if (!surface || isProtectedGameControlTarget(event?.target)) return false;
    const rect = surface.getBoundingClientRect();
    const x = Number(event?.clientX);
    const y = Number(event?.clientY);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return false;

    const horizontalPadding = Math.min(80, Math.max(30, padding * .55));
    return x >= rect.left - horizontalPadding &&
      x <= rect.right + horizontalPadding &&
      y >= rect.top - padding &&
      y <= rect.bottom + padding;
  }

  function gameSurfaceX(clientX, surface, logicalWidth) {
    const rect = surface.getBoundingClientRect();
    const width = Number(logicalWidth) || surface.width || rect.width || 1;
    const normalized = (Number(clientX) - rect.left) / Math.max(1, rect.width);
    return Math.max(0, Math.min(width, normalized * width));
  }

  return {
    names,
    FREE_PLAYS,
    PLAY_AD_BONUS,
    PLAY_AD_DAILY_LIMIT,
    hasUnlimitedPlays,
    remaining,
    playAdStatus,
    resetPrototypePlays,
    consume,
    best,
    recordResult,
    achievements,
    achievementSummary,
    profileName,
    setProfileName,
    profileAvatars,
    profileIconKey,
    profileIcon,
    setProfileIcon,
    leaderboardUsername,
    xpStatus,
    addXP,
    favorites,
    isFavorite,
    toggleFavorite,
    playedGames,
    recentGames,
    markRecent,
    gameStats,
    allGameStats,
    mostPlayedGame,
    streakRewardStatus,
    claimStreakReward,
    repairLifetimeCounters,
    repairGameStats,
    textScale,
    textScalePercent,
    setTextScale,
    applyTextScale,
    showOnboarding,
    installStatus,
    requestInstall,
    deviceId,
    syncStatus,
    pendingSyncEvents,
    clearSyncEvents,
    trackEvent,
    acquisitionContext,
    captureAcquisition,
    snapshotData,
    hasMeaningfulProgress,
    transferCode,
    copyTransferCode,
    restoreTransferCode,
    restoreTransferFromClipboard,
    downloadBackup,
    restoreSnapshot,
    restoreBackupFile,
    stats,
    weeklyStatus,
    claimWeeklyMission,
    activity,
    gameReward,
    earn,
    recordCoinSpend,
    panel,
    gameResult,
    milestone,
    toast,
    soundEnabled,
    setSoundEnabled,
    hapticsEnabled,
    setHapticsEnabled,
    reducedMotionEnabled,
    setReducedMotionEnabled,
    appStatus,
    prepareSound() { audio(); },
    feedback,
    countdown,
    resultText,
    gameGuide,
    setGameplayScrollLock,
    installPauseControl,
    isProtectedGameControlTarget,
    inExpandedGameZone,
    gameSurfaceX,
    offerAdContinue,
    playAd,
    ad:playAd,
    out,
    number,
    history,
    dailyCoinStatus,
    dailyMissionStatus,
    claimDailyMission,
    applyServerWallet,
    claimDailyBonus,
    recordConfirmedDailyBonus,
    dailyBonusStatus,
    challengeStatus,
    claimChallenge
  };
})();

(function ensureEarnlyCloudEverywhere(){
  function loadScript(src, onload){
    const existing = Array.from(document.scripts).find(script => script.src === src);
    if (existing) {
      if (onload) existing.addEventListener('load', onload, { once:true });
      return existing;
    }

    const script = document.createElement('script');
    script.src = src;
    script.async = false;
    if (onload) script.addEventListener('load', onload, { once:true });
    document.head.append(script);
    return script;
  }

  function start(){
    loadScript(new URL('paid-plays.js',location.href).href);
    loadScript(new URL('shop-presence.js',location.href).href);
    try {
      if (sessionStorage.getItem('earnlyStudioWatchedCreation')) {
        import('./studio-ready-notice.js').then(module => module.mountStudioReadyNotice()).catch(() => {});
      }
    } catch {}
    if (window.EarnlyCloud) return;

    const cloudUrl = new URL('cloud.js', location.href).href;
    const loadCloud = () => {
      if (!window.EarnlyCloud) loadScript(cloudUrl);
    };

    if (window.supabase) {
      loadCloud();
      return;
    }

    const supabaseUrl = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';
    const existingSupabase = Array.from(document.scripts).find(script => script.src === supabaseUrl);

    if (existingSupabase) {
      if (window.supabase) loadCloud();
      else existingSupabase.addEventListener('load', loadCloud, { once:true });
      return;
    }

    loadScript(supabaseUrl, loadCloud);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, { once:true });
  } else {
    start();
  }
})();


(function installEarnlyRewardPreviewPulse(){
  function mount(){
    const preview=document.getElementById('rewardPreview');
    if(!preview || preview.dataset.earnlyPulseInstalled==='1') return;
    const host=preview.closest('.meta-pill');
    if(!host) return;
    preview.dataset.earnlyPulseInstalled='1';
    let last=(preview.textContent||'').trim();
    const observer=new MutationObserver(()=>{
      const next=(preview.textContent||'').trim();
      if(next===last) return;
      last=next;
      host.classList.remove('earnly-reward-bump');
      void host.offsetWidth;
      host.classList.add('earnly-reward-bump');
    });
    observer.observe(preview,{childList:true,subtree:true,characterData:true});
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',mount,{once:true});
  else mount();
})();

// Every header coin balance has one destination; preserve its live balance node.
(()=>{function mount(){
 document.querySelectorAll('.balance-chip').forEach(chip=>{
  if(!chip.querySelector('#balance'))return;
  let link=chip;
  if(chip.tagName!=='A'){link=document.createElement('a');for(const a of chip.attributes)link.setAttribute(a.name,a.value);while(chip.firstChild)link.append(chip.firstChild);chip.replaceWith(link);}
  link.href='avatars.html#coin-shop';link.setAttribute('aria-label','Arcade Coins · open coin shop');
 });
}if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();})();
