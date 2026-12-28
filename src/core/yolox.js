// COCO indices are the zero-based positions in YOLOX's contiguous 80-class output.
export const categories = {
  0: 'Người',
  1: 'Xe đạp',
  3: 'Xe máy',
  24: 'Balo',
  26: 'Túi xách',
  28: 'Vali',
  39: 'Chai',
  63: 'Laptop',
  67: 'Điện thoại',
};
export const size = 416;
export function packBGR(rgba) {
  const plane = size * size,
    data = new Float32Array(plane * 3);
  // The pinned YOLOX-Nano checkpoint takes BGR float32 planes in [0, 255].
  for (let i = 0; i < plane; i++) {
    data[i] = rgba[4 * i + 2];
    data[plane + i] = rgba[4 * i + 1];
    data[plane * 2 + i] = rgba[4 * i];
  }
  return data;
}
function iou(a, b) {
  const w = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const h = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return (w * h) / (a.w * a.h + b.w * b.h - w * h);
}
export function decodeYOLOX(data, width, height) {
  if (data.length !== 3549 * 85) throw Error('Sai kích thước đầu ra YOLOX-Nano.');
  const clip = (x) => Math.max(0, Math.min(1, x));
  const candidates = [];
  let index = 0;
  for (const s of [8, 16, 32]) {
    const grid = size / s;
    for (let y = 0; y < grid; y++)
      for (let x = 0; x < grid; x++, index += 85) {
        if (data[index + 4] < 0.1) continue;
        let id = 0;
        for (let c = 1; c < 80; c++) if (data[index + 5 + c] > data[index + 5 + id]) id = c;
        const confidence = data[index + 4] * data[index + 5 + id];
        if (!categories[id] || confidence < 0.1) continue;
        const cx = (data[index] + x) * s,
          cy = (data[index + 1] + y) * s;
        const hw = (Math.exp(data[index + 2]) * s) / 2,
          hh = (Math.exp(data[index + 3]) * s) / 2;
        const left = clip((cx - hw) / width),
          top = clip((cy - hh) / height);
        const w = clip((cx + hw) / width) - left,
          h = clip((cy + hh) / height) - top;
        if (w > 0 && h > 0) candidates.push({ x: left, y: top, w, h, id, confidence });
      }
  }
  const kept = [];
  for (const box of candidates.sort((a, b) => b.confidence - a.confidence)) {
    if (!kept.some((a) => a.id === box.id && iou(a, box) > 0.45)) kept.push(box);
    if (kept.length >= 64) break;
  }
  return kept;
}
