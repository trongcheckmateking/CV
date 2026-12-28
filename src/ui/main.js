import { analyze } from '../browser/analyze.js';
import { eventCSV } from '../core/csv.js';
const $ = (s) => document.getElementById(s);
const video = $('movie'),
  screenCanvas = $('overlay'),
  g = screenCanvas.getContext('2d');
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
  const draw = ready && !busy && video.paused && video.currentTime < 0.05;
  screenCanvas.classList.toggle('locked', !draw);
  $('clear').hidden = !zone || busy;
  $('first').hidden = !ready || busy || draw;
  $('playRow').hidden = !ready;
  for (const k of ['change', 'pose', 'rate', 'play', 'seek']) $(k).disabled = busy;
  $('start').disabled = busy ? stop : !ready || (!zone && !$('pose').checked);
  $('start').textContent = busy ? (stop ? 'Đang dừng…' : 'Dừng phân tích') : 'Phân tích video';
  $('csv').disabled = !events.length || busy;
  $('hint').textContent = busy
    ? zone
      ? 'Vùng theo dõi đã được khóa trong khi phân tích.'
      : 'Đang kiểm tra tư thế từng khung hình.'
    : zone
      ? 'Đã chọn vùng đồ vật. Khung hình đầu tiên là mốc so sánh.'
      : !ready || draw
        ? 'Để theo dõi đồ vật, kéo chuột khoanh sát món đồ ở khung hình đầu tiên.'
        : 'Bấm “Về đầu” để khoanh vùng đồ vật.';
  for (const n of $('events').querySelectorAll('button,select')) n.disabled = busy;
}
function clearResults() {
  events = [];
  reviewed = null;
  $('events').replaceChildren();
  $('blank').hidden = false;
  $('fallCount').textContent = '—';
  $('zoneCount').textContent = '—';
  emptyState('Chưa phân tích', 'Chọn chế độ rồi bấm “Phân tích video”.');
  $('progress').hidden = true;
  message('');
  controls();
}
function paint(points, tone = '#89f7cb') {
  const w = screenCanvas.width,
    h = screenCanvas.height;
  g.clearRect(0, 0, w, h);
  const r = previewRect || zone;
  if (r) {
    g.fillStyle = 'rgba(32,200,150,.11)';
    g.strokeStyle = tone;
    g.lineWidth = 3;
    g.fillRect(r.x * w, r.y * h, r.w * w, r.h * h);
    g.strokeRect(r.x * w, r.y * h, r.w * w, r.h * h);
  }
  if (points) {
    g.lineWidth = 3;
    g.strokeStyle = '#a6fada';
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
  }
}
function clock() {
  $('clock').textContent = stamp(video.currentTime) + ' / ' + stamp(video.duration || 0);
  $('seek').value = video.currentTime;
  if (!busy) controls();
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
$('pose').onchange = controls;
$('clear').onclick = () => {
  zone = null;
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
    if (ev === 'drop' && !busy) loadFile(e.dataTransfer.files[0]);
  });
function loadFile(file) {
  if (!file || busy) return;
  video.pause();
  ready = false;
  zone = null;
  origin = previewRect = null;
  clearResults();
  if (src) URL.revokeObjectURL(src);
  src = URL.createObjectURL(file);
  const target = src;
  $('filename').textContent = file.name;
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
    $('stage').classList.add('loaded');
    const scale = Math.min(1, 896 / video.videoWidth, 768 / video.videoHeight);
    screenCanvas.width = Math.round(video.videoWidth * scale);
    screenCanvas.height = Math.round(video.videoHeight * scale);
    $('empty').hidden = true;
    video.hidden = screenCanvas.hidden = $('change').hidden = false;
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
  e.label = 'Chưa xem';
  events.push(e);
  $(e.kind + 'Count').textContent = events.filter((x) => x.kind === e.kind).length;
  $('blank').hidden = true;
  const node = document.createElement('article');
  node.className = 'event';
  const title = e.kind === 'fall' ? 'Nghi té ngã' : 'Vùng đồ vật thay đổi';
  node.innerHTML =
    '<div class="row"><strong>' +
    title +
    '</strong><button class="time" disabled>▶ ' +
    stamp(e.start) +
    '</button></div><p></p><label>Đánh giá <select disabled><option>Chưa xem</option><option>Đúng</option><option>Báo nhầm</option><option>Chưa rõ</option></select></label>';
  node.querySelector('p').textContent = e.detail;
  node.querySelector('select').onchange = (ev) => (e.label = ev.target.value);
  node.querySelector('button').onclick = () => {
    video.pause();
    video.currentTime = Math.max(0, e.start - 3);
    pauseOrPlay();
  };
  $('events').appendChild(node);
}
$('start').onclick = async () => {
  if (busy) {
    stop = true;
    controls();
    return;
  }
  if (!ready || (!zone && !$('pose').checked)) return;
  const usePose = $('pose').checked,
    rate = +$('rate').value,
    total = video.duration;
  video.pause();
  busy = true;
  stop = false;
  clearResults();
  reviewed = { rate, usePose, zone: zone ? { ...zone } : null };
  if (usePose) $('fallCount').textContent = '0';
  if (zone) $('zoneCount').textContent = '0';
  emptyState('Đang phân tích', 'Có thể dừng để xem lại phần đã chạy.');
  const bar = $('progress');
  bar.value = 0;
  bar.hidden = false;
  let n = 0,
    seen = 0,
    elapsed = 0;
  try {
    message(usePose ? 'Đang nạp mô hình tư thế tại máy…' : 'Đang lấy hình mẫu…');
    for await (const result of analyze(video, reviewed, () => stop)) {
      const { points, score } = result;
      elapsed = result.elapsed;
      if (result.hasBody) seen++;
      result.events.forEach(appendEvent);
      paint(points, result.changed ? '#ffb676' : '#89f7cb');
      n++;
      bar.value = Math.min(1, n / rate / total);
      clock();
      message(
        'Đã phân tích ' +
          Math.round(bar.value * 100) +
          '% · ' +
          n +
          ' mẫu' +
          (zone ? ' · Vùng thay đổi ' + Math.round(100 * score) + '%' : ''),
      );
    }
    const speed = Math.min(total, n / rate) / Math.max(0.001, elapsed);
    const warning = usePose && seen < Math.max(1, n * 0.15);
    message(
      (stop ? 'Đã dừng ở ' + stamp(video.currentTime) : 'Hoàn tất') +
        ' · ' +
        n +
        ' mẫu · ' +
        speed.toFixed(2) +
        '× thời lượng thực' +
        (usePose ? ' · Thấy thân người ở ' + seen + '/' + n + ' mẫu.' : '') +
        (warning ? ' Ít mẫu thấy rõ người. Kết quả tư thế có thể không đáng tin.' : ''),
      warning,
    );
    emptyState(
      stop ? 'Đã dừng' : 'Chưa tìm thấy sự kiện',
      'Kết quả chỉ phản ánh các mẫu đã phân tích. Hãy kiểm tra lại video gốc.',
    );
    if (!stop) bar.value = 1;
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
    if (events.length && !video.error) video.currentTime = Math.max(0, events[0].start - 3);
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
