import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { webkit } from '@playwright/test';

const baselineURL = process.env.HOME_BASELINE_URL || 'http://127.0.0.1:4174/index.html';
const candidateURL = process.env.HOME_CANDIDATE_URL || 'http://127.0.0.1:4175/index.html';
const output = path.resolve(process.env.HOME_PERF_OUTPUT || 'docs/previews/homepage-3-phase-6/performance-comparison.json');
const runs = Number(process.env.HOME_PERF_RUNS || 7);
const browser = await webkit.launch();

const median = values => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
};

async function measure(url) {
  const samples = [];
  for (let index = 0; index < runs; index += 1) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    const origin = new URL(url).origin;
    await context.route('**/*', route => {
      const requestURL = route.request().url();
      if (requestURL.startsWith(origin) || requestURL.startsWith('data:') || requestURL.startsWith('blob:')) return route.continue();
      return route.abort();
    });
    const page = await context.newPage();
    await page.goto(url, { waitUntil: 'load' });
    await page.waitForTimeout(800);
    samples.push(await page.evaluate(() => {
      const navigation = performance.getEntriesByType('navigation')[0];
      const resources = performance.getEntriesByType('resource');
      const fcp = performance.getEntriesByName('first-contentful-paint')[0];
      return {
        domContentLoadedMs: navigation?.domContentLoadedEventEnd || 0,
        loadMs: navigation?.loadEventEnd || 0,
        firstContentfulPaintMs: fcp?.startTime || 0,
        localResourceCount: resources.length,
        encodedBodyBytes: resources.reduce((sum, entry) => sum + (entry.encodedBodySize || 0), 0),
        scrollWidth: document.documentElement.scrollWidth,
        viewportWidth: innerWidth,
        documentHeight: document.documentElement.scrollHeight
      };
    }));
    await context.close();
  }
  return {
    runs,
    medians: {
      domContentLoadedMs: median(samples.map(sample => sample.domContentLoadedMs)),
      loadMs: median(samples.map(sample => sample.loadMs)),
      firstContentfulPaintMs: median(samples.map(sample => sample.firstContentfulPaintMs)),
      localResourceCount: median(samples.map(sample => sample.localResourceCount)),
      encodedBodyBytes: median(samples.map(sample => sample.encodedBodyBytes)),
      documentHeight: median(samples.map(sample => sample.documentHeight))
    },
    stableWidth: samples.every(sample => sample.scrollWidth <= sample.viewportWidth),
    samples
  };
}

try {
  const baseline = await measure(baselineURL);
  const phase6 = await measure(candidateURL);
  const report = {
    measuredAt: new Date().toISOString(),
    engine: 'Playwright WebKit',
    viewport: '390x844',
    method: 'Median of seven local cold browser contexts; third-party requests blocked; 800ms settle.',
    baseline,
    phase6,
    delta: {
      domContentLoadedMs: phase6.medians.domContentLoadedMs - baseline.medians.domContentLoadedMs,
      loadMs: phase6.medians.loadMs - baseline.medians.loadMs,
      firstContentfulPaintMs: phase6.medians.firstContentfulPaintMs - baseline.medians.firstContentfulPaintMs,
      localResourceCount: phase6.medians.localResourceCount - baseline.medians.localResourceCount,
      encodedBodyBytes: phase6.medians.encodedBodyBytes - baseline.medians.encodedBodyBytes,
      documentHeight: phase6.medians.documentHeight - baseline.medians.documentHeight
    }
  };
  await writeFile(output, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
}
