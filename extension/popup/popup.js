import {isTrustedHost, normalizeHostname} from "../site-preferences.js";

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
let currentTabId;
let currentHostname = "";

const labels = {safe:"Likely safe",warn:"Use caution",danger:"Suspicious URL",unknown:"Unable to analyze"};
const details = {
  safe:"No strong URL warning signals were found.",
  warn:"This URL has signals worth checking.",
  danger:"Several signals make this URL look risky.",
  unknown:"The URL could not be checked right now."
};
const icons = {safe:"✓",warn:"!",danger:"×",unknown:"?"};

function setTheme(theme) {
  const isDark = theme === "dark";
  popup.dataset.theme = isDark ? "dark" : "light";
  themeToggle.setAttribute("aria-pressed", String(isDark));
  const nextTheme = isDark ? "light" : "dark";
  themeToggle.setAttribute("aria-label", `Switch to ${nextTheme} mode`);
  themeToggle.title = `Switch to ${nextTheme} mode`;
  themeToggle.firstElementChild.textContent = isDark ? "☀" : "☾";
}

function setReasons(items) {
  const listItems = items.map(reason => {
    const item = document.createElement("li");
    item.textContent = reason;
    return item;
  });
  if (listItems.length === 0) {
    const item = document.createElement("li");
    item.className = "empty-reason";
    item.textContent = "No specific warning signals to show.";
    listItems.push(item);
  }
  reasons.replaceChildren(...listItems);
}

function renderState(state) {
  if (!state) {
    popup.dataset.state = "idle";
    verdict.textContent = "Not analysed";
    detail.textContent = "Open an HTTP or HTTPS page to check its URL.";
    icon.textContent = "?";
    score.textContent = "--";
    scoreNote.textContent = "A score appears after analysis.";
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
    const percent = Math.max(0, Math.min(100, Math.round(state.score * 100)));
    score.textContent = `${percent}%`;
    scoreNote.textContent = "Lower scores indicate fewer warning signals.";
    scoreTrack.setAttribute("aria-valuenow", String(percent));
    scoreFill.style.width = `${percent}%`;
  } else {
    score.textContent = "--";
    scoreNote.textContent = "A score is unavailable for this check.";
    scoreTrack.setAttribute("aria-valuenow", "0");
    scoreFill.style.width = "0%";
  }

  setReasons(Array.isArray(state.topReasons) ? state.topReasons : []);
}

async function render() {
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
    ? "Skips warnings for this exact hostname on this device."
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
  const nextTheme = popup.dataset.theme === "dark" ? "light" : "dark";
  try {
    await chrome.storage.local.set({theme:nextTheme});
    setTheme(nextTheme);
  } catch (error) {
    trustStatus.textContent = `Couldn't save theme preference: ${error.message}`;
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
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
