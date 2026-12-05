/* Lucian UX/UI Prompt #017, #050, #100 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/ */
const T = window.__TAURI__ || {};
const invoke = T.core?.invoke || (async () => null);
const listen = T.event?.listen || (async () => () => {});
const emit = T.event?.emit || (async () => {});

const params = new URLSearchParams(window.location.search);
const viewMode = params.get("view") || "widgets";
let currentMonitorParam = params.get("mon") || "";
const currentWindowLabel = params.get("wlabel") || "desktop_widgets";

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
  mist_rail: '<rect x="8" y="3" width="8" height="18" rx="4" fill="currentColor" fill-opacity="0.14"/><circle cx="12" cy="7.5" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="16.5" r="1" fill="currentColor" stroke="none"/>',
  mist_listening: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="13" width="4" height="6" rx="1.5" fill="currentColor" fill-opacity="0.16"/><rect x="17" y="13" width="4" height="6" rx="1.5" fill="currentColor" fill-opacity="0.16"/><path d="M10 15.5v2M12 14v5M14 15.5v2"/>',
  mist_clock: '<circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.14"/><path d="M8.5 9.5h7M12 9.5v6"/><path d="M15.5 15.5l1.5 1.5"/>',
  mist_weather: '<circle cx="16.5" cy="8.5" r="3" fill="currentColor" fill-opacity="0.18"/><path d="M6.5 18h10a3.5 3.5 0 0 0 .4-6.98A4.5 4.5 0 0 0 8 11.5a3.25 3.25 0 0 0-1.5 6.5Z" fill="currentColor" fill-opacity="0.14"/>',
  mist_visualizer: '<rect x="3" y="10" width="2.5" height="8" rx="1.2" fill="currentColor" fill-opacity="0.18"/><rect x="8.2" y="6" width="2.5" height="12" rx="1.2" fill="currentColor" fill-opacity="0.22"/><rect x="13.3" y="4" width="2.5" height="14" rx="1.2" fill="currentColor" fill-opacity="0.22"/><rect x="18.5" y="9" width="2.5" height="9" rx="1.2" fill="currentColor" fill-opacity="0.18"/>',
  rail_dl: '<path d="M8 15V5m0 14v-2.2"/><path d="m4.5 8.5 3.5-3.5 3.5 3.5"/><path d="M16 9v10m0-14v2.2"/><path d="m12.5 15.5 3.5 3.5 3.5-3.5"/>',
  rail_send: '<circle cx="12" cy="12" r="9.5"/><path d="m16.2 8.2-8.4 3.4 3.1 1.2 1.2 3.1 4.1-7.7Z" fill="currentColor" fill-opacity="0.14"/>',
  rail_pc: '<rect x="2.5" y="4" width="19" height="12.5" rx="2"/><path d="M2.5 13.5h19M9 16.5v3M15 16.5v3M7 19.5h10"/>',
  rail_yt: '<rect x="2.5" y="5.5" width="19" height="13" rx="3.5"/><polygon points="10 9 16 12 10 15 10 9"/>',
  rail_cfg: '<path d="M20.4 13.5A8.5 8.5 0 1 1 12 3.5a6.5 6.5 0 0 1 6.5 6.5c0 2.1-1.6 3.5-3.6 3.5-1.8 0-3-1.2-3-2.9a3 3 0 0 1 3-3"/><path d="M6.2 17.4a6.2 6.2 0 0 0 9.6 1.1"/>',
  rail_web: '<circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.12"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  rail_chat: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3h11A2.5 2.5 0 0 1 20 5.5v8A2.5 2.5 0 0 1 17.5 16H10l-4.5 4v-4H6.5A2.5 2.5 0 0 1 4 13.5z" fill="currentColor" fill-opacity="0.12"/>',
  rail_music: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5" fill="currentColor" fill-opacity="0.14"/><circle cx="17.5" cy="16" r="2.5" fill="currentColor" fill-opacity="0.14"/>',
  rail_code: '<polyline points="8.5 8 4 12 8.5 16"/><polyline points="15.5 8 20 12 15.5 16"/><path d="m13.5 5-3 14"/>',
  rail_folder: '<path d="M3 7a2 2 0 0 1 2-2h4.2l2 2H19a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="currentColor" fill-opacity="0.12"/>',
  rail_mail: '<rect x="3" y="5" width="18" height="14" rx="2.5" fill="currentColor" fill-opacity="0.12"/><path d="m4 7 8 6 8-6"/>',
  rail_game: '<rect x="2.5" y="7" width="19" height="10" rx="5" fill="currentColor" fill-opacity="0.12"/><path d="M8 10.5v3M6.5 12h3"/><circle cx="15.5" cy="11" r="0.9" fill="currentColor" stroke="none"/><circle cx="17.5" cy="13" r="0.9" fill="currentColor" stroke="none"/>',
  rail_doc: '<path d="M6 3.5h8l4 4V20a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 20V5A1.5 1.5 0 0 1 6 3.5Z" fill="currentColor" fill-opacity="0.12"/><path d="M8.5 12h7M8.5 16h5"/>',
  rail_star: '<polygon points="12 3 14.8 8.7 21 9.6 16.5 14 17.6 20.2 12 17.3 6.4 20.2 7.5 14 3 9.6 9.2 8.7" fill="currentColor" fill-opacity="0.12"/>',
  rail_app: '<rect x="3.5" y="3.5" width="7.5" height="7.5" rx="2" fill="currentColor" fill-opacity="0.14"/><rect x="13" y="3.5" width="7.5" height="7.5" rx="2"/><rect x="3.5" y="13" width="7.5" height="7.5" rx="2"/><rect x="13" y="13" width="7.5" height="7.5" rx="2" fill="currentColor" fill-opacity="0.14"/>',
  mv_prev: '<polygon points="12.5 5 5 12 12.5 19 12.5 5"/><polygon points="19.5 5 12 12 19.5 19 19.5 5"/>',
  mv_next: '<polygon points="4.5 5 12 12 4.5 19 4.5 5"/><polygon points="11.5 5 19 12 11.5 19 11.5 5"/>',
  mv_pause: '<rect x="6" y="4.5" width="4" height="15" rx="1.4"/><rect x="14" y="4.5" width="4" height="15" rx="1.4"/>',
  mv_play: '<polygon points="7 4.5 19 12 7 19.5 7 4.5"/>',
  headphones: '<path d="M4 14v-2a8 8 0 0 1 16 0v2"/><rect x="3" y="13" width="4.2" height="6.5" rx="1.8" fill="currentColor" fill-opacity="0.16"/><rect x="16.8" y="13" width="4.2" height="6.5" rx="1.8" fill="currentColor" fill-opacity="0.16"/>',
  mond_clock: '<circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.14"/><path d="M8 9.5h8M9.5 14.5h5"/>',
  mond_media: '<rect x="3" y="6" width="18" height="12" rx="3" fill="currentColor" fill-opacity="0.14"/><path d="M10 9.5l5 2.5-5 2.5z" fill="currentColor" stroke="none"/><path d="M6 15.5h12"/>',
  mond_weather: '<circle cx="12" cy="12" r="6" fill="currentColor" fill-opacity="0.16"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  mond_bin: '<path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14" fill="currentColor" fill-opacity="0.14"/><path d="M10 11v6M14 11v6"/>',
  robot_day: '<rect x="3" y="6.5" width="18" height="11" rx="3" fill="currentColor" fill-opacity="0.14"/><path d="M7.5 12h9"/><path d="M12 3.5v3"/><circle cx="7.5" cy="12" r="1" fill="currentColor" stroke="none"/><circle cx="16.5" cy="12" r="1" fill="currentColor" stroke="none"/>',
  robot_date: '<rect x="3" y="4" width="18" height="16" rx="2.5" fill="currentColor" fill-opacity="0.14"/><path d="M7 7v10"/><path d="M11 9.5h2v5.5"/><path d="M15.5 9.5h2.5v5.5h-2.5z"/>',
  clock: '<circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.14"/><polyline points="12 7 12 12 15.5 14"/>',
  digital: '<rect x="3" y="6" width="18" height="12" rx="3" fill="currentColor" fill-opacity="0.14"/><path d="M7.5 10v4"/><path d="M12 10v4"/><path d="M16.5 10v4"/>',
  flip_clock: '<rect x="3" y="5" width="8" height="14" rx="2" fill="currentColor" fill-opacity="0.14"/><rect x="13" y="5" width="8" height="14" rx="2" fill="currentColor" fill-opacity="0.14"/><path d="M3 12h8M13 12h8"/>',
  world: '<circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.14"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2.5" fill="currentColor" fill-opacity="0.14"/><path d="M16 3v4"/><path d="M8 3v4"/><path d="M3 10h18"/><path d="M8 14h4"/>',
  month: '<rect x="3" y="4" width="18" height="17" rx="2.5" fill="currentColor" fill-opacity="0.14"/><path d="M16 2.5v3"/><path d="M8 2.5v3"/><path d="M3 9h18"/><circle cx="8" cy="13" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="13" r="1" fill="currentColor" stroke="none"/><circle cx="16" cy="13" r="1" fill="currentColor" stroke="none"/><circle cx="8" cy="17" r="1" fill="currentColor" stroke="none"/><circle cx="12" cy="17" r="1" fill="currentColor" stroke="none"/>',
  stopwatch: '<circle cx="12" cy="13" r="8" fill="currentColor" fill-opacity="0.14"/><path d="M12 9v4l2.5 2.5"/><path d="M10 2h4M12 2v3M18.5 6.5l1.5-1.5"/>',
  countdown: '<path d="M6 3h12M6 21h12"/><path d="M7 3v4.5a5 5 0 0 0 10 0V3" fill="currentColor" fill-opacity="0.14"/><path d="M7 21v-4.5a5 5 0 0 1 10 0V21" fill="currentColor" fill-opacity="0.14"/>',
  battery: '<rect x="2" y="7" width="17" height="10" rx="2.5" fill="currentColor" fill-opacity="0.14"/><path d="M22 10.5v3"/><rect x="5" y="10" width="9" height="4" rx="1" fill="currentColor" stroke="none"/>',
  battery_charging: '<rect x="2" y="7" width="17" height="10" rx="2.5" fill="currentColor" fill-opacity="0.14"/><path d="M22 10.5v3"/><path d="m11.5 9-2.5 3h3l-2.5 3"/>',
  system: '<rect x="4" y="4" width="16" height="16" rx="2.5" fill="currentColor" fill-opacity="0.14"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M1 9h3M1 15h3M20 9h3M20 15h3"/>',
  weather: '<circle cx="12" cy="10" r="3.5" fill="currentColor" fill-opacity="0.16"/><path d="M12 3v1.5M5.6 5.6l1.1 1.1M18.4 5.6l-1.1 1.1"/><path d="M7 19h10a3.5 3.5 0 0 0 .4-6.98A4.5 4.5 0 0 0 8.5 13a3 3 0 0 0-1.5 6Z" fill="currentColor" fill-opacity="0.14"/>',
  sun_cycle: '<path d="M3 17h18"/><path d="M5 17a7 7 0 0 1 14 0" fill="currentColor" fill-opacity="0.14"/><circle cx="12" cy="10" r="2.2" fill="currentColor" stroke="none"/><path d="M12 3v2M6.3 6.3l1.4 1.4M17.7 6.3l-1.4 1.4"/>',
  moon_phase: '<path d="M20.5 13.2A8.5 8.5 0 1 1 10.8 3.5a6.8 6.8 0 0 0 9.7 9.7Z" fill="currentColor" fill-opacity="0.16"/>',
  vol_ctrl: '<polygon points="4 9 9 9 14 4.5 14 19.5 9 15 4 15 4 9" fill="currentColor" fill-opacity="0.14"/><path d="M17.5 8.5a5 5 0 0 1 0 7M20 6a8.5 8.5 0 0 1 0 12"/>',
  vol_mute: '<polygon points="4 9 9 9 14 4.5 14 19.5 9 15 4 15 4 9" fill="currentColor" fill-opacity="0.14"/><path d="m17 9.5 5 5M22 9.5l-5 5"/>',
  bright_ctrl: '<circle cx="12" cy="12" r="4" fill="currentColor" fill-opacity="0.16"/><path d="M12 2.5v2M12 19.5v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2.5 12h2M19.5 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  media: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3" fill="currentColor" fill-opacity="0.16"/><circle cx="18" cy="16" r="3" fill="currentColor" fill-opacity="0.16"/>',
  tasks: '<rect x="3" y="4" width="18" height="16" rx="3" fill="currentColor" fill-opacity="0.14"/><path d="m8 11 2 2 4-4"/><path d="M8 16h8"/>',
  calculator: '<rect x="5" y="2.5" width="14" height="19" rx="2.5" fill="currentColor" fill-opacity="0.14"/><rect x="8" y="5.5" width="8" height="3.5" rx="1"/><circle cx="9" cy="13" r="0.9" fill="currentColor" stroke="none"/><circle cx="12" cy="13" r="0.9" fill="currentColor" stroke="none"/><circle cx="15" cy="13" r="0.9" fill="currentColor" stroke="none"/><circle cx="9" cy="17" r="0.9" fill="currentColor" stroke="none"/><circle cx="12" cy="17" r="0.9" fill="currentColor" stroke="none"/><circle cx="15" cy="17" r="0.9" fill="currentColor" stroke="none"/>',
  clipboard: '<rect x="5" y="4" width="14" height="17" rx="2.5" fill="currentColor" fill-opacity="0.14"/><path d="M9 4.5h6a1.5 1.5 0 0 0-3-2 1.5 1.5 0 0 0-3 2Z"/><path d="M8.5 10.5h7M8.5 14h7M8.5 17.5h4.5"/>',
  photo: '<rect x="3" y="4" width="18" height="16" rx="2.5" fill="currentColor" fill-opacity="0.14"/><circle cx="8.5" cy="9.5" r="1.5" fill="currentColor" stroke="none"/><path d="m21 16-5-5-4.5 4.5-2.5-2.5L3 18.5"/>',
  quote: '<path d="M4 6h16a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 20 17H9l-4.5 3.5V17H4a1.5 1.5 0 0 1-1.5-1.5v-8A1.5 1.5 0 0 1 4 6Z" fill="currentColor" fill-opacity="0.14"/><path d="M8 10.5h8M8 13.5h5"/>',
  folders: '<path d="M3 6.5A2.5 2.5 0 0 1 5.5 4H10l2 2.5h6.5A2.5 2.5 0 0 1 21 9v8.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5Z" fill="currentColor" fill-opacity="0.14"/><path d="M3 10h18"/>',
  edit: '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4Z" fill="currentColor" fill-opacity="0.16"/>',
  trash: '<path d="M3 6h18"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><path d="M6 6l1 14a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-14" fill="currentColor" fill-opacity="0.14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  gallery: '<rect x="3" y="3" width="8" height="8" rx="2" fill="currentColor" fill-opacity="0.16"/><rect x="13" y="3" width="8" height="8" rx="2"/><rect x="3" y="13" width="8" height="8" rx="2"/><rect x="13" y="13" width="8" height="8" rx="2" fill="currentColor" fill-opacity="0.16"/>',
  style: '<circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.14"/><path d="M12 3a9 9 0 0 0 0 18Z" fill="currentColor" fill-opacity="0.35"/>',
  size: '<polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/>',
  play: '<polygon points="7 4 19 12 7 20 7 4" fill="currentColor" stroke="none"/>',
  pause: '<rect x="6" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/><rect x="14" y="4" width="4" height="16" rx="1" fill="currentColor" stroke="none"/>',
  prev: '<polygon points="19 20 9 12 19 4 19 20" fill="currentColor" fill-opacity="0.16"/><line x1="5" y1="19" x2="5" y2="5"/>',
  next: '<polygon points="5 4 15 12 5 20 5 4" fill="currentColor" fill-opacity="0.16"/><line x1="19" y1="5" x2="19" y2="19"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  copy: '<rect x="9" y="9" width="11" height="11" rx="2" fill="currentColor" fill-opacity="0.14"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" fill="currentColor" fill-opacity="0.14"/>',
  reset: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/>',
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
  const body = WID_ICONS[name] || WID_ICONS[({bloom_clock:"mist_clock",bloom_day:"robot_day",bloom_media:"media"})[name]] || WID_ICONS.gallery;
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
}

const WIDGET_TYPES = [
  { type: "bloom_clock", cat: "bloom", color: "#f9a8d4", title: "Bloom Đồng Hồ Viết Tay", desc: "Giờ lớn nét viết tay theo mẫu Pastel Bloom" },
  { type: "bloom_day", cat: "bloom", color: "#c4b5fd", title: "Bloom Thứ Viết Tay", desc: "Tên thứ thư pháp không khung, đổi theo ngày" },
  { type: "bloom_media", cat: "bloom", color: "#c4b5fd", title: "Bloom Nhạc & Sóng", desc: "Sóng âm thanh thật và thẻ nhạc kính kèm ảnh bìa" },
  // Misty Forest Frameless Suite (5)
  { type: "mist_rail", cat: "misty", color: "#38bdf8", title: "Misty Thanh Biểu Tượng", desc: "Thanh icon nổi tối giản mép trái màn hình" },
  { type: "mist_listening", cat: "misty", color: "#a5f3fc", title: "Misty Đang Nghe Nhạc", desc: "Nhãn tai nghe & sóng nhẹ theo bài hát đang phát" },
  { type: "mist_clock", cat: "misty", color: "#f8fafc", title: "Misty Đồng Hồ Thư Pháp", desc: "Chữ thứ viết tay nghệ thuật kèm giờ lớn không khung" },
  { type: "mist_weather", cat: "misty", color: "#e2e8f0", title: "Misty Mây Thời Tiết", desc: "Mây nổi khối kèm nhiệt độ & ngày tháng không khung" },
  { type: "mist_visualizer", cat: "misty", color: "#22d3ee", title: "Misty Sóng Nhạc 64 Cột", desc: "Phổ âm thanh 64 cột nhún thời gian thực & điều khiển nhạc" },
  // Mond Frameless Suite (4)
  { type: "mond_clock", cat: "mond", color: "#f97316", title: "Mond Hero Clock", desc: "Đồng hồ chữ hình học tối giản không khung" },
  { type: "mond_media", cat: "mond", color: "#ec4899", title: "Mond Media Bar", desc: "Thanh phát nhạc mảnh & điều khiển không khung" },
  { type: "mond_weather", cat: "mond", color: "#0ea5e9", title: "Mond Orb Thời tiết", desc: "Quả cầu ánh sáng & nhiệt độ thời gian thực" },
  { type: "mond_bin", cat: "mond", color: "#64748b", title: "Mond Thùng rác", desc: "Số tệp & dung lượng, bấm mở hoặc giữ 900ms để dọn" },
  // Robot Frameless Suite (2)
  { type: "robot_day", cat: "robot", color: "#38bdf8", title: "Robot Thứ Giãn Chữ", desc: "Thứ viết hoa giãn chữ hình học không khung" },
  { type: "robot_date", cat: "robot", color: "#0ea5e9", title: "Robot Ngày Tháng Hero", desc: "Số ngày khổng lồ kèm thứ dọc, tháng & giờ đè tâm" },
  // Clock & Time (8)
  { type: "clock", cat: "clock", color: "#0a84ff", title: "Đồng hồ Kim", desc: "Mặt đồng hồ kim mượt theo giây" },
  { type: "digital", cat: "clock", color: "#6366f1", title: "Đồng hồ Số", desc: "Giờ lớn tabular & thứ ngày Việt" },
  { type: "flip_clock", cat: "clock", color: "#8b5cf6", title: "Đồng hồ Lật 3D", desc: "Thẻ lật 3D HH:MM & AM/PM chỉ lật số đổi" },
  { type: "world", cat: "clock", color: "#14b8a6", title: "Giờ Thế Giới", desc: "Tùy chỉnh 3 múi giờ quốc tế" },
  { type: "calendar", cat: "clock", color: "#ec4899", title: "Lịch & Cuộc họp", desc: "Hiển thị sự kiện Windows Calendar" },
  { type: "month", cat: "clock", color: "#f97316", title: "Lịch Tháng", desc: "Bảng ngày cả tháng hiện tại" },
  { type: "stopwatch", cat: "clock", color: "#06b6d4", title: "Bấm giờ", desc: "Đo thời gian 00:00.000 với Start/Stop/Reset" },
  { type: "countdown", cat: "clock", color: "#f43f5e", title: "Đếm ngược", desc: "Đếm số ngày tới sự kiện quan trọng" },
  // System & Environment (7)
  { type: "battery", cat: "system", color: "#10b981", title: "Pin Hệ Thống", desc: "Phần trăm pin & trạng thái sạc" },
  { type: "system", cat: "system", color: "#38bdf8", title: "Hiệu năng Hệ thống", desc: "CPU, RAM và tốc độ mạng" },
  { type: "weather", cat: "system", color: "#0ea5e9", title: "Thời tiết Live", desc: "Nhiệt độ, độ ẩm & dự báo 3 ngày" },
  { type: "sun_cycle", cat: "system", color: "#f59e0b", title: "Bình minh & Hoàng hôn", desc: "Vòng cung mặt trời mọc & lặn hôm nay" },
  { type: "moon_phase", cat: "system", color: "#6366f1", title: "Chu kỳ Mặt trăng", desc: "Pha trăng, độ sáng % & ngày âm lịch" },
  { type: "vol_ctrl", cat: "system", color: "#3b82f6", title: "Âm lượng Hệ thống", desc: "Thanh trượt âm lượng & tắt tiếng nhanh" },
  { type: "bright_ctrl", cat: "system", color: "#eab308", title: "Độ sáng Màn hình", desc: "Thanh kéo điều chỉnh độ sáng màn hình" },
  // Utility & Productivity (7)
  { type: "media", cat: "utility", color: "#ec4899", title: "Nhạc đang phát", desc: "Điều khiển & xem bài hát trên nền" },
  { type: "tasks", cat: "utility", color: "#22c55e", title: "Việc hôm nay", desc: "Xem & tick nhanh việc cần làm / Google Tasks" },
  { type: "calculator", cat: "utility", color: "#f59e0b", title: "Máy tính nhanh", desc: "Phép tính cộng trừ nhân chia & phần trăm" },
  { type: "clipboard", cat: "utility", color: "#8b5cf6", title: "Lịch sử Clipboard", desc: "Xem nhanh & sao chép lại mục vừa copy" },
  { type: "photo", cat: "utility", color: "#ec4899", title: "Khung ảnh Desktop", desc: "Ghim bức ảnh yêu thích lên màn hình" },
  { type: "quote", cat: "utility", color: "#14b8a6", title: "Trích dẫn & Ghi chú", desc: "Câu nói truyền cảm hứng hoặc ghi chú riêng" },
  { type: "folders", cat: "utility", color: "#3b82f6", title: "Lối tắt Thư mục", desc: "Mở nhanh Tải xuống, Ảnh, Tài liệu, Nhạc" }
];

const WIDGET_GROUPS = [
  { cat: "bloom", title: "Chủ đề Pastel Bloom" },
  { cat: "misty", title: "Chủ đề Misty Forest" },
  { cat: "mond", title: "Chủ đề Mond Tối giản" },
  { cat: "robot", title: "Chủ đề Robot" },
  { cat: "clock", title: "Đồng hồ & Thời gian" },
  { cat: "system", title: "Hệ thống & Môi trường" },
  { cat: "utility", title: "Tiện ích & Năng suất" }
];

const DESKTOP_PRESETS = [
  {
    id: "misty_forest",
    title: "Misty Forest",
    count: 6,
    tag: "Không khung · Nghệ thuật",
    desc: "Thanh rail trái, tai nghe nhạc, trích dẫn, đồng hồ thư pháp, mây & sóng 64 cột",
    featured: true,
    swatch: "linear-gradient(135deg,#0f172a,#a5f3fc)"
  },
  {
    id: "mond_cinema",
    title: "Mond Cinema",
    count: 4,
    tag: "Không khung · Tối giản",
    desc: "Đồng hồ chữ hình học, thanh nhạc tối giản, quả cầu thời tiết & thùng rác",
    featured: false,
    swatch: "linear-gradient(135deg,#18181b,#fa7e00)"
  },
  {
    id: "chill_lofi",
    title: "Chill Lofi",
    count: 5,
    tag: "Không khung · Thư giãn",
    desc: "Đồng hồ thư pháp, sóng nhạc 64 cột, trích dẫn không khung, việc làm & thời tiết ấm",
    featured: false,
    swatch: "linear-gradient(135deg,#431407,#fb923c)"
  },
  {
    id: "bento_focus",
    title: "Bento Focus",
    count: 6,
    tag: "Lưới Bento · Tập trung",
    desc: "Đồng hồ lật 3D, thời tiết, hiệu năng, việc hôm nay, âm lượng & thư mục bên phải",
    featured: false,
    swatch: "linear-gradient(135deg,#0f172a,#38bdf8)"
  }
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

const MOND_COLOR_PRESETS = ["#ffffff", "#f8fafc", "#fa7e00", "#38bdf8", "#34d399", "#f43f5e", "#a855f7"];
const DAYS_VI = ["Chủ Nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
const DAYS_EN = ["SUNDAY", "MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY", "SATURDAY"];
const DAYS_EN_TITLE = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const MONTHS_EN = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const MONTHS_EN_FULL = ["JANUARY", "FEBRUARY", "MARCH", "APRIL", "MAY", "JUNE", "JULY", "AUGUST", "SEPTEMBER", "OCTOBER", "NOVEMBER", "DECEMBER"];

let widSettings = {
  colorMode: "dark",
  accentColor: "auto",
  widgetsStyle: "original",
  widgetsTopmost: false
};

let placedWidgets = [];
let hwSnapshot = {
  cpu_pct: 0,
  ram_pct: 0,
  net_down_kbps: 0,
  battery_pct: 100,
  is_charging: false,
  volume_pct: 50,
  volume_muted: false,
  brightness_pct: 80,
  fullscreen_hidden: false,
  audio_peak: 0,
  audio_spectrum: []
};
let displayBrightness = 80;
let calendarEvents = [];
let widgetTodos = [];
let widgetClipboard = [];
let widgetMedia = null;
let lastMediaFetchedAt = 0;
let widgetWeather = null;
let recycleBinStatus = { is_full: false, count: 0, size_bytes: 0 };

let mediaPollTimer = null;
let binPollTimer = null;
let agendaTimer = null;
let sceneTimer = null;
let widgetTickTimer = null;
let widgetTickIntervalMs = 0;
let isDesktopPaused = false;
let widgetsBootDone = false;
let lastVisualizerDemand = null;
let lastAgendaFetchedAt = 0;
const loadedWidgetSources = {
  agenda: false,
  todos: false,
  clipboard: false,
  weather: false,
  brightness: false
};
let lastWidgetSongKey = null;
let lastWidgetMediaSig = "";
let rectsRaf = null;
let spotRaf = null;
let spotPending = null;
let sceneWindows = [];
let editingWidgetId = null;
let arrangingWidgets = false;
let lastDeleted = null;
let undoToastTimer = null;
let activeGalleryCat = "all";
let activeGalleryView = "library";
let gallerySearchQuery = "";

let layoutLocked = false;
let activeThemeState = null;
let themePacks = [];
let themeMonitors = [];
let selectedBgMode = "static";
let selectedFitMode = "fill";
let selectedPauseOnBattery = true;
let selectedMonitorIdx = 0;
let selectedThemeMonitorIds = currentMonitorParam ? [currentMonitorParam] : [];
let lastThemeAppliedAt = 0;

let lastTickMinKey = "";
let lastTickDayKey = "";
let lastSysSig = "";
let lastBatSig = "";
let lastHwCtrlSig = "";

// Per-widget stateful maps (Lucian #100 flip, Stopwatch rAF, Calculator)
const flipPrevState = new Map();
const stopwatchStates = new Map();
const calcStates = new Map();
let stopwatchRaf = null;
let coveredMonitorIds = new Set();

// Single global slider drag state (Lucian #017)
let activeSliderDrag = null;
let volThrottleTimer = null;
let brightThrottleTimer = null;

function escapeHtml(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function isReducedMotionPreferred() {
  return Boolean(
    window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches ||
    document.documentElement.classList.contains("reduce-fx")
  );
}

const animatedHideTimers = new WeakMap();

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

function getWidgetMeta(type) {
  return WIDGET_TYPES.find((t) => t.type === type) || WIDGET_TYPES[0];
}

function getMonitorStableId(m, idx = 0) {
  if (!m) return `IDX:${idx}`;
  if (typeof m.id === "string" && m.id.trim()) return m.id.trim();
  const mi = Number.isInteger(m.index) ? m.index : idx;
  return `IDX:${mi}`;
}

function getPrimaryMonitorId() {
  if (themeMonitors.length > 0) {
    const prim = themeMonitors.find((m) => m.primary) || themeMonitors[0];
    return getMonitorStableId(prim, 0);
  }
  return "IDX:0";
}

function getCurrentMonitorId() {
  if (currentMonitorParam) return currentMonitorParam;
  return getPrimaryMonitorId();
}

function getMonitorById(monId) {
  return themeMonitors.find((m, i) => getMonitorStableId(m, i) === monId) || null;
}

function getMonitorShortLabel(m, idx = 0) {
  const num = Number.isInteger(m?.index) ? m.index + 1 : idx + 1;
  return m?.primary ? `Màn ${num} (Chính)` : `Màn ${num}`;
}

function getMonitorLogicalBounds(monInfo) {
  if (monInfo && monInfo.width > 0 && monInfo.height > 0) {
    const sf = Number.isFinite(monInfo.scale_factor) && monInfo.scale_factor > 0.25 ? monInfo.scale_factor : 1;
    return {
      w: Math.max(640, Math.round(monInfo.width / sf)),
      h: Math.max(480, Math.round(monInfo.height / sf))
    };
  }
  return {
    w: Math.max(640, window.innerWidth || 1920),
    h: Math.max(480, window.innerHeight || 1080)
  };
}

function computeTransferredWidgetPos(pos, fromMon, toMon, cardW = 280, cardH = 170) {
  const fb = getMonitorLogicalBounds(fromMon);
  const tb = getMonitorLogicalBounds(toMon);
  const rx = fb.w > 0 ? (Number(pos?.x) || 24) / fb.w : 0.05;
  const ry = fb.h > 0 ? (Number(pos?.y) || 48) / fb.h : 0.08;
  const rawX = Math.round((rx * tb.w) / 16) * 16;
  const rawY = Math.round((ry * tb.h) / 16) * 16;
  const maxX = Math.max(8, tb.w - cardW - 8);
  const maxY = Math.max(32, tb.h - cardH - 16);
  return {
    x: Math.max(8, Math.min(maxX, rawX)),
    y: Math.max(32, Math.min(maxY, rawY))
  };
}

function sanitizePhotoDataUrl(val) {
  const s = typeof val === "string" ? val.trim() : "";
  if (!s || s.length > 512 * 1024) return "";
  return /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(s) ? s : "";
}

function sanitizeImageDataUrl(val, maxLen = 2 * 1024 * 1024) {
  const s = typeof val === "string" ? val.trim() : "";
  if (!s || s.length > maxLen) return "";
  return /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(s) ? s : "";
}

const DEFAULT_MIST_RAIL_BUTTONS = [
  { id: "downloads", label: "Tải xuống (Downloads)", icon: "rail_dl", kind: "folder", target: "shell:Downloads", browser: "" },
  { id: "gallery", label: "Thư viện Widgets", icon: "rail_send", kind: "builtin", target: "gallery", browser: "" },
  { id: "pc", label: "Máy tính (This PC)", icon: "rail_pc", kind: "folder", target: "shell:MyComputerFolder", browser: "" },
  { id: "youtube", label: "YouTube", icon: "rail_yt", kind: "url", target: "https://www.youtube.com", browser: "default" },
  { id: "settings", label: "Cài đặt Island", icon: "rail_cfg", kind: "builtin", target: "settings", browser: "" }
];

const RAIL_ICON_CHOICES = [
  ["rail_yt", "YouTube"],
  ["rail_web", "Web"],
  ["rail_chat", "Chat / AI"],
  ["rail_music", "Nhạc"],
  ["rail_code", "Code"],
  ["rail_folder", "Thư mục"],
  ["rail_dl", "Tải xuống"],
  ["rail_pc", "Máy tính"],
  ["rail_mail", "Email"],
  ["rail_game", "Game"],
  ["rail_doc", "Tài liệu"],
  ["rail_star", "Ưa thích"],
  ["rail_app", "Ứng dụng"],
  ["rail_send", "Thư viện"],
  ["rail_cfg", "Cài đặt"]
];

function sanitizeRailButton(raw, idx = 0) {
  if (!raw || typeof raw !== "object") return null;
  const kind = ["builtin", "url", "folder", "app"].includes(raw.kind) ? raw.kind : "url";
  let target = String(raw.target || "").trim();
  if (!target) return null;
  if (kind === "url") {
    if (!/^https?:\/\//i.test(target) && /^[a-z0-9.-]+\.[a-z]{2,}/i.test(target)) {
      target = `https://${target}`;
    }
    if (!/^https?:\/\/[^\s\r\n]+$/i.test(target)) return null;
  }
  const iconKey = WID_ICONS[raw.icon] ? raw.icon : (kind === "folder" ? "rail_folder" : kind === "app" ? "rail_app" : "rail_web");
  const label = String(raw.label || target).trim().slice(0, 60) || "Nút nhanh";
  const browser = kind === "url" ? String(raw.browser || "default").trim().slice(0, 300) || "default" : "";
  return {
    id: String(raw.id || `rb_${idx}`).trim().slice(0, 64) || `rb_${idx}`,
    label,
    icon: iconKey,
    kind,
    target: target.slice(0, 512),
    browser
  };
}

function normalizeRailButtons(rawList) {
  if (!Array.isArray(rawList)) {
    return DEFAULT_MIST_RAIL_BUTTONS.map((b) => ({ ...b }));
  }
  const cleaned = rawList.slice(0, 12).map((b, i) => sanitizeRailButton(b, i)).filter(Boolean);
  return cleaned.length > 0 ? cleaned : DEFAULT_MIST_RAIL_BUTTONS.map((b) => ({ ...b }));
}

function normalizeWidget(raw, fallbackIdx = 0) {
  const validType = WIDGET_TYPES.some((t) => t.type === raw?.type) ? raw.type : "system";
  const isMond = validType.startsWith("mond_");
  const isMist = validType.startsWith("mist_") || validType.startsWith("bloom_");
  const isRobot = validType.startsWith("robot_");
  const isFramelessDefault = isMond || isMist || isRobot;
  const validSize = ["sm", "md", "lg"].includes(raw?.size) ? raw.size : "md";
  const validStyles = ["inherit", "original", "crystal", "obsidian", "frameless"];
  const validStyle = validStyles.includes(raw?.style) ? raw.style : (isFramelessDefault ? "frameless" : "inherit");
  const op = Number(raw?.opacity);
  const rawOpts = (raw?.opts && typeof raw.opts === "object") ? { ...raw.opts } : {};
  let opts = rawOpts;
  if (isMist) {
    opts = { color1: "#ffffff", color2: "#a5f3fc", lang: "en", ...rawOpts };
  } else if (isRobot) {
    opts = { color1: "#ffffff", color2: "#38bdf8", lang: "en", hour12: false, ...rawOpts };
  } else if (isMond) {
    opts = { color1: "#ffffff", color2: "#fa7e00", ...rawOpts };
  }
  if (typeof opts.photoDataUrl !== "undefined") {
    const safePhoto = sanitizePhotoDataUrl(opts.photoDataUrl);
    if (safePhoto) opts.photoDataUrl = safePhoto;
    else delete opts.photoDataUrl;
  }
  if (validType === "mist_rail" || Array.isArray(opts.railButtons)) {
    opts.railButtons = normalizeRailButtons(opts.railButtons);
  }
  const monIds = Array.isArray(raw?.monitorIds)
    ? Array.from(new Set(raw.monitorIds.map((x) => String(x || "").trim()).filter(Boolean)))
    : [];
  const dmode = ["single", "selected", "all"].includes(raw?.displayMode)
    ? raw.displayMode
    : (monIds.length > 1 ? "selected" : "single");
  const rawLayouts = (raw?.monitorLayouts && typeof raw.monitorLayouts === "object") ? raw.monitorLayouts : {};
  const monitorLayouts = {};
  Object.keys(rawLayouts).forEach((k) => {
    const lv = rawLayouts[k];
    if (lv && typeof lv === "object") {
      monitorLayouts[k] = {
        x: Number.isFinite(Number(lv.x)) ? Number(lv.x) : 32,
        y: Number.isFinite(Number(lv.y)) ? Number(lv.y) : 48,
        size: ["sm", "md", "lg"].includes(lv.size) ? lv.size : validSize
      };
    }
  });
  return {
    id: String(raw?.id || `w_${Date.now()}_${fallbackIdx}`),
    type: validType,
    x: Number.isFinite(Number(raw?.x)) ? Number(raw.x) : 32,
    y: Number.isFinite(Number(raw?.y)) ? Number(raw.y) : 48,
    size: validSize,
    style: validStyle,
    opacity: Number.isFinite(op) ? Math.max(45, Math.min(100, op)) : 100,
    title: typeof raw?.title === "string" ? raw.title : "",
    opts,
    displayMode: dmode,
    monitorIds: monIds,
    monitorLayouts,
    syncLayout: raw?.syncLayout !== false,
    themePackId: typeof raw?.themePackId === "string" ? raw.themePackId : null,
    themeSlot: Number.isInteger(raw?.themeSlot) ? raw.themeSlot : null,
    userPinnedMonitors: Boolean(raw?.userPinnedMonitors),
    themeMonitorId: typeof raw?.themeMonitorId === "string" ? raw.themeMonitorId : null
  };
}

function migrateLegacyWidgets(list, mons, fallbackId) {
  const defId = fallbackId || getPrimaryMonitorId();
  const fbMon = (Array.isArray(mons) && mons.find((m, i) => getMonitorStableId(m, i) === defId)) || null;
  const fbBounds = getMonitorLogicalBounds(fbMon);
  let changed = false;
  for (const w of list) {
    if (!Array.isArray(w.monitorIds) || w.monitorIds.length === 0) {
      w.displayMode = w.displayMode === "all" ? "all" : "single";
      if (w.displayMode !== "all") {
        w.monitorIds = [defId];
        const cx = Math.max(8, Math.min(Math.max(8, fbBounds.w - 280), w.x));
        const cy = Math.max(32, Math.min(Math.max(32, fbBounds.h - 140), w.y));
        w.x = cx;
        w.y = cy;
        if (!w.monitorLayouts || typeof w.monitorLayouts !== "object") w.monitorLayouts = {};
        if (!w.monitorLayouts[defId]) {
          w.monitorLayouts[defId] = { x: cx, y: cy, size: w.size || "md" };
        }
      }
      changed = true;
    }
  }
  return changed;
}

function isWidgetVisibleOnMonitor(w, monId) {
  if (!w) return false;
  if (w.displayMode === "all") return true;
  if (Array.isArray(w.monitorIds) && w.monitorIds.length > 0) {
    return w.monitorIds.includes(monId);
  }
  return monId === getPrimaryMonitorId();
}

function getWidgetLayoutForMonitor(w, monId, monInfo) {
  const saved = w?.monitorLayouts && w.monitorLayouts[monId];
  const bounds = getMonitorLogicalBounds(monInfo);
  const rawX = saved && Number.isFinite(Number(saved.x)) ? Number(saved.x) : (Number(w?.x) || 32);
  const rawY = saved && Number.isFinite(Number(saved.y)) ? Number(saved.y) : (Number(w?.y) || 48);
  const size = saved && ["sm", "md", "lg"].includes(saved.size) ? saved.size : (w?.size || "md");
  const reference = typeof getReferenceWidgetMetrics === "function" ? getReferenceWidgetMetrics({...w,size}) : null;
  const minLeft = w?.type === "mist_rail" ? 8 : 8;
  return {
    x: Math.max(minLeft, Math.min(Math.max(minLeft, bounds.w - (reference ? reference.cardW + 8 : 140)), rawX)),
    y: Math.max(32, Math.min(Math.max(32, bounds.h - (reference ? reference.cardH + 8 : 110)), rawY)),
    size
  };
}

function applyThemeTokens() {
  const prefDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  const mode = widSettings.colorMode === "auto" ? (prefDark ? "dark" : "light") : (widSettings.colorMode || "dark");
  document.documentElement.dataset.themeMode = mode;
  document.documentElement.dataset.accent = widSettings.accentColor || "auto";
  document.documentElement.classList.toggle("reduce-fx", !!widSettings.reduceEffects);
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
    // Keep native hit testing active across the desktop only for an active drag.
    // DOM pointer capture alone cannot prevent Win32 click-through outside old rects.
    if (widgetsCanvas?.querySelector(".dragging")) rects.push([0, 0, window.innerWidth, window.innerHeight]);
    document.querySelectorAll(".widget-card, .wc-drag-handle").forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width > 2 && r.height > 2) rects.push([r.left, r.top, r.right, r.bottom]);
    });
    [widgetGallery, widgetEditor, widgetCtxMenu, widgetToast, document.getElementById("widgetArrangeBar")].forEach((el) => {
      if (el && !el.hidden) {
        const r = el.getBoundingClientRect();
        if (r.width > 2 && r.height > 2) rects.push([r.left, r.top, r.right, r.bottom]);
      }
    });
    const modalOpen = arrangingWidgets || !widgetGallery.hidden || !widgetEditor.hidden || !widgetCtxMenu.hidden;
    invoke("set_shell_interactive_rects", {
      label: currentWindowLabel,
      rects,
      topmost: !!widSettings.widgetsTopmost || modalOpen
    }).catch(() => {});
  });
}

// ============================================================
// SAFE RECURSIVE-DESCENT MATH PARSER (NO eval / Function)
// ============================================================
function safeEvalMath(rawExpr) {
  const src = String(rawExpr || "")
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/\s+/g, "");
  if (!src) return null;

  const tokens = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if ((ch >= "0" && ch <= "9") || ch === ".") {
      let numStr = "";
      let dotCount = 0;
      while (i < src.length && ((src[i] >= "0" && src[i] <= "9") || src[i] === ".")) {
        if (src[i] === ".") dotCount++;
        if (dotCount > 1) return null;
        numStr += src[i++];
      }
      if (numStr === ".") return null;
      tokens.push({ type: "num", val: Number(numStr) });
    } else if ("+-*/%()".includes(ch)) {
      tokens.push({ type: "op", val: ch });
      i++;
    } else {
      return null;
    }
  }

  let pos = 0;
  const peek = () => tokens[pos] || null;
  const consume = () => tokens[pos++];

  function parseExpr() {
    let left = parseTerm();
    if (!Number.isFinite(left)) return NaN;
    while (peek() && (peek().val === "+" || peek().val === "-")) {
      const op = consume().val;
      const right = parseTerm();
      if (!Number.isFinite(right)) return NaN;
      left = op === "+" ? left + right : left - right;
    }
    return left;
  }

  function parseTerm() {
    let left = parseUnary();
    if (!Number.isFinite(left)) return NaN;
    while (peek() && (peek().val === "*" || peek().val === "/")) {
      const op = consume().val;
      const right = parseUnary();
      if (!Number.isFinite(right)) return NaN;
      if (op === "/") {
        if (right === 0) return NaN;
        left = left / right;
      } else {
        left = left * right;
      }
    }
    return left;
  }

  function parseUnary() {
    if (peek() && (peek().val === "+" || peek().val === "-")) {
      const op = consume().val;
      const v = parseUnary();
      return op === "-" ? -v : v;
    }
    return parsePrimary();
  }

  function parsePrimary() {
    const tok = peek();
    if (!tok) return NaN;
    let val = NaN;
    if (tok.type === "num") {
      consume();
      val = tok.val;
    } else if (tok.val === "(") {
      consume();
      val = parseExpr();
      if (!peek() || peek().val !== ")") return NaN;
      consume();
    } else {
      return NaN;
    }
    while (peek() && peek().val === "%") {
      consume();
      val = val * 0.01;
    }
    return val;
  }

  const res = parseExpr();
  if (pos !== tokens.length || !Number.isFinite(res)) return null;
  return Number(res.toPrecision(12));
}

// ============================================================
// DESKTOP WIDGETS DATA & ON-DEMAND POLLING
// ============================================================
let widgetsBaselineRaw = "[]";
let widgetSaveQueue = Promise.resolve();
let widgetSavePending = 0;
let deferredWidgetSnapshot = null;
let pendingRemoteWidgetReload = false;
let widgetSaveFailed = false;
let widgetSnapshotRevision = 0;
let widgetLoadSeq = 0;

function stageWidgetSnapshot(raw, revision) {
  if (Number.isSafeInteger(revision)) {
    if (revision < widgetSnapshotRevision) return false;
    widgetSnapshotRevision = revision;
  }
  deferredWidgetSnapshot = raw;
  return true;
}

function acceptWidgetSnapshot(raw) {
  const arr = JSON.parse(raw);
  if (!Array.isArray(arr)) throw new Error("Invalid widget list");
  // Keep references held by the open editor and its event handlers alive.
  const existing = new Map(placedWidgets.map((w) => [w.id, w]));
  placedWidgets = arr.map((item, idx) => {
    const normalized = normalizeWidget(item, idx);
    const old = existing.get(normalized.id);
    return old ? Object.assign(old, normalized) : normalized;
  });
  widgetsBaselineRaw = JSON.stringify(placedWidgets);
}

async function loadWidgetsData() {
  if (widgetSavePending) return;
  const seq = ++widgetLoadSeq;
  let raw;
  try {
    raw = await invoke("load_data_file", { filename: "desktop_widgets.txt" });
    if (seq !== widgetLoadSeq || widgetSavePending) return;
    if (typeof raw !== "string") throw new Error("Invalid widget data");
    if (raw.trim() !== "") acceptWidgetSnapshot(raw);
  } catch (err) {
    if (seq !== widgetLoadSeq) return;
    showUndoToast(`Không đọc được bố cục, dữ liệu cũ được giữ nguyên: ${String(err)}`, false);
    return;
  }
  if (raw.trim() !== "") {
    if (migrateLegacyWidgets(placedWidgets, themeMonitors, getPrimaryMonitorId())) await saveWidgetsData();
    return;
  }
  widgetsBaselineRaw = "[]";
  placedWidgets = buildPresetWidgets("misty_forest");
  migrateLegacyWidgets(placedWidgets, themeMonitors, getPrimaryMonitorId());
  await saveWidgetsData();
}

function saveWidgetsData() {
  const baseContent = widgetsBaselineRaw;
  const content = JSON.stringify(placedWidgets);
  widgetsBaselineRaw = content;
  widgetSavePending++;
  const task = widgetSaveQueue.then(async () => {
    try {
      if (widgetSaveFailed) return false;
      const merged = await invoke("save_widget_changes", { baseContent, content });
      if (typeof merged?.content !== "string") throw new Error("Không nhận được dữ liệu widget đã lưu");
      stageWidgetSnapshot(merged.content, merged.revision);
      return true;
    } catch (err) {
      widgetSaveFailed = true;
      widgetsBaselineRaw = baseContent;
      showUndoToast(`Chưa lưu được bố cục: ${String(err)}`, false);
      return false;
    } finally {
      widgetSavePending--;
      if (!widgetSavePending) {
        const needRemoteReload = !widgetSaveFailed && pendingRemoteWidgetReload && deferredWidgetSnapshot === null;
        if (!widgetSaveFailed && deferredWidgetSnapshot !== null) {
          acceptWidgetSnapshot(deferredWidgetSnapshot);
          renderWidgets();
        }
        deferredWidgetSnapshot = null;
        pendingRemoteWidgetReload = false;
        widgetSaveFailed = false;
        if (needRemoteReload) {
          loadWidgetsData().then(() => renderWidgets());
        }
      }
    }
  });
  widgetSaveQueue = task.catch(() => {});
  return task;
}

function getWidgetDataNeeds() {
  const monId = getCurrentMonitorId();
  const types = new Set(placedWidgets.filter((w) => isWidgetVisibleOnMonitor(w, monId)).map((w) => w.type));
  return {
    agenda: types.has("calendar"),
    todos: types.has("tasks"),
    clipboard: types.has("clipboard"),
    weather: types.has("weather") || types.has("mond_weather") || types.has("sun_cycle") || types.has("mist_weather"),
    brightness: types.has("bright_ctrl"),
    media: types.has("bloom_media") || types.has("media") || types.has("mond_media") || types.has("mist_listening") || types.has("mist_visualizer"),
    mediaThumb: types.has("media") || placedWidgets.some(w => isWidgetVisibleOnMonitor(w, monId) && w.type === "bloom_media" && w.opts?.refStyle !== "wave"),
    bin: types.has("mond_bin")
  };
}

async function fetchAgenda() {
  loadedWidgetSources.agenda = true;
  lastAgendaFetchedAt = Date.now();
  const d = new Date();
  const res = await invoke("get_calendar_agenda", {
    year: d.getFullYear(),
    month: d.getMonth() + 1,
    day: d.getDate()
  }).catch(() => null);
  if (!getWidgetDataNeeds().agenda) {
    calendarEvents = [];
    loadedWidgetSources.agenda = false;
    return;
  }
  calendarEvents = Array.isArray(res?.events) ? res.events : [];
  if (viewMode === "widgets" && widgetsCanvas && widgetsCanvas.children.length > 0) {
    updateWidgetsTick("agenda");
  }
}

async function fetchWidgetTodos() {
  loadedWidgetSources.todos = true;
  try {
    const raw = await invoke("load_data_file", { filename: "todo.txt" });
    const parsed = raw ? JSON.parse(raw) : [];
    widgetTodos = Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    widgetTodos = [];
  }
  if (!getWidgetDataNeeds().todos) {
    widgetTodos = [];
    loadedWidgetSources.todos = false;
    return;
  }
  if (viewMode === "widgets" && widgetsCanvas && widgetsCanvas.children.length > 0) {
    updateWidgetsTick("tasks");
  }
}

async function fetchWidgetClipboard() {
  loadedWidgetSources.clipboard = true;
  try {
    const raw = await invoke("load_data_file", { filename: "clipboard.txt" });
    const parsed = raw ? JSON.parse(raw) : [];
    widgetClipboard = Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    widgetClipboard = [];
  }
  if (!getWidgetDataNeeds().clipboard) {
    widgetClipboard = [];
    loadedWidgetSources.clipboard = false;
    return;
  }
  if (viewMode === "widgets" && widgetsCanvas && widgetsCanvas.children.length > 0) {
    updateWidgetsTick("clipboard");
  }
}

async function fetchWidgetWeather() {
  loadedWidgetSources.weather = true;
  try {
    const raw = await invoke("load_data_file", { filename: "weather.txt" });
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed && typeof parsed === "object") widgetWeather = parsed;
  } catch (_) {}
  if (!getWidgetDataNeeds().weather) {
    widgetWeather = null;
    loadedWidgetSources.weather = false;
    return;
  }
  if (viewMode === "widgets" && widgetsCanvas && widgetsCanvas.children.length > 0) {
    updateWidgetsTick("weather");
  }
}

async function fetchInitialBrightness() {
  loadedWidgetSources.brightness = true;
  const st = await invoke("get_display_brightness").catch(() => null);
  if (!getWidgetDataNeeds().brightness) {
    loadedWidgetSources.brightness = false;
    return;
  }
  if (st && Number.isFinite(Number(st.level))) {
    displayBrightness = Math.max(0, Math.min(100, Math.round(Number(st.level))));
    if (viewMode === "widgets" && widgetsCanvas && widgetsCanvas.children.length > 0) {
      updateWidgetsTick("brightness");
    }
  }
}

async function fetchRecycleBinStatus() {
  if (viewMode !== "widgets" || isDesktopPaused) return;
  if (!getWidgetDataNeeds().bin) return;
  const st = await invoke("get_recycle_bin_status").catch(() => null);
  if (st && typeof st === "object") {
    const changed = st.count !== recycleBinStatus.count || st.size_bytes !== recycleBinStatus.size_bytes || st.is_full !== recycleBinStatus.is_full;
    recycleBinStatus = {
      is_full: !!st.is_full,
      count: Number(st.count) || 0,
      size_bytes: Number(st.size_bytes) || 0
    };
    if (changed && widgetsCanvas && widgetsCanvas.children.length > 0) {
      updateWidgetsTick("bin");
    }
  }
}

function syncBinPolling() {
  const shouldPoll = viewMode === "widgets" && !isDesktopPaused && getWidgetDataNeeds().bin;
  if (shouldPoll) {
    if (!binPollTimer) {
      fetchRecycleBinStatus();
      binPollTimer = setInterval(fetchRecycleBinStatus, 15000);
    }
  } else if (binPollTimer) {
    clearInterval(binPollTimer);
    binPollTimer = null;
  }
}

const MEDIA_WIDGET_TYPES = new Set(["media", "mond_media", "mist_listening", "mist_visualizer", "bloom_media"]);
const VISUALIZER_WIDGET_TYPES = new Set(["mist_visualizer", "bloom_media"]);
const TIMER_WIDGET_TYPES = new Set([
  "clock", "digital", "flip_clock", "world", "calendar", "month", "countdown",
  "sun_cycle", "moon_phase", "bloom_clock", "bloom_day", "mist_clock", "mist_weather",
  "mond_clock", "robot_day", "robot_date", "mond_media", "mist_visualizer"
]);

function isMonitorCoveredByWallpaperStatus() {
  const monId = getCurrentMonitorId();
  if (coveredMonitorIds.has(monId)) {
    return true;
  }
  const monInfo = getMonitorById(monId);
  const allStatuses = Array.isArray(activeThemeState?.all_wallpaper_statuses)
    ? activeThemeState.all_wallpaper_statuses
    : [];
  const matched = allStatuses.find((s) =>
    (s?.monitor_id && s.monitor_id === monId) ||
    (monInfo && Number.isInteger(monInfo.index) && s?.monitor_index === monInfo.index)
  );
  if (matched) return matched.paused_reason === "fullscreen";
  const monState = getEffectiveMonitorThemeState(monId);
  const wp = monState?.wallpaper_status;
  if (wp && (!wp.monitor_id || wp.monitor_id === monId)) {
    return wp.paused_reason === "fullscreen";
  }
  const rootWp = activeThemeState?.wallpaper_status;
  if (rootWp && (!rootWp.monitor_id || rootWp.monitor_id === monId)) {
    return rootWp.paused_reason === "fullscreen";
  }
  return false;
}

function computeDesktopPaused() {
  return document.hidden || Boolean(hwSnapshot.fullscreen_hidden) || isMonitorCoveredByWallpaperStatus();
}

function needsSecondPrecisionTick() {
  const monId = getCurrentMonitorId();
  const mediaPlaying = Boolean(widgetMedia?.has_session && widgetMedia?.playing);
  return placedWidgets.some((w) => {
    if (!isWidgetVisibleOnMonitor(w, monId)) return false;
    if (w.type === "clock") return w.opts?.showSeconds !== false;
    if (w.type === "digital") return Boolean(w.opts?.showSeconds);
    if (w.type === "stopwatch") return Boolean(stopwatchStates.get(w.id)?.running);
    if (w.type === "mond_media" || w.type === "mist_visualizer") return mediaPlaying;
    return false;
  });
}

function getDesiredWidgetTickIntervalMs() {
  if (viewMode !== "widgets" || isDesktopPaused) return 0;
  if (needsSecondPrecisionTick()) return 1000;
  const monId = getCurrentMonitorId();
  const hasAnyTimerWidget = placedWidgets.some(
    (w) => isWidgetVisibleOnMonitor(w, monId) && TIMER_WIDGET_TYPES.has(w.type)
  );
  return hasAnyTimerWidget ? 15000 : 0;
}

function syncWidgetTickTimer() {
  const desiredMs = getDesiredWidgetTickIntervalMs();
  if (desiredMs === 0) {
    if (widgetTickTimer) {
      clearInterval(widgetTickTimer);
      widgetTickTimer = null;
      widgetTickIntervalMs = 0;
    }
    return;
  }
  if (widgetTickTimer && widgetTickIntervalMs === desiredMs) return;
  if (widgetTickTimer) {
    clearInterval(widgetTickTimer);
    widgetTickTimer = null;
  }
  widgetTickIntervalMs = desiredMs;
  widgetTickTimer = setInterval(() => {
    if (!isDesktopPaused) updateWidgetsTick("timer");
  }, desiredMs);
}

function reportVisualizerDemand() {
  if (viewMode !== "widgets") return;
  const monId = getCurrentMonitorId();
  const hasVisibleVis = placedWidgets.some(
    (w) => isWidgetVisibleOnMonitor(w, monId) && VISUALIZER_WIDGET_TYPES.has(w.type)
  );
  const audioPlaying = Boolean((widgetMedia?.has_session && widgetMedia?.playing) || Number(hwSnapshot.audio_peak) > 0);
  const active = !isDesktopPaused && hasVisibleVis && audioPlaying;
  if (active === lastVisualizerDemand) return;
  lastVisualizerDemand = active;
  invoke("set_visualizer_demand", { active }).catch(() => {});
}

let mediaSourceEpoch = 0;
let mediaFetchInFlight = false;
let lastMediaRequestAt = -Infinity;

async function fetchWidgetMedia() {
  if (viewMode !== "widgets" || isDesktopPaused) return;
  const needs = getWidgetDataNeeds();
  if (!needs.media) return;
  if (mediaFetchInFlight) return;
  mediaFetchInFlight = true;
  lastMediaRequestAt = performance.now();
  const sourceEpoch = mediaSourceEpoch;
  try {
    const res = await invoke("get_system_media", {
      knownSongKey: lastWidgetSongKey,
      includeThumb: needs.mediaThumb
    }).catch(() => null);
    if (sourceEpoch !== mediaSourceEpoch || !getWidgetDataNeeds().media) return;
    if (res) {
      lastMediaFetchedAt = performance.now();
      if (res.has_session) lastWidgetSongKey = `${res.title}|${res.artist}`;
      else lastWidgetSongKey = null;
      if (!needs.mediaThumb) {
        res.thumbnail_b64 = "";
      } else if (
        res.has_session &&
        !res.thumbnail_b64 &&
        widgetMedia?.has_session &&
        widgetMedia.title === res.title &&
        widgetMedia.artist === res.artist &&
        widgetMedia.thumbnail_b64
      ) {
        res.thumbnail_b64 = widgetMedia.thumbnail_b64;
      }
      widgetMedia = res;
    } else if (!widgetMedia) {
      widgetMedia = { has_session: false, playing: false };
    }
    const sig = widgetMedia
      ? `${widgetMedia.has_session ? 1 : 0}|${widgetMedia.playing ? 1 : 0}|${widgetMedia.title || ""}|${widgetMedia.artist || ""}|${widgetMedia.thumbnail_b64 ? 1 : 0}|${Math.round(widgetMedia.duration_secs || 0)}`
      : "none";
    if (sig !== lastWidgetMediaSig) {
      lastWidgetMediaSig = sig;
      if (widgetsCanvas && widgetsCanvas.children.length > 0) {
        updateWidgetsTick("media");
      }
    } else if (widgetsCanvas && widgetsCanvas.children.length > 0) {
      syncMondMediaProgressInPlace();
      syncMistVisualizerProgressInPlace();
    }
    syncMediaPolling();
    syncWidgetTickTimer();
    reportVisualizerDemand();
  } finally { mediaFetchInFlight = false; }
}

function syncMediaPolling() {
  const needs = getWidgetDataNeeds();
  const active = viewMode === "widgets" && !isDesktopPaused && needs.media;
  if (!active) {
    if (mediaPollTimer) {
      clearInterval(mediaPollTimer);
      mediaPollTimer = null;
    }
    return;
  }
  if (!widgetMedia || (needs.mediaThumb && widgetMedia.has_session && !widgetMedia.thumbnail_b64 && !lastWidgetSongKey)) {
    if (!mediaFetchInFlight && performance.now() - lastMediaRequestAt >= 1500) fetchWidgetMedia();
  }
  if (widgetMedia?.playing) {
    if (!mediaPollTimer) {
      mediaPollTimer = setInterval(fetchWidgetMedia, 5000);
    }
  } else if (mediaPollTimer) {
    clearInterval(mediaPollTimer);
    mediaPollTimer = null;
  }
}

async function syncWidgetDataSources() {
  if (viewMode !== "widgets") return;
  const needs = getWidgetDataNeeds();
  const tasks = [];

  if (!needs.agenda) {
    calendarEvents = [];
    loadedWidgetSources.agenda = false;
    if (agendaTimer) {
      clearInterval(agendaTimer);
      agendaTimer = null;
    }
  } else {
    if (!isDesktopPaused && (!loadedWidgetSources.agenda || Date.now() - lastAgendaFetchedAt >= 5 * 60 * 1000)) {
      tasks.push(fetchAgenda());
    }
    if (!isDesktopPaused) {
      if (!agendaTimer) agendaTimer = setInterval(fetchAgenda, 5 * 60 * 1000);
    } else if (agendaTimer) {
      clearInterval(agendaTimer);
      agendaTimer = null;
    }
  }

  if (!needs.todos) {
    widgetTodos = [];
    loadedWidgetSources.todos = false;
  } else if (!loadedWidgetSources.todos) {
    tasks.push(fetchWidgetTodos());
  }

  if (!needs.clipboard) {
    widgetClipboard = [];
    loadedWidgetSources.clipboard = false;
  } else if (!loadedWidgetSources.clipboard) {
    tasks.push(fetchWidgetClipboard());
  }

  if (!needs.weather) {
    widgetWeather = null;
    loadedWidgetSources.weather = false;
  } else if (!loadedWidgetSources.weather) {
    tasks.push(fetchWidgetWeather());
  }

  if (!needs.brightness) {
    loadedWidgetSources.brightness = false;
  } else if (!loadedWidgetSources.brightness) {
    tasks.push(fetchInitialBrightness());
  }

  if (!needs.media) {
    widgetMedia = null;
    lastWidgetSongKey = null;
    lastWidgetMediaSig = "";
  } else if (!needs.mediaThumb && widgetMedia?.thumbnail_b64) {
    widgetMedia.thumbnail_b64 = "";
  } else if (needs.mediaThumb && widgetMedia?.has_session && !widgetMedia.thumbnail_b64) {
    lastWidgetSongKey = null;
  }

  syncMediaPolling();
  syncBinPolling();

  if (tasks.length > 0) {
    await Promise.all(tasks);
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

function showUndoToast(msg, allowUndo = true) {
  const msgEl = document.getElementById("widgetToastMsg");
  const undoBtn = document.getElementById("btnWidgetUndo");
  if (!widgetToast || !msgEl) return;
  msgEl.textContent = msg;
  if (undoBtn) undoBtn.hidden = !allowUndo;
  setAnimatedHidden(widgetToast, false);
  clearTimeout(undoToastTimer);
  undoToastTimer = setTimeout(() => {
    setAnimatedHidden(widgetToast, true, () => {
      if (allowUndo) lastDeleted = null;
    });
  }, allowUndo ? 4500 : 2600);
  scheduleSyncRects();
}

function deleteWidgetById(wid) {
  const idx = placedWidgets.findIndex((x) => x.id === wid);
  if (idx < 0) return;
  const removed = placedWidgets.splice(idx, 1)[0];
  flipPrevState.delete(wid);
  stopwatchStates.delete(wid);
  calcStates.delete(wid);
  lastDeleted = { widget: removed, index: idx };
  if (editingWidgetId === wid) closeWidgetEditor();
  saveWidgetsData().then(() => invoke("sync_widget_windows").catch(() => {}));
  renderWidgets();
  if (!widgetGallery.hidden) renderGallery();
  showUndoToast(`Đã xóa "${removed.title || getWidgetMeta(removed.type).title}"`);
}

// ============================================================
// FORMATTERS & WIDGET RENDER HELPERS
// ============================================================
function fmtMmSs(secs) {
  const s = Math.max(0, Math.floor(Number(secs) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
}

function fmtStopwatchMs(ms) {
  const safe = Math.max(0, Math.floor(ms));
  const totalSec = Math.floor(safe / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const millis = safe % 1000;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${String(millis).padStart(3, "0")}`;
}

function parseHHMMToMinutes(str, fallbackMins) {
  const m = String(str || "").match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return fallbackMins;
  return Math.max(0, Math.min(1439, Number(m[1]) * 60 + Number(m[2])));
}

function getMoonCycleInfo(now) {
  const synodicDays = 29.53058867;
  const epochMs = Date.UTC(2000, 0, 6, 18, 14, 0);
  let ageDays = ((now.getTime() - epochMs) / 86400000) % synodicDays;
  if (ageDays < 0) ageDays += synodicDays;
  const phase = ageDays / synodicDays;
  const illum = Math.round(((1 - Math.cos(2 * Math.PI * phase)) / 2) * 100);
  const lunarDay = Math.min(30, Math.floor(ageDays) + 1);
  let name = "Trăng tròn";
  if (phase < 0.04 || phase >= 0.96) name = "Trăng non";
  else if (phase < 0.21) name = "Trăng lưỡi liềm đầu";
  else if (phase < 0.29) name = "Bán nguyệt đầu";
  else if (phase < 0.46) name = "Trăng khuyết đầu";
  else if (phase < 0.54) name = "Trăng tròn";
  else if (phase < 0.71) name = "Trăng khuyết cuối";
  else if (phase < 0.79) name = "Bán nguyệt cuối";
  else name = "Trăng lưỡi liềm cuối";
  return { phase, illum, lunarDay, name };
}

function buildMoonPhaseSvg(phase) {
  // Parametric SVG moon disc with accurate illuminated limb
  const r = 22;
  const cx = 24;
  const cy = 24;
  const waxing = phase <= 0.5;
  const rx = Math.abs(Math.cos(2 * Math.PI * phase)) * r;
  const sweepOuter = waxing ? 1 : 0;
  const sweepInner = (phase < 0.25 || (phase >= 0.5 && phase < 0.75))
    ? (waxing ? 0 : 1)
    : (waxing ? 1 : 0);
  const d = `M ${cx} ${cy - r} A ${r} ${r} 0 0 ${sweepOuter} ${cx} ${cy + r} A ${rx.toFixed(2)} ${r} 0 0 ${sweepInner} ${cx} ${cy - r} Z`;
  const isFull = phase >= 0.48 && phase <= 0.52;
  return `
    <svg class="wc-moon-svg" viewBox="0 0 48 48" style="width:100%;height:100%;display:block" aria-hidden="true">
      <circle cx="${cx}" cy="${cy}" r="24" fill="rgba(12,16,28,0.82)"/>
      ${isFull
        ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#f8fafc" opacity="0.94"/>`
        : (phase > 0.02 && phase < 0.98 ? `<path d="${d}" fill="#f8fafc" opacity="0.94"/>` : "")}
    </svg>
  `;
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

function getMediaLivePosSecs() {
  if (!widgetMedia || !widgetMedia.has_session) return 0;
  const base = Number(widgetMedia.position_secs) || 0;
  const dur = Number(widgetMedia.duration_secs) || 0;
  if (!widgetMedia.playing || !lastMediaFetchedAt) return base;
  const elapsed = Math.max(0, (performance.now() - lastMediaFetchedAt) / 1000);
  const pos = base + elapsed;
  return dur > 0 ? Math.min(dur, pos) : pos;
}

function fmtMediaTime(secs) {
  const s = Math.max(0, Math.floor(Number(secs) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, "0")}`;
}

function cleanMediaArtistTitle(media) {
  const artist = String(media?.artist || "").trim();
  let title = String(media?.title || "").trim();
  if (artist && title) {
    const lowArtist = artist.toLowerCase();
    let stripped = true;
    while (stripped) {
      stripped = false;
      const lowTitle = title.toLowerCase();
      for (const sep of [" - ", " \u2013 "]) {
        const prefix = lowArtist + sep;
        if (lowTitle.startsWith(prefix)) {
          title = title.slice(prefix.length).trim();
          stripped = true;
          break;
        }
      }
    }
  }
  return { artist, title };
}

function getMistShortWeatherLabel(code, isDay = 1, lang = "en") {
  const info = decodeWidgetWeather(code, isDay);
  const viMap = {
    w_sun: "NẮNG",
    w_moon: "QUANG MÂY",
    w_cloud_sun: "CÓ MÂY",
    w_cloud: "NHIỀU MÂY",
    w_fog: "SƯƠNG MÙ",
    w_rain: "MƯA",
    w_snow: "TUYẾT",
    w_storm: "DÔNG"
  };
  const enMap = {
    w_sun: "CLEAR",
    w_moon: "CLEAR",
    w_cloud_sun: "PARTLY CLOUDY",
    w_cloud: "CLOUDY",
    w_fog: "MIST",
    w_rain: "RAIN",
    w_snow: "SNOW",
    w_storm: "STORM"
  };
  return (lang === "vi" ? viMap : enMap)[info.icon] || (lang === "vi" ? "ỔN ĐỊNH" : "FAIR");
}

function buildMistWeatherFxSvg() {
  return `
    <svg class="wc-mw-fx" viewBox="0 0 270 148" fill="none" aria-hidden="true">
      <path d="M22 112C64 96 102 120 144 108C184 96 218 114 250 101" stroke="rgba(255,255,255,0.22)" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M22 112C64 96 102 120 144 108C184 96 218 114 250 101" stroke="rgba(255,255,255,0.82)" stroke-width="1.3" stroke-linecap="round"/>
      <path class="wc-mw-star" d="M88 30l1.3 3.4 3.4 1.3-3.4 1.3-1.3 3.4-1.3-3.4-3.4-1.3 3.4-1.3Z" fill="#fef08a" opacity="0.92"/>
      <path class="wc-mw-star" d="M168 22l1.1 2.9 2.9 1.1-2.9 1.1-1.1 2.9-1.1-2.9-2.9-1.1 2.9-1.1Z" fill="#ffffff" opacity="0.88"/>
      <path class="wc-mw-star" d="M204 48l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1Z" fill="#fde68a" opacity="0.85"/>
      <circle class="wc-mw-star" cx="68" cy="48" r="1.4" fill="#ffffff" opacity="0.82"/>
      <circle class="wc-mw-star" cx="114" cy="24" r="1.3" fill="#fde68a" opacity="0.84"/>
      <circle class="wc-mw-star" cx="138" cy="36" r="1.1" fill="#ffffff" opacity="0.76"/>
      <circle class="wc-mw-star" cx="152" cy="18" r="1.2" fill="#fef08a" opacity="0.78"/>
      <circle class="wc-mw-star" cx="188" cy="34" r="1.3" fill="#ffffff" opacity="0.8"/>
      <circle class="wc-mw-star" cx="218" cy="64" r="1.2" fill="#fde68a" opacity="0.74"/>
    </svg>
  `;
}

function syncMistVisualizerSpectrum() {
  const cards = document.querySelectorAll('.widget-card[data-wtype="mist_visualizer"], .widget-card[data-wtype="bloom_media"]');
  if (!cards.length) return;
  const mutedOrIdle = isDesktopPaused || !hwSnapshot.audio_peak;
  const spec = Array.isArray(hwSnapshot.audio_spectrum) ? hwSnapshot.audio_spectrum : [];
  cards.forEach((card) => {
    const line = card.querySelector(".wc-bloom-wave polyline");
    if (line) {
      const points = Array.from({length:65}, (_,i) => {
        const amplitude = mutedOrIdle ? 0 : Math.max(0, Math.min(1, (Number(spec[Math.min(15,Math.floor(i / 4))]) || 0) / 100));
        return `${i * 7.5},${(24 + (i % 2 ? -1 : 1) * amplitude * 21 * Math.sin(i * Math.PI / 64)).toFixed(2)}`;
      }).join(" ");
      if (line.getAttribute("points") !== points) line.setAttribute("points", points);
    }
    const bars = card.querySelectorAll(".wc-mv-bar");
    bars.forEach((bar, idx) => {
      if (mutedOrIdle) {
        bar.style.transform = "scaleY(0.05)";
        return;
      }
      const i = Number(bar.dataset.barIdx ?? idx);
      const u = i / 63;
      const dist = Math.abs(i - 31.5) / 31.5;
      const fIdx = dist * 15;
      const b0 = Math.floor(fIdx);
      const b1 = Math.min(15, b0 + 1);
      const frac = fIdx - b0;
      const raw = (Number(spec[b0]) || 0) * (1 - frac) + (Number(spec[b1]) || 0) * frac;
      const norm = Math.max(0, Math.min(1, raw / 100));
      const edgeTaper = Math.pow(Math.sin(Math.PI * u), 1.2);
      const lobe = 0.62 + 0.38 * Math.pow(Math.sin(Math.PI * 2 * u), 2);
      const env = Math.min(1, (edgeTaper * lobe) / 0.76);
      const s = Math.max(0.06, Math.min(1.0, 0.06 + env * (0.09 + 0.85 * Math.pow(norm, 0.78))));
      bar.style.transform = `scaleY(${s.toFixed(3)})`;
    });
  });
}

function syncMistVisualizerProgressInPlace() {
  const cards = document.querySelectorAll('.widget-card[data-wtype="mist_visualizer"]');
  if (!cards.length) return;
  const hasSession = !!(widgetMedia && widgetMedia.has_session);
  const dur = hasSession ? (Number(widgetMedia.duration_secs) || 0) : 0;
  const pos = hasSession ? getMediaLivePosSecs() : 0;
  const ratio = dur > 0 ? Math.max(0, Math.min(1, pos / dur)) : 0;
  cards.forEach((card) => {
    const elEl = card.querySelector(".wc-mv-elapsed");
    const durEl = card.querySelector(".wc-mv-dur");
    const fillEl = card.querySelector(".wc-mv-fill");
    const dotEl = card.querySelector(".wc-mv-dot");
    if (elEl) elEl.textContent = fmtMediaTime(pos);
    if (durEl) durEl.textContent = fmtMediaTime(dur);
    if (fillEl) fillEl.style.transform = `scaleX(${ratio.toFixed(4)})`;
    if (dotEl) dotEl.style.left = `${(ratio * 100).toFixed(2)}%`;
  });
}

function syncMondMediaProgressInPlace() {
  if (typeof syncReferenceLyricsInPlace === "function") syncReferenceLyricsInPlace();
  if (!widgetMedia?.has_session) return;
  const dur = Number(widgetMedia.duration_secs) || 0;
  const pos = getMediaLivePosSecs();
  const ratio = dur > 0 ? Math.max(0, Math.min(1, pos / dur)) : 0;
  document.querySelectorAll('.widget-card[data-wtype="mond_media"]').forEach((card) => {
    const bar = card.querySelector(".wc-mm-bar");
    const posEl = card.querySelector(".wc-mm-pos");
    const remEl = card.querySelector(".wc-mm-rem");
    if (bar) bar.style.setProperty("--p", ratio.toFixed(4));
    if (posEl) posEl.textContent = fmtMmSs(pos);
    if (remEl) remEl.textContent = dur > 0 ? `-${fmtMmSs(Math.max(0, dur - pos))}` : "--:--";
  });
}

function buildWidgetInnerHtml(w) {
  const now = new Date();
  const referenceHtml = typeof buildReferenceWidgetHtml === "function" ? buildReferenceWidgetHtml(w, now) : null;
  if (referenceHtml !== null) return referenceHtml;
  const pad = (n) => String(n).padStart(2, "0");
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

  // ── 0A. MISTY ICON RAIL ─────────────────────────────────────
  if (w.type === "mist_rail") {
    const btns = normalizeRailButtons(opts.railButtons);
    return `
      <div class="wc-mrail">
        ${btns.map((btn, idx) => `
          <button type="button" class="wc-mrail-btn" data-mrail-idx="${idx}" data-mrail-act="${escapeHtml(btn.kind === "builtin" ? btn.target : btn.id)}" title="${escapeHtml(btn.label)}" aria-label="${escapeHtml(btn.label)}">${widIcon(btn.icon || "rail_web")}</button>
        `).join("")}
      </div>
    `;
  }

  // ── 0B. MISTY NOW LISTENING ─────────────────────────────────
  if (w.type === "mist_listening") {
    const lang = opts.lang === "vi" ? "vi" : "en";
    const hasSession = !!(widgetMedia && widgetMedia.has_session);
    const { artist, title } = cleanMediaArtistTitle(hasSession ? widgetMedia : null);
    const heading = lang === "vi" ? "Đang phát nhạc:" : "Now you're listening:";
    const artistLine = artist || (lang === "vi" ? "Nhạc hệ thống" : "System Media");
    const subLine = title || (lang === "vi" ? "Sẵn sàng phát nhạc" : "Ready to play");
    const playing = !!(hasSession && widgetMedia.playing && !isDesktopPaused);
    return `
      <div class="wc-mlist${playing ? " is-playing" : ""}" data-media-act="play_pause" role="button" tabindex="0" title="Phát / Tạm dừng" aria-label="${escapeHtml(heading)}">
        <div class="wc-mlist-top">
          <span class="wc-mlist-ico">${widIcon("headphones")}</span>
          <span class="wc-mlist-waves" aria-hidden="true">
            <svg viewBox="0 0 185 32" fill="none" aria-hidden="true">
              <g class="wc-mlist-wgrp wc-mlist-wgrp-1" fill="none" stroke="currentColor" stroke-width="1.25">
                <circle cx="10" cy="17" r="5.2"/>
                <circle cx="22" cy="11" r="4.1"/>
                <circle cx="34" cy="9" r="3.2"/>
                <circle cx="45" cy="12" r="2.8"/>
                <circle cx="55" cy="17" r="2.6"/>
                <circle cx="64" cy="22" r="2.4"/>
                <circle cx="73" cy="24" r="2.2"/>
                <circle cx="82" cy="22" r="2.1"/>
              </g>
              <g class="wc-mlist-wgrp wc-mlist-wgrp-2" fill="none" stroke="currentColor" stroke-width="1.25">
                <circle cx="91" cy="17" r="2"/>
                <circle cx="100" cy="12" r="1.9"/>
                <circle cx="109" cy="9" r="1.8"/>
                <circle cx="118" cy="11" r="1.7"/>
                <circle cx="127" cy="16" r="1.6"/>
                <circle cx="135" cy="21" r="1.5"/>
                <circle cx="143" cy="23" r="1.45"/>
              </g>
              <g class="wc-mlist-wgrp wc-mlist-wgrp-3" fill="none" stroke="currentColor" stroke-width="1.25">
                <circle cx="151" cy="21" r="1.35"/>
                <circle cx="158" cy="17" r="1.3"/>
                <circle cx="164" cy="13" r="1.2"/>
                <circle cx="170" cy="11" r="1.15"/>
                <circle cx="175" cy="13" r="1.1"/>
                <circle cx="179" cy="16" r="1"/>
                <circle cx="182" cy="19" r="0.9"/>
              </g>
            </svg>
          </span>
        </div>
        <div class="wc-mlist-meta">
          <span class="wc-mlist-lbl">${escapeHtml(heading)}</span>
          <span class="wc-mlist-artist">${escapeHtml(artistLine)}</span>
          <span class="wc-mlist-sub">${escapeHtml(subLine)}</span>
        </div>
      </div>
    `;
  }

  if (w.type === "bloom_clock" || w.type === "bloom_day") {
    const lang = opts.lang === "vi" ? "vi" : "en";
    const hour = opts.hour12 ? (now.getHours() % 12 || 12) : now.getHours();
    const text = w.type === "bloom_clock" ? `${pad(hour)}:${pad(now.getMinutes())}${opts.hour12 ? (now.getHours() >= 12 ? " PM" : " AM") : ""}`
      : (lang === "vi" ? DAYS_VI[now.getDay()] : DAYS_EN_TITLE[now.getDay()]);
    return `<div class="wc-bloom-script">${escapeHtml(text)}</div>`;
  }
  if (w.type === "bloom_media") {
    const session = widgetMedia?.has_session;
    const {artist, title} = cleanMediaArtistTitle(session ? widgetMedia : null);
    const playing = session && widgetMedia.playing;
    return `<div class="wc-bloom-wave"><svg viewBox="0 0 480 48" preserveAspectRatio="none" aria-hidden="true"><polyline points="0,24 480,24" /></svg></div>
      <div class="wc-bloom-player"><div class="wc-bloom-art">${widIcon("media")}</div><div class="wc-bloom-meta">
      <div class="wc-bloom-title">${escapeHtml(title || "Chưa phát nhạc")}</div><div class="wc-bloom-artist">${escapeHtml(artist || "Mở nhạc trên máy để bắt đầu")}</div>
      <div class="wc-bloom-controls">${[["prev","Bài trước"],["play_pause",playing ? "Tạm dừng" : "Phát"],["next","Bài tiếp"]].map(([action,label]) => `<button type="button" class="wc-media-btn" data-media-act="${action}" title="${label}" aria-label="${label}" ${session ? "" : "disabled"}>${widIcon(action === "play_pause" ? (playing ? "pause" : "play") : action,"dw-svg-sm")}</button>`).join("")}</div></div></div>`;
  }

  // ── 0C. MISTY CALLIGRAPHY CLOCK ─────────────────────────────
  if (w.type === "mist_clock") {
    const lang = opts.lang === "vi" ? "vi" : "en";
    const use12 = !!opts.hour12;
    const rawHr = now.getHours();
    const dispHr = use12 ? (rawHr % 12 || 12) : rawHr;
    const ampm = use12 ? ` ${rawHr >= 12 ? "PM" : "AM"}` : "";
    const dayLabel = lang === "vi" ? DAYS_VI[now.getDay()] : DAYS_EN_TITLE[now.getDay()];
    const timeStr = `${pad(dispHr)}:${pad(now.getMinutes())}${ampm}`;
    return `
      <div class="wc-mclock">
        <div class="wc-mclock-day">${escapeHtml(dayLabel)}</div>
        <div class="wc-mclock-row">
          <span class="wc-mclock-tick" aria-hidden="true"></span>
          <div class="wc-mclock-time tabular">${escapeHtml(timeStr)}</div>
          <span class="wc-mclock-tick" aria-hidden="true"></span>
        </div>
      </div>
    `;
  }

  // ── 0D. MISTY VOLUMETRIC WEATHER ────────────────────────────
  if (w.type === "mist_weather") {
    const lang = opts.lang === "vi" ? "vi" : "en";
    const wd = widgetWeather || {};
    const rawTemp = wd.tempC ?? wd.temp;
    const isF = widSettings.weatherUnit === "F";
    const hasValidTemp = Boolean(
      widgetWeather &&
      rawTemp !== null &&
      rawTemp !== undefined &&
      rawTemp !== "" &&
      Number.isFinite(Number(rawTemp))
    );
    let tempStr = isF ? "--°F" : "--°C";
    if (hasValidTemp) {
      const val = isF ? Math.round((Number(rawTemp) * 9) / 5 + 32) : Math.round(Number(rawTemp));
      tempStr = `${val}${isF ? "°F" : "°C"}`;
    }
    const dateText = lang === "vi"
      ? `${now.getDate()} THÁNG ${now.getMonth() + 1}`
      : `${now.getDate()} ${MONTHS_EN_FULL[now.getMonth()]}`;
    const condAndDate = hasValidTemp
      ? `${getMistShortWeatherLabel(wd.wmoCode ?? wd.code ?? 0, wd.isDay ?? 1, lang)} · ${dateText}`
      : `${lang === "vi" ? "CHƯA CÓ THỜI TIẾT" : "NO WEATHER"} · ${dateText}`;
    return `
      <div class="wc-mw">
        <div class="wc-mw-stage">
          <img class="wc-mw-cloud-img" src="assets/mist-cloud.png" alt="" draggable="false" />
          ${buildMistWeatherFxSvg(w.id)}
        </div>
        <div class="wc-mw-meta">
          <span class="wc-mw-sep" aria-hidden="true"></span>
          <div class="wc-mw-info">
            <div class="wc-mw-temp tabular">${escapeHtml(tempStr)}</div>
            <svg class="wc-mw-flourish" viewBox="0 0 72 6" fill="none" aria-hidden="true"><path d="M2 3.5C22 1.2 48 1.2 70 4" stroke="currentColor" stroke-width="1.15" stroke-linecap="round"/></svg>
            <div class="wc-mw-date">${escapeHtml(condAndDate)}</div>
          </div>
        </div>
      </div>
    `;
  }

  // ── 0E. MISTY 64-BAR FFT VISUALIZER ─────────────────────────
  if (w.type === "mist_visualizer") {
    const lang = opts.lang === "vi" ? "vi" : "en";
    const hasSession = !!(widgetMedia && widgetMedia.has_session);
    const playing = !!(hasSession && widgetMedia.playing && !isDesktopPaused);
    const dur = hasSession ? (Number(widgetMedia.duration_secs) || 0) : 0;
    const pos = hasSession ? getMediaLivePosSecs() : 0;
    const ratio = dur > 0 ? Math.max(0, Math.min(1, pos / dur)) : 0;
    const { artist, title } = cleanMediaArtistTitle(hasSession ? widgetMedia : null);
    const artistStr = artist || (lang === "vi" ? "Chưa phát nhạc" : "No media playing");
    const titleStr = title || (lang === "vi" ? "Sẵn sàng phát nhạc" : "Ready to play");
    let barsHtml = "";
    for (let i = 0; i < 64; i++) {
      barsHtml += `<span class="wc-mv-bar" data-bar-idx="${i}"></span>`;
    }
    return `
      <div class="wc-mv">
        <div class="wc-mv-stage">
          <span class="wc-mv-elapsed tabular">${fmtMediaTime(pos)}</span>
          <div class="wc-mv-wave-wrap">
            <div class="wc-mv-bars">${barsHtml}</div>
            <div class="wc-mv-track">
              <div class="wc-mv-fill" style="transform:scaleX(${ratio.toFixed(4)})"></div>
              <div class="wc-mv-dot" style="left:${(ratio * 100).toFixed(2)}%"></div>
            </div>
          </div>
          <span class="wc-mv-dur tabular">${fmtMediaTime(dur)}</span>
        </div>
        <div class="wc-mv-artist">${escapeHtml(artistStr)}</div>
        <div class="wc-mv-title">${escapeHtml(titleStr)}</div>
        <div class="wc-mv-ctrls">
          <button type="button" class="wc-media-btn wc-mv-btn" data-media-act="prev" title="Bài trước" aria-label="Previous">${widIcon("mv_prev", "dw-svg-sm")}</button>
          <button type="button" class="wc-media-btn wc-mv-btn" data-media-act="play_pause" title="Phát / Tạm dừng" aria-label="Play or pause">${widIcon(playing ? "mv_pause" : "mv_play", "dw-svg-sm")}</button>
          <button type="button" class="wc-media-btn wc-mv-btn" data-media-act="next" title="Bài tiếp" aria-label="Next">${widIcon("mv_next", "dw-svg-sm")}</button>
        </div>
      </div>
    `;
  }

  // ── 0F. ROBOT DAY (SPACED GEOMETRIC WEEKDAY) ────────────────
  if (w.type === "robot_day") {
    const lang = opts.lang === "vi" ? "vi" : "en";
    const dayText = lang === "vi" ? DAYS_VI[now.getDay()].toUpperCase() : DAYS_EN[now.getDay()];
    return `<div class="wc-rday">${escapeHtml(dayText)}</div>`;
  }

  // ── 0G. ROBOT DATE HERO (VERTICAL DAY + GIANT NUM + TIME) ───
  if (w.type === "robot_date") {
    const lang = opts.lang === "vi" ? "vi" : "en";
    const use12 = !!opts.hour12;
    const rawHr = now.getHours();
    const dispHr = use12 ? (rawHr % 12 || 12) : rawHr;
    const ampm = use12 ? ` ${rawHr >= 12 ? "PM" : "AM"}` : "";
    const sideDay = lang === "vi" ? DAYS_VI[now.getDay()].toUpperCase() : DAYS_EN[now.getDay()];
    const monthStr = lang === "vi" ? `THÁNG ${now.getMonth() + 1}` : MONTHS_EN_FULL[now.getMonth()];
    const timeStr = `${pad(dispHr)}:${pad(now.getMinutes())}${ampm}`;
    return `
      <div class="wc-rdate">
        <div class="wc-rdate-side">${escapeHtml(sideDay)}</div>
        <div class="wc-rdate-hero">
          <div class="wc-rdate-num tabular">${pad(now.getDate())}</div>
          <div class="wc-rdate-over">
            <div class="wc-rdate-month">${escapeHtml(monthStr)}</div>
            <div class="wc-rdate-time tabular">${escapeHtml(timeStr)}</div>
          </div>
        </div>
      </div>
    `;
  }

  // ── 1. MOND HERO CLOCK ──────────────────────────────────────
  if (w.type === "mond_clock") {
    const lang = opts.lang === "en" ? "en" : "vi";
    const use12 = !!opts.hour12;
    const rawHr = now.getHours();
    const dispHr = use12 ? (rawHr % 12 || 12) : rawHr;
    const ampm = use12 ? ` ${rawHr >= 12 ? "PM" : "AM"}` : "";
    const dayText = lang === "en" ? DAYS_EN[now.getDay()] : DAYS_VI[now.getDay()].toUpperCase();
    const dateText = lang === "en"
      ? `${MONTHS_EN[now.getMonth()]} ${pad(now.getDate())}, ${now.getFullYear()}`
      : `${pad(now.getDate())} THÁNG ${pad(now.getMonth() + 1)}, ${now.getFullYear()}`;
    return `
      <div class="wc-mond-clock">
        <div class="wc-mc-day">${escapeHtml(dayText)}</div>
        <div class="wc-mc-date">${escapeHtml(dateText)}</div>
        <div class="wc-mc-time tabular">- ${pad(dispHr)}:${pad(now.getMinutes())}${ampm} -</div>
      </div>
    `;
  }

  // ── 2. MOND MEDIA BAR ───────────────────────────────────────
  if (w.type === "mond_media") {
    const hasSession = !!(widgetMedia && widgetMedia.has_session);
    const title = hasSession ? (widgetMedia.title || "Không rõ bài hát") : "Chưa có nhạc";
    const artist = hasSession ? (widgetMedia.artist || widgetMedia.source_app || "Windows Media") : "Đang chờ phát nhạc";
    const dur = hasSession ? (Number(widgetMedia.duration_secs) || 0) : 0;
    const pos = hasSession ? getMediaLivePosSecs() : 0;
    const ratio = dur > 0 ? Math.max(0, Math.min(1, pos / dur)) : 0;
    const playIcon = hasSession && widgetMedia.playing ? "pause" : "play";
    return `
      <div class="wc-mond-media">
        <div class="wc-mm-top">
          <div class="wc-mm-bar" style="--p:${ratio.toFixed(4)}">
            <span class="wc-mm-fill"></span>
            <span class="wc-mm-knob"></span>
          </div>
          <div class="wc-mm-times">
            <span class="wc-mm-pos tabular">${fmtMmSs(pos)}</span>
            <span class="wc-mm-rem tabular">${dur > 0 ? `-${fmtMmSs(Math.max(0, dur - pos))}` : "--:--"}</span>
          </div>
        </div>
        <div class="wc-mm-artist">${escapeHtml(artist)}</div>
        <div class="wc-mm-title">${escapeHtml(title)}</div>
        <div class="wc-mm-ctrls">
          <button type="button" class="wc-mm-btn" data-media-act="prev" title="Bài trước" aria-label="Bài trước">${widIcon("prev", "dw-svg-sm")}</button>
          <button type="button" class="wc-mm-btn" data-media-act="play_pause" title="Phát / Tạm dừng" aria-label="Phát hoặc tạm dừng">${widIcon(playIcon, "dw-svg-sm")}</button>
          <button type="button" class="wc-mm-btn" data-media-act="next" title="Bài tiếp" aria-label="Bài tiếp">${widIcon("next", "dw-svg-sm")}</button>
        </div>
      </div>
    `;
  }

  // ── 3. MOND ORB WEATHER ─────────────────────────────────────
  if (w.type === "mond_weather") {
    const wd = widgetWeather || {};
    const isF = widSettings.weatherUnit === "F";
    const valC = Number.isFinite(Number(wd.tempC)) ? Number(wd.tempC) : 28;
    const dispTemp = isF ? Math.round((valC * 9) / 5 + 32) : Math.round(valC);
    const wInfo = decodeWidgetWeather(wd.wmoCode, wd.isDay);
    const city = String(wd.city || "CHƯA ĐỊNH VỊ").toUpperCase();
    const isNight = wd.isDay === 0;
    return `
      <div class="wc-mond-weather">
        <div class="wc-mw-orb${isNight ? " is-night" : ""}" aria-hidden="true"></div>
        <div class="wc-mw-meta">
          <div class="wc-mw-temp tabular">${dispTemp}°${isF ? "F" : "C"}</div>
          <div class="wc-mw-city">${escapeHtml(city)}</div>
          <div class="wc-mw-cond">${escapeHtml(wInfo.desc)}</div>
        </div>
      </div>
    `;
  }

  // ── 4. MOND BIN ─────────────────────────────────────────────
  if (w.type === "mond_bin") {
    const cnt = recycleBinStatus.count || 0;
    const mb = (recycleBinStatus.size_bytes || 0) / (1024 * 1024);
    const sizeText = cnt === 0 ? "Thùng rác trống" : `${cnt} mục · ${mb >= 1 ? mb.toFixed(1) : mb.toFixed(2)} MB`;
    return `
      <div class="wc-mond-bin">
        <div class="wc-mb-wrap" data-bin-open="1">
          <div class="wc-mb-info">
            <div class="wc-mb-title">${escapeHtml(customTitle || "THÙNG RÁC")}</div>
            <div class="wc-mb-sub tabular">${escapeHtml(sizeText)}</div>
          </div>
          <button type="button" class="wc-mb-ico" data-bin-hold="1" title="Bấm mở Thùng rác · Giữ 900ms để dọn sạch" aria-label="Bấm mở Thùng rác hoặc giữ để dọn sạch">
            ${widIcon("mond_bin")}
          </button>
        </div>
        <span class="wc-mb-hold" aria-hidden="true"></span>
      </div>
    `;
  }

  // ── 5. ANALOG CLOCK ─────────────────────────────────────────
  if (w.type === "clock") {
    const showSec = opts.showSeconds !== false;
    return `
      ${hdr("ĐỒNG HỒ", DAYS_VI[now.getDay()])}
      <div class="wc-analog-wrap">${buildSvgAnalogClock(now, showSec)}</div>
      <div class="wc-clock-foot">
        <span class="tabular">${pad(now.getHours())}:${pad(now.getMinutes())}${showSec ? `:${pad(now.getSeconds())}` : ""}</span>
        <span>${now.getDate()}/${now.getMonth() + 1}</span>
      </div>
    `;
  }

  // ── 6. DIGITAL CLOCK ────────────────────────────────────────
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
      <div class="wc-sub">${DAYS_VI[now.getDay()]}, ${now.getDate()}/${now.getMonth() + 1}/${now.getFullYear()}</div>
    `;
  }

  // ── 7. FLIP CLOCK 3D (LUCIAN #100) ──────────────────────────
  if (w.type === "flip_clock") {
    const use12 = !!opts.hour12;
    const rawHr = now.getHours();
    const dispHr = use12 ? (rawHr % 12 || 12) : rawHr;
    const hh = pad(dispHr);
    const mm = pad(now.getMinutes());
    const ampm = use12 ? (rawHr >= 12 ? "PM" : "AM") : "24H";
    flipPrevState.set(w.id, { hh, mm, ampm });
    return `
      ${hdr("ĐỒNG HỒ LẬT", ampm)}
      <div class="wc-flip">
        <div class="u100-row">
          <div class="u100-group">
            <span class="u100-card" data-flip-part="hh">
              <span class="u100-top"><b>${hh}</b></span>
              <span class="u100-bot"><b>${hh}</b></span>
              <span class="u100-flip-top"><b>${hh}</b></span>
              <span class="u100-flip-bot"><b>${hh}</b></span>
              <span class="u100-hinge" aria-hidden="true"></span>
            </span>
          </div>
          <span class="wc-flip-sep" aria-hidden="true"><i></i><i></i></span>
          <div class="u100-group">
            <span class="u100-card" data-flip-part="mm">
              <span class="u100-top"><b>${mm}</b></span>
              <span class="u100-bot"><b>${mm}</b></span>
              <span class="u100-flip-top"><b>${mm}</b></span>
              <span class="u100-flip-bot"><b>${mm}</b></span>
              <span class="u100-hinge" aria-hidden="true"></span>
            </span>
          </div>
        </div>
        <div class="wc-flip-sub">${ampm} · ${DAYS_VI[now.getDay()]}, ${now.getDate()}/${now.getMonth() + 1}</div>
      </div>
    `;
  }

  // ── 8. WORLD CLOCK ──────────────────────────────────────────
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

  // ── 9. CALENDAR AGENDA ──────────────────────────────────────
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

  // ── 10. MONTH CALENDAR ──────────────────────────────────────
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

  // ── 11. STOPWATCH ───────────────────────────────────────────
  if (w.type === "stopwatch") {
    let st = stopwatchStates.get(w.id);
    if (!st) {
      st = { running: false, startedAt: 0, elapsedMs: 0 };
      stopwatchStates.set(w.id, st);
    }
    const curMs = st.running ? st.elapsedMs + (performance.now() - st.startedAt) : st.elapsedMs;
    return `
      ${hdr("BẤM GIỜ")}
      <div class="wc-stopwatch">
        <div class="wc-sw-time tabular">${fmtStopwatchMs(curMs)}</div>
        <div class="wc-sw-btns">
          <button type="button" class="wc-sw-btn" data-sw-act="reset">Đặt lại</button>
          <button type="button" class="wc-sw-btn" data-sw-act="stop"${st.running ? "" : " disabled"}>Dừng</button>
          <button type="button" class="wc-sw-btn primary${st.running ? " is-active" : ""}" data-sw-act="start"${st.running ? " disabled" : ""}>Bắt đầu</button>
        </div>
      </div>
    `;
  }

  // ── 12. COUNTDOWN ───────────────────────────────────────────
  if (w.type === "countdown") {
    const eventName = (opts.eventName || "Sự kiện mới").trim();
    const defaultDate = `${now.getFullYear() + 1}-01-01`;
    const dateStr = /^\d{4}-\d{2}-\d{2}$/.test(opts.targetDate || "") ? opts.targetDate : defaultDate;
    const [ty, tm, td] = dateStr.split("-").map(Number);
    const targetDay = new Date(ty, tm - 1, td);
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const diffDays = Math.round((targetDay.getTime() - todayStart.getTime()) / 86400000);
    const barPct = diffDays <= 0 ? 100 : Math.max(4, Math.min(100, Math.round(100 - (diffDays / 365) * 100)));
    const numDisp = diffDays === 0 ? "0" : String(Math.abs(diffDays));
    const unitDisp = diffDays === 0 ? "Hôm nay!" : (diffDays > 0 ? "Ngày nữa" : "Ngày đã qua");
    return `
      ${hdr("ĐẾM NGƯỢC", `${pad(td)}/${pad(tm)}/${ty}`)}
      <div class="wc-countdown">
        <div><span class="wc-cd-num tabular">${escapeHtml(numDisp)}</span><span class="wc-cd-unit">${escapeHtml(unitDisp)}</span></div>
        <div class="wc-cd-title">${escapeHtml(eventName)}</div>
        <div class="wc-cd-bar"><i style="width:${barPct}%"></i></div>
      </div>
    `;
  }

  // ── 13. BATTERY ─────────────────────────────────────────────
  if (w.type === "battery") {
    const pct = hwSnapshot.battery_pct <= 100 ? hwSnapshot.battery_pct : 100;
    const barCls = pct <= 20 ? "bat-low" : (pct <= 50 ? "bat-mid" : "bat-ok");
    return `
      ${hdr("PIN HỆ THỐNG", hwSnapshot.is_charging ? "Đang sạc" : "Pin", hwSnapshot.is_charging ? "battery_charging" : "battery")}
      <div class="wc-big-time tabular">${pct}%</div>
      <div class="wc-bar ${barCls}"><i style="width:${pct}%"></i></div>
    `;
  }

  // ── 14. SYSTEM STATS ────────────────────────────────────────
  if (w.type === "system") {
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

  // ── 15. WEATHER LIVE (+ 3-DAY MINI FORECAST) ────────────────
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
    const showDaily = (w.size === "md" || w.size === "lg") && Array.isArray(wd.daily) && wd.daily.length > 0;
    const dailyHtml = showDaily
      ? `<div class="wc-wth-forecast">${wd.daily.slice(0, 3).map((d) => `
          <div class="wc-wf-day">
            <span>${escapeHtml(d.label || "")}</span>
            <span>${widIcon(d.icon || "w_cloud_sun", "dw-svg-sm")}</span>
            <span class="tabular">${toDisp(d.tempC)}°</span>
          </div>
        `).join("")}</div>`
      : "";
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
      ${dailyHtml}
    `;
  }

  // ── 16. SUN CYCLE ───────────────────────────────────────────
  if (w.type === "sun_cycle") {
    const wd = widgetWeather || {};
    const srStr = wd.sunrise || "05:36";
    const ssStr = wd.sunset || "17:42";
    const srMin = parseHHMMToMinutes(srStr, 5 * 60 + 36);
    const ssMin = parseHHMMToMinutes(ssStr, 17 * 60 + 42);
    const curMin = now.getHours() * 60 + now.getMinutes();
    const isDayNow = curMin >= srMin && curMin <= ssMin;
    const statusTxt = isDayNow
      ? `Còn ${Math.floor((ssMin - curMin) / 60)}g ${(ssMin - curMin) % 60}p tới hoàng hôn`
      : (curMin < srMin ? `Mọc sau ${srMin - curMin} phút` : "Đã qua hoàng hôn");
    return `
      ${hdr("MẶT TRỜI", isDayNow ? "Ban ngày" : "Ban đêm")}
      <div class="wc-sun-cycle">
        <div class="wc-sun-col">
          <span class="wc-sun-lbl">Bình minh</span>
          <span class="wc-sun-val tabular">${escapeHtml(srStr)}</span>
        </div>
        <div class="wc-sun-col">
          <span class="wc-sun-lbl">Hoàng hôn</span>
          <span class="wc-sun-val tabular">${escapeHtml(ssStr)}</span>
        </div>
      </div>
      <div class="wc-sub">${escapeHtml(statusTxt)}</div>
    `;
  }

  // ── 17. MOON PHASE ──────────────────────────────────────────
  if (w.type === "moon_phase") {
    const moon = getMoonCycleInfo(now);
    return `
      ${hdr("MẶT TRĂNG", `Ngày ${moon.lunarDay} AL`)}
      <div class="wc-moon">
        <div class="wc-moon-disc" aria-hidden="true">${buildMoonPhaseSvg(moon.phase)}</div>
        <div class="wc-moon-meta">
          <div class="wc-moon-name">${escapeHtml(moon.name)}</div>
          <div class="wc-sub tabular">Chiếu sáng ${moon.illum}%</div>
        </div>
      </div>
    `;
  }

  // ── 18. SYSTEM VOLUME CONTROL (LUCIAN #017) ─────────────────
  if (w.type === "vol_ctrl") {
    const pct = Math.max(0, Math.min(100, Number(hwSnapshot.volume_pct) || 0));
    const muted = !!hwSnapshot.volume_muted;
    const p = (pct / 100).toFixed(4);
    return `
      ${hdr("ÂM LƯỢNG", muted ? "Tắt tiếng" : `${pct}%`, muted ? "vol_mute" : "vol_ctrl")}
      <div class="wc-ctrl">
        <div class="wc-ctrl-hdr">
          <button type="button" class="wc-act-btn wc-vol-mute${muted ? " is-muted" : ""}" data-vol-mute="1" title="Bật / Tắt tiếng" aria-label="Bật hoặc tắt tiếng">
            ${widIcon(muted ? "vol_mute" : "vol_ctrl", "dw-svg-sm")}
          </button>
          <span class="wc-ctrl-val tabular">${muted ? "Tắt tiếng" : `${pct}%`}</span>
        </div>
        <div class="wc-sl-wrap" style="--p:${p}">
          <span class="u017-bubble" aria-hidden="true">${pct}%</span>
          <input type="range" class="glass-slider wc-range" data-sl-kind="vol" min="0" max="100" value="${pct}" style="--val:${pct}%" aria-label="Âm lượng hệ thống" />
        </div>
      </div>
    `;
  }

  // ── 19. DISPLAY BRIGHTNESS CONTROL (LUCIAN #017) ────────────
  if (w.type === "bright_ctrl") {
    const pct = Math.max(0, Math.min(100, Number(displayBrightness) || 0));
    const p = (pct / 100).toFixed(4);
    return `
      ${hdr("ĐỘ SÁNG", `${pct}%`)}
      <div class="wc-ctrl">
        <div class="wc-ctrl-hdr">
          <span class="wc-hdr-ico">${widIcon("bright_ctrl", "dw-svg-sm")}</span>
          <span class="wc-ctrl-val tabular">${pct}%</span>
        </div>
        <div class="wc-sl-wrap" style="--p:${p}">
          <span class="u017-bubble" aria-hidden="true">${pct}%</span>
          <input type="range" class="glass-slider wc-range" data-sl-kind="bright" min="0" max="100" value="${pct}" style="--val:${pct}%" aria-label="Độ sáng màn hình" />
        </div>
      </div>
    `;
  }

  // ── 20. MEDIA PLAYER ────────────────────────────────────────
  if (w.type === "media") {
    const hasSession = !!(widgetMedia && widgetMedia.has_session);
    const songTitle = hasSession ? (widgetMedia.title || "Không rõ bài hát") : "Chưa có nhạc";
    const songArtist = hasSession ? (widgetMedia.artist || widgetMedia.source_app || "Windows Media") : "Đang chờ phát nhạc";
    const playIcon = hasSession && widgetMedia.playing ? "pause" : "play";
    return `
      ${hdr("NHẠC ĐANG PHÁT", hasSession && widgetMedia.playing ? "Đang phát" : "Tạm dừng")}
      <div class="wc-media">
        <div class="wc-media-top">
          <div class="wc-media-art">${widIcon("media")}</div>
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

  // ── 21. TASKS ───────────────────────────────────────────────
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

  // ── 22. CALCULATOR ──────────────────────────────────────────
  if (w.type === "calculator") {
    let st = calcStates.get(w.id);
    if (!st) {
      st = { expr: "", display: "0", justEvaluated: false };
      calcStates.set(w.id, st);
    }
    const keys = [
      ["C", "C", "clr"], ["%", "%", "op"], ["÷", "/", "op"], ["×", "*", "op"],
      ["7", "7", ""], ["8", "8", ""], ["9", "9", ""], ["-", "-", "op"],
      ["4", "4", ""], ["5", "5", ""], ["6", "6", ""], ["+", "+", "op"],
      ["1", "1", ""], ["2", "2", ""], ["3", "3", ""], ["=", "=", "eq"],
      ["0", "0", ""], [".", ".", ""], ["DEL", "back", "clr"], ["(", "(", "op"]
    ];
    return `
      ${hdr("MÁY TÍNH")}
      <div class="wc-calc">
        <div class="wc-calc-disp tabular">${escapeHtml(st.display)}</div>
        <div class="wc-calc-grid">
          ${keys.map(([lbl, k, cls]) => `<button type="button" class="wc-calc-key ${cls}" data-calc-key="${k}">${lbl}</button>`).join("")}
        </div>
      </div>
    `;
  }

  // ── 23. CLIPBOARD HISTORY ───────────────────────────────────
  if (w.type === "clipboard") {
    const maxItems = Math.max(1, Math.min(8, Number(opts.maxItems) || (w.size === "sm" ? 3 : 4)));
    const slice = widgetClipboard.slice(0, maxItems);
    const rowsHtml = slice.length > 0
      ? slice.map((item, idx) => {
          const text = typeof item === "string" ? item : String(item?.text || "");
          return `
            <button type="button" class="wc-clip-row" data-clip-idx="${idx}" title="${escapeHtml(text)}">
              <span class="wc-clip-txt">${escapeHtml(text)}</span>
              <span class="wc-clip-badge">${widIcon("copy", "dw-svg-sm")}</span>
            </button>
          `;
        }).join("")
      : `<div class="wc-sub">Chưa có lịch sử clipboard.</div>`;
    return `
      ${hdr("CLIPBOARD", `${widgetClipboard.length} mục`)}
      <div class="wc-clip-list">${rowsHtml}</div>
    `;
  }

  // ── 24. DESKTOP PHOTO FRAME ─────────────────────────────────
  if (w.type === "photo") {
    const src = sanitizePhotoDataUrl(opts.photoDataUrl);
    return `
      <div class="wc-photo">
        <div class="wc-photo-frame">
          ${src ? "" : `<div class="wc-photo-empty">${widIcon("photo")}<span>Bấm Sửa để chọn ảnh</span></div>`}
        </div>
        ${customTitle ? `<div class="wc-photo-cap">${escapeHtml(customTitle)}</div>` : ""}
      </div>
    `;
  }

  // ── 25. QUOTE & NOTES ───────────────────────────────────────
  if (w.type === "quote") {
    const text = (opts.quote || "Tập trung vào điều thực sự quan trọng hôm nay.").trim();
    const author = (opts.author || "Ghi chú cá nhân").trim();
    const isFrameless = resolveCardStyleClass(w) === "style-frameless";
    const authorStr = isFrameless ? `- ${escapeHtml(author)} -` : `— ${escapeHtml(author)}`;
    return `
      ${isFrameless ? "" : hdr("TRÍCH DẪN")}
      <div class="wc-quote">
        <div class="wc-quote-txt">"${escapeHtml(text)}"</div>
        ${author ? `<div class="wc-quote-author">${authorStr}</div>` : ""}
      </div>
    `;
  }

  // ── 26. FOLDER SHORTCUTS ────────────────────────────────────
  if (w.type === "folders") {
    const dirs = [
      ["Tải xuống", "shell:Downloads"],
      ["Hình ảnh", "shell:My Pictures"],
      ["Tài liệu", "shell:Personal"],
      ["Âm nhạc", "shell:My Music"]
    ];
    return `
      ${hdr("THƯ MỤC NHANH")}
      <div class="wc-folders">
        ${dirs.map(([label, path]) => `
          <button type="button" class="wc-folder-btn" data-folder-path="${escapeHtml(path)}">
            ${widIcon("folder", "dw-svg-sm")}
            <span>${escapeHtml(label)}</span>
          </button>
        `).join("")}
      </div>
    `;
  }

  return `<div class="wc-sub">${escapeHtml(meta.title)}</div>`;
}

function hydrateWidgetImages(body, w) {
  if (!body || !w) return;
  if (w.type === "photo") {
    const safeSrc = sanitizePhotoDataUrl(w.opts?.photoDataUrl);
    const frame = body.querySelector(".wc-photo-frame");
    if (frame && safeSrc) {
      frame.textContent = "";
      const img = document.createElement("img");
      img.className = "wc-photo-img";
      img.alt = (w.title || "").trim() || "Ảnh";
      img.src = safeSrc;
      frame.appendChild(img);
    }
    return;
  }
  if (w.type === "media" || w.type === "bloom_media") {
    const safeThumb = widgetMedia?.has_session ? sanitizeImageDataUrl(widgetMedia.thumbnail_b64) : "";
    const slot = body.querySelector(w.type === "bloom_media" ? ".wc-bloom-art" : ".wc-media-art");
    if (slot && safeThumb) {
      slot.textContent = "";
      const img = document.createElement("img");
      img.alt = w.type === "bloom_media" ? "Ảnh bìa" : "";
      img.src = safeThumb;
      slot.appendChild(img);
    }
  }
}

function resolveCardStyleClass(w) {
  const effective = (!w.style || w.style === "inherit") ? (widSettings.widgetsStyle || "original") : w.style;
  if (effective === "crystal") return "style-crystal";
  if (effective === "obsidian") return "style-obsidian";
  if (effective === "frameless") return "style-frameless";
  return "";
}

// ============================================================
// STOPWATCH SHARED rAF LOOP & RUNTIME PAUSE CONTROLLER
// ============================================================
function syncStopwatchUiInPlace() {
  const monId = getCurrentMonitorId();
  const now = performance.now();
  let anyRunning = false;
  for (const w of placedWidgets) {
    if (w.type !== "stopwatch" || !isWidgetVisibleOnMonitor(w, monId)) continue;
    const st = stopwatchStates.get(w.id);
    if (!st || !st.running) continue;
    anyRunning = true;
    const card = widgetsCanvas?.querySelector(`.widget-card[data-wid="${CSS.escape(w.id)}"]`);
    const timeEl = card?.querySelector(".wc-sw-time");
    if (timeEl) {
      timeEl.textContent = fmtStopwatchMs(st.elapsedMs + (now - st.startedAt));
    }
  }
  return anyRunning;
}

function stepStopwatchRaf() {
  stopwatchRaf = null;
  if (viewMode !== "widgets" || isDesktopPaused) return;
  if (syncStopwatchUiInPlace()) {
    stopwatchRaf = requestAnimationFrame(stepStopwatchRaf);
  }
}

function syncStopwatchRaf() {
  const monId = getCurrentMonitorId();
  const shouldRun = viewMode === "widgets" && !isDesktopPaused && placedWidgets.some((w) => {
    return w.type === "stopwatch" && isWidgetVisibleOnMonitor(w, monId) && stopwatchStates.get(w.id)?.running;
  });
  if (shouldRun && !stopwatchRaf) {
    stopwatchRaf = requestAnimationFrame(stepStopwatchRaf);
  } else if (!shouldRun && stopwatchRaf) {
    cancelAnimationFrame(stopwatchRaf);
    stopwatchRaf = null;
  }
}

function syncWidgetRuntimePause(forceSync = false) {
  const nextPaused = computeDesktopPaused();
  const changed = nextPaused !== isDesktopPaused;
  isDesktopPaused = nextPaused;
  widgetsStage?.classList.toggle("desktop-paused", isDesktopPaused);

  if (viewMode === "scene") {
    if (changed || forceSync) syncScenePolling();
    return;
  }
  if (!widgetsBootDone && !forceSync) return;

  if (isDesktopPaused) {
    if (widgetTickTimer) {
      clearInterval(widgetTickTimer);
      widgetTickTimer = null;
      widgetTickIntervalMs = 0;
    }
    if (binPollTimer) {
      clearInterval(binPollTimer);
      binPollTimer = null;
    }
    if (agendaTimer) {
      clearInterval(agendaTimer);
      agendaTimer = null;
    }
    if (mediaPollTimer) {
      clearInterval(mediaPollTimer);
      mediaPollTimer = null;
    }
    if (stopwatchRaf) {
      cancelAnimationFrame(stopwatchRaf);
      stopwatchRaf = null;
    }
    syncMistVisualizerSpectrum();
    reportVisualizerDemand();
    return;
  }

  if (changed || forceSync) {
    if (widgetsCanvas && widgetsCanvas.children.length > 0) {
      updateWidgetsTick("timer");
      updateWidgetsTick("hw");
      syncStopwatchUiInPlace();
      syncMistVisualizerSpectrum();
    }
    if (getWidgetDataNeeds().media) {
      fetchWidgetMedia();
    }
    syncWidgetDataSources();
    syncStopwatchRaf();
    syncWidgetTickTimer();
    reportVisualizerDemand();
  }
}

// ============================================================
// LUCIAN #100 FLIP CLOCK DIFF UPDATER
// ============================================================
function updateFlipClockInPlace(card, w, now) {
  const pad = (n) => String(n).padStart(2, "0");
  const use12 = !!w.opts?.hour12;
  const rawHr = now.getHours();
  const dispHr = use12 ? (rawHr % 12 || 12) : rawHr;
  const hh = pad(dispHr);
  const mm = pad(now.getMinutes());
  const ampm = use12 ? (rawHr >= 12 ? "PM" : "AM") : "24H";

  const prev = flipPrevState.get(w.id);
  if (!prev) {
    flipPrevState.set(w.id, { hh, mm, ampm });
    return;
  }
  if (prev.hh === hh && prev.mm === mm && prev.ampm === ampm) return;

  const rm = isReducedMotionPreferred();
  [["hh", prev.hh, hh], ["mm", prev.mm, mm]].forEach(([part, oldVal, newVal]) => {
    if (oldVal === newVal) return;
    const fl = card.querySelector(`.u100-card[data-flip-part="${part}"]`);
    if (!fl) return;
    const tB = fl.querySelector(".u100-top b");
    const bB = fl.querySelector(".u100-bot b");
    const ftB = fl.querySelector(".u100-flip-top b");
    const fbB = fl.querySelector(".u100-flip-bot b");
    if (!tB || !bB || !ftB || !fbB) return;

    tB.textContent = newVal;
    fbB.textContent = newVal;
    if (rm) {
      bB.textContent = newVal;
      ftB.textContent = newVal;
      return;
    }
    ftB.textContent = oldVal;
    bB.textContent = oldVal;
    fl.classList.remove("is-flipping", "is-flip");
    void fl.offsetWidth;
    fl.classList.add("is-flipping", "is-flip");
    setTimeout(() => {
      if (!fl.isConnected) return;
      fl.classList.remove("is-flipping");
    }, 460);
    setTimeout(() => {
      if (!fl.isConnected) return;
      bB.textContent = newVal;
      ftB.textContent = newVal;
      fl.classList.remove("is-flip");
    }, 540);
  });

  const subEl = card.querySelector(".wc-flip-sub");
  if (subEl) subEl.textContent = `${ampm} · ${DAYS_VI[now.getDay()]}, ${now.getDate()}/${now.getMonth() + 1}`;
  const metaEl = card.querySelector(".wc-hdr-meta");
  if (metaEl && prev.ampm !== ampm) metaEl.textContent = ampm;

  flipPrevState.set(w.id, { hh, mm, ampm });
}

// ============================================================
// LUCIAN #017 TILTING SLIDER BUBBLE (DELEGATED, ZERO-LEAK)
// ============================================================
function updateWidgetSliderVisual(sl, val) {
  const v = Math.max(0, Math.min(100, Math.round(Number(val) || 0)));
  const p = (v / 100).toFixed(4);
  sl.style.setProperty("--val", `${v}%`);
  const wrap = sl.closest(".wc-sl-wrap");
  if (wrap) {
    wrap.style.setProperty("--p", p);
    const bub = wrap.querySelector(".u017-bubble");
    if (bub) bub.textContent = `${v}%`;
  }
  const valEl = sl.closest(".wc-ctrl")?.querySelector(".wc-ctrl-val");
  if (valEl) valEl.textContent = `${v}%`;
  const hdrMeta = sl.closest(".widget-card")?.querySelector(".wc-hdr-meta");
  if (hdrMeta && sl.dataset.slKind === "bright") hdrMeta.textContent = `${v}%`;
  if (hdrMeta && sl.dataset.slKind === "vol" && !hwSnapshot.volume_muted) hdrMeta.textContent = `${v}%`;
}

function setBubbleTilt(wrap, deg) {
  const bub = wrap?.querySelector(".u017-bubble");
  if (!bub) return;
  if (isReducedMotionPreferred()) {
    bub.style.setProperty("--tilt", "0deg");
    return;
  }
  const clamped = Math.max(-16, Math.min(16, deg));
  bub.style.setProperty("--tilt", `${clamped.toFixed(1)}deg`);
}

function syncCtrlWidgetsInPlace(kind) {
  document.querySelectorAll(`.wc-range[data-sl-kind="${kind}"]`).forEach((sl) => {
    const wrap = sl.closest(".wc-sl-wrap");
    if (wrap?.classList.contains("is-drag")) return;
    const card = sl.closest(".widget-card");
    if (kind === "vol") {
      const pct = Math.max(0, Math.min(100, Number(hwSnapshot.volume_pct) || 0));
      const muted = !!hwSnapshot.volume_muted;
      sl.value = String(pct);
      updateWidgetSliderVisual(sl, pct);
      const muteBtn = card?.querySelector("[data-vol-mute]");
      if (muteBtn) {
        muteBtn.classList.toggle("is-muted", muted);
        muteBtn.innerHTML = widIcon(muted ? "vol_mute" : "vol_ctrl", "dw-svg-sm");
      }
      card?.querySelectorAll(".wc-hdr-meta, .wc-ctrl-val").forEach((el) => {
        el.textContent = muted ? "Tắt tiếng" : `${pct}%`;
      });
    } else if (kind === "bright") {
      const pct = Math.max(0, Math.min(100, Number(displayBrightness) || 0));
      sl.value = String(pct);
      updateWidgetSliderVisual(sl, pct);
      card?.querySelectorAll(".wc-hdr-meta, .wc-ctrl-val").forEach((el) => {
        el.textContent = `${pct}%`;
      });
    }
  });
}

function applyWidgetSliderIpc(kind, val, immediate = false) {
  const v = Math.max(0, Math.min(100, Math.round(Number(val) || 0)));
  if (kind === "vol") {
    hwSnapshot.volume_pct = v;
    hwSnapshot.volume_muted = false;
    if (immediate) {
      clearTimeout(volThrottleTimer);
      volThrottleTimer = null;
      invoke("set_system_volume", { levelPct: v, mute: false }).catch(() => {});
    } else if (!volThrottleTimer) {
      volThrottleTimer = setTimeout(() => {
        volThrottleTimer = null;
        invoke("set_system_volume", { levelPct: hwSnapshot.volume_pct, mute: false }).catch(() => {});
      }, 45);
    }
  } else if (kind === "bright") {
    displayBrightness = v;
    if (immediate) {
      clearTimeout(brightThrottleTimer);
      brightThrottleTimer = null;
      invoke("set_display_brightness", { level: v }).catch(() => {});
    } else if (!brightThrottleTimer) {
      brightThrottleTimer = setTimeout(() => {
        brightThrottleTimer = null;
        invoke("set_display_brightness", { level: displayBrightness }).catch(() => {});
      }, 65);
    }
  }
}

// ============================================================
// INTERACTIVE WIDGET CARD BODY HANDLERS
// ============================================================
function updateCalculatorDom(card, st) {
  const resEl = card.querySelector(".wc-calc-disp");
  if (resEl) resEl.textContent = st.display;
}

function handleCalcKey(card, wid, key) {
  let st = calcStates.get(wid);
  if (!st) {
    st = { expr: "", display: "0", justEvaluated: false };
    calcStates.set(wid, st);
  }
  if (key === "C") {
    st.expr = "";
    st.display = "0";
    st.justEvaluated = false;
  } else if (key === "back") {
    if (st.justEvaluated) {
      st.expr = "";
      st.display = "0";
      st.justEvaluated = false;
    } else {
      st.expr = st.expr.slice(0, -1);
      st.display = st.expr || "0";
    }
  } else if (key === "=") {
    if (!st.expr) return;
    const val = safeEvalMath(st.expr);
    if (val === null) {
      st.display = "Lỗi";
      st.justEvaluated = true;
    } else {
      st.display = String(val);
      st.expr = String(val);
      st.justEvaluated = true;
    }
  } else {
    const isOp = "+-*/%".includes(key);
    if (st.justEvaluated) {
      st.expr = isOp ? (st.display === "Lỗi" ? "" : st.display) : "";
      st.justEvaluated = false;
    }
    if (st.expr.length < 32) {
      st.expr += key;
      st.display = st.expr;
    }
  }
  updateCalculatorDom(card, st);
}

async function copyTextSafe(text) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (_) {}
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    return true;
  } catch (_) {
    return false;
  }
}

function attachBinHoldBehavior(card) {
  const holdBtn = card.querySelector("[data-bin-hold]");
  const binRoot = card.querySelector(".wc-mond-bin");
  const binWrap = card.querySelector(".wc-mb-wrap");
  if (!holdBtn || holdBtn.dataset.binBound === "1") return;
  holdBtn.dataset.binBound = "1";
  let holdTimer = null;
  let downAt = 0;
  let emptied = false;

  const setHolding = (on) => {
    holdBtn.classList.toggle("is-holding", on);
    binRoot?.classList.toggle("is-holding", on);
    binWrap?.classList.toggle("is-holding", on);
  };

  const cancelHold = () => {
    clearTimeout(holdTimer);
    holdTimer = null;
    setHolding(false);
  };

  holdBtn.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    emptied = false;
    downAt = performance.now();
    setHolding(true);
    try { holdBtn.setPointerCapture(e.pointerId); } catch (_) {}
    holdTimer = setTimeout(async () => {
      holdTimer = null;
      emptied = true;
      setHolding(false);
      await invoke("empty_recycle_bin").catch(() => {});
      await fetchRecycleBinStatus();
    }, 900);
  });

  holdBtn.addEventListener("pointerup", (e) => {
    e.stopPropagation();
    const heldMs = performance.now() - downAt;
    cancelHold();
    if (!emptied && heldMs < 350) {
      invoke("open_path_in_explorer", { path: "shell:RecycleBinFolder" }).catch(() => {});
    }
  });
  holdBtn.addEventListener("pointercancel", cancelHold);
}

// ============================================================
// RENDER & SMART TICK
// ============================================================
function getCardLayoutBounds(w, styleCls) {
  const reference = typeof getReferenceWidgetMetrics === "function" ? getReferenceWidgetMetrics(w) : null;
  if (reference) return {cardW: reference.cardW, minLeft: 8};
  let cardW = w.size === "lg" ? 276 : (w.size === "sm" ? 208 : 236);
  if (w.type === "bloom_clock") cardW = w.size === "lg" ? 370 : (w.size === "sm" ? 250 : 310);
  else if (w.type === "bloom_day") cardW = w.size === "lg" ? 500 : (w.size === "sm" ? 330 : 420);
  else if (w.type === "bloom_media") cardW = w.size === "lg" ? 460 : (w.size === "sm" ? 320 : 390);
  else if (w.type === "mist_rail") cardW = 52;
  else if (w.type === "mist_listening") cardW = 300;
  else if (w.type === "mist_visualizer") cardW = w.size === "lg" ? 550 : (w.size === "sm" ? 370 : 470);
  else if (w.type === "robot_day") cardW = w.size === "lg" ? 640 : (w.size === "sm" ? 420 : 540);
  else if (w.type === "robot_date") cardW = w.size === "lg" ? 350 : (w.size === "sm" ? 230 : 290);
  else if (w.type === "quote" && styleCls === "style-frameless") cardW = 420;
  else if (w.type === "mist_clock") cardW = 260;
  else if (w.type === "mist_weather") cardW = 280;
  const minLeft = w.type === "mist_rail" ? 8 : 16;
  return { cardW, minLeft };
}

function syncWidgetLayouts(w, sourceId) {
  if (w.syncLayout === false) return;
  const srcMon = getMonitorById(sourceId);
  const source = w.monitorLayouts?.[sourceId] || { x: w.x, y: w.y, size: w.size };
  const ids = w.displayMode === "all" ? themeMonitors.map(getMonitorStableId) : (w.monitorIds || []);
  ids.forEach(id => {
    if (id === sourceId) return;
    const dest = getMonitorById(id);
    if (!dest) return;
    const bounds = getCardLayoutBounds({...w, size: source.size || w.size}, resolveCardStyleClass(w));
    const p = computeTransferredWidgetPos(source, srcMon, dest, bounds.cardW, 160);
    w.monitorLayouts[id] = {...p, size: source.size || w.size};
  });
}

function refreshEditorPositionFields(w, monId) {
  if (editingWidgetId !== w.id) return;
  document.querySelectorAll("[data-position-axis]").forEach(input => {
    if (input.dataset.positionMonitor !== monId) return;
    const axis = input.dataset.positionAxis;
    input.value = Math.round(w.monitorLayouts?.[monId]?.[axis] ?? w[axis]);
  });
}

function renderWidgets() {
  if (!widgetsCanvas) return;
  // A data refresh must not remove the element holding an active pointer capture.
  if (widgetsCanvas.querySelector(".dragging")) return;
  const focusedWidgetId = document.activeElement?.classList.contains("wc-drag-handle")
    ? document.activeElement.closest(".widget-card")?.dataset.wid : null;
  widgetsCanvas.innerHTML = "";
  lastTickMinKey = "";
  lastTickDayKey = "";
  lastSysSig = "";
  lastBatSig = "";
  lastHwCtrlSig = "";

  const activeMonId = getCurrentMonitorId();
  const activeMonInfo = getMonitorById(activeMonId);
  const visibleWidgets = placedWidgets.filter((w) => isWidgetVisibleOnMonitor(w, activeMonId));

  visibleWidgets.forEach((w) => {
    const meta = getWidgetMeta(w.type);
    const monLay = getWidgetLayoutForMonitor(w, activeMonId, activeMonInfo);
    const effSize = monLay.size || w.size || "md";
    const cardWView = { ...w, size: effSize };

    const card = document.createElement("div");
    const sizeCls = `size-${effSize}`;
    const styleCls = resolveCardStyleClass(w);
    card.className = `widget-card glass-surface ${sizeCls} ${styleCls}${layoutLocked ? " is-locked" : ""}`.trim();
    const editable = arrangingWidgets || editingWidgetId === w.id;
    if (editable) {
      card.classList.add("is-editable");
      card.classList.remove("is-locked");
      const handle = document.createElement("button");
      handle.type = "button";
      handle.className = "wc-drag-handle";
      handle.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 3v18M3 12h18M8 7l4-4 4 4M8 17l4 4 4-4M7 8l-4 4 4 4M17 8l4 4-4 4"/></svg><span>Di chuyển</span>';
      handle.setAttribute("aria-label", `Di chuyển ${w.title || meta.title}`);
      handle.title = "Kéo để di chuyển; dùng phím mũi tên để dịch 16px, Shift để dịch 1px";
      card.appendChild(handle);
      handle.addEventListener("keydown", e => {
        const dirs = {ArrowLeft:[-1,0], ArrowRight:[1,0], ArrowUp:[0,-1], ArrowDown:[0,1]};
        if (!dirs[e.key]) return;
        e.preventDefault();
        const step = e.shiftKey ? 1 : 16;
        const live = placedWidgets.find(item => item.id === w.id) || w;
        const x = Math.max(minLeft, Math.min(window.innerWidth - (card.offsetWidth || 232) - 8, (parseFloat(card.style.left)||0)+dirs[e.key][0]*step));
        const y = Math.max(32, Math.min(window.innerHeight - card.offsetHeight - 8, (parseFloat(card.style.top)||0)+dirs[e.key][1]*step));
        if (!live.monitorLayouts) live.monitorLayouts = {};
        live.monitorLayouts[activeMonId] = {x, y, size: effSize};
        syncWidgetLayouts(live, activeMonId);
        if (!live.monitorIds?.length || live.monitorIds[0] === activeMonId) {live.x=x; live.y=y;}
        card.style.left = `${x}px`; card.style.top = `${y}px`;
        refreshEditorPositionFields(live, activeMonId);
        saveWidgetsData(); scheduleSyncRects();
      });
    }
    card.dataset.wid = w.id;
    card.dataset.wtype = w.type;
    if (w.opts?.appearance === "bloom") card.dataset.variant = "bloom";
    const reference = typeof getReferenceWidgetMetrics === "function" ? getReferenceWidgetMetrics(cardWView) : null;
    if (reference) {
      card.dataset.refStyle = w.opts.refStyle;
      card.dataset.collection = w.opts.collectionId || "";
      card.style.setProperty("--ref-width", `${reference.width}px`);
      card.style.setProperty("--ref-height", `${reference.height}px`);
      card.style.setProperty("--ref-scale", reference.scale);
    }

    const alpha = Math.max(0.45, Math.min(1, (w.opacity ?? 100) / 100)).toFixed(2);
    card.style.setProperty("--wc-alpha", alpha);
    if (w.opts?.color1) card.style.setProperty("--w-c1", w.opts.color1);
    if (w.opts?.color2) card.style.setProperty("--w-c2", w.opts.color2);

    const { cardW, minLeft } = getCardLayoutBounds(cardWView, styleCls);
    const initMinLeft = w.type === "mist_rail" ? 8 : 8;
    const initX = monLay.x;
    const initY = monLay.y;
    card.style.left = `${Math.max(initMinLeft, Math.min(Math.max(initMinLeft, window.innerWidth - cardW), initX))}px`;
    card.style.top = `${Math.max(32, Math.min(Math.max(32, window.innerHeight - (reference?.cardH || 120) - 8), initY))}px`;

    const body = document.createElement("div");
    body.className = "wc-body";
    body.innerHTML = buildWidgetInnerHtml(w);
    hydrateWidgetImages(body, w);
    if (w.type === "mond_bin") attachBinHoldBehavior(body);

    body.addEventListener("click", async (e) => {
      const mrailBtn = e.target.closest("[data-mrail-act], [data-mrail-idx]");
      if (mrailBtn) {
        if (w.type !== "mist_rail" && w.type !== "bloom_rail") return;
        e.stopPropagation();
        const live = placedWidgets.find((item) => item.id === w.id) || w;
        const btns = typeof normalizeRailButtons === "function" ? normalizeRailButtons(live.opts?.railButtons) : [];
        const idx = Number(mrailBtn.dataset.mrailIdx);
        const item = Number.isInteger(idx) && btns[idx] ? btns[idx] : null;
        if (item) {
          if (item.kind === "builtin") {
            if (item.target === "gallery") openGallery();
            else if (item.target === "settings") invoke("open_settings_window").catch(() => {});
            else if (item.target === "music") invoke("open_music_window").catch(() => {});
          } else {
            invoke("open_widget_rail_item", {
              kind: item.kind,
              target: item.target,
              browser: item.kind === "url" ? (item.browser || "default") : null
            }).catch((err) => {
              showUndoToast(`Không mở được "${item.label}": ${String(err)}`, false);
            });
          }
          return;
        }
        const act = mrailBtn.dataset.mrailAct;
        if (act === "downloads") {
          invoke("open_widget_rail_item", { kind: "folder", target: "shell:Downloads", browser: null }).catch(() => {});
        } else if (act === "gallery") {
          openGallery();
        } else if (act === "pc") {
          invoke("open_widget_rail_item", { kind: "folder", target: "shell:MyComputerFolder", browser: null }).catch(() => {});
        } else if (act === "youtube") {
          invoke("open_widget_rail_item", { kind: "url", target: "https://www.youtube.com", browser: "default" }).catch(() => {});
        } else if (act === "settings") {
          invoke("open_settings_window").catch(() => {});
        }
        return;
      }

      const taskBtn = e.target.closest(".wc-task-row");
      if (taskBtn) {
        if (w.type !== "tasks") return;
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

      const mediaBtn = e.target.closest(".wc-media-btn, .wc-mm-btn, .wc-mlist");
      if (mediaBtn) {
        if (!["media", "bloom_media", "mist_listening", "mist_visualizer", "mond_media"].includes(w.type)) return;
        e.stopPropagation();
        const act = mediaBtn.dataset.mediaAct;
        if (act) {
          await invoke("media_control", { action: act, positionSecs: null }).catch(() => {});
          setTimeout(fetchWidgetMedia, 220);
        }
        return;
      }

      const binOpenBtn = e.target.closest("[data-bin-open]");
      if (binOpenBtn && !e.target.closest("[data-bin-hold]")) {
        if (w.type !== "mond_bin") return;
        e.stopPropagation();
        invoke("open_path_in_explorer", { path: "shell:RecycleBinFolder" }).catch(() => {});
        return;
      }

      const swBtn = e.target.closest(".wc-sw-btn");
      if (swBtn) {
        if (w.type !== "stopwatch") return;
        e.stopPropagation();
        const act = swBtn.dataset.swAct;
        let st = stopwatchStates.get(w.id);
        if (!st) {
          st = { running: false, startedAt: 0, elapsedMs: 0 };
          stopwatchStates.set(w.id, st);
        }
        if (act === "start" && !st.running) {
          st.running = true;
          st.startedAt = performance.now();
        } else if (act === "stop" && st.running) {
          st.elapsedMs += performance.now() - st.startedAt;
          st.running = false;
        } else if (act === "reset") {
          st.running = false;
          st.elapsedMs = 0;
          st.startedAt = 0;
        }
        const timeEl = body.querySelector(".wc-sw-time");
        if (timeEl) {
          const ms = st.running ? st.elapsedMs + (performance.now() - st.startedAt) : st.elapsedMs;
          timeEl.textContent = fmtStopwatchMs(ms);
        }
        const startB = body.querySelector('[data-sw-act="start"]');
        const stopB = body.querySelector('[data-sw-act="stop"]');
        if (startB) {
          startB.disabled = st.running;
          startB.classList.toggle("is-active", st.running);
        }
        if (stopB) stopB.disabled = !st.running;
        syncStopwatchRaf();
        syncWidgetTickTimer();
        return;
      }

      const calcBtn = e.target.closest(".wc-calc-key");
      if (calcBtn) {
        if (w.type !== "calculator") return;
        e.stopPropagation();
        handleCalcKey(body, w.id, calcBtn.dataset.calcKey);
        return;
      }

      const clipBtn = e.target.closest(".wc-clip-row");
      if (clipBtn) {
        if (w.type !== "clipboard") return;
        e.stopPropagation();
        const cidx = Number(clipBtn.dataset.clipIdx);
        const item = widgetClipboard[cidx];
        const txt = typeof item === "string" ? item : String(item?.text || "");
        if (txt) {
          await copyTextSafe(txt);
          clipBtn.classList.add("copied");
          const badge = clipBtn.querySelector(".wc-clip-badge");
          if (badge) badge.textContent = "Đã chép";
          setTimeout(() => {
            if (!clipBtn.isConnected) return;
            clipBtn.classList.remove("copied");
            if (badge) badge.innerHTML = widIcon("copy", "dw-svg-sm");
          }, 1400);
        }
        return;
      }

      const folderBtn = e.target.closest(".wc-folder-btn");
      if (folderBtn) {
        if (w.type !== "folders") return;
        e.stopPropagation();
        const path = folderBtn.dataset.folderPath;
        if (["shell:Downloads", "shell:My Pictures", "shell:Personal", "shell:My Music"].includes(path)) {
          invoke("open_path_in_explorer", { path }).catch(() => {});
        }
        return;
      }

      const photoEmpty = e.target.closest(".wc-photo-empty");
      if (photoEmpty) {
        if (w.type !== "photo") return;
        e.stopPropagation();
        openWidgetEditor(w.id);
        return;
      }

      const muteBtn = e.target.closest("[data-vol-mute]");
      if (muteBtn) {
        if (w.type !== "vol_ctrl") return;
        e.stopPropagation();
        const nextMute = !hwSnapshot.volume_muted;
        hwSnapshot.volume_muted = nextMute;
        syncCtrlWidgetsInPlace("vol");
        invoke("set_system_volume", { levelPct: null, mute: nextMute }).catch(() => {});
      }
    });

    body.addEventListener("keydown", (e) => {
      if ((e.key === "Enter" || e.key === " ") && e.target.closest(".wc-mlist")) {
        e.preventDefault();
        e.target.closest(".wc-mlist").click();
      }
    });

    card.append(body);

    let dragging = false;
    let startX = 0;
    let startY = 0;
    let origX = 0;
    let origY = 0;

    card.addEventListener("pointerdown", (e) => {
      if (
        (layoutLocked && !arrangingWidgets && editingWidgetId !== w.id) ||
        e.button !== 0 ||
        (!e.target.closest(".wc-drag-handle") && e.target.closest(".wc-actions, .wc-mrail-btn, .wc-mv-btn, .wc-mlist, button, input, select, textarea, .wc-sl-wrap, [data-bin-hold], [data-bin-open]"))
      ) {
        return;
      }
      e.preventDefault();
      dragging = true;
      card.classList.add("dragging");
      card.setPointerCapture(e.pointerId);
      startX = e.clientX;
      startY = e.clientY;
      origX = parseFloat(card.style.left) || 0;
      origY = parseFloat(card.style.top) || 0;
      scheduleSyncRects();
    });

    card.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const cw = card.offsetWidth || cardW;
      const ch = card.offsetHeight || 130;
      const nx = Math.max(8, Math.min(window.innerWidth - cw - 8, origX + (e.clientX - startX)));
      const ny = Math.max(32, Math.min(window.innerHeight - ch - 8, origY + (e.clientY - startY)));
      card.style.left = `${nx}px`;
      card.style.top = `${ny}px`;
      scheduleSyncRects();
    });

    card.addEventListener("pointerup", (e) => {
      if (!dragging) return;
      dragging = false;
      card.classList.remove("dragging");
      try { card.releasePointerCapture(e.pointerId); } catch (_) {}
      const cw = card.offsetWidth || cardW;
      const ch = card.offsetHeight || 130;
      const snapX = e.shiftKey || w.type === "mist_rail"
        ? Math.round(parseFloat(card.style.left) || 0)
        : Math.round((parseFloat(card.style.left) || 0) / 16) * 16;
      const snapY = e.shiftKey ? (parseFloat(card.style.top) || 0) : Math.round((parseFloat(card.style.top) || 0) / 16) * 16;
      const clampedX = Math.max(minLeft, Math.min(Math.max(minLeft, window.innerWidth - cw - 8), snapX));
      const clampedY = Math.max(32, Math.min(Math.max(32, window.innerHeight - ch - 8), snapY));
      const movedWidget = placedWidgets.find(item => item.id === w.id) || w;
      if (!movedWidget.monitorLayouts || typeof movedWidget.monitorLayouts !== "object") movedWidget.monitorLayouts = {};
      movedWidget.monitorLayouts[activeMonId] = { x: clampedX, y: clampedY, size: effSize };
      syncWidgetLayouts(movedWidget, activeMonId);
      if (!Array.isArray(movedWidget.monitorIds) || movedWidget.monitorIds.length === 0 || movedWidget.monitorIds[0] === activeMonId) {
        movedWidget.x = clampedX;
        movedWidget.y = clampedY;
      }
      card.style.left = `${clampedX}px`;
      card.style.top = `${clampedY}px`;
      refreshEditorPositionFields(movedWidget, activeMonId);
      saveWidgetsData();
      scheduleSyncRects();
    });

    const cancelWidgetDrag = (e) => {
      if (!dragging) return;
      dragging = false;
      card.classList.remove("dragging");
      card.style.left = `${origX}px`; card.style.top = `${origY}px`;
      try { card.releasePointerCapture(e.pointerId); } catch (_) {}
      scheduleSyncRects();
    };
    card.addEventListener("pointercancel", cancelWidgetDrag);
    card.addEventListener("lostpointercapture", cancelWidgetDrag);

    widgetsCanvas.appendChild(card);
  });

  if (focusedWidgetId) {
    [...widgetsCanvas.children].find(card => card.dataset.wid === focusedWidgetId)
      ?.querySelector(".wc-drag-handle")?.focus({preventScroll:true});
  }
  syncMistVisualizerSpectrum();
  if (typeof syncReferenceLyricsInPlace === "function") syncReferenceLyricsInPlace();
  syncWidgetDataSources();
  syncStopwatchRaf();
  syncWidgetTickTimer();
  reportVisualizerDemand();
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
  const hwCtrlSig = `${hwSnapshot.volume_pct}|${hwSnapshot.volume_muted ? 1 : 0}|${hwSnapshot.brightness_pct ?? ""}`;

  if (reason === "hw" && hwCtrlSig !== lastHwCtrlSig) {
    syncCtrlWidgetsInPlace("vol");
    if (Number.isFinite(Number(hwSnapshot.brightness_pct))) {
      const hasActiveBrightDrag = Boolean(activeSliderDrag && activeSliderDrag.sl?.dataset.slKind === "bright");
      if (!hasActiveBrightDrag) {
        displayBrightness = Math.max(0, Math.min(100, Math.round(Number(hwSnapshot.brightness_pct))));
        syncCtrlWidgetsInPlace("bright");
      }
    }
    lastHwCtrlSig = hwCtrlSig;
  } else if (reason === "brightness") {
    syncCtrlWidgetsInPlace("bright");
  }

  const monId = getCurrentMonitorId();
  const hasMistVis = placedWidgets.some(
    (w) => isWidgetVisibleOnMonitor(w, monId) && VISUALIZER_WIDGET_TYPES.has(w.type)
  );
  if (reason === "hw" && hasMistVis) {
    syncMistVisualizerSpectrum();
  }

  document.querySelectorAll(".widget-card").forEach((card) => {
    if (card.classList.contains("dragging")) return;
    const w = placedWidgets.find((x) => x.id === card.dataset.wid);
    const body = card.querySelector(".wc-body");
    if (!w || !body) return;

    if (reason === "timer" && w.type === "flip_clock") {
      if (minChanged) updateFlipClockInPlace(card, w, now);
      return;
    }

    if (reason === "timer" && w.type === "mond_media") {
      if (widgetMedia?.has_session && widgetMedia?.playing) syncMondMediaProgressInPlace();
      return;
    }

    if (reason === "timer" && w.type === "mist_visualizer") {
      if (widgetMedia?.has_session && widgetMedia?.playing) syncMistVisualizerProgressInPlace();
      return;
    }

    let shouldUpdate = false;
    if (reason === "hw") {
      if (w.type === "system") shouldUpdate = sysSig !== lastSysSig;
      else if (w.type === "battery") shouldUpdate = batSig !== lastBatSig;
    } else if (reason === "agenda") {
      shouldUpdate = w.type === "calendar";
    } else if (reason === "tasks") {
      shouldUpdate = w.type === "tasks";
    } else if (reason === "clipboard") {
      shouldUpdate = w.type === "clipboard";
    } else if (reason === "media") {
      shouldUpdate = MEDIA_WIDGET_TYPES.has(w.type);
    } else if (reason === "weather") {
      shouldUpdate = w.type === "weather" || w.type === "mond_weather" || w.type === "mist_weather" || w.type === "sun_cycle";
    } else if (reason === "bin") {
      shouldUpdate = w.type === "mond_bin";
    } else if (reason === "timer") {
      if (w.type === "clock") shouldUpdate = (w.opts?.showSeconds !== false) || minChanged;
      else if (w.type === "digital") shouldUpdate = !!w.opts?.showSeconds || minChanged;
      else if (w.type === "bloom_clock" || w.type === "mond_clock" || w.type === "mist_clock" || w.type === "robot_date" || w.type === "world" || w.type === "countdown" || w.type === "sun_cycle" || w.type === "moon_phase") {
        shouldUpdate = minChanged;
      } else if (w.type === "month" || w.type === "calendar" || w.type === "mist_weather" || w.type === "robot_day" || w.type === "bloom_day") {
        shouldUpdate = dayChanged;
      }
    }

    if (shouldUpdate) {
      body.innerHTML = buildWidgetInnerHtml(w);
      hydrateWidgetImages(body, w);
      if (w.type === "mond_bin") attachBinHoldBehavior(body);
    }
  });

  if (typeof syncReferenceLyricsInPlace === "function") syncReferenceLyricsInPlace();
  if (reason === "media" && hasMistVis) {
    syncMistVisualizerSpectrum();
  }

  if (reason === "timer") {
    lastTickMinKey = minKey;
    lastTickDayKey = dayKey;
  } else if (reason === "hw") {
    lastSysSig = sysSig;
    lastBatSig = batSig;
  }
}

// ============================================================
// DELEGATED CANVAS SPOTLIGHT (#050) & SLIDER BUBBLE (#017)
// ============================================================
if (widgetsCanvas) {
  widgetsCanvas.addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") return;
    const card = e.target.closest(".widget-card:not(.style-frameless)");
    if (!card || card.classList.contains("dragging")) return;
    spotPending = { card, x: e.clientX, y: e.clientY };
    if (spotRaf) return;
    spotRaf = requestAnimationFrame(() => {
      spotRaf = null;
      const job = spotPending;
      spotPending = null;
      if (!job || !job.card.isConnected) return;
      const r = job.card.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      const mx = Math.max(0, Math.min(100, ((job.x - r.left) / r.width) * 100));
      const my = Math.max(0, Math.min(100, ((job.y - r.top) / r.height) * 100));
      job.card.style.setProperty("--mx", `${mx.toFixed(1)}%`);
      job.card.style.setProperty("--my", `${my.toFixed(1)}%`);
    });
  });

  function isAllowedWidgetSlider(sl) {
    const card = sl?.closest?.(".widget-card");
    const wtype = card?.dataset?.wtype;
    const kind = sl?.dataset?.slKind;
    return (kind === "vol" && wtype === "vol_ctrl") || (kind === "bright" && wtype === "bright_ctrl");
  }

  widgetsCanvas.addEventListener("pointerdown", (e) => {
    const sl = e.target.closest(".wc-range");
    if (!sl || e.button !== 0 || !isAllowedWidgetSlider(sl)) return;
    e.stopPropagation();
    const wrap = sl.closest(".wc-sl-wrap");
    if (!wrap) return;
    wrap.classList.add("is-drag");
    activeSliderDrag = {
      sl,
      wrap,
      lastX: e.clientX,
      lastT: performance.now(),
      stillTimer: null
    };
    updateWidgetSliderVisual(sl, sl.value);
  });

  widgetsCanvas.addEventListener("input", (e) => {
    const sl = e.target.closest(".wc-range");
    if (!sl || !isAllowedWidgetSlider(sl)) return;
    updateWidgetSliderVisual(sl, sl.value);
    applyWidgetSliderIpc(sl.dataset.slKind, sl.value, false);
  });

  widgetsCanvas.addEventListener("change", (e) => {
    const sl = e.target.closest(".wc-range");
    if (!sl || !isAllowedWidgetSlider(sl)) return;
    updateWidgetSliderVisual(sl, sl.value);
    applyWidgetSliderIpc(sl.dataset.slKind, sl.value, true);
  });

  widgetsCanvas.addEventListener("keydown", (e) => {
    const sl = e.target.closest(".wc-range");
    if (!sl || !isAllowedWidgetSlider(sl)) return;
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
    const wrap = sl.closest(".wc-sl-wrap");
    if (!wrap) return;
    wrap.classList.add("is-kbd");
    setBubbleTilt(wrap, dirMap[e.key]);
    clearTimeout(Number(wrap.dataset.kbdTimer || 0));
    const tid = setTimeout(() => {
      wrap.classList.remove("is-kbd");
      setBubbleTilt(wrap, 0);
    }, 480);
    wrap.dataset.kbdTimer = String(tid);
  });
}

window.addEventListener("pointermove", (e) => {
  if (!activeSliderDrag) return;
  const now = performance.now();
  const dt = Math.max(8, now - activeSliderDrag.lastT);
  const vel = (e.clientX - activeSliderDrag.lastX) / dt;
  activeSliderDrag.lastX = e.clientX;
  activeSliderDrag.lastT = now;
  setBubbleTilt(activeSliderDrag.wrap, -vel * 14);
  clearTimeout(activeSliderDrag.stillTimer);
  const wrapRef = activeSliderDrag.wrap;
  activeSliderDrag.stillTimer = setTimeout(() => setBubbleTilt(wrapRef, 0), 90);
});

function endActiveSliderDrag() {
  if (!activeSliderDrag) return;
  clearTimeout(activeSliderDrag.stillTimer);
  activeSliderDrag.wrap.classList.remove("is-drag");
  setBubbleTilt(activeSliderDrag.wrap, 0);
  activeSliderDrag = null;
}
window.addEventListener("pointerup", endActiveSliderDrag);
window.addEventListener("pointercancel", endActiveSliderDrag);

// ============================================================
// CONTEXT MENU & PER-WIDGET EDITOR
// ============================================================
function showWidgetCtxMenu(x, y, widOrIdx) {
  const w = typeof widOrIdx === "number"
    ? placedWidgets[widOrIdx]
    : placedWidgets.find((item) => item.id === widOrIdx);
  if (!w) return;
  const curMonId = getCurrentMonitorId();
  const curMonInfo = getMonitorById(curMonId);
  const curLay = getWidgetLayoutForMonitor(w, curMonId, curMonInfo);
  const curSize = curLay.size || w.size || "md";
  const sizeOrder = ["sm", "md", "lg"];
  const nextSize = sizeOrder[(sizeOrder.indexOf(curSize) + 1) % sizeOrder.length];
  const nextSizeLbl = nextSize === "sm" ? "Nhỏ (S)" : (nextSize === "md" ? "Chuẩn (M)" : "Rộng (L)");

  widgetCtxMenu.innerHTML = "";
  const actions = [
    { label: "Chỉnh sửa Widget...", ico: "edit", fn: () => openWidgetEditor(w.id) },
    {
      label: `Đổi kích thước: ${nextSizeLbl}`,
      ico: "size",
      fn: () => {
        w.size = nextSize;
        if (!w.monitorLayouts || typeof w.monitorLayouts !== "object") w.monitorLayouts = {};
        w.monitorLayouts[curMonId] = { x: curLay.x, y: curLay.y, size: nextSize };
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
    { label: "Mở Thư viện Widgets", ico: "gallery", fn: openGallery }
  ];

  const appendBtn = (a) => {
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
  };

  actions.forEach(appendBtn);

  const otherMonitors = themeMonitors.filter((m, idx) => getMonitorStableId(m, idx) !== curMonId);
  if (otherMonitors.length > 0) {
    const sep = document.createElement("div");
    sep.className = "dw-ctx-sep";
    widgetCtxMenu.appendChild(sep);

    const hdr = document.createElement("div");
    hdr.className = "dw-ctx-subhdr";
    hdr.textContent = "Chuyển sang màn hình…";
    widgetCtxMenu.appendChild(hdr);

    otherMonitors.forEach((tm, idx) => {
      const targetId = getMonitorStableId(tm, idx);
      const num = Number.isInteger(tm.index) ? tm.index + 1 : idx + 1;
      const dims = tm.width && tm.height ? ` (${tm.width}x${tm.height})` : "";
      appendBtn({
        label: `Màn ${num}${tm.primary ? " · Chính" : ""}${dims}`,
        ico: "size",
        fn: async () => {
          const moved = computeTransferredWidgetPos(curLay, curMonInfo, tm);
          w.displayMode = "single";
          w.monitorIds = [targetId];
          w.userPinnedMonitors = true;
          delete w.themeMonitorId;
          if (!w.monitorLayouts || typeof w.monitorLayouts !== "object") w.monitorLayouts = {};
          w.monitorLayouts[targetId] = { x: moved.x, y: moved.y, size: curSize };
          w.x = moved.x;
          w.y = moved.y;
          if (editingWidgetId === w.id) closeWidgetEditor();
          await saveWidgetsData();
          await invoke("sync_widget_windows").catch(() => {});
          renderWidgets();
          if (!widgetGallery.hidden) renderGallery();
          showUndoToast(`Đã chuyển widget sang Màn ${num}`, false);
        }
      });
    });
  }

  const delSep = document.createElement("div");
  delSep.className = "dw-ctx-sep";
  widgetCtxMenu.appendChild(delSep);
  const appendDelBtn = {
    label: "Xóa Widget này",
    ico: "trash",
    danger: true,
    fn: () => deleteWidgetById(w.id)
  };
  appendBtn(appendDelBtn);

  setAnimatedHidden(widgetCtxMenu, false);
  const estMenuH = Math.min(360, 190 + otherMonitors.length * 32);
  widgetCtxMenu.style.left = `${Math.max(8, Math.min(window.innerWidth - 236, x))}px`;
  widgetCtxMenu.style.top = `${Math.max(8, Math.min(window.innerHeight - estMenuH, y))}px`;
  scheduleSyncRects();
}

function closeWidgetEditor() {
  editingWidgetId = null;
  if (widgetEditor) setAnimatedHidden(widgetEditor, true);
  renderWidgets();
  scheduleSyncRects();
}

const ALLOWED_PHOTO_MIME_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif"];
const MAX_PHOTO_UPLOAD_BYTES = 10 * 1024 * 1024;

function resizeImageToDataUrl(file, maxEdge = 480, quality = 0.82) {
  return new Promise((resolve, reject) => {
    if (!file || !ALLOWED_PHOTO_MIME_TYPES.includes(file.type) || file.size > MAX_PHOTO_UPLOAD_BYTES) {
      reject(new Error("invalid_file"));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("read_error"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("img_error"));
      img.onload = () => {
        const w = img.naturalWidth || img.width || 1;
        const h = img.naturalHeight || img.height || 1;
        const scale = Math.min(1, maxEdge / Math.max(w, h));
        const cw = Math.max(1, Math.round(w * scale));
        const ch = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement("canvas");
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("ctx_error"));
        ctx.drawImage(img, 0, 0, cw, ch);
        const encoded = sanitizePhotoDataUrl(canvas.toDataURL("image/jpeg", quality));
        if (!encoded) return reject(new Error("size_error"));
        resolve(encoded);
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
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

  const screenHere = getCurrentMonitorId();
  const curMonId = isWidgetVisibleOnMonitor(w, screenHere) ? screenHere : (w.monitorIds?.[0] || screenHere);
  const commit = (syncWindows = false) => {
    saveWidgetsData().then(() => {
      if (syncWindows) {
        invoke("sync_widget_windows").catch(() => {});
      }
    });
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

  // 1b. Hiển thị trên màn hình (1 màn / nhiều màn / tất cả màn)
  const monField = document.createElement("div");
  monField.className = "dwe-field";
  monField.innerHTML = `<span class="dwe-lbl">Hiển thị trên màn hình</span>`;
  const monSeg = document.createElement("div");
  monSeg.className = "dwe-seg";
  const monListEl = document.createElement("div");
  monListEl.className = "dwe-mon-list";

  const ensureMonitorsLoaded = () => {
    if (themeMonitors.length > 0) return themeMonitors;
    return [{
      index: 0,
      id: curMonId || "IDX:0",
      name: "Màn hình chính",
      width: window.innerWidth || 1920,
      height: window.innerHeight || 1080,
      scale_factor: 1,
      primary: true,
      portrait: (window.innerHeight || 1080) > (window.innerWidth || 1920)
    }];
  };

  const populateMissingLayouts = (targetIds) => {
    if (!w.monitorLayouts || typeof w.monitorLayouts !== "object") w.monitorLayouts = {};
    const srcId = (Array.isArray(w.monitorIds) && w.monitorIds[0]) || curMonId;
    const srcMon = getMonitorById(srcId) || getMonitorById(curMonId);
    const srcLay = getWidgetLayoutForMonitor(w, srcId, srcMon);
    targetIds.forEach((tid) => {
      if (!w.monitorLayouts[tid]) {
        const dstMon = getMonitorById(tid);
        const moved = computeTransferredWidgetPos(srcLay, srcMon, dstMon);
        w.monitorLayouts[tid] = { x: moved.x, y: moved.y, size: w.size || "md" };
      }
    });
  };

  const renderMonitorChoices = () => {
    const mons = ensureMonitorsLoaded();
    const curMode = w.displayMode || "single";
    monSeg.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.dataset.dmode === curMode));
    monListEl.innerHTML = "";

    const connectedSet = new Set(mons.map((m, i) => getMonitorStableId(m, i)));
    const assigned = Array.isArray(w.monitorIds) ? w.monitorIds : [];

    mons.forEach((m, idx) => {
      const mid = getMonitorStableId(m, idx);
      const checked = curMode === "all" || assigned.includes(mid);
      const row = document.createElement("label");
      row.className = "dwe-mon-row" + (curMode === "all" ? " is-disabled" : "");
      const num = Number.isInteger(m.index) ? m.index + 1 : idx + 1;
      const tags = [];
      if (m.primary) tags.push("Chính");
      if (m.portrait || m.height > m.width) tags.push("Dọc");
      const dpiPct = m.scale_factor ? `${Math.round(m.scale_factor * 100)}%` : "100%";
      const lay = w.monitorLayouts?.[mid];
      const posTxt = lay ? `(${Math.round(lay.x)},${Math.round(lay.y)})` : `${m.width}x${m.height} · ${dpiPct}`;
      row.innerHTML = `
        <span class="dwe-mon-left">
          <input type="checkbox" ${checked ? "checked" : ""} ${curMode === "all" ? "disabled" : ""} />
          <span>Màn ${num}${tags.length ? " · " + tags.join(", ") : ""}</span>
        </span>
        <span class="dwe-mon-meta">${escapeHtml(posTxt)}</span>
      `;
      const cb = row.querySelector("input");
      cb?.addEventListener("change", () => {
        if (w.displayMode === "all") return;
        let nextIds = Array.isArray(w.monitorIds) ? [...w.monitorIds] : [];
        if (w.displayMode === "single") {
          nextIds = [mid];
        } else {
          if (cb.checked) {
            if (!nextIds.includes(mid)) nextIds.push(mid);
          } else {
            nextIds = nextIds.filter((id) => id !== mid);
          }
          if (nextIds.length === 0) {
            cb.checked = true;
            return;
          }
        }
        populateMissingLayouts(nextIds);
        w.monitorIds = nextIds;
        w.displayMode = nextIds.length > 1 ? "selected" : "single";
        w.userPinnedMonitors = true;
        delete w.themeMonitorId;
        renderMonitorChoices();
        commit(true);
        openWidgetEditor(w.id);
      });
      monListEl.appendChild(row);
    });

    const disconnectedIds = curMode === "all"
      ? []
      : assigned.filter((id) => !connectedSet.has(id));
    if (disconnectedIds.length > 0) {
      const offNote = document.createElement("div");
      offNote.className = "dwe-mon-offline";
      offNote.textContent = `Màn đã ngắt kết nối (${disconnectedIds.length}): giữ nguyên vị trí để tự hiện lại khi cắm lại.`;
      monListEl.appendChild(offNote);
    }
  };

  [["single", "1 màn"], ["selected", "Nhiều màn"], ["all", "Tất cả màn"]].forEach(([val, lbl]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.dataset.dmode = val;
    b.textContent = lbl;
    b.addEventListener("click", () => {
      const mons = ensureMonitorsLoaded();
      w.displayMode = val;
      w.userPinnedMonitors = true;
      delete w.themeMonitorId;
      if (val === "all") {
        const allIds = mons.map((m, i) => getMonitorStableId(m, i));
        populateMissingLayouts(allIds);
      } else if (val === "single") {
        const keep = (Array.isArray(w.monitorIds) && w.monitorIds[0]) || curMonId;
        populateMissingLayouts([keep]);
        w.monitorIds = [keep];
      } else {
        let curIds = Array.isArray(w.monitorIds) && w.monitorIds.length ? [...w.monitorIds] : [curMonId];
        populateMissingLayouts(curIds);
        w.monitorIds = curIds;
      }
      renderMonitorChoices();
      commit(true);
      openWidgetEditor(w.id);
    });
    monSeg.appendChild(b);
  });

  renderMonitorChoices();
  if (themeMonitors.length === 0) {
    invoke("list_monitors").then((res) => {
      if (Array.isArray(res?.monitors) && res.monitors.length > 0 && monListEl.isConnected) {
        themeMonitors = res.monitors;
        renderMonitorChoices();
      }
    }).catch(() => {});
  }
  const syncLabel = document.createElement("label");
  syncLabel.className = "dwe-mon-row";
  const syncInput = document.createElement("input"); syncInput.type = "checkbox"; syncInput.checked = w.syncLayout !== false;
  syncInput.addEventListener("change", () => { w.syncLayout = syncInput.checked; if (w.syncLayout) syncWidgetLayouts(w, curMonId); commit(); });
  syncLabel.append(syncInput, document.createTextNode("Đồng bộ vị trí và kích thước giữa các màn đã chọn"));
  monField.append(monSeg, monListEl, syncLabel);
  bodyEl.appendChild(monField);

  const positionField = document.createElement("div");
  positionField.className = "dwe-field";
  const screenName = getMonitorShortLabel(getMonitorById(curMonId));
  const positionLabel = document.createElement("span"); positionLabel.className = "dwe-lbl"; positionLabel.textContent = `Vị trí widget · ${screenName}`;
  const coords = document.createElement("div"); coords.className = "dwe-coordinates";
  ["x", "y"].forEach(axis => {
    const label = document.createElement("label"); label.textContent = axis.toUpperCase();
    const input = document.createElement("input"); input.type = "number"; input.className = "dwe-input";
    input.setAttribute("aria-label", `Vị trí ${axis.toUpperCase()}`); input.step = "16";
    input.dataset.positionAxis = axis; input.dataset.positionMonitor = curMonId;
    input.value = Math.round(w.monitorLayouts?.[curMonId]?.[axis] ?? w[axis]);
    input.addEventListener("change", () => {
      const value = Number(input.value); if (!Number.isFinite(value)) return;
      const layout = {...(w.monitorLayouts[curMonId] || {x:w.x,y:w.y,size:w.size})};
      const bounds = getMonitorLogicalBounds(getMonitorById(curMonId));
      const max = axis === "x" ? bounds.w - getCardLayoutBounds(w, resolveCardStyleClass(w)).cardW - 8 : bounds.h - 180;
      layout[axis] = Math.max(axis === "x" ? 8 : 32, Math.min(max, Math.round(value / 16) * 16));
      w.monitorLayouts[curMonId] = layout; w[axis] = layout[axis]; input.value = layout[axis];
      syncWidgetLayouts(w, curMonId); commit();
    });
    label.append(input); coords.append(label);
  });
  positionField.append(positionLabel, coords); bodyEl.append(positionField);

  // 2. Kích thước
  const sizeField = document.createElement("div");
  sizeField.className = "dwe-field";
  sizeField.innerHTML = `<span class="dwe-lbl">Kích thước thẻ</span>`;
  const sizeSeg = document.createElement("div");
  sizeSeg.className = "dwe-seg";
  const curSizeVal = (w.monitorLayouts?.[curMonId]?.size) || w.size || "md";
  [["sm", "Nhỏ (S)"], ["md", "Chuẩn (M)"], ["lg", "Rộng (L)"]].forEach(([val, lbl]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = lbl;
    b.className = curSizeVal === val ? "on" : "";
    b.addEventListener("click", () => {
      w.size = val;
      if (!w.monitorLayouts || typeof w.monitorLayouts !== "object") w.monitorLayouts = {};
      const curL = w.monitorLayouts[curMonId] || { x: w.x, y: w.y };
      w.monitorLayouts[curMonId] = { x: curL.x, y: curL.y, size: val };
      syncWidgetLayouts(w, curMonId);
      sizeSeg.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
      commit();
    });
    sizeSeg.appendChild(b);
  });
  sizeField.appendChild(sizeSeg);
  bodyEl.appendChild(sizeField);

  // 3. Phong cách thẻ (+ Không khung frameless)
  const styleField = document.createElement("div");
  styleField.className = "dwe-field";
  styleField.innerHTML = `<span class="dwe-lbl">Phong cách kính</span>`;
  const styleSeg = document.createElement("div");
  styleSeg.className = "dwe-seg";
  const colorWrap = document.createElement("div");
  colorWrap.className = "dwe-field";

  const refreshColorVisibility = () => {
    const effStyle = (!w.style || w.style === "inherit") ? widSettings.widgetsStyle : w.style;
    colorWrap.hidden = !(
      w.type.startsWith("mond_") ||
      w.type.startsWith("mist_") ||
      w.type.startsWith("robot_") ||
      w.style === "frameless" ||
      effStyle === "frameless"
    );
  };

  [
    ["inherit", "Chung"],
    ["original", "Original"],
    ["crystal", "Crystal"],
    ["obsidian", "Obsidian"],
    ["frameless", "Không khung"]
  ].forEach(([val, lbl]) => {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = lbl;
    b.className = (w.style || "inherit") === val ? "on" : "";
    b.addEventListener("click", () => {
      w.style = val;
      styleSeg.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
      refreshColorVisibility();
      commit();
    });
    styleSeg.appendChild(b);
  });
  styleField.appendChild(styleSeg);
  bodyEl.appendChild(styleField);

  // 3b. Color 1 & Color 2 cho Mond / Không khung
  const buildColorPickerRow = (label, optKey, fallbackColor) => {
    const row = document.createElement("div");
    row.className = "dwe-field";
    const curVal = w.opts?.[optKey] || fallbackColor;
    row.innerHTML = `<span class="dwe-lbl">${label}</span>`;
    const swatchRow = document.createElement("div");
    swatchRow.className = "dwe-swatches";
    const nativeInput = document.createElement("input");
    nativeInput.type = "color";
    nativeInput.className = "dwe-color-input";
    nativeInput.value = curVal;
    nativeInput.setAttribute("aria-label", label);

    const syncSwatches = (hex) => {
      swatchRow.querySelectorAll(".dwe-swatch").forEach((sw) => {
        sw.classList.toggle("on", sw.dataset.hex?.toLowerCase() === hex.toLowerCase());
      });
      nativeInput.value = hex;
    };

    MOND_COLOR_PRESETS.forEach((hex) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "dwe-swatch" + (curVal.toLowerCase() === hex.toLowerCase() ? " on" : "");
      btn.dataset.hex = hex;
      btn.style.background = hex;
      btn.title = hex;
      btn.setAttribute("aria-label", `${label} ${hex}`);
      btn.addEventListener("click", () => {
        w.opts[optKey] = hex;
        syncSwatches(hex);
        commit();
      });
      swatchRow.appendChild(btn);
    });

    nativeInput.addEventListener("input", (e) => {
      w.opts[optKey] = e.target.value;
      syncSwatches(e.target.value);
      commit();
    });
    swatchRow.appendChild(nativeInput);
    row.appendChild(swatchRow);
    return row;
  };
  colorWrap.append(
    buildColorPickerRow("Màu chính (Color 1)", "color1", "#ffffff"),
    buildColorPickerRow("Màu nhấn (Color 2)", "color2", w.type.startsWith("mist_") ? "#a5f3fc" : (w.type.startsWith("robot_") ? "#38bdf8" : "#fa7e00"))
  );
  refreshColorVisibility();
  bodyEl.appendChild(colorWrap);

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

  const langTypes = ["bloom_clock", "bloom_day", "bloom_media", "mond_clock", "mist_clock", "mist_weather", "mist_listening", "mist_visualizer", "robot_day", "robot_date"];
  if (w.opts?.refStyle && !langTypes.includes(w.type)) langTypes.push(w.type);
  if (langTypes.includes(w.type)) {
    const defLang = (w.type.startsWith("mist_") || w.type.startsWith("robot_")) ? "en" : "vi";
    const langField = document.createElement("div");
    langField.className = "dwe-field";
    langField.innerHTML = `<span class="dwe-lbl">Ngôn ngữ hiển thị</span>`;
    const langSeg = document.createElement("div");
    langSeg.className = "dwe-seg";
    [["vi", "Tiếng Việt"], ["en", "English"]].forEach(([val, lbl]) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = lbl;
      b.className = (w.opts?.lang || defLang) === val ? "on" : "";
      b.addEventListener("click", () => {
        w.opts.lang = val;
        langSeg.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
        commit();
      });
      langSeg.appendChild(b);
    });
    langField.appendChild(langSeg);
    bodyEl.appendChild(langField);
    if (w.type === "bloom_clock" || w.type === "mond_clock" || w.type === "mist_clock" || w.type === "robot_date") {
      addToggle("Định dạng 12 giờ (AM/PM)", !!w.opts?.hour12, (v) => { w.opts.hour12 = v; });
    }
  } else if (w.type === "clock") {
    addToggle("Hiển thị kim giây", w.opts?.showSeconds !== false, (v) => { w.opts.showSeconds = v; });
  } else if (w.type === "digital") {
    addToggle("Hiển thị giây", !!w.opts?.showSeconds, (v) => { w.opts.showSeconds = v; });
    addToggle("Định dạng 12 giờ (AM/PM)", !!w.opts?.hour12, (v) => { w.opts.hour12 = v; });
  } else if (w.type === "flip_clock") {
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
  } else if (w.type === "countdown") {
    const defDate = `${new Date().getFullYear() + 1}-01-01`;
    const evField = document.createElement("div");
    evField.className = "dwe-field";
    evField.innerHTML = `
      <label class="dwe-lbl" for="wEdCdName">Tên sự kiện</label>
      <input type="text" class="dwe-input" id="wEdCdName" maxlength="36" value="${escapeHtml(w.opts?.eventName || "Sự kiện mới")}" />
    `;
    evField.querySelector("input")?.addEventListener("input", (e) => {
      w.opts.eventName = e.target.value;
      commit();
    });
    const dtField = document.createElement("div");
    dtField.className = "dwe-field";
    dtField.innerHTML = `
      <label class="dwe-lbl" for="wEdCdDate">Ngày đích</label>
      <input type="date" class="dwe-input" id="wEdCdDate" value="${escapeHtml(w.opts?.targetDate || defDate)}" />
    `;
    dtField.querySelector("input")?.addEventListener("change", (e) => {
      w.opts.targetDate = e.target.value;
      commit();
    });
    bodyEl.append(evField, dtField);
  } else if (w.type === "quote") {
    const qField = document.createElement("div");
    qField.className = "dwe-field";
    qField.innerHTML = `
      <label class="dwe-lbl" for="wEdQuoteTxt">Nội dung trích dẫn / ghi chú</label>
      <textarea class="dwe-input dwe-textarea" id="wEdQuoteTxt" rows="3" maxlength="180">${escapeHtml(w.opts?.quote || "Tập trung vào điều thực sự quan trọng hôm nay.")}</textarea>
    `;
    qField.querySelector("textarea")?.addEventListener("input", (e) => {
      w.opts.quote = e.target.value;
      commit();
    });
    const aField = document.createElement("div");
    aField.className = "dwe-field";
    aField.innerHTML = `
      <label class="dwe-lbl" for="wEdQuoteAuthor">Tác giả / Nhãn</label>
      <input type="text" class="dwe-input" id="wEdQuoteAuthor" maxlength="40" value="${escapeHtml(w.opts?.author || "Ghi chú cá nhân")}" />
    `;
    aField.querySelector("input")?.addEventListener("input", (e) => {
      w.opts.author = e.target.value;
      commit();
    });
    bodyEl.append(qField, aField);
  } else if (w.type === "photo") {
    const pField = document.createElement("div");
    pField.className = "dwe-field";
    pField.innerHTML = `<span class="dwe-lbl">Ảnh hiển thị (tối đa 480px)</span>`;
    const row = document.createElement("div");
    row.className = "dwe-photo-acts";
    const fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = "image/png,image/jpeg,image/webp,image/gif";
    fileInput.hidden = true;
    const pickBtn = document.createElement("button");
    pickBtn.type = "button";
    pickBtn.className = "dwe-file-btn";
    pickBtn.innerHTML = `${widIcon("photo", "dw-svg-sm")}<span>Chọn ảnh từ máy...</span>`;
    pickBtn.addEventListener("click", () => fileInput.click());
    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "dwe-btn";
    clearBtn.textContent = "Xóa ảnh";
    clearBtn.disabled = !sanitizePhotoDataUrl(w.opts?.photoDataUrl);
    clearBtn.addEventListener("click", () => {
      delete w.opts.photoDataUrl;
      clearBtn.disabled = true;
      commit();
    });
    fileInput.addEventListener("change", async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      if (file.size > MAX_PHOTO_UPLOAD_BYTES || !ALLOWED_PHOTO_MIME_TYPES.includes(file.type)) {
        showUndoToast("Chỉ hỗ trợ ảnh PNG, JPEG, WEBP hoặc GIF tối đa 10 MB.", false);
        fileInput.value = "";
        return;
      }
      try {
        const dataUrl = sanitizePhotoDataUrl(await resizeImageToDataUrl(file, 480, 0.82));
        if (!dataUrl) {
          showUndoToast("Ảnh sau nén vượt quá giới hạn 512 KB.", false);
        } else {
          w.opts.photoDataUrl = dataUrl;
          clearBtn.disabled = false;
          commit();
        }
      } catch (_) {
        showUndoToast("Không thể đọc tệp ảnh đã chọn.", false);
      }
      fileInput.value = "";
    });
    row.append(fileInput, pickBtn, clearBtn);
    pField.appendChild(row);
    bodyEl.appendChild(pField);
  } else if (w.type === "clipboard") {
    const maxField = document.createElement("div");
    maxField.className = "dwe-field";
    maxField.innerHTML = `<span class="dwe-lbl">Số mục hiển thị</span>`;
    const maxSeg = document.createElement("div");
    maxSeg.className = "dwe-seg";
    const curMax = Number(w.opts?.maxItems) || 4;
    [3, 5, 8].forEach((num) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = `${num} mục`;
      b.className = curMax === num ? "on" : "";
      b.addEventListener("click", () => {
        w.opts.maxItems = num;
        maxSeg.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
        commit();
      });
      maxSeg.appendChild(b);
    });
    maxField.appendChild(maxSeg);
    bodyEl.appendChild(maxField);
  } else if (w.type === "mist_rail") {
    if (!w.opts || typeof w.opts !== "object") w.opts = {};
    w.opts.railButtons = normalizeRailButtons(w.opts.railButtons);
    const railField = document.createElement("div");
    railField.className = "dwe-field";
    const headRow = document.createElement("div");
    headRow.className = "dwe-rail-head";
    const headLbl = document.createElement("span");
    headLbl.className = "dwe-lbl";
    headLbl.textContent = "Nút mở nhanh (Thêm / Sửa / Xóa)";
    const headActs = document.createElement("div");
    headActs.className = "dwe-rail-head-acts";
    const addBtn = document.createElement("button");
    addBtn.type = "button";
    addBtn.className = "dwe-btn dwe-rail-mini";
    addBtn.textContent = "+ Thêm";
    const resetRailBtn = document.createElement("button");
    resetRailBtn.type = "button";
    resetRailBtn.className = "dwe-btn dwe-rail-mini";
    resetRailBtn.textContent = "Mặc định";
    headActs.append(addBtn, resetRailBtn);
    headRow.append(headLbl, headActs);

    const listEl = document.createElement("div");
    listEl.className = "dwe-rail-list";
    const formEl = document.createElement("div");
    formEl.className = "dwe-rail-form";
    formEl.hidden = true;

    let cachedBrowsers = [{ id: "default", name: "Mặc định Windows", exe_path: "" }];
    let editIdx = -1;
    let isAdding = false;

    const getBrowserDisplayName = (bid) => {
      if (!bid || bid === "default") return "Mặc định Windows";
      const found = cachedBrowsers.find((b) => b.id === bid);
      if (found) return found.name;
      const tail = String(bid).replace(/\\/g, "/").split("/").pop();
      return tail || bid;
    };

    const openRailItemForm = (idx) => {
      const btns = normalizeRailButtons(w.opts.railButtons);
      if (idx === -1 && btns.length >= 12) {
        showUndoToast("Tối đa 12 nút mở nhanh trên thanh.", false);
        return;
      }
      isAdding = idx === -1;
      editIdx = idx;
      const cur = isAdding
        ? { id: `rb_${Date.now()}`, label: "YouTube", icon: "rail_yt", kind: "url", target: "https://www.youtube.com", browser: "default" }
        : { ...btns[idx] };
      formEl.hidden = false;
      formEl.innerHTML = "";

      const kindLbl = document.createElement("span");
      kindLbl.className = "dwe-lbl";
      kindLbl.textContent = "Loại hành động";
      const kindSel = document.createElement("select");
      kindSel.className = "dwe-select";
      [
        ["url", "Trang web (URL · YouTube, v.v.)"],
        ["folder", "Thư mục Windows"],
        ["app", "Ứng dụng (.exe / .lnk)"],
        ["builtin", "Tính năng Island"]
      ].forEach(([kv, kl]) => {
        const o = document.createElement("option");
        o.value = kv;
        o.textContent = kl;
        kindSel.appendChild(o);
      });
      kindSel.value = cur.kind || "url";

      const labelLbl = document.createElement("span");
      labelLbl.className = "dwe-lbl";
      labelLbl.textContent = "Tên hiển thị (tooltip)";
      const labelInp = document.createElement("input");
      labelInp.type = "text";
      labelInp.className = "dwe-input";
      labelInp.maxLength = 60;
      labelInp.value = cur.label || "";
      labelInp.placeholder = "Ví dụ: YouTube, Brave Music, Downloads...";

      const targetLbl = document.createElement("span");
      targetLbl.className = "dwe-lbl";
      targetLbl.textContent = "Liên kết / Đường dẫn";
      const targetInp = document.createElement("input");
      targetInp.type = "text";
      targetInp.className = "dwe-input";
      targetInp.maxLength = 512;
      targetInp.value = cur.target || "";
      targetInp.placeholder = "https://www.youtube.com hoặc C:\\...";

      const quickRow = document.createElement("div");
      quickRow.className = "dwe-rail-chips";
      [
        { label: "YouTube", icon: "rail_yt", kind: "url", target: "https://www.youtube.com" },
        { label: "Facebook", icon: "rail_web", kind: "url", target: "https://www.facebook.com" },
        { label: "Gmail", icon: "rail_mail", kind: "url", target: "https://mail.google.com" },
        { label: "ChatGPT", icon: "rail_chat", kind: "url", target: "https://chatgpt.com" },
        { label: "Downloads", icon: "rail_dl", kind: "folder", target: "shell:Downloads" },
        { label: "This PC", icon: "rail_pc", kind: "folder", target: "shell:MyComputerFolder" }
      ].forEach((preset) => {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "dwe-btn dwe-rail-chip";
        chip.textContent = preset.label;
        chip.addEventListener("click", () => {
          kindSel.value = preset.kind;
          targetInp.value = preset.target;
          if (!labelInp.value.trim() || isAdding) labelInp.value = preset.label;
          selectedIcon = preset.icon;
          renderIconGrid();
          syncFormKindVisibility();
        });
        quickRow.appendChild(chip);
      });

      const builtinSel = document.createElement("select");
      builtinSel.className = "dwe-select";
      [
        ["gallery", "Mở Thư viện Widgets"],
        ["settings", "Mở Cài đặt Island"],
        ["music", "Mở Thư viện Âm nhạc"]
      ].forEach(([bv, bl]) => {
        const o = document.createElement("option");
        o.value = bv;
        o.textContent = bl;
        builtinSel.appendChild(o);
      });
      if (cur.kind === "builtin") builtinSel.value = cur.target || "gallery";

      const browserWrap = document.createElement("div");
      browserWrap.className = "dwe-rail-browser-wrap";
      const browserLbl = document.createElement("span");
      browserLbl.className = "dwe-lbl";
      browserLbl.textContent = "Trình duyệt mở link (Chrome, Brave, Edge, Cốc Cốc...)";
      const browserSel = document.createElement("select");
      browserSel.className = "dwe-select";
      const customBrowserInp = document.createElement("input");
      customBrowserInp.type = "text";
      customBrowserInp.className = "dwe-input";
      customBrowserInp.maxLength = 300;
      customBrowserInp.placeholder = "Dán đường dẫn đầy đủ tới .exe của trình duyệt...";

      const fillBrowserOptions = () => {
        const prevVal = cur.browser || "default";
        browserSel.innerHTML = "";
        cachedBrowsers.forEach((b) => {
          const o = document.createElement("option");
          o.value = b.id;
          o.textContent = b.name;
          browserSel.appendChild(o);
        });
        const customOpt = document.createElement("option");
        customOpt.value = "__custom__";
        customOpt.textContent = "Chọn file .exe trình duyệt khác...";
        browserSel.appendChild(customOpt);
        const isKnown = cachedBrowsers.some((b) => b.id === prevVal);
        if (isKnown) {
          browserSel.value = prevVal;
          customBrowserInp.hidden = true;
        } else {
          browserSel.value = "__custom__";
          customBrowserInp.value = prevVal;
          customBrowserInp.hidden = false;
        }
      };
      fillBrowserOptions();
      browserSel.addEventListener("change", () => {
        customBrowserInp.hidden = browserSel.value !== "__custom__";
      });
      browserWrap.append(browserLbl, browserSel, customBrowserInp);

      let selectedIcon = WID_ICONS[cur.icon] ? cur.icon : "rail_yt";
      const iconLbl = document.createElement("span");
      iconLbl.className = "dwe-lbl";
      iconLbl.textContent = "Biểu tượng";
      const iconGrid = document.createElement("div");
      iconGrid.className = "dwe-rail-icons";
      const renderIconGrid = () => {
        iconGrid.innerHTML = "";
        RAIL_ICON_CHOICES.forEach(([icKey, icTitle]) => {
          const ib = document.createElement("button");
          ib.type = "button";
          ib.className = `dwe-rail-icbtn${selectedIcon === icKey ? " on" : ""}`;
          ib.title = icTitle;
          ib.setAttribute("aria-label", icTitle);
          ib.innerHTML = widIcon(icKey);
          ib.addEventListener("click", () => {
            selectedIcon = icKey;
            renderIconGrid();
          });
          iconGrid.appendChild(ib);
        });
      };
      renderIconGrid();

      const syncFormKindVisibility = () => {
        const k = kindSel.value;
        targetInp.hidden = k === "builtin";
        builtinSel.hidden = k !== "builtin";
        browserWrap.hidden = k !== "url";
        if (k === "folder") targetInp.placeholder = "shell:Downloads hoặc D:\\ThuMuc";
        else if (k === "app") targetInp.placeholder = "C:\\Program Files\\App\\app.exe";
        else targetInp.placeholder = "https://www.youtube.com";
      };
      kindSel.addEventListener("change", syncFormKindVisibility);
      syncFormKindVisibility();

      const actRow = document.createElement("div");
      actRow.className = "dwe-rail-form-acts";
      const saveItemBtn = document.createElement("button");
      saveItemBtn.type = "button";
      saveItemBtn.className = "dwe-btn primary";
      saveItemBtn.textContent = isAdding ? "Thêm nút" : "Lưu nút";
      saveItemBtn.addEventListener("click", () => {
        const k = kindSel.value;
        const rawTarget = k === "builtin" ? builtinSel.value : targetInp.value.trim();
        const chosenBrowser = k === "url"
          ? (browserSel.value === "__custom__" ? customBrowserInp.value.trim() : browserSel.value)
          : "";
        if (k === "url" && browserSel.value === "__custom__" && !chosenBrowser.toLowerCase().endsWith(".exe")) {
          showUndoToast("Vui lòng nhập đường dẫn .exe hợp lệ cho trình duyệt tùy chọn.", false);
          return;
        }
        const candidate = sanitizeRailButton({
          id: cur.id,
          label: labelInp.value.trim() || rawTarget,
          icon: selectedIcon,
          kind: k,
          target: rawTarget,
          browser: chosenBrowser
        }, isAdding ? btns.length : editIdx);
        if (!candidate) {
          showUndoToast("Liên kết hoặc đường dẫn không hợp lệ (URL phải bắt đầu bằng https:// hoặc http://).", false);
          return;
        }
        const nextBtns = [...btns];
        if (isAdding) nextBtns.push(candidate);
        else nextBtns[editIdx] = candidate;
        w.opts.railButtons = nextBtns;
        formEl.hidden = true;
        editIdx = -1;
        isAdding = false;
        commit();
        renderRailList();
      });
      const cancelItemBtn = document.createElement("button");
      cancelItemBtn.type = "button";
      cancelItemBtn.className = "dwe-btn";
      cancelItemBtn.textContent = "Hủy";
      cancelItemBtn.addEventListener("click", () => {
        formEl.hidden = true;
        editIdx = -1;
        isAdding = false;
      });
      actRow.append(cancelItemBtn, saveItemBtn);

      formEl.append(
        kindLbl, kindSel,
        labelLbl, labelInp,
        targetLbl, targetInp, builtinSel,
        quickRow,
        browserWrap,
        iconLbl, iconGrid,
        actRow
      );
      scheduleSyncRects();
    };

    const renderRailList = () => {
      listEl.innerHTML = "";
      const btns = normalizeRailButtons(w.opts.railButtons);
      btns.forEach((btn, idx) => {
        const row = document.createElement("div");
        row.className = "dwe-rail-row";
        const info = document.createElement("div");
        info.className = "dwe-rail-info";
        const ic = document.createElement("span");
        ic.className = "dwe-rail-row-ico";
        ic.innerHTML = widIcon(btn.icon || "rail_web");
        const txt = document.createElement("div");
        txt.className = "dwe-rail-row-txt";
        const t1 = document.createElement("div");
        t1.className = "dwe-rail-row-lbl";
        t1.textContent = btn.label;
        const t2 = document.createElement("div");
        t2.className = "dwe-rail-row-sub";
        t2.textContent = btn.kind === "url"
          ? `${btn.target} · ${getBrowserDisplayName(btn.browser)}`
          : btn.target;
        txt.append(t1, t2);
        info.append(ic, txt);

        const acts = document.createElement("div");
        acts.className = "dwe-rail-row-acts";
        const upB = document.createElement("button");
        upB.type = "button";
        upB.className = "dwe-btn dwe-rail-mini";
        upB.textContent = "↑";
        upB.title = "Lên";
        upB.disabled = idx === 0;
        upB.addEventListener("click", () => {
          const nextBtns = [...btns];
          [nextBtns[idx - 1], nextBtns[idx]] = [nextBtns[idx], nextBtns[idx - 1]];
          w.opts.railButtons = nextBtns;
          commit();
          renderRailList();
        });
        const edB = document.createElement("button");
        edB.type = "button";
        edB.className = "dwe-btn dwe-rail-mini";
        edB.textContent = "Sửa";
        edB.addEventListener("click", () => openRailItemForm(idx));
        const delB = document.createElement("button");
        delB.type = "button";
        delB.className = "dwe-btn dwe-rail-mini danger";
        delB.textContent = "Xóa";
        delB.disabled = btns.length <= 1;
        delB.title = btns.length <= 1 ? "Cần giữ ít nhất 1 nút trên thanh" : "Xóa nút này";
        delB.addEventListener("click", () => {
          if (btns.length <= 1) return;
          w.opts.railButtons = btns.filter((_, i) => i !== idx);
          if (editIdx === idx) formEl.hidden = true;
          commit();
          renderRailList();
        });
        acts.append(upB, edB, delB);
        row.append(info, acts);
        listEl.appendChild(row);
      });
    };

    addBtn.addEventListener("click", () => openRailItemForm(-1));
    resetRailBtn.addEventListener("click", () => {
      w.opts.railButtons = DEFAULT_MIST_RAIL_BUTTONS.map((b) => ({ ...b }));
      formEl.hidden = true;
      commit();
      renderRailList();
      showUndoToast("Đã khôi phục 5 nút mặc định.", false);
    });

    renderRailList();
    invoke("list_installed_browsers").then((res) => {
      if (Array.isArray(res) && res.length > 0) {
        cachedBrowsers = res;
        if (listEl.isConnected) renderRailList();
        if (!formEl.hidden) openRailItemForm(isAdding ? -1 : editIdx);
      }
    }).catch(() => {});

    railField.append(headRow, listEl, formEl);
    bodyEl.appendChild(railField);
  }

  setAnimatedHidden(widgetEditor, false);
  renderWidgets();
  scheduleSyncRects();
}

function setWidgetArrangeMode(enabled, broadcast = true) {
  arrangingWidgets = !!enabled;
  document.body.classList.toggle("is-arranging", arrangingWidgets);
  const bar = document.getElementById("widgetArrangeBar");
  if (bar) bar.hidden = !arrangingWidgets;
  if (arrangingWidgets) {
    editingWidgetId = null;
    setAnimatedHidden(widgetGallery, true);
    setAnimatedHidden(widgetEditor, true);
    setAnimatedHidden(widgetCtxMenu, true);
  }
  renderWidgets();
  scheduleSyncRects();
  if (broadcast) {
    emit("island-widget-arrange-sync", {
      enabled: arrangingWidgets,
      sourceWindow: currentWindowLabel
    }).catch(() => {});
  }
}

listen("island-widget-arrange-sync", (e) => {
  if (viewMode !== "widgets") return;
  const p = e?.payload;
  if (!p || p.sourceWindow === currentWindowLabel) return;
  setWidgetArrangeMode(!!p.enabled, false);
}).catch(() => {});
document.getElementById("btnArrangeWidgets")?.addEventListener("click", () => setWidgetArrangeMode(true));
document.getElementById("btnFinishArrange")?.addEventListener("click", () => setWidgetArrangeMode(false));
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && arrangingWidgets) { e.preventDefault(); setWidgetArrangeMode(false); }
});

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
  if (widgetToast) setAnimatedHidden(widgetToast, true);
  saveWidgetsData().then(() => invoke("sync_widget_windows").catch(() => {}));
  renderWidgets();
  if (!widgetGallery.hidden) renderGallery();
});

// ============================================================
// DESKTOP LAYOUT PRESETS (MISTY FOREST & BENTO PRESETS)
// ============================================================
function buildPresetWidgets(presetId) {
  if (typeof REFERENCE_WIDGET_PRESETS !== "undefined" && REFERENCE_WIDGET_PRESETS.some(p => p.id === presetId)) return buildReferencePresetWidgets(presetId);
  const vw = window.innerWidth || 1920;
  const vh = window.innerHeight || 1080;
  const snap = (n) => Math.round(n / 16) * 16;
  const stamp = Date.now();
  const mk = (idx, spec) => normalizeWidget({ id: `p_${presetId}_${stamp}_${idx}`, ...spec }, idx);

  if (presetId === "mond_cinema") {
    return [
      mk(0, { type: "mond_clock", x: Math.max(48, snap(vw * 0.5 - 144)), y: Math.max(64, snap(vh * 0.16)), size: "lg" }),
      mk(1, { type: "mond_media", x: Math.max(48, snap(vw * 0.5 - 120)), y: Math.max(224, snap(vh * 0.42)), size: "md" }),
      mk(2, { type: "mond_weather", x: Math.max(32, snap(vw * 0.08)), y: Math.max(80, snap(vh * 0.18)), size: "md" }),
      mk(3, { type: "mond_bin", x: Math.max(32, snap(vw - 256)), y: Math.max(200, Math.min(vh - 120, snap(vh * 0.72))), size: "sm" })
    ];
  }

  if (presetId === "chill_lofi") {
    const warm = { color1: "#fff7ed", color2: "#fb923c" };
    const yClock = Math.max(64, snap(vh * 0.12));
    const yQuote = Math.max(yClock + 144, snap(vh * 0.34));
    const yVis = Math.max(yQuote + 112, Math.min(vh - 192, snap(vh * 0.56)));
    const rightX = Math.max(448, snap(vw - 280));
    return [
      mk(0, { type: "mist_clock", x: Math.max(32, snap(vw * 0.08)), y: yClock, size: "lg", style: "frameless", opts: { ...warm, lang: "en" } }),
      mk(1, { type: "quote", x: Math.max(32, snap(vw * 0.08)), y: yQuote, size: "md", style: "frameless", opts: { ...warm, quote: "Slow down, breathe in, and focus on one thing.", author: "Chill Lofi" } }),
      mk(2, { type: "mist_visualizer", x: Math.max(32, snap(vw * 0.08)), y: yVis, size: "md", style: "frameless", opts: { ...warm, lang: "en" } }),
      mk(3, { type: "weather", x: rightX, y: yClock, size: "md", style: "frameless", opts: { ...warm } }),
      mk(4, { type: "tasks", x: rightX, y: Math.max(yClock + 192, snap(vh * 0.40)), size: "md", opts: { ...warm } })
    ];
  }

  if (presetId === "bento_focus") {
    const col2 = Math.max(304, snap(vw - 264));
    const col1 = Math.max(32, snap(col2 - 256));
    const r2 = Math.min(vh - 300, 256);
    const r3 = Math.min(vh - 160, 464);
    return [
      mk(0, { type: "flip_clock", x: col1, y: 64, size: "md" }),
      mk(1, { type: "weather", x: col2, y: 64, size: "md" }),
      mk(2, { type: "system", x: col1, y: r2, size: "md" }),
      mk(3, { type: "tasks", x: col2, y: r2 + 16, size: "md" }),
      mk(4, { type: "vol_ctrl", x: col1, y: r3, size: "md" }),
      mk(5, { type: "folders", x: col2, y: r3 + 32, size: "md" })
    ];
  }

  // Default: "misty_forest"
  const baseX = Math.max(112, snap(vw * 0.10));
  return [
    mk(0, { type: "mist_rail", x: 16, y: Math.max(80, snap(vh * 0.12)), size: "md" }),
    mk(1, { type: "mist_listening", x: baseX, y: Math.max(48, snap(vh * 0.06)), size: "md" }),
    mk(2, {
      type: "quote",
      x: Math.max(144, snap(vw * 0.13)),
      y: Math.max(176, snap(vh * 0.21)),
      size: "md",
      style: "frameless",
      opts: { color1: "#ffffff", color2: "#a5f3fc", quote: "It is impossible to live without failing.", author: "J.K. Rowling" }
    }),
    mk(3, { type: "mist_clock", x: baseX, y: Math.max(304, snap(vh * 0.34)), size: "lg" }),
    mk(4, { type: "mist_weather", x: Math.min(vw - 300, Math.max(384, baseX + 288)), y: Math.max(288, snap(vh * 0.32)), size: "md" }),
    mk(5, { type: "mist_visualizer", x: baseX, y: Math.max(576, Math.min(vh - 160, snap(vh * 0.62))), size: "md" })
  ];
}

function applyWidgetPreset(presetId) {
  if (typeof REFERENCE_WIDGET_PRESETS !== "undefined" && REFERENCE_WIDGET_PRESETS.some(p => p.id === presetId)) return applyReferenceWidgetPreset(presetId);
  const preset = DESKTOP_PRESETS.find((p) => p.id === presetId);
  if (!preset) return;
  flipPrevState.clear();
  stopwatchStates.clear();
  calcStates.clear();
  lastDeleted = null;
  closeWidgetEditor();
  const curMonId = getCurrentMonitorId();
  const newPresetWidgets = buildPresetWidgets(presetId).map((w) => ({
    ...w,
    displayMode: "single",
    monitorIds: [curMonId],
    monitorLayouts: { [curMonId]: { x: w.x, y: w.y, size: w.size || "md" } },
    userPinnedMonitors: false,
    themeMonitorId: curMonId
  }));
  const keptOthers = placedWidgets.filter((w) => {
    if (w.userPinnedMonitors) return true;
    if (w.themeMonitorId === curMonId) return false;
    if (w.displayMode === "all") return true;
    if (Array.isArray(w.monitorIds) && w.monitorIds.includes(curMonId)) {
      const rest = w.monitorIds.filter((id) => id !== curMonId);
      if (rest.length === 0) return false;
      w.monitorIds = rest;
      if (w.monitorLayouts) delete w.monitorLayouts[curMonId];
      return true;
    }
    return true;
  });
  placedWidgets = [...keptOthers, ...newPresetWidgets];
  saveWidgetsData().then(() => invoke("sync_widget_windows").catch(() => {}));
  renderWidgets();
  if (!widgetGallery.hidden) renderGallery();
  showUndoToast(`Đã áp dụng bố cục "${preset.title}"`, false);
}

// ============================================================
// GALLERY, VIEW TABS, SEARCH & CATEGORY FILTER (#widgetCatTabs)
// ============================================================
function foldViText(s) {
  return String(s || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

function switchGalleryView(viewName) {
  const nextView = ["library", "themes", "active"].includes(viewName) ? viewName : "library";
  activeGalleryView = nextView;
  document.querySelectorAll("#dwgViewTabs [data-gview]").forEach((btn) => {
    const isOn = btn.dataset.gview === nextView;
    btn.classList.toggle("on", isOn);
    btn.setAttribute("aria-selected", isOn ? "true" : "false");
  });
  const libSec = document.getElementById("dwgLibrarySection");
  const presetSec = document.getElementById("dwgPresetSection");
  const activeSec = document.getElementById("dwgActiveSection");
  if (libSec) libSec.hidden = nextView !== "library";
  if (presetSec) presetSec.hidden = nextView !== "themes";
  if (activeSec) activeSec.hidden = nextView !== "active";
  scheduleSyncRects();
}

function createGalleryItemBtn(wt) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "dwg-item";
  btn.innerHTML = `
    <span class="dwg-item-badge" style="background:${wt.color}">${widIcon(wt.type)}</span>
    <div class="dwg-item-body">
      <div class="dwg-item-title">${escapeHtml(wt.title)}</div>
      <div class="dwg-item-desc">${escapeHtml(wt.desc)}</div>
    </div>
    <span class="dwg-item-plus">${widIcon("plus", "dw-svg-sm")}</span>
  `;
  btn.addEventListener("click", () => {
    const curMonId = getCurrentMonitorId();
    const visibleCount = placedWidgets.filter((x) => isWidgetVisibleOnMonitor(x, curMonId)).length;
    const offset = (visibleCount % 5) * 32;
    const isMond = wt.type.startsWith("mond_");
    const isMist = wt.type.startsWith("mist_") || wt.type.startsWith("bloom_");
    const isRobot = wt.type.startsWith("robot_");
    const isFrameless = isMond || isMist || isRobot;
    let initOpts = {};
    if (isMist) initOpts = { color1: "#ffffff", color2: "#a5f3fc", lang: "en" };
    else if (isRobot) initOpts = { color1: "#ffffff", color2: "#38bdf8", lang: "en", hour12: false };
    else if (isMond) initOpts = { color1: "#ffffff", color2: "#fa7e00" };
    const nx = 48 + offset;
    const ny = 64 + offset;
    placedWidgets.push(normalizeWidget({
      id: `w_${Date.now()}_${Math.floor(Math.random() * 99)}`,
      type: wt.type,
      x: nx,
      y: ny,
      style: isFrameless ? "frameless" : "inherit",
      opacity: 100,
      opts: initOpts,
      displayMode: "single",
      monitorIds: [curMonId],
      monitorLayouts: { [curMonId]: { x: nx, y: ny, size: "md" } },
      userPinnedMonitors: true
    }));
    saveWidgetsData().then(() => invoke("sync_widget_windows").catch(() => {}));
    renderWidgets();
    renderGallery();
  });
  return btn;
}

document.getElementById("themePauseOnBattery")?.addEventListener("change", (e) => {
  selectedPauseOnBattery = Boolean(e.target.checked);
});

function pathBasename(p) {
  if (!p || typeof p !== "string") return "";
  const clean = p.replace(/\\/g, "/");
  return clean.split("/").pop() || clean;
}

function syncThemeStateObj(st, syncSelection = false) {
  if (!st || typeof st !== "object") return;
  const firstState = !activeThemeState;
  activeThemeState = st;
  if (typeof st.layout_locked === "boolean") layoutLocked = st.layout_locked;
  // Saving a file is not applying it: retain the user's pending Video selection.
  if (firstState || syncSelection) {
    if (st.mode === "static" || st.mode === "video") selectedBgMode = st.mode;
    if (st.fit_mode === "fit" || st.fit_mode === "fill") selectedFitMode = st.fit_mode;
    if (typeof st.pause_on_battery === "boolean") selectedPauseOnBattery = st.pause_on_battery;
    const batteryToggle = document.getElementById("themePauseOnBattery");
    if (batteryToggle) batteryToggle.checked = selectedPauseOnBattery;
  }
  if (Number.isInteger(st.monitor_index)) selectedMonitorIdx = st.monitor_index;
}

function ensureSelectedThemeMonitorIds() {
  const mons = themeMonitors.length > 0
    ? themeMonitors
    : [{ index: 0, id: getCurrentMonitorId() || "IDX:0", name: "Màn hình 1", width: window.innerWidth || 1920, height: window.innerHeight || 1080, scale_factor: 1, primary: true }];
  const validSet = new Set(mons.map((m, i) => getMonitorStableId(m, i)));
  selectedThemeMonitorIds = selectedThemeMonitorIds.filter((id) => validSet.has(id));
  if (selectedThemeMonitorIds.length === 0) {
    const defId = validSet.has(getCurrentMonitorId())
      ? getCurrentMonitorId()
      : getMonitorStableId(mons.find((m) => m.primary) || mons[0], 0);
    selectedThemeMonitorIds = [defId];
  }
  const firstMon = getMonitorById(selectedThemeMonitorIds[0]) || mons[0];
  selectedMonitorIdx = Number.isInteger(firstMon?.index) ? firstMon.index : 0;
  return mons;
}

async function loadThemePackData() {
  const [packsRes, stateRes, monRes] = await Promise.allSettled([
    invoke("list_theme_packs"),
    invoke("get_active_theme_state"),
    invoke("list_monitors")
  ]);
  if (packsRes.status === "fulfilled" && packsRes.value) {
    const arr = Array.isArray(packsRes.value) ? packsRes.value : packsRes.value.packs;
    if (Array.isArray(arr)) themePacks = arr;
  }
  if (stateRes.status === "fulfilled" && stateRes.value) {
    syncThemeStateObj(stateRes.value);
  }
  if (monRes.status === "fulfilled" && monRes.value) {
    const mons = Array.isArray(monRes.value.monitors) ? monRes.value.monitors : [];
    themeMonitors = mons;
    ensureSelectedThemeMonitorIds();
  }
}

function getEffectiveMonitorThemeState(monId) {
  if (activeThemeState?.monitors && monId && activeThemeState.monitors[monId]) {
    return activeThemeState.monitors[monId];
  }
  return activeThemeState;
}

function updateThemeControlsUi() {
  const monPicker = document.getElementById("themeMonitorPicker");
  const modeSeg = document.getElementById("themeBgModeSeg");
  const fitSeg = document.getElementById("themeFitModeSeg");
  const lockBtn = document.getElementById("btnToggleLayoutLock");
  const undoBtn = document.getElementById("btnThemeUndo");
  const statusEl = document.getElementById("dwgThemeStatus");

  const mons = ensureSelectedThemeMonitorIds();
  if (monPicker) {
    monPicker.innerHTML = "";
    const allIds = mons.map((m, i) => getMonitorStableId(m, i));
    const allSelected = allIds.length > 0 && allIds.every((id) => selectedThemeMonitorIds.includes(id));

    if (mons.length > 1) {
      const allBtn = document.createElement("button");
      allBtn.type = "button";
      allBtn.className = "dwg-mon-chip" + (allSelected ? " on" : "");
      allBtn.setAttribute("aria-pressed", allSelected ? "true" : "false");
      allBtn.textContent = `Tất cả màn (${mons.length})`;
      allBtn.addEventListener("click", () => {
        selectedThemeMonitorIds = allSelected ? [allIds[0]] : [...allIds];
        updateThemeControlsUi();
        const presetList = document.getElementById("widgetPresetList");
        if (presetList) renderThemePacksList(presetList);
      });
      monPicker.appendChild(allBtn);
    }

    mons.forEach((m, i) => {
      const mid = getMonitorStableId(m, i);
      const isOn = selectedThemeMonitorIds.includes(mid);
      const num = Number.isInteger(m.index) ? m.index + 1 : i + 1;
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "dwg-mon-chip" + (isOn ? " on" : "");
      chip.setAttribute("aria-pressed", isOn ? "true" : "false");
      const tags = [];
      if (m.primary) tags.push("Chính");
      if (m.portrait || m.height > m.width) tags.push("Dọc");
      const dpiPct = m.scale_factor ? `${Math.round(m.scale_factor * 100)}%` : "100%";
      chip.title = `${m.name || ("Màn " + num)} · ${m.width}x${m.height} · DPI ${dpiPct}`;
      chip.innerHTML = `<span>Màn ${num} (${m.width || 1920}x${m.height || 1080})</span>${tags.length ? `<span class="dwg-mon-chip-tag">${tags.join("·")}</span>` : ""}`;
      chip.addEventListener("click", (e) => {
        if (mons.length === 1) return;
        if (e.ctrlKey || e.metaKey || e.shiftKey) {
          if (isOn && selectedThemeMonitorIds.length > 1) {
            selectedThemeMonitorIds = selectedThemeMonitorIds.filter((id) => id !== mid);
          } else if (!isOn) {
            selectedThemeMonitorIds = [...selectedThemeMonitorIds, mid];
          }
        } else if (selectedThemeMonitorIds.length === 1 && isOn) {
          return;
        } else if (isOn && selectedThemeMonitorIds.length > 1) {
          selectedThemeMonitorIds = selectedThemeMonitorIds.filter((id) => id !== mid);
        } else if (!isOn && selectedThemeMonitorIds.length >= 1) {
          // Click normally toggles monitor into/out of group if multiple selected, or adds to group?
          // Keep simple & clear: toggle membership, keeping at least 1 selected
          selectedThemeMonitorIds = [...selectedThemeMonitorIds, mid];
        }
        ensureSelectedThemeMonitorIds();
        updateThemeControlsUi();
        const presetList = document.getElementById("widgetPresetList");
        if (presetList) renderThemePacksList(presetList);
      });
      monPicker.appendChild(chip);
    });
  }

  if (modeSeg) {
    modeSeg.querySelectorAll("[data-bgmode]").forEach((b) => {
      const isOn = b.dataset.bgmode === selectedBgMode;
      b.classList.toggle("on", isOn);
      b.setAttribute("aria-pressed", isOn ? "true" : "false");
    });
  }

  if (fitSeg) {
    fitSeg.querySelectorAll("[data-fitmode]").forEach((b) => {
      const isOn = b.dataset.fitmode === selectedFitMode;
      b.classList.toggle("on", isOn);
      b.setAttribute("aria-pressed", isOn ? "true" : "false");
    });
  }

  if (lockBtn) {
    lockBtn.classList.toggle("on", layoutLocked);
    lockBtn.setAttribute("aria-pressed", layoutLocked ? "true" : "false");
    lockBtn.textContent = layoutLocked ? "Đã khóa" : "Khóa bố cục";
  }

  if (undoBtn) {
    const canUndo = Boolean(activeThemeState?.can_undo);
    undoBtn.disabled = !canUndo;
  }

  if (statusEl) {
    const focusMonId = selectedThemeMonitorIds[0] || getCurrentMonitorId();
    const monState = getEffectiveMonitorThemeState(focusMonId);
    const activeId = monState?.active_pack_id || "";
    const activePack = themePacks.find((p) => p.id === activeId);
    const activeName = activePack?.title || activeId;
    const fitLbl = selectedFitMode === "fit" ? "Vừa khung" : "Phủ kín";
    const wp = monState?.wallpaper_status || activeThemeState?.wallpaper_status;
    const errMsg = monState?.video_error || wp?.fallback_error || "";
    statusEl.classList.toggle("is-error", Boolean(monState?.video_missing || errMsg));

    const targetDesc = selectedThemeMonitorIds.length > 1
      ? `${selectedThemeMonitorIds.length} màn hình`
      : `Màn ${(selectedMonitorIdx || 0) + 1}`;
    if (monState?.video_missing || errMsg) {
      statusEl.textContent = errMsg || monState?.status_message || "Video nền đang gặp sự cố hoặc bị thiếu tệp.";
    } else if (monState?.mode === "video" && wp?.active && wp?.playing) {
      const base = pathBasename(wp.source_path || monState.custom_bg_path || "");
      statusEl.textContent = `Đang phát video: ${base || activeName} · ${targetDesc}`;
    } else if (monState?.mode === "video" && wp?.active && !wp?.playing) {
      const base = pathBasename(wp.source_path || monState.custom_bg_path || "");
      statusEl.textContent = `Video tạm dừng (${wp.paused_reason || "chờ"}): ${base || activeName}`;
    } else if (activeThemeState?.status_message) {
      statusEl.textContent = activeThemeState.status_message;
    } else if (activeName) {
      statusEl.textContent = `Đang dùng: ${activeName} · Ảnh tĩnh (${fitLbl})${layoutLocked ? " · Đã khóa" : ""}`;
    } else {
      statusEl.textContent = `Áp dụng cho: ${targetDesc} · ${selectedBgMode === "static" ? "Ảnh tĩnh Windows" : "Video của tôi"} (${fitLbl})`;
    }
  }
}

function resolvePackMediaForSelectedMonitor(pack, kind) {
  const focusId = selectedThemeMonitorIds[0] || getCurrentMonitorId();
  if (kind === "video") {
    const monEntry = pack.monitor_media && pack.monitor_media[focusId];
    if (monEntry && monEntry.path) {
      return {
        path: monEntry.path,
        exists: Boolean(monEntry.exists),
        error: monEntry.error || null
      };
    }
    return {
      path: pack.saved_video_path || null,
      exists: Boolean(pack.saved_video_exists),
      error: pack.saved_video_error || null
    };
  }
  const monStEntry = pack.monitor_static_media && pack.monitor_static_media[focusId];
  if (monStEntry && monStEntry.path) {
    return {
      path: monStEntry.path,
      exists: Boolean(monStEntry.exists),
      error: monStEntry.error || null
    };
  }
  return {
    path: pack.saved_static_path || null,
    exists: Boolean(pack.saved_static_exists),
    error: pack.saved_static_error || null
  };
}

function renderThemePacksList(presetList) {
  if (!presetList) return;
  presetList.innerHTML = "";
  if (typeof renderReferenceWidgetCollections === "function") renderReferenceWidgetCollections(presetList);
  const focusMonId = selectedThemeMonitorIds[0] || getCurrentMonitorId();
  const focusMonState = getEffectiveMonitorThemeState(focusMonId);
  const activeId = focusMonState?.active_pack_id || "";

  if (themePacks.length === 0) {
    const emptyNote = document.createElement("div");
    emptyNote.className = "dwg-sub";
    emptyNote.style.padding = "4px 2px";
    emptyNote.textContent = "Đang tải danh sách chủ đề từ hệ thống...";
    presetList.appendChild(emptyNote);
  } else {
    themePacks.forEach((pack) => {
      const title = pack.title || pack.id;
      const desc = pack.subtitle || "";
      const previewRel = pack.preview_data_url || `themes/${pack.id}/preview.jpg`;
      const isActive = activeId === pack.id;
      const isVidMode = selectedBgMode === "video";

      const vidInfo = resolvePackMediaForSelectedMonitor(pack, "video");
      const staticInfo = resolvePackMediaForSelectedMonitor(pack, "static");

      const hasSavedVid = Boolean(vidInfo.path);
      const vidExists = Boolean(vidInfo.exists);
      const vidName = pathBasename(vidInfo.path || "");

      const hasSavedStatic = Boolean(staticInfo.path);
      const staticExists = Boolean(staticInfo.exists);
      const staticName = pathBasename(staticInfo.path || "");

      let badgeText = "Ảnh tĩnh chủ đề";
      let badgeClass = "is-clean";
      if (isVidMode) {
        if (!hasSavedVid) {
          badgeText = "Chưa chọn video";
          badgeClass = "is-missing";
        } else if (!vidExists) {
          badgeText = "Thiếu tệp video";
          badgeClass = "is-missing";
        } else {
          badgeText = "Đã chọn video";
          badgeClass = "is-clean";
        }
      } else if (hasSavedStatic && !staticExists) {
        badgeText = "Thiếu ảnh riêng";
        badgeClass = "is-missing";
      } else if (hasSavedStatic) {
        badgeText = "Ảnh tĩnh riêng";
        badgeClass = "is-clean";
      }

      const modeTagText = isActive
        ? "Đang hoạt động"
        : isVidMode
          ? "Video của tôi + Widgets"
          : "Ảnh tĩnh Windows + Widgets";

      const card = document.createElement("div");
      card.className = "dwg-theme-card" + (isActive ? " is-active" : "");
      card.dataset.packId = pack.id;

      let mediaBlockHtml = "";
      if (isVidMode) {
        if (!hasSavedVid) {
          mediaBlockHtml = `
            <div class="dwg-theme-media">
              <div class="dwg-theme-media-txt is-guide">Chưa chọn video cho chủ đề này. Bấm "Chọn video…" để chọn tệp trên máy.</div>
              <div class="dwg-theme-media-acts">
                <button type="button" class="dwg-mini-btn js-pick-media">Chọn video…</button>
              </div>
            </div>
          `;
        } else if (!vidExists) {
          mediaBlockHtml = `
            <div class="dwg-theme-media">
              <div class="dwg-theme-media-warn" title="${escapeHtml(vidInfo.path)}">Không tìm thấy video (đã bị di chuyển/xóa): ${escapeHtml(vidName)}</div>
              <div class="dwg-theme-media-acts">
                <button type="button" class="dwg-mini-btn js-pick-media">Chọn lại video…</button>
                <button type="button" class="dwg-mini-btn danger js-clear-media">Bỏ video</button>
              </div>
            </div>
          `;
        } else {
          mediaBlockHtml = `
            <div class="dwg-theme-media">
              <div class="dwg-theme-media-txt" title="${escapeHtml(vidInfo.path)}">Video của tôi: ${escapeHtml(vidName)}</div>
              <div class="dwg-theme-media-acts">
                <button type="button" class="dwg-mini-btn js-pick-media">Đổi video…</button>
                <button type="button" class="dwg-mini-btn danger js-clear-media">Bỏ video</button>
              </div>
            </div>
          `;
        }
      } else {
        if (!hasSavedStatic) {
          mediaBlockHtml = `
            <div class="dwg-theme-media">
              <div class="dwg-theme-media-txt">Dùng ảnh tĩnh mặc định của chủ đề</div>
              <div class="dwg-theme-media-acts">
                <button type="button" class="dwg-mini-btn js-pick-media">Chọn ảnh…</button>
              </div>
            </div>
          `;
        } else if (!staticExists) {
          mediaBlockHtml = `
            <div class="dwg-theme-media">
              <div class="dwg-theme-media-warn" title="${escapeHtml(staticInfo.path)}">Không tìm thấy ảnh riêng (đã bị di chuyển/xóa): ${escapeHtml(staticName)}</div>
              <div class="dwg-theme-media-acts">
                <button type="button" class="dwg-mini-btn js-pick-media">Chọn lại ảnh…</button>
                <button type="button" class="dwg-mini-btn danger js-clear-media">Ảnh mặc định</button>
              </div>
            </div>
          `;
        } else {
          mediaBlockHtml = `
            <div class="dwg-theme-media">
              <div class="dwg-theme-media-txt" title="${escapeHtml(staticInfo.path)}">Ảnh riêng: ${escapeHtml(staticName)}</div>
              <div class="dwg-theme-media-acts">
                <button type="button" class="dwg-mini-btn js-pick-media">Đổi ảnh…</button>
                <button type="button" class="dwg-mini-btn danger js-clear-media">Ảnh mặc định</button>
              </div>
            </div>
          `;
        }
      }

      card.innerHTML = `
        <img class="dwg-theme-thumb" src="${escapeHtml(previewRel)}" alt="" loading="lazy" />
        <div class="dwg-theme-head">
          <span class="dwg-theme-title">${escapeHtml(title)}</span>
          <span class="dwg-theme-badge ${badgeClass}">${escapeHtml(badgeText)}</span>
        </div>
        <div class="dwg-theme-desc">${escapeHtml(desc)}</div>
        ${mediaBlockHtml}
        <div class="dwg-theme-foot">
          <span class="dwg-preset-tag">${escapeHtml(modeTagText)}</span>
          <button type="button" class="dwg-theme-apply-btn">Áp dụng</button>
        </div>
      `;

      const pickBtn = card.querySelector(".js-pick-media");
      pickBtn?.addEventListener("click", async () => {
        const kind = isVidMode ? "video" : "static";
        ensureSelectedThemeMonitorIds();
        try {
          const picked = await invoke("pick_theme_bg_file", { kind });
          if (typeof picked === "string" && picked.trim()) {
            const st = await invoke("set_theme_pack_media", {
              packId: pack.id,
              kind,
              path: picked.trim(),
              targetMonitorIds: selectedThemeMonitorIds
            });
            if (st && typeof st === "object") syncThemeStateObj(st);
            await loadThemePackData();
            renderGallery();
            showUndoToast(
              isVidMode
                ? `Đã lưu video cho "${title}". Bấm "Áp dụng" để phát nền.`
                : `Đã lưu ảnh riêng cho "${title}". Bấm "Áp dụng" để đặt nền.`,
              false
            );
          }
        } catch (err) {
          showUndoToast(`Không chọn được tệp cho "${title}": ${String(err)}`, false);
        }
      });

      const clearBtn = card.querySelector(".js-clear-media");
      clearBtn?.addEventListener("click", async () => {
        const kind = isVidMode ? "video" : "static";
        ensureSelectedThemeMonitorIds();
        try {
          const st = await invoke("set_theme_pack_media", {
            packId: pack.id,
            kind,
            path: null,
            targetMonitorIds: selectedThemeMonitorIds
          });
          if (st && typeof st === "object") syncThemeStateObj(st);
          await loadThemePackData();
          renderGallery();
          showUndoToast(
            isVidMode ? `Đã bỏ video riêng của "${title}"` : `Đã trả về ảnh mặc định cho "${title}"`,
            false
          );
        } catch (err) {
          showUndoToast(`Lỗi cập nhật "${title}": ${String(err)}`, false);
        }
      });

      const applyBtn = card.querySelector(".dwg-theme-apply-btn");
      applyBtn?.addEventListener("click", async () => {
        if (isVidMode) {
          if (!hasSavedVid) {
            showUndoToast(`Chủ đề "${title}" chưa có video. Hãy bấm "Chọn video…" trước.`, false);
            return;
          }
          if (!vidExists) {
            showUndoToast(`Video của "${title}" đã bị di chuyển hoặc xóa. Hãy bấm "Chọn lại video…".`, false);
            return;
          }
        } else if (hasSavedStatic && !staticExists) {
          showUndoToast(`Ảnh riêng của "${title}" đã bị di chuyển/xóa. Hãy chọn lại hoặc bấm "Ảnh mặc định".`, false);
          return;
        }

        ensureSelectedThemeMonitorIds();
        applyBtn.disabled = true;
        try {
          const res = await invoke("apply_theme_pack", {
            packId: pack.id,
            mode: selectedBgMode,
            fitMode: selectedFitMode,
            monitorIndex: selectedMonitorIdx,
            targetMonitorIds: selectedThemeMonitorIds,
            pauseOnBattery: selectedPauseOnBattery,
            customBgPath: null
          });
          lastThemeAppliedAt = Date.now();
          if (res && typeof res === "object") syncThemeStateObj(res.state || res, true);
          await loadWidgetsData();
          renderWidgets();
          await loadThemePackData();
          renderGallery();
          showUndoToast(res?.status_message || `Đã áp dụng chủ đề "${title}"`, false);
        } catch (err) {
          showUndoToast(`Lỗi áp dụng "${title}": ${String(err)}`, false);
        } finally {
          if (applyBtn.isConnected) applyBtn.disabled = false;
        }
      });
      presetList.appendChild(card);
    });
  }

  DESKTOP_PRESETS.filter((p) => p.id === "chill_lofi" || p.id === "bento_focus").forEach((p) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "dwg-preset-card";
    btn.dataset.presetId = p.id;
    btn.innerHTML = `
      <span class="dwg-preset-top">
        <span class="dwg-preset-title">${escapeHtml(p.title)}</span>
        <span class="dwg-preset-swatch" style="background:${p.swatch}" aria-hidden="true"></span>
      </span>
      <span class="dwg-preset-meta">
        <span class="dwg-preset-tag">Bố cục widget thuần</span>
        <span class="dwg-preset-count tabular">${p.count} widget</span>
      </span>
      <span class="dwg-preset-desc">${escapeHtml(p.desc)}</span>
    `;
    btn.addEventListener("click", () => applyWidgetPreset(p.id));
    presetList.appendChild(btn);
  });
}

function describeWidgetMonitorBadge(w) {
  const mons = themeMonitors;
  const connectedMap = new Map(mons.map((m, i) => [getMonitorStableId(m, i), m]));
  if (w.displayMode === "all") {
    return { text: `Tất cả màn (${mons.length || 1})`, offline: false };
  }
  const ids = Array.isArray(w.monitorIds) ? w.monitorIds : [];
  if (ids.length === 0) return { text: "Màn 1", offline: false };
  const activeNames = [];
  let offlineCount = 0;
  ids.forEach((id) => {
    const m = connectedMap.get(id);
    if (m) {
      const idx = Number.isInteger(m.index) ? m.index + 1 : 1;
      activeNames.push(`Màn ${idx}`);
    } else {
      offlineCount += 1;
    }
  });
  if (activeNames.length === 0) {
    return { text: "Màn hình đã ngắt kết nối (tạm ẩn)", offline: true };
  }
  const suffix = offlineCount > 0 ? ` (+${offlineCount} ngắt)` : "";
  return { text: `${activeNames.join(", ")}${suffix}`, offline: false };
}

function renderGallery() {
  const presetList = document.getElementById("widgetPresetList");
  const activeList = document.getElementById("widgetActiveList");
  const countEl = document.getElementById("dwgActiveCount");
  const clearBtn = document.getElementById("btnClearAllWidgets");
  const list = document.getElementById("widgetGalleryList");
  if (!list) return;

  updateThemeControlsUi();
  if (presetList) {
    renderThemePacksList(presetList);
  }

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
        const styleLbl = w.style === "inherit" ? "Theo cài đặt" : (w.style === "frameless" ? "Không khung" : w.style);
        const monBadge = describeWidgetMonitorBadge(w);
        const row = document.createElement("div");
        row.className = "dwg-active-row" + (monBadge.offline ? " is-offline" : "");
        row.innerHTML = `
          <span class="wc-hdr-ico">${widIcon(w.type, "dw-svg-sm")}</span>
          <div class="dwg-active-meta">
            <div class="dwg-active-name">${escapeHtml(w.title || meta.title)}</div>
            <div class="dwg-active-sub">Cỡ ${sizeBadge} · ${escapeHtml(styleLbl)}</div>
            <div class="dwg-active-mon${monBadge.offline ? " is-offline" : ""}">${escapeHtml(monBadge.text)}</div>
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

  if (activeList && typeof renderBulkWidgetControls === "function") renderBulkWidgetControls(activeList);
  const groupTitleByCat = Object.fromEntries(WIDGET_GROUPS.map((g) => [g.cat, g.title]));
  const queryFolded = foldViText(gallerySearchQuery.trim());
  const filtered = WIDGET_TYPES.filter((wt) => {
    if (activeGalleryCat !== "all" && wt.cat !== activeGalleryCat) return false;
    if (!queryFolded) return true;
    const groupTitle = groupTitleByCat[wt.cat] || "";
    return foldViText(`${wt.title} ${wt.desc} ${groupTitle}`).includes(queryFolded);
  });

  list.innerHTML = "";
  if (filtered.length === 0) {
    list.innerHTML = '<div class="dwg-empty">Không tìm thấy widget phù hợp.</div>';
    return;
  }

  if (activeGalleryCat === "all" && !queryFolded) {
    WIDGET_GROUPS.forEach((grp) => {
      const items = filtered.filter((wt) => wt.cat === grp.cat);
      if (items.length === 0) return;
      const groupEl = document.createElement("div");
      groupEl.className = "dwg-group";
      const hdr = document.createElement("div");
      hdr.className = "dwg-group-hdr";
      hdr.innerHTML = `
        <span class="dwg-group-title">${escapeHtml(grp.title)}</span>
        <span class="dwg-group-count">${items.length}</span>
      `;
      const grid = document.createElement("div");
      grid.className = "dwg-group-grid";
      items.forEach((wt) => grid.appendChild(createGalleryItemBtn(wt)));
      groupEl.append(hdr, grid);
      list.appendChild(groupEl);
    });
    return;
  }

  filtered.forEach((wt) => list.appendChild(createGalleryItemBtn(wt)));
}

document.getElementById("dwgViewTabs")?.addEventListener("click", (e) => {
  const tab = e.target.closest("[data-gview]");
  if (!tab) return;
  switchGalleryView(tab.dataset.gview);
});

document.getElementById("widgetSearchInput")?.addEventListener("input", (e) => {
  gallerySearchQuery = e.target.value || "";
  renderGallery();
});

document.getElementById("widgetCatTabs")?.addEventListener("click", (e) => {
  const tab = e.target.closest("[data-cat]");
  if (!tab) return;
  activeGalleryCat = tab.dataset.cat || "all";
  document.querySelectorAll("#widgetCatTabs [data-cat]").forEach((btn) => {
    const isOn = btn === tab;
    btn.classList.toggle("on", isOn);
    btn.setAttribute("aria-selected", isOn ? "true" : "false");
  });
  renderGallery();
});

document.getElementById("themeBgModeSeg")?.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-bgmode]");
  if (!btn) return;
  selectedBgMode = btn.dataset.bgmode === "static" ? "static" : "video";
  updateThemeControlsUi();
  const presetList = document.getElementById("widgetPresetList");
  if (presetList) renderThemePacksList(presetList);
});

document.getElementById("themeFitModeSeg")?.addEventListener("click", (e) => {
  const btn = e.target.closest("[data-fitmode]");
  if (!btn) return;
  selectedFitMode = btn.dataset.fitmode === "fit" ? "fit" : "fill";
  updateThemeControlsUi();
});

document.getElementById("btnToggleLayoutLock")?.addEventListener("click", async () => {
  const nextLocked = !layoutLocked;
  const res = await invoke("set_theme_layout_locked", { locked: nextLocked }).catch(() => null);
  layoutLocked = typeof res?.layout_locked === "boolean" ? res.layout_locked : nextLocked;
  if (activeThemeState && typeof activeThemeState === "object") {
    activeThemeState.layout_locked = layoutLocked;
  }
  updateThemeControlsUi();
  renderWidgets();
  showUndoToast(layoutLocked ? "Đã khóa vị trí toàn bộ widget" : "Đã mở khóa kéo thả widget", false);
});

document.getElementById("btnThemeUndo")?.addEventListener("click", async () => {
  const btn = document.getElementById("btnThemeUndo");
  if (btn) btn.disabled = true;
  ensureSelectedThemeMonitorIds();
  const res = await invoke("undo_theme_pack", {
    targetMonitorIds: selectedThemeMonitorIds.length > 0 ? selectedThemeMonitorIds : null
  }).catch((err) => ({ error: String(err) }));
  if (res && !res.error) {
    if (typeof res === "object") syncThemeStateObj(res);
    await loadWidgetsData();
    renderWidgets();
    await loadThemePackData();
    if (!widgetGallery.hidden) renderGallery();
    else updateThemeControlsUi();
    showUndoToast(res.status_message || "Đã hoàn tác chủ đề trước đó", false);
  } else {
    updateThemeControlsUi();
    showUndoToast("Không thể hoàn tác chủ đề trước", false);
  }
});

function openGallery() {
  renderGallery();
  setAnimatedHidden(widgetGallery, false);
  switchGalleryView(activeGalleryView);
  loadThemePackData().then(() => {
    if (!widgetGallery.hidden) renderGallery();
  }).catch(() => {});
}

document.getElementById("btnClearAllWidgets")?.addEventListener("click", () => {
  placedWidgets = [];
  flipPrevState.clear();
  stopwatchStates.clear();
  calcStates.clear();
  closeWidgetEditor();
  saveWidgetsData().then(() => invoke("sync_widget_windows").catch(() => {}));
  renderWidgets();
  if (!widgetGallery.hidden) renderGallery();
});

document.getElementById("btnCloseGallery")?.addEventListener("click", () => {
  setAnimatedHidden(widgetGallery, true, () => {
    themePacks = [];
    const presetList = document.getElementById("widgetPresetList");
    if (presetList) presetList.innerHTML = "";
  });
});

document.addEventListener("pointerdown", (e) => {
  if (!e.target.closest("#widgetCtxMenu") && !widgetCtxMenu.hidden && !widgetCtxMenu.hasAttribute("data-closing")) {
    setAnimatedHidden(widgetCtxMenu, true);
  }
});

// ============================================================
// SCENE WORKSPACE STRIP (?view=scene)
// ============================================================
async function refreshSceneStrip() {
  if (viewMode !== "scene" || isDesktopPaused) return;
  const cardsEl = document.getElementById("sceneCards");
  if (!cardsEl) return;
  const wins = await invoke("list_open_windows").catch(() => []);
  if (isDesktopPaused || !Array.isArray(wins)) return;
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
      const safeSrc = sanitizeImageDataUrl(b64);
      if (safeSrc && thumb.isConnected && !isDesktopPaused) {
        thumb.textContent = "";
        const img = document.createElement("img");
        img.alt = "";
        img.src = safeSrc;
        thumb.appendChild(img);
      }
    }).catch(() => {});

    card.addEventListener("click", async (e) => {
      await invoke("scene_focus_window", { hwnd: w.hwnd, group: !!e.shiftKey }).catch(() => {});
      setTimeout(refreshSceneStrip, 180);
    });
    cardsEl.appendChild(card);
  });
  scheduleSyncRects();
}

function syncScenePolling() {
  if (viewMode !== "scene") return;
  if (isDesktopPaused) {
    if (sceneTimer) {
      clearInterval(sceneTimer);
      sceneTimer = null;
    }
    const cardsEl = document.getElementById("sceneCards");
    if (cardsEl) cardsEl.innerHTML = "";
    sceneWindows = [];
  } else if (!sceneTimer) {
    refreshSceneStrip();
    sceneTimer = setInterval(refreshSceneStrip, 1800);
  }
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
listen("island-open-widget-gallery", (event) => {
  if (viewMode === "widgets" && currentWindowLabel === "desktop_widgets") {
    if (event?.payload?.view) activeGalleryView = event.payload.view;
    openGallery();
  }
}).catch(() => {});

listen("island-monitors-changed", async () => {
  if (viewMode !== "widgets") return;
  await loadThemePackData();
  renderWidgets();
  if (widgetGallery && !widgetGallery.hidden) {
    renderGallery();
  }
}).catch(() => {});

listen("island-widget-rebind-monitor", async (e) => {
  if (viewMode !== "widgets") return;
  const nextMon = String(e?.payload?.monitorId || "").trim();
  if (!nextMon || nextMon === currentMonitorParam) return;
  currentMonitorParam = nextMon;
  selectedThemeMonitorIds = [nextMon];
  const res = await invoke("list_monitors").catch(() => null);
  if (Array.isArray(res?.monitors)) {
    themeMonitors = res.monitors;
    const found = themeMonitors.find((m, i) => getMonitorStableId(m, i) === nextMon);
    if (found && Number.isInteger(found.index)) selectedMonitorIdx = found.index;
  }
  await syncWidgetDataSources();
  renderWidgets();
  if (widgetGallery && !widgetGallery.hidden) renderGallery();
  syncWidgetRuntimePause(true);
}).catch(() => {});

listen("island-apply-widget-preset", (e) => {
  if (viewMode !== "widgets" || currentWindowLabel !== "desktop_widgets") return;
  const pid = e?.payload?.presetId || e?.payload;
  if (typeof pid === "string") applyWidgetPreset(pid);
}).catch(() => {});

listen("island-theme-applied", async (e) => {
  if (viewMode !== "widgets") return;
  const recentlyHandled = (Date.now() - lastThemeAppliedAt) < 800;
  lastThemeAppliedAt = Date.now();
  const payload = e?.payload;
  if (payload && typeof payload === "object") {
    syncThemeStateObj(payload);
  }
  if (!recentlyHandled) {
    await loadWidgetsData();
    renderWidgets();
    if (widgetGallery && !widgetGallery.hidden) {
      await loadThemePackData();
      renderGallery();
    }
  }
  syncWidgetRuntimePause();
  if ((payload?.video_missing || payload?.video_error || payload?.wallpaper_status?.fallback_error) && payload?.status_message) {
    showUndoToast(payload.status_message, false);
  }
}).catch(() => {});

listen("island-wallpaper-status", (e) => {
  if (viewMode !== "widgets") return;
  const p = e?.payload;
  if (!p || typeof p !== "object") return;
  if (Array.isArray(p.all_wallpaper_statuses) || p.wallpaper_status || p.monitors) {
    if (!activeThemeState || typeof activeThemeState !== "object") activeThemeState = {};
    if (Array.isArray(p.all_wallpaper_statuses)) activeThemeState.all_wallpaper_statuses = p.all_wallpaper_statuses;
    if (p.wallpaper_status) activeThemeState.wallpaper_status = p.wallpaper_status;
    if (p.monitors) activeThemeState.monitors = p.monitors;
  } else if ("paused_reason" in p) {
    if (!activeThemeState || typeof activeThemeState !== "object") activeThemeState = {};
    if (p.monitor_id) {
      if (!Array.isArray(activeThemeState.all_wallpaper_statuses)) activeThemeState.all_wallpaper_statuses = [];
      const idx = activeThemeState.all_wallpaper_statuses.findIndex((s) => s?.monitor_id === p.monitor_id);
      if (idx >= 0) activeThemeState.all_wallpaper_statuses[idx] = p;
      else activeThemeState.all_wallpaper_statuses.push(p);
    } else {
      activeThemeState.wallpaper_status = p;
    }
  }
  syncWidgetRuntimePause();
}).catch(() => {});

listen("island-hw", (e) => {
  if (!e?.payload) return;
  const prevFs = !!hwSnapshot.fullscreen_hidden;
  hwSnapshot = e.payload;
  if (viewMode === "scene") {
    if (prevFs !== !!hwSnapshot.fullscreen_hidden) {
      syncWidgetRuntimePause();
    }
    return;
  }
  if (viewMode === "widgets") {
    const nextFs = !!hwSnapshot.fullscreen_hidden;
    const wasPaused = isDesktopPaused;
    syncWidgetRuntimePause();
    if (!isDesktopPaused) {
      if (prevFs !== nextFs && wasPaused && getWidgetDataNeeds().media) {
        fetchWidgetMedia();
      }
      updateWidgetsTick("hw");
      reportVisualizerDemand();
    }
  }
}).catch(() => {});

listen("island-covered-monitors", (e) => {
  coveredMonitorIds = new Set(Array.isArray(e?.payload) ? e.payload : []);
  if (viewMode === "widgets") {
    const wasPaused = isDesktopPaused;
    syncWidgetRuntimePause();
    if (!isDesktopPaused && wasPaused && getWidgetDataNeeds().media) {
      fetchWidgetMedia();
    }
    reportVisualizerDemand();
  }
}).catch(() => {});

listen("island-media-updated", (e) => {
  if (viewMode !== "widgets" || isDesktopPaused) return;
  const needs = getWidgetDataNeeds();
  if (!needs.media) return;
  const p = e?.payload?.media || e?.payload;
  if (!p || typeof p.has_session !== "boolean") {
    fetchWidgetMedia();
    return;
  }
  const nextKey = p.has_session ? `${p.title || ""}|${p.artist || ""}` : null;
  const trackChanged = nextKey !== lastWidgetSongKey;
  if (needs.mediaThumb && p.has_session && (trackChanged || !widgetMedia?.thumbnail_b64)) {
    fetchWidgetMedia();
    return;
  }
  lastMediaFetchedAt = performance.now();
  lastWidgetSongKey = nextKey;
  const preservedThumb = (needs.mediaThumb && p.has_session && !trackChanged && widgetMedia?.thumbnail_b64)
    ? widgetMedia.thumbnail_b64
    : "";
  widgetMedia = {
    ...(widgetMedia && typeof widgetMedia === "object" ? widgetMedia : {}),
    has_session: !!p.has_session,
    playing: !!p.playing,
    title: p.title || "",
    artist: p.artist || "",
    duration_secs: Number(p.duration_secs) || 0,
    position_secs: Number(p.position_secs) || 0,
    thumbnail_b64: p.thumbnail_b64 || preservedThumb
  };
  const sig = `${widgetMedia.has_session ? 1 : 0}|${widgetMedia.playing ? 1 : 0}|${widgetMedia.title}|${widgetMedia.artist}|${widgetMedia.thumbnail_b64 ? 1 : 0}|${Math.round(widgetMedia.duration_secs || 0)}`;
  if (sig !== lastWidgetMediaSig) {
    lastWidgetMediaSig = sig;
    if (widgetsCanvas && widgetsCanvas.children.length > 0) {
      updateWidgetsTick("media");
    }
  } else if (widgetsCanvas && widgetsCanvas.children.length > 0) {
    syncMondMediaProgressInPlace();
    syncMistVisualizerProgressInPlace();
  }
  syncMediaPolling();
  syncWidgetTickTimer();
  reportVisualizerDemand();
}).catch(() => {});

listen("island-settings", (e) => {
  if (e?.payload?.settings) {
    Object.assign(widSettings, e.payload.settings);
    applyThemeTokens();
    if (viewMode === "widgets") renderWidgets();
  }
}).catch(() => {});

listen("island-brightness", (e) => {
  if (viewMode !== "widgets" || isDesktopPaused) return;
  const p = e?.payload;
  if (!p) return;
  const lvl = Math.max(5, Math.min(100, Math.round(Number(p.level) || 100)));
  displayBrightness = lvl;
  loadedWidgetSources.brightness = true;
  if (!getWidgetDataNeeds().brightness) return;
  syncCtrlWidgetsInPlace("bright");
}).catch(() => {});

listen("island-file-changed", async (e) => {
  if (viewMode !== "widgets") return;
  const fn = e?.payload?.filename;
  const content = e?.payload?.content;
  if (fn === "settings.txt") {
    try {
      const raw = (typeof content === "string" && content.trim() !== "")
        ? content
        : await invoke("load_data_file", { filename: "settings.txt" }).catch(() => "");
      if (raw) {
        Object.assign(widSettings, JSON.parse(raw));
        applyThemeTokens();
        renderWidgets();
      }
    } catch (_) {}
    return;
  }
  if (fn === "desktop_widgets.txt") {
    const rev = Number(e?.payload?.widget_revision);
    if (Number.isSafeInteger(rev) && rev > 0 && rev <= widgetSnapshotRevision) return;
    if (typeof content === "string" && content.trim() !== "") {
      try {
        const arr = JSON.parse(content);
        if (Array.isArray(arr)) {
          if (!stageWidgetSnapshot(content, rev)) return;
          if (widgetSavePending) return;
          acceptWidgetSnapshot(content);
          deferredWidgetSnapshot = null;
          if (migrateLegacyWidgets(placedWidgets, themeMonitors, getPrimaryMonitorId())) await saveWidgetsData();
          renderWidgets();
          if (widgetGallery && !widgetGallery.hidden) renderGallery();
          return;
        }
      } catch (_) {}
    }
    if (Number.isSafeInteger(rev) && rev > widgetSnapshotRevision) {
      widgetSnapshotRevision = rev;
    }
    if (widgetSavePending) {
      pendingRemoteWidgetReload = true;
      return;
    }
    loadWidgetsData().then(() => {
      renderWidgets();
      if (widgetGallery && !widgetGallery.hidden) renderGallery();
    });
    return;
  }
  if (fn !== "todo.txt" && fn !== "clipboard.txt" && fn !== "weather.txt") return;
  const needs = getWidgetDataNeeds();
  if (fn === "todo.txt") {
    if (!needs.todos) return;
    if (content) {
      try {
        const arr = JSON.parse(content);
        if (Array.isArray(arr)) {
          widgetTodos = arr;
          loadedWidgetSources.todos = true;
          updateWidgetsTick("tasks");
          return;
        }
      } catch (_) {}
    }
    fetchWidgetTodos();
  } else if (fn === "clipboard.txt") {
    if (!needs.clipboard) return;
    if (content) {
      try {
        const arr = JSON.parse(content);
        if (Array.isArray(arr)) {
          widgetClipboard = arr;
          loadedWidgetSources.clipboard = true;
          updateWidgetsTick("clipboard");
          return;
        }
      } catch (_) {}
    }
    fetchWidgetClipboard();
  } else if (fn === "weather.txt") {
    if (!needs.weather) return;
    if (content) {
      try {
        const parsed = JSON.parse(content);
        if (parsed && typeof parsed === "object") {
          widgetWeather = parsed;
          loadedWidgetSources.weather = true;
          updateWidgetsTick("weather");
          return;
        }
      } catch (_) {}
    }
    fetchWidgetWeather();
  }
}).catch(() => {});

document.addEventListener("visibilitychange", () => {
  syncWidgetRuntimePause();
});
window.addEventListener("resize", scheduleSyncRects);
window.addEventListener("beforeunload", () => {
  if (volThrottleTimer) {
    clearTimeout(volThrottleTimer);
    volThrottleTimer = null;
    invoke("set_system_volume", { levelPct: hwSnapshot.volume_pct, mute: false }).catch(() => {});
  }
  if (brightThrottleTimer) {
    clearTimeout(brightThrottleTimer);
    brightThrottleTimer = null;
    invoke("set_display_brightness", { level: displayBrightness }).catch(() => {});
  }
});

(async () => {
  try {
    const raw = await invoke("load_data_file", { filename: "settings.txt" });
    if (raw) Object.assign(widSettings, JSON.parse(raw));
  } catch (_) {}
  applyThemeTokens();

  if (viewMode === "scene") {
    sceneStage.hidden = false;
    await invoke("get_hardware_tick").then((hw) => { if (hw) hwSnapshot = hw; }).catch(() => {});
    widgetsBootDone = true;
    syncWidgetRuntimePause(true);
  } else {
    widgetsStage.hidden = false;
    await Promise.all([
      invoke("list_monitors").then((res) => {
        if (Array.isArray(res?.monitors)) {
          themeMonitors = res.monitors;
          ensureSelectedThemeMonitorIds();
        }
      }).catch(() => {}),
      invoke("get_active_theme_state").then((st) => {
        if (st && typeof st === "object") syncThemeStateObj(st);
      }).catch(() => {}),
      invoke("get_hardware_tick").then((hw) => { if (hw) hwSnapshot = hw; }).catch(() => {})
    ]);
    await loadWidgetsData();
    isDesktopPaused = computeDesktopPaused();
    widgetsStage?.classList.toggle("desktop-paused", isDesktopPaused);
    await syncWidgetDataSources();
    renderWidgets();
    widgetsBootDone = true;
    syncWidgetRuntimePause(true);
  }
})();

listen("island-music-source", () => {
  mediaSourceEpoch++;
  lastWidgetSongKey = null;
  lastWidgetMediaSig = "";
  lastMediaRequestAt = -Infinity;
  setTimeout(fetchWidgetMedia, 120);
}).catch(() => {});

listen("island-widget-lyrics", event => {
  const payload = event?.payload;
  if (typeof referenceLyrics === "undefined" || !payload || payload.key !== referenceLyrics.key) return;
  referenceLyrics.lines = (Array.isArray(payload.lines) ? payload.lines : []).slice(0,2000)
    .map(line => ({time:Math.max(0,Number(line.time)||0),text:String(line.text||"").slice(0,500)}))
    .filter(line => line.text).sort((a,b)=>a.time-b.time);
  referenceLyrics.ready = true;
  if (!isDesktopPaused) syncReferenceLyricsInPlace();
}).catch(()=>{});
