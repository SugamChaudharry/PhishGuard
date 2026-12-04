export function normalizeThreatUrl(input) {
  let value = String(input).trim();
  if (!value) return null;
  value = value.replace(/^([a-z][a-z0-9+.-]*):\/\//i, (_, scheme) => `${scheme.toLowerCase()}://`);
  try {
    const parsed = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    parsed.hash = "";
    parsed.hostname = parsed.hostname.toLowerCase();
    if ((parsed.protocol === "http:" && parsed.port === "80") ||
        (parsed.protocol === "https:" && parsed.port === "443")) parsed.port = "";
    parsed.pathname = parsed.pathname || "/";
    return parsed.href;
  } catch {
    return null;
  }
}

export async function sha256Url(input) {
  const normalized = normalizeThreatUrl(input);
  if (!normalized) return null;
  const bytes = new TextEncoder().encode(normalized);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function loadThreatIntel() {
  if (globalThis.__phishguardThreatIntel) return globalThis.__phishguardThreatIntel;
  const response = await fetch(chrome.runtime.getURL("threat_intel.json"));
  if (!response.ok) throw new Error("Threat intelligence could not be loaded");
  const data = await response.json();
  globalThis.__phishguardThreatIntel = {
    ...data,
    hashes: new Set((data.entries || []).map(entry => entry.sha256))
  };
  return globalThis.__phishguardThreatIntel;
}

export async function findThreatMatch(input) {
  try {
    const intel = await loadThreatIntel();
    const hash = await sha256Url(input);
    return hash && intel.hashes.has(hash) ? {matched:true, hash, generatedAt:intel.generated_at} : null;
  } catch {
    return null;
  }
}
