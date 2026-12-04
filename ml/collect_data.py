import csv
import json
import os
import random
from datetime import datetime, timezone
from pathlib import Path

import requests

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
RAW.mkdir(parents=True, exist_ok=True)
STAMP = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")


def save_lines(name, lines):
    path = RAW / f"{name}_{STAMP}.txt"
    path.write_text("\n".join(lines), encoding="utf-8")
    print(f"{name}: saved {len(lines)} rows to {path}")
    return path


def fetch(url, timeout=20):
    response = requests.get(url, timeout=timeout)
    response.raise_for_status()
    return response


stats = {}
SAFE_DOMAINS = [
    "google.com","youtube.com","microsoft.com","apple.com","amazon.com","wikipedia.org",
    "github.com","facebook.com","instagram.com","paypal.com","x.com","linkedin.com",
    "reddit.com","netflix.com","stackoverflow.com","cloudflare.com","mozilla.org",
    "w3.org","ietf.org","python.org","nodejs.org","ubuntu.com","debian.org","archlinux.org",
    "gla.ac.in","iitd.ac.in","iitb.ac.in","iisc.ac.in","niser.ac.in","iiitd.ac.in",
    "india.gov.in","uidai.gov.in","rbi.org.in","ncert.nic.in",
    "mit.edu","harvard.edu","stanford.edu","sbi.co.in","irctc.co.in","example.org",
    "chumbak.com","faballey.com","thehosteller.com","boheco.com",
]
SAFE_PATHS = (
    "/", "/about", "/contact", "/help", "/admissions", "/programs",
    "/services", "/courses", "/news", "/products",
)
safe_lines = []
path_rng = random.Random(42)
for domain in SAFE_DOMAINS:
    for path in path_rng.sample(SAFE_PATHS, 6):
        scheme = "http" if path_rng.random() < 0.25 else "https"
        safe_lines.append(f"{scheme}://{domain}{path}")
save_lines("safe_seed", safe_lines)
try:
    response = fetch("https://openphish.com/feed.txt")
    stats["openphish"] = len(save_lines("openphish", response.text.splitlines()).read_text().splitlines())
except Exception as exc:
    print(f"openphish: download failed: {exc}")

try:
    response = fetch("https://tranco-list.eu/top-1m.csv.zip")
    path = RAW / f"tranco_{STAMP}.csv.zip"
    path.write_bytes(response.content)
    print(f"tranco: saved archive to {path}")
except Exception as exc:
    print(f"tranco: download failed: {exc}")

api_key = os.getenv("PHISHTANK_API_KEY")
if api_key:
    try:
        response = requests.post(
            "https://data.phishtank.com/data/online-valid/",
            data={"api_key": api_key},
            timeout=30,
        )
        response.raise_for_status()
        path = RAW / f"phishtank_{STAMP}.csv"
        path.write_text(response.text, encoding="utf-8")
        print(f"phishtank: saved feed to {path}")
    except Exception as exc:
        print(f"phishtank: download failed: {exc}")
else:
    print("phishtank: skipped because PHISHTANK_API_KEY is unset")

(RAW / f"stats_{STAMP}.json").write_text(json.dumps(stats, indent=2), encoding="utf-8")
