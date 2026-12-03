import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import joblib
import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline

from ml.features import extract_features

PROCESSED = ROOT / "data" / "processed"
ARTIFACTS = ROOT / "ml" / "artifacts"
ARTIFACTS.mkdir(parents=True, exist_ok=True)


def load_split(name):
    frame = pd.read_csv(PROCESSED / f"{name}.csv")
    X = np.asarray([extract_features(url) for url in frame["url"]], dtype=float)
    return X, frame["label"].to_numpy(dtype=int)


X_train, y_train = load_split("train")
X_val, y_val = load_split("val")
counts = np.bincount(y_train)
if len(counts) < 2:
    raise SystemExit("Both classes are required for training")

model = Pipeline([
    ("scale", StandardScaler()),
    ("lr", LogisticRegression(max_iter=1000, class_weight="balanced", random_state=42)),
])
model.fit(X_train, y_train)
scores = model.predict_proba(X_val)[:, 1]

negative_scores = scores[y_val == 0]
positive_scores = scores[y_val == 1]
if not len(negative_scores) or not len(positive_scores):
    raise SystemExit("Validation split must include both classes")

false_positive_rate_limit = 0.0001
allowed_false_positives = int(false_positive_rate_limit * len(negative_scores))
ordered_negative_scores = np.sort(negative_scores)
cutoff_index = len(ordered_negative_scores) - allowed_false_positives - 1
red = float(np.nextafter(ordered_negative_scores[cutoff_index], 1.0))

if len(negative_scores) and len(positive_scores) and negative_scores.max() < positive_scores.min():
    gap = positive_scores.min() - negative_scores.max()
    yellow = float(negative_scores.max() + gap / 3)
    red = float(negative_scores.max() + 2 * gap / 3)
else:
    yellow = float(np.quantile(negative_scores, 0.99)) if len(negative_scores) else red
    yellow = min(yellow, red)

joblib.dump(model, ARTIFACTS / "logistic.joblib")
(ARTIFACTS / "thresholds.json").write_text(json.dumps({
    "yellow": yellow,
    "red": red,
}, indent=2), encoding="utf-8")
print(json.dumps({
    "yellow":yellow,
    "red":red,
    "red_false_positive_rate_limit":false_positive_rate_limit,
}, indent=2))
