import { unpack } from './assets.js';
import { size, packBGR, decodeYOLOX } from '../core/yolox.js';

// Self-contained so the page and its offline worker use exactly the same WASM
// session, input layout and model. Create blob URLs inside the executing realm.
async function runtime({ ort, ortLoader, ortWasm, yolox, width }) {
  const url = (bytes, type = 'application/javascript') =>
    URL.createObjectURL(new Blob([bytes], { type }));
  const lib = url(ort),
    mjs = url(ortLoader),
    wasm = url(ortWasm, 'application/wasm');
  try {
    const api = await import(lib);
    api.env.wasm.numThreads = 1;
    api.env.wasm.wasmPaths = { mjs, wasm };
    const session = await api.InferenceSession.create(yolox, { executionProviders: ['wasm'] });
    return async (data) => {
      const tensor = new api.Tensor('float32', data, [1, 3, width, width]);
      const output = await session.run({ images: tensor });
      return output.output.data;
    };
  } finally {
    for (const u of [lib, mjs, wasm]) URL.revokeObjectURL(u);
  }
}
function serve(create) {
  let run;
  self.onmessage = async ({ data: { id, payload } }) => {
    try {
      if (!run) {
        run = await create(payload);
        self.postMessage({ id });
      } else {
        const result = await run(payload);
        self.postMessage({ id, result }, [result.buffer]);
      }
    } catch {
      self.postMessage({ id, error: true });
    }
  };
}
async function background(assets) {
  const url = URL.createObjectURL(
    new Blob(['(' + serve.toString() + ')(' + runtime.toString() + ')'], {
      type: 'application/javascript',
    }),
  );
  let worker;
  try {
    worker = new Worker(url);
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
  const pending = new Map();
  let serial = 0,
    failed = false;
  function stop() {
    failed = true;
    worker.terminate();
    for (const { reject, timer } of pending.values()) {
      clearTimeout(timer);
      reject(Error('Không chạy được YOLOX trong Worker.'));
    }
    pending.clear();
  }
  worker.onerror = (event) => {
    event.preventDefault();
    stop();
  };
  worker.onmessageerror = stop;
  worker.onmessage = ({ data: { id, result, error } }) => {
    if (error) return stop();
    const p = pending.get(id);
    if (!p) return;
    pending.delete(id);
    clearTimeout(p.timer);
    p.resolve(result);
  };
  function request(payload) {
    return new Promise((resolve, reject) => {
      if (failed) return reject(Error('Worker đã dừng.'));
      const id = serial++;
      pending.set(id, { resolve, reject, timer: setTimeout(stop, 30000) });
      try {
        worker.postMessage({ id, payload }, payload.buffer ? [payload.buffer] : []);
      } catch {
        stop();
      }
    });
  }
  try {
    await request(assets);
  } finally {
    URL.revokeObjectURL(url);
  }
  return request;
}
async function load() {
  const [ort, ortLoader, ortWasm, yolox] = await Promise.all(
    ['ort', 'ortLoader', 'ortWasm', 'yolox'].map(unpack),
  );
  return { ort, ortLoader, ortWasm, yolox, width: size };
}
let detector;
export async function openYOLOX() {
  if (!detector)
    detector = createYOLOX().catch((error) => {
      detector = undefined;
      throw error;
    });
  return detector;
}
export async function createYOLOX(parallel = true) {
  const assets = await load();
  const worker = parallel ? await background(assets).catch(() => null) : null;
  const run = worker ?? (await runtime(assets));
  const view = document.createElement('canvas');
  view.width = size;
  view.height = size;
  const ctx = view.getContext('2d', { willReadFrequently: true });
  const detect = async (raw) => {
    const ratio = size / Math.max(raw.width, raw.height);
    const width = Math.max(1, Math.floor(raw.width * ratio)),
      height = Math.max(1, Math.floor(raw.height * ratio));
    ctx.fillStyle = '#727272';
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(raw, 0, 0, width, height);
    const data = packBGR(ctx.getImageData(0, 0, size, size).data);
    const output = await run(data);
    return decodeYOLOX(output, width, height);
  };
  detect.parallel = !!worker;
  return detect;
}
