import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { build } from 'esbuild';

const modelURL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
const sha = '59929e1d1ee95287735ddd833b19cf4ac46d29bc7afddbbf6753c459690d574a';
const cache = '.cache/pose_landmarker_lite.task';

async function loadModel() {
  let model,
    downloaded = false;
  try {
    model = await readFile(cache);
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
    console.log('Downloading Google MediaPipe Pose Landmarker Lite v1…');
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
const model = await loadModel();
const pkg = 'node_modules/@mediapipe/tasks-vision/';
const assets = {
  mp: await readFile(pkg + 'vision_bundle.mjs'),
  js: await readFile(pkg + 'wasm/vision_wasm_internal.js'),
  wasm: await readFile(pkg + 'wasm/vision_wasm_internal.wasm'),
  model,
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
fill('/* STYLE */', await readFile('src/ui/style.css', 'utf8'));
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
