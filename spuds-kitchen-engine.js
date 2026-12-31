// Rules only: no screen, no storage, so tests can play thousands of turns.
export const W = 7, H = 9, SIZE = W * H;
export const FOOD = [
  'Coffee cherry|Roasted beans|Ground coffee|Ristretto|Espresso|Cortado|Flat white|Honey latte|Mocha cloud|Affogato',
  'Wheat ear|Flour sack|Soft dough|Dinner roll|Milk bun|Olive loaf|Baguette|Brioche knot|Braided challah|Harvest crown',
  'Butter curl|Pastry sheet|Sugar twist|Berry pocket|Palmier|Croissant|Almond crescent|Pistachio swirl|Pear tart|Bakery basket',
  'Apple slice|Apple fan|Pressed juice|Cinnamon cider|Berry fizz|Peach nectar|Orchard punch|Apple ice|Sparkling carafe|Harvest pitcher'
].map(line => line.split('|'));
export const CRATE = ['Coffee crate', 'Bread crate', 'Pastry crate', 'Orchard crate'];
export const COIN = [1, 3, 8, 20, 48], BOLT = [2, 5, 12, 30];
export const MAX_ENERGY = 100, REGEN = 90000, SNACK = 20, SNACK_WAIT = 4 * 3600e3;
const top = {f:10, g:6, c:5, e:4};
/* Cupboards: which cells open at which chef level. */
export const ZONES = [[2, 2, 0, 3], [3, 2, 4, 6], [4, 7, 0, 2], [5, 7, 3, 6], [6, 1, 0, 2], [7, 1, 3, 6], [8, 8, 0, 3], [9, 8, 4, 6], [11, 0, 0, 2], [13, 0, 3, 6]]
  .map(([level, row, from, to]) => ({level, cells:Array.from({length:to - from + 1}, (_, i) => row * W + from + i)}));
export const GOALS = [
  {id:'merge', text:'Merge items', need:50, energy:15}, {id:'serve', text:'Serve customers', need:6, energy:20},
  {id:'spend', text:'Use energy', need:80, coins:40}, {id:'build', text:'Fix up the café', need:1, energy:15}
];
export const GIFTS = [{energy:25}, {coins:40}, {item:'e3'}, {energy:50}, {coins:120}, {item:'c4'}, {energy:100}];
/* Prices match the coin packs already sold in the Arcade shop: 500 Arcade Coins cost $0.99. */
export const REFILLS = [{id:'full', energy:100, arcade:150}, {id:'big', energy:400, arcade:500}];
export const AD_ENERGY = 25;
const PERKS = [['Opens your pantry', q => q.shelves += 2], ['Orders pay 10% more', q => q.coins += .1], ['Luckier crates', q => q.luck += .06], ['One more customer', q => q.guests++], ['Holds 120 energy', q => q.max = 120], ['Snack gives 30 energy', q => q.snack = 30], ['Orders pay 10% more', q => q.coins += .1],
  ['One more pantry shelf', q => q.shelves++], ['Even luckier crates', q => q.luck += .07], ['VIPs visit more often', q => q.vip = 6], ['Earn 10% more stars', q => q.stars += .1], ['Holds 150 energy', q => q.max = 150], ['One more pantry shelf', q => q.shelves++], ['Orders pay 20% more', q => q.coins += .2]];
export const BUILDS = [
  ['Sweep the plaza', 12], ['Café walls', 28], ['Striped awning', 45], ['Tables and chairs', 65], ['Street lamps', 90], ['Apple tree', 125],
  ['Fruit stand', 170], ['Flower beds', 220], ['Bread oven', 290], ['Party lights', 370], ['Fountain', 470], ['Coffee cart', 590], ['Balcony', 740], ['Giant croissant sign', 950]
].map(([name, cost], i) => ({name, cost, perk:PERKS[i][0]}));
/* What the café has earned so far. Every upgrade makes the kitchen better. */
export function perks(s) { const q = {shelves:s.extra || 0, coins:1, stars:1, luck:0, guests:0, max:MAX_ENERGY, snack:SNACK, vip:9}; for (let i = 0; i < s.built; i++) PERKS[i][1](q); return q; }

export const kind = k => k[0], tier = k => k[0] === 'f' || k[0] === 'g' ? +k.slice(2) : +k.slice(1), chain = k => +k[1];
export const make = (type, a, b) => type === 'f' || type === 'g' ? type + a + b : type + a;
export const next = k => tier(k) >= top[kind(k)] ? null : kind(k) === 'f' || kind(k) === 'g' ? kind(k) + k[1] + (tier(k) + 1) : kind(k) + (tier(k) + 1);
export const label = k => kind(k) === 'f' ? FOOD[chain(k)][tier(k) - 1] : kind(k) === 'g' ? (tier(k) === 1 ? CRATE[chain(k)].replace('crate', 'planks') : tier(k) === 2 ? CRATE[chain(k)].replace('crate', 'box') : CRATE[chain(k)]) : kind(k) === 'c' ? 'Coins' : 'Energy';
export const produces = k => kind(k) === 'g' && tier(k) > 2;
export const xpNeed = level => Math.round(16 + level * 13 + level * level * 1.4);
export const worth = k => kind(k) === 'f' ? Math.max(tier(k) > 2 ? 1 : 0, Math.floor(2 ** (tier(k) - 1) * .45)) : kind(k) === 'g' ? tier(k) * 2 : 0;
export const zoneOf = i => ZONES.find(z => z.cells.includes(i));
export const isOpen = (s, i) => !(zoneOf(i)?.level > s.level);
const DROPS = {3:[.86, .14], 4:[.7, .23, .07], 5:[.52, .3, .13, .05], 6:[.38, .3, .19, .09, .04]};

export function create(now = 0, random = Math.random) {
  const s = {v:2, level:1, xp:0, coins:0, energy:MAX_ENERGY, tick:now, board:Array(SIZE).fill(null), orders:[], seen:{}, inbox:[], built:0, day:'', goals:{}, claimed:{}, gift:0, giftDay:'', snack:0, stats:{merges:0, served:0}, nextId:1};
  const put = (row, col, k, w) => { s.board[row * W + col] = w ? {k, w} : {k}; };
  put(4, 3, 'g03'); put(5, 1, 'f01'); put(5, 2, 'f01'); put(4, 1, 'f02', 1); put(3, 3, 'f03', 1);
  put(3, 0, 'g11', 2); put(3, 1, 'f12', 1); put(3, 5, 'g12', 1); put(4, 5, 'g12'); put(3, 6, 'f11', 2);
  put(4, 0, 'c1', 1); put(4, 6, 'f12', 2); put(6, 0, 'f02', 2); put(6, 1, 'e1', 1); put(6, 5, 'f11', 1); put(6, 6, 'c2', 2);
  // Cupboards hold wrapped things. The same for everybody, so nobody starts unlucky.
  let seed = 7; const roll = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (const zone of ZONES) for (const i of zone.cells) {
    const r = roll(), c = zone.level < 4 ? Math.floor(roll() * 2) : zone.level < 8 ? Math.floor(roll() * 3) : Math.floor(roll() * 4), l = Math.min(7, 1 + Math.floor(roll() * (1.6 + zone.level * .45)));
    s.board[i] = {k:r < .62 ? 'f' + c + l : r < .78 ? 'g' + c + (1 + Math.floor(roll() * 2)) : r < .9 ? 'c' + (1 + Math.floor(roll() * 3)) : 'e' + (1 + Math.floor(roll() * 2)), w:roll() < .5 ? 1 : 2};
  }
  s.orders = [{id:s.nextId++, who:0, need:['f02'], coins:8, xp:9}, {id:s.nextId++, who:1, need:['f03'], coins:12, xp:12}];
  for (const cell of s.board) if (cell && !cell.w) s.seen[cell.k] = 1;
  return s;
}
export function regen(s, now) {
  const MAX_ENERGY = perks(s).max;
  if (s.energy >= MAX_ENERGY) { s.tick = now; return s; }
  const n = Math.floor((now - s.tick) / REGEN);
  if (n > 0) { s.energy = Math.min(MAX_ENERGY, s.energy + n); s.tick = s.energy >= MAX_ENERGY ? now : s.tick + n * REGEN; }
  return s;
}
export const free = (s, i) => isOpen(s, i) && !s.board[i];
export const empties = s => s.board.map((_, i) => i).filter(i => free(s, i));
export const near = (s, from) => empties(s).sort((a, b) => dist(a, from) - dist(b, from))[0] ?? -1;
const dist = (a, b) => Math.hypot(a % W - b % W, (a / W | 0) - (b / W | 0)) + (a > b ? .01 : 0);
const count = (s, id, n = 1) => { s.goals[id] = (s.goals[id] || 0) + n; };

export function tap(s, i, random = Math.random) {
  const cell = s.board[i];
  if (!cell || cell.w || !produces(cell.k)) return {error:'none'};
  if (s.energy < 1) return {error:'energy'};
  const to = near(s, i); if (to < 0) return {error:'full'};
  const odds = DROPS[tier(cell.k)]; let r = random(), l = 1; if (random() < perks(s).luck) r = Math.max(r, odds[0] + .001); for (const o of odds) { if (r < o) break; r -= o; l++; }
  const k = make('f', chain(cell.k), Math.min(l, odds.length));
  s.energy--; count(s, 'spend'); s.board[to] = {k}; const fresh = !s.seen[k]; s.seen[k] = 1;
  return {to, k, fresh, lucky:l > 2};
}
export const canMerge = (s, a, b) => { const x = s.board[a], y = s.board[b]; return a !== b && !!x && !!y && !x.w && y.w !== 2 && isOpen(s, b) && x.k === y.k && !!next(x.k); };
export function drop(s, a, b, random = Math.random) {
  const x = s.board[a], y = s.board[b];
  if (a === b || !x || x.w || !isOpen(s, b)) return {back:1};
  if (canMerge(s, a, b)) {
    const k = next(x.k); s.board[a] = null; s.board[b] = {k}; s.stats.merges++; count(s, 'merge');
    const opened = []; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const c = b % W + dx, r = (b / W | 0) + dy, i = r * W + c; if (c < 0 || c >= W || r < 0 || r >= H || !isOpen(s, i)) continue; if (s.board[i]?.w === 2) { s.board[i].w = 1; opened.push(i); } }
    let bonus = null; const chance = kind(k) === 'f' ? .05 + tier(k) * .025 : 0;
    if (random() < chance) { const to = near(s, b); if (to >= 0) { const q = random() < .6 ? 'c' + Math.min(3, 1 + (tier(k) > 4) + (tier(k) > 7)) : 'e' + Math.min(3, 1 + (tier(k) > 5)); s.board[to] = {k:q}; bonus = {to, k:q}; } }
    const fresh = !s.seen[k]; s.seen[k] = 1; return {merged:k, opened, bonus, fresh, freed:!!y.w};
  }
  if (!y) { s.board[b] = x; s.board[a] = null; return {moved:1}; }
  if (y.w) return {back:1};
  s.board[a] = y; s.board[b] = x; return {swapped:1};
}
export function collect(s, i) {
  const cell = s.board[i]; if (!cell || cell.w) return null;
  const t = kind(cell.k); if (t !== 'c' && t !== 'e') return null;
  const n = (t === 'c' ? COIN : BOLT)[tier(cell.k) - 1]; if (t === 'c') s.coins += n; else s.energy += n; s.board[i] = null; return {type:t, n};
}
export function sell(s, i) {
  const cell = s.board[i]; if (!cell || cell.w || kind(cell.k) === 'c' || kind(cell.k) === 'e') return null;
  // Never let someone throw away the only crate of its kind.
  if (produces(cell.k) && s.board.filter((c, j) => c && !c.w && isOpen(s, j) && produces(c.k) && chain(c.k) === chain(cell.k)).length < 2) return {error:'last'};
  const n = worth(cell.k); s.coins += n; s.board[i] = null; return {n};
}
export const crates = s => [...new Set([...s.board.filter((c, i) => c && !c.w && isOpen(s, i) && produces(c.k)).map(c => chain(c.k)), ...s.inbox.filter(produces).map(chain)])];
export function find(s, need) {
  const used = [];
  for (const k of need) { const i = s.board.findIndex((c, j) => c && !c.w && c.k === k && !used.includes(j) && isOpen(s, j)); used.push(i); }
  return used;
}
export const ready = (s, order) => find(s, order.need).every(i => i >= 0);
export function refillOrders(s, random = Math.random) {
  const lift = perks(s), want = (s.level < 2 ? 2 : s.level < 5 ? 3 : 4) + lift.guests, added = [], have = crates(s); let tries = 0; if (!have.length) return added;
  while (s.orders.length < want) {
    const big = Math.min(10, 3 + Math.floor(s.level * .5)), budget = 10 + s.level * 9, n = random() < .62 || s.level < 3 ? 1 : random() < .75 ? 2 : 3, need = []; let taps = 0;
    for (let j = 0; j < n; j++) { const c = have[Math.floor(random() * have.length)]; let l = Math.max(2, big - Math.floor(random() * random() * 5) - j); while (l > 2 && taps + 2 ** (l - 1) > budget) l--; if (need.includes('f' + c + l)) continue; taps += 2 ** (l - 1); need.push('f' + c + l); }
    if (s.orders.some(o => o.need.join() === need.join()) && tries++ < 12) continue;
    const busy = s.orders.map(o => o.who); let who; do who = Math.floor(random() * 6); while (busy.includes(who));
    const o = {id:s.nextId++, who, need, coins:Math.round((taps * 1.35 + 5) * lift.coins), xp:Math.round((taps * .85 + 5) * lift.stars)}; if (s.level > 2 && s.stats.served >= (s.vipAt || 6) && !s.orders.some(o => o.vip)) { o.vip = 1; o.coins = Math.round(o.coins * 2.5); o.xp = Math.round(o.xp * 1.6); o.gift = ['e3', 'c3', 'c4', 'e3'][Math.floor(random() * 4)]; s.vipAt = s.stats.served + lift.vip; } if (!o.vip && random() < .12) o.energy = 8 + Math.min(12, s.level); s.orders.push(o); added.push(o.id);
  }
  return added;
}
export function serve(s, id) {
  const at = s.orders.findIndex(o => o.id === id), o = s.orders[at]; if (!o) return null;
  const from = find(s, o.need); if (from.some(i => i < 0)) return null;
  for (const i of from) s.board[i] = null; s.orders.splice(at, 1); s.coins += o.coins; s.xp += o.xp; s.energy += o.energy || 0; s.stats.served++; if (o.gift) s.inbox.push(o.gift); count(s, 'serve');
  return {order:o, from};
}
export function levelUp(s) {
  if (s.xp < xpNeed(s.level)) return null;
  s.xp -= xpNeed(s.level); s.level++; const gifts = [];
  if (s.level === 2) gifts.push('g13'); if (s.level === 4) gifts.push('g23'); if (s.level === 7) gifts.push('g33'); if (s.level > 7 && s.level % 3 === 0) gifts.push('g' + s.level % 4 + 2);
  s.inbox.push(...gifts); s.energy += 25; s.coins += 10 + s.level * 4;
  return {level:s.level, energy:25, coins:10 + s.level * 4, gifts, zone:ZONES.find(z => z.level === s.level)};
}
export function openGift(s) { const to = empties(s)[0]; if (!s.inbox.length || to === undefined) return null; const middle = near(s, 4 * W + 3), k = s.inbox.shift(); s.board[middle] = {k}; s.seen[k] = 1; return {to:middle, k}; }
export function build(s) { const b = BUILDS[s.built]; if (!b || s.coins < b.cost) return null; s.coins -= b.cost; s.built++; const xp = Math.round(b.cost * .35 + 6); s.xp += xp; count(s, 'build'); return {b, xp}; }
export function newDay(s, day) { if (s.day === day) return false; s.day = day; s.goals = {}; s.claimed = {}; return true; }
export function claimGoal(s, id) { const g = GOALS.find(g => g.id === id); if (!g || s.claimed[id] || (s.goals[id] || 0) < g.need) return null; s.claimed[id] = 1; s.energy += g.energy || 0; s.coins += g.coins || 0; return g; }
export function dailyGift(s, day) { if (s.giftDay === day) return null; const g = GIFTS[s.gift % 7]; s.giftDay = day; s.gift++; s.energy += g.energy || 0; s.coins += g.coins || 0; if (g.item) s.inbox.push(g.item); return g; }
export function snack(s, now) { if (now < s.snack) return null; s.snack = now + SNACK_WAIT; const n = perks(s).snack; s.energy += n; return n; }
/* The pantry: park food you want to keep, off the board */
export const shelfCost = s => [60, 150, 320, 650][s.extra || 0] || 0;
export function store(s, i) { const c = s.board[i]; s.pantry ||= []; if (!c || c.w || !isOpen(s, i)) return {error:'none'}; if (produces(c.k) && s.board.filter((q, j) => q && !q.w && isOpen(s, j) && produces(q.k) && chain(q.k) === chain(c.k)).length < 2) return {error:'last'}; if (s.pantry.length >= perks(s).shelves) return {error:'full'}; s.pantry.push(c.k); s.board[i] = null; return {k:c.k}; }
export function take(s, n) { const to = near(s, 4 * W + 3); if (to < 0) return {error:'full'}; const [k] = s.pantry.splice(n, 1); if (!k) return {error:'none'}; s.board[to] = {k}; return {to, k}; }
export function buyShelf(s) { const c = shelfCost(s); if (!c || s.coins < c || !s.built) return false; s.coins -= c; s.extra = (s.extra || 0) + 1; return true; }
/* Two matching free things, or a free one and a wrapped one: what the wiggle hint points at. */
export function hint(s) { const at = {}; let best = null; s.board.forEach((c, i) => { if (!c || c.w === 2 || !isOpen(s, i) || !next(c.k)) return; const o = at[c.k]; if (o !== undefined && !(s.board[o].w && c.w)) { const p = s.board[o].w ? [i, o] : [o, i]; if (!best || tier(c.k) > tier(s.board[best[0]].k)) best = p; } if (o === undefined || s.board[o].w) at[c.k] = i; }); return best; }
