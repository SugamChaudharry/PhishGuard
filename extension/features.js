import {getDomain} from "./vendor/tldts.js";

// Feature names map each numeric value returned below to a readable model input.
// Example: index 4 is "num_dots_host", and index 10 is "is_https".
export const FEATURE_NAMES = [
  "url_length","host_length","path_length","query_length","num_dots_host",
  "num_subdomains","has_punycode","host_digit_ratio","host_hyphen_count",
  "is_suspicious_tld","is_https","suspicious_keyword_host_count",
  "suspicious_keyword_path_count","brand_mismatch_subdomain","brand_mismatch_path",
  "num_slashes","num_params","num_special_chars","digit_ratio","letter_ratio",
  "is_shortener","host_entropy","path_entropy",
  "is_ip_host","has_at_symbol","has_port","has_double_slash_in_path"
];

export const LISTS = {
  // These lists define suspicious patterns used while extracting URL features.
  // Example: "login" in a hostname is counted as a suspicious keyword.
  suspicious_tlds:["zip","top","xyz","tk","ml","ga","cf","gq","click","country","stream","download","review","kim","work","party","racing","date","faith","win","loan","men"],
  keywords:["login","verify","secure","account","update","bank","confirm","signin","password","wallet","upi","otp","paypal","webscr","billing","payment","ebay","apple","microsoft"],
  brands:["google","amazon","paypal","apple","microsoft","facebook","instagram","netflix","bankofamerica","chase","dropbox","steam","whatsapp","yahoo"],
  shorteners:["bit.ly","tinyurl.com","t.co","goo.gl","ow.ly","is.gd","buff.ly","cutt.ly","rebrand.ly","rb.gy"]
};

function entropy(text) {
  // Shannon entropy measures how unpredictable a string is.
  // Example: "aaaa" has lower entropy than "a1b2".
  if (!text) return 0;
  const counts = new Map();
  for (const char of text.toLowerCase()) counts.set(char, (counts.get(char) || 0) + 1);
  let result = 0;
  const length = text.length;
  for (const count of counts.values()) {
    const p = count / length;
    result -= p * Math.log2(p);
  }
  return result;
}

export function parseUrl(input) {
  // Normalize and separate a URL into a scheme, authority, host, path, and query.
  // Example: "https://example.com/login?a=1" yields host "example.com".
  let url = String(input).trim().slice(0, 2048);
  const match = /^([a-z][a-z0-9+.-]*):\/\//i.exec(url);
  const scheme = match ? match[1].toLowerCase() : "";
  let rest = match ? url.slice(match[0].length) : url.replace(/^\/+/, "");
  let authorityEnd = rest.length;
  for (const char of "/?#") {
    const pos = rest.indexOf(char);
    if (pos >= 0) authorityEnd = Math.min(authorityEnd, pos);
  }
  const authority = rest.slice(0, authorityEnd);
  const remainder = rest.slice(authorityEnd);
  let path = "", query = "";
  if (remainder) {
    const queryMarker = remainder.indexOf("?");
    const hashMarker = remainder.indexOf("#");
    if (queryMarker >= 0) {
      const beforeHash = hashMarker >= 0 ? remainder.slice(0, hashMarker) : remainder;
      path = beforeHash.slice(0, queryMarker);
      query = beforeHash.slice(queryMarker + 1);
    } else if (hashMarker >= 0) {
      path = remainder.slice(0, hashMarker);
    } else {
      path = remainder;
    }
  }
  const hostPort = authority.includes("@") ? authority.slice(authority.lastIndexOf("@") + 1) : authority;
  const hasPort = /:\d+$/.test(hostPort);
  let host;
  if (hostPort.startsWith("[")) {
    const end = hostPort.indexOf("]");
    host = end >= 0 ? hostPort.slice(1, end) : hostPort.replace(/[\[\]]/g, "");
  } else {
    host = hostPort.replace(/:\d+$/, "");
  }
  host = host.toLowerCase().replace(/\.+$/, "");
  return {url, scheme, authority, host, path, query, hasPort};
}

export function isIpHost(host) {
  // Recognize IPv4 addresses, alternative numeric IP forms, and IPv6 hosts.
  // Example: "192.168.1.1" is an IP host.
  if (/^(?:\d{1,3}\.){3}\d{1,3}$/.test(host)) return host.split(".").every(part => Number(part) <= 255);
  if (/^(?:0x[0-9a-f]+|0b[01]+|\d+)$/i.test(host)) return true;
  return host.includes(":");
}

export function registeredDomain(host) {
  const normalized = host.toLowerCase().replace(/\.+$/, "");
  return isIpHost(normalized) ? normalized : (getDomain(normalized) || normalized);
}

export function isTrancoDomain(host, trancoDomains) {
  // Check the full host and each parent domain against the popularity list.
  // Example: "news.example.com" can match "example.com".
  const labels = host.toLowerCase().replace(/\.+$/, "").split(".");
  return labels.some((_, index) => trancoDomains.has(labels.slice(index).join(".")));
}

export function extractFeatures(input) {
  // Produce a fixed-length numeric feature array in the same order as FEATURE_NAMES.
  // Example: extractFeatures("https://example.com/login") is ready for model.score().
  const {url, scheme, authority, host, path, query, hasPort} = parseUrl(input);
  const labels = host.split(".").filter(Boolean);
  const ip = isIpHost(host) ? 1 : 0;
  const registered = registeredDomain(host);
  const subdomains = ip ? 0 : Math.max(0, labels.length - registered.split(".").length);
  const tld = labels.at(-1) || "";
  const subdomain = host.endsWith("." + registered)
    ? host.slice(0, -(registered.length + 1))
    : "";
  const hostLower = host.toLowerCase(), pathLower = path.toLowerCase();
  const keywordHost = LISTS.keywords.filter(keyword => hostLower.includes(keyword)).length;
  const keywordPath = LISTS.keywords.filter(keyword => pathLower.includes(keyword)).length;
  const brandSubdomain = LISTS.brands.some(brand => subdomain.includes(brand) && !registered.includes(brand));
  const brandPath = LISTS.brands.some(brand => pathLower.includes(brand) && !registered.includes(brand));
  const shortener = LISTS.shorteners.some(short => hostLower === short || hostLower.endsWith("." + short));
  const specialChars = "@-._~:/?#[]!$&'()*+,;=%";
  let digits = 0, letters = 0;
  for (const char of url) {
    if (/\d/.test(char)) digits++;
    if (/[A-Za-z]/.test(char)) letters++;
  }
  return [
    url.length, host.length, path.length, query.length, (host.match(/\./g)||[]).length,
    subdomains, hostLower.includes("xn--") ? 1 : 0,
    host ? (host.match(/\d/g)||[]).length / host.length : 0,
    (host.match(/-/g)||[]).length,
    LISTS.suspicious_tlds.includes(tld) ? 1 : 0, scheme === "https" ? 1 : 0,
    keywordHost, keywordPath, brandSubdomain ? 1 : 0, brandPath ? 1 : 0,
    (url.match(/\//g)||[]).length,
    (query ? 1 : 0) + (query.match(/&/g)||[]).length,
    [...url].filter(char => specialChars.includes(char)).length,
    url.length ? digits / url.length : 0,
    url.length ? letters / url.length : 0,
    shortener ? 1 : 0, entropy(host), entropy(path),
    ip, authority.includes("@") ? 1 : 0, hasPort ? 1 : 0,
    path.includes("//") ? 1 : 0
  ];
}
