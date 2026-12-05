const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

process.chdir(path.resolve(__dirname, ".."));

const widgetsSrc = fs.readFileSync("src/widgets.js", "utf8");
const mainSrc = fs.readFileSync("src/main.js", "utf8");
const overlaySrc = fs.readFileSync("src/overlay.js", "utf8");

function makeNode(tag = "div") {
  const listeners = new Map();
  const children = [];
  const classes = new Set();
  const node = {
    tagName: tag.toUpperCase(),
    children,
    parentNode: null,
    dataset: {},
    style: {
      setProperty(k, v) {
        this[k] = v;
      },
      removeProperty(k) {
        delete this[k];
      }
    },
    textContent: "",
    _innerHTML: "",
    value: "",
    isConnected: true,
    classList: {
      add(...cs) {
        cs.forEach((c) => classes.add(c));
      },
      remove(...cs) {
        cs.forEach((c) => classes.delete(c));
      },
      toggle(c, force) {
        if (force === undefined) {
          if (classes.has(c)) {
            classes.delete(c);
            return false;
          }
          classes.add(c);
          return true;
        }
        if (force) classes.add(c);
        else classes.delete(c);
        return !!force;
      },
      contains(c) {
        return classes.has(c);
      }
    },
    set className(val) {
      classes.clear();
      String(val || "")
        .split(/\s+/)
        .filter(Boolean)
        .forEach((c) => classes.add(c));
    },
    get className() {
      return Array.from(classes).join(" ");
    },
    set innerHTML(val) {
      this._innerHTML = String(val ?? "");
    },
    get innerHTML() {
      return this._innerHTML;
    },
    append(...nodes) {
      for (const n of nodes) {
        if (n && typeof n === "object") {
          n.parentNode = this;
          children.push(n);
        }
      }
    },
    appendChild(n) {
      if (n && typeof n === "object") {
        n.parentNode = this;
        children.push(n);
      }
      return n;
    },
    setAttribute() {},
    setPointerCapture() {},
    releasePointerCapture() {},
    getBoundingClientRect() {
      return { left: 0, top: 0, width: 240, height: 140 };
    },
    matches(sel) {
      return sel.split(",").some((part) => {
        const s = part.trim();
        if (!s) return false;
        if (s.startsWith(".")) {
          const base = s.slice(1).split(":")[0];
          return classes.has(base);
        }
        if (s === "[data-mrail-act]") return this.dataset.mrailAct !== undefined;
        if (s === "[data-bin-open]") return this.dataset.binOpen !== undefined;
        if (s === "[data-bin-hold]") return this.dataset.binHold !== undefined;
        if (s === "[data-vol-mute]") return this.dataset.volMute !== undefined;
        return false;
      });
    },
    closest(sel) {
      let cur = this;
      while (cur) {
        if (typeof cur.matches === "function" && cur.matches(sel)) return cur;
        cur = cur.parentNode;
      }
      return null;
    },
    querySelector(sel) {
      const m = sel.match(/^\.([a-zA-Z0-9_-]+)$/);
      if (!m) return null;
      const cls = m[1];
      const walk = (n) => {
        for (const c of n.children || []) {
          if (c.classList?.contains(cls)) return c;
          const sub = walk(c);
          if (sub) return sub;
        }
        return null;
      };
      return walk(this);
    },
    querySelectorAll() {
      return [];
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    async dispatchEvent(evt) {
      const ev = {
        stopPropagation() {},
        preventDefault() {},
        ...evt
      };
      if (!ev.target) ev.target = this;
      const list = listeners.get(ev.type) || [];
      for (const fn of list) {
        await fn(ev);
      }
    }
  };
  return node;
}

// ---------------------------------------------------------------------------
// 1 & 2. sanitizePhotoDataUrl + buildWidgetInnerHtml (src/widgets.js)
// ---------------------------------------------------------------------------
const widSanStart = widgetsSrc.indexOf("function sanitizePhotoDataUrl");
const widSanEnd = widgetsSrc.indexOf("function normalizeWidget");
assert(widSanStart >= 0 && widSanEnd > widSanStart, "sanitizePhotoDataUrl slice missing");

const widBuildStart = widgetsSrc.indexOf("function buildWidgetInnerHtml");
const widBuildEnd = widgetsSrc.indexOf("function hydrateWidgetImages");
assert(widBuildStart >= 0 && widBuildEnd > widBuildStart, "buildWidgetInnerHtml slice missing");

const sanCtx = {
  WIDGET_TYPES: [{ type: "photo", title: "Ảnh" }],
  getWidgetMeta: (t) => ({ type: t, title: "Ảnh" }),
  escapeHtml: (s) =>
    String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;"),
  widIcon: (k) => `<svg data-ico="${k}"></svg>`,
  arrangingWidgets: false,
  editingWidgetId: null,
  resolveCardStyleClass: () => "style-original",
  widgetMedia: null,
  widgetWeather: null,
  widgetAgenda: [],
  widgetTodos: [],
  widgetClipboard: [],
  hwSnapshot: {},
  displayBrightness: 70
};
vm.runInNewContext(
  widgetsSrc.slice(widSanStart, widSanEnd) +
    "\n" +
    widgetsSrc.slice(widBuildStart, widBuildEnd) +
    "\nthis.sanitizePhotoDataUrl=sanitizePhotoDataUrl;this.buildWidgetInnerHtml=buildWidgetInnerHtml;",
  sanCtx
);

const xssPayload = '" onerror="alert(1)" /><button class="wc-folder-btn" data-folder-path="cmd.exe">';
assert.strictEqual(sanCtx.sanitizePhotoDataUrl(xssPayload), "", "XSS payload must be rejected");
assert.strictEqual(
  sanCtx.sanitizePhotoDataUrl("data:image/svg+xml;base64,PHN2Zz48L3N2Zz4="),
  "",
  "SVG data URL must be rejected"
);
assert.strictEqual(
  sanCtx.sanitizePhotoDataUrl("data:image/svg+xml,<svg></svg>"),
  "",
  "Raw SVG data URL must be rejected"
);
assert.strictEqual(
  sanCtx.sanitizePhotoDataUrl("data:image/png;base64," + "A".repeat(512 * 1024)),
  "",
  "Payload >512KB must be rejected"
);
const validPng =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
assert.strictEqual(sanCtx.sanitizePhotoDataUrl(validPng), validPng, "Valid PNG data URL must be accepted");

const photoHtmlWithValid = sanCtx.buildWidgetInnerHtml({
  id: "w_photo_1",
  type: "photo",
  opts: { photoDataUrl: validPng }
});
assert(!photoHtmlWithValid.includes(validPng), "buildWidgetInnerHtml must NOT interpolate raw photoDataUrl into HTML");
assert(!photoHtmlWithValid.includes("<img"), "buildWidgetInnerHtml must NOT embed raw <img> HTML for photo");

const photoHtmlWithXss = sanCtx.buildWidgetInnerHtml({
  id: "w_photo_2",
  type: "photo",
  opts: { photoDataUrl: xssPayload }
});
assert(!photoHtmlWithXss.includes("onerror"), "Malicious photoDataUrl must not appear in HTML");
assert(!photoHtmlWithXss.includes("wc-folder-btn"), "Injected wc-folder-btn must not appear in HTML");
console.log("SECURITY_REGRESSION_1_2_PHOTO_URL_AND_HTML: OK");

// ---------------------------------------------------------------------------
// 3. widgets.js click & slider dispatch containment
// ---------------------------------------------------------------------------
const renderStart = widgetsSrc.indexOf("function renderWidgets()");
const renderEnd = widgetsSrc.indexOf("function updateWidgetsTick(");
assert(renderStart >= 0 && renderEnd > renderStart, "renderWidgets slice missing");

const sliderStart = widgetsSrc.indexOf("if (widgetsCanvas) {");
const sliderEnd = widgetsSrc.indexOf('window.addEventListener("pointermove"', sliderStart);
assert(sliderStart >= 0 && sliderEnd > sliderStart, "slider dispatch slice missing");

const applySliderStart = widgetsSrc.indexOf("function updateWidgetSliderVisual");
const applySliderEnd = widgetsSrc.indexOf("function attachBinHoldBehavior");
assert(applySliderStart >= 0 && applySliderEnd > applySliderStart, "slider IPC helper slice missing");

const widgetInvokes = [];
const openedEditorIds = [];
const widgetsCanvas = makeNode("div");
const widgetCtx = {
  window: { innerWidth: 1920, innerHeight: 1080 },
  document: {
    createElement: (tag) => makeNode(tag),
    querySelectorAll: () => []
  },
  performance: { now: () => 1000 },
  requestAnimationFrame: () => 1,
  setTimeout,
  clearTimeout,
  widgetsCanvas,
  placedWidgets: [
    { id: "w_photo", type: "photo", x: 20, y: 40, size: "md", displayMode: "all", monitorIds: [] },
    { id: "w_folders", type: "folders", x: 300, y: 40, size: "md", displayMode: "all", monitorIds: [] },
    { id: "w_vol", type: "vol_ctrl", x: 600, y: 40, size: "md", displayMode: "all", monitorIds: [] }
  ],
  arrangingWidgets: false,
  editingWidgetId: null,
  layoutLocked: true,
  lastTickMinKey: "",
  lastTickDayKey: "",
  lastSysSig: "",
  lastBatSig: "",
  lastHwCtrlSig: "",
  spotPending: null,
  spotRaf: null,
  activeSliderDrag: null,
  volThrottleTimer: null,
  brightThrottleTimer: null,
  lastSentVol: null,
  lastSentBright: null,
  hwSnapshot: { volume_pct: 50, volume_muted: false, brightness_pct: 70 },
  displayBrightness: 70,
  getCurrentMonitorId: () => "DISP:PRIM",
  getMonitorById: () => ({ id: "DISP:PRIM", width: 1920, height: 1080, scale_factor: 1 }),
  isWidgetVisibleOnMonitor: () => true,
  getWidgetLayoutForMonitor: (w) => ({ x: w.x, y: w.y, size: w.size }),
  getWidgetMeta: (t) => ({ type: t, title: t }),
  resolveCardStyleClass: () => "style-original",
  getCardLayoutBounds: () => ({ cardW: 236, minLeft: 16 }),
  buildWidgetInnerHtml: () => "",
  hydrateWidgetImages: () => {},
  syncMistVisualizerSpectrum: () => {},
  syncWidgetDataSources: () => {},
  syncStopwatchRaf: () => {},
  syncWidgetTickTimer: () => {},
  reportVisualizerDemand: () => {},
  scheduleSyncRects: () => {},
  syncCtrlWidgetsInPlace: () => {},
  isReducedMotionPreferred: () => false,
  openWidgetEditor: (id) => openedEditorIds.push(id),
  invoke: async (cmd, args) => {
    widgetInvokes.push({ cmd, args });
    return null;
  },
  emit: async () => {}
};

vm.runInNewContext(
  widgetsSrc.slice(applySliderStart, applySliderEnd) +
    "\n" +
    widgetsSrc.slice(renderStart, renderEnd) +
    "\n" +
    widgetsSrc.slice(sliderStart, sliderEnd) +
    "\nrenderWidgets();",
  widgetsCanvas ? widgetCtx : widgetCtx
);

async function testWidgetDispatch() {
  assert.strictEqual(widgetsCanvas.children.length, 3, "Expected 3 rendered widget cards");
  const [photoCard, foldersCard, volCard] = widgetsCanvas.children;
  const photoBody = photoCard.children[0];
  const foldersBody = foldersCard.children[0];
  const volBody = volCard.children[0];

  // Spoofed .wc-folder-btn inside photo widget MUST be rejected
  widgetInvokes.length = 0;
  const spoofFolderBtn = makeNode("button");
  spoofFolderBtn.className = "wc-folder-btn";
  spoofFolderBtn.dataset.folderPath = "shell:Downloads";
  spoofFolderBtn.parentNode = photoBody;
  await photoBody.dispatchEvent({ type: "click", target: spoofFolderBtn });
  assert.strictEqual(widgetInvokes.length, 0, "Spoofed .wc-folder-btn in photo widget must not invoke IPC");

  // Spoofed [data-mrail-act] inside photo widget MUST be rejected
  const spoofMrailBtn = makeNode("button");
  spoofMrailBtn.dataset.mrailAct = "settings";
  spoofMrailBtn.parentNode = photoBody;
  await photoBody.dispatchEvent({ type: "click", target: spoofMrailBtn });
  assert.strictEqual(widgetInvokes.length, 0, "Spoofed [data-mrail-act] in photo widget must not invoke IPC");

  // Spoofed slider inside photo widget MUST be rejected
  const spoofSlider = makeNode("input");
  spoofSlider.className = "wc-range";
  spoofSlider.dataset.slKind = "vol";
  spoofSlider.value = "88";
  spoofSlider.parentNode = photoBody;
  await widgetsCanvas.dispatchEvent({ type: "change", target: spoofSlider });
  assert.strictEqual(widgetInvokes.length, 0, "Spoofed vol slider in photo widget must not invoke IPC");

  // Non-allowlisted data-folder-path inside folders widget MUST be rejected
  const badFolderBtn = makeNode("button");
  badFolderBtn.className = "wc-folder-btn";
  badFolderBtn.dataset.folderPath = "cmd.exe";
  badFolderBtn.parentNode = foldersBody;
  await foldersBody.dispatchEvent({ type: "click", target: badFolderBtn });
  assert.strictEqual(widgetInvokes.length, 0, "Non-allowlisted folder path must be rejected");

  // Legitimate folders click MUST invoke open_path_in_explorer
  const goodFolderBtn = makeNode("button");
  goodFolderBtn.className = "wc-folder-btn";
  goodFolderBtn.dataset.folderPath = "shell:Downloads";
  goodFolderBtn.parentNode = foldersBody;
  await foldersBody.dispatchEvent({ type: "click", target: goodFolderBtn });
  assert.strictEqual(widgetInvokes.length, 1);
  assert.strictEqual(widgetInvokes[0].cmd, "open_path_in_explorer");
  assert.strictEqual(widgetInvokes[0].args.path, "shell:Downloads");

  // Legitimate vol_ctrl slider change MUST invoke set_system_volume
  widgetInvokes.length = 0;
  const volWrap = makeNode("div");
  volWrap.className = "wc-sl-wrap";
  volWrap.parentNode = volBody;
  const goodVolSlider = makeNode("input");
  goodVolSlider.className = "wc-range";
  goodVolSlider.dataset.slKind = "vol";
  goodVolSlider.value = "64";
  goodVolSlider.parentNode = volWrap;
  await widgetsCanvas.dispatchEvent({ type: "change", target: goodVolSlider });
  assert.strictEqual(widgetInvokes.length, 1);
  assert.strictEqual(widgetInvokes[0].cmd, "set_system_volume");
  assert.strictEqual(widgetInvokes[0].args.levelPct, 64);

  // Legitimate photo empty click MUST open widget editor
  openedEditorIds.length = 0;
  const photoEmptyBtn = makeNode("div");
  photoEmptyBtn.className = "wc-photo-empty";
  photoEmptyBtn.parentNode = photoBody;
  await photoBody.dispatchEvent({ type: "click", target: photoEmptyBtn });
  assert.deepStrictEqual(openedEditorIds, ["w_photo"]);
  console.log("SECURITY_REGRESSION_3_WIDGET_DISPATCH_CONTAINMENT: OK");
}

// ---------------------------------------------------------------------------
// 4. Notification-only island-file-changed (without content) calls load_data_file
// ---------------------------------------------------------------------------
async function testNotificationOnlyFileChanged() {
  // 4a. main.js
  const mainStart = mainSrc.indexOf("const MAIN_WATCHED_DATA_FILES");
  const mainEnd = mainSrc.indexOf('listen("island-action"', mainStart);
  assert(mainStart >= 0 && mainEnd > mainStart, "main.js island-file-changed slice missing");
  const mainListeners = {};
  const mainInvokes = [];
  let mainRenderedTodos = null;
  const mainVm = {
    isSavingSettingsFromMain: false,
    isSavingTodoFromMain: false,
    settings: {},
    waterData: {},
    todoList: [],
    shelfItems: [],
    clipboardItems: [],
    focusData: {},
    notifList: [],
    weatherData: {},
    applySettingsUI: () => {},
    renderWaterUI: () => {},
    renderTodo: () => {
      mainRenderedTodos = mainVm.todoList;
    },
    renderShelf: () => {},
    renderClipboardList: () => {},
    renderWidgetsPage: () => {},
    renderTodayPage: () => {},
    renderWeatherPage: () => {},
    listen: (name, fn) => {
      mainListeners[name] = fn;
      return Promise.resolve(() => {});
    },
    invoke: async (cmd, args) => {
      mainInvokes.push({ cmd, args });
      if (cmd === "load_data_file" && args.filename === "todo.txt") {
        return JSON.stringify([{ id: "t1", text: "Synced task", done: false }]);
      }
      return "";
    }
  };
  vm.runInNewContext(mainSrc.slice(mainStart, mainEnd), mainVm);
  await mainListeners["island-file-changed"]({ payload: { filename: "todo.txt" } });
  assert.strictEqual(mainInvokes.length, 1);
  assert.strictEqual(mainInvokes[0].cmd, "load_data_file");
  assert.strictEqual(mainInvokes[0].args.filename, "todo.txt");
  assert.strictEqual(mainRenderedTodos.length, 1);

  // 4b. overlay.js
  const ovRefStart = overlaySrc.indexOf("async function refreshQsTodos()");
  const ovRefEnd = overlaySrc.indexOf("async function refreshQsClipboard()", ovRefStart);
  assert(ovRefStart >= 0 && ovRefEnd > ovRefStart, "overlay.js refreshQsTodos slice missing");
  const ovStart = overlaySrc.indexOf('listen("island-file-changed"');
  const ovEnd = overlaySrc.indexOf("// Boot initialization", ovStart);
  assert(ovStart >= 0 && ovEnd > ovStart, "overlay.js island-file-changed slice missing");
  const ovListeners = {};
  const ovInvokes = [];
  const ovVm = {
    currentView: "quick_search",
    qsTab: "todos",
    qsTodos: [],
    renderQuickSearch: () => {},
    refreshQsClipboard: () => {},
    invoke: async (cmd, args) => {
      ovInvokes.push({ cmd, args });
      if (cmd === "load_data_file" && args.filename === "todo.txt") {
        return JSON.stringify([{ id: "ov1", text: "Overlay task", done: false }]);
      }
      return "";
    },
    listen: (name, fn) => {
      ovListeners[name] = fn;
      return Promise.resolve(() => {});
    }
  };
  vm.runInNewContext(overlaySrc.slice(ovRefStart, ovRefEnd) + "\n" + overlaySrc.slice(ovStart, ovEnd), ovVm);
  ovListeners["island-file-changed"]({ payload: { filename: "todo.txt" } });
  await new Promise((r) => setTimeout(r, 10));
  assert(
    ovInvokes.some((x) => x.cmd === "load_data_file" && x.args.filename === "todo.txt"),
    "overlay.js must call load_data_file for notification-only todo.txt"
  );

  // 4c. widgets.js
  const widTodoStart = widgetsSrc.indexOf("async function fetchWidgetTodos()");
  const widTodoEnd = widgetsSrc.indexOf("async function fetchWidgetClipboard()", widTodoStart);
  assert(widTodoStart >= 0 && widTodoEnd > widTodoStart, "widgets.js fetchWidgetTodos slice missing");
  const widFileStart = widgetsSrc.indexOf('listen("island-file-changed"');
  const widFileEnd = widgetsSrc.indexOf('document.addEventListener("visibilitychange"', widFileStart);
  assert(widFileStart >= 0 && widFileEnd > widFileStart, "widgets.js island-file-changed slice missing");
  const widListeners = {};
  const widFileInvokes = [];
  const widFileVm = {
    viewMode: "widgets",
    widSettings: {},
    widgetGallery: { hidden: true },
    widgetTodos: [],
    widgetClipboard: [],
    widgetWeather: null,
    widgetsCanvas: null,
    loadedWidgetSources: {},
    getWidgetDataNeeds: () => ({ todos: true, clipboard: true, weather: true }),
    applyThemeTokens: () => {},
    renderWidgets: () => {},
    renderGallery: () => {},
    updateWidgetsTick: () => {},
    stageWidgetSnapshot: () => true,
    acceptWidgetSnapshot: () => {},
    migrateLegacyWidgets: () => {},
    loadWidgetsData: async () => {},
    invoke: async (cmd, args) => {
      widFileInvokes.push({ cmd, args });
      if (cmd === "load_data_file" && args.filename === "settings.txt") {
        return JSON.stringify({ widgetsStyle: "crystal" });
      }
      if (cmd === "load_data_file" && args.filename === "todo.txt") {
        return JSON.stringify([{ id: "wt1", text: "Widget todo", done: false }]);
      }
      return "";
    },
    listen: (name, fn) => {
      widListeners[name] = fn;
      return Promise.resolve(() => {});
    }
  };
  vm.runInNewContext(
    widgetsSrc.slice(widTodoStart, widTodoEnd) + "\n" + widgetsSrc.slice(widFileStart, widFileEnd),
    widFileVm
  );
  await widListeners["island-file-changed"]({ payload: { filename: "settings.txt" } });
  await widListeners["island-file-changed"]({ payload: { filename: "todo.txt" } });
  assert(
    widFileInvokes.some((x) => x.cmd === "load_data_file" && x.args.filename === "settings.txt"),
    "widgets.js must call load_data_file for notification-only settings.txt"
  );
  assert(
    widFileInvokes.some((x) => x.cmd === "load_data_file" && x.args.filename === "todo.txt"),
    "widgets.js must call load_data_file for notification-only todo.txt"
  );
  console.log("SECURITY_REGRESSION_4_NOTIFICATION_ONLY_FILE_CHANGED: OK");
}

(async () => {
  await testWidgetDispatch();
  await testNotificationOnlyFileChanged();
  console.log("ALL_SECURITY_REGRESSIONS: OK");
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
