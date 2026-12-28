export function eventCSV(events, reviewed) {
  const rows = [
    [
      'su_kien',
      'bat_dau_giay',
      'ghi_nhan_giay',
      'danh_gia',
      'lay_mau_fps',
      'tu_the',
      'x',
      'y',
      'rong',
      'cao',
      'ghi_chu',
    ],
  ];
  const box = reviewed.zone;
  for (const e of events) {
    const coords = box ? [box.x, box.y, box.w, box.h].map((v) => v.toFixed(4)) : ['', '', '', ''];
    rows.push([
      e.kind === 'fall' ? 'Nghi té ngã' : 'Vùng đồ vật thay đổi',
      e.start.toFixed(3),
      e.at.toFixed(3),
      e.label,
      reviewed.rate,
      +reviewed.usePose,
      ...coords,
      e.detail,
    ]);
  }
  const body = rows
    .map((row) => row.map((x) => '"' + String(x).replaceAll('"', '""') + '"').join(','))
    .join('\r\n');
  return body;
}
