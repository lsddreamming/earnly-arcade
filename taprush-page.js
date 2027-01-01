const TapRushPage = (() => {
  'use strict';

  const game = 'tapRush';
  const podium = document.getElementById('rushPodium');
  const ranks = document.getElementById('rushRanks');
  const worldState = document.getElementById('rushWorldState');
  const rankLabel = document.getElementById('rushRank');
  const goal = document.getElementById('rushRankGoal');
  const personal = document.getElementById('rushPersonalBest');
  const bestLabel = document.getElementById('rushBestLabel');
  const places = ['Gold', 'Silver', 'Bronze'];
  let entries = [];
  let currentIdentity = null;
  let submittedStanding = null;
  let lastRun = null;
  let runOwner;
  let loadVersion = 0;
  let identityVersion = 0;
  let boardAvailable = false;

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function formatHits(score) {
    return score.toLocaleString() + (score === 1 ? ' hit' : ' hits');
  }

  function matchingName(entry, username) {
    return !!username && entry.username.toLowerCase() === username.toLowerCase();
  }

  function avatar(entry) {
    const node = element('span', 'rush-avatar', entry.avatar || '🎮');
    node.setAttribute('aria-hidden', 'true');
    if (/^cosmetic-[a-z0-9-]+[.]svg$/.test(entry.avatarUrl || '') && entry.avatarUrl !== 'cosmetic-cyber-starter.svg') {
      const image = document.createElement('img');
      image.alt = '';
      image.loading = 'lazy';
      image.src = entry.avatarUrl;
      image.addEventListener('error', () => image.remove(), { once:true });
      node.append(image);
    }
    return node;
  }

  function row(entry, medal) {
    const node = element('li');
    const mine = matchingName(entry, currentIdentity?.username);
    if (mine) node.setAttribute('aria-current', 'true');
    node.append(
      element('span', 'rush-place', medal || '#' + entry.rank),
      avatar(entry),
      element('strong', 'rush-player', '@' + entry.username + (mine ? ' · You' : '')),
      element('span', 'rush-score', formatHits(entry.score))
    );
    return node;
  }

  function personalStanding() {
    const ranked = entries.find(entry => matchingName(entry, currentIdentity?.username));
    if (ranked && (!submittedStanding || ranked.score >= submittedStanding.score)) return ranked;
    return submittedStanding;
  }

  function renderLobby() {
    const standing = personalStanding();
    const deviceBest = Arcade.best(game).value;
    const signedIn = !!currentIdentity?.id;
    const best = signedIn ? standing?.score : deviceBest;
    bestLabel.textContent = signedIn ? 'Personal best' : 'Best on this device';
    personal.textContent = best ? formatHits(best) : '—';
    podium.replaceChildren(...entries.slice(0, 3).map((entry, index) => row(entry, places[index])));
    ranks.replaceChildren(...entries.map(entry => row(entry)));

    rankLabel.textContent = standing ? 'Your world rank · #' + standing.rank : 'Your world rank';
    if (!boardAvailable && !standing) {
      goal.textContent = 'Rank will appear when world scores load.';
      return;
    }
    if (!signedIn) {
      goal.textContent = 'Sign in to put your next run on the world board.';
      return;
    }
    const targets = [];
    if (standing?.rank === 1) targets.push('You’re in first place.');
    else if (standing) {
      const ahead = entries.find(entry => entry.rank === standing.rank - 1);
      if (ahead) targets.push('Reach ' + formatHits(ahead.score + 1) + ' to pass #' + ahead.rank + '.');
      else if (standing.rank > entries.length && entries.length) {
        targets.push('Reach ' + formatHits(entries.at(-1).score + 1) + ' to beat the last listed score.');
      }
    }
    const third = entries[2];
    if (standing?.rank <= 3) targets.push('You’re on the podium.');
    else if (third) {
      const gap = Math.max(0, third.score + 1 - (standing?.score || 0));
      targets.push(standing && gap ? formatHits(gap) + ' to break into the top three.' : 'Top three target: ' + formatHits(third.score + 1) + '.');
    }
    goal.textContent = targets.join(' ') || 'Finish a ranked run to claim a spot.';
  }

  function readOwner() {
    return Promise.resolve().then(() => window.EarnlyCloud.session())
      .then(session => session?.user?.id || null, () => undefined);
  }

  async function loadWorld() {
    const version = ++loadVersion;
    try {
      const data = await window.EarnlyCloud.leaderboard(game, 50);
      if (version !== loadVersion) return;
      entries = (Array.isArray(data?.entries) ? data.entries : []).filter(entry =>
        typeof entry?.username === 'string' && entry.username &&
        Number.isSafeInteger(entry.rank) && entry.rank > 0 &&
        Number.isSafeInteger(entry.score) && entry.score > 0);
      boardAvailable = true;
      worldState.textContent = entries.length ? '' : 'No world scores yet.';
    } catch {
      if (version !== loadVersion) return;
      if (!boardAvailable) worldState.textContent = 'World scores unavailable. Try again when you’re online.';
    }
    renderLobby();
  }

  async function loadIdentity() {
    const version = ++identityVersion;
    const id = await readOwner();
    if (version !== identityVersion || id === undefined) return;
    if (currentIdentity?.id !== id) submittedStanding = null;

    let profile;
    if (id) {
      try { profile = await window.EarnlyCloud.profile(); } catch { /* Public scores still work. */ }
    }
    if (version !== identityVersion) return;
    currentIdentity = { id, username:profile?.username || '' };
    renderLobby();
  }

  function beginRun() {
    runOwner = readOwner();
  }

  function resultCard(label, value) {
    const card = element('li', 'rush-result-card');
    card.append(element('span', '', label), element('strong', '', value));
    return card;
  }

  function results({ hits, misses, played, longestStreak, earned, reaction, result, onReplay, onMorePlays }) {
    const owner = runOwner || readOwner();
    const precision = hits + misses ? Math.round(100 * hits / (hits + misses)) + '%' : '—';
    const best = resultCard('Personal best', '—');
    const rank = resultCard('World rank', 'Checking…');
    const cards = element('ul', 'rush-result-cards');
    cards.setAttribute('aria-label', 'Run statistics');
    cards.append(
      resultCard('Accuracy', precision),
      resultCard('Longest streak', String(longestStreak)),
      resultCard('Avg. reaction', reaction === null ? '—' : reaction + ' ms'),
      best, rank, resultCard('Coin runs left', String(Arcade.remaining(game)))
    );
    const comparison = resultCard('Vs. previous run', '—');
    comparison.classList.add('rush-compare');
    comparison.hidden = true;
    cards.append(comparison);
    let modalHost;
    let badge;
    let saveInProgress = false;
    const retry = element('button', 'secondary', 'Retry world score');
    retry.type = 'button';
    retry.hidden = true;
    const namePrompt = element('div', 'rush-name-prompt');

    function celebrate(label) {
      badge.textContent = label;
      badge.classList.add('best');
      if (!modalHost.open || !cards.isConnected) return;
      Arcade.feedback('newBest');
    }

    async function publish(id) {
      if (saveInProgress || !hits || !id) return;
      saveInProgress = true;
      retry.hidden = true;
      namePrompt.replaceChildren();
      rank.lastElementChild.textContent = 'Checking…';
      try {
        const response = await window.EarnlyCloud.submitLeaderboardScore(game, hits, { expectedUserId:id });
        if (await readOwner() !== id) {
          rank.lastElementChild.textContent = 'Account changed';
          return;
        }
        if (response?.skipped === 'username-required') {
          rank.lastElementChild.textContent = 'Choose a username';
          if (window.EarnlyCloud.usernameForm) {
            namePrompt.append(window.EarnlyCloud.usernameForm('Save name & rank this run', () => publish(id)));
          }
          return;
        }
        if (!Number.isSafeInteger(response?.score) || response.score < hits ||
            !Number.isSafeInteger(response.rank) || response.rank < 1 || !response.username) {
          throw new Error('No standing returned');
        }
        if (currentIdentity?.id && currentIdentity.id !== id) return;
        currentIdentity = { id, username:response.username };
        if (!submittedStanding || response.score >= submittedStanding.score) submittedStanding = response;
        best.lastElementChild.textContent = formatHits(response.score);
        rank.lastElementChild.textContent = '#' + response.rank;
        if (response.saved && response.score === hits) celebrate('New personal best');
        await loadWorld();
        const standing = personalStanding();
        if (currentIdentity?.id === id && standing) rank.lastElementChild.textContent = '#' + standing.rank;
      } catch {
        rank.lastElementChild.textContent = 'Unavailable';
        retry.hidden = false;
      } finally {
        saveInProgress = false;
      }
    }

    Arcade.gameResult({
      icon:'🎯', title:'Sprint complete', scoreLabel:'Targets hit', score:hits, coins:earned, game,
      result:{ ...result, newBest:false },
      showLeaderboard:false,
      extra:[
        'Time played: ' + played.toFixed(1) + 's · ' + (hits / Math.max(1, played)).toFixed(1) + ' taps/sec',
        misses ? misses + (misses === 1 ? ' miss · −' : ' misses · −') + (misses * .75).toFixed(2) + 's total'
          : hits ? 'Perfect accuracy · 0 misses' : 'No targets hit yet. Tap the green circle to score next run.'
      ],
      onReplay, onMorePlays,
      render(modal) {
        modalHost = modal;
        modal.classList.add('rush-results');
        badge = modal.querySelector('.result-badge');
        badge.setAttribute('role', 'status');
        modal.querySelector('.result-stats').insertAdjacentElement('afterend', cards);
        cards.insertAdjacentElement('afterend', namePrompt);
        namePrompt.insertAdjacentElement('afterend', retry);
      }
    });

    owner.then(async id => {
      if (id && await readOwner() !== id) {
        rank.lastElementChild.textContent = 'Account changed';
        return;
      }
      if (id !== undefined && lastRun?.id === id) {
        const delta = hits - lastRun.hits;
        comparison.lastElementChild.textContent = delta ? (delta > 0 ? '+' : '−') + formatHits(Math.abs(delta)) : 'Same hits';
        comparison.hidden = false;
      }
      lastRun = id === undefined ? null : { id, hits };
      if (id === null || id === undefined) {
        best.firstElementChild.textContent = 'Best on this device';
        best.lastElementChild.textContent = result.best.value ? formatHits(result.best.value) : '—';
        rank.lastElementChild.textContent = id === null ? 'Sign in' : 'Unavailable';
        if (id === null && result.newBest) celebrate('New best on this device');
      } else if (hits) {
        retry.addEventListener('click', () => publish(id));
        await publish(id);
      } else {
        const standing = currentIdentity?.id === id ? personalStanding() : null;
        best.lastElementChild.textContent = standing ? formatHits(standing.score) : '—';
        rank.lastElementChild.textContent = standing ? '#' + standing.rank : '—';
      }
      renderLobby();
    });
  }

  window.addEventListener('earnly-cloud-auth-change', event => {
    const id = event.detail?.session?.user?.id || null;
    if (currentIdentity?.id !== id) {
      submittedStanding = null;
      currentIdentity = { id, username:'' };
      renderLobby();
    }
    // Avoid making a Supabase request while its auth callback holds the session lock.
    setTimeout(loadIdentity, 0);
  });
  window.addEventListener('earnly-public-profile-updated', loadIdentity);
  window.addEventListener('online', loadWorld);
  document.addEventListener('DOMContentLoaded', () => {
    renderLobby();
    loadIdentity();
    loadWorld();
  }, { once:true });

  return { beginRun, results };
})();
