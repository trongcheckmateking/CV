// Keep the event clock on the requested grid. A seek exactly at the start of
// an MP4 frame can round down by one microsecond in Chromium (e.g. 8.2 s).
export function sampleTime(t, duration) {
  return t > 0 && t + 0.001 < duration ? t + 0.001 : t;
}

export function seekTo(video, t) {
  if (!video.seeking && Math.abs(video.currentTime - t) < 0.0001 && video.readyState >= 2)
    return Promise.resolve();
  return new Promise((resolve, reject) => {
    const timer = setTimeout(bad, 12000);
    function clean() {
      clearTimeout(timer);
      video.removeEventListener('seeked', done);
      video.removeEventListener('error', bad);
    }
    function done() {
      clean();
      // Under CPU contention Chromium can fire seeked while drawImage still
      // reads the previous frame. Give the compositor a turn before sampling.
      // In a background tab animation frames can be suspended indefinitely.
      const fallback = setTimeout(() => {
        cancelAnimationFrame(frame);
        resolve();
      }, 80);
      const frame = requestAnimationFrame(() => {
        clearTimeout(fallback);
        resolve();
      });
    }
    function bad() {
      clean();
      reject(new Error('Video bị gián đoạn khi tua. Hãy thử clip ngắn mã hóa H.264.'));
    }
    video.addEventListener('seeked', done);
    video.addEventListener('error', bad);
    video.currentTime = t;
  });
}

// VideoFrame exposes presentation time and duration in microseconds. A
// legitimate repeat (e.g. 8 samples/s from 5 FPS) must not trigger a retry.
// Read at most one extra frame, and keep the old path on unsupported browsers.
export async function seekStable(video, t, Frame = globalThis.VideoFrame) {
  const target = sampleTime(t, video.duration);
  await seekTo(video, target);
  if (!t || !Frame) return;
  let frame,
    expired = false;
  try {
    frame = new Frame(video);
    expired = frame.duration > 0 && frame.timestamp + frame.duration <= Math.round(t * 1e6);
  } catch {
    return;
  } finally {
    frame?.close();
  }
  if (expired && target + 0.001 < video.duration) await seekTo(video, target + 0.001);
}
