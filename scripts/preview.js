import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';

// Only serve the packaged application. The repository may contain private video.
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
  if (path !== '/' && path !== '/SafeVision.html') {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Content-Length': html.length });
  res.end(req.method === 'HEAD' ? undefined : html);
});
server.listen(3000, host, () => console.log('SafeVision · http://' + host + ':3000/'));
