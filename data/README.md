# Quản lý dữ liệu

Chỉ tài liệu này thuộc Git trong thư mục `data/`. Các tệp trong `data/`, `runs/` và `private/` được bỏ qua. Không dùng `git add -f` để đưa ảnh, bản ghi, thông tin đăng nhập hoặc đường dẫn RTSP lên kho mã.

## Bố trí cục bộ

```text
data/
  urfd/                   MP4 gốc từ UR Fall Detection Dataset
  mcf/                    chute01-cam1.mp4 đến chute24-cam8.mp4, tám góc Montréal
  home/
    session-001/          Clip đã được đồng ý sử dụng
    session-002/
  labels/
    sessions.jsonl        Mô tả từng clip và nhãn độc lập
runs/
  urfd-11-15.json         Kết quả của script thực nghiệm
  local/                  CSV do người xem lưu từ ứng dụng
```

Các thư mục dữ liệu chỉ tạo khi cần. Giữ danh sách đối chiếu mã người với danh tính thật bên ngoài kho mã, nếu buộc phải có.

## Quy ước nhãn nghiên cứu đề xuất

Mỗi dòng JSONL là một clip. Mốc tính bằng giây, bắt đầu từ 0. Dùng mảng rỗng cho clip đã xem hết và xác nhận không có sự kiện. Chưa xem thì đặt `reviewed` thành `false`. Dưới đây là hai bản ghi giả lập.

```json
{"clip_id":"bag-001","session":"session-001","person_id":"p01","view":"desk-a","lighting":"day","duration_s":30,"reviewed":true,"events":[{"kind":"zone","start_s":9.2,"end_s":19.1,"action":"item_removed"}]}
{"clip_id":"walk-002","session":"session-002","person_id":"p02","view":"desk-b","lighting":"night","duration_s":45,"reviewed":true,"events":[]}
```

Định dạng trên dành cho gán nhãn độc lập. Script URFD hiện đọc nhãn ở cấp clip theo tên tệp chính thức. CSV của giao diện chỉ liệt kê các cảnh được hệ thống tìm thấy, nên không đủ để tính số lần bỏ sót.

## Thu thập có trách nhiệm

- Xin phép người xuất hiện trong video và xác định mục đích, thời hạn lưu, cách xóa.
- Ưu tiên góc quay nhỏ tại bàn, tránh phòng riêng, màn hình, giấy tờ, người ngoài và âm thanh không cần thiết.
- Quay cả cảnh không có thay đổi, đi qua, che khuất, đổi ánh sáng, nhấc rồi trả đồ, và chuyển đồ đi. Ghi rõ thời điểm đồ vật thực sự ra khỏi vùng.
- Không yêu cầu ai ngã hoặc giả lập tình huống nguy hiểm. Dùng dữ liệu nghiên cứu được phép cho tình huống ngã.
- Kiểm tra `git status --short` và `git diff --cached --stat` trước mỗi lần đẩy mã. Tệp CSV tải về có thể nằm trong thư mục Downloads ngoài kho mã.

Xem [điều kiện sử dụng URFD](../experiments/urfd-pilot.md), [cách chuẩn bị hai bộ dữ liệu cho 0.3](../experiments/v0.3.md) và [quy ước nhãn theo góc quay từ 0.5](../experiments/v0.5.md).

## Tái lập phép thử ngoài bộ phát triển 0.5

Đọc [quy ước chọn mẫu](../experiments/v0.5-transfer-protocol.md) và điều kiện của từng nguồn. Các script chỉ đọc dữ liệu đã lưu ở máy. Dùng Node.js 24, Chromium, FFmpeg có libx264, `npm ci --ignore-scripts` và `npm run build`. Không cần kết nối mạng khi chấm.

1. Với [UP-Fall của Universidad Panamericana](https://sites.google.com/up.edu.mx/har-up/), tải **DataSet** của Subject1 và Subject10, Activity1 đến Activity11, Trial1. Đặt 22 CSV gốc theo mẫu `data/upfall/Subject1/Activity1/Trial1/dataset.csv` với đúng số người, hoạt động và lần quay. Giữ nguyên hai dòng tiêu đề. Bài báo của Martínez-Villaseñor và cộng sự có [DOI 10.3390/s19091988](https://doi.org/10.3390/s19091988).
2. Dùng `node scripts/prepare-upfall.js s1 --list` và làm tương tự với `s10` để liệt kê chính xác các tệp cần có. Ảnh JPEG lấy từ [bản đánh số khung hình của hanhutdev](https://huggingface.co/datasets/hanhutdev/UP_fall_dataset/tree/840cc48eed1503982f64f77ffb023853a06d9058). Giữ nguyên đường dẫn tương đối dưới `data/upfall/`, ví dụ `Subject1/Activity1/Trial1/Camera1/frame_0001.jpg`. Kiểm tra số ảnh của cả thư mục nguồn trùng số dòng dữ liệu trước khi lấy mẫu. Ảnh 0001 ứng với dòng dữ liệu thứ nhất theo giả định hai bản cùng thứ tự.
3. Với [năm clip mẫu của UniDataPro](https://huggingface.co/datasets/UniDataPro/fall-detection/tree/f44a52f733536805ae2c7121207c38046660f482), đặt nguyên các tệp `fall_0001.mp4` đến `fall_0005.mp4` trong `data/external/`. Nguồn ghi giấy phép [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/). Chỉ dùng nghiên cứu phi thương mại, không đưa video vào bản phát hành.

```bash
node scripts/prepare-upfall.js s1
node scripts/prepare-upfall.js s10
node scripts/compare-external.js s1
node scripts/compare-external.js s10
node scripts/compare-external.js unidata
```

Bước chuẩn bị tạo lại các tệp `data/external/up-s*-a*.mp4`. Từ mốc đầu tiên, lấy ảnh gần nhất mỗi 0,2 giây đến 9,8 giây, chọn ảnh sớm hơn nếu khoảng cách bằng nhau. Khi nguồn bị hụt, một ảnh có thể phục vụ nhiều mốc. Công cụ in số ảnh khác nhau và sai lệch lớn nhất từng clip. Chấm đủ cả năm clip mỗi nhóm ngã, cộng thêm sáu hoạt động cho từng người UP-Fall. Kết quả nằm tại `runs/external-v05-*.json`. Các trường `v04`, `single`, `v05` là các cảnh báo của ba cấu hình. `visible` và `upright` chỉ mô tả thân từ ảnh toàn cảnh, `recovered` đếm mẫu có kết quả từ vùng phóng to. Không suy từ các số đếm này rằng mô hình đã theo đúng người.

## Hai góc UP-Fall cho S11 và S12

[Quy ước trước khi chấm](../experiments/v0.5-paired-protocol.md) dùng cùng nguồn và phiên bản ảnh như trên. Lưu CSV của trường với tên `dataset.csv`, tệp `metadata.csv` của bản ảnh và hai thư mục `Camera1`, `Camera2` cùng trong từng thư mục `Trial1`. Dùng đúng 11 hoạt động mỗi người. Tên ảnh và mốc lấy mẫu giống lần thử S1 và S10. Kiểm tra số khung, người, hoạt động, lần quay và mã camera trước khi dựng. Nhãn hoạt động lấy từ cột cuối của CSV gốc.

```bash
for subject in 11 12; do
  for activity in $(seq 1 11); do
    node scripts/paired-upfall.js "$subject" "$activity" "$activity"
  done
done
node scripts/report-paired.js
```

Hai tham số cuối là hoạt động đầu và cuối. Chạy từng cặp như trên sẽ khởi động trình duyệt mới cho từng lượt của cặp đó. Mỗi lượt kiểm tra cùng hai video 10 giây với 0.4, 0.5 một vùng và 0.5 hai vùng. Chạy lại sẽ tạo lại những MP4 tương ứng trong `data/external/` và ghi lại kết quả vào `runs/paired/`. Báo cáo từ chối nhóm thiếu cặp, nhãn không khớp hoặc thiếu lượt. `changedDecision` đếm clip thay đổi tình trạng có báo, `changedTimes` đếm clip có danh sách mốc khác giữa hai lượt, `changedMode` đếm clip có danh sách loại cảnh báo khác. Mục `strict` không nới cửa sổ nhãn, `timed` dùng quy ước Montréal. Thứ tự bốn ô kết quả ghép cặp là không góc nào báo, chỉ góc 1, chỉ góc 2, cả hai góc.

## Bám người trên hai góc UP-Fall

Dùng đúng 44 MP4 đã tạo bằng `paired-upfall.js` cùng hai tệp CSV của từng hoạt động. Đọc [đề cương 0.6](../experiments/v0.6-protocol.md) trước khi đo. Mỗi lệnh nạp trình duyệt ngoại tuyến mới. Trong thư mục dự án, chạy sau `npm run build`.

```sh
node scripts/compare-focus.js base
node scripts/compare-focus.js first
node scripts/compare-focus.js refined
node scripts/compare-focus.js repeat
node scripts/compare-focus.js report
node scripts/compare-focus.js base regression
node scripts/compare-focus.js first regression
node scripts/compare-focus.js refined regression
node scripts/compare-focus.js report regression
```

`base` tắt bám người. `first` chỉ bám quỹ đạo, giữ quy tắc ngã cũ. `refined` và `repeat` chạy bản đầy đủ trong hai phiên riêng. Nhóm `regression` dùng lại 22 MP4 của S1, S10 và 70 MP4 gốc của URFD. Công cụ cắt riêng nửa RGB như các đợt trước. Tệp đánh giá và MP4 trung gian chỉ nằm trong `runs/focus/`. Mỗi phiên cắt RGB trong thư mục tạm riêng và dọn khi kết thúc. Mỗi lần chạy cùng chế độ sẽ ghi lại kết quả nhóm đó. Mốc ngã chuẩn được đọc từ CSV trước khi chấm. Mỗi camera được xử lý riêng, chỉ truyền thời điểm lấy mẫu thăm dò vào công cụ đo. Vùng tham chiếu không truyền vào ứng dụng.

## So sánh bản 0.7 với 0.6

Chuẩn bị đúng 44 MP4 và nhãn của S11–S12, 22 MP4 S1, S10 cùng 70 MP4 URFD như trên. Xem [đề cương 0.7](../experiments/v0.7-protocol.md). Sau khi dựng trang, chạy lần lượt từ thư mục gốc.

```sh
npm run build
node scripts/compare-reacquisition.js v06 all
node scripts/compare-reacquisition.js v07 all
node scripts/compare-reacquisition.js repeat paired
node scripts/compare-reacquisition.js report paired
node scripts/compare-reacquisition.js report regression
node scripts/replay-reacquisition.js
```

Ba lệnh đo hỗ trợ chia việc theo số thứ tự bắt đầu từ 1 và tổng số phần, ví dụ `node scripts/compare-reacquisition.js v07 all 1 3`. Với ba phần, chạy cả `1 3`, `2 3`, `3 3` và đợi đủ kết quả trước khi chấm. Các phần không giao nhau. Không trộn các tệp từ những đợt khác nhau. Bản đối chứng dùng mã hiện tại với tùy chọn tìm lại 0.7 tắt, giữ bám người, tìm xa và vùng thứ hai.

Trong `runs/v07/`, mỗi JSON chứa mã clip, số mẫu, các cảnh báo và mã kiểm tra FNV-1a 32 bit của từng ảnh RGBA. Mã này dùng để phát hiện thay đổi khi giải mã, có thể trùng giữa hai ảnh khác nhau. Chỉ các clip ngã góc 2 mới có sáu nhãn vùng. Lệnh chấm so sánh v07 với v06 rồi repeat với v07. Các trường `changedDecision`, `changedTimes`, `changedMode` của hai hàng 0.7 so sánh giữa hai lượt 0.7. Dãy `pairs.falls` theo thứ tự cả hai bỏ sót, chỉ góc 1, chỉ góc 2, cả hai báo.

Phép thử bổ sung `replay-reacquisition.js` giải mã một lần cho mỗi clip URFD ngắn, giữ trong RAM tối đa 100 ảnh RGB có kênh alpha. Ở mỗi mốc nó đặt lại cùng điểm ảnh trước mọi bước xử lý, chạy theo thứ tự 0.6, 0.7, 0.7, 0.6. Có thể truyền các mã như `fall-14 adl-16`. Chỉ dùng để tìm nguyên nhân khác biệt, không tính các lượt này vào bảng điểm chính hoặc đo tốc độ.
