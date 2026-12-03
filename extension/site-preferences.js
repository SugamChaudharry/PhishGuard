export function normalizeHostname(hostname) {
  if (typeof hostname !== "string") return "";
  return hostname.trim().toLowerCase().replace(/\.$/, "");
}

export function isTrustedHost(hostname, trustedHosts) {
  const normalized = normalizeHostname(hostname);
  return normalized !== "" &&
    Array.isArray(trustedHosts) &&
    trustedHosts.some(host => normalizeHostname(host) === normalized);
}
