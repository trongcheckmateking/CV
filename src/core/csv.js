export const titles = {
  fall: 'Nghi té ngã',
  move: 'Đồ vật di chuyển',
  zone: 'Vùng đồ vật thay đổi',
  review: 'Thiếu dữ liệu cuối clip',
};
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
      'loai_theo_doi',
      'vat_the',
      'co_nguoi_gan',
      'quy_tac_nga',
      'tim_lai_tu_the',
      'xet_vung_thu_hai',
      'bam_mot_nguoi',
      'tim_lai_khi_mat_dau',
      'xet_khuy_goi_va_cui_nhat_do',
      'kiem_tra_ngoi_xom_va_bam_nguoi',
      'nga_chong_goi_khi_khuat_chan',
      'nga_tu_ghe_va_nga_nhanh',
      'bam_hai_nguoi',
      'ma_quy_dao',
      'loc_cui_va_bam_lai',
      'cho_tu_giay',
      'tim_lai_sau_che_va_nga_sat_bien',
      'nga_ngua_khi_khuat_chan',
      'loc_di_sat_mep_va_tach_canh_bao',
    ],
  ];
  const box = reviewed.zone;
  for (const e of events) {
    const coords = box ? [box.x, box.y, box.w, box.h].map((v) => v.toFixed(4)) : ['', '', '', ''];
    rows.push([
      titles[e.kind],
      e.start.toFixed(3),
      e.at.toFixed(3),
      e.label,
      reviewed.rate,
      +reviewed.usePose,
      ...coords,
      e.detail,
      reviewed.category || '',
      e.item ?? '',
      e.personNear === undefined ? '' : e.personNear ? 'Có' : 'Chưa thấy',
      e.mode ?? '',
      Number(!!reviewed.useZoom),
      Number(!!reviewed.useZoom && reviewed.useSecondary !== false),
      Number(!!reviewed.usePose && !!reviewed.useFocus),
      Number(
        !!reviewed.usePose && !!reviewed.useZoom && !!reviewed.useFocus && !!reviewed.reacquire,
      ),
      Number(!!reviewed.usePose && !!reviewed.usePosture),
      Number(!!reviewed.usePose && !!reviewed.usePosture && !!reviewed.useStability),
      Number(
        !!reviewed.usePose &&
          !!reviewed.usePosture &&
          !!reviewed.useStability &&
          !!reviewed.useKnee,
      ),
      Number(
        !!reviewed.usePose &&
          !!reviewed.usePosture &&
          !!reviewed.useStability &&
          !!reviewed.useKnee &&
          !!reviewed.useSeat,
      ),
      Number(!!reviewed.usePeople),
      reviewed.usePeople && e.kind === 'fall' ? (e.person ?? '') : '',
      Number(!!reviewed.usePeople && !!reviewed.useRecovery),
      e.delayedFrom?.toFixed(3) ?? '',
      Number(!!reviewed.usePeople && !!reviewed.useRecovery && !!reviewed.useEdge),
      Number(
        !!reviewed.usePeople && !!reviewed.useRecovery && !!reviewed.useEdge && !!reviewed.useAxis,
      ),
      Number(
        !!reviewed.usePeople &&
          !!reviewed.useRecovery &&
          !!reviewed.useEdge &&
          !!reviewed.useAxis &&
          !!reviewed.useMargin,
      ),
    ]);
  }
  const body = rows
    .map((row) => row.map((x) => '"' + String(x).replaceAll('"', '""') + '"').join(','))
    .join('\r\n');
  return body;
}
