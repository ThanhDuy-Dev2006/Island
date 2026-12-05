"""Check desktop management in installed Edge with isolated mocked IPC."""
import ast
import functools
import json
import tempfile
import threading
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = Path(tempfile.gettempdir()) / "island-verify" / "desktop-management"
OUT.mkdir(parents=True, exist_ok=True)
tree = ast.parse((ROOT / "scripts/verify_desktop_setup.py").read_text(encoding="utf-8"))
MOCK = next(ast.literal_eval(n.value) for n in tree.body if isinstance(n, ast.Assign) and any(isinstance(t, ast.Name) and t.id == "MOCK" for t in n.targets))
EXTRA = r"""
window.__icons = true; window.__emits=[]; window.__revision=1;
const originalInvoke=window.__TAURI__.core.invoke;
window.__TAURI__.core.invoke=async(cmd,args={})=>{
  if(cmd==='get_desktop_icons_visible') return window.__icons;
  if(cmd==='set_desktop_icons_visible') {window.__icons=args.visible;return window.__icons;}
  if(cmd==='save_widget_changes') {window.__calls.push({cmd,args});return {content:args.content,revision:++window.__revision};}
  return originalInvoke(cmd,args);
};
window.__TAURI__.event.emit=async(name,payload)=>window.__emits.push({name,payload});
"""

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass

server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT / "src")))
threading.Thread(target=server.serve_forever, daemon=True).start()
errors = []
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path="C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", headless=True)
        page = browser.new_page(viewport={"width": 860, "height": 680})
        page.add_init_script(MOCK + EXTRA)
        page.on("pageerror", lambda error: errors.append(str(error)))
        base = f"http://127.0.0.1:{server.server_port}"
        page.goto(base + "/settings.html")
        page.locator(".nav-item").filter(has_text="Desktop &").click()
        page.locator(".desktop-theme-option").last.wait_for()
        assert page.locator(".desktop-theme-option img").count() == 13
        page.locator(".desktop-intro").scroll_into_view_if_needed()
        page.wait_for_timeout(350)
        page.screenshot(path=str(OUT / "settings-theme-previews.png"))
        page.get_by_role("button", name="Ẩn biểu tượng desktop", exact=True).click()
        page.get_by_role("button", name="Hiện biểu tượng desktop", exact=True).wait_for()
        assert page.evaluate("window.__icons") is False
        page.get_by_role("button", name="Hiện biểu tượng desktop", exact=True).click()
        assert page.evaluate("window.__icons") is True
        page.get_by_role("button", name="Quản lý Widgets", exact=True).click()
        page.wait_for_function("window.__emits.some(e=>e.name==='island-open-widget-gallery' && e.payload.view==='active')")
        page.set_viewport_size({"width": 1920, "height": 1080})
        page.goto(base + "/widgets.html?mon=SCREEN:A")
        page.wait_for_timeout(200)
        page.evaluate("""() => {
          placedWidgets=[normalizeWidget({id:'shared',type:'bloom_clock',size:'lg',style:'frameless',displayMode:'selected',monitorIds:['SCREEN:A','SCREEN:B'],syncLayout:true,monitorLayouts:{'SCREEN:A':{x:160,y:80,size:'lg'},'SCREEN:B':{x:160,y:80,size:'lg'}}})];
          widgetsBaselineRaw=JSON.stringify(placedWidgets);layoutLocked=true;renderWidgets();
          document.body.style.background='#8090ae';
        }""")
        page.locator(".widget-card").hover()
        assert page.locator(".widget-card .wc-actions").count() == 0
        assert page.locator(".widget-card").evaluate("e=>getComputedStyle(e).borderColor==='rgba(0, 0, 0, 0)'")
        page.evaluate("window.__handlers['island-open-widget-gallery']({payload:{view:'active'}})")
        assert page.locator("#dwgActiveSection").is_visible()
        assert page.locator(".dwg-active-row").count() == 1
        page.locator(".js-g-edit").click()
        page.get_by_label("Vị trí X", exact=True).fill("320")
        page.get_by_label("Vị trí X", exact=True).press("Tab")
        page.wait_for_timeout(100)
        assert page.evaluate("placedWidgets[0].monitorLayouts['SCREEN:B'].x") == 320
        page.locator("#wEdBody button").filter(has_text="1 màn").click()
        page.locator(".dwe-mon-row").filter(has_text="Màn 2").locator("input").check()
        page.wait_for_timeout(100)
        assert page.evaluate("placedWidgets[0].monitorIds") == ["SCREEN:B"]
        assert page.locator(".widget-card").count() == 0
        assert page.locator(".dwg-active-row").count() == 1
        page.screenshot(path=str(OUT / "widget-manager-screen-selection.png"))
        page.get_by_role("button", name="Tất cả màn", exact=True).click()
        page.wait_for_timeout(100)
        assert page.evaluate("placedWidgets[0].displayMode") == "all"
        assert page.locator(".widget-card").count() == 1
        # A failed media IPC while a cover image is missing must not form a tight retry loop.
        page.evaluate("""() => {
          widgetEditor.hidden=true;widgetGallery.hidden=true;
          placedWidgets=[normalizeWidget({id:'audio',type:'bloom_media',monitorIds:['SCREEN:A'],style:'frameless'})];
          widgetMedia={has_session:true,playing:true,title:'Track',artist:'Artist',thumbnail_b64:''};lastWidgetSongKey=null;
          lastMediaRequestAt=-Infinity;
          window.__mediaRequests=0;
          const original=window.__TAURI__.core.invoke;
          window.__TAURI__.core.invoke=async(cmd,args)=>{if(cmd==='get_system_media'){window.__mediaRequests++;return null;}return original(cmd,args);};
          renderWidgets();
        }""")
        page.wait_for_timeout(250)
        assert page.evaluate("window.__mediaRequests") <= 1
        assert not errors, errors
        browser.close()
    print(json.dumps({"management": "PASS", "shared_position": "PASS", "single_or_all_monitors": "PASS", "no_hover_actions": "PASS", "icons_toggle": "PASS", "media_failure_backoff": "PASS", "page_errors": errors}))
finally:
    server.shutdown()
