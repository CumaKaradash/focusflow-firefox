// FocusFlow – background.js
// Pomodoro state management, alarms, tab blocking

const DEFAULT_BLOCKED = [
  "instagram.com",
  "twitter.com",
  "x.com",
  "youtube.com",
  "facebook.com",
  "tiktok.com",
  "reddit.com",
  "twitch.tv",
  "netflix.com",
  "9gag.com"
];

const POMODORO_DURATION  = 25 * 60; // seconds
const SHORT_BREAK        = 5  * 60;
const LONG_BREAK         = 15 * 60;

let state = {
  running:      false,
  mode:         "work",       // "work" | "short_break" | "long_break"
  secondsLeft:  POMODORO_DURATION,
  pomodoroCount: 0,
  startedAt:    null,
  blockedSites: [...DEFAULT_BLOCKED],
  customSites:  []
};

// ── Persist & restore ────────────────────────────────────────────────────────
function saveState() {
  browser.storage.local.set({ focusState: state });
}

async function loadState() {
  const data = await browser.storage.local.get("focusState");
  if (data.focusState) {
    state = { ...state, ...data.focusState };
    // Re-attach tick if a session was running when browser closed
    if (state.running && state.startedAt) {
      const elapsed = Math.floor((Date.now() - state.startedAt) / 1000);
      state.secondsLeft = Math.max(0, state.secondsLeft - elapsed);
      state.startedAt   = Date.now();
      if (state.secondsLeft > 0) {
        startTick();
      } else {
        handleTimerEnd();
      }
    }
  }
}

// ── Timer logic (MV3: uses browser.alarms instead of setInterval) ─────────────
let tickInterval = null; // kept for compatibility but unused in MV3

function startTick() {
  // Use browser.alarms for persistence in MV3 service workers
  browser.alarms.create("focusTick", { periodInMinutes: 1/60 }); // ~1 second
}

browser.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name !== "focusTick") return;
  if (!state.running) { clearInterval(tickInterval); return; }
  state.secondsLeft--;
  broadcast({ type: "TICK", secondsLeft: state.secondsLeft, mode: state.mode });
  if (state.secondsLeft <= 0) handleTimerEnd();
  else saveState();
});

function handleTimerEnd() {
  clearInterval(tickInterval);
  if (state.mode === "work") {
    state.pomodoroCount++;
    const isLong = state.pomodoroCount % 4 === 0;
    state.mode       = isLong ? "long_break" : "short_break";
    state.secondsLeft = isLong ? LONG_BREAK : SHORT_BREAK;
    notify("🎉 Pomodoro complete!", isLong
      ? `Session ${state.pomodoroCount} done. Long break (15 min) starting.`
      : "Short break (5 min) starting. Well done!");
  } else {
    state.mode        = "work";
    state.secondsLeft = POMODORO_DURATION;
    notify("☕ Break's over!", "You're ready to start a new work session.");
  }
  state.running   = false;
  state.startedAt = null;
  saveState();
  broadcast({ type: "STATE", state: publicState() });
  updateBadge();
}

// ── Public API (called from popup via messages) ──────────────────────────────
function startSession() {
  state.running   = true;
  state.mode      = "work";
  state.secondsLeft = POMODORO_DURATION;
  state.startedAt = Date.now();
  saveState();
  startTick();
  updateBadge();
  broadcast({ type: "STATE", state: publicState() });
}

function pauseSession() {
  state.running = false;
  state.startedAt = null;
  clearInterval(tickInterval);
  saveState();
  updateBadge();
  broadcast({ type: "STATE", state: publicState() });
}

function resumeSession() {
  state.running   = true;
  state.startedAt = Date.now();
  saveState();
  startTick();
  updateBadge();
  broadcast({ type: "STATE", state: publicState() });
}

function stopSession() {
  state.running     = false;
  state.mode        = "work";
  state.secondsLeft = POMODORO_DURATION;
  state.startedAt   = null;
  clearInterval(tickInterval);
  saveState();
  updateBadge();
  broadcast({ type: "STATE", state: publicState() });
}

function addSite(domain) {
  domain = domain.replace(/^https?:\/\//, "").replace(/\//g, "").toLowerCase();
  if (!state.blockedSites.includes(domain)) {
    state.customSites.push(domain);
    state.blockedSites.push(domain);
    saveState();
  }
}

function removeSite(domain) {
  state.customSites  = state.customSites.filter(s => s !== domain);
  state.blockedSites = state.blockedSites.filter(s => s !== domain);
  saveState();
}

// ── Helpers ──────────────────────────────────────────────────────────────────
function publicState() {
  return {
    running:       state.running,
    mode:          state.mode,
    secondsLeft:   state.secondsLeft,
    pomodoroCount: state.pomodoroCount,
    blockedSites:  state.blockedSites,
    customSites:   state.customSites
  };
}

function broadcast(msg) {
  browser.runtime.sendMessage(msg).catch(() => {});
}

function notify(title, message) {
  browser.notifications.create({
    type:    "basic",
    iconUrl: "icons/icon48.png",
    title,
    message
  });
}

function updateBadge() {
  if (state.running) {
    const m = Math.floor(state.secondsLeft / 60).toString().padStart(2, "0");
    browser.browserAction.setBadgeText({ text: m });
    browser.browserAction.setBadgeBackgroundColor({
      color: state.mode === "work" ? "#e74c3c" : "#27ae60"
    });
  } else {
    browser.browserAction.setBadgeText({ text: "" });
  }
}

// ── Is this URL blocked? ─────────────────────────────────────────────────────
function isBlocked(url) {
  if (!state.running || state.mode !== "work") return false;
  try {
    const hostname = new URL(url).hostname.replace(/^www\./, "");
    return state.blockedSites.some(site => hostname === site || hostname.endsWith("." + site));
  } catch { return false; }
}

// ── Message handler ──────────────────────────────────────────────────────────
browser.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  switch (msg.type) {
    case "GET_STATE":   sendResponse(publicState());       break;
    case "START":       startSession();                    break;
    case "PAUSE":       pauseSession();                    break;
    case "RESUME":      resumeSession();                   break;
    case "STOP":        stopSession();                     break;
    case "ADD_SITE":    addSite(msg.domain);               break;
    case "REMOVE_SITE": removeSite(msg.domain);            break;
    case "IS_BLOCKED":  sendResponse(isBlocked(msg.url));  break;
  }
  return true;
});

// ── Init ─────────────────────────────────────────────────────────────────────
loadState();
