import { publicCounts } from '../scripts/render-stability.js';
import { score, summarize } from '../scripts/report-stability.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { PoseFocus } from '../src/core/focus.js';
import { StabilityRule } from '../src/core/stability.js';
import { PostureRule } from '../src/core/posture.js';
import { seekStable, sampleTime } from '../src/browser/video.js';
import { heldOut } from '../scripts/stability-study.js';

const pose = (x = 0.5, y = 0.3) => ({
  x,
  y,
  up: 1,
  stance: 0.3,
  length: 0.2,
  shoulder: { x, y: y - 0.1 },
  hip: { x, y: y + 0.1 },
  knee: { x, y: Math.max(0.56, y + 0.12) },
  ankle: { x: 0.5, y: 0.72 },
});
const tall = pose(),
  low = pose(0.5, 0.52);
const frame = (body, events = [], reset = false) => ({ body, events, reset, motion: body });
const alert = { kind: 'fall', mode: 'collapse', start: 0.4, at: 1.2, detail: 'test' };
function candidate() {
  const rule = new StabilityRule();
  for (const t of [0, 0.2, 0.4, 0.6, 0.8, 1]) rule.step(t, frame(t < 0.6 ? tall : low));
  return rule;
}
test('fast squat with planted feet is cleared only after a stable return at 3, 5 and 8 FPS', () => {
  for (const rate of [3, 5, 8]) {
    const base = new PostureRule(),
      rule = new StabilityRule();
    let before = 0,
      after = 0,
      cleared = 0;
    for (let i = 0; i < 3 * rate; i++) {
      const t = i / rate,
        observation = frame(t < 0.8 || t >= 1.8 ? tall : low);
      observation.events = base.step(t, observation);
      before += observation.events.length;
      after += rule.step(t, observation).length;
      cleared += Number(rule.cleared != null);
    }
    assert.deepEqual([before, after, cleared], [1, 0, 1]);
  }
});
test('deep drop, knee close to floor, lost joints and quick recovery retain the alarm', () => {
  for (const b of [
    { ...low, ankle: null },
    { ...low, up: 0.5 },
    pose(0.5, 0.58),
    { ...low, knee: { x: 0.5, y: 0.71 } },
  ]) {
    const rule = candidate();
    assert.deepEqual(rule.step(1.2, frame(b, [alert])), [alert]);
    assert.deepEqual(rule.step(1.4, frame(tall)), []);
  }
});
test('uncertain kneel, interrupted return, expiry, reset and EOF never discard a held alarm', () => {
  for (const reason of ['end', 'missing', 'ankle', 'reset', 'timeout', 'deep', 'gap']) {
    const rule = candidate(),
      move = { kind: 'move' };
    assert.deepEqual(rule.step(1.2, frame(low, [alert, move])), [move]);
    assert.deepEqual(rule.step(1.4, frame(tall)), []);
    if (reason === 'timeout')
      for (const t of [1.6, 1.8, 2]) assert.deepEqual(rule.step(t, frame(low)), []);
    const t = reason === 'timeout' ? 2.2 : reason === 'gap' ? 2 : 1.6;
    const b =
      reason === 'missing'
        ? null
        : reason === 'ankle'
          ? { ...low, ankle: null }
          : reason === 'deep'
            ? pose(0.5, 0.61)
            : low;
    const [event] = rule.step(t, frame(b, [], reason === 'reset'), reason === 'end');
    assert.equal(event.at, t);
    assert.equal(event.start, 0.4);
    assert.equal(rule.pending, null);
  }
});
test('oblique plunge needs moving descent, horizontal travel, sustained low hips and uninterrupted target', () => {
  for (const variant of ['valid', 'static', 'shallow', 'switch', 'missing', 'short']) {
    const rule = new StabilityRule(),
      events = [];
    const path = [tall, tall, tall, pose(0.4, 0.51), pose(0.31, 0.57), pose(0.22, 0.63)];
    for (const [i, b] of path.entries()) {
      const o = frame(
        variant === 'missing' && i === 3 ? null : b,
        [],
        variant === 'switch' && i === 3,
      );
      if (variant === 'static') o.motion = null;
      if (variant === 'shallow' && i > 2) o.body = low;
      if (variant === 'short' && i === 5) break;
      events.push(...rule.step(i / 5, o));
    }
    assert.deepEqual(
      events.map((e) => e.mode),
      variant === 'valid' ? ['plunge'] : [],
    );
  }
});
test('hold off a stationary rival briefly without promoting an isolated crop, allow a returning target', () => {
  const seat = { ...pose(0.93), stance: 0.1 },
    landing = pose(0.49, 0.59);
  for (const finish of ['expire', 'return', 'second', 'old']) {
    const f = new PoseFocus(true, true, finish !== 'old');
    f.pick(0, [tall, seat]);
    f.observePatch(1.4, landing);
    const pick = f.pick(1.8, [seat]);
    if (finish === 'old') {
      assert.equal(pick.body, seat);
      continue;
    }
    assert.equal(pick.body, null);
    assert.equal(f.last.t, 0);
    if (finish === 'expire') assert.equal(f.pick(2.4, [seat]).body, seat);
    if (finish === 'return') assert.equal(f.pick(2, [tall, seat]).body, tall);
    if (finish === 'second') {
      f.observePatch(1.9, landing);
      assert.equal(f.pick(2, [seat]).body, null);
      assert.equal(f.last.t, 1.9);
    }
  }
});
test('source times preserve start and EOF, release frame and retry expired frames once only', async () => {
  assert.equal(sampleTime(0, 5), 0);
  assert.equal(sampleTime(4.9999, 5), 4.9999);
  const before = globalThis.requestAnimationFrame;
  globalThis.requestAnimationFrame = (cb) => setTimeout(cb, 1);
  try {
    for (const [timestamp, count] of [
      [8000000, 2],
      [8200000, 1],
    ]) {
      const v = new EventTarget(),
        seeks = [];
      v.duration = 10;
      v.readyState = 2;
      Object.defineProperty(v, 'currentTime', {
        get: () => seeks.at(-1) ?? 0,
        set: (t) => {
          seeks.push(t);
          queueMicrotask(() => v.dispatchEvent(new Event('seeked')));
        },
      });
      let closed = 0;
      class Frame {
        constructor() {
          this.timestamp = timestamp;
          this.duration = 200000;
        }
        close() {
          closed++;
        }
      }
      await seekStable(v, 8.2, Frame);
      assert.equal(seeks.length, count);
      assert.equal(closed, 1);
    }
  } finally {
    globalThis.requestAnimationFrame = before;
  }
});
test('frozen study includes all subjects, both fall and daily activities', () => {
  const jobs = heldOut();
  assert.equal(new Set(jobs.map((o) => o.subject + '-' + o.activity)).size, 44);
  for (const s of [2, 3, 4, 5])
    assert.deepEqual(
      jobs.filter((o) => o.subject === s).map((o) => o.activity),
      Array.from({ length: 11 }, (_, i) => i + 1),
    );
});

test('paired clips are not independent, duplicate matches count as extras, null labels skip time scoring', () => {
  const rows = [1, 2].map((camera) => ({
    id: 'test',
    subject: 2,
    camera,
    activity: 1,
    rate: 5,
    duration: 10,
    fall: true,
    interval: { start: 1, end: 2 },
    current: { alerts: camera === 1 ? [2.2, 4] : [] },
  }));
  const x = summarize(rows, 'current');
  assert.deepEqual(x.joint['5-fall'], [0, 1, 0, 0]);
  assert.equal(x.groups['5-c1'].timed, 1);
  assert.equal(x.groups['5-c1'].strict, 0);
  assert.equal(x.groups['5-c1'].extra, 1);
  assert.deepEqual(x.delay['5-c1'], [0.2]);
  assert.equal(x.subjects['5-c2-s2'].fn, 1);
  assert.deepEqual(summarize(rows.slice(0, 1), 'current', false).joint, {});
  assert.throws(() => summarize(rows.slice(0, 1), 'current'));
  assert.throws(() => summarize([rows[0], rows[0]], 'current'));
  assert.equal(score({ ...rows[0], interval: null }, rows[0].current).counts.timed, undefined);
});

test('end-to-end knee rules preserve a quick kneel or deep fall even when the person stands again', () => {
  for (const fps of [3, 5, 8]) {
    for (const [scenario, down] of [
      ['kneel', { ...low, knee: { x: 0.5, y: 0.708 } }],
      ['displaced foot', { ...low, ankle: { x: 0.6, y: 0.72 } }],
      ['hidden foot', { ...low, ankle: null }],
      ['deep fall', pose(0.5, 0.59)],
    ]) {
      const base = new PostureRule(),
        rule = new StabilityRule(),
        reports = [];
      for (let i = 0; i < 3 * fps; i++) {
        const t = i / fps,
          observation = frame(t >= 0.8 && t < 1.8 ? down : tall);
        observation.events = base.step(t, observation);
        const result = rule.step(t, observation);
        assert.equal(rule.cleared, null);
        assert.equal(rule.pending, null);
        assert.deepEqual(result, observation.events);
        reports.push(...result);
      }
      assert.deepEqual(
        reports.map((e) => e.mode),
        ['collapse'],
        scenario + ' at ' + fps,
      );
    }
  }
});

test('slow controlled squat does not become a plunge when translated sideways', () => {
  for (const fps of [3, 5, 8]) {
    const base = new PostureRule(),
      rule = new StabilityRule();
    for (let i = 0; i < 4 * fps; i++) {
      const t = i / fps,
        delta = Math.max(0, Math.min(1, (t - 0.6) / 1.5)),
        observation = frame(pose(0.5 - 0.28 * delta, 0.3 + 0.33 * delta));
      observation.events = base.step(t, observation);
      assert.deepEqual(rule.step(t, observation), []);
      assert.equal(rule.pending, null);
    }
  }
});

test('offline study sheet accepts exactly the published cohort and exports only counts', () => {
  const rows = heldOut()
    .filter(({ subject, activity }) => subject !== 4 || activity !== 1)
    .flatMap(({ subject, activity }) =>
      [1, 2].map((camera) => ({
        id: 'synthetic',
        subject,
        activity,
        camera,
        rate: 5,
        duration: 10,
        fall: activity <= 5,
        interval: activity <= 5 ? { start: 0.5, end: 1.1 } : null,
        current: { alerts: activity === 1 ? [1.23] : [] },
        baseline: { alerts: [] },
      })),
    );
  const data = {
    set: 'new',
    missing: ['s4-a1'],
    current: summarize(rows, 'current'),
    baseline: summarize(rows, 'baseline'),
  };
  const counts = publicCounts(data);
  assert.deepEqual(
    counts.map((x) => x.both),
    [3, 0],
  );
  assert.deepEqual(counts[0].cameras[1].total, {
    tp: 3,
    positive: 19,
    fp: 0,
    negative: 24,
    timed: 3,
    strict: 0,
    annotated: 19,
  });
  assert.equal(counts[0].cameras[0].subjects[2].positive, 4);
  assert.doesNotMatch(JSON.stringify(counts), /synthetic|1\.23|alerts|delay/);
  assert.throws(() => publicCounts({ ...data, missing: ['s4-a1', 's2-a7'] }));
  data.current.groups['5-c1'].timed = 9;
  assert.throws(() => publicCounts(data));
});
