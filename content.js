// FocusFlow – content.js
// Intercepts page load and shows full-screen overlay if site is blocked

(function () {
  "use strict";

  let overlayInjected = false;

  function injectOverlay() {
    if (overlayInjected) return;
    overlayInjected = true;

    document.documentElement.style.overflow = "hidden";

    const overlay = document.createElement("div");
    overlay.id = "__focusflow_overlay__";

    // Inject styles via a <style> element to avoid innerHTML
    const style = document.createElement("style");
    style.textContent = `
      @import url('https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&family=Syne:wght@700;800&display=swap');
      #__focusflow_overlay__ { position:fixed!important;inset:0!important;z-index:2147483647!important;display:flex!important;flex-direction:column!important;align-items:center!important;justify-content:center!important;background:#0a0a0f!important;font-family:'Space Mono',monospace!important;color:#fff!important;overflow:hidden!important; }
      #__focusflow_overlay__ .ff-bg { position:absolute;inset:0;background:radial-gradient(ellipse 80% 60% at 50% 40%,#1a0a2e 0%,#0a0a0f 70%);z-index:0; }
      #__focusflow_overlay__ .ff-grid { position:absolute;inset:0;background-image:linear-gradient(rgba(255,59,59,0.06) 1px,transparent 1px),linear-gradient(90deg,rgba(255,59,59,0.06) 1px,transparent 1px);background-size:48px 48px;z-index:0; }
      #__focusflow_overlay__ .ff-content { position:relative;z-index:1;text-align:center;max-width:560px;padding:32px; }
      #__focusflow_overlay__ .ff-icon { font-size:72px;line-height:1;margin-bottom:24px;animation:ff-pulse 2s ease-in-out infinite; }
      @keyframes ff-pulse { 0%,100%{transform:scale(1)} 50%{transform:scale(1.08)} }
      #__focusflow_overlay__ .ff-title { font-family:'Syne',sans-serif;font-size:36px;font-weight:800;letter-spacing:-1px;color:#ff3b3b;margin:0 0 8px;text-transform:uppercase; }
      #__focusflow_overlay__ .ff-sub { font-size:13px;letter-spacing:3px;text-transform:uppercase;color:rgba(255,255,255,0.4);margin-bottom:40px; }
      #__focusflow_overlay__ .ff-timer-wrap { background:rgba(255,59,59,0.08);border:1px solid rgba(255,59,59,0.25);border-radius:12px;padding:20px 40px;margin-bottom:32px;display:inline-block; }
      #__focusflow_overlay__ .ff-timer-label { font-size:11px;letter-spacing:4px;text-transform:uppercase;color:rgba(255,255,255,0.35);margin-bottom:6px; }
      #__focusflow_overlay__ .ff-timer { font-family:'Space Mono',monospace;font-size:52px;font-weight:700;color:#ff3b3b;letter-spacing:4px;line-height:1; }
      #__focusflow_overlay__ .ff-message { font-size:14px;color:rgba(255,255,255,0.55);line-height:1.7;margin-bottom:40px; }
      #__focusflow_overlay__ .ff-message strong { color:rgba(255,255,255,0.85); }
      #__focusflow_overlay__ .ff-back-btn { display:inline-block;padding:12px 28px;background:transparent;border:1px solid rgba(255,255,255,0.2);border-radius:6px;color:rgba(255,255,255,0.5);font-family:'Space Mono',monospace;font-size:12px;letter-spacing:2px;text-transform:uppercase;cursor:pointer;transition:all 0.2s;text-decoration:none; }
      #__focusflow_overlay__ .ff-back-btn:hover { border-color:rgba(255,255,255,0.4);color:rgba(255,255,255,0.8);background:rgba(255,255,255,0.04); }
      #__focusflow_overlay__ .ff-site-name { display:inline-block;background:rgba(255,59,59,0.15);border:1px solid rgba(255,59,59,0.3);border-radius:4px;padding:2px 8px;color:#ff6b6b;font-size:12px;margin-bottom:20px; }
      #__focusflow_overlay__ .ff-scanline { position:absolute;inset:0;background:repeating-linear-gradient(0deg,transparent,transparent 2px,rgba(0,0,0,0.03) 2px,rgba(0,0,0,0.03) 4px);pointer-events:none;z-index:0; }
    `;
    overlay.appendChild(style);

    // Build DOM elements manually (no innerHTML)
    const bg = document.createElement("div"); bg.className = "ff-bg";
    const grid = document.createElement("div"); grid.className = "ff-grid";
    const scanline = document.createElement("div"); scanline.className = "ff-scanline";

    const content = document.createElement("div"); content.className = "ff-content";

    const icon = document.createElement("div"); icon.className = "ff-icon"; icon.textContent = "☕";

    const title = document.createElement("h1"); title.className = "ff-title"; title.textContent = "Focus Mode Active";
    const sub = document.createElement("p"); sub.className = "ff-sub"; sub.textContent = "FocusFlow Pomodoro Session";

    const siteName = document.createElement("div"); siteName.id = "__ff_sitename__"; siteName.className = "ff-site-name";
    siteName.textContent = location.hostname;

    const timerWrap = document.createElement("div"); timerWrap.className = "ff-timer-wrap";
    const timerLabel = document.createElement("div"); timerLabel.className = "ff-timer-label"; timerLabel.textContent = "Time Left";
    const timerEl = document.createElement("div"); timerEl.className = "ff-timer"; timerEl.id = "__focusflow_timer__"; timerEl.textContent = "--:--";
    timerWrap.appendChild(timerLabel);
    timerWrap.appendChild(timerEl);

    const msg = document.createElement("p"); msg.className = "ff-message";
    const msgLine1 = document.createTextNode("You are ");
    const msgStrong = document.createElement("strong"); msgStrong.textContent = "in a focus session";
    const msgLine2 = document.createTextNode(".\nThis site is blocked until your session ends.");
    msg.appendChild(msgLine1); msg.appendChild(msgStrong); msg.appendChild(msgLine2);

    const backBtn = document.createElement("a"); backBtn.href = "#"; backBtn.className = "ff-back-btn"; backBtn.id = "__ff_back__"; backBtn.textContent = "← Go Back";

    content.appendChild(icon); content.appendChild(title); content.appendChild(sub);
    content.appendChild(siteName); content.appendChild(timerWrap);
    content.appendChild(msg); content.appendChild(backBtn);

    overlay.appendChild(bg); overlay.appendChild(grid); overlay.appendChild(scanline);
    overlay.appendChild(content);

    document.documentElement.appendChild(overlay);

    document.getElementById("__ff_back__").addEventListener("click", (e) => {
      e.preventDefault();
      history.back();
    });
  }

  function removeOverlay() {
    const el = document.getElementById("__focusflow_overlay__");
    if (el) {
      el.remove();
      document.documentElement.style.overflow = "";
      overlayInjected = false;
    }
  }

  function formatTime(seconds) {
    const m = Math.floor(seconds / 60).toString().padStart(2, "0");
    const s = (seconds % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  }

  function updateTimer(seconds) {
    const el = document.getElementById("__focusflow_timer__");
    if (el) el.textContent = formatTime(seconds);
  }

  // Check on page load
  browser.runtime.sendMessage({ type: "IS_BLOCKED", url: location.href })
    .then(blocked => {
      if (blocked) injectOverlay();
    })
    .catch(() => {});

  // Listen to ticks from background
  browser.runtime.onMessage.addListener((msg) => {
    if (msg.type === "TICK") {
      updateTimer(msg.secondsLeft);
    } else if (msg.type === "STATE") {
      if (!msg.state.running || msg.state.mode !== "work") {
        removeOverlay();
      }
    }
  });
})();
