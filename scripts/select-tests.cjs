'use strict';
// Picks which browser tests a change needs. A change that only touches games
// runs those games' tests. Anything shared, or unrecognised, runs everything.

// [file name pattern, own spec files, words that name it in shared test titles]
const GAMES = [
  [/^alien-invasion/, ['alien-invasion-ar'], 'alien.?invasion'],
  [/^big-fish/, ['big-fish-energy', 'big-fish-energy-catalog'], 'big.?fish'],
  [/^(block-?drop)/, ['trio-polish'], 'block.?drop'],
  [/^bolt-brawl/, ['bolt-brawl-body'], 'bolt.?brawl'],
  [/^bounce-run/, ['bounce-run'], 'bounce.?run'],
  [/^brick-?breaker/, ['brickbreaker-polish'], 'brick.?breaker'],
  [/^bubble-pop/, ['bubble-pop', 'bubble-pop-rewards', 'bubble-pop-campaign'], 'bubble.?pop'],
  [/^(buddy|app-icon-earnly-buddy)/, ['earnly-buddy'], 'buddy'],
  [/^coin-?catch/, ['coin-catch-polish'], 'coin.?catch'],
  [/^color-?match/, ['color-match-polish'], 'color.?match'],
  [/^crystal-command/, ['crystal-command', 'crystal-factions', 'crystal-relay', 'crystal-voices'], 'crystal'],
  [/^dodger/, ['dodger-style'], 'dodger'],
  // Golden Acres keeps its first name, Back Forty, in its file names.
  [/^(golden-acres|back-forty)/, [], 'golden.?acres'],
  [/^(jungle-?hopper)/, ['junglehopper-polish'], 'jungle.?hopper'],
  [/^kaijolotl/, [], 'kaijolotl'],
  [/^(lane-?runner|shape-fit)/, ['gameplay-depth'], 'lane.?runner|shape.?fit'],
  [/^memory/, ['memory-polish'], 'memory'],
  [/^merge-?rush/, ['merge-rush'], 'merge.?rush'],
  [/^metal-mayhem/, ['metal-mayhem', 'metal-mayhem-catalog'], 'metal.?mayhem'],
  [/^neon-getaway/, [], 'neon.?getaway'],
  [/^neon-jumper/, ['neon-jumper'], 'neon.?jumper'],
  [/^neon-slice/, ['neon-slice'], 'neon.?slice'],
  [/^neon-?breach/, ['neonbreach', 'neonbreach-expansion', 'neonbreach-sector'], 'neon.?breach'],
  [/^neon-?drift/, ['neondrift'], 'neon.?drift'],
  [/^paddle-?rally/, ['paddle-rally', 'trio-polish'], 'paddle'],
  [/^perfect-drop/, ['perfect-drop'], 'perfect.?drop'],
  // Game updates often add a line to the privacy page.
  [/^privacy\.html$/, ['page-polish'], 'privacy|legal'],
  [/^rainline/, [], 'rainline'],
  [/^safe-?cracker/, ['safe-cracker'], 'safe.?cracker'],
  [/^(sky-?town)/, [], 'sky.?town'],
  [/^snake/, [], 'snake'],
  [/^spiral-drop/, ['spiral-drop'], 'spiral.?drop'],
  [/^spud-launch/, [], 'spud.?launch'],
  [/^spud-slopes/, ['spud-slopes-body'], 'spud.?slopes'],
  [/^spuddy-defense/, ['spuddy-defense'], 'spuddy.?defense'],
  [/^spuddy-evolution/, ['spuddy-evolution', 'spuddy-evolution-catalog', 'spuddy-evolution-visual'], 'spuddy.?evolution'],
  [/^spuddy-turf/, ['spuddy-turf'], 'spuddy.?turf'],
  [/^spuds-kitchen/, ['spuds-kitchen'], 'kitchen'],
  [/^star-?defender/, ['star-defender', 'star-defender-steering', 'star-defender-relative-drag'], 'star.?defender'],
  [/^(street-racing|harbor)/, ['street-racing'], 'street.?racing|harbor'],
  [/^tap-?rush/, ['taprush-polish'], 'tap.?rush'],
  [/^tater-tide/, [], 'tater.?tide'],
  [/^tower-?(stack|lifetime)?/, ['tower-stack-polish', 'tower-lifetime'], 'tower'],
  [/^traffic-escape/, ['traffic-escape'], 'traffic.?escape'],
  [/^turbo-kart/, ['turbo-kart'], 'turbo.?kart'],
];

// Returns null to run everything, otherwise a pattern matching the tests to skip.
function skipPattern(files) {
  const specs = new Set();
  const words = new Set();
  for (const file of files) {
    if (/\.md$|^docs\//.test(file)) continue;
    const spec = file.match(/^tests\/([\w-]+)\.spec\.js$/);
    if (spec) { specs.add(spec[1]); continue; }
    // Game code sits at the top level or in its www/ copy.
    const name = file.replace(/^www\//, '').replace(/^(clip-hero-|clip-|game-preview-)/, '');
    const game = !name.includes('/') && GAMES.find(([pattern]) => pattern.test(name));
    if (!game) return null;
    game[1].forEach(s => specs.add(s));
    words.add(game[2]);
    // Every page must keep its links to About, Help, Privacy and Terms.
    if (name.endsWith('.html')) words.add('every public page');
  }
  // The source contracts are quick and cover the whole site, so they always run.
  specs.add('quality-contract');
  const keep = [`(?:^| |/)(?:${[...specs].join('|')})\\.spec\\.js`];
  if (words.size) keep.push(`\\.spec\\.js[\\s\\S]*(?:${[...words].join('|')})`);
  return `^(?![\\s\\S]*(?:${keep.join('|')}))`;
}

module.exports = { GAMES, skipPattern };

// In CI: node scripts/select-tests.cjs <base commit>
if (require.main === module) {
  let pattern = null;
  const base = process.argv[2];
  if (base) {
    try {
      const diff = require('child_process').execFileSync(
        'git', ['diff', '--name-only', '--no-renames', base, 'HEAD'], { encoding: 'utf8' });
      const files = diff.split('\n').filter(Boolean);
      console.error('Changed files:\n' + files.join('\n'));
      if (files.length) pattern = skipPattern(files);
    } catch (error) {
      console.error('Could not compare with ' + base + ': ' + error.message);
    }
  }
  console.error(pattern ? 'Running only the tests for what changed.' : 'Running every test.');
  if (pattern) console.log('EARNLY_SKIP_TESTS=' + pattern);
}
