/* Home discovery covers the published Games catalog. Contract tests enforce parity. */
(() => {
  const catalog = [
  {
    "key": "neonSlice",
    "name": "Neon Slice",
    "href": "neon-slice.html",
    "icon": "🍔",
    "description": "Slice a cookout combo"
  },
  {
    "key": "bubblePop",
    "name": "Bubble Pop",
    "href": "bubble-pop.html",
    "icon": "🫧",
    "description": "Match bubbles. Clear a level."
  },
  {
    "key": "crystalCommand",
    "name": "Crystal Command",
    "href": "crystal-command.html",
    "icon": "◈",
    "description": "Build a base. Lead your army."
  },
  {
    "key": "neonBreach",
    "name": "Neon Breach",
    "href": "neonbreach.html",
    "icon": "🤖",
    "description": "Blast through robot waves"
  },
  {
    "key": "snake",
    "name": "Snake",
    "href": "snake.html",
    "icon": "🐍",
    "description": "Grow longer. Beat your best."
  },
  {
    "key": "blockDrop",
    "name": "Block Drop",
    "href": "blockdrop.html",
    "icon": "🧱",
    "description": "Stack blocks and clear lines"
  },
  {
    "key": "tapRush",
    "name": "Tap Rush",
    "href": "taprush.html",
    "icon": "🎯",
    "description": "Tap green before time runs out"
  },
  {
    "key": "memory",
    "name": "Memory Match",
    "href": "memory.html",
    "icon": "🧠",
    "description": "Find every matching pair"
  },
  {
    "key": "brickBreaker",
    "name": "Brick Breaker",
    "href": "brickbreaker.html",
    "icon": "💥",
    "description": "Break bricks. Keep the ball alive."
  },
  {
    "key": "jungleHopper",
    "name": "Jungle Hopper",
    "href": "junglehopper.html",
    "icon": "🐸",
    "description": "Hop through the jungle vines"
  },
  {
    "key": "towerStack",
    "name": "Tower Stack",
    "href": "towerstack.html",
    "icon": "🏗️",
    "description": "Time your taps. Build higher."
  },
  {
    "key": "coinCatch",
    "name": "Coin Catch",
    "href": "coincatch.html",
    "icon": "💰",
    "description": "Catch coins and build a combo"
  },
  {
    "key": "colorMatch",
    "name": "Color Match",
    "href": "colormatch.html",
    "icon": "🎨",
    "description": "Match the ink, not the word"
  },
  {
    "key": "paddleRally",
    "name": "Paddle Rally",
    "href": "paddlerally.html",
    "icon": "🏓",
    "description": "Keep your paddle rally going"
  },
  {
    "key": "laneRunner",
    "name": "Lane Runner",
    "href": "lanerunner.html",
    "icon": "🏎️",
    "description": "Switch lanes. Dodge traffic."
  },
  {
    "key": "safeCracker",
    "name": "Safe Cracker",
    "href": "safecracker.html",
    "icon": "🔐",
    "description": "Stop the marker in the safe zone"
  },
  {
    "key": "neonDrift",
    "name": "Neon Drift",
    "href": "neondrift.html",
    "icon": "🏁",
    "description": "Dodge traffic and chase Overdrive"
  },
  {
    "key": "mergeRush",
    "name": "Merge Rush",
    "href": "mini.html?game=mergeRush",
    "icon": "🔢",
    "description": "Swipe and merge bigger numbers"
  },
  {
    "key": "perfectDrop",
    "name": "Perfect Drop",
    "href": "mini.html?game=perfectDrop",
    "icon": "🎯",
    "description": "Time the perfect landing"
  },
  {
    "key": "spiralDrop",
    "name": "Spiral Drop",
    "href": "mini.html?game=spiralDrop",
    "icon": "🌀",
    "description": "Guide your ball through the gaps"
  },
  {
    "key": "shapeFit",
    "name": "Shape Fit 3D",
    "href": "mini.html?game=shapeFit",
    "icon": "💠",
    "description": "Rotate and fit through 3D gates"
  },
  {
    "key": "bounceRun",
    "name": "Bounce Run",
    "href": "mini.html?game=bounceRun",
    "icon": "⚪",
    "description": "Jump obstacles. Keep bouncing."
  },
  {
    "key": "trafficEscape",
    "name": "Traffic Escape",
    "href": "mini.html?game=trafficEscape",
    "icon": "🚦",
    "description": "Untangle the traffic jam"
  },
  {
    "key": "starDefender",
    "name": "Star Defender",
    "href": "stardefender.html?sd=20260925d",
    "icon": "👾",
    "description": "Defend against alien waves"
  },
  {
    "key": "neonMaze",
    "name": "Neon Maze",
    "href": "neonmaze.html",
    "icon": "⚡",
    "description": "Grab energy. Evade the drones."
  },
  {
    "key": "spuddyTurf",
    "name": "Spuddy Turf",
    "href": "spuddy-turf.html",
    "icon": "🗺️",
    "description": "Claim land and cut rival trails"
  },
  {"key":"kaijolotl","name":"Kaijolotl","href":"kaijolotl.html","icon":"🦖","description":"Be a giant monster, flatten whole cities and fight huge robots."},
  {"key":"goldenAcres","name":"Golden Acres","href":"golden-acres.html","icon":"🚜","description":"Cut grass for cash, care for your animals and fix up an old farmhouse."},
  {"key":"boltBrawl","name":"Bolt Brawl","href":"bolt-brawl.html","icon":"🥊","description":"Box giant robots, land wild combos and send bolts flying in a packed stadium."},
  {"key":"taterTide","name":"Tater Tide","href":"tater-tide.html","icon":"🌊","description":"Race jet skis around a tropical island, flip off ramps and ride inside a giant wave."},
  {"key":"neonGetaway","name":"Neon Getaway","href":"neon-getaway.html","icon":"🏍️","description":"Outrun the cops on a neon superbike, flip off ramps and smash through roadblocks."},
  {"key":"rainline","name":"Rainline Downhill","href":"rainline.html","icon":"🛹","description":"Drift a potato skater down six wild roads and chase the fastest time."},
  {"key":"spudLaunch","name":"Spud Launch","href":"spud-launch.html","icon":"🚀","description":"Fire Spuddy across a new town every day and smash everything."},
  {"key":"spudSlopes","name":"Spud Slopes","href":"spud-slopes.html","icon":"🏂","description":"Outrun the avalanche on a new mountain every day."},
  {"key":"skyTownFlyer","name":"Sky Town Flyer","href":"skytown.html","icon":"✈️","description":"Fly a 3D jet over real towns, go hypersonic and explore the globe."},
  {
    "key": "earnlyStreetRacing",
    "name": "Earnly Street Racing",
    "href": "street-racing.html",
    "icon": "🏎️",
    "description": "Race rivals and police through a neon city, drift for boost and win boss cars."
  },
  {
    "key": "spuddyEvolution",
    "name": "Spuddy Evolution",
    "href": "spuddy-evolution.html",
    "icon": "🌱",
    "description": "Gather seeds. Grow your Spuddy."
  },
  {"key":"spudsEmpire","name":"Spud’s Arcade Empire","href":"spuds-arcade-empire.html","icon":"🕹️","description":"Build and staff your neighborhood arcade."},
  {"key":"spudsKitchen","name":"Spud’s Kitchen: Merge & Serve","href":"spuds-kitchen.html","icon":"🍳","description":"Merge food, serve customers and build a café."},
  {"key":"metalMayhem","name":"Metal Mayhem","href":"metal-mayhem.html","icon":"⚔️","description":"Sever steel. Survive the arena."},
  {"key":"spuddyDefense","name":"Spuddy Defense","href":"spuddy-defense.html","icon":"🏰","description":"Build potato towers and pop waves of Gloops."},
  {"key":"bigFishEnergy","name":"BIG FISH ENERGY","href":"big-fish-energy.html","icon":"🦈","description":"Eat fish. Become an ocean giant."}
];

  // A persisted shuffle bag gives every title a turn before another cycle starts.
  function nextPair(items, saved, random = Math.random, count = 2, priority = null) {
    const ids = items.map(item => item.key);
    const signature = ids.slice().sort().join('|');
    const validIds = new Set(ids);
    const previous = Array.isArray(saved?.previous) ? saved.previous.filter(id => validIds.has(id)).slice(0, count) : [];
    const queueValid = saved?.signature === signature && Array.isArray(saved.remaining) &&
      saved.remaining.every(id => validIds.has(id)) && new Set(saved.remaining).size === saved.remaining.length;
    let remaining = queueValid ? saved.remaining.slice() : [];
    const selected = [];
    while (selected.length < Math.min(count, ids.length)) {
      if (!remaining.length) {
        remaining = ids.slice();
        for (let i = remaining.length - 1; i > 0; i--) {
          const j = Math.floor(random() * (i + 1));
          [remaining[i], remaining[j]] = [remaining[j], remaining[i]];
        }
        // Bias the next cycle without removing any game from the shuffle bag.
        if (priority) remaining.sort((a, b) => priority(b) - priority(a));
        // Do not repeat the just-shown games at a cycle boundary.
        const avoid = new Set([...previous, ...selected]);
        remaining = [...remaining.filter(id => !avoid.has(id)), ...remaining.filter(id => avoid.has(id))];
      }
      const index = remaining.findIndex(id => !selected.includes(id));
      if (index < 0) break;
      selected.push(remaining.splice(index, 1)[0]);
    }
    return {selected, state:{signature, remaining, previous:selected}};
  }

  // Match the existing Games tab classification. A contract checks parity.
  const deepPlayKeys = new Set([
    'bubblePop','crystalCommand','neonBreach','spuddyTurf',
    'kaijolotl','goldenAcres','boltBrawl','taterTide','neonGetaway','rainline','spudLaunch','spudSlopes','skyTownFlyer','spuddyDefense','earnlyStreetRacing','spuddyEvolution','bigFishEnergy','metalMayhem','spudsKitchen','spudsEmpire'
  ]);
  // UTC dates when the titles joined the public Games catalog.
  const firstPublished = {
    kaijolotl: '2027-01-02',
    goldenAcres: '2027-01-01',
    boltBrawl: '2026-12-29',
    taterTide: '2026-12-29',
    neonGetaway: '2026-12-29',
    rainline: '2026-12-28',
    spudLaunch: '2026-12-28',
    spudSlopes: '2026-12-26',
    skyTownFlyer: '2026-12-25',
    earnlyStreetRacing: '2026-12-20',
    spuddyTurf: '2026-11-10',
    spuddyEvolution: '2026-11-10',
    bigFishEnergy: '2026-11-12',
    metalMayhem: '2026-11-17',
    spudsKitchen: '2026-11-24',
    spudsEmpire: '2026-11-25',
    spuddyDefense: '2026-11-26'
  };
  const newGameDays = 30;
  function isNewGame(key, now = Date.now()) {
    const age = now - Date.parse(firstPublished[key]);
    return age >= 0 && age < newGameDays * 86400000;
  }
  function nextDiscovery(items, saved, recent, now = Date.now(), random = Math.random) {
    const played = new Set(recent);
    return nextPair(items, saved, random, 3, key => (played.has(key) ? 0 : 1) + (isNewGame(key, now) ? 2 : 0));
  }
  const previewImages = {
    "kaijolotl": "kaijolotl.webp",
    "goldenAcres": "golden-acres.webp",
    "boltBrawl": "bolt-brawl.webp",
    "taterTide": "tater-tide.webp",
    "neonGetaway": "neon-getaway.webp",
    "rainline": "rainline.webp",
    "spudLaunch": "spud-launch.webp",
    "spudSlopes": "spud-slopes.webp",
    "skyTownFlyer": "sky-town-flyer.webp",
    "spuddyDefense": "spuddy-defense-cover.webp",
    "mergeRush": "merge-rush.webp",
    "colorMatch": "color-match.webp",
    "safeCracker": "safe-cracker.webp",
    "neonBreach": "neon-breach.webp",
    "blockDrop": "block-drop.webp",
    "tapRush": "tap-rush.webp",
    "jungleHopper": "jungle-hopper.webp",
    "coinCatch": "coin-catch.webp",
    "paddleRally": "paddle-rally.webp",
    "laneRunner": "lane-runner.webp",
    "neonDrift": "neon-drift.webp",
    "perfectDrop": "perfect-drop.webp",
    "shapeFit": "shape-fit.webp",
    "bounceRun": "bounce-run.webp",
    "trafficEscape": "traffic-escape.webp",
    "starDefender": "star-defender.webp",
    "earnlyStreetRacing": "street-racing.webp",
    "brickBreaker": "brick-breaker.webp",
    "neonMaze": "neon-maze.webp",
    "crystalCommand": "crystal-command.webp",
    "spiralDrop": "spiral-drop.webp",
    "memory": "memory-match.webp",
    "towerStack": "tower-stack.webp",
    "spuddyTurf": "spuddy-turf.webp",
    "neonSlice": "neon-slice.webp",
    "snake": "snake.webp",
    "bubblePop": "bubble-pop.webp",
    "spuddyEvolution": "spuddy-evolution.webp",
    "spudsEmpire": "spuds-empire.webp",
    "spudsKitchen": "spuds-kitchen.webp",
    "metalMayhem": "metal-mayhem.webp",
    "bigFishEnergy": "big-fish-energy.webp"
};
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = {catalog, nextPair, nextDiscovery, deepPlayKeys, isNewGame, previewImages};
  }
  if (typeof document === 'undefined') return;
  function renderCover(container, key, icon) {
    const filename = previewImages[key];
    if (!filename) { container.textContent = icon; return; }
    const src = 'game-preview-' + filename;
    if (container.firstElementChild?.getAttribute('src') === src) return;
    const img = document.createElement('img');
    img.alt = '';
    img.addEventListener('error', () => {
      if (img.parentNode === container) container.textContent = icon;
    }, {once:true});
    img.src = src;
    container.replaceChildren(img);
  }
  window.renderHomeGameCover = renderCover;
  window.EarnlyHomeDiscovery = {catalog, nextPair, renderCover, previewImages, isNewGame, deepPlayKeys};

  function makeCard(info, now) {
    const card = document.createElement('a');
    card.className = 'home-game-card';
    card.dataset.game = info.key;
    card.href = info.href;
    const art = document.createElement('span');
    art.className = 'home-game-art';
    art.setAttribute('aria-hidden', 'true');
    renderCover(art, info.key, info.icon);
    const img = art.querySelector('img');
    if (img) {
      img.loading = 'lazy';
      img.decoding = 'async';
      img.draggable = false;
    }
    const title = document.createElement('strong');
    title.textContent = info.name;
    card.append(art, title);
    if (isNewGame(info.key, now)) {
      const badge = document.createElement('span');
      badge.className = 'home-discovery-new';
      badge.textContent = 'New';
      card.append(badge);
    }
    return card;
  }

  function connectRow(id, category, matchesCategory) {
    const row = document.getElementById(id);
    if (!row) return;
    const items = catalog.filter(matchesCategory);
    const byKey = new Map(items.map(item => [item.key, item]));
    const key = 'earnly.home.discovery.v1.' + category;
    let memoryState;
    function rotate() {
      let saved = memoryState;
      try { saved = JSON.parse(localStorage.getItem(key) || 'null') || saved; } catch { /* Use in-memory rotation. */ }
      const now = Date.now();
      let recent = [];
      try {
        if (typeof Arcade !== 'undefined') recent = Arcade.playedGames?.() ?? Arcade.recentGames();
      } catch { /* Storage can be disabled for this visit. */ }
      const result = nextDiscovery(items, saved, recent, now);
      memoryState = result.state;
      row.replaceChildren(...result.selected.map(id => makeCard(byKey.get(id), now)));
      row.scrollLeft = 0;
      try { localStorage.setItem(key, JSON.stringify(memoryState)); } catch { /* Use in-memory rotation. */ }
    }

    let pointer;
    let moved = false;
    row.addEventListener('pointerdown', event => {
      pointer = {id:event.pointerId, x:event.clientX, y:event.clientY};
      moved = false;
    }, {passive:true});
    row.addEventListener('pointermove', event => {
      if (pointer?.id === event.pointerId &&
          Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y) > 10) moved = true;
    }, {passive:true});
    row.addEventListener('pointercancel', () => { moved = true; pointer = null; });
    row.addEventListener('pointerup', () => { pointer = null; }, {passive:true});
    row.addEventListener('click', event => {
      if (event.detail && moved && event.target.closest('a')) event.preventDefault();
    });
    rotate();
    window.addEventListener('pageshow', event => { if (event.persisted) rotate(); });
  }

  connectRow('homeQuickGames', 'quick', ({key}) => !deepPlayKeys.has(key));
  connectRow('homeAdventureGames', 'adventure', ({key}) => deepPlayKeys.has(key));
})();
