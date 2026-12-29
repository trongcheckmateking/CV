// UP-Fall, Trial1 / Camera1. Work on local files only. Use the same time grid as analyze().
import { readFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { trials } from './compare-external.js';

function micros(value) {
  const m = /^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.(\d{1,6}))?$/.exec(value);
  if (!m) throw Error('Sai định dạng thời gian UP-Fall.');
  const us = Date.parse(m[1] + 'Z') * 1000 + Number((m[2] ?? '').padEnd(6, '0'));
  if (!Number.isSafeInteger(us)) throw Error('Mốc thời gian không hợp lệ.');
  return us;
}

export function selectFrames(csv, subject, activity) {
  // The original numeric export has two header lines and a final activity label per frame.
  const records = csv
    .trim()
    .split(/\r?\n/)
    .slice(2)
    .map((line) => line.split(','));
  if (
    !records.length ||
    records.some((r) => r.slice(-4, -1).join(',') !== [subject, activity, 1].join(','))
  )
    throw Error('Sai người, hoạt động hoặc lần quay UP-Fall.');
  const times = records.map((r) => micros(r[0]));
  if (times.at(-1) - times[0] < 9800000 || times.some((t, i) => i > 0 && t <= times[i - 1]))
    throw Error('Thiếu thời lượng hoặc thứ tự thời gian sai.');
  let index = 0;
  return Array.from({ length: 50 }, (_, i) => {
    const at = times[0] + 200000 * i;
    while (
      index + 1 < times.length &&
      Math.abs(times[index + 1] - at) < Math.abs(times[index] - at)
    )
      index++;
    return {
      name: 'frame_' + String(index + 1).padStart(4, '0') + '.jpg',
      errorMs: Math.abs(times[index] - at) / 1000,
    };
  });
}

if (import.meta.main) {
  const [group, option] = process.argv.slice(2);
  if (!['s1', 's10'].includes(group) || (option && option !== '--list'))
    throw Error('Dùng node scripts/prepare-upfall.js s1|s10 [--list]');
  const subject = Number(group.slice(1));
  for (const [i, clip] of trials(group).entries()) {
    const activity = i + 1;
    const folder = 'data/upfall/Subject' + subject + '/Activity' + activity + '/Trial1';
    const frames = selectFrames(readFileSync(folder + '/dataset.csv', 'utf8'), subject, activity);
    const files = frames.map((r) => folder + '/Camera1/' + r.name);
    if (option === '--list') {
      for (const file of new Set(files)) console.log(file);
      continue;
    }
    const input = Buffer.concat(files.map((path) => readFileSync(path)));
    mkdirSync('data/external', { recursive: true });
    execFileSync(
      'ffmpeg',
      [
        '-loglevel',
        'error',
        '-y',
        '-f',
        'image2pipe',
        '-framerate',
        '5',
        '-vcodec',
        'mjpeg',
        '-i',
        'pipe:0',
        '-an',
        '-pix_fmt',
        'yuv420p',
        '-g',
        '5',
        '-threads',
        '1',
        '-c:v',
        'libx264',
        '-crf',
        '16',
        'data/external/' + clip.id + '.mp4',
      ],
      { input },
    );
    console.log(
      clip.id,
      new Set(files).size,
      'ảnh khác nhau, sai lệch lớn nhất',
      Math.max(...frames.map((r) => r.errorMs)),
      'ms',
    );
  }
}
