import { analyze } from './analyze.js';
import { compareRuns, rates, summarize } from '../core/performance.js';

// Rotate the order so every sampling rate appears once per position.
export async function benchmark(video, options, stopped, progress) {
  const limit = Math.min(5, video.duration);
  if (limit < 1) throw Error('Chọn clip dài ít nhất một giây để đo hiệu năng.');
  let warmup;
  for await (const sample of analyze(video, { ...options, rate: 5, limit: 0.2 }, stopped))
    warmup = sample.timing;
  if (stopped()) return;
  const runs = [];
  for (let round = 0; round < 3; round++) {
    for (let i = 0; i < 3; i++) {
      const rate = rates[(round + i) % 3];
      const timings = [];
      let elapsed = 0;
      for await (const result of analyze(video, { ...options, rate, limit }, stopped)) {
        timings.push(result.timing);
        elapsed = result.elapsed;
        progress(runs.length + 1, rate, Math.min(1, timings.length / (limit * rate)));
      }
      if (stopped()) return;
      runs.push(summarize(rate, timings, limit, elapsed));
    }
  }
  const usePeople = !!(
    options.usePeople &&
    options.useSeat &&
    options.useKnee &&
    options.useStability &&
    options.usePosture &&
    options.useFocus &&
    options.useZoom &&
    options.usePose &&
    options.reacquire !== false
  );
  return {
    version: '0.16',
    usePeople,
    useRecovery: usePeople && !!options.useRecovery,
    useEdge: usePeople && !!options.useRecovery && !!options.useEdge,
    useAxis: usePeople && !!options.useRecovery && !!options.useEdge && !!options.useAxis,
    useMargin:
      usePeople &&
      !!options.useRecovery &&
      !!options.useEdge &&
      !!options.useAxis &&
      !!options.useMargin,
    useHints: usePeople && !!options.useRecovery && !!options.useHints,
    useSeat:
      !!options.usePose &&
      !!options.usePosture &&
      !!options.useStability &&
      !!options.useKnee &&
      !!options.useSeat,
    useKnee:
      !!options.usePose && !!options.usePosture && !!options.useStability && !!options.useKnee,
    useStability: !!options.usePose && !!options.usePosture && !!options.useStability,
    usePosture: !!options.usePose && !!options.usePosture,
    reacquire:
      !!options.usePose && !!options.useZoom && !!options.useFocus && options.reacquire !== false,
    focus: !!options.usePose && !!options.useFocus,
    width: video.videoWidth,
    height: video.videoHeight,
    limit,
    pose: options.usePose,
    zoom: !!options.useZoom,
    secondary: !!options.useZoom && options.useSecondary !== false,
    category: options.category,
    zone: Boolean(options.zone),
    warmup,
    runs,
    summary: compareRuns(runs),
  };
}
