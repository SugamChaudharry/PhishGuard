export function normalizeHostname(hostname) {
  // Store hostnames consistently by trimming text, lowercasing it, and removing
  // a trailing dot. Example: "  EXAMPLE.COM. " becomes "example.com".
  if (typeof hostname !== "string") return "";
  return hostname.trim().toLowerCase().replace(/\.$/, "");
}

export function isTrustedHost(hostname, trustedHosts) {
  // Compare an exact normalized hostname against the user's trusted-host list.
  // Example: "www.example.com" does not match "example.com" exactly.
  const normalized = normalizeHostname(hostname);
  return normalized !== "" &&
    Array.isArray(trustedHosts) &&
    trustedHosts.some(host => normalizeHostname(host) === normalized);
}
