import { unpack } from './assets.js';
import { size, packBGR, decodeYOLOX } from '../core/yolox.js';

let detector;
export async function openYOLOX() {
  if (detector) return detector;
  const url = URL.createObjectURL(
    new Blob([await unpack('ort')], { type: 'application/javascript' }),
  );
  const ort = await import(url);
  ort.env.wasm.numThreads = 1;
  // With file://, the blob module and the page can report different origins.
  // Supply both URLs so ORT never resolves a sibling .mjs relative to the HTML.
  ort.env.wasm.wasmPaths = {
    mjs: URL.createObjectURL(
      new Blob([await unpack('ortLoader')], { type: 'application/javascript' }),
    ),
    wasm: URL.createObjectURL(new Blob([await unpack('ortWasm')], { type: 'application/wasm' })),
  };
  const session = await ort.InferenceSession.create(await unpack('yolox'), {
    executionProviders: ['wasm'],
  });
  const view = document.createElement('canvas');
  view.width = size;
  view.height = size;
  const ctx = view.getContext('2d', { willReadFrequently: true });
  detector = async (raw) => {
    const ratio = size / Math.max(raw.width, raw.height);
    const width = Math.max(1, Math.floor(raw.width * ratio)),
      height = Math.max(1, Math.floor(raw.height * ratio));
    ctx.fillStyle = '#727272';
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(raw, 0, 0, width, height);
    const data = packBGR(ctx.getImageData(0, 0, size, size).data);
    const tensor = new ort.Tensor('float32', data, [1, 3, size, size]);
    const output = await session.run({ images: tensor });
    return decodeYOLOX(output.output.data, width, height);
  };
  return detector;
}
