# SafeVision 1.0 RC2

[Báo cáo PDF, 58 trang](SafeVision-Nghien-cuu.pdf#page=54) · [Bản Word](SafeVision-Nghien-cuu.docx) · [Bảng nghiệm thu một trang](SafeVision-Nghiem-thu.pdf) · [Thiết kế và kết quả](../experiments/rc2.md)

Trên 124 chuỗi đã dùng để chẩn đoán và sửa lỗi, số ca ngã bị bỏ sót giảm từ **18 xuống 2 trên 54**. Cùng 124 video giải mã trực tiếp còn sót 4/54. Trên 58 clip từ lần quay bổ sung còn sót 5/34. Cả ba chỉ số đều tính theo từng góc. Các lần quay bổ sung dùng lại cùng ba người và cùng phòng.

![Ca ngã phát hiện đúng theo góc máy](RC2-Phat-hien.svg)

## Dữ liệu kiểm thử

| Tệp | Nội dung và đơn vị |
|---|---|
| [RC2-UP-Fall.csv](RC2-UP-Fall.csv) | 790 dòng, 666 clip khác nhau. Mã clip công khai, góc, nhãn ngã, đầu và cuối nhãn, các thời điểm RC1 và RC2 báo. Thời gian tính bằng giây. Nhiều mốc trong một ô cách nhau bằng dấu cách. Ô trống là không có mốc. |
| [RC2-Ket-qua.json](RC2-Ket-qua.json) | 15 đối chiếu gồm năm nhóm, mỗi nhóm có tổng hai góc (camera 0) và riêng góc 1, góc 2. `tp` là ca đúng, `fn` là ca sót, `fp` là số mốc thừa, `negative` là số clip sinh hoạt có báo và `p95` là phân vị 95 của độ trễ trên ca đúng. |
| [RC2-Nguong.csv](RC2-Nguong.csv) | 20 mức điểm chuyển động thử trên 182 clip phát triển, chọn 0,93. |
| [RC2-Canh-ghep.csv](RC2-Canh-ghep.csv) | 32 cảnh × 3 bản. `eea24da` là bản trung gian. `both` đếm khung thấy người cả hai bên, `matched` là số ca khớp đúng mã, bên và thời gian. `extra` đếm mốc thừa. `correct` yêu cầu khớp đủ và không thừa. |
| [RC2-Toc-do.csv](RC2-Toc-do.csv) | 12 lượt đo hai mô hình. Mỗi bản ba lượt trên từng clip tổng hợp. Ô trống là chỉ số RC1 chưa ghi. `wallSeconds` tính cả khởi động. `cores` là số lõi CPU tương đương. `peakMiB` cộng RSS của cây tiến trình nên có thể đếm trùng vùng nhớ. |
| [RC2-Van-hanh.json](RC2-Van-hanh.json) | Thử che, so đầu ra YOLOX, các lần đối chứng ban đầu và nối lại luồng giả lập. |

![Trung vị và khoảng số khung xử lý được khi bật cả hai mô hình](RC2-Toc-do.svg)

## Tính lại điểm từ CSV

Chạy các lệnh ở thư mục gốc với Node.js 24. Không cần tải video khi chỉ kiểm tra lại bảng điểm.

```sh
npm ci --ignore-scripts
node scripts/rc2-data.js check
node scripts/rc2-data.js
```

Năm nhóm trong CSV gồm `train` (302), `dev` (182), `test` (124), `pixels` (cùng 124 clip của test) và `fresh` (58). Không cộng hai lần 124 clip. Ở hai nhóm giải mã trực tiếp, mỗi clip có 50 khung. Một nhãn chỉ nhận một mốc đúng trong khoảng đóng. Báo sớm, muộn hoặc lặp tính thừa. Từng dòng có thể xác minh bằng mã như `up-s15-a1-c2-t3`, tương ứng S15, hoạt động 1, camera 2, lần 3. Không có hậu tố là lần 1.

Dùng `python scripts/rc2-charts.py` với Matplotlib để tạo hai biểu đồ từ CSV. Xem [hướng dẫn tái lập](../experiments/rc2.md#tái-lập) và [nguồn dữ liệu](../data/README.md). Thư mục này chỉ chứa dữ liệu đánh giá được phép chia sẻ. Không có ảnh người, video nghiên cứu gốc, tọa độ khớp, cấu hình camera hay nhật ký gia đình.
