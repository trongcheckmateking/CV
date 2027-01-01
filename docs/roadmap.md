# Lộ trình từ video ghi sẵn tới camera gia đình

Dự án tập trung vào đồ án cá nhân với laptop có sẵn, không thuê dịch vụ suy luận. Mỗi giai đoạn sau cần bằng chứng hoạt động trước khi triển khai rộng hơn.

| Mốc | Việc cần làm | Bằng chứng hoàn thành |
|---|---|---|
| 0.1 · Đã có | Tệp video, tư thế một người, một vùng đồ vật, xem lại và CSV | Kiểm thử quy tắc, kiểm thử ngoại tuyến và [kết quả ban đầu](../experiments/urfd-pilot.md) |
| 0.2 · Đã có | YOLOX-Nano và ByteTrack, xác nhận ngã với hai ngưỡng, đo hiệu năng và xuất JSON | [40 clip URFD và hai clip mô phỏng](../experiments/v0.2.md), [tốc độ và bộ nhớ trên Cloud](../experiments/benchmark-v02.md) |
| 0.3 · Đã có | Kết hợp chuyển động khi mất dấu, tìm người ở xa tùy chọn, so sánh với 0.2, phát lại khung xương và video mẫu | [70 clip URFD, 24 clip Montréal và đo hiệu năng trên Cloud](../experiments/v0.3.md) |
| 0.4 · Đã có | Xử lý ngã ngang ở xa, chấm đúng thời điểm, thử đổi góc quay, thêm video mẫu góc xa | [Hai góc Montréal và URFD](../experiments/v0.4.md), kiểm thử ngoại tuyến và so sánh 0.2, 0.3, 0.4 |
| 0.5 · Đã có | Phát hiện ngã chéo, xử lý vùng khác nền gây nhiễu, xem lại mốc của bốn phiên bản | [So sánh sáu góc Montréal và kiểm tra lại URFD](../experiments/v0.5.md), ba mẫu mô phỏng ngoại tuyến |
| 0.5 · Đã kiểm tra thêm | Hai góc Montréal mới, đổi người và đổi bối cảnh | [75 video và phân tích báo sớm](../experiments/v0.5-transfer.md) |
| 0.5 · Đã kiểm tra cặp góc | Thay đổi camera khi giữ nguyên hoạt động | [44 video và phép thử che hai mép ảnh](../experiments/v0.5-paired.md) |
| 0.6 · Bản thử nghiệm | Chọn một người từ tối đa ba tư thế, tìm lại theo chuyển động, kiểm tra ngã ngửa và mẫu hai người | [Đề cương](../experiments/v0.6-protocol.md) và [cách chạy lại](../data/README.md#bám-người-trên-hai-góc-up-fall) |
| 0.7 · Đã có | Tìm lại khi mất dấu, tách quỹ đạo trên ảnh cắt, kiểm tra vùng người bên cạnh và phát lại cùng khung | [Đề cương](../experiments/v0.7-protocol.md) và [cách chạy lại](../data/README.md#so-sánh-bản-07-với-06) |
| 0.8 · Bản thử nghiệm | Kiểm tra tốc độ hạ thân, tư thế gối và khả năng đứng lại sau khi cúi | [Đề cương](../experiments/v0.8-protocol.md) và [cách tái lập](../data/README.md#đo-bản-08) |
| 0.9 · Đã kiểm tra | Ổn định khi tua, chờ trước khi đổi người, xét ngã theo đường chéo và ngồi xổm. Thử trên S2–S5 sau khi khóa mã | [Kết quả và giới hạn](../experiments/v0.9.md) · [Cách đo](../data/README.md#đo-bản-09) |
| 0.10 · Đã kiểm tra | Bổ sung ngã chống gối, kiểm tra đứng lại khi tập ngồi xổm. Đo lại S2–S5 và thử S6–S9 | [Kết quả và giới hạn](../experiments/v0.10.md) · [Cách đo](../data/README.md#đo-bản-010) |
| 0.11 · Đã kiểm tra | Ngã từ ghế và ngã nhanh, thêm năm người và năm video tập. Góc 2 từ ghế tăng lên 2/3 ở nhóm đo lại, giữ 3/5 trên người mới | [Kết quả và giới hạn](../experiments/v0.11.md) · [Cách đo](../data/README.md#đo-bản-011) |
| 0.12 · Đã kiểm tra | Bám hai người cùng lúc. Từ ghế góc 2 đạt 12/12 khi đo lại, 11/12 ở lần quay khác và thêm một báo nhầm khi nhặt đồ | [Kết quả và giới hạn](../experiments/v0.12.md) · [Cách đo](../data/README.md#đo-bản-012) |
| 0.13 · Đã kiểm tra | Lọc cúi nhặt đồ và bám lại. Lần 3 đạt 11/12 và 12/12 từ ghế, không báo nhầm khi nhặt đồ. Che giữa ảnh chỉ giữ mã 5/28 lượt | [Kết quả và giới hạn](../experiments/v0.13.md) · [Cách đo](../data/README.md#đo-bản-013) |
| 0.14 · Đã kiểm tra | Che mô phỏng giữ mã ngay 23/28, đủ ba mẫu 17/28. Nhận thêm một ca ngã sát mép đã biết. Trên 36 cặp giữ riêng, góc 1 đạt 16/16 và góc 2 đạt 13/16 | [Kết quả và giới hạn](../experiments/v0.14.md) · [Cách đo](../data/README.md#đo-bản-014) |
| 0.15 · Đã kiểm tra | Ba ca đã biết ở góc 2 được tìm lại. Trên 23 cặp giữ riêng, mỗi góc đúng 12/12, góc 2 báo nhầm 1/11 cảnh đi bộ. Gộp một báo trùng khi xem lại | [Kết quả](../experiments/v0.15.md) · [Cách đo](../data/README.md#đo-bản-015) |
| 0.16 · Đã kiểm tra | Góc 2 giảm báo nhầm đi bộ từ 2/35 còn 0/35 trên nhóm đã biết. Hai bản ngang nhau trên 18 cặp giữ riêng. Tách đúng 12/12 chuỗi cùng mốc mô phỏng, 0/10 cảnh ghép từ video | [Kết quả](../experiments/v0.16.md) · [Cách đo](../data/README.md#đo-bản-016) |
| 0.17–1.0 · Đã tích hợp RC1 | Giữ 0.16 để xem lại, thêm giao diện theo dõi, kiểm tra cảnh ghép, che khuất và nối lại luồng | [Bảng nghiệm thu](../experiments/integrated.md) · [Vận hành](monitor.md) |
| RC2 · Đã kiểm tra | Bổ sung chuyển động khi tư thế bị mất, chạy song song YOLOX và đo lại số khung đã xử lý. Còn sót 5/34 ca trên các lần quay bổ sung | [Bảng RC2](../experiments/rc2.md) · [Dữ liệu](../reports/) |
| RC2 · Cần đo tại nhà | Đo hiệu năng ThinkPad với video webcam và Imou. Ghi đúng mã CPU, RAM, cấu hình nguồn | Bảng tốc độ và bộ nhớ theo 3 mức FPS và từng nhánh, nhật ký lỗi giải mã |
| Tiếp theo · Đánh giá thêm | Gán nhãn đồ vật và mốc thời gian ngã trên dữ liệu được phép. Kiểm tra báo nhầm khi tìm xa, góc quay mới và cảnh sinh hoạt dài | Đối chiếu theo từng sự kiện, ngày/đêm và góc máy. Báo số lần báo nhầm mỗi giờ |
| Tiếp theo · Tuần 6–8 | Kiểm tra tính ổn định khi đổi ánh sáng, đối chiếu YOLOX và ByteTrack với thay đổi vùng trên cùng các clip | So sánh độ chính xác và chi phí với cách khoanh vùng. Chốt ngưỡng trước kiểm tra cuối |
| 1.0 · Tuần 9–12 | Chạy tập kiểm tra tách biệt, viết báo cáo, quay demo với dữ liệu cho phép | Bảng kết quả, ca lỗi, mã nguồn tái lập và video minh họa |
| Sau môn học | Thử luồng trực tiếp trên Imou thật, rồi đánh giá khả năng chạy liên tục | Nhật ký theo các đợt 1 giờ, 8 giờ, 24 giờ và 7 ngày |

## Thiết kế dự kiến khi cần chạy 24/7

```mermaid
flowchart LR
  IP["Imou trong LAN"] --> IO["Dịch vụ đọc luồng cục bộ"]
  IO --> Q["Hàng đợi giới hạn kích thước"]
  Q --> AI["Ước lượng tư thế, đồ vật và vùng ảnh"]
  AI --> C["AnalysisSession riêng cho từng camera"]
  C --> DB["Nhật ký sự kiện cục bộ"]
  C --> AL["Hàng đợi thông báo tùy chọn"]
  IO --> R["Bộ đệm video ghi vòng"]
  R --> CL["Đoạn trích khi có sự kiện"]
  C --> CL
```

- Kiểm tra chính xác mã Imou, phần mềm thiết bị, quyền xem nội bộ và hỗ trợ RTSP/ONVIF. Trình duyệt thông thường không đọc RTSP trực tiếp. Ưu tiên thử với webcam nếu chưa có luồng nội bộ tương thích.
- Chuyển vòng lặp xử lý vào dịch vụ nền thay cho thao tác tua hiện tại. Ánh xạ đầu ra mô hình vào cùng quy ước điểm khớp, thời gian và tọa độ của [AnalysisSession](architecture.md). Mô hình thay thế cần đối chiếu trên cùng các clip.
- Dùng hàng đợi giới hạn, ưu tiên ảnh mới, đo số mẫu bị bỏ. Thời gian dùng đồng hồ tăng đơn điệu. Tách từng camera và khởi tạo lại trạng thái khi mất kết nối. Sau khi camera xoay, cần xác nhận lại vùng và vật thật trước khi dùng ảnh chuẩn mới.
- Khi ngắt mạng, lưu sự kiện tại máy. Thử nối lại với khoảng chờ tăng dần. Phân biệt rõ mất tín hiệu với không phát hiện sự kiện. Kiểm tra tự khởi động, dung lượng lưu trữ, chế độ ngủ, nhiệt và điện năng.
- Tài khoản camera chỉ cần quyền đọc. Giữ thông tin truy cập ngoài Git và nhật ký. Không đưa cổng camera ra Internet. Tắt gửi ảnh ra ngoài theo mặc định. Chỉ bật gửi thông báo cho người được phép.
- Ghi số giờ thực sự quan sát được, tỷ lệ thời gian gián đoạn, độ trễ P95 và số báo nhầm trên giờ theo từng nhánh. Có kế hoạch xóa đoạn trích cũ.

## Điều kiện thực tế

Một laptop mang đi học hoặc đang ngủ không thể giám sát nhà liên tục. Cần máy hoạt động tại nhà, nguồn điện và kết nối ổn định. Chi phí vận hành phụ thuộc công suất tăng thêm. Số kWh mỗi tháng xấp xỉ công suất trung bình tính bằng W nhân 24 nhân số ngày rồi chia 1.000.

Chỉ dùng bản thử để nghiên cứu và hỗ trợ xem lại. Không dùng làm phương tiện bảo vệ tính mạng hoặc tài sản duy nhất.
