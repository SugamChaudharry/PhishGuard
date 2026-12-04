import {extractFeatures, isIpHost, isTrancoDomain, parseUrl} from "./features.js";
import {explain, loadModel, score, verdict} from "./model.js";
import {isTrustedHost} from "./site-preferences.js";
import {getDomain} from "./vendor/tldts.js";

// The extension package stores these resources locally.
// chrome.runtime.getURL turns a relative path into an extension URL, for example
// "chrome-extension://<extension-id>/allowlist.json".
const ALLOWLIST_URL = chrome.runtime.getURL("allowlist.json");
const TRANCO_DOMAINS_URL = chrome.runtime.getURL("tranco_domains.txt");

// These variables cache loaded data so it is reused across tab analyses.
let allowlist;
let trancoDomains;

async function getAllowlist() {
  // Example allowlist format: { domains: ["example.com", "google.com"] }.
  // Return the cached value when an earlier tab analysis already loaded it.
  if (allowlist) return allowlist;
  const response = await fetch(ALLOWLIST_URL);
  if (!response.ok) throw new Error("Allowlist could not be loaded");
  allowlist = await response.json();
  return allowlist;
}

async function getTrancoDomains() {
  // Convert the newline-separated text file into a Set for fast domain lookups.
  // Example: "google.com\nmicrosoft.com\n" becomes ["google.com", "microsoft.com"].
  if (trancoDomains) return trancoDomains;
  const response = await fetch(TRANCO_DOMAINS_URL);
  if (!response.ok) throw new Error("Tranco domain list could not be loaded");
  const contents = await response.text();
  trancoDomains = new Set(contents.split(/\r?\n/).filter(Boolean));
  if (trancoDomains.size === 0) throw new Error("Tranco domain list is empty");
  return trancoDomains;
}

function reasons(url, features, model) {
  const parsed = parseUrl(url);
  const found = explain(features, model);
  if (isIpHost(parsed.host)) found.push("is_ip_host");
  if (parsed.authority.includes("@")) found.push("has_at_symbol");
  if (parsed.hasPort) found.push("has_port");
  if (parsed.path.includes("//")) found.push("has_double_slash_in_path");
  if (parsed.scheme !== "https") found.push("is_https");
  return [...new Set(found)].slice(0, 3);
}

async function analyze(tabId, url) {
  // Only web HTTP and HTTPS pages can be meaningfully analyzed.
  // Example: "chrome://extensions" is ignored by this guard.
  if (!/^https?:/i.test(url)) return;
  let result;
  try {
    const parsed = new URL(url);
    const allowed = await getAllowlist();
    const {trustedHosts} = await chrome.storage.local.get("trustedHosts");
    const domain = getDomain(parsed.hostname) || parsed.hostname;
    // A user-trusted site is always shown as safe on this device.
    // Example: trusting "bank.example" bypasses the model for that hostname.
    if (isTrustedHost(parsed.hostname, trustedHosts)) {
      result = {url, score: 0, verdict: "safe", trusted: true, topReasons: ["Trusted by you on this device"]};
    // Known domains are also treated as safe and do not need model scoring.
    } else if (isTrancoDomain(parsed.hostname, await getTrancoDomains()) || allowed.domains.includes(domain)) {
      result = {url, score: 0, verdict: "safe", topReasons: ["Known popular domain"]};
    } else {
      // All other URLs are converted to features, scored, and assigned a verdict.
      // Example: a score above the model's danger threshold can produce "danger".
      const model = await loadModel();
      const features = extractFeatures(url);
      const value = score(features, model);
      result = {url, score:value, verdict:verdict(value, model), topReasons:reasons(url, features, model)};
    }
  } catch (_) {
    // Model or storage failures are reported as unknown rather than as unsafe.
    result = {url, score:null, verdict:"unknown", topReasons:["Analysis unavailable"]};
  }
  // Store the result for the popup and update the visual indicator on this tab.
  // Example: a danger verdict shows a red icon and a cross badge.
  await chrome.storage.session.set({[`tab_${tabId}`]: result});
  const colors = {safe:"#2e7d32", warn:"#f9a825", danger:"#c62828", unknown:"#757575"};
  const text = {safe:"✓", warn:"!", danger:"✕", unknown:"?"};
  await chrome.action.setBadgeBackgroundColor({tabId, color:colors[result.verdict]});
  await chrome.action.setBadgeText({tabId, text:text[result.verdict]});
  const variant = result.verdict === "warn" ? "yellow" : result.verdict === "danger" ? "red" : result.verdict === "safe" ? "green" : "grey";
  await chrome.action.setIcon({tabId, path:{
    "16":`icons/${variant}16.png`,
    "32":`icons/${variant}32.png`,
    "48":`icons/${variant}48.png`,
    "128":`icons/${variant}128.png`
  }});
}

// Navigation: analyze the main frame after navigation starts.
// Example: opening "https://example.com" runs analysis for that tab.
chrome.webNavigation.onCommitted.addListener(details => {
  if (details.frameId === 0) analyze(details.tabId, details.url).catch(()=>{});
});

// Tab activation: analyze the tab when it becomes the active tab.
chrome.tabs.onActivated.addListener(({tabId}) => chrome.tabs.get(tabId).then(tab => analyze(tabId, tab.url)).catch(()=>{}));

// URL update: re-run analysis when a tab navigates to a new URL.
// Example: changing "/page1" to "/page2" in the same tab updates the result.
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.url) analyze(tabId, changeInfo.url).catch(()=>{});
});

// Cleanup: remove the tab's cached result after the tab closes.
chrome.tabs.onRemoved.addListener(tabId => chrome.storage.session.remove(`tab_${tabId}`));

// Preference change: refresh every open tab after trustedHosts is edited.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local" || !changes.trustedHosts) return;
  chrome.tabs.query({}).then(tabs => Promise.all(tabs
    .filter(tab => typeof tab.id === "number" && typeof tab.url === "string")
    .map(tab => analyze(tab.id, tab.url)
      .catch(error => console.error("Could not refresh PhishGuard analysis", error)))))
    .catch(error => console.error("Could not refresh PhishGuard tabs", error));
});
