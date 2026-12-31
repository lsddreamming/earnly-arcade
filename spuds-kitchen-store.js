// Arcade Coins for the kitchen. The database holds the prices and the balance; this page only asks.
const PENDING = 'spudkitchen.buy', native = Boolean(window.Capacitor?.isNativePlatform?.() || location.protocol === 'capacitor:');
let client = null, user = null, balance = 0, loading = null;
const local = () => Math.max(0, Math.floor(Number(localStorage.getItem('points')) || 0));
/* The account library is only fetched when it is needed, so the kitchen opens fast */
const library = () => window.CrystalSupabase ? Promise.resolve() : new Promise((ok, no) => { const q = document.createElement('script'); q.src = 'crystal-command-vendor.js'; q.onload = ok; q.onerror = no; document.head.append(q); });
async function connect() { await library(); client ||= window.CrystalSupabase.createClient('https://zdwziebtbpuolusztede.supabase.co', 'sb_publishable_wnizO81RYGI9LRO2R0Exgg_53T55AxZ'); const {data} = await client.auth.getSession(), next = data.session?.user; user = next && !next.is_anonymous ? next : null; return user; }
function apply(wallet) { if (!wallet) return; balance = Number(wallet.balance) || 0; try { localStorage.setItem('points', String(balance)); if (wallet.lifetime_earned != null) localStorage.setItem('lifetimePoints', String(Math.max(Number(wallet.lifetime_earned) || 0, Number(localStorage.getItem('lifetimePoints')) || 0))); } catch { /* the server has the real number */ } }
const pending = () => { try { return JSON.parse(localStorage.getItem(PENDING)); } catch { return null; } };
export const store = {
  native, get signedIn() { return !!user; }, arcade:() => user ? balance : local(),
  refresh() { return loading ||= (async () => { try { if (await connect()) { const {data} = await client.from('coin_wallets').select('balance').eq('user_id', user.id).maybeSingle(); if (data) apply(data); } } catch { /* offline: keep cooking */ } })().finally(() => { loading = null; }); },
  async ready(then) { if (Object.keys(localStorage).some(k => k.startsWith('sb-')) || pending()) await this.refresh(); then(); },
  /* The same id is used again if the answer gets lost, so nobody pays twice */
  async spend(pack) {
    if (!navigator.onLine) throw Error('You’re offline. Connect and try again.'); if (!await connect().catch(() => null)) throw Error('Sign in to use your Arcade Coins.');
    const old = pending(), buy = old?.user === user.id && old.pack === pack.id ? old : {id:'kitchen-' + crypto.randomUUID(), pack:pack.id, user:user.id}; localStorage.setItem(PENDING, JSON.stringify(buy));
    const {data, error} = await client.rpc('spend_kitchen_energy', {p_event_id:buy.id, p_pack:pack.id});
    if (error) { if (/Not enough|Invalid|unavailable/i.test(error.message)) localStorage.removeItem(PENDING); throw Error(/Not enough/i.test(error.message) ? 'You don’t have enough Arcade Coins. Nothing was spent.' : /unavailable/i.test(error.message) ? 'Open your Account page once to set up your coins.' : 'Couldn’t reach the coin server. Try again, and you won’t be charged twice.'); }
    apply(data.wallet); return {id:buy.id, energy:data.energy};
  },
  /* A purchase that was paid for but never reached the kitchen */
  async unfinished() { const buy = pending(); if (!buy || !user || buy.user !== user.id) return null; const {data, error} = await client.from('coin_spends').select('client_event_id,amount').eq('user_id', user.id).eq('client_event_id', buy.id).maybeSingle(); if (error) return null; if (!data) { localStorage.removeItem(PENDING); return null; } return {id:buy.id, energy:data.amount === 500 ? 400 : 100}; },
  done(id) { if (pending()?.id === id) localStorage.removeItem(PENDING); },
  async watchAd() { try { if (!window.EarnlyNativeAds) await import('./native-ads.js'); const r = await window.EarnlyNativeAds.showRewarded('extraPlays'); return r?.earned === true && r.placement === 'extraPlays'; } catch { return false; } },
  shop() { location.assign('avatars.html#coin-shop'); }, leave() { location.assign('games.html'); },
  footer() { const n = document.createElement('div'); n.innerHTML = '<nav class="site" aria-label="Site information"><a href="index.html">Home</a><a href="games.html">Games</a><a href="about.html">About</a><a href="game-guides.html">Game Guides</a><a href="support.html">Help &amp; Contact</a><a href="privacy.html">Privacy</a><a href="terms.html">Terms</a></nav>'; return n.firstChild; }
};
