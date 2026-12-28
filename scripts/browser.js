import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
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
    const html = 'dist/SafeVision.html';
    // On CI, exercise the exact file a student opens after extracting the artifact.
    // Other test environments may prohibit local file navigation by browser policy.
    if (process.env.GITHUB_ACTIONS === 'true' || process.env.SAFEVISION_OPEN_FILE === '1') {
      const url = pathToFileURL(html).href;
      await page.goto(url);
      if (page.url() !== url) throw Error('Chrome không mở được tệp HTML đã đóng gói.');
      console.log('Opened dist/SafeVision.html directly via file:// with networking disabled.');
    } else {
      await page.setContent(await readFile(html, 'utf8'));
    }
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
