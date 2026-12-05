"""Stress real Tauri IPC in an isolated profile, without personal configuration."""
import argparse
import csv
import ctypes
import io
import json
import os
import re
import shutil
import socket
import subprocess
import tempfile
import threading
import time
from pathlib import Path
from playwright.sync_api import sync_playwright

parser = argparse.ArgumentParser()
parser.add_argument('--exe', type=Path, required=True)
parser.add_argument('--output', type=Path, required=True)
parser.add_argument('--rounds', type=int, default=300)
parser.add_argument('--idle-seconds', type=int, default=0)
parser.add_argument('--ui-ux', action='store_true', help='Also verify native widget drag/save, Music launch and motion')
args = parser.parse_args()
HIDDEN = 0x08000000
rows = subprocess.run(['tasklist.exe', '/FI', 'IMAGENAME eq island.exe', '/FO', 'CSV', '/NH'], capture_output=True, text=True, creationflags=HIDDEN).stdout
if any(row and row[0].lower() == 'island.exe' for row in csv.reader(io.StringIO(rows))):
    raise SystemExit('Close existing Island first: its startup terminates other island.exe instances.')
sandbox = Path(tempfile.mkdtemp(prefix='Island-T048-'))
shutil.copy2(args.exe, sandbox / 'island.exe')
dll = args.exe.parent / 'island-taskbar-tap.dll'
if dll.exists():
    shutil.copy2(dll, sandbox / dll.name)
settings = dict(enableDeck=False, enableRail=False, enableWidgets=True, enableScene=False, hideTaskbar=False, taskbarGlassEnabled=False, globalHotkeys=False, clipboard=False, autoTrimMemory=False, monitorMode='all')
(sandbox / 'settings.txt').write_text(json.dumps(settings), encoding='utf-8')
(sandbox / 'desktop_widgets.txt').write_text(json.dumps([dict(id='stress-clock', type='clock', size='md', x=32, y=48, opts={})]), encoding='utf-8')
with socket.socket() as sock:
    sock.bind(('127.0.0.1', 0))
    port = sock.getsockname()[1]
env = os.environ.copy()
env['APPDATA'] = str(sandbox / 'roaming')
env['LOCALAPPDATA'] = str(sandbox / 'local')
entry_source = (Path(__file__).resolve().parents[1] / 'src-tauri/src/main.rs').read_text(encoding='utf-8')
flag_source = entry_source.split('const LOW_MEM_WEBVIEW2_ARGS:', 1)[1].split(');', 1)[0]
production_flags = ''.join(re.findall(r'"([^"]*)"', flag_source))
env['WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS'] = production_flags + f' --remote-debugging-port={port} --remote-debugging-address=127.0.0.1'
process = subprocess.Popen([str(sandbox / 'island.exe')], cwd=sandbox, env=env, creationflags=HIDDEN, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
finished = threading.Event()

def stop_owned():
    if process.poll() is None:
        subprocess.run(['taskkill.exe', '/PID', str(process.pid), '/T', '/F'], capture_output=True, creationflags=HIDDEN)
    try:
        process.wait(timeout=5)
    except subprocess.TimeoutExpired:
        pass

def watchdog():
    if not finished.wait(max(75, args.idle_seconds + 120)):
        stop_owned()

threading.Thread(target=watchdog, daemon=True).start()
report = dict(exe=str(args.exe.resolve()), profile='synthetic; taskbar glass off; no account or personal data', rounds_requested=args.rounds, passed=False)
started = time.monotonic()
class Point(ctypes.Structure):
    _fields_ = [('x',ctypes.c_long),('y',ctypes.c_long)]
original_cursor = Point()
ctypes.windll.user32.GetCursorPos(ctypes.byref(original_cursor))
test_cursor = None
native_mouse_down = False
native_shift_down = False
try:
    with sync_playwright() as pw:
        browser = None
        for _ in range(60):
            if process.poll() is not None:
                raise RuntimeError('App exited during startup')
            try:
                browser = pw.chromium.connect_over_cdp(f'http://127.0.0.1:{port}', timeout=1000)
                break
            except Exception:
                time.sleep(.25)
        if browser is None:
            raise RuntimeError('WebView2 debug endpoint unavailable')
        target_session = browser.new_browser_cdp_session()

        def pump_targets():
            target_session.send('Target.getTargets')

        def find_page(name):
            return next((p for ctx in browser.contexts for p in ctx.pages if name in p.url), None)

        main = None
        for _ in range(60):
            pump_targets()
            main = next((p for ctx in browser.contexts for p in ctx.pages
                         if p.url.startswith(('http://tauri.localhost', 'https://tauri.localhost', 'tauri://localhost'))
                         and not any(name in p.url for name in ('widgets', 'settings', 'music', 'overlay', 'dock', 'rail'))), None)
            if main:
                break
            time.sleep(.2)
        if main is None:
            report['observed_webviews'] = [p.url for ctx in browser.contexts for p in ctx.pages]
            raise RuntimeError('No main WebView')
        main.wait_for_function('() => Boolean(window.__TAURI__?.core?.invoke)', timeout=10000)
        opened = main.evaluate('''async () => await Promise.race([
          window.__TAURI__.core.invoke('open_settings_window').then(()=>true),
          new Promise(resolve=>setTimeout(()=>resolve(false),5000))])''')
        if not opened:
            raise RuntimeError('Settings open IPC timed out')
        widget = settings_page = None
        for _ in range(60):
            pump_targets()
            widget = find_page('widgets.html')
            settings_page = find_page('settings.html')
            if widget and settings_page:
                break
            time.sleep(.2)
        if not widget or not settings_page:
            raise RuntimeError('Settings/widget WebViews unavailable')
        settings_page.wait_for_function('() => Boolean(window.__TAURI__?.core?.invoke)', timeout=10000)
        report['webviews'] = [p.url.split('?')[0] for ctx in browser.contexts for p in ctx.pages]
        result = widget.evaluate('''async rounds => {
          const invoke=window.__TAURI__.core.invoke;
          for(let i=0;i<rounds;i++) {
            const result=await Promise.race([
              Promise.all(Array.from({length:8},(_,j)=>invoke('set_shell_interactive_rects',{
                label:'desktop_widgets',rects:[[i%4,0,300+j,200]],topmost:false
              }))).then(()=>true),
              new Promise(resolve=>setTimeout(()=>resolve(false),2500))
            ]);
            if(!result) return {ok:false,completed:i,reason:'shell rect IPC timed out'};
            await new Promise(resolve=>setTimeout(resolve,10));
          }
          return {ok:true,completed:rounds};
        }''', args.rounds)
        report['shell_rect_stress'] = result
        if not result['ok']:
            raise RuntimeError(result['reason'])
        heartbeat = settings_page.evaluate('''async () => await Promise.race([
          window.__TAURI__.core.invoke('list_monitors').then(()=>true),
          new Promise(resolve=>setTimeout(()=>resolve(false),3000))])''')
        report['settings_native_heartbeat'] = heartbeat
        if not heartbeat:
            raise RuntimeError('Settings native UI heartbeat timed out')
        for _ in range(args.idle_seconds):
            settings_page.wait_for_timeout(1000)
        if args.idle_seconds:
            idle_ok = settings_page.evaluate('''async () => await Promise.race([
              window.__TAURI__.core.invoke('list_monitors').then(()=>true),
              new Promise(resolve=>setTimeout(()=>resolve(false),3000))])''')
            report['idle_seconds'] = args.idle_seconds
            report['idle_native_heartbeat'] = idle_ok
            if not idle_ok:
                raise RuntimeError('Native UI stopped responding while idle')
        settings_page.locator('[data-id="appearance"]').click(timeout=4000)
        settings_page.locator('[data-id="general"]').click(timeout=4000)
        report['settings_navigation'] = 'PASS'
        if args.ui_ux:
            widget.wait_for_function('() => typeof openWidgetEditor === "function" && placedWidgets.length > 0')
            widget.wait_for_function('() => widgetSavePending === 0')
            widget.wait_for_timeout(600)
            widget.evaluate("layoutLocked=true;openWidgetEditor(placedWidgets[0].id)")
            widget.bring_to_front()
            widget.wait_for_timeout(350)
            handle = widget.locator('.wc-drag-handle').first
            if handle.evaluate("e=>getComputedStyle(e).top") != '-28px':
                raise RuntimeError('Build does not contain final widget handle layout')
            box = handle.bounding_box()
            origin = widget.evaluate("async () => {const p=await window.__TAURI__.window.getCurrentWindow().innerPosition();return {x:p.x,y:p.y,scale:devicePixelRatio};}")
            test_cursor = (round(origin['x']+(box['x']+20)*origin['scale']),round(origin['y']+(box['y']+12)*origin['scale']))
            ctypes.windll.user32.SetCursorPos(*test_cursor)
            widget.wait_for_timeout(120)
            before = widget.locator('.widget-card').first.evaluate('e=>({x:parseFloat(e.style.left),y:parseFloat(e.style.top)})')
            widget.evaluate("window.__dragEvents=[];for(const name of ['pointerdown','pointermove','pointerup','pointercancel','lostpointercapture'])document.addEventListener(name,e=>window.__dragEvents.push({name,x:e.clientX,y:e.clientY,target:e.target.className}),true)")
            if ctypes.windll.user32.GetAsyncKeyState(1) < 0:
                raise RuntimeError('Physical mouse is in use; retry the native UI test when idle')
            ctypes.windll.user32.mouse_event(0x0002,0,0,0,0)
            native_mouse_down = True
            try:
                widget.locator('.widget-card.dragging').wait_for(timeout=1500)
            except Exception:
                report['drag_diagnostic'] = widget.evaluate("({hidden:document.hidden,label:window.__TAURI__.window.getCurrentWindow().label,hit:document.elementFromPoint(52,32)?.outerHTML.slice(0,300),width:innerWidth,height:innerHeight})")
                raise
            # Use Win32 input so the OS button state, native hit testing and DOM
            # pointer capture agree; CDP-only dragging can trigger a false cancel.
            end_cursor = (test_cursor[0]+round(71*origin['scale']),test_cursor[1]+round(53*origin['scale']))
            for step in range(1,11):
                ctypes.windll.user32.SetCursorPos(round(test_cursor[0]+(end_cursor[0]-test_cursor[0])*step/10),round(test_cursor[1]+(end_cursor[1]-test_cursor[1])*step/10))
                widget.wait_for_timeout(16)
            test_cursor = end_cursor
            if ctypes.windll.user32.GetAsyncKeyState(0x10) >= 0:
                ctypes.windll.user32.keybd_event(0x10,0,0,0); native_shift_down = True
            ctypes.windll.user32.mouse_event(0x0004,0,0,0,0); native_mouse_down = False
            if native_shift_down:
                ctypes.windll.user32.keybd_event(0x10,0,2,0); native_shift_down = False
            widget.wait_for_timeout(450)
            after = widget.locator('.widget-card').first.evaluate('e=>({x:parseFloat(e.style.left),y:parseFloat(e.style.top)})')
            if after['x'] != before['x']+71 or after['y'] != before['y']+53:
                report['drag_events'] = widget.evaluate('window.__dragEvents')
                widget.screenshot(path=str(args.output.with_suffix('.png')))
                raise RuntimeError(f'Native widget did not move: {before} -> {after}')
            persisted = widget.evaluate("async () => JSON.parse(await window.__TAURI__.core.invoke('load_data_file',{filename:'desktop_widgets.txt'}))")
            if persisted[0]['x'] != after['x'] or persisted[0]['y'] != after['y']:
                raise RuntimeError('Native widget position not persisted')
            report['native_widget_drag_save'] = {'before':before,'after':after,'passed':True}
            widget.evaluate('closeWidgetEditor()')
            from verify_island_motion import run_suite
            report['native_motion'] = run_suite(main, cycles=3, is_live_cdp=True)
            motion_report = report['native_motion']
            if not motion_report['reversal']['expandedAfterReversal'] or not motion_report['burst']['matched']:
                raise RuntimeError('Native motion reversal/burst failed')
            if motion_report['reversal']['stuckLeavingLayers'] or motion_report['burst']['stuckLeavingLayers']:
                raise RuntimeError('Native motion left a stale layer')
            main.evaluate("openNotch('music');isPinned=true")
            main.wait_for_timeout(600)
            if main.locator('#mn').evaluate("e=>getComputedStyle(e,'::before').display") != 'none':
                raise RuntimeError('Build still has the black concave edge')
            main.locator('#btnHdrMusic').click(timeout=4000)
            for _ in range(30):
                pump_targets()
                if find_page('music.html'):
                    break
                main.wait_for_timeout(100)
            if not find_page('music.html'):
                raise RuntimeError('Native Music shortcut did not open Music')
            report['native_music_shortcut'] = 'PASS'
            main.screenshot(path=str(args.output.with_suffix('.png')))
        report['passed'] = True
except Exception as exc:
    report['error'] = str(exc)
finally:
    finished.set()
    if native_mouse_down:
        ctypes.windll.user32.mouse_event(0x0004,0,0,0,0)
    if native_shift_down:
        ctypes.windll.user32.keybd_event(0x10,0,2,0)
    stop_owned()
    current_cursor = Point()
    ctypes.windll.user32.GetCursorPos(ctypes.byref(current_cursor))
    if test_cursor == (current_cursor.x,current_cursor.y):
        ctypes.windll.user32.SetCursorPos(original_cursor.x,original_cursor.y)
    report['elapsed_seconds'] = round(time.monotonic() - started, 2)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, indent=2), encoding='utf-8')
    if sandbox.parent == Path(tempfile.gettempdir()) and sandbox.name.startswith('Island-T048-'):
        for _ in range(10):
            try:
                shutil.rmtree(sandbox)
                break
            except OSError:
                time.sleep(.2)
print(json.dumps(report))
raise SystemExit(0 if report['passed'] else 1)
