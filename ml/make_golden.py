import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import joblib
import numpy as np

from ml.features import extract_features

model = joblib.load(ROOT/"ml"/"artifacts"/"logistic.joblib")
urls = [
    "https://google.com","https://www.wikipedia.org/wiki/URL",
    "http://192.168.0.1/login/verify","https://secure-login.paypal.example.com/account",
    "https://example.com/confirm?token=123&email=test@example.com",
    "https://xn--bcher-kva.example/account","https://bit.ly/abc",
    "http://example.top/verify-password","https://amazon.com/products/123",
    "example.com/login","https://localhost:8443/admin",
]
while len(urls) < 200:
    i = len(urls)
    urls.append(f"https://safe{i}.example.com/articles/{i}?page={i}")

golden = []
for url in urls:
    features = extract_features(url)
    score = float(model.predict_proba(np.asarray([features]))[0,1])
    golden.append({"url":url,"features":features,"score":score})

output = ROOT/"extension"/"tests"
output.mkdir(parents=True, exist_ok=True)
(output/"golden.json").write_text(json.dumps(golden, indent=2), encoding="utf-8")
print(f"wrote {len(golden)} golden vectors")
