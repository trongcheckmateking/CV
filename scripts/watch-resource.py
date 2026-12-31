"""Measure the full local process tree without collecting command lines or images."""
import argparse
import json
import subprocess
import time
from pathlib import Path

import psutil

parser = argparse.ArgumentParser()
parser.add_argument('file', type=Path)
parser.add_argument('--seconds', type=int, default=30)
args = parser.parse_args()
if not args.file.is_file() or args.seconds < 5:
    parser.error('Cần video tại máy và thời lượng ít nhất 5 giây.')
for mode in ['auto', 'fixed']:
    command = ['node', 'scripts/monitor.js', '--file', str(args.file),
               '--loop', '--seconds', str(args.seconds)]
    if mode == 'fixed':
        command.append('--fixed')
    times = {}
    peak = 0
    began = time.monotonic()
    with subprocess.Popen(command, stdout=subprocess.DEVNULL) as job:
        root = psutil.Process(job.pid)
        try:
            while job.poll() is None:
                rss = 0
                try:
                    processes = [root] + root.children(recursive=True)
                except psutil.NoSuchProcess:
                    break
                for proc in processes:
                    try:
                        cpu = proc.cpu_times()
                        times[(proc.pid, proc.create_time())] = cpu.user + cpu.system
                        rss += proc.memory_info().rss
                    except (psutil.NoSuchProcess, psutil.AccessDenied):
                        continue
                peak = max(rss, peak)
                time.sleep(0.25)
        finally:
            if job.poll() is None:
                job.terminate()
        if job.wait():
            raise RuntimeError('Không đo được phiên.')
    duration = time.monotonic() - began
    cores = sum(times.values()) / duration
    print(json.dumps(dict(mode=mode, wall=round(duration, 2), cores=round(cores, 3),
                          peakMiB=round(peak / 1048576))), flush=True)
