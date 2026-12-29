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
