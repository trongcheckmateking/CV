# Vận hành SafeVision 1.0 RC2 tại nhà

[Bảng nghiệm thu](../experiments/rc2.md) · [Hướng dẫn xem lại](../README.md) · [Kết quả nghiên cứu](../reports/SafeVision-Nghien-cuu.pdf#page=54)

## Ba cách sử dụng

1. Mở `dist/SafeVision.html` trong Chrome hoặc Edge trên laptop. **Xem lại 0.16** là luồng kiểm tra video cũ, có thể tua đến cảnh báo và xuất CSV. **Theo dõi** dùng được với video có sẵn, cảnh mẫu và webcam. **Nghiệm thu** tập hợp mười mục vào một bảng.
2. Để kiểm tra mà không cần camera, chọn **Theo dõi → Cảnh mẫu → Chạy thử**. Quan sát mã người, tư thế, mốc diễn biến rồi bấm **Tải nhật ký** trước khi đổi nguồn. Giữ 200 mốc gần nhất trong bộ nhớ. Với video, nhấn **Khoanh vùng nghỉ** và kéo trên ảnh trước khi chạy để đánh dấu giường hoặc ghế. Chú thích vùng nghỉ không xóa báo. Video có sẵn chạy theo thời gian nguồn, tốc độ xử lý có thể chậm hơn tốc độ phát.
3. Dùng **Bật webcam** trên máy có quyền truy cập thiết bị. Trang chỉ xin hình ảnh. Nhấn **Dừng** để nhả camera. Khi trang bị ẩn, ứng dụng dừng webcam. Trình duyệt có thể giới hạn quyền trong khung nhúng, hãy mở tệp tại máy hoặc dùng localhost. Luồng Imou dùng dịch vụ dưới đây.

## Chọn thuật toán

Chế độ tự chọn dùng tư thế và chuyển động khi tỷ lệ rộng/cao từ 1,36 và dùng bộ bám 0.16 ở khung hẹp. Đây là lựa chọn thăm dò dựa trên kết quả che khuất. Có thể chuyển thủ công trong **Thiết lập phiên** trước khi bắt đầu. Hai bộ xử lý không chia sẻ mã người. Mã chỉ có giá trị trong một phiên và có thể đổi sau che khuất. Thanh ngang dưới người đánh dấu độ cao cổ chân điển hình sau ít nhất năm mẫu đứng hợp lệ trong cùng một phần ba chiều ngang. Khi xoay camera hãy dừng và bắt đầu lại.

Để thử trên ảnh vuông hoặc video dọc, chọn **Tư thế và chuyển động · RC2**. Báo có chữ **Chuyển động** dùng thêm thay đổi hình ảnh. Khi không thể gán duy nhất một người, nhật ký có thể để trống mã. Kiểm tra toàn cảnh trong đoạn này. Camera di chuyển hoặc thay đổi ánh sáng có thể làm sai tín hiệu.

Bật **Theo dõi cả đồ vật** để dùng thêm YOLOX và ByteTrack. Ứng dụng kiểm tra đồ vật ban đầu đứng yên, sau đó đổi vị trí qua nhiều mẫu và có người ở gần trong hai giây gần nhất. Đồ vật chỉ bị che không đủ để phát báo. Một người dọn nhà cũng có thể gây báo. Giữ việc xác minh cho người xem.

Khi bật cả đồ vật và tự đổi nhịp, ứng dụng tìm thêm người trong các ô rộng sau 0,625 giây nếu đã thấy một người. Khi không thấy tư thế hoặc vừa thấy nhiều người, khoảng chờ giảm xuống 0,25 giây. Mỗi mẫu được xử lý vẫn chạy cả hai mô hình trên toàn ảnh. Có thể tắt **Tự đổi nhịp theo chuyển động** để quét ô trên mọi mẫu thiếu hai tư thế. Tốc độ xử lý trên giao diện tính theo thời gian thực từ khi nạp xong mô hình. Nhịp mục tiêu tính theo nguồn. Tệp nhật ký có số mẫu, số lượt YOLOX và số lượt chạy trong Worker.

## Dịch vụ tại máy

Cần Node.js từ 22.21 hoặc Node 24, Chrome hoặc Chromium và FFmpeg trên PATH. Chạy từ thư mục có `package.json`. Với mã tải từ GitHub, cài thư viện và dựng ứng dụng lần đầu. Nếu đã giải nén gói có sẵn `dist/SafeVision.html`, có thể bỏ lệnh dựng.

```sh
npm ci --ignore-scripts
npm run build
npm run monitor -- --file assets/fall-demo.mp4 --loop --seconds 30
npm run monitor -- --file assets/fall-demo.mp4 --seconds 6 --items
npm run test:stream
```

Lệnh thứ ba phát lại cảnh minh họa để thử dịch vụ. Dịch vụ nạp và chạy thử các mô hình trên ảnh trống trước khi mở nguồn. Chờ dòng nhật ký có trạng thái `start`. Thời lượng yêu cầu tính từ lúc đó. Lệnh thứ tư đo clip năm giây khi bật cả hai mô hình. Lệnh cuối dùng camera RTSP giả lập trong máy, ngắt sau 8,5 giây và kiểm tra có thêm mẫu sau khi kết nối lại. Nếu không tìm được Chrome, đặt `CHROME_PATH` thành đường dẫn trình duyệt.

### Kết nối Imou

Xác minh mẫu camera có hỗ trợ RTSP nội bộ. Chỉ dùng camera thuộc quyền quản lý và tài khoản đọc luồng. Không mở cổng Internet. Đặt biến môi trường `SAFE_RTSP` trong phiên riêng trên máy ở nhà theo địa chỉ nhà sản xuất cung cấp. Không nhập URL vào chat hay kho mã. Ví dụ PowerShell 7 dưới đây ẩn nội dung khi gõ, biến mất khi thoát khỏi lệnh.

```powershell
$env:SAFE_RTSP = Read-Host "Địa chỉ RTSP nội bộ" -MaskInput
try {
    npm run monitor -- --seconds 3600
} finally {
    Remove-Item Env:SAFE_RTSP -ErrorAction SilentlyContinue
}
```

FFmpeg nhận URL qua đối số tiến trình. Người có quyền xem tiến trình trên máy có thể thấy địa chỉ này. Dùng tài khoản hệ điều hành riêng. Tắt ghi hình âm thanh. Dịch vụ chỉ ghi số liệu và mốc, không ghi ảnh. Dùng `--items` để bật đồ vật, `--fixed` để đặt mục tiêu 5 mẫu/giây. Mặc định dịch vụ đổi nhịp theo chuyển động. Web mặc định 5 mẫu/giây. Khi quá tải, dịch vụ ưu tiên ảnh mới và đếm số ảnh bị thay thế.

Bỏ `--seconds` để chạy tới khi bấm Ctrl+C. Dịch vụ nối lại RTSP sau khi mất luồng với thời gian chờ tăng tới 30 giây. Khi nối lại, xóa trạng thái người, đồ vật và mốc đứng. Nhật ký `runs/watch/current.ndjson` xoay ở khoảng 1 MiB và giữ thêm một tệp trước. Không dùng nhật ký này như một kho lưu trữ lâu dài. Nếu tiến trình hoặc hệ điều hành dừng, cần khởi động lại dịch vụ.

### Thông báo

Trên web có thể chọn **Thông báo trên máy này** nếu trình duyệt cho phép. Để dùng Telegram ngoài web, chủ camera tự đặt `SAFE_BOT_TOKEN` và `SAFE_CHAT_ID` vào môi trường riêng, sau đó chạy `npm run monitor -- --telegram`. Chỉ bật khi người nhận đã đồng ý. Bot gửi loại cảnh báo, mã tạm nếu có và lời nhắc kiểm tra tại chỗ. Không gửi video, ảnh, URL camera hoặc tên tệp. Chống lặp theo loại và mã trong 30 giây. Mất mạng, quyền gửi không hợp lệ hoặc hàng đợi đầy có thể làm mất thông báo. Nhật ký tại máy vẫn được giữ.

## Đo trên ThinkPad

- Chạy thử ngắn, sau đó 1 giờ, 8 giờ và 72 giờ khi phù hợp. Với phiên 72 giờ dùng `npm run monitor -- --seconds 259200`. Ghi rõ mã CPU, chế độ nguồn, số luồng, góc, ánh sáng và người có mặt. Máy ngủ hoặc mang ra khỏi nhà sẽ làm gián đoạn.
- Mỗi 10 giây kiểm tra các trường `seconds`, `observed`, `frames`, `processed`, `dropped`, `reconnects` và `alarms`. Thời gian quan sát cộng các khoảng giữa hai lần phân tích liên tiếp tối đa 0,65 giây. Không cộng khi ngắt luồng. Khung bị bỏ chủ động do chọn nhịp tách khỏi số ảnh bị thay thế vì chưa xử lý kịp.
- Để kiểm tra số khung, đối chiếu `frames = processed + dropped + skipped + pending`. FFmpeg lấy 8 hình/giây. Quyết định đổi nhịp dùng thứ tự hình đầu ra của FFmpeg để tránh sai số do đường ống giao ảnh theo đợt. Độ trễ và gián đoạn vẫn dựa trên đồng hồ tại máy. `pending` là mẫu chưa hoàn tất khi ghi thống kê. `posePasses` gồm toàn ảnh và các ô của nhánh chuỗi, để trống ở nhánh 0.16. `objectRuns` và `workerRuns` đếm lượt YOLOX và phần chạy song song. `avgMs` là thời gian xử lý trung bình một mẫu. `maxDelayMs` tính từ lúc nhận JPEG đến khi có kết quả, không bao gồm truyền từ camera.
- Với Python 3 và psutil, chạy `python scripts/watch-resource.py assets/fall-demo.mp4 --seconds 30` để so hai chế độ trên cùng máy. Số lõi tương đương là tổng giây CPU của cây tiến trình chia cho giây thực. RSS đỉnh có thể đếm trùng vùng nhớ chia sẻ. Đây là phép đo gần đúng, không đo điện năng.
- Cần người kiểm tra độc lập cả lúc có và không có cảnh báo. Tính số báo nhầm trên 24 giờ bằng số báo nhầm nhân 86.400 rồi chia số giây thật sự quan sát. Ghi cả lượt ngã bị bỏ sót, mất kết nối và độ trễ tới thiết bị nhận. Không tự diễn ngã để thử. Chưa xác thực sử dụng như hệ thống bảo vệ tính mạng hoặc tài sản.
