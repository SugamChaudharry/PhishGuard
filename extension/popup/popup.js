import {isTrustedHost, normalizeHostname} from "../site-preferences.js";

// Cache popup elements once so analysis state and preferences can update quickly.
// Example: verdict text, score fill, and trust button are reused on every render.
const popup = document.querySelector("#popup");
const hostElement = document.querySelector("#host");
const verdict = document.querySelector("#verdict");
const detail = document.querySelector("#verdict-detail");
const icon = document.querySelector("#verdict-icon");
const score = document.querySelector("#score");
const scoreNote = document.querySelector("#score-note");
const scoreTrack = document.querySelector(".score-track");
const scoreFill = document.querySelector("#score-fill");
const reasons = document.querySelector("#reasons");
const trustToggle = document.querySelector("#trust-toggle");
const trustDescription = document.querySelector("#trust-description");
const trustStatus = document.querySelector("#trust-status");
const themeToggle = document.querySelector("#theme-toggle");
const detectionSource = document.querySelector("#detection-source");
const threatFreshness = document.querySelector("#threat-freshness");
let currentTabId;
let currentHostname = "";

const labels = {safe:"No strong warning signals",warn:"Use caution",danger:"High risk",unknown:"Unable to analyze"};
// Labels and icons translate internal verdict values into user-facing UI text.
// Example: the internal "danger" verdict is shown as "Suspicious URL" with "×".
const details = {
  safe:"No strong URL warning signals were found.",
  warn:"The model found suspicious URL patterns.",
  danger:"Confirmed threat data or an elevated model risk score.",
  unknown:"The URL could not be checked right now."
};
const icons = {safe:"✓",warn:"!",danger:"×",unknown:"?"};
const reasonLabels = {
  url_length:"Unusually long URL",
  host_length:"Unusually long hostname",
  path_length:"Unusually long URL path",
  query_length:"Unusually long query string",
  num_dots_host:"Many dots in hostname",
  num_subdomains:"Many subdomains",
  has_punycode:"Punycode hostname",
  is_ip_host:"IP address used as host",
  has_at_symbol:"@ character in authority",
  has_port:"Non-standard port",
  host_digit_ratio:"Many digits in hostname",
  host_hyphen_count:"Many hyphens in hostname",
  is_suspicious_tld:"Suspicious top-level domain",
  is_https:"Not using HTTPS",
  suspicious_keyword_host_count:"Suspicious keyword in hostname",
  suspicious_keyword_path_count:"Suspicious keyword in URL path",
  brand_mismatch_subdomain:"Brand name in subdomain",
  brand_mismatch_path:"Brand name in URL path",
  num_slashes:"Many slashes in URL",
  num_params:"Many URL parameters",
  num_special_chars:"Many special characters in URL",
  digit_ratio:"Many digits in URL",
  letter_ratio:"Unusual letter pattern in URL",
  has_double_slash_in_path:"Double slash in URL path",
  is_shortener:"URL shortener",
  host_entropy:"Unusual hostname pattern",
  path_entropy:"Unusual URL path pattern",
};

function setTheme(theme) {
  // Apply the selected theme and update the theme button's icon and label.
  // Example: dark mode uses a sun icon so the user can switch to light mode.
  const isDark = theme === "dark";
  popup.dataset.theme = isDark ? "dark" : "light";
  themeToggle.setAttribute("aria-pressed", String(isDark));
  const nextTheme = isDark ? "light" : "dark";
  themeToggle.setAttribute("aria-label", `Switch to ${nextTheme} mode`);
  themeToggle.title = `Switch to ${nextTheme} mode`;
  themeToggle.firstElementChild.textContent = isDark ? "☀" : "☾";
}

function setReasons(items) {
  // Render warning reasons as list items, or show a neutral fallback message.
  // Example: ["Not using HTTPS", "IP address used as host"] becomes two bullets.
  const listItems = items.map(reason => {
    const item = document.createElement("li");
    item.textContent = reasonLabels[reason] || reason;
    return item;
  });
  if (listItems.length === 0) {
    const item = document.createElement("li");
    item.className = "empty-reason";
    item.textContent = "Unusual URL pattern";
    listItems.push(item);
  }
  reasons.replaceChildren(...listItems);
}

function renderState(state) {
  // Display no result before analysis, or map the stored tab result into the UI.
  // Example: a 95% danger score fills 95% of the risk bar and shows a red state.
  if (!state) {
    popup.dataset.state = "idle";
    verdict.textContent = "Not analysed";
    detail.textContent = "Open an HTTP or HTTPS page to check its URL.";
    icon.textContent = "?";
    score.textContent = "--";
    scoreNote.textContent = "A risk score appears after analysis.";
    detectionSource.textContent = "Analysis source is unavailable.";
    threatFreshness.textContent = "";
    scoreTrack.setAttribute("aria-valuenow", "0");
    scoreFill.style.width = "0%";
    setReasons([]);
    return;
  }

  const stateLabel = labels[state.verdict] ? state.verdict : "unknown";
  popup.dataset.state = stateLabel;
  verdict.textContent = labels[stateLabel];
  detail.textContent = state.trusted ? "This hostname is trusted on this device." : details[stateLabel];
  icon.textContent = icons[stateLabel];

  if (typeof state.score === "number") {
    const percent = Math.max(0, Math.min(99, Math.round(state.score * 100)));
    score.textContent = `${percent}%`;
    scoreNote.textContent = "Uncalibrated model risk score.";
    scoreTrack.setAttribute("aria-valuenow", String(percent));
    scoreFill.style.width = `${percent}%`;
  } else {
    score.textContent = "--";
    scoreNote.textContent = "Model risk score unavailable.";
    scoreTrack.setAttribute("aria-valuenow", "0");
    scoreFill.style.width = "0%";
  }

  setReasons(Array.isArray(state.topReasons) ? state.topReasons : []);
  const sourceLabels = {
    threat_intelligence:"Threat intelligence",
    machine_learning:"Machine-learning URL analysis",
    unavailable:"Analysis unavailable"
  };
  detectionSource.textContent = sourceLabels[state.detectionSource] || "Machine-learning URL analysis";
  if (state.iocGeneratedAt) {
    threatFreshness.textContent = `Threat feed generated ${new Date(state.iocGeneratedAt).toLocaleString()}`;
  } else {
    threatFreshness.textContent = "Threat feed status not available";
  }
}

async function render() {
  // Determine the active tab, validate its protocol, and load stored analysis data.
  // Example: "https://example.com" enables trust controls and shows example.com.
  const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
  currentTabId = tab?.id;
  let url;
  try {
    url = new URL(tab?.url);
  } catch {
    url = null;
  }

  currentHostname = url && ["http:", "https:"].includes(url.protocol)
    ? normalizeHostname(url.hostname)
    : "";
  hostElement.textContent = currentHostname || "This page can't be analyzed";
  trustToggle.disabled = !currentHostname;

  const preferences = await chrome.storage.local.get("trustedHosts");
  const trusted = isTrustedHost(currentHostname, preferences.trustedHosts);
  trustToggle.dataset.trusted = String(trusted);
  trustToggle.textContent = trusted ? "Remove trust" : "Trust site";
  trustDescription.textContent = currentHostname
    ? "Skips ML-only warnings for this exact hostname. Confirmed threat matches are never suppressed."
    : "Open an HTTP or HTTPS website to manage trust.";

  if (typeof currentTabId !== "number") {
    renderState(null);
    return;
  }
  const key = `tab_${currentTabId}`;
  const result = await chrome.storage.session.get(key);
  renderState(result[key]);
}

trustToggle.addEventListener("click", async () => {
  // Toggle the exact current hostname in the trusted-host preference.
  // Example: click "Trust site" on example.com to add it and bypass warnings.
  if (!currentHostname) return;
  try {
    const preferences = await chrome.storage.local.get("trustedHosts");
    const hosts = Array.isArray(preferences.trustedHosts)
      ? preferences.trustedHosts.map(normalizeHostname).filter(Boolean)
      : [];
    const trusted = isTrustedHost(currentHostname, hosts);
    const updatedHosts = trusted
      ? hosts.filter(host => host !== currentHostname)
      : [...new Set([...hosts, currentHostname])];
    await chrome.storage.local.set({trustedHosts:updatedHosts});
    trustStatus.textContent = trusted
      ? `${currentHostname} removed from your trusted sites.`
      : `${currentHostname} added. This hostname will be treated as safe.`;
    await render();
  } catch (error) {
    trustStatus.textContent = `Couldn't update trusted sites: ${error.message}`;
  }
});

themeToggle.addEventListener("click", async () => {
  // Switch themes and persist the preference for the next popup opening.
  // Example: light mode changes to dark mode and stores "dark".
  const nextTheme = popup.dataset.theme === "dark" ? "light" : "dark";
  try {
    await chrome.storage.local.set({theme:nextTheme});
    setTheme(nextTheme);
  } catch (error) {
    trustStatus.textContent = `Couldn't save theme preference: ${error.message}`;
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  // React immediately when theme, trusted hosts, or the active tab result changes.
  // Example: changing trustedHosts refreshes this popup's trust button.
  if (area === "local" && changes.theme) setTheme(changes.theme.newValue);
  if (area === "local" && changes.trustedHosts) render().catch(error => {
    trustStatus.textContent = `Couldn't refresh site status: ${error.message}`;
  });
  if (area === "session" && currentTabId !== undefined && changes[`tab_${currentTabId}`]) {
    render().catch(error => {
      trustStatus.textContent = `Couldn't refresh analysis: ${error.message}`;
    });
  }
});

async function initialize() {
  const preferences = await chrome.storage.local.get("theme");
  setTheme(preferences.theme);
  await render();
}

initialize().catch(error => {
  trustStatus.textContent = `Couldn't load PhishGuard: ${error.message}`;
});
