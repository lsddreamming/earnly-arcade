const { test, expect } = require('@playwright/test');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');

test('iOS archive replaces the generated placeholder with the branded opaque icon', () => {
  const png=fs.readFileSync(path.join(ROOT,'ios-icon-1024.png'));
  expect(png.subarray(0,8).toString('hex')).toBe('89504e470d0a1a0a');
  expect(png.readUInt32BE(16)).toBe(1024);
  expect(png.readUInt32BE(20)).toBe(1024);
  expect(png[25]).toBe(2); // RGB, no alpha channel
  expect(read('scripts/configure-ios.mjs')).toContain('await copyFile(iconSource, iconDestination)');
});

const dedicatedGames = [
  'snake.html',
  'blockdrop.html',
  'taprush.html',
  'memory.html',

  'brickbreaker.html',
  'junglehopper.html',
  'towerstack.html',
  'coincatch.html',
  'colormatch.html',
  'paddlerally.html',
  'lanerunner.html',
  'safecracker.html',
  'stardefender.html',
  'neonmaze.html'
];

const expectedGameKeys = [
  'snake',
  'blockDrop',
  'tapRush',
  'memory',
  'brickBreaker',
  'jungleHopper',
  'towerStack',
  'coinCatch',
  'colorMatch',
  'paddleRally',
  'laneRunner',
  'safeCracker',
  'neonDrift',
  'turboKart',
  'mergeRush',
  'perfectDrop',
  'spiralDrop',
  'shapeFit',
  'bounceRun',
  'trafficEscape',
  'starDefender',
  'neonBreach',
  'neonMaze'
];

function objectKeysNear(source, label) {
  const labelIndex = source.indexOf(label);
  expect(labelIndex, label + ' should exist').toBeGreaterThanOrEqual(0);
  const open = source.indexOf('{', labelIndex);
  let depth = 0;
  let quote = null;
  let escaped = false;
  let end = -1;

  for (let i = open; i < source.length; i++) {
    const ch = source[i];
    if (quote) {
      if (escaped) escaped = false;
      else if (ch === '\\') escaped = true;
      else if (ch === quote) quote = null;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === '`') {
      quote = ch;
      continue;
    }
    if (ch === '{') depth++;
    if (ch === '}') {
      depth--;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }

  expect(end, label + ' object should close').toBeGreaterThan(open);
  return [...source.slice(open + 1, end).matchAll(/^\s*([A-Za-z][A-Za-z0-9]*)\s*:/gm)]
    .map(match => match[1]);
}

test('42 catalog games retain historical reward records for the unlisted racer', () => {
  const arcade = read('arcade.js');
  const games = read('games.html');
  const mini = read('mini-games.js');

  const names = objectKeysNear(arcade, 'const names');
  const bestConfig = objectKeysNear(arcade, 'const bestConfig');
  const miniConfigs = objectKeysNear(mini, 'const configs');
  const catalog = [...games.matchAll(/\{\s*key:'([^']+)'/g)].map(match => match[1]);

  expect(new Set(catalog).size).toBe(42);
  expect([...catalog].sort()).toEqual([...expectedGameKeys.filter(game => game !== 'turboKart'), 'kaijolotl', 'goldenAcres', 'boltBrawl', 'taterTide', 'neonGetaway', 'rainline', 'spudLaunch', 'spudSlopes', 'crystalCommand', 'bubblePop', 'neonSlice', 'earnlyStreetRacing', 'spuddyTurf', 'spuddyEvolution', 'bigFishEnergy', 'metalMayhem', 'spudsKitchen', 'spudsEmpire', 'spuddyDefense', 'skyTownFlyer'].sort());
  expect([...names].sort()).toEqual([...expectedGameKeys].sort());
  expect([...bestConfig].sort()).toEqual([...expectedGameKeys, 'dodger'].sort());
  expect([...miniConfigs].sort()).toEqual([
    'bounceRun',
    'mergeRush',
    'perfectDrop',
    'shapeFit',
    'spiralDrop',
    'trafficEscape'
  ].sort());
});

test('dedicated games keep the shared play, result, and out-of-plays contract', () => {
  for (const file of dedicatedGames) {
    const source = read(file);
    expect(source, file + ' consumes exactly one play per start path').toContain('Arcade.consume(');
    const resultModule = source.match(/<script src="(taprush-page[.]js)\?[^"]+"><\/script>/)?.[1];
    const gameSource = resultModule ? source + read(resultModule) : source;
    expect(gameSource, file + ' uses the shared result dialog').toContain('Arcade.gameResult(');
    expect(source, file + ' uses the shared out-of-plays flow').toContain('Arcade.out(');
    expect(gameSource, file + ' must not use browser alert').not.toMatch(/\balert\s*\(/);
    expect(gameSource, file + ' must not use browser confirm').not.toMatch(/\bconfirm\s*\(/);
    expect(source, file + ' loads premium styling').toMatch(/premium\.css/);
    expect(source, file + ' supports iPhone safe areas').toMatch(/viewport-fit=cover/);
  }
});

test('all mobile game screens hide the fixed app nav during live play', () => {
  const css = read('arcade.css');

  expect(css).toContain('body.game-active #arcadeBottomNav');
  expect(css).toContain('body.game-active .topbar');
  expect(css).toContain('display:none!important');
  expect(css).toContain('body.game-active.has-app-nav .container');
  expect(css).toContain('padding-bottom:max(18px,calc(env(safe-area-inset-bottom) + 10px))!important');
});

test('Traffic Escape hides safe answers and uses the tested city engine', () => {
  const source = read('traffic-escape-engine.js');
  const game = read('traffic-escape-game.js');
  expect(source).toContain('COUNTS=[6,7,8,9,9,10,10],LIMITS=[16,14,12,10,9,8,7]');
  expect(source).toContain('dependencyDepth(board)<MIN_DEPTH[district]');
  expect(source).toContain('maxOpen=district>=4?1:2');
  expect(source).toContain("if(s.strikes>=3)end('crashes')");
  expect(source).toContain("if(s.level===7)end('complete')");
  expect(game).toContain("b.className='traffic-car'");
  expect(game).not.toContain('clear-path');
  expect(read('traffic-escape.css')).not.toContain('.traffic-car.clear-path');
  expect(read('mini-games.js')).toContain('TrafficEscapeGame.create({surface,ui,finish,isPaused:()=>miniPaused})');
});




test('the mobile pause dock covers dedicated, mini, and Paddle Rally games without breaking bottom swipes', () => {
  const css = read('arcade.css');
  const shared = read('arcade.js');
  const minis = read('mini-games.js');
  const rally = read('paddlerally.html');
  expect(css).toContain('html body.game-active:not(.pause-in-header) #earnlyPauseButton');
  expect(css).toContain('html body.paddlerally-page #pauseButton:not([hidden])');
  expect(css).toContain('bottom:calc(18px + env(safe-area-inset-bottom))!important;');
  expect(shared).toContain("document.body.append(button);");
  for (const game of dedicatedGames.filter(file => file !== 'paddlerally.html')) {
    expect(read(game), game).toContain('Arcade.installPauseControl(');
  }
  expect(minis).toContain('Arcade.installPauseControl(');
  expect(rally).toContain("document.body.append(pauseButton);");
  for (const game of ['coincatch.html', 'brickbreaker.html']) {
    const source = read(game);
    expect(source, game).toContain('pauseBottom<boardTop?pauseBottom+4:Math.max(0,boardTop-110)');
  }
});

test('Lane Runner smooth steering uses physical car position for collisions', () => {
  const source = read('lanerunner.html');

  expect(source).toContain("playerX+=(lanes[targetLane]-playerX)");
  expect(source).toContain("Math.abs(lanes[o.lane]-playerX)<40");
  expect(source).not.toContain("const crossedPlayer=o.lane===lane");
  expect(source).toContain("Fixed, low-contrast lane guides avoid flicker");
  expect(source).not.toContain("ctx.setLineDash([24,20])");
});

test('gameplay clocks start after the 3-2-1 countdown', () => {
  for (const file of dedicatedGames) {
    const source = read(file);
    const modern = file === 'stardefender.html' || file === 'neonmaze.html';
    const startIndex = source.indexOf(modern ? 'function start()' : 'function startGame');
    const countdownIndex = source.indexOf('Arcade.countdown', startIndex);

    expect(startIndex, file + ' startGame should exist').toBeGreaterThanOrEqual(0);
    expect(countdownIndex, file + ' countdown should exist').toBeGreaterThan(startIndex);

    const beforeCountdown = source.slice(startIndex, countdownIndex);
    expect(beforeCountdown, file + ' should not count countdown time').not.toMatch(
      modern ? /startedAt\s*=\s*performance\.now\(\)/ : /earnlyRunStartedAt\s*=\s*performance\.now\(\)/
    );

    const countdownBody = source.slice(countdownIndex, countdownIndex + 700);
    expect(countdownBody, file + ' should start its play clock inside countdown completion').toMatch(
      modern ? /startedAt\s*=\s*performance\.now\(\)/ : /earnlyRunStartedAt\s*=\s*performance\.now\(\)/
    );
  }

  const mini = read('mini-games.js');
  const startIndex = mini.indexOf('function startGame');
  const countdownIndex = mini.indexOf('Arcade.countdown', startIndex);
  const countdownBody = mini.slice(countdownIndex, countdownIndex + 700);
  expect(countdownBody).toMatch(/runStartedAt\s*=\s*performance\.now\(\)/);
});

test('native coin bonus requires a server ticket while play unlocks stay separate', () => {
  const nativeAds = read('native-ads-entry.js');
  const arcade = read('arcade.js');

  expect(nativeAds).toContain("extraPlays: 'ca-app-pub-8864401806510610/8249888009'");
  expect(nativeAds).toContain("bonusCoins: 'ca-app-pub-8864401806510610/1831908609'");
  expect(nativeAds).toContain("kind === 'bonusCoins' && !ticket");
  expect(nativeAds).toContain('ssv:{ customData:ticket }');
  expect(arcade).toContain("nativeAds.showRewarded('extraPlays')");
  expect(arcade).not.toContain("showRewarded('bonusCoins')");
});

test('rewarded play unlocks stay play-only and guarded against duplicate grants', () => {
  const arcade = read('arcade.js');

  expect(arcade).toContain('const FREE_PLAYS = 3;');
  expect(arcade).toContain('const PLAY_AD_BONUS = 1;');
  expect(arcade).toContain('const PLAY_AD_DAILY_LIMIT = 2;');
  expect(arcade).toContain("if (latestStatus.remaining <= 0 || remaining(g) > 0) return null;");
  expect(arcade).toContain("if (remaining(g) > 0)");
  expect(arcade).toContain("setNumber(g + 'PlayAdUnlocks', latestStatus.used + 1);");
  expect(arcade).toContain('grantPlays(g, PLAY_AD_BONUS);');

  const playAdStart = arcade.indexOf('function playAd(');
  const outStart = arcade.indexOf('function out(', playAdStart);
  const rewardedFlow = arcade.slice(playAdStart, outStart);
  expect(rewardedFlow).not.toMatch(/\bearn\s*\(/);
  expect(rewardedFlow).not.toMatch(/setNumber\(\s*['"]points['"]/);
});

test('result replay never depends on a play balance', () => {
  const arcade = read('arcade.js');
  const start = arcade.indexOf('function gameResult(');
  const end = arcade.indexOf('function toast(', start);
  const resultFlow = arcade.slice(start, end);

  expect(resultFlow).toContain("primary.textContent = '▶ Play Again';");
  expect(resultFlow).toContain("playAd(game, onReplay)");
  expect(arcade).not.toContain('Plays Refill Tomorrow');
});

test('result screen shows level progress and a single-play rewarded replay', () => {
  const arcade = read('arcade.js');
  const games = read('games.html');
  const rewards = read('rewards.html');
  expect(arcade).toContain("levelProgress.className = 'result-level-progress'");
  expect(arcade).toContain("'📺 Watch Ad · Next run earns coins'");
  expect(arcade).toContain('const PLAY_AD_BONUS = 1;');
  expect(games).toContain("'Play ' + info.name");
  expect(games).not.toContain('+3 Plays');
  expect(rewards).toContain('voluntary +1 coin-run unlocks');
});


test('current release keeps unreleased rewards and account deletion clear', () => {
  const rewards = read('rewards.html');
  const home = read('index.html');
  const support = read('support.html');
  const privacy = read('privacy.html');
  const account = read('account.html');
  const cloud = read('cloud.js');

  // Do not market specific payout methods that the current App Store build
  // does not actually offer.
  expect(rewards).not.toMatch(/Bitcoin|Gift Cards|Redeem later|Coin-to-dollar|COMING SOON/i);
  expect(rewards).toContain('No cash-out, transfers, or withdrawals.');
  expect(rewards).toContain('Purchased coins are never redeemable for cash or cash equivalents.');
  expect(rewards).toContain('not cash, cryptocurrency, or stored value');
  expect(rewards).toContain('eligible in-game features such as Continue');
  expect(home).not.toContain('class="earn-coins-entry"');
  expect(rewards).toContain('id="earn-coins"');
  expect(rewards).toContain('verified daily Coin bonuses');
  expect(rewards).toContain('Live website reward ads are not available yet.');
  expect(support).toContain('not cash, cryptocurrency, or stored value');
  expect(support).toContain('Some game features can spend Coins');
  expect(privacy).toContain('cannot be redeemed, transferred, or withdrawn in this version');

  // Account creation must have an in-app deletion path.
  expect(account).toContain('id="cloudDeleteButton"');
  expect(account).toContain('Delete My Account');
  expect(account).toContain('EarnlyCloud.deleteAccount()');
  expect(cloud).toContain("functions.invoke('delete-account'");
  expect(cloud).toContain('body:{ confirm:true }');
  expect(cloud).toContain('Arcade.clearSyncEvents?.()');
  expect(cloud).toContain('deleteAccount,');
  expect(privacy).toContain('permanently delete their Earnly account');
});


for (const release of ['1-7', '1-8']) {
test(`iOS ${release} upload account checks pass against the packaged web assets`, () => {
  const workflow = read(`.github/workflows/ios-v${release}-testflight.yml`);
  const step = workflow.match(/      - name: Verify account deletion is packaged for review\n        run: \|\n((?:          .+\n)+)/);
  expect(step, 'The packaged account verification step must remain present').not.toBeNull();
  const commands = step[1].replace(/^          /gm, '');
  // Execute the actual upload checks in CI so copy changes cannot pass QA
  // and then fail only after an owner starts the Apple upload.
  require('child_process').execFileSync('bash', ['-e', '-c', commands], {
    cwd: ROOT,
    stdio: 'pipe'
  });
});

}

test('iOS release pipeline keeps AdMob mode explicit and SKAdNetwork coverage guarded', () => {
  const configure = read('scripts/configure-ios.mjs');
  const workflow = read('.github/workflows/ios-signed-build.yml');
  const arcadeVersionSource = read('arcade.js');

  expect(configure).toContain('cstr6suwn9.skadnetwork');
  expect(configure).toContain('4fzdc2evr5.skadnetwork');
  expect(configure).toContain('3qcr597p9d.skadnetwork');
  expect(configure).toContain('const skAdNetworkBlock');
  expect(configure).toContain('NSUserTrackingUsageDescription');

  expect(workflow).toContain("contains(github.event.head_commit.message, '[live]')");
  expect(workflow).toContain("inputs.admob_mode == 'live'");
  expect(workflow).toContain('Run release contract tests');
  expect(workflow).toContain('Verify native release mode');
  expect(workflow).toContain('earnly-arcade-ios-signed-${{ env.BUILD_ADMOB_MODE }}');
  expect(workflow).toContain('MARKETING_VERSION=1.0');
  expect(arcadeVersionSource).toContain("const APP_VERSION = '1.1.0';");
});


test('results use game-specific leaderboard gap copy without duplicate best text', () => {
  const arcade = read('arcade.js');
  const nativeArcade = read('www/arcade.js');

  for (const source of [arcade, nativeArcade]) {
    expect(source).toContain("Previous best beaten!");
    expect(source).toContain("function leaderboardUnitLabel(label, value)");
    expect(source).toContain("compactLeaderboardGap(localBest, thirdScore, data?.label)");
    expect(source).toContain("away from Top 3 · View leaderboard →");
    expect(source).not.toContain("Previous best beaten · New best:");
    expect(source).not.toContain("footer.textContent = '🔥 ' + (third - mine).toLocaleString() + ' from Top 3 · View leaderboard →';");
    expect(source).not.toContain("return '🔥 ' + (target - mine).toLocaleString() + ' points from Top 3';");
  }
});


test('Snake keeps most apples inside, occasionally uses the wall row, and draws the true playable boundary', () => {
  for (const source of [read('snake.html'), read('www/snake.html')]) {
    // Exercise the placement policy instead of pinning its old rejection-sampling syntax.
    const vm = require('node:vm');
    const context = {box:20,snake:[{x:200,y:200}],score:0,lastWallAppleScore:-5,Math:Object.create(Math)};
    context.Math.random = () => 0;
    vm.createContext(context);
    vm.runInContext(source.slice(source.indexOf('    function randomFood()'), source.indexOf('    function refreshRunFeedback()')), context);
    const cell = () => JSON.parse(JSON.stringify(context.randomFood()));
    expect(cell()).toEqual({x:20,y:20});
    context.score=3; expect(cell()).toEqual({x:0,y:0});
    context.score=4; expect(cell()).toEqual({x:20,y:20});
    context.score=8; expect(cell()).toEqual({x:0,y:0});
    context.snake=Array.from({length:400},(_,i)=>({x:(i%20)*20,y:Math.floor(i/20)*20}));
    expect(cell()).toBeNull();
    context.snake.pop(); expect(cell()).toEqual({x:380,y:380});
    expect(source).toContain('score - lastWallAppleScore >= 5');
    expect(source).toContain('Math.max(120, 180 - Math.floor(score / 3) * 6)');
    expect(source).toContain("ctx.strokeRect(1.5, 1.5, canvas.width - 3, canvas.height - 3)");
    expect(source).toContain('snakeX >= canvas.width');
    expect(source).toContain('snakeY >= canvas.height');
  }
});


test('Character Studio visual polish keeps mobile shop rails compact and purchase-safe', () => {
  const css = read('shopfront.css');
  const html = read('avatars.html');

  expect(html).toContain('shopfront.css?v=2');
  expect(css).toContain('Arcade Studio v2: de-box the page');
  expect(css).toContain('.coin-packs{display:flex;overflow-x:auto');
  expect(css).toContain('.shop-tabs{');
  expect(css).toContain('overflow-x:auto');
  expect(css).toContain('.showcase.panel{position:relative;border:0;background:transparent');
  expect(css).toContain('.shop.panel{border:0;background:transparent');
  expect(css).toContain('.leaderboard.panel{margin-top:34px;padding:26px 0 8px;border:0');
  expect(css).toContain('padding-bottom:calc(130px + env(safe-area-inset-bottom))');
  expect(css).not.toContain('position:fixed;bottom:0;left:0;right:0;z-index:9999');
});


test('root and native mirror share ordinary web assets', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  // The native purchase implementation and service worker are platform-specific.
  const nativeOnly = new Set(['native-purchases.js', 'service-worker.js']);
  for (const file of fs.readdirSync('www')) {
    if (nativeOnly.has(file) || !fs.existsSync(file) || !fs.statSync(file).isFile()) continue;
    expect(fs.readFileSync(path.join('www', file)).equals(fs.readFileSync(file)), file + ' differs from its root source').toBe(true);
  }
});
test('Home rotation includes the complete published catalog and preserves every destination', () => {
  const vm = require('node:vm');
  const {catalog} = require('../home-featured.js');
  const games = vm.runInNewContext('(' + read('games.html').match(/const gameInfo = (\[[\s\S]*?\n    \]);/)[1] + ')');
  expect(catalog.map(g => [g.key,g.name,g.href]).sort()).toEqual(Array.from(games, g => [g.key,g.name,g.href]).sort());
  expect(new Set(catalog.map(g => g.key)).size).toBe(catalog.length);
  for (const game of catalog) expect(fs.existsSync(path.join(ROOT,game.href.split('?')[0]))).toBe(true);
  expect(read('home-featured.js')).toBe(read('www/home-featured.js'));
});

test('Home shuffle queue covers all games before repeating across persisted visits', () => {
  const {catalog,nextPair} = require('../home-featured.js');
  for (const random of [()=>0,()=>0.999999,Math.random]) {
    let saved = null, previous = [];
    const seen = [];
    for (let visit = 0; visit < catalog.length * 20 / 2; visit++) {
      const {selected,state} = nextPair(catalog, saved, random);
      expect(selected).toHaveLength(2);
      expect(new Set(selected).size).toBe(2);
      expect(selected.some(id => previous.includes(id))).toBe(false);
      seen.push(...selected); previous = selected;
      saved = JSON.parse(JSON.stringify(state));
    }
    for(let offset=0;offset<seen.length;offset+=catalog.length)
      expect(new Set(seen.slice(offset,offset+catalog.length)).size).toBe(catalog.length);
    expect(saved.remaining).toEqual([]);
  }
});

test('Home shuffle repairs stale queues and handles catalog additions and odd counts', () => {
  const {catalog,nextPair} = require('../home-featured.js');
  for (const saved of [null,{},[],{remaining:['retired']},{signature:catalog.map(g=>g.key).sort().join('|'),remaining:['snake','snake']}]) {
    expect(new Set(nextPair(catalog,saved).selected).size).toBe(2);
  }
  const odd = catalog.slice(0,5); let saved = null; const seen=[];
  for(let i=0;i<3;i++){const result=nextPair(odd,saved,()=>0);expect(new Set(result.selected).size).toBe(2);seen.push(...result.selected);saved=result.state;}
  expect(new Set(seen.slice(0,5)).size).toBe(5);
  const result=nextPair(catalog,saved,()=>0);
  expect(new Set([...result.selected,...result.state.remaining]).size).toBe(catalog.length);
});


test('Games starter refresh cycles every published title before repeating', () => {
  const vm=require('node:vm');
  const {nextBatch}=require('../games-starter-rotation.js');
  const gameInfo=vm.runInNewContext('(' + read('games.html').match(/const gameInfo = (\[[\s\S]*?\n    \]);/)[1] + ')');
  expect(gameInfo).toHaveLength(42);
  expect(read('games-starter-rotation.js')).toBe(read('www/games-starter-rotation.js'));
  for(const random of [()=>0,()=>0.999999,Math.random]){
    let saved=null,previous=[];
    const seen=[];
    for(let visit=0;visit<gameInfo.length*12/4;visit++){
      const {selected,state}=nextBatch(gameInfo,saved,random);
      expect(selected).toHaveLength(4);
      expect(new Set(selected).size).toBe(4);
      expect(selected.some(id=>previous.includes(id))).toBe(false);
      seen.push(...selected);previous=selected;saved=JSON.parse(JSON.stringify(state));
    }
    for(let offset=0;offset<seen.length;offset+=gameInfo.length)
      expect(new Set(seen.slice(offset,offset+gameInfo.length)).size).toBe(gameInfo.length);
    expect(saved.remaining).toEqual([]);
  }
});

test('Games starter refresh validates corrupt or stale storage and odd catalogs',()=>{
  const {nextBatch}=require('../games-starter-rotation.js');
  const items=['neonSlice','snake','bubblePop','spuddyEvolution','bounceRun'];
  const signature=items.slice().sort().join('|');
  for(const saved of [null,{},[],{signature,remaining:['snake','snake']},
    {signature,remaining:['unknown']},{signature:'retired',remaining:['snake']}]){
    const result=nextBatch(items,saved,()=>0);
    expect(result.selected).toHaveLength(4);
    expect(new Set(result.selected).size).toBe(4);
    expect(result.selected.every(id=>items.includes(id))).toBe(true);
  }
  let saved=null; const seen=[];
  for(let i=0;i<2;i++){
    const result=nextBatch(items,saved,()=>0);
    seen.push(...result.selected);saved=result.state;
  }
  expect(new Set(seen.slice(0,5)).size).toBe(5);
  const updated=nextBatch([...items,'trafficEscape'],saved,()=>0);
  expect(updated.selected).toHaveLength(4);
  const next=nextBatch([...items,'trafficEscape'],updated.state,()=>0);
  expect([...new Set([...updated.selected,...next.selected])]).toContain('trafficEscape');
  expect(nextBatch([],null).selected).toEqual([]);
});

test('Tap Rush web and native page assets stay byte-for-byte synchronized', () => {
  for (const file of ['taprush.html', 'taprush-page.css', 'taprush-page.js', 'arcade.js', 'cloud.js']) {
    expect(read('www/' + file), file).toBe(read(file));
  }
});

test('Street Racing is one self-contained page with a way out of every screen', () => {
  const game = read('street-racing.html');
  expect(read('www/street-racing.html')).toBe(game);
  expect(game.match(/<a class="exit" href="games.html">Exit to games<\/a>/g)).toHaveLength(3);
  expect(game).toContain("mark('earnlyStreetRacing')");
  // The link preview tags name the public site. Nothing the game loads may come from elsewhere.
  expect(game.replace(/<meta property="og:[^>]*>/g, '')).not.toMatch(/https?:\/\//);
  // The first version's files are gone, so nothing may still ask for them.
  for (const file of ['service-worker.js', 'www/service-worker.js']) expect(read(file)).not.toMatch(/street-racing(-[a-z-]+\.js|\.css)/);
  expect(read('harbor-getaway.html')).toContain('url=street-racing.html');
});

test('Spuddy Defense and Spud’s Kitchen ship every file in both packages', () => {
  const files = {'spuddy-defense':['.html', '.css', '-main.js', '-rules.js', '-field.js', '-models.js', '-icons.webp', '-map-meadow.webp', '-map-frost.webp', '-map-moon.webp'],
    'spuds-kitchen':['.html', '.css', '.js', '-engine.js', '-town.js', '-store.js', '-dishes.webp', '-people.webp', '-things.webp', '-tray.webp', '-door3.webp', '-door4.webp', '-board.webp', '-room.webp']};
  for (const [name, list] of Object.entries(files)) for (const end of list) expect(fs.readFileSync(path.join(ROOT, 'www', name + end)).equals(fs.readFileSync(path.join(ROOT, name + end))), name + end).toBe(true);
  // Prices and balances live in the database. The page may ask, but never set them.
  expect(read('spuds-kitchen-store.js')).toContain("rpc('spend_kitchen_energy'"); expect(read('spuds-kitchen-store.js')).not.toMatch(/\.(insert|update|upsert)\(/);
  expect(read('supabase/migrations/20261231034000_kitchen_energy.sql')).toContain('revoke all on function public.spend_kitchen_energy(text, text) from public, anon;');
});

test('every Games preview picture exists in both packages', () => {
  const images = [...read('games.html').matchAll(/\{\s*src:'([^']+)'/g)].map(match => match[1]);
  expect(images.length).toBeGreaterThan(0);
  for (const image of images) for (const prefix of ['', 'www/'])
    expect(fs.existsSync(path.join(ROOT, prefix, 'game-preview-' + image)), prefix + image).toBe(true);
});

test('Spud Slopes gear matches its shop items, artwork and shop categories', () => {
  const sql = read('supabase/migrations/20261227170000_spud_slopes_gear.sql');
  const items = [...sql.matchAll(/\('([a-z-]+)','[^']+','(snow\w+)',(\d+),'\w+','(cosmetic-[a-z-]+\.svg)'/g)];
  expect(items).toHaveLength(12);
  const game = read('spud-slopes.html');
  for (const [, id, slot, , asset] of items) {
    expect(game).toContain("'" + id + "'");
    expect(read('avatar-studio.js')).toContain('"' + slot + '"');
    expect(read('avatars.html')).toContain('data-slot="' + slot + '"');
    for (const prefix of ['', 'www/']) expect(fs.existsSync(path.join(ROOT, prefix, asset)), prefix + asset).toBe(true);
  }
});

test('Spud Slopes keeps its boards, missions, camera privacy and app copy connected', () => {
  const page = read('spud-slopes.html');
  const service = read('supabase/functions/leaderboard/index.ts');
  for (const key of ['spudSlopesDaily', 'spudSlopes']) {
    expect(page).toContain('data-tab="' + key + '"');
    expect(service).toContain('  ' + key + ':{label:"points",max:1000000}');
  }
  expect(page).toContain('Math.min(TOP,full)');
  for (const id of ['go', 'camGo', 'boardBtn', 'gearBtn', 'how', 'missions', 'streak', 'recal', 'restart', 'quit', 'share', 'spot', 'calGo', 'calX']) expect(page).toContain('id="' + id + '"');
  expect(page).not.toContain('fonts.googleapis.com');
  // body control never records or uploads the camera picture
  for (const file of ['spud-slopes-game.js', 'spud-slopes-track.js', 'spud-slopes-body.js', 'spud-slopes-face.js']) expect(read(file)).not.toMatch(/MediaRecorder|toBlob|toDataURL|fetch\(|XMLHttpRequest|WebSocket|sendBeacon/);
  expect(read('privacy.html')).toContain('id="spud-slopes-camera"');
  for (const file of ['spud-slopes.html', 'spud-slopes-game.js', 'spud-slopes-sound.js', 'spud-slopes-track.js', 'spud-slopes-body.js', 'spud-slopes-face.js', 'privacy.html']) expect(read('www/' + file), file).toBe(read(file));
});

for (const file of ['spud-slopes.html', 'spud-launch.html']) test(file + ' always offers a clear way out when paused or after a run', () => {
  const game = read(file);
  for (const id of ['menuPanel', 'over']) {
    const panel = game.match(new RegExp('<div id="' + id + '"[^\\n]*'))[0];
    expect(panel).toContain('<a class="exit" href="games.html">Exit to games</a>');
  }
});

test('Spud Launch boards are accepted by the leaderboard service, database and rankings page', () => {
  const service = read('supabase/functions/leaderboard/index.ts');
  const migration = read('supabase/migrations/20261228140000_spud_launch_leaderboard.sql');
  const game = read('spud-launch.html');
  for (const key of ['spudLaunch', 'spudLaunchDaily']) {
    expect(service).toContain('  ' + key + ':{label:"points"');
    expect(migration).toContain("'" + key + "'");
    expect(game).toContain('data-tab="' + key + '"');
    for (const prefix of ['', 'www/']) expect(read(prefix + 'leaderboards.html')).toContain("['" + key + "'");
  }
  expect(service).toMatch(/DAILY_GAMES = new Set\(\[[^\]]*"spudLaunchDaily"/);
});

test('Rainline boards rank fastest times and are accepted by every leaderboard layer', () => {
  const service = read('supabase/functions/leaderboard/index.ts');
  const migration = read('supabase/migrations/20261228200000_rainline_leaderboard.sql');
  const game = read('rainline.html');
  const roads = ['rainlineHeron', 'rainlineKumo', 'rainlineLantern', 'rainlineFrostbite', 'rainlineCanyon', 'rainlineVolcano'];
  for (const key of [...roads, 'rainlineFree']) {
    expect(migration).toContain("'" + key + "'");
    expect(game).toContain("'" + key + "'");
    for (const prefix of ['', 'www/']) expect(read(prefix + 'leaderboards.html')).toContain("['" + key + "'");
  }
  for (const key of roads) expect(service).toContain('  ' + key + ':{label:"time",lower:true,min:5000,');
  expect(service).toContain('  rainlineFree:{label:"meters"');
  expect(service).toContain('score < (rule.min || 1)');
});

test('Rainline offers a way out from the menu, pause and results', () => {
  const game = read('rainline.html');
  expect(game.match(/<a class="exit" href="games.html">Exit to games<\/a>/g)).toHaveLength(3);
  expect(game).not.toContain('fonts.googleapis.com');
});

test('Neon Getaway score board is accepted by every leaderboard layer', () => {
  expect(read('supabase/functions/leaderboard/index.ts')).toContain('  neonGetaway:{label:"points",');
  expect(read('supabase/migrations/20261229020000_neon_getaway_leaderboard.sql')).toContain("'neonGetaway'");
  expect(read('neon-getaway.html')).toContain("KEY='neonGetaway'");
  for (const prefix of ['', 'www/']) expect(read(prefix + 'leaderboards.html')).toContain("['neonGetaway'");
});

test('Neon Getaway offers a way out from the menu, pause and results', () => {
  const game = read('neon-getaway.html');
  expect(game.match(/<a class="exit" href="games.html">Exit to games<\/a>/g)).toHaveLength(3);
  expect(game).not.toContain('fonts.googleapis.com');
});

test('every website game is complete enough to ship in the iPhone app', async () => {
  const {checkAppGames} = await import('../scripts/app-games.mjs');
  // These three are created by the app build itself.
  const {games, problems} = checkAppGames(ROOT, ['native-ads.js', 'native-purchases.js', 'native-share.js']);
  expect(problems).toEqual([]);
  expect(games.length).toBeGreaterThanOrEqual(42);
  expect(games.map(game => game.key)).toEqual(expect.arrayContaining(['spudLaunch', 'spudSlopes', 'neonGetaway', 'rainline', 'taterTide', 'boltBrawl', 'goldenAcres', 'kaijolotl']));
  expect(JSON.parse(read('package.json')).scripts['native:web']).toBe('node scripts/build-native-web.mjs && node scripts/app-games.mjs www');
});

test('the app check notices a missing page, a missing file, downloaded code and a missing cover', async () => {
  const {checkAppGames} = await import('../scripts/app-games.mjs');
  const folder = fs.mkdtempSync(path.join(require('os').tmpdir(), 'app-games-'));
  const list = keys => `const gameInfo = [\n${keys.map(key => `      { key:'${key}', name:'${key}', href:'${key}.html?v=1' }`).join(',\n')}\n    ];`;
  fs.writeFileSync(path.join(folder, 'games.html'), list(['good', 'gone', 'file', 'remote', 'hidden', 'cover']) + "good: {src:'good.webp'}, file: {src:'good.webp'}, remote: {src:'good.webp'}, hidden: {src:'good.webp'}");
  fs.writeFileSync(path.join(folder, 'realms-engine.js'), '');
  fs.writeFileSync(path.join(folder, 'game-preview-good.webp'), '');
  fs.writeFileSync(path.join(folder, 'game.js'), "import './none.js'");
  for (const [name, body] of Object.entries({good:'<script src="game.js?v=2"></script>', file:'<script src="lost.js"></script>', remote:"<script type=\"module\">await import('https://cdn.example.com/engine.js')</script>", hidden:'<script src="realms-engine.js"></script>', cover:''})) fs.writeFileSync(path.join(folder, name + '.html'), body);
  const {problems} = checkAppGames(folder);
  fs.rmSync(folder, {recursive:true});
  expect(problems).toHaveLength(5);
  expect(problems.join('\n')).toMatch(/gone: gone\.html is missing[\s\S]*file: lost\.js is missing[\s\S]*remote: downloads code from https:\/\/cdn\.example\.com[\s\S]*hidden: realms-engine\.js is missing[\s\S]*cover: no cover picture/);
});

test('Tater Tide race times are accepted and ranked fastest first by every leaderboard layer', () => {
  expect(read('supabase/functions/leaderboard/index.ts')).toContain('  taterTide:{label:"time",lower:true,min:11000,');
  expect(read('supabase/migrations/20261229150000_tater_tide_leaderboard.sql')).toContain("'taterTide'");
  expect(read('tater-tide.html')).toContain("KEY='taterTide'");
  for (const prefix of ['', 'www/']) {
    expect(read(prefix + 'leaderboards.html')).toContain("['taterTide'");
    expect(read(prefix + 'leaderboards.html')).toMatch(/raceTimes = new Set\(\[[^\]]*'taterTide'/);
  }
});

test('Tater Tide offers a way out from the menu, pause and results', () => {
  const game = read('tater-tide.html');
  expect(game.match(/<a class="exit" href="games.html">Exit to games<\/a>/g)).toHaveLength(3);
  expect(game).not.toContain('fonts.googleapis.com');
});

test('Bolt Brawl scores are accepted and ranked highest first by every leaderboard layer', () => {
  expect(read('supabase/functions/leaderboard/index.ts')).toContain('  boltBrawl:{label:"points",max:');
  expect(read('supabase/migrations/20261229180000_bolt_brawl_leaderboard.sql')).toContain("'boltBrawl'");
  expect(read('bolt-brawl.html')).toContain("KEY='boltBrawl'");
  for (const prefix of ['', 'www/']) {
    expect(read(prefix + 'leaderboards.html')).toContain("['boltBrawl'");
    expect(read(prefix + 'leaderboards.html')).not.toMatch(/raceTimes = new Set\(\[[^\]]*'boltBrawl'/);
  }
});

test('Bolt Brawl offers a way out from the menu and the fight card, and keeps its files local', () => {
  const game = read('bolt-brawl.html');
  // Pause, round breaks and results share one card, so two links cover every screen.
  expect(game.match(/<a class="exit" href="games.html">Exit to games<\/a>/g)).toHaveLength(2);
  expect(game).toContain('src="bolt-brawl-voices.js"');
  expect(game).not.toContain('fonts.googleapis.com');
});

test('Bolt Brawl body control is optional, private and shipped in both packages', () => {
  const page = read('bolt-brawl.html');
  expect(page).toContain('id="bodyGo"');
  expect(page).toContain('Capacitor?.isNativePlatform?.()');
  for (const file of ['bolt-brawl-body.js', 'bolt-brawl-hands.js', 'bolt-brawl-worker.js', 'lean-control.js', 'body-camera.js', 'spud-slopes-game.js']) {
    expect(read(file), file).not.toMatch(/MediaRecorder|toBlob|toDataURL|fetch\(|XMLHttpRequest|WebSocket|sendBeacon|localStorage/);
    expect(read('www/' + file), file).toBe(read(file));
  }
  expect(read('www/bolt-brawl.html')).toBe(page);
  expect(read('privacy.html')).toContain('Spud Slopes, Bolt Brawl, Rainline Downhill and Tater Tide can be played with your body');
});

test('Home and Games share one complete, honest list of games', () => {
  const vm = require('node:vm');
  const hub = require('../game-hub.js');
  const {catalog} = require('../home-featured.js');
  const keys = catalog.map(game => game.key).sort();
  const games = read('games.html');
  const tags = vm.runInNewContext('(' + games.match(/const gameTags = (\{[\s\S]*?\n    \});/)[1] + ')');
  expect(Object.keys(hub.types).sort()).toEqual(keys);
  expect(Object.keys(hub.lines).sort()).toEqual(keys);
  expect(Object.keys(tags).sort()).toEqual(keys);
  for (const key of keys) {
    expect(tags[key][0], key).toBe(hub.types[key]);
    expect(hub.typeNames[hub.types[key]], key).toBeTruthy();
  }
  for (const key of hub.paysCoins) expect(keys, key).toContain(key);
  // The coin badge never lands on a game that says it pays none.
  const list = vm.runInNewContext('(' + games.match(/const gameInfo = (\[[\s\S]*?\n    \]);/)[1] + ')');
  for (const {key, note} of list) if (/no (arcade )?coin/i.test(note)) expect(hub.paysCoins.has(key), key).toBe(false);
});

test('gameplay clips ship on the website and in the app', () => {
  const fs = require('node:fs');
  const hub = require('../game-hub.js');
  const names = [...Object.values(hub.clips), ...hub.heroes.map(key => 'hero-' + hub.clips[key])];
  for (const name of names) expect(fs.existsSync('clip-' + name + '.mp4'), name).toBe(true);
  const clips = fs.readdirSync('.').filter(file => /^clip-.*\.(mp4|webp)$/.test(file));
  expect(clips.length).toBeGreaterThanOrEqual(24);
  for (const file of clips) {
    expect(file).toMatch(/^clip-[a-z-]+\.(mp4|webp)$/);
    expect(fs.readFileSync(file).equals(fs.readFileSync('www/' + file)), file).toBe(true);
  }
  expect(read('.github/workflows/pages-after-qa.yml')).toContain('clip-*.mp4');
});

test('Rewards counts the same coin games as the Games page', () => {
  const {paysCoins} = require('../game-hub.js');
  expect(read('rewards.html')).toContain(paysCoins.size + ' games pay coins');
});

test('every listed game can be shared and shows its name and cover in a text message', () => {
  const pages = new Set([...read('games.html').matchAll(/key:'\w+'[^\n]*?href:'([\w-]+\.html)/g)].map(match => match[1]));
  expect(pages.size).toBeGreaterThan(30);
  for (const file of pages) {
    const page = read(file);
    expect(page, file).toContain('<script src="game-share.js" defer></script>');
    expect(page, file).toMatch(/<meta property="og:title" content="[^"]+">/);
    const cover = page.match(/<meta property="og:image" content="https:\/\/earnlyarcade\.com\/([\w-]+\.webp)">/)?.[1];
    expect(cover && fs.existsSync(path.join(ROOT, cover)), file + ' cover').toBe(true);
    expect(read('www/' + file), file).toBe(page);
  }
  expect(read('www/game-share.js')).toBe(read('game-share.js'));
});

test('Golden Acres keeps its way out, its saved farms and its app copy', () => {
  const page = read('golden-acres.html');
  expect(page.match(/href="games\.html"/g).length).toBeGreaterThanOrEqual(2);
  expect(read('back-forty-game.js')).toContain('backFortySave');
  expect(page).toContain('<script src="home-play-history.js"></script>');
  expect(page).toContain("mark('goldenAcres')");
  const files = fs.readdirSync(ROOT).filter(file => /^back-forty-[a-z]+\.js$/.test(file));
  expect(files.length).toBeGreaterThanOrEqual(13);
  for (const file of ['golden-acres.html', ...files]) expect(read('www/' + file), file).toBe(read(file));
});

test('Kaijolotl ships without test shortcuts, loads nothing from outside and has a way out', () => {
  const page = read('kaijolotl.html');
  expect(page.match(/href="games\.html"/g).length).toBeGreaterThanOrEqual(3);
  expect(page).not.toMatch(/Testing:|fonts\.googleapis|save\.all/);
  expect(page).not.toMatch(/(?:src|href)="https?:/);
  expect(page).toContain('if(navigator.webdriver)window.__k=');
  expect(page).toContain("mark('kaijolotl')");
  expect(read('www/kaijolotl.html')).toBe(page);
});

test('every share picture named on a page exists and gets published', () => {
  const fs = require('node:fs'), publish = fs.readFileSync('.github/workflows/pages-after-qa.yml', 'utf8');
  for (const page of fs.readdirSync('.').filter(name => name.endsWith('.html'))) {
    for (const [, file] of fs.readFileSync(page, 'utf8').matchAll(/(?:og|twitter):image" content="https:\/\/earnlyarcade\.com\/([^"?]+)"/g)) {
      expect(fs.existsSync(file), page + ' shares ' + file).toBe(true);
      expect(publish.includes(file) || /^[^/]+\.webp$/.test(file), file + ' is published').toBe(true);
    }
  }
});

test('Big Fish Energy rankings exist in every leaderboard layer and only the server can write them', () => {
  const fn = read('supabase/functions/leaderboard/index.ts');
  const sql = read('supabase/migrations/20270102000000_big_fish_3d_runs.sql');
  for (const board of ['bigFishDaily', 'bigFishEndless']) {
    expect(fn).toContain('  ' + board + ':{');
    expect(fn).toContain('game === "' + board + '"');
    expect(sql).toContain("'" + board + "'");
    for (const prefix of ['', 'www/']) expect(read(prefix + 'leaderboards.html')).toContain("['" + board + "'");
  }
  expect(read('big-fish-energy-levels.js')).toBe(read('supabase/functions/big-fish-energy/levels.js'));
});

test('a package.json version bump on main starts every check the Studio release gate needs', () => {
  const fs = require('node:fs'), gate = fs.readFileSync('scripts/studio-ios-archive-gate.mjs', 'utf8');
  const needed = [...gate.match(/qaNames = \[([^\]]+)\]/)[1].matchAll(/'([^']+)'/g)].map(match => match[1]);
  expect(needed.length).toBe(8);
  const workflows = fs.readdirSync('.github/workflows').map(name => fs.readFileSync('.github/workflows/' + name, 'utf8'));
  for (const name of needed) {
    const source = workflows.find(text => text.startsWith('name: ' + name + '\n'));
    expect(source, name).toBeTruthy();
    const push = source.split(/^  push:\n/m)[1].split(/^(?:  )?\w[\w-]*:/m)[0];
    expect(!push.includes('paths:') || push.includes("'package.json'"), name).toBe(true);
  }
});

test('every browser test group runs in full and counts towards the checks main requires', () => {
  const fs = require('node:fs'), flow = fs.readFileSync('.github/workflows/playwright.yml', 'utf8');
  const jobs = Object.fromEntries(flow.split(/^jobs:\n/m)[1].split(/^(?=  [\w-]+:\n)/m).filter(text => /^  [\w-]+:\n/.test(text)).map(text => [text.match(/^  ([\w-]+):/)[1], text]));
  expect(Object.keys(jobs)).toEqual(['simulation-and-contracts', 'smoke', 'phones-3d', 'results']);
  // all parts of each split are there
  for (const project of ['desktop-chromium', 'mobile-webkit']) {
    const parts = [...jobs.smoke.matchAll(new RegExp(`project: ${project}\\n(?:            .*\\n)*?            shard: (\\d+)/(\\d+)`, 'g'))].map(match => [Number(match[1]), Number(match[2])]);
    expect(parts.length).toBeGreaterThan(1);
    expect(parts).toEqual(parts.map((_, index) => [index + 1, parts.length]));
  }
  // a step is either split between the parts or tied to one part that exists
  for (const step of jobs.smoke.split(/^      - /m).filter(text => text.includes('npx playwright test'))) {
    if (step.includes('--shard=${{ matrix.shard }}')) { expect(step).not.toMatch(/^        if:/m); continue; }
    const [, project, shard] = step.match(/if: matrix\.project == '([\w-]+)' && matrix\.shard == '([\d/]+)'/) || [];
    expect(jobs.smoke, step.slice(0, 80)).toMatch(new RegExp(`project: ${project}\\n(?:            .*\\n)*?            shard: ${shard}\\n`));
  }
  expect(jobs['phones-3d']).toContain("REQUIRE_3D: '1'");
  // the required names wait for everything and still report when something failed
  expect(jobs.results).toContain('needs: [smoke, phones-3d]'); expect(jobs.results).toContain('if: always()');
  for (const name of ['desktop-chromium, shard 1/1', 'mobile-webkit, shard 1/3', 'mobile-webkit, shard 2/3', 'mobile-webkit, shard 3/3']) expect(jobs.results).toContain(`'${name}'`);
});

test('tests are started again only when GitHub had no Mac, never after a real failure', () => {
  const {shouldRerun} = require('../scripts/rerun-missing-macs.cjs');
  const job = (id, name, conclusion) => ({id, name, conclusion}), none = ['The job was not acquired by Runner of type hosted even after multiple attempts'];
  const ok = job(1, 'phones (part 1 of 4)', 'success'), gone = job(2, 'phones (3D)', 'cancelled'), bad = job(3, 'desktop (part 1 of 3)', 'failure'), result = job(4, 'smoke (mobile-webkit, shard 1/3)', 'failure');
  expect(shouldRerun([ok, gone, result], {2: none}, 1)).toBe(true);
  expect(shouldRerun([ok, gone, bad, result], {2: none, 3: ['Process completed with exit code 1.']}, 1)).toBe(false);
  expect(shouldRerun([ok, gone], {2: ['The operation was canceled.']}, 1)).toBe(false);
  expect(shouldRerun([ok, gone, result], {2: none}, 4)).toBe(false);
  expect(shouldRerun([ok], {}, 1)).toBe(false);
});
