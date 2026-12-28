# Kiến trúc SafeVision

[Trang chính](../README.md) · [Thực nghiệm](research.md) · [Lộ trình](roadmap.md)

## Luồng chạy phiên bản 0.2

```mermaid
flowchart TD
  U["Người xem chọn tệp và vùng đồ vật"] --> UI["Giao diện trong trình duyệt"]
  UI --> V["Đọc video, lấy mẫu ở 3, 5 hoặc 8 FPS"]
  V --> C["Canvas gốc không vẽ chú thích"]
  C --> M["MediaPipe Pose Lite trên CPU"]
  C --> R["Mẫu RGBA của vùng 64 × 64"]
  C --> Y["YOLOX-Nano qua ONNX Runtime Web"]
  Y --> B["ByteTrack riêng theo loại đồ vật"]
  B --> D["Xác nhận vật di chuyển"]
  D --> E
  M --> F["Quy tắc té ngã"]
  M --> O["Kiểm tra người che vùng"]
  R --> Z["Quy tắc thay đổi vùng"]
  O --> Z
  F --> E["Danh sách sự kiện trong RAM"]
  Z --> E
  E --> P["Phát lại từ trước sự kiện 3 giây"]
  P --> L["Đánh giá thủ công và xuất CSV"]
```

Tư thế, theo dõi đồ vật và đo thay đổi vùng có thể bật độc lập. Bỏ chọn tư thế sẽ bỏ cả bước kiểm tra khớp người che vùng. Không vẽ ô thì không tính thay đổi vùng. Máy không có WebGL 2 vẫn có thể thử riêng nhánh đồ vật nếu trình duyệt giải mã được video.

## Phân chia trách nhiệm

| Thành phần | Đầu vào | Đầu ra và giới hạn |
|---|---|---|
| `src/ui/main.js` | Thao tác chuột, tệp, tùy chọn | Điều khiển chỉ một phiên, hiển thị ảnh chú thích, hủy, xem lại, lưu CSV |
| `src/browser/video.js` | Phần tử video và thời gian đích | Chờ giải mã xong sau mỗi lần tua, báo lỗi sau 12 giây |
| `src/browser/pose.js` | Tài nguyên đã nén trong HTML | Mô hình khởi tạo khi cần, dùng lại trong tab. Chế độ IMAGE, tối đa một người |
| `src/browser/yolox.js` và `src/core/yolox.js` | Ảnh BGR 416 × 416 và mô hình ONNX | Hộp người và vật theo tọa độ chuẩn hóa, loại bớt hộp trùng |
| `src/core/tracking.js` | Hộp theo từng mẫu, nhịp lấy mẫu và vùng tùy chọn | Mã theo dõi trong phiên, vị trí tham chiếu và sự kiện di chuyển |
| `src/browser/benchmark.js` và `src/core/performance.js` | Đoạn đầu video, cấu hình và số đo từng mẫu | Chín lượt sau khởi động, trung vị và thời gian chậm nhất |
| `src/browser/analyze.js` | Video và cấu hình phiên | Lấy từng mẫu theo thời gian của video, tôn trọng tỷ lệ khung, giới hạn 896 × 768, không giữ mọi ảnh |
| `src/core/session.js` | Thời gian, điểm khớp, RGBA, hộp nhận diện | Tạo mới mỗi lần chạy, giữ trạng thái theo phiên và hợp nhất kết quả |
| `src/core/fall.js` | Vai, hông, tỷ lệ khung và lịch sử | Tạo sự kiện nghi ngã sau khi xác nhận tư thế hạ thấp |
| `src/core/zone.js` | Vùng mẫu, vùng hiện tại, điểm khớp | Đếm tỷ lệ thay đổi và điều kiện che khuất |
| `src/core/csv.js` | Sự kiện do người xem đánh giá và cấu hình khi chạy | Chuỗi CSV, không nhúng tên tệp hoặc dữ liệu ảnh |

`core` không truy cập DOM, camera hay mạng. Cùng một chuỗi quan sát có thể chạy lại bằng Node.js. Chỉ `browser` cần biết phương thức giải mã và mô hình. `ui` quyết định cách trình bày và ghi kết quả.

## Hợp đồng cho mỗi phiên

```js
import { AnalysisSession } from './src/core/session.js';

const session = new AnalysisSession({
  pose: true,
  category: 'all',
  rate: 5,
  zone: { x: 0.1, y: 0.3, w: 0.2, h: 0.25 },
  aspect: 16 / 9,
});

// Ví dụ mẫu đầu khi mô hình chưa thấy người.
const frame = session.push(0, null, new Uint8ClampedArray(64 * 64 * 4), []);
console.log(frame.events);
```

- `seconds` tăng nghiêm ngặt, tính từ đầu video. Xử lý chậm không làm thay đổi ngưỡng thời gian.
- `points` là mảng điểm khớp MediaPipe hoặc `null`. Tọa độ x và y chia theo chiều rộng và chiều cao. Vùng chọn có cùng quy ước, gốc ở góc trên trái.
- `rgba` có bốn kênh cho mỗi điểm, cùng kích thước suốt phiên. Mẫu đầu được sao chép để tránh thay đổi dữ liệu tham chiếu.
- `detections` chứa các hộp `{ x, y, w, h, id, confidence }`. `id` là chỉ số lớp COCO tính từ 0, `track` là mã vệt theo từng lớp trong phiên. Dùng `category: null` để tắt, `'all'` để chọn tám loại, hoặc chuỗi mã lớp như `'63'` để chỉ theo dõi laptop.
- Mỗi mẫu trả `{ events, score, hasBody, changed, objects, armed }`. Một mẫu có thể sinh nhiều sự kiện. `armed` đếm tổng số vệt đã đủ điều kiện theo dõi từ đầu phiên. `score` là tỷ lệ điểm ảnh đổi màu, không phải xác suất trộm.
- Sự kiện chứa `kind`, `start`, `at` và `detail`. `start` là lúc điều kiện bắt đầu đúng, `at` là lúc xác nhận. Sự kiện ngã có thêm `mode`. Sự kiện di chuyển ghi `item` và `personNear`. Với `review`, `at` là thời điểm hết video. Giao diện bổ sung `label` sau khi người dùng xem lại.

## Quy tắc phát hiện

### Nghi té ngã

Tính tâm vai từ điểm 11 và 12, tâm hông từ 23 và 24. Nếu một bên bị che, dùng bên còn lại khi độ hiển thị đạt 0,45. Chuẩn hóa độ dài theo chiều cao ảnh, hiệu chỉnh trục ngang bằng tỷ lệ khung. Bỏ qua thân dài dưới 5,5% chiều cao ảnh.

1. Ghi nhận tư thế gần thẳng khi tỷ lệ độ cao có dấu trên chiều dài thân đạt ít nhất 0,82. Chỉ giữ lịch sử 1,6 giây.
2. Tạo ứng viên khi thân gần ngang và tâm thân hạ hơn 0,52 lần chiều dài thân ban đầu. Một nhánh khác tìm chuyển động hạ mạnh trong một giây vượt cả 30% chiều cao ảnh và một chiều dài thân.
3. Cần thấy thân vẫn ở thấp sau ít nhất 0,6 giây. Nhánh nghiêng yêu cầu mức hạ đạt 0,85 lần độ dài thân tham chiếu. Sau khi đạt mốc này, mức hạ cần duy trì từ 0,65 trở lên để chịu được dao động nhỏ. Dùng `new FallRule({ hysteresis: false })` để chạy lại cách xác nhận của 0.1. Nhánh hạ mạnh dùng ngưỡng lớn hơn giữa 23% chiều cao ảnh và 0,9 lần chiều dài thân. Cho phép góc khớp thay đổi sau khi ngã. Mất dấu không tự sinh sự kiện.
4. Ngăn lặp đến khi thấy tư thế thẳng trở lại. Khoảng mất dấu quá 0,55 giây xóa lịch sử. Khi đang xác nhận, cho phép tối đa 0,85 giây.
5. Khi phân tích hết tệp, `analyze` gọi `FallRule.finish` ở mẫu cuối. Ứng viên đã hạ sâu còn chờ xác nhận sinh mục `review`. Mục này được xuất CSV và loại khỏi bộ đếm ngã.

### Theo dõi đồ vật

1. Thu nhỏ ảnh giữ đúng tỷ lệ và ghép vào góc trên trái của ảnh 416 × 416, đệm màu 114. Gửi ba mặt phẳng BGR kiểu float32 trong khoảng 0–255 cho YOLOX-Nano. Giải mã 3.549 dự đoán, giữ người và tám loại vật có điểm từ 0,10. Loại hộp trùng cùng loại khi IoU lớn hơn 0,45.
2. Cập nhật ByteTrack riêng cho từng loại vật, kể cả khi mẫu mới không thấy vật. Chỉ tạo tham chiếu từ vật có điểm ít nhất 0,35 trong ba giây đầu và có tâm nằm trong vùng nếu đã chọn. Vật phải ổn định ít nhất 0,6 giây.
3. Tính quãng lệch tâm theo hai trục bằng cách chia độ lệch cho chiều rộng và chiều cao tham chiếu tương ứng, mỗi mẫu số tối thiểu 0,06 theo tỷ lệ ảnh. Lấy độ dài Euclid của hai giá trị. Khi thiết lập tham chiếu, độ lệch tối đa là 0,25. Ngưỡng dịch chuyển là 0,65.
4. Khi đã theo dõi ổn định, yêu cầu vật lệch đủ xa trong ít nhất 0,6 giây và tâm ra khỏi vùng nếu có khoanh. Khoảng trống quá 1,5 chu kỳ lấy mẫu làm đếm lại thời gian. Điểm xác nhận tối thiểu là 0,30. Mỗi vệt chỉ báo một lần. Nếu vật bị che rồi ra khỏi hình, hệ thống có thể bỏ sót.
5. Ghi thêm dấu hiệu người ở gần khi có hộp người đủ điểm trong hai giây gần nhất và khoảng cách giữa hai hộp nhỏ hơn 6% chiều rộng và 8% chiều cao ảnh theo hai trục. Đây chỉ là khoảng cách trên ảnh. Không suy ra tương tác, danh tính hay quyền sở hữu.

### Thay đổi vùng đồ vật

Mỗi điểm được tính là thay đổi nếu tổng độ lệch tuyệt đối ba kênh màu vượt 132. Đánh dấu khi ít nhất 35% điểm thay đổi liên tục hai giây. Nếu khớp hay đường nối chi đi qua vùng, tạm xóa bộ đếm để giảm báo nhầm do che khuất. Sau một cảnh báo, phải thấy vùng gần trở lại trạng thái ban đầu trong một giây mới cho phép cảnh báo tiếp.

Camera rung, đổi ánh sáng, dịch chuyển vật hợp lệ, vật có màu giống nền và người đứng che lâu đều là ca khó. Ứng dụng không xác định quyền sở hữu.

## Đóng gói và vòng đời dữ liệu

`scripts/build.js` lấy mô hình đã cố định phiên bản, kiểm SHA-256, dùng esbuild gom mã ứng dụng và nén tài nguyên vào HTML. Khi chạy, video được mở bằng URL nội bộ của trình duyệt. Đổi video giải phóng URL cũ. Trình duyệt giữ sự kiện và hộp theo dõi để phát lại trong tab. Bộ nhớ cho các hộp tăng theo thời lượng video và số vật. Chỉ ghi CSV hoặc JSON khi người dùng chủ động tải. Xem [cách đo hiệu năng](../experiments/benchmark-v02.md).

Dùng `npm run check` sau khi thay đổi mã. Kiểm thử trình duyệt tắt mạng, phát hiện mọi yêu cầu HTTP ngoài dự kiến và xác minh tệp CSV.
