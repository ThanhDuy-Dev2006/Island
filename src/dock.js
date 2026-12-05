const T = window.__TAURI__ || {};
const invoke = T.core?.invoke || (async () => null);
const listen = T.event?.listen || (async () => () => {});

const dockBar = document.getElementById("dockBar");
const pinnedWrap = document.getElementById("dockPinnedWrap");
const runningWrap = document.getElementById("dockRunningWrap");
const recentsWrap = document.getElementById("dockRecentsWrap");
const previewPop = document.getElementById("dockPreviewPop");
const downloadsPop = document.getElementById("dockDownloadsPop");
const ctxMenu = document.getElementById("dockCtxMenu");

const DOCK_ICONS = {
  grid: `<rect x="3" y="3" width="7" height="7" rx="1.8" fill="currentColor" fill-opacity="0.14"/><rect x="14" y="3" width="7" height="7" rx="1.8"/><rect x="3" y="14" width="7" height="7" rx="1.8"/><rect x="14" y="14" width="7" height="7" rx="1.8" fill="currentColor" fill-opacity="0.14"/>`,
  downloads: `<rect x="4" y="15" width="16" height="6" rx="2" fill="currentColor" fill-opacity="0.14" stroke="none"/><path d="M12 3v12m0 0-4.5-4.5M12 15l4.5-4.5M4 16v2.5A2.5 2.5 0 0 0 6.5 21h11a2.5 2.5 0 0 0 2.5-2.5V16"/>`,
  folder: `<path d="M3 7a2 2 0 0 1 2-2h4.2l2 2.2H19a2 2 0 0 1 2 2v8.8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z" fill="currentColor" fill-opacity="0.14"/>`,
  file: `<path d="M14 2H6.5A2.5 2.5 0 0 0 4 4.5v15A2.5 2.5 0 0 0 6.5 22h11a2.5 2.5 0 0 0 2.5-2.5V8z" fill="currentColor" fill-opacity="0.14"/><path d="M14 2v6h6M8 13h8M8 17h5"/>`,
  trash: `<path d="M4 7h16M9.5 7V4.5a1.5 1.5 0 0 1 1.5-1.5h2a1.5 1.5 0 0 1 1.5 1.5V7"/><path d="M6.5 7l1 12.5a2 2 0 0 0 2 1.5h5a2 2 0 0 0 2-1.5L17.5 7" fill="currentColor" fill-opacity="0.14"/><path d="M10 11v6M14 11v6"/>`,
  trash_full: `<path d="M7.5 7l1.2-3.2 3.3 1.4 2.8-2 1.8 3.8" fill="currentColor" fill-opacity="0.14"/><path d="M4 7h16"/><path d="M6.5 7l1 12.5a2 2 0 0 0 2 1.5h5a2 2 0 0 0 2-1.5L17.5 7" fill="currentColor" fill-opacity="0.14"/><path d="M10 11v6M14 11v6"/>`,
  sync: `<circle cx="12" cy="12" r="3" fill="currentColor" fill-opacity="0.14" stroke="none"/><path d="M21 12a9 9 0 0 0-15.4-6.4L3 8m0-4v4h4M3 12a9 9 0 0 0 15.4 6.4L21 16m0 4v-4h-4"/>`,
  min: `<path d="M5 12h14"/>`,
  close: `<path d="M6 6l12 12M18 6L6 18"/>`
};

function dockIcon(name, cls = "dk-svg") {
  const body = DOCK_ICONS[name] || "";
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
}

function sanitizeImageDataUrl(val, maxLen = 2 * 1024 * 1024) {
  const s = typeof val === "string" ? val.trim() : "";
  if (!s || s.length > maxLen) return "";
  return /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(s) ? s : "";
}

let dockSettings = {
  colorMode: "dark",
  accentColor: "auto",
  deckBehavior: "overlay",
  deckSize: 48,
  deckMagnify: true,
  deckShowRecents: true,
  deckShowDownloads: true,
  deckShowTrash: true
};

let pinnedApps = []; // [{ name, path, target_path }]
let pinsCustomized = false;
let recentClosed = []; // [{ name, path }]
let openWindows = [];
let prevOpenMap = new Map();
let iconCache = new Map();
let smartEdgeVisible = false;
let isMouseInsideBar = false;
let hoverTimer = null;
let dragPinIdx = -1;
let rectsRaf = null;
let previewWin = null;
let lastDockSig = "";
const ICON_CACHE_MAX = 200;
let fullscreenHidden = false;
let dockWinTimer = null;
let dockTrashTimer = null;
let dockBootDone = false;
let dockLeaveTimer = null;
let cachedDockBase = null;
const animatedHideTimers = new WeakMap();

function isReducedMotionPreferred() {
  return Boolean(
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ||
    document.documentElement.classList.contains("reduce-fx")
  );
}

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
    const closeMs = isReducedMotionPreferred() ? 0 : 240;
    if (closeMs <= 0) {
      el.removeAttribute("data-closing");
      el.hidden = true;
      scheduleSyncRects();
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
      scheduleSyncRects();
      onHidden?.();
    }, closeMs);
    animatedHideTimers.set(el, tid);
  } else {
    el.removeAttribute("data-closing");
    el.hidden = false;
  }
}

function invalidateDockBaseCache() {
  cachedDockBase = null;
}

function getDockBaseCache() {
  if (cachedDockBase) return cachedDockBase;
  if (!dockBar) return null;
  const items = Array.from(dockBar.querySelectorAll(".dock-item"));
  if (items.length === 0) return null;
  const barLeft = dockBar.getBoundingClientRect().left;
  const centers = items.map((el) => barLeft + el.offsetLeft + el.offsetWidth / 2);
  cachedDockBase = { items, centers };
  return cachedDockBase;
}

function applyThemeAndSizing() {
  const prefDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  const mode = dockSettings.colorMode === "auto" ? (prefDark ? "dark" : "light") : (dockSettings.colorMode || "dark");
  document.documentElement.dataset.themeMode = mode;
  document.documentElement.dataset.accent = dockSettings.accentColor || "auto";
  document.documentElement.classList.toggle("reduce-fx", !!dockSettings.reduceEffects);
  const sz = Math.max(36, Math.min(72, Number(dockSettings.deckSize) || 48));
  document.documentElement.style.setProperty("--dock-icon", `${sz}px`);
  invalidateDockBaseCache();

  const dlBtn = document.getElementById("btnDockDownloads");
  const trBtn = document.getElementById("btnDockTrash");
  const tailSep = document.getElementById("dockTailSep");
  if (dlBtn) dlBtn.hidden = dockSettings.deckShowDownloads === false;
  if (trBtn) trBtn.hidden = dockSettings.deckShowTrash === false;
  if (tailSep) tailSep.hidden = dlBtn?.hidden && trBtn?.hidden;

  updateDockVisibility();
}

function isDockPaused() {
  return document.hidden || fullscreenHidden || Boolean(dockBar?.classList.contains("auto-hidden"));
}

function syncDockTimers(skipInitialRefresh = false) {
  if (!dockBootDone) return;
  if (isDockPaused()) {
    if (dockWinTimer) {
      clearInterval(dockWinTimer);
      dockWinTimer = null;
    }
    if (dockTrashTimer) {
      clearInterval(dockTrashTimer);
      dockTrashTimer = null;
    }
    return;
  }
  const resuming = !dockWinTimer && !dockTrashTimer;
  if (resuming && !skipInitialRefresh) {
    refreshWindows();
    refreshTrashStatus();
  }
  if (!dockWinTimer) dockWinTimer = setInterval(refreshWindows, 1500);
  if (!dockTrashTimer) dockTrashTimer = setInterval(refreshTrashStatus, 6000);
}

function updateDockVisibility() {
  const behavior = dockSettings.deckBehavior || "overlay";
  const shouldShow = behavior !== "smart" || smartEdgeVisible || isMouseInsideBar || !downloadsPop.hidden || !ctxMenu.hidden;
  dockBar?.classList.toggle("auto-hidden", !shouldShow);
  syncDockTimers();
  scheduleSyncRects();
}

function scheduleSyncRects() {
  if (rectsRaf) return;
  rectsRaf = requestAnimationFrame(() => {
    rectsRaf = null;
    const rects = [];
    const addRect = (el) => {
      if (!el || el.hidden || el.classList.contains("auto-hidden")) return;
      const r = el.getBoundingClientRect();
      if (r.width > 2 && r.height > 2) {
        rects.push([r.left - 4, r.top - 16, r.right + 4, r.bottom + 8]);
      }
    };
    addRect(dockBar);
    addRect(previewPop);
    addRect(downloadsPop);
    addRect(ctxMenu);
    invoke("set_shell_interactive_rects", { label: "dock", rects, topmost: true }).catch(() => {});
  });
}

async function getIcon(path) {
  if (!path) return null;
  const k = path.toLowerCase();
  if (iconCache.has(k)) {
    const cached = iconCache.get(k);
    iconCache.delete(k);
    iconCache.set(k, cached);
    return cached;
  }
  const b64 = await invoke("get_shell_icon", { path, size: 48, thumb: false }).catch(() => null);
  const val = b64 || null;
  if (iconCache.has(k)) {
    iconCache.delete(k);
  } else if (iconCache.size >= ICON_CACHE_MAX) {
    const oldestKey = iconCache.keys().next().value;
    if (oldestKey !== undefined) iconCache.delete(oldestKey);
  }
  iconCache.set(k, val);
  return val;
}

async function loadWindowsTaskbarPins() {
  const winPins = await invoke("list_windows_taskbar_pins").catch(() => []);
  if (Array.isArray(winPins) && winPins.length > 0) {
    return winPins
      .map((p) => ({
        name: p.name || "Ứng dụng",
        path: p.path || p.target_path || "",
        target_path: p.target_path || p.path || ""
      }))
      .filter((p) => p.path);
  }
  return [];
}

async function syncFromWindowsTaskbar() {
  const winPins = await loadWindowsTaskbarPins();
  if (winPins.length > 0) {
    pinnedApps = winPins;
    pinsCustomized = false;
    await savePins(false);
    renderDock(true);
  }
}

async function loadPins() {
  try {
    const raw = await invoke("load_data_file", { filename: "dock_pins.txt" });
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        !Array.isArray(parsed) &&
        parsed.version === 2 &&
        parsed.userCustomized === true &&
        Array.isArray(parsed.pins) &&
        parsed.pins.length > 0
      ) {
        pinnedApps = parsed.pins;
        pinsCustomized = true;
        return;
      }
    }
  } catch (_) {}

  const winPins = await loadWindowsTaskbarPins();
  if (winPins.length > 0) {
    pinnedApps = winPins;
    pinsCustomized = false;
    savePins(false);
    return;
  }

  const apps = await invoke("list_installed_apps", { force: false }).catch(() => []);
  if (Array.isArray(apps) && apps.length > 0) {
    pinnedApps = apps.slice(0, 6).map((a) => ({ name: a.name, path: a.path, target_path: a.path }));
    pinsCustomized = false;
    savePins(false);
  }
}

async function savePins(customized = pinsCustomized) {
  pinsCustomized = !!customized;
  await invoke("save_data_file", {
    filename: "dock_pins.txt",
    content: JSON.stringify({ version: 2, userCustomized: pinsCustomized, pins: pinnedApps }, null, 2)
  }).catch(() => {});
}

function normPath(p) {
  return String(p || "").toLowerCase().trim();
}

function exeBaseName(p) {
  const np = normPath(p);
  if (!np || np.startsWith("shell:")) return "";
  const clean = np.split("?")[0];
  const base = clean.split(/[\\/]/).pop() || "";
  return base.endsWith(".exe") ? base : "";
}

function windowMatchesPin(w, pin) {
  const wp = normPath(w?.path);
  if (!wp) return false;
  const pp = normPath(pin?.path);
  const tp = normPath(pin?.target_path);
  if ((tp && wp === tp) || (pp && wp === pp)) return true;
  if (pp.startsWith("shell:appsfolder\\") && wp === pp) return true;
  const wExe = exeBaseName(wp);
  if (!wExe) return false;
  return wExe === exeBaseName(tp) || wExe === exeBaseName(pp);
}

function findWinsForPin(pin) {
  return openWindows.filter((w) => windowMatchesPin(w, pin));
}

function buildDockButton({ name, path, targetPath, win, wins, isPinned, pinIndex, isRecent }) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "dock-item" + ((win || (wins && wins.length > 0)) ? " running" : "");
  btn.dataset.tip = name || win?.app_name || "Ứng dụng";
  const box = document.createElement("span");
  box.className = "dock-ico-box";
  box.textContent = (name || win?.app_name || "A").slice(0, 1).toUpperCase();
  btn.appendChild(box);

  const iconSrc = path || targetPath;
  if (iconSrc) {
    getIcon(iconSrc).then((b64) => {
      const safeSrc = sanitizeImageDataUrl(b64);
      if (safeSrc) {
        box.textContent = "";
        const img = document.createElement("img");
        img.alt = "";
        img.src = safeSrc;
        box.appendChild(img);
      }
    });
  }

  if (wins && wins.length > 1) {
    const badge = document.createElement("span");
    badge.className = "dock-badge";
    badge.textContent = String(wins.length);
    btn.appendChild(badge);
  }

  if (isPinned) {
    btn.draggable = true;
    btn.addEventListener("dragstart", () => {
      dragPinIdx = pinIndex;
      btn.classList.add("dragging");
    });
    btn.addEventListener("dragend", () => {
      dragPinIdx = -1;
      btn.classList.remove("dragging");
    });
    btn.addEventListener("dragover", (e) => e.preventDefault());
    btn.addEventListener("drop", (e) => {
      e.preventDefault();
      if (dragPinIdx >= 0 && dragPinIdx !== pinIndex) {
        const [moved] = pinnedApps.splice(dragPinIdx, 1);
        pinnedApps.splice(pinIndex, 0, moved);
        savePins(true);
        renderDock(true);
      }
    });
  }

  btn.addEventListener("click", async () => {
    hideCtxMenu();
    hideDownloadsPop();
    const targetWin = win || (wins && wins[0]);
    if (targetWin) {
      await invoke("activate_window", { hwnd: targetWin.hwnd, toggleMinimize: true }).catch(() => {});
      setTimeout(refreshWindows, 140);
    } else if (path) {
      await invoke("launch_shell_target", { path }).catch(() => {});
      setTimeout(refreshWindows, 500);
    }
  });

  btn.addEventListener("mouseenter", () => {
    const targetWin = win || (wins && wins[0]);
    clearTimeout(hoverTimer);
    if (!targetWin) {
      setAnimatedHidden(previewPop, true);
      return;
    }
    hoverTimer = setTimeout(() => showWindowPreview(btn, targetWin), 260);
  });

  btn.addEventListener("mouseleave", () => {
    clearTimeout(hoverTimer);
  });

  btn.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    e.stopPropagation();
    const targetWin = win || (wins && wins[0]);
    const items = [];
    if (targetWin) {
      items.push({
        label: "Chuyển đến cửa sổ",
        onClick: () => invoke("activate_window", { hwnd: targetWin.hwnd, toggleMinimize: false })
      });
      if (path) {
        items.push({
          label: "Mở cửa sổ mới",
          onClick: () => invoke("launch_shell_target", { path })
        });
      }
      items.push({
        label: "Thu nhỏ",
        onClick: () => invoke("minimize_window", { hwnd: targetWin.hwnd })
      });
      items.push({
        label: "Đóng cửa sổ",
        danger: true,
        onClick: () => invoke("close_window", { hwnd: targetWin.hwnd }).then(() => setTimeout(refreshWindows, 160))
      });
    } else if (path) {
      items.push({
        label: "Mở ứng dụng",
        onClick: () => invoke("launch_shell_target", { path })
      });
    }
    if (isPinned) {
      items.push({
        label: "Bỏ ghim khỏi Deck",
        onClick: () => {
          pinnedApps.splice(pinIndex, 1);
          savePins(true);
          renderDock(true);
        }
      });
    } else if (path && !isRecent) {
      items.push({
        label: "Ghim vào Deck",
        onClick: () => {
          pinnedApps.push({ name: name || win?.app_name || "App", path, target_path: path });
          savePins(true);
          renderDock(true);
        }
      });
    }
    items.push({
      icon: "sync",
      label: "Đồng bộ ghim từ Taskbar Windows",
      onClick: () => syncFromWindowsTaskbar()
    });
    if (path) {
      items.push({
        label: "Thuộc tính (Properties)",
        onClick: () => invoke("open_item_properties", { path })
      });
    }
    showCtxMenu(e.clientX, e.clientY, items);
  });

  return btn;
}

async function showWindowPreview(anchorEl, w) {
  previewWin = w;
  clearTimeout(dockLeaveTimer);
  dockLeaveTimer = null;
  const r = anchorEl.getBoundingClientRect();
  previewPop.style.left = `${Math.max(12, Math.min(window.innerWidth - 260, r.left + r.width / 2 - 124))}px`;
  document.getElementById("dpTitle").textContent = w.title || w.app_name || "Cửa sổ";
  const thumbBox = document.getElementById("dpThumb");
  thumbBox.textContent = "Đang chụp...";
  setAnimatedHidden(previewPop, false);
  scheduleSyncRects();
  const b64 = await invoke("capture_window_thumb", { hwnd: w.hwnd, maxW: 260 }).catch(() => null);
  const safeSrc = sanitizeImageDataUrl(b64);
  if (safeSrc && previewWin?.hwnd === w.hwnd) {
    thumbBox.textContent = "";
    const img = document.createElement("img");
    img.alt = "";
    img.src = safeSrc;
    thumbBox.appendChild(img);
  } else if (previewWin?.hwnd === w.hwnd) {
    thumbBox.textContent = w.app_name || w.title || "Cửa sổ";
  }
}

document.getElementById("dpThumb")?.addEventListener("click", async () => {
  if (!previewWin) return;
  await invoke("activate_window", { hwnd: previewWin.hwnd, toggleMinimize: false }).catch(() => {});
  setAnimatedHidden(previewPop, true);
});
document.getElementById("btnDpMin")?.addEventListener("click", async (e) => {
  e.stopPropagation();
  if (!previewWin) return;
  await invoke("minimize_window", { hwnd: previewWin.hwnd }).catch(() => {});
  setAnimatedHidden(previewPop, true);
  setTimeout(refreshWindows, 140);
});
document.getElementById("btnDpClose")?.addEventListener("click", async (e) => {
  e.stopPropagation();
  if (!previewWin) return;
  await invoke("close_window", { hwnd: previewWin.hwnd }).catch(() => {});
  setAnimatedHidden(previewPop, true);
  setTimeout(refreshWindows, 160);
});

function showCtxMenu(x, y, items) {
  if (!items || items.length === 0) return;
  ctxMenu.innerHTML = "";
  items.forEach((it) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ctx-btn" + (it.danger ? " danger" : "");
    if (it.icon) {
      const ic = document.createElement("span");
      ic.className = "ctx-ico";
      ic.innerHTML = dockIcon(it.icon, "dk-svg-sm");
      const sp = document.createElement("span");
      sp.textContent = it.label;
      b.append(ic, sp);
    } else {
      b.textContent = it.label;
    }
    b.addEventListener("click", async () => {
      hideCtxMenu();
      await it.onClick?.();
    });
    ctxMenu.appendChild(b);
  });
  setAnimatedHidden(ctxMenu, false);
  const r = ctxMenu.getBoundingClientRect();
  ctxMenu.style.left = `${Math.max(8, Math.min(window.innerWidth - r.width - 8, x))}px`;
  ctxMenu.style.top = `${Math.max(8, y - r.height - 10)}px`;
  scheduleSyncRects();
}

function hideCtxMenu() {
  if (!ctxMenu.hidden && !ctxMenu.hasAttribute("data-closing")) {
    setAnimatedHidden(ctxMenu, true, () => updateDockVisibility());
  }
}

function hideDownloadsPop() {
  if (!downloadsPop.hidden && !downloadsPop.hasAttribute("data-closing")) {
    setAnimatedHidden(downloadsPop, true, () => updateDockVisibility());
  }
}

function buildDockSignature() {
  const pinsSig = pinnedApps.map((p) => `${p.name || ""}|${p.path || ""}|${p.target_path || ""}`).join(";");
  const winsSig = openWindows.map((w) => `${w.hwnd || ""}|${w.path || ""}|${w.app_name || ""}`).join(";");
  const recSig = recentClosed.map((r) => `${r.name || ""}|${r.path || ""}`).join(";");
  return `${pinsSig}#${winsSig}#${recSig}#${dockSettings.deckShowRecents !== false ? 1 : 0}`;
}

function renderDock(force = false) {
  const sig = buildDockSignature();
  if (!force && sig === lastDockSig) return;
  lastDockSig = sig;
  pinnedWrap.innerHTML = "";
  const matchedHwnds = new Set();

  pinnedApps.forEach((p, idx) => {
    const wins = findWinsForPin(p);
    wins.forEach((w) => matchedHwnds.add(w.hwnd));
    pinnedWrap.appendChild(buildDockButton({
      name: p.name,
      path: p.path,
      targetPath: p.target_path || p.path,
      wins,
      isPinned: true,
      pinIndex: idx
    }));
  });

  runningWrap.innerHTML = "";
  const grouped = new Map();
  openWindows.forEach((w) => {
    if (matchedHwnds.has(w.hwnd)) return;
    const k = normPath(w.path) || w.app_name;
    if (!grouped.has(k)) grouped.set(k, []);
    grouped.get(k).push(w);
  });
  grouped.forEach((wins) => {
    const first = wins[0];
    runningWrap.appendChild(buildDockButton({
      name: first.app_name,
      path: first.path,
      wins,
      isPinned: false
    }));
  });

  recentsWrap.innerHTML = "";
  if (dockSettings.deckShowRecents !== false && recentClosed.length > 0) {
    recentClosed.slice(0, 3).forEach((rc) => {
      const fakeWin = { path: rc.path, app_name: rc.name };
      if (pinnedApps.some((p) => windowMatchesPin(fakeWin, p)) || grouped.has(normPath(rc.path))) return;
      recentsWrap.appendChild(buildDockButton({
        name: `${rc.name} (Gần đây)`,
        path: rc.path,
        isRecent: true
      }));
    });
  }
  invalidateDockBaseCache();
  scheduleSyncRects();
}

async function refreshWindows() {
  const wins = await invoke("list_open_windows").catch(() => []);
  if (!Array.isArray(wins)) return;
  const nextMap = new Map();
  wins.forEach((w) => {
    if (w.path) nextMap.set(normPath(w.path), w.app_name || "App");
  });
  prevOpenMap.forEach((appName, p) => {
    if (!nextMap.has(p) && !pinnedApps.some((x) => windowMatchesPin({ path: p, app_name: appName }, x))) {
      recentClosed = [{ name: appName, path: p }, ...recentClosed.filter((x) => normPath(x.path) !== p)].slice(0, 5);
    }
  });
  prevOpenMap = nextMap;
  openWindows = wins;
  renderDock();
}

async function refreshTrashStatus() {
  const st = await invoke("get_recycle_bin_status").catch(() => null);
  const ico = document.getElementById("dockTrashIco");
  const badge = document.getElementById("dockTrashBadge");
  if (!st || !ico) return;
  ico.innerHTML = dockIcon(st.is_full ? "trash_full" : "trash");
  if (badge) {
    badge.hidden = !st.count;
    badge.textContent = String(st.count || 0);
  }
}

document.getElementById("btnDockGrid")?.addEventListener("click", () => {
  hideCtxMenu();
  hideDownloadsPop();
  invoke("toggle_overlay_window", { kind: "app_grid" }).catch(() => {});
});

document.getElementById("btnDockGrid")?.addEventListener("contextmenu", (e) => {
  e.preventDefault();
  e.stopPropagation();
  showCtxMenu(e.clientX, e.clientY, [
    { label: "Mở Lưới ứng dụng (App Grid)", onClick: () => invoke("toggle_overlay_window", { kind: "app_grid" }) },
    { icon: "sync", label: "Đồng bộ ghim từ Taskbar Windows", onClick: () => syncFromWindowsTaskbar() }
  ]);
});

dockBar?.addEventListener("contextmenu", (e) => {
  if (e.target.closest(".dock-item")) return;
  e.preventDefault();
  e.stopPropagation();
  showCtxMenu(e.clientX, e.clientY, [
    { icon: "sync", label: "Đồng bộ ghim từ Taskbar Windows", onClick: () => syncFromWindowsTaskbar() }
  ]);
});

document.getElementById("btnDockDownloads")?.addEventListener("click", async (e) => {
  e.stopPropagation();
  hideCtxMenu();
  if (!downloadsPop.hidden) {
    hideDownloadsPop();
    return;
  }
  const items = await invoke("get_downloads_latest", { limit: 12 }).catch(() => []);
  const listEl = document.getElementById("ddlList");
  listEl.innerHTML = "";
  if (!Array.isArray(items) || items.length === 0) {
    listEl.innerHTML = `<div style="padding:12px;text-align:center;font-size:11.5px;color:var(--fg-muted)">Thư mục Downloads trống.</div>`;
  } else {
    items.forEach((f) => {
      const row = document.createElement("div");
      row.className = "ddl-row";
      const ic = document.createElement("span");
      ic.className = "ddl-row-ico";
      ic.innerHTML = dockIcon(f.is_dir ? "folder" : "file", "dk-svg-sm");
      const nm = document.createElement("span");
      nm.className = "ddl-row-name";
      nm.textContent = f.name || "";
      row.append(ic, nm);
      row.addEventListener("click", () => {
        invoke("launch_shell_target", { path: f.path }).catch(() => {});
        hideDownloadsPop();
      });
      listEl.appendChild(row);
    });
  }
  const br = e.currentTarget.getBoundingClientRect();
  downloadsPop.style.left = `${Math.max(12, Math.min(window.innerWidth - 284, br.right - 274))}px`;
  downloadsPop.style.right = "auto";
  setAnimatedHidden(downloadsPop, false);
  scheduleSyncRects();
});

document.getElementById("btnDdlFolder")?.addEventListener("click", () => {
  invoke("run_system_action", { action: "open_downloads" }).catch(() => {});
  hideDownloadsPop();
});

document.getElementById("btnDockTrash")?.addEventListener("click", () => {
  invoke("run_system_action", { action: "open_recycle_bin" }).catch(() => {});
});

document.getElementById("btnDockTrash")?.addEventListener("contextmenu", (e) => {
  e.preventDefault();
  e.stopPropagation();
  showCtxMenu(e.clientX, e.clientY, [
    { label: "Mở Thùng rác", onClick: () => invoke("run_system_action", { action: "open_recycle_bin" }) },
    { label: "Dọn sạch Thùng rác", danger: true, onClick: async () => { await invoke("empty_recycle_bin").catch(() => {}); setTimeout(refreshTrashStatus, 400); } }
  ]);
});

// Hiệu ứng phóng đại biểu tượng theo khoảng cách con trỏ chuột (zero forced reflow via cached base centers)
dockBar?.addEventListener("mousemove", (e) => {
  if (dockSettings.deckMagnify === false || isReducedMotionPreferred()) return;
  const cache = getDockBaseCache();
  if (!cache || cache.items.length === 0) return;
  const { items, centers } = cache;
  for (let i = 0; i < items.length; i++) {
    const dist = Math.abs(e.clientX - centers[i]);
    const scale = dist < 110 ? 1 + 0.36 * Math.cos((dist / 110) * (Math.PI / 2)) : 1;
    items[i].style.setProperty("--mag", scale.toFixed(3));
  }
});

dockBar?.addEventListener("mouseenter", () => {
  clearTimeout(dockLeaveTimer);
  dockLeaveTimer = null;
  isMouseInsideBar = true;
  invalidateDockBaseCache();
  updateDockVisibility();
});

dockBar?.addEventListener("mouseleave", () => {
  isMouseInsideBar = false;
  invalidateDockBaseCache();
  dockBar.querySelectorAll(".dock-item").forEach((el) => el.style.setProperty("--mag", "1"));
  clearTimeout(dockLeaveTimer);
  dockLeaveTimer = setTimeout(() => {
    dockLeaveTimer = null;
    if (!isMouseInsideBar && !previewPop.matches(":hover")) {
      setAnimatedHidden(previewPop, true);
    }
    updateDockVisibility();
  }, 180);
});

previewPop?.addEventListener("mouseenter", () => {
  clearTimeout(dockLeaveTimer);
  dockLeaveTimer = null;
});

previewPop?.addEventListener("mouseleave", () => {
  clearTimeout(dockLeaveTimer);
  dockLeaveTimer = setTimeout(() => {
    dockLeaveTimer = null;
    if (!isMouseInsideBar && !previewPop.matches(":hover")) {
      setAnimatedHidden(previewPop, true);
    }
    updateDockVisibility();
  }, 140);
});

document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest("#dockCtxMenu")) hideCtxMenu();
  if (!e.target.closest("#dockDownloadsPop") && !e.target.closest("#btnDockDownloads")) hideDownloadsPop();
});

listen("island-dock-edge", (e) => {
  smartEdgeVisible = !!e?.payload;
  updateDockVisibility();
}).catch(() => {});

listen("island-hw", (e) => {
  const hw = e?.payload;
  if (!hw) return;
  const nextFs = Boolean(hw.fullscreen_hidden);
  if (nextFs !== fullscreenHidden) {
    fullscreenHidden = nextFs;
    syncDockTimers();
  }
}).catch(() => {});

listen("island-settings", (e) => {
  if (e?.payload?.settings) {
    Object.assign(dockSettings, e.payload.settings);
    applyThemeAndSizing();
    renderDock(true);
  }
}).catch(() => {});

listen("island-file-changed", async (e) => {
  if (e?.payload?.filename !== "settings.txt") return;
  try {
    const raw = await invoke("load_data_file", { filename: "settings.txt" });
    if (raw) {
      Object.assign(dockSettings, JSON.parse(raw));
      applyThemeAndSizing();
      renderDock(true);
    }
  } catch (_) {}
}).catch(() => {});

document.addEventListener("visibilitychange", () => syncDockTimers());
new ResizeObserver(() => {
  invalidateDockBaseCache();
  scheduleSyncRects();
}).observe(dockBar);
window.addEventListener("resize", () => {
  invalidateDockBaseCache();
  scheduleSyncRects();
});

(async () => {
  try {
    const raw = await invoke("load_data_file", { filename: "settings.txt" });
    if (raw) Object.assign(dockSettings, JSON.parse(raw));
  } catch (_) {}
  applyThemeAndSizing();
  await loadPins();
  await refreshWindows();
  await refreshTrashStatus();
  dockBootDone = true;
  syncDockTimers(true);
})();
