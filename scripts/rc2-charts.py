"""Draw both RC2 report figures using only the two public CSV files."""
import csv
from pathlib import Path
import statistics
import sys

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt

folder = Path(__file__).resolve().parents[1] / "reports"
navy, teal, grey = "#16374B", "#007468", "#637C91"
plt.rcParams.update({"font.family": "DejaVu Sans", "svg.fonttype": "none",
                     "svg.hashsalt": "safevision", "text.color": navy, "font.size": 10})


def read(filename):
    with (folder / filename).open(encoding="utf-8") as f:
        return list(csv.DictReader(f))


def figure(name, labels, units, values, describe):
    fig, ax = plt.subplots(figsize=(7.65, 2.64), dpi=220)
    for shift, version, color in [(-.17, 'RC1', grey), (.17, 'RC2', teal)]:
        for i, total in enumerate(units):
            amount = values[version][i]
            n = statistics.median(amount)
            ax.barh(i+shift, 1, color="#EDF3F5", height=.255)
            ax.barh(i+shift, n/total, color=color, height=.255,
                    label=version if not i else None)
            ax.text(1.018, i+shift, f'{n}/{total}', ha='left', va='center', fontsize=9.6,
                    color=color, fontweight="bold")
            if len(amount) > 1 and min(amount) != max(amount):
                ax.errorbar([n/total], [i+shift], xerr=[[(n-min(amount))/total],
                            [(max(amount)-n)/total]], fmt='none', color=navy, capsize=3, lw=1.4)
    ax.invert_yaxis()
    ax.set_yticks(range(len(labels)), labels, color=navy, fontsize=10)
    ax.set_xlim(0, 1.17)
    ax.set_xticks([])
    ax.tick_params(length=0, pad=9)
    ax.spines[:].set_visible(False)
    ax.legend(frameon=False, ncol=2, loc="lower left", bbox_to_anchor=(-.02, 1.02),
              handlelength=1.6, fontsize=9.6)
    ax.text(1, 1.105, describe, transform=ax.transAxes, va='center', ha='right', fontsize=9.2)
    fig.subplots_adjust(left=.285, right=.985, bottom=.015, top=.81)
    fig.savefig(folder/(name+'.svg'), metadata={'Date': None})
    path = folder / (name+'.svg')
    path.write_text('\n'.join(l.rstrip() for l in path.read_text().splitlines())+'\n')
    if len(sys.argv) > 1:
        fig.savefig(Path(sys.argv[1])/(name+'.png'))
    plt.close(fig)


clips = read('RC2-UP-Fall.csv')
groups = [('test', '1'), ('test', '2'), ('fresh', '1'), ('fresh', '2')]
values = {'RC1': [], 'RC2': []}
counts = []
for key, camera in groups:
    positives = [r for r in clips if (r['set'], r['camera'], r['fall']) == (key, camera, '1')]
    counts.append(len(positives))
    for version in values:
        def hit(r):
            return any(float(r['start_s']) <= float(t) <= float(r['end_s'])
                       for t in r[version+'_alerts_s'].split())
        values[version].append([sum(map(hit, positives))])
figure('RC2-Phat-hien', ['Chuỗi cũ · Góc 1', 'Chuỗi cũ · Góc 2', 'Bổ sung · Góc 1',
                         'Bổ sung · Góc 2'], counts, values, 'Ca đúng trong nhãn / số ca ngã')

runs = read('RC2-Toc-do.csv')
values = {v: [[int(r['processed']) for r in runs if r['version'] == v and r['clip'] == clip]
              for clip in ['fall-demo', 'fall-company']] for v in ['RC1', 'RC2']}
assert len(runs) == 12 and all(len(a) == 3 for series in values.values() for a in series)
figure('RC2-Toc-do', ['Một người', 'Nhiều người'], [40, 40], values,
       'Khung đã phân tích · Trung vị và khoảng đo')
