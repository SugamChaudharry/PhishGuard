import csv
import json
import zipfile
from pathlib import Path
from urllib.parse import urlsplit

import tldextract

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
PROCESSED = ROOT / "data" / "processed"
EXTENSION = ROOT / "extension"
PROCESSED.mkdir(parents=True, exist_ok=True)
TRANCO_LIMIT = 100_000
SAFE_PATHS = (
    "/",
    "/about",
    "/contact",
    "/help",
    "/admissions",
    "/programs",
    "/services",
    "/courses",
    "/news",
    "/products/item-12345",
)

rows = []
stats = {}

for path in sorted(RAW.glob("openphish_*.txt")):
    before = 0
    values = []
    for line in path.read_text(encoding="utf-8").splitlines():
        before += 1
        line = line.strip()
        if line:
            values.append((line, 1))
    stats[path.name] = {"before":before, "class":1}
    rows.extend(values)

for path in sorted(RAW.glob("phishtank_*.csv")):
    before = 0
    with path.open(encoding="utf-8", newline="") as handle:
        reader = csv.DictReader(handle)
        for item in reader:
            before += 1
            if item.get("url"):
                rows.append((item["url"].strip(), 1))
    stats[path.name] = {"before":before, "class":1}

for path in sorted(RAW.glob("safe_seed_*.txt")):
    before = 0
    values = []
    for line in path.read_text(encoding="utf-8").splitlines():
        before += 1
        if line.strip():
            values.append((line.strip(), 0))
    stats[path.name] = {"before":before, "class":0}
    rows.extend(values)

tranco_domains = set()
tranco_archives = sorted(RAW.glob("tranco_*.csv.zip"))
for path in tranco_archives[-1:]:
    before = 0
    with zipfile.ZipFile(path) as archive:
        names = [name for name in archive.namelist() if name.endswith(".csv")]
        if not names:
            continue
        with archive.open(names[0]) as handle:
            import io
            text = io.TextIOWrapper(handle, encoding="utf-8")
            reader = csv.reader(text)
            for item in reader:
                if not item:
                    continue
                before += 1
                domain = item[-1].strip().lower().rstrip(".")
                if domain:
                    tranco_domains.add(domain)
                    for host in (domain, f"www.{domain}"):
                        for index, safe_path in enumerate(SAFE_PATHS):
                            scheme = "http" if index in (2, 7) else "https"
                            rows.append((f"{scheme}://{host}{safe_path}", 0))
                if before >= TRANCO_LIMIT:
                    break
    stats[path.name] = {"before":before, "class":0, "domain_limit":TRANCO_LIMIT}

if not tranco_domains:
    raise SystemExit("Tranco domains are missing; run collect_data.py before clean_data.py")

domain_list = EXTENSION / "tranco_domains.txt"
domain_list.write_text("\n".join(sorted(tranco_domains)) + "\n", encoding="utf-8")

clean = []
labels_by_url = {}
conflicting_urls = set()
for original, label in rows:
    try:
        parts = urlsplit(original.strip())
        if parts.scheme.lower() not in ("http", "https") or not parts.hostname:
            continue
        normalized = f"{parts.scheme.lower()}://{parts.hostname.lower()}"
        if parts.path:
            normalized += parts.path
        if parts.query:
            normalized += "?" + parts.query
        previous = labels_by_url.setdefault(normalized, label)
        if previous != label:
            conflicting_urls.add(normalized)
    except Exception:
        continue

for original, label in rows:
    url = original.strip()
    try:
        parts = urlsplit(url)
        if parts.scheme.lower() not in ("http", "https") or not parts.hostname:
            continue
        if any(ord(char) == 0 for char in url):
            continue
        tldextract.extract(parts.hostname)
        normalized = f"{parts.scheme.lower()}://{parts.hostname.lower()}"
        if parts.path:
            normalized += parts.path
        if parts.query:
            normalized += "?" + parts.query
        if normalized in conflicting_urls:
            continue
        clean.append((normalized, label))
    except Exception:
        continue

deduped = {}
for url, label in clean:
    try:
        host = urlsplit(url).hostname or ""
        path = urlsplit(url).path
        key = (host, path)
        if key not in deduped:
            deduped[key] = (url, label)
    except Exception:
        continue

output = PROCESSED / "dataset.csv"
with output.open("w", newline="", encoding="utf-8") as handle:
    writer = csv.writer(handle)
    writer.writerow(["url", "label"])
    writer.writerows(deduped.values())

(PROCESSED / "stats.json").write_text(json.dumps({
    "sources": stats,
    "rows": len(deduped),
    "phishing": sum(label == 1 for _, label in deduped.values()),
    "safe": sum(label == 0 for _, label in deduped.values()),
}, indent=2), encoding="utf-8")
print(f"clean: wrote {len(deduped)} rows to {output}")
