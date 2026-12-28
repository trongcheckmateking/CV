import { build } from 'esbuild';
export async function traceBundle() {
  const { outputFiles } = await build({
    entryPoints: ['scripts/trace-browser.js'],
    format: 'iife',
    globalName: 'SafeVisionTrace',
    write: false,
    bundle: true,
    target: 'es2022',
  });
  return outputFiles[0].text;
}
