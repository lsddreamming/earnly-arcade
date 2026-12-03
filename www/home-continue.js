(() => {
  const {catalog, nextPair, renderCover} = window.EarnlyHomeDiscovery;
  const home = document.getElementById('continueCard');
  const track = document.getElementById('homeContinueTrack');
  const dots = document.getElementById('homeContinueDots');
  const games = new Map(catalog.map(game => [game.key, game]));
  const standalone = new Set(['bubblePop', 'bigFishEnergy', 'spuddyDefense', 'spudsEmpire']);
  const featureKey = 'earnly.home.continue.feature.v1';
  let featured;
  let selection;
  let playerScope;
  let authRevision = 0;
  let gesture;

  function saved(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
  }

  function featuredGame() {
    if (!featured) {
      const {selected, state} = nextPair(catalog, saved(featureKey), Math.random, 1);
      featured = games.get(selected[0]);
      try { localStorage.setItem(featureKey, JSON.stringify(state)); } catch { /* Guests can still play. */ }
    }
    return featured;
  }

  function progress(key) {
    if (key === 'bubblePop') {
      const levels = ['earnlyBubblePopLevel', 'earnlyBubblePopUnlocked'].map(saved);
      const level = Math.max(0, ...levels.filter(value => Number.isInteger(value) && value >= 0 && value < 1000));
      return levels.some(value => Number.isInteger(value) && value >= 0 && value < 1000) ? 'Unlocked level ' + (level + 1) : '';
    }
    if (key === 'spudsEmpire') {
      const venue = saved('earnly.empire.guest.v1')?.venue;
      return Number.isInteger(venue) && venue >= 0 && venue < 12 ? 'Venue ' + (venue + 1) : '';
    }
    if (key === 'bigFishEnergy') {
      const size = saved('earnly-big-fish-energy-best-v1')?.size;
      if (!Number.isFinite(size) || size <= 0) return '';
      const format = (value, digits) => value.toLocaleString('en-US', {maximumFractionDigits:digits});
      const display = size < 1 ? format(size * 100, 0) + ' cm' :
        size < 1000 ? format(size, size < 10 ? 2 : 1) + ' m' : format(size / 1000, 1) + ' km';
      return 'Best size · ' + display;
    }
    if (key === 'spuddyDefense') {
      if (!playerScope) return '';
      const state = saved('earnly-spuddy-defense-v1:' + playerScope);
      if (state?.version !== 1) return '';
      const {best, challenges} = state.profile || {};
      const rounds = [...Object.values(best || {}).map(record => record?.wave), ...Object.values(challenges || {})];
      const highest = Math.max(0, ...rounds.filter(Number.isSafeInteger));
      if (highest > 0) return 'Best round · ' + highest;
      return state.run?.snapshot && !['won', 'lost'].includes(state.run.snapshot.phase) ? 'Saved defense' : '';
    }
    const best = Arcade.best(key);
    return best.value > 0 && best.label ? 'Personal best · ' + best.display : '';
  }

  function span(className, text) {
    const element = document.createElement('span');
    element.className = className;
    if (text) element.textContent = text;
    return element;
  }

  function slideFor(game, index, isFeatured) {
    const slide = document.createElement('a');
    slide.className = 'home-continue-slide';
    slide.dataset.game = game.key;
    slide.href = game.href;
    const art = span('home-continue-art');
    art.setAttribute('aria-hidden', 'true');
    renderCover(art, game.key, game.icon);
    if (art.firstElementChild) {
      art.firstElementChild.loading = index === 0 ? 'eager' : 'lazy';
      art.firstElementChild.decoding = 'async';
    }
    const copy = span('home-continue-copy');
    const name = document.createElement('strong');
    name.textContent = game.name;
    copy.append(span('home-continue-label', isFeatured ? 'Featured Game' : 'Continue Playing'), name,
      span('home-continue-stat'), span('home-continue-cta'));
    slide.append(art, copy);
    return slide;
  }

  function updateDetails(isFeatured) {
    for (const link of track.children) {
      const key = link.dataset.game;
      const locked = !isFeatured && !standalone.has(key) && Arcade.remaining(key) <= 0;
      const unlock = locked && Arcade.playAdStatus(key).remaining > 0;
      link.toggleAttribute('data-unlock', unlock);
      const stat = link.querySelector('.home-continue-stat');
      const detail = isFeatured ? '' : progress(key);
      if (stat.textContent !== detail) stat.textContent = detail;
      stat.hidden = !detail;
      const cta = isFeatured ? 'Play Now' : unlock ? 'Get +' + Arcade.PLAY_AD_BONUS + ' Plays' : locked ? 'View Game' : 'Continue Playing';
      const button = link.querySelector('.home-continue-cta');
      if (button.textContent !== cta + ' →') button.textContent = cta + ' →';
    }
  }

  function updateDots() {
    const current = Math.round(track.scrollLeft / (track.clientWidth || 1));
    Array.from(dots.children).forEach((dot, position) => {
      if (position === current) dot.setAttribute('aria-current', 'true');
      else dot.removeAttribute('aria-current');
    });
  }

  function render() {
    const recent = Arcade.recentGames().map(key => games.get(key)).filter(Boolean);
    const isFeatured = recent.length === 0;
    const entries = isFeatured ? [featuredGame()] : recent;
    const key = (isFeatured ? 'featured:' : 'recent:') + entries.map(game => game.key).join(',');
    if (selection !== key) {
      selection = key;
      home.setAttribute('aria-label', isFeatured ? 'Featured game' : 'Continue playing');
      track.replaceChildren(...entries.map((game, index) => slideFor(game, index, isFeatured)));
      track.scrollLeft = 0;
      dots.replaceChildren();
      dots.hidden = entries.length < 2;
      if (!dots.hidden) entries.forEach((game, index) => {
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.setAttribute('aria-label', 'Show ' + game.name);
        dot.addEventListener('click', () => track.scrollTo({
          left:index * track.clientWidth,
          behavior:matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
        }));
        dots.append(dot);
      });
      updateDots();
    }
    updateDetails(isFeatured);
  }

  track.addEventListener('scroll', updateDots, {passive:true});
  track.addEventListener('pointerdown', event => { gesture = {x:event.clientX,y:event.clientY,moved:false}; });
  track.addEventListener('pointermove', event => {
    if (gesture && Math.hypot(gesture.x - event.clientX, gesture.y - event.clientY) > 10) gesture.moved = true;
  });
  track.addEventListener('pointercancel', () => { if (gesture) gesture.moved = true; });
  track.addEventListener('click', event => {
    const link = event.target.closest('a[data-game]');
    if (!link) return;
    if (event.detail && gesture?.moved) { event.preventDefault(); return; }
    if (link.hasAttribute('data-unlock')) {
      event.preventDefault();
      Arcade.out(link.dataset.game, render);
    }
  });

  function setPlayer(user) {
    playerScope = user?.id && !user.is_anonymous ? user.id : 'guest';
    render();
  }
  async function readPlayer() {
    const revision = authRevision;
    try {
      const user = await window.EarnlyCloud?.user();
      if (revision === authRevision) setPlayer(user);
    } catch { /* Leave account-specific data hidden when identity is unavailable. */ }
  }

  window.addEventListener('earnly-cloud-auth-change', event => {
    authRevision++;
    setPlayer(event.detail?.session?.user);
  });
  window.addEventListener('pageshow', event => {
    if (event.persisted) featured = null;
    render();
    readPlayer();
  });
  window.addEventListener('focus', render);
  window.addEventListener('storage', render);
  window.addEventListener('earnly-bonus-plays-unlocked', render);
  render();
})();
