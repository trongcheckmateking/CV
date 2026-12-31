# SafeVision 1.0 RC1 · Bảng nghiệm thu chung

Đây là một đợt phát triển gộp. Các mốc dưới đây xác định phạm vi, không phải mười bản phát hành độc lập. Giữ chế độ xem lại 0.16 để đối chiếu. Chỉ bật chế độ giám sát theo yêu cầu. Các ngưỡng là mục tiêu nghiên cứu.

| Mốc | Chức năng | Cách nghiệm thu | Kết quả |
|---|---|---|---|
| 0.17 | Tìm nhiều người trong cảnh rộng | Hơn 0/10 cảnh ghép đủ hai mã và hai mốc trong nhãn, kiểm tra cả cảnh âm | Chờ đo |
| 0.18 | Bám lại người sau che | Giữ mã qua che ngắn, loại ghép mơ hồ, đếm đổi mã | Chờ đo |
| 0.19 | Học chuỗi tư thế | Recall, precision và F1 cùng đạt 95% trên người tách khỏi huấn luyện | Chờ đo |
| 0.20 | Hiệu chỉnh theo góc và phòng | Thử thay đổi tỷ lệ, quan sát đứng, vùng nghỉ và mất mốc chuẩn | Chờ đo |
| 0.21 | Theo dõi sau ngã | Tách đứng lại, còn cử động, ít chuyển động và mất dấu | Chờ đo |
| 0.22 | Vật bị di chuyển | Vật đứng yên rồi di chuyển gần người, kiểm tra khi bị che | Chờ đo |
| 0.23 | Webcam và Imou | Kiểm tra cấp và thu hồi luồng, mất tín hiệu, nối lại nguồn RTSP | Chờ đo |
| 0.24 | Tài nguyên và độ trễ | Mục tiêu CPU trung bình ≤40%, RAM ≤2 GB trên ThinkPad, cảnh báo trong 2 giây | Chờ đo |
| 0.25 | Thông báo | Tùy chọn tại máy và Telegram, chống lặp, không gửi ảnh | Chờ đo |
| 1.0 | Chạy liên tục | Mục tiêu ≥72 giờ, tối đa 1 báo nhầm mỗi 24 giờ thực sự quan sát | Chờ đo |

## Thiết kế trước khi chạy

- Đối chứng là [0.16](v0.16.md) tại `f866e67`. Dùng lại dữ liệu đã có. Chia UP-Fall theo người, huấn luyện S2–S9, phát triển trên S1 và S10–S14, chấm sau khi khóa mô hình và ngưỡng trên S15–S17. Gộp hai góc và mọi lần quay của một người vào cùng nhóm. Đây là kiểm tra nội bộ vì các video đã dùng ở vòng trước. Không dùng mã người, tên tệp hay nhãn khi suy luận.
- Với chuỗi lưu sẵn, chấm theo clip. Một ca ngã chỉ đúng khi có mốc trong nhãn gốc. Báo ngoài nhãn tính thừa, ca ngã chưa khớp tính bỏ sót, tối đa một mốc đúng mỗi clip. Đếm riêng video sinh hoạt có báo và số mốc thừa. Không suy ra số báo mỗi ngày từ clip ngắn.
- Chạy lại 10 cảnh ghép của 0.16 qua Chromium và cùng cách ghép theo người, bên ảnh và giờ. Thêm đối chứng hai người đi bộ và một người ngã. Thử thêm ghép trên S15–S17 sau khi khóa. Không dùng đường ghép làm đầu vào. Cảnh ghép khác cảnh hai người chung phòng.
- Đo ở máy hiện có, ghi nguồn luồng và thời gian. Tách kiểm thử giả lập khỏi kết quả trên thiết bị thật. Không gửi thông báo ra ngoài trong thử nghiệm. Không đưa video, khớp hoặc cấu hình riêng lên Git.
