import {extractFeatures, isIpHost, parseUrl} from "./features.js";
import {explain, loadModel, score} from "./model.js";
import {isTrustedHost} from "./site-preferences.js";
import {findThreatMatch} from "./threat-intel.js";
import {makeDecision} from "./decision.js";

const analysisVersions = new Map();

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
  const version = (analysisVersions.get(tabId) || 0) + 1;
  analysisVersions.set(tabId, version);
  let result;
  try {
    const {trustedHosts} = await chrome.storage.local.get("trustedHosts");
    const parsed = new URL(url);
    const trusted = isTrustedHost(parsed.hostname, trustedHosts);
    const iocMatch = await findThreatMatch(url);
    let model = null;
    let modelScore = null;
    let modelAvailable = false;
    try {
      const model = await loadModel();
      const features = extractFeatures(url);
      modelScore = score(features, model);
      modelAvailable = true;
    } catch (_) {}
    const decision = makeDecision({iocMatch, modelAvailable, modelScore, model: modelAvailable ? await loadModel() : null, trusted});
    result = {
      url,
      score:decision.score,
      verdict:decision.verdict,
      detectionSource:decision.detectionSource,
      iocGeneratedAt:iocMatch?.generatedAt || null,
      trusted,
      topReasons:iocMatch ? decision.topReasons : (modelAvailable ? reasons(url, extractFeatures(url), await loadModel()) : decision.topReasons)
    };
  } catch (_) {
    result = {url, score:null, verdict:"unknown", detectionSource:"unavailable", topReasons:["Analysis unavailable"]};
  }
  if (analysisVersions.get(tabId) !== version) return;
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
chrome.tabs.onRemoved.addListener(tabId => analysisVersions.delete(tabId));

// Preference change: refresh every open tab after trustedHosts is edited.
chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== "local" || !changes.trustedHosts) return;
  chrome.tabs.query({}).then(tabs => Promise.all(tabs
    .filter(tab => typeof tab.id === "number" && typeof tab.url === "string")
    .map(tab => analyze(tab.id, tab.url)
      .catch(error => console.error("Could not refresh PhishGuard analysis", error)))))
    .catch(error => console.error("Could not refresh PhishGuard tabs", error));
});
