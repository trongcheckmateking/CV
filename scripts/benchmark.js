import { execFile } from 'node:child_process';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { cpus, platform } from 'node:os';
import { promisify } from 'node:util';
import { withApp } from './browser.js';

const [file, mode = 'both', distance = mode === 'items' ? 'off' : 'zoom', target = 'single'] =
  process.argv.slice(2);
if (
  !file ||
  !['pose', 'items', 'both'].includes(mode) ||
  !['off', 'zoom'].includes(distance) ||
  ![
    'single',
    'focus',
    'rescue',
    'posture',
    'stable',
    'knee',
    'seat',
    'people',
    'recovery',
    'edge',
    'axis',
  ].includes(target) ||
  (mode === 'items' && target !== 'single') ||
  (['rescue', 'posture', 'stable', 'knee', 'seat', 'people', 'recovery', 'edge', 'axis'].includes(
    target,
  ) &&
    distance !== 'zoom') ||
  (mode === 'items' && distance === 'zoom')
) {
  console.error(
    'Dùng npm run benchmark -- "clip.mp4" [pose|items|both] [off|zoom] [single|focus|rescue|posture|stable|knee|seat|people|recovery|edge|axis]',
  );
  process.exit(1);
}

// Sum of resident pages of the dedicated browser's processes. Shared pages may
// count more than once. Missing OS tools must not prevent a timing measurement.
const exec = promisify(execFile);
async function rssMiB(processes) {
  const ids = processes
    .map((p) => Number(p.id))
    .filter((id) => Number.isInteger(id) && id > 0)
    .join(',');
  if (!ids) return null;
  try {
    const win = platform() === 'win32';
    const { stdout } = win
      ? await exec('powershell.exe', [
          '-NoProfile',
          '-NonInteractive',
          '-Command',
          '(Get-Process -Id ' + ids + ' -ErrorAction SilentlyContinue).WorkingSet64',
        ])
      : await exec('ps', ['-o', 'rss=', '-p', ids]);
    const sum = stdout
      .trim()
      .split(/\s+/)
      .reduce((n, s) => n + Number(s), 0);
    return Number.isFinite(sum) && sum > 0 ? sum / (win ? 1048576 : 1024) : null;
  } catch {
    return null;
  }
}
await withApp(async ({ page, load }) => {
  await load(file);
  await page.setChecked('#pose', mode !== 'items');
  if (mode !== 'items') await page.setChecked('#zoom', distance === 'zoom');
  if (mode !== 'items') await page.setChecked('#focus', target !== 'single');
  if (target !== 'single' && distance === 'zoom')
    await page.setChecked(
      '#rescue',
      [
        'rescue',
        'posture',
        'stable',
        'knee',
        'seat',
        'people',
        'recovery',
        'edge',
        'axis',
      ].includes(target),
    );
  if (
    ['rescue', 'posture', 'stable', 'knee', 'seat', 'people', 'recovery', 'edge', 'axis'].includes(
      target,
    )
  )
    await page.setChecked(
      '#posture',
      ['posture', 'stable', 'knee', 'seat', 'people', 'recovery', 'edge', 'axis'].includes(target),
    );
  if (['posture', 'stable', 'knee', 'seat', 'people', 'recovery', 'edge', 'axis'].includes(target))
    await page.setChecked(
      '#stability',
      ['stable', 'knee', 'seat', 'people', 'recovery', 'edge', 'axis'].includes(target),
    );
  if (['stable', 'knee', 'seat', 'people', 'recovery', 'edge', 'axis'].includes(target))
    await page.setChecked(
      '#knee',
      ['knee', 'seat', 'people', 'recovery', 'edge', 'axis'].includes(target),
    );
  if (['knee', 'seat', 'people', 'recovery', 'edge', 'axis'].includes(target))
    await page.setChecked('#seat', ['seat', 'people', 'recovery', 'edge', 'axis'].includes(target));
  if (['seat', 'people', 'recovery', 'edge', 'axis'].includes(target))
    await page.setChecked('#people', ['people', 'recovery', 'edge', 'axis'].includes(target));
  if (['people', 'recovery', 'edge', 'axis'].includes(target))
    await page.setChecked('#recovery', ['recovery', 'edge', 'axis'].includes(target));
  if (['recovery', 'edge', 'axis'].includes(target))
    await page.setChecked('#edge', ['edge', 'axis'].includes(target));
  if (['edge', 'axis'].includes(target)) await page.setChecked('#axis', target === 'axis');
  await page.setChecked('#track', mode !== 'pose');
  const browser = page.context().browser();
  const cdp = await browser.newBrowserCDPSession();
  const cpu = new Map();
  let cpuSeconds = 0,
    peakMiB = null,
    reads = 0;
  async function sample() {
    const { processInfo } = await cdp.send('SystemInfo.getProcessInfo');
    for (const { id, cpuTime } of processInfo) {
      if (cpu.has(id)) cpuSeconds += Math.max(0, cpuTime - cpu.get(id));
      cpu.set(id, cpuTime);
    }
    const rss = await rssMiB(processInfo);
    if (rss !== null) {
      peakMiB = Math.max(peakMiB ?? 0, rss);
      reads++;
    }
  }
  await sample();
  const begin = performance.now();
  await page.click('#bench');
  while (await page.locator('#pose').isDisabled()) {
    if (performance.now() - begin > 600000) throw Error('Đã chờ quá 10 phút khi đo hiệu năng.');
    await sample();
    await page.waitForTimeout(500);
  }
  const seconds = (performance.now() - begin) / 1000;
  await sample();
  if (!(await page.isVisible('#results'))) throw Error(await page.innerText('#benchState'));
  const pending = page.waitForEvent('download');
  await page.click('#exportBench');
  const report = JSON.parse(await readFile(await (await pending).path(), 'utf8'));
  if (
    report.reacquire !==
    ['rescue', 'posture', 'stable', 'knee', 'seat', 'people', 'recovery', 'edge', 'axis'].includes(
      target,
    )
  )
    throw Error('Sai cấu hình tìm lại khi mất dấu.');
  if (
    report.usePosture !==
    ['posture', 'stable', 'knee', 'seat', 'people', 'recovery', 'edge', 'axis'].includes(target)
  )
    throw Error('Sai cấu hình khụy gối.');
  if (report.useAxis !== (target === 'axis')) throw Error('Sai cấu hình 0.15.');
  if (report.useEdge !== ['edge', 'axis'].includes(target)) throw Error('Sai cấu hình 0.14.');
  if (report.useRecovery !== ['recovery', 'edge', 'axis'].includes(target))
    throw Error('Sai cấu hình 0.13.');
  if (report.usePeople !== ['people', 'recovery', 'edge', 'axis'].includes(target))
    throw Error('Sai cấu hình bám hai người.');
  if (report.useSeat !== ['seat', 'people', 'recovery', 'edge', 'axis'].includes(target))
    throw Error('Sai cấu hình 0.11.');
  if (report.useKnee !== ['knee', 'seat', 'people', 'recovery', 'edge', 'axis'].includes(target))
    throw Error('Sai cấu hình 0.10.');
  if (
    report.useStability !==
    ['stable', 'knee', 'seat', 'people', 'recovery', 'edge', 'axis'].includes(target)
  )
    throw Error('Sai cấu hình 0.9.');
  if (report.focus !== (target !== 'single')) throw Error('Sai cấu hình bám người.');
  if (report.zoom !== (distance === 'zoom')) throw Error('Cấu hình tìm xa không khớp lượt đo.');
  report.machine = {
    platform: platform(),
    cpu: cpus()[0]?.model,
    logicalCpus: cpus().length,
    chromium: browser.version(),
    seconds,
    cpuSeconds,
    cpuCoreEquivalents: cpuSeconds / seconds,
    peakSummedRSSMiB: peakMiB,
    rssReads: reads,
  };
  await mkdir('runs', { recursive: true });
  const out = 'runs/benchmark-' + mode + '-' + distance + '-' + Date.now() + '.json';
  await writeFile(out, JSON.stringify(report, null, 2));
  console.table(
    report.summary.map((row) =>
      Object.fromEntries(Object.entries(row).map(([k, v]) => [k, Number(v.toFixed(2))])),
    ),
  );
  console.log(report.machine, out);
});
