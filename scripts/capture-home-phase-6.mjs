import { mkdir, rm } from 'node:fs/promises';
import path from 'node:path';
import { webkit } from '@playwright/test';

const baseURL = process.env.HOME_CAPTURE_URL || 'http://127.0.0.1:4173';
const outputDir = path.resolve(process.env.HOME_CAPTURE_DIR || 'docs/previews/homepage-3-phase-6');
const videoDir = path.join(outputDir, '.video-temp');
await mkdir(outputDir, { recursive: true });
await rm(videoDir, { recursive: true, force: true });
await mkdir(videoDir, { recursive: true });

const browser = await webkit.launch();

async function settle(page) {
  await page.waitForLoadState('domcontentloaded');
  await page.locator('body.home-dashboard.home-polish-ready').waitFor();
  await page.waitForTimeout(700);
}

async function screenshotClip(page, firstSelector, lastSelector, filename) {
  const first = await page.locator(firstSelector).boundingBox();
  const last = await page.locator(lastSelector).boundingBox();
  if (!first || !last) throw new Error(`Unable to capture ${firstSelector} through ${lastSelector}`);
  const top = Math.max(0, first.y - 6);
  const bottom = last.y + last.height + 6;
  await page.screenshot({
    path: path.join(outputDir, filename),
    type: 'jpeg',
    quality: 90,
    clip: { x: 0, y: top, width: 390, height: bottom - top }
  });
}

async function createGuestEvidence() {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.goto(`${baseURL}/index.html`);
  await settle(page);
  await page.screenshot({ path: path.join(outputDir, '03-after-full.jpg'), type: 'jpeg', quality: 90, fullPage: true });
  await page.evaluate(() => scrollTo(0, 0));
  await page.screenshot({ path: path.join(outputDir, '04-after-viewport.jpg'), type: 'jpeg', quality: 90 });
  await page.locator('.home-arcade-header').screenshot({ path: path.join(outputDir, '05-header.jpg'), type: 'jpeg', quality: 92 });
  await page.locator('.home-continue').screenshot({ path: path.join(outputDir, '06-continue-playing.jpg'), type: 'jpeg', quality: 92 });
  await screenshotClip(page, '#homeQuickHeading', '#homeQuickGames', '07-quick-games.jpg');
  await screenshotClip(page, '#homeAdventureHeading', '#homeAdventureGames', '08-big-adventure-games.jpg');
  await page.locator('#dailyGift').screenshot({ path: path.join(outputDir, '09-daily-rewards.jpg'), type: 'jpeg', quality: 92 });
  await page.locator('.home-explore').screenshot({ path: path.join(outputDir, '10-arcade-shortcuts.jpg'), type: 'jpeg', quality: 92 });
  await page.locator('.bottom-nav').screenshot({ path: path.join(outputDir, '11-bottom-navigation.jpg'), type: 'jpeg', quality: 92 });
  await page.screenshot({ path: path.join(outputDir, '12-guest-experience.jpg'), type: 'jpeg', quality: 90, fullPage: true });
  await context.close();
}

async function createSignedInEvidence() {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.route('**/cloud.js', route => route.fulfill({ contentType: 'application/javascript', body: `
    window.EarnlyCloud={
      session:async()=>({access_token:'fixture',user:{id:'fixture-player',is_anonymous:false}}),
      user:async()=>({id:'fixture-player',is_anonymous:false}),
      walletInfo:async()=>({balance:'12345'}),
      profile:async()=>({username:'DREAMER'}),
      dailyGiftStatus:async()=>({owner:'fixture-player',claimed:false,resetting:false,serverTime:Date.now(),sampledAt:performance.now()}),
      claimDailyGift:async()=>({owner:'fixture-player',claimed:true,amount:10,balance:'12355',resetsAt:Date.now()+86400000,serverTime:Date.now(),sampledAt:performance.now()})
    };
  ` }));
  await page.goto(`${baseURL}/index.html`);
  await settle(page);
  await page.locator('#homeHeaderName').waitFor();
  await page.screenshot({ path: path.join(outputDir, '13-signed-in-experience.jpg'), type: 'jpeg', quality: 90, fullPage: true });
  await page.evaluate(() => scrollTo(0, 0));
  await page.locator('.home-arcade-header').screenshot({ path: path.join(outputDir, '14-signed-in-header.jpg'), type: 'jpeg', quality: 92 });
  await context.close();
}

async function createInteractionDemo() {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 1,
    recordVideo: { dir: videoDir, size: { width: 390, height: 844 } }
  });
  const page = await context.newPage();
  await page.goto(`${baseURL}/index.html`);
  await settle(page);
  await page.evaluate(() => scrollTo({ top: 360, behavior: 'smooth' }));
  await page.waitForTimeout(900);
  await page.locator('#homeQuickGames').evaluate(node => node.scrollTo({ left: 220, behavior: 'smooth' }));
  await page.waitForTimeout(900);
  await page.evaluate(() => scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' }));
  await page.waitForTimeout(900);
  await page.locator('#arcadeChatButton').click();
  await page.waitForTimeout(900);
  const close = page.locator('#arcadeChatDialog [data-close],#arcadeChatDialog button[aria-label*="Close"]');
  if (await close.count()) await close.first().click();
  await page.evaluate(() => scrollTo({ top: 0, behavior: 'smooth' }));
  await page.waitForTimeout(900);
  const video = page.video();
  await context.close();
  if (video) await video.saveAs(path.join(outputDir, '15-homepage-interaction-demo.webm'));
}

try {
  await createGuestEvidence();
  await createSignedInEvidence();
  await createInteractionDemo();
} finally {
  await browser.close();
  await rm(videoDir, { recursive: true, force: true });
}

console.log(`Captured Phase 6 visual evidence in ${outputDir}`);
