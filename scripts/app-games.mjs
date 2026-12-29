// Every game on the website ships in the iPhone app.
// Reads the games.html catalog inside a packed folder and fails if any listed game is
// missing, has a missing file, has no cover picture, or needs code downloaded to run.
//   node scripts/app-games.mjs www
//   node scripts/app-games.mjs ios/App/App/public
import {existsSync, readFileSync, realpathSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {isPrivatePreviewAsset} from './private-preview-assets.mjs';

// Sign-in and leaderboards need the internet anyway, so their library may load from outside.
const ONLINE_LIBRARY = /^https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@/;
// Sky Town Flyer flies over live maps, so it cannot run offline.
const LIVE_MAP_GAMES = new Set(['skyTownFlyer']);
// A private Studio extra. arcade.js skips it when it is absent, and no game uses it.
const OPTIONAL = new Set(['studio-ready-notice.js']);

export function catalogGames(source) {
  const list = source.match(/const gameInfo = (\[[\s\S]*?\n    \]);/);
  if (!list) throw new Error('games.html: the gameInfo catalog was not found.');
  return new Function('return ' + list[1])();
}

// generated: files the app build creates itself, for checking the source folder before a build.
export function checkAppGames(directory, generated = []) {
  // Private project files (realms-*, studio-*) are left out of the website and the app, so a
  // game that needs one is broken for players even though the file is in the project.
  const has = file => generated.includes(file) || (!isPrivatePreviewAsset(path.basename(file)) && existsSync(path.join(directory, file)));
  const read = file => readFileSync(path.join(directory, file), 'utf8');
  const catalog = read('games.html');
  const games = catalogGames(catalog);
  const problems = [];
  if (!games.length) problems.push('The games catalog is empty.');
  for (const game of games) {
    const page = game.href.split(/[?#]/)[0];
    if (!has(page)) { problems.push(`${game.name}: ${page} is missing.`); continue; }
    const html = read(page);
    const code = [...html.matchAll(/<script[^>]*\ssrc=["']([^"']+)["']/g), ...html.matchAll(/\bimport\(\s*["']([^"']+)["']/g),
      ...html.matchAll(/\bfrom\s+["']((?:\.{0,2}\/|https?:)[^"']+)["']/g)].map(match => match[1]);
    const files = [...html.matchAll(/<link[^>]*\shref=["']([^"']+\.(?:css|woff2|svg|webp|png)(?:\?[^"']*)?)["']/g),
      ...html.matchAll(/<img[^>]*\ssrc=["']([^"'$]+)["']/g)].map(match => match[1]);
    // Scripts can load more scripts, so follow the ones that ship with the game.
    const seen = new Set();
    for (const queue = [...code]; queue.length;) {
      const file = path.posix.normalize(queue.pop().split(/[?#]/)[0]);
      if (/^https?:/.test(file) || !/\.m?js$/.test(file) || seen.has(file) || generated.includes(file) || !has(file)) continue;
      seen.add(file);
      const next = [...read(file).matchAll(/(?:^|[;\n}])\s*(?:import|export)\b[^;'"()]*?from\s*["']((?:\.{1,2}\/|https?:)[^"']+)["']/g),
        ...read(file).matchAll(/\bimport\(\s*["']((?:\.{0,2}\/|https?:)[^"']+)["']/g)].map(match => match[1]);
      code.push(...next); queue.push(...next);
    }
    for (const url of new Set([...code, ...files])) {
      if (/^(?:data|blob):/.test(url)) continue;
      if (/^(?:https?:)?\/\//.test(url)) {
        if (code.includes(url) && !ONLINE_LIBRARY.test(url) && !LIVE_MAP_GAMES.has(game.key)) problems.push(`${game.name}: downloads code from ${url}. Keep a copy in the project instead.`);
        continue;
      }
      const file = path.posix.normalize(url.split(/[?#]/)[0].replace(/^\//, ''));
      if (!has(file) && !OPTIONAL.has(file)) problems.push(`${game.name}: ${file} is missing${isPrivatePreviewAsset(path.basename(file)) ? ' (private file names are never published)' : ''}.`);
    }
    const cover = catalog.match(new RegExp(`\\b${game.key}\\s*:\\s*\\{\\s*src:\\s*'([^']+)'`));
    if (!cover) problems.push(`${game.name}: no cover picture in games.html.`);
    else if (!has('game-preview-' + cover[1])) problems.push(`${game.name}: game-preview-${cover[1]} is missing.`);
  }
  return {games, problems};
}

export function requireAppGames(directory, generated) {
  const {games, problems} = checkAppGames(directory, generated);
  if (problems.length) throw new Error('Not every website game is ready for the app:\n- ' + problems.join('\n- '));
  console.log(`All ${games.length} website games are in the app: ${games.map(game => game.name).join(', ')}`);
  return games;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) requireAppGames(process.argv[2] || 'www');
