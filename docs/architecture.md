# Kiến trúc SafeVision

[Trang chính](../README.md) · [Thực nghiệm](research.md) · [Lộ trình](roadmap.md)

## Luồng chạy phiên bản 0.1

```mermaid
flowchart TD
  U["Người xem chọn tệp và vùng đồ vật"] --> UI["Giao diện trong trình duyệt"]
  UI --> V["Đọc video, lấy mẫu ở 3, 5 hoặc 8 FPS"]
  V --> C["Canvas gốc không vẽ chú thích"]
  C --> M["MediaPipe Pose Lite trên CPU"]
  C --> R["Mẫu RGBA của vùng 64 × 64"]
  M --> F["Quy tắc té ngã"]
  M --> O["Kiểm tra người che vùng"]
  R --> Z["Quy tắc thay đổi vùng"]
  O --> Z
  F --> E["Danh sách sự kiện trong RAM"]
  Z --> E
  E --> P["Phát lại từ trước sự kiện 3 giây"]
  P --> L["Đánh giá thủ công và xuất CSV"]
```

Hai nhánh có thể chạy độc lập. Bỏ chọn tư thế sẽ bỏ cả bước kiểm tra khớp người che vùng. Không vẽ ô thì không tính thay đổi vùng. Máy không có WebGL 2 vẫn có thể thử riêng nhánh đồ vật nếu trình duyệt giải mã được video.

## Phân chia trách nhiệm

| Thành phần | Đầu vào | Đầu ra và giới hạn |
|---|---|---|
| `src/ui/main.js` | Thao tác chuột, tệp, tùy chọn | Điều khiển chỉ một phiên, hiển thị ảnh chú thích, hủy, xem lại, lưu CSV |
| `src/browser/video.js` | Phần tử video và thời gian đích | Chờ giải mã xong sau mỗi lần tua, báo lỗi sau 12 giây |
| `src/browser/pose.js` | Tài nguyên đã nén trong HTML | Mô hình khởi tạo khi cần, dùng lại trong tab. Chế độ IMAGE, tối đa một người |
| `src/browser/analyze.js` | Video và cấu hình phiên | Lấy từng mẫu theo thời gian của video, tôn trọng tỷ lệ khung, giới hạn 896 × 768, không giữ mọi ảnh |
| `src/core/session.js` | Thời gian, điểm khớp, RGBA | Tạo mới mỗi lần chạy, giữ trạng thái theo phiên và hợp nhất kết quả |
| `src/core/fall.js` | Vai, hông, tỷ lệ khung và lịch sử | Tạo sự kiện nghi ngã sau khi xác nhận tư thế hạ thấp |
| `src/core/zone.js` | Vùng mẫu, vùng hiện tại, điểm khớp | Đếm tỷ lệ thay đổi và điều kiện che khuất |
| `src/core/csv.js` | Sự kiện do người xem đánh giá và cấu hình khi chạy | Chuỗi CSV, không nhúng tên tệp hoặc dữ liệu ảnh |

`core` không truy cập DOM, camera hay mạng. Cùng một chuỗi quan sát có thể chạy lại bằng Node.js. Chỉ `browser` cần biết phương thức giải mã và mô hình. `ui` quyết định cách trình bày và ghi kết quả.

## Hợp đồng cho mỗi phiên

```js
import { AnalysisSession } from './src/core/session.js';

const session = new AnalysisSession({
  pose: true,
  zone: { x: 0.1, y: 0.3, w: 0.2, h: 0.25 },
  aspect: 16 / 9,
});

// Ví dụ mẫu đầu khi mô hình chưa thấy người.
const frame = session.push(0, null, new Uint8ClampedArray(64 * 64 * 4));
console.log(frame.events);
```

- `seconds` tăng nghiêm ngặt, tính từ đầu video. Xử lý chậm không làm thay đổi ngưỡng thời gian.
- `points` là mảng điểm khớp MediaPipe hoặc `null`. Tọa độ x và y chia theo chiều rộng và chiều cao. Vùng chọn có cùng quy ước, gốc ở góc trên trái.
- `rgba` có bốn kênh cho mỗi điểm, cùng kích thước suốt phiên. Mẫu đầu được sao chép để tránh thay đổi dữ liệu tham chiếu.
- Mỗi mẫu trả `{ events, score, hasBody, changed }`. Một mẫu có thể sinh hai sự kiện. `score` là tỷ lệ điểm ảnh đổi màu, không phải xác suất trộm.
- Sự kiện chứa `kind`, `start`, `at` và `detail`. `start` là lúc điều kiện bắt đầu đúng, `at` là lúc xác nhận. Sự kiện ngã có thêm `mode`. Giao diện bổ sung `label` sau khi người dùng xem lại.

## Quy tắc phát hiện

### Nghi té ngã

Tính tâm vai từ điểm 11 và 12, tâm hông từ 23 và 24. Nếu một bên bị che, dùng bên còn lại khi độ hiển thị đạt 0,45. Chuẩn hóa độ dài theo chiều cao ảnh, hiệu chỉnh trục ngang bằng tỷ lệ khung. Bỏ qua thân dài dưới 5,5% chiều cao ảnh.

1. Ghi nhận tư thế gần thẳng khi tỷ lệ độ cao có dấu trên chiều dài thân đạt ít nhất 0,82. Chỉ giữ lịch sử 1,6 giây.
2. Tạo ứng viên khi thân gần ngang và tâm thân hạ hơn 0,52 lần chiều dài thân ban đầu. Một nhánh khác tìm chuyển động hạ mạnh trong một giây vượt cả 30% chiều cao ảnh và một chiều dài thân.
3. Cần thấy thân vẫn ở thấp sau ít nhất 0,6 giây. Nhánh nghiêng đòi hỏi mức hạ ít nhất 0,85 lần độ dài thân ở các mẫu xác nhận. Nhánh hạ mạnh dùng ngưỡng lớn hơn giữa 23% chiều cao ảnh và 0,9 lần chiều dài thân. Cho phép góc khớp thay đổi sau khi ngã. Mất dấu không tự sinh sự kiện.
4. Ngăn lặp đến khi thấy tư thế thẳng trở lại. Khoảng mất dấu quá 0,55 giây xóa lịch sử. Khi đang xác nhận, cho phép tối đa 0,85 giây.

### Thay đổi vùng đồ vật

Mỗi điểm được tính là thay đổi nếu tổng độ lệch tuyệt đối ba kênh màu vượt 132. Đánh dấu khi ít nhất 35% điểm thay đổi liên tục hai giây. Nếu khớp hay đường nối chi đi qua vùng, tạm xóa bộ đếm để giảm báo nhầm do che khuất. Sau một cảnh báo, phải thấy vùng gần trở lại trạng thái ban đầu trong một giây mới cho phép cảnh báo tiếp.

Camera rung, đổi ánh sáng, dịch chuyển vật hợp lệ, vật có màu giống nền và người đứng che lâu đều là ca khó. Ứng dụng không xác định quyền sở hữu.

## Đóng gói và vòng đời dữ liệu

`scripts/build.js` lấy mô hình đã cố định phiên bản, kiểm SHA-256, dùng esbuild gom mã ứng dụng và nén tài nguyên vào HTML. Khi chạy, video được mở bằng URL nội bộ của trình duyệt. Đổi video giải phóng URL cũ. Trình duyệt giữ danh sách sự kiện trong tab. Chỉ ghi CSV khi người dùng chủ động tải.

Dùng `npm run check` sau khi thay đổi mã. Kiểm thử trình duyệt tắt mạng, phát hiện mọi yêu cầu HTTP ngoài dự kiến và xác minh tệp CSV.
