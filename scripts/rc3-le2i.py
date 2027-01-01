"""Convert the fixed Le2i sample from a locally authorised ImViA copy."""
import argparse
import csv
import hashlib
from pathlib import Path
import subprocess


def convert(root, out):
    seen = {}
    out.mkdir(parents=True, exist_ok=True)
    for room, name, count in [('Home_01', 'home', 8), ('Coffee_room_01', 'coffee', 20)]:
        folder = root / room / room
        for i in range(1, count+1):
            stem = f'video ({i})'
            clip = f'{name}-{i}'
            source = folder / 'Videos' / (stem + '.avi')
            annotation = folder / 'Annotation_files' / (stem + '.txt')
            first, last = map(int, annotation.read_text().splitlines()[:2])
            if not 0 < first < last:
                raise ValueError(clip)
            digest = hashlib.sha256(source.read_bytes()).hexdigest()
            # Never retime. Frame-to-second conversion reads each output's FPS.
            target = out / (clip + '.mp4')
            if not target.exists():
                subprocess.run(['ffmpeg', '-nostdin', '-loglevel', 'error', '-n', '-i', str(source),
                                '-an', '-c:v', 'libx264', '-crf', '16', '-pix_fmt', 'yuv420p',
                                '-threads', '1', '-g', '5', str(target)], check=True)
            yield clip, first, last, digest, seen.setdefault(digest, clip)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--manifest', type=Path, default=Path('runs/rc3/le2i.csv'))
    path = Path('data/le2i')
    args = parser.parse_args()
    rows = list(convert(path, path))
    args.manifest.parent.mkdir(exist_ok=True, parents=True)
    with args.manifest.open('w', newline='') as f:
        writer = csv.writer(f, lineterminator='\n')
        writer.writerow(['clip', 'first_frame', 'last_frame', 'avi_sha256', 'first_identical_avi'])
        writer.writerows(rows)
