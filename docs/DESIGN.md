# PhishGuard Part 1 Design

## Problem

Phishing URLs commonly use IP hosts, unusually long URLs, `@` and port tricks, punycode, brand names in subdomains or paths, suspicious top-level domains, and misleading query parameters. PhishGuard extracts only URL-level numeric features and runs a small classifier locally.

## Existing tools

| Tool | Approach | Difference |
|---|---|---|
| Google Safe Browsing | Cloud reputation database | Offline URL analysis, no browsing-data upload |
| Microsoft Defender SmartScreen | Browser and reputation signals | URL-only, private, local model |
| Netcraft | Community reputation and hosting analysis | Free and dependency-free extension prototype |

## Scope

Part 1 includes URL feature extraction, offline model inference, green/yellow/red badge states, and an explanatory popup. It excludes warning pages, browsing history, trusted/blocked lists as user features, and Google Safe Browsing.

## Badge states

```text
green  ✓  likely safe
yellow !  caution
red    ✕  suspicious
grey   ?  unavailable/error
```

## Popup sketch

```text
+---------------------------+
| PhishGuard                |
| wikipedia.org             |
| [ GREEN ] likely safe     |
| Score: 2%                 |
| Reasons:                  |
|  • No strong signals      |
| Part 1 prototype          |
+---------------------------+
```

