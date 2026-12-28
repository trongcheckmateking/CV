/*
  Bản tham chiếu để đo hiệu quả của quy tắc theo thời gian.
  Tọa độ các điểm là phần ảnh từ 0 đến 1. Các khoảng thời gian tính bằng giây.
  Ngưỡng thăm dò trên URFD. Chưa xác thực với camera gia đình.
*/
export function torso(points, aspect) {
  if (!points) return null;
  const ok = (i) => points[i] && points[i].visibility >= 0.45;
  function center(a, b) {
    if (ok(a) && ok(b))
      return { x: (points[a].x + points[b].x) / 2, y: (points[a].y + points[b].y) / 2 };
    return ok(a) ? points[a] : ok(b) ? points[b] : null;
  }
  const s = center(11, 12),
    h = center(23, 24);
  if (!s || !h) return null;
  const dx = (s.x - h.x) * aspect,
    dy = h.y - s.y,
    length = Math.hypot(dx, dy);
  if (length < 0.055) return null;
  return { x: ((s.x + h.x) / 2) * aspect, y: (s.y + h.y) / 2, up: dy / length, length };
}
export class FallRule {
  constructor({ hysteresis = true, stablePose = false } = {}) {
    this.stablePose = stablePose;
    this.hysteresis = hysteresis;
  }

  history = [];
  candidate = null;
  last = null;
  blocked = false;

  // At end-of-file only. An interrupted candidate is never counted as a detected fall.
  finish(t) {
    const candidate = this.candidate;
    this.candidate = null;
    if (!candidate?.deep) return;
    return {
      kind: 'review',
      start: candidate.t,
      at: t,
      detail:
        'Thân người hạ thấp gần cuối clip. Không đủ quan sát tiếp theo để xác nhận. Hãy xem lại đoạn cuối.',
    };
  }

  push(t, body) {
    this.history = this.history.filter((p) => t - p.t <= 1.6);
    // Khoảng mất dấu ngắn được phép, nhưng phải quan sát lại tư thế mới ra sự kiện.
    if (this.last !== null && t - this.last > (this.candidate ? 0.85 : 0.55)) {
      this.candidate = null;
      this.history = [];
    }
    if (!body) return;
    this.last = t;
    const standing = body.up >= 0.82;
    const sideways = Math.abs(body.up) <= 0.54;
    if (this.blocked) {
      if (standing) this.blocked = false;
      else return;
    }
    if (this.candidate) {
      const { prev, t: start, mode } = this.candidate;
      // Sau khi thấy thân xoay ngang, góc vai và hông dễ nhiễu lúc chạm đất.
      // Dùng độ hạ thân để xác nhận, không yêu cầu từng mẫu giữ cùng góc.
      // Hysteresis: chỉ cho phép dao động sau khi có bằng chứng hạ thân đủ sâu.
      const reached = body.y - prev.y >= 0.85 * prev.length;
      const maintained =
        this.hysteresis && this.candidate.deep && body.y - prev.y >= 0.65 * prev.length;
      if (reached) this.candidate.deep = true;
      const stillLow =
        mode === 'tilt'
          ? reached || maintained
          : body.y - prev.y >= Math.max(0.23, 0.9 * prev.length);
      // Two consecutive upright observations are stronger evidence of recovery
      // than an isolated (possibly noisy) angle while the torso is still low.
      const recovered =
        this.stablePose && mode === 'tilt' && standing && t - this.candidate.uprightAt <= 0.4;
      this.candidate.uprightAt = standing ? t : -Infinity;
      if (!stillLow || recovered) this.candidate = null;
      else if (t - start >= 0.6 - 1e-6) {
        this.blocked = true;
        this.candidate = null;
        this.history = [];
        const detail =
          mode === 'tilt'
            ? 'Thân hạ nhanh rồi có tư thế gần ngang.'
            : 'Thân hạ rất nhanh và vẫn ở thấp. Có thể nhầm với ngồi xuống.';
        return { kind: 'fall', mode, start, at: t, detail: detail + ' Xem lại để kiểm tra.' };
      } else return;
    }
    // Nhánh 1 theo độ nghiêng. Nhánh 2 cho góc nhìn khiến thân vẫn trông thẳng.
    const nearby = this.history.filter((p) => Math.abs(body.x - p.x) < 2.6 * p.length);
    const tilted = sideways && nearby.find((p) => body.y - p.y > 0.52 * p.length);
    const drop = nearby.find((p) => t - p.t <= 1 && body.y - p.y > Math.max(0.3, p.length));
    if (tilted || drop) {
      const prev = tilted || drop;
      this.candidate = {
        t,
        prev,
        mode: tilted ? 'tilt' : 'drop',
        deep: body.y - prev.y >= 0.85 * prev.length,
        uprightAt: -Infinity,
      };
    } else if (standing) {
      // Foreshortening can make the torso appear tiny during a bend. Do not
      // use a collapsed length as a new ruler for the following samples.
      if (this.stablePose && nearby.some((p) => t - p.t <= 1 && body.length < 0.6 * p.length))
        return;
      this.history.push({ ...body, t });
    }
  }
}
