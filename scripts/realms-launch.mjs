import {readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const script = '<script defer src="realms-preview.js"></script>';
const homeButton = '<button type="button" id="meetMira" style="position:fixed;bottom:calc(90px + env(safe-area-inset-bottom));right:16px;background:#85ecff;color:#051b36;border:0;border-radius:24px;padding:16px;font:bold 16px system-ui;z-index:100000">Meet Mira · Realms preview</button>';
const webEntry = '<div class="apps-actions"><a class="apps-launch" href="mira.html" aria-label="Open Earnly Realms preview">Meet Mira</a></div>';
const controls = `<span class="apps-status">Private preview</span>
          <div class="apps-actions">
            <button class="apps-launch" type="button" id="meetMira">Meet Mira</button>
          </div>`;

const launcher = `
  const button = document.getElementById('meetMira');
  button.addEventListener('click', async () => {
    if (button.disabled) return;
    button.disabled = true;
    try {
      if (!window.Capacitor?.Plugins?.EarnlyRealms?.companion) {
        throw new Error('Mira requires the Realms iPhone preview.');
      }
      await window.Capacitor.Plugins.EarnlyRealms.companion();
    } catch (error) {
      alert(error?.message || 'Could not open Mira. Please try again.');
    } finally {
      button.disabled = false;
    }
  });
`;

// Only modify copied native pages. Never ship a launcher in the public catalog.
export async function installRealmsLaunchers(directory) {
  const home = join(directory,'index.html');
  const apps = join(directory,'apps.html');
  const html = await readFile(home,'utf8');
  const catalog = await readFile(apps,'utf8');
  const heading = /<h2\b[^>]*id="available-apps-title"[^>]*>[^<]*<\/h2>/g;
  const cards = catalog.match(/<article class="apps-card apps-realms">[\s\S]*?<\/article>/g);
  if ([html,catalog].some(page => page.split('</body>').length !== 2 || /realms-preview\.js|id="meetMira"/.test(page))
      || [...catalog.matchAll(heading)].length !== 1 || cards?.length !== 1
      || cards[0].split(webEntry).length !== 2 || /<(?:button|a|script)\b/.test(cards[0].replace(webEntry,''))) {
    throw new Error('Missing or ambiguous Realms launch location');
  }
  const face = await readFile(new URL('../native/MiraFace.jpg',import.meta.url));
  await writeFile(join(directory,'realms-mira-face.jpg'),face);
  const card = cards[0].replace(webEntry,controls);
  const preview = catalog.replace(cards[0],card);
  await writeFile(home,html.replace('</body>',homeButton + script + '</body>'));
  await writeFile(apps,preview.replace('</body>',script + '</body>'));
  await writeFile(join(directory,'realms-preview.js'),launcher);
}
