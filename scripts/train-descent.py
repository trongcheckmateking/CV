"""Fit from scripts/rc2-study.js train on stdin. scikit-learn 1.8.0, offline only."""
import json
import math
import sys

from sklearn.ensemble import GradientBoostingClassifier

samples = [json.loads(line) for line in sys.stdin]
if not samples or any(not 2 <= s["subject"] <= 9 for s in samples):
    raise ValueError("Training subjects must be S2–S9")
model = GradientBoostingClassifier(n_estimators=72, max_depth=3, min_samples_leaf=16,
                                   random_state=0, learning_rate=0.1)
model.fit([s["x"] for s in samples], [int(s["hit"]) for s in samples])


def encode(tree, i=0):
    left = tree.children_left[i]
    if left == -1:
        return round(float(tree.value[i, 0, 0]) * model.learning_rate, 9)
    return [int(tree.feature[i]), float(tree.threshold[i]),
            encode(tree, left), encode(tree, tree.children_right[i])]


neg, pos = model.init_.class_prior_
json.dump(dict(bias=math.log(pos / neg), trees=[encode(t.tree_) for t, in model.estimators_]),
          sys.stdout, separators=(",", ":"))
print()
