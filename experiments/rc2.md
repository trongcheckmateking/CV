# SafeVision 1.0 RC2 · Nghiệm thu phát hiện ngã và tốc độ

[Báo cáo và dữ liệu](../reports/) · [Đề cương](rc2-protocol.md) · [Đối chứng RC1](integrated.md) · [Cách dùng tại máy](../docs/monitor.md)

| Mốc | Chức năng | Cách nghiệm thu | Kết quả |
|---|---|---|---|
| 0.17 | Tìm nhiều người trong cảnh rộng | Chấm đúng bên, mã và thời điểm trên 32 cảnh ghép | Hai người ngã đạt 6/10 cảnh cũ, 5/6 cảnh bổ sung. Đi bộ không báo ở cả 8 cảnh. |
| 0.18 | Bám lại người sau che | Che bốn mẫu, kiểm tra mã ngay sau che và ba mẫu liên tiếp | Giữ mã ngay 23/28, cả ba mẫu 17/28. Còn 2 đổi mã và 3 mất dấu. |
| 0.19 | Tư thế và chuyển động | So cùng 124 chuỗi đã lưu trên S15–S17 | Sót 18 → 2 trên 54 ca. Vẫn 4 mốc thừa. Độ nhạy 96,3%, precision 92,9%, F1 94,5%. |
| 0.20 | Đổi góc camera | Chấm 58 video bổ sung trên cùng người và phòng | Khớp 18 → 29/34. Góc 2 tăng 4 → 14/17. Hai mốc thừa, 0/24 clip sinh hoạt có báo. |
| 0.21 | Theo dõi sau ngã | Phân biệt đứng lại, cử động, nằm yên và mất dấu | Qua các tình huống mô phỏng. Báo chưa rõ mã cần người xem kiểm tra. |
| 0.22 | Đồ vật di chuyển | So YOLOX song song và tuần tự, kiểm tra đổi vị trí | Cùng kết quả trên 5 mẫu. Đổi vị trí gần người chưa đủ kết luận trộm cắp. |
| 0.23 | Webcam và Imou | Nhả webcam giả lập và nối lại RTSP nội bộ | Webcam giả lập đã nhả luồng. RTSP tự nối lại 1 lần. Chưa thử Imou thật. |
| 0.24 | Tốc độ hai mô hình | Trung vị 3 lượt trên Cloud, mỗi clip 40 khung ở 8 Hz | Một người 17 → 34/40, nhiều người 15 → 27/40. Cần đo lại trên ThinkPad. |
| 0.25 | Thông báo | Chống gửi lặp bằng bộ gửi giả lập | Chỉ gửi chữ nếu bật. Chưa gửi đến điện thoại thật. |
| 1.0 | Vận hành liên tục | Mục tiêu 72 giờ, tối đa 1 báo nhầm mỗi 24 giờ quan sát | Đã thử phiên ngắn. Chưa xác nhận trên ThinkPad, Imou thật hoặc khi chạy 24/7. |

## Cách đọc kết quả

So với [RC1 tại 772e4ed](https://github.com/trongcheckmateking/CV/tree/772e4ed), nhánh chuỗi của RC2 giữ mô hình tư thế theo từng người và thêm tín hiệu chuyển động. Ba phép đo dưới đây có mẫu số khác nhau. Hai hàng đầu dùng lại cùng 124 clip, không cộng thành 248 clip. Khi đo từ video vuông, chọn **Theo dõi → Tư thế và chuyển động · RC2**. Chế độ tự chọn ở ảnh hẹp giữ bộ bám 0.16. Chế độ xem lại 0.16 độc lập với thí nghiệm.

| Nguồn | Khớp RC1 → RC2 | Mốc thừa | Clip sinh hoạt báo nhầm | Độ nhạy RC2 | Precision RC2 | F1 RC2 | P95 đúng RC1 → RC2 |
|---|---|---|---|---|---|---|---|
| 124 chuỗi lưu sẵn | 36 → 52 trên 54 | 4 → 4 | 2 → 2 trên 70 | 96,3% | 92,9% | 94,5% | 1,27 → 1,39 s |
| 124 video cũ giải mã lại | 26 → 50 trên 54 | 1 → 1 | 0 → 0 trên 70 | 92,6% | 98,0% | 95,2% | 1,24 → 1,47 s |
| 58 video bổ sung | 18 → 29 trên 34 | 2 → 2 | 0 → 0 trên 24 | 85,3% | 93,5% | 89,2% | 1,39 → 1,40 s |

Trên chuỗi lưu sẵn, **góc 1 tăng từ 22 lên 27/27, góc 2 tăng từ 14 lên 25/27**. RC2 tìm lại 16 ca và giữ 36 ca đúng cũ. Hai ca sót còn lại ở S15, góc 2, hoạt động 4 lần 1 và hoạt động 5 lần 3. Có hai báo ngoài khoảng nhãn trên hai clip ngã và hai báo trên clip sinh hoạt. P95 của góc 2 giảm từ 2,07 xuống 1,47 giây. Chỉ tính độ trễ trên ca khớp của từng bản. Tập ca đúng thay đổi. Đây là giây trên video, chưa tính truyền thông báo.

Trên cùng video giải mã lại, nhánh chuỗi chỉ nhận tư thế toàn ảnh ở khung vuông. Một số quan sát lưu sẵn ở vòng trước đã có tìm kiếm bổ sung. Do đó mốc ban đầu thay đổi. Hai nhánh trong cùng phép thử dùng chung tư thế. RC2 thêm chuyển động. Góc 1 khớp 22 → 27/27, góc 2 khớp 4 → 23/27. Bốn clip còn sót đều ở S15 góc 2, gồm hoạt động 4 lần đầu và hoạt động 5 cả ba lần.

## Thiết kế và các sửa lỗi

- [Đề cương ban đầu](https://github.com/trongcheckmateking/CV/blob/86e5f54/experiments/rc2-protocol.md) quy định nhóm dữ liệu và phép chấm. Một clip ngã chỉ khớp tối đa một báo trong khoảng nhãn gốc, kể cả hai đầu mút. Mốc trùng, sớm hoặc muộn đều tính thừa. Nếu không có mốc nào khớp thì vẫn tính sót. Không cấp thời điểm nhãn, mã video, người hay số góc cho mô hình.
- Bảy trong 18 clip sót không có điểm tư thế đủ điều kiện trong nhãn. [Bản 482245a](https://github.com/trongcheckmateking/CV/tree/482245a) lấy 90 đặc trưng của thay đổi giữa hai mẫu và vùng khác nền ban đầu ở 96 × 72 điểm trong 0,8 và 1,6 giây. Dùng 72 cây tăng cường độ sâu tối đa 3, tốc độ học 0,1, tối thiểu 16 mẫu mỗi lá, hạt giống 0. Có 6.307 cửa sổ hợp lệ trong 302 clip S2–S9. So trên 182 clip S1 và S10–S14, chọn ngưỡng 0,93 theo F1 trong [lưới 20 ngưỡng](../reports/RC2-Nguong.csv). Tổng khớp 79/80, thừa 5 mốc. Điểm chưa hiệu chuẩn. Giữ ngưỡng tư thế 0,86.
- Chỉ xét chuyển động khi vừa thấy người trong vòng 1,6 giây, tâm chuyển động cách hai mép ít nhất 13% chiều rộng. Chờ một mẫu tiếp theo trong tối đa 0,45 giây để ưu tiên tư thế. Có thể báo chưa rõ mã nếu mất dấu. Kết quả theo nhãn thời gian không bảo đảm đúng người.
- Bản đầu khớp 52/54 trên chuỗi cũ nhưng thừa 5 mốc. Sau khi thấy một ca bị báo hai lần, [eea24da](https://github.com/trongcheckmateking/CV/commit/eea24da) giữ mã duy nhất tại mẫu phát tín hiệu nếu vẫn xuất hiện riêng trong cùng dải ảnh. Còn 4 mốc thừa. Bộ 124 clip đã dùng để sửa lỗi, cần xem là đánh giá nội bộ.
- Hai mốc thừa xuất hiện trên 32 cảnh ghép ở bản trung gian. [0c7f84b](https://github.com/trongcheckmateking/CV/commit/0c7f84b) ngừng bổ sung chuyển động toàn cảnh trong 1,6 giây sau khi thấy nhiều người ở ảnh rộng từ 1,36 lần chiều cao. Mỗi mã vẫn có thể báo theo tư thế. Không ảnh hưởng video vuông. Khóa trước khi chấm 58 video bổ sung.

## Lần quay bổ sung

Từ 30 cặp S15–S17, hoạt động 1, 2, 4, 7 và 11 lần 2 và 3, loại trọn cặp S17 hoạt động 1 lần 2 vì không có khoảng nhãn ngã liên tục. Giữ 17 lần ngã và 12 lần sinh hoạt, mỗi lần có hai góc. Dùng Chromium đọc 50 mẫu/clip ở 5 Hz. Hai góc có tương quan. Số lần cả hai góc đều khớp tăng từ 4 lên 13 trong 17 lần, một góc khớp giảm từ 10 xuống 3 và cả hai góc cùng sót giảm từ 3 xuống 1. Góc 1 khớp 14 → 15/17. Góc 2 khớp 4 → 14/17. Không mất ca đúng của RC1.

Năm clip ngã còn sót ở hoạt động 1 (3/10), 2 (1/12) và 4 (1/12). Đặc biệt, cả hai góc S15 hoạt động 1 lần 3 đều báo tại 0,8 giây, trễ 0,066 giây so với cuối nhãn. Vẫn giữ cách chấm nghiêm ngặt. Cần kiểm tra thêm ngã sớm ngay sau mở nguồn và ngã từ ghế. Chưa có người mới, phòng mới hoặc đủ thời gian âm để ước lượng báo thừa mỗi ngày.

## Cảnh nhiều người và che khuất

Dùng lại 32 cảnh ghép từ hai nửa ảnh khác nhau ở 5 Hz, 1.600 khung cho mỗi cấu hình. Chấm theo bên, mã người và thời điểm. Khớp 16/20 ca trong 10 cảnh cũ với 6/10 cảnh đạt cả hai. Nhóm bổ sung khớp 11/12 ca với 5/6 cảnh đạt cả hai. Không báo trên 8 cảnh hai người đi bộ. Nhóm một người ngã cạnh người đi bộ đạt 6/8. Một mốc ở giây 2,0 của cảnh số 24 nằm trong nhãn và đúng bên nhưng thiếu mã người. Mốc này tính thừa theo chuẩn ghép, không coi là ca đúng. RC1 không có mốc thừa trên 32 cảnh. Xem [từng cảnh và bản trung gian](../reports/RC2-Canh-ghep.csv). Chưa kiểm tra hai người cùng ngã trong một phòng thực.

Che bốn mẫu liên tiếp, giữ nguyên 28 lượt đủ điều kiện như RC1. Chế độ tự chọn ở ảnh vuông giữ đúng mã ngay 23/28, đúng cả ba mẫu 17/28, đổi mã 2 lượt và mất dấu 3 lượt. Kết quả này thuộc nhánh 0.16.

## Tốc độ khi bật cả tư thế và đồ vật

[Chi tiết 12 lượt đo](../reports/RC2-Toc-do.csv) · [Biểu đồ](../reports/RC2-Toc-do.svg) · [Thử dịch vụ](../docs/monitor.md)

Đã tái hiện mốc RC1 ban đầu với 19, 17 và 18 khung trên 40. Sau khi môi trường Cloud khởi động lại, đo lại cả hai bản trên cùng máy AMD EPYC 7763, hạn mức tương đương 4 lõi. Dùng Node 24.22.3, Chromium 156.0.8078.79 và FFmpeg 7.1.5. Mỗi clip dài 5 giây, phát với `-re`, đầu ra 8 Hz. Phiên tự kết thúc khi hết nguồn, giới hạn 6 giây. Làm nóng trước khi mở luồng. Mỗi cặp chạy theo thứ tự RC1 rồi RC2, đảo thứ tự ở lượt giữa.

| Cảnh | Bản | Số khung xử lý từng lượt | Trung vị và khoảng | Khung bị thay thế | Báo ngã từng lượt |
|---|---|---|---|---|---|
| Một người | RC1 | 16, 17, 17 | 17/40 (16–17) | 24, 21, 23 | 1, 1, 1 |
| Một người | RC2 | 29, 34, 34 | 34/40 (29–34) | 11, 6, 6 | 1, 1, 1 |
| Nhiều người | RC1 | 15, 14, 17 | 15/40 (14–17) | 22, 23, 23 | 0, 0, 1 |
| Nhiều người | RC2 | 27, 28, 26 | 27/40 (26–28) | 13, 11, 14 | 1, 1, 1 |

Tính chung sáu phiên RC2, nhận 240 hình, xử lý 178, thay thế 61, bỏ theo nhịp 1, còn chờ 0. Chạy YOLOX trong Worker 178 lần và mô hình tư thế 316 lần kể cả ô cắt. Không dùng kết quả cũ. Ở RC1, mỗi mẫu hoàn tất với `--items` cũng gọi hai mô hình, nhưng nhật ký cũ không ghi riêng số lần chạy, số hình chủ động bỏ qua hay hình còn chờ. Không suy diễn các ô trống thành 0.

Chi phí tăng khi chạy song song. Trung vị số lõi tương đương của sáu phiên là 1,39 → 1,73. RSS cộng dồn cao nhất của cây tiến trình là 1298 → 1330 MiB, có thể đếm trùng bộ nhớ dùng chung. Thời gian từ lúc nhận JPEG đến lúc có kết quả chậm nhất ở RC2 là 499 ms. Đo 100 ms một lần bằng psutil, tính cả khởi động cho CPU và RSS. Không đo thời gian gửi tin. Đây là luồng ngắn trên Cloud, chưa phải hiệu năng ThinkPad.

Hai mô hình nhận cùng khung hình. Tải YOLOX từ tài nguyên đóng gói, chạy WASM một luồng trong Worker. Khi trình duyệt chặn khởi tạo Worker, dùng cách tuần tự. Kết quả từng hộp và điểm YOLOX trùng khớp trên 5 khung so sánh. Lịch lấy mẫu của dịch vụ dựa trên số thứ tự hình 8 Hz thay vì thời điểm nhận các đợt JPEG. Mọi hình đã xử lý vẫn chạy cả hai mô hình toàn ảnh. Ở chế độ thích nghi hai mô hình, quét thêm ô khi thiếu tư thế hoặc vừa gặp nhiều người sau 0,25 giây, khi thấy một người sau 0,625 giây. Có thể chậm tìm người mới. Thử 32 cảnh ghép ở nhịp cố định không xác nhận độ chính xác của chế độ thích nghi.

Kiểm tra RTSP qua địa chỉ vòng lặp nội bộ. Sau khi bị ngắt, dịch vụ nối lại và tiếp tục phân tích. Phiên kéo dài 24,07 giây, ghi nhận 19,85 giây quan sát và 109 mẫu xử lý. Webcam mô phỏng đã nhả luồng. Chưa gửi thông báo ra ngoài. Xem [dữ liệu vận hành](../reports/RC2-Van-hanh.json).


## Tái lập

Cần Node.js 24, Chromium hoặc Chrome, FFmpeg và các gói trong khóa npm. Đo tài nguyên cần Python 3 với psutil. Đồ thị dùng Matplotlib. [Thư mục báo cáo](../reports/) có đủ dữ liệu để chấm lại kết quả đã công bố mà không tải ảnh.

```sh
npm ci --ignore-scripts
npm run check
node scripts/rc2-data.js check
node scripts/rc2-data.js
python scripts/rc2-charts.py
npm run test:stream
```

**Thử từ video.** Lấy danh sách clip theo nhóm `pixels` hoặc `fresh` trong [CSV](../reports/RC2-UP-Fall.csv). Xem [cấu trúc dữ liệu UP-Fall](../data/README.md) và [nguồn JPEG cố định](https://huggingface.co/datasets/hanhutdev/UP_fall_dataset/tree/840cc48eed1503982f64f77ffb023853a06d9058). Dùng dữ liệu đúng quyền sử dụng của mình. Đặt CSV gốc hai hàng tiêu đề, metadata và ảnh trong `data/upfall/SubjectN/ActivityA/TrialT/`. Lệnh chuẩn bị kiểm tra đồng bộ và nhãn trước khi mã hóa. Có thể bỏ bước chuẩn bị nếu đã có MP4 đúng mã trong `data/external/`. Ví dụ chạy cả hai nhóm lần lượt trên shell Bash tại thư mục gốc.

```sh
mkdir -p runs/rc2
for group in fresh pixels; do
  node scripts/rc2-study.js prepare "$group"
  for part in 1 2 3 4; do
    node scripts/rc2-study.js "$group" "$part" 4 > "runs/rc2/$group$part.ndjson"
  done
  node scripts/rc2-study.js report "$group" runs/rc2/"$group"?.ndjson
done
```

**Huấn luyện và đối chiếu chuỗi.** Các lệnh bên dưới cần kho quan sát cục bộ của các vòng trước. Không công bố tọa độ người. Mô hình, tham số, nhãn và kết quả được giữ trong Git. Nếu có kho này, dùng scikit-learn 1.8.0 để dựng lại mô hình. Lượt kiểm tra đã so khớp từng byte với mô hình trong repo. Lệnh `export` tạo lại CSV công bố, chỉ dùng khi chủ động cập nhật bộ số liệu.

```sh
node scripts/rc2-study.js train | python scripts/train-descent.py > runs/rc2/check.json
cmp runs/rc2/check.json src/core/descent-model.json
node scripts/rc2-study.js dev
node scripts/rc2-study.js test
node scripts/rc2-data.js export runs/rc2
node scripts/watch-study.js 1 1 tiles
node scripts/watch-mask.js auto
```

**Đo tốc độ.** Dùng một bản RC1 riêng tại `772e4ed`, cài thư viện và dựng HTML ở cả hai thư mục trước. Không chạy bài đo song song với phép thử khác. Lệnh thứ ba chạy luân phiên RC1 và RC2 trên hai cảnh mẫu, không dùng webcam, RTSP hay Telegram.

```sh
git worktree add --detach ../CV-rc1 772e4ed
(cd ../CV-rc1 && npm ci --ignore-scripts && npm run build)
python scripts/rc2-speed.py ../CV-rc1 > runs/rc2/speed.csv
```

**Việc tiếp theo.** Thử trên người và phòng chưa dùng để chọn thuật toán. Đánh dấu mốc trước khi chạy. Đo thêm cảnh có người mới đi vào, che nhau, ngã từ ghế và ngã trong giây đầu video. Đối chiếu số khung, số báo nhầm mỗi giờ, CPU, RAM và độ trễ thực trên ThinkPad. Chưa dùng làm hệ thống cảnh báo duy nhất.
