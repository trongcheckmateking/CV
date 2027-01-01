# Kế hoạch kiểm thử SafeVision 1.0 RC3

Chốt trước khi điều chỉnh bộ phát hiện. Mốc đối chiếu là RC2 `2d04cbb`. Cả hai phân tích toàn khung ở 5 Hz (thêm hai vùng nếu tỉ lệ rộng/cao từ 1,36), hồ sơ Chuỗi, cùng luồng quan sát. Tính thời điểm phát thật, không lùi giờ. Mỗi đoạn có tối đa một TP trong khoảng nhãn đóng. Cảnh báo trùng hoặc ngoài khoảng là FP. Báo riêng số video sinh hoạt có cảnh báo.

1. UP-Fall `fresh` của RC2 đã được xem lỗi nên từ giờ là tập cải tiến. Mục tiêu tăng 29/34 lên ít nhất 33/34, giữ 0/24 đoạn sinh hoạt báo nhầm. Đối chiếu cả 124 video `pixels` cùng nhóm người và tập phát triển cũ. Không gộp hai góc nhìn như hai người độc lập.
2. [Le2i / ImViA](https://www.kaggle.com/datasets/tuyenldvn/falldataset-imvia) là nguồn ngoài UP-Fall. Dùng video số 1–8 của Home_01 để phát triển. Khóa mã bằng Git trước khi xem kết quả video 1–20 của Coffee_room_01. Đây là kiểm tra phòng khác trên cả 20 khoảng ngã, đạt 95% khi có ít nhất 19 TP. Không xác minh được danh tính có trùng giữa hai phòng. Tính giây bằng (chỉ số khung hình từ 1 trừ 1) chia FPS từng tệp. Đọc hai dòng đầu Annotation_files. Lấy mẫu suốt video. Báo thêm số clip có bất kỳ cảnh báo nào. Hai nhóm này thiếu video âm riêng.
3. Kiểm tra mất tư thế bằng cách bỏ mọi bộ khớp trong ba nhịp kể từ đầu nhãn, giữ luồng chuyển động, trên cả hai nhóm UP-Fall. Đây là giả lập mất đầu ra bộ ước lượng, chưa đo che khuất thật.
4. Làm tối 58 video bằng biến đổi RGB về khoảng 22% cường độ, so sánh có và không bù sáng. Không suy rộng sang hồng ngoại. So sánh tốc độ hai mô hình trên cùng CPU, cùng luồng, ba lượt xen kẽ cho mỗi cảnh. Ghi nhận cả chất lượng và khung xử lý thực.
5. Mỗi cảnh báo nghi ngã có lý do quan sát được, tránh gán người trong tình huống nhập nhằng. Chỉ công bố chỉ số, mốc cảnh báo, phiên bản và phương pháp. Giữ hình, khớp và cấu hình riêng trên máy.

Báo cả các chỉ tiêu chưa đạt. Không thay thế tập độc lập hoặc nới khoảng nhãn sau khi mở kết quả.
