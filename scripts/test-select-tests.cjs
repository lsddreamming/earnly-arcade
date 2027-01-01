'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { GAMES, skipPattern } = require('./select-tests.cjs');

const runs = (files, title) => {
  const skip = skipPattern(files);
  return skip === null || !new RegExp(skip, 'i').test(title);
};

test('a game change runs that game and leaves the others', () => {
  const files = ['spud-slopes.html', 'www/spiral-drop.css', 'docs/notes.md'];
  assert.ok(runs(files, 'mobile-webkit spiral-drop.spec.js steering'));
  assert.ok(runs(files, 'mobile-webkit smoke.spec.js Spiral Drop uses Rows everywhere visible'));
  assert.ok(runs(files, 'mobile-webkit quality-contract.spec.js anything'));
  assert.ok(!runs(files, 'mobile-webkit safe-cracker.spec.js Safe Cracker timeout'));
  assert.ok(!runs(files, 'mobile-webkit smoke.spec.js Brick Breaker starts fair'));
});

test('a Golden Acres change leaves every other game alone', () => {
  const files = ['golden-acres.html', 'back-forty-home.js', 'www/back-forty-home.js', 'game-preview-golden-acres.webp'];
  assert.ok(runs(files, 'mobile-webkit quality-contract.spec.js Golden Acres keeps its way out'));
  assert.ok(runs(files, 'mobile-webkit page-polish.spec.js every public page has working static information links'));
  assert.ok(!runs(files, 'mobile-webkit safe-cracker.spec.js Safe Cracker countdown starts fresh'));
  assert.ok(!runs(files, 'mobile-webkit smoke.spec.js Coin Catch basket'));
});

test('a changed test file runs', () => {
  assert.ok(runs(['tests/safe-cracker.spec.js'], 'desktop-chromium safe-cracker.spec.js x'));
  assert.ok(!runs(['tests/safe-cracker.spec.js'], 'desktop-chromium spiral-drop.spec.js x'));
});

test('shared and unrecognised files run everything', () => {
  for (const file of ['arcade.js', 'cloud.js', 'index.html', 'games.html', 'package.json',
    'playwright.config.js', '.github/workflows/playwright.yml', 'scripts/select-tests.cjs',
    'tests/snake-mobile.cases.js', 'supabase/migrations/1.sql', 'brand-new-game.html']) {
    assert.strictEqual(skipPattern(['safecracker.html', file]), null, file);
  }
});

test('every listed spec exists', () => {
  for (const [, specs] of GAMES) for (const spec of specs) {
    assert.ok(fs.existsSync(path.join(__dirname, '../tests', spec + '.spec.js')), spec);
  }
});
