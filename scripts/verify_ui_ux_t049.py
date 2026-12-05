"""Behavior and layout checks in Edge. Windows color changes use mocked IPC only."""
import ast
import functools
import json
import tempfile
import threading
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = Path(tempfile.gettempdir()) / 'island-verify' / 'ui-ux'
OUT.mkdir(parents=True, exist_ok=True)
def literal(file, name):
    tree = ast.parse((ROOT / 'scripts' / file).read_text(encoding='utf-8'))
    return next(ast.literal_eval(n.value) for n in tree.body if isinstance(n, ast.Assign)
                and any(isinstance(t, ast.Name) and t.id == name for t in n.targets))
MOCK = literal('verify_desktop_setup.py', 'MOCK')
EXTRA = literal('verify_desktop_management.py', 'EXTRA')
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass
server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT / 'src')))
threading.Thread(target=server.serve_forever, daemon=True).start()
errors = []
report = {}
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless=True)
        page = browser.new_page(viewport={'width':1280,'height':800})
        page.add_init_script(MOCK + EXTRA)
        page.on('pageerror', lambda e: errors.append(str(e)))
        base = f'http://127.0.0.1:{server.server_port}'
        page.goto(base + '/widgets.html?mon=SCREEN:A')
        page.wait_for_timeout(250)
        page.evaluate("""() => {
          placedWidgets=[normalizeWidget({id:'shared',type:'quote',x:100,y:100,size:'sm',style:'frameless',displayMode:'selected',monitorIds:['SCREEN:A','SCREEN:B'],syncLayout:true,monitorLayouts:{'SCREEN:A':{x:100,y:100,size:'sm'},'SCREEN:B':{x:100,y:100,size:'sm'}}})];
          widgetsBaselineRaw=JSON.stringify(placedWidgets);layoutLocked=true;renderWidgets();
          document.body.style.background='#d9d3b7';openWidgetEditor('shared');
        }""")
        handle = page.locator('.wc-drag-handle')
        box = handle.bounding_box()
        page.mouse.move(box['x']+20, box['y']+12)
        page.mouse.down()
        page.mouse.move(box['x']+123, box['y']+89, steps=10)
        page.wait_for_timeout(120)
        assert page.evaluate("window.__calls.filter(x=>x.cmd==='set_shell_interactive_rects').at(-1).args.rects.some(r=>r[2]===innerWidth&&r[3]===innerHeight)")
        page.keyboard.down('Shift'); page.mouse.up(); page.keyboard.up('Shift')
        page.wait_for_timeout(200)
        position = page.evaluate("placedWidgets[0].monitorLayouts['SCREEN:A']")
        assert position['x']==203 and position['y']==177, position
        secondary = page.evaluate("placedWidgets[0].monitorLayouts['SCREEN:B']")
        assert secondary['x'] != 100, secondary
        assert page.get_by_label('Vị trí X', exact=True).input_value() == '203'
        assert page.evaluate('layoutLocked') is True
        assert not page.evaluate("window.__calls.filter(x=>x.cmd==='set_shell_interactive_rects').at(-1).args.rects.some(r=>r[2]===innerWidth&&r[3]===innerHeight)")
        assert page.evaluate("window.__calls.some(x=>x.cmd==='save_widget_changes'&&JSON.parse(x.args.content).some(w=>w.id==='shared'&&w.monitorLayouts['SCREEN:A'].x===203))")
        page.screenshot(path=str(OUT/'widget-edit-drag.png'))
        page.evaluate("closeWidgetEditor(); window.__handlers['island-open-widget-gallery']({payload:{view:'active'}})")
        page.locator('#btnArrangeWidgets').click()
        assert page.locator('#widgetArrangeBar').is_visible()
        handle.focus(); page.keyboard.press('ArrowRight')
        page.wait_for_timeout(120)
        assert page.evaluate("placedWidgets[0].monitorLayouts['SCREEN:A'].x") == 219
        page.keyboard.press('Shift+ArrowDown')
        assert page.evaluate("placedWidgets[0].monitorLayouts['SCREEN:A'].y") == 178, page.evaluate("placedWidgets[0].monitorLayouts")
        box = handle.bounding_box()
        page.mouse.move(box['x']+20,box['y']+12); page.mouse.down()
        page.mouse.move(box['x']+80,box['y']+50)
        page.locator('.widget-card').dispatch_event('pointercancel',{'pointerId':1})
        page.mouse.up()
        assert page.locator('.widget-card').evaluate("e=>parseFloat(e.style.left)") == 219
        page.keyboard.press('Escape')
        assert page.locator('.wc-drag-handle').count() == 0
        assert page.evaluate('layoutLocked') is True
        body_y = page.locator('.widget-card .wc-body').bounding_box()['y']
        page.evaluate("openWidgetEditor('shared')")
        page.wait_for_timeout(350)
        assert abs(page.locator('.widget-card .wc-body').bounding_box()['y']-body_y) <= 1
        page.evaluate('closeWidgetEditor()')
        report['locked_widget_drag_sync_save_cancel_keyboard'] = 'PASS'
        page.set_viewport_size({'width':768,'height':600})
        page.evaluate("window.__handlers['island-open-widget-gallery']({payload:{view:'active'}});openWidgetEditor('shared')")
        page.wait_for_timeout(400)
        assert page.locator('#widgetEditor').is_visible()
        assert page.locator('#widgetEditor').evaluate('e=>e.scrollWidth<=e.clientWidth')
        page.screenshot(path=str(OUT/'widget-editor-768.png'))
        page.goto(base+'/settings.html')
        page.locator('[data-id="deck"]').click()
        assert page.evaluate("window.__calls.filter(x=>x.cmd==='set_windows_dark_mode').length") == 0
        page.get_by_role('button',name='Sáng · biểu tượng tối',exact=True).click()
        assert page.evaluate("window.__calls.filter(x=>x.cmd==='set_windows_dark_mode').at(-1).args.dark") is False
        page.screenshot(path=str(OUT/'settings-taskbar-color.png'))
        for item in page.locator('.nav-item').all():
            item.click()
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'), item.inner_text()
        report['settings_navigation_no_horizontal_overflow_opt_in_color'] = 'PASS'
        main = browser.new_page(viewport={'width':900,'height':500})
        main.add_init_script(literal('verify_island_motion.py','TAURI_MOCK'))
        main.on('pageerror',lambda e:errors.append(str(e)))
        main.goto(base+'/index.html')
        main.wait_for_timeout(500)
        main.evaluate("document.querySelector('#mn').dispatchEvent(new MouseEvent('mouseenter',{bubbles:true}));document.querySelector('#mn').click()")
        main.wait_for_timeout(700)
        main.evaluate("isPinned=true")
        music = main.locator('#btnHdrMusic')
        assert music.is_visible()
        music.click()
        assert main.evaluate("window.__mockIpcCalls.some(x=>x.cmd==='open_music_window')")
        main.wait_for_timeout(1800)
        main.screenshot(path=str(OUT/'island-header-music.png'))
        for state in ['todo','today','widgets','weather','pomo','water','ai','settings']:
            main.evaluate('(state)=>showState(state)', state)
            main.wait_for_timeout(400)
            title = main.locator('.l-'+state+' .ttl').first
            if title.count() and main.locator('.hdr-right-bar').is_visible():
                title_box = title.bounding_box()
                bar_box = main.locator('.hdr-right-bar').bounding_box()
                assert title_box['x']+title_box['width'] <= bar_box['x'], state
        main.screenshot(path=str(OUT/'island-header-settings.png'))
        assert main.locator('#mn').evaluate("e=>getComputedStyle(e,'::before').display==='none'&&getComputedStyle(e,'::after').display==='none'"), main.evaluate("[getComputedStyle(mn,'::before').display,document.styleSheets[0].cssRules[document.styleSheets[0].cssRules.length-1].cssText]")
        report['music_shortcut_no_black_edge'] = 'PASS'
        assert not errors, errors
        browser.close()
    report['page_errors'] = errors
    (OUT/'ui-ux-checks.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    print(json.dumps(report))
finally:
    server.shutdown()
