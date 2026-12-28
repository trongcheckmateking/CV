# Dùng các vai trò phát triển SafeVision

[Hướng dẫn repo](../../AGENTS.md) · [Mẫu bàn giao](handoff.md) · [Ca đã xử lý](../../experiments/fall-13.md)

Mỗi vai trò là một bộ hướng dẫn cho công cụ hỗ trợ lập trình. Chúng nằm trong [.codex/agents](../../.codex/agents) của dự án. Bản HTML phân tích video vẫn chạy ngoại tuyến và không cần các vai trò này.

## Bắt đầu

**Trong Codex hỗ trợ tác nhân tùy chỉnh**, mở thư mục gốc `CV` trong phiên mới. Dùng tên ở bảng dưới để giao việc. Với repo đã tin cậy, Codex có thể đọc cấu hình từ `.codex/agents/*.toml`. Không cần cài toàn bộ thư viện Agency hoặc chỉnh cấu hình cá nhân. [Tài liệu Codex](https://developers.openai.com/codex/subagents/) mô tả cơ chế nạp và giới hạn quyền.

Ví dụ một yêu cầu có phân công rõ ràng:

> Hãy dùng sv_cv tìm lý do bỏ sót fall-13 ở 5 FPS và sv_research kiểm tra xem bằng chứng có đủ để đổi ngưỡng không. Tổng hợp hai kết quả, giữ nguyên thuật toán.

**Nếu công cụ không hỗ trợ tác nhân tùy chỉnh**, mở tệp TOML tương ứng hoặc tạo lời nhắc bằng lệnh dưới đây sau khi cài thư viện dự án. Dùng lời nhắc với công cụ hiểu mã nguồn repo.

```sh
npm ci --ignore-scripts
npm run agents
npm run --silent agents -- sv_qa "Kiểm tra việc đổi clip rồi xuất CSV có giữ nhầm cấu hình cũ không"
```

Lệnh `agents` chỉ đọc các tệp vai trò và in văn bản. Nó không chạy AI, gọi API, đọc clip hay thay đổi tệp. Khi dùng một dịch vụ AI bên ngoài, hạn mức của dịch vụ vẫn áp dụng. Không đưa dữ liệu riêng vào lời nhắc hoặc tham số lệnh.

## Chọn đúng phạm vi

| Vai trò | Ví dụ giao việc | Đầu ra cần có |
|---|---|---|
| [sv_cv](../../.codex/agents/sv_cv.toml) | Tìm nguyên nhân bỏ sót `fall-13` | Chuỗi thời gian, điều kiện sai, ca đối chứng |
| [sv_research](../../.codex/agents/sv_research.toml) | So sánh F1 với F2 trên cùng tập | Cách chia tập, số đếm, sai số và giới hạn |
| [sv_web](../../.codex/agents/sv_web.toml) | Kiểm tra khoanh vùng khi dùng màn hình nhỏ | Thay đổi giao diện, ca dùng bàn phím, kiểm thử ngoại tuyến |
| [sv_perf](../../.codex/agents/sv_perf.toml) | Đo ba nhịp lấy mẫu trên ThinkPad | Môi trường, số lần chạy, tốc độ và số lần bỏ sót |
| [sv_qa](../../.codex/agents/sv_qa.toml) | Tái hiện lỗi rồi kiểm tra bản sửa | Bước tái hiện, kỳ vọng, kết quả và phần chưa thử |
| [sv_privacy](../../.codex/agents/sv_privacy.toml) | Rà dữ liệu trước khi công bố | Các nơi có dữ liệu, nguy cơ, bằng chứng kiểm tra và cách giảm thiểu |

## Ba quy trình thực hành

### 1. Tìm lỗi nhận diện

1. `sv_cv` tái hiện trên clip đã được phép sử dụng. Lưu số đo cục bộ trong `runs/`. So sánh ít nhất một đối chứng nếu có.
2. `sv_research` kiểm tra đơn vị đánh giá và liệt kê mẫu đã dùng để chọn ngưỡng. Chỉ thử thay đổi ở nhóm phát triển.
3. `sv_qa` chạy lại tình huống gốc cùng ca âm khó. Nếu chưa có dữ liệu độc lập, ghi rõ phạm vi thay vì công bố cải thiện tổng quát.

Ví dụ đã làm nằm trong [phân tích fall-13](../../experiments/fall-13.md).

### 2. Thay giao diện hoặc xuất dữ liệu

1. `sv_web` tái hiện trên clip tổng hợp. Chỉ sửa phần giao diện hoặc bộ đọc video liên quan. Viết kiểm thử cho thao tác người dùng.
2. `sv_privacy` đối chiếu dữ liệu dự kiến lưu với CSV, bộ nhớ và yêu cầu mạng thực tế nếu có thay đổi đường đi dữ liệu.
3. `sv_qa` chạy `npm run check`. Kiểm tra lại khi mở tệp khác, dừng giữa chừng và vận hành ngoại tuyến. Ghi riêng ca chưa tự động hóa.

### 3. Tối ưu trên laptop

1. `sv_perf` ghi mốc trên chính thiết bị đo, cùng tệp, độ phân giải, phiên bản và chế độ nguồn. Xem [đề cương](../research.md).
2. `sv_cv` hoặc `sv_web` thay một yếu tố có số đo hỗ trợ. Tránh hai người cùng sửa một tệp.
3. `sv_perf` chạy lại theo cùng điều kiện. `sv_qa` kiểm tra chênh lệch sự kiện và chất lượng. Nếu máy đo khác ThinkPad, báo cáo đúng môi trường thực tế.

## Nguồn và bảo trì

Tham khảo [Agency Agents tại 589a1bb](https://github.com/msitarzewski/agency-agents/tree/589a1bbd907d7f78dcd80a4a623fc637fedd67ff) theo [giấy phép MIT](LICENSE-agency-agents.txt). Các mô tả và hướng dẫn được viết lại bằng tiếng Việt theo thực tế SafeVision. Không có script cài toàn cục, thay đổi quyền hoặc ép chọn model.

| Thành phần dự án | Nguồn tham khảo trong Agency Agents |
|---|---|
| Vai trò Codex và bảng giao việc | [Codex](https://github.com/msitarzewski/agency-agents/blob/589a1bbd907d7f78dcd80a4a623fc637fedd67ff/integrations/codex/README.md), [Orchestrator](https://github.com/msitarzewski/agency-agents/blob/589a1bbd907d7f78dcd80a4a623fc637fedd67ff/specialized/agents-orchestrator.md) |
| Thuật toán và nghiên cứu | [AI Engineer](https://github.com/msitarzewski/agency-agents/blob/589a1bbd907d7f78dcd80a4a623fc637fedd67ff/engineering/engineering-ai-engineer.md), [Statistician](https://github.com/msitarzewski/agency-agents/blob/589a1bbd907d7f78dcd80a4a623fc637fedd67ff/academic/academic-statistician.md), [Experiment Tracker](https://github.com/msitarzewski/agency-agents/blob/589a1bbd907d7f78dcd80a4a623fc637fedd67ff/project-management/project-management-experiment-tracker.md) |
| Giao diện và tốc độ | [Frontend Developer](https://github.com/msitarzewski/agency-agents/blob/589a1bbd907d7f78dcd80a4a623fc637fedd67ff/engineering/engineering-frontend-developer.md), [Performance Benchmarker](https://github.com/msitarzewski/agency-agents/blob/589a1bbd907d7f78dcd80a4a623fc637fedd67ff/testing/testing-performance-benchmarker.md) |
| Kiểm thử và riêng tư | [Evidence Collector](https://github.com/msitarzewski/agency-agents/blob/589a1bbd907d7f78dcd80a4a623fc637fedd67ff/testing/testing-evidence-collector.md), [Reality Checker](https://github.com/msitarzewski/agency-agents/blob/589a1bbd907d7f78dcd80a4a623fc637fedd67ff/testing/testing-reality-checker.md), [Privacy Engineer](https://github.com/msitarzewski/agency-agents/blob/589a1bbd907d7f78dcd80a4a623fc637fedd67ff/engineering/engineering-privacy-engineer.md) |
| Quy trình và bàn giao | [Handoff Templates](https://github.com/msitarzewski/agency-agents/blob/589a1bbd907d7f78dcd80a4a623fc637fedd67ff/strategy/coordination/handoff-templates.md), [MVP Runbook](https://github.com/msitarzewski/agency-agents/blob/589a1bbd907d7f78dcd80a4a623fc637fedd67ff/strategy/runbooks/scenario-startup-mvp.md) |

Để thêm vai trò, tạo một tệp TOML `sv_<tên>.toml` chứa `name`, `description` và `developer_instructions`, cập nhật bảng chọn việc ở `AGENTS.md` và tài liệu này, sau đó chạy `npm test`. CI kiểm tra các tệp và khả năng tạo lời nhắc mà không gọi mô hình AI.
