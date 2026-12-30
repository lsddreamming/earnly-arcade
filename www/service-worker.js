const CACHE_NAME = 'earnly-street-racing-beta-20261220-r2-apps-sleep';const CORE_ASSETS = [
 './street-racing.html','./street-racing-fallback.js','./harbor-getaway.html','./street-racing.css','./game-preview-street-racing.webp','./street-racing-career-save.js','./street-racing-career-wallet.js','./street-racing-career.js','./street-racing-chase.js','./street-racing-cinematic.js','./street-racing-driftfx.js','./street-racing-drive-audio.js','./street-racing-frame-profile.js','./street-racing-gameplay.js','./street-racing-lighting.js','./street-racing-livery.js','./street-racing-local-career-storage.js','./street-racing-main.js','./street-racing-meridian.js','./street-racing-navigation.js','./street-racing-practice-ledger.js','./street-racing-race.js','./street-racing-renderer.js','./street-racing-sculpt.js','./street-racing-streetfx.js','./street-racing-visibility.js','./street-racing-workshop.js','./street-racing-world.js',
 './star-defender.css?v=3','./star-defender-scene.js?v=1','./star-defender-flight.js?v=1',
 './lane-runner.css?v=1','./shape-fit.css?v=1','./shape-fit-rules.js?v=1','./mini-games.js?v=depth-polish-1',
 './spuddy-turf.html','./spuddy-turf.css?v=4','./spuddy-turf-engine.js?v=2','./spuddy-turf-renderer.js?v=3','./spuddy-turf.js?v=3',
 './paddle-rally.css?v=2','./paddle-rally-engine.js?v=3',
 './crystal-command-rewards.js','./turbo-kart-driver.js','./turbo-kart.html','./turbo-kart.css','./turbo-kart.js','./turbo-kart-engine.js','./turbo-kart-renderer.js',
 './world.html','./world.css','./world.js','./world-config.js','./world-renderer.js','./world-room-layouts.js','./world-placement.js',
 './shop-polish.css',
 './coin-pack-starter.svg','./coin-pack-plus.svg','./coin-pack-vault.svg',
 './shop-two.css','./shop-bundles.js','./shop-two.js','./shop-presence.js','./battle-style.js',
 './rank-discovery.css', './home-daily-gift.css?v=1', './home-daily-gift.js?v=2',
 './home-phase-6.css?v=1', './home-phase-6.js?v=1', './home-shop-icon.svg', './home-ranks-icon.svg', './home-chat-icon.svg',
 './arcade-chat.js','./arcade-chat.css','./potato-rig.js',
  './app-surfaces.css',
  './coin-shop.js','./native-purchases.js','./paid-plays.js','./cosmetic-adventure-pack.svg','./cosmetic-amber-goggles.svg','./cosmetic-arcade-cap.svg','./cosmetic-aurora-armor.svg','./cosmetic-aurora-pack.svg','./cosmetic-braided-beard.svg','./cosmetic-comet-sneakers.svg','./cosmetic-comms-headset.svg','./cosmetic-high-tops.svg','./cosmetic-no-headwear.svg','./cosmetic-orb-scepter.svg','./cosmetic-radiant-boots.svg','./cosmetic-ribbed-beanie.svg','./cosmetic-solar-jacket.svg','./cosmetic-storm-coat.svg','./cosmetic-sun-crown.svg',
  './cosmetic-canvas-pack.svg','./cosmetic-no-backpack.svg','./cosmetic-frost-beard.svg','./cosmetic-no-facewear.svg','./cosmetic-reactor-pack.svg','./cosmetic-neon-kicks.svg','./cosmetic-trail-boots.svg','./cosmetic-cozy-hoodie.svg','./cosmetic-round-glasses.svg','./cosmetic-canvas-shoes.svg','./cosmetic-no-beard.svg','./cosmetic-star-goggles.svg','./cosmetic-explorer-beard.svg','./cosmetic-sport-shades.svg','./cosmetic-short-beard.svg',
  './crystal-command.html', './crystal-command.css', './crystal-command.js', './crystal-command-engine.js', './crystal-command-renderer.js', './crystal-command-art.js', './crystal-command-network.js', './crystal-command-vendor.js',
  './compact-game-entry.css', './snake-ui.css',
  './',
  './index.html', './home-featured.js', './home-featured.js?v=4', './home-compact.css', './home-compact.css?v=6', './home-compact.css?v=7', './home-header.js?v=1', './home-featured.js?v=6', './home-compact.css?v=9', './home-compact.css?v=10', './home-continue.js?v=1', './home-play-history.js', './cosmetic-cream-potato.svg',
  './premium.css?v=35', './app-surfaces.css?v=1', './arcade-chat.css?v=1', './nav-icons.svg',
  './progress-hub.css?v=1', './earn-coins.css?v=2', './profile-showcase.css',
  './daily-arcade.js', './daily-arcade.css', './arcade-weekly-cup.svg',
  './about.html',
  './game-guides.html',
  './public-info.css',
  './games.html', './games-catalog-refresh.css?v=2',
  './rewards.html', './apps.html', './apps-hub.css', './app-icon-poop-clock.webp',
  './profile.html', './coin-discovery.css', './avatars.html', './avatar-studio.css', './avatar-studio.js', './avatar-config.js', './cosmetic-ui.css', './cosmetic-ui.js',
'./cosmetic-cyber-starter.svg','./cosmetic-astral-armor.svg','./cosmetic-starter-suit.svg','./cosmetic-neon-jacket.svg','./cosmetic-solar-cannon.svg','./cosmetic-vortex-mech.svg','./cosmetic-astra-prime.svg','./cosmetic-starter-blaster.svg','./cosmetic-neon-phantom.svg','./cosmetic-pulse-blade.svg',
  './leaderboards.html',
  './account.html',
  './settings.html',
  './stats.html',
  './support.html',
  './privacy.html',
  './terms.html',
  './snake.html',
  './blockdrop.html',
  './taprush.html', './taprush-page.css?v=1', './taprush-page.js?v=1',
  './memory.html',
  './dodger.html', './dodger-progression.js', './dodger-audio.js',
  './brickbreaker.html',
  './junglehopper.html',
  './towerstack.html',
  './coincatch.html',
  './colormatch.html',
  './paddlerally.html',
  './lanerunner.html',
  './safecracker.html',
  './mini.html',
  './stardefender.html',
  './neonmaze.html',
  './neondrift.html', './neondrift.css?v=4', './neondrift.js?v=5', './neondrift-engine.js?v=2', './neondrift-renderer.js?v=4', './neondrift-audio.js',
  './neonbreach-audio.js?v=sector3', './neonbreach-sector.js?v=sector3', './neonbreach-engine.js?v=sector3', './neonbreach-renderer.js?v=sector3',
  './neonbreach.js?v=sector3', './neonbreach.css?v=sector3',
  './neonbreach-engine.js?v=key-bay2', './neonbreach-sector.js?v=key-bay2', './neonbreach-renderer.js?v=key-bay2', './neonbreach.js?v=key-bay2',
  './neonbreach.html', './neonbreach.css', './neonbreach.js', './neonbreach-engine.js', './neonbreach-art.js', './neonbreach-renderer.js', './neonbreach-audio.js', './neonbreach-voices.js',
  './mini-games.js', './mergerush-rules.js',
  './arcade.css',
  './premium.css',
  './arcade.js',
  './cloud.js', './arcade.js?v=tap-rush-1', './cloud.js?v=tap-rush-1',
  './manifest.webmanifest',
  './earnly-icon.svg'
];

const PUBLIC_CACHE_NAME = CACHE_NAME + '-studio-off';

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(PUBLIC_CACHE_NAME).then(cache =>
      Promise.allSettled(CORE_ASSETS.map(async asset => {
        const url = new URL(asset, self.registration.scope).href;
        const response = await fetch(url, { cache:'reload' });
        if (response && response.ok) await cache.put(asset, response.clone());
      }))
    ).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== PUBLIC_CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Video players ask for byte ranges, which this cache cannot answer. The browser caches clips itself.
  if (url.pathname.endsWith('.mp4')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request, { cache:'no-store' })
        .then(response => {
          const copy = response.clone();
          caches.open(PUBLIC_CACHE_NAME).then(cache => cache.put(request, copy));
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          return cached || caches.match('./index.html');
        })
    );
    return;
  }

  event.respondWith(
    fetch(request, { cache:'no-store' })
      .then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(PUBLIC_CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request))
  );
});