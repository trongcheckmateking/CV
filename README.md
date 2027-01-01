# SafeVision · CV

**Đồ án thạc sĩ môn Thị giác máy tính** · Bản thử nghiệm 1.0 RC2 · Xem lại video và theo dõi tại máy

[Đọc báo cáo nghiên cứu về phát hiện té ngã (PDF, 58 trang)](reports/SafeVision-Nghien-cuu.pdf) · [Tải bản Word](reports/SafeVision-Nghien-cuu.docx)

SafeVision giúp người xem tìm nhanh đoạn video có dấu hiệu té ngã, đồ vật di chuyển hoặc vùng đặt đồ thay đổi kéo dài. Người xem bấm vào mốc thời gian, xem lại video gốc, đánh dấu đúng hoặc báo nhầm và xuất CSV.

Ứng dụng chạy trong Chrome hoặc Edge trên máy cá nhân. Hai mô hình, mã và WebAssembly nằm cùng một tệp HTML. Video không được gửi đến máy chủ.

> [!IMPORTANT]
> Đây là bản thử nghiệm phục vụ nghiên cứu. Một vùng thay đổi có thể do bóng đổ hoặc che khuất. Ứng dụng không xác định hành vi trộm cắp, không chẩn đoán đột quỵ và không gọi cứu hộ. Kết quả trống vẫn có thể bỏ sót sự kiện. Chưa có giám sát trực tiếp 24/7.

## Bản tích hợp 1.0 RC2

[Bảng nghiệm thu một trang](reports/SafeVision-Nghiem-thu.pdf) · [Số liệu 10 mục](experiments/rc2.md) · [Báo cáo, biểu đồ và dữ liệu](reports/) · [Chạy webcam, Imou và dịch vụ tại máy](docs/monitor.md)

**Theo dõi → Cảnh mẫu → Chạy thử** để kiểm tra mã người và diễn biến sau ngã. Chọn **Tư thế và chuyển động · RC2** để chạy nhánh mới trên cả video hẹp. Chế độ tự chọn tiếp tục dùng 0.16 khi tỷ lệ rộng/cao dưới 1,36. Nhấn **Nghiệm thu** để xem bảng trong ứng dụng.

| Phép thử | RC1 | RC2 |
|---|---|---|
| Chuỗi quan sát đã lưu, 124 clip cũ | 36/54 ca đúng | 52/54 ca đúng, 4 mốc thừa như RC1 |
| Giải mã trực tiếp cùng 124 clip | 26/54 | 50/54 |
| 58 video từ những lần quay bổ sung | 18/34 | 29/34, gồm 14/17 ở góc 2 |
| Hai mô hình, cảnh mẫu 5 giây trên Cloud | 17/40 (16–17) | 34/40 (29–34) |

Hai dòng đầu dùng cùng video với đầu vào khác nhau. Đã dùng nhóm này để sửa lỗi. Các lần quay bổ sung vẫn dùng ba người và phòng cũ. Xem [cách đo và giới hạn](experiments/rc2.md). Gõ `node scripts/rc2-data.js check` sau khi cài thư viện để tính lại 15 bảng từ CSV.

Webcam cần cấp quyền tại máy. Luồng RTSP và Telegram cần cấu hình riêng trong dịch vụ tại nhà. Không có tin nhắn nào được gửi theo mặc định. Camera Imou thật, ThinkPad và thời gian chạy 72 giờ vẫn cần kiểm tra.

## Chạy trong vài phút

Tải gói **SafeVision-offline** từ mục **Artifacts** của một [lần chạy GitHub Actions thành công](https://github.com/trongcheckmateking/CV/actions/workflows/check.yml) cho bản 1.0 RC2, giải nén toàn bộ gói và mở `dist/SafeVision.html` bằng Chrome hoặc Edge mới trên laptop. GitHub yêu cầu đăng nhập để tải gói và giữ gói trong 14 ngày. Khi dùng ứng dụng không cần cài Node.js, Python, GPU rời hay mở cổng camera.

**Thử cảnh Hai người** bằng cách chọn **Hai người** rồi bấm **Phân tích video**. Một người mặc áo cam đi ngang và ngã cạnh người đang đọc sách. Chọn mốc báo trong bảng và bật **Hiện khung AI** để xem tư thế được chọn. Bảng so sánh mốc báo đầu của các luật 0.7–0.16 trên cùng video. Để chạy lại 0.15, tắt **Lọc đi sát mép và tách cảnh báo theo người** rồi phân tích lại. Để chạy lại 0.14, tắt **Ngã ngửa khi chân bị khuất** rồi phân tích lại. Để chạy lại 0.13, tắt **Tìm lại sau che và xét ngã sát mép dưới** rồi phân tích lại. Để thử lại 0.12, tắt **Lọc cúi nhặt đồ và bám lại sau khuất**. Để thử lại 0.11, tắt **Bám hai người cùng lúc** rồi phân tích lại. Để thử lại 0.10, tắt **Ngã từ ghế và ngã nhanh** rồi phân tích lại. Để thử lại 0.9, tắt **Ngã chống gối khi khuất chân** rồi phân tích lại. Để chạy lại đầy đủ 0.8, tắt **Kiểm tra ngồi xổm và bám người** rồi phân tích lại. Để thử lại 0.7, tắt **Xét khụy gối và cúi nhặt đồ**. Để thử 0.6, tắt **Tìm lại khi mất dấu** rồi chạy lại và xem số mẫu thấy thân. Tắt **Bám người theo thời gian** để thử bản 0.5. Mẫu được vẽ bằng mã và chỉ dùng để kiểm tra giao diện cùng luồng suy luận.

**Thử cảnh Ngã chéo** bằng cách bấm **Phân tích video** trên cảnh **Ngã chéo về phía camera** dài 5 giây. Trong lần thử với Chromium, bản 0.4 bỏ sót và 0.5 báo ở giây 3,0. Chọn mốc trong bảng để dừng đúng lúc báo hoặc bấm nút phát ở thẻ sự kiện để xem cả chuyển động. Đường vàng nét đứt cho biết hướng của vùng ảnh thay đổi. Tắt **Hiện khung AI** để đối chiếu với hình gốc.

Bấm **Góc gần** hoặc **Góc xa** để đổi mẫu. Cả bốn video minh họa được vẽ bằng mã và chạy cùng mô hình với video cá nhân. Xem [kết quả nghiên cứu 0.5](experiments/v0.5.md) để biết hiệu quả theo từng góc camera.

Để tự tạo tệp từ mã nguồn, cài **Node.js 24 LTS** và Git. Chạy các lệnh dưới đây trong Terminal hoặc PowerShell.

```sh
git clone https://github.com/trongcheckmateking/CV.git
cd CV
npm ci --ignore-scripts
npm test
npm run build
```

Mở **`dist/SafeVision.html`**. Trên Windows có thể dùng `Start-Process .\dist\SafeVision.html` trong PowerShell. Lần đóng gói đầu cần Internet để tải thư viện và mô hình. Các lần sau dùng bản lưu đã kiểm tra SHA-256 trong `.cache/`. Tệp `src/ui/index.html` là khuôn giao diện dùng lúc đóng gói.

Để chạy qua HTTP sau khi đóng gói, dùng `npm run preview` rồi mở [trang trên máy](http://127.0.0.1:3000/). Ứng dụng nằm tại `/` và `/SafeVision.html`. Lệnh dựng cũng tạo [bảng trên máy](http://127.0.0.1:3000/results). Máy chủ đọc tệp khi khởi động, nên cần khởi động lại sau khi dựng bản mới.

Để tạo gói đầy đủ từ một bản Git sạch, chạy `npm run check` rồi `python scripts/package-offline.py` với Python 3. Tệp `dist/SafeVision-1.0-RC2.zip` gồm mã nguồn ở commit hiện tại, ứng dụng HTML, bảng kết quả, bốn cảnh mẫu tổng hợp và thư mục `reports/`. GitHub Actions tạo gói tương đương sau khi kiểm thử. Video gốc của bên thứ ba, dữ liệu riêng và cấu hình camera không nằm trong gói.

## Thử với webcam hoặc Imou

1. Quay một clip cố định 30–60 giây bằng webcam hoặc xuất video từ ứng dụng Imou. Ưu tiên MP4 H.264 hoặc WebM. Chỉ quay người đã đồng ý. Tắt chế độ tự xoay camera.
2. Để balo đứng yên và thấy rõ trong vài giây đầu. Quay một clip di chuyển balo chậm sang bên rồi đặt xuống trong tầm nhìn và một clip đối chứng chỉ có người đi ngang. Tránh che kín balo.
3. Mở video, bật **Theo dõi đồ vật** và chọn **Balo**. Có thể khoanh sát balo ở khung hình đầu nếu muốn đánh dấu khi tâm vật ra khỏi vùng. Khi khoanh, ứng dụng cũng đo thay đổi màu của vùng đó.
4. Giữ **Tìm dấu hiệu té ngã** để chạy cùng lúc hai mô hình. Dùng **Đo tốc độ** để thử 3, 5 và 8 FPS rồi **Tải kết quả JSON**. Bắt đầu với **5 FPS** và bấm **Phân tích video**. Giảm nhịp khi máy chậm có thể khiến ứng dụng bỏ qua chuyển động nhanh.
5. Bấm mốc để phát từ ba giây trước lúc xuất hiện dấu hiệu. Đánh giá từng cảnh và **Xuất CSV** trước khi chuyển video hoặc chạy lại. Kết quả chỉ nằm trong bộ nhớ của tab cho tới khi tải xuống.
6. Dùng cảnh đi, cúi và ngồi xuống để kiểm tra báo nhầm. Lấy mẫu ngã từ bộ dữ liệu nghiên cứu được cấp phép. **Không tự ngã để quay thử.**

**Lọc đi sát mép và tách cảnh báo theo người** bật sẵn trong 0.16. Khi tư thế thay đổi bất thường sát biên, ứng dụng có thể chờ thêm để xem người đó có tiếp tục đi thẳng vào trong khung hình hay không. Bấm mốc đã lọc dưới bảng để kiểm tra lại, nhất là khi người ngã nhẹ rồi đứng dậy nhanh. Nếu hai người cùng hạ thân, hãy kiểm tra mã từng người. Ứng dụng có thể giữ hai thẻ cùng thời điểm khi có đủ bằng chứng. [Quy tắc và giới hạn](docs/architecture.md#đi-sát-mép-và-tách-cảnh-báo-ở-bản-016).

**Ngã ngửa khi chân bị khuất** bật sẵn trong 0.15. Ứng dụng tìm thân khi người hạ nhanh, sau đó kiểm tra vai, hông và chân qua hai mẫu. Nếu cùng một cú ngã có hai mốc sát nhau và đủ điều kiện gộp, thẻ có nút **Xem mốc đã gộp**. Mốc thứ hai nằm trong cột `ghi_chu` của CSV. Cảnh có khớp ngoài ảnh và tỷ lệ thân bất thường có thể được nhắc **Cần kiểm tra lại**. [Cách hoạt động](docs/architecture.md#ngã-ngửa-khi-chân-bị-khuất-ở-bản-015).

**Tìm lại sau che và xét ngã sát mép dưới** bật sẵn trong 0.14. Khi người hiện lại, ứng dụng thử tìm thêm tư thế ở vị trí cũ và ghép mã nếu không có người khác cạnh tranh. Mã chỉ dùng trong video hiện tại. Mã bắt đầu bằng L là tạm thời. Việc ghép mã giúp xem lại. Cảnh báo mới cần có hai bước hạ thân và tư thế gần ngang sát mép dưới. [Cách hoạt động](docs/architecture.md#tìm-lại-sau-che-và-xét-ngã-sát-mép-dưới-ở-bản-014).

**Lọc cúi nhặt đồ và bám lại sau khuất** bật sẵn từ 0.13. Khi thấy người cúi tại chỗ, ứng dụng có thể chờ khoảng 1,2 giây để kiểm tra cùng người đứng lên. So sánh dòng 0.12 và 0.13, chọn từng mốc đã lọc để kiểm tra nguy cơ bỏ sót ngã nhẹ. Khi bị khuất ngắn, ứng dụng thử nối lại số quỹ đạo. Bật thêm **Gợi ý mã cũ theo màu áo** và **Hiện khung AI** để xem gợi ý như `#3 ≈ #1`. Không dùng màu áo để quyết định báo ngã. [Cách hoạt động](docs/architecture.md#cúi-nhặt-đồ-và-bám-lại-ở-bản-013).

**Bám hai người cùng lúc** bật sẵn từ 0.12 khi bật đủ các bước tư thế. Giữ ảnh gốc, tìm thêm người gần chuyển động và lưu lịch sử riêng cho tối đa hai người. Bật **Hiện khung AI** để xem số quỹ đạo, người ưu tiên màu xanh lá và người còn lại màu xanh dương. Mã có thể đổi sau khi khuất. Báo toàn cảnh không có mã người trong CSV. [Xem cơ chế](docs/architecture.md#bám-hai-người-cùng-lúc-ở-bản-012).

**Bám người theo thời gian** là bước nền. Nhánh toàn cảnh ước lượng tối đa ba tư thế, chọn một quỹ đạo và xóa lịch sử phát hiện ngã khi chuyển mục tiêu. Số lần khởi tạo lại ở cuối phiên bao gồm cả trường hợp mất dấu lâu. Có thể chọn sai hoặc không phát hiện người khác trong cùng khung hình. Tắt tùy chọn để dùng một tư thế và xem lại bảng so sánh 0.2–0.5.

**Tìm lại khi mất dấu** bật sẵn khi bám người và tìm xa cùng hoạt động. Khi không thấy người đang bám, bản 0.7 thử tư thế trên ảnh cắt quanh quỹ đạo cũ. Số mẫu nhờ quét bổ sung nằm trong tổng số mẫu tìm lại. Ứng dụng có thể chạy chậm hơn và vẫn bám nhầm khi người đi cắt ngang. Xem [chi tiết thuật toán](docs/architecture.md#tìm-lại-khi-mất-dấu-ở-bản-07).

**Tìm người ở xa** được bật sẵn khi mở ứng dụng. Chế độ này sử dụng ảnh đầu làm nền và thử tìm tư thế trong vùng chuyển động nhỏ khi mất dấu. Đặt camera cố định và ưu tiên clip có khung hình đầu trống. Nếu đổi từ mẫu góc gần sang video riêng, kiểm tra lại tùy chọn vì mẫu gần sẽ tắt tìm xa. Có thể tắt tìm xa để giảm tải CPU và đối chiếu với cách phân tích thông thường.

**Xét khụy gối và cúi nhặt đồ** bật sẵn khi dùng tìm lại. Ứng dụng kiểm tra tốc độ hạ vai và hông, khoảng cách dọc từ hông tới gối và thời gian giữ thấp. Khi tay hạ gần gối và chân vẫn ở chỗ cũ, một số cảnh báo được giữ lại tối đa một giây để kiểm tra người đó có đứng thẳng trở lại. Bấm vào mốc ở dòng 0.7 để xem cảnh mà 0.8 có thể đã loại. Nên bắt đầu ở 5 FPS.

**Kiểm tra ngồi xổm và bám người** bật sẵn cùng tùy chọn khụy gối. Bản 0.9 tìm thêm tình huống người hạ sâu theo đường chéo. Khi thân thẳng và chân vẫn ở chỗ cũ, ứng dụng có thể chờ tối đa một giây để kiểm tra người đã đứng lại hay chưa. Bấm từng mốc đã lọc để kiểm tra nguy cơ bỏ sót. Quỳ nhanh vẫn có thể tạo báo nhầm. Xem [cách xử lý trong 0.9](docs/architecture.md#ổn-định-khung-hình-và-quyết-định-ở-bản-09).

**Ngã chống gối khi khuất chân** bật sẵn cùng **Kiểm tra ngồi xổm và bám người**. Bản 0.10 kiểm tra hông hạ nhanh so với mức gối lúc đứng, hướng chuyển động và thời gian giữ thấp. Nếu tư thế giống ngồi xổm, ứng dụng có thể chờ thêm tối đa một giây để xác nhận đứng lại. Chọn mốc đã lọc để kiểm tra cả trường hợp ngã nhẹ rồi tự đứng dậy. Xem [quy tắc và giới hạn](docs/architecture.md#ngã-chống-gối-khi-khuất-chân-ở-bản-010).

**Ngã từ ghế và ngã nhanh** bật sẵn khi dùng **Ngã chống gối khi khuất chân**. Bản 0.11 xét vai, hông và vùng chuyển động để nhận ra thay đổi nhanh từ tư thế ngồi hoặc đứng. Ứng dụng chưa xác minh có ghế trong ảnh. So sánh các dòng **v0.10** và **v0.11** trên cùng quỹ đạo, bấm vào từng mốc báo để xem lại. Xuất CSV để giữ cấu hình và lý do báo. Xem [năm quy tắc và giới hạn](docs/architecture.md#ngã-từ-ghế-và-ngã-nhanh-ở-bản-011).

**Xét vùng thứ hai** bật sẵn khi dùng tìm xa. Nếu vùng khác nền lớn nhất không bám theo người, tùy chọn này cho phép kiểm tra thêm một vùng nhỏ hơn. Nếu hay báo nhầm, thử tắt riêng tùy chọn này. CSV lưu cấu hình của lần phân tích.

## Chế độ xem lại 0.16 làm được gì?

| Tính năng | Cách làm | Giới hạn |
|---|---|---|
| Nghi té ngã | Kết hợp MediaPipe Pose Lite, chuyển động và hướng của hai vùng khác nền lớn nhất để tìm ngã ngang, ngã chéo, khụy gối, ngã từ ghế, ngã sát mép dưới, ngã ngửa và hạ thân nhanh | Tối đa hai quỹ đạo tại mỗi thời điểm, camera cố định. Ca thiếu dữ liệu cuối clip được ghi riêng để xem lại |
| Đồ vật di chuyển | YOLOX-Nano và ByteTrack theo dõi xe đạp, xe máy, balo, túi xách, vali, chai, laptop và điện thoại | Vật cần hiện rõ và đứng yên lúc đầu. Chỉ mất dấu sẽ không tạo sự kiện di chuyển |
| Vùng thay đổi | So sánh màu với mẫu gốc, lọc theo thời gian, kiểm tra người che vùng khi bật tư thế | Một vùng cố định. Ánh sáng hoặc camera rung có thể gây nhầm |
| Xem lại và đánh giá | Phát lại khung xương và hộp đồ vật, lý do báo, so sánh mốc báo 0.7–0.16 khi bật đủ tùy chọn hoặc 0.2–0.5 khi tắt bám người, nhãn người xem và CSV | Cần gán nhãn độc lập để đếm sự kiện bị bỏ sót |
| Hiệu năng | Đo tối đa 5 giây đầu, 3 lượt ở mỗi nhịp, xuất JSON | Dùng lệnh `benchmark` để đo thêm CPU và RAM |

### Kết quả thử nghiệm 0.16

[Đề cương](experiments/v0.16-protocol.md) · [Kết quả trên 755 đầu vào](experiments/v0.16.md) · [Tạo bảng ngoại tuyến](data/README.md#đo-bản-016) · [Báo cáo trang 47–50](reports/SafeVision-Nghien-cuu.pdf#page=47)

| Phép thử | 0.15 | 0.16 |
|---|---:|---:|
| Camera 2, cảnh đi bộ báo nhầm trên nhóm đã biết | 2/35 | 0/35 |
| Camera 2, ca ngã có báo trong nhãn trên nhóm đã biết | 113/113 | 113/113 |
| Camera 2, cảnh nhặt đồ báo nhầm trên nhóm đã biết | 1/39 | 1/39 |
| Mỗi góc, ca ngã có báo trong nhãn trên 18 cặp giữ riêng | 10/10 | 10/10 |
| Mỗi góc, cảnh đi bộ báo nhầm trên 18 cặp giữ riêng | 0/8 | 0/8 |
| Hai người có báo cùng mốc, đúng cả hai trên chuỗi tư thế mô phỏng | 0/12 | 12/12 |
| Cảnh ghép từ video thật có đủ hai mã và hai báo đúng | 0/10 | 0/10 |

Trên 264 cặp UP-Fall đã biết, bộ lọc loại hai báo nhầm khi S14 và S17 đi sát mép camera 2. Mẫu số 35 tính tất cả cảnh đi bộ. Còn một báo nhầm khi S14 nhặt đồ trong 151 cảnh sinh hoạt ở góc này. Trên nhóm giữ riêng, hai bản có cùng kết quả.

**Giới hạn khi có hai người.** Trên mười cảnh ghép, mỗi phiên bản chỉ tạo một thẻ thiếu mã trong cả nhóm, không có lần gộp nào. Chỉ 29/500 mẫu có mã đang thấy ở cả hai phía. Cần thử thêm video hai người ở chung phòng có nhãn riêng từng người.

### Kết quả thử nghiệm 0.15

[Đề cương](experiments/v0.15-protocol.md) · [Kết quả trên 719 đầu vào](experiments/v0.15.md) · [Tạo bảng ngoại tuyến](data/README.md#đo-bản-015)

| Ca ngã có báo trong nhãn gốc | 0.14 | 0.15 | Sinh hoạt có báo ở 0.15 |
|---|---:|---:|---:|
| 36 cặp đã biết, góc 1 | 16/16 | 16/16 | 0/20 |
| 36 cặp đã biết, góc 2 | 13/16 | **16/16** | 0/20 |
| 23 cặp giữ riêng, góc 1 | 12/12 | 12/12 | 0/11 |
| 23 cặp giữ riêng, góc 2 | 12/12 | 12/12 | 1/11 |

Trên các cặp giữ riêng, hai phiên bản đều báo nhầm một cảnh đi bộ ở góc 2 và báo hai lần cho một lần ngã. Giao diện 0.15 hiện gộp hai mốc này vào một thẻ, vẫn giữ cảnh đi bộ để xem xét. Bảng nghiên cứu giữ các mốc ban đầu. Mỗi cặp là một hành động ở hai góc. Người và căn phòng đã xuất hiện trong tập phát triển.

Trên máy Cloud ở 5 mẫu/giây, hai đoạn ngắn đạt 0,67× và 1,14× tốc độ phát. Chưa đo trên ThinkPad. Xem trang 43–46 trong [báo cáo](reports/SafeVision-Nghien-cuu.pdf).

### Kết quả thử nghiệm 0.14

[Đề cương](experiments/v0.14-protocol.md) · [Kết quả trên 673 đầu vào](experiments/v0.14.md) · [Tạo bảng ngoại tuyến](data/README.md#đo-bản-014)

| Phép đo | 0.13 | 0.14 |
|---|---:|---:|
| Đúng mã ngay khi gỡ che mô phỏng | 5/28 | **23/28** |
| Đúng mã cả ba mẫu liên tiếp | 5/28 | **17/28** |
| Chưa thấy người ở mẫu đầu | 10/28 | **3/28** |
| Từ ghế trong nhãn, lần 3 góc 1 đã biết | 11/12 | **12/12** |
| Nhóm giữ riêng, ngã trong nhãn góc 1 | 16/16 | 16/16 |
| Nhóm giữ riêng, ngã trong nhãn góc 2 | 13/16 | 13/16 |
| Nhóm giữ riêng, sinh hoạt bị báo mỗi góc | 0/20 | 0/20 |

Các lượt che mô phỏng dùng 12 video đã biết. Mốc mới duy nhất nằm ở giây 2,8 trong ca S4 từ ghế lần 3 góc 1. Trên 72 video giữ riêng, kết quả cảnh báo không đổi. Góc 2 bỏ sót S4 ngã ngửa và hai lần ngã từ ghế của S12. Đây là lần quay khác của những người đã biết, chưa có kiểm chứng trên camera gia đình.

### Kết quả thử nghiệm 0.13

[Đề cương](experiments/v0.13-protocol.md) · [Kết quả trên 601 đầu vào](experiments/v0.13.md) · [Tạo bảng ngoại tuyến](data/README.md#đo-bản-013) · [Báo cáo, trang 35–38](reports/SafeVision-Nghien-cuu.pdf#page=35)

**Camera 2 phát hiện thêm ca ngã từ ghế của S6 ở giây 1,6 trong lần quay thứ hai.** Trong lần quay thứ ba được giữ riêng, hai góc giữ nguyên số ca ngã có báo và góc 1 loại thêm một báo nhầm khi nhặt đồ. Cùng người và phòng ở hai lượt. Hai góc được xử lý riêng.

| UP-Fall ở 5 mẫu/giây | 0.12 góc 1 → 0.13 | 0.12 góc 2 → 0.13 |
|---|---:|---:|
| Lần 2 · Ngã từ ghế trong nhãn | 12 → 12 / 12 | 11 → **12 / 12** |
| Lần 2 · Nhặt đồ báo nhầm | 4 → **0 / 12** | 1 → **0 / 12** |
| Lần 3 · Ngã từ ghế trong nhãn | 11 → 11 / 12 | 12 → 12 / 12 |
| Lần 3 · Nhặt đồ báo nhầm | 1 → **0 / 12** | 0 → 0 / 12 |

Góc 1 còn sót S4 sát mép dưới ở lần 3. Góc 2 vẫn báo nhầm S14 nhặt đồ và đi bộ ở lần 1. Khi chỉ bỏ bốn mẫu tư thế, số lượt giữ đúng mã tăng từ 0/24 lên 19/24. Khi che giữa ảnh bằng dải xám, chỉ giữ mã 5/28. Có thêm 9 gợi ý đúng theo màu áo trong 13 lần đổi mã, 10 lượt còn thiếu tư thế ngay sau khi gỡ che. Chưa kiểm chứng ở nhà.

### Kết quả thử nghiệm 0.12

[Đề cương](experiments/v0.12-protocol.md) · [Kết quả trên 531 đầu vào](experiments/v0.12.md) · [Tạo bảng ngoại tuyến](data/README.md#đo-bản-012) · [Báo cáo, trang 31–34](reports/SafeVision-Nghien-cuu.pdf#page=31)

**Camera 2 nhận thêm cả bốn lần ngã từ ghế từng bỏ sót.** Đó là dữ liệu đã dùng để phát triển. Ở lần quay thứ hai của cùng 12 người, camera 2 nhận thêm một ca ngã và báo nhầm thêm một lần nhặt đồ. Cả hai góc giữ 0/12 báo nhầm khi ngồi bình thường trong từng lượt.

| UP-Fall ở 5 mẫu/giây | 0.11 | 0.12 |
|---|---:|---:|
| Lần 1 · Từ ghế trong nhãn góc 2 | 8/12 | **12/12** |
| Lần 1 · Năm kiểu ngã trong nhãn góc 2 | 54/61 | **60/61** |
| Lần 1 · Chọn nhầm người ngồi cạnh trong bốn ca bỏ sót | 29/39 mẫu | **4/39 mẫu** |
| Lần 2 · Từ ghế trong nhãn góc 2 | 10/12 | **11/12** |
| Lần 2 · Nhặt đồ báo nhầm góc 2 | 0/12 | 1/12 |
| Lần 2 · Nhặt đồ báo nhầm góc 1 | 4/12 | 4/12 |

Góc 1 giữ 12/12 lần ngã từ ghế ở cả hai lượt. Phép kiểm tra vị trí chỉ có một lượt đánh dấu. Chưa xác nhận tính liên tục của mã người. Trong 96 video chạy trực tiếp và 435 đầu vào chấm lại từ quan sát, chưa có video từ gia đình người dùng. Hai đoạn 5 giây trên máy Cloud đạt 0,86× và 1,71× ở 5 mẫu/giây. Chưa đo trên ThinkPad.

### Kết quả thử nghiệm 0.11

[Đề cương](experiments/v0.11-protocol.md) · [Kết quả trên 459 đầu vào](experiments/v0.11.md) · [Tạo bảng ngoại tuyến](data/README.md#đo-bản-011) · [Báo cáo, trang 26–30](reports/SafeVision-Nghien-cuu.pdf#page=26)

Số lần báo **trong khoảng nhãn gốc** ở 5 mẫu/giây. Nhãn ngắn có thời lượng tối đa một giây. Tách nhóm đã đo ở bản cũ khỏi năm người mới S13–S17.

| Nhóm và chỉ số | 0.10 | 0.11 |
|---|---:|---:|
| S6–S9, từ ghế góc 2 | 1/3 | **2/3** |
| S6–S9, ngã ngắn góc 2 | 0/2 | **2/2** |
| S6–S9, mọi kiểu ngã góc 2 | 10/17 | **16/17** |
| S13–S17, từ ghế góc 2 | 3/5 | 3/5 |
| S13–S17, ngã ngắn góc 2 | 0/2 | **1/2** |
| S13–S17, mọi kiểu ngã góc 2 | 19/25 | **21/25** |
| S13–S17, mọi kiểu ngã góc 1 | 23/25 | **24/25** |

Ở góc 2, bản mới nhận thêm S9 từ ghế. Trên người mới, hai cảnh góc 2 chuyển từ báo muộn sang đúng nhãn, số video có báo vẫn là 21/25. Mỗi góc còn báo nhầm 2/30 sinh hoạt. Cả hai bản đều không báo nhầm năm video tập ngồi xổm bổ sung. Giữ toàn khung khi chạy ứng dụng. [Thử che hai mép](experiments/v0.11.md#che-hai-mép-ảnh-để-kiểm-tra-giả-thuyết-bám-nhầm) gợi ý cần kiểm tra người được bám.

Khi chọn 5 mẫu/giây, bản mới đạt 0,85× thời gian thực trên năm giây đầu của một clip 224 × 224 ở Cloud. Chưa đo trên ThinkPad. Dùng bản này để phân tích tệp ghi sẵn.

### Kết quả thử nghiệm 0.10

[Đề cương](experiments/v0.10-protocol.md) · [Kết quả trên 344 đầu vào](experiments/v0.10.md) · [Chạy lại và dựng bảng ngoại tuyến](data/README.md#đo-bản-010) · [Báo cáo, trang 22–25](reports/SafeVision-Nghien-cuu.pdf#page=22)

| 5 mẫu/giây | 0.9 | 0.10 |
|---|---:|---:|
| Ngã chống gối camera 1, đo lại S2–S5 | 1/4 | **3/4** |
| Mọi kiểu ngã camera 1, đo lại S2–S5 | 15/19 | **17/19** |
| Ngã chống gối camera 2, đo lại S2–S5 | 4/4 | 4/4 |
| Ngã chống gối S6–S9, từng góc | 3/4 | 3/4 |
| Mọi kiểu ngã S6–S9, camera 1 | 15/17 | **16/17** |
| Mọi kiểu ngã S6–S9, camera 2 | 13/17 | 13/17 |
| Báo nhầm khi tập ngồi xổm | 2/4 | **0/4** |
| Báo nhầm trên cảnh ngồi xổm do AI tạo | 1/10 | 1/10 |

Camera 1 nhận thêm S4 và S5 ngã chống gối, cả hai đúng khoảng nhãn. Ở nhóm người mới S6–S9, ca tăng thêm là S8 ngã từ ghế. Cả hai góc vẫn bỏ sót S7 ngã chống gối. Loại 8/44 cặp vì thiếu dữ liệu hoặc không khớp. Mỗi góc còn 17 lần ngã và 19 cảnh sinh hoạt. Không có báo nhầm trên 19 cảnh này. Ở nhóm đo lại, camera 1 vẫn báo nhầm S4 nhặt đồ.

Bốn cảnh tập đều được dùng trong phát triển. Chưa thể suy rộng kết quả 0/4 ra camera nhà. Ở 8 mẫu/giây, chỉ phát hiện 1/4 ca chống gối góc 1 của nhóm phát triển, nguồn chỉ có 5 FPS. Nên thử 5 mẫu/giây trước.

### Kết quả thử nghiệm 0.9

[Đề cương](experiments/v0.9-protocol.md) · [Kết quả và các ca sai](experiments/v0.9.md) · [Chạy lại và dựng bảng so sánh ngoại tuyến](data/README.md#đo-bản-09)

Sau khi khóa mã, hai bản xử lý cùng hình ảnh của bốn người mới S2–S5. Mỗi camera quay cùng 19 lần ngã và 24 hoạt động sinh hoạt. Loại một cặp vì số khung không khớp với dữ liệu thời gian. Chưa đủ 20 lần ngã mỗi góc như dự kiến.

| Người mới UP-Fall | 0.8 | 0.9 |
|---|---:|---:|
| Có báo khi ngã ở góc 1 | 15/19 | 15/19 |
| Có báo khi ngã ở góc 2 | 17/19 | 17/19 |
| Hai góc cùng báo khi ngã | 13/19 | 13/19 |
| Báo nhầm góc 1 và góc 2 | 1/24 và 0/24 | 1/24 và 0/24 |
| Mẫu thiếu thân ở góc 2 | 86/2.150 | 75/2.150 |

Trên người mới, 0.9 báo sớm hơn 0,4 giây ở một ca và giảm mất dấu trong một clip. Số ca phát hiện không tăng. Góc 1 chỉ nhận ra 1/4 lần ngã chống gối. Trên bốn cảnh tập ngồi xổm bổ sung, hai bản cùng báo nhầm 2/4.

Trên 172 video phát triển, S10 tăng từ 3/5 lên 4/5. S11–S12 giữ 10/10 mỗi góc, URFD giữ 30/30. Ở sáu kịch bản Montréal góc 8, cả hai bản chỉ khớp 1/5 lần ngã. Cần xem lại video gốc, kể cả khi không có cảnh báo.

### Kết quả thử nghiệm 0.8

[172 video ở 5 FPS](experiments/v0.8.md), đối chiếu trên cùng quan sát. Mười lần ngã diễn tập của hai người trong UP-Fall được quay ở hai góc. Không cộng thành 20 ca độc lập.

| S11 và S12 | 0.7 | 0.8 |
|---|---:|---:|
| Ngã có báo, góc 1 | 7/10 | **10/10** |
| Ngã có báo, góc 2 | 9/10 | **10/10** |
| Hai góc cùng báo | 7/10 | **10/10** |
| Sinh hoạt bị báo, góc 1 và 2 | 1/12 và 0/12 | **0/12 và 0/12** |

Nếu chỉ chấm trong khoảng nhãn gốc, 0.8 đạt 9/10 và 8/10. Hai lần nhặt đồ từng bị báo ở S1 và S12 đều được loại sau 0,8 giây. Tất cả mốc báo 0.8 trên 66 video UP-Fall khớp khi chạy lại. Vị trí người được bám dao động giữa 52 và 56 mốc đúng trong 60 mốc. S10 còn bỏ sót 2/5 clip ngã. Sáu kịch bản được chọn của Montréal góc 8 vẫn chỉ khớp 1/5 lần ngã. Đây là dữ liệu phát triển, chưa xác thực trên camera gia đình.

### Kết quả thử nghiệm 0.7

Trên 60 mốc đã gán nhãn vùng ở camera 2 UP-Fall, bản mới **giảm mất dấu từ 22 xuống 4**. Số mốc thuộc vùng ghế giảm từ 6 xuống 0, số mốc đúng vùng thân tăng từ 32 lên 56. Đây là dữ liệu phát triển của hai người. Chưa kiểm tra danh tính liên tục hoặc độ chính xác trên người mới.

| Cùng 136 đầu vào | 0.6 chạy lại | 0.7 |
|---|---:|---:|
| S11, S12 góc 1 · ngã có báo / sinh hoạt báo nhầm | 7/10 · 1/12 | 7/10 · 1/12 |
| S11, S12 góc 2 · ngã có báo / sinh hoạt báo nhầm | 9/10 · 0/12 | 9/10 · 0/12 |
| S1 và S10 góc 1 · ngã có báo / sinh hoạt báo nhầm | 7/10 · 1/12 | 7/10 · 1/12 |
| URFD · ngã có báo / sinh hoạt báo nhầm | 28/30 · 0/40 | 30/30 · 0/40 |

Hai góc vẫn cùng bỏ sót S12 ngã chống gối. Với URFD, khi phát lại cùng điểm ảnh chỉ một trong hai ca khác biệt cho thấy lợi ích của thay đổi thuật toán. Xem [bảng theo từng mốc, kết quả chạy lặp và chi phí CPU](experiments/v0.7.md).

### Kết quả lịch sử của bản 0.6

Trên [44 video UP-Fall của S11 và S12](experiments/v0.6-protocol.md), góc 2 tăng từ **1/10 lên 9/10** ca ngã có báo. Góc 1 giữ **7/10**. Hai góc cùng báo 7/10, cùng bỏ sót một lần ngã chống gối. Với 12 hoạt động sinh hoạt ở mỗi góc, góc 1 báo nhầm một lần khi nhặt đồ và góc 2 không báo nhầm. Các clip này được dùng trong quá trình phát triển 0.6.

Trên 60 mốc ở góc 2, số lần chọn đúng vùng thân tăng từ 22 lên 32, nhưng bản mới vẫn mất dấu ở 22 mốc. Trong lần chạy lại trên URFD, bản một tư thế đạt 29/30 clip ngã và 0/40 clip sinh hoạt báo nhầm. Bản 0.6 đạt 28/30 và báo nhầm 1/40. Xem [thời điểm từng ca, độ lặp lại và chi phí CPU](experiments/v0.6.md).

### Kết quả lịch sử của bản 0.5

**Camera 2 của bộ Montréal tăng từ 15 lên 23/23 lần ngã khớp mốc** ở 5 FPS khi bật tìm xa. Bản một vùng không báo thừa ở góc này. Bản hai vùng có ba báo thừa nhưng tìm thêm bốn ca ở camera 3 và năm ca ở camera 4 so với bản một vùng.

Bảng dưới so sánh 0.4 với 0.5 **bật cả hai vùng**. Mỗi góc quay cùng 23 lần ngã, do đó không cộng gộp thành các ca độc lập. Camera 1–4 được xem trong quá trình phát triển. Góc 5–6 được thử sau khi chốt quy tắc, góc 7–8 được thử trong [đợt kiểm tra bổ sung](experiments/v0.5-transfer.md). Camera 5 còn sót 17 ca. Xem [phương pháp, từng ca lỗi và bảng so sánh cả hai cấu hình](experiments/v0.5.md).

| Góc Montréal | Số lần khớp 0.4 → 0.5 | Báo thừa 0.4 → 0.5 |
|---|---:|---:|
| Camera 1 | 20 → **20** / 23 | 2 → 2 |
| Camera 2 | 15 → **23** / 23 | 2 → 3 |
| Camera 3 | 8 → **19** / 23 | 1 → 1 |
| Camera 4 | 3 → **9** / 23 | 1 → 1 |
| Camera 5 | 3 → **6** / 23 | 3 → 4 |
| Camera 6 | 10 → **13** / 23 | 1 → 1 |
| Camera 7 | 14 → **17** / 23 | 5 → 5 |
| Camera 8 | 11 → **13** / 23 | 4 → 7 |

**Khi đổi người**, 0.5 có báo ở 5/5 clip ngã của S1 nhưng chỉ 2/5 clip của S10 trong UP-Fall. Một trong 12 clip sinh hoạt bị báo khi cúi nhặt đồ. Trong 5 clip mẫu UniDataPro, chỉ có 1 clip được báo. Đây là kết quả theo clip. Xem [phép thử trên 75 video mới và phân tích lỗi](experiments/v0.5-transfer.md).

**Khi đổi góc trên cùng một lần ngã**, [phép thử với 44 video UP-Fall của S11 và S12](experiments/v0.5-paired.md) ghi nhận 7/10 lần ngã có báo ở góc 1 và 1/10 ở góc 2. Không lần ngã nào được báo ở cả hai góc. Góc 1 báo nhầm một trong 12 clip sinh hoạt khi người tham gia cúi nhặt đồ. Góc 2 không báo nhầm trong 12 clip. Mỗi camera được phân tích riêng.

- Xem [phép kiểm tra hồi quy URFD](experiments/v0.5.md) trên 30 video ngã và 40 video sinh hoạt. Dữ liệu này được chấm theo clip.
- Trong hai clip mô phỏng, ứng dụng đánh dấu một lần khi laptop dịch chuyển và không đánh dấu khi laptop đứng yên. Chưa đo trên cảnh lấy đồ thực tế.
- Đã đo tốc độ trên Cloud với [mẫu góc xa 0.4](experiments/v0.4.md) và [thiết lập trước của 0.2](experiments/benchmark-v02.md). Cần đo riêng trên ThinkPad với video camera thật.

## Phát triển cùng Codex

[Kế hoạch 0.17](docs/v0.17-plan.md) đã được thử trong [bản tích hợp](experiments/integrated.md). Sau [RC2](experiments/rc2.md), ưu tiên kiểm tra ngã sớm, ngã từ ghế, người mới và cảnh hai người cùng phòng.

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
| [experiments](experiments/rc2.md) | Thiết lập và kết quả nghiên cứu có thể tái lập |
| [docs](docs) | Kiến trúc, thiết kế nghiên cứu và lộ trình |

## Kiểm thử

- `npm test` kiểm tra quy tắc video, cấu hình vai trò và công cụ tạo lời nhắc trên Node.js.
- `npm run check` chạy kiểm thử, đóng gói và mở ứng dụng ngoại tuyến để phân tích clip tổng hợp. Cần Chrome và FFmpeg hỗ trợ libx264 trong PATH. Có thể đặt `CHROME_PATH` trỏ tới Chrome hoặc Chromium. GitHub Actions mở trực tiếp `dist/SafeVision.html` qua `file://`. Để thử cách mở này ở máy cá nhân, đặt biến môi trường `SAFEVISION_OPEN_FILE=1` trước khi chạy kiểm thử. Mặc định tại máy, công cụ nạp nội dung HTML vào một tab đã tắt mạng.
- `npm run experiment:urfd` chạy lại phép thử khi đã chuẩn bị các clip theo [hướng dẫn URFD](experiments/urfd-pilot.md).
- `npm run compare:urfd -- 16 30` so sánh hai quy tắc trên cùng dữ liệu tư thế theo [hướng dẫn 0.2](experiments/v0.2.md).
- `npm run compare:falls -- urfd 1 40 5 zoom` đối chiếu 0.4 và 0.5 trên URFD. Với Montréal, dùng `npm run compare:falls -- mcf 1 24 5 zoom 2`. Tham số cuối là số camera từ 1 đến 8.
- `npm run report:falls -- --html 1 2` tổng hợp hai lượt Montréal đầy đủ ở 5 FPS đã chạy với camera 1 và 2. Mở `runs/SafeVision-0.5-MCF.html` để xem từng lần ngã. Thay danh sách số bằng các góc đã đo.
- Sau khi [chuẩn bị và chấm các nhóm ngoài Montréal](data/README.md), dùng `npm run report:falls -- --html --external 1 2 3 4 5 6 7 8` để tạo `runs/SafeVision-0.5-transfer.html`.
- `npm run benchmark -- "private/clip.mp4" both` ghi số đo tốc độ, CPU và bộ nhớ vào `runs/`. Đổi `both` thành `pose` hoặc `items` để đo riêng. Khi đo tư thế, thêm `off` hoặc `zoom` để tắt hoặc bật tìm xa. Cuối lệnh thêm `focus` để đo 0.6, `rescue` để đo 0.7, `posture` để đo 0.8, `stable` để đo 0.9, `knee` để đo 0.10, `seat` để đo 0.11 hoặc `people` để đo 0.12. Dùng `recovery` để đo 0.13, `edge` để đo 0.14, `axis` để đo 0.15 hoặc `margin` để đo 0.16 khi tìm xa. Dòng lệnh mặc định dùng `single` để tái lập các đợt cũ. Ví dụ `npm run benchmark -- "private/clip.mp4" pose zoom margin`.
- `node scripts/render-demo.js --company` dựng lại cảnh hai người từ mã, không cần tệp camera.
- `npm run format` định dạng mã nguồn.

## Hướng nghiên cứu

**Câu hỏi chính** — Với cùng chi phí xử lý CPU, thông tin chuyển động theo thời gian giúp giảm bao nhiêu cảnh báo nhầm so với chỉ xét một khung hình, và phải đánh đổi bao nhiêu lần bỏ sót?

Bắt đầu từ [kiến trúc](docs/architecture.md), [đề cương thực nghiệm](docs/research.md) và [các mốc phát triển](docs/roadmap.md). Mục tiêu tiếp theo là thử video thực tế trên laptop trước khi nối luồng Imou.

## Thành phần bên thứ ba

[MediaPipe Pose Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker) và [mô hình Lite](https://huggingface.co/litert-community/MediaPipe-PoseLandmarker-Lite) dùng giấy phép Apache 2.0. Nhánh đồ vật sử dụng [YOLOX-Nano](https://github.com/Megvii-BaseDetection/YOLOX), [ONNX Runtime Web](https://onnxruntime.ai/) và [supervision-js-trackers](https://www.npmjs.com/package/supervision-js-trackers). Xem [thông báo và giấy phép](THIRD_PARTY_NOTICES.txt). Kho mã chỉ chứa [video mô phỏng tự tạo](scripts/render-demo.js). Dữ liệu nghiên cứu URFD và Montréal, video gia đình và trọng số mô hình nằm ngoài Git.
