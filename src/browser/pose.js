// Đọc mô hình đã nén ngay trong tệp HTML. Không cần máy chủ.
async function unpack(id) {
  const raw = atob(document.getElementById(id).textContent.trim());
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return new Uint8Array(
    await new Response(
      new Blob([out]).stream().pipeThrough(new DecompressionStream('gzip')),
    ).arrayBuffer(),
  );
}
let net = null;
export async function openPose() {
  if (net) return net;
  async function assetURL(id, type) {
    return URL.createObjectURL(new Blob([await unpack(id)], { type }));
  }
  const { PoseLandmarker } = await import(await assetURL('mp', 'application/javascript'));
  const assets = {
    wasmLoaderPath: await assetURL('js', 'application/javascript'),
    wasmBinaryPath: await assetURL('wasm', 'application/wasm'),
  };
  net = await PoseLandmarker.createFromOptions(assets, {
    baseOptions: { modelAssetBuffer: await unpack('model'), delegate: 'CPU' },
    runningMode: 'IMAGE',
    numPoses: 1,
    minPoseDetectionConfidence: 0.45,
    minPosePresenceConfidence: 0.45,
  });
  return net;
}
