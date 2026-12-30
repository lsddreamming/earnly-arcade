/* Play, earn coins, dress up your Spud. One "saving up for" piece shared by Home, Games, Shop, Profile
   and the results screen. Display only: prices, balances and ownership always come from the server. */
(() => {
  const KEY = 'earnlySpudGoal';
  const API = 'https://zdwziebtbpuolusztede.supabase.co/functions/v1/avatars/api/shop';
  const wearable = new Set(['avatar','hair','outfit','shoes','head','face','beard','jewelry','backpack','weapon','pet','eyes','mouth','marks']);
  const coin = '<svg class="spud-coin" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="#ef9f2d"/><circle cx="12" cy="12" r="8.6" fill="#ffdc73"/><path d="m12 7 5 5-5 5-5-5Z" fill="#ad6918"/></svg>';
  const store = {
    get() {
      try {
        const goal = JSON.parse(localStorage.getItem(KEY));
        return goal && /^[a-z0-9-]{1,64}$/.test(goal.id) && typeof goal.name === 'string' && Number.isSafeInteger(goal.price) && goal.price > 0
          && /^cosmetic-[a-z0-9-]+\.svg$/.test(goal.image) ? goal : null;
      } catch { return null; }
    },
    set(goal) { try { goal ? localStorage.setItem(KEY, JSON.stringify(goal)) : localStorage.removeItem(KEY); } catch {} }
  };
  // Coins only buy looks from an account, so guests see how to get one instead of a coin count.
  const signedIn = () => { try { return !!localStorage.getItem('earnlyLocalProgressOwner'); } catch { return false; } };
  // Each piece is drawn on a full-size canvas. Trim the empty space so it is easy to see at a small size.
  const thumbs = new Map();
  function thumb(goal) {
    if (goal.thumb || thumbs.has(goal.id)) return;
    thumbs.set(goal.id, '');
    const image = new Image();
    image.onload = () => { try {
      const w = 150, h = 200, look = Object.assign(document.createElement('canvas'), {width:w, height:h}), pen = look.getContext('2d', {willReadFrequently:true});
      pen.drawImage(image, 0, 0, w, h);
      const data = pen.getImageData(0, 0, w, h).data;
      let left = w, top = h, right = 0, bottom = 0;
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (data[(y * w + x) * 4 + 3] > 40) { left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y); }
      if (right <= left || bottom <= top) return;
      const bw = (right - left + 1) / w, bh = (bottom - top + 1) / h, size = 112, scale = size / Math.max(bw * image.naturalWidth, bh * image.naturalHeight);
      const out = Object.assign(document.createElement('canvas'), {width:Math.max(1, Math.round(bw * image.naturalWidth * scale)), height:Math.max(1, Math.round(bh * image.naturalHeight * scale))});
      out.getContext('2d').drawImage(image, -left / w * image.naturalWidth * scale, -top / h * image.naturalHeight * scale, image.naturalWidth * scale, image.naturalHeight * scale);
      thumbs.set(goal.id, out.toDataURL('image/png'));
      const saved = store.get();
      if (saved?.id === goal.id) store.set({...saved, thumb:thumbs.get(goal.id)});
      paint();
    } catch {} };
    image.src = goal.image;
  }
  let items = null, owned = null, loading = null;
  const onSale = (item, now = Date.now()) => !item.vipOnly && !(item.availableFrom && now < Date.parse(item.availableFrom)) && !(item.availableUntil && now >= Date.parse(item.availableUntil));
  const isPrize = item => wearable.has(item.slot) && Number(item.coinPrice) > 0 && onSale(item) && !owned?.has(item.id);
  const balance = () => { try { return Math.max(0, Number(Arcade.number('points')) || 0); } catch { return 0; } };
  const prizes = () => (items || []).filter(isPrize).sort((a, b) => a.coinPrice - b.coinPrice || a.name.localeCompare(b.name));

  // A piece the player picked stays until they own it. Otherwise suggest the next one they can reach.
  function goal() {
    const saved = store.get();
    if (items) {
      const live = saved && items.find(item => item.id === saved.id);
      if (live && isPrize(live) && (saved.picked || live.coinPrice > balance())) return pack(live, saved.picked);
      const list = prizes(), next = list.find(item => item.coinPrice > balance()) || list.at(-1);
      const suggested = next ? pack(next, false) : null;
      store.set(suggested);
      return suggested;
    }
    return saved && !owned?.has(saved.id) ? saved : null;
  }
  const pack = (item, picked) => { const made = {id:item.id, name:item.name, price:Number(item.coinPrice), image:item.imageUrl, picked:!!picked, thumb:thumbs.get(item.id) || (store.get()?.id === item.id ? store.get().thumb : '') || ''}; if (picked) store.set(made); return made; };

  function paint() {
    const guest = !signedIn(), current = goal();
    if (current) thumb(current);
    for (const root of document.querySelectorAll('[data-spud-goal]')) {
      root.hidden = !current && !guest;
      root.classList.toggle('is-guest', guest);
      if (guest) {
        root.innerHTML = coin + '<span class="spud-goal-copy"><strong>Make a free account</strong><small>Earn coins and buy new looks</small></span><span class="spud-goal-left">Join</span>';
        root.classList.add('is-ready');
        if (root.tagName === 'A') root.href = 'account.html#create-account';
        continue;
      }
      if (!current) continue;
      const have = balance(), left = Math.max(0, current.price - have);
      root.innerHTML = '<img alt=""><span class="spud-goal-copy"><small></small><strong></strong><i><b></b></i></span>';
      root.querySelector('img').src = current.thumb || current.image;
      root.querySelector('small').textContent = left ? 'Saving up for' : 'You can get this now!';
      root.querySelector('strong').textContent = current.name;
      root.querySelector('b').style.width = Math.min(100, have / current.price * 100).toFixed(1) + '%';
      const need = document.createElement('span');
      need.className = 'spud-goal-left';
      need.innerHTML = coin;
      need.append(left ? left.toLocaleString() + ' to go' : 'Get it');
      root.append(need);
      if (root.tagName === 'A') root.href = root.dataset.spudGoal === 'shop' || !left ? 'avatars.html#item-' + current.id : 'games.html#coins';
      root.classList.toggle('is-ready', !left);
    }
  }
  function load() {
    if (!signedIn()) return; // Guests are shown how to join, so there is no item list to fetch.
    return loading ||= (async () => {
      try { items = JSON.parse(sessionStorage.getItem('earnlySpudItems')); } catch {}
      if (!Array.isArray(items)) {
        items = null;
        try {
          const response = await fetch(API);
          if (response.ok) items = (await response.json()).items;
          if (items) try { sessionStorage.setItem('earnlySpudItems', JSON.stringify(items)); } catch {}
        } catch {}
      }
      paint();
    })();
  }
  window.EarnlySpudGoal = {
    goal, paint, load, coin, balance,
    pick(item) { pack(item, true); paint(); },
    // The page that already loaded the player's account passes it along.
    use({inventory, catalog} = {}) { if (inventory) owned = new Set(inventory); if (catalog) items = catalog; paint(); },
    signedOut() { owned = null; paint(); }
  };
  window.addEventListener('earnly-spud-user', event => {
    if (!event.detail) return window.EarnlySpudGoal.signedOut();
    window.EarnlySpudGoal.use(event.detail);
    if (!items) load();
  });
  for (const name of ['earnly-data-change', 'earnly-server-rewards-synced', 'pageshow']) window.addEventListener(name, () => setTimeout(paint, 0));
  paint();
  if (!document.body?.classList.contains('studio-dashboard') && document.querySelector('[data-spud-goal]')) {
    const start = () => ('requestIdleCallback' in window ? requestIdleCallback(load, {timeout:2500}) : setTimeout(load, 700));
    document.readyState === 'complete' ? start() : window.addEventListener('load', start, {once:true});
  }
})();
