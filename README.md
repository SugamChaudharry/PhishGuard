# PhishGuard

PhishGuard is an offline, URL-only Chrome/Edge extension prototype. It is an early-warning helper, not a guarantee that a page is safe or malicious.

## Setup

Requirements: Python 3.10+, Node.js 18+, and a Chromium browser.

```bash
python -m venv .venv
source .venv/bin/activate
pip install -r ml/requirements.txt
pytest ml/tests
```

Build a dataset and model:

```bash
python ml/collect_data.py
python ml/clean_data.py
python ml/build_dataset.py
python ml/train.py
python ml/evaluate.py
python ml/export_model.py
python ml/make_golden.py
```

The ML pipeline does not open or fetch suspicious URLs.
`collect_data.py` retrieves OpenPhish and Tranco data; PhishTank collection
also runs when `PHISHTANK_API_KEY` is configured.
It uses up to 20,000 Tranco domains as weakly labeled benign examples,
with common URL paths generated locally and additional non-Tranco benign
examples. Tranco membership is excluded from model features and used only as a
weakly labeled benign examples; popularity is not a safety guarantee and is
not used as a browser-side bypass.

## Detection

PhishGuard uses exact normalized URL hashes from a locally bundled phishing
threat database before machine-learning analysis. A confirmed match always
shows High risk. URLs not in the threat database are scored on-device with a
27-feature logistic-regression model. The model output is a raw, uncalibrated
risk score, not a guarantee or a real-world probability.

## Load in Chrome or Edge

1. Open `chrome://extensions` or `edge://extensions`.
2. Enable Developer mode.
3. Choose **Load unpacked** and select `extension/`.

No host permissions or network requests are required.

The extension popup lets you switch between light and dark themes and trust
the current HTTP(S) hostname on this device. Trusted hostnames are stored
locally and bypass URL warnings only for that exact hostname; use this only
for sites you trust. PhishGuard is an early-warning helper, not a guarantee
that a page is safe. Risk bands are derived from model validation scores,
not one-off site-specific exceptions.

