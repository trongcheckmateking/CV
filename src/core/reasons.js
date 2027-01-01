// Human-readable observations only. Do not expose model scores as probabilities.
export function explainFall({ source, evidence: e, detail }) {
  if (detail) return detail;
  if (e?.cue === 'pose')
    return (
      'Tâm thân hạ ' +
      e.dropPct +
      '% chiều cao ảnh trong ' +
      e.spanMs +
      ' ms. Thân lệch ' +
      e.angle +
      '° so với hướng đứng.'
    );
  if (source !== 'motion') return 'Chuỗi tư thế cho thấy người hạ thấp nhanh.';
  if (!e) return 'Mô hình nhận thấy chuyển động đi xuống qua nhiều khung hình.';
  const cue = {
    rapid: 'Chuyển động đi xuống liên tiếp',
    tilt: 'Thân nghiêng và hạ thấp',
    rotation: 'Vùng chuyển động đổi hướng khi hạ thấp',
    fusion: 'Tư thế và chuyển động cùng cho thấy độ cao giảm',
    descent: 'Vùng chuyển động hạ nhanh',
    gap: 'Mất tư thế trong lúc có chuyển động đi xuống',
  }[e.cue];
  return (
    cue +
    '. Tâm vùng thay đổi hạ ' +
    e.dropPct +
    '% chiều cao ảnh trong ' +
    e.spanMs +
    ' ms.' +
    (e.poseVisible ? '' : ' Chưa xác định được người.')
  );
}
export function poseEvidence(history) {
  const { t, b } = history.at(-1);
  const upright = history.filter((r) => r.t < t - 0.15 && r.b.up > 0.82);
  const first = upright.reduce((p, r) => (p.b.y < r.b.y ? p : r));
  return {
    cue: 'pose',
    dropPct: Math.round((b.y - first.b.y) * 100),
    spanMs: Math.round((t - first.t) * 1000),
    angle: Math.round((Math.acos(Math.max(-1, Math.min(1, b.up))) * 180) / Math.PI),
  };
}
