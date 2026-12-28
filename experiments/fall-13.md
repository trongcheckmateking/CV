# Vì sao SafeVision bỏ sót fall-13?

> Bài phân tích ghi lại bản 0.1. Trong lệnh `trace:fall` của bản 0.2, `baseline` ghi lần xác nhận theo quy tắc cũ, `confirmed` theo quy tắc mới. Trạng thái ứng viên hiển thị theo bản mới. Xem [bảng đối chiếu](v0.2.md).

**Kết luận** — Ở 5 FPS, thuật toán phát hiện chuyển động lúc 2,0 giây nhưng hủy ứng viên lúc 2,4 giây. Độ hạ tâm thân đo được còn 0,84754 lần chiều dài thân ban đầu, dưới ngưỡng 0,85, trước khi đủ 0,6 giây chờ xác nhận.

Đây là ví dụ áp dụng [quy trình phát triển theo vai trò](../docs/agency/README.md) bằng cách thực hiện tuần tự. Không thay đổi mô hình, ngưỡng hoặc kết quả của [thử nghiệm gốc](urfd-pilot.md).

## Tái hiện

Dùng mã phát hiện của phiên bản [5538d71](https://github.com/trongcheckmateking/CV/tree/5538d71/src/core) và công cụ chẩn đoán trong repo hiện tại. Các clip xem trước `fall-13-cam0.mp4`, `fall-12-cam0.mp4` và `adl-13-cam0.mp4` nằm trong `data/urfd/`. Xem [nguồn URFD, điều khoản và cách lấy mẫu](urfd-pilot.md).

```sh
npm ci --ignore-scripts
npm run build
npm run experiment:urfd -- data/urfd 13 13
npm run trace:fall -- fall-13 5
npm run trace:fall -- fall-13 3
npm run trace:fall -- fall-13 8
npm run trace:fall -- fall-12 5
npm run trace:fall -- adl-13 5
```

Lệnh `trace:fall` dùng nửa RGB 320 × 240 của video cam0, chạy lại các điểm quan sát qua `FallRule` và kiểm tra sự kiện trùng với `AnalysisSession`. Dữ liệu chẩn đoán được lưu trong `runs/<mã-clip>-<fps>fps.json` ở máy người chạy. Không chia sẻ video, tọa độ khớp thô hoặc tệp chẩn đoán cá nhân.

## Diễn biến ở 5 FPS

| Giây | Quan sát | Trạng thái |
|---:|---|---|
| 0,4 | Hệ thống chọn mẫu đứng này làm tham chiếu cho chuyển động ở giây 2 | Lưu trong lịch sử |
| 2,0 | Độ hạ 1,036 lần chiều dài thân, thân nghiêng gần ngang | Khởi tạo ứng viên `tilt` |
| 2,2 | Không đủ điểm vai và hông tin cậy để tính thân | Ứng viên còn hiệu lực |
| 2,4 | Độ hạ còn 0,84754 lần chiều dài thân tham chiếu | Điều kiện `stillLow` sai, ứng viên bị hủy |
| 2,6–2,8 | Không có ứng viên mới | Không ghi sự kiện |

Theo [quy tắc bản 0.1](https://github.com/trongcheckmateking/CV/blob/5538d71/src/core/fall.js), một lần mất dấu ngắn vẫn có thể giữ ứng viên. Mẫu hợp lệ tiếp theo ở giây 2,4 làm mất ứng viên trong lần chạy này. Số đo sát ngưỡng nên khác biệt giải mã hoặc phiên bản mô hình có thể ảnh hưởng kết quả.

## Kiểm tra chéo

| Clip | Mẫu/giây | Số mẫu | Kết quả |
|---|---:|---:|---|
| fall-13 | 3 | 9 | Hủy ở 2,667 giây, độ hạ 0,835 |
| fall-13 | 5 | 15 | Hủy ở 2,400 giây, độ hạ 0,848 |
| fall-13 | 8 | 23 | Hủy ở 2,250 giây, độ hạ 0,838 |
| fall-12 | 5 | 19 | Ứng viên lúc 1,6 giây, xác nhận lúc 2,2 giây |
| adl-13 | 5 | 45 | Không có sự kiện ngã |

## Bàn giao

- **Thuật toán** — Đã định vị bước hủy ứng viên. Chưa biết tư thế ước lượng lệch đến đâu so với tư thế thật.
- **Nghiên cứu** — Tăng từ 5 lên 8 FPS không giúp nhận ra ca này. Ba lần chạy của cùng một clip không phải ba quan sát độc lập.
- **Kiểm thử** — Lần tới có thể so sánh quy tắc hiện tại với cách xác nhận dựa trên nhiều mẫu liên tiếp, đo cả lỗi bỏ sót lẫn báo nhầm khi người cúi rồi đứng lại. Chốt thiết kế trên tập phát triển và dùng nhóm đánh giá chưa xem. Không hạ ngưỡng chỉ để khớp `fall-13`.
- **Riêng tư** — Chỉ số tổng hợp và mốc thời gian được ghi trong tài liệu này. Video, tệp tạm và dữ liệu chi tiết nằm ngoài Git.
