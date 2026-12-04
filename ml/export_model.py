import json
import sys
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import joblib

from ml.features import FEATURE_NAMES

model = joblib.load(ROOT/"ml"/"artifacts"/"logistic.joblib")
thresholds = json.loads((ROOT/"ml"/"artifacts"/"thresholds.json").read_text())
lr = model.named_steps["lr"]
scale = model.named_steps["scale"]
payload = {
    "type":"logistic_regression",
    "version":"0.2.0",
    "feature_schema_version":2,
    "trained_at":datetime.now(timezone.utc).isoformat(),
    "feature_order":FEATURE_NAMES,
    "mean":[float(v) for v in scale.mean_],
    "scale":[float(v) for v in scale.scale_],
    "coef":[float(v) for v in lr.coef_[0]],
    "intercept":float(lr.intercept_[0]),
    "thresholds":thresholds,
}
output = ROOT/"extension"/"model.json"
output.write_text(json.dumps(payload, separators=(",",":")), encoding="utf-8")
print(f"exported {output} ({output.stat().st_size} bytes)")
