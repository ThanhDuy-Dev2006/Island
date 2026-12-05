const fs = require("fs");
const path = require("path");
const vm = require("vm");
const assert = require("assert");

process.chdir(path.resolve(__dirname, ".."));

// 1. IPC Check across all 6 JS files vs generate_handler![] in lib.rs
const libRs = fs.readFileSync("src-tauri/src/lib.rs", "utf8");
const handlerMatch = libRs.match(/tauri::generate_handler!\[([\s\S]*?)\]/);
assert(handlerMatch, "generate_handler! not found");
const registered = new Set(handlerMatch[1].split(",").map((s) => s.trim()).filter(Boolean));
console.log("REGISTERED_TAURI_COMMANDS:", registered.size);

const PAIRS = [
  ["index.html", "main.js", []],
  ["settings.html", "settings.js", ["page"]],
  ["music.html", "music.js", []],
  ["overlay.html", "overlay.js", []],
  ["dock.html", "dock.js", []],
  ["rail.html", "rail.js", []],
  ["widgets.html", "widgets.js", []]
];

const invokeRe = /invoke\(\s*["']([a-zA-Z0-9_]+)["']/g;
const missingIpc = [];
const missingDom = [];

for (const [htmlFile, jsFile, dynamicIds] of PAIRS) {
  const html = fs.readFileSync(`src/${htmlFile}`, "utf8");
  const js = fs.readFileSync(`src/${jsFile}`, "utf8");
  const htmlIds = new Set([...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]));
  dynamicIds.forEach((id) => htmlIds.add(id));

  let m;
  invokeRe.lastIndex = 0;
  while ((m = invokeRe.exec(js)) !== null) {
    if (!registered.has(m[1])) missingIpc.push(`${jsFile}:${m[1]}`);
  }
  for (const dm of js.matchAll(/document\.getElementById\(\s*"([^"]+)"\s*\)/g)) {
    if (!htmlIds.has(dm[1])) missingDom.push(`${htmlFile}->${dm[1]}`);
  }
}

console.log("MISSING_IPC:", JSON.stringify(missingIpc));
assert.strictEqual(missingIpc.length, 0, "Missing IPC commands!");
for (const reqCmd of [
  "get_taskbar_glass_status",
  "configure_taskbar_glass",
  "restore_taskbar_glass",
  "clear_clipboard_images",
  "set_clipboard_keep"
]) {
  assert(registered.has(reqCmd), `Missing required IPC registration in lib.rs: ${reqCmd}`);
}
console.log("MISSING_DOM:", JSON.stringify([...new Set(missingDom)]));
assert.strictEqual(missingDom.length, 0, "Missing DOM IDs!");

// 2. Settings key parity between main.js & settings.js + Safe defaults
const mainJs = fs.readFileSync("src/main.js", "utf8");
const settingsJs = fs.readFileSync("src/settings.js", "utf8");
const overlayJs = fs.readFileSync("src/overlay.js", "utf8");

function evalObjLiteral(code, varName) {
  const start = code.indexOf(varName);
  assert(start >= 0, `Could not find ${varName}`);
  const braceStart = code.indexOf("{", start);
  let depth = 0;
  let end = -1;
  for (let i = braceStart; i < code.length; i++) {
    if (code[i] === "{") depth++;
    else if (code[i] === "}") {
      depth--;
      if (depth === 0) {
        end = i + 1;
        break;
      }
    }
  }
  assert(end > braceStart, `Unclosed ${varName}`);
  const ctx = {};
  vm.runInNewContext(`this.obj = ${code.slice(braceStart, end)};`, ctx);
  return ctx.obj;
}

const mainSettings = evalObjLiteral(mainJs, "let settings =");
const defSettings = evalObjLiteral(settingsJs, "const DEFAULTS =");
const internalOnly = new Set([
  "_v121PageTogglesMigrated",
  "_v122VnClockMigrated",
  "_v123ClassicNotchDefault",
  "_v125AutoWeatherThemeMigrated",
  "_v126AuraPetDefault",
  "_v127AutoGpsAndAiMigrated",
  "lastClassicPet"
]);

const missingInSettings = Object.keys(mainSettings).filter((k) => !(k in defSettings));
const missingInMain = Object.keys(defSettings).filter((k) => !internalOnly.has(k) && !(k in mainSettings));
console.log("SETTINGS_KEY_PARITY:", {
  mainKeys: Object.keys(mainSettings).length,
  defaultsKeys: Object.keys(defSettings).length,
  missingInSettings,
  missingInMain
});
assert.strictEqual(missingInSettings.length, 0, "Keys in main.js missing in settings.js DEFAULTS!");
assert.strictEqual(missingInMain.length, 0, "Keys in settings.js DEFAULTS missing in main.js!");
assert.strictEqual(mainSettings.hideTaskbar, false, "hideTaskbar must default to false!");
assert.strictEqual(defSettings.hideTaskbar, false, "DEFAULTS.hideTaskbar must default to false!");
assert.strictEqual(mainSettings.enableScene, false, "enableScene must default to false!");
assert.strictEqual(defSettings.enableScene, false, "DEFAULTS.enableScene must default to false!");
assert.strictEqual(mainSettings.taskbarGlassEnabled, false, "taskbarGlassEnabled must default to false!");
assert.strictEqual(defSettings.taskbarGlassEnabled, false, "DEFAULTS.taskbarGlassEnabled must default to false!");

// 3. Security & Capability checks
const capJson = JSON.parse(fs.readFileSync("src-tauri/capabilities/default.json", "utf8"));
assert(Array.isArray(capJson.windows), "capabilities windows missing");
assert(!capJson.windows.includes("*"), "Wildcard '*' forbidden in capabilities!");
for (const expectedWin of ["main", "notch_*", "settings", "quick_panel", "quick_search", "overlay_full", "dock", "rail", "desktop_widgets", "desktop_widgets_*", "scene_strip"]) {
  assert(capJson.windows.includes(expectedWin), `Missing window capability: ${expectedWin}`);
}
console.log("CAPABILITIES_WINDOWS:", capJson.windows.length, "OK");

const saveDataFn = libRs.slice(libRs.indexOf("fn save_data_file"), libRs.indexOf("fn load_data_file"));
const loadDataFn = libRs.slice(libRs.indexOf("fn load_data_file"), libRs.indexOf("fn log_water_drink"));
assert(!saveDataFn.includes("google_tasks.txt"), "google_tasks.txt must NOT be in save_data_file!");
assert(!loadDataFn.includes("google_tasks.txt"), "google_tasks.txt must NOT be in load_data_file!");
assert(saveDataFn.includes("scrub_embedded_vault_key_from_settings"), "Secret scrubber missing in save_data_file!");
console.log("DATA_ALLOWLIST_AND_SCRUBBER: OK");

// 4. Theme parser/exporter unit tests (Island format)
const themeStart = settingsJs.indexOf("const SHARED_THEME_MAX_BYTES");
const themeEnd = settingsJs.indexOf("const WEATHER_THEME_GALLERY", themeStart);
const themeCtx = {
  S: {
    themePreset: "neon",
    notchStyle: "floating",
    uiFont: "mono",
    visualizerStyle: "wave",
    glass: true,
    glassTint: 72,
    floatingTopGap: 10,
    musicAurora: true,
    reduceEffects: false
  }
};
vm.runInNewContext(
  settingsJs.slice(themeStart, themeEnd) + "\nthis.parseSharedThemeText=parseSharedThemeText;this.exportSharedThemeText=exportSharedThemeText;",
  themeCtx
);
const exported = themeCtx.exportSharedThemeText(themeCtx.S);
assert(exported.startsWith("island_theme=1\n"), "Export must start with island_theme=1");
const parsedGood = themeCtx.parseSharedThemeText(exported);
assert.strictEqual(parsedGood.ok, true);
assert.strictEqual(parsedGood.patch.themePreset, "neon");
const parsedIsland = themeCtx.parseSharedThemeText("island_theme=1\npreset=island\n");
assert.strictEqual(parsedIsland.ok, true);
assert.strictEqual(parsedIsland.patch.themePreset, "island");
assert.strictEqual(themeCtx.parseSharedThemeText("abra_theme=1\npreset=neon\n").ok, false);
console.log("THEME_VALIDATOR_TESTS: OK");

// 5. Todo & Color token tests
const colorFn = mainJs.slice(mainJs.indexOf("function parseColorToken"), mainJs.indexOf("let activeQrState"));
const todoFns = mainJs.slice(mainJs.indexOf("function extractMeetingUrl"), mainJs.indexOf("function savePendingDeletedGoogleIds"));
const mainCtx = {};
vm.runInNewContext(
  colorFn + "\n" + todoFns + "\nthis.parseColorToken=parseColorToken;this.parseNaturalTodoInput=parseNaturalTodoInput;this.parseTodoSchedule=parseTodoSchedule;",
  mainCtx
);
assert.strictEqual(mainCtx.parseColorToken("#7F77DD"), "#7F77DD");
assert.strictEqual(mainCtx.parseNaturalTodoInput("10m uống thuốc", new Date(2026, 10, 21, 14, 0, 0)).normalizedText, "14:10 uống thuốc");
console.log("TODO_AND_COLOR_TESTS: OK");

// 6. Overlay Math, /calc & Fuzzy Search unit tests (CSP-locked VM: no eval/Function)
const mathStart = overlayJs.indexOf("function evalMathExpression");
const mathEnd = overlayJs.indexOf("function parseColorCss", mathStart);
const ovCtx = vm.createContext({}, { codeGeneration: { strings: false, wasm: false } });
vm.runInContext(
  overlayJs.slice(mathStart, mathEnd) + "\nthis.evalMathExpression=evalMathExpression;this.fuzzyScoreJs=fuzzyScoreJs;",
  ovCtx
);
assert.strictEqual(ovCtx.evalMathExpression("2+2*10"), "22");
assert.strictEqual(ovCtx.evalMathExpression("= sqrt(144) + 8"), "20");
assert.strictEqual(ovCtx.evalMathExpression("15% of 200"), "30");
assert.strictEqual(ovCtx.evalMathExpression("pow(2, 10)"), "1024");
assert.strictEqual(ovCtx.evalMathExpression("2^3^2"), "512");
assert.strictEqual(ovCtx.evalMathExpression("(10 + 5) * 2"), "30");
assert.strictEqual(ovCtx.evalMathExpression("min(3, 1, 5)"), "1");
assert.strictEqual(ovCtx.evalMathExpression("2026"), null);
assert.strictEqual(ovCtx.evalMathExpression("not math"), null);
assert(ovCtx.fuzzyScoreJs("vsc", "Visual Studio Code") > 0);
assert.strictEqual(ovCtx.fuzzyScoreJs("zzz", "Visual Studio Code"), null);

const calcStart = mainJs.indexOf("function safeEvalCalcExpr");
const calcEnd = mainJs.indexOf("async function sendAiPrompt", calcStart);
assert(calcStart >= 0 && calcEnd > calcStart, "safeEvalCalcExpr slice not found in src/main.js");
vm.runInContext(
  mainJs.slice(calcStart, calcEnd) + "\nthis.safeEvalCalcExpr=safeEvalCalcExpr;",
  ovCtx
);
assert.strictEqual(ovCtx.safeEvalCalcExpr("2+3*4"), 14);
assert.strictEqual(ovCtx.safeEvalCalcExpr("2^3^2"), 512);
assert.strictEqual(ovCtx.safeEvalCalcExpr("(10 + 5) * 2"), 30);
assert.strictEqual(ovCtx.safeEvalCalcExpr("1/0"), null);
console.log("OVERLAY_MATH_AND_FUZZY_TESTS: OK");

// 7. Brand Zero-Leak Assertion
const brandRe = /nusa|duydz|\babra\b|abra_|abratheme|abdee|nacre|polyform|9router|sequoia|\bmacos\b|\bios\b/i;
const auditFiles = [
  ...fs.readdirSync("src").filter((f) => /\.(html|js|css|svg)$/i.test(f)).map((f) => path.join("src", f)),
  ...fs.readdirSync("src-tauri/src").filter((f) => /\.rs$/i.test(f)).map((f) => path.join("src-tauri/src", f)),
  "src-tauri/Cargo.toml",
  "src-tauri/tauri.conf.json",
  "src-tauri/hooks.nsh",
  "src-tauri/capabilities/default.json",
  "package.json",
  "README.md",
  "AGENTS.md",
  ".gitignore"
];
const brandLeaks = [];
for (const file of auditFiles) {
  const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
  lines.forEach((line, idx) => {
    if (brandRe.test(line)) {
      brandLeaks.push(`${file}:${idx + 1}: ${line.trim()}`);
    }
  });
}
console.log("BRAND_LEAKS:", brandLeaks.length);
if (brandLeaks.length > 0) console.error(brandLeaks.join("\n"));
assert.strictEqual(brandLeaks.length, 0, "Brand leaks remain in source/config files!");

// 8. CSP Assertion
const conf = JSON.parse(fs.readFileSync("src-tauri/tauri.conf.json", "utf8"));
assert(conf.app && conf.app.security, "tauri.conf.json app.security missing");
assert.strictEqual(typeof conf.app.security.csp, "string", "tauri.conf.json app.security.csp must be a string");
assert(conf.app.security.csp.includes("script-src 'self'"), "tauri.conf.json CSP must include script-src 'self'");
console.log("TAURI_CSP: OK");

// 9. Updater XSS Assertion
assert(!/updBox\.innerHTML\s*=/.test(settingsJs), "updBox.innerHTML assignment is forbidden!");
console.log("UPDATER_XSS_GUARD: OK");

// 10. Zero Emoji Assertion
const emojiRe = /[\p{Extended_Pictographic}\u2600-\u27BF\uFE0F]/gu;
const emojiFiles = [
  ...fs.readdirSync("src").filter((f) => /\.(html|js|css)$/i.test(f)).map((f) => path.join("src", f)),
  ...fs.readdirSync("src-tauri/src").filter((f) => /\.rs$/i.test(f)).map((f) => path.join("src-tauri/src", f))
];
let totalEmojis = 0;
const emojiHits = [];
for (const file of emojiFiles) {
  const content = fs.readFileSync(file, "utf8");
  const matches = content.match(emojiRe);
  if (matches && matches.length > 0) {
    totalEmojis += matches.length;
    emojiHits.push(`${file}: ${matches.length}`);
  }
}
console.log("TOTAL_EMOJI_SYMBOLS=" + totalEmojis);
if (emojiHits.length > 0) console.error(emojiHits.join("\n"));
assert.strictEqual(totalEmojis, 0, "Emoji symbols found in source files!");

// 11. No Dynamic Code Eval Assertion
const dynamicEvalRe = /\b(?:new\s+Function|Function|eval)\s*\(/;
const evalFiles = [
  "src/main.js",
  "src/settings.js",
  "src/overlay.js",
  "src/widgets.js",
  "src/dock.js",
  "src/rail.js"
];
const evalHits = [];
for (const file of evalFiles) {
  const lines = fs.readFileSync(file, "utf8").split(/\r?\n/);
  lines.forEach((line, idx) => {
    if (dynamicEvalRe.test(line)) {
      evalHits.push(`${file}:${idx + 1}: ${line.trim()}`);
    }
  });
}
assert.strictEqual(evalHits.length, 0, `Dynamic code eval found:\n${evalHits.join("\n")}`);
console.log("NO_DYNAMIC_CODE_EVAL: OK");

// 12. Multi-monitor Widget Pure Helper VM Verification
const widSrc = fs.readFileSync("src/widgets.js", "utf8");
const widStart = widSrc.indexOf("function getMonitorStableId");
const widEnd = widSrc.indexOf("function applyThemeTokens");
assert(widStart > 0 && widEnd > widStart, "Missing multi-monitor helpers in widgets.js");
const widCtx = {
  window: { innerWidth: 1920, innerHeight: 1080 },
  WIDGET_TYPES: [
    { type: "clock" },
    { type: "weather" },
    { type: "system" },
    { type: "mond_clock" },
    { type: "mist_clock" },
    { type: "robot_day" }
  ],
  themeMonitors: [
    { index: 0, id: "DISP:PRIM", width: 1920, height: 1080, scale_factor: 1.0, primary: true },
    { index: 1, id: "DISP:SEC_NEG", x: -1920, y: 0, width: 1536, height: 864, scale_factor: 1.25, primary: false },
    { index: 2, id: "DISP:PORTRAIT", x: 1920, y: 0, width: 1080, height: 1920, scale_factor: 1.0, portrait: true, primary: false }
  ],
  currentMonitorParam: ""
};
vm.runInNewContext(
  widSrc.slice(widStart, widEnd) +
    "\nthis.normalizeWidget=normalizeWidget;this.migrateLegacyWidgets=migrateLegacyWidgets;this.isWidgetVisibleOnMonitor=isWidgetVisibleOnMonitor;this.getWidgetLayoutForMonitor=getWidgetLayoutForMonitor;this.computeTransferredWidgetPos=computeTransferredWidgetPos;",
  widCtx
);

const legacyArr = [widCtx.normalizeWidget({ id: "leg1", type: "clock", x: 4000, y: 60, size: "md" }, 0)];
const migrated = widCtx.migrateLegacyWidgets(legacyArr, widCtx.themeMonitors, "DISP:PRIM");
assert.strictEqual(migrated, true, "Legacy widget must be migrated");
assert.strictEqual(legacyArr[0].displayMode, "single");
assert.deepStrictEqual(Array.from(legacyArr[0].monitorIds), ["DISP:PRIM"]);
assert(legacyArr[0].x <= 1920 && legacyArr[0].x >= 8, "Legacy x clamped inside primary");

// Multi-monitor shared data with separate per-monitor layouts
const multiW = widCtx.normalizeWidget({
  id: "multi1",
  type: "weather",
  displayMode: "selected",
  monitorIds: ["DISP:PRIM", "DISP:PORTRAIT"],
  monitorLayouts: {
    "DISP:PRIM": { x: 1400, y: 800, size: "lg" },
    "DISP:PORTRAIT": { x: 120, y: 1500, size: "md" }
  },
  userPinnedMonitors: true
}, 1);
assert.strictEqual(widCtx.isWidgetVisibleOnMonitor(multiW, "DISP:PRIM"), true);
assert.strictEqual(widCtx.isWidgetVisibleOnMonitor(multiW, "DISP:SEC_NEG"), false);
assert.strictEqual(widCtx.isWidgetVisibleOnMonitor(multiW, "DISP:PORTRAIT"), true);
assert.strictEqual(widCtx.getWidgetLayoutForMonitor(multiW, "DISP:PRIM", widCtx.themeMonitors[0]).x, 1400);
assert.strictEqual(widCtx.getWidgetLayoutForMonitor(multiW, "DISP:PORTRAIT", widCtx.themeMonitors[2]).y, 1500);

// Transfer from 1920x1080@1.0 to 1080x1920 portrait preserves bounds cleanly
const transferred = widCtx.computeTransferredWidgetPos(
  { x: 1600, y: 900 },
  widCtx.themeMonitors[0],
  widCtx.themeMonitors[2],
  280,
  170
);
assert(transferred.x >= 8 && transferred.x <= 1080 - 280 - 8, `Transferred portrait X out of bounds: ${transferred.x}`);
assert(transferred.y >= 32 && transferred.y <= 1920 - 170 - 16, `Transferred portrait Y out of bounds: ${transferred.y}`);
console.log("MULTI_MONITOR_WIDGET_VM_TESTS: OK");

// T-040: Each WebView must subscribe only to widgets visible on its own monitor.
const needsStart = widSrc.indexOf("function getWidgetDataNeeds()");
const needsEnd = widSrc.indexOf("\nasync function fetchAgenda", needsStart);
const demandCtx = {
  placedWidgets: [
    { id: "a", type: "mist_clock", monitorIds: ["A"] },
    { id: "b", type: "calendar", monitorIds: ["B"] },
    { id: "c", type: "media", displayMode: "all", monitorIds: [] }
  ],
  getCurrentMonitorId: () => "A",
  isWidgetVisibleOnMonitor: widCtx.isWidgetVisibleOnMonitor
};
vm.runInNewContext(widSrc.slice(needsStart, needsEnd), demandCtx);
assert.strictEqual(demandCtx.getWidgetDataNeeds().agenda, false);
assert.strictEqual(demandCtx.getWidgetDataNeeds().media, true);
demandCtx.getCurrentMonitorId = () => "B";
assert.strictEqual(demandCtx.getWidgetDataNeeds().agenda, true);

// Selecting a file must not revert the pending Video/fit selection to the active theme.
const stateStart = widSrc.indexOf("function syncThemeStateObj(");
const stateEnd = widSrc.indexOf("\nfunction ensureSelectedThemeMonitorIds", stateStart);
const stateCtx = { document:{ getElementById:()=>null }, selectedPauseOnBattery:true, activeThemeState: {mode:"static"}, selectedBgMode:"video", selectedFitMode:"fit", layoutLocked:false };
vm.runInNewContext(widSrc.slice(stateStart, stateEnd), stateCtx);
stateCtx.syncThemeStateObj({mode:"static", fit_mode:"fill", layout_locked:true});
assert.strictEqual(stateCtx.selectedBgMode, "video");
assert.strictEqual(stateCtx.selectedFitMode, "fit");
stateCtx.syncThemeStateObj({mode:"static", fit_mode:"fill"}, true);
assert.strictEqual(stateCtx.selectedBgMode, "static");
console.log("WIDGET_MONITOR_DEMAND_AND_VIDEO_SELECTION: OK");
