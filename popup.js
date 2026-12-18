// FocusFlow – popup.js

const TOTAL = { work: 25 * 60, short_break: 5 * 60, long_break: 15 * 60 };
const CIRCUMFERENCE = 2 * Math.PI * 65; // r=65

const timerDisplay = document.getElementById("timerDisplay");
const timerMode    = document.getElementById("timerMode");
const statusBadge  = document.getElementById("statusBadge");
const mainBtn      = document.getElementById("mainBtn");
const stopBtn      = document.getElementById("stopBtn");
const ringProgress = document.getElementById("ringProgress");
const siteList     = document.getElementById("siteList");
const siteInput    = document.getElementById("siteInput");
const addSiteBtn   = document.getElementById("addSiteBtn");
const dotsEl       = document.getElementById("dots");

let currentState = null;
let paused = false;

// ── Rendering ────────────────────────────────────────────────────────────────

function fmt(s) {
  const m = Math.floor(s / 60).toString().padStart(2, "0");
  const sec = (s % 60).toString().padStart(2, "0");
  return `${m}:${sec}`;
}

function renderState(st) {
  currentState = st;

  // Timer
  timerDisplay.textContent = fmt(st.secondsLeft);

  // Mode label
  const labels = { work: "Work", short_break: "Short Break", long_break: "Long Break" };
  timerMode.textContent = labels[st.mode] || "Work";

  // Ring
  const total = TOTAL[st.mode] || TOTAL.work;
  const fraction = st.secondsLeft / total;
  const offset = CIRCUMFERENCE * (1 - fraction);
  ringProgress.style.strokeDashoffset = offset;
  ringProgress.className = "ring-progress" + (st.mode !== "work" ? " break" : "");

  // Badge
  if (st.running) {
    if (st.mode === "work") {
      statusBadge.textContent = "Focus";
      statusBadge.className = "badge";
    } else {
      statusBadge.textContent = "Break";
      statusBadge.className = "badge break";
    }
  } else {
    statusBadge.textContent = "Idle";
    statusBadge.className = "badge idle";
  }

  // Buttons
  if (st.running) {
    mainBtn.textContent = "⏸ Pause";
    mainBtn.className = "btn btn-primary";
    stopBtn.style.display = "";
    paused = false;
  } else if (paused) {
    mainBtn.textContent = "▶ Resume";
    mainBtn.className = "btn btn-primary green";
    stopBtn.style.display = "";
  } else {
    mainBtn.textContent = "▶ Start";
    mainBtn.className = "btn btn-primary";
    stopBtn.style.display = "none";
    paused = false;
  }

  // Dots
  const dots = dotsEl.querySelectorAll(".dot");
  dots.forEach((d, i) => {
    d.className = "dot" + (i < (st.pomodoroCount % 4 || (st.pomodoroCount > 0 && st.mode === "work" ? 0 : 0)) ? " filled" : "");
  });
  // Simpler: fill by completed count mod 4
  const filled = st.pomodoroCount % 4;
  dots.forEach((d, i) => { d.className = "dot" + (i < filled ? " filled" : ""); });

  // Sites
  renderSites(st.blockedSites || []);
}

function renderSites(sites) {
  while (siteList.firstChild) siteList.removeChild(siteList.firstChild);
  sites.forEach(site => {
    const item = document.createElement("div");
    item.className = "site-item";

    const span = document.createElement("span");
    span.className = "site-name";
    span.textContent = site;

    const btn = document.createElement("button");
    btn.className = "site-remove";
    btn.dataset.site = site;
    btn.title = "Remove";
    btn.textContent = "×";

    item.appendChild(span);
    item.appendChild(btn);
    siteList.appendChild(item);
  });
}

// ── Events ───────────────────────────────────────────────────────────────────

mainBtn.addEventListener("click", () => {
  if (!currentState) return;
  if (currentState.running) {
    paused = true;
    browser.runtime.sendMessage({ type: "PAUSE" });
  } else if (paused) {
    paused = false;
    browser.runtime.sendMessage({ type: "RESUME" });
  } else {
    browser.runtime.sendMessage({ type: "START" });
  }
});

stopBtn.addEventListener("click", () => {
  paused = false;
  browser.runtime.sendMessage({ type: "STOP" });
});

siteList.addEventListener("click", (e) => {
  const btn = e.target.closest(".site-remove");
  if (!btn) return;
  browser.runtime.sendMessage({ type: "REMOVE_SITE", domain: btn.dataset.site });
  // Optimistic UI
  btn.closest(".site-item").remove();
});

addSiteBtn.addEventListener("click", addSite);
siteInput.addEventListener("keydown", (e) => { if (e.key === "Enter") addSite(); });

function addSite() {
  const val = siteInput.value.trim();
  if (!val) return;
  browser.runtime.sendMessage({ type: "ADD_SITE", domain: val });
  siteInput.value = "";
  // Refresh state
  browser.runtime.sendMessage({ type: "GET_STATE" }).then(renderState);
}

// ── Listen to background ticks ───────────────────────────────────────────────

browser.runtime.onMessage.addListener((msg) => {
  if (msg.type === "TICK") {
    if (currentState) {
      currentState.secondsLeft = msg.secondsLeft;
      timerDisplay.textContent = fmt(msg.secondsLeft);
      const total = TOTAL[currentState.mode] || TOTAL.work;
      const fraction = msg.secondsLeft / total;
      ringProgress.style.strokeDashoffset = CIRCUMFERENCE * (1 - fraction);
    }
  } else if (msg.type === "STATE") {
    renderState(msg.state);
  }
});

// ── Init ─────────────────────────────────────────────────────────────────────

browser.runtime.sendMessage({ type: "GET_STATE" }).then(renderState).catch(console.error);
