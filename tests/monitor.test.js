import test from 'node:test';
import assert from 'node:assert/strict';
import { input, messenger, jpegReader } from '../scripts/monitor.js';
test('no camera URL or external message without local configuration', async () => {
  assert.throws(() => input(null, { SAFE_RTSP: 'https://example.invalid' }));
  assert.throws(() => input(null, {}));
  assert.ok(input(null, { SAFE_RTSP: 'rtsp://127.0.0.1/video' }).includes('tcp'));
  assert.equal(messenger(false, {}), undefined);
  assert.throws(() => messenger(true, {}));
  const posts = [];
  const send = messenger(
    true,
    { SAFE_BOT_TOKEN: '123:test', SAFE_CHAT_ID: '-12' },
    async (url, o) => {
      posts.push(JSON.parse(o.body));
      return { ok: true, json: async () => ({ ok: true }) };
    },
  );
  for (const [t, id] of [
    [1, 1],
    [5, 1],
    [5, 2],
    [30001, 1],
  ])
    await send({ id, kind: 'fall', image: 'secret' }, t);
  assert.equal(posts.length, 3);
  assert.ok(!JSON.stringify(posts).includes('secret'));
});
test('an MJPEG stream can split markers or deliver several frames together', () => {
  const frames = [];
  const push = jpegReader((f) => frames.push(f.length));
  for (const b of [[255], [216, 1, 255], [217, 255, 216, 0, 0, 255, 217]]) push(Buffer.from(b));
  assert.deepEqual(frames, [5, 6]);
});
