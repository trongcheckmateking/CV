# Đề cương thực nghiệm

**Đề tài đề xuất** — Phát hiện dấu hiệu té ngã và sự dịch chuyển của đồ vật trong video gia đình bằng phân tích không gian và thời gian trên CPU.

Mục tiêu chính của môn học là đánh giá dấu hiệu té ngã. Theo dõi đồ vật là bài toán thứ hai để kiểm tra khả năng dùng chung quy trình xử lý video. Hai tác vụ có nhãn chuẩn và chỉ số riêng.

## Giả thuyết và đối chứng

| Mã | Biến thể cần đo | Câu hỏi |
|---|---|---|
| F0 | Chỉ xét độ nghiêng thân trên từng ảnh | Cúi hoặc nằm nghỉ có gây cảnh báo nhầm không? |
| F1 | F0 cùng độ hạ tâm thân, cửa sổ thời gian và xác nhận tư thế thấp | Cần chờ bao lâu để giảm báo nhầm? |
| F2 | F1 cùng nhánh hạ nhanh khi thân trông gần thẳng | Có giảm bỏ sót khi người ngã về phía máy quay không? |
| F3 | F2 với hai ngưỡng xác nhận khi thân nghiêng | Giữ ứng viên qua dao động ngắn có làm tăng báo nhầm không? |
| F4 | Kết hợp tư thế với tốc độ, hướng vùng thay đổi và bằng chứng trước hoặc sau khi mất dấu | Có nhận thêm cảnh ngã với chi phí bao nhiêu báo nhầm khi cúi và ngồi? |
| F5 | F4 cộng lần chạy tư thế trên vùng chuyển động nhỏ khi mất dấu | Tìm lại người ở xa giúp được bao nhiêu và tốn thêm bao nhiêu thời gian? |
| F6 | F5 kết hợp trục chính vùng khác nền, dịch ngang và xác nhận cuối chuyển động | Khi người ngã theo phương ngang của ảnh, có cải thiện số lần báo đúng thời điểm mà không làm tăng cảnh báo thừa? |
| F7 | F6 cùng các dấu hiệu ngã chéo, thu ngắn thân trên ảnh và kiểm tra bằng chứng mâu thuẫn | Còn bỏ sót bao nhiêu ca khi ngã theo hướng nhìn? |
| F8 | F7 với vùng liên thông thứ hai | Khi vùng khác nền lớn nhất ở xa người, có thể tìm lại thêm bao nhiêu lần ngã và phát sinh bao nhiêu báo thừa? |
| F9 | Duy trì một quỹ đạo trong tối đa ba tư thế | Có giảm chuyển sang người bên cạnh mà vẫn giữ đủ quan sát không? |
| F10 | F9 cùng bộ nhớ vị trí người khác, tìm lại trên vùng chuyển động và kiểm tra tư thế đảo chiều | Có tìm thêm ca ngã sau mất dấu và hạn chế báo thừa không? |
| F11 | F10 kèm tìm lại trên ảnh cắt có xoay, theo dõi tách biệt và kiểm tra vị trí người khác | Giảm số mốc mất dấu mà không tăng bám nhầm hoặc báo nhầm được không? |
| F12 | F11 cộng quy tắc hạ thân nhanh với hông gần ngang gối | Thân còn thẳng có làm bỏ sót ngã khụy gối không? |
| F13 | F12 kiểm tra người cúi đứng lại khi đủ dấu hiệu | Giảm nhầm với nhặt đồ có làm chậm hoặc mất cảnh báo thật không? |
| F14 | F13 với kiểm tra thời điểm khung hình, trì hoãn đổi người, hạ sâu theo đường chéo và ngồi xổm | Hiệu quả còn giữ khi thay người và khi chỉ chấm trong nhãn gốc không? |
| F15 | F14 kiểm tra hạ thân khi khuất chân và đứng lại sau ngồi xổm | Có tăng phát hiện ngã chống gối mà không hủy nhầm báo thật không? |
| F16 | F15 thêm chuyển động ngã ngửa, vùng thân mở rộng và hạ nhanh | Có giảm bỏ sót ngã từ ghế ở góc 2 và báo trong nhãn ngắn mà không tăng báo nhầm không? |
| F17 | F16 cùng tối đa hai quỹ đạo, tìm thêm tư thế gần chuyển động và lọc báo trùng | Có giảm bám người bên cạnh và tăng phát hiện ngã từ ghế khi quay lại cùng hành động không? |
| F18 | F17 cùng kiểm tra đứng lại, nối quỹ đạo và xét tư thế sau khoảng trống | Có giảm nhầm khi nhặt đồ, giữ mã và tìm thêm ngã từ ghế khi mất tư thế không? |
| F19 | F18 cùng kiểm tra sát mép, tìm tư thế và nối mã khi gỡ che | Có giữ mã ngay mà không nhầm người cạnh bên và tăng số ngã đúng lúc không? |
| F20 | F19 cùng tìm cục bộ khi hạ thân và xác nhận bằng khớp chân qua hai mẫu | Có tìm lại ca ngã ngửa bị bỏ sót mà vẫn giữ mốc đúng và không tăng báo thừa không? |
| Z0 | So sánh vùng với ảnh đầu, không yêu cầu thời gian duy trì | Bóng đổ và người đi ngang gây bao nhiêu báo nhầm? |
| Z1 | Z0 với hai giây duy trì và điều kiện khôi phục | Giảm được bao nhiêu lần báo lặp? |
| Z2 | Z1 với bộ lọc các khớp che vùng | Lợi ích có đủ bù cho chi phí chạy tư thế không? |
| M1 | YOLOX-Nano và ByteTrack, xác nhận tâm vật lệch đủ lâu và ra khỏi vùng chọn | So với Z2, có giảm nhầm do người đi ngang, bóng đổ và thay đổi ánh sáng không? |

Bản 0.1 triển khai F2, Z1 khi tắt tư thế và Z2 khi bật tư thế. Bản 0.2 triển khai F3 và M1. [So sánh F2 với F3](../experiments/v0.2.md) dùng cùng khung hình. Để so sánh Z2 với M1, dùng cùng vùng và chấm riêng hai loại sự kiện trên cùng nhãn vật rời vùng. F0, F1 và Z0 là đối chứng đề xuất cho đợt tiếp theo. Chưa có bằng chứng phương pháp đang dùng vượt các đối chứng. Không dùng kết quả từ một nhóm clip để khẳng định tính mới.

## Dữ liệu và phân chia

[Đề cương 0.12](../experiments/v0.12-protocol.md) tách vai trò của số quỹ đạo và tìm thêm tư thế, giữ F16 làm dự phòng. Dùng lại 459 đầu vào và kiểm tra 36 cặp ở lần quay khác của cùng 12 người sau khi khóa F17. Đánh giá vị trí thân tách khỏi khớp thời gian. [Cách đo](../data/README.md#đo-bản-012).

[Đề cương 0.13](../experiments/v0.13-protocol.md) so sánh F17, từng nhánh bổ sung riêng và F18 trên cùng quan sát. Chấm lần quay 3 sau khi khóa luật. Đo số video có báo nhầm, mốc thực phát và tỷ lệ giữ đúng mã khi cố ý bỏ tư thế. Các lượt mô phỏng trên cùng video có tương quan. [Cách đo](../data/README.md#đo-bản-013).

[Đề cương 0.14](../experiments/v0.14-protocol.md) cố định 28 lượt che ảnh để kiểm tra mã trong ba mẫu, kể cả thiếu. So sánh bốn cấu hình. Chấm cảnh báo riêng trên 601 đầu vào đã biết rồi mới kiểm tra hai nhóm UP-Fall giữ riêng. Không tính hai góc hoặc ba dải che như các người tham gia độc lập.

[Đề cương 0.15](../experiments/v0.15-protocol.md) tách tác dụng của tư thế bổ sung và xác nhận theo thời gian. Chấm riêng ba ca camera 2 đã xem, 673 đầu vào đã biết và các cặp ngã ngửa, đi bộ khác ở lần 3. Dùng cả hai góc làm đối chứng cho cùng hành động.

[Đề cương 0.8](../experiments/v0.8-protocol.md) chấm F11, F12, F11 chỉ thêm kiểm tra đứng lại và F13 trên cùng quan sát. Tách số lần báo theo video, khớp theo thời gian và số lần hai góc cùng báo. Giữ cả lượt trước khi chỉnh tốc độ hạ thân theo lỗi URFD. Xem [quy trình](../data/README.md#đo-bản-08) và [kế hoạch tiếp theo](v0.9-plan.md).

[Đề cương 0.9](../experiments/v0.9-protocol.md) so sánh F13 và F14 trên cùng khung hình của S2–S5, sau khi [khóa mã](https://github.com/trongcheckmateking/CV/tree/4986aeb). Báo riêng số cặp loại, số lần chỉ một góc có báo và số báo khớp theo hai cửa sổ thời gian. Phân biệt so sánh hai bản chạy đầy đủ với việc áp dụng lại luật F13 trên quỹ đạo F14. Xem [cách tái lập](../data/README.md#đo-bản-09).

[Đề cương 0.10](../experiments/v0.10-protocol.md) đối chiếu F14, từng quy tắc mới và F15 trên cùng chuỗi quan sát. Đo riêng thời gian chờ và báo bị hủy. Phân biệt kiểm tra lại S2–S5 với đánh giá mới S6–S9. [Cách đo](../data/README.md#đo-bản-010).

[Đề cương 0.11](../experiments/v0.11-protocol.md) so sánh F15, chỉ thêm nhóm luật ngã từ ghế, chỉ thêm kiểm tra hạ nhanh và F16. Đo lại S2–S9 và giữ riêng S13–S17 đến khi khóa. Nhãn ngắn có thời lượng tối đa một giây. Báo riêng video phát nhanh và các phép phân tích bổ sung sau khi chấm. [Tái lập 0.11](../data/README.md#đo-bản-011).

[Đề cương 0.7](../experiments/v0.7-protocol.md) so sánh F10 và F11. Đếm chuyển vùng theo từng mốc, số khung khác nhau khi giải mã, các quyết định thay đổi và chi phí CPU. Giữ nguyên sáu mốc và nhãn của 0.6. Vị trí vùng thân chỉ là chỉ số gần đúng, chưa đánh giá định danh liên tục.

[Đề cương 0.6](../experiments/v0.6-protocol.md) dùng F8 làm đối chứng và F9 làm thử nghiệm đầu tiên. F10 là thay đổi sau khi xem lỗi. Dùng S11 và S12 để phát triển, không suy rộng sang người mới. Đánh giá theo cặp, chấm vùng thân tại sáu mốc ở góc 2 và tính riêng trường hợp mất dấu. [Lệnh chạy lại](../data/README.md#bám-người-trên-hai-góc-up-fall) dùng trình duyệt ngoại tuyến.

[Bản 0.5](../experiments/v0.5.md) dùng F8 khi bật tìm xa. Camera 1 và 2 dùng để phát triển F7. Camera 3 và 4 kiểm tra chuyển góc sau khi chốt F7. Sau lần đo đó, đã dùng lỗi ở camera 4 để phát triển F8. Chỉ giữ riêng camera 5 và 6 cho lần đối chiếu cuối. Tính theo từng góc, cùng 23 lần ngã. Các góc mới kiểm tra tác động của vị trí camera, chưa kiểm tra người hay địa điểm mới. URFD dùng kiểm tra hồi quy.

[Lượt kiểm tra bổ sung 0.5](../experiments/v0.5-transfer.md) đã mở camera 7–8, UP-Fall S1 và S10, cùng năm clip UniDataPro. Từ đây tất cả tám góc Montréal và các thử nghiệm ngoài nguồn đã xem đều là dữ liệu phát triển. [Vòng ghép cặp](../experiments/v0.5-paired.md) đã chấm thêm S11 và S12 ở cả hai góc. S2–S5 được giữ riêng đến khi khóa 0.9 và đã dùng để [kiểm tra người mới](../experiments/v0.9.md). Không dùng các lượt này để chọn ngưỡng. Giữ riêng nhóm mới cho vòng tiếp theo, kể cả ảnh của họ ở góc thứ hai. Không quy đổi điểm theo clip sang điểm khớp theo thời gian.

Bản 0.4 dùng F6 khi bật tìm xa. [Thực nghiệm 0.4](../experiments/v0.4.md) dùng camera 1 của Montréal để phát triển. Camera 2 được chạy sau khi chốt thuật toán để kiểm tra chuyển góc trên cùng kịch bản. Hai góc thuộc cùng phiên, không được coi là các lần ngã độc lập. Đã sử dụng cả hai góc. Lần đánh giá tiếp cần người, phòng và phiên mới.

Bản 0.3 dùng F4 mặc định, F5 khi bật tìm xa. [Báo cáo 0.3](../experiments/v0.3.md) tách kết quả phát triển trên 70 clip URFD, các kịch bản Montréal 01–12 và 23–24 khỏi lần thử trên 13–22 sau khi chốt quy tắc. Đã xem kết quả của cả 24 kịch bản. Cần chọn dữ liệu mới cho đánh giá tiếp theo, nhất là các cảnh sinh hoạt không ngã.

- Dùng bộ [URFD](../experiments/urfd-pilot.md) cho tình huống ngã và sinh hoạt. Đã tham khảo các số 01–10 khi xây dựng quy tắc và xem kết quả 11–15 khi đánh giá thăm dò. Các số 16–30 dùng đánh giá lần đầu sau khi chọn ngưỡng F3. Sau khi xem kết quả, đã thêm gợi ý xem lại khi thiếu dữ liệu cuối clip. Chỉ chấm sự kiện `fall` là dương tính. Không dùng lại các mẫu đã xem như tập kiểm tra cuối cùng.
- Cần tách người, phiên, phòng và camera giữa nhóm phát triển và nhóm đánh giá. Hai góc quay của cùng sự kiện phải nằm cùng nhóm. Nếu thiếu thông tin người tham gia, ghi rõ giới hạn đó.
- Với Imou và webcam, gán nhãn riêng cho việc mang đồ khỏi vùng, che tạm thời, dịch vật trong vùng, thay đổi đèn, rung nhẹ và không hoạt động. Tách ngày, đêm và hồng ngoại. Xem [quy ước dữ liệu](../data/README.md).
- Một người gán nhãn từ video gốc trước khi xem dự đoán. Với ca khó nên có người thứ hai kiểm tra. Ghi riêng các ca không thể kết luận.

## Cách đo

1. **Cấp clip**. Có ít nhất một cảnh được đánh dấu là dự đoán dương. Cách này dùng cho phép thử nhỏ với URFD, có thể che giấu sai lệch thời điểm.
2. **Cấp sự kiện**. Với Montréal từ 0.4, ghép một cảnh báo tại `at` từ 0,2 giây trước đến 1,5 giây sau khoảng ngã do tác giả gán nhãn. Mỗi lần ngã chỉ ghép một lần. Với bộ khác chưa có nhãn khoảng, đề xuất ghép từng dự đoán với đúng một nhãn cùng loại trong cùng clip. Chọn nhãn gần nhất chưa ghép có thời điểm bắt đầu cách tối đa hai giây. Chốt sai số cho phép và quy tắc gộp trước khi mở tập kiểm tra. Dự đoán thừa là FP, nhãn chưa khớp là FN.
3. **Độ chính xác**. Báo số TP, FP, FN. Tính precision = TP / (TP + FP), recall = TP / (TP + FN), F1 = 2TP / (2TP + FP + FN). Mẫu số bằng 0 thì để trống và giải thích. Báo FP mỗi giờ quan sát cùng tổng số giờ.
4. **Độ trễ**. So thời điểm xác nhận `at` với thời điểm thật theo nhãn. Đo trung vị và P95 theo từng loại sự kiện. Tách độ trễ do chờ bằng chứng trong video với thời gian CPU thực thi.
5. **Tài nguyên**. Chạy cùng tập clip ở 3, 5 và 8 FPS. Cố định độ phân giải, trình duyệt, phiên bản mô hình và chế độ nguồn. Ghi CPU, RAM cực đại, số mẫu thấy rõ người và tỷ lệ thời lượng video trên thời gian chạy. Lặp ít nhất ba lượt. Đo riêng lần nạp mô hình đầu tiên.

## Phân tích sai số

Kiểm tra trực tiếp các cảnh bỏ sót và báo nhầm. Phân nhóm theo tốc độ, hướng ngã, phần thân ra ngoài hình, độ cao camera, người thứ hai, thay đổi ánh sáng và hình dạng vật. Lưu mã clip cùng giải thích, không đưa hình người trong nhà vào báo cáo công khai khi chưa được phép.

## Bố cục báo cáo môn học

1. Bài toán, người dùng, phạm vi và rủi ro an toàn.
2. Nghiên cứu liên quan về BlazePose, nhận diện sự kiện theo thời gian và phát hiện biến đổi nền.
3. Dữ liệu, nhãn, phân chia, bảo mật và thước đo.
4. Phương pháp đối chứng và các thành phần cải tiến.
5. Bảng kết quả theo tác vụ, mức lấy mẫu và chi phí tính toán.
6. Phân tích ca lỗi, giới hạn bằng chứng và điều kiện thử luồng liên tục.

## Tài liệu khởi đầu

- Bazarevsky và cộng sự (2020), [BlazePose: On-device Real-time Body Pose tracking](https://arxiv.org/abs/2006.10204).
- Kwolek và Kepski (2014), [Human fall detection on embedded platform using depth maps and wireless accelerometer](https://fenix.ur.edu.pl/~mkepski/ds/uf.html). Phép thử SafeVision chỉ sử dụng RGB.
- Ge và cộng sự (2021), [YOLOX](https://arxiv.org/abs/2107.08430).
- Zhang và cộng sự (2022), [ByteTrack](https://arxiv.org/abs/2110.06864).
- Google AI Edge, [Pose Landmarker for Web](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker/web_js).

[Đề cương 0.16](../experiments/v0.16-protocol.md) dùng 719 đầu vào phát triển và 18 cặp UP-Fall giữ riêng có dữ liệu hợp lệ. Chấm thêm báo cùng thời điểm theo mã, số thẻ sau gộp và độ trễ do chờ. Đánh giá riêng chuỗi tư thế mô phỏng, hai góc thật của cùng hành động và ảnh ghép sau khóa. Mã người chỉ có ý nghĩa trong video. Đúng thời điểm trên hai video độc lập chưa chứng minh nhận đúng cả hai người trong một cảnh.
