# Thử nghiệm thăm dò trên UR Fall Detection Dataset

> Bảng dưới ghi kết quả lịch sử của bản 0.1. Lệnh `experiment:urfd` chạy phiên bản đang dựng. Xem [so sánh 0.1 và 0.2 trên cùng mẫu](v0.2.md) để tái lập cả hai quy tắc.

**Kết quả ở cấp clip** — 4 dương tính thật, 1 âm tính giả, 5 âm tính thật, 0 dương tính giả. Đây là phép thử nhỏ trên một góc camera. Chưa thể ước lượng tần suất báo nhầm mỗi ngày hoặc độ an toàn khi dùng tại nhà.

| Clip camera 0 | Nhãn gốc | Mốc ứng viên đầu tiên (giây) | Kết quả |
|---|---|---:|---|
| fall-11 | Ngã | 2,2 | TP |
| fall-12 | Ngã | 1,6 | TP |
| fall-13 | Ngã | — | FN |
| fall-14 | Ngã | 1,2 | TP |
| fall-15 | Ngã | 1,4 | TP |
| adl-11 | Hoạt động thường ngày | — | TN |
| adl-12 | Hoạt động thường ngày | — | TN |
| adl-13 | Hoạt động thường ngày | — | TN |
| adl-14 | Hoạt động thường ngày | — | TN |
| adl-15 | Hoạt động thường ngày | — | TN |

Số 01–10 đã được dùng trong quá trình điều chỉnh, bao gồm ca mất dấu và góc thân nhiễu. Giữ nguyên ngưỡng khi thử 11–15. Các số này không bảo đảm độc lập về người và căn phòng. Clip `fall-13` có 14/15 mẫu thấy rõ thân nhưng không được đánh dấu. Xem [phân tích theo thời gian của fall-13](fall-13.md) để biết khi nào ứng viên ngã bị hủy.

## Chạy lại

1. Từ [trang dữ liệu của nhóm nghiên cứu](https://fenix.ur.edu.pl/~mkepski/ds/uf.html), đọc điều khoản rồi tải **MP4 xem trước** của `cam0` cho cả `fall` và `adl`, các số 11–15. Đặt vào `data/urfd/` và giữ tên gốc, ví dụ `fall-11-cam0.mp4` và `adl-11-cam0.mp4`.
2. Dùng Node.js 24, Chrome hoặc Chromium, FFmpeg có libx264. Trên môi trường thử ban đầu, các phiên bản lần lượt là Node.js 24.22.3, Chromium 156 và FFmpeg 7.1.5 trên Linux.
3. Chạy từ thư mục gốc.

```sh
npm ci --ignore-scripts
npm run build
npm run experiment:urfd -- data/urfd 11 15
```

Kết quả được ghi vào `runs/urfd-11-15.json`. Script dùng FFmpeg cắt nửa phải 320 × 240 của bản xem trước 640 × 240 để lấy RGB, bỏ ảnh độ sâu và âm thanh. Video tạm được xóa khi script kết thúc. Trình duyệt chạy ngoại tuyến ở 5 mẫu/giây, một người, không bật vùng đồ vật. Dự đoán dương khi clip có ít nhất một sự kiện `fall`. Mốc trong bảng là thời điểm ứng viên, không phải độ trễ cảnh báo.

## Kiểm tra vùng đồ vật

`npm run test:browser` tạo một clip sáu giây bằng FFmpeg. Ô màu biến mất tại giây 2, hệ thống xác nhận ở giây 4 và ghi được hai mốc vào CSV. Kiểm tra này xác minh logic và giao diện. Chưa thử cảnh lấy đồ thực tế.

## Nguồn và điều kiện sử dụng

Bogdan Kwolek, Michal Kepski. *Human fall detection on embedded platform using depth maps and wireless accelerometer*. Computer Methods and Programs in Biomedicine, 117(3), 489–501, 2014.

Trang URFD ghi giấy phép [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) và mục đích nghiên cứu học thuật phi thương mại. Kho mã không phân phối các bản ghi. Nếu thay đổi mục đích sử dụng, cần xem lại điều khoản của tác giả.
