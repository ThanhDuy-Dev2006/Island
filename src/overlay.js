const T = window.__TAURI__ || {};
const invoke = T.core?.invoke || (async () => null);
const listen = T.event?.listen || (async () => () => {});
const emit = T.event?.emit || (async () => {});
const curWin = T.window?.getCurrentWindow ? T.window.getCurrentWindow() : null;

const params = new URLSearchParams(window.location.search);
let currentView = params.get("view") || "quick_panel";

const backdropEl = document.getElementById("ovBackdrop");
const viewEls = {
  quick_panel: document.getElementById("viewQuickPanel"),
  quick_search: document.getElementById("viewQuickSearch"),
  app_grid: document.getElementById("viewAppGrid"),
  overview: document.getElementById("viewOverview")
};

let toastTimer = null;
function showToast(msg) {
  const t = document.getElementById("ovToast");
  if (!t) return;
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    t.hidden = true;
  }, 1900);
}

function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function sanitizeImageDataUrl(val, maxLen = 2 * 1024 * 1024) {
  const s = typeof val === "string" ? val.trim() : "";
  if (!s || s.length > maxLen) return "";
  return /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(s) ? s : "";
}

const animatedHideTimers = new WeakMap();
let overlayCloseTimer = null;

function setAnimatedHidden(el, hide, onHidden = null) {
  if (!el) return;
  const prevTimer = animatedHideTimers.get(el);
  if (prevTimer) {
    clearTimeout(prevTimer);
    animatedHideTimers.delete(el);
  }
  if (hide) {
    if (el.hidden && !el.hasAttribute("data-closing")) {
      onHidden?.();
      return;
    }
    const closeMs = isReducedMotionPreferred() ? 0 : 250;
    if (closeMs <= 0) {
      el.removeAttribute("data-closing");
      el.hidden = true;
      onHidden?.();
      return;
    }
    el.setAttribute("data-closing", "");
    const tid = setTimeout(() => {
      animatedHideTimers.delete(el);
      if (el.hasAttribute("data-closing")) {
        el.removeAttribute("data-closing");
        el.hidden = true;
      }
      onHidden?.();
    }, closeMs);
    animatedHideTimers.set(el, tid);
  } else {
    el.removeAttribute("data-closing");
    el.hidden = false;
  }
}

function resolveCloseLabel() {
  try {
    const lbl = curWin?.label;
    if (lbl) return lbl;
  } catch (_) {}
  if (currentView === "quick_panel") return "quick_panel";
  if (currentView === "quick_search") return "quick_search";
  return "overlay_full";
}

let overlayCleanupTimer = null;
let qpClockTimer = null;

function clearHeavyOverlayDom() {
  ["ovwGrid", "agGrid", "qsResults", "qpMediaArt", "qpMediaCover", "qpMixerList", "qsClipImages"].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = "";
  });
  qsClipImages = [];
  qpLastSongKey = null;
  if (qpClockTimer) {
    clearInterval(qpClockTimer);
    qpClockTimer = null;
  }
  if (typeof qpMixerDebounces !== "undefined" && qpMixerDebounces instanceof Map) {
    qpMixerDebounces.forEach((t) => clearTimeout(t));
    qpMixerDebounces.clear();
  }
}

function closeOverlay() {
  clearTimeout(overlayCloseTimer);
  overlayCloseTimer = null;
  clearTimeout(overlayCleanupTimer);
  overlayCleanupTimer = null;

  const finishClose = () => {
    overlayCloseTimer = null;
    invoke("close_overlay_window", { label: resolveCloseLabel() }).catch(() => {});
    try {
      curWin?.hide?.().catch?.(() => {});
    } catch (_) {}
    clearTimeout(overlayCleanupTimer);
    overlayCleanupTimer = setTimeout(clearHeavyOverlayDom, 180);
  };

  const activeEl = viewEls[currentView];
  const closeMs = isReducedMotionPreferred() ? 0 : 220;
  if (closeMs <= 0 || !activeEl || activeEl.hidden) {
    if (activeEl) {
      activeEl.removeAttribute("data-closing");
      activeEl.hidden = true;
    }
    backdropEl?.removeAttribute("data-closing");
    finishClose();
    return;
  }

  activeEl.setAttribute("data-closing", "");
  backdropEl?.setAttribute("data-closing", "");
  overlayCloseTimer = setTimeout(() => {
    if (activeEl.hasAttribute("data-closing")) {
      activeEl.removeAttribute("data-closing");
      activeEl.hidden = true;
    }
    backdropEl?.removeAttribute("data-closing");
    finishClose();
  }, closeMs);
}

// ============================================================
// THEME & ACCENT SYNC
// ============================================================
const prefDark = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
let cachedSettings = { colorMode: "dark", accentColor: "auto" };

function applyThemeTokens(s = cachedSettings) {
  const mode = s.colorMode === "auto"
    ? (prefDark?.matches ? "dark" : "light")
    : (s.colorMode || "dark");
  document.documentElement.dataset.themeMode = mode;
  document.documentElement.dataset.accent = s.accentColor || "auto";
  document.documentElement.classList.toggle("reduce-fx", !!s.reduceEffects);
}
prefDark?.addEventListener?.("change", () => applyThemeTokens(cachedSettings));

// ============================================================
// ICON CACHE & SLIDER PROGRESS HELPER
// ============================================================
const MAX_ICON_CACHE_ENTRIES = 120;
const MAX_ICON_CACHE_BYTES = 2 * 1024 * 1024;
const shellIconCache = new Map();
let shellIconCacheBytes = 0;

function setShellIconCache(key, val) {
  const strVal = typeof val === "string" ? val : null;
  const nextBytes = strVal ? strVal.length : 0;
  if (nextBytes > MAX_ICON_CACHE_BYTES) return;
  if (shellIconCache.has(key)) {
    const prev = shellIconCache.get(key);
    if (typeof prev === "string") shellIconCacheBytes -= prev.length;
    shellIconCache.delete(key);
  }
  while (
    shellIconCache.size > 0 &&
    (shellIconCache.size >= MAX_ICON_CACHE_ENTRIES || shellIconCacheBytes + nextBytes > MAX_ICON_CACHE_BYTES)
  ) {
    const oldestKey = shellIconCache.keys().next().value;
    if (oldestKey === undefined) break;
    const oldestVal = shellIconCache.get(oldestKey);
    if (typeof oldestVal === "string") shellIconCacheBytes -= oldestVal.length;
    shellIconCache.delete(oldestKey);
  }
  shellIconCache.set(key, strVal);
  shellIconCacheBytes += nextBytes;
}

async function loadShellIcon(path, size = 32) {
  if (!path) return null;
  const key = `${size}:${path}`;
  if (shellIconCache.has(key)) {
    const cached = shellIconCache.get(key);
    shellIconCache.delete(key);
    shellIconCache.set(key, cached);
    return cached;
  }
  try {
    const b64 = await invoke("get_shell_icon", { path, size, thumb: false });
    setShellIconCache(key, b64 || null);
    return b64 || null;
  } catch (_) {
    return null;
  }
}

function updateSliderCssVal(sl) {
  if (!sl) return;
  const min = Number(sl.min) || 0;
  const max = Number(sl.max) || 100;
  const v = Number(sl.value) || 0;
  const p = max > min ? (v - min) / (max - min) : 0;
  const pct = p * 100;
  sl.style.setProperty("--val", `${pct.toFixed(1)}%`);
  const wrap = sl.closest(".qp-sl-wrap");
  if (wrap) {
    wrap.style.setProperty("--p", Math.max(0, Math.min(1, p)).toFixed(4));
    const bub = wrap.querySelector(".u017-bubble");
    if (bub) bub.textContent = `${Math.round(v)}%`;
  }
}

/* Lucian UX/UI Prompt #017 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#017 */
function isReducedMotionPreferred() {
  return Boolean(
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ||
    document.documentElement.classList.contains("reduce-fx")
  );
}

function initTiltingBubbleSlider(sl) {
  if (!sl || sl.dataset.u017Init === "1") return;
  const wrap = sl.closest(".qp-sl-wrap");
  const bubble = wrap?.querySelector(".u017-bubble");
  if (!wrap || !bubble) return;
  sl.dataset.u017Init = "1";

  let dragging = false;
  let lastX = 0;
  let lastT = 0;
  let stillTimer = null;
  let kbdTimer = null;

  const setTilt = (deg) => {
    if (isReducedMotionPreferred()) {
      bubble.style.setProperty("--tilt", "0deg");
      return;
    }
    const clamped = Math.max(-14, Math.min(14, deg));
    bubble.style.setProperty("--tilt", `${clamped.toFixed(1)}deg`);
    clearTimeout(stillTimer);
    stillTimer = setTimeout(() => {
      bubble.style.setProperty("--tilt", "0deg");
    }, 90);
  };

  sl.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    dragging = true;
    lastX = e.clientX;
    lastT = performance.now();
    wrap.classList.add("is-drag");
    updateSliderCssVal(sl);
  });

  window.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const now = performance.now();
    const dt = Math.max(8, now - lastT);
    const vel = (e.clientX - lastX) / dt;
    lastX = e.clientX;
    lastT = now;
    setTilt(-vel * 14);
  });

  const endDrag = () => {
    if (!dragging) return;
    dragging = false;
    wrap.classList.remove("is-drag");
    clearTimeout(stillTimer);
    bubble.style.setProperty("--tilt", "0deg");
  };

  window.addEventListener("pointerup", endDrag);
  window.addEventListener("pointercancel", endDrag);
  sl.addEventListener("blur", endDrag);
  sl.addEventListener("input", () => updateSliderCssVal(sl));

  sl.addEventListener("keydown", (e) => {
    const dirMap = {
      ArrowRight: -9,
      ArrowUp: -9,
      PageUp: -12,
      End: -12,
      ArrowLeft: 9,
      ArrowDown: 9,
      PageDown: 12,
      Home: 12
    };
    if (!(e.key in dirMap)) return;
    wrap.classList.add("is-kbd");
    setTilt(dirMap[e.key]);
    clearTimeout(kbdTimer);
    kbdTimer = setTimeout(() => {
      wrap.classList.remove("is-kbd");
      bubble.style.setProperty("--tilt", "0deg");
    }, 480);
  });

  updateSliderCssVal(sl);
}

// ============================================================
// BESPOKE CUSTOM SVG ICONS (ISLAND STYLE · ZERO EMOJI)
// ============================================================
const OV_ICONS = {
  wifi: '<path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><circle cx="12" cy="19.5" r="1.25" fill="currentColor" stroke="none"/>',
  bluetooth: '<path d="m7 7 10 10-5 5V2l5 5L7 17" fill="currentColor" fill-opacity="0.12"/>',
  dark_mode: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" fill="currentColor" fill-opacity="0.16"/>',
  focus: '<circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.12"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.25" fill="currentColor" stroke="none"/>',
  screenshot: '<circle cx="6" cy="6" r="3" fill="currentColor" fill-opacity="0.14"/><circle cx="6" cy="18" r="3" fill="currentColor" fill-opacity="0.14"/><path d="M20 4 8.12 15.88"/><path d="M14.47 14.48 20 20"/><path d="M8.12 8.12 12 12"/>',
  screen_mirror: '<rect x="2" y="4" width="20" height="13" rx="2.5" fill="currentColor" fill-opacity="0.12"/><path d="M8 21h8"/><path d="M12 17v4"/><path d="M7 9.5 10.5 13 7 13"/><path d="m17 13-3.5-3.5"/>',
  sound_flyout: '<line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><circle cx="4" cy="12" r="2" fill="currentColor" fill-opacity="0.22"/><circle cx="12" cy="10" r="2" fill="currentColor" fill-opacity="0.22"/><circle cx="20" cy="14" r="2" fill="currentColor" fill-opacity="0.22"/>',
  lock: '<rect x="4" y="11" width="16" height="10" rx="2.5" fill="currentColor" fill-opacity="0.14"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/><circle cx="12" cy="16" r="1.25" fill="currentColor" stroke="none"/>',
  sleep: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" fill="currentColor" fill-opacity="0.14"/><path d="M16 4h4l-4 4h4"/>',
  restart: '<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>',
  shutdown: '<path d="M18.36 6.64a9 9 0 1 1-12.73 0"/><line x1="12" y1="2" x2="12" y2="12"/>',
  task_manager: '<rect x="3" y="3" width="18" height="18" rx="3" fill="currentColor" fill-opacity="0.1"/><path d="M6.5 13.5h2.5l2-5 2.5 7 2-3.5h2"/>',
  calculator: '<rect x="4" y="2" width="16" height="20" rx="2.5" fill="currentColor" fill-opacity="0.1"/><rect x="7" y="5.5" width="10" height="3.5" rx="1"/><circle cx="8" cy="13" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="13" r="1" fill="currentColor" stroke="none"/><circle cx="16" cy="13" r="1" fill="currentColor" stroke="none"/><circle cx="8" cy="17" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="17" r="1" fill="currentColor" stroke="none"/><circle cx="16" cy="17" r="1" fill="currentColor" stroke="none"/>',
  notepad: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" fill="currentColor" fill-opacity="0.12"/><path d="M14 2v6h6"/><path d="M8 13h8"/><path d="M8 17h5"/>',
  win_settings: '<circle cx="12" cy="12" r="3" fill="currentColor" fill-opacity="0.16"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.05 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z"/>',
  ms_store: '<path d="M6 7h12l1.5 13H4.5L6 7Z" fill="currentColor" fill-opacity="0.12"/><path d="M9 7V5.5a3 3 0 0 1 6 0V7"/><path d="M9.5 11.5h5v5h-5z"/>',
  show_desktop: '<rect x="3" y="4" width="18" height="14" rx="2.5" fill="currentColor" fill-opacity="0.12"/><path d="M3 15h18"/><path d="M18 4v11"/><path d="M7 20h10"/>',
  notifications: '<path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" fill="currentColor" fill-opacity="0.14"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>',
  open_recycle_bin: '<path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14" fill="currentColor" fill-opacity="0.12"/><line x1="10" y1="11" x2="10" y2="17"/><line x1="14" y1="11" x2="14" y2="17"/>',
  vol_on: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" fill-opacity="0.16"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07M19.07 4.93a10 10 0 0 1 0 14.14"/>',
  vol_mute: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" fill-opacity="0.14"/><line x1="22" y1="9" x2="16" y2="15"/><line x1="16" y1="9" x2="22" y2="15"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3" fill="currentColor" fill-opacity="0.16"/><circle cx="18" cy="16" r="3" fill="currentColor" fill-opacity="0.16"/>',
  play: '<polygon points="7 4 19 12 7 20 7 4" fill="currentColor" stroke="none"/>',
  pause: '<rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/>',
  chevron_right: '<path d="m9 18 6-6-6-6"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  eye_off: '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/>',
  headphones: '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3Z" fill="currentColor" fill-opacity="0.14"/><path d="M3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3Z" fill="currentColor" fill-opacity="0.14"/>',
  bluetooth_dev: '<rect x="6" y="3" width="12" height="18" rx="3" fill="currentColor" fill-opacity="0.12"/><circle cx="12" cy="17" r="1" fill="currentColor" stroke="none"/>',
  lock_sm: '<rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor" fill-opacity="0.14"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>',
  overview: '<rect x="3" y="4" width="8" height="7" rx="1.5" fill="currentColor" fill-opacity="0.14"/><rect x="13" y="4" width="8" height="7" rx="1.5"/><rect x="3" y="13" width="8" height="7" rx="1.5"/><rect x="13" y="13" width="8" height="7" rx="1.5" fill="currentColor" fill-opacity="0.14"/>',
  app_grid: '<rect x="3" y="3" width="4.5" height="4.5" rx="1" fill="currentColor" fill-opacity="0.18"/><rect x="9.75" y="3" width="4.5" height="4.5" rx="1"/><rect x="16.5" y="3" width="4.5" height="4.5" rx="1"/><rect x="3" y="9.75" width="4.5" height="4.5" rx="1"/><rect x="9.75" y="9.75" width="4.5" height="4.5" rx="1" fill="currentColor" fill-opacity="0.18"/><rect x="16.5" y="9.75" width="4.5" height="4.5" rx="1"/><rect x="3" y="16.5" width="4.5" height="4.5" rx="1"/><rect x="9.75" y="16.5" width="4.5" height="4.5" rx="1"/><rect x="16.5" y="16.5" width="4.5" height="4.5" rx="1" fill="currentColor" fill-opacity="0.18"/>',
  downloads: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" fill="currentColor" fill-opacity="0.14"/>',
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" fill="currentColor" fill-opacity="0.12"/><path d="M14 2v6h6"/>',
  app_fallback: '<rect x="3" y="3" width="18" height="18" rx="4" fill="currentColor" fill-opacity="0.14"/><path d="m9 12 2 2 4-4"/>',
  pin: '<path d="M12 17v5"/><path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16h14v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" fill="currentColor" fill-opacity="0.14"/>',
  clipboard: '<rect x="8" y="2" width="8" height="4" rx="1" fill="currentColor" fill-opacity="0.18"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/>',
  info: '<circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.12"/><line x1="12" y1="16" x2="12" y2="12"/><circle cx="12" cy="8" r="0.8" fill="currentColor" stroke="none"/>',
  minimize: '<line x1="5" y1="12" x2="19" y2="12"/>',
  close: '<path d="M18 6 6 18M6 6l12 12"/>',
  todo_open: '<rect x="4" y="4" width="16" height="16" rx="4.5" fill="currentColor" fill-opacity="0.1"/>',
  todo_done: '<rect x="4" y="4" width="16" height="16" rx="4.5" fill="currentColor" fill-opacity="0.2"/><path d="m8.5 12.2 2.4 2.4 4.8-5.2"/>'
};

function ovIcon(name, cls = "ov-svg") {
  const body = OV_ICONS[name] || OV_ICONS.info;
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}

// ============================================================
// 1. QUICK PANEL (CONTROL CENTER)
// ============================================================
const DEFAULT_CC_TILES = [
  { id: "wifi", label: "Wi-Fi", group: "hero", kind: "picker" },
  { id: "bluetooth", label: "Bluetooth", group: "hero", kind: "picker" },
  { id: "dark_mode", label: "Chế độ tối", group: "hero", kind: "toggle" },
  { id: "focus", label: "Tập trung", group: "hero", kind: "toggle" },
  { id: "screenshot", label: "Chụp màn", group: "utilities", action: "screenshot" },
  { id: "screen_mirror", label: "Truyền màn", group: "utilities", action: "screen_mirror" },
  { id: "sound_flyout", label: "Âm thanh", group: "utilities", action: "sound_flyout" },
  { id: "task_manager", label: "Task Mgr", group: "utilities", action: "task_manager" },
  { id: "calculator", label: "Máy tính", group: "utilities", action: "calculator" },
  { id: "notepad", label: "Notepad", group: "utilities", action: "notepad" },
  { id: "win_settings", label: "Win Settings", group: "utilities", action: "win_settings" },
  { id: "ms_store", label: "MS Store", group: "utilities", action: "ms_store" },
  { id: "show_desktop", label: "Hiện Desktop", group: "utilities", action: "show_desktop" },
  { id: "notifications", label: "Thông báo", group: "utilities", action: "notifications" },
  { id: "open_recycle_bin", label: "Thùng rác", group: "utilities", action: "open_recycle_bin" },
  { id: "lock", label: "Khóa máy", group: "power", action: "lock" },
  { id: "sleep", label: "Ngủ", group: "power", action: "sleep" },
  { id: "restart", label: "Khởi động lại", group: "power", action: "restart", holdConfirm: true, danger: true },
  { id: "shutdown", label: "Tắt máy", group: "power", action: "shutdown", holdConfirm: true, danger: true }
];

let ccHiddenIds = new Set();
let ccEditing = false;
let qpActivePicker = ""; // "" | "wifi" | "bluetooth"
let qpRadios = { wifi: true, bluetooth: true };
let qpDarkMode = true;
let qpFocusOn = false;
let qpAudioOutputsOpen = false;
let qpMixerOpen = false;
let qpVolMuted = false;
let qpLastSongKey = null;
let qpBrightDebounce = null;
let qpVolDebounce = null;
const qpMixerDebounces = new Map();
let qpPendingConfirm = "";

async function loadCcLayout() {
  try {
    const raw = await invoke("load_data_file", { filename: "cc_layout.txt" });
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.hidden)) ccHiddenIds = new Set(parsed.hidden);
    }
  } catch (_) {}
}

async function saveCcLayout() {
  const payload = JSON.stringify({ hidden: Array.from(ccHiddenIds) }, null, 2);
  await invoke("save_data_file", { filename: "cc_layout.txt", content: payload }).catch(() => {});
}

function updateQpClock() {
  const el = document.getElementById("qpClock");
  if (!el) return;
  const d = new Date();
  el.textContent = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/* Lucian UX/UI Prompt #003 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#003 */
function attachHoldToConfirmTile(btn, tile) {
  const HOLD_MS = 1100;
  const subEl = btn.querySelector(".qp-tile-sub");
  const defaultSub = subEl ? subEl.textContent : "";
  let p = 0;
  let raf = 0;
  let last = 0;
  let holding = false;
  let finished = false;

  const setProgress = (v) => {
    p = v;
    btn.style.setProperty("--p", v.toFixed(4));
  };

  const complete = async () => {
    holding = false;
    finished = true;
    raf = 0;
    last = 0;
    btn.classList.remove("is-holding");
    btn.style.setProperty("--shake", "paused");
    if (subEl) subEl.textContent = "Đang thực hiện...";
    await invoke("run_system_action", { action: tile.action }).catch(() => {});
    closeOverlay();
  };

  const tick = (now) => {
    if (!btn.isConnected || ccEditing) {
      raf = 0;
      return;
    }
    const dt = now - (last || now);
    last = now;
    if (holding) setProgress(Math.min(1, p + dt / HOLD_MS));
    else setProgress(Math.max(0, p - dt / (HOLD_MS / 2.4)));
    btn.style.setProperty("--shake", holding && p > 0.55 && !isReducedMotionPreferred() ? "running" : "paused");
    if (p >= 1 && holding) {
      complete();
      return;
    }
    if (holding || p > 0) raf = requestAnimationFrame(tick);
    else {
      raf = 0;
      last = 0;
    }
  };

  const start = () => {
    if (ccEditing || finished) return;
    holding = true;
    btn.classList.add("is-holding");
    if (subEl) subEl.textContent = "Giữ 1s...";
    if (!raf) {
      last = 0;
      raf = requestAnimationFrame(tick);
    }
  };

  const stop = () => {
    if (!holding && p === 0) return;
    holding = false;
    btn.classList.remove("is-holding");
    btn.style.setProperty("--shake", "paused");
    if (subEl && !finished) subEl.textContent = defaultSub;
    if (!raf && p > 0) raf = requestAnimationFrame(tick);
  };

  btn.addEventListener("pointerdown", (e) => {
    if (ccEditing || e.button !== 0) return;
    try { btn.setPointerCapture(e.pointerId); } catch (_) {}
    start();
  });
  btn.addEventListener("pointerup", stop);
  btn.addEventListener("pointercancel", stop);
  btn.addEventListener("lostpointercapture", stop);
  btn.addEventListener("blur", stop);
  btn.addEventListener("contextmenu", (e) => {
    if (!ccEditing) e.preventDefault();
  });
  btn.addEventListener("keydown", (e) => {
    if (ccEditing) return;
    if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      if (!e.repeat) start();
    }
  });
  btn.addEventListener("keyup", (e) => {
    if (e.key === " " || e.key === "Enter") stop();
  });
}

function renderQpTiles(hw = null) {
  const grid = document.getElementById("qpTilesGrid");
  const editBar = document.getElementById("qpEditBar");
  if (editBar) editBar.hidden = !ccEditing;
  if (!grid) return;
  grid.innerHTML = "";
  const visibleList = ccEditing
    ? DEFAULT_CC_TILES
    : DEFAULT_CC_TILES.filter((t) => !ccHiddenIds.has(t.id));

  const createTileBtn = (tile) => {
    const btn = document.createElement("button");
    btn.type = "button";
    const isHidden = ccHiddenIds.has(tile.id);
    let isOn = false;
    let sub = "";
    if (tile.id === "wifi") {
      isOn = qpRadios.wifi !== false;
      sub = hw?.wifi_ssid || (isOn ? "Đang bật" : "Đã tắt");
    } else if (tile.id === "bluetooth") {
      isOn = qpRadios.bluetooth !== false;
      sub = isOn ? "Đang bật" : "Đã tắt";
    } else if (tile.id === "dark_mode") {
      isOn = qpDarkMode;
      sub = qpDarkMode ? "Tối" : "Sáng";
    } else if (tile.id === "focus") {
      isOn = qpFocusOn;
      sub = qpFocusOn ? "Đang bật" : "Tắt";
    }

    const isHoldTile = !!(tile.holdConfirm && (tile.id === "shutdown" || tile.id === "restart"));
    const isConfirming = tile.confirm && qpPendingConfirm === tile.id;
    const grp = tile.group || "utilities";
    btn.className = [
      "qp-tile",
      grp === "utilities" ? "util" : grp,
      isOn ? "on" : "",
      tile.danger ? "danger" : "",
      isConfirming ? "confirming" : "",
      ccEditing ? "editing" : "",
      ccEditing && isHidden ? "editing-hidden" : ""
    ].filter(Boolean).join(" ");

    const icoHtml = `<span class="qp-tile-badge">${ovIcon(tile.id, grp === "power" ? "ov-svg-sm" : "ov-svg")}</span>`;
    const editBadge = ccEditing
      ? `<span class="qp-tile-edit-dot">${ovIcon(isHidden ? "eye_off" : "check", "ov-svg-sm")}</span>`
      : "";

    if (grp === "hero") {
      btn.innerHTML = `
        ${icoHtml}
        <span class="qp-tile-txt">
          <span class="qp-tile-lbl">${escapeHtml(tile.label)}</span>
          ${sub ? `<span class="qp-tile-sub">${escapeHtml(sub)}</span>` : ""}
        </span>
        ${tile.kind === "picker" ? `<span class="qp-tile-chev">${ovIcon("chevron_right", "ov-svg-sm")}</span>` : ""}
        ${editBadge}
      `;
    } else if (isHoldTile) {
      btn.innerHTML = `
        <span class="u003-fill" aria-hidden="true"></span>
        ${icoHtml}
        <span class="qp-tile-lbl">${escapeHtml(tile.label)}</span>
        <span class="qp-tile-sub">Giữ 1.1s</span>
        ${editBadge}
      `;
    } else {
      btn.innerHTML = `
        ${icoHtml}
        <span class="qp-tile-lbl">${escapeHtml(isConfirming ? "Xác nhận?" : tile.label)}</span>
        ${editBadge}
      `;
    }

    btn.title = ccEditing
      ? (isHidden ? "Bấm để hiện lại ô này" : "Bấm để ẩn ô này")
      : (isHoldTile ? `Nhấn và giữ 1.1 giây để ${tile.label.toLowerCase()}` : (isConfirming ? "Bấm lần nữa để xác nhận!" : tile.label));

    if (isHoldTile && !ccEditing) {
      attachHoldToConfirmTile(btn, tile);
    }

    btn.addEventListener("click", async (e) => {
      e.stopPropagation();
      if (ccEditing) {
        if (ccHiddenIds.has(tile.id)) ccHiddenIds.delete(tile.id);
        else ccHiddenIds.add(tile.id);
        await saveCcLayout();
        renderQpTiles(hw);
        return;
      }
      if (isHoldTile) {
        e.preventDefault();
        return;
      }
      if (tile.id === "wifi" || tile.id === "bluetooth") {
        qpActivePicker = qpActivePicker === tile.id ? "" : tile.id;
        await renderNetPicker();
        return;
      }
      if (tile.id === "dark_mode") {
        const res = await invoke("set_windows_dark_mode", { dark: !qpDarkMode }).catch(() => null);
        if (typeof res === "boolean") qpDarkMode = res;
        renderQpTiles(hw);
        return;
      }
      if (tile.id === "focus") {
        qpFocusOn = !qpFocusOn;
        await emit("island-action", { type: "focus_toggle" }).catch(() => {});
        renderQpTiles(hw);
        showToast(qpFocusOn ? "Đã bật chế độ Tập trung" : "Đã tắt chế độ Tập trung");
        return;
      }
      if (tile.confirm && qpPendingConfirm !== tile.id) {
        qpPendingConfirm = tile.id;
        renderQpTiles(hw);
        showToast(`Bấm lần nữa để ${tile.label.toLowerCase()}`);
        setTimeout(() => {
          if (qpPendingConfirm === tile.id) {
            qpPendingConfirm = "";
            renderQpTiles(hw);
          }
        }, 3000);
        return;
      }
      qpPendingConfirm = "";
      await invoke("run_system_action", { action: tile.action }).catch(() => {});
      closeOverlay();
    });
    return btn;
  };

  const groups = [
    { key: "hero", cls: "qp-hero-grid", label: "" },
    { key: "utilities", cls: "qp-util-grid", label: "Tiện ích & Ứng dụng" },
    { key: "power", cls: "qp-power-grid", label: "Nguồn & Phiên" }
  ];

  groups.forEach((g) => {
    const items = visibleList.filter((t) => (t.group || "utilities") === g.key);
    if (items.length === 0) return;
    if (g.label) {
      const lbl = document.createElement("div");
      lbl.className = "qp-sec-lbl";
      lbl.textContent = g.label;
      grid.appendChild(lbl);
    }
    const box = document.createElement("div");
    box.className = g.cls;
    items.forEach((tile) => box.appendChild(createTileBtn(tile)));
    grid.appendChild(box);
  });
}

async function renderNetPicker(rescan = false) {
  const box = document.getElementById("qpNetPicker");
  const titleEl = document.getElementById("qpPickerTitle");
  const listEl = document.getElementById("qpPickerList");
  const radioBtn = document.getElementById("btnQpPickerRadio");
  if (!box || !titleEl || !listEl) return;

  if (!qpActivePicker) {
    setAnimatedHidden(box, true);
    return;
  }
  setAnimatedHidden(box, false);
  titleEl.textContent = qpActivePicker === "wifi" ? "Mạng Wi-Fi khả dụng" : "Thiết bị Bluetooth";
  if (radioBtn) {
    const isOn = qpActivePicker === "wifi" ? qpRadios.wifi !== false : qpRadios.bluetooth !== false;
    radioBtn.textContent = isOn ? "Đang BẬT · Tắt" : "Đang TẮT · Bật";
  }
  listEl.innerHTML = `<div class="qs-empty" style="padding:12px">Đang quét...</div>`;

  if (qpActivePicker === "wifi") {
    const scan = await invoke("scan_wifi_networks", { rescan }).catch(() => null);
    listEl.innerHTML = "";
    const nets = scan?.networks || [];
    if (nets.length === 0) {
      listEl.innerHTML = `<div class="qs-empty" style="padding:12px">${scan?.denied ? "Cần quyền Vị trí Windows để quét Wi-Fi." : "Không tìm thấy mạng Wi-Fi nào."}</div>`;
      return;
    }
    nets.forEach((n) => {
      const row = document.createElement("div");
      row.className = "qp-pick-row" + (n.connected ? " connected" : "");
      row.innerHTML = `
        <span style="display:inline-flex;align-items:center;gap:6px">${n.connected ? ovIcon("check", "ov-svg-sm") : ""}${escapeHtml(n.ssid || "(Ẩn)")}</span>
        <span style="display:inline-flex;align-items:center;gap:5px">${n.secured ? ovIcon("lock_sm", "ov-svg-sm") : ""}${n.signal}%</span>
      `;
      row.addEventListener("click", async () => {
        if (!n.connected) {
          showToast(`Đang kết nối ${n.ssid}...`);
          await invoke("connect_wifi_network", { ssid: n.ssid, profile: n.profile || "" }).catch((err) => {
            showToast(String(err || "Không kết nối được"));
          });
          setTimeout(() => renderNetPicker(false), 900);
        }
      });
      listEl.appendChild(row);
    });
  } else {
    const devs = await invoke("list_bluetooth_devices").catch(() => []);
    listEl.innerHTML = "";
    if (!Array.isArray(devs) || devs.length === 0) {
      listEl.innerHTML = `<div class="qs-empty" style="padding:12px">Chưa ghép đôi thiết bị Bluetooth nào.</div>`;
      return;
    }
    devs.forEach((d) => {
      const row = document.createElement("div");
      row.className = "qp-pick-row" + (d.connected ? " connected" : "");
      const ico = ovIcon(d.audio ? "headphones" : "bluetooth_dev", "ov-svg-sm");
      row.innerHTML = `
        <span style="display:inline-flex;align-items:center;gap:6px">${ico} ${escapeHtml(d.name)}</span>
        <span>${d.connected ? "Đã kết nối" : (d.audio ? "Kết nối" : "Đã ghép")}</span>
      `;
      row.addEventListener("click", async () => {
        if (d.audio && d.addr) {
          await invoke("toggle_bluetooth_audio", { addr: d.addr, connect: !d.connected }).catch(() => {});
          setTimeout(() => renderNetPicker(false), 700);
        } else {
          invoke("run_system_action", { action: "ms-settings:bluetooth" }).catch(() => {});
        }
      });
      listEl.appendChild(row);
    });
  }
}

async function refreshAudioOutputsUI() {
  const box = document.getElementById("qpAudioOutputs");
  const devLbl = document.getElementById("qpAudioDevName");
  const devs = await invoke("list_audio_outputs").catch(() => []);
  if (!Array.isArray(devs) || devs.length === 0) return;
  const active = devs.find((d) => d.is_default) || devs[0];
  if (devLbl && active) devLbl.textContent = active.name;
  if (!box) return;
  box.innerHTML = "";
  devs.forEach((d) => {
    const chip = document.createElement("button");
    chip.type = "button";
    chip.className = "qp-out-chip" + (d.is_default ? " active" : "");
    chip.textContent = d.name;
    chip.title = `Chọn làm đầu ra mặc định: ${d.name}`;
    chip.addEventListener("click", async () => {
      await invoke("set_default_audio_output", { deviceId: d.id }).catch(() => {});
      await refreshAudioOutputsUI();
      showToast(`Đầu ra: ${d.name}`);
    });
    box.appendChild(chip);
  });
}

async function refreshAudioMixerUI() {
  const box = document.getElementById("qpMixerList");
  const btn = document.getElementById("btnQpMixer");
  if (btn) btn.classList.toggle("active", qpMixerOpen);
  if (!box) return;
  box.hidden = !qpMixerOpen;
  if (!qpMixerOpen) return;

  const rawSessions = await invoke("list_audio_sessions").catch(() => []);
  const sessions = Array.isArray(rawSessions) ? rawSessions : [];
  box.innerHTML = "";
  if (sessions.length === 0) {
    box.innerHTML = `<div class="qp-mixer-empty">Chưa có ứng dụng nào đang phát âm thanh.</div>`;
    return;
  }

  sessions.forEach((sess) => {
    const row = document.createElement("div");
    row.className = "qp-mixer-row" + (sess.active === false ? " is-inactive" : "");
    const rawVol = Number(sess.volume);
    const vol = Number.isFinite(rawVol) ? Math.max(0, Math.min(100, Math.round(rawVol))) : 100;
    let isMuted = !!sess.muted;

    const muteBtn = document.createElement("button");
    muteBtn.type = "button";
    muteBtn.className = "qp-mixer-mute" + (isMuted ? " muted" : "");
    muteBtn.title = isMuted ? `Bật tiếng ${sess.name || "ứng dụng"}` : `Tắt tiếng ${sess.name || "ứng dụng"}`;
    muteBtn.setAttribute("aria-label", muteBtn.title);
    muteBtn.innerHTML = ovIcon(isMuted ? "vol_mute" : "vol_on", "ov-svg-sm");

    const nameEl = document.createElement("span");
    nameEl.className = "qp-mixer-name";
    nameEl.textContent = sess.name || `PID ${sess.pid}`;
    nameEl.title = sess.name || "";

    const sl = document.createElement("input");
    sl.type = "range";
    sl.className = "glass-slider qp-mixer-sl";
    sl.min = "0";
    sl.max = "100";
    sl.value = String(vol);
    sl.setAttribute("aria-label", `Âm lượng ${sess.name || "ứng dụng"}`);
    updateSliderCssVal(sl);

    const pctEl = document.createElement("span");
    pctEl.className = "qp-mixer-pct tabular";
    pctEl.textContent = isMuted ? "Tắt" : `${vol}%`;

    muteBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      isMuted = !isMuted;
      muteBtn.classList.toggle("muted", isMuted);
      muteBtn.innerHTML = ovIcon(isMuted ? "vol_mute" : "vol_on", "ov-svg-sm");
      const curVol = Math.max(0, Math.min(100, Math.round(Number(sl.value) || 0)));
      pctEl.textContent = isMuted ? "Tắt" : `${curVol}%`;
      invoke("set_audio_session_volume", { pid: sess.pid, volume: curVol, muted: isMuted }).catch(() => {});
    });

    sl.addEventListener("input", () => {
      updateSliderCssVal(sl);
      const lvl = Math.max(0, Math.min(100, Math.round(Number(sl.value) || 0)));
      if (isMuted) {
        isMuted = false;
        muteBtn.classList.remove("muted");
        muteBtn.innerHTML = ovIcon("vol_on", "ov-svg-sm");
      }
      pctEl.textContent = `${lvl}%`;
      clearTimeout(qpMixerDebounces.get(sess.pid));
      qpMixerDebounces.set(sess.pid, setTimeout(() => {
        invoke("set_audio_session_volume", { pid: sess.pid, volume: lvl, muted: false }).catch(() => {});
      }, 40));
    });

    row.append(muteBtn, nameEl, sl, pctEl);
    box.appendChild(row);
  });
}

async function refreshQuickPanel() {
  updateQpClock();
  const [radios, bright, dark, hw, media] = await Promise.all([
    invoke("get_radio_states").catch(() => null),
    invoke("get_display_brightness").catch(() => null),
    invoke("get_windows_dark_mode").catch(() => null),
    invoke("get_hardware_tick").catch(() => null),
    invoke("get_system_media", { knownSongKey: qpLastSongKey }).catch(() => null)
  ]);
  if (radios) {
    qpRadios.wifi = radios.wifi ?? true;
    qpRadios.bluetooth = radios.bluetooth ?? true;
  }
  if (typeof dark === "boolean") qpDarkMode = dark;

  if (bright) {
    const slB = document.getElementById("slQpBright");
    const valB = document.getElementById("qpBrightVal");
    const modeB = document.getElementById("qpBrightMode");
    if (slB) {
      slB.value = bright.level;
      updateSliderCssVal(slB);
    }
    if (valB) valB.textContent = `${bright.level}%`;
    if (modeB) modeB.textContent = bright.soft ? "Phần mềm" : (bright.mode === "ddc" ? "DDC/CI" : "WMI");
  }

  if (hw) {
    const slV = document.getElementById("slQpVol");
    const valV = document.getElementById("qpVolVal");
    const muteBtn = document.getElementById("btnQpMute");
    qpVolMuted = !!hw.volume_muted;
    if (slV && typeof hw.volume_pct === "number") {
      slV.value = hw.volume_pct;
      updateSliderCssVal(slV);
    }
    if (valV) valV.textContent = qpVolMuted ? "Tắt" : `${hw.volume_pct ?? 50}%`;
    if (muteBtn) {
      muteBtn.innerHTML = ovIcon(qpVolMuted ? "vol_mute" : "vol_on");
      muteBtn.classList.toggle("muted", qpVolMuted);
    }
    if (hw.audio_output_name) {
      const devLbl = document.getElementById("qpAudioDevName");
      if (devLbl) devLbl.textContent = hw.audio_output_name;
    }
  }

  updateQpMediaUI(media);
  renderQpTiles(hw);
  await refreshAudioOutputsUI();
  if (qpMixerOpen) await refreshAudioMixerUI();
}

function updateQpMediaUI(media) {
  const titleEl = document.getElementById("qpMediaTitle");
  const artEl = document.getElementById("qpMediaArtist");
  const coverEl = document.getElementById("qpMediaArt");
  const playBtn = document.getElementById("btnQpMediaPlay");
  if (!media || !media.has_session) {
    if (titleEl) titleEl.textContent = "Chưa có nhạc đang phát";
    if (artEl) artEl.textContent = "Windows Media";
    if (coverEl) coverEl.innerHTML = ovIcon("music");
    if (playBtn) playBtn.innerHTML = ovIcon("play");
    return;
  }
  qpLastSongKey = `${media.title}|${media.artist}`;
  if (titleEl) titleEl.textContent = media.title || "Không rõ bài hát";
  if (artEl) artEl.textContent = media.artist || media.source_app || "Hệ thống";
  if (playBtn) playBtn.innerHTML = ovIcon(media.playing ? "pause" : "play");
  if (coverEl) {
    const safeThumb = sanitizeImageDataUrl(media.thumbnail_b64);
    if (safeThumb) {
      coverEl.textContent = "";
      const img = document.createElement("img");
      img.alt = "";
      img.src = safeThumb;
      coverEl.appendChild(img);
    } else {
      coverEl.innerHTML = ovIcon("music");
    }
  }
}

document.getElementById("btnQpClose")?.addEventListener("click", closeOverlay);
document.getElementById("btnQpSettings")?.addEventListener("click", () => {
  invoke("open_settings_window").catch(() => {});
  closeOverlay();
});
document.getElementById("btnQpEdit")?.addEventListener("click", (e) => {
  ccEditing = !ccEditing;
  e.currentTarget.classList.toggle("active", ccEditing);
  renderQpTiles();
});
document.getElementById("btnQpResetLayout")?.addEventListener("click", async () => {
  ccHiddenIds.clear();
  await saveCcLayout();
  renderQpTiles();
  showToast("Đã khôi phục bố cục mặc định");
});
document.getElementById("qpAudioDevName")?.addEventListener("click", () => {
  qpAudioOutputsOpen = !qpAudioOutputsOpen;
  if (qpAudioOutputsOpen && qpMixerOpen) {
    qpMixerOpen = false;
    const mixBox = document.getElementById("qpMixerList");
    const mixBtn = document.getElementById("btnQpMixer");
    if (mixBox) mixBox.hidden = true;
    if (mixBtn) mixBtn.classList.remove("active");
  }
  const box = document.getElementById("qpAudioOutputs");
  if (box) box.hidden = !qpAudioOutputsOpen;
});
document.getElementById("btnQpMixer")?.addEventListener("click", async () => {
  qpMixerOpen = !qpMixerOpen;
  if (qpMixerOpen && qpAudioOutputsOpen) {
    qpAudioOutputsOpen = false;
    const outBox = document.getElementById("qpAudioOutputs");
    if (outBox) outBox.hidden = true;
  }
  await refreshAudioMixerUI();
});
document.getElementById("btnQpPickerScan")?.addEventListener("click", () => renderNetPicker(true));
document.getElementById("btnQpPickerRadio")?.addEventListener("click", async () => {
  if (!qpActivePicker) return;
  const cur = qpActivePicker === "wifi" ? qpRadios.wifi !== false : qpRadios.bluetooth !== false;
  const st = await invoke("set_radio_state", { kind: qpActivePicker, on: !cur }).catch(() => null);
  if (st) {
    qpRadios.wifi = st.wifi ?? qpRadios.wifi;
    qpRadios.bluetooth = st.bluetooth ?? qpRadios.bluetooth;
  }
  renderQpTiles();
  renderNetPicker(true);
});

document.getElementById("slQpBright")?.addEventListener("input", (e) => {
  const sl = e.target;
  updateSliderCssVal(sl);
  const lvl = Number(sl.value);
  const lbl = document.getElementById("qpBrightVal");
  if (lbl) lbl.textContent = `${lvl}%`;
  clearTimeout(qpBrightDebounce);
  qpBrightDebounce = setTimeout(async () => {
    const st = await invoke("set_display_brightness", { level: lvl }).catch(() => null);
    const modeB = document.getElementById("qpBrightMode");
    if (st && modeB) modeB.textContent = st.soft ? "Phần mềm" : (st.mode === "ddc" ? "DDC/CI" : "WMI");
  }, 45);
});

document.getElementById("slQpVol")?.addEventListener("input", (e) => {
  const sl = e.target;
  updateSliderCssVal(sl);
  const lvl = Number(sl.value);
  const lbl = document.getElementById("qpVolVal");
  if (lbl) lbl.textContent = `${lvl}%`;
  clearTimeout(qpVolDebounce);
  qpVolDebounce = setTimeout(() => {
    invoke("set_system_volume", { levelPct: lvl, mute: false }).catch(() => {});
  }, 40);
});

document.getElementById("btnQpMute")?.addEventListener("click", async () => {
  qpVolMuted = !qpVolMuted;
  await invoke("set_system_volume", { levelPct: null, mute: qpVolMuted }).catch(() => {});
  const muteBtn = document.getElementById("btnQpMute");
  if (muteBtn) {
    muteBtn.innerHTML = ovIcon(qpVolMuted ? "vol_mute" : "vol_on");
    muteBtn.classList.toggle("muted", qpVolMuted);
  }
});

document.getElementById("btnQpMediaPrev")?.addEventListener("click", () => {
  invoke("media_control", { action: "prev", positionSecs: null }).catch(() => {});
});
document.getElementById("btnQpMediaPlay")?.addEventListener("click", () => {
  invoke("media_control", { action: "play_pause", positionSecs: null }).catch(() => {});
});
document.getElementById("btnQpMediaNext")?.addEventListener("click", () => {
  invoke("media_control", { action: "next", positionSecs: null }).catch(() => {});
});

// ============================================================
// 2. QUICK SEARCH (SPOTLIGHT + MATH + CLIPBOARD)
// ============================================================
const SEARCH_ACTIONS = [
  { id: "open_settings", title: "Mở Cài đặt Island", sub: "Cấu hình Island, Deck, Rail, Widgets & AI", iconKey: "win_settings", kind: "internal" },
  { id: "toggle_overview", title: "Tổng quan cửa sổ (Overview)", sub: "Chuyển Virtual Desktop & xem mọi cửa sổ đang mở", iconKey: "overview", kind: "overlay", target: "overview" },
  { id: "toggle_app_grid", title: "Lưới ứng dụng (App Grid)", sub: "Duyệt toàn bộ ứng dụng theo danh mục", iconKey: "app_grid", kind: "overlay", target: "app_grid" },
  { id: "toggle_quick_panel", title: "Bảng điều khiển nhanh", sub: "Wi-Fi, Bluetooth, Độ sáng, Âm lượng & Nguồn", iconKey: "sound_flyout", kind: "overlay", target: "quick_panel" },
  { id: "screenshot", title: "Chụp ảnh màn hình (Snipping Tool)", sub: "Chụp vùng hoặc toàn màn hình", iconKey: "screenshot", kind: "sys", action: "screenshot" },
  { id: "lock", title: "Khóa màn hình (Lock)", sub: "Khóa phiên Windows ngay lập tức", iconKey: "lock", kind: "sys", action: "lock" },
  { id: "sleep", title: "Đưa máy vào chế độ Ngủ (Sleep)", sub: "Tạm nghỉ tiết kiệm điện", iconKey: "sleep", kind: "sys", action: "sleep" },
  { id: "show_desktop", title: "Thu nhỏ mọi cửa sổ (Show Desktop)", sub: "Xem nhanh màn hình nền Desktop", iconKey: "show_desktop", kind: "sys", action: "show_desktop" },
  { id: "task_manager", title: "Trình quản lý tác vụ (Task Manager)", sub: "Xem CPU, RAM và các tiến trình", iconKey: "task_manager", kind: "sys", action: "task_manager" },
  { id: "win_settings", title: "Windows Settings", sub: "Mở cài đặt hệ thống Windows", iconKey: "win_settings", kind: "sys", action: "win_settings" },
  { id: "open_downloads", title: "Mở thư mục Downloads", sub: "Truy cập nhanh các tệp mới tải về", iconKey: "downloads", kind: "sys", action: "open_downloads" },
  { id: "open_recycle_bin", title: "Mở Thùng rác (Recycle Bin)", sub: "Kiểm tra hoặc dọn tệp đã xóa", iconKey: "open_recycle_bin", kind: "sys", action: "open_recycle_bin" }
];

let qsTab = "apps";
let qsFileFilter = "all";
let qsApps = [];
let qsFiles = [];
let qsClipTexts = [];
let qsClipImages = [];
let qsTodos = [];
let qsSelectedIdx = 0;
let qsDisplayedItems = [];
let qsMathResult = null;
let qsFileSearchTimer = null;

function evalMathExpression(raw) {
  let s = String(raw || "").trim();
  if (s.startsWith("=")) s = s.slice(1).trim();
  if (!s || !/[0-9]/.test(s)) return null;
  const pctMatch = s.match(/^(-?\d+(?:\.\d+)?)\s*%\s*(?:of|của)\s*(-?\d+(?:\.\d+)?)$/i);
  if (pctMatch) {
    const val = (parseFloat(pctMatch[1]) / 100) * parseFloat(pctMatch[2]);
    return Number.isFinite(val) ? Number(val.toFixed(8)).toString() : null;
  }

  const MATH_FUNCS = {
    sqrt: Math.sqrt,
    sin: Math.sin,
    cos: Math.cos,
    tan: Math.tan,
    abs: Math.abs,
    round: Math.round,
    floor: Math.floor,
    ceil: Math.ceil,
    log: Math.log,
    pow: Math.pow,
    min: Math.min,
    max: Math.max
  };

  const tokens = [];
  let i = 0;
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if ((ch >= "0" && ch <= "9") || ch === ".") {
      const numMatch = s.slice(i).match(/^(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?/);
      if (!numMatch) return null;
      const numVal = Number(numMatch[0]);
      if (!Number.isFinite(numVal)) return null;
      tokens.push({ type: "num", value: numVal });
      i += numMatch[0].length;
      continue;
    }
    if (ch === "*" && s[i + 1] === "*") {
      tokens.push({ type: "op", value: "**" });
      i += 2;
      continue;
    }
    if ("+-*/%^(),".includes(ch)) {
      tokens.push({ type: ch === "(" || ch === ")" || ch === "," ? ch : "op", value: ch });
      i++;
      continue;
    }
    if ((ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z")) {
      const idMatch = s.slice(i).match(/^[a-zA-Z]+/);
      const id = idMatch[0];
      const lower = id.toLowerCase();
      if (lower === "pi") {
        tokens.push({ type: "const", value: Math.PI });
      } else if (id === "e") {
        tokens.push({ type: "const", value: Math.E });
      } else if (Object.prototype.hasOwnProperty.call(MATH_FUNCS, lower)) {
        tokens.push({ type: "fn", value: lower });
      } else {
        return null;
      }
      i += id.length;
      continue;
    }
    return null;
  }

  if (tokens.length === 0) return null;
  let pos = 0;
  let hasMathOp = false;
  const peek = () => tokens[pos] || null;
  const next = () => tokens[pos++] || null;

  function parseExpr() {
    return parseAddSub();
  }

  function parseAddSub() {
    let left = parseMulDiv();
    while (true) {
      const t = peek();
      if (!t || t.type !== "op" || (t.value !== "+" && t.value !== "-")) break;
      next();
      hasMathOp = true;
      const right = parseMulDiv();
      left = t.value === "+" ? left + right : left - right;
    }
    return left;
  }

  function parseMulDiv() {
    let left = parseUnary();
    while (true) {
      const t = peek();
      if (!t || t.type !== "op" || (t.value !== "*" && t.value !== "/" && t.value !== "%")) break;
      next();
      hasMathOp = true;
      const right = parseUnary();
      if (t.value === "*") left *= right;
      else if (t.value === "/") left /= right;
      else left %= right;
    }
    return left;
  }

  function parseUnary() {
    const t = peek();
    if (t && t.type === "op" && (t.value === "+" || t.value === "-")) {
      next();
      hasMathOp = true;
      const val = parseUnary();
      return t.value === "-" ? -val : val;
    }
    return parsePower();
  }

  function parsePower() {
    const base = parsePrimary();
    const t = peek();
    if (t && t.type === "op" && (t.value === "^" || t.value === "**")) {
      next();
      hasMathOp = true;
      const exp = parseUnary();
      return Math.pow(base, exp);
    }
    return base;
  }

  function parsePrimary() {
    const t = next();
    if (!t) throw new Error("Unexpected end");
    if (t.type === "num") return t.value;
    if (t.type === "const") {
      hasMathOp = true;
      return t.value;
    }
    if (t.type === "fn") {
      hasMathOp = true;
      const open = next();
      if (!open || open.type !== "(") throw new Error("Expected (");
      const first = peek();
      if (first && first.type === ")") throw new Error("Empty args");
      const args = [parseExpr()];
      while (peek() && peek().type === ",") {
        next();
        args.push(parseExpr());
      }
      const close = next();
      if (!close || close.type !== ")") throw new Error("Expected )");
      if (t.value === "pow") {
        if (args.length !== 2) throw new Error("pow expects 2 args");
      } else if (t.value !== "min" && t.value !== "max") {
        if (args.length !== 1) throw new Error("Expected 1 arg");
      }
      return MATH_FUNCS[t.value](...args);
    }
    if (t.type === "(") {
      hasMathOp = true;
      const val = parseExpr();
      const close = next();
      if (!close || close.type !== ")") throw new Error("Expected )");
      return val;
    }
    throw new Error("Unexpected token");
  }

  try {
    const val = parseExpr();
    if (pos !== tokens.length || !hasMathOp) return null;
    if (typeof val !== "number" || !Number.isFinite(val)) return null;
    return Number(val.toFixed(8)).toString();
  } catch (_) {
    return null;
  }
}

function fuzzyScoreJs(query, text) {
  const q = String(query || "").toLowerCase().trim();
  if (!q) return 1;
  const t = String(text || "").toLowerCase();
  if (t === q) return 1000;
  if (t.startsWith(q)) return 700 - t.length;
  const idx = t.indexOf(q);
  if (idx >= 0) return 500 - idx;
  let qi = 0;
  let score = 100;
  for (let i = 0; i < t.length && qi < q.length; i++) {
    if (t[i] === q[qi]) {
      score += 20;
      qi++;
    }
  }
  return qi === q.length ? score : null;
}

function parseColorCss(txt) {
  const s = String(txt || "").trim();
  if (/^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(s)) return s;
  if (/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(\s*,\s*[\d.]+)?\s*\)$/i.test(s)) return s;
  return null;
}

async function ensureAppsLoaded(force = false) {
  if (qsApps.length > 0 && !force) return qsApps;
  const list = await invoke("list_installed_apps", { force }).catch(() => []);
  if (Array.isArray(list)) qsApps = list;
  return qsApps;
}

async function refreshQsFiles() {
  const q = (document.getElementById("qsInput")?.value || "").trim();
  if (!q) {
    qsFiles = await invoke("get_recent_files", { limit: 16 }).catch(() => []);
  } else {
    qsFiles = await invoke("search_local_files", { query: q, filter: qsFileFilter, limit: 24 }).catch(() => []);
  }
  if (!Array.isArray(qsFiles)) qsFiles = [];
  renderQuickSearch();
}

/* Lucian UX/UI Prompt #046 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#046 */
function highlightMatchHtml(text, query) {
  const s = String(text ?? "");
  const q = String(query || "").trim();
  if (!q) return escapeHtml(s);
  const ql = q.toLowerCase();
  const idx = s.toLowerCase().indexOf(ql);
  if (idx >= 0) {
    return (
      escapeHtml(s.slice(0, idx)) +
      `<mark class="u046-mark">${escapeHtml(s.slice(idx, idx + q.length))}</mark>` +
      escapeHtml(s.slice(idx + q.length))
    );
  }
  let qi = 0;
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (qi < ql.length && ch.toLowerCase() === ql[qi]) {
      out += `<mark class="u046-mark">${escapeHtml(ch)}</mark>`;
      qi++;
    } else {
      out += escapeHtml(ch);
    }
  }
  return qi === ql.length ? out : escapeHtml(s);
}

let qsHighlightRaf = null;
function syncQsHighlight(instant = false) {
  const resultsEl = document.getElementById("qsResults");
  if (!resultsEl) return;
  const hl = resultsEl.querySelector(".u046-hl");
  if (!hl) return;
  const rows = resultsEl.querySelectorAll(".qs-row");
  const target = rows[qsSelectedIdx] || resultsEl.querySelector(".qs-row.selected");
  if (!target) {
    hl.style.opacity = "0";
    return;
  }
  if (qsHighlightRaf !== null) {
    cancelAnimationFrame(qsHighlightRaf);
    qsHighlightRaf = null;
  }
  const snap = instant || isReducedMotionPreferred();
  if (snap) hl.style.transition = "none";
  hl.style.opacity = "1";
  hl.style.setProperty("--y", `${target.offsetTop}px`);
  hl.style.setProperty("--h", `${target.offsetHeight || 46}px`);
  if (snap) {
    qsHighlightRaf = requestAnimationFrame(() => {
      qsHighlightRaf = requestAnimationFrame(() => {
        qsHighlightRaf = null;
        if (hl.isConnected) hl.style.transition = "";
      });
    });
  }
}

function selectQsRow(nextIdx, instant = false) {
  const resultsEl = document.getElementById("qsResults");
  if (!resultsEl || qsDisplayedItems.length === 0) return;
  qsSelectedIdx = (nextIdx + qsDisplayedItems.length) % qsDisplayedItems.length;
  const rows = resultsEl.querySelectorAll(".qs-row");
  rows.forEach((r, idx) => r.classList.toggle("selected", idx === qsSelectedIdx));
  syncQsHighlight(instant);
}

async function refreshQsTodos() {
  try {
    const raw = await invoke("load_data_file", { filename: "todo.txt" });
    const parsed = raw ? JSON.parse(raw) : [];
    qsTodos = Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    qsTodos = [];
  }
  if (currentView === "quick_search" && qsTab === "todos") {
    renderQuickSearch();
  }
}

async function refreshQsClipboard() {
  const [rawClip, imgs] = await Promise.all([
    invoke("load_data_file", { filename: "clipboard.txt" }).catch(() => ""),
    invoke("list_clipboard_images").catch(() => [])
  ]);
  try {
    qsClipTexts = rawClip ? JSON.parse(rawClip) : [];
    if (!Array.isArray(qsClipTexts)) qsClipTexts = [];
  } catch (_) {
    qsClipTexts = [];
  }
  qsClipImages = Array.isArray(imgs) ? imgs : [];
  renderQuickSearch();
}

function renderQuickSearch() {
  const inputEl = document.getElementById("qsInput");
  const clearBtn = document.getElementById("btnQsClear");
  const mathEl = document.getElementById("qsMathBanner");
  const mathExpr = document.getElementById("qsMathExpr");
  const mathRes = document.getElementById("qsMathRes");
  const filtersEl = document.getElementById("qsFileFilters");
  const resultsEl = document.getElementById("qsResults");
  const countEl = document.getElementById("qsCount");
  if (!resultsEl) return;

  const q = (inputEl?.value || "").trim();
  if (clearBtn) clearBtn.hidden = !q;
  if (filtersEl) filtersEl.hidden = qsTab !== "files";

  qsMathResult = evalMathExpression(q);
  if (mathEl) {
    mathEl.hidden = qsMathResult === null;
    if (qsMathResult !== null) {
      if (mathExpr) mathExpr.textContent = q;
      if (mathRes) mathRes.textContent = `= ${qsMathResult}`;
    }
  }

  let items = [];
  if (qsTab === "apps") {
    items = qsApps
      .map((a) => ({ ...a, _score: fuzzyScoreJs(q, a.name) }))
      .filter((a) => a._score !== null)
      .sort((a, b) => b._score - a._score)
      .slice(0, 32)
      .map((a) => ({ type: "app", title: a.name, sub: a.category || "Ứng dụng", path: a.path }));
  } else if (qsTab === "files") {
    items = (qsFiles || []).map((f) => ({
      type: "file",
      title: f.name,
      sub: f.dir_label || f.path,
      path: f.path,
      isDir: !!f.is_dir,
      ext: f.ext || ""
    }));
  } else if (qsTab === "actions") {
    items = SEARCH_ACTIONS
      .map((act) => ({ ...act, _score: fuzzyScoreJs(q, `${act.title} ${act.sub}`) }))
      .filter((a) => a._score !== null)
      .sort((a, b) => b._score - a._score)
      .map((a) => ({ type: "action", ...a }));
  } else if (qsTab === "clipboard") {
    const ql = q.toLowerCase();
    const imgs = qsClipImages.map((img) => ({
      type: "clip_img",
      id: img.id,
      title: `Ảnh Clipboard (${img.w}×${img.h})`,
      sub: img.pinned ? "Đã ghim · Bấm để sao chép ảnh" : "Bấm để sao chép lại vào Clipboard",
      pinned: !!img.pinned,
      thumb: img.thumb_b64
    }));
    const texts = qsClipTexts
      .filter((it) => !ql || String(it.text || "").toLowerCase().includes(ql))
      .map((it) => ({
        type: "clip_text",
        text: String(it.text || ""),
        title: String(it.text || "").replace(/\s+/g, " ").trim().slice(0, 90),
        sub: `${it.pinned ? "Đã ghim · " : ""}${it.time || ""} · ${String(it.text || "").length} ký tự`,
        pinned: !!it.pinned,
        color: parseColorCss(it.text)
      }));
    items = [...imgs, ...texts];
  } else if (qsTab === "todos") {
    items = (qsTodos || [])
      .map((t, todoIdx) => ({ t, todoIdx, _score: fuzzyScoreJs(q, String(t?.text || "")) }))
      .filter((x) => x._score !== null)
      .sort((a, b) => (q ? b._score - a._score : Number(!!a.t?.done) - Number(!!b.t?.done)))
      .map(({ t, todoIdx }) => ({
        type: "todo",
        todoIdx,
        title: String(t?.text || ""),
        sub: (t?.done ? "Đã hoàn thành" : "Chưa xong") + (t?.due ? ` · Hạn ${t.due}` : "") + (t?.google_id ? " · Google Tasks" : ""),
        done: !!t?.done
      }));
  }

  qsDisplayedItems = items;
  if (qsSelectedIdx >= items.length) qsSelectedIdx = Math.max(0, items.length - 1);
  if (countEl) countEl.textContent = `${items.length} mục`;

  resultsEl.innerHTML = `<span class="u046-hl" aria-hidden="true"></span>`;
  if (items.length === 0) {
    resultsEl.innerHTML += `<div class="qs-empty">Không tìm thấy mục phù hợp.</div>`;
    syncQsHighlight(true);
    return;
  }

  items.forEach((item, idx) => {
    const row = document.createElement("div");
    row.className = "qs-row" + (idx === qsSelectedIdx ? " selected" : "") + (item.type === "todo" && item.done ? " is-todo-done" : "");
    let icoHtml = ovIcon("file");
    let icoCls = "qs-row-ico";
    if (item.type === "app") icoHtml = ovIcon("app_fallback");
    else if (item.type === "file") icoHtml = ovIcon(item.isDir ? "folder" : "file");
    else if (item.type === "action") icoHtml = ovIcon(item.iconKey || "info");
    else if (item.type === "clip_img") icoHtml = ovIcon("file");
    else if (item.type === "clip_text") {
      icoHtml = item.color ? `<span class="qs-swatch" style="background:${escapeHtml(item.color)}"></span>` : ovIcon(item.pinned ? "pin" : "clipboard");
    } else if (item.type === "todo") {
      icoHtml = ovIcon(item.done ? "todo_done" : "todo_open");
      if (item.done) icoCls += " is-todo-done";
    }

    let actsHtml = "";
    if (item.type === "app" || item.type === "file") {
      actsHtml = `
        ${item.type === "file" ? `<button type="button" class="ov-chip-btn js-reveal" title="Mở thư mục chứa" aria-label="Mở thư mục chứa">${ovIcon("folder", "ov-svg-sm")}</button>` : ""}
        <button type="button" class="ov-chip-btn js-props" title="Thuộc tính (Properties)" aria-label="Thuộc tính">${ovIcon("info", "ov-svg-sm")}</button>
      `;
    } else if (item.type === "clip_img") {
      actsHtml = `
        <button type="button" class="ov-chip-btn js-pin">${item.pinned ? "Bỏ ghim" : "Ghim"}</button>
        <button type="button" class="ov-chip-btn js-del" aria-label="Xóa">${ovIcon("close", "ov-svg-sm")}</button>
      `;
    } else if (item.type === "clip_text") {
      actsHtml = `
        <button type="button" class="ov-chip-btn js-qr">QR</button>
        <button type="button" class="ov-chip-btn js-pin">${item.pinned ? "Bỏ ghim" : "Ghim"}</button>
        <button type="button" class="ov-chip-btn js-del" aria-label="Xóa">${ovIcon("close", "ov-svg-sm")}</button>
      `;
    }

    row.innerHTML = `
      <div class="${icoCls}">${icoHtml}</div>
      <div class="qs-row-body">
        <div class="qs-row-title">${highlightMatchHtml(item.title, q)}</div>
        <div class="qs-row-sub">${escapeHtml(item.sub)}</div>
      </div>
      <div class="qs-row-acts">${actsHtml}</div>
    `;

    if (item.type === "clip_img") {
      const icoSlot = row.querySelector(".qs-row-ico");
      const safeThumb = sanitizeImageDataUrl(item.thumb);
      if (safeThumb && icoSlot) {
        icoSlot.textContent = "";
        const img = document.createElement("img");
        img.alt = "";
        img.src = safeThumb;
        icoSlot.appendChild(img);
      }
    } else if (item.type === "app" || item.type === "file") {
      const icoSlot = row.querySelector(".qs-row-ico");
      loadShellIcon(item.path, 32).then((b64) => {
        const safeSrc = sanitizeImageDataUrl(b64);
        if (safeSrc && icoSlot) {
          icoSlot.textContent = "";
          const img = document.createElement("img");
          img.alt = "";
          img.src = safeSrc;
          icoSlot.appendChild(img);
        }
      });
    }

    row.querySelector(".js-reveal")?.addEventListener("click", (e) => {
      e.stopPropagation();
      invoke("reveal_path_in_explorer", { path: item.path }).catch(() => {});
    });
    row.querySelector(".js-props")?.addEventListener("click", (e) => {
      e.stopPropagation();
      invoke("open_item_properties", { path: item.path }).catch(() => {});
    });
    row.querySelector(".js-qr")?.addEventListener("click", async (e) => {
      e.stopPropagation();
      const svg = await invoke("generate_qr_svg", { text: item.text }).catch(() => "");
      const modal = document.getElementById("qsQrModal");
      if (svg && modal) {
        document.getElementById("qsQrSvg").innerHTML = svg;
        document.getElementById("qsQrText").textContent = item.text.slice(0, 140);
        setAnimatedHidden(modal, false);
      }
    });
    row.querySelector(".js-pin")?.addEventListener("click", async (e) => {
      e.stopPropagation();
      if (item.type === "clip_img") {
        await invoke("toggle_clipboard_image_pin", { id: item.id }).catch(() => {});
      } else {
        const target = qsClipTexts.find((x) => x.text === item.text);
        if (target) target.pinned = !target.pinned;
        await invoke("save_data_file", { filename: "clipboard.txt", content: JSON.stringify(qsClipTexts, null, 2) }).catch(() => {});
      }
      refreshQsClipboard();
    });
    row.querySelector(".js-del")?.addEventListener("click", async (e) => {
      e.stopPropagation();
      if (item.type === "clip_img") {
        await invoke("delete_clipboard_image", { id: item.id }).catch(() => {});
      } else {
        qsClipTexts = qsClipTexts.filter((x) => x.text !== item.text);
        await invoke("save_data_file", { filename: "clipboard.txt", content: JSON.stringify(qsClipTexts, null, 2) }).catch(() => {});
      }
      refreshQsClipboard();
    });

    row.addEventListener("pointermove", () => {
      if (qsSelectedIdx !== idx) selectQsRow(idx, false);
    });
    row.addEventListener("click", () => {
      selectQsRow(idx, false);
      executeQsItem(item);
    });
    resultsEl.appendChild(row);
  });
  requestAnimationFrame(() => syncQsHighlight(true));
}

async function executeQsItem(item) {
  if (!item) return;
  if (item.type === "app" || item.type === "file") {
    await invoke("launch_shell_target", { path: item.path }).catch(() => {});
    closeOverlay();
  } else if (item.type === "action") {
    if (item.kind === "internal" && item.id === "open_settings") {
      await invoke("open_settings_window").catch(() => {});
      closeOverlay();
    } else if (item.kind === "overlay") {
      await invoke("toggle_overlay_window", { kind: item.target }).catch(() => {});
    } else if (item.kind === "sys") {
      await invoke("run_system_action", { action: item.action }).catch(() => {});
      closeOverlay();
    }
  } else if (item.type === "clip_img") {
    await invoke("copy_clipboard_image", { id: item.id }).catch(() => {});
    showToast("Đã sao chép ảnh vào Clipboard");
    closeOverlay();
  } else if (item.type === "clip_text") {
    navigator.clipboard?.writeText(item.text).catch(() => {});
    showToast("Đã sao chép văn bản vào Clipboard");
    closeOverlay();
  } else if (item.type === "todo") {
    const t = qsTodos[item.todoIdx];
    if (!t) return;
    t.done = !t.done;
    t.local_dirty = true;
    await invoke("save_data_file", {
      filename: "todo.txt",
      content: JSON.stringify(qsTodos, null, 2)
    }).catch(() => {});
    await emit("island-action", { type: "google_tasks_sync" }).catch(() => {});
    showToast(t.done ? "Đã đánh dấu hoàn thành" : "Đã mở lại công việc");
    renderQuickSearch();
  }
}

document.getElementById("qsTabs")?.addEventListener("click", (e) => {
  const btn = e.target.closest(".qs-tab");
  if (!btn) return;
  setQsTab(btn.dataset.tab);
});

function setQsTab(tab) {
  qsTab = tab;
  qsSelectedIdx = 0;
  document.querySelectorAll(".qs-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tab));
  if (tab === "files") refreshQsFiles();
  else if (tab === "clipboard") refreshQsClipboard();
  else if (tab === "todos") refreshQsTodos();
  else renderQuickSearch();
}

document.getElementById("qsFileFilters")?.addEventListener("click", (e) => {
  const btn = e.target.closest(".ov-chip-btn");
  if (!btn) return;
  qsFileFilter = btn.dataset.filter || "all";
  document.querySelectorAll("#qsFileFilters .ov-chip-btn").forEach((b) => b.classList.toggle("active", b === btn));
  refreshQsFiles();
});

document.getElementById("qsInput")?.addEventListener("input", () => {
  qsSelectedIdx = 0;
  if (qsTab === "files") {
    clearTimeout(qsFileSearchTimer);
    qsFileSearchTimer = setTimeout(refreshQsFiles, 130);
  } else {
    renderQuickSearch();
  }
});

document.getElementById("btnQsClear")?.addEventListener("click", () => {
  const inp = document.getElementById("qsInput");
  if (inp) {
    inp.value = "";
    inp.focus();
  }
  qsSelectedIdx = 0;
  if (qsTab === "files") refreshQsFiles();
  else renderQuickSearch();
});

document.getElementById("btnQsEsc")?.addEventListener("click", closeOverlay);
document.getElementById("btnQsClose")?.addEventListener("click", closeOverlay);

document.getElementById("qsMathBanner")?.addEventListener("click", () => {
  if (qsMathResult !== null) {
    navigator.clipboard?.writeText(qsMathResult).catch(() => {});
    showToast(`Đã chép: ${qsMathResult}`);
  }
});

document.getElementById("btnQsQrClose")?.addEventListener("click", () => {
  setAnimatedHidden(document.getElementById("qsQrModal"), true);
});

// ============================================================
// 3. APP GRID (LAUNCHPAD)
// ============================================================
let agCategory = "Tất cả";

async function renderAppGrid() {
  const catsEl = document.getElementById("agCats");
  const gridEl = document.getElementById("agGrid");
  const q = (document.getElementById("agSearch")?.value || "").trim().toLowerCase();
  if (!gridEl) return;

  const apps = await ensureAppsLoaded();
  const catSet = new Set(["Tất cả"]);
  apps.forEach((a) => {
    if (a.category) catSet.add(a.category);
  });

  if (catsEl) {
    catsEl.innerHTML = "";
    Array.from(catSet).forEach((c) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "ov-chip-btn" + (agCategory === c ? " active" : "");
      b.textContent = c;
      b.addEventListener("click", () => {
        agCategory = c;
        renderAppGrid();
      });
      catsEl.appendChild(b);
    });
  }

  const filtered = apps.filter((a) => {
    if (agCategory !== "Tất cả" && a.category !== agCategory) return false;
    if (q && !a.name.toLowerCase().includes(q)) return false;
    return true;
  });

  gridEl.innerHTML = "";
  filtered.forEach((a) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "ag-card";
    card.innerHTML = `
      <div class="ag-card-ico">${ovIcon("app_fallback")}</div>
      <div class="ag-card-name">${escapeHtml(a.name)}</div>
    `;
    const slot = card.querySelector(".ag-card-ico");
    loadShellIcon(a.path, 48).then((b64) => {
      const safeSrc = sanitizeImageDataUrl(b64);
      if (safeSrc && slot) {
        slot.textContent = "";
        const img = document.createElement("img");
        img.alt = "";
        img.src = safeSrc;
        slot.appendChild(img);
      }
    });
    card.addEventListener("click", async () => {
      await invoke("launch_shell_target", { path: a.path }).catch(() => {});
      closeOverlay();
    });
    gridEl.appendChild(card);
  });
}

document.getElementById("agSearch")?.addEventListener("input", renderAppGrid);
document.getElementById("btnAgClose")?.addEventListener("click", closeOverlay);

// ============================================================
// 4. OVERVIEW (WINDOW EXPOSE + VIRTUAL DESKTOPS)
// ============================================================
async function renderOverview() {
  const deskBar = document.getElementById("ovwDeskBar");
  const gridEl = document.getElementById("ovwGrid");
  if (!gridEl) return;

  const [vdesk, wins] = await Promise.all([
    invoke("list_virtual_desktops").catch(() => ({ names: ["Desktop 1"], current: 0 })),
    invoke("list_open_windows").catch(() => [])
  ]);

  if (deskBar && vdesk) {
    deskBar.innerHTML = "";
    (vdesk.names || ["Desktop 1"]).forEach((name, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "ov-chip-btn" + (idx === vdesk.current ? " active" : "");
      btn.textContent = name;
      btn.addEventListener("click", async () => {
        await invoke("virtual_desktop_action", { action: `switch:${idx}` }).catch(() => {});
        setTimeout(renderOverview, 150);
      });
      deskBar.appendChild(btn);
    });
  }

  gridEl.innerHTML = "";
  const list = Array.isArray(wins) ? wins : [];
  if (list.length === 0) {
    gridEl.innerHTML = `<div class="qs-empty" style="grid-column:1/-1">Không có cửa sổ nào đang mở.</div>`;
    return;
  }

  list.forEach((w) => {
    const card = document.createElement("div");
    card.className = "ovw-win" + (w.is_foreground ? " fg" : "");
    card.innerHTML = `
      <div class="ovw-win-top">
        <span class="ovw-win-app">${escapeHtml(w.app_name || "Cửa sổ")}</span>
        <button type="button" class="ov-icon-btn js-min" title="Thu nhỏ" aria-label="Thu nhỏ">${ovIcon("minimize", "ov-svg-sm")}</button>
        <button type="button" class="ov-icon-btn js-close" title="Đóng cửa sổ" aria-label="Đóng cửa sổ">${ovIcon("close", "ov-svg-sm")}</button>
      </div>
      <div class="ovw-win-thumb">Đang tải...</div>
      <div class="ovw-win-title">${escapeHtml(w.title || "")}</div>
    `;
    const thumbBox = card.querySelector(".ovw-win-thumb");
    invoke("capture_window_thumb", { hwnd: w.hwnd, maxW: 360 }).then((b64) => {
      if (thumbBox) {
        const safeSrc = sanitizeImageDataUrl(b64);
        if (safeSrc) {
          thumbBox.textContent = "";
          const img = document.createElement("img");
          img.alt = "";
          img.src = safeSrc;
          thumbBox.appendChild(img);
        } else {
          thumbBox.textContent = "Không thể xem trước";
        }
      }
    }).catch(() => {
      if (thumbBox) thumbBox.textContent = w.app_name || "";
    });

    card.querySelector(".js-min")?.addEventListener("click", async (e) => {
      e.stopPropagation();
      await invoke("minimize_window", { hwnd: w.hwnd }).catch(() => {});
      setTimeout(renderOverview, 120);
    });
    card.querySelector(".js-close")?.addEventListener("click", async (e) => {
      e.stopPropagation();
      await invoke("close_window", { hwnd: w.hwnd }).catch(() => {});
      setTimeout(renderOverview, 180);
    });
    card.addEventListener("click", async () => {
      await invoke("activate_window", { hwnd: w.hwnd, toggleMinimize: false }).catch(() => {});
      closeOverlay();
    });
    gridEl.appendChild(card);
  });
}

document.getElementById("btnOvwDeskPrev")?.addEventListener("click", async () => {
  await invoke("virtual_desktop_action", { action: "prev" }).catch(() => {});
  setTimeout(renderOverview, 140);
});
document.getElementById("btnOvwDeskNext")?.addEventListener("click", async () => {
  await invoke("virtual_desktop_action", { action: "next" }).catch(() => {});
  setTimeout(renderOverview, 140);
});
document.getElementById("btnOvwDeskNew")?.addEventListener("click", async () => {
  await invoke("virtual_desktop_action", { action: "new" }).catch(() => {});
  setTimeout(renderOverview, 180);
});
document.getElementById("btnOvwClose")?.addEventListener("click", closeOverlay);

// ============================================================
// ROUTER, KEYBOARD & TAURI EVENTS
// ============================================================
function syncQpClockTimer() {
  if (document.hidden || currentView !== "quick_panel") {
    if (qpClockTimer) {
      clearInterval(qpClockTimer);
      qpClockTimer = null;
    }
    return;
  }
  updateQpClock();
  if (!qpClockTimer) qpClockTimer = setInterval(updateQpClock, 15000);
}

async function openView(view) {
  clearTimeout(overlayCloseTimer);
  overlayCloseTimer = null;
  clearTimeout(overlayCleanupTimer);
  overlayCleanupTimer = null;
  backdropEl?.removeAttribute("data-closing");
  currentView = view || "quick_panel";
  if (backdropEl) {
    backdropEl.className = `ov-backdrop mode-${currentView}`;
  }
  Object.entries(viewEls).forEach(([k, el]) => {
    setAnimatedHidden(el, k !== currentView);
  });

  syncQpClockTimer();

  if (currentView === "quick_panel") {
    qpActivePicker = "";
    await loadCcLayout();
    await refreshQuickPanel();
  } else if (currentView === "quick_search") {
    await Promise.all([ensureAppsLoaded(), refreshQsTodos()]);
    renderQuickSearch();
    requestAnimationFrame(() => document.getElementById("qsInput")?.focus());
  } else if (currentView === "app_grid") {
    await renderAppGrid();
    requestAnimationFrame(() => document.getElementById("agSearch")?.focus());
  } else if (currentView === "overview") {
    await renderOverview();
  }
}

backdropEl?.addEventListener("click", (e) => {
  if (e.target === backdropEl || e.target.classList.contains("ov-full")) {
    closeOverlay();
  }
});

window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    e.preventDefault();
    const modal = document.getElementById("qsQrModal");
    if (modal && !modal.hidden) {
      setAnimatedHidden(modal, true);
      return;
    }
    closeOverlay();
    return;
  }
  if (currentView !== "quick_search") return;

  if (e.ctrlKey && ["1", "2", "3", "4", "5"].includes(e.key)) {
    e.preventDefault();
    const map = { "1": "apps", "2": "files", "3": "actions", "4": "clipboard", "5": "todos" };
    setQsTab(map[e.key]);
    return;
  }
  if (e.key === "ArrowDown") {
    e.preventDefault();
    if (qsDisplayedItems.length > 0) {
      selectQsRow(qsSelectedIdx + 1, false);
      document.querySelector(".qs-row.selected")?.scrollIntoView({ block: "nearest" });
    }
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    if (qsDisplayedItems.length > 0) {
      selectQsRow(qsSelectedIdx - 1, false);
      document.querySelector(".qs-row.selected")?.scrollIntoView({ block: "nearest" });
    }
  } else if (e.key === "Enter") {
    if (qsMathResult !== null && qsDisplayedItems.length === 0) {
      e.preventDefault();
      navigator.clipboard?.writeText(qsMathResult).catch(() => {});
      showToast(`Đã chép: ${qsMathResult}`);
      return;
    }
    const sel = qsDisplayedItems[qsSelectedIdx];
    if (sel) {
      e.preventDefault();
      executeQsItem(sel);
    }
  }
});

listen("island-overlay-open", (e) => {
  const v = e?.payload?.view;
  if (v) openView(v);
}).catch(() => {});

listen("island-settings", (e) => {
  if (e?.payload?.settings) {
    Object.assign(cachedSettings, e.payload.settings);
    applyThemeTokens(cachedSettings);
  }
}).catch(() => {});

document.addEventListener("visibilitychange", syncQpClockTimer);

listen("island-hw", (e) => {
  if (document.hidden) return;
  const hw = e?.payload;
  if (!hw || currentView !== "quick_panel") return;
  const slV = document.getElementById("slQpVol");
  const valV = document.getElementById("qpVolVal");
  const muteBtn = document.getElementById("btnQpMute");
  qpVolMuted = !!hw.volume_muted;
  if (slV && typeof hw.volume_pct === "number") {
    slV.value = hw.volume_pct;
    updateSliderCssVal(slV);
  }
  if (valV) valV.textContent = qpVolMuted ? "Tắt" : `${hw.volume_pct ?? 50}%`;
  if (muteBtn) {
    muteBtn.innerHTML = ovIcon(qpVolMuted ? "vol_mute" : "vol_on");
    muteBtn.classList.toggle("muted", qpVolMuted);
  }
}).catch(() => {});

listen("island-brightness", (e) => {
  const p = e?.payload;
  if (!p || currentView !== "quick_panel") return;
  const slB = document.getElementById("slQpBright");
  const valB = document.getElementById("qpBrightVal");
  if (slB) {
    slB.value = p.level;
    updateSliderCssVal(slB);
  }
  if (valB) valB.textContent = `${p.level}%`;
}).catch(() => {});

listen("island-clipboard-image", (e) => {
  if (e?.payload?.id && currentView === "quick_search" && qsTab === "clipboard") {
    refreshQsClipboard();
  }
}).catch(() => {});

listen("island-file-changed", async (e) => {
  const fn = e?.payload?.filename;
  if (fn === "settings.txt") {
    try {
      const raw = await invoke("load_data_file", { filename: "settings.txt" });
      if (raw) {
        Object.assign(cachedSettings, JSON.parse(raw));
        applyThemeTokens(cachedSettings);
      }
    } catch (_) {}
    return;
  }
  if (fn === "clipboard.txt") {
    if (currentView === "quick_search" && qsTab === "clipboard") refreshQsClipboard();
    return;
  }
  if (fn !== "todo.txt") return;
  if (typeof e.payload.content === "string" && e.payload.content !== "") {
    try {
      const parsed = JSON.parse(e.payload.content);
      if (Array.isArray(parsed)) {
        qsTodos = parsed;
        if (currentView === "quick_search" && qsTab === "todos") renderQuickSearch();
        return;
      }
    } catch (_) {}
  }
  if (currentView === "quick_search") refreshQsTodos();
}).catch(() => {});

// Boot initialization
(async () => {
  initTiltingBubbleSlider(document.getElementById("slQpBright"));
  initTiltingBubbleSlider(document.getElementById("slQpVol"));
  try {
    const raw = await invoke("load_data_file", { filename: "settings.txt" });
    if (raw) {
      Object.assign(cachedSettings, JSON.parse(raw));
    }
  } catch (_) {}
  applyThemeTokens(cachedSettings);
  openView(currentView);
})();
