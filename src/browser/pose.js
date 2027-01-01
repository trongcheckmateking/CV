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

import { background } from './worker.js';

// This factory runs entirely inside a classic worker. Input is transferred
// ImageData for one crop. The caller keeps its canvas for inline fallback.
async function cropRuntime({ mp, js, wasm, model }) {
  const url = (data, type = 'application/javascript') =>
    URL.createObjectURL(new Blob([data], { type }));
  const modules = [url(mp), url(js), url(wasm, 'application/wasm')];
  try {
    const { PoseLandmarker } = await import(modules[0]);
    const net = await PoseLandmarker.createFromOptions(
      { wasmLoaderPath: modules[1], wasmBinaryPath: modules[2] },
      {
        baseOptions: { modelAssetBuffer: model, delegate: 'CPU' },
        runningMode: 'IMAGE',
        numPoses: 3,
        minPoseDetectionConfidence: 0.45,
        minPosePresenceConfidence: 0.45,
      },
    );
    return (img) => net.detect(img).landmarks;
  } finally {
    for (const u of modules) URL.revokeObjectURL(u);
  }
}
let crop;
export function openCrop() {
  return (crop ??= (async () => {
    const [mp, js, wasm, model] = await Promise.all(['mp', 'js', 'wasm', 'model'].map(unpack));
    const run = await background({ mp, js, wasm, model }, cropRuntime);
    let failed = false;
    return async (img) => {
      if (failed) return;
      try {
        return await run(img);
      } catch {
        failed = true;
      }
    };
  })().catch(() => null));
}
