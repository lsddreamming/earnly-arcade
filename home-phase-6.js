(() => {
  'use strict';

  const root = document.documentElement;
  const body = document.body;
  const reduced = () => root.classList.contains('reduce-motion') ||
    window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  function settlePage() {
    body.classList.add('home-polish-ready');
  }

  function decorateChat() {
    const button = document.querySelector('#homeChatSlot .arcade-chat-launcher');
    if (!button || button.dataset.phaseSix === 'true') return;
    const badge = button.querySelector('.arcade-chat-badge');
    button.dataset.phaseSix = 'true';
    button.textContent = '';
    const icon = document.createElement('img');
    icon.src = 'home-chat-icon.svg';
    icon.width = 28;
    icon.height = 28;
    icon.alt = '';
    const copy = document.createElement('span');
    copy.innerHTML = '<strong>Chat</strong><small>Meet the arcade</small>';
    const arrow = document.createElement('b');
    arrow.setAttribute('aria-hidden', 'true');
    arrow.textContent = '›';
    button.append(icon, copy, arrow);
    if (badge) button.append(badge);
  }

  function prepareImages() {
    document.querySelectorAll('.home-continue-art img,.home-discovery-row img').forEach(image => {
      const ready = () => image.dataset.loaded = 'true';
      if (image.complete && image.naturalWidth) ready();
      else image.addEventListener('load', ready, {once:true});
    });
  }

  function prepareCarousels() {
    document.querySelectorAll('.home-continue-track,.home-discovery-row').forEach(track => {
      const update = () => {
        const overflow = track.scrollWidth - track.clientWidth > 3;
        track.classList.toggle('has-overflow', overflow);
        track.classList.toggle('at-start', track.scrollLeft <= 3);
        track.classList.toggle('at-end', track.scrollLeft >= track.scrollWidth - track.clientWidth - 3);
      };
      track.addEventListener('scroll', update, {passive:true});
      window.addEventListener('resize', update, {passive:true});
      requestAnimationFrame(update);
    });
  }

  function prepareReveals() {
    const sections = [...document.querySelectorAll('.home-game-picker,.daily-gift,.home-explore,.public-footer')];
    if (reduced() || !('IntersectionObserver' in window)) {
      sections.forEach(section => section.classList.add('home-section-seen'));
      return;
    }
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('home-section-seen');
        observer.unobserve(entry.target);
      });
    }, {rootMargin:'0px 0px -6% 0px', threshold:.08});
    sections.forEach(section => observer.observe(section));
  }

  function prepareCoinBalance() {
    const balance = document.querySelector('.home-coin-balance');
    const value = document.getElementById('points');
    if (!balance || !value) return;
    let previous = value.textContent;
    new MutationObserver(() => {
      const current = value.textContent;
      if (current === previous) return;
      previous = current;
      if (reduced()) return;
      balance.classList.remove('is-updating');
      void balance.offsetWidth;
      balance.classList.add('is-updating');
      setTimeout(() => balance.classList.remove('is-updating'), 460);
    }).observe(value, {childList:true,subtree:true,characterData:true});
  }

  function prepareTouchFeedback() {
    let start = null;
    let lastHapticAt = -Infinity;
    const pulse = () => {
      const now = performance.now();
      if (now - lastHapticAt < 180) return;
      lastHapticAt = now;
      try {
        // `Arcade` is intentionally exposed as a top-level lexical binding by
        // arcade.js rather than as a window property. Use that public binding
        // so the existing player preference remains the single source of
        // truth for both the web and native shells.
        if (typeof Arcade !== 'undefined' && Arcade.hapticsEnabled()) navigator.vibrate?.(6);
      } catch {}
    };
    body.addEventListener('pointerdown', event => {
      if (!event.target.closest('a,button')) return;
      start = {id:event.pointerId,x:event.clientX,y:event.clientY};
    }, {passive:true});
    body.addEventListener('pointerup', event => {
      if (!start || start.id !== event.pointerId) return;
      const moved = Math.hypot(event.clientX - start.x, event.clientY - start.y);
      start = null;
      if (moved > 10 || !event.target.closest('a,button')) return;
      pulse();
    }, {passive:true});
    body.addEventListener('pointercancel', () => { start = null; }, {passive:true});
    // WebKit can synthesize a click without pointer events for VoiceOver or
    // programmatic activation. Keep the same preference-aware fallback.
    body.addEventListener('click', event => {
      if (event.target.closest('a,button')) pulse();
    }, {passive:true});
  }

  const chatObserver = new MutationObserver(decorateChat);
  chatObserver.observe(document.getElementById('homeChatSlot'), {childList:true,subtree:true});
  decorateChat();
  prepareImages();
  prepareCarousels();
  prepareReveals();
  prepareCoinBalance();
  prepareTouchFeedback();
  settlePage();
  window.addEventListener('pageshow', settlePage);
})();
