import test from 'node:test';
import assert from 'node:assert/strict';
import { ReviewFlags } from '../src/core/review-flags.js';
import { AxisReturn, descentTarget } from '../src/core/axis-return.js';

test('only retry a failed search during measured vertical growth and downward movement', () => {
  const previous = { angle: 4, elongation: 3, share: 0.025, length: 0.32, x: 0.48, y: 0.41 };
  const shape = { ...previous, y: 0.48, length: 0.4 };
  const frame = { shape, motion: { x: 0.49, y: 0.49, share: 0.03 }, searched: true, local: null };
  assert.deepEqual(descentTarget(frame, previous, 0.2), { x: 0.48, y: 0.48 });
  for (const change of [
    { searched: false },
    { local: {} },
    { motion: null },
    { motion: { x: 0.8, y: 0.49, share: 0.05 } },
    { shape: { ...shape, angle: 80 } },
    { shape: previous },
    { shape: null },
  ])
    assert.equal(descentTarget({ ...frame, ...change }, previous, 0.2), undefined);
  for (const dt of [-0.1, 0, 0.401, Infinity])
    assert.equal(descentTarget(frame, previous, dt), undefined);
  assert.equal(descentTarget(frame, null, 0.2), undefined);
});

function body(y, up = 1, x = 0.5) {
  return {
    x,
    y,
    up,
    length: 0.14,
    shoulder: { x, y: y - up * 0.07 },
    hip: { x, y: y + up * 0.07 },
    knee: { x, y: y + up * 0.17 },
    ankle: { x, y: y + up * 0.26 },
  };
}

function run({
  extra = false,
  missing = false,
  changed = false,
  ambiguous = false,
  nearby = false,
  away = false,
  prior = false,
  cleared = false,
  waiting = false,
  switchTime = false,
  noLegs = false,
  stand = false,

  noMotion = false,
} = {}) {
  const rule = new AxisReturn();
  const a = body(0.7, -1),
    b = body(0.71, stand ? 1 : -1);
  a.ankle = null;
  b.knee = null;
  if (noLegs) b.ankle = null;
  return [body(0.43), null, a, b, b].map((p, i) => {
    const t = 0.2 * i + (switchTime && i >= 2 ? 0.7 : 0);
    const id = changed && i >= 3 ? 9 : 7;
    const visible = p && !(i === 0 && (extra || missing)) ? [{ id, body: p }] : [];
    if (nearby && i === 1) visible.push({ id: 3, body: body(0.55, 1, 0.58) });
    const motion = noMotion
      ? null
      : { x: away ? 0.89 : 0.5, y: [0.43, 0.54, 0.66, 0.71, 0.7][i], share: 0.055 };
    const events = [{ kind: 'move', at: t }];
    if (prior && i === 1) events.push({ kind: 'fall', at: t, person: 7 });
    return rule.step(
      t,
      { visible, events, ambiguous: ambiguous && i === 1, waiting, cleared: cleared ? [t] : [] },
      motion,
      extra && i === 0 ? p : null,
    );
  });
}
test('use complementary leg measurements on one track and report once at confirmation', () => {
  for (const extra of [true, false]) {
    const rows = run({ extra });
    const added = rows.flatMap((r) => r.events).filter((e) => e.mode === 'axisReturn');
    assert.equal(added.length, 1);
    const e = added[0];
    assert.equal(e.start, 0);
    assert.equal(e.person, 7);
    assert.ok(Math.abs(e.at - 0.6) < 1e-6);
    assert.equal(rows[0].visible.length, extra ? 0 : 1);
    assert.equal(rows.filter((r) => r.events[0].kind === 'move').length, 5);
  }
});
test('decline ambiguous paths, gaps, missing measurements, unrelated motion and duplicate alerts', () => {
  for (const option of [
    'missing',
    'changed',
    'ambiguous',
    'nearby',
    'away',
    'prior',
    'cleared',
    'waiting',
    'switchTime',
    'noLegs',
    'stand',
    'noMotion',
  ]) {
    const rows = run({ [option]: true });
    assert.equal(
      rows.flatMap((r) => r.events).filter((e) => e.mode === 'axisReturn').length,
      0,
      option,
    );
  }
  assert.throws(() => new AxisReturn().step(-1, {}));
});
test('an inverted torso and motion alone cannot substitute for an upright observation', () => {
  const r = new AxisReturn();
  for (let i = 0; i < 18; i++) {
    const t = i / 5,
      p = body(0.71, -1);
    assert.equal(
      r.step(t, { visible: [{ id: 1, body: p }], events: [] }, { x: 0.5, y: 0.71, share: 0.07 })
        .events.length,
      0,
    );
  }
});

test('group one adjacent scene alert with the same inverted landing, keep both raw events', () => {
  const b = body(0.75, -1);
  const landing = { kind: 'fall', mode: 'landing', person: 2, at: 1 };
  const scene = { kind: 'fall', mode: 'backward', start: 1, at: 1.2 };
  const person = { id: 2, body: b };
  const frame = { events: [scene], visible: [person] };
  function start() {
    const q = new ReviewFlags();
    assert.deepEqual(q.step(1, { ...frame, events: [landing] }, b), [landing]);
    return q;
  }
  const q = start();
  assert.equal(q.step(1.2, frame, b)[0].repeatOf, 1);
  assert.equal(q.step(1.4, frame, b)[0].repeatOf, undefined);
  assert.equal(scene.repeatOf, undefined);
  for (const change of [
    { ambiguous: true },
    { visible: [] },
    { visible: [person, { id: 1, body: b }] },
    { visible: [{ ...person, id: 3 }] },
    { visible: [{ ...person, body: body(0.65, -1) }] },
    { events: [{ ...scene, person: 2 }] },
    { events: [{ ...scene, start: 0.6 }] },
    { events: [scene, landing] },
  ])
    assert.equal(start().step(1.2, { ...frame, ...change }, b)[0].repeatOf, undefined);
  for (const selected of [null, body(0.75), body(0.75, -1, 0.4)])
    assert.equal(start().step(1.2, frame, selected)[0].repeatOf, undefined);
  for (const t of [0.8, 1, 1.401]) assert.equal(start().step(t, frame, b)[0].repeatOf, undefined);
  const gap = start();
  gap.step(1.1, { events: [], visible: [] }, null);
  assert.deepEqual(gap.step(1.2, frame, b), [scene]);
});

test('large upright scale jump with knee beyond image keeps tilt alert and requests review', () => {
  const q = new ReviewFlags(),
    original = { kind: 'fall', mode: 'tilt', person: 1, detail: 'Cảnh báo.' };
  const b = { ...body(0.7), length: 0.33, knee: { y: 1.1 } };
  const frame = { events: [original], visible: [{ id: 1, body: b }] };
  q.step(0, { visible: [{ id: 1, body: body(0.5) }], events: [] });
  q.step(0.2, { visible: [], events: [] });
  const [marked] = q.step(0.4, frame);
  assert.equal(marked.kind, 'fall');
  assert.match(marked.detail, /Cần kiểm tra lại.*Cảnh báo/);
  assert.equal(original.detail, 'Cảnh báo.');
  assert.deepEqual(q.step(0.6, frame), [original]);
  for (const change of [{ id: 2 }, { body: { ...b, knee: null } }, { body: { ...b, up: 0.25 } }]) {
    const check = new ReviewFlags();
    check.step(0, { visible: [{ id: 1, body: body(0.5) }], events: [] });
    assert.deepEqual(check.step(0.2, { ...frame, visible: [{ id: 1, body: b, ...change }] }), [
      original,
    ]);
  }
});
