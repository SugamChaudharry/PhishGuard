import csv
from pathlib import Path

import pandas as pd
import tldextract
from sklearn.model_selection import GroupShuffleSplit

ROOT = Path(__file__).resolve().parents[1]
PROCESSED = ROOT / "data" / "processed"
source = PROCESSED / "dataset.csv"
TLD_EXTRACT = tldextract.TLDExtract(suffix_list_urls=())

if not source.exists():
    raise SystemExit("dataset.csv missing; run collect_data.py and clean_data.py first")

frame = pd.read_csv(source)
if frame.empty:
    raise SystemExit("dataset.csv is empty")
frame = frame.drop_duplicates("url")

def registered_domain(url):
    import urllib.parse
    host = urllib.parse.urlsplit(url).hostname or ""
    parts = TLD_EXTRACT(host)
    return parts.top_domain_under_public_suffix or host

frame["domain"] = frame["url"].map(registered_domain)

split = GroupShuffleSplit(n_splits=1, test_size=0.15, random_state=42)
trainval, test = next(split.split(frame, groups=frame["domain"]))
trainval_frame = frame.iloc[trainval]
test_frame = frame.iloc[test]
split2 = GroupShuffleSplit(n_splits=1, test_size=0.1764705882, random_state=43)
train_idx, val_idx = next(split2.split(trainval_frame, groups=trainval_frame["domain"]))
train_frame = trainval_frame.iloc[train_idx]
val_frame = trainval_frame.iloc[val_idx]

assert set(train_frame.domain).isdisjoint(val_frame.domain)
assert set(train_frame.domain).isdisjoint(test_frame.domain)
assert set(val_frame.domain).isdisjoint(test_frame.domain)
train_frame[["url","label","domain"]].to_csv(PROCESSED/"train.csv", index=False)
val_frame[["url","label","domain"]].to_csv(PROCESSED/"val.csv", index=False)
test_frame[["url","label","domain"]].to_csv(PROCESSED/"test.csv", index=False)
print({"train":len(train_frame),"val":len(val_frame),"test":len(test_frame),"total":len(frame)})
