import json
import math
import re
from pathlib import Path

import tldextract

HERE = Path(__file__).parent
with (HERE / "lists.json").open(encoding="utf-8") as f:
    LISTS = json.load(f)
TLD_EXTRACT = tldextract.TLDExtract(suffix_list_urls=())

FEATURE_NAMES = [
    "url_length", "host_length", "path_length", "query_length",
    "num_dots_host", "num_subdomains", "has_punycode",
    "host_digit_ratio", "host_hyphen_count", "is_suspicious_tld",
    "is_https", "suspicious_keyword_host_count",
    "suspicious_keyword_path_count", "brand_mismatch_subdomain",
    "brand_mismatch_path", "num_slashes", "num_params",
    "num_special_chars", "digit_ratio", "letter_ratio",
    "is_shortener", "host_entropy", "path_entropy",
    "is_ip_host", "has_at_symbol", "has_port",
    "has_double_slash_in_path",
]

SCHEME_RE = re.compile(r"^([a-z][a-z0-9+.-]*):\/\/", re.I)


def entropy(text):
    if not text:
        return 0.0
    counts = {}
    for char in text.lower():
        counts[char] = counts.get(char, 0) + 1
    length = len(text)
    return -sum((count / length) * math.log2(count / length) for count in counts.values())


def parse_url(url):
    url = str(url).strip()[:2048]
    match = SCHEME_RE.match(url)
    scheme = match.group(1).lower() if match else ""
    rest = url[match.end():] if match else url
    if not match:
        rest = rest.lstrip("/")
    authority_end = len(rest)
    for char in "/?#":
        pos = rest.find(char)
        if pos >= 0:
            authority_end = min(authority_end, pos)
    authority = rest[:authority_end]
    remainder = rest[authority_end:]
    path = ""
    query = ""
    if remainder:
        query_marker = remainder.find("?")
        hash_marker = remainder.find("#")
        fragment_marker = hash_marker
        if query_marker >= 0:
            before_hash = remainder[:hash_marker] if hash_marker >= 0 else remainder
            path = before_hash[:query_marker] if before_hash else ""
            query = before_hash[query_marker + 1:]
        elif hash_marker >= 0:
            path = remainder[:hash_marker]
        else:
            path = remainder
    raw_authority = authority
    hostport = authority.rsplit("@", 1)[-1]
    if hostport.startswith("["):
        end = hostport.find("]")
        host = hostport[1:end] if end >= 0 else hostport.strip("[]")
    else:
        host = re.sub(r":\d+$", "", hostport)
    host = host.lower().rstrip(".")
    return url, scheme, raw_authority, host, path, query


def is_ip(host):
    if re.fullmatch(r"(?:\d{1,3}\.){3}\d{1,3}", host):
        return all(int(part) <= 255 for part in host.split("."))
    if re.fullmatch(r"(?:0x[0-9a-f]+|0b[01]+|\d+)", host.lower()):
        return True
    return ":" in host


def registered_domain(host):
    if is_ip(host):
        return host
    return TLD_EXTRACT(host).top_domain_under_public_suffix or host


def extract_features(url):
    url, scheme, authority, host, path, query = parse_url(url)
    labels = [label for label in host.split(".") if label]
    ip = 1.0 if is_ip(host) else 0.0
    registered = registered_domain(host)
    num_subdomains = 0 if ip else max(0, len(labels) - len(registered.split(".")))
    tld = labels[-1] if labels else ""
    subdomain = host[:-(len(registered) + 1)] if host.endswith("." + registered) else ""
    host_lower = host.lower()
    path_lower = path.lower()
    keyword_host = sum(keyword in host_lower for keyword in LISTS["keywords"])
    keyword_path = sum(keyword in path_lower for keyword in LISTS["keywords"])
    brand_subdomain = any(
        brand in subdomain and not (brand in registered)
        for brand in LISTS["brands"]
    )
    brand_path = any(
        brand in path_lower and brand not in registered
        for brand in LISTS["brands"]
    )
    shortener = any(host_lower == short or host_lower.endswith("." + short) for short in LISTS["shorteners"])
    special_chars = "@-._~:/?#[]!$&'()*+,;=%"
    url_length = len(url)
    return [
        float(url_length),
        float(len(host)),
        float(len(path)),
        float(len(query)),
        float(host.count(".")),
        float(num_subdomains),
        float("xn--" in host_lower),
        float(sum(c.isdigit() for c in host) / len(host)) if host else 0.0,
        float(host.count("-")),
        float(tld in LISTS["suspicious_tlds"]),
        float(scheme == "https"),
        float(keyword_host),
        float(keyword_path),
        float(brand_subdomain),
        float(brand_path),
        float(url.count("/")),
        float((1 if query else 0) + query.count("&")),
        float(sum(c in special_chars for c in url)),
        float(sum(c.isdigit() for c in url) / url_length) if url_length else 0.0,
        float(sum(c.isascii() and c.isalpha() for c in url) / url_length) if url_length else 0.0,
        float(shortener),
        float(entropy(host)),
        float(entropy(path)),
        ip,
        float("@" in authority),
        float(bool(re.search(r":\d+$", authority.rsplit("@", 1)[-1]))),
        float("//" in path),
    ]
