import {extractFeatures} from "./features.js";
import {loadModel, score, verdict} from "./model.js";

const ALLOWLIST_URL = chrome.runtime.getURL("allowlist.json");
let allowlist;

async function getAllowlist() {
  if (allowlist) return allowlist;
  const response = await fetch(ALLOWLIST_URL);
  allowlist = await response.json();
  return allowlist;
}

function registeredDomain(host) {
  const labels = host.replace(/\.$/, "").split(".");
  return labels.length >= 2 ? labels.slice(-2).join(".") : host;
}

function reasons(url, features) {
  const found = [];
  if (features[4]) found.push("IP address used as host");
  if (features[8]) found.push("@ character in authority");
  if (features[7]) found.push("Punycode host");
  if (features[6] >= 3) found.push("Many subdomains");
  if (features[12]) found.push("Suspicious top-level domain");
  if (features[14]) found.push("Suspicious keyword in host");
  if (!new URL(url).protocol.startsWith("https")) found.push("Not using HTTPS");
  return found.slice(0, 3);
}

async function analyze(tabId, url) {
  if (!/^https?:/i.test(url)) return;
  let result;
  try {
    const parsed = new URL(url);
    const allowed = await getAllowlist();
    const domain = registeredDomain(parsed.hostname);
    if (allowed.domains.includes(domain)) {
      result = {url, score: 0, verdict: "safe", topReasons: ["Known allowlist domain"]};
    } else {
      const model = await loadModel();
      const features = extractFeatures(url);
      const value = score(features, model);
      result = {url, score:value, verdict:verdict(value, model), topReasons:reasons(url, features)};
    }
  } catch (_) {
    result = {url, score:null, verdict:"unknown", topReasons:["Analysis unavailable"]};
  }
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

chrome.webNavigation.onCommitted.addListener(details => {
  if (details.frameId === 0) analyze(details.tabId, details.url).catch(()=>{});
});
chrome.tabs.onActivated.addListener(({tabId}) => chrome.tabs.get(tabId).then(tab => analyze(tabId, tab.url)).catch(()=>{}));
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.url) analyze(tabId, changeInfo.url).catch(()=>{});
});
chrome.tabs.onRemoved.addListener(tabId => chrome.storage.session.remove(`tab_${tabId}`));
