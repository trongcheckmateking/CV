# Kiến trúc SafeVision

[Trang chính](../README.md) · [Thực nghiệm](research.md) · [Lộ trình](roadmap.md)

## Luồng chạy phiên bản 0.12

```mermaid
flowchart TD
  U["Người xem chọn tệp và vùng đồ vật"] --> UI["Giao diện trong trình duyệt"]
  UI --> V["Đọc video, lấy mẫu ở 3, 5 hoặc 8 FPS"]
  V --> C["Canvas gốc không vẽ chú thích"]
  C --> Poses["MediaPipe Pose Lite trên CPU"]
  Poses --> M["Một tư thế hoặc chọn một quỹ đạo trong tối đa ba tư thế"]
  T --> M
  C --> T["Chênh lệch hai ảnh 96 × 72"]
  T --> W["Tìm lại tư thế ở xa khi bật tùy chọn"]
  W --> F
  T --> F
  C --> S["So với ảnh đầu, giữ tối đa hai vùng lớn nhất"]
  S --> L["Góc xa · xét dịch ngang, ngã chéo và độ ngắn của thân trên ảnh"]
  F --> L
  C --> R["Mẫu RGBA của vùng 64 × 64"]
  C --> Y["YOLOX-Nano qua ONNX Runtime Web"]
  Y --> B["ByteTrack riêng theo loại đồ vật"]
  B --> D["Xác nhận vật di chuyển"]
  D --> E
  M --> F["Kết hợp tư thế và chuyển động trong FallDetector"]
  M --> V2["Chạy song song quy tắc 0.2 để so sánh"]
  M --> O["Kiểm tra người che vùng"]
  R --> Z["Quy tắc thay đổi vùng"]
  O --> Z
  L -->|Đối chứng đến 0.7| E["Danh sách sự kiện trong RAM"]
  L --> H["0.8 · Hạ thân gần gối và kiểm tra đứng lại"]
  M --> H
  H -->|Dừng ở 0.8| E
  H --> A9["0.9 · Hạ sâu theo đường chéo và kiểm tra ngồi xổm"]
  M --> A9
  A9 -->|Dừng ở 0.9| E
  A9 --> A10["0.10 · Hạ thân khi khuất chân và kiểm tra ngồi xổm"]
  A10 -->|Dừng ở 0.10| E
  A10 --> A11["0.11 · Ngã từ ghế và ngã nhanh"]
  M --> A11
  A11 -->|Tắt bám hai người| E
  A11 --> A12["0.12 · Hợp nhất báo theo quỹ đạo và toàn cảnh"]
  Poses --> K["Ghép hai người, giữ lịch sử riêng"]
  T --> K
  S --> K
  W --> K
  K --> A12
  A12 --> E
  A10 -->|Mốc đã lọc| P
  A9 -->|Mốc hủy khi đứng lại| P
  F -->|Tắt tìm xa| E
  Z --> E
  E --> P["Phát lại từ trước sự kiện 3 giây"]
  V2 --> P
  F -->|Mốc 0.3 để so sánh| P
  L -->|Mốc 0.4 để so sánh| P
  P --> Q["Đánh giá thủ công và xuất CSV"]
```

Tư thế, theo dõi đồ vật và đo thay đổi vùng có thể bật độc lập. Bỏ chọn tư thế sẽ bỏ cả bước kiểm tra khớp người che vùng. Không vẽ ô thì không tính thay đổi vùng. Máy không có WebGL 2 vẫn có thể thử riêng nhánh đồ vật nếu trình duyệt giải mã được video.

## Bám người trong bản 0.6

`useFocus` bật sẵn ở giao diện, tắt mặc định trong API phân tích để các thí nghiệm lịch sử vẫn chạy đúng. Mỗi lượt tạo một `PoseFocus` riêng. Cấu hình dùng tối đa ba tư thế trên cùng ảnh. Không nhận dạng khuôn mặt hoặc lưu danh tính. Mỗi mẫu chỉ có một bộ điểm được đưa vào phát hiện ngã. Chế độ này dùng thêm CPU. Khi tắt, mô hình trở về tối đa một tư thế. Bảng so sánh lịch sử chỉ hiện đủ các phiên bản cũ trong chế độ một tư thế.

1. [Chọn người](../src/core/focus.js) theo độ dài chiếu từ vai đến gối và vị trí chuyển động lúc bắt đầu có nhiều người. Các trục tọa độ đều tính theo chiều cao khung hình. Sau đó dự đoán vị trí ngắn hạn từ vận tốc và chọn theo khoảng cách, kích thước thân và chuyển động. Bỏ mẫu khó phân biệt, tránh nhảy sang người đã nhìn thấy ở xa. Thời gian mất dấu quá 1,6 giây hoặc chuyển người làm khởi tạo lại bộ phát hiện ngã. Bộ theo dõi vật và nền vùng đồ không bị xóa.
2. Nếu có nhiều tư thế rồi mất người đang bám, [vùng cắt](../src/browser/recover.js) chỉ được dùng khi bật tìm xa và có chuỗi chuyển động gần vị trí đã thấy. Cho phép dùng lại tâm chuyển động tối đa 0,6 giây. Kiểm tra lại điểm thân sau khi chiếu về toàn ảnh. Mỗi ảnh cắt chỉ bổ sung quan sát cho cùng thời điểm. Không điền các khớp dự đoán vào chỗ trống.
3. [Quy tắc sau khi mất dấu](../src/core/inversion.js) chỉ chạy trên nhánh tìm xa khi đã thấy nhiều người. Cần tư thế đứng ban đầu, khoảng mất tư thế toàn ảnh, chuyển động hạ nhanh và tư thế đảo chiều ổn định trên ảnh toàn cảnh. Tất cả đi qua cùng bộ chặn cảnh báo lặp. Khi đổi người, không nối lịch sử của hai quỹ đạo.

Vị trí người khác chỉ tồn tại trong phiên. CSV ghi cờ `bam_mot_nguoi`, JSON đo tốc độ ghi `focus`. Số lần khởi tạo lại không phải số lần chuyển nhầm người. Bài đo vị trí dùng vùng thân được đánh dấu riêng sau khi tách dữ liệu thử nghiệm khỏi mã ứng dụng.

## Tìm lại khi mất dấu ở bản 0.7

**Điều kiện hoạt động.** Chế độ này cần bật tìm người ở xa và bám người. Trong thư viện, truyền `reacquire: false` để tái lập đúng 0.6. Các lệnh lịch sử của `compare-focus.js` luôn tắt bước mới. Khi lần đầu gặp nhiều người và không có chuyển động rõ, ứng viên sau chỉ thay ứng viên đầu nếu điểm tư thế vượt hơn 8% chiều dài thân lớn hơn. Mục đích là giảm nguy cơ chuyển sang tư thế phụ khi hai điểm gần bằng nhau.

**Chọn vùng.** [Bộ tìm vùng](../src/core/reacquire.js) chỉ chạy sau khi đã thấy hai thân tách biệt. Từ chối trường hợp hòa điểm, quá hạn, chưa từng có mục tiêu hoặc gần thân đối thủ. Trong lúc mất dấu, giữ chuỗi chuyển động gần quan sát cuối. Dùng vùng khác nền gần chuỗi này, ưu tiên vùng còn đứng yên cạnh hai quan sát vừa khớp khi chuyển động mới đã lệch xa. Dùng tọa độ tính theo chiều cao ảnh. Không dùng vùng ghế, màu áo, ID hoặc vùng chấm điểm.

**Kiểm tra tư thế.** Khi ảnh toàn cảnh và tìm xa thông thường đều thất bại, [bộ đọc ảnh cắt](../src/browser/reacquire.js) mới nạp thêm một phiên bản của cùng mô hình Pose Lite cho một người. Ngưỡng tìm và hiện diện trên ảnh cắt là 0,18 và 0,32. Ảnh toàn cảnh vẫn là 0,45 và 0,45. Thử lần lượt cạnh 56% cạnh ngắn, cùng ảnh xoay −90°, cạnh 72% rồi cạnh 56% xoay +90°. Dừng ngay khi tìm thấy tư thế hợp lệ. Chiếu ngược về tọa độ gốc, dùng cùng điều kiện thấy vai và hông ở mức 0,45, chiều dài thân tối thiểu 0,055. Loại trục thân vượt khung, kích thước không hợp lý, tâm quá xa và tư thế gần người vừa bị loại. Dùng chung bước kiểm tra người cạnh bên cho ảnh cắt theo chuyển động của 0.6.

**Giữ quỹ đạo.** Ảnh cắt cung cấp tối đa một tư thế thật ở mỗi mốc. Quan sát đó đi qua nhánh `recovered`, không thay điểm toàn ảnh. Một lần tìm lại không làm đổi vận tốc hoặc vị trí tham chiếu toàn cảnh. Khi quan sát toàn cảnh cuối quá 1,6 giây, chỉ gia hạn nếu có ít nhất hai quan sát cục bộ liên tiếp, cách nhau tối đa 0,6 giây, khoảng cách dưới 0,22 chiều cao ảnh và quan sát mới nhất cách hiện tại tối đa 0,8 giây. Đặt vận tốc về 0 khi gia hạn. Xóa bằng chứng phụ khi thấy lại tư thế toàn cảnh, hòa điểm hoặc đặt lại mục tiêu.

**Giới hạn.** Hai tư thế cục bộ vẫn có thể cùng sai. Vùng khác nền có thể là vị trí cũ đã trống. Hệ thống không nhận dạng danh tính. Thêm lượt suy luận làm tăng chi phí CPU và bộ nhớ. CSV lưu cờ `tim_lai_khi_mat_dau`, tệp đo tốc độ lưu `reacquire`. Bộ chấm cục bộ có thể ghi mã kiểm tra 32 bit của ảnh để so sánh hai lượt, ứng dụng không ghi các mã này.

## Phân chia trách nhiệm

| Thành phần | Đầu vào | Đầu ra và giới hạn |
|---|---|---|
| `src/ui/main.js` | Thao tác chuột, tệp, tùy chọn | Điều khiển chỉ một phiên, hiển thị ảnh chú thích, hủy, xem lại, lưu CSV |
| `src/browser/video.js` | Phần tử video và thời gian đích | Chờ sự kiện tua xong, sau đó cho trình duyệt một nhịp hiển thị để cập nhật ảnh, giới hạn chờ cập nhật 80 ms |
| `src/browser/pose.js` | Tài nguyên đã nén trong HTML | Mô hình khởi tạo khi cần, dùng lại trong tab. Chế độ IMAGE, tối đa một hoặc ba tư thế tùy cấu hình |
| `src/browser/yolox.js` và `src/core/yolox.js` | Ảnh BGR 416 × 416 và mô hình ONNX | Hộp người và vật theo tọa độ chuẩn hóa, loại bớt hộp trùng |
| `src/core/tracking.js` | Hộp theo từng mẫu, nhịp lấy mẫu và vùng tùy chọn | Mã theo dõi trong phiên, vị trí tham chiếu và sự kiện di chuyển |
| `src/browser/benchmark.js` và `src/core/performance.js` | Đoạn đầu video, cấu hình và số đo từng mẫu | Chín lượt sau khởi động, trung vị và thời gian chậm nhất |
| `src/browser/analyze.js` | Video và cấu hình phiên | Lấy từng mẫu theo thời gian của video, tôn trọng tỷ lệ khung, giới hạn 896 × 768, không giữ mọi ảnh |
| `src/core/session.js` | Thời gian, điểm khớp, RGBA, hộp nhận diện | Tạo mới mỗi lần chạy, giữ trạng thái theo phiên và hợp nhất kết quả |
| `src/core/fall.js` | Vai, hông, tỷ lệ khung và lịch sử | Trích thân và chạy quy tắc dựa trên tư thế |
| `src/core/motion.js` và `src/browser/recover.js` | Hai ảnh liên tiếp, tư thế toàn ảnh | Đặc trưng chuyển động và tư thế bổ sung trong vùng cắt tùy chọn |
| `src/core/fall-detector.js`, `descent.js`, `motion-evidence.js` | Thân và chuyển động theo thời gian | Kiểm tra tốc độ, nhận diện khi mất dấu và gộp sự kiện |
| `src/core/silhouette.js` và `src/core/distant.js` | Nền, ảnh hiện tại, thời gian và tư thế | Trục chính của vùng thay đổi, kiểm tra tư thế từ xa và chọn cảnh báo |
| `src/core/multiview.js` | Thân, chuyển động, trục của hai vùng khác nền lớn nhất | Xác nhận theo hướng ngã và gộp các cảnh báo cùng thời điểm |
| `src/core/zone.js` | Vùng mẫu, vùng hiện tại, điểm khớp | Đếm tỷ lệ thay đổi và điều kiện che khuất |
| `src/core/csv.js` | Sự kiện do người xem đánh giá và cấu hình khi chạy | Chuỗi CSV, không nhúng tên tệp hoặc dữ liệu ảnh |

`core` không truy cập DOM, camera hay mạng. Cùng một chuỗi quan sát có thể chạy lại bằng Node.js. Chỉ `browser` cần biết phương thức giải mã và mô hình. `ui` quyết định cách trình bày và ghi kết quả.

## Hợp đồng cho mỗi phiên

```js
import { AnalysisSession } from './src/core/session.js';

const session = new AnalysisSession({
  pose: true,
  useZoom: true,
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
- Bốn tham số cuối của `push(seconds, points, rgba, detections, motion, recoveredPoints, shape, secondary)` mặc định là `null`. `motion` chứa tâm x, y theo chiều cao ảnh, phân vị 10% theo trục dọc `top` và tỷ lệ pixel thay đổi `share`. `recoveredPoints` chứa khớp đã quy về ảnh ban đầu khi không thấy rõ thân trên toàn ảnh. `shape` và `secondary` tóm tắt vị trí, kích thước và hướng hai vùng khác nền lớn nhất. Khi `useZoom` tắt, lớp xử lý không giữ ảnh nền để tìm người.
- Mỗi mẫu trả `{ events, score, hasBody, changed, objects, armed }`. Một mẫu có thể sinh nhiều sự kiện. `armed` đếm tổng số vệt đã đủ điều kiện theo dõi từ đầu phiên. `score` là tỷ lệ điểm ảnh đổi màu, không phải xác suất trộm.
- Sự kiện chứa `kind`, `start`, `at` và `detail`. `start` là lúc điều kiện bắt đầu đúng, `at` là lúc xác nhận. Sự kiện ngã có thêm `mode`. Sự kiện di chuyển ghi `item` và `personNear`. Với `review`, `at` là thời điểm hết video. Giao diện bổ sung `label` sau khi người dùng xem lại.

## Quy tắc phát hiện

### Nhánh tư thế

Tính tâm vai từ điểm 11 và 12, tâm hông từ 23 và 24. Nếu một bên bị che, dùng bên còn lại khi độ hiển thị đạt 0,45. Chuẩn hóa độ dài theo chiều cao ảnh, hiệu chỉnh trục ngang bằng tỷ lệ khung. Bỏ qua thân dài dưới 5,5% chiều cao ảnh.

1. Ghi nhận tư thế gần thẳng khi tỷ lệ độ cao có dấu trên chiều dài thân đạt ít nhất 0,82. Chỉ giữ lịch sử 1,6 giây.
2. Tạo ứng viên khi thân gần ngang và tâm thân hạ hơn 0,52 lần chiều dài thân ban đầu. Một nhánh khác tìm chuyển động hạ mạnh trong một giây vượt cả 30% chiều cao ảnh và một chiều dài thân.
3. Cần thấy thân vẫn ở thấp sau ít nhất 0,6 giây. Nhánh nghiêng yêu cầu mức hạ đạt 0,85 lần độ dài thân tham chiếu. Sau khi đạt mốc này, mức hạ cần duy trì từ 0,65 trở lên để chịu được dao động nhỏ. Dùng `new FallRule({ hysteresis: false })` để chạy lại cách xác nhận của 0.1. Nhánh hạ mạnh dùng ngưỡng lớn hơn giữa 23% chiều cao ảnh và 0,9 lần chiều dài thân. Cho phép góc khớp thay đổi sau khi ngã. Mất dấu không tự sinh sự kiện.
4. Ngăn lặp đến khi thấy tư thế thẳng trở lại. Khoảng mất dấu quá 0,55 giây xóa lịch sử. Khi đang xác nhận, cho phép tối đa 0,85 giây.
5. Khi phân tích hết tệp, `FallDetector.finish` gọi `FallRule.finish` cho tư thế toàn ảnh. Ứng viên đã hạ sâu còn chờ xác nhận sinh mục `review`. Mục này được xuất CSV và loại khỏi bộ đếm ngã.

### Kết hợp chuyển động trong 0.3

1. So hai ảnh liên tiếp 96 × 72. Lấy pixel có tổng chênh lệch tuyệt đối RGB trên 85. Bỏ các thay đổi dưới 0,8% hoặc trên 28% ảnh và vùng phân tán quá rộng. Chỉ giữ một ảnh trước và lịch sử đặc trưng tối đa 1,8 giây.
2. Nhánh tư thế của 0.3 lọc thêm khi thân co ngắn bất thường hoặc đứng thẳng trở lại. Nhánh `Descent` tìm ít nhất ba mẫu chuyển động hướng xuống gần người vừa đứng ổn định. Cần thấy thân nghiêng (`descent`) hoặc dấu hiệu hạ thân trước khi mất dấu và vùng ảnh tiếp tục hạ sâu (`occluded`).
3. `rapidDescent` đối chiếu tốc độ tâm và mép trên trong khoảng 0,25–0,5 giây để lọc các động tác chậm. Nếu có dưới ba quan sát chuyển động, vẫn cho phép dùng riêng tư thế. Ở cảnh ít mẫu thấy thân, `landing` tìm tư thế nghiêng gần điểm kết thúc của quỹ đạo đi xuống.
4. Khi bật tìm xa, nếu thiếu thân và vùng thay đổi nhỏ hơn 5,5% ảnh, thử thêm trên ô vuông cạnh bằng 68% cạnh ngắn của ảnh. Chỉ chấp nhận thân nằm cách tâm chuyển động dưới 0,22 chiều cao ảnh. Nhánh phụ dùng cùng mốc thời gian, giữ riêng lịch sử và gắn mã `recovered` nếu tạo được cảnh báo bổ sung.
5. Sau khi báo, cả ba nhánh chờ thấy người đứng thẳng liên tục ít nhất 0,4 giây mới khởi động lại. Giao diện đối chiếu 0.2 trên tư thế toàn ảnh với 0.3, 0.4 và 0.5 trên cùng lượt suy luận. Danh sách sự kiện và CSV lấy kết quả 0.5.

### Ngã ngang ở xa trong 0.4

Khi bật **Tìm người ở xa**, `DistantFallDetector` kết hợp quy tắc cũ và tín hiệu mới trên cùng mẫu. Tùy chọn bật sẵn khi mở trang, áp dụng cả với mẫu góc xa. Chọn mẫu góc gần sẽ tắt tùy chọn. Tắt tìm xa giữ cách xử lý 0.3 không phóng vùng.

1. Lưu ảnh đầu 96 × 72 trong phiên, trước khi vẽ khung. Lấy pixel có tổng chênh lệch tuyệt đối RGB trên 125. Bỏ qua nếu dưới 0,4% hoặc trên 30% ảnh thay đổi. Tìm thành phần liên thông lớn nhất đủ diện tích, cho phép vượt qua một hàng hoặc cột trống.
2. Với tọa độ chia theo chiều cao ảnh, dùng ma trận hiệp phương sai của vùng để tính trục chính. Độ dài quy ước bằng bốn lần căn trị riêng lớn nhất. Tỷ số hai độ lệch chuẩn mô tả mức thon dài. Góc đo từ phương thẳng đứng theo chu kỳ 180°, nên +89° và −89° chỉ lệch 2°. Vùng này có thể bao gồm bóng hoặc đồ vật.
3. Trong 1,8 giây cần hai mẫu có thân dài tối đa 18% chiều cao ảnh và gần tâm vùng. Khoảng trống trên 0,4 giây xóa lịch sử nhánh này. Kiểm tra liên hệ giữa vị trí người và vùng ảnh ở cả hai đầu chuyển động.
4. Dịch ngang phải đủ nhanh trong 0,18–0,4 giây và lớn hơn 1,1 lần dịch dọc. Trục quay ít nhất 28°, nghiêng tối thiểu 30° và tỷ số độ thon dài đạt 1,65. Khi ảnh cuối lại gần thẳng, có thể dùng bằng chứng phụ gồm xoay trung gian, dịch ngang lớn và chiều dài thân giảm trên 32%.
5. Đợi tối thiểu ba mẫu trải trên ít nhất 0,375 giây giữ ổn định vị trí, hướng và chiều dài. Ghi `mode=lateral`, vẽ trục nét đứt vàng khi phát lại đoạn từ `start` đến `at`. Chặn báo lặp trong 1,2 giây sau cảnh báo.
6. Nếu thấy người đứng trong ảnh nền hoặc thiếu căn cứ về người ở xa, giữ cảnh báo tư thế của 0.3. Với người ở xa đủ căn cứ, giữ trực tiếp các nhánh `landing`, `occluded`, `drop`. Các nhánh còn lại cần xác nhận bằng chuyển động ngang. Cách lọc này có thể bỏ sót ca mà 0.3 đã nhận ra. Xem [các trường hợp sai](../experiments/v0.4.md).

### Ngã chéo và hướng nhìn trong 0.5

Mỗi phiên vẫn nhận **một video từ một camera cố định**. [MultiViewFallDetector](../src/core/multiview.js) dùng hình học của khung hình hiện tại, không cần số hiệu camera hoặc hiệu chuẩn vị trí phòng. Phần phóng vùng và mô hình tư thế giữ nguyên. Khi tắt **Tìm người ở xa**, các phiên bản từ 0.3 dùng chung quy tắc tư thế thông thường.

- Giữ tối đa 1,4 giây quan sát bổ sung. Khi hai mẫu cách nhau quá 0,4 giây thì xóa lịch sử này. Tìm vùng ổn định qua ít nhất ba mẫu trải trên 0,375 giây. Tâm lệch tối đa 12% chiều dài trục, độ dài lệch tối đa 20% và hướng lệch tối đa 25° so với mẫu cuối. Tất cả khoảng cách không gian cùng tính theo chiều cao ảnh.
- Trong 0,6 giây trước lúc vùng ổn định, cần tư thế tham chiếu có chiều dài thân tối đa 18% chiều cao ảnh và một đợt chuyển động gần vùng đích. Diện tích thay đổi giữa hai mẫu phải ít nhất bằng diện tích vùng đích lúc bắt đầu ổn định.
- Ưu tiên cảnh báo 0.4. Ở góc xa có thể loại cảnh báo nếu người đã ở xa hẳn vùng theo dõi trong hai mẫu liên tiếp, nếu tư thế tìm lại cách xa vùng và không có chuyển động gần đây, hoặc nếu vùng vừa bật lên và xoay trở lại phương đứng khi còn chuyển động mạnh. Các bộ lọc này có thể loại nhầm ca ngã thật.
- Nếu chưa có cảnh báo, xét các trường hợp sau theo thứ tự. Mỗi lần xác nhận xóa lịch sử bổ sung và chặn báo trùng trong 1,2 giây. Clip vẫn có thể có nhiều sự kiện.

| Mã trong CSV | Bằng chứng bổ sung |
|---|---|
| `oblique` | Ít nhất hai mẫu thấy thân nghiêng hoặc đảo chiều gần vùng đích, thân đã dịch đủ nhanh. Tư thế bắt đầu chưa thẳng cần vùng cuối thon dài và gần ngang. |
| `projected` | Thân trông như vẫn đứng do góc nhìn. Vùng đích nằm ngang, thon dài, rộng hơn 3,5 lần chiều dài thân ban đầu và có người gần thời điểm tiếp đất. |
| `foreshortened` | Vùng ban đầu gần thẳng đứng, có nhịp xoay trên 35° và chiều dài thân sau đó còn dưới 68%. Cả hai đầu chuyển động cần thấy thân ở gần vùng tương ứng. |
| `secondary` | Khi vùng lớn nhất che lấp tín hiệu, kiểm tra vùng liên thông lớn thứ hai. Vùng này phải tách biệt, xoay rõ hoặc hạ xuống gần ngang sau một tư thế đứng. Loại nếu còn thấy thân đứng ngay tại đó. |

[Phép tách vùng](../src/core/silhouette.js) chỉ quét các thành phần liên thông một lượt, giữ hai bộ thông số hình học. Tắt **Xét vùng thứ hai** sẽ bỏ vùng phụ trước khi gửi vào phiên phân tích và lưu kết quả phát lại. Cột `xet_vung_thu_hai` của CSV lưu cấu hình khi bắt đầu phiên, kể cả khi người xem đã đổi lựa chọn sau khi chạy. Đây chưa phải theo dõi danh tính. Khi các vùng đổi thứ tự hoặc dính nhau, có thể mất dấu. Khi phát lại, trục vàng ứng với vùng đã kích hoạt cảnh báo. Bảng đối chiếu cho phép dừng ở khung hình báo đầu của từng phiên bản. [Báo cáo 0.5](../experiments/v0.5.md) đo riêng ảnh hưởng của vùng thứ hai.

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

`scripts/build.js` lấy mô hình đã cố định phiên bản, kiểm SHA-256, dùng esbuild gom mã ứng dụng và nén tài nguyên cùng cảnh mô phỏng vào HTML. Video được mở bằng URL nội bộ của trình duyệt. Đổi video giải phóng URL cũ. Trình duyệt giữ trong RAM các sự kiện, hộp đồ vật và 12 điểm khớp thân, tay, chân và thông số hình học của vùng theo mẫu để phát lại. Đổi tệp hoặc phân tích lại sẽ xóa bộ nhớ phát lại cũ. Bộ nhớ tăng theo thời lượng video, nhịp lấy mẫu và số vật. Chỉ ghi CSV hoặc JSON khi người dùng chủ động tải. Xem [số đo bản 0.4](../experiments/v0.4.md).

Dùng `npm run check` sau khi thay đổi mã. Kiểm thử trình duyệt tắt mạng, phát hiện mọi yêu cầu HTTP ngoài dự kiến và xác minh tệp CSV.

## Khụy gối và cúi nhặt đồ ở bản 0.8

Khi bật bám một người, tìm xa và tìm lại, giao diện bật thêm `usePosture`. Các công cụ lịch sử giữ mặc định tắt. Trong [analyze](../src/browser/analyze.js), kết quả của 0.7 được giữ riêng để xem lại trong bảng so sánh. [PostureRule](../src/core/posture.js) chỉ thay đổi quyết định nghi ngã. Nó không ghi ngược vào bộ chọn người, gọi thêm mô hình hay thay đổi sự kiện đồ vật.

- Quy đổi trục ngang sang đơn vị chiều cao khung. Dùng trung bình các điểm hiện rõ ở mỗi cặp vai, hông, gối, cổ tay và mắt cá với độ hiện diện từ 0,45. Không thay khớp thiếu bằng điểm chuyển động. Giữ tối đa 1,8 giây. Mất thân, đổi mục tiêu hoặc cách mẫu quá 0,4 giây sẽ ngắt lịch sử.
- `collapse` đòi hai mẫu đứng ban đầu. Với L là chiều dài vai–hông lúc đứng, tâm thân phải hạ ít nhất 0,5 L với tốc độ từ 2 L/giây trong một khoảng tối đa 0,4 giây và có chuyển động gần thân. Trong một giây, vai hạ tối thiểu 1,05 L và hông 0,9 L. Cần duy trì tư thế thấp ít nhất 0,4 giây, với hai mẫu hông gần ngang gối. Thân có thể còn thẳng. Đây là dấu hiệu hạ thân nhanh, chưa xác nhận gối chạm đất.
- Chỉ tạm giữ `descent` khi có dấu hiệu cúi với tay hạ gần gối, mắt cá ít xê dịch và hông còn cao. Chờ tối đa một giây ở các nhịp giao diện. Hủy khi thấy hai mẫu liên tiếp thân thẳng và vai, hông trở gần mốc đứng. Nếu hạ sâu, mất thân, đổi người, hết thời hạn hoặc hết video mà chưa đủ bằng chứng đứng lại, phát báo với thời điểm xác nhận thực tế. Người dùng chủ động dừng giữa chừng chỉ thấy kết quả đã xác nhận.
- Giữ khoảng cách tối thiểu 1,2 giây giữa hai báo trên cùng mục tiêu. `review` không tính là phát hiện ngã. CSV có cột `xet_khuy_goi_va_cui_nhat_do`. Hai hàng 0.7 và 0.8 dùng cùng mẫu. Thay đổi tùy chọn sau khi chạy không sửa cấu hình đã lưu cho lần xuất.

## Ổn định khung hình và quyết định ở bản 0.9

Giao diện dùng `useStability` khi bật cả tìm xa, bám người, tìm lại và kiểm tra khụy gối. Các công cụ cũ mặc định tắt. Xem [đề cương phép đo](../experiments/v0.9-protocol.md) và [cách tái lập](../data/README.md#đo-bản-09).

1. [Tua video](../src/browser/video.js). Giữ đồng hồ sự kiện tại t = i / FPS. Trừ lúc bắt đầu và sát cuối tệp, yêu cầu khung tại t + 1 ms để tránh sai số ngay biên. Khi có `VideoFrame` với thời lượng dương, nếu khung trả về kết thúc trước hoặc đúng t, thử thêm một lần tại t + 2 ms nếu còn trong video. Đóng khung sau khi kiểm tra. Ảnh lặp còn hiệu lực là hợp lệ. Không bảo đảm trình duyệt nào cũng cung cấp thời gian nguồn.
2. [Chọn người](../src/core/focus.js). Khi quỹ đạo sắp hết hạn trong cảnh đông, một quan sát cục bộ thấp hơn vị trí trước ít nhất 0,8 L có thể trì hoãn chuyển sang người khác đã biết. Chỉ áp dụng nếu quan sát trong 0,8 giây gần đây và các ứng viên toàn cảnh đều ở xa nó, gần vị trí người khác từng thấy. Có thể tiếp tục tìm tối đa 0,6 giây sau hạn 1,6 giây. Một ảnh cắt đơn lẻ chưa đủ thay thế quỹ đạo. Trả về thiếu thân khi chưa đủ bằng chứng. Vẫn xét người quay lại ở ảnh toàn cảnh.
3. [Quyết định sau 0.8](../src/core/stability.js). Khi chưa có báo, nhánh `plunge` tìm hai mốc thân gần thẳng, chuyển động hạ nhanh gần thân, hông và vai tiếp tục thấp từ 0,4 giây, ít nhất ba quan sát hông gần ngang gối. Trong tối đa 1,4 giây, tâm thân phải lệch ngang ít nhất 1,2 L, hông hạ 1,2 L và vai hạ 1,5 L. L là chiều dài thân ở mốc tham chiếu. Không nối qua mốc mất thân, đổi người hoặc gián đoạn quá 0,4 giây.
4. Chỉ hoãn báo `collapse` có ít nhất hai mẫu thấp, thân gần thẳng, mắt cá gần cố định, gối còn cao hơn mắt cá. Hủy nếu thấy lại tư thế đứng ổn định hai mẫu liên tiếp trong một giây. Khi mất thân, mất mốc chân cần kiểm tra, đổi người, hết thời gian hay hết video mà chưa xác nhận được, phát báo ở mốc hiện tại. Báo hạ sâu và các loại báo khác không được hủy bằng quy tắc này. Vẫn có thể nhầm quỳ nhanh và ngã nhẹ rồi đứng dậy.

Bảng so sánh dùng chung quỹ đạo. Dòng **Luật 0.8** cho biết quyết định ngay trước bước 3. Muốn so toàn bộ quy trình, tắt **Kiểm tra ngồi xổm và bám người** rồi chạy lại. Mốc bị hủy ở bước 4 có nút riêng để xem lại, không tính là sự kiện đã phát. CSV lưu cấu hình bằng cột `kiem_tra_ngoi_xom_va_bam_nguoi`. Các nhánh đồ vật và thay đổi vùng dùng chung ảnh nguồn và giữ nguyên quy tắc quyết định.

## Ngã chống gối khi khuất chân ở bản 0.10

[Quy tắc 0.10](../src/core/knee.js) hoạt động sau 0.9 trên cùng dữ liệu tư thế, chuyển động và mốc đổi người. Giao diện dùng `useKnee` khi đã bật `useStability`. Các phép đo lịch sử tắt bước mới. Không đưa nhãn, số camera hoặc số người tham gia vào quyết định. Mỗi lần chạy có một bộ nhớ riêng. Không gọi thêm mô hình.

### Dấu hiệu ngã

- Lấy hai mẫu có thân gần thẳng và gối thấp hơn hông ở mẫu tham chiếu. Độ dài vai–hông khi đó là L. Đo theo chiều cao khung hình. Đổi người hoặc gián đoạn lấy mẫu quá 0,4 giây sẽ xóa lịch sử.
- Khi có chuyển động gần thân, tìm bước hạ ít nhất 0,28 L với tốc độ từ 1,9 L/giây. Trong 1,25 giây phải hạ từ 0,7 L. Cần giữ thấp từ 0,4 giây, đạt độ hạ lớn nhất từ 0,88 L và lệch ngang 0,6–3,1 L. Từ mốc đứng đến khi xác nhận tối đa 1,85 giây.
- Nếu thiếu thân, chỉ theo tâm vùng chuyển động cục bộ trong tối đa 0,8 giây kể từ mẫu thân cuối, dừng nếu không còn chuyển động, có nhiều ứng viên hoặc vị trí nhảy quá xa. Không điền tọa độ khớp bị thiếu. Nhánh `knee` dùng hông so với độ cao gối lúc đứng. Nhánh `obscuredKnee` cần thân đã hạ kèm chuyển động, sau đó chuyển động tiếp diễn ở thấp. Tâm chuyển động có thể thuộc người khác, vì vậy vẫn cần người xem xác nhận.
- Nếu 0.9 đã phát báo cùng mốc thì ưu tiên báo đó. Chống lặp trong 1,2 giây trên cùng quỹ đạo. Bộ lọc không can thiệp các sự kiện đồ vật hay thay đổi vùng.

### Ngồi xổm

Xét riêng báo `drop`, `collapse` và `descent`. Lịch sử tối đa 2,5 giây. Cần thân tương đối thẳng, trục ngang ít thay đổi, mắt cá trong bán kính 0,4 L so với mốc đứng, gối và hông còn cao hơn mắt cá. Ít nhất hai mẫu có hông hạ 0,65 L và gần ngang gối. Chờ thêm tối đa một giây ở các nhịp giao diện. Hủy khi thấy hai mẫu liên tiếp trở về mức đứng, gối duỗi và chân vẫn có điểm tựa.

Khi thiếu thân, mất khớp cần thiết, hạ sâu hơn, đổi người, ngắt quãng, có báo ngã khác hay hết thời gian hoặc tệp mà chưa đủ bằng chứng đứng lại, phát cảnh báo tại mốc quyết định. Nếu người xem dừng khi đang chờ, hiển thị nhắc kiểm tra phần cuối. Sự kiện đã lọc có nút xem lại riêng, không tính vào số báo. CSV ghi cấu hình bằng cột `nga_chong_goi_khi_khuat_chan`. Xem [quy trình đối chiếu](../data/README.md#đo-bản-010).

## Ngã từ ghế và ngã nhanh ở bản 0.11

[SeatRule](../src/core/seat.js) chạy sau 0.10 khi chọn **Ngã từ ghế và ngã nhanh**. Dữ liệu đầu vào gồm thân, khớp chân khi thấy, chuyển động giữa hai mẫu, vùng khác nền lớn nhất, số người ứng viên, mốc đổi mục tiêu và kết quả từ 0.10. Không cần suy luận mô hình mới. Không dùng nhãn, tọa độ ghế cố định, số camera hoặc người tham gia.

Vị trí được tính theo chiều cao khung hình. L là chiều dài vai–hông lúc tham chiếu. Hệ số hướng thân là chênh cao có dấu giữa vai và hông chia cho L. Giá trị dương lớn khi đứng thẳng, âm khi vai thấp hơn hông trên ảnh. Hướng thân có thể bị ước lượng sai.

- `seated` cần hai quan sát thân tương đối thẳng và ổn định. Ở mốc sau, hông cách gối theo chiều dọc dưới 0,45 L. Kiểm tra chuyển động kèm vai hạ từ 1,05 L, hông hạ từ 0,35 L, thân nghiêng và dịch ngang. Quy tắc không xác nhận có chiếc ghế.
- `backward` xét hai mẫu liên tiếp cùng có chuyển động mạnh ở gần thân và hệ số hướng thân dưới −0,55. Gối hoặc mắt cá ở cao hơn hông trên ảnh, trục ngang ít đổi. Dùng được khi mới bám lại giữa chuyển động. Đây vẫn có thể là lỗi khớp.
- `axial` xét đường đi xuống dọc trục thân trong tối đa 1,4 giây. Cần ít nhất ba mẫu có chuyển động gần trục, cả tâm và biên trên vùng chuyển động đều hạ. Có bằng chứng từ thân trên đường đi. Nếu mẫu cuối thiếu thân, mốc liên kết gần nhất không được cách quá 0,4 giây và cần mốc thân ổn định trước khi hạ.
- `expansion` so sánh vùng khác nền với chuyển động giữa các ảnh trong tối đa một giây. Cần ít nhất ba thay đổi mạnh, có thân gần vùng khác nền trong chuỗi, tâm chuyển động hạ ít nhất 0,20 chiều cao ảnh, biên trên hạ ít nhất 0,105, trục dài của vùng tăng ít nhất 0,15 và diện tích tăng từ 35%. Đường đi phải liên tục. Chuyển động của nhiều người hoặc nền thay đổi có thể gây nhầm.
- `rapid` xét tối đa một giây từ mốc đứng. Cần ít nhất hai bước hạ có chuyển động gần thân, một bước từ 0,38 L với tốc độ từ 2,2 L/giây. Hông hạ gần hoặc qua mức gối ban đầu, vai và hông hạ lần lượt từ 1,08 L và 0,84 L. Nếu mắt cá còn thấp hơn hông quá 0,4 L, không báo bằng nhánh này.

Lịch sử tối đa 1,8 giây. Xóa khi đổi người, thời gian đi lùi hoặc ngắt mẫu quá 0,4 giây. Ảnh lặp không có chuyển động không được tính thêm một bước hạ. Dùng mốc phát báo thực tế. Ưu tiên báo sẵn có ở cùng mốc. Không tạo báo mới trong lúc bộ lọc 0.10 chờ hoặc vừa hủy. Sau báo mới, chặn báo ngã lặp từ 0.10 trong 1,6 giây trên cùng quỹ đạo. Sau mỗi báo, khóa các nhánh bổ sung trong 2,4 giây. Có thể gộp nhầm hai lần ngã sát nhau. Sự kiện đồ vật và vùng thay đổi luôn được giữ.

Bảng trên web cho đối chiếu mốc báo 0.10 với 0.11. Tắt tùy chọn mới để chạy 0.10. CSV thêm `nga_tu_ghe_va_nga_nhanh`, JSON đo tốc độ thêm `useSeat`. Xem [cách tái lập](../data/README.md#đo-bản-011).

## Bám hai người cùng lúc ở bản 0.12

Đầu vào là một video, mỗi mẫu dùng cùng ảnh gốc với 0.11. Không truyền nhãn, tên hoặc mã camera vào bộ phát hiện. Giữ nhánh 0.11 làm đối chứng và dự phòng. Có thể tắt **Bám hai người cùng lúc** để không chạy thêm suy luận và bộ nhớ bên dưới.

1. **Tìm người có thể bị bỏ qua.** [Bộ tìm](../src/core/people-search.js) nhận các tư thế hợp lệ toàn ảnh và tư thế tìm lại của 0.7. Khi đã có người và vùng chuyển động chiếm ít nhất 0,9% ảnh nhưng xa mọi thân, thử thêm tối đa một ô vuông cạnh 68% chiều ngắn. Tâm vùng khác nền gần chuyển động có thể giúp đặt ô. [Chiếu ngược](../src/browser/people-search.js) về ảnh ban đầu, kiểm tra vai, hông, độ dài thân, vị trí và khoảng cách với tư thế khác. Không biến riêng chuyển động thành người.
2. **Ghép đồng thời.** [PeopleTracker](../src/core/people.js) loại quan sát gần trùng rồi xét tất cả cách ghép tối đa hai quỹ đạo, kể cả bỏ trống. Mỗi quan sát chỉ thuộc một người. Chi phí gồm khoảng cách tới dự báo tối đa 0,3 giây, bước dịch từ mẫu cuối, thay đổi độ dài và hướng thân. Dùng cả chiều dài trước và sau để giảm đứt quỹ đạo khi người xoay. Chi phí bỏ trống là 2,8. Khi hai cách ghép cách nhau dưới 0,09, xóa lịch sử luật ở quỹ đạo có lựa chọn khác nhau và không gán mẫu đó.
3. **Giữ trạng thái riêng.** Hủy quỹ đạo sau hơn 0,8 giây thiếu quan sát. Xóa tất cả khi thời gian không tăng hoặc cách hơn 0,4 giây. Chỉ vẽ tư thế đo được. Mỗi vùng chuyển động hoặc vùng khác nền được cấp tối đa cho một người nếu đủ gần (0,34 hoặc 0,32 chiều cao ảnh) và hơn người kế tiếp ít nhất 0,035. Theo dõi riêng các luật tư thế, ổn định, gối và ghế.
4. **Xác nhận báo bổ sung.** Trong lịch sử 1,6 giây cần ít nhất ba tư thế, có lúc thẳng rồi hạ rõ, mẫu cuối không quá 0,4 giây. Cần hai lần thấy nhiều ứng viên khi quỹ đạo có thân, cách nhau tối đa 0,4 giây và lần sau cách hiện tại tối đa 0,6 giây. Cần hai lần chuyển động đủ mạnh của người đó hoặc báo nghiêng có ít nhất hai tư thế nghiêng rõ.
5. **Ghép báo và phát lại.** PeopleMonitor lọc trùng trong 2,4 giây theo quỹ đạo, có thể giữ hai cảnh báo của hai người cùng lúc. Báo toàn cảnh không được gắn mã theo phỏng đoán. Vị trí người ưu tiên dựa vào báo mới hoặc chuyển động gần đây, có thể tạm khuất. Ứng dụng vẽ số và màu cho từng tư thế đang thấy. CSV bổ sung `bam_hai_nguoi` và `ma_quy_dao`. Mã chỉ có ý nghĩa trong lần phân tích, có thể đổi khi bị che khuất. Bộ theo dõi đồ vật vẫn chạy riêng.

[Tái lập và đối chiếu vị trí](../data/README.md#đo-bản-012)

## Cúi nhặt đồ và bám lại ở bản 0.13

Khi bật đủ nhánh 0.12, mỗi bước xử lý lấy kết quả gốc từ [PeopleMonitor](../src/core/people.js), thử nối số quỹ đạo, kiểm tra thêm ngã gián đoạn rồi xét đứng lại. Không chạy thêm mô hình. Có thể tắt **Lọc cúi nhặt đồ và bám lại sau khuất** để giữ kết quả gốc.

1. [RelinkRule](../src/core/relink.js) giữ số quỹ đạo hiển thị qua một lần thay mã gốc nếu hai lần thấy người cách nhau trên 0,8 đến 1,2 giây. Chỉ nối một cặp duy nhất ở cả hai phía. Từ chối khi có dấu hiệu tranh chấp, vị trí bị chiếm, tỷ lệ kích thước quá 1,9 hoặc dịch ngang quá 1,15 lần độ dài thân tham chiếu. Cần hai mẫu chuyển động đủ gần đường nối trong khoảng trống, trừ khi cả hai tư thế đều thẳng và cùng vị trí. Không dựng xương ở khung thiếu. Mã hiển thị và lịch sử ngã gián đoạn được giữ, các luật gốc của 0.12 vẫn khởi tạo lại khi hết hạn.
2. Nhánh `landing` kiểm tra lịch sử 1,8 giây, kể cả khi mã gốc chưa đổi. Từ một tư thế thẳng, thân hạ ít nhất 1,5 lần chiều dài thân lớn hơn ở hai đầu. Cần hai mẫu mất tư thế có chuyển động gần đường nối và hai mẫu liền nhau cho thấy vai thấp hơn hông, gối cao hơn hông, mắt cá cao hơn gối. Không bổ sung khi có báo cùng người hoặc báo toàn cảnh trong 2,4 giây gần nhất.
3. [ReturnRule](../src/core/return.js) chỉ xem xét một báo `tilt`, `collapse`, `knee` hoặc `descent` khi thấy cùng người cúi tại chỗ, tay hạ tới gần gối, bàn chân ít dịch và trước đó đứng ổn định. Báo toàn cảnh cần khớp đúng một thân gần tư thế được chọn. Chờ tối đa ngưỡng 1,2 giây, xét tại từng mẫu. Chỉ hủy khi có hai mẫu đứng lại gần tư thế ban đầu. Mất dấu, không rõ người, hạ tiếp hoặc hết video mà chưa xác nhận thì phát ở mốc đang xét. Nếu có báo mới của cùng người, giữ báo mới. Nếu thời gian lùi hoặc lặp, bỏ trạng thái chờ cũ.
4. Bảng so sánh giữ mốc cũ kể cả khi đã lọc. CSV thêm `loc_cui_va_bam_lai` và `cho_tu_giay` cho báo phát muộn, JSON đo tốc độ có `useRecovery`. Nối số có thể nhầm khi hai người thay chỗ nhau. Một cú ngã nhẹ rồi đứng dậy ngay có thể bị lọc. Không dùng kết quả trống để kết luận an toàn.

[Xem cách đo 0.13](../data/README.md#đo-bản-013)

### Gợi ý mã cũ theo màu áo

Tùy chọn thử nghiệm này mặc định tắt. Sau quyết định ngã, [bộ gợi ý](../src/core/appearance.js) so sánh phân bố màu trong ô vuông cạnh 0,55 lần độ dài thân ở giữa vai và hông. Có 12 nhóm sắc màu và ba mức xám. Không lưu ảnh hoặc mẫu nhận dạng lâu dài. Giữ phân bố gần nhất tối đa 1,2 giây, chỉ xét mã mới sau khi mất trên 0,8 giây. Kiểm tra khoảng cách, tỷ lệ chiều dài và độ chồng phân bố từ 0,57. Yêu cầu cách biệt ít nhất 0,12 với người còn lại và ghép duy nhất hai chiều. Bỏ lịch sử khi có tranh chấp hoặc gián đoạn thời gian.

Nhãn như `#3 ≈ #1` trong **Hiện khung AI** là gợi ý kiểm tra lại, chỉ hiện tối đa 0,8 giây sau khi tạo mã mới. Trang phát lại chỉ giữ hai số, không đổi mã gốc, luật ngã hoặc CSV. Ánh sáng, nền và quần áo cùng màu có thể gây nhầm. JSON đo tốc độ lưu `useHints`.

## Tìm lại sau che và xét ngã sát mép dưới ở bản 0.14

Bật **Tìm lại sau che và xét ngã sát mép dưới** cùng các bước bám hai người và lọc cúi. [Luồng phân tích](../src/browser/analyze.js) giữ bản sao các báo 0.13 để so sánh. Có hai quyết định độc lập.

### Phát báo từ tư thế đo được

[BorderRule](../src/core/border.js) chỉ đọc quỹ đạo sau 0.13. Chuẩn hóa cả hai trục theo chiều cao ảnh. Trong tối đa ba giây lịch sử riêng từng mã, lấy ba mẫu thân thẳng gần nhau, có gối ở mẫu tham chiếu. Gọi L là độ dài vai–hông ở mẫu đó. Cần ít nhất hai bước hạ trong tối đa 0,4 giây mỗi bước, từng bước vượt 0,3 L và nhanh hơn 1,5 L/giây, tổng ít nhất 0,9 L. Chuyển động phải gần quỹ đạo, chiếm ít nhất 2,5% ảnh và không cạnh tranh với người khác.

Trước khi báo, cần thân xuống gần biên và mất dấu chân hoặc mắt cá xuống rất thấp. Trong tối đa 2,2 giây kể từ mẫu tham chiếu, cần tâm thân ở 16% dưới, vai ở 18% dưới, thấy vai và hông, thân gần ngang và còn chuyển động gần người. Bỏ lịch sử khi thứ tự thời gian sai, bước lấy mẫu vượt 0,4 giây hoặc bám mơ hồ. Từng mã chỉ được vắng tối đa 0,8 giây. Tránh báo trùng trong 2,4 giây, khi đang chờ kiểm tra cúi hoặc vừa hủy báo. Ghi `border` ở đúng mẫu đủ bằng chứng. Mốc đầu đoạn xem lại có thể sớm hơn nhãn ngã.

### Ghép mã cho người xem

[Continuity](../src/core/continuity.js) nhận kết quả **sau** quyết định cảnh báo. Trong khoảng mất dấu trên 0,8 đến 1,2 giây, giữ một vị trí cũ có ít nhất hai quan sát gần nhau. Bỏ qua khi có tranh chấp, hai người cùng mất hoặc quỹ đạo khác đi qua gần vị trí cũ. Kiểm tra dịch chuyển, tỷ lệ dài thân, hướng thân, khoảng cách với người khác và ghép duy nhất hai chiều. Nếu thân đảo hướng sau khi hạ, cần gối hoặc mắt cá ở phía trên hông. Mã được hiển thị cả khi phát lại và trong sự kiện có mã người.

Khi còn chỗ và không thấy ứng viên phù hợp, [bộ tìm cục bộ](../src/browser/continuity.js) cắt hình vuông cạnh 56% chiều ngắn của ảnh quanh thân cũ, dịch xuống 1,4 chiều dài thân nếu đang thẳng. Thử thêm một lượt xoay 90° khi cần, rồi đổi tọa độ về ảnh gốc. Tư thế cục bộ chỉ có giá trị ở mẫu hiện tại. Nếu chưa ghép được, dùng mã tạm bắt đầu bằng L. Vị trí này không tự kéo dài thời gian ghép và không được đưa vào lịch sử màu. Không nội suy tư thế ở các mẫu bị che.

Một mã hiển thị có thể nối hai quỹ đạo đo khác nhau. Hai người thay chỗ ngoài tầm nhìn vẫn có thể bị ghép sai. Tắt tùy chọn và phân tích lại để đối chiếu 0.13. CSV thêm cột cuối `tim_lai_sau_che_va_nga_sat_bien`. Tệp đo hiệu năng ghi `useEdge`.

## Ngã ngửa khi chân bị khuất ở bản 0.15

[Tìm tư thế](../src/browser/descent.js) và [kiểm tra chuyển động](../src/core/axis-return.js) hoạt động sau luật sát mép của 0.14 và trước khi nối mã cho người xem. Bật cùng các bước đến 0.14. Tắt riêng **Ngã ngửa khi chân bị khuất** để phân tích lại với luật cũ. Trang so sánh giữ mốc của cả hai bản. CSV thêm `nga_ngua_khi_khuat_chan`, tệp đo tốc độ ghi `useAxis`.

### Tìm lại tư thế ban đầu

Chỉ thử thêm khi bước tìm người thứ hai không lấy được tư thế. Trong hai mẫu gần nhau, thành phần ảnh thay đổi phải gần dọc, dài ít nhất hai lần chiều ngang theo trục chính và chiếm từ 1,2% ảnh. Tâm hạ và chiều dài tăng. Vùng chuyển động phải ở gần và chiếm ít nhất 1,8%. Thử đúng một ô vuông cạnh 62% chiều ngắn, lấy tâm của thành phần thay đổi. Dùng lại mô hình cục bộ. Chỉ nhận vai và hông đo được trong ảnh, thân thẳng, kích thước hợp lệ và tách khỏi các người đã có.

Tư thế này chỉ có thể là mốc đầu cho luật mới. Không cấp mã, vẽ thêm người hoặc cập nhật lịch sử bám và gợi ý màu. Tìm được một tư thế riêng lẻ không phát sinh cảnh báo.

### Xác nhận hạ thân và đảo hướng

Xét tối đa 1,4 giây trên trục thời gian video. Xóa lịch sử nếu mốc không tăng hoặc bước lấy mẫu vượt 0,4 giây. Bỏ chuỗi mơ hồ hoặc vừa loại vì người đã đứng lại. Không báo mới khi còn chờ xác nhận cúi.

1. Cần hai quan sát liên tiếp trên cùng mã đo, vai thấp hơn hông rõ rệt, tâm thân không nhảy xa. Gối hoặc mắt cá phải cao hơn hông ở mỗi quan sát. Toàn cặp cần cả hai loại khớp hợp lệ. Không nội suy khớp khuất.
2. Tìm thân thẳng trước đó trên chính mã này hoặc tư thế bổ sung chưa cấp mã. Gọi L là giá trị lớn nhất giữa hai độ dài vai–hông đầu và cuối và 0,09 chiều cao ảnh. Tâm thân phải hạ ít nhất 1,25 L và lệch ngang không quá 0,95 L. Hai tư thế không chênh quá hai lần về độ dài.
3. Kiểm tra vùng chuyển động từ cao xuống thấp, có ít nhất hai mẫu với tỷ lệ thay đổi từ 3% và một mẫu thấp đạt 4%. Từ chối khi có người khác chen vào khoảng di chuyển hoặc quá gần chuyển động. Mã hiển thị và áo cùng màu không phải bằng chứng.
4. Ghi sự kiện `axisReturn` khi đủ điều kiện. Mốc xác nhận phải bằng thời điểm xử lý hiện tại. Chặn báo mới trong 2,4 giây sau báo cùng mã hoặc báo toàn cảnh không xác định người. Giữ mọi cảnh báo của các luật trước.

Vị trí gần nhau chưa chứng minh hai quan sát thuộc cùng một người. Người khác vào đúng vị trí cũ, đảo tư thế khi tập thể dục hoặc camera di chuyển đều có thể gây sai. [Quy trình đánh giá](../data/README.md#đo-bản-015).

### Gộp mốc khi xem lại ở 0.15

Sau khi đánh giá, thêm [bước đánh dấu để xem lại](../src/core/review-flags.js). Chỉ dùng khi bật 0.15. Trước khi đổi mã hiển thị, so hai quan sát liên tiếp cách nhau tối đa 0,4 giây. Mỗi quan sát phải có đúng một người, cùng mã, thân đảo hướng, một báo nghi ngã và không tranh chấp. Chỉ gộp một báo toàn cảnh `backward` theo sau `landing` nếu thời điểm bắt đầu không sớm hơn lần báo trước, tâm thân dịch dưới nửa chiều dài thân và tư thế được chọn khớp người đó. Mất một mẫu thì giữ riêng.

Bảng so sánh đếm thẻ sau gộp ở dòng hiện tại. Thẻ có nút tua đến mốc thứ hai và ghi mốc này vào `ghi_chu` của cùng dòng CSV. Bảng nghiên cứu giữ các mốc gốc. Với báo `tilt` mà thân đứng gần thẳng, gối ước lượng nằm dưới ảnh và độ dài thân tăng hơn hai lần trong tối đa 0,4 giây trên cùng mã, thêm ghi chú **Cần kiểm tra lại**. Vẫn tính cảnh báo nghi ngã.

## Đi sát mép và tách cảnh báo ở bản 0.16

Bật **Lọc đi sát mép và tách cảnh báo theo người** khi đã bật các bước đến 0.15. [Luồng xử lý](../src/browser/analyze.js) giữ danh sách thẻ 0.15 trước khi có hai bước mới. Chúng dùng lại các tư thế đã đo, không chạy thêm mô hình. Việc đổi mã hiển thị vẫn diễn ra sau khi quyết định cảnh báo.

1. [Kiểm tra mã](../src/core/separate.js) trước khi gộp hai mốc theo quy tắc 0.15. Cả hai lần phải thấy đúng một ứng viên và một người được bám. Tư thế được chọn phải khớp người đó về tâm, hướng và chiều dài thân. Người khác vừa xuất hiện gần đó trong 0,6 giây cũng có thể ngăn gộp. Khi hiển thị, kiểm tra cả mã đã nối và thời điểm của thẻ đầu.
2. Ở cùng mốc có một báo theo quỹ đạo và một báo toàn ảnh bị chặn, xét khôi phục báo toàn ảnh nếu hai mẫu liên tiếp chỉ rõ **một mã khác**. Cần hai người tách biệt, không có tranh chấp, không có báo gần đây của mã được khôi phục và không chờ xác nhận cũ. Với `backward`, cần hai tư thế đảo hướng có bằng chứng chân. Với `tilt`, cần hai tư thế nghiêng và hạ thân so với khi đứng. Không tự gán các loại báo khác cho người gần nhất.
3. [Xét đi tiếp](../src/core/walk.js) chỉ giữ tạm một báo `tilt` có mã khi thân đang thẳng gần biên trái hoặc phải, chiều dài tăng hơn hai lần trong tối đa 0,4 giây và cổ chân mất hoặc ngoài đáy ảnh. Tọa độ ngang tính theo chiều cao khung hình. Khoảng cách đến biên phải tính bằng tỷ lệ rộng trên cao trừ hoành độ.
4. Cần thêm ít nhất hai mẫu cùng mã, không có ứng viên cạnh tranh, thân vẫn thẳng, vị trí và kích thước ổn định, đi vào trong ít nhất 0,3 lần chiều dài thân ban đầu sau ít nhất 0,35 giây. Cửa sổ xét dài 0,75 giây. Nếu chưa xác nhận, trả lại báo ở mẫu đầu khi hết hạn hoặc sớm hơn nếu đổi hướng, mất dấu, tranh chấp, có báo mới hay hết video. Vì thời gian rời rạc, lần trả lại có thể trễ hơn 0,75 giây một khoảng lấy mẫu. Khi người xem dừng giữa chừng, trạng thái nhắc kiểm tra nếu còn chờ.

Bấm mốc đã lọc bên dưới bảng để kiểm tra lại. Tệp CSV thêm cột `loc_di_sat_mep_va_tach_canh_bao`. Hai thẻ cùng thời điểm có thể mang hai mã khác nhau. `cho_tu_giay` ghi mốc ban đầu của báo đã trả lại. Chỉ xuất các sự kiện còn trong danh sách. Thông số đo tốc độ có trường `useMargin`.
