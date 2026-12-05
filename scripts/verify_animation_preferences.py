"""Reproduce GPU saving enabled without suppressing interaction motion."""
import ast
import functools
import json
import tempfile
import threading
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
OUT = Path(tempfile.gettempdir()) / 'island-verify' / 'animation'
OUT.mkdir(parents=True, exist_ok=True)
tree = ast.parse((ROOT/'scripts/verify_island_motion.py').read_text(encoding='utf-8'))
MOCK = next(ast.literal_eval(n.value) for n in tree.body if isinstance(n,ast.Assign)
            and any(isinstance(t,ast.Name) and t.id=='TAURI_MOCK' for t in n.targets))
MOCK = MOCK.replace('reduceEffects: false','reduceEffects: true',1)
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
server = ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(ROOT/'src')))
threading.Thread(target=server.serve_forever,daemon=True).start()
PROBE = """async action => {
 const rows=[],start=performance.now();
 if(action==='open'){openNotch('music');isPinned=true;}else{collapseNotch(true);}
 await new Promise(resolve=>{
   function sample(){
     rows.push({ms:performance.now()-start,width:mn.getBoundingClientRect().width,morph:mn.classList.contains('is-morphing')});
     if(performance.now()-start<500)requestAnimationFrame(sample);else resolve();
   }requestAnimationFrame(sample);
 });return rows;
}"""
errors=[]
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless=True)
        page=browser.new_page(viewport={'width':900,'height':500})
        page.route('https://**/*',lambda route:route.abort())
        page.add_init_script(MOCK)
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/index.html')
        page.wait_for_timeout(500)
        assert page.evaluate('settings.reduceEffects===true && mn.classList.contains("reduce-fx")')
        assert page.evaluate('getMotionMs("open")')==360
        opened=page.evaluate(PROBE,'open')
        closed=page.evaluate(PROBE,'close')
        for name,rows in [('open',opened),('close',closed)]:
            widths=[round(r['width'],1) for r in rows]
            assert len(set(widths))>=5,(name,widths)
            low,high=min(widths),max(widths)
            assert any(r['morph'] and low+10<r['width']<high-10 and r['ms']>=90 for r in rows),name
        page.emulate_media(reduced_motion='reduce')
        assert page.evaluate('getMotionMs("open")')==60
        reduced=page.evaluate(PROBE,'open')
        assert not any(row['morph'] for row in reduced)
        assert not errors,errors
        report={'gpu_saving_with_visible_open_close':'PASS','normal_ms':{'open':360,'close':300},
                'os_reduced_motion_respected':'PASS','open_samples':opened,'close_samples':closed,'page_errors':errors}
        (OUT/'animation-preferences.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
        browser.close()
    print(json.dumps({'gpu_saving_with_visible_open_close':'PASS','os_reduced_motion':'PASS','page_errors':errors}))
finally:
    server.shutdown()
