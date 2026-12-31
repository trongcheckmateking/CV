// A loopback-only RTSP fixture. Forward FFmpeg's RTP packets interleaved
// over TCP, deliberately interrupt the first session, then accept a retry.
import { createServer } from 'node:net';
import { createSocket } from 'node:dgram';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { createInterface } from 'node:readline';
import assert from 'node:assert/strict';
const host = '127.0.0.1';
let starts = 0;
const sessions = new Set();
const server = createServer((socket) => {
  sessions.add(socket);
  let source,
    udp,
    timer,
    request = '';
  socket.on('error', () => socket.destroy());
  socket.on('close', () => {
    sessions.delete(socket);
    clearTimeout(timer);
    source?.kill();
    udp?.close();
  });
  socket.on('data', (chunk) => {
    if (chunk[0] === 36) return;
    request += chunk.toString();
    if (!request.includes('\r\n\r\n')) return;
    const method = request.split(' ')[0];
    const cseq = request.match(/CSeq: *(\d+)/i)?.[1];
    request = '';
    const sdp = [
      'v=0',
      'o=- 0 0 IN IP4 ' + host,
      's=SafeVision',
      'c=IN IP4 ' + host,
      't=0 0',
      'a=control:*',
      'm=video 0 RTP/AVP 96',
      'a=rtpmap:96 H264/90000',
      'a=fmtp:96 packetization-mode=1',
      'a=control:track1',
      '',
    ].join('\r\n');
    const headers = [
      'RTSP/1.0 200 OK',
      'CSeq: ' + cseq,
      'Public: OPTIONS, DESCRIBE, SETUP, PLAY, TEARDOWN',
    ];
    if (method === 'DESCRIBE')
      headers.push('Content-Type: application/sdp', 'Content-Length: ' + sdp.length);
    if (method === 'SETUP') headers.push('Transport: RTP/AVP/TCP;unicast;interleaved=0-1');
    if (method === 'SETUP' || method === 'PLAY') headers.push('Session: 54861');
    socket.write(headers.join('\r\n') + '\r\n\r\n' + (method === 'DESCRIBE' ? sdp : ''));
    if (method !== 'PLAY' || udp) return;
    starts++;
    udp = createSocket('udp4');
    udp.on('message', (packet) => {
      const prefix = Buffer.from([36, 0, 0, 0]);
      prefix.writeUInt16BE(packet.length, 2);
      socket.write(Buffer.concat([prefix, packet]));
    });
    udp.bind(0, host, () => {
      if (socket.destroyed) return;
      source = spawn(
        'ffmpeg',
        [
          '-loglevel',
          'error',
          '-re',
          '-stream_loop',
          '-1',
          '-i',
          'assets/fall-demo.mp4',
          '-an',
          '-c:v',
          'libx264',
          '-threads',
          '1',
          '-preset',
          'ultrafast',
          '-tune',
          'zerolatency',
          '-g',
          '8',
          '-f',
          'rtp',
          '-payload_type',
          '96',
          'rtp://' + host + ':' + udp.address().port,
        ],
        { stdio: 'ignore' },
      );
      if (starts === 1) timer = setTimeout(() => socket.destroy(), 8500);
    });
  });
});
server.listen(0, host);
await once(server, 'listening');
const monitor = spawn(process.execPath, ['scripts/monitor.js', '--seconds', '24'], {
  env: { ...process.env, SAFE_RTSP: 'rtsp://' + host + ':' + server.address().port + '/fixture' },
  stdio: ['ignore', 'pipe', 'inherit'],
});
const rows = [];
createInterface({ input: monitor.stdout }).on('line', (line) => {
  console.log(line);
  if (line.startsWith('{')) rows.push(JSON.parse(line));
});
try {
  const [code] = await once(monitor, 'close');
  assert.equal(code, 0);
  const cut = rows.find((r) => r.state === 'disconnected');
  const end = rows.at(-1);
  assert.ok(starts >= 2 && cut?.processed > 0 && end.processed > cut.processed);
  assert.equal(end.state, 'stop');
  console.log('RTSP reconnect OK');
} finally {
  server.close();
  for (const s of sessions) s.destroy();
}
