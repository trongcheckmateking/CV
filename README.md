# SafeVision · CV

**Đồ án thạc sĩ môn Thị giác máy tính** · Bản 0.1 · Phân tích video tại máy

SafeVision giúp người xem tìm nhanh đoạn video có người nghi bị ngã hoặc vùng đặt đồ vật thay đổi kéo dài. Người xem bấm vào mốc thời gian, xem lại video gốc, đánh dấu đúng hoặc báo nhầm và xuất CSV.

Ứng dụng chạy trong Chrome hoặc Edge trên máy cá nhân. Mô hình tư thế, mã và WebAssembly nằm cùng một tệp HTML. Video không được gửi đến máy chủ.

> [!IMPORTANT]
> Đây là bản thử nghiệm phục vụ nghiên cứu. Một vùng thay đổi có thể do bóng đổ hoặc che khuất. Ứng dụng không xác định hành vi trộm cắp, không chẩn đoán đột quỵ và không gọi cứu hộ. Kết quả trống vẫn có thể bỏ sót sự kiện. Chưa có giám sát trực tiếp 24/7.

## Chạy trong vài phút

Nếu đã có `SafeVision.html`, mở tệp bằng Chrome hoặc Edge mới trên laptop. Khi dùng ứng dụng không cần cài Node.js, Python, GPU rời hay mở cổng camera.

Để tự tạo tệp từ mã nguồn, cài **Node.js 24 LTS** và Git. Chạy các lệnh dưới đây trong Terminal hoặc PowerShell.

```sh
git clone https://github.com/trongcheckmateking/CV.git
cd CV
npm ci --ignore-scripts
npm test
npm run build
```

Mở **`dist/SafeVision.html`**. Trên Windows có thể dùng `Start-Process .\dist\SafeVision.html` trong PowerShell. Lần đóng gói đầu cần Internet để tải thư viện và mô hình. Các lần sau dùng bản lưu đã kiểm tra SHA-256 trong `.cache/`. Tệp `src/ui/index.html` là khuôn giao diện dùng lúc đóng gói.

## Thử với webcam hoặc Imou

1. Quay một clip cố định 30–60 giây bằng webcam hoặc xuất video từ ứng dụng Imou. Ưu tiên MP4 H.264 hoặc WebM. Chỉ quay người đã đồng ý. Tắt chế độ tự xoay camera.
2. Đặt balo trong vùng nhìn thấy ngay đầu clip. Đi ngang qua rồi mang balo ra khỏi khung. Khi mở clip, kéo chuột khoanh sát balo ở hình đầu tiên.
3. Giữ tùy chọn **Tìm dấu hiệu té ngã** nếu muốn bật cả hai nhánh. Chọn **5 FPS** rồi bấm **Phân tích video**. Có thể giảm xuống 3 FPS trên máy chậm. Nhịp thấp có thể bỏ qua chuyển động nhanh.
4. Bấm một mốc để phát từ ba giây trước sự kiện. Đánh giá từng cảnh và **Xuất CSV** trước khi chuyển video hoặc chạy lại. Kết quả chỉ nằm trong bộ nhớ của tab.
5. Dùng cảnh đi, cúi và ngồi xuống để kiểm tra báo nhầm. Lấy mẫu ngã từ bộ dữ liệu nghiên cứu được cấp phép. **Không tự ngã để quay thử.**

## Bản đầu làm được gì?

| Tính năng | Cách làm | Giới hạn |
|---|---|---|
| Nghi té ngã | MediaPipe Pose Landmarker Lite và chuỗi vị trí vai, hông | Theo dõi một người. Mất dấu, góc nhìn và che khuất ảnh hưởng lớn |
| Vùng đồ vật thay đổi | So sánh màu với mẫu gốc, lọc theo thời gian, kiểm tra người che vùng | Một vùng cố định, chưa nhận dạng danh tính đồ vật hay người lấy |
| Xem lại và đánh giá | Mốc theo thời gian video, nhãn do người xem gán, tải CSV | Cần gán nhãn độc lập để đếm cả sự kiện bị bỏ sót |

Trong [phép thử thăm dò trên 10 clip UR Fall](experiments/urfd-pilot.md), hệ thống đánh dấu **4/5 clip ngã** và **0/5 clip sinh hoạt thường ngày**. Mẫu quá nhỏ để suy ra hiệu quả trong gia đình. Nhánh đồ vật mới được kiểm tra bằng dữ liệu mô phỏng.

## Phát triển cùng Codex

Dự án có [6 vai trò chuyên môn](docs/agency/README.md) lấy cảm hứng từ [Agency Agents](https://github.com/msitarzewski/agency-agents). Chọn vai trò trong [AGENTS.md](AGENTS.md) để phân tích thuật toán, thiết kế thí nghiệm, phát triển giao diện, đo hiệu năng, kiểm thử hoặc rà soát quyền riêng tư.

Sau khi cài thư viện, dùng hai lệnh sau để liệt kê vai trò và in lời nhắc mẫu tại máy.

```sh
npm run agents
npm run --silent agents -- sv_cv "Phân tích ca fall-13, so sánh với fall-12 và giữ nguyên ngưỡng"
```

Xem [phân tích ca bỏ sót fall-13](experiments/fall-13.md) để tái hiện kết quả trên ba nhịp lấy mẫu. Các vai trò là công cụ hỗ trợ phát triển, tách khỏi ứng dụng chạy video.

## Bản đồ dự án

| Thư mục | Trách nhiệm |
|---|---|
| [src/core](src/core) | Quy tắc tư thế, biến đổi vùng, trạng thái phiên và CSV. Không phụ thuộc giao diện |
| [src/browser](src/browser) | Đọc khung hình, nạp mô hình, chạy vòng lặp phân tích |
| [src/ui](src/ui) | Giao diện tiếng Việt, khoanh vùng, phát lại, đánh giá cảnh |
| [scripts](scripts) | Đóng gói HTML, trình điều khiển trình duyệt, chạy thí nghiệm URFD |
| [tests](tests) | Kiểm thử quy tắc độc lập và luồng sử dụng trên trình duyệt |
| [data](data/README.md) | Cách lưu dữ liệu riêng, quy ước tên, định dạng nhãn |
| [experiments](experiments/urfd-pilot.md) | Thiết lập và kết quả nghiên cứu có thể tái lập |
| [docs](docs) | Kiến trúc, thiết kế nghiên cứu và lộ trình |

## Kiểm thử

- `npm test` kiểm tra quy tắc video, cấu hình vai trò và công cụ tạo lời nhắc trên Node.js.
- `npm run check` chạy kiểm thử, đóng gói và mở ứng dụng ngoại tuyến để phân tích clip tổng hợp. Cần Chrome và FFmpeg hỗ trợ libx264 trong PATH. Có thể đặt `CHROME_PATH` trỏ tới Chrome hoặc Chromium.
- `npm run experiment:urfd` chạy lại phép thử khi đã chuẩn bị các clip theo [hướng dẫn URFD](experiments/urfd-pilot.md).
- `npm run format` định dạng mã nguồn.

## Hướng nghiên cứu

**Câu hỏi chính** — Với cùng chi phí xử lý CPU, thông tin chuyển động theo thời gian giúp giảm bao nhiêu cảnh báo nhầm so với chỉ xét một khung hình, và phải đánh đổi bao nhiêu lần bỏ sót?

Bắt đầu từ [kiến trúc](docs/architecture.md), [đề cương thực nghiệm](docs/research.md) và [các mốc phát triển](docs/roadmap.md). Mục tiêu tiếp theo là thử video thực tế trên laptop trước khi nối luồng Imou.

## Thành phần bên thứ ba

[MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) và [mô hình Lite](https://huggingface.co/litert-community/MediaPipe-PoseLandmarker-Lite) dùng giấy phép Apache 2.0. Xem [thông báo và giấy phép](THIRD_PARTY_NOTICES.txt). Dữ liệu URFD dùng riêng cho thử nghiệm học thuật theo điều khoản của tác giả. Kho mã không chứa video URFD, video gia đình hoặc trọng số mô hình.
