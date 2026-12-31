import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

// Only serve named, packaged artifacts. Never resolve a path from a request.
const pkg = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
const version = pkg.version.split('.').slice(0, 2).join('.');
const board = await readFile(
  new URL('../dist/SafeVision-' + version + '-results.html', import.meta.url),
).catch((e) => {
  if (e.code !== 'ENOENT') throw e;
  return null;
});
const html = await readFile(new URL('../dist/SafeVision.html', import.meta.url));
const host = process.argv.includes('--host=0.0.0.0') ? '0.0.0.0' : '127.0.0.1';
const server = createServer((req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { Allow: 'GET, HEAD' }).end();
    return;
  }
  const path = req.url.split('?')[0];
  const content =
    path === '/' || path === '/SafeVision.html' ? html : path === '/results' ? board : null;
  if (!content) {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Length': content.length,
  });
  res.end(req.method === 'HEAD' ? undefined : content);
});
server.listen(3000, host, () => console.log('SafeVision · http://' + host + ':3000/'));
