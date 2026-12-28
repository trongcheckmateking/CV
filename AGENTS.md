# SafeVision · Hướng dẫn làm việc trong repo

Mục tiêu gần nhất là phân tích video gia đình trên CPU và kiểm chứng được từng thay đổi. Xem [README](README.md) để biết bản hiện tại và [lộ trình](docs/roadmap.md) để phân biệt phần đã làm với phần dự kiến. Trao đổi và viết báo cáo bằng tiếng Việt trừ khi người dùng yêu cầu tiếng khác.

## Chọn vai trò theo việc

Dùng vai trò phù hợp trong [.codex/agents](.codex/agents) như một hướng dẫn chuyên môn. Một người có thể thực hiện các bước lần lượt. Chỉ phân công cho tác nhân con khi có yêu cầu phân công rõ ràng. Không tự chạy cả nhóm cho mỗi việc.

| Việc | Vai trò chính | Kiểm tra liên quan |
|---|---|---|
| Sai hoặc thiếu sự kiện, thay quy tắc thời gian | [sv_cv](.codex/agents/sv_cv.toml) | Đối chiếu nhãn, ca âm và ca dương |
| Chọn mẫu, thiết kế đối chứng, báo cáo kết quả | [sv_research](.codex/agents/sv_research.toml) | Tách tập điều chỉnh và đánh giá |
| Tua video, khoanh vùng, hiển thị, xuất CSV | [sv_web](.codex/agents/sv_web.toml) | Chạy ngoại tuyến và kiểm tra phát lại |
| Đo FPS, RAM, độ trễ trên laptop | [sv_perf](.codex/agents/sv_perf.toml) | Cùng máy, clip và thiết lập trước và sau |
| Tái hiện lỗi, rà soát thay đổi và kiểm thử | [sv_qa](.codex/agents/sv_qa.toml) | Nêu bằng chứng, lỗi còn lại và phần chưa thử |
| Video riêng, nhật ký, lưu trữ, kết nối camera | [sv_privacy](.codex/agents/sv_privacy.toml) | Kiểm tra luồng dữ liệu và tệp sắp chia sẻ |

## Khi phát triển

- Đọc đoạn mã và kiểm thử liên quan trước khi sửa. Với lỗi, tái hiện trên bản hiện có. Chọn thay đổi nhỏ có tiêu chí kiểm chứng. Giữ `src/core` độc lập với DOM, mạng và camera. Sửa nguồn trong `src/` rồi dựng lại thay vì sửa `dist/`.
- Chạy `npm ci --ignore-scripts` khi cần cài thư viện. Dùng `npm test` cho logic và hồ sơ vai trò. Chạy `npm run check` khi thay đổi ứng dụng hoặc công cụ đóng gói. Máy thử trình duyệt cần Chrome hoặc Chromium và FFmpeg. Xem [quy trình](docs/agency/README.md) để chọn kiểm tra theo việc.
- Chỉ báo cáo số đo đã có. Tách việc phát hiện vùng thay đổi khỏi kết luận trộm cắp, và tư thế nghi ngã khỏi chẩn đoán y tế. Không khẳng định đã chạy 24/7 từ kết quả video ghi sẵn.
- Giữ video, ảnh, điểm khớp thô, thông tin đăng nhập và kết quả riêng trong khu vực cục bộ bị Git bỏ qua. Dùng mẫu tổng hợp cho kiểm thử công khai. Đừng đưa dữ liệu camera vào lời nhắc, mã nguồn hay nhật ký CI.
- Khi bàn giao, ghi mục tiêu, thay đổi, lệnh đã chạy, kết quả, giới hạn và việc tiếp theo nếu còn. Xem [mẫu bàn giao](docs/agency/handoff.md). Với việc nhỏ, một đoạn ngắn là đủ.

## Git

Khi hoàn thành và kiểm tra xong từng nhiệm vụ, tạo một commit riêng theo mẫu `[Trong] <tên nhiệm vụ>` rồi push ngay lên nhánh đang làm việc theo yêu cầu của chủ repo. Kiểm tra các tệp đã chọn trước khi commit và xác nhận GitHub đã nhận đúng mã commit. Ví dụ, `[Trong] Thêm kiểm thử trường hợp balo bị che khuất`.
