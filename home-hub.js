/* Home's opener, mood buttons, new-game row and "Surprise me". */
(() => {
  const {catalog, previewImages, isNewGame} = window.EarnlyHomeDiscovery;
  const Hub = window.EarnlyHub;
  const byKey = new Map(catalog.map(game => [game.key, game]));
  const art = key => 'game-preview-' + previewImages[key];
  const $ = id => document.getElementById(id);
  const make = (tag, className, text) => {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  };

  /* ---------- opener: real gameplay from the featured games ---------- */
  const hero = $('homeHero'), picture = $('homeHeroArt'), picks = $('homeHeroPicks');
  const featured = Hub.heroes.map(key => byKey.get(key)).filter(Boolean);
  const player = Hub.video();
  player.preload = 'none';
  picture.after(player);
  let current = 0, turn, running = true, shown = 0;
  featured.forEach((game, index) => {
    const button = make('button');
    button.type = 'button';
    button.setAttribute('aria-label', 'Show ' + game.name);
    button.append(Hub.cover(game.key, art(game.key), true), make('i'));
    button.addEventListener('click', () => show(index, true));
    picks.append(button);
  });
  function show(index, chosen) {
    current = (index + featured.length) % featured.length;
    shown++;
    const game = featured[current], clip = Hub.clips[game.key];
    picture.src = 'clip-hero-' + clip + '.webp';
    $('homeHeroName').textContent = game.name;
    $('homeHeroLine').textContent = Hub.lines[game.key];
    $('homeHeroNew').hidden = !isNewGame(game.key);
    $('homeHeroPlay').href = game.href;
    [...picks.children].forEach((button, position) => {
      if (position === current) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });
    clearTimeout(turn);
    player.classList.remove('on');
    if (Hub.calm()) { player.removeAttribute('src'); picks.classList.add('hold'); return; }
    player.src = 'clip-hero-' + clip + '.mp4';
    player.play().catch(() => {});
    // One lap on its own, then it stays put, so an open tab never keeps downloading.
    const moves = running && !chosen && shown <= featured.length;
    picks.classList.toggle('hold', !moves);
    if (moves) turn = setTimeout(() => show(current + 1), 6500);
  }
  function run(on) {
    if (on === running) return;
    running = on;
    if (on) show(current, true);
    else { clearTimeout(turn); player.pause(); picks.classList.add('hold'); }
  }
  let start = null;
  hero.addEventListener('touchstart', event => { start = event.touches[0]; }, {passive:true});
  hero.addEventListener('touchend', event => {
    if (!start) return;
    const end = event.changedTouches[0], x = end.clientX - start.clientX, y = end.clientY - start.clientY;
    start = null;
    if (Math.abs(x) > 45 && Math.abs(x) > Math.abs(y) * 1.4) show(current + (x < 0 ? 1 : -1), true);
  }, {passive:true});
  let onScreen = true;
  const settle = () => run(onScreen && !document.hidden);
  if ('IntersectionObserver' in window) new IntersectionObserver(entries => { onScreen = entries[0].isIntersecting; settle(); }, {threshold:.25}).observe(hero);
  document.addEventListener('visibilitychange', settle);
  show(0);

  /* ---------- pick by mood ---------- */
  const covers = {racing:'neonDrift', action:'metalMayhem', puzzle:'mergeRush', strategy:'spuddyDefense'};
  for (const [type, name] of Object.entries(Hub.typeNames)) {
    const link = make('a');
    link.href = 'games.html#' + type;
    const copy = make('span');
    copy.append(make('b', '', name), make('small', '', catalog.filter(game => Hub.types[game.key] === type).length + ' games'));
    link.append(Hub.cover(covers[type], art(covers[type])), copy);
    $('homeMoods').append(link);
  }

  /* ---------- new games ---------- */
  const fresh = [...Hub.heroes, ...catalog.map(game => game.key)].filter((key, index, all) => all.indexOf(key) === index && byKey.has(key) && isNewGame(key)).slice(0, 8);
  $('homeNewSection').hidden = !fresh.length;
  function gameCard(key, line, isNew) {
    const game = byKey.get(key), card = make('a', 'hub-card');
    card.href = game.href;
    card.dataset.game = key;
    card.draggable = false;
    const frame = make('span', 'hub-art');
    frame.setAttribute('aria-hidden', 'true');
    frame.append(Hub.cover(key, art(key)));
    card.append(frame, make('strong', '', Hub.label(game)), make('small', '', line));
    if (isNew) card.append(make('span', 'hub-new', 'New'));
    return card;
  }
  for (const key of fresh) $('homeNewGames').append(gameCard(key, Hub.lines[key], true));

  /* ---------- games you can play with your body ---------- */
  const moves = {boltBrawl:'Throw real punches.', rainline:'Lean to steer, crouch to drift.', spudSlopes:'Lean, crouch and jump.', taterTide:'Lean to steer, crouch to boost.'};
  $('homeBodySection').hidden = !Hub.bodyPlay.size;
  for (const key of Hub.bodyPlay) $('homeBodyGames').append(gameCard(key, moves[key]));

  /* ---------- surprise me ---------- */
  const dialog = $('homeSurprise'), stage = $('homeSurpriseGame'), frame = stage.querySelector('.hub-art');
  let last, spin;
  const playable = () => catalog;
  function set(game) {
    stage.dataset.game = game.key;
    frame.replaceChildren(Hub.cover(game.key, art(game.key), true));
    $('homeSurpriseName').textContent = game.name;
    $('homeSurpriseLine').textContent = Hub.lines[game.key];
    $('homeSurprisePlay').href = game.href;
  }
  function roll() {
    clearTimeout(spin);
    Hub.rest(stage);
    const pool = playable(), choices = pool.filter(game => game.key !== last);
    const pick = () => (choices.length ? choices : pool)[Math.floor(Math.random() * (choices.length || pool.length))];
    const result = pick();
    last = result.key;
    if (Hub.calm()) return set(result);
    dialog.classList.add('spin');
    let step = 0;
    (function next() {
      if (++step < 11) { set(pick()); spin = setTimeout(next, 45 + step * step * 1.5); }
      else { set(result); dialog.classList.remove('spin'); Hub.wake(stage); }
    })();
  }
  $('homeSurpriseButton').addEventListener('click', () => { Hub.only([]); dialog.showModal(); roll(); });
  $('homeSurpriseAgain').addEventListener('click', roll);
  $('homeSurpriseClose').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => { clearTimeout(spin); dialog.classList.remove('spin'); Hub.rest(stage); Hub.soon(); });

  /* ---------- the row in the middle of the screen plays its lead cover ---------- */
  Hub.watch({
    selector: '.hub-card,.home-game-card,.home-continue-slide',
    paused: () => dialog.open,
    pick() {
      const middle = innerHeight * .46;
      let row = null, nearest = 170;
      for (const item of document.querySelectorAll('.hub-row')) {
        const box = item.getBoundingClientRect(), distance = Math.abs((box.top + box.bottom) / 2 - middle);
        if (box.height && distance < nearest) { nearest = distance; row = item; }
      }
      if (!row) return [];
      const box = row.getBoundingClientRect();
      const end = row.scrollLeft > 6 && row.scrollLeft + row.clientWidth >= row.scrollWidth - 6;
      let lead = null, gap = Infinity;
      for (const tile of row.children) {
        const edge = tile.getBoundingClientRect(), distance = Math.abs(end ? edge.right - box.right : edge.left - box.left);
        if (distance < gap) { gap = distance; lead = tile; }
      }
      return lead ? [lead] : [];
    }
  });
})();
