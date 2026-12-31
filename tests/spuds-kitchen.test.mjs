import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from '../spuds-kitchen-engine.js';
const dice = (n = 7) => () => (n = n * 16807 % 2147483647) / 2147483647;

test('the first merge, the stuck spot and the first order work as the guide says', () => {
  const s = E.create(0, dice()), at = k => s.board.findIndex((c, i) => c?.k === k && !c.w && E.isOpen(s, i));
  const berries = s.board.map((c, i) => c?.k === 'f01' && !c.w && E.isOpen(s, i) ? i : -1).filter(i => i >= 0);
  assert.equal(E.drop(s, ...berries).merged, 'f02'); assert.equal(E.drop(s, at('f02'), 29).freed, true);
  const order = s.orders.find(o => o.need[0] === 'f03'); assert.ok(E.ready(s, order)); E.serve(s, order.id); assert.equal(s.coins, order.coins); assert.equal(E.serve(s, order.id), null);
  assert.deepEqual(E.drop(s, 33, 26).opened, [27]);
});
test('crates cost energy and a full board costs nothing', () => {
  const s = E.create(0, dice()), g = s.board.findIndex(c => c?.k === 'g03'); E.tap(s, g, dice()); assert.equal(s.energy, 99);
  for (const i of E.empties(s)) s.board[i] = {k:'f01'}; assert.equal(E.tap(s, g).error, 'full'); assert.equal(s.energy, 99); s.energy = 0; assert.equal(E.tap(s, g).error, 'energy');
});
test('the pantry keeps food safe, holds only what it should, and never takes the last crate', () => {
  const s = E.create(0, dice()); assert.equal(E.store(s, 36).error, 'full'); s.coins = 500; E.build(s); assert.equal(E.perks(s).shelves, 2);
  assert.equal(E.store(s, s.board.findIndex(c => c?.k === 'g03')).error, 'last'); assert.equal(E.store(s, 36).k, 'f01'); E.store(s, 37); s.board[38] = {k:'f04'}; assert.equal(E.store(s, 38).error, 'full'); assert.ok(E.buyShelf(s)); assert.equal(E.store(s, 38).k, 'f04'); assert.equal(E.take(s, 2).k, 'f04'); assert.equal(s.pantry.length, 2);
});
test('energy comes back over time up to the cap, and the café raises the cap', () => {
  const s = E.create(0, dice()); s.energy = 0; E.regen(s, E.REGEN * 5); assert.equal(s.energy, 5); E.regen(s, E.REGEN * 900); assert.equal(s.energy, 100); s.built = 5; E.regen(s, E.REGEN * 1900); assert.equal(s.energy, 120);
});
test('energy prices in the page match the database', async () => {
  const sql = await (await import('node:fs/promises')).readFile(new URL('../supabase/migrations/20261231034000_kitchen_energy.sql', import.meta.url), 'utf8');
  for (const r of E.REFILLS) assert.ok(sql.includes(`('${r.id}', ${r.arcade}, ${r.energy})`), r.id);
});
