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

thresholds = np.linspace(0, 1, 1001)
fpr = []
recall = []
for threshold in thresholds:
    predicted = scores >= threshold
    negatives = y_val == 0
    positives = y_val == 1
    fpr.append(predicted[negatives].mean() if negatives.any() else 0)
    recall.append(predicted[positives].mean() if positives.any() else 0)
eligible = [(recall[i], 1-threshold, threshold) for i, threshold in enumerate(thresholds) if fpr[i] <= 0.01]
red = max(eligible)[2] if eligible else 0.99
yellow = float(np.quantile(scores, 0.90))
yellow = min(yellow, red)

joblib.dump(model, ARTIFACTS / "logistic.joblib")
(ARTIFACTS / "thresholds.json").write_text(json.dumps({
    "yellow": yellow,
    "red": red,
}, indent=2), encoding="utf-8")
print(json.dumps({"yellow":yellow,"red":red,"val_fpr_limit":0.01}, indent=2))
