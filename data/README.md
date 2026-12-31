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

## Đo bản 0.8

Dùng [đề cương đã chốt](../experiments/v0.8-protocol.md). Chuẩn bị MP4 và nhãn như 0.7. Với Montréal cần các MP4 `data/mcf/chuteNN-camK.mp4` tạo theo quy trình của 0.5, đủ 24 kịch bản góc 2 và kịch bản 4, 15, 16, 17, 23, 24 của góc 7 và 8. Chạy ở gốc repo, sau khi cài phụ thuộc và chuẩn bị Chrome cùng FFmpeg.

```sh
npm run build
node scripts/posture-samples.js up 5
node scripts/posture-samples.js urfd 5
node scripts/posture-samples.js montreal 5
node scripts/posture-samples.js rates 3
node scripts/posture-samples.js rates 8
node scripts/report-posture.js up
node scripts/report-posture.js urfd
node scripts/report-posture.js montreal
node scripts/report-posture.js rates
```

Lượt đầu chạy trong Chromium ngoại tuyến. Bản 0.7 tạo quan sát và mốc báo. Công cụ chấm lần lượt bản gốc, chỉ xét khụy gối, chỉ xét đứng lại và bản đầy đủ trên cùng chuỗi. `up` gồm 66 video. `rates` chỉ gồm 12 video hoạt động 2 và 9, lệnh chấm xuất một dòng JSON cho mỗi nhịp. Có thể chia thành nhiều phần, ví dụ thêm `1 3`, `2 3`, `3 3` sau nhịp lấy mẫu, chạy đủ trước khi tổng hợp. Máy yếu nên chạy tuần tự.

```sh
node scripts/posture-samples.js up 5 1 1 live
node scripts/report-posture.js up live
node scripts/check-posture.js
node scripts/report-posture.js up ui
npm run benchmark -- data/external/up-s12-a2-c1.mp4 pose zoom rescue
npm run benchmark -- data/external/up-s12-a2-c1.mp4 pose zoom posture
```

`live` giải mã lại video đã ghi bằng mã phân tích 0.8 rồi so mốc, không truy cập camera trực tiếp. `ui` so số báo và mốc báo đầu của từng bản trên trang HTML đóng gói. Khi có khác biệt do giải mã cần giữ điểm lượt đầu. Chỉ bật từng phép đo hiệu năng khi máy đã rảnh.

- `joint` liệt kê số cặp theo thứ tự cả hai im lặng, chỉ góc 1, chỉ góc 2, cùng báo. `zones` đếm riêng 60 vị trí, chỉ ở góc 2. `changes` giữ mốc thay đổi. `waits` cho biết thời gian chờ và có hủy sau khi đứng lại hay không.
- UP-Fall và URFD chấm theo clip. Với nhóm ghép cặp có thêm điểm theo thời gian. Montréal chỉ chấm theo sự kiện. `timed` dùng cửa sổ mở rộng, `strict` dùng nhãn gốc, `extra` đếm báo ngoài cửa sổ hoặc trùng, `review` không tính là ngã.
- Mỗi lần chạy sẽ ghi lại tệp cùng tên trong `runs/v08/`. Lưu riêng bản cũ nếu cần. Thư mục này chứa dữ liệu tư thế riêng. Không thêm vào Git hoặc trao đổi tệp thô.

## Đo bản 0.9

Đọc [đề cương](../experiments/v0.9-protocol.md). Thuật toán và bộ chấm khóa tại [4986aeb](https://github.com/trongcheckmateking/CV/tree/4986aeb). Cần Node.js, Chromium hoặc Chrome, FFmpeg và các tệp 0.8 như trên. Từ gốc dự án chạy `npm run build` trước khi đo.

### Lặp lại và đối chiếu trên dữ liệu phát triển

```sh
node scripts/repeat-stability.js v08
node scripts/repeat-stability.js v09
node scripts/stability-study.js rates
node scripts/report-stability.js rates
node scripts/stability-study.js dev
node scripts/report-stability.js dev
```

- Hai lệnh đầu giải mã độc lập ba lần cho hai video, mỗi lần tạo phiên trình duyệt mới. Trong `runs/v09/repeat/`, so sánh `timestamps[i]` tính bằng giây với `i/5`. Chỉ dùng phép này trên nguồn có đúng 5 FPS và bắt đầu ở 0. Đối chiếu `frames` theo chỉ số, `alerts`, `resets`, `zones`. Mã FNV-1a dùng để phát hiện thay đổi, không bảo đảm mọi điểm ảnh giống nhau.
- `rates` chấm S10 hoạt động 2 và 5 góc 1, S11 hoạt động 4 và S12 hoạt động 1 góc 2. Dùng 3, 5, 8 mẫu/giây trên nguồn 5 FPS. Mỗi bản nhận cùng dãy ảnh RGBA lưu tạm trong RAM. Bản 0.9 chạy trước, 0.8 chạy lại từ các ảnh này. Không tính bốn video kiểm tra nhịp là bốn đầu vào mới.
- `dev` chạy 0.9 từ 172 video ở 5 FPS. Báo cáo cần cả `runs/v08/5/` từ phiên thu quan sát 0.8 trước đây hoặc chạy lại ba lệnh thu `up`, `urfd`, `montreal` của 0.8. Hai lượt có thể khác hình. Trường `previous` chỉ là luật 0.8 trên quỹ đạo của 0.9.

### Thử thêm ngồi xổm mô phỏng

Dùng đủ 10 tệp 0.mp4 đến 9.mp4 của [linoyts, wan_doing_single_squat](https://huggingface.co/datasets/linoyts/wan_doing_single_squat/tree/69586c74def93df718da8c4c737cb171e261cd1b) trong `data/squat/`. Thẻ dữ liệu ghi Apache 2.0, video do Wan 2.1 T2V 14B tạo. Dùng động tác theo mô tả của nguồn làm nhãn âm thăm dò. Không dùng để ước tính tỷ lệ báo nhầm ở người thật.

```sh
node scripts/stability-study.js squat
node scripts/report-stability.js squat
```

### Kiểm tra riêng S2–S5

Lấy Trial1 của 11 hoạt động cho từng người. Theo quy trình [hai góc](#hai-góc-up-fall-cho-s11-và-s12), thay số người trong đường dẫn. Giữ CSV của trường, metadata.csv và cả hai thư mục camera từ cùng bản ảnh đã đánh số. Công cụ `pairInputs` kiểm tra hai nguồn trước khi tạo MP4. Đề cương yêu cầu loại cả cặp khi số ảnh không khớp. Cặp số 23 (S4, hoạt động 1) có 183 hàng CSV, camera 1 ghi 183 khung, camera 2 ghi 242. Không tự cắt 59 khung để ép khớp.

```sh
for part in $(seq 1 44); do
  if [ "$part" != 23 ]; then
    node scripts/stability-study.js new "$part" 44 || exit 1
  fi
done
node scripts/report-stability.js new
```

Chỉ số phần bắt đầu từ 1. Khi chia 44 phần, mỗi phần ứng với một cặp theo thứ tự người rồi hoạt động. Lệnh ghi kết quả sau khi cả hai góc hoàn tất. Cần kiểm tra `missing` trước khi diễn giải. Không có kết quả chưa đồng nghĩa với phát hiện sai. Với `dev`, `squat` và `rates` có thể chia tối đa 12 phần như bản 0.8. Các tệp đã có được bỏ qua để tiếp tục lượt gián đoạn. Muốn chạy đợt mới, lưu riêng thư mục kết quả cũ trước khi chạy. Không đưa ảnh, video hoặc dữ liệu chi tiết lên Git.

`baseline` là bản 0.8, `current` là 0.9. Tổng hợp ở `groups`, theo người ở `subjects`, theo hoạt động ở `activities`. Trong `joint`, thứ tự là không góc nào, chỉ góc 1, chỉ góc 2, cả hai góc. `delay` là số giây từ cuối nhãn tới mốc đầu khớp, giá trị âm nằm trước cuối nhãn. Montréal đếm báo thừa theo sự kiện. Đo tốc độ sau khi dừng các việc khác bằng `npm run benchmark -- data/external/up-s12-a2-c1.mp4 pose zoom posture` và thay `posture` bằng `stable` để đo 0.9.

Khi đã có đúng 43 cặp hợp lệ của đợt 0.9, chạy `node scripts/render-stability.js` rồi mở `dist/SafeVision-0.9-results.html` ngoại tuyến. Đổi phiên bản và cách chấm để đối chiếu theo người hoặc theo hoạt động. Trang chỉ chứa số đếm tổng hợp. Công cụ dừng nếu thiếu cặp khác hoặc thiếu nhãn thời gian cần thiết.

### Thử thêm động tác thể dục

Phép thăm dò bổ sung sau khi khóa mã, tách riêng khỏi UP-Fall và video tạo bằng AI. Chọn ảnh động và video không có âm thanh minh họa người tập ngồi xổm trên Wikimedia Commons. Loại hai hoạt họa chỉ có đường viền người trước khi chấm. Giữ trọn một lượt của mỗi tệp, kể cả đoạn dựng có nhịp thấp. Dùng cả bốn làm ca âm theo nội dung. Dữ liệu gốc và bản chuyển mã chỉ lưu cục bộ.

| Đầu ra | Tư liệu và tác giả | Ngày của tệp (UTC) | Giấy phép | Số mẫu |
|---|---|---|---|---:|
| w1 | [Agachamento.gif](https://commons.wikimedia.org/wiki/File:Agachamento.gif) · PDI Student | 2022-06-09 | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) | 41 |
| w2 | [Bodyweight Squats.gif](https://commons.wikimedia.org/wiki/File:Bodyweight_Squats.gif) · Danielflefil | 2025-02-27 | CC BY-SA 4.0 | 14 |
| w3 | [Squats 01.gif](https://commons.wikimedia.org/wiki/File:Squats_01.gif) · Zimmermanns | 2013-08-14 | [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/) | 25 |
| w4 | [Squat - exercise demonstration video.webm](https://commons.wikimedia.org/wiki/File:Squat_-_exercise_demonstration_video.webm) · FitnessScape | 2025-03-19 | CC BY 3.0 | 36 |

Với từng tệp, thay đường dẫn đầu vào và đổi tên đầu ra từ w1 đến w4. Dùng FFmpeg 7.1.5, giữ tỷ lệ hình, lấy mẫu ở 5 FPS, cạnh dài 320 điểm ảnh, bỏ âm thanh. Mỗi bản chạy trên cùng dãy ảnh trong bộ nhớ. Lệnh tổng hợp dùng khóa `5-squat` trong từng tập riêng.

```sh
ffmpeg -i "data/squat/Agachamento.gif" -an -vf "fps=5,scale=320:320:force_original_aspect_ratio=decrease:force_divisible_by=2" -c:v libx264 -crf 16 -g 5 -threads 1 -pix_fmt yuv420p data/squat/w1.mp4
node scripts/stability-study.js exercise
node scripts/report-stability.js exercise
```

Ba GIF có thể lặp ảnh hoặc được biên tập. Không coi nhịp phát là vận tốc thật. Đây là cảnh tập thể dục có chủ đích, chưa có ca buộc dây giày hoặc quỳ nhanh tự nhiên.

## Đo bản 0.10

[Đề cương](../experiments/v0.10-protocol.md) đã được công bố trước khi đo. [Phiên bản cố định của thuật toán và phép chấm](https://github.com/trongcheckmateking/CV/tree/bf3a56e) dùng chung ước lượng tư thế và chuyển động của 0.9. Sử dụng Node.js 24, Chromium, FFmpeg và các nguồn của 0.9. Từ gốc dự án, chạy `npm ci --ignore-scripts`, `npm run build`. Dữ liệu 0.9 phải có sẵn ở máy, gồm MP4 của nhóm S2–S5, ảnh, nhãn và các tệp ở mục đo 0.8. Xem [cách chuẩn bị](#đo-bản-09).

### Trích quan sát và chấm điểm

```sh
for set in dev exercise squat rates prior; do
  node scripts/knee-samples.js "$set" || exit 1
  node scripts/report-knee.js "$set" || exit 1
done
```

| Tên | Video | Nhịp lấy mẫu |
|---|---|---|
| dev | 66 UP-Fall, 70 URFD, 36 Montréal | 5 |
| exercise | 4 cảnh thể dục w1–w4 | 5 |
| squat | 10 cảnh tạo bằng Wan | 5 |
| rates | w1–w4 và 4 ca ngã chống gối góc 1 của S1, S10, S11, S12 | 3 và 8 |
| prior | 43 cặp S2–S5 hợp lệ của 0.9 | 5 |
| new | Cặp hợp lệ S6–S9 dưới đây | 5 |

Cú pháp chia việc là `node scripts/knee-samples.js dev 1 4` cho phần đầu trong bốn phần. Chạy đủ các phần, mỗi phần một lần. Chỉ lưu khi hoàn tất cả hai góc nếu đầu vào theo cặp. Trình trích bỏ qua tệp đã có. Để tạo lượt mới, lưu thư mục `runs/v10/` cũ sang vị trí riêng trước khi chạy. Tệp chứa tọa độ theo thời gian nên phải giữ cục bộ.

### Nhóm S6–S9

Dùng [nguồn CSV và ảnh đánh số cố định](#hai-góc-up-fall-cho-s11-và-s12) với số người từ 6 tới 9, hoạt động 1–11, Trial1. Không thay bằng lần khác. Kiểm tra hai góc, thứ tự mốc thời gian, số khung và thời lượng trước khi giải mã. Chỉ số phần bằng 11 × (số người − 6) + số hoạt động khi chia thành 44 phần.

| Phần không đủ điều kiện | Lý do theo nguồn |
|---|---|
| 9, 31 | S6 và S8 hoạt động 9 có thời lượng theo CSV lần lượt 9,761977 và 9,409467 giây. Đều thiếu mốc 9,8 giây |
| 12 | S7 hoạt động 1 có 184 dòng, camera 1 ghi 184 và camera 2 ghi 185 khung |
| 15 | S7 hoạt động 4 chỉ có thư mục Camera1 trong Trial1 |
| 16, 17, 18 | Bản ảnh thiếu hoạt động 5–7 của S7 |
| 19 | Hoạt động 8 của S7 chỉ có Trial2 và Trial3 |

```sh
for part in $(seq 1 44); do
  case "$part" in
    9|12|15|16|17|18|19|31) continue ;;
  esac
  node scripts/knee-samples.js new "$part" 44 || exit 1
done
node scripts/report-knee.js new
node scripts/render-knee.js
```

Kiểm tra `missing` phải đúng tám mục nêu trên. Bảng ngoại tuyến `dist/SafeVision-0.10-results.html` chỉ được tạo khi đúng hai nhóm và mẫu số của đợt thử. Đổi nhóm, phiên bản, cách chấm theo video hoặc thời gian. Bảng chỉ chứa số đếm tổng hợp.

### Đọc kết quả

- `baseline` giữ sự kiện 0.9. `knees` chỉ bổ sung phát hiện ngã. `squats` chỉ thêm kiểm tra tư thế đứng lại. `current` dùng cả hai. `changes` ghi thay đổi mốc, loại báo hoặc lần chờ. `held` là mốc bắt đầu hoãn. `cleared` và `released` lưu cặp thời điểm bắt đầu hoãn và lúc hủy hoặc phát. Đơn vị giây.
- `groups`, `subjects`, `activities`, `joint`, `delay` theo quy ước 0.9. Trong `stats`, `missing` là số mẫu thiếu thân, khác danh sách cặp bị loại ở cấp ngoài. Với S1 và S10 chỉ chấm theo clip. Mốc vùng chỉ có ở 60 mẫu đã quy định cho góc 2 của S11–S12.
- Khi dừng các phép đo khác, chạy `npm run benchmark -- data/external/up-s12-a2-c1.mp4 pose zoom stable` rồi thay `stable` bằng `knee`. Mỗi lần có ba lượt đo tại 3, 5 và 8 mẫu/giây sau khởi động. Kết quả JSON nằm trong `runs/`.

Chẩn đoán bổ sung sau khi chấm bằng `node scripts/audit-knee.js`. Lệnh đếm số mốc có thân, có gối, nhiều ứng viên và số lần khởi tạo lại trong đúng khoảng nhãn ngã chống gối của S2–S9. Mốc ngoài nhãn không được tính. Có khớp chưa chứng minh đúng người. Phép này chỉ mô tả lỗi sau khi khóa mã.

## Đo bản 0.11

[Đề cương](../experiments/v0.11-protocol.md) · [Bộ phát hiện và cách chấm đã khóa](https://github.com/trongcheckmateking/CV/tree/27de6e7) · [Năm video thể dục](../experiments/v0.11-exercise.md)

Dùng Node.js 24, FFmpeg, Chromium và dữ liệu [0.10](#đo-bản-010). Lần này dùng lại các tệp quan sát 0.9 đã trích cho 0.10 trong `runs/v10` để tránh đổi khung hình giữa các luật. Khi chạy từ đầu, chuẩn bị nguồn, tạo MP4 và trích nhóm dev, exercise, squat, prior, new theo hướng dẫn trước. Không cần tệp điểm khớp từ người khác. Không đưa dữ liệu vào Git.

### Chuẩn bị S13–S17 và kiểm tra nhịp

Với mỗi người S13 tới S17, lấy Trial1 hoạt động 1–11 [từ cùng nguồn](#hai-góc-up-fall-cho-s11-và-s12). Mỗi thư mục `data/upfall/Subject13/Activity1/Trial1` và các thư mục tương tự có `dataset.csv`, `metadata.csv` và hai thư mục `Camera1`, `Camera2`. Dùng ảnh đánh số gốc theo `selectFrames` trong `scripts/prepare-upfall.js`. Cần đủ 55 cặp. Lệnh dưới tạo MP4 bằng FFmpeg, 50 ảnh mỗi góc cho mỗi cặp. Tệp thiếu hoặc lệch sẽ làm dừng đo, không tự đổi lần quay.

```sh
npm ci --ignore-scripts
npm run build
for set in double cadence unseen fitness; do
  node scripts/seat-samples.js "$set" || exit 1
done
for set in dev exercise squat prior new double cadence unseen fitness; do
  node scripts/report-seat.js "$set" || exit 1
done
node scripts/render-seat.js
```

- `double` phát lại 16 video S11–S12 ở cả hai góc, hoạt động 2, 5, 8 và 9. Chia đôi mốc trình chiếu, giải mã, thời lượng và mốc nhãn bằng `setts` và xử lý nhãn bên ngoài bộ phát hiện. Không mã hóa lại. Tệp còn 50 ảnh trong 5 giây. Phân tích 25 mẫu ở 5 mẫu/giây.
- `cadence` đo 16 tệp gốc ở 3, 5, 8 mẫu/giây. Nguồn MP4 chỉ có 5 FPS. `unseen` chỉ nhóm S13–S17. `new` là tên lịch sử của nhóm S6–S9 hiện chỉ dùng đo lại. `fitness` gồm năm video tập mới. Giữ 4 cảnh cũ ở `exercise` và nhóm tạo sinh ở `squat`.
- Chia lượt theo cú pháp `node scripts/seat-samples.js unseen 1 3` và chạy đủ các phần từ 1 đến 3. Bỏ qua tệp đã hoàn tất trong `runs/v11`. Lưu thư mục cũ sang nơi khác trước khi cần trích lại toàn bộ.
- Kết quả JSON có `baseline` cho 0.10, `seat` thêm nhóm ngã ngửa và ngã từ ghế, `rapid` chỉ thêm hạ nhanh, `current` bật cả hai. `strict` là trong nhãn, `timed` là mở rộng, `tp` là theo video. `short` chỉ tính nhãn liên tục tối đa một giây. `strictJoint` là giao hai góc trong nhãn. Chỉ các báo đang chờ của bộ lọc 0.10 được đếm ở `pending`.
- Bảng ngoại tuyến `dist/SafeVision-0.11-results.html` chứa số đếm, tách ba nhóm và ba cách chấm. Để đo tốc độ khi các lượt phân tích khác đã kết thúc, chạy `npm run benchmark -- data/external/up-s12-a5-c2.mp4 pose zoom knee` rồi thay `knee` bằng `seat`.

### Phân tích bổ sung sau phép đo chính

```sh
node scripts/audit-seat.js capture
node scripts/audit-seat.js report
```

Chạy ở 3 và 8 mẫu/giây trên cả hai góc của toàn bộ 12 ca từ ghế và năm ca có nhãn ngắn ở S2–S9, S13–S17. Dùng lại mốc 5 mẫu/giây đã đo. Tổng cộng 102 lượt theo video và nhịp. `coverage` dùng [định nghĩa vùng phải có sẵn](../scripts/audit-pose-region.js) để đếm mẫu trong khoảng nhãn. Vùng này chỉ dùng phân tích lỗi sau khi chấm, không phải đầu vào quyết định.

Để kiểm tra ảnh hưởng của hai mép ảnh, chạy thêm phép đối chứng dưới đây sau khi chấm xong.

```sh
node scripts/audit-seat-mask.js capture
node scripts/audit-seat-mask.js report
```

Chọn 12 người có đủ video ngã từ ghế và ngồi bình thường ở góc 2 trong ba nhóm trên, tổng cộng 24 video. Mỗi video được chạy qua ứng dụng ba lần tại 5 mẫu/giây. Giữ nguyên 50 ảnh đã giải mã của lượt đầu trong bộ nhớ, dùng lại lần lượt với dải xám rộng 45 trong 224 cột ở mép trái hoặc phải. Chỉ lưu mã và mốc báo vào `runs/v11/mask`. Có thể chia việc với `capture 1 3`, `capture 2 3` và `capture 3 3` trước khi chạy `report`. Dải che thay đổi cả tư thế lẫn vùng chuyển động nên không dùng để xác nhận danh tính. Ứng dụng mặc định luôn dùng toàn khung.

## Đo bản 0.12

[Đề cương](../experiments/v0.12-protocol.md) · [Kiến trúc](../docs/architecture.md)

Dùng Node.js 24, Chromium và FFmpeg như vòng trước. Sau khi có 459 đầu vào cùng quan sát tốc độ gốc của [0.11](#đo-bản-011), chạy `npm ci`, `npm run build` và các lệnh sau từ gốc dự án.

```sh
node scripts/people-samples.js
node scripts/report-people.js
node scripts/people-study.js capture 1
node scripts/people-study.js report 1
node scripts/people-study.js capture 2
node scripts/people-study.js report 2
```

- Bước đầu lấy bổ sung những tư thế trước đây chưa lưu, tại các mẫu có thể có nhiều người hoặc cần tìm cục bộ. Lệnh thứ hai chấm lại toàn bộ, có thể thêm tên nhóm như `prior new unseen`. Ba tên này lần lượt chỉ S2–S5, S6–S9, S13–S17. Cả ba đều đã dùng trước đó.
- `capture 1` phân tích trực tiếp 24 video góc 2 hoạt động 5 và 8 của S2–S6, S8–S9, S13–S17. `report 1` kiểm tra mốc báo với kết quả chấm lại ở bốn cấu hình. Sai một mốc sẽ dừng. Cả hai lần quay đều kiểm tra mốc, loại và mã quỹ đạo của bản đầy đủ với luồng phân tích trình duyệt.
- Trước `capture 2`, lấy Trial2 theo cùng nguồn UP-Fall và cách chọn ảnh như Trial1, thêm hoạt động 9 cho cùng 12 người. Đặt hai tệp `dataset.csv` và `metadata.csv` cùng hai thư mục `Camera1`, `Camera2` trong `data/upfall/SubjectN/ActivityA/Trial2/`. Dùng `pairInputs(N,A,2)` trong [paired-upfall.js](../scripts/paired-upfall.js) để lấy danh sách JPEG cần tải. Xem trường `missing` để biết cặp bị loại. Tệp mã hóa có hậu tố `-t2.mp4`.
- Có thể chia việc bằng hai tham số cuối, ví dụ `capture 2 1 3` chỉ chạy phần đầu trong ba phần. Các bước trích bỏ qua kết quả đã có trong `runs/v12`. Cất riêng thư mục cũ khi đổi mô hình hoặc nguồn.
- `baseline` là 0.11. Ba cấu hình còn lại giữ báo toàn cảnh của 0.11 và thêm một quỹ đạo có tìm cục bộ (`single`), hai quỹ đạo không tìm thêm (`fullFrame`) hoặc hai quỹ đạo có tìm thêm (`current`). Tìm lại của 0.7 vẫn hoạt động. Dùng `strict` cho báo trong nhãn gốc, `timed` cho cửa sổ mở rộng, `tp` cho video ngã có báo và `fp` cho sinh hoạt có báo. Hai báo cùng thời điểm chỉ tính một lần cho video. Xem thêm `simultaneous`.
- Đo lần lượt khi máy rảnh với `npm run benchmark -- data/external/up-s12-a5-c2.mp4 pose zoom seat`. Thay `seat` bằng `people` để bật 0.12. Lặp lại hai lệnh với `up-s4-a5-c2.mp4`.

### Kiểm tra vị trí độc lập với chấm thời gian

Tạo nhãn cục bộ trước khi xem dự đoán. Tại Trial1, lấy mọi mẫu trong nhãn của S4, S6, S14, S17 từ ghế góc 2. Tại Trial2, lấy 20%, 50%, 80% độ dài mỗi nhãn tính từ đầu nhãn, làm tròn về chỉ số 5 Hz gần nhất cho 12 người ở góc 2. Xem ảnh gốc 224 × 224. Đánh dấu hộp 40 × 48 quanh ước lượng giữa vai và hông người diễn, hộp thứ hai bao thân người ngồi cạnh. Có thể có người khác ở xa. Hai hộp không được chồng lên nhau.

Lưu `runs/v12/ref.json` và `runs/v12/ref2.json` dạng đối tượng. Mỗi khóa là mã video bỏ đuôi, giá trị là mảng theo thời gian. Mỗi phần tử có `i` (chỉ số từ 0), `actor` và `other` (mỗi hộp là bốn số pixel trái, trên, phải, dưới). Chạy `node scripts/audit-people.js 1` và `node scripts/audit-people.js 2`. Đếm trúng người diễn trước khi xét người bên cạnh nếu xét mọi quỹ đạo. `atAlert` chỉ xét báo có mã đúng tại mẫu đã đánh dấu. Không dùng nhãn vùng để phân tích video. Hộp riêng không phát hành nên người đánh dấu khác có thể cho số đếm khác.

Sau khi có cả hai tệp nhãn vùng, đủ 36 cặp Trial2 và kết quả các bước trên, chạy `node scripts/render-people.js` để tạo `dist/SafeVision-0.12-results.html`. Tệp chỉ chứa số đếm tổng hợp. Mở ngoại tuyến và chọn nhóm, cấu hình, cách tính thời điểm. Phần vị trí dùng hai tập mẫu cố định.

## Đo bản 0.13

Dựng ứng dụng và hoàn thành [bước 0.12](#đo-bản-012) trước. Giữ nguyên các quan sát của 531 đầu vào đã biết. Chuẩn bị Trial3 giống Trial2, dùng `pairInputs(N,A,3)` và thư mục `Trial3`. Khi đo, S13 hoạt động 8 thiếu metadata nên loại cả cặp. Không thay người. Tệp video mới có hậu tố `-t3.mp4`.

```sh
node scripts/report-recovery.js prior new unseen dev exercise squat fitness t2
node scripts/people-study.js capture 3
node scripts/report-recovery.js
node scripts/audit-recovery.js
node scripts/render-recovery.js
npm run benchmark -- data/external/up-s12-a5-c2.mp4 pose zoom people
npm run benchmark -- data/external/up-s12-a5-c2.mp4 pose zoom recovery
```

- Lệnh trích dùng nhánh 0.12 và lưu cả sự kiện gốc vào `runs/v12/direct`. Báo cáo chấm lại các cấu hình trên cùng tư thế và chuyển động. Lệnh sẽ dừng nếu mốc, loại hoặc mã báo đối chứng của lần 2 hoặc 3 lệch so với luồng trình duyệt. Tên nhóm `t2`, `t3` là hai lần quay sau. `baseline` là 0.12, `pickup` chỉ thêm kiểm tra đứng lại, `relink` chỉ thêm nối mã và xét ngã gián đoạn, `current` bật cả hai.
- Để thử mất tư thế, cần thêm nhãn vùng cục bộ. Từ `runs/v12/ref2.json`, giữ ba mốc mỗi video và bổ sung mọi mẫu từ 0 đến mốc cuối, sắp xếp theo chỉ số. Lưu thành `runs/v13/boxes.json` cùng định dạng. Ước lượng tâm vai–hông trên dải ảnh thu nhỏ 84 × 84 rồi quy về ảnh 224 × 224. Dùng hộp 40 × 48 cho người diễn, giữ vùng người ngồi cạnh. Có thể đánh dấu khác nhau giữa người chấm. Các hộp chỉ dùng trong thí nghiệm.
- Trước mốc `i`, bỏ mọi ứng viên có tâm trong hộp người diễn tại từng mẫu từ `i-k` đến `i-1`. Đối chiếu mã ở `i-k-1` và `i`. Theo thứ tự, bỏ lượt quá sớm, thiếu người duy nhất được bám rõ trước khoảng trống, không xóa được tư thế nào hoặc thiếu quan sát tại đích. Nếu có quan sát nhưng bộ bám không xuất đúng một người ở đích thì ghi thiếu. Mã cũ rơi vào hộp người bên cạnh được ghi riêng.
- Bảng `dist/SafeVision-0.13-results.html` tổng hợp 134, 36, 35 cặp theo từng lần quay và phép thử bỏ tư thế. Mở trực tiếp để đổi cấu hình, nhóm và cách chấm. Đo tốc độ thêm trên `up-s4-a5-c2.mp4`, chạy tuần tự khi máy rảnh.

Để thử che cả ảnh sau khi khóa luật, chạy `node scripts/audit-recovery-mask.js`. Ở bốn mẫu ngay trước mốc 80% của mỗi nhãn Trial2 góc 2, phủ dải x từ 68 đến 155 trên ảnh 224 × 224 bằng xám trước khi suy luận. Chỉ chấm nếu xác định được đúng một quỹ đạo người diễn trước khoảng trống và không thấy thân đó trong lúc che. Tính cả trường hợp không tìm thấy tư thế khi gỡ dải che.

Phép thăm dò bổ sung dùng `node scripts/audit-recovery-mask.js 0`, thay số cuối lần lượt bằng `1` và `2` cho mốc 20%, 50%, 80%. Mỗi mốc độc lập. Đếm riêng `suggested` khi gợi ý theo màu ở vị trí người diễn khớp mã trước che và `wrong` khi gợi ý sai ở hộp người diễn hoặc gợi ý mã của họ cho người khác. Không cộng số gợi ý vào số tự giữ mã.

## Đo bản 0.14

Dùng dữ liệu và kết quả trung gian của [0.13](#đo-bản-013). Các tệp dưới `runs/` và `data/external/` là dữ liệu cục bộ. Chuẩn bị thêm các cặp theo [đề cương](../experiments/v0.14-protocol.md) bằng cùng quy trình chọn ảnh gần mốc 0 đến 9,8 giây, cách 200 ms. Nhóm A gồm 12 người của lần 2, hoạt động 3 và 6. Nhóm B gồm S11 và S12 ở lần 2 và 3, hoạt động 5, 8 và 9. Mỗi lần quay cần cả hai góc, CSV, thông tin số khung và nhãn hợp lệ.

1. Chạy `npm run build`. Kiểm tra `node scripts/edge-study.js list` có 48, 12 và 12 video. Chạy `node scripts/edge-study.js capture` để dựng MP4 và lấy quan sát trong Chromium ngoại tuyến. Có thể chia thành ba tiến trình bằng cách thêm lần lượt `1 3`, `2 3`, `3 3`. Lệnh dùng lại kết quả có sẵn trong `runs/v12/direct`. Dùng thư mục dữ liệu sạch khi đổi cách trích hoặc phiên bản mô hình.
2. Từ `runs/v13/boxes.json`, thêm cho mỗi đoạn hai hộp sau mốc 80% vào `runs/v14/boxes.json`. Với mỗi ảnh gốc thu nhỏ còn 112 × 112, ước lượng tâm vai–hông rồi nhân đôi tọa độ và đặt hộp 40 × 48. Giữ vùng người ngồi cạnh. Mỗi hàng chứa `i`, `actor`, `other` như 0.13. Nhãn thủ công có sai số và chưa có người chấm thứ hai. Đánh dấu trước khi đối chiếu dự đoán ở hai mẫu này.
3. Với mỗi mốc, che dải giữa bốn mẫu ngay trước khi gỡ. Tái hiện quan sát 0.13 vào `runs/v14/mask` và chạy đầy đủ 0.14 vào `runs/v14/live`. Hai lượt đầu quá sớm được bỏ qua. Trong 34 lượt còn lại, loại thêm sáu lượt thiếu người duy nhất trước che theo đối chứng. Chấm cùng 28 lượt cho bốn cấu hình. Cờ `--verify` đối chiếu trực tiếp mã và tọa độ trước che cùng ba mẫu khi hiện lại với luồng 0.14.
4. Chấm dữ liệu đã biết trước. Chỉ mở nhóm còn lại sau khóa luật. Lệnh tạo bảng cần đủ sáu nhóm cặp và hai luồng che. Bảng chỉ chứa số đếm, mở ngoại tuyến bằng trình duyệt.

```bash
for mark in 0 1 2; do
  node scripts/edge-study.js mask "$mark"
  node scripts/edge-study.js live "$mark"
done
node scripts/audit-continuity.js --verify
node scripts/report-border.js
node scripts/report-border.js other later2 later3
node scripts/render-border.js
```

Trong phép chấm mã, `baseline` là 0.13, `crop` chỉ tìm thêm tư thế, `join` chỉ ghép mã và xét biên, `current` bật cả hai. Các mảng `seen` và `kept` đếm lần đầu thấy và lần đầu đúng mã theo bốn nhóm gồm ngay khi gỡ, sau 0,2 giây, sau 0,4 giây và vẫn chưa đạt. Gợi ý là số của 0.13. Với cảnh báo, tìm thêm tư thế không đổi thời điểm nên chỉ có hai luồng cần chấm. Dùng `npm run benchmark -- data/external/up-s12-a5-c2.mp4 pose zoom edge`, đổi `edge` thành `recovery` để so với 0.13 và lặp lại với S4. Đo từng lệnh khi máy rảnh.

### Kiểm tra bổ sung ở ba mẫu liên tiếp

Đây là phép thăm dò sau khi khóa, tách khỏi 28 lượt chính. Chọn thêm bốn video ngã từ ghế góc 2 của nhóm B. Dùng `referenceIndices` của `scripts/audit-people.js` ở các mốc 20%, 50% và 80%. Trước khi mở dự đoán, ước lượng tâm thân từ ảnh thu nhỏ 90 × 90, quy về 224 × 224 và đánh dấu cùng kích thước hộp như trên. Lưu `runs/v14/extra-boxes.json` từ mẫu 0 đến hai mẫu sau mốc cuối.

Chạy `node scripts/follow-continuity.js mask`, `node scripts/follow-continuity.js live` rồi `node scripts/follow-continuity.js`. Đọc riêng `development` và `extra`. Chỉ số `allThree` yêu cầu giữ đúng mã cả ba mẫu. `anySame` chỉ yêu cầu có lúc giữ đúng và `anySwitch` ghi nhận ít nhất một lần mã cũ chuyển sang vùng người ngồi cạnh. Các kết quả này không được cộng vào điểm chính.

## Đo bản 0.15

Chuẩn bị 673 đầu vào, các tệp `runs/v14/live` và dữ liệu đầu vào của [0.14](#đo-bản-014), gồm cả nhóm B dùng cho phép đo bổ sung. Cho nhóm giữ riêng, lấy A3 và A6 ở lần 3 của S2–S6, S8–S9, S13–S17 theo đúng cách ghép cặp trước đây. Dùng `dataset.csv`, `metadata.csv` và ảnh JPEG đồng bộ từ hai góc của từng lần. Lần đo này thiếu `metadata.csv` của S15 đi bộ, bỏ cả cặp. Không thay bằng dữ liệu lần 2.

```bash
npm run build
node scripts/descent-study.js list
node scripts/descent-study.js capture
node scripts/report-descent.js
node scripts/verify-descent.js
node scripts/follow-continuity.js
```

- `list` đếm số clip và mẫu cần tìm thêm. `capture` chỉ mở đúng các mẫu đó và lưu kết quả trong `runs/v15/extra`. Phép chấm dừng nếu yêu cầu tìm lại không khớp với tệp cục bộ. Dùng thư mục kết quả mới khi đổi mô hình, đầu vào hoặc cách tìm. Thư mục này chứa đặc trưng riêng.
- `baseline` là mốc 0.14, cũng là mốc khi chỉ tìm thêm tư thế. `timing` chỉ xác nhận với tư thế có sẵn. `current` gồm cả hai bước. Đọc `changes` để xem toàn bộ mốc trước và sau ở các ca có thêm báo. So với `current` của `scripts/report-border.js` trên từng nhóm cũ.
- `verify-descent.js` chạy lại ảnh che qua Chromium với 0.15 và lưu ở `runs/v15/live`. Đối chiếu từng mẫu với 0.14 về tư thế, mã, người ưu tiên và gợi ý màu. Khi khớp, dùng lại phép chấm mã của `follow-continuity.js`. Số cảnh báo bổ sung khi che phải ghi riêng, không trộn với kết quả trên video gốc.

Sau khóa, chạy lần lượt các lệnh dưới đây. `third` chỉ nhóm giữ riêng, không gộp lần 3 đã dùng ở 0.13. Có thể thêm `1 3`, `2 3`, `3 3` sau `third` ở lệnh đầu để chia công việc.

```bash
node scripts/edge-study.js third
node scripts/descent-study.js capture third
node scripts/report-descent.js third
node scripts/render-descent.js
npm run benchmark -- data/external/up-s12-a5-c2.mp4 pose zoom edge
npm run benchmark -- data/external/up-s12-a5-c2.mp4 pose zoom axis
```

Đo tuần tự khi máy rảnh, lặp hai lệnh cuối với `up-s4-a5-c2.mp4`. Tệp `dist/SafeVision-0.15-results.html` chỉ chứa số liệu tổng hợp và ba mốc kiểm tra. Mở trực tiếp hoặc dùng đường dẫn `/results` sau khi khởi động lại máy chủ xem thử. Bảng yêu cầu đủ các nhóm của lần đo đã công bố.

Chạy thêm `node scripts/check-review.js` để đối chiếu phần trình bày được bổ sung sau phép đo. Mỗi nhóm in lần lượt tên nhóm, số đầu vào, số sự kiện ngã gốc, số lần gộp và số ghi chú yêu cầu xem lại. Số sự kiện gốc có thể khác số mốc vì phép chấm chỉ tính một lần ở cùng thời điểm. Trên bộ đã công bố chỉ `third` thay đổi, gộp một lần và thêm một ghi chú. Chạy `report-descent.js` độc lập để tái lập kết quả chưa gộp.

## Đo bản 0.16

Giữ các đầu vào [0.15](#đo-bản-015), kể cả nhóm `third`. Cần FFmpeg và FFprobe. Chuẩn bị hai lần quay 2 và 3 của S1, S7, S10, S11 và S12, cả A3 và A6 tại cùng phiên bản UP-Fall. Kiểm tra hai CSV và ảnh của cả hai góc trước khi nhận một cặp. Khi đo, hai lần đi bộ của S7 thiếu `metadata.csv`, còn 18 cặp. Lưu ý `margin` là tên nhóm giữ riêng trong lệnh nghiên cứu và tên chế độ 0.16 trong lệnh đo tốc độ.

```sh
npm run check
node scripts/check-separation.js
node scripts/report-margin.js
node scripts/verify-descent.js margin
node scripts/edge-study.js margin
node scripts/descent-study.js capture margin
node scripts/report-margin.js margin
node scripts/render-margin.js
node scripts/pair-stress.js
```

- Lệnh báo cáo đầu dùng 719 đầu vào đã biết. Lệnh báo cáo có `margin` chỉ dùng 36 video giữ riêng. Mỗi tệp kết quả tách `baseline` (0.15), `walk` (chỉ lọc đi sát mép), `separate` (chỉ tách theo người), `current` (đầy đủ). Trung gian dùng lại các quan sát đã trích và kiểm tra mốc báo gốc. Dùng thư mục kết quả mới khi thay đổi dữ liệu hoặc mô hình.
- `signals` đếm từng sự kiện nghi ngã, kể cả hai mã cùng mốc. `cards` là số thẻ sau gộp. `groups` dùng các thời điểm khác nhau để so với các bản trước. `changes` ghi ca thay đổi, mốc giữ lại và thời điểm loại. Tách theo lần quay khi ghép hai góc. Khi tái lập, kiểm tra đủ nhóm và lý do thiếu, không so sánh chỉ bằng tỷ lệ.
- `verify-descent.js margin` dùng mốc che và tệp của 0.15, lưu riêng ở `runs/v16/live`. Lệnh so trực tiếp tư thế, mã, người ưu tiên, gợi ý và các báo ngã. `render-margin.js` tạo bảng tổng hợp ngoại tuyến `dist/SafeVision-0.16-results.html` có thể mở tại `/results` sau khi khởi động lại máy chủ.
- `check-separation.js` tạo 48 chuỗi đầu vào không chứa ảnh. `pair-stress.js` là phép thử bổ sung sau khóa. Dùng ngã ngửa góc 1 của năm người trong nhóm giữ riêng, ghép ngang hai video ở hai lần quay khác nhau, không dịch thời gian. Tệp ghép nằm trong thư mục tạm và bị xóa khi kết thúc. Mỗi nửa được chấm bằng mã của người đang thấy và nhãn thời gian riêng. Không gán báo toàn cảnh cho một người bằng thứ tự xuất hiện.
- Chạy `npm run benchmark -- data/external/up-s12-a5-c2.mp4 pose zoom axis`, sau đó đổi `axis` thành `margin`. Lặp với `up-s4-a5-c2.mp4` theo thứ tự ngược lại. Không chạy đồng thời khi đo.

Để chẩn đoán cảnh ghép, chạy `node scripts/pair-stress.js coverage`. Có thể thêm `1 3`, `2 3`, `3 3` để chia thành ba phần. So `current` với lần chạy không thêm tham số cho từng cặp. Sau mỗi quyết định, đo lại tư thế trên toàn ảnh 448 × 224 và trên hai ô 224 × 224, cùng ngưỡng. `raw` và `tiles` đếm số mẫu có tâm thân ở cả hai nửa hoặc tìm thấy thân trên cả hai ô. `all` đếm mẫu có ứng viên ở cả hai nửa sau tìm bổ sung. `visible` yêu cầu mã đang thấy ở cả hai nửa, `tracked` chỉ cần hai mã bất kỳ, `none` là không thấy mã. Không cấp các tư thế đo thêm cho thuật toán. Hai thân có thể thuộc người bên cạnh nên chỉ dùng phép đo này để chẩn đoán.
