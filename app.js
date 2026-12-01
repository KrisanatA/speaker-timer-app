(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const app = $("app");
  const timerEl = $("timer");
  const minutesEl = $("minutes");
  const secondsEl = $("seconds");
  const startBtn = $("startBtn");
  const resetBtn = $("resetBtn");

  const WARN_AT = 60; // seconds remaining when the timer turns amber
  const MAX_MINUTES = 999;

  const store = {
    get(key, fallback) {
      try {
        const v = localStorage.getItem("presentation-timer:" + key);
        return v === null ? fallback : v;
      } catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem("presentation-timer:" + key, String(value)); } catch { /* ignore */ }
    },
  };

  const state = {
    duration: clampDuration(parseInt(store.get("duration", "600"), 10)), // seconds
    remaining: 0,     // seconds (float) while paused
    endTime: null,    // ms timestamp while running
    tick: null,
  };
  state.remaining = state.duration;

  function clampDuration(s) {
    if (!Number.isFinite(s) || s < 0) return 600;
    return Math.min(s, MAX_MINUTES * 60 + 59);
  }

  const pad = (n) => String(n).padStart(2, "0");
  const isRunning = () => state.endTime !== null;

  function currentRemaining() {
    if (!isRunning()) return state.remaining;
    return Math.max(0, (state.endTime - Date.now()) / 1000);
  }

  function render() {
    const remaining = currentRemaining();
    // Round up so the display shows 10:00 at start and only hits 00:00 at the end.
    const whole = Math.ceil(remaining - 1e-6);
    minutesEl.textContent = pad(Math.floor(whole / 60));
    secondsEl.textContent = pad(whole % 60);

    const done = whole === 0 && state.duration > 0 && (isRunning() || state.remaining === 0);
    timerEl.classList.toggle("done", done);
    timerEl.classList.toggle("warn", !done && whole <= WARN_AT && whole < state.duration);
    app.classList.toggle("running", isRunning());
    startBtn.textContent = isRunning() ? "Pause" : (whole < state.duration && whole > 0 ? "Resume" : "Start");
    document.title = (isRunning() ? `${pad(Math.floor(whole / 60))}:${pad(whole % 60)} · ` : "") + "Presentation Timer";

    if (isRunning() && remaining <= 0) {
      stopTicking();
      state.endTime = null;
      state.remaining = 0;
      startBtn.textContent = "Start";
      app.classList.remove("running");
    }
  }

  function stopTicking() {
    clearInterval(state.tick);
    state.tick = null;
  }

  function start() {
    if (isRunning()) return;
    if (state.remaining <= 0) state.remaining = state.duration;
    if (state.remaining <= 0) return;
    state.endTime = Date.now() + state.remaining * 1000;
    state.tick = setInterval(render, 100);
    render();
  }

  function pause() {
    if (!isRunning()) return;
    state.remaining = currentRemaining();
    state.endTime = null;
    stopTicking();
    render();
  }

  function reset() {
    stopTicking();
    state.endTime = null;
    state.remaining = state.duration;
    render();
  }

  function toggle() { isRunning() ? pause() : start(); }

  startBtn.addEventListener("click", toggle);
  resetBtn.addEventListener("click", reset);

  document.addEventListener("keydown", (e) => {
    if (e.target instanceof HTMLInputElement) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.code === "Space") { e.preventDefault(); toggle(); }
    else if (e.key === "r" || e.key === "R") reset();
  });

  // Expose a small internal API for the editing / fullscreen modules below.
  window.__timer = { state, store, render, reset, isRunning, clampDuration, pad, MAX_MINUTES };

  render();
})();
