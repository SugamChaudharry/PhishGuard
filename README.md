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

## Load in Chrome or Edge

1. Open `chrome://extensions` or `edge://extensions`.
2. Enable Developer mode.
3. Choose **Load unpacked** and select `extension/`.

No host permissions or network requests are required.

