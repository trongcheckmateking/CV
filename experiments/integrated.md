# SafeVision 1.0 RC1 · Bảng nghiệm thu chung

Đây là một đợt phát triển gộp. Các mốc dưới đây xác định phạm vi, không phải mười bản phát hành độc lập. Giữ chế độ xem lại 0.16 để đối chiếu. Chỉ bật chế độ giám sát theo yêu cầu. Các ngưỡng là mục tiêu nghiên cứu.

| Mốc | Chức năng | Cách nghiệm thu | Kết quả |
|---|---|---|---|
| 0.17 | Tìm nhiều người trong cảnh rộng | Hơn 0/10 cảnh ghép đủ hai mã và hai mốc trong nhãn, kiểm tra cả cảnh âm | 6/10 cảnh cũ và 5/6 cảnh ghép bổ sung đúng cả hai. 0/8 cảnh đi bộ báo ngã. |
| 0.18 | Bám lại người sau che | Giữ mã qua che ngắn, loại ghép mơ hồ, đếm đổi mã | Tự chọn giữ mã ngay 23/28, đủ ba mẫu 17/28. Còn 2 đổi mã và 3 mất dấu. |
| 0.19 | Học chuỗi tư thế | Recall, precision và F1 cùng đạt 95% trên người tách khỏi huấn luyện | 124 video kiểm tra. Recall 66,7%, precision 90,0%, F1 76,6%. Chưa đạt. |
| 0.20 | Hiệu chỉnh theo góc và phòng | Thử thay đổi tỷ lệ, quan sát đứng, vùng nghỉ và mất mốc chuẩn | Đã thử mốc đứng theo 3 dải ảnh và vùng nghỉ vẽ tay. Chưa dựng mặt sàn 3D. |
| 0.21 | Theo dõi sau ngã | Tách đứng lại, còn cử động, ít chuyển động và mất dấu | Qua 4 tình huống mô phỏng. Mất dấu không được tính là bất động. |
| 0.22 | Vật bị di chuyển | Vật đứng yên rồi di chuyển gần người, kiểm tra khi bị che | Đã thử bằng dữ liệu mô phỏng. Vẫn cần người xem xác minh hành động. |
| 0.23 | Webcam và Imou | Kiểm tra cấp và thu hồi luồng, mất tín hiệu, nối lại nguồn RTSP | Webcam giả lập đã nhả luồng. RTSP nội bộ đã tự nối lại. Chưa thử Imou thật. |
| 0.24 | Tài nguyên và độ trễ | Mục tiêu CPU trung bình ≤40%, RAM ≤2 GB trên ThinkPad, cảnh báo trong 2 giây | Cloud dùng 0,85–0,86 lõi và tối đa 1.181 MiB. P95 theo nhãn 1,27 giây. Chưa đo trên ThinkPad. |
| 0.25 | Thông báo | Tùy chọn tại máy và Telegram, chống lặp, không gửi ảnh | Đã thử bộ gửi giả lập và chống lặp. Chưa gửi đến điện thoại thật. |
| 1.0 | Chạy liên tục | Mục tiêu ≥72 giờ, tối đa 1 báo nhầm mỗi 24 giờ thực sự quan sát | Đã chạy thử các phiên ngắn. Chưa đủ 72 giờ để nghiệm thu 24/7. |

## Thiết kế trước khi chạy

- Đối chứng là [0.16](v0.16.md) tại `f866e67`. Dùng lại dữ liệu đã có. Chia UP-Fall theo người, huấn luyện S2–S9, phát triển trên S1 và S10–S14, chấm sau khi khóa mô hình và ngưỡng trên S15–S17. Gộp hai góc và mọi lần quay của một người vào cùng nhóm. Đây là kiểm tra nội bộ vì các video đã dùng ở vòng trước. Không dùng mã người, tên tệp hay nhãn khi suy luận.
- Với chuỗi lưu sẵn, chấm theo clip. Một ca ngã chỉ đúng khi có mốc trong nhãn gốc. Báo ngoài nhãn tính thừa, ca ngã chưa khớp tính bỏ sót, tối đa một mốc đúng mỗi clip. Đếm riêng video sinh hoạt có báo và số mốc thừa. Không suy ra số báo mỗi ngày từ clip ngắn.
- Chạy lại 10 cảnh ghép của 0.16 qua Chromium và cùng cách ghép theo người, bên ảnh và giờ. Thêm đối chứng hai người đi bộ và một người ngã. Thử thêm ghép trên S15–S17 sau khi khóa. Không dùng đường ghép làm đầu vào. Cảnh ghép khác cảnh hai người chung phòng.
- Đo ở máy hiện có, ghi nguồn luồng và thời gian. Tách kiểm thử giả lập khỏi kết quả trên thiết bị thật. Không gửi thông báo ra ngoài trong thử nghiệm. Không đưa video, khớp hoặc cấu hình riêng lên Git.

## Kết quả và giới hạn

[Hướng dẫn vận hành](../docs/monitor.md) · [Báo cáo từ trang 51](../reports/SafeVision-Nghien-cuu.pdf#page=51) · [Đề cương trước khi thử](https://github.com/trongcheckmateking/CV/blob/a5ef9c9/experiments/integrated.md)

### Mô hình chuỗi

Tại `0e45174`, dùng 608 video UP-Fall có mã góc và các quan sát đã lưu. Mỗi video dài 10 giây, 5 mẫu/giây. Lọc trùng theo tên tệp trước khi tính. Mã bám tự tạo theo khoảng cách, vận tốc và kích thước. Với các mẫu có tư thế đứng trước đó và độ hạ thân từ 0,32 lần chiều dài thân, tính 23 đặc trưng trên lịch sử tối đa 1,6 giây. Dùng hồi quy logistic, cân bằng tổng trọng số của hai lớp, phạt L2 với hệ số đạo hàm 0,004, 800 bước từ trọng số 0, tốc độ học 0,22. Chọn ngưỡng 0,86 theo F1 trên nhóm phát triển, thử từ 0,10 đến 0,99 bước 0,01. Điểm không phải xác suất té ngã đã hiệu chuẩn.

- Huấn luyện trên 302 video S2–S9 với 132 ca ngã. Nhóm phát triển 182 video S1 và S10–S14 có 80 ca ngã, khớp 57, thừa 5 mốc.
- Kiểm tra riêng S15–S17 với 124 video. Khớp 36/54 ca ngã, bỏ sót 18, thừa 4 mốc, có 2/70 video sinh hoạt bị báo. Góc 1 khớp 22/27, không thừa mốc. Góc 2 khớp 14/27, thừa 4 mốc. P95 từ đầu nhãn đến mốc báo đúng là 1,27 giây, riêng góc 2 là 2,07 giây. Không tính ca bỏ sót vào độ trễ. Thời điểm video khác thời gian thiết bị nhận tin.
- Phép đo này cô lập mô hình chuỗi trên tư thế lưu sẵn, không gộp với kết quả của chế độ tự chọn. Khung hẹp mặc định giữ bộ xử lý 0.16. Không ngoại suy mức 95% sang người mới, phòng mới hoặc camera thực.

### Thử nghiệm từ điểm ảnh

Chạy lại bằng Chromium ở 5 mẫu/giây, không theo dõi vật. So toàn ảnh với hai ô rộng ít nhất 54% chiều ngang và ít nhất bằng chiều cao, đặt sát hai biên khi rộng/cao từ 1,36 và toàn ảnh có dưới hai tư thế. Quy đổi về cùng hệ tọa độ rồi lọc các tâm trùng. Nhãn chỉ dùng chấm. Mỗi cảnh gồm 50 mẫu, mỗi cấu hình 32 cảnh, tổng 3.200 mẫu kể cả lần lặp. Mã tại `ed6c067`.

- Cảnh cũ ghép hai người cùng ngã, 0/10 → 6/10 cảnh đủ hai mã và đúng giờ. Số ca khớp 7/20 → 16/20. Số mẫu có mã ở cả hai phía tăng từ 16/500 lên 204/500, số lượt gọi mô hình tăng từ 500 lên 1.464. Bản 0.16 trước đây có 29/500 mẫu đủ mã và 0/10 cảnh đạt.
- S15–S17 bổ sung ở góc 1, lần 2 và 3, hoạt động 3. Ghép theo vòng như nhóm cũ. Từ 0/6 lên 5/6 cảnh đúng cả hai, số ca đúng từ 4/12 lên 11/12. Đây là các biến thể của sáu video đã chấm đơn.
- S1, S10–S12 ghép cùng cách. Một người ngã bên người đi bộ khớp 3/8 → 6/8 cảnh. Hai người đi bộ có 0/8 cảnh báo ngã ở cả hai cấu hình. Không có mốc ngã thừa trong bốn nhóm. Hai nửa ảnh có nền riêng nên cần kiểm tra thêm cảnh quay hai người chung phòng. Mã đúng phía tại lúc báo chưa xác nhận bám đúng suốt clip.
- Che bốn mẫu liên tiếp như [thử nghiệm 0.14](v0.14.md#thí-nghiệm-che-ảnh-đã-biết), giữ nguyên 28 lượt đủ điều kiện. Chuỗi đơn lẻ có 13 lượt thiếu mã ban đầu, 11 lượt mất dấu, 2 đổi mã và chỉ 2 lượt đúng ngay. Tại `9271259`, chế độ tự chọn trên khung hẹp đạt lại 23/28 đúng ngay, 17/28 đủ ba mẫu, 2 đổi mã và 3 thiếu. Đây là lựa chọn sau khi xem kết quả, cần kiểm tra bằng dữ liệu mới. Tư thế bám lại khi có màu áo tương tự vẫn có thể bị nhầm.

### Vận hành tại máy

- Linux, AMD EPYC 7763, hạn mức bốn lõi tương đương, Node.js 24.22.3, Chromium 156.0.8078.79, FFmpeg 7.1.5. Chạy lặp cảnh minh họa 768 × 432 qua FFmpeg ở 8 hình/giây. Mỗi chế độ 25 giây, tự đổi nhịp trước. Chế độ tự đổi dùng trung bình 0,856 lõi, đỉnh 1.130 MiB, xử lý 92 mẫu. Chế độ cố định dùng 0,845 lõi, đỉnh 1.181 MiB, xử lý 93 mẫu. Thời gian quan sát lần lượt 23,40 và 24,15 giây. Đo cả cây tiến trình mỗi 250 ms, có tính khởi động và tắt dịch vụ. Chưa thấy lợi ích CPU trên cảnh này.
- Thử nguồn RTSP vòng cục bộ, chủ động ngắt, kiểm tra số mẫu tăng sau nối lại. Trong lượt 24,02 giây khi máy đang chạy thêm phép đo khác, nhận 179 khung, phân tích 74 mẫu, 65 khung bị thay bằng ảnh mới. Đồng hồ quan sát ghi 17,69 giây. Không dùng video lặp để ước lượng tỷ lệ báo nhầm. Chưa đo điện năng, vận hành 72 giờ hoặc gửi thông báo thật.
- Phát hiện ít chuyển động kiểm tra độ ổn định của thân gần ngang trong 5 giây. Chưa có nhãn lâm sàng. Tín hiệu đồ vật do vị trí và khoảng cách tới người, chưa có dữ liệu đủ để suy ra ý định. Đánh giá riêng các ứng dụng này trước khi dùng tại nhà.

## Tái lập

Sau khi chuẩn bị video, nhãn, các chuỗi quan sát và hộp tham chiếu cục bộ theo [hướng dẫn dữ liệu](../data/README.md#đo-bản-016), chạy từ gốc kho mã. Phép huấn luyện ghi lại trọng số nên chỉ chạy trong bản sao nghiên cứu nếu muốn huấn luyện lại. Tệp mô hình đã khóa có sẵn trong Git.

```sh
npm ci --ignore-scripts
npm run check
node scripts/train-sequence.js fit
node scripts/train-sequence.js test
node scripts/watch-study.js 1 1 full
node scripts/watch-study.js 1 1 tiles
node scripts/watch-mask.js sequence
node scripts/watch-mask.js auto
npm run test:stream
python scripts/watch-resource.py assets/fall-demo.mp4 --seconds 25
```

Lần đo chia ba tiến trình bằng cách thay `1 1` bằng `1 3`, `2 3`, `3 3`, ghép kết quả theo chỉ số cảnh. Không lấy thời gian khi chạy song song làm hiệu năng. Xem [mã huấn luyện](../scripts/train-sequence.js), [ghép video](../scripts/watch-study.js) và [phép che](../scripts/watch-mask.js). Kiểm tra tiếp với người cùng phòng và camera thật có nhãn trước khi thay các luật đang dùng để xem lại.

## Kiểm tra bổ sung khi mở luồng

Sau đợt đo trên, thử lệnh `node scripts/monitor.js --file assets/fall-demo.mp4 --seconds 6 --items` trên cảnh mẫu 5 giây. Trước sửa, ở một lượt có bật cả hai mô hình, chỉ 13/40 hình được phân tích, 27 hình bị thay thế trong lúc chờ và không báo cú ngã. Dịch vụ nay chạy trước trên một ảnh trống, bỏ toàn bộ trạng thái thử rồi mới khởi động FFmpeg và đồng hồ phiên. Thời gian nạp chuyển sang trước lúc mở luồng. Không dùng mẫu giả để chấm phát hiện.

Ba lượt chạy sau thay đổi đều phân tích 18/40 hình và báo đúng một lần tại 2,03, 2,03 và 1,94 giây theo đồng hồ nhận ảnh. Vẫn có 22 hình bị thay thế mỗi lượt. Đây là ba lần lặp cùng một cảnh minh họa, chưa đo mức cải thiện ngoài thực tế. Các số đo tài nguyên phía trên và trong báo cáo chính thuộc đợt trước thay đổi này.
