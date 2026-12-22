import {readFile, writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const script = '<script defer src="realms-preview.js"></script>';
const homeButton = '<button type="button" id="meetMira" style="position:fixed;bottom:calc(90px + env(safe-area-inset-bottom));right:16px;background:#85ecff;color:#051b36;border:0;border-radius:24px;padding:16px;font:bold 16px system-ui;z-index:100000">Meet Mira · Realms preview</button>';
const card = `
      <article class="apps-card apps-realms">
        <div class="apps-card-art" aria-hidden="true">
          <svg viewBox="0 0 100 100" width="100%" height="100%" style="display:block">
            <defs>
              <radialGradient id="miraSky" cx="55%" cy="40%" r="72%">
                <stop stop-color="#246ae3"/><stop offset="1" stop-color="#071432"/>
              </radialGradient>
              <linearGradient id="miraGlow" x2="0" y2="1">
                <stop stop-color="#bdffff"/><stop offset="1" stop-color="#299aff" stop-opacity=".1"/>
              </linearGradient>
            </defs>
            <rect width="100" height="100" fill="url(#miraSky)"/>
            <circle cx="49" cy="47" r="33" fill="none" stroke="#8beaff" opacity=".45"/>
            <path d="M22 87 Q25 75 40 69 Q34 62 24 66 C36 53 21 28 44 21 C56 17 68 25 66 37 L65 41 L70 48 L66 50 Q66 59 61 59 L55 59 Q51 68 63 72 Q76 76 78 87Z" fill="url(#miraGlow)" stroke="#75eaff"/>
            <path fill="#dcffff" d="M77 12l2 7 7 2-7 2-2 7-2-7-7-2 7-2zM17 50l1 4 4 1-4 1-1 4-1-4-4-1 4-1z"/>
          </svg>
        </div>
        <div class="apps-card-body">
          <h3>Earnly Realms</h3>
          <p>Talk with Mira and see her in your room through your iPhone camera.</p>
          <span class="apps-status">Private preview</span>
          <div class="apps-actions">
            <button class="apps-launch" type="button" id="meetMira">Meet Mira</button>
          </div>
        </div>
      </article>`;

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
  if ([html,catalog].some(page => page.split('</body>').length !== 2 || /realms-preview\.js|id="meetMira"/.test(page))
      || [...catalog.matchAll(heading)].length !== 1) {
    throw new Error('Missing or ambiguous Realms launch location');
  }
  await writeFile(home,html.replace('</body>',homeButton + script + '</body>'));
  await writeFile(apps,catalog.replace(heading,match => match + card).replace('</body>',script + '</body>'));
  await writeFile(join(directory,'realms-preview.js'),launcher);
}
