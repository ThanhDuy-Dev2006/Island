"""Compare real UI work against the T043 release source using synthetic libraries.

No network, account, or user data. Writes reproducible DOM/IPC measurements.
"""
import ast
import argparse
import functools
import json
import tempfile
import threading
import zipfile
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument('--output-dir', type=Path, default=Path(tempfile.gettempdir()) / 'island-verify' / 'music-performance')
parser.add_argument('--archive', type=Path, default=None)
args = parser.parse_args()
OUT = args.output_dir
OUT.mkdir(parents=True, exist_ok=True)
tree = ast.parse((ROOT / 'scripts/verify_music_ui.py').read_text(encoding='utf-8'))
MOCK = next(ast.literal_eval(n.value) for n in tree.body if isinstance(n, ast.Assign)
            and any(isinstance(t, ast.Name) and t.id == 'MOCK' for t in n.targets))
TRACK_TIMERS = """
window.__intervals=new Map();
const originalInterval=window.setInterval,originalClear=window.clearInterval;
window.setInterval=(fn,ms,...args)=>{const id=originalInterval(fn,ms,...args);window.__intervals.set(id,ms);return id;};
window.clearInterval=id=>{window.__intervals.delete(id);originalClear(id);};
"""
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args): pass

server = ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(ROOT / 'src')))
threading.Thread(target=server.serve_forever, daemon=True).start()
reports = {}
try:
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path='C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', headless=True)
        archive = args.archive
        cases = ['before', 'after'] if (archive and archive.exists()) else ['after']
        for case in cases:
            page = browser.new_page()
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.route('https://**/*', lambda route: route.abort())
            if case == 'before':
                with zipfile.ZipFile(archive) as source:
                    js = source.read(next(n for n in source.namelist() if n.endswith('src/music.js'))).decode('utf-8-sig')
                page.route('**/music.js', lambda route: route.fulfill(content_type='text/javascript', body=js))
            page.add_init_script(TRACK_TIMERS)
            page.add_init_script(MOCK)
            page.goto(f'http://127.0.0.1:{server.server_port}/music.html')
            page.get_by_role('heading', name='Hôm nay bạn muốn nghe gì?').wait_for()
            page.evaluate("""() => {
                const track=i=>({id:i+1,title:`Test song ${i}`,artist:'Synthetic artist',duration_ms:210000,artwork_url:'https://i1.sndcdn.com/test-large.jpg'});
                Object.assign(window.__state,{favorites:Array.from({length:500},(_,i)=>track(i)),queue:Array.from({length:200},(_,i)=>track(i)),
                  playlists:Array.from({length:30},(_,i)=>({id:`p${i}`,title:`Playlist ${i}`,tracks:Array.from({length:200},(_,j)=>track(i*200+j))}))});
                window.__events['island-music-state']({payload:structuredClone(window.__state)});
            }""")
            page.locator('[data-nav="favorites"]').click()
            assert page.locator('.track-row').count() == 500
            reports[case] = page.evaluate("""(light) => {
                const host=document.getElementById('results'),first=host.firstChild;
                const observer=new MutationObserver(()=>{});observer.observe(host,{childList:true,subtree:true});
                const snapshot=()=>Object.fromEntries(Object.entries(window.__state).filter(([key])=>!light||!['queue','favorites','recent','playlists'].includes(key)));
                const heartbeatBytes=new TextEncoder().encode(JSON.stringify(snapshot())).length;
                let mutations=0;const start=performance.now();
                for(let i=0;i<20;i++){
                  window.__events['island-music-state']({payload:JSON.parse(JSON.stringify(snapshot()))});
                  mutations+=observer.takeRecords().length;
                }
                const result={heartbeat_bytes:heartbeatBytes,twenty_heartbeats_ms:performance.now()-start,
                  result_dom_mutations:mutations,first_row_preserved:first===host.firstChild,idle_intervals_ms:[...window.__intervals.values()]};
                observer.disconnect();return result;
            }""", case == 'after')
            if case == 'after':
                assert reports[case]['first_row_preserved']
                assert reports[case]['result_dom_mutations'] == 0
                assert reports[case]['idle_intervals_ms'] == [30000]
                page.evaluate("""() => {window.__hidden=true;Object.defineProperty(document,'hidden',{configurable:true,get:()=>window.__hidden});document.dispatchEvent(new Event('visibilitychange'));}""")
                assert page.evaluate('[...window.__intervals.values()]') == []
                page.evaluate("""() => {Object.assign(window.__state,{playing:true,current:window.__state.queue[0],index:0});window.__events['island-music-state']({payload:structuredClone(window.__state)});window.__hidden=false;document.dispatchEvent(new Event('visibilitychange'));}""")
                page.get_by_role('button', name='Tạm dừng', exact=True).wait_for()
                assert sorted(page.evaluate('[...window.__intervals.values()]')) == [500, 5000]
                assert page.locator('.track-row').count() == 500
                # Full action/event snapshots with unchanged collections preserve rows too.
                assert page.evaluate("""() => {const first=document.querySelector('.track-row');window.__events['island-music-state']({payload:structuredClone(window.__state)});return first===document.querySelector('.track-row');}""")
            assert not errors, errors
            page.close()
        browser.close()
    (OUT / 'music-ui-comparison.json').write_text(json.dumps(reports, indent=2), encoding='utf-8')
    print(json.dumps(reports))
finally:
    server.shutdown()
