// Test-only adapter. Run the real video pipeline and replay its observations through
// the same fall rule to inspect state. No images or raw landmarks leave the page.
import { analyze } from '../src/browser/analyze.js';
import { torso, FallRule } from '../src/core/fall.js';

export async function inspect(rate) {
  const video = document.getElementById('movie');
  const aspect = video.videoWidth / video.videoHeight;
  const rule = new FallRule();
  const rows = [];
  const options = { rate, usePose: true, zone: null };
  for await (const sample of analyze(video, options, () => false)) {
    const t = rows.length / rate;
    const body = torso(sample.points, aspect);
    const before = rule.candidate;
    const evt = rule.push(t, body);
    const reference = rule.candidate?.prev ?? before?.prev;
    const actual = sample.events.find((e) => e.kind === 'fall');
    if (JSON.stringify(evt) !== JSON.stringify(actual))
      throw new Error('Kết quả chạy lại lệch với AnalysisSession.');
    rows.push({
      t,
      centerY: body?.y ?? null,
      up: body?.up ?? null,
      length: body?.length ?? null,
      referenceT: reference?.t ?? null,
      dropInTorsoLengths: reference && body ? (body.y - reference.y) / reference.length : null,
      standingSamples: rule.history.length,
      candidate: rule.candidate?.mode ?? null,
      since: rule.candidate?.t ?? null,
      confirmed: evt?.mode ?? null,
    });
  }
  return { duration: video.duration, rows };
}
