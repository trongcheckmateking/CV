import test from 'node:test';
import assert from 'node:assert/strict';
import { posture, PostureRule } from '../src/core/posture.js';
import { cohort } from '../scripts/posture-samples.js';
import { replay, scorePosture, tally } from '../scripts/report-posture.js';

test('posture uses frame height, visible joints only, no imputation', () => {
  const p = [];
  p[11] = { x: 0.1, y: 0.25, visibility: 0.75 };
  p[12] = { x: 0.5, y: 0.25, visibility: 0.2 };
  p[23] = { x: 0.1, y: 0.5, visibility: 0.75 };
  p[25] = { x: 0.15, y: 0.7, visibility: 0.45 };
  p[26] = { x: 0.35, y: 0.8, visibility: 0.6 };
  p[27] = { x: NaN, y: 0.9, visibility: 0.9 };
  const body = posture(p, 2);
  assert.deepEqual(body.shoulder, { x: 0.2, y: 0.25 });
  assert.deepEqual(body.knee, { x: 0.5, y: 0.75 });
  assert.equal(body.ankle, null);
  assert.equal(body.wrist, null);
  assert.equal(body.length, 0.25);
  assert.equal(posture(null, 2), null);
  assert.equal(posture(p, 0), null);
  assert.equal(posture(p, NaN), null);
  p[23].y = NaN;
  assert.equal(posture(p, 2), null);
});
test('fixed development cohorts keep held-out subjects separate', () => {
  for (const [key, count] of Object.entries({ up: 66, urfd: 70, montreal: 36, rates: 12 })) {
    // No external CSV, video or model files needed in CI.
    const pairs = () =>
      Array.from({ length: 44 }, (_, i) => ({
        id:
          'up-s' + (11 + (i % 2)) + '-a' + (1 + (Math.floor(i / 2) % 11)) + '-c' + (i < 22 ? 1 : 2),
        camera: i < 22 ? 1 : 2,
      }));
    const clips = cohort(key, pairs);
    assert.equal(new Set(clips.map((c) => c.id)).size, count);
    assert.equal(clips.length, count);
    assert.ok(clips.every((c) => !/^up-s[2-5]-/.test(c.id)));
    if (key === 'rates') assert.ok(clips.every((c) => /-a[29](-|$)/.test(c.id)));
  }
  assert.throws(() => cohort('unknown'));
});

function sample(s, h, k, a, w, x = 0.5) {
  const point = (y) => (y == null ? null : { x, y });
  const length = Math.max(0.12, h - s);
  return {
    shoulder: point(s),
    hip: point(h),
    knee: point(k),
    ankle: point(a),
    wrist: point(w),
    x,
    y: (s + h) / 2,
    length,
    up: (h - s) / length,
  };
}
const tall = sample(0.2, 0.4, 0.56, 0.7, 0.5);
const bent = sample(0.49, 0.51, 0.6, 0.7, 0.61);
const down = sample(0.48, 0.66, 0.68, 0.71, 0.68);
const descent = { kind: 'fall', mode: 'descent', start: 0.2, at: 0.8, detail: 'Test.' };
const frame = (body, events = [], reset = false) => ({
  body,
  motion: body && { x: body.x, y: body.y },
  events,
  reset,
});
function ready(options) {
  const rule = new PostureRule(options);
  for (const t of [0, 0.2, 0.4]) rule.step(t, frame(tall));
  rule.step(0.6, frame(sample(0.31, 0.48, 0.59, 0.7, 0.55)));
  return rule;
}

test('collapse supported at 3, 5 and 8 FPS, low upright torso does not repeat', () => {
  for (const rate of [3, 5, 8]) {
    const rule = new PostureRule(),
      events = [];
    for (let i = 0; i <= rate * 5; i++) {
      const t = i / rate;
      events.push(...rule.step(t, frame(t < 0.8 ? tall : down)));
    }
    assert.equal(events.length, 1);
    assert.equal(events[0].mode, 'collapse');
    assert.ok(events[0].at >= 1.2 - 1e-6);
  }
});
test('reject controlled kneeling, sitting, missing joints, isolated low poses and unrelated motion', () => {
  for (const low of [sample(0.34, 0.54, 0.58, 0.71, 0.57), { ...down, knee: null }, null]) {
    const rule = ready();
    for (const t of [0.8, 1, 1.2, 1.4]) assert.deepEqual(rule.step(t, frame(low)), []);
  }
  const rule = new PostureRule();
  for (let i = 0; i <= 25; i++) {
    const d = Math.min(0.26, Math.max(0, i - 4) * 0.02);
    assert.deepEqual(
      rule.step(i / 5, frame(sample(0.2 + d, 0.4 + d, 0.56 + d * 0.5, 0.71, 0.58))),
      [],
    );
  }
  const still = ready();
  for (const t of [0.8, 1, 1.2, 1.4])
    assert.deepEqual(still.step(t, { ...frame(down), motion: { x: 1.4, y: 0.6 } }), []);
  const brief = ready();
  for (const t of [0.8, 1, 1.2])
    assert.deepEqual(brief.step(t, frame(t === 0.8 ? down : tall)), []);
});
test('no evidence stitched across a target change, missing body, time gap or truncated clip', () => {
  for (const action of ['reset', 'lost', 'gap', 'end']) {
    const rule = ready();
    rule.step(0.8, frame(down));
    if (action === 'end') {
      const review = { kind: 'review' };
      assert.deepEqual(rule.step(1, frame(down, [review]), true), [review]);
      continue;
    }
    if (action !== 'gap')
      rule.step(1, frame(action === 'lost' ? null : down, [], action === 'reset'));
    for (const t of [1.4, 1.6, 1.8, 2]) assert.deepEqual(rule.step(t, frame(down)), []);
  }
});
test('two successive standing samples clear a shallow bend only, preserving other events', () => {
  const rule = ready();
  const item = { kind: 'move' },
    zone = { kind: 'zone' };
  assert.deepEqual(rule.step(0.8, frame(bent, [descent, item])), [item]);
  assert.deepEqual(rule.step(1, frame(tall)), []);
  assert.deepEqual(rule.step(1.2, frame(bent)), []);
  assert.deepEqual(rule.step(1.4, frame(tall)), []);
  assert.deepEqual(rule.step(1.6, frame(tall, [zone])), [zone]);
  assert.equal(rule.returned, 1);
  assert.deepEqual(rule.step(1.8, frame(tall), true), []);
});
test('uncertain bend releases the original alert at confirmation, even on reset or EOF', () => {
  for (const condition of ['deep', 'lost', 'reset', 'end', 'timeout']) {
    const rule = ready();
    rule.step(0.8, frame(bent, [descent]));
    if (condition === 'timeout')
      for (const t of [1, 1.2, 1.4, 1.6]) assert.deepEqual(rule.step(t, frame(bent)), []);
    const t = condition === 'timeout' ? 1.8 : 1;
    const events = rule.step(
      t,
      frame(
        condition === 'deep' ? down : condition === 'lost' ? null : bent,
        [],
        condition === 'reset',
      ),
      condition === 'end',
    );
    assert.equal(events.length, 1);
    assert.equal(events[0].at, t);
    assert.equal(events[0].start, descent.start);
    assert.equal(events[0].mode, 'descent');
  }
});
test('deep falls with immediate recovery, unseen hands, ablation and duplicate protection', () => {
  for (const b of [down, { ...bent, wrist: null }, { ...bent, ankle: null }]) {
    const rule = ready();
    assert.deepEqual(rule.step(0.8, frame(b, [descent])), [descent]);
    assert.deepEqual(rule.step(1, frame(tall)), []);
  }
  assert.deepEqual(ready({ pickup: false }).step(0.8, frame(bent, [descent])), [descent]);
  const rule = ready();
  for (const t of [0.8, 1, 1.2]) rule.step(t, frame(down));
  assert.deepEqual(rule.step(1.4, frame(down, [{ ...descent, at: 1.4 }])), []);
  assert.equal(rule.step(1.6, frame(down, [descent], true)).length, 1);
});
test('shared trace preserves original event timing, distinguishes strict and tolerant matching', () => {
  const rows = [
    frame(tall),
    frame(tall),
    frame(tall),
    frame(tall),
    frame(bent, [descent]),
    frame(tall),
    frame(tall),
  ];
  const trace = { duration: 1.4, rate: 5, rows };
  const original = structuredClone(trace);
  assert.deepEqual(replay(trace, null).alerts, [0.8]);
  assert.deepEqual(replay(trace, {}), {
    alerts: [],
    review: 0,
    waits: [{ seconds: 0.4, returned: true }],
  });
  assert.deepEqual(trace, original);
  assert.throws(() => replay({ ...trace, rate: 3 }, {}));
  assert.throws(() => replay({ ...trace, rows: rows.reverse() }, {}));
  const windows = [
    { start: 0.2, end: 0.7 },
    { start: 4, end: 4.6 },
  ];
  assert.deepEqual(scorePosture({ windows }, [0.8, 1, 4.4]), {
    timed: 2,
    strict: 1,
    miss: 0,
    extra: 1,
  });
  assert.deepEqual(scorePosture({ windows: [] }, [3, 5]), {
    timed: 0,
    strict: 0,
    miss: 0,
    extra: 2,
  });
});
test('a controlled descent cannot meet the peak speed gate', () => {
  const rule = new PostureRule();
  for (let i = 0; i < 12; i++) {
    const d = Math.min(0.26, Math.max(0, i - 3) * 0.064);
    const b = sample(0.2 + d, 0.4 + d, 0.56 + d * 0.5, 0.71, 0.58);
    assert.deepEqual(rule.step(i / 5, frame(b)), []);
  }
});
test('two views of a fall count once, with one-sided and two-sided reports separated', () => {
  const items = [11, 12].flatMap((subject) =>
    [1, 2].map((camera) => ({
      clip: {
        subject,
        camera,
        activity: 2,
        id: 'test',
        fall: true,
        interval: { start: 0, end: 1 },
      },
      runs: { live: { alerts: subject === 11 || camera === 2 ? [1.2] : [], review: 0, waits: [] } },
    })),
  );
  const results = tally(items, 'live');
  assert.deepEqual(results.joint.fall, [0, 0, 1, 1]);
  assert.equal(results.groups.c1.tp, 1);
  assert.equal(results.groups.c2.timed, 2);
  assert.equal(results.groups.c2.strict, 0);
});
