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
  net = await createPose(numPoses, 0.45, 0.45);
  count = numPoses;
  return net;
}

// A separate single-person model instance only for a spatially gated patch.
// Never relax the detector used on the whole image or change its options.
let local;
export function openLocalPose() {
  return (local ??= createPose(1, 0.18, 0.32).catch((error) => {
    local = null;
    throw error;
  }));
}

async function createPose(numPoses, minPoseDetectionConfidence, minPosePresenceConfidence) {
  async function assetURL(id, type) {
    return URL.createObjectURL(new Blob([await unpack(id)], { type }));
  }
  const { PoseLandmarker } = await import(await assetURL('mp', 'application/javascript'));
  const assets = {
    wasmLoaderPath: await assetURL('js', 'application/javascript'),
    wasmBinaryPath: await assetURL('wasm', 'application/wasm'),
  };
  return PoseLandmarker.createFromOptions(assets, {
    baseOptions: { modelAssetBuffer: await unpack('model'), delegate: 'CPU' },
    runningMode: 'IMAGE',
    numPoses,
    minPoseDetectionConfidence,
    minPosePresenceConfidence,
  });
}
