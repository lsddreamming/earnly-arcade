// The homepage header reads account and wallet state without changing either.
(() => {
  const avatar = document.getElementById('homeHeaderAvatar');
  const name = document.getElementById('homeHeaderName');
  const greeting = document.getElementById('homeHeaderGreeting');
  const points = document.getElementById('points');
  const coinLink = points.parentElement;
  const guestAvatar = avatar.firstElementChild;
  const formatter = new Intl.NumberFormat();
  const compact = new Intl.NumberFormat(undefined, {notation:'compact', maximumFractionDigits:1});
  let account = null;
  let resolved = false;
  let accountVersion = 0;
  let walletVersion = 0;

  function showBalance(value) {
    let balance;
    if (typeof value === 'string' && /^\d+$/.test(value)) balance = BigInt(value);
    else if (Number.isInteger(value) && value >= 0) balance = value;
    const exact = balance === undefined ? '' : formatter.format(balance);
    const display = exact.length > 15 ? compact.format(balance) : exact;
    points.textContent = display || '—';
    coinLink.dataset.wide = String(display.length > 10);
    coinLink.setAttribute('aria-label', exact ? 'Arcade Coin balance: ' + exact : 'Arcade Coin balance unavailable');
    coinLink.title = exact ? exact + ' Arcade Coins' : 'Open Rewards';
  }

  function showGuest() {
    name.textContent = '';
    greeting.textContent = '40 free browser arcade games, Spud skins, and social rooms. Play as a guest, no download needed.';
    avatar.replaceChildren(guestAvatar);
    showBalance(localStorage.getItem('earnlyLocalProgressOwner') ? undefined : Arcade.number('points'));
  }

  async function loadAvatar(session, version) {
    const response = await fetch('https://zdwziebtbpuolusztede.supabase.co/functions/v1/avatars/api/me',{
      headers:{Authorization:'Bearer ' + session.access_token}
    });
    if (!response.ok || version !== accountVersion) return;
    const {user} = await response.json();
    if (version !== accountVersion || !user?.equipped?.avatar) return;
    window.dispatchEvent(new CustomEvent('earnly-spud-user', {detail:user}));
    const images = window.EarnlyPotatoRig.compose(user.equipped).flatMap(item => {
      // The existing rig uses relative, bundled cosmetic asset names.
      if (!/^cosmetic-[a-z0-9-]+\.svg$/.test(item?.imageUrl)) return [];
      const image = new Image();
      image.src = item.imageUrl;
      image.alt = '';
      return [image];
    });
    if (!images.length) return;
    await Promise.all(images.map(image => image.decode().catch(() => null)));
    if (version === accountVersion && images.some(image => image.naturalWidth)) {
      avatar.replaceChildren(...images.filter(image => image.naturalWidth));
      document.getElementById('spudCardLook')?.replaceChildren(...images.filter(image => image.naturalWidth).map(image => image.cloneNode()));
    }
  }

  async function refreshAccount() {
    const version = ++accountVersion;
    const cloud = window.EarnlyCloud;
    let session;
    try { session = await cloud?.session(); }
    catch { return; }
    if (version !== accountVersion) return;
    const player = session?.user;
    if (!player || player.is_anonymous) {
      account = null;
      resolved = true;
      showGuest();
      return;
    }
    if (account !== player.id) {
      name.textContent = '';
      avatar.replaceChildren(guestAvatar);
      showBalance(localStorage.getItem('earnlyLocalProgressOwner') === player.id ? Arcade.number('points') : undefined);
    }
    account = player.id;
    resolved = true;
    greeting.textContent = 'Welcome back';
    const walletReadVersion = walletVersion;
    void cloud.walletInfo().then(wallet => {
      if (version === accountVersion && walletReadVersion === walletVersion && wallet) showBalance(wallet.balance);
    }).catch(() => {});
    void cloud.profile().then(profile => {
      if (version === accountVersion) name.textContent = profile?.username || '';
    }).catch(() => {});
    if (window.EarnlyPotatoRig && session.access_token) void loadAvatar(session,version).catch(() => {});
  }

  function resetAccount() {
    account = null;
    resolved = false;
    showGuest();
    void refreshAccount();
  }

  window.addEventListener('earnly-cloud-auth-change',resetAccount);
  window.addEventListener('earnly-public-profile-updated',refreshAccount);
  window.addEventListener('pageshow',event => { if (event.persisted) void refreshAccount(); });
  window.addEventListener('focus',refreshAccount);
  window.addEventListener('storage',event => {
    if (event.key === 'earnlyLocalProgressOwner' || event.key === null) resetAccount();
    else if (event.key === 'points' && (account === null || localStorage.getItem('earnlyLocalProgressOwner') === account)) {
      ++walletVersion;
      if (account || resolved) showBalance(Arcade.number('points'));
    }
  });
  window.addEventListener('earnly-wallet-change',event => {
    ++walletVersion;
    if (account || !localStorage.getItem('earnlyLocalProgressOwner')) showBalance(event.detail?.balance);
  });
  window.addEventListener('earnly-data-change',event => {
    if (event.detail?.type === 'coin_award' && resolved && !account) showGuest();
  });
  window.addEventListener('earnly-cloud-restored',refreshAccount);
  showGuest();
  void refreshAccount();
})();
