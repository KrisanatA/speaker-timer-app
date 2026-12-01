(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const app = $("app");
  const timerEl = $("timer");
  const minutesEl = $("minutes");
  const secondsEl = $("seconds");
  const startBtn = $("startBtn");
  const resetBtn = $("resetBtn");

  const DEFAULT_WARN_AT = 60; // seconds remaining when the timer turns amber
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
    warnAt: clampWarn(parseInt(store.get("warnAt", String(DEFAULT_WARN_AT)), 10)), // seconds; 0 = off
    remaining: 0,     // seconds (float) while paused
    endTime: null,    // ms timestamp while running
    tick: null,
  };
  state.remaining = state.duration;

  function clampDuration(s) {
    if (!Number.isFinite(s) || s < 0) return 600;
    return Math.min(s, MAX_MINUTES * 60 + 59);
  }

  function clampWarn(s) {
    if (!Number.isFinite(s) || s < 0) return DEFAULT_WARN_AT;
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
    maybeRefit(); // digit count can change (e.g. 100:00 → 99:59) in full screen

    const done = whole === 0 && state.duration > 0 && (isRunning() || state.remaining === 0);
    timerEl.classList.toggle("done", done);
    timerEl.classList.toggle("warn", !done && state.warnAt > 0 && whole <= state.warnAt && whole < state.duration);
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

  // ---------- Tap-to-edit ----------
  const captionEl = $("caption");
  const DEFAULT_CAPTION = "Including Q&A";

  /**
   * Swap a button for an <input> in place. Enter/blur commits, Escape cancels.
   * onCommit receives the raw string value.
   */
  function editInPlace(el, { type = "text", value, className = "", attrs = {}, onCommit }) {
    const input = document.createElement("input");
    input.type = type;
    input.value = value;
    input.className = "edit-input " + className;
    for (const [k, v] of Object.entries(attrs)) input.setAttribute(k, v);

    let finished = false;
    const finish = (commit) => {
      if (finished) return;
      finished = true;
      const raw = input.value;
      input.replaceWith(el);
      if (commit) onCommit(raw);
      render();
    };

    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") { e.preventDefault(); finish(true); }
      else if (e.key === "Escape") { e.preventDefault(); finish(false); }
      else if (e.key === "Tab" && el.classList.contains("digits")) {
        // Tab between minutes and seconds.
        e.preventDefault();
        finish(true);
        const next = el === minutesEl ? secondsEl : minutesEl;
        next.click();
      }
    });
    input.addEventListener("blur", () => finish(true));

    el.replaceWith(input);
    input.focus();
    input.select();
    return input;
  }

  function setDuration(minutes, seconds) {
    state.duration = clampDuration(minutes * 60 + seconds);
    store.set("duration", state.duration);
    reset();
  }

  function editDigits(el) {
    if (isRunning()) return; // avoid accidental edits mid-talk
    const isMin = el === minutesEl;
    const whole = Math.ceil(currentRemaining() - 1e-6);
    editInPlace(el, {
      type: "number",
      value: el.textContent,
      attrs: {
        inputmode: "numeric",
        pattern: "[0-9]*",
        min: "0",
        max: isMin ? String(MAX_MINUTES) : "59",
        "aria-label": isMin ? "Minutes" : "Seconds",
      },
      onCommit(raw) {
        let n = parseInt(raw, 10);
        if (!Number.isFinite(n) || n < 0) n = 0;
        let m = Math.floor(whole / 60);
        let s = whole % 60;
        if (isMin) m = Math.min(n, MAX_MINUTES);
        else s = Math.min(n, 59);
        setDuration(m, s);
      },
    });
  }

  minutesEl.addEventListener("click", () => editDigits(minutesEl));
  secondsEl.addEventListener("click", () => editDigits(secondsEl));

  function setCaption(text) {
    captionEl.textContent = text;
    store.set("caption", text);
  }
  captionEl.textContent = store.get("caption", DEFAULT_CAPTION);

  // ---------- Full screen ----------
  const fsBtn = $("fsBtn");
  const canNativeFs = !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
  const fsElement = () => document.fullscreenElement || document.webkitFullscreenElement;
  const isFs = () => app.classList.contains("fullscreen");
  let hideTimer = null;
  let lastFitKey = "";

  /** Scale the timer so "MM:SS" spans the full viewport width (capped by height). */
  function fitTimer() {
    if (!isFs()) {
      timerEl.style.fontSize = "";
      lastFitKey = "";
      return;
    }
    const probe = 100;
    timerEl.style.fontSize = probe + "px";
    const width = timerEl.scrollWidth || 1;
    const byWidth = probe * (window.innerWidth * 0.96) / width;
    const byHeight = window.innerHeight * 0.78;
    timerEl.style.fontSize = Math.floor(Math.min(byWidth, byHeight)) + "px";
    lastFitKey = `${window.innerWidth}x${window.innerHeight}:${minutesEl.textContent.length}`;
  }

  function maybeRefit() {
    if (isFs() && lastFitKey !== `${window.innerWidth}x${window.innerHeight}:${minutesEl.textContent.length}`) fitTimer();
  }

  function setFsClass(on) {
    app.classList.toggle("fullscreen", on);
    fsBtn.textContent = on ? "Exit full screen" : "Full screen";
    fsBtn.setAttribute("aria-label", fsBtn.textContent);
    if (on) showControlsBriefly(); else { clearTimeout(hideTimer); app.classList.remove("controls-hidden"); }
    fitTimer();
  }

  function enterFs() {
    setFsClass(true);
    const el = document.documentElement;
    const req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (req) {
      try {
        const p = req.call(el, { navigationUI: "hide" });
        if (p && p.catch) p.catch(() => { /* CSS-only fallback stays active */ });
      } catch { /* CSS-only fallback (e.g. iPhone Safari) */ }
    }
  }

  function exitFs() {
    if (fsElement()) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      if (exit) exit.call(document);
    }
    setFsClass(false);
  }

  fsBtn.addEventListener("click", () => (isFs() ? exitFs() : enterFs()));

  const onFsChange = () => {
    // User left native full screen (e.g. Esc key) — leave our mode too.
    if (!fsElement() && isFs() && canNativeFs) setFsClass(false);
  };
  document.addEventListener("fullscreenchange", onFsChange);
  document.addEventListener("webkitfullscreenchange", onFsChange);
  window.addEventListener("resize", () => fitTimer());

  // Auto-hide controls in full screen; any pointer movement / tap brings them back.
  function showControlsBriefly() {
    app.classList.remove("controls-hidden");
    clearTimeout(hideTimer);
    if (isFs()) hideTimer = setTimeout(() => app.classList.add("controls-hidden"), 2500);
  }
  ["pointermove", "pointerdown", "keydown"].forEach((ev) =>
    document.addEventListener(ev, () => { if (isFs()) showControlsBriefly(); }, { passive: true })
  );

  document.addEventListener("keydown", (e) => {
    if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "f" || e.key === "F") isFs() ? exitFs() : enterFs();
    else if (e.key === "Escape" && isFs()) exitFs();
  });

  // ---------- Warning threshold ----------
  const warnBtn = $("warnBtn");
  const formatMS = (s) => `${Math.floor(s / 60)}:${pad(s % 60)}`;

  function renderWarnBtn() {
    warnBtn.textContent = state.warnAt > 0 ? `Warning at ${formatMS(state.warnAt)} left` : "Warning off";
  }

  /** Accepts "m:ss" (e.g. "1:30") or a plain number of minutes (e.g. "2", "0.5"). Empty or 0 turns it off. */
  function parseWarn(raw) {
    const t = raw.trim();
    if (!t) return 0;
    const m = t.match(/^(\d+):(\d{1,2})$/);
    if (m) return parseInt(m[1], 10) * 60 + Math.min(parseInt(m[2], 10), 59);
    const n = parseFloat(t);
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 60) : null;
  }

  warnBtn.addEventListener("click", () => {
    editInPlace(warnBtn, {
      value: state.warnAt > 0 ? formatMS(state.warnAt) : "0:00",
      className: "warn-setting",
      attrs: { "aria-label": "Warning time remaining (m:ss, 0 to turn off)", inputmode: "numeric", enterkeyhint: "done" },
      onCommit(raw) {
        const s = parseWarn(raw);
        if (s === null) return; // invalid input: keep previous value
        state.warnAt = clampWarn(s);
        store.set("warnAt", state.warnAt);
        renderWarnBtn();
      },
    });
  });
  renderWarnBtn();

  captionEl.addEventListener("click", () => {
    editInPlace(captionEl, {
      value: captionEl.textContent,
      className: "caption",
      attrs: { "aria-label": "Caption", maxlength: "80", enterkeyhint: "done" },
      onCommit(raw) { setCaption(raw.trim() || DEFAULT_CAPTION); },
    });
  });

  render();
})();
