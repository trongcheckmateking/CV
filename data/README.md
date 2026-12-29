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
