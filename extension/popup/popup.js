async function render() {
  const [tab] = await chrome.tabs.query({active:true,currentWindow:true});
  const key = `tab_${tab.id}`;
  const state = (await chrome.storage.session.get(key))[key];
  let host = "";
  try { host = new URL(tab.url).host; } catch {}
  document.querySelector("#host").textContent = host || "No URL";
  const popup = document.querySelector("#popup");
  const verdict = document.querySelector("#verdict");
  const detail = document.querySelector("#verdict-detail");
  const icon = document.querySelector("#verdict-icon");
  const score = document.querySelector("#score");
  const scoreNote = document.querySelector("#score-note");
  const scoreTrack = document.querySelector(".score-track");
  const scoreFill = document.querySelector("#score-fill");
  const reasons = document.querySelector("#reasons");

  if (!state) {
    popup.dataset.state = "idle";
    verdict.textContent = "Not analysed";
    detail.textContent = "Open an HTTP or HTTPS page to check its URL.";
    icon.textContent = "?";
    score.textContent = "--";
    scoreNote.textContent = "A score appears after analysis.";
    scoreTrack.setAttribute("aria-valuenow", "0");
    scoreFill.style.width = "0%";
    return;
  }
  const labels={safe:"Likely safe",warn:"Use caution",danger:"Suspicious URL",unknown:"Unable to analyze"};
  const details={
    safe:"No strong URL warning signals were found.",
    warn:"This URL has signals worth checking.",
    danger:"Several signals make this URL look risky.",
    unknown:"The URL could not be checked right now."
  };
  const icons={safe:"✓",warn:"!",danger:"×",unknown:"?"};
  popup.dataset.state = state.verdict;
  verdict.textContent = labels[state.verdict] || labels.unknown;
  detail.textContent = details[state.verdict] || details.unknown;
  icon.textContent = icons[state.verdict] || icons.unknown;
  verdict.className = "verdict-title";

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

  const items = state.topReasons.map(reason => {
    const item = document.createElement("li");
    item.textContent = reason;
    return item;
  });
  if (items.length === 0) {
    const item = document.createElement("li");
    item.className = "empty-reason";
    item.textContent = "No specific warning signals to show.";
    items.push(item);
  }
  reasons.replaceChildren(...items);
}
render();
