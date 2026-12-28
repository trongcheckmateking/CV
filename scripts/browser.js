import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

// Run the exact packaged page with the network disabled. Video bytes stay on disk.
export async function withApp(work) {
  const binary =
    process.env.CHROME_PATH ||
    ['/usr/bin/google-chrome', '/usr/bin/chromium'].find((path) => existsSync(path));
  const browser = await chromium.launch({
    ...(binary ? { executablePath: binary } : { channel: 'chrome' }),
    args: ['--enable-unsafe-swiftshader'],
  });
  try {
    const page = await browser.newPage({ offline: true, viewport: { width: 1280, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (req) => {
      if (/^https?:/.test(req.url())) errors.push('Unexpected HTTP request');
    });
    await page.setContent(await readFile('dist/SafeVision.html', 'utf8'));
    async function load(filename) {
      await page.setInputFiles('#file', filename);
      await page.locator('#overlay').waitFor({ state: 'visible', timeout: 12000 });
    }
    async function analyze() {
      await page.click('#start');
      await page.waitForFunction(() => !document.getElementById('pose').disabled, null, {
        timeout: 180000,
      });
      const status = await page.innerText('#status');
      if (!status.startsWith('Hoàn tất')) throw new Error(status);
      return status;
    }
    await work({ page, load, analyze });
    if (errors.length) throw new Error(errors.join('\n'));
  } finally {
    await browser.close();
  }
}
