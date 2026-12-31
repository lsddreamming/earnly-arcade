(() => {
  const {catalog, renderCover} = window.EarnlyHomeDiscovery;
  const home = document.getElementById('continueCard');
  const track = document.getElementById('homeContinueTrack');
  const games = new Map(catalog.map(game => [game.key, game]));
  let selection;
  let playerScope;
  let authRevision = 0;
  let gesture;

  function saved(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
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
      const stars = Object.values(saved('spuddydefense3.stars') || {}).reduce((sum, n) => sum + (Number.isInteger(n) && n > 0 && n < 4 ? n : 0), 0);
      try {
        const match = JSON.parse(saved('spuddydefense3.match') || 'null');
        if (Number.isInteger(match?.wave) && match.wave > 0 && match.wave < 15) return 'Saved · wave ' + (match.wave + 1);
      } catch { /* A damaged save is ignored by the game too. */ }
      return stars ? stars + (stars === 1 ? ' star' : ' stars') + ' earned' : '';
    }
    if (key === 'spudsKitchen') {
      const level = saved('spudkitchen.v3')?.level;
      return Number.isInteger(level) && level > 0 ? 'Chef level ' + level : '';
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

  function slideFor(game) {
    const slide = document.createElement('a');
    slide.className = 'home-continue-slide';
    slide.dataset.game = game.key;
    slide.href = game.href;
    const art = span('home-continue-art');
    art.setAttribute('aria-hidden', 'true');
    renderCover(art, game.key, game.icon);
    if (art.firstElementChild) {
      art.firstElementChild.loading = 'lazy';
      art.firstElementChild.draggable = false;
      art.firstElementChild.decoding = 'async';
    }
    const copy = span('home-continue-copy');
    const name = document.createElement('strong');
    name.textContent = game.name;
    copy.append(span('home-continue-label', 'Continue Playing'), name,
      span('home-continue-stat'), span('home-continue-cta'));
    slide.append(art, copy);
    return slide;
  }

  function updateDetails() {
    for (const link of track.children) {
      const key = link.dataset.game;
      const locked = Object.hasOwn(Arcade.names, key) && Arcade.remaining(key) <= 0;
      const unlock = locked && Arcade.playAdStatus(key).remaining > 0;
      link.toggleAttribute('data-unlock', unlock);
      const stat = link.querySelector('.home-continue-stat');
      const detail = progress(key);
      if (stat.textContent !== detail) stat.textContent = detail;
      stat.hidden = !detail;
      const cta = unlock ? 'Get +' + Arcade.PLAY_AD_BONUS + ' Plays' : locked ? 'View Game' : 'Play';
      const button = link.querySelector('.home-continue-cta');
      if (button.textContent !== cta) button.textContent = cta;
    }
  }

  function render() {
    const entries = Arcade.recentGames().map(key => games.get(key)).filter(Boolean);
    const key = entries.map(game => game.key).join(',');
    home.hidden = !entries.length;
    if (selection !== key) {
      selection = key;
      track.replaceChildren(...entries.map(game => slideFor(game)));
      track.scrollLeft = 0;
    }
    updateDetails();
  }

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
    render();
    readPlayer();
  });
  window.addEventListener('focus', render);
  window.addEventListener('storage', render);
  window.addEventListener('earnly-bonus-plays-unlocked', render);
  render();
})();
