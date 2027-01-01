"""Compare two local checkouts on the same two synthetic clips, with no camera or bot."""
import argparse
import csv
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import time

import psutil

parser = argparse.ArgumentParser()
parser.add_argument("baseline", type=Path, help="RC2 checkout with dependencies and built HTML")
args = parser.parse_args()
current = Path(__file__).resolve().parents[1]
versions = {"RC2": args.baseline.resolve(), "RC3": current}
if versions["RC2"] == current:
    parser.error("Need two distinct checkouts")


def run(version, clip, repeat):
    directory = versions[version]
    command = ["node", "scripts/monitor.js", "--file", clip, "--seconds", "6", "--items"]
    times, peak = {}, 0
    start = time.monotonic()
    with subprocess.Popen(command, cwd=directory, stdout=subprocess.PIPE, text=True) as proc:
        root = psutil.Process(proc.pid)
        while proc.poll() is None:
            try:
                children = root.children(recursive=True)
            except psutil.NoSuchProcess:
                break
            rss = 0
            for process in [root, *children]:
                try:
                    clock = process.cpu_times()
                    times[process.pid, process.create_time()] = clock.user + clock.system
                    rss += process.memory_info().rss
                except psutil.NoSuchProcess:
                    continue
            peak = max(rss, peak)
            time.sleep(.1)
        output, _ = proc.communicate()
        if proc.returncode:
            raise RuntimeError('Monitor failed')
    total = time.monotonic() - start
    rows = [json.loads(s) for s in output.splitlines() if s.startswith('{')]
    r = rows[-1]
    assert r['state'] == 'stop' and r['frames'] == 40 and r['reconnects'] == 0
    if version in versions:
        assert r['processed'] == r['objectRuns']
        assert r['frames'] == r['processed'] + r['dropped'] + r['skipped'] + r['pending']
    return [version, Path(clip).stem, repeat, r['seconds'], r['observed'], r['frames'],
            r['processed'], r['dropped'], r.get('skipped'), r.get('pending'), r['alarms'],
            r.get('posePasses'),r.get('cropWorkerRuns',0), r.get('objectRuns'), r.get('workerRuns'), r.get('avgMs'),
            r.get('maxDelayMs'), round(total, 2), round(sum(times.values())/total, 3),
            round(peak / 1048576)]


writer = csv.writer(sys.stdout, lineterminator='\n')
writer.writerow(['version', 'clip', 'repeat', 'seconds', 'observed', 'frames', 'processed',
                 'dropped', 'skipped', 'pending', 'alarms', 'posePasses', 'cropWorkerRuns', 'objectRuns',
                 'workerRuns', 'avgMs', 'maxDelayMs', 'wallSeconds', 'cores', 'peakMiB'])
for name in ['fall-demo', 'fall-company']:
    clip = 'assets/' + name + '.mp4'
    assert len({hashlib.sha256((d/clip).read_bytes()).digest() for d in versions.values()}) == 1
    for i in range(1, 4):
        for tag in (versions if i % 2 else reversed(versions)):
            writer.writerow(run(tag, clip, i))
            sys.stdout.flush()
