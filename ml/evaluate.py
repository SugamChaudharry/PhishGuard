import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import joblib
import numpy as np
import pandas as pd
from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, roc_auc_score, average_precision_score, confusion_matrix

from ml.features import extract_features

PROCESSED = ROOT / "data" / "processed"
ARTIFACTS = ROOT / "ml" / "artifacts"

test = pd.read_csv(PROCESSED / "test.csv")
X_test = np.asarray([extract_features(url) for url in test["url"]], dtype=float)
y_test = test["label"].to_numpy()
model = joblib.load(ARTIFACTS / "logistic.joblib")
thresholds = json.loads((ARTIFACTS / "thresholds.json").read_text())
scores = model.predict_proba(X_test)[:, 1]
predicted = scores >= thresholds["red"]
warnings = scores >= thresholds["yellow"]
tn, fp, fn, tp = confusion_matrix(y_test, predicted, labels=[0,1]).ravel()
metrics = {
    "accuracy":float(accuracy_score(y_test,predicted)),
    "precision":float(precision_score(y_test,predicted,zero_division=0)),
    "recall":float(recall_score(y_test,predicted,zero_division=0)),
    "f1":float(f1_score(y_test,predicted,zero_division=0)),
    "roc_auc":float(roc_auc_score(y_test,scores)),
    "pr_auc":float(average_precision_score(y_test,scores)),
    "test_samples":int(len(test)),
    "unique_test_domains":int(test["domain"].nunique()) if "domain" in test else int(test["url"].nunique()),
    "false_positive_rate":float(fp/(fp+tn)) if fp+tn else 0.0,
    "warning_rate":float(warnings.mean()),
    "warning_false_positive_rate":float(warnings[y_test == 0].mean()) if (y_test == 0).any() else 0.0,
    "warning_recall":float(warnings[y_test == 1].mean()) if (y_test == 1).any() else 0.0,
    "confusion_matrix":[[int(tn),int(fp)],[int(fn),int(tp)]],
}
(ARTIFACTS / "test_metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
print(json.dumps(metrics, indent=2))
