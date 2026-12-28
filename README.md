# SafeVision · CV

**Đồ án thạc sĩ môn Thị giác máy tính** · Bản 0.4 · Phân tích video tại máy

SafeVision giúp người xem tìm nhanh đoạn video có dấu hiệu té ngã, đồ vật di chuyển hoặc vùng đặt đồ thay đổi kéo dài. Người xem bấm vào mốc thời gian, xem lại video gốc, đánh dấu đúng hoặc báo nhầm và xuất CSV.

Ứng dụng chạy trong Chrome hoặc Edge trên máy cá nhân. Hai mô hình, mã và WebAssembly nằm cùng một tệp HTML. Video không được gửi đến máy chủ.

> [!IMPORTANT]
> Đây là bản thử nghiệm phục vụ nghiên cứu. Một vùng thay đổi có thể do bóng đổ hoặc che khuất. Ứng dụng không xác định hành vi trộm cắp, không chẩn đoán đột quỵ và không gọi cứu hộ. Kết quả trống vẫn có thể bỏ sót sự kiện. Chưa có giám sát trực tiếp 24/7.

## Chạy trong vài phút

Tải gói **SafeVision-offline** từ mục **Artifacts** của một [lần chạy GitHub Actions thành công](https://github.com/trongcheckmateking/CV/actions/workflows/check.yml) cho bản 0.4, giải nén và mở `SafeVision.html` bằng Chrome hoặc Edge mới trên laptop. GitHub yêu cầu đăng nhập để tải gói và giữ gói trong 14 ngày. Khi dùng ứng dụng không cần cài Node.js, Python, GPU rời hay mở cổng camera.

**Thử ngay với video mẫu** bằng cách bấm **Phân tích video**. Trang mở sẵn mẫu **Ngã ngang ở xa** dài 5 giây. So sánh mốc báo của 0.2, 0.3 và 0.4 trên cùng video. Bấm mốc sự kiện để phát lại. Đường vàng nét đứt thể hiện hướng của vùng thay đổi trong cảnh ngã ngang. Tắt **Hiện khung AI** để xem hình gốc. Chọn **Mẫu góc gần** để thử clip thứ hai. Cả hai mẫu chạy qua cùng mô hình với video cá nhân. Xem [báo cáo 0.4](experiments/v0.4.md) để biết kết quả trên dữ liệu nghiên cứu.

Để tự tạo tệp từ mã nguồn, cài **Node.js 24 LTS** và Git. Chạy các lệnh dưới đây trong Terminal hoặc PowerShell.

```sh
git clone https://github.com/trongcheckmateking/CV.git
cd CV
npm ci --ignore-scripts
npm test
npm run build
```

Mở **`dist/SafeVision.html`**. Trên Windows có thể dùng `Start-Process .\dist\SafeVision.html` trong PowerShell. Lần đóng gói đầu cần Internet để tải thư viện và mô hình. Các lần sau dùng bản lưu đã kiểm tra SHA-256 trong `.cache/`. Tệp `src/ui/index.html` là khuôn giao diện dùng lúc đóng gói.

Để chạy qua HTTP sau khi đóng gói, dùng `npm run preview` rồi mở [trang trên máy](http://127.0.0.1:3000/). Máy chủ chỉ phục vụ tệp HTML đã dựng tại `/` và `/SafeVision.html`. Máy chủ đọc tệp khi khởi động, nên cần khởi động lại sau khi dựng bản mới.

## Thử với webcam hoặc Imou

1. Quay một clip cố định 30–60 giây bằng webcam hoặc xuất video từ ứng dụng Imou. Ưu tiên MP4 H.264 hoặc WebM. Chỉ quay người đã đồng ý. Tắt chế độ tự xoay camera.
2. Để balo đứng yên và thấy rõ trong vài giây đầu. Quay một clip di chuyển balo chậm sang bên rồi đặt xuống trong tầm nhìn và một clip đối chứng chỉ có người đi ngang. Tránh che kín balo.
3. Mở video, bật **Theo dõi đồ vật** và chọn **Balo**. Có thể khoanh sát balo ở khung hình đầu nếu muốn đánh dấu khi tâm vật ra khỏi vùng. Khi khoanh, ứng dụng cũng đo thay đổi màu của vùng đó.
4. Giữ **Tìm dấu hiệu té ngã** để chạy cùng lúc hai mô hình. Dùng **Đo tốc độ** để thử 3, 5 và 8 FPS rồi **Tải kết quả JSON**. Bắt đầu với **5 FPS** và bấm **Phân tích video**. Giảm nhịp khi máy chậm có thể khiến ứng dụng bỏ qua chuyển động nhanh.
5. Bấm mốc để phát từ ba giây trước lúc xuất hiện dấu hiệu. Đánh giá từng cảnh và **Xuất CSV** trước khi chuyển video hoặc chạy lại. Kết quả chỉ nằm trong bộ nhớ của tab cho tới khi tải xuống.
6. Dùng cảnh đi, cúi và ngồi xuống để kiểm tra báo nhầm. Lấy mẫu ngã từ bộ dữ liệu nghiên cứu được cấp phép. **Không tự ngã để quay thử.**

**Tìm người ở xa** được bật sẵn khi mở ứng dụng. Chế độ này sử dụng ảnh đầu làm nền và thử tìm tư thế trong vùng chuyển động nhỏ khi mất dấu. Đặt camera cố định và ưu tiên clip có khung hình đầu trống. Nếu đổi từ mẫu góc gần sang video riêng, kiểm tra lại tùy chọn vì mẫu gần sẽ tắt tìm xa. Có thể tắt tìm xa để giảm tải CPU và đối chiếu với cách phân tích thông thường.

## Bản 0.4 làm được gì?

| Tính năng | Cách làm | Giới hạn |
|---|---|---|
| Nghi té ngã | Kết hợp MediaPipe Pose Lite, tốc độ hạ và hướng xoay khi người ở xa | Một người, camera cố định. Ca thiếu dữ liệu cuối clip được ghi riêng để xem lại |
| Đồ vật di chuyển | YOLOX-Nano và ByteTrack theo dõi xe đạp, xe máy, balo, túi xách, vali, chai, laptop và điện thoại | Vật cần hiện rõ và đứng yên lúc đầu. Chỉ mất dấu sẽ không tạo sự kiện di chuyển |
| Vùng thay đổi | So sánh màu với mẫu gốc, lọc theo thời gian, kiểm tra người che vùng khi bật tư thế | Một vùng cố định. Ánh sáng hoặc camera rung có thể gây nhầm |
| Xem lại và đánh giá | Phát lại khung xương và hộp đồ vật, lý do báo, so sánh 0.2, 0.3 và 0.4, nhãn người xem và CSV | Cần gán nhãn độc lập để đếm sự kiện bị bỏ sót |
| Hiệu năng | Đo tối đa 5 giây đầu, 3 lượt ở mỗi nhịp, xuất JSON | Dùng lệnh `benchmark` để đo thêm CPU và RAM |

### Kết quả thực nghiệm

Ở 5 FPS với tìm xa, số clip có cảnh báo trên nhóm Montréal 13–22 của camera 1 tăng từ **5/10 lên 8/10**. Khi chấm theo nhãn thời gian, năm cảnh báo của 0.3 đều đến sớm. 0.4 khớp tám lần ngã và báo thừa một lần. Xem [phương pháp, mốc thời gian và sai số](experiments/v0.4.md).

| Toàn bộ 24 kịch bản Montréal | Lần ngã khớp 0.3 | Lần ngã khớp 0.4 | Cảnh báo thừa 0.3 → 0.4 |
|---|---:|---:|---:|
| Camera 1, dùng khi phát triển | 7/23 | 20/23 | 8 → 2 |
| Camera 2, đổi góc cùng kịch bản | 6/23 | 15/23 | 5 → 2 |

- Hai camera quay cùng hành động. Kịch bản 04 có hai lần ngã. Trên cả hai góc, kịch bản sinh hoạt 23 vẫn gây báo nhầm. Cần kiểm tra trên người, phòng và phiên mới.
- Trên bộ phát triển URFD, cả 0.3 và 0.4 khi bật tìm xa đều đánh dấu 30/30 clip ngã, không báo nhầm trên 40 clip sinh hoạt. URFD chỉ chấm ở cấp clip.
- Trong hai clip mô phỏng, ứng dụng đánh dấu một lần khi laptop dịch chuyển và không đánh dấu khi laptop đứng yên. Chưa đo trên cảnh lấy đồ thực tế.
- Đã đo tốc độ trên Cloud với [mẫu góc xa 0.4](experiments/v0.4.md) và [thiết lập trước của 0.2](experiments/benchmark-v02.md). Cần đo riêng trên ThinkPad với video camera thật.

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
| [src/core](src/core) | Quy tắc tư thế, theo dõi vật, biến đổi vùng, số đo và CSV. Không phụ thuộc giao diện |
| [src/browser](src/browser) | Đọc khung hình, nạp mô hình, chạy vòng lặp phân tích |
| [src/ui](src/ui) | Giao diện tiếng Việt, khoanh vùng, phát lại, đánh giá cảnh |
| [scripts](scripts) | Đóng gói HTML, trình điều khiển trình duyệt, chạy thí nghiệm URFD |
| [tests](tests) | Kiểm thử quy tắc độc lập và luồng sử dụng trên trình duyệt |
| [data](data/README.md) | Cách lưu dữ liệu riêng, quy ước tên, định dạng nhãn |
| [experiments](experiments/v0.4.md) | Thiết lập và kết quả nghiên cứu có thể tái lập |
| [docs](docs) | Kiến trúc, thiết kế nghiên cứu và lộ trình |

## Kiểm thử

- `npm test` kiểm tra quy tắc video, cấu hình vai trò và công cụ tạo lời nhắc trên Node.js.
- `npm run check` chạy kiểm thử, đóng gói và mở ứng dụng ngoại tuyến để phân tích clip tổng hợp. Cần Chrome và FFmpeg hỗ trợ libx264 trong PATH. Có thể đặt `CHROME_PATH` trỏ tới Chrome hoặc Chromium. GitHub Actions mở trực tiếp `dist/SafeVision.html` qua `file://`. Để thử cách mở này ở máy cá nhân, đặt biến môi trường `SAFEVISION_OPEN_FILE=1` trước khi chạy kiểm thử. Mặc định tại máy, công cụ nạp nội dung HTML vào một tab đã tắt mạng.
- `npm run experiment:urfd` chạy lại phép thử khi đã chuẩn bị các clip theo [hướng dẫn URFD](experiments/urfd-pilot.md).
- `npm run compare:urfd -- 16 30` so sánh hai quy tắc trên cùng dữ liệu tư thế theo [hướng dẫn 0.2](experiments/v0.2.md).
- `npm run compare:falls -- urfd 1 40 5 zoom` so sánh 0.3 và 0.4. Dùng `npm run compare:falls -- mcf 13 22 5 zoom 1` để kiểm tra nhóm 10 clip Montréal, đổi tham số cuối thành `2` để thử góc thứ hai.
- `npm run benchmark -- "private/clip.mp4" both` ghi số đo tốc độ, CPU và bộ nhớ vào `runs/`. Đổi `both` thành `pose` hoặc `items` để đo riêng. Khi đo tư thế, thêm `off` hoặc `zoom` ở cuối để tắt hoặc bật tìm xa.
- `npm run format` định dạng mã nguồn.

## Hướng nghiên cứu

**Câu hỏi chính** — Với cùng chi phí xử lý CPU, thông tin chuyển động theo thời gian giúp giảm bao nhiêu cảnh báo nhầm so với chỉ xét một khung hình, và phải đánh đổi bao nhiêu lần bỏ sót?

Bắt đầu từ [kiến trúc](docs/architecture.md), [đề cương thực nghiệm](docs/research.md) và [các mốc phát triển](docs/roadmap.md). Mục tiêu tiếp theo là thử video thực tế trên laptop trước khi nối luồng Imou.

## Thành phần bên thứ ba

[MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) và [mô hình Lite](https://huggingface.co/litert-community/MediaPipe-PoseLandmarker-Lite) dùng giấy phép Apache 2.0. Nhánh đồ vật sử dụng [YOLOX-Nano](https://github.com/Megvii-BaseDetection/YOLOX), [ONNX Runtime Web](https://onnxruntime.ai/) và [supervision-js-trackers](https://www.npmjs.com/package/supervision-js-trackers). Xem [thông báo và giấy phép](THIRD_PARTY_NOTICES.txt). Kho mã chỉ chứa [video mô phỏng tự tạo](scripts/render-demo.js). Dữ liệu nghiên cứu URFD và Montréal, video gia đình và trọng số mô hình nằm ngoài Git.
