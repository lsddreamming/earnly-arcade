/* Shared by Home and Games: what each game is, and covers that play real gameplay. */
(() => {
  // racing, action, puzzle or strategy ("Build & Battle"). Games tags must match; a contract test checks it.
  const types = {
    kaijolotl:'action', goldenAcres:'strategy', boltBrawl:'action', taterTide:'racing', neonGetaway:'racing', rainline:'racing', spudLaunch:'action',
    spudSlopes:'racing', skyTownFlyer:'racing', earnlyStreetRacing:'racing', bubblePop:'puzzle', metalMayhem:'action',
    spudsKitchen:'strategy', neonBreach:'action', spuddyDefense:'strategy', neonDrift:'racing', blockDrop:'puzzle',
    bigFishEnergy:'action', crystalCommand:'strategy', snake:'action', neonSlice:'action', spuddyEvolution:'strategy',
    spudsEmpire:'strategy', brickBreaker:'action', mergeRush:'puzzle', starDefender:'action', spuddyTurf:'strategy',
    laneRunner:'racing', trafficEscape:'puzzle', jungleHopper:'action', memory:'puzzle', towerStack:'puzzle',
    neonMaze:'action', colorMatch:'puzzle', spiralDrop:'puzzle', safeCracker:'puzzle', paddleRally:'action',
    shapeFit:'puzzle', coinCatch:'action', bounceRun:'action', tapRush:'action', perfectDrop:'puzzle'
  };
  const typeNames = {racing:'Racing', action:'Action', puzzle:'Puzzle', strategy:'Build & Battle'};
  const lines = {
    kaijolotl:'Be the giant monster. Smash the city.',
    goldenAcres:'Mow lawns and fix up your farm.',
    boltBrawl:'Giant robots. Big punches. Flying bolts.', taterTide:'Ride a jet ski through a giant wave.',
    neonGetaway:'Outrun the whole police force at night.', rainline:'Fly downhill on a skateboard.',
    spudLaunch:'Fire a potato out of a cannon.', spudSlopes:'Snowboard past an avalanche.',
    skyTownFlyer:'Fly a jet over real towns.', earnlyStreetRacing:'Outrace rivals, drift and win their cars.',
    bubblePop:'Match three and set off chains.', metalMayhem:'Smash robot gladiators to pieces.',
    spudsKitchen:'Merge food and build a café.', neonBreach:'Blast waves of robots.',
    spuddyDefense:'Potato towers against jelly Gloops.', neonDrift:'Drift through neon traffic.',
    blockDrop:'Stack blocks and clear lines.', bigFishEnergy:'Eat small fish. Get huge.',
    crystalCommand:'Build a base and lead an army.', snake:'Eat, grow and don’t crash.',
    neonSlice:'Slice flying food. Dodge bombs.', spuddyEvolution:'Catch monsters and evolve.',
    spudsEmpire:'Run your own arcade.', brickBreaker:'Smash every brick.', mergeRush:'Merge numbers and go big.',
    starDefender:'Hold off the alien waves.', spuddyTurf:'Draw loops and claim land.', laneRunner:'Dodge the traffic.',
    trafficEscape:'Clear the jammed parking lot.', jungleHopper:'Hop between jungle vines.', memory:'Find all the pairs.',
    towerStack:'Stack the tallest tower.', neonMaze:'Grab the energy. Avoid the drones.', colorMatch:'Beat the color trick.',
    spiralDrop:'Drop through the spiral.', safeCracker:'Crack the safe in time.', paddleRally:'Keep the rally going.',
    shapeFit:'Turn shapes to fit the gate.', coinCatch:'Catch coins. Skip the bombs.', bounceRun:'Jump the spikes.',
    tapRush:'Tap green, fast.', perfectDrop:'Land it dead center.'
  };
  // Extra search words, so "car", "robot" or "food" finds the right games.
  const words = {
    kaijolotl:'monster kaiju axolotl dinosaur bigfoot gorilla robot city destroy smash giant',
    goldenAcres:'farm grass mower lawn tractor cow chicken fishing house decorate',
    boltBrawl:'robot boxing fight', taterTide:'jet ski water boat potato', neonGetaway:'motorcycle bike police chase',
    rainline:'skateboard skating', spudLaunch:'cannon daily potato', spudSlopes:'snowboard snow daily potato',
    skyTownFlyer:'plane jet flying', earnlyStreetRacing:'car driving drift police jump boss', bubblePop:'match 3 levels',
    metalMayhem:'robot fight sword', spudsKitchen:'food cooking potato', neonBreach:'shooter blaster robot',
    spuddyDefense:'tower defense potato', neonDrift:'car', blockDrop:'lines', bigFishEnergy:'ocean eat',
    crystalCommand:'base army tank', snake:'classic apple', neonSlice:'food fruit cut burger', spuddyEvolution:'monsters potato',
    spudsEmpire:'tycoon idle business potato', brickBreaker:'ball paddle classic', mergeRush:'2048', starDefender:'space alien shooter',
    spuddyTurf:'territory land potato', laneRunner:'car traffic', trafficEscape:'cars parking', jungleHopper:'frog jump',
    memory:'cards pairs brain', towerStack:'building', neonMaze:'maze', colorMatch:'brain', spiralDrop:'ball helix',
    safeCracker:'timing lock', paddleRally:'pong tennis', shapeFit:'shapes', coinCatch:'basket', bounceRun:'jump ball',
    tapRush:'reflex', perfectDrop:'timing ball'
  };
  // Games that can pay Arcade Coins today. Everything else is just for fun.
  const paysCoins = new Set([
    'snake','blockDrop','tapRush','memory','brickBreaker','jungleHopper','towerStack','coinCatch','colorMatch','paddleRally',
    'laneRunner','safeCracker','neonDrift','mergeRush','perfectDrop','spiralDrop','shapeFit','bounceRun','trafficEscape',
    'starDefender','neonBreach','neonMaze','neonSlice','bubblePop','crystalCommand','bigFishEnergy'
  ]);
  // Games with an optional "play with your body" mode: the camera follows the player. Website only for now.
  const bodyPlay = new Set(['boltBrawl','rainline','spudSlopes','taterTide']);
  const clips = {
    kaijolotl:'kaijolotl', goldenAcres:'golden-acres', boltBrawl:'bolt-brawl', taterTide:'tater-tide', neonGetaway:'neon-getaway', rainline:'rainline', spudLaunch:'spud-launch',
    spudSlopes:'spud-slopes', metalMayhem:'metal-mayhem', bigFishEnergy:'big-fish-energy', neonDrift:'neon-drift',
    bubblePop:'bubble-pop', neonSlice:'neon-slice', spuddyTurf:'spuddy-turf', skyTownFlyer:'sky-town', earnlyStreetRacing:'street-racing',
    spuddyDefense:'spuddy-defense', spudsKitchen:'spuds-kitchen'
  };
  const heroes = ['earnlyStreetRacing','boltBrawl','skyTownFlyer','taterTide','rainline','spudLaunch'];
  const shortNames = {bigFishEnergy:'Big Fish Energy', spudsKitchen:'Spud’s Kitchen'};
  // Wide covers keep their subject when they are cropped to a square.
  const focus = {taterTide:'60%', snake:'62%', neonSlice:'55%', spudsKitchen:'40%', spuddyEvolution:'50% 46%'};
  if (typeof module !== 'undefined' && module.exports) { module.exports = {types, typeNames, lines, words, paysCoins, bodyPlay, clips, heroes, focus}; return; }
  if (window.Capacitor?.isNativePlatform?.() || !navigator.mediaDevices?.getUserMedia) bodyPlay.clear();

  const calm = () => document.documentElement.classList.contains('reduce-motion') ||
    matchMedia('(prefers-reduced-motion: reduce)').matches || !!navigator.connection?.saveData;

  function video(name) {
    const element = document.createElement('video');
    element.muted = element.loop = element.playsInline = true;
    for (const attribute of ['muted','playsinline']) element.setAttribute(attribute, '');
    element.setAttribute('aria-hidden', 'true');
    element.tabIndex = -1;
    element.disableRemotePlayback = true;
    element.addEventListener('playing', () => element.classList.add('on'));
    if (name) element.src = 'clip-' + name + '.mp4';
    return element;
  }

  /* One row plays at a time: real gameplay where there is a clip, a slow push-in where there is not. */
  const live = new Set();
  function wake(tile) {
    if (live.has(tile) || calm()) return;
    live.add(tile);
    tile.classList.add('hub-live');
    const art = tile.querySelector('.hub-art,.home-game-art,.home-continue-art');
    const clip = clips[tile.dataset.game];
    if (!art || !clip) return;
    const element = video(clip);
    art.append(element);
    element.play().catch(() => {});
  }
  function rest(tile) {
    if (!live.delete(tile)) return;
    tile.classList.remove('hub-live');
    const element = tile.querySelector('video');
    if (!element) return;
    element.pause();
    element.removeAttribute('src');
    element.load();
    element.remove();
  }
  function only(tiles) {
    for (const tile of [...live]) if (!tiles.includes(tile)) rest(tile);
    tiles.forEach(wake);
  }

  let touched = null, hovered = null, timer, choose = () => {};
  const soon = (delay = 130) => { clearTimeout(timer); timer = setTimeout(choose, delay); };

  /* pick() returns the covers in the middle of the screen. A finger or mouse on a cover wins. */
  function watch({selector, pick, paused = () => false}) {
    choose = () => {
      if (document.hidden || paused()) return only([]);
      const held = [touched, hovered].find(tile => tile?.isConnected);
      only(held ? [held] : pick());
    };
    const under = point => document.elementFromPoint(point.clientX, point.clientY)?.closest?.(selector) || null;
    addEventListener('scroll', () => soon(), {passive:true, capture:true});
    addEventListener('resize', () => soon());
    addEventListener('pointerdown', event => {
      if (event.pointerType === 'mouse') return;
      touched = under(event);
      if (touched) choose();
    }, {passive:true});
    addEventListener('touchmove', event => {
      const tile = under(event.touches[0]);
      if (tile && tile !== touched) { touched = tile; soon(60); }
    }, {passive:true});
    for (const name of ['touchend','touchcancel']) addEventListener(name, () => {
      const tile = touched;
      if (tile) setTimeout(() => { if (touched === tile) { touched = null; soon(0); } }, 1600);
    }, {passive:true});
    addEventListener('pointerover', event => {
      if (event.pointerType !== 'mouse') return;
      const tile = event.target.closest?.(selector) || null;
      if (tile !== hovered) { hovered = tile; soon(90); }
    });
    document.addEventListener('visibilitychange', () => soon(0));
    soon();
  }

  function cover(key, source, eager) {
    const image = document.createElement('img');
    image.src = source;
    image.alt = '';
    image.loading = eager ? 'eager' : 'lazy';
    image.decoding = 'async';
    image.draggable = false;
    if (focus[key]) image.style.objectPosition = focus[key];
    return image;
  }

  window.EarnlyHub = {types, typeNames, lines, words, paysCoins, bodyPlay, clips, heroes, focus, calm, video, wake, rest, only, soon, watch, cover,
    label: game => shortNames[game.key] || game.name};
})();
