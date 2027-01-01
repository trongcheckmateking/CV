# SafeVision 1.0 RC3 · Phát hiện sớm và kiểm tra khi đổi phòng

[Đề cương](rc3-protocol.md) · [Toàn bộ số đo](../reports/) · [Đối chứng RC2](rc2.md) · [Cách chạy tại máy](../docs/monitor.md)

| Mốc | Chức năng | Cách nghiệm thu | Kết quả |
|---|---|---|---|
| 0.17 | Phát hiện sớm | 58 video dùng sửa lỗi, mục tiêu từ 33 ca đúng | Tăng từ 29 lên 34/34. Cả hai góc đều đạt 17/17. Không báo trên 24 video sinh hoạt. |
| 0.18 | Đổi phòng | 20 ca Le2i phòng nghỉ giữ riêng, cần 19 ca đúng | Tăng từ 14 lên 17/20, đạt 85%. Còn thiếu hai ca để đạt mục tiêu. |
| 0.19 | Ngã từ ghế | Tính đúng trong nhãn trên video cũ | Tăng từ 15 lên 18/18. Còn một cảnh báo thừa. |
| 0.20 | Mất dấu | Ẩn khớp ba nhịp từ lúc ngã, giữ chuyển động | Đúng 33/34 và 53/54 trên hai nhóm. Chưa đo che khuất thật. |
| 0.21 | Báo nhầm | Phát lại 124 video cũ ở 5 Hz | Đúng 54/54 ca. Có một mốc thừa. Không báo trên 70 clip sinh hoạt. |
| 0.22 | Thiếu sáng | Làm tối 58 video và bật bù sáng | Tăng từ 9 lên 32/34, còn hai mốc thừa. Chưa thử hồng ngoại. |
| 0.23 | Giải thích | Xem diễn biến và tải nhật ký | Nêu lý do, mức hạ thấp và thời gian khi có số đo. Giữ trống mã nếu chưa rõ người. |
| 0.24 | Hai mô hình | 40 khung mỗi cảnh, trung vị ba lượt trên Cloud | Một người 31.0 → 35.0/40. Nhiều người 20.0 → 23.0/40. Chưa đo trên ThinkPad. |
| 0.25 | Tính nhất quán | So sánh xử lý song song và tuần tự | Trùng đầu ra YOLOX trên 5 mẫu và điểm khớp vùng ảnh trên 5 mẫu. |
| 1.0 | Dùng tại nhà | Thử tự nối lại và đo báo nhầm theo giờ | Có kiểm thử RTSP nội bộ. Chưa xác nhận 24/7 trên ThinkPad và Imou thật. |

## Mục tiêu 95% có hai cách kiểm tra

Mốc **85,3%** của RC2 là 29 ca trên 34 video ngã UP-Fall trong nhóm `fresh`. Sau khi phân tích lỗi, nhóm này đã được dùng để phát triển. RC3 đạt 34/34 trên nhóm đó. **Khi đổi phòng, kết quả là 17/20**, dưới mốc 19/20. Tỷ lệ trên video ngã là độ nhạy. Chưa có cơ sở công bố độ chính xác 95% cho camera gia đình.

[Đề cương 6786748](https://github.com/trongcheckmateking/CV/blob/6786748/experiments/rc3-protocol.md) chốt mẫu. [Bộ phát hiện e0792a5](https://github.com/trongcheckmateking/CV/tree/e0792a5) được đẩy lên GitHub trước khi đọc kết quả Coffee_room_01. Các thay đổi sau đó thêm song song hóa, lý do và cách sử dụng. Giữ nguyên quy tắc khi xem ba lỗi trên phòng mới.

![So sánh phát hiện trên hai nguồn](../reports/RC3-Phat-hien.svg)

| Nhóm | Đúng RC2 → RC3 | Thừa RC2 → RC3 | Clip sinh hoạt có báo ở RC3 | P95 RC3 trên ca đúng |
|---|---|---|---|---|
| 58 video bổ sung | 29 → 34/34 | 2 → 0 | 0/24 | 1,24 s |
| 124 video cũ giải mã lại | 50 → 54/54 | 1 → 1 | 0/70 | 1,33 s |
| 124 chuỗi đã lưu của cùng video | 52 → 54/54 | 4 → 4 | 2/70 | 1,30 s |
| 182 chuỗi phát triển | 79 → 80/80 | 5 → 6 | 3/102 | 1,14 s |
| Le2i nhà ở, dùng điều chỉnh | 4 → 8/8 | 4 → 0 | Không có | 0,64 s |
| Le2i phòng nghỉ, giữ riêng | 14 → 17/20 | 1 → 0 | Không có | 0,72 s |

Một TP là cảnh báo đầu tiên trong khoảng nhãn đóng. Mỗi mốc ngoài khoảng hoặc lặp là FP. Ca không có TP là FN. Độ nhạy bằng TP/(TP+FN). Precision bằng TP/(TP+FP). Phân vị 95 của thời gian từ đầu nhãn đến mốc đúng lấy theo thứ hạng làm tròn lên. Không tính cảnh báo trễ là TP. Video từ cùng lượt quay và các biến thể của nó phụ thuộc nhau, không cộng các hàng để suy ra số ca độc lập.

## Tại sao mốc báo thay đổi

Giữ nguyên hồi quy tư thế, mô hình 72 cây và nhánh chờ một mẫu của RC2. RC3 có thể báo tại mẫu hiện tại khi chuyển động đi xuống có thêm bằng chứng. Trong cửa sổ tối đa 0,8 giây, so tâm và mép trên vùng chuyển động với tư thế, độ nghiêng và tính liên tục. Khi không có tư thế rõ, chỉ dùng mã cũ để hạn chế lặp nếu có một quỹ đạo phù hợp. Cảnh báo vẫn có thể không có mã. Không dùng tên tệp, góc camera, mã người tham gia hoặc thời điểm nhãn làm đầu vào. Không thay đổi thời gian phát.

Hai góc của cùng lần ngã nhanh có nhãn kết thúc ở 0,733983 giây. RC2 báo ở 0,8 giây, RC3 báo ở 0,6 giây. Trên 124 video giải mã lại, góc 2 tăng từ 23 lên 27/27, gồm ba ca từ ghế. Trên chuỗi phát triển cũ có thêm một báo thừa. Không lấy kết quả trên clip cắt ngắn để suy ra số báo nhầm mỗi ngày.

**Nguồn ngoài** là [Le2i / ImViA](https://www.kaggle.com/datasets/tuyenldvn/falldataset-imvia). Ảnh 320 × 240, lấy mẫu suốt video ở 5 Hz. Nhãn tính bằng chỉ số khung hình từ 1 trừ 1 rồi chia cho FPS từng tệp. Tệp Home_01 số 2 và 3 có cùng SHA-256 của AVI nhưng khác nhãn. Giữ nguyên kế hoạch và báo thêm phân tích loại tệp 3, kết quả 3 → 7/7. Không xác nhận được người giữa hai phòng có trùng hay không. Các ca phòng nghỉ số 1, 14, 15 không có bất kỳ báo nào. Ca 1 nghiêng thân nhưng điểm chuyển động cao nhất trong nhãn chỉ 0,41. Ca 14 và 15 mất tư thế đoạn cuối. Khoảng Wilson 95% cho 17/20 xấp xỉ 64,0–94,8% theo giả định độc lập. Đây chỉ là ước lượng tham khảo.

## Thiếu sáng và gián đoạn tư thế

![Cùng các clip trong nhiều điều kiện](../reports/RC3-Thieu-sang.svg)

Biến đổi từng kênh thành `round(0.22 × RGB + 4)` trước suy luận. Không bù sáng, cả hai bản đạt 9/34. Lấy phân vị sáng 98 trên ảnh 48 × 32, nhân tối đa 4,5 lần, giữ ảnh sáng không đổi. Khi dùng cùng ảnh đã bù, bộ quyết định RC2 đạt 27/34 với 3 mốc thừa và RC3 đạt 32/34 với 2 mốc thừa. Không báo trên 24 clip sinh hoạt trong cả hai điều kiện. Chưa mô phỏng nhiễu cảm biến, nhòe phơi sáng dài, lọc màu hay hồng ngoại.

Xóa tư thế mọi người trong ba mẫu từ mẫu đầu trong nhãn, giữ chuyển động. RC3 tăng từ 26 lên 33/34 và từ 48 lên 53/54 so với RC2, mỗi nhóm có một mốc thừa. Phép thử chỉ mô phỏng gián đoạn đầu ra khớp. Nó không đo khả năng giữ đúng mã người hay nhìn xuyên vật cản.

## Chi phí xử lý song song

So sánh lại hai bản trên cùng máy Cloud Linux, AMD EPYC 7763, hạn mức bốn lõi, CPU WASM, cùng video và cấu hình. Mỗi cảnh chạy ba lượt mỗi bản, đổi thứ tự xen kẽ. Luồng 8 Hz có 40 khung nguồn mỗi lượt. Trung vị khung đã xử lý lần lượt là 31/40 và 20/40 ở RC2, 35/40 và 23/40 ở RC3. Cảnh đầu có một người, cảnh sau có nhiều người. Cả hai cảnh tổng hợp đều có ngã.

RC3 xử lý 176/240 khung, chạy YOLOX 176 lượt và MediaPipe 314 lượt tính cả vùng cắt. Có 69 lượt vùng cắt hoàn tất trong Worker. RC2 xử lý 151/240 khung. Có 4 cảnh báo trong sáu lượt RC2 và 6 trong sáu lượt RC3. Số lượt không thay thế phép chấm độ nhạy. Báo cáo trước đo RC2 ở thời điểm khác được 34 và 27 khung. Tải máy có thể dao động, vì vậy dùng số đo xen kẽ cùng đợt để so sánh.

Với tùy chọn tự đổi nhịp, theo dõi đồ vật và tìm thêm người trên cảnh rộng, hai ô trái phải chạy đồng thời nếu trình duyệt cho phép. Giữ nguyên kích thước 416 của YOLOX và lịch tìm người. Đánh đổi là tăng bộ nhớ. Lượt so sánh điểm khớp và lượt so sánh YOLOX đều trùng hoàn toàn trên năm mẫu tương ứng. Chưa đo trên ThinkPad.

![Tốc độ xử lý khi bật cả hai mô hình](../reports/RC3-Toc-do.svg)

## Tái lập

Dùng Node.js 24, Chromium, FFmpeg và các phụ thuộc đã khóa. Cài bằng `npm ci --ignore-scripts`, chạy `npm run check`. Chấm công khai bằng `node scripts/rc3-data.js check`. Xem [hướng dẫn dữ liệu](../reports/README.md). Nếu có quyền dùng video, chuẩn bị MP4 UP-Fall như [RC2](rc2.md) và đặt thư mục kép `data/le2i/Home_01/Home_01/` và `data/le2i/Coffee_room_01/Coffee_room_01/` chứa Videos và Annotation_files.

```sh
python scripts/rc3-le2i.py
for group in normal home coffee dark boost
do
  node scripts/rc3-capture.js "$group"
done
node scripts/rc3-study.js fresh pixels home coffee dark boost --write
```

Tệp tạm nằm ở `runs/rc3/`. Trình thu bỏ qua tệp đã tồn tại. Dùng thư mục chạy sạch nếu đổi mô hình hoặc nguồn. Để chấm thêm hai nhóm lưu trữ, cần kho quan sát riêng của RC2 và thêm `dev test` sau `pixels`. Tọa độ và video không kèm theo. Mốc đối chứng RC2 của 182 MP4 UP-Fall được kiểm tra tự động theo từng tệp. Khác biệt môi trường giải mã có thể làm phép đối chiếu dừng.

Đo tốc độ bằng `python scripts/rc3-speed.py /duong/dan/RC2` với psutil và một bản Git 2d04cbb đã cài và dựng. Chạy riêng các phép đo tốc độ khi máy rảnh. Dùng Matplotlib và `python scripts/rc3-charts.py` để vẽ lại ba biểu đồ từ CSV.
