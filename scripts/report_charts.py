"""Shared figure formatting for the release comparisons."""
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
    for shift, version, color in zip([-.17, .17], values, [grey, teal]):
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
