# SafeVision 0.2 · Đo tốc độ và tài nguyên

[Trang chính](../README.md) · [Các clip mô phỏng và kết quả URFD](v0.2.md)

## Tự đo trên ThinkPad

1. Mở `dist/SafeVision.html` trong Chrome hoặc Edge. Chọn một video webcam hoặc Imou có chuyển động đại diện trong 5 giây đầu. Giữ nguyên clip, độ phân giải, chế độ nguồn và trình duyệt khi so sánh.
2. Chọn **Tìm dấu hiệu té ngã**, **Theo dõi đồ vật** hoặc cả hai. Để trống vùng khi so sánh với bảng dưới. Chọn **Đo tốc độ**. Đợi hết chín lượt rồi **Tải kết quả JSON**. Lưu báo cáo trước khi đổi thiết lập.
3. Đọc cột tốc độ. Ở mức 1×, phân tích 5 giây video cần khoảng 5 giây. Nên chọn mức lấy mẫu có dư thời gian trên cả clip ban ngày và ban đêm. Kiểm tra thêm các cảnh đông người và lúc máy nóng.

Muốn ghi cả CPU và RAM, cài Node.js 24 và Chrome. Đặt `CHROME_PATH` nếu cần chỉ rõ đường dẫn trình duyệt. Từ thư mục dự án, thay đường dẫn clip mẫu bằng đường dẫn video trên máy.

```sh
npm ci --ignore-scripts
npm run build
npm run benchmark -- "private/clip.mp4" pose
npm run benchmark -- "private/clip.mp4" items
npm run benchmark -- "private/clip.mp4" both
```

Mỗi lệnh mở một phiên trình duyệt riêng, ghi `runs/benchmark-<chế độ>-<thời điểm>.json`. Báo cáo lưu cấu hình video, số đo và thông tin phần cứng. Không ghi tên tệp, ảnh hay tọa độ khớp. Ghi thêm mã máy, RAM, nguồn điện và điều kiện phòng khi làm báo cáo.

## Số đo tham khảo trên Cloud

Linux, CPU AMD EPYC 9V74, 5 CPU logic hiển thị cho môi trường chạy, giới hạn bộ nhớ 16 GiB, Chromium 156.0.8078.79. Dùng cùng [clip laptop dịch chuyển](v0.2.md) 640 × 360, 15 FPS, 5 giây, không có người. Chế độ đồ vật bật cả 8 loại. MediaPipe Pose Lite chạy trên CPU, YOLOX-Nano chạy bằng ONNX Runtime Web một luồng WebAssembly. Chưa đo trên ThinkPad hoặc video Imou.

| Mô hình | Lấy mẫu (FPS) | Tốc độ so với phát | Mẫu xử lý/giây | P95 mỗi mẫu (ms) | Lượt chậm nhất (giây) |
|---|---:|---:|---:|---:|---:|
| Tư thế | 3 | 5,99× | 17,96 | 75,6 | 0,86 |
| Tư thế | 5 | 3,84× | 19,18 | 60,9 | 1,38 |
| Tư thế | 8 | 2,48× | 19,86 | 59,4 | 2,25 |
| Đồ vật | 3 | 2,97× | 8,91 | 127,2 | 1,71 |
| Đồ vật | 5 | 1,72× | 8,60 | 136,4 | 3,06 |
| Đồ vật | 8 | 1,10× | 8,81 | 125,0 | 4,63 |
| Cả hai | 3 | 2,20× | 6,61 | 184,4 | 3,74 |
| Cả hai | 5 | 1,34× | 6,70 | 174,3 | 4,77 |
| Cả hai | 8 | 0,79× | 6,35 | 181,0 | 6,31 |

Tại 5 FPS khi bật cả hai, giải mã và vẽ ảnh tốn 14,95 ms/mẫu, tư thế 37,18 ms, YOLOX 96,83 ms. Nếu cần giảm thời gian xử lý, nên đo thử việc chạy YOLOX thưa hơn và kiểm tra lại các ca di chuyển nhanh. Chưa kiểm chứng chất lượng ở cấu hình đó.

| Mô hình | Nạp lần đầu (ms) | Mẫu đầu (ms) | Tổng thời gian (giây) | CPU (giây) | Số lõi trung bình | Tổng RSS đỉnh (MiB) | Lần đọc RAM |
|---|---:|---:|---:|---:|---:|---:|---:|
| Tư thế | 415,0 | 211,6 | 13,51 | 17,99 | 1,33 | 958 | 27 |
| Đồ vật | 513,9 | 203,3 | 28,41 | 34,15 | 1,20 | 962 | 52 |
| Cả hai | 894,7 | 423,5 | 40,72 | 47,17 | 1,16 | 1.027 | 69 |

## Cách tính và giới hạn

- Mỗi cấu hình nạp mô hình và chạy một mẫu khởi động. Sau đó, ba vòng lần lượt đo các mức 3–5–8, 5–8–3 và 8–3–5 trên tối đa 5 giây đầu. Tốc độ bằng thời lượng đoạn video chia cho thời gian xử lý sau nạp. Số mẫu xử lý mỗi giây bằng số mẫu chia cho thời gian đó.
- Bảng đầu dùng trung vị ba lượt cho từng đại lượng, trừ cột chậm nhất lấy giá trị lớn nhất. P95 được tính theo thứ hạng trong từng lượt, gồm lấy ảnh, suy luận và quy tắc. Thời gian chờ xác nhận sự kiện theo nội dung video được tính riêng.
- Bảng sau tính trên toàn phiên đo gồm khởi động và chín lượt. CPU cộng chênh lệch thời gian xử lý của các tiến trình Chromium. Lấy mẫu RAM khoảng mỗi nửa giây qua `ps` hoặc PowerShell. Vùng nhớ chia sẻ có thể bị tính nhiều lần và các đỉnh ngắn có thể bị bỏ qua. Nếu máy thiếu công cụ đọc RAM, kết quả RAM để trống.
- Video không có người nên chi phí tư thế có thể khác nhiều trong nhà. Chưa đo điện năng, nhiệt độ, mất khung, độ trễ mạng hay mức sử dụng bộ nhớ dài hạn. Kết quả này chỉ mô tả phân tích tệp.
