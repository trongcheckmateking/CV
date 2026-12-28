import { makeRecovery } from './recover.js';
import { motionHeight, motionWidth, motionRegion } from '../core/motion.js';
import { openYOLOX } from './yolox.js';
import { openPose } from './pose.js';
import { seekTo } from './video.js';
import { AnalysisSession } from '../core/session.js';

const poseError =
  'Không thể chạy mô hình tư thế. Dùng Chrome hoặc Edge mới có WebGL 2. Có thể bỏ chọn tìm té ngã và chỉ thử vùng đồ vật.';

function makeTileReader(source, zone) {
  const tile = document.createElement('canvas');
  tile.width = 64;
  tile.height = 64;
  const ctx = tile.getContext('2d', { willReadFrequently: true });
  return () => {
    ctx.drawImage(
      source,
      zone.x * source.width,
      zone.y * source.height,
      zone.w * source.width,
      zone.h * source.height,
      0,
      0,
      tile.width,
      tile.height,
    );
    return ctx.getImageData(0, 0, tile.width, tile.height).data;
  };
}

function makeMotionReader(source) {
  const tile = document.createElement('canvas');
  tile.width = motionWidth;
  tile.height = motionHeight;
  const ctx = tile.getContext('2d', { willReadFrequently: true });
  let previous;
  return () => {
    ctx.drawImage(source, 0, 0, motionWidth, motionHeight);
    const current = ctx.getImageData(0, 0, motionWidth, motionHeight).data;
    const region = previous ? motionRegion(previous, current, source.width / source.height) : null;
    previous = current;
    return region;
  };
}

// One decoded sample at a time. Never draw overlays into the reference image.
export async function* analyze(
  video,
  { rate, usePose, zone, category, useZoom = false, limit = Infinity },
  isStopped,
) {
  const raw = document.createElement('canvas');
  const scale = Math.min(1, 896 / video.videoWidth, 768 / video.videoHeight);
  raw.width = Math.round(video.videoWidth * scale);
  raw.height = Math.round(video.videoHeight * scale);
  const ctx = raw.getContext('2d', { willReadFrequently: true });
  const recover = usePose && useZoom ? makeRecovery(raw) : null;
  const readMotion = usePose ? makeMotionReader(raw) : null;
  const sample = zone ? makeTileReader(raw, zone) : null;
  const loading = performance.now();
  let engine = null;
  if (usePose) {
    try {
      engine = await openPose();
    } catch (cause) {
      throw new Error(poseError, { cause });
    }
  }
  let detect = null;
  if (category) {
    try {
      detect = await openYOLOX();
    } catch (cause) {
      throw new Error(
        'Không thể nạp YOLOX. Hãy thử Chrome hoặc Edge mới, hoặc tắt theo dõi đồ vật.',
        { cause },
      );
    }
  }
  const loadMs = performance.now() - loading;
  const session = new AnalysisSession({
    pose: usePose,
    zone,
    category,
    rate,
    aspect: raw.width / raw.height,
  });
  const began = performance.now();
  for (let i = 0; i / rate < Math.min(video.duration, limit) && !isStopped(); i++) {
    const t = i / rate;
    const start = performance.now();
    await seekTo(video, t);
    if (isStopped()) break;
    ctx.drawImage(video, 0, 0, raw.width, raw.height);
    const decoded = performance.now();
    let points = null,
      recoveredPoints;
    const motion = readMotion?.() ?? null;
    if (engine) {
      try {
        points = engine.detect(raw).landmarks[0];
        recoveredPoints = recover?.(engine, motion, points);
      } catch (cause) {
        throw new Error(poseError, { cause });
      }
    }
    const posed = performance.now();
    const detections = detect ? await detect(raw) : [];
    const inferred = performance.now();
    const result = session.push(t, points, sample?.(), detections, motion, recoveredPoints);
    if ((i + 1) / rate >= video.duration) {
      const pending = session.fall?.finish(video.duration);
      if (pending) result.events.push(pending);
    }
    const timing = {
      loadMs,
      decode: decoded - start,
      pose: posed - decoded,
      detect: inferred - posed,
      frame: performance.now() - start,
    };
    yield {
      ...result,
      timing,
      points,
      recoveredPoints,
      motion,
      elapsed: (performance.now() - began) / 1000,
    };
  }
}
