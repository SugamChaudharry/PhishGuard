# Accuracy Report

## Current rebuilt dataset

The 27-feature model was trained with domain-separated train, validation, and
test splits. The current test set has 60,022 samples. Metrics are available in
`ml/artifacts/test_metrics.json` and are not production guarantees.

Current reported values include:

- Accuracy: 99.935%
- Precision: 26.923%
- Recall: 25.926%
- F1: 26.415%
- ROC-AUC: 94.449%
- PR-AUC: 29.275%
- False-positive rate: 0.0317%

The test confusion matrix is `[[59976, 19], [20, 7]]`.

These metrics are stronger in aggregate than the original 396-row report, but
the low positive-test counts make recall and precision estimates unstable.
Confirmed threat indicators are evaluated separately and must not be counted as
ML predictions.
