import test from 'node:test';
import assert from 'node:assert/strict';
import { ReturnRule } from '../src/core/return.js';
const alarm = (at, person, mode = 'tilt') => ({ kind: 'fall', mode, start: 0, at, person });
function bend(f, x = 0.35) {
  const hip = { x, y: 0.46 + 0.11 * f },
    shoulder = { x: x - 0.07 * f, y: 0.3 + 0.18 * f };
  const length = Math.hypot(hip.y - shoulder.y, hip.x - shoulder.x);
  return {
    x: (hip.x + shoulder.x) / 2,
    y: (hip.y + shoulder.y) / 2,
    hip,
    shoulder,
    length,
    up: (hip.y - shoulder.y) / length,
    ankle: { x, y: 0.71 },
    knee: { x, y: 0.59 + 0.02 * f },
    wrist: { x, y: 0.49 + 0.2 * f },
  };
}
const visible = (body, id = 1) => ({ body, id });
const tracks = (p, events = [], ambiguous = false) => ({ visible: p, events, ambiguous });
function crouch(hz = 5, scene = false, end = false, x = 0.35) {
  const rule = new ReturnRule();
  let last;
  for (let i = 0; i <= 2 * hz; i++) {
    const t = i / hz,
      low = t === 2;
    const body = bend(Math.min(1, Math.max(0, (t - 1) * 1.7)), low ? x : 0.35);
    last = rule.step(
      t,
      tracks([visible(body)], low ? [alarm(t, scene ? undefined : 1)] : []),
      body,
      end && low,
    );
  }
  return { rule, last };
}
test('standing again on the same track clears a supported bend at 3, 5 and 8 Hz', () => {
  for (const hz of [3, 5, 8])
    for (const scene of [true, false]) {
      const { rule, last } = crouch(hz, scene);
      assert.equal(last.waiting, 1);
      const first = rule.step(2 + 1 / hz, tracks([visible(bend(0))]));
      assert.equal(first.waiting, 1);
      const done = rule.step(2 + 2 / hz, tracks([visible(bend(0))]), null, true);
      assert.deepEqual(done.cleared, [2]);
      assert.deepEqual(done.events, []);
      assert.equal(done.waiting, 0);
    }
});
test('no delay on sideward movement or a last-frame alert', () => {
  assert.equal(crouch(5, false, false, 0.6).last.events[0].at, 2);
  assert.equal(crouch(5, false, true).last.events[0].at, 2);
});
test('loss, ambiguity, interruption or a different upright person cannot clear a pending alert', () => {
  for (const [t, r, end] of [
    [2.2, tracks([]), false],
    [2.2, tracks([visible(bend(0), 2)]), false],
    [2.2, tracks([visible(bend(0))], [], true), false],
    [2.6, tracks([visible(bend(0))]), false],
    [2.2, tracks([visible(bend(0))]), true],
  ]) {
    const result = crouch().rule.step(t, r, null, end);
    assert.equal(result.events[0].delayedFrom, 2);
    assert.equal(result.events[0].at, t);
    assert.equal(result.waiting, 0);
  }
});
test('keep independent events while the first person stays down', () => {
  const { rule } = crouch();
  const other = alarm(2.2, 2, 'rapid'),
    move = { kind: 'move', at: 2.2 };
  const v = [visible(bend(1)), visible(bend(0, 0.8), 2)];
  assert.deepEqual(rule.step(2.2, tracks(v, [other, move])).events, [other, move]);
  assert.equal(rule.step(2.4, tracks(v)).events.length, 0);
  const end = rule.step(2.6, tracks(v));
  assert.equal(end.events[0].at, 2.6);
  assert.equal(end.events[0].person, 1);
});
test('a second fall signal on the same person bypasses the wait, clock resets discard old history', () => {
  const { rule } = crouch(),
    e = alarm(2.2, 1);
  assert.deepEqual(rule.step(2.2, tracks([visible(bend(1))], [e])).events, [e]);
  assert.deepEqual(crouch().rule.step(0, tracks([])).events, []);
  assert.throws(() => rule.step(NaN, tracks([])));
});
