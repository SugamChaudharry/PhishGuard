import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlsplit, urlunsplit

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
OUTPUT = ROOT / "extension" / "threat_intel.json"

def normalize(url):
    parts = urlsplit(str(url).strip())
    if parts.scheme.lower() not in ("http", "https") or not parts.hostname:
        return None
    hostname = parts.hostname.lower().rstrip(".")
    port = parts.port if parts.port and not ((parts.scheme.lower() == "http" and parts.port == 80) or (parts.scheme.lower() == "https" and parts.port == 443)) else None
    netloc = f"[{hostname}]" if ":" in hostname else hostname
    if port is not None:
        netloc += f":{port}"
    return urlunsplit((parts.scheme.lower(), netloc, parts.path or "/", parts.query, ""))

entries = {}
sources = []
for path in sorted(RAW.glob("openphish_*.txt")):
    sources.append("OpenPhish")
    for line in path.read_text(encoding="utf-8").splitlines():
        normalized = normalize(line)
        if normalized:
            entries.setdefault(hashlib.sha256(normalized.encode()).hexdigest(), "OpenPhish")
for path in sorted(RAW.glob("phishtank_*.csv")):
    import csv
    sources.append("PhishTank")
    with path.open(encoding="utf-8", newline="") as handle:
        for row in csv.DictReader(handle):
            normalized = normalize(row.get("url", ""))
            if normalized:
                entries.setdefault(hashlib.sha256(normalized.encode()).hexdigest(), "PhishTank")

payload = {
    "schema_version": 1,
    "generated_at": datetime.now(timezone.utc).isoformat(),
    "sources": sorted(set(sources)),
    "entries": [{"sha256": digest, "source": source} for digest, source in sorted(entries.items())],
}
OUTPUT.write_text(json.dumps(payload, separators=(",", ":")), encoding="utf-8")
print(json.dumps({"entries": len(entries), "sources": payload["sources"], "output": str(OUTPUT)}))
