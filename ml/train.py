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

def threshold_for_fpr_limit(scores, limit):
    allowed_false_positives = int(limit * len(scores))
    ordered_scores = np.sort(scores)
    cutoff_index = len(ordered_scores) - allowed_false_positives - 1
    return float(np.nextafter(ordered_scores[cutoff_index], 1.0))


red_false_positive_rate_limit = 0.001
warning_false_positive_rate_limit = 0.01
red = threshold_for_fpr_limit(negative_scores, red_false_positive_rate_limit)
yellow = min(
    threshold_for_fpr_limit(negative_scores, warning_false_positive_rate_limit),
    float(np.nextafter(red, 0.0)),
)

joblib.dump(model, ARTIFACTS / "logistic.joblib")
(ARTIFACTS / "thresholds.json").write_text(json.dumps({
    "yellow": yellow,
    "red": red,
}, indent=2), encoding="utf-8")
print(json.dumps({
    "yellow":yellow,
    "red":red,
    "red_false_positive_rate_limit":red_false_positive_rate_limit,
    "red_validation_false_positive_rate":float(np.mean(negative_scores >= red)),
    "warning_false_positive_rate_limit":warning_false_positive_rate_limit,
    "warning_validation_false_positive_rate":float(np.mean(negative_scores >= yellow)),
    "is_https_rate_benign":float(X_train[y_train == 0, 10].mean()),
    "is_https_rate_phishing":float(X_train[y_train == 1, 10].mean()),
}, indent=2))
