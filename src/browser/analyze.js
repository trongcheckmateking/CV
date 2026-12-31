import { AppearanceHints } from '../core/appearance.js';
import { torsoColor } from './appearance.js';
import { Continuity } from '../core/continuity.js';
import { WalkRule } from '../core/walk.js';
import { SeparateAlerts } from '../core/separate.js';
import { ReviewFlags } from '../core/review-flags.js';
import { AxisReturn, descentTarget } from '../core/axis-return.js';
import { descentReader } from './descent.js';
import { BorderRule } from '../core/border.js';
import { gapReader } from './continuity.js';
import { RecoveryRule } from '../core/relink.js';
import { PeopleMonitor } from '../core/people.js';
import { searchPerson } from '../core/people-search.js';
import { personReader } from './people-search.js';
import { SeatRule } from '../core/seat.js';
import { KneeRule } from '../core/knee.js';
import { StabilityRule } from '../core/stability.js';
import { nearRival } from '../core/reacquire.js';
import { posture, PostureRule } from '../core/posture.js';
import { torso } from '../core/fall.js';
import { PoseFocus, poseCandidates } from '../core/focus.js';
import { patchReader } from './reacquire.js';
import { makeRecovery } from './recover.js';
import { foregroundRegions } from '../core/silhouette.js';
import { motionHeight, motionWidth, motionRegion } from '../core/motion.js';
import { openYOLOX } from './yolox.js';
import { openPose } from './pose.js';
import { seekStable, seekTo } from './video.js';
import { AnalysisSession } from '../core/session.js';

const poseError =
  'Không thể chạy mô hình tư thế. Dùng Chrome hoặc Edge mới có WebGL 2. Có thể bỏ chọn tìm té ngã và chỉ thử vùng đồ vật.';

function makeTileReader(source, zone) {
  const tile = document.createElement('canvas');
  tile.width = 64;
  tile.height = 64;
  const ctx = tile.getContext('2d', { willReadFrequently: true });
  return () => {
    ctx.drawImage(
      source,
      zone.x * source.width,
      zone.y * source.height,
      zone.w * source.width,
      zone.h * source.height,
      0,
      0,
      tile.width,
      tile.height,
    );
    return ctx.getImageData(0, 0, tile.width, tile.height).data;
  };
}

export function makeMotionReader(source, useZoom) {
  const tile = document.createElement('canvas');
  tile.width = motionWidth;
  tile.height = motionHeight;
  const ctx = tile.getContext('2d', { willReadFrequently: true });
  const aspect = source.width / source.height;
  let previous, reference;
  return () => {
    ctx.drawImage(source, 0, 0, motionWidth, motionHeight);
    const current = ctx.getImageData(0, 0, motionWidth, motionHeight).data;
    const motion = previous ? motionRegion(previous, current, aspect) : null;
    const regions = reference ? foregroundRegions(reference, current, aspect) : null;
    if (useZoom) reference ??= current;
    previous = current;
    return { motion, ...regions };
  };
}

// One decoded sample at a time. Never draw overlays into the reference image.
export async function* analyze(
  video,
  {
    rate,
    usePose,
    zone,
    category,
    inspectFrame,
    frameSource,
    useFocus = false,
    usePosture = false,
    useStability = false,
    useKnee = false,
    useSeat = false,
    usePeople = false,
    useRecovery = false,
    useEdge = false,
    useAxis = false,
    useMargin = false,
    useHints = false,
    inspectPeople,
    refineFocus = true,
    reacquire = true,
    useZoom = false,
    useSecondary = true,
    limit = Infinity,
  },
  isStopped,
) {
  const raw = document.createElement('canvas');
  const scale = Math.min(1, 896 / video.videoWidth, 768 / video.videoHeight);
  raw.width = Math.round(video.videoWidth * scale);
  raw.height = Math.round(video.videoHeight * scale);
  const ctx = raw.getContext('2d', { willReadFrequently: true });
  const recover = usePose && useZoom ? makeRecovery(raw) : null;
  const stable = usePose && usePosture && useStability ? new StabilityRule() : null;
  const knee = stable && useKnee ? new KneeRule() : null;
  const seat = knee && useSeat ? new SeatRule() : null;
  const focus =
    usePose && useFocus
      ? new PoseFocus(refineFocus, !!recover && refineFocus && reacquire, !!stable)
      : null;
  const patch = focus && recover && refineFocus && reacquire ? patchReader(raw) : null;
  const people = seat && patch && usePeople ? new PeopleMonitor() : null;
  const recovery = people && useRecovery ? new RecoveryRule() : null;
  const border = recovery && useEdge ? new BorderRule() : null;
  const axis = border && useAxis ? new AxisReturn() : null;
  const review = axis && new ReviewFlags();
  const separate = axis && useMargin ? new SeparateAlerts() : null;
  const walk = separate && new WalkRule(raw.width / raw.height);
  const readDescent = axis && descentReader(raw);
  let previousShape, previousTime;
  const continuity = border && new Continuity();
  const readGap = border && gapReader(raw);
  const appearance = recovery && useHints ? new AppearanceHints() : null;
  const findPerson = people ? personReader(raw) : null;
  const readMotion = usePose ? makeMotionReader(raw, useZoom) : null;
  const sample = zone ? makeTileReader(raw, zone) : null;
  const loading = performance.now();
  let engine = null;
  if (usePose) {
    try {
      engine = await openPose(useFocus);
    } catch (cause) {
      throw new Error(poseError, { cause });
    }
  }
  let detect = null;
  if (category) {
    try {
      detect = await openYOLOX();
    } catch (cause) {
      throw new Error(
        'Không thể nạp YOLOX. Hãy thử Chrome hoặc Edge mới, hoặc tắt theo dõi đồ vật.',
        { cause },
      );
    }
  }
  const loadMs = performance.now() - loading;
  const session = new AnalysisSession({
    pose: usePose,
    focus: refineFocus ? focus : null,
    useZoom,
    zone,
    category,
    rate,
    aspect: raw.width / raw.height,
  });
  const context = usePose && usePosture ? new PostureRule() : null;
  const began = performance.now();
  for (let i = 0; i / rate < Math.min(video.duration, limit) && !isStopped(); i++) {
    // Live inputs are already decoded. One next() advances exactly one accepted sample.
    const external = frameSource?.();
    const t = external?.at ?? i / rate;
    const start = performance.now();
    if (!external) {
      if (stable) await seekStable(video, t);
      else await seekTo(video, t);
    }
    if (isStopped()) break;
    ctx.drawImage(external?.canvas ?? video, 0, 0, raw.width, raw.height);
    inspectFrame?.(ctx);
    const decoded = performance.now();
    let targetReset = false,
      candidateCount = 0,
      points = null,
      reacquired = false,
      measurements,
      recoveredPoints;
    const { motion = null, shape = null, secondary = null } = readMotion?.() ?? {};
    if (engine) {
      try {
        const poses = engine.detect(raw).landmarks;
        points = poses[0];
        const candidates = focus ? poseCandidates(poses, session.aspect) : [];
        if (focus) {
          candidateCount = candidates.length;
          const chosen = focus.pick(t, candidates, motion);
          points = chosen.body ? poses[chosen.body.index] : null;
          targetReset = chosen.reset;
          if (targetReset) session.resetTarget();
        }
        // A crop without association could silently put a bystander back
        // into the trajectory we just rejected.
        if (!focus?.crowded) recoveredPoints = recover?.(engine, motion, points);
        else if (refineFocus && !points && focus.guide && t - focus.guide.t <= 0.6 + 1e-6) {
          recoveredPoints = recover?.(engine, focus.guide, null, true);
          if (patch && nearRival(focus, t, candidates, torso(recoveredPoints, session.aspect)))
            recoveredPoints = undefined;
        }
        if (patch && focus.crowded && !points && !recoveredPoints) {
          recoveredPoints = await patch(
            focus,
            t,
            candidates,
            [shape, useSecondary ? secondary : null],
            motion,
          );
          reacquired = !!recoveredPoints;
        }
        if (patch && recoveredPoints) focus.observePatch(t, torso(recoveredPoints, session.aspect));
        if (people) {
          const all = recoveredPoints ? [...poses, recoveredPoints] : poses;
          const candidates = all
            .map((points) => ({ points, body: posture(points, session.aspect) }))
            .filter((q) => q.body);
          const bodies = candidates.map((q) => q.body);
          const area = searchPerson(bodies, motion, shape);
          const local = area ? await findPerson(area, bodies) : null;
          measurements = { candidates, bodies, local, searched: !!area };
        }
      } catch (cause) {
        throw new Error(poseError, { cause });
      }
    }
    const posed = performance.now();
    const detections = detect ? await detect(raw) : [];
    const inferred = performance.now();
    const result = session.push(
      t,
      points,
      sample?.(),
      detections,
      motion,
      recoveredPoints,
      shape,
      useSecondary ? secondary : null,
    );
    const end = (i + 1) / rate >= video.duration;
    if (end) {
      const pending = session.fall?.finish(video.duration);
      if (pending) result.events.push(pending);
    }
    if (context) {
      const observation = {
        body: posture(recoveredPoints ?? points, session.aspect),
        reset: targetReset,
        motion,
        events: result.events,
      };
      result.baselineAlert = result.events.find((e) => e.kind === 'fall');
      result.events = context.step(t, observation, end);
      if (stable) {
        result.postureAlert = result.events.find((e) => e.kind === 'fall');
        result.events = stable.step(t, { ...observation, events: result.events }, end);
        result.clearedAt = stable.cleared;
        if (knee) {
          result.stabilityAlert = result.events.find((e) => e.kind === 'fall');
          result.events = knee.step(
            t,
            { ...observation, events: result.events, candidates: candidateCount },
            end,
          );
          result.kneePending = knee.pending != null;
          if (knee.cleared != null) result.clearedAt = knee.cleared;
          if (seat) {
            result.kneeAlert = result.events.find((e) => e.kind === 'fall');
            result.events = seat.step(t, {
              ...observation,
              shape,
              events: result.events,
              candidates: candidateCount,
              pending: result.kneePending,
              cleared: knee.cleared != null,
            });
          }
        }
      }
    }
    if (people) {
      const { bodies, candidates, local, searched } = measurements;
      const selected = posture(recoveredPoints ?? points, session.aspect);
      result.seatAlert = result.events.find((e) => e.kind === 'fall');
      const all = local ? [...candidates, local] : candidates;
      const frame = {
        bodies: all.map((q) => q.body),
        selected,
        motion,
        shape,
        events: result.events,
      };
      const original = people.step(t, frame, end);
      let tracked = recovery ? recovery.step(t, original, frame, end) : original;
      if (recovery) {
        result.peopleAlerts = original.events.filter((e) => e.kind === 'fall');
        result.relinked = tracked.relinked;
        result.returnCleared = tracked.cleared;
        result.returnPending = tracked.waiting;
      }
      if (border) {
        result.recoveryAlerts = tracked.events.filter((e) => e.kind === 'fall');
        let judged = border.step(t, tracked, motion);
        if (axis) {
          result.edgeAlerts = judged.events.filter((e) => e.kind === 'fall');
          const target = descentTarget(
            { motion, shape, searched, local },
            previousShape,
            t - previousTime,
          );
          const upright = target ? await readDescent(target, frame.bodies) : null;
          judged = axis.step(t, judged, motion, upright);
          judged = { ...judged, events: review.step(t, judged, selected) };
          if (separate) {
            result.axisAlerts = judged.events.filter(
              (e) => e.kind === 'fall' && e.repeatOf == null,
            );
            judged = walk.step(t, separate.step(t, judged, frame), end, frame.bodies);
            result.walkCleared = judged.walkCleared;
            result.walkPending = judged.walkPending;
          }
          previousShape = shape;
          previousTime = t;
          result.axisSearch = !!target;
          result.axisFound = !!upright;
        }
        const plan = continuity.plan(t, judged);
        const extra = plan.target ? await readGap(plan.target) : null;
        tracked = continuity.apply(
          t,
          judged,
          plan,
          extra && { index: all.length, body: extra.body },
        );
        if (tracked.found) all.push(extra);
        result.gapFound = tracked.found;
        result.joined = tracked.joined;
      }
      result.events = tracked.events;
      const hints = appearance?.step(
        t,
        { ...tracked, visible: tracked.visible.filter((v) => !v.local) },
        (b) => torsoColor(ctx, b),
      );
      result.people = tracked.visible.map(({ id, index }) => ({
        id,
        points: all[index].points,
        hint: hints?.get(id),
        primary: id === tracked.primary,
      }));
      result.personSearch = searched;
      result.personFound = !!local;
      result.hasBody = !!result.people.length;
      inspectPeople?.({
        bodies,
        local: local?.body ?? null,
        searched,
        selected,
        motion,
        shape,
        events: frame.events,
        tracked,
      });
    }
    const timing = {
      loadMs,
      decode: decoded - start,
      pose: posed - decoded,
      detect: inferred - posed,
      frame: performance.now() - start,
    };
    yield {
      ...result,
      targetReset,
      reacquired,
      candidateCount,
      timing,
      points,
      recoveredPoints,
      motion,
      shape,
      secondary: useSecondary ? secondary : null,
      elapsed: (performance.now() - began) / 1000,
    };
  }
}
