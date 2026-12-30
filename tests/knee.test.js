import { coverage } from '../scripts/audit-knee.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { jobs, nameOf, ratesFor } from '../scripts/knee-samples.js';
import { KneeRule } from '../src/core/knee.js';
import { replayKnee, validate } from '../scripts/report-knee.js';
import { sheetCounts } from '../scripts/render-knee.js';
import { summarize } from '../scripts/report-stability.js';

test('0.10 pairs keep prior and unseen subjects separate, with exactly one source exclusion', () => {
  const prior = jobs('prior'),
    fresh = jobs('new');
  assert.equal(prior.length, 43);
  assert.ok(prior.every((p) => p.subject >= 2 && p.subject <= 5 && nameOf(p) !== 's4-a1'));
  assert.equal(new Set(fresh.map(nameOf)).size, 44);
  for (const s of [6, 7, 8, 9]) {
    assert.deepEqual(
      fresh.filter((p) => p.subject === s).map((p) => p.activity),
      Array.from({ length: 11 }, (_, i) => i + 1),
    );
  }
  assert.deepEqual(ratesFor('new'), [5]);
  assert.deepEqual(ratesFor('rates'), [3, 8]);
  assert.equal(jobs('exercise').length, 4);
  assert.equal(jobs('squat').length, 10);
  assert.throws(() => jobs('unknown'));
});

const pose = (x = 0.58, y = 0.36) => ({
  x,
  y,
  up: 1,
  length: 0.2,
  shoulder: { x, y: y - 0.1 },
  hip: { x, y: y + 0.1 },
  knee: { x, y: Math.max(0.6, y + 0.13) },
  ankle: { x: 0.58, y: 0.81 },
});
const upright = pose(),
  squat = pose(0.58, 0.56);
const motion = (x, y) => ({ x, y, top: y - 0.14, share: 0.04 });
const obs = (body, events = []) => ({ body, motion: body ? motion(body.x, body.y) : null, events });
const alarm = { kind: 'fall', start: 0.6, at: 1, mode: 'drop', detail: 'test' };

test('two low poses across a short motion-linked gap retain a descent with hidden ankles at 3/5/8', () => {
  for (const fps of [3, 5, 8]) {
    const rule = new KneeRule();
    let result = [];
    for (let i = 0; i < 3 * fps; i++) {
      const t = i / fps,
        dt = t - 1;
      const b = dt < 0 ? upright : { ...pose(0.42, 0.565), ankle: null };
      const o = obs(b);
      if (i === fps + 1) o.body = null;
      result.push(...rule.step(t, o));
    }
    assert.equal(result.length, 1);
    assert.equal(result[0].mode, 'knee');
    assert.ok(result[0].at >= 1.4 - 1e-6);
  }
});

test('gaps never connect across resets, missing motion, a rival, slow descent or a discontinuity', () => {
  for (const why of ['reset', 'lost', 'far', 'rivals', 'gap', 'vertical', 'slow', 'short']) {
    const rule = new KneeRule(),
      events = [];
    for (let i = 0; i < 8; i++) {
      const t = i / 5,
        low = pose(
          why === 'vertical' ? 0.58 : 0.42,
          why === 'slow' ? 0.36 + 0.05 * (i - 4) : 0.565,
        );
      const o = obs(i < 5 ? upright : low);
      if (i === 6) {
        o.body = null;
        if (why === 'reset') o.reset = true;
        if (why === 'lost') o.motion = null;
        if (why === 'far') o.motion = motion(1.2, 0.75);
        if (why === 'rivals') o.candidates = 2;
        if (why === 'short') break;
      }
      events.push(...rule.step(t + (why === 'gap' && i > 5 ? 0.5 : 0), o));
    }
    assert.deepEqual(events, [], why);
  }
});

test('a loss alone or high movement never confirms a hidden landing', () => {
  for (const why of ['valid', 'no-motion', 'high', 'rivals', 'brief', 'unlinked']) {
    const rule = new KneeRule(),
      events = [];
    for (let i = 0; i < 6; i++) {
      const o = obs(i === 2 && why !== 'unlinked' ? pose(0.53, 0.415) : i < 3 ? upright : null);
      if (i >= 3) {
        o.motion = why === 'no-motion' ? null : motion(0.405, 0.59);
        if (why === 'high') o.motion.top = 0.1;
        if (why === 'rivals') o.candidates = 2;
        if (i === 5 && why === 'brief') break;
      }
      events.push(...rule.step(i / 5, o));
    }
    assert.deepEqual(
      events.map((e) => e.mode),
      why === 'valid' ? ['obscuredKnee'] : [],
    );
  }
});

function waitForReturn(mode = 'drop', body = squat) {
  const rule = new KneeRule();
  for (let i = 0; i < 5; i++) rule.step(i / 5, obs(i < 3 ? upright : body));
  const move = { kind: 'move' };
  const events = rule.step(1, obs(body, [{ ...alarm, mode }, move]));
  assert.equal(events.at(-1), move);
  return { rule, events };
}

test('release a suspected squat only after a second upright pose and preserve concurrent events', () => {
  for (const mode of ['drop', 'collapse', 'descent']) {
    const { rule, events } = waitForReturn(mode);
    assert.equal(events.length, 1);
    assert.equal(rule.pending.event.at, 1);
    assert.deepEqual(rule.step(1.2, obs(upright)), []);
    assert.equal(rule.cleared, null);
    const other = { kind: 'zone' };
    assert.deepEqual(rule.step(1.4, obs(upright, [other]), true), [other]);
    assert.equal(rule.cleared, 1);
    assert.equal(rule.pending, null);
  }
});

test('missing joints, interrupted return, deeper fall, expiry and EOF preserve the original alarm', () => {
  for (const reason of [
    'reset',
    'ankle',
    'missing',
    'deep',
    'timeout',
    'end',
    'gap',
    'moved',
    'knee',
  ]) {
    const { rule } = waitForReturn();
    rule.step(1.2, obs(upright));
    if (reason === 'timeout') for (const t of [1.4, 1.6, 1.8]) rule.step(t, obs(squat));
    const t = reason === 'timeout' ? 2 : reason === 'gap' ? 1.8 : 1.4;
    const o = obs(reason === 'missing' ? null : { ...squat });
    if (reason === 'ankle' || reason === 'knee') o.body[reason] = null;
    if (reason === 'reset') o.reset = true;
    if (reason === 'deep') o.body = pose(0.58, 0.69);
    if (reason === 'moved') o.body.ankle = { x: 0.1, y: 0.8 };
    const [e] = rule.step(t, o, reason === 'end');
    assert.equal(e.at, t);
    assert.equal(e.start, alarm.start);
    assert.equal(rule.pending, null);
    assert.equal(rule.cleared, null);
  }
});

test('deep falls, tilted bodies, knees near floor and unseen feet bypass squat suppression', () => {
  for (const b of [
    pose(0.58, 0.68),
    { ...squat, up: 0.3 },
    { ...squat, knee: { x: 0.58, y: 0.8 } },
    { ...squat, ankle: null },
  ]) {
    const { rule, events } = waitForReturn('drop', b);
    assert.equal(events[0].kind, 'fall');
    assert.equal(rule.pending, null);
  }
  assert.equal(waitForReturn('tilt').events[0].kind, 'fall');
});

test('the study replays the actual confirmation time, separating a cancellation from a delayed release', () => {
  const rows = [upright, upright, upright, squat, squat, squat, upright, upright].map((b) =>
    obs(b),
  );
  rows[5].events = [alarm];
  const sample = { rows, duration: 1.6, rate: 5 };
  assert.deepEqual(replayKnee(sample, null).alerts, [1]);
  assert.deepEqual(replayKnee(sample, { squats: false }).alerts, [1]);
  assert.deepEqual(replayKnee(sample, {}).cleared, [[1, 1.4]]);
  rows[7] = obs(null);
  const result = replayKnee(sample, {});
  assert.deepEqual(result.released, [[1, 1.4]]);
  assert.deepEqual(result.alerts, [1.4]);
  assert.throws(() => replayKnee({ ...sample, rate: 8 }, {}));
});
test('a partial, duplicate, mislabeled or desynchronized pair cannot enter the study', () => {
  const job = jobs('new')[0];
  const data = [1, 2].map((camera) => ({
    ...job,
    camera,
    id: 'up-s6-a1-c' + camera,
    fall: true,
    duration: 10,
    rate: 5,
    interval: { start: 1, end: 2 },
  }));
  validate('new', job, data);
  assert.throws(() => validate('new', job, [data[1]]));
  assert.throws(() => validate('new', job, [data[0], data[0]]));
  for (const bad of [{ fall: false }, { subject: 7 }, { rate: 8 }, { interval: null }])
    assert.throws(() => validate('new', job, [data[0], { ...data[1], ...bad }]));
});

test('a sustained low motion path supports a hidden landing only with nearby prior descent', () => {
  for (const reason of ['linked', 'unlinked', 'tiny', 'short']) {
    const rule = new KneeRule();
    const events = [];
    for (let i = 0; i < 7; i++) {
      const b = i < 3 ? upright : i === 3 && reason !== 'unlinked' ? pose(0.53, 0.42) : null;
      const o = obs(b);
      if (!b) {
        o.motion = motion(0.39, 0.55);
        if (reason === 'tiny') o.motion.share = 0.01;
        if (reason === 'short' && i === 5) o.motion.share = 0.02;
      }
      events.push(...rule.step(i / 5, o));
    }
    assert.deepEqual(
      events.map((e) => e.mode),
      reason === 'linked' ? ['obscuredKnee'] : [],
      reason,
    );
  }
});

test('the offline 0.10 sheet keeps cohorts and denominators separate and excludes traces', () => {
  function fixture(set) {
    const missing =
      set === 'new' ? ['s6-a9', 's7-a1', 's7-a4', 's7-a5', 's7-a6', 's7-a7', 's7-a8', 's8-a9'] : [];
    const rows = jobs(set)
      .filter((job) => !missing.includes(nameOf(job)))
      .flatMap((job) =>
        [1, 2].map((camera) => ({
          ...job,
          camera,
          rate: 5,
          id: 'private',
          duration: 10,
          fall: job.activity <= 5,
          interval: job.activity <= 5 ? { start: 1, end: 2 } : null,
          baseline: { alerts: [] },
          current: { alerts: job.activity === 2 ? [1.234] : [] },
        })),
      );
    return {
      set,
      missing,
      baseline: summarize(rows, 'baseline'),
      current: summarize(rows, 'current'),
    };
  }
  function exercise(set) {
    const groups = Object.fromEntries(
      ratesFor(set).map((rate) => [rate + '-squat', { fp: 1, tn: 3 }]),
    );
    return { set, baseline: { groups }, current: { groups } };
  }
  const input = {
    prior: fixture('prior'),
    fresh: fixture('new'),
    exercise: exercise('exercise'),
    rates: exercise('rates'),
  };
  const data = sheetCounts(input);
  assert.deepEqual(
    data.groups.map((g) => g[0].cameras[0].total.positive),
    [19, 17],
  );
  assert.deepEqual(
    data.groups.map((g) => g[0].both),
    [4, 4],
  );
  assert.deepEqual(data.exercise[0], [1, 1, 1]);
  assert.doesNotMatch(JSON.stringify(data), /private|1\.234|alerts|delay|body/);
  input.fresh.missing.push('s6-a1');
  assert.throws(() => sheetCounts(input));
});

test('audit counts only observed joints during the source interval including both endpoints', () => {
  const clip = {
    rate: 5,
    interval: { start: 0.2, end: 0.6 },
    rows: [
      { body: null, reset: true },
      { body: upright, candidates: 2 },
      { body: null, reset: true },
      { body: { ...upright, knee: null } },
      { body: null, reset: true },
    ],
  };
  assert.deepEqual(coverage(clip), { samples: 3, torso: 2, knees: 1, resets: 1, multiple: 1 });
  assert.equal(coverage({ ...clip, interval: null }), null);
});
