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

// One decoded sample at a time. Never draw overlays into the reference image.
export async function* analyze(video, { rate, usePose, zone }, isStopped) {
  const raw = document.createElement('canvas');
  const scale = Math.min(1, 896 / video.videoWidth, 768 / video.videoHeight);
  raw.width = Math.round(video.videoWidth * scale);
  raw.height = Math.round(video.videoHeight * scale);
  const ctx = raw.getContext('2d', { willReadFrequently: true });
  const sample = zone ? makeTileReader(raw, zone) : null;
  let engine = null;
  if (usePose) {
    try {
      engine = await openPose();
    } catch (cause) {
      throw new Error(poseError, { cause });
    }
  }
  const session = new AnalysisSession({ pose: usePose, zone, aspect: raw.width / raw.height });
  const began = performance.now();
  for (let i = 0; i / rate < video.duration && !isStopped(); i++) {
    const t = i / rate;
    await seekTo(video, t);
    if (isStopped()) break;
    ctx.drawImage(video, 0, 0, raw.width, raw.height);
    let points = null;
    if (engine) {
      try {
        points = engine.detect(raw).landmarks[0];
      } catch (cause) {
        throw new Error(poseError, { cause });
      }
    }
    const result = session.push(t, points, sample?.());
    yield { ...result, points, elapsed: (performance.now() - began) / 1000 };
  }
}
