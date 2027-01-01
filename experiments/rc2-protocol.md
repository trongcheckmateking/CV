# SafeVision 1.0 RC2 · Đề cương kiểm tra

Đối chứng là [RC1](integrated.md) tại `772e4ed`. Mục tiêu là giảm số ca bỏ sót ở nhánh chuỗi mà không đánh đổi bằng nhiều báo thừa, đồng thời tăng số khung thực sự được phân tích khi bật cả tư thế và đồ vật.

1. Tái lập 124 video S15–S17 ở 5 mẫu/giây trên chuỗi đã lưu. Chẩn đoán các ca không đủ tư thế và các ca có điểm dưới ngưỡng. Đối chiếu cùng mốc nhãn và cùng nguồn quan sát, không tính việc đổi sang bộ 0.16 là cải thiện mô hình chuỗi. Giữ lại số của RC1 nguyên gốc. Phân biệt thử nghiệm tư thế với phương án bổ sung chuyển động nếu có. Không đưa nhãn, tên video, mã người tham gia hoặc số camera vào suy luận.
2. Dùng S2–S9 để học nếu cần, S1 và S10–S14 để chọn cấu hình. Mục tiêu trên nhóm đã biết S15–S17 là ít hơn 18/54 ca sót, không tăng 4 mốc thừa hoặc 2/70 clip sinh hoạt báo nhầm. Một ca chỉ khớp tối đa một lần trong nhãn gốc. Mốc ngoài nhãn, kể cả báo lặp, tính thừa. Báo theo từng góc, độ trễ chỉ trên ca đúng. Kiểm tra lại cảnh ghép, đi bộ và bám sau che khi thay luồng liên quan.
3. Tách các lần quay chưa chấm của S15–S17, hoạt động 1, 2, 4, 7 và 11, lần 2 và 3. Dự kiến 30 cặp cùng hành động, hai góc. Nếu thiếu CSV, nhãn ngã, ảnh hay đồng bộ thì loại cả cặp, không thay thế. Khóa thuật toán và cách chấm trước khi xem kết quả này. Chạy trực tiếp từ video qua Chromium, so RC1 và RC2 trên cùng khung giải mã. Đây vẫn là người và phòng cũ.
4. Tái lập `node scripts/monitor.js --file assets/fall-demo.mp4 --seconds 6 --items`. Đo ba lượt mỗi bản trên cùng máy, cùng video 5 giây ở 8 hình/giây, lấy trung vị và khoảng. So khung thực sự xử lý, khung bị thay thế, nhịp chủ động bỏ qua và mốc báo. Ghi riêng số lần chạy từng mô hình. Dùng thêm cảnh nhiều người. Không tính hình chỉ nhận hay tái sử dụng kết quả là suy luận mới. Không tăng thời lượng phát để nâng tỷ lệ. Đối chiếu cả chi phí và biến động thời gian. Kiểm tra nối lại RTSP giả lập. Không suy diễn sang thiết bị thật hoặc chạy 24/7.

## Khóa suy luận trước khi chấm

Giữ nguyên hồi quy RC1. Học thêm 72 cây tăng cường độ sâu tối đa 3 trên 6.307 cửa sổ hợp lệ của nhóm huấn luyện. Dùng chuyển động tương đối và hình dạng vùng thay đổi trong 0,8 và 1,6 giây. Đòi hỏi gần đây có người, tránh hai biên ảnh và trường hợp có hơn một thân người gần chuyển động. Chờ một mẫu để ưu tiên báo từ tư thế. Nếu mất dấu, cho phép báo ở cấp cảnh và để trống mã. Đã thử các điều kiện lọc trên nhóm phát triển. Chọn 0,93 theo F1 tốt nhất trong dải 0,80–0,99 bước 0,01 với điều kiện cuối. Trên 182 clip phát triển khớp 79/80, thừa 5 mốc, báo trên 3 clip âm. Đây là kết quả chọn cấu hình.

So sánh bổ sung từ điểm ảnh trên chính 124 clip cũ. Cả hai phép thử điểm ảnh buộc dùng chế độ chuỗi, dùng chung bộ giải mã và quan sát tư thế. Chỉ cung cấp chuyển động cho RC2. Cách chấm đóng băng trong `scripts/rc2-study.js`.

## Sửa trùng trước khi mở tập lần quay bổ sung

Tại `482245a`, trên 124 chuỗi lưu trữ đã biết khớp 52/54 nhưng có 5 mốc thừa. Một ca được báo ở cấp cảnh rồi cùng người được báo lại bằng tư thế. Khi xác nhận muộn một mẫu, dùng lại mã duy nhất gần chuyển động ở thời điểm đầu nếu mã đó vẫn hiện diện một mình trong dải ngang. Không gán cho mã mới thay thế. Không chỉnh cây, ngưỡng hoặc cách chấm. Sau sửa còn 4 mốc thừa, vẫn khớp 52/54. Nhóm phát triển không đổi tổng số ca đúng và mốc thừa. Tập 124 đã dùng để sửa lỗi. Dùng bản đã sửa cho 30 cặp dự kiến, chưa xem dự đoán của các cặp này.

## Kiểm tra cảnh rộng

Khi chạy 32 cảnh ghép, bản `eea24da` có thêm hai mốc không khớp. Trong cảnh rộng (tỷ lệ từ 1,36), ngừng bổ sung tín hiệu toàn cảnh trong cửa sổ 1,6 giây có nhiều người cùng hiện diện. Từng mã vẫn được chấm bằng tư thế. Đây là sửa lỗi sau quan sát cảnh ghép. Các video đơn UP-Fall có tỷ lệ 1,0 nên không đi qua điều kiện này. Không thay đổi mô hình và giao thức đã khóa cho tập bổ sung.
