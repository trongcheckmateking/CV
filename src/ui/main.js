import { setupWatch } from './watch.js';
import { unpack } from '../browser/assets.js';
import { analyze } from '../browser/analyze.js';
import { categories } from '../core/yolox.js';
import { measure, clearMeasure } from './measure.js';
import { eventCSV, titles } from '../core/csv.js';
import { FallRule, torso } from '../core/fall.js';
import { DistantFallDetector } from '../core/distant.js';
import { FallDetector } from '../core/fall-detector.js';
const $ = (s) => document.getElementById(s);
const video = $('movie'),
  screenCanvas = $('overlay'),
  g = screenCanvas.getContext('2d');
for (const [key, label] of Object.entries(categories))
  if (key !== '0') $('category').add(new Option(label, key));
let measuring = false,
  demoFile,
  wideFile,
  obliqueFile,
  companyFile,
  wideSample = false;
let replay = new Map();
function selected() {
  const reacquire =
    $('pose').checked && $('focus').checked && $('zoom').checked && $('rescue').checked;
  const useStability = reacquire && $('posture').checked && $('stability').checked;
  const useSeat = useStability && $('knee').checked && $('seat').checked;
  const usePeople = useSeat && $('people').checked;
  const useRecovery = usePeople && $('recovery').checked;
  const useEdge = useRecovery && $('edge').checked;
  const useAxis = useEdge && $('axis').checked;
  return {
    rate: +$('rate').value,
    usePose: $('pose').checked,
    useFocus: $('pose').checked && $('focus').checked,
    reacquire,
    useStability,
    useKnee: useStability && $('knee').checked,
    useSeat,
    usePeople,
    useRecovery,
    useEdge,
    useAxis,
    useMargin: useAxis && $('margin').checked,
    useHints: usePeople && $('recovery').checked && $('hints').checked,
    usePosture: reacquire && $('posture').checked,
    useZoom: $('pose').checked && $('zoom').checked,
    useSecondary: $('pose').checked && $('zoom').checked && $('secondary').checked,
    category: $('track').checked ? $('category').value : null,
    zone: zone ? { ...zone } : null,
  };
}
let src = null,
  ready = false,
  busy = false,
  stop = false,
  zone = null,
  origin = null,
  previewRect = null,
  events = [],
  reviewed = null;
function stamp(t) {
  const d = new Date(Math.max(0, Math.floor(t * 1000)));
  return d.toISOString().slice(t >= 3600 ? 11 : 14, 21);
}
function message(msg, err = false) {
  $('progressBox').hidden = !msg;
  $('status').textContent = msg;
  $('status').classList.toggle('err', err);
}
function emptyState(title, info) {
  $('blankTitle').textContent = title;
  $('blankInfo').textContent = info;
}
function controls() {
  $('watchTab').disabled = $('boardTab').disabled = busy;
  const draw = ready && !busy && video.paused && video.currentTime < 0.05;
  screenCanvas.classList.toggle('locked', !draw);
  $('clear').hidden = !zone || busy;
  $('first').hidden = !ready || busy || draw;
  $('playRow').hidden = !ready;
  $('annotationLabel').hidden = busy || !replay.size;
  for (const k of [
    'demoButton',
    'wideButton',
    'obliqueButton',
    'companyButton',
    'change',
    'pose',
    'zoom',
    'secondary',
    'focus',
    'rescue',
    'posture',
    'stability',
    'knee',
    'seat',
    'people',
    'recovery',
    'edge',
    'axis',
    'margin',
    'hints',
    'track',
    'category',
    'rate',
    'play',
    'seek',
  ])
    $(k).disabled = busy;
  $('focusInfo').hidden = !$('pose').checked;
  $('rescueLabel').hidden = !$('focus').checked || !$('zoom').checked;
  $('peopleLabel').hidden = !selected().useSeat;
  $('recoveryLabel').hidden = !selected().usePeople;
  $('edgeLabel').hidden = !selected().useRecovery;
  $('marginLabel').hidden = !selected().useAxis;
  $('axisLabel').hidden = !selected().useEdge;
  $('hintsLabel').hidden = !selected().useRecovery;
  $('hintsInfo').hidden = !selected().useHints;
  $('peopleInfo').hidden = !selected().usePeople;
  $('seatLabel').hidden = !selected().useKnee;
  $('kneeLabel').hidden = !selected().useStability;
  $('stabilityLabel').hidden = !selected().usePosture;
  $('postureLabel').hidden = !selected().reacquire;
  $('zoomLabel').hidden = !$('pose').checked;
  $('zoomInfo').hidden = !$('pose').checked || !$('zoom').checked;
  const canRun = ready && (zone || $('pose').checked || $('track').checked);
  $('start').disabled = busy ? stop || measuring : !canRun;
  $('start').textContent =
    busy && !measuring ? (stop ? 'Đang dừng…' : 'Dừng phân tích') : 'Phân tích video';
  $('bench').disabled = busy ? !measuring || stop : !canRun;
  $('bench').textContent = measuring ? (stop ? 'Đang dừng…' : 'Dừng đo') : 'Đo tốc độ';
  $('chooseCategory').hidden = $('trackInfo').hidden = !$('track').checked;
  $('csv').disabled = !events.length || busy;
  $('hint').textContent = measuring
    ? 'Đang so sánh tốc độ trên cùng đoạn video.'
    : busy
      ? zone
        ? 'Vùng theo dõi đã được khóa trong khi phân tích.'
        : 'Đang đọc các khung hình đã lấy mẫu.'
      : zone
        ? 'Đã chọn vùng đồ vật. Khung hình đầu tiên là mốc so sánh.'
        : reviewed && replay.size
          ? 'Khung AI hiển thị theo mẫu gần nhất đã phân tích.'
          : !$('demoBadge').hidden
            ? 'Bấm “Phân tích video” để thử. Kéo thả video của bạn vào đây để đổi clip.'
            : !ready || draw
              ? 'Kéo chuột trên hình đầu để chọn một vùng cố định hoặc bật theo dõi đồ vật bên dưới.'
              : 'Bấm “Về đầu” để khoanh vùng đồ vật.';
  for (const n of document.querySelectorAll('#events button, #events select, #comparison button'))
    n.disabled = busy;
}
function clearResults() {
  events = [];
  reviewed = null;
  $('events').replaceChildren();
  $('blank').hidden = false;
  $('reviewNote').hidden = true;
  $('comparison').hidden = true;
  $('moveCount').textContent = '—';
  replay.clear();
  $('fallCount').textContent = '—';
  $('zoneCount').textContent = '—';
  emptyState('Chưa phân tích', 'Chọn chế độ rồi bấm “Phân tích video”.');
  $('progress').hidden = true;
  message('');
  controls();
}
function paint(points, tone = '#89f7cb', objects = [], axis, people) {
  const w = screenCanvas.width,
    h = screenCanvas.height;
  g.clearRect(0, 0, w, h);
  if (axis) {
    g.save();
    g.translate(axis.x * h, axis.y * h);
    g.rotate((-axis.angle * Math.PI) / 180);
    const half = (axis.length * h) / 2;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(0, -half);
    g.lineTo(0, half);
    g.lineWidth = 6;
    g.strokeStyle = '#13272eca';
    g.stroke();
    g.lineWidth = 3;
    g.strokeStyle = '#ffdf60';
    g.setLineDash([9, 5]);
    g.stroke();
    g.restore();
  }
  const r = previewRect || zone;
  if (r) {
    g.fillStyle = 'rgba(32,200,150,.11)';
    g.strokeStyle = tone;
    g.lineWidth = 3;
    g.fillRect(r.x * w, r.y * h, r.w * w, r.h * h);
    g.strokeRect(r.x * w, r.y * h, r.w * w, r.h * h);
  }
  for (const b of objects) {
    const x = b.x * w,
      y = b.y * h;
    const color = b.moved ? '#ff9d45' : b.armed ? '#83f6c2' : '#ffe487';
    const font = Math.max(12, Math.round(w / 47));
    const label = categories[b.id] + ' #' + b.track;
    g.font = '600 ' + font + 'px Arial';
    g.lineWidth = Math.max(1.5, w / 320);
    g.strokeStyle = color;
    g.strokeRect(x, y, b.w * w, b.h * h);
    const tw = g.measureText(label).width + 10,
      tx = Math.max(0, Math.min(x, w - tw)),
      ty = Math.max(0, y - font - 8);
    g.fillStyle = color;
    g.fillRect(tx, ty, tw, font + 7);
    g.fillStyle = '#082932';
    g.fillText(label, tx + 5, ty + font + 1);
  }
  const subjects = people ?? (points ? [{ points, primary: true }] : []);
  for (const { points, id, primary, hint } of subjects) {
    const color = primary ? '#a6fada' : '#82c6ff';
    g.lineWidth = Math.max(1.5, Math.min(4, w / 220));
    g.strokeStyle = color;
    g.fillStyle = '#fff';
    for (const [i, j] of [
      [11, 12],
      [11, 13],
      [13, 15],
      [12, 14],
      [14, 16],
      [11, 23],
      [12, 24],
      [23, 24],
      [23, 25],
      [25, 27],
      [24, 26],
      [26, 28],
    ]) {
      const a = points[i],
        b = points[j];
      if (Math.min(a.visibility, b.visibility) < 0.45) continue;
      g.beginPath();
      g.moveTo(a.x * w, a.y * h);
      g.lineTo(b.x * w, b.y * h);
      g.stroke();
      for (const p of [a, b]) {
        g.beginPath();
        g.arc(p.x * w, p.y * h, 3.5, 0, 2 * Math.PI);
        g.fill();
      }
    }
    if (id) {
      const anchor = [points[11], points[12], points[23], points[24]]
        .filter((p) => p.visibility >= 0.45)
        .sort((a, b) => a.y - b.y)[0];
      if (!anchor) continue;
      const size = Math.max(10, Math.min(28, Math.round(w / 34)));
      const text = '#' + id + (hint != null ? ' ≈ #' + hint : '');
      g.font = 'bold ' + size + 'px Arial';
      const tw = g.measureText(text).width + 8;
      const x = Math.max(0, Math.min(w - tw, anchor.x * w - tw / 2));
      const y = Math.max(0, Math.min(h - size - 5, anchor.y * h - size - 7));
      g.fillStyle = '#092332';
      g.fillRect(x, y, tw, size + 5);
      g.fillStyle = color;
      g.fillText(text, x + 4, y + size + 1);
    }
  }
}
// Only retain the joints used by paint, never the face or video frames.
function limbs(points) {
  if (!points) return;
  const joints = [];
  for (const i of [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]) {
    const { x, y, visibility } = points[i];
    joints[i] = { x, y, visibility };
  }
  return joints;
}
function repaint(time) {
  if (busy || !reviewed || origin) return;
  const entry = $('annotations').checked
    ? replay.get(Math.floor(time * reviewed.rate + 1e-5))
    : null;
  paint(entry?.points, undefined, entry?.objects, entry?.axis, entry?.people);
}
function clock() {
  $('clock').textContent = stamp(video.currentTime) + ' / ' + stamp(video.duration || 0);
  $('seek').value = video.currentTime;
  if (!busy) {
    controls();
    repaint(video.currentTime);
  }
}
function pauseOrPlay() {
  if (!ready || busy) return;
  if (video.paused)
    video.play().catch(() => message('Không thể phát video. Thử MP4 (H.264).', true));
  else video.pause();
}
video.onplay = () => {
  $('play').textContent = 'Ⅱ';
  controls();
};
video.onpause = () => {
  $('play').textContent = '▶';
  controls();
};
video.ontimeupdate = clock;
$('annotations').onchange = clock;
if (video.requestVideoFrameCallback) {
  const frame = (_, { mediaTime }) => {
    if (!video.paused) repaint(mediaTime);
    video.requestVideoFrameCallback(frame);
  };
  video.requestVideoFrameCallback(frame);
}
$('play').onclick = pauseOrPlay;
$('first').onclick = () => {
  video.pause();
  video.currentTime = 0;
  clock();
};
$('seek').oninput = () => {
  if (!busy) {
    video.pause();
    video.currentTime = +$('seek').value;
  }
};
for (const k of [
  'pose',
  'zoom',
  'secondary',
  'focus',
  'rescue',
  'posture',
  'stability',
  'knee',
  'seat',
  'people',
  'recovery',
  'edge',
  'axis',
  'margin',
  'hints',
  'track',
  'category',
])
  $(k).onchange = () => {
    clearMeasure();
    controls();
  };
$('bench').onclick = async () => {
  if (measuring) {
    stop = true;
    controls();
    return;
  }
  if (busy || !ready) return;
  video.pause();
  const pos = video.currentTime;
  busy = measuring = true;
  stop = false;
  controls();
  paint();
  try {
    await measure(video, selected(), () => stop);
  } finally {
    busy = measuring = stop = false;
    video.currentTime = pos;
    clock();
  }
};
$('clear').onclick = () => {
  zone = null;
  clearMeasure();
  paint();
  controls();
};
$('pick').onclick = $('change').onclick = () => {
  if (!busy) $('file').click();
};
$('file').onchange = () => {
  loadFile($('file').files[0]);
  $('file').value = '';
};
for (const ev of ['dragover', 'dragleave', 'drop'])
  document.addEventListener(ev, (e) => {
    e.preventDefault();
    $('stage').classList.toggle('drag', ev === 'dragover' && !busy);
    if (ev === 'drop' && !busy && !$('reviewPanel').hidden) loadFile(e.dataTransfer.files[0]);
  });
function openDemo(file) {
  if (busy || !file) return;
  $('pose').checked = true;
  $('zoom').checked = file === wideFile || file === obliqueFile || file === companyFile;
  if (file === companyFile) $('focus').checked = true;
  $('secondary').checked = true;
  $('track').checked = false;
  $('rate').value = '5';
  loadFile(file);
}
$('companyButton').onclick = () => openDemo(companyFile);
$('demoButton').onclick = () => openDemo(demoFile);
$('wideButton').onclick = () => openDemo(wideFile);
$('obliqueButton').onclick = () => openDemo(obliqueFile);
document.addEventListener('DOMContentLoaded', async () => {
  try {
    demoFile = new File([await unpack('demo')], 'Cảnh ngã mô phỏng', { type: 'video/mp4' });
    wideFile = new File([await unpack('wideDemo')], 'Ngã ngang ở xa', { type: 'video/mp4' });
    obliqueFile = new File([await unpack('obliqueDemo')], 'Ngã chéo về phía camera', {
      type: 'video/mp4',
    });
    companyFile = new File([await unpack('companyDemo')], 'Ngã cạnh người ngồi', {
      type: 'video/mp4',
    });
    // Never replace a video chosen while the demo was loading.
    if (!src) openDemo(obliqueFile);
    else
      $('companyButton').hidden =
        $('demoButton').hidden =
        $('wideButton').hidden =
        $('obliqueButton').hidden =
          false;
  } catch {
    // A missing illustration must not prevent manual file selection.
    controls();
  }
});
function loadFile(file) {
  if (!file || busy) return;
  video.pause();
  ready = false;
  zone = null;
  origin = previewRect = null;
  clearMeasure();
  clearResults();
  if (src) URL.revokeObjectURL(src);
  src = URL.createObjectURL(file);
  const target = src;
  $('filename').textContent = file.name;
  wideSample = file === wideFile || file === obliqueFile || file === companyFile;
  $('companyButton').hidden = !companyFile || file === companyFile;
  $('demoButton').hidden = !demoFile || file === demoFile;
  $('wideButton').hidden = !wideFile || file === wideFile;
  $('obliqueButton').hidden = !obliqueFile || file === obliqueFile;
  $('demoBadge').hidden = true;
  $('empty').hidden = false;
  video.hidden = screenCanvas.hidden = $('change').hidden = true;
  $('stage').classList.remove('loaded');
  $('stage').style.aspectRatio = '';
  message('Đang mở video…');
  function error() {
    if (src !== target || busy) return;
    message(
      'Không đọc được video. Hãy thử tệp MP4 mã hóa H.264 hoặc WebM trên Chrome hoặc Edge mới.',
      true,
    );
  }
  video.onerror = error;
  video.onloadeddata = () => {
    if (src !== target) return;
    const aspect = video.videoWidth / video.videoHeight;
    if (!Number.isFinite(video.duration) || video.duration <= 0 || !aspect) {
      error();
      return;
    }
    $('stage').style.aspectRatio = String(aspect);
    $('stage').style.setProperty('--aspect', String(aspect));
    $('stage').classList.add('loaded');
    const scale = Math.min(1, 896 / video.videoWidth, 768 / video.videoHeight);
    screenCanvas.width = Math.round(video.videoWidth * scale);
    screenCanvas.height = Math.round(video.videoHeight * scale);
    $('empty').hidden = true;
    video.hidden = screenCanvas.hidden = $('change').hidden = false;
    $('demoBadge').hidden = file !== demoFile && !wideSample;
    if (wideSample) video.currentTime = 1.6;
    if (!$('demoBadge').hidden)
      emptyState(
        'Thử với video mẫu',
        'Bấm “Phân tích video” để tìm mốc nghi ngã, sau đó chọn mốc để xem lại.',
      );
    $('seek').max = video.duration;
    ready = true;
    clock();
    paint();
    message('');
    controls();
  };
  video.src = src;
  video.load();
}
function pointer(e) {
  const r = screenCanvas.getBoundingClientRect();
  return [
    Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)),
    Math.min(1, Math.max(0, (e.clientY - r.top) / r.height)),
  ];
}
screenCanvas.onpointerdown = (e) => {
  if (!ready || busy || !video.paused || video.currentTime >= 0.05 || e.button !== 0) return;
  screenCanvas.setPointerCapture(e.pointerId);
  origin = pointer(e);
};
screenCanvas.onpointermove = (e) => {
  if (!origin) return;
  const [x, y] = pointer(e);
  previewRect = {
    x: Math.min(x, origin[0]),
    y: Math.min(y, origin[1]),
    w: Math.abs(x - origin[0]),
    h: Math.abs(y - origin[1]),
  };
  paint();
};
screenCanvas.onpointerup = (e) => {
  if (!origin) return;
  screenCanvas.onpointermove(e);
  if (previewRect.w * screenCanvas.width >= 12 && previewRect.h * screenCanvas.height >= 12) {
    zone = previewRect;
    clearMeasure();
    message('Đã khoanh vùng. Bấm “Phân tích video” để áp dụng.');
  } else message('Vùng quá nhỏ. Hãy kéo chuột để chọn vùng lớn hơn.', true);
  origin = previewRect = null;
  paint();
  controls();
};
screenCanvas.onpointercancel = () => {
  origin = previewRect = null;
  paint();
};
function appendEvent(e) {
  if (!e) return;
  if (e.repeatOf != null) {
    const i = events.findLastIndex(
      (v) =>
        v.kind === 'fall' &&
        v.at === e.repeatOf &&
        v.mode === 'landing' &&
        (e.repeatPerson == null || e.repeatPerson === v.person),
    );
    const node = $('events').children[i];
    if (node) {
      const note = ' Đã gộp mốc ngã ngửa (' + e.mode + ') lúc ' + e.at.toFixed(3) + ' giây.';
      events[i].detail += note;
      node.querySelector('p').textContent += note;
      const jump = document.createElement('button');
      jump.disabled = true;
      jump.className = 'merged';
      jump.textContent = 'Xem mốc đã gộp ' + stamp(e.at);
      jump.onclick = () => {
        video.pause();
        video.currentTime = e.at;
        clock();
      };
      node.append(jump);
      return;
    }
  }
  e = { ...e, label: 'Chưa xem' };
  events.push(e);
  if (e.kind === 'review') $('reviewNote').hidden = false;
  else $(e.kind + 'Count').textContent = events.filter((x) => x.kind === e.kind).length;
  $('blank').hidden = true;
  const node = document.createElement('article');
  node.className = 'event';
  node.dataset.kind = e.kind;
  const title = titles[e.kind];
  node.innerHTML =
    '<div class="row"><strong>' +
    title +
    '</strong><button class="time" disabled>▶ ' +
    stamp(e.start) +
    '</button></div><p></p><label>Đánh giá <select disabled><option>Chưa xem</option><option>Đúng</option><option>Báo nhầm</option><option>Chưa rõ</option></select></label>';
  node.querySelector('p').textContent = e.detail;
  if (['lateral', 'oblique', 'projected', 'foreshortened', 'secondary'].includes(e.mode)) {
    node.querySelector('p').textContent += ' Đường vàng biểu thị hướng của vùng ảnh thay đổi.';
    for (let i = Math.round(e.start * reviewed.rate); i <= Math.round(e.at * reviewed.rate); i++) {
      const sample = replay.get(i);
      if (sample) sample.axis = e.mode === 'secondary' ? sample.secondary : sample.shape;
    }
  }
  if (e.kind === 'fall') {
    const timing = document.createElement('small');
    timing.textContent = 'Bắt đầu ' + stamp(e.start) + ' · Báo nghi ngã ' + stamp(e.at);
    node.querySelector('p').before(timing);
  }
  node.querySelector('select').onchange = (ev) => (e.label = ev.target.value);
  node.querySelector('button').onclick = () => {
    video.pause();
    video.currentTime = Math.max(0, e.start - 3);
    pauseOrPlay();
  };
  $('events').appendChild(node);
}
function compareFalls(
  prior,
  previous,
  v04,
  v07,
  v08,
  v09,
  v10,
  v11,
  v12,
  v13,
  v14,
  v15,
  cleared,
  walked,
) {
  const filtered = $('cleared');
  filtered.replaceChildren();
  filtered.hidden = !cleared.length && !walked.length;
  for (const [marks, reason] of [
    [cleared, 'Đã lọc vì người đứng thẳng lại.'],
    [walked, 'Đã lọc vì người đi tiếp từ mép ảnh.'],
  ]) {
    if (!marks.length) continue;
    const explanation = document.createElement('small');
    explanation.textContent = reason + ' Chọn mốc gốc để kiểm tra lại.';
    filtered.append(explanation);
    for (const at of marks) {
      const jump = document.createElement('button');
      jump.textContent = stamp(at);
      jump.setAttribute('aria-label', reason + ' Xem lại lúc ' + stamp(at));
      jump.onclick = () => {
        if (!busy && ready) {
          video.pause();
          video.currentTime = at;
          clock();
        }
      };
      filtered.append(jump);
    }
  }
  const current = events.filter((e) => e.kind === 'fall');
  $('compareHint').textContent = reviewed.useMargin
    ? 'So sánh 0.15 và 0.16. Kiểm tra mã từng người trong thẻ sự kiện. Khi tư thế sát mép bị nhiễu, ứng dụng chờ thêm để xem người có đi tiếp không.'
    : reviewed.useAxis
      ? 'So sánh 0.14 và 0.15. Chọn mốc để xem lại. Với cảnh ngã ngửa, kiểm tra vai, hông và chân của cùng người qua hai mẫu.'
      : reviewed.useEdge
        ? 'So sánh 0.13 và 0.14. Chọn mốc để xem cảnh báo. Bật “Hiện khung AI” để xem mã sau che. Tư thế tìm thêm chỉ giúp hiển thị. Luật báo mới xét người ngã sát mép dưới.'
        : reviewed.useRecovery
          ? 'So sánh 0.12 và 0.13. Chọn một mốc để kiểm tra cảnh báo và bật “Hiện khung AI” để xem số quỹ đạo.'
          : reviewed.usePeople
            ? 'So sánh 0.11 và 0.12 trên cùng video. Bật “Hiện khung AI” để kiểm tra từng quỹ đạo. Mất dấu có thể làm số quỹ đạo thay đổi.'
            : reviewed.useSeat
              ? 'Bản 0.10 và 0.11 dùng cùng tư thế và chuyển động. Chọn mốc để xem lúc mỗi bản báo nghi ngã.'
              : reviewed.useKnee
                ? 'Bản 0.9 và 0.10 dùng cùng tư thế và chuyển động. Chọn mốc báo đầu để đối chiếu. Kiểm tra lại cả các cảnh đã lọc.'
                : reviewed.useStability
                  ? 'Các luật dùng cùng quỹ đạo của 0.9. Tắt kiểm tra ngồi xổm và bám người để chạy lại toàn bộ bản 0.8.'
                  : reviewed.usePosture
                    ? 'Hai bản dùng cùng các mẫu tư thế. Chọn mốc để xem lại cảnh báo đầu tiên của mỗi bản.'
                    : reviewed.useFocus
                      ? reviewed.reacquire
                        ? 'Tắt “Tìm lại khi mất dấu” và phân tích lại để đối chiếu với 0.6.'
                        : 'Đang bám một người. Tắt bám người để so sánh các phiên bản 0.2–0.5.'
                      : 'Chọn mốc để xem khung hình lúc báo. Các bản dùng cùng video và nhịp lấy mẫu.';
  if (reviewed.useAxis && $('events').querySelector('.merged'))
    $('compareHint').textContent +=
      ' Dòng hiện tại đếm sau khi gộp. Xem mốc báo thứ hai trong thẻ sự kiện.';
  const suffix = reviewed.useZoom ? ' · Tìm xa' : '';
  for (const [id, list, version] of [
    ['prior', prior, 'v0.2'],
    ['previous', previous, 'v0.3' + suffix],
    ['v04', v04, 'v0.4' + suffix],
    ['v07', v07, reviewed.useStability ? 'Luật 0.7' : 'v0.7 · Tìm lại'],
    ['v08', v08, 'Luật 0.8'],
    ['v09', v09, 'v0.9 · Ổn định'],
    ['v10', v10, 'v0.10 · Chống gối'],
    ['v11', v11, 'v0.11 · Ghế và ngã nhanh'],
    ['v12', v12, 'v0.12 · Hai người'],
    ['v13', v13, 'v0.13 · Cúi và bám lại'],
    ['v14', v14, 'v0.14 · Sau che và sát mép'],
    ['v15', v15, 'v0.15 · Ngã ngửa'],
    [
      'current',
      current,
      reviewed.useMargin
        ? 'v0.16 · Mép ảnh và hai người'
        : reviewed.useAxis
          ? 'v0.15 · Ngã ngửa'
          : reviewed.useEdge
            ? 'v0.14 · Sau che và sát mép'
            : reviewed.useRecovery
              ? 'v0.13 · Cúi và bám lại'
              : reviewed.usePeople
                ? 'v0.12 · Hai người'
                : reviewed.useSeat
                  ? 'v0.11 · Ghế và ngã nhanh'
                  : reviewed.useKnee
                    ? 'v0.10 · Chống gối'
                    : reviewed.useStability
                      ? 'v0.9 · Ổn định'
                      : reviewed.usePosture
                        ? 'v0.8 · Khụy gối'
                        : reviewed.useFocus
                          ? reviewed.reacquire
                            ? 'v0.7 · Tìm lại'
                            : 'v0.6 · Bám người'
                          : 'v0.5' +
                            (reviewed.useZoom
                              ? reviewed.useSecondary
                                ? ' · 2 vùng'
                                : ' · 1 vùng'
                              : ''),
    ],
  ]) {
    $(id).hidden =
      id === 'v15'
        ? !reviewed.useMargin
        : id === 'v14'
          ? !reviewed.useAxis
          : id === 'v13'
            ? !reviewed.useEdge
            : id === 'v12'
              ? !reviewed.useRecovery
              : id === 'v11'
                ? !reviewed.usePeople
                : id === 'v10'
                  ? !reviewed.useSeat
                  : id === 'v09'
                    ? !reviewed.useKnee
                    : id === 'v08'
                      ? !reviewed.useStability
                      : id === 'v07'
                        ? !reviewed.usePosture
                        : reviewed.useFocus && id !== 'current';
    if ($(id).hidden) continue;
    const row = $(id).cells;
    row[0].textContent = version;
    row[1].textContent = list.length;
    row[2].textContent = '—';
    if (!list.length) continue;
    const { at } = list[0];
    const jump = document.createElement('button');
    jump.textContent = stamp(at);
    jump.setAttribute('aria-label', 'Xem mốc báo đầu của ' + version + ' lúc ' + stamp(at));
    jump.onclick = () => {
      if (busy || !ready) return;
      video.pause();
      video.currentTime = at;
      clock();
    };
    row[2].replaceChildren(jump);
  }
  $('comparison').hidden = false;
}
$('start').onclick = async () => {
  if (busy) {
    stop = true;
    controls();
    return;
  }
  if (!ready || (!zone && !$('pose').checked && !$('track').checked)) return;
  const usePose = $('pose').checked,
    rate = +$('rate').value,
    total = video.duration;
  video.pause();
  busy = true;
  stop = false;
  clearResults();
  reviewed = selected();
  const compare = usePose && !reviewed.useFocus;
  const baseline = compare ? new FallRule() : null;
  const prevDetector = compare ? new FallDetector() : null;
  const distant = compare && reviewed.useZoom ? new DistantFallDetector() : null;
  const aspect = screenCanvas.width / screenCanvas.height;
  const prior = [],
    previous = [],
    v04 = [],
    v07 = [],
    v08 = [],
    v09 = [],
    v10 = [],
    v11 = [],
    v12 = [],
    v13 = [],
    v14 = [],
    v15 = [],
    walked = [],
    cleared = [];
  let waitingForReturn = false;
  if (reviewed.category) $('moveCount').textContent = '0';
  if (usePose) $('fallCount').textContent = '0';
  if (zone) $('zoneCount').textContent = '0';
  emptyState('Đang phân tích', 'Có thể dừng để xem lại phần đã chạy.');
  const bar = $('progress');
  bar.value = 0;
  bar.hidden = false;
  let n = 0,
    seen = 0,
    recovered = 0,
    rescued = 0,
    resets = 0,
    multiple = 0,
    together = 0,
    localPeople = 0,
    axisFound = 0,
    axisSearch = 0,
    gapFound = 0,
    joined = 0,
    relinked = 0,
    armed = 0,
    elapsed = 0;
  try {
    message(usePose || reviewed.category ? 'Đang nạp mô hình tại máy…' : 'Đang lấy hình mẫu…');
    for await (const result of analyze(video, reviewed, () => stop)) {
      const { points, score } = result;
      const body = torso(points, aspect);
      const old = baseline?.push(n / rate, body);
      if (old) prior.push(old);
      const extra = torso(result.recoveredPoints, aspect);
      const previousFall = prevDetector?.push(n / rate, body, result.motion, extra);
      if (previousFall) previous.push(previousFall);
      const wideFall = distant?.push(n / rate, body, result.motion, extra, result.shape);
      if (wideFall) v04.push(wideFall);
      elapsed = result.elapsed;
      if (result.hasBody) seen++;
      if (result.targetReset) resets++;
      if (result.candidateCount > 1) multiple++;
      if (result.people?.length === 2) together++;
      if (result.personFound) localPeople++;
      if (result.recoveredPoints) recovered++;
      if (result.reacquired) rescued++;
      armed = result.armed;
      const detected = result.recoveredPoints ?? points;
      if (result.objects.length || detected || result.shape || result.people?.length)
        replay.set(n, {
          objects: result.objects,
          points: result.people ? undefined : limbs(detected),
          people: result.people?.map(({ points, id, primary, hint }) => ({
            points: limbs(points),
            hint,
            id,
            primary,
          })),
          shape: result.shape,
          secondary: result.secondary,
        });
      if (result.baselineAlert) v07.push(result.baselineAlert);
      if (result.postureAlert) v08.push(result.postureAlert);
      if (result.seatAlert) v11.push(result.seatAlert);
      if (result.kneeAlert) v10.push(result.kneeAlert);
      if (result.stabilityAlert) v09.push(result.stabilityAlert);
      if (result.clearedAt != null) cleared.push(result.clearedAt);
      v15.push(...(result.axisAlerts ?? []));
      if (result.walkCleared != null) walked.push(result.walkCleared);
      v14.push(...(result.edgeAlerts ?? []));
      axisSearch += Number(!!result.axisSearch);
      axisFound += Number(!!result.axisFound);
      v13.push(...(result.recoveryAlerts ?? []));
      gapFound += Number(!!result.gapFound);
      joined += result.joined ?? 0;
      v12.push(...(result.peopleAlerts ?? []));
      cleared.push(...(result.returnCleared ?? []));
      relinked += result.relinked ?? 0;
      waitingForReturn = !!result.kneePending || !!result.returnPending || !!result.walkPending;
      result.events.forEach(appendEvent);
      paint(
        detected,
        result.changed ? '#ffb676' : '#89f7cb',
        result.objects,
        undefined,
        result.people,
      );
      n++;
      bar.value = Math.min(1, n / rate / total);
      clock();
      message(
        'Đã phân tích ' +
          Math.round(bar.value * 100) +
          '% · ' +
          n +
          ' mẫu' +
          (reviewed.category ? ' · ' + armed + ' vật đã theo dõi' : '') +
          (zone ? ' · Vùng thay đổi ' + Math.round(100 * score) + '%' : ''),
      );
    }
    const speed = Math.min(total, n / rate) / Math.max(0.001, elapsed);
    const warning = usePose && seen < Math.max(1, n * 0.15);
    const noTarget = reviewed.category && !armed;
    message(
      (stop ? 'Đã dừng ở ' + stamp(video.currentTime) : 'Hoàn tất') +
        ' · ' +
        n +
        ' mẫu · ' +
        speed.toFixed(2) +
        '× thời lượng thực' +
        (usePose ? ' · Thấy thân người ở ' + seen + '/' + n + ' mẫu.' : '') +
        (reviewed.usePeople
          ? ' Bám đồng thời hai người ở ' +
            together +
            '/' +
            n +
            ' mẫu. Tìm thấy tư thế bổ sung ở ' +
            localPeople +
            ' mẫu.'
          : reviewed.useFocus
            ? ' Có nhiều tư thế ở ' + multiple + ' mẫu. Khởi tạo lại mục tiêu ' + resets + ' lần.'
            : '') +
        (reviewed.useAxis && axisSearch
          ? ' Kiểm tra ngã ngửa, thấy thân ở ' + axisFound + '/' + axisSearch + ' lần quét thêm.'
          : '') +
        (reviewed.useEdge
          ? ' Sau che, tìm thêm tư thế ở ' + gapFound + ' mẫu và ghép mã cũ ' + joined + ' lần.'
          : '') +
        (reviewed.useRecovery ? ' Nối lại quỹ đạo ' + relinked + ' lần.' : '') +
        (reviewed.useZoom
          ? ' Tìm lại được ' +
            recovered +
            ' mẫu' +
            (reviewed.reacquire ? ', gồm ' + rescued + ' mẫu nhờ quét bổ sung.' : '.')
          : '') +
        (reviewed.category
          ? noTarget
            ? ' Chưa xác lập được đồ vật. Kiểm tra loại vật, ánh sáng và vùng chọn.'
            : ' · Đã theo dõi ' + armed + ' vật.'
          : '') +
        (stop && waitingForReturn
          ? ' Còn một cảnh chưa xác nhận khi dừng. Xem lại đoạn cuối vừa phân tích.'
          : '') +
        (warning ? ' Ít mẫu thấy rõ người. Kết quả tư thế có thể không đáng tin.' : ''),
      warning || noTarget,
    );
    emptyState(
      stop ? 'Đã dừng' : 'Chưa tìm thấy sự kiện',
      'Kết quả chỉ phản ánh các mẫu đã phân tích. Hãy kiểm tra lại video gốc.',
    );
    if (!stop) bar.value = 1;
    if (usePose && !stop)
      compareFalls(
        prior,
        previous,
        distant ? v04 : previous,
        v07,
        v08,
        v09,
        v10,
        v11,
        v12,
        v13,
        v14,
        v15,
        cleared,
        walked,
      );
  } catch (err) {
    console.error(err);
    message(err.message, true);
    emptyState('Chưa hoàn tất', 'Thử lại với một clip ngắn.');
  } finally {
    busy = false;
    stop = false;
    paint();
    controls();
    if (!events.length && !video.error) video.currentTime = 0;
    if (events.length && !video.error)
      video.currentTime =
        wideSample && events[0].kind === 'fall' ? events[0].at : Math.max(0, events[0].start - 3);
    clock();
  }
};
$('csv').onclick = () => {
  if (!events.length || !reviewed || busy) return;
  const body = eventCSV(events, reviewed);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\uFEFF' + body], { type: 'text/csv;charset=utf-8' }));
  a.download = 'SafeVision-' + Date.now() + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
};

setupWatch(() => {
  video.pause();
});
