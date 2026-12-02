# Accuracy Report

## Dataset

The first run used:

- 300 OpenPhish URLs.
- 96 hand-selected seed URLs for known safe domains.
- Tranco download failed because DNS resolution was unavailable.
- PhishTank was skipped because `PHISHTANK_API_KEY` was unset.

The processed dataset contains 396 rows. The test metrics below are from a domain-split test set containing 24 rows. They are not a production accuracy estimate.

## Test-set metrics

| Metric | Value |
|---|---:|
| Accuracy | 100% |
| Precision | 100% |
| Recall | 100% |
| F1 | 100% |
| ROC-AUC | 100% |
| False-positive rate | 0% |

Confusion matrix:

```text
          predicted safe  predicted phishing
safe                   8                    0
phishing               0                   16
```

The validation threshold for red was 0.05 and yellow was 0.05. These unusually strong-looking metrics come from a tiny, limited dataset and seed-only safe examples. Do not interpret them as production performance.

## Limitations

- Brand-new domains and short-lived hosting have little or no training evidence.
- Small, mixed distributions can make URL-only lexical features misleading.
- Domain grouping limits leakage but the small data size makes estimates unstable.
- The model should not be treated as proof that a page is safe or malicious.
- OpenPhish, Tranco, and Kaggle sources should be expanded before real use.
