"""Measure Dynamic Island open, collapse, reversal, and page-switch motion metrics.

Supports two modes:
1. Standalone headless Edge (default): serves src/index.html with a Tauri IPC mock.
2. Live WebView2 CDP (--cdp-port <port>): attaches to a running sandboxed island.exe.
"""
import argparse
import functools
import json
import statistics
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]

TIMER_HOOK = r"""
(() => {
  if (window.__t046Hooked) return;
  window.__t046Hooked = true;
  window.__t046Intervals = new Map();
  window.__t046Timeouts = new Set();
  const origSetInt = window.setInterval;
  const origClrInt = window.clearInterval;
  const origSetTo = window.setTimeout;
  const origClrTo = window.clearTimeout;
  window.setInterval = (fn, ms, ...args) => {
    const id = origSetInt(fn, ms, ...args);
    window.__t046Intervals.set(id, Number(ms) || 0);
    return id;
  };
  window.clearInterval = (id) => {
    window.__t046Intervals.delete(id);
    return origClrInt(id);
  };
  window.setTimeout = (fn, ms, ...args) => {
    let id;
    id = origSetTo((...cbArgs) => {
      window.__t046Timeouts.delete(id);
      return typeof fn === "function" ? fn(...cbArgs) : undefined;
    }, ms, ...args);
    window.__t046Timeouts.add(id);
    return id;
  };
  window.clearTimeout = (id) => {
    window.__t046Timeouts.delete(id);
    return origClrTo(id);
  };
})();
"""

TAURI_MOCK = r"""
(() => {
  window.__mockBounds = [];
  window.__mockIpcCalls = [];
  window.__mockEvents = {};
  const baseSettings = {
    openMode: "hover",
    hoverOpenSensitivity: "quick",
    hoverCloseDelay: 240,
    notchStyle: "classic",
    floatingTopGap: 6,
    glass: true,
    glassTint: 78,
    reduceEffects: false,
    fastAnim: false,
    audioVisualizer: true,
    perfMode: "balanced",
    mascot: true,
    restStyle: "pet",
    musicPage: true,
    todayPage: true,
    weatherPage: true,
    widgetsPage: true,
    pomoPage: true,
    waterPage: true,
    shelfPage: true,
    todoPage: true,
    prayerPage: false,
    aiPage: true,
    enableIsland: true
  };
  const nowSec = Math.floor(Date.now() / 1000);
  window.__TAURI__ = {
    event: {
      listen: async (name, fn) => {
        window.__mockEvents[name] = fn;
        return () => { delete window.__mockEvents[name]; };
      },
      emit: async () => {}
    },
    window: {
      getCurrentWindow: () => ({ label: "main" })
    },
    core: {
      invoke: async (cmd, args = {}) => {
        window.__mockIpcCalls.push({ cmd, args, t: performance.now() });
        if (cmd === "set_notch_bounds") {
          window.__mockBounds.push({ ...args, t: performance.now() });
          return null;
        }
        if (cmd === "load_data_file") {
          if (args.filename === "settings.txt") return JSON.stringify(baseSettings);
          if (args.filename === "todo.txt") return JSON.stringify([{ id: "t1", text: "Test task", done: false }]);
          if (args.filename === "water.txt") return JSON.stringify({ date: "2026-12-05", drunk: 750, goal: 2000, streak: 3 });
          if (args.filename === "weather.txt") {
            return JSON.stringify({
              fetchedAt: Date.now(),
              city: "Hanoi",
              temp: 24,
              code: 2,
              humidity: 68,
              wind: 12,
              feels: 25,
              hourly: Array.from({ length: 8 }, (_, i) => ({ time: `${(8 + i) % 24}:00`, temp: 22 + (i % 4), code: 2 })),
              daily: Array.from({ length: 5 }, (_, i) => ({ day: `D${i + 1}`, max: 27, min: 19, code: 2 }))
            });
          }
          return "[]";
        }
        if (cmd === "get_hardware_tick") {
          return {
            cursor_inside: false,
            hovered_notch: "main",
            outside_click_seq: 0,
            drop_seq: 0,
            file_drag_hover: false,
            audio_peak: 0,
            audio_bands: [0, 0, 0, 0, 0],
            audio_spectrum: Array(16).fill(0),
            battery_pct: 88,
            battery_charging: true,
            cpu_pct: 12,
            ram_pct: 48,
            net_rx_kbps: 120,
            net_tx_kbps: 24,
            fullscreen_hidden: false
          };
        }
        if (cmd === "get_system_media") {
          return {
            has_session: true,
            playing: false,
            title: "Motion Test Track",
            artist: "Island Studio",
            position: 42,
            duration: 180,
            thumbnail_b64: ""
          };
        }
        if (cmd === "get_calendar_agenda") return { events: [] };
        if (cmd === "list_monitors") return { monitors: [{ id: "DISP:A", index: 0, width: 1920, height: 1080, scale_factor: 1, primary: true }] };
        if (cmd === "get_active_theme_state") return null;
        return null;
      }
    }
  };
})();
"""

PROBE_JS = r"""
window.__runMotionProbe = async (actionJs, observeMs = 450) => {
  const mn = document.getElementById("mn");
  if (!mn) throw new Error("#mn missing");
  let mutations = 0;
  const obs = new MutationObserver((recs) => {
    mutations += recs.length;
  });
  obs.observe(mn, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-s", "class"] });

  const ipcStartLen = (window.__mockBounds || []).length;
  const frames = [];
  const startState = mn.dataset.s;
  const snapState = () => {
    const r = mn.getBoundingClientRect();
    const cs = getComputedStyle(mn);
    const activeLy = mn.querySelector(`.ly.l-${mn.dataset.s}`) || mn.querySelector(".ly[style]");
    const lcs = activeLy ? getComputedStyle(activeLy) : null;
    const lyPart = lcs ? `|${lcs.opacity}|${lcs.transform}` : "";
    return `${r.width.toFixed(1)}x${r.height.toFixed(1)}|${cs.transform}|${cs.opacity}|${mn.dataset.s}${lyPart}`;
  };
  let firstVisualMs = null;
  const snap0 = snapState();
  let lastSnap = snap0;
  let lastChangeMs = 0;
  let running = true;
  const t0 = performance.now();

  const rafPromise = new Promise((resolve) => {
    let prev = t0;
    const step = () => {
      const now = performance.now();
      const dt = now - prev;
      prev = now;
      const snap = snapState();
      const elapsed = now - t0;
      if (frames.length > 0) {
        frames.push({ t: elapsed, dt });
      } else {
        frames.push({ t: elapsed, dt: elapsed });
      }
      if (snap !== snap0 && firstVisualMs === null) {
        firstVisualMs = elapsed;
      }
      if (snap !== lastSnap) {
        lastSnap = snap;
        lastChangeMs = elapsed;
      }
      if (elapsed < observeMs && running) {
        requestAnimationFrame(step);
      } else {
        resolve();
      }
    };
    requestAnimationFrame(step);
  });

  if (typeof actionJs === "function") {
    await actionJs();
  }
  await rafPromise;
  running = false;
  obs.disconnect();

  const intervals = frames.slice(1).map((f) => f.dt);
  const late16 = intervals.filter((d) => d > 18.5).length;
  const late25 = intervals.filter((d) => d > 25.0).length;
  const sorted = [...intervals].sort((a, b) => a - b);
  const p95 = sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))] : 0;
  return {
    startState,
    endState: mn.dataset.s,
    firstVisualMs: firstVisualMs !== null ? Number(firstVisualMs.toFixed(2)) : null,
    settledMs: Number(lastChangeMs.toFixed(2)),
    frameCount: frames.length,
    avgDtMs: intervals.length ? Number((intervals.reduce((a, b) => a + b, 0) / intervals.length).toFixed(2)) : 0,
    p95DtMs: Number(p95.toFixed(2)),
    maxDtMs: intervals.length ? Number(Math.max(...intervals).toFixed(2)) : 0,
    lateFrames18ms: late16,
    lateFrames25ms: late25,
    domMutations: mutations,
    boundsIpcs: ((window.__mockBounds || []).length - ipcStartLen)
  };
};
"""


class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def summarize(rows, key):
    vals = [r[key] for r in rows if r.get(key) is not None]
    if not vals:
        return None
    return {
        "avg": round(statistics.mean(vals), 2),
        "max": round(max(vals), 2),
        "min": round(min(vals), 2),
    }


def run_suite(page, cycles=6, is_live_cdp=False):
    page.evaluate(TIMER_HOOK)
    page.evaluate(PROBE_JS)
    page.wait_for_selector("#mn")
    page.wait_for_timeout(400)

    open_rows = []
    collapse_rows = []
    page_rows = []

    for i in range(cycles):
        # 1. Open Island (click or mouseenter -> openNotch)
        res_open = page.evaluate("""async () => {
          return await window.__runMotionProbe(() => {
            const mn = document.getElementById("mn");
            mn.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true }));
            mn.click();
          }, 650);
        }""")
        open_rows.append(res_open)
        page.wait_for_timeout(80)

        # 2. Switch across pages
        for _ in range(3):
            res_pg = page.evaluate("""async () => {
              return await window.__runMotionProbe(() => {
                const btn = document.querySelector(".js-next-page");
                if (btn) btn.click();
              }, 420);
            }""")
            page_rows.append(res_pg)
            page.wait_for_timeout(40)

        # 3. Collapse Island via Escape
        res_col = page.evaluate("""async () => {
          return await window.__runMotionProbe(() => {
            window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
          }, 560);
        }""")
        collapse_rows.append(res_col)
        page.wait_for_timeout(120)

    # 4. Mid-animation hover-out / hover-in reversal check
    reversal_ok = page.evaluate("""async () => {
      const mn = document.getElementById("mn");
      mn.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true }));
      mn.click();
      await new Promise((r) => setTimeout(r, 90));
      mn.dispatchEvent(new MouseEvent("mouseleave", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 70));
      mn.dispatchEvent(new MouseEvent("mouseenter", { bubbles: true }));
      await new Promise((r) => setTimeout(r, 520));
      const stateAfter = mn.dataset.s;
      const expanded = !["pet", "both", "idle", "capsule", "mini-lyrics"].includes(stateAfter);
      const rect = mn.getBoundingClientRect();
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await new Promise((r) => setTimeout(r, 420));
      return {
        expandedAfterReversal: expanded,
        stateAfter,
        widthAfter: Number(rect.width.toFixed(1)),
        heightAfter: Number(rect.height.toFixed(1)),
        stuckLeavingLayers: document.querySelectorAll(".ly.ly-leaving").length
      };
    }""")

    # 5. Rapid click burst across dots
    burst_ok = page.evaluate("""async () => {
      const mn = document.getElementById("mn");
      mn.click();
      await new Promise((r) => setTimeout(r, 40));
      const dots = Array.from(document.querySelectorAll("#pageDots i")).filter((d) => getComputedStyle(d).display !== "none");
      for (let k = 0; k < Math.min(5, dots.length); k++) {
        dots[k].click();
        await new Promise((r) => setTimeout(r, 35));
      }
      await new Promise((r) => setTimeout(r, 420));
      const expected = dots.length ? dots[Math.min(4, dots.length - 1)].dataset.page : mn.dataset.s;
      const actual = mn.dataset.s;
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await new Promise((r) => setTimeout(r, 420));
      return {
        expected,
        actual,
        matched: expected === actual,
        stuckLeavingLayers: document.querySelectorAll(".ly.ly-leaving").length
      };
    }""")

    # 6. Collapsed & hidden timer/rAF check (only in standalone or simulated visibility)
    hidden_check = page.evaluate("""async () => {
      const intervalsBefore = Array.from((window.__t046Intervals || new Map()).values());
      if (!window.__origHiddenDesc) {
        window.__origHiddenDesc = Object.getOwnPropertyDescriptor(Document.prototype, "hidden");
      }
      window.__simHidden = true;
      Object.defineProperty(document, "hidden", { configurable: true, get: () => window.__simHidden });
      document.dispatchEvent(new Event("visibilitychange"));
      await new Promise((r) => setTimeout(r, 250));
      const intervalsHidden = Array.from((window.__t046Intervals || new Map()).values());
      window.__simHidden = false;
      if (window.__origHiddenDesc) {
        Object.defineProperty(document, "hidden", window.__origHiddenDesc);
      } else {
        delete document.hidden;
      }
      document.dispatchEvent(new Event("visibilitychange"));
      return { intervalsBefore, intervalsHidden };
    }""")

    bounds_check = None
    if not is_live_cdp:
        bounds_check = page.evaluate("""async () => {
          window.__mockBounds.length = 0;
          if (typeof settings !== "undefined") {
            settings.notchStyle = "floating";
            settings.floatingTopGap = 10;
          }
          const mn = document.getElementById("mn");
          mn.click();
          await new Promise((r) => setTimeout(r, 420));
          const latest = window.__mockBounds.at(-1) || null;
          window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
          await new Promise((r) => setTimeout(r, 420));
          return latest;
        }""")

    # 7. prefers-reduced-motion settle check
    page.emulate_media(reduced_motion="reduce")
    page.wait_for_timeout(120)
    reduced_open = page.evaluate("""async () => {
      return await window.__runMotionProbe(() => {
        document.getElementById("mn").click();
      }, 280);
    }""")
    page.wait_for_timeout(120)
    reduced_collapse = page.evaluate("""async () => {
      return await window.__runMotionProbe(() => {
        window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      }, 280);
    }""")
    page.emulate_media(reduced_motion="no-preference")
    prefers_reduced_motion = {
        "open_settled_ms": reduced_open["settledMs"],
        "open_max_dt_ms": reduced_open["maxDtMs"],
        "open_frame_count": reduced_open["frameCount"],
        "collapse_settled_ms": reduced_collapse["settledMs"],
        "collapse_max_dt_ms": reduced_collapse["maxDtMs"],
        "open_end_state": reduced_open["endState"],
        "collapse_end_state": reduced_collapse["endState"],
        "stuck_leaving_layers": page.evaluate("document.querySelectorAll('.ly.ly-leaving').length"),
    }

    return {
        "mode": "live_cdp" if is_live_cdp else "headless_edge",
        "cycles": cycles,
        "open": {
            "first_frame_ms": summarize(open_rows, "firstVisualMs"),
            "settled_ms": summarize(open_rows, "settledMs"),
            "avg_dt_ms": summarize(open_rows, "avgDtMs"),
            "p95_dt_ms": summarize(open_rows, "p95DtMs"),
            "max_dt_ms": summarize(open_rows, "maxDtMs"),
            "late_frames_18ms_total": sum(r["lateFrames18ms"] for r in open_rows),
            "late_frames_25ms_total": sum(r["lateFrames25ms"] for r in open_rows),
            "dom_mutations_avg": summarize(open_rows, "domMutations"),
            "bounds_ipc_total": sum(r["boundsIpcs"] for r in open_rows),
        },
        "collapse": {
            "first_frame_ms": summarize(collapse_rows, "firstVisualMs"),
            "settled_ms": summarize(collapse_rows, "settledMs"),
            "avg_dt_ms": summarize(collapse_rows, "avgDtMs"),
            "p95_dt_ms": summarize(collapse_rows, "p95DtMs"),
            "max_dt_ms": summarize(collapse_rows, "maxDtMs"),
            "late_frames_18ms_total": sum(r["lateFrames18ms"] for r in collapse_rows),
            "late_frames_25ms_total": sum(r["lateFrames25ms"] for r in collapse_rows),
            "dom_mutations_avg": summarize(collapse_rows, "domMutations"),
            "bounds_ipc_total": sum(r["boundsIpcs"] for r in collapse_rows),
        },
        "page_switch": {
            "first_frame_ms": summarize(page_rows, "firstVisualMs"),
            "settled_ms": summarize(page_rows, "settledMs"),
            "avg_dt_ms": summarize(page_rows, "avgDtMs"),
            "p95_dt_ms": summarize(page_rows, "p95DtMs"),
            "max_dt_ms": summarize(page_rows, "maxDtMs"),
            "late_frames_18ms_total": sum(r["lateFrames18ms"] for r in page_rows),
            "late_frames_25ms_total": sum(r["lateFrames25ms"] for r in page_rows),
            "dom_mutations_avg": summarize(page_rows, "domMutations"),
        },
        "reversal": reversal_ok,
        "burst": burst_ok,
        "hidden_timers": hidden_check,
        "floating_bounds": bounds_check,
        "prefers_reduced_motion": prefers_reduced_motion,
    }


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--cdp-port", type=int, default=0)
    parser.add_argument("--cycles", type=int, default=6)
    parser.add_argument("--output-json", type=Path, default=None)
    parser.add_argument("--assert-optimized", action="store_true")
    args = parser.parse_args()

    errors = []
    if args.cdp_port > 0:
        with sync_playwright() as pw:
            browser = None
            for _ in range(30):
                try:
                    browser = pw.chromium.connect_over_cdp(f"http://127.0.0.1:{args.cdp_port}", timeout=1000)
                    break
                except Exception:
                    time.sleep(0.4)
            assert browser is not None, "Could not connect to WebView2 CDP"
            ctx = browser.contexts[0]
            page = next(p for p in ctx.pages if "index.html" in p.url or (p.url.startswith("http") and "widgets" not in p.url and "music" not in p.url and "settings" not in p.url))
            page.on("pageerror", lambda e: errors.append(str(e)))
            report = run_suite(page, cycles=args.cycles, is_live_cdp=True)
    else:
        server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT / "src")))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            with sync_playwright() as pw:
                browser = pw.chromium.launch(
                    executable_path="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
                    headless=True,
                )
                page = browser.new_page(viewport={"width": 860, "height": 680}, device_scale_factor=1)
                page.on("pageerror", lambda e: errors.append(str(e)))
                page.route("https://**/*", lambda r: r.abort())
                page.add_init_script(TIMER_HOOK)
                page.add_init_script(TAURI_MOCK)
                page.goto(f"http://127.0.0.1:{server.server_port}/index.html")
                report = run_suite(page, cycles=args.cycles, is_live_cdp=False)
                page.close()
                browser.close()
        finally:
            server.shutdown()

    report["page_errors"] = errors
    if args.output_json:
        args.output_json.parent.mkdir(parents=True, exist_ok=True)
        args.output_json.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(json.dumps(report, indent=2))
    assert not errors, f"Page errors: {errors}"
    assert report["reversal"]["expandedAfterReversal"], f"Reversal failed: {report['reversal']}"
    assert report["burst"]["matched"], f"Burst failed: {report['burst']}"

    if args.assert_optimized:
        open_avg = report["open"]["settled_ms"]["avg"]
        collapse_avg = report["collapse"]["settled_ms"]["avg"]
        assert 280 <= open_avg <= 440, f"Open settled_ms.avg out of [280, 440]: {open_avg}"
        assert 230 <= collapse_avg <= 380, f"Collapse settled_ms.avg out of [230, 380]: {collapse_avg}"
        assert report["reversal"]["stuckLeavingLayers"] == 0
        assert report["burst"]["stuckLeavingLayers"] == 0
        prm = report.get("prefers_reduced_motion") or {}
        prm_open_net = max(0.0, prm.get("open_settled_ms", 999) - prm.get("open_max_dt_ms", 0))
        assert prm.get("collapse_settled_ms", 999) <= 120, f"Reduced-motion collapse too slow: {prm}"
        if report.get("mode") == "live_cdp":
            assert prm.get("open_settled_ms", 999) <= 120, f"Reduced-motion open too slow: {prm}"
        else:
            assert (
                prm.get("open_settled_ms", 999) <= 120
                or (prm_open_net <= 120 and prm.get("open_settled_ms", 999) < open_avg)
            ), f"Reduced-motion open did not settle quickly: {prm}"
        assert prm.get("stuck_leaving_layers", 1) == 0, f"Reduced-motion stuck layers: {prm}"
        sub_min = [ms for ms in report["hidden_timers"]["intervalsHidden"] if ms < 60000]
        assert not sub_min, f"Sub-minute hidden timers still active: {sub_min} ({report['hidden_timers']})"
        if report["floating_bounds"] is not None:
            assert report["floating_bounds"].get("topOffset", 0) > 0, f"floatingTopGap not passed: {report['floating_bounds']}"


if __name__ == "__main__":
    main()
