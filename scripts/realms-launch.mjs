import {readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const script = '<script defer src="realms-preview.js"></script>';
const homeControls = `<nav aria-label="Realms preview" style="position:fixed;bottom:calc(90px + env(safe-area-inset-bottom));right:16px;display:flex;gap:6px;padding:5px;background:#051b36;border-radius:28px;z-index:100000">
  <a href="mira.html" style="background:#85ecff;color:#051b36;text-decoration:none;border-radius:24px;padding:14px;font:bold 16px system-ui">Meet Mira</a>
  <button type="button" id="meetMira" style="background:#16355d;color:#fff;border:0;border-radius:24px;padding:14px;font:bold 16px system-ui">Mira AR</button>
</nav>`;
const status = '<span class="apps-status">In development</span>';
const webEntry = '<div class="apps-actions"><a class="apps-launch" href="mira.html" aria-label="Open Earnly Realms preview">Meet Mira</a></div>';
const controls = `<span class="apps-status">Private preview</span>
          <div class="apps-actions">
            <a class="apps-launch" href="mira.html">Meet Mira</a>
            <button class="apps-launch apps-secondary" type="button" id="meetMira">Mira AR</button>
          </div>`;

const launcher = `(() => {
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
})();`;

const cardPattern = /<article class="apps-card apps-realms">[\s\S]*?<\/article>/g;
const once = (text, value) => text.split(value).length === 2;

// Both actions must survive the native sync. The browser companion always opens
// locally, while only an explicit AR tap can invoke the camera-gated plugin.
export function assertRealmsLaunchers(home, apps, launch) {
  const cards = apps.match(cardPattern);
  const valid = page => once(page, 'src="realms-preview.js"') && once(page, 'id="meetMira"')
    && once(page, 'href="mira.html"') && page.includes(script)
    && !/studioNativeSandboxPreview|alienARPreviewEntry/.test(page);
  if (!valid(home) || !valid(apps) || !home.includes(homeControls) || !once(apps,'<h3>Earnly Realms</h3>') ||
      cards?.length !== 1 || !cards[0].includes(controls) || launch !== launcher ||
      !launch.includes('EarnlyRealms.companion()')) {
    throw new Error('Realms launch files missing or mixed. Enable EARNLY_REALMS_PREVIEW=1 for the entire native sync.');
  }
}

// Only modify copied native pages. Never ship a launcher in the public catalog.
export async function installRealmsLaunchers(directory) {
  const home = join(directory,'index.html');
  const apps = join(directory,'apps.html');
  const html = await readFile(home,'utf8');
  const catalog = await readFile(apps,'utf8');
  const heading = /<h2\b[^>]*id="available-apps-title"[^>]*>[^<]*<\/h2>/g;
  const cards = catalog.match(cardPattern);
  const original = cards?.[0] || '';
  const entry = original.includes(webEntry) ? webEntry : status;
  if ([html,catalog].some(page => !once(page,'</body>') || /realms-preview\.js|id="meetMira"/.test(page))
      || [...catalog.matchAll(heading)].length !== 1 || cards?.length !== 1
      || !once(catalog,'<h3>Earnly Realms</h3>') || !original.includes('<h3>Earnly Realms</h3>')
      || !once(original,entry) || /<(?:button|a|script)\b|class="apps-status"/i.test(original.replace(entry,''))) {
    throw new Error('Missing or ambiguous Realms launch location');
  }
  const card = original.replace(entry,controls);
  const preview = catalog.replace(original,'').replace(heading, title => title + '\n      ' + card);
  const homePage = html.replace('</body>',homeControls + script + '</body>');
  const appsPage = preview.replace('</body>',script + '</body>');
  assertRealmsLaunchers(homePage, appsPage, launcher);
  await readFile(join(directory,'mira.html'));
  const face = await readFile(new URL('../native/MiraFace.jpg',import.meta.url));
  await writeFile(join(directory,'realms-mira-face.jpg'),face);
  await writeFile(home,homePage);
  await writeFile(apps,appsPage);
  await writeFile(join(directory,'realms-preview.js'),launcher);
}
