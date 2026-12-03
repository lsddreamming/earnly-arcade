(() => {
  'use strict';

  const card = document.getElementById('dailyGift');
  const title = document.getElementById('homeDailyBonusTitle');
  const label = document.getElementById('bonusText');
  const button = document.getElementById('dailyBonusButton');
  const guestNote = document.getElementById('dailyGiftGuest');
  const message = document.getElementById('dailyGiftMessage');
  const rewards = card.querySelector('.daily-gift-rewards');
  const art = card.querySelector('.daily-gift-art');
  let status;
  let statusRequest;
  let claimRequest;
  let nextTick;
  let celebrationEnd;
  let confirmationEnd;
  let claimController;
  let authVersion = 0;

  function guestStatus() {
    const { claimed } = Arcade.dailyBonusStatus();
    return { guest:true, claimed };
  }

  function countdown(ms) {
    const seconds = Math.max(0, Math.ceil(ms / 1000));
    return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
      .map(value => String(value).padStart(2, '0')).join(':');
  }

  function scheduleReset() {
    clearTimeout(nextTick);
    if (status?.guest && status.claimed) {
      const next = new Date();
      next.setHours(24, 0, 0, 0);
      const remaining = next - Date.now();
      label.textContent = 'Device reset in ' + countdown(remaining);
      nextTick = setTimeout(() => {
        if (!Arcade.dailyBonusStatus().claimed) refresh();
        else scheduleReset();
      }, Math.min(1000, remaining + 25));
    } else if (status?.claimed || status?.resetting) {
      const remaining = status.resetsAt - status.serverTime - (performance.now() - status.sampledAt);
      label.textContent = remaining > 0 ? 'Next gift in ' + countdown(remaining) : 'Checking availability…';
      nextTick = remaining > 0
        ? setTimeout(scheduleReset, Math.min(1000, remaining + 25))
        : setTimeout(refresh, 1000);
    }
  }

  function render() {
    const state = status?.unavailable ? 'unavailable'
      : status?.claimed ? 'claimed'
      : status && !status.resetting ? 'available' : 'checking';

    card.dataset.state = state;
    title.textContent = state === 'claimed' && !status.guest ? 'Daily Gift claimed' : 'Daily Gift';
    guestNote.hidden = !status?.guest;
    rewards.hidden = state !== 'claimed';
    button.hidden = state === 'claimed';
    button.disabled = Boolean(claimRequest || statusRequest) || state === 'claimed' || state === 'checking';
    button.textContent = state === 'unavailable' ? 'Check again' : claimRequest ? 'Checking…' : 'Claim';
    label.textContent = state === 'available' ? '+' + Arcade.dailyBonusStatus().reward + ' Arcade Coins'
      : state === 'unavailable' ? 'Availability couldn’t be checked.'
      : 'Checking availability…';
    scheduleReset();
  }

  async function readStatus(refreshWallet) {
    const cloud = window.EarnlyCloud;
    if (cloud?.dailyGiftStatus) {
      const result = await cloud.dailyGiftStatus({refreshWallet});
      return result.guest ? guestStatus() : result;
    }
    if (cloud?.session && !(await cloud.session())?.user) return guestStatus();
    throw new Error('Could not check your Daily Gift.');
  }

  function refresh() {
    if (claimRequest || statusRequest || card.classList.contains('is-opening')) return;
    const version = authVersion;
    statusRequest = readStatus(Boolean(status?.unavailable)).then(result => {
      if (version !== authVersion) return;
      status = result;
      if (!card.classList.contains('is-opening')) message.textContent = '';
    }).catch(() => {
      if (version === authVersion) status = { unavailable:true };
    }).finally(() => {
      statusRequest = null;
      render();
    });
    button.disabled = true;
  }

  function celebrate(amount) {
    const coinTarget = document.getElementById('points');
    message.textContent = '+' + amount + ' Arcade Coins added';
    clearTimeout(confirmationEnd);
    confirmationEnd = setTimeout(() => { message.textContent = ''; }, 2200);
    Arcade.feedback('catch-coin');
    if (!coinTarget || Arcade.reducedMotionEnabled() || matchMedia('(prefers-reduced-motion: reduce)').matches ||
        !Element.prototype.animate) return;

    card.classList.add('is-opening');
    button.hidden = true;
    const source = art.getBoundingClientRect();
    const target = coinTarget.getBoundingClientRect();
    for (let index = 0; index < 5; index++) {
      const coin = document.createElement('span');
      coin.className = 'daily-gift-coin';
      coin.setAttribute('aria-hidden', 'true');
      coin.style.left = (source.x + source.width / 2 - 6) + 'px';
      coin.style.top = (source.y + source.height / 3 - 6) + 'px';
      document.body.append(coin);
      const dx = target.x + target.width / 2 - source.x - source.width / 2;
      const dy = target.y + target.height / 2 - source.y - source.height / 3;
      const motion = coin.animate([
        { transform:'translate(0, 0) scale(.5)', opacity:0 },
        { transform:'translate(' + (index - 2) * 10 + 'px, -22px) scale(1)', opacity:1, offset:.26 },
        { transform:'translate(' + dx + 'px, ' + dy + 'px) scale(.3)', opacity:0 }
      ], { duration:510, delay:index * 23, easing:'ease-out', fill:'backwards' });
      motion.finished.then(() => coin.remove(), () => coin.remove());
    }
    celebrationEnd = setTimeout(() => {
      card.classList.remove('is-opening');
      render();
    }, 620);
  }

  button.addEventListener('click', () => {
    if (statusRequest || claimRequest || !status) return;
    if (status.unavailable) { refresh(); return; }

    message.textContent = '';
    clearTimeout(confirmationEnd);
    if (!status.guest) Arcade.prepareSound();
    const claim = status;
    const version = authVersion;
    claimController = new AbortController();
    const { signal } = claimController;
    const timeout = setTimeout(() => claimController?.abort(), 16000);
    const attempt = (async () => {
      if (claim.guest) {
        const useDeviceGift = () => {
          if (signal.aborted || version !== authVersion) return guestStatus();
          Arcade.claimDailyBonus({silent:true});
          return guestStatus();
        };
        return navigator.locks
          ? navigator.locks.request('earnly-daily-gift', {signal}, useDeviceGift)
          : useDeviceGift();
      }
      return window.EarnlyCloud.claimDailyGift(claim.owner, signal);
    })();
    const aborted = new Promise((resolve, reject) => {
      signal.addEventListener('abort', () => reject(signal.reason), {once:true});
    });
    claimRequest = Promise.race([attempt, aborted]).then(result => {
      if (version !== authVersion) return;
      status = result;
      if (result.owner === claim.owner && result.amount > 0) celebrate(result.amount);
    }).catch(() => {
      if (version !== authVersion) return;
      status = { unavailable:true };
      message.textContent = 'Couldn’t confirm the gift. Check again to see its status.';
    }).finally(() => {
      clearTimeout(timeout);
      claimRequest = null;
      claimController = null;
      if (!card.classList.contains('is-opening')) render();
    });
    render();
  });

  window.addEventListener('focus', refresh);
  window.addEventListener('online', refresh);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  window.addEventListener('pageshow', event => { if (event.persisted) refresh(); });
  window.addEventListener('storage', event => {
    if (event.key === 'lastDailyBonusDate' || event.key?.endsWith('-auth-token')) refresh();
    if (event.key === 'arcadeReducedMotion') document.documentElement.classList.toggle('reduce-motion', Arcade.reducedMotionEnabled());
  });
  window.addEventListener('earnly-cloud-auth-change', ({detail}) => {
    if (detail?.event !== 'SIGNED_IN' && detail?.event !== 'SIGNED_OUT') return;
    if (detail.session?.user?.id === status?.owner && detail.event === 'SIGNED_IN') return;
    authVersion += 1;
    status = null;
    claimController?.abort();
    clearTimeout(celebrationEnd);
    clearTimeout(confirmationEnd);
    card.classList.remove('is-opening');
    message.textContent = '';
    render();
    // Supabase delivers auth callbacks inside its session update.
    setTimeout(() => Promise.allSettled([statusRequest, claimRequest]).then(refresh), 0);
  });
  refresh();
})();
