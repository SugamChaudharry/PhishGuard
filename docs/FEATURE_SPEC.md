# Feature Specification

All vectors contain 27 Python `float` values in the exact order below. The model pipeline and extension use this order. URLs are truncated to at most 2048 characters after whitespace trimming. Parsing is a fixed regex-based procedure in Python and JavaScript.

## Parser

1. Trim leading/trailing whitespace.
2. Truncate to 2048 characters.
3. Detect the scheme case-insensitively with `^([a-z][a-z0-9+.-]*):\/\/`.
4. If absent, prefix `https://` for parsing, but set `is_https` to 0.
5. Split at the first `/`, `?`, or `#` after the authority.
6. Lowercase the authority and host for matching. Preserve URL text for length and character counts.
7. Remove userinfo by taking text after the last `@` in the authority.
8. For brackets, strip IPv6 brackets as a host. Otherwise remove a numeric `:port` suffix. Ignore a nonnumeric colon suffix for this purpose.
9. Strip trailing dots before host matching. Preserve the original authority for `has_at_symbol`.
10. Registered-domain approximation is the final two DNS labels, or the host itself for IP addresses.

`@` in the original authority sets the host/userinfo feature. Scheme matching and keyword matching are case-insensitive.

## Features

| Index | Name | Definition | Range |
|---|---|---|---|
| 0 | `url_length` | Characters after trim/truncate, before parsing | 0-2048 |
| 1 | `host_length` | Character length of normalized host | 0-2048 |
| 2 | `path_length` | Character length of path, excluding query and fragment | 0-2048 |
| 3 | `query_length` | Character length after `?` and before `#`, excluding `?` | 0-2048 |
| 4 | `is_ip_host` | 1 if dotted IPv4, integer/hex IP, or bracketed IPv6; else 0 | 0/1 |
| 5 | `num_dots_host` | Count of `.` in normalized host | 0+ |
| 6 | `num_subdomains` | Maximum(0, number of host labels minus 2), unless IP then 0 | 0+ |
| 7 | `has_punycode` | 1 if a host label starts or contains `xn--`; else 0 | 0/1 |
| 8 | `has_at_symbol` | 1 if raw authority contains `@`; else 0 | 0/1 |
| 9 | `has_port` | 1 if authority has an explicit numeric port; else 0 | 0/1 |
| 10 | `host_digit_ratio` | Digits in host divided by host length | 0-1 |
| 11 | `host_hyphen_count` | Count of `-` in host | 0+ |
| 12 | `is_suspicious_tld` | 1 if normalized final DNS label is in the shared suspicious-TLD list | 0/1 |
| 13 | `is_https` | 1 only for an explicit lowercase-insensitive `https://`; `http://` and missing scheme are 0 | 0/1 |
| 14 | `suspicious_keyword_host_count` | Number of shared suspicious keywords found as case-insensitive substrings in host | 0+ |
| 15 | `suspicious_keyword_path_count` | Number of shared suspicious keywords found as substrings in decoded-or-preserved lowercase path | 0+ |
| 16 | `brand_mismatch_subdomain` | 1 if a brand name appears in subdomain labels and the registered-domain approximation is not that brand | 0/1 |
| 17 | `brand_mismatch_path` | 1 if a brand name appears in path and registered-domain approximation does not contain that brand | 0/1 |
| 18 | `num_slashes` | Count of `/` in full truncated URL | 0+ |
| 19 | `num_params` | Count of `&` plus 1 if query is nonempty | 0+ |
| 20 | `num_special_chars` | Count of characters in `@-._~:/?#[]!$&'()*+,;=%` in full URL | 0+ |
| 21 | `digit_ratio` | Digits in full URL divided by URL length | 0-1 |
| 22 | `letter_ratio` | ASCII letters in full URL divided by URL length | 0-1 |
| 23 | `has_double_slash_in_path` | 1 if path contains `//`; else 0 | 0/1 |
| 24 | `is_shortener` | 1 if normalized host exactly matches or is a subdomain of a shared shortener host | 0/1 |
| 25 | `host_entropy` | Shannon entropy of lowercased host characters | 0-4.32 |
| 26 | `path_entropy` | Shannon entropy of lowercased path characters | 0-5 |

If URL parsing fails, return all zero values and set `is_https` to 0 only if no valid explicit scheme is detected.
