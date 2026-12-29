import { unpack } from './assets.js';
let net = null;
let count;
export async function openPose(useFocus = false) {
  const numPoses = useFocus ? 3 : 1;
  if (net) {
    if (count !== numPoses) {
      await net.setOptions({ numPoses });
      count = numPoses;
    }
    return net;
  }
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
    numPoses,
    minPoseDetectionConfidence: 0.45,
    minPosePresenceConfidence: 0.45,
  });
  count = numPoses;
  return net;
}
