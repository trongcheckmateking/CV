import { createWatch } from '../browser/watch.js';
import { unpack } from '../browser/assets.js';
import { seekStable } from '../browser/video.js';
import { labels } from '../core/watch.js';

const $ = (id) => document.getElementById(id);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const time = (t) => t.toFixed(1).replace('.', ',') + ' s';
export function setupWatch(pauseReview) {
  const v = $('sourceVideo'),
    canvas = $('watchCanvas'),
    ctx = canvas.getContext('2d');
  let active = false,
    stop = false,
    stream,
    source,
    ready = false,
    log = [],
    mark,
    rest,
    loading = 0;
  let cancelRequest, used, stats;
  const note = (text) => ($('liveStatus').textContent = text);
  const badge = (text) => ($('liveBadge').textContent = text);
  const fields = [
    'liveMode',
    'liveDemo',
    'livePick',
    'liveInput',
    'liveCam',
    'extraCrops',
    'dynamicRate',
    'lowLight',
    'watchItems',
    'drawRest',
    'noRest',
    'localNotify',
    'reviewTab',
    'boardTab',
  ];
  const release = () => {
    for (const track of stream?.getTracks() ?? []) track.stop();
    stream = null;
    v.srcObject = null;
  };
  function lock(value) {
    active = value;
    for (const key of fields) $(key).disabled = value;
    if (!value) $('extraCrops').disabled = $('liveMode').value === 'classic';
    $('liveRun').textContent = value ? 'Dừng' : 'Chạy thử';
    $('liveRun').disabled = value ? stop : !ready;
    $('liveExport').disabled = !log.length && !stats?.frames;
  }
  function reset() {
    log = [];
    stats = { frames: 0, objectRuns: 0, workerRuns: 0 };
    $('liveThroughput').hidden = true;
    $('liveLog').replaceChildren();
    $('liveFps').textContent = $('dynamicRate').checked ? '2–8 Hz' : '5 Hz';
    $('liveTime').textContent = '0,0 s';
    $('seenNow').textContent = '—';
    $('liveFrames').textContent = '0';
    $('liveIDs').textContent = 'Mã người chỉ có hiệu lực trong một phiên.';
  }
  function draw(row) {
    const w = canvas.width,
      h = canvas.height;
    if (v.readyState >= 2) ctx.drawImage(v, 0, 0, w, h);
    if (rest) {
      ctx.strokeStyle = '#fcd477';
      ctx.lineWidth = 3;
      ctx.fillStyle = '#fcd47733';
      const area = [rest.x * w, rest.y * h, rest.w * w, rest.h * h];
      ctx.fillRect(...area);
      ctx.strokeRect(...area);
    }
    if (!row) return;
    const size = Math.max(12, Math.round(w * 0.023));
    ctx.font = 'bold ' + size + 'px sans-serif';
    for (const { id, body: b, score, cal } of row.people) {
      const x = b.x * h,
        y = b.y * h,
        l = b.length * h;
      const color = score >= 0.86 ? '#ff9f58' : '#85fbd4';
      ctx.lineWidth = 3;
      ctx.strokeStyle = color;
      ctx.strokeRect(x - l * 0.68, y - l, l * 1.36, l * 2);
      const left = Math.max(0, Math.min(w - 4 * size, x - 0.68 * l)),
        top = Math.max(0, y - l - size * 1.6);
      ctx.fillStyle = color;
      ctx.fillRect(left, top, size * 3.8, size * 1.6);
      ctx.fillStyle = '#0d2630';
      ctx.fillText('#' + id, left + 3, top + size * 1.2);
      if (cal) {
        ctx.beginPath();
        ctx.moveTo(x - l / 2, cal.floor * h);
        ctx.lineTo(x + l / 2, cal.floor * h);
        ctx.stroke();
      }
    }
    for (const b of row.objects) {
      ctx.strokeStyle = '#ffcf63';
      ctx.strokeRect(b.x * w, b.y * h, b.w * w, b.h * h);
    }
  }
  function resize() {
    const f = Math.min(1, 896 / v.videoWidth, 768 / v.videoHeight);
    canvas.width = Math.round(v.videoWidth * f);
    canvas.height = Math.round(v.videoHeight * f);
  }
  function cancelMark() {
    canvas.classList.remove('marking');
    mark = null;
    $('drawRest').textContent = 'Khoanh vùng nghỉ';
    $('noRest').hidden = !rest;
  }
  function record(event, notify) {
    const message =
      labels[event.kind] +
      (event.source === 'motion' ? ' · Chuyển động' : '') +
      (event.id ? ' · #' + event.id : event.kind === 'fall' ? ' · Chưa rõ mã' : '') +
      (event.item ? ' · ' + event.item : '') +
      (event.rest ? ' · Vùng nghỉ' : '');
    log.push({
      at: event.at,
      kind: event.kind,
      id: event.id,
      source: event.source,
      reason: event.reason,
      evidence: event.evidence,
      item: event.item,
      rest: event.rest,
    });
    if (log.length > 200) log.shift();
    const item = document.createElement('li');
    item.textContent = time(event.at) + ' · ' + message;
    if (event.reason) {
      const why = document.createElement('div');
      why.textContent = event.reason;
      item.append(why);
    }
    const warn = ['fall', 'still', 'lost', 'carry', 'signal'].includes(event.kind);
    item.classList.toggle('warn', warn);
    $('liveLog').prepend(item);
    if ($('liveLog').childElementCount > 200) $('liveLog').lastChild.remove();
    $('liveExport').disabled = false;
    if (warn && notify && window.Notification?.permission === 'granted') {
      try {
        new Notification('SafeVision', {
          body: message,
          tag: 'safevision-' + event.kind + '-' + (event.id ?? event.item ?? ''),
        });
      } catch {
        $('notifyNote').textContent = 'Máy không hỗ trợ thông báo. Xem nhật ký trong trang.';
      }
    }
  }
  async function load(file) {
    if (active) return;
    const token = ++loading;
    ready = false;
    rest = null;
    cancelMark();
    reset();
    lock(false);
    badge('Đang mở');
    note('Đang đọc video tại máy.');
    try {
      const blob = file || new Blob([await unpack('demo')], { type: 'video/mp4' });
      if (token !== loading) return;
      if (source) URL.revokeObjectURL(source);
      source = URL.createObjectURL(blob);
      $('liveTitle').textContent = file?.name ?? 'Cảnh mẫu · Ngã ngang';
      v.src = source;
      await new Promise((resolve, reject) => {
        const timer = setTimeout(() => done(false), 12000);
        function done(ok) {
          clearTimeout(timer);
          v.removeEventListener('loadeddata', loaded);
          v.removeEventListener('error', error);
          ok ? resolve() : reject(Error());
        }
        function loaded() {
          done(true);
        }
        function error() {
          done(false);
        }
        v.addEventListener('loadeddata', loaded);
        v.addEventListener('error', error);
      });
      if (token !== loading) return;
      if (!Number.isFinite(v.duration) || !v.videoWidth) throw Error();
      await seekStable(v, Math.min(0.005, v.duration / 2));
      if (token !== loading) return;
      resize();
      draw();
      ready = true;
      badge('Video có sẵn');
      note('Chạy thử để xem mã người và các mốc cảnh báo.');
    } catch {
      if (token === loading) {
        badge('Không đọc được');
        note('Chọn một tệp MP4 hoặc WebM khác.');
      }
    } finally {
      if (token === loading && !active) lock(false);
    }
  }
  function halt() {
    if (!active) return;
    stop = true;
    cancelRequest?.();
    if (stream) release();
    $('liveRun').disabled = true;
    note('Đang dừng…');
  }
  async function run(cam) {
    if (active || (!cam && !ready)) return;
    loading++;
    stop = false;
    reset();
    cancelMark();
    lock(true);
    let frames = 0;
    try {
      if (cam) {
        ready = false;
        rest = null;
        cancelMark();
        badge('Chờ webcam');
        note('Cho phép truy cập webcam để theo dõi trên máy này.');
        if (!navigator.mediaDevices?.getUserMedia) throw Error();
        let cancelled = false;
        const cancel = new Promise((resolve) => {
          cancelRequest = () => {
            cancelled = true;
            resolve(null);
          };
        });
        const request = navigator.mediaDevices
          .getUserMedia({ video: true, audio: false })
          .then((media) => {
            if (cancelled) media.getTracks().forEach((t) => t.stop());
            return media;
          });
        const media = await Promise.race([cancel, request]);
        cancelRequest = undefined;
        if (!media) return;
        if (stop) {
          media.getTracks().forEach((t) => t.stop());
          return;
        }
        stream = media;
        v.removeAttribute('src');
        v.srcObject = media;
        await v.play();
        resize();
        draw();
        $('liveTitle').textContent = 'Webcam tại máy';
      } else await seekStable(v, 0);
      if (stop) return;
      const adaptive = $('dynamicRate').checked,
        items = $('watchItems').checked,
        tiles = $('extraCrops').checked;
      badge('Đang nạp mô hình');
      const step = await createWatch(v.videoWidth, v.videoHeight, {
        items,
        tiles,
        rest,
        adaptive,
        lowLight: $('lowLight').checked,
        profile: $('liveMode').value,
      });
      if (stop) return;
      const start = performance.now();
      let last = -1,
        sourceTime = -1,
        signal = start;
      badge(cam ? 'Webcam đang bật' : 'Đang phân tích');
      note(
        cam
          ? 'Giữ trang ở phía trước. Nhấn Dừng để tắt webcam.'
          : 'Phân tích theo thời gian video. Nhấn Dừng để kết thúc sớm.',
      );
      for (let i = 0; !stop; i++) {
        let t;
        if (cam) {
          await sleep(30);
          if (stop) break;
          const now = performance.now();
          if (!stream?.active || now - signal > 3000) {
            record({ kind: 'signal', at: (now - start) / 1000 }, $('localNotify').checked);
            throw Error();
          }
          if (v.currentTime === sourceTime || v.readyState < 2) continue;
          sourceTime = v.currentTime;
          signal = now;
          t = (now - start) / 1000;
          if (t - last < 0.1) continue;
        } else {
          t = i / (adaptive ? 8 : 5);
          if (t >= v.duration) break;
          await seekStable(v, t);
        }
        if (stop) break;
        last = t;
        const row = await step(v, t);
        if (stop) break;
        if (!row) continue;
        used = row.profile;
        frames++;
        stats.frames = frames;
        stats.lowLight = $('lowLight').checked;
        if (row.parallelCrop) stats.cropWorkerRuns = (stats.cropWorkerRuns ?? 0) + 1;
        if (row.parallel !== undefined) stats.objectRuns++;
        if (row.parallel) stats.workerRuns++;
        stats.samplesPerSecond = +(
          (frames * 1000) /
          Math.max(1, performance.now() - start)
        ).toFixed(2);
        const speed = $('liveThroughput');
        speed.hidden = false;
        speed.textContent =
          'Tốc độ xử lý trung bình · ' +
          stats.samplesPerSecond.toLocaleString('vi-VN') +
          ' mẫu/giây' +
          (items
            ? ' · Cả hai mô hình trên ' +
              stats.objectRuns +
              ' mẫu' +
              (row.parallel ? ' · Song song' : ' · Tuần tự')
            : '');
        draw(row);
        $('seenNow').textContent = row.people.length + ' người';
        $('liveFrames').textContent = frames;
        $('liveTime').textContent = time(t);
        $('liveFps').textContent = row.rate + ' Hz';
        $('liveIDs').textContent =
          (used === 'classic' ? 'Bám sau che · ' : 'RC2 · ') +
          (row.people
            .map(
              (p) =>
                '#' +
                p.id +
                (p.recovered ? ' · Bám lại' : '') +
                (p.cal ? ' · Có mốc đứng' : '') +
                (p.rest ? ' · Vùng nghỉ' : ''),
            )
            .join(' / ') || 'Chưa thấy rõ người ở mẫu này.');
        for (const e of row.events) record(e, $('localNotify').checked);
      }
      badge(stop ? 'Đã dừng' : 'Hoàn tất');
      note(
        (stop ? 'Đã dừng. ' : 'Hoàn tất. ') +
          frames +
          ' mẫu, ' +
          log.length +
          ' mốc trong nhật ký. Tải trước khi đổi nguồn hoặc chạy lại.',
      );
    } catch {
      badge(stop ? 'Đã dừng' : 'Gián đoạn');
      note(
        stop
          ? 'Đã dừng phiên.'
          : cam
            ? 'Không nhận được hình hoặc không khởi động được mô hình. Kiểm tra thiết bị và quyền webcam.'
            : 'Không thể phân tích. Kiểm tra định dạng video và trình duyệt.',
      );
    } finally {
      cancelRequest = undefined;
      if (cam) {
        release();
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        $('liveTitle').textContent = 'Webcam đã tắt';
        badge('Webcam đã tắt');
        if (stop) note('Đã dừng. Webcam đã được nhả.');
      }
      lock(false);
    }
  }
  for (const mode of ['review', 'watch', 'board'])
    $(mode + 'Tab').onclick = () => {
      if (active && mode !== 'watch') return;
      for (const key of ['review', 'watch', 'board']) {
        $(key + 'Panel').hidden = key !== mode;
        $(key + 'Tab').setAttribute('aria-pressed', String(key === mode));
      }
      if (mode !== 'review') pauseReview();
      if (mode === 'watch' && !source) load();
    };
  $('dynamicRate').onchange = () => {
    $('liveFps').textContent = $('dynamicRate').checked ? '2–8 Hz' : '5 Hz';
  };
  $('liveMode').onchange = () => {
    $('extraCrops').disabled = $('liveMode').value === 'classic';
  };
  $('liveRun').onclick = () => (active ? halt() : run(false));
  $('liveCam').onclick = () => run(true);
  $('liveDemo').onclick = () => load();
  $('livePick').onclick = () => $('liveInput').click();
  $('liveInput').onchange = (ev) => {
    const file = ev.target.files[0];
    if (file) load(file);
    ev.target.value = '';
  };
  $('localNotify').onchange = async (e) => {
    const box = e.target;
    if (!box.checked) return;
    try {
      if ((await Notification.requestPermission()) === 'granted') return;
    } catch {}
    box.checked = false;
    $('notifyNote').textContent = 'Chưa có quyền thông báo. Vẫn có thể xem diễn biến tại đây.';
  };
  $('liveExport').onclick = () => {
    const blob = new Blob(
      [JSON.stringify({ version: '1.0 RC2', profile: used, stats, events: log }, null, 2)],
      {
        type: 'application/json',
      },
    );
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'SafeVision-session.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $('drawRest').onclick = () => {
    if (!ready) return note('Hãy chọn một video để khoanh vùng nghỉ.');
    if (canvas.classList.contains('marking')) return cancelMark();
    canvas.classList.add('marking');
    $('drawRest').textContent = 'Hủy khoanh';
    note('Kéo trên video để đánh dấu giường hoặc ghế. Vùng chỉ áp dụng cho video hiện tại.');
  };
  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    const clamp = (v) => Math.min(1, Math.max(0, v));
    return [clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height)];
  };
  canvas.onpointerdown = (e) => {
    if (canvas.classList.contains('marking')) {
      mark = pos(e);
      canvas.setPointerCapture(e.pointerId);
    }
  };
  canvas.onpointermove = (e) => {
    if (!mark) return;
    const [x, y] = pos(e),
      [a, b] = mark;
    rest = { x: Math.min(a, x), y: Math.min(b, y), w: Math.abs(x - a), h: Math.abs(y - b) };
    draw();
  };
  canvas.onpointerup = (e) => {
    if (!mark) return;
    canvas.onpointermove(e);
    if (rest.w < 0.03 || rest.h < 0.03) rest = null;
    cancelMark();
    draw();
    note(rest ? 'Đã đánh dấu vùng nghỉ.' : 'Vùng quá nhỏ. Hãy kéo lại.');
  };
  canvas.onpointercancel = () => {
    rest = null;
    cancelMark();
    draw();
  };
  $('noRest').onclick = () => {
    rest = null;
    cancelMark();
    draw();
  };
  window.addEventListener('pagehide', halt);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (stream || cancelRequest)) halt();
  });
}
