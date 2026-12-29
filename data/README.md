# Quản lý dữ liệu

Chỉ tài liệu này thuộc Git trong thư mục `data/`. Các tệp trong `data/`, `runs/` và `private/` được bỏ qua. Không dùng `git add -f` để đưa ảnh, bản ghi, thông tin đăng nhập hoặc đường dẫn RTSP lên kho mã.

## Bố trí cục bộ

```text
data/
  urfd/                   MP4 gốc từ UR Fall Detection Dataset
  mcf/                    chute01-cam1.mp4 đến chute24-cam6.mp4, sáu góc Montréal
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
