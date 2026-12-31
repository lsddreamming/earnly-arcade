import * as E from './spuds-kitchen-engine.js?v=2';
import {store} from './spuds-kitchen-store.js?v=2';
const $ = id => document.getElementById(id), {W, H, SIZE} = E;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const fmt = n => Number(n).toLocaleString('en-US'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const KEY = 'spudkitchen.v3', today = () => new Date().toLocaleDateString('en-CA');
let s; try { s = JSON.parse(localStorage.getItem(KEY)); } catch { s = null; }
if (!s || s.v !== 2) { s = E.create(Date.now()); if (localStorage.getItem('earnly.spudsKitchen.v1')) { s.energy += 100; s.coins += 60; s.back = 1; } }
E.regen(s, Date.now()); E.newDay(s, today());
let saveSoon; const save = () => { clearTimeout(saveSoon); saveSoon = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode: play on, unsaved */ } }, 120); };

/* ---------- pictures ---------- */
const pos = (x, y, w, h) => `${w > 1 ? x / (w - 1) * 100 : 0}% ${h > 1 ? y / (h - 1) * 100 : 0}%`;
function pic(k, cls = '') { const e = el('i', 'it ' + cls), t = E.kind(k); if (t === 'f') { e.classList.add('food'); e.style.backgroundPosition = pos(E.tier(k) - 1, E.chain(k), 10, 4); } else { e.classList.add('thing'); e.style.backgroundPosition = t === 'g' ? pos(E.tier(k) - 1, E.chain(k), 6, 6) : pos(E.tier(k) - 1, t === 'c' ? 4 : 5, 6, 6); } return e; }
const icon = name => el('i', 'ic ' + name);
const wrapPic = () => { const e = el('i', 'it thing'); e.style.backgroundPosition = pos(4, 5, 6, 6); return e; };

/* ---------- sound ---------- */
// Soft wooden and bell sounds. Each is short, quiet and low, and quick moves never pile up.
const snd = (() => {
  let A, out, vol = Number(localStorage.getItem('spudkitchen.volume') ?? 1), last = {}, any = 0; const LEVEL = [0, .5, 1], NAME = ['off', 'soft', 'normal'];
  const chain = c => { const g = c.createGain(), f = c.createBiquadFilter(), z = c.createDynamicsCompressor(), r = c.createConvolver(), w = c.createGain(), n = c.sampleRate * .7 | 0, b = c.createBuffer(2, n, c.sampleRate); f.type = 'lowpass'; f.frequency.value = 2600; f.Q.value = .3; z.threshold.value = -20; z.ratio.value = 6; for (let q = 0; q < 2; q++) { const d = b.getChannelData(q); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3.5; } r.buffer = b; w.gain.value = .13; g.connect(f); f.connect(z); f.connect(r); r.connect(w); w.connect(z); z.connect(c.destination); return g; };
  const go = () => { if (!vol) return false; if (!A) try { A = new (window.AudioContext || window.webkitAudioContext)(); out = chain(A); } catch { return false; } out.gain.value = .5 * LEVEL[vol]; if (A.state === 'suspended') A.resume(); return true; };
  const tone = (c, o, f, t, d, v, to = f) => { const q = c.createOscillator(), g = c.createGain(), at = c.currentTime + t; q.frequency.setValueAtTime(f, at); q.frequency.exponentialRampToValueAtTime(to, at + d * .6); g.gain.setValueAtTime(.0001, at); g.gain.linearRampToValueAtTime(v, at + .012); g.gain.exponentialRampToValueAtTime(.0001, at + d); q.connect(g); g.connect(o); q.start(at); q.stop(at + d + .02); };
  const bar = (c, o, f, t, v) => { tone(c, o, f, t, .42, v); tone(c, o, f * 3.93, t, .07, v * .16); }, scale = i => 261.6 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 16, 19][Math.min(9, i)] / 12), wob = () => 1 + (Math.random() - .5) * .03;
  const S = {pop:[110, (c, o) => tone(c, o, 210 * wob(), 0, .09, .2, 330)], merge:[80, (c, o, l = 0) => { bar(c, o, scale(l) * wob(), 0, .3); bar(c, o, scale(l) * 1.5, .07, .16); }], put:[90, (c, o) => tone(c, o, 150, 0, .07, .13, 105)], no:[250, (c, o) => { tone(c, o, 165, 0, .1, .2, 140); tone(c, o, 140, .1, .12, .18, 118); }], ready:[500, (c, o) => { bar(c, o, 523, 0, .15); bar(c, o, 659, .1, .15); }], coin:[160, (c, o) => { bar(c, o, 659, 0, .14); bar(c, o, 880, .06, .1); }], serve:[200, (c, o) => { for (const [i, q] of [0, 4, 7].entries()) bar(c, o, 392 * 2 ** (q / 12), i * .085, .22); }], level:[600, (c, o) => { for (const [i, q] of [0, 4, 7, 12].entries()) bar(c, o, 330 * 2 ** (q / 12), i * .13, .26); }], open:[300, (c, o) => { tone(c, o, 120, 0, .22, .24, 90); bar(c, o, 392, .2, .16); }], build:[500, (c, o) => { for (let i = 0; i < 3; i++) tone(c, o, 160 + i * 14, i * .15, .08, .26, 95); bar(c, o, 392, .5, .2); bar(c, o, 523, .62, .2); }]};
  return {S, chain, play(name, x) { const q = S[name], now = performance.now(); if (!q || now - (last[name] || 0) < q[0] || now - any < 45 || !go()) return; last[name] = any = now; q[1](A, out, x); }, get name() { return NAME[vol]; }, next() { vol = (vol + 2) % 3; localStorage.setItem('spudkitchen.volume', vol); any = 0; last = {}; this.play('merge', 2); }}; })();

/* ---------- layout ---------- */
let C = 50; const board = $('board'), fx = $('fx');
function fit() { const h = innerHeight, w = Math.min(innerWidth, 560), safe = parseFloat(getComputedStyle($('counter')).paddingTop) - 52 || 0, top = safe + Math.max(142, Math.min(236, h * .248)); $('counter').style.minHeight = top + 'px'; C = Math.max(30, Math.floor(Math.min((w - 16) / W, (h - top - 20 - ($('foot').offsetHeight || 72)) / H))); document.documentElement.style.setProperty('--c', C + 'px'); draw(); teach(); }
const xy = i => [i % W * C, (i / W | 0) * C], place = (e, i) => { const [x, y] = xy(i); e.style.transform = `translate(${x}px,${y}px)`; };

/* ---------- board ---------- */
const tiles = Array(SIZE).fill(null); let sel = -1, hintAt = null, hand = null;
const wanted = () => new Set(s.orders.flatMap(o => o.need)), saved = () => new Set([...s.orders].sort((a, b) => E.ready(s, b) - E.ready(s, a)).flatMap(o => E.find(s, o.need)));
function tile(i) {
  const c = s.board[i], e = el('div', 'tile'); e.setAttribute('role', 'gridcell'); place(e, i);
  if (c.w === 2) { e.append(wrapPic()); e.classList.add('w2'); } else { if (c.w === 1) { e.classList.add('w1'); e.append(el('u', 'tray')); } e.append(pic(c.k)); if (c.w === 1) e.append(el('s', 'plus')); } if (!c.w && E.produces(c.k)) e.classList.add('gen');
  e.setAttribute('aria-label', c.w === 2 ? 'Wrapped package' : (c.w ? 'Wrapped ' : '') + E.label(c.k)); return e;
}
function put(i) { tiles[i]?.remove(); tiles[i] = null; if (s.board[i] && E.isOpen(s, i)) { tiles[i] = tile(i); board.append(tiles[i]); } return tiles[i]; }
function draw() { board.replaceChildren(); tiles.fill(null); for (let i = 0; i < SIZE; i++) put(i); for (const z of E.ZONES) if (z.level > s.level) board.append(cupboard(z)); marks(); }
function cupboard(z) {
  const n = z.cells.length, next = z.level === s.level + 1, e = el('div', 'zone d' + n + (next ? ' next' : '')), [x, y] = xy(z.cells[0]); e.style.cssText = `left:${x}px;top:${y}px;width:${n * C}px;height:${C}px`; e.dataset.level = z.level;
  const b = el('b'); b.append(el('i', 'lock'), 'Level ' + z.level); e.append(b); if (next) { const m = el('div', 'to'), u = el('u'); m.append(u); b.append(m); } return e;
}
function marks() {
  const want = saved(); const loose = new Set(s.board.filter((c, i) => c && !c.w && E.isOpen(s, i) && E.next(c.k)).map(c => c.k));
  tiles.forEach((t, i) => { if (!t) return; const c = s.board[i]; t.classList.toggle('can', c.w === 1 && loose.has(c.k)); t.classList.toggle('want', !c.w && want.has(i)); t.classList.toggle('sel', i === sel); });
  info();
}
function info() {
  const c = sel >= 0 ? s.board[sel] : null, sell = $('sell'); sell.hidden = true; $('iName').textContent = '';
  if (!c) { $('iText').textContent = s.stats.merges < 4 ? 'Drag two of the same together to merge.' : 'Tap a crate for food. Merge pairs to clear spots.'; return; }
  if (c.w === 2) { $('iName').textContent = 'Closed package'; $('iText').textContent = 'Merge two things right next to it and it opens.'; return; }
  const n = E.next(c.k); $('iName').textContent = E.label(c.k) + ' · Lv ' + E.tier(c.k);
  if (c.w) { $('iText').textContent = 'Stuck! Drop another ' + E.label(c.k).toLowerCase() + ' on it to free the spot.'; return; }
  const t = E.kind(c.k); $('iText').textContent = t === 'c' ? 'Tap again to collect ' + E.COIN[E.tier(c.k) - 1] + ' coins.' : t === 'e' ? 'Tap again to collect ' + E.BOLT[E.tier(c.k) - 1] + ' energy.' : E.produces(c.k) ? n ? 'Tap for food. Merge two to upgrade.' : 'Tap for food. Fully upgraded!' : n ? 'Merge two to make ' + E.label(n).toLowerCase() + '.' : 'Top level!';
  if (t === 'f' || t === 'g') { sell.hidden = false; const n = E.worth(c.k); sell.replaceChildren(...(n ? ['Sell', el('br'), icon('coin'), ' ' + n] : ['Clear'])); }
}
$('sell').onclick = () => { const i = sel, r = E.sell(s, i); if (!r) return; if (r.error) return toast('Keep this one! It’s your only ' + E.label(s.board[i].k).toLowerCase() + '.'); snd.play('coin'); puff(i, 6, '#ffd84d'); sel = -1; put(i); marks(); hud(); save(); };

/* ---------- little effects ---------- */
const mid = i => { const [x, y] = xy(i); return [x + C / 2, y + C / 2]; };
function puff(i, n = 10, color = '#fff') { if (calm) return; const [x, y] = mid(i); const ring = el('span', 'ring'); fx.append(ring); ring.animate([{transform:`translate(${x}px,${y}px) scale(.3)`, opacity:1}, {transform:`translate(${x}px,${y}px) scale(${C / 26})`, opacity:0}], {duration:380, easing:'ease-out'}).onfinish = () => ring.remove(); for (let q = 0; q < n; q++) { const st = q % 3 === 0, p = el('span', st ? 'p ic star' : 'p'), a = q / n * 6.28 + Math.random() * .5, r = C * (.55 + Math.random() * .55), z = st ? 13 + Math.random() * 9 : 4 + Math.random() * 6; p.style.width = p.style.height = z + 'px'; p.style.margin = `${-z / 2}px`; if (!st) p.style.backgroundColor = color; fx.append(p); p.animate([{transform:`translate(${x}px,${y}px) scale(1.1)`, opacity:1}, {transform:`translate(${x + Math.cos(a) * r}px,${y + Math.sin(a) * r}px) scale(.2)`, opacity:0}], {duration:420 + Math.random() * 260, easing:'cubic-bezier(.1,.7,.4,1)'}).onfinish = () => p.remove(); } }
function word(i, text) { const [x, y] = mid(i), w = el('div', 'word', text); fx.append(w); const half = w.offsetWidth / 2, cx = Math.max(half, Math.min(W * C - half, x)); w.animate([{transform:`translate(${cx - half}px,${y - 14}px) scale(.4)`, opacity:0}, {transform:`translate(${cx - half}px,${y - 34}px) scale(1.12)`, opacity:1, offset:.25}, {transform:`translate(${cx - half}px,${y - 38}px) scale(1)`, opacity:1, offset:.7}, {transform:`translate(${cx - half}px,${y - 58}px) scale(1)`, opacity:0}], {duration:950, easing:'ease-out'}).onfinish = () => w.remove(); }
const bounce = e => e?.querySelector('.it')?.animate([{transform:'scale(.45)', filter:'brightness(2.2)'}, {transform:'scale(1.28)', filter:'brightness(1.5)'}, {transform:'scale(.92)', filter:'brightness(1)'}, {transform:'scale(1)'}], {duration:400, easing:'ease-out'});
function fly(node, from, to, size, then, delay = 0) { const a = from.getBoundingClientRect(), b = to.getBoundingClientRect(), x0 = a.left + a.width / 2 - size / 2, y0 = a.top + a.height / 2 - size / 2, x1 = b.left + b.width / 2 - size / 2, y1 = b.top + b.height / 2 - size / 2; node.classList.add('fly'); node.style.width = node.style.height = size + 'px'; document.body.append(node); node.animate([{transform:`translate(${x0}px,${y0}px) scale(1)`}, {transform:`translate(${(x0 + x1) / 2 + 26}px,${Math.min(y0, y1) - 34}px) scale(1.25)`, offset:.45}, {transform:`translate(${x1}px,${y1}px) scale(.6)`}], {duration:calm ? 1 : 560, delay, easing:'ease-in-out', fill:'both'}).onfinish = () => { node.remove(); then?.(); }; }
const rain = (type, from, n = 5) => { const to = {coin:$('cash'), bolt:$('energy'), star:$('lvl')}[type]; for (let q = 0; q < n; q++) fly(icon(type), from, to.querySelector('.ic') || to, 32, q === n - 1 ? () => { hud(); to.animate([{scale:1}, {scale:1.16}, {scale:1}], 240); } : null, q * 65); };
function toast(t) { document.querySelector('.toast')?.remove(); const e = el('div', 'toast', t); e.setAttribute('role', 'status'); document.body.append(e); setTimeout(() => e.remove(), 1700); }

/* ---------- taps and drags ---------- */
let marked = false; const mark = () => { if (!marked) { marked = true; window.EarnlyPlayHistory?.mark('spudsKitchen'); } };
let drag = null, idle; const cellAt = e => { const r = board.getBoundingClientRect(), x = Math.floor((e.clientX - r.left) / C), y = Math.floor((e.clientY - r.top) / C); return x < 0 || y < 0 || x >= W || y >= H ? -1 : y * W + x; };
board.addEventListener('pointerdown', e => {
  mark(); const i = cellAt(e); if (i < 0 || drag) return; quiet(); rest();
  if (!E.isOpen(s, i)) { const z = E.zoneOf(i); snd.play('no'); const gone = E.xpNeed(s.level) - s.xp; for (const o of $('orders').children) o.animate([{scale:1}, {scale:1.07}, {scale:1}], 450); return toast(z.level === s.level + 1 ? 'Serve customers to earn ' + gone + ' more stars. Then this opens!' : 'Opens at chef level ' + z.level + '. Serve customers to level up.'); }
  if (!s.board[i]) { sel = -1; return marks(); }
  const step = lesson(); if (step && !step.at().includes(i)) { hand?.animate([{scale:1}, {scale:1.35}, {scale:1}], 350); return wake(); }
  const c = s.board[i]; board.setPointerCapture(e.pointerId); drag = {i, id:e.pointerId, x:e.clientX, y:e.clientY, on:false, was:sel === i, fixed:!!c.w}; sel = i; marks();
});
board.addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id || drag.fixed) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y, t = tiles[drag.i]; if (!t) return;
  if (!drag.on) { if (Math.hypot(dx, dy) < 7) return; drag.on = true; t.classList.add('drag'); t.classList.remove('sel'); board.classList.add('dragging'); tiles.forEach((q, i) => q?.classList.toggle('match', E.canMerge(s, drag.i, i))); }
  const r = board.getBoundingClientRect(); t.style.transform = `translate(${e.clientX - r.left - C / 2}px,${e.clientY - r.top - C * .72}px) scale(1.17)`;
  $('pantry').classList.toggle('over', overPantry(e)); const o = cellAt(e), good = o >= 0 && E.canMerge(s, drag.i, o); if (drag.over !== o) { tiles[drag.over]?.classList.remove('over'); drag.over = o; if (good) tiles[o].classList.add('over'); }
});
function up(e) {
  if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; board.classList.remove('dragging'); tiles.forEach(q => q?.classList.remove('match')); tiles[d.over]?.classList.remove('over'); wake();
  if (!d.on) return e.type === 'pointerup' && press(d.i, d.was);
  const t = tiles[d.i], to = e.type === 'pointerup' ? cellAt(e) : -1; t.classList.remove('drag'); $('pantry').classList.remove('over');
  if (to < 0 && e.type === 'pointerup' && overPantry(e) && !lesson() && park(d.i)) return;
  const back = () => { t.style.transition = 'transform .17s ease-out'; place(t, d.i); setTimeout(() => t.style.transition = '', 190); snd.play('put'); marks(); };
  if (to < 0) return back(); if (lesson() && !lesson().ok(d.i, to)) return back(); const r = E.drop(s, d.i, to); if (r.back) { if (s.board[to]?.w) toast('That spot is stuck. Drop a matching ' + (s.board[to].w === 1 ? E.label(s.board[to].k).toLowerCase() : 'pair next to it') + (s.board[to].w === 1 ? ' on it.' : '.')); else if (!E.isOpen(s, to)) snd.play('no'); return back(); }
  sel = to;
  if (r.merged) {
    const l = E.tier(r.merged); put(d.i); bounce(put(to)); puff(to, 9 + l); snd.play('merge', l - 1);
    if (r.freed) word(to, 'Spot freed!'); else if (r.opened.length) word(to, 'Opened!'); else if (l >= 7) word(to, 'Amazing!'); else if (l >= 5) word(to, 'Yum!'); else if (l === 4) word(to, 'Nice!');
    for (const o of r.opened) { bounce(put(o)); puff(o, 6, '#e2b077'); } if (r.bonus) { pop(to, r.bonus.to); }
    if (r.fresh && l > 3 && E.kind(r.merged) === 'f' || r.fresh && E.produces(r.merged)) setTimeout(() => discover(r.merged), 420);
  } else { put(d.i); put(to); snd.play('put'); }
  after();
}
board.addEventListener('pointerup', up); board.addEventListener('pointercancel', up);
function pop(from, to) { const e = put(to); if (!e) return; const [x0, y0] = xy(from), [x1, y1] = xy(to); e.style.zIndex = 7; e.animate([{transform:`translate(${x0}px,${y0}px) scale(.3)`}, {transform:`translate(${(x0 + x1) / 2}px,${Math.min(y0, y1) - C * .75}px) scale(1.2)`, offset:.5}, {transform:`translate(${x1}px,${y1}px) scale(1)`}], {duration:calm ? 1 : 330, easing:'ease-out'}).onfinish = () => { e.style.zIndex = ''; bounce(e); }; }
function press(i, again) {
  const c = s.board[i]; if (!c || c.w) return marks(); const t = E.kind(c.k);
  if (E.produces(c.k)) {
    const r = E.tap(s, i); if (r.error === 'energy') { snd.play('no'); return energyShop(true); } if (r.error === 'full') { snd.play('no'); return noRoom(); }
    s.stats.taps = (s.stats.taps || 0) + 1; snd.play('pop'); tiles[i]?.querySelector('.it')?.animate([{transform:'scale(1)'}, {transform:'scale(1.16,.82)'}, {transform:'scale(.93,1.1)'}, {transform:'scale(1)'}], 230); pop(i, r.to); if (r.lucky) setTimeout(() => word(r.to, 'Lucky!'), 260); return after();
  }
  if ((t === 'c' || t === 'e') && again) { const r = E.collect(s, i), from = tiles[i]; if (r) { snd.play('coin'); rain(t === 'c' ? 'coin' : 'bolt', from, Math.min(6, 2 + r.n / 8 | 0)); sel = -1; put(i); marks(); hud(); save(); } }
}
const overPantry = e => { const r = $('pantry').getBoundingClientRect(); return !$('pantry').hidden && e.clientX > r.left - 8 && e.clientX < r.right + 8 && e.clientY > r.top - 12; };
function park(i) { const r = E.store(s, i); if (r.error) { snd.play('no'); toast(r.error === 'full' ? 'The pantry is full.' : 'Keep this crate on the board. It’s your only one.'); return false; } snd.play('put'); sel = -1; put(i); $('pantry').animate([{scale:1}, {scale:1.18}, {scale:1}], 260); after(); return true; }
function pantry() {
  sheet('Pantry', function fill(b) {
    b.replaceChildren(el('p', '', 'Drag food onto the pantry button to save it for later. Tap it here to take it out.')); const n = E.perks(s).shelves, g = el('div', 'shelves'); s.pantry ||= [];
    for (let i = 0; i < n; i++) { const k = s.pantry[i], e = el('button', k ? '' : 'none'); if (k) { e.append(pic(k)); e.setAttribute('aria-label', 'Take out ' + E.label(k)); e.onclick = () => { const r = E.take(s, i); if (r.error) { snd.play('no'); return toast('Make some room on the board first.'); } snd.play('pop'); bounce(put(r.to)); after(); fill(b); }; } g.append(e); } b.append(g);
    const c = E.shelfCost(s); if (c) b.append(row(icon('star'), 'One more shelf', 'Yours to keep', button(s.coins < c ? 'gold' : '', () => { if (!E.buyShelf(s)) { snd.play('no'); return toast('You need ' + fmt(c - s.coins) + ' more coins.'); } snd.play('coin'); hud(); save(); fill(b); }, icon('coin'), '' + c)));
    if (sel >= 0 && s.board[sel] && !s.board[sel].w && s.pantry.length < n) b.append(el('br'), button('blue', () => { if (park(sel)) fill(b); }, 'Store ' + E.label(s.board[sel].k).toLowerCase()));
  });
}
$('pantry').onclick = () => { if (!lesson()) pantry(); };
function after() { marks(); orders(); hud(); save(); teach(); }
function noRoom() {
  const h = E.hint(s); if (h) { toast('Board is full. Merge the glowing pair to make room.'); nudge(); for (const i of h) tiles[i]?.classList.add('match'); setTimeout(() => tiles.forEach(q => q?.classList.remove('match')), 2600); return; }
  const o = s.orders.find(o => E.ready(s, o)); if (o) return toast('Board is full. Serve the gold order to make room.');
  const want = wanted(), i = s.board.map((c, i) => [c, i]).filter(([c, i]) => c && !c.w && E.isOpen(s, i) && E.kind(c.k) === 'f' && !want.has(c.k)).sort((a, b) => E.tier(a[0].k) - E.tier(b[0].k))[0]?.[1]; if (i === undefined) return toast('Board is full. Sell or serve something.');
  sel = i; marks(); $('sell').animate([{scale:1}, {scale:1.2}, {scale:1}], {duration:420, iterations:3}); toast('Board is full. Nobody needs this one, so you can sell it.');
}
/* the hint: a pair that fits wiggles after a few quiet seconds */
function quiet() { if (hintAt) { for (const i of hintAt) tiles[i]?.classList.remove('hint'); hintAt = null; } hand?.remove(); hand = null; }
function rest() { clearTimeout(idle); } function wake() { rest(); idle = setTimeout(nudge, s.stats.merges < 3 ? 1200 : 5500); }
function nudge() {
  quiet(); if (!$('veil').hidden || $('kitchen').hidden) return wake(); const step = lesson(); if (step) { const a = step.at(); if (step.serve) return; return a.length ? point(a[0], a[1] ?? a[0]) : null; } const h = E.hint(s);
  if (!h) { const g = s.board.findIndex((c, i) => c && !c.w && E.isOpen(s, i) && E.produces(c.k)); if (s.stats.merges < 12 && g >= 0 && s.energy > 0) point(g, g); return; }
  hintAt = h; const [a, b] = [xy(h[0]), xy(h[1])], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; h.forEach((i, n) => { const t = tiles[i]; if (!t) return; const q = n ? -1 : 1; t.style.setProperty('--hx', (b[0] - a[0]) / d * 4 * q + 'px'); t.style.setProperty('--hy', (b[1] - a[1]) / d * 4 * q + 'px'); if (!s.board[i].w) t.classList.add('hint'); });
}
function point(a, b) { hand = el('div'); hand.id = 'hand'; const [x0, y0] = mid(a), [x1, y1] = mid(b); fx.append(hand); hand.animate(a === b ? [{transform:`translate(${x0 - 12}px,${y0}px) scale(1.15)`}, {transform:`translate(${x0 - 12}px,${y0 - 4}px) scale(.95)`}, {transform:`translate(${x0 - 12}px,${y0}px) scale(1.15)`}] : [{transform:`translate(${x0 - 12}px,${y0}px)`, opacity:0}, {transform:`translate(${x0 - 12}px,${y0}px)`, opacity:1, offset:.15}, {transform:`translate(${x1 - 12}px,${y1}px)`, opacity:1, offset:.75}, {transform:`translate(${x1 - 12}px,${y1}px)`, opacity:0}], {duration:a === b ? 800 : 1500, iterations:Infinity, easing:'ease-in-out'}); }

/* ---------- customers ---------- */
const NAMES = ['Pip', 'Aunt Rye', 'Miss Dot', 'Chef Bun', 'Mr. Russet', 'Sunny'];
function orders() {
  const box = $('orders'), keep = new Map([...box.children].filter(e => !e.classList.contains('bye')).map(e => [+e.dataset.id, e]));
  let n = 0; const list = [...s.orders].sort((a, b) => E.ready(s, b) - E.ready(s, a) || (b.vip || 0) - (a.vip || 0) || a.id - b.id);
  for (const o of list) {
    let e = keep.get(o.id); const go = E.ready(s, o), have = E.find(s, o.need);
    if (!e) { e = el('button', 'order' + (o.vip ? ' vip' : '')); e.dataset.id = o.id; if (o.vip) snd.play('level'); const who = el('i', 'who'); who.style.backgroundPosition = pos(o.who % 3, o.who / 3 | 0, 3, 2); who.style.animationDelay = -o.id * .7 + 's'; const card = el('span', 'card'), need = el('span', 'need'), pay = el('span', 'pay'); for (const k of o.need) { const n = el('span'); n.append(pic(k)); need.append(n); } pay.append(icon('coin'), '' + o.coins, icon('star'), '' + o.xp); if (o.energy) pay.append(icon('bolt'), '' + o.energy); if (o.gift) pay.append(icon('wrap')); card.append(need, pay, el('span', 'serve', 'Serve')); e.append(who, card); if (o.vip) { who.append(el('i', 'crown')); card.append(el('strong', 'tag', 'VIP')); } e.onclick = () => serve(o.id, e); }
    else keep.delete(o.id);
    if (go && !e.classList.contains('go')) { snd.play('ready'); e.querySelector('.who').animate([{translate:'0 0'}, {translate:'0 -13px'}, {translate:'0 0'}, {translate:'0 -6px'}, {translate:'0 0'}], 620); } e.classList.toggle('go', go); [...e.querySelectorAll('.need span')].forEach((n, q) => n.classList.toggle('ok', have[q] >= 0)); e.setAttribute('aria-label', NAMES[o.who] + ' wants ' + o.need.map(E.label).join(' and ') + (go ? ', ready to serve' : ''));
    // Moving a card restarts its entrance, so only touch the row when the order really changed.
    const spot = [...box.children].filter(q => !q.classList.contains('bye'))[n]; if (spot !== e) box.insertBefore(e, spot || null); n++;
  }
  for (const e of keep.values()) e.remove();
}
function serve(id, e) {
  const o = s.orders.find(q => q.id === id); if (!o || lesson() && !lesson().serve) return; if (!E.ready(s, o)) { const k = o.need[E.find(s, o.need).indexOf(-1)]; return recipe(k); }
  quiet(); const r = E.serve(s, id); if (!r) return; sel = -1; r.from.forEach((i, n) => { const t = tiles[i]; fly(pic(r.order.need[n]), t, e.querySelectorAll('.need span')[n], C, null, n * 70); put(i); });
  e.classList.remove('go'); e.classList.add('bye'); e.disabled = true; snd.play('serve'); { const h = el('span', 'yum', ['Yum!', 'Thank you!', 'Delicious!', 'So good!'][o.id % 4]); e.append(h); } setTimeout(() => { rain('coin', e, 5); rain('star', e, 4); if (r.order.energy) rain('bolt', e, 3); }, 430);
  setTimeout(() => { e.remove(); E.refillOrders(s); after(); level(); }, 800); marks(); save(); wake();
}
function level() { const u = E.levelUp(s); if (!u) return; save(); snd.play('level');
  show('Level ' + u.level + '!', b => { const g = el('div', 'gets'); g.append(get(icon('bolt'), u.energy), get(icon('coin'), u.coins)); for (const k of u.gifts) g.append(get(pic(k), 'New!')); const p = el('p', '', u.zone ? 'A cupboard is opening: ' + u.zone.cells.length + ' more spots!' : 'Your café is getting famous'); b.append(p, g); }, 'Great!', () => { after(); draw(); if (u.zone) unlock(u.zone); level(); }); }
function unlock(z) { snd.play('open'); const [x, y] = xy(z.cells[0]), w = z.cells.length * C; for (const q of [0, 1]) { const h = el('div', 'leaf d' + z.cells.length); h.style.cssText = `left:${x + q * w / 2}px;top:${y}px;width:${w / 2}px;height:${C}px;background-size:${w}px ${C}px;background-position:${-q * w / 2}px 0;transform-origin:${q ? 100 : 0}% 50%`; board.append(h); h.animate([{transform:'perspective(500px) rotateY(0)'}, {transform:`perspective(500px) rotateY(${q ? 105 : -105}deg)`}], {duration:620, delay:60, easing:'cubic-bezier(.5,0,.3,1)', fill:'both'}).onfinish = () => h.remove(); } setTimeout(() => z.cells.forEach((i, n) => setTimeout(() => { bounce(tiles[i]); puff(i, 7, '#e2b077'); }, n * 70)), 30); }
const get = (node, text) => { const d = el('div'); d.append(node, el('span', '', typeof text === 'number' ? '+' + text : text)); return d; };

/* ---------- top bar ---------- */
function hud() {
  $('lvlN').textContent = s.level; $('lvl').querySelector('i').style.setProperty('--p', Math.min(100, s.xp / E.xpNeed(s.level) * 100)); $('eN').textContent = fmt(s.energy); $('cN').textContent = fmt(s.coins); $('aN').textContent = fmt(store.arcade());
  $('gift').hidden = !s.inbox.length; $('giftN').textContent = s.inbox.length; document.querySelector('.zone.next .to u')?.style.setProperty('width', Math.min(100, s.xp / E.xpNeed(s.level) * 100) + '%'); const n = E.GOALS.filter(g => !s.claimed[g.id] && (s.goals[g.id] || 0) >= g.need).length; $('goalDot').hidden = !n; $('goalDot').textContent = n; $('pantry').hidden = !s.built; $('pantryN').hidden = !s.pantry?.length; $('pantryN').textContent = s.pantry?.length || ''; const b = E.BUILDS[s.built]; $('cafeDot').hidden = !b || s.coins < b.cost; $('cafeDot').textContent = '!'; clock();
}
function clock() { const t = $('eT'); if (s.energy >= E.perks(s).max) return t.textContent = ''; const left = Math.max(0, E.REGEN - (Date.now() - s.tick)) / 1000 | 0; t.textContent = (left / 60 | 0) + ':' + String(left % 60).padStart(2, '0'); }
setInterval(() => { const was = s.energy; E.regen(s, Date.now()); if (s.energy !== was) { hud(); save(); } else clock(); }, 1000);
$('gift').onclick = () => { const r = E.openGift(s); if (!r) return toast('Make some room on the board first.'); snd.play('open'); bounce(put(r.to)); puff(r.to, 14); after(); if (E.produces(r.k)) setTimeout(() => discover(r.k), 380); };

/* ---------- pop-ups ---------- */
const veil = $('veil'); let closing = null, before = null;
function close() { veil.hidden = true; veil.replaceChildren(); const f = closing; closing = null; before?.focus?.({preventScroll:true}); f?.(); wake(); }
function open(node, then) { quiet(); before = document.activeElement; closing = then || null; veil.replaceChildren(node); veil.hidden = false; node.setAttribute('role', 'dialog'); node.setAttribute('aria-modal', 'true'); node.querySelector('button')?.focus({preventScroll:true}); }
function sheet(title, fill, then) { const e = el('div', 'sheet'), x = el('button', 'x', '×'), b = el('div', 'body'); x.setAttribute('aria-label', 'Close'); x.onclick = close; e.setAttribute('aria-label', title); e.append(el('h2', '', title), x, b); fill(b); open(e, then); return b; }
function show(title, fill, text, then) { const e = el('div', 'show'), b = el('button', 'big', text); e.setAttribute('aria-label', title); b.onclick = close; e.append(el('i', 'rays'), el('h2', '', title)); fill(e); e.append(b); open(e, then); }
veil.addEventListener('click', e => { if (e.target === veil) close(); }); addEventListener('keydown', e => { if (e.key === 'Escape' && !veil.hidden) close(); });
function discover(k) { if (!veil.hidden || lesson()) return; if (E.kind(k) === 'f') { snd.play('coin'); const e = el('div', 'found'), d = el('div'); d.append(el('small', '', 'New recipe'), el('strong', '', E.label(k))); e.append(pic(k), d); document.body.append(e); setTimeout(() => e.remove(), 2200); return; } snd.play('serve'); show(E.kind(k) === 'g' ? 'New crate!' : 'New recipe!', b => b.append(pic(k, 'hero'), el('p', '', E.label(k))), 'Yum!'); }
function recipe(k) { sheet(E.label(k), b => { b.append(el('p', '', 'Merge two of each to reach the next one.')); const c = el('div', 'chain'); for (let l = 1; l <= 10; l++) { const q = E.make('f', E.chain(k), l), e = el('span', s.seen[q] || q === k ? '' : 'no'); e.append(pic(q)); if (q === k) e.style.boxShadow = '0 0 0 3px #f39c1a'; c.append(e); } b.append(c, el('p', '', 'Comes from the ' + E.CRATE[E.chain(k)].toLowerCase() + '.')); }); }
$('orders').addEventListener('click', () => {});
const button = (cls, act, ...kids) => { const b = el('button', 'big ' + cls); b.append(...kids); b.onclick = act; return b; };
const row = (pict, name, text, b) => { const r = el('div', 'row'), d = el('div'); d.append(el('strong', '', name)); if (text) d.append(el('span', '', text)); r.append(pict, d); if (b) r.append(b); return r; };
function energyShop(empty) {
  let busy = false, note = ''; const body = sheet(empty ? 'Out of energy!' : 'Get energy', fill); store.refresh().then(() => { hud(); if (!veil.hidden && body.isConnected) fill(body); });
  function fill(b) {
    b.replaceChildren(el('p', '', empty && s.energy < 1 ? 'You get 1 back every 90 seconds, or refill now.' : 'Each crate tap uses 1 energy.')); const wait = s.snack - Date.now();
    const free = button('', () => { const n = E.snack(s, Date.now()); if (!n) return; snd.play('coin'); hud(); save(); fill(b); }, wait > 0 ? (wait > 3600e3 ? Math.ceil(wait / 3600e3) + ' hr' : Math.ceil(wait / 60e3) + ' min') : 'Free'); free.disabled = wait > 0; b.append(row(pic('e1'), '+' + E.perks(s).snack, 'Free snack break', free));
    if (store.native) { const ad = button('blue', async () => { if (busy) return; busy = true; ad.disabled = true; if (await store.watchAd()) { s.energy += E.AD_ENERGY; save(); hud(); snd.play('coin'); toast('+' + E.AD_ENERGY + ' energy'); } else toast('No ad right now. Try again later.'); busy = false; if (b.isConnected) fill(b); }, 'Watch'); b.append(row(pic('e2'), '+' + E.AD_ENERGY, 'Watch a short ad', ad)); }
    b.append(el('div', 'sub', 'Use Arcade Coins')); E.REFILLS.forEach((r, n) => { const q = button('arc-b', () => { if (!store.signedIn) return signIn(); if (store.arcade() < r.arcade) return needCoins(r.arcade - store.arcade()); run(q, r); }, icon('arc'), fmt(r.arcade)); b.append(row(pic(n ? 'e3' : 'e2'), '+' + r.energy, n ? 'Big refill' : 'Full refill', q)); });
    b.append(el('p', 'fine', store.signedIn ? 'You have ' + fmt(store.arcade()) + ' Arcade Coins.' : 'Sign in to use your Arcade Coins here.'), el('div', 'sub', 'Need more coins?'), button('gold', () => store.shop(), 'Get coin packs'), el('p', 'fine', 'Or earn them by playing coin games in the arcade.')); if (note) b.append(el('p', 'fine', note));
  }
  async function run(q, r) {
    if (busy) return; busy = true; q.disabled = true;
    try { credit(await store.spend(r)); toast('+' + fmt(r.energy) + ' energy'); snd.play('serve'); empty = false; note = ''; } catch (error) { snd.play('no'); note = error.message; }
    busy = false; if (body.isConnected) fill(body); hud();
  }
}
/* A purchase adds its energy once, even if the page closes half way through */
function credit(buy) { if (!buy) return false; s.paid ||= []; if (!s.paid.includes(buy.id)) { s.paid = [...s.paid, buy.id].slice(-30); s.energy += buy.energy; } try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { return false; } store.done(buy.id); hud(); return true; }
function signIn() { sheet('Sign in first', b => b.append(el('p', '', 'Arcade Coins are saved to your Earnly account. Sign in, then come back for your energy.'), el('br'), button('gold', () => location.assign('account.html'), 'Sign in'))); }
function needCoins(short) { sheet('Need more coins', b => b.append(el('p', '', 'You’re ' + fmt(short) + ' Arcade Coins short. Play any coin game to earn them, or get a coin pack.'), el('br'), button('gold', () => store.shop(), 'Get coin packs'))); }
$('energy').onclick = () => energyShop(false); $('arcade').onclick = () => sheet('Arcade Coins', b => b.append(Object.assign(icon('arc'), {style:'width:96px;height:96px;margin:0 auto 6px'}), el('p', '', store.signedIn ? 'You have ' + fmt(store.arcade()) + '. They’re the same coins you earn in every Earnly Arcade coin game.' : 'Sign in to use the coins you earn in Earnly Arcade.'), el('br'), button('gold', () => store.shop(), 'Coin shop')));
$('lvl').onclick = () => sheet('Chef level ' + s.level, b => { const n = E.xpNeed(s.level), bar = el('div', 'bar'), u = el('u'), z = E.ZONES.find(q => q.level > s.level); u.style.width = s.xp / n * 100 + '%'; bar.append(u, el('small', '', s.xp + ' / ' + n)); b.append(el('p', '', 'Serve customers and fix up the café to level up.'), bar, el('br'), el('p', '', z ? 'Next cupboard opens at level ' + z.level + '.' : 'Every cupboard is open!')); });
$('goals').onclick = () => sheet('Today’s goals', function fill(b) { b.replaceChildren(); for (const g of E.GOALS) { const n = Math.min(g.need, s.goals[g.id] || 0), done = s.claimed[g.id], bar = el('div', 'bar'), u = el('u'); u.style.width = n / g.need * 100 + '%'; bar.append(u, el('small', '', n + ' / ' + g.need)); const q = button(n >= g.need && !done ? '' : 'gold', () => { if (!E.claimGoal(s, g.id)) return; snd.play('coin'); hud(); save(); fill(b); }, ...(done ? ['Done'] : [icon(g.energy ? 'bolt' : 'coin'), '' + (g.energy || g.coins)])); q.disabled = done || n < g.need; const r = row(icon({merge:'wrap', serve:'coin', spend:'bolt', build:'star'}[g.id]), g.text, '', q); r.children[1].append(bar); if (done) r.classList.add('done'); b.append(r); } b.append(el('p', 'fine', 'New goals every day.')); });
$('more').onclick = () => sheet('Spud’s Kitchen', b => { const m = el('div', 'menu'), q = button('blue', () => { snd.next(); q.textContent = 'Sound: ' + snd.name; }, 'Sound: ' + snd.name); m.append(button('', close, 'Keep cooking'), button('', () => window.EarnlyGameShare?.share(), 'Share this game'), button('gold', help, 'How to play'), button('gold', () => album(), 'Recipe book'), q, button('blue', () => store.leave(), 'Exit to games')); b.append(m); b.append(store.footer()); });
function album() { sheet('Recipe book', b => { E.FOOD.forEach((_, c) => { const n = E.FOOD[c].filter((_, l) => s.seen['f' + c + (l + 1)]).length, g = el('div', 'chain'); for (let l = 1; l <= 10; l++) { const q = 'f' + c + l, e = el('span', s.seen[q] ? '' : 'no'); e.append(pic(q)); g.append(e); } b.append(el('h4', '', E.CRATE[c].replace(' crate', '') + ' · ' + n + ' of 10'), g); }); }); }
function gifts() { const d = today(); if (s.giftDay === d || s.level < 2 || lesson()) return; sheet('Daily gift', b => { const w = el('div', 'week'), at = s.gift % 7; E.GIFTS.forEach((g, i) => { const e = el('div', i === at ? 'now' : i < at ? 'got' : ''); e.append(g.item ? pic(g.item) : icon(g.energy ? 'bolt' : 'coin'), g.item ? 'Surprise' : '+' + (g.energy || g.coins)); w.append(e); }); b.append(w, button('', () => { E.dailyGift(s, d); snd.play('serve'); save(); close(); hud(); after(); }, 'Collect')); }); }

/* ---------- the café ---------- */
let town = null, loading = null;
function job() { const b = E.BUILDS[s.built], j = $('job'), m = el('div', 'meter'), u = el('u'); u.style.width = s.built / E.BUILDS.length * 100 + '%'; m.append(u); j.replaceChildren(el('h3', '', b ? b.name : 'The café is finished!'), ...(b ? [el('span', 'perk', b.perk)] : []), m); if (!b) return j.append(el('p', '', 'A new part of town is coming.')); const q = button('', () => { const r = E.build(s); if (!r) { snd.play('no'); return toast('You need ' + fmt(b.cost - s.coins) + ' more coins. Serve some customers!'); } snd.play('build'); q.disabled = true; town?.build(s.built - 1); hud(); save(); setTimeout(() => { job(); rain('star', $('job'), 4); toast(b.perk + '!'); fit(); orders(); level(); }, 1500); }, icon('coin'), fmt(b.cost)); if (s.coins < b.cost) q.classList.add('gold'); j.append(q); }
async function cafe(on) { quiet(); $('kitchen').hidden = on; $('cafe').hidden = !on; if (!on) { town?.stop(); fit(); orders(); return wake(); } job(); if (!town) $('cafeWait').hidden = false; await new Promise(f => setTimeout(f, 60)); loading ||= module().then(m => m.createTown($('scene'), s.built)); try { town = await loading; if (!$('cafe').hidden) { town.start(); requestAnimationFrame(() => requestAnimationFrame(() => $('cafeWait').hidden = true)); } } catch (error) { console.error(error); loading = null; $('cafeWaitText').textContent = 'The café view couldn’t open here. You can still build.'; } }
let mod; const module = () => mod ||= import('./spuds-kitchen-town.js?v=2'); setTimeout(module, 2500);
$('toCafe').onclick = () => { snd.play('pick'); cafe(true); }; $('toKitchen').onclick = () => { snd.play('pick'); cafe(false); };

/* ---------- learning by doing ---------- */
const STEPS = [
  {done:() => s.stats.merges > 0, at:() => all(c => c.k === 'f01' && !c.w).slice(0, 2), text:'Welcome, chef! Drag one bunch of berries onto the other. Two of the same make something better.'},
  {done:() => s.stats.merges > 1, at:() => [...all(c => c.k === 'f02' && !c.w).slice(0, 1), 29], text:'Those boxed beans are stuck, and they’re using up a spot. Drop your beans on them to free it!'},
  {done:() => s.stats.served > 0, at:() => [], serve:1, text:'Spot freed! Aunt Rye wants that coffee. Tap Serve on the gold card.'},
  {done:() => s.stats.merges > 2, at:() => [33, 26], text:'Now drop this box on its twin. Merging also opens any package right beside it. Watch!'},
  {done:() => (s.stats.taps || 0) > 2, at:() => all(c => c.k === 'g03' && !c.w).slice(0, 1), text:'Need more food? Tap the crate. Each tap uses 1 energy.'},
  {done:() => s.taught, at:() => [], zone:1, end:1, text:'Serving earns stars. Enough stars raise your chef level, and that opens a cupboard with more spots!'}];
const all = f => s.board.map((c, i) => c && E.isOpen(s, i) && f(c) ? i : -1).filter(i => i >= 0);
function lesson() { if (s.taught) return null; const q = STEPS.find(q => !q.done()); if (!q) return null; if (!q.serve && !q.end && !q.at().length) { s.taught = 1; return null; } q.ok ||= (a, b) => { const c = q.at(); return c.length < 2 || c.includes(a) && c.includes(b) && a !== b; }; return q; }
let shown = null;
function teach() {
  const q = lesson(), box = $('coach'); $('game').classList.toggle('serving', !!q?.serve); if (!q) { box.hidden = true; $('spot').hidden = true; shown = null; return; }
  box.hidden = false; if (shown !== q) { shown = q; $('coachText').textContent = q.text; box.animate([{transform:'scale(.86)', opacity:0}, {transform:'scale(1.03)'}, {transform:'none', opacity:1}], 330); $('coachOk').hidden = true; box.classList.toggle('low', !!q.end); if (q.end) setTimeout(() => $('coachOk').hidden = shown !== q, 700); }
  const cells = q.zone ? E.ZONES.find(z => z.level === s.level + 1)?.cells || [] : q.at(), spot = $('spot'); spot.hidden = false;
  if (cells.length) { const x = cells.map(i => i % W), y = cells.map(i => i / W | 0), a = Math.min(...x), b = Math.min(...y); spot.style.cssText = `left:${a * C}px;top:${b * C}px;width:${(Math.max(...x) - a + 1) * C}px;height:${(Math.max(...y) - b + 1) * C}px`; } else spot.style.cssText = 'left:50%;top:-40px;width:0;height:0';
}
$('coachOk').onclick = () => { s.taught = 1; snd.play('serve'); save(); teach(); wake(); };
function help() { sheet('How to play', b => { const R = (a, x, y) => { const p = el('div', 'how'); p.append(...a); b.append(row(p, x, y)); }, box = k => { const e = el('div', 'tile w1 mini'); e.append(el('u', 'tray'), pic(k)); return e; };
  R([pic('f01'), pic('f01')], 'Merge pairs', 'Drag two of the same together to make something better.'); R([pic('f02'), box('f02')], 'Free stuck spots', 'Drop a match on a boxed item. The spot is yours!'); R([wrapPic()], 'Open packages', 'Merge right next to a package and it opens.'); R([Object.assign(el('div', 'zone d3 mini'))], 'Open cupboards', 'Serve customers for stars. Each new chef level opens one.'); R([pic('g03')], 'Get more food', 'Tap a crate. It uses 1 energy.'); }); }

addEventListener('resize', fit); document.addEventListener('visibilitychange', () => { if (document.hidden) return; E.regen(s, Date.now()); if (E.newDay(s, today())) save(); hud(); });
store.ready(() => { hud(); store.unfinished().then(q => { if (credit(q)) toast('+' + fmt(q.energy) + ' energy from your last purchase'); }); }); if (s.back) { delete s.back; save(); setTimeout(() => toast('Welcome back! Your kitchen is new: +100 energy'), 900); } E.refillOrders(s); fit(); orders(); hud(); wake(); setTimeout(gifts, 900); teach();
export const kitchen = {credit, snd, pantry, park, teach, lesson, get s() { return s; }, E, draw, orders, hud, level, discover, energyShop, cafe, after, save};
