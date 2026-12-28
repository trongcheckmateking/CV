import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { existsSync } from 'node:fs';

// Only for the paired depth | RGB cam0 MP4 previews supplied with URFD.
export function prepareRGB(folder, scratch, id) {
  if (!/^(?:fall-(?:0[1-9]|[12]\d|30)|adl-(?:0[1-9]|[123]\d|40))$/.test(id)) {
    throw new Error('Dùng mã clip URFD từ fall-01 đến fall-30 hoặc adl-01 đến adl-40.');
  }
  const source = join(folder, id + '-cam0.mp4');
  if (!existsSync(source))
    throw new Error('Thiếu ' + id + '-cam0.mp4. Xem experiments/urfd-pilot.md.');
  const rgb = join(scratch, id + '.mp4');
  execFileSync('ffmpeg', [
    '-v',
    'error',
    '-i',
    source,
    '-vf',
    'crop=320:240:320:0',
    '-pix_fmt',
    'yuv420p',
    '-an',
    '-c:v',
    'libx264',
    '-crf',
    '16',
    rgb,
  ]);
  return rgb;
}
