(function () {
  if (window.__siteBgmMounted) return;
  window.__siteBgmMounted = true;

  const STORAGE_KEY = "jothimama_bgm_state_v1";
  const TARGET_VOLUME = 0.55;
  const SRC = "./assets/bgm.mp3";

  const style = document.createElement("style");
  style.textContent = `
    .bgm-btn {
      position: fixed;
      top: clamp(14px, 3vw, 24px);
      right: clamp(14px, 3vw, 24px);
      z-index: 60;
      height: 42px;
      padding: 0 14px;
      display: inline-flex;
      align-items: center;
      gap: 9px;
      border-radius: 999px;
      border: 1.5px solid rgba(255, 255, 255, 0.24);
      background: rgba(18, 18, 22, 0.72);
      color: #ffffff;
      font-family: "Inter Tight", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      font-size: 12px;
      font-weight: 600;
      letter-spacing: 0.04em;
      cursor: pointer;
      box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28);
      backdrop-filter: blur(10px);
      -webkit-backdrop-filter: blur(10px);
      transition: transform 160ms ease, background-color 180ms ease, border-color 180ms ease, opacity 180ms ease;
      user-select: none;
      -webkit-tap-highlight-color: transparent;
    }

    .bgm-btn:hover {
      transform: translateY(-1px);
      background: rgba(18, 18, 22, 0.9);
      border-color: rgba(255, 255, 255, 0.45);
    }

    .bgm-btn:active {
      transform: translateY(0);
    }

    .bgm-btn:focus-visible {
      outline: 2px solid #ffffff;
      outline-offset: 3px;
    }

    .bgm-bars {
      display: inline-flex;
      align-items: flex-end;
      gap: 2.5px;
      width: 15px;
      height: 14px;
    }

    .bgm-bar {
      width: 2.5px;
      height: 5px;
      border-radius: 2px;
      background: currentColor;
      transform-origin: bottom;
      transition: height 180ms ease, opacity 180ms ease;
    }

    .bgm-btn[data-playing="true"] .bgm-bar:nth-child(1) {
      animation: bgm-eq 0.9s ease-in-out infinite 0s;
    }
    .bgm-btn[data-playing="true"] .bgm-bar:nth-child(2) {
      animation: bgm-eq 0.72s ease-in-out infinite 0.18s;
    }
    .bgm-btn[data-playing="true"] .bgm-bar:nth-child(3) {
      animation: bgm-eq 0.84s ease-in-out infinite 0.34s;
    }
    .bgm-btn[data-playing="true"] .bgm-bar:nth-child(4) {
      animation: bgm-eq 0.68s ease-in-out infinite 0.1s;
    }

    .bgm-btn[data-playing="false"] .bgm-bar {
      height: 4px;
      opacity: 0.6;
      animation: none;
    }

    @keyframes bgm-eq {
      0%, 100% { height: 4px; }
      50% { height: 14px; }
    }

    @media (prefers-reduced-motion: reduce) {
      .bgm-btn,
      .bgm-bar {
        animation: none !important;
      }
    }
  `;
  document.head.appendChild(style);

  const audio = document.createElement("audio");
  audio.id = "site-bgm";
  audio.src = SRC;
  audio.loop = true;
  audio.autoplay = true;
  audio.preload = "auto";
  audio.setAttribute("playsinline", "");
  audio.volume = 0;

  const btn = document.createElement("button");
  btn.id = "bgm-toggle";
  btn.className = "bgm-btn";
  btn.type = "button";
  btn.dataset.playing = "false";
  btn.setAttribute("aria-label", "Background music");
  btn.innerHTML = `
    <span class="bgm-bars" aria-hidden="true">
      <span class="bgm-bar"></span>
      <span class="bgm-bar"></span>
      <span class="bgm-bar"></span>
      <span class="bgm-bar"></span>
    </span>
    <span class="bgm-label">Music</span>
  `;
  const label = btn.querySelector(".bgm-label");

  function loadState() {
    try {
      const raw = sessionStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  let userMuted = false;
  let resumeTime = 0;
  const saved = loadState();
  if (saved && typeof saved === "object") {
    userMuted = Boolean(saved.userMuted);
    if (typeof saved.time === "number" && isFinite(saved.time) && saved.time > 0) {
      resumeTime = saved.time;
    }
  }

  function saveState() {
    try {
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          time: Number.isFinite(audio.currentTime) ? audio.currentTime : resumeTime,
          userMuted,
          updatedAt: Date.now()
        })
      );
    } catch {
      // ignore storage errors
    }
  }

  let fadeRaf = 0;
  function fadeTo(target, durationMs, onDone) {
    if (fadeRaf) cancelAnimationFrame(fadeRaf);
    const startVol = audio.volume;
    const startTime = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - startTime) / Math.max(1, durationMs));
      const eased = t * (2 - t);
      audio.volume = Math.max(0, Math.min(1, startVol + (target - startVol) * eased));
      if (t < 1) {
        fadeRaf = requestAnimationFrame(step);
      } else {
        fadeRaf = 0;
        if (onDone) onDone();
      }
    };
    fadeRaf = requestAnimationFrame(step);
  }

  function applyPendingSeek() {
    if (resumeTime > 0 && audio.readyState >= 1) {
      const maxT = Number.isFinite(audio.duration) && audio.duration > 1 ? audio.duration - 0.5 : resumeTime;
      try {
        audio.currentTime = Math.min(resumeTime, maxT);
        resumeTime = 0;
      } catch {
        // retry on loadedmetadata
      }
    }
  }

  function updateUi() {
    const playing = !audio.paused && !userMuted;
    btn.dataset.playing = String(playing);
    document.documentElement.dataset.bgm = playing ? "playing" : userMuted ? "muted" : "ready";
    if (playing) {
      label.textContent = "Playing";
      btn.setAttribute("aria-label", "Pause background music");
    } else if (userMuted) {
      label.textContent = "Muted";
      btn.setAttribute("aria-label", "Play background music");
    } else {
      label.textContent = "Music";
      btn.setAttribute("aria-label", "Play background music");
    }
  }

  let unlocking = false;
  async function tryStart(fromGesture = false) {
    if (userMuted || (!audio.paused && !audio.muted) || unlocking) return;
    unlocking = true;
    applyPendingSeek();
    audio.muted = false;
    try {
      await audio.play();
      fadeTo(TARGET_VOLUME, fromGesture ? 420 : 650);
      removeGestureListeners();
      updateUi();
    } catch {
      updateUi();
    } finally {
      unlocking = false;
    }
  }

  const gestureEvents = ["pointerdown", "pointerup", "touchstart", "touchend", "mousedown", "keydown", "click", "wheel"];
  function onFirstGesture(event) {
    if (event.target === btn || btn.contains(event.target)) return;
    tryStart(true);
  }

  function addGestureListeners() {
    gestureEvents.forEach((ev) => window.addEventListener(ev, onFirstGesture, { capture: true, passive: true }));
  }

  function removeGestureListeners() {
    gestureEvents.forEach((ev) => window.removeEventListener(ev, onFirstGesture, { capture: true }));
  }

  btn.addEventListener("click", (event) => {
    event.stopPropagation();
    if (!audio.paused) {
      userMuted = true;
      removeGestureListeners();
      fadeTo(0, 220, () => {
        audio.pause();
        saveState();
        updateUi();
      });
      updateUi();
    } else {
      userMuted = false;
      tryStart(true).then(() => saveState());
    }
  });

  audio.addEventListener("loadedmetadata", () => {
    applyPendingSeek();
    if (!userMuted && audio.paused) tryStart(false);
  });
  audio.addEventListener("canplaythrough", () => {
    if (!userMuted && audio.paused) tryStart(false);
  });
  audio.addEventListener("playing", () => updateUi());
  audio.addEventListener("pause", () => {
    saveState();
    updateUi();
  });

  let lastSaved = 0;
  audio.addEventListener("timeupdate", () => {
    const now = performance.now();
    if (now - lastSaved > 600) {
      lastSaved = now;
      saveState();
    }
  });

  window.addEventListener("pagehide", saveState);
  window.addEventListener("beforeunload", saveState);
  window.addEventListener("pageshow", () => {
    if (!userMuted && audio.paused) tryStart(false);
  });
  window.addEventListener("focus", () => {
    if (!userMuted && audio.paused) tryStart(false);
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !userMuted && audio.paused) tryStart(false);
  });

  function mount() {
    document.body.appendChild(audio);
    document.body.appendChild(btn);
    updateUi();
    if (!userMuted) {
      addGestureListeners();
      tryStart(false);
    }
  }

  if (document.body) {
    mount();
  } else {
    document.addEventListener("DOMContentLoaded", mount, { once: true });
  }
})();
