import { exposureGain, brighten } from '../core/exposure.js';
import { analyze, makeMotionReader } from './analyze.js';
import { openPose, openCrop } from './pose.js';
import { openYOLOX } from './yolox.js';
import { torsoColor } from './appearance.js';
import { posture } from '../core/posture.js';
import { crops } from '../core/sequence.js';
import { Watch, Cadence, TileSchedule } from '../core/watch.js';
function surface(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext('2d', { willReadFrequently: true });
}
export async function createWatch(
  w,
  h,
  {
    tiles = true,
    items = false,
    adaptive = false,
    rest,
    profile = 'auto',
    lowLight = false,
    enhanced = true,
    inspect,
  } = {},
) {
  const scale = Math.min(1, 896 / w, 768 / h);
  const W = Math.round(w * scale),
    H = Math.round(h * scale),
    aspect = W / H;
  const state = new Watch({ aspect, enhanced, items, rest, rate: adaptive ? 8 : 5 });
  const net = await openPose(true),
    detector = items ? await openYOLOX() : null;
  const raw = surface(W, H),
    small = surface(48, 32),
    cadence = new Cadence(),
    schedule = new TileSchedule();
  const regions = tiles ? crops(W, H).map((r) => ({ ...r, ctx: surface(r.width, H) })) : [];
  let prev, current, tracked;
  const classic = profile === 'classic' || (profile === 'auto' && aspect < 1.36);
  // Only wide, dual adaptive sessions allocate a second pose instance.
  const cropper = !classic && adaptive && items && regions.length === 2 ? await openCrop() : null;
  const observe = !classic && makeMotionReader(raw.canvas, true);
  // Single-camera mode retains the original recovery, background motion
  // and knee/seat rules. Never combine IDs across the two engines.
  const iterator =
    classic &&
    analyze(
      { videoWidth: W, videoHeight: H, duration: Infinity },
      {
        rate: 5,
        usePose: true,
        useZoom: true,
        useFocus: true,
        usePosture: true,
        useStability: true,
        useKnee: true,
        useSeat: true,
        usePeople: true,
        useRecovery: true,
        useEdge: true,
        useAxis: true,
        useMargin: true,
        frameSource: () => current,
        inspectPeople: (r) => {
          tracked = r.tracked;
        },
      },
      () => false,
    );
  function read(ctx, x = 0, landmarks = net.detect(ctx.canvas).landmarks) {
    return landmarks
      .map((points) =>
        posture(
          points.map((p) => ({ ...p, x: (p.x * ctx.canvas.width + x) / W })),
          aspect,
        ),
      )
      .filter(Boolean);
  }
  return async (source, t, clock = t) => {
    raw.drawImage(source, 0, 0, W, H);
    small.drawImage(raw.canvas, 0, 0, 48, 32);
    const img = small.getImageData(0, 0, 48, 32).data;
    const gain = lowLight ? exposureGain(img) : 1;
    if (gain > 1) brighten(img, gain);
    let n = 0;
    if (prev)
      for (let i = 0; i < img.length; i += 4)
        if (
          Math.abs(img[i] - prev[i]) +
            Math.abs(img[i + 1] - prev[i + 1]) +
            Math.abs(img[i + 2] - prev[i + 2]) >
          75
        )
          n++;
    const motion = !prev || n >= 8;
    prev = img;
    if (!cadence.due(clock, motion, adaptive, classic ? 4 : 2)) return;
    if (gain > 1) {
      const frame = raw.getImageData(0, 0, W, H);
      brighten(frame.data, gain);
      raw.putImageData(frame, 0, 0);
    }
    // Start YOLOX before synchronous pose inference. Always settle both jobs.
    const objects = detector?.(raw.canvas);
    objects?.catch(() => {});
    if (classic) {
      current = { at: t, canvas: raw.canvas };
      await iterator.next();
      const people = tracked.visible.map(({ id, body }) => ({ id, body }));
      const events = tracked.events
        .filter((e) => e.kind === 'fall' && e.repeatOf == null)
        .map((e) => ({
          kind: 'fall',
          at: t,
          id: e.person,
          detail: e.detail,
          rest: undefined,
        }));
      const result = state.finish(t, people, events, objects ? await objects : []);
      if (result.events.length || state.follow.states.size) cadence.until = clock + 1.5;
      return {
        ...result,
        parallel: detector?.parallel,
        t,
        rate: cadence.rate,
        aspect,
        profile: 'classic',
      };
    }
    const full = read(raw),
      extra = [];
    let passes = 1;
    let parallelCrop = false;
    if (regions.length && schedule.due(clock, full.length, adaptive && items)) {
      const [left, right] = regions;
      for (const { ctx, x, width } of regions)
        ctx.drawImage(raw.canvas, x, 0, width, H, 0, 0, width, H);
      const job = cropper?.(right.ctx.getImageData(0, 0, right.width, H));
      extra.push(...read(left.ctx, left.x));
      const landmarks = await job;
      parallelCrop = !!landmarks;
      extra.push(...read(right.ctx, right.x, landmarks));
      passes += 2;
    }
    const all = [...full, ...extra];
    for (const b of all) if (b.length < 1) b.color = torsoColor(raw, b);
    const observation = observe();
    inspect?.(t, all, observation);
    const boxes = objects ? await objects : [];
    const result = state.step(t, all, boxes, observation);
    schedule.observe(clock, result.people, boxes);
    if (result.events.length || state.follow.states.size) cadence.until = clock + 1.5;
    return {
      ...result,
      parallel: detector?.parallel,
      t,
      passes,
      parallelCrop,
      profile: 'sequence',
      rate: cadence.rate,
      aspect,
    };
  };
}
