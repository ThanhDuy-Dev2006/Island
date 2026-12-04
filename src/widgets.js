const T = window.__TAURI__ || {};
const invoke = T.core?.invoke || (async () => null);
const listen = T.event?.listen || (async () => () => {});
const emit = T.event?.emit || (async () => {});

const params = new URLSearchParams(window.location.search);
const viewMode = params.get("view") || "widgets";

const widgetsStage = document.getElementById("widgetsStage");
const widgetsCanvas = document.getElementById("widgetsCanvas");
const widgetCtxMenu = document.getElementById("widgetCtxMenu");
const widgetGallery = document.getElementById("widgetGallery");
const widgetEditor = document.getElementById("widgetEditor");
const widgetToast = document.getElementById("widgetToast");
const sceneStage = document.getElementById("sceneStage");

// ============================================================
// BESPOKE CUSTOM SVG ICONS (ISLAND STYLE · ZERO EMOJI)
// ============================================================
const WID_ICONS = {
  clock: '<circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.14"/><polyline points="12 7 12 12 15.5 14"/>',
  digital: '<rect x="3" y="6" width="18" height="12" rx="3" fill="currentColor" fill-opacity="0.14"/><path d="M7.5 10v4"/><path d="M12 10v4"/><path d="M16.5 10v4"/>',
  world: '<circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.12"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2.5" fill="currentColor" fill-opacity="0.12"/><path d="M16 3v4"/><path d="M8 3v4"/><path d="M3 10h18"/><path d="M8 14h4"/>',
  month: '<rect x="3" y="4" width="18" height="17" rx="2.5" fill="currentColor" fill-opacity="0.12"/><path d="M16 2.5v3"/><path d="M8 2.5v3"/><path d="M3 9h18"/><circle cx="8" cy="13" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="13" r="1" fill="currentColor" stroke="none"/><circle cx="16" cy="13" r="1" fill="currentColor" stroke="none"/><circle cx="8" cy="17" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="17" r="1" fill="currentColor" stroke="none"/>',
  battery: '<rect x="2" y="7" width="17" height="10" rx="2.5" fill="currentColor" fill-opacity="0.12"/><path d="M22 10.5v3"/><rect x="5" y="10" width="9" height="4" rx="1" fill="currentColor" stroke="none"/>',
  battery_charging: '<rect x="2" y="7" width="17" height="10" rx="2.5" fill="currentColor" fill-opacity="0.14"/><path d="M22 10.5v3"/><path d="m11.5 9-2.5 3h3l-2.5 3"/>',
  system: '<rect x="4" y="4" width="16" height="16" rx="2.5" fill="currentColor" fill-opacity="0.12"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M1 9h3M1 15h3M20 9h3M20 15h3"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" fill="currentColor" fill-opacity="0.16"/>',
  trash: '<path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14" fill="currentColor" fill-opacity="0.12"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  gallery: '<rect x="3" y="3" width="8" height="8" rx="2" fill="currentColor" fill-opacity="0.16"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2" fill="currentColor" fill-opacity="0.16"/>',
  style: '<circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.12"/><path d="M12 3a9 9 0 0 0 0 18Z" fill="currentColor" fill-opacity="0.35"/>',
  size: '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>',
  tasks: '<rect x="3" y="4" width="18" height="16" rx="3" fill="currentColor" fill-opacity="0.12"/><path d="m8 11 2 2 4-4"/><path d="M8 16h8"/>',
  media: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3" fill="currentColor" fill-opacity="0.16"/><circle cx="18" cy="16" r="3" fill="currentColor" fill-opacity="0.16"/>',
  weather: '<circle cx="12" cy="10" r="3.5" fill="currentColor" fill-opacity="0.16"/><path d="M12 3v1.5M5.6 5.6l1.1 1.1M18.4 5.6l-1.1 1.1"/><path d="M7 19h10a3.5 3.5 0 0 0 .4-6.98A4.5 4.5 0 0 0 8.5 13a3 3 0 0 0-1.5 6Z" fill="currentColor" fill-opacity="0.14"/>',
  play: '<polygon points="7 4 19 12 7 20 7 4" fill="currentColor" stroke="none"/>',
  pause: '<rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/>',
  prev: '<polygon points="19 20 9 12 19 4 19 20" fill="currentColor" fill-opacity="0.16"/><line x1="5" y1="19" x2="5" y2="5"/>',
  next: '<polygon points="5 4 15 12 5 20 5 4" fill="currentColor" fill-opacity="0.16"/><line x1="19" y1="5" x2="19" y2="19"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  w_sun: '<circle cx="12" cy="12" r="4" fill="currentColor" fill-opacity="0.18"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/>',
  w_moon: '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" fill="currentColor" fill-opacity="0.16"/>',
  w_cloud_sun: '<path d="M12 2v2M4.93 4.93l1.41 1.41M20 12h2M19.07 4.93l-1.41 1.41"/><path d="M16 12a4 4 0 0 0-7.75-1.35"/><path d="M6 19h11a3.5 3.5 0 0 0 .4-6.98A4.5 4.5 0 0 0 8.5 13a3 3 0 0 0-2.5 6Z" fill="currentColor" fill-opacity="0.14"/>',
  w_cloud: '<path d="M6.5 19h11a4 4 0 0 0 .4-7.98A5 5 0 0 0 8 11.5a3.75 3.75 0 0 0-1.5 7.5Z" fill="currentColor" fill-opacity="0.16"/>',
  w_fog: '<path d="M4 10h16M6 14h12M4 18h16"/>',
  w_rain: '<path d="M6.5 16h11a3.5 3.5 0 0 0 .4-6.98A4.5 4.5 0 0 0 8.5 10a3 3 0 0 0-2 6Z" fill="currentColor" fill-opacity="0.14"/><path d="M9 19l-1 3M13 19l-1 3M17 19l-1 3"/>',
  w_snow: '<path d="M6.5 16h11a3.5 3.5 0 0 0 .4-6.98A4.5 4.5 0 0 0 8.5 10a3 3 0 0 0-2 6Z" fill="currentColor" fill-opacity="0.14"/><circle cx="9" cy="20" r="1" fill="currentColor" stroke="none"/><circle cx="13" cy="21" r="1" fill="currentColor" stroke="none"/><circle cx="17" cy="20" r="1" fill="currentColor" stroke="none"/>',
  w_storm: '<path d="M6.5 15.5h11a3.5 3.5 0 0 0 .4-6.98A4.5 4.5 0 0 0 8.5 9.5a3 3 0 0 0-2 6Z" fill="currentColor" fill-opacity="0.14"/><polyline points="13 15.5 10.5 19.5 13.5 19.5 11.5 22.5"/>'
};

function widIcon(name, cls = "dw-svg") {
  const body = WID_ICONS[name] || WID_ICONS.gallery;
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}

const WIDGET_TYPES = [
  { type: "clock", color: "#0a84ff", title: "Đồng hồ Kim", desc: "Mặt đồng hồ kim mượt theo giây" },
  { type: "digital", color: "#6366f1", title: "Đồng hồ Số", desc: "Giờ lớn tabular & thứ ngày Việt" },
  { type: "world", color: "#14b8a6", title: "Giờ Thế Giới", desc: "Tùy chỉnh 3 múi giờ quốc tế" },
  { type: "calendar", color: "#ec4899", title: "Lịch & Cuộc họp", desc: "Hiển thị sự kiện Windows Calendar" },
  { type: "month", color: "#f97316", title: "Lịch Tháng", desc: "Bảng ngày cả tháng hiện tại" },
  { type: "battery", color: "#10b981", title: "Pin Hệ Thống", desc: "Phần trăm pin & trạng thái sạc" },
  { type: "system", color: "#38bdf8", title: "Hiệu năng Hệ thống", desc: "CPU, RAM và tốc độ mạng" },
  { type: "tasks", color: "#22c55e", title: "Việc hôm nay", desc: "Xem & tick nhanh việc cần làm / Google Tasks" },
  { type: "media", color: "#ec4899", title: "Nhạc đang phát", desc: "Điều khiển & xem bài hát trên nền" },
  { type: "weather", color: "#0ea5e9", title: "Thời tiết Live", desc: "Nhiệt độ & điều kiện hiện tại" }
];

const WORLD_CITIES = [
  { tz: "Asia/Ho_Chi_Minh", iso: "VN", name: "Hà Nội" },
  { tz: "Asia/Tokyo", iso: "JP", name: "Tokyo" },
  { tz: "Europe/London", iso: "UK", name: "London" },
  { tz: "America/New_York", iso: "US", name: "New York" },
  { tz: "Asia/Seoul", iso: "KR", name: "Seoul" },
  { tz: "Asia/Singapore", iso: "SG", name: "Singapore" },
  { tz: "Australia/Sydney", iso: "AU", name: "Sydney" },
  { tz: "Europe/Paris", iso: "FR", name: "Paris" }
];

let widSettings = {
  colorMode: "dark",
  accentColor: "auto",
  widgetsStyle: "original",
  widgetsTopmost: false
};

let placedWidgets = [];
let hwSnapshot = { cpu_pct: 0, ram_pct: 0, net_down_kbps: 0, battery_pct: 100, is_charging: false };
let calendarEvents = [];
let widgetTodos = [];
let widgetMedia = null;
let widgetWeather = null;
let mediaPollTimer = null;
let lastWidgetSongKey = null;
let lastWidgetMediaSig = "";
let rectsRaf = null;
let sceneWindows = [];
let editingWidgetId = null;
let lastDeleted = null;
let undoToastTimer = null;
let lastTickMinKey = "";
let lastTickDayKey = "";
let lastSysSig = "";
let lastBatSig = "";

function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getWidgetMeta(type) {
  return WIDGET_TYPES.find((t) => t.type === type) || WIDGET_TYPES[0];
}

function normalizeWidget(raw, fallbackIdx = 0) {
  const validType = WIDGET_TYPES.some((t) => t.type === raw?.type) ? raw.type : "system";
  const validSize = ["sm", "md", "lg"].includes(raw?.size) ? raw.size : "md";
  const validStyle = ["inherit", "original", "crystal", "obsidian"].includes(raw?.style) ? raw.style : "inherit";
  const op = Number(raw?.opacity);
  return {
    id: String(raw?.id || `w_${Date.now()}_${fallbackIdx}`),
    type: validType,
    x: Number.isFinite(Number(raw?.x)) ? Number(raw.x) : 32,
    y: Number.isFinite(Number(raw?.y)) ? Number(raw.y) : 48,
    size: validSize,
    style: validStyle,
    opacity: Number.isFinite(op) ? Math.max(45, Math.min(100, op)) : 100,
    title: typeof raw?.title === "string" ? raw.title : "",
    opts: (raw?.opts && typeof raw.opts === "object") ? { ...raw.opts } : {}
  };
}

function applyThemeTokens() {
  const prefDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  const mode = widSettings.colorMode === "auto" ? (prefDark ? "dark" : "light") : (widSettings.colorMode || "dark");
  document.documentElement.dataset.themeMode = mode;
  document.documentElement.dataset.accent = widSettings.accentColor || "auto";
}

function scheduleSyncRects() {
  if (rectsRaf) return;
  rectsRaf = requestAnimationFrame(() => {
    rectsRaf = null;
    if (viewMode === "scene") {
      const r = sceneStage?.getBoundingClientRect();
      const rects = r && r.width > 2 ? [[r.left, r.top, r.right, r.bottom]] : [];
      invoke("set_shell_interactive_rects", { label: "scene_strip", rects, topmost: true }).catch(() => {});
      return;
    }
    const rects = [];
    document.querySelectorAll(".widget-card").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width > 2 && r.height > 2) rects.push([r.left, r.top, r.right, r.bottom]);
    });
    [widgetGallery, widgetEditor, widgetCtxMenu, widgetToast].forEach((el) => {
      if (el && !el.hidden) {
        const r = el.getBoundingClientRect();
        if (r.width > 2 && r.height > 2) rects.push([r.left, r.top, r.right, r.bottom]);
      }
    });
    const modalOpen = !widgetGallery.hidden || !widgetEditor.hidden || !widgetCtxMenu.hidden;
    invoke("set_shell_interactive_rects", {
      label: "desktop_widgets",
      rects,
      topmost: !!widSettings.widgetsTopmost || modalOpen
    }).catch(() => {});
  });
}

// ============================================================
// DESKTOP WIDGETS DATA & ACTIONS
// ============================================================
async function loadWidgetsData() {
  try {
    const raw = await invoke("load_data_file", { filename: "desktop_widgets.txt" });
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        placedWidgets = arr.map((item, idx) => normalizeWidget(item, idx));
        return;
      }
    }
  } catch (_) {}
  placedWidgets = [
    normalizeWidget({ id: "w_clock", type: "clock", x: 32, y: 48 }, 0),
    normalizeWidget({ id: "w_sys", type: "system", x: 32, y: 240 }, 1)
  ];
  saveWidgetsData();
}

async function saveWidgetsData() {
  await invoke("save_data_file", {
    filename: "desktop_widgets.txt",
    content: JSON.stringify(placedWidgets, null, 2)
  }).catch(() => {});
}

async function fetchAgenda() {
  const d = new Date();
  const res = await invoke("get_calendar_agenda", {
    year: d.getFullYear(),
    month: d.getMonth() + 1,
    day: d.getDate()
  }).catch(() => null);
  calendarEvents = Array.isArray(res?.events) ? res.events : [];
  if (viewMode === "widgets" && widgetsCanvas && widgetsCanvas.children.length > 0) {
    updateWidgetsTick("agenda");
  }
}

async function fetchWidgetTodos() {
  try {
    const raw = await invoke("load_data_file", { filename: "todo.txt" });
    const parsed = raw ? JSON.parse(raw) : [];
    widgetTodos = Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    widgetTodos = [];
  }
  if (viewMode === "widgets" && widgetsCanvas && widgetsCanvas.children.length > 0) {
    updateWidgetsTick("tasks");
  }
}

async function fetchWidgetWeather() {
  try {
    const raw = await invoke("load_data_file", { filename: "weather.txt" });
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === "object") widgetWeather = parsed;
  } catch (_) {}
  if (viewMode === "widgets" && widgetsCanvas && widgetsCanvas.children.length > 0) {
    updateWidgetsTick("weather");
  }
}

async function fetchWidgetMedia() {
  if (viewMode !== "widgets" || document.hidden) return;
  if (!placedWidgets.some((w) => w.type === "media")) return;
  const res = await invoke("get_system_media", { knownSongKey: lastWidgetSongKey }).catch(() => null);
  if (res) {
    if (res.has_session) lastWidgetSongKey = `${res.title}|${res.artist}`;
    else lastWidgetSongKey = null;
    if (res.has_session && !res.thumbnail_b64 && widgetMedia?.has_session && widgetMedia.title === res.title && widgetMedia.artist === res.artist && widgetMedia.thumbnail_b64) {
      res.thumbnail_b64 = widgetMedia.thumbnail_b64;
    }
    widgetMedia = res;
  }
  const sig = widgetMedia
    ? `${widgetMedia.has_session ? 1 : 0}|${widgetMedia.playing ? 1 : 0}|${widgetMedia.title || ""}|${widgetMedia.artist || ""}|${widgetMedia.thumbnail_b64 ? 1 : 0}`
    : "none";
  if (sig !== lastWidgetMediaSig) {
    lastWidgetMediaSig = sig;
    if (widgetsCanvas && widgetsCanvas.children.length > 0) {
      updateWidgetsTick("media");
    }
  }
}

function syncMediaPolling() {
  const shouldPoll = viewMode === "widgets" && !document.hidden && placedWidgets.some((w) => w.type === "media");
  if (shouldPoll) {
    if (!mediaPollTimer) {
      fetchWidgetMedia();
      mediaPollTimer = setInterval(fetchWidgetMedia, 2500);
    }
  } else if (mediaPollTimer) {
    clearInterval(mediaPollTimer);
    mediaPollTimer = null;
  }
}

function decodeWidgetWeather(code, isDay = 1) {
  const c = Number(code) || 0;
  const day = isDay !== 0;
  if (c === 0) return { icon: day ? "w_sun" : "w_moon", desc: day ? "Trời quang" : "Đêm quang" };
  if (c === 1) return { icon: day ? "w_cloud_sun" : "w_moon", desc: day ? "Ít mây" : "Đêm ít mây" };
  if (c === 2) return { icon: "w_cloud_sun", desc: "Có mây rải rác" };
  if (c === 3) return { icon: "w_cloud", desc: "Nhiều mây" };
  if (c === 45 || c === 48) return { icon: "w_fog", desc: "Sương mù" };
  if (c >= 51 && c <= 57) return { icon: "w_rain", desc: "Mưa phùn" };
  if (c === 61 || c === 80) return { icon: "w_rain", desc: "Mưa rào nhẹ" };
  if (c === 63 || c === 81) return { icon: "w_rain", desc: "Mưa vừa" };
  if (c === 65 || c === 82) return { icon: "w_rain", desc: "Mưa to" };
  if (c >= 71 && c <= 77) return { icon: "w_snow", desc: "Tuyết rơi" };
  if (c >= 95) return { icon: "w_storm", desc: "Dông bão" };
  return { icon: day ? "w_cloud_sun" : "w_moon", desc: "Ổn định" };
}

function showUndoToast(msg) {
  const msgEl = document.getElementById("widgetToastMsg");
  if (!widgetToast || !msgEl) return;
  msgEl.textContent = msg;
  widgetToast.hidden = false;
  clearTimeout(undoToastTimer);
  undoToastTimer = setTimeout(() => {
    widgetToast.hidden = true;
    lastDeleted = null;
    scheduleSyncRects();
  }, 4500);
  scheduleSyncRects();
}

function deleteWidgetById(wid) {
  const idx = placedWidgets.findIndex((x) => x.id === wid);
  if (idx < 0) return;
  const removed = placedWidgets.splice(idx, 1)[0];
  lastDeleted = { widget: removed, index: idx };
  if (editingWidgetId === wid) closeWidgetEditor();
  saveWidgetsData();
  renderWidgets();
  if (!widgetGallery.hidden) renderGallery();
  showUndoToast(`Đã xóa "${removed.title || getWidgetMeta(removed.type).title}"`);
}

function buildSvgAnalogClock(now, showSec) {
  const sec = now.getSeconds();
  const min = now.getMinutes() + sec / 60;
  const hr = (now.getHours() % 12) + min / 60;
  const hrDeg = hr * 30;
  const minDeg = min * 6;
  const secDeg = sec * 6;

  let ticks = "";
  for (let i = 0; i < 12; i++) {
    const major = i % 3 === 0;
    const len = major ? 7 : 3.5;
    ticks += `<line x1="60" y1="8" x2="60" y2="${8 + len}" stroke="${major ? "var(--fg)" : "var(--fg-muted)"}" stroke-width="${major ? "2" : "1.2"}" stroke-linecap="round" opacity="${major ? "0.88" : "0.45"}" transform="rotate(${i * 30} 60 60)"/>`;
  }

  return `
    <svg class="wc-analog-svg" viewBox="0 0 120 120" aria-hidden="true">
      <circle cx="60" cy="60" r="55" fill="rgba(0,0,0,0.22)" stroke="var(--glass-border)" stroke-width="1.5"/>
      <circle cx="60" cy="60" r="46" fill="none" stroke="rgba(var(--accent-rgb), 0.14)" stroke-width="1"/>
      ${ticks}
      <line x1="60" y1="60" x2="60" y2="30" stroke="var(--fg)" stroke-width="3.2" stroke-linecap="round" transform="rotate(${hrDeg.toFixed(1)} 60 60)"/>
      <line x1="60" y1="60" x2="60" y2="19" stroke="var(--fg)" stroke-width="2.2" stroke-linecap="round" opacity="0.92" transform="rotate(${minDeg.toFixed(1)} 60 60)"/>
      ${showSec ? `<line x1="60" y1="68" x2="60" y2="15" stroke="var(--accent)" stroke-width="1.5" stroke-linecap="round" transform="rotate(${secDeg.toFixed(1)} 60 60)"/>` : ""}
      <circle cx="60" cy="60" r="3.6" fill="var(--accent)"/>
      <circle cx="60" cy="60" r="1.4" fill="#fff"/>
    </svg>
  `;
}

function buildWidgetInnerHtml(w) {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  const DAYS = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
  const meta = getWidgetMeta(w.type);
  const customTitle = (w.title || "").trim();
  const opts = w.opts || {};

  const hdr = (defaultLabel, rightMeta = "", iconKey = w.type) => `
    <div class="wc-hdr">
      <span class="wc-hdr-title">
        <span class="wc-hdr-ico">${widIcon(iconKey, "dw-svg-sm")}</span>
        <span>${escapeHtml(customTitle || defaultLabel)}</span>
      </span>
      ${rightMeta ? `<span class="wc-hdr-meta">${escapeHtml(rightMeta)}</span>` : ""}
    </div>
  `;

  if (w.type === "clock") {
    const showSec = opts.showSeconds !== false;
    return `
      ${hdr("ĐỒNG HỒ", DAYS[now.getDay()])}
      <div class="wc-analog-wrap">${buildSvgAnalogClock(now, showSec)}</div>
      <div class="wc-clock-foot">
        <span class="tabular">${pad(now.getHours())}:${pad(now.getMinutes())}${showSec ? `:${pad(now.getSeconds())}` : ""}</span>
        <span>${now.getDate()}/${now.getMonth() + 1}</span>
      </div>
    `;
  }

  if (w.type === "digital") {
    const use12 = !!opts.hour12;
    const showSec = !!opts.showSeconds;
    const rawHr = now.getHours();
    const dispHr = use12 ? (rawHr % 12 || 12) : rawHr;
    const ampm = use12 ? `<span class="wc-big-ampm">${rawHr >= 12 ? "PM" : "AM"}</span>` : "";
    const secHtml = showSec ? `<span class="wc-big-sec">:${pad(now.getSeconds())}</span>` : "";
    return `
      ${hdr("GIỜ HIỆN TẠI")}
      <div class="wc-big-time tabular">${pad(dispHr)}:${pad(now.getMinutes())}${secHtml}${ampm}</div>
      <div class="wc-sub">${DAYS[now.getDay()]}, ${now.getDate()}/${now.getMonth() + 1}/${now.getFullYear()}</div>
    `;
  }

  if (w.type === "world") {
    const tzs = Array.isArray(opts.cities) && opts.cities.length === 3
      ? opts.cities
      : ["Asia/Ho_Chi_Minh", "Asia/Tokyo", "Europe/London"];
    const fmt = (tz) => new Intl.DateTimeFormat("vi-VN", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: false }).format(now);
    const rowsHtml = tzs.map((tz) => {
      const c = WORLD_CITIES.find((x) => x.tz === tz) || WORLD_CITIES[0];
      return `
        <div class="wc-row">
          <span class="wc-world-left"><span class="wc-iso-pill">${escapeHtml(c.iso)}</span><span>${escapeHtml(c.name)}</span></span>
          <b class="tabular">${fmt(c.tz)}</b>
        </div>
      `;
    }).join("");
    return `
      ${hdr("GIỜ THẾ GIỚI")}
      <div class="wc-rows">${rowsHtml}</div>
    `;
  }

  if (w.type === "calendar") {
    const evs = calendarEvents.slice(0, 3);
    const evHtml = evs.length > 0
      ? evs.map((ev) => {
          const t = ev.all_day ? "Cả ngày" : `${pad(Math.floor(ev.start_minute / 60))}:${pad(ev.start_minute % 60)}`;
          return `<div class="wc-ev-row"><span class="wc-ev-title">${escapeHtml(ev.title)}</span><b class="tabular">${t}</b></div>`;
        }).join("")
      : `<div class="wc-sub">Không có lịch hẹn nào hôm nay.</div>`;
    return `
      ${hdr("LỊCH HÔM NAY", `${now.getDate()}/${now.getMonth() + 1}`)}
      <div class="wc-rows">${evHtml}</div>
    `;
  }

  if (w.type === "month") {
    const first = new Date(now.getFullYear(), now.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const daysInMon = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const wds = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
    let cells = wds.map((d) => `<span class="wd">${d}</span>`).join("");
    for (let i = 0; i < offset; i++) cells += `<span class="dy dim"></span>`;
    for (let d = 1; d <= daysInMon; d++) {
      const col = (offset + d - 1) % 7;
      const isToday = d === now.getDate();
      const cls = `dy${isToday ? " today" : (col >= 5 ? " wknd" : "")}`;
      cells += `<span class="${cls}">${d}</span>`;
    }
    return `
      ${hdr(`THÁNG ${now.getMonth() + 1}`, `${now.getFullYear()}`)}
      <div class="wc-cal-grid">${cells}</div>
    `;
  }

  if (w.type === "battery") {
    const pct = hwSnapshot.battery_pct <= 100 ? hwSnapshot.battery_pct : 100;
    const barCls = pct <= 20 ? "bat-low" : (pct <= 50 ? "bat-mid" : "bat-ok");
    return `
      ${hdr("PIN HỆ THỐNG", hwSnapshot.is_charging ? "Đang sạc" : "Pin", hwSnapshot.is_charging ? "battery_charging" : "battery")}
      <div class="wc-big-time tabular">${pct}%</div>
      <div class="wc-bar ${barCls}"><i style="width:${pct}%"></i></div>
    `;
  }

  if (w.type === "tasks") {
    const maxItems = w.size === "lg" ? 8 : (w.size === "sm" ? 4 : 6);
    const pendingCount = widgetTodos.filter((t) => !t?.done).length;
    const slice = widgetTodos.slice(0, maxItems);
    const rowsHtml = slice.length > 0
      ? slice.map((t, idx) => `
          <button type="button" class="wc-task-row${t?.done ? " done" : ""}" data-todo-idx="${idx}" title="${escapeHtml(t?.text || "")}">
            <span class="wc-task-chk">${t?.done ? widIcon("check", "dw-svg-sm") : ""}</span>
            <span class="wc-task-txt">${escapeHtml(t?.text || "")}</span>
          </button>
        `).join("")
      : `<div class="wc-sub">Chưa có việc cần làm.</div>`;
    return `
      ${hdr("VIỆC HÔM NAY", `${pendingCount} việc`)}
      <div class="wc-tasks-list">${rowsHtml}</div>
    `;
  }

  if (w.type === "media") {
    const hasSession = !!(widgetMedia && widgetMedia.has_session);
    const artHtml = hasSession && widgetMedia.thumbnail_b64
      ? `<img src="${widgetMedia.thumbnail_b64}" alt="" />`
      : widIcon("media");
    const songTitle = hasSession ? (widgetMedia.title || "Không rõ bài hát") : "Chưa có nhạc";
    const songArtist = hasSession ? (widgetMedia.artist || widgetMedia.source_app || "Windows Media") : "Đang chờ phát nhạc";
    const playIcon = hasSession && widgetMedia.playing ? "pause" : "play";
    return `
      ${hdr("NHẠC ĐANG PHÁT", hasSession && widgetMedia.playing ? "Đang phát" : "Tạm dừng")}
      <div class="wc-media">
        <div class="wc-media-top">
          <div class="wc-media-art">${artHtml}</div>
          <div class="wc-media-meta">
            <div class="wc-media-title">${escapeHtml(songTitle)}</div>
            <div class="wc-media-artist">${escapeHtml(songArtist)}</div>
          </div>
        </div>
        <div class="wc-media-ctrls">
          <button type="button" class="wc-media-btn" data-media-act="prev" title="Bài trước" aria-label="Bài trước">${widIcon("prev", "dw-svg-sm")}</button>
          <button type="button" class="wc-media-btn play" data-media-act="play_pause" title="Phát / Tạm dừng" aria-label="Phát hoặc tạm dừng">${widIcon(playIcon, "dw-svg-sm")}</button>
          <button type="button" class="wc-media-btn" data-media-act="next" title="Bài tiếp" aria-label="Bài tiếp">${widIcon("next", "dw-svg-sm")}</button>
        </div>
      </div>
    `;
  }

  if (w.type === "weather") {
    const wd = widgetWeather || {};
    const isF = widSettings.weatherUnit === "F";
    const toDisp = (c) => {
      const n = Number(c);
      const valC = Number.isFinite(n) ? n : 28;
      return isF ? Math.round((valC * 9) / 5 + 32) : Math.round(valC);
    };
    const wInfo = decodeWidgetWeather(wd.wmoCode, wd.isDay);
    const city = wd.city || "Chưa định vị";
    const hum = Number.isFinite(Number(wd.humidity)) ? Math.round(Number(wd.humidity)) : 68;
    return `
      ${hdr("THỜI TIẾT", city)}
      <div class="wc-weather-top">
        <div>
          <div class="wc-weather-temp tabular">${toDisp(wd.tempC)}°${isF ? "F" : "C"}</div>
          <div class="wc-weather-cond">${escapeHtml(wInfo.desc)}</div>
        </div>
        <span class="wc-weather-ico">${widIcon(wInfo.icon)}</span>
      </div>
      <div class="wc-weather-foot tabular">
        <span>C ${toDisp(wd.highC ?? 31)}° · T ${toDisp(wd.lowC ?? 24)}°</span>
        <span>Độ ẩm ${hum}%</span>
      </div>
    `;
  }

  // system default
  const showCpu = opts.showCpu !== false;
  const showRam = opts.showRam !== false;
  const showNet = opts.showNet !== false;
  const dl = hwSnapshot.net_down_kbps >= 1024
    ? `${(hwSnapshot.net_down_kbps / 1024).toFixed(1)} MB/s`
    : `${hwSnapshot.net_down_kbps || 0} KB/s`;
  return `
    ${hdr(meta.title.toUpperCase())}
    <div class="wc-rows">
      ${showCpu ? `<div><div class="wc-row"><span>CPU</span><b class="tabular">${hwSnapshot.cpu_pct || 0}%</b></div><div class="wc-bar"><i style="width:${hwSnapshot.cpu_pct || 0}%"></i></div></div>` : ""}
      ${showRam ? `<div><div class="wc-row"><span>RAM</span><b class="tabular">${hwSnapshot.ram_pct || 0}%</b></div><div class="wc-bar"><i style="width:${hwSnapshot.ram_pct || 0}%"></i></div></div>` : ""}
      ${showNet ? `<div class="wc-row"><span>Mạng tải</span><b class="tabular">${dl}</b></div>` : ""}
    </div>
  `;
}

function resolveCardStyleClass(w) {
  const effective = (!w.style || w.style === "inherit") ? (widSettings.widgetsStyle || "original") : w.style;
  if (effective === "crystal") return "style-crystal";
  if (effective === "obsidian") return "style-obsidian";
  return "";
}

function renderWidgets() {
  if (!widgetsCanvas) return;
  widgetsCanvas.innerHTML = "";
  lastTickMinKey = "";
  lastTickDayKey = "";
  lastSysSig = "";
  lastBatSig = "";

  placedWidgets.forEach((w, idx) => {
    const meta = getWidgetMeta(w.type);
    const card = document.createElement("div");
    const sizeCls = `size-${w.size || "md"}`;
    const styleCls = resolveCardStyleClass(w);
    card.className = `widget-card glass-surface ${sizeCls} ${styleCls}`.trim();
    card.dataset.wid = w.id;
    const alpha = Math.max(0.45, Math.min(1, (w.opacity ?? 100) / 100)).toFixed(2);
    card.style.setProperty("--wc-alpha", alpha);

    const cardW = w.size === "lg" ? 276 : (w.size === "sm" ? 208 : 236);
    card.style.left = `${Math.max(8, Math.min(window.innerWidth - cardW, w.x || 32))}px`;
    card.style.top = `${Math.max(36, Math.min(window.innerHeight - 150, w.y || 48))}px`;

    const actions = document.createElement("div");
    actions.className = "wc-actions";
    actions.innerHTML = `
      <button type="button" class="wc-act-btn js-edit" title="Chỉnh sửa ${escapeHtml(w.title || meta.title)}" aria-label="Chỉnh sửa ${escapeHtml(w.title || meta.title)}">${widIcon("edit", "dw-svg-sm")}</button>
      <button type="button" class="wc-act-btn js-del" title="Xóa ${escapeHtml(w.title || meta.title)}" aria-label="Xóa ${escapeHtml(w.title || meta.title)}">${widIcon("trash", "dw-svg-sm")}</button>
    `;
    actions.addEventListener("pointerdown", (e) => e.stopPropagation());
    actions.querySelector(".js-edit")?.addEventListener("click", (e) => {
      e.stopPropagation();
      openWidgetEditor(w.id);
    });
    actions.querySelector(".js-del")?.addEventListener("click", (e) => {
      e.stopPropagation();
      deleteWidgetById(w.id);
    });

    const body = document.createElement("div");
    body.className = "wc-body";
    body.innerHTML = buildWidgetInnerHtml(w);
    body.addEventListener("click", async (e) => {
      const taskBtn = e.target.closest(".wc-task-row");
      if (taskBtn) {
        e.stopPropagation();
        const tidx = Number(taskBtn.dataset.todoIdx);
        if (Number.isInteger(tidx) && widgetTodos[tidx]) {
          widgetTodos[tidx].done = !widgetTodos[tidx].done;
          widgetTodos[tidx].local_dirty = true;
          updateWidgetsTick("tasks");
          await invoke("save_data_file", {
            filename: "todo.txt",
            content: JSON.stringify(widgetTodos, null, 2)
          }).catch(() => {});
          await emit("island-settings-action", { action: "google_tasks_sync" }).catch(() => {});
        }
        return;
      }
      const mediaBtn = e.target.closest(".wc-media-btn");
      if (mediaBtn) {
        e.stopPropagation();
        const act = mediaBtn.dataset.mediaAct;
        if (act) {
          await invoke("media_control", { action: act, positionSecs: null }).catch(() => {});
          setTimeout(fetchWidgetMedia, 220);
        }
      }
    });
    card.append(actions, body);

    let dragging = false;
    let startX = 0;
    let startY = 0;
    let origX = 0;
    let origY = 0;

    card.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || e.target.closest(".wc-actions, .wc-task-row, .wc-media-btn")) return;
      dragging = true;
      card.classList.add("dragging");
      card.setPointerCapture(e.pointerId);
      startX = e.clientX;
      startY = e.clientY;
      origX = parseFloat(card.style.left) || 0;
      origY = parseFloat(card.style.top) || 0;
    });

    card.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const cw = card.offsetWidth || cardW;
      const ch = card.offsetHeight || 130;
      const nx = Math.max(8, Math.min(window.innerWidth - cw - 8, origX + (e.clientX - startX)));
      const ny = Math.max(36, Math.min(window.innerHeight - ch - 8, origY + (e.clientY - startY)));
      card.style.left = `${nx}px`;
      card.style.top = `${ny}px`;
    });

    card.addEventListener("pointerup", (e) => {
      if (!dragging) return;
      dragging = false;
      card.classList.remove("dragging");
      try { card.releasePointerCapture(e.pointerId); } catch (_) {}
      const cw = card.offsetWidth || cardW;
      const ch = card.offsetHeight || 130;
      const snapX = Math.round((parseFloat(card.style.left) || 0) / 16) * 16;
      const snapY = Math.round((parseFloat(card.style.top) || 0) / 16) * 16;
      w.x = Math.max(16, Math.min(window.innerWidth - cw - 8, snapX));
      w.y = Math.max(32, Math.min(window.innerHeight - ch - 8, snapY));
      card.style.left = `${w.x}px`;
      card.style.top = `${w.y}px`;
      saveWidgetsData();
      scheduleSyncRects();
    });

    card.addEventListener("contextmenu", (e) => {
      e.preventDefault();
      e.stopPropagation();
      showWidgetCtxMenu(e.clientX, e.clientY, idx);
    });

    widgetsCanvas.appendChild(card);
  });
  syncMediaPolling();
  scheduleSyncRects();
}

function updateWidgetsTick(reason = "timer") {
  const now = new Date();
  const minKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}-${now.getHours()}-${now.getMinutes()}`;
  const dayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
  const minChanged = minKey !== lastTickMinKey;
  const dayChanged = dayKey !== lastTickDayKey;
  const sysSig = `${hwSnapshot.cpu_pct}|${hwSnapshot.ram_pct}|${hwSnapshot.net_down_kbps}`;
  const batSig = `${hwSnapshot.battery_pct}|${hwSnapshot.is_charging ? 1 : 0}`;

  document.querySelectorAll(".widget-card").forEach((card) => {
    if (card.classList.contains("dragging")) return;
    const w = placedWidgets.find((x) => x.id === card.dataset.wid);
    const body = card.querySelector(".wc-body");
    if (!w || !body) return;

    let shouldUpdate = false;
    if (reason === "hw") {
      if (w.type === "system") shouldUpdate = sysSig !== lastSysSig;
      else if (w.type === "battery") shouldUpdate = batSig !== lastBatSig;
    } else if (reason === "agenda") {
      shouldUpdate = w.type === "calendar";
    } else if (reason === "tasks") {
      shouldUpdate = w.type === "tasks";
    } else if (reason === "media") {
      shouldUpdate = w.type === "media";
    } else if (reason === "weather") {
      shouldUpdate = w.type === "weather";
    } else {
      if (w.type === "clock") shouldUpdate = (w.opts?.showSeconds !== false) || minChanged;
      else if (w.type === "digital") shouldUpdate = !!w.opts?.showSeconds || minChanged;
      else if (w.type === "world") shouldUpdate = minChanged;
      else if (w.type === "month" || w.type === "calendar") shouldUpdate = dayChanged;
      else shouldUpdate = false;
    }

    if (shouldUpdate) body.innerHTML = buildWidgetInnerHtml(w);
  });

  if (reason === "timer") {
    lastTickMinKey = minKey;
    lastTickDayKey = dayKey;
  } else if (reason === "hw") {
    lastSysSig = sysSig;
    lastBatSig = batSig;
  }
}

function showWidgetCtxMenu(x, y, idx) {
  const w = placedWidgets[idx];
  if (!w) return;
  const sizeOrder = ["sm", "md", "lg"];
  const nextSize = sizeOrder[(sizeOrder.indexOf(w.size || "md") + 1) % sizeOrder.length];
  const nextSizeLbl = nextSize === "sm" ? "Nhỏ (S)" : (nextSize === "md" ? "Chuẩn (M)" : "Rộng (L)");

  widgetCtxMenu.innerHTML = "";
  const actions = [
    { label: "Chỉnh sửa Widget...", ico: "edit", fn: () => openWidgetEditor(w.id) },
    {
      label: `Đổi kích thước: ${nextSizeLbl}`,
      ico: "size",
      fn: () => {
        w.size = nextSize;
        saveWidgetsData();
        renderWidgets();
        if (!widgetGallery.hidden) renderGallery();
      }
    },
    {
      label: widSettings.widgetsStyle === "crystal" ? "Chuyển kiểu Original" : "Chuyển kiểu Crystal",
      ico: "style",
      fn: () => {
        widSettings.widgetsStyle = widSettings.widgetsStyle === "crystal" ? "original" : "crystal";
        renderWidgets();
      }
    },
    { label: "Mở Thư viện Widgets", ico: "gallery", fn: openGallery },
    {
      label: "Xóa Widget này",
      ico: "trash",
      danger: true,
      fn: () => deleteWidgetById(w.id)
    }
  ];
  actions.forEach((a) => {
    const b = document.createElement("button");
    b.type = "button";
    if (a.danger) b.className = "danger";
    b.innerHTML = `${widIcon(a.ico, "dw-svg-sm")}<span>${escapeHtml(a.label)}</span>`;
    b.addEventListener("click", () => {
      widgetCtxMenu.hidden = true;
      a.fn();
      scheduleSyncRects();
    });
    widgetCtxMenu.appendChild(b);
  });
  widgetCtxMenu.hidden = false;
  widgetCtxMenu.style.left = `${Math.max(8, Math.min(window.innerWidth - 210, x))}px`;
  widgetCtxMenu.style.top = `${Math.max(8, Math.min(window.innerHeight - 190, y))}px`;
  scheduleSyncRects();
}

// ============================================================
// PER-WIDGET EDITOR
// ============================================================
function closeWidgetEditor() {
  editingWidgetId = null;
  if (widgetEditor) widgetEditor.hidden = true;
  scheduleSyncRects();
}

function openWidgetEditor(wid) {
  const w = placedWidgets.find((x) => x.id === wid);
  if (!w || !widgetEditor) return;
  editingWidgetId = wid;
  const meta = getWidgetMeta(w.type);
  const titleEl = document.getElementById("wEdTitle");
  const bodyEl = document.getElementById("wEdBody");
  if (titleEl) titleEl.textContent = `Sửa: ${w.title || meta.title}`;
  if (!bodyEl) return;

  bodyEl.innerHTML = "";

  const commit = () => {
    saveWidgetsData();
    renderWidgets();
    if (!widgetGallery.hidden) renderGallery();
  };

  // 1. Tiêu đề tùy chỉnh
  const titleField = document.createElement("div");
  titleField.className = "dwe-field";
  titleField.innerHTML = `
    <label class="dwe-lbl" for="wEdCustomTitle">Tiêu đề hiển thị</label>
    <input type="text" class="dwe-input" id="wEdCustomTitle" placeholder="${escapeHtml(meta.title)}" value="${escapeHtml(w.title || "")}" maxlength="28" />
  `;
  titleField.querySelector("input")?.addEventListener("input", (e) => {
    w.title = e.target.value;
    if (titleEl) titleEl.textContent = `Sửa: ${w.title.trim() || meta.title}`;
    commit();
  });
  bodyEl.appendChild(titleField);

  // 2. Kích thước
  const sizeField = document.createElement("div");
  sizeField.className = "dwe-field";
  sizeField.innerHTML = `<span class="dwe-lbl">Kích thước thẻ</span>`;
  const sizeSeg = document.createElement("div");
  sizeSeg.className = "dwe-seg";
  [["sm", "Nhỏ (S)"], ["md", "Chuẩn (M)"], ["lg", "Rộng (L)"]].forEach(([val, lbl]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = lbl;
    b.className = (w.size || "md") === val ? "on" : "";
    b.addEventListener("click", () => {
      w.size = val;
      sizeSeg.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
      commit();
    });
    sizeSeg.appendChild(b);
  });
  sizeField.appendChild(sizeSeg);
  bodyEl.appendChild(sizeField);

  // 3. Phong cách thẻ
  const styleField = document.createElement("div");
  styleField.className = "dwe-field";
  styleField.innerHTML = `<span class="dwe-lbl">Phong cách kính</span>`;
  const styleSeg = document.createElement("div");
  styleSeg.className = "dwe-seg";
  [["inherit", "Chung"], ["original", "Original"], ["crystal", "Crystal"], ["obsidian", "Obsidian"]].forEach(([val, lbl]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = lbl;
    b.className = (w.style || "inherit") === val ? "on" : "";
    b.addEventListener("click", () => {
      w.style = val;
      styleSeg.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
      commit();
    });
    styleSeg.appendChild(b);
  });
  styleField.appendChild(styleSeg);
  bodyEl.appendChild(styleField);

  // 4. Độ mờ nền
  const opField = document.createElement("div");
  opField.className = "dwe-field";
  const curOp = w.opacity ?? 100;
  opField.innerHTML = `
    <span class="dwe-lbl"><span>Độ đậm nền</span><b class="tabular" id="wEdOpVal">${curOp}%</b></span>
    <input type="range" class="glass-slider" min="45" max="100" value="${curOp}" style="--val:${((curOp - 45) / 55) * 100}%" />
  `;
  const opSlider = opField.querySelector("input");
  const opVal = opField.querySelector("#wEdOpVal");
  opSlider?.addEventListener("input", (e) => {
    const v = Number(e.target.value) || 100;
    w.opacity = v;
    if (opVal) opVal.textContent = `${v}%`;
    opSlider.style.setProperty("--val", `${((v - 45) / 55) * 100}%`);
    commit();
  });
  bodyEl.appendChild(opField);

  // Helper cho toggle riêng từng loại widget
  const addToggle = (label, curVal, onChange) => {
    const row = document.createElement("div");
    row.className = "dwe-toggle-row";
    const lbl = document.createElement("span");
    lbl.textContent = label;
    const sw = document.createElement("button");
    sw.type = "button";
    sw.className = "dwe-sw" + (curVal ? " on" : "");
    sw.setAttribute("aria-pressed", curVal ? "true" : "false");
    sw.addEventListener("click", () => {
      const nxt = !sw.classList.contains("on");
      sw.classList.toggle("on", nxt);
      sw.setAttribute("aria-pressed", nxt ? "true" : "false");
      onChange(nxt);
      commit();
    });
    row.append(lbl, sw);
    bodyEl.appendChild(row);
  };

  if (w.type === "clock") {
    addToggle("Hiển thị kim giây", w.opts?.showSeconds !== false, (v) => { w.opts.showSeconds = v; });
  } else if (w.type === "digital") {
    addToggle("Hiển thị giây", !!w.opts?.showSeconds, (v) => { w.opts.showSeconds = v; });
    addToggle("Định dạng 12 giờ (AM/PM)", !!w.opts?.hour12, (v) => { w.opts.hour12 = v; });
  } else if (w.type === "world") {
    const curCities = Array.isArray(w.opts?.cities) && w.opts.cities.length === 3
      ? [...w.opts.cities]
      : ["Asia/Ho_Chi_Minh", "Asia/Tokyo", "Europe/London"];
    for (let i = 0; i < 3; i++) {
      const f = document.createElement("div");
      f.className = "dwe-field";
      f.innerHTML = `<span class="dwe-lbl">Thành phố ${i + 1}</span>`;
      const sel = document.createElement("select");
      sel.className = "dwe-select";
      WORLD_CITIES.forEach((c) => {
        const opt = document.createElement("option");
        opt.value = c.tz;
        opt.textContent = `${c.iso} · ${c.name}`;
        sel.appendChild(opt);
      });
      sel.value = curCities[i];
      sel.addEventListener("change", () => {
        curCities[i] = sel.value;
        w.opts.cities = [...curCities];
        commit();
      });
      f.appendChild(sel);
      bodyEl.appendChild(f);
    }
  } else if (w.type === "system") {
    addToggle("Hiển thị CPU", w.opts?.showCpu !== false, (v) => { w.opts.showCpu = v; });
    addToggle("Hiển thị RAM", w.opts?.showRam !== false, (v) => { w.opts.showRam = v; });
    addToggle("Hiển thị tốc độ Mạng", w.opts?.showNet !== false, (v) => { w.opts.showNet = v; });
  }

  widgetEditor.hidden = false;
  scheduleSyncRects();
}

document.getElementById("btnCloseEditor")?.addEventListener("click", closeWidgetEditor);
document.getElementById("btnEdDone")?.addEventListener("click", closeWidgetEditor);
document.getElementById("btnEdDelete")?.addEventListener("click", () => {
  if (editingWidgetId) deleteWidgetById(editingWidgetId);
});
document.getElementById("btnWidgetUndo")?.addEventListener("click", () => {
  if (!lastDeleted) return;
  const insertAt = Math.min(lastDeleted.index, placedWidgets.length);
  placedWidgets.splice(insertAt, 0, lastDeleted.widget);
  lastDeleted = null;
  clearTimeout(undoToastTimer);
  if (widgetToast) widgetToast.hidden = true;
  saveWidgetsData();
  renderWidgets();
  if (!widgetGallery.hidden) renderGallery();
});

// ============================================================
// GALLERY & ACTIVE MANAGEMENT
// ============================================================
function renderGallery() {
  const activeList = document.getElementById("widgetActiveList");
  const countEl = document.getElementById("dwgActiveCount");
  const clearBtn = document.getElementById("btnClearAllWidgets");
  const list = document.getElementById("widgetGalleryList");
  if (!list) return;

  if (countEl) countEl.textContent = String(placedWidgets.length);
  if (clearBtn) clearBtn.hidden = placedWidgets.length === 0;

  if (activeList) {
    activeList.innerHTML = "";
    if (placedWidgets.length === 0) {
      activeList.innerHTML = `<div class="dwg-sub" style="padding:4px 2px">Chưa có widget nào trên màn hình nền.</div>`;
    } else {
      placedWidgets.forEach((w) => {
        const meta = getWidgetMeta(w.type);
        const sizeBadge = (w.size || "md").toUpperCase();
        const row = document.createElement("div");
        row.className = "dwg-active-row";
        row.innerHTML = `
          <span class="wc-hdr-ico">${widIcon(w.type, "dw-svg-sm")}</span>
          <div class="dwg-active-meta">
            <div class="dwg-active-name">${escapeHtml(w.title || meta.title)}</div>
            <div class="dwg-active-sub">Cỡ ${sizeBadge} · ${w.style === "inherit" ? "Theo cài đặt" : w.style}</div>
          </div>
          <div class="dwg-active-acts">
            <button type="button" class="wc-act-btn js-g-edit" title="Chỉnh sửa" aria-label="Chỉnh sửa">${widIcon("edit", "dw-svg-sm")}</button>
            <button type="button" class="wc-act-btn js-del" title="Xóa" aria-label="Xóa">${widIcon("trash", "dw-svg-sm")}</button>
          </div>
        `;
        row.querySelector(".js-g-edit")?.addEventListener("click", () => openWidgetEditor(w.id));
        row.querySelector(".js-del")?.addEventListener("click", () => deleteWidgetById(w.id));
        activeList.appendChild(row);
      });
    }
  }

  list.innerHTML = "";
  WIDGET_TYPES.forEach((wt) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "dwg-item";
    btn.innerHTML = `
      <span class="dwg-item-badge" style="background:${wt.color}">${widIcon(wt.type)}</span>
      <div class="dwg-item-body">
        <div class="dwg-item-title">${wt.title}</div>
        <div class="dwg-item-desc">${wt.desc}</div>
      </div>
      <span class="dwg-item-plus">${widIcon("plus", "dw-svg-sm")}</span>
    `;
    btn.addEventListener("click", () => {
      const offset = (placedWidgets.length % 5) * 32;
      placedWidgets.push(normalizeWidget({
        id: `w_${Date.now()}_${Math.floor(Math.random() * 99)}`,
        type: wt.type,
        x: 48 + offset,
        y: 64 + offset
      }));
      saveWidgetsData();
      renderWidgets();
      renderGallery();
    });
    list.appendChild(btn);
  });
}

function openGallery() {
  renderGallery();
  widgetGallery.hidden = false;
  scheduleSyncRects();
}

document.getElementById("btnClearAllWidgets")?.addEventListener("click", () => {
  placedWidgets = [];
  closeWidgetEditor();
  saveWidgetsData();
  renderWidgets();
  renderGallery();
});

document.getElementById("btnCloseGallery")?.addEventListener("click", () => {
  widgetGallery.hidden = true;
  scheduleSyncRects();
});

document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest("#widgetCtxMenu") && !widgetCtxMenu.hidden) {
    widgetCtxMenu.hidden = true;
    scheduleSyncRects();
  }
});

// ============================================================
// SCENE WORKSPACE STRIP MODE (?view=scene)
// ============================================================
async function refreshSceneStrip() {
  const cardsEl = document.getElementById("sceneCards");
  if (!cardsEl) return;
  const wins = await invoke("list_open_windows").catch(() => []);
  if (!Array.isArray(wins)) return;
  sceneWindows = wins.slice(0, 7);
  cardsEl.innerHTML = "";
  sceneWindows.forEach((w) => {
    const card = document.createElement("div");
    card.className = "sc-card" + (w.is_foreground ? " fg" : "");
    card.title = `${w.title || w.app_name}\n• Bấm: Chuyển sang cửa sổ\n• Shift + Bấm: Gom cùng nhóm ứng dụng`;
    const thumb = document.createElement("div");
    thumb.className = "sc-thumb";
    thumb.textContent = w.app_name || "";
    const lbl = document.createElement("div");
    lbl.className = "sc-label";
    lbl.textContent = w.app_name || w.title || "App";
    card.append(thumb, lbl);

    invoke("capture_window_thumb", { hwnd: w.hwnd, maxW: 210 }).then((b64) => {
      if (b64) thumb.innerHTML = `<img src="${b64}" alt="" />`;
    }).catch(() => {});

    card.addEventListener("click", async (e) => {
      await invoke("scene_focus_window", { hwnd: w.hwnd, group: !!e.shiftKey }).catch(() => {});
      setTimeout(refreshSceneStrip, 180);
    });
    cardsEl.appendChild(card);
  });
  scheduleSyncRects();
}

document.getElementById("btnSceneTuck")?.addEventListener("click", async () => {
  await invoke("scene_tuck_all").catch(() => {});
  setTimeout(refreshSceneStrip, 180);
});
document.getElementById("btnSceneRestore")?.addEventListener("click", async () => {
  await invoke("scene_unpark_all").catch(() => {});
  setTimeout(refreshSceneStrip, 180);
});

// ============================================================
// EVENTS & BOOT
// ============================================================
listen("island-open-widget-gallery", () => {
  if (viewMode === "widgets") openGallery();
}).catch(() => {});

listen("island-hw", (e) => {
  if (!e?.payload) return;
  hwSnapshot = e.payload;
  if (viewMode === "widgets") updateWidgetsTick("hw");
}).catch(() => {});

listen("island-settings", (e) => {
  if (e?.payload?.settings) {
    Object.assign(widSettings, e.payload.settings);
    applyThemeTokens();
    if (viewMode === "widgets") renderWidgets();
  }
}).catch(() => {});

listen("island-file-changed", (e) => {
  if (viewMode !== "widgets") return;
  const fn = e?.payload?.filename;
  const content = e?.payload?.content;
  if (fn === "todo.txt") {
    if (content) {
      try {
        const arr = JSON.parse(content);
        if (Array.isArray(arr)) {
          widgetTodos = arr;
          updateWidgetsTick("tasks");
          return;
        }
      } catch (_) {}
    }
    fetchWidgetTodos();
  } else if (fn === "weather.txt") {
    if (content) {
      try {
        const parsed = JSON.parse(content);
        if (parsed && typeof parsed === "object") {
          widgetWeather = parsed;
          updateWidgetsTick("weather");
          return;
        }
      } catch (_) {}
    }
    fetchWidgetWeather();
  }
}).catch(() => {});

document.addEventListener("visibilitychange", syncMediaPolling);
window.addEventListener("resize", scheduleSyncRects);

(async () => {
  try {
    const raw = await invoke("load_data_file", { filename: "settings.txt" });
    if (raw) Object.assign(widSettings, JSON.parse(raw));
  } catch (_) {}
  applyThemeTokens();

  if (viewMode === "scene") {
    sceneStage.hidden = false;
    await refreshSceneStrip();
    setInterval(refreshSceneStrip, 1800);
  } else {
    widgetsStage.hidden = false;
    await Promise.all([loadWidgetsData(), fetchAgenda(), fetchWidgetTodos(), fetchWidgetWeather()]);
    renderWidgets();
    setInterval(updateWidgetsTick, 1000);
    setInterval(fetchAgenda, 5 * 60 * 1000);
  }
})();
