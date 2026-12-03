window.EarnlyPlayHistory = {
  mark(game) {
    try {
      const key = 'arcadeRecentGames';
      const saved = JSON.parse(localStorage.getItem(key));
      const games = Array.isArray(saved) ? saved.filter(item => typeof item === 'string') : [];
      localStorage.setItem(key, JSON.stringify([...new Set([game, ...games])]));
    } catch { /* Local history is optional. */ }
  }
};
