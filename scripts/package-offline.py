"""Build a source + web + report package from the Git snapshot and the two built pages."""
import argparse
import io
import json
from pathlib import Path
import re
import subprocess
import zipfile

parser = argparse.ArgumentParser()
parser.add_argument('--stage', action='store_true', help='Stage for a single GitHub Actions ZIP')
args = parser.parse_args()
version = json.loads(Path('package.json').read_text())['version']
match = re.fullmatch(r'(\d+\.\d+)\.0-rc\.(\d+)', version)
if not match:
    raise ValueError('Cần phiên bản RC trong package.json')
base, rc = match.groups()
label = f'{base}-RC{rc}'
commit = subprocess.check_output(['git', 'rev-parse', 'HEAD'], text=True).strip()
guide = f'''SafeVision {label}   |   Bản thử nghiệm nghiên cứu
https://github.com/trongcheckmateking/CV/commit/{commit}

Giải nén toàn bộ gói. Mở dist/SafeVision.html bằng Chrome hoặc Edge mới.
Chọn Theo dõi → Cảnh mẫu → Chạy thử. Để thử trên video hẹp, chọn
Tư thế và chuyển động · RC2. Bật cả đồ vật và tự đổi nhịp để thử hai mô hình.
Nhật ký cho biết số mẫu đã xử lý. Tải trước khi đổi nguồn hoặc chạy lại.

Mở reports/SafeVision-Nghiem-thu.pdf để xem bảng một trang.
Trong reports còn có báo cáo nghiên cứu Word và PDF, dữ liệu CSV,
kết quả JSON và biểu đồ SVG. Xem reports/README.md để chấm lại.
README.md và docs/monitor.md hướng dẫn cài dịch vụ tại máy.
Phần web chạy ngoại tuyến, không cần cài Node.js hoặc Python.

Có thể bỏ sót ngã và báo nhầm. Không tự diễn ngã để thử. Ứng dụng không
chẩn đoán bệnh, kết luận trộm cắp hay tự gọi cứu hộ. Chưa xác thực giám sát
24/7. Chỉ dùng video được phép và giữ thông tin đăng nhập ở máy cá nhân.
'''
with zipfile.ZipFile(io.BytesIO(subprocess.check_output(
        ['git', 'archive', '--format=zip', commit]))) as source:
    bundle = {p: source.read(p) for p in source.namelist() if not p.endswith('/')}
if json.loads(bundle['package.json'])['version'] != version:
    raise ValueError('Phiên bản chưa được commit')
for name in bundle:
    file = Path(name)
    if (file.is_absolute() or '..' in file.parts or file.parts[0] in
            {'runs', 'private', '.git', 'recordings', 'node_modules', 'dist', '.cache'} or
            any(part.startswith('.env') for part in file.parts) or
            (file.parts[0] == 'data' and name != 'data/README.md')):
        raise ValueError('Không đóng gói đường dẫn riêng tư')
for page in ('dist/SafeVision.html', f'dist/SafeVision-{base}-results.html'):
    data = Path(page).read_bytes()
    if label.replace('-', ' ').encode() not in data:
        raise ValueError('Dựng lại HTML trước khi đóng gói')
    bundle[page] = data
bundle['BAT-DAU.txt'] = guide.encode('utf-8')
if args.stage:
    dest = Path('dist/project')
    dest.mkdir(exist_ok=False)
    for name, data in bundle.items():
        path = dest/name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
else:
    dest = Path(f'dist/SafeVision-{label}.zip')
    with zipfile.ZipFile(dest, 'w', zipfile.ZIP_DEFLATED, compresslevel=7) as z:
        for name, data in bundle.items():
            z.writestr(name, data)
    with zipfile.ZipFile(dest) as z:
        if z.testzip() or any(z.read(k) != v for k, v in bundle.items()):
            raise ValueError('Nội dung gói bị thay đổi')
    dest.chmod(0o644)
print(dest, len(bundle), commit)
