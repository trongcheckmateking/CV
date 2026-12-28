// Test-only adapter. Run the real video pipeline and replay its observations through
// the same fall rule to inspect state. No images or raw landmarks leave the page.
import { analyze } from '../src/browser/analyze.js';
import { FallDetector } from '../src/core/fall-detector.js';
import { torso, FallRule } from '../src/core/fall.js';

export async function inspect(rate, useZoom = false) {
  const video = document.getElementById('movie');
  const aspect = video.videoWidth / video.videoHeight;
  const current = new FallDetector();
  const rule = new FallRule();
  const original = new FallRule({ hysteresis: false });
  const rows = [];
  const options = { rate, useZoom, usePose: true, zone: null };
  for await (const sample of analyze(video, options, () => false)) {
    const t = rows.length / rate;
    const body = torso(sample.points, aspect);
    const before = rule.candidate;
    const evt = rule.push(t, body);
    const baseline = original.push(t, body);
    const reference = rule.candidate?.prev ?? before?.prev;
    const predicted = current.push(t, body, sample.motion, torso(sample.recoveredPoints, aspect));
    const actual = sample.events.find((e) => e.kind === 'fall');
    if (JSON.stringify(predicted) !== JSON.stringify(actual))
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
      v03: actual?.mode ?? null,
      v03Start: actual?.start ?? null,
      recovered: !!sample.recoveredPoints,
      motionY: sample.motion?.y ?? null,
      motionTop: sample.motion?.top ?? null,
      reviewV02: t + 1 / rate >= video.duration && !!rule.candidate?.deep,
      review: sample.events.some((e) => e.kind === 'review'),
      confirmed: evt?.mode ?? null,
      baseline: baseline?.mode ?? null,
    });
  }
  return { duration: video.duration, rows };
}
