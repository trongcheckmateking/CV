import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';

const modelURL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const sha = '59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a';
const cache = '.cache/pose_landmarker_lite.task';

async function loadModel(modelURL, sha, cache) {
  let model,
    downloaded = false;
  try {
    model = await readFile(cache);
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
    console.log('Downloading ' + cache);
    const res = await fetch(modelURL, { signal: AbortSignal.timeout(90000) });
    if (!res.ok) throw new Error('Model download failed: HTTP ' + res.status);
    model = Buffer.from(await res.arrayBuffer());
    downloaded = true;
  }
  if (createHash('sha256').update(model).digest('hex') !== sha)
    throw new Error('Unexpected model checksum. Check ' + cache + ' before retrying.');
  if (downloaded) {
    await mkdir('.cache', { recursive: true });
    await writeFile(cache, model);
  }
  return model;
}
const model = await loadModel(modelURL, sha, cache);
const yolox = await loadModel(
  'https://github.com/Megvii-BaseDetection/YOLOX/releases/download/0.1.1rc0/yolox_nano.onnx',
  'c789161ed43c8269fcd4e67c67eeeb4e80c622da2eb296a20bc6007bd18a0b7d',
  '.cache/yolox_nano.onnx',
);
const pkg = 'node_modules/@mediapipe/tasks-vision/';
const assets = {
  companyDemo: await readFile('assets/fall-company.mp4'),
  demo: await readFile('assets/fall-demo.mp4'),
  obliqueDemo: await readFile('assets/fall-oblique.mp4'),
  wideDemo: await readFile('assets/fall-wide.mp4'),
  mp: await readFile(pkg + 'vision_bundle.mjs'),
  js: await readFile(pkg + 'wasm/vision_wasm_internal.js'),
  wasm: await readFile(pkg + 'wasm/vision_wasm_internal.wasm'),
  model,
  yolox,
  ort: await readFile('node_modules/onnxruntime-web/dist/ort.wasm.min.mjs'),
  ortLoader: await readFile('node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs'),
  ortWasm: await readFile('node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm'),
};
const { outputFiles } = await build({
  entryPoints: ['src/ui/main.js'],
  bundle: true,
  format: 'iife',
  write: false,
  target: 'es2022',
  charset: 'utf8',
});
let page = await readFile('src/ui/index.html', 'utf8');
function fill(token, value) {
  if (!page.includes(token)) throw new Error('Missing placeholder ' + token);
  page = page.replace(token, () => value);
}
const css = await readFile('src/ui/style.css', 'utf8');
const notes = await readFile('experiments/integrated.md', 'utf8');
const rows = notes
  .split('\n')
  .filter((s) => /^\| [01]\./.test(s))
  .map((line) => {
    const cells = line.split('|').slice(1, -1);
    if (cells.length !== 4) throw Error('Sai cột nghiệm thu');
    return (
      '<tr>' +
      cells
        .map(
          (s) =>
            '<td>' +
            s.trim().replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;') +
            '</td>',
        )
        .join('') +
      '</tr>'
    );
  });
if (rows.length !== 10) throw Error('Thiếu mục nghiệm thu');
const board = (await readFile('src/ui/board.html', 'utf8')).replace('{{rows}}', () =>
  rows.join(''),
);
fill('{{board}}', board.replace('id="boardPanel"', 'id="boardPanel" hidden'));
fill('{{watch}}', await readFile('src/ui/watch.html', 'utf8'));
fill('/* STYLE */', css);
fill('/* APP */', outputFiles[0].text);
fill(
  '{{license}}',
  (await readFile('THIRD_PARTY_NOTICES.txt', 'utf8'))
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;'),
);
for (const [id, bytes] of Object.entries(assets))
  fill('{{' + id + '}}', gzipSync(bytes, { level: 6 }).toString('base64'));
await mkdir('dist', { recursive: true });
await writeFile('dist/SafeVision.html', page);
console.log(
  'Built dist/SafeVision.html (' + (Buffer.byteLength(page) / 1048576).toFixed(1) + ' MiB)',
);

await writeFile(
  'dist/SafeVision-1.0-results.html',
  '<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SafeVision · Nghiệm thu 1.0 RC1</title><style>' +
    css +
    '</style><main>' +
    board +
    '</main></html>',
);
